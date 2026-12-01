'use client';
// Corrections log with a mistake-report form, and Browse everything (ports of trust.js and simple.js browseAll).
import { useEffect, useState, type FormEvent } from 'react';
import { dbGet } from '../../lib/next-app/db';
import { fmtISO } from '../../lib/next-app/format';
import { useAuth } from '../../lib/next-app/auth';
import { Env } from './Detail';
import { Shell } from './Detail9';
import { Chev } from './MemberTabs';

const SB = { url: 'https://hxgckcriehvrolwnabpd.supabase.co', key: 'sb_publishable_jiwF5q1sFMuaGXLKg6FKAQ_3rCjcZ1J' };

function ReportForm() {
  const { user } = useAuth();
  const [done, setDone] = useState(false), [out, setOut] = useState<{ t: string; ok?: boolean }>({ t: '' });
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget); const msg = String(f.get('msg') || '').trim(), page = String(f.get('page') || '').trim(), email = String(f.get('email') || '').trim();
    if (msg.length < 5) return setOut({ t: 'Tell us a little more about what looks wrong.' });
    if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return setOut({ t: 'That email address doesn’t look right.' });
    setOut({ t: 'Sending…', ok: true });
    try {
      const r = await fetch(SB.url + '/rest/v1/reports', { method: 'POST', headers: { apikey: SB.key, Authorization: 'Bearer ' + SB.key, 'Content-Type': 'application/json', Prefer: 'return=minimal' }, body: JSON.stringify({ page: (page + ' · ' + location.search).slice(0, 200), message: msg, email: email || null }) });
      if (!r.ok) throw new Error(String(r.status));
      setDone(true);
    } catch { setOut({ t: 'That didn’t go through. Try again in a moment.' }); }
  };
  if (done) return <p className="authwhy"><b>Thanks.</b> We read every report and list confirmed fixes on this page.</p>;
  return <form className="authform" onSubmit={submit} noValidate>
    <p className="authwhy">Tell us what looks wrong. Include what you think it should say and, if you can, a link to the public record.</p>
    <label className="af">Page<input name="page" type="text" maxLength={200} defaultValue="" /></label>
    <label className="af">What's wrong<textarea name="msg" rows={5} maxLength={3000} required style={{ font: 'inherit', fontSize: 17, padding: '13px 14px', borderRadius: 12, border: '1px solid var(--hair)', background: 'var(--surface)', color: 'var(--ink)' }} /></label>
    <label className="af">Your email (optional, if you'd like a reply)<input name="email" type="email" autoComplete="email" defaultValue={user?.email || ''} /></label>
    <div className={'amsg' + (out.ok ? ' ok' : '')} role="status">{out.t}</div>
    <button className="abtn" type="submit">Send report</button></form>;
}

export function CorrectionsPage({ env }: { env: Env }) {
  const [list, setList] = useState<any[] | null>(null), [upd, setUpd] = useState<string | null>(null), [rep, setRep] = useState(false);
  useEffect(() => {
    dbGet<any[]>('corrections?select=fixed_on,page,what,before,after&order=fixed_on.desc&limit=200').then(setList).catch(() => setList([]));
    dbGet<{ value: any }[]>('app_meta?select=key,value&key=eq.updated').then((r) => setUpd(r[0]?.value?.at || null)).catch(() => {});
  }, []);
  return <Shell title="Corrections" bg="bg-white" env={env} sub="When we get something wrong, we fix it and list it here. Every number comes from public records; mistakes usually come from how we matched or read a record.">
    <section className="sec"><div className="group">
      <div className="row kv"><span className="k">Last data refresh</span><span className="v">{upd ? new Date(upd).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '—'}</span></div>
      <button className="row plain" onClick={() => setRep(!rep)} style={{ gridTemplateColumns: '1fr auto' }}><span><span className="t">Report a mistake</span><br /><span className="s">Tell us what looks wrong and where</span></span><Chev /></button>
      <button className="row plain" data-xpro="sources" style={{ gridTemplateColumns: '1fr auto' }}><span><span className="t">Where our data comes from</span></span><Chev /></button></div></section>
    {rep && <section className="sec"><div className="group pad"><ReportForm /></div></section>}
    <section className="sec"><div className="sh"><h2>Fixed</h2></div>
      {!list ? <div className="calm">Loading…</div> : list.length ? <div className="group">{list.map((c, i) => <div key={i} className="row plain" style={{ gridTemplateColumns: '1fr', cursor: 'default' }}><span><span className="s">{fmtISO(c.fixed_on)}{c.page ? ' · ' + c.page : ''}</span><br /><span className="t">{c.what}</span>{c.before || c.after ? <><br /><span className="s">{c.before ? 'Was: ' + c.before : ''}{c.before && c.after ? ' · ' : ''}{c.after ? 'Now: ' + c.after : ''}</span></> : null}</span></div>)}</div> : <div className="calm">No corrections yet. If you spot one, please report it above.</div>}
    </section>
  </Shell>;
}

const ALL: [string, [string, string][]][] = [
  ['Congress', [['f:Congress', 'Everyone in Congress'], ['f:Senate', 'Senators'], ['f:House', 'House members'], ['party:D', 'Democrats'], ['party:R', 'Republicans'], ['party:I', 'Independents'], ['compare', 'Compare the parties'], ['caucuses', 'Caucuses'], ['committees', 'Committees'], ['ethics', 'House Ethics reviews'], ['elections', '2026 elections']]],
  ['Stock trades', [['rank:trades', 'Who trades the most'], ['stocks', 'Stocks Congress trades'], ['industries', 'Industries'], ['rank:comm', 'Trades tied to their committees'], ['perf', 'Stock picks vs the market'], ['radar', 'Conflict radar'], ['xtr', 'The President and cabinet']]],
  ['Money & lobbying', [['rank:raised', 'Biggest fundraisers'], ['rank:small', 'Most small-donor money'], ['rank:pac', 'Most PAC money'], ['pacs', 'PACs'], ['lobbying', 'Who spends most on lobbying'], ['companies', 'Companies'], ['rank:rev', 'Former staff now lobbying']]],
  ['Bills & votes', [['bills:lobbied', 'Most-lobbied bills'], ['bills:new', 'New laws this Congress'], ['bills:laws', 'Every law since 1947'], ['bills:veto', 'Vetoed bills'], ['bills:search', 'Find a bill'], ['rank:missed', 'Most votes missed'], ['rank:breaks', 'Breaks with their party most']]],
  ['Leaders & appointees', [['leaders:wh', 'President & Vice President'], ['leaders:cabinet', 'The Cabinet'], ['leaders:court', 'Supreme Court'], ['ncat:All', 'Everyone confirmed since 2025'], ['ncat:Cabinet', 'Cabinet'], ['ncat:Agency leaders', 'Agency leaders'], ['ncat:Judges', 'Judges'], ['ncat:Ambassadors', 'Ambassadors'], ['ncat:Prosecutors & marshals', 'Prosecutors & marshals']]],
  ['History', [['hist:members', 'Past members of Congress'], ['hist:apps', 'Past appointees'], ['hist:exec', 'Presidents & vice presidents'], ['judges', 'Federal judges'], ['hist:archive', 'From the archives']]],
  ['About', [['how', 'How we measure'], ['sources', 'Where the data comes from'], ['corrections', 'Corrections'], ['pro', 'Capitol Receipts Pro'], ['more', 'Account & settings']]],
];
export function BrowsePage({ env, onGo }: { env: Env; onGo: (g: string) => void }) {
  return <Shell title="Browse everything" bg="bg-capfull" env={env}>{ALL.map(([h, items]) => <section key={h} className="sec"><div className="sh"><h2>{h}</h2></div><div className="group">{items.map(([g, l]) => <button key={g} className="row plain" data-browse={g} onClick={() => onGo(g)} style={{ gridTemplateColumns: '1fr auto' }}><span className="t">{l}</span><Chev /></button>)}</div></section>)}</Shell>;
}
