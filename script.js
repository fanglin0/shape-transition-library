(function () {
  'use strict';

  var canvas = document.getElementById('demo');

  var fromEl = document.getElementById('from');
  var toEl = document.getElementById('to');
  var colorEl = document.getElementById('color');
  var targetColorEl = document.getElementById('targetColor');
  var sizeMinEl = document.getElementById('sizeMin');
  var sizeMaxEl = document.getElementById('sizeMax');
  var speedMinEl = document.getElementById('speedMin');
  var speedMaxEl = document.getElementById('speedMax');
  var durationMinEl = document.getElementById('durationMin');
  var durationMaxEl = document.getElementById('durationMax');
  var countEl = document.getElementById('count');
  var randomMovementEl = document.getElementById('randomMovement');
  var multiplyEl = document.getElementById('multiply');
  var randomizeEl = document.getElementById('randomize');
  var autoRandomizeEl = document.getElementById('autoRandomize');

  // Populate the shape dropdowns from the library.
  morph.shapes.forEach(function (shape) {
    var a = document.createElement('option');
    a.value = shape;
    a.textContent = shape;
    fromEl.appendChild(a);
    toEl.appendChild(a.cloneNode(true));
  });

  var api = morph({
    target: canvas,
    from: 'circle',
    to: 'triangle',
    color: '#26ccff',
    targetColor: '#ff5e7e',
    size: [40, 60],
    speed: [1, 3],
    duration: [500, 1200],
    count: 1,
    randomMovement: false
  });

  function readControls() {
    return {
      from: fromEl.value,
      to: toEl.value,
      color: colorEl.value,
      targetColor: targetColorEl.value,
      size: [Number(sizeMinEl.value), Number(sizeMaxEl.value)],
      speed: [Number(speedMinEl.value), Number(speedMaxEl.value)],
      duration: [Number(durationMinEl.value), Number(durationMaxEl.value)],
      count: Number(countEl.value),
      randomMovement: randomMovementEl.checked
    };
  }

  // Write the current animation state into the control fields.
  function writeControls(opts) {
    fromEl.value = opts.from;
    toEl.value = opts.to;
    colorEl.value = opts.color;
    targetColorEl.value = opts.targetColor;
    sizeMinEl.value = opts.size[0];
    sizeMaxEl.value = opts.size[1];
    speedMinEl.value = opts.speed[0];
    speedMaxEl.value = opts.speed[1];
    durationMinEl.value = opts.duration[0];
    durationMaxEl.value = opts.duration[1];
    countEl.value = opts.count;
    randomMovementEl.checked = opts.randomMovement;
    updateMultiplyLabel(opts.count);
  }

  function applyControls() {
    api.update(readControls());
  }

  function updateMultiplyLabel(count) {
    var next = nextMultiply(count);
    multiplyEl.textContent = 'Multiply ×' + next;
  }

  // Cycle 1 -> 2 -> 4 -> 1 (split into 2, then 4, then back to 1).
  var MULTIPLY_STEPS = [1, 2, 4];
  function nextMultiply(current) {
    var i = MULTIPLY_STEPS.indexOf(current);
    return MULTIPLY_STEPS[(i + 1) % MULTIPLY_STEPS.length];
  }

  multiplyEl.addEventListener('click', function () {
    var next = nextMultiply(Number(countEl.value) || 1);
    countEl.value = next;
    api.setCount(next);
    updateMultiplyLabel(next);
  });

  function randomHex() {
    var letters = '0123456789abcdef';
    var s = '#';
    for (var i = 0; i < 6; i++) s += letters[(Math.random() * 16) | 0];
    return s;
  }

  function randomRange(min, max) {
    return Math.round(min + Math.random() * (max - min));
  }

  function applyRandom() {
    var size = [randomRange(10, 90), randomRange(100, 200)].sort(function (a, b) { return a - b; });
    var speed = [randomRange(0, 5), randomRange(6, 20)].sort(function (a, b) { return a - b; });
    var duration = [randomRange(100, 800), randomRange(900, 2000)].sort(function (a, b) { return a - b; });

    writeControls({
      from: morph.shapes[(Math.random() * morph.shapes.length) | 0],
      to: morph.shapes[(Math.random() * morph.shapes.length) | 0],
      color: randomHex(),
      targetColor: randomHex(),
      size: size,
      speed: speed,
      duration: duration,
      count: (Math.random() * 8 + 1) | 0,
      randomMovement: Math.random() < 0.5
    });

    applyControls();
  }

  randomizeEl.addEventListener('click', applyRandom);

  // Toggle: ON -> continuously randomize every value (panel ignored).
  // OFF -> stop randomizing and let the panel values take effect.
  var autoMode = false;
  var autoTimer = null;
  var controlInputs = [
    fromEl, toEl, colorEl, targetColorEl,
    sizeMinEl, sizeMaxEl, speedMinEl, speedMaxEl,
    durationMinEl, durationMaxEl, countEl, randomMovementEl
  ];

  function setAutoMode(on) {
    autoMode = on;
    autoRandomizeEl.textContent = 'Auto-randomize: ' + (on ? 'ON' : 'OFF');
    autoRandomizeEl.classList.toggle('active', on);
    controlInputs.forEach(function (el) { el.disabled = on; });
    if (on) {
      if (!autoTimer) autoTimer = setInterval(applyRandom, 400);
    } else {
      clearInterval(autoTimer);
      autoTimer = null;
      applyControls();
    }
  }

  autoRandomizeEl.addEventListener('click', function () {
    setAutoMode(!autoMode);
  });

  // Every control change manipulates the animation live.
  controlInputs.forEach(function (el) {
    el.addEventListener('input', applyControls);
    el.addEventListener('change', applyControls);
  });

  writeControls({
    from: 'circle',
    to: 'triangle',
    color: '#26ccff',
    targetColor: '#ff5e7e',
    size: [40, 60],
    speed: [1, 3],
    duration: [500, 1200],
    count: 1,
    randomMovement: false
  });
})();
