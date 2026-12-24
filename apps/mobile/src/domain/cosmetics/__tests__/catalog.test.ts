import { COSMETIC_TYPES, cosmeticItemSchema, type CosmeticItem, type OwnedCosmetic } from '@abouelela/shared';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';

import { adOffer, canBuy, levelFromXp, resolveLoadout, sortCatalogue } from '../catalog';

const raw = JSON.parse(readFileSync(new URL('../../../../../../packages/shared/seed/cosmetics.json', import.meta.url), 'utf8')) as {
  items: Omit<CosmeticItem, 'id'>[];
};
const catalogue = raw.items.map((i) => cosmeticItemSchema.parse({ ...i, id: i.slug }));
const owned = (slug: string, isEquipped: boolean): OwnedCosmetic => ({
  cosmeticId: slug,
  type: catalogue.find((c) => c.slug === slug)!.type,
  isEquipped,
  acquiredAt: '2026-12-01T00:00:00Z',
});

describe('cosmetics domain', () => {
  it('gives every item at most one price (Coins or Google Play)', () => {
    for (const item of raw.items) assert.ok(item.priceCoins === null || item.priceEgp === null, item.slug);
  });

  it('catalogue is valid, unique and covers every type and the four signature frames', () => {
    assert.equal(new Set(catalogue.map((c) => c.slug)).size, catalogue.length);
    for (const type of COSMETIC_TYPES) assert.ok(catalogue.some((c) => c.type === type), type);
    for (const slug of ['mythic-gold', 'cyber-purple', 'crimson-flame', 'emerald-void']) {
      assert.equal(catalogue.find((c) => c.slug === slug)?.type, 'avatar_border', slug);
    }
    const sorted = sortCatalogue(catalogue);
    assert.equal(sorted[0]?.type, 'avatar_border');
  });

  it('loadout = equipped items overridden by live preview', () => {
    const base = resolveLoadout(catalogue, [owned('cyber-purple', true), owned('mythic-gold', false)]);
    assert.equal(base.avatar_border?.slug, 'cyber-purple');
    const previewed = resolveLoadout(catalogue, [owned('cyber-purple', true)], { avatar_border: 'crimson-flame', profile_theme: 'golden-throne' });
    assert.equal(previewed.avatar_border?.slug, 'crimson-flame');
    assert.equal(previewed.profile_theme?.slug, 'golden-throne');
    const cleared = resolveLoadout(catalogue, [owned('cyber-purple', true)], { avatar_border: null });
    assert.equal(cleared.avatar_border, undefined);
    const wrongType = resolveLoadout(catalogue, [], { avatar_border: 'golden-throne' });
    assert.equal(wrongType.avatar_border, undefined, 'a theme cannot be previewed as a frame');
  });

  it('purchase pre-checks', () => {
    const gold = catalogue.find((c) => c.slug === 'mythic-gold')!;
    const founder = catalogue.find((c) => c.slug === 'founder')!;
    const coinItem = { ...gold, priceCoins: 500, priceEgp: null };
    assert.deepEqual(canBuy(gold, { signedIn: false, coins: 0, owned: [] }), { ok: false, reason: 'sign_in_required' });
    assert.deepEqual(canBuy(gold, { signedIn: true, coins: 0, owned: [] }), { ok: true, via: 'google_play' });
    assert.deepEqual(canBuy(gold, { signedIn: true, coins: 0, owned: [owned('mythic-gold', false)] }), { ok: false, reason: 'owned' });
    assert.deepEqual(canBuy(founder, { signedIn: true, coins: 99999, owned: [] }), { ok: false, reason: 'not_for_sale' });
    assert.deepEqual(canBuy(coinItem, { signedIn: true, coins: 499, owned: [] }), { ok: false, reason: 'insufficient_coins' });
    assert.deepEqual(canBuy(coinItem, { signedIn: true, coins: 500, owned: [] }), { ok: true, via: 'coins' });
  });

  it('levels from xp', () => {
    assert.deepEqual(levelFromXp(0), { level: 1, progress: 0, nextAt: 500 });
    assert.deepEqual(levelFromXp(750), { level: 2, progress: 0.5, nextAt: 1000 });
    assert.equal(levelFromXp(10_000_000).level, 100);
  });
});

describe('rewarded ads', () => {
  const item = { id: 'c1', slug: 'galaxy', priceAds: 5 };
  const context = { signedIn: true, adsAvailable: true, owned: [], views: { c1: 2 } };
  it('is offered only when it can work', () => {
    assert.deepEqual(adOffer(item, context), { watched: 2, needed: 5 });
    assert.equal(adOffer({ ...item, priceAds: null }, context), null);
    assert.equal(adOffer(item, { ...context, signedIn: false }), null);
    assert.equal(adOffer(item, { ...context, adsAvailable: false }), null);
    assert.equal(adOffer(item, { ...context, owned: [{ cosmeticId: 'c1', type: 'banner', isEquipped: false, acquiredAt: '2026-01-01T00:00:00.000Z' }] }), null);
  });
});
