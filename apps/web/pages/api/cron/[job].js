import crypto from 'node:crypto';
import { cronParams } from '@cr/shared';
import { jobs } from '../../../server/cron-jobs';

export const config = { maxDuration: 300 };

const safeEq = (a, b) => { const x = Buffer.from(a), y = Buffer.from(b); return x.length === y.length && crypto.timingSafeEqual(x, y); };

export default async function handler(req, res) {
  const secret = process.env.CRON_SECRET;
  const auth = req.headers.authorization || '';
  if (!secret || !safeEq(auth, 'Bearer ' + secret)) return res.status(401).json({ error: 'unauthorized' });
  if (!cronParams.safeParse(req.query).success) return res.status(400).json({ error: 'bad request' });
  const run = jobs[req.query.job];
  if (!run) return res.status(404).json({ error: 'unknown job' });
  const t0 = Date.now();
  try { const out = await run(); return res.status(200).json({ ok: true, job: req.query.job, ms: Date.now() - t0, ...out }); }
  catch (e) { console.error('cron ' + req.query.job + ' failed: ' + e.message); return res.status(500).json({ ok: false, job: req.query.job, error: e.message }); }
}
