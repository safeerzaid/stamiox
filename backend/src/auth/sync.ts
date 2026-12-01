import { authPrisma } from './auth';
import type { UserEntity } from '../services/db.service';

/**
 * Keeps the auth database in step with what an admin changes in the dashboard
 * (the dashboard still edits the profile record; logins live in the auth database).
 */
export async function syncAdminUserEdit(userId: string, patch: Partial<UserEntity>): Promise<void> {
  const data: Record<string, unknown> = {};
  if (patch.name !== undefined) data.name = patch.name;
  if (patch.username !== undefined) {
    data.username = patch.username.toLowerCase(); // the username plugin stores it lower-case
    data.displayUsername = patch.username;
  }
  if (patch.mobile !== undefined) data.mobile = patch.mobile;
  if (patch.email !== undefined && patch.email) {
    data.email = patch.email.toLowerCase();
    data.emailVerified = false; // a new address must be confirmed by the user
  }
  try {
    if (Object.keys(data).length) await authPrisma.user.update({ where: { id: userId }, data });
    // deactivated / blocked: end every session at once (they also cannot log in again)
    if (patch.status && patch.status !== 'ACTIVE') await authPrisma.session.deleteMany({ where: { userId } });
  } catch (e) {
    // the account may not exist in the auth database (never migrated) — nothing to sync
    if (!(e instanceof Error && /Record to update not found|P2025/.test(e.message))) throw e;
  }
}

/** An admin deleted the account: remove its login too (sessions and accounts go with it). */
export async function removeAuthUser(userId: string): Promise<void> {
  await authPrisma.user.deleteMany({ where: { id: userId } });
}
