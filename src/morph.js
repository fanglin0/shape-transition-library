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

    var from = options.from || pick(SHAPES);
    var to = options.to || pick(SHAPES);
    var colors = options.colors || COLORS;

    var sizeRange = range(options.size, [15, 70]);
    var speedRange = range(options.speed, [0.5, 2.5]);
    var durationRange = range(options.duration, [500, 1200]);
    var xRange = range(options.x, [0, c.width]);
    var yRange = range(options.y, [0, c.height]);
    var count = options.count || 20;
    var randomMovement = !!options.randomMovement;

    var sizeMid = (sizeRange[0] + sizeRange[1]) / 2;
    var sizeAmp = (sizeRange[1] - sizeRange[0]) / 2;
    var speedMid = (speedRange[0] + speedRange[1]) / 2;
    var speedAmp = (speedRange[1] - speedRange[0]) / 2;

    var particles = [];
    for (var i = 0; i < count; i++) {
      var fromColor, toColor;
      if (options.color && options.targetColor) {
        fromColor = options.color;
        toColor = options.targetColor;
      } else if (options.color) {
        fromColor = options.color;
        toColor = pick(colors);
      } else if (options.targetColor) {
        fromColor = pick(colors);
        toColor = options.targetColor;
      } else {
        fromColor = pick(colors);
        do { toColor = pick(colors); } while (toColor === fromColor);
      }

      particles.push({
        x: rand(xRange[0], xRange[1]),
        y: rand(yRange[0], yRange[1]),
        dir: rand(0, TAU),
        sizePhase: rand(0, TAU),
        sizeRate: rand(0.002, 0.006),
        speedPhase: rand(0, TAU),
        speedRate: rand(0.002, 0.006),
        from: from,
        to: to,
        colorFrom: hexToRgb(fromColor),
        colorTo: hexToRgb(toColor),
        duration: rand(durationRange[0], durationRange[1]),
        start: performance.now()
      });
    }

    function frame(now) {
      context.clearRect(0, 0, c.width, c.height);
      for (var j = 0; j < particles.length; j++) {
        var p = particles[j];

        var size = sizeMid + sizeAmp * Math.sin(p.sizePhase + now * p.sizeRate);
        var speed = speedMid + speedAmp * Math.sin(p.speedPhase + now * p.speedRate);
        if (speed < 0) speed = 0;

        if (randomMovement) p.dir += rand(-0.2, 0.2);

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
      requestAnimationFrame(frame);
    }

    requestAnimationFrame(frame);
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

  return morph;
});
