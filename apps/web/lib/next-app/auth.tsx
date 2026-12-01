'use client';
import { createClient, type SupabaseClient, type User } from '@supabase/supabase-js';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { store } from './store';

const SB = { url: 'https://hxgckcriehvrolwnabpd.supabase.co', key: 'sb_publishable_jiwF5q1sFMuaGXLKg6FKAQ_3rCjcZ1J' };
export type Plan = { pro?: boolean; status?: string; trial_ends?: string; trial_used?: boolean; period_end?: string; billing?: boolean };
export type AuthMode = 'in' | 'up' | 'reset';
type Ctx = {
  saveHome: (zip: string, home: string, dist: number[] | null) => void; user: User | null; ready: boolean; plan: Plan | null; isPro: boolean; stocks: string[]; watch: (t: string) => void; unwatch: (t: string) => void; following: string[]; home: string;
  toggleFollow: (id: string) => void; isFollowing: (id: string) => boolean;
  askSignIn: (mode?: AuthMode, why?: string) => void; signOut: () => Promise<void>;
  client: SupabaseClient | null; sheet: { mode: AuthMode; why?: string } | null; closeSheet: () => void; setMode: (m: AuthMode) => void;
};
const C = createContext<Ctx>({ saveHome: () => {}, user: null, ready: false, plan: null, isPro: false, stocks: [], watch: () => {}, unwatch: () => {}, following: [], home: '', toggleFollow: () => {}, isFollowing: () => false, askSignIn: () => {}, signOut: async () => {}, client: null, sheet: null, closeSheet: () => {}, setMode: () => {} });
export const useAuth = () => useContext(C);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [client, setClient] = useState<SupabaseClient | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);
  const [following, setFollowing] = useState<string[]>([]);
  const [home, setHome] = useState('');
  const [plan, setPlan] = useState<Plan | null>(null), [stocks, setStocks] = useState<string[]>([]);
  const [sheet, setSheet] = useState<Ctx['sheet']>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const stateRef = useRef({ following: [] as string[], home: '' });
  stateRef.current = { following, home };

  useEffect(() => {
    const c = createClient(SB.url, SB.key, { auth: { persistSession: true, autoRefreshToken: true, storageKey: 'cr_auth', detectSessionInUrl: true } });
    setClient(c);
    const load = async (u: User | null) => {
      setUser(u);
      if (!u) { setFollowing([]); setHome(''); setPlan(null); setStocks([]); return; }
      c.rpc('my_plan').then(({ data }) => setPlan((data as Plan) || null));
      const r = await c.from('user_prefs').select('zip,home,dist,following,stocks').eq('user_id', u.id).maybeSingle();
      const local = store.get('following', [] as string[]);
      const merged = Array.from(new Set([...(r.data?.following || []), ...local]));
      setStocks((r.data as any)?.stocks || []);
      setFollowing(merged); setHome(r.data?.home || store.get('home', ''));
      if (local.length) { store.set('following', []); c.from('user_prefs').upsert({ user_id: u.id, following: merged, home: r.data?.home || null, zip: r.data?.zip || null, dist: r.data?.dist || null, updated_at: new Date().toISOString() }).then(() => {}); }
    };
    c.auth.getSession().then(({ data }) => load(data.session?.user || null)).finally(() => setReady(true));
    const { data: sub } = c.auth.onAuthStateChange((_e, s) => { const u = s?.user || null; setUser((p) => (p?.id === u?.id ? p : u)); if ((u?.id) !== undefined) load(u); else load(null); });
    return () => sub.subscription.unsubscribe();
  }, []);

  const save = useCallback((next: string[]) => {
    if (!client || !user) return;
    clearTimeout(timer.current);
    timer.current = setTimeout(() => { client.from('user_prefs').upsert({ user_id: user.id, following: next, home: stateRef.current.home || null, updated_at: new Date().toISOString() }).then(() => {}); }, 400);
  }, [client, user]);

  const saveStocks = useCallback((next: string[]) => { if (client && user) client.from('user_prefs').upsert({ user_id: user.id, stocks: next, updated_at: new Date().toISOString() }).then(() => {}); }, [client, user]);
  const watch = useCallback((t: string) => { const T = t.trim().toUpperCase(); if (!T) return; setStocks((p) => { if (p.includes(T)) return p; const n = [...p, T]; saveStocks(n); return n; }); }, [saveStocks]);
  const unwatch = useCallback((t: string) => setStocks((p) => { const n = p.filter((x) => x !== t); saveStocks(n); return n; }), [saveStocks]);
  const saveHome = useCallback((zip: string, h: string, dist: number[] | null) => { setHome(h); store.set('home', h); store.set('dist', dist || []); store.set('zip', zip); if (client && user) client.from('user_prefs').upsert({ user_id: user.id, zip: zip || null, home: h || null, dist: dist && dist.length ? dist : null, updated_at: new Date().toISOString() }).then(() => {}); }, [client, user]);
  const askSignIn = useCallback((mode: AuthMode = 'in', why?: string) => setSheet({ mode, why }), []);
  const toggleFollow = useCallback((id: string) => {
    if (!user) { setSheet({ mode: 'in', why: 'Sign in to follow people. You’ll see everyone you follow in one place, on any device.' }); return; }
    const next = stateRef.current.following.includes(id) ? stateRef.current.following.filter((x) => x !== id) : [...stateRef.current.following, id];
    setFollowing(next); save(next);
  }, [user, save]);
  const value = useMemo<Ctx>(() => ({
    saveHome, user, ready, plan, isPro: !!plan?.pro, stocks, watch, unwatch, following, home, toggleFollow, isFollowing: (id) => following.includes(id), askSignIn, client,
    signOut: async () => { await client?.auth.signOut(); setUser(null); setFollowing([]); },
    sheet, closeSheet: () => setSheet(null), setMode: (mode) => setSheet((s) => (s ? { ...s, mode } : s)),
  }), [saveHome, user, ready, plan, stocks, watch, unwatch, following, home, toggleFollow, askSignIn, client, sheet]);
  return <C.Provider value={value}>{children}</C.Provider>;
}
