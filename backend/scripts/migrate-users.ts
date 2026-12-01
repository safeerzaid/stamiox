/**
 * Copies the users of the old JSON store into the auth database (Better Auth tables).
 *
 *   npm run migrate:users -- --dry-run            (report only, writes nothing)
 *   npm run migrate:users                         (copies users)
 *   npm run migrate:users -- --source <db.json>   (another copy of the store)
 *
 * - The source file is only READ, never changed.
 * - Safe to run twice: users whose id already exists in the auth database are skipped.
 * - Same user ids, so stamp designs, exports and favourites stay linked.
 * - Passwords: the existing bcrypt hash is copied as is; it is re-saved as Argon2id at the
 *   user's next successful login.
 * - Accounts without a real email (sign-up by mobile + username) get a placeholder
 *   "<id>@no-email.invalid" (reserved domain, never mailed). Nobody is marked verified:
 *   every user confirms an email before the design tools open.
 * - Only counts and user ids are printed — no names, emails, numbers or hashes.
 */
import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';

dotenv.config({ path: path.join(__dirname, '..', '.env') });

import { PrismaClient } from '../src/generated/auth-prisma';

type JsonUser = {
  id: string;
  email?: string;
  passwordHash?: string;
  name?: string;
  username?: string;
  mobile?: string;
  createdAt?: string;
  updatedAt?: string;
};

const args = process.argv.slice(2);
const dryRun = args.includes('--dry-run');
const sourceArg = args.indexOf('--source');
const source = path.resolve(sourceArg >= 0 ? args[sourceArg + 1] : path.join(__dirname, '..', 'data-store', 'db.json'));

const PLACEHOLDER_DOMAIN = /@users\.stamiox\.local$/i;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const placeholder = (id: string) => `${id}@no-email.invalid`;

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error('DATABASE_URL is not set');
  const host = new URL(url).hostname;
  if (!['localhost', '127.0.0.1', '::1', '[::1]'].includes(host)) throw new Error('DATABASE_URL is not a local database — refusing to run.');
  const dbName = new URL(url).pathname.slice(1);

  const raw = fs.readFileSync(source, 'utf8'); // read only
  const users: JsonUser[] = JSON.parse(raw).users || [];

  console.log(`source: ${path.basename(source)} (${users.length} users) → database "${dbName}" on ${host}${dryRun ? '   [DRY RUN — nothing is written]' : ''}`);

  const prisma = new PrismaClient();
  const counts = { created: 0, skipped: 0, failed: 0 };
  let withoutEmail = 0;
  let withoutPassword = 0;
  const lines: string[] = [];

  try {
    for (const u of users) {
      const realEmail = u.email && !PLACEHOLDER_DOMAIN.test(u.email) && EMAIL_RE.test(u.email) ? u.email.trim().toLowerCase() : null;
      if (!realEmail) withoutEmail++;
      const email = realEmail || placeholder(u.id);
      const username = u.username ? u.username.trim() : null;
      const usernameKey = username ? username.toLowerCase() : null;
      const mobile = u.mobile || null;
      const hash = u.passwordHash && /^\$2[aby]\$\d{2}\$/.test(u.passwordHash) ? u.passwordHash : null;
      if (!hash) withoutPassword++;

      if (await prisma.user.findUnique({ where: { id: u.id }, select: { id: true } })) {
        counts.skipped++;
        lines.push(`  skipped  ${u.id}  (already in the auth database)`);
        continue;
      }
      // another account already uses the same email / username / mobile → do not guess, report it
      const clash = await prisma.user.findFirst({
        where: { OR: [{ email }, ...(usernameKey ? [{ username: usernameKey }] : []), ...(mobile ? [{ mobile }] : [])] },
        select: { id: true },
      });
      if (clash) {
        counts.failed++;
        lines.push(`  FAILED   ${u.id}  (email, username or mobile already used by ${clash.id})`);
        continue;
      }

      if (dryRun) {
        counts.created++;
        lines.push(`  would create ${u.id}  email: ${realEmail ? 'real (unconfirmed)' : 'placeholder .invalid'}  password: ${hash ? 'bcrypt → Argon2id at next login' : 'none (must reset)'}`);
        continue;
      }

      try {
        const createdAt = u.createdAt ? new Date(u.createdAt) : new Date();
        const updatedAt = u.updatedAt ? new Date(u.updatedAt) : createdAt;
        await prisma.$transaction([
          prisma.user.create({
            data: {
              id: u.id,
              name: (u.name || username || 'StampDraw user').slice(0, 80),
              email,
              emailVerified: false,
              username: usernameKey,
              displayUsername: username,
              mobile,
              createdAt,
              updatedAt,
            },
          }),
          ...(hash
            ? [
                prisma.account.create({
                  data: { id: `cred_${u.id}`, accountId: u.id, providerId: 'credential', userId: u.id, password: hash, createdAt, updatedAt },
                }),
              ]
            : []),
        ]);
        counts.created++;
        lines.push(`  created  ${u.id}  email: ${realEmail ? 'real (unconfirmed)' : 'placeholder .invalid'}`);
      } catch (e) {
        counts.failed++;
        lines.push(`  FAILED   ${u.id}  (${e instanceof Error ? e.message.split('\n')[0].slice(0, 120) : 'error'})`);
      }
    }
  } finally {
    await prisma.$disconnect();
  }

  console.log(lines.join('\n'));
  console.log(
    `\n${dryRun ? 'would create' : 'created'}: ${counts.created}   skipped: ${counts.skipped}   failed: ${counts.failed}` +
      `\nusers without a real email: ${withoutEmail}   users without a password hash: ${withoutPassword}`
  );
  if (counts.failed) process.exitCode = 1;
}

main().catch((e) => {
  console.error('migration stopped:', e instanceof Error ? e.message : 'unknown error');
  process.exit(1);
});
