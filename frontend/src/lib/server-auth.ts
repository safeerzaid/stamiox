// server code only (uses next/headers)
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';

/** The backend, reached directly from the Next.js server (the browser goes through /api on this site). */
const BACKEND_ORIGIN = (process.env.BACKEND_ORIGIN || 'http://localhost:5000').replace(/\/$/, '');

export type ServerUser = { id: string; emailVerified?: boolean; hasEmail?: boolean; mustChangePassword?: boolean };

/** The signed-in user for this request (from the session cookie), or null. Throws if the backend can't be reached. */
export async function getServerUser(): Promise<ServerUser | null> {
  // the browser's own Cookie header, passed on unchanged
  const cookie = headers().get('cookie') || '';
  if (!cookie) return null;
  const res = await fetch(`${BACKEND_ORIGIN}/api/account/me`, { headers: { cookie }, cache: 'no-store' });
  if (res.status === 401 || res.status === 403) return null;
  if (!res.ok) throw new Error(`Account check failed (${res.status})`);
  const body = await res.json();
  return body?.user ?? null;
}

/**
 * Use in a server layout: only signed-in users with a confirmed email get past.
 * Everyone else is redirected (to log in, or to add / confirm their email) and comes back afterwards.
 */
export async function requireVerifiedUser(fallbackPath: string): Promise<ServerUser> {
  // set by middleware.ts: the path and query that was asked for
  const here = headers().get('x-stampdraw-path') || fallbackPath;
  const next = encodeURIComponent(here.startsWith('/') && !here.startsWith('//') ? here : fallbackPath);
  const user = await getServerUser();
  if (!user) redirect(`/login?tab=login&next=${next}`);
  if (!user.emailVerified) redirect(`${user.hasEmail ? '/verify-email' : '/add-email'}?next=${next}`);
  // a super admin asked for a new password: only the account page (to change it) until then
  if (user.mustChangePassword && !here.startsWith('/account')) redirect('/account?tab=security');
  return user;
}
