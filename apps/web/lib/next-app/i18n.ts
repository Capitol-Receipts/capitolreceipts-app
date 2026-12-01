// Spanish: translate interface text after React renders (same dictionary and rules as the current app's i18n.js).
const MON: Record<string, string> = { Jan: 'ene', Feb: 'feb', Mar: 'mar', Apr: 'abr', May: 'may', Jun: 'jun', Jul: 'jul', Aug: 'ago', Sep: 'sept', Oct: 'oct', Nov: 'nov', Dec: 'dic' };
const MONL: Record<string, string> = { January: 'enero', February: 'febrero', March: 'marzo', April: 'abril', May: 'mayo', June: 'junio', July: 'julio', August: 'agosto', September: 'septiembre', October: 'octubre', November: 'noviembre', December: 'diciembre' };
const DATE_RX = '(?:(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec) \\d{1,2}, \\d{4}|(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)(?:uary|ruary|ch|il|e|y|ust|tember|ober|ember)? \\d{4})';
const PH: Record<string, string> = { e: '(.+?)', m: '(\\$[\\d.,]+[KMB]?)', d: '(' + DATE_RX + ')', p: '(-?\\d[\\d,]*(?:\\.\\d+)?%)', n: '(\\d[\\d,]*(?:\\.\\d+)?)' };
const esDate = (s: string) => { let m = s.match(/^(\w{3}) (\d{1,2}), (\d{4})$/); if (m && MON[m[1]]) return `${m[2]} ${MON[m[1]]} ${m[3]}`; m = s.match(/^(\w+) (\d{4})$/); if (m) return `${MONL[m[1]] || MON[m[1]] || m[1]} ${m[2]}`; return s; };

let EXACT: Map<string, string> | null = null;
let RX: { rx: RegExp; es: string; lit: string; len: number }[] = [];
let loading: Promise<void> | null = null;

export function loadEs(): Promise<void> {
  if (EXACT) return Promise.resolve();
  if (!loading) loading = fetch('/app/js/es_dict.js').then((r) => r.text()).then((t) => {
    const dict = new Function(t + ';return ES_DICT')() as Record<string, string>;
    EXACT = new Map(); RX = [];
    for (const [en, es] of Object.entries(dict)) {
      if (!es || es === en) continue;
      if (!/\{[emdpn]\}/.test(en)) { EXACT.set(en, es); continue; }
      const src = en.replace(/[.*+?^$()|[\]\\]/g, '\\$&').replace(/\{([emdpn])\}/g, (_, k) => PH[k]);
      const lit = en.split(/\{[emdpn]\}/).sort((a, b) => b.length - a.length)[0];
      if (lit.replace(/[^A-Za-z]/g, '').length < 3) continue;
      try { RX.push({ rx: new RegExp('^' + src + '$'), es, lit, len: en.length }); } catch { /* skip bad pattern */ }
    }
    RX.sort((a, b) => b.len - a.len);
  }).catch(() => { EXACT = new Map(); });
  return loading;
}
const esWord = (w: string) => { const c = w.charAt(0).toUpperCase() + w.slice(1); const t = EXACT!.get(w) || EXACT!.get(c); return t ? (w === c ? t : t.charAt(0).toLowerCase() + t.slice(1)) : null; };
const esPhrase = (v: string) => { const t = esWord(v); if (t) return t; const parts = v.split(/, | and /); if (parts.length < 2) return v; const tr = parts.map(esWord); if (tr.some((x) => !x)) return v; return (tr as string[]).slice(0, -1).join(', ') + ' y ' + tr.at(-1); };
export function esStr(raw: string): string | null {
  if (!EXACT) return null;
  const t = raw.replace(/\s+/g, ' ').trim(); if (!t || !/[A-Za-z]/.test(t)) return null;
  let out = EXACT.get(t) ?? null;
  if (out == null) for (const r of RX) {
    if (!t.includes(r.lit)) continue;
    const m = r.rx.exec(t); if (!m) continue;
    let i = 0; out = r.es.replace(/\{([emdpn])\}/g, (_, k) => { const v = m[1 + i++]; return v == null ? '' : k === 'd' ? esDate(v) : k === 'e' ? esPhrase(v) : v; });
    break;
  }
  if (out == null) return null;
  return (raw.match(/^\s*/)![0]) + out + (raw.match(/\s*$/)![0]);
}
export function translateRoot(root: Element) {
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, { acceptNode: (n) => { const p = n.parentElement; return p && !p.closest('script,style,svg,.notr,.logo') ? 1 : 2; } });
  const nodes: Node[] = []; while (w.nextNode()) nodes.push(w.currentNode);
  for (const n of nodes) { const v = esStr(n.nodeValue || ''); if (v != null && v !== n.nodeValue) n.nodeValue = v; }
  root.querySelectorAll('[placeholder],[aria-label],[title]').forEach((el) => ['placeholder', 'aria-label', 'title'].forEach((a) => { const v = el.getAttribute(a); if (!v) return; const t = esStr(v); if (t != null && t.trim() !== v) el.setAttribute(a, t.trim()); }));
}
/** Keep the page translated while React re-renders. Returns a stop function. */
export function watchSpanish(): () => void {
  document.documentElement.lang = 'es';
  let raf = 0; const pending = new Set<Element>();
  const flush = () => { raf = 0; obs.disconnect(); pending.forEach((el) => { if (el.isConnected) translateRoot(el); }); pending.clear(); obs.observe(document.body, cfg); };
  const cfg = { childList: true, subtree: true, characterData: true } as const;
  const obs = new MutationObserver((ms) => { for (const m of ms) { const el = m.target.nodeType === 1 ? (m.target as Element) : m.target.parentElement; if (el) pending.add(el); } if (!raf) raf = requestAnimationFrame(flush); });
  translateRoot(document.body); obs.observe(document.body, cfg);
  return () => { obs.disconnect(); cancelAnimationFrame(raf); document.documentElement.lang = 'en'; };
}
