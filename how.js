/* "How it works": ties the Canvas 2D protocol bench to scroll position. The page scrolls normally. */
(function () {
  'use strict';

  const root = document.getElementById('how-it-works');
  const stage = document.getElementById('howStage');
  const benchMod = window.EphemeralBench;
  if (!root || !stage) return;
  if (!benchMod || typeof benchMod.createBench !== 'function') {
    root.setAttribute('data-state', 'unsupported');
    return;
  }

  const get = function (id) { return document.getElementById(id); };
  const xrayBtn = get('chXray');
  const tamperBtn = get('chTamper');
  const flipBtn = get('chFlipBit');
  const soundBtn = get('chSound');
  const status = get('chStatus');
  const head = root.querySelector('.section-head');
  const steps = Array.from(root.querySelectorAll('.how-step'));
  const copies = steps.map(function (s) { return s.querySelector('.how-copy'); });
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const narrow = window.matchMedia('(max-width: 960px)');
  const small = Math.min(window.innerWidth, window.innerHeight) < 700;

  let view = null;
  let visible = false;
  let tamper = false;
  let xray = false;
  let sound = false;
  let clock = -1;       // story time in [0, 60]
  let idle = 0;         // wall time for live oscilloscope / voice / CSPRNG motion
  let last = 0;         // last rAF timestamp
  let lastDraw = 0;     // last actual Canvas 2D render timestamp
  let lastInteract = 0; // last user scroll / button / keyboard interaction
  let raf = 0;
  let cueList = [];
  let pinned = null;    // set by localhost test hook
  let tamperAnnounced = false;
  let flipBtnVisible = false;

  // Cached scroll/layout metrics so stationary idle frames perform ZERO DOM layout reads
  let cachedRest = 0;
  let cachedScrollY = -1;
  let cachedX = 0;
  let cachedLive = 'false';
  let forceLayoutRead = true;
  let lastActiveStep = -1;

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
    cachedLive = String(
      (narrow.matches ? (head ? head.getBoundingClientRect().bottom < 64 : true) : root.getBoundingClientRect().top <= 0) &&
      cachedX < 4.88
    );
    return true;
  }

  function target(x) {
    const track = benchMod.TRACK;
    let t;
    if (reduced.matches) {
      t = benchMod.STILLS[Math.max(0, Math.min(4, Math.floor(x)))];
    } else if (x <= track[0][0]) {
      t = track[0][1];
    } else {
      let i = 1;
      while (i < track.length - 1 && x > track[i][0]) i += 1;
      const p = track[i - 1];
      const q = track[i];
      t = p[1] + (q[1] - p[1]) * Math.min(1, (x - p[0]) / (q[0] - p[0]));
    }
    if (tamper && reduced.matches && x >= 2) t = 31.2;
    return tamper ? Math.min(t, benchMod.TAMPER_END - 0.1) : t;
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

  function syncFlipButton(t) {
    if (!flipBtn) return;
    const show = !tamper && t >= 34.0 && t <= 48.0;
    if (show !== flipBtnVisible) {
      flipBtnVisible = show;
      flipBtn.hidden = !show;
    }
  }

  // On small screens each step's copy waits below the bench, then fades as the next step pushes it up.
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

  function scrollToStep(index, frac) {
    const step = steps[index];
    if (!step) return;
    const box = step.getBoundingClientRect();
    const k = frac != null ? frac : 0.5;
    window.scrollTo({
      top: window.scrollY + box.top + box.height * k - window.innerHeight / 2,
      behavior: reduced.matches ? 'instant' : 'smooth'
    });
  }

  function stopRaf() {
    if (raf) {
      cancelAnimationFrame(raf);
      raf = 0;
    }
  }

  function wake() {
    if (!raf && view && visible && !document.hidden) raf = requestAnimationFrame(frame);
  }

  function forceDrawNow() {
    if (!view) return;
    readScrollState();
    const t = pinned === null
      ? (clock < 0 ? target(cachedX + (narrow.matches ? 0.24 : 0)) : clock)
      : pinned;
    syncFlipButton(t);
    view.draw(t, tamper, 0, idle);
    lastDraw = performance.now();
  }

  function frame(now) {
    raf = 0;
    if (!view || !visible || document.hidden) return;

    const layoutChanged = readScrollState();
    const x = cachedX;
    if (pinned === null && root.getAttribute('data-live') !== cachedLive) {
      root.setAttribute('data-live', cachedLive);
    }
    updateActiveStep(x);
    if (layoutChanged) fadeCopies();

    const to = pinned === null ? target(x + (narrow.matches ? 0.24 : 0)) : pinned;
    const settling = view.settling();
    const moving = clock < 0 || Math.abs(to - clock) >= 0.002 || settling || (now - lastInteract < 1200);

    // Dual-rate idle pacing: 60 FPS active, 20 FPS desktop / 12 FPS mobile when stationary
    const minInterval = small ? (1000 / 12) : (1000 / 20);
    if (!moving && !reduced.matches && lastDraw > 0 && (now - lastDraw) < minInterval) {
      wake();
      return;
    }

    const raw = last > 0 ? Math.max(0, now - last) : 16.7;
    last = now;
    lastDraw = now;
    const dt = Math.min(0.1, raw / 1000);
    const before = clock;

    if (clock < 0 || reduced.matches || Math.abs(to - clock) > 20) clock = to;
    else clock += (to - clock) * (1 - Math.exp(-dt / 0.085));
    if (Math.abs(to - clock) < 0.002) clock = to;
    if (!reduced.matches) idle += dt;

    syncFlipButton(clock);

    if (clock > before && clock - before < 1.5 && sound) {
      cueList.forEach(function (c) {
        if (c[0] > before && c[0] <= clock) view.sound.play(c[1]);
      });
    }

    if (tamper && clock >= 27.6 && !tamperAnnounced) {
      tamperAnnounced = true;
      announce('Safety codes diverged. A middleman is exposed, so the channel is severed and zero messages are sent.');
    } else if (!tamper || clock < 27.2) {
      tamperAnnounced = false;
    }

    const done = !tamper && !settling && clock >= 59 && clock === before;
    if (!done || settling) view.draw(clock, tamper, dt, idle);
    if ((!reduced.matches && !done) || settling) wake();
  }

  function toggleXray() {
    if (!view) return;
    xray = !xray;
    if (xrayBtn) xrayBtn.setAttribute('aria-pressed', String(xray));
    view.setXray(xray);
    lastInteract = performance.now();
    announce(xray ? 'X-ray dissector on. Showing live protocol primitives and wire telemetry.' : 'X-ray dissector off.');
    forceDrawNow();
    wake();
  }

  function toggleTamper() {
    if (!view) return;
    tamper = !tamper;
    tamperAnnounced = false;
    if (tamperBtn) tamperBtn.setAttribute('aria-pressed', String(tamper));
    root.setAttribute('data-tamper', String(tamper));
    cueList = view.cues(tamper);
    lastInteract = performance.now();
    announce(tamper ? 'Man-in-the-middle attack injected. Watch all 60 safety digits diverge.' : 'Man-in-the-middle simulation off.');
    if (tamper && steps[2]) scrollToStep(2, 0.62);
    forceLayoutRead = true;
    forceDrawNow();
    wake();
  }

  function triggerFlipBit() {
    if (!view || tamper) return null;
    lastInteract = performance.now();
    const res = view.flipBit();
    forceDrawNow();
    wake();
    return res;
  }

  function toggleSound() {
    if (!view) return;
    sound = !sound;
    if (soundBtn) soundBtn.setAttribute('aria-pressed', String(sound));
    if (sound) view.sound.enable();
    else view.sound.suspend();
    announce(sound ? 'Sound cues on.' : 'Sound cues off.');
  }

  // Instant synchronous Canvas 2D mount (zero external network fetches, zero loading screen)
  view = benchMod.createBench(stage, currentTheme(), {
    onUpdate: function () {
      forceDrawNow();
      wake();
    },
    onBitFlipResult: function (info) {
      announce(
        '1 bit flipped in byte ' + info.byteIdx + ' (0x' + info.beforeHex + ' to 0x' + info.afterHex + '). ' +
        '128-bit AES-256-GCM auth tag mismatch (' + info.errorName + '), packet dropped.'
      );
    }
  });

  if (!view) {
    root.setAttribute('data-state', 'unsupported');
    return;
  }

  cueList = view.cues(false);
  root.setAttribute('data-state', 'ready');
  refreshRest();
  view.resize();
  lastInteract = performance.now();
  last = lastInteract;

  readScrollState();
  if (root.getAttribute('data-live') !== cachedLive) root.setAttribute('data-live', cachedLive);
  updateActiveStep(cachedX);
  fadeCopies();
  clock = target(cachedX + (narrow.matches ? 0.24 : 0));
  syncFlipButton(clock);
  view.draw(clock, tamper, 0, idle);
  lastDraw = performance.now();

  if (xrayBtn) xrayBtn.addEventListener('click', toggleXray);
  if (tamperBtn) tamperBtn.addEventListener('click', toggleTamper);
  if (flipBtn) flipBtn.addEventListener('click', triggerFlipBit);
  if (soundBtn) soundBtn.addEventListener('click', toggleSound);

  // Clicking a step smoothly scrolls directly to it
  steps.forEach(function (step, idx) {
    const copy = step.querySelector('.how-copy');
    if (!copy) return;
    copy.addEventListener('click', function () {
      pinned = null;
      lastInteract = performance.now();
      scrollToStep(idx, idx === 2 && tamper ? 0.62 : 0.48);
    });
  });

  // Keyboard shortcuts when focus is inside #how-it-works
  root.addEventListener('keydown', function (e) {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const tag = e.target && e.target.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    const key = e.key;
    if (key >= '1' && key <= '5') {
      e.preventDefault();
      pinned = null;
      lastInteract = performance.now();
      scrollToStep(Number(key) - 1, 0.48);
    } else if (key === 'x' || key === 'X') {
      e.preventDefault();
      toggleXray();
    } else if (key === 'm' || key === 'M') {
      e.preventDefault();
      toggleTamper();
    } else if (key === 's' || key === 'S') {
      e.preventDefault();
      toggleSound();
    } else if ((key === 'f' || key === 'F') && flipBtn && !flipBtn.hidden) {
      e.preventDefault();
      triggerFlipBit();
    }
  });

  window.addEventListener('scroll', function () {
    pinned = null;
    forceLayoutRead = true;
    lastInteract = performance.now();
    if (!raf && view && visible && !document.hidden) {
      last = lastInteract;
      wake();
    }
  }, { passive: true });

  new ResizeObserver(function () {
    refreshRest();
    fadeCopies();
    if (view) {
      view.resize();
      lastInteract = performance.now();
      forceDrawNow();
      wake();
    }
  }).observe(stage);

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

  // Local test hook: jump to an exact moment, switch theme, inspect X-ray, or flip 1 bit. Only on localhost.
  if (/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) {
    window.__chamber = {
      seek: function (t, bad) {
        if (!view) return null;
        tamper = !!bad;
        pinned = t;
        clock = t;
        if (idle < 3) idle = 3;
        if (tamperBtn) tamperBtn.setAttribute('aria-pressed', String(tamper));
        root.setAttribute('data-tamper', String(tamper));
        root.setAttribute('data-live', 'true');
        syncFlipButton(t);
        lastInteract = performance.now();
        view.draw(t, tamper, 0.016, idle);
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
      flipBit: function () {
        if (!view) return null;
        if (tamper) {
          tamper = false;
          root.setAttribute('data-tamper', 'false');
          if (tamperBtn) tamperBtn.setAttribute('aria-pressed', 'false');
        }
        if (clock < 34 || clock > 48) {
          pinned = 39.2;
          clock = 39.2;
        }
        root.setAttribute('data-live', 'true');
        syncFlipButton(clock);
        const res = view.flipBit();
        lastInteract = performance.now();
        view.draw(clock, false, 0.016, idle);
        wake();
        return { flip: res, stats: view.stats() };
      },
      info: function () {
        return {
          clock: clock,
          x: scrolled(),
          visible: visible,
          theme: currentTheme(),
          tamper: tamper,
          xray: xray,
          stats: view && view.stats()
        };
      }
    };
  }
})();
