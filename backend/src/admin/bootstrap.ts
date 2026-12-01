import { createLoginAccount, markEmailConfirmed } from '../auth/accounts';
import { authPrisma } from '../auth/auth';
import { db } from '../services/db.service';
import { isAdminRole } from './permissions';

/**
 * Creates the first Super Admin from environment variables, so no admin password ever lives
 * in the code. Set in backend/.env:
 *   ADMIN_EMAIL=you@company.com
 *   ADMIN_PASSWORD=a-strong-password      (only used when the account doesn't exist yet)
 *   ADMIN_NAME=Your Name                  (optional)
 * If an account with that email already exists it is given the Super Admin role; its password
 * is left unchanged. Further admins are added from Settings → Admin Access.
 */
export async function bootstrapAdmin() {
  const email = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
  if (!email) {
    if (!db.allUsers().some((u) => isAdminRole(u.role))) {
      console.warn('⚠️  No admin account yet — set ADMIN_EMAIL and ADMIN_PASSWORD in backend/.env to create one.');
    }
    return;
  }
  const existing = await db.findUserByEmail(email);
  if (existing) {
    if (!isAdminRole(existing.role)) {
      await db.updateUser(existing.id, { role: 'SUPER_ADMIN', status: 'ACTIVE' });
      console.log(`🔐 ${email} is now a Super Admin`);
    }
    // the owner's own email from .env is trusted, so admin login works without a confirmation mail
    if (await authPrisma.user.findUnique({ where: { id: existing.id }, select: { id: true } })) {
      await markEmailConfirmed(existing.id);
    } else {
      // the site profile exists but its login account is missing (e.g. the login database was reset):
      // create the login account again, with the same id so designs and history stay linked
      const password = process.env.ADMIN_PASSWORD || '';
      if (password.length < 10) {
        console.warn('⚠️  The admin has no login account and ADMIN_PASSWORD is not set (10+ characters) — admin login is not possible.');
        return;
      }
      await createLoginAccount({ id: existing.id, email, name: existing.name || 'StampDraw Admin', password });
      console.log(`🔐 Login account restored for the Super Admin ${email}`);
    }
    return;
  }
  // the login account exists but its site profile is missing (e.g. the data folder was reset): re-create the profile
  const login = await authPrisma.user.findUnique({ where: { email }, select: { id: true, name: true } });
  if (login) {
    await db.createUser({ id: login.id, email, name: login.name || 'StampDraw Admin', passwordHash: '' });
    await db.updateUser(login.id, { role: 'SUPER_ADMIN', status: 'ACTIVE' });
    await markEmailConfirmed(login.id);
    console.log(`🔐 ${email} is a Super Admin (profile restored)`);
    return;
  }
  const password = process.env.ADMIN_PASSWORD || '';
  if (password.length < 10) {
    console.warn('⚠️  ADMIN_PASSWORD must be at least 10 characters — admin account not created.');
    return;
  }
  const id = await createLoginAccount({ email, name: (process.env.ADMIN_NAME || 'StampDraw Admin').trim(), password });
  await db.updateUser(id, { role: 'SUPER_ADMIN' });
  console.log(`🔐 Super Admin account created for ${email}`);
}
