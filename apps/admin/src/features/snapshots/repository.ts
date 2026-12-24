import 'server-only';

import type {
  BattleSpell,
  Build,
  Emblem,
  GameDataset,
  GameVersion,
  Hero,
  HeroCounter,
  HeroRole,
  HeroSkill,
  Item,
  ItemComponent,
  Lane,
  LaneGuide,
  SkillUpgradeSlot,
} from '@abouelela/shared';
import type { SupabaseClient } from '@supabase/supabase-js';

import { fail, mapDbError, ok, type Result } from '@/lib/db/errors';
import type { Localized } from '@/lib/forms';

import { assemblePublishedDataset, type DataVersionRow, type DataVersionWrite } from './domain/snapshot';

const LIST_COLUMNS = 'id,version,game_version_id,schema_version,checksum,changelog,is_published,published_at,published_by,created_at';

export async function listDataVersions(db: SupabaseClient): Promise<Result<DataVersionRow[]>> {
  const { data, error } = await db.from('data_versions').select(LIST_COLUMNS).order('version', { ascending: false }).limit(100);
  if (error) return fail(mapDbError(error) ?? 'unknown');
  return ok((data ?? []) as DataVersionRow[]);
}

export async function getNextDataVersionNumber(db: SupabaseClient): Promise<Result<number>> {
  const { data, error } = await db.from('data_versions').select('version').order('version', { ascending: false }).limit(1);
  if (error) return fail(mapDbError(error) ?? 'unknown');
  const latest = data?.[0]?.version;
  return ok(typeof latest === 'number' ? latest + 1 : 1);
}

/**
 * Highest version that is actually published. The export endpoint must stamp a version the
 * app can resolve in `data_versions`; `getNextDataVersionNumber` would label the download
 * with a version that does not exist yet (and can collide with an unpublished draft).
 */
export async function getLatestPublishedDataVersionNumber(db: SupabaseClient): Promise<Result<number>> {
  const { data, error } = await db.from('data_versions').select('version').eq('is_published', true).order('version', { ascending: false }).limit(1);
  if (error) return fail(mapDbError(error) ?? 'unknown');
  const latest = data?.[0]?.version;
  return ok(typeof latest === 'number' ? latest : 1);
}

export async function publishDataVersion(db: SupabaseClient, write: DataVersionWrite): Promise<Result<{ id: number; version: number; checksum: string }>> {
  const { data, error } = await db.from('data_versions').insert(write).select('id,version,checksum').single();
  if (error) return fail(mapDbError(error) ?? 'unknown');
  return ok({
    id: data.id as number,
    version: data.version as number,
    checksum: data.checksum as string,
  });
}

// ---------- Export published dataset ----------

interface DbGameVersion {
  id: string;
  name: Localized;
  released_at: string;
  is_current: boolean;
  notes: Localized | null;
}

interface DbHero {
  id: string;
  name: Localized;
  title: Localized;
  roles: HeroRole[];
  lanes: Lane[];
  difficulty: Hero['difficulty'];
  specialties: Localized[];
  overview: Localized;
  ratings: { durability?: number; offense?: number; control?: number; mobility?: number; support?: number };
  phase_tips: { early: Localized; mid: Localized; late: Localized };
  combos: Hero['combos'];
  recommended_emblem_ids: string[];
  recommended_spell_ids: string[];
  tier: Hero['tier'];
  is_meta: boolean;
  image_url: string | null;
  data_source: Hero['dataSource'];
  game_version_id: string;
}

interface DbHeroSkill {
  id: string;
  hero_id: string;
  slot: HeroSkill['slot'];
  name: Localized;
  description: Localized;
  cooldown_seconds: number | null;
  mana_cost: number | null;
  tags: string[];
}

interface DbHeroCounter {
  hero_id: string;
  counter_hero_id: string;
  effectiveness: number;
  reason: Localized;
  key_skill_ids: string[];
  recommended_item_ids: string[];
  mistakes_to_avoid: Localized | null;
  data_source: HeroCounter['dataSource'];
  game_version_id: string;
}

interface DbItem {
  id: string;
  name: Localized;
  category: Item['category'];
  tier: number;
  price: number;
  stats: Item['stats'];
  passive: Item['passive'];
  when_to_buy: Localized | null;
  when_not_to_buy: Localized | null;
  alternative_item_ids: string[];
  image_url: string | null;
  data_source: Item['dataSource'];
  game_version_id: string;
}

interface DbItemComponent {
  item_id: string;
  component_item_id: string;
  quantity: number;
}

interface DbEmblem {
  id: string;
  name: Localized;
  description: Localized;
  recommended_roles: HeroRole[];
  attributes: Emblem['attributes'];
  talents: Emblem['talents'];
  data_source: Emblem['dataSource'];
  game_version_id: string;
}

interface DbBattleSpell {
  id: string;
  name: Localized;
  description: Localized;
  cooldown_seconds: number;
  recommended_roles: HeroRole[];
  recommended_lanes: Lane[];
  tips: Localized | null;
  data_source: BattleSpell['dataSource'];
  game_version_id: string;
}

interface DbBuild {
  id: string;
  hero_id: string;
  title: Localized;
  notes: Localized | null;
  lane: Lane | null;
  emblem_id: string | null;
  emblem_talent_ids: string[];
  battle_spell_id: string | null;
  skill_priority: SkillUpgradeSlot[] | null;
  data_source: Build['dataSource'];
  game_version_id: string;
  build_items: { slot: number; item_id: string }[] | null;
  build_spare_items: { slot: number; item_id: string }[] | null;
}

interface DbLaneGuide {
  lane: Lane;
  title: Localized;
  summary: Localized;
  primary_roles: HeroRole[];
  rotation: LaneGuide['rotation'];
  positioning: Localized[];
  objectives: Localized[];
  mistakes: Localized[];
  data_source: LaneGuide['dataSource'];
  game_version_id: string;
  lane_guide_spells: { battle_spell_id: string; sort_order: number }[] | null;
  lane_guide_emblems: { emblem_id: string; sort_order: number }[] | null;
}

export async function exportPublishedDataset(db: SupabaseClient): Promise<Result<GameDataset>> {
  const [
    publishedVersionRes,
    versionsRes,
    heroesRes,
    skillsRes,
    countersRes,
    itemsRes,
    componentsRes,
    emblemsRes,
    spellsRes,
    buildsRes,
    laneGuidesRes,
  ] = await Promise.all([
    getLatestPublishedDataVersionNumber(db),
    db.from('game_versions').select('id,name,released_at,is_current,notes').eq('is_published', true).order('released_at', { ascending: false }),
    db.from('heroes').select('*').eq('is_published', true).is('deleted_at', null).order('id'),
    db.from('hero_skills').select('*').order('hero_id').order('slot'),
    db.from('hero_counters').select('*').eq('is_published', true).order('hero_id').order('effectiveness', { ascending: false }),
    db.from('items').select('*').eq('is_published', true).order('id'),
    db.from('item_components').select('item_id,component_item_id,quantity'),
    db.from('emblems').select('*').eq('is_published', true).order('id'),
    db.from('battle_spells').select('*').eq('is_published', true).order('id'),
    db
      .from('builds')
      .select('id,hero_id,title,notes,lane,emblem_id,emblem_talent_ids,battle_spell_id,skill_priority,data_source,game_version_id,build_items(slot,item_id),build_spare_items(slot,item_id)')
      .eq('is_public', true)
      .eq('data_source', 'editorial')
      .order('id'),
    db
      .from('lane_guides')
      .select('lane,title,summary,primary_roles,rotation,positioning,objectives,mistakes,data_source,game_version_id,lane_guide_spells(battle_spell_id,sort_order),lane_guide_emblems(emblem_id,sort_order)')
      .eq('is_published', true)
      .is('deleted_at', null)
      .order('lane'),
  ]);

  if (!publishedVersionRes.ok) return fail(publishedVersionRes.error);

  const firstError =
    versionsRes.error ??
    heroesRes.error ??
    skillsRes.error ??
    countersRes.error ??
    itemsRes.error ??
    componentsRes.error ??
    emblemsRes.error ??
    spellsRes.error ??
    buildsRes.error ??
    laneGuidesRes.error;
  if (firstError) return fail(mapDbError(firstError) ?? 'unknown');

  const gameVersions: GameVersion[] = ((versionsRes.data ?? []) as unknown as DbGameVersion[]).map((v) => ({
    id: v.id,
    name: v.name,
    releasedAt: v.released_at,
    isCurrent: v.is_current,
    notes: v.notes,
  }));

  const heroRows = (heroesRes.data ?? []) as unknown as DbHero[];
  const publishedHeroIds = new Set(heroRows.map((h) => h.id));

  const heroes: Hero[] = heroRows.map((h) => ({
    id: h.id,
    name: h.name,
    title: h.title,
    roles: h.roles,
    lanes: h.lanes,
    difficulty: h.difficulty,
    specialties: Array.isArray(h.specialties) ? h.specialties : [],
    overview: h.overview,
    ratings: {
      durability: h.ratings?.durability ?? 50,
      offense: h.ratings?.offense ?? 50,
      control: h.ratings?.control ?? 50,
      mobility: h.ratings?.mobility ?? 50,
      support: h.ratings?.support ?? 50,
    },
    phaseTips: h.phase_tips,
    combos: Array.isArray(h.combos) ? h.combos : [],
    recommendedEmblemIds: h.recommended_emblem_ids ?? [],
    recommendedSpellIds: h.recommended_spell_ids ?? [],
    tier: h.tier,
    isMeta: h.is_meta,
    imageUrl: h.image_url,
    editorialStatus: 'full',
    translationStatus: 'reviewed',
    dataSource: h.data_source,
    gameVersionId: h.game_version_id,
  }));

  const heroSkills: HeroSkill[] = ((skillsRes.data ?? []) as unknown as DbHeroSkill[])
    .filter((s) => publishedHeroIds.has(s.hero_id))
    .map((s) => ({
      id: s.id,
      heroId: s.hero_id,
      slot: s.slot,
      name: s.name,
      description: s.description,
      cooldownSeconds: s.cooldown_seconds === null ? null : Number(s.cooldown_seconds),
      manaCost: s.mana_cost,
      tags: s.tags ?? [],
      translationStatus: 'reviewed',
    }));

  const heroCounters: HeroCounter[] = ((countersRes.data ?? []) as unknown as DbHeroCounter[])
    .filter((c) => publishedHeroIds.has(c.hero_id) && publishedHeroIds.has(c.counter_hero_id))
    .map((c) => ({
      heroId: c.hero_id,
      counterHeroId: c.counter_hero_id,
      effectiveness: c.effectiveness,
      reason: c.reason,
      keySkillIds: c.key_skill_ids ?? [],
      recommendedItemIds: c.recommended_item_ids ?? [],
      mistakesToAvoid: c.mistakes_to_avoid,
      dataSource: c.data_source,
      gameVersionId: c.game_version_id,
    }));

  const itemRows = (itemsRes.data ?? []) as unknown as DbItem[];
  const publishedItemIds = new Set(itemRows.map((i) => i.id));

  const items: Item[] = itemRows.map((i) => ({
    id: i.id,
    name: i.name,
    category: i.category,
    tier: i.tier,
    price: i.price,
    stats: Array.isArray(i.stats) ? i.stats : [],
    passive: i.passive,
    whenToBuy: i.when_to_buy,
    whenNotToBuy: i.when_not_to_buy,
    alternativeItemIds: (i.alternative_item_ids ?? []).filter((alt) => publishedItemIds.has(alt)),
    iconUrl: i.image_url,
    translationStatus: 'reviewed',
    dataSource: i.data_source,
    gameVersionId: i.game_version_id,
  }));

  const itemComponents: ItemComponent[] = ((componentsRes.data ?? []) as unknown as DbItemComponent[])
    .filter((c) => publishedItemIds.has(c.item_id) && publishedItemIds.has(c.component_item_id))
    .map((c) => ({
      itemId: c.item_id,
      componentItemId: c.component_item_id,
      quantity: c.quantity,
    }));

  const emblems: Emblem[] = ((emblemsRes.data ?? []) as unknown as DbEmblem[]).map((e) => ({
    id: e.id,
    name: e.name,
    description: e.description,
    recommendedRoles: e.recommended_roles ?? [],
    attributes: Array.isArray(e.attributes) ? e.attributes : [],
    talents: Array.isArray(e.talents) ? e.talents : [],
    dataSource: e.data_source,
    gameVersionId: e.game_version_id,
  }));

  const battleSpells: BattleSpell[] = ((spellsRes.data ?? []) as unknown as DbBattleSpell[]).map((s) => ({
    id: s.id,
    name: s.name,
    description: s.description,
    cooldownSeconds: s.cooldown_seconds,
    recommendedRoles: s.recommended_roles ?? [],
    recommendedLanes: s.recommended_lanes ?? [],
    tips: s.tips,
    translationStatus: 'reviewed',
    dataSource: s.data_source,
    gameVersionId: s.game_version_id,
  }));

  const builds: Build[] = ((buildsRes.data ?? []) as unknown as DbBuild[])
    .filter((b) => publishedHeroIds.has(b.hero_id) && (b.build_items?.length ?? 0) === 6)
    .map((b) => ({
      id: b.id,
      heroId: b.hero_id,
      title: b.title,
      notes: b.notes,
      lane: b.lane,
      emblemId: b.emblem_id,
      emblemTalentIds: b.emblem_talent_ids ?? [],
      battleSpellId: b.battle_spell_id,
      itemIds: [...(b.build_items ?? [])].sort((a, z) => a.slot - z.slot).map((it) => it.item_id),
      spareItemIds: [...(b.build_spare_items ?? [])].sort((a, z) => a.slot - z.slot).map((it) => it.item_id),
      skillPriority: b.skill_priority ?? [],
      dataSource: b.data_source,
      gameVersionId: b.game_version_id,
    }));

  const laneGuides: LaneGuide[] = ((laneGuidesRes.data ?? []) as unknown as DbLaneGuide[]).map((g) => ({
    lane: g.lane,
    title: g.title,
    summary: g.summary,
    primaryRoles: g.primary_roles,
    rotation: g.rotation,
    positioning: g.positioning,
    objectives: g.objectives,
    mistakes: g.mistakes ?? [],
    recommendedSpellIds: [...(g.lane_guide_spells ?? [])].sort((a, z) => a.sort_order - z.sort_order).map((s) => s.battle_spell_id),
    recommendedEmblemIds: [...(g.lane_guide_emblems ?? [])].sort((a, z) => a.sort_order - z.sort_order).map((e) => e.emblem_id),
    dataSource: g.data_source,
    gameVersionId: g.game_version_id,
  }));

  return ok(
    assemblePublishedDataset({
      dataVersion: publishedVersionRes.data,
      gameVersions,
      heroes,
      heroSkills,
      heroCounters,
      items,
      itemComponents,
      emblems,
      battleSpells,
      builds,
      laneGuides,
    }),
  );
}
