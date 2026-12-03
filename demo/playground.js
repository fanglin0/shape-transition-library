(function () {
  'use strict';

  var G = window.GestaltMorph;
  var $ = function (id) { return document.getElementById(id); };
  var dark = document.documentElement.dataset.theme === 'dark';

  var SHAPES = G.shapeNames().concat(['polygon:5', 'polygon:6', 'star:7', 'star:4:0.6', 'blob:7']);
  var DEFAULT_GLYPHS = ['circle', 'square', 'triangle'];

  // --- populate selects ----------------------------------------------------

  function fill(select, values, selected) {
    values.forEach(function (v) {
      var o = document.createElement('option');
      o.value = o.textContent = v;
      if (v === selected) o.selected = true;
      select.appendChild(o);
    });
  }
  fill($('formation'), G.formationNames(), 'drift');
  fill($('shape'), SHAPES, 'heart');
  fill($('figure'), SHAPES, '');
  var paletteNames = Object.keys(G.palettes);
  fill($('palette'), paletteNames, dark ? 'ink-dark' : 'ink');

  SHAPES.forEach(function (name) {
    var label = document.createElement('label');
    label.innerHTML = '<input type="checkbox" value="' + name + '"' + (DEFAULT_GLYPHS.indexOf(name) >= 0 ? ' checked' : '') + '> ' + name;
    $('glyphs').appendChild(label);
  });

  // --- read the panel -----------------------------------------------------

  function val(id) { return $(id).value; }
  function n(id) { return Number($(id).value); }

  function readFormation() {
    var type = val('formation');
    var f = { type: type };
    if (type === 'outline' || type === 'fill') f.shape = val('shape');
    if (type === 'outline') { f.gaps = n('gaps'); f.gapSize = 0.12; }
    if (type === 'fill' && $('invert').checked) f.invert = true;
    if (type === 'clusters') f.groups = n('groups');
    if (type === 'grid') { f.pattern = val('pattern'); f.colors = n('colorCount'); }
    if (type === 'fate') f.amplitude = n('amplitude');
    return Object.keys(f).length === 1 ? type : f;
  }

  function readOptions() {
    var glyphs = Array.prototype.map.call(document.querySelectorAll('#glyphs input:checked'), function (i) { return i.value; });
    var size = n('size');
    var o = {
      formation: readFormation(),
      glyphs: glyphs.length ? glyphs : ['circle'],
      count: n('count'),
      size: $('autosize').checked ? 'auto' : [Math.round(size * 0.6), size],
      style: val('style'),
      speed: n('speed'),
      morph: [Math.round(n('morph') * 0.7), n('morph')],
      spin: n('spin'),
      palette: val('palette'),
      colorCount: n('colorCount'),
      figure: val('figure') ? { shape: val('figure'), color: 0, alpha: 0.15 } : null
    };
    if (o.figure && typeof o.formation === 'object') o.figure.scale = o.formation.scale;
    return o;
  }

  // --- reflect state into the panel -------------------------------------------

  function syncVisibility() {
    var type = val('formation');
    document.querySelectorAll('[data-for]').forEach(function (el) {
      el.hidden = el.dataset.for.split(' ').indexOf(type) < 0;
    });
    $('size').parentNode.hidden = $('autosize').checked;
  }

  function syncOutputs() {
    document.querySelectorAll('.controls input[type="range"]').forEach(function (input) {
      var out = input.parentNode.querySelector('output');
      if (out) out.textContent = input.value;
    });
  }

  function writeCode(o) {
    var lines = ["import { createMorph } from 'gestalt-morph';", '', "createMorph('#hero', " + JSON.stringify(o, null, 2) + ');'];
    $('code').textContent = lines.join('\n');
  }

  // --- wire it up -----------------------------------------------------------

  var morph = G.createMorph($('stage'), readOptions());
  var autoplay = false;

  function apply() {
    syncVisibility();
    syncOutputs();
    var o = readOptions();
    if (autoplay) setAutoplay(false);
    morph.set(o);
    writeCode(o);
  }

  document.querySelectorAll('.controls input, .controls select').forEach(function (el) {
    el.addEventListener('input', apply);
  });

  function setAutoplay(on) {
    autoplay = on;
    $('autoplay').textContent = 'Autoplay: ' + (on ? 'on' : 'off');
    $('autoplay').setAttribute('aria-pressed', String(on));
    if (on) {
      morph.play(G.sequences.drift());
      writeCode({ autoplay: true, palette: val('palette') });
    } else {
      morph.stop();
    }
  }

  $('autoplay').addEventListener('click', function () { setAutoplay(!autoplay); });

  // one generated drift scene, written back into the panel
  $('randomize').addEventListener('click', function () {
    var rng = function () { return Math.random(); };
    rng.range = function (a, b) { return a + Math.random() * (b - a); };
    rng.pick = function (a) { return a[(Math.random() * a.length) | 0]; };
    rng.int = function (k) { return (Math.random() * k) | 0; };
    var scene = G.sequences.drift()(0, rng);
    var s = scene.set;
    var f = typeof s.formation === 'string' ? { type: s.formation } : s.formation;
    $('formation').value = f.type;
    if (f.shape) $('shape').value = f.shape;
    if (f.gaps != null) $('gaps').value = f.gaps;
    if (f.groups) $('groups').value = f.groups;
    if (f.pattern) $('pattern').value = f.pattern;
    $('count').value = s.count;
    $('speed').value = s.speed.toFixed(1);
    $('colorCount').value = s.colorCount;
    $('autosize').checked = s.size === 'auto';
    document.querySelectorAll('#glyphs input').forEach(function (i) { i.checked = s.glyphs.indexOf(i.value) >= 0; });
    apply();
  });

  $('copy').addEventListener('click', function () {
    var text = $('code').textContent;
    var done = function () { $('copy').textContent = 'Copied'; setTimeout(function () { $('copy').textContent = 'Copy code'; }, 1200); };
    if (navigator.clipboard) navigator.clipboard.writeText(text).then(done, function () {});
  });

  syncVisibility();
  syncOutputs();
  writeCode(readOptions());
})();
