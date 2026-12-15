-- =====================================================================================
-- 007 — Player profile: safer MLBB account link
-- 1. A verified MLBB link stops being verified the moment its owner edits the IDs
--    (before this, editing a verified account kept the badge).
-- 2. set_my_game_account(): one call to set, change or clear the player's primary
--    (self-reported) MLBB ID + Server ID. Runs as the caller — RLS + the trigger apply.
-- =====================================================================================

create or replace function public.protect_game_account_verification()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    if tg_op = 'INSERT' then
      new.is_verified := false;
      new.verification_note := null;
    else
      if new.is_verified is distinct from old.is_verified
         or new.verification_note is distinct from old.verification_note then
        raise exception 'Only admins can change verification status' using errcode = '42501';
      end if;
      if new.mlbb_user_id is distinct from old.mlbb_user_id or new.server_id is distinct from old.server_id then
        new.is_verified := false;
        new.verification_note := null;
      end if;
    end if;
  end if;
  return new;
end;
$$;

create or replace function public.set_my_game_account(p_mlbb_user_id text, p_server_id text, p_in_game_name text default null)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_id uuid;
  v_mlbb text := nullif(btrim(coalesce(p_mlbb_user_id, '')), '');
  v_server text := nullif(btrim(coalesce(p_server_id, '')), '');
  v_ign text := nullif(btrim(coalesce(p_in_game_name, '')), '');
begin
  if v_uid is null then
    raise exception 'sign in required' using errcode = '28000';
  end if;

  if v_mlbb is null and v_server is null then
    delete from public.game_accounts where user_id = v_uid and is_primary;
    return null;
  end if;
  if v_mlbb is null or v_server is null then
    raise exception 'MLBB ID and Server ID go together' using errcode = '22023';
  end if;

  select id into v_id from public.game_accounts where user_id = v_uid and is_primary;
  if v_id is null then
    insert into public.game_accounts (user_id, mlbb_user_id, server_id, in_game_name, is_primary)
    values (v_uid, v_mlbb, v_server, v_ign, true)
    returning id into v_id;
  else
    update public.game_accounts
      set mlbb_user_id = v_mlbb, server_id = v_server, in_game_name = v_ign, updated_at = now()
      where id = v_id;
  end if;
  return v_id;
end;
$$;

revoke all on function public.set_my_game_account(text, text, text) from public, anon;
grant execute on function public.set_my_game_account(text, text, text) to authenticated;
