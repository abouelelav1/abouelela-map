-- =====================================================================================
-- MOBA PRO — Migration 013: database support for reference game facts (dataset schema v2)
--
-- The bundled dataset (packages/shared/seed/mlbb-seed.json, schemaVersion 2) holds 121
-- facts-only heroes, their 493 skills, 76 items and official matchups imported from the
-- owner's reference pack (CLAUDE.md "Game Data Policy"). Until now the database rejected them:
--   * data_source had no 'reference' value,
--   * overview / phase_tips / counter reason / item passive description were mandatory,
--   * there was no editorial_status / translation_status to label facts-only or draft Arabic.
-- Editorial rows keep every rule they had: only 'facts' heroes, non-editorial counters and
-- passives without a written description may leave those fields empty.
-- =====================================================================================

-- New enum value. It is not used elsewhere in this migration (a value added in a transaction
-- cannot be used before commit), so checks below compare against 'editorial' only.
alter type public.data_source add value if not exists 'reference';

-- ---------- heroes ----------
alter table public.heroes
  add column editorial_status text not null default 'full' check (editorial_status in ('full', 'facts')),
  add column translation_status text not null default 'reviewed' check (translation_status in ('reviewed', 'draft'));

alter table public.heroes alter column overview drop not null;
alter table public.heroes alter column phase_tips drop not null;
alter table public.heroes drop constraint heroes_overview_check;
alter table public.heroes drop constraint heroes_phase_tips_check;
alter table public.heroes add constraint heroes_overview_check
  check ((overview is null and editorial_status = 'facts') or public.is_localized(overview));
alter table public.heroes add constraint heroes_phase_tips_check
  check (
    (phase_tips is null and editorial_status = 'facts')
    or (
      public.is_localized(phase_tips -> 'early')
      and public.is_localized(phase_tips -> 'mid')
      and public.is_localized(phase_tips -> 'late')
    )
  );
-- Only facts-only heroes may hold an empty (null) rating axis — never guessed, never on a guide.
alter table public.heroes add constraint heroes_full_ratings_check
  check (editorial_status = 'facts' or not jsonb_path_exists(ratings, '$.* ? (@ == null)'));
comment on column public.heroes.editorial_status is 'full = our complete guide; facts = game facts only (guide not written yet).';
comment on column public.heroes.translation_status is 'draft = machine-assisted Arabic awaiting review; reviewed = checked by the team.';

-- ---------- skills / items / spells: draft Arabic marker ----------
alter table public.hero_skills
  add column translation_status text not null default 'reviewed' check (translation_status in ('reviewed', 'draft'));
alter table public.items
  add column translation_status text not null default 'reviewed' check (translation_status in ('reviewed', 'draft'));
alter table public.battle_spells
  add column translation_status text not null default 'reviewed' check (translation_status in ('reviewed', 'draft'));

-- Reference items may know an ability's name without a written description.
alter table public.items drop constraint items_passive_check;
alter table public.items add constraint items_passive_check
  check (
    passive is null
    or (
      public.is_localized(passive -> 'name')
      and (
        public.is_localized(passive -> 'description')
        or (jsonb_typeof(passive -> 'description') = 'null' and data_source <> 'editorial')
      )
    )
  );

-- ---------- counters: official matchups without our explanation yet ----------
alter table public.hero_counters alter column reason drop not null;
alter table public.hero_counters drop constraint hero_counters_reason_check;
alter table public.hero_counters add constraint hero_counters_reason_check
  check (public.is_localized(reason) or (reason is null and data_source <> 'editorial'));

create index if not exists heroes_editorial_status_idx on public.heroes (editorial_status) where editorial_status = 'facts';
create index if not exists heroes_translation_draft_idx on public.heroes (translation_status) where translation_status = 'draft';
