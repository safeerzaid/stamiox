/**
 * "My account" API — the signed-in user's own designs, templates, exports, favourites, profile,
 * sessions and login history. The owner is always the session's user (never a value from the
 * request), every list is paged (at most 100 per page), and no response ever contains a password,
 * hash, session token or code.
 */
import { Response } from 'express';
import { db, StampProjectEntity } from '../services/db.service';
import { AuthRequest } from '../middleware/auth.middleware';
import { authPrisma } from '../auth/auth-prisma';
import { readUserAgent } from '../auth/login-events';
import { allCatalogTemplates } from '../services/catalog.service';
import { quotaFor, totalExports } from '../services/export-quota.service';
import { designSize } from '../services/content-store';
import { logActivity } from '../services/activity.service';
import { paginate } from '../admin/util';

const str = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const ownDesigns = (userId: string) => db.allProjects().filter((p) => p.userId === userId);

/** a design as the owner sees it in the lists */
export const designItem = (p: StampProjectEntity) => ({
  id: p.id,
  title: p.title,
  shape: p.shape,
  widthMm: p.widthMm,
  heightMm: p.heightMm,
  inkColor: p.inkColor,
  elementsJson: p.elementsJson,
  isTemplate: !!p.isTemplate,
  isPublic: !!p.isPublic,
  sizeBytes: designSize(p),
  createdAt: p.createdAt,
  updatedAt: p.updatedAt,
});

function listDesigns(req: AuthRequest, res: Response, templates: boolean) {
  const q = str(req.query.q, 100).toLowerCase();
  let rows = ownDesigns(req.user!.id).filter((p) => !!p.isTemplate === templates);
  if (q) rows = rows.filter((p) => p.title.toLowerCase().includes(q));
  const sort = req.query.sort === 'title' ? 'title' : req.query.sort === 'created' ? 'created' : 'updated';
  rows.sort((a, b) =>
    sort === 'title' ? a.title.localeCompare(b.title) : new Date(sort === 'created' ? b.createdAt : b.updatedAt).getTime() - new Date(sort === 'created' ? a.createdAt : a.updatedAt).getTime()
  );
  const page = paginate(rows, req.query);
  return res.json({ success: true, ...page, items: page.items.map(designItem) });
}

export const listMyDesigns = (req: AuthRequest, res: Response) => listDesigns(req, res, false);
export const listMyTemplates = (req: AuthRequest, res: Response) => listDesigns(req, res, true);

/** the owner's own design, or null (someone else's design is "not found", never "forbidden") */
const own = async (req: AuthRequest) => {
  const p = await db.getProjectById(String(req.params.id));
  return p && p.userId === req.user!.id ? p : null;
};

export const renameMyDesign = async (req: AuthRequest, res: Response) => {
  const p = await own(req);
  if (!p) return res.status(404).json({ success: false, message: 'Design not found' });
  const title = str(req.body?.title, 120);
  if (!title) return res.status(400).json({ success: false, message: 'Enter a name', field: 'title' });
  const updated = await db.updateProject(p.id, { title });
  return res.json({ success: true, item: designItem(updated!) });
};

export const duplicateMyDesign = async (req: AuthRequest, res: Response) => {
  const p = await own(req);
  if (!p) return res.status(404).json({ success: false, message: 'Design not found' });
  if (ownDesigns(req.user!.id).length >= 500) return res.status(400).json({ success: false, message: 'You have reached 500 saved designs. Delete some first.' });
  const { id: _id, createdAt: _c, updatedAt: _u, ...rest } = p;
  const copy = await db.createProject({ ...rest, title: `${p.title} (copy)`.slice(0, 120), isPublic: false, isFeatured: undefined });
  return res.status(201).json({ success: true, item: designItem(copy) });
};

/** a copy of my design, saved as a reusable template */
export const templateFromMyDesign = async (req: AuthRequest, res: Response) => {
  const p = await own(req);
  if (!p) return res.status(404).json({ success: false, message: 'Design not found' });
  if (ownDesigns(req.user!.id).length >= 500) return res.status(400).json({ success: false, message: 'You have reached 500 saved designs. Delete some first.' });
  const { id: _id, createdAt: _c, updatedAt: _u, ...rest } = p;
  const title = str(req.body?.title, 120) || p.title;
  const t = await db.createProject({ ...rest, title, category: 'my-templates', isTemplate: true, isPublic: false, isFeatured: undefined });
  return res.status(201).json({ success: true, item: designItem(t) });
};

export const deleteMyDesign = async (req: AuthRequest, res: Response) => {
  const p = await own(req);
  if (!p) return res.status(404).json({ success: false, message: 'Design not found' });
  await db.deleteProject(p.id, req.user!.id);
  return res.json({ success: true });
};

export const listMyExports = (req: AuthRequest, res: Response) => {
  const rows = db.exports
    .filter((e) => e.userId === req.user!.id)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  const page = paginate(rows, req.query);
  return res.json({
    success: true,
    ...page,
    items: page.items.map((e) => {
      const design = e.designId ? db.allProjects().find((p) => p.id === e.designId && p.userId === req.user!.id) : undefined;
      return { id: e.id, format: e.format, title: e.title || '', kind: e.kind || null, designId: design ? design.id : null, createdAt: e.createdAt };
    }),
  });
};

export const listMyFavourites = (req: AuthRequest, res: Response) => {
  const catalog = new Map(allCatalogTemplates().map((t) => [t.id, t]));
  const rows = Array.from(db.favourites.values())
    .filter((f) => f.userId === req.user!.id)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  const page = paginate(rows, req.query);
  return res.json({
    success: true,
    ...page,
    items: page.items.map((f) => {
      const t: any = catalog.get(f.templateId);
      return {
        templateId: f.templateId,
        savedAt: f.createdAt,
        available: !!t,
        title: t?.title || 'Removed template',
        shape: t?.shape || 'ROUND',
        widthMm: t?.widthMm || 40,
        heightMm: t?.heightMm || 40,
        defaultData: t ? { inkColor: t.defaultData?.inkColor, elements: t.defaultData?.elements } : null,
      };
    }),
  });
};

/** designs saved only in this browser ("My templates") — added to the account when the user agrees */
export const importMyTemplates = async (req: AuthRequest, res: Response) => {
  const list = Array.isArray(req.body?.templates) ? req.body.templates.slice(0, 50) : [];
  let added = 0;
  const skipped: string[] = [];
  const existing = new Set(ownDesigns(req.user!.id).filter((p) => p.isTemplate).map((p) => `${p.title}|${JSON.stringify(p.elementsJson)}`));
  for (const t of list) {
    const title = str(t?.title, 120) || 'Imported design';
    const elements = Array.isArray(t?.elements) ? t.elements : null;
    const shape = ['ROUND', 'RECTANGULAR', 'OVAL', 'SQUARE'].includes(t?.shape) ? t.shape : null;
    const widthMm = Number(t?.widthMm), heightMm = Number(t?.heightMm);
    if (!elements || !shape || !(widthMm > 0 && widthMm <= 300) || !(heightMm > 0 && heightMm <= 300)) {
      skipped.push(title);
      continue;
    }
    if (Buffer.byteLength(JSON.stringify(elements), 'utf8') > 1_500_000) {
      skipped.push(title);
      continue;
    }
    const key = `${title}|${JSON.stringify(elements)}`;
    if (existing.has(key)) continue; // already in the account
    existing.add(key);
    await db.createProject({
      userId: req.user!.id,
      title,
      description: '',
      category: 'my-templates',
      shape,
      widthMm,
      heightMm,
      inkColor: /^#[0-9a-f]{6}$/i.test(t?.inkColor) ? t.inkColor : '#111827',
      elementsJson: elements,
      isTemplate: true,
      isPublic: false,
    });
    added++;
  }
  if (added) logActivity('stamp.saved', `Added ${added} design(s) saved in the browser to the account`, req.user!.id, { imported: added });
  return res.json({ success: true, added, skipped });
};

export const getMySummary = async (req: AuthRequest, res: Response) => {
  const user = await db.findUserById(req.user!.id);
  if (!user) return res.status(404).json({ success: false, message: 'Account not found' });
  const designs = ownDesigns(user.id);
  return res.json({
    success: true,
    counts: {
      designs: designs.filter((p) => !p.isTemplate).length,
      templates: designs.filter((p) => p.isTemplate).length,
      favourites: Array.from(db.favourites.values()).filter((f) => f.userId === user.id).length,
      exports: totalExports(user.id),
    },
    storageBytes: designs.reduce((n, p) => n + designSize(p), 0),
    exportQuota: quotaFor(user),
  });
};

export const getMyProfile = async (req: AuthRequest, res: Response) => {
  const user = await db.findUserById(req.user!.id);
  const auth = await authPrisma.user.findUnique({ where: { id: req.user!.id }, select: { email: true, emailVerified: true, username: true, mobile: true, name: true, createdAt: true } });
  if (!user || !auth) return res.status(404).json({ success: false, message: 'Account not found' });
  const realEmail = !auth.email.endsWith('.invalid');
  return res.json({
    success: true,
    profile: {
      name: auth.name,
      company: user.company || '',
      username: auth.username || '',
      mobile: auth.mobile || '',
      email: realEmail ? auth.email : '',
      emailVerified: realEmail && auth.emailVerified,
      memberSince: auth.createdAt,
    },
  });
};

export const updateMyProfile = async (req: AuthRequest, res: Response) => {
  const name = str(req.body?.name, 80);
  const company = str(req.body?.company, 120);
  if (!name) return res.status(400).json({ success: false, message: 'Enter your name', field: 'name' });
  await authPrisma.user.update({ where: { id: req.user!.id }, data: { name } });
  await db.updateUser(req.user!.id, { name, company });
  return res.json({ success: true });
};

/** current session id of this request (from the session cookie, read on the server) */
async function currentSessionId(req: AuthRequest): Promise<string | null> {
  const { getSession } = await import('../middleware/auth.middleware');
  return (await getSession(req))?.session.id ?? null;
}

/** own sessions — never the session tokens */
export const listMySessions = async (req: AuthRequest, res: Response) => {
  const current = await currentSessionId(req);
  const sessions = await authPrisma.session.findMany({
    where: { userId: req.user!.id, expiresAt: { gt: new Date() } },
    select: { id: true, createdAt: true, updatedAt: true, expiresAt: true, ipAddress: true, userAgent: true },
    orderBy: { updatedAt: 'desc' },
    take: 100,
  });
  return res.json({
    success: true,
    items: sessions.map((s) => ({
      id: s.id,
      current: s.id === current,
      signedInAt: s.createdAt,
      lastUsedAt: s.updatedAt,
      expiresAt: s.expiresAt,
      ip: s.ipAddress || null,
      ...readUserAgent(s.userAgent),
    })),
  });
};

export const revokeMySession = async (req: AuthRequest, res: Response) => {
  const n = await authPrisma.session.deleteMany({ where: { id: String(req.params.id), userId: req.user!.id } });
  if (!n.count) return res.status(404).json({ success: false, message: 'Session not found' });
  return res.json({ success: true });
};

export const revokeMyOtherSessions = async (req: AuthRequest, res: Response) => {
  const current = await currentSessionId(req);
  const n = await authPrisma.session.deleteMany({ where: { userId: req.user!.id, ...(current ? { id: { not: current } } : {}) } });
  return res.json({ success: true, signedOut: n.count });
};

/** own login history (90 days) */
export const listMyLogins = async (req: AuthRequest, res: Response) => {
  const pageSize = Math.min(100, Math.max(1, parseInt(String(req.query.pageSize || 20), 10) || 20));
  const page = Math.max(1, parseInt(String(req.query.page || 1), 10) || 1);
  const where = { userId: req.user!.id };
  const [total, rows] = await Promise.all([
    authPrisma.loginEvent.count({ where }),
    authPrisma.loginEvent.findMany({ where, orderBy: { createdAt: 'desc' }, skip: (page - 1) * pageSize, take: pageSize }),
  ]);
  return res.json({
    success: true,
    page,
    pageSize,
    total,
    pages: Math.max(1, Math.ceil(total / pageSize)),
    items: rows.map((e) => ({
      id: e.id,
      at: e.createdAt,
      result: e.result,
      method: e.method,
      ip: e.ip,
      device: e.device,
      browser: e.browser,
      os: e.os,
      location: [e.city, e.region, e.country].filter(Boolean).join(', ') || null,
    })),
  });
};

