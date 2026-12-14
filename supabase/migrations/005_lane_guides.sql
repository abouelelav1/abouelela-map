-- =====================================================================================
-- 005 — Editorial role & lane guides (dataset v3)
-- One guide per lane: rotation by game phase, positioning, objectives, mistakes and the
-- recommended spells / emblems. Published to the mobile offline engine with the dataset.
-- =====================================================================================

create table public.lane_guides (
  lane public.lane primary key,
  title jsonb not null check (public.is_localized(title)),
  summary jsonb not null check (public.is_localized(summary)),
  primary_roles public.hero_role[] not null check (cardinality(primary_roles) >= 1),
  -- { early, mid, late } each a localized text
  rotation jsonb not null check (
    public.is_localized(rotation -> 'early') and public.is_localized(rotation -> 'mid') and public.is_localized(rotation -> 'late')
  ),
  -- arrays of localized texts
  positioning jsonb not null check (jsonb_typeof(positioning) = 'array' and jsonb_array_length(positioning) >= 1),
  objectives jsonb not null check (jsonb_typeof(objectives) = 'array' and jsonb_array_length(objectives) >= 1),
  mistakes jsonb not null default '[]'::jsonb check (jsonb_typeof(mistakes) = 'array'),
  data_source public.data_source not null default 'editorial',
  game_version_id text not null references public.game_versions (id) on update cascade,
  is_published boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

-- Recommended spells / emblems as real foreign keys (not arrays) so deletes stay consistent.
create table public.lane_guide_spells (
  lane public.lane not null references public.lane_guides (lane) on delete cascade,
  battle_spell_id text not null references public.battle_spells (id) on delete cascade on update cascade,
  sort_order smallint not null default 0 check (sort_order >= 0),
  primary key (lane, battle_spell_id)
);
create index lane_guide_spells_spell_idx on public.lane_guide_spells (battle_spell_id);

create table public.lane_guide_emblems (
  lane public.lane not null references public.lane_guides (lane) on delete cascade,
  emblem_id text not null references public.emblems (id) on delete cascade on update cascade,
  sort_order smallint not null default 0 check (sort_order >= 0),
  primary key (lane, emblem_id)
);
create index lane_guide_emblems_emblem_idx on public.lane_guide_emblems (emblem_id);

create index lane_guides_version_idx on public.lane_guides (game_version_id);

create trigger lane_guides_set_updated_at before update on public.lane_guides
  for each row execute function public.set_updated_at();
create trigger audit_lane_guides after insert or update or delete on public.lane_guides
  for each row execute function public.audit_row_change('lane');
create trigger audit_lane_guide_spells after insert or update or delete on public.lane_guide_spells
  for each row execute function public.audit_row_change('lane');
create trigger audit_lane_guide_emblems after insert or update or delete on public.lane_guide_emblems
  for each row execute function public.audit_row_change('lane');

-- ---------- RLS: public reads published, live guides; only admins write ----------
alter table public.lane_guides enable row level security;
alter table public.lane_guide_spells enable row level security;
alter table public.lane_guide_emblems enable row level security;

create policy "lane_guides: public read published"
  on public.lane_guides for select to anon, authenticated
  using ((is_published and deleted_at is null) or public.is_admin());

create policy "lane_guide_spells: public read with guide"
  on public.lane_guide_spells for select to anon, authenticated
  using (exists (
    select 1 from public.lane_guides g
    where g.lane = lane_guide_spells.lane and ((g.is_published and g.deleted_at is null) or public.is_admin())
  ));

create policy "lane_guide_emblems: public read with guide"
  on public.lane_guide_emblems for select to anon, authenticated
  using (exists (
    select 1 from public.lane_guides g
    where g.lane = lane_guide_emblems.lane and ((g.is_published and g.deleted_at is null) or public.is_admin())
  ));

do $$
declare
  t text;
begin
  foreach t in array array['lane_guides', 'lane_guide_spells', 'lane_guide_emblems'] loop
    execute format('create policy %I on public.%I for insert to authenticated with check (public.is_admin())', t || ': admin insert', t);
    execute format('create policy %I on public.%I for update to authenticated using (public.is_admin()) with check (public.is_admin())', t || ': admin update', t);
    execute format('create policy %I on public.%I for delete to authenticated using (public.is_admin())', t || ': admin delete', t);
  end loop;
end;
$$;
