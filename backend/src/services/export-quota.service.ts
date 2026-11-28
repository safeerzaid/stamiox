import { db, UserEntity } from './db.service';
import { ExportPeriod } from './store.types';

/**
 * StampDraw is free; the only limit is how many times an account can export a design
 * (download SVG/PNG/PDF, print, copy the image, A4 sheet). The allowance and how it renews
 * are set in the admin dashboard; an admin can also reset or raise it for one account.
 */

export interface ExportQuota {
  limit: number;
  used: number;
  remaining: number;
  period: ExportPeriod;
  /** when the allowance renews (null for a one-time allowance) */
  resetsAt: string | null;
  /** true when this account has an admin-set allowance */
  custom: boolean;
}

function periodStart(period: ExportPeriod, now = new Date()): Date | null {
  if (period === 'day') return new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if (period === 'month') return new Date(now.getFullYear(), now.getMonth(), 1);
  return null;
}

function nextReset(period: ExportPeriod, now = new Date()): Date | null {
  if (period === 'day') return new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  if (period === 'month') return new Date(now.getFullYear(), now.getMonth() + 1, 1);
  return null;
}

export function exportLimitFor(user: UserEntity): number {
  return typeof user.exportLimitOverride === 'number' ? user.exportLimitOverride : db.settings.platform.exportLimit;
}

/** exports that count against the user's current allowance */
export function countedExports(user: UserEntity) {
  const period = db.settings.platform.exportPeriod;
  const from = periodStart(period);
  const reset = user.exportResetAt ? new Date(user.exportResetAt) : null;
  const since = from && reset ? (from > reset ? from : reset) : from || reset;
  return db.exports.filter((e) => e.userId === user.id && (!since || new Date(e.createdAt) >= since));
}

export function quotaFor(user: UserEntity): ExportQuota {
  const limit = exportLimitFor(user);
  const used = countedExports(user).length;
  const period = db.settings.platform.exportPeriod;
  const reset = nextReset(period);
  return {
    limit,
    used,
    remaining: Math.max(0, limit - used),
    period,
    resetsAt: reset ? reset.toISOString() : null,
    custom: typeof user.exportLimitOverride === 'number',
  };
}

/** every export ever made by this user (for the dashboard) */
export const totalExports = (userId: string) => db.exports.filter((e) => e.userId === userId).length;
