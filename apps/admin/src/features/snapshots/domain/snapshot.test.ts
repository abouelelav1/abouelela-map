import { canonicalJson, DATASET_SCHEMA_VERSION, DISCLAIMER_AR, DISCLAIMER_EN, type GameDataset } from '@abouelela/shared';
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { assemblePublishedDataset, buildDataVersionWrite, computeSha256, normalizeChangelog, validateDatasetJson } from './snapshot';

function minimalValidDataset(): GameDataset {
  return {
    meta: {
      schemaVersion: DATASET_SCHEMA_VERSION,
      dataVersion: 1,
      gameVersionId: '1.9.62',
      generatedAt: '2026-01-01T00:00:00.000Z',
      disclaimer: { en: DISCLAIMER_EN, ar: DISCLAIMER_AR },
    },
    gameVersions: [
      {
        id: '1.9.62',
        name: { en: 'Patch 1.9.62', ar: 'تحديث 1.9.62' },
        releasedAt: '2026-01-01',
        isCurrent: true,
        notes: null,
      },
    ],
    heroes: [
      {
        id: 'tigreal',
        name: { en: 'Tigreal', ar: 'تيجريال' },
        title: { en: 'Warrior of Dawn', ar: 'محارب الفجر' },
        roles: ['tank'],
        lanes: ['roam'],
        difficulty: 'easy',
        specialties: [{ en: 'Initiator', ar: 'بادئ الفايت' }],
        overview: { en: 'Frontline tank.', ar: 'تانك أمامي.' },
        ratings: { durability: 90, offense: 30, control: 90, mobility: 45, support: 70 },
        phaseTips: {
          early: { en: 'Protect jungle.', ar: 'احمي الجانجل.' },
          mid: { en: 'Set up ganks.', ar: 'ابدأ الجانك.' },
          late: { en: 'Engage teamfights.', ar: 'ابدأ الفايت.' },
        },
        combos: [{ sequence: ['s2', 'ultimate'], description: { en: 'Push then ult.', ar: 'ادفع ثم التيميت.' } }],
        recommendedEmblemIds: [],
        recommendedSpellIds: [],
        tier: 'A',
        isMeta: true,
        imageUrl: null,
        editorialStatus: 'full',
        translationStatus: 'reviewed',
        dataSource: 'editorial',
        gameVersionId: '1.9.62',
      },
    ],
    heroSkills: [
      {
        id: 'tigreal-passive',
        heroId: 'tigreal',
        slot: 'passive',
        name: { en: 'Fearless', ar: 'بلا خوف' },
        description: { en: 'Blocks basic attack.', ar: 'يصد ضربة عادية.' },
        cooldownSeconds: null,
        manaCost: null,
        tags: ['defense'],
        translationStatus: 'reviewed',
      },
      {
        id: 'tigreal-s2',
        heroId: 'tigreal',
        slot: 's2',
        name: { en: 'Sacred Hammer', ar: 'المطرقة المقدسة' },
        description: { en: 'Charges and knocks up.', ar: 'يندفع ويرفع الأعداء.' },
        cooldownSeconds: 12,
        manaCost: 80,
        tags: ['cc'],
        translationStatus: 'reviewed',
      },
      {
        id: 'tigreal-ultimate',
        heroId: 'tigreal',
        slot: 'ultimate',
        name: { en: 'Implosion', ar: 'الانفجار الداخلي' },
        description: { en: 'Pulls enemies in.', ar: 'يسحب الأعداء للداخل.' },
        cooldownSeconds: 45,
        manaCost: 120,
        tags: ['cc'],
        translationStatus: 'reviewed',
      },
    ],
    heroCounters: [],
    items: [],
    itemComponents: [],
    emblems: [],
    battleSpells: [],
    builds: [],
    laneGuides: [],
  };
}

describe('validateDatasetJson', () => {
  it('accepts a valid dataset and returns counts summary', () => {
    const res = validateDatasetJson(JSON.stringify(minimalValidDataset()));
    assert.ok(res.ok, JSON.stringify(!res.ok && res.issues));
    assert.equal(res.summary.heroes, 1);
    assert.equal(res.summary.heroSkills, 3);
    assert.equal(res.summary.gameVersions, 1);
  });

  it('reports syntax errors on malformed JSON', () => {
    const res = validateDatasetJson('{not-valid-json');
    assert.equal(res.ok, false);
    if (res.ok) return;
    assert.equal(res.issues[0]?.source, 'syntax');
  });

  it('reports Zod schema issues on missing required fields', () => {
    const res = validateDatasetJson(JSON.stringify({ meta: {} }));
    assert.equal(res.ok, false);
    if (res.ok) return;
    assert.ok(res.issues.some((i) => i.source === 'schema'));
  });

  it('reports referential integrity issues (e.g., hero missing ultimate)', () => {
    const broken = minimalValidDataset();
    broken.heroSkills = broken.heroSkills.filter((s) => s.slot !== 'ultimate');
    const res = validateDatasetJson(JSON.stringify(broken));
    assert.equal(res.ok, false);
    if (res.ok) return;
    assert.ok(res.issues.some((i) => i.source === 'integrity' && i.message.includes('passive and an ultimate')));
  });
});

describe('assemblePublishedDataset', () => {
  it('stamps the given published version and defaults schemaVersion from the shared constant', () => {
    const ds = assemblePublishedDataset({
      dataVersion: 7,
      nowIso: '2026-02-01T12:00:00.000Z',
      gameVersions: [{ id: '1.9.62', name: { en: 'a', ar: 'ب' }, releasedAt: '2026-01-01', isCurrent: true, notes: null }],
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
    assert.equal(ds.meta.dataVersion, 7);
    assert.equal(ds.meta.schemaVersion, DATASET_SCHEMA_VERSION);
    assert.equal(ds.meta.gameVersionId, '1.9.62');
    assert.equal(ds.meta.generatedAt, '2026-02-01T12:00:00.000Z');
  });
});

describe('buildDataVersionWrite', () => {
  it('increments dataVersion, computes deterministic SHA-256, and attaches changelog', () => {
    const ds = minimalValidDataset();
    const write = buildDataVersionWrite({
      dataset: ds,
      nextVersion: 7,
      publishedBy: '00000000-0000-4000-8000-000000000001',
      changelog: normalizeChangelog('Added items', 'إضافة معدات'),
      nowIso: '2026-02-01T12:00:00.000Z',
    });
    assert.equal(write.version, 7);
    assert.equal(write.payload.meta.dataVersion, 7);
    assert.equal(write.game_version_id, '1.9.62');
    assert.equal(write.schema_version, DATASET_SCHEMA_VERSION);
    assert.equal(write.checksum.length, 64);
    // Must match what apps/mobile/src/db/sync.ts verifies, or the app rejects the dataset.
    assert.equal(write.checksum, computeSha256(canonicalJson(write.payload)));
    assert.deepEqual(write.changelog, { en: 'Added items', ar: 'إضافة معدات' });
    assert.equal(write.is_published, true);
  });
});
