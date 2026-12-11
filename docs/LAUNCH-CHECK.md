# Squared Away Labs: Launch Check

Run this check on an app before it goes live, and again before any major release.
It confirms that every part of the app works for real: marketing site, web app, admin,
phone apps, sign-up, billing, email, push and everything behind them.

This file is the same in every app repo (`docs/LAUNCH-CHECK.md`). The master copy lives in
the main project at `standards/LAUNCH-CHECK.md`. It goes with `docs/STANDARD.md`.

---

## How to run it

1. **Run every item yourself.** Click through it, call it, or test it. Don't mark anything
   passed by reading the code or assuming it works.
2. **Use test mode for anything with money.** Stripe test mode, RevenueCat / App Store
   sandbox and Google Play test tracks. Use test accounts named `launchcheck+<date>@<domain>`.
3. **Record the result for every item** in `docs/LAUNCH-REPORT.md` (format at the bottom),
   with proof: a screenshot, a URL, a log line, a test run, a record ID.
4. **Fix what fails, then run that item again.** Only report items you couldn't fix.
5. **Blocked on access?** Mark it `BLOCKED`, keep going on the rest, and list all missing
   access in one message at the end with exact steps to fix each (same format as the standard).
6. **Clean up afterwards.** Delete test users and test data from production, cancel test
   subscriptions, and say what you removed.
7. **The app is ready to launch only when every item is `PASS` or marked `N/A` with a reason.**
   Items marked **[OWNER]** need the owner to do them or sign off.

Mark each item: `PASS` · `FAIL` · `FIXED` (failed, fixed, passed on retest) · `BLOCKED` · `N/A`

---

## 1. Code and deploys

- [ ] GitHub Actions is green on `main`: lint, typecheck, unit tests, Playwright, Maestro, RLS tests and build
- [ ] All three Vercel projects (marketing, web, admin) deploy from `main` without errors or warnings that matter
- [ ] The latest production deploy is the latest commit on `main` for all three
- [ ] EAS builds succeed for iPhone and Android with the `production` profile
- [ ] No secrets in the repo (run a secret scan). No `NEXT_PUBLIC_` variable holds a secret
- [ ] Every env variable the app needs is set in Vercel (Production) and EAS. Check against `docs/ACCESS.md`
- [ ] Production uses live keys where it should, and no test keys are left behind. Previews use test keys

## 2. Domains, SSL and DNS

- [ ] `<domain>`, `www.<domain>`, `app.<domain>` and `admin.<domain>` all load over HTTPS with valid certificates
- [ ] `www` redirects to the main domain (or the reverse), one way only, with no redirect loops
- [ ] `http://` redirects to `https://` on every subdomain
- [ ] Email DNS is set for `<domain>`: SPF, DKIM (Resend) and DMARC all pass
- [ ] No old URLs (vercel.app, old domains) are linked from anywhere live

## 3. Marketing site (`<domain>`)

- [ ] Every page loads with no errors in the browser console, on desktop and phone
- [ ] Every link and button works. Crawl the site for broken links: zero 404s
- [ ] Sign-up / "Get started" buttons go to the right place on the web app
- [ ] App Store and Google Play badges link to the live listings (or are hidden until live)
- [ ] Pricing page matches the real plans and prices in Stripe and RevenueCat exactly
- [ ] Contact / lead forms submit, the owner receives the message, and the sender gets a confirmation
- [ ] Privacy policy and terms pages exist, are linked in the footer, name the right company
  (Squared Away Labs LLC) and match what the app actually collects
- [ ] Cookie consent shows where required and actually blocks tracking until accepted
- [ ] SEO basics: unique title and description per page, OG image, favicon, `sitemap.xml`,
  `robots.txt` allows indexing on production (and blocks it on previews)
- [ ] Page speed: Lighthouse performance 90+ and accessibility 90+ on the home page (mobile)
- [ ] Copy has no placeholder text, lorem ipsum, "TODO", fake testimonials or dead features
- [ ] **[OWNER]** Owner has read the final copy and approved it

## 4. Sign-up and sign-in (web and phone)

Test each of these on the web app **and** both phone apps:

- [ ] New user can sign up with email. The confirmation email arrives, and its link works and lands in the app
- [ ] Every social sign-in the app offers (Google, Apple, etc.) works. Apple sign-in on iPhone is required if any other social sign-in is offered
- [ ] Sign in, sign out, and sign in again works
- [ ] Forgot password: email arrives, link works, new password works, old one doesn't
- [ ] Wrong password and unknown email show a clear message, without saying which one was wrong
- [ ] A signed-in session survives a page refresh and an app restart
- [ ] Signing up on web and then signing in on the phone (and the reverse) gives the same account and data
- [ ] New user's onboarding runs start to finish and lands in a working, non-empty first screen
- [ ] Account deletion works from inside the app (required by Apple and Google) and actually removes the user's data
- [ ] Rate limits / CAPTCHA protect sign-up and sign-in from abuse

## 5. Web app (`app.<domain>`)

- [ ] Every screen loads with no console errors, as a new user and as a user with real-looking data
- [ ] The app's main action works start to finish (create, edit, delete, save) and the data persists after a refresh
- [ ] Every form validates input and shows clear errors. Nothing crashes on empty, long or odd input
- [ ] Empty states, loading states and error states all show something sensible
- [ ] Works in Chrome, Safari and Firefox, and on a phone-sized screen
- [ ] File uploads (if any) work, respect size limits, and only the owner of a file can open it
- [ ] Settings save. Profile changes show up everywhere they should
- [ ] Notification settings turn each notification type on and off
- [ ] Paid features are locked for free users and unlocked for paying users (see Billing)
- [ ] Keyboard navigation works and the main screens pass an accessibility scan with no critical issues
- [ ] Sentry receives an error when you trigger a test error. Remove the test trigger afterwards

## 6. Phone apps (iPhone and Android)

- [ ] Installs and opens on a real iPhone and a real Android phone (not just simulators), production build
- [ ] Maestro flows pass: sign up, sign in, main action, subscribe, sign out
- [ ] Every screen works with no crashes. Sentry shows no new crashes from the test run
- [ ] Works on a small phone and a large phone, in light and dark mode
- [ ] Works on a slow connection and recovers when the connection drops and comes back
- [ ] Deep links and email links open the right screen in the app
- [ ] Permission prompts (notifications, camera, location, etc.) appear only when needed, with a clear reason, and the app still works if they're declined
- [ ] App icon, splash screen, app name and version number are correct
- [ ] `eas update` delivers an over-the-air update to the production build
- [ ] **Store listings:** name, subtitle, description, keywords, screenshots for every required size, support URL, privacy policy URL, age rating
- [ ] **Privacy labels** (App Store) and **Data safety form** (Google Play) match what the app actually collects, including PostHog, Sentry and GA4
- [ ] Reviewer test account is created and its login is in the store submission notes
- [ ] In-app purchases / subscriptions are set up in App Store Connect and Play Console, attached to the build, and approved or submitted together
- [ ] **[OWNER]** Owner approves submitting for review

## 7. Billing

### Stripe (web)
- [ ] Every plan and price in Stripe matches the pricing page and the app's plan names
- [ ] Checkout works with a test card for every plan. The user gets access immediately
- [ ] Declined card, 3D Secure card and expired card each show a clear message and don't grant access
- [ ] Upgrade, downgrade and cancel from the customer portal each update access correctly
- [ ] Cancel keeps access until the end of the paid period, then removes it
- [ ] Failed renewal payment: the user is told, retries happen, and access ends if it never pays
- [ ] Coupons / free trials (if offered) apply correctly and convert to paid at the right time
- [ ] Receipts and invoices are emailed, with the right company name and details
- [ ] Stripe webhook endpoint is set for production, the signature is verified, and sending the same event twice doesn't double anything
- [ ] Taxes are set the way the owner wants (Stripe Tax on or off, decided). **[OWNER]**

### RevenueCat (phone apps)
- [ ] Products and entitlements in RevenueCat match App Store Connect, Play Console and the web plans
- [ ] Sandbox purchase on iPhone and test purchase on Android each grant access immediately
- [ ] Restore purchases works on a fresh install
- [ ] Cancel and expire in sandbox removes access at the right time
- [ ] RevenueCat webhook updates the shared subscription table in Supabase

### One account, one subscription
- [ ] Paying on web gives access on the phone, and paying on the phone gives access on web
- [ ] The shared subscription table always matches Stripe and RevenueCat (spot-check each test purchase)
- [ ] A user can't end up with two active subscriptions for the same thing. If they can, there's a clear message
- [ ] Admin shows each test subscription correctly (see Admin)
- [ ] **[OWNER]** One real live purchase with the owner's own card on web, then refund it. Confirm it shows in Stripe, Supabase and admin

## 8. Email (Resend, from hello@<domain>)

Trigger every email the app sends and check each one:

- [ ] Every email arrives: welcome, confirm email, password reset, magic link, receipts, failed payment, cancellation, notifications, and any marketing or drip emails
- [ ] Each lands in the inbox, not spam, in Gmail and Outlook
- [ ] Sender is `hello@<domain>` with the app's name. Replies go somewhere someone reads
- [ ] Every link and button in every email works and goes to production, not localhost or preview
- [ ] Looks right on a phone and in dark mode. Logo and images load
- [ ] Marketing emails have a working unsubscribe link and the company's mailing address
- [ ] Resend shows no bounces or errors from the test run
- [ ] Copy follows the plain copy style. No placeholders

## 9. Push notifications

- [ ] Web push: permission prompt, subscribe, receive a test notification, clicking it opens the right page
- [ ] Phone: receives a test notification on iPhone and Android, in the foreground and in the background. Tapping opens the right screen
- [ ] Turning a notification type off in settings stops it
- [ ] Signing out stops notifications to that device. Signing in on a new device starts them there

## 10. Admin (`admin.<domain>`)

- [ ] Only admin accounts can sign in. A normal user is refused, and so is a signed-out visitor, on every admin page and API route
- [ ] Users list shows the test users from this run, with correct sign-up dates and plans
- [ ] Subscriptions and revenue match Stripe and RevenueCat for the test purchases
- [ ] Every admin action works: find a user, view their details, change their plan or access,
  disable an account, give a refund or credit (test mode), reset their password
- [ ] Admin actions are logged (who did what, when)
- [ ] Marketing tools in admin (email sends, campaigns, content) work against test recipients only
- [ ] Roadmap shows and updates
- [ ] Numbers show up on the central dashboard at `admin.squaredawaylabs.com` and match the app's admin

## 11. Database and security

- [ ] Supabase security advisors show zero errors. Fix or justify every warning
- [ ] Every table has RLS. pgTAP tests pass for: signed-out users get nothing, and users can't see or change other users' or accounts' data
- [ ] Manual test: signed in as user A, try to read and change user B's data through the API. It must fail
- [ ] Storage buckets are private unless meant to be public. Public ones contain nothing private
- [ ] Only the new keys are in use. No legacy `anon` / `service_role` keys anywhere
- [ ] The secret key is only used on the server
- [ ] Supabase performance advisors: no missing indexes on tables the app queries often
- [ ] Auth settings: production site URL and redirect URLs are correct, and email confirmation is on
- [ ] Any sensitive data (health, legal, financial, personal) is limited to who needs it, and the privacy policy says how it's used

## 12. Scheduled jobs

- [ ] Every Vercel Cron job and pg_cron job is listed in the app's `CLAUDE.md`
- [ ] Each job has run successfully in production at least once (check logs)
- [ ] Cron routes reject requests without `CRON_SECRET`
- [ ] Running a job twice doesn't duplicate anything (no double emails, no double charges)
- [ ] A failing job reports to Sentry

## 13. Backups and recovery

- [ ] Daily backups are running. The last 3 days have succeeded
- [ ] A restore has been tested in the last 30 days, into a separate project, and the data was checked. Write the date in the app's `CLAUDE.md`
- [ ] Storage files (uploads) are backed up too, or the owner has decided they don't need to be **[OWNER]**
- [ ] It's written down how to roll back a bad web deploy (Vercel instant rollback) and a bad phone update (`eas update` republish)

## 14. Watching

- [ ] Sentry is set up in marketing, web, admin and mobile, with source maps, and alerts go to the owner
- [ ] PostHog receives events from web and mobile, each with the `app` property. Key events from the app's `CLAUDE.md` all fire
- [ ] GA4 receives page views from the marketing site and web app (respecting cookie consent)
- [ ] Uptime checks run every few minutes on `<domain>`, `app.<domain>` and `admin.<domain>`, and alert the owner when down. Test an alert
- [ ] Stripe, RevenueCat and Resend failure alerts go to the owner's email

## 15. Legal and support

- [ ] Privacy policy, terms of service and (if relevant) refund policy are live and linked from the marketing site, sign-up screen, phone app settings and store listings
- [ ] Support contact (email or form) works and someone receives it
- [ ] Any rules specific to the app's field are covered (e.g. legal disclaimers for Kindred and Docket Drawer, health-data rules) **[OWNER]**
- [ ] **[OWNER]** Owner has reviewed the legal pages

## 16. Final end-to-end run

Do this last, as a brand-new user, without skipping steps:

- [ ] Find the app on the marketing site → sign up → confirm email → finish onboarding → do the main action → subscribe → receive the receipt → use a paid feature → install the phone app → sign in → see the same data and access → get a push notification → cancel → access ends at the right time → delete the account → the user's data is gone
- [ ] The whole run shows up correctly in admin, the central dashboard, PostHog, Stripe/RevenueCat and Resend
- [ ] Sentry shows no new errors from the run

---

## Report format: `docs/LAUNCH-REPORT.md`

```
# Launch Check: [App]: [date]

**Result:** READY / NOT READY
**Passed:** [n]  **Fixed:** [n]  **Failed:** [n]  **Blocked:** [n]  **N/A:** [n]

## Needs the owner
- [each [OWNER] item and anything FAILED or BLOCKED, one line each, with what to do]

## Access needed
- [service: what's missing / how to fix]

## Results
| # | Item | Result | Proof / note |
|---|---|---|---|
| 3.4 | Contact form submits | FIXED | Form posted to wrong endpoint; fixed in a1b2c3d, retested |
| ... |

## Test data removed
- [test users, subscriptions, records deleted]
```

Send the owner a short, plain-language summary: ready or not, what's left for him, and
any access needed. The full detail stays in the report.
