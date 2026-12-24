import { createHash } from 'node:crypto';

import {
  canonicalJson,
  DATASET_SCHEMA_VERSION,
  DISCLAIMER_AR,
  DISCLAIMER_EN,
  findDatasetIntegrityIssues,
  gameDatasetSchema,
  type BattleSpell,
  type Build,
  type Emblem,
  type GameDataset,
  type GameVersion,
  type Hero,
  type HeroCounter,
  type HeroSkill,
  type Item,
  type ItemComponent,
  type LaneGuide,
} from '@abouelela/shared';

import type { Localized } from '@/lib/forms';

/**
 * Pure domain logic for Bulk JSON Import/Export and `public.data_versions` snapshot publishing.
 */

export type SnapshotIssueSource = 'syntax' | 'schema' | 'integrity';

export interface SnapshotValidationIssue {
  source: SnapshotIssueSource;
  path: string;
  message: string;
}

export interface SnapshotSummary {
  gameVersions: number;
  heroes: number;
  heroSkills: number;
  heroCounters: number;
  items: number;
  itemComponents: number;
  emblems: number;
  battleSpells: number;
  builds: number;
  laneGuides: number;
}

export type SnapshotValidationResult =
  | { ok: true; dataset: GameDataset; summary: SnapshotSummary }
  | { ok: false; issues: SnapshotValidationIssue[] };

export interface DataVersionRow {
  id: number;
  version: number;
  game_version_id: string;
  schema_version: number;
  checksum: string;
  changelog: Partial<Localized> | null;
  is_published: boolean;
  published_at: string | null;
  published_by: string | null;
  created_at: string;
}

export interface DataVersionWrite {
  version: number;
  game_version_id: string;
  schema_version: number;
  payload: GameDataset;
  checksum: string;
  changelog: Partial<Localized> | null;
  is_published: boolean;
  published_at: string;
  published_by: string;
}

export function summarizeDataset(dataset: GameDataset): SnapshotSummary {
  return {
    gameVersions: dataset.gameVersions.length,
    heroes: dataset.heroes.length,
    heroSkills: dataset.heroSkills.length,
    heroCounters: dataset.heroCounters.length,
    items: dataset.items.length,
    itemComponents: dataset.itemComponents.length,
    emblems: dataset.emblems.length,
    battleSpells: dataset.battleSpells.length,
    builds: dataset.builds.length,
    laneGuides: dataset.laneGuides.length,
  };
}

export function validateDatasetJson(rawJson: string): SnapshotValidationResult {
  const trimmed = rawJson.trim();
  if (!trimmed) {
    return { ok: false, issues: [{ source: 'syntax', path: '$', message: 'Dataset JSON is required.' }] };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(trimmed);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Invalid JSON syntax.';
    return { ok: false, issues: [{ source: 'syntax', path: '$', message }] };
  }

  const schemaResult = gameDatasetSchema.safeParse(parsed);
  if (!schemaResult.success) {
    return {
      ok: false,
      issues: schemaResult.error.issues.map((issue) => ({
        source: 'schema' as const,
        path: issue.path.map(String).join('.') || '$',
        message: issue.message,
      })),
    };
  }

  const integrityIssues = findDatasetIntegrityIssues(schemaResult.data);
  if (integrityIssues.length > 0) {
    return {
      ok: false,
      issues: integrityIssues.map((message) => ({
        source: 'integrity' as const,
        path: 'integrity',
        message,
      })),
    };
  }

  return {
    ok: true,
    dataset: schemaResult.data,
    summary: summarizeDataset(schemaResult.data),
  };
}

export function computeSha256(serialized: string): string {
  return createHash('sha256').update(serialized, 'utf8').digest('hex');
}

export function normalizeChangelog(enRaw: string, arRaw: string): Partial<Localized> | null {
  const en = enRaw.trim();
  const ar = arRaw.trim();
  if (!en && !ar) return null;
  const out: Partial<Localized> = {};
  if (en) out.en = en;
  if (ar) out.ar = ar;
  return out;
}

export function buildDataVersionWrite(params: {
  dataset: GameDataset;
  nextVersion: number;
  publishedBy: string;
  changelog?: Partial<Localized> | null;
  nowIso?: string;
}): DataVersionWrite {
  const publishedAt = params.nowIso ?? new Date().toISOString();
  const payload: GameDataset = {
    ...params.dataset,
    meta: {
      ...params.dataset.meta,
      dataVersion: params.nextVersion,
      generatedAt: publishedAt,
    },
  };
  // The mobile sync verifier hashes `canonicalJson(payload)` (see packages/shared/text.ts:
  // Postgres jsonb does not preserve key order). Hashing `JSON.stringify` here would produce a
  // checksum the app rejects, so the publisher must use the same canonical form.
  const checksum = computeSha256(canonicalJson(payload));
  return {
    version: params.nextVersion,
    game_version_id: payload.meta.gameVersionId,
    schema_version: payload.meta.schemaVersion,
    payload,
    checksum,
    changelog: params.changelog ?? null,
    is_published: true,
    published_at: publishedAt,
    published_by: params.publishedBy,
  };
}

export interface ExportTablesInput {
  /** Version stamped into `meta.dataVersion`. Must be a version that already exists. */
  dataVersion: number;
  schemaVersion?: number;
  nowIso?: string;
  gameVersions: GameVersion[];
  heroes: Hero[];
  heroSkills: HeroSkill[];
  heroCounters: HeroCounter[];
  items: Item[];
  itemComponents: ItemComponent[];
  emblems: Emblem[];
  battleSpells: BattleSpell[];
  builds: Build[];
  laneGuides: LaneGuide[];
}

export function assemblePublishedDataset(input: ExportTablesInput): GameDataset {
  const currentVersion = input.gameVersions.find((v) => v.isCurrent)?.id ?? input.gameVersions[0]?.id ?? '1.0.0';
  return {
    meta: {
      schemaVersion: input.schemaVersion ?? DATASET_SCHEMA_VERSION,
      dataVersion: input.dataVersion,
      gameVersionId: currentVersion,
      generatedAt: input.nowIso ?? new Date().toISOString(),
      disclaimer: { en: DISCLAIMER_EN, ar: DISCLAIMER_AR },
    },
    gameVersions: input.gameVersions,
    heroes: input.heroes,
    heroSkills: input.heroSkills,
    heroCounters: input.heroCounters,
    items: input.items,
    itemComponents: input.itemComponents,
    emblems: input.emblems,
    battleSpells: input.battleSpells,
    builds: input.builds,
    laneGuides: input.laneGuides,
  };
}
