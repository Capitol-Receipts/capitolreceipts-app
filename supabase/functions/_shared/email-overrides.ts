// Optional subject and intro overrides saved from the admin portal.
// A body override only replaces or adds the intro paragraph. The rest of the
// designed email stays: receipt rows, trades, buttons, and footer links.
import { htmlToText } from "./email-poster.ts";

export type EmailOverride = { subject?: string | null; body?: string | null };

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]!));

export function applyOverrideCopy(msg: { subject: string; html: string }, override?: EmailOverride | null) {
  if (!override) return { subject: msg.subject, html: msg.html, text: htmlToText(msg.html) };
  const subject = String(override.subject || "").trim() || msg.subject;
  const intro = String(override.body || "").trim();
  if (!intro) return { subject, html: msg.html, text: htmlToText(msg.html) };
  const para = `<p style="margin:0 0 12px;font:16px/1.55 -apple-system,BlinkMacSystemFont,Segoe UI,Helvetica,Arial,sans-serif;color:#1f2937">${esc(intro).replace(/\n/g, "<br>")}</p>`;
  let html = msg.html;
  if (/<p[\s>][\s\S]*?<\/p>/i.test(html)) html = html.replace(/<p[\s>][\s\S]*?<\/p>/i, para);
  else if (/<h1[\s\S]*?<\/h1>/i.test(html)) html = html.replace(/<\/h1>/i, `</h1>${para}`);
  else html = html.replace(/(<td class="pad"[^>]*background-color:#(?:FFFFFF|E7F0FD)[^>]*>)/i, `$1${para}`);
  return { subject, html, text: htmlToText(html) };
}

export async function loadEmailOverrides(db: any): Promise<Record<string, EmailOverride>> {
  try {
    const { data } = await db.from("email_template_overrides").select("key,subject,body");
    const out: Record<string, EmailOverride> = {};
    for (const row of data || []) out[row.key] = row;
    return out;
  } catch {
    return {};
  }
}

export async function applyEmailOverride(db: any, key: string, msg: { subject: string; html: string; preheader?: string }) {
  const all = await loadEmailOverrides(db);
  return applyOverrideCopy(msg, all[key]);
}
