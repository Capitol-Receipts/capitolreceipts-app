# Server-only tables

These twelve tables have row-level security on and **no policies**, so the public and signed-in API keys can't read or write them. Only edge functions using the server key and private database functions touch them. `supabase/tests/rls.sql` fails CI if any of them gains a policy, and `api/db.js` refuses them (tested in `tests/db-proxy.test.js`).

| Table | Used by (server key only) | Browser code |
|---|---|---|
| admin_log | admin | none |
| admin_user_notes | admin | none |
| email_template_overrides | admin, stripe-webhook, send-alerts | none |
| admins | admin (MFA-checked admin list) | none |
| app_daily_metrics | database functions only: filled by the daily metrics job, read by the admin marketing report | none |
| alert_log | send-alerts, account (delete), admin | none |
| apple_tokens | apple-token, account (delete) | none |
| billing_email_log | stripe-webhook, account (delete), admin | none |
| campaigns | admin, and its marketing report | none |
| marketing_spend_daily | database functions behind the admin marketing report | none |
| portfolio_goals | nothing (unused; keep locked or drop later) | none |
| roadmap_items | admin, uptime (roadmap sync) | none |
| signup_attribution | database functions only: filled at sign-up, read by the admin marketing report | none |
| support_requests | support, inbound-email, admin | none |

Checked November 9, 2026 by searching the repo for each table name.  
Four tables added December 23, 2026 (`app_daily_metrics`, `campaigns`, `marketing_spend_daily`, `signup_attribution`).
