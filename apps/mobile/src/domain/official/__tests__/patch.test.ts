import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { countChanges, orderChanges, patchLabelAr, patchNameAr, readPatch } from '../patch';
import type { PatchChange } from '../stats';

describe('patch notes', () => {
  it('splits a hero into parts with the old and the new number', () => {
    const { reason, parts } = readPatch(['Improved her laning.', '[Passive] (↑)', 'New Effect: Skills break the Wound.', 'Removed Effect: No Resilience.', '[Ultimate] (↓)', 'Stun Duration: 1s >> 0.5s', 'Cooldown: 40-30s >> 36-24s']);
    assert.equal(reason, 'Improved her laning.');
    assert.deepEqual(parts.map((p) => [p.name, p.direction, p.lines.length]), [['Passive', 'buff', 2], ['Ultimate', 'nerf', 2]]);
    assert.deepEqual(parts[1]!.lines[0], { kind: 'value', label: 'Stun Duration', from: '1s', to: '0.5s' });
    assert.deepEqual(parts[0]!.lines.map((l) => l.kind), ['new', 'removed']);
  });

  it('keeps a change without a heading or a label', () => {
    const { parts } = readPatch(['Role: Fighter >> Tank', '[Skill 1] (~)', 'Increases all damage >> Increases skill damage only']);
    assert.deepEqual([parts[0]!.name, parts[0]!.lines[0]], [null, { kind: 'value', label: 'Role', from: 'Fighter', to: 'Tank' }]);
    assert.deepEqual(parts[1]!.lines[0], { kind: 'value', label: '', from: 'Increases all damage', to: 'Increases skill damage only' });
    assert.deepEqual(readPatch([]), { reason: null, parts: [] });
  });

  it('names parts in Arabic and leaves unknown names alone', () => {
    assert.equal(patchLabelAr('Base Damage'), 'الضرر الأساسي');
    assert.equal(patchLabelAr('Lava Damage'), 'Lava Damage');
    assert.equal(patchNameAr('Skills 1 and 2'), 'المهارتين 1 و2');
  });

  it("shows the player's heroes first and counts every kind", () => {
    const list = ([['Zilong', 'buff'], ['Barats', 'nerf'], ['Sun', 'adjust'], ['Argus', 'buff']] as const).map(([name, direction]): PatchChange => ({ name, slug: name.toLowerCase(), direction, lines: [] }));
    assert.deepEqual(orderChanges(list, 'all', ['sun']).map((c) => c.name), ['Sun', 'Argus', 'Zilong', 'Barats']);
    assert.deepEqual(orderChanges(list, 'buff').map((c) => c.name), ['Argus', 'Zilong']);
    assert.deepEqual(countChanges(list), { all: 4, buff: 2, nerf: 1, adjust: 1 });
  });
});
