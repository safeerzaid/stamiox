import { requireVerifiedUser } from '../../lib/server-auth';

// checked on the server for every visit: signed in, with a confirmed email
export const dynamic = 'force-dynamic';

export default async function ProtectedLayout({ children }: { children: React.ReactNode }) {
  await requireVerifiedUser('/ai-stamp-maker');
  return <>{children}</>;
}
