// Shared Capitol Receipts email design system ("Civic Risograph Poster" v3 — zero cream).
// Palette: crisp #FFFFFF white, Capitol Ink Navy #031C42 / #0F1F40, Civic Signal Red #C8323A,
// Cobalt Link Blue #2557A8, Cobalt Tint #E7F0FD, Tangerine accent #E86A2B.

export const APP_URL = "https://app.capitolreceipts.com";
export const SITE_URL = "https://www.capitolreceipts.com";
export const ASSET_BASE = "https://www.capitolreceipts.com/email-assets";
export const SANS = "-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif";
export const MONO = "'SFMono-Regular',Menlo,Consolas,'Courier New',monospace";

export const esc = (s: unknown) =>
  String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]!));

export type PosterArt = "ticker" | "receipt" | "dome";

const ART: Record<PosterArt, { file: string; alt: string; topBg: string; bandBg: string }> = {
  ticker: {
    file: "capitol-weekly-ticker-wave.png",
    alt: "Civic risograph illustration of congressional ticker ribbons and waves",
    topBg: "#FFFFFF",
    bandBg: "#E7F0FD",
  },
  receipt: {
    file: "capitol-receipt-ribbon.png",
    alt: "Civic risograph illustration of an official receipt ribbon and navy waves",
    topBg: "#FFFFFF",
    bandBg: "#E7F0FD",
  },
  dome: {
    file: "capitol-dome-seal-key.png",
    alt: "Risograph illustration of the U.S. Capitol dome with a tangerine and red civic key on deep navy",
    topBg: "#031C42",
    bandBg: "#FFFFFF",
  },
};

export function capitolButton(href: string, label: string, tone: "navy" | "red" = "navy"): string {
  const bg = tone === "red" ? "#C8323A" : "#031C42";
  const safe = esc(label);
  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:20px 0 6px;"><tr><td align="center" bgcolor="${bg}" style="background-color:${bg};border-radius:999px;">
<!--[if mso]><v:roundrect xmlns:v="urn:schemas-microsoft-com:vml" xmlns:w="urn:schemas-microsoft-com:office:word" href="${href}" style="height:48px;v-text-anchor:middle;width:230px;" arcsize="50%" stroke="f" fillcolor="${bg}"><w:anchorlock/><center style="color:#FFFFFF;font-family:Helvetica,Arial,sans-serif;font-size:15px;font-weight:bold;">${safe} &rarr;</center></v:roundrect><![endif]-->
<!--[if !mso]><!--><a href="${href}" style="display:inline-block;padding:14px 28px;font-family:${SANS};font-size:15px;font-weight:700;color:#FFFFFF;text-decoration:none;border-radius:999px;background-color:${bg};">${safe} &rarr;</a><!--<![endif]-->
</td></tr></table>`;
}

export function capitolRows(items: [string, string][]): string {
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:18px 0 8px;">${items
    .map(
      ([k, v], i) =>
        `<tr><td style="padding:10px 12px 10px 0;font-family:${SANS};font-size:14px;color:#475569;${i ? "border-top:1px solid #C9D1E3;" : ""}">${k}</td><td align="right" style="padding:10px 0;font-family:${SANS};font-size:15px;font-weight:${i === 0 ? "800" : "600"};color:#031C42;${i ? "border-top:1px solid #C9D1E3;" : ""}">${v}</td></tr>`
    )
    .join("")}</table>`;
}

export function htmlToText(html: string): string {
  return html
    .replace(/<style[\s\S]*?<\/style>/gi, "")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|h1|h2|tr|li)>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&rarr;/g, "->")
    .replace(/&middot;/g, "|")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export function capitolPoster(o: {
  title: string;
  preheader: string;
  kicker?: string;
  pro?: boolean;
  art?: PosterArt;
  body: string;
  foot: string;
}): string {
  const art = ART[o.art ?? "dome"];
  const darkTop = art.topBg === "#031C42";
  const kicker = esc(o.kicker || (o.pro ? "PRO" : "DISPATCH"));
  const topTitleColor = darkTop ? "#FFFFFF" : "#031C42";
  const kickerColor = darkTop ? "#F39C52" : "#C8323A";

  return `<!doctype html>
<html lang="en" xmlns="http://www.w3.org/1999/xhtml"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="X-UA-Compatible" content="IE=edge"><meta name="x-apple-disable-message-reformatting">
<meta name="color-scheme" content="light"><meta name="supported-color-schemes" content="light">
<title>${esc(o.title)}</title>
<style type="text/css">
  body, table, td, a { -webkit-text-size-adjust: 100%; -ms-text-size-adjust: 100%; }
  table, td { mso-table-lspace: 0pt; mso-table-rspace: 0pt; }
  img { -ms-interpolation-mode: bicubic; border: 0; height: auto; line-height: 100%; outline: none; text-decoration: none; display: block; }
  body { margin: 0 !important; padding: 0 !important; width: 100% !important; background-color: #FFFFFF; }
  @media only screen and (max-width: 620px) {
    .wrap { width: 100% !important; max-width: 100% !important; }
    .pad { padding-left: 22px !important; padding-right: 22px !important; }
    .h1-hero { font-size: 28px !important; line-height: 1.12 !important; }
  }
</style>
</head>
<body style="margin:0;padding:0;background-color:#FFFFFF;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;mso-hide:all;font-size:1px;line-height:1px;color:#FFFFFF;">${esc(o.preheader)}&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#FFFFFF;">
<tr><td align="center" style="padding:0;">
<table role="presentation" class="wrap" width="600" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:600px;margin:0 auto;background-color:#FFFFFF;">
  <tr><td style="height:6px;line-height:6px;font-size:6px;background-color:#C8323A;">&nbsp;</td></tr>
  <tr><td class="pad" bgcolor="${art.topBg}" style="padding:26px 36px 10px 36px;background-color:${art.topBg};">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
      <td align="left" valign="middle">
        <a href="${APP_URL}" style="text-decoration:none;font-family:${SANS};font-size:19px;font-weight:900;letter-spacing:-0.02em;color:${topTitleColor};">
          <span style="display:inline-block;background-color:#C8323A;color:#FFFFFF;padding:3px 9px;border-radius:4px;margin-right:4px;">Capitol</span><span style="color:${topTitleColor};">Receipts</span>${o.pro ? `<span style="display:inline-block;font-size:11px;font-weight:800;background-color:#031C42;color:#FFFFFF;padding:2px 8px;border-radius:999px;margin-left:8px;vertical-align:2px;">PRO</span>` : ""}
        </a>
      </td>
      <td align="right" valign="middle" style="font-family:${MONO};font-size:11px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:${kickerColor};">${kicker}</td>
    </tr></table>
  </td></tr>
  ${darkTop ? "" : `<tr><td class="pad" bgcolor="#FFFFFF" style="padding:16px 36px 8px 36px;background-color:#FFFFFF;">
    <h1 class="h1-hero" style="margin:0;font-family:${SANS};font-size:32px;font-weight:900;line-height:1.1;letter-spacing:-0.03em;color:#031C42;">${o.title}</h1>
  </td></tr>`}
  <tr><td align="center" bgcolor="${art.topBg}" style="padding:0;background-color:${art.topBg};">
    <img src="${ASSET_BASE}/${art.file}" width="600" alt="${art.alt}" style="display:block;width:100%;max-width:600px;height:auto;border:0;">
  </td></tr>
  <tr><td class="pad" bgcolor="${art.bandBg}" style="padding:22px 36px 32px 36px;background-color:${art.bandBg};">
    ${darkTop ? `<h1 class="h1-hero" style="margin:0 0 14px;font-family:${SANS};font-size:30px;font-weight:900;line-height:1.12;letter-spacing:-0.03em;color:#031C42;">${o.title}</h1>` : ""}
    <!--cr-note-->
    ${o.body}
    <p style="margin:24px 0 0;padding-top:16px;border-top:1px solid #C9D1E3;font-family:${SANS};font-size:12.5px;line-height:1.6;color:#475569;">${o.foot}</p>
  </td></tr>
  <tr><td class="pad" bgcolor="#031C42" style="padding:24px 36px 30px 36px;background-color:#031C42;">
    <p style="margin:0 0 6px;font-family:${SANS};font-size:13px;font-weight:700;color:#FFFFFF;">Capitol Receipts &middot; Squared Away Labs LLC</p>
    <p style="margin:0;font-family:${SANS};font-size:12px;line-height:1.6;color:#CBD5E1;">
      <a href="${APP_URL}" style="color:#F39C52;text-decoration:none;font-weight:600;">app.capitolreceipts.com</a> &middot;
      <a href="${SITE_URL}/terms" style="color:#CBD5E1;text-decoration:underline;">Terms</a> &middot;
      <a href="${SITE_URL}/privacy" style="color:#CBD5E1;text-decoration:underline;">Privacy</a>
    </p>
  </td></tr>
</table>
</td></tr>
</table>
</body></html>`;
}
