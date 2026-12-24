-- Optimize trade_feed radar & alert queries (eliminates Seq Scan + 57014 timeouts)
-- and stagger pg_cron maintenance jobs so they no longer collide at */5 boundaries.

CREATE INDEX IF NOT EXISTS trade_feed_radar_idx
  ON public.trade_feed (first_seen DESC, tdate DESC)
  WHERE comm IS NOT NULL OR hi >= 250001;

CREATE INDEX IF NOT EXISTS trade_feed_seen_hi_idx
  ON public.trade_feed (first_seen DESC, hi DESC);

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_cron') THEN
    IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'list-cache') THEN
      PERFORM cron.alter_job(
        (SELECT jobid FROM cron.job WHERE jobname = 'list-cache'),
        schedule := '3,18,33,48 * * * *'
      );
    END IF;
    IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'vote-rows-refresh') THEN
      PERFORM cron.alter_job(
        (SELECT jobid FROM cron.job WHERE jobname = 'vote-rows-refresh'),
        schedule := '1,11,21,31,41,51 * * * *'
      );
    END IF;
  END IF;
END $$;
