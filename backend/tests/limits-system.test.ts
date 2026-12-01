import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { startServer, resetAuthTables, accountWithRole, allKeys, SECRET_KEY } from './helpers';

let base = '';
let close: () => Promise<void>;
let prisma: any;
let db: any;

let SA: Awaited<ReturnType<typeof accountWithRole>>;
let ADM: Awaited<ReturnType<typeof accountWithRole>>;
let U: Awaited<ReturnType<typeof accountWithRole>>;

beforeAll(async () => {
  await resetAuthTables();
  ({ base, close } = await startServer());
  ({ authPrisma: prisma } = await import('../src/auth/auth'));
  ({ db } = await import('../src/services/db.service'));
  SA = await accountWithRole(base, 'SUPER_ADMIN');
  ADM = await accountWithRole(base, 'ADMIN');
  U = await accountWithRole(base, 'USER');
}, 120_000);
afterAll(async () => close());

describe('AI daily limit', () => {
  it('refuses at the limit (without calling the AI service) and records it', async () => {
    expect((await SA.v.req('PATCH', `/api/admin/users/${U.id}/ai-limit`, { aiDailyLimit: 0 })).status).toBe(200);
    const r = await U.v.post('/api/v1/ai/generate-stamp', { prompt: 'round company seal' });
    expect(r.status).toBe(429);
    expect(r.json.code).toBe('AI_LIMIT');
    const rows = await prisma.aiUsage.findMany({ where: { userId: U.id } });
    expect(rows.map((x: any) => `${x.kind}:${x.status}`)).toEqual(['generate:limited']);
    // the typed words are never stored
    expect(JSON.stringify(rows)).not.toContain('round company seal');
    const usage = await SA.v.get(`/api/admin/users/${U.id}/ai-usage`);
    expect(usage.json.totals.dailyLimit).toBe(0);
  });

  it('the account’s own limit wins over the platform limit; empty = platform default', async () => {
    const { aiLimitFor } = await import('../src/services/ai-usage');
    expect(await aiLimitFor(U.id)).toBe(0);
    await SA.v.req('PATCH', `/api/admin/users/${U.id}/ai-limit`, { aiDailyLimit: null });
    expect(await aiLimitFor(U.id)).toBe(db.settings.platform.aiDailyLimit);
  });
});

describe('usage limits (super admin)', () => {
  it('read, validate and change the platform limits — audited', async () => {
    const g = await SA.v.get('/api/admin/limits');
    expect(g.status).toBe(200);
    expect(g.json.limits).toHaveProperty('aiDailyLimit');
    expect((await SA.v.req('PUT', '/api/admin/limits', { exportLimit: -1, aiDailyLimit: 5, exportPeriod: 'day' })).status).toBe(400);
    expect((await SA.v.req('PUT', '/api/admin/limits', { exportLimit: 10, aiDailyLimit: 5, exportPeriod: 'weekly' })).status).toBe(400);
    expect((await SA.v.req('PUT', '/api/admin/limits', { exportLimit: 10, aiDailyLimit: 5, exportPeriod: 'day' })).status).toBe(200);
    expect(db.settings.platform).toMatchObject({ exportLimit: 10, aiDailyLimit: 5, exportPeriod: 'day' });
    expect((await prisma.auditLog.findMany({ where: { action: 'limits.update', actorId: SA.id } })).length).toBeGreaterThanOrEqual(1);
  });

  it('admins and users cannot see or change limits or the system status', async () => {
    for (const v of [ADM.v, U.v]) {
      expect((await v.get('/api/admin/limits')).status).toBe(403);
      expect((await v.req('PUT', '/api/admin/limits', { exportLimit: 99, aiDailyLimit: 99, exportPeriod: 'day' })).status).toBe(403);
      expect((await v.req('PATCH', `/api/admin/users/${U.id}/ai-limit`, { aiDailyLimit: 999 })).status).toBe(403);
      expect((await v.get('/api/admin/system/status')).status).toBe(403);
    }
  });
});

describe('system status', () => {
  it('shows health and counts — never a key, password or connection string', async () => {
    const r = await SA.v.get('/api/admin/system/status');
    expect(r.status).toBe(200);
    expect(r.json.status.database.ok).toBe(true);
    expect(['postgresql', 'db.json']).toContain(r.json.status.contentStore);
    const text = JSON.stringify(r.json);
    expect(text).not.toMatch(/postgres(ql)?:\/\//i);
    for (const v of [process.env.DATABASE_URL, process.env.BETTER_AUTH_SECRET, process.env.GEMINI_API_KEY, process.env.RESEND_API_KEY].filter(Boolean) as string[]) {
      expect(text).not.toContain(v);
    }
    expect(Array.from(allKeys(r.json)).filter((k) => SECRET_KEY.test(k))).toEqual([]);
  });
});

describe('no built-in demo account', () => {
  it('the old demo user with a fixed password no longer exists', async () => {
    expect(await db.findUserById('user-demo-stamiox-001')).toBeNull();
    expect(await db.findUserByEmail('demo@stamiox.com')).toBeNull();
  });
});
