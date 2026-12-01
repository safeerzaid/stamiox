/**
 * AI design help: who used it, when, whether it worked — and the per-account daily limit.
 * The words the user typed are NOT stored (only kind, status and timing).
 */
import crypto from 'crypto';
import { authPrisma } from '../auth/auth-prisma';
import { db } from './db.service';

export const DEFAULT_AI_DAILY_LIMIT = 20;

/** requests per day for this account: its own override, else the platform setting */
export async function aiLimitFor(userId: string): Promise<number> {
  const u = await db.findUserById(userId);
  const own = u?.aiDailyLimit;
  if (typeof own === 'number' && own >= 0) return own;
  const platform = (db.settings.platform as any).aiDailyLimit;
  return typeof platform === 'number' && platform >= 0 ? platform : DEFAULT_AI_DAILY_LIMIT;
}

/** requests counted against the limit in the last 24 hours (refused ones do not count) */
export async function aiUsedToday(userId: string): Promise<number> {
  return authPrisma.aiUsage.count({ where: { userId, status: { not: 'limited' }, createdAt: { gte: new Date(Date.now() - 24 * 60 * 60 * 1000) } } });
}

export async function recordAiUsage(e: { userId: string; kind: 'generate' | 'refine'; status: 'ok' | 'error' | 'limited'; ms?: number; model?: string | null }): Promise<void> {
  try {
    await authPrisma.aiUsage.create({ data: { id: crypto.randomUUID(), userId: e.userId, kind: e.kind, status: e.status, ms: e.ms ?? null, model: e.model ?? null } });
  } catch (err) {
    console.warn('[ai] could not record AI usage:', err instanceof Error ? err.message : err);
  }
}
