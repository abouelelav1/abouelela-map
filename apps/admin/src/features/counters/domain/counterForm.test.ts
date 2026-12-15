import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  counterRowToValues,
  emptyCounterValues,
  filterCounters,
  parseCounterFilters,
  toCounterWrite,
  validateCounterForm,
  type CounterFormValues,
  type CounterRow,
} from './counterForm';

function validCounter(over: Partial<CounterFormValues> = {}): CounterFormValues {
  return {
    ...emptyCounterValues('1.9.62'),
    heroId: 'fanny',
    counterHeroId: 'khufra',
    effectiveness: '92',
    reasonEn: 'Bouncing Ball interrupts Fanny cables immediately.',
    reasonAr: 'المهارة الثانية لخوفرا توقف حبال فاني فوراً.',
    mistakesEn: 'Do not waste S2 before Fanny commits.',
    mistakesAr: 'لا تضيع المهارة الثانية قبل دخول فاني.',
    dataSource: 'editorial',
    isPublished: true,
    ...over,
  };
}

describe('validateCounterForm', () => {
  it('accepts a valid counter matchup and maps to CounterWrite', () => {
    const res = validateCounterForm(validCounter());
    assert.ok(res.ok, JSON.stringify(!res.ok && res.errors));
    const write = toCounterWrite(res.value);
    assert.equal(write.hero_id, 'fanny');
    assert.equal(write.counter_hero_id, 'khufra');
    assert.equal(write.effectiveness, 92);
    assert.equal(write.data_source, 'editorial');
  });

  it('rejects a hero countering itself (same_hero)', () => {
    const res = validateCounterForm(validCounter({ heroId: 'tigreal', counterHeroId: 'tigreal' }));
    assert.equal(res.ok, false);
    if (res.ok) return;
    assert.equal(res.errors.counterHeroId, 'same_hero');
  });

  it('enforces effectiveness 0-100 and bilingual reason/mistakes', () => {
    const res = validateCounterForm(
      validCounter({
        effectiveness: '105',
        reasonAr: '',
        mistakesEn: 'Only English',
        mistakesAr: '',
      }),
    );
    assert.equal(res.ok, false);
    if (res.ok) return;
    assert.equal(res.errors.effectiveness, 'out_of_range');
    assert.equal(res.errors['reason.ar'], 'required');
    assert.equal(res.errors['mistakesToAvoid.ar'], 'required');
  });

  it('round-trips CounterRow through counterRowToValues', () => {
    const first = validateCounterForm(validCounter());
    assert.ok(first.ok);
    if (!first.ok) return;
    const row: CounterRow = {
      id: '11111111-1111-4111-8111-111111111111',
      ...toCounterWrite(first.value),
      key_skill_ids: [],
      recommended_item_ids: [],
      created_at: '2026-01-01T00:00:00Z',
      updated_at: '2026-01-01T00:00:00Z',
    };
    const again = validateCounterForm(counterRowToValues(row));
    assert.ok(again.ok);
    if (!again.ok) return;
    assert.deepEqual(toCounterWrite(again.value), toCounterWrite(first.value));
  });
});

describe('filterCounters', () => {
  it('filters matchups by target or counter hero id', () => {
    const rows: CounterRow[] = [
      {
        id: '11111111-1111-4111-8111-111111111111',
        hero_id: 'fanny',
        counter_hero_id: 'khufra',
        effectiveness: 92,
        reason: { en: 'a', ar: 'ب' },
        key_skill_ids: [],
        recommended_item_ids: [],
        mistakes_to_avoid: null,
        data_source: 'editorial',
        game_version_id: '1.9.62',
        is_published: true,
        created_at: '2026-01-01T00:00:00Z',
        updated_at: '2026-01-01T00:00:00Z',
      },
    ];
    assert.equal(filterCounters(rows, parseCounterFilters({ hero: 'fanny' })).length, 1);
    assert.equal(filterCounters(rows, parseCounterFilters({ hero: 'tigreal' })).length, 0);
  });
});
