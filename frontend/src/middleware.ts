import { NextResponse, type NextRequest } from 'next/server';

/**
 * First, cheap check for the protected pages: no session cookie at all → straight to log in.
 * It only looks at whether the cookie exists; the server layout of each page then asks the
 * backend whether the session is real and the email confirmed (see lib/server-auth.ts).
 */
const SESSION_COOKIES = ['stampdraw.session_token', '__Secure-stampdraw.session_token'];

export function middleware(req: NextRequest) {
  const here = req.nextUrl.pathname + req.nextUrl.search;
  if (!SESSION_COOKIES.some((n) => req.cookies.has(n))) {
    const url = req.nextUrl.clone();
    url.pathname = '/login';
    url.search = `?tab=login&next=${encodeURIComponent(here)}`;
    return NextResponse.redirect(url);
  }
  // pass the requested address on, so the layout can send people back to it after a redirect
  const h = new Headers(req.headers);
  h.set('x-stampdraw-path', here);
  return NextResponse.next({ request: { headers: h } });
}

export const config = {
  matcher: ['/account/:path*', '/editor/:path*', '/dashboard/:path*', '/interactive/:path*', '/ai-stamp-maker/:path*', '/ar-preview/:path*'],
};
