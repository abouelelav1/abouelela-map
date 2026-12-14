import {
  findDatasetIntegrityIssues,
  gameDatasetSchema,
  normalizeSearchText,
  SKILL_SLOTS,
  type GameDataset,
  type LocalizedText,
} from '@abouelela/shared';

import { GAME_TABLES } from './schema';
import type { SqlDatabase } from './types';

export type DatasetOrigin = 'bundled' | 'remote';

export const META_KEYS = {
  dataVersion: 'data_version',
  gameVersionId: 'game_version_id',
  schemaVersion: 'schema_version',
  origin: 'origin',
  importedAt: 'imported_at',
  checksum: 'checksum',
} as const;

export class DatasetValidationError extends Error {
  constructor(public readonly issues: string[]) {
    super(`Invalid game dataset: ${issues.slice(0, 5).join('; ')}${issues.length > 5 ? '…' : ''}`);
    this.name = 'DatasetValidationError';
  }
}

/** Validate untrusted JSON (bundled or downloaded) into a typed dataset or throw. */
export function parseDataset(raw: unknown): GameDataset {
  const parsed = gameDatasetSchema.safeParse(raw);
  if (!parsed.success) {
    throw new DatasetValidationError(
      parsed.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`),
    );
  }
  const integrity = findDatasetIntegrityIssues(parsed.data);
  if (integrity.length > 0) throw new DatasetValidationError(integrity);
  return parsed.data;
}

const searchable = (...texts: (LocalizedText | string | undefined)[]) =>
  normalizeSearchText(
    texts
      .filter((t): t is LocalizedText | string => t !== undefined)
      .map((t) => (typeof t === 'string' ? t : `${t.en} ${t.ar}`))
      .join(' '),
  );

const csv = (values: readonly string[]) => `,${values.join(',')},`;

/**
 * Atomically replace all local game knowledge with `dataset`.
 * Either the whole dataset lands or nothing changes.
 */
export async function importDataset(
  db: SqlDatabase,
  dataset: GameDataset,
  options: { origin: DatasetOrigin; schemaVersion?: number; checksum?: string | null },
): Promise<void> {
  await db.transaction(async (tx) => {
    for (const table of GAME_TABLES) {
      await tx.runAsync(`DELETE FROM ${table}`, []);
    }

    for (const v of dataset.gameVersions) {
      await tx.runAsync('INSERT INTO game_versions (id, is_current, released_at, data) VALUES (?, ?, ?, ?)', [
        v.id,
        v.isCurrent ? 1 : 0,
        v.releasedAt,
        JSON.stringify(v),
      ]);
    }

    for (const h of dataset.heroes) {
      await tx.runAsync(
        `INSERT INTO heroes (id, name_en, name_ar, roles, lanes, difficulty, tier, is_meta, search_text, data)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          h.id,
          h.name.en,
          h.name.ar,
          csv(h.roles),
          csv(h.lanes),
          h.difficulty,
          h.tier,
          h.isMeta ? 1 : 0,
          searchable(h.id, h.name, h.title),
          JSON.stringify(h),
        ],
      );
    }

    for (const s of dataset.heroSkills) {
      await tx.runAsync('INSERT INTO hero_skills (id, hero_id, sort_order, data) VALUES (?, ?, ?, ?)', [
        s.id,
        s.heroId,
        SKILL_SLOTS.indexOf(s.slot),
        JSON.stringify(s),
      ]);
    }

    for (const c of dataset.heroCounters) {
      await tx.runAsync('INSERT INTO hero_counters (hero_id, counter_hero_id, effectiveness, data) VALUES (?, ?, ?, ?)', [
        c.heroId,
        c.counterHeroId,
        c.effectiveness,
        JSON.stringify(c),
      ]);
    }

    for (const i of dataset.items) {
      await tx.runAsync(
        'INSERT INTO items (id, category, tier, price, name_en, search_text, data) VALUES (?, ?, ?, ?, ?, ?, ?)',
        [i.id, i.category, i.tier, i.price, i.name.en, searchable(i.id, i.name), JSON.stringify(i)],
      );
    }

    for (const c of dataset.itemComponents) {
      await tx.runAsync('INSERT INTO item_components (item_id, component_item_id, quantity) VALUES (?, ?, ?)', [
        c.itemId,
        c.componentItemId,
        c.quantity,
      ]);
    }

    for (const e of dataset.emblems) {
      await tx.runAsync('INSERT INTO emblems (id, search_text, data) VALUES (?, ?, ?)', [
        e.id,
        searchable(e.id, e.name),
        JSON.stringify(e),
      ]);
    }

    for (const s of dataset.battleSpells) {
      await tx.runAsync('INSERT INTO battle_spells (id, search_text, data) VALUES (?, ?, ?)', [
        s.id,
        searchable(s.id, s.name),
        JSON.stringify(s),
      ]);
    }

    for (const b of dataset.builds) {
      await tx.runAsync('INSERT INTO builds (id, hero_id, data) VALUES (?, ?, ?)', [b.id, b.heroId, JSON.stringify(b)]);
    }

    for (const g of dataset.laneGuides) {
      await tx.runAsync('INSERT INTO lane_guides (lane, data) VALUES (?, ?)', [g.lane, JSON.stringify(g)]);
    }

    const meta: Record<string, string> = {
      [META_KEYS.dataVersion]: String(dataset.meta.dataVersion),
      [META_KEYS.gameVersionId]: dataset.meta.gameVersionId,
      [META_KEYS.schemaVersion]: String(options.schemaVersion ?? dataset.meta.schemaVersion),
      [META_KEYS.origin]: options.origin,
      [META_KEYS.importedAt]: new Date().toISOString(),
      [META_KEYS.checksum]: options.checksum ?? '',
    };
    for (const [key, value] of Object.entries(meta)) {
      await tx.runAsync('INSERT OR REPLACE INTO meta (key, value) VALUES (?, ?)', [key, value]);
    }
  });
}
