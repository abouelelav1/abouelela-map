-- =====================================================================================
-- 051: Every player can claim a mission
--
-- A wallet reference is unique in the whole table, and the one for missions named the mission and the
-- period but not the player. So the first player to claim a mission each day, week or season got it, and
-- everybody after him got an error. The player's id is now part of the reference.
-- Rows already written keep their old reference; a claim is still refused twice by `claimed_at`.
-- =====================================================================================
create or replace function public.claim_mission_reward(p_mission_id uuid)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
  v_mission public.xp_missions;
  v_row public.user_mission_progress;
  v_period text;
begin
  select * into v_mission from public.xp_missions where id = p_mission_id;
  if v_user is null or v_mission.id is null then
    raise exception 'mission not found' using errcode = 'no_data_found';
  end if;
  v_period := public.mission_period_key(v_mission.cadence);
  select * into v_row from public.user_mission_progress
    where user_id = v_user and mission_id = p_mission_id and period_key = v_period
    for update;
  if v_row.completed_at is null then
    raise exception 'mission is not completed yet' using errcode = 'check_violation';
  end if;
  if v_row.claimed_at is not null then
    raise exception 'reward already claimed' using errcode = 'unique_violation';
  end if;
  update public.user_mission_progress set claimed_at = now(), updated_at = now()
    where user_id = v_user and mission_id = p_mission_id and period_key = v_period;
  if v_mission.xp_reward > 0 or v_mission.coins_reward > 0 then
    perform public.apply_wallet_delta(
      v_user, 'reward', v_mission.coins_reward, v_mission.xp_reward, null,
      'mission:' || p_mission_id::text || ':' || v_period || ':' || v_user::text, 'Mission: ' || v_mission.slug
    );
  end if;
  return v_mission.xp_reward;
end;
$$;
