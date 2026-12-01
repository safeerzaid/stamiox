import { Response } from 'express';
import { fromNodeHeaders } from 'better-auth/node';
import { auth, authPrisma } from '../auth/auth';
import { db, UserEntity } from '../services/db.service';
import { AdminRequest } from '../middleware/admin.middleware';
import { ROLE_PERMISSIONS, isAdminRole } from './permissions';
import { fail, safeUrl, str } from './util';
import { logActivity } from '../services/activity.service';

export const adminProfile = (u: UserEntity) => ({
  id: u.id,
  name: u.name,
  email: u.email,
  role: u.role,
  avatarUrl: u.avatarUrl || '',
  lastLoginAt: u.lastLoginAt,
  permissions: isAdminRole(u.role) ? ROLE_PERMISSIONS[u.role] : [],
});

// Admin sign-in and sign-out use the normal login (/api/auth/sign-in/*, /api/auth/sign-out);
// the dashboard then asks /admin/auth/me whether the account is an admin.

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

/** name and picture; the email is the login email and is not changed here */
export const updateAdminProfile = async (req: AdminRequest, res: Response) => {
  const user = await db.findUserById(req.admin!.id);
  if (!user) return fail(res, 404, 'Account not found');
  const name = str(req.body?.name, 80);
  if (!name) return fail(res, 400, 'Name is required', 'name');
  const avatarUrl = req.body?.avatarUrl === undefined ? user.avatarUrl : safeUrl(req.body.avatarUrl);
  const updated = await db.updateUser(user.id, { name, avatarUrl });
  await authPrisma.user.update({ where: { id: user.id }, data: { name } }).catch(() => {});
  logActivity('admin.action', `${name} updated their admin profile`, user.id, { action: 'admin.profile' });
  return res.json({ success: true, admin: adminProfile(updated!) });
};

export const changeAdminPassword = async (req: AdminRequest, res: Response) => {
  const current = typeof req.body?.currentPassword === 'string' ? req.body.currentPassword : '';
  const next = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';
  if (next.length < 10) return fail(res, 400, 'Use at least 10 characters for the new password', 'newPassword');
  if (!/[a-zA-Z]/.test(next) || !/\d/.test(next)) return fail(res, 400, 'Use both letters and numbers in the new password', 'newPassword');
  if (next === current) return fail(res, 400, 'The new password must be different', 'newPassword');
  try {
    // checks the current password, saves the new one (Argon2id) and signs out every other session
    await auth.api.changePassword({ body: { currentPassword: current, newPassword: next, revokeOtherSessions: true }, headers: fromNodeHeaders(req.headers) });
  } catch (e: any) {
    const msg = String(e?.body?.message || e?.message || '');
    if (/compromised|leak/i.test(msg)) return fail(res, 400, 'This password has appeared in a data leak. Please choose a different one.', 'newPassword');
    return fail(res, 400, 'Your current password is incorrect', 'currentPassword');
  }
  logActivity('admin.action', `${req.admin!.name} changed their admin password`, req.admin!.id, { action: 'admin.password' });
  return res.json({ success: true, message: 'Password updated. Other sessions were signed out.' });
};
