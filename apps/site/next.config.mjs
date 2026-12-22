import { nextRoutes } from '@cr/config/next-routes';
const dir = new URL('.', import.meta.url).pathname;
const routes = nextRoutes(dir);

/** @type {import('next').NextConfig} */
export default {
  ...routes, // every URL, header and redirect from routes.json (the old site/vercel.json)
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
};
