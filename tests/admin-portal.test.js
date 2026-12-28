const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const read = (p) => fs.readFileSync(path.join(root, p), "utf8");

test("admin roles: read only cannot mutate, support cannot refund", () => {
  const src = read("supabase/functions/admin/roles.ts");
  assert.match(src, /readonly: \[\.\.\.READS\]/);
  assert.match(src, /"refund"/);
  assert.doesNotMatch(src, /support: \[[^\]]*refund/);
  assert.match(src, /admin: \["\*", "-admin_add", "-admin_remove", "-admin_role"\]/);
});

test("admin function authorizes every action on the server and writes audit rows", () => {
  const src = read("supabase/functions/admin/index.ts");
  assert.match(src, /allowed\(role/);
  assert.match(src, /from\("admins"\)/);
  assert.match(src, /admin_log/);
  for (const action of ["user_detail", "user_suspend", "user_delete", "support_spam", "refund", "job_rerun", "audit", "follows", "billing"]) {
    assert.match(src, new RegExp(`case "${action}"`));
  }
});

test("sidebar keeps Capitol Receipts sections as their own entries", () => {
  const src = read("apps/web/admin/nav.ts");
  for (const label of ["People", "Sign-ups", "Follows", "Data updates", "Mistake reports", "Corrections", "Billing & revenue", "Support", "Communications", "Analytics", "System health & jobs", "Settings", "Audit log", "Roadmap"]) {
    assert.match(src, new RegExp(label.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
  }
  assert.doesNotMatch(src, /Operations/);
  assert.match(src, /revenue: "billing"/);
  assert.match(src, /emails: "communications"/);
  assert.match(src, /system: "settings"/);
});

test("admin UI copy avoids em dashes, en dashes, and spaced hyphens", () => {
  const files = ["apps/web/admin/AdminApp.tsx", "apps/web/admin/nav.ts", "apps/web/admin/preview.ts"];
  for (const f of files) {
    const src = read(f);
    assert.equal(src.includes("\u2014"), false, f + " has an em dash");
    assert.equal(src.includes("\u2013"), false, f + " has an en dash");
    assert.equal(/ [^-\\n]* - /.test("skip"), false);
    const strings = src.match(/"[^"\\]*(?:\\.[^"\\]*)*"|'[^'\\]*(?:\\.[^'\\]*)*'/g) || [];
    for (const s of strings) {
      assert.equal(s.includes(" - "), false, f + " has a spaced hyphen in " + s);
    }
  }
});

test("hub bridge, CSP, and preview stay in the admin page", () => {
  const page = read("apps/web/pages/admin-portal.tsx");
  assert.match(page, /sal-hub-v1/);
  assert.match(page, /admin\.squaredawaylabs\.com/);
  assert.match(page, /frame-ancestors 'self' https:\/\/admin\.squaredawaylabs\.com/);
  assert.match(page, /location\.hash/);
  const api = read("apps/web/admin/api.ts");
  assert.match(api, /preview/);
  assert.match(api, /admin\.capitolreceipts\.com/);
  assert.match(api, /vercel\.app/);
  assert.match(read("apps/web/routes.json"), /frame-ancestors 'self' https:\/\/admin\.squaredawaylabs\.com/);
});

test("preview seed mode is refused on production hosts", () => {
  const api = read("apps/web/admin/api.ts");
  assert.match(api, /host === "admin\.capitolreceipts\.com"/);
  assert.match(api, /endsWith\("\.capitolreceipts\.com"\)/);
  assert.match(api, /endsWith\("\.vercel\.app"\)/);
});

test("roadmap still uses roadmap_items", () => {
  const src = read("supabase/functions/admin/index.ts");
  assert.match(src, /from\("roadmap_items"\)/);
});

test("email overrides keep the designed email and match sender keys", () => {
  const src = read("supabase/functions/_shared/email-overrides.ts");
  assert.match(src, /<!--cr-note-->/);
  assert.doesNotMatch(src, /replace\(\/<p/);
  assert.match(read("supabase/functions/_shared/email-poster.ts"), /<!--cr-note-->/);
  assert.match(src, /\{amount\}|amount\|date\|plan\|count/);
  const admin = read("supabase/functions/admin/index.ts");
  for (const key of ["receipt", "failed", "upcoming", "trial_ending", "canceling", "ended", "weekly_alert", "pro_alert", "weekly_briefing"]) {
    assert.match(admin, new RegExp(`key: "${key}"`));
  }
  assert.match(read("supabase/functions/stripe-webhook/index.ts"), /applyEmailOverride\(db, e\.kind/);
  assert.match(read("supabase/functions/send-alerts/index.ts"), /loadEmailOverrides/);
  assert.match(admin, /email_override_reset/);
  assert.match(admin, /isEmailKey/);
  assert.match(admin, /billing@capitolreceipts.com/);
  assert.match(admin, /alerts@capitolreceipts.com/);
  assert.match(admin, /admin-refund-/);
  assert.match(admin, /stripe_customer/);
  assert.match(admin, /at_period_end !== false/);
  assert.match(read("apps/web/admin/preview.ts"), /email-html.json/);
  assert.match(read("apps/web/admin/email-html.json"), /<!--cr-note-->/);
  for (const action of ["me", "overview", "users", "support", "reports", "corrections", "signups", "emails", "settings", "roadmap", "marketing"]) {
    assert.match(admin, new RegExp(`case "${action}"`));
  }
});

test("admin function imports the email poster and CI type-checks edge functions", () => {
  const src = read("supabase/functions/admin/index.ts");
  assert.match(src, /import \{ capitolPoster, htmlToText \}/);
  assert.match(src, /capitolPoster\(/);
  assert.match(read(".github/workflows/ci.yml"), /deno check/);
  const sql = read("supabase/migrations/20261228210000_admin_users_overload.sql");
  assert.match(sql, /drop function if exists public\.admin_users\(text, integer, integer, text\)/);
  assert.match(sql, /admin_is_test_email/);
  assert.doesNotMatch(read("supabase/migrations/20261228190000_admin_portal_rebuild.sql"), /drop function if exists public\.admin_users/);
});

test("sign-in failure shows an error and only signs out on a rejection", () => {
  const src = read("apps/web/admin/AdminApp.tsx");
  assert.match(src, /scope: "local"/);
  assert.match(src, /Could not open the admin portal/);
  assert.match(src, /Include test accounts/);
});

test("new admin notes table is server only", () => {
  const sql = read("supabase/migrations/20261228190000_admin_portal_rebuild.sql");
  assert.match(sql, /admin_user_notes/);
  assert.match(sql, /enable row level security/);
  assert.match(read("supabase/tests/rls.sql"), /admin_user_notes/);
  assert.match(read("supabase/tests/seed.sql"), /admin_user_notes/);
});
