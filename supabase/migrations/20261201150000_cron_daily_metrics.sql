-- Called by the Vercel Cron route /api/cron/daily-metrics with the secret key; replaces the pg_cron job.
create or replace function public.cron_daily_metrics()
returns void language sql security definer set search_path = '' as $$
  select private.compute_daily_metrics(current_date - 3, current_date);
$$;
revoke all on function public.cron_daily_metrics() from public, anon, authenticated;
grant execute on function public.cron_daily_metrics() to service_role;
