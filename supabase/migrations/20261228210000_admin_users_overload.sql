-- Drop the 4-argument admin_users wrapper. The 5-argument function already
-- defaults p_include_test, and keeping both overloads makes PostgREST reject
-- the call as ambiguous. The currently deployed admin function can still call
-- admin_users with the original four named arguments.
drop function if exists public.admin_users(text, integer, integer, text);

-- Overview account counts use the same test-account rule as People.
create or replace function public.admin_overview()
returns jsonb
language sql
stable
security definer
set search_path to ''
as $$
  select jsonb_build_object(
    'users', (select count(*) from auth.users u where not public.admin_is_test_email(u.email)),
    'users_7d', (select count(*) from auth.users u where u.created_at > now() - interval '7 days' and not public.admin_is_test_email(u.email)),
    'users_30d', (select count(*) from auth.users u where u.created_at > now() - interval '30 days' and not public.admin_is_test_email(u.email)),
    'confirmed', (select count(*) from auth.users u where u.email_confirmed_at is not null and not public.admin_is_test_email(u.email)),
    'active_7d', (select count(*) from auth.users u where u.last_sign_in_at > now() - interval '7 days' and not public.admin_is_test_email(u.email)),
    'signups_by_day', (select coalesce(jsonb_agg(jsonb_build_array(d, n) order by d), '[]'::jsonb) from (
        select to_char(g::date,'YYYY-MM-DD') d, (select count(*) from auth.users u where u.created_at::date = g::date and not public.admin_is_test_email(u.email)) n
        from generate_series(current_date - 29, current_date, interval '1 day') g) x),
    'pro', (select count(*) from public.subscriptions s where public.is_pro(s.user_id)),
    'trialing', (select count(*) from public.subscriptions where status = 'trialing' and trial_ends > now()),
    'paying', (select count(*) from public.subscriptions where status in ('active','past_due') and plan in ('monthly','yearly') and coalesce(period_end, now()) > now()),
    'monthly', (select count(*) from public.subscriptions where status in ('active','past_due') and plan = 'monthly' and coalesce(period_end, now()) > now()),
    'yearly', (select count(*) from public.subscriptions where status in ('active','past_due') and plan = 'yearly' and coalesce(period_end, now()) > now()),
    'past_due', (select count(*) from public.subscriptions where status = 'past_due'),
    'comp', (select count(*) from public.subscriptions where plan = 'comp' and status = 'active' and coalesce(period_end, now()) > now()),
    'canceled_30d', (select count(*) from public.subscriptions where status = 'canceled' and updated_at > now() - interval '30 days'),
    'following_users', (select count(*) from public.user_prefs where coalesce(array_length(following,1),0) > 0),
    'weekly_email_on', (select count(*) from public.user_prefs where alerts->>'email' = 'true'),
    'reports_open', (select count(*) from public.reports where status = 'open'),
    'reports_total', (select count(*) from public.reports),
    'corrections', (select count(*) from public.corrections),
    'marketing_signups', (select count(*) from public.signups),
    'alert_emails_7d', (select count(*) from public.alert_log where last_sent > now() - interval '7 days'),
    'billing_emails_7d', (select count(*) from public.billing_email_log where sent_at > now() - interval '7 days'),
    'billing_emails_on', (select value = to_jsonb('on'::text) from public.app_meta where key = 'billing_emails'),
    'data_updated', (select value from public.app_meta where key = 'updated'),
    'data_asof', (select value from public.app_meta where key = 'asOf')
  );
$$;

revoke all on function public.admin_overview() from public, anon, authenticated;
grant execute on function public.admin_overview() to service_role;
