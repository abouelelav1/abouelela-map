import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import catalogue from '../../../../../../packages/shared/seed/cosmetics.json';
import { fitFrame, fitOrnate, hasOpening, isOrnate } from '../frameFit';

const borders = catalogue.items.filter((i) => i.type === 'avatar_border') as unknown as { slug: string; previewConfig?: { art?: string }; preview_config_json?: { art?: string } }[];
const artOf = (b: (typeof borders)[number]) => (b.previewConfig ?? b.preview_config_json)?.art ?? b.slug;

describe('photo inside a border', () => {
  it('knows the opening of every border in the shop', () => {
    assert.ok(borders.length >= 21);
    for (const b of borders) assert.ok(hasOpening(artOf(b)), `${b.slug}: measure its opening and add it to frameFit.ts`);
  });

  it('puts every opening in the middle, with one photo size', () => {
    for (const b of borders.filter((x) => !isOrnate(artOf(x)))) {
      const fit = fitFrame(artOf(b), 100);
      assert.equal(fit.photo, fitFrame('border-frost', 100).photo);
      // The border may reach past its box, but only a little.
      assert.ok(fit.art >= 80 && fit.art <= 122, `${b.slug}: ${fit.art}`);
    }
    const pharaoh = fitFrame('border-pharaoh', 100);
    assert.ok(Math.abs(pharaoh.left + ((0.242 + 0.757) / 2) * pharaoh.art - 50) < 1e-9);
    assert.ok(Math.abs(pharaoh.top + ((0.29 + 0.807) / 2) * pharaoh.art - 50) < 1e-9);
  });

  it('centres the photo in the tall moving frames at every size', () => {
    for (const [art, photo, top] of [['border_queen_of_ice', 0.56, 0.2], ['border_admin', 0.43, 0.265]] as const) {
      for (const outer of [52, 114, 220]) {
        const fit = fitOrnate(art, outer);
        assert.ok(Math.abs(fit.photo / fit.art - photo) < 1e-9);
        assert.ok(Math.abs(fit.top / fit.art - top) < 1e-9, 'top of the photo inside the picture');
        assert.ok(Math.abs(fit.left / fit.art - (1 - photo) / 2) < 1e-9, 'middle across');
      }
    }
  });

  it('still places a picture it does not know', () => {
    const fit = fitFrame('uploaded', 100);
    assert.ok(Math.abs(fit.left + fit.art / 2 - 50) < 1e-9);
  });
});
