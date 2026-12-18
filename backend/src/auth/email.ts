import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { Resend } from 'resend';

/**
 * The ONE way the app sends email (verification, password reset, …).
 *
 * - production: sent through Resend (RESEND_API_KEY + EMAIL_FROM must be set).
 * - development / test: written as JSON files to EMAIL_CAPTURE_DIR (default backend/.mail-outbox),
 *   never sent. Capture is refused in production, whatever the environment variables say.
 * - Addresses on the reserved ".invalid" domain (placeholders for accounts without an email)
 *   are never sent to, in any environment.
 */
export interface OutgoingEmail {
  to: string;
  subject: string;
  text: string;
  html: string;
  /** what kind of email this is, e.g. "verify-email" — kept with captured mail for tests */
  kind: string;
}

const isProduction = () => process.env.NODE_ENV === 'production';

export const isUndeliverable = (address: string) => /\.invalid$/i.test(address.trim());

export function captureDir(): string {
  if (isProduction()) throw new Error('Email capture is not available in production');
  return process.env.EMAIL_CAPTURE_DIR
    ? path.resolve(process.env.EMAIL_CAPTURE_DIR)
    : path.resolve(__dirname, '../../.mail-outbox');
}

let resendClient: Resend | null = null;

export async function sendEmail(mail: OutgoingEmail): Promise<void> {
  if (isUndeliverable(mail.to)) {
    // placeholder address — there is nobody to send to
    return;
  }
  if (isProduction()) {
    const key = process.env.RESEND_API_KEY;
    const from = process.env.EMAIL_FROM;
    if (!key || !from) throw new Error('Email is not configured: set RESEND_API_KEY and EMAIL_FROM');
    resendClient ??= new Resend(key);
    const { error } = await resendClient.emails.send({ from, to: mail.to, subject: mail.subject, text: mail.text, html: mail.html });
    if (error) throw new Error(`Email could not be sent (${error.name})`);
    return;
  }
  // development / test: keep the email on disk instead of sending it
  const dir = captureDir();
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, `${Date.now()}-${crypto.randomBytes(4).toString('hex')}-${mail.kind}.json`);
  fs.writeFileSync(file, JSON.stringify({ ...mail, sentAt: new Date().toISOString() }, null, 2));
}

/** Tests and local development: the captured emails for one address, newest last. */
export function readCapturedEmails(to?: string): (OutgoingEmail & { sentAt: string; file: string })[] {
  const dir = captureDir();
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir)
    .filter((f) => f.endsWith('.json'))
    .sort()
    .map((f) => ({ ...JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')), file: f }))
    .filter((m) => !to || m.to.toLowerCase() === to.toLowerCase());
}

const escapeHtml = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] as string));

/** A plain, readable email that shows a one-time code (no links, no tracking, no images). */
export function codeEmail(title: string, intro: string, code: string, outro: string) {
  const text = `${title}\n\n${intro}\n\nYour code: ${code}\n\n${outro}\n\n— StampDraw`;
  const html = `<!doctype html><html><body style="font-family:Arial,sans-serif;font-size:16px;line-height:1.5;color:#0f172a;max-width:560px;margin:auto;padding:24px">
<h1 style="font-size:22px;margin:0 0 16px">${escapeHtml(title)}</h1>
<p>${escapeHtml(intro)}</p>
<p style="margin:28px 0;font-size:32px;font-weight:bold;letter-spacing:8px;font-family:Consolas,monospace">${escapeHtml(code)}</p>
<p style="font-size:14px;color:#475569">${escapeHtml(outro)}</p>
<p>— StampDraw</p></body></html>`;
  return { text, html };
}

/** A plain, readable email with one button (no tracking, no images). */
export function simpleEmail(title: string, intro: string, buttonText: string, url: string, outro: string) {
  const text = `${title}\n\n${intro}\n\n${buttonText}: ${url}\n\n${outro}\n\n— StampDraw`;
  const html = `<!doctype html><html><body style="font-family:Arial,sans-serif;font-size:16px;line-height:1.5;color:#0f172a;max-width:560px;margin:auto;padding:24px">
<h1 style="font-size:22px;margin:0 0 16px">${escapeHtml(title)}</h1>
<p>${escapeHtml(intro)}</p>
<p style="margin:28px 0"><a href="${escapeHtml(url)}" style="background:#1a47b0;color:#fff;text-decoration:none;padding:14px 22px;border-radius:10px;font-weight:bold;display:inline-block">${escapeHtml(buttonText)}</a></p>
<p style="font-size:14px;color:#475569">If the button does not work, copy this link into your browser:<br><span style="word-break:break-all">${escapeHtml(url)}</span></p>
<p style="font-size:14px;color:#475569">${escapeHtml(outro)}</p>
<p>— StampDraw</p></body></html>`;
  return { text, html };
}
