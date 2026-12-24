import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { boardAt, MIN_GAP, PLAYS } from '../plays';
import { createRound, isOpen, monsterHp, parseRetriProgress, RETRI_LEVELS, retriDamage, roundAt, scoreRound, SKILL_CAST, stars, withResult, type Presses, type Round, type RoundResult } from '../retri';

const SEEDS = Array.from({ length: 300 }, (_, i) => i * 7919 + 13);
const hpAt = (r: Round, t: number, p: Presses) => roundAt(r, p, t);

/** A player who reacts `delay` ms after seeing the moment, with or without the skill. */
function play(r: Round, delay: number, useSkill: boolean): RoundResult {
  const p: Presses = { skillAt: null, retriAt: null };
  for (let t = 0; t < 60000; t += 10) {
    const s = hpAt(r, t, p);
    if (s.outcome) break;
    if (useSkill && r.skill > 0 && p.skillAt === null && s.hp <= r.retri + r.skill) p.skillAt = t + delay;
    if (s.hp <= r.retri) {
      p.retriAt = t + delay;
      break;
    }
  }
  return scoreRound(r, p);
}
const rate = (level: number, delay: number, skill: boolean) => SEEDS.filter((s) => play(createRound(RETRI_LEVELS[level - 1]!, s), delay, skill).outcome === 'won').length / SEEDS.length;

describe('retribution trainer', () => {
  it('uses the patch numbers', () => {
    assert.deepEqual([2, 8, 18].map(retriDamage), [1400, 2600, 4600]);
    assert.equal(retriDamage(7.9), 2400);
    assert.deepEqual([monsterHp('turtle', 2), monsterHp('lord', 8), monsterHp('lord', 18)], [9764, 31742, 54162]);
  });

  it('decides rounds: won, early, late and stolen', () => {
    const solo = createRound(RETRI_LEVELS[0]!, 5);
    const open = roundAt(solo, { skillAt: null, retriAt: null }, 1e9).openAt!;
    assert.equal(scoreRound(solo, { skillAt: null, retriAt: open }).outcome, 'won');
    assert.equal(scoreRound(solo, { skillAt: null, retriAt: open - 1 }).outcome, 'early');
    assert.equal(scoreRound(solo, { skillAt: null, retriAt: null }).outcome, 'late');
    const duel = createRound(RETRI_LEVELS[1]!, 5);
    assert.equal(scoreRound(duel, { skillAt: null, retriAt: null }).outcome, 'stolen');
    assert.deepEqual(createRound(RETRI_LEVELS[8]!, 99), createRound(RETRI_LEVELS[8]!, 99));
  });

  it('is fair: quick hands pass every level, slow hands and no skill fail the last ones', () => {
    for (const l of RETRI_LEVELS) assert.ok(rate(l.id, 200, true) > (l.id < 9 ? 0.8 : 0.65), `level ${l.id}: ${rate(l.id, 200, true)}`);
    assert.ok(rate(1, 500, true) > 0.8);
    assert.ok(rate(10, 450, true) < 0.4);
    assert.ok(rate(8, 200, false) < rate(8, 200, true) - 0.2, `${rate(8, 200, false)} ${rate(8, 200, true)}`);
  });

  it('rewards the combo and speed', () => {
    const r = createRound(RETRI_LEVELS[3]!, 21);
    const p: Presses = { skillAt: null, retriAt: null };
    let t = 0;
    while (roundAt(r, p, t).hp > r.retri + r.skill) t += 10;
    p.skillAt = t;
    p.retriAt = t + SKILL_CAST;
    const res = scoreRound(r, p);
    assert.ok(res.outcome === 'won' && res.combo && res.points === 250, JSON.stringify(res));
  });

  it('keeps the best result and opens the next level', () => {
    const win = (reaction: number): RoundResult => ({ outcome: 'won', reaction, combo: false, points: 150 });
    const lost: RoundResult = { outcome: 'stolen', reaction: null, combo: false, points: 0 };
    assert.deepEqual([[win(1), lost, lost], [win(1), win(1), lost], [win(1), win(1), win(400)], [win(1), win(1), win(350)]].map(stars), [0, 1, 2, 3]);
    const p = withResult({}, 1, [win(1), win(1), win(1)]);
    assert.deepEqual(withResult(p, 1, [win(1), win(1), lost]), p);
    assert.ok(isOpen(p, 2) && !isOpen(p, 3) && isOpen({}, 1));
    assert.deepEqual(parseRetriProgress(JSON.parse(JSON.stringify({ ...p, 2: { stars: 9, points: 1 }, 77: { stars: 1, points: 1 } }))), p);
    assert.deepEqual(parseRetriProgress([]), {});
  });
});

describe('map plays', () => {
  it('stay on the map, never move an unknown or dead unit, and end differently from the start', () => {
    assert.equal(new Set(PLAYS.map((p) => p.id)).size, PLAYS.length);
    for (const p of PLAYS) {
      assert.ok(p.steps.length >= 4);
      const dead = new Set<string>();
      for (const [i, s] of p.steps.entries()) {
        for (const [id, [x, y]] of Object.entries(s.move)) {
          assert.ok(x >= 20 && x <= 380 && y >= 20 && y <= 380, `${p.id} ${i} ${id}`);
          assert.ok(!dead.has(id), `${p.id}: ${id} moves after dying`);
        }
        const spots = Object.values(boardAt(p, i)).map((u) => u.at);
        spots.forEach((a, n) => spots.slice(n + 1).forEach((b) => assert.ok(Math.hypot(a[0] - b[0], a[1] - b[1]) > MIN_GAP - 3, `${p.id} ${i}: units overlap`)));
        for (const id of s.down ?? []) {
          assert.ok(boardAt(p, i)[id]?.down, `${p.id}: ${id}`);
          dead.add(id);
        }
      }
    }
  });
});
