(function () {
  'use strict';

  var G = window.GestaltMorph;
  var $ = function (id) { return document.getElementById(id); };
  var root = document.documentElement;

  var PALETTE = { light: 'ink', dark: 'ink-dark' };
  var DRIFT_NOTE = {
    name: 'Free drift',
    caption: 'No principle this time. Formation, shape, number and colour change at random. Notice how quickly you start grouping things anyway.',
    cite: ''
  };

  // keep the figures clear of the masthead, caption and transport bar
  var caption = document.querySelector('.caption');
  function inset(w) {
    if (w <= 700) return 14;
    return { top: 92, bottom: 76, right: 36, left: caption.getBoundingClientRect().right + 12 };
  }

  var morph = G.createMorph($('stage'), {
    palette: PALETTE[root.dataset.theme] || 'ink',
    inset: inset
  });

  var mode = 'gestalt';
  var progressItems = [];

  // --- scenes & captions ----------------------------------------------

  function buildProgress(total) {
    var list = $('progress');
    list.textContent = '';
    progressItems = [];
    for (var i = 0; i < total; i++) {
      var li = document.createElement('li');
      li.innerHTML = '<span><i></i></span>';
      li.title = 'Scene ' + (i + 1);
      li.dataset.index = i;
      li.addEventListener('click', function (e) {
        morph.goTo(Number(e.currentTarget.dataset.index));
      });
      list.appendChild(li);
      progressItems.push(li);
    }
    list.hidden = total === Infinity || !total;
  }

  var pad = function (n) { return (n < 10 ? '0' : '') + n; };

  function showScene(s) {
    var meta = mode === 'drift' ? DRIFT_NOTE : s.scene;
    var caption = $('scene-name').parentNode;
    caption.classList.add('fading');
    setTimeout(function () {
      $('scene-num').textContent = pad(s.index + 1);
      $('scene-total').textContent = mode === 'drift' ? '∞' : pad(s.total);
      $('scene-name').textContent = meta.name;
      $('scene-caption').textContent = meta.caption;
      $('scene-cite').textContent = meta.cite || '';
      caption.classList.remove('fading');
    }, 450);
  }

  morph.on('scene', showScene);

  function play(which) {
    mode = which;
    var seq = which === 'drift' ? G.sequences.drift() : G.sequences.gestalt();
    buildProgress(which === 'drift' ? 0 : seq.scenes.length);
    // demo.html#3 opens on the third study
    var start = which === 'gestalt' ? (parseInt(location.hash.slice(1), 10) || 1) - 1 : 0;
    morph.play(seq, { start: start });
  }

  window.addEventListener('hashchange', function () {
    var n = parseInt(location.hash.slice(1), 10);
    if (mode === 'gestalt' && n) morph.goTo(n - 1);
  });

  morph.on('scene', function (s) {
    if (mode === 'gestalt' && history.replaceState) history.replaceState(null, '', '#' + (s.index + 1));
  });

  // progress bar follows the current scene
  (function tick() {
    var s = morph.scene;
    if (s && progressItems.length) {
      for (var i = 0; i < progressItems.length; i++) {
        var fill = i < s.index ? 1 : i === s.index ? s.progress : 0;
        progressItems[i].firstChild.firstChild.style.width = (fill * 100).toFixed(2) + '%';
        progressItems[i].classList.toggle('done', i < s.index);
      }
    }
    requestAnimationFrame(tick);
  })();

  // --- transport ------------------------------------------------------

  function setPaused(p) {
    if (p) morph.pause(); else morph.resume();
    $('pause').textContent = p ? 'Play' : 'Pause';
    $('pause').setAttribute('aria-label', p ? 'Play' : 'Pause');
  }

  $('prev').addEventListener('click', function () { morph.prev(); });
  $('next').addEventListener('click', function () { morph.next(); });
  $('pause').addEventListener('click', function () { setPaused(!morph.paused); });

  // --- theme ----------------------------------------------------------

  function setTheme(theme) {
    root.dataset.theme = theme;
    $('theme-toggle').textContent = theme === 'dark' ? 'Light' : 'Dark';
    morph.set({ palette: PALETTE[theme] });
    try { localStorage.setItem('gestalt-theme', theme); } catch (e) {}
  }
  $('theme-toggle').addEventListener('click', function () {
    setTheme(root.dataset.theme === 'dark' ? 'light' : 'dark');
  });
  $('theme-toggle').textContent = root.dataset.theme === 'dark' ? 'Light' : 'Dark';

  // --- panels ---------------------------------------------------------

  function panel(toggleId, panelId) {
    var btn = $(toggleId), el = $(panelId);
    btn.addEventListener('click', function () {
      var open = el.hidden;
      document.querySelectorAll('.panel').forEach(function (p) { p.hidden = true; });
      document.querySelectorAll('[aria-controls]').forEach(function (b) { b.setAttribute('aria-expanded', 'false'); });
      el.hidden = !open;
      btn.setAttribute('aria-expanded', String(open));
    });
  }
  panel('about-toggle', 'about');
  panel('tune-toggle', 'tune');

  $('mode').addEventListener('change', function (e) { play(e.target.value); });
  $('tempo').addEventListener('input', function (e) {
    morph.set({ tempo: Number(e.target.value) });
    $('tempo-out').textContent = Number(e.target.value).toFixed(1) + '×';
  });
  $('density').addEventListener('input', function (e) {
    morph.set({ density: Number(e.target.value) });
    $('density-out').textContent = Number(e.target.value).toFixed(1) + '×';
  });

  // --- keyboard -------------------------------------------------------

  document.addEventListener('keydown', function (e) {
    if (e.target.closest && e.target.closest('input, select, textarea')) return;
    if (e.key === 'ArrowRight') morph.next();
    else if (e.key === 'ArrowLeft') morph.prev();
    else if (e.key === ' ') { e.preventDefault(); setPaused(!morph.paused); }
    else if (e.key === 't') $('theme-toggle').click();
    else if (e.key === 'Escape') {
      document.querySelectorAll('.panel').forEach(function (p) { p.hidden = true; });
      document.querySelectorAll('[aria-controls]').forEach(function (b) { b.setAttribute('aria-expanded', 'false'); });
    }
  });

  play('gestalt');
})();
