export type NavItem = { id: string; label: string; group: string; icon: string; badge?: "support" | "reports" | "errors" };

export const NAV: NavItem[] = [
  { id: "overview", label: "Overview", group: "Home", icon: "home" },
  { id: "updates", label: "Data updates", group: "Records", icon: "refresh" },
  { id: "reports", label: "Mistake reports", group: "Records", icon: "flag", badge: "reports" },
  { id: "corrections", label: "Corrections", group: "Records", icon: "check" },
  { id: "people", label: "People", group: "People", icon: "users" },
  { id: "signups", label: "Sign-ups", group: "People", icon: "inbox" },
  { id: "follows", label: "Follows", group: "People", icon: "star" },
  { id: "billing", label: "Billing & revenue", group: "Money", icon: "card" },
  { id: "support", label: "Support", group: "Inbox", icon: "chat", badge: "support" },
  { id: "communications", label: "Communications", group: "Inbox", icon: "mail" },
  { id: "analytics", label: "Analytics", group: "Insights", icon: "chart" },
  { id: "health", label: "System health & jobs", group: "Platform", icon: "pulse", badge: "errors" },
  { id: "settings", label: "Settings", group: "Platform", icon: "gear" },
  { id: "audit", label: "Audit log", group: "Platform", icon: "list" },
  { id: "roadmap", label: "Roadmap", group: "Platform", icon: "map" },
];

export const ALIAS: Record<string, string> = {
  revenue: "billing",
  marketing: "analytics",
  emails: "communications",
  system: "settings",
  users: "people",
  operations: "updates",
};

export function resolveView(raw: string) {
  const id = (raw || "overview").replace(/^#/, "").split("?")[0];
  const mapped = ALIAS[id] || id;
  return NAV.some((n) => n.id === mapped) ? mapped : "overview";
}

export const TITLES: Record<string, { title: string; purpose: string }> = {
  overview: { title: "Overview", purpose: "Accounts, Pro, support, and data health at a glance." },
  people: { title: "People", purpose: "Every Capitol Receipts account, with plan, follows, and account actions." },
  signups: { title: "Sign-ups", purpose: "Waitlist, newsroom, and team requests from the marketing site." },
  follows: { title: "Follows", purpose: "Who people follow, what they watch, and who gets the weekly email." },
  billing: { title: "Billing & revenue", purpose: "Stripe and App Store Pro, trials, comps, and payments." },
  updates: { title: "Data updates", purpose: "Daily record loads, cache, sitemaps, and how fresh the data is." },
  reports: { title: "Mistake reports", purpose: "What readers flagged with Report a mistake." },
  corrections: { title: "Corrections", purpose: "The public log of fixes shown in the app." },
  support: { title: "Support", purpose: "Help form and inbound mail. Replies go out from support@capitolreceipts.com." },
  communications: { title: "Communications", purpose: "Billing emails, weekly updates, briefings, and delivery status." },
  analytics: { title: "Analytics", purpose: "Growth, activation, follows, and marketing spend." },
  health: { title: "System health & jobs", purpose: "Uptime, scheduled jobs, webhooks, and keys that are set." },
  settings: { title: "Settings", purpose: "Billing email switch, admin team, and roles." },
  audit: { title: "Audit log", purpose: "Every change made in this portal." },
  roadmap: { title: "Roadmap", purpose: "Launch work for the website, Google Play, and the App Store." },
};
