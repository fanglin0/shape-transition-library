import test from 'node:test';
import assert from 'node:assert/strict';
import { createMorph, sequences } from '../src/index.js';

const canvas = () => ({ width: 300, height: 150, style: {}, getContext: () => new Proxy({}, { get: () => () => {}, set: () => true }), getBoundingClientRect: () => ({ width: 640, height: 400 }) });
const base = { seed: 9, pauseWhenHidden: false, reducedMotion: false };

test('scenes advance, keys fire, loop wraps', () => {
  const m = createMorph(canvas(), base);
  m.pause();
  const seen = [];
  m.on('scene', (s) => seen.push(s.name));
  m.play({
    base: { glyphs: 'circle' },
    scenes: [
      { name: 'a', duration: 1000, set: { count: 5 }, keys: [{ at: 500, set: { count: 9 } }] },
      { name: 'b', duration: 1000, set: { count: 3, glyphs: 'star' } }
    ]
  });
  assert.equal(m.count, 5);
  for (let i = 0; i < 40; i++) m.tick(16);
  assert.equal(m.count, 9);
  for (let i = 0; i < 40; i++) m.tick(16);
  assert.equal(m.scene.name, 'b');
  for (let i = 0; i < 70; i++) m.tick(16);
  assert.deepEqual(seen, ['a', 'b', 'a']);
  assert.equal(m.options.glyphs, 'circle'); // base re-applied
  m.prev();
  assert.equal(m.scene.name, 'b');
  m.goTo(0);
  assert.equal(m.scene.index, 0);
  m.destroy();
});

test('non-looping sequences end', () => {
  const m = createMorph(canvas(), base);
  m.pause();
  let ended = false;
  m.on('end', () => (ended = true));
  m.play([{ duration: 100, set: { count: 2 } }], { loop: false });
  for (let i = 0; i < 20; i++) m.tick(16);
  assert.ok(ended && !m.playing);
  m.destroy();
});

test('autoplay drift keeps changing on its own', () => {
  const m = createMorph(canvas(), { ...base, autoplay: { interval: 500 } });
  m.pause();
  const counts = new Set();
  for (let i = 0; i < 600; i++) { m.tick(16); counts.add(m.count); }
  assert.ok(m.scene.index > 10, 'advanced ' + m.scene.index);
  assert.ok(counts.size > 5);
  assert.equal(typeof sequences.drift, 'function');
  m.destroy();
});

test('the gestalt sequence plays through every scene and loops', () => {
  const m = createMorph(canvas(), { ...base, sequence: 'gestalt' });
  m.pause();
  const names = [];
  m.on('scene', (s) => names.push(s.name));
  const total = m.scene.total;
  assert.equal(total, 7);
  for (let i = 0; i < 112000 / 32; i++) m.tick(32);
  assert.equal(names.length, 7, names.join(','));
  assert.equal(names[names.length - 1], 'Apparent motion');
  for (const p of m.particles) assert.ok(Number.isFinite(p.x) && Number.isFinite(p.size));
  m.destroy();
});
