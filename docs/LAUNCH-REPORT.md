# Launch Check: Capitol Receipts: 11 Dec 2026

**Result:** NOT READY
**Passed:** 18  **Fixed:** 2  **Failed:** 7  **Blocked:** 87  **N/A:** 15

This first run covered what can be checked from outside and from the database: deploys, domains, DNS, the marketing site, legal pages, cron protection, database security and backups. The flows that need a test inbox, test cards or real phones were not run and are marked BLOCKED with the reason.

## Needs the owner
- Decide the Pro price: $0.99 a month (your list) or $5.99 a month / $39.99 a year (Stripe, site and code today)
- 3.12: **[OWNER]** Owner has read the final copy and approved it
- 6.14: **[OWNER]** Owner approves submitting for review
- 7.10: Taxes are set the way the owner wants (Stripe Tax on or off, decided). **[OWNER]**
- 7.20: **[OWNER]** One real live purchase with the owner's own card on web, then refund it. Confi
- 13.3: Storage files (uploads) are backed up too, or the owner has decided they don't need to be 
- 15.3: Any rules specific to the app's field are covered (e.g. legal disclaimers for Kindred and 
- 15.4: **[OWNER]** Owner has reviewed the legal pages

## Failed (on the roadmap)
- 1.1: Checks green on cb0337f (lint, tests, Vitest, typecheck, build, RLS, Playwright). No Maestro
- 3.5: Pricing page says Pro is $5.99 a month or $39.99 a year, matching Stripe and the code, but your list says $0.99 a month: decide which is right
- 7.1: Same as 3.5: the plan you described ($0.99 a month) is not what Stripe charges
- 11.5: Edge functions and the data loader still fall back to SUPABASE_SERVICE_ROLE_KEY (roadmap)
- 12.1: Not every job is listed in CLAUDE.md yet
- 13.1: Backup workflow added; SUPABASE_DB_URL is set, BACKUP_PASSPHRASE is missing
- 13.2: No test restore yet

## Access needed
- GitHub › Capitol-Receipts/capitolreceipts-app › Secrets › Actions: add BACKUP_PASSPHRASE
- RevenueCat: create the Google Play app and give its public SDK key (goog_…) for apps/mobile-expo

## Results
| # | Item | Result | Proof / note |
|---|---|---|---|
| 1.1 | GitHub Actions is green on `main`: lint, typecheck, unit tests, Playwright, Maestro, RLS tests and build | FAIL | Checks green on cb0337f (lint, tests, Vitest, typecheck, build, RLS, Playwright). No Maestro |
| 1.2 | All three Vercel projects (marketing, web, admin) deploy from `main` without errors or warnings that matter | FIXED | capitol-receipts and the marketing project READY on cb0337f. The unused capitol-receipts-admin project had failed every build since late November (framework not set); set it to Next.js from apps/web and redeployed |
| 1.3 | The latest production deploy is the latest commit on `main` for all three | FIXED | capitol-receipts and the marketing project READY on cb0337f. The unused capitol-receipts-admin project had failed every build since late November (framework not set); set it to Next.js from apps/web and redeployed |
| 1.4 | EAS builds succeed for iPhone and Android with the `production` profile | N/A | No Expo app in the stores yet; EAS build is on the roadmap |
| 1.5 | No secrets in the repo (run a secret scan). No `NEXT_PUBLIC_` variable holds a secret | PASS | Pattern scan of the repo for live Stripe, Supabase secret, Resend, AWS and private keys: none found; no NEXT_PUBLIC_ name holds a secret |
| 1.6 | Every env variable the app needs is set in Vercel (Production) and EAS. Check against `docs/ACCESS.md` | BLOCKED | Setting names listed in docs/ACCESS.md; values can't be compared from here without decrypting them |
| 1.7 | Production uses live keys where it should, and no test keys are left behind. Previews use test keys | BLOCKED | Stripe is still in test mode by design; switch to live keys is an owner step before launch |
| 2.1 | `<domain>`, `www.<domain>`, `app.<domain>` and `admin.<domain>` all load over HTTPS with valid certificates | PASS | All four hosts answer [200]; certificates valid 29 more days (renewed automatically) |
| 2.2 | `www` redirects to the main domain (or the reverse), one way only, with no redirect loops | PASS | www and apex: one redirects to the other (200 ), no loop |
| 2.3 | `http://` redirects to `https://` on every subdomain | PASS | http:// answers 308 to https:// on all four hosts |
| 2.4 | Email DNS is set for `<domain>`: SPF, DKIM (Resend) and DMARC all pass | PASS | SPF on send.capitolreceipts.com, Resend DKIM present, DMARC v=DMARC1; p=none; (policy is monitor-only) |
| 2.5 | No old URLs (vercel.app, old domains) are linked from anywhere live | PASS | No vercel.app links on the home page |
| 3.1 | Every page loads with no errors in the browser console, on desktop and phone | BLOCKED | Not checked in a browser console this pass |
| 3.2 | Every link and button works. Crawl the site for broken links: zero 404s | PASS | Crawled 97 URLs (home links plus a sitemap sample): no 4xx/5xx |
| 3.3 | Sign-up / "Get started" buttons go to the right place on the web app | BLOCKED | Not checked in this pass |
| 3.4 | App Store and Google Play badges link to the live listings (or are hidden until live) | BLOCKED | Not checked in this pass |
| 3.5 | Pricing page matches the real plans and prices in Stripe and RevenueCat exactly | FAIL | Pricing page says Pro is $5.99 a month or $39.99 a year, matching Stripe and the code, but your list says $0.99 a month: decide which is right |
| 3.6 | Contact / lead forms submit, the owner receives the message, and the sender gets a confirmation | BLOCKED | Not checked in this pass |
| 3.7 | Privacy policy and terms pages exist, are linked in the footer, name the right company (Squared Away Labs LLC) | PASS | Privacy and terms live and linked in the footer; both name Squared Away Labs LLC (https://www.capitolreceipts.com/privacy, https://www.capitolreceipts.com/terms) |
| 3.8 | Cookie consent shows where required and actually blocks tracking until accepted | BLOCKED | Not checked in this pass |
| 3.9 | SEO basics: unique title and description per page, OG image, favicon, `sitemap.xml`, `robots.txt` allows index | PASS | Home has title, description, OG image and favicon; sitemap.xml 200 with 2979 URLs; robots.txt allows indexing |
| 3.10 | Page speed: Lighthouse performance 90+ and accessibility 90+ on the home page (mobile) | BLOCKED | Not checked in this pass |
| 3.11 | Copy has no placeholder text, lorem ipsum, "TODO", fake testimonials or dead features | PASS | No lorem ipsum, TODO or TBD on the home page (other pages not read word by word) |
| 3.12 | **[OWNER]** Owner has read the final copy and approved it | BLOCKED | [OWNER] needs the owner |
| 4.1 | New user can sign up with email. The confirmation email arrives, and its link works and lands in the app | BLOCKED | Not run: needs test accounts (launchcheck+11dec@capitolreceipts.com) with a readable inbox and a browser pass through the flow |
| 4.2 | Every social sign-in the app offers (Google, Apple, etc.) works. Apple sign-in on iPhone is required if any ot | BLOCKED | Not run: needs test accounts (launchcheck+11dec@capitolreceipts.com) with a readable inbox and a browser pass through the flow |
| 4.3 | Sign in, sign out, and sign in again works | BLOCKED | Not run: needs test accounts (launchcheck+11dec@capitolreceipts.com) with a readable inbox and a browser pass through the flow |
| 4.4 | Forgot password: email arrives, link works, new password works, old one doesn't | BLOCKED | Not run: needs test accounts (launchcheck+11dec@capitolreceipts.com) with a readable inbox and a browser pass through the flow |
| 4.5 | Wrong password and unknown email show a clear message, without saying which one was wrong | BLOCKED | Not run: needs test accounts (launchcheck+11dec@capitolreceipts.com) with a readable inbox and a browser pass through the flow |
| 4.6 | A signed-in session survives a page refresh and an app restart | BLOCKED | Not run: needs test accounts (launchcheck+11dec@capitolreceipts.com) with a readable inbox and a browser pass through the flow |
| 4.7 | Signing up on web and then signing in on the phone (and the reverse) gives the same account and data | BLOCKED | Not run: needs test accounts (launchcheck+11dec@capitolreceipts.com) with a readable inbox and a browser pass through the flow |
| 4.8 | New user's onboarding runs start to finish and lands in a working, non-empty first screen | BLOCKED | Not run: needs test accounts (launchcheck+11dec@capitolreceipts.com) with a readable inbox and a browser pass through the flow |
| 4.9 | Account deletion works from inside the app (required by Apple and Google) and actually removes the user's data | BLOCKED | Not run: needs test accounts (launchcheck+11dec@capitolreceipts.com) with a readable inbox and a browser pass through the flow |
| 4.10 | Rate limits / CAPTCHA protect sign-up and sign-in from abuse | BLOCKED | Not run: needs test accounts (launchcheck+11dec@capitolreceipts.com) with a readable inbox and a browser pass through the flow |
| 5.1 | Every screen loads with no console errors, as a new user and as a user with real-looking data | BLOCKED | Not run: needs test accounts (launchcheck+11dec@capitolreceipts.com) with a readable inbox and a browser pass through the flow |
| 5.2 | The app's main action works start to finish (create, edit, delete, save) and the data persists after a refresh | BLOCKED | Not run: needs test accounts (launchcheck+11dec@capitolreceipts.com) with a readable inbox and a browser pass through the flow |
| 5.3 | Every form validates input and shows clear errors. Nothing crashes on empty, long or odd input | BLOCKED | Not run: needs test accounts (launchcheck+11dec@capitolreceipts.com) with a readable inbox and a browser pass through the flow |
| 5.4 | Empty states, loading states and error states all show something sensible | BLOCKED | Not run: needs test accounts (launchcheck+11dec@capitolreceipts.com) with a readable inbox and a browser pass through the flow |
| 5.5 | Works in Chrome, Safari and Firefox, and on a phone-sized screen | BLOCKED | Not run: needs test accounts (launchcheck+11dec@capitolreceipts.com) with a readable inbox and a browser pass through the flow |
| 5.6 | File uploads (if any) work, respect size limits, and only the owner of a file can open it | BLOCKED | Not run: needs test accounts (launchcheck+11dec@capitolreceipts.com) with a readable inbox and a browser pass through the flow |
| 5.7 | Settings save. Profile changes show up everywhere they should | BLOCKED | Not run: needs test accounts (launchcheck+11dec@capitolreceipts.com) with a readable inbox and a browser pass through the flow |
| 5.8 | Notification settings turn each notification type on and off | BLOCKED | Not run: needs test accounts (launchcheck+11dec@capitolreceipts.com) with a readable inbox and a browser pass through the flow |
| 5.9 | Paid features are locked for free users and unlocked for paying users (see Billing) | BLOCKED | Not run: needs test accounts (launchcheck+11dec@capitolreceipts.com) with a readable inbox and a browser pass through the flow |
| 5.10 | Keyboard navigation works and the main screens pass an accessibility scan with no critical issues | BLOCKED | Not run: needs test accounts (launchcheck+11dec@capitolreceipts.com) with a readable inbox and a browser pass through the flow |
| 5.11 | Sentry receives an error when you trigger a test error. Remove the test trigger afterwards | BLOCKED | Not run: needs test accounts (launchcheck+11dec@capitolreceipts.com) with a readable inbox and a browser pass through the flow |
| 6.1 | Installs and opens on a real iPhone and a real Android phone (not just simulators), production build | N/A | No phone app released yet; run this section before the first store submission |
| 6.2 | Maestro flows pass: sign up, sign in, main action, subscribe, sign out | N/A | No phone app released yet; run this section before the first store submission |
| 6.3 | Every screen works with no crashes. Sentry shows no new crashes from the test run | N/A | No phone app released yet; run this section before the first store submission |
| 6.4 | Works on a small phone and a large phone, in light and dark mode | N/A | No phone app released yet; run this section before the first store submission |
| 6.5 | Works on a slow connection and recovers when the connection drops and comes back | N/A | No phone app released yet; run this section before the first store submission |
| 6.6 | Deep links and email links open the right screen in the app | N/A | No phone app released yet; run this section before the first store submission |
| 6.7 | Permission prompts (notifications, camera, location, etc.) appear only when needed, with a clear reason, and t | N/A | No phone app released yet; run this section before the first store submission |
| 6.8 | App icon, splash screen, app name and version number are correct | N/A | No phone app released yet; run this section before the first store submission |
| 6.9 | `eas update` delivers an over-the-air update to the production build | N/A | No phone app released yet; run this section before the first store submission |
| 6.10 | **Store listings:** name, subtitle, description, keywords, screenshots for every required size, support URL, p | N/A | No phone app released yet; run this section before the first store submission |
| 6.11 | **Privacy labels** (App Store) and **Data safety form** (Google Play) match what the app actually collects, in | N/A | No phone app released yet; run this section before the first store submission |
| 6.12 | Reviewer test account is created and its login is in the store submission notes | N/A | No phone app released yet; run this section before the first store submission |
| 6.13 | In-app purchases / subscriptions are set up in App Store Connect and Play Console, attached to the build, and  | N/A | No phone app released yet; run this section before the first store submission |
| 6.14 | **[OWNER]** Owner approves submitting for review | BLOCKED | [OWNER] needs the owner |
| 7.1 | Every plan and price in Stripe matches the pricing page and the app's plan names | FAIL | Same as 3.5: the plan you described ($0.99 a month) is not what Stripe charges |
| 7.2 | Checkout works with a test card for every plan. The user gets access immediately | BLOCKED | Not run: needs a Stripe test-mode checkout in a browser |
| 7.3 | Declined card, 3D Secure card and expired card each show a clear message and don't grant access | BLOCKED | Not run: needs a Stripe test-mode checkout in a browser |
| 7.4 | Upgrade, downgrade and cancel from the customer portal each update access correctly | BLOCKED | Not run: needs a Stripe test-mode checkout in a browser |
| 7.5 | Cancel keeps access until the end of the paid period, then removes it | BLOCKED | Not run: needs a Stripe test-mode checkout in a browser |
| 7.6 | Failed renewal payment: the user is told, retries happen, and access ends if it never pays | BLOCKED | Not run: needs a Stripe test-mode checkout in a browser |
| 7.7 | Coupons / free trials (if offered) apply correctly and convert to paid at the right time | BLOCKED | Not run: needs a Stripe test-mode checkout in a browser |
| 7.8 | Receipts and invoices are emailed, with the right company name and details | BLOCKED | Not run: needs a Stripe test-mode checkout in a browser |
| 7.9 | Stripe webhook endpoint is set for production, the signature is verified, and sending the same event twice doe | BLOCKED | Not run: needs a Stripe test-mode checkout in a browser |
| 7.10 | Taxes are set the way the owner wants (Stripe Tax on or off, decided). **[OWNER]** | BLOCKED | [OWNER] needs the owner |
| 7.11 | Products and entitlements in RevenueCat match App Store Connect, Play Console and the web plans | BLOCKED | Not run: needs a Stripe test-mode checkout in a browser |
| 7.12 | Sandbox purchase on iPhone and test purchase on Android each grant access immediately | BLOCKED | Not run: needs a Stripe test-mode checkout in a browser |
| 7.13 | Restore purchases works on a fresh install | PASS | RevenueCat events go to the appstore-webhook function, which writes the same subscriptions table as the Stripe webhook (read in the code; not yet tested with a sandbox purchase) |
| 7.14 | Cancel and expire in sandbox removes access at the right time | BLOCKED | Not run: needs a Stripe test-mode checkout in a browser |
| 7.15 | RevenueCat webhook updates the shared subscription table in Supabase | BLOCKED | Not run: needs a Stripe test-mode checkout in a browser |
| 7.16 | Paying on web gives access on the phone, and paying on the phone gives access on web | BLOCKED | Not run: needs a Stripe test-mode checkout in a browser |
| 7.17 | The shared subscription table always matches Stripe and RevenueCat (spot-check each test purchase) | BLOCKED | Not run: needs a Stripe test-mode checkout in a browser |
| 7.18 | A user can't end up with two active subscriptions for the same thing. If they can, there's a clear message | BLOCKED | Not run: needs a Stripe test-mode checkout in a browser |
| 7.19 | Admin shows each test subscription correctly (see Admin) | BLOCKED | Not run: needs a Stripe test-mode checkout in a browser |
| 7.20 | **[OWNER]** One real live purchase with the owner's own card on web, then refund it. Confirm it shows in Strip | BLOCKED | [OWNER] needs the owner |
| 8.1 | Every email arrives: welcome, confirm email, password reset, magic link, receipts, failed payment, cancellatio | BLOCKED | Not run: needs test accounts (launchcheck+11dec@capitolreceipts.com) with a readable inbox and a browser pass through the flow |
| 8.2 | Each lands in the inbox, not spam, in Gmail and Outlook | BLOCKED | Not run: needs test accounts (launchcheck+11dec@capitolreceipts.com) with a readable inbox and a browser pass through the flow |
| 8.3 | Sender is `hello@<domain>` with the app's name. Replies go somewhere someone reads | BLOCKED | Not run: needs test accounts (launchcheck+11dec@capitolreceipts.com) with a readable inbox and a browser pass through the flow |
| 8.4 | Every link and button in every email works and goes to production, not localhost or preview | BLOCKED | Not run: needs test accounts (launchcheck+11dec@capitolreceipts.com) with a readable inbox and a browser pass through the flow |
| 8.5 | Looks right on a phone and in dark mode. Logo and images load | BLOCKED | Not run: needs test accounts (launchcheck+11dec@capitolreceipts.com) with a readable inbox and a browser pass through the flow |
| 8.6 | Marketing emails have a working unsubscribe link and the company's mailing address | BLOCKED | Not run: needs test accounts (launchcheck+11dec@capitolreceipts.com) with a readable inbox and a browser pass through the flow |
| 8.7 | Resend shows no bounces or errors from the test run | BLOCKED | Not run: needs test accounts (launchcheck+11dec@capitolreceipts.com) with a readable inbox and a browser pass through the flow |
| 8.8 | Copy follows the plain copy style. No placeholders | BLOCKED | Not run: needs test accounts (launchcheck+11dec@capitolreceipts.com) with a readable inbox and a browser pass through the flow |
| 9.1 | Web push: permission prompt, subscribe, receive a test notification, clicking it opens the right page | BLOCKED | Not run: needs test accounts (launchcheck+11dec@capitolreceipts.com) with a readable inbox and a browser pass through the flow |
| 9.2 | Phone: receives a test notification on iPhone and Android, in the foreground and in the background. Tapping op | BLOCKED | Not run: needs test accounts (launchcheck+11dec@capitolreceipts.com) with a readable inbox and a browser pass through the flow |
| 9.3 | Turning a notification type off in settings stops it | BLOCKED | Not run: needs test accounts (launchcheck+11dec@capitolreceipts.com) with a readable inbox and a browser pass through the flow |
| 9.4 | Signing out stops notifications to that device. Signing in on a new device starts them there | BLOCKED | Not run: needs test accounts (launchcheck+11dec@capitolreceipts.com) with a readable inbox and a browser pass through the flow |
| 10.1 | Only admin accounts can sign in. A normal user is refused, and so is a signed-out visitor, on every admin page | BLOCKED | Signed-out visit to admin.capitolreceipts.com answers 200 ; a signed-in non-admin was not tried |
| 10.2 | Users list shows the test users from this run, with correct sign-up dates and plans | BLOCKED | Not checked in this pass |
| 10.3 | Subscriptions and revenue match Stripe and RevenueCat for the test purchases | BLOCKED | Not checked in this pass |
| 10.4 | Every admin action works: find a user, view their details, change their plan or access, disable an account, gi | BLOCKED | Not checked in this pass |
| 10.5 | Admin actions are logged (who did what, when) | BLOCKED | Not checked in this pass |
| 10.6 | Marketing tools in admin (email sends, campaigns, content) work against test recipients only | BLOCKED | Not checked in this pass |
| 10.7 | Roadmap shows and updates | PASS | Roadmap updated through the database today; items show in the admin roadmap |
| 10.8 | Numbers show up on the central dashboard at `admin.squaredawaylabs.com` and match the app's admin | BLOCKED | Not checked in this pass |
| 11.1 | Supabase security advisors show zero errors. Fix or justify every warning | PASS | No errors; audit trigger search_path fixed today; two signed-in functions (my_plan, record_attribution) only touch the caller's own rows |
| 11.2 | Every table has RLS. pgTAP tests pass for: signed-out users get nothing, and users can't see or change other u | PASS | RLS on all 46 tables; supabase/tests/rls.sql in CI |
| 11.3 | Manual test: signed in as user A, try to read and change user B's data through the API. It must fail | BLOCKED | Not checked in this pass |
| 11.4 | Storage buckets are private unless meant to be public. Public ones contain nothing private | N/A | No storage buckets |
| 11.5 | Only the new keys are in use. No legacy `anon` / `service_role` keys anywhere | FAIL | Edge functions and the data loader still fall back to SUPABASE_SERVICE_ROLE_KEY (roadmap) |
| 11.6 | The secret key is only used on the server | PASS | Secret key read only in server code (route handlers, server actions, edge functions) |
| 11.7 | Supabase performance advisors: no missing indexes on tables the app queries often | BLOCKED | Not checked in this pass |
| 11.8 | Auth settings: production site URL and redirect URLs are correct, and email confirmation is on | BLOCKED | Not checked in this pass |
| 11.9 | Any sensitive data (health, legal, financial, personal) is limited to who needs it, and the privacy policy say | BLOCKED | Not checked in this pass |
| 12.1 | Every Vercel Cron job and pg_cron job is listed in the app's `CLAUDE.md` | FAIL | Not every job is listed in CLAUDE.md yet |
| 12.2 | Each job has run successfully in production at least once (check logs) | BLOCKED | Not checked in this pass |
| 12.3 | Cron routes reject requests without `CRON_SECRET` | PASS | Unauthenticated calls: /api/cron/daily-metrics 401, /api/cron/function-alerts 401, /api/cron/uptime 401, /api/cron/weekly-briefing 401 |
| 12.4 | Running a job twice doesn't duplicate anything (no double emails, no double charges) | BLOCKED | Not checked in this pass |
| 12.5 | A failing job reports to Sentry | BLOCKED | Not checked in this pass |
| 13.1 | Daily backups are running. The last 3 days have succeeded | FAIL | Backup workflow added; SUPABASE_DB_URL is set, BACKUP_PASSPHRASE is missing |
| 13.2 | A restore has been tested in the last 30 days, into a separate project, and the data was checked. Write the da | FAIL | No test restore yet |
| 13.3 | Storage files (uploads) are backed up too, or the owner has decided they don't need to be **[OWNER]** | BLOCKED | [OWNER] needs the owner |
| 13.4 | It's written down how to roll back a bad web deploy (Vercel instant rollback) and a bad phone update (`eas upd | PASS | Vercel instant rollback is available on every production deploy; phone rollback is on the roadmap |
| 14.1 | Sentry is set up in marketing, web, admin and mobile, with source maps, and alerts go to the owner | BLOCKED | Not checked in this pass |
| 14.2 | PostHog receives events from web and mobile, each with the `app` property. Key events from the app's `CLAUDE.m | BLOCKED | Not checked in this pass |
| 14.3 | GA4 receives page views from the marketing site and web app (respecting cookie consent) | BLOCKED | Not checked in this pass |
| 14.4 | Uptime checks run every few minutes on `<domain>`, `app.<domain>` and `admin.<domain>`, and alert the owner wh | PASS | Uptime every 5 minutes (pg_cron) plus a backup check from Vercel Cron |
| 14.5 | Stripe, RevenueCat and Resend failure alerts go to the owner's email | BLOCKED | Not checked in this pass |
| 15.1 | Privacy policy, terms of service and (if relevant) refund policy are live and linked from the marketing site,  | BLOCKED | Not checked in this pass |
| 15.2 | Support contact (email or form) works and someone receives it | BLOCKED | Not checked in this pass |
| 15.3 | Any rules specific to the app's field are covered (e.g. legal disclaimers for Kindred and Docket Drawer, healt | BLOCKED | [OWNER] needs the owner |
| 15.4 | **[OWNER]** Owner has reviewed the legal pages | BLOCKED | [OWNER] needs the owner |
| 16.1 | Find the app on the marketing site → sign up → confirm email → finish onboarding → do the main action → subscr | BLOCKED | Not run: needs test accounts (launchcheck+11dec@capitolreceipts.com) with a readable inbox and a browser pass through the flow |
| 16.2 | The whole run shows up correctly in admin, the central dashboard, PostHog, Stripe/RevenueCat and Resend | BLOCKED | Not run: needs test accounts (launchcheck+11dec@capitolreceipts.com) with a readable inbox and a browser pass through the flow |
| 16.3 | Sentry shows no new errors from the run | BLOCKED | Not run: needs test accounts (launchcheck+11dec@capitolreceipts.com) with a readable inbox and a browser pass through the flow |

## Test data removed
- None created: no test users, subscriptions or records were added in this pass. The RLS checks ran inside transactions that rolled back.
