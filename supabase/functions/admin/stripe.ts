const STRIPE = () => Deno.env.get("STRIPE_SECRET_KEY") || "";

export const stripeConfigured = () => !!STRIPE();
export const stripeLive = () => /^(sk|rk)_live_/.test(STRIPE());

export async function sget(path: string) {
  const r = await fetch(`https://api.stripe.com/v1/${path}`, { headers: { Authorization: `Bearer ${STRIPE()}` } });
  if (!r.ok) throw new Error(`Stripe ${r.status}`);
  return r.json();
}

export async function spost(path: string, params: Record<string, string>, idempotencyKey?: string) {
  const headers: Record<string, string> = { Authorization: `Bearer ${STRIPE()}`, "Content-Type": "application/x-www-form-urlencoded" };
  if (idempotencyKey) headers["Idempotency-Key"] = idempotencyKey;
  const r = await fetch(`https://api.stripe.com/v1/${path}`, {
    method: "POST",
    headers,
    body: new URLSearchParams(params),
  });
  const j = await r.json();
  if (!r.ok) throw new Error(j?.error?.message || `Stripe ${r.status}`);
  return j;
}

export async function sdel(path: string) {
  const r = await fetch(`https://api.stripe.com/v1/${path}`, {
    method: "DELETE",
    headers: { Authorization: `Bearer ${STRIPE()}` },
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok && r.status !== 404) throw new Error(j?.error?.message || `Stripe ${r.status}`);
  return j;
}

export async function stripeAll(path: string, max = 500) {
  const out: any[] = [];
  let after = "";
  while (out.length < max) {
    const j = await sget(`${path}${path.includes("?") ? "&" : "?"}limit=100${after ? `&starting_after=${after}` : ""}`);
    out.push(...j.data);
    if (!j.has_more || !j.data.length) break;
    after = j.data[j.data.length - 1].id;
  }
  return out;
}

export async function revenue() {
  if (!STRIPE()) return { configured: false };
  const since = Math.floor(Date.now() / 1000) - 30 * 86400;
  const [subs, charges, bal] = await Promise.all([
    stripeAll("subscriptions?status=all&expand[]=data.items.data.price", 1000),
    stripeAll(`charges?created[gte]=${since}`, 1000),
    sget("balance"),
  ]);
  let mrr = 0, active = 0, trialing = 0, canceling = 0;
  for (const s of subs) {
    if (s.status === "trialing") trialing++;
    if (s.status !== "active" && s.status !== "past_due") continue;
    active++;
    if (s.cancel_at_period_end || s.cancel_at) canceling++;
    for (const it of s.items?.data || []) {
      const p = it.price || {}, amt = (p.unit_amount || 0) * (it.quantity || 1);
      mrr += p.recurring?.interval === "year" ? amt / 12 : p.recurring?.interval === "month" ? amt : 0;
    }
  }
  const paid = charges.filter((c) => c.paid && c.status === "succeeded");
  const gross = paid.reduce((a, c) => a + c.amount, 0), refunded = paid.reduce((a, c) => a + (c.amount_refunded || 0), 0);
  const byDay: Record<string, number> = {};
  for (const c of paid) {
    const d = new Date(c.created * 1000).toISOString().slice(0, 10);
    byDay[d] = (byDay[d] || 0) + c.amount - (c.amount_refunded || 0);
  }
  const sum = (arr: any[]) => arr.filter((b) => b.currency === "usd").reduce((a, b) => a + b.amount, 0);
  return {
    configured: true, live: stripeLive(), mrr: Math.round(mrr), arr: Math.round(mrr * 12), active, trialing, canceling,
    revenue_30d: gross - refunded, refunds_30d: refunded, charges_30d: paid.length,
    failed_30d: charges.filter((c) => c.status === "failed").length,
    by_day: byDay, available: sum(bal.available || []), pending: sum(bal.pending || []),
    recent: paid.slice(0, 25).map((c) => ({
      id: c.id, at: c.created, amount: c.amount, refunded_amount: c.amount_refunded || 0,
      email: c.billing_details?.email || c.receipt_email || "", desc: c.description || "",
      refunded: !!c.amount_refunded, customer: typeof c.customer === "string" ? c.customer : c.customer?.id || "",
    })),
    subscriptions: subs.slice(0, 100).map((s) => ({
      id: s.id, status: s.status, customer: typeof s.customer === "string" ? s.customer : s.customer?.id || "",
      email: s.customer?.email || "", cancel_at_period_end: !!s.cancel_at_period_end,
      current_period_end: s.current_period_end, trial_end: s.trial_end,
      plan: s.items?.data?.[0]?.price?.recurring?.interval === "year" ? "yearly" : "monthly",
    })),
  };
}
