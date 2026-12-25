import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { pageInfo, pageNumbers, paginate, parsePage, withPage } from './paging';

describe('list pages', () => {
  it('reads the page from the address and never trusts it', () => {
    for (const bad of [undefined, '', '0', '-2', '1.5', 'x', '999999999']) assert.equal(parsePage(bad), 1);
    assert.equal(parsePage(['3', '9']), 3);
  });
  it('counts what is shown', () => {
    assert.deepEqual(pageInfo(107, 1, 12), { page: 1, pages: 9, total: 107, from: 1, to: 12 });
    assert.deepEqual(pageInfo(107, 9, 12), { page: 9, pages: 9, total: 107, from: 97, to: 107 });
    assert.deepEqual(pageInfo(0, 5, 12), { page: 1, pages: 1, total: 0, from: 0, to: 0 });
    assert.deepEqual(paginate([1, 2, 3, 4, 5], 99, 2).rows, [5]);
  });
  it('shortens long lists of numbers', () => {
    assert.deepEqual(pageNumbers(1, 14), [1, 2, 3, 4, null, 14]);
    assert.deepEqual(pageNumbers(7, 14), [1, null, 6, 7, 8, null, 14]);
    assert.deepEqual(pageNumbers(14, 14), [1, null, 11, 12, 13, 14]);
    assert.deepEqual(pageNumbers(2, 3), [1, 2, 3]);
    assert.deepEqual(pageNumbers(4, 6), [1, 2, 3, 4, 5, 6]);
  });
  it('keeps the filters in the address', () => {
    assert.equal(withPage('/reports', { status: 'open', q: null }, 2), '/reports?status=open&page=2');
    assert.equal(withPage('/reports', {}, 1), '/reports');
  });
});
