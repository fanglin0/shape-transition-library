// Small shared helpers: seeded randomness, ranges, easing, events.

export const TAU = Math.PI * 2;

// Mulberry32: tiny, fast, good enough for visuals. Same seed -> same animation.
export function createRng(seed) {
  let s = (seed == null ? (Math.random() * 2 ** 32) : hashSeed(seed)) >>> 0;
  const rng = () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  rng.range = (min, max) => min + rng() * (max - min);
  rng.int = (n) => (rng() * n) | 0;
  rng.pick = (arr) => arr[(rng() * arr.length) | 0];
  rng.inRange = (r) => (r[0] === r[1] ? r[0] : rng.range(r[0], r[1]));
  return rng;
}

function hashSeed(seed) {
  if (typeof seed === 'number') return seed;
  let h = 2166136261;
  for (const ch of String(seed)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return h;
}

// Accepts a number or [min, max]; always returns a sorted [min, max].
export function toRange(value, fallback) {
  if (Array.isArray(value) && value.length >= 2) {
    const a = +value[0], b = +value[1];
    return a <= b ? [a, b] : [b, a];
  }
  if (typeof value === 'number' && isFinite(value)) return [value, value];
  return fallback;
}

export const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
export const lerp = (a, b, t) => a + (b - a) * t;

export function easeInOut(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

// Frame-rate independent exponential approach: fraction to move this frame.
export function approach(dtMs, tauMs) {
  return tauMs <= 0 ? 1 : 1 - Math.exp(-dtMs / tauMs);
}

export function createEmitter() {
  const handlers = new Map();
  return {
    on(type, fn) {
      if (!handlers.has(type)) handlers.set(type, new Set());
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
    clear() { handlers.clear(); }
  };
}
