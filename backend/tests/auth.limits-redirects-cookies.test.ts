import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { startServer, resetAuthTables, Visitor, newAccount, linkFromEmail, pathOf } from './helpers';
import { safeInternalPath } from '../src/auth/schemas';

let base = '';
let close: () => Promise<void>;

beforeAll(async () => {
  await resetAuthTables();
  ({ base, close } = await startServer());
});
afterAll(async () => close());

const verifiedAccount = async () => {
  const acc = newAccount();
  await new Visitor(base).post('/api/auth/sign-up/email', { ...acc, name: acc.username });
  await new Visitor(base).get(pathOf(await linkFromEmail(acc.email, 'verify-email')));
  return acc;
};

describe('6. rate limits (stored in the database)', () => {
  it('email login: the 6th attempt within a minute is refused with 429', async () => {
    const acc = await verifiedAccount();
    const v = new Visitor(base); // one client address
    const statuses: number[] = [];
    for (let i = 0; i < 6; i++) statuses.push((await v.post('/api/auth/sign-in/email', { email: acc.email, password: 'Wrong-Password-x1' })).status);
    expect(statuses.slice(0, 5)).toEqual([401, 401, 401, 401, 401]);
    expect(statuses[5]).toBe(429);
    // even the right password is refused while limited
    expect((await v.post('/api/auth/sign-in/email', { email: acc.email, password: acc.password })).status).toBe(429);
  });

  it('username / mobile login is limited the same way', async () => {
    const acc = await verifiedAccount();
    const v = new Visitor(base);
    const statuses: number[] = [];
    for (let i = 0; i < 6; i++) statuses.push((await v.post('/api/auth/sign-in/username', { username: i % 2 ? acc.mobile : acc.username, password: 'Wrong-Password-x1' })).status);
    expect(statuses[5]).toBe(429);
  });

  it('password reset requests are limited (3 per 15 minutes)', async () => {
    const v = new Visitor(base);
    const statuses: number[] = [];
    for (let i = 0; i < 4; i++) statuses.push((await v.post('/api/auth/request-password-reset', { email: `x${i}@example.com`, redirectTo: '/reset-password' })).status);
    expect(statuses.slice(0, 3)).toEqual([200, 200, 200]);
    expect(statuses[3]).toBe(429);
  });

  it('the counters live in the shared database table', async () => {
    const { authPrisma } = await import('../src/auth/auth');
    expect(await authPrisma.rateLimit.count()).toBeGreaterThan(0);
  });
});

describe('8. outside redirect addresses are refused', () => {
  it.each([
    ['https://evil.example/steal', '/editor'],
    ['//evil.example/x', '/editor'],
    ['/\\evil.example', '/editor'],
    ['javascript:alert(1)', '/editor'],
    ['http:/evil.example', '/editor'],
    ['/editor?template=round-1', '/editor?template=round-1'],
    ['/templates#x', '/templates#x'],
  ])('safeInternalPath(%s) → %s', (input, expected) => {
    expect(safeInternalPath(input)).toBe(expected);
  });

  it('Better Auth refuses an outside callbackURL', async () => {
    const acc = await verifiedAccount();
    const r = await new Visitor(base).post('/api/auth/sign-in/email', { email: acc.email, password: acc.password, callbackURL: 'https://evil.example/after-login' });
    expect(r.status).toBe(403);
  });

  it('requests from an untrusted website (Origin) are refused', async () => {
    const acc = await verifiedAccount();
    const r = await new Visitor(base).req('POST', '/api/auth/sign-in/email', { email: acc.email, password: acc.password }, { origin: 'https://evil.example' });
    expect(r.status).toBe(403);
  });
});

describe('9. session cookie security flags', () => {
  it('HttpOnly, SameSite=Lax, Path=/ (development address, http)', async () => {
    const acc = await verifiedAccount();
    const v = new Visitor(base);
    await v.post('/api/auth/sign-in/email', { email: acc.email, password: acc.password });
    const session = v.lastSetCookie.find((c) => /session_token=/.test(c));
    expect(session).toBeTruthy();
    expect(session).toMatch(/HttpOnly/i);
    expect(session).toMatch(/SameSite=Lax/i);
    expect(session).toMatch(/Path=\//i);
  });

  it('Secure is added when the site runs on https (production)', async () => {
    const acc = await verifiedAccount();
    const { betterAuth } = await import('better-auth');
    const { auth } = await import('../src/auth/auth');
    // same options, but the https production address
    const httpsAuth = betterAuth({ ...(auth.options as any), baseURL: 'https://stamiox.clixdot.com', trustedOrigins: ['https://stamiox.clixdot.com'] });
    const res = await httpsAuth.handler(
      new Request('https://stamiox.clixdot.com/api/auth/sign-in/email', {
        method: 'POST',
        headers: { 'content-type': 'application/json', origin: 'https://stamiox.clixdot.com', 'x-forwarded-for': '10.200.1.1' },
        body: JSON.stringify({ email: acc.email, password: acc.password }),
      })
    );
    expect(res.status).toBe(200);
    const session = res.headers.getSetCookie().find((c) => /session_token=/.test(c));
    expect(session).toMatch(/;\s*Secure/i);
    expect(session).toMatch(/HttpOnly/i);
    expect(session).toMatch(/SameSite=Lax/i);
    expect(session).toMatch(/__Secure-/);
  });

  it('no session token is ever returned in a response body', async () => {
    const acc = await verifiedAccount();
    const r = await new Visitor(base).post('/api/auth/sign-in/email', { email: acc.email, password: acc.password });
    expect(r.status).toBe(200);
    // the cookie carries the session; the JSON must not be usable as a bearer token store
    const cookieToken = r.headers.getSetCookie().find((c) => /session_token=/.test(c))?.split(';')[0].split('=')[1];
    expect(JSON.stringify(r.json)).not.toContain(decodeURIComponent(cookieToken || 'none'));
  });
});
