import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { TERMS } from '../glossary';
import { createRun, DAMAGE, DURATION, replay, type Tap } from '../lasthit';
import { LESSONS } from '../lessons';
import { gradeQuiz, isPassed, lessonAfter, mergeScores, nextLesson, parseScores } from '../progress';
import { ROLES } from '../roles';

/** Taps every creep the moment it can be last-hit. */
function perfectTaps(seed: number): Tap[] {
  const run = createRun(seed);
  const taps: Tap[] = [];
  let free = 0;
  for (let t = 0; t < DURATION; t += 10) {
    run.advance(t);
    if (t < free) continue;
    for (let slot = 0; slot < 4; slot++) {
      const c = run.creepIn(slot, t);
      if (c && run.hpAt(c, t) <= DAMAGE) {
        run.tap(slot, t);
        taps.push([slot, t]);
        free = t + 300;
        break;
      }
    }
  }
  return taps;
}

describe('academy content', () => {
  it('has valid lessons, quizzes and unique slugs', () => {
    assert.equal(new Set(LESSONS.map((l) => l.slug)).size, LESSONS.length);
    for (const l of LESSONS) {
      assert.match(l.slug, /^[a-z][a-z0-9-]{1,40}$/);
      // Pro text must never ship inside the app.
      assert.equal(l.quiz.length, l.pro ? 0 : 3, l.slug);
      assert.equal(l.blocks.length === 0, l.pro, l.slug);
      for (const q of l.quiz) {
        assert.ok(q.options[q.answer], q.q);
        assert.equal(new Set(q.options).size, q.options.length);
      }
    }
    assert.ok(ROLES.every((r) => !('plan' in r)));
    assert.equal(ROLES.length, 5);
    assert.equal(new Set(TERMS.map((t) => t.en)).size, TERMS.length);
  });

  it('does not mention items or talents that are not in the game', () => {
    assert.doesNotMatch(JSON.stringify(LESSONS), /Courage Bulwark|Brave Heart|Motivation|Recovery/);
  });
});

describe('academy progress', () => {
  it('grades, keeps the best score and finds the next open lesson', () => {
    const [first, second] = LESSONS;
    assert.ok(first && second);
    assert.deepEqual(gradeQuiz(first.quiz, first.quiz.map((q) => q.answer)), { score: 3, passed: true });
    assert.deepEqual(gradeQuiz(first.quiz, [null, null, null]), { score: 0, passed: false });
    assert.deepEqual(mergeScores({ a: 3, b: 1 }, { a: 1, b: 2 }), { a: 3, b: 2 });
    assert.deepEqual(parseScores({ [first.slug]: 3, nope: 3, [second.slug]: 9 }), { [first.slug]: 3 });
    assert.ok(isPassed({ [first.slug]: 2 }, first.slug));
    assert.equal(nextLesson({ [first.slug]: 3 }, false)?.slug, second.slug);
    const free = Object.fromEntries(LESSONS.filter((l) => !l.pro).map((l) => [l.slug, 3]));
    assert.equal(nextLesson(free, false), null);
    assert.equal(nextLesson(free, true)?.pro, true);
    const lastFree = LESSONS.filter((l) => !l.pro).at(-1);
    assert.equal(lessonAfter(lastFree?.slug ?? '', false), null);
    assert.ok(lessonAfter(lastFree?.slug ?? '', true));
  });
});

describe('last-hit trainer', () => {
  it('is deterministic and rewards timing', () => {
    const taps = perfectTaps(12345);
    const score = replay(12345, taps);
    assert.deepEqual(replay(12345, taps), score);
    assert.ok(score.lastHits > score.total * 0.7);
    assert.equal(replay(12345, []).gold, 0);
  });
});
