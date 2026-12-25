import {
  normalizeSearchText,
  type BattleSpell,
  type Build,
  type Difficulty,
  type Emblem,
  type GameVersion,
  type Hero,
  type HeroCounter,
  type HeroRole,
  type HeroSkill,
  type Item,
  type LaneGuide,
  type ItemCategory,
  type Lane,
} from '@abouelela/shared';

import { META_KEYS, type DatasetOrigin } from './importer';
import type { SqlExecutor, SqlValue } from './types';

/**
 * Read-only queries over the local game-knowledge database.
 * Every function takes the executor explicitly so it can run against expo-sqlite on device
 * or node:sqlite in tests.
 */

type DataRow = { data: string };
const parse = <T>(rows: DataRow[]): T[] => rows.map((r) => JSON.parse(r.data) as T);
const parseOne = <T>(row: DataRow | null): T | null => (row ? (JSON.parse(row.data) as T) : null);

/** Escape LIKE wildcards in user input. */
const likeTerm = (text: string) => `%${text.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;

export interface DataInfo {
  dataVersion: number;
  gameVersionId: string;
  schemaVersion: number;
  origin: DatasetOrigin;
  importedAt: string;
  checksum: string | null;
}

export async function getDataInfo(db: SqlExecutor): Promise<DataInfo | null> {
  const rows = await db.getAllAsync<{ key: string; value: string }>('SELECT key, value FROM meta', []);
  const meta = new Map(rows.map((r) => [r.key, r.value]));
  const dataVersion = Number(meta.get(META_KEYS.dataVersion));
  if (!Number.isFinite(dataVersion) || dataVersion <= 0) return null;
  return {
    dataVersion,
    gameVersionId: meta.get(META_KEYS.gameVersionId) ?? '',
    schemaVersion: Number(meta.get(META_KEYS.schemaVersion) ?? 1),
    origin: (meta.get(META_KEYS.origin) as DatasetOrigin | undefined) ?? 'bundled',
    importedAt: meta.get(META_KEYS.importedAt) ?? '',
    checksum: meta.get(META_KEYS.checksum) || null,
  };
}

export async function getCurrentGameVersion(db: SqlExecutor): Promise<GameVersion | null> {
  return parseOne<GameVersion>(
    await db.getFirstAsync<DataRow>(
      'SELECT data FROM game_versions ORDER BY is_current DESC, released_at DESC LIMIT 1',
      [],
    ),
  );
}

// ------------------------------------------------------------------ heroes

export interface HeroFilters {
  query?: string;
  roles?: HeroRole[];
  lanes?: Lane[];
  difficulties?: Difficulty[];
  metaOnly?: boolean;
}

export async function getHeroes(db: SqlExecutor, filters: HeroFilters = {}): Promise<Hero[]> {
  const where: string[] = [];
  const params: SqlValue[] = [];

  const query = filters.query ? normalizeSearchText(filters.query) : '';
  if (query) {
    where.push("search_text LIKE ? ESCAPE '\\'");
    params.push(likeTerm(query));
  }
  if (filters.roles?.length) {
    where.push(`(${filters.roles.map(() => 'roles LIKE ?').join(' OR ')})`);
    params.push(...filters.roles.map((r) => `%,${r},%`));
  }
  if (filters.lanes?.length) {
    where.push(`(${filters.lanes.map(() => 'lanes LIKE ?').join(' OR ')})`);
    params.push(...filters.lanes.map((l) => `%,${l},%`));
  }
  if (filters.difficulties?.length) {
    where.push(`difficulty IN (${filters.difficulties.map(() => '?').join(', ')})`);
    params.push(...filters.difficulties);
  }
  if (filters.metaOnly) where.push('is_meta = 1');

  const sql = `SELECT data FROM heroes ${where.length ? `WHERE ${where.join(' AND ')}` : ''} ORDER BY name_en COLLATE NOCASE`;
  return parse<Hero>(await db.getAllAsync<DataRow>(sql, params));
}

/** Meta heroes first, best tier first. */
export async function getFeaturedHeroes(db: SqlExecutor, limit = 6): Promise<Hero[]> {
  return parse<Hero>(
    await db.getAllAsync<DataRow>(
      `SELECT data FROM heroes
       ORDER BY is_meta DESC,
         CASE tier WHEN 'S' THEN 0 WHEN 'A' THEN 1 WHEN 'B' THEN 2 WHEN 'C' THEN 3 ELSE 4 END,
         name_en COLLATE NOCASE
       LIMIT ?`,
      [limit],
    ),
  );
}

export async function getHero(db: SqlExecutor, id: string): Promise<Hero | null> {
  return parseOne<Hero>(await db.getFirstAsync<DataRow>('SELECT data FROM heroes WHERE id = ?', [id]));
}

export async function getHeroesByIds(db: SqlExecutor, ids: readonly string[]): Promise<Hero[]> {
  if (ids.length === 0) return [];
  return parse<Hero>(
    await db.getAllAsync<DataRow>(`SELECT data FROM heroes WHERE id IN (${ids.map(() => '?').join(', ')})`, [...ids]),
  );
}

export async function getHeroSkills(db: SqlExecutor, heroId: string): Promise<HeroSkill[]> {
  return parse<HeroSkill>(
    await db.getAllAsync<DataRow>('SELECT data FROM hero_skills WHERE hero_id = ? ORDER BY sort_order', [heroId]),
  );
}

export async function getAllSkills(db: SqlExecutor): Promise<HeroSkill[]> {
  return parse<HeroSkill>(await db.getAllAsync<DataRow>('SELECT data FROM hero_skills ORDER BY hero_id, sort_order', []));
}

export async function getSkillsByIds(db: SqlExecutor, ids: readonly string[]): Promise<HeroSkill[]> {
  if (ids.length === 0) return [];
  return parse<HeroSkill>(
    await db.getAllAsync<DataRow>(
      `SELECT data FROM hero_skills WHERE id IN (${ids.map(() => '?').join(', ')}) ORDER BY hero_id, sort_order`,
      [...ids],
    ),
  );
}

export interface CounterWithHero {
  counter: HeroCounter;
  hero: Hero;
}

/** Heroes that are strong against `heroId`, strongest first. */
export async function getCountersFor(db: SqlExecutor, heroId: string): Promise<CounterWithHero[]> {
  const rows = await db.getAllAsync<{ counter: string; hero: string }>(
    `SELECT c.data AS counter, h.data AS hero
     FROM hero_counters c JOIN heroes h ON h.id = c.counter_hero_id
     WHERE c.hero_id = ? ORDER BY c.effectiveness DESC`,
    [heroId],
  );
  return rows.map((r) => ({ counter: JSON.parse(r.counter) as HeroCounter, hero: JSON.parse(r.hero) as Hero }));
}

/** Heroes that `heroId` is strong against, strongest first. */
export async function getStrongAgainst(db: SqlExecutor, heroId: string): Promise<CounterWithHero[]> {
  const rows = await db.getAllAsync<{ counter: string; hero: string }>(
    `SELECT c.data AS counter, h.data AS hero
     FROM hero_counters c JOIN heroes h ON h.id = c.hero_id
     WHERE c.counter_hero_id = ? ORDER BY c.effectiveness DESC`,
    [heroId],
  );
  return rows.map((r) => ({ counter: JSON.parse(r.counter) as HeroCounter, hero: JSON.parse(r.hero) as Hero }));
}

export async function getAllCounters(db: SqlExecutor): Promise<HeroCounter[]> {
  return parse<HeroCounter>(await db.getAllAsync<DataRow>('SELECT data FROM hero_counters', []));
}

// ------------------------------------------------------------------ items

export async function getItems(db: SqlExecutor, category?: ItemCategory): Promise<Item[]> {
  const rows = category
    ? await db.getAllAsync<DataRow>('SELECT data FROM items WHERE category = ? ORDER BY tier DESC, price DESC', [category])
    : await db.getAllAsync<DataRow>('SELECT data FROM items ORDER BY category, tier DESC, price DESC', []);
  return parse<Item>(rows);
}

export async function getItem(db: SqlExecutor, id: string): Promise<Item | null> {
  return parseOne<Item>(await db.getFirstAsync<DataRow>('SELECT data FROM items WHERE id = ?', [id]));
}

export async function getItemsByIds(db: SqlExecutor, ids: readonly string[]): Promise<Item[]> {
  if (ids.length === 0) return [];
  const items = parse<Item>(
    await db.getAllAsync<DataRow>(`SELECT data FROM items WHERE id IN (${ids.map(() => '?').join(', ')})`, [...ids]),
  );
  const byId = new Map(items.map((i) => [i.id, i]));
  return ids.map((id) => byId.get(id)).filter((i): i is Item => i !== undefined);
}

export interface ItemRecipe {
  /** What this item is built from. */
  components: { item: Item; quantity: number }[];
  /** What this item builds into. */
  buildsInto: Item[];
}

export async function getItemRecipe(db: SqlExecutor, itemId: string): Promise<ItemRecipe> {
  const components = await db.getAllAsync<{ data: string; quantity: number }>(
    `SELECT i.data, c.quantity FROM item_components c JOIN items i ON i.id = c.component_item_id
     WHERE c.item_id = ? ORDER BY i.price DESC`,
    [itemId],
  );
  const parents = await db.getAllAsync<DataRow>(
    `SELECT i.data FROM item_components c JOIN items i ON i.id = c.item_id
     WHERE c.component_item_id = ? ORDER BY i.price DESC`,
    [itemId],
  );
  return {
    components: components.map((r) => ({ item: JSON.parse(r.data) as Item, quantity: r.quantity })),
    buildsInto: parse<Item>(parents),
  };
}

// ------------------------------------------------------------------ emblems, spells, builds

export async function getEmblems(db: SqlExecutor): Promise<Emblem[]> {
  return parse<Emblem>(await db.getAllAsync<DataRow>('SELECT data FROM emblems ORDER BY id', []));
}

export async function getEmblem(db: SqlExecutor, id: string): Promise<Emblem | null> {
  return parseOne<Emblem>(await db.getFirstAsync<DataRow>('SELECT data FROM emblems WHERE id = ?', [id]));
}

const LANE_ORDER = ['exp', 'gold', 'mid', 'jungle', 'roam'];

export async function getLaneGuides(db: SqlExecutor): Promise<LaneGuide[]> {
  const guides = parse<LaneGuide>(await db.getAllAsync<DataRow>('SELECT data FROM lane_guides', []));
  return guides.sort((a, b) => LANE_ORDER.indexOf(a.lane) - LANE_ORDER.indexOf(b.lane));
}

export async function getLaneGuide(db: SqlExecutor, lane: string): Promise<LaneGuide | null> {
  return parseOne<LaneGuide>(await db.getFirstAsync<DataRow>('SELECT data FROM lane_guides WHERE lane = ?', [lane]));
}

export async function getBattleSpells(db: SqlExecutor): Promise<BattleSpell[]> {
  return parse<BattleSpell>(await db.getAllAsync<DataRow>('SELECT data FROM battle_spells ORDER BY id', []));
}

export async function getBattleSpell(db: SqlExecutor, id: string): Promise<BattleSpell | null> {
  return parseOne<BattleSpell>(await db.getFirstAsync<DataRow>('SELECT data FROM battle_spells WHERE id = ?', [id]));
}

/**
 * Rows written by an older dataset schema may lack fields added later (spare items, skill
 * priority). Fill the defaults the Zod schema would apply so screens never see `undefined`.
 */
function normalizeBuild(build: Build): Build {
  return { ...build, spareItemIds: build.spareItemIds ?? [], skillPriority: build.skillPriority ?? [] };
}

export async function getBuildsForHero(db: SqlExecutor, heroId: string): Promise<Build[]> {
  return parse<Build>(await db.getAllAsync<DataRow>('SELECT data FROM builds WHERE hero_id = ? ORDER BY id', [heroId])).map(normalizeBuild);
}

/** Every editorial build in the offline dataset (builds browser). */
export async function getAllBuilds(db: SqlExecutor): Promise<Build[]> {
  return parse<Build>(await db.getAllAsync<DataRow>('SELECT data FROM builds ORDER BY hero_id', [])).map(normalizeBuild);
}

export async function getBuild(db: SqlExecutor, id: string): Promise<Build | null> {
  const build = parseOne<Build>(await db.getFirstAsync<DataRow>('SELECT data FROM builds WHERE id = ?', [id]));
  return build ? normalizeBuild(build) : null;
}

// ------------------------------------------------------------------ global search

export type SearchResult =
  | { type: 'hero'; id: string; hero: Hero }
  | { type: 'counter'; id: string; hero: Hero; counterCount: number }
  | { type: 'item'; id: string; item: Item }
  | { type: 'emblem'; id: string; emblem: Emblem }
  | { type: 'spell'; id: string; spell: BattleSpell };

export interface SearchResults {
  query: string;
  heroes: Extract<SearchResult, { type: 'hero' }>[];
  counters: Extract<SearchResult, { type: 'counter' }>[];
  items: Extract<SearchResult, { type: 'item' }>[];
  emblems: Extract<SearchResult, { type: 'emblem' }>[];
  spells: Extract<SearchResult, { type: 'spell' }>[];
  total: number;
}

/** Offline search across heroes, counter matchups, items, emblems and battle spells. */
export async function searchGameData(db: SqlExecutor, rawQuery: string, limitPerType = 8): Promise<SearchResults> {
  const query = normalizeSearchText(rawQuery);
  const empty: SearchResults = { query, heroes: [], counters: [], items: [], emblems: [], spells: [], total: 0 };
  if (!query) return empty;

  const term = likeTerm(query);
  const prefix = `${query.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
  // Rank prefix matches above infix matches.
  const order = "ORDER BY CASE WHEN search_text LIKE ? ESCAPE '\\' THEN 0 ELSE 1 END";

  const [heroRows, itemRows, emblemRows, spellRows] = await Promise.all([
    db.getAllAsync<{ data: string; counters: number }>(
      `SELECT data, (SELECT COUNT(*) FROM hero_counters c WHERE c.hero_id = heroes.id) AS counters
       FROM heroes WHERE search_text LIKE ? ESCAPE '\\' ${order}, name_en LIMIT ?`,
      [term, prefix, limitPerType],
    ),
    db.getAllAsync<DataRow>(
      `SELECT data FROM items WHERE search_text LIKE ? ESCAPE '\\' ${order}, tier DESC, price DESC LIMIT ?`,
      [term, prefix, limitPerType],
    ),
    db.getAllAsync<DataRow>(`SELECT data FROM emblems WHERE search_text LIKE ? ESCAPE '\\' ${order} LIMIT ?`, [
      term,
      prefix,
      limitPerType,
    ]),
    db.getAllAsync<DataRow>(`SELECT data FROM battle_spells WHERE search_text LIKE ? ESCAPE '\\' ${order} LIMIT ?`, [
      term,
      prefix,
      limitPerType,
    ]),
  ]);

  const heroes = heroRows.map((r) => ({ hero: JSON.parse(r.data) as Hero, counters: r.counters }));
  const results: SearchResults = {
    query,
    heroes: heroes.map(({ hero }) => ({ type: 'hero', id: hero.id, hero })),
    counters: heroes
      .filter((h) => h.counters > 0)
      .map(({ hero, counters }) => ({ type: 'counter', id: `counter:${hero.id}`, hero, counterCount: counters })),
    items: parse<Item>(itemRows).map((item) => ({ type: 'item', id: item.id, item })),
    emblems: parse<Emblem>(emblemRows).map((emblem) => ({ type: 'emblem', id: emblem.id, emblem })),
    spells: parse<BattleSpell>(spellRows).map((spell) => ({ type: 'spell', id: spell.id, spell })),
    total: 0,
  };
  results.total =
    results.heroes.length + results.counters.length + results.items.length + results.emblems.length + results.spells.length;
  return results;
}
