import { COSMETIC_RARITIES, EQUIPMENT_SLOTS, cosmeticItemSchema, type CosmeticItem, type OwnedCosmetic } from '@abouelela/shared';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';

import { highlights, itemState, nextReward, resolveLoadout, warriorPower, warriorTier, type UnlockProgress } from '../catalog';
import { PACK_ART_NAMES, PACK_SHEETS, packArt } from '../pack';
import { FIGURE, makeParticles, particleAt, sheetCell, stageLayers } from '../stage';

const raw = JSON.parse(readFileSync(new URL('../../../../../../packages/shared/seed/cosmetics.json', import.meta.url), 'utf8')) as { items: Omit<CosmeticItem, 'id'>[] };
const catalogue = raw.items.map((i) => cosmeticItemSchema.parse({ ...i, id: i.slug }));
const get = (slug: string) => catalogue.find((c) => c.slug === slug)!;
const own = (slug: string, isEquipped = false): OwnedCosmetic => ({ cosmeticId: slug, type: get(slug).type, isEquipped, acquiredAt: '2026-12-01T00:00:00Z' });
const progress: UnlockProgress = { level: 12, missions: 4, streak: 0, achievements: 0 };

describe('shadow warrior', () => {
  it('has every slot in every rarity, and one way to get each item', () => {
    for (const slot of EQUIPMENT_SLOTS) for (const rarity of COSMETIC_RARITIES) assert.ok(catalogue.some((c) => c.type === slot && c.rarity === rarity), `${slot} ${rarity}`);
    for (const c of catalogue) assert.ok(!(c.unlock && (c.priceCoins || c.priceEgp)), c.slug);
  });

  it('never asks more for a lower rarity of the same kind of goal', () => {
    for (const slot of EQUIPMENT_SLOTS) {
      const levels = COSMETIC_RARITIES.flatMap((r) => catalogue.filter((c) => c.type === slot && c.rarity === r && c.unlock?.kind === 'level').map((c) => c.unlock!.value));
      assert.deepEqual(levels, [...levels].sort((a, b) => a - b), slot);
      assert.ok(levels.every((v) => v <= 100), slot);
    }
  });

  it('knows what a player can do with an item', () => {
    const context = { owned: [own('helmet-common', true), own('helmet-rare')], progress, coins: 100 };
    const kind = (slug: string) => itemState(get(slug), context).kind;
    assert.deepEqual(['helmet-common', 'helmet-rare', 'helmet-epic', 'helmet-sssr', 'weapon-rare', 'mythic-gold'].map(kind), ['equipped', 'owned', 'ready', 'locked', 'coins', 'shop']);
    assert.deepEqual(itemState(get('helmet-sssr'), context), { kind: 'locked', have: 12, need: 50, by: 'level' });
    assert.equal(itemState(get('helmet-common'), { owned: [], progress: null, coins: 0 }).kind, 'locked', 'a guest claims nothing');
  });

  it('offers what is ready first, then what is closest', () => {
    const stateOf = (i: CosmeticItem) => itemState(i, { owned: [], progress, coins: 0 });
    const gear = catalogue.filter((c) => c.unlock);
    assert.equal(nextReward(gear, stateOf)?.state.kind, 'ready');
    const locked = gear.filter((i) => stateOf(i).kind === 'locked');
    const first = nextReward(locked, stateOf)!;
    assert.ok(first.state.kind === 'locked' && locked.every((i) => { const s = stateOf(i); return s.kind === 'locked' && first.state.kind === 'locked' && s.have / s.need <= first.state.have / first.state.need; }));
    assert.equal(nextReward([], stateOf), null);
    const list = highlights(gear, stateOf, 6);
    assert.equal(list.length, 6);
    assert.equal(stateOf(list[0]!).kind, 'ready');
  });

  it('power and rank come only from the level and the worn gear', () => {
    assert.equal(warriorPower({}, 3), 150);
    assert.equal(warriorTier({}), 'common');
    const full = resolveLoadout(catalogue, EQUIPMENT_SLOTS.map((s) => own(catalogue.find((c) => c.type === s && c.rarity === 'sssr')!.slug, true)));
    assert.equal(warriorTier(full), 'sssr');
    assert.equal(warriorPower(full, 0), 15000);
    assert.equal(warriorTier({ weapon: get('weapon-sssr') }), 'common', 'one strong item is not enough');
  });

  it('layers stand in order and inside the figure', () => {
    const worn = resolveLoadout(catalogue, ['aura-epic', 'wings-rare', 'armor-sssr', 'helmet-common', 'weapon-epic'].map((s) => own(s, true)));
    assert.deepEqual(stageLayers(worn, 'behind').map((l) => l.type), ['aura', 'wings']);
    assert.deepEqual(stageLayers(worn, 'front').map((l) => l.type), ['armor', 'helmet', 'weapon']);
    for (const l of [...stageLayers(worn, 'behind'), ...stageLayers(worn, 'front')]) assert.ok(l.box.x >= -FIGURE.width * 0.05 && l.box.x + l.box.width <= FIGURE.width, l.type);
    const custom = { ...get('weapon-epic'), previewConfig: { layerAssetUrl: 'https://x.y/a.webp', layerBox: { x: 1, y: 2, width: 3 } } };
    assert.deepEqual(stageLayers({ weapon: custom }, 'front')[0]!.box, { x: 1, y: 2, width: 3 });
  });

  it('finds a picture for every worn item, and for one the owner adds later', () => {
    for (const c of catalogue.filter((i) => i.previewConfig.art)) assert.ok(packArt(c.previewConfig.art) ?? sheetCell(c.type, c.rarity, c.previewConfig.art), c.slug);
    // A skin or a plate has no usual picture to fall back on.
    for (const c of catalogue.filter((i) => i.type === 'skin' || i.type === 'nameplate')) assert.ok(packArt(c.previewConfig.art), c.slug);
    for (const name of PACK_ART_NAMES) {
      const a = packArt(name)!;
      const sheet = PACK_SHEETS[a.sheet]!;
      assert.ok(a.x + a.width <= sheet.width && a.y + a.height <= sheet.height, name);
      const skin = name.startsWith('icon-') ? name.replace(/^icon-(.+)-\w+$/, 'skin-$1') : name;
      assert.ok(catalogue.some((c) => c.previewConfig.art === skin), `${name} is in no item`);
    }
    assert.equal(packArt('toString'), null);
    assert.deepEqual(sheetCell('wings', 'epic'), { row: 3, column: 2 });
    assert.deepEqual(sheetCell('avatar_border', 'sssr', 'nothing-here'), { row: 5, column: 5 });
    assert.equal(sheetCell('title', 'epic'), null);
  });

  it('particles stay in the box and loop without a jump', () => {
    for (const kind of ['stars', 'snow', 'embers', 'sparks'] as const) {
      for (const p of makeParticles(20)) {
        for (const t of [0, 0.25, 0.5, 0.99]) {
          const at = particleAt(kind, p, t);
          assert.ok(at.opacity >= 0 && at.opacity <= 1 && at.y >= 0 && at.y <= 1 && at.x > -0.03 && at.x < 1.03, `${kind} ${JSON.stringify(at)}`);
        }
        const [a, b] = [particleAt(kind, p, 0), particleAt(kind, p, 1)];
        assert.ok(Math.abs(a.y - b.y) < 1e-6 && Math.abs(a.opacity - b.opacity) < 1e-6);
      }
    }
  });
});
