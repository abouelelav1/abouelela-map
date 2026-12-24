-- =====================================================================================
-- 040: Account deletion removes uploaded files too (ROADMAP 7.6)
--
-- delete_my_account() removed the database rows but left the player's photo, verification screenshots
-- and match evidence in storage. Files can only be removed through the Storage API, so deletion is:
--   1. begin_account_deletion()  runs the same checks, ends the seasonal verification and opens a
--                                15-minute window in which the player may remove their own files;
--   2. the client removes the files;
--   3. delete_my_account()       refuses while any file is left.
-- Evidence cannot be removed during a running tournament: step 1 refuses.
-- =====================================================================================
create table public.account_deletions (
  user_id uuid primary key references auth.users (id) on delete cascade,
  started_at timestamptz not null default now()
);
alter table public.account_deletions enable row level security;
revoke all on public.account_deletions from anon, authenticated;

create or replace function public._account_deletion_check(p_user uuid, p_confirm text)
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if p_user is null then
    raise exception 'sign in required' using errcode = 'insufficient_privilege';
  end if;
  if p_confirm is distinct from 'DELETE' then
    raise exception 'confirmation required' using errcode = 'check_violation', hint = 'confirm_required';
  end if;
  if exists (select 1 from public.admin_roles where user_id = p_user) then
    raise exception 'admin accounts are removed by another admin' using errcode = 'check_violation', hint = 'admin_account';
  end if;
  if exists (
    select 1 from public.teams t
    where t.captain_id = p_user and t.deleted_at is null
      and exists (select 1 from public.team_members m where m.team_id = t.id and m.user_id <> p_user)
  ) then
    raise exception 'transfer or disband your team first' using errcode = 'check_violation', hint = 'team_captain';
  end if;
  if exists (
    select 1 from public.tournament_registrations r
    join public.tournaments t on t.id = r.tournament_id
    where (r.user_id = p_user or p_user = any (r.roster))
      and r.status = 'registered'
      and t.status in ('registration', 'in_progress')
  ) then
    raise exception 'withdraw from running tournaments first' using errcode = 'check_violation', hint = 'active_tournament';
  end if;
end;
$$;
revoke all on function public._account_deletion_check(uuid, text) from public, anon, authenticated;

create or replace function public.begin_account_deletion(p_confirm text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
begin
  perform public._account_deletion_check(v_user, p_confirm);
  -- Stopping halfway must not leave a verified badge without its proof.
  update public.player_verifications set expires_at = now(), updated_at = now()
    where user_id = v_user and status = 'approved' and expires_at > now();
  insert into public.account_deletions (user_id) values (v_user)
    on conflict (user_id) do update set started_at = now();
end;
$$;
revoke all on function public.begin_account_deletion(text) from public, anon;
grant execute on function public.begin_account_deletion(text) to authenticated;

create or replace function public.is_deleting_account()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.account_deletions
                 where user_id = (select auth.uid()) and started_at > now() - interval '15 minutes');
$$;
revoke all on function public.is_deleting_account() from public, anon;
grant execute on function public.is_deleting_account() to authenticated;

create policy "private evidence: owner delete with account" on storage.objects for delete to authenticated
  using (
    bucket_id in ('verification-screenshots', 'payment-receipts', 'match-evidence')
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and (select public.is_deleting_account())
  );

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
    where o.bucket_id in ('avatars', 'verification-screenshots', 'payment-receipts', 'match-evidence')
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
revoke all on function public.delete_my_account(text) from public, anon;
grant execute on function public.delete_my_account(text) to authenticated;
