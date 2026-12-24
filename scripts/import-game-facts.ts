/**
 * Merge game FACTS from the git-ignored reference pack (raw-mlbb-assets/data.json, mlbbhub.com)
 * into packages/shared/seed/mlbb-seed.json — the dataset the mobile app imports into SQLite.
 *
 *   npx tsx scripts/import-game-facts.ts                    # merge (fails on missing / outdated translations)
 *   npx tsx scripts/import-game-facts.ts --extract <file>   # write the strings that still need Arabic
 *   npx tsx scripts/import-game-facts.ts --check            # exit 1 when the seed is not up to date
 *
 * Rules (CLAUDE.md "Game Data Policy", owner decision 2026-12-15):
 * - Our editorial entries are never modified. Every run drops previous `reference` entries and
 *   rebuilds them, so re-running is safe and deterministic.
 * - Facts only: names, roles, lanes, difficulty, specialties, official hero stats, skills (game
 *   text), item numbers, spells, Moonton's official matchups. No third-party prose (tips, reasons,
 *   lore, combos explanations), no tiers and no win / pick / ban rates.
 * - Arabic comes from packages/shared/seed/translations/ar/*.json (draft, marked `translationStatus:
 *   'draft'`). Each entry stores a hash of the English it translates; changed English = outdated.
 */
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  canonicalJson,
  DATASET_SCHEMA_VERSION,
  gameDatasetSchema,
  HERO_ROLES,
  STAT_KEYS,
  type BattleSpell,
  type Hero,
  type HeroCounter,
  type HeroSkill,
  type Item,
  type ItemCategory,
  type Lane,
  type HeroRole,
  type SkillSlot,
  type StatKey,
  type StatValue,
} from '../packages/shared/src/index';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const SEED_FILE = join(ROOT, 'packages/shared/seed/mlbb-seed.json');
const TRANSLATIONS_DIR = join(ROOT, 'packages/shared/seed/translations/ar');

/** Patch the reference facts describe (mlbbhub "currentPatch" at scrape time). */
export const REFERENCE_PATCH = '2.2.23';
/** Effectiveness given to an official Moonton matchup (a relation, not a measured strength). */
export const REFERENCE_COUNTER_EFFECTIVENESS = 70;

// ---------------------------------------------------------------- raw pack types

interface RawSkill {
  name: string;
  type: string;
  description: string;
  cooldown: string | null;
  manaCost: string | null;
  tags?: string[];
}
interface RawHeroDetail {
  slug: string;
  name: string;
  title: string;
  role: string[];
  specialty: string[];
  lane: string[];
  flexLanes: string[] | null;
  difficulty: number;
  stats: { durability?: number; offense?: number; controlEffect?: number };
  officialMatchups?: { kind: 'best_ally' | 'counters' | 'countered_by'; heroSlug: string }[];
}
export interface RawData {
  scrapedAt: string;
  heroes: { slug: string; difficulty: number }[];
  heroDetails: Record<string, { detail: { hero: RawHeroDetail; tabData: { skills?: { skills?: RawSkill[] } } } }>;
  items: { slug: string; name: string; categories: string[]; tier: number; cost: number; stats: Record<string, number>; ability?: { kind?: string; name?: string } }[];
  spells: { slug: string; name: string; cooldownSeconds: number; effect: string; effectFull?: string; recommendedRoles: string[] }[];
  spellHeroes: Record<string, { slug: string }[]>;
  assignments: { heroSlug: string; emblemId: string }[];
}

// ---------------------------------------------------------------- translations

type Entry = { src: string } & Record<string, string>;
export interface Translations {
  heroes: Record<string, Entry>;
  skills: Record<string, Entry>;
  items: Record<string, Entry>;
  spells: Record<string, Entry>;
  specialties: Record<string, Entry>;
}
const SECTIONS = ['heroes', 'skills', 'items', 'spells', 'specialties'] as const;
type Section = (typeof SECTIONS)[number];

/** Short fingerprint of the English being translated. */
export const srcHash = (english: Record<string, string>) =>
  createHash('sha1').update(JSON.stringify(Object.entries(english).sort())).digest('hex').slice(0, 10);

export function loadTranslations(dir = TRANSLATIONS_DIR): Translations {
  const out: Translations = { heroes: {}, skills: {}, items: {}, spells: {}, specialties: {} };
  if (!existsSync(dir)) return out;
  for (const file of readdirSync(dir).filter((f) => f.endsWith('.json')).sort()) {
    const part = JSON.parse(readFileSync(join(dir, file), 'utf8')) as Partial<Translations>;
    for (const section of SECTIONS) {
      for (const [key, value] of Object.entries(part[section] ?? {})) {
        if (out[section][key]) throw new Error(`duplicate translation ${section}/${key} in ${file}`);
        out[section][key] = value;
      }
    }
  }
  return out;
}

export interface Needed {
  section: Section;
  key: string;
  english: Record<string, string>;
}

/** Look up Arabic for one entry; records it as needed when missing or outdated. */
class Translator {
  readonly needed: (Needed & { reason: 'missing' | 'outdated' })[] = [];
  constructor(private readonly t: Translations) {}
  get(section: Section, key: string, english: Record<string, string>): Record<string, string> {
    const entry = this.t[section][key];
    const src = srcHash(english);
    if (!entry || Object.keys(english).some((f) => !entry[f]?.trim())) {
      this.needed.push({ section, key, english, reason: 'missing' });
      return Object.fromEntries(Object.keys(english).map((f) => [f, english[f]!]));
    }
    if (entry.src !== src) this.needed.push({ section, key, english, reason: 'outdated' });
    return Object.fromEntries(Object.keys(english).map((f) => [f, entry[f]!.trim()]));
  }
}

// ---------------------------------------------------------------- mapping helpers

const lower = (s: string) => s.trim().toLowerCase();
const slugify = (s: string) => lower(s).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

export const LANE_MAP: Record<string, Lane> = { exp: 'exp', gold: 'gold', mid: 'mid', jungle: 'jungle', roam: 'roam' };
export const DIFFICULTY_MAP = { 1: 'easy', 2: 'medium', 3: 'hard' } as const;
export const CATEGORY_MAP: Record<string, ItemCategory> = { attack: 'attack', magic: 'magic', defense: 'defense', movement: 'movement', jungling: 'jungle', roaming: 'roam' };
export const SKILL_TYPES: Record<string, SkillSlot> = { Passive: 'passive', 'Skill 1': 's1', 'Skill 2': 's2', 'Skill 3': 's3', Ultimate: 'ultimate' };
/** Pack stat key → our stat key + unit. Keys without an equivalent are reported and skipped. */
export const STAT_MAP: Record<string, [StatKey, StatValue['unit']]> = {
  hp: ['hp', 'flat'],
  hpregen: ['hp_regen', 'flat'],
  mp: ['mana', 'flat'],
  mpregen: ['mana_regen', 'flat'],
  physatk: ['physical_attack', 'flat'],
  magicpower: ['magic_power', 'flat'],
  adaptiveatk: ['adaptive_attack', 'flat'],
  adaptiveatkPct: ['adaptive_attack', 'percent'],
  physdefense: ['physical_defense', 'flat'],
  magicdefense: ['magic_defense', 'flat'],
  movespeed: ['movement_speed', 'flat'],
  movespeedPct: ['movement_speed', 'percent'],
  attackspeed: ['attack_speed', 'percent'],
  critchance: ['crit_chance', 'percent'],
  cdreduction: ['cooldown_reduction', 'percent'],
  lifesteal: ['lifesteal', 'percent'],
  spellvamp: ['spell_vamp', 'percent'],
  magicpenFlat: ['magic_penetration', 'flat'],
};
/** Pack items that are the same item as one of ours under an older id. */
export const ITEM_SAME_AS: Record<string, string> = { 'magic-boots': 'magic-shoes' };

const parseSeconds = (v: string | null) => {
  const m = v ? /^(\d+(?:\.\d+)?)s$/.exec(v.trim()) : null;
  return m ? Number(m[1]) : null;
};
const parseInt0 = (v: string | null) => (v && /^\d+$/.test(v.trim()) ? Number(v) : null);
const clampRating = (v: number | undefined) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.min(100, Math.round(v))) : null);

// ---------------------------------------------------------------- merge

type Seed = ReturnType<typeof gameDatasetSchema.parse>;

export interface MergeReport {
  heroes: number;
  skills: number;
  counters: number;
  items: number;
  spells: number;
  skippedStats: string[];
  needed: Translator['needed'];
}

/** Pure merge: editorial seed + raw pack + translations → new seed (+ what still needs Arabic). */
export function mergeFacts(seed: Seed, raw: RawData, translations: Translations): { seed: Seed; report: MergeReport } {
  const tr = new Translator(translations);
  const keep = <T extends { dataSource: string }>(rows: T[]) => rows.filter((r) => r.dataSource !== 'reference');
  const editorialHeroes = keep(seed.heroes);
  const editorialHeroIds = new Set(editorialHeroes.map((h) => h.id));
  const editorialItems = keep(seed.items);
  const ourItemIds = new Set(editorialItems.map((i) => i.id));
  const editorialSpells = keep(seed.battleSpells);
  const ourSpellIds = new Set(editorialSpells.map((s) => s.id));
  const emblemIds = new Set(seed.emblems.map((e) => e.id));
  const skippedStats = new Set<string>();

  // Spells first: heroes reference them.
  const newSpells: BattleSpell[] = raw.spells
    .filter((s) => !ourSpellIds.has(s.slug))
    .sort((a, b) => a.slug.localeCompare(b.slug))
    .map((s) => {
      // `effect` is cut at ~180 chars in the pack; `effectFull` is the complete game text.
      const effect = (s.effectFull ?? s.effect).trim();
      const ar = tr.get('spells', s.slug, { name: s.name, description: effect });
      return {
        id: s.slug,
        name: { en: s.name, ar: ar.name! },
        description: { en: effect, ar: ar.description! },
        cooldownSeconds: Math.max(1, Math.round(s.cooldownSeconds)),
        recommendedRoles: s.recommendedRoles.map(lower).filter((r): r is HeroRole => (HERO_ROLES as readonly string[]).includes(r)),
        recommendedLanes: [],
        tips: null,
        translationStatus: 'draft',
        dataSource: 'reference',
        gameVersionId: REFERENCE_PATCH,
      };
    });
  const spellIds = new Set([...ourSpellIds, ...newSpells.map((s) => s.id)]);

  const specialty = (tag: string) => {
    const ar = tr.get('specialties', tag, { name: tag });
    return { en: tag, ar: ar.name! };
  };

  const newHeroes: Hero[] = [];
  const newSkills: HeroSkill[] = [];
  const slugs = Object.keys(raw.heroDetails).sort();
  for (const slug of slugs) {
    if (editorialHeroIds.has(slug)) continue;
    const h = raw.heroDetails[slug]!.detail.hero;
    const roles = [...new Set(h.role.map(lower))].filter((r): r is HeroRole => (HERO_ROLES as readonly string[]).includes(r)).slice(0, 2);
    const lanes = [...new Set([...h.lane, ...(h.flexLanes ?? [])].map((l) => LANE_MAP[lower(l)]).filter((l): l is Lane => Boolean(l)))].slice(0, 3);
    const difficulty = DIFFICULTY_MAP[(raw.heroes.find((x) => x.slug === slug)?.difficulty ?? h.difficulty) as 1 | 2 | 3] ?? 'medium';
    if (roles.length === 0 || lanes.length === 0) continue;
    const ar = tr.get('heroes', slug, { name: h.name, title: h.title });
    const emblem = raw.assignments.find((a) => a.heroSlug === slug)?.emblemId;
    const emblemId = emblem ? (emblemIds.has(emblem) ? emblem : emblemIds.has(`${emblem}-emblem`) ? `${emblem}-emblem` : null) : null;
    const spellsFor = Object.entries(raw.spellHeroes)
      .filter(([spell, heroes]) => spellIds.has(spell) && heroes.some((x) => x.slug === slug))
      .map(([spell]) => spell)
      .slice(0, 3);
    newHeroes.push({
      id: slug,
      name: { en: h.name, ar: ar.name! },
      title: { en: h.title, ar: ar.title! },
      roles,
      lanes,
      difficulty,
      specialties: [...new Set(h.specialty)].slice(0, 6).map(specialty),
      overview: null,
      ratings: {
        durability: clampRating(h.stats.durability),
        offense: clampRating(h.stats.offense),
        control: clampRating(h.stats.controlEffect),
        mobility: null,
        support: null,
      },
      phaseTips: null,
      combos: [],
      recommendedEmblemIds: emblemId ? [emblemId] : [],
      recommendedSpellIds: spellsFor,
      tier: null,
      isMeta: false,
      imageUrl: null,
      editorialStatus: 'facts',
      translationStatus: 'draft',
      dataSource: 'reference',
      gameVersionId: REFERENCE_PATCH,
    });

    const seen = new Set<SkillSlot>();
    for (const s of raw.heroDetails[slug]!.detail.tabData.skills?.skills ?? []) {
      const slot = SKILL_TYPES[s.type];
      if (!slot || seen.has(slot)) continue;
      seen.add(slot);
      const id = `${slug}-${slot}`;
      const sar = tr.get('skills', id, { name: s.name, description: s.description });
      newSkills.push({
        id,
        heroId: slug,
        slot,
        name: { en: s.name, ar: sar.name! },
        description: { en: s.description, ar: sar.description! },
        cooldownSeconds: parseSeconds(s.cooldown),
        manaCost: parseInt0(s.manaCost),
        tags: [...new Set((s.tags ?? []).map(slugify).filter(Boolean))],
        translationStatus: 'draft',
      });
    }
  }

  const allHeroIds = new Set([...editorialHeroIds, ...newHeroes.map((h) => h.id)]);
  const editorialCounters = keep(seed.heroCounters);
  const pairKey = (a: string, b: string) => `${a}>${b}`;
  const existingPairs = new Set(editorialCounters.map((c) => pairKey(c.heroId, c.counterHeroId)));
  const newCounters = new Map<string, HeroCounter>();
  for (const slug of slugs) {
    for (const m of raw.heroDetails[slug]!.detail.hero.officialMatchups ?? []) {
      if (m.kind === 'best_ally' || m.heroSlug === slug) continue;
      // countered_by: m.heroSlug beats this hero; counters: this hero beats m.heroSlug.
      const [heroId, counterHeroId] = m.kind === 'countered_by' ? [slug, m.heroSlug] : [m.heroSlug, slug];
      if (!allHeroIds.has(heroId) || !allHeroIds.has(counterHeroId)) continue;
      const key = pairKey(heroId, counterHeroId);
      if (existingPairs.has(key) || newCounters.has(key)) continue;
      newCounters.set(key, {
        heroId,
        counterHeroId,
        effectiveness: REFERENCE_COUNTER_EFFECTIVENESS,
        reason: null,
        keySkillIds: [],
        recommendedItemIds: [],
        mistakesToAvoid: null,
        dataSource: 'reference',
        gameVersionId: REFERENCE_PATCH,
      });
    }
  }

  const newItems: Item[] = [];
  for (const i of [...raw.items].sort((a, b) => a.slug.localeCompare(b.slug))) {
    if (ourItemIds.has(i.slug) || ITEM_SAME_AS[i.slug]) continue;
    const category = CATEGORY_MAP[lower(i.categories[0] ?? '')];
    if (!category || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(i.slug)) continue;
    const stats: StatValue[] = [];
    for (const [key, value] of Object.entries(i.stats ?? {})) {
      const mapped = STAT_MAP[key];
      if (!mapped || !(STAT_KEYS as readonly string[]).includes(mapped[0])) {
        skippedStats.add(key);
        continue;
      }
      stats.push({ stat: mapped[0], value, unit: mapped[1] });
    }
    const english: Record<string, string> = { name: i.name };
    if (i.ability?.name) english.passive = i.ability.name;
    const ar = tr.get('items', i.slug, english);
    newItems.push({
      id: i.slug,
      name: { en: i.name, ar: ar.name! },
      category,
      tier: Math.min(3, Math.max(1, Math.round(i.tier))),
      price: Math.max(0, Math.round(i.cost)),
      stats,
      passive: i.ability?.name ? { name: { en: i.ability.name, ar: ar.passive! }, description: null } : null,
      whenToBuy: null,
      whenNotToBuy: null,
      alternativeItemIds: [],
      iconUrl: null,
      translationStatus: 'draft',
      dataSource: 'reference',
      gameVersionId: REFERENCE_PATCH,
    });
  }

  const scrapedDate = raw.scrapedAt.slice(0, 10);
  const gameVersions = [
    ...seed.gameVersions.filter((v) => v.id !== REFERENCE_PATCH),
    {
      id: REFERENCE_PATCH,
      name: { en: `Patch ${REFERENCE_PATCH} (reference facts)`, ar: `باتش ${REFERENCE_PATCH} (حقائق مرجعية)` },
      releasedAt: scrapedDate,
      isCurrent: false,
      notes: {
        en: `Game facts imported on ${scrapedDate} from a public reference pack (date added, not Moonton's release date).`,
        ar: `حقائق اللعبة اتضافت يوم ${scrapedDate} من مرجع عام (ده تاريخ الإضافة، مش تاريخ نزول الباتش من Moonton).`,
      },
    },
  ];

  const merged = {
    ...seed,
    meta: {
      ...seed.meta,
      schemaVersion: DATASET_SCHEMA_VERSION,
      dataVersion: Math.max(seed.meta.dataVersion, 4),
      generatedAt: raw.scrapedAt.replace(/\.\d+Z$/, 'Z'),
      disclaimer: {
        en: 'Editorial dataset written by the MOBA PRO team, plus game facts (heroes, skills, items, official matchups) imported from a public reference. Facts-only entries are marked, Arabic for them is a draft under review. Not official Moonton data.',
        ar: 'بيانات تحريرية من فريق MOBA PRO، ومعاها حقائق اللعبة (أبطال ومهارات ومعدات وماتشات رسمية) من مرجع عام. العناصر اللي فيها حقائق بس متعلّم عليها، والعربي بتاعها مسودة لسه بتتراجع. مش بيانات رسمية من Moonton.',
      },
    },
    gameVersions,
    heroes: [...editorialHeroes, ...newHeroes],
    heroSkills: [...seed.heroSkills.filter((s) => editorialHeroIds.has(s.heroId)), ...newSkills],
    heroCounters: [...editorialCounters, ...[...newCounters.values()].sort((a, b) => pairKey(a.heroId, a.counterHeroId).localeCompare(pairKey(b.heroId, b.counterHeroId)))],
    items: [...editorialItems, ...newItems],
    battleSpells: [...editorialSpells, ...newSpells],
  };

  return {
    seed: merged as Seed,
    report: {
      heroes: newHeroes.length,
      skills: newSkills.length,
      counters: newCounters.size,
      items: newItems.length,
      spells: newSpells.length,
      skippedStats: [...skippedStats].sort(),
      needed: tr.needed,
    },
  };
}

/** Same key order as the parsed schema output, 2-space JSON, trailing newline. */
export const serializeSeed = (seed: Seed) => `${JSON.stringify(seed, null, 2)}\n`;

function main() {
  const args = process.argv.slice(2);
  const extractAt = args.indexOf('--extract');
  const check = args.includes('--check');
  const packFile = join(ROOT, 'raw-mlbb-assets/data.json');
  if (!existsSync(packFile)) {
    console.error('[facts] raw-mlbb-assets/data.json not found. Unpack the reference pack first.');
    process.exit(1);
  }
  const raw = JSON.parse(readFileSync(packFile, 'utf8')) as RawData;
  const seed = gameDatasetSchema.parse(JSON.parse(readFileSync(SEED_FILE, 'utf8')));
  const { seed: merged, report } = mergeFacts(seed, raw, loadTranslations());

  if (extractAt >= 0) {
    const file = resolve(args[extractAt + 1] ?? 'ar-todo.json');
    const todo: Record<string, Record<string, { src: string; reason: string; en: Record<string, string> }>> = {};
    for (const n of report.needed) (todo[n.section] ??= {})[n.key] = { src: srcHash(n.english), reason: n.reason, en: n.english };
    writeFileSync(file, `${JSON.stringify(todo, null, 2)}\n`);
    console.log(`[facts] ${report.needed.length} strings need Arabic → ${file}`);
    return;
  }
  if (report.needed.length) {
    const missing = report.needed.filter((n) => n.reason === 'missing').length;
    console.error(`[facts] ${missing} missing and ${report.needed.length - missing} outdated translations. Run with --extract <file> to list them.`);
    process.exit(1);
  }
  const validated = gameDatasetSchema.parse(merged);
  const output = serializeSeed(validated);
  // Compare meaning, not text: the committed seed may omit schema defaults (e.g. translationStatus
  // 'reviewed' on editorial rows) or order keys differently — both load to the same dataset.
  const current = canonicalJson(gameDatasetSchema.parse(JSON.parse(readFileSync(SEED_FILE, 'utf8'))));
  const upToDate = current === canonicalJson(validated);
  if (check) {
    if (!upToDate) {
      console.error('[facts] mlbb-seed.json is out of date. Run: npx tsx scripts/import-game-facts.ts');
      process.exit(1);
    }
    console.log('[facts] seed up to date');
    return;
  }
  if (!upToDate) writeFileSync(SEED_FILE, output);
  console.log(
    `[facts] reference facts: ${report.heroes} heroes, ${report.skills} skills, ${report.counters} official matchups, ${report.items} items, ${report.spells} spells` +
      (report.skippedStats.length ? ` · stats without an equivalent: ${report.skippedStats.join(', ')}` : ''),
  );
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
