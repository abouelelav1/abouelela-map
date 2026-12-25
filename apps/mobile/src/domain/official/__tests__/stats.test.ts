import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { formatDelta, formatRate, groupSkins, parsePatchChanges, parseStatsRow, patchChangeFor, skinTier, sortSkins, storagePublicUrl } from '../stats';
import { patchSummaryAr, skinPriceText } from '../stats';

describe('official data', () => {
  it('parses a stats row', () => {
    const s = parseStatsRow({ slug: 'hirara', bigrank: 101, window_days: 7, win_rate: '0.5307', pick_rate: 0.0081, ban_rate: null, counters_top: [{ officialId: 55, slug: 'change', delta: 0.0241, winRate: 0.5 }, { foo: 1 }], synced_at: 'x' });
    assert.equal(s.winRate, 0.5307);
    assert.equal(s.banRate, null);
    assert.equal(s.countersTop.length, 1);
    assert.equal(s.countersTop[0]!.slug, 'change');
    assert.deepEqual(s.teammatesTop, []);
  });
  it('formats rates and deltas', () => {
    assert.equal(formatRate(0.530676), '53.07%');
    assert.equal(formatRate(null), '—');
    assert.equal(formatDelta(0.0423), '+4.23');
    assert.equal(formatDelta(-0.1029), '-10.29');
  });
  it('patch changes', () => {
    const c = parsePatchChanges([{ slug: 'masha', name: 'Masha', direction: 'nerf', lines: ['a'] }, { name: 'x' }, { slug: 'ruby', direction: 'weird' }]);
    assert.equal(c.length, 2);
    assert.equal(c[1]!.direction, 'adjust');
    assert.equal(patchChangeFor(c, 'masha')?.direction, 'nerf');
    assert.equal(patchChangeFor(c, 'zilong'), null);
  });
  it('groups recolours under the skin they recolour', () => {
    const skin = (id: number, name: string, sortOrder: number, tier = 'Common') => ({ id, heroSlug: 'gusion', name, tier, price: null, cardPath: null, hdPath: null, sortOrder });
    const groups = groupSkins([
      skin(1563, 'Hairstylist', 2),
      skin(615631, 'Gothic Hairstylist', 3),
      skin(1561, 'Holy Blade', 0, 'Default'),
      skin(105613, 'Desert Spider', 13),
      skin(61056131, 'Royal Spider', 14),
      skin(61056132, 'Emerald Spider', 15),
      skin(699991, 'No base here', 16),
    ]);
    assert.deepEqual(groups.map((g) => [g.skin.name, g.recolours.map((r) => r.name)]), [
      ['Holy Blade', []],
      ['Hairstylist', ['Gothic Hairstylist']],
      ['Desert Spider', ['Royal Spider', 'Emerald Spider']],
      ['No base here', []],
    ]);
  });

  it('skins', () => {
    const list = sortSkins([
      { id: 2, heroSlug: 'a', name: 'B', tier: 'Epic', price: null, cardPath: null, hdPath: null, sortOrder: 2 },
      { id: 1, heroSlug: 'a', name: 'D', tier: 'Default', price: null, cardPath: null, hdPath: null, sortOrder: 5 },
    ]);
    assert.equal(list[0]!.tier, 'Default');
    assert.equal(skinTier('Grand').ar, 'جراند');
    assert.equal(skinTier('???').rank, 0);
    assert.equal(storagePublicUrl('https://p.co/', 'hero-skins', 'aamon/1-card.webp'), 'https://p.co/storage/v1/object/public/hero-skins/aamon/1-card.webp');
  });
});

describe('patch summary', () => {
  it('sorts the skills by what happened to them', () => {
    const lines = ['Intro.', '[Skill 1] (↓)', 'Damage: 1 >> 2', '[Ultimate] (↑)', '[Passive] (~)', '[Feral Form] (↑)'];
    assert.deepEqual(patchSummaryAr(lines), ['تقوية: الألتميت، Feral Form', 'إضعاف: المهارة 1', 'تعديل: الباسيف']);
    assert.deepEqual(patchSummaryAr(['Only text']), []);
  });
});

describe('skin prices', () => {
  it('reads in Arabic, and stays as published in English', () => {
    assert.equal(skinPriceText('32000 or 599', true), '32000 أو 599');
    assert.equal(skinPriceText('Limited-time Event', true), 'إيفنت لفترة محدودة');
    assert.equal(skinPriceText('Season 12', true), 'هدية موسم 12');
    assert.equal(skinPriceText('Season 12', false), 'Season 12');
  });
});
