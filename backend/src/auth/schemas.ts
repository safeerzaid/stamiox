import { z } from 'zod';

/**
 * Any mobile number → international E.164 form ("+919876543210", "+971501234567"), or null.
 *  - "+971 50 123 4567"            → +971501234567 (full number typed)
 *  - ("50 123 4567", dial "+971")  → +971501234567 (number + chosen country)
 *  - "98765 43210" (no country)    → +919876543210 (India by default)
 * India (+91) must be 10 digits starting 6-9; other countries 6–13 digits after the code.
 * (Same rules as the previous sign-up, so existing numbers keep matching.)
 */
export const normalizeMobile = (raw: unknown, dial?: unknown): string | null => {
  const text = String(raw ?? '').trim();
  let full: string;
  if (text.startsWith('+') || text.startsWith('00')) {
    full = text.replace(/^00/, '').replace(/\D/g, '');
  } else {
    const national = text.replace(/\D/g, '').replace(/^0+/, '');
    const code = String(dial ?? '').replace(/\D/g, '');
    if (code) full = code + national;
    else if (national.length === 12 && national.startsWith('91')) full = national;
    else full = '91' + national; // no country given → India
  }
  if (full.startsWith('91')) return /^91[6-9]\d{9}$/.test(full) ? '+' + full : null;
  return /^[1-9]\d{7,14}$/.test(full) ? '+' + full : null;
};

export const USERNAME_RE = /^[a-zA-Z0-9_.]{3,20}$/;
export const PASSWORD_MIN = 8;
export const PASSWORD_MAX = 128; // allows long passphrases (brief: at least 64)

/** "looks like a phone number": digits with optional +, spaces, dashes, brackets */
export const looksLikeMobile = (s: string) => /^\+?[\d\s\-()]{6,20}$/.test(s.trim()) && /\d{6,}/.test(s.replace(/\D/g, ''));

const email = z.string().trim().toLowerCase().email().max(254);
const password = z.string().min(PASSWORD_MIN).max(PASSWORD_MAX);

/** POST /api/auth/sign-up/email (checked before Better Auth handles it) */
export const signUpSchema = z.object({
  email,
  password,
  username: z.string().trim().regex(USERNAME_RE, 'Username must be 3–20 letters, numbers, _ or .'),
  // the client sends the number as typed plus the chosen country code; stored normalised
  mobile: z.string().trim().min(6).max(24),
  countryCode: z.string().trim().max(6).optional(),
  name: z.string().trim().min(1).max(80).optional(),
  callbackURL: z.string().max(512).optional(),
});

/** POST /api/auth/sign-in/email */
export const signInEmailSchema = z.object({
  email: z.string().trim().max(254),
  password: z.string().min(1).max(PASSWORD_MAX),
  rememberMe: z.boolean().optional(),
  callbackURL: z.string().max(512).optional(),
});

/** POST /api/auth/sign-in/username — the "username" may also be a mobile number */
export const signInUsernameSchema = z.object({
  username: z.string().trim().min(1).max(40),
  password: z.string().min(1).max(PASSWORD_MAX),
  rememberMe: z.boolean().optional(),
  callbackURL: z.string().max(512).optional(),
});

/** POST /api/auth/request-password-reset */
export const requestResetSchema = z.object({ email, redirectTo: z.string().max(512).optional() });

/** POST /api/auth/reset-password */
export const resetPasswordSchema = z.object({ newPassword: password, token: z.string().min(10).max(512) });

/** POST /api/auth/email-otp/request-password-reset — a 6-digit code is emailed */
export const requestResetOtpSchema = z.object({ email });

/** POST /api/auth/email-otp/reset-password — the emailed code + the new password */
export const resetPasswordOtpSchema = z.object({ email, otp: z.string().regex(/^\d{6}$/, 'Enter the 6-digit code from the email.'), password });

/** POST /api/auth/change-email (used to ADD a real email to an account that has none yet) */
export const changeEmailSchema = z.object({ newEmail: email, callbackURL: z.string().max(512).optional() });

/**
 * Only same-site relative paths are accepted for "go here after login": "/editor", "/templates?x=1".
 * Rejects absolute URLs, protocol-relative "//evil.com", backslash tricks and control characters.
 */
export function safeInternalPath(next: unknown, fallback = '/editor'): string {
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
