import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

/** Expo refuses an over-the-air update with more than 1000 files. Fonts and library icons take about 60. */
const LIMIT = 930;

describe('over-the-air update size', () => {
  it('leaves room under the 1000-file limit', () => {
    const dir = fileURLToPath(new URL('../../../assets/', import.meta.url));
    const pictures = readdirSync(dir, { recursive: true, encoding: 'utf8' }).filter((f) => /\.(webp|png|jpe?g|gif)$/i.test(f));
    assert.ok(pictures.length <= LIMIT, `${pictures.length} pictures, limit ${LIMIT}: put small ones on a sheet, as scripts/make-hero-shadows.py does`);
  });
});
