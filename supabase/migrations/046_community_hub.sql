-- =====================================================================================
-- 046: Community hub (ROADMAP 6.4 and 6.7)
--
--   1. community_posts      Comics and memes from players. Nothing is public before an admin approves it.
--   2. Interactions         Like, view and share: one of each per signed-in player, so the counters are
--                           real people. Counted by the server; the app cannot set a number.
--   3. Comments             Only on approved posts. Blocks hide both sides.
--   4. live_streams         Creators who are live now. An entry ends by itself at live_until.
--   5. youtube_guides       Videos by hero and patch, shown in the hub and on the hero's page.
--   6. Reports and account deletion cover the new content and its files.
-- =====================================================================================

-- 1. Posts -----------------------------------------------------------------------------
create table public.community_posts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  kind text not null check (kind in ('comic', 'meme')),
  body text not null default '' check (char_length(body) <= 300),
  image_path text not null check (image_path ~ ('^' || user_id::text || '/post-[a-z0-9]{12,40}\.(jpg|png|webp)$')),
  image_width integer not null check (image_width between 50 and 12000),
  image_height integer not null check (image_height between 50 and 12000),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected', 'removed')),
  review_note text check (review_note is null or char_length(review_note) <= 200),
  reviewed_by uuid references auth.users (id) on delete set null,
  reviewed_at timestamptz,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  unique (image_path),
  check (status <> 'approved' or published_at is not null)
);
create index community_posts_feed_idx on public.community_posts (published_at desc) where status = 'approved';
create index community_posts_queue_idx on public.community_posts (status, created_at);
create index community_posts_user_idx on public.community_posts (user_id, created_at desc);
create index community_posts_reviewer_idx on public.community_posts (reviewed_by);
alter table public.community_posts enable row level security;
-- Everyone else reads through get_community_feed.
create policy "community_posts: own or admin read" on public.community_posts for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_admin()));
revoke all on public.community_posts from anon;
revoke insert, update, delete, truncate on public.community_posts from authenticated;
create trigger community_posts_posting_new before insert on public.community_posts
  for each row execute function public.posting_guard('community_post', '3');

-- The badge next to a creator's name. No row = player.
create table public.community_roles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  role text not null check (role in ('creator', 'pro', 'coach', 'staff')),
  updated_at timestamptz not null default now()
);
alter table public.community_roles enable row level security;
create policy "community_roles: admin read" on public.community_roles for select to authenticated using ((select public.is_admin()));
revoke all on public.community_roles from anon;
revoke insert, update, delete, truncate on public.community_roles from authenticated;

-- 2. Interactions ----------------------------------------------------------------------
create table public.community_interactions (
  post_id uuid not null references public.community_posts (id) on delete cascade,
  kind text not null check (kind in ('like', 'view', 'share')),
  user_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, kind, user_id)
);
create index community_interactions_user_idx on public.community_interactions (user_id);
alter table public.community_interactions enable row level security;
create policy "community_interactions: own read" on public.community_interactions for select to authenticated using (user_id = (select auth.uid()));
revoke all on public.community_interactions from anon;
revoke insert, update, delete, truncate on public.community_interactions from authenticated;

-- 3. Comments --------------------------------------------------------------------------
create table public.community_comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.community_posts (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  body text not null check (char_length(btrim(body)) between 1 and 300),
  created_at timestamptz not null default now()
);
create index community_comments_post_idx on public.community_comments (post_id, created_at desc);
create index community_comments_user_idx on public.community_comments (user_id);
alter table public.community_comments enable row level security;
create policy "community_comments: own or admin read" on public.community_comments for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_admin()));
revoke all on public.community_comments from anon;
revoke insert, update, delete, truncate on public.community_comments from authenticated;
create trigger community_comments_posting_new before insert on public.community_comments
  for each row execute function public.posting_guard('community_comment', '60');

-- A post the caller may see: approved, author not suspended, no block between them.
create or replace function public._community_visible(p_post uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.community_posts c
    where c.id = p_post and c.status = 'approved'
      and not public.is_user_suspended(c.user_id) and not public.is_blocked_with(c.user_id));
$$;
revoke all on function public._community_visible(uuid) from public, anon, authenticated;

create or replace function public._community_actor()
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
revoke all on function public._community_actor() from public, anon, authenticated;

create or replace function public.get_community_feed(
  p_kind text default null, p_before timestamptz default null, p_limit integer default 10, p_post uuid default null)
returns table (
  id uuid, kind text, body text, image_path text, image_width integer, image_height integer, published_at timestamptz,
  author_name text, author_number bigint, author_avatar text, author_role text, mine boolean, liked boolean,
  likes integer, comments integer, shares integer, views integer)
language sql
stable
security definer
set search_path = ''
as $$
  select c.id, c.kind, c.body, c.image_path, c.image_width, c.image_height, c.published_at,
    p.display_name, case when public.can_view_profile(p.id) then p.player_number end, p.avatar_url,
    coalesce(r.role, 'player'), coalesce(c.user_id = (select auth.uid()), false),
    exists (select 1 from public.community_interactions i where i.post_id = c.id and i.kind = 'like' and i.user_id = (select auth.uid())),
    (select count(*)::int from public.community_interactions i where i.post_id = c.id and i.kind = 'like'),
    (select count(*)::int from public.community_comments m where m.post_id = c.id
       and not public.is_user_suspended(m.user_id) and not public.is_blocked_with(m.user_id)),
    (select count(*)::int from public.community_interactions i where i.post_id = c.id and i.kind = 'share'),
    (select count(*)::int from public.community_interactions i where i.post_id = c.id and i.kind = 'view')
  from public.community_posts c
  join public.profiles p on p.id = c.user_id
  left join public.community_roles r on r.user_id = c.user_id
  where c.status = 'approved'
    and (p_post is null or c.id = p_post)
    and (p_kind is null or c.kind = p_kind)
    and (p_before is null or c.published_at < p_before)
    and not public.is_user_suspended(c.user_id)
    and not public.is_blocked_with(c.user_id)
  order by c.published_at desc
  limit least(greatest(coalesce(p_limit, 10), 1), 30);
$$;
revoke all on function public.get_community_feed(text, timestamptz, integer, uuid) from public;
grant execute on function public.get_community_feed(text, timestamptz, integer, uuid) to anon, authenticated;

create or replace function public.submit_community_post(p_kind text, p_body text, p_image_path text, p_width integer, p_height integer)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me uuid := public._community_actor();
  v_id uuid;
  v_first boolean;
begin
  if not exists (select 1 from storage.objects o where o.bucket_id = 'community-media' and o.name = p_image_path
                 and (storage.foldername(o.name))[1] = v_me::text) then
    raise exception 'image not found' using errcode = 'no_data_found';
  end if;
  v_first := not exists (select 1 from public.community_posts where status = 'pending');
  insert into public.community_posts (user_id, kind, body, image_path, image_width, image_height)
    values (v_me, p_kind, btrim(coalesce(p_body, '')), p_image_path, p_width, p_height)
    returning id into v_id;
  -- One message when the queue stops being empty, not one per post.
  if v_first then
    insert into public.notifications (user_id, kind, title, body, route)
      select a.user_id, 'account_notice', jsonb_build_object('ar', 'محتوى مستني مراجعة', 'en', 'Content is waiting for review'),
        jsonb_build_object('ar', 'لاعب بعت كوميكس للمجتمع. راجعه من لوحة التحكم.', 'en', 'A player sent a comic to the community. Review it in the dashboard.'), null
      from public.admin_roles a;
  end if;
  return v_id;
end;
$$;
revoke all on function public.submit_community_post(text, text, text, integer, integer) from public, anon;
grant execute on function public.submit_community_post(text, text, text, integer, integer) to authenticated;

-- Returns the file to delete. The row goes with its likes and comments.
create or replace function public.delete_my_community_post(p_post uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_path text;
begin
  delete from public.community_posts where id = p_post and user_id = (select auth.uid()) returning image_path into v_path;
  if v_path is null then
    raise exception 'post not found' using errcode = 'no_data_found';
  end if;
  return v_path;
end;
$$;
revoke all on function public.delete_my_community_post(uuid) from public, anon;
grant execute on function public.delete_my_community_post(uuid) to authenticated;

create or replace function public.set_community_like(p_post uuid, p_like boolean)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me uuid := public._community_actor();
begin
  if not public._community_visible(p_post) then
    raise exception 'post not found' using errcode = 'no_data_found';
  end if;
  if coalesce(p_like, false) then
    insert into public.community_interactions (post_id, kind, user_id) values (p_post, 'like', v_me) on conflict do nothing;
  else
    delete from public.community_interactions where post_id = p_post and kind = 'like' and user_id = v_me;
  end if;
  return (select count(*)::int from public.community_interactions where post_id = p_post and kind = 'like');
end;
$$;
revoke all on function public.set_community_like(uuid, boolean) from public, anon;
grant execute on function public.set_community_like(uuid, boolean) to authenticated;

-- Views and shares, one per player and post. The author's own do not count.
create or replace function public.track_community(p_posts uuid[], p_kind text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me uuid := public._community_actor();
begin
  if p_kind is null or p_kind not in ('view', 'share') then
    raise exception 'bad kind' using errcode = 'check_violation';
  end if;
  insert into public.community_interactions (post_id, kind, user_id)
    select c.id, p_kind, v_me from public.community_posts c
    where c.id = any (p_posts[1:50]) and c.status = 'approved' and c.user_id <> v_me
    on conflict do nothing;
end;
$$;
revoke all on function public.track_community(uuid[], text) from public, anon;
grant execute on function public.track_community(uuid[], text) to authenticated;

create or replace function public.get_community_comments(p_post uuid, p_before timestamptz default null, p_limit integer default 30)
returns table (id uuid, body text, created_at timestamptz, author_name text, author_number bigint, author_avatar text, author_role text, mine boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select m.id, m.body, m.created_at, p.display_name, case when public.can_view_profile(p.id) then p.player_number end, p.avatar_url,
    coalesce(r.role, 'player'), coalesce(m.user_id = (select auth.uid()), false)
  from public.community_comments m
  join public.profiles p on p.id = m.user_id
  left join public.community_roles r on r.user_id = m.user_id
  where m.post_id = p_post and public._community_visible(p_post)
    and (p_before is null or m.created_at < p_before)
    and not public.is_user_suspended(m.user_id) and not public.is_blocked_with(m.user_id)
  order by m.created_at desc
  limit least(greatest(coalesce(p_limit, 30), 1), 50);
$$;
revoke all on function public.get_community_comments(uuid, timestamptz, integer) from public;
grant execute on function public.get_community_comments(uuid, timestamptz, integer) to anon, authenticated;

create or replace function public.add_community_comment(p_post uuid, p_body text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me uuid := public._community_actor();
  v_id uuid;
begin
  if not public._community_visible(p_post) then
    raise exception 'post not found' using errcode = 'no_data_found';
  end if;
  insert into public.community_comments (post_id, user_id, body) values (p_post, v_me, btrim(coalesce(p_body, ''))) returning id into v_id;
  return v_id;
end;
$$;
revoke all on function public.add_community_comment(uuid, text) from public, anon;
grant execute on function public.add_community_comment(uuid, text) to authenticated;

create or replace function public.delete_my_community_comment(p_comment uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.community_comments where id = p_comment and user_id = (select auth.uid());
  if not found then
    raise exception 'comment not found' using errcode = 'no_data_found';
  end if;
end;
$$;
revoke all on function public.delete_my_community_comment(uuid) from public, anon;
grant execute on function public.delete_my_community_comment(uuid) to authenticated;

-- Admin decisions. Rejecting or removing needs a reason, and the author is told.
create or replace function public.admin_review_community_post(p_post uuid, p_status text, p_note text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  c public.community_posts;
  v_note text;
begin
  perform public._admin_view_guard();
  select * into c from public.community_posts where id = p_post for update;
  if c.id is null then
    raise exception 'post not found' using errcode = 'no_data_found';
  end if;
  if not ((c.status = 'pending' and p_status in ('approved', 'rejected')) or (c.status = 'approved' and p_status = 'removed')) then
    raise exception 'decision not allowed' using errcode = 'check_violation';
  end if;
  if p_status <> 'approved' then
    v_note := public._admin_reason(p_note);
  end if;
  update public.community_posts
    set status = p_status, review_note = v_note, reviewed_by = (select auth.uid()), reviewed_at = now(),
        published_at = case when p_status = 'approved' then clock_timestamp() else published_at end
    where id = p_post;
  insert into public.notifications (user_id, kind, title, body, route) values (c.user_id, 'account_notice',
    case when p_status = 'approved' then jsonb_build_object('ar', 'الكوميكس بتاعك نزل المجتمع', 'en', 'Your comic is live in the community')
         else jsonb_build_object('ar', 'الكوميكس بتاعك متنشرش', 'en', 'Your comic was not published') end,
    case when p_status = 'approved' then jsonb_build_object('ar', 'اللاعيبة تقدر تشوفه وتتفاعل معاه دلوقتي.', 'en', 'Players can see it and react to it now.')
         else jsonb_build_object('ar', 'السبب: ' || v_note, 'en', 'Reason: ' || v_note) end,
    '/community');
  perform public._admin_audit('update', 'community_posts', p_post::text, jsonb_build_object('status', c.status),
    jsonb_build_object('status', p_status, 'reason', v_note));
end;
$$;
revoke all on function public.admin_review_community_post(uuid, text, text) from public, anon;
grant execute on function public.admin_review_community_post(uuid, text, text) to authenticated;

create or replace function public.admin_set_community_role(p_user_id uuid, p_role text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public._admin_view_guard();
  if not exists (select 1 from public.profiles where id = p_user_id) then
    raise exception 'user not found' using errcode = 'no_data_found';
  end if;
  if p_role = 'player' then
    delete from public.community_roles where user_id = p_user_id;
  else
    insert into public.community_roles (user_id, role) values (p_user_id, p_role)
      on conflict (user_id) do update set role = excluded.role, updated_at = now();
  end if;
  perform public._admin_audit('update', 'community_roles', p_user_id::text, null, jsonb_build_object('role', p_role));
end;
$$;
revoke all on function public.admin_set_community_role(uuid, text) from public, anon;
grant execute on function public.admin_set_community_role(uuid, text) to authenticated;

-- Images: public bucket with names nobody can guess; the app shows only approved ones.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('community-media', 'community-media', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set public = true, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

create or replace function public.can_upload_community_media()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select (select auth.uid()) is not null and not public.is_user_suspended((select auth.uid()))
    and (select count(*) from storage.objects o where o.bucket_id = 'community-media'
           and (storage.foldername(o.name))[1] = (select auth.uid())::text and o.created_at > now() - interval '24 hours') < 10;
$$;
revoke all on function public.can_upload_community_media() from public, anon;
grant execute on function public.can_upload_community_media() to authenticated;

create policy "community media: owner upload" on storage.objects for insert to authenticated
  with check (bucket_id = 'community-media' and (storage.foldername(name))[1] = (select auth.uid())::text and public.can_upload_community_media());
create policy "community media: owner or admin read" on storage.objects for select to authenticated
  using (bucket_id = 'community-media' and ((storage.foldername(name))[1] = (select auth.uid())::text or (select public.is_admin())));
create policy "community media: owner or admin delete" on storage.objects for delete to authenticated
  using (bucket_id = 'community-media' and ((storage.foldername(name))[1] = (select auth.uid())::text or (select public.is_admin())));

-- 4. Live streams ----------------------------------------------------------------------
create table public.live_streams (
  id uuid primary key default gen_random_uuid(),
  creator_name text not null check (char_length(btrim(creator_name)) between 2 and 40),
  avatar_url text check (avatar_url is null or (avatar_url ~ '^https://[^\s]+$' and char_length(avatar_url) <= 500)),
  platform text not null check (platform in ('youtube', 'tiktok', 'twitch', 'facebook', 'kick')),
  stream_url text not null check (char_length(stream_url) <= 500
    and stream_url ~* '^https://([a-z0-9-]+\.)*(youtube\.com|youtu\.be|tiktok\.com|twitch\.tv|facebook\.com|fb\.watch|kick\.com)/[^\s]+$'),
  title text check (title is null or char_length(title) <= 120),
  viewer_count integer check (viewer_count is null or viewer_count >= 0),
  viewers_at timestamptz,
  live_until timestamptz not null default now(),
  sort_order integer not null default 100,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((viewer_count is null) = (viewers_at is null)),
  check (live_until < created_at + interval '10 years')
);
create index live_streams_live_idx on public.live_streams (live_until);
alter table public.live_streams enable row level security;
create policy "live_streams: read live" on public.live_streams for select to anon, authenticated using (live_until > now() or (select public.is_admin()));
create policy "live_streams: admin insert" on public.live_streams for insert to authenticated with check ((select public.is_admin()));
create policy "live_streams: admin update" on public.live_streams for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "live_streams: admin delete" on public.live_streams for delete to authenticated using ((select public.is_admin()));
revoke insert, update, delete, truncate on public.live_streams from anon;
create trigger audit_live_streams after insert or update or delete on public.live_streams for each row execute function public.audit_row_change('id');

-- 5. YouTube guides --------------------------------------------------------------------
-- hero_id is the hero's slug. The game data ships with the app, so there is no foreign key.
create table public.youtube_guides (
  id uuid primary key default gen_random_uuid(),
  video_id text not null unique check (video_id ~ '^[A-Za-z0-9_-]{11}$'),
  title text not null check (char_length(btrim(title)) between 3 and 140),
  channel_name text not null check (char_length(btrim(channel_name)) between 2 and 60),
  hero_id text check (hero_id is null or (hero_id ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(hero_id) <= 64)),
  patch text check (patch is null or patch ~ '^[0-9]+(\.[0-9]+){1,3}$'),
  duration_seconds integer check (duration_seconds is null or duration_seconds between 1 and 86400),
  is_active boolean not null default true,
  sort_order integer not null default 100,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index youtube_guides_hero_idx on public.youtube_guides (hero_id) where is_active;
alter table public.youtube_guides enable row level security;
create policy "youtube_guides: read active" on public.youtube_guides for select to anon, authenticated using (is_active or (select public.is_admin()));
create policy "youtube_guides: admin insert" on public.youtube_guides for insert to authenticated with check ((select public.is_admin()));
create policy "youtube_guides: admin update" on public.youtube_guides for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "youtube_guides: admin delete" on public.youtube_guides for delete to authenticated using ((select public.is_admin()));
revoke insert, update, delete, truncate on public.youtube_guides from anon;
create trigger audit_youtube_guides after insert or update or delete on public.youtube_guides for each row execute function public.audit_row_change('id');

-- 6. Reports and account deletion --------------------------------------------------------
alter table public.content_reports drop constraint content_reports_target_type_check;
alter table public.content_reports add constraint content_reports_target_type_check
  check (target_type in ('player', 'lfg_post', 'team', 'community_post', 'community_comment'));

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
  elsif p_type = 'community_post' and v_target ~* '^[0-9a-f-]{36}$' then
    select c.user_id, jsonb_build_object('name', p.display_name, 'note', c.body, 'image', c.image_path)
      into v_user, v_snapshot
      from public.community_posts c join public.profiles p on p.id = c.user_id where c.id = v_target::uuid and c.status = 'approved';
  elsif p_type = 'community_comment' and v_target ~* '^[0-9a-f-]{36}$' then
    select c.user_id, jsonb_build_object('name', p.display_name, 'note', c.body)
      into v_user, v_snapshot
      from public.community_comments c join public.profiles p on p.id = c.user_id where c.id = v_target::uuid;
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
    elsif r.target_type = 'community_post' then
      update public.community_posts set status = 'removed', review_note = v_note, reviewed_by = (select auth.uid()), reviewed_at = now()
        where id = r.target_id::uuid;
    elsif r.target_type = 'community_comment' then
      delete from public.community_comments where id = r.target_id::uuid;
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

create or replace function public.delete_my_account(p_confirm text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
begin
  perform public._account_deletion_check(v_user, p_confirm);
  if exists (
    select 1 from storage.objects o
    where o.bucket_id in ('avatars', 'verification-screenshots', 'payment-receipts', 'match-evidence', 'community-media')
      and (storage.foldername(o.name))[1] = v_user::text
  ) then
    raise exception 'uploaded files must be removed first' using errcode = 'check_violation', hint = 'files_left';
  end if;

  perform set_config('mobapro.account_deletion', 'on', true);
  -- Teams they captain with nobody else (active or soft-deleted) go with the account.
  delete from public.teams t where t.captain_id = v_user;
  delete from auth.users where id = v_user;
  perform set_config('mobapro.account_deletion', '', true);
end;
$$;
