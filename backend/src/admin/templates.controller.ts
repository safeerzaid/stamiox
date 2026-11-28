import { Response } from 'express';
import { db } from '../services/db.service';
import { AdminRequest } from '../middleware/admin.middleware';
import { fail, paginate, safeUrl, slugify, sortBy, str } from './util';
import { CatalogTemplate, allCatalogTemplates, savesByTemplate, setOverride } from '../services/catalog.service';
import { logActivity, newId } from '../services/activity.service';
import { CustomTemplateEntity } from '../services/store.types';

const KNOWN_TYPES = new Set(['arc-text', 'text', 'ring', 'serrated-ring', 'rect', 'oval', 'line', 'clipart', 'image', 'qrcode']);
const SHAPES = ['ROUND', 'RECTANGULAR', 'OVAL', 'SQUARE'] as const;
const TEMPLATE_INK = '#111827';

const cleanTags = (v: unknown): string[] =>
  Array.isArray(v)
    ? Array.from(new Set(v.map((t) => str(t, 40).toLowerCase()).filter(Boolean))).slice(0, 30)
    : typeof v === 'string'
      ? cleanTags(v.split(','))
      : [];

function row(t: CatalogTemplate, saves: Map<string, number>, withData = true) {
  const u = db.templateUsage[t.id];
  return {
    id: t.id,
    title: t.title,
    description: t.description,
    category: t.category,
    shape: t.shape,
    widthMm: t.widthMm,
    heightMm: t.heightMm,
    tags: t.tags,
    isPremium: t.isPremium,
    addedAt: t.addedAt || null,
    source: t.source,
    published: t.published,
    featured: t.featured,
    deleted: t.deleted,
    edited: t.edited,
    sortOrder: t.sortOrder ?? null,
    previewImage: t.previewImage || '',
    sourceProjectId: t.sourceProjectId || null,
    ...(withData ? { defaultData: t.defaultData } : {}),
    opens: u?.opens || 0,
    customizes: u?.customizes || 0,
    uses: (u?.opens || 0) + (u?.customizes || 0),
    lastUsedAt: u?.lastUsedAt || null,
    saves: saves.get(t.id) || 0,
  };
}

export const listTemplates = async (req: AdminRequest, res: Response) => {
  const q = str(req.query.q, 100).toLowerCase();
  const category = str(req.query.category, 40).toLowerCase();
  const shape = str(req.query.shape, 20).toUpperCase();
  const status = str(req.query.status, 20).toLowerCase();
  const tag = str(req.query.tag, 40).toLowerCase();
  const saves = savesByTemplate();
  let list = allCatalogTemplates();
  list = status === 'deleted' ? list.filter((t) => t.deleted) : list.filter((t) => !t.deleted);
  if (status === 'published') list = list.filter((t) => t.published);
  else if (status === 'unpublished') list = list.filter((t) => !t.published);
  else if (status === 'featured') list = list.filter((t) => t.featured);
  else if (status === 'custom') list = list.filter((t) => t.source === 'custom');
  else if (status === 'premium') list = list.filter((t) => t.isPremium);
  if (category) list = list.filter((t) => t.category.toLowerCase() === category);
  if (shape) list = list.filter((t) => t.shape === shape);
  if (tag) list = list.filter((t) => t.tags.some((x) => x.toLowerCase() === tag));
  if (q) list = list.filter((t) => t.title.toLowerCase().includes(q) || t.id.toLowerCase().includes(q) || t.tags.some((x) => x.toLowerCase().includes(q)));

  let rows = list.map((t) => row(t, saves));
  const sort = str(req.query.sort, 20) || 'order';
  const order = req.query.order === 'asc' ? 'asc' : 'desc';
  if (sort !== 'order') {
    const getters: Record<string, (r: ReturnType<typeof row>) => any> = {
      uses: (r) => r.uses,
      saves: (r) => r.saves,
      title: (r) => r.title.toLowerCase(),
      newest: (r) => r.addedAt || '',
    };
    rows = sortBy(rows, getters[sort] || getters.uses, order);
  }
  const all = allCatalogTemplates();
  return res.json({
    success: true,
    ...paginate(rows, req.query, 24),
    summary: {
      total: all.filter((t) => !t.deleted).length,
      published: all.filter((t) => t.published && !t.deleted).length,
      unpublished: all.filter((t) => !t.published && !t.deleted).length,
      featured: all.filter((t) => t.featured && !t.deleted).length,
      custom: all.filter((t) => t.source === 'custom' && !t.deleted).length,
      deleted: all.filter((t) => t.deleted).length,
      totalUses: Object.values(db.templateUsage).reduce((s, u) => s + u.opens + u.customizes, 0),
      totalSaves: db.favourites.size,
    },
  });
};

export const getTemplate = async (req: AdminRequest, res: Response) => {
  const t = allCatalogTemplates().find((x) => x.id === req.params.id);
  if (!t) return fail(res, 404, 'Template not found');
  return res.json({ success: true, template: row(t, savesByTemplate()) });
};

export const updateTemplate = async (req: AdminRequest, res: Response) => {
  const t = allCatalogTemplates().find((x) => x.id === req.params.id);
  if (!t) return fail(res, 404, 'Template not found');
  const b = req.body || {};
  const patch: any = {};
  if (b.title !== undefined) {
    const title = str(b.title, 120);
    if (!title) return fail(res, 400, 'Title cannot be empty', 'title');
    patch.title = title;
  }
  if (b.description !== undefined) patch.description = str(b.description, 600);
  if (b.category !== undefined) {
    const cat = str(b.category, 40).toLowerCase();
    if (!db.templateCategories.has(cat)) return fail(res, 400, 'Choose an existing category', 'category');
    patch.category = cat;
  }
  if (b.tags !== undefined) patch.tags = cleanTags(b.tags);
  if (b.isPremium !== undefined) patch.isPremium = b.isPremium === true;
  if (b.published !== undefined) patch.published = b.published === true;
  if (b.featured !== undefined) patch.featured = b.featured === true;
  if (b.sortOrder !== undefined) {
    if (b.sortOrder === null || b.sortOrder === '') patch.sortOrder = undefined;
    else {
      const n = Number(b.sortOrder);
      if (!Number.isFinite(n)) return fail(res, 400, 'Sort order must be a number', 'sortOrder');
      patch.sortOrder = Math.round(n);
    }
  }
  if (b.deleted === false) patch.deleted = undefined; // restore

  const custom = db.customTemplates.get(t.id);
  if (custom) {
    // dashboard templates are edited directly; visibility flags still live in the override
    for (const k of ['title', 'description', 'category', 'tags', 'isPremium'] as const) {
      if (patch[k] !== undefined) (custom as any)[k] = patch[k];
      delete patch[k];
    }
    if (b.previewImage !== undefined) custom.previewImage = safeUrl(b.previewImage) || undefined;
    custom.updatedAt = new Date();
    db.customTemplates.set(custom.id, custom);
  }
  setOverride(t.id, patch);

  const keys = Object.keys(b);
  const verb =
    keys.length === 1 && keys[0] === 'published' ? (b.published ? 'published' : 'unpublished')
    : keys.length === 1 && keys[0] === 'featured' ? (b.featured ? 'featured' : 'unfeatured')
    : b.deleted === false ? 'restored'
    : 'edited';
  logActivity('admin.action', `${req.admin!.name} ${verb} template “${patch.title || t.title}”`, req.admin!.id, { action: 'template.update', templateId: t.id });
  const fresh = allCatalogTemplates().find((x) => x.id === t.id)!;
  return res.json({ success: true, template: row(fresh, savesByTemplate()) });
};

export const deleteTemplate = async (req: AdminRequest, res: Response) => {
  const t = allCatalogTemplates().find((x) => x.id === req.params.id);
  if (!t) return fail(res, 404, 'Template not found');
  if (t.source === 'custom' && req.query.permanent === 'true') {
    db.customTemplates.delete(t.id);
    delete db.templateOverrides[t.id];
    db.save();
    logActivity('admin.action', `${req.admin!.name} permanently deleted template “${t.title}”`, req.admin!.id, { action: 'template.delete', templateId: t.id });
    return res.json({ success: true, permanent: true });
  }
  // built-in templates live in code — they are removed from the catalog and can be restored
  setOverride(t.id, { deleted: true, featured: undefined });
  logActivity('admin.action', `${req.admin!.name} deleted template “${t.title}”`, req.admin!.id, { action: 'template.delete', templateId: t.id });
  return res.json({ success: true, permanent: false });
};

/**
 * Add a template from (a) a user's saved stamp design, or (b) a Studio template file
 * (the .stampdraw.json the Studio's "Download template" produces).
 */
export const createTemplate = async (req: AdminRequest, res: Response) => {
  const b = req.body || {};
  let base: { shape: string; widthMm: number; heightMm: number; elements: any[]; fields?: Record<string, string>; title?: string; description?: string; tags?: string[] };
  let sourceProjectId: string | undefined;

  if (b.projectId) {
    const p = await db.getProjectById(str(b.projectId, 80));
    if (!p) return fail(res, 404, 'That stamp design no longer exists');
    if (!Array.isArray(p.elementsJson) || !p.elementsJson.length) return fail(res, 400, 'That stamp design is empty');
    base = { shape: p.shape, widthMm: p.widthMm, heightMm: p.heightMm, elements: p.elementsJson, title: p.title, description: p.description };
    sourceProjectId = p.id;
  } else if (b.templateFile && typeof b.templateFile === 'object') {
    const raw = b.templateFile;
    const elements = raw.defaultData?.elements ?? raw.elements ?? raw.design?.elements;
    if (!Array.isArray(elements)) return fail(res, 400, 'No stamp design found in this file');
    base = {
      shape: String(raw.shape ?? raw.design?.shape ?? ''),
      widthMm: Number(raw.widthMm ?? raw.design?.widthMm),
      heightMm: Number(raw.heightMm ?? raw.design?.heightMm),
      elements,
      fields: raw.defaultData?.fields,
      title: raw.title,
      description: raw.description,
      tags: raw.tags,
    };
  } else {
    return fail(res, 400, 'Choose a saved stamp design or upload a Studio template file');
  }

  const elements = base.elements
    .filter((e: any) => e && typeof e === 'object' && KNOWN_TYPES.has(e.type))
    .map((e: any, i: number) => ({ ...e, id: typeof e.id === 'string' && e.id ? e.id.slice(0, 60) : `el-${i}` }));
  if (!elements.length) return fail(res, 400, 'The design has no elements the Studio understands');
  const widthMm = Number(base.widthMm) > 0 && Number(base.widthMm) <= 300 ? Number(base.widthMm) : 40;
  const heightMm = Number(base.heightMm) > 0 && Number(base.heightMm) <= 300 ? Number(base.heightMm) : widthMm;
  const shapeUp = String(base.shape || '').toUpperCase();
  const shape = (SHAPES as readonly string[]).includes(shapeUp) ? (shapeUp as CustomTemplateEntity['shape']) : widthMm === heightMm ? 'ROUND' : 'RECTANGULAR';

  const title = str(b.title, 120) || str(base.title, 120);
  if (!title) return fail(res, 400, 'Give the template a title', 'title');
  const category = str(b.category, 40).toLowerCase();
  if (!db.templateCategories.has(category)) return fail(res, 400, 'Choose a category', 'category');

  const now = new Date();
  const id = `template-custom-${slugify(title).slice(0, 40) || 'stamp'}-${newId('t').slice(2, 8)}`;
  const tpl: CustomTemplateEntity = {
    id,
    title,
    description: str(b.description, 600) || str(base.description, 600) || title,
    category,
    shape,
    widthMm,
    heightMm,
    tags: cleanTags(b.tags ?? base.tags ?? []),
    isPremium: b.isPremium === true,
    addedAt: now.toISOString(),
    previewImage: safeUrl(b.previewImage) || undefined,
    sourceProjectId,
    defaultData: { inkColor: TEMPLATE_INK, fields: base.fields && typeof base.fields === 'object' ? base.fields : {}, elements },
    createdBy: req.admin!.id,
    createdAt: now,
    updatedAt: now,
  };
  db.customTemplates.set(id, tpl);
  setOverride(id, { published: b.published !== false, featured: b.featured === true || undefined });
  logActivity('admin.action', `${req.admin!.name} added template “${title}”`, req.admin!.id, { action: 'template.create', templateId: id, projectId: sourceProjectId });
  const fresh = allCatalogTemplates().find((x) => x.id === id)!;
  return res.status(201).json({ success: true, template: row(fresh, savesByTemplate()) });
};

// ── categories ──

const catUsage = () => {
  const m = new Map<string, number>();
  allCatalogTemplates()
    .filter((t) => !t.deleted)
    .forEach((t) => m.set(t.category, (m.get(t.category) || 0) + 1));
  return m;
};

export const listTemplateCategories = async (_req: AdminRequest, res: Response) => {
  const usage = catUsage();
  const cats = Array.from(db.templateCategories.values())
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map((c) => ({ ...c, templates: usage.get(c.id) || 0 }));
  return res.json({ success: true, categories: cats });
};

export const createTemplateCategory = async (req: AdminRequest, res: Response) => {
  const label = str(req.body?.label, 60);
  if (!label) return fail(res, 400, 'Enter a category name', 'label');
  const id = slugify(str(req.body?.id, 40) || label).replace(/-/g, '_').slice(0, 40);
  if (!id) return fail(res, 400, 'Enter a category name', 'label');
  if (db.templateCategories.has(id)) return fail(res, 409, 'A category with this name already exists', 'label');
  const sortOrder = Math.max(-1, ...Array.from(db.templateCategories.values()).map((c) => c.sortOrder)) + 1;
  const cat = { id, label, description: str(req.body?.description, 200), sortOrder, createdAt: new Date() };
  db.templateCategories.set(id, cat);
  db.save();
  logActivity('admin.action', `${req.admin!.name} added template category “${label}”`, req.admin!.id, { action: 'template.category' });
  return res.status(201).json({ success: true, category: { ...cat, templates: 0 } });
};

export const updateTemplateCategory = async (req: AdminRequest, res: Response) => {
  const cat = db.templateCategories.get(req.params.id);
  if (!cat) return fail(res, 404, 'Category not found');
  if (req.body?.label !== undefined) {
    const label = str(req.body.label, 60);
    if (!label) return fail(res, 400, 'Enter a category name', 'label');
    cat.label = label;
  }
  if (req.body?.description !== undefined) cat.description = str(req.body.description, 200);
  if (req.body?.sortOrder !== undefined && Number.isFinite(Number(req.body.sortOrder))) cat.sortOrder = Math.round(Number(req.body.sortOrder));
  db.templateCategories.set(cat.id, cat);
  db.save();
  return res.json({ success: true, category: { ...cat, templates: catUsage().get(cat.id) || 0 } });
};

export const deleteTemplateCategory = async (req: AdminRequest, res: Response) => {
  const cat = db.templateCategories.get(req.params.id);
  if (!cat) return fail(res, 404, 'Category not found');
  const used = catUsage().get(cat.id) || 0;
  if (used > 0) return fail(res, 409, `${used} template(s) still use this category — move them to another category first`);
  db.templateCategories.delete(cat.id);
  db.save();
  logActivity('admin.action', `${req.admin!.name} deleted template category “${cat.label}”`, req.admin!.id, { action: 'template.category' });
  return res.json({ success: true });
};

// ── tags ──

export const listTemplateTags = async (_req: AdminRequest, res: Response) => {
  const m = new Map<string, number>();
  allCatalogTemplates()
    .filter((t) => !t.deleted)
    .forEach((t) => t.tags.forEach((tag) => m.set(tag.toLowerCase(), (m.get(tag.toLowerCase()) || 0) + 1)));
  const tags = Array.from(m.entries())
    .map(([tag, count]) => ({ tag, count }))
    .sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag));
  return res.json({ success: true, tags });
};

/** rename (to = new name) or remove (to = '') a tag on every template that has it */
export const renameTemplateTag = async (req: AdminRequest, res: Response) => {
  const from = str(req.body?.from, 40).toLowerCase();
  const to = str(req.body?.to, 40).toLowerCase();
  if (!from) return fail(res, 400, 'Choose a tag');
  let changed = 0;
  for (const t of allCatalogTemplates()) {
    if (!t.tags.some((x) => x.toLowerCase() === from)) continue;
    const next = Array.from(new Set(t.tags.map((x) => (x.toLowerCase() === from ? to : x)).filter(Boolean)));
    const custom = db.customTemplates.get(t.id);
    if (custom) custom.tags = next;
    else setOverride(t.id, { tags: next });
    changed++;
  }
  db.save();
  logActivity('admin.action', `${req.admin!.name} ${to ? `renamed tag “${from}” to “${to}”` : `removed tag “${from}”`} on ${changed} template(s)`, req.admin!.id, {
    action: 'template.tag',
  });
  return res.json({ success: true, changed });
};
