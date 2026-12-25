-- =====================================================================================
-- MOBA PRO — Migration 044 (ROADMAP 3.4, 6.1b, 1.6c)
--   * Live tournaments: seats, match status and results reach open screens at once (Realtime; the
--     existing read policies decide who sees what).
--   * Posting mute: a super admin can stop one player from writing (LFG posts, teams, profile text)
--     for some hours, while everything else keeps working. Milder than a suspension.
--   * Posting limits per 24 hours, counted on the server, also after a post is deleted.
--   * Hourly self-check: tells super admins when data stops updating, the daily copy is missing, a
--     scheduled job keeps failing, or reports and disputes wait too long.
-- =====================================================================================

-- 1. Live tournaments --------------------------------------------------------------------
do $$
declare
  t text;
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    foreach t in array array['tournaments', 'tournament_matches', 'tournament_registrations'] loop
      if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t) then
        execute format('alter publication supabase_realtime add table public.%I', t);
      end if;
    end loop;
  end if;
end $$;

-- 2. Posting mute and limits ----------------------------------------------------------------
create table public.posting_mutes (
  user_id uuid primary key references auth.users (id) on delete cascade,
  muted_until timestamptz not null,
  reason text not null check (char_length(reason) between 3 and 200),
  muted_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);
alter table public.posting_mutes enable row level security;
create policy "posting_mutes: own or admin read" on public.posting_mutes for select to authenticated
  using (user_id = (select auth.uid()) or public.is_admin());
revoke all on public.posting_mutes from anon;
revoke insert, update, delete, truncate on public.posting_mutes from authenticated;

create table public.posting_log (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  kind text not null,
  created_at timestamptz not null default now()
);
create index posting_log_user_idx on public.posting_log (user_id, kind, created_at);
alter table public.posting_log enable row level security;
revoke all on public.posting_log from anon, authenticated;

-- Trigger arguments: kind, allowed per 24 hours, then the text columns to watch (updates only).
create or replace function public.posting_guard()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := (select auth.uid());
  v_changed boolean := tg_op = 'INSERT';
  i integer;
begin
  if v_actor is null or public.is_admin() then
    return new;
  end if;
  for i in 2 .. tg_nargs - 1 loop
    exit when v_changed;
    v_changed := (to_jsonb(new) ->> tg_argv[i]) is distinct from (to_jsonb(old) ->> tg_argv[i]);
  end loop;
  if not v_changed then
    return new;
  end if;
  if exists (select 1 from public.posting_mutes where user_id = v_actor and muted_until > now()) then
    raise exception 'posting muted' using errcode = 'insufficient_privilege', hint = 'posting_muted';
  end if;
  -- One at a time per player and kind, so parallel requests cannot pass together.
  perform pg_advisory_xact_lock(hashtextextended('post:' || tg_argv[0] || v_actor::text, 0));
  if (select count(*) from public.posting_log
       where user_id = v_actor and kind = tg_argv[0] and created_at > now() - interval '24 hours') >= tg_argv[1]::integer then
    raise exception 'daily posting limit' using errcode = 'check_violation', hint = 'posting_limit';
  end if;
  insert into public.posting_log (user_id, kind) values (v_actor, tg_argv[0]);
  return new;
end;
$$;
revoke all on function public.posting_guard() from public, anon, authenticated;

create trigger lfg_posts_posting_new before insert on public.lfg_posts for each row execute function public.posting_guard('lfg_new', '6');
create trigger lfg_posts_posting_edit before update on public.lfg_posts for each row execute function public.posting_guard('lfg_edit', '20', 'note');
create trigger teams_posting_new before insert on public.teams for each row execute function public.posting_guard('team_new', '3');
create trigger teams_posting_edit before update on public.teams for each row execute function public.posting_guard('team_edit', '10', 'name', 'tag', 'description');
create trigger profiles_posting_edit before update on public.profiles for each row execute function public.posting_guard('profile_edit', '10', 'display_name', 'bio');

create or replace function public.admin_set_posting_mute(p_user_id uuid, p_hours integer, p_reason text)
returns timestamptz
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_reason text;
  v_until timestamptz;
begin
  perform public._admin_manage_guard(p_user_id);
  v_reason := public._admin_reason(p_reason);
  if exists (select 1 from public.admin_roles where user_id = p_user_id) then
    raise exception 'admin accounts cannot be muted' using errcode = 'check_violation', hint = 'admin_target';
  end if;
  if p_hours is null or p_hours < 0 or p_hours > 2160 then
    raise exception 'hours must be 0-2160' using errcode = 'check_violation', hint = 'bad_hours';
  end if;
  if p_hours = 0 then
    delete from public.posting_mutes where user_id = p_user_id;
  else
    v_until := now() + make_interval(hours => p_hours);
    insert into public.posting_mutes (user_id, muted_until, reason, muted_by) values (p_user_id, v_until, v_reason, (select auth.uid()))
      on conflict (user_id) do update set muted_until = excluded.muted_until, reason = excluded.reason, muted_by = excluded.muted_by, created_at = now();
    insert into public.notifications (user_id, kind, title, body, route)
      values (p_user_id, 'account_notice',
        jsonb_build_object('ar', 'النشر متوقف مؤقتاً', 'en', 'Posting is paused'),
        jsonb_build_object('ar', 'مش هتقدر تنشر أو تعدّل نصوص لحد ما المدة تخلص. السبب: ' || v_reason || '. لو شايف إنه غلط كلّم الدعم.',
                           'en', 'You cannot post or edit text until the time ends. Reason: ' || v_reason || '. Contact Support to appeal.'),
        '/support');
  end if;
  perform public._admin_audit('update', 'posting_mutes', p_user_id::text, null, jsonb_build_object('op', 'posting_mute', 'hours', p_hours, 'until', v_until, 'reason', v_reason));
  return v_until;
end;
$$;
revoke all on function public.admin_set_posting_mute(uuid, integer, text) from public, anon;
grant execute on function public.admin_set_posting_mute(uuid, integer, text) to authenticated;

-- 3. Hourly self-check ----------------------------------------------------------------------
create table public.ops_alerts (
  kind text primary key,
  detail jsonb not null default '{}'::jsonb,
  first_seen_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  notified_at timestamptz
);
alter table public.ops_alerts enable row level security;
create policy "ops_alerts: admin read" on public.ops_alerts for select to authenticated using (public.is_admin());
revoke all on public.ops_alerts from anon;
revoke insert, update, delete, truncate on public.ops_alerts from authenticated;

create or replace function public.ops_check()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_found jsonb := '{}'::jsonb;
  v_at timestamptz;
  v_n integer;
  v_kind text;
  v_text jsonb := jsonb_build_object(
    'stats_stale', jsonb_build_object('ar', 'إحصائيات اللعبة الرسمية وقفت عن التحديث من أكتر من 12 ساعة.', 'en', 'Official statistics have not updated for more than 12 hours.'),
    'snapshot_missing', jsonb_build_object('ar', 'النسخة اليومية للقاعدة متعملتش.', 'en', 'The daily database copy is missing.'),
    'jobs_failing', jsonb_build_object('ar', 'فيه مهام مجدولة بتفشل في القاعدة.', 'en', 'Scheduled database jobs are failing.'),
    'reports_waiting', jsonb_build_object('ar', 'فيه بلاغات مستنية مراجعة من أكتر من 24 ساعة.', 'en', 'Reports have waited more than 24 hours.'),
    'disputes_waiting', jsonb_build_object('ar', 'فيه اعتراضات ماتشات مستنية من أكتر من 24 ساعة.', 'en', 'Match disputes have waited more than 24 hours.'));
begin
  select max(synced_at) into v_at from public.official_hero_stats;
  if v_at < now() - interval '12 hours' then
    v_found := v_found || jsonb_build_object('stats_stale', jsonb_build_object('last', v_at));
  end if;
  select max(taken_at) into v_at from backup.snapshots;
  if v_at < now() - interval '30 hours' then
    v_found := v_found || jsonb_build_object('snapshot_missing', jsonb_build_object('last', v_at));
  end if;
  if to_regclass('cron.job_run_details') is not null then
    execute $q$select count(*) from cron.job_run_details where status = 'failed' and start_time > now() - interval '1 hour'$q$ into v_n;
    if v_n >= 3 then
      v_found := v_found || jsonb_build_object('jobs_failing', jsonb_build_object('count', v_n));
    end if;
  end if;
  select count(*) into v_n from public.content_reports where status = 'open' and created_at < now() - interval '24 hours';
  if v_n > 0 then
    v_found := v_found || jsonb_build_object('reports_waiting', jsonb_build_object('count', v_n));
  end if;
  select count(*) into v_n from public.match_disputes where status = 'open' and created_at < now() - interval '24 hours';
  if v_n > 0 then
    v_found := v_found || jsonb_build_object('disputes_waiting', jsonb_build_object('count', v_n));
  end if;

  -- Solved problems disappear, so the next occurrence is reported again.
  delete from public.ops_alerts where not (v_found ? kind);
  for v_kind in select jsonb_object_keys(v_found) loop
    insert into public.ops_alerts (kind, detail) values (v_kind, v_found -> v_kind)
      on conflict (kind) do update set detail = excluded.detail, last_seen_at = now();
    -- At most one message a day for the same problem.
    update public.ops_alerts set notified_at = now() where kind = v_kind and (notified_at is null or notified_at < now() - interval '24 hours');
    if found then
      insert into public.notifications (user_id, kind, title, body, route)
        select user_id, 'account_notice', jsonb_build_object('ar', 'تنبيه تشغيل', 'en', 'Operations alert'), v_text -> v_kind, null
        from public.admin_roles where role = 'super_admin';
    end if;
  end loop;
  return (select count(*)::integer from jsonb_object_keys(v_found));
end;
$$;
revoke all on function public.ops_check() from public, anon, authenticated;

do $cron$
begin
  if exists (select 1 from pg_catalog.pg_extension where extname = 'pg_cron') then
    perform cron.schedule('ops-check', '17 * * * *', 'select public.ops_check()');
    perform cron.schedule('posting-log-purge', '40 3 * * *', 'delete from public.posting_log where created_at < now() - interval ''2 days''');
  end if;
end;
$cron$;
