import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';

import { boardAfter, pointOf, type Scenario } from '@abouelela/shared';

import { layoutLabels, overlap } from '../labels';

const { scenarios } = JSON.parse(readFileSync(new URL('../../../../../../packages/shared/seed/coach-scenarios.json', import.meta.url), 'utf8')) as { scenarios: Scenario[] };

describe('names on the tactical map', () => {
  for (const width of [320, 352, 400]) {
    it(`covers no hero, no sign and no other name at ${width} px`, () => {
      const board = { w: width, h: (width * 2) / 3 };
      const px = ([x, y]: readonly [number, number]) => ({ x: (x / 100) * board.w, y: (y / 100) * board.h });
      const heroSize = Math.max(26, Math.round(width * 0.074));
      for (const s of scenarios) {
        const heroes = Object.values(boardAfter(s, null, 0)).map((u) => px(u.at));
        const spots = s.options.map((o) => px(pointOf(o.at)));
        const out = layoutLabels({ board, heroes, heroSize, spots, sign: s.objective && s.hotspot ? px(pointOf(s.hotspot)) : null });
        const plates = [...out.spots, ...(out.sign ? [out.sign] : [])];
        plates.forEach((p, i) => {
          for (const h of heroes) assert.equal(overlap(p, { ...h, w: heroSize, h: heroSize }), 0, `${s.id}: plate ${i} covers a hero`);
          for (const q of plates.slice(i + 1)) assert.equal(overlap(p, q), 0, `${s.id}: two plates overlap`);
          assert.ok(p.x - p.w / 2 >= 0 && p.x + p.w / 2 <= board.w && p.y - p.h / 2 >= 0 && p.y + p.h / 2 <= board.h, `${s.id}: off the map`);
        });
        out.spots.forEach((p, i) => assert.ok(Math.hypot(p.x - spots[i]!.x, p.y - spots[i]!.y) < 90, `${s.id}: ${i} is too far from its place`));
      }
    });
  }
});
