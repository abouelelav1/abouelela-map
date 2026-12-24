import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { CosmeticsError, toCosmeticsError } from '../errors';

describe('toCosmeticsError', () => {
  it('maps server economy messages to stable codes', () => {
    assert.equal(toCosmeticsError('insufficient coins').code, 'insufficient_coins');
    assert.equal(toCosmeticsError('price changed').code, 'price_changed');
    assert.equal(toCosmeticsError('already owned').code, 'owned');
    assert.equal(toCosmeticsError('not owned').code, 'not_owned');
    assert.equal(toCosmeticsError('sign in required').code, 'sign_in_required');
    assert.equal(toCosmeticsError('this item cannot be bought').code, 'unavailable');
  });

  it('reports the fail-closed billing stub as unavailable, not as a network error', () => {
    assert.equal(toCosmeticsError('google_play_verification_not_implemented').code, 'unavailable');
    assert.equal(toCosmeticsError('Live Google Play receipt verification is disabled until it ships.').code, 'unavailable');
    assert.equal(toCosmeticsError('Function api returned 501').code, 'unavailable');
  });

  it('keeps real connectivity problems on the network code', () => {
    assert.equal(toCosmeticsError('fetch failed').code, 'network');
    assert.equal(toCosmeticsError('something odd').code, 'network');
  });

  it('is an Error carrying the original message', () => {
    const error = toCosmeticsError('insufficient coins');
    assert.ok(error instanceof CosmeticsError);
    assert.ok(error instanceof Error);
    assert.match(error.message, /insufficient coins/);
  });
});
