-- =====================================================================================
-- 023: Scheduled jobs (ROADMAP 1.5)
--   * Enables pg_cron where the platform offers it (Supabase does; the local test database
--     does not, so this migration is a no-op there).
--   * analytics-purge: daily 03:30 UTC, keeps 180 days of analytics events (migration 020).
--   Re-runnable: an existing job with the same name is replaced.
-- =====================================================================================
do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron;
    if exists (select 1 from cron.job where jobname = 'analytics-purge') then
      perform cron.unschedule('analytics-purge');
    end if;
    perform cron.schedule('analytics-purge', '30 3 * * *', 'select public.analytics_purge()');
  end if;
end;
$$;
