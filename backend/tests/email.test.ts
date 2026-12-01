import { describe, it, expect } from 'vitest';
import fs from 'fs';
import { sendEmail, captureDir, readCapturedEmails, isUndeliverable } from '../src/auth/email';

describe('email adapter', () => {
  it('development / test: emails are captured on disk, not sent', async () => {
    const to = `capture_${Date.now()}@example.com`;
    await sendEmail({ to, subject: 's', text: 't https://x', html: '<p>t</p>', kind: 'verify-email' });
    const mails = readCapturedEmails(to);
    expect(mails).toHaveLength(1);
    expect(fs.existsSync(captureDir())).toBe(true);
  });

  it('".invalid" placeholder addresses are never sent to (not even captured)', async () => {
    const to = `user123@no-email.invalid`;
    expect(isUndeliverable(to)).toBe(true);
    await sendEmail({ to, subject: 's', text: 't', html: 't', kind: 'verify-email' });
    expect(readCapturedEmails(to)).toHaveLength(0);
  });

  it('capture is impossible in production, whatever EMAIL_CAPTURE_DIR says', async () => {
    const before = process.env.NODE_ENV;
    const key = process.env.RESEND_API_KEY;
    process.env.NODE_ENV = 'production';
    delete process.env.RESEND_API_KEY;
    try {
      expect(() => captureDir()).toThrow(/not available in production/);
      // without a real provider configured, production refuses to "send" (it never falls back to capture)
      await expect(sendEmail({ to: 'a@example.com', subject: 's', text: 't', html: 't', kind: 'verify-email' })).rejects.toThrow(/not configured/);
    } finally {
      process.env.NODE_ENV = before;
      if (key) process.env.RESEND_API_KEY = key;
    }
  });
});
