'use client';
import { useState } from 'react';
import { useAuth } from '../../lib/next-app/auth';
import { MemRow } from './Detail';
import type { Mem } from '../../lib/next-app/member';

const Chev = () => <svg viewBox="0 0 12 12" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M4.5 3 7.5 6 4.5 9" /></svg>;

export function MyRepsPage({ list }: { list: Mem[] }) {
  const { user, following, askSignIn, ready } = useAuth();
  const fol = following.map((id) => list.find((m) => m.id === id)).filter(Boolean) as Mem[];
  return (
    <div className="wrap"><div className="lbanner bg-capfull pghero"><h1>My Reps</h1></div>
      {ready && !user ? <section className="sec"><div className="group"><div className="empty">Sign in to save your representatives and the people you follow.<br /><button className="abtn" style={{ marginTop: 12 }} onClick={() => askSignIn('in', 'Sign in to save your representatives and the people you follow.')}>Sign in</button></div></div></section>
        : <div className="sec"><div className="sh"><h2>Following</h2></div><div className="group">{fol.length ? fol.map((m) => <MemRow key={m.id} m={m} />) : <div className="empty">Tap Follow on any profile to keep them here.</div>}</div></div>}
    </div>
  );
}

export function AccountPage() {
  const { user, askSignIn, signOut, ready } = useAuth();
  const [sw, setSw] = useState<Record<string, boolean>>({ votes: true, trades: true, noms: true, elect: true });
  const rows: [string, string][] = [['votes', 'Votes by people I follow'], ['trades', 'New stock trade reports'], ['noms', 'New confirmations'], ['elect', 'Election reminders']];
  return (
    <div className="wrap"><div className="lbanner bg-white pghero"><h1>Account</h1></div>
      <div className="sec" style={{ marginTop: 16 }}>
        <div className="group">
          {ready && user ? <><div className="row plain" style={{ gridTemplateColumns: '1fr' }}><span>Signed in as <b>{user.email}</b></span></div><button className="row plain" style={{ gridTemplateColumns: '1fr auto' }} onClick={signOut}><span>Sign out</span><Chev /></button></>
            : <button className="row plain" style={{ gridTemplateColumns: '1fr auto' }} onClick={() => askSignIn('in')}><span>Sign in or create a free account</span><Chev /></button>}
        </div>
      </div>
      <div className="sec"><div className="plan"><span style={{ opacity: .75, fontSize: 14 }}>Free plan</span><b>Capitol Receipts Pro · $5.99/mo</b><span style={{ opacity: .85, fontSize: 15 }}>Instant alerts for anyone you follow, full trade histories, and state lawmakers.</span><button onClick={() => (user ? null : askSignIn('up', 'Create an account to start your free trial.'))}>Start 14-day free trial</button></div></div>
      <div className="sec"><div className="sh"><h2>Notify me about</h2></div><div className="group">{rows.map(([k, l]) => <label key={k} className="row plain" style={{ gridTemplateColumns: '1fr auto' }}><span>{l}</span><input className="sw" type="checkbox" checked={sw[k]} onChange={(e) => setSw({ ...sw, [k]: e.target.checked })} /></label>)}</div></div>
      <div className="sec"><div className="cap">Capitol Receipts is nonpartisan. Every official is measured with the same formulas, using public records only. It is made by Squared Away Labs LLC and isn’t affiliated with or endorsed by any government agency, party or campaign.</div></div>
    </div>
  );
}
