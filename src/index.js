// gestalt-morph: public API.
import { createMorph as createEngine, defaults } from './engine.js';
import { attachSequencer } from './sequencer.js';
import { drift } from './sequences/drift.js';
import { gestalt } from './sequences/gestalt.js';

export { defaults };
export { registerShape, shapeNames } from './shapes.js';
export { registerFormation, formationNames } from './formations.js';
export { palettes } from './color.js';
export const version = '2.0.0';

/** Named sequence factories: sequences.gestalt(opts), sequences.drift(opts) */
export const sequences = { gestalt, drift };

/** Add a named sequence factory, usable as `sequence: 'name'`. */
export function registerSequence(name, factory) {
  sequences[name] = factory;
}

function resolveSequence(spec) {
  if (typeof spec === 'string') {
    if (!sequences[spec]) throw new Error('gestalt-morph: unknown sequence "' + spec + '"');
    return sequences[spec]();
  }
  return spec;
}

/**
 * Create an animation on a canvas or inside a container element.
 *
 *   createMorph('#hero', { autoplay: true })
 *   createMorph(canvas, { sequence: 'gestalt' })
 *   createMorph(el, { formation: { type: 'fill', shape: 'heart' }, glyphs: ['triangle'] })
 */
export function createMorph(target, options = {}) {
  const { sequence, autoplay, ...rest } = options;
  const m = attachSequencer(createEngine(target, rest));
  if (sequence) m.play(resolveSequence(sequence));
  else if (autoplay) m.play(drift(autoplay === true ? {} : autoplay));
  return m;
}
