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

  function rand(min, max) { return min + Math.random() * (max - min); }
  function pick(arr) { return arr[(Math.random() * arr.length) | 0]; }

  function range(value, fallback) {
    if (Array.isArray(value) && value.length >= 2) return [+value[0], +value[1]];
    if (typeof value === 'number') return [value, value];
    return fallback;
  }

  function ease(t) {
    return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
  }

  // radius of a shape at a given angle, for a shape with apothem = size/2
  function radius(shape, angle, size) {
    var a = size / 2;
    if (shape === 'circle') return a;
    if (shape === 'square') return a / Math.max(Math.abs(Math.cos(angle)), Math.abs(Math.sin(angle)));
    // triangle
    return a / Math.max(Math.cos(angle), Math.cos(angle - Math.PI * 2 / 3), Math.cos(angle - Math.PI * 4 / 3));
  }

  function draw(ctx, x, y, size, from, to, t, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    for (var i = 0; i < SEGMENTS; i++) {
      var angle = (i / SEGMENTS) * Math.PI * 2;
      var r = (radius(from, angle, size) * (1 - t)) + (radius(to, angle, size) * t);
      var px = x + Math.cos(angle) * r;
      var py = y + Math.sin(angle) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
  }

  var canvas, ctx;

  function getCanvas(options) {
    if (options && options.target) return options.target;
    if (canvas) return canvas;
    canvas = document.createElement('canvas');
    canvas.style.cssText = 'position:fixed;top:0;left:0;pointer-events:none;z-index:9999';
    document.body.appendChild(canvas);
    ctx = canvas.getContext('2d');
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
    var ctx = c.getContext('2d');

    var from = options.from || pick(SHAPES);
    var to = options.to || pick(SHAPES);
    var colors = options.colors || COLORS;
    var sizeRange = range(options.size, [15, 70]);
    var durationRange = range(options.speed, [500, 1200]);
    var count = options.count || 20;

    var particles = [];
    for (var i = 0; i < count; i++) {
      particles.push({
        x: options.x != null ? options.x : rand(0, c.width),
        y: options.y != null ? options.y : rand(0, c.height),
        size: rand(sizeRange[0], sizeRange[1]),
        duration: rand(durationRange[0], durationRange[1]),
        start: performance.now(),
        from: from,
        to: to,
        color: pick(colors),
        vx: rand(-2, 2),
        vy: rand(-2, 2)
      });
    }

    function frame(now) {
      ctx.clearRect(0, 0, c.width, c.height);
      for (var i = 0; i < particles.length; i++) {
        var p = particles[i];
        p.x += p.vx;
        p.y += p.vy;
        var r = p.size / 2;
        if (p.x < r) { p.x = r; p.vx = -p.vx; }
        else if (p.x > c.width - r) { p.x = c.width - r; p.vx = -p.vx; }
        if (p.y < r) { p.y = r; p.vy = -p.vy; }
        else if (p.y > c.height - r) { p.y = c.height - r; p.vy = -p.vy; }

        var t = (now - p.start) / p.duration;
        if (t >= 1) {
          p.start = now;
          t = 0;
          var tmp = p.from; p.from = p.to; p.to = tmp;
        }
        draw(ctx, p.x, p.y, p.size, p.from, p.to, ease(t), p.color);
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
    options.speed = [500, 1200];
    return morph(options);
  };

  morph.shapes = SHAPES;

  return morph;
});
