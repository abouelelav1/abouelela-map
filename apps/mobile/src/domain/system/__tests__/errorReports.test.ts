import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { reportableError } from '../errorReports';

class LfgActionFailure extends Error {
  constructor(readonly code: string) {
    super(code);
    this.name = 'LfgActionFailure';
  }
}

describe('error reports', () => {
  it('ignores everyday situations', () => {
    for (const e of [null, undefined, new Error('Network request failed'), { message: 'JWT expired', code: 'PGRST301' }, { message: 'posting muted' }, new LfgActionFailure('captain_only')]) {
      assert.equal(reportableError(e), null);
    }
  });
  it('reports what nobody expected', () => {
    assert.ok(reportableError(new LfgActionFailure('unknown')));
    const boom = new TypeError('x is not a function');
    assert.equal(reportableError(boom), boom);
  });
  it('keeps database codes but not row values', () => {
    const e = reportableError({ code: '42703', message: 'column a does not exist', details: 'Key (email)=(a@b.c)' });
    assert.equal(e?.message, '[42703] column a does not exist');
  });
});
