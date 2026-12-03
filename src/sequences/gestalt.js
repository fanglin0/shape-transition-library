// "Gestalt": seven scenes, each one a classic principle of perceptual
// organisation. The thread through all of them: the parts keep changing
// (shape, colour, number, speed) while the whole you perceive holds. When
// the whole changes, the same parts carry over into it.
//
// Every scene has a name, a one-paragraph caption and a citation, so a page
// can label what is on screen. Use it with:
//   createMorph(el, { sequence: 'gestalt' })
// or m.play(sequences.gestalt({ pace: 1.2 })).

const BASE = {
  figure: null,
  opacity: 1,
  style: 'fill',
  spin: 0.25,
  jitter: 2,
  speed: 1,
  morph: [700, 1400],
  hold: [600, 2400],
  autoSize: 0.75,
  colorCount: null
};

export function gestalt(options = {}) {
  const pace = options.pace || 1; // >1 = longer scenes
  const T = (ms) => Math.round(ms * pace);

  const scenes = [
    {
      name: 'Apparent motion',
      cite: 'Wertheimer, 1912',
      caption: 'Two dots blink in turn and you see one dot jumping between them. The movement is not there; you supply it. This illusion is where Gestalt psychology began.',
      duration: T(14000),
      set: {
        count: 2,
        glyphs: 'circle',
        size: 26,
        spin: 0,
        colorCount: 1,
        formation: { type: 'pair', mode: 'flash', interval: 520 }
      },
      keys: [
        { at: T(8000), set: { count: 1, formation: { type: 'pair', mode: 'move', interval: 520 } } }
      ]
    },
    {
      name: 'Proximity',
      cite: 'Wertheimer, 1923',
      caption: 'Things that sit close together read as one group. The number of shapes keeps rising and falling and their forms keep changing, yet there are always three groups.',
      duration: T(15000),
      set: {
        count: 90,
        glyphs: ['circle', 'square', 'triangle'],
        size: [9, 16],
        colorCount: 1,
        formation: { type: 'clusters', groups: 3 }
      },
      keys: [
        { at: T(4000), set: { count: 150, speed: 1.4 } },
        { at: T(8000), set: { count: 60, glyphs: ['star', 'lens'], speed: 0.7 } },
        { at: T(11500), set: { count: 120, glyphs: ['circle', 'polygon:6'] } }
      ]
    },
    {
      name: 'Similarity',
      cite: 'Wertheimer, 1923',
      caption: 'Things that look alike group together. The dots never move; only their colour changes. Columns become rows, then rings, while every dot keeps changing shape.',
      duration: T(15000),
      set: {
        count: 108,
        glyphs: ['circle', 'square'],
        size: 'auto',
        autoSize: 0.38,
        spin: 0.1,
        colorCount: 2,
        formation: { type: 'grid', pattern: 'columns', colors: 2 }
      },
      keys: [
        { at: T(5000), set: { formation: { type: 'grid', pattern: 'rows', colors: 2 } } },
        { at: T(10000), set: { formation: { type: 'grid', pattern: 'rings', colors: 2 } } }
      ]
    },
    {
      name: 'Common fate',
      cite: 'Wertheimer, 1923',
      caption: 'Dots that move together read as one object. Nothing else marks them out, and when they stop they disappear back into the crowd.',
      duration: T(16000),
      set: {
        count: 150,
        glyphs: 'circle',
        size: [6, 9],
        spin: 0,
        colorCount: 1,
        formation: { type: 'fate', fraction: 0.26, amplitude: 0 }
      },
      keys: [
        { at: T(2500), set: { formation: { type: 'fate', fraction: 0.26, amplitude: 0.14 } } },
        { at: T(11500), set: { formation: { type: 'fate', fraction: 0.26, amplitude: 0 } } }
      ]
    },
    {
      name: 'Closure',
      cite: 'Koffka, 1935',
      caption: 'The outline has gaps, and you see a whole triangle anyway. Its parts turn from dots into stars and then hexagons, and it is still the same triangle.',
      duration: T(16000),
      set: {
        count: 54,
        glyphs: 'circle',
        size: 'auto',
        autoSize: 0.7,
        colorCount: 1,
        formation: { type: 'outline', shape: 'triangle', gaps: 3, gapSize: 0.16, scale: 0.32 }
      },
      keys: [
        { at: T(5000), set: { glyphs: 'star', spin: 0.5 } },
        { at: T(9000), set: { glyphs: ['polygon:6', 'lens'], colorCount: 3, spin: 0.25 } },
        { at: T(12000), set: { count: 36, formation: { type: 'outline', shape: 'triangle', gaps: 3, gapSize: 0.24, scale: 0.32 } } }
      ]
    },
    {
      name: 'Whole and parts',
      cite: 'Navon, 1977',
      caption: 'A heart made of triangles. The parts change shape, colour and number, and you still see a heart. When the whole changes, the same parts carry over into the new figure.',
      duration: T(17000),
      set: {
        count: 170,
        glyphs: 'triangle',
        size: 'auto',
        autoSize: 0.72,
        colorCount: 1,
        formation: { type: 'fill', shape: 'heart', scale: 0.32 }
      },
      keys: [
        { at: T(4000), set: { glyphs: ['circle', 'square'], colorCount: 3 } },
        { at: T(7500), set: { count: 240 } },
        { at: T(11000), set: { formation: { type: 'fill', shape: 'face', scale: 0.34 }, glyphs: 'triangle' } },
        { at: T(14500), set: { count: 150 } }
      ]
    },
    {
      name: 'Figure and ground',
      cite: 'Rubin, 1915',
      caption: 'A vase, or two faces. The same edge can belong to only one of them at a time, so your perception flips between the two.',
      duration: T(17000),
      set: {
        count: 260,
        glyphs: 'circle',
        size: 'auto',
        autoSize: 0.9,
        spin: 0,
        jitter: 0.5,
        opacity: 0.18,
        colorCount: 1,
        formation: { type: 'fill', shape: 'vase', invert: true, scale: 0.37, color: 1 },
        figure: { shape: 'vase', color: 0, alpha: 0.92, scale: 0.37 }
      },
      keys: [
        { at: T(6000), set: { opacity: 1, figure: { shape: 'vase', color: 0, alpha: 0.06, scale: 0.37 } } },
        { at: T(11500), set: { opacity: 0.18, figure: { shape: 'vase', color: 0, alpha: 0.92, scale: 0.37 } } }
      ]
    }
  ];

  return { base: { ...BASE }, scenes, loop: true };
}
