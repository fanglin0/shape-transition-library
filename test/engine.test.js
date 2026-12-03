import test from 'node:test';
import assert from 'node:assert/strict';
import { createMorph } from '../src/index.js';

function fakeCanvas(w = 800, h = 500) {
  const calls = { fill: 0, stroke: 0 };
  const ctx = new Proxy({}, {
    get: (t, k) => (k in t ? t[k] : k === 'fill' ? () => calls.fill++ : k === 'stroke' ? () => calls.stroke++ : () => {}),
    set: (t, k, v) => { t[k] = v; return true; }
  });
  return {
    calls, width: 300, height: 150, style: {},
    getContext: () => ctx,
    getBoundingClientRect: () => ({ width: w, height: h })
  };
}

function run(m, ms) { for (let t = 0; t < ms; t += 16) m.tick(16); }

test('population splits and merges to the requested count', () => {
  const c = fakeCanvas();
  const m = createMorph(c, { seed: 1, count: 10, pauseWhenHidden: false, reducedMotion: false });
  m.pause();
  assert.equal(m.count, 10);
  m.set({ count: 60 });
  assert.equal(m.count, 60);
  m.set({ count: 5 });
  assert.equal(m.count, 5);
  run(m, 2000);
  m.set({ density: 2 });
  assert.equal(m.count, 10);
  assert.equal(c.width, 800); // backing store follows layout size
  m.destroy();
});

test('particles settle onto formation targets', () => {
  const c = fakeCanvas();
  const m = createMorph(c, { seed: 2, count: 30, formation: 'ring', pauseWhenHidden: false, reducedMotion: false, jitter: 0 });
  m.pause();
  run(m, 6000);
  // every particle's centre is ~ring radius from the canvas centre
  const r = 0.36 * 500;
  for (const p of m.particles) {
    const d = Math.hypot(p.x - 400, p.y - 250);
    assert.ok(Math.abs(d - r) < 3, 'distance ' + d);
  }
  assert.ok(c.calls.fill > 0);
  m.destroy();
});

test('every formation, glyph and figure change runs without throwing', () => {
  const c = fakeCanvas();
  const m = createMorph(c, { seed: 3, count: 40, pauseWhenHidden: false, reducedMotion: false });
  m.pause();
  const steps = [
    { formation: { type: 'clusters', groups: 3 } },
    { formation: { type: 'grid', pattern: 'columns' }, palette: 'ink', colorCount: 2 },
    { formation: 'fate', glyphs: 'star' },
    { formation: { type: 'outline', shape: 'triangle', gaps: 3 }, size: 'auto' },
    { formation: { type: 'fill', shape: 'heart' }, glyphs: ['triangle', 'polygon:6'], count: 120 },
    { formation: { type: 'fill', shape: 'vase', invert: true }, figure: { shape: 'vase', color: 0 } },
    { figure: { shape: 'face', color: '#b5452f', alpha: 0.4 } },
    { figure: null, formation: { type: 'pair', mode: 'flash' }, count: 2 },
    { formation: { type: 'pair', mode: 'move' }, count: 1, style: 'stroke', background: '#fff' },
    { formation: 'drift', count: 50, speed: 3, tempo: 2, palette: ['#f00', '#00f'] }
  ];
  for (const s of steps) { m.set(s); run(m, 1500); }
  assert.equal(m.count, 50);
  m.destroy();
});

test('same seed gives the same animation', () => {
  const snap = (seed) => {
    const m = createMorph(fakeCanvas(), { seed, count: 8, pauseWhenHidden: false, reducedMotion: false });
    m.pause();
    run(m, 500);
    const o = m.particles.map((p) => [p.x.toFixed(3), p.y.toFixed(3), p.glyph]);
    m.destroy();
    return JSON.stringify(o);
  };
  assert.equal(snap('a'), snap('a'));
  assert.notEqual(snap('a'), snap('b'));
});

test('inset moves formations into the safe area', () => {
  const c = fakeCanvas(1000, 500);
  const m = createMorph(c, { seed: 4, count: 24, formation: 'ring', inset: { left: 400 }, pauseWhenHidden: false, reducedMotion: false, jitter: 0 });
  m.pause();
  run(m, 6000);
  const cx = m.particles.reduce((a, p) => a + p.x, 0) / 24;
  assert.ok(Math.abs(cx - 700) < 3, 'centre x ' + cx);
  m.set({ inset: 0 });
  run(m, 6000);
  const cx2 = m.particles.reduce((a, p) => a + p.x, 0) / 24;
  assert.ok(Math.abs(cx2 - 500) < 3, 'centre x ' + cx2);
  m.destroy();
});
