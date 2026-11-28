import { Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { db, DATA_STORE_DIR } from '../services/db.service';
import { AdminRequest } from '../middleware/admin.middleware';
import { EMAIL_RE, fail, inRange, paginate, parseRange, safeUrl, sortBy, str } from './util';
import { describeActivity, platformUsers } from './analytics.controller';
import { logActivity } from '../services/activity.service';
import { ADMIN_ROLES, ROLE_LABELS, ROLE_PERMISSIONS, PERMISSIONS, isAdminRole } from './permissions';
import { allCatalogTemplates } from '../services/catalog.service';
import { adminProfile } from './auth.controller';

// ── activity log ──

export const listActivities = async (req: AdminRequest, res: Response) => {
  const type = str(req.query.type, 40);
  const userId = str(req.query.userId, 60);
  const q = str(req.query.q, 100).toLowerCase();
  const scope = str(req.query.scope, 20); // 'platform' | 'admin' | ''
  const hasRange = !!req.query.range;
  const r = parseRange(req.query);
  const users = new Map(db.allUsers().map((u) => [u.id, u]));
  let list = db.activities.slice().reverse();
  if (scope === 'platform') list = list.filter((a) => a.type !== 'admin.action');
  if (scope === 'admin') list = list.filter((a) => a.type === 'admin.action');
  if (type) list = list.filter((a) => a.type === type || a.type.startsWith(type + '.'));
  if (userId) list = list.filter((a) => a.userId === userId || a.meta?.targetUserId === userId);
  if (hasRange) list = list.filter((a) => inRange(a.createdAt, r.from, r.to));
  if (q) {
    list = list.filter((a) => {
      const u = a.userId ? users.get(a.userId) : undefined;
      return a.description.toLowerCase().includes(q) || a.type.includes(q) || (u && (u.name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q)));
    });
  }
  const page = paginate(list, req.query, 30);
  const types: Record<string, number> = {};
  db.activities.forEach((a) => (types[a.type] = (types[a.type] || 0) + 1));
  return res.json({ success: true, ...page, items: page.items.map(describeActivity), types, trackingSince: db.activities[0]?.createdAt || null });
};

// ── notifications ──

export const listNotifications = async (req: AdminRequest, res: Response) => {
  const me = req.admin!.id;
  const filter = str(req.query.filter, 20);
  let list = db.notifications.slice().reverse();
  if (filter === 'unread') list = list.filter((n) => !n.readBy.includes(me));
  else if (filter && filter !== 'all') list = list.filter((n) => n.type === filter);
  const page = paginate(list, req.query, 20);
  return res.json({
    success: true,
    ...page,
    items: page.items.map((n) => ({ id: n.id, type: n.type, title: n.title, message: n.message, link: n.link, severity: n.severity, createdAt: n.createdAt, read: n.readBy.includes(me) })),
    unread: db.notifications.filter((n) => !n.readBy.includes(me)).length,
  });
};

export const markNotificationRead = async (req: AdminRequest, res: Response) => {
  const n = db.notifications.find((x) => x.id === req.params.id);
  if (!n) return fail(res, 404, 'Notification not found');
  const me = req.admin!.id;
  if (req.body?.read === false) n.readBy = n.readBy.filter((x) => x !== me);
  else if (!n.readBy.includes(me)) n.readBy.push(me);
  db.save();
  return res.json({ success: true });
};

export const markAllNotificationsRead = async (req: AdminRequest, res: Response) => {
  const me = req.admin!.id;
  db.notifications.forEach((n) => {
    if (!n.readBy.includes(me)) n.readBy.push(me);
  });
  db.save();
  return res.json({ success: true });
};

// ── settings ──

export const getSettings = async (_req: AdminRequest, res: Response) => res.json({ success: true, settings: db.settings });

export const updateSettings = async (req: AdminRequest, res: Response) => {
  const b = req.body || {};
  const s = db.settings;
  if (b.general) {
    const g = b.general;
    const name = str(g.platformName, 60);
    if (g.platformName !== undefined && !name) return fail(res, 400, 'Platform name cannot be empty', 'platformName');
    if (g.contactEmail && !EMAIL_RE.test(str(g.contactEmail, 160))) return fail(res, 400, 'Enter a valid contact email', 'contactEmail');
    if (g.websiteUrl && !/^https?:\/\/\S+$/i.test(str(g.websiteUrl, 300))) return fail(res, 400, 'The website URL must start with http:// or https://', 'websiteUrl');
    s.general = {
      platformName: name || s.general.platformName,
      tagline: g.tagline !== undefined ? str(g.tagline, 120) : s.general.tagline,
      logoUrl: g.logoUrl !== undefined ? safeUrl(g.logoUrl) : s.general.logoUrl,
      faviconUrl: g.faviconUrl !== undefined ? safeUrl(g.faviconUrl) : s.general.faviconUrl,
      websiteUrl: g.websiteUrl !== undefined ? str(g.websiteUrl, 300) : s.general.websiteUrl,
      description: g.description !== undefined ? str(g.description, 500) : s.general.description,
      contactEmail: g.contactEmail !== undefined ? str(g.contactEmail, 160) : s.general.contactEmail,
      contactPhone: g.contactPhone !== undefined ? str(g.contactPhone, 40) : s.general.contactPhone,
      address: g.address !== undefined ? str(g.address, 300) : s.general.address,
    };
  }
  if (b.seo) {
    s.seo = {
      defaultMetaTitle: b.seo.defaultMetaTitle !== undefined ? str(b.seo.defaultMetaTitle, 120) : s.seo.defaultMetaTitle,
      defaultMetaDescription: b.seo.defaultMetaDescription !== undefined ? str(b.seo.defaultMetaDescription, 320) : s.seo.defaultMetaDescription,
      socialImage: b.seo.socialImage !== undefined ? safeUrl(b.seo.socialImage) : s.seo.socialImage,
    };
  }
  if (b.notifications) {
    for (const k of Object.keys(s.notifications) as (keyof typeof s.notifications)[]) {
      if (typeof b.notifications[k] === 'boolean') s.notifications[k] = b.notifications[k];
    }
  }
  if (b.platform) {
    if (b.platform.defaultBlogAuthor !== undefined) s.platform.defaultBlogAuthor = str(b.platform.defaultBlogAuthor, 80) || 'StampDraw Team';
    if (b.platform.exportLimit !== undefined) {
      const n = Number(b.platform.exportLimit);
      if (!Number.isInteger(n) || n < 0 || n > 100000) return fail(res, 400, 'The export limit must be a whole number (0 or more)', 'exportLimit');
      s.platform.exportLimit = n;
    }
    if (b.platform.exportPeriod !== undefined) {
      if (!['total', 'day', 'month'].includes(b.platform.exportPeriod)) return fail(res, 400, 'Choose how the export allowance renews', 'exportPeriod');
      s.platform.exportPeriod = b.platform.exportPeriod;
    }
  }
  db.save();
  logActivity('admin.action', `${req.admin!.name} updated platform settings`, req.admin!.id, { action: 'settings.update', sections: Object.keys(b) });
  return res.json({ success: true, settings: s });
};

/** safe, public subset — never includes anything sensitive */
export const publicSettings = async (_req: Request, res: Response) => {
  const { general, seo } = db.settings;
  res.setHeader('Cache-Control', 'public, max-age=60');
  return res.json({ success: true, settings: { general, seo } });
};

// ── admin accounts & roles ──

const adminRow = (u: any) => ({ ...adminProfile(u), status: u.status || 'ACTIVE', createdAt: u.createdAt });

export const listAdmins = async (_req: AdminRequest, res: Response) => {
  const admins = db.allUsers().filter((u) => isAdminRole(u.role)).map(adminRow);
  const roles = ADMIN_ROLES.map((r) => ({ id: r, ...ROLE_LABELS[r], permissions: ROLE_PERMISSIONS[r] }));
  return res.json({ success: true, admins, roles, permissions: PERMISSIONS });
};

export const createAdmin = async (req: AdminRequest, res: Response) => {
  const email = str(req.body?.email, 160).toLowerCase();
  const role = str(req.body?.role, 20);
  if (!EMAIL_RE.test(email)) return fail(res, 400, 'Enter a valid email address', 'email');
  if (!isAdminRole(role)) return fail(res, 400, 'Choose a role', 'role');
  const existing = await db.findUserByEmail(email);
  if (existing) {
    if (isAdminRole(existing.role)) return fail(res, 409, 'This account is already an admin', 'email');
    // promote an existing StampDraw account
    const updated = await db.updateUser(existing.id, { role });
    logActivity('admin.action', `${req.admin!.name} gave ${existing.name} the ${ROLE_LABELS[role].label} role`, req.admin!.id, { action: 'admin.create', targetUserId: existing.id });
    return res.status(201).json({ success: true, admin: adminRow(updated), promoted: true });
  }
  const name = str(req.body?.name, 80);
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  if (!name) return fail(res, 400, 'Enter the admin’s name', 'name');
  if (password.length < 10 || !/[a-zA-Z]/.test(password) || !/\d/.test(password)) {
    return fail(res, 400, 'Use a password of at least 10 characters with letters and numbers', 'password');
  }
  const user = await db.createUser({ email, name, passwordHash: await bcrypt.hash(password, 12) });
  const updated = await db.updateUser(user.id, { role });
  logActivity('admin.action', `${req.admin!.name} created admin account for ${name}`, req.admin!.id, { action: 'admin.create', targetUserId: user.id });
  return res.status(201).json({ success: true, admin: adminRow(updated) });
};

export const updateAdmin = async (req: AdminRequest, res: Response) => {
  const u = await db.findUserById(req.params.id);
  if (!u || !isAdminRole(u.role)) return fail(res, 404, 'Admin not found');
  const role = str(req.body?.role, 20);
  const status = str(req.body?.status, 20);
  if (u.id === req.admin!.id) return fail(res, 400, 'You cannot change your own role or status');
  const superAdmins = db.allUsers().filter((x) => x.role === 'SUPER_ADMIN' && (x.status || 'ACTIVE') === 'ACTIVE');
  const patch: any = {};
  if (role) {
    if (!isAdminRole(role) && role !== 'USER') return fail(res, 400, 'Unknown role', 'role');
    patch.role = role;
  }
  if (status) {
    if (!['ACTIVE', 'INACTIVE'].includes(status)) return fail(res, 400, 'Unknown status', 'status');
    patch.status = status;
  }
  const losesSuper = u.role === 'SUPER_ADMIN' && (patch.role && patch.role !== 'SUPER_ADMIN' || patch.status === 'INACTIVE');
  if (losesSuper && superAdmins.length <= 1) return fail(res, 400, 'At least one active Super Admin is required');
  const updated = await db.updateUser(u.id, patch);
  if (patch.role === 'USER' || patch.status === 'INACTIVE') {
    for (const [id, s] of Array.from(db.adminSessions)) if (s.userId === u.id) db.adminSessions.delete(id);
    db.save();
  }
  logActivity('admin.action', `${req.admin!.name} changed ${u.name}'s admin access (${Object.entries(patch).map(([k, v]) => `${k}: ${v}`).join(', ')})`, req.admin!.id, {
    action: 'admin.update',
    targetUserId: u.id,
  });
  return res.json({ success: true, admin: adminRow(updated) });
};

// ── image uploads (blog images, logos, template previews, avatars) ──

export const UPLOAD_DIR = path.join(DATA_STORE_DIR, 'uploads');
const TYPES: Record<string, { ext: string; magic: (b: Buffer) => boolean }> = {
  'image/png': { ext: 'png', magic: (b) => b.slice(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) },
  'image/jpeg': { ext: 'jpg', magic: (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  'image/webp': { ext: 'webp', magic: (b) => b.slice(0, 4).toString() === 'RIFF' && b.slice(8, 12).toString() === 'WEBP' },
  'image/gif': { ext: 'gif', magic: (b) => b.slice(0, 4).toString() === 'GIF8' },
  'image/x-icon': { ext: 'ico', magic: (b) => b[0] === 0 && b[1] === 0 && b[2] === 1 && b[3] === 0 },
  'image/vnd.microsoft.icon': { ext: 'ico', magic: (b) => b[0] === 0 && b[1] === 0 && b[2] === 1 && b[3] === 0 },
};
const MAX_BYTES = 5 * 1024 * 1024;

export const uploadImage = async (req: AdminRequest, res: Response) => {
  const dataUrl = typeof req.body?.dataUrl === 'string' ? req.body.dataUrl : '';
  const m = /^data:([a-z/.+-]+);base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
  if (!m) return fail(res, 400, 'Choose a PNG, JPG, WEBP, GIF or ICO image');
  const type = TYPES[m[1]];
  if (!type) return fail(res, 400, 'Only PNG, JPG, WEBP, GIF or ICO images can be uploaded (SVG is not allowed for security reasons)');
  const buf = Buffer.from(m[2], 'base64');
  if (buf.length > MAX_BYTES) return fail(res, 400, 'Images must be 5 MB or smaller');
  if (!type.magic(buf)) return fail(res, 400, 'This file is not a valid image');
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
  const name = `${Date.now().toString(36)}-${crypto.randomBytes(8).toString('hex')}.${type.ext}`;
  fs.writeFileSync(path.join(UPLOAD_DIR, name), buf);
  return res.status(201).json({ success: true, url: `/uploads/${name}`, bytes: buf.length });
};

// ── global search ──

export const globalSearch = async (req: AdminRequest, res: Response) => {
  const q = str(req.query.q, 100).toLowerCase();
  if (q.length < 2) return res.json({ success: true, users: [], stamps: [], templates: [], blogs: [] });
  const users = platformUsers()
    .filter((u) => [u.name, u.email, u.username, u.mobile].some((v) => v && v.toLowerCase().includes(q)))
    .slice(0, 5)
    .map((u) => ({ id: u.id, name: u.name, sub: u.username ? `@${u.username}` : u.email, avatarUrl: u.avatarUrl || '' }));
  const stamps = db
    .allProjects()
    .filter((p) => p.title.toLowerCase().includes(q))
    .slice(0, 5)
    .map((p) => ({ id: p.id, title: p.title, sub: p.category }));
  const templates = allCatalogTemplates()
    .filter((t) => !t.deleted && (t.title.toLowerCase().includes(q) || t.tags.some((x) => x.includes(q))))
    .slice(0, 5)
    .map((t) => ({ id: t.id, title: t.title, sub: t.category }));
  const blogs = Array.from(db.blogs.values())
    .filter((b) => b.title.toLowerCase().includes(q))
    .slice(0, 5)
    .map((b) => ({ id: b.id, title: b.title, sub: b.status.toLowerCase() }));
  return res.json({ success: true, users, stamps, templates, blogs });
};

// ── support tickets (submitted from the site's support form) ──

const TICKETS_FILE = path.join(__dirname, '../data/support-tickets.json');
export const listSupportTickets = async (req: AdminRequest, res: Response) => {
  let tickets: any[] = [];
  try {
    if (fs.existsSync(TICKETS_FILE)) tickets = JSON.parse(fs.readFileSync(TICKETS_FILE, 'utf-8'));
  } catch {
    tickets = [];
  }
  return res.json({ success: true, ...paginate(Array.isArray(tickets) ? tickets : [], req.query, 20) });
};
