-- =====================================================================================
-- 063: A second look at match readings (owner approval 2026-12-26)
--
--   After the game is read, Gemini gets each moment again as a short clip in better detail, and the draft for
--   its bans. It says what it really sees and how sure it is. The reviewer chooses which moments to keep.
-- =====================================================================================
alter table public.match_analyses drop constraint match_analyses_status_check;
alter table public.match_analyses add constraint match_analyses_status_check
  check (status in ('queued', 'draft', 'play', 'check', 'review', 'approved', 'rejected', 'failed'));
drop index public.match_analyses_waiting;
create index match_analyses_waiting on public.match_analyses (created_at) where status in ('queued', 'draft', 'play', 'check') and deleted_at is null;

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
  -- The reading itself is there: it can be reviewed without the second look.
  update public.match_analyses set status = 'review', error = 'check_failed', interaction_id = null, updated_at = now()
    where status = 'check' and deleted_at is null and updated_at < now() - interval '3 hours';
  if to_regnamespace('net') is null then
    return;
  end if;
  select * into v_row from public.match_analyses
    where status in ('queued', 'draft', 'play', 'check') and deleted_at is null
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

-- `p_keep`: the places (from 0) of the moments that stay; null keeps all.
drop function public.admin_review_match_analysis(uuid, boolean, text, jsonb);
create function public.admin_review_match_analysis(p_id uuid, p_approve boolean, p_note text, p_draft jsonb default null, p_keep integer[] default null)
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
      play = case when p_keep is null or play is null then play else jsonb_set(play, '{moments}', coalesce(
        (select jsonb_agg(m.value order by m.ordinality) from jsonb_array_elements(play -> 'moments') with ordinality m where (m.ordinality - 1)::integer = any (p_keep)), '[]'::jsonb)) end,
      review_note = nullif(btrim(p_note), ''), reviewed_by = v_me, reviewed_at = now(), updated_at = now()
    where id = p_id and status in ('review', 'approved', 'rejected') and deleted_at is null;
  if not found then
    raise exception 'not ready for review' using errcode = 'no_data_found';
  end if;
end;
$$;
revoke all on function public.admin_review_match_analysis(uuid, boolean, text, jsonb, integer[]) from public, anon;
grant execute on function public.admin_review_match_analysis(uuid, boolean, text, jsonb, integer[]) to authenticated;
