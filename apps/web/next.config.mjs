import { nextRoutes } from '@cr/config/next-routes';
// Handlers live in server/, not api/: Vercel would treat an api/ folder as separate functions and bypass Next.js.
const dir = new URL('.', import.meta.url).pathname;
const routes = nextRoutes(dir);

/** @type {import('next').NextConfig} */
export default {
  ...routes, // every URL, header and redirect from routes.json (the old vercel.json)
  transpilePackages: ['@cr/shared'],
  poweredByHeader: false,
  reactStrictMode: true,
  async redirects() {
    // Spanish entry points: /es and /es/ both 301 to the members hub.
    return [
      { source: '/es', destination: '/es/members', statusCode: 301 },
      { source: '/es/', destination: '/es/members', statusCode: 301 },
      ...(await routes.redirects()),
    ];
  },
  // files the API reads from disk at run time
  outputFileTracingIncludes: { '/': ['./app-shell/**'], '/go/[id]': ['./app-shell/**'], '/guides': ['./app-shell/**'], '/guides/[id]': ['./app-shell/**'], '/seo-page': ['./app-shell/**'], '/quizscore/[n]': ['./app-shell/**'], '/api/og': ['./server/_fonts/**'] },
  serverExternalPackages: ['@resvg/resvg-js', '@sentry/node'],
};
