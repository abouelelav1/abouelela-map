import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

import { NAV_GROUPS, sectionOf } from './nav';

describe('dashboard sections', () => {
  it('every page is in the sidebar, and every link has a page', () => {
    const pages = readdirSync(fileURLToPath(new URL('../app/(dashboard)/', import.meta.url)), { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name);
    const linked = NAV_GROUPS.flatMap((g) => [...g.items]) as string[];
    assert.deepEqual([...linked].sort(), pages.sort());
  });
  it('finds the section of an address', () => {
    assert.equal(sectionOf('/').key, 'overview');
    assert.equal(sectionOf('/heroes/miya/skills').key, 'heroes');
    assert.equal(sectionOf('/shop').group?.key, 'content');
  });
});
