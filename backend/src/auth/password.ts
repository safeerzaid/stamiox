import argon2 from 'argon2';
import bcrypt from 'bcryptjs';

/**
 * Password hashing for Better Auth (emailAndPassword.password.hash / verify).
 *
 * New hashes: Argon2id via the `argon2` library (no hand-written crypto).
 * Parameters: 64 MiB memory, 3 passes, 4 lanes — the values used in Better Auth's argon2 example
 * (above the OWASP minimum of 19 MiB / 2 passes / 1 lane).
 *
 * Old accounts copied from the previous system still hold bcrypt hashes ("$2a$…"). Those are
 * checked with bcryptjs; after a successful login the password is re-hashed with Argon2id
 * straight away (see the after-hook in auth.ts), so bcrypt hashes disappear as users log in.
 */
const ARGON2_OPTIONS = {
  type: argon2.argon2id,
  memoryCost: 65536,
  timeCost: 3,
  parallelism: 4,
} as const;

export const isLegacyBcryptHash = (hash: string) => /^\$2[aby]\$\d{2}\$/.test(hash);

export async function hashPassword(password: string): Promise<string> {
  return argon2.hash(password, ARGON2_OPTIONS);
}

export async function verifyPassword({ hash, password }: { hash: string; password: string }): Promise<boolean> {
  if (!hash) return false;
  try {
    if (isLegacyBcryptHash(hash)) return await bcrypt.compare(password, hash);
    if (hash.startsWith('$argon2')) return await argon2.verify(hash, password);
    return false; // unknown format — never accept
  } catch {
    return false;
  }
}
