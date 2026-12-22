'use client';
import { useState, type FormEvent } from 'react';
import { useAuth } from '../../lib/next-app/auth';

const friendly = (m: string) => /Invalid login/i.test(m) ? 'That email and password don’t match.' : /not confirmed/i.test(m) ? 'Confirm your email first. Check your inbox for the link we sent.' : /already registered/i.test(m) ? 'There’s already an account with that email. Sign in instead.' : /rate limit/i.test(m) ? 'Too many tries. Wait a few minutes and try again.' : m;

export function AuthSheet() {
  const { sheet, closeSheet, setMode, client } = useAuth();
  const [msg, setMsg] = useState<{ t: string; ok?: boolean }>({ t: '' });
  const [busy, setBusy] = useState(false);
  if (!sheet) return null;
  const { mode, why } = sheet;
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget); const em = String(f.get('em') || '').trim(), pw = String(f.get('pw') || '');
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(em)) return setMsg({ t: 'Enter a valid email address.' });
    if (mode !== 'reset' && pw.length < 8) return setMsg({ t: 'Passwords need at least 8 characters.' });
    if (!client) return setMsg({ t: 'Sign-in isn’t available right now. Try again in a moment.' });
    setBusy(true); setMsg({ t: 'One moment…', ok: true });
    const back = location.origin + '/';
    try {
      if (mode === 'up') {
        const { data, error } = await client.auth.signUp({ email: em, password: pw, options: { emailRedirectTo: back } });
        if (error) throw error;
        if (data.session) { closeSheet(); return; }
        setMsg({ t: 'Almost done. We sent a link to ' + em + '. Open it to confirm your email, then sign in here.', ok: true });
      } else if (mode === 'reset') {
        const { error } = await client.auth.resetPasswordForEmail(em, { redirectTo: back });
        if (error) throw error;
        setMsg({ t: 'If there’s an account for ' + em + ', a reset link is on its way.', ok: true });
      } else {
        const { error } = await client.auth.signInWithPassword({ email: em, password: pw });
        if (error) throw error;
        closeSheet();
      }
    } catch (x) { setMsg({ t: friendly(String((x as Error).message || x)) }); }
    finally { setBusy(false); }
  };
  const sw = (m: 'in' | 'up' | 'reset') => { setMsg({ t: '' }); setMode(m); };
  return (
    <div className="sheet" onClick={(e) => { e.stopPropagation(); if (e.target === e.currentTarget) closeSheet(); }}>
      <div className="panel" role="dialog" aria-modal="true">
        <div className="grab" />
        <div className="ptop"><h3>{mode === 'up' ? 'Create your free account' : mode === 'reset' ? 'Reset your password' : 'Sign in'}</h3><button className="done" onClick={closeSheet}>Done</button></div>
        <form className="authform" onSubmit={submit} noValidate key={mode}>
          {why && <p className="authwhy">{why}</p>}
          <label className="af">Email<input name="em" type="email" autoComplete="email" autoFocus required /></label>
          {mode !== 'reset' && <label className="af">Password<input name="pw" type="password" autoComplete={mode === 'up' ? 'new-password' : 'current-password'} minLength={8} required /></label>}
          <div className={'amsg' + (msg.ok ? ' ok' : '')} role="status">{msg.t}</div>
          <button className="abtn" type="submit" disabled={busy}>{mode === 'up' ? 'Create account' : mode === 'reset' ? 'Email me a reset link' : 'Sign in'}</button>
          <div className="aswitch">{mode === 'in' ? <>New here? <button type="button" onClick={() => sw('up')}>Create a free account</button><br /><button type="button" onClick={() => sw('reset')}>Forgot your password?</button></> : <>Already have an account? <button type="button" onClick={() => sw('in')}>Sign in</button></>}</div>
          <p className="afine">A free account saves your representatives and the people you follow, on any device.</p>
          <p className="afine alegal"><a href="https://www.capitolreceipts.com/terms" target="_blank" rel="noopener">Terms of Service</a> · <a href="https://www.capitolreceipts.com/privacy" target="_blank" rel="noopener">Privacy Policy</a></p>
        </form>
      </div>
    </div>
  );
}
