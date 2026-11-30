import { db } from './db.service';
import { StampTemplateSeed } from '../data/templates';
import { CustomTemplateEntity, TemplateOverride } from './store.types';

/**
 * The template catalog = built-in templates (code) + templates added from the dashboard,
 * with the admin's edits (title, category, tags, published, featured, order) laid over them.
 * The stamp design data (defaultData) of built-in templates is never changed, so the
 * Studio keeps working with them exactly as before.
 */

export interface CatalogTemplate extends StampTemplateSeed {
  source: 'builtin' | 'custom';
  published: boolean;
  featured: boolean;
  deleted: boolean;
  sortOrder?: number;
  previewImage?: string;
  sourceProjectId?: string;
  edited: boolean;
}

function applyOverride(t: StampTemplateSeed | CustomTemplateEntity, source: 'builtin' | 'custom'): CatalogTemplate {
  const o: TemplateOverride = db.templateOverrides[t.id] || {};
  const base: any = { ...t };
  delete base.createdAt;
  delete base.updatedAt;
  delete base.createdBy;
  return {
    ...base,
    title: o.title ?? t.title,
    description: o.description ?? t.description,
    category: (o.category ?? t.category) as any,
    tags: o.tags ?? t.tags,
    isPremium: o.isPremium ?? t.isPremium,
    source,
    published: o.published !== false,
    featured: o.featured === true,
    deleted: o.deleted === true,
    sortOrder: o.sortOrder,
    edited: source === 'builtin' && Object.keys(o).some((k) => ['title', 'description', 'category', 'tags', 'isPremium'].includes(k)),
  };
}

/** every template, including unpublished and deleted ones (dashboard view) */
export function allCatalogTemplates(): CatalogTemplate[] {
  const custom = Array.from(db.customTemplates.values())
    .sort((a, b) => String(b.addedAt).localeCompare(String(a.addedAt)))
    .map((t) => applyOverride(t, 'custom'));
  const builtin = db.seedTemplates().map((t) => applyOverride(t, 'builtin'));
  const list = [...custom, ...builtin];
  // explicit sort order first (ascending), everything else keeps its natural order
  const ordered = list.filter((t) => typeof t.sortOrder === 'number').sort((a, b) => (a.sortOrder as number) - (b.sortOrder as number));
  return [...ordered, ...list.filter((t) => typeof t.sortOrder !== 'number')];
}

/** what the public site lists */
export function publicCatalogTemplates(): StampTemplateSeed[] {
  return allCatalogTemplates().filter((t) => t.published && !t.deleted);
}

/** saves (favourites) per template id */
export function savesByTemplate(): Map<string, number> {
  const m = new Map<string, number>();
  for (const f of db.favourites.values()) m.set(f.templateId, (m.get(f.templateId) || 0) + 1);
  return m;
}

/**
 * The small payload the public templates page needs. The page already bundles the built-in
 * templates, so only the differences are sent, plus the dashboard-added templates in full.
 */
export function publicCatalogPayload() {
  const hidden: string[] = [];
  const featured: string[] = [];
  const edits: Record<string, Partial<Pick<TemplateOverride, 'title' | 'description' | 'category' | 'tags' | 'isPremium'>>> = {};
  const order: Record<string, number> = {};
  for (const [id, o] of Object.entries(db.templateOverrides)) {
    if (o.published === false || o.deleted) hidden.push(id);
    if (o.featured) featured.push(id);
    if (typeof o.sortOrder === 'number') order[id] = o.sortOrder;
    const e: any = {};
    for (const k of ['title', 'description', 'category', 'tags', 'isPremium'] as const) if (o[k] !== undefined) e[k] = o[k];
    if (Object.keys(e).length) edits[id] = e;
  }
  const custom = Array.from(db.customTemplates.values())
    .filter((t) => !hidden.includes(t.id))
    .map((t) => {
      const c = applyOverride(t, 'custom');
      return {
        id: c.id,
        title: c.title,
        description: c.description,
        category: c.category,
        shape: c.shape,
        widthMm: c.widthMm,
        heightMm: c.heightMm,
        tags: c.tags,
        isPremium: c.isPremium,
        exactLayout: c.exactLayout,
        addedAt: c.addedAt,
        defaultData: c.defaultData,
      };
    });
  const categories = Array.from(db.templateCategories.values())
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map((c) => ({ id: c.id, label: c.label }));
  return { hidden, featured, edits, order, custom, categories };
}

export function setOverride(id: string, patch: Partial<TemplateOverride>) {
  const cur = db.templateOverrides[id] || {};
  const next: any = { ...cur, ...patch, updatedAt: new Date().toISOString() };
  for (const k of Object.keys(next)) if (next[k] === undefined) delete next[k];
  db.templateOverrides[id] = next;
  db.save();
}

export function templateExists(id: string): boolean {
  return db.customTemplates.has(id) || db.seedTemplates().some((t) => t.id === id);
}

// the public /templates API lists the published catalog
db.catalogResolver = publicCatalogTemplates;
