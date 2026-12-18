'use client';

import { createAuthClient } from 'better-auth/react';
import { usernameClient, inferAdditionalFields, emailOTPClient } from 'better-auth/client/plugins';

/**
 * Better Auth client. It talks to /api/auth on THIS website (forwarded to the backend), so the
 * session lives in an HttpOnly cookie of the website's own domain — nothing is kept in
 * localStorage and scripts cannot read the session.
 */
export const authClient = createAuthClient({
  baseURL: typeof window !== 'undefined' ? window.location.origin : undefined,
  plugins: [
    usernameClient(),
    // "forgot password": a 6-digit code by email (the only use of email codes)
    emailOTPClient(),
    // extra sign-up field the backend accepts
    inferAdditionalFields({ user: { mobile: { type: 'string', required: false } } }),
  ],
});

/**
 * "Forgot password" is switched OFF for now (decided by the owner). To turn it back on, set
 * NEXT_PUBLIC_FORGOT_PASSWORD=on for the website build (Coolify: frontend Environment Variables) and redeploy.
 */
export const FORGOT_PASSWORD_ON = process.env.NEXT_PUBLIC_FORGOT_PASSWORD === 'on';

/**
 * Only same-site relative paths are used after login ("/editor", "/templates?x=1").
 * Absolute URLs, "//host", backslashes and control characters fall back to /editor.
 */
export function safeNext(next: string | null | undefined, fallback = '/editor'): string {
  if (typeof next !== 'string') return fallback;
  const v = next.trim();
  if (!v.startsWith('/') || v.startsWith('//') || v.startsWith('/\\') || /[\u0000-\u001f\\]/.test(v)) return fallback;
  try {
    const u = new URL(v, 'http://internal.invalid');
    if (u.origin !== 'http://internal.invalid') return fallback;
    return u.pathname + u.search + u.hash;
  } catch {
    return fallback;
  }
}

/** One friendly message for every failed login, whatever the reason (no hint whether an account exists). */
export const LOGIN_FAILED = 'Those login details did not work. Check your email, mobile number or username, and your password.';
export const TOO_MANY = 'Too many attempts. Please wait a minute and try again.';
