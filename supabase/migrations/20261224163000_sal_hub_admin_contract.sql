-- SAL Hub shared admin contract (announcements, alerts view, summary RPC)
create table if not exists public.sal_hub_announcements (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  body text not null default '',
  level text not null default 'info',
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.sal_hub_announcements enable row level security;
revoke all on table public.sal_hub_announcements from public, anon, authenticated;
grant select, insert, update, delete on table public.sal_hub_announcements to service_role;

create or replace view public.sal_admin_alerts as
select
  'support:' || s.id::text as id,
  'support'::text as kind,
  'info'::text as severity,
  coalesce(nullif(s.topic, ''), 'Support request') as title,
  left(coalesce(s.message, ''), 300) as detail,
  coalesce(nullif(s.status, ''), 'open') as status,
  '/'::text as path,
  s.created_at
from public.support_requests s
where lower(coalesce(s.status, 'open')) not in ('resolved', 'closed', 'archived', 'spam')
union all
select
  'report:' || r.id::text as id,
  'support'::text as kind,
  'warn'::text as severity,
  'Data report: ' || coalesce(nullif(r.page, ''), 'site') as title,
  left(coalesce(r.message, ''), 300) as detail,
  coalesce(nullif(r.status, ''), 'open') as status,
  '/'::text as path,
  r.created_at
from public.reports r
where lower(coalesce(r.status, 'open')) not in ('resolved', 'closed', 'dismissed', 'spam')
union all
select
  'billing:' || sub.user_id::text as id,
  'billing'::text as kind,
  'warn'::text as severity,
  'Subscription ' || coalesce(sub.status, 'issue') as title,
  'Plan: ' || coalesce(sub.plan, 'unknown') as detail,
  coalesce(sub.status, 'past_due') as status,
  '/'::text as path,
  coalesce(sub.updated_at, sub.created_at, now()) as created_at
from public.subscriptions sub
where lower(coalesce(sub.status, '')) in ('past_due', 'unpaid');

revoke all on public.sal_admin_alerts from public, anon, authenticated;
grant select on public.sal_admin_alerts to service_role;

create or replace function public.sal_admin_summary()
returns jsonb
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_open_support int := 0;
  v_recent_errors int := 0;
  v_active_users_7d int := 0;
  v_paying_customers int := 0;
  v_mrr_cents int := null;
begin
  select
    (select count(*)::int from public.support_requests where lower(coalesce(status, 'open')) not in ('resolved', 'closed', 'archived', 'spam'))
    + (select count(*)::int from public.reports where lower(coalesce(status, 'open')) not in ('resolved', 'closed', 'dismissed', 'spam'))
  into v_open_support;

  select count(*)::int into v_active_users_7d
  from auth.users u
  where u.last_sign_in_at >= now() - interval '7 days'
    and (
      u.email is null
      or (
        u.email not ilike 'sal-qa-%'
        and u.email not ilike 'tib-e2e-%'
        and u.email not ilike '%@mailinator.com'
        and u.email not ilike '%@example.com'
      )
    );

  select count(*)::int into v_paying_customers
  from public.subscriptions
  where lower(coalesce(status, '')) = 'active'
    and lower(coalesce(plan, 'free')) not in ('free', '');

  return jsonb_build_object(
    'open_support', v_open_support,
    'recent_errors', v_recent_errors,
    'active_users_7d', v_active_users_7d,
    'paying_customers', v_paying_customers,
    'mrr_cents', v_mrr_cents,
    'updated_at', to_char(now() at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS"Z"')
  );
end;
$$;

revoke all on function public.sal_admin_summary() from public, anon, authenticated;
grant execute on function public.sal_admin_summary() to service_role;
