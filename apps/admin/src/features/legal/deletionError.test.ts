import assert from 'node:assert/strict';
import { it } from 'node:test';

import { deletionErrorCode } from './deletionError';

it('maps deletion errors', () => {
  assert.equal(deletionErrorCode({ hint: 'team_captain', message: 'x' }), 'team_captain');
  assert.equal(deletionErrorCode({ code: 'invalid_credentials' }), 'credentials');
  assert.equal(deletionErrorCode(new TypeError('Failed to fetch')), 'offline');
  assert.equal(deletionErrorCode({ hint: 'files_left' }), 'unknown');
  assert.equal(deletionErrorCode(null), 'unknown');
});
