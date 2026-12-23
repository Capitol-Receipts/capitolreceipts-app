-- The production database's structure (tables, policies, grants, functions; no data) as of December 23, 2026, up to
-- and including migration 20261211220000. TEST ONLY: loaded into a throwaway local Supabase by scripts/rls_local.sh.
-- Never run it against production.
--
-- It exists because the first migrations and some permission changes were made straight on the live database, so
-- supabase/migrations alone can't rebuild it. Checked against production's catalog when it was made: same tables, policies, grants and functions.
-- 20261110_record_updated_at.sql is not in here because its trigger isn't on production.
--
-- Don't edit it for new work: add a migration, and the test applies it on top. If the live database is ever changed
-- without a migration, this test can't see that change.

-- A fresh Supabase gives anon and authenticated full rights on every new table and function. Turn that off while this
-- file loads, so each object ends up with exactly production's grants. The end of the file turns it back on, as it is
-- on production.
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public REVOKE ALL ON TABLES FROM anon, authenticated, service_role;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public REVOKE ALL ON SEQUENCES FROM anon, authenticated, service_role;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public REVOKE ALL ON FUNCTIONS FROM anon, authenticated, service_role;

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET transaction_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

CREATE SCHEMA private;

ALTER SCHEMA private OWNER TO postgres;

CREATE FUNCTION private.audit_log_is_append_only() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path TO ''
    AS $$
begin
  raise exception 'admin_log is append-only' using errcode = '42501';
end;
$$;

ALTER FUNCTION private.audit_log_is_append_only() OWNER TO postgres;

CREATE FUNCTION private.channel_for(p jsonb) RETURNS text
    LANGUAGE sql IMMUTABLE
    SET search_path TO ''
    AS $$
  select case
    when coalesce(p -> 'click_ids', '{}'::jsonb) ?| array['gclid', 'fbclid', 'ttclid', 'msclkid', 'gbraid', 'wbraid'] then 'paid'
    when lower(coalesce(p ->> 'utm_medium', '')) in ('cpc', 'ppc', 'paid', 'paid_social', 'paidsocial', 'display', 'cpm') then 'paid'
    when lower(coalesce(p ->> 'utm_medium', '')) in ('email', 'newsletter') or lower(coalesce(p ->> 'utm_source', '')) in ('email', 'newsletter', 'resend') then 'email'
    when lower(coalesce(p ->> 'utm_medium', '')) in ('partner', 'affiliate') then 'partner'
    when lower(coalesce(p ->> 'utm_medium', '')) in ('social', 'organic_social') then 'social'
    when lower(coalesce(p ->> 'utm_medium', '')) = 'referral' then 'referral'
    when coalesce(p ->> 'referrer', '') ~* '(google|bing|duckduckgo|yahoo|ecosia|baidu|yandex)\.' then 'organic'
    when coalesce(p ->> 'referrer', '') ~* '(facebook|instagram|tiktok|twitter|x\.com|t\.co|linkedin|reddit|pinterest|youtube|threads)\.' then 'social'
    when coalesce(p ->> 'referrer', '') <> '' and coalesce(p ->> 'referrer', '') !~* 'capitolreceipts\.com' then 'referral'
    else 'direct'
  end;
$$;

ALTER FUNCTION private.channel_for(p jsonb) OWNER TO postgres;

CREATE FUNCTION private.compute_daily_metrics(p_from date, p_to date) RETURNS integer
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare n integer;
begin
  insert into public.app_daily_metrics as m
    (date, paying_customers, new_signups, active_users, trials_started, spend_cents, tickets_open, computed_at)
  select
    d::date,
    (select count(*) from public.subscriptions s where s.status in ('active', 'past_due') and coalesce(s.plan, '') <> 'comp' and s.created_at::date <= d::date),
    (select count(*) from auth.users u where u.created_at::date = d::date),
    (select count(*) from auth.users u where u.last_sign_in_at::date = d::date),
    (select count(*) from public.subscriptions s where s.created_at::date = d::date and s.trial_ends is not null),
    coalesce((select sum(x.spend_cents) from public.marketing_spend_daily x where x.date = d::date), 0),
    (select count(*) from public.support_requests r where r.created_at::date <= d::date and (r.status = 'open' or r.updated_at::date > d::date)),
    now()
  from generate_series(p_from, p_to, interval '1 day') d
  on conflict (date) do update set
    paying_customers = excluded.paying_customers, new_signups = excluded.new_signups,
    active_users = case when excluded.date >= current_date - 1 then excluded.active_users else m.active_users end,
    trials_started = excluded.trials_started, spend_cents = excluded.spend_cents, tickets_open = excluded.tickets_open,
    computed_at = excluded.computed_at;
  get diagnostics n = row_count;
  return n;
end;
$$;

ALTER FUNCTION private.compute_daily_metrics(p_from date, p_to date) OWNER TO postgres;

CREATE FUNCTION public.admin_activation() RETURNS json
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'pg_catalog', 'public'
    AS $$
  with s as (
    select id, created_at from auth.users
    where created_at between now() - interval '90 days' and now() - interval '7 days'
  )
  select json_build_object(
    'label', 'Follows at least one lawmaker',
    'signups', (select count(*) from s),
    'activated', (select count(*) from s where exists (select 1 from user_prefs p where p.user_id = s.id and coalesce(jsonb_array_length(to_jsonb(p.following)), 0) > 0))
  );
$$;

ALTER FUNCTION public.admin_activation() OWNER TO postgres;

CREATE FUNCTION public.admin_db_stats() RETURNS json
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'pg_catalog', 'public'
    AS $$
  select json_build_object(
    'db_bytes', pg_database_size(current_database()),
    'tables', (select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and c.relkind = 'r'),
    'rls_off', (select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity),
    'open_to_anon', (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.prosecdef and has_function_privilege('anon', p.oid, 'execute')),
    'largest', (select coalesce(json_agg(t), '[]'::json) from (select c.relname as name, pg_total_relation_size(c.oid) as bytes from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and c.relkind = 'r' order by pg_total_relation_size(c.oid) desc limit 3) t),
    'users', (select count(*) from auth.users),
    'checked_at', now()
  );
$$;

ALTER FUNCTION public.admin_db_stats() OWNER TO postgres;

COMMENT ON FUNCTION public.admin_db_stats() IS 'Database size and security counts for the Squared Away Labs admin. Service role only.';

CREATE FUNCTION public.admin_import_spend(p_rows jsonb) RETURNS integer
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare n integer;
begin
  insert into public.marketing_spend_daily as m (date, platform, campaign_key, campaign_id, spend_cents, impressions, clicks, conversions, source, imported_at)
  select (r ->> 'date')::date, lower(left(r ->> 'platform', 40)), coalesce(left(r ->> 'campaign', 200), ''),
    (select c.id from public.campaigns c where c.utm_campaign = r ->> 'campaign'),
    round(coalesce((r ->> 'spend')::numeric, 0) * 100)::bigint, coalesce((r ->> 'impressions')::bigint, 0),
    coalesce((r ->> 'clicks')::bigint, 0), coalesce((r ->> 'conversions')::bigint, 0), 'csv', now()
  from jsonb_array_elements(p_rows) r
  where (r ->> 'date') is not null and (r ->> 'platform') is not null
  on conflict (date, platform, campaign_key) do update set
    spend_cents = excluded.spend_cents, impressions = excluded.impressions, clicks = excluded.clicks,
    conversions = excluded.conversions, campaign_id = excluded.campaign_id, source = excluded.source, imported_at = now();
  get diagnostics n = row_count;
  perform private.compute_daily_metrics(
    (select min((r ->> 'date')::date) from jsonb_array_elements(p_rows) r),
    (select max((r ->> 'date')::date) from jsonb_array_elements(p_rows) r));
  return n;
end;
$$;

ALTER FUNCTION public.admin_import_spend(p_rows jsonb) OWNER TO postgres;

CREATE FUNCTION public.admin_marketing(p_days integer DEFAULT 30) RETURNS jsonb
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare v_from date := current_date - greatest(1, least(coalesce(p_days, 30), 730)) + 1;
begin
  return jsonb_build_object(
    'from', v_from,
    'signups', (select count(*) from auth.users where created_at::date >= v_from),
    'attributed_share', (select round(100.0 * count(a.user_id) / nullif(count(*), 0)) from auth.users u left join public.signup_attribution a on a.user_id = u.id where u.created_at::date >= v_from),
    'new_paying', (select count(*) from public.subscriptions where status in ('active', 'past_due') and coalesce(plan, '') <> 'comp' and created_at::date >= v_from),
    'channels', coalesce((select jsonb_agg(jsonb_build_object('channel', c, 'signups', n, 'paid', paid) order by n desc) from (
      select coalesce(a.signup_source, 'unknown') c, count(*) n,
        count(*) filter (where exists (select 1 from public.subscriptions s where s.user_id = u.id and s.status in ('active', 'past_due') and coalesce(s.plan, '') <> 'comp')) paid
      from auth.users u left join public.signup_attribution a on a.user_id = u.id
      where u.created_at::date >= v_from group by 1) x), '[]'::jsonb),
    'campaigns', coalesce((select jsonb_agg(r order by (r ->> 'signups')::int desc) from (
      select jsonb_build_object('campaign', a.utm_campaign, 'source', a.utm_source, 'signups', count(*),
        'paid', count(*) filter (where exists (select 1 from public.subscriptions s where s.user_id = a.user_id and s.status in ('active', 'past_due') and coalesce(s.plan, '') <> 'comp')),
        'spend_cents', coalesce((select sum(x.spend_cents) from public.marketing_spend_daily x where x.campaign_key = a.utm_campaign and x.date >= v_from), 0)) r
      from public.signup_attribution a where a.created_at::date >= v_from and a.utm_campaign is not null group by a.utm_campaign, a.utm_source) y), '[]'::jsonb),
    'daily', coalesce((select jsonb_agg(jsonb_build_object('date', m.date, 'signups', m.new_signups, 'trials', m.trials_started, 'spend_cents', m.spend_cents, 'active', m.active_users) order by m.date)
      from public.app_daily_metrics m where m.date >= v_from), '[]'::jsonb),
    'spend', coalesce((select jsonb_agg(jsonb_build_object('platform', s.platform, 'spend_cents', s.spend, 'impressions', s.imp, 'clicks', s.clk, 'conversions', s.conv) order by s.spend desc)
      from (select platform, sum(spend_cents) spend, sum(impressions) imp, sum(clicks) clk, sum(conversions) conv
            from public.marketing_spend_daily where date >= v_from group by platform) s), '[]'::jsonb),
    'by_campaign', coalesce((select jsonb_agg(jsonb_build_object('campaign', s.campaign_key, 'platform', s.platform, 'spend_cents', s.spend, 'clicks', s.clk, 'conversions', s.conv) order by s.spend desc)
      from (select campaign_key, platform, sum(spend_cents) spend, sum(clicks) clk, sum(conversions) conv
            from public.marketing_spend_daily where date >= v_from group by campaign_key, platform) s), '[]'::jsonb),
    'campaign_list', coalesce((select jsonb_agg(to_jsonb(c) order by c.created_at desc) from public.campaigns c), '[]'::jsonb)
  );
end;
$$;

ALTER FUNCTION public.admin_marketing(p_days integer) OWNER TO postgres;

CREATE FUNCTION public.admin_overview() RETURNS jsonb
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
  select jsonb_build_object(
    'users', (select count(*) from auth.users),
    'users_7d', (select count(*) from auth.users where created_at > now() - interval '7 days'),
    'users_30d', (select count(*) from auth.users where created_at > now() - interval '30 days'),
    'confirmed', (select count(*) from auth.users where email_confirmed_at is not null),
    'active_7d', (select count(*) from auth.users where last_sign_in_at > now() - interval '7 days'),
    'signups_by_day', (select coalesce(jsonb_agg(jsonb_build_array(d, n) order by d), '[]'::jsonb) from (
        select to_char(g::date,'YYYY-MM-DD') d, (select count(*) from auth.users u where u.created_at::date = g::date) n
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

ALTER FUNCTION public.admin_overview() OWNER TO postgres;

CREATE FUNCTION public.admin_users(p_q text DEFAULT ''::text, p_lim integer DEFAULT 50, p_off integer DEFAULT 0, p_only text DEFAULT 'all'::text) RETURNS jsonb
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
  with base as (
    select u.id, u.email, u.created_at, u.last_sign_in_at, u.email_confirmed_at is not null as confirmed,
           s.status, s.plan, s.trial_ends, s.period_end, s.stripe_customer, public.is_pro(u.id) as pro,
           coalesce(array_length(p.following,1),0) as following, p.home, coalesce(p.alerts->>'email' = 'true', false) as weekly_email,
           (select a.last_sent from public.alert_log a where a.user_id = u.id) as last_alert
    from auth.users u
    left join public.subscriptions s on s.user_id = u.id
    left join public.user_prefs p on p.user_id = u.id
    where (p_q = '' or u.email ilike '%' || p_q || '%')),
  f as (select * from base where p_only = 'all' or (p_only = 'pro' and pro) or (p_only = 'trial' and status = 'trialing') or (p_only = 'free' and not pro))
  select jsonb_build_object('total', (select count(*) from f),
    'rows', coalesce((select jsonb_agg(r) from (select * from f order by created_at desc limit greatest(1, least(p_lim, 200)) offset greatest(0, p_off)) r), '[]'::jsonb));
$$;

ALTER FUNCTION public.admin_users(p_q text, p_lim integer, p_off integer, p_only text) OWNER TO postgres;

CREATE FUNCTION public.build_light(kind text) RETURNS jsonb
    LANGUAGE plpgsql STABLE
    SET search_path TO ''
    AS $$
declare result jsonb;
begin
  case kind
    when 'people' then select coalesce(jsonb_agg(light order by ord), '[]') into result from public.people;
    when 'appointees' then select coalesce(jsonb_agg(light order by ord), '[]') into result from public.appointees;
    when 'careers' then select coalesce(jsonb_object_agg(id, light), '{}') into result from public.careers;
    when 'bills' then select coalesce(jsonb_object_agg(key, light), '{}') into result from public.bills;
    when 'pacs' then select coalesce(jsonb_object_agg(id, light), '{}') into result from public.pacs;
    when 'lobby_clients' then select coalesce(jsonb_object_agg(id, light), '{}') into result from public.lobby_clients;
    when 'lobby_firms' then select coalesce(jsonb_object_agg(id, data), '{}') into result from public.lobby_firms;
    when 'committees' then select coalesce(jsonb_object_agg(id, data), '{}') into result from public.committees;
    when 'ethics' then select coalesce(jsonb_agg(data order by ord), '[]') into result from public.ethics_matters;
    else raise exception 'unknown collection %', kind;
  end case;
  return result;
end $$;

ALTER FUNCTION public.build_light(kind text) OWNER TO postgres;

CREATE FUNCTION public.congress_votes_sync() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  if tg_op = 'DELETE' then
    delete from public.vote_rows where cid = old.id;
    delete from public.vote_members where cid = old.id;
    return old;
  end if;
  if tg_op = 'INSERT' or new.data is distinct from old.data then
    perform public.refresh_vote_rows(new.id);
  end if;
  return new;
end $$;

ALTER FUNCTION public.congress_votes_sync() OWNER TO postgres;

CREATE FUNCTION public.cron_daily_metrics() RETURNS void
    LANGUAGE sql SECURITY DEFINER
    SET search_path TO ''
    AS $$
  select private.compute_daily_metrics(current_date - 3, current_date);
$$;

ALTER FUNCTION public.cron_daily_metrics() OWNER TO postgres;

CREATE FUNCTION public.get_light(kind text) RETURNS jsonb
    LANGUAGE sql STABLE
    SET search_path TO ''
    AS $$ select payload from public.light_cache where light_cache.kind = get_light.kind $$;

ALTER FUNCTION public.get_light(kind text) OWNER TO postgres;

CREATE FUNCTION public.get_light_json(kind text) RETURNS json
    LANGUAGE sql STABLE
    SET search_path TO ''
    AS $$ select payload_json from public.light_cache where light_cache.kind = get_light_json.kind $$;

ALTER FUNCTION public.get_light_json(kind text) OWNER TO postgres;

CREATE FUNCTION public.is_pro(uid uuid) RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
  select exists (select 1 from public.subscriptions s where s.user_id = uid and (
    (s.status = 'trialing' and s.trial_ends > now()) or
    (s.status in ('active','past_due') and coalesce(s.period_end, now() + interval '1 day') > now())));
$$;

ALTER FUNCTION public.is_pro(uid uuid) OWNER TO postgres;

CREATE FUNCTION public.light_cache_sync_json() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path TO ''
    AS $$
begin new.payload_json := new.payload::json; return new; end $$;

ALTER FUNCTION public.light_cache_sync_json() OWNER TO postgres;

CREATE FUNCTION public.limit_form_bursts() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare n int;
begin
  execute format('select count(*) from public.%I where created_at > now() - interval ''10 minutes''', tg_table_name) into n;
  if n >= 60 then raise exception 'Too many submissions right now. Please try again in a few minutes.' using errcode = 'P0001'; end if;
  return new;
end $$;

ALTER FUNCTION public.limit_form_bursts() OWNER TO postgres;

CREATE FUNCTION public.member_lite(d jsonb) RETURNS jsonb
    LANGUAGE sql IMMUTABLE
    SET search_path TO ''
    AS $_$
  select (d - array['missedM','employers','revolving','pv','pacCats','recent','ptrFiles','tradeByMonth','raisedHist'])
    || jsonb_build_object(
         'revN', jsonb_array_length(coalesce(d->'revolving','[]'::jsonb)),
         'ptrFiles', jsonb_path_query_array(coalesce(d->'ptrFiles','[]'::jsonb), '$[0 to 2]'))
$_$;

ALTER FUNCTION public.member_lite(d jsonb) OWNER TO postgres;

CREATE FUNCTION public.my_plan() RETURNS jsonb
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
  select jsonb_build_object('pro', public.is_pro((select auth.uid())), 'status', s.status, 'plan', s.plan,
    'trial_ends', s.trial_ends, 'period_end', s.period_end, 'trial_used', s.user_id is not null, 'billing', s.stripe_customer is not null,
    'source', coalesce(s.source, 'stripe'))
  from (select 1) x left join public.subscriptions s on s.user_id = (select auth.uid());
$$;

ALTER FUNCTION public.my_plan() OWNER TO postgres;

CREATE FUNCTION public.record_attribution(p jsonb) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare ids jsonb := '{}'::jsonb; k text;
begin
  if auth.uid() is null or p is null or jsonb_typeof(p) <> 'object' then return; end if;
  foreach k in array array['gclid', 'fbclid', 'ttclid', 'msclkid', 'gbraid', 'wbraid'] loop
    if coalesce(p -> 'click_ids' ->> k, '') <> '' then ids := ids || jsonb_build_object(k, left(p -> 'click_ids' ->> k, 200)); end if;
  end loop;
  insert into public.signup_attribution (user_id, signup_source, utm_source, utm_medium, utm_campaign, utm_content, utm_term, referrer, landing_page, click_ids)
  values (auth.uid(), private.channel_for(p || jsonb_build_object('click_ids', ids)),
    left(nullif(p ->> 'utm_source', ''), 120), left(nullif(p ->> 'utm_medium', ''), 120), left(nullif(p ->> 'utm_campaign', ''), 200),
    left(nullif(p ->> 'utm_content', ''), 200), left(nullif(p ->> 'utm_term', ''), 200), left(nullif(p ->> 'referrer', ''), 500),
    left(nullif(p ->> 'landing_page', ''), 500), case when ids = '{}'::jsonb then null else ids end)
  on conflict (user_id) do nothing;
end;
$$;

ALTER FUNCTION public.record_attribution(p jsonb) OWNER TO postgres;

CREATE FUNCTION public.refresh_light_cache() RETURNS void
    LANGUAGE plpgsql
    SET search_path TO ''
    SET statement_timeout TO '300s'
    AS $$
declare k text;
begin
  foreach k in array array['people','appointees','careers','bills','pacs','lobby_clients','lobby_firms','committees','ethics'] loop
    insert into public.light_cache (kind, payload, updated_at) values (k, public.build_light(k), now())
    on conflict (kind) do update set payload = excluded.payload, updated_at = now();
  end loop;
  perform public.refresh_vote_index();
  perform public.refresh_seo_flags();
  perform public.refresh_trade_feed(false);
end $$;

ALTER FUNCTION public.refresh_light_cache() OWNER TO postgres;

CREATE FUNCTION public.refresh_seo_flags() RETURNS void
    LANGUAGE plpgsql
    SET search_path TO ''
    SET statement_timeout TO '300s'
    AS $$
begin
  -- bills: recent ones, laws, anything with a summary, or any bill Congress held a roll call vote on
  update public.bills b set indexable = x.ok from (
    select b2.key, (b2.congress >= 108 or b2.became_law is not null or length(coalesce(b2.detail->>'9', '')) > 80
      or jsonb_array_length(coalesce(b2.detail->'13', '[]'::jsonb)) > 0
      or exists (select 1 from public.vote_index v where v.bill_key = b2.key)) ok
    from public.bills b2) x
  where x.key = b.key and b.indexable is distinct from x.ok;
  -- appointees: a biography, a Senate confirmation vote, or ethics filings with the agency they serve
  update public.appointees set indexable = x.ok from (select id, (length(coalesce(detail->>'desc', '')) > 40 or length(coalesce(detail->>'wx', '')) > 80
    or jsonb_array_length(coalesce(light->'sv', '[]'::jsonb)) > 0
    or (jsonb_array_length(coalesce(detail->'oge', '[]'::jsonb)) > 0 and coalesce(light->'off'->0->>3, '') <> '')) ok from public.appointees) x
    where x.id = appointees.id and appointees.indexable is distinct from x.ok;
  update public.pacs set indexable = (coalesce((light->>'nr')::int, 0) >= 5 and coalesce(total, 0) >= 10000)
    where indexable is distinct from (coalesce((light->>'nr')::int, 0) >= 5 and coalesce(total, 0) >= 10000);
  update public.lobby_clients set indexable = (coalesce(spend, 0) >= 50000) where indexable is distinct from (coalesce(spend, 0) >= 50000);
  update public.lobby_firms set indexable = (jsonb_array_length(coalesce(data->'cl', '[]'::jsonb)) >= 2)
    where indexable is distinct from (jsonb_array_length(coalesce(data->'cl', '[]'::jsonb)) >= 2);
  update public.companies set indexable = x.ok from (select id, (jsonb_array_length(coalesce(data->'tr', '[]'::jsonb)) > 0 or data->>'lob' is not null
    or coalesce((data->'gov'->>'amt')::numeric, 0) > 0) ok from public.companies) x where x.id = companies.id and companies.indexable is distinct from x.ok;
  update public.outside_groups set indexable = (coalesce(total, 0) >= 25000) where indexable is distinct from (coalesce(total, 0) >= 25000);
  update public.ethics_matters set indexable = x.ok from (select id, (length(coalesce(data->>'body', '')) > 40 or jsonb_array_length(coalesce(data->'who', '[]'::jsonb)) > 0) ok
    from public.ethics_matters) x where x.id = ethics_matters.id and ethics_matters.indexable is distinct from x.ok;
  -- votes: every vote has each member's position; index the modern era plus older votes with a real description
  update public.vote_index set indexable = (congress >= 93 or length(title) >= 25) where indexable is distinct from (congress >= 93 or length(title) >= 25);
end $$;

ALTER FUNCTION public.refresh_seo_flags() OWNER TO postgres;

CREATE FUNCTION public.refresh_trade_feed(backfill boolean DEFAULT false) RETURNS integer
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    SET statement_timeout TO '120s'
    AS $_$
declare n integer;
begin
  insert into public.trade_feed (key, member_id, name, party, state, chamber, district, tdate, kind, ticker, asset, lo, hi, owner, comm, first_seen)
  select md5(x.id || '|' || x.v::text || '|' || row_number() over (partition by x.id, x.v::text order by x.ord)),
         x.id, x.name, x.party, x.state, x.chamber, x.district, x.d,
         x.v->>1, nullif(upper(x.v->>2), ''), x.v->>3,
         case when (x.v->>4) ~ '^\d+(\.\d+)?$' then (x.v->>4)::numeric end,
         case when (x.v->>5) ~ '^\d+(\.\d+)?$' then (x.v->>5)::numeric end,
         x.v->>6, nullif(x.v->>7, ''),
         case when backfill then coalesce(least(x.d, current_date)::timestamptz, now() - interval '1 year') else now() end
  from (
    select m.id, m.name, m.party, m.state, m.chamber, m.district, t.v, t.ord,
           case when (t.v->>0) ~ '^\d{4}-\d{2}-\d{2}$' then (t.v->>0)::date end as d
    from public.members m, jsonb_array_elements(coalesce(m.data->'trades', '[]'::jsonb)) with ordinality t(v, ord)
    where jsonb_typeof(m.data->'trades') = 'array'
  ) x
  on conflict (key) do nothing;
  get diagnostics n = row_count;
  return n;
end $_$;

ALTER FUNCTION public.refresh_trade_feed(backfill boolean) OWNER TO postgres;

CREATE FUNCTION public.refresh_vote_index() RETURNS void
    LANGUAGE plpgsql
    SET search_path TO ''
    SET statement_timeout TO '300s'
    AS $_$
begin
  delete from public.vote_index where key is not null;
  insert into public.vote_index (key, congress, chamber, roll, voted_on, title, bill_key)
  select cv.congress || '-' || cv.chamber || '-' || (r->>0)::int, cv.congress, cv.chamber, (r->>0)::int, r->>1,
         left(coalesce(nullif(r->>7, ''), nullif(r->>3, ''), 'Roll call vote'), 300),
         case when (r->>2) ~ '^(HR|S|HJRES|SJRES)\d+$'
              then cv.congress || '-' || lower(substring(r->>2 from '^([A-Z]+)')) || '-' || (substring(r->>2 from '(\d+)$'))::int end
  from public.congress_votes cv, jsonb_array_elements(cv.data->'rc') r
  where jsonb_typeof(r) = 'array' and (r->>0) ~ '^\d+$'
  on conflict (key) do nothing;
end $_$;

ALTER FUNCTION public.refresh_vote_index() OWNER TO postgres;

CREATE FUNCTION public.refresh_vote_rows(p_cid text) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $_$
begin
  delete from public.vote_rows where cid = p_cid;
  insert into public.vote_rows (cid, i, roll, rc, v)
  select c.id, (e.o - 1)::int,
         case when (e.x->>0) ~ '^\d+$' then (e.x->>0)::int end,
         e.x,
         coalesce((select string_agg(coalesce(nullif(substr(s.v, e.o::int, 1), ''), ' '), '' order by s.o)
                   from jsonb_array_elements_text(c.data->'v') with ordinality s(v, o)), '')
  from public.congress_votes c, jsonb_array_elements(c.data->'rc') with ordinality e(x, o)
  where c.id = p_cid;
  insert into public.vote_members (cid, m)
  select id, coalesce(data->'m', '[]'::jsonb) from public.congress_votes where id = p_cid
  on conflict (cid) do update set m = excluded.m;
end $_$;

ALTER FUNCTION public.refresh_vote_rows(p_cid text) OWNER TO postgres;

CREATE FUNCTION public.start_trial() RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'Sign in first'; end if;
  insert into public.subscriptions (user_id, status, plan, trial_ends)
  values (uid, 'trialing', 'trial', now() + interval '7 days')
  on conflict (user_id) do nothing;
  return public.my_plan();
end $$;

ALTER FUNCTION public.start_trial() OWNER TO postgres;

CREATE FUNCTION public.vote_slice(cid text, roll integer) RETURNS jsonb
    LANGUAGE plpgsql STABLE
    SET search_path TO ''
    AS $$
declare k int; vtxt text;
begin
  if not exists (select 1 from public.vote_members vm where vm.cid = vote_slice.cid) then
    return public.vote_slice_full(vote_slice.cid, vote_slice.roll);
  end if;
  select vr.i, vr.v into k, vtxt from public.vote_rows vr
   where vr.cid = vote_slice.cid and vr.roll = vote_slice.roll order by vr.i limit 1;
  if k is null then return null; end if;
  return jsonb_build_object(
    'rc', jsonb_build_array(
      (select vr.rc from public.vote_rows vr where vr.cid = vote_slice.cid and vr.i = k - 1),
      (select vr.rc from public.vote_rows vr where vr.cid = vote_slice.cid and vr.i = k),
      (select vr.rc from public.vote_rows vr where vr.cid = vote_slice.cid and vr.i = k + 1)),
    'm', (select vm.m from public.vote_members vm where vm.cid = vote_slice.cid),
    'v', coalesce((select jsonb_agg(case when substr(vtxt, g, 1) = ' ' then '' else substr(vtxt, g, 1) end order by g)
                   from generate_series(1, length(vtxt)) g), '[]'::jsonb));
end $$;

ALTER FUNCTION public.vote_slice(cid text, roll integer) OWNER TO postgres;

CREATE FUNCTION public.vote_slice_full(cid text, roll integer) RETURNS jsonb
    LANGUAGE sql STABLE
    SET search_path TO ''
    AS $_$
  with r as (select data from public.congress_votes where id = cid),
  ix as (
    select (e.o - 1)::int as i
    from r, jsonb_array_elements(r.data->'rc') with ordinality e(x, o)
    where (e.x->>0) ~ '^\d+$' and (e.x->>0)::int = roll
    limit 1
  )
  select jsonb_build_object(
    'rc', jsonb_build_array(
      case when ix.i > 0 then r.data->'rc'->(ix.i - 1) end,
      r.data->'rc'->ix.i,
      r.data->'rc'->(ix.i + 1)),
    'm', r.data->'m',
    'v', coalesce((select jsonb_agg(substr(s.v, ix.i + 1, 1) order by s.o)
                   from jsonb_array_elements_text(r.data->'v') with ordinality s(v, o)), '[]'::jsonb))
  from r, ix;
$_$;

ALTER FUNCTION public.vote_slice_full(cid text, roll integer) OWNER TO postgres;

SET default_tablespace = '';

SET default_table_access_method = heap;

CREATE TABLE public.admin_log (
    id bigint NOT NULL,
    at timestamp with time zone DEFAULT now() NOT NULL,
    admin text NOT NULL,
    action text NOT NULL,
    detail jsonb,
    admin_id uuid,
    before jsonb,
    after jsonb,
    reason text
);

ALTER TABLE public.admin_log OWNER TO postgres;

ALTER TABLE public.admin_log ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.admin_log_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);

CREATE TABLE public.admins (
    email text NOT NULL,
    added_at timestamp with time zone DEFAULT now() NOT NULL,
    role text DEFAULT 'owner'::text NOT NULL,
    CONSTRAINT admins_role_check CHECK ((role = ANY (ARRAY['owner'::text, 'admin'::text, 'support'::text, 'marketing'::text, 'readonly'::text])))
);

ALTER TABLE public.admins OWNER TO postgres;

CREATE TABLE public.alert_log (
    user_id uuid NOT NULL,
    last_sent timestamp with time zone,
    state jsonb DEFAULT '{}'::jsonb NOT NULL
);

ALTER TABLE public.alert_log OWNER TO postgres;

COMMENT ON TABLE public.alert_log IS 'When each user last got an alert email and which trades it covered. Server only: no client policies.';

CREATE TABLE public.app_daily_metrics (
    date date NOT NULL,
    app text DEFAULT 'capitolreceipts'::text NOT NULL,
    mrr_cents bigint DEFAULT 0 NOT NULL,
    new_mrr_cents bigint DEFAULT 0 NOT NULL,
    churned_mrr_cents bigint DEFAULT 0 NOT NULL,
    paying_customers integer DEFAULT 0 NOT NULL,
    new_signups integer DEFAULT 0 NOT NULL,
    active_users integer DEFAULT 0 NOT NULL,
    trials_started integer DEFAULT 0 NOT NULL,
    spend_cents bigint DEFAULT 0 NOT NULL,
    tickets_open integer DEFAULT 0 NOT NULL,
    refunds_cents bigint DEFAULT 0 NOT NULL,
    computed_at timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE public.app_daily_metrics OWNER TO postgres;

CREATE TABLE public.app_meta (
    key text NOT NULL,
    value jsonb NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE public.app_meta OWNER TO postgres;

COMMENT ON TABLE public.app_meta IS 'Small app-wide data sets (as-of dates, party totals, leaders, etc.)';

CREATE TABLE public.apple_tokens (
    user_id uuid NOT NULL,
    refresh_token text NOT NULL,
    client_id text NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE public.apple_tokens OWNER TO postgres;

COMMENT ON TABLE public.apple_tokens IS 'Sign in with Apple refresh tokens, for revoking on account deletion. Server only: no client policies.';

CREATE TABLE public.appointees (
    id text NOT NULL,
    name text NOT NULL,
    ord integer,
    light jsonb NOT NULL,
    detail jsonb DEFAULT '{}'::jsonb NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    indexable boolean DEFAULT true NOT NULL
);

ALTER TABLE public.appointees OWNER TO postgres;

CREATE TABLE public.billing_email_log (
    event_id text NOT NULL,
    kind text NOT NULL,
    user_id uuid,
    sent_at timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE public.billing_email_log OWNER TO postgres;

CREATE TABLE public.bills (
    key text NOT NULL,
    congress integer NOT NULL,
    bill_type text NOT NULL,
    number integer NOT NULL,
    title text,
    became_law date,
    light jsonb NOT NULL,
    detail jsonb DEFAULT '{}'::jsonb NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    indexable boolean DEFAULT true NOT NULL
);

ALTER TABLE public.bills OWNER TO postgres;

CREATE TABLE public.campaigns (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    name text NOT NULL,
    channel text DEFAULT 'paid'::text NOT NULL,
    platform text,
    objective text,
    budget_cents bigint,
    daily_budget_cents bigint,
    target_cac_cents bigint,
    utm_campaign text,
    start_date date,
    end_date date,
    owner text,
    status text DEFAULT 'active'::text NOT NULL,
    creative_url text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT campaigns_status_check CHECK ((status = ANY (ARRAY['draft'::text, 'active'::text, 'paused'::text, 'ended'::text])))
);

ALTER TABLE public.campaigns OWNER TO postgres;

CREATE TABLE public.careers (
    id text NOT NULL,
    name text NOT NULL,
    light jsonb NOT NULL,
    detail jsonb DEFAULT '{}'::jsonb NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE public.careers OWNER TO postgres;

CREATE TABLE public.caucuses (
    id text NOT NULL,
    name text NOT NULL,
    data jsonb NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE public.caucuses OWNER TO postgres;

CREATE TABLE public.committees (
    id text NOT NULL,
    name text NOT NULL,
    data jsonb NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE public.committees OWNER TO postgres;

CREATE TABLE public.companies (
    id text NOT NULL,
    name text NOT NULL,
    score numeric,
    tickers text[],
    data jsonb NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    indexable boolean DEFAULT true NOT NULL
);

ALTER TABLE public.companies OWNER TO postgres;

CREATE TABLE public.congress_votes (
    id text NOT NULL,
    congress integer NOT NULL,
    chamber text NOT NULL,
    data jsonb NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE public.congress_votes OWNER TO postgres;

CREATE TABLE public.corrections (
    id bigint NOT NULL,
    fixed_on date DEFAULT CURRENT_DATE NOT NULL,
    page text,
    what text NOT NULL,
    before text,
    after text,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE public.corrections OWNER TO postgres;

ALTER TABLE public.corrections ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.corrections_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);

CREATE TABLE public.ethics_matters (
    id text NOT NULL,
    title text NOT NULL,
    ord integer,
    data jsonb NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    indexable boolean DEFAULT true NOT NULL
);

ALTER TABLE public.ethics_matters OWNER TO postgres;

CREATE TABLE public.judges (
    id text NOT NULL,
    name text NOT NULL,
    court text,
    pres text,
    party text,
    conf text,
    active boolean,
    senior boolean,
    data jsonb NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE public.judges OWNER TO postgres;

CREATE TABLE public.light_cache (
    kind text NOT NULL,
    payload jsonb NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    payload_json json
);

ALTER TABLE public.light_cache OWNER TO postgres;

CREATE TABLE public.lobby_clients (
    id text NOT NULL,
    name text NOT NULL,
    spend bigint,
    light jsonb NOT NULL,
    detail jsonb DEFAULT '{}'::jsonb NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    indexable boolean DEFAULT true NOT NULL
);

ALTER TABLE public.lobby_clients OWNER TO postgres;

CREATE TABLE public.lobby_firms (
    id text NOT NULL,
    name text NOT NULL,
    income bigint,
    data jsonb NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    indexable boolean DEFAULT true NOT NULL
);

ALTER TABLE public.lobby_firms OWNER TO postgres;

CREATE TABLE public.marketing_spend_daily (
    date date NOT NULL,
    platform text NOT NULL,
    campaign_key text DEFAULT ''::text NOT NULL,
    campaign_id uuid,
    spend_cents bigint DEFAULT 0 NOT NULL,
    impressions bigint DEFAULT 0 NOT NULL,
    clicks bigint DEFAULT 0 NOT NULL,
    conversions bigint DEFAULT 0 NOT NULL,
    currency text DEFAULT 'USD'::text NOT NULL,
    source text DEFAULT 'csv'::text NOT NULL,
    imported_at timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE public.marketing_spend_daily OWNER TO postgres;

CREATE TABLE public.member_extras (
    id text NOT NULL,
    data jsonb NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE public.member_extras OWNER TO postgres;

CREATE TABLE public.members (
    id text NOT NULL,
    name text NOT NULL,
    party text NOT NULL,
    state text NOT NULL,
    chamber text NOT NULL,
    district integer,
    data jsonb NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    ord integer,
    lite jsonb GENERATED ALWAYS AS (public.member_lite(data)) STORED
);

ALTER TABLE public.members OWNER TO postgres;

CREATE TABLE public.nominations (
    id text NOT NULL,
    name text NOT NULL,
    "position" text,
    confirmed_on date,
    ord integer,
    data jsonb NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE public.nominations OWNER TO postgres;

CREATE TABLE public.outside_groups (
    id text NOT NULL,
    name text NOT NULL,
    total numeric,
    data jsonb NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    indexable boolean DEFAULT true NOT NULL
);

ALTER TABLE public.outside_groups OWNER TO postgres;

CREATE TABLE public.pacs (
    id text NOT NULL,
    name text NOT NULL,
    category text,
    total bigint,
    cycle_total bigint,
    light jsonb NOT NULL,
    detail jsonb DEFAULT '{}'::jsonb NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    indexable boolean DEFAULT true NOT NULL
);

ALTER TABLE public.pacs OWNER TO postgres;

CREATE TABLE public.people (
    id text NOT NULL,
    name text NOT NULL,
    party text,
    first_year integer,
    last_year integer,
    ord integer,
    light jsonb NOT NULL,
    detail jsonb DEFAULT '{}'::jsonb NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE public.people OWNER TO postgres;

CREATE TABLE public.photos (
    id text NOT NULL,
    img text NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    ord integer
);

ALTER TABLE public.photos OWNER TO postgres;

CREATE TABLE public.portfolio_goals (
    metric text NOT NULL,
    target numeric NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT portfolio_goals_metric_check CHECK ((metric = ANY (ARRAY['users'::text, 'new_users'::text, 'active30'::text, 'mrr'::text, 'revenue30'::text]))),
    CONSTRAINT portfolio_goals_target_check CHECK ((target >= (0)::numeric))
);

ALTER TABLE public.portfolio_goals OWNER TO postgres;

COMMENT ON TABLE public.portfolio_goals IS 'Goal targets set from the Squared Away Labs dashboard. Server only: no client policies.';

CREATE TABLE public.push_devices (
    token text NOT NULL,
    user_id uuid NOT NULL,
    platform text DEFAULT 'ios'::text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE public.push_devices OWNER TO postgres;

COMMENT ON TABLE public.push_devices IS 'iPhone app push tokens (APNs). Each user manages their own; send-alerts reads them with the service role.';

CREATE TABLE public.races (
    id text NOT NULL,
    office text NOT NULL,
    state text NOT NULL,
    district integer,
    data jsonb NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE public.races OWNER TO postgres;

CREATE TABLE public.reports (
    id bigint NOT NULL,
    page text,
    message text NOT NULL,
    email text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    status text DEFAULT 'open'::text NOT NULL,
    resolved_at timestamp with time zone,
    note text,
    CONSTRAINT reports_email_check CHECK (((email IS NULL) OR ((char_length(email) <= 254) AND (email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'::text)))),
    CONSTRAINT reports_message_check CHECK (((char_length(message) >= 5) AND (char_length(message) <= 3000))),
    CONSTRAINT reports_page_check CHECK ((char_length(page) <= 200))
);

ALTER TABLE public.reports OWNER TO postgres;

ALTER TABLE public.reports ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.reports_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);

CREATE TABLE public.roadmap_items (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    title text NOT NULL,
    detail text,
    lane text DEFAULT 'next'::text NOT NULL,
    priority text DEFAULT 'normal'::text NOT NULL,
    area text,
    sort integer DEFAULT 0 NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    done_at timestamp with time zone,
    check_key text,
    check_ok boolean,
    checked_at timestamp with time zone,
    CONSTRAINT roadmap_done_agrees_with_lane CHECK (((lane = 'done'::text) = (done_at IS NOT NULL))),
    CONSTRAINT roadmap_items_lane_check CHECK ((lane = ANY (ARRAY['now'::text, 'next'::text, 'later'::text, 'done'::text, 'declined'::text]))),
    CONSTRAINT roadmap_items_priority_check CHECK ((priority = ANY (ARRAY['critical'::text, 'high'::text, 'normal'::text, 'low'::text]))),
    CONSTRAINT roadmap_items_title_check CHECK (((char_length(title) >= 1) AND (char_length(title) <= 200)))
);

ALTER TABLE public.roadmap_items OWNER TO postgres;

COMMENT ON TABLE public.roadmap_items IS 'Product roadmap, edited from the Squared Away Labs dashboard. Server only: no client policies.';

CREATE TABLE public.roll_calls (
    id text NOT NULL,
    chamber text NOT NULL,
    voted_on date,
    bill text,
    question text,
    result text,
    yeas integer,
    nays integer,
    data jsonb NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    ord integer
);

ALTER TABLE public.roll_calls OWNER TO postgres;

CREATE TABLE public.service_status (
    service text NOT NULL,
    label text NOT NULL,
    ok boolean NOT NULL,
    fails integer DEFAULT 0 NOT NULL,
    alerted boolean DEFAULT false NOT NULL,
    last_ms integer,
    last_error text,
    checked_at timestamp with time zone DEFAULT now() NOT NULL,
    changed_at timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE public.service_status OWNER TO postgres;

CREATE TABLE public.signup_attribution (
    user_id uuid NOT NULL,
    signup_source text NOT NULL,
    utm_source text,
    utm_medium text,
    utm_campaign text,
    utm_content text,
    utm_term text,
    referrer text,
    landing_page text,
    click_ids jsonb,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE public.signup_attribution OWNER TO postgres;

CREATE TABLE public.signups (
    id bigint NOT NULL,
    kind text NOT NULL,
    email text NOT NULL,
    name text,
    org text,
    team_size text,
    note text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT signups_email_check CHECK ((((char_length(email) >= 5) AND (char_length(email) <= 254)) AND (email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'::text))),
    CONSTRAINT signups_kind_check CHECK ((kind = ANY (ARRAY['list'::text, 'newsroom'::text]))),
    CONSTRAINT signups_name_check CHECK ((char_length(name) <= 120)),
    CONSTRAINT signups_note_check CHECK ((char_length(note) <= 2000)),
    CONSTRAINT signups_org_check CHECK ((char_length(org) <= 160)),
    CONSTRAINT signups_team_size_check CHECK ((char_length(team_size) <= 20))
);

ALTER TABLE public.signups OWNER TO postgres;

ALTER TABLE public.signups ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.signups_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);

CREATE TABLE public.subscriptions (
    user_id uuid NOT NULL,
    status text NOT NULL,
    plan text,
    trial_ends timestamp with time zone,
    period_end timestamp with time zone,
    stripe_customer text,
    stripe_sub text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    source text DEFAULT 'stripe'::text NOT NULL,
    store_ref text,
    store_event_at timestamp with time zone,
    CONSTRAINT subscriptions_status_check CHECK ((status = ANY (ARRAY['trialing'::text, 'active'::text, 'past_due'::text, 'canceled'::text])))
);

ALTER TABLE public.subscriptions OWNER TO postgres;

COMMENT ON COLUMN public.subscriptions.source IS 'stripe (web) or app_store (iPhone in-app purchase, via RevenueCat webhook)';

COMMENT ON COLUMN public.subscriptions.store_event_at IS 'Time of the newest App Store (RevenueCat) event applied; older events are ignored.';

CREATE TABLE public.support_requests (
    id bigint NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    email text NOT NULL,
    name text,
    topic text DEFAULT 'other'::text NOT NULL,
    message text NOT NULL,
    page text,
    platform text,
    user_id uuid,
    plan text,
    ip_hash text,
    status text DEFAULT 'open'::text NOT NULL,
    replies jsonb DEFAULT '[]'::jsonb NOT NULL,
    note text,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT support_requests_email_check CHECK (((char_length(email) >= 3) AND (char_length(email) <= 254))),
    CONSTRAINT support_requests_message_check CHECK (((char_length(message) >= 5) AND (char_length(message) <= 5000))),
    CONSTRAINT support_requests_name_check CHECK ((char_length(name) <= 120)),
    CONSTRAINT support_requests_page_check CHECK ((char_length(page) <= 300)),
    CONSTRAINT support_requests_plan_check CHECK ((char_length(plan) <= 60)),
    CONSTRAINT support_requests_platform_check CHECK ((char_length(platform) <= 40)),
    CONSTRAINT support_requests_status_check CHECK ((status = ANY (ARRAY['open'::text, 'answered'::text, 'closed'::text]))),
    CONSTRAINT support_requests_topic_check CHECK ((topic = ANY (ARRAY['account'::text, 'billing'::text, 'alerts'::text, 'data'::text, 'app'::text, 'privacy'::text, 'other'::text])))
);

ALTER TABLE public.support_requests OWNER TO postgres;

ALTER TABLE public.support_requests ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.support_requests_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);

CREATE TABLE public.trade_feed (
    key text NOT NULL,
    member_id text NOT NULL,
    name text,
    party text,
    state text,
    chamber text,
    district integer,
    tdate date,
    kind text,
    ticker text,
    asset text,
    lo numeric,
    hi numeric,
    owner text,
    comm text,
    first_seen timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE public.trade_feed OWNER TO postgres;

CREATE TABLE public.user_prefs (
    user_id uuid NOT NULL,
    zip text,
    home text,
    dist integer[],
    following text[] DEFAULT '{}'::text[] NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    alerts jsonb DEFAULT '{"email": false, "money": true, "votes": true, "trades": true}'::jsonb NOT NULL,
    last_seen timestamp with time zone,
    stocks text[] DEFAULT '{}'::text[] NOT NULL,
    bills text[] DEFAULT '{}'::text[] NOT NULL,
    CONSTRAINT user_prefs_following_check CHECK ((cardinality(following) <= 500)),
    CONSTRAINT user_prefs_home_check CHECK (((home IS NULL) OR (char_length(home) <= 4))),
    CONSTRAINT user_prefs_zip_check CHECK (((zip IS NULL) OR (zip ~ '^\d{5}$'::text)))
);

ALTER TABLE public.user_prefs OWNER TO postgres;

CREATE TABLE public.vote_index (
    key text NOT NULL,
    congress smallint NOT NULL,
    chamber text NOT NULL,
    roll integer NOT NULL,
    voted_on text,
    title text,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    indexable boolean DEFAULT true NOT NULL,
    bill_key text
);

ALTER TABLE public.vote_index OWNER TO postgres;

COMMENT ON TABLE public.vote_index IS 'Every roll call vote (from congress_votes), for search pages and sitemaps. Rebuilt by refresh_light_cache().';

CREATE TABLE public.vote_members (
    cid text NOT NULL,
    m jsonb NOT NULL
);

ALTER TABLE public.vote_members OWNER TO postgres;

CREATE TABLE public.vote_rows (
    cid text NOT NULL,
    i integer NOT NULL,
    roll integer,
    rc jsonb NOT NULL,
    v text NOT NULL
);

ALTER TABLE public.vote_rows OWNER TO postgres;

CREATE TABLE public.zip_districts (
    zip text NOT NULL,
    state text NOT NULL,
    districts integer[] NOT NULL
);

ALTER TABLE public.zip_districts OWNER TO postgres;

ALTER TABLE ONLY public.admin_log
    ADD CONSTRAINT admin_log_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.admins
    ADD CONSTRAINT admins_pkey PRIMARY KEY (email);

ALTER TABLE ONLY public.alert_log
    ADD CONSTRAINT alert_log_pkey PRIMARY KEY (user_id);

ALTER TABLE ONLY public.app_daily_metrics
    ADD CONSTRAINT app_daily_metrics_pkey PRIMARY KEY (date);

ALTER TABLE ONLY public.app_meta
    ADD CONSTRAINT app_meta_pkey PRIMARY KEY (key);

ALTER TABLE ONLY public.apple_tokens
    ADD CONSTRAINT apple_tokens_pkey PRIMARY KEY (user_id);

ALTER TABLE ONLY public.appointees
    ADD CONSTRAINT appointees_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.billing_email_log
    ADD CONSTRAINT billing_email_log_pkey PRIMARY KEY (event_id);

ALTER TABLE ONLY public.bills
    ADD CONSTRAINT bills_pkey PRIMARY KEY (key);

ALTER TABLE ONLY public.campaigns
    ADD CONSTRAINT campaigns_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.campaigns
    ADD CONSTRAINT campaigns_utm_campaign_key UNIQUE (utm_campaign);

ALTER TABLE ONLY public.careers
    ADD CONSTRAINT careers_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.caucuses
    ADD CONSTRAINT caucuses_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.committees
    ADD CONSTRAINT committees_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.companies
    ADD CONSTRAINT companies_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.congress_votes
    ADD CONSTRAINT congress_votes_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.corrections
    ADD CONSTRAINT corrections_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.ethics_matters
    ADD CONSTRAINT ethics_matters_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.judges
    ADD CONSTRAINT judges_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.light_cache
    ADD CONSTRAINT light_cache_pkey PRIMARY KEY (kind);

ALTER TABLE ONLY public.lobby_clients
    ADD CONSTRAINT lobby_clients_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.lobby_firms
    ADD CONSTRAINT lobby_firms_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.marketing_spend_daily
    ADD CONSTRAINT marketing_spend_daily_pkey PRIMARY KEY (date, platform, campaign_key);

ALTER TABLE ONLY public.member_extras
    ADD CONSTRAINT member_extras_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.members
    ADD CONSTRAINT members_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.nominations
    ADD CONSTRAINT nominations_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.outside_groups
    ADD CONSTRAINT outside_groups_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.pacs
    ADD CONSTRAINT pacs_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.people
    ADD CONSTRAINT people_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.photos
    ADD CONSTRAINT photos_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.portfolio_goals
    ADD CONSTRAINT portfolio_goals_pkey PRIMARY KEY (metric);

ALTER TABLE ONLY public.push_devices
    ADD CONSTRAINT push_devices_pkey PRIMARY KEY (token);

ALTER TABLE ONLY public.races
    ADD CONSTRAINT races_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.reports
    ADD CONSTRAINT reports_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.roadmap_items
    ADD CONSTRAINT roadmap_items_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.roll_calls
    ADD CONSTRAINT roll_calls_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.service_status
    ADD CONSTRAINT service_status_pkey PRIMARY KEY (service);

ALTER TABLE ONLY public.signup_attribution
    ADD CONSTRAINT signup_attribution_pkey PRIMARY KEY (user_id);

ALTER TABLE ONLY public.signups
    ADD CONSTRAINT signups_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.subscriptions
    ADD CONSTRAINT subscriptions_pkey PRIMARY KEY (user_id);

ALTER TABLE ONLY public.support_requests
    ADD CONSTRAINT support_requests_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.trade_feed
    ADD CONSTRAINT trade_feed_pkey PRIMARY KEY (key);

ALTER TABLE ONLY public.user_prefs
    ADD CONSTRAINT user_prefs_pkey PRIMARY KEY (user_id);

ALTER TABLE ONLY public.vote_index
    ADD CONSTRAINT vote_index_pkey PRIMARY KEY (key);

ALTER TABLE ONLY public.vote_members
    ADD CONSTRAINT vote_members_pkey PRIMARY KEY (cid);

ALTER TABLE ONLY public.vote_rows
    ADD CONSTRAINT vote_rows_pkey PRIMARY KEY (cid, i);

ALTER TABLE ONLY public.zip_districts
    ADD CONSTRAINT zip_districts_pkey PRIMARY KEY (zip);

CREATE INDEX appointees_agency_idx ON public.appointees USING btree (((((light -> 'off'::text) -> 0) ->> 3)), ord DESC);

CREATE INDEX appointees_indexable_id_idx ON public.appointees USING btree (id) WHERE (indexable IS TRUE);

CREATE INDEX appointees_updated_at_idx ON public.appointees USING btree (updated_at DESC NULLS LAST);

CREATE INDEX bills_became_law_idx ON public.bills USING btree (became_law) WHERE (became_law IS NOT NULL);

CREATE INDEX bills_congress_idx ON public.bills USING btree (congress);

CREATE INDEX bills_indexable_key_idx ON public.bills USING btree (key) WHERE (indexable IS TRUE);

CREATE INDEX bills_list_order ON public.bills USING btree (congress DESC, bill_type, number DESC);

CREATE INDEX bills_sponsor_congress ON public.bills USING btree (((light ->> 2)), congress);

CREATE INDEX bills_topic_congress ON public.bills USING btree (((light ->> 7)), congress);

CREATE INDEX bills_updated_at_idx ON public.bills USING btree (updated_at DESC NULLS LAST);

CREATE INDEX companies_indexable_id_idx ON public.companies USING btree (id) WHERE (indexable IS TRUE);

CREATE INDEX companies_lob_idx ON public.companies USING btree (((data ->> 'lob'::text)));

CREATE INDEX companies_pac_idx ON public.companies USING btree (((data ->> 'pac'::text)));

CREATE INDEX companies_score_idx ON public.companies USING btree (score DESC);

CREATE INDEX ethics_matters_indexable_id_idx ON public.ethics_matters USING btree (id) WHERE (indexable IS TRUE);

CREATE INDEX judges_court_idx ON public.judges USING btree (court);

CREATE INDEX judges_updated_at_idx ON public.judges USING btree (updated_at DESC NULLS LAST);

CREATE INDEX lobby_clients_indexable_id_idx ON public.lobby_clients USING btree (id) WHERE (indexable IS TRUE);

CREATE INDEX lobby_clients_updated_at_idx ON public.lobby_clients USING btree (updated_at DESC NULLS LAST);

CREATE INDEX lobby_firms_indexable_id_idx ON public.lobby_firms USING btree (id) WHERE (indexable IS TRUE);

CREATE INDEX members_state_idx ON public.members USING btree (state);

CREATE INDEX outside_groups_indexable_id_idx ON public.outside_groups USING btree (id) WHERE (indexable IS TRUE);

CREATE INDEX pacs_indexable_id_idx ON public.pacs USING btree (id) WHERE (indexable IS TRUE);

CREATE INDEX pacs_name_idx ON public.pacs USING btree (name);

CREATE INDEX pacs_updated_at_idx ON public.pacs USING btree (updated_at DESC NULLS LAST);

CREATE INDEX people_updated_at_idx ON public.people USING btree (updated_at DESC NULLS LAST);

CREATE INDEX push_devices_user_idx ON public.push_devices USING btree (user_id);

CREATE INDEX roll_calls_voted_on_idx ON public.roll_calls USING btree (voted_on DESC);

CREATE INDEX subscriptions_stripe_customer_idx ON public.subscriptions USING btree (stripe_customer);

CREATE INDEX support_requests_email_idx ON public.support_requests USING btree (lower(email), created_at DESC);

CREATE INDEX support_requests_rate_idx ON public.support_requests USING btree (ip_hash, created_at DESC);

CREATE INDEX support_requests_status_idx ON public.support_requests USING btree (status, created_at DESC);

CREATE INDEX support_requests_user_idx ON public.support_requests USING btree (user_id);

CREATE INDEX trade_feed_seen_idx ON public.trade_feed USING btree (first_seen DESC);

CREATE INDEX trade_feed_ticker_idx ON public.trade_feed USING btree (ticker);

CREATE INDEX vote_index_bill ON public.vote_index USING btree (bill_key) WHERE (bill_key IS NOT NULL);

CREATE INDEX vote_index_indexable_key_idx ON public.vote_index USING btree (key) WHERE (indexable IS TRUE);

CREATE INDEX vote_index_newest ON public.vote_index USING btree (congress DESC, chamber, roll DESC);

CREATE INDEX vote_index_updated_at_idx ON public.vote_index USING btree (updated_at DESC NULLS LAST);

CREATE INDEX vote_rows_cid_roll ON public.vote_rows USING btree (cid, roll);

CREATE INDEX zip_districts_state_zip_idx ON public.zip_districts USING btree (state, zip);

CREATE TRIGGER admin_log_append_only BEFORE DELETE OR UPDATE ON public.admin_log FOR EACH ROW EXECUTE FUNCTION private.audit_log_is_append_only();

CREATE TRIGGER admin_log_no_truncate BEFORE TRUNCATE ON public.admin_log FOR EACH STATEMENT EXECUTE FUNCTION private.audit_log_is_append_only();

CREATE TRIGGER congress_votes_sync AFTER INSERT OR DELETE OR UPDATE ON public.congress_votes FOR EACH ROW EXECUTE FUNCTION public.congress_votes_sync();

CREATE TRIGGER light_cache_sync_json BEFORE INSERT OR UPDATE OF payload ON public.light_cache FOR EACH ROW EXECUTE FUNCTION public.light_cache_sync_json();

CREATE TRIGGER limit_form_bursts BEFORE INSERT ON public.reports FOR EACH ROW EXECUTE FUNCTION public.limit_form_bursts();

CREATE TRIGGER limit_form_bursts BEFORE INSERT ON public.signups FOR EACH ROW EXECUTE FUNCTION public.limit_form_bursts();

ALTER TABLE ONLY public.alert_log
    ADD CONSTRAINT alert_log_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.apple_tokens
    ADD CONSTRAINT apple_tokens_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.marketing_spend_daily
    ADD CONSTRAINT marketing_spend_daily_campaign_id_fkey FOREIGN KEY (campaign_id) REFERENCES public.campaigns(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.push_devices
    ADD CONSTRAINT push_devices_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.signup_attribution
    ADD CONSTRAINT signup_attribution_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.subscriptions
    ADD CONSTRAINT subscriptions_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.support_requests
    ADD CONSTRAINT support_requests_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.user_prefs
    ADD CONSTRAINT user_prefs_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;

CREATE POLICY "Add own devices" ON public.push_devices FOR INSERT TO authenticated WITH CHECK ((( SELECT auth.uid() AS uid) = user_id));

CREATE POLICY "Anyone can report a mistake" ON public.reports FOR INSERT TO authenticated, anon WITH CHECK (true);

CREATE POLICY "Anyone can sign up" ON public.signups FOR INSERT TO authenticated, anon WITH CHECK (true);

CREATE POLICY "Delete own prefs" ON public.user_prefs FOR DELETE TO authenticated USING ((( SELECT auth.uid() AS uid) = user_id));

CREATE POLICY "Insert own prefs" ON public.user_prefs FOR INSERT TO authenticated WITH CHECK ((( SELECT auth.uid() AS uid) = user_id));

CREATE POLICY "Public read" ON public.app_meta FOR SELECT TO authenticated, anon USING (true);

CREATE POLICY "Public read" ON public.appointees FOR SELECT TO authenticated, anon USING (true);

CREATE POLICY "Public read" ON public.bills FOR SELECT TO authenticated, anon USING (true);

CREATE POLICY "Public read" ON public.careers FOR SELECT TO authenticated, anon USING (true);

CREATE POLICY "Public read" ON public.caucuses FOR SELECT TO authenticated, anon USING (true);

CREATE POLICY "Public read" ON public.committees FOR SELECT TO authenticated, anon USING (true);

CREATE POLICY "Public read" ON public.companies FOR SELECT TO authenticated, anon USING (true);

CREATE POLICY "Public read" ON public.congress_votes FOR SELECT TO authenticated, anon USING (true);

CREATE POLICY "Public read" ON public.corrections FOR SELECT TO authenticated, anon USING (true);

CREATE POLICY "Public read" ON public.ethics_matters FOR SELECT TO authenticated, anon USING (true);

CREATE POLICY "Public read" ON public.judges FOR SELECT TO authenticated, anon USING (true);

CREATE POLICY "Public read" ON public.light_cache FOR SELECT TO authenticated, anon USING (true);

CREATE POLICY "Public read" ON public.lobby_clients FOR SELECT TO authenticated, anon USING (true);

CREATE POLICY "Public read" ON public.lobby_firms FOR SELECT TO authenticated, anon USING (true);

CREATE POLICY "Public read" ON public.member_extras FOR SELECT TO authenticated, anon USING (true);

CREATE POLICY "Public read" ON public.members FOR SELECT TO authenticated, anon USING (true);

CREATE POLICY "Public read" ON public.nominations FOR SELECT TO authenticated, anon USING (true);

CREATE POLICY "Public read" ON public.outside_groups FOR SELECT TO authenticated, anon USING (true);

CREATE POLICY "Public read" ON public.pacs FOR SELECT TO authenticated, anon USING (true);

CREATE POLICY "Public read" ON public.people FOR SELECT TO authenticated, anon USING (true);

CREATE POLICY "Public read" ON public.photos FOR SELECT TO authenticated, anon USING (true);

CREATE POLICY "Public read" ON public.races FOR SELECT TO authenticated, anon USING (true);

CREATE POLICY "Public read" ON public.roll_calls FOR SELECT TO authenticated, anon USING (true);

CREATE POLICY "Public read" ON public.trade_feed FOR SELECT TO authenticated, anon USING (true);

CREATE POLICY "Public read" ON public.vote_index FOR SELECT TO authenticated, anon USING (true);

CREATE POLICY "Public read" ON public.vote_members FOR SELECT TO authenticated, anon USING (true);

CREATE POLICY "Public read" ON public.vote_rows FOR SELECT TO authenticated, anon USING (true);

CREATE POLICY "Public read" ON public.zip_districts FOR SELECT TO authenticated, anon USING (true);

CREATE POLICY "Read own devices" ON public.push_devices FOR SELECT TO authenticated USING ((( SELECT auth.uid() AS uid) = user_id));

CREATE POLICY "Read own prefs" ON public.user_prefs FOR SELECT TO authenticated USING ((( SELECT auth.uid() AS uid) = user_id));

CREATE POLICY "Read own subscription" ON public.subscriptions FOR SELECT TO authenticated USING ((( SELECT auth.uid() AS uid) = user_id));

CREATE POLICY "Remove own devices" ON public.push_devices FOR DELETE TO authenticated USING ((( SELECT auth.uid() AS uid) = user_id));

CREATE POLICY "Update own devices" ON public.push_devices FOR UPDATE TO authenticated USING ((( SELECT auth.uid() AS uid) = user_id)) WITH CHECK ((( SELECT auth.uid() AS uid) = user_id));

CREATE POLICY "Update own prefs" ON public.user_prefs FOR UPDATE TO authenticated USING ((( SELECT auth.uid() AS uid) = user_id)) WITH CHECK ((( SELECT auth.uid() AS uid) = user_id));

ALTER TABLE public.admin_log ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.admins ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.alert_log ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.app_daily_metrics ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.app_meta ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.apple_tokens ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.appointees ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.billing_email_log ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.bills ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.campaigns ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.careers ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.caucuses ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.committees ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.companies ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.congress_votes ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.corrections ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.ethics_matters ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.judges ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.light_cache ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.lobby_clients ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.lobby_firms ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.marketing_spend_daily ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.member_extras ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.members ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.nominations ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.outside_groups ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.pacs ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.people ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.photos ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.portfolio_goals ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.push_devices ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.races ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.reports ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.roadmap_items ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.roll_calls ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.service_status ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.signup_attribution ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.signups ENABLE ROW LEVEL SECURITY;

CREATE POLICY "status is public" ON public.service_status FOR SELECT TO authenticated, anon USING (true);

ALTER TABLE public.subscriptions ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.support_requests ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.trade_feed ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.user_prefs ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.vote_index ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.vote_members ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.vote_rows ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.zip_districts ENABLE ROW LEVEL SECURITY;

GRANT USAGE ON SCHEMA public TO postgres;
GRANT USAGE ON SCHEMA public TO anon;
GRANT USAGE ON SCHEMA public TO authenticated;
GRANT USAGE ON SCHEMA public TO service_role;

REVOKE ALL ON FUNCTION public.admin_activation() FROM PUBLIC;
GRANT ALL ON FUNCTION public.admin_activation() TO service_role;

REVOKE ALL ON FUNCTION public.admin_db_stats() FROM PUBLIC;
GRANT ALL ON FUNCTION public.admin_db_stats() TO service_role;

REVOKE ALL ON FUNCTION public.admin_import_spend(p_rows jsonb) FROM PUBLIC;
GRANT ALL ON FUNCTION public.admin_import_spend(p_rows jsonb) TO service_role;

REVOKE ALL ON FUNCTION public.admin_marketing(p_days integer) FROM PUBLIC;
GRANT ALL ON FUNCTION public.admin_marketing(p_days integer) TO service_role;

REVOKE ALL ON FUNCTION public.admin_overview() FROM PUBLIC;
GRANT ALL ON FUNCTION public.admin_overview() TO service_role;

REVOKE ALL ON FUNCTION public.admin_users(p_q text, p_lim integer, p_off integer, p_only text) FROM PUBLIC;
GRANT ALL ON FUNCTION public.admin_users(p_q text, p_lim integer, p_off integer, p_only text) TO service_role;

REVOKE ALL ON FUNCTION public.build_light(kind text) FROM PUBLIC;
GRANT ALL ON FUNCTION public.build_light(kind text) TO service_role;

REVOKE ALL ON FUNCTION public.congress_votes_sync() FROM PUBLIC;
GRANT ALL ON FUNCTION public.congress_votes_sync() TO service_role;

REVOKE ALL ON FUNCTION public.cron_daily_metrics() FROM PUBLIC;
GRANT ALL ON FUNCTION public.cron_daily_metrics() TO service_role;

GRANT ALL ON FUNCTION public.get_light(kind text) TO anon;
GRANT ALL ON FUNCTION public.get_light(kind text) TO authenticated;
GRANT ALL ON FUNCTION public.get_light(kind text) TO service_role;

REVOKE ALL ON FUNCTION public.get_light_json(kind text) FROM PUBLIC;
GRANT ALL ON FUNCTION public.get_light_json(kind text) TO service_role;
GRANT ALL ON FUNCTION public.get_light_json(kind text) TO anon;
GRANT ALL ON FUNCTION public.get_light_json(kind text) TO authenticated;

REVOKE ALL ON FUNCTION public.is_pro(uid uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION public.is_pro(uid uuid) TO service_role;

REVOKE ALL ON FUNCTION public.light_cache_sync_json() FROM PUBLIC;
GRANT ALL ON FUNCTION public.light_cache_sync_json() TO service_role;

REVOKE ALL ON FUNCTION public.limit_form_bursts() FROM PUBLIC;
GRANT ALL ON FUNCTION public.limit_form_bursts() TO service_role;

REVOKE ALL ON FUNCTION public.member_lite(d jsonb) FROM PUBLIC;
GRANT ALL ON FUNCTION public.member_lite(d jsonb) TO service_role;

REVOKE ALL ON FUNCTION public.my_plan() FROM PUBLIC;
GRANT ALL ON FUNCTION public.my_plan() TO authenticated;
GRANT ALL ON FUNCTION public.my_plan() TO service_role;

REVOKE ALL ON FUNCTION public.record_attribution(p jsonb) FROM PUBLIC;
GRANT ALL ON FUNCTION public.record_attribution(p jsonb) TO authenticated;
GRANT ALL ON FUNCTION public.record_attribution(p jsonb) TO service_role;

REVOKE ALL ON FUNCTION public.refresh_light_cache() FROM PUBLIC;
GRANT ALL ON FUNCTION public.refresh_light_cache() TO service_role;

REVOKE ALL ON FUNCTION public.refresh_seo_flags() FROM PUBLIC;
GRANT ALL ON FUNCTION public.refresh_seo_flags() TO service_role;

REVOKE ALL ON FUNCTION public.refresh_trade_feed(backfill boolean) FROM PUBLIC;
GRANT ALL ON FUNCTION public.refresh_trade_feed(backfill boolean) TO service_role;

REVOKE ALL ON FUNCTION public.refresh_vote_index() FROM PUBLIC;
GRANT ALL ON FUNCTION public.refresh_vote_index() TO service_role;

REVOKE ALL ON FUNCTION public.refresh_vote_rows(p_cid text) FROM PUBLIC;
GRANT ALL ON FUNCTION public.refresh_vote_rows(p_cid text) TO service_role;

REVOKE ALL ON FUNCTION public.start_trial() FROM PUBLIC;
GRANT ALL ON FUNCTION public.start_trial() TO service_role;

GRANT ALL ON FUNCTION public.vote_slice(cid text, roll integer) TO anon;
GRANT ALL ON FUNCTION public.vote_slice(cid text, roll integer) TO authenticated;
GRANT ALL ON FUNCTION public.vote_slice(cid text, roll integer) TO service_role;

GRANT ALL ON FUNCTION public.vote_slice_full(cid text, roll integer) TO anon;
GRANT ALL ON FUNCTION public.vote_slice_full(cid text, roll integer) TO authenticated;
GRANT ALL ON FUNCTION public.vote_slice_full(cid text, roll integer) TO service_role;

GRANT SELECT,REFERENCES,TRIGGER,MAINTAIN ON TABLE public.admin_log TO anon;
GRANT SELECT,REFERENCES,TRIGGER,MAINTAIN ON TABLE public.admin_log TO authenticated;
GRANT SELECT,INSERT,REFERENCES,TRIGGER,MAINTAIN ON TABLE public.admin_log TO service_role;

GRANT ALL ON SEQUENCE public.admin_log_id_seq TO anon;
GRANT ALL ON SEQUENCE public.admin_log_id_seq TO authenticated;
GRANT ALL ON SEQUENCE public.admin_log_id_seq TO service_role;

GRANT SELECT,REFERENCES,TRIGGER,MAINTAIN ON TABLE public.admins TO anon;
GRANT SELECT,REFERENCES,TRIGGER,MAINTAIN ON TABLE public.admins TO authenticated;
GRANT ALL ON TABLE public.admins TO service_role;

GRANT SELECT,REFERENCES,TRIGGER,MAINTAIN ON TABLE public.alert_log TO anon;
GRANT SELECT,REFERENCES,TRIGGER,MAINTAIN ON TABLE public.alert_log TO authenticated;
GRANT ALL ON TABLE public.alert_log TO service_role;

GRANT ALL ON TABLE public.app_daily_metrics TO service_role;

GRANT SELECT,REFERENCES,TRIGGER,MAINTAIN ON TABLE public.app_meta TO anon;
GRANT SELECT,REFERENCES,TRIGGER,MAINTAIN ON TABLE public.app_meta TO authenticated;
GRANT ALL ON TABLE public.app_meta TO service_role;

GRANT ALL ON TABLE public.apple_tokens TO anon;
GRANT ALL ON TABLE public.apple_tokens TO authenticated;
GRANT ALL ON TABLE public.apple_tokens TO service_role;

GRANT SELECT,REFERENCES,TRIGGER,MAINTAIN ON TABLE public.appointees TO anon;
GRANT SELECT,REFERENCES,TRIGGER,MAINTAIN ON TABLE public.appointees TO authenticated;
GRANT ALL ON TABLE public.appointees TO service_role;

GRANT ALL ON TABLE public.billing_email_log TO service_role;

GRANT SELECT,REFERENCES,TRIGGER,MAINTAIN ON TABLE public.bills TO anon;
GRANT SELECT,REFERENCES,TRIGGER,MAINTAIN ON TABLE public.bills TO authenticated;
GRANT ALL ON TABLE public.bills TO service_role;

GRANT ALL ON TABLE public.campaigns TO service_role;

GRANT SELECT,REFERENCES,TRIGGER,MAINTAIN ON TABLE public.careers TO anon;
GRANT SELECT,REFERENCES,TRIGGER,MAINTAIN ON TABLE public.careers TO authenticated;
GRANT ALL ON TABLE public.careers TO service_role;

GRANT SELECT,REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE public.caucuses TO anon;
GRANT SELECT,REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE public.caucuses TO authenticated;
GRANT ALL ON TABLE public.caucuses TO service_role;

GRANT SELECT,REFERENCES,TRIGGER,MAINTAIN ON TABLE public.committees TO anon;
GRANT SELECT,REFERENCES,TRIGGER,MAINTAIN ON TABLE public.committees TO authenticated;
GRANT ALL ON TABLE public.committees TO service_role;

GRANT SELECT,REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE public.companies TO anon;
GRANT SELECT,REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE public.companies TO authenticated;
GRANT ALL ON TABLE public.companies TO service_role;

GRANT SELECT,REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE public.congress_votes TO anon;
GRANT SELECT,REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE public.congress_votes TO authenticated;
GRANT ALL ON TABLE public.congress_votes TO service_role;

GRANT SELECT,REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE public.corrections TO anon;
GRANT SELECT,REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE public.corrections TO authenticated;
GRANT ALL ON TABLE public.corrections TO service_role;

GRANT ALL ON SEQUENCE public.corrections_id_seq TO anon;
GRANT ALL ON SEQUENCE public.corrections_id_seq TO authenticated;
GRANT ALL ON SEQUENCE public.corrections_id_seq TO service_role;

GRANT SELECT,REFERENCES,TRIGGER,MAINTAIN ON TABLE public.ethics_matters TO anon;
GRANT SELECT,REFERENCES,TRIGGER,MAINTAIN ON TABLE public.ethics_matters TO authenticated;
GRANT ALL ON TABLE public.ethics_matters TO service_role;

GRANT SELECT,REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE public.judges TO anon;
GRANT SELECT,REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE public.judges TO authenticated;
GRANT ALL ON TABLE public.judges TO service_role;

GRANT SELECT,REFERENCES,TRIGGER,MAINTAIN ON TABLE public.light_cache TO anon;
GRANT SELECT,REFERENCES,TRIGGER,MAINTAIN ON TABLE public.light_cache TO authenticated;
GRANT ALL ON TABLE public.light_cache TO service_role;

GRANT SELECT,REFERENCES,TRIGGER,MAINTAIN ON TABLE public.lobby_clients TO anon;
GRANT SELECT,REFERENCES,TRIGGER,MAINTAIN ON TABLE public.lobby_clients TO authenticated;
GRANT ALL ON TABLE public.lobby_clients TO service_role;

GRANT SELECT,REFERENCES,TRIGGER,MAINTAIN ON TABLE public.lobby_firms TO anon;
GRANT SELECT,REFERENCES,TRIGGER,MAINTAIN ON TABLE public.lobby_firms TO authenticated;
GRANT ALL ON TABLE public.lobby_firms TO service_role;

GRANT ALL ON TABLE public.marketing_spend_daily TO service_role;

GRANT SELECT,REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE public.member_extras TO anon;
GRANT SELECT,REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE public.member_extras TO authenticated;
GRANT ALL ON TABLE public.member_extras TO service_role;

GRANT SELECT,REFERENCES,TRIGGER,MAINTAIN ON TABLE public.members TO anon;
GRANT SELECT,REFERENCES,TRIGGER,MAINTAIN ON TABLE public.members TO authenticated;
GRANT ALL ON TABLE public.members TO service_role;

GRANT SELECT,REFERENCES,TRIGGER,MAINTAIN ON TABLE public.nominations TO anon;
GRANT SELECT,REFERENCES,TRIGGER,MAINTAIN ON TABLE public.nominations TO authenticated;
GRANT ALL ON TABLE public.nominations TO service_role;

GRANT SELECT,REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE public.outside_groups TO anon;
GRANT SELECT,REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE public.outside_groups TO authenticated;
GRANT ALL ON TABLE public.outside_groups TO service_role;

GRANT SELECT,REFERENCES,TRIGGER,MAINTAIN ON TABLE public.pacs TO anon;
GRANT SELECT,REFERENCES,TRIGGER,MAINTAIN ON TABLE public.pacs TO authenticated;
GRANT ALL ON TABLE public.pacs TO service_role;

GRANT SELECT,REFERENCES,TRIGGER,MAINTAIN ON TABLE public.people TO anon;
GRANT SELECT,REFERENCES,TRIGGER,MAINTAIN ON TABLE public.people TO authenticated;
GRANT ALL ON TABLE public.people TO service_role;

GRANT SELECT,REFERENCES,TRIGGER,MAINTAIN ON TABLE public.photos TO anon;
GRANT SELECT,REFERENCES,TRIGGER,MAINTAIN ON TABLE public.photos TO authenticated;
GRANT ALL ON TABLE public.photos TO service_role;

GRANT SELECT,REFERENCES,TRIGGER,MAINTAIN ON TABLE public.portfolio_goals TO anon;
GRANT SELECT,REFERENCES,TRIGGER,MAINTAIN ON TABLE public.portfolio_goals TO authenticated;
GRANT ALL ON TABLE public.portfolio_goals TO service_role;

GRANT ALL ON TABLE public.push_devices TO anon;
GRANT ALL ON TABLE public.push_devices TO authenticated;
GRANT ALL ON TABLE public.push_devices TO service_role;

GRANT SELECT,REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE public.races TO anon;
GRANT SELECT,REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE public.races TO authenticated;
GRANT ALL ON TABLE public.races TO service_role;

GRANT ALL ON TABLE public.reports TO service_role;

GRANT INSERT(page) ON TABLE public.reports TO anon;
GRANT INSERT(page) ON TABLE public.reports TO authenticated;

GRANT INSERT(message) ON TABLE public.reports TO anon;
GRANT INSERT(message) ON TABLE public.reports TO authenticated;

GRANT INSERT(email) ON TABLE public.reports TO anon;
GRANT INSERT(email) ON TABLE public.reports TO authenticated;

GRANT ALL ON SEQUENCE public.reports_id_seq TO anon;
GRANT ALL ON SEQUENCE public.reports_id_seq TO authenticated;
GRANT ALL ON SEQUENCE public.reports_id_seq TO service_role;

GRANT SELECT,REFERENCES,TRIGGER,MAINTAIN ON TABLE public.roadmap_items TO anon;
GRANT SELECT,REFERENCES,TRIGGER,MAINTAIN ON TABLE public.roadmap_items TO authenticated;
GRANT ALL ON TABLE public.roadmap_items TO service_role;

GRANT SELECT,REFERENCES,TRIGGER,MAINTAIN ON TABLE public.roll_calls TO anon;
GRANT SELECT,REFERENCES,TRIGGER,MAINTAIN ON TABLE public.roll_calls TO authenticated;
GRANT ALL ON TABLE public.roll_calls TO service_role;

GRANT ALL ON TABLE public.service_status TO anon;
GRANT ALL ON TABLE public.service_status TO authenticated;
GRANT ALL ON TABLE public.service_status TO service_role;

GRANT ALL ON TABLE public.signup_attribution TO service_role;

GRANT ALL ON TABLE public.signups TO service_role;

GRANT INSERT(kind) ON TABLE public.signups TO anon;
GRANT INSERT(kind) ON TABLE public.signups TO authenticated;

GRANT INSERT(email) ON TABLE public.signups TO anon;
GRANT INSERT(email) ON TABLE public.signups TO authenticated;

GRANT INSERT(name) ON TABLE public.signups TO anon;
GRANT INSERT(name) ON TABLE public.signups TO authenticated;

GRANT INSERT(org) ON TABLE public.signups TO anon;
GRANT INSERT(org) ON TABLE public.signups TO authenticated;

GRANT INSERT(team_size) ON TABLE public.signups TO anon;
GRANT INSERT(team_size) ON TABLE public.signups TO authenticated;

GRANT INSERT(note) ON TABLE public.signups TO anon;
GRANT INSERT(note) ON TABLE public.signups TO authenticated;

GRANT ALL ON SEQUENCE public.signups_id_seq TO anon;
GRANT ALL ON SEQUENCE public.signups_id_seq TO authenticated;
GRANT ALL ON SEQUENCE public.signups_id_seq TO service_role;

GRANT SELECT,REFERENCES,TRIGGER,MAINTAIN ON TABLE public.subscriptions TO anon;
GRANT SELECT,REFERENCES,TRIGGER,MAINTAIN ON TABLE public.subscriptions TO authenticated;
GRANT ALL ON TABLE public.subscriptions TO service_role;

GRANT ALL ON TABLE public.support_requests TO anon;
GRANT ALL ON TABLE public.support_requests TO authenticated;
GRANT ALL ON TABLE public.support_requests TO service_role;

GRANT ALL ON SEQUENCE public.support_requests_id_seq TO anon;
GRANT ALL ON SEQUENCE public.support_requests_id_seq TO authenticated;
GRANT ALL ON SEQUENCE public.support_requests_id_seq TO service_role;

GRANT SELECT,REFERENCES,TRIGGER,MAINTAIN ON TABLE public.trade_feed TO anon;
GRANT SELECT,REFERENCES,TRIGGER,MAINTAIN ON TABLE public.trade_feed TO authenticated;
GRANT ALL ON TABLE public.trade_feed TO service_role;

GRANT ALL ON TABLE public.user_prefs TO authenticated;
GRANT ALL ON TABLE public.user_prefs TO service_role;

GRANT SELECT,REFERENCES,TRIGGER,MAINTAIN ON TABLE public.vote_index TO anon;
GRANT SELECT,REFERENCES,TRIGGER,MAINTAIN ON TABLE public.vote_index TO authenticated;
GRANT ALL ON TABLE public.vote_index TO service_role;

GRANT ALL ON TABLE public.vote_members TO anon;
GRANT ALL ON TABLE public.vote_members TO authenticated;
GRANT ALL ON TABLE public.vote_members TO service_role;

GRANT ALL ON TABLE public.vote_rows TO anon;
GRANT ALL ON TABLE public.vote_rows TO authenticated;
GRANT ALL ON TABLE public.vote_rows TO service_role;

GRANT SELECT,REFERENCES,TRIGGER,MAINTAIN ON TABLE public.zip_districts TO anon;
GRANT SELECT,REFERENCES,TRIGGER,MAINTAIN ON TABLE public.zip_districts TO authenticated;
GRANT ALL ON TABLE public.zip_districts TO service_role;

ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public GRANT ALL ON SEQUENCES TO postgres;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public GRANT ALL ON SEQUENCES TO anon;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public GRANT ALL ON SEQUENCES TO authenticated;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public GRANT ALL ON SEQUENCES TO service_role;

ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public GRANT ALL ON FUNCTIONS TO postgres;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public GRANT ALL ON FUNCTIONS TO anon;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public GRANT ALL ON FUNCTIONS TO authenticated;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public GRANT ALL ON FUNCTIONS TO service_role;

ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public GRANT ALL ON TABLES TO postgres;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public GRANT ALL ON TABLES TO anon;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public GRANT ALL ON TABLES TO authenticated;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public GRANT ALL ON TABLES TO service_role;
