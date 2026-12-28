import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { api, client, isPreview, plainError } from "./api";
import { ago, asOf, csv, day, dt, num, parseSpend, text, usd } from "./format";
import { NAV, TITLES, resolveView } from "./nav";

type Any = Record<string, any>;

const LOGO = (
  <svg viewBox="10 12 80 81" width="22" height="22" aria-hidden="true">
    <rect x="47" y="14" width="6" height="14" rx="3" fill="#C8323A" />
    <path d="M24 54 A26 26 0 0 1 76 54 Z" fill="#C8323A" />
    <rect x="18" y="57" width="64" height="6" rx="2" fill="#C8323A" />
    <rect x="24" y="66" width="6" height="16" rx="2" fill="#C8323A" />
    <rect x="38" y="66" width="6" height="16" rx="2" fill="#C8323A" />
    <rect x="56" y="66" width="6" height="16" rx="2" fill="#C8323A" />
    <rect x="70" y="66" width="6" height="16" rx="2" fill="#C8323A" />
    <rect x="12" y="84" width="76" height="7" rx="3" fill="currentColor" />
  </svg>
);

const ROLES = [["owner", "Owner"], ["admin", "Admin"], ["support", "Support"], ["marketing", "Marketing"], ["readonly", "Read only"]];
const TOPICS: Record<string, string> = { account: "Account or sign-in", billing: "Billing and Pro", alerts: "Alerts and emails", data: "A mistake in the data", app: "Something is not working", privacy: "Privacy or deleting data", other: "Something else" };

function planPill(u: Any) {
  if (u.suspended) return <span className="pill p-bad">Suspended</span>;
  if (u.plan === "comp" && u.pro) return <span className="pill p-comp">Comped Pro</span>;
  if (u.status === "trialing" && u.pro) return <span className="pill p-trial">Free week</span>;
  if (u.status === "past_due") return <span className="pill p-past">Past due</span>;
  if (u.pro) return <span className="pill p-pro">Pro {text(u.plan)}</span>;
  return <span className="pill p-free">Free</span>;
}

function Bars({ pairs, color }: { pairs: [string, number][]; color: string }) {
  if (!pairs.length || pairs.every((p) => !p[1])) return <div className="empty">No data yet.</div>;
  const W = 600, H = 140, n = pairs.length || 1, mx = Math.max(1, ...pairs.map((p) => p[1])), bw = W / n;
  return (
    <svg viewBox={`0 0 ${W} ${H + 8}`} preserveAspectRatio="none" role="img" aria-label="Chart">
      {[0.5, 1].map((f) => <line key={f} x1="0" x2={W} y1={H - H * f} y2={H - H * f} stroke="var(--line)" />)}
      {pairs.map((p, i) => {
        const h = (p[1] / mx) * (H - 8);
        return <rect key={p[0] + i} x={i * bw + 2} y={H - h} width={Math.max(2, bw - 4)} height={h} rx="2" fill={color}><title>{p[0]}: {p[1]}</title></rect>;
      })}
    </svg>
  );
}

export default function AdminApp() {
  const [preview, setPreview] = useState(false);
  const [ready, setReady] = useState(false);
  const [loginMsg, setLoginMsg] = useState("");
  const [me, setMe] = useState<Any | null>(null);
  const [view, setView] = useState("overview");
  const [collapsed, setCollapsed] = useState(false);
  const [drawerNav, setDrawerNav] = useState(false);
  const [toast, setToast] = useState("");
  const [badges, setBadges] = useState<Any>({});
  const [q, setQ] = useState("");
  const [hits, setHits] = useState<Any | null>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  const note = (t: string) => { setToast(t); setTimeout(() => setToast(""), 2800); };
  const go = (id: string) => {
    const v = resolveView(id);
    setView(v);
    setDrawerNav(false);
    history.replaceState(null, "", "#" + v);
    document.title = (TITLES[v]?.title || "Admin") + " · Capitol Receipts Admin";
  };

  const boot = useCallback(async () => {
    if (isPreview()) { setPreview(true); setMe({ email: "owner@example.com", role: "owner", keys: { STRIPE_LIVE: false } }); setReady(true); return; }
    setPreview(false);
    const sb = client();
    const { data: { session } } = await sb.auth.getSession();
    if (!session) { setReady(true); setMe(null); return; }
    try {
      const w = await api("me");
      setMe(w);
    } catch (e) {
      const msg = plainError((e as Error).message);
      await sb.auth.signOut();
      setMe(null);
      setLoginMsg(msg);
    }
    setReady(true);
  }, [preview]);

  useEffect(() => {
    const hash = location.hash || "";
    if (hash.startsWith("#sso=")) {
      const th = decodeURIComponent(hash.slice(5));
      history.replaceState(null, "", location.pathname + location.search);
      if (!preview) client().auth.verifyOtp({ token_hash: th, type: "magiclink" }).finally(() => boot());
      else boot();
    } else boot();
    const onHash = () => setView(resolveView(location.hash.slice(1)));
    onHash();
    addEventListener("hashchange", onHash);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "/" && !(e.target instanceof HTMLInputElement) && !(e.target instanceof HTMLTextAreaElement)) {
        e.preventDefault(); searchRef.current?.focus();
      }
    };
    addEventListener("keydown", onKey);
    if (!preview) client().auth.onAuthStateChange((ev) => { if (ev === "SIGNED_OUT") { window.dispatchEvent(new Event("sal-hub:session-expired")); setMe(null); } });
    return () => { removeEventListener("hashchange", onHash); removeEventListener("keydown", onKey); };
  }, [boot, preview]);

  useEffect(() => {
    if (!me) return;
    api("badges").then(setBadges).catch(() => {});
  }, [me, view]);

  useEffect(() => {
    if (q.trim().length < 2) { setHits(null); return; }
    const t = setTimeout(() => { api("search", { q: q.trim() }).then(setHits).catch(() => setHits({ users: [], support: [], signups: [], reports: [] })); }, 200);
    return () => clearTimeout(t);
  }, [q]);

  if (!ready) return <div className="login"><div className="card">Loading the admin portal.</div></div>;
  if (!me) return <Login msg={loginMsg} onDone={boot} />;

  const groups = [...new Set(NAV.map((n) => n.group))];
  const meta = TITLES[view];
  const live = me.keys?.STRIPE_LIVE;

  return (
    <div className="app">
      {drawerNav ? <div className="drawer-back" onClick={() => setDrawerNav(false)} /> : null}
      <nav className={"rail" + (collapsed ? " collapsed" : "") + (drawerNav ? " open" : "")} aria-label="Admin sections">
        <div className="brand">{LOGO}{collapsed ? null : <>Capitol Receipts <em>Admin</em></>}</div>
        <div className="nav-scroll">
          {groups.map((g) => (
            <div key={g}>
              {collapsed ? null : <div className="nav-group">{g}</div>}
              {NAV.filter((n) => n.group === g).map((n) => {
                const count = n.badge === "support" ? badges.support_open : n.badge === "reports" ? badges.reports_open : n.badge === "errors" ? badges.recent_errors : 0;
                return (
                  <button key={n.id} className="nav" aria-current={view === n.id ? "page" : undefined} onClick={() => go(n.id)}>
                    <span>{collapsed ? n.label.slice(0, 1) : n.label}</span>
                    {count ? <i>{count}</i> : null}
                  </button>
                );
              })}
            </div>
          ))}
        </div>
        <button className="collapse" onClick={() => setCollapsed((c) => !c)} aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}>{collapsed ? "»" : "« Collapse"}</button>
        <div className="me">{collapsed ? null : <>{me.email}<br />{text(me.role, "owner")}<br /></>}<button onClick={async () => { if (!preview) await client().auth.signOut(); setMe(null); }}>Sign out</button></div>
      </nav>
      <header className={"top" + (collapsed ? " collapsed" : "")}>
        <button className="btn ghost menu-btn" onClick={() => setDrawerNav((o) => !o)} aria-label="Open sections">Menu</button>
        <div className="crumb">{meta?.title}</div>
        <div className="search" style={{ position: "relative" }}>
          <input ref={searchRef} type="search" placeholder="Search people, support, sign-ups. Press /" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search" />
          {hits ? (
            <div className="card" style={{ position: "absolute", top: 44, left: 0, right: 0, zIndex: 15 }}>
              {(hits.users || []).map((u: Any) => <div key={u.id}><button className="btn ghost sm" onClick={() => { go("people"); setQ(""); setHits(null); location.hash = "people?id=" + u.id; }}>{u.email}</button></div>)}
              {(hits.support || []).map((s: Any) => <div key={"s" + s.id}><button className="btn ghost sm" onClick={() => { go("support"); setQ(""); }}>CR-{s.id} {s.email}</button></div>)}
              {!(hits.users || []).length && !(hits.support || []).length ? <div className="muted">No matches.</div> : null}
            </div>
          ) : null}
        </div>
        <span className="pill-env">{preview ? "Preview" : live ? "Live" : "Test mode"}</span>
        {badges.needs_you ? <button className="needs" onClick={() => go(badges.support_open ? "support" : "reports")}>{badges.needs_you} need you</button> : null}
      </header>
      <main className={"stage" + (collapsed ? " collapsed" : "")}>
        <Section view={view} role={me.role || "owner"} note={note} go={go} preview={preview} />
      </main>
      {toast ? <div className="toast" role="status" aria-live="polite">{toast}</div> : null}
    </div>
  );
}

function Login({ msg, onDone }: { msg: string; onDone: () => void }) {
  const [err, setErr] = useState(msg);
  return (
    <div className="login">
      <form onSubmit={async (e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        let id = String(fd.get("email") || "").trim().toLowerCase();
        if (!id.includes("@")) id += "@capitolreceipts.com";
        const { error } = await client().auth.signInWithPassword({ email: id, password: String(fd.get("password") || "") });
        if (error) { setErr(error.message); return; }
        onDone();
      }}>
        <div className="brand" style={{ color: "var(--ink)", padding: 0 }}>{LOGO}Capitol Receipts <em>Admin</em></div>
        <label>Username or email<input name="email" type="text" autoComplete="username" required /></label>
        <label>Password<input name="password" type="password" autoComplete="current-password" required /></label>
        <button className="btn" type="submit">Sign in</button>
        <div className="muted" style={{ color: "var(--bad)" }}>{err}</div>
        <div className="muted">Only approved admins can open this portal.</div>
      </form>
    </div>
  );
}

function Section({ view, role, note, go, preview }: { view: string; role: string; note: (t: string) => void; go: (v: string) => void; preview: boolean }) {
  const [data, setData] = useState<any>(null);
  const [err, setErr] = useState("");
  const [tick, setTick] = useState(0);
  const reload = () => setTick((n) => n + 1);
  const canWrite = role !== "readonly";

  useEffect(() => {
    let on = true;
    setData(null); setErr("");
    const load = async () => {
      if (view === "overview") return api("overview");
      if (view === "people") return { list: true };
      if (view === "signups") return api("signups");
      if (view === "follows") return api("follows", { limit: 50 });
      if (view === "billing") return api("billing");
      if (view === "updates" || view === "health") return api("jobs");
      if (view === "reports") return api("reports");
      if (view === "corrections") return api("corrections");
      if (view === "support") return api("support", { status: "all" });
      if (view === "communications") return Promise.all([api("emails"), api("announcements"), api("content")]).then(([emails, announcements, content]) => ({ emails, announcements, content }));
      if (view === "analytics") return Promise.all([api("analytics", { days: 30 }), api("marketing", { days: 30 })]).then(([analytics, marketing]) => ({ analytics, marketing }));
      if (view === "settings") return api("settings");
      if (view === "audit") return api("audit", { limit: 50 });
      if (view === "roadmap") return api("roadmap");
      return {};
    };
    load().then((d) => { if (on) setData(d); }).catch((e) => { if (on) setErr(plainError(e.message)); });
    return () => { on = false; };
  }, [view, tick]);

  const meta = TITLES[view];
  if (err) return <><Head meta={meta} /><div className="card errbox"><b>Could not load this page.</b><p className="muted">{err}</p><button className="btn" onClick={reload}>Retry</button></div></>;
  if (!data) return <><Head meta={meta} /><div className="card"><div className="skel" /><div className="skel" /><div className="skel" /></div></>;

  return (
    <>
      <Head meta={meta} />
      {view === "overview" && <Overview data={data} go={go} />}
      {view === "people" && <People role={role} note={note} preview={preview} />}
      {view === "signups" && <Signups rows={Array.isArray(data) ? data : []} note={note} />}
      {view === "follows" && <Follows data={data} />}
      {view === "billing" && <Billing data={data} role={role} note={note} reload={reload} preview={preview} />}
      {view === "updates" && <Updates data={data} role={role} note={note} reload={reload} preview={preview} jobsOnly={false} />}
      {view === "health" && <Updates data={data} role={role} note={note} reload={reload} preview={preview} jobsOnly />}
      {view === "reports" && <Reports rows={Array.isArray(data) ? data : []} note={note} reload={reload} go={go} canWrite={canWrite} />}
      {view === "corrections" && <Corrections rows={Array.isArray(data) ? data : []} note={note} reload={reload} canWrite={canWrite} />}
      {view === "support" && <Support rows={Array.isArray(data) ? data : []} note={note} reload={reload} canWrite={canWrite} />}
      {view === "communications" && <Comms data={data} role={role} note={note} reload={reload} />}
      {view === "analytics" && <Analytics data={data} role={role} note={note} reload={reload} />}
      {view === "settings" && <Settings data={data} role={role} note={note} reload={reload} />}
      {view === "audit" && <Audit data={data} />}
      {view === "roadmap" && <Roadmap data={data} note={note} reload={reload} canWrite={canWrite} />}
    </>
  );
}

function Head({ meta, action }: { meta?: { title: string; purpose: string }; action?: ReactNode }) {
  return <div className="page-head"><div><h1>{meta?.title}</h1><p className="sub">{meta?.purpose}</p></div>{action}</div>;
}

function Tile({ k, v, s, cls = "" }: { k: string; v: string; s?: string; cls?: string }) {
  return <div className={"tile " + cls}><span>{k}</span><b>{v}</b>{s ? <small>{s}</small> : null}</div>;
}

function Overview({ data, go }: { data: Any; go: (v: string) => void }) {
  const s = data.stats || {}, r = data.revenue || {};
  const down = (data.status || []).filter((x: Any) => !x.ok);
  const sig = (s.signups_by_day || []).map((p: any) => [p[0], p[1]] as [string, number]);
  return (
    <>
      {down.length ? <div className="card errbox" style={{ marginBottom: 14 }}><b>Down right now:</b> {down.map((x: Any) => x.label).join(", ")}</div> : null}
      <div className="tiles">
        <Tile k="Open support requests" v={num(s.support_open)} s="Answer from Support" cls={s.support_open ? "warn" : ""} />
        <Tile k="Accounts" v={num(s.users)} s={`${num(s.users_7d)} new this week`} />
        <Tile k="Signed in this week" v={num(s.active_7d)} s={`${num(s.confirmed)} confirmed emails`} />
        <Tile k="Pro now" v={num(s.pro)} s={`${num(s.paying)} paying, ${num(s.trialing)} in free trial, ${num(s.comp)} comped`} cls="hl" />
        <Tile k="Monthly revenue" v={r.configured && !r.error ? usd(r.mrr) : "Not available"} s={r.configured && !r.error ? `${usd(r.arr)} a year at this rate` : "Stripe is not reachable"} />
        <Tile k="Revenue, last 30 days" v={r.configured && !r.error ? usd(r.revenue_30d) : "Not available"} s={`${num(r.charges_30d)} payments`} />
        <Tile k="Open mistake reports" v={num(s.reports_open)} s={`${num(s.reports_total)} total`} />
        <Tile k="Following someone" v={num(s.following_users)} s={`${num(s.weekly_email_on)} get the weekly email`} />
      </div>
      <div className="grid2" style={{ marginTop: 14 }}>
        <div className="card chart"><b>New accounts, last 30 days</b><Bars pairs={sig} color="var(--blue)" /></div>
        <div className="card"><b>Needs you</b>
          <p><button className="btn ghost sm" onClick={() => go("support")}>{num(s.support_open)} open support requests</button></p>
          <p><button className="btn ghost sm" onClick={() => go("reports")}>{num(s.reports_open)} open mistake reports</button></p>
          <p><button className="btn ghost sm" onClick={() => go("billing")}>{num(s.past_due)} past due</button></p>
        </div>
      </div>
      <h2>Data</h2>
      <div className="card kv">
        <span>Records as of</span><b>{asOf(s.data_asof) || "Unknown"}</b>
        <span>Last database refresh</span><b>{s.data_updated?.at ? dt(s.data_updated.at) + " (" + ago(s.data_updated.at) + ")" : "Unknown"}</b>
        <span>Billing emails</span><b>{s.billing_emails_on ? "On" : "Off"}</b>
      </div>
      <h2>Recent changes</h2>
      <div className="tbl"><table><thead><tr><th>When</th><th>Who</th><th>What</th></tr></thead><tbody>
        {(data.recent || []).map((l: Any) => <tr key={l.id || l.at}><td>{dt(l.at)}</td><td>{text(l.admin)}</td><td>{text(l.action).replace(/_/g, " ")}</td></tr>)}
        {!(data.recent || []).length ? <tr><td colSpan={3} className="empty">No changes yet.</td></tr> : null}
      </tbody></table></div>
    </>
  );
}

function People({ role, note, preview }: { role: string; note: (t: string) => void; preview: boolean }) {
  const [q, setQ] = useState("");
  const [only, setOnly] = useState("all");
  const [includeTest, setIncludeTest] = useState(false);
  const [off, setOff] = useState(0);
  const [data, setData] = useState<any>(null);
  const [err, setErr] = useState("");
  const [open, setOpen] = useState<Any | null>(null);
  const limit = 50;
  const load = () => api("users", { q, only, offset: off, limit, include_test: includeTest }).then(setData).catch((e) => setErr(plainError(e.message)));
  useEffect(() => { load(); }, [q, only, off, includeTest]);
  useEffect(() => {
    const id = new URLSearchParams(location.hash.split("?")[1] || "").get("id");
    if (id) api("user_detail", { user_id: id }).then(setOpen).catch(() => {});
  }, []);
  if (err) return <div className="card errbox"><b>Could not load people.</b><p>{err}</p><button className="btn" onClick={load}>Retry</button></div>;
  if (!data) return <div className="card"><div className="skel" /><div className="skel" /></div>;
  return (
    <>
      <div className="bar">
        <input type="search" placeholder="Search by email" value={q} onChange={(e) => { setOff(0); setQ(e.target.value); }} aria-label="Search people" />
        <div className="seg">{[["all", "Everyone"], ["pro", "Pro"], ["trial", "Free week"], ["free", "Free"], ["past_due", "Past due"], ["comp", "Comped"]].map(([k, l]) => <button key={k} aria-pressed={only === k} onClick={() => { setOnly(k); setOff(0); }}>{l}</button>)}</div>
        <label className="muted"><input type="checkbox" checked={includeTest} onChange={(e) => setIncludeTest(e.target.checked)} /> Include test accounts</label>
        <button className="btn ghost" onClick={async () => {
          const rows: Any[] = []; let o = 0, tot = 1;
          while (o < tot && o < 5000) { const d = await api("users", { q, only, offset: o, limit: 200, include_test: includeTest }); rows.push(...d.rows); tot = d.total; o += 200; }
          csv(rows, ["email", "created_at", "plan", "status", "source", "following"], "capitol-receipts-people.csv");
          if (!preview) api("export_log", { kind: "people" }).catch(() => {});
        }}>Download CSV</button>
      </div>
      <div className="tbl"><table><thead><tr><th>Account</th><th>Plan</th><th>Source</th><th className="numc">Following</th><th>Weekly email</th></tr></thead><tbody>
        {(data.rows || []).map((u: Any) => (
          <tr key={u.id} className="click" onClick={() => api("user_detail", { user_id: u.id }).then(setOpen).catch((e) => note(plainError(e.message)))}>
            <td><b>{text(u.email)}</b>{u.confirmed ? "" : <> <span className="pill p-bad">Unconfirmed</span></>}<div className="muted">Joined {day(u.created_at)}. Last seen {ago(u.last_sign_in_at) || "never"}</div></td>
            <td>{planPill(u)}</td>
            <td>{text(u.source, "None")}</td>
            <td className="numc">{num(u.following)}</td>
            <td>{u.weekly_email ? "Yes" : "No"}</td>
          </tr>
        ))}
        {!(data.rows || []).length ? <tr><td colSpan={5} className="empty">No one matches. Try a different search.</td></tr> : null}
      </tbody></table></div>
      <div className="bar" style={{ marginTop: 12 }}>
        {off > 0 ? <button className="btn ghost" onClick={() => setOff(Math.max(0, off - limit))}>Newer</button> : null}
        {off + limit < data.total ? <button className="btn ghost" onClick={() => setOff(off + limit)}>Older</button> : null}
        <span className="muted">{data.total ? `${off + 1} to ${Math.min(off + limit, data.total)} of ${num(data.total)}` : ""}</span>
      </div>
      {open ? <PersonDrawer person={open} role={role} note={note} preview={preview} onClose={() => setOpen(null)} onChanged={() => { load(); api("user_detail", { user_id: open.id }).then(setOpen); }} /> : null}
    </>
  );
}

function PersonDrawer({ person, role, note, preview, onClose, onChanged }: { person: Any; role: string; note: (t: string) => void; preview: boolean; onClose: () => void; onChanged: () => void }) {
  const [tab, setTab] = useState("summary");
  const [reason, setReason] = useState("");
  const can = role === "owner" || role === "admin" || role === "support";
  const sub = person.subscription || {};
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    addEventListener("keydown", onKey); return () => removeEventListener("keydown", onKey);
  }, [onClose]);
  const run = async (action: string, body: Any, ok: string) => {
    if (preview) { note("Preview only. This action is not sent."); return; }
    try { await api(action, body); note(ok); onChanged(); } catch (e) { note(plainError((e as Error).message)); }
  };
  return (
    <>
      <div className="drawer-back" onClick={onClose} />
      <aside className="drawer" role="dialog" aria-modal="true" aria-label="Account detail">
        <header>
          <div><b>{text(person.email)}</b><div className="muted">{person.id}</div><div>{planPill({ ...person, ...sub, pro: person.pro })}</div></div>
          <button className="btn ghost sm" onClick={onClose}>Close</button>
        </header>
        <div className="body">
          <div className="tabs">{["summary", "follows", "billing", "support", "notes"].map((t) => <button key={t} aria-selected={tab === t} onClick={() => setTab(t)}>{t[0].toUpperCase() + t.slice(1)}</button>)}</div>
          {tab === "summary" && <div className="kv">
            <span>Joined</span><b>{dt(person.created_at)}</b>
            <span>Last sign-in</span><b>{dt(person.last_sign_in_at) || "Never"}</b>
            <span>Email confirmed</span><b>{person.confirmed ? "Yes" : "No"}</b>
            <span>Home</span><b>{text(person.prefs?.home || person.home, "Not set")}</b>
          </div>}
          {tab === "follows" && <div>
            <p>Following: {(person.prefs?.following || []).join(", ") || "Nobody yet."}</p>
            <p>Stocks: {(person.prefs?.stocks || []).join(", ") || "None."}</p>
            <p>Bills: {(person.prefs?.bills || []).join(", ") || "None."}</p>
            <p>Weekly email: {person.prefs?.alerts?.email ? "On" : "Off"}</p>
          </div>}
          {tab === "billing" && <div className="kv">
            <span>Plan</span><b>{text(sub.plan, "Free")}</b>
            <span>Status</span><b>{text(sub.status, "None")}</b>
            <span>Source</span><b>{text(sub.source, "None")}</b>
            <span>Period end</span><b>{dt(sub.period_end) || "None"}</b>
            {sub.stripe_customer ? <><span>Stripe</span><b><a href={"https://dashboard.stripe.com/customers/" + sub.stripe_customer} target="_blank" rel="noopener">Open customer</a></b></> : null}
          </div>}
          {tab === "support" && ((person.support || []).length ? (person.support || []).map((s: Any) => <div key={s.id} className="card" style={{ marginBottom: 8 }}><b>CR-{s.id}</b> {text(s.status)}<p>{text(s.message)}</p></div>) : <div className="empty">No support threads for this account.</div>)}
          {tab === "notes" && <>
            {(person.notes || []).map((n: Any) => <div key={n.id} className="card" style={{ marginBottom: 8 }}><div className="muted">{n.admin} · {dt(n.created_at)}</div>{n.body}</div>)}
            {can ? <form onSubmit={(e) => { e.preventDefault(); const fd = new FormData(e.currentTarget); run("user_note", { user_id: person.id, body: fd.get("body") }, "Note saved."); }}><textarea name="body" required placeholder="Add a note" /><button className="btn sm" type="submit">Save note</button></form> : null}
          </>}
          {can ? <div style={{ marginTop: 16, display: "grid", gap: 8 }}>
            <label>Reason for account changes<input type="text" value={reason} onChange={(e) => setReason(e.target.value)} /></label>
            {sub.plan === "comp" && person.pro ? <button className="btn ghost" onClick={() => run("user_uncomp", { user_id: person.id, reason }, "Comped Pro removed.")}>Remove comp</button>
              : !person.pro ? <button className="btn" onClick={() => run("user_comp", { user_id: person.id, months: 1, reason }, "Pro granted for 1 month.")}>Comp Pro for 1 month</button> : null}
            <button className="btn ghost" onClick={() => run("user_reset", { user_id: person.id }, "Password reset email sent.")}>Send reset</button>
            {person.suspended ? <button className="btn ghost" onClick={() => run("user_unsuspend", { user_id: person.id, reason }, "Account restored.")}>Unsuspend</button>
              : <button className="btn ghost" onClick={() => { if (confirm("Suspend " + person.email + "? They will not be able to sign in.")) run("user_suspend", { user_id: person.id, reason }, "Account suspended."); }}>Suspend</button>}
            <div className="danger">
              <button className="btn red" onClick={() => {
                const typed = prompt("Type the account email to delete it.");
                if (typed) run("user_delete", { user_id: person.id, confirm: typed, reason }, "Account deleted.");
              }}>Delete account</button>
            </div>
          </div> : null}
        </div>
      </aside>
    </>
  );
}

function Signups({ rows, note }: { rows: Any[]; note: (t: string) => void }) {
  const list = Array.isArray(rows) ? rows : [];
  return <>
    <div className="bar"><button className="btn ghost" onClick={() => { csv(list, ["created_at", "kind", "email", "name", "org", "team_size", "note"], "capitol-receipts-signups.csv"); note("CSV downloaded."); }}>Download CSV</button></div>
    <div className="tbl"><table><thead><tr><th>Date</th><th>Type</th><th>Email</th><th>Name</th><th>Organization</th><th>Note</th></tr></thead><tbody>
      {list.map((s) => <tr key={s.id}><td>{day(s.created_at)}</td><td><span className="pill p-free">{text(s.kind)}</span></td><td><a href={"mailto:" + s.email}>{s.email}</a></td><td>{text(s.name)}</td><td>{text(s.org)}</td><td className="muted">{text(s.note)}</td></tr>)}
      {!list.length ? <tr><td colSpan={6} className="empty">No sign-ups yet. Marketing form requests will land here.</td></tr> : null}
    </tbody></table></div>
  </>;
}

function Follows({ data }: { data: Any }) {
  const [open, setOpen] = useState<Any | null>(null);
  return <>
    <div className="tiles" style={{ marginBottom: 14 }}>
      <Tile k="Following someone" v={num(data.following_users)} />
      <Tile k="Weekly email on" v={num(data.weekly_email_on)} />
    </div>
    <div className="tbl"><table><thead><tr><th>Account</th><th className="numc">Following</th><th className="numc">Stocks</th><th className="numc">Bills</th><th>Weekly email</th><th>Last alert</th></tr></thead><tbody>
      {(data.rows || []).map((r: Any) => <tr key={r.id || r.user_id} className="click" onClick={() => api("follow_detail", { user_id: r.id || r.user_id }).then(setOpen)}>
        <td>{text(r.email)}</td><td className="numc">{num(r.following_n ?? (r.following || []).length)}</td><td className="numc">{num(r.stocks_n ?? (r.stocks || []).length)}</td><td className="numc">{num(r.bills_n ?? (r.bills || []).length)}</td><td>{r.weekly_email ? "Yes" : "No"}</td><td>{dt(r.last_alert) || "Never"}</td>
      </tr>)}
      {!(data.rows || []).length ? <tr><td colSpan={6} className="empty">Nobody is following anyone yet.</td></tr> : null}
    </tbody></table></div>
    {open ? <><div className="drawer-back" onClick={() => setOpen(null)} /><aside className="drawer" role="dialog" aria-modal="true"><header><b>{text(open.email)}</b><button className="btn ghost sm" onClick={() => setOpen(null)}>Close</button></header><div className="body">
      <p>Following: {(open.prefs?.following || []).join(", ") || "Nobody."}</p>
      <p>Stocks: {(open.prefs?.stocks || []).join(", ") || "None."}</p>
      <p>Bills: {(open.prefs?.bills || []).join(", ") || "None."}</p>
    </div></aside></> : null}
  </>;
}

function Billing({ data, role, note, reload, preview }: { data: Any; role: string; note: (t: string) => void; reload: () => void; preview: boolean }) {
  const r = data.revenue || {};
  const canBill = role === "owner" || role === "admin";
  if (!r.configured) return <div className="wait">Waiting on: Stripe secret key (owner). Billing numbers stay hidden until the key is set.</div>;
  if (r.error) return <div className="card errbox"><b>Stripe did not answer.</b><p className="muted">{text(r.error)}</p></div>;
  return <>
    {!r.live ? <div className="wait">Stripe is in test mode. Live charges are not running.</div> : null}
    <div className="tiles">
      <Tile k="Monthly revenue" v={usd(r.mrr)} s={`${usd(r.arr)} a year`} cls="hl" />
      <Tile k="Paying subscriptions" v={num(r.active)} />
      <Tile k="In free trial" v={num(r.trialing)} />
      <Tile k="Set to cancel" v={num(r.canceling)} />
      <Tile k="Last 30 days" v={usd(r.revenue_30d)} s={`${num(r.charges_30d)} payments, ${usd(r.refunds_30d)} refunded`} />
      <Tile k="Failed payments" v={num(r.failed_30d)} cls={r.failed_30d ? "bad" : ""} />
    </div>
    <h2>Where Pro comes from</h2>
    <div className="card kv">
      <span>Stripe</span><b>{num(data.sources?.stripe)}</b>
      <span>App Store</span><b>{num(data.sources?.app_store)}</b>
      <span>Google Play</span><b>{num(data.sources?.play_store)}</b>
      <span>Comped</span><b>{num(data.sources?.comp)}</b>
    </div>
    {!data.revenuecat?.android_key ? <div className="wait" style={{ marginTop: 14 }}>Waiting on: RevenueCat Android key (owner). Pro cannot be bought on Android until that key is set.</div> : null}
    <h2>Plans</h2>
    <div className="tbl"><table><thead><tr><th>Plan</th><th>Price</th><th>Lookup key</th></tr></thead><tbody>
      {(data.plans || []).map((p: Any) => <tr key={p.lookup}><td>{p.name}</td><td>{p.price}</td><td>{p.lookup}</td></tr>)}
    </tbody></table></div>
    <p className="muted">Changing live prices needs the owner’s OK. This portal does not change them.</p>
    <h2>Recent payments</h2>
    <div className="tbl"><table><thead><tr><th>Date</th><th>Customer</th><th className="numc">Amount</th><th>Note</th><th></th></tr></thead><tbody>
      {(r.recent || []).map((c: Any) => <tr key={c.id || c.at}><td>{dt((c.at || 0) * (c.at < 1e12 ? 1000 : 1))}</td><td>{text(c.email, "Unknown")}</td><td className="numc">{usd(c.amount)}</td><td>{c.refunded ? <span className="pill p-bad">Refunded</span> : text(c.desc)}</td>
        <td>{canBill && c.id && !c.refunded ? <button className="btn sm ghost" onClick={async () => {
          const reason = prompt("Reason for refunding " + usd(c.amount) + " to " + (c.email || "this customer") + "?");
          if (!reason) return;
          if (!confirm("Refund " + usd(c.amount) + "? This moves real money if Stripe is live.")) return;
          if (preview) { note("Preview only. Refunds are not sent."); return; }
          try { await api("refund", { charge_id: c.id, reason, confirm: true }); note("Refund sent."); reload(); } catch (e) { note(plainError((e as Error).message)); }
        }}>Refund</button> : null}</td></tr>)}
      {!(r.recent || []).length ? <tr><td colSpan={5} className="empty">No payments in the last 30 days.</td></tr> : null}
    </tbody></table></div>
    <h2>Subscriptions on file</h2>
    <div className="tbl"><table><thead><tr><th>Account</th><th>Plan</th><th>Source</th><th>Status</th><th></th></tr></thead><tbody>
      {(data.subscriptions || []).map((s: Any) => <tr key={s.user_id || s.id}><td>{text(s.user_id || s.email)}</td><td>{text(s.plan)}</td><td>{text(s.source)}</td><td>{text(s.status)}</td>
        <td>{canBill && s.stripe_sub ? <button className="btn sm ghost" onClick={async () => {
          const reason = prompt("Reason for canceling this subscription?");
          if (!reason || !confirm("Cancel this Stripe subscription at period end?")) return;
          if (preview) { note("Preview only."); return; }
          try { await api("cancel_subscription", { subscription_id: s.stripe_sub, at_period_end: true, reason, confirm: true }); note("Cancellation scheduled."); reload(); } catch (e) { note(plainError((e as Error).message)); }
        }}>Cancel</button> : null}</td></tr>)}
    </tbody></table></div>
  </>;
}

function Updates({ data, role, note, reload, preview, jobsOnly }: { data: Any; role: string; note: (t: string) => void; reload: () => void; preview: boolean; jobsOnly: boolean }) {
  const can = role === "owner" || role === "admin";
  const rerun = async (job: string, label: string) => {
    if (!confirm("Rerun " + label + "?")) return;
    if (preview) { note("Preview only. Jobs are not started."); return; }
    try { await api("job_rerun", { job, confirm: true }); note(label + " started."); reload(); } catch (e) { note(plainError((e as Error).message)); }
  };
  return <>
    {!data.github ? <div className="wait">Waiting on: GitHub token that can start workflows (owner). Daily data update reruns stay off until GH_ADMIN_TOKEN is set. Cache, sitemap, uptime, and metrics can still run.</div> : null}
    {!jobsOnly ? <>
      <div className="card kv">
        <span>Last database refresh</span><b>{data.meta?.updated?.at ? dt(data.meta.updated.at) : "Unknown"}</b>
        <span>Records as of</span><b>{asOf(data.meta?.as_of) || "Unknown"}</b>
        <span>Latest metrics rollup</span><b>{dt(data.meta?.metrics_latest) || "Unknown"}</b>
      </div>
      <h2>Cache copies</h2>
      <div className="tbl"><table><thead><tr><th>Kind</th><th>Updated</th></tr></thead><tbody>
        {(data.meta?.cache || []).map((c: Any) => <tr key={c.kind}><td>{c.kind}</td><td>{dt(c.updated_at)}</td></tr>)}
        {!(data.meta?.cache || []).length ? <tr><td colSpan={2} className="empty">No cache rows yet.</td></tr> : null}
      </tbody></table></div>
    </> : null}
    <h2>Uptime</h2>
    <div className="tbl"><table><thead><tr><th>Service</th><th>Status</th><th>Response</th><th>Last check</th></tr></thead><tbody>
      {(data.meta?.status || []).map((x: Any) => <tr key={x.service}><td>{text(x.label)}</td><td>{x.ok ? <span className="pill p-pro">Up</span> : <span className="pill p-bad">Down</span>}</td><td>{x.last_ms != null ? x.last_ms + " ms" : ""}</td><td>{ago(x.checked_at)}</td></tr>)}
    </tbody></table></div>
    <h2>Daily update runs</h2>
    <div className="tbl"><table><thead><tr><th>Job</th><th>Result</th><th>Started</th></tr></thead><tbody>
      {(data.runs || []).map((w: Any) => <tr key={w.id || w.at}><td>{w.url ? <a href={w.url} target="_blank" rel="noopener">{w.name}</a> : w.name}</td><td>{w.status !== "completed" ? "Running" : text(w.conclusion)}</td><td>{dt(w.at)}</td></tr>)}
      {!(data.runs || []).length ? <tr><td colSpan={3} className="empty">Could not reach GitHub, or no runs yet.</td></tr> : null}
    </tbody></table></div>
    <h2>Schedule</h2>
    <div className="tbl"><table><thead><tr><th>Job</th><th>Where</th><th>When</th></tr></thead><tbody>
      {(data.schedule || []).map((j: Any) => <tr key={j.name}><td>{j.name}</td><td>{j.where}</td><td>{j.when}</td></tr>)}
    </tbody></table></div>
    {can ? <div className="bar" style={{ marginTop: 14 }}>
      <button className="btn" disabled={!data.github} onClick={() => rerun("daily-update", "daily data update")}>Rerun daily update</button>
      <button className="btn ghost" onClick={() => rerun("cache-warm", "cache warm")}>Warm cache</button>
      <button className="btn ghost" onClick={() => rerun("sitemap-warm", "sitemap warm")}>Warm sitemaps</button>
      <button className="btn ghost" onClick={() => rerun("uptime", "uptime check")}>Run uptime check</button>
      <button className="btn ghost" onClick={() => rerun("metrics", "daily metrics")}>Refresh metrics</button>
    </div> : null}
  </>;
}

function Reports({ rows, note, reload, go, canWrite }: { rows: Any[]; note: (t: string) => void; reload: () => void; go: (v: string) => void; canWrite: boolean }) {
  const [f, setF] = useState("open");
  const list = (Array.isArray(rows) ? rows : []).filter((r) => f === "all" || r.status === f);
  return <>
    <div className="bar"><div className="seg">{["open", "resolved", "dismissed", "all"].map((k) => <button key={k} aria-pressed={f === k} onClick={() => setF(k)}>{k}</button>)}</div></div>
    {list.map((r) => <div className="card" key={r.id} style={{ marginBottom: 10 }}>
      <b>{text(r.page, "Unknown page")}</b> <span className="muted">{dt(r.created_at)}</span>
      <p>{text(r.message)}</p>
      {canWrite ? <div className="bar">
        {r.status === "open" ? <><button className="btn sm" onClick={() => go("corrections")}>Log correction</button>
          <button className="btn sm ghost" onClick={async () => { await api("report_update", { id: r.id, status: "resolved" }); note("Marked fixed."); reload(); }}>Mark fixed</button>
          <button className="btn sm ghost" onClick={async () => { await api("report_update", { id: r.id, status: "dismissed" }); note("Dismissed."); reload(); }}>Dismiss</button></>
          : <button className="btn sm ghost" onClick={async () => { await api("report_update", { id: r.id, status: "open" }); reload(); }}>Reopen</button>}
      </div> : null}
    </div>)}
    {!list.length ? <div className="card empty">Nothing here. When readers report a mistake, it lands here.</div> : null}
  </>;
}

function Corrections({ rows, note, reload, canWrite }: { rows: Any[]; note: (t: string) => void; reload: () => void; canWrite: boolean }) {
  const list = Array.isArray(rows) ? rows : [];
  return <>
    {canWrite ? <form className="card" style={{ display: "grid", gap: 10, marginBottom: 16 }} onSubmit={async (e) => {
      e.preventDefault(); const fd = new FormData(e.currentTarget);
      try { await api("correction_add", { fixed_on: fd.get("fixed_on"), page: fd.get("page"), what: fd.get("what"), before: fd.get("before"), after: fd.get("after") }); note("Correction published."); reload(); }
      catch (err) { note(plainError((err as Error).message)); }
    }}>
      <b>Log a correction</b>
      <label>Date fixed<input type="date" name="fixed_on" defaultValue={new Date().toISOString().slice(0, 10)} /></label>
      <label>Page<input type="text" name="page" required placeholder="Rep. name, stock trades" /></label>
      <label>What changed<textarea name="what" required /></label>
      <label>Before<input type="text" name="before" /></label>
      <label>After<input type="text" name="after" /></label>
      <button className="btn" type="submit">Publish correction</button>
    </form> : null}
    <div className="tbl"><table><thead><tr><th>Fixed</th><th>Page</th><th>What changed</th><th></th></tr></thead><tbody>
      {list.map((c) => <tr key={c.id}><td>{day(c.fixed_on)}</td><td>{text(c.page)}</td><td>{text(c.what)}</td><td>{canWrite ? <button className="btn sm ghost" onClick={async () => { if (confirm("Delete this correction from the public log?")) { await api("correction_delete", { id: c.id }); reload(); } }}>Delete</button> : null}</td></tr>)}
      {!list.length ? <tr><td colSpan={4} className="empty">No corrections logged yet.</td></tr> : null}
    </tbody></table></div>
  </>;
}

function Support({ rows, note, reload, canWrite }: { rows: Any[]; note: (t: string) => void; reload: () => void; canWrite: boolean }) {
  const [f, setF] = useState("open");
  const all = Array.isArray(rows) ? rows : [];
  const list = all.filter((r) => f === "all" || r.status === f);
  return <>
    <div className="bar"><div className="seg">{["open", "answered", "closed", "spam", "all"].map((k) => <button key={k} aria-pressed={f === k} onClick={() => setF(k)}>{k} ({k === "all" ? all.length : all.filter((r) => r.status === k).length})</button>)}</div></div>
    {list.map((r) => <div className="card" key={r.id} style={{ marginBottom: 10 }}>
      <b>CR-{r.id} · {TOPICS[r.topic] || r.topic}</b> <span className="muted">{dt(r.created_at)}</span>
      <div className="muted">{text(r.name)} <a href={"mailto:" + r.email}>{r.email}</a></div>
      <p style={{ whiteSpace: "pre-wrap" }}>{text(r.message)}</p>
      {(r.replies || []).map((x: Any, i: number) => <div key={i} className="muted">Reply by {x.by}: {x.text}</div>)}
      {canWrite && r.status !== "closed" && r.status !== "spam" ? <form onSubmit={async (e) => {
        e.preventDefault(); const fd = new FormData(e.currentTarget);
        try { await api("support_reply", { id: r.id, text: fd.get("text"), close: false }); note("Reply sent."); reload(); } catch (err) { note(plainError((err as Error).message)); }
      }}>
        <textarea name="text" required placeholder={"Write a reply. It is emailed to " + r.email} />
        <div className="bar">
          <button className="btn sm" type="submit">Send reply</button>
          <button className="btn sm ghost" type="button" onClick={async () => { await api("support_update", { id: r.id, status: "closed" }); reload(); }}>Close without reply</button>
          <button className="btn sm ghost" type="button" onClick={async () => { await api("support_spam", { id: r.id }); note("Marked as spam. The thread is kept."); reload(); }}>Mark spam</button>
        </div>
      </form> : null}
      {r.status === "closed" || r.status === "spam" ? <button className="btn sm ghost" onClick={async () => { await api("support_update", { id: r.id, status: "open" }); reload(); }}>Reopen</button> : null}
    </div>)}
    {!list.length ? <div className="card empty">Nothing here. New messages from Help and support land here.</div> : null}
  </>;
}

function Comms({ data, role, note, reload }: { data: Any; role: string; note: (t: string) => void; reload: () => void }) {
  const e = data.emails || {};
  const can = role === "owner" || role === "admin" || role === "marketing";
  return <>
    <div className="wait">Mass email to readers is held until the owner approves a send. You can still preview templates and read the send log.</div>
    <h2>Billing emails</h2>
    <div className="tbl"><table><thead><tr><th>Sent</th><th>Type</th></tr></thead><tbody>
      {(e.billing || []).map((b: Any, i: number) => <tr key={i}><td>{dt(b.sent_at)}</td><td>{text(b.kind)}</td></tr>)}
      {!(e.billing || []).length ? <tr><td colSpan={2} className="empty">None yet.</td></tr> : null}
    </tbody></table></div>
    <h2>Weekly updates</h2>
    <div className="tbl"><table><thead><tr><th>Last sent</th><th>Account</th></tr></thead><tbody>
      {(e.alerts || []).map((a: Any, i: number) => <tr key={i}><td>{dt(a.last_sent)}</td><td className="muted">{text(a.user_id).slice(0, 8)}</td></tr>)}
    </tbody></table></div>
    <h2>Delivered through Resend</h2>
    {(e.recent || []).length ? <div className="tbl"><table><thead><tr><th>When</th><th>To</th><th>Subject</th><th>Status</th></tr></thead><tbody>
      {e.recent.map((x: Any, i: number) => <tr key={i}><td>{dt(x.at)}</td><td>{text(x.to)}</td><td>{text(x.subject)}</td><td>{text(x.status, "sent")}</td></tr>)}
    </tbody></table></div> : <div className="card muted">{e.resend ? "No recent emails, or Resend’s list is not available on this plan." : "Waiting on: Resend API key (owner)."}</div>}
    <h2>Guides and public pages</h2>
    <div className="tbl"><table><thead><tr><th>Page</th><th></th></tr></thead><tbody>
      {(data.content?.guides || []).map((g: Any) => <tr key={g.slug}><td>{g.title}</td><td><a href={g.url} target="_blank" rel="noopener">Open</a></td></tr>)}
    </tbody></table></div>
    <h2>Hub announcements</h2>
    {(data.announcements || []).map((a: Any) => <div className="card" key={a.id} style={{ marginBottom: 8 }}><b>{a.title}</b><p>{a.body}</p></div>)}
    {can ? <form className="card" onSubmit={async (ev) => { ev.preventDefault(); const fd = new FormData(ev.currentTarget); await api("announcement_save", { title: fd.get("title"), body: fd.get("body") }); note("Announcement saved."); reload(); }}>
      <label>Title<input name="title" required /></label>
      <label>Body<textarea name="body" /></label>
      <button className="btn" type="submit">Save announcement</button>
    </form> : null}
  </>;
}

function Analytics({ data, role, note, reload }: { data: Any; role: string; note: (t: string) => void; reload: () => void }) {
  const a = data.analytics || {}, m = data.marketing || {};
  const spend = (m.spend || []).reduce((n: number, r: Any) => n + (r.spend_cents || 0), 0);
  const can = role === "owner" || role === "admin" || role === "marketing";
  return <>
    <div className="tiles">
      <Tile k="Sign-ups" v={num(m.signups)} />
      <Tile k="Following someone" v={num(a.following_users)} />
      <Tile k="Weekly email on" v={num(a.weekly_email_on)} />
      <Tile k="Ad spend" v={usd(spend)} />
    </div>
    <h2>New accounts</h2>
    <div className="card chart"><Bars pairs={(a.daily || []).map((x: Any) => [x.date, x.signups || x.new_signups || 0])} color="var(--red)" /></div>
    <h2>Channels</h2>
    <div className="tbl"><table><thead><tr><th>Channel</th><th className="numc">Sign-ups</th><th className="numc">Paying Pro</th></tr></thead><tbody>
      {(m.channels || []).map((x: Any) => <tr key={x.channel}><td>{x.channel}</td><td className="numc">{num(x.signups)}</td><td className="numc">{num(x.paid)}</td></tr>)}
    </tbody></table></div>
    {can ? <div className="grid2" style={{ marginTop: 14 }}>
      <form className="card" onSubmit={async (e) => {
        e.preventDefault();
        const file = (e.currentTarget.elements.namedItem("file") as HTMLInputElement).files?.[0];
        if (!file) return;
        try { const rows = parseSpend(await file.text(), String((e.currentTarget.elements.namedItem("platform") as HTMLSelectElement).value)); const r = await api("import_spend", { rows }); note(`Imported ${r.rows} rows.`); reload(); }
        catch (err) { note(plainError((err as Error).message)); }
      }}>
        <b>Import ad spend</b>
        <input type="file" name="file" accept=".csv,text/csv" required />
        <select name="platform"><option value="">Platform from the file</option>{["meta", "google", "tiktok", "other"].map((p) => <option key={p}>{p}</option>)}</select>
        <button className="btn" type="submit">Import</button>
      </form>
      <form className="card" onSubmit={async (e) => {
        e.preventDefault(); const fd = new FormData(e.currentTarget);
        await api("campaign_save", { name: fd.get("name"), utm_campaign: fd.get("utm"), platform: fd.get("platform"), budget: fd.get("budget"), target_cac: fd.get("cac") });
        note("Campaign saved."); reload();
      }}>
        <b>Plan a campaign</b>
        <input name="name" placeholder="Name" required />
        <input name="utm" placeholder="utm_campaign tag" />
        <select name="platform">{["meta", "google", "tiktok", "other"].map((p) => <option key={p}>{p}</option>)}</select>
        <input name="budget" placeholder="Budget ($)" />
        <input name="cac" placeholder="Target cost per paying ($)" />
        <button className="btn" type="submit">Save</button>
      </form>
    </div> : null}
  </>;
}

function Settings({ data, role, note, reload }: { data: Any; role: string; note: (t: string) => void; reload: () => void }) {
  const billingOn = (data.flags || []).find((f: Any) => f.key === "billing_emails")?.value === "on" || (data.flags || []).find((f: Any) => f.key === "billing_emails")?.value === '"on"';
  const keys = data.keys || {};
  return <>
    <div className="grid2">
      <div className="card"><b>Billing emails</b><p className="muted">Receipts, failed payments, reminders, and cancellation emails.</p>
        {role === "owner" || role === "admin" ? <button className={"btn " + (billingOn ? "red" : "")} onClick={async () => { await api("set_billing_emails", { on: !billingOn }); note("Saved."); reload(); }}>{billingOn ? "Turn off" : "Turn on"}</button> : null}
        <span className="muted"> Now {billingOn ? "on" : "off"}</span>
      </div>
      <div className="card"><b>Admins</b>
        {(data.admins || []).map((a: Any) => <div key={a.email} style={{ display: "flex", justifyContent: "space-between", gap: 8, padding: "4px 0" }}>
          <span>{a.email}{a.email === data.me ? " (you)" : ""}</span>
          <span>{role === "owner" && a.email !== data.me ? <select defaultValue={a.role || "owner"} onChange={async (e) => { await api("admin_role", { email: a.email, role: e.target.value }); note("Role saved."); }}>{ROLES.map((r) => <option key={r[0]} value={r[0]}>{r[1]}</option>)}</select> : text(a.role, "owner")}
            {role === "owner" && a.email !== data.me ? <button className="btn sm ghost" onClick={async () => { await api("admin_remove", { email: a.email }); reload(); }}>Remove</button> : null}</span>
        </div>)}
        {role === "owner" ? <form onSubmit={async (e) => { e.preventDefault(); const fd = new FormData(e.currentTarget); await api("admin_add", { email: fd.get("email"), role: fd.get("role") }); note("Admin added."); reload(); }}>
          <input type="email" name="email" required placeholder="Add an admin by email" />
          <select name="role" defaultValue="support">{ROLES.map((r) => <option key={r[0]} value={r[0]}>{r[1]}</option>)}</select>
          <button className="btn" type="submit">Add</button>
        </form> : <p className="muted">Only an owner can add admins or change roles.</p>}
      </div>
    </div>
    <h2>Keys</h2>
    <div className="tbl"><table><thead><tr><th>Name</th><th>Set</th></tr></thead><tbody>
      {Object.keys(keys).map((k) => <tr key={k}><td>{k}</td><td>{keys[k] ? "Yes" : "No"}</td></tr>)}
    </tbody></table></div>
    <p className="muted">This page shows whether a key is set. It never shows the value.</p>
  </>;
}

function Audit({ data }: { data: Any }) {
  const [q, setQ] = useState("");
  return <>
    <div className="bar"><input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Filter by admin, action, or reason" /></div>
    <div className="tbl"><table><thead><tr><th>When</th><th>Who</th><th>What</th><th>Reason</th><th>Source</th></tr></thead><tbody>
      {(data.rows || []).filter((l: Any) => !q || JSON.stringify(l).toLowerCase().includes(q.toLowerCase())).map((l: Any) => (
        <tr key={l.id}><td>{dt(l.at)}</td><td>{text(l.admin)}</td><td>{text(l.action).replace(/_/g, " ")}</td><td>{text(l.reason)}</td><td>{text(l.source, "portal")}</td></tr>
      ))}
      {!(data.rows || []).length ? <tr><td colSpan={5} className="empty">No changes yet.</td></tr> : null}
    </tbody></table></div>
  </>;
}

function Roadmap({ data, note, reload, canWrite }: { data: Any; note: (t: string) => void; reload: () => void; canWrite: boolean }) {
  const items = data.items || [];
  const areas = [...new Set(items.map((i: Any) => i.area || "Other"))];
  const lanes = [["now", "Now"], ["next", "Next"], ["later", "Later"], ["done", "Done"], ["declined", "Won't do"]];
  return <>
    <div className="tiles">
      <Tile k="Open items" v={num(items.filter((i: Any) => i.lane !== "done" && i.lane !== "declined").length)} />
      <Tile k="Done" v={num(items.filter((i: Any) => i.lane === "done").length)} s={"of " + num(items.length)} />
    </div>
    {areas.map((a) => <section className="card" key={String(a)} style={{ marginTop: 12 }}>
      <h2 style={{ marginTop: 0 }}>{String(a)}</h2>
      {items.filter((i: Any) => (i.area || "Other") === a).map((i: Any) => (
        <div className="rm-row" key={i.id}>
          <button className={"rm-ck" + (i.lane === "done" ? " on" : "")} disabled={!canWrite} onClick={async () => { await api("roadmap_save", { id: i.id, lane: i.lane === "done" ? "now" : "done" }); reload(); }} aria-label="Toggle done">{i.lane === "done" ? "✓" : ""}</button>
          <div><b>{i.title}</b>{i.detail ? <div className="muted">{i.detail}</div> : null}</div>
          {canWrite ? <div className="bar">
            <select defaultValue={i.lane} onChange={async (e) => { await api("roadmap_save", { id: i.id, lane: e.target.value }); note("Moved."); reload(); }}>{lanes.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
            <button className="btn sm ghost" onClick={async () => { if (confirm("Delete this roadmap item?")) { await api("roadmap_delete", { id: i.id }); reload(); } }}>Delete</button>
          </div> : null}
        </div>
      ))}
    </section>)}
    {canWrite ? <form className="card" style={{ marginTop: 12, display: "grid", gap: 8 }} onSubmit={async (e) => {
      e.preventDefault(); const fd = new FormData(e.currentTarget);
      await api("roadmap_save", { title: fd.get("title"), area: fd.get("area"), detail: fd.get("detail"), lane: fd.get("lane"), priority: fd.get("priority") });
      note("Added."); reload();
    }}>
      <b>Add an item</b>
      <input name="title" required placeholder="What needs to happen" />
      <input name="area" placeholder="Step" />
      <textarea name="detail" placeholder="Who does it and any details" />
      <select name="lane"><option value="now">Now</option><option value="next">Next</option><option value="later">Later</option></select>
      <select name="priority"><option value="normal">Normal</option><option value="high">High</option><option value="critical">Blocks launch</option></select>
      <button className="btn" type="submit">Add</button>
    </form> : null}
  </>;
}
