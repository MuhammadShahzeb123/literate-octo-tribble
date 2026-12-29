/* Ephemeral Chat v3.3 Interactive Controller
 * Strict CSP safe: zero inline style mutations, pure class/attribute state and 2D canvas.
 */
(function () {
  "use strict";

  const reducedMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------- Site Reading Mode (Light Default | Dark) ---------- */
  const SITE_THEME_PREF = "eph_site_theme";
  const siteThemeToggle = document.getElementById("siteThemeToggle");
  const themeRedraws = [];

  function isDarkMode() {
    return document.documentElement.dataset.siteTheme === "dark";
  }

  function applySiteTheme(mode, persist) {
    const dark = mode === "dark";
    if (dark) {
      document.documentElement.dataset.siteTheme = "dark";
    } else {
      delete document.documentElement.dataset.siteTheme;
    }
    if (siteThemeToggle) {
      siteThemeToggle.setAttribute("aria-pressed", dark ? "true" : "false");
      siteThemeToggle.setAttribute("aria-label", dark ? "Switch to light mode" : "Switch to dark mode");
    }
    if (persist) {
      try {
        localStorage.setItem(SITE_THEME_PREF, dark ? "dark" : "light");
      } catch (_) {}
    }
    themeRedraws.forEach(function (fn) {
      try { fn(); } catch (_) {}
    });
  }

  try {
    const savedMode = localStorage.getItem(SITE_THEME_PREF);
    if (savedMode === "dark") {
      applySiteTheme("dark", false);
    } else if (siteThemeToggle) {
      siteThemeToggle.setAttribute("aria-pressed", "false");
      siteThemeToggle.setAttribute("aria-label", "Switch to dark mode");
    }
  } catch (_) {}

  if (siteThemeToggle) {
    siteThemeToggle.addEventListener("click", function () {
      const nextMode = isDarkMode() ? "light" : "dark";
      if (!reducedMotion && typeof document.startViewTransition === "function") {
        const rect = siteThemeToggle.getBoundingClientRect();
        const x = rect.left + rect.width / 2;
        const y = rect.top + rect.height / 2;
        const r = Math.hypot(
          Math.max(x, window.innerWidth - x),
          Math.max(y, window.innerHeight - y)
        );
        try {
          const vt = document.startViewTransition(function () {
            applySiteTheme(nextMode, true);
          });
          vt.ready.then(function () {
            document.documentElement.animate(
              {
                clipPath: [
                  "circle(0px at " + x + "px " + y + "px)",
                  "circle(" + r + "px at " + x + "px " + y + "px)"
                ]
              },
              {
                duration: 420,
                easing: "cubic-bezier(0.22, 1, 0.36, 1)",
                pseudoElement: "::view-transition-new(root)"
              }
            );
          }).catch(function () {});
          return;
        } catch (_) {}
      }
      applySiteTheme(nextMode, true);
    });
  }

  /* ---------- Shared Canvas Helpers ---------- */
  // "mint" is the accent slot (protocol cobalt), "ok" marks a verified state (emerald).
  const PALETTE_LIGHT = {
    mint: "11, 79, 214",
    ok: "10, 114, 72",
    sand: "90, 104, 124",
    burn: "192, 38, 54",
    amber: "146, 84, 8",
    ink: "11, 18, 32",
    dim: "90, 104, 124"
  };

  const PALETTE_DARK = {
    mint: "114, 169, 255",
    ok: "52, 211, 153",
    sand: "165, 178, 196",
    burn: "242, 109, 120",
    amber: "224, 163, 64",
    ink: "238, 242, 247",
    dim: "123, 138, 159"
  };

  function sitePalette() {
    return isDarkMode() ? PALETTE_DARK : PALETTE_LIGHT;
  }

  function simFxPalette() {
    const lightSim =
      activeSimTheme === "limestone-paper" ||
      activeSimTheme === "solarized-sand" ||
      activeSimTheme === "swiss-ivory" ||
      (activeSimTheme === "mineral-dusk" && !isDarkMode());
    return lightSim ? PALETTE_LIGHT : PALETTE_DARK;
  }

  function readCssToken(name, fallback) {
    const val = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
    return val || fallback;
  }

  function rgba(rgb, a) {
    return "rgba(" + rgb + ", " + Math.max(0, Math.min(1, a)).toFixed(3) + ")";
  }

  function clamp01(v) {
    return Math.max(0, Math.min(1, v));
  }

  function smooth(v) {
    const x = clamp01(v);
    return x * x * (3 - 2 * x);
  }

  // Layout size, not getBoundingClientRect: scroll transforms must not leak into the backing store.
  function fitCanvas(cv, ctx) {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = Math.max(1, cv.clientWidth);
    const h = Math.max(1, cv.clientHeight);
    cv.width = Math.round(w * dpr);
    cv.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { w: w, h: h, dpr: dpr };
  }

  /* ---------- Mobile Nav Toggle ---------- */
  const navToggle = document.getElementById("navToggle");
  const primaryNav = document.getElementById("primaryNav");
  if (navToggle && primaryNav) {
    navToggle.addEventListener("click", function () {
      const open = primaryNav.classList.toggle("is-open");
      navToggle.setAttribute("aria-expanded", open ? "true" : "false");
    });
    primaryNav.querySelectorAll("a").forEach(function (link) {
      link.addEventListener("click", function () {
        primaryNav.classList.remove("is-open");
        navToggle.setAttribute("aria-expanded", "false");
      });
    });
  }

  // Repeatable hex glyph for canvas textures. Decoration only, never used as key material.
  function cipherGlyph(seed) {
    return "0123456789ABCDEF"[Math.imul(seed ^ (seed >>> 7), 2654435761) >>> 28];
  }

  /* ---------- Hero cipher field: still, except for the pointer and a pulse each time the demo encrypts ---------- */
  const heroAmbient = document.getElementById("heroAmbient");
  if (heroAmbient && heroAmbient.getContext) {
    const hCtx = heroAmbient.getContext("2d");
    const heroEl = document.getElementById("hero");
    let box = { w: 1, h: 1 };
    let pointer = null;
    let rafHero = 0;
    let pulse = null;
    const PULSE_MS = 1500;

    function resizeHero() {
      box = fitCanvas(heroAmbient, hCtx);
      drawHeroAmbient();
    }

    function drawHeroAmbient() {
      const dark = isDarkMode();
      const pal = sitePalette();
      const restAlpha = dark ? 0.075 : 0.065;
      const tickAlpha = dark ? 0.09 : 0.08;
      const stepX = 26;
      const stepY = 28;
      const radius = 170;
      const cols = Math.ceil(box.w / stepX);
      const rows = Math.ceil(box.h / stepY);
      const age = pulse ? (performance.now() - pulse.at) / PULSE_MS : 1;
      if (age >= 1) pulse = null;
      const front = age * Math.hypot(box.w, box.h) * 0.8;
      hCtx.clearRect(0, 0, box.w, box.h);

      hCtx.lineWidth = 1;
      for (let r = 2; r < rows; r += 4) {
        for (let c = 2; c < cols; c += 4) {
          const tx = Math.round(c * stepX) + 0.5;
          const ty = Math.round(r * stepY) + 0.5;
          const distP = pulse ? Math.hypot(tx - pulse.x, ty - pulse.y) : 0;
          const tHover = pointer ? smooth(1 - Math.hypot(tx - pointer.x, ty - pointer.y) / radius) : 0;
          const tWave = pulse ? smooth(1 - Math.abs(distP - front) / 90) * (1 - age) : 0;
          const tCrest = (pulse && front > 28) ? smooth(1 - Math.abs(distP - (front - 54)) / 56) * (1 - age) : 0;
          const tNear = Math.max(tHover, tWave);
          if (tCrest > tNear * 0.65 && tCrest > 0.04) {
            hCtx.strokeStyle = rgba(pal.ok, tickAlpha + tCrest * 0.26);
          } else if (tNear > 0) {
            hCtx.strokeStyle = rgba(pal.mint, tickAlpha + tNear * 0.26);
          } else {
            hCtx.strokeStyle = rgba(pal.dim, tickAlpha);
          }
          hCtx.beginPath();
          hCtx.moveTo(tx - 2.5, ty);
          hCtx.lineTo(tx + 2.5, ty);
          hCtx.moveTo(tx, ty - 2.5);
          hCtx.lineTo(tx, ty + 2.5);
          hCtx.stroke();
        }
      }

      hCtx.font = "500 12px 'IBM Plex Mono', monospace";
      hCtx.textAlign = "center";
      hCtx.textBaseline = "middle";
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const x = (c + 0.5) * stepX;
          const y = (r + 0.5) * stepY;
          const dist = pulse ? Math.hypot(x - pulse.x, y - pulse.y) : 0;
          const hover = pointer ? smooth(1 - Math.hypot(x - pointer.x, y - pointer.y) / radius) : 0;
          const wave = pulse ? smooth(1 - Math.abs(dist - front) / 90) * (1 - age) : 0;
          const crest = (pulse && front > 28) ? smooth(1 - Math.abs(dist - (front - 54)) / 56) * (1 - age) : 0;
          const near = Math.max(hover, wave);
          const shift = (hover > 0 ? Math.floor((pointer.x + pointer.y) / 14) : 0) + (wave > 0 || crest > 0 ? Math.floor(age * 16) : 0);
          if (crest > near * 0.65 && crest > 0.04) {
            hCtx.fillStyle = rgba(pal.ok, 0.06 + crest * 0.38);
          } else if (near > 0) {
            hCtx.fillStyle = rgba(pal.mint, 0.06 + near * 0.40);
          } else {
            hCtx.fillStyle = rgba(pal.dim, restAlpha);
          }
          hCtx.fillText(cipherGlyph(r * 977 + c * 131 + shift * 17 + 3), x, y);
        }
      }
      if (pulse) queueHero();
    }

    function queueHero() {
      if (rafHero) return;
      rafHero = requestAnimationFrame(function () {
        rafHero = 0;
        drawHeroAmbient();
      });
    }

    resizeHero();
    themeRedraws.push(drawHeroAmbient);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(queueHero);
    window.addEventListener("resize", resizeHero, { passive: true });
    if (!reducedMotion && heroEl) {
      heroEl.addEventListener("wire:sealed", function (e) {
        const from = e.target.getBoundingClientRect();
        const rect = heroAmbient.getBoundingClientRect();
        pulse = { at: performance.now(), x: from.left - rect.left + from.width / 2, y: from.top - rect.top + from.height / 2 };
        queueHero();
      });
      heroEl.addEventListener("pointermove", function (e) {
        if (e.pointerType === "touch") return;
        const rect = heroAmbient.getBoundingClientRect();
        pointer = { x: e.clientX - rect.left, y: e.clientY - rect.top };
        queueHero();
      }, { passive: true });
      heroEl.addEventListener("pointerleave", function () {
        pointer = null;
        queueHero();
      });
    }
  }

  /* ---------- Interactive Hero Simulator + Compact Theme Theater ---------- */
  const simShell = document.getElementById("simShell");
  const simCanvas = document.getElementById("simCanvas");
  const simFeed = document.getElementById("simFeed");
  const simSasPanel = document.getElementById("simSasPanel");
  const simBurnPanel = document.getElementById("simBurnPanel");
  const simActions = document.getElementById("simActions");
  const simDiskStat = document.getElementById("simDiskStat");
  const simMsgStat = document.getElementById("simMsgStat");
  const simStateLabel = document.getElementById("simStateLabel");
  const simSendBtn = document.getElementById("simSendBtn");
  const simVerifyBtn = document.getElementById("simVerifyBtn");
  const simBurnBtn = document.getElementById("simBurnBtn");
  const simResetBtn = document.getElementById("simResetBtn");
  const simThemeBtns = document.querySelectorAll("[data-sim-pick]");

  const theaterStage = document.getElementById("theaterStage");
  const theaterActiveTag = document.getElementById("theaterActiveTag");
  const themeActiveName = document.getElementById("themeActiveName");
  const theaterSwatches = Array.from(document.querySelectorAll("[data-theme-pick]"));
  const theaterPanicBtn = document.getElementById("theaterPanicBtn");
  const theaterRoomView = document.getElementById("theaterRoomView");
  const theaterDecoyView = document.getElementById("theaterDecoyView");

  const sampleMessages = [
    { who: "You", self: true, text: "I'll bring the tickets." },
    { who: "Guest", self: false, text: "Perfect. I'll wait by the door." },
    { who: "You", self: true, text: "See you there at six." },
    { who: "Guest", self: false, text: "Got it. We can end the room now." }
  ];

  let activeSimTheme = "mineral-dusk";
  let msgCounter = 2;
  let sampleIndex = 0;
  let isBurned = false;
  let panicOn = false;
  let lastEscTs = 0;
  let forceRenderSim = null;

  function setPanic(nextState) {
    panicOn = nextState;
    if (!theaterStage || !theaterRoomView || !theaterDecoyView || !theaterPanicBtn) return;
    theaterStage.setAttribute("data-panic", panicOn ? "on" : "off");
    theaterRoomView.hidden = panicOn;
    theaterDecoyView.hidden = !panicOn;
    theaterPanicBtn.setAttribute("aria-pressed", panicOn ? "true" : "false");
    theaterPanicBtn.textContent = panicOn ? "Show the room (Esc twice)" : "Hide the room (Esc twice)";
    if (theaterActiveTag) {
      theaterActiveTag.textContent = panicOn ? "Hidden" : "AES-256-GCM";
    }
  }

  function syncThemeChips(themeId) {
    let matchedName = themeId;
    theaterSwatches.forEach(function (btn) {
      const match = btn.getAttribute("data-theme-pick") === themeId;
      btn.classList.toggle("is-selected", match);
      btn.setAttribute("aria-pressed", match ? "true" : "false");
      if (match) matchedName = btn.getAttribute("data-theme-name") || themeId;
    });
    if (themeActiveName) themeActiveName.textContent = matchedName;
  }

  function setSimTheme(themeId) {
    activeSimTheme = themeId;
    if (simShell) {
      simShell.setAttribute("data-sim-theme", themeId);
    }
    simThemeBtns.forEach(function (btn) {
      const match = btn.getAttribute("data-sim-pick") === themeId;
      btn.classList.toggle("is-active", match);
      btn.setAttribute("aria-pressed", match ? "true" : "false");
    });
    syncThemeChips(themeId);
    if (forceRenderSim) forceRenderSim();
  }

  simThemeBtns.forEach(function (btn) {
    btn.addEventListener("click", function () {
      const picked = btn.getAttribute("data-sim-pick");
      if (picked) setSimTheme(picked);
    });
  });

  theaterSwatches.forEach(function (btn) {
    btn.addEventListener("click", function () {
      const picked = btn.getAttribute("data-theme-pick");
      if (picked) setSimTheme(picked);
    });
  });

  if (theaterPanicBtn) {
    theaterPanicBtn.addEventListener("click", function () {
      setPanic(!panicOn);
    });
  }

  document.addEventListener("keydown", function (e) {
    if (e.key !== "Escape") return;
    const now = Date.now();
    if (now - lastEscTs < 480) {
      setPanic(!panicOn);
      lastEscTs = 0;
    } else {
      lastEscTs = now;
    }
  });

  function appendSimMessage(item, num) {
    if (!simFeed) return;
    const article = document.createElement("article");
    article.className = "sim-msg " + (item.self ? "sim-msg-self" : "sim-msg-peer");

    const meta = document.createElement("div");
    meta.className = "sim-msg-meta";
    const span = document.createElement("span");
    span.textContent = item.who;
    const code = document.createElement("code");
    code.textContent = "GCM #" + String(num).padStart(2, "0");
    meta.appendChild(span);
    meta.appendChild(code);

    const p = document.createElement("p");
    p.textContent = item.text;

    article.appendChild(meta);
    article.appendChild(p);
    simFeed.appendChild(article);
    simFeed.scrollTop = simFeed.scrollHeight;
  }

  /* ---------- Simulator Canvas FX: ripple, sweep, cipher-ash burn ---------- */
  const simBurnFx = document.getElementById("simBurnFx");
  const fxReady = !reducedMotion && !!(simBurnFx && simBurnFx.getContext);
  let fxRaf = 0;

  function playSimFx(duration, draw) {
    if (!fxReady) return;
    const ctx = simBurnFx.getContext("2d");
    const box = fitCanvas(simBurnFx, ctx);
    const start = performance.now();
    cancelAnimationFrame(fxRaf);
    function frame(now) {
      const ms = Math.max(0, now - start);
      ctx.clearRect(0, 0, box.w, box.h);
      if (ms >= duration) return;
      draw(ctx, box.w, box.h, ms);
      fxRaf = requestAnimationFrame(frame);
    }
    fxRaf = requestAnimationFrame(frame);
  }

  function playSendFx() {
    const pal = simFxPalette();
    playSimFx(480, function (ctx, w, h, ms) {
      const front = smooth(ms / 480) * (w + 180);
      const trail = ctx.createLinearGradient(front - 180, 0, front, 0);
      trail.addColorStop(0, rgba(pal.mint, 0));
      trail.addColorStop(1, rgba(pal.mint, 0.9));
      ctx.fillStyle = trail;
      ctx.fillRect(front - 180, h - 3, 180, 3);
      ctx.font = "500 12px \"IBM Plex Mono\", monospace";
      ctx.textAlign = "center";
      for (let i = 0; i < 30; i++) {
        const x = (i + 0.5) / 30 * w;
        const d = (front - x) / 180;
        if (d < 0 || d > 1) continue;
        ctx.fillStyle = rgba(i % 4 ? pal.mint : pal.sand, (1 - d) * 0.9);
        ctx.fillText("0123456789ABCDEF"[(i * 7 + Math.floor(ms / 50)) % 16], x, h - 12 - Math.sin(d * Math.PI) * 26 - (i % 3) * 9);
      }
    });
  }

  function playVerifyFx() {
    const pal = simFxPalette();
    playSimFx(680, function (ctx, w, h, ms) {
      const k = 1 - Math.pow(1 - ms / 680, 3);
      const fade = 1 - Math.pow(ms / 680, 2);
      const r = 20 + k * Math.min(w, h) * 0.46;
      ctx.beginPath();
      ctx.arc(w / 2, h * 0.46, r, 0, Math.PI * 2);
      ctx.strokeStyle = rgba(pal.mint, fade * 0.2);
      ctx.lineWidth = 14;
      ctx.stroke();
      ctx.strokeStyle = rgba(pal.mint, fade * 0.9);
      ctx.lineWidth = 1.5;
      ctx.stroke();
      for (let i = 0; i < 60; i++) {
        if (i / 60 > k * 1.2) break;
        const a = -Math.PI / 2 + i * Math.PI / 30;
        const len = i % 5 ? 7 : 14;
        ctx.beginPath();
        ctx.moveTo(w / 2 + Math.cos(a) * (r - 4), h * 0.46 + Math.sin(a) * (r - 4));
        ctx.lineTo(w / 2 + Math.cos(a) * (r - 4 - len), h * 0.46 + Math.sin(a) * (r - 4 - len));
        ctx.stroke();
      }
    });
  }

  function playBurnFx() {
    const TOTAL = 680;
    const SWEEP = 440;
    const pal = simFxPalette();
    const area = simBurnFx.getBoundingClientRect();
    const feed = simFeed.getBoundingClientRect();
    const ash = [pal.burn, pal.amber, pal.burn, pal.sand, pal.mint];
    // Three quarters of the shards are born inside the message pane, the rest anywhere in the room.
    const shards = Array.from({ length: 176 }, function (_, i) {
      const inFeed = i % 4 !== 0;
      const x = inFeed ? feed.left - area.left + Math.random() * feed.width : Math.random() * area.width;
      const y = inFeed ? feed.top - area.top + Math.random() * feed.height : Math.random() * area.height * 0.9;
      const born = y / area.height * SWEEP;
      return {
        x: x,
        y: y,
        born: born,
        life: Math.min(TOTAL - born, 240 + Math.random() * 260),
        vx: (Math.random() - 0.5) * 300,
        vy: -(50 + Math.random() * 260),
        size: 2 + Math.random() * 4,
        rgb: ash[i % ash.length],
        glyph: i % 5 < 3
      };
    });

    playSimFx(TOTAL, function (ctx, w, h, ms) {
      ctx.textAlign = "center";
      shards.forEach(function (s, i) {
        const age = ms - s.born;
        if (age < 0 || age >= s.life) return;
        const sec = age / 1000;
        const alpha = (1 - age / s.life) * (0.72 + Math.sin(ms * 0.05 + i) * 0.28);
        const x = s.x + s.vx * sec;
        const y = s.y + s.vy * sec;
        if (s.glyph) {
          ctx.font = "500 " + Math.round(9 + s.size * 1.8) + "px \"IBM Plex Mono\", monospace";
          ctx.fillStyle = rgba(s.rgb, alpha);
          ctx.fillText("0F#X"[(i + Math.floor(age / 70)) % 4], x, y);
        } else {
          ctx.fillStyle = rgba(s.rgb, alpha * 0.25);
          ctx.fillRect(x - s.size * 1.5, y - s.size * 1.5, s.size * 3, s.size * 3);
          ctx.fillStyle = rgba(s.rgb, alpha);
          ctx.fillRect(x - s.size / 2, y - s.size / 2, s.size, s.size);
        }
      });

      if (ms < SWEEP) {
        const y = ms / SWEEP * h;
        const heat = ctx.createLinearGradient(0, y - 90, 0, y + 12);
        heat.addColorStop(0, rgba(pal.burn, 0));
        heat.addColorStop(0.88, rgba(pal.burn, 0.52));
        heat.addColorStop(1, rgba(pal.burn, 0));
        ctx.fillStyle = heat;
        ctx.fillRect(0, y - 90, w, 102);
        ctx.fillStyle = rgba(pal.burn, 1);
        ctx.fillRect(0, y - 1.5, w, 3);
        ctx.fillStyle = rgba(pal.amber, 0.95);
        ctx.fillRect(0, y - 0.5, w, 1);
      }
    });
  }

  if (simSendBtn) {
    simSendBtn.addEventListener("click", function () {
      if (isBurned) return;
      msgCounter += 1;
      const item = sampleMessages[sampleIndex % sampleMessages.length];
      sampleIndex += 1;
      appendSimMessage(item, msgCounter);
      if (simMsgStat) simMsgStat.textContent = msgCounter + " messages";
      if (simDiskStat) simDiskStat.textContent = "No saved chat";
      playSendFx();
    });
  }

  if (simVerifyBtn && simSasPanel) {
    simVerifyBtn.addEventListener("click", function () {
      if (isBurned) return;
      const nextHidden = !simSasPanel.hidden;
      simSasPanel.hidden = nextHidden;
      simVerifyBtn.textContent = nextHidden ? "Show safety code" : "Hide safety code";
      if (simStateLabel) {
        simStateLabel.textContent = nextHidden ? "AES-256-GCM" : "Code preview";
      }
      if (!nextHidden) playVerifyFx();
    });
  }

  if (simBurnBtn && simBurnPanel && simFeed && simActions) {
    const showBurned = function () {
      if (simShell) simShell.setAttribute("data-sim-state", "burned");
      if (simSasPanel) simSasPanel.hidden = true;
      simFeed.hidden = true;
      simActions.hidden = true;
      simBurnPanel.hidden = false;
      if (simStateLabel) simStateLabel.textContent = "Demo ended";
      if (simDiskStat) simDiskStat.textContent = "No saved chat";
      if (simMsgStat) simMsgStat.textContent = "0 messages";
    };
    simBurnBtn.addEventListener("click", function () {
      if (isBurned) return;
      isBurned = true;
      if (!fxReady) {
        showBurned();
        return;
      }
      playBurnFx();
      setTimeout(showBurned, 220);
    });
  }

  if (simResetBtn && simBurnPanel && simFeed && simActions) {
    simResetBtn.addEventListener("click", function () {
      isBurned = false;
      msgCounter = 2;
      sampleIndex = 0;
      if (simShell) simShell.setAttribute("data-sim-state", "live");
      simBurnPanel.hidden = true;
      simFeed.hidden = false;
      simActions.hidden = false;
      if (simVerifyBtn) simVerifyBtn.textContent = "Show safety code";
      if (simStateLabel) simStateLabel.textContent = "AES-256-GCM";
      if (simDiskStat) simDiskStat.textContent = "No saved chat";
      if (simMsgStat) simMsgStat.textContent = "2 messages";

      simFeed.textContent = "";
      appendSimMessage({
        who: "Guest",
        self: false,
        text: "My code is ready. Want to compare it on the call?"
      }, 1);
      appendSimMessage({
        who: "You",
        self: true,
        text: "Good idea. I'll read the first group of digits."
      }, 2);
    });
  }

  /* Shared Animated Theme Painter for Hero Simulator & Mini Cards */
  const matrixGlyphs = "0123456789ABCDEFアウエオカキクケコサシスセソタチツテト";

  function makeAnimState(w, h, dense) {
    const colStep = dense ? 16 : 15;
    const cols = new Array(Math.max(10, Math.floor(w / colStep))).fill(0).map(function () {
      return Math.random() * h;
    });
    const embers = new Array(dense ? 30 : 14).fill(0).map(function () {
      return {
        x: Math.random() * w,
        y: Math.random() * h,
        r: dense ? 1.2 + Math.random() * 2.1 : 1.2 + Math.random() * 1.4,
        vy: dense ? 0.5 + Math.random() * 0.9 : 0.4 + Math.random() * 0.7,
        vx: (Math.random() - 0.5) * 0.45,
        a: 0.30 + Math.random() * 0.55
      };
    });
    const drops = new Array(dense ? 44 : 20).fill(0).map(function () {
      return {
        x: Math.random() * (w + 60),
        y: Math.random() * h,
        len: dense ? 14 + Math.random() * 16 : 9 + Math.random() * 10,
        speed: dense ? 7 + Math.random() * 7 : 4.5 + Math.random() * 4,
        teal: Math.random() > 0.46
      };
    });
    return { cols: cols, embers: embers, drops: drops, colStep: colStep };
  }

  function paintAnimatedTheme(ctx, kind, w, h, tick, st, dense) {
    if (kind === "matrix-rain") {
      ctx.fillStyle = "rgba(4, 15, 9, 0.25)";
      ctx.fillRect(0, 0, w, h);
      ctx.font = (dense ? "14px" : "11px") + " IBM Plex Mono, monospace";
      for (let i = 0; i < st.cols.length; i++) {
        const x = i * st.colStep + 4;
        const y = st.cols[i];
        const chHead = matrixGlyphs[(i * 7 + tick) % matrixGlyphs.length];
        if (dense) {
          const chTail = matrixGlyphs[(i * 11 + tick + 3) % matrixGlyphs.length];
          ctx.fillStyle = "rgba(74, 222, 128, 0.48)";
          ctx.fillText(chTail, x, y - 16);
        }
        ctx.fillStyle = i % 4 === 0 ? "rgba(180, 255, 210, 0.94)" : "rgba(82, 238, 144, 0.78)";
        ctx.fillText(chHead, x, y);
        st.cols[i] = y > h + 16 ? -Math.random() * 32 : y + (dense ? 12 : 7);
      }
      return true;
    }

    ctx.clearRect(0, 0, w, h);

    if (kind === "demon-ember") {
      const bg = ctx.createLinearGradient(0, 0, 0, h);
      bg.addColorStop(0, "#1c110e");
      bg.addColorStop(1, "#120a09");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      // Hinokami breath arcs
      ctx.beginPath();
      for (let x = 0; x <= w; x += 14) {
        const y = h * 0.54 + Math.sin(x * 0.025 - tick * 0.07) * (h * 0.14);
        if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = "rgba(240, 179, 76, 0.28)";
      ctx.lineWidth = dense ? 2.2 : 1.5;
      ctx.stroke();

      ctx.beginPath();
      for (let x = 0; x <= w; x += 14) {
        const y = h * 0.68 + Math.sin(x * 0.02 + tick * 0.055 + 1.5) * (h * 0.11);
        if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = "rgba(232, 86, 52, 0.28)";
      ctx.lineWidth = dense ? 1.8 : 1.2;
      ctx.stroke();

      for (let i = 0; i < st.embers.length; i++) {
        const e = st.embers[i];
        ctx.beginPath();
        ctx.arc(e.x, e.y, e.r, 0, Math.PI * 2);
        ctx.fillStyle = i % 2 === 0
          ? "rgba(240, 179, 76, " + e.a.toFixed(2) + ")"
          : "rgba(232, 86, 52, " + e.a.toFixed(2) + ")";
        ctx.fill();
        e.y -= e.vy;
        e.x += e.vx + Math.sin(tick * 0.04 + i) * 0.25;
        if (e.y < -6) {
          e.y = h + 6;
          e.x = Math.random() * w;
        }
      }
      return true;
    }

    if (kind === "water-breathing") {
      ctx.fillStyle = "#07141f";
      ctx.fillRect(0, 0, w, h);
      const waves = [
        { y: h * 0.42, amp: h * 0.09, freq: 0.024, sp: 0.06, fill: "rgba(46, 196, 214, 0.16)", stroke: "rgba(140, 236, 227, 0.48)" },
        { y: h * 0.66, amp: h * 0.10, freq: 0.019, sp: 0.045, fill: "rgba(24, 146, 174, 0.18)", stroke: "rgba(46, 196, 214, 0.52)" }
      ];
      for (let k = 0; k < waves.length; k++) {
        const wv = waves[k];
        ctx.beginPath();
        ctx.moveTo(0, h);
        for (let x = 0; x <= w; x += 12) {
          const y = wv.y + Math.sin(x * wv.freq + tick * wv.sp + k * 2) * wv.amp;
          ctx.lineTo(x, y);
        }
        ctx.lineTo(w, h);
        ctx.closePath();
        ctx.fillStyle = wv.fill;
        ctx.fill();

        ctx.beginPath();
        for (let x = 0; x <= w; x += 12) {
          const y = wv.y + Math.sin(x * wv.freq + tick * wv.sp + k * 2) * wv.amp;
          if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.strokeStyle = wv.stroke;
        ctx.lineWidth = dense ? 1.8 : 1.3;
        ctx.stroke();
      }
      return true;
    }

    if (kind === "tactical-cs") {
      ctx.fillStyle = "#0f1310";
      ctx.fillRect(0, 0, w, h);
      const cx = w * 0.5;
      const cy = h * 0.5;
      const maxR = Math.min(w, h) * 0.44;
      ctx.strokeStyle = "rgba(143, 181, 136, 0.22)";
      ctx.lineWidth = 1;
      for (let r = 1; r <= 3; r++) {
        ctx.beginPath();
        ctx.arc(cx, cy, (maxR / 3) * r, 0, Math.PI * 2);
        ctx.stroke();
      }
      const ang = (tick * 0.055) % (Math.PI * 2);
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, maxR, ang - 0.55, ang);
      ctx.closePath();
      ctx.fillStyle = "rgba(223, 160, 53, 0.18)";
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(ang) * maxR, cy + Math.sin(ang) * maxR);
      ctx.strokeStyle = "rgba(223, 160, 53, 0.72)";
      ctx.lineWidth = 1.6;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(cx + Math.cos(1.1) * maxR * 0.55, cy + Math.sin(1.1) * maxR * 0.55, dense ? 3 : 2.2, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(223, 160, 53, 0.75)";
      ctx.fill();
      return true;
    }

    if (kind === "blade-rain") {
      ctx.fillStyle = "#081116";
      ctx.fillRect(0, 0, w, h);
      const b1 = ctx.createRadialGradient(w * 0.24, h * 0.3, 4, w * 0.24, h * 0.3, w * 0.36);
      b1.addColorStop(0, "rgba(230, 162, 60, 0.22)");
      b1.addColorStop(1, "rgba(8, 17, 22, 0)");
      ctx.fillStyle = b1;
      ctx.fillRect(0, 0, w, h);

      const b2 = ctx.createRadialGradient(w * 0.78, h * 0.72, 4, w * 0.78, h * 0.72, w * 0.38);
      b2.addColorStop(0, "rgba(71, 199, 191, 0.22)");
      b2.addColorStop(1, "rgba(8, 17, 22, 0)");
      ctx.fillStyle = b2;
      ctx.fillRect(0, 0, w, h);

      ctx.lineWidth = 1.2;
      for (let i = 0; i < st.drops.length; i++) {
        const d = st.drops[i];
        ctx.beginPath();
        ctx.moveTo(d.x, d.y);
        ctx.lineTo(d.x - d.len * 0.25, d.y + d.len);
        ctx.strokeStyle = d.teal ? "rgba(71, 199, 191, 0.45)" : "rgba(230, 162, 60, 0.42)";
        ctx.stroke();
        d.y += d.speed;
        d.x -= d.speed * 0.25;
        if (d.y > h + 14 || d.x < -14) {
          d.y = -12;
          d.x = Math.random() * (w + 48);
        }
      }
      return true;
    }

    if (kind === "nordic-aurora") {
      ctx.fillStyle = "#09151d";
      ctx.fillRect(0, 0, w, h);
      const g = ctx.createLinearGradient(0, 0, w, h);
      g.addColorStop(0, "rgba(79, 212, 224, 0.28)");
      g.addColorStop(0.5, "rgba(123, 232, 196, 0.16)");
      g.addColorStop(1, "rgba(9, 21, 29, 0.02)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(0, h * 0.56);
      for (let x = 0; x <= w; x += 16) {
        ctx.lineTo(x, h * 0.46 + Math.sin(x * 0.02 + tick * 0.045) * (h * 0.12));
      }
      ctx.lineTo(w, 0);
      ctx.lineTo(0, 0);
      ctx.closePath();
      ctx.fill();
      return true;
    }

    if (kind === "ocean-sonar") {
      ctx.fillStyle = "#06111a";
      ctx.fillRect(0, 0, w, h);
      const cx = w * 0.5;
      const cy = h * 0.52;
      const maxR = Math.max(w, h) * 0.48;
      for (let k = 0; k < 3; k++) {
        const p = ((tick * 0.015) + k * 0.333) % 1;
        ctx.beginPath();
        ctx.arc(cx, cy, p * maxR, 0, Math.PI * 2);
        ctx.strokeStyle = "rgba(52, 209, 191, " + ((1 - p) * 0.55).toFixed(2) + ")";
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.arc(cx, cy, 2.5, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(118, 232, 220, 0.72)";
      ctx.fill();
      return true;
    }

    if (kind === "amber-crt") {
      ctx.fillStyle = "#120e07";
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = "rgba(240, 168, 48, 0.08)";
      for (let y = 0; y < h; y += 4) {
        ctx.fillRect(0, y, w, 1);
      }
      const sy = (tick * (dense ? 3 : 2)) % (h + 24) - 12;
      const beam = ctx.createLinearGradient(0, sy - 16, 0, sy + 16);
      beam.addColorStop(0, "rgba(240, 168, 48, 0)");
      beam.addColorStop(0.5, "rgba(240, 168, 48, 0.22)");
      beam.addColorStop(1, "rgba(240, 168, 48, 0)");
      ctx.fillStyle = beam;
      ctx.fillRect(0, sy - 16, w, 32);
      return true;
    }

    return false;
  }

  function paintAnyTheme(ctx, themeId, w, h, tick, st, dense) {
    if (paintAnimatedTheme(ctx, themeId, w, h, tick, st, dense)) {
      return;
    }

    if (themeId === "limestone-paper" || themeId === "solarized-sand" || themeId === "swiss-ivory") {
      ctx.fillStyle = themeId === "solarized-sand" ? "#f6efe2" : (themeId === "swiss-ivory" ? "#f6f6f4" : "#f4f6f3");
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = "rgba(24, 35, 31, 0.05)";
      ctx.lineWidth = 1;
      for (let x = 24; x < w; x += 24) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
        ctx.stroke();
      }
      return;
    }

    if (themeId === "monaco-espresso") {
      ctx.fillStyle = "#14100d";
      ctx.fillRect(0, 0, w, h);
      const g = ctx.createRadialGradient(w * 0.8, h * 0.18, 12, w * 0.8, h * 0.18, w * 0.72);
      g.addColorStop(0, "rgba(212, 175, 114, 0.16)");
      g.addColorStop(1, "rgba(20, 16, 13, 0)");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
      return;
    }

    if (themeId === "stealth-mono") {
      ctx.fillStyle = "#0d0f10";
      ctx.fillRect(0, 0, w, h);
      return;
    }

    const dark = isDarkMode();
    ctx.fillStyle = dark ? "#10151d" : "#f8fafc";
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = dark ? "rgba(196, 214, 242, 0.045)" : "rgba(15, 29, 52, 0.055)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = 24; x < w; x += 24) {
      ctx.moveTo(x + 0.5, 0);
      ctx.lineTo(x + 0.5, h);
    }
    for (let y = 24; y < h; y += 24) {
      ctx.moveTo(0, y + 0.5);
      ctx.lineTo(w, y + 0.5);
    }
    ctx.stroke();
  }

  /* Live Hero Simulator Background Canvas Engine */
  if (simCanvas && simCanvas.getContext) {
    const sCtx = simCanvas.getContext("2d");
    let simState = makeAnimState(360, 480, true);
    let simTick = 0;
    let simVisible = true;

    function resizeSimCanvas() {
      const rect = simCanvas.getBoundingClientRect();
      simCanvas.width = Math.max(260, Math.floor(rect.width));
      simCanvas.height = Math.max(320, Math.floor(rect.height));
      simState = makeAnimState(simCanvas.width, simCanvas.height, true);
      renderSimFrame();
    }

    function renderSimFrame() {
      simTick += 1;
      paintAnyTheme(sCtx, activeSimTheme, simCanvas.width, simCanvas.height, simTick, simState, true);
    }

    forceRenderSim = renderSimFrame;
    themeRedraws.push(function () {
      if (forceRenderSim) forceRenderSim();
    });
    resizeSimCanvas();
    window.addEventListener("resize", resizeSimCanvas, { passive: true });
    // Event-driven scheduling: offscreen demos and hidden tabs do not need a heartbeat.
    // Slow touch devices still paint on resize and on every theme selection.
    const staticPreview = reducedMotion || (
      window.matchMedia("(pointer: coarse) and (max-width: 900px)").matches &&
      ((navigator.connection && navigator.connection.saveData) ||
       (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 4))
    );
    let simFrame = 0;
    let lastTs = 0;
    function syncPreviewLoop() {
      if (staticPreview || document.hidden || !simVisible) {
        if (simFrame) cancelAnimationFrame(simFrame);
        simFrame = 0;
      } else if (!simFrame) {
        simFrame = requestAnimationFrame(stepPreview);
      }
    }
    function stepPreview(ts) {
      simFrame = 0;
      if (simVisible && !document.hidden && !staticPreview && ts - lastTs >= 60) {
        lastTs = ts;
        renderSimFrame();
      }
      syncPreviewLoop();
    }
    if ("IntersectionObserver" in window) {
      simVisible = false;
      new IntersectionObserver(function (entries) {
        simVisible = entries[0] ? entries[0].isIntersecting : false;
        syncPreviewLoop();
      }, { threshold: 0.02 }).observe(simCanvas);
    }
    document.addEventListener("visibilitychange", syncPreviewLoop);
    syncPreviewLoop();
  }

  /* ---------- Platform Tabs & Copy Buttons ---------- */
  const platformTabs = Array.from(document.querySelectorAll(".platform-tab"));
  const platformPanels = Array.from(document.querySelectorAll(".platform-panel"));

  function activateTab(tab) {
    const targetId = tab.getAttribute("aria-controls");
    platformTabs.forEach(function (t) {
      const selected = t === tab;
      t.classList.toggle("is-active", selected);
      t.setAttribute("aria-selected", selected ? "true" : "false");
    });
    platformPanels.forEach(function (panel) {
      panel.hidden = panel.id !== targetId;
    });
  }

  platformTabs.forEach(function (tab, idx) {
    tab.addEventListener("click", function () {
      activateTab(tab);
    });
    tab.addEventListener("keydown", function (e) {
      if (e.key === "ArrowRight") {
        e.preventDefault();
        const next = platformTabs[(idx + 1) % platformTabs.length];
        activateTab(next);
        next.focus();
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        const prev = platformTabs[(idx - 1 + platformTabs.length) % platformTabs.length];
        activateTab(prev);
        prev.focus();
      }
    });
  });

  document.querySelectorAll("[data-copy-target]").forEach(function (btn) {
    let resetTimer = 0;
    btn.addEventListener("click", function () {
      const id = btn.getAttribute("data-copy-target");
      const codeEl = id ? document.getElementById(id) : null;
      if (!codeEl) return;
      const text = codeEl.textContent || "";
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(function () {
          btn.textContent = "Copied";
          btn.classList.add("is-copied");
          clearTimeout(resetTimer);
          resetTimer = setTimeout(function () {
            btn.textContent = "Copy";
            btn.classList.remove("is-copied");
          }, 1800);
        }).catch(function () {
          btn.textContent = "Copy unavailable";
        });
      } else {
        btn.textContent = "Copy unavailable";
      }
    });
  });

  /* ---------- Real Browser WebCrypto Verification Bench ---------- */
  const cryptoBench = document.getElementById("cryptoBench");
  const runBenchBtn = document.getElementById("runBenchBtn");
  const benchKey = document.getElementById("benchKey");
  const benchAes = document.getElementById("benchAes");
  const benchDisk = document.getElementById("benchDisk");
  const benchTime = document.getElementById("benchTime");
  const benchSasWrap = document.getElementById("benchSasWrap");
  const benchSasCode = document.getElementById("benchSasCode");

  function bytesToSas60(buf) {
    const view = new Uint8Array(buf);
    let digits = "";
    for (let i = 0; i < view.length && digits.length < 60; i += 2) {
      const val = ((view[i] << 8) | (view[i + 1] || 0)) % 100000;
      digits += String(val).padStart(5, "0");
    }
    while (digits.length < 60) {
      digits += "0";
    }
    return digits.slice(0, 60).replace(/(.{5})/g, "$1 ").trim();
  }

  async function runLiveWebCryptoBench() {
    if (!window.crypto || !window.crypto.subtle) {
      if (benchKey) benchKey.textContent = "WebCrypto requires HTTPS";
      if (cryptoBench) cryptoBench.setAttribute("data-bench-state", "error");
      return;
    }

    const t0 = performance.now();
    if (runBenchBtn) {
      runBenchBtn.disabled = true;
      runBenchBtn.textContent = "Running check...";
    }

    try {
      let algoLabel = "X25519";
      let sharedBits;
      let pubA;
      let pubB;

      try {
        const pairA = await crypto.subtle.generateKey({ name: "X25519" }, true, ["deriveBits"]);
        const pairB = await crypto.subtle.generateKey({ name: "X25519" }, true, ["deriveBits"]);
        sharedBits = await crypto.subtle.deriveBits({ name: "X25519", public: pairB.publicKey }, pairA.privateKey, 256);
        pubA = new Uint8Array(await crypto.subtle.exportKey("raw", pairA.publicKey));
        pubB = new Uint8Array(await crypto.subtle.exportKey("raw", pairB.publicKey));
      } catch (_) {
        algoLabel = "ECDH P-256 (fallback)";
        const pairA = await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]);
        const pairB = await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]);
        sharedBits = await crypto.subtle.deriveBits({ name: "ECDH", public: pairB.publicKey }, pairA.privateKey, 256);
        pubA = new Uint8Array(await crypto.subtle.exportKey("raw", pairA.publicKey));
        pubB = new Uint8Array(await crypto.subtle.exportKey("raw", pairB.publicKey));
      }

      const hkdfKey = await crypto.subtle.importKey("raw", sharedBits, "HKDF", false, ["deriveKey"]);
      const salt = crypto.getRandomValues(new Uint8Array(16));
      const aesKey = await crypto.subtle.deriveKey(
        { name: "HKDF", hash: "SHA-256", salt: salt, info: new TextEncoder().encode("ephemeral-v3-bench") },
        hkdfKey,
        { name: "AES-GCM", length: 256 },
        false,
        ["encrypt", "decrypt"]
      );

      const iv = crypto.getRandomValues(new Uint8Array(12));
      const probeText = "ephemeral-chat-ram-probe";
      const cipher = await crypto.subtle.encrypt({ name: "AES-GCM", iv: iv }, aesKey, new TextEncoder().encode(probeText));
      const plain = new TextDecoder().decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: iv }, aesKey, cipher));
      const ok = plain === probeText;

      const sasInput = new Uint8Array(pubA.length + pubB.length);
      sasInput.set(pubA, 0);
      sasInput.set(pubB, pubA.length);
      const sasDigest1 = new Uint8Array(await crypto.subtle.digest("SHA-256", sasInput));
      const sasDigest2 = new Uint8Array(await crypto.subtle.digest("SHA-256", sasDigest1));
      const combined = new Uint8Array(64);
      combined.set(sasDigest1, 0);
      combined.set(sasDigest2, 32);
      const sas60 = bytesToSas60(combined);

      const ephKeys = [];
      let localStorageReadable = true;
      try {
        for (let i = 0; i < localStorage.length; i++) {
          const k = localStorage.key(i) || "";
          if (/^eph/i.test(k) && k !== SITE_THEME_PREF) ephKeys.push(k);
        }
      } catch (_) { localStorageReadable = false; }

      const elapsed = (performance.now() - t0).toFixed(1);

      if (cryptoBench) cryptoBench.setAttribute("data-bench-state", ok ? "ok" : "error");
      if (benchKey) benchKey.textContent = algoLabel + " OK";
      if (benchAes) benchAes.textContent = ok ? "Verified (" + cipher.byteLength + " B frame)" : "Failed";
      if (benchDisk) benchDisk.textContent = !localStorageReadable ? "Unavailable in this browser" : ephKeys.length === 0 ? "No matching entries" : ephKeys.length + " matching entries";
      if (benchTime) benchTime.textContent = elapsed + " ms";
      if (benchSasCode && benchSasWrap) {
        benchSasCode.textContent = sas60;
        benchSasWrap.hidden = false;
      }
    } catch (err) {
      if (cryptoBench) cryptoBench.setAttribute("data-bench-state", "error");
      if (benchKey) benchKey.textContent = "Error: " + (err && err.message ? err.message : "blocked");
    } finally {
      if (runBenchBtn) {
        runBenchBtn.disabled = false;
        runBenchBtn.textContent = "Run test again";
      }
    }
  }

  if (runBenchBtn) {
    runBenchBtn.addEventListener("click", runLiveWebCryptoBench);
  }

  /* ---------- Floating Chapter Dock ---------- */
  const chapterDock = document.getElementById("chapterDock");
  const dockToggle = document.getElementById("dockToggle");
  const dockLabel = document.getElementById("dockLabel");
  const dockRingArc = document.getElementById("dockRingArc");

  if (chapterDock && dockToggle) {
    const chapters = Array.from(chapterDock.querySelectorAll("[data-dock-jump]")).map(function (btn) {
      return { btn: btn, section: document.getElementById(btn.getAttribute("data-dock-jump")) };
    }).filter(function (c) { return !!c.section; });
    let activeChapter = null;
    let dockRaf = 0;

    function setDockOpen(open) {
      chapterDock.classList.toggle("is-open", open);
      dockToggle.setAttribute("aria-expanded", open ? "true" : "false");
    }

    function isDockOpen() {
      return chapterDock.classList.contains("is-open");
    }

    function updateDock() {
      dockRaf = 0;
      const vh = window.innerHeight || 900;
      const max = Math.max(1, document.documentElement.scrollHeight - vh);
      if (dockRingArc) {
        dockRingArc.setAttribute("stroke-dashoffset", (100 - clamp01(window.scrollY / max) * 100).toFixed(1));
      }
      let current = chapters[0];
      chapters.forEach(function (c) {
        if (c.section.getBoundingClientRect().top <= vh * 0.42) current = c;
      });
      if (!current || current === activeChapter) return;
      activeChapter = current;
      chapters.forEach(function (c) {
        c.btn.setAttribute("aria-current", c === current ? "true" : "false");
      });
      if (dockLabel) dockLabel.textContent = current.btn.getAttribute("data-dock-name");
    }

    function queueDock() {
      if (!dockRaf) dockRaf = requestAnimationFrame(updateDock);
    }

    dockToggle.addEventListener("click", function () {
      setDockOpen(!isDockOpen());
    });

    chapters.forEach(function (c) {
      c.btn.addEventListener("click", function () {
        setDockOpen(false);
        c.section.scrollIntoView({ behavior: reducedMotion ? "auto" : "smooth", block: "start" });
      });
    });

    document.addEventListener("click", function (e) {
      if (isDockOpen() && !chapterDock.contains(e.target)) setDockOpen(false);
    });

    // Capture phase: an Escape that closes the dock never counts toward the Esc x2 panic gesture.
    document.addEventListener("keydown", function (e) {
      if (e.key !== "Escape" || !isDockOpen()) return;
      e.stopImmediatePropagation();
      setDockOpen(false);
      dockToggle.focus();
    }, true);

    window.addEventListener("scroll", queueDock, { passive: true });
    window.addEventListener("resize", queueDock, { passive: true });
    updateDock();
  }
})();
