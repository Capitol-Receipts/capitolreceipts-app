/* Local seed for screenshots and preview. Never used against production. */
const now = Date.now();
const iso = (hoursAgo: number) => new Date(now - hoursAgo * 36e5).toISOString();
const day = (daysAgo: number) => new Date(now - daysAgo * 864e5).toISOString().slice(0, 10);

const people = [
  { id: "11111111-1111-4111-8111-111111111111", email: "alex.reader@example.com", created_at: iso(80), last_sign_in_at: iso(3), confirmed: true, pro: true, status: "trialing", plan: "monthly", trial_ends: iso(-200), period_end: iso(-200), following: 4, home: "PA08", weekly_email: true, source: "stripe", stripe_customer: "cus_preview1" },
  { id: "22222222-2222-4222-8222-222222222222", email: "jordan.watch@example.com", created_at: iso(200), last_sign_in_at: iso(20), confirmed: true, pro: false, status: null, plan: null, following: 2, home: "NY12", weekly_email: true, source: null },
  { id: "33333333-3333-4333-8333-333333333333", email: "sam.comp@example.com", created_at: iso(400), last_sign_in_at: iso(10), confirmed: true, pro: true, status: "active", plan: "comp", period_end: iso(-800), following: 1, home: "CA12", weekly_email: false, source: "comp" },
  { id: "44444444-4444-4444-8444-444444444444", email: "riley.free@example.com", created_at: iso(30), last_sign_in_at: iso(6), confirmed: true, pro: false, following: 0, home: "TX07", weekly_email: false },
  { id: "55555555-5555-4555-8555-555555555555", email: "casey.news@example.com", created_at: iso(12), last_sign_in_at: iso(2), confirmed: false, pro: false, following: 0, weekly_email: false },
  { id: "66666666-6666-4666-8666-666666666666", email: "morgan.store@example.com", created_at: iso(90), last_sign_in_at: iso(8), confirmed: true, pro: true, status: "active", plan: "yearly", period_end: iso(-2000), following: 6, home: "WA07", weekly_email: true, source: "app_store" },
  { id: "77777777-7777-4777-8777-777777777777", email: "drew.past@example.com", created_at: iso(500), last_sign_in_at: iso(40), confirmed: true, pro: true, status: "past_due", plan: "monthly", following: 3, home: "IL09", weekly_email: true, source: "stripe", stripe_customer: "cus_preview2" },
  { id: "88888888-8888-4888-8888-888888888888", email: "quinn.follow@example.com", created_at: iso(60), last_sign_in_at: iso(1), confirmed: true, pro: false, following: 5, home: "GA05", weekly_email: true },
];

const support = [
  { id: 41, created_at: iso(5), email: "alex.reader@example.com", name: "Alex", topic: "billing", message: "My free week ended and I want to keep Pro. Where do I add a card?", status: "open", replies: [], platform: "web", plan: "trial", user_id: people[0].id },
  { id: 40, created_at: iso(9), email: "pat@example.com", name: "Pat", topic: "data", message: "The trade date on one filing looks a day off.", status: "open", replies: [], platform: "web" },
  { id: 39, created_at: iso(14), email: "jordan.watch@example.com", name: "Jordan", topic: "alerts", message: "I turned on the weekly email but have not received one yet.", status: "open", replies: [], platform: "ios", user_id: people[1].id },
  { id: 38, created_at: iso(20), email: "lee@example.com", name: "Lee", topic: "account", message: "I cannot sign in after changing my email.", status: "open", replies: [], platform: "web" },
  { id: 37, created_at: iso(28), email: "sam.comp@example.com", name: "Sam", topic: "app", message: "The follows list is empty on my phone.", status: "open", replies: [], platform: "ios", user_id: people[2].id },
  { id: 30, created_at: iso(80), email: "spam.bot@example.com", name: "", topic: "other", message: "Buy cheap ads now.", status: "spam", replies: [], platform: "web" },
];

export const PREVIEW = {
  me: { email: "owner@example.com", role: "owner", keys: { STRIPE_SECRET_KEY: true, RESEND_API_KEY: true, GH_ADMIN_TOKEN: false, REVENUECAT_WEBHOOK_AUTH: true, STRIPE_LIVE: false } },
  badges: { support_open: 5, reports_open: 0, past_due: 1, recent_errors: 0, needs_you: 6 },
  overview: {
    stats: {
      users: 8, users_7d: 3, users_30d: 3, confirmed: 7, active_7d: 3, support_open: 5,
      pro: 4, paying: 2, trialing: 1, comp: 1, past_due: 1, canceled_30d: 0,
      reports_open: 0, reports_total: 0, following_users: 6, weekly_email_on: 5,
      billing_emails_on: true, alert_emails_7d: 4, billing_emails_7d: 1,
      data_asof: { votes: day(1), money: day(2) }, data_updated: { at: iso(16) },
      signups_by_day: Array.from({ length: 30 }, (_, i) => [day(29 - i), i > 26 ? 1 : 0]),
      monthly: 1, yearly: 1,
    },
    revenue: { configured: true, live: false, mrr: 0, arr: 0, active: 0, trialing: 1, canceling: 0, revenue_30d: 0, refunds_30d: 0, charges_30d: 0, failed_30d: 0, by_day: {}, available: 0, pending: 0, recent: [], subscriptions: [] },
    runs: [
      { name: "Daily data update", status: "completed", conclusion: "success", at: iso(16), url: "https://github.com/Capitol-Receipts/capitolreceipts-app/actions" },
      { name: "Warm the data cache", status: "completed", conclusion: "success", at: iso(15), url: "https://github.com/Capitol-Receipts/capitolreceipts-app/actions" },
    ],
    status: [
      { service: "app", label: "App", ok: true, last_ms: 180, checked_at: iso(0.1), changed_at: iso(40) },
      { service: "www", label: "Website", ok: true, last_ms: 140, checked_at: iso(0.1), changed_at: iso(40) },
      { service: "db", label: "Data proxy", ok: true, last_ms: 90, checked_at: iso(0.1), changed_at: iso(40) },
    ],
    recent: [{ at: iso(4), admin: "owner@example.com", action: "support_reply" }],
  },
  people,
  support,
  reports: [] as unknown[],
  corrections: [{ id: 1, fixed_on: day(12), page: "Rep. Example, stock trades", what: "Corrected a filing date after a reader report.", before: "Mar 2", after: "Mar 3" }],
  signups: [
    { id: 1, created_at: iso(10), kind: "list", email: "press@example.com", name: "Press desk", org: "Local paper", note: "Weekly records", status: "new" },
    { id: 2, created_at: iso(40), kind: "newsroom", email: "news@example.com", name: "Newsroom", org: "City desk", team_size: "4", status: "handled" },
  ],
  follows: {
    total: 6, following_users: 6, weekly_email_on: 5,
    rows: people.filter((p) => p.following).map((p) => ({ id: p.id, email: p.email, home: p.home, following_n: p.following, stocks_n: p.pro ? 2 : 0, bills_n: 0, weekly_email: p.weekly_email, briefing: !!p.pro, last_alert: p.weekly_email ? iso(30) : null })),
  },
  emails: {
    billing: [{ kind: "trial_ending", sent_at: iso(6), user_id: people[0].id }],
    alerts: people.filter((p) => p.weekly_email).map((p) => ({ user_id: p.id, email: p.email, last_sent: iso(30) })),
    recent: [{ at: iso(6), to: "alex.reader@example.com", subject: "Your free trial of Pro ends soon", status: "delivered" }],
    resend: true,
  },
  billing: {
    revenue: { configured: true, live: false, mrr: 0, arr: 0, active: 0, trialing: 1, canceling: 0, revenue_30d: 0, charges_30d: 0, failed_30d: 0, refunds_30d: 0, available: 0, pending: 0, recent: [], subscriptions: [{ id: "sub_preview", status: "trialing", email: "alex.reader@example.com", plan: "monthly", cancel_at_period_end: false }] },
    subscriptions: people.filter((p) => p.plan).map((p) => ({ user_id: p.id, email: p.email, status: p.status, plan: p.plan, source: p.source, period_end: p.period_end, stripe_customer: p.stripe_customer, stripe_sub: p.source === "stripe" ? "sub_preview" : null })),
    sources: { stripe: 2, app_store: 1, play_store: 0, comp: 1, other: 0 },
    revenuecat: { webhook: true, entitlement: "capitol_receipts_pro", android_key: false },
    plans: [{ name: "Pro monthly", price: "$5.99", lookup: "pro_monthly_599" }, { name: "Pro yearly", price: "$39.99", lookup: "pro_yearly_3999" }],
  },
  jobs: {
    runs: [] as unknown[],
    github: false,
    meta: { cache: [{ kind: "bills", updated_at: iso(16) }, { kind: "lists", updated_at: iso(16) }, { kind: "people", updated_at: iso(16) }], updated: { at: iso(16) }, as_of: { votes: day(1) }, status: [] },
    schedule: [
      { name: "Daily data update", where: "GitHub Actions", when: "Several times each weekday" },
      { name: "Uptime check", where: "Database", when: "Every 5 minutes" },
      { name: "Sitemap warm", where: "Vercel Cron", when: "Twice a day" },
    ],
  },
  analytics: {
    daily: Array.from({ length: 14 }, (_, i) => ({ date: day(13 - i), signups: i > 10 ? 1 : 0, active: 2, paying: 2, trials: 1, spend_cents: 0, tickets_open: 5, mrr_cents: 0 })),
    following_users: 6, weekly_email_on: 5, briefing_on: 2, push_devices: 1,
  },
  marketing: {
    signups: 3, new_paying: 0, attributed_share: 40, spend: [], daily: Array.from({ length: 14 }, (_, i) => ({ date: day(13 - i), signups: i > 10 ? 1 : 0 })),
    channels: [{ channel: "direct", signups: 2, paid: 0 }, { channel: "organic", signups: 1, paid: 0 }],
    campaigns: [], by_campaign: [], campaign_list: [],
  },
  settings: {
    me: "owner@example.com",
    admins: [{ email: "owner@example.com", role: "owner", added_at: iso(800) }],
    flags: [{ key: "billing_emails", value: "on" }],
    log: [{ at: iso(4), admin: "owner@example.com", action: "support_reply", detail: { id: 36 } }],
    keys: { STRIPE_SECRET_KEY: true, RESEND_API_KEY: true, GH_ADMIN_TOKEN: false },
  },
  audit: { total: 1, rows: [{ id: 1, at: iso(4), admin: "owner@example.com", action: "support_reply", reason: null, source: "portal" }], actions: ["support_reply"] },
  roadmap: {
    sync: { checked: 2, changed: 0 },
    items: [
      { id: "r1", title: "Turn on authenticator sign-in for admins", area: "1. Launch", lane: "now", priority: "critical", detail: "Admins should use an authenticator app.", check_key: "admin_mfa" },
      { id: "r2", title: "Add the Android purchase key", area: "3. Google Play", lane: "next", priority: "high", detail: "Pro cannot be bought on Android until the key is set.", check_key: "rc_keys" },
      { id: "r3", title: "Ship the first public site", area: "1. Launch", lane: "done", priority: "normal", done_at: iso(400) },
    ],
  },
  announcements: [{ id: "a1", title: "Holiday hours", body: "Support replies may be slower this week.", level: "info", active: true, created_at: iso(20) }],
  content: {
    guides: [
      { slug: "capitol-trades", title: "How to track Capitol trades", url: "https://www.capitolreceipts.com/guides/capitol-trades" },
      { slug: "stock-act", title: "What the STOCK Act requires", url: "https://www.capitolreceipts.com/guides/stock-act" },
    ],
    pages: [{ name: "Corrections", url: "https://app.capitolreceipts.com/?go=corrections" }],
    corrections: [],
  },
};

export function previewApi(action: string, body: Record<string, unknown> = {}) {
  if (action === "me") return PREVIEW.me;
  if (action === "badges") return PREVIEW.badges;
  if (action === "overview") return PREVIEW.overview;
  if (action === "users") {
    const q = String(body.q || "").toLowerCase();
    const rows = PREVIEW.people.filter((p) => !q || p.email.includes(q));
    return { total: rows.length, rows };
  }
  if (action === "user_detail") {
    const p = PREVIEW.people.find((x) => x.id === body.user_id) || PREVIEW.people[0];
    return { ...p, subscription: { status: p.status, plan: p.plan, source: p.source, stripe_customer: p.stripe_customer }, prefs: { following: ["P000197"], stocks: [], bills: [], alerts: { email: p.weekly_email }, home: p.home }, notes: [{ id: 1, admin: "owner@example.com", body: "Comped for a classroom demo.", created_at: iso(50) }], support: PREVIEW.support.filter((s) => s.user_id === p.id), billing_emails: [] };
  }
  if (action === "support") {
    const st = String(body.status || "open");
    return st === "all" ? PREVIEW.support : PREVIEW.support.filter((s) => s.status === st);
  }
  if (action === "reports") return PREVIEW.reports;
  if (action === "corrections") return PREVIEW.corrections;
  if (action === "signups") return PREVIEW.signups;
  if (action === "follows") return PREVIEW.follows;
  if (action === "follow_detail") return { id: body.user_id, email: PREVIEW.people.find((p) => p.id === body.user_id)?.email, prefs: { following: ["P000197", "S000033"], stocks: ["AAPL"], bills: [], alerts: { email: true } } };
  if (action === "emails") return PREVIEW.emails;
  if (action === "billing") return PREVIEW.billing;
  if (action === "jobs") return { ...PREVIEW.jobs, runs: PREVIEW.overview.runs, meta: { ...PREVIEW.jobs.meta, status: PREVIEW.overview.status } };
  if (action === "analytics") return PREVIEW.analytics;
  if (action === "marketing") return PREVIEW.marketing;
  if (action === "settings") return PREVIEW.settings;
  if (action === "audit") return PREVIEW.audit;
  if (action === "roadmap") return PREVIEW.roadmap;
  if (action === "announcements") return PREVIEW.announcements;
  if (action === "content") return PREVIEW.content;
  if (action === "email_templates") {
    const html = (title: string, intro: string, extra: string) => `<!doctype html><html><body style="margin:0;background:#fff;font-family:Arial,sans-serif"><div style="max-width:600px;margin:0 auto;background:#fff"><div style="height:6px;background:#C8323A"></div><div style="padding:22px 28px 8px;background:#031C42;color:#fff;font-weight:800">Capitol Receipts</div><div style="padding:22px 28px 28px"><h1 style="margin:0 0 14px;color:#031C42;font-size:28px">${title}</h1><p style="margin:0 0 12px;font:16px/1.55 Arial,sans-serif;color:#1f2937">${intro}</p>${extra}<p style="margin:24px 0 0;padding-top:16px;border-top:1px solid #C9D1E3;font-size:12.5px;color:#475569">Capitol Receipts. Reply to this email if you have a question.</p></div><div style="padding:20px 28px;background:#031C42;color:#CBD5E1;font-size:12px"><a href="https://app.capitolreceipts.com" style="color:#F39C52;text-decoration:none">app.capitolreceipts.com</a> · Terms · Privacy</div></div></body></html>`;
    return { templates: [
      { key: "receipt", name: "Receipt", subject: "Your Capitol Receipts receipt", body: "Your payment went through and Pro is active.", html: html("Thanks. You're paid up.", "Your payment went through and Pro is active.", "<p><b>Amount paid</b> $5.99</p><p><a href='https://app.capitolreceipts.com/?go=pro'>Open Capitol Receipts</a></p>") },
      { key: "failed", name: "Payment failed", subject: "Your Capitol Receipts payment didn't go through", body: "Update your card to keep Pro.", html: html("Your payment didn't go through", "We could not charge your card.", "<p><a href='https://app.capitolreceipts.com/?go=pro'>Update my card</a></p>") },
      { key: "upcoming", name: "Renewal reminder", subject: "Pro renews soon", body: "Your Pro plan renews automatically.", html: html("Your Pro year renews soon", "Your Pro plan renews automatically.", "<p><a href='https://app.capitolreceipts.com/?go=pro'>Review my plan</a></p>") },
      { key: "trial_ending", name: "Free week ending", subject: "Your free trial of Pro ends soon", body: "The card on file will be charged unless you cancel.", html: html("Your free trial ends soon", "Your free trial ends soon.", "<p><a href='https://app.capitolreceipts.com/?go=pro'>Review my plan</a></p>") },
      { key: "canceling", name: "Cancellation scheduled", subject: "Your Pro plan is set to end", body: "You will keep Pro until the period ends.", html: html("Your Pro plan is set to end", "You will keep Pro until the period ends.", "<p><a href='https://app.capitolreceipts.com/?go=pro'>Keep Pro</a></p>") },
      { key: "ended", name: "Pro ended", subject: "Your Pro plan has ended", body: "Your account is still here, and it is free.", html: html("Your Pro plan has ended", "Your account is still here, and it is free.", "<p><a href='https://app.capitolreceipts.com/?go=pro'>Come back to Pro</a></p>") },
      { key: "weekly_alert", name: "Weekly update", subject: "Your weekly Capitol Receipts update", body: "What the people you follow did this week, from public records.", html: html("Your week in Congress", "What the people you follow did this week.", "<p><b>Sen. Example</b>: 2 new trades.</p>") },
      { key: "pro_alert", name: "Pro alert", subject: "Your Capitol Receipts alerts", body: "New filings on the people, stocks, and bills you watch.", html: html("Your Capitol Receipts alerts", "New filings on the people you watch.", "<p><b>Rep. Example</b>: bought ACME.</p>") },
      { key: "weekly_briefing", name: "Weekly briefing", subject: "Your week in Congress", body: "The trades, votes, laws, and lobbying from the last seven days.", html: html("Your week in Congress", "The last seven days from public records.", "<p><b>Closest votes</b>: 218 to 214.</p>") },
    ] };
  }
  if (action === "keys") return { keys: PREVIEW.me.keys, github: false, stripe_live: false };
  if (action === "search") {
    const q = String(body.q || "").toLowerCase();
    return { users: PREVIEW.people.filter((p) => p.email.includes(q)).slice(0, 8), support: PREVIEW.support.filter((s) => s.email.includes(q) || String(s.id) === q), signups: PREVIEW.signups.filter((s) => s.email.includes(q)), reports: [] };
  }
  return { ok: true, preview: true };
}
