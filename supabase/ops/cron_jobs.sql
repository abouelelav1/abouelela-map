-- =====================================================================================
-- MOBA PRO — Scheduled Maintenance Jobs (Supabase Dashboard -> SQL Editor)
-- Prerequisite: Enable the `pg_cron` extension in Supabase Dashboard > Database > Extensions.
-- =====================================================================================

-- 1. Daily at 03:00 UTC: expire any seasonal player verifications past their 90-day window.
select cron.schedule(
  'moba-pro-expire-verifications-daily',
  '0 3 * * *',
  $$ select public.expire_player_verifications(); $$
);

-- 2. Hourly: auto-finalize uncontested tournament match result reports after 24 hours.
select cron.schedule(
  'moba-pro-finalize-stale-matches-hourly',
  '0 * * * *',
  $$ select public.finalize_stale_match_reports(24); $$
);
