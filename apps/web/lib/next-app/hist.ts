// Shared data for bills, lobbying, committees, history and appointees (ports hist.js / pages.js loaders).
import { dbAll, dbGet } from './db';
import { ST } from './format';

export const BTY: Record<string, string> = { hr: 'H.R.', s: 'S.', hjres: 'H.J.Res.', sjres: 'S.J.Res.', hres: 'H.Res.', sres: 'S.Res.', hconres: 'H.Con.Res.', sconres: 'S.Con.Res.' };
export const congLabel = (c: number) => { const s = 1787 + 2 * c; return `${s}–${String(s + 1).slice(2)}`; };
export const yrsTxt = (a: number, b?: number) => (b && b !== a ? `${a}–${b > 2026 ? 'now' : b}` : `${a}`);
export const ROLE_SHORT: Record<string, string> = { H: 'Rep.', S: 'Sen.', P: 'President', V: 'Vice President' };
export const bkParse = (k: string) => { const [c, ty, n] = k.split('-'); return { c: +c, ty, n: +n, label: `${BTY[ty] || ty} ${n}`, dk: ty.toUpperCase() + n }; };
const PCODE = (p?: string) => /^Democrat/.test(p || '') ? 'D' : /^Republican/.test(p || '') ? 'R' : /^Independent/.test(p || '') ? 'I' : 'N';
export const initialsOf = (n?: string) => { const w = (n || '').replace(/[,.]/g, '').split(/\s+/).filter((x) => /^[A-Z]/.test(x) && !/^(Jr|Sr|II|III|IV)$/.test(x)); return ((w[0] || '?')[0] + (w.length > 1 ? w[w.length - 1][0] : '')).toUpperCase(); };
export function billStatus(b: any[]): [string, string] {
  const ms = b[10] || {};
  if (ms.L || b[11]) return ['Became law', 'Yes']; if (ms.V) return ['Vetoed', 'No']; if (ms.P) return ['Sent to President', ''];
  if (ms.H && ms.S) return ['Passed both chambers', '']; if (ms.H) return ['Passed the House', '']; if (ms.S) return ['Passed the Senate', '']; return ['Introduced', 'off'];
}

export type Hist = { bills: Record<string, any[]>; people: any[]; apps: any[]; current: Record<string, any>; meta: any; control: any; kv: any[]; PK: string[]; pacs: any; HP: Record<string, any>; HA: Record<string, any>; billKeys: string[] };
export type Pages = { leaders: any; mc: any; issue: Record<string, string>; clients: Record<string, any>; firms: Record<string, any>; comm: Record<string, any>; ethics: any[] };

function prepPerson(p: any, current: boolean) {
  p.kind = current ? 'member' : 'past'; p.pc = PCODE(p.lp); p.initials = initialsOf(p.n);
  const cong = (p.t || []).filter((t: any[]) => t[0] === 'H' || t[0] === 'S');
  const span = new Set<number>(); cong.forEach((t: any[]) => { for (let y = t[1]; y < (t[2] || 2027); y++) span.add(y); });
  p.years = p.cd ? Math.floor(p.cd / 365.25) : span.size;
  p.chambers = [...new Set(cong.map((t: any[]) => t[0]))];
  p.states = [...new Set((p.t || []).map((t: any[]) => t[3]).filter(Boolean))];
  p.isExec = (p.t || []).some((t: any[]) => t[0] === 'P' || t[0] === 'V');
  p.firstY = p.fy || p.t?.[0]?.[1]; p.lastY = p.ly;
  p.search = (p.n + ' ' + (p.f || '') + ' ' + p.states.map((s: string) => s + ' ' + (ST[s] || '')).join(' ') + ' ' + [...new Set((p.t || []).map((t: any[]) => t[5]))].join(' ')).toLowerCase();
}
function prepApp(a: any) {
  a.kind = 'app'; a.pc = 'N'; a.initials = initialsOf(a.n);
  a.vote = a.sv?.length ? a.sv[a.sv.length - 1] : null;
  a.search = (a.n + ' ' + (a.ttl || '') + ' ' + (a.by || '') + ' ' + (a.off || []).map((o: any[]) => o[0]).join(' ')).toLowerCase();
}
const meta = async (keys: string[]) => Object.fromEntries((await dbGet<{ key: string; value: any }[]>(`app_meta?select=key,value&key=in.(${keys.join(',')})`)).map((r) => [r.key, r.value]));
const light = (kind: string) => dbGet<any>('rpc/get_light?kind=' + kind);

let hp: Promise<Hist> | null = null, pp: Promise<Pages> | null = null, np: Promise<any[]> | null = null;
export const loadHist = () => hp || (hp = (async () => {
  const [m, people, current, apps, bills, pacs] = await Promise.all([meta(['hist_control', 'hist_kv', 'hist_PK', 'hist_meta', 'hist_curApps']), light('people'), light('careers'), light('appointees'), light('bills'), light('pacs')]);
  const HP: Record<string, any> = {}, HA: Record<string, any> = {};
  people.forEach((p: any) => { prepPerson(p, false); HP[p.id] = p; });
  Object.values(current).forEach((p: any) => prepPerson(p, true));
  apps.forEach((a: any) => { prepApp(a); HA[a.id] = a; });
  return { control: m.hist_control, kv: m.hist_kv, PK: m.hist_PK, meta: m.hist_meta, people, current, apps, bills, pacs, HP, HA, billKeys: Object.keys(bills) };
})().catch((e) => { hp = null; throw e; }));
export const loadPages = () => pp || (pp = (async () => {
  const [m, clients, firms, comm, ethics] = await Promise.all([meta(['pages_leaders', 'pages_mc', 'pages_issue']), light('lobby_clients'), light('lobby_firms'), light('committees'), light('ethics')]);
  Object.entries(clients).forEach(([id, c]: [string, any]) => { c.id = id; });
  Object.entries(firms).forEach(([id, c]: [string, any]) => { c.id = id; });
  Object.entries(comm).forEach(([id, c]: [string, any]) => { c.id = id; });
  return { leaders: m.pages_leaders, mc: m.pages_mc, issue: m.pages_issue || {}, clients, firms, comm, ethics };
})().catch((e) => { pp = null; throw e; }));
export const loadNoms = () => np || (np = dbAll<{ data: any }>('nominations?select=data&order=ord').then((r) => r.map((x) => x.data)).catch((e) => { np = null; throw e; }));

/** Light records carry the headline fields; the full detail loads when a page opens (port of db.js ensureFull). */
const pendingFull: Record<string, Promise<boolean>> = {};
export function ensureFull(kind: 'people' | 'careers' | 'appointees' | 'bills' | 'pacs' | 'lobby_clients', id: string, target: any): Promise<boolean> {
  if (!target || target._full) return Promise.resolve(true);
  const k = kind + ':' + id;
  if (k in pendingFull) return pendingFull[k];
  const col = kind === 'bills' ? 'key' : 'id';
  return (pendingFull[k] = dbGet<{ detail: any }[]>(`${kind}?${col}=eq.${encodeURIComponent(id)}&select=detail`).then((rows) => {
    const d = rows[0]?.detail;
    if (d) {
      if (kind === 'bills') Object.entries(d).forEach(([i, v]) => { target[+i] = v; });
      else Object.assign(target, d);
      if (kind === 'people' || kind === 'careers') prepPerson(target, kind === 'careers');
      if (kind === 'appointees') prepApp(target);
    }
    target._full = true; delete pendingFull[k]; return true;
  }).catch(() => { delete pendingFull[k]; return false; }));
}

export type CoRow = { id: string; name: string; score: number; tickers: string[] | null; lob?: string; pac?: string; lobS?: string; pacT?: string; trN?: string };
let cop: Promise<{ rows: CoRow[]; byLob: Record<string, string>; byPac: Record<string, string>; byTick: Record<string, string> }> | null = null;
export const loadCompanies = () => cop || (cop = dbAll<CoRow>('companies?select=id,name,score,tickers,data->>lob,data->>pac,data->>lobS,data->>pacT,data->>trN&order=score.desc').then((rows) => {
  const byLob: Record<string, string> = {}, byPac: Record<string, string> = {}, byTick: Record<string, string> = {};
  rows.forEach((r) => { if (r.lob) byLob[r.lob] = r.id; if (r.pac) byPac[r.pac] = r.id; (r.tickers || []).forEach((t) => { if (!byTick[t]) byTick[t] = r.id; }); });
  return { rows, byLob, byPac, byTick };
}).catch((e) => { cop = null; throw e; }));
const cfull: Record<string, Promise<any>> = {};
export const loadCompany = (id: string) => cfull[id] || (cfull[id] = dbGet<{ data: any }[]>('companies?select=data&id=eq.' + encodeURIComponent(id)).then((r) => r[0]?.data || null));
