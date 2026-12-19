import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { descriptionJson, formInt, validateAchievementInput, type AchievementInput } from './achievements';

const base: AchievementInput = {
  slug: 'Draft-Master',
  titleAr: 'ملك الدرافت',
  titleEn: 'Draft Master',
  category: 'draft',
  coinsReward: 200,
  xpReward: 300,
  sortOrder: 50,
};

describe('admin achievements domain', () => {
  it('accepts a valid achievement and normalizes the slug', () => {
    const r = validateAchievementInput(base);
    assert.equal(r.ok, true);
    if (r.ok) {
      assert.equal(r.data.slug, 'draft-master');
      assert.equal(r.data.iconUrl, null);
      assert.equal(r.data.descriptionAr, null);
    }
  });

  it('rejects bad fields with stable codes', () => {
    const bad = (patch: Partial<AchievementInput>) => {
      const r = validateAchievementInput({ ...base, ...patch });
      return r.ok ? null : r.error;
    };
    assert.equal(bad({ slug: 'no spaces' }), 'bad_slug');
    assert.equal(bad({ slug: 'ab' }), 'bad_slug');
    assert.equal(bad({ titleEn: ' ' }), 'bad_title');
    assert.equal(bad({ category: 'shop' }), 'bad_category');
    assert.equal(bad({ iconUrl: 'http://x.com/a.png' }), 'bad_icon_url');
    assert.equal(bad({ coinsReward: -1 }), 'bad_coins');
    assert.equal(bad({ coinsReward: 10001 }), 'bad_coins');
    assert.equal(bad({ xpReward: 1.5 }), 'bad_xp');
    assert.equal(bad({ sortOrder: Number.NaN }), 'bad_sort_order');
  });

  it('allows a reward-free badge and an https icon', () => {
    const r = validateAchievementInput({ ...base, coinsReward: 0, xpReward: 0, iconUrl: 'https://cdn.example.com/a.png' });
    assert.equal(r.ok, true);
  });

  it('builds the description JSON', () => {
    assert.equal(descriptionJson({ descriptionAr: null, descriptionEn: null }), null);
    assert.deepEqual(descriptionJson({ descriptionAr: 'عربي', descriptionEn: null }), { ar: 'عربي', en: 'عربي' });
  });

  it('parses form numbers', () => {
    assert.equal(formInt('', 7), 7);
    assert.equal(formInt('42', 0), 42);
    assert.ok(Number.isNaN(formInt('abc', 0)));
  });
});
