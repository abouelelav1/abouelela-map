import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { enqueue, eventProps, makeInstallId, nextBatch, normalizeScreen, type QueuedEvent } from '../rules';

const ev = (name: string): QueuedEvent => ({ name, at: '2026-12-19T10:00:00Z', props: {} });

describe('analytics rules', () => {
  it('masks ids in screen paths', () => {
    assert.equal(normalizeScreen('/player/10001'), '/player/:id');
    assert.equal(normalizeScreen('/tournaments/3f2a9c1e-5b7d-4e8a-9c21-7d4e5f6a8b90?tab=bracket'), '/tournaments/:id');
    assert.equal(normalizeScreen('/hero/Tigreal'), '/hero/tigreal');
    assert.equal(normalizeScreen('/'), '/');
    assert.equal(normalizeScreen(null), null);
  });

  it('keeps only flat props and drops ids', () => {
    assert.deepEqual(eventProps({ name: 'x', offerId: 'o1', heroId: 'h', own: true, side: 'allies', n: 3, nested: { a: 1 } }), {
      own: true,
      side: 'allies',
      n: 3,
    });
  });

  it('bounds the offline queue and batches oldest first', () => {
    let q: QueuedEvent[] = [];
    for (let i = 0; i < 7; i++) q = enqueue(q, ev(`e${i}`), 5);
    assert.equal(q.length, 5);
    assert.equal(q[0]?.name, 'e2');
    assert.deepEqual(nextBatch(q, 2).map((e) => e.name), ['e2', 'e3']);
  });

  it('makes v4 install ids', () => {
    const id = makeInstallId();
    assert.match(id, /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  });
});
