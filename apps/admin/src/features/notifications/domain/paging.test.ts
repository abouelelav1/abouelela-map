import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { collectPages } from './paging';

const source = (n: number) => Array.from({ length: n }, (_, i) => `p${i}`);

describe('collectPages', () => {
  it('returns every row past 1,000 with no gaps or repeats', async () => {
    const rows = source(2350);
    const res = await collectPages(async (from, to) => ({ ok: true as const, data: rows.slice(from, to + 1) }));
    assert.ok(res.ok);
    assert.deepEqual(res.data, rows);
  });

  it('ends cleanly when the total is an exact multiple of the page size', async () => {
    const rows = source(1000);
    const res = await collectPages(async (from, to) => ({ ok: true as const, data: rows.slice(from, to + 1) }));
    assert.ok(res.ok);
    assert.equal(res.data.length, 1000);
  });

  it('reports an error instead of a partial audience', async () => {
    const rows = source(900);
    const res = await collectPages<string>(async (from, to) => (from === 0 ? { ok: true, data: rows.slice(from, to + 1) } : { ok: false, error: 'unknown' }));
    assert.equal(res.ok, false);
  });
});
