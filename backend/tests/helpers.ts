import type { Server } from 'http';
import type { AddressInfo } from 'net';

export const SITE = 'http://localhost:3000';

/** Starts the real Express app (Better Auth included) on a free port. */
export async function startServer() {
  const { createApp } = await import('../src/app');
  const server: Server = createApp().listen(0);
  await new Promise<void>((r) => server.once('listening', () => r()));
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  return { base, close: () => new Promise<void>((r) => server.close(() => r())) };
}

/** Empties the auth tables of the TEST database (setup.ts guarantees it is local *test*). */
export async function resetAuthTables() {
  const { authPrisma } = await import('../src/auth/auth');
  await authPrisma.$executeRawUnsafe(
    'TRUNCATE TABLE "session", "account", "verification", "rateLimit", "user", "login_event", "design", "favourite", "export_record", "activity", "audit_log", "view_as_grant", "ai_usage", "app_meta" CASCADE'
  );
}

let ipCounter = 1;
/** A unique client address per visitor, so rate limits of one test do not affect another. */
export const nextIp = () => `10.${Math.floor(ipCounter / 250) % 250}.${ipCounter++ % 250}.${7}`;

/** A tiny "browser": keeps its own cookies, sends the website's Origin and a fixed IP. */
export class Visitor {
  cookies = new Map<string, string>();
  lastSetCookie: string[] = [];
  constructor(public base: string, public ip = nextIp()) {}

  cookieHeader() {
    return Array.from(this.cookies, ([k, v]) => `${k}=${v}`).join('; ');
  }

  async req(method: string, path: string, body?: unknown, extraHeaders: Record<string, string> = {}) {
    const res = await fetch(this.base + path, {
      method,
      redirect: 'manual',
      headers: {
        origin: SITE,
        'x-forwarded-for': this.ip,
        ...(body !== undefined ? { 'content-type': 'application/json' } : {}),
        ...(this.cookies.size ? { cookie: this.cookieHeader() } : {}),
        ...extraHeaders,
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    this.lastSetCookie = res.headers.getSetCookie();
    for (const c of this.lastSetCookie) {
      const [pair, ...attrs] = c.split(';');
      const eq = pair.indexOf('=');
      const name = pair.slice(0, eq).trim();
      const value = pair.slice(eq + 1).trim();
      const expired = attrs.some((a) => /max-age=0\b/i.test(a.trim())) || value === '';
      if (expired) this.cookies.delete(name);
      else this.cookies.set(name, value);
    }
    let json: any = null;
    const text = await res.text();
    try {
      json = text ? JSON.parse(text) : null;
    } catch {
      json = null;
    }
    return { status: res.status, json, headers: res.headers, location: res.headers.get('location') };
  }
  get(path: string) {
    return this.req('GET', path);
  }
  post(path: string, body: unknown = {}) {
    return this.req('POST', path, body);
  }
}

/** Newest captured email of a kind for an address, and the link inside it. */
export async function linkFromEmail(to: string, kind: 'verify-email' | 'reset-password', tries = 20): Promise<string> {
  const { readCapturedEmails } = await import('../src/auth/email');
  for (let i = 0; i < tries; i++) {
    const mails = readCapturedEmails(to).filter((m) => m.kind === kind);
    if (mails.length) {
      const m = mails[mails.length - 1].text.match(/https?:\/\/\S+/);
      if (m) return m[0];
    }
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error(`no ${kind} email for ${to}`);
}

/** Newest 6-digit password-reset code emailed to an address. */
export async function codeFromEmail(to: string, tries = 20): Promise<string> {
  const { readCapturedEmails } = await import('../src/auth/email');
  for (let i = 0; i < tries; i++) {
    const mails = readCapturedEmails(to).filter((m) => m.kind === 'reset-otp');
    if (mails.length) {
      const m = mails[mails.length - 1].text.match(/Your code: (\d{6})/);
      if (m) return m[1];
    }
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error(`no reset code email for ${to}`);
}

let n = 0;
/** Unique sign-up details for a new test account. */
export function newAccount() {
  n += 1;
  const stamp = `${Date.now().toString(36)}${n}`;
  return {
    email: `user_${stamp}@example.com`,
    username: `u${stamp}`.slice(0, 20),
    mobile: `9${String(Date.now()).slice(-6)}${String(100 + n).slice(-3)}`,
    countryCode: '+91',
    password: 'Lantern-Quietly-47-Harbor',
  };
}

/** The path (and query) of an email link, so it can be opened against the test server. */
export const pathOf = (url: string) => {
  const u = new URL(url);
  return u.pathname + u.search;
};

/** an account (with a role in its site profile), signed in — for dashboard tests */
export async function accountWithRole(base: string, role: 'USER' | 'EDITOR' | 'ADMIN' | 'SUPER_ADMIN' = 'USER') {
  const { authPrisma } = await import('../src/auth/auth');
  const { db } = await import('../src/services/db.service');
  const acc = newAccount();
  const v = new Visitor(base);
  const up = await v.post('/api/auth/sign-up/email', { ...acc, name: acc.username });
  if (up.status !== 200) throw new Error(`sign-up failed: ${up.status}`);
  const user = await authPrisma.user.findUnique({ where: { email: acc.email } });
  if (!user) throw new Error('account not created');
  if (role !== 'USER') await db.updateUser(user.id, { role });
  // sign-up signs in straight away; sign in again so the session reflects the role set above
  const signIn = await v.post('/api/auth/sign-in/email', { email: acc.email, password: acc.password });
  if (signIn.status !== 200) throw new Error(`sign-in failed: ${signIn.status}`);
  return { acc, v, id: user.id as string };
}

/** every key in a JSON value (deep) — used to prove no secret field is ever returned */
export function allKeys(value: unknown, out = new Set<string>()): Set<string> {
  if (Array.isArray(value)) value.forEach((v) => allKeys(v, out));
  else if (value && typeof value === 'object') {
    for (const [k, v] of Object.entries(value)) {
      out.add(k);
      allKeys(v, out);
    }
  }
  return out;
}
export const SECRET_KEY = /pass(word)?|hash|token|secret|backup|otp|totp|mfa/i;
