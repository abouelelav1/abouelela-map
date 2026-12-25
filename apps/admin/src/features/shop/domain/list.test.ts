import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

import type { ShopItemRow } from '../repository';
import { activeFilters, listShop, NO_FILTERS, pictureOf, shopStats } from './list';

const row = (over: Partial<ShopItemRow>): ShopItemRow => ({
  id: over.slug ?? 'x', slug: 'x', type: 'skin', name_ar: 'سكن', name_en: 'Skin', rarity: 'epic', price_coins: null, price_egp: null, price_ads: null, unlock: null,
  preview_config_json: {}, is_active: true, sort_order: 100, created_at: '2026-12-01T00:00:00Z', ...over,
});
const items = [
  row({ slug: 'neon', name_ar: 'مغتالة النيون', name_en: 'Neon', price_coins: 1800, created_at: '2026-12-20T00:00:00Z' }),
  row({ slug: 'anubis', name_ar: 'محارب الفرعون', name_en: 'Anubis', price_coins: 2500, rarity: 'mythic' }),
  row({ slug: 'gold', name_ar: 'إطار أسطورة', name_en: 'Gold frame', type: 'avatar_border', price_egp: 50, is_active: false }),
  row({ slug: 'wing', name_ar: 'أجنحة', name_en: 'Wings', type: 'wings', unlock: { kind: 'level', value: 5 } }),
];
const slugs = (f: Partial<typeof NO_FILTERS>) => listShop(items, { ...NO_FILTERS, ...f }, true).map((i) => i.slug);

describe('shop list', () => {
  it('finds by any name, whatever way the letters are typed', () => {
    assert.deepEqual(slugs({ q: 'اسطوره' }), ['gold']);
    assert.deepEqual(slugs({ q: 'NEON' }), ['neon']);
    assert.deepEqual(slugs({ q: 'محارب نيون' }), []);
  });
  it('filters and counts the filters', () => {
    assert.deepEqual(slugs({ status: 'hidden' }), ['gold']);
    assert.deepEqual(slugs({ price: 'progress' }), ['wing']);
    assert.deepEqual(slugs({ type: 'skin', rarity: 'mythic' }), ['anubis']);
    assert.equal(activeFilters({ ...NO_FILTERS, type: 'skin' }), 0);
    assert.equal(activeFilters({ ...NO_FILTERS, type: 'wings', status: 'live' }), 2);
  });
  it('never mixes Coins with pounds when ordering by price', () => {
    assert.deepEqual(slugs({ sort: 'price_down' }), ['anubis', 'neon', 'gold', 'wing']);
    assert.deepEqual(slugs({ sort: 'price_up' }), ['neon', 'anubis', 'gold', 'wing']);
    assert.equal(slugs({})[0], 'neon');
  });
  it('counts each item once', () => assert.deepEqual(shopStats(items), { total: 4, live: 3, coins: 2, play: 1 }));
});

describe('shop pictures', () => {
  const at = (path: string) => fileURLToPath(new URL(path, import.meta.url));
  it('has a picture file for every piece of art in the app', () => {
    const catalogue = JSON.parse(readFileSync(at('../../../../../../packages/shared/seed/cosmetics.json'), 'utf8')) as { items: { slug: string; type: ShopItemRow['type']; rarity: ShopItemRow['rarity']; previewConfig: ShopItemRow['preview_config_json'] }[] };
    for (const i of catalogue.items) {
      const src = pictureOf({ ...i, preview_config_json: i.previewConfig });
      if (i.previewConfig.art) assert.ok(src, `${i.slug}: run scripts/make-shop-art.mjs`);
      if (src) assert.ok(existsSync(at(`../../../../public${src}`)), src);
    }
  });
  it('prefers an uploaded picture, and says when there is none', () => {
    assert.equal(pictureOf(row({ preview_config_json: { layerAssetUrl: 'https://x.y/a.webp', art: 'skin-neon' } })), 'https://x.y/a.webp');
    assert.equal(pictureOf(row({ type: 'title', slug: 'some-title' })), null);
  });
});
