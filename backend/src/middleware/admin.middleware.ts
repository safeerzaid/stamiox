import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { config } from '../config';
import { db } from '../services/db.service';
import { AdminRole, Permission, can, isAdminRole } from '../admin/permissions';

export interface AdminRequest extends Request {
  admin?: {
    id: string;
    email: string;
    name: string;
    role: AdminRole;
    sessionId: string;
  };
}

interface AdminTokenPayload {
  sid: string;
  uid: string;
  scope: 'admin';
}

export const ADMIN_SESSION_HOURS = 12;

export function signAdminToken(sessionId: string, userId: string) {
  const payload: AdminTokenPayload = { sid: sessionId, uid: userId, scope: 'admin' };
  return jwt.sign(payload, config.jwtSecret, { expiresIn: `${ADMIN_SESSION_HOURS}h` });
}

/**
 * Every admin API call: a valid admin-scoped token, a live server-side session, and an
 * account that still exists, is active and still holds an admin role. Ordinary user tokens
 * (no admin scope / session) are rejected.
 */
export const requireAdmin = async (req: AdminRequest, res: Response, next: NextFunction) => {
  const header = req.headers['authorization'];
  const token = header && header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return res.status(401).json({ success: false, message: 'Admin sign-in required' });

  let payload: AdminTokenPayload;
  try {
    payload = jwt.verify(token, config.jwtSecret) as AdminTokenPayload;
  } catch {
    return res.status(401).json({ success: false, message: 'Your admin session has expired — please sign in again' });
  }
  if (payload.scope !== 'admin' || !payload.sid || !payload.uid) {
    return res.status(403).json({ success: false, message: 'Admin access only' });
  }

  const session = db.adminSessions.get(payload.sid);
  if (!session || session.userId !== payload.uid || new Date(session.expiresAt) < new Date()) {
    return res.status(401).json({ success: false, message: 'Your admin session has ended — please sign in again' });
  }

  const user = await db.findUserById(payload.uid);
  if (!user || !isAdminRole(user.role) || (user.status && user.status !== 'ACTIVE')) {
    db.adminSessions.delete(payload.sid);
    db.save();
    return res.status(403).json({ success: false, message: 'Admin access only' });
  }

  req.admin = { id: user.id, email: user.email, name: user.name, role: user.role, sessionId: session.id };
  next();
};

export const requirePermission = (perm: Permission) => (req: AdminRequest, res: Response, next: NextFunction) => {
  if (!req.admin || !can(req.admin.role, perm)) {
    return res.status(403).json({ success: false, message: 'Your admin role does not allow this action' });
  }
  next();
};

/** small in-memory limiter for the admin sign-in form */
const attempts = new Map<string, { count: number; first: number }>();
const WINDOW_MS = 15 * 60 * 1000;
const MAX_ATTEMPTS = 8;

export function loginRateLimited(key: string): boolean {
  const now = Date.now();
  const a = attempts.get(key);
  if (!a || now - a.first > WINDOW_MS) return false;
  return a.count >= MAX_ATTEMPTS;
}
export function recordFailedLogin(key: string): number {
  const now = Date.now();
  const a = attempts.get(key);
  if (!a || now - a.first > WINDOW_MS) {
    attempts.set(key, { count: 1, first: now });
    return 1;
  }
  a.count++;
  return a.count;
}
export function clearFailedLogins(key: string) {
  attempts.delete(key);
}
