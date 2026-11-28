/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // lets a production build be tested in its own folder while `npm run dev` keeps running
  distDir: process.env.NEXT_DIST_DIR || '.next',
  env: {
    NEXT_PUBLIC_API_URL: process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api',
  },
};

export default nextConfig;
