-- =====================================================================================
-- 021: Admin user management (ROADMAP 1.8)
--
--   * Search players by number, name, email or id; open a full player file.
--   * Suspend / unsuspend an account (optionally for N days). A suspended player can still
--     sign in, read content and open support tickets (to appeal), but cannot earn, buy,
--     follow, post in LFG, register for tournaments, create teams or publish builds.
--   * Gifts and corrections, super_admin only, all server-side and audited:
--       - add or deduct Coins / XP (kind 'admin_adjustment', idempotent by key, reason required)
--       - grant a cosmetic for free (source 'grant'); revoke a granted / earned one
--         (Google Play purchases are never revoked here: that is a Play refund)
--       - award an achievement (pays its reward once, like a normal unlock)
--       - edit display name / country, clear an abusive avatar
--   * App statistics for the dashboard.
--
-- Coins stay earn-only for players: nothing here sells or cashes out Coins. Admin gifts are
-- recorded as 'admin_adjustment' so they are never confused with earned rewards.
-- =====================================================================================

-- -------------------------------------------------------------------------------------
-- 1. Moderation columns on profiles
-- -------------------------------------------------------------------------------------
alter table public.profiles
  add column if not exists suspended_at timestamptz,
  add column if not exists suspended_until timestamptz,
  add column if not exists suspension_reason text,
  add column if not exists suspended_by uuid references auth.users (id) on delete set null;

alter table public.profiles drop constraint if exists profiles_suspension_reason_len;
alter table public.profiles add constraint profiles_suspension_reason_len
  check (suspension_reason is null or char_length(suspension_reason) between 3 and 300);

create index if not exists profiles_suspended_idx on public.profiles (suspended_at) where suspended_at is not null;
create index if not exists profiles_display_name_lower_idx on public.profiles (lower(display_name));

-- Moderation columns change only through admin_set_suspension (which raises a local flag).
create or replace function public.profiles_moderation_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if (new.suspended_at is distinct from old.suspended_at
      or new.suspended_until is distinct from old.suspended_until
      or new.suspension_reason is distinct from old.suspension_reason
      or new.suspended_by is distinct from old.suspended_by)
     and coalesce(current_setting('mobapro.moderation', true), '') <> 'on' then
    raise exception 'moderation fields are managed by admins' using errcode = 'insufficient_privilege';
  end if;
  return new;
end;
$$;
drop trigger if exists profiles_moderation_guard_trg on public.profiles;
create trigger profiles_moderation_guard_trg
  before update on public.profiles
  for each row execute function public.profiles_moderation_guard();

create or replace function public.is_user_suspended(p_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = p_user_id
      and p.suspended_at is not null
      and (p.suspended_until is null or p.suspended_until > now())
  );
$$;
revoke all on function public.is_user_suspended(uuid) from public, anon;
grant execute on function public.is_user_suspended(uuid) to authenticated;

-- The signed-in player's own status (the app shows a banner and stops actions early).
create or replace function public.my_account_status()
returns table (suspended boolean, suspended_until timestamptz, reason text)
language sql
stable
security definer
set search_path = ''
as $$
  select
    public.is_user_suspended(p.id),
    case when public.is_user_suspended(p.id) then p.suspended_until end,
    case when public.is_user_suspended(p.id) then p.suspension_reason end
  from public.profiles p
  where p.id = (select auth.uid());
$$;
revoke all on function public.my_account_status() from public, anon;
grant execute on function public.my_account_status() to authenticated;

-- Blocks writes made BY a suspended player (admins acting on them are not blocked).
create or replace function public.block_suspended_actor()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := (select auth.uid());
begin
  if v_actor is not null and public.is_user_suspended(v_actor) and not public.is_admin() then
    raise exception 'account suspended' using errcode = 'insufficient_privilege', hint = 'account_suspended';
  end if;
  return new;
end;
$$;

do $$
declare
  t text;
begin
  foreach t in array array[
    'wallet_transactions', 'user_cosmetics', 'user_follows', 'lfg_posts', 'tournament_registrations',
    'teams', 'team_members', 'builds', 'match_disputes', 'user_streaks', 'user_mission_progress'
  ] loop
    if to_regclass('public.' || t) is not null then
      execute format('drop trigger if exists %I on public.%I', t || '_block_suspended', t);
      execute format(
        'create trigger %I before insert or update on public.%I for each row execute function public.block_suspended_actor()',
        t || '_block_suspended', t
      );
    end if;
  end loop;
end;
$$;

-- -------------------------------------------------------------------------------------
-- 2. Gift notifications
-- -------------------------------------------------------------------------------------
alter table public.notifications drop constraint if exists notifications_kind_check;
alter table public.notifications add constraint notifications_kind_check check (kind in (
  'verification_approved',
  'verification_rejected',
  'payment_approved',
  'payment_rejected',
  'tournament_bracket_ready',
  'match_resolved',
  'support_reply',
  'announcement',
  'gift',
  'account_notice'
));

-- -------------------------------------------------------------------------------------
-- 3. Guards and audit helper
-- -------------------------------------------------------------------------------------
create or replace function public._admin_view_guard()
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'not allowed' using errcode = 'insufficient_privilege';
  end if;
end;
$$;

create or replace function public._admin_manage_guard(p_user_id uuid)
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_super_admin() then
    raise exception 'not allowed' using errcode = 'insufficient_privilege';
  end if;
  if p_user_id is null or not exists (select 1 from public.profiles where id = p_user_id) then
    raise exception 'user not found' using errcode = 'no_data_found';
  end if;
end;
$$;

create or replace function public._admin_reason(p_reason text)
returns text
language plpgsql
immutable
set search_path = ''
as $$
declare
  v text := btrim(coalesce(p_reason, ''));
begin
  if char_length(v) < 3 or char_length(v) > 200 then
    raise exception 'a reason (3-200 characters) is required' using errcode = 'check_violation', hint = 'bad_reason';
  end if;
  return v;
end;
$$;

create or replace function public._admin_audit(p_action text, p_table text, p_record text, p_old jsonb, p_new jsonb)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.audit_logs (actor_id, action, table_name, record_id, old_data, new_data)
  values ((select auth.uid()), p_action, p_table, p_record, p_old, p_new);
$$;

revoke all on function public._admin_view_guard() from public, anon, authenticated;
revoke all on function public._admin_manage_guard(uuid) from public, anon, authenticated;
revoke all on function public._admin_reason(text) from public, anon, authenticated;
revoke all on function public._admin_audit(text, text, text, jsonb, jsonb) from public, anon, authenticated;

-- -------------------------------------------------------------------------------------
-- 4. Search and player file (any admin can view)
-- -------------------------------------------------------------------------------------
create or replace function public.admin_search_users(
  p_query text default null,
  p_filter text default 'all',
  p_limit integer default 25,
  p_offset integer default 0
)
returns table (
  user_id uuid,
  player_number bigint,
  display_name text,
  email text,
  country_code text,
  created_at timestamptz,
  last_sign_in_at timestamptz,
  coins integer,
  xp integer,
  level integer,
  is_verified boolean,
  suspended boolean,
  is_admin boolean,
  total_count bigint
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_q text := nullif(btrim(coalesce(p_query, '')), '');
  v_like text;
  v_num bigint;
  v_id uuid;
  v_filter text := coalesce(nullif(p_filter, ''), 'all');
begin
  perform public._admin_view_guard();
  if v_filter not in ('all', 'suspended', 'new', 'verified', 'admins') then
    raise exception 'unknown filter' using errcode = 'check_violation';
  end if;
  if v_q is not null and char_length(v_q) > 100 then
    raise exception 'query too long' using errcode = 'check_violation';
  end if;
  if v_q is not null then
    v_like := '%' || replace(replace(replace(lower(v_q), '\', '\\'), '%', '\%'), '_', '\_') || '%';
    if v_q ~ '^[0-9]{1,15}$' then v_num := v_q::bigint; end if;
    if v_q ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then v_id := v_q::uuid; end if;
  end if;

  return query
  with base as (
    select
      p.id,
      p.player_number,
      p.display_name,
      u.email::text as email,
      p.country_code::text as country_code,
      p.created_at,
      u.last_sign_in_at,
      coalesce(w.coins_balance, 0) as coins,
      coalesce(w.xp_balance, 0) as xp,
      exists (select 1 from public.game_accounts g where g.user_id = p.id and g.is_verified) as verified,
      (p.suspended_at is not null and (p.suspended_until is null or p.suspended_until > now())) as is_suspended,
      exists (select 1 from public.admin_roles ar where ar.user_id = p.id) as admin_flag
    from public.profiles p
    left join auth.users u on u.id = p.id
    left join public.wallets w on w.user_id = p.id
  ),
  filtered as (
    select b.* from base b
    where (
        v_q is null
        or b.player_number = v_num
        or b.id = v_id
        or lower(b.display_name) like v_like escape '\'
        or lower(coalesce(b.email, '')) like v_like escape '\'
      )
      and case v_filter
        when 'suspended' then b.is_suspended
        when 'new' then b.created_at >= now() - interval '7 days'
        when 'verified' then b.verified
        when 'admins' then b.admin_flag
        else true
      end
  )
  select
    f.id, f.player_number, f.display_name, f.email, f.country_code, f.created_at, f.last_sign_in_at,
    f.coins, f.xp, public.player_level(f.xp), f.verified, f.is_suspended, f.admin_flag,
    count(*) over ()
  from filtered f
  order by
    case when v_num is not null and f.player_number = v_num then 0 else 1 end,
    f.created_at desc
  limit least(greatest(coalesce(p_limit, 25), 1), 100)
  offset greatest(coalesce(p_offset, 0), 0);
end;
$$;
revoke all on function public.admin_search_users(text, text, integer, integer) from public, anon;
grant execute on function public.admin_search_users(text, text, integer, integer) to authenticated;

create or replace function public.admin_user_detail(p_user_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_result jsonb;
begin
  perform public._admin_view_guard();
  if not exists (select 1 from public.profiles where id = p_user_id) then
    return null;
  end if;

  select jsonb_build_object(
    'profile', (
      select jsonb_build_object(
        'id', p.id,
        'player_number', p.player_number,
        'display_name', p.display_name,
        'country_code', p.country_code,
        'preferred_locale', p.preferred_locale,
        'avatar_url', p.avatar_url,
        'created_at', p.created_at,
        'email', u.email,
        'last_sign_in_at', u.last_sign_in_at,
        'suspended', public.is_user_suspended(p.id),
        'suspended_at', p.suspended_at,
        'suspended_until', p.suspended_until,
        'suspension_reason', p.suspension_reason,
        'admin_role', (select ar.role from public.admin_roles ar where ar.user_id = p.id)
      )
      from public.profiles p left join auth.users u on u.id = p.id
      where p.id = p_user_id
    ),
    'wallet', (
      select jsonb_build_object(
        'coins', coalesce(w.coins_balance, 0),
        'xp', coalesce(w.xp_balance, 0),
        'level', public.player_level(coalesce(w.xp_balance, 0))
      )
      from (select 1) one left join public.wallets w on w.user_id = p_user_id
    ),
    'streak', (
      select jsonb_build_object('current', s.current_streak, 'longest', s.longest_streak, 'last_check_in', s.last_check_in)
      from public.user_streaks s where s.user_id = p_user_id
    ),
    'game_accounts', coalesce((
      select jsonb_agg(jsonb_build_object(
        'mlbb_user_id', g.mlbb_user_id, 'server_id', g.server_id, 'in_game_name', g.in_game_name,
        'is_verified', g.is_verified, 'is_primary', g.is_primary
      ) order by g.is_primary desc, g.created_at)
      from public.game_accounts g where g.user_id = p_user_id
    ), '[]'::jsonb),
    'transactions', coalesce((
      select jsonb_agg(t order by (t ->> 'id')::bigint desc) from (
        select jsonb_build_object(
          'id', wt.id, 'kind', wt.kind, 'coins_delta', wt.coins_delta, 'xp_delta', wt.xp_delta,
          'coins_balance_after', wt.coins_balance_after, 'xp_balance_after', wt.xp_balance_after,
          'note', wt.note, 'created_at', wt.created_at, 'by_admin', wt.created_by is distinct from wt.user_id and wt.created_by is not null
        ) as t
        from public.wallet_transactions wt
        where wt.user_id = p_user_id
        order by wt.id desc
        limit 40
      ) x
    ), '[]'::jsonb),
    'cosmetics', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', ci.id, 'slug', ci.slug, 'type', ci.type, 'name_ar', ci.name_ar, 'name_en', ci.name_en,
        'rarity', ci.rarity, 'source', uc.source, 'is_equipped', uc.is_equipped, 'acquired_at', uc.acquired_at
      ) order by uc.acquired_at desc)
      from public.user_cosmetics uc join public.cosmetic_items ci on ci.id = uc.cosmetic_id
      where uc.user_id = p_user_id
    ), '[]'::jsonb),
    'achievements', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', a.id, 'slug', a.slug, 'title', a.title, 'earned_at', ua.earned_at, 'source_ref', ua.source_ref
      ) order by ua.earned_at desc)
      from public.user_achievements ua join public.achievements a on a.id = ua.achievement_id
      where ua.user_id = p_user_id
    ), '[]'::jsonb),
    'counts', jsonb_build_object(
      'followers', (select count(*) from public.user_follows f where f.followee_id = p_user_id),
      'following', (select count(*) from public.user_follows f where f.follower_id = p_user_id),
      'tournaments', (select count(*) from public.tournament_registrations r where r.user_id = p_user_id),
      'builds', (select count(*) from public.builds b where b.author_id = p_user_id),
      'support_tickets', (select count(*) from public.support_tickets st where st.user_id = p_user_id)
    ),
    'history', coalesce((
      select jsonb_agg(h order by (h ->> 'id')::bigint desc) from (
        select jsonb_build_object(
          'id', al.id, 'action', al.action, 'table_name', al.table_name,
          'new_data', al.new_data, 'created_at', al.created_at,
          'actor_name', (select pp.display_name from public.profiles pp where pp.id = al.actor_id)
        ) as h
        from public.audit_logs al
        where al.record_id = p_user_id::text
          and al.table_name in ('profiles', 'wallets', 'user_cosmetics', 'user_achievements')
        order by al.id desc
        limit 40
      ) y
    ), '[]'::jsonb)
  ) into v_result;
  return v_result;
end;
$$;
revoke all on function public.admin_user_detail(uuid) from public, anon;
grant execute on function public.admin_user_detail(uuid) to authenticated;

-- -------------------------------------------------------------------------------------
-- 5. Actions (super_admin only, audited)
-- -------------------------------------------------------------------------------------

-- Add (positive) or deduct (negative) Coins / XP. Idempotent: the same key never applies twice.
create or replace function public.admin_adjust_wallet(
  p_user_id uuid,
  p_coins integer,
  p_xp integer,
  p_reason text,
  p_idempotency_key text
)
returns public.wallet_transactions
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_reason text;
  v_ref text;
  v_existing public.wallet_transactions;
  v_txn public.wallet_transactions;
begin
  perform public._admin_manage_guard(p_user_id);
  v_reason := public._admin_reason(p_reason);
  if p_idempotency_key is null or p_idempotency_key !~ '^[A-Za-z0-9_-]{8,64}$' then
    raise exception 'invalid idempotency key' using errcode = 'check_violation';
  end if;
  if coalesce(p_coins, 0) = 0 and coalesce(p_xp, 0) = 0 then
    raise exception 'nothing to change' using errcode = 'check_violation', hint = 'bad_amount';
  end if;
  if abs(coalesce(p_coins, 0)) > 100000 or abs(coalesce(p_xp, 0)) > 100000 then
    raise exception 'amount too large' using errcode = 'check_violation', hint = 'bad_amount';
  end if;

  v_ref := 'admin:' || p_idempotency_key;
  select * into v_existing from public.wallet_transactions where external_ref = v_ref;
  if v_existing.id is not null then
    return v_existing;
  end if;

  v_txn := public.apply_wallet_delta(
    p_user_id, 'admin_adjustment', coalesce(p_coins, 0), coalesce(p_xp, 0), null, v_ref,
    left('Admin: ' || v_reason, 200)
  );
  perform public._admin_audit('update', 'wallets', p_user_id::text, null, jsonb_build_object(
    'op', 'adjust_wallet', 'coins_delta', v_txn.coins_delta, 'xp_delta', v_txn.xp_delta,
    'coins_after', v_txn.coins_balance_after, 'xp_after', v_txn.xp_balance_after,
    'reason', v_reason, 'transaction_id', v_txn.id
  ));
  return v_txn;
end;
$$;
revoke all on function public.admin_adjust_wallet(uuid, integer, integer, text, text) from public, anon;
grant execute on function public.admin_adjust_wallet(uuid, integer, integer, text, text) to authenticated;

-- Free cosmetic. Returns false when the player already owns it (nothing changes).
create or replace function public.admin_grant_cosmetic(p_user_id uuid, p_cosmetic_id uuid, p_reason text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_reason text;
  v_item public.cosmetic_items;
begin
  perform public._admin_manage_guard(p_user_id);
  v_reason := public._admin_reason(p_reason);
  select * into v_item from public.cosmetic_items where id = p_cosmetic_id and deleted_at is null;
  if v_item.id is null then
    raise exception 'cosmetic not found' using errcode = 'no_data_found';
  end if;
  insert into public.user_cosmetics (user_id, cosmetic_id, source)
    values (p_user_id, v_item.id, 'grant')
    on conflict (user_id, cosmetic_id) do nothing;
  if not found then
    return false;
  end if;
  perform public._admin_audit('insert', 'user_cosmetics', p_user_id::text, null, jsonb_build_object(
    'op', 'grant_cosmetic', 'cosmetic_id', v_item.id, 'slug', v_item.slug, 'reason', v_reason
  ));
  return true;
end;
$$;
revoke all on function public.admin_grant_cosmetic(uuid, uuid, text) from public, anon;
grant execute on function public.admin_grant_cosmetic(uuid, uuid, text) to authenticated;

-- Take back a granted / earned / coin-bought cosmetic. Google Play purchases are refused
-- (those are reversed only by a Play refund, so the paid record stays consistent).
create or replace function public.admin_revoke_cosmetic(p_user_id uuid, p_cosmetic_id uuid, p_reason text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_reason text;
  v_row public.user_cosmetics;
begin
  perform public._admin_manage_guard(p_user_id);
  v_reason := public._admin_reason(p_reason);
  select * into v_row from public.user_cosmetics where user_id = p_user_id and cosmetic_id = p_cosmetic_id;
  if v_row.user_id is null then
    return false;
  end if;
  if v_row.source = 'store_purchase' then
    raise exception 'paid items are reversed by a Google Play refund' using errcode = 'check_violation', hint = 'paid_item';
  end if;
  delete from public.user_cosmetics where user_id = p_user_id and cosmetic_id = p_cosmetic_id;
  perform public._admin_audit('delete', 'user_cosmetics', p_user_id::text, to_jsonb(v_row), jsonb_build_object(
    'op', 'revoke_cosmetic', 'cosmetic_id', p_cosmetic_id, 'reason', v_reason
  ));
  return true;
end;
$$;
revoke all on function public.admin_revoke_cosmetic(uuid, uuid, text) from public, anon;
grant execute on function public.admin_revoke_cosmetic(uuid, uuid, text) to authenticated;

-- Award an achievement by hand (pays its reward once, exactly like a normal unlock).
create or replace function public.admin_award_achievement(p_user_id uuid, p_achievement_id uuid, p_reason text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_reason text;
  v_slug text;
  v_new boolean;
begin
  perform public._admin_manage_guard(p_user_id);
  v_reason := public._admin_reason(p_reason);
  select slug into v_slug from public.achievements where id = p_achievement_id and is_active;
  if v_slug is null then
    raise exception 'achievement not found' using errcode = 'no_data_found';
  end if;
  v_new := public.award_achievement(p_user_id, v_slug, 'admin:' || (select auth.uid())::text);
  if v_new then
    perform public._admin_audit('insert', 'user_achievements', p_user_id::text, null, jsonb_build_object(
      'op', 'award_achievement', 'slug', v_slug, 'reason', v_reason
    ));
  end if;
  return v_new;
end;
$$;
revoke all on function public.admin_award_achievement(uuid, uuid, text) from public, anon;
grant execute on function public.admin_award_achievement(uuid, uuid, text) to authenticated;

-- Edit a player's public identity (name / country) or clear an abusive avatar.
create or replace function public.admin_update_profile(
  p_user_id uuid,
  p_display_name text,
  p_country_code text,
  p_clear_avatar boolean,
  p_reason text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_reason text;
  v_old public.profiles;
  v_name text := btrim(coalesce(p_display_name, ''));
  v_country text := upper(btrim(coalesce(p_country_code, '')));
begin
  perform public._admin_manage_guard(p_user_id);
  v_reason := public._admin_reason(p_reason);
  if char_length(v_name) not between 2 and 32 then
    raise exception 'display name must be 2-32 characters' using errcode = 'check_violation', hint = 'bad_name';
  end if;
  if v_country !~ '^[A-Z]{2}$' then
    raise exception 'country must be a 2-letter code' using errcode = 'check_violation', hint = 'bad_country';
  end if;
  select * into v_old from public.profiles where id = p_user_id for update;
  update public.profiles
    set display_name = v_name,
        country_code = v_country,
        avatar_url = case when coalesce(p_clear_avatar, false) then null else avatar_url end,
        updated_at = now()
    where id = p_user_id;
  perform public._admin_audit('update', 'profiles', p_user_id::text,
    jsonb_build_object('display_name', v_old.display_name, 'country_code', v_old.country_code, 'avatar_url', v_old.avatar_url),
    jsonb_build_object('op', 'edit_profile', 'display_name', v_name, 'country_code', v_country,
      'avatar_cleared', coalesce(p_clear_avatar, false) and v_old.avatar_url is not null, 'reason', v_reason));
end;
$$;
revoke all on function public.admin_update_profile(uuid, text, text, boolean, text) from public, anon;
grant execute on function public.admin_update_profile(uuid, text, text, boolean, text) to authenticated;

-- Suspend (p_days null = until lifted) or lift a suspension. Admin accounts cannot be suspended.
create or replace function public.admin_set_suspension(p_user_id uuid, p_suspend boolean, p_reason text, p_days integer default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_reason text;
  v_until timestamptz;
begin
  perform public._admin_manage_guard(p_user_id);
  v_reason := public._admin_reason(p_reason);
  if p_user_id = (select auth.uid()) or exists (select 1 from public.admin_roles where user_id = p_user_id) then
    raise exception 'admin accounts cannot be suspended' using errcode = 'check_violation', hint = 'admin_target';
  end if;
  if p_days is not null and (p_days < 1 or p_days > 3650) then
    raise exception 'days must be 1-3650' using errcode = 'check_violation', hint = 'bad_days';
  end if;
  v_until := case when p_days is null then null else now() + make_interval(days => p_days) end;

  perform set_config('mobapro.moderation', 'on', true);
  if coalesce(p_suspend, false) then
    update public.profiles
      set suspended_at = now(), suspended_until = v_until, suspension_reason = v_reason,
          suspended_by = (select auth.uid()), updated_at = now()
      where id = p_user_id;
  else
    update public.profiles
      set suspended_at = null, suspended_until = null, suspension_reason = null, suspended_by = null, updated_at = now()
      where id = p_user_id;
  end if;
  perform set_config('mobapro.moderation', '', true);

  perform public._admin_audit('update', 'profiles', p_user_id::text, null, jsonb_build_object(
    'op', case when coalesce(p_suspend, false) then 'suspend' else 'unsuspend' end,
    'until', v_until, 'reason', v_reason
  ));
end;
$$;
revoke all on function public.admin_set_suspension(uuid, boolean, text, integer) from public, anon;
grant execute on function public.admin_set_suspension(uuid, boolean, text, integer) to authenticated;

-- -------------------------------------------------------------------------------------
-- 6. App statistics (any admin)
-- -------------------------------------------------------------------------------------
create or replace function public.admin_user_stats()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_today date := (now() at time zone 'Africa/Cairo')::date;
begin
  perform public._admin_view_guard();
  return jsonb_build_object(
    'total_users', (select count(*) from public.profiles),
    'new_today', (select count(*) from public.profiles where (created_at at time zone 'Africa/Cairo')::date = v_today),
    'new_7d', (select count(*) from public.profiles where created_at >= now() - interval '7 days'),
    'new_30d', (select count(*) from public.profiles where created_at >= now() - interval '30 days'),
    'active_7d', (select count(distinct user_id) from public.analytics_events where user_id is not null and occurred_at >= now() - interval '7 days'),
    'suspended', (select count(*) from public.profiles p where public.is_user_suspended(p.id)),
    'verified', (select count(distinct user_id) from public.game_accounts where is_verified),
    'admins', (select count(*) from public.admin_roles),
    'coins_in_wallets', (select coalesce(sum(coins_balance), 0) from public.wallets),
    'xp_total', (select coalesce(sum(xp_balance), 0) from public.wallets),
    'coins_gifted_30d', (select coalesce(sum(coins_delta), 0) from public.wallet_transactions
                          where kind = 'admin_adjustment' and coins_delta > 0 and created_at >= now() - interval '30 days'),
    'cosmetics_owned', (select count(*) from public.user_cosmetics),
    'tournament_registrations', (select count(*) from public.tournament_registrations),
    'signups_by_day', coalesce((
      select jsonb_agg(jsonb_build_object('day', d.day, 'signups', d.n) order by d.day)
      from (
        select gs::date as day,
          (select count(*) from public.profiles p where (p.created_at at time zone 'Africa/Cairo')::date = gs::date) as n
        from generate_series(v_today - 13, v_today, interval '1 day') gs
      ) d
    ), '[]'::jsonb)
  );
end;
$$;
revoke all on function public.admin_user_stats() from public, anon;
grant execute on function public.admin_user_stats() to authenticated;
