import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';

import { average, chances, mapArcadeError, memoryDeck, parsePrize, parseQuestions, parseStatus, playable, practiceCounter, practiceItem, practiceShadow, practiceSkill, hideName, practiceWaits, wheelStop } from '../rules';

const seed = JSON.parse(readFileSync(new URL('../../../../../../packages/shared/seed/mlbb-seed.json', import.meta.url), 'utf8')) as {
  heroes: { id: string; name: { ar: string; en: string }; roles: ('tank' | 'mage')[] }[];
  heroSkills: { id: string; heroId: string; name: { ar: string; en: string }; description: { ar: string; en: string } }[];
  items: { id: string; name: { ar: string; en: string }; category: string; passive: { description: { ar: string; en: string } | null } | null }[];
  heroCounters: { heroId: string; counterHeroId: string }[];
};
let n = 7;
const random = () => ((n = (n * 16807) % 2147483647) / 2147483647);

describe('arena rules', () => {
  it('practice shadows have four different names with the answer', () => {
    const qs = practiceShadow(seed.heroes, random);
    assert.equal(qs.length, 10);
    for (const q of qs) assert.ok(new Set(q.options).size === 4 && q.options.includes(q.subject) && q.answer === q.subject);
  });
  it('a practice counter question never has two right answers', () => {
    const qs = practiceCounter(seed.heroCounters, random);
    assert.equal(qs.length, 10);
    for (const q of qs) {
      const good = new Set(seed.heroCounters.filter((c) => c.heroId === q.subject).map((c) => c.counterHeroId));
      assert.deepEqual(q.options.filter((o) => good.has(o)), [q.answer]);
      assert.ok(!q.options.includes(q.subject));
    }
  });
  it('practice skills belong to the answer, and items have four different choices', () => {
    const skills = practiceSkill(seed.heroSkills, seed.heroes, random);
    assert.equal(skills.length, 10);
    const owner = new Map(seed.heroSkills.map((s) => [s.id, s.heroId]));
    for (const q of skills) assert.ok(owner.get(q.subject) === q.answer && new Set(q.options).size === 4 && q.options.includes(q.answer));
    const items = practiceItem(seed.items, random);
    assert.equal(items.length, 10);
    for (const q of items) assert.ok(q.subject === q.answer && new Set(q.options).size === 4 && q.options.includes(q.answer));
  });
  it('a skill never gives its hero away', () => {
    const heroes = new Map(seed.heroes.map((h) => [h.id, h]));
    for (const s of seed.heroSkills) {
      const { ar, en } = heroes.get(s.heroId)!.name;
      for (const text of [s.description.ar, s.description.en, s.name.ar, s.name.en]) {
        const hidden = hideName(text, [ar, en]).toLowerCase();
        assert.ok(!hidden.includes(ar.toLowerCase()) && !hidden.includes(en.toLowerCase()), `${s.id}: ${hidden}`);
      }
    }
  });
  it('an item text never contains the name of the item', () => {
    const own = JSON.parse(readFileSync(new URL('../../../../../../packages/shared/seed/item-passives.json', import.meta.url), 'utf8')) as { items: { id: string; text: { ar: string; en: string } }[] };
    const text = new Map(own.items.map((x) => [x.id, x.text]));
    for (const i of seed.items) {
      const t = i.passive?.description ?? text.get(i.id);
      if (t) assert.ok(!t.en.toLowerCase().includes(i.name.en.toLowerCase()), i.id);
    }
    for (const id of text.keys()) assert.ok(seed.items.some((i) => i.id === id && i.passive && !i.passive.description), id);
  });
  it('skips heroes the app does not know but keeps the server positions', () => {
    const payload = { questions: [{ hero: 'new', answer: 'new', options: ['new', 'a'] }, { hero: 'a', answer: 'a', options: ['a', 'b'] }, { hero: 'a', answer: 'x', options: ['b'] }] };
    assert.deepEqual(playable(parseQuestions(payload), (id) => id !== 'new').map((q) => q.index), [1]);
  });
  it('deals eight pairs', () => {
    const deck = memoryDeck(['a', 'b', 'c', 'd', 'e'], ['i', 'j', 'k', 'l', 'm'], random);
    assert.equal(deck.length, 16);
    assert.equal(new Set(deck.map((c) => c.key)).size, 16);
    assert.equal(new Set(deck.map((c) => c.pair)).size, 8);
  });
  it('the wheel stops with the pointer inside the chosen slice', () => {
    for (let slot = 0; slot < 8; slot++)
      for (const offset of [-1, 0, 0.3, 1]) {
        const at = (((-wheelStop(slot, 8, 6, offset)) % 360) + 360) % 360;
        assert.equal(Math.floor(at / 45), slot);
      }
  });
  it('shows the real chances', () => {
    assert.deepEqual(chances([{ kind: 'coins', amount: 1, weight: 3 }, { kind: 'xp', amount: 1, weight: 1 }]), [75, 25]);
  });
  it('waits stay inside the server range', () => {
    const w = practiceWaits(random);
    assert.ok(w.length === 5 && w.every((x) => x >= 1500 && x < 4000));
    assert.equal(average([200, 301]), 251);
  });
  it('reads server answers and survives rubbish', () => {
    const s = parseStatus({ games: [{ slug: 'shadow', active: true, coins_max: 50, xp_max: 40, coins: 30, best_ms: null }, { slug: 'future' }], wheel: [{ kind: 'piece', amount: 0, weight: 2 }, { kind: 'car' }], rounds: 3, rounds_needed: 5, spun: true });
    assert.equal(s.games.shadow?.coins, 30);
    assert.equal(s.games.memory, null);
    assert.equal(s.wheel.length, 1);
    assert.equal(parseStatus(null).roundsNeeded, 5);
    assert.equal(parsePrize({ kind: 'money' }), null);
    assert.equal(mapArcadeError('already used today'), 'used');
    assert.equal(mapArcadeError('too fast'), 'refused');
  });
});
