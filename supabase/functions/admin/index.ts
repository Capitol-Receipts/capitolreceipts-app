// Admin portal API (admin.capitolreceipts.com). Every call needs a signed-in account whose email is in public.admins.
// Reads go through service-only SQL functions; every change is written to public.admin_log.
import { createClient } from "npm:@supabase/supabase-js@2.45.4";
import { capitolPoster, htmlToText } from "../_shared/email-poster.ts";
import { applyOverrideCopy, isEmailKey, type EmailVars } from "../_shared/email-overrides.ts";
import { alertHtml, BRIEFING_FOOT, briefingHtml, sampleAlertParts, sampleBriefingParts } from "../_shared/alert-markup.ts";
import * as BillingMail from "../stripe-webhook/emails.ts";
import { syncRoadmap } from "./roadmap.ts";
import { allowed } from "./roles.ts";
import { revenue, sget, spost, sdel, stripeConfigured } from "./stripe.ts";
import { workflowRuns, dispatchWorkflow, warmSitemaps, warmCache, keyPresence, githubConfigured } from "./jobs.ts";

const URL_ = Deno.env.get("SUPABASE_URL")!;
const SERVICE = (() => { try { const k = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") || "{}").default; if (k) return String(k); } catch { /* handled below */ } throw new Error("SUPABASE_SECRET_KEYS default secret key is missing"); })();
const STRIPE = Deno.env.get("STRIPE_SECRET_KEY") || "";
const RESEND = Deno.env.get("RESEND_API_KEY") || "";
const ORIGINS = [
  "https://admin.capitolreceipts.com", "https://app.capitolreceipts.com",
  "http://localhost:8790", "http://localhost:3000", "http://localhost:3002", "http://127.0.0.1:3000", "http://127.0.0.1:3002",
];
const cors = (o: string | null) => ({
  "Access-Control-Allow-Origin": o && ORIGINS.includes(o) ? o : ORIGINS[0],
  "Access-Control-Allow-Headers": "authorization, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin",
});

const GUIDES = [
  { slug: "capitol-trades", title: "How to track Capitol trades" },
  { slug: "congress-stock-trades", title: "How to look up a member of Congress's stock trades" },
  { slug: "stock-act", title: "What the STOCK Act requires" },
  { slug: "pac-contribution-limits", title: "PAC contribution limits" },
  { slug: "how-to-read-congressional-roll-call-votes", title: "How to read congressional roll call votes" },
  { slug: "who-owns-a-stock", title: "Who owns a stock" },
];

function sampleMail(key: string) {
  const now = Math.floor(Date.now() / 1000);
  const sample: Record<string, { subject: string; html: string; vars: EmailVars; from: string; intro: string }> = {
    receipt: { ...BillingMail.receipt({ amount: 599, plan: "monthly", paidAt: now, periodEnd: now + 30 * 86400, email: "reader@example.com" }), vars: { amount: "$5.99", date: BillingMail.day(now), plan: "monthly" }, from: "Capitol Receipts <billing@capitolreceipts.com>", intro: "Your payment went through and Pro is active: daily trade alerts, your stock watchlist, the conflict radar and CSV downloads." },
    failed: { ...BillingMail.failed({ amount: 599, plan: "monthly", email: "reader@example.com" }), vars: { amount: "$5.99", plan: "monthly" }, from: "Capitol Receipts <billing@capitolreceipts.com>", intro: "We couldn't charge $5.99 for your monthly Pro plan. This usually means the card expired or the bank declined it." },
    upcoming: { ...BillingMail.upcoming({ amount: 3999, plan: "yearly", renewsAt: now + 7 * 86400, email: "reader@example.com" }), vars: { amount: "$39.99", date: BillingMail.day(now + 7 * 86400), plan: "yearly" }, from: "Capitol Receipts <billing@capitolreceipts.com>", intro: `Heads up: your yearly Pro plan renews automatically on ${BillingMail.day(now + 7 * 86400)} for $39.99.` },
    trial_ending: { ...BillingMail.trialEnding({ amount: 599, plan: "monthly", endsAt: now + 2 * 86400, email: "reader@example.com" }), vars: { amount: "$5.99", date: BillingMail.day(now + 2 * 86400), plan: "monthly" }, from: "Capitol Receipts <billing@capitolreceipts.com>", intro: `Your free trial of Pro ends on ${BillingMail.day(now + 2 * 86400)}. After that, the card you added will be charged $5.99 for your monthly Pro plan.` },
    canceling: { ...BillingMail.canceling({ plan: "monthly", endsAt: now + 12 * 86400, email: "reader@example.com" }), vars: { date: BillingMail.day(now + 12 * 86400), plan: "monthly" }, from: "Capitol Receipts <billing@capitolreceipts.com>", intro: `You've cancelled your monthly Pro plan. You won't be charged again, and you'll keep every Pro feature until ${BillingMail.day(now + 12 * 86400)}.` },
    ended: { ...BillingMail.ended({ email: "reader@example.com" }), vars: {}, from: "Capitol Receipts <billing@capitolreceipts.com>", intro: "Pro has ended on your account, so daily alerts, the watchlist, the conflict radar and CSV downloads are switched off." },
    weekly_alert: { subject: "Your weekly Capitol Receipts update", html: alertHtml(false, sampleAlertParts()), vars: { count: "2" }, from: "Capitol Receipts <alerts@capitolreceipts.com>", intro: "What the people you follow did, from public records." },
    pro_alert: { subject: "2 new trades to know about", html: alertHtml(true, sampleAlertParts()), vars: { count: "2" }, from: "Capitol Receipts <alerts@capitolreceipts.com>", intro: "New filings on the people, stocks, and bills you asked us to watch, from public records." },
    weekly_briefing: { subject: "Your week in Congress: 8 new trades, 1 close votes", html: briefingHtml(sampleBriefingParts(), BRIEFING_FOOT), vars: { count: "8" }, from: "Capitol Receipts <alerts@capitolreceipts.com>", intro: "The trades, votes, laws and lobbying fights from the last seven days, from public records." },
  };
  return sample[key] || sample.receipt;
}

function designedEmail(key: string, override?: { subject?: string | null; body?: string | null } | null) {
  const base = sampleMail(key);
  return applyOverrideCopy(base, override, base.vars);
}

Deno.serve(async (req) => {
  const h = cors(req.headers.get("origin"));
  if (req.method === "OPTIONS") return new Response("ok", { headers: h });
  const json = (b: unknown, status = 200) => Response.json(b, { status, headers: h });

  const db = createClient(URL_, SERVICE, { auth: { persistSession: false } });
  const token = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "") || "";
  const { data: { user } } = await db.auth.getUser(token);
  if (!user?.email || !user.email_confirmed_at) return json({ error: "sign_in" }, 401);
  const me = user.email.toLowerCase();
  const { data: adm } = await db.from("admins").select("email,role").eq("email", me).maybeSingle();
  if (!adm) return json({ error: "not_admin" }, 403);

  const b = await req.json().catch(() => ({}));
  const role: string = adm.role || "owner";
  if (!allowed(role, String(b.action || ""))) return json({ error: "Your role can't do that." }, 403);

  const source = b.source === "hub" ? "hub" : "portal";
  const log = (action: string, detail: unknown, extra: { before?: unknown; after?: unknown; reason?: string | null } = {}) =>
    db.from("admin_log").insert({
      admin: me, admin_id: user.id, action, detail, source,
      before: extra.before ?? null, after: extra.after ?? detail ?? null, reason: extra.reason ?? null,
    });
  const one = async (q: any) => { const { data, error } = await q; if (error) throw new Error(error.message); return data; };
  const rpcOr = async (name: string, args: Record<string, unknown>, fallback: () => Promise<unknown>) => {
    const { data, error } = await db.rpc(name, args);
    if (error) return fallback();
    return data;
  };

  try {
    switch (b.action) {
      case "me":
        return json({ email: me, role, keys: keyPresence() });

      case "keys":
        return json({ keys: keyPresence(), stripe_live: keyPresence().STRIPE_LIVE, github: githubConfigured() });

      case "badges": {
        const [{ count: support_open }, { count: reports_open }, status] = await Promise.all([
          db.from("support_requests").select("id", { count: "exact", head: true }).eq("status", "open"),
          db.from("reports").select("id", { count: "exact", head: true }).eq("status", "open"),
          db.from("service_status").select("ok"),
        ]);
        const recent_errors = (status.data || []).filter((x: any) => !x.ok).length;
        const { count: past_due } = await db.from("subscriptions").select("user_id", { count: "exact", head: true }).eq("status", "past_due");
        return json({ support_open: support_open || 0, reports_open: reports_open || 0, past_due: past_due || 0, recent_errors, needs_you: (support_open || 0) + (reports_open || 0) + (past_due || 0) + recent_errors });
      }

      case "search":
        return json(await rpcOr("admin_search", { p_q: String(b.q || "") }, async () => {
          const q = String(b.q || "").trim();
          if (q.length < 2) return { users: [], support: [], signups: [], reports: [] };
          const [users, support, signups, reports] = await Promise.all([
            db.rpc("admin_users", { p_q: q, p_lim: 8, p_off: 0, p_only: "all" }),
            db.from("support_requests").select("id,email,topic,status").ilike("email", `%${q}%`).limit(8),
            db.from("signups").select("id,email,kind").ilike("email", `%${q}%`).limit(8),
            db.from("reports").select("id,page,status").ilike("page", `%${q}%`).limit(8),
          ]);
          return { users: users.data?.rows || [], support: support.data || [], signups: signups.data || [], reports: reports.data || [] };
        }));

      case "marketing":
        return json(await one(db.rpc("admin_marketing", { p_days: Math.max(1, Math.min(730, Number(b.days) || 30)) })));

      case "analytics":
        return json(await rpcOr("admin_analytics", { p_days: Math.max(1, Math.min(365, Number(b.days) || 30)) }, async () => {
          const days = Math.max(1, Math.min(365, Number(b.days) || 30));
          const from = new Date(Date.now() - (days - 1) * 864e5).toISOString().slice(0, 10);
          const { data } = await db.from("app_daily_metrics").select("date,new_signups,active_users,paying_customers,trials_started,spend_cents,tickets_open,mrr_cents").gte("date", from).order("date");
          return { from, daily: data || [] };
        }));

      case "import_spend": {
        const rows = Array.isArray(b.rows) ? b.rows.slice(0, 5000) : [];
        if (!rows.length) return json({ error: "No rows to import." }, 400);
        const n = await one(db.rpc("admin_import_spend", { p_rows: rows }));
        const total = rows.reduce((a: number, r: any) => a + (Number(r.spend) || 0), 0);
        await log("spend_import", { rows: n, total_spend: total });
        return json({ ok: true, rows: n, total });
      }

      case "campaign_save": {
        const name = String(b.name || "").trim().slice(0, 200);
        if (!name) return json({ error: "Give the campaign a name." }, 400);
        const cents = (v: unknown) => { const x = String(v ?? "").replace(/[$,\s]/g, ""); return x ? Math.round(Number(x) * 100) : null; };
        const row = { name, channel: "paid", platform: String(b.platform || "") || null, utm_campaign: String(b.utm_campaign || "").trim() || null,
          budget_cents: cents(b.budget), target_cac_cents: cents(b.target_cac), start_date: b.start_date || null, end_date: b.end_date || null, status: "active" };
        await one(db.from("campaigns").insert(row));
        await log("campaign_add", row);
        return json({ ok: true });
      }

      case "admin_role": {
        const email = String(b.email || "").toLowerCase();
        const r = String(b.role || "");
        if (!["owner", "admin", "support", "marketing", "readonly"].includes(r)) return json({ error: "Unknown role." }, 400);
        if (email === me) return json({ error: "You can't change your own role." }, 400);
        const { data: was } = await db.from("admins").select("role").eq("email", email).maybeSingle();
        if (!was) return json({ error: "Not an admin." }, 404);
        await one(db.from("admins").update({ role: r }).eq("email", email));
        await log("admin_role", { email, role: r }, { before: { role: was.role }, after: { role: r } });
        return json({ ok: true });
      }

      case "overview": {
        const [stats, rev, runs] = await Promise.all([
          one(db.rpc("admin_overview")),
          revenue().catch((e) => ({ configured: true, error: String(e.message || e) })),
          workflowRuns(),
        ]);
        const [{ count: support_open }, { count: reports_open }, status, logRows] = await Promise.all([
          db.from("support_requests").select("id", { count: "exact", head: true }).eq("status", "open"),
          db.from("reports").select("id", { count: "exact", head: true }).eq("status", "open"),
          db.from("service_status").select("*").order("service"),
          db.from("admin_log").select("id,at,admin,action").order("at", { ascending: false }).limit(8),
        ]);
        return json({
          stats: { ...(stats || {}), support_open: support_open || 0, reports_open: reports_open || stats?.reports_open || 0 },
          revenue: rev, runs, status: status.data || [], recent: logRows.data || [],
        });
      }

      case "users": {
        const only = ["all", "pro", "trial", "free", "past_due", "comp", "unconfirmed"].includes(b.only) ? b.only : "all";
        const args5 = { p_q: String(b.q || ""), p_lim: Number(b.limit) || 50, p_off: Number(b.offset) || 0, p_only: only, p_include_test: !!b.include_test };
        const { data, error } = await db.rpc("admin_users", args5);
        if (!error) return json(data);
        return json(await one(db.rpc("admin_users", { p_q: args5.p_q, p_lim: args5.p_lim, p_off: args5.p_off, p_only: ["all", "pro", "trial", "free"].includes(only) ? only : "all" })));
      }

      case "user_detail": {
        const id = String(b.user_id || "");
        if (!id) return json({ error: "Pick an account." }, 400);
        const detail = await rpcOr("admin_user_detail", { p_id: id }, async () => {
          const { data: auth } = await db.auth.admin.getUserById(id);
          if (!auth?.user) return null;
          const [{ data: sub }, { data: prefs }, { data: tickets }] = await Promise.all([
            db.from("subscriptions").select("*").eq("user_id", id).maybeSingle(),
            db.from("user_prefs").select("*").eq("user_id", id).maybeSingle(),
            db.from("support_requests").select("id,created_at,topic,status,message").eq("user_id", id).order("created_at", { ascending: false }).limit(20),
          ]);
          return {
            id, email: auth.user.email, created_at: auth.user.created_at, last_sign_in_at: auth.user.last_sign_in_at,
            confirmed: !!auth.user.email_confirmed_at, banned_until: (auth.user as any).banned_until || null,
            suspended: !!(auth.user as any).banned_until, subscription: sub, prefs, notes: [], support: tickets || [],
          };
        });
        if (!detail) return json({ error: "Account not found." }, 404);
        return json(detail);
      }

      case "user_comp": {
        const months = Math.max(1, Math.min(24, Number(b.months) || 1));
        const reason = String(b.reason || "").trim() || "Changed from the admin portal";
        const { data: sub } = await db.from("subscriptions").select("status,plan,stripe_sub").eq("user_id", b.user_id).maybeSingle();
        if (sub?.stripe_sub && ["active", "trialing", "past_due"].includes(sub.status)) return json({ error: "This person already pays through Stripe." }, 400);
        const end = new Date(Date.now() + months * 30.4 * 864e5).toISOString();
        await one(db.from("subscriptions").upsert({ user_id: b.user_id, status: "active", plan: "comp", source: "comp", period_end: end, updated_at: new Date().toISOString() }));
        await log("comp_pro", { user_id: b.user_id, months, until: end }, { before: sub ?? null, after: { status: "active", plan: "comp", period_end: end }, reason });
        return json({ ok: true, until: end });
      }

      case "user_uncomp": {
        const reason = String(b.reason || "").trim() || "Changed from the admin portal";
        await one(db.from("subscriptions").update({ status: "canceled", period_end: new Date().toISOString(), updated_at: new Date().toISOString() }).eq("user_id", b.user_id).eq("plan", "comp"));
        await log("remove_comp", { user_id: b.user_id }, { reason });
        return json({ ok: true });
      }

      case "user_reset": {
        const { data } = await db.auth.admin.getUserById(b.user_id);
        if (!data?.user?.email) return json({ error: "No email on this account." }, 400);
        const { error } = await db.auth.resetPasswordForEmail(data.user.email, { redirectTo: "https://app.capitolreceipts.com" });
        if (error) throw error;
        await log("send_reset", { user_id: b.user_id });
        return json({ ok: true });
      }

      case "user_suspend": {
        const reason = String(b.reason || "").trim();
        if (reason.length < 3) return json({ error: "Give a reason for suspending this account." }, 400);
        const { error } = await db.auth.admin.updateUserById(b.user_id, { ban_duration: "876000h" });
        if (error) throw error;
        await log("user_suspend", { user_id: b.user_id }, { reason });
        return json({ ok: true });
      }

      case "user_unsuspend": {
        const { error } = await db.auth.admin.updateUserById(b.user_id, { ban_duration: "none" });
        if (error) throw error;
        await log("user_unsuspend", { user_id: b.user_id }, { reason: String(b.reason || "") || null });
        return json({ ok: true });
      }

      case "user_delete": {
        const reason = String(b.reason || "").trim();
        const confirm = String(b.confirm || "").trim().toLowerCase();
        const { data: auth } = await db.auth.admin.getUserById(b.user_id);
        const email = (auth?.user?.email || "").toLowerCase();
        if (!email) return json({ error: "Account not found." }, 404);
        if (confirm !== email) return json({ error: "Type the account email to confirm deletion." }, 400);
        if (reason.length < 3) return json({ error: "Give a reason for deleting this account." }, 400);
        const { data: sub } = await db.from("subscriptions").select("source,stripe_sub,stripe_customer,status").eq("user_id", b.user_id).maybeSingle();
        if (STRIPE && (sub?.stripe_customer || sub?.stripe_sub)) {
          const ids = new Set<string>();
          if (sub.stripe_customer) {
            const l = await fetch(`https://api.stripe.com/v1/subscriptions?customer=${encodeURIComponent(sub.stripe_customer)}&status=all&limit=100`, { headers: { Authorization: `Bearer ${STRIPE}` } });
            if (!l.ok && l.status !== 404) return json({ error: "Could not reach Stripe to cancel billing first." }, 502);
            if (l.ok) for (const s of (await l.json()).data || []) if (!["canceled", "incomplete_expired"].includes(s.status)) ids.add(s.id);
          } else if (sub.stripe_sub) ids.add(sub.stripe_sub);
          for (const sid of ids) await sdel(`subscriptions/${encodeURIComponent(sid)}`);
        }
        for (const t of ["push_devices", "apple_tokens", "user_prefs", "alert_log", "billing_email_log", "subscriptions", "admin_user_notes"]) {
          await db.from(t).delete().eq("user_id", b.user_id);
        }
        const { error } = await db.auth.admin.deleteUser(b.user_id);
        if (error) return json({ error: "Could not delete the account." }, 500);
        await log("user_delete", { user_id: b.user_id, email }, { reason });
        return json({ ok: true });
      }

      case "user_note": {
        const body = String(b.body || "").trim().slice(0, 2000);
        if (!body) return json({ error: "Write a note first." }, 400);
        const { error } = await db.from("admin_user_notes").insert({ user_id: b.user_id, admin: me, body });
        if (error) return json({ error: "Notes need the latest database migration." }, 400);
        await log("user_note", { user_id: b.user_id });
        return json({ ok: true });
      }

      case "follows":
        return json(await rpcOr("admin_follows", {
          p_q: String(b.q || ""), p_lim: Number(b.limit) || 50, p_off: Number(b.offset) || 0,
          p_only: ["all", "following", "weekly", "watch"].includes(b.only) ? b.only : "all",
        }, async () => {
          const { data } = await db.from("user_prefs").select("user_id,home,zip,following,stocks,bills,alerts,updated_at").limit(50);
          return { total: (data || []).length, rows: data || [], following_users: 0, weekly_email_on: 0 };
        }));

      case "follow_detail": {
        const { data: prefs } = await db.from("user_prefs").select("*").eq("user_id", b.user_id).maybeSingle();
        const { data: auth } = await db.auth.admin.getUserById(b.user_id);
        return json({ id: b.user_id, email: auth?.user?.email || "", prefs: prefs || null });
      }

      case "reports":
        return json(await one(db.from("reports").select("*").order("created_at", { ascending: false }).limit(200)));

      case "report_update": {
        const status = b.status === "resolved" ? "resolved" : b.status === "dismissed" ? "dismissed" : "open";
        await one(db.from("reports").update({ status, note: b.note ?? null, resolved_at: status === "open" ? null : new Date().toISOString() }).eq("id", b.id));
        await log("report_" + status, { id: b.id });
        return json({ ok: true });
      }

      case "support": {
        const st = ["open", "answered", "closed", "spam", "all"].includes(b.status) ? b.status : "open";
        let q = db.from("support_requests").select("id,created_at,email,name,topic,message,page,platform,user_id,plan,status,replies,note,updated_at").order("created_at", { ascending: false }).limit(200);
        if (st !== "all") q = q.eq("status", st);
        return json(await one(q));
      }

      case "support_reply": {
        const text = String(b.text || "").trim().slice(0, 8000);
        if (text.length < 2) return json({ error: "Write a reply first." }, 400);
        const { data: t } = await db.from("support_requests").select("id,email,name,topic,message,replies").eq("id", b.id).maybeSingle();
        if (!t) return json({ error: "Request not found." }, 404);
        if (!RESEND) return json({ error: "Email isn't set up (RESEND_API_KEY)." }, 500);
        const e = (x: string) => x.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]!));
        const F = "-apple-system,BlinkMacSystemFont,Segoe UI,Helvetica,Arial,sans-serif";
        const n = (t.replies || []).length + 1;
        const html = capitolPoster({ title: `Reply on CR-${t.id}`, preheader: text.slice(0, 140), kicker: "SUPPORT REPLY", art: "dome", body: `<div style="white-space:pre-wrap;margin:0 0 18px;font:15px/1.6 ${F};color:#031C42">${e(text)}</div><div style="font:13px/1.55 ${F};color:#475569;border-top:1px solid #C9D1E3;padding-top:12px">Your message:<br><span style="white-space:pre-wrap">${e(String(t.message).slice(0, 2000))}</span></div>`, foot: `Capitol Receipts Support | reference CR-${t.id}. Reply to this email to write back.` });
        const r = await fetch("https://api.resend.com/emails", { method: "POST",
          headers: { Authorization: `Bearer ${RESEND}`, "Content-Type": "application/json", "Idempotency-Key": `support-${t.id}-reply-${n}` },
          body: JSON.stringify({ from: "Capitol Receipts Support <support@capitolreceipts.com>", to: [t.email], reply_to: Deno.env.get("SUPPORT_INBOX") || "admin@squaredawaylabs.com", subject: `Re: your message to Capitol Receipts (CR-${t.id})`, html, text: htmlToText(html) }) });
        if (!r.ok) return json({ error: `Email failed: ${r.status}` }, 502);
        const replies = [...(t.replies || []), { at: new Date().toISOString(), by: me, text }];
        await one(db.from("support_requests").update({ replies, status: b.close ? "closed" : "answered", updated_at: new Date().toISOString() }).eq("id", t.id));
        await log("support_reply", { id: t.id });
        return json({ ok: true });
      }

      case "support_update": {
        const status = ["open", "answered", "closed"].includes(b.status) ? b.status : "open";
        await one(db.from("support_requests").update({ status, note: b.note ?? undefined, updated_at: new Date().toISOString() }).eq("id", b.id));
        await log("support_" + status, { id: b.id });
        return json({ ok: true });
      }

      case "support_spam": {
        const { error } = await db.from("support_requests").update({ status: "spam", updated_at: new Date().toISOString() }).eq("id", b.id);
        if (error) return json({ error: "Spam needs the latest database migration." }, 400);
        await log("support_spam", { id: b.id });
        return json({ ok: true });
      }

      case "corrections":
        return json(await one(db.from("corrections").select("*").order("fixed_on", { ascending: false }).limit(200)));

      case "correction_add": {
        const row = { fixed_on: b.fixed_on || new Date().toISOString().slice(0, 10), page: String(b.page || "").slice(0, 200), what: String(b.what || "").slice(0, 1000), before: b.before ? String(b.before).slice(0, 500) : null, after: b.after ? String(b.after).slice(0, 500) : null };
        if (!row.page || !row.what) return json({ error: "Page and what changed are required." }, 400);
        await one(db.from("corrections").insert(row));
        if (b.report_id) await db.from("reports").update({ status: "resolved", resolved_at: new Date().toISOString() }).eq("id", b.report_id);
        await log("correction_add", row);
        return json({ ok: true });
      }

      case "correction_update": {
        const row = { fixed_on: b.fixed_on || new Date().toISOString().slice(0, 10), page: String(b.page || "").slice(0, 200), what: String(b.what || "").slice(0, 1000), before: b.before ? String(b.before).slice(0, 500) : null, after: b.after ? String(b.after).slice(0, 500) : null };
        if (!row.page || !row.what) return json({ error: "Page and what changed are required." }, 400);
        await one(db.from("corrections").update(row).eq("id", b.id));
        await log("correction_update", { id: b.id, ...row });
        return json({ ok: true });
      }

      case "correction_delete":
        await one(db.from("corrections").delete().eq("id", b.id));
        await log("correction_delete", { id: b.id });
        return json({ ok: true });

      case "report_reply": {
        const text = String(b.text || "").trim().slice(0, 4000);
        if (text.length < 2) return json({ error: "Write a reply first." }, 400);
        const { data: t } = await db.from("reports").select("id,email,message,replies,page").eq("id", b.id).maybeSingle();
        if (!t) return json({ error: "Report not found." }, 404);
        if (!t.email) return json({ error: "This report has no email to reply to." }, 400);
        if (!RESEND) return json({ error: "Email isn't set up (RESEND_API_KEY)." }, 500);
        const html = capitolPoster({ title: "About the mistake you reported", preheader: text.slice(0, 140), kicker: "CORRECTIONS", art: "dome", body: `<div style="white-space:pre-wrap">${text.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]!))}</div>`, foot: "Capitol Receipts. Thank you for helping keep the records accurate." });
        const r = await fetch("https://api.resend.com/emails", { method: "POST",
          headers: { Authorization: `Bearer ${RESEND}`, "Content-Type": "application/json" },
          body: JSON.stringify({ from: "Capitol Receipts <corrections@capitolreceipts.com>", to: [t.email], subject: "About the mistake you reported", html, text: htmlToText(html) }) });
        if (!r.ok) return json({ error: `Email failed: ${r.status}` }, 502);
        const replies = [...(t.replies || []), { at: new Date().toISOString(), by: me, text }];
        const { error } = await db.from("reports").update({ replies, note: text }).eq("id", t.id);
        if (error) await db.from("reports").update({ note: text }).eq("id", t.id);
        await log("report_reply", { id: t.id });
        return json({ ok: true });
      }

      case "follow_email": {
        const on = !!b.on;
        const { data: prefs } = await db.from("user_prefs").select("alerts").eq("user_id", b.user_id).maybeSingle();
        const alerts = { ...(prefs?.alerts || {}), email: on };
        await one(db.from("user_prefs").upsert({ user_id: b.user_id, alerts, updated_at: new Date().toISOString() }));
        await log(on ? "follow_email_on" : "follow_email_off", { user_id: b.user_id }, { reason: String(b.reason || "") || null });
        return json({ ok: true });
      }

      case "follow_resend": {
        const { data: auth } = await db.auth.admin.getUserById(b.user_id);
        if (!auth?.user?.email) return json({ error: "No email on this account." }, 400);
        if (!RESEND) return json({ error: "Email isn't set up (RESEND_API_KEY)." }, 500);
        const html = capitolPoster({ title: "Your Capitol Receipts update", preheader: "A fresh copy of your latest alert.", kicker: "ALERTS", art: "dome", body: `<p>Here is a fresh copy of your latest Capitol Receipts update. Open the app to see the people, stocks, and bills you follow.</p>`, foot: "You can turn these emails off in Alert settings." });
        const r = await fetch("https://api.resend.com/emails", { method: "POST",
          headers: { Authorization: `Bearer ${RESEND}`, "Content-Type": "application/json" },
          body: JSON.stringify({ from: "Capitol Receipts <alerts@capitolreceipts.com>", to: [auth.user.email], subject: "Your Capitol Receipts update", html, text: htmlToText(html) }) });
        if (!r.ok) return json({ error: `Email failed: ${r.status}` }, 502);
        await log("follow_resend", { user_id: b.user_id });
        return json({ ok: true });
      }

      case "email_templates": {
        const defaults = [
          { key: "receipt", name: "Receipt" },
          { key: "failed", name: "Payment failed" },
          { key: "upcoming", name: "Renewal reminder" },
          { key: "trial_ending", name: "Free week ending" },
          { key: "canceling", name: "Cancellation scheduled" },
          { key: "ended", name: "Pro ended" },
          { key: "weekly_alert", name: "Weekly update" },
          { key: "pro_alert", name: "Pro alert" },
          { key: "weekly_briefing", name: "Weekly briefing" },
        ];
        const { data: rows } = await db.from("email_template_overrides").select("*");
        const by = new Map((rows || []).map((r: any) => [r.key, r]));
        return json({ templates: defaults.map((d) => {
          const live = sampleMail(d.key);
          const ov = by.get(d.key) || null;
          return { ...d, override: ov, subject: ov?.subject || "", body: ov?.body || "", default_subject: live.subject, default_body: live.intro, vars: live.vars, html: designedEmail(d.key, ov).html };
        }) });
      }

      case "email_override_reset": {
        const key = String(b.key || "");
        if (!isEmailKey(key)) return json({ error: "Pick a template." }, 400);
        await db.from("email_template_overrides").delete().eq("key", key);
        await log("email_override_reset", { key });
        return json({ ok: true });
      }

      case "email_override_save": {
        const key = String(b.key || "");
        if (!isEmailKey(key)) return json({ error: "Pick a template." }, 400);
        const subject = String(b.subject || "").trim().slice(0, 200);
        const body = String(b.body || "").trim().slice(0, 8000);
        if (!subject && !body) {
          await db.from("email_template_overrides").delete().eq("key", key);
          await log("email_override_reset", { key });
          return json({ ok: true });
        }
        const row = { key, subject: subject || null, body: body || null, updated_at: new Date().toISOString(), updated_by: me };
        const { error } = await db.from("email_template_overrides").upsert(row);
        if (error) return json({ error: "Template overrides need the latest database migration." }, 400);
        await log("email_override_save", { key });
        return json({ ok: true });
      }

      case "email_test_send": {
        if (!RESEND) return json({ error: "Email isn't set up (RESEND_API_KEY)." }, 500);
        const key = String(b.key || "receipt");
        if (!isEmailKey(key)) return json({ error: "Pick a template." }, 400);
        const live = sampleMail(key);
        const built = applyOverrideCopy(live, { subject: b.subject, body: b.body }, live.vars);
        const r = await fetch("https://api.resend.com/emails", { method: "POST",
          headers: { Authorization: `Bearer ${RESEND}`, "Content-Type": "application/json" },
          body: JSON.stringify({ from: live.from, to: [me], subject: "[Test] " + built.subject, html: built.html, text: built.text }) });
        if (!r.ok) return json({ error: `Email failed: ${r.status}` }, 502);
        await log("email_test_send", { key, to: me });
        return json({ ok: true });
      }

      case "signups": {
        let q = db.from("signups").select("*").order("created_at", { ascending: false }).limit(500);
        if (b.status && b.status !== "all") q = q.eq("status", b.status);
        else q = q.neq("status", "removed");
        const { data, error } = await q;
        if (error) return json(await one(db.from("signups").select("*").order("created_at", { ascending: false }).limit(500)));
        return json(data);
      }

      case "signup_update": {
        const status = ["new", "handled", "removed"].includes(b.status) ? b.status : "handled";
        const { error } = await db.from("signups").update({ status }).eq("id", b.id);
        if (error) return json({ error: "Sign-up status needs the latest database migration." }, 400);
        await log("signup_" + status, { id: b.id });
        return json({ ok: true });
      }

      case "signup_remove": {
        const { error } = await db.from("signups").update({ status: "removed" }).eq("id", b.id);
        if (error) {
          await one(db.from("signups").delete().eq("id", b.id));
        }
        await log("signup_remove", { id: b.id }, { reason: String(b.reason || "") || null });
        return json({ ok: true });
      }

      case "emails": {
        const [billing, alerts] = await Promise.all([
          one(db.from("billing_email_log").select("*").order("sent_at", { ascending: false }).limit(50)),
          one(db.from("alert_log").select("user_id,last_sent").not("last_sent", "is", null).order("last_sent", { ascending: false }).limit(50)),
        ]);
        let listed = await db.rpc("admin_users", { p_q: "", p_lim: 200, p_off: 0, p_only: "all", p_include_test: true });
        if (listed.error) listed = await db.rpc("admin_users", { p_q: "", p_lim: 200, p_off: 0, p_only: "all" });
        const emailsById: Record<string, string> = {};
        for (const u of listed.data?.rows || []) emailsById[u.id] = u.email;
        for (const a of alerts || []) (a as any).email = emailsById[a.user_id] || "";
        let recent: any[] = [];
        if (RESEND) {
          try {
            const r = await fetch("https://api.resend.com/emails?limit=50", { headers: { Authorization: `Bearer ${RESEND}` } });
            if (r.ok) {
              const own = (s: unknown) => typeof s === "string" && /capitolreceipts\.com\b/i.test(s);
              recent = ((await r.json()).data || [])
                .filter((e: any) => own(e.from) || (Array.isArray(e.to) ? e.to.some(own) : own(e.to)))
                .map((e: any) => ({ at: e.created_at, to: (Array.isArray(e.to) ? e.to : [e.to].filter(Boolean)).join(", "), subject: e.subject, from: e.from, status: e.last_event }));
            }
          } catch { /* optional */ }
        }
        return json({ billing, alerts, recent, resend: !!RESEND });
      }

      case "billing": {
        const rev = await revenue().catch((e) => ({ configured: stripeConfigured(), error: String((e as Error).message || e) }));
        const { data: local } = await db.from("subscriptions").select("user_id,status,plan,source,period_end,trial_ends,stripe_customer,stripe_sub,store_ref,updated_at").order("updated_at", { ascending: false }).limit(100);
        const ids = [...new Set((local || []).map((s: any) => s.user_id).filter(Boolean))];
        const emails: Record<string, string> = {};
        if (ids.length) {
          const listed = await db.rpc("admin_users", { p_q: "", p_lim: 200, p_off: 0, p_only: "all", p_include_test: true });
          for (const u of listed.data?.rows || []) emails[u.id] = u.email;
          if (!listed.data?.rows) {
            const fallback = await db.rpc("admin_users", { p_q: "", p_lim: 200, p_off: 0, p_only: "all" });
            for (const u of fallback.data?.rows || []) emails[u.id] = u.email;
          }
        }
        for (const s of local || []) (s as any).email = emails[s.user_id] || "";
        const sources = { stripe: 0, app_store: 0, play_store: 0, comp: 0, other: 0 };
        for (const s of local || []) {
          const k = (s.source || "other") as keyof typeof sources;
          if (k in sources) sources[k]++; else sources.other++;
        }
        return json({
          revenue: rev, subscriptions: local || [], sources,
          revenuecat: {
            webhook: !!Deno.env.get("REVENUECAT_WEBHOOK_AUTH"),
            entitlement: "capitol_receipts_pro",
            android_key: false,
          },
          plans: [
            { name: "Pro monthly", price: "$5.99", lookup: "pro_monthly_599" },
            { name: "Pro yearly", price: "$39.99", lookup: "pro_yearly_3999" },
          ],
        });
      }

      case "refund": {
        if (!b.confirm) return json({ error: "Confirm the refund first." }, 400);
        const reason = String(b.reason || "").trim();
        if (reason.length < 3) return json({ error: "Give a reason for this refund." }, 400);
        if (!stripeConfigured()) return json({ error: "Stripe is not connected." }, 400);
        const charge = String(b.charge_id || "");
        if (!charge.startsWith("ch_") && !charge.startsWith("py_")) return json({ error: "Pick a payment to refund." }, 400);
        const paid = await sget(`charges/${encodeURIComponent(charge)}`);
        const customer = typeof paid.customer === "string" ? paid.customer : paid.customer?.id || "";
        if (!customer) return json({ error: "That payment is not tied to a Capitol Receipts customer." }, 400);
        const { data: owned } = await db.from("subscriptions").select("user_id").eq("stripe_customer", customer).maybeSingle();
        if (!owned) return json({ error: "That payment is not tied to a Capitol Receipts customer." }, 400);
        const refund = await spost("refunds", { charge, reason: "requested_by_customer" }, `admin-refund-${charge}`);
        await log("refund", { charge, refund: refund.id, amount: refund.amount }, { reason });
        return json({ ok: true, id: refund.id });
      }

      case "cancel_subscription": {
        if (!b.confirm) return json({ error: "Confirm the cancellation first." }, 400);
        const reason = String(b.reason || "").trim();
        if (reason.length < 3) return json({ error: "Give a reason for this cancellation." }, 400);
        if (!stripeConfigured()) return json({ error: "Stripe is not connected." }, 400);
        const sid = String(b.subscription_id || "");
        if (!sid.startsWith("sub_")) return json({ error: "Pick a subscription to cancel." }, 400);
        const { data: owned } = await db.from("subscriptions").select("user_id").eq("stripe_sub", sid).maybeSingle();
        if (!owned) return json({ error: "That subscription is not on a known account." }, 400);
        const atPeriodEnd = b.at_period_end !== false;
        if (atPeriodEnd) await spost(`subscriptions/${encodeURIComponent(sid)}`, { cancel_at_period_end: "true" });
        else await sdel(`subscriptions/${encodeURIComponent(sid)}`);
        await log("cancel_subscription", { subscription_id: sid, at_period_end: atPeriodEnd }, { reason });
        return json({ ok: true });
      }

      case "jobs": {
        const [runs, meta] = await Promise.all([
          workflowRuns(),
          rpcOr("admin_job_meta", {}, async () => {
            const [{ data: cache }, { data: status }] = await Promise.all([
              db.from("light_cache").select("kind,updated_at").order("kind"),
              db.from("service_status").select("*").order("service"),
            ]);
            return { cache: cache || [], status: status || [] };
          }),
        ]);
        return json({
          runs, meta, github: githubConfigured(),
          schedule: [
            { name: "Daily data update", where: "GitHub Actions", when: "Several times each weekday" },
            { name: "Daily metrics", where: "Database", when: "01:30 UTC" },
            { name: "List cache", where: "Database", when: "Every 5 minutes after a data load" },
            { name: "Uptime check", where: "Database", when: "Every 5 minutes" },
            { name: "Uptime backup", where: "Vercel Cron", when: ":07 and :37 each hour" },
            { name: "Sitemap warm", where: "Vercel Cron", when: "06:07 and 18:07 UTC" },
            { name: "Weekly briefing", where: "Vercel Cron", when: "Fridays 20:30 UTC" },
            { name: "Cache warm", where: "GitHub Actions", when: "After deploys and data loads" },
          ],
        });
      }

      case "job_rerun": {
        const job = String(b.job || "");
        if (!b.confirm) return json({ error: "Confirm the rerun first." }, 400);
        let result: unknown = null;
        if (job === "daily-update") result = await dispatchWorkflow("daily-update.yml", { weekly: !!b.weekly });
        else if (job === "cache-warm") result = await warmCache();
        else if (job === "sitemap-warm") result = await warmSitemaps();
        else if (job === "uptime") {
          const r = await fetch(`${URL_}/functions/v1/uptime`, { method: "POST", headers: { apikey: SERVICE, Authorization: `Bearer ${SERVICE}`, "Content-Type": "application/json" }, body: "{}" });
          result = { status: r.status, ok: r.ok };
        } else if (job === "metrics") result = { rows: await rpcOr("admin_run_metrics", {}, async () => 0) };
        else return json({ error: "Unknown job." }, 400);
        await log("job_rerun", { job, result });
        return json({ ok: true, result });
      }

      case "audit":
        return json(await rpcOr("admin_audit", {
          p_q: String(b.q || ""), p_action: String(b.filter || ""), p_lim: Number(b.limit) || 50, p_off: Number(b.offset) || 0,
        }, async () => {
          const { data } = await db.from("admin_log").select("*").order("at", { ascending: false }).limit(60);
          return { total: (data || []).length, rows: data || [], actions: [] };
        }));

      case "content": {
        const corrections = await one(db.from("corrections").select("id,fixed_on,page,what").order("fixed_on", { ascending: false }).limit(20));
        return json({
          guides: GUIDES.map((g) => ({ ...g, url: `https://www.capitolreceipts.com/guides/${g.slug}` })),
          pages: [
            { name: "How we measure", url: "https://app.capitolreceipts.com/?go=how" },
            { name: "Where the data comes from", url: "https://app.capitolreceipts.com/?go=sources" },
            { name: "Corrections", url: "https://app.capitolreceipts.com/?go=corrections" },
            { name: "Support", url: "https://www.capitolreceipts.com/support" },
          ],
          corrections,
        });
      }

      case "announcements":
        return json(await one(db.from("sal_hub_announcements").select("*").order("created_at", { ascending: false }).limit(50)));

      case "announcement_save": {
        const title = String(b.title || "").trim().slice(0, 200);
        const body = String(b.body || "").trim().slice(0, 4000);
        if (!title) return json({ error: "Give the announcement a title." }, 400);
        const row = { title, body, level: ["info", "warn", "good"].includes(b.level) ? b.level : "info", active: b.active !== false, updated_at: new Date().toISOString() };
        if (b.id) await one(db.from("sal_hub_announcements").update(row).eq("id", b.id));
        else await one(db.from("sal_hub_announcements").insert(row));
        await log("announcement_save", { id: b.id || null, title });
        return json({ ok: true });
      }

      case "announcement_delete":
        await one(db.from("sal_hub_announcements").delete().eq("id", b.id));
        await log("announcement_delete", { id: b.id });
        return json({ ok: true });

      case "settings": {
        const [admins, flags, logRows] = await Promise.all([
          one(db.from("admins").select("*").order("added_at")),
          one(db.from("app_meta").select("key,value,updated_at").in("key", ["billing_emails", "updated", "asOf"])),
          one(db.from("admin_log").select("*").order("at", { ascending: false }).limit(60)),
        ]);
        return json({ admins, flags, log: logRows, me, keys: keyPresence() });
      }

      case "set_billing_emails": {
        const v = b.on ? "on" : "off";
        await one(db.from("app_meta").upsert({ key: "billing_emails", value: v, updated_at: new Date().toISOString() }));
        await log("billing_emails_" + v, null);
        return json({ ok: true });
      }

      case "roadmap": {
        const sync = await syncRoadmap(db).catch(() => ({ checked: 0, changed: 0 }));
        const items = await one(db.from("roadmap_items").select("*").order("sort").order("created_at"));
        return json({ items, sync });
      }

      case "roadmap_save": {
        const lanes = ["now", "next", "later", "done", "declined"], pris = ["critical", "high", "normal", "low"];
        const row: Record<string, unknown> = { updated_at: new Date().toISOString() };
        if (b.title !== undefined) { const t = String(b.title).trim().slice(0, 200); if (!t) return json({ error: "Give it a title." }, 400); row.title = t; }
        if (b.detail !== undefined) row.detail = String(b.detail).slice(0, 2000) || null;
        if (b.area !== undefined) row.area = String(b.area).slice(0, 80) || null;
        if (b.priority !== undefined && pris.includes(b.priority)) row.priority = b.priority;
        if (b.lane !== undefined && lanes.includes(b.lane)) { row.lane = b.lane; row.done_at = b.lane === "done" ? new Date().toISOString() : null; }
        if (b.id) {
          await one(db.from("roadmap_items").update(row).eq("id", b.id));
          await log("roadmap_update", { id: b.id, ...row });
        } else {
          if (!row.title) return json({ error: "Give it a title." }, 400);
          const { data: last } = await db.from("roadmap_items").select("sort").order("sort", { ascending: false }).limit(1).maybeSingle();
          row.lane = row.lane || "next"; row.sort = (last?.sort || 0) + 10;
          if (row.lane === "done") row.done_at = new Date().toISOString();
          await one(db.from("roadmap_items").insert(row));
          await log("roadmap_add", { title: row.title });
        }
        return json({ ok: true });
      }

      case "roadmap_delete":
        await one(db.from("roadmap_items").delete().eq("id", b.id));
        await log("roadmap_delete", { id: b.id });
        return json({ ok: true });

      case "admin_add": {
        const email = String(b.email || "").trim().toLowerCase();
        if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return json({ error: "Enter a valid email." }, 400);
        const r = ["owner", "admin", "support", "marketing", "readonly"].includes(b.role) ? b.role : "support";
        await one(db.from("admins").upsert({ email, role: r }));
        await log("admin_add", { email, role: r });
        return json({ ok: true });
      }

      case "admin_remove": {
        const email = String(b.email || "").toLowerCase();
        if (email === me) return json({ error: "You can't remove yourself." }, 400);
        await one(db.from("admins").delete().eq("email", email));
        await log("admin_remove", { email });
        return json({ ok: true });
      }

      case "export_log":
        await log("export", { kind: String(b.kind || "csv") });
        return json({ ok: true });

      default:
        return json({ error: "unknown_action" }, 400);
    }
  } catch (e) {
    return json({ error: String((e as Error).message || e) }, 500);
  }
});
