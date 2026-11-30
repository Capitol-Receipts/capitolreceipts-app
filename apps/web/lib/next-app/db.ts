// Public reads go through our CDN-cached /api/db, same as the current app (app-shell/main.js).
const SB = { url: 'https://hxgckcriehvrolwnabpd.supabase.co', key: 'sb_publishable_jiwF5q1sFMuaGXLKg6FKAQ_3rCjcZ1J' };

/** Tables the CDN proxy doesn't serve (it answers 400 "not allowed") are read straight from Supabase with the public key. */
async function direct<T>(path: string): Promise<T> {
  const r = await fetch(`${SB.url}/rest/v1/${path}`, { headers: { apikey: SB.key, Authorization: 'Bearer ' + SB.key } });
  if (!r.ok) throw new Error(path.split('?')[0] + ' ' + r.status);
  return (await r.json()) as T;
}

export async function dbGet<T = any>(path: string): Promise<T> {
  for (let i = 0; ; i++) {
    try {
      const r = await fetch('/api/db?q=' + encodeURIComponent(path), { headers: { Accept: 'application/json' } });
      if (r.ok) return (await r.json()) as T;
      if (r.status === 400) return await direct<T>(path);
      if (r.status >= 400 && r.status < 500 && r.status !== 429) throw new Error(path.split('?')[0] + ' ' + r.status);
    } catch (e) {
      if (i >= 2) throw e;
    }
    await new Promise((f) => setTimeout(f, 600 * (i + 1)));
  }
}

/** Page through tables bigger than the API's 1,000-row limit. */
export async function dbAll<T = any>(path: string, size = 1000): Promise<T[]> {
  let out: T[] = [];
  for (let from = 0; ; from += size) {
    const rows = await dbGet<T[]>(`${path}&limit=${size}&offset=${from}`);
    out = out.concat(rows);
    if (rows.length < size) return out;
  }
}
