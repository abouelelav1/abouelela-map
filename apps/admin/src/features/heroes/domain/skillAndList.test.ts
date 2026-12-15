import { heroSkillSchema } from '@abouelela/shared';
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { filterHeroes, heroStats, heroStatus, matchesQuery, parseHeroFilters, type HeroListItem } from './heroList';
import { parseTags, skillIdFor, skillRowToValues, toSkillWrite, validateSkillForm, type SkillFormValues } from './skillForm';

const skill = (over: Partial<SkillFormValues> = {}): SkillFormValues => ({
  slot: 's1',
  nameEn: 'Attack Wave',
  nameAr: 'موجة الهجوم',
  descriptionEn: 'Slams the ground.',
  descriptionAr: 'يخبط الأرض.',
  cooldown: '7',
  manaCost: '60',
  tags: 'Damage, slow ،Crowd Control',
  ...over,
});

describe('skill form', () => {
  it('validates and maps to a row the shared heroSkillSchema accepts', () => {
    const r = validateSkillForm(skill());
    assert.ok(r.ok);
    if (!r.ok) return;
    assert.deepEqual(r.value.tags, ['damage', 'slow', 'crowd-control']);
    const w = toSkillWrite('tigreal', r.value);
    assert.equal(w.id, 'tigreal-s1');
    heroSkillSchema.parse({ id: w.id, heroId: w.hero_id, slot: w.slot, name: w.name, description: w.description, cooldownSeconds: w.cooldown_seconds, manaCost: w.mana_cost, tags: w.tags });
  });

  it('keeps an existing id on edit and allows a passive without numbers', () => {
    const r = validateSkillForm(skill({ slot: 'passive', cooldown: '', manaCost: '', tags: '' }));
    assert.ok(r.ok);
    if (!r.ok) return;
    assert.equal(r.value.cooldownSeconds, null);
    assert.equal(toSkillWrite('tigreal', r.value, 'tigreal-fearless').id, 'tigreal-fearless');
  });

  it('reports bad numbers, slot, tags and missing translations', () => {
    const r = validateSkillForm(skill({ slot: 's4', cooldown: '7.25', manaCost: '-1', tags: 'ok, bad_tag!', nameAr: '', descriptionEn: 'x'.repeat(1501) }));
    assert.equal(r.ok, false);
    if (r.ok) return;
    assert.equal(r.errors.slot, 'invalid_choice');
    assert.equal(r.errors.cooldown, 'invalid_number');
    assert.equal(r.errors.manaCost, 'invalid_number');
    assert.equal(r.errors.tags, 'invalid_tags');
    assert.equal(r.errors['name.ar'], 'required');
    assert.equal(r.errors['description.en'], 'too_long');
    const many = validateSkillForm(skill({ tags: 'a,b,c,d,e,f,g,h,i', cooldown: '1000' }));
    assert.equal(!many.ok && many.errors.tags, 'too_many');
    assert.equal(!many.ok && many.errors.cooldown, 'invalid_number');
  });

  it('parses tags in English or Arabic punctuation and dedupes', () => {
    assert.deepEqual(parseTags(' Burst ,burst،  Long Range \n cc '), ['burst', 'long-range', 'cc']);
    assert.equal(skillIdFor('x-borg', 'ultimate'), 'x-borg-ultimate');
  });

  it('formats numeric(5,1) cooldowns from PostgREST', () => {
    const v = skillRowToValues({ id: 'a-s1', hero_id: 'a', slot: 's1', name: { en: 'a', ar: 'ا' }, description: { en: 'a', ar: 'ا' }, cooldown_seconds: '7.0', mana_cost: null, tags: ['x', 'y'], created_at: '', updated_at: '' });
    assert.equal(v.cooldown, '7');
    assert.equal(v.manaCost, '');
    assert.equal(v.tags, 'x, y');
  });
});

const hero = (id: string, over: Partial<HeroListItem> = {}): HeroListItem => ({
  id,
  name: { en: id[0]!.toUpperCase() + id.slice(1), ar: id },
  title: { en: '', ar: '' },
  roles: ['tank'],
  lanes: ['roam'],
  difficulty: 'easy',
  tier: null,
  isMeta: false,
  isPublished: true,
  deletedAt: null,
  updatedAt: '',
  gameVersionId: '1.9.62',
  skillCount: 5,
  ...over,
});

describe('hero list', () => {
  const items = [
    hero('tigreal', { name: { en: 'Tigreal', ar: 'تيجريال' } }),
    hero('layla', { roles: ['marksman'], name: { en: 'Layla', ar: 'ليلى' }, isPublished: false, skillCount: 3 }),
    hero('saber', { roles: ['assassin'], deletedAt: '2026-12-15', isMeta: true }),
    hero('estes', { roles: ['support'], difficulty: 'medium', isMeta: true }),
  ];

  it('derives status', () => {
    assert.equal(heroStatus(items[0]!), 'published');
    assert.equal(heroStatus(items[1]!), 'draft');
    assert.equal(heroStatus(items[2]!), 'deleted');
  });

  it('hides deleted heroes by default and sorts by English name', () => {
    assert.deepEqual(filterHeroes(items, parseHeroFilters({})).map((h) => h.id), ['estes', 'layla', 'tigreal']);
    assert.deepEqual(filterHeroes(items, parseHeroFilters({ status: 'deleted' })).map((h) => h.id), ['saber']);
    assert.equal(filterHeroes(items, parseHeroFilters({ status: 'all' })).length, 4);
  });

  it('combines role, difficulty, draft and incomplete filters', () => {
    assert.deepEqual(filterHeroes(items, parseHeroFilters({ role: 'marksman' })).map((h) => h.id), ['layla']);
    assert.deepEqual(filterHeroes(items, parseHeroFilters({ difficulty: 'medium' })).map((h) => h.id), ['estes']);
    assert.deepEqual(filterHeroes(items, parseHeroFilters({ status: 'draft' })).map((h) => h.id), ['layla']);
    assert.deepEqual(filterHeroes(items, parseHeroFilters({ incomplete: '1' })).map((h) => h.id), ['layla']);
  });

  it('searches Arabic without caring about alef / yaa forms or diacritics', () => {
    assert.ok(matchesQuery(items[1]!, 'ليلي'));
    assert.ok(matchesQuery(items[0]!, 'تِيجريال'));
    assert.ok(matchesQuery(items[0]!, 'TIG'));
    assert.equal(matchesQuery(items[0]!, 'layla'), false);
  });

  it('ignores unknown URL values', () => {
    assert.deepEqual(parseHeroFilters({ role: 'wizard', difficulty: ['hard', 'easy'], status: 'gone', q: ' x ' }), {
      q: 'x',
      role: null,
      difficulty: 'hard',
      status: 'active',
      incomplete: false,
    });
  });

  it('counts stats without deleted heroes', () => {
    assert.deepEqual(heroStats(items), { total: 3, published: 2, draft: 1, deleted: 1, missingSkills: 1, meta: 1 });
  });
});
