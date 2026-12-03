# gestalt-morph

Shapes that keep changing (form, colour, number, speed) while the whole they make up stays recognisable.

`gestalt-morph` is a small, dependency-free canvas library. Its animations work on two levels:

- **parts:** small glyphs (circles, stars, hearts, hexagons, your own SVG paths) that morph from one outline to another
- **wholes:** formations the parts settle into (clusters, an outline with gaps, a filled heart, Rubin's vase)

Each particle keeps its identity for its whole life. When the formation changes, every particle moves to the nearest free spot. When the count drops, particles merge into their neighbours, and when it rises, new ones split off. Nothing pops in or out, so you can watch identity persist through change. The demo is built around this idea, using seven principles from Gestalt psychology.

- `demo.html`: *Gestalt, seven studies in perceptual identity*
- `playground.html`: every option as a live control, with copyable code

~14 kB gzipped. No dependencies. Works with a `<script>` tag, ES modules, CommonJS or as a custom element.

---

## Quick start

### 1. One tag, no JavaScript

```html
<script src="https://unpkg.com/gestalt-morph"></script>

<gestalt-morph sequence="gestalt" style="height: 70vh"></gestalt-morph>
<gestalt-morph autoplay palette="dusk" style="height: 300px"></gestalt-morph>
```

If you are not using a CDN, copy `dist/gestalt-morph.min.js` into your site and point the `src` at it.

### 2. ES modules

```bash
npm install gestalt-morph
```

```js
import { createMorph } from 'gestalt-morph';

// endless self-changing animation
createMorph('#hero', { autoplay: true });

// or a fixed composition
const m = createMorph(document.querySelector('#hero'), {
  formation: { type: 'fill', shape: 'heart' },
  glyphs: ['triangle', 'circle'],
  size: 'auto',
  palette: 'ink'
});

// change anything later; differences are eased, never snapped
m.set({ count: 200, formation: { type: 'outline', shape: 'star', gaps: 5 } });
```

### 3. Classic script

```html
<div id="hero" style="height: 400px"></div>
<script src="dist/gestalt-morph.min.js"></script>
<script>
  GestaltMorph.createMorph('#hero', { sequence: 'gestalt' });
</script>
```

The target can be a `<canvas>` or any element. Given an element, a canvas is created inside it that fills it. **The container needs a height.**

---

## Options

Every option can be passed to `createMorph()` and changed later with `m.set()`.

| Option | Default | |
| --- | --- | --- |
| `count` | `40` | Number of particles. Changes split or merge particles. |
| `glyphs` | `['circle','square','triangle']` | Shapes the particles cycle through. One name or an array. |
| `size` | `[14, 34]` | Glyph size in px: number, `[min, max]`, or `'auto'` to fit the formation's spacing. |
| `autoSize` | `0.75` | With `size: 'auto'`, glyph size as a fraction of spacing. |
| `formation` | `'drift'` | The whole the particles form. See [Formations](#formations). |
| `figure` | `null` | A large shape drawn behind the particles: `{ shape, color, alpha, scale }`. |
| `palette` | `'ink'` | Palette name or an array of CSS colours. |
| `colorCount` | `null` | Use only the first N palette colours (`1` = monochrome). |
| `speed` | `1` | Motion speed multiplier. |
| `morph` | `[700, 1400]` | Milliseconds per glyph-to-glyph morph. |
| `hold` | `[600, 2400]` | Milliseconds a glyph rests before morphing again. |
| `spin` | `0.25` | Maximum rotation, radians per second. |
| `opacity` | `1` | Particle opacity. |
| `style` | `'fill'` | `'fill'` or `'stroke'` (with `lineWidth`). |
| `jitter` | `2` | Px of idle wobble around formation spots. |
| `background` | `null` | Colour painted every frame; `null` keeps the canvas transparent. |
| `inset` | `0` | Keeps the formation clear of text on top of the canvas: px, `{top,right,bottom,left}`, or `(width, height) => …`. |
| `transition` | `1200` | How quickly size, colour and speed changes settle (ms). |
| `density` | `1` | Global multiplier on `count`. Sequences don't override it. |
| `tempo` | `1` | Global multiplier on all timing. Sequences don't override it. |
| `seed` | random | Same seed, same animation. |
| `reducedMotion` | `'auto'` | Follows `prefers-reduced-motion`: slower, no flashing, little spin. |
| `pauseWhenHidden` | `true` | Stops drawing when offscreen or the tab is hidden. |
| `pixelRatio` | device, max 2 | Backing-store resolution. |

Two more options apply only to `createMorph()`:

| | |
| --- | --- |
| `autoplay: true \| {…}` | Run the endless **drift** sequence. Pass `{ interval, count, speed, glyphs, shapes, formations, colorCount }` to change its ranges. |
| `sequence: 'gestalt' \| sequence` | Play a named or custom sequence. |

## Shapes

Built in: `circle` `square` `triangle` `diamond` `star` `heart` `cross` `crescent` `lens` `blob` `face` `vase`.

Parametric: `'polygon:6'`, `'star:7'`, `'star:5:0.6'` (inner radius), `'blob:42'` (seeded organic blob).

Any shape works as a glyph, a formation outline or a figure. Add your own:

```js
import { registerShape } from 'gestalt-morph';

registerShape('kite', [[0, -1], [0.6, 0], [0, 1.4], [-0.6, 0]]);
registerShape('logo', 'M10 10 C 40 0, 60 0, 90 10 L 50 90 Z'); // SVG path, one closed subpath
```

Outlines are resampled and aligned, so any two shapes morph cleanly, concave ones included.

## Formations

| Formation | Options | Gestalt idea |
| --- | --- | --- |
| `'drift'` | | none: free wandering |
| `'scatter'` | `margin` | |
| `'clusters'` | `groups`, `distance`, `density`, `rotate` | proximity |
| `'grid'` | `pattern: 'columns' \| 'rows' \| 'checker' \| 'diagonal' \| 'rings'`, `colors` | similarity |
| `'ring'` | `radius` | |
| `'outline'` | `shape`, `gaps`, `gapSize`, `gapOffset`, `rotation` | closure |
| `'fill'` | `shape`, `invert`, `pad`, `rotation` | whole and parts; with `invert`, figure and ground |
| `'fate'` | `fraction`, `amplitude`, `period` | common fate |
| `'pair'` | `mode: 'flash' \| 'move'`, `distance`, `interval` | apparent motion (phi) |

All formations also take `scale`, `x`, `y` (layout) and `color` (palette index that tints every particle).

Write your own formation as a function that returns target points:

```js
import { registerFormation } from 'gestalt-morph';

registerFormation('wave', ({ count, width, height }) => {
  const targets = Array.from({ length: count }, (_, i) => ({ x: (i + 0.5) / count * width, y: height / 2 }));
  return {
    targets,
    spacing: width / count,
    animate: (t) => targets.forEach((p, i) => (p.y = height / 2 + Math.sin(t + i * 0.3) * 60))
  };
});

m.set({ formation: 'wave' });
```

## Sequences

A sequence is a timeline of scenes. Each scene sets options, and timed `keys` change them partway through:

```js
m.play({
  base: { figure: null, colorCount: 1 }, // applied under every scene
  scenes: [
    {
      name: 'Gather',
      duration: 10000,
      set: { formation: { type: 'clusters', groups: 3 }, count: 80 },
      keys: [{ at: 5000, set: { count: 140, glyphs: 'star' } }]
    },
    {
      name: 'Become',
      duration: 12000,
      set: { formation: { type: 'fill', shape: 'heart' }, size: 'auto' }
    }
  ]
});
```

Built in:

- `sequences.gestalt({ pace })`: the seven studies from the demo. Every scene has `name`, `caption` and `cite`.
- `sequences.drift(options)`: endless and generated; this is what `autoplay` runs.

A function `(index, rng) => scene` also works as a sequence, for endless generated timelines. `registerSequence(name, factory)` makes a sequence usable as `sequence: 'name'`.

## Instance API

```js
const m = createMorph(target, options);

m.set(options)          // change anything, eased
m.play(sequence, { loop, start })
m.next() / m.prev() / m.goTo(i) / m.stop()
m.pause() / m.resume()
m.on('scene', (s) => caption.textContent = s.caption)   // also 'key', 'end', 'set', 'resize'
m.scene                 // { index, total, name, caption, progress, ... }
m.particles             // [{ id, x, y, size, glyph, alpha, color }]
m.count, m.paused, m.options
m.tick(16)              // advance one frame by hand (tests, exports)
m.destroy()             // removes listeners, observers and the created canvas
```

The `<gestalt-morph>` element accepts `sequence`, `autoplay`, `palette`, `count`, `glyphs`, `formation`, `shape`, `size`, `speed`, `tempo`, `density`, `color-count`, `background`, `seed` and `paused`. Attribute changes apply live. The element fires a `scene` event, and `element.morph` exposes the instance.

## Behaving well on someone else's page

- Sharp rendering on HiDPI screens, and the canvas resizes with its container.
- Stops drawing when scrolled out of view or when the tab is hidden.
- Respects `prefers-reduced-motion`: slower motion and morphs, a soft cross-fade instead of flashing, almost no spin.
- `destroy()` leaves nothing behind.
- ES module builds have no side effects. Only the `<script>` build and `gestalt-morph/element` register the custom element.

## The psychology, briefly

Gestalt psychology starts from the observation that we perceive organised wholes before their parts. Koffka put it as *the whole is something else than the sum of its parts*. The demo covers seven principles:

1. **Apparent motion** (Wertheimer, 1912). Two alternating lights are seen as one moving light. Gestalt psychology began with this effect.
2. **Proximity.** Near things group.
3. **Similarity.** Alike things group, and colour can override shape.
4. **Common fate.** Things that move together are seen as one object.
5. **Closure.** Gaps in an outline are filled in.
6. **Whole and parts** (Navon, 1977). A large figure made of small ones is usually seen as the large figure first.
7. **Figure and ground** (Rubin, 1915). An edge belongs to one side at a time, so the vase and the faces alternate.

In each study the parts change continuously and the perceived whole mostly stays the same. When the whole does change, the parts carry over, which keeps the question of identity in view.

## Development

```bash
npm install
npm run build   # dist/: .mjs, .cjs, element.mjs, .min.js
npm test        # node --test
```

`src/` is plain ES modules:

| File | Contents |
| --- | --- |
| `geometry.js` | outline resampling and alignment |
| `shapes.js` | shape library |
| `color.js` | OKLCH colour and palettes |
| `formations.js` | formations |
| `engine.js` | particles, matching, rendering, host behaviour |
| `sequencer.js` | timelines |
| `sequences/` | presets |
| `element.js` | `<gestalt-morph>` |

`dist/` is committed so the demo runs from `file://` and static hosts without a build.

## License

ISC
