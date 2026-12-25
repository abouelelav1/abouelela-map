import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import catalogue from '../../../../../../packages/shared/seed/cosmetics.json';
import { fitFrame, hasOpening } from '../frameFit';

const borders = catalogue.items.filter((i) => i.type === 'avatar_border') as unknown as { slug: string; previewConfig?: { art?: string }; preview_config_json?: { art?: string } }[];
const artOf = (b: (typeof borders)[number]) => (b.previewConfig ?? b.preview_config_json)?.art ?? b.slug;

describe('photo inside a border', () => {
  it('knows the opening of every border in the shop', () => {
    assert.ok(borders.length >= 21);
    for (const b of borders) assert.ok(hasOpening(artOf(b)), `${b.slug}: measure its opening and add it to frameFit.ts`);
  });

  it('puts every opening in the middle, with one photo size', () => {
    for (const b of borders) {
      const fit = fitFrame(artOf(b), 100);
      assert.equal(fit.photo, fitFrame('border-frost', 100).photo);
      // The border may reach past its box, but only a little.
      assert.ok(fit.art >= 80 && fit.art <= 122, `${b.slug}: ${fit.art}`);
    }
    const pharaoh = fitFrame('border-pharaoh', 100);
    assert.ok(Math.abs(pharaoh.left + ((0.242 + 0.757) / 2) * pharaoh.art - 50) < 1e-9);
    assert.ok(Math.abs(pharaoh.top + ((0.29 + 0.807) / 2) * pharaoh.art - 50) < 1e-9);
  });

  it('still places a picture it does not know', () => {
    const fit = fitFrame('uploaded', 100);
    assert.ok(Math.abs(fit.left + fit.art / 2 - 50) < 1e-9);
  });
});
