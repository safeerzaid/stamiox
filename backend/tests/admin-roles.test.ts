import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { startServer, resetAuthTables, Visitor, linkFromEmail, newAccount, pathOf } from './helpers';

let base = '';
let close: () => Promise<void>;
let prisma: any;
let db: any;

beforeAll(async () => {
  await resetAuthTables();
  ({ base, close } = await startServer());
  ({ authPrisma: prisma } = await import('../src/auth/auth'));
  ({ db } = await import('../src/services/db.service'));
});
afterAll(async () => close());

/** a confirmed account with a role in its profile, signed in */
async function accountWithRole(role: 'USER' | 'EDITOR' | 'ADMIN' | 'SUPER_ADMIN') {
  const acc = newAccount();
  const v = new Visitor(base);
  expect((await v.post('/api/auth/sign-up/email', { ...acc, name: acc.username })).status).toBe(200);
  await new Visitor(base).get(pathOf(await linkFromEmail(acc.email, 'verify-email')));
  const user = await prisma.user.findUnique({ where: { email: acc.email } });
  if (role !== 'USER') await db.updateUser(user.id, { role });
  expect((await v.post('/api/auth/sign-in/email', { email: acc.email, password: acc.password })).status).toBe(200);
  return { acc, v, id: user.id as string };
}

describe('admin access uses the normal login', () => {
  it('a normal user is refused; the old admin login route is gone', async () => {
    const { v } = await accountWithRole('USER');
    expect((await v.get('/api/admin/auth/me')).status).toBe(403);
    expect((await v.get('/api/admin/users')).status).toBe(403);
    expect((await new Visitor(base).get('/api/admin/users')).status).toBe(401);
    expect((await new Visitor(base).post('/api/admin/auth/login', { email: 'a@b.c', password: 'x' })).status).toBe(401);
  });

  it('a super admin is recognised from the login cookie, with all permissions', async () => {
    const { v } = await accountWithRole('SUPER_ADMIN');
    const me = await v.get('/api/admin/auth/me');
    expect(me.status).toBe(200);
    expect(me.json.admin.permissions).toContain('viewas');
    expect(me.json.admin.permissions).toContain('users.details');
  });
});

describe('roles', () => {
  it('admin: user list and basics only, enable / disable and sign-out everywhere', async () => {
    const target = await accountWithRole('USER');
    const { v } = await accountWithRole('ADMIN');
    const list = await v.get('/api/admin/users?pageSize=100');
    expect(list.status).toBe(200);
    const row = list.json.items.find((r: any) => r.id === target.id);
    expect(Object.keys(row).sort()).toEqual(['createdAt', 'email', 'id', 'lastLoginAt', 'name', 'status', 'username']);
    const detail = await v.get(`/api/admin/users/${target.id}`);
    expect(detail.status).toBe(200);
    expect(detail.json.basic).toBe(true);
    expect(detail.json.projects).toBeUndefined();

    // not allowed: details, edits, other users' designs, settings, activity
    expect((await v.req('PATCH', `/api/admin/users/${target.id}`, { name: 'X' })).status).toBe(403);
    expect((await v.get('/api/admin/stamps')).status).toBe(403);
    expect((await v.get('/api/admin/settings')).status).toBe(403);
    expect((await v.get('/api/admin/activities')).status).toBe(403);
    expect((await v.get('/api/admin/analytics')).status).toBe(403);

    // allowed: disable (signs them out), enable, revoke sessions
    expect((await target.v.get('/api/projects')).status).toBe(200);
    expect((await v.req('PATCH', `/api/admin/users/${target.id}/status`, { status: 'INACTIVE' })).status).toBe(200);
    expect((await target.v.get('/api/projects')).status).toBe(401);
    expect((await v.req('PATCH', `/api/admin/users/${target.id}/status`, { status: 'ACTIVE' })).status).toBe(200);
    const again = new Visitor(base);
    expect((await again.post('/api/auth/sign-in/email', { email: target.acc.email, password: target.acc.password })).status).toBe(200);
    expect((await v.post(`/api/admin/users/${target.id}/revoke-sessions`, {})).status).toBe(200);
    expect((await again.get('/api/projects')).status).toBe(401);
  });

  it('editor: content only — no users', async () => {
    const { v } = await accountWithRole('EDITOR');
    expect((await v.get('/api/admin/users')).status).toBe(403);
    expect((await v.get('/api/admin/stamps')).status).toBe(403);
    expect((await v.get('/api/admin/templates')).status).toBe(200);
  });

  it('super admin: full details, and every look is in the audit log', async () => {
    const target = await accountWithRole('USER');
    const { v, id } = await accountWithRole('SUPER_ADMIN');
    const detail = await v.get(`/api/admin/users/${target.id}`);
    expect(detail.status).toBe(200);
    expect(detail.json.basic).toBeUndefined();
    expect(Array.isArray(detail.json.projects)).toBe(true);
    const log = await prisma.auditLog.findMany({ where: { actorId: id, targetUserId: target.id, action: 'user.view' } });
    expect(log.length).toBe(1);
  });
});

describe('protected routes', () => {
  it('AI and PDF export need a login; the token-returning session list is off', async () => {
    const guest = new Visitor(base);
    expect((await guest.post('/api/v1/ai/generate-stamp', { prompt: 'round seal' })).status).toBe(401);
    expect((await guest.post('/api/ai/refine-stamp', { prompt: 'x' })).status).toBe(401);
    expect((await guest.post('/api/export/pdf', {})).status).toBe(401);
    expect((await guest.post('/api/export/validate', {})).status).toBe(401);
    const { v } = await accountWithRole('USER');
    expect((await v.get('/api/auth/list-sessions')).status).toBe(404);
  });

  it('a forced password change blocks the APIs until the password is changed', async () => {
    const { acc, v, id } = await accountWithRole('USER');
    await db.updateUser(id, { mustChangePassword: true });
    const blocked = await v.get('/api/projects');
    expect(blocked.status).toBe(403);
    expect(blocked.json.code).toBe('PASSWORD_CHANGE_REQUIRED');
    expect((await v.get('/api/account/me')).json.user.mustChangePassword).toBe(true);
    const changed = await v.post('/api/auth/change-password', { currentPassword: acc.password, newPassword: 'Brand-New-Lantern-77', revokeOtherSessions: true });
    expect(changed.status).toBe(200);
    expect((await v.get('/api/projects')).status).toBe(200);
  });
});

describe('start-up admin from .env', () => {
  it('restores a missing login account for the admin profile, with the same id', async () => {
    const email = `owner-${Date.now()}@example.com`;
    const profile = await db.createUser({ email, name: 'Owner', passwordHash: '' });
    await db.updateUser(profile.id, { role: 'SUPER_ADMIN' });
    const env = { e: process.env.ADMIN_EMAIL, p: process.env.ADMIN_PASSWORD };
    process.env.ADMIN_EMAIL = email;
    process.env.ADMIN_PASSWORD = 'Owner-Lantern-Harbor-2026';
    try {
      const { bootstrapAdmin } = await import('../src/admin/bootstrap');
      await bootstrapAdmin();
      const login = await prisma.user.findUnique({ where: { email } });
      expect(login?.id).toBe(profile.id);
      expect(login?.emailVerified).toBe(true);
      expect((await db.findUserById(profile.id)).role).toBe('SUPER_ADMIN');
      const v = new Visitor(base);
      expect((await v.post('/api/auth/sign-in/email', { email, password: 'Owner-Lantern-Harbor-2026' })).status).toBe(200);
      expect((await v.get('/api/admin/auth/me')).status).toBe(200);
    } finally {
      process.env.ADMIN_EMAIL = env.e;
      process.env.ADMIN_PASSWORD = env.p;
    }
  });
});
