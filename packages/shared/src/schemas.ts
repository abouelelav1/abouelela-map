import { z } from 'zod';

import {
  DATA_SOURCES,
  DIFFICULTIES,
  EDITORIAL_STATUSES,
  TRANSLATION_STATUSES,
  HERO_ROLES,
  ITEM_CATEGORIES,
  LANES,
  SKILL_SLOTS,
} from './constants';

/**
 * Zod schemas for the game-knowledge dataset.
 * The same shape is used by the bundled seed JSON, the Supabase `data_versions.payload`
 * snapshots and the admin bulk import/export — keep them in sync with the SQL migration.
 */

export const slugSchema = z
  .string()
  .max(64)
  .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'must be a lowercase-kebab slug');

export const gameVersionIdSchema = z.string().regex(/^[0-9]+(\.[0-9]+){1,3}$/, 'must look like 1.9.62');

const nonEmpty = z.string().trim().min(1);

/** Both languages required — used for all editorial content. */
export const localizedTextSchema = z.object({ en: nonEmpty, ar: nonEmpty });

export const heroRoleSchema = z.enum(HERO_ROLES);
export const laneSchema = z.enum(LANES);
export const difficultySchema = z.enum(DIFFICULTIES);
export const itemCategorySchema = z.enum(ITEM_CATEGORIES);
export const skillSlotSchema = z.enum(SKILL_SLOTS);
/** Slots that can be levelled up (the passive cannot). */
export const skillUpgradeSlotSchema = z.enum(['s1', 's2', 's3', 'ultimate']);
export const dataSourceSchema = z.enum(DATA_SOURCES);
export const editorialStatusSchema = z.enum(EDITORIAL_STATUSES);
export const translationStatusSchema = z.enum(TRANSLATION_STATUSES);
/** Defaults keep older datasets (all editorial, all reviewed) valid. */
const translation = { translationStatus: translationStatusSchema.default('reviewed') };

export const STAT_KEYS = [
  'physical_attack',
  'magic_power',
  'adaptive_attack',
  'attack_speed',
  'crit_chance',
  'hp',
  'mana',
  'physical_defense',
  'magic_defense',
  'hybrid_defense',
  'movement_speed',
  'cooldown_reduction',
  'lifesteal',
  'spell_vamp',
  'physical_penetration',
  'magic_penetration',
  'adaptive_penetration',
  'hp_regen',
  'mana_regen',
] as const;
export const statKeySchema = z.enum(STAT_KEYS);
export type StatKey = z.infer<typeof statKeySchema>;

export const statValueSchema = z.object({
  stat: statKeySchema,
  value: z.number(),
  unit: z.enum(['flat', 'percent']),
});

const provenance = {
  dataSource: dataSourceSchema,
  gameVersionId: gameVersionIdSchema,
};

export const gameVersionSchema = z.object({
  id: gameVersionIdSchema,
  name: localizedTextSchema,
  releasedAt: z.iso.date(),
  isCurrent: z.boolean(),
  notes: localizedTextSchema.nullable(),
});

const rating = z.number().int().min(0).max(100);

/**
 * 0–100 per axis. Editorial heroes have all five. Facts-only heroes take durability / offense /
 * control from Moonton's official hero stats and leave axes without a source as null (never guessed).
 */
export const heroRatingsSchema = z.object({
  durability: rating.nullable(),
  offense: rating.nullable(),
  control: rating.nullable(),
  mobility: rating.nullable(),
  support: rating.nullable(),
});

export const heroComboSchema = z.object({
  sequence: z.array(skillSlotSchema).min(2),
  description: localizedTextSchema,
});

export const heroSchema = z.object({
  id: slugSchema,
  name: localizedTextSchema,
  title: localizedTextSchema,
  roles: z.array(heroRoleSchema).min(1).max(2),
  lanes: z.array(laneSchema).min(1).max(3),
  difficulty: difficultySchema,
  specialties: z.array(localizedTextSchema),
  /** Null only for facts-only heroes (guide not written yet). */
  overview: localizedTextSchema.nullable(),
  ratings: heroRatingsSchema,
  phaseTips: z.object({ early: localizedTextSchema, mid: localizedTextSchema, late: localizedTextSchema }).nullable(),
  combos: z.array(heroComboSchema),
  recommendedEmblemIds: z.array(slugSchema),
  recommendedSpellIds: z.array(slugSchema),
  tier: z.enum(['S', 'A', 'B', 'C']).nullable(),
  isMeta: z.boolean(),
  /** Licensed portrait / splash art. Null until rights are cleared — the app draws SVG art instead. */
  imageUrl: z.url().nullable().default(null),
  editorialStatus: editorialStatusSchema.default('full'),
  ...translation,
  ...provenance,
}).superRefine((hero, ctx) => {
  if (hero.editorialStatus !== 'full') return;
  // A full editorial guide is complete: overview, tips and all five ratings.
  if (!hero.overview) ctx.addIssue({ code: 'custom', path: ['overview'], message: 'required for editorial heroes' });
  if (!hero.phaseTips) ctx.addIssue({ code: 'custom', path: ['phaseTips'], message: 'required for editorial heroes' });
  for (const [key, value] of Object.entries(hero.ratings)) {
    if (value === null) ctx.addIssue({ code: 'custom', path: ['ratings', key], message: 'required for editorial heroes' });
  }
});

export const heroSkillSchema = z.object({
  id: slugSchema,
  heroId: slugSchema,
  slot: skillSlotSchema,
  name: localizedTextSchema,
  description: localizedTextSchema,
  cooldownSeconds: z.number().nonnegative().nullable(),
  manaCost: z.number().int().nonnegative().nullable(),
  tags: z.array(z.string()),
  ...translation,
});

export const heroCounterSchema = z.object({
  heroId: slugSchema,
  counterHeroId: slugSchema,
  effectiveness: z.number().int().min(0).max(100),
  /** Our explanation. Null only for reference matchups (official relation, explanation not written yet). */
  reason: localizedTextSchema.nullable(),
  keySkillIds: z.array(slugSchema),
  recommendedItemIds: z.array(slugSchema),
  mistakesToAvoid: localizedTextSchema.nullable(),
  ...provenance,
}).refine((c) => c.reason !== null || c.dataSource === 'reference', { path: ['reason'], message: 'required unless dataSource is reference' });

export const itemSchema = z.object({
  id: slugSchema,
  name: localizedTextSchema,
  category: itemCategorySchema,
  tier: z.number().int().min(1).max(3),
  price: z.number().int().nonnegative(),
  stats: z.array(statValueSchema),
  /** Description is null when only the ability name is known (reference items). */
  passive: z.object({ name: localizedTextSchema, description: localizedTextSchema.nullable() }).nullable(),
  whenToBuy: localizedTextSchema.nullable(),
  whenNotToBuy: localizedTextSchema.nullable(),
  alternativeItemIds: z.array(slugSchema),
  /** Licensed item icon. Null until rights are cleared — the app draws a category icon instead. */
  iconUrl: z.url().nullable().default(null),
  ...translation,
  ...provenance,
});

export const itemComponentSchema = z.object({
  itemId: slugSchema,
  componentItemId: slugSchema,
  quantity: z.number().int().min(1).max(3),
});

export const emblemTalentSchema = z.object({
  id: slugSchema,
  tier: z.number().int().min(1).max(3),
  name: localizedTextSchema,
  description: localizedTextSchema,
});

export const emblemSchema = z.object({
  id: slugSchema,
  name: localizedTextSchema,
  description: localizedTextSchema,
  recommendedRoles: z.array(heroRoleSchema),
  attributes: z.array(statValueSchema),
  talents: z.array(emblemTalentSchema).min(1),
  ...provenance,
});

export const battleSpellSchema = z.object({
  id: slugSchema,
  name: localizedTextSchema,
  description: localizedTextSchema,
  cooldownSeconds: z.number().int().positive(),
  recommendedRoles: z.array(heroRoleSchema),
  recommendedLanes: z.array(laneSchema),
  tips: localizedTextSchema.nullable(),
  ...translation,
  ...provenance,
});

/** Editorial role & lane guide (rotation, positioning, objectives) — one per lane. */
export const laneGuideSchema = z.object({
  lane: laneSchema,
  title: localizedTextSchema,
  summary: localizedTextSchema,
  primaryRoles: z.array(heroRoleSchema).min(1),
  rotation: z.object({ early: localizedTextSchema, mid: localizedTextSchema, late: localizedTextSchema }),
  positioning: z.array(localizedTextSchema).min(1),
  objectives: z.array(localizedTextSchema).min(1),
  mistakes: z.array(localizedTextSchema),
  recommendedSpellIds: z.array(slugSchema),
  recommendedEmblemIds: z.array(slugSchema),
  ...provenance,
});

export const buildSchema = z.object({
  id: z.uuid(),
  heroId: slugSchema,
  title: localizedTextSchema,
  notes: localizedTextSchema.nullable(),
  lane: laneSchema.nullable(),
  emblemId: slugSchema.nullable(),
  emblemTalentIds: z.array(slugSchema),
  battleSpellId: slugSchema.nullable(),
  itemIds: z.array(slugSchema).length(6),
  /** Situational swaps shown as "Spare Items" next to the core six. */
  spareItemIds: z.array(slugSchema).max(2).default([]),
  /** Skill upgrade order, e.g. ULT → S1 → S2 (empty when the build gives no guidance). */
  skillPriority: z.array(skillUpgradeSlotSchema).max(3).default([]),
  ...provenance,
});

export const datasetMetaSchema = z.object({
  schemaVersion: z.number().int().positive(),
  dataVersion: z.number().int().positive(),
  gameVersionId: gameVersionIdSchema,
  generatedAt: z.iso.datetime(),
  disclaimer: localizedTextSchema,
});

export const gameDatasetSchema = z.object({
  meta: datasetMetaSchema,
  gameVersions: z.array(gameVersionSchema).min(1),
  heroes: z.array(heroSchema),
  heroSkills: z.array(heroSkillSchema),
  heroCounters: z.array(heroCounterSchema),
  items: z.array(itemSchema),
  itemComponents: z.array(itemComponentSchema),
  emblems: z.array(emblemSchema),
  battleSpells: z.array(battleSpellSchema),
  builds: z.array(buildSchema),
  /** Added in dataset v3; older remote snapshots without it still parse. */
  laneGuides: z.array(laneGuideSchema).default([]),
});

export type GameVersion = z.infer<typeof gameVersionSchema>;
export type HeroRatings = z.infer<typeof heroRatingsSchema>;
export type HeroCombo = z.infer<typeof heroComboSchema>;
export type Hero = z.infer<typeof heroSchema>;
export type HeroSkill = z.infer<typeof heroSkillSchema>;
export type HeroCounter = z.infer<typeof heroCounterSchema>;
export type StatValue = z.infer<typeof statValueSchema>;
export type Item = z.infer<typeof itemSchema>;
export type ItemComponent = z.infer<typeof itemComponentSchema>;
export type EmblemTalent = z.infer<typeof emblemTalentSchema>;
export type Emblem = z.infer<typeof emblemSchema>;
export type BattleSpell = z.infer<typeof battleSpellSchema>;
export type Build = z.infer<typeof buildSchema>;
export type DatasetMeta = z.infer<typeof datasetMetaSchema>;
export type SkillUpgradeSlot = z.infer<typeof skillUpgradeSlotSchema>;
export type LaneGuide = z.infer<typeof laneGuideSchema>;
export type GameDataset = z.infer<typeof gameDatasetSchema>;

/** Referential-integrity problems that Zod's per-field validation cannot catch. */
export function findDatasetIntegrityIssues(data: GameDataset): string[] {
  const issues: string[] = [];
  const heroIds = new Set(data.heroes.map((h) => h.id));
  const itemIds = new Set(data.items.map((i) => i.id));
  const skillIds = new Set(data.heroSkills.map((s) => s.id));
  const emblemIds = new Set(data.emblems.map((e) => e.id));
  const spellIds = new Set(data.battleSpells.map((s) => s.id));
  const versionIds = new Set(data.gameVersions.map((v) => v.id));
  const talentIds = new Map(data.emblems.map((e) => [e.id, new Set(e.talents.map((t) => t.id))]));

  const dupes = (label: string, ids: string[]) => {
    const seen = new Set<string>();
    for (const id of ids) {
      if (seen.has(id)) issues.push(`duplicate ${label} id "${id}"`);
      seen.add(id);
    }
  };
  dupes('hero', data.heroes.map((h) => h.id));
  dupes('skill', data.heroSkills.map((s) => s.id));
  dupes('item', data.items.map((i) => i.id));
  dupes('emblem', data.emblems.map((e) => e.id));
  dupes('battle spell', data.battleSpells.map((s) => s.id));
  dupes('build', data.builds.map((b) => b.id));
  dupes('lane guide', data.laneGuides.map((g) => g.lane));
  for (const guide of data.laneGuides) {
    const where = `lane guide ${guide.lane}`;
    if (!versionIds.has(guide.gameVersionId)) issues.push(`${where}: unknown gameVersionId "${guide.gameVersionId}"`);
    guide.recommendedSpellIds.forEach((id) => spellIds.has(id) || issues.push(`${where}: unknown spell "${id}"`));
    guide.recommendedEmblemIds.forEach((id) => emblemIds.has(id) || issues.push(`${where}: unknown emblem "${id}"`));
  }
  dupes('counter', data.heroCounters.map((c) => `${c.heroId}>${c.counterHeroId}`));
  dupes('hero skill slot', data.heroSkills.map((s) => `${s.heroId}:${s.slot}`));

  if (!versionIds.has(data.meta.gameVersionId)) issues.push(`meta.gameVersionId "${data.meta.gameVersionId}" unknown`);
  if (data.gameVersions.filter((v) => v.isCurrent).length !== 1) issues.push('exactly one game version must be current');

  const checkVersion = (where: string, id: string) => {
    if (!versionIds.has(id)) issues.push(`${where}: unknown gameVersionId "${id}"`);
  };

  for (const hero of data.heroes) {
    checkVersion(`hero ${hero.id}`, hero.gameVersionId);
    hero.recommendedEmblemIds.forEach((id) => emblemIds.has(id) || issues.push(`hero ${hero.id}: unknown emblem "${id}"`));
    hero.recommendedSpellIds.forEach((id) => spellIds.has(id) || issues.push(`hero ${hero.id}: unknown spell "${id}"`));
    const slots = new Set(data.heroSkills.filter((s) => s.heroId === hero.id).map((s) => s.slot));
    if (!slots.has('passive') || !slots.has('ultimate')) issues.push(`hero ${hero.id}: needs a passive and an ultimate`);
    for (const combo of hero.combos) {
      combo.sequence.forEach((slot) => slots.has(slot) || issues.push(`hero ${hero.id}: combo uses missing slot "${slot}"`));
    }
  }
  for (const skill of data.heroSkills) {
    if (!heroIds.has(skill.heroId)) issues.push(`skill ${skill.id}: unknown hero "${skill.heroId}"`);
  }
  for (const c of data.heroCounters) {
    const where = `counter ${c.counterHeroId} vs ${c.heroId}`;
    checkVersion(where, c.gameVersionId);
    if (!heroIds.has(c.heroId)) issues.push(`${where}: unknown hero "${c.heroId}"`);
    if (!heroIds.has(c.counterHeroId)) issues.push(`${where}: unknown counter hero "${c.counterHeroId}"`);
    if (c.heroId === c.counterHeroId) issues.push(`${where}: a hero cannot counter itself`);
    c.keySkillIds.forEach((id) => {
      if (!skillIds.has(id)) issues.push(`${where}: unknown skill "${id}"`);
      else if (!id.startsWith(`${c.counterHeroId}-`)) issues.push(`${where}: key skill "${id}" does not belong to the counter hero`);
    });
    c.recommendedItemIds.forEach((id) => itemIds.has(id) || issues.push(`${where}: unknown item "${id}"`));
  }
  for (const item of data.items) {
    checkVersion(`item ${item.id}`, item.gameVersionId);
    item.alternativeItemIds.forEach((id) => {
      if (!itemIds.has(id)) issues.push(`item ${item.id}: unknown alternative "${id}"`);
      if (id === item.id) issues.push(`item ${item.id}: cannot be its own alternative`);
    });
  }
  for (const comp of data.itemComponents) {
    if (!itemIds.has(comp.itemId)) issues.push(`component: unknown item "${comp.itemId}"`);
    if (!itemIds.has(comp.componentItemId)) issues.push(`component of ${comp.itemId}: unknown item "${comp.componentItemId}"`);
    if (comp.itemId === comp.componentItemId) issues.push(`component: ${comp.itemId} cannot contain itself`);
  }
  for (const emblem of data.emblems) checkVersion(`emblem ${emblem.id}`, emblem.gameVersionId);
  for (const spell of data.battleSpells) checkVersion(`spell ${spell.id}`, spell.gameVersionId);
  for (const build of data.builds) {
    const where = `build ${build.id}`;
    checkVersion(where, build.gameVersionId);
    if (!heroIds.has(build.heroId)) issues.push(`${where}: unknown hero "${build.heroId}"`);
    if (build.emblemId && !emblemIds.has(build.emblemId)) issues.push(`${where}: unknown emblem "${build.emblemId}"`);
    if (build.battleSpellId && !spellIds.has(build.battleSpellId)) issues.push(`${where}: unknown spell "${build.battleSpellId}"`);
    build.itemIds.forEach((id) => itemIds.has(id) || issues.push(`${where}: unknown item "${id}"`));
    if (new Set(build.itemIds).size !== build.itemIds.length) issues.push(`${where}: duplicate items`);
    build.spareItemIds.forEach((id) => {
      if (!itemIds.has(id)) issues.push(`${where}: unknown spare item "${id}"`);
      if (build.itemIds.includes(id)) issues.push(`${where}: spare item "${id}" is already in the core build`);
    });
    if (new Set(build.skillPriority).size !== build.skillPriority.length) issues.push(`${where}: duplicate skill priority`);
    const allowed = build.emblemId ? talentIds.get(build.emblemId) : undefined;
    build.emblemTalentIds.forEach((id) => allowed?.has(id) || issues.push(`${where}: talent "${id}" not in emblem`));
  }
  return issues;
}
