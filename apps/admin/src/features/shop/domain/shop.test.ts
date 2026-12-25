import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { mergeLook, priceKindOf, validateShopItem, type ShopItemInput } from './shop';

const base: ShopItemInput = {
  slug: 'Nile-Gold', type: 'avatar_border', nameAr: 'ذهب النيل', nameEn: 'Nile Gold', rarity: 'epic', priceKind: 'coins', price: 300, unlockKind: '', layerUrl: '', liveUrl: '', adViews: 0,
  sortOrder: 60, stops: ['#FDE68A', '#B45309', '', ''], glow: '#FBBF24', textColor: '', ornament: 'crown', icon: '', animated: true,
};
const error = (patch: Partial<ShopItemInput>) => {
  const r = validateShopItem({ ...base, ...patch });
  return r.ok ? null : r.error;
};

describe('admin shop domain', () => {
  it('accepts an item and keeps exactly one price', () => {
    const coins = validateShopItem(base);
    assert.ok(coins.ok);
    assert.deepEqual([coins.data.slug, coins.data.priceCoins, coins.data.priceEgp], ['nile-gold', 300, null]);
    assert.deepEqual(coins.data.preview, { stops: ['#FDE68A', '#B45309'], glow: '#FBBF24', ornament: 'crown', animated: true });
    const egp = validateShopItem({ ...base, priceKind: 'egp', price: 29.99 });
    assert.ok(egp.ok);
    assert.deepEqual([egp.data.priceCoins, egp.data.priceEgp], [null, 29.99]);
    const withAds = validateShopItem({ ...base, adViews: 5 });
    assert.ok(withAds.ok && withAds.data.priceAds === 5 && withAds.data.priceCoins === 300);
    assert.deepEqual(validateShopItem({ ...base, adViews: 51 }), { ok: false, error: 'bad_ads' });
    const reward = validateShopItem({ ...base, priceKind: 'reward', price: Number.NaN });
    assert.ok(reward.ok);
    assert.deepEqual([reward.data.priceCoins, reward.data.priceEgp], [null, null]);
  });

  it('rejects bad prices', () => {
    for (const price of [0, -5, 1.5, Number.NaN, 2_000_000]) assert.equal(error({ price }), 'bad_price');
    for (const price of [0, -1, 9.999, Number.NaN]) assert.equal(error({ priceKind: 'egp', price }), 'bad_price');
    assert.equal(error({ priceKind: 'credits' }), 'bad_price');
  });

  it('rejects bad fields with stable codes', () => {
    assert.equal(error({ slug: 'no spaces' }), 'bad_slug');
    assert.equal(error({ nameAr: 'ا' }), 'bad_name');
    assert.equal(error({ type: 'pet' }), 'bad_type');
    assert.equal(error({ rarity: 'secret' }), 'bad_rarity');
    assert.equal(error({ stops: ['red', '#FFFFFF'] }), 'bad_color');
    assert.equal(error({ stops: ['#FFFFFF'] }), 'bad_stops');
    assert.equal(error({ icon: 'a b' }), 'bad_icon');
    assert.equal(error({ sortOrder: -1 }), 'bad_sort_order');
  });

  it('opens an item by progress instead of a price', () => {
    const item = validateShopItem({ ...base, type: 'helmet', priceKind: 'progress', price: 12, unlockKind: 'level' });
    assert.ok(item.ok);
    assert.deepEqual([item.data.priceCoins, item.data.priceEgp, item.data.unlock], [null, null, { kind: 'level', value: 12 }]);
    assert.equal(error({ priceKind: 'progress', price: 12, unlockKind: 'luck' }), 'bad_unlock');
    assert.equal(error({ priceKind: 'progress', price: 0, unlockKind: 'level' }), 'bad_unlock');
    assert.equal(priceKindOf({ price_coins: null, price_egp: null, unlock: { kind: 'level', value: 12 } }), 'progress');
  });

  it('keeps the picture and movement the form does not show', () => {
    const kept = mergeLook({ art: 'helmet-epic', particles: 'embers', glow: '#FFFFFF', animated: true }, { stops: ['#111111', '#222222'] });
    assert.deepEqual(kept, { art: 'helmet-epic', particles: 'embers', stops: ['#111111', '#222222'] });
    assert.equal(error({ layerUrl: 'http://x.y/a.webp' }), 'bad_layer');
    assert.equal(error({ layerUrl: 'https://x.y/a.webp' }), null);
    assert.equal(error({ type: 'skin', liveUrl: 'https://x.y/a.webp?v=1' }), null);
    assert.equal(error({ type: 'skin', liveUrl: 'https://x.y/a.txt' }), 'bad_live');
    assert.equal(error({ liveUrl: 'https://x.y/a.webp' }), 'bad_live');
  });

  it('titles need a text colour instead of a gradient', () => {
    assert.equal(error({ type: 'title', stops: [] }), 'bad_stops');
    assert.equal(error({ type: 'title', stops: [], textColor: '#FDE68A' }), null);
  });

  it('reads the price kind of a row', () => {
    assert.equal(priceKindOf({ price_coins: 5, price_egp: null }), 'coins');
    assert.equal(priceKindOf({ price_coins: null, price_egp: '29.00' }), 'egp');
    assert.equal(priceKindOf({ price_coins: null, price_egp: null }), 'reward');
  });
});
