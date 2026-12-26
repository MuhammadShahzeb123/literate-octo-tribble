/* Player for "How it works". Loads the 3D scene only when the section is near. */
(function () {
  'use strict';
  const root = document.getElementById('chamber');
  if (!root) return;
  const get = function (id) { return document.getElementById(id); };
  const stage = get('chStage');
  const playBtn = get('chPlay');
  const playText = get('chPlayText');
  const xrayBtn = get('chXray');
  const tamperBtn = get('chTamper');
  const soundBtn = get('chSound');
  const status = get('chStatus');
  const steps = Array.from(root.querySelectorAll('.ch-step'));
  const bars = steps.map(function (s) { return s.querySelector('.ch-bar'); });
  const picks = Array.from(root.querySelectorAll('[data-pick]'));
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');

  let film = null;      // chamber.js exports
  let view = null;      // the running scene
  let loading = false;
  let clock = 0;
  let last = 0;
  let raf = 0;
  let playing = false;
  let visible = false;
  let tamper = false;
  let xrayLatched = false;
  let sound = false;
  let step = -1;
  let cueList = [];
  let slow = 0;
  let timed = 0;

  function end() { return tamper ? film.TAMPER_END : film.END; }

  function mark() {
    let s = 4;
    while (clock < film.ACTS[s]) s -= 1;
    if (tamper) s = Math.min(s, 2);
    if (s !== step) {
      step = s;
      steps.forEach(function (el, i) { el.setAttribute('data-active', String(i === s)); bars[i].style.transform = 'scaleX(0)'; });
      picks.forEach(function (el) { el.setAttribute('aria-pressed', String(Number(el.getAttribute('data-pick')) === s)); });
    }
    const to = s < 4 && !(tamper && s === 2) ? film.ACTS[s + 1] : end();
    bars[s].style.transform = 'scaleX(' + Math.min(1, (clock - film.ACTS[s]) / (to - film.ACTS[s])).toFixed(4) + ')';
  }

  function buttonText() {
    const ended = clock >= end();
    playText.textContent = playing ? 'Pause' : ended ? 'Replay' : 'Play';
  }

  function setPlaying(on) {
    playing = on;
    root.setAttribute('data-playing', String(on));
    buttonText();
    wake();
  }

  function frame(now) {
    raf = 0;
    if (!view || !visible) return;
    const raw = Math.max(0, now - last);
    last = now;
    const dt = Math.min(0.1, raw / 1000);
    if (playing) {
      const before = clock;
      clock = Math.min(end(), clock + dt);
      if (sound) cueList.forEach(function (c) { if (c[0] > before && c[0] <= clock) view.sound.play(c[1]); });
      // Drop resolution, never frames: judge each half second of play.
      timed += 1; if (raw > 21) slow += 1;
      if (timed >= 30) { if (slow > 14) view.lowerQuality(); timed = 0; slow = 0; }
      if (tamper && before < 28.4 && clock >= 28.4) status.textContent = 'The safety codes differ. Someone is in the middle, so the room is closed and no message is sent.';
    }
    view.draw(clock, tamper, dt);
    mark();
    if (playing && clock >= end()) setPlaying(false);
    if (playing || view.settling()) wake();
  }

  function wake() {
    if (raf || !view || !visible) return;
    if (!playing) last = performance.now();
    raf = requestAnimationFrame(frame);
  }

  function setTamper(on) {
    tamper = on;
    tamperBtn.setAttribute('aria-pressed', String(on));
    cueList = view.cues(on);
    status.textContent = '';
    buttonText();
  }

  function applyXray(on) { view.setXray(on); wake(); }

  function start(module, scene) {
    film = module;
    view = scene;
    cueList = view.cues(false);
    root.setAttribute('data-state', 'ready');

    playBtn.addEventListener('click', function () {
      if (!playing && clock >= end()) clock = 0;
      last = performance.now();
      setPlaying(!playing);
    });
    picks.forEach(function (btn) {
      btn.addEventListener('click', function () {
        const i = Number(btn.getAttribute('data-pick'));
        if (tamper && i > 2) setTamper(false); // a tampered room never gets this far
        const wasEnded = clock >= end();
        clock = playing || (wasEnded && !reduced.matches) ? film.ACTS[i] : (tamper && i === 2 ? 29.4 : film.STILLS[i]);
        last = performance.now();
        if (wasEnded && !reduced.matches) setPlaying(true);
        buttonText();
        wake();
      });
    });
    xrayBtn.addEventListener('click', function () {
      xrayLatched = !xrayLatched;
      xrayBtn.setAttribute('aria-pressed', String(xrayLatched));
      applyXray(xrayLatched);
    });
    tamperBtn.addEventListener('click', function () {
      setTamper(!tamper);
      if (reduced.matches && !playing) clock = tamper ? 29.4 : film.STILLS[2];
      else { clock = tamper ? 17 : film.ACTS[2]; last = performance.now(); setPlaying(true); }
      wake();
    });
    soundBtn.addEventListener('click', function () {
      sound = !sound;
      soundBtn.setAttribute('aria-pressed', String(sound));
      if (sound) view.sound.enable(); else view.sound.suspend();
    });

    let held = false;
    function release() { if (held) { held = false; applyXray(xrayLatched); } }
    stage.addEventListener('keydown', function (e) {
      if (e.key !== ' ' || e.target !== stage) return;
      e.preventDefault();
      if (!held) { held = true; applyXray(!xrayLatched); }
    });
    stage.addEventListener('keyup', function (e) { if (e.key === ' ') { e.preventDefault(); release(); } });
    stage.addEventListener('blur', release);

    stage.addEventListener('pointermove', function (e) {
      if (e.pointerType !== 'mouse' || reduced.matches) return;
      const r = stage.getBoundingClientRect();
      view.orbit.tx = -((e.clientX - r.left) / r.width * 2 - 1);
      view.orbit.ty = (e.clientY - r.top) / r.height * 2 - 1;
      wake();
    });
    stage.addEventListener('pointerleave', function () { view.orbit.tx = 0; view.orbit.ty = 0; wake(); });

    new ResizeObserver(function () { view.resize(); wake(); }).observe(stage);
    stage.querySelector('canvas').addEventListener('webglcontextlost', function () {
      view.sound.suspend(); view = null; playing = false; root.setAttribute('data-state', 'failed');
    });
    document.addEventListener('visibilitychange', function () {
      if (!view) return;
      last = performance.now();
      if (sound) { if (document.hidden) view.sound.suspend(); else view.sound.resume(); }
    });

    if (reduced.matches) clock = film.STILLS[0];
    setPlaying(!reduced.matches);
    root.dispatchEvent(new CustomEvent('chamber:ready'));
  }

  function load() {
    if (loading) return;
    loading = true;
    root.setAttribute('data-state', 'loading');
    import('./chamber.js').then(function (m) {
      return m.createChamber(stage, stage.querySelector('.ch-hud')).then(function (scene) { start(m, scene); });
    }).catch(function () { root.setAttribute('data-state', 'failed'); });
  }

  new IntersectionObserver(function (entries) { if (entries[entries.length - 1].isIntersecting) load(); }, { rootMargin: '700px 0px' }).observe(stage);
  new IntersectionObserver(function (entries) {
    visible = entries[entries.length - 1].intersectionRatio >= 0.3;
    last = performance.now();
    if (view && sound) { if (visible) view.sound.resume(); else view.sound.suspend(); }
    wake();
  }, { threshold: [0, 0.3] }).observe(stage);

  // Local test hook: lets a script seek to an exact frame. Only on localhost.
  if (/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) {
    window.__chamber = {
      seek: function (t, bad) { setTamper(!!bad); playing = false; clock = t; view.draw(t, tamper, 1); mark(); buttonText(); root.setAttribute('data-playing', 'false'); return view.stats(); },
      info: function () { return { clock: clock, playing: playing, tamper: tamper, visible: visible, stats: view && view.stats() }; }
    };
  }
})();
