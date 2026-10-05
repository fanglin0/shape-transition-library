/* morph — lightweight shape-transition animation (circle, square, triangle) */
(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = factory();
  } else {
    root.morph = factory();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var SHAPES = ['circle', 'square', 'triangle'];
  var COLORS = ['#26ccff', '#ff5e7e', '#88ff5a', '#ffa62d', '#9b5de5', '#f15bb5'];
  var SEGMENTS = 24;
  var TAU = Math.PI * 2;

  function rand(min, max) { return min + Math.random() * (max - min); }
  function pick(arr) { return arr[(Math.random() * arr.length) | 0]; }

  function range(value, fallback) {
    if (Array.isArray(value) && value.length >= 2) return [Math.min(+value[0], +value[1]), Math.max(+value[0], +value[1])];
    if (typeof value === 'number') return [value, value];
    return fallback;
  }

  function ease(t) {
    return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
  }

  function hexToRgb(hex) {
    var h = hex.replace('#', '');
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    var n = parseInt(h, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }

  // radius of a shape at a given angle, for a shape with apothem = size/2
  function radius(shape, angle, size) {
    var a = size / 2;
    if (shape === 'circle') return a;
    if (shape === 'square') return a / Math.max(Math.abs(Math.cos(angle)), Math.abs(Math.sin(angle)));
    // triangle
    return a / Math.max(Math.cos(angle), Math.cos(angle - Math.PI * 2 / 3), Math.cos(angle - Math.PI * 4 / 3));
  }

  function draw(ctx, x, y, size, from, to, t, r, g, b) {
    ctx.fillStyle = 'rgb(' + r + ',' + g + ',' + b + ')';
    ctx.beginPath();
    for (var i = 0; i < SEGMENTS; i++) {
      var angle = (i / SEGMENTS) * Math.PI * 2;
      var rad = (radius(from, angle, size) * (1 - t)) + (radius(to, angle, size) * t);
      var px = x + Math.cos(angle) * rad;
      var py = y + Math.sin(angle) * rad;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
  }

  var canvas;

  function getCanvas(options) {
    if (options && options.target) return options.target;
    if (canvas) return canvas;
    canvas = document.createElement('canvas');
    canvas.style.cssText = 'position:fixed;top:0;left:0;pointer-events:none;z-index:9999';
    document.body.appendChild(canvas);
    return canvas;
  }

  function fit(c) {
    c.width = window.innerWidth;
    c.height = window.innerHeight;
  }

  function morph(options) {
    options = options || {};
    var c = getCanvas(options);
    if (!options.target) fit(c);
    var context = c.getContext('2d');

    // Live state — everything the frame loop reads comes from here,
    // so the animation can be mutated on the fly.
    var state = {
      from: options.from || pick(SHAPES),
      to: options.to || pick(SHAPES),
      colors: options.colors || COLORS,
      color: options.color,
      targetColor: options.targetColor,
      sizeRange: range(options.size, [15, 70]),
      speedRange: range(options.speed, [0.5, 2.5]),
      durationRange: range(options.duration, [500, 1200]),
      xRange: range(options.x, [0, c.width]),
      yRange: range(options.y, [0, c.height]),
      count: options.count || 20,
      randomMovement: !!options.randomMovement
    };

    var particles = [];
    var running = true;
    var rafId = null;

    function pickColors() {
      var colors = state.colors || COLORS;
      var fc, tc;
      if (state.color && state.targetColor) {
        fc = state.color; tc = state.targetColor;
      } else if (state.color) {
        fc = state.color; tc = pick(colors);
      } else if (state.targetColor) {
        fc = pick(colors); tc = state.targetColor;
      } else {
        fc = pick(colors);
        do { tc = pick(colors); } while (tc === fc);
      }
      return [fc, tc];
    }

    function makeParticle(fromParent) {
      var parent = null;
      if (fromParent && particles.length) parent = particles[(Math.random() * particles.length) | 0];
      var pair = pickColors();
      return {
        x: parent ? parent.x + rand(-8, 8) : rand(state.xRange[0], state.xRange[1]),
        y: parent ? parent.y + rand(-8, 8) : rand(state.yRange[0], state.yRange[1]),
        dir: parent ? parent.dir + rand(-0.9, 0.9) : rand(0, TAU),
        sizePhase: rand(0, TAU),
        sizeRate: rand(0.002, 0.006),
        speedPhase: rand(0, TAU),
        speedRate: rand(0.002, 0.006),
        from: state.from,
        to: state.to,
        duration: rand(state.durationRange[0], state.durationRange[1]),
        start: performance.now(),
        colorFrom: hexToRgb(pair[0]),
        colorTo: hexToRgb(pair[1])
      };
    }

    // Split / merge: grow or shrink the particle list. New particles
    // spawn right next to an existing one so it looks like the shape
    // is multiplying.
    function setCount(n) {
      n = Math.max(0, Math.round(+n || 0));
      while (particles.length < n) particles.push(makeParticle(true));
      if (n < particles.length) particles.length = n;
      state.count = n;
    }

    function update(opts) {
      if (!opts) return;
      if (opts.from !== undefined) state.from = opts.from;
      if (opts.to !== undefined) state.to = opts.to;
      if (opts.colors !== undefined) state.colors = opts.colors;
      if (opts.color !== undefined) state.color = opts.color;
      if (opts.targetColor !== undefined) state.targetColor = opts.targetColor;
      if (opts.size !== undefined) state.sizeRange = range(opts.size, [15, 70]);
      if (opts.speed !== undefined) state.speedRange = range(opts.speed, [0.5, 2.5]);
      if (opts.duration !== undefined) state.durationRange = range(opts.duration, [500, 1200]);
      if (opts.x !== undefined) state.xRange = range(opts.x, [0, c.width]);
      if (opts.y !== undefined) state.yRange = range(opts.y, [0, c.height]);
      if (opts.randomMovement !== undefined) state.randomMovement = !!opts.randomMovement;
      if (opts.count !== undefined) setCount(opts.count);

      for (var i = 0; i < particles.length; i++) {
        var p = particles[i];
        if (opts.from !== undefined) p.from = state.from;
        if (opts.to !== undefined) p.to = state.to;
        if (opts.color !== undefined || opts.targetColor !== undefined || opts.colors !== undefined) {
          var pair = pickColors();
          p.colorFrom = hexToRgb(pair[0]);
          p.colorTo = hexToRgb(pair[1]);
        }
      }
    }

    setCount(state.count);

    function frame(now) {
      if (!running) return;
      context.clearRect(0, 0, c.width, c.height);

      var sizeMid = (state.sizeRange[0] + state.sizeRange[1]) / 2;
      var sizeAmp = (state.sizeRange[1] - state.sizeRange[0]) / 2;
      var speedMid = (state.speedRange[0] + state.speedRange[1]) / 2;
      var speedAmp = (state.speedRange[1] - state.speedRange[0]) / 2;

      for (var j = 0; j < particles.length; j++) {
        var p = particles[j];

        var size = sizeMid + sizeAmp * Math.sin(p.sizePhase + now * p.sizeRate);
        var speed = speedMid + speedAmp * Math.sin(p.speedPhase + now * p.speedRate);
        if (speed < 0) speed = 0;

        if (state.randomMovement) p.dir += rand(-0.2, 0.2);

        p.x += Math.cos(p.dir) * speed;
        p.y += Math.sin(p.dir) * speed;

        var r = size / 2;
        if (p.x < r) { p.x = r; p.dir = Math.PI - p.dir; }
        else if (p.x > c.width - r) { p.x = c.width - r; p.dir = Math.PI - p.dir; }
        if (p.y < r) { p.y = r; p.dir = -p.dir; }
        else if (p.y > c.height - r) { p.y = c.height - r; p.dir = -p.dir; }

        var t = (now - p.start) / p.duration;
        if (t >= 1) {
          p.start = now;
          t = 0;
          var tmp = p.from; p.from = p.to; p.to = tmp;
          var tmpColor = p.colorFrom; p.colorFrom = p.colorTo; p.colorTo = tmpColor;
        }
        var e = ease(t);
        var cr = (p.colorFrom[0] + (p.colorTo[0] - p.colorFrom[0]) * e) | 0;
        var cg = (p.colorFrom[1] + (p.colorTo[1] - p.colorFrom[1]) * e) | 0;
        var cb = (p.colorFrom[2] + (p.colorTo[2] - p.colorFrom[2]) * e) | 0;

        draw(context, p.x, p.y, size, p.from, p.to, e, cr, cg, cb);
      }
      rafId = requestAnimationFrame(frame);
    }

    rafId = requestAnimationFrame(frame);

    return {
      update: update,
      setCount: setCount,
      count: function () { return particles.length; },
      destroy: function () {
        running = false;
        if (rafId) cancelAnimationFrame(rafId);
      }
    };
  }

  morph.random = function (options) {
    options = options || {};
    options.from = pick(SHAPES);
    options.to = pick(SHAPES);
    options.colors = COLORS;
    options.size = [15, 70];
    options.speed = [0.5, 2.5];
    options.duration = [500, 1200];
    return morph(options);
  };

  morph.shapes = SHAPES;
  morph.colors = COLORS;

  return morph;
});
