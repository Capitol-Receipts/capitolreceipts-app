# Capitol Receipts: access

Every service Capitol Receipts uses, who owns it, and the settings each needs (names only, never values).
Last checked 11 Dec 2026.

| Service | Account | Where the settings live | Setting names |
|---|---|---|---|
| GitHub | `Capitol-Receipts/capitolreceipts-app` | Actions secrets | `SUPABASE_ACCESS_TOKEN`, `SUPABASE_DB_URL`, `SUPABASE_SECRET_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `SENTRY_AUTH_TOKEN`, `BACKUP_PASSPHRASE` |
| Vercel | team Capitol Receipts: `capitol-receipts`, `capitol-receipts-marketing`, `capitol-receipts-admin` | Project settings › Environment Variables | `SUPABASE_SECRET_KEY`, `CRON_SECRET`, `SENTRY_DSN`, `MIN_SUPPORTED_APP_VERSION`, `MAX_ERRORS_PER_HOUR` |
| Supabase | project `hxgckcriehvrolwnabpd` | Edge function secrets | `SUPABASE_URL`, `SUPABASE_SECRET_KEYS`, `SUPABASE_SERVICE_ROLE_KEY`, `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `REVENUECAT_WEBHOOK_AUTH`, `RESEND_API_KEY`, `RESEND_WEBHOOK_SECRET`, `ALERT_EMAIL`, `SUPPORT_INBOX`, `APNS_KEY`, `APNS_KEY_ID`, `APNS_TEAM_ID`, `APNS_TOPIC`, `APNS_ENV`, `APPLE_SIWA_KEY`, `APPLE_SIWA_KEY_ID`, `APPLE_TEAM_ID`, `FCM_SERVICE_ACCOUNT`, `GA_API_SECRET` |
| Stripe | Capitol Receipts | Supabase settings above | |
| RevenueCat | Capitol Receipts, entitlement `capitol_receipts_pro` | EAS environment | `EXPO_PUBLIC_RC_IOS_KEY` (Android key not set) |
| Expo / EAS | not created yet | | |
| Resend | domain capitolreceipts.com (DKIM present) | | |
| PostHog | shared Squared Away Labs project | | `app = capitol-receipts` |
| Sentry | Squared Away Labs org | | |

## Missing

- `BACKUP_PASSPHRASE` (GitHub secret): the daily backup cannot run without it.
- EAS project for `apps/mobile-expo` and the RevenueCat Android key.
