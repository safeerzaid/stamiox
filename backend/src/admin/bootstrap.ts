import bcrypt from 'bcryptjs';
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
    return;
  }
  const password = process.env.ADMIN_PASSWORD || '';
  if (password.length < 10) {
    console.warn('⚠️  ADMIN_PASSWORD must be at least 10 characters — admin account not created.');
    return;
  }
  const user = await db.createUser({
    email,
    name: (process.env.ADMIN_NAME || 'StampDraw Admin').trim(),
    passwordHash: await bcrypt.hash(password, 12),
  });
  await db.updateUser(user.id, { role: 'SUPER_ADMIN' });
  console.log(`🔐 Super Admin account created for ${email}`);
}
