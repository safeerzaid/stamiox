/**
 * Usage limits (downloads and AI requests) and the system status page — super admin only.
 * The status page shows only yes / no and numbers: never keys, passwords or connection strings.
 */
import { Response } from 'express';
import os from 'os';
import path from 'path';
import { db } from '../services/db.service';
import { AdminRequest } from '../middleware/admin.middleware';
import { authPrisma } from '../auth/auth-prisma';
import { audit } from '../services/audit';
import { maintenanceStatus } from '../services/maintenance';
import { DEFAULT_AI_DAILY_LIMIT } from '../services/ai-usage';
import { isAdminRole } from './permissions';
import { fail } from './util';

const PERIODS = ['total', 'day', 'month'];

export const getLimits = async (_req: AdminRequest, res: Response) => {
  const p: any = db.settings.platform;
  const users = db.allUsers().filter((u) => !isAdminRole(u.role));
  return res.json({
    success: true,
    limits: { exportLimit: p.exportLimit, exportPeriod: p.exportPeriod, aiDailyLimit: typeof p.aiDailyLimit === 'number' ? p.aiDailyLimit : DEFAULT_AI_DAILY_LIMIT },
    overrides: {
      ai: users.filter((u) => typeof u.aiDailyLimit === 'number').map((u) => ({ id: u.id, name: u.name, aiDailyLimit: u.aiDailyLimit })),
      exports: users.filter((u: any) => typeof u.exportLimit === 'number').map((u: any) => ({ id: u.id, name: u.name, exportLimit: u.exportLimit })),
    },
  });
};

export const updateLimits = async (req: AdminRequest, res: Response) => {
  const p: any = db.settings.platform;
  const exportLimit = Number(req.body?.exportLimit);
  const aiDailyLimit = Number(req.body?.aiDailyLimit);
  const exportPeriod = String(req.body?.exportPeriod || p.exportPeriod);
  if (!Number.isInteger(exportLimit) || exportLimit < 0 || exportLimit > 100000) return fail(res, 400, 'Downloads: a whole number from 0 to 100000', 'exportLimit');
  if (!Number.isInteger(aiDailyLimit) || aiDailyLimit < 0 || aiDailyLimit > 10000) return fail(res, 400, 'AI requests: a whole number from 0 to 10000', 'aiDailyLimit');
  if (!PERIODS.includes(exportPeriod)) return fail(res, 400, 'Choose how downloads renew', 'exportPeriod');
  const before = { exportLimit: p.exportLimit, exportPeriod: p.exportPeriod, aiDailyLimit: p.aiDailyLimit };
  db.settings.platform = { ...p, exportLimit, exportPeriod, aiDailyLimit };
  db.save();
  await audit(req, 'limits.update', { meta: { before, after: { exportLimit, exportPeriod, aiDailyLimit } } });
  return res.json({ success: true });
};

/** an account's own AI limit (null = the platform default) */
export const setUserAiLimit = async (req: AdminRequest, res: Response) => {
  const u = await db.findUserById(req.params.id);
  if (!u || isAdminRole(u.role)) return fail(res, 404, 'User not found');
  const raw = req.body?.aiDailyLimit;
  const value = raw === null || raw === '' ? null : Number(raw);
  if (value !== null && (!Number.isInteger(value) || value < 0 || value > 10000)) return fail(res, 400, 'A whole number from 0 to 10000, or empty for the default', 'aiDailyLimit');
  await db.updateUser(u.id, { aiDailyLimit: value });
  await audit(req, 'limits.update', { targetUserId: u.id, meta: { aiDailyLimit: value } });
  return res.json({ success: true, aiDailyLimit: value });
};

export const systemStatus = async (_req: AdminRequest, res: Response) => {
  let database: { ok: boolean; ms: number | null } = { ok: false, ms: null };
  const t = Date.now();
  try {
    await authPrisma.$queryRawUnsafe('SELECT 1');
    database = { ok: true, ms: Date.now() - t };
  } catch {
    database = { ok: false, ms: null };
  }
  const since90 = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000);
  const [authUsers, sessions, loginEvents, auditEntries, aiToday] = await Promise.all([
    authPrisma.user.count().catch(() => null),
    authPrisma.session.count({ where: { expiresAt: { gt: new Date() } } }).catch(() => null),
    authPrisma.loginEvent.count({ where: { createdAt: { gte: since90 } } }).catch(() => null),
    authPrisma.auditLog.count().catch(() => null),
    authPrisma.aiUsage.count({ where: { createdAt: { gte: new Date(Date.now() - 24 * 60 * 60 * 1000) } } }).catch(() => null),
  ]);
  let version = '';
  try {
    version = require(path.join(__dirname, '..', '..', 'package.json')).version || '';
  } catch {
    version = '';
  }
  const prod = process.env.NODE_ENV === 'production';
  return res.json({
    success: true,
    status: {
      version,
      environment: process.env.NODE_ENV || 'not set',
      node: process.version,
      uptimeSeconds: Math.round(process.uptime()),
      memoryMb: Math.round(process.memoryUsage().rss / 1024 / 1024),
      host: { cpus: os.cpus().length, loadAverage: os.loadavg()[0] },
      database,
      contentStore: db.contentInPostgres ? 'postgresql' : 'db.json',
      email: prod ? { mode: 'resend', configured: !!process.env.RESEND_API_KEY && !!process.env.EMAIL_FROM } : { mode: 'local capture (not sent)', configured: true },
      ai: { configured: !!(process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY) },
      rateLimits: process.env.NODE_ENV !== 'development',
      maintenance: { lastRunAt: maintenanceStatus.lastRunAt, lastResult: maintenanceStatus.lastResult },
      counts: { accounts: authUsers, activeSessions: sessions, loginEvents90d: loginEvents, auditEntries, aiRequests24h: aiToday, designs: db.allProjects().length },
    },
  });
};
