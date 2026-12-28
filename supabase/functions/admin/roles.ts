// Role checks for the admin portal. Read only can never mutate.
export const READS = [
  "me", "overview", "users", "user_detail", "search", "reports", "support", "corrections",
  "signups", "emails", "settings", "roadmap", "marketing", "follows", "follow_detail",
  "billing", "jobs", "audit", "analytics", "announcements", "content", "badges", "keys",
] as const;

export const CAN: Record<string, string[]> = {
  owner: ["*"],
  admin: ["*", "-admin_add", "-admin_remove", "-admin_role"],
  support: [
    ...READS,
    "user_reset", "user_note", "report_update", "support_reply", "support_update",
    "support_spam", "correction_add",
  ],
  marketing: [...READS, "import_spend", "campaign_save", "announcement_save"],
  readonly: [...READS],
};

export function allowed(role: string, action: string) {
  const c = CAN[role] || [];
  return !c.includes("-" + action) && (c.includes("*") || c.includes(action));
}

export const MUTATIONS = [
  "import_spend", "campaign_save", "admin_role", "user_comp", "user_uncomp", "user_reset",
  "user_suspend", "user_unsuspend", "user_delete", "user_note", "report_update",
  "support_reply", "support_update", "support_spam", "correction_add", "correction_delete",
  "set_billing_emails", "roadmap_save", "roadmap_delete", "admin_add", "admin_remove",
  "refund", "cancel_subscription", "job_rerun", "announcement_save", "announcement_delete",
  "export_log",
];
