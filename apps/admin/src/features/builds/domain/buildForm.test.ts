import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  buildRowToValues,
  emptyBuildValues,
  filterBuilds,
  parseBuildFilters,
  toBuildWrite,
  validateBuildForm,
  type BuildFormValues,
  type BuildRow,
} from './buildForm';

const SIX_ITEMS: [string, string, string, string, string, string] = [
  'tough-boots',
  'dominance-ice',
  'athenas-shield',
  'antique-cuirass',
  'radiant-armor',
  'immortality',
];

function validBuild(over: Partial<BuildFormValues> = {}): BuildFormValues {
  return {
    ...emptyBuildValues('1.9.62'),
    heroId: 'tigreal',
    titleEn: 'Tank Roam Standard',
    titleAr: 'بيلد تانك روم قياسي',
    notesEn: 'Balanced armor and magic defense.',
    notesAr: 'توازن بين الدفاع الفيزيائي والسحري.',
    lane: 'roam',
    emblemId: 'tank-emblem',
    battleSpellId: 'flicker',
    itemIds: [...SIX_ITEMS] as [string, string, string, string, string, string],
    isPublic: true,
    ...over,
  };
}

describe('validateBuildForm', () => {
  it('accepts a valid editorial build with 6 ordered distinct items', () => {
    const res = validateBuildForm(validBuild());
    assert.ok(res.ok, JSON.stringify(!res.ok && res.errors));
    const { build, items } = toBuildWrite(res.value);
    assert.equal(build.data_source, 'editorial');
    assert.equal(build.author_id, null);
    assert.equal(items.length, 6);
    assert.deepEqual(
      items.map((it) => it.slot),
      [1, 2, 3, 4, 5, 6],
    );
  });

  it('rejects duplicate items across the 6 slots', () => {
    const dupes: [string, string, string, string, string, string] = [
      'tough-boots',
      'dominance-ice',
      'tough-boots',
      'antique-cuirass',
      'radiant-armor',
      'immortality',
    ];
    const res = validateBuildForm(validBuild({ itemIds: dupes }));
    assert.equal(res.ok, false);
    if (res.ok) return;
    assert.equal(res.errors['itemIds.2'], 'duplicate_items');
  });

  it('rejects incomplete 6-item list and missing bilingual title', () => {
    const res = validateBuildForm(
      validBuild({
        titleAr: '',
        itemIds: ['tough-boots', '', 'athenas-shield', 'antique-cuirass', 'radiant-armor', 'immortality'],
      }),
    );
    assert.equal(res.ok, false);
    if (res.ok) return;
    assert.equal(res.errors['title.ar'], 'required');
    assert.equal(res.errors['itemIds.1'], 'required');
    assert.equal(res.errors.itemIds, 'select_items');
  });

  it('round-trips BuildRow through buildRowToValues in slot order', () => {
    const first = validateBuildForm(validBuild());
    assert.ok(first.ok);
    if (!first.ok) return;
    const { build, items } = toBuildWrite(first.value);
    const row: BuildRow = {
      id: '22222222-2222-4222-8222-222222222222',
      ...build,
      emblem_talent_ids: [],
      created_at: '2026-01-01T00:00:00Z',
      updated_at: '2026-01-01T00:00:00Z',
      build_items: [...items].reverse(),
    };
    const vals = buildRowToValues(row);
    assert.deepEqual(vals.itemIds, SIX_ITEMS);
    const again = validateBuildForm(vals);
    assert.ok(again.ok);
    if (!again.ok) return;
    assert.deepEqual(toBuildWrite(again.value), toBuildWrite(first.value));
  });
});

describe('filterBuilds', () => {
  it('filters builds by hero and data source', () => {
    const rows: BuildRow[] = [
      {
        id: '22222222-2222-4222-8222-222222222222',
        hero_id: 'tigreal',
        author_id: null,
        title: { en: 'A', ar: 'أ' },
        notes: null,
        lane: 'roam',
        emblem_id: null,
        emblem_talent_ids: [],
        battle_spell_id: null,
        is_public: true,
        data_source: 'editorial',
        game_version_id: '1.9.62',
        created_at: '2026-01-01T00:00:00Z',
        updated_at: '2026-01-01T00:00:00Z',
        build_items: [],
      },
    ];
    assert.equal(filterBuilds(rows, parseBuildFilters({ hero: 'tigreal', source: 'editorial' })).length, 1);
    assert.equal(filterBuilds(rows, parseBuildFilters({ source: 'community' })).length, 0);
  });
});
