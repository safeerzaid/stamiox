import { Response } from 'express';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { db, UserEntity } from '../services/db.service';
import {
  AdminRequest,
  ADMIN_SESSION_HOURS,
  signAdminToken,
  loginRateLimited,
  recordFailedLogin,
  clearFailedLogins,
} from '../middleware/admin.middleware';
import { ROLE_PERMISSIONS, isAdminRole } from './permissions';
import { EMAIL_RE, fail, safeUrl, str } from './util';
import { logActivity, notifyAdmins } from '../services/activity.service';

export const adminProfile = (u: UserEntity) => ({
  id: u.id,
  name: u.name,
  email: u.email,
  role: u.role,
  avatarUrl: u.avatarUrl || '',
  lastLoginAt: u.lastLoginAt,
  permissions: isAdminRole(u.role) ? ROLE_PERMISSIONS[u.role] : [],
});

export const adminLogin = async (req: AdminRequest, res: Response) => {
  const identifier = str(req.body?.email ?? req.body?.identifier, 200).toLowerCase();
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  if (!identifier || !password) return fail(res, 400, 'Enter your admin email and password');

  const key = `${req.ip}|${identifier}`;
  if (loginRateLimited(key)) return fail(res, 429, 'Too many sign-in attempts. Please wait 15 minutes and try again.');

  const user = (await db.findUserByEmail(identifier)) || (await db.findUserByUsername(identifier));
  const ok = user ? await bcrypt.compare(password, user.passwordHash) : false;
  // same message whether the account exists, the password is wrong or the account isn't an admin
  if (!user || !ok || !isAdminRole(user.role)) {
    const count = recordFailedLogin(key);
    if (count === 5) {
      notifyAdmins('system', 'Repeated failed admin sign-ins', `5 failed admin sign-in attempts for "${identifier}" from ${req.ip}.`, {
        severity: 'warning',
        link: '/admin/activity',
      });
    }
    return fail(res, 401, 'Incorrect email or password, or this account has no admin access');
  }
  if (user.status && user.status !== 'ACTIVE') return fail(res, 403, 'This admin account is deactivated');

  clearFailedLogins(key);
  const now = new Date();
  const sessionId = crypto.randomBytes(18).toString('hex');
  db.adminSessions.set(sessionId, {
    id: sessionId,
    userId: user.id,
    createdAt: now,
    expiresAt: new Date(now.getTime() + ADMIN_SESSION_HOURS * 3600 * 1000),
    ip: req.ip,
    userAgent: str(req.headers['user-agent'], 200),
  });
  // drop expired sessions while we're here
  for (const [id, s] of Array.from(db.adminSessions)) if (new Date(s.expiresAt) < now) db.adminSessions.delete(id);
  const updated = await db.updateUser(user.id, { lastLoginAt: now, lastActiveAt: now }, false);
  logActivity('admin.action', `${user.name} signed in to the admin dashboard`, user.id, { action: 'admin.login' });

  return res.json({ success: true, token: signAdminToken(sessionId, user.id), admin: adminProfile(updated || user) });
};

export const adminLogout = async (req: AdminRequest, res: Response) => {
  if (req.admin) {
    db.adminSessions.delete(req.admin.sessionId);
    db.save();
  }
  return res.json({ success: true });
};

export const adminMe = async (req: AdminRequest, res: Response) => {
  const user = await db.findUserById(req.admin!.id);
  if (!user) return fail(res, 404, 'Account not found');
  const unread = db.notifications.filter((n) => !n.readBy.includes(user.id)).length;
  return res.json({
    success: true,
    admin: adminProfile(user),
    unreadNotifications: unread,
    platform: { name: db.settings.general.platformName, logoUrl: db.settings.general.logoUrl },
  });
};

export const updateAdminProfile = async (req: AdminRequest, res: Response) => {
  const user = await db.findUserById(req.admin!.id);
  if (!user) return fail(res, 404, 'Account not found');
  const name = str(req.body?.name, 80);
  const email = str(req.body?.email, 160).toLowerCase();
  if (!name) return fail(res, 400, 'Name is required', 'name');
  if (!EMAIL_RE.test(email)) return fail(res, 400, 'Enter a valid email address', 'email');
  const other = await db.findUserByEmail(email);
  if (other && other.id !== user.id) return fail(res, 409, 'Another account already uses this email', 'email');
  const avatarUrl = req.body?.avatarUrl === undefined ? user.avatarUrl : safeUrl(req.body.avatarUrl);
  const updated = await db.updateUser(user.id, { name, email, avatarUrl });
  logActivity('admin.action', `${name} updated their admin profile`, user.id, { action: 'admin.profile' });
  return res.json({ success: true, admin: adminProfile(updated!) });
};

export const changeAdminPassword = async (req: AdminRequest, res: Response) => {
  const user = await db.findUserById(req.admin!.id);
  if (!user) return fail(res, 404, 'Account not found');
  const current = typeof req.body?.currentPassword === 'string' ? req.body.currentPassword : '';
  const next = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';
  if (!(await bcrypt.compare(current, user.passwordHash))) return fail(res, 400, 'Your current password is incorrect', 'currentPassword');
  if (next.length < 10) return fail(res, 400, 'Use at least 10 characters for the new password', 'newPassword');
  if (!/[a-zA-Z]/.test(next) || !/\d/.test(next)) return fail(res, 400, 'Use both letters and numbers in the new password', 'newPassword');
  if (next === current) return fail(res, 400, 'The new password must be different', 'newPassword');
  await db.updateUser(user.id, { passwordHash: await bcrypt.hash(next, 12) });
  // sign out every other admin session of this account
  for (const [id, s] of Array.from(db.adminSessions)) if (s.userId === user.id && id !== req.admin!.sessionId) db.adminSessions.delete(id);
  db.save();
  logActivity('admin.action', `${user.name} changed their admin password`, user.id, { action: 'admin.password' });
  return res.json({ success: true, message: 'Password updated. Other sessions were signed out.' });
};
