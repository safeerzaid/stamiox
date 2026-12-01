/**
 * Designs, favourites, exports and the activity feed in PostgreSQL.
 *
 * Switched on by the migration (scripts/migrate-content.ts), which copies them from db.json and
 * then sets AppMeta "content_migrated_at". From then on PostgreSQL is the stored copy: the app
 * still keeps them in memory for fast reads, and every change is written here at once.
 * db.json keeps its pre-migration copy untouched (nothing is lost; switching back is possible).
 */
import { authPrisma } from '../auth/auth-prisma';
import type { StampProjectEntity } from './db.service';
import type { FavouriteEntity, ExportEntity, ActivityEntity } from './store.types';

export const CONTENT_MIGRATED_KEY = 'content_migrated_at';

export async function isContentMigrated(): Promise<boolean> {
  const row = await authPrisma.appMeta.findUnique({ where: { key: CONTENT_MIGRATED_KEY } });
  return !!row;
}

/** bytes a design takes (its parts + preview), for the storage column in the dashboards */
export const designSize = (p: { elementsJson?: unknown; thumbnailSvg?: string | null }) =>
  Buffer.byteLength(JSON.stringify(p.elementsJson ?? []), 'utf8') + (p.thumbnailSvg ? Buffer.byteLength(p.thumbnailSvg, 'utf8') : 0);

const designData = (p: StampProjectEntity) => ({
  userId: p.userId,
  title: p.title,
  description: p.description ?? null,
  category: p.category || 'custom',
  shape: p.shape,
  widthMm: Number(p.widthMm),
  heightMm: Number(p.heightMm),
  inkColor: p.inkColor,
  elements: (p.elementsJson ?? []) as any,
  thumbnailSvg: p.thumbnailSvg ?? null,
  isTemplate: !!p.isTemplate,
  isPublic: !!p.isPublic,
  isFeatured: !!p.isFeatured,
  sizeBytes: designSize(p),
  createdAt: new Date(p.createdAt),
  updatedAt: new Date(p.updatedAt),
});

export async function upsertDesign(p: StampProjectEntity): Promise<void> {
  const data = designData(p);
  await authPrisma.design.upsert({ where: { id: p.id }, create: { id: p.id, ...data }, update: data });
}
export async function deleteDesign(id: string): Promise<void> {
  await authPrisma.design.deleteMany({ where: { id } });
}

export async function insertFavourite(f: FavouriteEntity): Promise<void> {
  await authPrisma.favourite.upsert({
    where: { id: f.id },
    create: { id: f.id, userId: f.userId, templateId: f.templateId, createdAt: new Date(f.createdAt) },
    update: {},
  });
}
export async function deleteFavourite(id: string): Promise<void> {
  await authPrisma.favourite.deleteMany({ where: { id } });
}

export async function insertExport(e: ExportEntity): Promise<void> {
  await authPrisma.exportRecord.upsert({
    where: { id: e.id },
    create: { id: e.id, userId: e.userId, format: e.format, title: e.title ?? null, designId: e.designId ?? null, kind: e.kind ?? null, createdAt: new Date(e.createdAt) },
    update: {},
  });
}
export async function deleteExport(id: string): Promise<void> {
  await authPrisma.exportRecord.deleteMany({ where: { id } });
}

export async function insertActivity(a: ActivityEntity): Promise<void> {
  await authPrisma.activity.upsert({
    where: { id: a.id },
    create: { id: a.id, type: a.type, userId: a.userId ?? null, description: a.description, meta: (a.meta as any) ?? undefined, createdAt: new Date(a.createdAt) },
    update: {},
  });
}

/** everything that belongs to an account (its designs, favourites and export records) */
export async function deleteUserContent(userId: string): Promise<void> {
  await authPrisma.$transaction([
    authPrisma.design.deleteMany({ where: { userId } }),
    authPrisma.favourite.deleteMany({ where: { userId } }),
    authPrisma.exportRecord.deleteMany({ where: { userId } }),
  ]);
}

/** all stored rows, as the in-memory types */
export async function loadContent(activityLimit: number): Promise<{
  projects: StampProjectEntity[];
  favourites: FavouriteEntity[];
  exports: ExportEntity[];
  activities: ActivityEntity[];
}> {
  const [designs, favourites, exports, activities] = await Promise.all([
    authPrisma.design.findMany(),
    authPrisma.favourite.findMany(),
    authPrisma.exportRecord.findMany({ orderBy: { createdAt: 'asc' } }),
    authPrisma.activity.findMany({ orderBy: { createdAt: 'desc' }, take: activityLimit }),
  ]);
  return {
    projects: designs.map((d) => ({
      id: d.id,
      userId: d.userId,
      title: d.title,
      description: d.description ?? undefined,
      category: d.category,
      shape: d.shape as StampProjectEntity['shape'],
      widthMm: d.widthMm,
      heightMm: d.heightMm,
      inkColor: d.inkColor,
      elementsJson: d.elements,
      thumbnailSvg: d.thumbnailSvg ?? undefined,
      isTemplate: d.isTemplate,
      isPublic: d.isPublic,
      isFeatured: d.isFeatured || undefined,
      createdAt: d.createdAt,
      updatedAt: d.updatedAt,
    })),
    favourites: favourites.map((f) => ({ id: f.id, userId: f.userId, templateId: f.templateId, createdAt: f.createdAt })),
    exports: exports.map((e) => ({ id: e.id, userId: e.userId, format: e.format, title: e.title ?? undefined, designId: e.designId ?? undefined, kind: (e.kind as ExportEntity['kind']) ?? undefined, createdAt: e.createdAt })),
    activities: activities
      .reverse()
      .map((a) => ({ id: a.id, type: a.type as ActivityEntity['type'], userId: a.userId ?? undefined, description: a.description, meta: (a.meta as Record<string, any>) ?? undefined, createdAt: a.createdAt })),
  };
}
