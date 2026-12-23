-- Move vote_rows rebuild out of the congress_votes trigger into a 5-minute pg_cron queue
-- (private.vote_rows_dirty) so daily data loads updating multiple Congresses cannot hit the
-- 8-second PostgREST statement timeout.
create schema if not exists private;

create table if not exists private.vote_rows_dirty (
  cid text primary key,
  queued_at timestamptz not null default now()
);

create or replace function public.congress_votes_sync()
returns trigger
language plpgsql
security definer
set search_path to ''
as $function$
begin
  if tg_op = 'DELETE' then
    delete from public.vote_rows where cid = old.id;
    delete from public.vote_members where cid = old.id;
    delete from private.vote_rows_dirty where cid = old.id;
    return old;
  end if;
  if tg_op = 'INSERT' or new.data is distinct from old.data then
    insert into private.vote_rows_dirty (cid, queued_at)
    values (new.id, now())
    on conflict (cid) do update set queued_at = excluded.queued_at;
  end if;
  return new;
end
$function$;

revoke execute on function public.congress_votes_sync() from public, anon, authenticated;

create or replace function private.drain_vote_rows_dirty()
returns integer
language plpgsql
security definer
set search_path to ''
as $function$
declare
  r record;
  processed integer := 0;
begin
  if not pg_try_advisory_xact_lock(hashtext('private.drain_vote_rows_dirty')) then
    return 0;
  end if;

  for r in
    select cid, queued_at
    from private.vote_rows_dirty
    order by queued_at asc
    limit 20
  loop
    perform public.refresh_vote_rows(r.cid);
    delete from private.vote_rows_dirty
    where cid = r.cid and queued_at = r.queued_at;
    processed := processed + 1;
  end loop;

  return processed;
end
$function$;

revoke execute on function private.drain_vote_rows_dirty() from public, anon, authenticated;

do $$
begin
  perform cron.unschedule(jobid) from cron.job where jobname = 'vote-rows-refresh';
  perform cron.schedule('vote-rows-refresh', '*/5 * * * *', $job$select private.drain_vote_rows_dirty()$job$);
end $$;
