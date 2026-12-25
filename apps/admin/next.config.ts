import type { NextConfig } from 'next';

/**
 * Security headers for an internal admin tool: never framed, no referrer leakage, no sniffing,
 * no device APIs. (A nonce-based script CSP can follow once third-party scripts are added.)
 */
const securityHeaders = [
  { key: 'Content-Security-Policy', value: "frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'" },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'no-referrer' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), payment=()' },
  { key: 'X-Robots-Tag', value: 'noindex, nofollow' },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  reactStrictMode: true,
  // Shared Zod schemas / types are TypeScript sources inside the monorepo.
  transpilePackages: ['@abouelela/shared'],
  experimental: {
    // A visited page opens again from the browser's memory for two minutes. Every save clears it (revalidatePath).
    staleTimes: { dynamic: 120, static: 300 },
  },
  async headers() {
    return [
      { source: '/:path*', headers: securityHeaders },
      { source: '/shop-art/:file*', headers: [{ key: 'Cache-Control', value: 'public, max-age=86400, stale-while-revalidate=604800' }] },
    ];
  },
};

export default nextConfig;
