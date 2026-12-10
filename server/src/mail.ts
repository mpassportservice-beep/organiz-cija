import nodemailer, { type Transporter } from 'nodemailer';
import type { Lang } from '@spray/shared';
import { config } from './config';

/**
 * Outgoing e-mail over any SMTP service (Gmail with an app password, Brevo, Mailgun, the farm's own mail server…).
 * Configured by SMTP_HOST / SMTP_PORT / SMTP_USER / SMTP_PASS / MAIL_FROM.
 */
let transport: Transporter | null = null;

export const mailConfigured = () => !!(config.mail.host && config.mail.from);

function tx(): Transporter {
  transport ??= nodemailer.createTransport({
    host: config.mail.host,
    port: config.mail.port,
    secure: config.mail.port === 465, // 465 = TLS from the start; 587 = STARTTLS
    requireTLS: config.mail.port !== 465,
    auth: config.mail.user ? { user: config.mail.user, pass: config.mail.pass } : undefined,
    connectionTimeout: 15_000, greetingTimeout: 15_000, socketTimeout: 20_000,
  });
  return transport;
}

const TEXT = {
  lv: { subject: 'pieteikšanās kods', intro: 'Jūsu pieteikšanās kods lietotnē Smidzināšanas logs:', valid: 'Kods derīgs 10 minūtes un der vienu reizi.', ignore: 'Ja jūs nepieteicāties, šo vēstuli var ignorēt – bez koda neviens nevar ieiet jūsu kontā.' },
  en: { subject: 'sign-in code', intro: 'Your sign-in code for Spray Window:', valid: 'The code is valid for 10 minutes and works once.', ignore: 'If you did not try to sign in, ignore this e-mail – nobody can get into your account without the code.' },
  ru: { subject: 'код для входа', intro: 'Ваш код для входа в приложение «Окно опрыскивания»:', valid: 'Код действует 10 минут и только один раз.', ignore: 'Если вы не пытались войти, просто проигнорируйте это письмо — без кода никто не войдёт в ваш аккаунт.' },
};

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

/** The mail with the 6-digit code; the code is also in the subject so it shows in the phone's notification. */
export function codeMail(code: string, lang: Lang) {
  const t = TEXT[lang] ?? TEXT.lv;
  const spaced = `${code.slice(0, 3)} ${code.slice(3)}`;
  return {
    subject: `${spaced} – ${t.subject}`,
    text: `${t.intro}\n\n    ${spaced}\n\n${t.valid}\n${t.ignore}\n`,
    html: `<div style="font-family:system-ui,Arial,sans-serif;font-size:16px;color:#111;max-width:480px">
<p>${esc(t.intro)}</p>
<p style="font-size:34px;font-weight:800;letter-spacing:6px;margin:16px 0">${spaced}</p>
<p>${esc(t.valid)}</p><p style="color:#555;font-size:14px">${esc(t.ignore)}</p></div>`,
  };
}

export async function sendCode(to: string, code: string, lang: Lang): Promise<void> {
  const m = codeMail(code, lang);
  await tx().sendMail({ from: config.mail.from, to, subject: m.subject, text: m.text, html: m.html });
}
