-- =====================================================================================
-- ABOUELELA MAP — 002: spare items + skill upgrade priority on builds
-- Hero Details shows "Spare Items" (up to 2 situational swaps) and a skill upgrade
-- order (ULT → S1 → S2) for every build.
-- =====================================================================================

alter table public.builds
  add column skill_priority public.skill_slot[] not null default '{}'
    check (
      cardinality(skill_priority) <= 3
      and not ('passive' = any (skill_priority))
    );

-- Spare items live next to the six core slots, in their own slot range (1–2).
create table public.build_spare_items (
  build_id uuid not null references public.builds (id) on delete cascade,
  slot smallint not null check (slot between 1 and 2),
  item_id text not null references public.items (id) on delete restrict on update cascade,
  primary key (build_id, slot),
  unique (build_id, item_id)
);

create index build_spare_items_item_idx on public.build_spare_items (item_id);

alter table public.build_spare_items enable row level security;

-- Same visibility and write rules as build_items.
create policy "build_spare_items: read with build"
  on public.build_spare_items for select to anon, authenticated
  using (exists (
    select 1 from public.builds b
    where b.id = build_id and (b.is_public or b.author_id = (select auth.uid()) or public.is_admin())
  ));
create policy "build_spare_items: owner or admin insert"
  on public.build_spare_items for insert to authenticated
  with check (exists (
    select 1 from public.builds b
    where b.id = build_id and (b.author_id = (select auth.uid()) or public.is_admin())
  ));
create policy "build_spare_items: owner or admin update"
  on public.build_spare_items for update to authenticated
  using (exists (
    select 1 from public.builds b
    where b.id = build_id and (b.author_id = (select auth.uid()) or public.is_admin())
  ))
  with check (exists (
    select 1 from public.builds b
    where b.id = build_id and (b.author_id = (select auth.uid()) or public.is_admin())
  ));
create policy "build_spare_items: owner or admin delete"
  on public.build_spare_items for delete to authenticated
  using (exists (
    select 1 from public.builds b
    where b.id = build_id and (b.author_id = (select auth.uid()) or public.is_admin())
  ));
