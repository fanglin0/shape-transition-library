// Shape library. A shape name resolves to a normalized outline of
// GLYPH_POINTS points (centred, fits in [-1, 1], consistent winding).
//
// Built-ins: circle, square, triangle, diamond, star, heart, cross, crescent,
// lens, blob, face, vase, plus parametric names:
//   'polygon:6'      regular hexagon
//   'star:7'         seven-pointed star
//   'star:5:0.6'     five points, inner radius 0.6
//   'blob:42'        organic blob, seeded
//
// Custom shapes: registerShape(name, def) where def is
//   - an array of [x, y] pairs, or a flat [x0, y0, x1, y1, ...] array
//   - an SVG path string, e.g. 'M10 10 L90 10 L50 90 Z' (one closed subpath)
//   - a function returning either of the above

import { TAU } from './util.js';
import { toFlat, resample, normalize, sampleSVGPath } from './geometry.js';

export const GLYPH_POINTS = 64;

const registry = new Map();
const cache = new Map();

function polygon(sides, rotation = -Math.PI / 2) {
  const pts = [];
  for (let i = 0; i < sides; i++) {
    const a = rotation + (i / sides) * TAU;
    pts.push([Math.cos(a), Math.sin(a)]);
  }
  return pts;
}

function star(points = 5, inner = 0.45) {
  const pts = [];
  for (let i = 0; i < points * 2; i++) {
    const a = -Math.PI / 2 + (i / (points * 2)) * TAU;
    const r = i % 2 === 0 ? 1 : inner;
    pts.push([Math.cos(a) * r, Math.sin(a) * r]);
  }
  return pts;
}

function polar(fn, steps = 180) {
  const pts = [];
  for (let i = 0; i < steps; i++) {
    const a = -Math.PI / 2 + (i / steps) * TAU;
    const r = fn(a);
    pts.push([Math.cos(a) * r, Math.sin(a) * r]);
  }
  return pts;
}

function heart() {
  const pts = [];
  // starts at the top notch so outline gaps fall symmetrically
  for (let i = 0; i < 200; i++) {
    const t = (i / 200) * TAU;
    const x = 16 * Math.pow(Math.sin(t), 3);
    const y = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t));
    pts.push([x, y]);
  }
  return pts;
}

function crescent() {
  // outer unit circle minus an offset inner circle
  const d = 0.45, r = 0.85;
  const ix = (1 - r * r + d * d) / (2 * d);
  const iy = Math.sqrt(Math.max(0, 1 - ix * ix));
  const theta0 = Math.atan2(iy, ix);
  const alpha = Math.atan2(iy, ix - d);
  const pts = [];
  const steps = 90;
  for (let i = 0; i <= steps; i++) {
    const a = theta0 + (i / steps) * (TAU - 2 * theta0);
    pts.push([Math.cos(a), Math.sin(a)]);
  }
  for (let i = 1; i < steps; i++) {
    const a = -alpha - (i / steps) * (TAU - 2 * alpha);
    pts.push([d + Math.cos(a) * r, Math.sin(a) * r]);
  }
  return pts;
}

function lens() {
  // vesica: intersection of two circles
  const pts = [];
  const steps = 90;
  const h = Math.PI / 3;
  for (let i = 0; i < steps; i++) {
    const a = -h + (i / steps) * 2 * h;
    pts.push([-0.5 + Math.cos(a), Math.sin(a)]);
  }
  for (let i = 0; i < steps; i++) {
    const a = Math.PI - h + (i / steps) * 2 * h;
    pts.push([0.5 + Math.cos(a), Math.sin(a)]);
  }
  return pts;
}

function blob(seed = 1) {
  const s = Number(seed) || 1;
  const p1 = (s * 1.618) % TAU, p2 = (s * 2.718) % TAU, p3 = (s * 0.577) % TAU;
  return polar((a) => 1 + 0.16 * Math.sin(3 * a + p1) + 0.09 * Math.sin(5 * a + p2) + 0.05 * Math.sin(2 * a + p3));
}

// Half-width of Rubin's vase at height y in [-1, 1]. The vase's edge is also
// the profile of a face looking inward: brow, nose, lips, chin, neck.
const PROFILE = [
  [-1.0, 0.52], [-0.93, 0.52], [-0.88, 0.3], [-0.72, 0.27], [-0.56, 0.21],
  [-0.46, 0.25], [-0.36, 0.2], [-0.24, 0.09], [-0.15, 0.2], [-0.07, 0.15],
  [0.0, 0.21], [0.07, 0.15], [0.16, 0.22], [0.27, 0.15], [0.4, 0.22],
  [0.55, 0.3], [0.78, 0.38], [0.9, 0.52], [1.0, 0.52]
];

function smoothProfile(steps = 120) {
  // Catmull-Rom through the profile table, sampled evenly in y
  const out = [];
  const P = PROFILE;
  for (let i = 0; i < steps; i++) {
    const y = -1 + (2 * i) / (steps - 1);
    let k = 0;
    while (k < P.length - 2 && P[k + 1][0] < y) k++;
    const p0 = P[Math.max(0, k - 1)][1], p1 = P[k][1], p2 = P[k + 1][1], p3 = P[Math.min(P.length - 1, k + 2)][1];
    const t = (y - P[k][0]) / (P[k + 1][0] - P[k][0]);
    const t2 = t * t, t3 = t2 * t;
    const w = 0.5 * (2 * p1 + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3);
    out.push([y, w]);
  }
  return out;
}

function vase() {
  const prof = smoothProfile();
  const right = prof.map(([y, w]) => [w, y]);
  const left = prof.slice().reverse().map(([y, w]) => [-w, y]);
  return right.concat(left);
}

function face() {
  // left face from Rubin's figure: profile on the right, rounded skull on the left
  const prof = smoothProfile();
  const front = prof.map(([y, w]) => [-w, y]);
  const back = [];
  for (let i = 1; i < 60; i++) {
    const y = 1 - (2 * i) / 60;
    let x;
    if (y > 0.55) x = -0.62 - (1 - y) * 0.3; // neck and shoulder
    else {
      const u = (y + 0.25) / 0.8;
      x = -0.25 - 0.75 * Math.sqrt(Math.max(0, 1 - u * u));
    }
    back.push([x, y]);
  }
  return front.concat(back);
}

const builtins = {
  circle: () => polygon(96),
  square: () => polygon(4, -Math.PI / 4),
  triangle: () => polygon(3),
  diamond: () => polygon(4),
  star: () => star(5, 0.45),
  heart,
  cross: () => [
    [-0.33, -1], [0.33, -1], [0.33, -0.33], [1, -0.33], [1, 0.33], [0.33, 0.33],
    [0.33, 1], [-0.33, 1], [-0.33, 0.33], [-1, 0.33], [-1, -0.33], [-0.33, -0.33]
  ],
  crescent,
  lens,
  blob: () => blob(1),
  face,
  vase
};

for (const name of Object.keys(builtins)) registry.set(name, builtins[name]);

function build(def) {
  let raw = typeof def === 'function' ? def() : def;
  if (typeof raw === 'string') raw = sampleSVGPath(raw);
  const flat = toFlat(raw);
  if (flat.length < 6) throw new Error('gestalt-morph: a shape needs at least 3 points');
  // resample densely first so normalisation sees the true outline,
  // then down to glyph resolution
  return normalize(resample(flat, GLYPH_POINTS * 4));
}

// Returns a high-resolution normalized outline (GLYPH_POINTS * 4 points),
// used for big formations and figures.
export function getOutline(name) {
  if (name && typeof name === 'object' && !Array.isArray(name)) name = name.shape;
  const key = typeof name === 'string' ? name : null;
  if (key && cache.has(key)) return cache.get(key);

  let def;
  if (key && registry.has(key)) def = registry.get(key);
  else if (key) {
    const [kind, a, b] = key.split(':');
    if (kind === 'polygon') def = () => polygon(Math.max(3, +a || 6));
    else if (kind === 'star') def = () => star(Math.max(3, +a || 5), b ? +b : 0.45);
    else if (kind === 'blob') def = () => blob(a);
    else if (/^[Mm]/.test(key.trim())) def = key; // raw SVG path
    else throw new Error('gestalt-morph: unknown shape "' + key + '"');
  } else {
    def = name; // inline points array
  }
  const outline = build(def);
  if (key) cache.set(key, outline);
  return outline;
}

const glyphCache = new Map();
// Glyph-resolution outline (GLYPH_POINTS points).
export function getGlyph(name) {
  const key = typeof name === 'string' ? name : null;
  if (key && glyphCache.has(key)) return glyphCache.get(key);
  const glyph = resample(getOutline(name), GLYPH_POINTS);
  if (key) glyphCache.set(key, glyph);
  return glyph;
}

export function registerShape(name, def) {
  registry.set(name, def);
  cache.delete(name);
  glyphCache.delete(name);
}

export function shapeNames() {
  return [...registry.keys()];
}
