// Optional subject and note overrides saved from the admin portal.
// A note is inserted at the poster marker. Existing paragraphs, receipt rows,
// alerts, buttons, and the footer stay as designed.
import { htmlToText } from "./email-poster.ts";

export const EMAIL_KEYS = [
  "receipt", "failed", "upcoming", "trial_ending", "canceling", "ended",
  "weekly_alert", "pro_alert", "weekly_briefing",
] as const;

export type EmailKey = typeof EMAIL_KEYS[number];
export type EmailOverride = { subject?: string | null; body?: string | null };
export type EmailVars = { amount?: string; date?: string; plan?: string; count?: string };

export const NOTE_MARK = "<!--cr-note-->";

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]!));

export function isEmailKey(key: string): key is EmailKey {
  return (EMAIL_KEYS as readonly string[]).includes(key);
}

export function fillPlaceholders(text: string, vars: EmailVars = {}) {
  return text.replace(/\{(amount|date|plan|count)\}/g, (_, name: keyof EmailVars) => vars[name] ?? `{${name}}`);
}

export function hasUnfilledPlaceholder(text: string) {
  return /\{(amount|date|plan|count)\}/.test(text);
}

export function applyOverrideCopy(
  msg: { subject: string; html: string },
  override?: EmailOverride | null,
  vars: EmailVars = {},
) {
  if (!override) return { subject: msg.subject, html: msg.html, text: htmlToText(msg.html) };
  let subject = msg.subject;
  const subjectRaw = String(override.subject || "").trim();
  if (subjectRaw) {
    const filled = fillPlaceholders(subjectRaw, vars);
    if (!hasUnfilledPlaceholder(filled)) subject = filled;
  }
  const noteRaw = String(override.body || "").trim();
  let html = msg.html;
  if (noteRaw) {
    const filled = fillPlaceholders(noteRaw, vars);
    if (!hasUnfilledPlaceholder(filled) && html.includes(NOTE_MARK)) {
      const para = `<p style="margin:0 0 12px;font:16px/1.55 -apple-system,BlinkMacSystemFont,Segoe UI,Helvetica,Arial,sans-serif;color:#1f2937">${esc(filled).replace(/\n/g, "<br>")}</p>`;
      html = html.replace(NOTE_MARK, NOTE_MARK + para);
    }
  }
  return { subject, html, text: htmlToText(html) };
}

export async function loadEmailOverrides(db: any): Promise<Record<string, EmailOverride>> {
  try {
    const { data } = await db.from("email_template_overrides").select("key,subject,body");
    const out: Record<string, EmailOverride> = {};
    for (const row of data || []) if (isEmailKey(row.key)) out[row.key] = row;
    return out;
  } catch {
    return {};
  }
}

export async function applyEmailOverride(
  db: any,
  key: string,
  msg: { subject: string; html: string; preheader?: string },
  vars: EmailVars = {},
) {
  if (!isEmailKey(key)) return { ...msg, text: htmlToText(msg.html) };
  const all = await loadEmailOverrides(db);
  return applyOverrideCopy(msg, all[key], vars);
}
