/** @type {import('next').NextConfig} */
const rules = (dev) => `default-src 'none'; script-src 'self' 'unsafe-inline'${dev ? " 'unsafe-eval'" : ''}; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src 'self' data: blob:; media-src 'self' blob:; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'`;
export default {
  output: 'standalone',
  turbopack: { root: import.meta.dirname },
  // Every address starts with /api/2027, files too. The app's offline copy skips /api, and its own /_next stays its own.
  assetPrefix: '/api/2027',
  reactStrictMode: false, // the games own the page once they start, so they start once
  poweredByHeader: false, compress: false /* Caddy does it */, devIndicators: false, images: { unoptimized: true }, cacheMaxMemorySize: 4 * 1024 * 1024,
  experimental: { isrFlushToDisk: false, preloadEntriesOnStart: false },
  outputFileTracingExcludes: { '*': ['private/**', 'data/**', 'shots/**', 'test/**', 'deploy/**', 'node_modules/sharp/**', 'node_modules/@img/**'] },
  headers: async () => [{ source: '/:path*', headers: Object.entries({ 'Content-Security-Policy': rules(process.env.NODE_ENV === 'development'), 'X-Content-Type-Options': 'nosniff', 'X-Robots-Tag': 'noindex', 'Referrer-Policy': 'no-referrer', 'Permissions-Policy': 'microphone=(self), camera=(), geolocation=()', 'Strict-Transport-Security': 'max-age=31536000' }).map(([key, value]) => ({ key, value })) }],
};
