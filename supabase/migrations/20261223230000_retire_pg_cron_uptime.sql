-- Retire the outbound pg_cron uptime-check job now that Vercel Cron runs /api/cron/uptime every 5 minutes.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_cron')
     AND EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'uptime-check') THEN
    PERFORM cron.unschedule('uptime-check');
  END IF;
END $$;
