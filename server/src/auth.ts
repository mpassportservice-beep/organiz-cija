import crypto from 'node:crypto';
import { db } from './db';

/**
 * Sign-in with a one-time code sent by e-mail.
 * 1. The user types an e-mail; the server stores a hash of a random 6-digit code (valid 10 minutes) and mails it.
 * 2. The user types the code; if it matches before it expires (at most 5 tries), the server opens a session.
 * Only a SHA-256 of each code and each session token is stored. Requests are rate-limited per address and per IP.
 */

db.exec(`
  CREATE TABLE IF NOT EXISTS email_codes (
    email TEXT PRIMARY KEY, code_hash TEXT NOT NULL, expires_at TEXT NOT NULL, attempts INTEGER NOT NULL DEFAULT 0,
    sent_at TEXT NOT NULL, window_start TEXT NOT NULL, sends INTEGER NOT NULL DEFAULT 1);
  CREATE TABLE IF NOT EXISTS auth_ip_log (ip TEXT NOT NULL, at TEXT NOT NULL);
  CREATE INDEX IF NOT EXISTS auth_ip_log_ip ON auth_ip_log (ip, at);
`);

export const CODE_TTL_MS = 10 * 60_000;
export const MAX_ATTEMPTS = 5;
const RESEND_AFTER_MS = 60_000;
const MAX_SENDS_PER_HOUR = 5;
const MAX_SENDS_PER_IP_HOUR = 30;

const sha256 = (s: string) => crypto.createHash('sha256').update(s).digest('hex');
const codeHash = (email: string, code: string) => sha256(`${email}\n${code}`);
const iso = (ms: number) => new Date(ms).toISOString();

export type StartResult = { ok: true; code: string } | { ok: false; reason: 'tooSoon' | 'tooMany'; retryAfterS: number };

/** New code for this address, unless it was asked for too often. The caller mails it. */
export function startEmailCode(email: string, ip: string, now = Date.now()): StartResult {
  // per IP: at most 30 codes an hour, whatever the address
  db.prepare('DELETE FROM auth_ip_log WHERE at < ?').run(iso(now - 3600_000));
  const byIp = (db.prepare('SELECT COUNT(*) AS n FROM auth_ip_log WHERE ip = ?').get(ip) as { n: number }).n;
  if (byIp >= MAX_SENDS_PER_IP_HOUR) return { ok: false, reason: 'tooMany', retryAfterS: 3600 };

  const row = db.prepare('SELECT sent_at, window_start, sends FROM email_codes WHERE email = ?').get(email) as
    { sent_at: string; window_start: string; sends: number } | undefined;
  let windowStart = now;
  let sends = 1;
  if (row) {
    const since = now - Date.parse(row.sent_at);
    if (since < RESEND_AFTER_MS) return { ok: false, reason: 'tooSoon', retryAfterS: Math.ceil((RESEND_AFTER_MS - since) / 1000) };
    if (now - Date.parse(row.window_start) < 3600_000) {
      if (row.sends >= MAX_SENDS_PER_HOUR) {
        return { ok: false, reason: 'tooMany', retryAfterS: Math.ceil((Date.parse(row.window_start) + 3600_000 - now) / 1000) };
      }
      windowStart = Date.parse(row.window_start);
      sends = row.sends + 1;
    }
  }
  const code = String(crypto.randomInt(0, 1_000_000)).padStart(6, '0');
  db.prepare(`INSERT INTO email_codes (email, code_hash, expires_at, attempts, sent_at, window_start, sends) VALUES (?, ?, ?, 0, ?, ?, ?)
    ON CONFLICT(email) DO UPDATE SET code_hash = excluded.code_hash, expires_at = excluded.expires_at, attempts = 0,
      sent_at = excluded.sent_at, window_start = excluded.window_start, sends = excluded.sends`)
    .run(email, codeHash(email, code), iso(now + CODE_TTL_MS), iso(now), iso(windowStart), sends);
  db.prepare('INSERT INTO auth_ip_log (ip, at) VALUES (?, ?)').run(ip, iso(now));
  return { ok: true, code };
}

/** Forget a code that could not be mailed, so the user may ask again at once. */
export function dropEmailCode(email: string): void {
  db.prepare('DELETE FROM email_codes WHERE email = ?').run(email);
}

export type VerifyResult = 'ok' | 'wrong' | 'expired' | 'tooManyAttempts';

/** Check a typed code. A correct code works once; five wrong ones burn it. */
export function verifyEmailCode(email: string, code: string, now = Date.now()): VerifyResult {
  const row = db.prepare('SELECT code_hash, expires_at, attempts FROM email_codes WHERE email = ?').get(email) as
    { code_hash: string; expires_at: string; attempts: number } | undefined;
  if (!row || Date.parse(row.expires_at) < now) return 'expired';
  if (row.attempts >= MAX_ATTEMPTS) return 'tooManyAttempts';
  const given = Buffer.from(codeHash(email, code.replace(/\D/g, '')), 'hex');
  const want = Buffer.from(row.code_hash, 'hex');
  if (given.length === want.length && crypto.timingSafeEqual(given, want)) {
    // keep the row (send counters) but make the code unusable
    db.prepare("UPDATE email_codes SET code_hash = '', expires_at = ? WHERE email = ?").run(iso(0), email);
    return 'ok';
  }
  db.prepare('UPDATE email_codes SET attempts = attempts + 1 WHERE email = ?').run(email);
  return row.attempts + 1 >= MAX_ATTEMPTS ? 'tooManyAttempts' : 'wrong';
}

// ---- sessions ----
export const SESSION_COOKIE = 'sid';
const SESSION_DAYS = 90;

export function createSession(userId: number): { token: string; maxAge: number } {
  const token = crypto.randomBytes(32).toString('base64url');
  const created = new Date();
  db.prepare('INSERT INTO sessions (token_hash, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)')
    .run(sha256(token), userId, created.toISOString(), new Date(created.getTime() + SESSION_DAYS * 86_400_000).toISOString());
  return { token, maxAge: SESSION_DAYS * 86_400 };
}
export function sessionUser(token: string | undefined): number | null {
  if (!token) return null;
  const r = db.prepare('SELECT user_id, expires_at FROM sessions WHERE token_hash = ?').get(sha256(token)) as { user_id: number; expires_at: string } | undefined;
  if (!r) return null;
  if (Date.parse(r.expires_at) < Date.now()) { endSession(token); return null; }
  return r.user_id;
}
export function endSession(token: string | undefined): void {
  if (token) db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(sha256(token));
}
export function endAllSessions(userId: number): void {
  db.prepare('DELETE FROM sessions WHERE user_id = ?').run(userId);
}
