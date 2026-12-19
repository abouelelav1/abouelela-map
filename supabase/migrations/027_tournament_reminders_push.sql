-- =====================================================================================
-- 027: Tournament reminders and server-side push delivery (ROADMAP 3.1)
--
--   * queue_tournament_reminders(): one hour before a tournament starts, every registered
--     player (solo or in a team roster) gets an in-app "starts soon" notification, once.
--   * deliver_pending_pushes(): sends a phone push for notifications created by the server
--     (reminders, rewards, anything without an admin dispatcher), honouring each player's
--     preferences and quiet hours (024). Uses pg_net to call the Expo push API; where pg_net
--     is missing (local tests) it only marks rows, so nothing is sent twice.
--   * pg_cron jobs: reminders every 10 minutes, push delivery every minute.
--   Rows created by the admin dashboard are pushed by the dashboard itself; this job only
--   picks rows older than one minute that are still unsent, so nothing goes out twice.
-- =====================================================================================
do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_net') then
    create extension if not exists pg_net;
  end if;
end;
$$;

alter table public.notifications drop constraint if exists notifications_kind_check;
alter table public.notifications add constraint notifications_kind_check check (kind in (
  'verification_approved', 'verification_rejected', 'payment_approved', 'payment_rejected',
  'tournament_bracket_ready', 'match_resolved', 'support_reply', 'announcement',
  'gift', 'account_notice', 'tournament_reminder'
));

create or replace function public.notification_category(p_kind text)
returns text
language sql
immutable
set search_path = ''
as $$
  select case
    when p_kind in ('tournament_bracket_ready', 'match_resolved', 'tournament_reminder') then 'tournaments'
    when p_kind in ('support_reply') then 'support'
    when p_kind in ('announcement') then 'announcements'
    when p_kind in ('follow') then 'social'
    else 'account'
  end;
$$;

-- The 022 guard must only limit players: server jobs (no signed-in user) mark rows as pushed.
create or replace function public.notifications_player_update_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if (select auth.uid()) is null or public.is_admin() then
    return new;
  end if;
  if new.user_id is distinct from old.user_id
     or new.kind is distinct from old.kind
     or new.title is distinct from old.title
     or new.body is distinct from old.body
     or new.route is distinct from old.route
     or new.push_sent_at is distinct from old.push_sent_at
     or new.created_at is distinct from old.created_at then
    raise exception 'only read status can be changed' using errcode = 'insufficient_privilege';
  end if;
  return new;
end;
$$;

create or replace function public.queue_tournament_reminders(p_now timestamptz default now())
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count integer;
begin
  with due as (
    select t.id, t.title, t.starts_at
    from public.tournaments t
    where t.deleted_at is null
      and t.status in ('registration', 'in_progress')
      and t.starts_at > p_now
      and t.starts_at <= p_now + interval '70 minutes'
  ),
  players as (
    select distinct d.id as tournament_id, d.title, d.starts_at, u.user_id
    from due d
    join public.tournament_registrations r on r.tournament_id = d.id and r.status = 'registered'
    cross join lateral (
      select r.user_id
      union
      select x from unnest(coalesce(r.roster, '{}')) as x
    ) u(user_id)
    where u.user_id is not null
  ),
  inserted as (
    insert into public.notifications (user_id, kind, title, body, route)
    select p.user_id, 'tournament_reminder',
      jsonb_build_object('ar', 'البطولة هتبدأ قريب ⏰', 'en', 'Tournament starts soon ⏰'),
      jsonb_build_object(
        'ar', '«' || coalesce(p.title ->> 'ar', p.title ->> 'en') || '» بتبدأ خلال ساعة. اتأكد إنك جاهز.',
        'en', '"' || coalesce(p.title ->> 'en', p.title ->> 'ar') || '" starts within an hour. Get ready.'),
      '/tournaments/' || p.tournament_id
    from players p
    where not exists (
      select 1 from public.notifications n
      where n.user_id = p.user_id and n.kind = 'tournament_reminder' and n.route = '/tournaments/' || p.tournament_id
    )
    returning 1
  )
  select count(*) into v_count from inserted;
  return v_count;
end;
$$;
revoke all on function public.queue_tournament_reminders(timestamptz) from public, anon, authenticated;

create or replace function public.deliver_pending_pushes(p_limit integer default 300)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_ids uuid[];
  v_messages jsonb;
  v_has_net boolean := to_regproc('net.http_post') is not null;
begin
  select array_agg(n.id) into v_ids
  from (
    select id from public.notifications
    where push_sent_at is null
      and created_at < now() - interval '1 minute'
      and created_at > now() - interval '30 minutes'
    order by created_at
    limit least(greatest(coalesce(p_limit, 300), 1), 1000)
    for update skip locked
  ) n;
  if v_ids is null then
    return 0;
  end if;

  select coalesce(jsonb_agg(jsonb_build_object(
           'to', t.expo_push_token,
           'title', case when t.locale = 'en' then n.title ->> 'en' else coalesce(n.title ->> 'ar', n.title ->> 'en') end,
           'body', case when t.locale = 'en' then n.body ->> 'en' else coalesce(n.body ->> 'ar', n.body ->> 'en') end,
           'sound', 'default',
           'channelId', 'default',
           'data', jsonb_build_object('kind', n.kind, 'route', n.route)
         )), '[]'::jsonb)
    into v_messages
  from public.notifications n
  join public.push_tokens t on t.user_id = n.user_id and t.enabled
  where n.id = any (v_ids)
    and public.push_allowed(n.user_id, n.kind);

  -- Mark first: a row is never sent twice even if the HTTP call is retried.
  update public.notifications set push_sent_at = now() where id = any (v_ids);

  if v_has_net and jsonb_array_length(v_messages) > 0 then
    -- Expo accepts up to 100 messages per request.
    perform net.http_post(
      url := 'https://exp.host/--/api/v2/push/send',
      body := chunk,
      headers := '{"Content-Type": "application/json", "Accept": "application/json"}'::jsonb
    )
    from (
      select jsonb_agg(m) as chunk
      from (select m, (row_number() over () - 1) / 100 as grp from jsonb_array_elements(v_messages) m) s
      group by grp
    ) chunks;
  end if;
  return jsonb_array_length(v_messages);
end;
$$;
revoke all on function public.deliver_pending_pushes(integer) from public, anon, authenticated;

do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    if exists (select 1 from cron.job where jobname = 'tournament-reminders') then
      perform cron.unschedule('tournament-reminders');
    end if;
    perform cron.schedule('tournament-reminders', '*/10 * * * *', 'select public.queue_tournament_reminders()');
    if exists (select 1 from cron.job where jobname = 'deliver-pushes') then
      perform cron.unschedule('deliver-pushes');
    end if;
    perform cron.schedule('deliver-pushes', '* * * * *', 'select public.deliver_pending_pushes()');
  end if;
end;
$$;
