-- =====================================================================================
-- 039: Reports, blocks and player names (ROADMAP 6.1a)
--
--   1. get_player_names()  Players can read only their own profile row, so every other player showed
--                          as "Player" in tournaments, teams and LFG. This returns the display name of
--                          people who take part in something shared, and nothing else about them.
--   2. Blocks              A block works both ways: cards, search, follows and LFG posts disappear.
--   3. Reports             Players report a player, an LFG post or a team. The text is copied into the
--                          report, so editing it afterwards does not hide it. Admins decide.
-- =====================================================================================

-- 1. Blocks table and names ----------------------------------------------------------
create table public.user_blocks (
  blocker_id uuid not null references auth.users (id) on delete cascade,
  blocked_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);
create index user_blocks_blocked_idx on public.user_blocks (blocked_id);
alter table public.user_blocks enable row level security;
create policy "user_blocks: own read" on public.user_blocks for select to authenticated using (blocker_id = (select auth.uid()));
-- Written only by the functions below.
revoke insert, update, delete, truncate on public.user_blocks from anon, authenticated;
revoke all on public.user_blocks from anon;

create or replace function public.is_blocked_with(p_other uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.user_blocks b
    where (b.blocker_id = (select auth.uid()) and b.blocked_id = p_other)
       or (b.blocked_id = (select auth.uid()) and b.blocker_id = p_other));
$$;
revoke all on function public.is_blocked_with(uuid) from public, anon;
grant execute on function public.is_blocked_with(uuid) to authenticated;

create or replace function public.can_view_profile(p_owner uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = p_owner
      and (
        p.id = (select auth.uid())
        or public.is_admin()
        or (not public.is_blocked_with(p.id) and (
              p.profile_visibility = 'public'
              or (p.profile_visibility = 'followers' and exists (
                    select 1 from public.user_follows f where f.follower_id = (select auth.uid()) and f.followee_id = p.id))))
      )
  );
$$;
revoke all on function public.can_view_profile(uuid) from public, anon, authenticated;

create or replace function public.get_player_names(p_ids uuid[])
returns table (id uuid, display_name text, player_number bigint)
language sql
stable
security definer
set search_path = ''
as $$
  select p.id, p.display_name, case when public.can_view_profile(p.id) then p.player_number end
  from public.profiles p
  where p.id = any (p_ids[1:300])
    and (
      p.id = (select auth.uid())
      or exists (select 1 from public.tournament_registrations r join public.tournaments t on t.id = r.tournament_id
                 where (r.user_id = p.id or p.id = any (r.roster)) and t.deleted_at is null and t.status <> 'draft')
      or exists (select 1 from public.team_members m join public.teams t on t.id = m.team_id where m.user_id = p.id and t.deleted_at is null)
      or ((select auth.uid()) is not null
          and exists (select 1 from public.lfg_posts l where l.user_id = p.id and l.deleted_at is null and l.expires_at > now()))
    );
$$;
revoke all on function public.get_player_names(uuid[]) from public;
grant execute on function public.get_player_names(uuid[]) to anon, authenticated;

-- 2. Blocks ----------------------------------------------------------------------------
create or replace function public.set_block(p_player_number bigint, p_block boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me uuid := (select auth.uid());
  v_target uuid;
begin
  if v_me is null then
    raise exception 'sign in required' using errcode = 'insufficient_privilege';
  end if;
  select id into v_target from public.profiles where player_number = p_player_number;
  if v_target is null then
    raise exception 'player not found' using errcode = 'no_data_found';
  end if;
  if v_target = v_me then
    raise exception 'cannot block yourself' using errcode = 'check_violation';
  end if;
  if coalesce(p_block, false) then
    if (select count(*) from public.user_blocks where blocker_id = v_me) >= 500 then
      raise exception 'block limit reached' using errcode = 'check_violation';
    end if;
    insert into public.user_blocks (blocker_id, blocked_id) values (v_me, v_target) on conflict do nothing;
    delete from public.user_follows
      where (follower_id = v_me and followee_id = v_target) or (follower_id = v_target and followee_id = v_me);
  else
    delete from public.user_blocks where blocker_id = v_me and blocked_id = v_target;
  end if;
end;
$$;
revoke all on function public.set_block(bigint, boolean) from public, anon;
grant execute on function public.set_block(bigint, boolean) to authenticated;

create or replace function public.my_blocks()
returns table (player_number bigint, display_name text, blocked_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select p.player_number, p.display_name, b.created_at
  from public.user_blocks b join public.profiles p on p.id = b.blocked_id
  where b.blocker_id = (select auth.uid())
  order by b.created_at desc;
$$;
revoke all on function public.my_blocks() from public, anon;
grant execute on function public.my_blocks() to authenticated;

-- Covers set_follow and direct inserts. "player not found" does not reveal the block.
create or replace function public.user_follows_block_guard()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if exists (select 1 from public.user_blocks b
             where (b.blocker_id = new.follower_id and b.blocked_id = new.followee_id)
                or (b.blocker_id = new.followee_id and b.blocked_id = new.follower_id)) then
    raise exception 'player not found' using errcode = 'no_data_found';
  end if;
  return new;
end;
$$;
revoke all on function public.user_follows_block_guard() from public, anon, authenticated;
create trigger user_follows_block_guard_trg before insert on public.user_follows
  for each row execute function public.user_follows_block_guard();

drop policy "lfg_posts: read live" on public.lfg_posts;
create policy "lfg_posts: read live" on public.lfg_posts for select to authenticated
  using (
    user_id = (select auth.uid()) or public.is_admin()
    or (deleted_at is null and expires_at > now() and not public.is_blocked_with(user_id))
  );

-- 3. Reports ---------------------------------------------------------------------------
create table public.content_reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid references auth.users (id) on delete set null,
  -- Removing an account removes the reports about it, copied text included.
  reported_user_id uuid not null references auth.users (id) on delete cascade,
  target_type text not null check (target_type in ('player', 'lfg_post', 'team')),
  target_id text not null check (char_length(target_id) between 1 and 64),
  reason text not null check (reason in ('harassment', 'hate', 'sexual', 'spam', 'cheating', 'impersonation', 'other')),
  details text check (details is null or char_length(details) <= 500),
  snapshot jsonb not null default '{}'::jsonb,
  status text not null default 'open' check (status in ('open', 'actioned', 'dismissed')),
  resolution_note text check (resolution_note is null or char_length(resolution_note) <= 200),
  resolved_by uuid references auth.users (id) on delete set null,
  resolved_at timestamptz,
  created_at timestamptz not null default now(),
  check ((status = 'open') = (resolved_at is null))
);
create unique index content_reports_one_open_idx on public.content_reports (reporter_id, target_type, target_id) where status = 'open';
create index content_reports_queue_idx on public.content_reports (status, created_at desc);
create index content_reports_user_idx on public.content_reports (reported_user_id);
create index content_reports_resolver_idx on public.content_reports (resolved_by);
alter table public.content_reports enable row level security;
create policy "content_reports: admins read" on public.content_reports for select to authenticated using (public.is_admin());
revoke insert, update, delete, truncate on public.content_reports from anon, authenticated;
revoke all on public.content_reports from anon;

create or replace function public.report_content(p_type text, p_target text, p_reason text, p_details text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me uuid := (select auth.uid());
  v_user uuid;
  v_snapshot jsonb;
  v_target text := btrim(coalesce(p_target, ''));
begin
  if v_me is null then
    raise exception 'sign in required' using errcode = 'insufficient_privilege';
  end if;
  if p_type = 'player' and v_target ~ '^[0-9]{1,15}$' then
    select p.id, jsonb_build_object('name', p.display_name, 'bio', p.bio, 'avatar', p.avatar_url)
      into v_user, v_snapshot from public.profiles p where p.player_number = v_target::bigint;
  elsif p_type = 'lfg_post' and v_target ~* '^[0-9a-f-]{36}$' then
    select l.user_id, jsonb_build_object('note', l.note, 'kind', l.kind, 'name', p.display_name)
      into v_user, v_snapshot
      from public.lfg_posts l join public.profiles p on p.id = l.user_id where l.id = v_target::uuid;
  elsif p_type = 'team' and v_target ~* '^[0-9a-f-]{36}$' then
    select t.captain_id, jsonb_build_object('name', t.name, 'tag', t.tag, 'description', t.description)
      into v_user, v_snapshot from public.teams t where t.id = v_target::uuid and t.deleted_at is null;
  end if;
  if v_user is null then
    raise exception 'content not found' using errcode = 'no_data_found';
  end if;
  if v_user = v_me then
    raise exception 'cannot report yourself' using errcode = 'check_violation';
  end if;
  -- One player's requests wait for each other, so the daily limit holds.
  perform pg_advisory_xact_lock(hashtextextended('report:' || v_me::text, 0));
  if exists (select 1 from public.content_reports
             where reporter_id = v_me and target_type = p_type and target_id = v_target and status = 'open') then
    return; -- already in the queue
  end if;
  if (select count(*) from public.content_reports where reporter_id = v_me and created_at > now() - interval '24 hours') >= 20 then
    raise exception 'report limit reached' using errcode = 'check_violation';
  end if;
  insert into public.content_reports (reporter_id, reported_user_id, target_type, target_id, reason, details, snapshot)
    values (v_me, v_user, p_type, v_target, p_reason, nullif(btrim(p_details), ''), v_snapshot);
end;
$$;
revoke all on function public.report_content(text, text, text, text) from public, anon;
grant execute on function public.report_content(text, text, text, text) to authenticated;

-- Decides every open report about the same thing. p_remove takes the content down: an LFG post is closed;
-- a player's bio and photo are cleared, a team gets a neutral name and tag. Renaming a player and suspensions stay on the user page (super admins).
create or replace function public.admin_resolve_report(p_report_id uuid, p_status text, p_note text, p_remove boolean default false)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  r public.content_reports;
  v_note text;
  v_count integer;
begin
  perform public._admin_view_guard();
  v_note := public._admin_reason(p_note);
  if p_status is null or p_status not in ('actioned', 'dismissed') then
    raise exception 'bad status' using errcode = 'check_violation';
  end if;
  select * into r from public.content_reports where id = p_report_id;
  if r.id is null then
    raise exception 'report not found' using errcode = 'no_data_found';
  end if;
  if r.status <> 'open' then
    raise exception 'report already decided' using errcode = 'check_violation';
  end if;
  if coalesce(p_remove, false) then
    if p_status <> 'actioned' then
      raise exception 'removing content is an action' using errcode = 'check_violation';
    end if;
    if exists (select 1 from public.admin_roles where user_id = r.reported_user_id) and not public.is_super_admin() then
      raise exception 'not allowed' using errcode = 'insufficient_privilege';
    end if;
    if r.target_type = 'lfg_post' then
      update public.lfg_posts set deleted_at = now() where id = r.target_id::uuid and deleted_at is null;
    elsif r.target_type = 'player' then
      update public.profiles set bio = null, avatar_url = null where id = r.reported_user_id;
    else
      -- The team keeps its members and results; only the reported text goes.
      update public.teams
        set name = 'Team ' || upper(substr(md5(id::text), 1, 8)), tag = 'T' || upper(substr(md5(id::text), 1, 4)), description = null
        where id = r.target_id::uuid;
    end if;
  end if;
  update public.content_reports
    set status = p_status, resolution_note = v_note, resolved_by = (select auth.uid()), resolved_at = now()
    where target_type = r.target_type and target_id = r.target_id and status = 'open';
  get diagnostics v_count = row_count;
  perform public._admin_audit('update', 'content_reports', r.id::text, null, jsonb_build_object(
    'op', 'resolve', 'status', p_status, 'removed', coalesce(p_remove, false), 'target', r.target_type || ':' || r.target_id,
    'reports', v_count, 'reason', v_note));
  return v_count;
end;
$$;
revoke all on function public.admin_resolve_report(uuid, text, text, boolean) from public, anon;
grant execute on function public.admin_resolve_report(uuid, text, text, boolean) to authenticated;
