import { Response } from 'express';
import { db, StampProjectEntity } from '../services/db.service';
import { AdminRequest } from '../middleware/admin.middleware';
import { fail, paginate, sortBy, str, inRange } from './util';
import { allCatalogTemplates } from '../services/catalog.service';
import { logActivity } from '../services/activity.service';
import { isAdminRole } from './permissions';

/**
 * "Stamps" are the users' saved stamp designs (StampProject records) — the same records the
 * Studio reads and writes. Nothing is copied: the dashboard reads and edits them in place.
 */

const owners = () => new Map(db.allUsers().map((u) => [u.id, u]));

const stampStatus = (p: StampProjectEntity) => (p.isPublic ? 'PUBLISHED' : 'DRAFT');

function stampRow(p: StampProjectEntity, ownerMap = owners(), withElements = true) {
  const o = ownerMap.get(p.userId);
  return {
    id: p.id,
    title: p.title,
    description: p.description || '',
    category: p.category,
    shape: p.shape,
    widthMm: p.widthMm,
    heightMm: p.heightMm,
    inkColor: p.inkColor,
    ...(withElements ? { elementsJson: p.elementsJson } : {}),
    isPublic: p.isPublic,
    isTemplate: p.isTemplate,
    isFeatured: !!p.isFeatured,
    status: stampStatus(p),
    elementCount: Array.isArray(p.elementsJson) ? p.elementsJson.length : 0,
    createdAt: p.createdAt,
    updatedAt: p.updatedAt,
    owner: o ? { id: o.id, name: o.name, avatarUrl: o.avatarUrl || '', isAdmin: isAdminRole(o.role) } : { id: p.userId, name: 'Deleted user', avatarUrl: '', isAdmin: false },
    /** when an admin turned this design into a catalog template */
    templateId: Array.from(db.customTemplates.values()).find((t) => t.sourceProjectId === p.id)?.id || null,
  };
}

export const stampStats = async (_req: AdminRequest, res: Response) => {
  const list = db.allProjects();
  const now = Date.now();
  const recent = sortBy(list, (p) => new Date(p.createdAt), 'desc').slice(0, 6);
  const cats: Record<string, number> = {};
  list.forEach((p) => (cats[p.category || 'custom'] = (cats[p.category || 'custom'] || 0) + 1));
  return res.json({
    success: true,
    stats: {
      total: list.length,
      published: list.filter((p) => p.isPublic).length,
      drafts: list.filter((p) => !p.isPublic).length,
      personalTemplates: list.filter((p) => p.isTemplate).length,
      featured: list.filter((p) => p.isFeatured).length,
      createdLast7Days: list.filter((p) => inRange(p.createdAt, new Date(now - 7 * 864e5), new Date(now))).length,
      savedTemplates: db.favourites.size,
      categories: cats,
    },
    recent: recent.map((p) => stampRow(p)),
  });
};

export const listStamps = async (req: AdminRequest, res: Response) => {
  const q = str(req.query.q, 100).toLowerCase();
  const status = str(req.query.status, 20).toLowerCase();
  const category = str(req.query.category, 40).toLowerCase();
  const shape = str(req.query.shape, 20).toUpperCase();
  const userId = str(req.query.userId, 60);
  const ownerMap = owners();
  let list = db.allProjects();
  if (userId) list = list.filter((p) => p.userId === userId);
  if (q) {
    list = list.filter((p) => p.title.toLowerCase().includes(q) || (ownerMap.get(p.userId)?.name || '').toLowerCase().includes(q));
  }
  if (status === 'published') list = list.filter((p) => p.isPublic);
  else if (status === 'draft') list = list.filter((p) => !p.isPublic);
  else if (status === 'featured') list = list.filter((p) => p.isFeatured);
  else if (status === 'template') list = list.filter((p) => p.isTemplate);
  if (category) list = list.filter((p) => (p.category || 'custom').toLowerCase() === category);
  if (shape) list = list.filter((p) => p.shape === shape);
  const sort = str(req.query.sort, 20) || 'createdAt';
  const order = req.query.order === 'asc' ? 'asc' : 'desc';
  const getters: Record<string, (p: StampProjectEntity) => any> = {
    createdAt: (p) => new Date(p.createdAt),
    updatedAt: (p) => new Date(p.updatedAt),
    title: (p) => p.title.toLowerCase(),
    owner: (p) => (ownerMap.get(p.userId)?.name || '').toLowerCase(),
  };
  list = sortBy(list, getters[sort] || getters.createdAt, order);
  const page = paginate(list, req.query, 24);
  const categories = Array.from(new Set(db.allProjects().map((p) => p.category || 'custom'))).sort();
  return res.json({ success: true, ...page, items: page.items.map((p) => stampRow(p, ownerMap)), categories });
};

export const getStamp = async (req: AdminRequest, res: Response) => {
  const p = await db.getProjectById(req.params.id);
  if (!p) return fail(res, 404, 'Stamp not found');
  const history = db.activities
    .filter((a) => a.meta?.projectId === p.id)
    .slice(-20)
    .reverse()
    .map((a) => ({ id: a.id, type: a.type, description: a.description, createdAt: a.createdAt }));
  return res.json({ success: true, stamp: stampRow(p), history });
};

export const updateStamp = async (req: AdminRequest, res: Response) => {
  const p = await db.getProjectById(req.params.id);
  if (!p) return fail(res, 404, 'Stamp not found');
  const b = req.body || {};
  const patch: Partial<StampProjectEntity> = {};
  if (b.title !== undefined) {
    const title = str(b.title, 120);
    if (!title) return fail(res, 400, 'Title cannot be empty', 'title');
    patch.title = title;
  }
  if (b.description !== undefined) patch.description = str(b.description, 500);
  if (b.category !== undefined) patch.category = str(b.category, 40).toLowerCase() || 'custom';
  if (b.isPublic !== undefined) patch.isPublic = b.isPublic === true;
  if (b.isFeatured !== undefined) patch.isFeatured = b.isFeatured === true;
  if (!Object.keys(patch).length) return fail(res, 400, 'Nothing to update');
  // keep the owner's "last edited" time: an admin curating a design isn't the owner editing it
  const updated = await db.updateProject(p.id, { ...patch, updatedAt: p.updatedAt });
  const verb =
    patch.isPublic !== undefined && Object.keys(patch).length === 1 ? (patch.isPublic ? 'published' : 'unpublished')
    : patch.isFeatured !== undefined && Object.keys(patch).length === 1 ? (patch.isFeatured ? 'featured' : 'unfeatured')
    : 'edited';
  logActivity('admin.action', `${req.admin!.name} ${verb} stamp “${updated!.title}”`, req.admin!.id, { action: 'stamp.update', projectId: p.id });
  return res.json({ success: true, stamp: stampRow(updated!) });
};

export const deleteStamp = async (req: AdminRequest, res: Response) => {
  const p = await db.getProjectById(req.params.id);
  if (!p) return fail(res, 404, 'Stamp not found');
  await db.deleteProjectAsAdmin(p.id);
  logActivity('admin.action', `${req.admin!.name} deleted stamp “${p.title}”`, req.admin!.id, { action: 'stamp.delete', projectId: p.id, ownerId: p.userId });
  return res.json({ success: true });
};

// ── Saved stamps: templates users have saved (starred) ──

export const savedStats = async (_req: AdminRequest, res: Response) => {
  const catalog = new Map(allCatalogTemplates().map((t) => [t.id, t]));
  const favs = Array.from(db.favourites.values());
  const byTemplate = new Map<string, number>();
  favs.forEach((f) => byTemplate.set(f.templateId, (byTemplate.get(f.templateId) || 0) + 1));
  const mostSaved = Array.from(byTemplate.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .map(([id, count]) => {
      const t = catalog.get(id);
      return {
        id,
        count,
        title: t?.title || 'Removed template',
        category: t?.category || '',
        shape: t?.shape || 'ROUND',
        widthMm: t?.widthMm || 40,
        heightMm: t?.heightMm || 40,
        defaultData: t?.defaultData || { inkColor: '#111827', elements: [] },
      };
    });
  const now = Date.now();
  return res.json({
    success: true,
    stats: {
      totalSaves: favs.length,
      uniqueTemplates: byTemplate.size,
      usersSaving: new Set(favs.map((f) => f.userId)).size,
      savesLast7Days: favs.filter((f) => inRange(f.createdAt, new Date(now - 7 * 864e5), new Date(now))).length,
    },
    mostSaved,
  });
};

export const listSaved = async (req: AdminRequest, res: Response) => {
  const q = str(req.query.q, 100).toLowerCase();
  const templateId = str(req.query.templateId, 120);
  const userId = str(req.query.userId, 60);
  const catalog = new Map(allCatalogTemplates().map((t) => [t.id, t]));
  const ownerMap = owners();
  const countByTemplate = new Map<string, number>();
  for (const f of db.favourites.values()) countByTemplate.set(f.templateId, (countByTemplate.get(f.templateId) || 0) + 1);

  let rows = Array.from(db.favourites.values()).map((f) => {
    const t = catalog.get(f.templateId);
    const u = ownerMap.get(f.userId);
    return {
      id: f.id,
      savedAt: f.createdAt,
      user: u ? { id: u.id, name: u.name, avatarUrl: u.avatarUrl || '' } : { id: f.userId, name: 'Deleted user', avatarUrl: '' },
      template: {
        id: f.templateId,
        title: t?.title || 'Removed template',
        category: t?.category || '',
        shape: t?.shape || 'ROUND',
        widthMm: t?.widthMm || 40,
        heightMm: t?.heightMm || 40,
        published: t ? t.published && !t.deleted : false,
        defaultData: t?.defaultData || { inkColor: '#111827', elements: [] },
      },
      totalSavesOfTemplate: countByTemplate.get(f.templateId) || 0,
    };
  });
  if (templateId) rows = rows.filter((r) => r.template.id === templateId);
  if (userId) rows = rows.filter((r) => r.user.id === userId);
  if (q) rows = rows.filter((r) => r.template.title.toLowerCase().includes(q) || r.user.name.toLowerCase().includes(q));
  const sort = str(req.query.sort, 20) || 'savedAt';
  const order = req.query.order === 'asc' ? 'asc' : 'desc';
  rows = sortBy(rows, sort === 'popularity' ? (r) => r.totalSavesOfTemplate : sort === 'title' ? (r) => r.template.title.toLowerCase() : (r) => new Date(r.savedAt), order);
  return res.json({ success: true, ...paginate(rows, req.query, 24) });
};
