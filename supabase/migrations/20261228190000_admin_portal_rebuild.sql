-- Admin portal rebuild: light lookups, notes, spam status, job metadata, and indexes
-- for the small database. Backward compatible with the currently deployed admin function.

-- Support can be marked spam without deleting the thread.
alter table public.support_requests drop constraint if exists support_requests_status_check;
alter table public.support_requests
  add constraint support_requests_status_check
  check (status = any (array['open'::text, 'answered'::text, 'closed'::text, 'spam'::text]));

-- Notes an admin leaves on an account. Server only.
create table if not exists public.admin_user_notes (
  id bigint generated always as identity primary key,
  user_id uuid not null,
  admin text not null,
  body text not null,
  created_at timestamptz not null default now(),
  constraint admin_user_notes_body_check check (char_length(body) >= 1 and char_length(body) <= 2000)
);
alter table public.admin_user_notes enable row level security;
revoke all on table public.admin_user_notes from public, anon, authenticated;
grant select, insert, delete on table public.admin_user_notes to service_role;

-- Where a change came from: the portal itself, or the Squared Away Labs hub.
alter table public.admin_log add column if not exists source text;

-- Indexes for admin lists. Keep them small: status plus time, or the lookup key.
create index if not exists admin_log_at_idx on public.admin_log (at desc);
create index if not exists admin_log_action_at_idx on public.admin_log (action, at desc);
create index if not exists reports_status_created_idx on public.reports (status, created_at desc);
create index if not exists signups_created_idx on public.signups (created_at desc);
create index if not exists subscriptions_status_idx on public.subscriptions (status);
create index if not exists corrections_fixed_on_idx on public.corrections (fixed_on desc);
create index if not exists admin_user_notes_user_idx on public.admin_user_notes (user_id, created_at desc);
create index if not exists alert_log_last_sent_idx on public.alert_log (last_sent desc nulls last);
create index if not exists billing_email_log_sent_idx on public.billing_email_log (sent_at desc);

-- Hide obvious test accounts unless the admin asks to see them.
create or replace function public.admin_is_test_email(p_email text)
returns boolean language sql immutable set search_path to '' as $$
  select coalesce(p_email, '') <> '' and (
    p_email ilike 'sal-qa-%'
    or p_email ilike 'tib-e2e-%'
    or p_email ilike '%@mailinator.com'
    or p_email ilike '%@example.com'
    or p_email ilike '%@example.org'
  );
$$;

-- Users list: same shape as before, plus source, store, and a test-account switch.
create or replace function public.admin_users(
  p_q text default ''::text,
  p_lim integer default 50,
  p_off integer default 0,
  p_only text default 'all'::text,
  p_include_test boolean default false
) returns jsonb
language sql stable security definer set search_path to '' as $$
  with base as (
    select u.id, u.email, u.created_at, u.last_sign_in_at, u.email_confirmed_at is not null as confirmed,
           u.banned_until,
           s.status, s.plan, s.trial_ends, s.period_end, s.stripe_customer, s.stripe_sub, s.source, s.store_ref,
           public.is_pro(u.id) as pro,
           coalesce(array_length(p.following,1),0) as following, p.home, p.zip,
           coalesce(p.alerts->>'email' = 'true', false) as weekly_email,
           (select a.last_sent from public.alert_log a where a.user_id = u.id) as last_alert,
           public.admin_is_test_email(u.email) as is_test
    from auth.users u
    left join public.subscriptions s on s.user_id = u.id
    left join public.user_prefs p on p.user_id = u.id
    where (p_q = '' or u.email ilike '%' || p_q || '%' or u.id::text = p_q)
      and (p_include_test or not public.admin_is_test_email(u.email))
  ),
  f as (
    select * from base
    where p_only = 'all'
       or (p_only = 'pro' and pro)
       or (p_only = 'trial' and status = 'trialing')
       or (p_only = 'free' and not pro)
       or (p_only = 'past_due' and status = 'past_due')
       or (p_only = 'comp' and plan = 'comp' and pro)
       or (p_only = 'unconfirmed' and not confirmed)
  )
  select jsonb_build_object(
    'total', (select count(*) from f),
    'rows', coalesce((
      select jsonb_agg(r) from (
        select * from f order by created_at desc
        limit greatest(1, least(p_lim, 200)) offset greatest(0, p_off)
      ) r
    ), '[]'::jsonb)
  );
$$;

-- One account, by id. Indexed lookups only.
create or replace function public.admin_user_detail(p_id uuid)
returns jsonb language plpgsql stable security definer set search_path to '' as $$
declare
  u record;
  sub jsonb;
  prefs jsonb;
  notes jsonb;
  tickets jsonb;
  alerts jsonb;
  billing jsonb;
begin
  select id, email, created_at, last_sign_in_at, email_confirmed_at, banned_until, phone
    into u from auth.users where id = p_id;
  if u.id is null then return null; end if;

  select to_jsonb(s) into sub from public.subscriptions s where s.user_id = p_id;
  select jsonb_build_object(
    'zip', p.zip, 'home', p.home, 'following', to_jsonb(coalesce(p.following, '{}'::text[])),
    'stocks', to_jsonb(coalesce(p.stocks, '{}'::text[])),
    'bills', to_jsonb(coalesce(p.bills, '{}'::text[])),
    'alerts', coalesce(p.alerts, '{}'::jsonb),
    'last_seen', p.last_seen, 'updated_at', p.updated_at
  ) into prefs from public.user_prefs p where p.user_id = p_id;

  select coalesce(jsonb_agg(n order by n.created_at desc), '[]'::jsonb) into notes
    from (select id, admin, body, created_at from public.admin_user_notes where user_id = p_id order by created_at desc limit 50) n;

  select coalesce(jsonb_agg(t order by t.created_at desc), '[]'::jsonb) into tickets
    from (select id, created_at, topic, status, left(message, 240) as message
          from public.support_requests where user_id = p_id or lower(email) = lower(u.email)
          order by created_at desc limit 20) t;

  select to_jsonb(a) into alerts from public.alert_log a where a.user_id = p_id;
  select coalesce(jsonb_agg(b order by b.sent_at desc), '[]'::jsonb) into billing
    from (select kind, sent_at from public.billing_email_log where user_id = p_id order by sent_at desc limit 20) b;

  return jsonb_build_object(
    'id', u.id,
    'email', u.email,
    'created_at', u.created_at,
    'last_sign_in_at', u.last_sign_in_at,
    'confirmed', u.email_confirmed_at is not null,
    'banned_until', u.banned_until,
    'suspended', u.banned_until is not null and u.banned_until > now(),
    'is_test', public.admin_is_test_email(u.email),
    'pro', public.is_pro(u.id),
    'subscription', sub,
    'prefs', prefs,
    'notes', notes,
    'support', tickets,
    'alert_log', alerts,
    'billing_emails', billing
  );
end;
$$;

-- Global search: accounts, support, sign-ups, mistake reports. Small limits.
create or replace function public.admin_search(p_q text)
returns jsonb language plpgsql stable security definer set search_path to '' as $$
declare q text := trim(coalesce(p_q, ''));
begin
  if char_length(q) < 2 then
    return jsonb_build_object('users', '[]'::jsonb, 'support', '[]'::jsonb, 'signups', '[]'::jsonb, 'reports', '[]'::jsonb);
  end if;
  return jsonb_build_object(
    'users', coalesce((
      select jsonb_agg(jsonb_build_object('id', u.id, 'email', u.email, 'created_at', u.created_at) order by u.created_at desc)
      from (select id, email, created_at from auth.users
            where email ilike '%' || q || '%' or id::text = q
            order by created_at desc limit 8) u
    ), '[]'::jsonb),
    'support', coalesce((
      select jsonb_agg(jsonb_build_object('id', s.id, 'email', s.email, 'topic', s.topic, 'status', s.status) order by s.created_at desc)
      from (select id, email, topic, status, created_at from public.support_requests
            where email ilike '%' || q || '%' or id::text = q or message ilike '%' || q || '%'
            order by created_at desc limit 8) s
    ), '[]'::jsonb),
    'signups', coalesce((
      select jsonb_agg(jsonb_build_object('id', s.id, 'email', s.email, 'kind', s.kind) order by s.created_at desc)
      from (select id, email, kind, created_at from public.signups
            where email ilike '%' || q || '%' or coalesce(name, '') ilike '%' || q || '%'
            order by created_at desc limit 8) s
    ), '[]'::jsonb),
    'reports', coalesce((
      select jsonb_agg(jsonb_build_object('id', r.id, 'page', r.page, 'status', r.status) order by r.created_at desc)
      from (select id, page, status, created_at from public.reports
            where coalesce(page, '') ilike '%' || q || '%' or message ilike '%' || q || '%' or id::text = q
            order by created_at desc limit 8) r
    ), '[]'::jsonb)
  );
end;
$$;

-- Audit log page. Filter in SQL, never dump the whole table.
create or replace function public.admin_audit(
  p_q text default '',
  p_action text default '',
  p_lim integer default 50,
  p_off integer default 0
) returns jsonb language sql stable security definer set search_path to '' as $$
  with f as (
    select id, at, admin, admin_id, action, detail, before, after, reason, source
    from public.admin_log
    where (p_q = '' or admin ilike '%' || p_q || '%' or action ilike '%' || p_q || '%' or coalesce(reason, '') ilike '%' || p_q || '%')
      and (p_action = '' or action = p_action)
  )
  select jsonb_build_object(
    'total', (select count(*) from f),
    'rows', coalesce((select jsonb_agg(r) from (
      select * from f order by at desc
      limit greatest(1, least(p_lim, 200)) offset greatest(0, p_off)
    ) r), '[]'::jsonb),
    'actions', coalesce((select jsonb_agg(a order by a) from (select distinct action a from public.admin_log) x), '[]'::jsonb)
  );
$$;

-- Job metadata only: cache kinds and timestamps, never the payloads.
create or replace function public.admin_job_meta()
returns jsonb language sql stable security definer set search_path to '' as $$
  select jsonb_build_object(
    'cache', coalesce((select jsonb_agg(jsonb_build_object('kind', kind, 'updated_at', updated_at) order by kind)
                       from public.light_cache), '[]'::jsonb),
    'updated', (select value from public.app_meta where key = 'updated'),
    'as_of', (select value from public.app_meta where key = 'asOf'),
    'metrics_latest', (select max(computed_at) from public.app_daily_metrics),
    'status', coalesce((select jsonb_agg(to_jsonb(s) order by s.service) from public.service_status s), '[]'::jsonb)
  );
$$;

-- Daily metrics for Analytics. Reads the rollup table, not raw events.
create or replace function public.admin_analytics(p_days integer default 30)
returns jsonb language plpgsql stable security definer set search_path to '' as $$
declare v_from date := current_date - greatest(1, least(coalesce(p_days, 30), 365)) + 1;
begin
  return jsonb_build_object(
    'from', v_from,
    'daily', coalesce((
      select jsonb_agg(jsonb_build_object(
        'date', m.date, 'signups', m.new_signups, 'active', m.active_users,
        'paying', m.paying_customers, 'trials', m.trials_started,
        'spend_cents', m.spend_cents, 'tickets_open', m.tickets_open, 'mrr_cents', m.mrr_cents
      ) order by m.date)
      from public.app_daily_metrics m where m.date >= v_from
    ), '[]'::jsonb),
    'following_users', (select count(*) from public.user_prefs where coalesce(array_length(following,1),0) > 0),
    'weekly_email_on', (select count(*) from public.user_prefs where alerts->>'email' = 'true'),
    'briefing_on', (select count(*) from public.user_prefs where coalesce(alerts->>'briefing', 'true') <> 'false'),
    'push_devices', (select count(*) from public.push_devices)
  );
end;
$$;

-- Safe, light jobs an admin can rerun from the portal.
create or replace function public.admin_run_metrics()
returns integer language plpgsql security definer set search_path to '' as $$
begin
  return private.compute_daily_metrics(current_date - 3, current_date);
end;
$$;

revoke all on function public.admin_is_test_email(text) from public, anon, authenticated;
revoke all on function public.admin_users(text, integer, integer, text, boolean) from public, anon, authenticated;
revoke all on function public.admin_user_detail(uuid) from public, anon, authenticated;
revoke all on function public.admin_search(text) from public, anon, authenticated;
revoke all on function public.admin_audit(text, text, integer, integer) from public, anon, authenticated;
revoke all on function public.admin_job_meta() from public, anon, authenticated;
revoke all on function public.admin_analytics(integer) from public, anon, authenticated;
revoke all on function public.admin_run_metrics() from public, anon, authenticated;

grant execute on function public.admin_is_test_email(text) to service_role;
grant execute on function public.admin_users(text, integer, integer, text, boolean) to service_role;
grant execute on function public.admin_user_detail(uuid) to service_role;
grant execute on function public.admin_search(text) to service_role;
grant execute on function public.admin_audit(text, text, integer, integer) to service_role;
grant execute on function public.admin_job_meta() to service_role;
grant execute on function public.admin_analytics(integer) to service_role;
grant execute on function public.admin_run_metrics() to service_role;

-- Keep the old 4-argument admin_users working for the currently deployed function.
create or replace function public.admin_users(
  p_q text default ''::text,
  p_lim integer default 50,
  p_off integer default 0,
  p_only text default 'all'::text
) returns jsonb
language sql stable security definer set search_path to '' as $$
  select public.admin_users(p_q, p_lim, p_off, p_only, false);
$$;
revoke all on function public.admin_users(text, integer, integer, text) from public, anon, authenticated;
grant execute on function public.admin_users(text, integer, integer, text) to service_role;

-- Follows: who is following members, watching stocks or bills, and getting the weekly email.
create or replace function public.admin_follows(
  p_q text default '',
  p_lim integer default 50,
  p_off integer default 0,
  p_only text default 'all'
) returns jsonb language sql stable security definer set search_path to '' as $$
  with base as (
    select u.id, u.email, p.home, p.zip,
           coalesce(array_length(p.following, 1), 0) as following_n,
           coalesce(array_length(p.stocks, 1), 0) as stocks_n,
           coalesce(array_length(p.bills, 1), 0) as bills_n,
           coalesce(p.alerts->>'email' = 'true', false) as weekly_email,
           coalesce(p.alerts->>'briefing', 'true') <> 'false' as briefing,
           p.following, p.stocks, p.bills, p.alerts, p.updated_at,
           (select a.last_sent from public.alert_log a where a.user_id = u.id) as last_alert
    from public.user_prefs p
    join auth.users u on u.id = p.user_id
    where (p_q = '' or u.email ilike '%' || p_q || '%')
  ),
  f as (
    select * from base
    where p_only = 'all'
       or (p_only = 'following' and following_n > 0)
       or (p_only = 'weekly' and weekly_email)
       or (p_only = 'watch' and (stocks_n > 0 or bills_n > 0))
  )
  select jsonb_build_object(
    'total', (select count(*) from f),
    'following_users', (select count(*) from public.user_prefs where coalesce(array_length(following,1),0) > 0),
    'weekly_email_on', (select count(*) from public.user_prefs where alerts->>'email' = 'true'),
    'rows', coalesce((select jsonb_agg(r) from (
      select id, email, home, zip, following_n, stocks_n, bills_n, weekly_email, briefing, last_alert, updated_at
      from f order by following_n desc, updated_at desc nulls last
      limit greatest(1, least(p_lim, 200)) offset greatest(0, p_off)
    ) r), '[]'::jsonb)
  );
$$;
revoke all on function public.admin_follows(text, integer, integer, text) from public, anon, authenticated;
grant execute on function public.admin_follows(text, integer, integer, text) to service_role;
