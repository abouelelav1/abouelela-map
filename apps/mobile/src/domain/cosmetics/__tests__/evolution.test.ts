import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

import { COSMETIC_RARITIES, EVOLUTION_TIERS, cosmeticItemSchema } from '@abouelela/shared';

import { RARITY_ORDER } from '../catalog';
import {
  EVOLUTION_STAGES,
  LAYER_CANVAS,
  LAYER_SHEETS,
  MAX_STAGE_PARTICLES,
  PART_SLOTS,
  STAGE_COUNT,
  evolutionStage,
  figureLayers,
  fullStage,
  layerCell,
  mixLevel,
  mixLoadout,
  partWindow,
  shimmerMs,
  stageLoadout,
  withLevel,
  withPart,
  withStageLook,
} from '../evolution';

describe('evolution stages', () => {
  it('ten stages in order cover the six rarities and never step back', () => {
    assert.deepEqual(EVOLUTION_STAGES.map((s) => s.stage), Array.from({ length: STAGE_COUNT }, (_, i) => i + 1));
    assert.deepEqual(EVOLUTION_STAGES.map((s) => s.tier), [...EVOLUTION_TIERS]);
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

  it('fills in the cover, frame and name only, and never hides what the player wears', () => {
    const { weapon, avatar_border } = stageLoadout(EVOLUTION_STAGES[0]!);
    const own = { weapon };
    assert.equal(withStageLook(own, null), own);
    const look = withStageLook(own, evolutionStage(10));
    assert.equal(look.weapon, own.weapon);
    for (const type of ['banner', 'avatar_border', 'name_style'] as const) assert.equal(look[type]?.rarity, 'sssr');
    assert.equal(withStageLook({ avatar_border }, evolutionStage(10)).avatar_border, avatar_border);
  });

  it('every stage has its transparent layers, inside the sheet and the canvas', () => {
    for (const s of EVOLUTION_STAGES) {
      for (const slot of PART_SLOTS) {
        const cell = layerCell(s.stage, slot);
        assert.equal(Boolean(cell), slot !== 'wings' || s.hasWings, `${s.stage}/${slot}`);
        assert.equal(Boolean(partWindow(s.stage, slot)), Boolean(cell));
        if (!cell) continue;
        const sheet = LAYER_SHEETS[cell.sheet]!;
        assert.ok(cell.x + cell.width <= sheet.width && cell.y + cell.height <= sheet.height);
        assert.ok(cell.left + cell.width <= LAYER_CANVAS.width && cell.top + cell.height <= LAYER_CANVAS.height);
      }
    }
    const dir = new URL('../../../../assets/profile_evolution/', import.meta.url);
    for (const file of ['cards', ...LAYER_SHEETS.map((_, i) => `layers-${i}`)]) assert.ok(existsSync(fileURLToPath(new URL(`${file}.webp`, dir))), file);
    assert.equal(evolutionStage(null), null);
    assert.equal(evolutionStage(11), null);
  });

  it('draws the layers back to front, and the bare body only where it shows', () => {
    const names = (parts: Parameters<typeof figureLayers>[0]) => figureLayers(parts).map((l) => l.name);
    assert.deepEqual(names(fullStage(5).parts), ['wings', 'weapon_back', 'armor', 'helmet', 'weapon']);
    assert.deepEqual(names(fullStage(1).parts), ['armor', 'helmet', 'weapon']);
    assert.deepEqual(names({ helmet: null, armor: null, weapon: 3, wings: 9 }), ['wings', 'base', 'weapon']);
  });

  it('free mix: a stage 3 weapon, stage 9 wings and stage 6 armor on one body', () => {
    const mix = withPart(withPart(withPart(fullStage(10), 'weapon', 3), 'wings', 9), 'armor', 6);
    assert.deepEqual(figureLayers(mix.parts).map((l) => l.key), ['9/wings', '6/armor', '10/helmet', '3/weapon']);
    const worn = mixLoadout(mix);
    assert.equal(worn.weapon?.rarity, 'rare');
    assert.equal(worn.wings?.rarity, 'mythic');
    assert.equal(worn.banner?.rarity, 'sssr');
    assert.equal(withPart(mix, 'wings', 2).parts.wings, null);
    assert.equal(mixLoadout(withPart(mix, 'wings', null)).wings, undefined);
  });

  it('each piece has its own upgrade level; the character is as strong as his weakest piece', () => {
    let mix = withLevel(fullStage(7), 'all', 10);
    assert.equal(mixLevel(mix), 10);
    mix = withLevel(mix, 'weapon', 4);
    assert.deepEqual([mixLevel(mix), mixLevel(mix, 'weapon'), mixLevel(mix, 'wings')], [4, 4, 10]);
    assert.equal(mixLevel(withPart(mix, 'weapon', null)), 10);
    assert.equal(mixLevel(withPart(mix, 'wings', null), 'wings'), 0);
    assert.deepEqual(fullStage(8, mix).levels, mix.levels);
  });

  it('light sweeps faster as the upgrade grows', () => {
    for (let n = 2; n <= 10; n += 1) assert.ok(shimmerMs(n) <= shimmerMs(n - 1));
    assert.ok(shimmerMs(10) < shimmerMs(1));
  });
});
