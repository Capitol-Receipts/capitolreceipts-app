export const TZ = "America/New_York";

export function text(v: unknown, fallback = "") {
  if (v == null) return fallback;
  const s = String(v);
  if (s === "undefined" || s === "null" || s === "NaN") return fallback;
  return s;
}

export function num(v: unknown) {
  const n = Number(v);
  return Number.isFinite(n) ? n.toLocaleString("en-US") : "0";
}

export function usd(cents: unknown) {
  const n = Number(cents);
  if (!Number.isFinite(n)) return "$0";
  return "$" + (n / 100).toLocaleString("en-US", { minimumFractionDigits: n % 100 ? 2 : 0, maximumFractionDigits: 2 });
}

export function dt(v: unknown) {
  if (!v) return "";
  const d = new Date(typeof v === "number" ? (v < 1e12 ? v * 1000 : v) : String(v));
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleString("en-US", { timeZone: TZ, month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" }) + " ET";
}

export function day(v: unknown) {
  if (!v) return "";
  const d = new Date(typeof v === "number" ? (v < 1e12 ? v * 1000 : v) : String(v));
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("en-US", { timeZone: TZ, month: "short", day: "numeric", year: "numeric" });
}

export function ago(v: unknown) {
  if (!v) return "";
  const t = new Date(String(v)).getTime();
  if (!Number.isFinite(t)) return "";
  const m = (Date.now() - t) / 6e4;
  if (m < 1) return "just now";
  if (m < 60) return Math.round(m) + "m ago";
  if (m < 1440) return Math.round(m / 60) + "h ago";
  return Math.round(m / 1440) + "d ago";
}

export function asOf(a: unknown) {
  if (!a) return "";
  if (typeof a === "string") return a;
  if (typeof a === "object") {
    const o = a as Record<string, unknown>;
    const v = o.votes || o.money || Object.values(o)[0];
    return v ? day(v) || text(v) : "";
  }
  return text(a);
}

export function csv(rows: Record<string, unknown>[], cols: string[], name: string) {
  const q = (v: unknown) => {
    const s = v == null ? "" : String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const blob = new Blob([[cols.join(","), ...rows.map((r) => cols.map((c) => q(r[c])).join(","))].join("\n")], { type: "text/csv" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
}

export function parseSpend(textIn: string, fallback: string) {
  const CSV_HEAD: Record<string, string> = {
    date: "date", day: "date", reporting_starts: "date", platform: "platform", network: "platform", source: "platform",
    campaign: "campaign", campaign_name: "campaign", utm_campaign: "campaign", spend: "spend", cost: "spend",
    amount_spent: "spend", amount_spent_usd: "spend", impressions: "impressions", clicks: "clicks",
    link_clicks: "clicks", conversions: "conversions", results: "conversions",
  };
  const csvCells = (line: string) => {
    const out: string[] = [];
    let cur = "", q = false;
    for (let i = 0; i < line.length; i++) {
      const c = line[i];
      if (q) {
        if (c === '"' && line[i + 1] === '"') { cur += '"'; i++; }
        else if (c === '"') q = false;
        else cur += c;
      } else if (c === '"') q = true;
      else if (c === ",") { out.push(cur.trim()); cur = ""; }
      else cur += c;
    }
    out.push(cur.trim());
    return out;
  };
  const lines = textIn.split(/\r?\n/).filter((l) => l.trim());
  if (lines.length < 2) throw new Error("The file needs a header row and at least one row of data.");
  if (lines.length > 5001) throw new Error("Import up to 5,000 rows at a time.");
  const hd = csvCells(lines[0]).map((h) => CSV_HEAD[h.toLowerCase().replace(/[^a-z_]/g, "_").replace(/_+/g, "_").replace(/^_|_$/g, "")] || null);
  if (!hd.includes("date") || !hd.includes("spend")) throw new Error("Could not find a date and a spend column.");
  return lines.slice(1).map((line) => {
    const c = csvCells(line), r: Record<string, string> = {};
    hd.forEach((h, i) => { if (h && c[i] !== undefined) r[h] = c[i]; });
    r.platform = (r.platform || fallback || "").toLowerCase();
    if (!r.platform) throw new Error("Some rows have no platform. Pick one for the whole file.");
    const dd = new Date(r.date);
    if (!r.date || Number.isNaN(dd.getTime())) throw new Error(`"${r.date || ""}" is not a date.`);
    r.date = dd.toISOString().slice(0, 10);
    r.spend = String(Number(String(r.spend || "0").replace(/[$,\s]/g, "")) || 0);
    for (const k of ["impressions", "clicks", "conversions"]) r[k] = String(Math.round(Number(String(r[k] || "0").replace(/[,\s]/g, "")) || 0));
    return r;
  });
}
