-- =====================================================================================
-- 055: An account is verified once, with three screenshots (owner decision 2026-12-25)
--
-- Before, a verification lasted 90 days and had one screenshot. Now the player sends his profile (total
-- matches), the main page with his highest rank, and his main heroes, and an approval does not run out.
-- `expires_at` stays, because teams, LFG, tournaments and account deletion all read it: an approval that
-- does not run out ends on 2099-12-31. The two new columns may be empty: app versions from before this
-- change still send one picture, and the reviewer sees which ones are missing.
-- =====================================================================================
alter table public.player_verifications
  add column if not exists screenshot_rank_url text,
  add column if not exists screenshot_heroes_url text;

create or replace function public.player_verifications_guard()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_own text := '^' || new.user_id::text || '/[A-Za-z0-9._-]+$';
begin
  new.status := 'pending';
  new.reviewer_notes := null;
  new.reviewed_by := null;
  new.reviewed_at := null;
  new.verified_at := null;
  new.expires_at := null;
  -- Every screenshot must be the player's own upload in the private bucket (<uid>/<file>).
  if new.screenshot_url !~ v_own
    or coalesce(new.screenshot_rank_url !~ v_own, false)
    or coalesce(new.screenshot_heroes_url !~ v_own, false) then
    raise exception 'screenshot must be uploaded to verification-screenshots/<your id>/' using errcode = 'check_violation';
  end if;
  if cardinality(new.preferred_roles) > 3 or cardinality(new.favorite_hero_ids) > 5 then
    raise exception 'pick up to 3 roles and 5 main heroes' using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

-- Admin: approve a pending request, once and for good (actor = the signed-in admin).
create or replace function public.approve_player_verification(p_verification_id uuid, p_notes text default null)
returns public.player_verifications
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin uuid := (select auth.uid());
  v_row public.player_verifications;
begin
  if not public.is_admin() then
    raise exception 'admins only' using errcode = 'insufficient_privilege';
  end if;
  select * into v_row from public.player_verifications where id = p_verification_id for update;
  if v_row.id is null then
    raise exception 'verification request not found' using errcode = 'no_data_found';
  end if;
  if v_row.status <> 'pending' then
    raise exception 'only pending requests can be approved' using errcode = 'check_violation';
  end if;
  -- One MLBB account can back only one MOBA PRO profile at a time.
  if exists (
    select 1 from public.player_verifications o
    where o.user_id <> v_row.user_id and o.status = 'approved' and o.expires_at > now()
      and o.mlbb_player_id = v_row.mlbb_player_id and o.mlbb_server_id = v_row.mlbb_server_id
  ) then
    raise exception 'this MLBB account is already verified by another player' using errcode = 'unique_violation';
  end if;
  update public.player_verifications
    set status = 'expired', updated_at = now()
    where user_id = v_row.user_id and status = 'approved';
  update public.player_verifications
    set status = 'approved', reviewed_by = v_admin, reviewed_at = now(), verified_at = now(),
        expires_at = timestamptz '2099-12-31 00:00:00+00', reviewer_notes = nullif(btrim(p_notes), ''), updated_at = now()
    where id = p_verification_id
    returning * into v_row;
  perform public.bump_mission_progress(v_row.user_id, 'verify_profile');
  return v_row;
end;
$$;

-- Players who are verified today stay verified.
update public.player_verifications
  set expires_at = timestamptz '2099-12-31 00:00:00+00', updated_at = now()
  where status = 'approved' and expires_at > now();

update public.xp_missions
  set title = '{"ar":"توثيق الحساب","en":"Verified account"}'::jsonb,
      description = '{"ar":"وثّق حسابك في اللعبة مرة واحدة بتلات صور، وشارك في البطولات.","en":"Verify your game account once, with three screenshots, and join tournaments."}'::jsonb
  where slug = 'season-verified-pro';
