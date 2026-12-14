import { buildSchema, itemSchema, type Build } from '@abouelela/shared';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';

import { buildCost, draftFromBuild, draftToBuild, emptyDraft, moveItem, placeItem, toggleTalent, validateDraft } from '../draft';
import { buildShareText, decodeBuildCode, encodeBuildCode } from '../share';

const seed = JSON.parse(readFileSync(new URL('../../../../../../packages/shared/seed/mlbb-seed.json', import.meta.url), 'utf8')) as {
  items: unknown[];
  builds: unknown[];
};
const items = seed.items.map((i) => itemSchema.parse(i));
const byId = new Map(items.map((i) => [i.id, i]));
const builds = seed.builds.map((b) => buildSchema.parse(b));
const layla = builds.find((b) => b.heroId === 'layla')!;
const ID = '11111111-1111-4111-8111-111111111111';

describe('build drafts', () => {
  it('an empty draft lists everything missing', () => {
    assert.deepEqual(validateDraft(emptyDraft(ID), byId), ['hero_required', 'title_required', 'items_incomplete']);
  });

  it('a customized editorial build is valid and converts to a community build', () => {
    const draft = draftFromBuild(layla, ID, 'ar');
    assert.deepEqual(validateDraft(draft, byId), []);
    const build = draftToBuild(draft, '1.9.62');
    assert.equal(build.dataSource, 'community');
    assert.equal(build.id, ID);
    assert.deepEqual(build.itemIds, layla.itemIds);
  });

  it('rejects duplicates, two boots and spares already in the core', () => {
    const draft = draftFromBuild(layla, ID, 'en');
    const boots = items.filter((i) => i.category === 'movement').map((i) => i.id);
    const dup = { ...draft, itemIds: [draft.itemIds[0]!, draft.itemIds[0]!, ...draft.itemIds.slice(2)] };
    assert.ok(validateDraft(dup, byId).includes('duplicate_items'));
    const twoBoots = { ...draft, itemIds: [boots[0]!, boots[1]!, ...draft.itemIds.slice(2)] };
    assert.ok(validateDraft(twoBoots, byId).includes('too_many_boots'));
    assert.ok(validateDraft({ ...draft, spareItemIds: [draft.itemIds[3]!] }, byId).includes('spare_in_core'));
    assert.ok(validateDraft({ ...draft, title: 'x'.repeat(61) }, byId).includes('title_too_long'));
  });

  it('slot helpers and cost', () => {
    let slots = placeItem(emptyDraft(ID).itemIds, 'dagger');
    slots = placeItem(slots, 'boots');
    assert.deepEqual(slots.slice(0, 2), ['dagger', 'boots']);
    assert.deepEqual(moveItem(slots, 1, -1).slice(0, 2), ['boots', 'dagger']);
    assert.deepEqual(moveItem(slots, 0, -1), slots);
    assert.equal(buildCost(slots, byId), byId.get('dagger')!.price + byId.get('boots')!.price);
  });

  it('one talent per tier', () => {
    const tiers: Record<string, number> = { a1: 1, b1: 1, c2: 2 };
    let picked = toggleTalent([], 'a1', (id) => tiers[id]);
    picked = toggleTalent(picked, 'c2', (id) => tiers[id]);
    picked = toggleTalent(picked, 'b1', (id) => tiers[id]);
    assert.deepEqual(picked.sort(), ['b1', 'c2']);
    assert.deepEqual(toggleTalent(picked, 'b1', (id) => tiers[id]), ['c2']);
  });
});

describe('build share codes', () => {
  it('round-trips an Arabic build and assigns a new id', () => {
    const code = encodeBuildCode(layla, 'ar');
    assert.ok(code.startsWith('AMB1.') && !/[+/=]/.test(code));
    const decoded = decodeBuildCode(code, ID) as Build;
    assert.equal(decoded.id, ID);
    assert.equal(decoded.title.ar, layla.title.ar);
    assert.deepEqual(decoded.itemIds, layla.itemIds);
    assert.equal(decoded.dataSource, 'community');
  });

  it('rejects tampered or foreign codes', () => {
    assert.equal(decodeBuildCode('hello', ID), null);
    assert.equal(decodeBuildCode('AMB1.!!!', ID), null);
    const bad = 'AMB1.' + Buffer.from(JSON.stringify(['layla', 't', ['a'], null, [], null, [], [], null, '1.9.62'])).toString('base64url');
    assert.equal(decodeBuildCode(bad, ID), null, 'only 1 item');
    assert.equal(decodeBuildCode('AMB1.' + 'A'.repeat(3000), ID), null);
  });

  it('share text lists items in order with the code', () => {
    const text = buildShareText({
      heroName: 'Layla',
      title: 'Crit',
      itemNames: ['A', 'B'],
      emblemName: 'Marksman',
      spellName: null,
      totalCost: 100,
      code: 'AMB1.x',
      labels: { items: 'Items', emblem: 'Emblem', spell: 'Spell', cost: 'Cost', importHint: 'Import:' },
    });
    assert.match(text, /1\. A · 2\. B/);
    assert.ok(text.endsWith('AMB1.x'));
    assert.ok(!text.includes('Spell:'));
  });
});
