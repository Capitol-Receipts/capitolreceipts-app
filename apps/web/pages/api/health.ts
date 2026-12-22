import type { NextApiRequest, NextApiResponse } from 'next';

/* Uptime and smoke checks: answers 200 when the web app is serving requests. It makes no database or outside calls,
   so it stays fast and a slow database can't fail it (/api/db covers the data side). */
export default function handler(req: NextApiRequest, res: NextApiResponse) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.setHeader('Allow', 'GET, HEAD');
    return res.status(405).json({ ok: false, error: 'method not allowed' });
  }
  return res.status(200).json({
    ok: true,
    service: 'capitol-receipts-app',
    version: process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) || 'dev',
    time: new Date().toISOString(),
  });
}
