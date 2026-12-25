import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';

import type { CosmeticItem } from '@abouelela/shared';

import { isForSale, itemState, profileItems, wear } from '../catalog';
import { fullStage, withLevel } from '../evolution';
import { NO_LOOK, SHOP_TABS, parseLook, playerLook, shopItems, shopStep, shopTabOf, triesGear } from '../look';
import { packArt, skinIcon } from '../pack';

const raw = JSON.parse(readFileSync(new URL('../../../../../../packages/shared/seed/cosmetics.json', import.meta.url), 'utf8')) as { items: Omit<CosmeticItem, 'id'>[] };
const catalogue = raw.items.map((i) => ({ ...i, unlock: i.unlock ?? null, priceAds: i.priceAds ?? null, id: i.slug }));
const get = (slug: string) => catalogue.find((c) => c.slug === slug)!;

describe('the player look', () => {
  const saved = { mix: withLevel(fullStage(7), 'all', 5), upgrade: 2 };

  it('shows the skin instead of the stage, and the stage again without it', () => {
    const skin = playerLook({ skin: get('skin-void') }, saved);
    assert.deepEqual([skin.kind, skin.mix, skin.level], ['skin', null, 2]);
    const stage = playerLook({}, saved);
    assert.deepEqual([stage.kind, stage.mix?.look, stage.level], ['stage', 7, 5]);
    assert.equal(playerLook({}, NO_LOOK).kind, 'gear');
  });

  it('keeps the frame, plate and badge the player wears over the ones of the stage', () => {
    const worn = { avatar_border: get('wave2-border-void'), nameplate: get('wave2-plate-void'), badge: get('wave2-badge-fox') };
    const look = playerLook(worn, saved);
    assert.equal(look.card.avatar_border, worn.avatar_border);
    assert.equal(look.figure.avatar_border, worn.avatar_border);
    assert.equal(look.card.nameplate, worn.nameplate);
    assert.equal(look.card.badge, worn.badge);
    assert.ok(look.card.banner);
  });

  it('survives a round trip through storage, and refuses what it cannot draw', () => {
    assert.deepEqual(parseLook(JSON.parse(JSON.stringify(saved))), saved);
    for (const bad of [null, 'x', {}, { mix: { look: 99 } }, { mix: { look: 1.5 }, upgrade: 40 }]) assert.deepEqual(parseLook(bad), NO_LOOK);
    const odd = parseLook({ mix: { look: 2, parts: { helmet: 3, wings: 1 }, levels: { helmet: 99 } } });
    assert.deepEqual(odd.mix?.parts, { helmet: 3, armor: null, weapon: null, wings: null });
    assert.equal(odd.mix?.levels.helmet, 0);
  });
});

describe('the style shop', () => {
  it('has ten of each collection, and boys and girls together make all skins', () => {
    for (const tab of ['skin', 'avatar_border', 'nameplate', 'badge'] as const) assert.equal(shopItems(catalogue, tab).length, tab === 'avatar_border' ? 16 : 10, tab);
    assert.equal(shopItems(catalogue, 'skin', 'male').length, 5);
    assert.equal(shopItems(catalogue, 'skin', 'female').length, 5);
  });

  it('hides nothing that can be bought', () => {
    const shown = new Set(SHOP_TABS.flatMap((tab) => shopItems(catalogue, tab)).map((i) => i.slug));
    for (const i of catalogue.filter((c) => c.unlock === null && !c.previewConfig.staffOnly && !c.previewConfig.giftOnly)) assert.ok(shown.has(i.slug), i.slug);
  });

  it('shows a personal gift only to who has it', () => {
    const slugs = (owned?: Set<string>) => shopItems(catalogue, 'avatar_border', 'all', owned).map((i) => i.slug);
    assert.ok(!slugs().includes('border-haneen'));
    assert.ok(slugs(new Set(['border-haneen'])).includes('border-haneen'));
    // An admin who gives it a price puts it in the shop.
    assert.ok(shopItems([{ ...get('border-haneen'), priceCoins: 500 }], 'avatar_border').length === 1);
  });

  it('lifts what hides the gear only while a piece of gear is tried on', () => {
    assert.equal(triesGear({ wings: 'wings-epic' }), true);
    assert.equal(triesGear({ wings: null, avatar_border: 'border-void' }), false);
  });

  it('shows the ADMIN frame only to a team member who has it', () => {
    const slugs = (owned?: Set<string>) => shopItems(catalogue, 'avatar_border', 'all', owned).map((i) => i.slug);
    assert.ok(!slugs().includes('border-admin'));
    assert.ok(slugs().includes('border-queen-of-ice'));
    assert.ok(slugs(new Set(['border-admin'])).includes('border-admin'));
    assert.ok(!profileItems(catalogue, (i) => itemState(i, { owned: [], progress: null, coins: 0 }), 'avatar_border').some((i) => i.slug === 'border-admin'));
  });

  it('wears one item of a type at a time', () => {
    const own = (slug: string, isEquipped: boolean) => ({ cosmeticId: slug, type: get(slug).type, isEquipped, acquiredAt: '2026-12-25T00:00:00.000Z' });
    const owned = [own('skin-void', true), own('skin-neon', false), own('wave2-badge-fox', true)];
    assert.deepEqual(wear(owned, get('skin-neon'), true).map((o) => o.isEquipped), [false, true, true]);
    assert.deepEqual(wear(owned, get('skin-void'), false).map((o) => o.isEquipped), [false, false, true]);
  });

  it('goes from buy to equip to equipped', () => {
    assert.equal(shopStep({ kind: 'coins', price: 100, have: 99 }), 'short');
    assert.equal(shopStep({ kind: 'coins', price: 100, have: 100 }), 'buy');
    assert.equal(shopStep({ kind: 'owned' }), 'equip');
    assert.equal(shopStep({ kind: 'equipped' }), 'equipped');
  });

  it('every skin stands on the same canvas and has its three pieces', () => {
    for (const skin of shopItems(catalogue, 'skin')) {
      const art = packArt(skin.previewConfig.art)!;
      assert.deepEqual([art.width, art.height], [640, 900], skin.slug);
      for (const slot of ['helmet', 'armor', 'weapon']) assert.ok(skinIcon(skin.previewConfig.art, slot), `${skin.slug} ${slot}`);
    }
    assert.equal(skinIcon('skin-pirate', 'wings'), null);
    assert.equal(skinIcon(undefined, 'helmet'), null);
  });
});

describe('the profile row', () => {
  const own = (slug: string, isEquipped: boolean) => ({ cosmeticId: slug, type: get(slug).type, isEquipped, acquiredAt: '2026-12-25T00:00:00.000Z' });
  const context = { owned: [own('weapon-rare', false), own('weapon-common', true)], progress: { level: 26, missions: 5, streak: 0, achievements: 0 }, coins: 9999 };
  const stateOf = (i: CosmeticItem) => itemState(i, context);

  it('starts with what is worn and owned, and leaves what is sold to the shop', () => {
    const row = profileItems(catalogue, stateOf, 'weapon');
    assert.deepEqual(row.slice(0, 3).map((i) => i.slug), ['weapon-common', 'weapon-rare', 'weapon-legendary']);
    assert.ok(!row.some((i) => i.slug === 'weapon-mythic'));
    const sold = catalogue.filter((i) => i.type === 'weapon' && isForSale(stateOf(i)));
    assert.deepEqual(sold.map((i) => i.slug), ['weapon-mythic']);
    for (const i of sold) assert.ok(shopItems(catalogue, shopTabOf(i.type)).includes(i));
  });
});
