import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { startServer, resetAuthTables, accountWithRole, allKeys, SECRET_KEY, Visitor, linkFromEmail } from './helpers';

let base = '';
let close: () => Promise<void>;
let prisma: any;
let db: any;
const ALLOWED = new Set(['mustChangePassword']);
const noSecrets = (json: unknown, where: string) => expect(Array.from(allKeys(json)).filter((k) => SECRET_KEY.test(k) && !ALLOWED.has(k)), where).toEqual([]);

let SA: Awaited<ReturnType<typeof accountWithRole>>;
let SA2: Awaited<ReturnType<typeof accountWithRole>>;
let ADM: Awaited<ReturnType<typeof accountWithRole>>;
let ED: Awaited<ReturnType<typeof accountWithRole>>;
let U: Awaited<ReturnType<typeof accountWithRole>>;
let target: Awaited<ReturnType<typeof accountWithRole>>;

beforeAll(async () => {
  await resetAuthTables();
  ({ base, close } = await startServer());
  ({ authPrisma: prisma } = await import('../src/auth/auth'));
  ({ db } = await import('../src/services/db.service'));
  SA = await accountWithRole(base, 'SUPER_ADMIN');
  SA2 = await accountWithRole(base, 'SUPER_ADMIN');
  ADM = await accountWithRole(base, 'ADMIN');
  ED = await accountWithRole(base, 'EDITOR');
  U = await accountWithRole(base, 'USER');
  target = await accountWithRole(base, 'USER');
  for (let i = 0; i < 3; i++) await target.v.post('/api/projects', { title: `Seal ${i}`, shape: 'ROUND', widthMm: 40, heightMm: 40, elementsJson: [] });
}, 180_000);
afterAll(async () => close());

const SUPER_ONLY_GETS = (id: string) => [
  `/api/admin/users/${id}/designs`,
  `/api/admin/users/${id}/templates`,
  `/api/admin/users/${id}/exports`,
  `/api/admin/users/${id}/favourites`,
  `/api/admin/users/${id}/ai-usage`,
  `/api/admin/users/${id}/storage`,
  `/api/admin/users/${id}/logins`,
  `/api/admin/users/${id}/sessions`,
  '/api/admin/logins',
  '/api/admin/audit',
];

describe('permissions (checked on the server for every endpoint)', () => {
  it('super-admin-only reads: 200 for super_admin; 403 for admin, editor and users; 401 for guests', async () => {
    for (const p of SUPER_ONLY_GETS(target.id)) {
      expect((await SA.v.get(p)).status, `super_admin ${p}`).toBe(200);
      expect((await ADM.v.get(p)).status, `admin ${p}`).toBe(403);
      expect((await ED.v.get(p)).status, `editor ${p}`).toBe(403);
      expect((await U.v.get(p)).status, `user ${p}`).toBe(403);
      expect((await new Visitor(base).get(p)).status, `guest ${p}`).toBe(401);
    }
  });

  it('security actions and view-as: super_admin only', async () => {
    for (const v of [ADM.v, ED.v, U.v]) {
      expect((await v.post(`/api/admin/users/${target.id}/send-reset-link`, {})).status).toBe(403);
      expect((await v.post(`/api/admin/users/${target.id}/force-password-change`, {})).status).toBe(403);
      expect((await v.post('/api/admin/view-as', { userId: target.id, reason: 'checking a support ticket' })).status).toBe(403);
    }
  });

  it('every list is paged (at most 100 per page)', async () => {
    const r = await SA.v.get(`/api/admin/users/${target.id}/designs?pageSize=1`);
    expect(r.json.items.length).toBe(1);
    expect(r.json.total).toBe(3);
    expect((await SA.v.get('/api/admin/logins?pageSize=100000')).json.pageSize).toBe(100);
    // an invalid page size falls back to the default page size
    expect((await SA.v.get('/api/admin/audit?pageSize=0')).json.pageSize).toBe(20);
  });
});

describe('super admin: data, logins, audit log', () => {
  it('looking at a user’s data is written to the audit log', async () => {
    await SA.v.get(`/api/admin/users/${target.id}/designs`);
    const rows = await prisma.auditLog.findMany({ where: { actorId: SA.id, targetUserId: target.id, action: 'user.designs.view' } });
    expect(rows.length).toBeGreaterThanOrEqual(1);
    expect(rows[0].actorRole).toBe('SUPER_ADMIN');
    const log = await SA.v.get(`/api/admin/audit?targetUserId=${target.id}`);
    expect(log.json.items.some((x: any) => x.action === 'user.designs.view' && x.actorName)).toBe(true);
  });

  it('login activity shows time, result, method, IP, device and browser', async () => {
    await new Visitor(base).post('/api/auth/sign-in/email', { email: target.acc.email, password: 'Wrong-Password-123' });
    await new Promise((r) => setTimeout(r, 150));
    const r = await SA.v.get(`/api/admin/logins?userId=${target.id}`);
    const kinds = r.json.items.map((e: any) => e.result);
    expect(kinds).toContain('success');
    expect(kinds).toContain('wrong_password');
    expect(r.json.items[0]).toHaveProperty('ip');
    expect(r.json.items[0]).toHaveProperty('browser');
    expect(r.json.items[0].userName).toBeTruthy();
  });

  it('send a reset link and force a password change', async () => {
    const r = await SA.v.post(`/api/admin/users/${target.id}/send-reset-link`, {});
    expect(r.status).toBe(200);
    expect(await linkFromEmail(target.acc.email, 'reset-password')).toMatch(/reset-password/);
    const f = await SA.v.post(`/api/admin/users/${target.id}/force-password-change`, { reason: 'reported a lost phone' });
    expect(f.status).toBe(200);
    expect((await target.v.get('/api/projects')).status).toBe(401); // signed out everywhere
    const again = new Visitor(base);
    await again.post('/api/auth/sign-in/email', { email: target.acc.email, password: target.acc.password });
    expect((await again.get('/api/projects')).json.code).toBe('PASSWORD_CHANGE_REQUIRED');
    await again.post('/api/auth/change-password', { currentPassword: target.acc.password, newPassword: 'Fresh-Lantern-Harbor-91' });
    target.acc.password = 'Fresh-Lantern-Harbor-91';
    expect((await again.get('/api/projects')).status).toBe(200);
    target.v = again;
    const a = await prisma.auditLog.findMany({ where: { targetUserId: target.id, action: { in: ['user.send_reset_link', 'user.force_password_change'] } } });
    expect(a.length).toBe(2);
  });
});

describe('view as user', () => {
  it('needs a reason; never a super admin; not yourself', async () => {
    expect((await SA.v.post('/api/admin/view-as', { userId: target.id, reason: 'short' })).status).toBe(400);
    expect((await SA.v.post('/api/admin/view-as', { userId: SA2.id, reason: 'checking the other super admin' })).status).toBe(403);
    expect((await SA.v.post('/api/admin/view-as', { userId: SA.id, reason: 'checking my own account here' })).status).toBe(403);
  });

  it('is read-only, audited, only for the admin who started it, and ends after 15 minutes', async () => {
    const start = await SA.v.post('/api/admin/view-as', { userId: target.id, reason: 'support ticket #123: design missing' });
    expect(start.status).toBe(201);
    const id = start.json.grant.id;
    const info = await SA.v.get(`/api/admin/view-as/${id}`);
    expect(info.json.grant.secondsLeft).toBeGreaterThan(14 * 60);
    expect(info.json.counts.designs).toBe(3);
    expect((await SA.v.get(`/api/admin/view-as/${id}/designs`)).json.total).toBe(3);
    // another super admin cannot use this view
    expect((await SA2.v.get(`/api/admin/view-as/${id}/designs`)).status).toBe(404);
    // read-only: there is no way to change anything through it
    for (const m of ['POST', 'PATCH', 'PUT', 'DELETE']) {
      const r = await SA.v.req(m, `/api/admin/view-as/${id}/designs`, m === 'DELETE' ? undefined : { title: 'x' });
      expect(r.status, m).toBe(404);
    }
    const logged = await prisma.auditLog.findMany({ where: { targetUserId: target.id, action: { startsWith: 'viewas.' } } });
    expect(logged.map((x: any) => x.action)).toEqual(expect.arrayContaining(['viewas.start', 'viewas.designs']));
    expect(logged.find((x: any) => x.action === 'viewas.start').reason).toBe('support ticket #123: design missing');
    // 15 minutes later it is over
    await prisma.viewAsGrant.update({ where: { id }, data: { expiresAt: new Date(Date.now() - 1000) } });
    expect((await SA.v.get(`/api/admin/view-as/${id}/designs`)).status).toBe(410);
    // ending it early also works
    const s2 = await SA.v.post('/api/admin/view-as', { userId: target.id, reason: 'second look for the same ticket' });
    expect((await SA.v.req('DELETE', `/api/admin/view-as/${s2.json.grant.id}`)).status).toBe(200);
    expect((await SA.v.get(`/api/admin/view-as/${s2.json.grant.id}`)).status).toBe(410);
  });
});

describe('no admin response ever contains a password, hash, token or code', () => {
  it('scans every admin endpoint', async () => {
    const paths = [
      '/api/admin/auth/me',
      '/api/admin/users?pageSize=100',
      `/api/admin/users/${target.id}`,
      ...SUPER_ONLY_GETS(target.id),
      '/api/admin/admins',
      '/api/admin/activities',
    ];
    for (const p of paths) {
      const r = await SA.v.get(p);
      expect(r.status, p).toBe(200);
      noSecrets(r.json, p);
    }
    for (const p of ['/api/admin/users?pageSize=100', `/api/admin/users/${target.id}`]) noSecrets((await ADM.v.get(p)).json, `admin ${p}`);
  });
});
