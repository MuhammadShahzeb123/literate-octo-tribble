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
  const loadBtn = get('chLoadBtn');
  const skipBtn = get('chSkipBtn');
  const status = get('chStatus');
  const head = root.querySelector('.section-head');
  const steps = Array.from(root.querySelectorAll('.how-step'));
  const copies = steps.map(function (s) { return s.querySelector('.how-copy'); });
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const narrow = window.matchMedia('(max-width: 960px)');
  const small = Math.min(window.innerWidth, window.innerHeight) < 700;

  let film = null;
  let view = null;
  let loading = false;
  let aborted = false;
  let visible = false;
  let tamper = false;
  let xray = false;
  let sound = false;
  let clock = -1;       // where the story is
  let idle = 0;         // wall time, for idle motion only
  let last = 0;         // last rAF timestamp
  let lastDraw = 0;     // last actual WebGL render timestamp
  let lastInteract = 0; // last user scroll/pointer/button interaction
  let raf = 0;
  let cueList = [];
  let slow = 0;
  let timed = 0;
  let pinned = null;    // set by the test hook
  let tamperAnnounced = false;

  // Cached scroll/layout metrics so stationary idle frames do ZERO DOM layout reads
  let cachedRest = 0;
  let cachedScrollY = -1;
  let cachedX = 0;
  let cachedLive = 'false';
  let forceLayoutRead = true;
  let lastActiveStep = -1;
  let loadTimer = 0;

  function currentTheme() {
    const attr = document.documentElement.getAttribute('data-site-theme');
    return (attr === 'dark' || attr === 'slate') ? 'dark' : 'light';
  }

  function announce(msg) {
    if (!status) return;
    status.textContent = '';
    status.textContent = msg;
  }

  function refreshRest() {
    cachedRest = narrow.matches && copies[0] ? (parseFloat(getComputedStyle(copies[0]).top) || 0) : 0;
    forceLayoutRead = true;
  }

  // How many steps have passed the middle of the window.
  function scrolled() {
    if (!steps[0]) return 0;
    const a = steps[0].getBoundingClientRect();
    return a.height > 0 ? (window.innerHeight / 2 - a.top) / a.height : 0;
  }

  function readScrollState() {
    const sy = window.scrollY;
    if (!forceLayoutRead && sy === cachedScrollY) return false;
    cachedScrollY = sy;
    forceLayoutRead = false;
    cachedX = scrolled();
    cachedLive = String((narrow.matches ? (head ? head.getBoundingClientRect().bottom < 64 : true) : root.getBoundingClientRect().top <= 0) && cachedX < 4.80);
    return true;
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

  function updateActiveStep(x) {
    if (!steps.length) return;
    const idx = Math.max(0, Math.min(steps.length - 1, Math.floor(x + (narrow.matches ? 0.24 : 0))));
    if (idx === lastActiveStep) return;
    lastActiveStep = idx;
    root.setAttribute('data-step', String(idx));
    for (let i = 0; i < steps.length; i += 1) {
      if (i === idx) steps[i].setAttribute('aria-current', 'step');
      else steps[i].removeAttribute('aria-current');
    }
  }

  // On small screens the text waits under the picture, then fades as the next step pushes it up.
  function fadeCopies() {
    if (!narrow.matches) {
      for (let i = 0; i < copies.length; i += 1) {
        if (copies[i] && copies[i].style.opacity) copies[i].style.opacity = '';
      }
      return;
    }
    const tops = copies.map(function (c) { return c ? c.getBoundingClientRect().top : 0; });
    for (let i = 0; i < copies.length; i += 1) {
      if (!copies[i]) continue;
      const op = Math.max(0, Math.min(1, 1 - (cachedRest - tops[i] - 4) / 90)).toFixed(3);
      if (copies[i].style.opacity !== op) copies[i].style.opacity = op;
    }
  }

  function stopRaf() {
    if (raf) {
      cancelAnimationFrame(raf);
      raf = 0;
    }
  }

  function wake() {
    if (!raf && view && visible && !document.hidden && !aborted) raf = requestAnimationFrame(frame);
  }

  function forceDrawNow() {
    if (!view || aborted) return;
    readScrollState();
    const t = pinned === null ? (clock < 0 ? target(cachedX + (narrow.matches ? 0.24 : 0)) : clock) : pinned;
    view.draw(t, tamper, 0, idle);
    lastDraw = performance.now();
  }

  function frame(now) {
    raf = 0;
    if (!view || !visible || document.hidden || aborted) return;

    const layoutChanged = readScrollState();
    const x = cachedX;
    if (root.getAttribute('data-live') !== cachedLive) root.setAttribute('data-live', cachedLive);
    updateActiveStep(x);
    if (layoutChanged) fadeCopies();

    const to = pinned === null ? target(x + (narrow.matches ? 0.24 : 0)) : pinned;
    const settling = view.settling();
    const moving = clock < 0 || Math.abs(to - clock) >= 0.002 || settling || (now - lastInteract < 1200);

    // Dual-rate idle pacing: 60 FPS during interaction/scroll, 24 FPS desktop / 12 FPS mobile when stationary
    const minInterval = small ? (1000 / 12) : (1000 / 24);
    if (!moving && !reduced.matches && lastDraw > 0 && (now - lastDraw) < minInterval) {
      wake();
      return;
    }

    const raw = last > 0 ? Math.max(0, now - last) : 16.7;
    last = now;
    const drawDelta = lastDraw > 0 ? Math.max(0, now - lastDraw) : 16.7;
    lastDraw = now;
    const dt = Math.min(0.1, raw / 1000);
    const before = clock;

    // Follow the scroll closely, with just enough easing to hide wheel notches. Long jumps cut.
    if (clock < 0 || reduced.matches || Math.abs(to - clock) > 20) clock = to;
    else clock += (to - clock) * (1 - Math.exp(-dt / 0.085));
    if (Math.abs(to - clock) < 0.002) clock = to;
    if (!reduced.matches) idle += dt;

    if (clock > before && clock - before < 1.5) {
      if (sound) cueList.forEach(function (c) { if (c[0] > before && c[0] <= clock) view.sound.play(c[1]); });
    }
    if (tamper && clock >= 28.4 && !tamperAnnounced) {
      tamperAnnounced = true;
      announce('The safety codes differ. Someone is in the middle, so the room is closed and no message is sent.');
    } else if (!tamper || clock < 28.0) {
      tamperAnnounced = false;
    }

    // Measure slow frames only during active rendering; ignore 30 Hz monitors (~33.3 ms) and wake spikes
    if (moving && drawDelta < 150) {
      timed += 1;
      if (drawDelta > 26 && Math.abs(drawDelta - 33.3) > 3) slow += 1;
      if (timed >= 24) {
        if (slow > 7) view.lowerQuality();
        timed = 0; slow = 0;
      }
    }

    // Nothing moves once the picture has cleared to the final card, so stop drawing it.
    const done = !tamper && clock > 59 && clock === before;
    if (!done) view.draw(clock, tamper, dt, idle);
    if (!reduced.matches && !done) wake();
  }

  let controlsBound = false;
  function start(module, scene) {
    film = module;
    view = scene;
    cueList = view.cues(false);
    root.setAttribute('data-state', 'ready');
    refreshRest();
    view.resize();
    lastInteract = performance.now();
    last = lastInteract;

    // Force an immediate first paint (especially important if reduced-motion or already scrolled into view)
    readScrollState();
    updateActiveStep(cachedX);
    fadeCopies();
    clock = pinned === null ? target(cachedX + (narrow.matches ? 0.24 : 0)) : pinned;
    view.draw(clock, tamper, 0, idle);
    lastDraw = performance.now();

    if (!controlsBound) {
      controlsBound = true;
      if (xrayBtn) {
        xrayBtn.addEventListener('click', function () {
          if (!view) return;
          xray = !xray;
          xrayBtn.setAttribute('aria-pressed', String(xray));
          view.setXray(xray);
          lastInteract = performance.now();
          announce(xray ? 'X-ray view on. Showing live protocol telemetry.' : 'X-ray view off.');
          forceDrawNow();
          wake();
        });
      }
      if (tamperBtn) {
        tamperBtn.addEventListener('click', function () {
          if (!view) return;
          tamper = !tamper;
          tamperAnnounced = false;
          tamperBtn.setAttribute('aria-pressed', String(tamper));
          root.setAttribute('data-tamper', String(tamper));
          cueList = view.cues(tamper);
          lastInteract = performance.now();
          announce(tamper ? 'Man-in-the-middle attack injected. Watch the safety codes mismatch.' : 'Man-in-the-middle simulation off.');
          // Go to the step where it matters: the safety code check.
          if (tamper && steps[2]) {
            const box = steps[2].getBoundingClientRect();
            window.scrollTo({ top: window.scrollY + box.top + box.height * 0.62 - window.innerHeight / 2, behavior: reduced.matches ? 'instant' : 'smooth' });
          }
          forceLayoutRead = true;
          forceDrawNow();
          wake();
        });
      }
      if (soundBtn) {
        soundBtn.addEventListener('click', function () {
          if (!view) return;
          sound = !sound;
          soundBtn.setAttribute('aria-pressed', String(sound));
          if (sound) view.sound.enable(); else view.sound.suspend();
          announce(sound ? 'Sound effects on.' : 'Sound effects off.');
        });
      }
      root.addEventListener('pointermove', function (e) {
        if (!view || e.pointerType !== 'mouse' || reduced.matches) return;
        view.orbit.tx = -(e.clientX / window.innerWidth * 2 - 1);
        view.orbit.ty = e.clientY / window.innerHeight * 2 - 1;
        lastInteract = performance.now();
        wake();
      });
      root.addEventListener('pointerleave', function () {
        if (!view) return;
        view.orbit.tx = 0; view.orbit.ty = 0;
        lastInteract = performance.now();
        wake();
      });
      window.addEventListener('scroll', function () {
        pinned = null;
        forceLayoutRead = true;
        lastInteract = performance.now();
        if (!raf && view && visible && !document.hidden) { last = lastInteract; wake(); }
      }, { passive: true });
      new ResizeObserver(function () {
        refreshRest();
        fadeCopies();
        if (view && !aborted) {
          view.resize();
          lastInteract = performance.now();
          forceDrawNow();
          wake();
        }
      }).observe(stage);
      const canvas = stage.querySelector('canvas');
      if (canvas) {
        canvas.addEventListener('webglcontextlost', function () {
          stopRaf();
          if (view) view.sound.suspend();
          view = null; loading = false;
          root.setAttribute('data-state', 'failed');
          copies.forEach(function (c) { if (c) c.style.opacity = ''; });
        });
      }
      document.addEventListener('visibilitychange', function () {
        if (document.hidden) {
          stopRaf();
          if (view && sound) view.sound.suspend();
        } else {
          last = performance.now();
          lastDraw = 0;
          if (view && sound && visible) view.sound.resume();
          wake();
        }
      });
      new IntersectionObserver(function (entries) {
        visible = entries[entries.length - 1].isIntersecting;
        if (!visible) {
          stopRaf();
          if (view && sound) view.sound.suspend();
        } else {
          last = performance.now();
          lastDraw = 0;
          if (view && sound && !document.hidden) view.sound.resume();
          wake();
        }
      }).observe(root);

      // Live dual-theme sync with site light/dark toggle
      new MutationObserver(function () {
        if (!view) return;
        view.setTheme(currentTheme());
        lastInteract = performance.now();
        forceDrawNow();
      }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-site-theme'] });
    }
    wake();
  }

  function load(force) {
    if (view) {
      if (force) {
        aborted = false;
        root.setAttribute('data-state', 'ready');
        refreshRest();
        fadeCopies();
        view.resize();
        lastInteract = performance.now();
        forceDrawNow();
        wake();
      }
      return;
    }
    if (loading || (aborted && !force)) return;
    loading = true;
    aborted = false;
    let timedOut = false;
    root.setAttribute('data-state', 'loading');
    clearTimeout(loadTimer);
    loadTimer = setTimeout(function () {
      if (!view && loading) {
        timedOut = true;
        loading = false;
        if (!aborted) root.setAttribute('data-state', 'failed');
      }
    }, 15000);

    // Parallel module fetch kills the 2-RTT waterfall on slow connections
    Promise.all([import('./vendor/three.min.js'), import('./chamber.js')]).then(function (mods) {
      const m = mods[1];
      if (timedOut || aborted) return null;
      return m.createChamber(stage, stage.querySelector('.ch-hud'), currentTheme()).then(function (scene) {
        clearTimeout(loadTimer);
        if (timedOut || aborted) {
          loading = false;
          return;
        }
        start(m, scene);
      });
    }).catch(function () {
      clearTimeout(loadTimer);
      loading = false;
      if (!aborted) root.setAttribute('data-state', 'failed');
    });
  }

  // Optional slow-network / user-preference controls
  if (loadBtn) {
    loadBtn.addEventListener('click', function () {
      aborted = false;
      load(true);
    });
  }
  if (skipBtn) {
    skipBtn.addEventListener('click', function () {
      aborted = true;
      loading = false;
      clearTimeout(loadTimer);
      stopRaf();
      if (view) view.sound.suspend();
      root.setAttribute('data-state', 'lite');
      copies.forEach(function (c) { if (c) c.style.opacity = ''; });
    });
  }

  // Synchronous 0 ms WebGL2 feature check (avoids spinning up a cold GPU context at page load)
  if (!('WebGL2RenderingContext' in window)) {
    root.setAttribute('data-state', 'unsupported');
    return;
  }

  // Data-Saver / 2G Gate: never auto-download WebGL on metered or slow-2g/2g connections
  const conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
  const saveData = Boolean(conn && (conn.saveData === true || conn.effectiveType === 'slow-2g' || conn.effectiveType === '2g'));
  if (saveData) {
    root.setAttribute('data-state', 'lite');
  } else {
    root.setAttribute('data-state', 'loading');
    const armObserver = function () {
      if (aborted || loading || view) return;
      const io = new IntersectionObserver(function (entries) {
        if (entries[entries.length - 1].isIntersecting) {
          io.disconnect();
          load(false);
        }
      }, { rootMargin: '900px 0px' });
      io.observe(root);
    };
    if (document.readyState === 'complete') armObserver();
    else window.addEventListener('load', armObserver, { once: true });
  }

  // Local test hook: jump to an exact moment or switch theme. Only on localhost.
  if (/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) {
    window.__chamber = {
      seek: function (t, bad) {
        if (!view) return null;
        tamper = !!bad; pinned = t; clock = t;
        if (idle < 3) idle = 3;
        lastInteract = performance.now();
        view.draw(t, tamper, 1, idle);
        wake();
        return view.stats();
      },
      setTheme: function (mode) {
        if (!view) return null;
        view.setTheme(mode);
        lastInteract = performance.now();
        forceDrawNow();
        return view.stats();
      },
      setXray: function (on) {
        if (!view) return null;
        xray = !!on;
        if (xrayBtn) xrayBtn.setAttribute('aria-pressed', String(xray));
        view.setXray(xray);
        forceDrawNow();
        return view.stats();
      },
      info: function () { return { clock: clock, x: scrolled(), visible: visible, theme: currentTheme(), stats: view && view.stats() }; }
    };
  }
})();
