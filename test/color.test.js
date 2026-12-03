import test from 'node:test';
import assert from 'node:assert/strict';
import { parseColor, toOklch, oklchToRgb, mixOklch, resolvePalette, palettes } from '../src/color.js';

test('parses hex and rgb()', () => {
  assert.deepEqual(parseColor('#fff'), [1, 1, 1, 1]);
  assert.deepEqual(parseColor('rgb(255, 0, 0)'), [1, 0, 0, 1]);
  assert.equal(parseColor('rgba(0,0,0,0.5)')[3], 0.5);
});

test('OKLCH round-trips sRGB', () => {
  for (const hex of ['#b5452f', '#3f5e7a', '#000000', '#ffffff', '#26ccff']) {
    const c = parseColor(hex);
    const back = oklchToRgb(toOklch(hex));
    for (let i = 0; i < 3; i++) assert.ok(Math.abs(back[i] - c[i]) < 1e-3, hex);
  }
});

test('mid-point of red and blue stays saturated', () => {
  const mid = mixOklch([0, 0, 0, 0], toOklch('#ff0000'), toOklch('#0000ff'), 0.5);
  assert.ok(mid[1] > 0.15, 'chroma ' + mid[1]);
});

test('light and dark palettes share length', () => {
  assert.equal(palettes.ink.length, palettes['ink-dark'].length);
  assert.equal(resolvePalette('ink').length, palettes.ink.length);
  assert.throws(() => resolvePalette('nope'));
});
