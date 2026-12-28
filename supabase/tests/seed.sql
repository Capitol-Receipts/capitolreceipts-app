-- One made-up row in every table, so "a visitor can't read this" is tested against rows that exist. TEST ONLY: loaded
-- into a throwaway local Supabase by scripts/rls_local.sh. When you add a table, add a row here; the check at the
-- bottom fails until you do.
insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-000000000001', 'one@example.com'), ('00000000-0000-4000-8000-000000000002', 'two@example.com');

-- signed-in people's own rows: two different people
insert into public.user_prefs (user_id, zip, updated_at) values
  ('00000000-0000-4000-8000-000000000001', '18701', now()), ('00000000-0000-4000-8000-000000000002', '18702', now() - interval '1 day');
insert into public.subscriptions (user_id, status) values
  ('00000000-0000-4000-8000-000000000001', 'active'), ('00000000-0000-4000-8000-000000000002', 'active');
insert into public.push_devices (token, user_id) values
  ('test-device-token-000000000000000000001', '00000000-0000-4000-8000-000000000001'), ('test-device-token-000000000000000000002', '00000000-0000-4000-8000-000000000002');

-- forms
insert into public.reports (message) values ('A test report');
insert into public.signups (kind, email) values ('list', 'one@example.com');

-- server only
insert into public.admins (email) values ('admin@example.com');
insert into public.admin_log (admin, action) values ('admin@example.com', 'test');
insert into public.alert_log (user_id) values ('00000000-0000-4000-8000-000000000001');
insert into public.apple_tokens (user_id, refresh_token, client_id) values ('00000000-0000-4000-8000-000000000001', 'x', 'x');
insert into public.billing_email_log (event_id, kind) values ('evt_test', 'test');
insert into public.portfolio_goals (metric, target) values ('users', 1);
insert into public.roadmap_items (title) values ('Test');
insert into public.support_requests (email, message) values ('one@example.com', 'A test message');
insert into public.campaigns (name) values ('Test');
insert into public.marketing_spend_daily (date, platform) values (current_date, 'test');
insert into public.signup_attribution (user_id, signup_source) values ('00000000-0000-4000-8000-000000000001', 'direct');
insert into public.app_daily_metrics (date) values (current_date) on conflict do nothing;

-- public records
insert into public.app_meta (key, value) values ('test', '{}');
insert into public.members (id, name, party, state, chamber, data) values ('T000001', 'Test', 'I', 'PA', 'House', '{}');
insert into public.nominations (id, name, data) values ('t', 'Test', '{}');
insert into public.roll_calls (id, chamber, data) values ('H1', 'House', '{}');
insert into public.people (id, name, light) values ('T000002', 'Test', '{}');
insert into public.careers (id, name, light) values ('T000001', 'Test', '{}');
insert into public.appointees (id, name, light) values ('t', 'Test', '{}');
insert into public.bills (key, congress, bill_type, number, light) values ('119-hr-1', 119, 'hr', 1, '[]');
insert into public.pacs (id, name, light) values ('C1', 'Test', '{}');
insert into public.lobby_clients (id, name, light) values ('t', 'Test', '{}');
insert into public.lobby_firms (id, name, data) values ('t', 'Test', '{}');
insert into public.ethics_matters (id, title, data) values ('t', 'Test', '{}');
insert into public.committees (id, name, data) values ('t', 'Test', '{}');
insert into public.photos (id, img) values ('T000001', 'x');
insert into public.zip_districts (zip, state, districts) values ('18701', 'PA', '{8}');
insert into public.light_cache (kind, payload) values ('test', '{}');
insert into public.races (id, office, state, data) values ('t', 'H', 'PA', '{}');
insert into public.outside_groups (id, name, data) values ('t', 'Test', '{}');
insert into public.companies (id, name, data) values ('t', 'Test', '{}');
insert into public.congress_votes (id, congress, chamber, data) values ('119-H', 119, 'H', '{"rc": [[1, "2026-01-01"]], "m": [["T000001"]], "v": ["Y"]}');
insert into public.corrections (what) values ('Test');
insert into public.member_extras (id, data) values ('T000001', '{}');
insert into public.caucuses (id, name, data) values ('t', 'Test', '{}');
insert into public.judges (id, name, data) values ('t', 'Test', '{}');
insert into public.trade_feed (key, member_id) values ('t', 'T000001');
insert into public.vote_index (key, congress, chamber, roll) values ('119-H-1', 119, 'H', 1);
insert into public.service_status (service, label, ok) values ('test', 'Test', true);
insert into public.sal_hub_announcements (title, body) values ('test', 'seed');
insert into public.admin_user_notes (user_id, admin, body) values ('00000000-0000-4000-8000-000000000001', 'admin@example.com', 'Test note');
insert into public.email_template_overrides (key, subject, body) values ('receipt', 'Test receipt', 'Test body');
-- vote_rows and vote_members are queued by the congress_votes trigger and drained by pg_cron
select private.drain_vote_rows_dirty();

do $$
declare t text; n int; bad text := '';
begin
  for t in select c.relname from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'p') order by 1 loop
    execute format('select count(*) from (select 1 from public.%I limit 1) s', t) into n;
    if n = 0 then bad := bad || format(E'\n  %s has no row: add one to supabase/tests/seed.sql', t); end if;
  end loop;
  if bad <> '' then raise exception 'every table needs a test row:%', bad; end if;
end $$;
