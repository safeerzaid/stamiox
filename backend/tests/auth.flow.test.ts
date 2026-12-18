import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import bcrypt from 'bcryptjs';
import { startServer, resetAuthTables, Visitor, linkFromEmail, newAccount, pathOf } from './helpers';

let base = '';
let close: () => Promise<void>;

beforeAll(async () => {
  await resetAuthTables();
  ({ base, close } = await startServer());
});
afterAll(async () => close());

/** sign up — this also signs in (no email confirmation) */
async function signUp(_unused?: boolean) {
  const acc = newAccount();
  const v = new Visitor(base);
  const res = await v.post('/api/auth/sign-up/email', { ...acc, name: acc.username });
  expect(res.status).toBe(200);
  return { acc, v };
}

describe('1. sign up (signed in at once), log out, log in', () => {
  it('works with email, username and mobile number', async () => {
    const { acc, v: signedUp } = await signUp(true);

    // sign-up signs straight in: the account and the protected APIs work at once
    expect((await signedUp.get('/api/account/me')).status).toBe(200);
    expect((await signedUp.get('/api/projects')).status).toBe(200);
    // a visitor without the cookie is not signed in
    expect((await new Visitor(base).get('/api/account/me')).status).toBe(401);

    const byEmail = new Visitor(base);
    const r1 = await byEmail.post('/api/auth/sign-in/email', { email: acc.email, password: acc.password });
    expect(r1.status).toBe(200);
    const me = await byEmail.get('/api/account/me');
    expect(me.status).toBe(200);
    expect(me.json.user.mobile).toBe(`+91${acc.mobile}`);

    const byUsername = new Visitor(base);
    expect((await byUsername.post('/api/auth/sign-in/username', { username: acc.username, password: acc.password })).status).toBe(200);

    const byMobile = new Visitor(base);
    expect((await byMobile.post('/api/auth/sign-in/username', { username: acc.mobile, password: acc.password })).status).toBe(200);
    expect((await byMobile.get('/api/projects')).status).toBe(200);

    // log out ends that session
    expect((await byEmail.post('/api/auth/sign-out', {})).status).toBe(200);
    expect((await byEmail.get('/api/account/me')).status).toBe(401);
    expect((await byEmail.get('/api/projects')).status).toBe(401);
  });
});

describe('2. no email confirmation step', () => {
  it('a new account uses every protected API at once, and no confirmation email is sent', async () => {
    const { acc } = await signUp(false);
    const v = new Visitor(base);
    expect((await v.post('/api/auth/sign-in/username', { username: acc.username, password: acc.password })).status).toBe(200);
    for (const [method, path] of [
      ['GET', '/api/projects'],
      ['POST', '/api/projects'],
      ['GET', '/api/exports/quota'],
      ['GET', '/api/favourites'],
    ] as const) {
      const r = await v.req(method, path, method === 'POST' ? { title: 'x' } : undefined);
      expect(r.status, `${method} ${path}`).toBeLessThan(300);
    }
    const { readCapturedEmails } = await import('../src/auth/email');
    expect(readCapturedEmails(acc.email).filter((m) => m.kind === 'verify-email')).toEqual([]);
  });
});

describe('3. wrong password and unknown account give the same answer', () => {
  it('email login', async () => {
    const { acc } = await signUp(true);
    const wrong = await new Visitor(base).post('/api/auth/sign-in/email', { email: acc.email, password: 'Totally-Wrong-Pass-1' });
    const unknown = await new Visitor(base).post('/api/auth/sign-in/email', { email: `nobody_${Date.now()}@example.com`, password: 'Totally-Wrong-Pass-1' });
    expect(wrong.status).toBe(401);
    expect(unknown.status).toBe(wrong.status);
    expect(unknown.json.message).toBe(wrong.json.message);
    expect(unknown.json.code).toBe(wrong.json.code);
  });

  it('username and mobile login', async () => {
    const { acc } = await signUp(true);
    const wrong = await new Visitor(base).post('/api/auth/sign-in/username', { username: acc.username, password: 'Totally-Wrong-Pass-1' });
    const unknownUser = await new Visitor(base).post('/api/auth/sign-in/username', { username: `nobody${Date.now() % 1e6}`, password: 'x-Totally-Wrong-1' });
    const unknownMobile = await new Visitor(base).post('/api/auth/sign-in/username', { username: '9000000001', password: 'x-Totally-Wrong-1' });
    const wrongMobilePw = await new Visitor(base).post('/api/auth/sign-in/username', { username: acc.mobile, password: 'x-Totally-Wrong-1' });
    for (const r of [unknownUser, unknownMobile, wrongMobilePw]) {
      expect(r.status).toBe(wrong.status);
      expect(r.json.message).toBe(wrong.json.message);
      expect(r.json.code).toBe(wrong.json.code);
    }
  });

  it('sign-up with an email that already exists is refused, signs nobody in and leaves the account alone', async () => {
    const { acc } = await signUp(true);
    const again = newAccount();
    const intruder = new Visitor(base);
    const existing = await intruder.post('/api/auth/sign-up/email', { ...again, email: acc.email, name: again.username });
    expect(existing.status).toBeGreaterThanOrEqual(400);
    expect((await intruder.get('/api/account/me')).status).toBe(401);
    // the real owner still logs in with their own password
    expect((await new Visitor(base).post('/api/auth/sign-in/email', { email: acc.email, password: acc.password })).status).toBe(200);
  });

  it('sign-up with a mobile number that is already registered says so clearly', async () => {
    const { acc } = await signUp(true);
    const again = newAccount();
    const v = new Visitor(base);
    const r = await v.post('/api/auth/sign-up/email', { ...again, mobile: acc.mobile, name: again.username });
    expect(r.status).toBe(422);
    expect(r.json.message).toMatch(/mobile number is already registered/);
    expect((await v.get('/api/account/me')).status).toBe(401);
  });

  it('password reset request gives the same answer for unknown emails', async () => {
    const { acc } = await signUp(true);
    const known = await new Visitor(base).post('/api/auth/request-password-reset', { email: acc.email, redirectTo: '/reset-password' });
    const unknown = await new Visitor(base).post('/api/auth/request-password-reset', { email: `nobody_${Date.now()}@example.com`, redirectTo: '/reset-password' });
    expect(known.status).toBe(200);
    expect(unknown.status).toBe(200);
    expect(unknown.json).toEqual(known.json);
  });
});

describe('5. a password reset signs out every old session', () => {
  it('old session stops working; new password works; old one does not', async () => {
    const { acc } = await signUp(true);
    const oldSession = new Visitor(base);
    expect((await oldSession.post('/api/auth/sign-in/email', { email: acc.email, password: acc.password })).status).toBe(200);
    expect((await oldSession.get('/api/projects')).status).toBe(200);

    await new Visitor(base).post('/api/auth/request-password-reset', { email: acc.email, redirectTo: '/reset-password' });
    const link = await linkFromEmail(acc.email, 'reset-password');
    const token = new URL(link).pathname.split('/').pop()!;
    const newPassword = 'Another-Strong-Pass-58';
    expect((await new Visitor(base).post('/api/auth/reset-password', { newPassword, token })).status).toBe(200);

    expect((await oldSession.get('/api/projects')).status).toBe(401);
    expect((await new Visitor(base).post('/api/auth/sign-in/email', { email: acc.email, password: acc.password })).status).toBe(401);
    expect((await new Visitor(base).post('/api/auth/sign-in/email', { email: acc.email, password: newPassword })).status).toBe(200);
  });
});

describe('7. logged-out requests to protected APIs are rejected', () => {
  it.each([
    ['GET', '/api/account/me'],
    ['GET', '/api/projects'],
    ['POST', '/api/projects'],
    ['PUT', '/api/projects/anything'],
    ['DELETE', '/api/projects/anything'],
    ['GET', '/api/exports/quota'],
    ['POST', '/api/exports/consume'],
    ['GET', '/api/favourites'],
    ['POST', '/api/favourites/sync'],
  ])('%s %s → 401', async (method, path) => {
    const r = await new Visitor(base).req(method, path, method === 'GET' || method === 'DELETE' ? undefined : {});
    expect(r.status).toBe(401);
  });

  it('old JWT endpoints are gone, and a forged Bearer token is not accepted', async () => {
    const v = new Visitor(base);
    for (const p of ['/api/auth/register', '/api/auth/login', '/api/auth/demo-login']) {
      expect((await v.post(p, {})).status).toBe(404);
    }
    const r = await v.req('GET', '/api/projects', undefined, { authorization: 'Bearer eyJhbGciOiJIUzI1NiJ9.e30.x' });
    expect(r.status).toBe(401);
  });
});

describe('10. a user copied from the old system logs in with the old password', () => {
  it('bcrypt hash is accepted once and re-saved as Argon2id', async () => {
    const { authPrisma } = await import('../src/auth/auth');
    const { db } = await import('../src/services/db.service');
    const id = `legacy_${Date.now()}`;
    const password = 'Old-Bcrypt-Password-77';
    const username = `legacy${Date.now() % 1e7}`;
    await db.createUser({ id, email: 'legacy@example.com', passwordHash: '', name: 'Legacy', username });
    await authPrisma.user.create({ data: { id, name: 'Legacy', email: `legacy_${Date.now()}@example.com`, emailVerified: true, username, displayUsername: username } });
    await authPrisma.account.create({ data: { id: `acc_${id}`, accountId: id, providerId: 'credential', userId: id, password: await bcrypt.hash(password, 10), updatedAt: new Date() } });

    const v = new Visitor(base);
    expect((await v.post('/api/auth/sign-in/username', { username, password })).status).toBe(200);
    const after = await authPrisma.account.findFirst({ where: { userId: id, providerId: 'credential' } });
    expect(after?.password?.startsWith('$argon2id$')).toBe(true);
    // and the same password still works with the new hash
    expect((await new Visitor(base).post('/api/auth/sign-in/username', { username, password })).status).toBe(200);
  });
});

describe('breached passwords', () => {
  it('a password known from a data leak is refused at sign-up', async () => {
    const r = await new Visitor(base).post('/api/auth/sign-up/email', { ...newAccount(), password: 'Breached-Password-123', name: 'x' });
    expect(r.status).toBe(400);
    expect(r.json.code).toBe('PASSWORD_COMPROMISED');
  });
  it('if the check service is down, sign-up still works (fail open)', async () => {
    (globalThis as any).__HIBP_DOWN = true;
    try {
      const r = await new Visitor(base).post('/api/auth/sign-up/email', { ...newAccount(), name: 'x' });
      expect(r.status).toBe(200);
    } finally {
      (globalThis as any).__HIBP_DOWN = false;
    }
  });
});

describe('11. existing features still work with the new session', () => {
  it('stamp designs: create, list, read, update, delete — and another user cannot touch them', async () => {
    const owner = (await signUp(true)).acc;
    const v = new Visitor(base);
    await v.post('/api/auth/sign-in/email', { email: owner.email, password: owner.password });
    const created = await v.post('/api/projects', { title: 'Office seal', shape: 'ROUND', widthMm: 40, heightMm: 40, inkColor: '#111827', elementsJson: [] });
    expect([200, 201]).toContain(created.status);
    const id = created.json.project?.id;
    expect(id).toBeTruthy();
    expect((await v.get('/api/projects')).json.projects.some((p: any) => p.id === id)).toBe(true);
    expect((await v.get(`/api/projects/${id}`)).status).toBe(200);
    expect((await v.req('PUT', `/api/projects/${id}`, { title: 'Office seal v2' })).status).toBe(200);

    const other = (await signUp(true)).acc;
    const o = new Visitor(base);
    await o.post('/api/auth/sign-in/email', { email: other.email, password: other.password });
    expect((await o.get(`/api/projects/${id}`)).status).toBe(403);
    expect([403, 404]).toContain((await o.req('PUT', `/api/projects/${id}`, { title: 'hacked' })).status);
    expect([403, 404]).toContain((await o.req('DELETE', `/api/projects/${id}`)).status);

    expect((await v.req('DELETE', `/api/projects/${id}`)).status).toBe(200);
  });

  it('public pages\' data still loads without logging in (templates, catalog)', async () => {
    const v = new Visitor(base);
    expect((await v.get('/api/templates')).status).toBe(200);
    expect((await v.get('/api/templates/catalog')).status).toBe(200);
    expect((await v.get('/health')).status).toBe(200);
  });

  it('export allowance works for a verified user', async () => {
    const acc = (await signUp(true)).acc;
    const v = new Visitor(base);
    await v.post('/api/auth/sign-in/email', { email: acc.email, password: acc.password });
    const q = await v.get('/api/exports/quota');
    expect(q.status).toBe(200);
  });
});
