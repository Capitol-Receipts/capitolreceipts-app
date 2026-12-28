// Role checks for the admin portal. Read only can never mutate.
export const READS = [
  "me", "overview", "users", "user_detail", "search", "reports", "support", "corrections",
  "signups", "emails", "settings", "roadmap", "marketing", "follows", "follow_detail",
  "billing", "jobs", "audit", "analytics", "announcements", "content", "badges", "keys",
  "email_templates", "email_preview",
] as const;

export const CAN: Record<string, string[]> = {
  owner: ["*"],
  admin: ["*", "-admin_add", "-admin_remove", "-admin_role"],
  support: [
    ...READS,
    "user_reset", "user_note", "report_update", "report_reply", "support_reply", "support_update",
    "support_spam", "correction_add", "correction_update", "follow_email", "follow_resend",
  ],
  marketing: [...READS, "import_spend", "campaign_save", "announcement_save", "signup_update", "signup_remove", "email_override_save", "email_override_reset", "email_test_send"],
  readonly: [...READS],
};

export function allowed(role: string, action: string) {
  const c = CAN[role] || [];
  return !c.includes("-" + action) && (c.includes("*") || c.includes(action));
}

export const MUTATIONS = [
  "refund", "cancel_subscription", "user_delete", "job_rerun", "email_test_send",
];
