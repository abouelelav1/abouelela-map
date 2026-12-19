-- 019: follow / unfollow a player by public player number; audit log for the achievements catalogue.
-- The public card (get_player_card) never exposes profile ids, so the app follows by
-- player number through these two functions. Same rules as the user_follows policies:
-- only as yourself, no self-follow, 500 limit (trigger from 018).

create or replace function public.get_follow_state(p_player_number bigint)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.user_follows f
    join public.profiles p on p.id = f.followee_id
    where f.follower_id = (select auth.uid()) and p.player_number = p_player_number
  );
$$;
revoke all on function public.get_follow_state(bigint) from public, anon;
grant execute on function public.get_follow_state(bigint) to authenticated;

-- Returns the player's follower count after the change.
create or replace function public.set_follow(p_player_number bigint, p_follow boolean)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me uuid := (select auth.uid());
  v_target uuid;
  v_count integer;
begin
  if v_me is null then
    raise exception 'sign in required' using errcode = 'insufficient_privilege';
  end if;
  select id into v_target from public.profiles where player_number = p_player_number;
  if v_target is null then
    raise exception 'player not found' using errcode = 'no_data_found';
  end if;
  if v_target = v_me then
    raise exception 'cannot follow yourself' using errcode = 'check_violation';
  end if;
  if p_follow then
    insert into public.user_follows (follower_id, followee_id) values (v_me, v_target)
      on conflict (follower_id, followee_id) do nothing;
  else
    delete from public.user_follows where follower_id = v_me and followee_id = v_target;
  end if;
  select count(*)::int into v_count from public.user_follows where followee_id = v_target;
  return v_count;
end;
$$;
revoke all on function public.set_follow(bigint, boolean) from public, anon;
grant execute on function public.set_follow(bigint, boolean) to authenticated;

-- Admin edits to the achievements catalogue go to the audit log like other admin content.
drop trigger if exists audit_achievements on public.achievements;
create trigger audit_achievements after insert or update or delete on public.achievements
  for each row execute function public.audit_row_change('id');
