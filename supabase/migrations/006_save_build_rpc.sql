-- =====================================================================================
-- 006 — Atomic save / delete for players' community builds
-- A build spans builds + build_items (6) + build_spare_items (≤2). Saving them from the
-- client one table at a time can leave half-written builds, so the app calls these
-- functions instead. They run as the CALLER (security invoker): every row still goes
-- through the RLS policies of 001/003, so a player can only write their own builds.
-- =====================================================================================

create or replace function public.save_my_build(p_build jsonb, p_is_public boolean default false)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_id uuid := coalesce((p_build ->> 'id')::uuid, gen_random_uuid());
  v_items text[] := array(select jsonb_array_elements_text(coalesce(p_build -> 'itemIds', '[]'::jsonb)));
  v_spares text[] := array(select jsonb_array_elements_text(coalesce(p_build -> 'spareItemIds', '[]'::jsonb)));
  v_title text := btrim(coalesce(p_build -> 'title' ->> 'en', p_build -> 'title' ->> 'ar', ''));
  v_notes text := nullif(btrim(coalesce(p_build -> 'notes' ->> 'en', p_build -> 'notes' ->> 'ar', '')), '');
  v_boots int;
  v_owner uuid;
  i int;
begin
  if v_uid is null then
    raise exception 'sign in required' using errcode = '28000';
  end if;
  if v_title = '' or char_length(v_title) > 60 then
    raise exception 'invalid build title' using errcode = '22023';
  end if;
  if v_notes is not null and char_length(v_notes) > 500 then
    raise exception 'build notes too long' using errcode = '22023';
  end if;
  if cardinality(v_items) <> 6 or (select count(distinct x) from unnest(v_items) x) <> 6 then
    raise exception 'a build needs 6 different items' using errcode = '22023';
  end if;
  if cardinality(v_spares) > 2 or v_spares && v_items then
    raise exception 'invalid spare items' using errcode = '22023';
  end if;
  select count(*) into v_boots from public.items where id = any (v_items) and category = 'movement';
  if v_boots > 1 then
    raise exception 'only one pair of boots per build' using errcode = '22023';
  end if;

  -- Updating someone else's build id is refused explicitly (RLS would hide the row).
  select author_id into v_owner from public.builds where id = v_id;
  if found and v_owner is distinct from v_uid then
    raise exception 'not your build' using errcode = '42501';
  end if;

  insert into public.builds (
    id, hero_id, author_id, title, notes, lane, emblem_id, emblem_talent_ids, battle_spell_id,
    skill_priority, is_public, data_source, game_version_id
  ) values (
    v_id,
    p_build ->> 'heroId',
    v_uid,
    jsonb_build_object('en', v_title, 'ar', v_title),
    case when v_notes is null then null else jsonb_build_object('en', v_notes, 'ar', v_notes) end,
    (p_build ->> 'lane')::public.lane,
    p_build ->> 'emblemId',
    array(select jsonb_array_elements_text(coalesce(p_build -> 'emblemTalentIds', '[]'::jsonb))),
    p_build ->> 'battleSpellId',
    array(select jsonb_array_elements_text(coalesce(p_build -> 'skillPriority', '[]'::jsonb)))::public.skill_slot[],
    p_is_public,
    'community',
    coalesce(p_build ->> 'gameVersionId', (select id from public.game_versions where is_current limit 1))
  )
  on conflict (id) do update set
    hero_id = excluded.hero_id,
    title = excluded.title,
    notes = excluded.notes,
    lane = excluded.lane,
    emblem_id = excluded.emblem_id,
    emblem_talent_ids = excluded.emblem_talent_ids,
    battle_spell_id = excluded.battle_spell_id,
    skill_priority = excluded.skill_priority,
    is_public = excluded.is_public,
    game_version_id = excluded.game_version_id;

  delete from public.build_items where build_id = v_id;
  for i in 1 .. 6 loop
    insert into public.build_items (build_id, slot, item_id) values (v_id, i, v_items[i]);
  end loop;

  delete from public.build_spare_items where build_id = v_id;
  for i in 1 .. coalesce(cardinality(v_spares), 0) loop
    insert into public.build_spare_items (build_id, slot, item_id) values (v_id, i, v_spares[i]);
  end loop;

  return v_id;
end;
$$;

create or replace function public.delete_my_build(p_build_id uuid)
returns boolean
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_deleted int;
begin
  if auth.uid() is null then
    raise exception 'sign in required' using errcode = '28000';
  end if;
  delete from public.builds where id = p_build_id and author_id = auth.uid();
  get diagnostics v_deleted = row_count;
  return v_deleted > 0;
end;
$$;

revoke all on function public.save_my_build(jsonb, boolean) from public, anon;
revoke all on function public.delete_my_build(uuid) from public, anon;
grant execute on function public.save_my_build(jsonb, boolean) to authenticated;
grant execute on function public.delete_my_build(uuid) to authenticated;
