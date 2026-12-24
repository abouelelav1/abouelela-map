import { DATASET_SCHEMA_VERSION } from '@abouelela/shared';

import type { SqlDatabase } from './types';

/**
 * Local read-only game-knowledge schema. Rows keep the validated dataset record as JSON in
 * `data`, plus a few denormalised columns used for filtering, sorting and search.
 * Bump LOCAL_SCHEMA_VERSION and add a migration step whenever the DDL changes.
 */
export const LOCAL_SCHEMA_VERSION = 2;

/** Highest `data_versions.schema_version` this build of the app understands. */
export const SUPPORTED_DATASET_SCHEMA_VERSION = DATASET_SCHEMA_VERSION;

const V1 = `
CREATE TABLE IF NOT EXISTS meta (
  key TEXT PRIMARY KEY NOT NULL,
  value TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS game_versions (
  id TEXT PRIMARY KEY NOT NULL,
  is_current INTEGER NOT NULL DEFAULT 0,
  released_at TEXT NOT NULL,
  data TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS heroes (
  id TEXT PRIMARY KEY NOT NULL,
  name_en TEXT NOT NULL,
  name_ar TEXT NOT NULL,
  roles TEXT NOT NULL,
  lanes TEXT NOT NULL,
  difficulty TEXT NOT NULL,
  tier TEXT,
  is_meta INTEGER NOT NULL DEFAULT 0,
  search_text TEXT NOT NULL,
  data TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS heroes_name_en_idx ON heroes (name_en);
CREATE TABLE IF NOT EXISTS hero_skills (
  id TEXT PRIMARY KEY NOT NULL,
  hero_id TEXT NOT NULL,
  sort_order INTEGER NOT NULL,
  data TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS hero_skills_hero_idx ON hero_skills (hero_id, sort_order);
CREATE TABLE IF NOT EXISTS hero_counters (
  hero_id TEXT NOT NULL,
  counter_hero_id TEXT NOT NULL,
  effectiveness INTEGER NOT NULL,
  data TEXT NOT NULL,
  PRIMARY KEY (hero_id, counter_hero_id)
);
CREATE INDEX IF NOT EXISTS hero_counters_counter_idx ON hero_counters (counter_hero_id);
CREATE TABLE IF NOT EXISTS items (
  id TEXT PRIMARY KEY NOT NULL,
  category TEXT NOT NULL,
  tier INTEGER NOT NULL,
  price INTEGER NOT NULL,
  name_en TEXT NOT NULL,
  search_text TEXT NOT NULL,
  data TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS items_category_idx ON items (category, tier, price);
CREATE TABLE IF NOT EXISTS item_components (
  item_id TEXT NOT NULL,
  component_item_id TEXT NOT NULL,
  quantity INTEGER NOT NULL,
  PRIMARY KEY (item_id, component_item_id)
);
CREATE INDEX IF NOT EXISTS item_components_component_idx ON item_components (component_item_id);
CREATE TABLE IF NOT EXISTS emblems (
  id TEXT PRIMARY KEY NOT NULL,
  search_text TEXT NOT NULL,
  data TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS battle_spells (
  id TEXT PRIMARY KEY NOT NULL,
  search_text TEXT NOT NULL,
  data TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS builds (
  id TEXT PRIMARY KEY NOT NULL,
  hero_id TEXT NOT NULL,
  data TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS builds_hero_idx ON builds (hero_id);
`;

/** v2: editorial role & lane guides (dataset v3). */
const V2 = `
CREATE TABLE IF NOT EXISTS lane_guides (
  lane TEXT PRIMARY KEY NOT NULL,
  data TEXT NOT NULL
);
`;

const MIGRATIONS: Record<number, string> = { 1: V1, 2: V2 };

export async function migrate(db: SqlDatabase): Promise<void> {
  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version', []);
  let current = row?.user_version ?? 0;
  while (current < LOCAL_SCHEMA_VERSION) {
    const next = current + 1;
    const ddl = MIGRATIONS[next];
    if (!ddl) throw new Error(`Missing local migration ${next}`);
    await db.transaction(async (tx) => {
      await tx.execAsync(ddl);
    });
    await db.execAsync(`PRAGMA user_version = ${next}`);
    current = next;
  }
}

export const GAME_TABLES = [
  'game_versions',
  'heroes',
  'hero_skills',
  'hero_counters',
  'items',
  'item_components',
  'emblems',
  'battle_spells',
  'builds',
  'lane_guides',
] as const;
