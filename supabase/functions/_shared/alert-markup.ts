// Shared alert and briefing markup used by send-alerts and the admin preview.
import { capitolPoster } from "./email-poster.ts";
import { NOTE_MARK } from "./email-overrides.ts";

const APP = "https://app.capitolreceipts.com";
const font = "-apple-system,Segoe UI,Arial,sans-serif";

export function briefingHtml(parts: string[], foot: string) {
  return `<div style="background:#f3f4f6;padding:24px 12px"><table role="presentation" width="100%" style="max-width:600px;margin:0 auto;background:#fff;border-radius:14px;padding:24px 28px">
      <tr><td><div style="font:800 20px Arial,sans-serif"><span style="background:#c8323a;color:#fff;padding:2px 6px;border-radius:4px">Capitol</span> Receipts <span style="font:700 11px Arial;background:#0f1f40;color:#fff;padding:3px 7px;border-radius:999px;vertical-align:middle">PRO</span></div>
      <h1 style="font:800 24px/1.25 ${font};color:#0f1f40;margin:18px 0 4px">Your week in Congress</h1>
      <p style="font:15px/1.5 Arial,sans-serif;color:#4b5563;margin:0 0 6px">The trades, votes, laws and lobbying fights from the last seven days, from public records.</p>${NOTE_MARK}</td></tr>
      ${parts.join("")}
      <tr><td style="padding-top:18px;font:12.5px/1.5 Arial,sans-serif;color:#6b7280">${foot}</td></tr></table></div>`;
}

export function alertHtml(pro: boolean, parts: string[], upsell = "") {
  return capitolPoster({
    title: pro ? "Your Capitol Receipts alerts" : "Your week in Congress",
    preheader: pro ? "New filings on the people, stocks, and bills you watch." : "What the people you follow did this week, from public records.",
    kicker: pro ? "PRO ALERTS" : "WEEKLY BRIEFING",
    pro,
    art: "ticker",
    body: `<p style="font:15px/1.6 Arial,sans-serif;color:#334155;margin:0 0 12px">${pro ? "New filings on the people, stocks, and bills you asked us to watch, from public records." : "What the people you follow did, from public records."}</p><table role="presentation" width="100%" cellpadding="0" cellspacing="0">${parts.join("")}${upsell}</table>`,
    foot: `Trades are reported in ranges and can be filed up to 45 days after the trade. A committee link means the company's industry falls under a committee the member sits on; it is not proof of wrongdoing. <a href="${APP}" style="color:#2557A8">Change your alerts</a> in the app.`,
  });
}

export function sampleAlertParts() {
  return [`<tr><td style="padding:16px 0;border-top:1px solid #e6e8ec"><div style="font:700 17px/1.3 ${font};color:#0f1f40">Sen. Example</div>
  <ul style="margin:8px 0 0;padding-left:18px;font:14px/1.6 ${font};color:#1f2937"><li style="margin-bottom:4px">Bought Example Co (EXM) · $1K–$15K · Dec 20, 2026</li></ul></td></tr>`];
}

export function sampleBriefingParts() {
  return [
    `<tr><td style="padding:16px 0;border-top:1px solid #e6e8ec"><div style="font:700 17px/1.3 ${font};color:#0f1f40">Biggest trades reported this week</div>
  <ul style="margin:8px 0 0;padding-left:18px;font:14px/1.6 ${font};color:#1f2937"><li style="margin-bottom:4px">Rep. Example bought Example Co (EXM) · $1K–$15K · Dec 20, 2026</li></ul></td></tr>`,
    `<tr><td style="padding:16px 0;border-top:1px solid #e6e8ec"><div style="font:700 17px/1.3 ${font};color:#0f1f40">Closest votes</div>
  <ul style="margin:8px 0 0;padding-left:18px;font:14px/1.6 ${font};color:#1f2937"><li style="margin-bottom:4px">House: Passed <b>218–214</b> (Dec 20, 2026)</li></ul></td></tr>`,
  ];
}

export const BRIEFING_FOOT = `You get this because you have Pro. <a href="${APP}/?go=pro" style="color:#2557a8">Turn off the weekly briefing</a> in Alert settings. A committee link means the company's industry falls under a committee the member sits on; it isn't proof of wrongdoing.`;
