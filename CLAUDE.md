# Capitol Receipts: Repo Instructions

@docs/STANDARD.md

The shared standard above applies in full. This file adds what's specific to Capitol Receipts.
Where the two disagree, this file wins. `README.md` and `docs/OPERATIONS.md` hold the full
operating notes (data pipeline, loader, releases); read them before changing those parts.

## What this app is

Who's in Congress, who pays them and how they vote: a nonpartisan app built on public records (FEC, House and
Senate disclosures, Voteview, lobbying and ethics filings). B2C, free with a paid Pro plan.

## Where things run

| Surface | URL | Vercel project (team Capitol Receipts) | Folder |
|---|---|---|---|
| Marketing site | capitolreceipts.com (redirects to www) | `capitol-receipts-marketing` | `apps/site` |
| App | app.capitolreceipts.com | `capitol-receipts` | `apps/web` |
| Admin | admin.capitolreceipts.com | `capitol-receipts-admin` | `apps/web` (admin routes) |
| Old site project | none (kept, not serving) | `capitol-receipts-site` | |
| Phone app | not released; Capacitor shell in `apps/mobile`, Expo WebView app in `apps/mobile-expo` | EAS project not created yet (`eas init` not run) | `apps/mobile-expo` |

- **GitHub:** `Capitol-Receipts/capitolreceipts-app`
- **Supabase project:** `hxgckcriehvrolwnabpd`. Never point this app at any other project.
- **Email from:** hello@capitolreceipts.com (Resend; DKIM present; DMARC is `p=none`)
- **Stripe account:** Capitol Receipts (Pro product; prices found by lookup keys `pro_monthly_599` and `pro_yearly_3999` in `supabase/functions/billing`)
- **RevenueCat project:** Capitol Receipts, entitlement `capitol_receipts_pro` (`entle3762b656e`), offering `default`; its webhook calls the `appstore-webhook` function (`REVENUECAT_WEBHOOK_AUTH`). iOS SDK key comes from `EXPO_PUBLIC_RC_IOS_KEY`; the Android key is not set yet
- **PostHog `app` value:** `capitol-receipts`
- **Supabase plan:** Free (not confirmed from here). **Backups:** backup workflow (`.github/workflows/backup.yml`, daily, restores into a fresh database and compares row counts; `SUPABASE_DB_URL` is already set, `BACKUP_PASSPHRASE` is needed). **Last test restore:** never
- **Paying customers yet:** no (1 Stripe trial, 5 accounts), so no staging

**Before going live:** the app must pass `docs/LAUNCH-CHECK.md` (every item PASS or N/A with a reason), with results saved to `docs/LAUNCH-REPORT.md`. Run it again before every major release.

## Where this app differs from the standard

| Gap | Now or later |
|---|---|
| Pro price: the owner's list says $0.99 a month; Stripe, the site and the code charge $5.99 a month or $39.99 a year | Owner decides (changing live prices needs his OK) |
| Backups were missing | Fixed 11 Dec 2026: workflow added, waiting on `BACKUP_PASSPHRASE` |
| Phone app is a WebView (Capacitor shell plus an Expo WebView app), not a native Expo Router app; no EAS project | Later: roadmap |
| The app screens are plain JavaScript in `apps/web/public/app/js` inside a React shell; no `apps/admin` folder | Later: roadmap |
| RevenueCat Android key is empty, so Pro can't be bought on Android yet | Later, with the Google Play listing |
| `uptime-check` pg_cron job calls the `uptime` edge function out of the database | Kept on purpose: it still runs and sends alerts when Vercel is down. `uptime-backup` on Vercel Cron watches it in return |
| Edge functions fall back to `SUPABASE_SERVICE_ROLE_KEY` when `SUPABASE_SECRET_KEYS` is missing; the data loader uses the service-role key | Later: roadmap |
| The RLS test runs on a local copy (`supabase/tests/schema.sql` plus newer migrations), so it can't see changes made straight on the live database | Make every change as a migration |
| No Maestro tests | Later, with the native phone app |
| Admin audit trigger had a mutable search_path | Fixed 11 Dec 2026 (`20261211220000_audit_trigger_search_path.sql`) |
| Email templates are not React Email | Later |

Already on the standard: pnpm and Turborepo, CI running lint, tests, Vitest, typecheck and build, Playwright,
RLS on all 46 tables with an RLS test, Stripe and RevenueCat both writing `subscriptions`, Sentry, PostHog with
`app`, GA4, uptime check every 5 minutes.

## Scheduled jobs

Each job has one scheduler, except where noted. Don't add a job to `apps/web/vercel.json` that pg_cron already runs.

| Where | Job | When (UTC) |
|---|---|---|
| pg_cron | `uptime-check` (calls the `uptime` edge function) | every 5 minutes |
| pg_cron | `capitolreceipts-daily-metrics` (fills `app_daily_metrics`) | 01:30 daily |
| pg_cron | `list-cache` (rebuilds the bills parts and list map in `light_cache` after a data load; starts once `20261223200000_list_cache.sql` is applied) | every 5 minutes |
| pg_cron | `pg-net-cleanup` | 03:17 daily |
| Vercel Cron | `uptime-backup` | :07 and :37 every hour |
| Vercel Cron | `function-alerts` (also in GitHub Actions) | :07 and :37 every hour |
| Vercel Cron | `weekly-briefing` (also in GitHub Actions; each subscriber gets it once a week) | Fridays 20:30 |
| Vercel Cron | `sitemap-warm` (also in GitHub Actions) | 06:07 and 18:07 daily |

`app.capitolreceipts.com/api/health` answers 200 with `{ "ok": true }` when the web app is up. It does not check the database.

## Data model

Public records (read-only to everyone): `people`, `bills`, `vote_rows` / `vote_index`, `pacs`, `appointees`,
`zip_districts`, `trade_feed` and the rest, each with a light list copy and a detail copy. Per user:
`subscriptions` (one row per user, the single source of Pro; written by `stripe-webhook` and `appstore-webhook`),
follows and alert settings. Admin: `admins`, `admin_log`, `campaigns`, `roadmap_items`, `app_daily_metrics`.
`my_plan()` returns the signed-in user's plan. Server-only tables: `docs/SERVER_ONLY_TABLES.md`.

## Plans and pricing

- **Free:** every record.
- **Pro:** $5.99 a month or $39.99 a year with a trial (alerts, follows, briefings). RevenueCat entitlement `capitol_receipts_pro`.
  Stripe prices by lookup key in `supabase/functions/billing/index.ts`; site copy in `apps/site/public`.

## Key events (PostHog)

`signed_up`, `signed_in`, `onboarding_completed`, `activated`, `key_action`, `paywall_viewed`, `trial_started`,
`subscribed`, `subscription_canceled`, `invite_sent`, `feedback_sent`. Sent from `apps/web/app-shell/posthog.js`.

## Things to watch out for

- Nonpartisan: never word copy, summaries or alerts so they take a side.
- After releasing app changes run `bash scripts/bump_version.sh`; after editing a marketing page run
  `python3 scripts/site_sitemap.py`.
- Data loads go through `load-data.yml`; don't hand-edit the public record tables.
- Migrations applied through the Supabase connector get a clock-time version; rename the ledger row to the
  file's version afterwards.
