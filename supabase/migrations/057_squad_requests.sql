-- =====================================================================================
-- 057: Joining a squad from the app (owner request 2026-12-25)
--
-- Before, a "looking for" post only led to the player's card, and joining needed the invite code by hand.
--   * On a team's post a verified player applies; the captain accepts and the player is in the team.
--   * On a player's post a captain invites him to one of his teams; the player accepts.
--   * After "accepted" both sides see each other's in-game ID and server, not before.
--   * A post lives 2 days (was 7) and its owner can renew it. When it closes, whoever is waiting is told.
--   * Requests are written only by these functions. Blocks, mutes, suspension and a daily limit apply.
-- =====================================================================================
create table public.lfg_requests (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.lfg_posts (id) on delete cascade,
  team_id uuid not null references public.teams (id) on delete cascade,
  -- Who joins the team if the answer is yes: the sender on a team's post, the receiver on a player's post.
  player_id uuid not null references auth.users (id) on delete cascade,
  from_user uuid not null references auth.users (id) on delete cascade,
  to_user uuid not null references auth.users (id) on delete cascade,
  message text check (message is null or char_length(message) <= 200),
  status text not null default 'pending' check (status in ('pending', 'accepted', 'declined', 'withdrawn', 'closed')),
  created_at timestamptz not null default now(),
  decided_at timestamptz,
  check (from_user <> to_user and player_id in (from_user, to_user))
);
-- One request per player and post; a declined one is not sent again.
create unique index lfg_requests_once_idx on public.lfg_requests (post_id, from_user) where status <> 'withdrawn';
create index lfg_requests_to_idx on public.lfg_requests (to_user, created_at desc);
create index lfg_requests_from_idx on public.lfg_requests (from_user, created_at desc);
create index lfg_requests_team_idx on public.lfg_requests (team_id);
create index lfg_requests_player_idx on public.lfg_requests (player_id);

alter table public.lfg_requests enable row level security;
create policy "lfg_requests: own read" on public.lfg_requests for select to authenticated
  using ((select auth.uid()) in (from_user, to_user));
revoke all on public.lfg_requests from anon;
revoke insert, update, delete, truncate on public.lfg_requests from authenticated;

create trigger lfg_requests_block_suspended before insert or update on public.lfg_requests
  for each row execute function public.block_suspended_actor();
create trigger lfg_requests_posting_new before insert on public.lfg_requests
  for each row execute function public.posting_guard('lfg_request', '20');

-- Posts live 2 days -------------------------------------------------------------------
alter table public.lfg_posts alter column expires_at set default now() + interval '2 days';

create or replace function public.lfg_posts_guard()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_verification public.player_verifications;
begin
  if new.deleted_at is not null and tg_op = 'UPDATE' then
    return new; -- soft delete is always allowed for the owner
  end if;
  v_verification := public.active_verification(new.user_id);
  if v_verification.id is null then
    raise exception 'active seasonal verification required' using errcode = 'insufficient_privilege';
  end if;
  -- Trusted numbers come from the verified screenshot, not from the form.
  new.server_id := v_verification.mlbb_server_id;
  new.total_matches := v_verification.total_matches;
  if (tg_op = 'INSERT' or new.expires_at is distinct from old.expires_at) and new.expires_at > now() + interval '2 days' then
    new.expires_at := now() + interval '2 days';
  end if;
  if new.team_id is not null and not public.is_team_captain(new.team_id, new.user_id) then
    raise exception 'only the team captain can post for the team' using errcode = 'insufficient_privilege';
  end if;
  -- A new post, or an ended one that comes back.
  if (tg_op = 'INSERT' or (old.expires_at <= now() and new.expires_at > now()) or old.deleted_at is not null) and (
    select count(*) from public.lfg_posts
    where user_id = new.user_id and id <> new.id and deleted_at is null and expires_at > now()
  ) >= 3 then
    raise exception 'active LFG post limit reached (3)' using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

create or replace function public.renew_lfg_post(p_post uuid)
returns timestamptz
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_until timestamptz;
begin
  update public.lfg_posts set expires_at = now() + interval '2 days', updated_at = now()
    where id = p_post and user_id = (select auth.uid()) and deleted_at is null
      and expires_at > now() - interval '7 days'
    returning expires_at into v_until;
  if v_until is null then
    raise exception 'lfg post not available' using errcode = 'no_data_found';
  end if;
  return v_until;
end;
$$;

-- Requests ------------------------------------------------------------------------------
create or replace function public._lfg_actor()
returns uuid
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_me uuid := (select auth.uid());
begin
  if v_me is null then
    raise exception 'sign in required' using errcode = 'insufficient_privilege';
  end if;
  if public.is_user_suspended(v_me) then
    raise exception 'account suspended' using errcode = 'insufficient_privilege';
  end if;
  return v_me;
end;
$$;

create or replace function public._lfg_team_open(p_team public.teams, p_player uuid)
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if p_team.id is null or p_team.deleted_at is not null then
    raise exception 'team not found' using errcode = 'no_data_found';
  end if;
  if public.is_team_member(p_team.id, p_player) then
    raise exception 'already a member of this team' using errcode = 'unique_violation';
  end if;
  if (select count(*) from public.team_members where team_id = p_team.id) >= p_team.max_members then
    raise exception 'team is full' using errcode = 'check_violation';
  end if;
end;
$$;

-- p_team is used on a player's post only: the caller's team he is invited to.
create or replace function public.send_lfg_request(p_post uuid, p_team uuid default null, p_message text default null)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me uuid := public._lfg_actor();
  v_post public.lfg_posts;
  v_team public.teams;
  v_player uuid;
  v_check public.player_verifications;
  v_name text;
  v_id uuid;
begin
  select * into v_post from public.lfg_posts where id = p_post and deleted_at is null and expires_at > now() for share;
  -- A blocked player gets the same answer as for a post that ended.
  if v_post.id is null or public.is_blocked_with(v_post.user_id) then
    raise exception 'lfg post not available' using errcode = 'no_data_found';
  end if;
  if v_post.user_id = v_me then
    raise exception 'this is your own post' using errcode = 'check_violation';
  end if;
  v_check := public.active_verification(v_me);
  if v_check.id is null then
    raise exception 'active seasonal verification required' using errcode = 'insufficient_privilege';
  end if;

  if v_post.kind = 'team_looking_for_player' then
    v_player := v_me;
    select * into v_team from public.teams where id = v_post.team_id;
    if v_check.total_matches < v_post.min_total_matches then
      raise exception 'not enough verified matches' using errcode = 'check_violation';
    end if;
  else
    v_player := v_post.user_id;
    if p_team is null or not public.is_team_captain(p_team, v_me) then
      raise exception 'only the team captain can invite' using errcode = 'insufficient_privilege';
    end if;
    select * into v_team from public.teams where id = p_team;
  end if;
  perform public._lfg_team_open(v_team, v_player);

  insert into public.lfg_requests (post_id, team_id, player_id, from_user, to_user, message)
    values (v_post.id, v_team.id, v_player, v_me, v_post.user_id, nullif(btrim(p_message), ''))
    on conflict (post_id, from_user) where status <> 'withdrawn' do nothing
    returning id into v_id;
  if v_id is null then
    raise exception 'request already sent' using errcode = 'unique_violation';
  end if;

  select coalesce(nullif(btrim(display_name), ''), 'Player') into v_name from public.profiles where id = v_me;
  insert into public.notifications (user_id, kind, title, body, route) values (v_post.user_id, 'account_notice',
    case when v_player = v_me then jsonb_build_object('ar', 'لاعب عايز ينضم لتيمك', 'en', 'A player wants to join your team')
         else jsonb_build_object('ar', 'جالك دعوة لتيم', 'en', 'You are invited to a team') end,
    case when v_player = v_me then jsonb_build_object('ar', 'اللاعب ' || v_name || ' قدّم على ' || v_team.name || '. شوف بياناته ورد عليه.',
                                                      'en', v_name || ' applied to ' || v_team.name || '. See the details and answer.')
         else jsonb_build_object('ar', 'الكابتن ' || v_name || ' بيدعوك لتيم ' || v_team.name || '.',
                                 'en', v_name || ' invites you to ' || v_team.name || '.') end,
    '/lfg/requests');
  return v_id;
end;
$$;

create or replace function public.answer_lfg_request(p_request uuid, p_accept boolean)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me uuid := public._lfg_actor();
  r public.lfg_requests;
  v_post public.lfg_posts;
  v_team public.teams;
  v_name text;
begin
  -- The post is locked first, everywhere, so two answers on one post wait for each other.
  select p.* into v_post from public.lfg_requests q join public.lfg_posts p on p.id = q.post_id
    where q.id = p_request and q.to_user = v_me for update of p;
  select * into r from public.lfg_requests where id = p_request and to_user = v_me for update;
  if r.id is null then
    raise exception 'request not found' using errcode = 'no_data_found';
  end if;
  if r.status <> 'pending' then
    raise exception 'request already answered' using errcode = 'check_violation';
  end if;

  if coalesce(p_accept, false) then
    if v_post.deleted_at is not null or v_post.expires_at <= now() then
      raise exception 'lfg post not available' using errcode = 'no_data_found';
    end if;
    select * into v_team from public.teams where id = r.team_id for update;
    perform public._lfg_team_open(v_team, r.player_id);
    if v_team.captain_id <> (case when r.player_id = r.from_user then r.to_user else r.from_user end) then
      raise exception 'the captain has changed' using errcode = 'check_violation';
    end if;
    if not public.has_active_verification(r.player_id) then
      raise exception 'active seasonal verification required' using errcode = 'insufficient_privilege';
    end if;
    if public.is_user_suspended(r.from_user) then
      raise exception 'request not found' using errcode = 'no_data_found';
    end if;
    insert into public.team_members (team_id, user_id, member_role) values (r.team_id, r.player_id, 'member');
  end if;
  update public.lfg_requests set status = case when coalesce(p_accept, false) then 'accepted' else 'declined' end, decided_at = now()
    where id = r.id;

  select name into v_name from public.teams where id = r.team_id;
  insert into public.notifications (user_id, kind, title, body, route) values (r.from_user, 'account_notice',
    case when not coalesce(p_accept, false) then jsonb_build_object('ar', 'طلبك متقبلش', 'en', 'Your request was not accepted')
         when r.player_id = r.from_user then jsonb_build_object('ar', 'اتقبلت في التيم', 'en', 'You are in the team')
         else jsonb_build_object('ar', 'اللاعب وافق على دعوتك', 'en', 'The player accepted your invite') end,
    case when not coalesce(p_accept, false) then jsonb_build_object('ar', 'طلبك مع تيم ' || v_name || ' متقبلش المرة دي. فيه إعلانات تانية مستنياك.',
                                                                    'en', 'Your request with ' || v_name || ' was not accepted this time. There are other posts.')
         else jsonb_build_object('ar', 'بقيتوا مع بعض في ' || v_name || '. رقم اللعبة والسيرفر ظاهرين دلوقتي في الطلبات.',
                                 'en', 'You are now together in ' || v_name || '. The in-game ID and server are in your requests.') end,
    '/lfg/requests');

  -- The place is taken: the post goes, and the trigger below tells whoever is still waiting.
  if coalesce(p_accept, false) then
    update public.lfg_posts set deleted_at = now(), updated_at = now() where id = r.post_id;
  end if;
  return case when coalesce(p_accept, false) then 'accepted' else 'declined' end;
end;
$$;

create or replace function public.withdraw_lfg_request(p_request uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.lfg_requests set status = 'withdrawn', decided_at = now()
    where id = p_request and from_user = public._lfg_actor() and status = 'pending';
  if not found then
    raise exception 'request not found' using errcode = 'no_data_found';
  end if;
end;
$$;

-- A closed post answers everyone who is still waiting on it.
create or replace function public.lfg_posts_close_requests()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  with closed as (
    update public.lfg_requests set status = 'closed', decided_at = now()
      where post_id = new.id and status = 'pending' returning from_user)
  insert into public.notifications (user_id, kind, title, body, route)
    select from_user, 'account_notice', jsonb_build_object('ar', 'الإعلان اتقفل', 'en', 'The post is closed'),
      jsonb_build_object('ar', 'الإعلان اللي قدمت عليه اتقفل قبل الرد عليك. دوّر على إعلان تاني.', 'en', 'The post you answered closed before a reply. Look for another one.'), '/lfg'
    from closed;
  return null;
end;
$$;
create trigger lfg_posts_close_requests_trg after update of deleted_at on public.lfg_posts
  for each row when (old.deleted_at is null and new.deleted_at is not null) execute function public.lfg_posts_close_requests();

-- A block ends what is open between the two, without a message.
create or replace function public.user_blocks_close_requests()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.lfg_requests set status = 'closed', decided_at = now()
    where status = 'pending' and ((from_user = new.blocker_id and to_user = new.blocked_id) or (from_user = new.blocked_id and to_user = new.blocker_id));
  return null;
end;
$$;
create trigger user_blocks_close_requests_trg after insert on public.user_blocks
  for each row execute function public.user_blocks_close_requests();

-- Both lists of the requests screen. The other side's in-game ID comes only with an accepted request.
create or replace function public.my_lfg_requests()
returns table (
  id uuid, post_id uuid, incoming boolean, joins_me boolean, status text, message text, created_at timestamptz, post_live boolean,
  team_id uuid, team_name text, team_tag text,
  other_name text, other_number bigint, other_avatar text, other_rank text, other_matches integer, other_roles text[], other_heroes text[],
  other_game_id text, other_server_id text)
language sql
stable
security definer
set search_path = ''
as $$
  select r.id, r.post_id, r.to_user = me.id, r.player_id = me.id, r.status, r.message, r.created_at,
    l.deleted_at is null and l.expires_at > now(),
    t.id, t.name, t.tag,
    p.display_name, case when public.can_view_profile(p.id) then p.player_number end, p.avatar_url, p.in_game_rank,
    v.total_matches, v.preferred_roles, v.favorite_hero_ids,
    case when r.status = 'accepted' then v.mlbb_player_id end, case when r.status = 'accepted' then v.mlbb_server_id end
  from (select (select auth.uid()) as id) me
  join public.lfg_requests r on me.id in (r.from_user, r.to_user)
  join public.lfg_posts l on l.id = r.post_id
  join public.teams t on t.id = r.team_id
  join public.profiles p on p.id = case when r.to_user = me.id then r.from_user else r.to_user end
  left join lateral public.active_verification(p.id) v on true
  where r.status <> 'withdrawn' and not public.is_blocked_with(p.id)
  order by (r.status = 'pending') desc, r.created_at desc
  limit 100;
$$;

revoke all on function public._lfg_actor(), public._lfg_team_open(public.teams, uuid), public.lfg_posts_close_requests(),
  public.user_blocks_close_requests() from public, anon, authenticated;
revoke all on function public.renew_lfg_post(uuid), public.send_lfg_request(uuid, uuid, text), public.answer_lfg_request(uuid, boolean),
  public.withdraw_lfg_request(uuid), public.my_lfg_requests() from public, anon;
grant execute on function public.renew_lfg_post(uuid), public.send_lfg_request(uuid, uuid, text), public.answer_lfg_request(uuid, boolean),
  public.withdraw_lfg_request(uuid), public.my_lfg_requests() to authenticated;

-- Requests are kept 60 days.
do $cron$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('lfg-requests-purge', '55 3 * * *', 'delete from public.lfg_requests where created_at < now() - interval ''60 days''');
  end if;
end;
$cron$;
