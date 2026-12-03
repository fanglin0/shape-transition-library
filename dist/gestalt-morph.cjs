var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// src/index.js
var index_exports = {};
__export(index_exports, {
  createMorph: () => createMorph2,
  defaults: () => defaults,
  formationNames: () => formationNames,
  palettes: () => palettes,
  registerFormation: () => registerFormation,
  registerSequence: () => registerSequence,
  registerShape: () => registerShape,
  sequences: () => sequences,
  shapeNames: () => shapeNames,
  version: () => version
});
module.exports = __toCommonJS(index_exports);

// src/util.js
var TAU = Math.PI * 2;
function createRng(seed) {
  let s = (seed == null ? Math.random() * 2 ** 32 : hashSeed(seed)) >>> 0;
  const rng = () => {
    s = s + 1831565813 >>> 0;
    let t = s;
    t = Math.imul(t ^ t >>> 15, t | 1);
    t ^= t + Math.imul(t ^ t >>> 7, t | 61);
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
  rng.range = (min, max) => min + rng() * (max - min);
  rng.int = (n) => rng() * n | 0;
  rng.pick = (arr) => arr[rng() * arr.length | 0];
  rng.inRange = (r) => r[0] === r[1] ? r[0] : rng.range(r[0], r[1]);
  return rng;
}
function hashSeed(seed) {
  if (typeof seed === "number") return seed;
  let h = 2166136261;
  for (const ch of String(seed)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return h;
}
function toRange(value, fallback) {
  if (Array.isArray(value) && value.length >= 2) {
    const a = +value[0], b = +value[1];
    return a <= b ? [a, b] : [b, a];
  }
  if (typeof value === "number" && isFinite(value)) return [value, value];
  return fallback;
}
var clamp = (v, lo, hi) => v < lo ? lo : v > hi ? hi : v;
var lerp = (a, b, t) => a + (b - a) * t;
function easeInOut(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}
function approach(dtMs, tauMs) {
  return tauMs <= 0 ? 1 : 1 - Math.exp(-dtMs / tauMs);
}
function createEmitter() {
  const handlers = /* @__PURE__ */ new Map();
  return {
    on(type, fn) {
      if (!handlers.has(type)) handlers.set(type, /* @__PURE__ */ new Set());
      handlers.get(type).add(fn);
      return () => handlers.get(type) && handlers.get(type).delete(fn);
    },
    off(type, fn) {
      if (handlers.has(type)) handlers.get(type).delete(fn);
    },
    emit(type, payload) {
      if (!handlers.has(type)) return;
      for (const fn of [...handlers.get(type)]) fn(payload);
    },
    clear() {
      handlers.clear();
    }
  };
}

// src/geometry.js
function toFlat(points) {
  if (points instanceof Float32Array) return points;
  if (points.length && Array.isArray(points[0])) {
    const out = new Float32Array(points.length * 2);
    points.forEach((p, i) => {
      out[i * 2] = p[0];
      out[i * 2 + 1] = p[1];
    });
    return out;
  }
  return Float32Array.from(points);
}
function signedArea(pts) {
  let a = 0;
  const n = pts.length / 2;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    a += pts[i * 2] * pts[j * 2 + 1] - pts[j * 2] * pts[i * 2 + 1];
  }
  return a / 2;
}
function reverse(pts) {
  const n = pts.length / 2;
  const out = new Float32Array(pts.length);
  for (let i = 0; i < n; i++) {
    out[i * 2] = pts[(n - 1 - i) * 2];
    out[i * 2 + 1] = pts[(n - 1 - i) * 2 + 1];
  }
  return out;
}
function perimeter(pts) {
  let len = 0;
  const n = pts.length / 2;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    len += Math.hypot(pts[j * 2] - pts[i * 2], pts[j * 2 + 1] - pts[i * 2 + 1]);
  }
  return len;
}
function resample(pts, count) {
  const n = pts.length / 2;
  const total = perimeter(pts);
  const out = new Float32Array(count * 2);
  if (n === 0 || total === 0) return out;
  const step = total / count;
  let seg = 0;
  let segStart = 0;
  let segLen = Math.hypot(pts[2 % pts.length] - pts[0], pts[3 % pts.length] - pts[1]);
  for (let k = 0; k < count; k++) {
    const d = k * step;
    while (segStart + segLen < d && seg < n - 1) {
      segStart += segLen;
      seg++;
      const j2 = (seg + 1) % n;
      segLen = Math.hypot(pts[j2 * 2] - pts[seg * 2], pts[j2 * 2 + 1] - pts[seg * 2 + 1]);
    }
    const j = (seg + 1) % n;
    const t = segLen > 0 ? (d - segStart) / segLen : 0;
    out[k * 2] = pts[seg * 2] + (pts[j * 2] - pts[seg * 2]) * t;
    out[k * 2 + 1] = pts[seg * 2 + 1] + (pts[j * 2 + 1] - pts[seg * 2 + 1]) * t;
  }
  return out;
}
function bounds(pts) {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (let i = 0; i < pts.length; i += 2) {
    if (pts[i] < minX) minX = pts[i];
    if (pts[i] > maxX) maxX = pts[i];
    if (pts[i + 1] < minY) minY = pts[i + 1];
    if (pts[i + 1] > maxY) maxY = pts[i + 1];
  }
  return { minX, minY, maxX, maxY, width: maxX - minX, height: maxY - minY };
}
function normalize(pts) {
  const b = bounds(pts);
  const cx = (b.minX + b.maxX) / 2;
  const cy = (b.minY + b.maxY) / 2;
  const s = 2 / Math.max(b.width, b.height, 1e-9);
  let out = new Float32Array(pts.length);
  for (let i = 0; i < pts.length; i += 2) {
    out[i] = (pts[i] - cx) * s;
    out[i + 1] = (pts[i + 1] - cy) * s;
  }
  if (signedArea(out) < 0) {
    out = reverse(out);
    const n = out.length / 2;
    out = shift(out, n - 1);
  }
  return out;
}
function shift(pts, offset) {
  const n = pts.length / 2;
  const out = new Float32Array(pts.length);
  for (let i = 0; i < n; i++) {
    const j = (i + offset) % n;
    out[i * 2] = pts[j * 2];
    out[i * 2 + 1] = pts[j * 2 + 1];
  }
  return out;
}
function alignTo(ref, pts) {
  const n = pts.length / 2;
  let best = 0;
  let bestCost = Infinity;
  for (let o = 0; o < n; o++) {
    let cost = 0;
    for (let i = 0; i < n && cost < bestCost; i++) {
      const j = (i + o) % n * 2;
      const dx = ref[i * 2] - pts[j];
      const dy = ref[i * 2 + 1] - pts[j + 1];
      cost += dx * dx + dy * dy;
    }
    if (cost < bestCost) {
      bestCost = cost;
      best = o;
    }
  }
  return best === 0 ? pts : shift(pts, best);
}
function lerpInto(out, a, b, t) {
  for (let i = 0; i < out.length; i++) out[i] = a[i] + (b[i] - a[i]) * t;
  return out;
}
function pointInPolygon(x, y, pts) {
  let inside = false;
  const n = pts.length / 2;
  for (let i = 0, j = n - 1; i < n; j = i++) {
    const xi = pts[i * 2], yi = pts[i * 2 + 1];
    const xj = pts[j * 2], yj = pts[j * 2 + 1];
    if (yi > y !== yj > y && x < (xj - xi) * (y - yi) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
function place(pts, cx, cy, scale, rotation = 0) {
  const out = new Float32Array(pts.length);
  const c = Math.cos(rotation), s = Math.sin(rotation);
  for (let i = 0; i < pts.length; i += 2) {
    const x = pts[i] * scale, y = pts[i + 1] * scale;
    out[i] = cx + x * c - y * s;
    out[i + 1] = cy + x * s + y * c;
  }
  return out;
}
function sampleSVGPath(d, count = 256) {
  if (typeof document === "undefined") {
    throw new Error("gestalt-morph: SVG path shapes need a browser DOM");
  }
  const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
  path.setAttribute("d", d);
  const len = path.getTotalLength();
  const out = new Float32Array(count * 2);
  for (let i = 0; i < count; i++) {
    const p = path.getPointAtLength(i / count * len);
    out[i * 2] = p.x;
    out[i * 2 + 1] = p.y;
  }
  return out;
}

// src/shapes.js
var GLYPH_POINTS = 64;
var registry = /* @__PURE__ */ new Map();
var cache = /* @__PURE__ */ new Map();
function polygon(sides, rotation = -Math.PI / 2) {
  const pts = [];
  for (let i = 0; i < sides; i++) {
    const a = rotation + i / sides * TAU;
    pts.push([Math.cos(a), Math.sin(a)]);
  }
  return pts;
}
function star(points = 5, inner = 0.45) {
  const pts = [];
  for (let i = 0; i < points * 2; i++) {
    const a = -Math.PI / 2 + i / (points * 2) * TAU;
    const r = i % 2 === 0 ? 1 : inner;
    pts.push([Math.cos(a) * r, Math.sin(a) * r]);
  }
  return pts;
}
function polar(fn, steps = 180) {
  const pts = [];
  for (let i = 0; i < steps; i++) {
    const a = -Math.PI / 2 + i / steps * TAU;
    const r = fn(a);
    pts.push([Math.cos(a) * r, Math.sin(a) * r]);
  }
  return pts;
}
function heart() {
  const pts = [];
  for (let i = 0; i < 200; i++) {
    const t = i / 200 * TAU;
    const x = 16 * Math.pow(Math.sin(t), 3);
    const y = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t));
    pts.push([x, y]);
  }
  return pts;
}
function crescent() {
  const d = 0.45, r = 0.85;
  const ix = (1 - r * r + d * d) / (2 * d);
  const iy = Math.sqrt(Math.max(0, 1 - ix * ix));
  const theta0 = Math.atan2(iy, ix);
  const alpha = Math.atan2(iy, ix - d);
  const pts = [];
  const steps = 90;
  for (let i = 0; i <= steps; i++) {
    const a = theta0 + i / steps * (TAU - 2 * theta0);
    pts.push([Math.cos(a), Math.sin(a)]);
  }
  for (let i = 1; i < steps; i++) {
    const a = -alpha - i / steps * (TAU - 2 * alpha);
    pts.push([d + Math.cos(a) * r, Math.sin(a) * r]);
  }
  return pts;
}
function lens() {
  const pts = [];
  const steps = 90;
  const h = Math.PI / 3;
  for (let i = 0; i < steps; i++) {
    const a = -h + i / steps * 2 * h;
    pts.push([-0.5 + Math.cos(a), Math.sin(a)]);
  }
  for (let i = 0; i < steps; i++) {
    const a = Math.PI - h + i / steps * 2 * h;
    pts.push([0.5 + Math.cos(a), Math.sin(a)]);
  }
  return pts;
}
function blob(seed = 1) {
  const s = Number(seed) || 1;
  const p1 = s * 1.618 % TAU, p2 = s * 2.718 % TAU, p3 = s * 0.577 % TAU;
  return polar((a) => 1 + 0.16 * Math.sin(3 * a + p1) + 0.09 * Math.sin(5 * a + p2) + 0.05 * Math.sin(2 * a + p3));
}
var PROFILE = [
  [-1, 0.52],
  [-0.93, 0.52],
  [-0.88, 0.3],
  [-0.72, 0.27],
  [-0.56, 0.21],
  [-0.46, 0.25],
  [-0.36, 0.2],
  [-0.24, 0.09],
  [-0.15, 0.2],
  [-0.07, 0.15],
  [0, 0.21],
  [0.07, 0.15],
  [0.16, 0.22],
  [0.27, 0.15],
  [0.4, 0.22],
  [0.55, 0.3],
  [0.78, 0.38],
  [0.9, 0.52],
  [1, 0.52]
];
function smoothProfile(steps = 120) {
  const out = [];
  const P = PROFILE;
  for (let i = 0; i < steps; i++) {
    const y = -1 + 2 * i / (steps - 1);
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
  const prof = smoothProfile();
  const front = prof.map(([y, w]) => [-w, y]);
  const back = [];
  for (let i = 1; i < 60; i++) {
    const y = 1 - 2 * i / 60;
    let x;
    if (y > 0.55) x = -0.62 - (1 - y) * 0.3;
    else {
      const u = (y + 0.25) / 0.8;
      x = -0.25 - 0.75 * Math.sqrt(Math.max(0, 1 - u * u));
    }
    back.push([x, y]);
  }
  return front.concat(back);
}
var builtins = {
  circle: () => polygon(96),
  square: () => polygon(4, -Math.PI / 4),
  triangle: () => polygon(3),
  diamond: () => polygon(4),
  star: () => star(5, 0.45),
  heart,
  cross: () => [
    [-0.33, -1],
    [0.33, -1],
    [0.33, -0.33],
    [1, -0.33],
    [1, 0.33],
    [0.33, 0.33],
    [0.33, 1],
    [-0.33, 1],
    [-0.33, 0.33],
    [-1, 0.33],
    [-1, -0.33],
    [-0.33, -0.33]
  ],
  crescent,
  lens,
  blob: () => blob(1),
  face,
  vase
};
for (const name of Object.keys(builtins)) registry.set(name, builtins[name]);
function build(def) {
  let raw = typeof def === "function" ? def() : def;
  if (typeof raw === "string") raw = sampleSVGPath(raw);
  const flat = toFlat(raw);
  if (flat.length < 6) throw new Error("gestalt-morph: a shape needs at least 3 points");
  return normalize(resample(flat, GLYPH_POINTS * 4));
}
function getOutline(name) {
  if (name && typeof name === "object" && !Array.isArray(name)) name = name.shape;
  const key = typeof name === "string" ? name : null;
  if (key && cache.has(key)) return cache.get(key);
  let def;
  if (key && registry.has(key)) def = registry.get(key);
  else if (key) {
    const [kind, a, b] = key.split(":");
    if (kind === "polygon") def = () => polygon(Math.max(3, +a || 6));
    else if (kind === "star") def = () => star(Math.max(3, +a || 5), b ? +b : 0.45);
    else if (kind === "blob") def = () => blob(a);
    else if (/^[Mm]/.test(key.trim())) def = key;
    else throw new Error('gestalt-morph: unknown shape "' + key + '"');
  } else {
    def = name;
  }
  const outline = build(def);
  if (key) cache.set(key, outline);
  return outline;
}
var glyphCache = /* @__PURE__ */ new Map();
function getGlyph(name) {
  const key = typeof name === "string" ? name : null;
  if (key && glyphCache.has(key)) return glyphCache.get(key);
  const glyph = resample(getOutline(name), GLYPH_POINTS);
  if (key) glyphCache.set(key, glyph);
  return glyph;
}
function registerShape(name, def) {
  registry.set(name, def);
  cache.delete(name);
  glyphCache.delete(name);
}
function shapeNames() {
  return [...registry.keys()];
}

// src/color.js
var palettes = {
  ink: ["#1f1d1a", "#b5452f", "#3f5e7a", "#c28a2b", "#6b7f5a"],
  "ink-dark": ["#ece7dc", "#e2765c", "#86a9cb", "#dcaa4c", "#9fb38a"],
  dusk: ["#2b2d42", "#ef6f6c", "#8d99ae", "#f4b860", "#5c7aa3"],
  garden: ["#283d2c", "#d1603d", "#6e9a6e", "#e6b655", "#8b5e83"],
  mono: ["#111111", "#555555", "#888888", "#bbbbbb", "#333333"],
  "mono-dark": ["#f2f2f2", "#b0b0b0", "#808080", "#505050", "#d6d6d6"],
  vivid: ["#26ccff", "#ff5e7e", "#88ff5a", "#ffa62d", "#9b5de5"]
};
var scratch = null;
function canvasParse(str) {
  if (typeof document === "undefined") return null;
  if (!scratch) scratch = document.createElement("canvas").getContext("2d");
  scratch.fillStyle = "#000";
  scratch.fillStyle = str;
  return scratch.fillStyle;
}
function parseColor(input) {
  let str = String(input).trim();
  if (!/^#|^rgb/i.test(str)) str = canvasParse(str) || str;
  let m = /^#([0-9a-f]{3,8})$/i.exec(str);
  if (m) {
    let h = m[1];
    if (h.length === 3 || h.length === 4) h = h.split("").map((c) => c + c).join("");
    const n = parseInt(h.slice(0, 6), 16);
    const a = h.length === 8 ? parseInt(h.slice(6), 16) / 255 : 1;
    return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255, a];
  }
  m = /^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)(?:[\s,/]+([\d.]+%?))?\s*\)$/i.exec(str);
  if (m) {
    let a = m[4] == null ? 1 : parseFloat(m[4]);
    if (m[4] && m[4].endsWith("%")) a /= 100;
    return [+m[1] / 255, +m[2] / 255, +m[3] / 255, a];
  }
  throw new Error('gestalt-morph: cannot parse colour "' + input + '"');
}
var toLinear = (c) => c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
var toGamma = (c) => c <= 31308e-7 ? 12.92 * c : 1.055 * Math.pow(c, 1 / 2.4) - 0.055;
function rgbToOklch(rgb) {
  const r = toLinear(rgb[0]), g = toLinear(rgb[1]), b = toLinear(rgb[2]);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s;
  const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  return [L, Math.hypot(A, B), Math.atan2(B, A)];
}
function oklchToRgb(lch) {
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
function toOklch(input) {
  const c = parseColor(input);
  const lch = rgbToOklch(c);
  return [lch[0], lch[1], lch[2], c[3]];
}
function mixOklch(out, a, b, t) {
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
function oklchToCss(lch, alphaMul = 1) {
  const rgb = oklchToRgb(lch);
  const a = Math.max(0, Math.min(1, lch[3] * alphaMul));
  return "rgba(" + Math.round(rgb[0] * 255) + "," + Math.round(rgb[1] * 255) + "," + Math.round(rgb[2] * 255) + "," + a.toFixed(3) + ")";
}
function resolvePalette(p) {
  const list = typeof p === "string" ? palettes[p] : p;
  if (!Array.isArray(list) || !list.length) {
    throw new Error('gestalt-morph: unknown palette "' + p + '"');
  }
  return list.map(toOklch);
}

// src/formations.js
var registry2 = /* @__PURE__ */ new Map();
function registerFormation(name, fn) {
  registry2.set(name, fn);
}
function formationNames() {
  return [...registry2.keys()];
}
function resolveFormation(spec) {
  if (spec == null) spec = "drift";
  if (typeof spec === "function") return { fn: spec, opts: {} };
  if (typeof spec === "string") spec = { type: spec };
  const fn = registry2.get(spec.type);
  if (!fn) throw new Error('gestalt-morph: unknown formation "' + spec.type + '"');
  return { fn, opts: spec };
}
function layout(ctx, o) {
  const m = Math.min(ctx.width, ctx.height);
  return {
    cx: ctx.width * (0.5 + (o.x || 0)),
    cy: ctx.height * (0.5 + (o.y || 0)),
    scale: m * (o.scale != null ? o.scale : 0.38),
    min: m
  };
}
function sunflower(n, cx, cy, radius, rot = 0) {
  const pts = [];
  const golden = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < n; i++) {
    const r = radius * Math.sqrt((i + 0.5) / n);
    const a = rot + i * golden;
    pts.push({ x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r });
  }
  return pts;
}
registerFormation("drift", () => ({ targets: null }));
registerFormation("scatter", (ctx, o) => {
  const margin = (o.margin != null ? o.margin : 0.08) * Math.min(ctx.width, ctx.height);
  const targets = [];
  for (let i = 0; i < ctx.count; i++) {
    targets.push({ x: ctx.rng.range(margin, ctx.width - margin), y: ctx.rng.range(margin, ctx.height - margin) });
  }
  return { targets, spacing: Math.sqrt(ctx.width * ctx.height / Math.max(1, ctx.count)) };
});
registerFormation("clusters", (ctx, o) => {
  const L = layout(ctx, o);
  const groups = Math.max(1, o.groups || 3);
  const ringR = L.min * (o.distance != null ? o.distance : 0.27);
  const gap = L.min * (o.density != null ? o.density : 0.035);
  const rot0 = ctx.rng.range(0, TAU);
  const per = [];
  for (let g = 0; g < groups; g++) per.push(Math.floor(ctx.count / groups) + (g < ctx.count % groups ? 1 : 0));
  const base = [];
  per.forEach((n, g) => {
    const r = gap * Math.sqrt(n) * 0.55;
    sunflower(n, 0, 0, r, ctx.rng.range(0, TAU)).forEach((p) => base.push({ g, dx: p.x, dy: p.y }));
  });
  const targets = base.map(() => ({ x: L.cx, y: L.cy }));
  const spin = ctx.reducedMotion ? 0 : o.rotate != null ? o.rotate : 0.05;
  const animate = (t) => {
    for (let i = 0; i < base.length; i++) {
      const b = base[i];
      const a = rot0 + b.g / groups * TAU + t * spin;
      targets[i].x = L.cx + Math.cos(a) * (groups > 1 ? ringR : 0) + b.dx;
      targets[i].y = L.cy + Math.sin(a) * (groups > 1 ? ringR : 0) + b.dy;
    }
  };
  animate(0);
  return { targets, spacing: gap, animate };
});
registerFormation("ring", (ctx, o) => {
  const L = layout(ctx, o);
  const r = L.min * (o.radius != null ? o.radius : 0.36);
  const targets = [];
  for (let i = 0; i < ctx.count; i++) {
    const a = -Math.PI / 2 + i / ctx.count * TAU;
    targets.push({ x: L.cx + Math.cos(a) * r, y: L.cy + Math.sin(a) * r });
  }
  return { targets, spacing: TAU * r / Math.max(1, ctx.count) };
});
var PATTERNS = {
  columns: (c, r) => c,
  rows: (c, r) => r,
  checker: (c, r) => c + r,
  diagonal: (c, r) => Math.floor((c + r) / 2),
  rings: (c, r, cols, rows) => Math.floor(Math.max(Math.abs(c - (cols - 1) / 2), Math.abs(r - (rows - 1) / 2)))
};
registerFormation("grid", (ctx, o) => {
  const margin = (o.margin != null ? o.margin : 0.14) * Math.min(ctx.width, ctx.height);
  const w = ctx.width - margin * 2;
  const h = ctx.height - margin * 2;
  const cols = Math.max(1, Math.round(Math.sqrt(ctx.count * w / h)));
  const rows = Math.max(1, Math.ceil(ctx.count / cols));
  const step = Math.min(w / cols, h / rows);
  const ox = (ctx.width - step * (cols - 1)) / 2;
  const oy = (ctx.height - step * (rows - 1)) / 2;
  const pattern = PATTERNS[o.pattern];
  const k = o.colors || 2;
  const targets = [];
  for (let i = 0; i < ctx.count; i++) {
    const c = i % cols, r = Math.floor(i / cols);
    const t = { x: ox + c * step, y: oy + r * step };
    if (pattern) t.color = pattern(c, r, cols, rows) % k;
    targets.push(t);
  }
  return { targets, spacing: step };
});
registerFormation("outline", (ctx, o) => {
  const L = layout(ctx, o);
  const path = place(getOutline(o.shape || "circle"), L.cx, L.cy, L.scale, o.rotation || 0);
  const gaps = Math.max(0, o.gaps || 0);
  const gapSize = gaps ? Math.min(0.9 / gaps, o.gapSize != null ? o.gapSize : 0.1) : 0;
  const offset = o.gapOffset != null ? o.gapOffset : 0.5;
  const inGap = (f) => {
    for (let g = 0; g < gaps; g++) {
      let d = Math.abs(f - (g + offset) / gaps);
      d = Math.min(d, 1 - d);
      if (d < gapSize / 2) return true;
    }
    return false;
  };
  let total = Math.max(ctx.count, Math.round(ctx.count / (1 - gaps * gapSize)));
  let kept = [];
  for (let tries = 0; tries < 20; tries++, total++) {
    const pts = resample(path, total);
    kept = [];
    for (let i = 0; i < total && kept.length < ctx.count; i++) {
      if (!inGap(i / total)) kept.push({ x: pts[i * 2], y: pts[i * 2 + 1] });
    }
    if (kept.length >= ctx.count) break;
  }
  return { targets: kept, spacing: perimeter(path) / total };
});
registerFormation("fill", (ctx, o) => {
  const L = layout(ctx, o);
  const shape = place(getOutline(o.shape || "circle"), L.cx, L.cy, L.scale, o.rotation || 0);
  const b = bounds(shape);
  const pad = o.invert ? (o.pad != null ? o.pad : 0.45) * L.scale : 0;
  const box = { x0: b.minX - pad, x1: b.maxX + pad, y0: b.minY, y1: b.maxY };
  const inside = o.invert ? (x, y) => !pointInPolygon(x, y, shape) : (x, y) => pointInPolygon(x, y, shape);
  const boxArea = (box.x1 - box.x0) * (box.y1 - box.y0);
  let step = Math.sqrt(boxArea / Math.max(1, ctx.count * 30));
  const cands = [];
  for (let y = box.y0 + step / 2; y < box.y1; y += step) {
    for (let x = box.x0 + step / 2; x < box.x1; x += step) {
      if (inside(x, y)) cands.push(x, y);
    }
  }
  const nc = cands.length / 2;
  const n = Math.min(ctx.count, nc);
  const targets = [];
  if (n === 0) return { targets: [], spacing: 10 };
  const dist = new Float64Array(nc).fill(Infinity);
  let next = ctx.rng.int(nc);
  for (let k = 0; k < n; k++) {
    const px = cands[next * 2], py = cands[next * 2 + 1];
    targets.push({ x: px, y: py });
    let far = 0, farD = -1;
    for (let i = 0; i < nc; i++) {
      const dx = cands[i * 2] - px, dy = cands[i * 2 + 1] - py;
      const d = dx * dx + dy * dy;
      if (d < dist[i]) dist[i] = d;
      if (dist[i] > farD) {
        farD = dist[i];
        far = i;
      }
    }
    next = far;
  }
  while (targets.length < ctx.count) targets.push({ ...targets[targets.length % n] });
  const area = nc * step * step;
  return { targets, spacing: Math.sqrt(area / ctx.count) };
});
registerFormation("fate", (ctx, o) => {
  const L = layout(ctx, o);
  const margin = 0.1 * L.min;
  const fraction = o.fraction != null ? o.fraction : 0.3;
  const ampOf = (opt) => (opt.amplitude != null ? opt.amplitude : 0.12) * L.min * (ctx.reducedMotion ? 0.4 : 1);
  let ampTarget = ampOf(o);
  let amp = ampTarget;
  let lastT = 0;
  const period = o.period || 7;
  const homes = [];
  for (let i = 0; i < ctx.count; i++) {
    homes.push({
      x: ctx.rng.range(margin, ctx.width - margin),
      y: ctx.rng.range(margin, ctx.height - margin),
      ph: ctx.rng.range(0, TAU),
      ph2: ctx.rng.range(0, TAU),
      fr: ctx.rng.range(0.5, 1.1)
    });
  }
  const c = { x: L.cx + ctx.rng.range(-0.1, 0.1) * L.min, y: L.cy + ctx.rng.range(-0.1, 0.1) * L.min };
  const order = homes.map((h, i) => [i, (h.x - c.x) ** 2 + (h.y - c.y) ** 2]).sort((a, b) => a[1] - b[1]);
  const together = new Set(order.slice(0, Math.round(ctx.count * fraction)).map((e) => e[0]));
  const targets = homes.map((h) => ({ x: h.x, y: h.y }));
  const noise = 0.02 * L.min;
  const w = TAU / period;
  const animate = (t) => {
    amp += (ampTarget - amp) * (1 - Math.exp(-Math.max(0, t - lastT) / 0.9));
    lastT = t;
    const fx = Math.sin(t * w) * amp;
    const fy = Math.sin(t * w * 1.7 + 1) * amp * 0.6;
    for (let i = 0; i < homes.length; i++) {
      const h = homes[i];
      if (together.has(i)) {
        targets[i].x = h.x + fx;
        targets[i].y = h.y + fy;
      } else {
        targets[i].x = h.x + Math.sin(t * h.fr + h.ph) * noise;
        targets[i].y = h.y + Math.cos(t * h.fr * 0.8 + h.ph2) * noise;
      }
    }
  };
  animate(0);
  const update = (opt) => {
    ampTarget = ampOf(opt);
  };
  return { targets, spacing: Math.sqrt(ctx.width * ctx.height / Math.max(1, ctx.count)), animate, update };
});
registerFormation("pair", (ctx, o) => {
  const L = layout(ctx, o);
  const d = (o.distance != null ? o.distance : 0.16) * ctx.width;
  const interval = (o.interval || 600) / 1e3;
  const mode = o.mode || "flash";
  const targets = [];
  for (let i = 0; i < ctx.count; i++) targets.push({ x: L.cx + (i % 2 ? d : -d), y: L.cy, alpha: 1 });
  const animate = (t) => {
    if (mode === "move") {
      const phase = t / (interval * 2) % 1;
      const tri = phase < 0.5 ? phase * 2 : 2 - phase * 2;
      const x = L.cx - d + 2 * d * easeInOut(tri);
      for (const tg of targets) {
        tg.x = x;
        tg.alpha = 1;
      }
    } else {
      const on = Math.floor(t / interval) % 2;
      for (let i = 0; i < targets.length; i++) {
        if (ctx.reducedMotion) {
          const s = 0.5 + 0.5 * Math.cos(t / interval * Math.PI + i % 2 * Math.PI);
          targets[i].alpha = s;
        } else {
          targets[i].alpha = i % 2 === on ? 1 : 0;
        }
      }
    }
  };
  animate(0);
  return { targets, spacing: d, animate };
});

// src/engine.js
var defaults = {
  count: 40,
  glyphs: ["circle", "square", "triangle"],
  size: [14, 34],
  // px: number, [min, max], or 'auto' (fit formation spacing)
  autoSize: 0.75,
  // with size: 'auto', glyph size as a fraction of spacing
  speed: 1,
  // motion multiplier
  morph: [700, 1400],
  // ms for one glyph-to-glyph morph
  hold: [600, 2400],
  // ms a glyph rests before morphing again
  spin: 0.25,
  // max rotation, radians per second
  palette: "ink",
  // palette name or array of CSS colours
  colorCount: null,
  // use only the first N palette colours (null = all)
  formation: "drift",
  // name, { type, ...options } or function
  figure: null,
  // { shape, color, alpha, scale, x, y } drawn behind particles
  opacity: 1,
  style: "fill",
  // 'fill' | 'stroke'
  lineWidth: 1.5,
  jitter: 2,
  // px of idle wobble around formation targets
  background: null,
  // CSS colour painted every frame; null = transparent
  inset: 0,
  // keep formations clear of overlaid text: px, {top,right,bottom,left}, or (w, h) => either
  transition: 1200,
  // ms: how quickly size, colour and speed changes settle
  density: 1,
  // global multiplier on count (sequences leave it alone)
  tempo: 1,
  // global multiplier on all motion and morph timing
  seed: void 0,
  // same seed -> same animation
  reducedMotion: "auto",
  // 'auto' follows prefers-reduced-motion
  pauseWhenHidden: true,
  // stop drawing when offscreen or the tab is hidden
  pixelRatio: void 0,
  // defaults to devicePixelRatio, capped at 2
  maxCount: 1500
};
var FIGURE_POINTS = 256;
var raf = typeof requestAnimationFrame === "function" ? (fn) => requestAnimationFrame(fn) : (fn) => setTimeout(() => fn(Date.now()), 16);
var caf = typeof cancelAnimationFrame === "function" ? (id) => cancelAnimationFrame(id) : (id) => clearTimeout(id);
function resolveTarget(target) {
  if (typeof target === "string") {
    const el = document.querySelector(target);
    if (!el) throw new Error('gestalt-morph: no element matches "' + target + '"');
    target = el;
  }
  if (!target) throw new Error("gestalt-morph: createMorph needs a canvas or container element");
  if (target.getContext) return { canvas: target, owned: false };
  const canvas = document.createElement("canvas");
  canvas.style.cssText = "display:block;width:100%;height:100%";
  canvas.setAttribute("aria-hidden", "true");
  target.appendChild(canvas);
  return { canvas, owned: true };
}
function createMorph(target, options = {}) {
  const { canvas, owned } = resolveTarget(target);
  const ctx = canvas.getContext("2d");
  const opts = { ...defaults, ...options };
  const rng = createRng(opts.seed);
  const events = createEmitter();
  if (!owned) {
    const r = canvas.getBoundingClientRect();
    if (Math.round(r.width) === canvas.width && Math.round(r.height) === canvas.height) {
      if (!canvas.style.width) canvas.style.width = r.width + "px";
      if (!canvas.style.height) canvas.style.height = r.height + "px";
    }
  }
  let width = 0, height = 0, dpr = 1;
  const area = { x: 0, y: 0, w: 1, h: 1 };
  function computeArea() {
    let i = typeof opts.inset === "function" ? opts.inset(width, height) : opts.inset;
    if (typeof i === "number") i = { top: i, right: i, bottom: i, left: i };
    i = i || {};
    const t = i.top || 0, r = i.right || 0, b = i.bottom || 0, l = i.left || 0;
    area.x = l;
    area.y = t;
    area.w = Math.max(40, width - l - r);
    area.h = Math.max(40, height - t - b);
  }
  let clock = 0;
  let palette = [];
  let glyphList = [];
  let sizeRange = null;
  let formation = { targets: null, spacing: 30 };
  let formationFn = null;
  let formationTime = 0;
  let motion = 1;
  let reduced = false;
  let speedNow = opts.speed;
  let nextId = 0;
  const particles = [];
  const figure = {
    pts: null,
    from: null,
    to: null,
    start: 0,
    dur: 1400,
    color: [0, 0, 0, 0],
    colorTarget: [0, 0, 0, 0],
    alpha: 0,
    alphaTarget: 0,
    spec: null
  };
  function makeParticle(parent) {
    const p = {
      id: nextId++,
      x: parent ? parent.x + rng.range(-2, 2) : area.x + rng.range(0.1, 0.9) * area.w,
      y: parent ? parent.y + rng.range(-2, 2) : area.y + rng.range(0.1, 0.9) * area.h,
      vx: parent ? parent.vx + rng.range(-30, 30) : 0,
      vy: parent ? parent.vy + rng.range(-30, 30) : 0,
      dir: rng.range(0, TAU),
      // a child starts in its parent's colour, then eases into its own
      colorIndex: rng.int(1e6),
      r1: rng(),
      r2: rng(),
      r3: rng(),
      ph: rng.range(0, TAU),
      size: parent ? 0 : 0,
      alpha: parent ? parent.alpha : 0,
      rot: parent ? parent.rot : rng.range(0, TAU),
      spin: rng.range(-1, 1),
      target: -1,
      dying: false,
      mergeInto: null,
      gName: null,
      gFrom: null,
      gTo: null,
      gStart: 0,
      gDur: 1,
      gNext: 0,
      pts: new Float32Array(GLYPH_POINTS * 2),
      color: null
    };
    if (parent) {
      p.pts.set(parent.pts);
      p.gName = parent.gName;
      p.gTo = parent.gTo;
      p.color = parent.color.slice();
    } else {
      p.gName = rng.pick(glyphList);
      p.gTo = getGlyph(p.gName);
      p.pts.set(p.gTo);
      p.color = colorTargetFor(p, null).slice();
    }
    p.gFrom = p.gTo;
    p.gNext = clock + rng.inRange(scaledHold());
    return p;
  }
  function live() {
    return particles.filter((p) => !p.dying);
  }
  function setPopulation(n, fresh) {
    n = clamp(Math.round(n), 0, opts.maxCount);
    let alive = live();
    for (const p of particles) {
      if (alive.length >= n) break;
      if (p.dying) {
        p.dying = false;
        p.mergeInto = null;
        alive.push(p);
      }
    }
    while (alive.length < n) {
      const parent = !fresh && alive.length ? alive[rng.int(alive.length)] : null;
      const child = makeParticle(parent);
      particles.push(child);
      alive.push(child);
    }
    if (alive.length > n) {
      const doomed = alive.slice();
      for (let i = doomed.length - 1; i > 0; i--) {
        const j = rng.int(i + 1);
        [doomed[i], doomed[j]] = [doomed[j], doomed[i]];
      }
      const survivors = doomed.slice(0, n);
      for (const p of doomed.slice(n)) {
        p.dying = true;
        p.target = -1;
        p.mergeInto = nearest(p, survivors);
      }
    }
  }
  function nearest(p, list) {
    let best = null, bd = Infinity;
    for (const q of list) {
      const d = (q.x - p.x) ** 2 + (q.y - p.y) ** 2;
      if (d < bd) {
        bd = d;
        best = q;
      }
    }
    return best;
  }
  function buildFormation() {
    const alive = live();
    const { fn, opts: fopts } = resolveFormation(opts.formation);
    formationFn = fn;
    computeArea();
    formation = fn({ count: alive.length, width: area.w, height: area.h, rng, reducedMotion: reduced }, fopts) || {};
    if (!formation.spacing) formation.spacing = 30;
    formation.color = typeof fopts.color === "number" ? fopts.color : null;
    formationTime = 0;
    const targets = formation.targets;
    if (!targets) {
      for (const p of alive) {
        p.target = -1;
        p.dir = Math.atan2(p.vy, p.vx) || rng.range(0, TAU);
      }
      return;
    }
    match(alive, targets);
  }
  function match(alive, targets) {
    const n = alive.length, m = targets.length;
    for (const p of alive) p.target = -1;
    if (!n || !m) return;
    const used = new Uint8Array(m);
    if (n * m <= 25e4) {
      const pairs = new Float64Array(n * m);
      const idx = new Uint32Array(n * m);
      for (let i = 0; i < n; i++) {
        for (let j = 0; j < m; j++) {
          const k = i * m + j;
          pairs[k] = (alive[i].x - area.x - targets[j].x) ** 2 + (alive[i].y - area.y - targets[j].y) ** 2;
          idx[k] = k;
        }
      }
      idx.sort((a, b) => pairs[a] - pairs[b]);
      let left = Math.min(n, m);
      for (let q = 0; q < idx.length && left; q++) {
        const i = idx[q] / m | 0, j = idx[q] % m;
        if (alive[i].target === -1 && !used[j]) {
          alive[i].target = j;
          used[j] = 1;
          left--;
        }
      }
    } else {
      for (let j = 0; j < m; j++) {
        let best = -1, bd = Infinity;
        for (let i = 0; i < n; i++) {
          if (alive[i].target !== -1) continue;
          const d = (alive[i].x - area.x - targets[j].x) ** 2 + (alive[i].y - area.y - targets[j].y) ** 2;
          if (d < bd) {
            bd = d;
            best = i;
          }
        }
        if (best >= 0) alive[best].target = j;
      }
    }
  }
  function paletteIndex(i) {
    const len = palette.length;
    const k = opts.colorCount ? Math.min(len, Math.max(1, opts.colorCount)) : len;
    return i % k;
  }
  function colorTargetFor(p, tgt) {
    if (tgt && tgt.color != null) return palette[tgt.color % palette.length];
    if (formation.color != null && !p.dying) return palette[formation.color % palette.length];
    return palette[paletteIndex(p.colorIndex)];
  }
  function sizeTargetFor(p) {
    if (p.dying) return 0;
    let s;
    if (!sizeRange) s = formation.spacing * opts.autoSize * (0.83 + 0.34 * p.r2);
    else s = sizeRange[0] + (sizeRange[1] - sizeRange[0]) * p.r2;
    return s * (1 + 0.05 * Math.sin(clock * 11e-4 * (0.6 + p.r3) + p.ph));
  }
  function scaledMorph() {
    const f = reduced ? 1.6 : 1;
    return [opts.morph[0] * f, opts.morph[1] * f];
  }
  function scaledHold() {
    const f = reduced ? 1.6 : 1;
    return [opts.hold[0] * f, opts.hold[1] * f];
  }
  function startMorph(p, name) {
    const to = alignTo(p.pts, getGlyph(name));
    p.gFrom = p.pts.slice();
    p.gTo = to;
    p.gName = name;
    p.gStart = clock;
    p.gDone = false;
    p.gDur = Math.max(1, rng.inRange(scaledMorph()));
    p.gNext = p.gStart + p.gDur + rng.inRange(scaledHold());
  }
  function pickGlyph(current) {
    if (glyphList.length === 1) return glyphList[0];
    let g;
    do {
      g = rng.pick(glyphList);
    } while (g === current);
    return g;
  }
  function applyOptions(next, initial) {
    const changed = (k) => initial || k in next;
    Object.assign(opts, next);
    if (changed("morph")) opts.morph = toRange(opts.morph, defaults.morph);
    if (changed("hold")) opts.hold = toRange(opts.hold, defaults.hold);
    if (changed("size")) sizeRange = opts.size === "auto" ? null : toRange(opts.size, defaults.size);
    if (changed("palette") || changed("colorCount")) palette = resolvePalette(opts.palette);
    if (changed("glyphs")) {
      const list = (Array.isArray(opts.glyphs) ? opts.glyphs : [opts.glyphs]).filter(Boolean);
      list.forEach(getGlyph);
      glyphList = list.length ? list : ["circle"];
      if (!initial) {
        for (const p of particles) {
          if (!glyphList.includes(p.gName) || glyphList.length === 1) {
            p.gNext = clock + rng.range(0, 700);
            p.forceGlyph = glyphList.includes(p.gName) ? null : true;
          }
        }
      }
    }
    if (changed("figure")) setFigure(opts.figure);
    else if (changed("palette") && figure.spec && opts.figure) setFigure(opts.figure);
    const popChanged = changed("count") || changed("density");
    if (!initial && popChanged) setPopulation(opts.count * opts.density);
    if (!initial && changed("inset") && !popChanged && !changed("formation")) buildFormation();
    if (!initial && (popChanged || changed("formation"))) {
      const next2 = resolveFormation(opts.formation);
      if (!popChanged && next2.fn === formationFn && formation.update) {
        formation.update(next2.opts);
        formation.color = typeof next2.opts.color === "number" ? next2.opts.color : null;
      } else {
        buildFormation();
      }
    }
  }
  function setFigure(spec) {
    if (!spec) {
      figure.alphaTarget = 0;
      figure.spec = figure.spec ? { ...figure.spec } : null;
      return;
    }
    if (typeof spec === "string") spec = { shape: spec };
    const outline = resample(getOutline(spec.shape || "circle"), FIGURE_POINTS);
    if (!figure.pts) {
      figure.pts = outline.slice();
      figure.from = figure.to = outline;
    } else if (!figure.spec || figure.spec.shape !== spec.shape) {
      figure.from = figure.pts.slice();
      figure.to = alignTo(figure.from, outline);
      figure.start = clock;
    }
    figure.spec = spec;
    figure.alphaTarget = spec.alpha != null ? spec.alpha : 1;
    const c = spec.color != null ? spec.color : 0;
    figure.colorTarget = typeof c === "number" ? palette[c % palette.length].slice() : toOklch(c);
    if (figure.alpha === 0) figure.color = figure.colorTarget.slice();
  }
  function step(dtMs) {
    const dt = dtMs * opts.tempo;
    clock += dt;
    formationTime += dt / 1e3;
    const tau = opts.transition / 3;
    speedNow += (opts.speed - speedNow) * approach(dtMs, tau);
    const sp = speedNow * opts.tempo * motion;
    const dts = dtMs / 1e3;
    const targets = formation.targets;
    if (formation.animate && targets) formation.animate(formationTime, targets);
    const settle = (formation.settle || 1.4) / Math.max(0.05, sp);
    const k = (TAU / settle) ** 2;
    const damp = 2 * 0.9 * Math.sqrt(k);
    const flashing = targets && targets.some((t) => t.alpha != null);
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      const tgt = p.target >= 0 && targets ? targets[p.target] : null;
      if (p.dying && p.mergeInto) {
        const q = p.mergeInto;
        p.vx += ((q.x - p.x) * 40 - p.vx * 12) * dts;
        p.vy += ((q.y - p.y) * 40 - p.vy * 12) * dts;
      } else if (tgt) {
        const j = opts.jitter * motion;
        const tx = area.x + tgt.x + Math.sin(clock * 9e-4 * (0.5 + p.r1) + p.ph) * j;
        const ty = area.y + tgt.y + Math.cos(clock * 7e-4 * (0.5 + p.r3) + p.ph) * j;
        p.vx += (k * (tx - p.x) - damp * p.vx) * dts;
        p.vy += (k * (ty - p.y) - damp * p.vy) * dts;
      } else {
        p.dir += rng.range(-1, 1) * 1.8 * dts;
        const v = 42 * sp * (0.6 + 0.8 * p.r1);
        const f = approach(dtMs, 600);
        p.vx += (Math.cos(p.dir) * v - p.vx) * f;
        p.vy += (Math.sin(p.dir) * v - p.vy) * f;
      }
      p.x += p.vx * dts;
      p.y += p.vy * dts;
      if (!tgt && !p.dying) {
        const r = p.size / 2;
        if (p.x < area.x + r && p.vx < 0) {
          p.vx = -p.vx;
          p.dir = Math.PI - p.dir;
        }
        if (p.x > area.x + area.w - r && p.vx > 0) {
          p.vx = -p.vx;
          p.dir = Math.PI - p.dir;
        }
        if (p.y < area.y + r && p.vy < 0) {
          p.vy = -p.vy;
          p.dir = -p.dir;
        }
        if (p.y > area.y + area.h - r && p.vy > 0) {
          p.vy = -p.vy;
          p.dir = -p.dir;
        }
      }
      if (clock >= p.gNext && (glyphList.length > 1 || p.gName !== glyphList[0] || p.forceGlyph)) {
        const name = p.forceGlyph || !glyphList.includes(p.gName) ? rng.pick(glyphList) : pickGlyph(p.gName);
        p.forceGlyph = null;
        if (name !== p.gName || glyphList.length > 1) startMorph(p, name);
        else p.gNext = clock + rng.inRange(scaledHold());
      }
      const gt = (clock - p.gStart) / p.gDur;
      if (gt < 1) {
        lerpInto(p.pts, p.gFrom, p.gTo, easeInOut(gt));
        p.gDone = false;
      } else if (!p.gDone) {
        p.pts.set(p.gTo);
        p.gDone = true;
      }
      p.rot += p.spin * opts.spin * motion * (reduced ? 0.2 : 1) * (dt / 1e3);
      const sizeT = sizeTargetFor(p);
      p.size += (sizeT - p.size) * approach(dtMs, p.dying ? 180 : tau);
      mixOklch(p.color, p.color, colorTargetFor(p, tgt), approach(dtMs, tau));
      const alphaT = p.dying ? 0 : opts.opacity * (tgt && tgt.alpha != null ? tgt.alpha : 1);
      p.alpha += (alphaT - p.alpha) * approach(dtMs, flashing ? 25 : tau);
      if (p.dying && p.size < 0.4) particles.splice(i, 1);
    }
    if (figure.pts) {
      const ft = (clock - figure.start) / figure.dur;
      if (ft < 1) lerpInto(figure.pts, figure.from, figure.to, easeInOut(ft));
      else figure.pts.set(figure.to);
      figure.alpha += (figure.alphaTarget - figure.alpha) * approach(dtMs, tau);
      mixOklch(figure.color, figure.color, figure.colorTarget, approach(dtMs, tau));
    }
  }
  function draw() {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (opts.background) {
      ctx.fillStyle = opts.background;
      ctx.fillRect(0, 0, width, height);
    } else {
      ctx.clearRect(0, 0, width, height);
    }
    if (figure.pts && figure.alpha > 3e-3) {
      const s = figure.spec || {};
      const m = Math.min(area.w, area.h);
      const pts = place(figure.pts, area.x + area.w * (0.5 + (s.x || 0)), area.y + area.h * (0.5 + (s.y || 0)), m * (s.scale != null ? s.scale : 0.38));
      ctx.beginPath();
      ctx.moveTo(pts[0], pts[1]);
      for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]);
      ctx.closePath();
      ctx.fillStyle = oklchToCss(figure.color, figure.alpha);
      ctx.fill();
    }
    const stroke = opts.style === "stroke";
    if (stroke) ctx.lineWidth = opts.lineWidth;
    ctx.lineJoin = "round";
    for (const p of particles) {
      if (p.alpha < 4e-3 || p.size < 0.3) continue;
      const half = p.size / 2;
      const c = Math.cos(p.rot) * half, s = Math.sin(p.rot) * half;
      const g = p.pts;
      ctx.beginPath();
      ctx.moveTo(p.x + g[0] * c - g[1] * s, p.y + g[0] * s + g[1] * c);
      for (let i = 2; i < g.length; i += 2) {
        ctx.lineTo(p.x + g[i] * c - g[i + 1] * s, p.y + g[i] * s + g[i + 1] * c);
      }
      ctx.closePath();
      const css = oklchToCss(p.color, p.alpha);
      if (stroke) {
        ctx.strokeStyle = css;
        ctx.stroke();
      } else {
        ctx.fillStyle = css;
        ctx.fill();
      }
    }
  }
  let rafId = 0;
  let last = 0;
  let paused = false;
  let visible = true;
  let destroyed = false;
  const cleanups = [];
  function resize() {
    const r = canvas.getBoundingClientRect();
    const w = Math.max(1, r.width), h = Math.max(1, r.height);
    const ratio = Math.min(opts.pixelRatio || typeof window !== "undefined" && window.devicePixelRatio || 1, opts.pixelRatio || 2);
    const changed = Math.abs(w - width) > 0.5 || Math.abs(h - height) > 0.5;
    if (changed || ratio !== dpr) {
      width = w;
      height = h;
      dpr = ratio;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      computeArea();
      if (changed && particles.length) buildFormation();
      events.emit("resize", { width, height });
      if (paused || !visible) draw();
    }
  }
  function frame(now) {
    rafId = 0;
    if (destroyed) return;
    const dt = last ? Math.min(50, now - last) : 16;
    last = now;
    step(dt);
    instance._tick && instance._tick(dt);
    draw();
    schedule();
  }
  function schedule() {
    if (!rafId && !paused && visible && !destroyed) {
      rafId = raf(frame);
    }
    if ((paused || !visible) && rafId) {
      caf(rafId);
      rafId = 0;
    }
    if (!rafId) last = 0;
  }
  function setReduced(on) {
    reduced = on;
    motion = on ? 0.35 : 1;
  }
  applyOptions({}, true);
  if (opts.reducedMotion === "auto" && typeof matchMedia === "function") {
    const mq = matchMedia("(prefers-reduced-motion: reduce)");
    setReduced(mq.matches);
    const onChange = () => {
      setReduced(mq.matches);
      buildFormation();
    };
    mq.addEventListener && mq.addEventListener("change", onChange);
    cleanups.push(() => mq.removeEventListener && mq.removeEventListener("change", onChange));
  } else {
    setReduced(opts.reducedMotion === true);
  }
  resize();
  setPopulation(opts.count * opts.density, true);
  buildFormation();
  if (typeof ResizeObserver === "function") {
    const ro = new ResizeObserver(() => resize());
    ro.observe(canvas);
    cleanups.push(() => ro.disconnect());
  } else if (typeof window !== "undefined") {
    window.addEventListener("resize", resize);
    cleanups.push(() => window.removeEventListener("resize", resize));
  }
  if (opts.pauseWhenHidden) {
    let onScreen = true;
    const update = () => {
      visible = onScreen && !(typeof document !== "undefined" && document.hidden);
      schedule();
    };
    if (typeof IntersectionObserver === "function") {
      const io = new IntersectionObserver((entries) => {
        onScreen = entries[entries.length - 1].isIntersecting;
        update();
      });
      io.observe(canvas);
      cleanups.push(() => io.disconnect());
    }
    if (typeof document !== "undefined") {
      document.addEventListener("visibilitychange", update);
      cleanups.push(() => document.removeEventListener("visibilitychange", update));
    }
  }
  const instance = {
    canvas,
    /** Change any option; differences are eased, never snapped. */
    set(next) {
      if (destroyed) return instance;
      applyOptions(next || {}, false);
      events.emit("set", next);
      return instance;
    },
    get options() {
      return { ...opts };
    },
    get count() {
      return live().length;
    },
    /** Read-only snapshot of live particles: { id, x, y, size, glyph, alpha }. */
    get particles() {
      return live().map((p) => ({ id: p.id, x: p.x, y: p.y, size: p.size, glyph: p.gName, alpha: p.alpha, color: oklchToCss(p.color) }));
    },
    get paused() {
      return paused;
    },
    get reducedMotion() {
      return reduced;
    },
    pause() {
      paused = true;
      schedule();
      events.emit("pause");
      return instance;
    },
    resume() {
      paused = false;
      schedule();
      events.emit("resume");
      return instance;
    },
    /** Recompute size, e.g. after the container was shown. Usually automatic. */
    resize() {
      resize();
      return instance;
    },
    /** Advance and draw a single frame manually (useful for tests, exports). */
    tick(dtMs = 16) {
      step(dtMs);
      instance._tick && instance._tick(dtMs);
      draw();
      return instance;
    },
    on: events.on,
    off: events.off,
    destroy() {
      if (destroyed) return;
      destroyed = true;
      if (rafId) caf(rafId);
      cleanups.forEach((fn) => fn());
      events.emit("destroy");
      events.clear();
      if (owned) canvas.remove();
      else ctx.clearRect(0, 0, canvas.width, canvas.height);
    },
    _events: events,
    _rng: rng
  };
  schedule();
  return instance;
}

// src/sequencer.js
function attachSequencer(instance) {
  const events = instance._events;
  const rng = instance._rng;
  let seq = null;
  let index = -1;
  let scene = null;
  let elapsed = 0;
  let keyIndex = 0;
  let loop = true;
  let playing = false;
  function normalise(sequence) {
    if (typeof sequence === "function") return { get: sequence, length: Infinity, base: null, loop: true };
    if (Array.isArray(sequence)) sequence = { scenes: sequence };
    const scenes = sequence.scenes || [];
    return {
      get: (i) => scenes[i],
      length: scenes.length,
      base: sequence.base || null,
      loop: sequence.loop !== false
    };
  }
  function enter(i) {
    if (!seq) return;
    if (seq.length !== Infinity) i = (i % seq.length + seq.length) % seq.length;
    else i = Math.max(0, i);
    index = i;
    scene = seq.get(i, rng) || {};
    elapsed = 0;
    keyIndex = 0;
    scene._keys = (scene.keys || []).slice().sort((a, b) => a.at - b.at);
    instance.set({ ...seq.base || {}, ...scene.set || {} });
    events.emit("scene", info());
  }
  function info() {
    return {
      index,
      total: seq ? seq.length : 0,
      name: scene && scene.name,
      caption: scene && scene.caption,
      duration: scene && scene.duration,
      elapsed,
      progress: scene && scene.duration ? Math.min(1, elapsed / scene.duration) : 0,
      scene
    };
  }
  instance._tick = (dt) => {
    if (!playing || !scene) return;
    elapsed += dt * (instance.options.tempo || 1);
    const keys = scene._keys;
    while (keyIndex < keys.length && keys[keyIndex].at <= elapsed) {
      instance.set(keys[keyIndex].set || {});
      events.emit("key", { ...info(), key: keys[keyIndex] });
      keyIndex++;
    }
    if (scene.duration && elapsed >= scene.duration) {
      if (index + 1 >= seq.length && !loop) {
        playing = false;
        events.emit("end", info());
      } else {
        enter(index + 1);
      }
    }
  };
  instance.play = (sequence, options = {}) => {
    seq = normalise(sequence);
    loop = options.loop != null ? options.loop : seq.loop;
    playing = true;
    enter(options.start || 0);
    return instance;
  };
  instance.stop = () => {
    playing = false;
    return instance;
  };
  instance.next = () => {
    if (seq) {
      playing = true;
      enter(index + 1);
    }
    return instance;
  };
  instance.prev = () => {
    if (seq) {
      playing = true;
      enter(index - 1);
    }
    return instance;
  };
  instance.goTo = (i) => {
    if (seq) {
      playing = true;
      enter(i);
    }
    return instance;
  };
  Object.defineProperty(instance, "scene", { get: () => seq ? info() : null, enumerable: true });
  Object.defineProperty(instance, "playing", { get: () => playing, enumerable: true });
  return instance;
}

// src/sequences/drift.js
var DEFAULTS = {
  interval: [6e3, 1e4],
  count: [20, 110],
  speed: [0.4, 1.8],
  glyphs: ["circle", "square", "triangle", "star", "heart", "polygon:6", "lens", "cross", "blob"],
  shapes: ["circle", "heart", "triangle", "star", "polygon:6", "blob:3", "lens"],
  formations: ["drift", "clusters", "ring", "grid", "fate", "outline", "fill"],
  colorCount: [1, 4]
};
function drift(options = {}) {
  const o = { ...DEFAULTS, ...options };
  return (i, rng) => {
    const pickRange = (r) => Array.isArray(r) ? rng.range(r[0], r[1]) : r;
    const type = rng.pick(o.formations);
    let formation = type;
    let size;
    if (type === "outline") {
      formation = { type, shape: rng.pick(o.shapes), gaps: rng() < 0.5 ? rng.int(4) + 2 : 0, gapSize: 0.08 };
      size = "auto";
    } else if (type === "fill") {
      formation = { type, shape: rng.pick(o.shapes) };
      size = "auto";
    } else if (type === "clusters") {
      formation = { type, groups: 2 + rng.int(3) };
      size = [8, 20];
    } else if (type === "grid") {
      formation = { type, pattern: rng.pick(["columns", "rows", "checker", "rings", "none"]) };
      size = "auto";
    } else {
      size = [10, 34];
    }
    const nGlyphs = 1 + rng.int(3);
    const glyphs = [];
    while (glyphs.length < nGlyphs) {
      const g = rng.pick(o.glyphs);
      if (!glyphs.includes(g)) glyphs.push(g);
    }
    const duration = pickRange(o.interval);
    const count = Math.round(pickRange(o.count));
    return {
      name: "drift",
      duration,
      set: {
        formation,
        size,
        glyphs,
        count,
        speed: pickRange(o.speed),
        colorCount: Math.round(pickRange(o.colorCount))
      },
      keys: [
        { at: duration * 0.5, set: { count: Math.max(1, Math.round(count * rng.range(0.6, 1.5))), speed: pickRange(o.speed) } }
      ]
    };
  };
}

// src/sequences/gestalt.js
var BASE = {
  figure: null,
  opacity: 1,
  style: "fill",
  spin: 0.25,
  jitter: 2,
  speed: 1,
  morph: [700, 1400],
  hold: [600, 2400],
  autoSize: 0.75,
  colorCount: null
};
function gestalt(options = {}) {
  const pace = options.pace || 1;
  const T = (ms) => Math.round(ms * pace);
  const scenes = [
    {
      name: "Apparent motion",
      cite: "Wertheimer, 1912",
      caption: "Two dots blink in turn and you see one dot jumping between them. The movement is not there; you supply it. This illusion is where Gestalt psychology began.",
      duration: T(14e3),
      set: {
        count: 2,
        glyphs: "circle",
        size: 26,
        spin: 0,
        colorCount: 1,
        formation: { type: "pair", mode: "flash", interval: 520 }
      },
      keys: [
        { at: T(8e3), set: { count: 1, formation: { type: "pair", mode: "move", interval: 520 } } }
      ]
    },
    {
      name: "Proximity",
      cite: "Wertheimer, 1923",
      caption: "Things that sit close together read as one group. The number of shapes keeps rising and falling and their forms keep changing, yet there are always three groups.",
      duration: T(15e3),
      set: {
        count: 90,
        glyphs: ["circle", "square", "triangle"],
        size: [9, 16],
        colorCount: 1,
        formation: { type: "clusters", groups: 3 }
      },
      keys: [
        { at: T(4e3), set: { count: 150, speed: 1.4 } },
        { at: T(8e3), set: { count: 60, glyphs: ["star", "lens"], speed: 0.7 } },
        { at: T(11500), set: { count: 120, glyphs: ["circle", "polygon:6"] } }
      ]
    },
    {
      name: "Similarity",
      cite: "Wertheimer, 1923",
      caption: "Things that look alike group together. The dots never move; only their colour changes. Columns become rows, then rings, while every dot keeps changing shape.",
      duration: T(15e3),
      set: {
        count: 108,
        glyphs: ["circle", "square"],
        size: "auto",
        autoSize: 0.38,
        spin: 0.1,
        colorCount: 2,
        formation: { type: "grid", pattern: "columns", colors: 2 }
      },
      keys: [
        { at: T(5e3), set: { formation: { type: "grid", pattern: "rows", colors: 2 } } },
        { at: T(1e4), set: { formation: { type: "grid", pattern: "rings", colors: 2 } } }
      ]
    },
    {
      name: "Common fate",
      cite: "Wertheimer, 1923",
      caption: "Dots that move together read as one object. Nothing else marks them out, and when they stop they disappear back into the crowd.",
      duration: T(16e3),
      set: {
        count: 150,
        glyphs: "circle",
        size: [6, 9],
        spin: 0,
        colorCount: 1,
        formation: { type: "fate", fraction: 0.26, amplitude: 0 }
      },
      keys: [
        { at: T(2500), set: { formation: { type: "fate", fraction: 0.26, amplitude: 0.14 } } },
        { at: T(11500), set: { formation: { type: "fate", fraction: 0.26, amplitude: 0 } } }
      ]
    },
    {
      name: "Closure",
      cite: "Koffka, 1935",
      caption: "The outline has gaps, and you see a whole triangle anyway. Its parts turn from dots into stars and then hexagons, and it is still the same triangle.",
      duration: T(16e3),
      set: {
        count: 54,
        glyphs: "circle",
        size: "auto",
        autoSize: 0.7,
        colorCount: 1,
        formation: { type: "outline", shape: "triangle", gaps: 3, gapSize: 0.16, scale: 0.32 }
      },
      keys: [
        { at: T(5e3), set: { glyphs: "star", spin: 0.5 } },
        { at: T(9e3), set: { glyphs: ["polygon:6", "lens"], colorCount: 3, spin: 0.25 } },
        { at: T(12e3), set: { count: 36, formation: { type: "outline", shape: "triangle", gaps: 3, gapSize: 0.24, scale: 0.32 } } }
      ]
    },
    {
      name: "Whole and parts",
      cite: "Navon, 1977",
      caption: "A heart made of triangles. The parts change shape, colour and number, and you still see a heart. When the whole changes, the same parts carry over into the new figure.",
      duration: T(17e3),
      set: {
        count: 170,
        glyphs: "triangle",
        size: "auto",
        autoSize: 0.72,
        colorCount: 1,
        formation: { type: "fill", shape: "heart", scale: 0.32 }
      },
      keys: [
        { at: T(4e3), set: { glyphs: ["circle", "square"], colorCount: 3 } },
        { at: T(7500), set: { count: 240 } },
        { at: T(11e3), set: { formation: { type: "fill", shape: "face", scale: 0.34 }, glyphs: "triangle" } },
        { at: T(14500), set: { count: 150 } }
      ]
    },
    {
      name: "Figure and ground",
      cite: "Rubin, 1915",
      caption: "A vase, or two faces. The same edge can belong to only one of them at a time, so your perception flips between the two.",
      duration: T(17e3),
      set: {
        count: 260,
        glyphs: "circle",
        size: "auto",
        autoSize: 0.9,
        spin: 0,
        jitter: 0.5,
        opacity: 0.18,
        colorCount: 1,
        formation: { type: "fill", shape: "vase", invert: true, scale: 0.37, color: 1 },
        figure: { shape: "vase", color: 0, alpha: 0.92, scale: 0.37 }
      },
      keys: [
        { at: T(6e3), set: { opacity: 1, figure: { shape: "vase", color: 0, alpha: 0.06, scale: 0.37 } } },
        { at: T(11500), set: { opacity: 0.18, figure: { shape: "vase", color: 0, alpha: 0.92, scale: 0.37 } } }
      ]
    }
  ];
  return { base: { ...BASE }, scenes, loop: true };
}

// src/index.js
var version = "2.0.0";
var sequences = { gestalt, drift };
function registerSequence(name, factory) {
  sequences[name] = factory;
}
function resolveSequence(spec) {
  if (typeof spec === "string") {
    if (!sequences[spec]) throw new Error('gestalt-morph: unknown sequence "' + spec + '"');
    return sequences[spec]();
  }
  return spec;
}
function createMorph2(target, options = {}) {
  const { sequence, autoplay, ...rest } = options;
  const m = attachSequencer(createMorph(target, rest));
  if (sequence) m.play(resolveSequence(sequence));
  else if (autoplay) m.play(drift(autoplay === true ? {} : autoplay));
  return m;
}
