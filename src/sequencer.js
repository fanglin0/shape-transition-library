// Sequencer: plays a timeline of scenes on a morph instance.
//
// A sequence is one of:
//   - an array of scenes
//   - a function (index, rng) => scene, for endless generated sequences
//   - { scenes, base, loop } where `base` options are applied under every
//     scene, so one scene's settings never leak into the next
//
// A scene is:
//   {
//     name, caption,           // free-form, handy for UI
//     duration: 12000,         // ms (scaled by the instance's tempo)
//     set: { ...options },     // applied when the scene starts
//     keys: [{ at: 4000, set: { ... } }]  // timed changes within the scene
//   }

export function attachSequencer(instance) {
  const events = instance._events;
  const rng = instance._rng;
  let seq = null;
  let index = -1;
  let scene = null;
  let elapsed = 0;
  let keyIndex = 0;
  let loop = true;
  let playing = false;

  function normalise(sequence) {
    if (typeof sequence === 'function') return { get: sequence, length: Infinity, base: null, loop: true };
    if (Array.isArray(sequence)) sequence = { scenes: sequence };
    const scenes = sequence.scenes || [];
    return {
      get: (i) => scenes[i],
      length: scenes.length,
      base: sequence.base || null,
      loop: sequence.loop !== false
    };
  }

  function enter(i) {
    if (!seq) return;
    if (seq.length !== Infinity) i = ((i % seq.length) + seq.length) % seq.length;
    else i = Math.max(0, i);
    index = i;
    scene = seq.get(i, rng) || {};
    elapsed = 0;
    keyIndex = 0;
    scene._keys = (scene.keys || []).slice().sort((a, b) => a.at - b.at);
    instance.set({ ...(seq.base || {}), ...(scene.set || {}) });
    events.emit('scene', info());
  }

  function info() {
    return {
      index,
      total: seq ? seq.length : 0,
      name: scene && scene.name,
      caption: scene && scene.caption,
      duration: scene && scene.duration,
      elapsed,
      progress: scene && scene.duration ? Math.min(1, elapsed / scene.duration) : 0,
      scene
    };
  }

  instance._tick = (dt) => {
    if (!playing || !scene) return;
    elapsed += dt * (instance.options.tempo || 1);
    const keys = scene._keys;
    while (keyIndex < keys.length && keys[keyIndex].at <= elapsed) {
      instance.set(keys[keyIndex].set || {});
      events.emit('key', { ...info(), key: keys[keyIndex] });
      keyIndex++;
    }
    if (scene.duration && elapsed >= scene.duration) {
      if (index + 1 >= seq.length && !loop) {
        playing = false;
        events.emit('end', info());
      } else {
        enter(index + 1);
      }
    }
  };

  /** Play a sequence. options: { loop = true, start = 0 } */
  instance.play = (sequence, options = {}) => {
    seq = normalise(sequence);
    loop = options.loop != null ? options.loop : seq.loop;
    playing = true;
    enter(options.start || 0);
    return instance;
  };
  /** Stop advancing scenes; the current state keeps animating. */
  instance.stop = () => { playing = false; return instance; };
  instance.next = () => { if (seq) { playing = true; enter(index + 1); } return instance; };
  instance.prev = () => { if (seq) { playing = true; enter(index - 1); } return instance; };
  instance.goTo = (i) => { if (seq) { playing = true; enter(i); } return instance; };
  Object.defineProperty(instance, 'scene', { get: () => (seq ? info() : null), enumerable: true });
  Object.defineProperty(instance, 'playing', { get: () => playing, enumerable: true });
  return instance;
}
