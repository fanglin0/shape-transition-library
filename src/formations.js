// Formations: the global arrangement particles settle into.
//
// A formation is a function (ctx, options) -> {
//   targets:  [{ x, y, color?, alpha? }] | null   (null = particles roam freely)
//   spacing?: typical distance between neighbours, used by size: 'auto'
//   animate?: (seconds, targets) => void          (moves targets every frame)
// }
// ctx = { count, width, height, rng, reducedMotion }
//
// `color` on a target is a palette index that overrides the particle's own
// colour while the formation is active. `alpha` multiplies its opacity.

import { TAU, easeInOut } from './util.js';
import { getOutline } from './shapes.js';
import { place, resample, perimeter, bounds, pointInPolygon } from './geometry.js';

const registry = new Map();

export function registerFormation(name, fn) {
  registry.set(name, fn);
}

export function formationNames() {
  return [...registry.keys()];
}

// Accepts 'name', { type: 'name', ...opts } or a function.
export function resolveFormation(spec) {
  if (spec == null) spec = 'drift';
  if (typeof spec === 'function') return { fn: spec, opts: {} };
  if (typeof spec === 'string') spec = { type: spec };
  const fn = registry.get(spec.type);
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

// --- free motion -----------------------------------------------------------

registerFormation('drift', () => ({ targets: null }));

registerFormation('scatter', (ctx, o) => {
  const margin = (o.margin != null ? o.margin : 0.08) * Math.min(ctx.width, ctx.height);
  const targets = [];
  for (let i = 0; i < ctx.count; i++) {
    targets.push({ x: ctx.rng.range(margin, ctx.width - margin), y: ctx.rng.range(margin, ctx.height - margin) });
  }
  return { targets, spacing: Math.sqrt((ctx.width * ctx.height) / Math.max(1, ctx.count)) };
});

// --- proximity ---------------------------------------------------------------

registerFormation('clusters', (ctx, o) => {
  const L = layout(ctx, o);
  const groups = Math.max(1, o.groups || 3);
  const ringR = L.min * (o.distance != null ? o.distance : 0.27);
  const gap = L.min * (o.density != null ? o.density : 0.035); // spacing inside a cluster
  const rot0 = ctx.rng.range(0, TAU);
  const per = [];
  for (let g = 0; g < groups; g++) per.push(Math.floor(ctx.count / groups) + (g < ctx.count % groups ? 1 : 0));
  const base = [];
  per.forEach((n, g) => {
    const r = gap * Math.sqrt(n) * 0.55;
    sunflower(n, 0, 0, r, ctx.rng.range(0, TAU)).forEach((p) => base.push({ g, dx: p.x, dy: p.y }));
  });
  const targets = base.map(() => ({ x: L.cx, y: L.cy }));
  const spin = ctx.reducedMotion ? 0 : (o.rotate != null ? o.rotate : 0.05);
  const animate = (t) => {
    for (let i = 0; i < base.length; i++) {
      const b = base[i];
      const a = rot0 + (b.g / groups) * TAU + t * spin;
      targets[i].x = L.cx + Math.cos(a) * (groups > 1 ? ringR : 0) + b.dx;
      targets[i].y = L.cy + Math.sin(a) * (groups > 1 ? ringR : 0) + b.dy;
    }
  };
  animate(0);
  return { targets, spacing: gap, animate };
});

registerFormation('ring', (ctx, o) => {
  const L = layout(ctx, o);
  const r = L.min * (o.radius != null ? o.radius : 0.36);
  const targets = [];
  for (let i = 0; i < ctx.count; i++) {
    const a = -Math.PI / 2 + (i / ctx.count) * TAU;
    targets.push({ x: L.cx + Math.cos(a) * r, y: L.cy + Math.sin(a) * r });
  }
  return { targets, spacing: (TAU * r) / Math.max(1, ctx.count) };
});

// --- similarity ----------------------------------------------------------------

// pattern decides each cell's palette index:
//   'none' (keep own colours), 'columns', 'rows', 'checker', 'diagonal', 'rings'
const PATTERNS = {
  columns: (c, r) => c,
  rows: (c, r) => r,
  checker: (c, r) => c + r,
  diagonal: (c, r) => Math.floor((c + r) / 2),
  rings: (c, r, cols, rows) => Math.floor(Math.max(Math.abs(c - (cols - 1) / 2), Math.abs(r - (rows - 1) / 2)))
};

registerFormation('grid', (ctx, o) => {
  const margin = (o.margin != null ? o.margin : 0.14) * Math.min(ctx.width, ctx.height);
  const w = ctx.width - margin * 2;
  const h = ctx.height - margin * 2;
  const cols = Math.max(1, Math.round(Math.sqrt((ctx.count * w) / h)));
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

// --- closure -----------------------------------------------------------------------

registerFormation('outline', (ctx, o) => {
  const L = layout(ctx, o);
  const path = place(getOutline(o.shape || 'circle'), L.cx, L.cy, L.scale, o.rotation || 0);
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

// --- figure / ground, global / local ---------------------------------------------

registerFormation('fill', (ctx, o) => {
  const L = layout(ctx, o);
  const shape = place(getOutline(o.shape || 'circle'), L.cx, L.cy, L.scale, o.rotation || 0);
  const b = bounds(shape);
  const pad = o.invert ? (o.pad != null ? o.pad : 0.45) * L.scale : 0;
  const box = { x0: b.minX - pad, x1: b.maxX + pad, y0: b.minY, y1: b.maxY };
  const inside = o.invert
    ? (x, y) => !pointInPolygon(x, y, shape)
    : (x, y) => pointInPolygon(x, y, shape);

  // candidate grid, then farthest-point sampling for even coverage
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
      if (dist[i] > farD) { farD = dist[i]; far = i; }
    }
    next = far;
  }
  // if the region could not hold everyone, double up
  while (targets.length < ctx.count) targets.push({ ...targets[targets.length % n] });
  const area = nc * step * step;
  return { targets, spacing: Math.sqrt(area / ctx.count) };
});

// --- common fate ---------------------------------------------------------------------

registerFormation('fate', (ctx, o) => {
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
  // the hidden group: the homes nearest a point, same density as the rest,
  // so only shared motion gives it away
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
  // amplitude can change in place; the shared motion eases in or out
  const update = (opt) => { ampTarget = ampOf(opt); };
  return { targets, spacing: Math.sqrt((ctx.width * ctx.height) / Math.max(1, ctx.count)), animate, update };
});

// --- apparent motion (phi phenomenon) --------------------------------------------------

registerFormation('pair', (ctx, o) => {
  const L = layout(ctx, o);
  const d = (o.distance != null ? o.distance : 0.16) * ctx.width;
  const interval = (o.interval || 600) / 1000;
  const mode = o.mode || 'flash';
  const targets = [];
  for (let i = 0; i < ctx.count; i++) targets.push({ x: L.cx + (i % 2 ? d : -d), y: L.cy, alpha: 1 });
  const animate = (t) => {
    if (mode === 'move') {
      const phase = (t / (interval * 2)) % 1;
      const tri = phase < 0.5 ? phase * 2 : 2 - phase * 2;
      const x = L.cx - d + 2 * d * easeInOut(tri);
      for (const tg of targets) { tg.x = x; tg.alpha = 1; }
    } else {
      const on = Math.floor(t / interval) % 2;
      for (let i = 0; i < targets.length; i++) {
        if (ctx.reducedMotion) {
          // soft cross-fade instead of flashing
          const s = 0.5 + 0.5 * Math.cos((t / interval) * Math.PI + (i % 2) * Math.PI);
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
