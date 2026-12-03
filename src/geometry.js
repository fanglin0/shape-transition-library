// Outline geometry. Every shape is a closed polygon stored as a flat
// Float32Array [x0, y0, x1, y1, ...]. Any two outlines resampled to the same
// point count, with matching orientation and aligned start points, can be
// morphed by plain linear interpolation. That works for concave and
// irregular outlines (hearts, faces, SVG paths), which the old
// radius-by-angle approach could not handle.

export function toFlat(points) {
  if (points instanceof Float32Array) return points;
  if (points.length && Array.isArray(points[0])) {
    const out = new Float32Array(points.length * 2);
    points.forEach((p, i) => { out[i * 2] = p[0]; out[i * 2 + 1] = p[1]; });
    return out;
  }
  return Float32Array.from(points);
}

export function signedArea(pts) {
  let a = 0;
  const n = pts.length / 2;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    a += pts[i * 2] * pts[j * 2 + 1] - pts[j * 2] * pts[i * 2 + 1];
  }
  return a / 2;
}

export function reverse(pts) {
  const n = pts.length / 2;
  const out = new Float32Array(pts.length);
  for (let i = 0; i < n; i++) {
    out[i * 2] = pts[(n - 1 - i) * 2];
    out[i * 2 + 1] = pts[(n - 1 - i) * 2 + 1];
  }
  return out;
}

export function perimeter(pts) {
  let len = 0;
  const n = pts.length / 2;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    len += Math.hypot(pts[j * 2] - pts[i * 2], pts[j * 2 + 1] - pts[i * 2 + 1]);
  }
  return len;
}

// Evenly spaced points along a closed outline, starting at its first vertex.
export function resample(pts, count) {
  const n = pts.length / 2;
  const total = perimeter(pts);
  const out = new Float32Array(count * 2);
  if (n === 0 || total === 0) return out;
  const step = total / count;
  let seg = 0;
  let segStart = 0; // distance along outline where current segment starts
  let segLen = Math.hypot(pts[2 % pts.length] - pts[0], pts[3 % pts.length] - pts[1]);
  for (let k = 0; k < count; k++) {
    const d = k * step;
    while (segStart + segLen < d && seg < n - 1) {
      segStart += segLen;
      seg++;
      const j = (seg + 1) % n;
      segLen = Math.hypot(pts[j * 2] - pts[seg * 2], pts[j * 2 + 1] - pts[seg * 2 + 1]);
    }
    const j = (seg + 1) % n;
    const t = segLen > 0 ? (d - segStart) / segLen : 0;
    out[k * 2] = pts[seg * 2] + (pts[j * 2] - pts[seg * 2]) * t;
    out[k * 2 + 1] = pts[seg * 2 + 1] + (pts[j * 2 + 1] - pts[seg * 2 + 1]) * t;
  }
  return out;
}

export function bounds(pts) {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (let i = 0; i < pts.length; i += 2) {
    if (pts[i] < minX) minX = pts[i];
    if (pts[i] > maxX) maxX = pts[i];
    if (pts[i + 1] < minY) minY = pts[i + 1];
    if (pts[i + 1] > maxY) maxY = pts[i + 1];
  }
  return { minX, minY, maxX, maxY, width: maxX - minX, height: maxY - minY };
}

// Centre on the bounding box and scale so the larger half-extent is 1.
// Orientation is forced to one winding so morphs never turn inside out.
export function normalize(pts) {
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
    // reverse but keep the original first vertex first
    out = reverse(out);
    const n = out.length / 2;
    out = shift(out, n - 1);
  }
  return out;
}

export function shift(pts, offset) {
  const n = pts.length / 2;
  const out = new Float32Array(pts.length);
  for (let i = 0; i < n; i++) {
    const j = (i + offset) % n;
    out[i * 2] = pts[j * 2];
    out[i * 2 + 1] = pts[j * 2 + 1];
  }
  return out;
}

// Rotate the starting index of `pts` so it lines up best with `ref`.
// Minimises total travel during a morph and avoids twisting.
export function alignTo(ref, pts) {
  const n = pts.length / 2;
  let best = 0;
  let bestCost = Infinity;
  for (let o = 0; o < n; o++) {
    let cost = 0;
    for (let i = 0; i < n && cost < bestCost; i++) {
      const j = ((i + o) % n) * 2;
      const dx = ref[i * 2] - pts[j];
      const dy = ref[i * 2 + 1] - pts[j + 1];
      cost += dx * dx + dy * dy;
    }
    if (cost < bestCost) { bestCost = cost; best = o; }
  }
  return best === 0 ? pts : shift(pts, best);
}

export function lerpInto(out, a, b, t) {
  for (let i = 0; i < out.length; i++) out[i] = a[i] + (b[i] - a[i]) * t;
  return out;
}

export function pointInPolygon(x, y, pts) {
  let inside = false;
  const n = pts.length / 2;
  for (let i = 0, j = n - 1; i < n; j = i++) {
    const xi = pts[i * 2], yi = pts[i * 2 + 1];
    const xj = pts[j * 2], yj = pts[j * 2 + 1];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

// Map a normalized outline into canvas space.
export function place(pts, cx, cy, scale, rotation = 0) {
  const out = new Float32Array(pts.length);
  const c = Math.cos(rotation), s = Math.sin(rotation);
  for (let i = 0; i < pts.length; i += 2) {
    const x = pts[i] * scale, y = pts[i + 1] * scale;
    out[i] = cx + x * c - y * s;
    out[i + 1] = cy + x * s + y * c;
  }
  return out;
}

// Sample an SVG path string. Browser only (uses SVGPathElement).
export function sampleSVGPath(d, count = 256) {
  if (typeof document === 'undefined') {
    throw new Error('gestalt-morph: SVG path shapes need a browser DOM');
  }
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  path.setAttribute('d', d);
  const len = path.getTotalLength();
  const out = new Float32Array(count * 2);
  for (let i = 0; i < count; i++) {
    const p = path.getPointAtLength((i / count) * len);
    out[i * 2] = p.x;
    out[i * 2 + 1] = p.y;
  }
  return out;
}
