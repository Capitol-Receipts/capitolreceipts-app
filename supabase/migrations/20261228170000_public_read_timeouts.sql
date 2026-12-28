-- Keeps public reads inside the 3-second limit on the small database, without a compute upgrade.
--
-- 1. pacs.fn: the PAC's full name, copied out of the light JSON into its own column. The PAC sitemap reads
--    light->>'fn' for every row today, which unpacks the JSON of each row and averaged about 1.7 seconds per
--    1,000 rows. Reading a plain column avoids that.
-- 2. companies tickers: a GIN index for tickers && '{...}' lookups, which scanned the whole table.
-- 3. Covering indexes for the sitemap lists (id, name, updated_at), so those reads can stay in the index.
-- 4. people and appointees lists (3 to 4 MB of JSON each) are also stored in parts of 3,000 records, like bills.
--    The app's /api/db joins the parts back into the same bytes.

alter table public.pacs add column if not exists fn text generated always as (light ->> 'fn') stored;

create index if not exists companies_tickers_gin on public.companies using gin (tickers);

create index if not exists people_sitemap_idx on public.people (id) include (name, updated_at);
create index if not exists judges_sitemap_idx on public.judges (id) include (name, updated_at);
create index if not exists lobby_clients_sitemap_idx on public.lobby_clients (id) include (name, updated_at) where indexable is true;
create index if not exists appointees_sitemap_idx on public.appointees (id) include (name, updated_at) where indexable is true;
create index if not exists pacs_sitemap_idx on public.pacs (id) include (name, fn, updated_at) where indexable is true;
create index if not exists members_ord_idx on public.members (ord);

create or replace function private.refresh_list_cache() returns void
language plpgsql set search_path = '' as $$
declare src timestamptz; psrc timestamptz; asrc timestamptz;
begin
  if not pg_try_advisory_xact_lock(hashtext('refresh_list_cache')) then return; end if;

  -- people and appointees parts: rebuilt only when that list changed
  select updated_at into psrc from public.light_cache where kind = 'people';
  if psrc is not null and psrc is distinct from (select max(updated_at) from public.light_cache where kind like 'people:%') then
    delete from public.light_cache where kind like 'people:%';
    insert into public.light_cache (kind, payload, updated_at)
    select 'people:' || lpad(((e.n - 1) / 3000 + 1)::text, 3, '0'), jsonb_agg(e.value order by e.n), psrc
    from public.light_cache c, jsonb_array_elements(c.payload) with ordinality e(value, n)
    where c.kind = 'people'
    group by (e.n - 1) / 3000;
  end if;

  select updated_at into asrc from public.light_cache where kind = 'appointees';
  if asrc is not null and asrc is distinct from (select max(updated_at) from public.light_cache where kind like 'appointees:%') then
    delete from public.light_cache where kind like 'appointees:%';
    insert into public.light_cache (kind, payload, updated_at)
    select 'appointees:' || lpad(((e.n - 1) / 3000 + 1)::text, 3, '0'), jsonb_agg(e.value order by e.n), asrc
    from public.light_cache c, jsonb_array_elements(c.payload) with ordinality e(value, n)
    where c.kind = 'appointees'
    group by (e.n - 1) / 3000;
  end if;

  select updated_at into src from public.light_cache where kind = 'bills';
  if src is null or src is not distinct from (select updated_at from public.light_cache where kind = 'lists') then return; end if;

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

select private.refresh_list_cache();
