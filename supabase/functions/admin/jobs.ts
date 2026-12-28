const REPO = "Capitol-Receipts/capitolreceipts-app";
const GH = () => Deno.env.get("GH_ADMIN_TOKEN") || Deno.env.get("GITHUB_TOKEN") || "";

export function githubConfigured() { return !!GH(); }

export async function workflowRuns() {
  try {
    const headers: Record<string, string> = { "User-Agent": "capitolreceipts-admin", Accept: "application/vnd.github+json" };
    if (GH()) headers.Authorization = `Bearer ${GH()}`;
    const r = await fetch(`https://api.github.com/repos/${REPO}/actions/runs?per_page=20`, { headers });
    if (!r.ok) return [];
    const j = await r.json();
    return (j.workflow_runs || []).map((w: any) => ({
      id: w.id, name: w.name, status: w.status, conclusion: w.conclusion, at: w.created_at, url: w.html_url,
      event: w.event,
    }));
  } catch { return []; }
}

export async function dispatchWorkflow(file: string, inputs: Record<string, unknown> = {}) {
  if (!GH()) throw new Error("Waiting on a GitHub token that can start workflows.");
  const r = await fetch(`https://api.github.com/repos/${REPO}/actions/workflows/${file}/dispatches`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${GH()}`,
      Accept: "application/vnd.github+json",
      "User-Agent": "capitolreceipts-admin",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ ref: "main", inputs }),
  });
  if (!r.ok) throw new Error(`GitHub answered ${r.status} when starting ${file}.`);
  return { ok: true };
}

export async function warmSitemaps() {
  const idx = await (await fetch("https://www.capitolreceipts.com/sitemap.xml", {
    headers: { "User-Agent": "CapitolReceipts admin warm" },
    signal: AbortSignal.timeout(60000),
  })).text();
  const urls = [...idx.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]).slice(0, 40);
  const statuses: number[] = [];
  for (const u of urls) {
    try {
      const r = await fetch(u, { headers: { "User-Agent": "CapitolReceipts admin warm" }, signal: AbortSignal.timeout(30000) });
      statuses.push(r.status);
    } catch { statuses.push(0); }
  }
  return { sitemaps: urls.length, ok: statuses.filter((s) => s === 200).length };
}

export async function warmCache() {
  const paths = [
    "members?select=lite&order=ord&limit=1000&offset=0",
    "app_meta?select=key,value&key=eq.asOf",
    "rpc/get_light?kind=people",
  ];
  const out: { path: string; status: number }[] = [];
  for (const p of paths) {
    try {
      const r = await fetch("https://app.capitolreceipts.com/api/db?q=" + encodeURIComponent(p), {
        headers: { "Accept-Encoding": "gzip" },
        signal: AbortSignal.timeout(30000),
      });
      out.push({ path: p.split("?")[0], status: r.status });
    } catch { out.push({ path: p.split("?")[0], status: 0 }); }
  }
  return { warmed: out };
}

export function keyPresence() {
  const names = [
    "STRIPE_SECRET_KEY", "STRIPE_WEBHOOK_SECRET", "RESEND_API_KEY", "RESEND_WEBHOOK_SECRET",
    "REVENUECAT_WEBHOOK_AUTH", "APNS_KEY", "FCM_SERVICE_ACCOUNT", "APPLE_SIWA_KEY",
    "GH_ADMIN_TOKEN", "GITHUB_TOKEN", "SUPPORT_INBOX", "ALERT_EMAIL",
  ];
  const keys: Record<string, boolean> = {};
  for (const n of names) keys[n] = !!Deno.env.get(n);
  keys.STRIPE_LIVE = /^(sk|rk)_live_/.test(Deno.env.get("STRIPE_SECRET_KEY") || "");
  return keys;
}
