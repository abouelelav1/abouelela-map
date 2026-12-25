import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it } from 'node:test';

import seed from '@abouelela/shared/seed/mlbb-seed.json';

const ROOT = join(import.meta.dirname, '../../..');
const registry = readFileSync(join(ROOT, 'src/assets/assetRegistry.ts'), 'utf8');
const has = (key: string) => {
  const file = registry.match(new RegExp(`'${key}': require\\('\\.\\./\\.\\./(.+?)'\\)`))?.[1];
  return Boolean(file && existsSync(join(ROOT, file)));
};

/** New hero without artwork yet: the screens show the role icon. Remove when her pictures are added. */
const WAITING = ['heroes/dori', 'skills/dori-passive', 'skills/dori-s1', 'skills/dori-s2', 'skills/dori-ultimate'];

describe('icon coverage', () => {
  it('every hero, skill, item, emblem, talent and spell has its own picture', () => {
    const keys = [
      ...seed.heroes.map((h) => `heroes/${h.id}`),
      ...seed.heroSkills.map((s) => `skills/${s.heroId}-${s.slot}`),
      ...seed.items.map((i) => `items/${i.id}`),
      ...seed.battleSpells.map((s) => `spells/${s.id}`),
      ...seed.emblems.map((e) => `emblems/${e.id}`),
      ...seed.emblems.flatMap((e) => e.talents.map((t) => `talents/${t.id}`)),
    ];
    assert.deepEqual([...new Set(keys)].filter((k) => !has(k)), WAITING);
  });
});
