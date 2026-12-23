import nodemailer from 'nodemailer';

/** @typedef {{to: string, subject: string, text: string}} Mail */
/** @type {((mail: Mail) => Promise<void>) | null} */
let injected = null;
/** @type {import('nodemailer').Transporter | null} */
let transport = null;

/** Used by local development and tests to capture mail instead of sending it. */
export function setMailer(/** @type {typeof injected} */ fn) { injected = fn; }

const config = () => {
  const host = process.env.SMTP_HOST || 'smtp.gmail.com';
  const pass = (process.env.SMTP_PASS || '').trim();
  return {
    user: (process.env.SMTP_USER || '').trim(),
    // Google shows app passwords in groups of four; the spaces are not part of them.
    pass: host === 'smtp.gmail.com' ? pass.replace(/\s+/g, '') : pass,
    host,
    port: Number(process.env.SMTP_PORT || 465),
  };
};
export const hasMailer = () => Boolean(injected || (config().user && config().pass));

export const siteUrl = () => (process.env.SITE_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : 'http://localhost:5173')).replace(/\/$/, '');

/** Words typed by a person, made safe to quote in our emails: links are taken out so nobody can send theirs under our name. */
export const quoted = (/** @type {string} */ s) =>
  s.replace(/(?:[a-z][a-z0-9+.-]*:\/\/|www\.)\S+|\b(?:[a-z0-9-]+\.)+[a-z]{2,}\/\S*/gi, '[link removed]');

const escapeHtml = (/** @type {string} */ s) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** @param {Mail} mail */
export async function sendMail(mail) {
  const clean = { ...mail, subject: mail.subject.replace(/[\r\n]+/g, ' ').slice(0, 180) };
  if (injected) return injected(clean);
  const { user, pass, host, port } = config();
  transport ??= nodemailer.createTransport({ host, port, secure: port === 465, auth: { user, pass }, connectionTimeout: 8000, socketTimeout: 10_000 });
  const body = escapeHtml(clean.text)
    .replace(/https?:\/\/[^\s&]+/g, (u) => (u === siteUrl() || u.startsWith(`${siteUrl()}/`) ? `<a href="${u}" style="color:#12131a">${u}</a>` : u))
    .replace(/\n/g, '<br>');
  await transport.sendMail({
    from: { name: 'Internify', address: process.env.MAIL_FROM || user },
    to: clean.to,
    subject: clean.subject,
    text: clean.text,
    html: `<div style="font:16px/1.6 system-ui,sans-serif;color:#12131a;max-width:560px">${body}</div>`,
  });
}

/** Notices must never fail the action that caused them. */
export async function notify(/** @type {Mail} */ mail) {
  try { await sendMail(mail); } catch (err) { console.error('notice not sent:', err instanceof Error ? err.message : err); }
}
