/**
 * Super-admin views of one account, login activity, the audit log, security actions and the
 * read-only "view as user". Roles are checked by the routes (requirePermission); every look at a
 * user's data and every action is written to the audit log. Responses are built field by field —
 * no password, hash, session token, reset token or code is ever returned.
 */
import { Response } from 'express';
import crypto from 'crypto';
import { db, UserEntity } from '../services/db.service';
import { AdminRequest } from '../middleware/admin.middleware';
import { authPrisma } from '../auth/auth-prisma';
import { auth } from '../auth/auth';
import { readUserAgent } from '../auth/login-events';
import { revokeAllSessions } from '../auth/accounts';
import { designSize } from '../services/content-store';
import { audit } from '../services/audit';
import { logActivity } from '../services/activity.service';
import { allCatalogTemplates } from '../services/catalog.service';
import { isAdminRole } from './permissions';
import { fail, paginate, str } from './util';

export const VIEW_AS_MINUTES = 15;

const pageArgs = (q: any) => {
  const pageSize = Math.min(100, Math.max(1, parseInt(String(q.pageSize || 20), 10) || 20));
  const page = Math.max(1, parseInt(String(q.page || 1), 10) || 1);
  return { page, pageSize, skip: (page - 1) * pageSize };
};
const paged = <T,>(items: T[], total: number, page: number, pageSize: number) => ({ items, total, page, pageSize, pages: Math.max(1, Math.ceil(total / pageSize)) });

/** a normal (non-admin) account, or null */
async function targetUser(id: string): Promise<UserEntity | null> {
  const u = await db.findUserById(id);
  return u && !isAdminRole(u.role) ? u : null;
}

const designRow = (p: any) => ({
  id: p.id,
  title: p.title,
  shape: p.shape,
  widthMm: p.widthMm,
  heightMm: p.heightMm,
  inkColor: p.inkColor,
  elementsJson: p.elementsJson,
  isPublic: !!p.isPublic,
  sizeBytes: designSize(p),
  createdAt: p.createdAt,
  updatedAt: p.updatedAt,
});
const designsOf = (userId: string, templates: boolean) =>
  db
    .allProjects()
    .filter((p) => p.userId === userId && !!p.isTemplate === templates)
    .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
const exportsOf = (userId: string) =>
  db.exports
    .filter((e) => e.userId === userId)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .map((e) => ({ id: e.id, format: e.format, title: e.title || '', kind: e.kind || null, designId: e.designId || null, createdAt: e.createdAt }));
const favouritesOf = (userId: string) => {
  const catalog = new Map(allCatalogTemplates().map((t) => [t.id, t]));
  return Array.from(db.favourites.values())
    .filter((f) => f.userId === userId)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .map((f) => {
      const t: any = catalog.get(f.templateId);
      return { templateId: f.templateId, title: t?.title || 'Removed template', savedAt: f.createdAt, shape: t?.shape, widthMm: t?.widthMm, heightMm: t?.heightMm, defaultData: t ? { inkColor: t.defaultData?.inkColor, elements: t.defaultData?.elements } : null };
    });
};

const loginRow = (e: any) => ({
  id: e.id,
  at: e.createdAt,
  userId: e.userId,
  result: e.result,
  method: e.method,
  ip: e.ip,
  device: e.device,
  browser: e.browser,
  os: e.os,
  location: [e.city, e.region, e.country].filter(Boolean).join(', ') || null,
});

/* ───────────── one account's data (super admin, audited) ───────────── */

function userList(kind: 'designs' | 'templates' | 'exports' | 'favourites') {
  return async (req: AdminRequest, res: Response) => {
    const u = await targetUser(req.params.id);
    if (!u) return fail(res, 404, 'User not found');
    await audit(req, `user.${kind}.view`, { targetUserId: u.id });
    const rows: any[] =
      kind === 'designs' ? designsOf(u.id, false).map(designRow) : kind === 'templates' ? designsOf(u.id, true).map(designRow) : kind === 'exports' ? exportsOf(u.id) : favouritesOf(u.id);
    return res.json({ success: true, ...paginate(rows, req.query) });
  };
}
export const userDesigns = userList('designs');
export const userTemplates = userList('templates');
export const userExports = userList('exports');
export const userFavourites = userList('favourites');

export const userStorage = async (req: AdminRequest, res: Response) => {
  const u = await targetUser(req.params.id);
  if (!u) return fail(res, 404, 'User not found');
  await audit(req, 'user.storage.view', { targetUserId: u.id });
  const designs = designsOf(u.id, false), templates = designsOf(u.id, true);
  const sum = (l: any[]) => l.reduce((n, p) => n + designSize(p), 0);
  return res.json({
    success: true,
    storage: { designs: { count: designs.length, bytes: sum(designs) }, templates: { count: templates.length, bytes: sum(templates) }, totalBytes: sum(designs) + sum(templates) },
  });
};

export const userAiUsage = async (req: AdminRequest, res: Response) => {
  const u = await targetUser(req.params.id);
  if (!u) return fail(res, 404, 'User not found');
  await audit(req, 'user.ai.view', { targetUserId: u.id });
  const { page, pageSize, skip } = pageArgs(req.query);
  const since = (d: number) => new Date(Date.now() - d * 24 * 60 * 60 * 1000);
  const [total, rows, today, month] = await Promise.all([
    authPrisma.aiUsage.count({ where: { userId: u.id } }),
    authPrisma.aiUsage.findMany({ where: { userId: u.id }, orderBy: { createdAt: 'desc' }, skip, take: pageSize }),
    authPrisma.aiUsage.count({ where: { userId: u.id, createdAt: { gte: since(1) } } }),
    authPrisma.aiUsage.count({ where: { userId: u.id, createdAt: { gte: since(30) } } }),
  ]);
  return res.json({
    success: true,
    totals: { last24h: today, last30d: month, all: total, dailyLimit: u.aiDailyLimit ?? null },
    ...paged(rows.map((r) => ({ id: r.id, at: r.createdAt, kind: r.kind, status: r.status, model: r.model, inputTokens: r.inputTokens, outputTokens: r.outputTokens, ms: r.ms })), total, page, pageSize),
  });
};

export const userLogins = async (req: AdminRequest, res: Response) => {
  const u = await targetUser(req.params.id);
  if (!u) return fail(res, 404, 'User not found');
  await audit(req, 'user.logins.view', { targetUserId: u.id });
  const { page, pageSize, skip } = pageArgs(req.query);
  const where = { userId: u.id };
  const [total, rows] = await Promise.all([authPrisma.loginEvent.count({ where }), authPrisma.loginEvent.findMany({ where, orderBy: { createdAt: 'desc' }, skip, take: pageSize })]);
  return res.json({ success: true, ...paged(rows.map(loginRow), total, page, pageSize) });
};

export const userSessions = async (req: AdminRequest, res: Response) => {
  const u = await targetUser(req.params.id);
  if (!u) return fail(res, 404, 'User not found');
  await audit(req, 'user.sessions.view', { targetUserId: u.id });
  const rows = await authPrisma.session.findMany({
    where: { userId: u.id, expiresAt: { gt: new Date() } },
    select: { id: true, createdAt: true, updatedAt: true, expiresAt: true, ipAddress: true, userAgent: true },
    orderBy: { updatedAt: 'desc' },
    take: 100,
  });
  return res.json({ success: true, items: rows.map((s) => ({ id: s.id, signedInAt: s.createdAt, lastUsedAt: s.updatedAt, expiresAt: s.expiresAt, ip: s.ipAddress, ...readUserAgent(s.userAgent) })) });
};

/* ───────────── security actions (super admin) ───────────── */

export const sendResetLink = async (req: AdminRequest, res: Response) => {
  const u = await targetUser(req.params.id);
  if (!u) return fail(res, 404, 'User not found');
  const a = await authPrisma.user.findUnique({ where: { id: u.id }, select: { email: true } });
  if (!a || a.email.endsWith('.invalid')) return fail(res, 400, 'This account has no email address, so no reset link can be sent.');
  await auth.api.requestPasswordReset({ body: { email: a.email, redirectTo: '/reset-password' } });
  logActivity('admin.action', `${req.admin!.name} sent a password reset link to ${u.name}`, req.admin!.id, { action: 'user.reset_link', targetUserId: u.id });
  await audit(req, 'user.send_reset_link', { targetUserId: u.id });
  return res.json({ success: true, message: 'A reset link was sent to the account’s email address.' });
};

export const forcePasswordChange = async (req: AdminRequest, res: Response) => {
  const u = await targetUser(req.params.id);
  if (!u) return fail(res, 404, 'User not found');
  const reason = str(req.body?.reason, 500);
  await db.updateUser(u.id, { mustChangePassword: true });
  const signedOut = await revokeAllSessions(u.id);
  logActivity('admin.action', `${req.admin!.name} asked ${u.name} to choose a new password`, req.admin!.id, { action: 'user.force_password_change', targetUserId: u.id });
  await audit(req, 'user.force_password_change', { targetUserId: u.id, reason: reason || null, meta: { signedOut } });
  return res.json({ success: true, signedOut });
};

/* ───────────── login activity and audit log (super admin) ───────────── */

const namesFor = (ids: (string | null | undefined)[]) => {
  const byId = new Map(db.allUsers().map((u) => [u.id, u]));
  const out: Record<string, string> = {};
  for (const id of Array.from(new Set(ids.filter(Boolean) as string[]))) {
    const u = byId.get(id);
    out[id] = u?.name || u?.username || 'Removed account';
  }
  return out;
};

export const listLoginActivity = async (req: AdminRequest, res: Response) => {
  const { page, pageSize, skip } = pageArgs(req.query);
  const where: any = {};
  const userId = str(req.query.userId, 80);
  const result = str(req.query.result, 30);
  const method = str(req.query.method, 30);
  const ip = str(req.query.ip, 64);
  if (userId) where.userId = userId;
  if (result) where.result = result;
  if (method) where.method = method;
  if (ip) where.ip = ip;
  const from = req.query.from ? new Date(String(req.query.from)) : null;
  const to = req.query.to ? new Date(String(req.query.to)) : null;
  if ((from && !isNaN(+from)) || (to && !isNaN(+to))) where.createdAt = { ...(from && !isNaN(+from) ? { gte: from } : {}), ...(to && !isNaN(+to) ? { lte: to } : {}) };
  const [total, rows] = await Promise.all([authPrisma.loginEvent.count({ where }), authPrisma.loginEvent.findMany({ where, orderBy: { createdAt: 'desc' }, skip, take: pageSize })]);
  await audit(req, 'logins.view', { targetUserId: userId || null, meta: { page } });
  const names = namesFor(rows.map((r) => r.userId));
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const [okDay, failDay] = await Promise.all([
    authPrisma.loginEvent.count({ where: { createdAt: { gte: since }, result: 'success', method: { in: ['email', 'username', 'mobile'] } } }),
    authPrisma.loginEvent.count({ where: { createdAt: { gte: since }, result: { in: ['wrong_password', 'unknown_account', 'rate_limited', 'disabled'] } } }),
  ]);
  return res.json({ success: true, summary: { successLast24h: okDay, failedLast24h: failDay }, ...paged(rows.map((r) => ({ ...loginRow(r), userName: r.userId ? names[r.userId] : null })), total, page, pageSize) });
};

export const listAuditLog = async (req: AdminRequest, res: Response) => {
  const { page, pageSize, skip } = pageArgs(req.query);
  const where: any = {};
  const actorId = str(req.query.actorId, 80);
  const targetUserId = str(req.query.targetUserId, 80);
  const action = str(req.query.action, 80);
  if (actorId) where.actorId = actorId;
  if (targetUserId) where.targetUserId = targetUserId;
  if (action) where.action = { startsWith: action };
  const [total, rows] = await Promise.all([authPrisma.auditLog.count({ where }), authPrisma.auditLog.findMany({ where, orderBy: { createdAt: 'desc' }, skip, take: pageSize })]);
  const names = namesFor([...rows.map((r) => r.actorId), ...rows.map((r) => r.targetUserId)]);
  return res.json({
    success: true,
    ...paged(
      rows.map((r) => ({ id: r.id, at: r.createdAt, actorId: r.actorId, actorName: names[r.actorId], actorRole: r.actorRole, action: r.action, targetUserId: r.targetUserId, targetName: r.targetUserId ? names[r.targetUserId] : null, reason: r.reason, ip: r.ip, meta: r.meta })),
      total,
      page,
      pageSize
    ),
  });
};

/* ───────────── "view as user": read-only, reason, 15 minutes, never a super admin ───────────── */

export const startViewAs = async (req: AdminRequest, res: Response) => {
  const userId = str(req.body?.userId, 80);
  const reason = str(req.body?.reason, 500);
  if (reason.length < 10) return fail(res, 400, 'Write the reason (at least 10 characters) — it is kept in the audit log.', 'reason');
  const target = await db.findUserById(userId);
  if (!target) return fail(res, 404, 'User not found');
  if (target.role === 'SUPER_ADMIN') return fail(res, 403, 'A super admin account cannot be viewed as a user.');
  if (target.id === req.admin!.id) return fail(res, 400, 'You cannot view your own account this way.');
  const grant = await authPrisma.viewAsGrant.create({
    data: { id: crypto.randomUUID(), adminId: req.admin!.id, targetUserId: target.id, reason, expiresAt: new Date(Date.now() + VIEW_AS_MINUTES * 60 * 1000) },
  });
  logActivity('admin.action', `${req.admin!.name} started viewing ${target.name}'s account (read-only)`, req.admin!.id, { action: 'viewas.start', targetUserId: target.id });
  await audit(req, 'viewas.start', { targetUserId: target.id, reason, meta: { grantId: grant.id, minutes: VIEW_AS_MINUTES } });
  return res.status(201).json({ success: true, grant: { id: grant.id, expiresAt: grant.expiresAt } });
};

/** the live grant of THIS super admin, or an error response */
async function liveGrant(req: AdminRequest, res: Response) {
  const g = await authPrisma.viewAsGrant.findUnique({ where: { id: String(req.params.grantId) } });
  if (!g || g.adminId !== req.admin!.id) {
    fail(res, 404, 'View not found');
    return null;
  }
  if (g.endedAt || g.expiresAt <= new Date()) {
    fail(res, 410, 'This view has ended. Start a new one if you still need it.');
    return null;
  }
  const target = await db.findUserById(g.targetUserId);
  if (!target || target.role === 'SUPER_ADMIN') {
    fail(res, 404, 'User not found');
    return null;
  }
  return { g, target };
}

export const getViewAs = async (req: AdminRequest, res: Response) => {
  const live = await liveGrant(req, res);
  if (!live) return;
  const { g, target } = live;
  return res.json({
    success: true,
    grant: { id: g.id, reason: g.reason, startedAt: g.createdAt, expiresAt: g.expiresAt, secondsLeft: Math.max(0, Math.round((g.expiresAt.getTime() - Date.now()) / 1000)) },
    user: { id: target.id, name: target.name, username: target.username || '', status: target.status || 'ACTIVE' },
    counts: { designs: designsOf(target.id, false).length, templates: designsOf(target.id, true).length, exports: exportsOf(target.id).length, favourites: favouritesOf(target.id).length },
  });
};

export const viewAsList = (kind: 'designs' | 'templates' | 'exports' | 'favourites') => async (req: AdminRequest, res: Response) => {
  const live = await liveGrant(req, res);
  if (!live) return;
  const id = live.target.id;
  await audit(req, `viewas.${kind}`, { targetUserId: id, meta: { grantId: live.g.id } });
  const rows: any[] = kind === 'designs' ? designsOf(id, false).map(designRow) : kind === 'templates' ? designsOf(id, true).map(designRow) : kind === 'exports' ? exportsOf(id) : favouritesOf(id);
  return res.json({ success: true, ...paginate(rows, req.query) });
};

export const endViewAs = async (req: AdminRequest, res: Response) => {
  const g = await authPrisma.viewAsGrant.findUnique({ where: { id: String(req.params.grantId) } });
  if (!g || g.adminId !== req.admin!.id) return fail(res, 404, 'View not found');
  if (!g.endedAt) await authPrisma.viewAsGrant.update({ where: { id: g.id }, data: { endedAt: new Date() } });
  await audit(req, 'viewas.end', { targetUserId: g.targetUserId, meta: { grantId: g.id } });
  return res.json({ success: true });
};
