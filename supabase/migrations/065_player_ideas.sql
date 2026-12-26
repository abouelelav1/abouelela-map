-- =====================================================================================
-- 065: Players send ideas (owner request 2026-12-26)
--
--   An idea, a design, or a skin with the player's name is a support ticket of its own kind, so the answer,
--   the states and the limit of five open tickets are the ones that already work. A picture goes to a private
--   bucket: the player and the team see it, and it goes away with the account.
-- =====================================================================================
alter table public.support_tickets drop constraint support_tickets_category_check;
alter table public.support_tickets add constraint support_tickets_category_check
  check (category in ('account', 'verification', 'payment', 'tournament', 'bug', 'other', 'idea', 'design', 'skin'));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('idea-pictures', 'idea-pictures', false, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

create or replace function public.can_upload_idea_picture()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select (select auth.uid()) is not null and not public.is_user_suspended((select auth.uid()))
    and (select count(*) from storage.objects o where o.bucket_id = 'idea-pictures'
           and (storage.foldername(o.name))[1] = (select auth.uid())::text and o.created_at > now() - interval '24 hours') < 5;
$$;
revoke all on function public.can_upload_idea_picture() from public, anon;
grant execute on function public.can_upload_idea_picture() to authenticated;

create policy "idea pictures: owner upload" on storage.objects for insert to authenticated
  with check (bucket_id = 'idea-pictures' and (storage.foldername(name))[1] = (select auth.uid())::text and public.can_upload_idea_picture());
create policy "idea pictures: owner or admin read" on storage.objects for select to authenticated
  using (bucket_id = 'idea-pictures' and ((storage.foldername(name))[1] = (select auth.uid())::text or (select public.is_admin())));
create policy "idea pictures: owner or admin delete" on storage.objects for delete to authenticated
  using (bucket_id = 'idea-pictures' and ((storage.foldername(name))[1] = (select auth.uid())::text or (select public.is_admin())));

-- As in 046, with the new bucket in the list of files that must go first.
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
    where o.bucket_id in ('avatars', 'verification-screenshots', 'payment-receipts', 'match-evidence', 'community-media', 'idea-pictures')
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
