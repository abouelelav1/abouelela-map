-- =====================================================================================
-- MOBA PRO — Migration 016: Expo Push Tokens & In-App Realtime Notifications Inbox
-- Idempotent: safe to run in Supabase SQL Editor.
-- =====================================================================================

create table if not exists public.push_tokens (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  expo_push_token text not null unique
    check (expo_push_token ~ '^(ExponentPushToken|ExpoPushToken)\[[A-Za-z0-9_-]+\]$'),
  platform text not null check (platform in ('android', 'ios', 'web')),
  locale text not null default 'ar' check (locale in ('ar', 'en')),
  enabled boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists push_tokens_user_idx on public.push_tokens (user_id) where enabled;

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  kind text not null check (kind in (
    'verification_approved',
    'verification_rejected',
    'payment_approved',
    'payment_rejected',
    'tournament_bracket_ready',
    'match_resolved',
    'support_reply',
    'announcement'
  )),
  title jsonb not null,
  body jsonb not null,
  route text,
  read_at timestamptz,
  push_sent_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists notifications_user_created_idx on public.notifications (user_id, created_at desc);
create index if not exists notifications_user_unread_idx on public.notifications (user_id) where read_at is null;

-- Register or refresh the caller's Expo push token (re-assigns device if user switched accounts).
create or replace function public.upsert_push_token(
  p_token text,
  p_platform text,
  p_locale text default 'ar'
)
returns public.push_tokens
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
  v_row public.push_tokens;
begin
  if v_user is null then
    raise exception 'sign in required' using errcode = 'insufficient_privilege';
  end if;
  insert into public.push_tokens (user_id, expo_push_token, platform, locale, enabled, updated_at)
  values (v_user, btrim(p_token), p_platform, coalesce(nullif(p_locale, ''), 'ar'), true, now())
  on conflict (expo_push_token) do update
    set user_id = excluded.user_id,
        platform = excluded.platform,
        locale = excluded.locale,
        enabled = true,
        updated_at = now()
  returning * into v_row;
  return v_row;
end;
$$;

-- Mark all unread notifications for the caller as read.
create or replace function public.mark_all_notifications_read()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
  v_count integer := 0;
begin
  if v_user is null then
    raise exception 'sign in required' using errcode = 'insufficient_privilege';
  end if;
  update public.notifications
    set read_at = now()
    where user_id = v_user and read_at is null;
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

-- RLS
alter table public.push_tokens enable row level security;
alter table public.notifications enable row level security;

drop policy if exists "push_tokens: own or admin read" on public.push_tokens;
create policy "push_tokens: own or admin read" on public.push_tokens for select to authenticated
  using (user_id = (select auth.uid()) or public.is_admin());

drop policy if exists "push_tokens: own delete" on public.push_tokens;
create policy "push_tokens: own delete" on public.push_tokens for delete to authenticated
  using (user_id = (select auth.uid()) or public.is_admin());

drop policy if exists "notifications: own or admin read" on public.notifications;
create policy "notifications: own or admin read" on public.notifications for select to authenticated
  using (user_id = (select auth.uid()) or public.is_admin());

drop policy if exists "notifications: own mark read" on public.notifications;
create policy "notifications: own mark read" on public.notifications for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

drop policy if exists "notifications: admin insert" on public.notifications;
create policy "notifications: admin insert" on public.notifications for insert to authenticated
  with check (public.is_admin());

drop policy if exists "notifications: admin update" on public.notifications;
create policy "notifications: admin update" on public.notifications for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

revoke all on function public.upsert_push_token(text, text, text) from public, anon;
grant execute on function public.upsert_push_token(text, text, text) to authenticated;
revoke all on function public.mark_all_notifications_read() from public, anon;
grant execute on function public.mark_all_notifications_read() to authenticated;

-- Enable live Realtime delivery to mobile inbox
do $$
begin
  alter publication supabase_realtime add table public.notifications;
exception
  when duplicate_object then null;
  when undefined_object then null;
end $$;
