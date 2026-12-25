-- =====================================================================================
-- 056: The community takes any post, not only comics (owner decision 2026-12-25)
--
-- A new kind, 'post': words, a picture, or both, up to 1000 characters. Comics and memes already sent
-- keep their kind. Review before publishing, limits, likes, comments and reports stay as they are.
-- App versions from before this change skip posts of the new kind.
-- =====================================================================================
alter table public.community_posts drop constraint if exists community_posts_kind_check;
alter table public.community_posts drop constraint if exists community_posts_body_check;
alter table public.community_posts alter column kind set default 'post';
alter table public.community_posts alter column image_path drop not null;
alter table public.community_posts alter column image_width drop not null;
alter table public.community_posts alter column image_height drop not null;
alter table public.community_posts
  add constraint community_posts_kind_check check (kind in ('post', 'comic', 'meme')),
  add constraint community_posts_body_check check (char_length(body) <= 1000),
  -- Something to look at: a picture with its size, or at least a few words.
  add constraint community_posts_content_check check (
    (image_path is null) = (image_width is null) and (image_path is null) = (image_height is null)
    and (image_path is not null or char_length(btrim(body)) >= 3));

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
  if p_image_path is not null and not exists (select 1 from storage.objects o where o.bucket_id = 'community-media' and o.name = p_image_path
                 and (storage.foldername(o.name))[1] = v_me::text) then
    raise exception 'image not found' using errcode = 'no_data_found';
  end if;
  v_first := not exists (select 1 from public.community_posts where status = 'pending');
  insert into public.community_posts (user_id, kind, body, image_path, image_width, image_height)
    values (v_me, p_kind, btrim(coalesce(p_body, '')), p_image_path,
      case when p_image_path is not null then p_width end, case when p_image_path is not null then p_height end)
    returning id into v_id;
  -- One message when the queue stops being empty, not one per post.
  if v_first then
    insert into public.notifications (user_id, kind, title, body, route)
      select a.user_id, 'account_notice', jsonb_build_object('ar', 'محتوى مستني مراجعة', 'en', 'Content is waiting for review'),
        jsonb_build_object('ar', 'لاعب بعت منشور للمجتمع. راجعه من لوحة التحكم.', 'en', 'A player sent a post to the community. Review it in the dashboard.'), null
      from public.admin_roles a;
  end if;
  return v_id;
end;
$$;

-- Returns the file to delete, or null when the post had none.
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
  if not found then
    raise exception 'post not found' using errcode = 'no_data_found';
  end if;
  return v_path;
end;
$$;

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
    case when p_status = 'approved' then jsonb_build_object('ar', 'منشورك نزل في المجتمع', 'en', 'Your post is live in the community')
         when p_status = 'removed' then jsonb_build_object('ar', 'منشورك اتشال من المجتمع', 'en', 'Your post was taken down')
         else jsonb_build_object('ar', 'منشورك متنشرش', 'en', 'Your post was not published') end,
    case when p_status = 'approved' then jsonb_build_object('ar', 'اللاعيبة تقدر تشوفه وتتفاعل معاه دلوقتي.', 'en', 'Players can see it and react to it now.')
         else jsonb_build_object('ar', 'السبب: ' || v_note, 'en', 'Reason: ' || v_note) end,
    '/community');
  perform public._admin_audit('update', 'community_posts', p_post::text, jsonb_build_object('status', c.status),
    jsonb_build_object('status', p_status, 'reason', v_note));
end;
$$;
