// Input schemas shared by the web routes (and the Expo app). Every route handler validates its query or body with one
// of these before doing any work; anything that fails answers 400.
import { z } from 'zod';

const str = (max: number) => z.string().max(max);

/** /api/db?q=<table or rpc path with PostgREST filters> */
export const dbQuery = z.object({
  q: str(2000).min(1).regex(/^[A-Za-z0-9_/]+(\?.*)?$/s, 'bad path'),
  range: str(40).regex(/^\d+-\d+$/).optional(),
  count: z.enum(['1']).optional(),
});
/** /api/face?id=<bioguide id> */
export const faceQuery = z.object({ id: str(16).regex(/^[A-Za-z0-9]{1,16}$/) });
/** /api/cimg?u=<https image url> */
export const cimgQuery = z.object({ u: str(2000).url().startsWith('https://') });
/** /api/og?t=<kind>&id=<record id> */
export const ogQuery = z.object({ t: str(40).regex(/^[a-z-]*$/).optional(), id: str(300).optional() }).passthrough();
/** /api/seo?t=<kind>&id=<record id> */
export const seoQuery = z.object({ t: str(40).regex(/^[a-z0-9-]*$/).optional(), id: str(300).optional() }).passthrough();
/** /api/app-version takes no input; stray parameters are ignored */
export const appVersionQuery = z.object({}).passthrough();
/** /api/cron/<job> */
export const cronParams = z.object({ job: z.string().regex(/^[a-z-]{1,40}$/) });
/** Version strings such as "1.2.0" */
export const appVersion = z.string().regex(/^\d{1,4}(\.\d{1,4}){0,3}$/);

/** Environment for the server, checked once at startup (instrumentation.ts). Missing optional values are fine; values
 *  that are present must be well formed. */
export const serverEnv = z.object({
  SENTRY_DSN: z.string().url().optional(),
  CRON_SECRET: z.string().min(32, 'CRON_SECRET must be at least 32 characters').optional(),
  SUPABASE_SECRET_KEY: z.string().regex(/^sb_secret_/, 'SUPABASE_SECRET_KEY must be an sb_secret_ key').optional(),
  SUPABASE_ACCESS_TOKEN: z.string().min(10).optional(),
  MIN_SUPPORTED_APP_VERSION: appVersion.optional(),
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: z.string().regex(/^sb_publishable_/).optional(),
  NEXT_PUBLIC_POSTHOG_KEY: z.string().regex(/^phc_/).optional(),
});
export type ServerEnv = z.infer<typeof serverEnv>;

/** Parse and throw one readable error that lists every bad variable. */
export function parseServerEnv(env: Record<string, string | undefined> = (globalThis as unknown as { process?: { env: Record<string, string | undefined> } }).process?.env ?? {}): ServerEnv {
  const r = serverEnv.safeParse(Object.fromEntries(Object.entries(env).map(([k, v]) => [k, v === '' ? undefined : v])));
  if (r.success) return r.data;
  throw new Error('Invalid environment: ' + r.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; '));
}
