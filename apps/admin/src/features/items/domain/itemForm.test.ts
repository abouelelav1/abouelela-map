import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  emptyItemValues,
  filterItems,
  itemRowToValues,
  parseItemFilters,
  readItemForm,
  toItemWrite,
  validateItemForm,
  type ItemFormValues,
  type ItemListItem,
  type ItemRow,
} from './itemForm';

function validItemValues(over: Partial<ItemFormValues> = {}): ItemFormValues {
  return {
    ...emptyItemValues('1.9.62'),
    id: 'blade-of-despair',
    nameEn: 'Blade of Despair',
    nameAr: 'نصل اليأس',
    category: 'attack',
    tier: '3',
    price: '3010',
    stats: [
      { stat: 'physical_attack', value: '160', unit: 'flat' },
      { stat: 'movement_speed', value: '5', unit: 'percent' },
    ],
    passiveNameEn: 'Despair',
    passiveNameAr: 'اليأس',
    passiveDescriptionEn: 'Deals extra physical damage to low-HP enemies.',
    passiveDescriptionAr: 'يزيد الضرر الفيزيائي ضد الأعداء ذوي الصحة المنخفضة.',
    whenToBuyEn: 'When snowballing on physical damage dealers.',
    whenToBuyAr: 'عند التفوق بأبطال الضرر الفيزيائي.',
    whenNotToBuyEn: 'When you need survivability first.',
    whenNotToBuyAr: 'عندما تحتاج لدفاع أولاً.',
    isPublished: true,
    ...over,
  };
}

function formData(entries: [string, string][]) {
  const fd = new FormData();
  for (const [k, v] of entries) fd.append(k, v);
  return fd;
}

describe('readItemForm', () => {
  it('reads aligned stats rows, normalizes id, and reads publish flag', () => {
    const v = readItemForm(
      formData([
        ['id', ' Blade-Of-Despair '],
        ['name_en', 'Blade of Despair'],
        ['name_ar', 'نصل اليأس'],
        ['category', 'attack'],
        ['tier', '3'],
        ['price', '3010'],
        ['stat_key', 'physical_attack'],
        ['stat_value', '160'],
        ['stat_unit', 'flat'],
        ['is_published', 'on'],
        ['game_version_id', '1.9.62'],
      ]),
    );
    assert.equal(v.id, 'blade-of-despair');
    assert.equal(v.stats.length, 1);
    assert.deepEqual(v.stats[0], { stat: 'physical_attack', value: '160', unit: 'flat' });
    assert.equal(v.isPublished, true);
  });
});

describe('validateItemForm', () => {
  it('accepts a valid item and produces an editorial ItemWrite', () => {
    const res = validateItemForm(validItemValues());
    assert.ok(res.ok, JSON.stringify(!res.ok && res.errors));
    const write = toItemWrite(res.value);
    assert.equal(write.data_source, 'editorial');
    assert.equal(write.price, 3010);
    assert.equal(write.tier, 3);
    assert.equal(write.stats.length, 2);
    assert.equal(write.passive?.name.en, 'Despair');
  });

  it('rejects invalid slug, negative price, bad tier, and partial passive/guidance', () => {
    const res = validateItemForm(
      validItemValues({
        id: 'Bad Slug!',
        tier: '4',
        price: '-10',
        passiveNameEn: 'Despair',
        passiveNameAr: '',
        passiveDescriptionEn: '',
        passiveDescriptionAr: '',
        whenToBuyEn: 'Always',
        whenToBuyAr: '',
      }),
    );
    assert.equal(res.ok, false);
    if (res.ok) return;
    assert.equal(res.errors.id, 'invalid_slug');
    assert.equal(res.errors.tier, 'invalid_choice');
    assert.equal(res.errors.price, 'invalid_number');
    assert.equal(res.errors['passive.name.ar'], 'required');
    assert.equal(res.errors['passive.description.en'], 'required');
    assert.equal(res.errors['whenToBuy.ar'], 'required');
  });

  it('allows empty optional passive and guidance fields', () => {
    const res = validateItemForm(
      validItemValues({
        passiveNameEn: '',
        passiveNameAr: '',
        passiveDescriptionEn: '',
        passiveDescriptionAr: '',
        whenToBuyEn: '',
        whenToBuyAr: '',
        whenNotToBuyEn: '',
        whenNotToBuyAr: '',
      }),
    );
    assert.ok(res.ok);
    if (!res.ok) return;
    assert.equal(res.value.passive, null);
    assert.equal(res.value.whenToBuy, null);
    assert.equal(res.value.whenNotToBuy, null);
  });

  it('round-trips ItemRow through itemRowToValues', () => {
    const first = validateItemForm(validItemValues());
    assert.ok(first.ok);
    if (!first.ok) return;
    const row: ItemRow = {
      ...toItemWrite(first.value),
      alternative_item_ids: [],
      created_at: '2026-01-01T00:00:00Z',
      updated_at: '2026-01-01T00:00:00Z',
    };
    const again = validateItemForm(itemRowToValues(row));
    assert.ok(again.ok);
    if (!again.ok) return;
    assert.deepEqual(toItemWrite(again.value), toItemWrite(first.value));
  });
});

describe('filterItems', () => {
  const sample: ItemListItem[] = [
    {
      id: 'blade-of-despair',
      name: { en: 'Blade of Despair', ar: 'نصل اليأس' },
      category: 'attack',
      tier: 3,
      price: 3010,
      stats: [],
      isPublished: true,
      gameVersionId: '1.9.62',
      updatedAt: '2026-01-01T00:00:00Z',
    },
    {
      id: 'athenas-shield',
      name: { en: "Athena's Shield", ar: 'درع أثينا' },
      category: 'defense',
      tier: 3,
      price: 2150,
      stats: [],
      isPublished: false,
      gameVersionId: '1.9.62',
      updatedAt: '2026-01-01T00:00:00Z',
    },
  ];

  it('filters by Arabic/English search, category, tier, and status', () => {
    assert.equal(filterItems(sample, parseItemFilters({ q: 'أثينا' })).length, 1);
    assert.equal(filterItems(sample, parseItemFilters({ category: 'attack', status: 'published' })).length, 1);
    assert.equal(filterItems(sample, parseItemFilters({ tier: '2' })).length, 0);
  });
});
