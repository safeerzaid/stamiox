import { Request, Response, NextFunction } from 'express';
import { fromNodeHeaders } from 'better-auth/node';
import { auth } from '../auth/auth';
import { db } from '../services/db.service';
import { touchUserActivity } from '../services/activity.service';

export interface AuthRequest extends Request {
  user?: {
    id: string;
    email: string;
    role: string;
  };
}

type SessionUser = { id: string; email: string; emailVerified: boolean };

/** The signed-in user from the session cookie (checked in the database), or null. */
/** the full session (user + session row) for this request, or null */
export async function getSession(req: Request): Promise<{ user: SessionUser; session: { id: string } } | null> {
  try {
    const s = await auth.api.getSession({ headers: fromNodeHeaders(req.headers) });
    return s?.user ? { user: s.user as SessionUser, session: { id: s.session.id } } : null;
  } catch {
    return null;
  }
}

export async function getSessionUser(req: Request): Promise<SessionUser | null> {
  try {
    const session = await auth.api.getSession({ headers: fromNodeHeaders(req.headers) });
    return session?.user ? (session.user as SessionUser) : null;
  } catch {
    return null;
  }
}

/**
 * Protected API routes: a valid session, a verified email and an active account.
 *  401 = not signed in · 403 EMAIL_NOT_VERIFIED = must confirm an email first · 401 = deactivated
 */
export const authenticateToken = async (req: AuthRequest, res: Response, next: NextFunction) => {
  const user = await getSessionUser(req);
  if (!user) return res.status(401).json({ success: false, message: 'Please log in.' });
  if (!user.emailVerified) {
    return res.status(403).json({ success: false, code: 'EMAIL_NOT_VERIFIED', message: 'Please confirm your email address first.' });
  }
  const profile = await db.findUserById(user.id);
  // no profile = the account was removed; a status other than ACTIVE = deactivated / blocked
  if (!profile || (profile.status && profile.status !== 'ACTIVE')) {
    return res.status(401).json({ success: false, message: 'This account is not active. Please contact support.' });
  }
  // a super admin asked for a new password: nothing else until it is changed
  if (profile.mustChangePassword) {
    return res.status(403).json({ success: false, code: 'PASSWORD_CHANGE_REQUIRED', message: 'Please choose a new password first.' });
  }
  touchUserActivity(user.id);
  req.user = { id: user.id, email: user.email, role: profile.role || 'USER' };
  next();
};

/** Public routes that behave differently for a signed-in, verified user (never rejects). */
export const optionalAuth = async (req: AuthRequest, _res: Response, next: NextFunction) => {
  const user = await getSessionUser(req);
  if (user && user.emailVerified) {
    const profile = await db.findUserById(user.id);
    if (profile && (!profile.status || profile.status === 'ACTIVE')) {
      req.user = { id: user.id, email: user.email, role: profile.role || 'USER' };
      touchUserActivity(user.id);
    }
  }
  next();
};

/**
 * Signed in (verified or not) — for the few account endpoints an unverified user needs,
 * such as reading their own profile on the add-email / verify pages.
 */
export const requireSignedIn = async (req: AuthRequest, res: Response, next: NextFunction) => {
  const user = await getSessionUser(req);
  if (!user) return res.status(401).json({ success: false, message: 'Please log in.' });
  const profile = await db.findUserById(user.id);
  if (!profile || (profile.status && profile.status !== 'ACTIVE')) {
    return res.status(401).json({ success: false, message: 'This account is not active. Please contact support.' });
  }
  req.user = { id: user.id, email: user.email, role: profile.role || 'USER' };
  next();
};
