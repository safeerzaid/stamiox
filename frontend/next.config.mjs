/** @type {import('next').NextConfig} */

// The backend (Express). Browsers never call it directly: the website forwards /api/* and
// /uploads/* to it, so the login cookie belongs to the website's own domain (first-party,
// HttpOnly, SameSite=Lax). In production set BACKEND_ORIGIN to the backend's internal address.
const BACKEND_ORIGIN = (process.env.BACKEND_ORIGIN || 'http://localhost:5000').replace(/\/$/, '');

const nextConfig = {
  reactStrictMode: true,
  // lets a production build be tested in its own folder while `npm run dev` keeps running
  distDir: process.env.NEXT_DIST_DIR || '.next',
  env: {
    // same-origin API path; keep it "/api" (an absolute backend URL would bypass the cookie setup)
    NEXT_PUBLIC_API_URL: process.env.NEXT_PUBLIC_API_URL || '/api',
  },
  async rewrites() {
    return [
      { source: '/api/:path*', destination: `${BACKEND_ORIGIN}/api/:path*` },
      { source: '/uploads/:path*', destination: `${BACKEND_ORIGIN}/uploads/:path*` },
    ];
  },
};

export default nextConfig;
