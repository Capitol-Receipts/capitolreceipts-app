# Squared Away Labs — App Standard

This file is the same in every app repo. It says how every app is built, shipped and run.
The repo's own `CLAUDE.md` adds what is specific to that app and lists where the app
still differs from this standard.

**Rule of precedence:** the app's `CLAUDE.md` wins over this file for that app. If neither
covers something, follow this file's direction and ask before adding a new service,
paid plan or dependency that isn't named here.

**Don't change this file inside one repo.** If the standard needs to change, propose the
change to the owner. It gets updated in every repo at once.

---

## 1. Repo layout

One repo per app. pnpm workspaces + Turborepo. TypeScript everywhere (`strict: true`).
No plain `.js` files in new code.

```
apps/
  marketing/   Next.js: public site          → <domain>
  web/         Next.js: the product          → app.<domain>
  admin/       Next.js: admin dashboard      → admin.<domain>
  mobile/      Expo: iPhone + Android app
packages/
  shared/      types, business logic, Supabase client + generated DB types
  config/      shared tsconfig, ESLint, Prettier
supabase/
  migrations/  every schema change, in order
  tests/       RLS and database tests (pgTAP)
  functions/   edge functions (only when a Next.js route won't do)
.github/workflows/
```

- Code used by more than one app goes in `packages/shared`. Don't copy it between apps.
- Add packages with `pnpm add --filter <app> <pkg>`. In `apps/mobile` use `npx expo install <pkg>` instead.
- Run everything through Turborepo from the root: `pnpm lint`, `pnpm typecheck`,
  `pnpm test`, `pnpm build`.

## 2. Web (Next.js on Vercel)

Three Vercel projects per app, each pointing at its own folder:

| Vercel project | Root directory | Domain |
|---|---|---|
| `<app>-marketing` | `apps/marketing` | `<domain>` (and `www`) |
| `<app>-web` | `apps/web` | `app.<domain>` |
| `<app>-admin` | `apps/admin` | `admin.<domain>` |

- Use the App Router. Server Components by default. Add `"use client"` only where needed.
- Secrets live in Vercel environment variables. Never put them in the repo.
  Anything prefixed `NEXT_PUBLIC_` is public. Never prefix a secret with it.
- Check a change on the real domain after deploy, not just the build log.

## 3. Phone apps (Expo + EAS)

- Expo with Expo Router, built, signed and submitted with EAS (`eas build`, `eas submit`).
  JS-only fixes ship with `eas update`.
- Expo changes every SDK release. Before touching an Expo/EAS/React Native API, read the
  `expo` version in `apps/mobile/package.json` and check the docs for that version
  (`https://docs.expo.dev/versions/v<major>.0.0/`). Don't work from memory.
- Never hand-edit `ios/` or `android/`. Configure native behavior in `app.json`/`app.config.ts`
  and config plugins.
- Mobile secrets go in EAS environment variables, not in the bundle.

## 4. Database and sign-in (Supabase)

- Supabase handles the database, sign-in and storage. One Supabase project per app.
  The app's `CLAUDE.md` names its project ref. Never point one app at another app's project.
- **Use the new API keys only:** the publishable key (`sb_publishable_…`) in browsers and
  the phone app, and the secret key (`sb_secret_…`) on the server. Don't add the legacy
  `anon` / `service_role` JWT keys to new code. Replace them when you're working in code that still uses them.
- **Row-level security is on for every table.** A new table must ship in the same migration
  as its RLS policies, plus a pgTAP test in `supabase/tests/` showing that:
  - a signed-out user can't read or write it, and
  - a user can't read or change another user's or another account's rows.
- Every schema change is a migration file in `supabase/migrations/`. Don't change the
  live database by hand. Regenerate types into `packages/shared` after each migration.
- The secret key is only used on the server (route handlers, server actions, cron,
  edge functions). Never use it in the browser or the phone app.

## 5. Payments

- **Web:** Stripe Checkout and the Stripe customer portal.
- **Phone apps:** App Store and Google Play billing through **RevenueCat**. Don't call
  StoreKit or Play Billing directly.
- **One source of truth for access.** Stripe webhooks and RevenueCat webhooks both write to
  the same subscription/entitlement table in Supabase. Both the web app and the phone app
  read access from that table, so a subscriber has access everywhere no matter where they paid.
- Webhooks verify the signature and are idempotent (safe to receive twice).
- Use test mode / sandbox for all testing. Never touch live payments while building.

## 6. Email

- Resend, sent from `hello@<domain>` for that app. The domain must be verified in Resend
  (SPF, DKIM, DMARC) before sending.
- Templates live in the repo (React Email). Product and marketing copy follows the plain
  copy style below.

## 7. Push notifications

- Website: web push (service worker + VAPID keys).
- Phone apps: Expo notifications. Push tokens are stored in Supabase per user and device.
- Every notification type has an on/off setting the user controls.

## 8. Scheduled jobs

- **Vercel Cron** for any job that calls another service (Stripe, Resend, APIs, AI,
  syncing). Cron routes check `CRON_SECRET` and reject anything without it.
- **Supabase's scheduler (pg_cron)** is fine for pure database housekeeping that never
  leaves the database (cleanup, rollups, expiring rows).
- Jobs must be safe to run twice and must log failures to Sentry.

## 9. Checking work (CI)

GitHub Actions runs on every push and pull request: **lint → typecheck → tests → build**.
A red check means the change isn't done.

- **Vitest** for logic in `packages/shared` and server code.
- **Playwright** for the website: at minimum sign-up, sign-in, checkout and the app's
  main action.
- **Maestro** for the phone app: the same core flows.
- **pgTAP** (`supabase test db`) for RLS and database functions.

Before saying a task is done, run lint, typecheck and the relevant tests locally and say
which ones passed.

## 10. Watching

- **Sentry** in all four apps (marketing, web, admin, mobile), with source maps uploaded.
- **PostHog:** one shared project for all apps. Every event carries an `app` property
  (the app's slug) so the apps can be told apart. Use the event names in the app's
  `CLAUDE.md`. Don't invent new names for things that already have one.
- **GA4** on the marketing site and web app for traffic.
- **Uptime check** every few minutes on `<domain>`, `app.<domain>` and `admin.<domain>`.

## 11. Backups

- Daily database backups, and a restore that has actually been tested. Write down the date
  of the last test restore in the app's `CLAUDE.md`.
- Supabase's free plan has no automatic backups. An app that holds customer data must
  either be on Supabase Pro or run the backup workflow (GitHub Action: daily `pg_dump`
  to off-site storage).
- **A failing backup is urgent.** If you see one, tell the owner right away and fix it
  before anything else.

## 12. Staging

- No staging until an app has paying customers. Before then, test locally (`supabase start`)
  and on Vercel preview deployments.
- Once it has paying customers: a separate Supabase project for testing, wired to Vercel
  preview deployments and the EAS `preview` profile. Never test against production data.

## 13. Admin and the central dashboard

- Each app's admin dashboard runs at `admin.<domain>` and covers everything needed to run
  the business: users, subscriptions and revenue, support, content, marketing and email.
- Each app sends its key numbers to the central dashboard at `admin.squaredawaylabs.com`.
- The app's to-dos live in its **roadmap** (shown in the admin and central dashboard),
  not in ClickUp. When new work comes up, add it to the roadmap in the same session.

## 14. Work on your own

The owner wants you to get as far as possible without him. Default to doing, not asking.

- **Don't stop to ask about things you can decide.** Pick the option that fits this
  standard, do it, and note the choice in your summary. Questions about naming, layout,
  libraries already in the standard, or which of two reasonable approaches to use are
  yours to decide.
- **Check, fix and retry on your own.** Run the tests, read the logs (Vercel, Supabase,
  Sentry, GitHub Actions, EAS), fix what fails, and run again before reporting.
- **Use every tool and connection you have** (CLIs, MCP connectors, the browser) before
  deciding something can't be done.
- **When one task is blocked, keep going on the rest.** Finish everything else, then report
  the blocker. Don't let one missing key stop the whole job.
- **Take the next obvious step.** When a task is done and the next step is clearly part of
  the same goal (deploy after merge, verify on the live domain, update the roadmap), do it.

### When you're missing access, ask, and say exactly what to fix

If you can't do something because of access (a missing or expired login, API key, env
variable, permission, connector, account role, 2FA prompt, App Store / Play Console
access, a DNS record you can't edit), **ask the owner right away** in this format so
he can fix it in one pass:

> **Access needed:** [the service and what's missing, e.g. "Stripe secret key for test mode"]
> **Why:** [what it blocks, one line]
> **How to fix:** [exact steps or where to click, e.g. "Vercel → ospelia-web → Settings →
> Environment Variables → add `STRIPE_SECRET_KEY` (Preview + Production)"]
> **Meanwhile:** [what you're doing while you wait]

- Group every access request from a task into one message. Don't send them one at a time.
- Don't work around missing access by weakening security (turning off RLS, using the
  secret key in the browser, committing a key, disabling a check in CI).
- Once he says it's fixed, check that it works and carry on without being told again.
- Keep a running list in `docs/ACCESS.md`: what each service is, which account owns it,
  which env variables it needs (names only, never the values), and what's still missing.

### The only things to check with the owner first

These can't be undone or they cost money or affect customers. Everything else, go ahead.

- Deleting production data or running a migration that drops or rewrites columns/tables
- Changing live prices, plans or billing settings, or anything that charges real money
- Sending real email or push notifications to actual users (testing to the owner is fine)
- Submitting a build for App Store / Google Play review or releasing to the public
- Adding a paid service, upgrading a plan, or buying a domain
- Changing DNS on a domain that's already live

## 15. Working agreements

- **Summaries to the owner:** short and in plain language. Say what changed, what's
  left, and any access needed. No technical write-ups unless asked.
- **Finished work over drafts.** Deliver something that runs, not a plan for it, unless
  a plan was asked for.
- **Marketing and product copy:** plain, specific language. Avoid "not X but Y",
  "from A to B", fragment triplets, and words like elevate, unlock, seamless.
- **Never commit secrets.** If one was committed, tell the owner so it can be rotated.
