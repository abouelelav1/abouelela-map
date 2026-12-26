-- MOBA PRO 1.3: migrations 066 and 067 together. Run it ONCE in the Supabase SQL Editor, after the owner agrees.
-- It is one transaction: if anything fails, nothing changes.
begin;

-- =====================================================================================
-- 066: Whole videos are split and read by themselves, and approved moments become lessons
--      (owner request 2026-12-26)
--
--   An admin pastes YouTube links. The function looks at a few seconds every five minutes, reads the game
--   clock, and works out where each game starts and ends. Each game then joins the queue of 061. The queue
--   keeps inside the free quota: it pauses when Gemini says stop and goes on by itself. When a video is done
--   the owners get one notification. Players see only moments of games an admin approved.
-- =====================================================================================
create table public.match_videos (
  id uuid primary key default gen_random_uuid(),
  video_id text not null check (video_id ~ '^[A-Za-z0-9_-]{11}$'),
  title text check (char_length(title) <= 140),
  length integer check (length > 0),
  status text not null default 'queued' check (status in ('queued', 'scan', 'split', 'failed')),
  token uuid not null default gen_random_uuid(),
  interaction_id text,
  -- What was seen at each look: second of the video, kind of picture, game clock.
  samples jsonb not null default '[]'::jsonb,
  batch integer not null default 10 check (batch between 1 and 10),
  games integer,
  model text,
  tries integer not null default 0,
  error text,
  next_at timestamptz,
  called_at timestamptz,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create unique index match_videos_once on public.match_videos (video_id) where deleted_at is null;
create index match_videos_created_by on public.match_videos (created_by);
alter table public.match_videos enable row level security;
create policy match_videos_admin_read on public.match_videos for select to authenticated using ((select public.is_admin()));
revoke all on public.match_videos from anon, authenticated;
grant select (id, video_id, title, length, status, games, tries, error, next_at, created_at, updated_at, deleted_at) on public.match_videos to authenticated;

-- Quota: when Gemini said stop, and how much video was sent.
alter table public.match_analyses add column next_at timestamptz;
grant select (next_at) on public.match_analyses to authenticated;
create table public.match_ai_usage (
  id bigint generated always as identity primary key,
  seconds integer not null check (seconds >= 0),
  asked_at timestamptz not null default now()
);
create index match_ai_usage_asked on public.match_ai_usage (asked_at);
alter table public.match_ai_usage enable row level security;
create policy match_ai_usage_admin_read on public.match_ai_usage for select to authenticated using ((select public.is_admin()));
revoke all on public.match_ai_usage from anon, authenticated;
grant select on public.match_ai_usage to authenticated;

create or replace function public.match_analysis_tick()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row public.match_analyses;
  v_video public.match_videos;
  v_body jsonb;
begin
  -- Called again and again for three hours with no step forward. Waiting for the quota is not that.
  update public.match_analyses set status = 'failed', error = 'timeout', updated_at = now()
    where status in ('queued', 'draft', 'play') and deleted_at is null and next_at is null and called_at > now() - interval '5 minutes' and updated_at < now() - interval '3 hours';
  update public.match_analyses set status = 'review', error = 'check_failed', interaction_id = null, updated_at = now()
    where status = 'check' and deleted_at is null and next_at is null and called_at > now() - interval '5 minutes' and updated_at < now() - interval '3 hours';
  update public.match_videos set status = 'failed', error = 'timeout', updated_at = now()
    where status in ('queued', 'scan') and deleted_at is null and next_at is null and called_at > now() - interval '5 minutes' and updated_at < now() - interval '3 hours';
  if to_regnamespace('net') is null then
    return;
  end if;
  -- A stop from Gemini is for the whole key, so everything waits.
  if exists (select 1 from public.match_analyses where next_at > now() and deleted_at is null and status in ('queued', 'draft', 'play', 'check'))
    or exists (select 1 from public.match_videos where next_at > now() and deleted_at is null and status in ('queued', 'scan')) then
    return;
  end if;

  -- One at a time: the game in hand, then splitting (cheap), then the next game.
  select * into v_row from public.match_analyses
    where status in ('draft', 'play', 'check') and deleted_at is null order by created_at, game_start limit 1 for update skip locked;
  if not found then
    select * into v_video from public.match_videos
      where status in ('queued', 'scan') and deleted_at is null order by (status = 'queued'), created_at limit 1 for update skip locked;
    if not found then
      select * into v_row from public.match_analyses
        where status = 'queued' and deleted_at is null order by created_at, game_start limit 1 for update skip locked;
      if not found then
        return;
      end if;
    end if;
  end if;
  if coalesce(v_row.called_at, v_video.called_at) > now() - interval '40 seconds' then
    return;
  end if;
  -- The free tier reads 8 hours of YouTube a day; its day starts at midnight in California. An answer already asked for is still fetched.
  if v_row.id is not null and v_row.interaction_id is null
    and (select coalesce(sum(seconds), 0) from public.match_ai_usage where asked_at >= date_trunc('day', now() at time zone 'America/Los_Angeles') at time zone 'America/Los_Angeles') > 7 * 3600 then
    return;
  end if;

  if v_row.id is not null then
    update public.match_analyses set called_at = now(), next_at = null,
        updated_at = case when called_at is null or called_at < now() - interval '10 minutes' then now() else updated_at end where id = v_row.id;
    v_body := jsonb_build_object('id', v_row.id, 'token', v_row.token);
  else
    update public.match_videos set called_at = now(), next_at = null,
        updated_at = case when called_at is null or called_at < now() - interval '10 minutes' then now() else updated_at end where id = v_video.id;
    v_body := jsonb_build_object('id', v_video.id, 'token', v_video.token, 'video', true);
  end if;
  perform net.http_post(
    url := 'https://uerqdkomfleopohkzceb.supabase.co/functions/v1/match-analysis',
    body := v_body,
    headers := '{"Content-Type": "application/json"}'::jsonb,
    timeout_milliseconds := 60000);
end;
$$;

-- As in 061, without the limit per day: the queue itself waits for the quota now.
create or replace function public.admin_add_match_analysis(p_video_id text, p_title text, p_draft_start integer, p_game_start integer, p_game_end integer, p_source_url text default null)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me uuid := public._match_analysis_admin();
  v_id uuid;
begin
  insert into public.match_analyses (video_id, title, draft_start, game_start, game_end, source_url, created_by)
    values (p_video_id, btrim(p_title), p_draft_start, p_game_start, p_game_end, nullif(btrim(p_source_url), ''), v_me)
    returning id into v_id;
  return v_id;
end;
$$;

-- Adds links to the queue. Returns how many were new.
create function public.admin_add_match_videos(p_video_ids text[])
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me uuid := public._match_analysis_admin();
  v_n integer;
begin
  if coalesce(cardinality(p_video_ids), 0) not between 1 and 30 then
    raise exception '1 to 30 videos' using errcode = 'check_violation';
  end if;
  insert into public.match_videos (video_id, created_by, created_at)
    select v, v_me, now() + (n || ' milliseconds')::interval from unnest(p_video_ids) with ordinality t(v, n)
    on conflict (video_id) where deleted_at is null do nothing;
  get diagnostics v_n = row_count;
  return v_n;
end;
$$;

create function public.admin_change_match_video(p_id uuid, p_action text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public._match_analysis_admin();
  if p_action = 'delete' then
    update public.match_videos set deleted_at = now(), updated_at = now() where id = p_id and deleted_at is null;
  elsif p_action = 'retry' then
    update public.match_videos set status = 'queued', samples = '[]', batch = 10, interaction_id = null, tries = 0, error = null, next_at = null, called_at = null, games = null, updated_at = now()
      where id = p_id and deleted_at is null and status in ('failed', 'split');
  else
    raise exception 'unknown action' using errcode = 'check_violation';
  end if;
  if not found then
    raise exception 'not found' using errcode = 'no_data_found';
  end if;
end;
$$;

-- Called by the Edge Function with the games it found. A game that is already in the list is left out.
create function public.match_video_split(p_id uuid, p_games jsonb)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v public.match_videos;
  v_n integer;
begin
  select * into v from public.match_videos where id = p_id and status = 'scan' and deleted_at is null for update;
  if not found then
    raise exception 'not found' using errcode = 'no_data_found';
  end if;
  insert into public.match_analyses (video_id, title, draft_start, game_start, game_end, created_by)
    select v.video_id, left(coalesce(v.title, v.video_id), 125) || ', game ' || g.n, g.draft_start, g.game_start, g.game_end, v.created_by
    from (select ordinality as n, (value ->> 'draft_start')::integer as draft_start, (value ->> 'game_start')::integer as game_start, (value ->> 'game_end')::integer as game_end
          from jsonb_array_elements(p_games) with ordinality) g
    where not exists (select 1 from public.match_analyses a where a.video_id = v.video_id and a.deleted_at is null and a.game_start < g.game_end and a.game_end > g.game_start);
  get diagnostics v_n = row_count;
  update public.match_videos set status = 'split', games = jsonb_array_length(p_games), interaction_id = null, error = null, tries = 0, updated_at = now() where id = p_id;
  return v_n;
end;
$$;

-- One notification for a video, when nothing of it waits any more.
create function public.match_done_notice()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_title text;
  v_ready integer := 0;
  v_failed integer := 0;
begin
  if exists (select 1 from public.match_analyses where video_id = new.video_id and deleted_at is null and status in ('queued', 'draft', 'play', 'check'))
    or exists (select 1 from public.match_videos where video_id = new.video_id and deleted_at is null and status in ('queued', 'scan')) then
    return null;
  end if;
  select count(*) filter (where status = 'review'), count(*) filter (where status = 'failed') into v_ready, v_failed
    from public.match_analyses where video_id = new.video_id and deleted_at is null;
  select title into v_title from public.match_videos where video_id = new.video_id and deleted_at is null;
  v_title := left(coalesce(v_title, new.title, new.video_id), 80);
  insert into public.notifications (user_id, kind, title, body, route)
    select user_id, 'account_notice', jsonb_build_object('ar', 'خلص تحليل الماتش', 'en', 'Match analysis finished'),
      jsonb_build_object(
        'ar', v_title || ': جاهز للمراجعة ' || v_ready || '، وماكملش ' || v_failed || '. افتح "تحليل الماتشات" في لوحة الأدمن.',
        'en', v_title || ': ' || v_ready || ' ready to review, ' || v_failed || ' not finished. Open Match analysis in the dashboard.'), null
    from public.admin_roles where role = 'super_admin';
  return null;
end;
$$;
create trigger match_analyses_done after update of status on public.match_analyses for each row
  when (old.status in ('queued', 'draft', 'play', 'check') and new.status in ('review', 'failed')) execute function public.match_done_notice();
-- A video that gave no new game would otherwise end in silence.
create trigger match_videos_done after update of status on public.match_videos for each row
  when (old.status in ('queued', 'scan') and new.status in ('split', 'failed')) execute function public.match_done_notice();

-- Lessons for players: the moments of approved games, newest game first. `p_hero` keeps the moments that name the hero.
create function public.get_match_lessons(p_hero text default null, p_limit integer default 20, p_offset integer default 0)
returns table (id text, title text, video_id text, at_second integer, game_clock integer, kind text, what text, why text, lesson text, heroes text[])
language sql
stable
security definer
set search_path = ''
as $$
  select a.id || '-' || m.n, a.title, a.video_id,
    greatest(0, a.game_start + coalesce((m.v ->> 't')::integer, (m.v ->> 'at')::integer) - 10),
    (m.v ->> 'at')::integer, m.v ->> 'kind', m.v ->> 'ar', m.v ->> 'why', m.v ->> 'lesson', h.slugs
  from public.match_analyses a
  cross join lateral jsonb_array_elements(case when jsonb_typeof(a.play -> 'moments') = 'array' then a.play -> 'moments' else '[]'::jsonb end) with ordinality m(v, n)
  cross join lateral (
    select coalesce(array_agg(p.v ->> 'slug' order by p.side, p.n), '{}') as slugs from (
      select 1 as side, b.v, b.n from jsonb_array_elements(a.draft -> 'blue' -> 'picks') with ordinality b(v, n)
      union all
      select 2, r.v, r.n from jsonb_array_elements(a.draft -> 'red' -> 'picks') with ordinality r(v, n)
    ) p where p.v ->> 'slug' is not null and position(lower(p.v ->> 'hero') in lower(concat_ws(' ', m.v ->> 'ar', m.v ->> 'why', m.v ->> 'lesson'))) > 0
  ) h
  where a.status = 'approved' and a.deleted_at is null and (m.v ->> 'at')::integer >= 0 and coalesce(m.v ->> 'lesson', '') <> ''
    and (p_hero is null or p_hero = any (h.slugs))
  order by a.reviewed_at desc, a.id, m.n
  limit least(greatest(coalesce(p_limit, 20), 1), 50) offset greatest(coalesce(p_offset, 0), 0);
$$;

revoke all on function public.match_video_split(uuid, jsonb), public.match_done_notice() from public, anon, authenticated;
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'service_role') then
    grant execute on function public.match_video_split(uuid, jsonb) to service_role;
  end if;
end;
$$;
revoke all on function public.admin_add_match_videos(text[]), public.admin_change_match_video(uuid, text) from public, anon;
grant execute on function public.admin_add_match_videos(text[]), public.admin_change_match_video(uuid, text) to authenticated;
revoke all on function public.get_match_lessons(text, integer, integer) from public;
grant execute on function public.get_match_lessons(text, integer, integer) to anon, authenticated;

-- =====================================================================================
-- 067: Live challenges (owner request 2026-12-26)
--
--   While he is live, an admin asks one question or a prediction with two to four choices. Players answer
--   once, before it closes, for free. When the admin gives the right answer, those who had it get Coins.
--   Coins are for the answer, never for watching: YouTube forbids rewards for views (policy III.F.3.c).
-- =====================================================================================
create table public.live_challenges (
  id uuid primary key default gen_random_uuid(),
  question text not null check (char_length(btrim(question)) between 5 and 140),
  options text[] not null check (cardinality(options) between 2 and 4),
  coins integer not null check (coins between 1 and 50),
  closes_at timestamptz not null,
  status text not null default 'open' check (status in ('open', 'settled', 'cancelled')),
  -- The place of the right answer, from 1.
  correct smallint,
  winners integer,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  ended_at timestamptz,
  check ((status = 'settled') = (correct is not null)),
  check (correct is null or correct between 1 and cardinality(options))
);
-- One question at a time, so nobody answers the wrong one.
create unique index live_challenges_one_open on public.live_challenges ((true)) where status = 'open';
create index live_challenges_recent on public.live_challenges (created_at desc);
create index live_challenges_created_by on public.live_challenges (created_by);
create table public.live_challenge_answers (
  challenge_id uuid not null references public.live_challenges (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  choice smallint not null check (choice between 1 and 4),
  answered_at timestamptz not null default now(),
  primary key (challenge_id, user_id)
);
create index live_challenge_answers_user on public.live_challenge_answers (user_id);
alter table public.live_challenges enable row level security;
alter table public.live_challenge_answers enable row level security;
create policy live_challenges_admin_read on public.live_challenges for select to authenticated using ((select public.is_admin()));
create policy live_challenge_answers_admin_read on public.live_challenge_answers for select to authenticated using ((select public.is_admin()));
revoke all on public.live_challenges, public.live_challenge_answers from anon, authenticated;
grant select on public.live_challenges, public.live_challenge_answers to authenticated;
create trigger audit_live_challenges after insert or update or delete on public.live_challenges for each row execute function public.audit_row_change('id');

-- The open question, or the last one for thirty minutes after it ends. How many chose what is told only after it closes.
create function public.get_live_challenge()
returns table (id uuid, question text, options text[], coins integer, status text, seconds_left integer, my_choice smallint, correct smallint, winners integer, counts integer[])
language sql
volatile
security definer
set search_path = ''
as $$
  select c.id, c.question, c.options, c.coins, c.status, greatest(0, ceil(extract(epoch from c.closes_at - now())))::integer,
    (select a.choice from public.live_challenge_answers a where a.challenge_id = c.id and a.user_id = (select auth.uid())),
    c.correct, c.winners,
    case when c.status = 'open' and c.closes_at > now() then null else
      (select array_agg((select count(*)::integer from public.live_challenge_answers a where a.challenge_id = c.id and a.choice = n) order by n) from generate_series(1, cardinality(c.options)) n) end
  from public.live_challenges c
  where c.status = 'open' or (c.ended_at > now() - interval '30 minutes')
  order by (c.status = 'open') desc, c.created_at desc
  limit 1;
$$;

create function public.answer_live_challenge(p_id uuid, p_choice integer)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me uuid := (select auth.uid());
  c public.live_challenges;
begin
  if v_me is null then
    raise exception 'sign in required' using errcode = 'insufficient_privilege', hint = 'signed_out';
  end if;
  if public.is_user_suspended(v_me) then
    raise exception 'account suspended' using errcode = 'insufficient_privilege', hint = 'suspended';
  end if;
  -- Shared lock: settling waits for answers on their way in, and no answer comes in after it.
  select * into c from public.live_challenges where id = p_id for share;
  if not found or c.status <> 'open' or c.closes_at <= now() then
    raise exception 'challenge is closed' using errcode = 'check_violation', hint = 'closed';
  end if;
  if p_choice is null or p_choice not between 1 and cardinality(c.options) then
    raise exception 'unknown choice' using errcode = 'check_violation', hint = 'bad_choice';
  end if;
  insert into public.live_challenge_answers (challenge_id, user_id, choice) values (p_id, v_me, p_choice) on conflict do nothing;
  if not found then
    raise exception 'already answered' using errcode = 'unique_violation', hint = 'answered';
  end if;
end;
$$;

create function public.admin_open_live_challenge(p_question text, p_options text[], p_coins integer, p_minutes integer)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_options text[];
  v_id uuid;
begin
  if not public.is_admin() then
    raise exception 'admins only' using errcode = 'insufficient_privilege';
  end if;
  select array_agg(btrim(o) order by n) into v_options from unnest(p_options) with ordinality u(o, n) where btrim(o) <> '';
  if coalesce(cardinality(v_options), 0) not between 2 and 4 or exists (select 1 from unnest(v_options) o where char_length(o) > 40)
    or (select count(distinct lower(o)) from unnest(v_options) o) <> cardinality(v_options) then
    raise exception 'two to four different choices' using errcode = 'check_violation', hint = 'bad_options';
  end if;
  if p_minutes is null or p_minutes not between 1 and 60 then
    raise exception '1 to 60 minutes' using errcode = 'check_violation', hint = 'bad_minutes';
  end if;
  if exists (select 1 from public.live_challenges where status = 'open') then
    raise exception 'one is still open' using errcode = 'unique_violation', hint = 'still_open';
  end if;
  -- Coins stay earned slowly: ten challenges a day at most.
  if (select count(*) from public.live_challenges where created_at > now() - interval '24 hours' and status <> 'cancelled') >= 10 then
    raise exception 'ten a day' using errcode = 'check_violation', hint = 'daily_limit';
  end if;
  insert into public.live_challenges (question, options, coins, closes_at, created_by)
    values (btrim(p_question), v_options, p_coins, now() + make_interval(mins => p_minutes), (select auth.uid())) returning id into v_id;
  return v_id;
end;
$$;

-- Ends the challenge. With the right answer it pays those who had it; with null it is cancelled and nobody is paid.
create function public.admin_end_live_challenge(p_id uuid, p_correct integer)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  c public.live_challenges;
  v_user uuid;
  v_n integer := 0;
begin
  if not public.is_admin() then
    raise exception 'admins only' using errcode = 'insufficient_privilege';
  end if;
  select * into c from public.live_challenges where id = p_id for update;
  if not found or c.status <> 'open' then
    raise exception 'not open' using errcode = 'no_data_found';
  end if;
  if p_correct is null then
    update public.live_challenges set status = 'cancelled', ended_at = now() where id = p_id;
    return 0;
  end if;
  if p_correct not between 1 and cardinality(c.options) then
    raise exception 'unknown choice' using errcode = 'check_violation', hint = 'bad_choice';
  end if;
  for v_user in select user_id from public.live_challenge_answers where challenge_id = p_id and choice = p_correct order by user_id loop
    perform public.apply_wallet_delta(v_user, 'reward', c.coins, 0, null, 'live:' || p_id::text || ':' || v_user::text, 'Live challenge');
    v_n := v_n + 1;
  end loop;
  update public.live_challenges set status = 'settled', correct = p_correct, winners = v_n, ended_at = now(), closes_at = least(closes_at, now()) where id = p_id;
  return v_n;
end;
$$;

revoke all on function public.get_live_challenge() from public;
grant execute on function public.get_live_challenge() to anon, authenticated;
revoke all on function public.answer_live_challenge(uuid, integer), public.admin_open_live_challenge(text, text[], integer, integer), public.admin_end_live_challenge(uuid, integer) from public, anon;
grant execute on function public.answer_live_challenge(uuid, integer), public.admin_open_live_challenge(text, text[], integer, integer), public.admin_end_live_challenge(uuid, integer) to authenticated;

insert into supabase_migrations.schema_migrations (version, name) values ('066', 'match_queue_lessons'), ('067', 'live_challenges');
commit;
notify pgrst, 'reload schema';
