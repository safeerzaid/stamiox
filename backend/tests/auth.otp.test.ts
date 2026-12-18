import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { startServer, resetAuthTables, Visitor, codeFromEmail, newAccount } from './helpers';
import { authPrisma } from '../src/auth/auth-prisma';

let base = '';
let close: () => Promise<void>;

beforeAll(async () => {
  await resetAuthTables();
  ({ base, close } = await startServer());
});
afterAll(async () => close());

async function signUp() {
  const acc = newAccount();
  const v = new Visitor(base);
  expect((await v.post('/api/auth/sign-up/email', { ...acc, name: acc.username })).status).toBe(200);
  return { acc, v };
}

const askCode = (email: string) => new Visitor(base).post('/api/auth/email-otp/request-password-reset', { email });

describe('forgot password with a 6-digit code by email', () => {
  it('gives the same answer whether or not an account uses the email', async () => {
    const { acc } = await signUp();
    const known = await askCode(acc.email);
    const unknown = await askCode(`nobody_${Date.now()}@example.com`);
    expect(known.status).toBe(200);
    expect(unknown.status).toBe(200);
    expect(unknown.json).toEqual(known.json);
    expect(await codeFromEmail(acc.email)).toMatch(/^\d{6}$/);
  });

  it('the code resets the password once, signs out old sessions, and the old password stops working', async () => {
    const { acc, v: oldSession } = await signUp();
    expect((await oldSession.get('/api/projects')).status).toBe(200);

    await askCode(acc.email);
    const otp = await codeFromEmail(acc.email);
    const password = 'Another-Quiet-Harbour-73';
    const r = await new Visitor(base).post('/api/auth/email-otp/reset-password', { email: acc.email, otp, password });
    expect(r.status).toBe(200);

    expect((await oldSession.get('/api/projects')).status).toBe(401);
    expect((await new Visitor(base).post('/api/auth/sign-in/email', { email: acc.email, password: acc.password })).status).toBe(401);
    expect((await new Visitor(base).post('/api/auth/sign-in/email', { email: acc.email, password })).status).toBe(200);

    // the same code a second time is refused
    const again = await new Visitor(base).post('/api/auth/email-otp/reset-password', { email: acc.email, otp, password: 'Yet-Another-Harbour-74' });
    expect(again.status).toBe(400);

    // recorded in the login activity
    const user = await authPrisma.user.findUnique({ where: { email: acc.email }, select: { id: true } });
    const ev = await authPrisma.loginEvent.findMany({ where: { userId: user!.id, method: 'password_reset' } });
    expect(ev.some((e) => e.result === 'success')).toBe(true);
  });

  it('a wrong code is refused, and after 5 wrong tries even the right code stops working', async () => {
    const { acc } = await signUp();
    await askCode(acc.email);
    const otp = await codeFromEmail(acc.email);
    const wrong = otp === '000000' ? '111111' : '000000';
    const v = new Visitor(base);
    for (let i = 0; i < 5; i++) {
      const r = await v.post('/api/auth/email-otp/reset-password', { email: acc.email, otp: wrong, password: 'Wrong-Try-Harbour-75' });
      expect(r.status).toBe(400);
    }
    const late = await v.post('/api/auth/email-otp/reset-password', { email: acc.email, otp, password: 'Right-Late-Harbour-76' });
    expect(late.status).toBe(403);
    expect(late.json.code).toBe('TOO_MANY_ATTEMPTS');
    expect((await new Visitor(base).post('/api/auth/sign-in/email', { email: acc.email, password: acc.password })).status).toBe(200);
  });

  it('a code that is not 6 digits, or a too-short password, is refused before anything is checked', async () => {
    const { acc } = await signUp();
    const v = new Visitor(base);
    expect((await v.post('/api/auth/email-otp/reset-password', { email: acc.email, otp: '12ab', password: 'Fine-Length-Pass-77' })).status).toBe(400);
    expect((await v.post('/api/auth/email-otp/reset-password', { email: acc.email, otp: '123456', password: 'short' })).status).toBe(400);
  });

  it('the database keeps only a hashed code', async () => {
    const { acc } = await signUp();
    await askCode(acc.email);
    const otp = await codeFromEmail(acc.email);
    const rows = await authPrisma.verification.findMany({ where: { identifier: { contains: acc.email } } });
    expect(rows.length).toBeGreaterThan(0);
    for (const r of rows) expect(r.value).not.toContain(otp);
  });

  it('email codes cannot be used to sign in, sign up or change an email', async () => {
    const v = new Visitor(base);
    for (const p of [
      '/api/auth/sign-in/email-otp',
      '/api/auth/email-otp/send-verification-otp',
      '/api/auth/email-otp/check-verification-otp',
      '/api/auth/email-otp/verify-email',
      '/api/auth/email-otp/request-email-change',
      '/api/auth/email-otp/change-email',
      '/api/auth/forget-password/email-otp',
    ]) {
      expect((await v.post(p, { email: `x_${Date.now()}@example.com`, otp: '123456', type: 'sign-in' })).status, p).toBe(404);
    }
  });
});
