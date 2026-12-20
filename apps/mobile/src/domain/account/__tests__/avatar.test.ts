import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { avatarContentType, avatarPublicUrl, buildAvatarPath, initialsOf, isOwnAvatarPath } from '../avatar';

const U = '00000000-0000-4000-9029-000000000001';

describe('avatar', () => {
  it('builds a path inside the player folder', () => {
    const p = buildAvatarPath(U, 'image/png', 1734000000000);
    assert.match(p, new RegExp(`^${U}/avatar-[a-z0-9]+\\.png$`));
    assert.equal(isOwnAvatarPath(U, p), true);
    assert.equal(isOwnAvatarPath(U, `other/avatar-1.png`), false);
    assert.equal(isOwnAvatarPath(U, 'https://x.y/a.png'), false);
  });
  it('maps content types', () => {
    assert.equal(avatarContentType('image/jpg'), 'image/jpeg');
    assert.equal(avatarContentType(undefined), 'image/jpeg');
    assert.equal(avatarContentType('image/webp'), 'image/webp');
  });
  it('makes public URLs', () => {
    assert.equal(avatarPublicUrl('https://p.supabase.co/', `${U}/avatar-a.jpg`), `https://p.supabase.co/storage/v1/object/public/avatars/${U}/avatar-a.jpg`);
    assert.equal(avatarPublicUrl(null, 'x'), null);
  });
  it('initials', () => {
    assert.equal(initialsOf('Marooo'), 'MA');
    assert.equal(initialsOf('Abou Elela'), 'AE');
  });
});
