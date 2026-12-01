import { Response } from 'express';
import { db } from '../services/db.service';
import { AuthRequest } from '../middleware/auth.middleware';
import { quotaFor } from '../services/export-quota.service';
import { logActivity, newId } from '../services/activity.service';

const FORMATS = new Set(['svg', 'png', 'pdf', 'print', 'copy', 'a4-svg', 'a4-pdf', 'a4-print']);

/** GET /exports/quota — how many exports the signed-in user has left */
export const getExportQuota = async (req: AuthRequest, res: Response) => {
  const user = await db.findUserById(req.user!.id);
  if (!user) return res.status(404).json({ success: false, message: 'Account not found' });
  return res.json({ success: true, quota: quotaFor(user) });
};

/**
 * POST /exports/consume — called right before a design is exported. Records the export and
 * returns the new allowance, or 403 when the allowance is used up.
 */
export const consumeExport = async (req: AuthRequest, res: Response) => {
  const user = await db.findUserById(req.user!.id);
  if (!user) return res.status(404).json({ success: false, message: 'Account not found' });
  const format = String(req.body?.format || '').toLowerCase();
  if (!FORMATS.has(format)) return res.status(400).json({ success: false, message: 'Unknown export format' });
  const title = typeof req.body?.title === 'string' ? req.body.title.trim().slice(0, 120) : undefined;

  const quota = quotaFor(user);
  if (quota.remaining <= 0) {
    return res.status(403).json({ success: false, code: 'EXPORT_LIMIT', message: 'You have used all your exports', quota });
  }
  // the saved design it came from and whether it was one stamp or an A4 sheet (for the dashboards)
  const designId = typeof req.body?.designId === 'string' && /^[A-Za-z0-9_-]{1,64}$/.test(req.body.designId) ? req.body.designId : undefined;
  const kind = req.body?.kind === 'a4' ? 'a4' : req.body?.kind === 'single' ? 'single' : undefined;
  const entry = { id: newId('exp'), userId: user.id, format, title, designId, kind, createdAt: new Date() } as const;
  await db.addExport({ ...entry });
  logActivity('stamp.exported', `Exported ${title ? `“${title}”` : 'a design'} as ${format.toUpperCase()}`, user.id, { format, exportId: entry.id });
  return res.json({ success: true, exportId: entry.id, quota: quotaFor(user) });
};

/**
 * DELETE /exports/:id — give the export back when the file could not be made
 * (only the user's own export, within a few minutes).
 */
export const refundExport = async (req: AuthRequest, res: Response) => {
  const i = db.exports.findIndex((e) => e.id === req.params.id && e.userId === req.user!.id);
  if (i >= 0 && Date.now() - new Date(db.exports[i].createdAt).getTime() < 5 * 60 * 1000) {
    await db.removeExport(db.exports[i].id);
  }
  const user = await db.findUserById(req.user!.id);
  return res.json({ success: true, quota: user ? quotaFor(user) : null });
};
