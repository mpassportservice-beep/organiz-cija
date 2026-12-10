import { useEffect, useRef, useState } from 'react';
import type { Lang } from '@spray/shared';
import { HttpError, post } from '../data';
import { makeT } from '../i18n';
import { Btn, inputCls, LangSwitch } from '../ui';

export interface AuthConfig { email: boolean; dev: boolean }

const TTL_S = 10 * 60;
const RESEND_S = 60;
const mmss = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

/**
 * Sign-in with a code by e-mail: type the address → a 6-digit code arrives → type it within 10 minutes.
 * The same screen registers new users (they get their own farm) and signs in existing ones.
 */
export function Login({ config, lang, setLang, onSignedIn, offline }: {
  config: AuthConfig | null; lang: Lang; setLang: (l: Lang) => void; onSignedIn: () => void; offline: boolean;
}) {
  const t = makeT(lang);
  const [step, setStep] = useState<'email' | 'code'>('email');
  const [email, setEmail] = useState(() => { try { return localStorage.getItem('spray.lastEmail') ?? ''; } catch { return ''; } });
  const [code, setCode] = useState('');
  const [sentAt, setSentAt] = useState(0);
  const [now, setNow] = useState(Date.now());
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [devCode, setDevCode] = useState('');
  const codeBox = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (step !== 'code') return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    codeBox.current?.focus();
    return () => clearInterval(id);
  }, [step]);

  const left = Math.max(0, TTL_S - Math.floor((now - sentAt) / 1000));
  const resendIn = Math.max(0, RESEND_S - Math.floor((now - sentAt) / 1000));

  const errorText = (e: unknown) => {
    const c = e instanceof HttpError ? e.code : '';
    if (c === 'email') return t('loginBadEmail');
    if (c === 'tooSoon') return t('loginTooSoon');
    if (c === 'tooMany') return t('loginTooMany');
    if (c === 'wrong') return t('loginWrongCode');
    if (c === 'expired') return t('loginExpired');
    if (c === 'tooManyAttempts') return t('loginTooManyAttempts');
    if (c === 'mailFailed' || c === 'mailNotConfigured') return t('loginMailFailed');
    return t('loginNetwork');
  };

  const send = async () => {
    setBusy(true); setErr(''); setDevCode('');
    try {
      const r = await post<{ ok: boolean; devCode?: string }>('/api/auth/email/start', { email: email.trim(), lang });
      try { localStorage.setItem('spray.lastEmail', email.trim()); } catch { /* ignore */ }
      setSentAt(Date.now()); setNow(Date.now()); setCode(''); setStep('code');
      if (r.devCode) setDevCode(r.devCode);
    } catch (e) { setErr(errorText(e)); }
    setBusy(false);
  };

  const verify = async (value = code) => {
    if (value.replace(/\D/g, '').length !== 6) return;
    setBusy(true); setErr('');
    try {
      await post('/api/auth/email/verify', { email: email.trim(), code: value });
      onSignedIn();
    } catch (e) {
      setErr(errorText(e));
      setBusy(false);
      if (e instanceof HttpError && (e.code === 'expired' || e.code === 'tooManyAttempts')) setCode('');
    }
  };

  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col px-5">
      <div className="safe-t flex justify-end py-2">
        <LangSwitch lang={lang} setLang={setLang} />
      </div>
      <div className="flex flex-1 flex-col justify-center pb-16">
        <img src="/icon.svg" alt="" width={72} height={72} className="mb-4 rounded-2xl" />
        <h1 className="text-3xl font-black leading-tight">{t('appName')}</h1>
        <p className="mt-2 text-base font-semibold text-neutral-700">{t('loginLead')}</p>

        <div className="mt-8 space-y-3">
          {offline && <div className="rounded-lg bg-neutral-950 px-3 py-2 text-sm font-bold text-white">⚠ {t('loginOffline')}</div>}
          {config && !config.email && <p className="rounded-lg bg-amber-100 p-3 text-sm font-semibold">{t('loginNotConfigured')}</p>}

          {step === 'email' ? (
            <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); void send(); }}>
              <label className="block">
                <span className="mb-1 block text-sm font-semibold">{t('loginEmail')}</span>
                <input className={inputCls} type="email" inputMode="email" autoComplete="email" autoCapitalize="none" spellCheck={false}
                  required maxLength={200} placeholder="vards@piemers.lv" value={email} onChange={(e) => setEmail(e.target.value)} />
              </label>
              <Btn type="submit" className="w-full !min-h-14 text-lg" disabled={busy || !email.includes('@') || (config !== null && !config.email)}>
                {busy ? t('loginBusy') : t('loginSendCode')}
              </Btn>
              <p className="text-sm text-neutral-700">{t('loginNewUsers')}</p>
            </form>
          ) : (
            <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); void verify(); }}>
              <p className="text-[15px]">{t('loginCodeSent', { email: email.trim() })}</p>
              <label className="block">
                <span className="mb-1 block text-sm font-semibold">{t('loginCode')}</span>
                <input ref={codeBox} className={`${inputCls} text-center text-3xl font-black tracking-[0.4em]`} type="text" inputMode="numeric"
                  autoComplete="one-time-code" pattern="[0-9 ]*" maxLength={7} placeholder="••••••" value={code} disabled={left === 0}
                  onChange={(e) => {
                    const v = e.target.value.replace(/[^\d]/g, '').slice(0, 6);
                    setCode(v);
                    if (v.length === 6) void verify(v); // pasted or fully typed: no extra tap needed
                  }} />
              </label>
              <p className={`text-sm font-bold ${left < 60 ? 'text-stop' : 'text-neutral-700'}`}>
                {left > 0 ? t('loginValidFor', { time: mmss(left) }) : t('loginExpired')}
              </p>
              <Btn type="submit" className="w-full !min-h-14 text-lg" disabled={busy || code.length !== 6 || left === 0}>
                {busy ? t('loginBusy') : t('loginSignIn')}
              </Btn>
              <div className="grid grid-cols-2 gap-2">
                <Btn kind="ghost" disabled={busy || resendIn > 0} onClick={() => void send()}>
                  {resendIn > 0 ? `${t('loginResend')} (${resendIn})` : t('loginResend')}
                </Btn>
                <Btn kind="ghost" disabled={busy} onClick={() => { setStep('email'); setErr(''); setCode(''); }}>{t('loginChangeEmail')}</Btn>
              </div>
              <p className="text-sm text-neutral-700">{t('loginSpam')}</p>
              {devCode && <p className="rounded-lg border-2 border-dashed border-neutral-900 p-2 text-sm font-bold">DEV_LOGIN: {devCode}</p>}
            </form>
          )}
          {err && <p className="rounded-lg bg-stop px-3 py-2 text-sm font-bold text-white" role="alert">{err}</p>}
        </div>
        <p className="mt-8 text-sm text-neutral-700">{t('loginPrivacy')}</p>
      </div>
    </div>
  );
}
