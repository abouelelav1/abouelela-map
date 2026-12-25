-- =====================================================================================
-- 058: Two accounts per phone (owner decision 2026-12-25, closed testing)
--
-- The app sends a one-way hash of the phone's own id, never the id. The first two accounts that open the
-- app on a phone keep it; a third is refused there and still works on another phone. Not by IP address:
-- mobile networks put very many people behind one address, and one phone changes its address all day.
-- Admins are not counted. Deleting an account frees its place.
-- =====================================================================================
create table public.device_accounts (
  device_hash text not null check (device_hash ~ '^[0-9a-f]{64}$'),
  user_id uuid not null references auth.users (id) on delete cascade,
  first_seen_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  primary key (device_hash, user_id)
);
create index device_accounts_user_idx on public.device_accounts (user_id);
alter table public.device_accounts enable row level security;
create policy "device_accounts: admin read" on public.device_accounts for select to authenticated using (public.is_admin());
revoke all on public.device_accounts from anon;
revoke insert, update, delete, truncate on public.device_accounts from authenticated;

create or replace function public._device_limit()
returns integer language sql immutable set search_path = '' as $$ select 2 $$;

-- Before the sign-up form is sent, so nobody makes an account that this phone cannot use.
create or replace function public.device_has_room(p_device text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select (select count(*) from public.device_accounts where device_hash = p_device) < public._device_limit();
$$;

-- After sign-in: 'ok', or 'full' when two other accounts have this phone.
create or replace function public.claim_device(p_device text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me uuid := (select auth.uid());
begin
  if v_me is null then
    raise exception 'sign in required' using errcode = 'insufficient_privilege';
  end if;
  if p_device is null or p_device !~ '^[0-9a-f]{64}$' then
    raise exception 'bad device' using errcode = 'check_violation';
  end if;
  if public.is_admin() then
    return 'ok';
  end if;
  -- One at a time per phone, so two quick sign-ins cannot both take the last place.
  perform pg_advisory_xact_lock(hashtextextended('device:' || p_device, 0));
  update public.device_accounts set last_seen_at = now() where device_hash = p_device and user_id = v_me;
  if found then
    return 'ok';
  end if;
  if not public.device_has_room(p_device) then
    return 'full';
  end if;
  insert into public.device_accounts (device_hash, user_id) values (p_device, v_me);
  return 'ok';
end;
$$;

revoke all on function public._device_limit(), public.claim_device(text), public.device_has_room(text) from public, anon, authenticated;
grant execute on function public.device_has_room(text) to anon, authenticated;
grant execute on function public.claim_device(text) to authenticated;
