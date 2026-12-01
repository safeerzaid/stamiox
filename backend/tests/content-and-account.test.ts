import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import fs from 'fs';
import os from 'os';
import path from 'path';
import crypto from 'crypto';
import { spawnSync } from 'child_process';
import { startServer, resetAuthTables, accountWithRole, allKeys, SECRET_KEY } from './helpers';

let base = '';
let close: () => Promise<void>;
let prisma: any;
let db: any;
const ALLOWED_KEYS = new Set(['mustChangePassword']); // a yes/no flag, not a secret

const backendDir = path.join(__dirname, '..');
function migrate(source: string, dry = false) {
  const r = spawnSync('npx', ['ts-node', '--transpile-only', 'scripts/migrate-content.ts', '--source', source, ...(dry ? ['--dry-run'] : [])], {
    cwd: backendDir,
    env: { ...process.env },
    shell: process.platform === 'win32',
    encoding: 'utf8',
  });
  return { code: r.status, out: `${r.stdout}${r.stderr}` };
}
const sha = (f: string) => crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');
const settleStore = () => new Promise((r) => setTimeout(r, 450)); // db.json is written 200 ms after a change

function noSecrets(json: unknown, where: string) {
  const bad = Array.from(allKeys(json)).filter((k) => SECRET_KEY.test(k) && !ALLOWED_KEYS.has(k));
  expect(bad, `secret-looking keys in ${where}`).toEqual([]);
}

let A: Awaited<ReturnType<typeof accountWithRole>>;
let B: Awaited<ReturnType<typeof accountWithRole>>;
const designIds: string[] = [];
let bDesignId = '';

beforeAll(async () => {
  await resetAuthTables();
  ({ base, close } = await startServer());
  ({ authPrisma: prisma } = await import('../src/auth/auth'));
  ({ db } = await import('../src/services/db.service'));
  A = await accountWithRole(base);
  B = await accountWithRole(base);
  for (const [title, isTemplate] of [['Office seal', false], ['Address stamp', false], ['My template', true]] as const) {
    const r = await A.v.post('/api/projects', { title, shape: 'ROUND', widthMm: 40, heightMm: 40, inkColor: '#111827', elementsJson: [{ id: 'r', type: 'ring', cx: 20, cy: 20, radius: 18 }], isTemplate });
    expect(r.status).toBe(201);
    designIds.push(r.json.project.id);
  }
  const rb = await B.v.post('/api/projects', { title: 'B private', shape: 'SQUARE', widthMm: 30, heightMm: 30, elementsJson: [] });
  bDesignId = rb.json.project.id;
  expect((await A.v.post('/api/favourites/template-round-10mm', {})).status).toBe(200);
  const ex = await A.v.post('/api/exports/consume', { format: 'png', title: 'Office seal', designId: designIds[0], kind: 'single' });
  expect(ex.status).toBe(200);
  await settleStore();
}, 120_000);
afterAll(async () => close());

describe('content migration (db.json → PostgreSQL)', () => {
  it('a source with an owner that is not a login account copies the good rows but does NOT switch over', async () => {
    const store = JSON.parse(fs.readFileSync(path.join(process.env.DATA_STORE_DIR!, 'db.json'), 'utf8'));
    store.projects.push({ ...store.projects[0], id: 'proj_orphan', userId: 'ghost-user' });
    const src = path.join(os.tmpdir(), `orphan-${Date.now()}.json`);
    fs.writeFileSync(src, JSON.stringify(store));
    const r = migrate(src);
    expect(r.code).toBe(2);
    expect(r.out).toMatch(/FAILED proj_orphan/);
    expect(await prisma.appMeta.findUnique({ where: { key: 'content_migrated_at' } })).toBeNull();
    // start again from empty content tables for the real run
    await prisma.$executeRawUnsafe('TRUNCATE TABLE "design", "favourite", "export_record", "activity", "app_meta"');
  }, 120_000);

  it('dry run writes nothing; the real run copies everything, never changes the source, and is safe twice', async () => {
    const src = path.join(os.tmpdir(), `store-${Date.now()}.json`);
    fs.copyFileSync(path.join(process.env.DATA_STORE_DIR!, 'db.json'), src);
    const before = sha(src);
    const store = JSON.parse(fs.readFileSync(src, 'utf8'));

    const dry = migrate(src, true);
    expect(dry.code).toBe(0);
    expect(dry.out).toMatch(/would create 4 {3}skipped 0 {3}failed 0/); // 3 of A + 1 of B
    expect(await prisma.design.count()).toBe(0);

    const real = migrate(src);
    expect(real.code, real.out).toBe(0);
    expect(real.out).toMatch(/switched over/);
    expect(real.out).toMatch(/every row of the source is in the database/);
    expect(await prisma.design.count()).toBe(store.projects.length);
    expect(await prisma.favourite.count()).toBe(store.favourites.length);
    expect(await prisma.exportRecord.count()).toBe(store.exports.length);
    expect(await prisma.activity.count()).toBe(store.activities.length);
    const exp = await prisma.exportRecord.findFirst({ where: { userId: A.id } });
    expect(exp.designId).toBe(designIds[0]);
    expect(exp.kind).toBe('single');

    const again = migrate(src);
    expect(again.code).toBe(0);
    expect(again.out).toMatch(/designs {11}create 0 {3}skipped 4/);
    expect(sha(src)).toBe(before);
  }, 240_000);

  it('after the switch the app reads and writes PostgreSQL', async () => {
    await db.refreshContentSource();
    expect(db.contentInPostgres).toBe(true);
    const list = await A.v.get('/api/me/designs');
    expect(list.json.items.map((d: any) => d.title).sort()).toEqual(['Address stamp', 'Office seal']);
    const created = await A.v.post('/api/projects', { title: 'After switch', shape: 'OVAL', widthMm: 50, heightMm: 30, elementsJson: [] });
    expect(await prisma.design.findUnique({ where: { id: created.json.project.id } })).not.toBeNull();
    await A.v.req('DELETE', `/api/me/designs/${created.json.project.id}`);
    expect(await prisma.design.findUnique({ where: { id: created.json.project.id } })).toBeNull();
  });
});

describe('My account API', () => {
  it('lists only my own designs and templates, paged, and never someone else’s', async () => {
    const d = await A.v.get('/api/me/designs?pageSize=1');
    expect(d.status).toBe(200);
    expect(d.json.items.length).toBe(1);
    expect(d.json.total).toBe(2);
    expect(d.json.pages).toBe(2);
    const t = await A.v.get('/api/me/templates');
    expect(t.json.items.map((x: any) => x.title)).toEqual(['My template']);
    const big = await A.v.get('/api/me/designs?pageSize=100000');
    expect(big.json.pageSize).toBe(100);
    expect(JSON.stringify((await B.v.get('/api/me/designs')).json)).not.toContain('Office seal');
  });

  it('rename / duplicate / delete only my own design (someone else’s is “not found”)', async () => {
    const r = await A.v.req('PATCH', `/api/me/designs/${designIds[1]}`, { title: 'Renamed' });
    expect(r.json.item.title).toBe('Renamed');
    expect((await prisma.design.findUnique({ where: { id: designIds[1] } })).title).toBe('Renamed');
    const dup = await A.v.post(`/api/me/designs/${designIds[1]}/duplicate`, {});
    expect(dup.status).toBe(201);
    expect(dup.json.item.title).toBe('Renamed (copy)');
    expect((await A.v.req('PATCH', `/api/me/designs/${bDesignId}`, { title: 'hacked' })).status).toBe(404);
    expect((await A.v.req('DELETE', `/api/me/designs/${bDesignId}`)).status).toBe(404);
    expect((await A.v.post(`/api/me/designs/${bDesignId}/duplicate`, {})).status).toBe(404);
    expect((await prisma.design.findUnique({ where: { id: bDesignId } })).title).toBe('B private');
  });

  it('make a template from my own design (someone else’s is “not found”)', async () => {
    const r = await A.v.post(`/api/me/designs/${designIds[0]}/template`, { title: 'Seal template' });
    expect(r.status).toBe(201);
    expect(r.json.item).toMatchObject({ title: 'Seal template', isTemplate: true });
    expect((await A.v.get('/api/me/templates')).json.items.map((t: any) => t.title)).toContain('Seal template');
    expect((await A.v.post(`/api/me/designs/${bDesignId}/template`, {})).status).toBe(404);
    // the original design is unchanged
    expect((await A.v.get('/api/me/designs')).json.items.some((d: any) => d.id === designIds[0])).toBe(true);
  });

  it('exports, favourites, summary and profile', async () => {
    const ex = await A.v.get('/api/me/exports');
    expect(ex.json.items[0]).toMatchObject({ format: 'png', title: 'Office seal', kind: 'single', designId: designIds[0] });
    const fav = await A.v.get('/api/me/favourites');
    expect(fav.json.items[0].templateId).toBe('template-round-10mm');
    const sum = await A.v.get('/api/me/summary');
    expect(sum.json.counts.templates).toBe(2);
    expect(sum.json.storageBytes).toBeGreaterThan(0);
    expect((await A.v.req('PATCH', '/api/me/profile', { name: 'Anna', company: 'Stamp Co' })).status).toBe(200);
    expect((await A.v.get('/api/me/profile')).json.profile).toMatchObject({ name: 'Anna', company: 'Stamp Co' });
  });

  it('browser-only templates are added only when asked, without duplicates', async () => {
    const t = { title: 'From browser', shape: 'ROUND', widthMm: 38, heightMm: 38, inkColor: '#1e3a8a', elements: [{ id: 'x', type: 'ring' }] };
    expect((await A.v.post('/api/me/templates/import', { templates: [t, { title: 'bad' }] })).json).toMatchObject({ added: 1, skipped: ['bad'] });
    expect((await A.v.post('/api/me/templates/import', { templates: [t] })).json.added).toBe(0);
  });

  it('sessions without tokens; signing out other devices; my login history', async () => {
    const other = await import('./helpers').then(({ Visitor }) => new Visitor(base));
    expect((await other.post('/api/auth/sign-in/email', { email: A.acc.email, password: A.acc.password })).status).toBe(200);
    const s = await A.v.get('/api/me/sessions');
    expect(s.json.items.length).toBeGreaterThanOrEqual(2);
    expect(s.json.items.filter((x: any) => x.current).length).toBe(1);
    noSecrets(s.json, '/api/me/sessions');
    expect((await A.v.post('/api/me/sessions/revoke-others', {})).json.signedOut).toBeGreaterThanOrEqual(1);
    expect((await other.get('/api/me/designs')).status).toBe(401);
    expect((await A.v.get('/api/me/designs')).status).toBe(200);
    // someone else's session id cannot be revoked
    const bSession = await prisma.session.findFirst({ where: { userId: B.id } });
    expect((await A.v.req('DELETE', `/api/me/sessions/${bSession.id}`)).status).toBe(404);
    const logins = await A.v.get('/api/me/logins');
    expect(logins.json.items.some((e: any) => e.result === 'success' && e.method === 'email')).toBe(true);
  });

  it('no "My account" response contains a password, hash, token or code', async () => {
    for (const p of ['/api/me/summary', '/api/me/designs', '/api/me/templates', '/api/me/exports', '/api/me/favourites', '/api/me/profile', '/api/me/sessions', '/api/me/logins', '/api/account/me']) {
      const r = await A.v.get(p);
      expect(r.status, p).toBe(200);
      noSecrets(r.json, p);
    }
  });

  it('guests get 401 everywhere', async () => {
    const { Visitor } = await import('./helpers');
    const g = new Visitor(base);
    for (const p of ['/api/me/summary', '/api/me/designs', '/api/me/exports', '/api/me/sessions', '/api/me/logins']) expect((await g.get(p)).status, p).toBe(401);
  });
});
