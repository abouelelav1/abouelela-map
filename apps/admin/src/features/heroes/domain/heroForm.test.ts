import { heroSchema } from '@abouelela/shared';
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { emptyHeroValues, heroRowToValues, readHeroForm, toHeroWrite, validateHeroForm, type HeroFormValues, type HeroRow } from './heroForm';

function validValues(over: Partial<HeroFormValues> = {}): HeroFormValues {
  return {
    ...emptyHeroValues('1.9.62'),
    id: 'tigreal',
    nameEn: 'Tigreal',
    nameAr: 'تيجريال',
    titleEn: 'Warrior of Dawn',
    titleAr: 'محارب الفجر',
    overviewEn: 'Frontline initiator.',
    overviewAr: 'تانك بيبدأ الفايت.',
    roles: ['tank'],
    lanes: ['roam'],
    difficulty: 'easy',
    tier: 'A',
    specialties: [{ en: 'Initiator', ar: 'بادئ الفايت' }],
    ratings: { durability: '90', offense: '30', control: '90', mobility: '45', support: '70' },
    tips: { early: { en: 'a', ar: 'ا' }, mid: { en: 'b', ar: 'ب' }, late: { en: 'c', ar: 'ج' } },
    combos: [{ sequence: ['s2', 'ultimate', 's1'], en: 'Dash then ult', ar: 'داش وبعدين ألتيميت' }],
    emblems: ['tank-emblem'],
    spells: ['flicker'],
    ...over,
  };
}

function formData(entries: [string, string][]) {
  const fd = new FormData();
  for (const [k, v] of entries) fd.append(k, v);
  return fd;
}

describe('readHeroForm', () => {
  it('reads aligned repeater rows, checkboxes and lower-cases the id', () => {
    const v = readHeroForm(
      formData([
        ['id', ' Tigreal '],
        ['roles', 'tank'],
        ['roles', 'support'],
        ['specialty_en', 'Initiator'],
        ['specialty_ar', 'بادئ'],
        ['specialty_en', ''],
        ['specialty_ar', 'تحكم'],
        ['combo_sequence', 's2 ultimate,s1'],
        ['combo_en', 'x'],
        ['combo_ar', 'س'],
        ['is_meta', 'on'],
        ['rating_offense', '30'],
        ['stat_hp', '2700'],
      ]),
    );
    assert.equal(v.id, 'tigreal');
    assert.deepEqual(v.roles, ['tank', 'support']);
    assert.deepEqual(v.specialties, [{ en: 'Initiator', ar: 'بادئ' }, { en: '', ar: 'تحكم' }]);
    assert.deepEqual(v.combos[0]?.sequence, ['s2', 'ultimate', 's1']);
    assert.equal(v.isMeta, true);
    assert.equal(v.isPublished, false);
    assert.equal(v.ratings.offense, '30');
    assert.equal(v.baseStats.hp, '2700');
  });
});

describe('validateHeroForm', () => {
  it('accepts a complete hero and produces a row the shared heroSchema (offline snapshot) accepts', () => {
    const result = validateHeroForm(validValues({ baseStats: { ...emptyHeroValues().baseStats, hp: '2700', movement_speed: '260' } }));
    assert.ok(result.ok, JSON.stringify(!result.ok && result.errors));
    const w = toHeroWrite(result.value);
    assert.equal(w.data_source, 'editorial');
    assert.deepEqual(w.base_stats, { hp: 2700, movement_speed: 260 });
    assert.deepEqual(w.ratings, { durability: 90, offense: 30, control: 90, mobility: 45, support: 70 });
    const shared = heroSchema.parse({
      id: w.id,
      name: w.name,
      title: w.title,
      roles: w.roles,
      lanes: w.lanes,
      difficulty: w.difficulty,
      specialties: w.specialties,
      overview: w.overview,
      ratings: w.ratings,
      phaseTips: w.phase_tips,
      combos: w.combos,
      recommendedEmblemIds: w.recommended_emblem_ids,
      recommendedSpellIds: w.recommended_spell_ids,
      tier: w.tier,
      isMeta: w.is_meta,
      imageUrl: w.image_url,
      dataSource: w.data_source,
      gameVersionId: w.game_version_id,
    });
    assert.equal(shared.id, 'tigreal');
  });

  it('requires both languages everywhere and reports the exact field', () => {
    const r = validateHeroForm(validValues({ nameAr: '  ', overviewEn: '', tips: { ...validValues().tips, late: { en: 'c', ar: '' } } }));
    assert.equal(r.ok, false);
    if (r.ok) return;
    assert.equal(r.errors['name.ar'], 'required');
    assert.equal(r.errors['overview.en'], 'required');
    assert.equal(r.errors['tips.late.ar'], 'required');
    assert.equal(r.errors['name.en'], undefined);
  });

  it('enforces slug, role / lane counts, ranges, URL and game version', () => {
    const r = validateHeroForm(
      validValues({
        id: 'Tig Real',
        roles: ['tank', 'mage', 'support'],
        lanes: [],
        ratings: { durability: '101', offense: 'abc', control: '', mobility: '45', support: '70' },
        imageUrl: 'http://example.com/a.jpg',
        gameVersionId: '',
        difficulty: 'impossible',
        tier: 'Z',
      }),
    );
    assert.equal(r.ok, false);
    if (r.ok) return;
    assert.equal(r.errors.id, 'invalid_slug');
    assert.equal(r.errors.roles, 'select_roles');
    assert.equal(r.errors.lanes, 'select_lanes');
    assert.equal(r.errors['ratings.durability'], 'out_of_range');
    assert.equal(r.errors['ratings.offense'], 'invalid_number');
    assert.equal(r.errors['ratings.control'], 'required');
    assert.equal(r.errors.imageUrl, 'invalid_url');
    assert.equal(r.errors.gameVersionId, 'required');
    assert.equal(r.errors.difficulty, 'required');
    assert.equal(r.errors.tier, 'invalid_choice');
  });

  it('rejects duplicate roles, too-long text and short combos; ignores fully empty rows', () => {
    const r = validateHeroForm(
      validValues({
        roles: ['tank', 'tank'],
        nameEn: 'x'.repeat(41),
        combos: [{ sequence: ['s1'], en: 'a', ar: 'ب' }, { sequence: [], en: '', ar: '' }],
        specialties: [{ en: '', ar: '' }, { en: 'Burst', ar: '' }],
      }),
    );
    assert.equal(r.ok, false);
    if (r.ok) return;
    assert.equal(r.errors.roles, 'select_roles');
    assert.equal(r.errors['name.en'], 'too_long');
    assert.equal(r.errors['combos.0.sequence'], 'combo_too_short');
    assert.equal(r.errors['specialties.0.ar'], 'required');
    assert.equal(Object.keys(r.errors).some((k) => k.startsWith('combos.1')), false);
  });

  it('accepts an https image and an empty tier, deduplicates emblem / spell picks', () => {
    const r = validateHeroForm(validValues({ imageUrl: 'https://cdn.example.com/tigreal.jpg', tier: '', emblems: ['tank-emblem', 'tank-emblem'] }));
    assert.ok(r.ok);
    if (!r.ok) return;
    assert.equal(r.value.tier, null);
    assert.equal(r.value.imageUrl, 'https://cdn.example.com/tigreal.jpg');
    assert.deepEqual(r.value.recommendedEmblemIds, ['tank-emblem']);
  });
});

describe('heroRowToValues', () => {
  it('round-trips a database row through the form', () => {
    const first = validateHeroForm(validValues());
    assert.ok(first.ok);
    if (!first.ok) return;
    const row: HeroRow = { ...toHeroWrite(first.value), deleted_at: null, created_at: 'x', updated_at: 'y' };
    const again = validateHeroForm(heroRowToValues(row));
    assert.ok(again.ok);
    if (!again.ok) return;
    assert.deepEqual(toHeroWrite(again.value), toHeroWrite(first.value));
  });

  it('tolerates partial JSON from older tools', () => {
    const v = heroRowToValues({ ...({} as HeroRow), id: 'x', difficulty: 'easy', is_meta: false, is_published: true, game_version_id: '1.9.62', ratings: {}, phase_tips: {} as HeroRow['phase_tips'] } as HeroRow);
    assert.equal(v.ratings.offense, '50');
    assert.deepEqual(v.tips.early, { en: '', ar: '' });
    assert.deepEqual(v.specialties, []);
  });
});
