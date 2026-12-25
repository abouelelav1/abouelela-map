-- =====================================================================================
-- 061: Match videos read by Gemini, reviewed by the team (owner request 2026-12-25 / 26)
--
--   An admin gives a public YouTube link with the times of one game. The Edge Function `match-analysis`
--   asks Gemini for the draft first (a short part, in detail) and then for the game (longer, in less detail).
--   The answer waits for review: players see nothing from this table. AI reading is never presented as official data.
--
--   The database calls the function (pg_net) with the row's own secret, so only a row an admin added can
--   spend the Gemini quota. The Gemini key is in the function's secrets and never in the database.
-- =====================================================================================
create table public.match_analyses (
  id uuid primary key default gen_random_uuid(),
  video_id text not null check (video_id ~ '^[A-Za-z0-9_-]{11}$'),
  title text not null check (char_length(btrim(title)) between 3 and 140),
  -- Seconds from the start of the video.
  draft_start integer not null check (draft_start >= 0),
  game_start integer not null,
  game_end integer not null,
  -- Where the draft and the result are written down, to check the AI against.
  source_url text check (source_url is null or (source_url ~ '^https://' and char_length(source_url) <= 500)),
  status text not null default 'queued' check (status in ('queued', 'draft', 'play', 'review', 'approved', 'rejected', 'failed')),
  token uuid not null default gen_random_uuid(),
  interaction_id text,
  draft jsonb,
  play jsonb,
  model text,
  tokens integer not null default 0,
  tries integer not null default 0,
  error text,
  called_at timestamptz,
  review_note text check (char_length(review_note) <= 1000),
  reviewed_by uuid references auth.users (id) on delete set null,
  reviewed_at timestamptz,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  constraint match_analyses_times check (game_start > draft_start and game_end > game_start and game_start - draft_start <= 1200 and game_end - game_start <= 3600)
);
create unique index match_analyses_one_game on public.match_analyses (video_id, game_start) where deleted_at is null;
create index match_analyses_waiting on public.match_analyses (created_at) where status in ('queued', 'draft', 'play') and deleted_at is null;
create index match_analyses_created_by on public.match_analyses (created_by);
create index match_analyses_reviewed_by on public.match_analyses (reviewed_by);

alter table public.match_analyses enable row level security;
create policy match_analyses_admin_read on public.match_analyses for select to authenticated using ((select public.is_admin()));
revoke all on public.match_analyses from anon, authenticated;
-- Everything but the row's secret. Writes go through the functions below.
grant select (id, video_id, title, draft_start, game_start, game_end, source_url, status, draft, play, model, tokens, tries, error,
  review_note, reviewed_by, reviewed_at, created_by, created_at, updated_at, deleted_at) on public.match_analyses to authenticated;

create or replace function public._match_analysis_admin()
returns uuid
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'admins only' using errcode = 'insufficient_privilege';
  end if;
  return (select auth.uid());
end;
$$;

-- Sends the oldest unfinished game to the function. One at a time, to stay inside the free quota.
create or replace function public.match_analysis_tick()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row public.match_analyses;
begin
  update public.match_analyses set status = 'failed', error = 'timeout', updated_at = now()
    where status in ('queued', 'draft', 'play') and deleted_at is null and called_at is not null and updated_at < now() - interval '3 hours';
  if to_regnamespace('net') is null then
    return;
  end if;
  select * into v_row from public.match_analyses
    where status in ('queued', 'draft', 'play') and deleted_at is null
    order by (status = 'queued'), created_at limit 1 for update skip locked;
  if not found or v_row.called_at > now() - interval '40 seconds' then
    return;
  end if;
  update public.match_analyses set called_at = now() where id = v_row.id;
  perform net.http_post(
    url := 'https://uerqdkomfleopohkzceb.supabase.co/functions/v1/match-analysis',
    body := jsonb_build_object('id', v_row.id, 'token', v_row.token),
    headers := '{"Content-Type": "application/json"}'::jsonb,
    timeout_milliseconds := 60000);
end;
$$;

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
  -- The free tier reads 8 hours of YouTube a day.
  if (select coalesce(sum(game_end - draft_start), 0) from public.match_analyses where created_at > now() - interval '1 day') + (p_game_end - p_draft_start) > 7 * 3600 then
    raise exception 'daily limit' using errcode = 'check_violation', hint = 'daily_limit';
  end if;
  insert into public.match_analyses (video_id, title, draft_start, game_start, game_end, source_url, created_by)
    values (p_video_id, btrim(p_title), p_draft_start, p_game_start, p_game_end, nullif(btrim(p_source_url), ''), v_me)
    returning id into v_id;
  perform public.match_analysis_tick();
  return v_id;
end;
$$;

-- Approves or refuses a finished reading. `p_draft` holds the draft with the reviewer's corrections.
create or replace function public.admin_review_match_analysis(p_id uuid, p_approve boolean, p_note text, p_draft jsonb default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me uuid := public._match_analysis_admin();
begin
  if p_draft is not null and (jsonb_typeof(p_draft) <> 'object' or pg_column_size(p_draft) > 20000) then
    raise exception 'bad draft' using errcode = 'check_violation';
  end if;
  update public.match_analyses set status = case when p_approve then 'approved' else 'rejected' end, draft = coalesce(p_draft, draft),
      review_note = nullif(btrim(p_note), ''), reviewed_by = v_me, reviewed_at = now(), updated_at = now()
    where id = p_id and status in ('review', 'approved', 'rejected') and deleted_at is null;
  if not found then
    raise exception 'not ready for review' using errcode = 'no_data_found';
  end if;
end;
$$;

-- Asks again, from the draft.
create or replace function public.admin_retry_match_analysis(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public._match_analysis_admin();
  update public.match_analyses set status = 'queued', interaction_id = null, draft = null, play = null, error = null, tries = 0, called_at = null,
      reviewed_by = null, reviewed_at = null, review_note = null, updated_at = now()
    where id = p_id and status in ('failed', 'rejected', 'review') and deleted_at is null;
  if not found then
    raise exception 'not found' using errcode = 'no_data_found';
  end if;
  perform public.match_analysis_tick();
end;
$$;

create or replace function public.admin_delete_match_analysis(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public._match_analysis_admin();
  update public.match_analyses set deleted_at = now(), updated_at = now() where id = p_id and deleted_at is null;
  if not found then
    raise exception 'not found' using errcode = 'no_data_found';
  end if;
end;
$$;

revoke all on function public._match_analysis_admin(), public.match_analysis_tick() from public, anon, authenticated;
revoke all on function public.admin_add_match_analysis(text, text, integer, integer, integer, text), public.admin_review_match_analysis(uuid, boolean, text, jsonb),
  public.admin_retry_match_analysis(uuid), public.admin_delete_match_analysis(uuid) from public, anon;
grant execute on function public.admin_add_match_analysis(text, text, integer, integer, integer, text), public.admin_review_match_analysis(uuid, boolean, text, jsonb),
  public.admin_retry_match_analysis(uuid), public.admin_delete_match_analysis(uuid) to authenticated;

do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') and exists (select 1 from pg_extension where extname = 'pg_net') then
    if exists (select 1 from cron.job where jobname = 'match-analysis') then perform cron.unschedule('match-analysis'); end if;
    perform cron.schedule('match-analysis', '* * * * *', 'select public.match_analysis_tick()');
  end if;
end;
$$;
