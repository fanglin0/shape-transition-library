import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveFormation, formationNames } from '../src/formations.js';
import { createRng } from '../src/util.js';

const ctx = (count) => ({ count, width: 900, height: 600, rng: createRng(7), reducedMotion: false });

test('every formation returns exactly `count` finite targets inside the canvas', () => {
  const specs = [
    'scatter', 'ring', 'grid', 'fate', 'pair',
    { type: 'clusters', groups: 3 },
    { type: 'grid', pattern: 'columns' },
    { type: 'outline', shape: 'triangle', gaps: 3, gapSize: 0.15 },
    { type: 'fill', shape: 'heart' },
    { type: 'fill', shape: 'vase', invert: true }
  ];
  for (const spec of specs) {
    for (const count of [1, 2, 37, 160]) {
      const { fn, opts } = resolveFormation(spec);
      const f = fn(ctx(count), opts);
      if (f.animate) f.animate(3.3, f.targets);
      const name = JSON.stringify(spec) + ' x' + count;
      assert.equal(f.targets.length, count, name);
      for (const t of f.targets) {
        assert.ok(Number.isFinite(t.x) && Number.isFinite(t.y), name);
        assert.ok(t.x > -1 && t.x < 901 && t.y > -1 && t.y < 601, name + ' in bounds');
      }
      assert.ok(f.spacing > 0, name + ' spacing');
    }
  }
});

test('drift returns no targets', () => {
  assert.equal(resolveFormation('drift').fn(ctx(5), {}).targets, null);
  assert.ok(formationNames().includes('fill'));
});

test('grid column pattern alternates colours', () => {
  const { fn, opts } = resolveFormation({ type: 'grid', pattern: 'columns', colors: 2 });
  const t = fn(ctx(24), opts).targets;
  assert.notEqual(t[0].color, t[1].color);
});
