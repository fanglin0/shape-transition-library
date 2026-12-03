// Colour in OKLCH: perceptually even, so a red-to-blue transition passes
// through saturated violets instead of muddy grey, and colours of equal
// lightness look equally bright.

import { lerp } from './util.js';

// Palettes are ordered on purpose: index 0 is the "ink" colour. Scenes that
// use only one colour (so grouping comes from position or motion alone) use
// the first entry. Light and dark variants share an order, so switching theme
// keeps each particle's identity.
export const palettes = {
  ink: ['#1f1d1a', '#b5452f', '#3f5e7a', '#c28a2b', '#6b7f5a'],
  'ink-dark': ['#ece7dc', '#e2765c', '#86a9cb', '#dcaa4c', '#9fb38a'],
  dusk: ['#2b2d42', '#ef6f6c', '#8d99ae', '#f4b860', '#5c7aa3'],
  garden: ['#283d2c', '#d1603d', '#6e9a6e', '#e6b655', '#8b5e83'],
  mono: ['#111111', '#555555', '#888888', '#bbbbbb', '#333333'],
  'mono-dark': ['#f2f2f2', '#b0b0b0', '#808080', '#505050', '#d6d6d6'],
  vivid: ['#26ccff', '#ff5e7e', '#88ff5a', '#ffa62d', '#9b5de5']
};

let scratch = null;
function canvasParse(str) {
  if (typeof document === 'undefined') return null;
  if (!scratch) scratch = document.createElement('canvas').getContext('2d');
  scratch.fillStyle = '#000';
  scratch.fillStyle = str;
  return scratch.fillStyle; // normalised to #rrggbb or rgba(...)
}

// Any CSS colour -> [r, g, b, a] with rgb in 0..1.
export function parseColor(input) {
  let str = String(input).trim();
  if (!/^#|^rgb/i.test(str)) str = canvasParse(str) || str;
  let m = /^#([0-9a-f]{3,8})$/i.exec(str);
  if (m) {
    let h = m[1];
    if (h.length === 3 || h.length === 4) h = h.split('').map((c) => c + c).join('');
    const n = parseInt(h.slice(0, 6), 16);
    const a = h.length === 8 ? parseInt(h.slice(6), 16) / 255 : 1;
    return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255, a];
  }
  m = /^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)(?:[\s,/]+([\d.]+%?))?\s*\)$/i.exec(str);
  if (m) {
    let a = m[4] == null ? 1 : parseFloat(m[4]);
    if (m[4] && m[4].endsWith('%')) a /= 100;
    return [+m[1] / 255, +m[2] / 255, +m[3] / 255, a];
  }
  throw new Error('gestalt-morph: cannot parse colour "' + input + '"');
}

const toLinear = (c) => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
const toGamma = (c) => (c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(c, 1 / 2.4) - 0.055);

// [r, g, b] 0..1 -> [L, C, h] (h in radians)
export function rgbToOklch(rgb) {
  const r = toLinear(rgb[0]), g = toLinear(rgb[1]), b = toLinear(rgb[2]);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s;
  const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  return [L, Math.hypot(A, B), Math.atan2(B, A)];
}

export function oklchToRgb(lch) {
  const A = lch[1] * Math.cos(lch[2]);
  const B = lch[1] * Math.sin(lch[2]);
  const l = Math.pow(lch[0] + 0.3963377774 * A + 0.2158037573 * B, 3);
  const m = Math.pow(lch[0] - 0.1055613458 * A - 0.0638541728 * B, 3);
  const s = Math.pow(lch[0] - 0.0894841775 * A - 1.291485548 * B, 3);
  const r = 4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s;
  const g = -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s;
  const b = -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s;
  const clip = (v) => Math.min(1, Math.max(0, toGamma(v)));
  return [clip(r), clip(g), clip(b)];
}

// CSS colour -> [L, C, h, alpha]
export function toOklch(input) {
  const c = parseColor(input);
  const lch = rgbToOklch(c);
  return [lch[0], lch[1], lch[2], c[3]];
}

// Interpolate in OKLCH along the shorter hue arc. Near-grey colours have
// no meaningful hue, so they borrow the other colour's hue.
export function mixOklch(out, a, b, t) {
  let ha = a[2], hb = b[2];
  if (a[1] < 0.02) ha = hb;
  if (b[1] < 0.02) hb = ha;
  let dh = hb - ha;
  if (dh > Math.PI) dh -= Math.PI * 2;
  else if (dh < -Math.PI) dh += Math.PI * 2;
  out[0] = lerp(a[0], b[0], t);
  out[1] = lerp(a[1], b[1], t);
  out[2] = ha + dh * t;
  out[3] = lerp(a[3], b[3], t);
  return out;
}

export function oklchToCss(lch, alphaMul = 1) {
  const rgb = oklchToRgb(lch);
  const a = Math.max(0, Math.min(1, lch[3] * alphaMul));
  return 'rgba(' + Math.round(rgb[0] * 255) + ',' + Math.round(rgb[1] * 255) + ',' + Math.round(rgb[2] * 255) + ',' + a.toFixed(3) + ')';
}

// Palette option -> array of OKLCH colours. Accepts a palette name or an array.
export function resolvePalette(p) {
  const list = typeof p === 'string' ? palettes[p] : p;
  if (!Array.isArray(list) || !list.length) {
    throw new Error('gestalt-morph: unknown palette "' + p + '"');
  }
  return list.map(toOklch);
}
