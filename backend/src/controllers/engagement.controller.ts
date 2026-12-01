import { Request, Response } from 'express';
import { db } from '../services/db.service';
import { AuthRequest } from '../middleware/auth.middleware';
import { logActivity, newId } from '../services/activity.service';
import { publicCatalogPayload, templateExists } from '../services/catalog.service';

/**
 * Saved (starred) templates, template usage and the catalog feed for the public site.
 * Favourites used to live only in the browser; signed-in users now also keep them on their
 * account, which is what the admin dashboard's "Saved Stamps" reads.
 */

const MAX_FAVOURITES = 500;
const validId = (id: unknown) => typeof id === 'string' && /^[a-zA-Z0-9_.-]{1,120}$/.test(id);

const userFavourites = (userId: string) =>
  Array.from(db.favourites.values())
    .filter((f) => f.userId === userId)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

export const getFavourites = async (req: AuthRequest, res: Response) => {
  const ids = userFavourites(req.user!.id).map((f) => f.templateId);
  return res.json({ success: true, templateIds: ids });
};

function addFavourite(userId: string, templateId: string, quiet = false) {
  if (userFavourites(userId).some((f) => f.templateId === templateId)) return false;
  const f = { id: newId('fav'), userId, templateId, createdAt: new Date() };
  void db.addFavourite(f);
  if (!quiet) {
    const t = db.seedTemplates().find((x) => x.id === templateId) || db.customTemplates.get(templateId);
    logActivity('stamp.saved', `Saved template “${t?.title || templateId}”`, userId, { templateId });
  }
  return true;
}

export const saveFavourite = async (req: AuthRequest, res: Response) => {
  const { templateId } = req.params;
  if (!validId(templateId) || !templateExists(templateId)) return res.status(404).json({ success: false, message: 'Template not found' });
  if (userFavourites(req.user!.id).length >= MAX_FAVOURITES) return res.status(400).json({ success: false, message: 'Favourites limit reached' });
  addFavourite(req.user!.id, templateId);
  db.save();
  return res.json({ success: true });
};

export const removeFavourite = async (req: AuthRequest, res: Response) => {
  const { templateId } = req.params;
  const f = userFavourites(req.user!.id).find((x) => x.templateId === templateId);
  if (f) {
    await db.removeFavourite(f.id);
    logActivity('stamp.unsaved', `Removed template “${templateId}” from saved`, req.user!.id, { templateId });
    db.save();
  }
  return res.json({ success: true });
};

/** merge favourites kept in this browser before sign-in into the account */
export const syncFavourites = async (req: AuthRequest, res: Response) => {
  const ids: unknown[] = Array.isArray(req.body?.templateIds) ? req.body.templateIds.slice(0, MAX_FAVOURITES) : [];
  let added = 0;
  for (const id of ids) {
    if (validId(id) && templateExists(id as string) && userFavourites(req.user!.id).length < MAX_FAVOURITES) {
      if (addFavourite(req.user!.id, id as string, true)) added++;
    }
  }
  if (added) {
    logActivity('stamp.saved', `Synced ${added} saved template(s) from this browser`, req.user!.id, { synced: added });
    db.save();
  }
  return res.json({ success: true, templateIds: userFavourites(req.user!.id).map((f) => f.templateId) });
};

/** a template was opened in the Studio or the quick customizer */
const recentUses = new Map<string, number>();
export const recordTemplateUse = async (req: AuthRequest, res: Response) => {
  const { id } = req.params;
  const action = req.body?.action === 'customize' ? 'customize' : 'open';
  if (!validId(id) || !templateExists(id)) return res.status(204).end();
  // ignore rapid repeats from the same visitor
  const key = `${req.user?.id || req.ip}|${id}|${action}`;
  if (Date.now() - (recentUses.get(key) || 0) < 60_000) return res.status(204).end();
  recentUses.set(key, Date.now());
  if (recentUses.size > 50_000) recentUses.clear();

  const u = db.templateUsage[id] || { opens: 0, customizes: 0 };
  if (action === 'customize') u.customizes++;
  else u.opens++;
  u.lastUsedAt = new Date().toISOString();
  db.templateUsage[id] = u;
  const t = db.seedTemplates().find((x) => x.id === id) || db.customTemplates.get(id);
  logActivity('template.used', `${action === 'customize' ? 'Customized' : 'Opened'} template “${t?.title || id}”${req.user ? '' : ' (guest)'}`, req.user?.id, {
    templateId: id,
    action,
  });
  return res.status(204).end();
};

export const getCatalog = async (_req: Request, res: Response) => {
  res.setHeader('Cache-Control', 'public, max-age=30');
  return res.json({ success: true, ...publicCatalogPayload() });
};
