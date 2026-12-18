import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { startServer, resetAuthTables, Visitor, linkFromEmail, newAccount, pathOf } from './helpers';

let base = '';
let close: () => Promise<void>;
let prisma: any;

const UA_ANDROID = 'Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36';

beforeAll(async () => {
  await resetAuthTables();
  ({ base, close } = await startServer());
  ({ authPrisma: prisma } = await import('../src/auth/auth'));
});
afterAll(async () => close());

async function verifiedAccount() {
  const acc = newAccount();
  const v = new Visitor(base);
  expect((await v.post('/api/auth/sign-up/email', { ...acc, name: acc.username })).status).toBe(200);
  const user = await prisma.user.findUnique({ where: { email: acc.email } });
  return { acc, userId: user.id as string };
}
const eventsFor = (where: object) => prisma.loginEvent.findMany({ where, orderBy: { createdAt: 'asc' } });
const settle = () => new Promise((r) => setTimeout(r, 150));

describe('login activity', () => {
  it('records success, wrong password and unknown account for email, username and mobile', async () => {
    const { acc, userId } = await verifiedAccount();
    const v = new Visitor(base);
    const h = { 'user-agent': UA_ANDROID, 'cf-ipcountry': 'IN', 'cf-ipcity': 'Kochi' };

    expect((await v.req('POST', '/api/auth/sign-in/email', { email: acc.email, password: acc.password }, h)).status).toBe(200);
    expect((await v.req('POST', '/api/auth/sign-in/email', { email: acc.email, password: 'Wrong-Password-123' }, h)).status).toBe(401);
    expect((await v.req('POST', '/api/auth/sign-in/username', { username: acc.username, password: acc.password }, h)).status).toBe(200);
    expect((await v.req('POST', '/api/auth/sign-in/username', { username: acc.mobile, password: acc.password }, h)).status).toBe(200);
    expect((await v.req('POST', '/api/auth/sign-in/email', { email: 'nobody-here@example.com', password: 'Wrong-Password-123' }, h)).status).toBe(401);
    await settle();

    const mine = await eventsFor({ userId });
    expect(mine.map((e: any) => `${e.method}:${e.result}`)).toEqual(['sign_up:success', 'email:success', 'email:wrong_password', 'username:success', 'mobile:success']);
    const first = mine[1]; // the email login (mine[0] is the sign-up)
    expect(first.ip).toBe(v.ip);
    expect(first.device).toBe('Mobile');
    expect(first.browser).toBe('Chrome 131');
    expect(first.os).toBe('Android 14');
    expect(first.country).toBe('IN');
    expect(first.city).toBe('Kochi');

    const unknown = await eventsFor({ userId: null, method: 'email', result: 'unknown_account' });
    expect(unknown.length).toBeGreaterThanOrEqual(1);
  });

  it('never stores a password, the typed email / username / number, or a token', async () => {
    const { acc } = await verifiedAccount();
    const v = new Visitor(base);
    await v.post('/api/auth/sign-in/email', { email: acc.email, password: acc.password });
    await v.post('/api/auth/sign-in/email', { email: 'ghost-person@example.com', password: 'Secret-Value-987' });
    await settle();
    const all = JSON.stringify(await prisma.loginEvent.findMany());
    for (const secret of [acc.password, 'Secret-Value-987', acc.email, 'ghost-person@example.com', acc.username, acc.mobile]) {
      expect(all).not.toContain(secret);
    }
    const sessionTokens = (await prisma.session.findMany({ select: { token: true } })).map((s: any) => s.token);
    for (const t of sessionTokens) expect(all).not.toContain(t);
  });

  it('records sign-out and a password reset, and the visitor still gets the usual answers', async () => {
    const { acc, userId } = await verifiedAccount();
    const v = new Visitor(base);
    await v.post('/api/auth/sign-in/email', { email: acc.email, password: acc.password });
    expect((await v.post('/api/auth/sign-out', {})).status).toBe(200);

    await new Visitor(base).post('/api/auth/request-password-reset', { email: acc.email, redirectTo: '/reset-password' });
    const link = await linkFromEmail(acc.email, 'reset-password');
    const token = new URL(link).pathname.split('/').pop()!;
    const r = await new Visitor(base).post('/api/auth/reset-password', { token, newPassword: 'Another-Lantern-58-Quiet' });
    expect(r.status).toBe(200);
    await settle();
    const kinds = (await eventsFor({ userId })).map((e: any) => `${e.method}:${e.result}`);
    expect(kinds).toContain('sign_out:success');
    expect(kinds).toContain('password_reset:success');
  });

  it('records a refused attempt for a disabled account and for too many tries', async () => {
    const { acc, userId } = await verifiedAccount();
    const { db } = await import('../src/services/db.service');
    await db.updateUser(userId, { status: 'INACTIVE' } as any);
    const v = new Visitor(base);
    expect((await v.post('/api/auth/sign-in/email', { email: acc.email, password: acc.password })).status).not.toBe(200);
    await db.updateUser(userId, { status: 'ACTIVE' } as any);

    const spam = new Visitor(base);
    let limited = false;
    for (let i = 0; i < 8 && !limited; i++) {
      limited = (await spam.post('/api/auth/sign-in/email', { email: 'nobody-x@example.com', password: 'Wrong-Password-123' })).status === 429;
    }
    expect(limited).toBe(true);
    await settle();
    expect((await eventsFor({ userId, result: 'disabled' })).length).toBe(1);
    expect((await eventsFor({ ip: spam.ip, result: 'rate_limited' })).length).toBeGreaterThanOrEqual(1);
  });

  it('keeps 90 days: older rows are deleted by the daily cleanup', async () => {
    const { runMaintenance } = await import('../src/services/maintenance');
    const day = 24 * 60 * 60 * 1000;
    await prisma.loginEvent.createMany({
      data: [
        { id: 'old-1', result: 'success', method: 'email', createdAt: new Date(Date.now() - 91 * day) },
        { id: 'recent-1', result: 'success', method: 'email', createdAt: new Date(Date.now() - 89 * day) },
      ],
    });
    const res = await runMaintenance();
    expect(res.loginEvents).toBeGreaterThanOrEqual(1);
    expect(await prisma.loginEvent.findUnique({ where: { id: 'old-1' } })).toBeNull();
    expect(await prisma.loginEvent.findUnique({ where: { id: 'recent-1' } })).not.toBeNull();
  });
});

describe('sign-up', () => {
  it('signing up signs in, and that first sign-in is in the login history', async () => {
    const { acc, userId } = await verifiedAccount();
    await settle();
    const first = (await eventsFor({ userId }))[0];
    expect(first).toMatchObject({ method: 'sign_up', result: 'success' });
    expect(JSON.stringify(first)).not.toContain(acc.password);
  });
});

describe('user-agent reader', () => {
  it('reads device, browser and OS', async () => {
    const { readUserAgent } = await import('../src/auth/login-events');
    expect(readUserAgent(UA_ANDROID)).toEqual({ device: 'Mobile', browser: 'Chrome 131', os: 'Android 14' });
    expect(readUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0')).toEqual({ device: 'Desktop', browser: 'Edge 131', os: 'Windows 10/11' });
    expect(readUserAgent('Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1')).toEqual({ device: 'Mobile', browser: 'Safari 17', os: 'iOS 17' });
    expect(readUserAgent(null)).toEqual({ device: null, browser: null, os: null });
  });
});
