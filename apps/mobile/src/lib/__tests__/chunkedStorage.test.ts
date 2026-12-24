import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { CHUNK_SIZE, createChunkedStorage, type KeyValueStore } from '../chunkedStorage';

const store = (limit = Infinity) => {
  const map = new Map<string, string>();
  const kv: KeyValueStore & { map: Map<string, string>; broken: boolean } = {
    map,
    broken: false,
    async getItem(k) { if (kv.broken) throw new Error('keystore'); return map.get(k) ?? null; },
    async setItem(k, v) { if (kv.broken || v.length > limit) throw new Error('keystore'); map.set(k, v); },
    async removeItem(k) { if (kv.broken) throw new Error('keystore'); map.delete(k); },
  };
  return kv;
};
const session = (n: number) => Array.from({ length: n }, (_, i) => 'اب\ncdef'[i % 7]).join('');

describe('session storage', () => {
  it('keeps long sessions in small encrypted parts and cleans up shorter ones', async () => {
    const secure = store(CHUNK_SIZE);
    const s = createChunkedStorage(secure, store());
    await s.setItem('sb', session(6000));
    assert.equal(await s.getItem('sb'), session(6000));
    await s.setItem('sb', session(100));
    assert.equal(await s.getItem('sb'), session(100));
    assert.equal(secure.map.size, 2);
    await s.removeItem('sb');
    assert.equal(secure.map.size, 0);
    assert.equal(await s.getItem('sb'), null);
  });

  it('moves the session of an older version, so nobody is logged out', async () => {
    const [secure, plain] = [store(), store()];
    plain.map.set('sb', session(4000));
    const s = createChunkedStorage(secure, plain);
    assert.equal(await s.getItem('sb'), session(4000));
    assert.equal(plain.map.size, 0);
    assert.equal(await s.getItem('sb'), session(4000));
  });

  it('falls back when the phone keystore is broken, and a half-written session reads as signed out', async () => {
    const [secure, plain] = [store(), store()];
    const s = createChunkedStorage(secure, plain);
    secure.broken = true;
    await s.setItem('sb', 'x');
    assert.equal(await s.getItem('sb'), 'x');
    secure.broken = false;
    await s.setItem('sb', session(4000));
    secure.map.delete('sb.1');
    assert.equal(await s.getItem('sb'), null);
  });
});
