-- =====================================================================================
-- 008 — Admin hero & skill editing (Task 16)
--   * heroes.deleted_at: soft delete with restore. A deleted hero, its skills and every
--     counter that mentions it disappear for players; admins still see and can restore them.
--   * heroes.specialties: text[] → jsonb list of {"en","ar"}, the same shape as the shared
--     Zod `heroSchema` and the offline snapshot, so admin edits round-trip without loss.
--     Existing plain strings are kept in both languages.
-- Every change stays audited by the triggers from 001 (actor = auth.uid()).
-- =====================================================================================

-- True when the value is a JSON array whose every element is {"en": non-empty, "ar": non-empty}.
create or replace function public.is_localized_list(value jsonb)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select value is not null
    and jsonb_typeof(value) = 'array'
    and not exists (select 1 from jsonb_array_elements(value) e where not public.is_localized(e));
$$;

-- ---------- specialties: text[] → localized jsonb ----------
alter table public.heroes add column specialties_localized jsonb not null default '[]'::jsonb;
update public.heroes h
  set specialties_localized = coalesce(
    (select jsonb_agg(jsonb_build_object('en', s, 'ar', s) order by ord) from unnest(h.specialties) with ordinality as u(s, ord)),
    '[]'::jsonb
  )
  where cardinality(h.specialties) > 0;
alter table public.heroes drop column specialties;
alter table public.heroes rename column specialties_localized to specialties;
alter table public.heroes
  add constraint heroes_specialties_localized check (public.is_localized_list(specialties) and jsonb_array_length(specialties) <= 6);

-- ---------- soft delete ----------
alter table public.heroes add column deleted_at timestamptz;
comment on column public.heroes.deleted_at is 'Soft delete. Set = hidden from players with its skills and counters; admins can restore.';
create index heroes_deleted_idx on public.heroes (deleted_at) where deleted_at is not null;

-- Players only see live, published heroes.
drop policy "heroes: public read published" on public.heroes;
create policy "heroes: public read published"
  on public.heroes for select to anon, authenticated
  using ((is_published and deleted_at is null) or public.is_admin());

drop policy "hero_skills: public read when hero published" on public.hero_skills;
create policy "hero_skills: public read when hero published"
  on public.hero_skills for select to anon, authenticated
  using (
    public.is_admin()
    or exists (select 1 from public.heroes h where h.id = hero_id and h.is_published and h.deleted_at is null)
  );

-- A counter is only meaningful while both heroes are live.
drop policy "hero_counters: public read published" on public.hero_counters;
create policy "hero_counters: public read published"
  on public.hero_counters for select to anon, authenticated
  using (
    public.is_admin()
    or (
      is_published
      and exists (select 1 from public.heroes h where h.id = hero_id and h.is_published and h.deleted_at is null)
      and exists (select 1 from public.heroes h where h.id = counter_hero_id and h.is_published and h.deleted_at is null)
    )
  );

comment on column public.heroes.base_stats is
  'Optional level-1 base stats edited in the admin: {"hp","mana","physical_attack","physical_defense","magic_defense","attack_speed","movement_speed"} (numbers).';
comment on column public.heroes.specialties is 'Up to 6 short localized tags: [{"en","ar"}].';
