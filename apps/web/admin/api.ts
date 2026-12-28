import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { previewApi } from "./preview";

export const SBURL = "https://hxgckcriehvrolwnabpd.supabase.co";
export const SBKEY = "sb_publishable_jiwF5q1sFMuaGXLKg6FKAQ_3rCjcZ1J";

let sb: SupabaseClient | null = null;

export function isPreview() {
  if (typeof window === "undefined") return false;
  const host = location.hostname.toLowerCase();
  if (host === "admin.capitolreceipts.com" || host.endsWith(".capitolreceipts.com") || host.endsWith(".vercel.app")) return false;
  const local = host === "localhost" || host === "127.0.0.1" || host.endsWith(".localhost");
  return local && new URLSearchParams(location.search).get("preview") === "1";
}

export function embedded() {
  try { return window.parent !== window; } catch { return true; }
}

export function client() {
  if (!sb) sb = createClient(SBURL, SBKEY, { auth: { persistSession: true, storageKey: "cr-admin" } });
  return sb;
}

export async function api(action: string, body: Record<string, unknown> = {}) {
  if (isPreview()) return previewApi(action, body);
  const { data: { session } } = await client().auth.getSession();
  if (!session) throw new Error("sign_in");
  const r = await fetch(SBURL + "/functions/v1/admin", {
    method: "POST",
    headers: { "Content-Type": "application/json", apikey: SBKEY, Authorization: "Bearer " + session.access_token },
    body: JSON.stringify({ action, source: embedded() ? "hub" : "portal", ...body }),
  });
  const j = await r.json().catch(() => ({ error: "The admin service sent a bad response." }));
  if (!r.ok || j.error) throw new Error(plainError(j.error || ("Error " + r.status)));
  return j;
}

export function plainError(msg: unknown) {
  const s = String(msg || "Something went wrong.");
  if (s === "sign_in") return "Please sign in again.";
  if (s === "not_admin") return "That account is not an admin.";
  if (/json|stack|undefined|null/i.test(s) && s.length > 180) return "The request failed. Try again.";
  return s;
}
