import type { NextConfig } from 'next';

// Address of the NestJS API as seen from the Next.js server. The browser never calls it
// directly: it calls same-origin `/api/*`, which keeps the session cookie first-party and
// avoids CORS (research R3).
const apiInternalUrl = process.env.API_INTERNAL_URL ?? 'http://localhost:4000';

const nextConfig: NextConfig = {
  poweredByHeader: false,
  rewrites() {
    return Promise.resolve([
      {
        source: '/api/:path*',
        destination: `${apiInternalUrl}/api/:path*`,
      },
    ]);
  },
};

export default nextConfig;
