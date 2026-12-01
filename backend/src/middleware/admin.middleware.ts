import { Request, Response, NextFunction } from 'express';
import { db } from '../services/db.service';
import { AdminRole, Permission, can, isAdminRole } from '../admin/permissions';
import { getSession } from './auth.middleware';

export interface AdminRequest extends Request {
  admin?: {
    id: string;
    email: string;
    name: string;
    role: AdminRole;
    sessionId: string;
  };
}

/**
 * Every admin API call: the normal StampDraw login session (HttpOnly cookie, no token in the page),
 * a confirmed email, and an account that is active and holds an admin role. Roles live in the
 * server-side profile — nobody can give themselves one.
 */
export const requireAdmin = async (req: AdminRequest, res: Response, next: NextFunction) => {
  const s = await getSession(req);
  if (!s) return res.status(401).json({ success: false, message: 'Admin sign-in required' });
  const user = await db.findUserById(s.user.id);
  if (!user || !isAdminRole(user.role) || (user.status && user.status !== 'ACTIVE')) {
    return res.status(403).json({ success: false, message: 'Admin access only' });
  }
  if (!s.user.emailVerified) return res.status(403).json({ success: false, code: 'EMAIL_NOT_VERIFIED', message: 'Confirm your email first' });
  if (user.mustChangePassword) return res.status(403).json({ success: false, code: 'PASSWORD_CHANGE_REQUIRED', message: 'Change your password first' });
  req.admin = { id: user.id, email: s.user.email, name: user.name, role: user.role, sessionId: s.session.id };
  next();
};

export const requirePermission = (perm: Permission) => (req: AdminRequest, res: Response, next: NextFunction) => {
  if (!req.admin || !can(req.admin.role, perm)) {
    return res.status(403).json({ success: false, message: 'Your admin role does not allow this action' });
  }
  next();
};

