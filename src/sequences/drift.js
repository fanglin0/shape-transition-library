// An endless generated sequence: every few seconds it picks a new
// formation, glyph set, count, speed and colour count within the ranges
// given. This is what `autoplay: true` runs.

const DEFAULTS = {
  interval: [6000, 10000],
  count: [20, 110],
  speed: [0.4, 1.8],
  glyphs: ['circle', 'square', 'triangle', 'star', 'heart', 'polygon:6', 'lens', 'cross', 'blob'],
  shapes: ['circle', 'heart', 'triangle', 'star', 'polygon:6', 'blob:3', 'lens'],
  formations: ['drift', 'clusters', 'ring', 'grid', 'fate', 'outline', 'fill'],
  colorCount: [1, 4]
};

export function drift(options = {}) {
  const o = { ...DEFAULTS, ...options };
  return (i, rng) => {
    const pickRange = (r) => (Array.isArray(r) ? rng.range(r[0], r[1]) : r);
    const type = rng.pick(o.formations);
    let formation = type;
    let size;
    if (type === 'outline') {
      formation = { type, shape: rng.pick(o.shapes), gaps: rng() < 0.5 ? rng.int(4) + 2 : 0, gapSize: 0.08 };
      size = 'auto';
    } else if (type === 'fill') {
      formation = { type, shape: rng.pick(o.shapes) };
      size = 'auto';
    } else if (type === 'clusters') {
      formation = { type, groups: 2 + rng.int(3) };
      size = [8, 20];
    } else if (type === 'grid') {
      formation = { type, pattern: rng.pick(['columns', 'rows', 'checker', 'rings', 'none']) };
      size = 'auto';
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
      name: 'drift',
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
