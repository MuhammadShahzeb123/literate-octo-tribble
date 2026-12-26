/* "How it works": ties the 3D scene to the scroll position. The page itself always scrolls normally. */
(function () {
  'use strict';
  const root = document.getElementById('how-it-works');
  const stage = document.getElementById('howStage');
  if (!root || !stage) return;
  const get = function (id) { return document.getElementById(id); };
  const xrayBtn = get('chXray');
  const tamperBtn = get('chTamper');
  const soundBtn = get('chSound');
  const status = get('chStatus');
  const head = root.querySelector('.section-head');
  const steps = Array.from(root.querySelectorAll('.how-step'));
  const copies = steps.map(function (s) { return s.querySelector('.how-copy'); });
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const narrow = window.matchMedia('(max-width: 960px)');

  let film = null;
  let view = null;
  let loading = false;
  let visible = false;
  let tamper = false;
  let xray = false;
  let sound = false;
  let clock = -1;      // where the story is
  let idle = 0;        // wall time, for idle motion only
  let last = 0;
  let raf = 0;
  let cueList = [];
  let slow = 0;
  let timed = 0;
  let pinned = null;   // set by the test hook

  // How many steps have passed the middle of the window.
  function scrolled() {
    const a = steps[0].getBoundingClientRect();
    return (window.innerHeight / 2 - a.top) / a.height;
  }

  function target(x) {
    const track = film.TRACK;
    let t;
    if (reduced.matches) t = film.STILLS[Math.max(0, Math.min(4, Math.floor(x)))];
    else if (x <= track[0][0]) t = track[0][1];
    else {
      let i = 1;
      while (i < track.length - 1 && x > track[i][0]) i += 1;
      const p = track[i - 1]; const q = track[i];
      t = p[1] + (q[1] - p[1]) * Math.min(1, (x - p[0]) / (q[0] - p[0]));
    }
    if (tamper && reduced.matches && x >= 2) t = 29.4;
    return tamper ? Math.min(t, film.TAMPER_END - 0.1) : t;
  }

  // On small screens the text waits under the picture, then fades as the next step pushes it up.
  function fadeCopies() {
    const rest = narrow.matches ? parseFloat(getComputedStyle(copies[0]).top) : 0;
    const tops = narrow.matches ? copies.map(function (c) { return c.getBoundingClientRect().top; }) : [];
    copies.forEach(function (c, i) { c.style.opacity = narrow.matches ? Math.max(0, Math.min(1, 1 - (rest - tops[i] - 4) / 90)).toFixed(3) : ''; });
  }

  function frame(now) {
    raf = 0;
    if (!view || !visible) return;
    const raw = Math.max(0, now - last);
    last = now;
    const dt = Math.min(0.1, raw / 1000);
    const x = scrolled();
    const on = String((narrow.matches ? head.getBoundingClientRect().bottom < 64 : root.getBoundingClientRect().top <= 0) && x < 4.72);
    if (root.getAttribute('data-live') !== on) root.setAttribute('data-live', on);
    const to = pinned === null ? target(x + (narrow.matches ? 0.24 : 0)) : pinned; // narrow: the text changes earlier, so the story does too
    const before = clock;
    // Follow the scroll closely, with just enough easing to hide wheel notches. Long jumps cut.
    if (clock < 0 || reduced.matches || Math.abs(to - clock) > 20) clock = to;
    else clock += (to - clock) * (1 - Math.exp(-dt / 0.085));
    if (Math.abs(to - clock) < 0.002) clock = to;
    if (!reduced.matches) idle += dt;
    if (clock > before && clock - before < 1.5) {
      if (sound) cueList.forEach(function (c) { if (c[0] > before && c[0] <= clock) view.sound.play(c[1]); });
    }
    if (tamper && clock >= 28.4 && !status.textContent) {
      status.textContent = 'The safety codes differ. Someone is in the middle, so the room is closed and no message is sent.';
    }
    timed += 1; if (raw > 21) slow += 1;
    if (timed >= 24) { if (slow > 7) view.lowerQuality(); timed = 0; slow = 0; }
    // Nothing moves once the picture has gone dark, so stop drawing it.
    const dark = !tamper && clock > 59 && clock === before;
    if (!dark) view.draw(clock, tamper, dt, idle);
    fadeCopies();
    if (!reduced.matches && !dark) wake();
  }

  function wake() { if (!raf && view && visible) raf = requestAnimationFrame(frame); }

  function start(module, scene) {
    film = module;
    view = scene;
    cueList = view.cues(false);
    root.setAttribute('data-state', 'ready');
    view.resize();

    xrayBtn.addEventListener('click', function () {
      xray = !xray;
      xrayBtn.setAttribute('aria-pressed', String(xray));
      view.setXray(xray);
      wake();
    });
    tamperBtn.addEventListener('click', function () {
      tamper = !tamper;
      tamperBtn.setAttribute('aria-pressed', String(tamper));
      root.setAttribute('data-tamper', String(tamper));
      cueList = view.cues(tamper);
      status.textContent = '';
      // Go to the step where it matters: the safety code check.
      if (tamper) {
        const box = steps[2].getBoundingClientRect();
        window.scrollTo({ top: window.scrollY + box.top + box.height * 0.62 - window.innerHeight / 2, behavior: reduced.matches ? 'instant' : 'smooth' });
      }
      wake();
    });
    soundBtn.addEventListener('click', function () {
      sound = !sound;
      soundBtn.setAttribute('aria-pressed', String(sound));
      if (sound) view.sound.enable(); else view.sound.suspend();
    });
    root.addEventListener('pointermove', function (e) {
      if (e.pointerType !== 'mouse' || reduced.matches) return;
      view.orbit.tx = -(e.clientX / window.innerWidth * 2 - 1);
      view.orbit.ty = e.clientY / window.innerHeight * 2 - 1;
    });
    root.addEventListener('pointerleave', function () { view.orbit.tx = 0; view.orbit.ty = 0; });
    window.addEventListener('scroll', function () { pinned = null; if (!raf) { last = performance.now(); wake(); } }, { passive: true });
    new ResizeObserver(function () { if (view) { view.resize(); wake(); } }).observe(stage);
    stage.querySelector('canvas').addEventListener('webglcontextlost', function () {
      view.sound.suspend(); view = null; root.setAttribute('data-state', 'failed');
      copies.forEach(function (c) { c.style.opacity = ''; });
    });
    document.addEventListener('visibilitychange', function () {
      last = performance.now();
      if (view && sound) { if (document.hidden) view.sound.suspend(); else view.sound.resume(); }
    });
    new IntersectionObserver(function (entries) {
      visible = entries[entries.length - 1].isIntersecting;
      last = performance.now();
      if (view && sound) { if (visible) view.sound.resume(); else view.sound.suspend(); }
      wake();
    }).observe(root);
  }

  function load() {
    if (loading) return;
    loading = true;
    import('./chamber.js').then(function (m) {
      return m.createChamber(stage, stage.querySelector('.ch-hud')).then(function (scene) { start(m, scene); });
    }).catch(function () { root.setAttribute('data-state', 'failed'); });
  }

  // Without WebGL the steps stay a plain list. With it, reserve the space now so nothing jumps later.
  const probe = document.createElement('canvas').getContext('webgl2');
  if (!probe) { root.setAttribute('data-state', 'failed'); return; }
  const lose = probe.getExtension('WEBGL_lose_context');
  if (lose) lose.loseContext();
  root.setAttribute('data-state', 'loading');
  new IntersectionObserver(function (entries) { if (entries[entries.length - 1].isIntersecting) load(); }, { rootMargin: '1200px 0px' }).observe(root);

  // Local test hook: jump to an exact moment. Only on localhost.
  if (/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) {
    window.__chamber = {
      seek: function (t, bad) { tamper = !!bad; pinned = t; clock = t; if (idle < 3) idle = 3; view.draw(t, tamper, 1, idle); wake(); return view.stats(); },
      info: function () { return { clock: clock, x: scrolled(), visible: visible, stats: view && view.stats() }; }
    };
  }
})();
