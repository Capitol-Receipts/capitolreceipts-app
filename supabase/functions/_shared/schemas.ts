// Request-body schemas for the Supabase functions (Deno). Mirrors packages/shared/src/schemas.ts, which Deno can't
// import directly because it resolves "zod" through npm:. A body that fails answers 400 before any work is done.
import { z } from "npm:zod@3.25.76";

export const accountBody = z.object({ action: z.literal("delete") });
export const billingBody = z.object({ action: z.enum(["portal", "checkout"]).optional(), plan: z.string().max(40).optional(), back: z.string().max(500).optional() }).passthrough();
export const sendAlertsBody = z.object({ mode: z.enum(["briefing"]).optional(), dry: z.boolean().optional() }).passthrough();
export const supportBody = z.object({
  email: z.string().max(254), message: z.string().max(5000), name: z.string().max(120).optional(), topic: z.string().max(40).optional(),
  website: z.string().max(200).optional(), page: z.string().max(300).optional(), platform: z.string().max(300).optional(),
}).passthrough();
export const appleTokenBody = z.object({ code: z.string().min(1).max(2000), client_id: z.string().max(200).optional() });

/** Parse a request body; returns the data or a ready-made 400 Response. */
export async function parseBody<T extends z.ZodTypeAny>(req: Request, schema: T): Promise<{ ok: true; data: z.infer<T> } | { ok: false; issues: string[] }> {
  const raw = await req.json().catch(() => ({}));
  const r = schema.safeParse(raw);
  if (r.success) return { ok: true, data: r.data };
  return { ok: false, issues: r.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`) };
}
