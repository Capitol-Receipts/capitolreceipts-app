-- Second admin pass: sign-up status, report replies, correction edits, and email copy overrides.
-- Backward compatible: new columns are optional and senders fall back to the current copy.

alter table public.signups add column if not exists status text not null default 'new';
alter table public.signups drop constraint if exists signups_status_check;
alter table public.signups add constraint signups_status_check
  check (status = any (array['new'::text, 'handled'::text, 'removed'::text]));
create index if not exists signups_status_created_idx on public.signups (status, created_at desc);

alter table public.reports add column if not exists replies jsonb not null default '[]'::jsonb;

create table if not exists public.email_template_overrides (
  key text primary key,
  subject text,
  body text,
  updated_at timestamptz not null default now(),
  updated_by text,
  constraint email_template_overrides_key_check check (char_length(key) between 1 and 80),
  constraint email_template_overrides_subject_check check (subject is null or char_length(subject) <= 200),
  constraint email_template_overrides_body_check check (body is null or char_length(body) <= 8000)
);
alter table public.email_template_overrides enable row level security;
revoke all on table public.email_template_overrides from public, anon, authenticated;
grant select, insert, update, delete on table public.email_template_overrides to service_role;
