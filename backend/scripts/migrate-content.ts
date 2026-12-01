/**
 * Copies designs, favourites, export records and the activity feed from the JSON store into
 * PostgreSQL, then switches the app over to PostgreSQL for them.
 *
 *   npm run migrate:content -- --dry-run            (report only, writes nothing)
 *   npm run migrate:content                         (backup, copy, then switch over)
 *   npm run migrate:content -- --source <db.json>   (another copy of the store)
 *
 * - The source file is only READ, never changed. A copy is saved in backups/ before a real run.
 * - Safe to run twice: rows whose id already exists are skipped.
 * - Same ids, so links between designs, users and exports stay intact.
 * - A design / favourite / export whose owner is not a login account is NOT copied and is
 *   reported as failed; the switch-over only happens when nothing failed.
 * - Only counts and ids are printed — no names, emails or design contents.
 * - Stop the backend before the real run, so no change is made while copying.
 */
import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';

dotenv.config({ path: path.join(__dirname, '..', '.env') });

import { PrismaClient } from '../src/generated/auth-prisma';

const args = process.argv.slice(2);
const dryRun = args.includes('--dry-run');
const sourceArg = args.indexOf('--source');
const source = path.resolve(sourceArg >= 0 ? args[sourceArg + 1] : path.join(process.env.DATA_STORE_DIR || path.join(__dirname, '..', 'data-store'), 'db.json'));
const MIGRATED_KEY = 'content_migrated_at';

const size = (p: any) => Buffer.byteLength(JSON.stringify(p.elementsJson ?? []), 'utf8') + (p.thumbnailSvg ? Buffer.byteLength(p.thumbnailSvg, 'utf8') : 0);
const date = (v: any) => (v ? new Date(v) : new Date());

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error('DATABASE_URL is not set');
  const u = new URL(url);
  if (!['localhost', '127.0.0.1', '::1', '[::1]'].includes(u.hostname)) throw new Error('DATABASE_URL is not a local database — refusing to run.');
  const dbName = u.pathname.slice(1);

  const raw = fs.readFileSync(source, 'utf8'); // read only
  const store = JSON.parse(raw);
  const projects: any[] = store.projects || [];
  const favourites: any[] = store.favourites || [];
  const exports: any[] = store.exports || [];
  const activities: any[] = store.activities || [];
  console.log(
    `source: ${path.basename(source)} → database "${dbName}" on ${u.hostname}${dryRun ? '   [DRY RUN — nothing is written]' : ''}\n` +
      `found: ${projects.length} designs (${projects.filter((p) => p.isTemplate).length} saved as templates), ${favourites.length} favourites, ${exports.length} export records, ${activities.length} activity entries`
  );

  const prisma = new PrismaClient();
  try {
    const accountIds = new Set((await prisma.user.findMany({ select: { id: true } })).map((x) => x.id));
    const have = {
      design: new Set((await prisma.design.findMany({ select: { id: true } })).map((x) => x.id)),
      favourite: new Set((await prisma.favourite.findMany({ select: { id: true } })).map((x) => x.id)),
      exportRecord: new Set((await prisma.exportRecord.findMany({ select: { id: true } })).map((x) => x.id)),
      activity: new Set((await prisma.activity.findMany({ select: { id: true } })).map((x) => x.id)),
    };
    const already = await prisma.appMeta.findUnique({ where: { key: MIGRATED_KEY } });

    type Plan = { name: string; create: any[]; skipped: number; failed: string[] };
    const plan = (name: string, rows: any[], seen: Set<string>, needsOwner: boolean, toRow: (r: any) => any): Plan => {
      const p: Plan = { name, create: [], skipped: 0, failed: [] };
      const ids = new Set<string>();
      for (const r of rows) {
        if (!r?.id || ids.has(r.id)) {
          p.failed.push(`${r?.id ?? '(no id)'}: missing or repeated id`);
          continue;
        }
        ids.add(r.id);
        if (seen.has(r.id)) {
          p.skipped++;
          continue;
        }
        if (needsOwner && (!r.userId || !accountIds.has(r.userId))) {
          p.failed.push(`${r.id}: owner ${r.userId ?? '(none)'} is not a login account`);
          continue;
        }
        p.create.push(toRow(r));
      }
      return p;
    };

    const plans = [
      plan('designs', projects, have.design, true, (p) => ({
        id: p.id,
        userId: p.userId,
        title: String(p.title ?? 'Untitled'),
        description: p.description ?? null,
        category: p.category || 'custom',
        shape: p.shape || 'ROUND',
        widthMm: Number(p.widthMm) || 40,
        heightMm: Number(p.heightMm) || 40,
        inkColor: p.inkColor || '#111827',
        elements: p.elementsJson ?? [],
        thumbnailSvg: p.thumbnailSvg ?? null,
        isTemplate: !!p.isTemplate,
        isPublic: !!p.isPublic,
        isFeatured: !!p.isFeatured,
        sizeBytes: size(p),
        createdAt: date(p.createdAt),
        updatedAt: date(p.updatedAt ?? p.createdAt),
      })),
      plan('favourites', favourites, have.favourite, true, (f) => ({ id: f.id, userId: f.userId, templateId: String(f.templateId), createdAt: date(f.createdAt) })),
      plan('export records', exports, have.exportRecord, true, (e) => ({
        id: e.id,
        userId: e.userId,
        format: String(e.format || 'png'),
        title: e.title ?? null,
        designId: e.designId ?? null,
        kind: e.kind ?? null,
        createdAt: date(e.createdAt),
      })),
      // activity is history: kept even for guests / removed accounts (userId may be empty)
      plan('activity entries', activities, have.activity, false, (a) => ({
        id: a.id,
        type: String(a.type),
        userId: a.userId ?? null,
        description: String(a.description ?? ''),
        meta: a.meta ?? undefined,
        createdAt: date(a.createdAt),
      })),
    ];

    for (const p of plans) {
      console.log(`  ${p.name.padEnd(17)} ${dryRun ? 'would create' : 'create'} ${p.create.length}   skipped ${p.skipped}   failed ${p.failed.length}`);
      for (const f of p.failed) console.log(`      FAILED ${f}`);
    }
    const failed = plans.reduce((n, p) => n + p.failed.length, 0);
    const toCreate = plans.reduce((n, p) => n + p.create.length, 0);

    if (dryRun) {
      console.log(`\nDRY RUN: nothing was written. ${failed ? `${failed} row(s) would fail — the switch-over would NOT happen.` : 'The switch-over would happen after copying.'}`);
      console.log(already ? `(already switched over on ${already.value})` : '(not switched over yet — the app still uses db.json for these)');
      return;
    }

    // backup of the source before writing anything
    const stamp = new Date().toISOString().replace(/[-:]/g, '').replace('T', '-').slice(0, 15);
    const backupDir = path.join(__dirname, '..', '..', 'backups', `${stamp}-content-migration`);
    fs.mkdirSync(backupDir, { recursive: true });
    fs.copyFileSync(source, path.join(backupDir, 'db.json'));
    console.log(`backup of the source: backups/${path.basename(backupDir)}/db.json`);

    if (toCreate) {
      await prisma.$transaction([
        prisma.design.createMany({ data: plans[0].create }),
        prisma.favourite.createMany({ data: plans[1].create }),
        prisma.exportRecord.createMany({ data: plans[2].create }),
        prisma.activity.createMany({ data: plans[3].create }),
      ]);
    }
    console.log(`copied ${toCreate} row(s).`);

    if (failed) {
      console.log(`\n${failed} row(s) failed — NOT switched over. The app keeps using db.json for designs, favourites, exports and activity. Fix the rows above and run again.`);
      process.exitCode = 2;
      return;
    }
    if (!already) {
      await prisma.appMeta.create({ data: { key: MIGRATED_KEY, value: new Date().toISOString() } });
      console.log('switched over: from the next backend start, PostgreSQL holds designs, favourites, exports and activity.');
    } else {
      console.log(`already switched over on ${already.value}.`);
    }

    // check: every source id is now in the database
    const missing =
      projects.filter((p) => accountIds.has(p.userId)).length - (await prisma.design.count({ where: { id: { in: projects.map((p) => p.id) } } })) +
      (favourites.length - (await prisma.favourite.count({ where: { id: { in: favourites.map((f) => f.id) } } }))) +
      (exports.length - (await prisma.exportRecord.count({ where: { id: { in: exports.map((e) => e.id) } } }))) +
      (activities.length - (await prisma.activity.count({ where: { id: { in: activities.map((a) => a.id) } } })));
    console.log(missing === 0 ? 'check: every row of the source is in the database.' : `check: ${missing} row(s) of the source are NOT in the database!`);
    if (missing) process.exitCode = 3;
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((e) => {
  console.error('migration failed:', e instanceof Error ? e.message : e);
  process.exitCode = 1;
});
