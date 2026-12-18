import { describe, it, expect, beforeAll, afterAll, afterEach, vi } from 'vitest';
import { startServer, resetAuthTables, Visitor, linkFromEmail, newAccount, pathOf } from './helpers';

let base = '';
let close: () => Promise<void>;

beforeAll(async () => {
  await resetAuthTables();
  ({ base, close } = await startServer());
});
afterAll(async () => close());
afterEach(() => {
  vi.useRealTimers();
});

const signUp = async () => {
  const acc = newAccount();
  expect((await new Visitor(base).post('/api/auth/sign-up/email', { ...acc, name: acc.username })).status).toBe(200);
  return acc;
};
/** the confirmation link is no longer sent at sign-up — ask for one */
const askVerifyLink = async (email: string) => {
  expect((await new Visitor(base).post('/api/auth/send-verification-email', { email, callbackURL: '/verify-email?verified=1' })).status).toBe(200);
  return linkFromEmail(email, 'verify-email');
};
const isVerified = async (email: string) => {
  const { authPrisma } = await import('../src/auth/auth');
  return (await authPrisma.user.findUnique({ where: { email } }))?.emailVerified;
};
/** opening a verification link: success = no error, user verified */
const openVerify = async (link: string) => {
  const r = await new Visitor(base).get(pathOf(link));
  const failed = r.status >= 400 || (r.status === 302 && /error=/.test(r.location || ''));
  return { ...r, failed };
};

describe('4. expired and reused links fail', () => {
  it('verification link: works once, then fails', async () => {
    const acc = await signUp();
    const link = await askVerifyLink(acc.email);
    const first = await openVerify(link);
    expect(first.failed).toBe(false);
    expect(await isVerified(acc.email)).toBe(true);
    const second = await openVerify(link);
    expect(second.failed).toBe(true);
  });

  it('verification link: fails after it expires (1 hour)', async () => {
    const acc = await signUp();
    const link = await askVerifyLink(acc.email);
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(Date.now() + 61 * 60 * 1000);
    const r = await openVerify(link);
    expect(r.failed).toBe(true);
    vi.useRealTimers();
    expect(await isVerified(acc.email)).toBe(false);
  });

  it('reset link: works once, then fails', async () => {
    const acc = await signUp();
    await new Visitor(base).post('/api/auth/request-password-reset', { email: acc.email, redirectTo: '/reset-password' });
    const token = new URL(await linkFromEmail(acc.email, 'reset-password')).pathname.split('/').pop()!;
    expect((await new Visitor(base).post('/api/auth/reset-password', { newPassword: 'Fresh-Password-Alpha-1', token })).status).toBe(200);
    const again = await new Visitor(base).post('/api/auth/reset-password', { newPassword: 'Fresh-Password-Beta-2', token });
    expect(again.status).toBe(400);
  });

  it('reset link: fails after 30 minutes', async () => {
    const acc = await signUp();
    await new Visitor(base).post('/api/auth/request-password-reset', { email: acc.email, redirectTo: '/reset-password' });
    const token = new URL(await linkFromEmail(acc.email, 'reset-password')).pathname.split('/').pop()!;
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(Date.now() + 31 * 60 * 1000);
    const r = await new Visitor(base).post('/api/auth/reset-password', { newPassword: 'Fresh-Password-Gamma-3', token });
    vi.useRealTimers();
    expect(r.status).toBe(400);
  });

  it('a reset link that is still valid works (control)', async () => {
    const acc = await signUp();
    await new Visitor(base).post('/api/auth/request-password-reset', { email: acc.email, redirectTo: '/reset-password' });
    const token = new URL(await linkFromEmail(acc.email, 'reset-password')).pathname.split('/').pop()!;
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(Date.now() + 29 * 60 * 1000);
    const r = await new Visitor(base).post('/api/auth/reset-password', { newPassword: 'Fresh-Password-Delta-4', token });
    vi.useRealTimers();
    expect(r.status).toBe(200);
  });
});
