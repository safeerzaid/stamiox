/**
 * Creating login accounts from the server (first super admin from .env, admins added in Settings).
 * The account is a normal StampDraw login (Better Auth): password hashed with Argon2id, email
 * marked confirmed because an admin set it up. The site profile is created by the auth hooks.
 */
import { auth, authPrisma } from './auth';
import { hashPassword } from './password';

/** id: keep an existing site profile's id, so its designs and history stay linked */
export async function createLoginAccount(input: { email: string; name: string; password: string; id?: string }): Promise<string> {
  const ctx = await auth.$context;
  const user = await ctx.internalAdapter.createUser({
    ...(input.id ? { id: input.id } : {}),
    email: input.email.trim().toLowerCase(),
    name: input.name.trim(),
    emailVerified: true,
  }, { method: 'admin' });
  await ctx.internalAdapter.linkAccount({
    userId: user.id,
    providerId: 'credential',
    accountId: user.id,
    password: await hashPassword(input.password),
  });
  return user.id;
}

/** an email set by the owner in .env is trusted: mark it confirmed */
export async function markEmailConfirmed(userId: string): Promise<void> {
  await authPrisma.user.update({ where: { id: userId }, data: { emailVerified: true } }).catch(() => {});
}

/** signs an account out everywhere */
export async function revokeAllSessions(userId: string): Promise<number> {
  return (await authPrisma.session.deleteMany({ where: { userId } })).count;
}
