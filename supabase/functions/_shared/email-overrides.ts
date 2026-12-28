// Optional subject and body overrides saved from the admin portal.
// If a row is missing or a field is empty, the sender keeps the current copy.
import { capitolPoster, htmlToText } from "./email-poster.ts";

export async function applyEmailOverride(db: any, key: string, msg: { subject: string; html: string; preheader?: string }) {
  try {
    const { data } = await db.from("email_template_overrides").select("subject,body").eq("key", key).maybeSingle();
    if (!data) return { ...msg, text: htmlToText(msg.html) };
    const subject = String(data.subject || "").trim() || msg.subject;
    const body = String(data.body || "").trim();
    if (!body) return { subject, html: msg.html, text: htmlToText(msg.html) };
    const html = capitolPoster({
      title: subject,
      preheader: body.slice(0, 140),
      kicker: "CAPITOL RECEIPTS",
      art: "dome",
      body: `<div style="white-space:pre-wrap;margin:0 0 18px;font:15px/1.6 -apple-system,BlinkMacSystemFont,Segoe UI,Helvetica,Arial,sans-serif;color:#031C42">${body.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]!))}</div>`,
      foot: "Capitol Receipts. Reply to this email if you have a question.",
    });
    return { subject, html, text: htmlToText(html) };
  } catch {
    return { ...msg, text: htmlToText(msg.html) };
  }
}
