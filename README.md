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
  colors: ['#26ccff', '#ff5e7e', '#88ff5a'],
  size: [20, 80],
  speed: [400, 900],
  count: 30
});
```

## Options

| Option   | Type                | Default                | Description                              |
| -------- | ------------------- | ---------------------- | ---------------------------------------- |
| `from`   | `string`            | random                 | Starting shape: `'circle'`, `'square'`, `'triangle'` |
| `to`     | `string`            | random                 | Ending shape: `'circle'`, `'square'`, `'triangle'`   |
| `colors` | `string[]`          | built-in palette       | Hex colors to pick from                  |
| `size`   | `number` \| `[min, max]` | `[15, 70]`       | Shape size in pixels                     |
| `speed`  | `number` \| `[min, max]` | `[500, 1200]`    | Transition duration in milliseconds      |
| `count`  | `number`            | `20`                   | Number of shapes to spawn                |
| `x`      | `number`            | random                 | Horizontal origin in pixels              |
| `y`      | `number`            | random                 | Vertical origin in pixels                |

## Available shapes

```js
morph.shapes; // ['circle', 'square', 'triangle']
```

## Example

```js
document.querySelector('#btn').addEventListener('click', () => {
  morph({ from: 'square', to: 'circle', count: 40 });
});
```
