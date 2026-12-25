import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { appRoute, nativeLink } from '../appRoute';

describe('app links', () => {
  it('opens a real screen for every address the server sends', () => {
    // A gift from the admin panel points to /account, which was the "Unmatched Route" page.
    assert.equal(appRoute('/account'), '/profile');
    for (const same of ['/achievements', '/cosmetics', '/tournaments', '/tournaments/12-ab', '/account/verify', '/support', '/community']) assert.equal(appRoute(same), same);
  });

  it('reads deep links and group names', () => {
    for (const empty of ['', ' ', '/', 'mobapro:', 'mobapro://', 'mobapro:///', null, undefined]) assert.equal(nativeLink(empty), '/', String(empty));
    assert.equal(nativeLink('mobapro:///account'), '/profile');
    assert.equal(nativeLink('https://example.com/x'), 'https://example.com/x');
    assert.equal(appRoute('mobapro:///'), '/');
    assert.equal(appRoute('mobapro://hero/miya'), '/hero/miya');
    assert.equal(appRoute('/(tabs)/profile/'), '/profile');
    assert.equal(appRoute(''), '/');
    assert.equal(appRoute('/auth/reset?code=a/b'), '/auth/reset?code=a/b');
  });
});
