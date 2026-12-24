import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';

import { DATASET_SCHEMA_VERSION } from '../constants';
import { findDatasetIntegrityIssues, gameDatasetSchema, type GameDataset } from '../schemas';

const localized = (v: string) => ({ en: v, ar: v });

/**
 * The admin publisher (apps/admin/.../snapshots) and the mobile sync gate
 * (apps/mobile/src/db/sync.ts) must agree on the dataset schema version. The bundled seed is the
 * reference dataset both sides ship/consume, so pin it to the shared constant.
 */
describe('dataset schema version contract', () => {
  it('matches the bundled seed', () => {
    const seed = JSON.parse(readFileSync(new URL('../../seed/mlbb-seed.json', import.meta.url), 'utf8')) as {
      meta: { schemaVersion: number };
    };
    assert.equal(seed.meta.schemaVersion, DATASET_SCHEMA_VERSION);
  });

  it('is a positive integer the Zod schema accepts', () => {
    assert.ok(Number.isInteger(DATASET_SCHEMA_VERSION) && DATASET_SCHEMA_VERSION > 0);
    const parsed = gameDatasetSchema.safeParse({
      meta: {
        schemaVersion: DATASET_SCHEMA_VERSION,
        dataVersion: 1,
        gameVersionId: '1.9.62',
        generatedAt: '2026-01-01T00:00:00.000Z',
        disclaimer: localized('x'),
      },
      gameVersions: [{ id: '1.9.62', name: localized('a'), releasedAt: '2026-01-01', isCurrent: true, notes: null }],
      heroes: [],
      heroSkills: [],
      heroCounters: [],
      items: [],
      itemComponents: [],
      emblems: [],
      battleSpells: [],
      builds: [],
      laneGuides: [],
    });
    assert.equal(parsed.success, true);
  });
});

describe('findDatasetIntegrityIssues', () => {
  it('flags an unknown gameVersionId reference', () => {
    const dataset = {
      meta: {
        schemaVersion: DATASET_SCHEMA_VERSION,
        dataVersion: 1,
        gameVersionId: '1.9.62',
        generatedAt: '2026-01-01T00:00:00.000Z',
        disclaimer: localized('x'),
      },
      gameVersions: [{ id: '1.9.62', name: localized('a'), releasedAt: '2026-01-01', isCurrent: true, notes: null }],
      heroes: [],
      heroSkills: [],
      heroCounters: [],
      items: [],
      itemComponents: [],
      emblems: [],
      battleSpells: [],
      builds: [],
      laneGuides: [
        {
          lane: 'mid',
          title: localized('a'),
          summary: localized('a'),
          primaryRoles: ['mage'],
          rotation: { early: localized('a'), mid: localized('a'), late: localized('a') },
          positioning: [localized('a')],
          objectives: [localized('a')],
          mistakes: [],
          recommendedSpellIds: [],
          recommendedEmblemIds: [],
          dataSource: 'editorial',
          gameVersionId: '9.9.99',
        },
      ],
    } satisfies GameDataset;

    const issues = findDatasetIntegrityIssues(dataset);
    assert.ok(issues.some((i) => i.includes('9.9.99')));
  });
});
