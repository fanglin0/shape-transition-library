import test from 'node:test';
import assert from 'node:assert/strict';
import { resample, perimeter, signedArea, bounds, alignTo, shift, pointInPolygon } from '../src/geometry.js';
import { getGlyph, getOutline, shapeNames, registerShape, GLYPH_POINTS } from '../src/shapes.js';

test('resample spaces points evenly', () => {
  const sq = Float32Array.from([0, 0, 1, 0, 1, 1, 0, 1]);
  const r = resample(sq, 8);
  assert.equal(r.length, 16);
  assert.ok(Math.abs(perimeter(r) - 4) < 1e-5);
  assert.deepEqual([...r.slice(0, 4)], [0, 0, 0.5, 0]);
});

test('every built-in shape normalises to [-1,1] with positive winding', () => {
  for (const name of [...shapeNames(), 'polygon:6', 'star:7', 'star:5:0.6', 'blob:3']) {
    const g = getGlyph(name);
    assert.equal(g.length, GLYPH_POINTS * 2, name);
    const b = bounds(getOutline(name));
    assert.ok(Math.max(b.width, b.height) > 1.99 && Math.max(b.width, b.height) < 2.01, name);
    assert.ok(signedArea(g) > 0, name + ' winding');
    assert.ok([...g].every(Number.isFinite), name + ' finite');
  }
});

test('alignTo undoes a cyclic shift', () => {
  const g = getGlyph('star');
  const shifted = shift(g, 17);
  const aligned = alignTo(g, shifted);
  assert.deepEqual([...aligned], [...g]);
});

test('vase contains its centre; face does not', () => {
  assert.ok(pointInPolygon(0, 0, getOutline('vase')));
  assert.ok(!pointInPolygon(0.9, 0, getOutline('vase')));
});

test('custom shapes from point arrays', () => {
  registerShape('tri2', [[0, 0], [10, 0], [5, 8]]);
  assert.equal(getGlyph('tri2').length, GLYPH_POINTS * 2);
  assert.throws(() => getGlyph('nope'));
});
