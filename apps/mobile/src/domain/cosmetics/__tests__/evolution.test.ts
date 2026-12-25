import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

import { COSMETIC_RARITIES, cosmeticItemSchema } from '@abouelela/shared';

import { RARITY_ORDER } from '../catalog';
import { EVOLUTION_STAGES, MAX_STAGE_PARTICLES, PART_SLOTS, SHEETS, STAGE_COUNT, evolutionPlace, evolutionStage, shimmerMs, stageLoadout, withStageLook } from '../evolution';

describe('evolution stages', () => {
  it('ten stages in order cover the six rarities and never step back', () => {
    assert.deepEqual(EVOLUTION_STAGES.map((s) => s.stage), Array.from({ length: STAGE_COUNT }, (_, i) => i + 1));
    assert.deepEqual([...new Set(EVOLUTION_STAGES.map((s) => s.rarity))], [...COSMETIC_RARITIES]);
    for (let i = 1; i < STAGE_COUNT; i += 1) assert.ok(RARITY_ORDER[EVOLUTION_STAGES[i]!.rarity] >= RARITY_ORDER[EVOLUTION_STAGES[i - 1]!.rarity]);
  });

  it('follows the pack: circle from stage 4, wings from stage 5, a still first stage', () => {
    for (const s of EVOLUTION_STAGES) {
      assert.equal(s.magicCircle, s.stage >= 4, `circle ${s.stage}`);
      assert.equal(s.hasWings, s.stage >= 5, `wings ${s.stage}`);
      assert.equal(s.living, s.stage > 1);
      assert.ok(s.particles.count <= MAX_STAGE_PARTICLES);
    }
    assert.equal(EVOLUTION_STAGES[0]!.particles.count, 0);
  });

  it('every stage makes valid items, with wings only where it has them', () => {
    for (const s of EVOLUTION_STAGES) {
      const worn = stageLoadout(s);
      for (const item of Object.values(worn)) assert.ok(cosmeticItemSchema.safeParse(item).success, item.slug);
      assert.equal(Boolean(worn.wings), s.hasWings);
    }
  });

  it('changes the cover, frame and name only, and nothing without a stage', () => {
    const own = stageLoadout(EVOLUTION_STAGES[0]!);
    assert.equal(withStageLook(own, null), own);
    const look = withStageLook(own, evolutionStage(10));
    assert.equal(look.weapon, own.weapon);
    for (const type of ['banner', 'avatar_border', 'name_style'] as const) assert.equal(look[type]?.rarity, 'sssr');
  });

  it('finds every picture inside its sheet, each at its own place', () => {
    const seen = new Set<string>();
    for (const s of EVOLUTION_STAGES) {
      for (const picture of ['character', 'card', ...PART_SLOTS] as const) {
        const place = evolutionPlace(s.stage, picture);
        if (!place) {
          assert.ok(picture === 'wings' && !s.hasWings);
          continue;
        }
        const { columns, rows } = SHEETS[place.sheet];
        assert.ok(place.column < columns && place.row < rows);
        const key = `${place.sheet}/${place.column}/${place.row}`;
        assert.ok(!seen.has(key), key);
        seen.add(key);
      }
    }
    for (const sheet of Object.keys(SHEETS)) assert.ok(existsSync(fileURLToPath(new URL(`../../../../assets/profile_evolution/${sheet}.webp`, import.meta.url))));
    assert.equal(evolutionPlace(11, 'card'), null);
    assert.equal(evolutionStage(null), null);
  });

  it('light sweeps faster as the upgrade grows', () => {
    for (let n = 2; n <= 10; n += 1) assert.ok(shimmerMs(n) <= shimmerMs(n - 1));
    assert.ok(shimmerMs(10) < shimmerMs(1));
  });
});
