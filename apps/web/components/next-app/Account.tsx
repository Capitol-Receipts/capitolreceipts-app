'use client';
import { useEffect, useState } from 'react';
import { useAuth } from '../../lib/next-app/auth';
import { MemRow } from './Detail';
import { dbGet } from '../../lib/next-app/db';
import { ST } from '../../lib/next-app/format';
import { store } from '../../lib/next-app/store';
import type { Mem } from '../../lib/next-app/member';

const Chev = () => <svg viewBox="0 0 12 12" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M4.5 3 7.5 6 4.5 9" /></svg>;


function RepPicker() {
  const { saveHome, home } = useAuth();
  const [zip, setZip] = useState(() => store.get('zip', '') as string), [msg, setMsg] = useState('');
  const go = async () => {
    const v = zip.replace(/\D/g, '');
    if (v.length !== 5) return setMsg('Enter all 5 digits of your ZIP code.');
    setMsg('Looking up ' + v + '…');
    try {
      const r = await dbGet<{ state: string; districts: number[] | null }[]>(`zip_districts?zip=eq.${v}&select=state,districts`);
      if (r[0]) { saveHome(v, r[0].state, r[0].districts); setMsg(''); return; }
      const near = await dbGet<{ state: string }[]>(`zip_districts?zip=like.${v.slice(0, 3)}*&select=state&limit=300`);
      const c: Record<string, number> = {}; near.forEach((x) => { c[x.state] = (c[x.state] || 0) + 1; });
      const st = Object.entries(c).sort((a, b) => b[1] - a[1])[0];
      if (st) { saveHome(v, st[0], null); setMsg(''); } else setMsg('We couldn’t find that ZIP code. Check it, or pick your state below.');
    } catch { setMsg('Couldn’t reach the server. Check your connection and try again.'); }
  };
  return <div className="pick"><div className="ziprow"><input className="zipin" type="text" inputMode="numeric" maxLength={5} autoComplete="postal-code" placeholder="Your ZIP code" value={zip} onChange={(e) => setZip(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && go()} aria-label="ZIP code" /><button className="zipgo" onClick={go}>Find</button></div>
    <div className="zipmsg" role="status">{msg}</div>
    <details className="orstate" open={!zip && !!home}><summary>Or pick your state instead</summary><select className="select" aria-label="Your state" value={zip ? '' : home} onChange={(e) => { setZip(''); saveHome('', e.target.value, null); }}><option value="">Choose state</option>{Object.entries(ST).sort((a, b) => a[1].localeCompare(b[1])).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></details></div>;
}

export function MyRepsPage({ list }: { list: Mem[] }) {
  const { user, following, askSignIn, ready } = useAuth();
  const home = store.get('home', '') as string, dist = store.get('dist', []) as number[];
  const mine = home ? list.filter((m) => m.state === home && (m.chamber === 'Senate' || !dist?.length || dist.includes(+m.district || 0))).sort((a, b) => a.chamber === b.chamber ? (+a.district || 0) - (+b.district || 0) : a.chamber === 'Senate' ? -1 : 1) : [];
  const fol = following.map((id) => list.find((m) => m.id === id)).filter(Boolean) as Mem[];
  return (
    <div className="wrap"><div className="lbanner bg-capfull pghero"><h1>My Reps</h1></div>
      <section className="sec"><RepPicker /></section>
      {mine.length > 0 && <div className="sec"><div className="sh"><h2>Your representatives</h2></div><div className="group">{mine.map((m) => <MemRow key={m.id} m={m} />)}</div></div>}
      {ready && !user ? <section className="sec"><div className="group"><div className="empty">Sign in to save the people you follow.<br /><button className="abtn" style={{ marginTop: 12 }} onClick={() => askSignIn('in', 'Sign in to save your representatives and the people you follow.')}>Sign in</button></div></div></section>
        : <div className="sec"><div className="sh"><h2>Following</h2></div><div className="group">{fol.length ? fol.map((m) => <MemRow key={m.id} m={m} />) : <div className="empty">Tap Follow on any profile to keep them here.</div>}</div></div>}
    </div>
  );
}

export function AccountPage() {
  const { user, askSignIn, signOut, ready } = useAuth();
  const [sw, setSw] = useState<Record<string, boolean>>({ votes: true, trades: true, noms: true, elect: true });
  const [lang, setLang] = useState('en'); useEffect(() => { setLang(store.get('lang', 'en') as string); }, []);
  const rows: [string, string][] = [['votes', 'Votes by people I follow'], ['trades', 'New stock trade reports'], ['noms', 'New confirmations'], ['elect', 'Election reminders']];
  return (
    <div className="wrap"><div className="lbanner bg-white pghero"><h1>Account</h1></div>
      <div className="sec" style={{ marginTop: 16 }}>
        <div className="group">
          {ready && user ? <><div className="row plain" style={{ gridTemplateColumns: '1fr' }}><span>Signed in as <b>{user.email}</b></span></div><button className="row plain" style={{ gridTemplateColumns: '1fr auto' }} onClick={signOut}><span>Sign out</span><Chev /></button></>
            : <button className="row plain" style={{ gridTemplateColumns: '1fr auto' }} onClick={() => askSignIn('in')}><span>Sign in or create a free account</span><Chev /></button>}
        </div>
      </div>
      <div className="sec"><div className="plan"><span style={{ opacity: .75, fontSize: 14 }}>Free plan</span><b>Capitol Receipts Pro · $5.99/mo</b><span style={{ opacity: .85, fontSize: 15 }}>Instant alerts for anyone you follow, full trade histories, and state lawmakers.</span><button data-xpro="pro">Start 14-day free trial</button></div></div>
      <div className="sec"><div className="langseg" role="group" aria-label="Language"><button data-lang="en" aria-pressed={lang !== 'es'}>English</button><button data-lang="es" aria-pressed={lang === 'es'}>Español</button></div></div>
      <div className="sec"><div className="sh"><h2>Notify me about</h2></div><div className="group">{rows.map(([k, l]) => <label key={k} className="row plain" style={{ gridTemplateColumns: '1fr auto' }}><span>{l}</span><input className="sw" type="checkbox" checked={sw[k]} onChange={(e) => setSw({ ...sw, [k]: e.target.checked })} /></label>)}</div></div>
      <div className="sec"><div className="cap">Capitol Receipts is nonpartisan. Every official is measured with the same formulas, using public records only. It is made by Squared Away Labs LLC and isn’t affiliated with or endorsed by any government agency, party or campaign.</div></div>
    </div>
  );
}
