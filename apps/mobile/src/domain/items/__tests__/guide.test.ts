import { itemComponentSchema, itemSchema } from '@abouelela/shared';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';

import { categoriesForTab, itemsForGuide, recipeCost, upgradeTree } from '../guide';

const seed = JSON.parse(readFileSync(new URL('../../../../../../packages/shared/seed/mlbb-seed.json', import.meta.url), 'utf8')) as {
  items: unknown[];
  itemComponents: unknown[];
};
const items = seed.items.map((i) => itemSchema.parse(i));
const components = seed.itemComponents.map((c) => itemComponentSchema.parse(c));
const byId = new Map(items.map((i) => [i.id, i]));

describe('items guide', () => {
  it('jungle and roam share a tab', () => {
    assert.deepEqual(categoriesForTab('jungle_roam'), ['jungle', 'roam']);
    const list = itemsForGuide(items, { tab: 'jungle_roam' });
    assert.ok(list.length >= 2 && list.every((i) => i.category === 'jungle' || i.category === 'roam'));
  });

  it('defaults to final items first and supports tier + price sorting', () => {
    const attack = itemsForGuide(items, { tab: 'attack' });
    assert.equal(attack[0]?.tier, 3);
    const cheap = itemsForGuide(items, { tab: 'attack', sort: 'price_asc' });
    for (let i = 1; i < cheap.length; i += 1) assert.ok(cheap[i - 1]!.price <= cheap[i]!.price);
    assert.ok(itemsForGuide(items, { tab: 'attack', tiers: [1] }).every((i) => i.tier === 1));
  });

  it('search crosses tabs and matches Arabic', () => {
    const found = itemsForGuide(items, { tab: 'magic', query: 'blade' });
    assert.ok(found.some((i) => i.id === 'blade-of-despair'));
    assert.ok(itemsForGuide(items, { tab: 'attack', query: 'نصل' }).some((i) => i.id === 'blade-of-despair'));
  });

  it('recipe cost never goes negative', () => {
    const blade = byId.get('blade-of-despair')!;
    const parts = components.filter((c) => c.itemId === blade.id).map((c) => ({ item: byId.get(c.componentItemId)!, quantity: c.quantity }));
    const cost = recipeCost(blade, parts);
    assert.equal(cost.componentsTotal + cost.combineCost, blade.price);
    assert.equal(recipeCost({ price: 100 }, [{ item: { price: 300 }, quantity: 1 }]).combineCost, 0);
  });

  it('upgrade tree recurses and cuts cycles', () => {
    const tree = upgradeTree('blade-of-despair', components);
    assert.ok(tree.length > 0);
    const cyclic = [
      { itemId: 'a', componentItemId: 'b', quantity: 1 },
      { itemId: 'b', componentItemId: 'a', quantity: 1 },
    ];
    assert.deepEqual(upgradeTree('a', cyclic), [{ itemId: 'b', quantity: 1, children: [] }]);
  });

  it('every seeded item component resolves to a real item', () => {
    for (const c of components) assert.ok(byId.has(c.itemId) && byId.has(c.componentItemId), `${c.itemId} → ${c.componentItemId}`);
  });
});
