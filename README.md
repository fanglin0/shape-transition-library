# morph

Lightweight, dependency-free shape-transition animations in the browser. Morph between circles, squares, and triangles with random colors, sizes, and speeds.

## Install

Drop `src/morph.js` into your page:

```html
<script src="morph.js"></script>
```

Or import it as a module:

```js
const morph = require('./morph.js'); // CommonJS
```

The library exposes a global `morph` function.

## Usage

### Randomize everything

```js
morph();
```

Or force full randomization (random shapes, colors, size, and speed):

```js
morph.random();
```

### Control what you want

```js
morph({
  from: 'circle',
  to: 'triangle',
  color: '#26ccff',
  targetColor: '#ff5e7e',
  size: [20, 80],
  speed: [1, 3],
  duration: [400, 900],
  randomMovement: true,
  count: 30
});
```

## Options

| Option         | Type                          | Default          | Description                                                   |
| -------------- | ----------------------------- | ---------------- | ------------------------------------------------------------- |
| `from`         | `string`                      | random           | Starting shape: `'circle'`, `'square'`, `'triangle'`          |
| `to`           | `string`                      | random           | Ending shape: `'circle'`, `'square'`, `'triangle'`            |
| `color`        | `string`                      | random           | Starting hex color, interpolated to `targetColor`             |
| `targetColor`  | `string`                      | random           | Ending hex color, interpolated from `color`                   |
| `colors`       | `string[]`                    | built-in palette | Hex colors to pick from for random `color`/`targetColor`      |
| `size`         | `number` \| `[min, max]`      | `[15, 70]`       | Shape size in pixels; smoothly varies within the range        |
| `speed`        | `number` \| `[min, max]`      | `[0.5, 2.5]`     | Movement speed in px/frame; smoothly varies within the range  |
| `duration`     | `number` \| `[min, max]`      | `[500, 1200]`    | Shape/color transition duration in milliseconds               |
| `count`        | `number`                      | `20`             | Number of shapes to spawn                                     |
| `x`            | `number` \| `[min, max]`      | random           | Horizontal starting position in pixels                        |
| `y`            | `number` \| `[min, max]`      | random           | Vertical starting position in pixels                          |
| `randomMovement` | `boolean`                   | `false`          | Continuously randomize each particle's direction of travel    |

## Available shapes

```js
morph.shapes; // ['circle', 'square', 'triangle']
```

## Example

```js
document.querySelector('#btn').addEventListener('click', () => {
  morph({ from: 'square', to: 'circle', color: '#88ff5a', targetColor: '#9b5de5', randomMovement: true, count: 40 });
});
```
