import { Response } from 'express';
import { db, UserEntity, UserStatus } from '../services/db.service';
import { AdminRequest } from '../middleware/admin.middleware';
import { EMAIL_RE, fail, paginate, sortBy, str } from './util';
import { platformUsers, describeActivity } from './analytics.controller';
import { allCatalogTemplates } from '../services/catalog.service';
import { logActivity } from '../services/activity.service';
import { normalizeMobile } from '../auth/schemas';
import { syncAdminUserEdit, removeAuthUser } from '../auth/sync';
import { isAdminRole } from './permissions';
import { quotaFor, totalExports } from '../services/export-quota.service';

const USERNAME_RE = /^[a-zA-Z0-9_.]{3,20}$/;

function counts() {
  const stamps = new Map<string, number>();
  const saves = new Map<string, number>();
  db.allProjects().forEach((p) => stamps.set(p.userId, (stamps.get(p.userId) || 0) + 1));
  for (const f of db.favourites.values()) saves.set(f.userId, (saves.get(f.userId) || 0) + 1);
  return { stamps, saves };
}

export const userRow = (u: UserEntity, c = counts()) => {
  const quota = quotaFor(u);
  return {
    id: u.id,
    name: u.name,
    email: u.email.endsWith('@users.stamiox.local') ? '' : u.email,
    username: u.username || '',
    mobile: u.mobile || '',
    company: u.company || '',
    avatarUrl: u.avatarUrl || '',
    role: u.role,
    status: (u.status || 'ACTIVE') as UserStatus,
    createdAt: u.createdAt,
    lastLoginAt: u.lastLoginAt || null,
    lastActiveAt: u.lastActiveAt || u.lastLoginAt || null,
    stamps: c.stamps.get(u.id) || 0,
    saves: c.saves.get(u.id) || 0,
    exportsTotal: totalExports(u.id),
    exportsUsed: quota.used,
    exportLimit: quota.limit,
    exportsRemaining: quota.remaining,
    exportLimitCustom: quota.custom,
  };
};

export const listUsers = async (req: AdminRequest, res: Response) => {
  const q = str(req.query.q, 100).toLowerCase();
  const status = str(req.query.status, 20).toUpperCase();
  const exportsFilter = str(req.query.exports, 20); // "limit" = allowance used up
  const c = counts();
  let rows = platformUsers().map((u) => userRow(u, c));
  if (q) {
    rows = rows.filter((u) =>
      [u.name, u.email, u.username, u.mobile, u.company].some((v) => v && v.toLowerCase().includes(q))
    );
  }
  if (['ACTIVE', 'INACTIVE', 'BLOCKED'].includes(status)) rows = rows.filter((u) => u.status === status);
  if (exportsFilter === "limit") rows = rows.filter((u) => u.exportsRemaining <= 0);
  const sort = str(req.query.sort, 20) || 'createdAt';
  const order = req.query.order === 'asc' ? 'asc' : 'desc';
  const getters: Record<string, (u: ReturnType<typeof userRow>) => any> = {
    name: (u) => u.name.toLowerCase(),
    createdAt: (u) => new Date(u.createdAt),
    lastActiveAt: (u) => (u.lastActiveAt ? new Date(u.lastActiveAt) : undefined),
    stamps: (u) => u.stamps,
    saves: (u) => u.saves,
    exports: (u) => u.exportsTotal,
  };
  rows = sortBy(rows, getters[sort] || getters.createdAt, order);
  const all = platformUsers();
  return res.json({
    success: true,
    ...paginate(rows, req.query),
    summary: {
      total: all.length,
      active: all.filter((u) => (u.status || 'ACTIVE') === 'ACTIVE').length,
      inactive: all.filter((u) => u.status === 'INACTIVE').length,
      blocked: all.filter((u) => u.status === 'BLOCKED').length,
    },
  });
};

export const getUser = async (req: AdminRequest, res: Response) => {
  const u = await db.findUserById(req.params.id);
  if (!u || isAdminRole(u.role)) return fail(res, 404, 'User not found');
  const projects = (await db.getProjectsByUserId(u.id)).map((p) => ({
    id: p.id,
    title: p.title,
    category: p.category,
    shape: p.shape,
    widthMm: p.widthMm,
    heightMm: p.heightMm,
    inkColor: p.inkColor,
    elementsJson: p.elementsJson,
    isPublic: p.isPublic,
    isTemplate: p.isTemplate,
    isFeatured: !!p.isFeatured,
    createdAt: p.createdAt,
    updatedAt: p.updatedAt,
  }));
  const catalog = new Map(allCatalogTemplates().map((t) => [t.id, t]));
  const saved = Array.from(db.favourites.values())
    .filter((f) => f.userId === u.id)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .map((f) => {
      const t = catalog.get(f.templateId);
      return {
        id: f.id,
        savedAt: f.createdAt,
        template: t
          ? { id: t.id, title: t.title, category: t.category, shape: t.shape, widthMm: t.widthMm, heightMm: t.heightMm, defaultData: t.defaultData }
          : { id: f.templateId, title: 'Removed template', category: '', shape: 'ROUND', widthMm: 40, heightMm: 40, defaultData: { inkColor: '#111827', elements: [] } },
      };
    });
  const activities = db.activities
    .filter((a) => a.userId === u.id)
    .slice(-50)
    .reverse()
    .map(describeActivity);
  return res.json({
    success: true,
    user: userRow(u),
    exportQuota: quotaFor(u),
    exports: db.exports
      .filter((e) => e.userId === u.id)
      .slice(-30)
      .reverse()
      .map((e) => ({ id: e.id, format: e.format, title: e.title || "", createdAt: e.createdAt })),
    projects,
    saved,
    activities,
  });
};

export const updateUser = async (req: AdminRequest, res: Response) => {
  const u = await db.findUserById(req.params.id);
  if (!u || isAdminRole(u.role)) return fail(res, 404, 'User not found');
  const patch: Partial<UserEntity> = {};
  const b = req.body || {};

  if (b.name !== undefined) {
    const name = str(b.name, 80);
    if (!name) return fail(res, 400, 'Name cannot be empty', 'name');
    patch.name = name;
  }
  if (b.company !== undefined) patch.company = str(b.company, 120) || undefined;
  if (b.email !== undefined && str(b.email)) {
    const email = str(b.email, 160).toLowerCase();
    if (!EMAIL_RE.test(email)) return fail(res, 400, 'Enter a valid email address', 'email');
    const other = await db.findUserByEmail(email);
    if (other && other.id !== u.id) return fail(res, 409, 'Another account already uses this email', 'email');
    patch.email = email;
  }
  if (b.username !== undefined && str(b.username)) {
    const username = str(b.username, 20);
    if (!USERNAME_RE.test(username)) return fail(res, 400, 'Username must be 3–20 letters, numbers, _ or .', 'username');
    const other = await db.findUserByUsername(username);
    if (other && other.id !== u.id) return fail(res, 409, 'This username is taken', 'username');
    patch.username = username;
  }
  if (b.mobile !== undefined && str(b.mobile)) {
    const mobile = normalizeMobile(b.mobile);
    if (!mobile) return fail(res, 400, 'Enter a valid mobile number with country code (e.g. +971 50 123 4567)', 'mobile');
    const other = await db.findUserByMobile(mobile);
    if (other && other.id !== u.id) return fail(res, 409, 'Another account already uses this number', 'mobile');
    patch.mobile = mobile;
  }
  if (b.status !== undefined) {
    if (!['ACTIVE', 'INACTIVE', 'BLOCKED'].includes(b.status)) return fail(res, 400, 'Unknown status', 'status');
    patch.status = b.status;
  }
  if (!Object.keys(patch).length) return fail(res, 400, 'Nothing to update');

  const updated = await db.updateUser(u.id, patch);
  await syncAdminUserEdit(u.id, patch); // logins follow the change (and blocked users are signed out)
  const what = patch.status && Object.keys(patch).length === 1
    ? { ACTIVE: 'activated', INACTIVE: 'deactivated', BLOCKED: 'blocked' }[patch.status]
    : 'edited';
  logActivity('admin.action', `${req.admin!.name} ${what} user ${updated!.name}`, req.admin!.id, {
    action: 'user.update',
    targetUserId: u.id,
    fields: Object.keys(patch),
  });
  return res.json({ success: true, user: userRow(updated!) });
};

export const deleteUser = async (req: AdminRequest, res: Response) => {
  const u = await db.findUserById(req.params.id);
  if (!u || isAdminRole(u.role)) return fail(res, 404, 'User not found');
  // destructive: the dashboard must send back the user's id as confirmation
  if (req.body?.confirm !== u.id) return fail(res, 400, 'Deletion was not confirmed');
  const stamps = db.allProjects().filter((p) => p.userId === u.id).length;
  await db.deleteUserCascade(u.id);
  await removeAuthUser(u.id); // the login goes too
  logActivity('admin.action', `${req.admin!.name} deleted user ${u.name} and ${stamps} stamp design(s)`, req.admin!.id, {
    action: 'user.delete',
    targetUserId: u.id,
  });
  return res.json({ success: true });
};

/**
 * PATCH /admin/users/:id/exports — { reset: true } starts the allowance again from zero;
 * { limit: number } gives this account its own allowance; { limit: null } returns it to the default.
 */
export const updateUserExports = async (req: AdminRequest, res: Response) => {
  const u = await db.findUserById(req.params.id);
  if (!u || isAdminRole(u.role)) return fail(res, 404, 'User not found');
  const patch: Partial<UserEntity> = {};
  const notes: string[] = [];
  if (req.body?.reset === true) {
    patch.exportResetAt = new Date();
    notes.push('reset the export allowance');
  }
  if (req.body?.limit !== undefined) {
    if (req.body.limit === null || req.body.limit === '') {
      patch.exportLimitOverride = undefined;
      notes.push('restored the default export allowance');
    } else {
      const n = Number(req.body.limit);
      if (!Number.isInteger(n) || n < 0 || n > 100000) return fail(res, 400, 'Enter a whole number of exports (0 or more)', 'limit');
      patch.exportLimitOverride = n;
      notes.push(`set the export allowance to ${n}`);
    }
  }
  if (!notes.length) return fail(res, 400, 'Nothing to update');
  const updated = await db.updateUser(u.id, patch, false);
  logActivity('admin.action', `${req.admin!.name} ${notes.join(' and ')} for ${u.name}`, req.admin!.id, { action: 'user.exports', targetUserId: u.id });
  return res.json({ success: true, user: userRow(updated!), exportQuota: quotaFor(updated!) });
};
