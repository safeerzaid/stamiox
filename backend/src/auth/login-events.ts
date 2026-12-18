/**
 * Login activity: one row per sign-in attempt, sign-out and password reset (login_event).
 * Kept 90 days. Holds the time, result, method, IP, device / browser and — only when the hosting
 * provider sends it in a header — an approximate location. It never holds a password, the typed
 * email / username / number, a token or a code.
 */
import crypto from 'crypto';
import { authPrisma } from './auth-prisma';

export const LOGIN_EVENT_RETENTION_DAYS = 90;

export type LoginResult = 'success' | 'wrong_password' | 'unknown_account' | 'rate_limited' | 'disabled' | 'error';
export type LoginMethod = 'email' | 'username' | 'mobile' | 'sign_up' | 'sign_out' | 'password_reset';

type HeaderSource = Headers | Record<string, string | string[] | undefined> | undefined | null;
const header = (h: HeaderSource, name: string): string | undefined => {
  if (!h) return undefined;
  if (typeof (h as Headers).get === 'function') return (h as Headers).get(name) ?? undefined;
  const v = (h as Record<string, string | string[] | undefined>)[name.toLowerCase()];
  return Array.isArray(v) ? v[0] : v;
};

/** the visitor's address: the first X-Forwarded-For entry (the website forwards it), else the socket */
export function clientIp(h: HeaderSource, fallback?: string | null): string | null {
  const fwd = header(h, 'x-forwarded-for');
  const ip = (fwd ? fwd.split(',')[0] : fallback || '').trim().replace(/^::ffff:/, '');
  return ip ? ip.slice(0, 64) : null;
}

/** approximate location — only from headers the hosting provider adds (no outside lookups) */
export function approxLocation(h: HeaderSource): { country: string | null; region: string | null; city: string | null } {
  const pick = (...names: string[]) => {
    for (const n of names) {
      const v = header(h, n);
      if (v && v !== 'XX' && v !== 'T1') {
        try {
          return decodeURIComponent(v).slice(0, 80);
        } catch {
          return v.slice(0, 80);
        }
      }
    }
    return null;
  };
  return {
    country: pick('cf-ipcountry', 'x-vercel-ip-country', 'x-appengine-country', 'cloudfront-viewer-country', 'x-country-code'),
    region: pick('x-vercel-ip-country-region', 'x-appengine-region', 'cloudfront-viewer-country-region'),
    city: pick('cf-ipcity', 'x-vercel-ip-city', 'x-appengine-city', 'cloudfront-viewer-city'),
  };
}

/** device type, browser and OS from the user agent (a small built-in reader — no extra package) */
export function readUserAgent(ua: string | undefined | null): { device: string | null; browser: string | null; os: string | null } {
  if (!ua) return { device: null, browser: null, os: null };
  const v = (re: RegExp) => ua.match(re)?.[1]?.split('.')[0];
  let browser: string | null = null;
  if (/Edg\//.test(ua)) browser = `Edge ${v(/Edg\/([\d.]+)/) ?? ''}`;
  else if (/OPR\/|Opera/.test(ua)) browser = `Opera ${v(/OPR\/([\d.]+)/) ?? ''}`;
  else if (/SamsungBrowser\//.test(ua)) browser = `Samsung Internet ${v(/SamsungBrowser\/([\d.]+)/) ?? ''}`;
  else if (/Firefox\/|FxiOS\//.test(ua)) browser = `Firefox ${v(/(?:Firefox|FxiOS)\/([\d.]+)/) ?? ''}`;
  else if (/CriOS\//.test(ua)) browser = `Chrome ${v(/CriOS\/([\d.]+)/) ?? ''}`;
  else if (/Chrome\//.test(ua)) browser = `Chrome ${v(/Chrome\/([\d.]+)/) ?? ''}`;
  else if (/Safari\//.test(ua) && /Version\//.test(ua)) browser = `Safari ${v(/Version\/([\d.]+)/) ?? ''}`;
  else if (/curl\/|node-fetch|undici|axios|python-requests|Go-http-client/i.test(ua)) browser = 'Script / tool';
  let os: string | null = null;
  if (/Windows NT 10/.test(ua)) os = 'Windows 10/11';
  else if (/Windows/.test(ua)) os = 'Windows';
  else if (/Android ([\d.]+)/.test(ua)) os = `Android ${v(/Android ([\d.]+)/)}`;
  else if (/(iPhone|iPad|iPod).*OS ([\d_]+)/.test(ua)) os = `iOS ${ua.match(/OS ([\d]+)_/)?.[1] ?? ''}`.trim();
  else if (/Mac OS X/.test(ua)) os = 'macOS';
  else if (/CrOS/.test(ua)) os = 'ChromeOS';
  else if (/Linux/.test(ua)) os = 'Linux';
  const device = /iPad|Tablet/.test(ua) || (/Android/.test(ua) && !/Mobile/.test(ua)) ? 'Tablet' : /Mobi|iPhone|Android/.test(ua) ? 'Mobile' : 'Desktop';
  return { device, browser: browser?.trim() || null, os };
}

export async function recordLoginEvent(e: {
  userId?: string | null;
  result: LoginResult;
  method: LoginMethod;
  headers?: HeaderSource;
  ipFallback?: string | null;
}): Promise<void> {
  try {
    const ua = header(e.headers, 'user-agent')?.slice(0, 400) ?? null;
    await authPrisma.loginEvent.create({
      data: {
        id: crypto.randomUUID(),
        userId: e.userId || null,
        result: e.result,
        method: e.method,
        ip: clientIp(e.headers, e.ipFallback),
        userAgent: ua,
        ...readUserAgent(ua),
        ...approxLocation(e.headers),
      },
    });
  } catch (err) {
    // recording must never break a login
    console.warn('[auth] could not record login activity:', err instanceof Error ? err.message : err);
  }
}

/** deletes login activity older than the retention period; returns how many rows went */
export async function purgeOldLoginEvents(now = new Date()): Promise<number> {
  const before = new Date(now.getTime() - LOGIN_EVENT_RETENTION_DAYS * 24 * 60 * 60 * 1000);
  const res = await authPrisma.loginEvent.deleteMany({ where: { createdAt: { lt: before } } });
  return res.count;
}
