import crypto from 'crypto';
import { betterAuth } from 'better-auth';
import { prismaAdapter } from 'better-auth/adapters/prisma';
import { username, emailOTP } from 'better-auth/plugins';
import { isPasswordCompromised } from 'better-auth/plugins/haveibeenpwned';
import { createAuthMiddleware, APIError, getSessionFromCtx } from 'better-auth/api';
import { authPrisma } from './auth-prisma';
import { recordLoginEvent, type LoginMethod } from './login-events';
import { db } from '../services/db.service';
import { hashPassword, verifyPassword, isLegacyBcryptHash } from './password';
import { sendEmail, simpleEmail, codeEmail, isUndeliverable } from './email';
import {
  normalizeMobile,
  looksLikeMobile,
  signUpSchema,
  signInEmailSchema,
  signInUsernameSchema,
  requestResetSchema,
  resetPasswordSchema,
  requestResetOtpSchema,
  resetPasswordOtpSchema,
  changeEmailSchema,
  PASSWORD_MIN,
  PASSWORD_MAX,
} from './schemas';

/**
 * Authentication (Better Auth 1.7) — Phase 1: email/username/mobile + password.
 *
 * Browsers reach this through the website (Next.js forwards /api/* here), so cookies belong to
 * the website's own domain: HttpOnly, SameSite=Lax, Secure in production. No tokens in localStorage.
 *
 * "Verified email required" is enforced by the session check on protected pages and APIs
 * (middleware/auth.middleware.ts), NOT by Better Auth's requireEmailVerification — that switch
 * would stop unverified users from logging in at all, but they must be able to log in to reach
 * the add-email and verify pages.
 */

function requiredEnv(name: string): string {
  const v = process.env[name];
  if (!v) throw new Error(`${name} is not set — see backend/.env.example`);
  return v;
}

const secret = requiredEnv('BETTER_AUTH_SECRET');
if (secret.length < 32) throw new Error('BETTER_AUTH_SECRET must be at least 32 characters');

/** the website's address — auth links in emails and the trusted origin for requests */
const siteURL = requiredEnv('BETTER_AUTH_URL').replace(/\/$/, '');
const extraOrigins = (process.env.TRUSTED_ORIGINS || '')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);

export { authPrisma };

/** facts about one auth request, noted before it runs and read after it (for login activity) */
const attemptInfo = new WeakMap<object, { method?: LoginMethod; resetUserId?: string | null }>();
const attemptKey = (ctx: { request?: unknown; headers?: unknown }) => (ctx.request ?? ctx.headers ?? null) as object | null;

/** placeholder for accounts without an email: reserved .invalid domain, never sent to */
export const placeholderEmail = (userId: string) => `${userId}@no-email.invalid`;

const generic = (message: string) => new APIError('BAD_REQUEST', { message });
const firstIssue = (e: { issues: { message: string }[] }) => e.issues[0]?.message || 'Please check the details and try again.';

/** links in emails point to the website; tokens never appear in logs */
const sendLater = (p: Promise<void>, what: string) => {
  // not awaited (avoids timing differences between existing and unknown accounts)
  p.catch((e) => console.error(`[auth] ${what} email failed:`, e instanceof Error ? e.message : 'unknown error'));
};

export const auth = betterAuth({
  appName: 'StampDraw',
  secret,
  baseURL: siteURL,
  basePath: '/api/auth',
  trustedOrigins: [siteURL, ...extraOrigins],
  database: prismaAdapter(authPrisma, { provider: 'postgresql' }),

  emailAndPassword: {
    enabled: true,
    // no email confirmation: sign-up logs straight in and every page opens (decided by the owner).
    // Email is used only for "forgot password" (the reset link goes to the account's email).
    requireEmailVerification: false,
    autoSignIn: true,
    minPasswordLength: PASSWORD_MIN,
    maxPasswordLength: PASSWORD_MAX,
    password: { hash: hashPassword, verify: verifyPassword },
    resetPasswordTokenExpiresIn: 30 * 60, // 30 minutes, single use
    revokeSessionsOnPasswordReset: true,
    sendResetPassword: async ({ user, url }) => {
      if (isUndeliverable(user.email)) return;
      const { text, html } = simpleEmail(
        'Reset your StampDraw password',
        'Someone asked to reset the password of your StampDraw account. The link works once and expires in 30 minutes.',
        'Choose a new password',
        url,
        'If you did not ask for this, you can ignore this email — your password stays the same.'
      );
      sendLater(sendEmail({ to: user.email, subject: 'Reset your StampDraw password', text, html, kind: 'reset-password' }), 'reset-password');
    },
  },

  emailVerification: {
    sendOnSignUp: false, // no confirmation email at sign-up
    sendOnSignIn: false,
    autoSignInAfterVerification: false,
    expiresIn: 60 * 60, // 1 hour
    sendVerificationEmail: async ({ user, url }) => {
      if (isUndeliverable(user.email)) return;
      const { text, html } = simpleEmail(
        'Confirm your email address',
        'Please confirm this email address for your StampDraw account. The link expires in 1 hour.',
        'Confirm my email',
        url,
        'If you did not create a StampDraw account, you can ignore this email.'
      );
      sendLater(sendEmail({ to: user.email, subject: 'Confirm your email for StampDraw', text, html, kind: 'verify-email' }), 'verify-email');
    },
  },

  user: {
    additionalFields: {
      // stored normalised (+<country><number>); set at sign-up only (blocked in /update-user below)
      mobile: { type: 'string', required: false, unique: true, input: true },
    },
    // an account without a (verified) email may add one — no extra confirmation of the placeholder
    changeEmail: { enabled: true, updateEmailWithoutVerification: true },
  },

  session: {
    expiresIn: 60 * 60 * 24 * 7, // 7 days
    updateAge: 60 * 60 * 24, // refreshed once a day while used
  },

  rateLimit: {
    // off only in local development (NODE_ENV=development); on in production, tests and when NODE_ENV is not set
    enabled: process.env.NODE_ENV !== 'development',
    storage: 'database', // shared, not in memory
    window: 60,
    max: 100,
    customRules: {
      '/sign-in/email': { window: 60, max: 5 },
      '/sign-in/username': { window: 60, max: 5 },
      '/sign-up/email': { window: 60 * 10, max: 5 },
      '/request-password-reset': { window: 60 * 15, max: 3 },
      '/reset-password': { window: 60 * 15, max: 5 },
      '/send-verification-email': { window: 60 * 15, max: 3 },
      '/verify-email': { window: 60, max: 10 },
      '/change-email': { window: 60 * 15, max: 5 },
      '/email-otp/request-password-reset': { window: 60 * 15, max: 3 },
      '/email-otp/reset-password': { window: 60 * 15, max: 10 },
    },
  },

  advanced: {
    // origin + callbackURL checks ON in every environment (Better Auth turns them off when
    // NODE_ENV=test unless set explicitly — the tests must see production behaviour)
    disableOriginCheck: false,
    disableCSRFCheck: false,
    cookiePrefix: 'stampdraw',
    // Secure is on automatically in production (https); SameSite=Lax + HttpOnly always
    defaultCookieAttributes: { sameSite: 'lax', httpOnly: true },
    // the website forwards the visitor's address (Next.js sets X-Forwarded-For)
    ipAddress: { ipAddressHeaders: ['x-forwarded-for'] },
  },

  // no "is this username free?" lookups for anonymous visitors
  // /list-sessions would hand the session tokens to the page — the account page uses /api/me/sessions (no tokens)
  // the email-OTP plugin is used ONLY for "forgot password" (a 6-digit code by email);
  // its sign-in-by-code, sign-up-by-code, email-verification and change-email routes are switched off
  disabledPaths: [
    '/is-username-available',
    '/list-sessions',
    '/sign-in/email-otp',
    '/email-otp/send-verification-otp',
    '/email-otp/check-verification-otp',
    '/email-otp/verify-email',
    '/email-otp/request-email-change',
    '/email-otp/change-email',
    '/forget-password/email-otp',
  ],

  plugins: [
    username({ minUsernameLength: 3, maxUsernameLength: 20 }),
    emailOTP({
      otpLength: 6,
      expiresIn: 10 * 60, // 10 minutes
      allowedAttempts: 5, // then the code stops working and a new one must be requested
      storeOTP: 'hashed', // the database never holds a usable code
      disableSignUp: true,
      sendVerificationOTP: async ({ email, otp, type }) => {
        if (type !== 'forget-password' || isUndeliverable(email)) return;
        const { text, html } = codeEmail(
          'Your StampDraw password reset code',
          'Someone asked to reset the password of your StampDraw account. Enter this code on the reset page. It works once and expires in 10 minutes.',
          otp,
          'If you did not ask for this, you can ignore this email — your password stays the same. Never share this code with anyone.'
        );
        sendLater(sendEmail({ to: email, subject: 'Your StampDraw password reset code', text, html, kind: 'reset-otp' }), 'reset-otp');
      },
    }),
    // breached passwords: checked in the before-hook (rejectIfBreached), not with the plugin,
    // so an outage of the outside service never blocks sign-up or password reset
  ],

  hooks: {
    before: createAuthMiddleware(async (ctx) => {
      // login activity: sign-outs, and facts the after-hook needs
      const key = attemptKey(ctx);
      if (ctx.path === '/sign-out') {
        const current = await getSessionFromCtx(ctx).catch(() => null);
        if (current) await recordLoginEvent({ userId: current.user.id, result: 'success', method: 'sign_out', headers: ctx.headers });
      }
      if (ctx.path === '/reset-password' && key) {
        const token = String((ctx.body as { token?: unknown } | undefined)?.token ?? '');
        const v = token ? await authPrisma.verification.findFirst({ where: { identifier: `reset-password:${token}` }, select: { value: true } }) : null;
        attemptInfo.set(key, { method: 'password_reset', resetUserId: v?.value ?? null });
      }
      if (ctx.path === '/email-otp/reset-password' && key) {
        const e = (ctx.body as { email?: unknown } | undefined)?.email;
        const u = typeof e === 'string' ? await authPrisma.user.findUnique({ where: { email: e.trim().toLowerCase() }, select: { id: true } }) : null;
        attemptInfo.set(key, { method: 'password_reset', resetUserId: u?.id ?? null });
      }

      // passwords known from data breaches are refused (sign-up, reset, change)
      const body = (ctx.body ?? {}) as { password?: unknown; newPassword?: unknown };
      if (ctx.path === '/sign-up/email' && typeof body.password === 'string') await rejectIfBreached(body.password);
      if ((ctx.path === '/reset-password' || ctx.path === '/change-password') && typeof body.newPassword === 'string') await rejectIfBreached(body.newPassword);
      if (ctx.path === '/email-otp/reset-password' && typeof body.password === 'string') await rejectIfBreached(body.password);

      switch (ctx.path) {
        case '/sign-up/email': {
          const parsed = signUpSchema.safeParse(ctx.body ?? {});
          if (!parsed.success) throw generic(firstIssue(parsed.error));
          const mobile = normalizeMobile(parsed.data.mobile, parsed.data.countryCode);
          if (!mobile) throw generic('Please enter a valid mobile number.');
          // one account per mobile number: say so clearly (the database would only refuse with a vague error)
          if (await authPrisma.user.findUnique({ where: { mobile }, select: { id: true } })) {
            throw new APIError('UNPROCESSABLE_ENTITY', { code: 'MOBILE_TAKEN', message: 'This mobile number is already registered. Log in instead, or use “Forgot password?”.' });
          }
          const body = {
            email: parsed.data.email,
            password: parsed.data.password,
            name: parsed.data.name || parsed.data.username,
            username: parsed.data.username,
            mobile,
            ...(parsed.data.callbackURL ? { callbackURL: parsed.data.callbackURL } : {}),
          };
          return { context: { ...ctx, body } };
        }
        case '/sign-in/email': {
          const parsed = signInEmailSchema.safeParse(ctx.body ?? {});
          if (!parsed.success) throw new APIError('UNAUTHORIZED', { message: 'Invalid email or password' });
          return;
        }
        case '/sign-in/username': {
          const parsed = signInUsernameSchema.safeParse(ctx.body ?? {});
          if (!parsed.success) throw new APIError('UNAUTHORIZED', { message: 'Invalid username or password' });
          const id = parsed.data.username;
          // a mobile number typed in the username box → that account's username (same errors,
          // same rate limit and same password check as a username login)
          if (looksLikeMobile(id) && !/[a-z]/i.test(id)) {
            const k = attemptKey(ctx);
            if (k) attemptInfo.set(k, { method: 'mobile' });
            const mobile = normalizeMobile(id);
            let match = mobile ? await authPrisma.user.findUnique({ where: { mobile }, select: { username: true } }) : null;
            if (!match) {
              const digits = id.replace(/\D/g, '');
              const hits = digits.length >= 6 ? await authPrisma.user.findMany({ where: { mobile: { endsWith: digits } }, select: { username: true }, take: 2 }) : [];
              match = hits.length === 1 ? hits[0] : null;
            }
            // unknown number: a username that cannot exist, so Better Auth gives its usual answer
            const usernameForLogin = match?.username || `nomatch_${crypto.randomBytes(6).toString('hex')}`.slice(0, 20);
            return { context: { ...ctx, body: { ...parsed.data, username: usernameForLogin } } };
          }
          return;
        }
        case '/request-password-reset': {
          const parsed = requestResetSchema.safeParse(ctx.body ?? {});
          if (!parsed.success) throw generic('Please enter a valid email address.');
          return;
        }
        case '/reset-password': {
          const parsed = resetPasswordSchema.safeParse(ctx.body ?? {});
          if (!parsed.success) throw generic(firstIssue(parsed.error));
          return;
        }
        case '/email-otp/request-password-reset': {
          const parsed = requestResetOtpSchema.safeParse(ctx.body ?? {});
          if (!parsed.success) throw generic('Please enter a valid email address.');
          return;
        }
        case '/email-otp/reset-password': {
          const parsed = resetPasswordOtpSchema.safeParse(ctx.body ?? {});
          if (!parsed.success) throw generic(firstIssue(parsed.error));
          return;
        }
        case '/change-email': {
          const parsed = changeEmailSchema.safeParse(ctx.body ?? {});
          if (!parsed.success) throw generic('Please enter a valid email address.');
          const session = await getSessionFromCtx(ctx);
          // Phase 1: only ADDING an email to an account without a verified one.
          // Changing a verified email needs re-authentication (Phase 4).
          if (session?.user.emailVerified) throw new APIError('FORBIDDEN', { message: 'Changing a confirmed email is not available yet.' });
          return;
        }
        case '/update-user': {
          // users may change their name / picture only — never mobile, username, email or anything else
          const allowed = new Set(['name', 'image']);
          const keys = Object.keys((ctx.body ?? {}) as object);
          if (keys.some((k) => !allowed.has(k))) throw new APIError('FORBIDDEN', { message: 'This detail cannot be changed here.' });
          return;
        }
        case '/verify-email': {
          // verification links work once: once the email is confirmed, every link for it is spent
          const token = String((ctx.query as Record<string, unknown> | undefined)?.token ?? '');
          const payload = decodeJwtPayload(token);
          if (payload?.email && !payload.updateTo) {
            const user = await authPrisma.user.findUnique({ where: { email: String(payload.email).toLowerCase() }, select: { emailVerified: true } });
            if (user?.emailVerified) {
              if ((ctx.query as Record<string, unknown> | undefined)?.callbackURL) throw ctx.redirect(`${siteURL}/verify-email?error=invalid_token`);
              throw new APIError('BAD_REQUEST', { message: 'This link was already used or has expired.' });
            }
          }
          return;
        }
      }
    }),
    after: createAuthMiddleware(async (ctx) => {
      // login activity (recorded here, on the server only — the visitor's answer is unchanged)
      // sign-up signs straight in: that first sign-in is recorded too
      if (ctx.path === '/sign-up/email' && ctx.context.newSession) {
        await recordLoginEvent({ userId: ctx.context.newSession.user.id, result: 'success', method: 'sign_up', headers: ctx.headers });
      }
      if (ctx.path === '/sign-in/email' || ctx.path === '/sign-in/username') {
        const key = attemptKey(ctx);
        const method: LoginMethod = (key && attemptInfo.get(key)?.method) || (ctx.path === '/sign-in/email' ? 'email' : 'username');
        const ok = ctx.context.newSession;
        let userId: string | null = ok ? ok.user.id : null;
        let result: 'success' | 'wrong_password' | 'unknown_account' | 'disabled' = 'success';
        if (!ok) {
          const b = (ctx.body ?? {}) as { email?: unknown; username?: unknown };
          const found =
            ctx.path === '/sign-in/email'
              ? typeof b.email === 'string' && (await authPrisma.user.findUnique({ where: { email: b.email.trim().toLowerCase() }, select: { id: true } }))
              : typeof b.username === 'string' && (await authPrisma.user.findUnique({ where: { username: b.username.trim().toLowerCase() }, select: { id: true } }));
          userId = found ? found.id : null;
          const profile = userId ? await db.findUserById(userId) : null;
          result = !userId ? 'unknown_account' : profile?.status && profile.status !== 'ACTIVE' ? 'disabled' : 'wrong_password';
        }
        await recordLoginEvent({ userId, result, method, headers: ctx.headers });
      }
      if (ctx.path === '/reset-password' || ctx.path === '/email-otp/reset-password') {
        const key = attemptKey(ctx);
        const info = key ? attemptInfo.get(key) : undefined;
        const failed = ctx.context.returned instanceof APIError || (ctx.context.returned instanceof Response && !ctx.context.returned.ok);
        await recordLoginEvent({ userId: info?.resetUserId ?? null, result: failed ? 'error' : 'success', method: 'password_reset', headers: ctx.headers });
        // a forced password change is done once the password was reset
        if (!failed && info?.resetUserId) await db.updateUser(info.resetUserId, { mustChangePassword: false }, false);
      }
      if (ctx.path === '/change-password' && !(ctx.context.returned instanceof APIError)) {
        const s = ctx.context.session ?? (await getSessionFromCtx(ctx).catch(() => null));
        if (s?.user?.id) await db.updateUser(s.user.id, { mustChangePassword: false }, false);
      }

      // an old bcrypt password → re-save it as Argon2id right after the first successful login
      if ((ctx.path === '/sign-in/email' || ctx.path === '/sign-in/username') && ctx.context.newSession) {
        const userId = ctx.context.newSession.user.id;
        const plain = (ctx.body as { password?: string } | undefined)?.password;
        const accounts = await ctx.context.internalAdapter.findAccounts(userId);
        const credential = accounts.find((a) => a.providerId === 'credential');
        if (plain && credential?.password && isLegacyBcryptHash(credential.password)) {
          await ctx.context.internalAdapter.updatePassword(userId, await hashPassword(plain));
        }
      }
    }),
  },

  databaseHooks: {
    user: {
      create: {
        // every account also gets its profile record in the app's data store (same id), so
        // designs, the export allowance and the admin dashboard keep working
        after: async (user) => {
          if (await db.findUserById(user.id)) return;
          const u = user as typeof user & { username?: string | null; mobile?: string | null };
          await db.createUser({
            id: user.id,
            email: isUndeliverable(user.email) ? '' : user.email,
            passwordHash: '', // passwords live only in the auth database now
            name: user.name,
            username: u.username || undefined,
            mobile: u.mobile || undefined,
          });
        },
      },
      update: {
        after: async (user) => {
          if (!(await db.findUserById(user.id))) return;
          await db.updateUser(user.id, { email: isUndeliverable(user.email) ? '' : user.email, name: user.name });
        },
      },
    },
    session: {
      create: {
        // accounts an admin deactivated or blocked cannot log in
        before: async (session) => {
          const profile = await db.findUserById(session.userId);
          if (profile && profile.status && profile.status !== 'ACTIVE') return false;
        },
        after: async (session) => {
          await db.updateUser(session.userId, { lastLoginAt: new Date() }, false);
        },
      },
    },
  },
});

/**
 * Have I Been Pwned (k-anonymity: only the first 5 characters of the SHA-1 hash leave the server),
 * through Better Auth's own isPasswordCompromised(). If the service cannot be reached the password
 * is accepted and a warning is logged (fail open — decided with the project owner).
 */
async function rejectIfBreached(password: string): Promise<void> {
  let compromised = false;
  try {
    compromised = await isPasswordCompromised(password);
  } catch {
    console.warn('[auth] breached-password check unavailable — password accepted without the check');
    return;
  }
  if (compromised) {
    throw new APIError('BAD_REQUEST', {
      code: 'PASSWORD_COMPROMISED',
      message: 'This password has appeared in a data leak. Please choose a different password.',
    });
  }
}

/** the email inside a verification link (signature is checked by Better Auth itself) */
function decodeJwtPayload(token: string): { email?: string; updateTo?: string } | null {
  const part = token.split('.')[1];
  if (!part) return null;
  try {
    return JSON.parse(Buffer.from(part, 'base64url').toString('utf8'));
  } catch {
    return null;
  }
}

export type Auth = typeof auth;
