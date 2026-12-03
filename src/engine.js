// The engine: one canvas, a population of particles with persistent identity,
// and a live option set that can change at any moment without restarting.
//
// Every particle keeps its id, colour slot and position for its whole life.
// When the formation changes it travels to the nearest free spot. When the
// count drops it merges into a neighbour, and when the count rises a new one
// splits off an existing one. Nothing pops in or out.

import { TAU, createRng, createEmitter, toRange, clamp, approach, easeInOut } from './util.js';
import { getGlyph, getOutline, GLYPH_POINTS } from './shapes.js';
import { alignTo, lerpInto, place, resample } from './geometry.js';
import { resolvePalette, toOklch, mixOklch, oklchToCss } from './color.js';
import { resolveFormation } from './formations.js';

export const defaults = {
  count: 40,
  glyphs: ['circle', 'square', 'triangle'],
  size: [14, 34], // px: number, [min, max], or 'auto' (fit formation spacing)
  autoSize: 0.75, // with size: 'auto', glyph size as a fraction of spacing
  speed: 1, // motion multiplier
  morph: [700, 1400], // ms for one glyph-to-glyph morph
  hold: [600, 2400], // ms a glyph rests before morphing again
  spin: 0.25, // max rotation, radians per second
  palette: 'ink', // palette name or array of CSS colours
  colorCount: null, // use only the first N palette colours (null = all)
  formation: 'drift', // name, { type, ...options } or function
  figure: null, // { shape, color, alpha, scale, x, y } drawn behind particles
  opacity: 1,
  style: 'fill', // 'fill' | 'stroke'
  lineWidth: 1.5,
  jitter: 2, // px of idle wobble around formation targets
  background: null, // CSS colour painted every frame; null = transparent
  inset: 0, // keep formations clear of overlaid text: px, {top,right,bottom,left}, or (w, h) => either
  transition: 1200, // ms: how quickly size, colour and speed changes settle
  density: 1, // global multiplier on count (sequences leave it alone)
  tempo: 1, // global multiplier on all motion and morph timing
  seed: undefined, // same seed -> same animation
  reducedMotion: 'auto', // 'auto' follows prefers-reduced-motion
  pauseWhenHidden: true, // stop drawing when offscreen or the tab is hidden
  pixelRatio: undefined, // defaults to devicePixelRatio, capped at 2
  maxCount: 1500
};

const FIGURE_POINTS = 256;

const raf = typeof requestAnimationFrame === 'function'
  ? (fn) => requestAnimationFrame(fn)
  : (fn) => setTimeout(() => fn(Date.now()), 16);
const caf = typeof cancelAnimationFrame === 'function'
  ? (id) => cancelAnimationFrame(id)
  : (id) => clearTimeout(id);

function resolveTarget(target) {
  if (typeof target === 'string') {
    const el = document.querySelector(target);
    if (!el) throw new Error('gestalt-morph: no element matches "' + target + '"');
    target = el;
  }
  if (!target) throw new Error('gestalt-morph: createMorph needs a canvas or container element');
  if (target.getContext) return { canvas: target, owned: false };
  const canvas = document.createElement('canvas');
  canvas.style.cssText = 'display:block;width:100%;height:100%';
  canvas.setAttribute('aria-hidden', 'true');
  target.appendChild(canvas);
  return { canvas, owned: true };
}

export function createMorph(target, options = {}) {
  const { canvas, owned } = resolveTarget(target);
  const ctx = canvas.getContext('2d');
  const opts = { ...defaults, ...options };
  const rng = createRng(opts.seed);
  const events = createEmitter();

  // A bare <canvas width=.. height=..> has no CSS size. Lock its current
  // layout size before we change its backing-store resolution.
  if (!owned) {
    const r = canvas.getBoundingClientRect();
    if (Math.round(r.width) === canvas.width && Math.round(r.height) === canvas.height) {
      if (!canvas.style.width) canvas.style.width = r.width + 'px';
      if (!canvas.style.height) canvas.style.height = r.height + 'px';
    }
  }

  let width = 0, height = 0, dpr = 1;
  const area = { x: 0, y: 0, w: 1, h: 1 }; // where formations and figures live (canvas minus inset)

  function computeArea() {
    let i = typeof opts.inset === 'function' ? opts.inset(width, height) : opts.inset;
    if (typeof i === 'number') i = { top: i, right: i, bottom: i, left: i };
    i = i || {};
    const t = i.top || 0, r = i.right || 0, b = i.bottom || 0, l = i.left || 0;
    area.x = l;
    area.y = t;
    area.w = Math.max(40, width - l - r);
    area.h = Math.max(40, height - t - b);
  }
  let clock = 0; // ms of animation time (scaled by tempo)
  let palette = [];
  let glyphList = [];
  let sizeRange = null; // null => auto
  let formation = { targets: null, spacing: 30 };
  let formationFn = null;
  let formationTime = 0;
  let motion = 1; // reduced-motion multiplier
  let reduced = false;
  let speedNow = opts.speed; // eased
  let nextId = 0;
  const particles = [];

  const figure = {
    pts: null, from: null, to: null, start: 0, dur: 1400,
    color: [0, 0, 0, 0], colorTarget: [0, 0, 0, 0],
    alpha: 0, alphaTarget: 0, spec: null
  };

  // ---------------------------------------------------------------------------
  // particles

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
      r1: rng(), r2: rng(), r3: rng(), ph: rng.range(0, TAU),
      size: parent ? 0 : 0,
      alpha: parent ? parent.alpha : 0,
      rot: parent ? parent.rot : rng.range(0, TAU),
      spin: rng.range(-1, 1),
      target: -1,
      dying: false,
      mergeInto: null,
      gName: null, gFrom: null, gTo: null, gStart: 0, gDur: 1, gNext: 0,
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
    // revive merging particles first: undoing a merge reads as hesitation
    for (const p of particles) {
      if (alive.length >= n) break;
      if (p.dying) { p.dying = false; p.mergeInto = null; alive.push(p); }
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
      if (d < bd) { bd = d; best = q; }
    }
    return best;
  }

  // ---------------------------------------------------------------------------
  // formation & matching

  function buildFormation() {
    const alive = live();
    const { fn, opts: fopts } = resolveFormation(opts.formation);
    formationFn = fn;
    computeArea();
    formation = fn({ count: alive.length, width: area.w, height: area.h, rng, reducedMotion: reduced }, fopts) || {};
    if (!formation.spacing) formation.spacing = 30;
    formation.color = typeof fopts.color === 'number' ? fopts.color : null;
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

  // Assign particles to targets so total travel stays short: closest pairs
  // first. This keeps each particle's identity legible as the whole changes.
  function match(alive, targets) {
    const n = alive.length, m = targets.length;
    for (const p of alive) p.target = -1;
    if (!n || !m) return;
    const used = new Uint8Array(m);
    if (n * m <= 250000) {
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
        const i = (idx[q] / m) | 0, j = idx[q] % m;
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
          if (d < bd) { bd = d; best = i; }
        }
        if (best >= 0) alive[best].target = j;
      }
    }
  }

  // ---------------------------------------------------------------------------
  // per-particle targets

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
    return s * (1 + 0.05 * Math.sin(clock * 0.0011 * (0.6 + p.r3) + p.ph));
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
    do { g = rng.pick(glyphList); } while (g === current);
    return g;
  }

  // ---------------------------------------------------------------------------
  // options

  function applyOptions(next, initial) {
    const changed = (k) => initial || (k in next);
    Object.assign(opts, next);

    if (changed('morph')) opts.morph = toRange(opts.morph, defaults.morph);
    if (changed('hold')) opts.hold = toRange(opts.hold, defaults.hold);
    if (changed('size')) sizeRange = opts.size === 'auto' ? null : toRange(opts.size, defaults.size);
    if (changed('palette') || changed('colorCount')) palette = resolvePalette(opts.palette);

    if (changed('glyphs')) {
      const list = (Array.isArray(opts.glyphs) ? opts.glyphs : [opts.glyphs]).filter(Boolean);
      list.forEach(getGlyph); // throws early on unknown names
      glyphList = list.length ? list : ['circle'];
      if (!initial) {
        for (const p of particles) {
          if (!glyphList.includes(p.gName) || glyphList.length === 1) {
            // stagger so the change ripples through rather than snapping
            p.gNext = clock + rng.range(0, 700);
            p.forceGlyph = glyphList.includes(p.gName) ? null : true;
          }
        }
      }
    }

    if (changed('figure')) setFigure(opts.figure);
    else if (changed('palette') && figure.spec && opts.figure) setFigure(opts.figure);

    const popChanged = changed('count') || changed('density');
    if (!initial && popChanged) setPopulation(opts.count * opts.density);
    if (!initial && changed('inset') && !popChanged && !changed('formation')) buildFormation();
    if (!initial && (popChanged || changed('formation'))) {
      // Same formation type with an update() hook: adjust in place, so
      // particles keep their spots (e.g. common-fate motion fading out).
      const next = resolveFormation(opts.formation);
      if (!popChanged && next.fn === formationFn && formation.update) {
        formation.update(next.opts);
        formation.color = typeof next.opts.color === 'number' ? next.opts.color : null;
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
    if (typeof spec === 'string') spec = { shape: spec };
    const outline = resample(getOutline(spec.shape || 'circle'), FIGURE_POINTS);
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
    figure.colorTarget = typeof c === 'number' ? palette[c % palette.length].slice() : toOklch(c);
    if (figure.alpha === 0) figure.color = figure.colorTarget.slice();
  }

  // ---------------------------------------------------------------------------
  // frame

  function step(dtMs) {
    const dt = dtMs * opts.tempo;
    clock += dt;
    formationTime += dt / 1000;
    const tau = opts.transition / 3;
    speedNow += (opts.speed - speedNow) * approach(dtMs, tau);
    const sp = speedNow * opts.tempo * motion;
    const dts = dtMs / 1000;

    const targets = formation.targets;
    if (formation.animate && targets) formation.animate(formationTime, targets);
    const settle = (formation.settle || 1.4) / Math.max(0.05, sp);
    const k = (TAU / settle) ** 2;
    const damp = 2 * 0.9 * Math.sqrt(k);
    const flashing = targets && targets.some((t) => t.alpha != null);

    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      const tgt = p.target >= 0 && targets ? targets[p.target] : null;

      // --- motion
      if (p.dying && p.mergeInto) {
        const q = p.mergeInto;
        p.vx += ((q.x - p.x) * 40 - p.vx * 12) * dts;
        p.vy += ((q.y - p.y) * 40 - p.vy * 12) * dts;
      } else if (tgt) {
        const j = opts.jitter * motion;
        const tx = area.x + tgt.x + Math.sin(clock * 0.0009 * (0.5 + p.r1) + p.ph) * j;
        const ty = area.y + tgt.y + Math.cos(clock * 0.0007 * (0.5 + p.r3) + p.ph) * j;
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
        if (p.x < area.x + r && p.vx < 0) { p.vx = -p.vx; p.dir = Math.PI - p.dir; }
        if (p.x > area.x + area.w - r && p.vx > 0) { p.vx = -p.vx; p.dir = Math.PI - p.dir; }
        if (p.y < area.y + r && p.vy < 0) { p.vy = -p.vy; p.dir = -p.dir; }
        if (p.y > area.y + area.h - r && p.vy > 0) { p.vy = -p.vy; p.dir = -p.dir; }
      }

      // --- glyph morph
      if (clock >= p.gNext && (glyphList.length > 1 || p.gName !== glyphList[0] || p.forceGlyph)) {
        const name = p.forceGlyph || !glyphList.includes(p.gName) ? rng.pick(glyphList) : pickGlyph(p.gName);
        p.forceGlyph = null;
        if (name !== p.gName || glyphList.length > 1) startMorph(p, name);
        else p.gNext = clock + rng.inRange(scaledHold());
      }
      const gt = (clock - p.gStart) / p.gDur;
      if (gt < 1) { lerpInto(p.pts, p.gFrom, p.gTo, easeInOut(gt)); p.gDone = false; }
      else if (!p.gDone) { p.pts.set(p.gTo); p.gDone = true; }

      p.rot += p.spin * opts.spin * motion * (reduced ? 0.2 : 1) * (dt / 1000);

      // --- size, colour, alpha
      const sizeT = sizeTargetFor(p);
      p.size += (sizeT - p.size) * approach(dtMs, p.dying ? 180 : tau);
      mixOklch(p.color, p.color, colorTargetFor(p, tgt), approach(dtMs, tau));
      const alphaT = p.dying ? 0 : opts.opacity * (tgt && tgt.alpha != null ? tgt.alpha : 1);
      p.alpha += (alphaT - p.alpha) * approach(dtMs, flashing ? 25 : tau);

      if (p.dying && p.size < 0.4) particles.splice(i, 1);
    }

    // --- figure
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

    if (figure.pts && figure.alpha > 0.003) {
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

    const stroke = opts.style === 'stroke';
    if (stroke) ctx.lineWidth = opts.lineWidth;
    ctx.lineJoin = 'round';
    for (const p of particles) {
      if (p.alpha < 0.004 || p.size < 0.3) continue;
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
      if (stroke) { ctx.strokeStyle = css; ctx.stroke(); }
      else { ctx.fillStyle = css; ctx.fill(); }
    }
  }

  // ---------------------------------------------------------------------------
  // host: sizing, visibility, reduced motion, loop

  let rafId = 0;
  let last = 0;
  let paused = false;
  let visible = true;
  let destroyed = false;
  const cleanups = [];

  function resize() {
    const r = canvas.getBoundingClientRect();
    const w = Math.max(1, r.width), h = Math.max(1, r.height);
    const ratio = Math.min(opts.pixelRatio || (typeof window !== 'undefined' && window.devicePixelRatio) || 1, opts.pixelRatio || 2);
    const changed = Math.abs(w - width) > 0.5 || Math.abs(h - height) > 0.5;
    if (changed || ratio !== dpr) {
      width = w; height = h; dpr = ratio;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      computeArea();
      if (changed && particles.length) buildFormation();
      events.emit('resize', { width, height });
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

  // ---------------------------------------------------------------------------
  // init

  applyOptions({}, true);
  if (opts.reducedMotion === 'auto' && typeof matchMedia === 'function') {
    const mq = matchMedia('(prefers-reduced-motion: reduce)');
    setReduced(mq.matches);
    const onChange = () => { setReduced(mq.matches); buildFormation(); };
    mq.addEventListener && mq.addEventListener('change', onChange);
    cleanups.push(() => mq.removeEventListener && mq.removeEventListener('change', onChange));
  } else {
    setReduced(opts.reducedMotion === true);
  }

  resize();
  setPopulation(opts.count * opts.density, true);
  buildFormation();

  if (typeof ResizeObserver === 'function') {
    const ro = new ResizeObserver(() => resize());
    ro.observe(canvas);
    cleanups.push(() => ro.disconnect());
  } else if (typeof window !== 'undefined') {
    window.addEventListener('resize', resize);
    cleanups.push(() => window.removeEventListener('resize', resize));
  }

  if (opts.pauseWhenHidden) {
    let onScreen = true;
    const update = () => {
      visible = onScreen && !(typeof document !== 'undefined' && document.hidden);
      schedule();
    };
    if (typeof IntersectionObserver === 'function') {
      const io = new IntersectionObserver((entries) => {
        onScreen = entries[entries.length - 1].isIntersecting;
        update();
      });
      io.observe(canvas);
      cleanups.push(() => io.disconnect());
    }
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', update);
      cleanups.push(() => document.removeEventListener('visibilitychange', update));
    }
  }

  const instance = {
    canvas,
    /** Change any option; differences are eased, never snapped. */
    set(next) {
      if (destroyed) return instance;
      applyOptions(next || {}, false);
      events.emit('set', next);
      return instance;
    },
    get options() { return { ...opts }; },
    get count() { return live().length; },
    /** Read-only snapshot of live particles: { id, x, y, size, glyph, alpha }. */
    get particles() {
      return live().map((p) => ({ id: p.id, x: p.x, y: p.y, size: p.size, glyph: p.gName, alpha: p.alpha, color: oklchToCss(p.color) }));
    },
    get paused() { return paused; },
    get reducedMotion() { return reduced; },
    pause() {
      paused = true;
      schedule();
      events.emit('pause');
      return instance;
    },
    resume() {
      paused = false;
      schedule();
      events.emit('resume');
      return instance;
    },
    /** Recompute size, e.g. after the container was shown. Usually automatic. */
    resize() { resize(); return instance; },
    /** Advance and draw a single frame manually (useful for tests, exports). */
    tick(dtMs = 16) { step(dtMs); instance._tick && instance._tick(dtMs); draw(); return instance; },
    on: events.on,
    off: events.off,
    destroy() {
      if (destroyed) return;
      destroyed = true;
      if (rafId) caf(rafId);
      cleanups.forEach((fn) => fn());
      events.emit('destroy');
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
