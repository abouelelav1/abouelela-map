import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';

import type { CosmeticItem } from '@abouelela/shared';

import { wear } from '../catalog';
import { fullStage, withLevel } from '../evolution';
import { NO_LOOK, SHOP_TABS, parseLook, playerLook, shopItems, shopStep } from '../look';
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
    for (const tab of ['skin', 'avatar_border', 'nameplate', 'badge'] as const) assert.equal(shopItems(catalogue, tab).length, 10, tab);
    assert.equal(shopItems(catalogue, 'skin', 'male').length, 5);
    assert.equal(shopItems(catalogue, 'skin', 'female').length, 5);
  });

  it('hides nothing that can be bought', () => {
    const shown = new Set(SHOP_TABS.flatMap((tab) => shopItems(catalogue, tab)).map((i) => i.slug));
    for (const i of catalogue.filter((c) => c.unlock === null)) assert.ok(shown.has(i.slug), i.slug);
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
