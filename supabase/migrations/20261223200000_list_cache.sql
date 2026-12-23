-- Keeps the largest public lists inside the 3-second limit on public reads (needs no new table, index or policy).
-- NOT APPLIED YET. The web app works the old way until this runs, and switches over by itself afterwards.
--
-- Adds two kinds of row to light_cache, which is already public and read-only:
--   bills:001, bills:002, ...  the 'bills' payload in parts of 3,000 bills. Joined in order they give the same bytes as
--                              get_light_json('bills').
--   lists                      for bills and vote_index: how many rows there are per Congress, how many are indexable, and
--                              the key of every 500th indexable row, so a page deep in the list can start at the right
--                              row instead of reading everything before it.
--
-- Runs from pg_cron, apart from refresh_light_cache(), because that function already comes close to its 5-minute limit.
-- Every run but the first after a data load finds nothing to do and stops.
create or replace function private.refresh_list_cache() returns void
language plpgsql set search_path = '' as $$
declare src timestamptz;
begin
  select updated_at into src from public.light_cache where kind = 'bills';
  if src is null or src is not distinct from (select updated_at from public.light_cache where kind = 'lists') then return; end if;
  if not pg_try_advisory_xact_lock(hashtext('refresh_list_cache')) then return; end if;

  -- all in one transaction, so readers see either every old part or every new one
  delete from public.light_cache where kind like 'bills:%';
  insert into public.light_cache (kind, payload, updated_at)
  select 'bills:' || lpad(((e.n - 1) / 3000 + 1)::text, 3, '0'), jsonb_object_agg(e.key, e.value), src
  from public.light_cache c, jsonb_each(c.payload) with ordinality e(key, value, n)
  where c.kind = 'bills'
  group by (e.n - 1) / 3000;

  insert into public.light_cache (kind, payload, updated_at)
  values ('lists', jsonb_build_object(
    'bills', (select jsonb_build_object('step', 500,
        'total', (select count(*) from public.bills),
        'congresses', (select jsonb_agg(jsonb_build_array(g.congress, g.c) order by g.congress desc)
                       from (select congress, count(*) c from public.bills group by congress) g),
        'indexable', count(*),
        'starts', coalesce(jsonb_agg(s.key order by s.n) filter (where (s.n - 1) % 500 = 0), '[]'))
      from (select key, row_number() over (order by key) n from public.bills where indexable is true) s),
    'vote_index', (select jsonb_build_object('step', 500,
        'total', (select count(*) from public.vote_index),
        'congresses', (select jsonb_agg(jsonb_build_array(g.congress, g.c) order by g.congress desc)
                       from (select congress, count(*) c from public.vote_index group by congress) g),
        'indexable', count(*),
        'starts', coalesce(jsonb_agg(s.key order by s.n) filter (where (s.n - 1) % 500 = 0), '[]'))
      from (select key, row_number() over (order by key) n from public.vote_index where indexable is true) s)), src)
  on conflict (kind) do update set payload = excluded.payload, updated_at = excluded.updated_at;
end $$;
revoke all on function private.refresh_list_cache() from public, anon, authenticated;

-- Build it once now, then keep it up to date.
select private.refresh_list_cache();
select cron.schedule('list-cache', '*/5 * * * *', 'select private.refresh_list_cache()');
