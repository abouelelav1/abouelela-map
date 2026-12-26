-- =====================================================================================
-- 067: Live challenges (owner request 2026-12-26)
--
--   While he is live, an admin asks one question or a prediction with two to four choices. Players answer
--   once, before it closes, for free. When the admin gives the right answer, those who had it get Coins.
--   Coins are for the answer, never for watching: YouTube forbids rewards for views (policy III.F.3.c).
-- =====================================================================================
create table public.live_challenges (
  id uuid primary key default gen_random_uuid(),
  question text not null check (char_length(btrim(question)) between 5 and 140),
  options text[] not null check (cardinality(options) between 2 and 4),
  coins integer not null check (coins between 1 and 50),
  closes_at timestamptz not null,
  status text not null default 'open' check (status in ('open', 'settled', 'cancelled')),
  -- The place of the right answer, from 1.
  correct smallint,
  winners integer,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  ended_at timestamptz,
  check ((status = 'settled') = (correct is not null)),
  check (correct is null or correct between 1 and cardinality(options))
);
-- One question at a time, so nobody answers the wrong one.
create unique index live_challenges_one_open on public.live_challenges ((true)) where status = 'open';
create index live_challenges_recent on public.live_challenges (created_at desc);
create index live_challenges_created_by on public.live_challenges (created_by);
create table public.live_challenge_answers (
  challenge_id uuid not null references public.live_challenges (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  choice smallint not null check (choice between 1 and 4),
  answered_at timestamptz not null default now(),
  primary key (challenge_id, user_id)
);
create index live_challenge_answers_user on public.live_challenge_answers (user_id);
alter table public.live_challenges enable row level security;
alter table public.live_challenge_answers enable row level security;
create policy live_challenges_admin_read on public.live_challenges for select to authenticated using ((select public.is_admin()));
create policy live_challenge_answers_admin_read on public.live_challenge_answers for select to authenticated using ((select public.is_admin()));
revoke all on public.live_challenges, public.live_challenge_answers from anon, authenticated;
grant select on public.live_challenges, public.live_challenge_answers to authenticated;
create trigger audit_live_challenges after insert or update or delete on public.live_challenges for each row execute function public.audit_row_change('id');

-- The open question, or the last one for thirty minutes after it ends. How many chose what is told only after it closes.
create function public.get_live_challenge()
returns table (id uuid, question text, options text[], coins integer, status text, seconds_left integer, my_choice smallint, correct smallint, winners integer, counts integer[])
language sql
volatile
security definer
set search_path = ''
as $$
  select c.id, c.question, c.options, c.coins, c.status, greatest(0, ceil(extract(epoch from c.closes_at - now())))::integer,
    (select a.choice from public.live_challenge_answers a where a.challenge_id = c.id and a.user_id = (select auth.uid())),
    c.correct, c.winners,
    case when c.status = 'open' and c.closes_at > now() then null else
      (select array_agg((select count(*)::integer from public.live_challenge_answers a where a.challenge_id = c.id and a.choice = n) order by n) from generate_series(1, cardinality(c.options)) n) end
  from public.live_challenges c
  where c.status = 'open' or (c.ended_at > now() - interval '30 minutes')
  order by (c.status = 'open') desc, c.created_at desc
  limit 1;
$$;

create function public.answer_live_challenge(p_id uuid, p_choice integer)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me uuid := (select auth.uid());
  c public.live_challenges;
begin
  if v_me is null then
    raise exception 'sign in required' using errcode = 'insufficient_privilege', hint = 'signed_out';
  end if;
  if public.is_user_suspended(v_me) then
    raise exception 'account suspended' using errcode = 'insufficient_privilege', hint = 'suspended';
  end if;
  -- Shared lock: settling waits for answers on their way in, and no answer comes in after it.
  select * into c from public.live_challenges where id = p_id for share;
  if not found or c.status <> 'open' or c.closes_at <= now() then
    raise exception 'challenge is closed' using errcode = 'check_violation', hint = 'closed';
  end if;
  if p_choice is null or p_choice not between 1 and cardinality(c.options) then
    raise exception 'unknown choice' using errcode = 'check_violation', hint = 'bad_choice';
  end if;
  insert into public.live_challenge_answers (challenge_id, user_id, choice) values (p_id, v_me, p_choice) on conflict do nothing;
  if not found then
    raise exception 'already answered' using errcode = 'unique_violation', hint = 'answered';
  end if;
end;
$$;

create function public.admin_open_live_challenge(p_question text, p_options text[], p_coins integer, p_minutes integer)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_options text[];
  v_id uuid;
begin
  if not public.is_admin() then
    raise exception 'admins only' using errcode = 'insufficient_privilege';
  end if;
  select array_agg(btrim(o) order by n) into v_options from unnest(p_options) with ordinality u(o, n) where btrim(o) <> '';
  if coalesce(cardinality(v_options), 0) not between 2 and 4 or exists (select 1 from unnest(v_options) o where char_length(o) > 40)
    or (select count(distinct lower(o)) from unnest(v_options) o) <> cardinality(v_options) then
    raise exception 'two to four different choices' using errcode = 'check_violation', hint = 'bad_options';
  end if;
  if p_minutes is null or p_minutes not between 1 and 60 then
    raise exception '1 to 60 minutes' using errcode = 'check_violation', hint = 'bad_minutes';
  end if;
  if exists (select 1 from public.live_challenges where status = 'open') then
    raise exception 'one is still open' using errcode = 'unique_violation', hint = 'still_open';
  end if;
  -- Coins stay earned slowly: ten challenges a day at most.
  if (select count(*) from public.live_challenges where created_at > now() - interval '24 hours' and status <> 'cancelled') >= 10 then
    raise exception 'ten a day' using errcode = 'check_violation', hint = 'daily_limit';
  end if;
  insert into public.live_challenges (question, options, coins, closes_at, created_by)
    values (btrim(p_question), v_options, p_coins, now() + make_interval(mins => p_minutes), (select auth.uid())) returning id into v_id;
  return v_id;
end;
$$;

-- Ends the challenge. With the right answer it pays those who had it; with null it is cancelled and nobody is paid.
create function public.admin_end_live_challenge(p_id uuid, p_correct integer)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  c public.live_challenges;
  v_user uuid;
  v_n integer := 0;
begin
  if not public.is_admin() then
    raise exception 'admins only' using errcode = 'insufficient_privilege';
  end if;
  select * into c from public.live_challenges where id = p_id for update;
  if not found or c.status <> 'open' then
    raise exception 'not open' using errcode = 'no_data_found';
  end if;
  if p_correct is null then
    update public.live_challenges set status = 'cancelled', ended_at = now() where id = p_id;
    return 0;
  end if;
  if p_correct not between 1 and cardinality(c.options) then
    raise exception 'unknown choice' using errcode = 'check_violation', hint = 'bad_choice';
  end if;
  for v_user in select user_id from public.live_challenge_answers where challenge_id = p_id and choice = p_correct order by user_id loop
    perform public.apply_wallet_delta(v_user, 'reward', c.coins, 0, null, 'live:' || p_id::text || ':' || v_user::text, 'Live challenge');
    v_n := v_n + 1;
  end loop;
  update public.live_challenges set status = 'settled', correct = p_correct, winners = v_n, ended_at = now(), closes_at = least(closes_at, now()) where id = p_id;
  return v_n;
end;
$$;

revoke all on function public.get_live_challenge() from public;
grant execute on function public.get_live_challenge() to anon, authenticated;
revoke all on function public.answer_live_challenge(uuid, integer), public.admin_open_live_challenge(text, text[], integer, integer), public.admin_end_live_challenge(uuid, integer) from public, anon;
grant execute on function public.answer_live_challenge(uuid, integer), public.admin_open_live_challenge(text, text[], integer, integer), public.admin_end_live_challenge(uuid, integer) to authenticated;
