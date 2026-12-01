/**
 * Audit log: who did what in the admin dashboard — every account change, security action and
 * every super-admin look at a user's data. Insert-only (no update / delete API). Never holds a
 * password, token, code or the user's content — only what was done, to whom, why and from where.
 */
import crypto from 'crypto';
import { authPrisma } from '../auth/auth-prisma';
import { clientIp } from '../auth/login-events';
import type { AdminRequest } from '../middleware/admin.middleware';

export async function audit(
  req: AdminRequest,
  action: string,
  opts: { targetUserId?: string | null; reason?: string | null; meta?: Record<string, unknown> } = {}
): Promise<void> {
  if (!req.admin) return;
  try {
    await authPrisma.auditLog.create({
      data: {
        id: crypto.randomUUID(),
        actorId: req.admin.id,
        actorRole: req.admin.role,
        action,
        targetUserId: opts.targetUserId ?? null,
        reason: opts.reason ? opts.reason.slice(0, 500) : null,
        meta: (opts.meta as any) ?? undefined,
        ip: clientIp(req.headers, req.socket?.remoteAddress),
      },
    });
  } catch (e) {
    console.warn('[audit] could not write the audit log:', e instanceof Error ? e.message : e);
  }
}
