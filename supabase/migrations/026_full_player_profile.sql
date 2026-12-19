-- =====================================================================================
-- 026: Full player profile (ROADMAP 2.5)
--   profiles: bio, in-game rank (self-reported, labelled so in the app), languages, usual
--   play times, up to 3 showcased achievements (must be earned).
--   get_player_profile(number): the public extras for a card the caller may see
--   (privacy from 024 applies): roles, main heroes, rank, languages, play times, showcase
--   and a recent activity feed (hidden when the owner hides activity).
-- =====================================================================================
alter table public.profiles
  add column if not exists bio text,
  add column if not exists in_game_rank text,
  add column if not exists languages text[] not null default '{}',
  add column if not exists play_times text[] not null default '{}',
  add column if not exists showcased_achievement_ids uuid[] not null default '{}';

alter table public.profiles drop constraint if exists profiles_bio_len;
alter table public.profiles add constraint profiles_bio_len check (bio is null or char_length(bio) <= 160);
alter table public.profiles drop constraint if exists profiles_rank_check;
alter table public.profiles add constraint profiles_rank_check check (in_game_rank is null or in_game_rank in (
  'warrior', 'elite', 'master', 'grandmaster', 'epic', 'legend', 'mythic', 'mythical_honor', 'mythical_glory', 'mythical_immortal'));
alter table public.profiles drop constraint if exists profiles_languages_check;
alter table public.profiles add constraint profiles_languages_check
  check (cardinality(languages) <= 4 and languages <@ array['ar', 'en', 'fr', 'tr']::text[]);
alter table public.profiles drop constraint if exists profiles_play_times_check;
alter table public.profiles add constraint profiles_play_times_check
  check (cardinality(play_times) <= 4 and play_times <@ array['morning', 'afternoon', 'evening', 'late_night']::text[]);
alter table public.profiles drop constraint if exists profiles_showcase_len;
alter table public.profiles add constraint profiles_showcase_len check (cardinality(showcased_achievement_ids) <= 3);

-- Only earned achievements can be showcased.
create or replace function public.profiles_showcase_guard()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.showcased_achievement_ids is distinct from old.showcased_achievement_ids
     and exists (
       select 1 from unnest(new.showcased_achievement_ids) a(id)
       where not exists (select 1 from public.user_achievements ua where ua.user_id = new.id and ua.achievement_id = a.id)
     ) then
    raise exception 'only earned achievements can be showcased' using errcode = 'check_violation', hint = 'not_earned';
  end if;
  return new;
end;
$$;
drop trigger if exists profiles_showcase_guard_trg on public.profiles;
create trigger profiles_showcase_guard_trg
  before update of showcased_achievement_ids on public.profiles
  for each row execute function public.profiles_showcase_guard();

create or replace function public.get_player_profile(p_player_number bigint)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  p public.profiles;
  v_self boolean;
  v_show_activity boolean;
begin
  select * into p from public.profiles where player_number = p_player_number;
  if p.id is null or not public.can_view_profile(p.id) then
    return null;
  end if;
  v_self := p.id = (select auth.uid());
  v_show_activity := v_self or not p.hide_activity or public.is_admin();

  return jsonb_build_object(
    'bio', p.bio,
    'in_game_rank', p.in_game_rank,
    'roles', to_jsonb(p.favorite_roles),
    'main_heroes', to_jsonb(p.favorite_hero_ids),
    'languages', to_jsonb(p.languages),
    'play_times', to_jsonb(p.play_times),
    'game_verified', exists (select 1 from public.game_accounts g where g.user_id = p.id and g.is_verified),
    'showcase', coalesce((
      select jsonb_agg(jsonb_build_object('slug', a.slug, 'title', a.title, 'category', a.category, 'icon_url', a.icon_url)
                       order by array_position(p.showcased_achievement_ids, a.id))
      from public.achievements a
      where a.id = any (p.showcased_achievement_ids)
    ), '[]'::jsonb),
    'activity', case when not v_show_activity then null else coalesce((
      select jsonb_agg(e order by (e ->> 'at') desc) from (
        select * from (
          select jsonb_build_object('type', 'achievement', 'at', ua.earned_at, 'title', a.title) as e
          from public.user_achievements ua join public.achievements a on a.id = ua.achievement_id
          where ua.user_id = p.id
          union all
          select jsonb_build_object('type', 'tournament_joined', 'at', r.created_at, 'title', t.title, 'tournament_id', t.id)
          from public.tournament_registrations r join public.tournaments t on t.id = r.tournament_id
          where (r.user_id = p.id or p.id = any (r.roster)) and t.deleted_at is null and t.status <> 'draft'
          union all
          select jsonb_build_object('type', 'tournament_won', 'at', t.updated_at, 'title', t.title, 'tournament_id', t.id)
          from public.tournaments t join public.tournament_registrations r on r.id = t.winner_registration_id
          where t.status = 'completed' and (r.user_id = p.id or p.id = any (r.roster))
        ) all_events
        order by (e ->> 'at') desc
        limit 15
      ) recent
    ), '[]'::jsonb) end
  );
end;
$$;
revoke all on function public.get_player_profile(bigint) from public;
grant execute on function public.get_player_profile(bigint) to anon, authenticated;
