/* "How it works": Cleanroom Cryptographic Protocol Bench & Wiretap Oscilloscope.
 * Zero-dependency High-DPI HTML5 Canvas 2D schematic with real in-tab WebCrypto AES-256-GCM
 * sealing, real 1-bit tamper verification (OperationError), live Shannon entropy measurement,
 * dual light/dark palettes, X-ray protocol dissector, and synthesized WebAudio cues.
 * Strict CSP safe: zero inline styles, zero network calls, zero eval.
 */
(function () {
  'use strict';

  const TRACK = [
    [-0.5, 0.5], [0, 2.0], [0.4, 5.5], [0.8, 9.2],
    [1, 10.5], [1.4, 15.0], [1.8, 19.8],
    [2, 22.0], [2.35, 26.5], [2.75, 31.8],
    [3, 34.0], [3.35, 38.2], [3.65, 41.2], [3.9, 46.0],
    [4, 48.0], [4.35, 51.8], [4.65, 54.8], [4.9, 59.0]
  ];
  const END = 60;
  const TAMPER_END = 34.0;
  const STILLS = [8.0, 15.2, 31.8, 39.2, 57.5];

  const SAFETY = [
    '48291', '07364', '91528', '60417', '32895', '14062',
    '77319', '85240', '61903', '24581', '93047', '56128'
  ];
  const FORGED = [
    '90316', '52748', '18065', '73921', '40687', '95213',
    '26450', '61894', '37102', '88539', '05276', '49713'
  ];

  const TEXT_YOU = 'Meet me at six';
  const TEXT_SAM = 'See you there';

  const FONT_UI = '"Inter", ui-sans-serif, system-ui, -apple-system, sans-serif';
  const FONT_MONO = '"IBM Plex Mono", "IBM Plex Mono Fallback", ui-monospace, Menlo, Consolas, monospace';

  const PALETTES = {
    light: {
      bg: '#ffffff',
      grid: 'rgba(15, 29, 52, 0.06)',
      cross: 'rgba(15, 29, 52, 0.14)',
      surface: '#ffffff',
      well: '#f1f5f9',
      wellAlt: '#f7f9fc',
      border: '#c3cedd',
      borderSubtle: 'rgba(15, 29, 52, 0.11)',
      active: '#0b1220',
      ink: '#0b1220',
      dim: '#3b4960',
      muted: '#5a687c',
      cobalt: '#0b4fd6',
      cobaltText: '#0a42b3',
      cobaltSoft: 'rgba(11, 79, 214, 0.08)',
      cobaltMid: 'rgba(11, 79, 214, 0.24)',
      emerald: '#0a7248',
      emeraldText: '#075938',
      emeraldSoft: 'rgba(10, 114, 72, 0.09)',
      emeraldMid: 'rgba(10, 114, 72, 0.26)',
      crimson: '#c02636',
      crimsonText: '#a01b29',
      crimsonSoft: 'rgba(192, 38, 54, 0.09)',
      crimsonMid: 'rgba(192, 38, 54, 0.28)',
      amber: '#925408',
      amberText: '#784405',
      amberSoft: 'rgba(146, 84, 8, 0.09)',
      amberMid: 'rgba(146, 84, 8, 0.26)',
      hatch: 'rgba(15, 29, 52, 0.12)',
      zeroDim: 'rgba(90, 104, 124, 0.55)',
      packetFg: '#ffffff'
    },
    dark: {
      bg: '#090c10',
      grid: 'rgba(196, 214, 242, 0.055)',
      cross: 'rgba(196, 214, 242, 0.13)',
      surface: '#10151d',
      well: '#070a0e',
      wellAlt: '#0d1117',
      border: '#273345',
      borderSubtle: 'rgba(196, 214, 242, 0.10)',
      active: '#eef2f7',
      ink: '#eef2f7',
      dim: '#a5b2c4',
      muted: '#7b8a9f',
      cobalt: '#4d88ff',
      cobaltText: '#72a9ff',
      cobaltSoft: 'rgba(77, 136, 255, 0.12)',
      cobaltMid: 'rgba(114, 169, 255, 0.28)',
      emerald: '#34d399',
      emeraldText: '#5ee3b0',
      emeraldSoft: 'rgba(52, 211, 153, 0.12)',
      emeraldMid: 'rgba(52, 211, 153, 0.28)',
      crimson: '#f26d78',
      crimsonText: '#ff8f99',
      crimsonSoft: 'rgba(242, 109, 120, 0.12)',
      crimsonMid: 'rgba(242, 109, 120, 0.30)',
      amber: '#e0a340',
      amberText: '#f0be6a',
      amberSoft: 'rgba(224, 163, 64, 0.12)',
      amberMid: 'rgba(224, 163, 64, 0.28)',
      hatch: 'rgba(196, 214, 242, 0.11)',
      zeroDim: 'rgba(123, 138, 159, 0.48)',
      packetFg: '#061024'
    }
  };

  /* ---------- math helpers ---------- */
  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function mix(a, b, k) { return a + (b - a) * k; }
  function ramp(a, b, t) { return clamp((t - a) / (b - a), 0, 1); }
  function ss(a, b, t) { const k = ramp(a, b, t); return k * k * (3 - 2 * k); }
  function easeOut(k) { const u = 1 - clamp(k, 0, 1); return 1 - u * u * u; }
  function px(v) { return Math.round(v) + 0.5; }

  function hash01(n) {
    const s = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
    return s - Math.floor(s);
  }

  function hex2(b) { return (b & 0xff).toString(16).padStart(2, '0'); }

  function toBase64(bytes) {
    let bin = '';
    for (let i = 0; i < bytes.length; i += 1) bin += String.fromCharCode(bytes[i]);
    try { return btoa(bin); } catch (_) { return ''; }
  }

  function shannonEntropy(bytes) {
    if (!bytes || !bytes.length) return 0;
    const freq = new Uint32Array(256);
    for (let i = 0; i < bytes.length; i += 1) freq[bytes[i]] += 1;
    let h = 0;
    const len = bytes.length;
    for (let i = 0; i < 256; i += 1) {
      if (freq[i] > 0) {
        const p = freq[i] / len;
        h -= p * Math.log2(p);
      }
    }
    return h;
  }

  /* ---------- real in-tab WebCrypto AES-256-GCM sealing + bit-flip verification ---------- */
  function makeFallbackFrame(text, dir, counter, seedOffset) {
    const plain = new TextEncoder().encode(JSON.stringify({ t: 'msg', text: text }));
    const iv = new Uint8Array(12);
    iv[0] = dir;
    iv[11] = counter & 0xff;
    const raw = new Uint8Array(plain.length + 16);
    for (let i = 0; i < raw.length; i += 1) {
      raw[i] = Math.floor(hash01(i * 19.3 + seedOffset) * 256) & 0xff;
    }
    return {
      text: text,
      dir: dir,
      counter: counter,
      size: raw.length,
      raw: raw,
      iv: iv,
      aad: new TextEncoder().encode('eph-v3|' + dir + '|' + counter),
      key: null,
      hex: Array.from(raw, hex2),
      nonceHex: Array.from(iv, hex2).join(''),
      ivB64: toBase64(iv),
      ctB64: toBase64(raw),
      entropy: 7.98,
      realCrypto: false
    };
  }

  async function sealRealFrame(text, dir, counter, fallbackSeed) {
    const fb = makeFallbackFrame(text, dir, counter, fallbackSeed);
    if (!window.crypto || !window.crypto.subtle) return fb;
    try {
      const enc = new TextEncoder();
      const plain = enc.encode(JSON.stringify({ t: 'msg', text: text }));
      const iv = new Uint8Array(12);
      iv[0] = dir;
      new DataView(iv.buffer).setBigUint64(4, BigInt(counter));
      const aad = enc.encode('eph-v3|' + dir + '|' + counter);
      const key = await crypto.subtle.generateKey(
        { name: 'AES-GCM', length: 256 },
        false,
        ['encrypt', 'decrypt']
      );
      const ctBuf = await crypto.subtle.encrypt(
        { name: 'AES-GCM', iv: iv, additionalData: aad },
        key,
        plain
      );
      const raw = new Uint8Array(ctBuf);

      // Measure real Shannon entropy over an 8 KB AES-256-GCM ciphertext block from this session key
      const sampleIv = new Uint8Array(12);
      sampleIv[0] = dir;
      sampleIv[11] = 0xff;
      const samplePlain = new Uint8Array(8192);
      const sampleCt = new Uint8Array(
        await crypto.subtle.encrypt({ name: 'AES-GCM', iv: sampleIv }, key, samplePlain)
      );
      const ent = shannonEntropy(sampleCt);

      return {
        text: text,
        dir: dir,
        counter: counter,
        size: raw.length,
        raw: raw,
        iv: iv,
        aad: aad,
        key: key,
        hex: Array.from(raw, hex2),
        nonceHex: Array.from(iv, hex2).join(''),
        ivB64: toBase64(iv),
        ctB64: toBase64(raw),
        entropy: ent,
        realCrypto: true
      };
    } catch (_) {
      return fb;
    }
  }

  /* ---------- deterministic RAM byte tables for YOU and SAM ---------- */
  function makeRamBytes(seed, count) {
    const out = new Array(count);
    for (let i = 0; i < count; i += 1) {
      out[i] = hex2(Math.floor(hash01(seed + i * 7.31) * 256));
    }
    return out;
  }

  const RAM_YOU = makeRamBytes(17.4, 48);
  const RAM_SAM = makeRamBytes(93.8, 48);
  const RELAY_HEX = makeRamBytes(211.2, 24);

  /* ---------- captions (zero middle dots) ---------- */
  const CAPTIONS = [
    [0.5, 4.0, 'CSPRNG ENTROPY POPULATES VOLATILE TAB RAM', ''],
    [4.0, 7.2, 'X25519 KEYPAIR — PUBLIC LOCK AND PRIVATE KEY', 'y'],
    [7.2, 10.2, 'PRIVATE KEY LOCKED IN RAM — NEVER LEAVES TAB', 'y'],
    [10.2, 13.0, 'INVITE SEALED WITH AES-256-GCM ON YOUR DEVICE', ''],
    [13.0, 16.8, 'EPHEMERAL RELAY HOLDS CIPHERTEXT ONLY (TTL 120s)', 'y'],
    [16.8, 19.3, 'WEBRTC ICE NEGOTIATING DIRECT P2P ROUTE', ''],
    [19.3, 22.0, 'DIRECT P2P LINK ACTIVE — RELAY SLOT EVICTED', 'y'],
    [22.0, 26.2, 'TRIPLE-DH DERIVES ROOT KEY AND 60 SAFETY DIGITS', ''],
    [26.2, 31.4, 'COMPARE ALL 60 DIGITS ON A VOICE CALL', ''],
    [31.4, 34.0, 'ALL 60 DIGITS MATCH — CHANNEL VERIFIED', 'g'],
    [34.0, 36.8, 'HMAC RATCHET DERIVES FRESH KEY AND NONCE', 'y'],
    [36.8, 40.9, 'WIRE TAP CAPTURES CIPHERTEXT ONLY — NO KEY', 'y'],
    [40.9, 43.0, '128-BIT GCM AUTH TAG VALID — DECRYPTED', 'g'],
    [43.0, 47.9, 'REPLY RATCHETS FORWARD WITH NEW NONCE', 'y'],
    [47.9, 49.8, 'BURN ROOM — P2P LINK SEVERED', 'r'],
    [49.8, 54.4, 'ZEROING RAM — KEYS OVERWRITTEN WITH 0x00', 'r'],
    [54.4, 60.5, 'ROOM CLOSED — KEYS ZEROED, NO CHAT SAVED', '']
  ];

  const CAPTIONS_TAMPER = CAPTIONS.filter(function (c) { return c[0] < 19.3; }).concat([
    [19.3, 22.0, 'MITM ATTACKER INTERCEPTS RELAY HANDSHAKE', 'r'],
    [22.0, 26.2, 'SUBSTITUTED KEYS PRODUCE DIFFERENT DIGITS', 'r'],
    [26.2, 27.6, 'COMPARE ALL 60 DIGITS ON A VOICE CALL', ''],
    [27.6, 29.8, 'MISMATCH DETECTED — MITM ATTACK EXPOSED', 'r'],
    [29.8, 35.0, 'CHANNEL SEVERED — 0 MESSAGES SENT', 'r']
  ]);

  /* ---------- WebAudio surgical instrument cues (off until enabled) ---------- */
  function makeSound() {
    let ac = null;
    let out = null;
    let noise = null;

    function wake() {
      if (!ac) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        ac = new AC();
        out = ac.createDynamicsCompressor();
        const g = ac.createGain();
        g.gain.value = 0.42;
        out.connect(g).connect(ac.destination);
        noise = ac.createBuffer(1, Math.floor(ac.sampleRate * 1.5), ac.sampleRate);
        const d = noise.getChannelData(0);
        for (let i = 0; i < d.length; i += 1) d[i] = Math.random() * 2 - 1;
      }
      if (ac && ac.state === 'suspended') ac.resume();
    }

    function tone(type, f0, f1, len, vol, attack) {
      if (!ac || ac.state !== 'running') return;
      const o = ac.createOscillator();
      const g = ac.createGain();
      const n = ac.currentTime;
      const atk = attack || 0.004;
      o.type = type;
      o.frequency.setValueAtTime(f0, n);
      o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), n + len);
      g.gain.setValueAtTime(0.0001, n);
      g.gain.exponentialRampToValueAtTime(vol, n + atk);
      g.gain.exponentialRampToValueAtTime(0.0001, n + len);
      o.connect(g).connect(out);
      o.start(n);
      o.stop(n + len + 0.04);
    }

    function hiss(kind, f0, f1, len, vol, q) {
      if (!ac || ac.state !== 'running' || !noise) return;
      const s = ac.createBufferSource();
      const f = ac.createBiquadFilter();
      const g = ac.createGain();
      const n = ac.currentTime;
      s.buffer = noise;
      s.loop = true;
      f.type = kind;
      f.Q.value = q || 2;
      f.frequency.setValueAtTime(f0, n);
      f.frequency.exponentialRampToValueAtTime(Math.max(40, f1), n + len);
      g.gain.setValueAtTime(0.0001, n);
      g.gain.exponentialRampToValueAtTime(vol, n + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, n + len);
      s.connect(f).connect(g).connect(out);
      s.start(n);
      s.stop(n + len + 0.04);
    }

    const fx = {
      boot() { tone('sine', 280, 420, 0.14, 0.10); },
      split() { tone('triangle', 620, 440, 0.16, 0.11); hiss('highpass', 3200, 6400, 0.09, 0.05, 2); },
      latch() { tone('sine', 160, 72, 0.14, 0.24); tone('square', 1480, 920, 0.03, 0.07); },
      relay() { tone('sine', 520, 680, 0.12, 0.09); },
      ice() { tone('triangle', 880, 1180, 0.09, 0.07); },
      evict() { hiss('bandpass', 2400, 520, 0.22, 0.09, 3); tone('sine', 420, 210, 0.16, 0.09); },
      tick() { tone('square', 2200, 1600, 0.024, 0.05); tone('sine', 240, 130, 0.045, 0.10); },
      good() { tone('sine', 523.25, 523.25, 0.36, 0.11); tone('sine', 783.99, 783.99, 0.44, 0.08); },
      bad() { tone('sawtooth', 148, 86, 0.42, 0.16); tone('square', 110, 74, 0.42, 0.08); },
      packet() { tone('triangle', 440, 660, 0.11, 0.08); },
      burn() { tone('sine', 190, 44, 0.55, 0.24); hiss('lowpass', 3600, 160, 0.5, 0.16, 1.5); },
      wipe() { hiss('bandpass', 1800, 320, 0.45, 0.11, 2.5); tone('sine', 340, 92, 0.42, 0.10); }
    };

    return {
      enable: function () { wake(); },
      suspend: function () { if (ac && ac.state === 'running') ac.suspend(); },
      resume: function () { if (ac && ac.state === 'suspended') ac.resume(); },
      play: function (name) { if (ac && ac.state === 'running' && fx[name]) fx[name](); }
    };
  }

  function cues(tamper) {
    const list = [
      [1.2, 'boot'], [4.4, 'split'], [6.8, 'latch'],
      [12.6, 'relay'], [17.4, 'ice'], [19.4, tamper ? 'bad' : 'evict']
    ];
    if (tamper) {
      return list.concat([[26.4, 'tick'], [27.7, 'bad'], [29.9, 'burn']]);
    }
    for (let i = 0; i < 12; i += 1) {
      list.push([26.2 + i * 0.42, 'tick']);
    }
    return list.concat([
      [31.5, 'good'], [35.2, 'packet'], [41.0, 'good'],
      [43.4, 'packet'], [48.1, 'burn'], [50.2, 'wipe']
    ]);
  }

  /* ---------- Canvas 2D precision drawing primitives ---------- */
  function roundRectPath(ctx, x, y, w, h, r) {
    const rad = Math.min(r, w * 0.5, h * 0.5);
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.lineTo(x + w - rad, y);
    ctx.arcTo(x + w, y, x + w, y + rad, rad);
    ctx.lineTo(x + w, y + h - rad);
    ctx.arcTo(x + w, y + h, x + w - rad, y + h, rad);
    ctx.lineTo(x + rad, y + h);
    ctx.arcTo(x, y + h, x, y + h - rad, rad);
    ctx.lineTo(x, y + rad);
    ctx.arcTo(x, y, x + rad, y, rad);
    ctx.closePath();
  }

  function drawFiducials(ctx, x, y, w, h, color, len) {
    const l = len || 7;
    const ix = Math.round(x) + 3.5;
    const iy = Math.round(y) + 3.5;
    const rx = Math.round(x + w) - 3.5;
    const by = Math.round(y + h) - 3.5;
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = 1;
    ctx.beginPath();
    // top-left
    ctx.moveTo(ix, iy + l); ctx.lineTo(ix, iy); ctx.lineTo(ix + l, iy);
    // top-right
    ctx.moveTo(rx - l, iy); ctx.lineTo(rx, iy); ctx.lineTo(rx, iy + l);
    // bottom-left
    ctx.moveTo(ix, by - l); ctx.lineTo(ix, by); ctx.lineTo(ix + l, by);
    // bottom-right
    ctx.moveTo(rx - l, by); ctx.lineTo(rx, by); ctx.lineTo(rx, by - l);
    ctx.stroke();
    ctx.restore();
  }

  function drawPanel(ctx, x, y, w, h, P, opts) {
    const o = opts || {};
    const rx = Math.round(x);
    const ry = Math.round(y);
    const rw = Math.round(w);
    const rh = Math.round(h);
    const radius = o.radius != null ? o.radius : 6;

    ctx.save();
    if (o.alpha != null && o.alpha < 1) ctx.globalAlpha = clamp(o.alpha, 0, 1);

    // Panel body
    roundRectPath(ctx, rx + 0.5, ry + 0.5, rw - 1, rh - 1, radius);
    ctx.fillStyle = o.fill || P.surface;
    ctx.fill();

    // 2px top status rail (clipped neatly to rounded top edge, never a left border!)
    if (o.rail) {
      ctx.save();
      roundRectPath(ctx, rx + 0.5, ry + 0.5, rw - 1, rh - 1, radius);
      ctx.clip();
      ctx.fillStyle = o.rail;
      ctx.fillRect(rx, ry, rw, 2.5);
      ctx.restore();
    }

    // Crisp 1px perimeter border
    roundRectPath(ctx, rx + 0.5, ry + 0.5, rw - 1, rh - 1, radius);
    if (o.dashed) ctx.setLineDash([4, 4]);
    ctx.strokeStyle = o.border || P.border;
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.setLineDash([]);

    // 4-corner 7px L-bracket fiducials
    if (o.fiducials !== false && rw >= 80 && rh >= 50) {
      drawFiducials(ctx, rx, ry + (o.rail ? 2 : 0), rw, rh - (o.rail ? 2 : 0), o.fidColor || P.border, o.fidLen || 7);
    }

    ctx.restore();
  }

  function drawWell(ctx, x, y, w, h, P, opts) {
    const o = opts || {};
    const rx = Math.round(x);
    const ry = Math.round(y);
    const rw = Math.round(w);
    const rh = Math.round(h);
    ctx.save();
    roundRectPath(ctx, rx + 0.5, ry + 0.5, rw - 1, rh - 1, o.radius != null ? o.radius : 4);
    ctx.fillStyle = o.fill || P.well;
    ctx.fill();
    ctx.strokeStyle = o.border || P.borderSubtle;
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.restore();
  }

  function drawChip(ctx, x, y, text, P, tone, align) {
    ctx.save();
    ctx.font = '500 9.5px ' + FONT_MONO;
    const tw = ctx.measureText(text).width;
    const padX = 6;
    const cw = Math.ceil(tw + padX * 2);
    const ch = 17;
    let cx = Math.round(x);
    if (align === 'right') cx = Math.round(x - cw);
    else if (align === 'center') cx = Math.round(x - cw * 0.5);
    const cy = Math.round(y);

    let bg = P.well;
    let bd = P.border;
    let fg = P.dim;
    if (tone === 'cobalt') { bg = P.cobaltSoft; bd = P.cobaltMid; fg = P.cobaltText; }
    else if (tone === 'emerald') { bg = P.emeraldSoft; bd = P.emeraldMid; fg = P.emeraldText; }
    else if (tone === 'crimson') { bg = P.crimsonSoft; bd = P.crimsonMid; fg = P.crimsonText; }
    else if (tone === 'amber') { bg = P.amberSoft; bd = P.amberMid; fg = P.amberText; }

    roundRectPath(ctx, cx + 0.5, cy + 0.5, cw - 1, ch - 1, 3);
    ctx.fillStyle = P.surface;
    ctx.fill();
    ctx.fillStyle = bg;
    ctx.fill();
    ctx.strokeStyle = bd;
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = fg;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, cx + padX, cy + ch * 0.5 + 0.5);
    ctx.restore();
    return cw;
  }

  function drawHatchedVault(ctx, x, y, w, h, P, opts) {
    const o = opts || {};
    const latch = clamp(o.latch != null ? o.latch : 1, 0, 1);
    const zeroed = clamp(o.zeroed || 0, 0, 1);
    const rx = Math.round(x);
    const ry = Math.round(y);
    const rw = Math.round(w);
    const rh = Math.round(h);

    ctx.save();
    roundRectPath(ctx, rx + 0.5, ry + 0.5, rw - 1, rh - 1, 4);
    ctx.fillStyle = zeroed > 0.5 ? P.well : (o.active ? P.wellAlt : P.well);
    ctx.fill();

    // Diagonal steel hatch lines when latched
    if (latch > 0.02) {
      ctx.save();
      roundRectPath(ctx, rx + 1, ry + 1, rw - 2, rh - 2, 3);
      ctx.clip();
      const hatchH = rh * latch;
      ctx.beginPath();
      ctx.rect(rx, ry, rw, hatchH);
      ctx.clip();
      ctx.strokeStyle = zeroed > 0.5 ? P.crimsonSoft : P.hatch;
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let d = -rh; d < rw + rh; d += 7) {
        ctx.moveTo(rx + d, ry);
        ctx.lineTo(rx + d - rh, ry + rh);
      }
      ctx.stroke();
      ctx.restore();
    }

    // Perimeter border
    roundRectPath(ctx, rx + 0.5, ry + 0.5, rw - 1, rh - 1, 4);
    ctx.strokeStyle = zeroed > 0.5 ? P.crimsonMid : (latch > 0.8 ? P.active : P.border);
    ctx.lineWidth = 1;
    ctx.stroke();

    // Mechanical latch bar across top when closing
    if (latch > 0.05 && zeroed < 0.5) {
      const barW = Math.round((rw - 16) * latch);
      ctx.fillStyle = latch > 0.9 ? P.active : P.cobalt;
      ctx.fillRect(rx + 8, ry + 3, barW, 2);
    }

    // Label text inside vault (clipped and width-adaptive so narrow enclaves never overflow)
    const compact = rh < 44;
    const narrowVault = rw < 186;
    ctx.save();
    ctx.beginPath();
    ctx.rect(rx + 4, ry, rw - 8, rh);
    ctx.clip();
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    if (compact) {
      ctx.font = '500 9px ' + FONT_MONO;
      ctx.fillStyle = zeroed > 0.5 ? P.crimsonText : P.ink;
      const lbl = zeroed > 0.5 ? 'PRIV KEY 0x00' : (latch > 0.8 ? 'PRIV KEY LOCKED' : 'PRIVATE KEY');
      ctx.fillText(lbl, rx + 7, ry + rh * 0.5 + 0.5);
    } else {
      ctx.font = '500 9.5px ' + FONT_MONO;
      ctx.fillStyle = zeroed > 0.5 ? P.crimsonText : P.ink;
      const title = zeroed > 0.5
        ? 'PRIVATE KEY — ZEROED'
        : (narrowVault ? 'PRIV KEY — NON-EXT' : 'PRIVATE KEY — NON-EXTRACTABLE');
      ctx.fillText(title, rx + 9, ry + rh * 0.34);
      ctx.font = '400 8.5px ' + FONT_MONO;
      ctx.fillStyle = zeroed > 0.5 ? P.zeroDim : P.muted;
      const sub = zeroed > 0.5
        ? (narrowVault ? '00 00 00 00 00' : '00 00 00 00 00 00 00 00')
        : (latch > 0.8 ? (narrowVault ? 'RAM LOCKED — TAB ONLY' : 'RAM LOCKED — NEVER LEAVES TAB') : 'ISOLATING IN RAM');
      ctx.fillText(sub, rx + 9, ry + rh * 0.68);
    }
    ctx.restore();
    ctx.restore();
  }

  function drawHexMatrix(ctx, x, y, w, h, P, bytes, opts) {
    const o = opts || {};
    const rows = o.rows || 4;
    const cols = o.cols || 4;
    const fillProg = clamp(o.fillProg != null ? o.fillProg : 1, 0, 1);
    const zeroProg = clamp(o.zeroProg || 0, 0, 1);
    const wipePartial = o.wipePartial || 0; // row 0 partial wipe (e.g. d1..d3 or mk0)
    const accentRow = o.accentRow != null ? o.accentRow : -1;
    const compact = !!o.compact;
    const rx = Math.round(x);
    const ry = Math.round(y);
    const rw = Math.round(w);
    const rh = Math.round(h);

    drawWell(ctx, rx, ry, rw, rh, P, { border: zeroProg > 0 && zeroProg < 1 ? P.crimsonMid : P.borderSubtle });

    const padX = compact ? 6 : 9;
    const padY = compact ? 5 : 7;
    const innerH = Math.max(12, rh - padY * 2);
    const rowH = innerH / rows;
    const fontSize = compact ? 8.5 : (rw < 175 ? 9 : 10);

    ctx.save();
    ctx.font = '400 ' + fontSize + 'px ' + FONT_MONO;
    ctx.textBaseline = 'middle';

    const scanY = ry + padY + zeroProg * innerH;

    for (let r = 0; r < rows; r += 1) {
      const cy = ry + padY + (r + 0.5) * rowH;
      const rowStart = r / rows;
      const rowVis = clamp((fillProg - rowStart) * rows, 0, 1);
      if (rowVis <= 0.02) continue;

      const isZeroed = zeroProg > 0 && (cy <= scanY + 1);
      const isWiping = zeroProg > 0.01 && zeroProg < 0.99 && Math.abs(cy - scanY) < rowH * 0.72;
      const isPartialZero = !isZeroed && wipePartial > 0.5 && r === 0;

      // Highlight active ratchet row or wiping row
      if (isWiping) {
        ctx.fillStyle = P.crimsonSoft;
        ctx.fillRect(rx + 2, cy - rowH * 0.45, rw - 4, rowH * 0.9);
      } else if (accentRow === r && !isZeroed) {
        ctx.fillStyle = P.cobaltSoft;
        ctx.fillRect(rx + 2, cy - rowH * 0.45, rw - 4, rowH * 0.9);
      }

      // Row address
      const addr = '0x' + (r * 16).toString(16).padStart(2, '0');
      ctx.textAlign = 'left';
      ctx.fillStyle = isWiping ? P.crimsonText : P.muted;
      ctx.fillText(addr, rx + padX, cy + 0.5);

      const addrW = compact ? 24 : (fontSize < 9.5 ? 27 : 31);
      const bytesW = rw - padX * 2 - addrW;
      const colStep = bytesW / cols;

      for (let c = 0; c < cols; c += 1) {
        const idx = (r * cols + c) % bytes.length;
        const bx = rx + padX + addrW + c * colStep;
        const cellVis = clamp(rowVis * cols - c, 0, 1);
        if (cellVis <= 0.05) continue;

        let txt = bytes[idx];
        let col = P.dim;
        if (isZeroed) {
          txt = '00';
          col = isWiping ? P.crimsonText : P.zeroDim;
        } else if (isPartialZero) {
          txt = '00';
          col = P.zeroDim;
        } else if (accentRow === r) {
          col = P.cobaltText;
        }
        ctx.fillStyle = col;
        ctx.fillText(txt, bx, cy + 0.5);
      }
    }

    // Razor-sharp crimson zeroize write-head bar
    if (zeroProg > 0.01 && zeroProg < 0.99) {
      const sy = px(scanY);
      ctx.strokeStyle = P.crimson;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(rx + 2, sy);
      ctx.lineTo(rx + rw - 2, sy);
      ctx.stroke();

      // Tiny write-head triangles on both edges
      ctx.fillStyle = P.crimson;
      ctx.beginPath();
      ctx.moveTo(rx + 1, sy - 3); ctx.lineTo(rx + 6, sy); ctx.lineTo(rx + 1, sy + 3);
      ctx.moveTo(rx + rw - 1, sy - 3); ctx.lineTo(rx + rw - 6, sy); ctx.lineTo(rx + rw - 1, sy + 3);
      ctx.fill();
    }

    ctx.restore();
  }

  function drawOscilloscope(ctx, x, y, w, h, P, opts) {
    const o = opts || {};
    const amp = clamp(o.amp || 0, 0, 1);
    const phase = o.phase || 0;
    const tone = o.tone || 'cobalt';
    const mode = o.mode || 'noise'; // 'noise' | 'voice' | 'csprng'
    const rx = Math.round(x);
    const ry = Math.round(y);
    const rw = Math.round(w);
    const rh = Math.round(h);

    const strokeCol = tone === 'crimson' ? P.crimson : (tone === 'emerald' ? P.emerald : (tone === 'amber' ? P.amber : (amp > 0.05 ? P.cobalt : P.muted)));
    const fillCol = tone === 'crimson' ? P.crimsonSoft : (tone === 'emerald' ? P.emeraldSoft : (tone === 'amber' ? P.amberSoft : P.cobaltSoft));

    ctx.save();
    // Horizontal reference hairlines
    ctx.strokeStyle = P.borderSubtle;
    ctx.lineWidth = 1;
    const midY = px(ry + rh * 0.5);
    ctx.beginPath();
    ctx.moveTo(rx, midY);
    ctx.lineTo(rx + rw, midY);
    ctx.stroke();

    const samples = Math.max(24, Math.min(96, Math.floor(rw / 3)));
    ctx.beginPath();
    for (let i = 0; i <= samples; i += 1) {
      const u = i / samples;
      const sx = rx + u * rw;
      let v = 0;
      if (amp > 0.005) {
        if (mode === 'voice') {
          const env = Math.sin(u * Math.PI);
          const s1 = Math.sin(u * 26 + phase * 4.5);
          const s2 = Math.sin(u * 53 - phase * 7.2) * 0.5;
          const s3 = Math.sin(u * 11 + phase * 2.1) * 0.4;
          v = (s1 + s2 + s3) * 0.42 * env * amp;
        } else if (mode === 'csprng') {
          const bucket = Math.floor(u * 40 + phase * 7);
          v = (hash01(bucket * 13.7 + 3.1) * 2 - 1) * 0.82 * amp;
        } else {
          // Cryptographic white-noise spectral envelope (7.98 bits/B uniform spread)
          const bucket = Math.floor(u * 56 + phase * 11);
          const n1 = hash01(bucket * 17.9 + 5.7) * 2 - 1;
          const n2 = Math.sin(u * 89 + phase * 9.3) * 0.25;
          v = clamp(n1 * 0.78 + n2, -0.95, 0.95) * amp;
        }
      }
      const sy = ry + rh * 0.5 - v * (rh * 0.42);
      if (i === 0) ctx.moveTo(sx, sy);
      else ctx.lineTo(sx, sy);
    }

    if (amp > 0.05) {
      ctx.save();
      ctx.lineTo(rx + rw, ry + rh * 0.5);
      ctx.lineTo(rx, ry + rh * 0.5);
      ctx.closePath();
      ctx.fillStyle = fillCol;
      ctx.fill();
      ctx.restore();
    }

    ctx.strokeStyle = strokeCol;
    ctx.lineWidth = 1.25;
    ctx.lineJoin = 'round';
    ctx.stroke();
    ctx.restore();
  }

  function drawCheckmark(ctx, cx, cy, size, color) {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - size * 0.45, cy + size * 0.05);
    ctx.lineTo(cx - size * 0.1, cy + size * 0.42);
    ctx.lineTo(cx + size * 0.52, cy - size * 0.36);
    ctx.stroke();
    ctx.restore();
  }

  function drawCrossMark(ctx, cx, cy, size, color) {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.5;
    ctx.lineCap = 'round';
    const d = size * 0.38;
    ctx.beginPath();
    ctx.moveTo(cx - d, cy - d); ctx.lineTo(cx + d, cy + d);
    ctx.moveTo(cx + d, cy - d); ctx.lineTo(cx - d, cy + d);
    ctx.stroke();
    ctx.restore();
  }

  function drawXrayTag(ctx, x, y, text, P, align, tone) {
    ctx.save();
    ctx.font = '500 9px ' + FONT_MONO;
    const padX = 5;
    const tw = ctx.measureText(text).width;
    const w = Math.ceil(tw + padX * 2);
    const h = 16;
    let bx = Math.round(x);
    if (align === 'right') bx = Math.round(x - w);
    else if (align === 'center') bx = Math.round(x - w * 0.5);
    const by = Math.round(y);

    const isRed = tone === 'crimson';
    roundRectPath(ctx, bx + 0.5, by + 0.5, w - 1, h - 1, 3);
    ctx.fillStyle = P.surface;
    ctx.fill();
    ctx.strokeStyle = isRed ? P.crimson : P.cobalt;
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = isRed ? P.crimsonText : P.cobaltText;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, bx + padX, by + h * 0.5 + 0.5);
    ctx.restore();
  }

  /* ---------- Main Bench Instance ---------- */
  function createBench(stage, initialTheme, hooks) {
    const canvas = stage.querySelector('canvas');
    const ctx = canvas ? canvas.getContext('2d', { alpha: false }) : null;
    if (!canvas || !ctx) return null;

    const captionEl = document.getElementById('benchCaption');
    const frameEl = document.getElementById('benchFrame');
    const onUpdate = (hooks && hooks.onUpdate) || function () {};
    const onBitFlipResult = (hooks && hooks.onBitFlipResult) || function () {};

    let theme = initialTheme === 'dark' ? 'dark' : 'light';
    let P = PALETTES[theme];
    let xray = false;
    let cssW = 1;
    let cssH = 1;
    let dpr = 1;
    let gridCache = document.createElement('canvas');
    let gridCtx = gridCache.getContext('2d', { alpha: false });
    let lastCapText = '';
    let lastCapTone = '';
    let lastFrameText = '';
    let lastFrameHidden = true;

    const sound = makeSound();

    // Real in-tab AES-256-GCM frames (sync fallback immediately, replaced by real WebCrypto in ~2ms)
    let fromYou = makeFallbackFrame(TEXT_YOU, 0, 1, 41.3);
    let fromSam = makeFallbackFrame(TEXT_SAM, 1, 1, 87.9);

    Promise.all([
      sealRealFrame(TEXT_YOU, 0, 1, 41.3),
      sealRealFrame(TEXT_SAM, 1, 1, 87.9)
    ]).then(function (res) {
      fromYou = res[0];
      fromSam = res[1];
      onUpdate();
    });

    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(function () {
        onUpdate();
      });
    }

    // Live interactive Flip-1-bit state
    const flipState = {
      active: false,
      start: 0,
      duration: 2450,
      byteIdx: 7,
      beforeHex: '00',
      afterHex: '01',
      errorName: 'OperationError',
      realCrypto: false,
      playedImpact: false
    };

    function rebuildGridCache() {
      const pw = Math.max(1, Math.round(cssW * dpr));
      const ph = Math.max(1, Math.round(cssH * dpr));
      if (gridCache.width !== pw || gridCache.height !== ph) {
        gridCache.width = pw;
        gridCache.height = ph;
      }
      gridCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
      gridCtx.fillStyle = P.bg;
      gridCtx.fillRect(0, 0, cssW, cssH);

      const step = 24;
      gridCtx.strokeStyle = P.grid;
      gridCtx.lineWidth = 1;
      gridCtx.beginPath();
      for (let gx = step; gx < cssW; gx += step) {
        const sx = px(gx);
        gridCtx.moveTo(sx, 0);
        gridCtx.lineTo(sx, cssH);
      }
      for (let gy = step; gy < cssH; gy += step) {
        const sy = px(gy);
        gridCtx.moveTo(0, sy);
        gridCtx.lineTo(cssW, sy);
      }
      gridCtx.stroke();

      // Registration crosshairs every 4th cell (96px)
      gridCtx.strokeStyle = P.cross;
      gridCtx.beginPath();
      for (let gx = step * 4; gx < cssW; gx += step * 4) {
        for (let gy = step * 4; gy < cssH; gy += step * 4) {
          const sx = px(gx);
          const sy = px(gy);
          gridCtx.moveTo(sx - 3.5, sy);
          gridCtx.lineTo(sx + 3.5, sy);
          gridCtx.moveTo(sx, sy - 3.5);
          gridCtx.lineTo(sx, sy + 3.5);
        }
      }
      gridCtx.stroke();
    }

    function resize() {
      const rect = stage.getBoundingClientRect();
      cssW = Math.max(1, Math.round(rect.width || window.innerWidth));
      cssH = Math.max(1, Math.round(rect.height || window.innerHeight));
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      const pw = Math.round(cssW * dpr);
      const ph = Math.round(cssH * dpr);
      if (canvas.width !== pw || canvas.height !== ph) {
        canvas.width = pw;
        canvas.height = ph;
      }
      rebuildGridCache();
    }

    function setTheme(mode) {
      const next = mode === 'dark' ? 'dark' : 'light';
      if (next === theme) return;
      theme = next;
      P = PALETTES[theme];
      rebuildGridCache();
    }

    function setXray(on) {
      xray = !!on;
    }

    function flipBit() {
      const raw = fromYou.raw;
      const idx = Math.min(7, raw.length - 1);
      const corrupted = new Uint8Array(raw);
      const before = corrupted[idx];
      corrupted[idx] = before ^ 0x01;
      const after = corrupted[idx];

      flipState.active = true;
      flipState.start = performance.now();
      flipState.byteIdx = idx;
      flipState.beforeHex = hex2(before);
      flipState.afterHex = hex2(after);
      flipState.errorName = 'OperationError';
      flipState.realCrypto = false;
      flipState.playedImpact = false;
      sound.play('packet');

      if (fromYou.key && window.crypto && window.crypto.subtle) {
        crypto.subtle.decrypt(
          { name: 'AES-GCM', iv: fromYou.iv, additionalData: fromYou.aad },
          fromYou.key,
          corrupted
        ).then(function () {
          // AES-GCM should never decrypt a modified frame
          onBitFlipResult({
            rejected: false,
            errorName: 'UnexpectedSuccess',
            byteIdx: idx,
            beforeHex: flipState.beforeHex,
            afterHex: flipState.afterHex,
            realCrypto: true
          });
        }, function (err) {
          flipState.errorName = (err && err.name) ? err.name : 'OperationError';
          flipState.realCrypto = true;
          onBitFlipResult({
            rejected: true,
            errorName: flipState.errorName,
            byteIdx: idx,
            beforeHex: flipState.beforeHex,
            afterHex: flipState.afterHex,
            realCrypto: true
          });
          onUpdate();
        });
      } else {
        onBitFlipResult({
          rejected: true,
          errorName: 'OperationError',
          byteIdx: idx,
          beforeHex: flipState.beforeHex,
          afterHex: flipState.afterHex,
          realCrypto: false
        });
      }
      onUpdate();
      return {
        byteIdx: idx,
        beforeHex: flipState.beforeHex,
        afterHex: flipState.afterHex
      };
    }

    function getFlipProgress(nowMs, clock, tamper) {
      if (!flipState.active) return -1;
      if (tamper || clock < 33.8 || clock > 48.1) {
        flipState.active = false;
        return -1;
      }
      const elapsed = nowMs - flipState.start;
      if (elapsed >= flipState.duration) {
        flipState.active = false;
        return -1;
      }
      const p = clamp(elapsed / flipState.duration, 0, 1);
      if (p >= 0.48 && !flipState.playedImpact) {
        flipState.playedImpact = true;
        sound.play('bad');
      }
      return p;
    }

    function updateDomOverlays(t, tamper, flipP) {
      // Caption badge
      if (captionEl) {
        let text = '';
        let tone = '';
        if (flipP >= 0) {
          text = '1 BIT FLIPPED — 128-BIT GCM AUTH TAG REJECTED PACKET';
          tone = 'r';
        } else {
          const table = tamper ? CAPTIONS_TAMPER : CAPTIONS;
          for (let i = 0; i < table.length; i += 1) {
            if (t >= table[i][0] && t < table[i][1]) {
              text = table[i][2];
              tone = table[i][3];
              break;
            }
          }
        }
        if (text) {
          if (captionEl.hidden) captionEl.hidden = false;
          if (text !== lastCapText) { captionEl.textContent = text; lastCapText = text; }
          if (tone !== lastCapTone) {
            if (tone) captionEl.setAttribute('data-tone', tone);
            else captionEl.removeAttribute('data-tone');
            lastCapTone = tone;
          }
        } else if (!captionEl.hidden) {
          captionEl.hidden = true;
          lastCapText = '';
          lastCapTone = '';
        }
      }

      // X-ray protocol telemetry frame (#benchFrame)
      if (frameEl) {
        const showFrame = xray && t >= 0.4;
        if (!showFrame) {
          if (!lastFrameHidden) { frameEl.hidden = true; lastFrameHidden = true; }
          return;
        }
        let body = '';
        if (flipP >= 0) {
          body = 'VERIFY | AES-256-GCM decrypt(1-bit flip) -> ' + flipState.errorName + '\n' +
            'flip: byte[' + String(flipState.byteIdx).padStart(2, '0') + '] 0x' + flipState.beforeHex +
            ' -> 0x' + flipState.afterHex + ' (^0x01) | packet dropped';
        } else if (t < 10.2) {
          body = 'KEYGEN | X25519 (fallback ECDH P-256)\n' +
            'extractable: false | storage: volatile tab RAM';
        } else if (t < 22.0) {
          body = tamper && t >= 19.3
            ? 'ALERT | MITM key substitution on untrusted relay hop\nhops: YOU <-> EVE and EVE <-> SAM'
            : 'RELAY | slot = SHA-256("eph-v3-slot|" + code)\nttl: 120s RAM-only | transport: WebRTC DataChannel';
        } else if (t < 34.0) {
          body = tamper
            ? 'KDF | Triple-DH -> HKDF-SHA256("eph-v3-root")\nsas: 12/12 blocks diverged | channel: severed'
            : 'KDF | Triple-DH (d1, d2, d3) -> HKDF("eph-v3-root")\nsas: 60 decimal digits | d1..d3 zeroed 0x00';
        } else if (t < 47.9) {
          const activeMsg = t >= 42.6 ? fromSam : fromYou;
          const shortCt = activeMsg.ctB64.length > 34
            ? activeMsg.ctB64.slice(0, 34) + '...'
            : activeMsg.ctB64;
          body = '{"t":"f","c":' + activeMsg.counter + ',"iv":"' + activeMsg.ivB64 + '","ct":"' + shortCt + '"}\n' +
            'AAD: eph-v3|' + activeMsg.dir + '|' + activeMsg.counter +
            ' | ' + activeMsg.size + ' B | H=' + activeMsg.entropy.toFixed(2) + ' bits/B';
        } else {
          body = 'ZEROIZE | Uint8Array.fill(0) on rk, ckS, ckR, mk\n' +
            'peer: RTCPeerConnection.close() | disk written: 0 B';
        }
        if (lastFrameHidden) { frameEl.hidden = false; lastFrameHidden = false; }
        if (body !== lastFrameText) { frameEl.textContent = body; lastFrameText = body; }
      }
    }

    /* ---------- Full-Page 3-Zone Trust-Boundary Schematic (cssW >= 760) ---------- */
    function drawDesktop(t, tamper, idle, flipP) {
      const padX = cssW >= 1080 ? 32 : 20;
      const maxBenchW = Math.min(1200, cssW - padX * 2);
      const safeL = Math.round((cssW - maxBenchW) / 2);
      const safeR = safeL + maxBenchW;
      const safeT = 150;
      const safeB = cssW <= 900 ? cssH - 134 : cssH - 86;
      const safeW = Math.max(560, safeR - safeL);
      const safeH = Math.max(360, safeB - safeT);

      const enclaveW = clamp(Math.round(safeW * 0.275), 184, 320);
      const dmzW = safeW - enclaveW * 2;
      const youX = safeL;
      const dmzX = safeL + enclaveW;
      const samX = safeR - enclaveW;
      const dmzCx = dmzX + dmzW * 0.5;
      const wallL = dmzX + 12;
      const wallR = samX - 12;
      const dmzInL = wallL + 10;
      const dmzInR = wallR - 10;
      const dmzInW = Math.max(120, dmzInR - dmzInL);

      const busY = Math.round(safeT + safeH * 0.44);
      const tapH = clamp(Math.round(safeH * 0.29), 112, 152);
      const tapY = safeB - tapH;
      const tapX = dmzInL;
      const tapW = dmzInW;

      // Global step parameters
      const youAppear = ss(0.2, 1.4, t);
      const entropyProg = ss(0.6, 3.8, t);
      const splitProg = ss(3.8, 7.0, t);
      const youLatch = ss(6.4, 7.4, t);

      const samAppear = ss(14.0, 15.6, t);
      const samLatch = ss(15.6, 16.8, t);
      const relayIn = ss(12.0, 13.0, t);
      const relayOut = ss(19.2, 21.4, t);
      const relayVis = relayIn * (1 - relayOut);
      const iceProg = ss(16.8, 19.3, t);
      const p2pLive = ss(18.6, 19.5, t) * (1 - ss(48.3, 49.6, t));

      const dhProg = ss(22.0, 25.0, t);
      const dhWipe = ss(24.5, 25.6, t);
      const sasVis = ss(24.0, 25.4, t) * (1 - ss(33.2, 34.0, t));
      const scanProg = tamper ? ss(26.2, 28.0, t) : ss(26.2, 31.4, t);
      const verified = !tamper && t >= 31.5 && t < 48.0;
      const mitmActive = tamper && t >= 19.0;
      const mitmExposed = tamper && t >= 27.6;
      const mitmSevered = tamper && t >= 29.8;

      const msg1Ratchet = ss(34.2, 36.6, t);
      const msg1Fly = ss(36.8, 41.0, t);
      const msg1Valid = ss(40.8, 41.6, t);
      const msg2Ratchet = ss(42.2, 43.4, t);
      const msg2Fly = ss(43.2, 46.8, t);
      const msg2Valid = ss(46.6, 47.4, t);

      const burnPulse = ss(48.0, 49.8, t);
      const zeroProg = ss(49.8, 54.2, t);
      const endCardVis = !tamper ? ss(54.5, 56.2, t) : 0;

      // 1. Trust-Boundary Perimeter Walls & Zone Header
      ctx.save();
      ctx.strokeStyle = mitmActive ? P.crimsonMid : P.border;
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(px(wallL), safeT + 14);
      ctx.lineTo(px(wallL), safeB - 4);
      ctx.moveTo(px(wallR), safeT + 14);
      ctx.lineTo(px(wallR), safeB - 4);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.font = '500 9px ' + FONT_MONO;
      ctx.fillStyle = P.muted;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillText('UNTRUSTED WIRE', dmzCx, safeT + 2);

      // Subtle vertical trust boundary ticks
      ctx.save();
      ctx.translate(wallL - 2, safeT + safeH * 0.72);
      ctx.rotate(-Math.PI * 0.5);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      ctx.fillStyle = mitmActive ? P.crimsonText : P.muted;
      ctx.font = '500 8px ' + FONT_MONO;
      ctx.fillText('TRUST BOUNDARY', 0, 0);
      ctx.restore();

      ctx.save();
      ctx.translate(wallR + 2, safeT + safeH * 0.72);
      ctx.rotate(Math.PI * 0.5);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      ctx.fillStyle = mitmActive ? P.crimsonText : P.muted;
      ctx.font = '500 8px ' + FONT_MONO;
      ctx.fillText('TRUST BOUNDARY', 0, 0);
      ctx.restore();
      ctx.restore();

      // 2. Left Enclave (YOU — TAB RAM)
      drawDesktopEnclave({
        side: 'you',
        x: youX, y: safeT, w: enclaveW, h: safeH,
        appear: youAppear,
        ramBytes: RAM_YOU,
        entropyProg: entropyProg,
        splitProg: splitProg,
        latch: youLatch,
        dhProg: dhProg,
        dhWipe: dhWipe,
        verified: verified,
        mitmSevered: mitmSevered,
        msg1Ratchet: msg1Ratchet,
        msg1Fly: msg1Fly,
        msg1Valid: msg1Valid,
        msg2Ratchet: msg2Ratchet,
        msg2Fly: msg2Fly,
        msg2Valid: msg2Valid,
        burnPulse: burnPulse,
        zeroProg: zeroProg,
        endCardVis: endCardVis,
        t: t, tamper: tamper, idle: idle, flipP: flipP
      });

      // 3. Right Enclave (SAM — TAB RAM)
      drawDesktopEnclave({
        side: 'sam',
        x: samX, y: safeT, w: enclaveW, h: safeH,
        appear: samAppear,
        ramBytes: RAM_SAM,
        entropyProg: samAppear,
        splitProg: samLatch,
        latch: samLatch,
        dhProg: dhProg,
        dhWipe: dhWipe,
        verified: verified,
        mitmSevered: mitmSevered,
        msg1Ratchet: msg1Ratchet,
        msg1Fly: msg1Fly,
        msg1Valid: msg1Valid,
        msg2Ratchet: msg2Ratchet,
        msg2Fly: msg2Fly,
        msg2Valid: msg2Valid,
        burnPulse: burnPulse,
        zeroProg: zeroProg,
        endCardVis: endCardVis,
        t: t, tamper: tamper, idle: idle, flipP: flipP
      });

      // 4. Center DMZ Transport Layer: Relay Slot, WebRTC ICE, Direct P2P Bus, MITM Blade
      const relayW = Math.min(dmzInW, 260);
      const relayH = clamp(Math.round(safeH * 0.21), 72, 92);
      const relayX = Math.round(dmzCx - relayW * 0.5);
      const relayY = safeT + 20;

      // Step 1: Sealed invite trace into Relay Slot + Relay Slot card
      if (relayVis > 0.02 && !mitmActive) {
        const evicting = t >= 19.2;
        ctx.save();
        ctx.globalAlpha = relayVis;

        // Orthogonal traces from YOU -> Relay -> SAM
        const traceY = Math.round(relayY + relayH * 0.5);
        ctx.strokeStyle = evicting ? P.amber : P.cobalt;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(youX + enclaveW, traceY);
        ctx.lineTo(relayX, traceY);
        if (samAppear > 0.1) {
          ctx.moveTo(relayX + relayW, traceY);
          ctx.lineTo(mix(relayX + relayW, samX, samAppear), traceY);
        }
        ctx.stroke();

        // Moving sealed invite packet into relay
        if (t >= 10.6 && t <= 13.6) {
          const pk = ss(10.6, 12.6, t);
          const pxPos = mix(youX + enclaveW + 6, relayX - 18, pk);
          drawChip(ctx, pxPos, traceY - 9, 'SEALED INVITE', P, 'cobalt', 'center');
        }

        // Relay Slot Panel
        drawPanel(ctx, relayX, relayY, relayW, relayH, P, {
          rail: P.amber,
          border: evicting ? P.amber : P.amberMid,
          fill: P.surface
        });

        ctx.save();
        ctx.beginPath();
        ctx.rect(relayX + 8, relayY + 4, Math.max(80, relayW - 60), relayH - 8);
        ctx.clip();
        ctx.font = '600 10px ' + FONT_MONO;
        ctx.fillStyle = P.amberText;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        ctx.fillText(evicting ? 'SLOT EVICTED — 0 B' : 'RELAY SLOT — RAM ONLY', relayX + 10, relayY + 10);

        ctx.font = '400 9px ' + FONT_MONO;
        ctx.fillStyle = P.dim;
        const payloadTxt = evicting
          ? '00 00 00 00 00 00 00'
          : '{v:1, iv:' + fromYou.nonceHex.slice(0, 6) + ', ct:' + RELAY_HEX.slice(0, 4).join('') + '}';
        ctx.fillText(payloadTxt, relayX + 10, relayY + 28);

        ctx.font = '400 8.5px ' + FONT_MONO;
        ctx.fillStyle = P.muted;
        ctx.fillText(evicting ? 'RAM RELEASED ON P2P HANDOFF' : 'NO PLAINTEXT — AUTO-EXPIRES', relayX + 10, relayY + relayH - 21);
        ctx.restore();

        // Live 120s TTL Circular Gauge on right of Relay Slot
        const ttlSec = Math.max(0, Math.round(120 - clamp((t - 12.2) * 1.4, 0, 12)));
        const ttlFrac = evicting ? 0 : ttlSec / 120;
        const gx = relayX + relayW - 28;
        const gy = relayY + relayH * 0.5 + 2;
        const gr = 17;
        ctx.strokeStyle = P.borderSubtle;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(gx, gy, gr, 0, Math.PI * 2);
        ctx.stroke();

        if (ttlFrac > 0) {
          ctx.strokeStyle = P.amber;
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.arc(gx, gy, gr, -Math.PI * 0.5, -Math.PI * 0.5 + Math.PI * 2 * ttlFrac);
          ctx.stroke();
        }
        ctx.font = '500 9px ' + FONT_MONO;
        ctx.fillStyle = evicting ? P.muted : P.amberText;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(evicting ? '0s' : (ttlSec + 's'), gx, gy + 0.5);

        ctx.restore();
      }

      // Step 1: WebRTC ICE Probes zipping across center DMZ
      if (iceProg > 0.01 && iceProg < 0.99 && !mitmActive) {
        const y1 = busY - 12;
        const y2 = busY + 12;
        ctx.save();
        ctx.strokeStyle = P.cobaltMid;
        ctx.lineWidth = 1;
        ctx.setLineDash([5, 4]);
        ctx.beginPath();
        ctx.moveTo(youX + enclaveW, px(y1));
        ctx.lineTo(mix(youX + enclaveW, samX, iceProg), px(y1));
        ctx.moveTo(samX, px(y2));
        ctx.lineTo(mix(samX, youX + enclaveW, iceProg), px(y2));
        ctx.stroke();
        ctx.setLineDash([]);
        drawChip(ctx, dmzCx, busY - 28, 'WEBRTC ICE PROBE', P, 'cobalt', 'center');
        ctx.restore();
      }

      // Direct WebRTC P2P Bus (active from t=18.6 to Burn at t=48.3)
      if (p2pLive > 0.01 || burnPulse > 0.01) {
        const retract = ss(48.3, 49.7, t);
        const busLeft = youX + enclaveW;
        const busRight = samX;
        const halfSpan = (busRight - busLeft) * 0.5;
        const activeSpan = halfSpan * (1 - retract);

        ctx.save();
        if (mitmActive) {
          // Split bus into two forged hops routed around the perimeter up into Crimson MITM / EVE blade
          const eveY = safeT + 48;
          const hopCol = mitmSevered ? P.crimsonMid : P.crimson;
          const bladeW = Math.min(dmzInW - 12, 224);
          const bladeH = 56;
          const bladeX = Math.round(dmzCx - bladeW * 0.5);
          const bladeY = safeT + 20;

          ctx.strokeStyle = hopCol;
          ctx.lineWidth = 1.75;
          if (mitmSevered) ctx.setLineDash([4, 4]);
          ctx.beginPath();
          // Left forged hop YOU <-> EVE
          ctx.moveTo(busLeft, px(busY));
          ctx.lineTo(px(wallL + 6), px(busY));
          ctx.lineTo(px(wallL + 6), px(eveY));
          ctx.lineTo(bladeX, px(eveY));
          // Right forged hop EVE <-> SAM
          ctx.moveTo(bladeX + bladeW, px(eveY));
          ctx.lineTo(px(wallR - 6), px(eveY));
          ctx.lineTo(px(wallR - 6), px(busY));
          ctx.lineTo(busRight, px(busY));
          ctx.stroke();
          ctx.setLineDash([]);

          // Terminal pads on both sides
          ctx.fillStyle = hopCol;
          ctx.beginPath();
          ctx.arc(busLeft, busY, 3, 0, Math.PI * 2);
          ctx.arc(busRight, busY, 3, 0, Math.PI * 2);
          ctx.fill();

          // MITM / EVE Interceptor Blade Panel
          drawPanel(ctx, bladeX, bladeY, bladeW, bladeH, P, {
            rail: P.crimson,
            border: P.crimson,
            fill: P.surface,
            fidColor: P.crimsonMid
          });
          ctx.font = '600 10px ' + FONT_MONO;
          ctx.fillStyle = P.crimsonText;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'top';
          ctx.fillText('MITM / EVE — INTERCEPTOR', dmzCx, bladeY + 10);
          ctx.font = '400 9px ' + FONT_MONO;
          ctx.fillStyle = P.dim;
          ctx.fillText(mitmSevered ? 'FORGED HOPS SEVERED' : 'YOU <-> EVE  |  EVE <-> SAM', dmzCx, bladeY + 26);
          ctx.fillStyle = P.crimsonText;
          ctx.fillText('SUBSTITUTED PUBKEYS', dmzCx, bladeY + 40);
        } else if (activeSpan > 2) {
          const lineCol = flipP >= 0 ? P.crimson : (burnPulse > 0.05 ? P.crimson : (verified ? P.cobalt : P.cobalt));
          ctx.strokeStyle = lineCol;
          ctx.lineWidth = 2;
          ctx.beginPath();
          // Left half
          ctx.moveTo(busLeft, px(busY));
          ctx.lineTo(busLeft + activeSpan, px(busY));
          // Right half
          ctx.moveTo(busRight, px(busY));
          ctx.lineTo(busRight - activeSpan, px(busY));
          ctx.stroke();

          // Solder terminal pads on enclave boundaries
          ctx.fillStyle = lineCol;
          ctx.beginPath();
          ctx.arc(busLeft, busY, 3, 0, Math.PI * 2);
          ctx.arc(busRight, busY, 3, 0, Math.PI * 2);
          ctx.fill();

          // Bus label above line when SAS card / end card / flip overlay aren't occupying it
          if (sasVis < 0.2 && endCardVis < 0.2 && flipP < 0) {
            const busLbl = burnPulse > 0.05
              ? 'BURN ROOM — RTC CLOSED'
              : (verified ? 'DIRECT WEBRTC P2P — VERIFIED' : 'DIRECT WEBRTC P2P');
            const busTone = burnPulse > 0.05 ? 'crimson' : (verified ? 'emerald' : 'cobalt');
            drawChip(ctx, dmzCx, busY - 34, busLbl, P, busTone, 'center');
          }
        }
        ctx.restore();

        // Burn sever flash at center
        if (burnPulse > 0.05 && burnPulse < 0.92 && !mitmActive) {
          const gap = 8 + burnPulse * 34;
          ctx.save();
          ctx.strokeStyle = P.crimson;
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(dmzCx - gap, busY - 8); ctx.lineTo(dmzCx - gap, busY + 8);
          ctx.moveTo(dmzCx + gap, busY - 8); ctx.lineTo(dmzCx + gap, busY + 8);
          ctx.stroke();
          ctx.restore();
        }
      }

      // Channel Gate Latch (Steps 1.9..2 and Step 3 indicator)
      if (t >= 19.2 && t < 34.0 && sasVis < 0.85) {
        const gateLbl = mitmSevered ? 'SEVERED — 0 MESSAGES SENT' : (verified ? 'VERIFIED — CHANNEL OPEN' : 'CHANNEL GATE — LOCKED');
        const gateTone = mitmSevered ? 'crimson' : (verified ? 'emerald' : 'neutral');
        drawChip(ctx, dmzCx, busY + 12, gateLbl, P, gateTone, 'center');
      }

      // 5. Bottom DMZ: Hostile Passive Wiretap Probe & Shannon Entropy Oscilloscope
      // Drawn BEFORE Step 2 SAS & Step 3 AEAD packets so the upward probe stem never slices through packets!
      drawDesktopWiretap(ctx, tapX, tapY, tapW, tapH, busY, relayY + relayH, P, {
        t: t, tamper: tamper, idle: idle,
        relayVis: relayVis, p2pLive: p2pLive,
        msg1Fly: msg1Fly, msg2Fly: msg2Fly,
        burnPulse: burnPulse, flipP: flipP,
        fromYou: fromYou, fromSam: fromSam
      });

      // 6. Step 2: 60-Digit SAS Comparator (Desktop) — stays cleanly inside DMZ whenever dmzInW >= 320
      if (sasVis > 0.02) {
        const sasW = dmzInW >= 320
          ? Math.min(dmzInW + 4, 420)
          : clamp(Math.round(dmzW + 8), 260, 320);
        const sasH = mitmActive
          ? clamp(Math.round(tapY - (safeT + 88) - 10), 166, 224)
          : clamp(Math.round(tapY - (safeT + 26) - 14), 192, 246);
        const sasX = Math.round(dmzCx - sasW * 0.5);
        const sasY = mitmActive ? (safeT + 86) : Math.round(safeT + 24 + (tapY - safeT - 36 - sasH) * 0.45);

        ctx.save();
        ctx.globalAlpha = sasVis;
        drawSasComparator(ctx, sasX, sasY, sasW, sasH, P, {
          tamper: tamper,
          scanProg: scanProg,
          verified: verified,
          mitmExposed: mitmExposed,
          mitmSevered: mitmSevered,
          idle: idle,
          compact: sasW < 340
        });
        ctx.restore();
      }

      // 7. Step 3: Real WebCrypto Segmented AEAD Wire Packets + Interactive Flip 1 bit
      if (!tamper && t >= 36.4 && t < 48.0) {
        const pktPad = Math.min(76, Math.round(dmzW * 0.28));
        // Outgoing packet: YOU -> SAM ("Meet me at six")
        if (msg1Fly > 0.01 && msg1Fly < 0.99 && flipP < 0) {
          const pxCenter = mix(youX + enclaveW + pktPad, samX - pktPad, msg1Fly);
          drawAeadPacket(ctx, pxCenter, busY, P, {
            frame: fromYou,
            tampered: false,
            dir: 0
          });
        }
        // Reply packet: SAM -> YOU ("See you there")
        if (msg2Fly > 0.01 && msg2Fly < 0.99 && flipP < 0) {
          const pxCenter = mix(samX - pktPad, youX + enclaveW + pktPad, msg2Fly);
          drawAeadPacket(ctx, pxCenter, busY, P, {
            frame: fromSam,
            tampered: false,
            dir: 1
          });
        }

        // Interactive Flip-1-bit Crimson Tampered Packet
        if (flipP >= 0) {
          if (flipP < 0.50) {
            const flyK = easeOut(ramp(0.10, 0.48, flipP));
            const fx = mix(dmzCx, samX - pktPad, flyK);
            drawAeadPacket(ctx, fx, busY, P, {
              frame: fromYou,
              tampered: true,
              dir: 0
            });
            drawChip(ctx, dmzCx, busY - 36, 'FLIP byte[' + String(flipState.byteIdx).padStart(2, '0') + '] 0x' + flipState.beforeHex + ' -> 0x' + flipState.afterHex, P, 'crimson', 'center');
          } else {
            // Impact flash at SAM boundary
            drawChip(ctx, dmzCx, busY - 32, '128-BIT TAG MISMATCH — PACKET DROPPED', P, 'crimson', 'center');
            drawChip(ctx, dmzCx, busY + 14, 'WebCrypto ' + flipState.errorName + ' (GCM VERIFY FAILED)', P, 'crimson', 'center');
          }
        }
      }

      // 8. Step 4 Final Architectural Ledger Summary (t = 54.5..60)
      if (endCardVis > 0.02) {
        const cardW = Math.min(safeW - 36, Math.max(dmzInW + 44, 380));
        const cardH = 92;
        const cardX = Math.round(dmzCx - cardW * 0.5);
        const cardY = Math.round(safeT + (tapY - safeT - cardH) * 0.48);

        ctx.save();
        ctx.globalAlpha = endCardVis;
        drawPanel(ctx, cardX, cardY, cardW, cardH, P, {
          rail: P.crimson,
          border: P.active,
          fill: P.surface
        });
        ctx.font = '600 11.5px ' + FONT_MONO;
        ctx.fillStyle = P.ink;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('KEYS ZEROED (0x00) — ROOM CLOSED — NO CHAT SAVED', dmzCx, cardY + 36);

        ctx.font = '400 12px ' + FONT_UI;
        ctx.fillStyle = P.muted;
        ctx.fillText('Screenshots and device records stay.', dmzCx, cardY + 62);
        ctx.restore();
      }

      // 9. X-ray Protocol Dissector Callouts (across all 5 acts)
      if (xray) {
        drawDesktopXray(ctx, {
          youX: youX, samX: samX, enclaveW: enclaveW,
          dmzCx: dmzCx, safeT: safeT, safeB: safeB, busY: busY, tapY: tapY
        }, P, t, tamper, flipP);
      }
    }

    function drawDesktopEnclave(s) {
      const isYou = s.side === 'you';
      const x = s.x;
      const y = s.y;
      const w = s.w;
      const h = s.h;
      const t = s.t;
      const standby = s.appear < 0.08;
      const settledZero = s.endCardVis > 0.5;

      if (standby) {
        drawPanel(ctx, x, y, w, h, P, {
          fill: P.wellAlt,
          border: P.border,
          dashed: true,
          fiducials: false,
          alpha: 0.72
        });
        ctx.save();
        ctx.font = '600 11px ' + FONT_MONO;
        ctx.fillStyle = P.muted;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('SAM — TAB RAM', x + w * 0.5, y + h * 0.46);
        ctx.font = '400 10px ' + FONT_MONO;
        ctx.fillText('AWAITING PEER', x + w * 0.5, y + h * 0.52);
        ctx.restore();
        return;
      }

      // Determine top status rail color & header chip
      let rail = P.cobalt;
      let statusTxt = 'ACTIVE';
      let statusTone = 'cobalt';
      const samFlipHit = !isYou && s.flipP >= 0.48;

      if (s.zeroProg > 0.01) {
        rail = P.crimson;
        statusTxt = s.zeroProg >= 0.96 ? '0x00 ZEROED' : 'ZEROING RAM';
        statusTone = 'crimson';
      } else if (s.burnPulse > 0.05) {
        rail = P.crimson;
        statusTxt = 'BURN ROOM';
        statusTone = 'crimson';
      } else if (samFlipHit) {
        rail = P.crimson;
        statusTxt = 'TAG INVALID';
        statusTone = 'crimson';
      } else if (s.mitmSevered) {
        rail = P.crimson;
        statusTxt = 'SEVERED';
        statusTone = 'crimson';
      } else if (s.verified && t >= 34.0) {
        rail = P.emerald;
        statusTxt = 'RATCHET OK';
        statusTone = 'emerald';
      } else if (s.verified) {
        rail = P.emerald;
        statusTxt = 'VERIFIED';
        statusTone = 'emerald';
      } else if (isYou && t < 4.0) {
        statusTxt = 'CSPRNG';
      } else if (t < 10.2) {
        statusTxt = 'KEYPAIR';
      } else if (t < 22.0) {
        statusTxt = isYou ? 'INVITE SEAL' : 'PEER JOIN';
      } else if (t < 34.0) {
        statusTxt = 'TRIPLE-DH';
      }

      drawPanel(ctx, x, y, w, h, P, {
        rail: settledZero ? P.border : rail,
        border: samFlipHit ? P.crimson : (settledZero ? P.border : P.border),
        dashed: settledZero,
        fill: P.surface,
        alpha: s.appear
      });

      ctx.save();
      ctx.globalAlpha = s.appear;

      const pad = 10;
      const innerX = x + pad;
      const innerW = w - pad * 2;

      // Enclave header
      ctx.font = '600 10.5px ' + FONT_MONO;
      ctx.fillStyle = P.ink;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      const headLbl = innerW < 164
        ? (isYou ? 'YOU — RAM' : 'SAM — RAM')
        : (isYou ? 'YOU — TAB RAM' : 'SAM — TAB RAM');
      ctx.fillText(headLbl, innerX, y + 12);

      if (innerW >= 136) {
        drawChip(ctx, x + w - pad, y + 9, statusTxt, P, statusTone, 'right');
      }

      // Header separator
      ctx.strokeStyle = P.borderSubtle;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(innerX, px(y + 32));
      ctx.lineTo(innerX + innerW, px(y + 32));
      ctx.stroke();

      // Vertical zones inside enclave
      const topBayY = y + 40;
      const topBayH = Math.round((h - 54) * 0.30);
      const midBayY = topBayY + topBayH + 10;
      const botBayH = clamp(Math.round((h - 54) * 0.22), 46, 68);
      const botBayY = y + h - botBayH - 10;
      const midBayH = Math.max(70, botBayY - midBayY - 10);

      // --- UPPER BAY: Contextual per step (clipped neatly inside bay) ---
      ctx.save();
      ctx.beginPath();
      ctx.rect(innerX, topBayY, innerW, topBayH);
      ctx.clip();
      if (t < 10.2 && isYou) {
        // Step 0: CSPRNG waveform -> Public Key split card
        drawWell(ctx, innerX, topBayY, innerW, topBayH, P, {
          border: s.splitProg >= 0.55 ? P.cobaltMid : P.borderSubtle
        });
        if (s.splitProg < 0.55) {
          ctx.font = '500 9px ' + FONT_MONO;
          ctx.fillStyle = P.muted;
          ctx.fillText('CSPRNG ENTROPY POOL', innerX + 7, topBayY + 6);
          drawOscilloscope(ctx, innerX + 6, topBayY + 20, innerW - 12, topBayH - 26, P, {
            amp: s.entropyProg * (1 - s.splitProg * 0.5),
            phase: s.idle,
            mode: 'csprng',
            tone: 'cobalt'
          });
        } else {
          ctx.font = '600 9.5px ' + FONT_MONO;
          ctx.fillStyle = P.cobaltText;
          ctx.fillText('PUBLIC KEY (32 B)', innerX + 8, topBayY + 9);
          ctx.font = '400 8.5px ' + FONT_MONO;
          ctx.fillStyle = P.dim;
          ctx.fillText(innerW < 164 ? 'X25519 SHAREABLE' : 'X25519 pub — SHAREABLE', innerX + 8, topBayY + 25);
          ctx.fillStyle = P.cobaltText;
          ctx.fillText(s.ramBytes.slice(0, innerW < 164 ? 4 : 6).join(' '), innerX + 8, topBayY + 41);
        }
      } else if (t < 22.0) {
        // Step 1: Invite sealing / Peer key exchange
        drawWell(ctx, innerX, topBayY, innerW, topBayH, P);
        ctx.font = '600 9.5px ' + FONT_MONO;
        ctx.fillStyle = P.cobaltText;
        ctx.fillText(isYou ? 'INVITE SEALER' : 'PEER HANDSHAKE', innerX + 8, topBayY + 9);
        ctx.font = '400 8.5px ' + FONT_MONO;
        ctx.fillStyle = P.dim;
        ctx.fillText(isYou ? 'SDP + pub -> AES-GCM' : 'FETCH RELAY -> UNSEAL', innerX + 8, topBayY + 26);
        ctx.fillStyle = P.muted;
        ctx.fillText(t >= 18.6 ? 'P2P ROUTE LOCKED' : 'EPHEMERAL SESSION', innerX + 8, topBayY + 43);
      } else if (t < 34.0) {
        // Step 2: Triple-DH -> HKDF -> rk (d1..d3 zeroed after derivation)
        drawWell(ctx, innerX, topBayY, innerW, topBayH, P, {
          border: s.mitmSevered ? P.crimsonMid : (s.verified ? P.emeraldMid : P.borderSubtle)
        });
        ctx.font = '600 9.5px ' + FONT_MONO;
        ctx.fillStyle = s.mitmSevered ? P.crimsonText : (s.verified ? P.emeraldText : P.cobaltText);
        ctx.fillText('TRIPLE-DH -> HKDF', innerX + 8, topBayY + 9);
        ctx.font = '400 8.5px ' + FONT_MONO;
        ctx.fillStyle = s.dhWipe > 0.5 ? P.zeroDim : P.dim;
        ctx.fillText(s.dhWipe > 0.5 ? 'd1 d2 d3: 00 00 00' : 'd1 d2 d3: COMPUTING', innerX + 8, topBayY + 26);
        ctx.fillStyle = s.mitmSevered ? P.crimsonText : P.ink;
        ctx.fillText(s.mitmSevered ? 'rk: ABORTED' : ('rk: ' + s.ramBytes.slice(0, 4).join('')), innerX + 8, topBayY + 43);
      } else if (t < 48.0) {
        // Step 3: Screen message buffer + HMAC Chain-Key Ratchet + GCM Tag verifier
        const hasMsg1 = isYou ? (t >= 34.4) : (s.msg1Valid > 0.5);
        const hasMsg2 = isYou ? (s.msg2Valid > 0.5) : (t >= 42.2);
        drawWell(ctx, innerX, topBayY, innerW, topBayH, P, {
          border: samFlipHit ? P.crimson : (s.msg1Valid > 0.5 && !isYou ? P.emeraldMid : P.borderSubtle)
        });

        ctx.font = '500 8.5px ' + FONT_MONO;
        ctx.fillStyle = samFlipHit ? P.crimsonText : P.muted;
        ctx.fillText(samFlipHit ? 'GCM VERIFIER — REJECTED' : (innerW < 164 ? 'SCREEN + RATCHET' : 'SCREEN BUFFER + RATCHET'), innerX + 7, topBayY + 7);

        // Plaintext messages strictly inside device enclave
        let msgY = topBayY + 23;
        if (hasMsg1) {
          ctx.font = '500 10.5px ' + FONT_UI;
          ctx.fillStyle = P.ink;
          ctx.fillText('"' + TEXT_YOU + '"', innerX + 7, msgY);
          msgY += 16;
        }
        if (hasMsg2) {
          ctx.font = '500 10.5px ' + FONT_UI;
          ctx.fillStyle = P.cobaltText;
          ctx.fillText('"' + TEXT_SAM + '"', innerX + 7, msgY);
          msgY += 16;
        }

        // Ratchet counter / Auth tag status at bottom of upper bay
        const ratY = topBayY + topBayH - 17;
        ctx.font = '500 8.5px ' + FONT_MONO;
        if (samFlipHit) {
          ctx.fillStyle = P.crimsonText;
          ctx.fillText('TAG MISMATCH — DROPPED', innerX + 7, ratY);
        } else if (!isYou && s.msg1Valid > 0.5 && t < 43.2) {
          ctx.fillStyle = P.emeraldText;
          ctx.fillText(innerW < 164 ? 'AUTH TAG VALID' : 'AUTH TAG VALID (128-BIT)', innerX + 7, ratY);
        } else if (isYou && s.msg2Valid > 0.5) {
          ctx.fillStyle = P.emeraldText;
          ctx.fillText('AUTH TAG VALID — ckR n=1', innerX + 7, ratY);
        } else {
          ctx.fillStyle = P.cobaltText;
          const stepN = (isYou ? (s.msg1Ratchet > 0.4 ? 1 : 0) : (s.msg2Ratchet > 0.4 ? 1 : 0));
          ctx.fillText('ckS n=' + stepN + ' | mk0 -> 00', innerX + 7, ratY);
        }
      } else {
        // Step 4: Burn Room & RAM Zeroize header
        drawWell(ctx, innerX, topBayY, innerW, topBayH, P, {
          border: P.crimsonMid
        });
        ctx.font = '600 9.5px ' + FONT_MONO;
        ctx.fillStyle = P.crimsonText;
        ctx.fillText(s.zeroProg >= 0.95 ? 'SESSION PURGED' : 'BURN SIGNAL ACTIVE', innerX + 8, topBayY + 10);
        ctx.font = '400 8.5px ' + FONT_MONO;
        ctx.fillStyle = P.muted;
        ctx.fillText('Uint8Array.fill(0)', innerX + 8, topBayY + 28);
        ctx.fillText(s.zeroProg >= 0.95 ? '0 BYTES SAVED TO DISK' : 'OVERWRITING KEYS...', innerX + 8, topBayY + 44);
      }
      ctx.restore();

      // Step 0 External Circuit Trace from Public Key out to Trust Boundary Port
      if (t < 10.2 && isYou && s.splitProg >= 0.55) {
        const pkIn = ss(4.4, 6.4, t);
        const portY = Math.round(topBayY + topBayH * 0.5);
        ctx.save();
        ctx.strokeStyle = P.cobalt;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(innerX + innerW, px(portY));
        ctx.lineTo(mix(innerX + innerW, x + w + 12, pkIn), px(portY));
        ctx.stroke();
        if (pkIn > 0.8) {
          ctx.fillStyle = P.cobalt;
          ctx.beginPath();
          ctx.arc(x + w + 12, portY, 3, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // --- MIDDLE BAY: Volatile RAM Hex Matrix ---
      ctx.font = '500 8.5px ' + FONT_MONO;
      ctx.fillStyle = s.zeroProg > 0.01 ? P.crimsonText : P.muted;
      ctx.fillText(s.zeroProg > 0.01 ? 'VOLATILE RAM — ZEROING 0x00' : 'VOLATILE RAM REGISTERS', innerX, midBayY - 1);

      const ramRows = midBayH >= 120 ? 5 : 4;
      const ramCols = innerW >= 256 ? 6 : (innerW >= 186 ? 4 : 3);
      const ratchetRow = (t >= 34.2 && t < 48.0) ? (isYou ? 1 : 2) : -1;
      const wipePartial = (t >= 24.8 && t < 48.0) ? 1 : 0; // d1..d3 / mk0 wiped to 00 in row 0
      const ramZero = clamp(s.zeroProg * 1.25, 0, 1);

      drawHexMatrix(ctx, innerX, midBayY + 12, innerW, midBayH - 12, P, s.ramBytes, {
        rows: ramRows,
        cols: ramCols,
        fillProg: s.entropyProg,
        zeroProg: ramZero,
        wipePartial: wipePartial,
        accentRow: ratchetRow
      });

      // --- LOWER BAY: Non-Extractable Private Key Hatched Vault ---
      const vaultZero = ramp(0.75, 1.0, s.zeroProg);
      drawHatchedVault(ctx, innerX, botBayY, innerW, botBayH, P, {
        latch: s.latch,
        zeroed: vaultZero,
        active: !settledZero
      });

      ctx.restore();
    }

    function drawSasComparator(ctx, x, y, w, h, P, o) {
      const cols = o.compact ? 4 : 6;
      const rows = o.compact ? 3 : 2;
      const railCol = o.mitmExposed ? P.crimson : (o.verified ? P.emerald : P.cobalt);

      drawPanel(ctx, x, y, w, h, P, {
        rail: railCol,
        border: o.mitmExposed ? P.crimson : (o.verified ? P.emerald : P.active),
        fill: P.surface
      });

      const pad = 10;
      const innerX = x + pad;
      const innerW = w - pad * 2;

      // Header
      ctx.font = '600 10px ' + FONT_MONO;
      ctx.fillStyle = P.ink;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText(innerW < 310 ? '60-DIGIT SAS' : '60-DIGIT SAFETY CODE', innerX, y + 10);

      const badgeTxt = o.mitmSevered
        ? 'SEVERED — 0 MESSAGES SENT'
        : (o.mitmExposed ? 'MISMATCH — MITM EXPOSED' : (o.verified ? 'VERIFIED — CHANNEL OPEN' : 'COMPARE ON VOICE CALL'));
      const badgeTone = o.mitmExposed ? 'crimson' : (o.verified ? 'emerald' : 'cobalt');
      drawChip(ctx, x + w - pad, y + 7, badgeTxt, P, badgeTone, 'right');

      // Layout: YOUR SCREEN grid, VOICE CALL bar, SAM'S SCREEN grid
      const gridTop = y + 32;
      const voiceH = 26;
      const availH = h - 42 - voiceH;
      const halfGridH = Math.floor(availH * 0.5);
      const voiceY = gridTop + halfGridH + 4;
      const samGridTop = voiceY + voiceH + 4;

      const labelH = 12;
      const cellH = Math.max(17, Math.floor((halfGridH - labelH) / rows));
      const cellW = innerW / cols;
      const checkedCount = o.tamper
        ? (o.mitmExposed ? 12 : Math.floor(o.scanProg * 4))
        : Math.floor(o.scanProg * 12.01);

      // Sub-labels
      ctx.font = '500 8.5px ' + FONT_MONO;
      ctx.fillStyle = P.muted;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText('YOUR SCREEN', innerX, gridTop);
      ctx.fillText("SAM'S SCREEN", innerX, samGridTop);

      // Draw 12 blocks for YOU and SAM
      const samDigits = o.tamper ? FORGED : SAFETY;
      const digitFont = (cellW >= 62 ? '500 11px ' : '500 9.5px ') + FONT_MONO;

      for (let i = 0; i < 12; i += 1) {
        const r = Math.floor(i / cols);
        const c = i % cols;
        const bx = innerX + c * cellW;
        const byYou = gridTop + labelH + r * cellH;
        const bySam = samGridTop + labelH + r * cellH;
        const checked = i < checkedCount;
        const mismatch = o.tamper && o.mitmExposed;

        // Cell backgrounds
        const bgYou = mismatch ? P.crimsonSoft : (checked ? P.emeraldSoft : P.well);
        const bdYou = mismatch ? P.crimsonMid : (checked ? P.emeraldMid : P.borderSubtle);
        const fgYou = mismatch ? P.crimsonText : (checked ? P.emeraldText : P.ink);

        roundRectPath(ctx, bx + 1.5, byYou + 1.5, cellW - 3, cellH - 3, 3);
        ctx.fillStyle = bgYou;
        ctx.fill();
        ctx.strokeStyle = bdYou;
        ctx.lineWidth = 1;
        ctx.stroke();

        roundRectPath(ctx, bx + 1.5, bySam + 1.5, cellW - 3, cellH - 3, 3);
        ctx.fillStyle = bgYou;
        ctx.fill();
        ctx.strokeStyle = bdYou;
        ctx.stroke();

        ctx.font = digitFont;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = fgYou;
        ctx.fillText(SAFETY[i], bx + cellW * 0.5 - (checked && cellW >= 58 ? 4 : 0), byYou + cellH * 0.5 + 0.5);
        ctx.fillText(samDigits[i], bx + cellW * 0.5 - (checked && cellW >= 58 ? 4 : 0), bySam + cellH * 0.5 + 0.5);

        // Crisp checkmark or mismatch X mark + subtle vertical XOR mismatch rail
        if (checked && cellW >= 54) {
          if (mismatch) {
            drawCrossMark(ctx, bx + cellW - 9, bySam + cellH * 0.5, 7, P.crimson);
          } else {
            drawCheckmark(ctx, bx + cellW - 9, bySam + cellH * 0.5, 7, P.emerald);
          }
        }
        if (mismatch && r === rows - 1) {
          ctx.save();
          ctx.strokeStyle = P.crimsonMid;
          ctx.lineWidth = 1;
          ctx.setLineDash([2, 2]);
          const colCx = px(bx + cellW * 0.5);
          ctx.beginPath();
          ctx.moveTo(colCx, gridTop + labelH + rows * cellH);
          ctx.lineTo(colCx, samGridTop + labelH);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.restore();
        }
      }

      // Optical verification cursor sweeping left-to-right
      if (o.scanProg > 0.01 && o.scanProg < 0.99 && !o.mitmExposed) {
        const curX = px(innerX + o.scanProg * innerW);
        ctx.save();
        ctx.strokeStyle = P.cobalt;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(curX, gridTop + labelH);
        ctx.lineTo(curX, samGridTop + labelH + rows * cellH);
        ctx.stroke();
        ctx.restore();
      }

      // VOICE CALL acoustic bar between YOUR SCREEN and SAM'S SCREEN
      drawWell(ctx, innerX, voiceY, innerW, voiceH, P, {
        border: o.mitmExposed ? P.crimsonMid : (o.verified ? P.emeraldMid : P.borderSubtle)
      });
      ctx.font = '600 8.5px ' + FONT_MONO;
      ctx.fillStyle = o.mitmExposed ? P.crimsonText : (o.verified ? P.emeraldText : P.dim);
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(o.mitmExposed ? 'VOICE CALL — MISMATCH' : 'VOICE CALL', innerX + 8, voiceY + voiceH * 0.5 + 0.5);

      const waveStart = innerX + (o.mitmExposed ? 136 : 82);
      const waveW = Math.max(40, innerX + innerW - waveStart - 8);
      drawOscilloscope(ctx, waveStart, voiceY + 3, waveW, voiceH - 6, P, {
        amp: o.mitmSevered ? 0.15 : 0.85,
        phase: o.idle,
        mode: 'voice',
        tone: o.mitmExposed ? 'crimson' : (o.verified ? 'emerald' : 'cobalt')
      });
    }

    function drawAeadPacket(ctx, cx, cy, P, o) {
      const f = o.frame;
      const isBad = !!o.tampered;
      const pw = 148;
      const ph = 28;
      const x = Math.round(cx - pw * 0.5);
      const y = Math.round(cy - ph * 0.5);

      const ivW = 40;
      const tagW = 46;
      const ctW = pw - ivW - tagW;

      ctx.save();
      // Frame outline
      roundRectPath(ctx, x + 0.5, y + 0.5, pw - 1, ph - 1, 4);
      ctx.fillStyle = P.surface;
      ctx.fill();

      // Segment 1: IV 12B
      ctx.fillStyle = P.well;
      ctx.fillRect(x + 1, y + 1, ivW - 1, ph - 2);

      // Segment 2: CT (Cobalt or Crimson)
      ctx.fillStyle = isBad ? P.crimson : P.cobalt;
      ctx.fillRect(x + ivW, y + 1, ctW, ph - 2);

      // Segment 3: TAG 16B (Emerald or Crimson)
      ctx.fillStyle = isBad ? P.crimsonSoft : P.emeraldSoft;
      ctx.fillRect(x + ivW + ctW, y + 1, tagW - 1, ph - 2);

      // Outer border + internal dividers
      roundRectPath(ctx, x + 0.5, y + 0.5, pw - 1, ph - 1, 4);
      ctx.strokeStyle = isBad ? P.crimson : P.active;
      ctx.lineWidth = 1.25;
      ctx.stroke();

      ctx.strokeStyle = isBad ? P.crimson : P.active;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(px(x + ivW), y + 1); ctx.lineTo(px(x + ivW), y + ph - 1);
      ctx.moveTo(px(x + ivW + ctW), y + 1); ctx.lineTo(px(x + ivW + ctW), y + ph - 1);
      ctx.stroke();

      // Segment labels
      ctx.font = '600 8.5px ' + FONT_MONO;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = P.dim;
      ctx.fillText('IV 12B', x + ivW * 0.5, cy + 0.5);

      ctx.fillStyle = P.packetFg;
      ctx.fillText(isBad ? 'CT* ^1b' : ('CT ' + (f.size - 16) + 'B'), x + ivW + ctW * 0.5, cy + 0.5);

      ctx.fillStyle = isBad ? P.crimsonText : P.emeraldText;
      ctx.fillText('TAG 16B', x + ivW + ctW + tagW * 0.5, cy + 0.5);

      // Opaque direction pill cleanly beneath packet so the wiretap stem never slices text
      const dirTxt = o.dir === 0 ? 'dir=0 c=1 ->' : '<- dir=1 c=1';
      ctx.font = '500 8.5px ' + FONT_MONO;
      const dtw = ctx.measureText(dirTxt).width + 10;
      roundRectPath(ctx, Math.round(cx - dtw * 0.5) + 0.5, y + ph + 3.5, Math.round(dtw) - 1, 14, 3);
      ctx.fillStyle = P.surface;
      ctx.fill();
      ctx.strokeStyle = isBad ? P.crimsonMid : P.borderSubtle;
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = isBad ? P.crimsonText : P.cobaltText;
      ctx.fillText(dirTxt, cx, y + ph + 11);
      ctx.restore();
    }

    function fitHexLine(ctx, hexArr, suffix, maxWidth) {
      ctx.font = '400 9.5px ' + FONT_MONO;
      const suf = suffix || '';
      for (let count = Math.min(12, hexArr.length); count >= 4; count -= 1) {
        const candidate = hexArr.slice(0, count).join(' ') + suf;
        if (ctx.measureText(candidate).width <= maxWidth) return candidate;
      }
      return hexArr.slice(0, 4).join(' ') + (suf.length > 14 ? ' — NO KEY' : suf);
    }

    function drawDesktopWiretap(ctx, x, y, w, h, busY, relayBottomY, P, o) {
      const t = o.t;
      const cx = Math.round(x + w * 0.5);
      const relayTap = o.relayVis > 0.1 && !o.tamper;
      const msg1Cap = !o.tamper && t >= 36.8 && t < 43.2;
      const msg2Cap = !o.tamper && t >= 43.2 && t < 48.0;
      const burned = t >= 48.2;
      const activeCap = relayTap || msg1Cap || msg2Cap || o.flipP >= 0;
      const hasWire = activeCap || o.p2pLive > 0.2;

      // Upward probe stem clamping onto the wire (stays retracted as short stub during Step 0 standby)
      ctx.save();
      const clampY = !hasWire ? (y - 16) : (relayTap ? Math.min(busY, relayBottomY + 2) : busY);
      ctx.strokeStyle = o.flipP >= 0 ? P.crimson : (activeCap ? P.cobalt : P.border);
      ctx.lineWidth = 1.25;
      if (!activeCap) ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(px(cx), y);
      ctx.lineTo(px(cx), clampY);
      ctx.stroke();
      ctx.setLineDash([]);

      // Machined tap collar on the wire
      if (hasWire) {
        ctx.fillStyle = o.flipP >= 0 ? P.crimson : (activeCap ? P.cobalt : P.border);
        ctx.fillRect(cx - 5, clampY - 3, 10, 6);
      }
      ctx.restore();

      // Wiretap Probe Instrument Panel
      const railCol = o.flipP >= 0 ? P.crimson : (burned ? P.crimson : (relayTap ? P.amber : (activeCap ? P.cobalt : P.border)));
      drawPanel(ctx, x, y, w, h, P, {
        rail: railCol,
        border: o.flipP >= 0 ? P.crimson : P.border,
        fill: P.surface
      });

      const pad = 10;
      const innerX = x + pad;
      const innerW = w - pad * 2;

      // Header line
      ctx.font = '600 10px ' + FONT_MONO;
      ctx.fillStyle = P.ink;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText(innerW < 235 ? 'NET TAP' : 'NET TAP — PASSIVE', innerX, y + 10);

      let badgeTxt = 'STANDBY';
      let badgeTone = 'neutral';
      let activeFrame = o.fromYou;
      let hexLine = 'WAITING FOR WIRE TRAFFIC';
      let entropyVal = 0;
      const hexMaxW = innerW - 14;

      if (o.flipP >= 0) {
        badgeTxt = '1-BIT TAMPER INJECTED';
        badgeTone = 'crimson';
        const modHex = o.fromYou.hex.slice(0, 12);
        modHex[Math.min(flipState.byteIdx, modHex.length - 1)] = flipState.afterHex;
        hexLine = fitHexLine(ctx, modHex, ' — BIT FLIPPED', hexMaxW);
        entropyVal = o.fromYou.entropy;
      } else if (burned) {
        badgeTxt = 'NO CARRIER';
        badgeTone = 'crimson';
        hexLine = '00 00 00 00 — LINK TERMINATED';
        entropyVal = 0;
      } else if (o.tamper && t >= 29.8) {
        badgeTxt = '0 MESSAGES CAPTURED';
        badgeTone = 'crimson';
        hexLine = 'HANDSHAKE ABORTED BEFORE CHAT';
        entropyVal = 0;
      } else if (msg2Cap) {
        activeFrame = o.fromSam;
        badgeTxt = 'CAPTURED ' + activeFrame.size + ' B';
        badgeTone = 'cobalt';
        hexLine = fitHexLine(ctx, activeFrame.hex, ' — NO KEY, UNREADABLE', hexMaxW);
        entropyVal = activeFrame.entropy;
      } else if (msg1Cap) {
        activeFrame = o.fromYou;
        badgeTxt = 'CAPTURED ' + activeFrame.size + ' B';
        badgeTone = 'cobalt';
        hexLine = fitHexLine(ctx, activeFrame.hex, ' — NO KEY, UNREADABLE', hexMaxW);
        entropyVal = activeFrame.entropy;
      } else if (relayTap) {
        badgeTxt = 'RELAY COPY — CIPHERTEXT';
        badgeTone = 'amber';
        hexLine = fitHexLine(ctx, RELAY_HEX, ' — ENCRYPTED INVITE', hexMaxW);
        entropyVal = o.fromYou.entropy;
      } else if (o.p2pLive > 0.2) {
        badgeTxt = 'ENCRYPTED LINK';
        badgeTone = 'neutral';
        hexLine = 'DTLS-SRTP IDLE — NO PLAINTEXT';
        entropyVal = 0.08;
      }

      drawChip(ctx, x + w - pad, y + 7, badgeTxt, P, badgeTone, 'right');

      // Captured Hex Strip
      const hexY = y + 30;
      drawWell(ctx, innerX, hexY, innerW, 24, P);
      ctx.save();
      ctx.beginPath();
      ctx.rect(innerX + 4, hexY, innerW - 8, 24);
      ctx.clip();
      ctx.font = '400 9.5px ' + FONT_MONO;
      ctx.fillStyle = o.flipP >= 0 ? P.crimsonText : (activeCap ? P.cobaltText : P.muted);
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(hexLine, innerX + 7, hexY + 12.5);
      ctx.restore();

      // Shannon Entropy Oscilloscope Well
      const scopeY = hexY + 30;
      const scopeH = Math.max(36, y + h - scopeY - 10);
      drawWell(ctx, innerX, scopeY, innerW, scopeH, P);

      // Left label + Right numeric readout inside scope (adaptive width so never collides at 1024px)
      ctx.font = '500 8.5px ' + FONT_MONO;
      ctx.fillStyle = P.muted;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText(innerW < 255 ? 'SHANNON ENTROPY' : 'SHANNON ENTROPY OSCILLOSCOPE', innerX + 7, scopeY + 5);

      const entLabel = burned
        ? (innerW < 255 ? '0.00 bits/B' : '0.00 bits/B — FLATLINE')
        : (entropyVal > 1 ? (entropyVal.toFixed(2) + ' bits/B') : '0.00 bits/B');
      ctx.textAlign = 'right';
      ctx.fillStyle = o.flipP >= 0 ? P.crimsonText : (burned ? P.crimsonText : (entropyVal > 1 ? P.cobaltText : P.muted));
      ctx.fillText(entLabel, innerX + innerW - 7, scopeY + 5);

      drawOscilloscope(ctx, innerX + 6, scopeY + 17, innerW - 12, scopeH - 22, P, {
        amp: burned ? 0 : (entropyVal > 1 ? 0.92 : (entropyVal > 0 ? 0.08 : 0)),
        phase: o.idle,
        mode: 'noise',
        tone: o.flipP >= 0 ? 'crimson' : (relayTap ? 'amber' : (burned ? 'crimson' : 'cobalt'))
      });
    }

    function drawDesktopXray(ctx, g, P, t, tamper, flipP) {
      if (flipP >= 0) {
        drawXrayTag(ctx, g.dmzCx, g.busY - 56, 'AES-256-GCM 128-bit GHASH auth verify', P, 'center', 'crimson');
        return;
      }
      if (t < 10.2) {
        drawXrayTag(ctx, g.youX + 10, g.safeT - 10, 'crypto.subtle.generateKey("X25519")', P, 'left');
        drawXrayTag(ctx, g.youX + g.enclaveW - 6, g.safeB - 10, 'extractable: false', P, 'right');
      } else if (t < 22.0) {
        drawXrayTag(ctx, g.dmzCx, g.safeT - 10, 'SHA-256("eph-v3-slot|" + code)', P, 'center');
        if (tamper && t >= 19.2) {
          drawXrayTag(ctx, g.dmzCx, g.busY + 34, 'MITM substitutes pubA / pubB', P, 'center', 'crimson');
        } else {
          drawXrayTag(ctx, g.dmzCx, g.busY - 52, 'ICE / DTLS-SRTP DataChannel', P, 'center');
        }
      } else if (t < 34.0) {
        drawXrayTag(ctx, g.youX + 8, g.safeT - 10, 'Triple-DH -> HKDF("eph-v3-root")', P, 'left');
        drawXrayTag(ctx, g.samX + g.enclaveW - 8, g.safeT - 10, 'SAS = SHA-256(pubA || pubB)', P, 'right', tamper ? 'crimson' : 'cobalt');
      } else if (t < 48.0) {
        drawXrayTag(ctx, g.youX + 8, g.safeT - 10, 'HMAC(ck, 0x01/0x02) ratchet', P, 'left');
        drawXrayTag(ctx, g.dmzCx, g.busY - 58, 'AAD = "eph-v3|" + dir + "|" + c', P, 'center');
        drawXrayTag(ctx, g.samX + g.enclaveW - 8, g.safeT - 10, 'AES-256-GCM 128-bit tag', P, 'right');
      } else {
        drawXrayTag(ctx, g.youX + 8, g.safeT - 10, 'Uint8Array.fill(0)', P, 'left', 'crimson');
        drawXrayTag(ctx, g.samX + g.enclaveW - 8, g.safeT - 10, 'RTCPeerConnection.close()', P, 'right', 'crimson');
      }
    }

    /* ---------- Full-Page Compact Mobile Layout (cssW < 760, tuned for 390x844) ---------- */
    function drawMobile(t, tamper, idle, flipP) {
      const padX = cssW <= 600 ? 12 : 20;
      const safeL = padX;
      const safeR = cssW - padX;
      const safeT = 148;
      const safeB = cssH - 134;
      const safeW = Math.max(260, safeR - safeL);
      const safeH = Math.max(260, safeB - safeT);
      const cx = safeL + safeW * 0.5;

      // Bottom Wiretap + Shannon Entropy strip
      const tapH = clamp(Math.round(safeH * 0.22), 78, 108);
      const tapY = safeB - tapH;
      const mainH = Math.max(120, tapY - safeT - 10);

      const youAppear = ss(0.2, 1.4, t);
      const entropyProg = ss(0.6, 3.8, t);
      const youLatch = ss(6.4, 7.4, t);
      const samAppear = ss(14.0, 15.6, t);
      const samLatch = ss(15.6, 16.8, t);
      const relayVis = ss(12.0, 13.0, t) * (1 - ss(19.2, 21.4, t));
      const p2pLive = ss(18.6, 19.5, t) * (1 - ss(48.3, 49.6, t));
      const sasFocus = ss(22.2, 23.4, t) * (1 - ss(33.2, 34.0, t));
      const scanProg = tamper ? ss(26.2, 28.0, t) : ss(26.2, 31.4, t);
      const verified = !tamper && t >= 31.5 && t < 48.0;
      const mitmActive = tamper && t >= 19.0;
      const mitmExposed = tamper && t >= 27.6;
      const mitmSevered = tamper && t >= 29.8;
      const msg1Fly = ss(36.8, 41.0, t);
      const msg1Valid = ss(40.8, 41.6, t);
      const msg2Fly = ss(43.2, 46.8, t);
      const msg2Valid = ss(46.6, 47.4, t);
      const burnPulse = ss(48.0, 49.8, t);
      const zeroProg = ss(49.8, 54.2, t);
      const endCardVis = !tamper ? ss(54.5, 56.2, t) : 0;

      if (sasFocus > 0.5) {
        // Step 2 Mobile Focus: Full-width 4x3 60-Digit SAS Comparator paired cleanly
        const topBarH = 30;
        drawPanel(ctx, safeL, safeT, safeW, topBarH, P, {
          rail: mitmExposed ? P.crimson : (verified ? P.emerald : P.cobalt),
          border: mitmExposed ? P.crimson : P.border,
          fiducials: false
        });
        ctx.font = '600 9.5px ' + FONT_MONO;
        ctx.textBaseline = 'middle';
        ctx.textAlign = 'left';
        ctx.fillStyle = P.ink;
        ctx.fillText('YOU', safeL + 10, safeT + topBarH * 0.5 + 1);
        ctx.textAlign = 'right';
        ctx.fillText('SAM', safeR - 10, safeT + topBarH * 0.5 + 1);

        const midBadge = mitmSevered
          ? 'MITM — SEVERED'
          : (mitmActive ? 'MITM / EVE INTERCEPT' : (verified ? 'VERIFIED — OPEN' : 'VOICE CALL CHECK'));
        drawChip(ctx, cx, safeT + 7, midBadge, P, mitmActive ? 'crimson' : (verified ? 'emerald' : 'cobalt'), 'center');

        // 4x3 paired SAS card
        const gridY = safeT + topBarH + 8;
        const gridH = Math.max(100, mainH - topBarH - 8);
        drawPanel(ctx, safeL, gridY, safeW, gridH, P, {
          rail: mitmExposed ? P.crimson : (verified ? P.emerald : P.cobalt),
          border: mitmExposed ? P.crimson : (verified ? P.emerald : P.active),
          fiducials: false
        });

        const pad = 8;
        const headerH = 18;
        ctx.font = '600 9px ' + FONT_MONO;
        ctx.fillStyle = P.muted;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        ctx.fillText('YOUR SCREEN / SAM SCREEN (60 DIGITS)', safeL + pad, gridY + 7);

        const cols = 4;
        const rows = 3;
        const innerW = safeW - pad * 2;
        const innerH = gridH - headerH - pad - 4;
        const cw = innerW / cols;
        const ch = innerH / rows;
        const samDigits = tamper ? FORGED : SAFETY;
        const checkedCount = tamper
          ? (mitmExposed ? 12 : Math.floor(scanProg * 4))
          : Math.floor(scanProg * 12.01);

        for (let i = 0; i < 12; i += 1) {
          const r = Math.floor(i / cols);
          const c = i % cols;
          const bx = safeL + pad + c * cw;
          const by = gridY + headerH + 4 + r * ch;
          const checked = i < checkedCount;
          const bad = tamper && mitmExposed;

          roundRectPath(ctx, bx + 1.5, by + 1.5, cw - 3, ch - 3, 3);
          ctx.fillStyle = bad ? P.crimsonSoft : (checked ? P.emeraldSoft : P.well);
          ctx.fill();
          ctx.strokeStyle = bad ? P.crimsonMid : (checked ? P.emeraldMid : P.borderSubtle);
          ctx.lineWidth = 1;
          ctx.stroke();

          ctx.font = '500 10.5px ' + FONT_MONO;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillStyle = bad ? P.crimsonText : (checked ? P.emeraldText : P.ink);
          ctx.fillText(SAFETY[i], bx + cw * 0.5 - 4, by + ch * 0.34);

          ctx.fillStyle = bad ? P.crimsonText : (checked ? P.emeraldText : P.dim);
          ctx.fillText(samDigits[i], bx + cw * 0.5 - 4, by + ch * 0.70);

          if (checked) {
            if (bad) drawCrossMark(ctx, bx + cw - 9, by + ch * 0.5, 6.5, P.crimson);
            else drawCheckmark(ctx, bx + cw - 9, by + ch * 0.5, 6.5, P.emerald);
          }
        }
      } else {
        // Dedicated 32px Top Wire Transport Bar when Relay, MITM, or P2P packet bus is active (zero enclave overlap!)
        const showTransBar = (relayVis > 0.05) || mitmActive || (!tamper && t >= 34.0 && t < 48.0);
        const transH = showTransBar ? 34 : 0;
        const transGap = showTransBar ? 8 : 0;

        if (showTransBar) {
          const barRail = (flipP >= 0 || mitmActive) ? P.crimson : (relayVis > 0.05 ? P.amber : P.cobalt);
          drawPanel(ctx, safeL, safeT, safeW, transH, P, {
            rail: barRail,
            border: (flipP >= 0 || mitmActive) ? P.crimson : P.border,
            fill: P.surface,
            fiducials: false
          });
          const barCy = Math.round(safeT + transH * 0.5 + 1);
          // Bus rail inside transport bar
          ctx.save();
          ctx.strokeStyle = (flipP >= 0 || mitmActive) ? P.crimsonMid : (relayVis > 0.05 ? P.amberMid : P.cobaltMid);
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(safeL + 12, px(barCy));
          ctx.lineTo(safeR - 12, px(barCy));
          ctx.stroke();
          ctx.fillStyle = barRail;
          ctx.beginPath();
          ctx.arc(safeL + 12, barCy, 2.5, 0, Math.PI * 2);
          ctx.arc(safeR - 12, barCy, 2.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();

          if (mitmActive) {
            drawChip(ctx, cx, safeT + 9, 'MITM / EVE INTERCEPTING WIRE', P, 'crimson', 'center');
          } else if (relayVis > 0.05) {
            const evicting = t >= 19.2;
            const ttlSec = Math.max(0, Math.round(120 - clamp((t - 12.2) * 1.4, 0, 12)));
            const rTxt = evicting ? 'RELAY EVICTED — 0 B' : ('RELAY SLOT (RAM) — TTL ' + ttlSec + 's');
            drawChip(ctx, cx, safeT + 9, rTxt, P, 'amber', 'center');
          } else if (flipP >= 0) {
            if (flipP < 0.50) {
              const flyK = easeOut(ramp(0.10, 0.48, flipP));
              const fx = mix(cx, safeR - 58, flyK);
              drawChip(ctx, fx, safeT + 9, 'CT* ^1b -> SAM', P, 'crimson', 'center');
            } else {
              drawChip(ctx, cx, safeT + 9, '128-BIT TAG MISMATCH — DROPPED', P, 'crimson', 'center');
            }
          } else if (msg1Fly > 0.01 && msg1Fly < 0.99) {
            const fx = mix(safeL + 66, safeR - 66, msg1Fly);
            drawChip(ctx, fx, safeT + 9, '[IV][CT ' + (fromYou.size - 16) + 'B][TAG] ->', P, 'cobalt', 'center');
          } else if (msg2Fly > 0.01 && msg2Fly < 0.99) {
            const fx = mix(safeR - 66, safeL + 66, msg2Fly);
            drawChip(ctx, fx, safeT + 9, '<- [IV][CT ' + (fromSam.size - 16) + 'B][TAG]', P, 'cobalt', 'center');
          } else {
            drawChip(ctx, cx, safeT + 9, 'DIRECT WEBRTC P2P — VERIFIED', P, 'emerald', 'center');
          }
        }

        // Compact 2-Column Enclave Layout (YOU left, SAM right) cleanly below transport bar
        const gapW = clamp(Math.round(safeW * 0.05), 14, 30);
        const encW = Math.floor((safeW - gapW) * 0.5);
        const youX = safeL;
        const samX = safeR - encW;
        const encY = safeT + transH + transGap;
        const encH = Math.max(110, mainH - transH - transGap);

        drawMobileEnclave({
          side: 'you', x: youX, y: encY, w: encW, h: encH,
          appear: youAppear, ramBytes: RAM_YOU, entropyProg: entropyProg,
          latch: youLatch, verified: verified, mitmSevered: mitmSevered,
          msg1Valid: msg1Valid, msg2Valid: msg2Valid,
          burnPulse: burnPulse, zeroProg: zeroProg, endCardVis: endCardVis,
          t: t, tamper: tamper, flipP: flipP
        });

        drawMobileEnclave({
          side: 'sam', x: samX, y: encY, w: encW, h: encH,
          appear: samAppear, ramBytes: RAM_SAM, entropyProg: samAppear,
          latch: samLatch, verified: verified, mitmSevered: mitmSevered,
          msg1Valid: msg1Valid, msg2Valid: msg2Valid,
          burnPulse: burnPulse, zeroProg: zeroProg, endCardVis: endCardVis,
          t: t, tamper: tamper, flipP: flipP
        });

        // Step 4 Mobile Ledger Card centered cleanly over safe top area
        if (endCardVis > 0.05) {
          const cardW = safeW - 12;
          const cardH = 74;
          const cardX = Math.round(cx - cardW * 0.5);
          const cardY = Math.round(encY + (encH - cardH) * 0.5);
          ctx.save();
          ctx.globalAlpha = endCardVis;
          drawPanel(ctx, cardX, cardY, cardW, cardH, P, {
            rail: P.crimson,
            border: P.active,
            fill: P.surface
          });
          ctx.font = '600 10px ' + FONT_MONO;
          ctx.fillStyle = P.ink;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('KEYS ZEROED (0x00) — ROOM CLOSED', cx, cardY + 28);
          ctx.font = '400 11px ' + FONT_UI;
          ctx.fillStyle = P.muted;
          ctx.fillText('No chat saved. Screenshots stay.', cx, cardY + 50);
          ctx.restore();
        }
      }

      // Full-Width Bottom Wiretap + Shannon Entropy Strip (Mobile)
      drawMobileWiretap(ctx, safeL, tapY, safeW, tapH, P, {
        t: t, tamper: tamper, idle: idle,
        relayVis: relayVis, p2pLive: p2pLive,
        burnPulse: burnPulse, flipP: flipP,
        fromYou: fromYou, fromSam: fromSam
      });
    }

    function drawMobileEnclave(s) {
      const isYou = s.side === 'you';
      const x = s.x;
      const y = s.y;
      const w = s.w;
      const h = s.h;
      const t = s.t;
      const standby = s.appear < 0.08;
      const settledZero = s.endCardVis > 0.5;
      const samFlipHit = !isYou && s.flipP >= 0.48;

      if (standby) {
        drawPanel(ctx, x, y, w, h, P, {
          fill: P.wellAlt, border: P.border, dashed: true, fiducials: false, alpha: 0.72
        });
        ctx.save();
        ctx.font = '600 10px ' + FONT_MONO;
        ctx.fillStyle = P.muted;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('SAM — RAM', x + w * 0.5, y + h * 0.45);
        ctx.font = '400 9px ' + FONT_MONO;
        ctx.fillText('AWAITING PEER', x + w * 0.5, y + h * 0.56);
        ctx.restore();
        return;
      }

      const rail = (s.zeroProg > 0.01 || s.burnPulse > 0.05 || samFlipHit || s.mitmSevered)
        ? P.crimson
        : (s.verified ? P.emerald : P.cobalt);

      drawPanel(ctx, x, y, w, h, P, {
        rail: settledZero ? P.border : rail,
        border: samFlipHit ? P.crimson : P.border,
        dashed: settledZero,
        fill: P.surface,
        fidLen: 5,
        alpha: s.appear
      });

      ctx.save();
      ctx.globalAlpha = s.appear;
      const pad = 7;
      const innerX = x + pad;
      const innerW = w - pad * 2;

      ctx.font = '600 9.5px ' + FONT_MONO;
      ctx.fillStyle = P.ink;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText(isYou ? 'YOU — RAM' : 'SAM — RAM', innerX, y + 9);

      const statusShort = s.zeroProg >= 0.95
        ? '0x00'
        : (s.zeroProg > 0.01
          ? 'WIPE'
          : (samFlipHit ? 'DROPPED' : (s.verified ? 'OK' : (isYou && t < 4 ? 'RNG' : 'KEY'))));
      ctx.textAlign = 'right';
      ctx.fillStyle = (s.zeroProg > 0.01 || samFlipHit) ? P.crimsonText : (s.verified ? P.emeraldText : P.cobaltText);
      ctx.fillText(statusShort, x + w - pad, y + 9);

      // Step 3 compact message strip at top
      let ramTop = y + 26;
      if (t >= 34.0 && t < 48.0) {
        const msgH = 34;
        drawWell(ctx, innerX, ramTop, innerW, msgH, P, {
          border: samFlipHit ? P.crimson : P.borderSubtle
        });
        ctx.save();
        ctx.beginPath();
        ctx.rect(innerX + 3, ramTop, innerW - 6, msgH);
        ctx.clip();
        ctx.font = '500 9.5px ' + FONT_UI;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        const showText = samFlipHit
          ? 'Tag mismatch'
          : (isYou ? ('"' + TEXT_YOU + '"') : (s.msg1Valid > 0.5 ? ('"' + TEXT_YOU + '"') : 'Verifying...'));
        ctx.fillStyle = samFlipHit ? P.crimsonText : P.ink;
        ctx.fillText(showText, innerX + 5, ramTop + 5);
        ctx.font = '400 8px ' + FONT_MONO;
        ctx.fillStyle = samFlipHit ? P.crimsonText : P.cobaltText;
        ctx.fillText(samFlipHit ? 'OperationError' : (s.msg2Valid > 0.5 && isYou ? 'Reply valid' : 'ckS ratchet n=1'), innerX + 5, ramTop + 20);
        ctx.restore();
        ramTop += msgH + 6;
      }

      const vaultH = 26;
      const vaultY = y + h - vaultH - 7;
      const ramH = Math.max(54, vaultY - ramTop - 6);
      const ramRows = ramH >= 88 ? 4 : 3;

      drawHexMatrix(ctx, innerX, ramTop, innerW, ramH, P, s.ramBytes, {
        rows: ramRows,
        cols: 3,
        compact: true,
        fillProg: s.entropyProg,
        zeroProg: clamp(s.zeroProg * 1.25, 0, 1),
        wipePartial: (t >= 24.8 && t < 48.0) ? 1 : 0,
        accentRow: (t >= 34.2 && t < 48.0) ? 1 : -1
      });

      drawHatchedVault(ctx, innerX, vaultY, innerW, vaultH, P, {
        latch: s.latch,
        zeroed: ramp(0.75, 1.0, s.zeroProg),
        active: !settledZero
      });

      ctx.restore();
    }

    function drawMobileWiretap(ctx, x, y, w, h, P, o) {
      const t = o.t;
      const relayTap = o.relayVis > 0.1 && !o.tamper;
      const msgCap = !o.tamper && t >= 36.8 && t < 48.0;
      const burned = t >= 48.2;
      const activeFrame = t >= 43.2 ? o.fromSam : o.fromYou;

      const rail = o.flipP >= 0 ? P.crimson : (burned ? P.crimson : (relayTap ? P.amber : (msgCap ? P.cobalt : P.border)));
      drawPanel(ctx, x, y, w, h, P, {
        rail: rail,
        border: o.flipP >= 0 ? P.crimson : P.border,
        fill: P.surface,
        fidLen: 5
      });

      const pad = 8;
      const innerX = x + pad;
      const innerW = w - pad * 2;
      const entropyVal = (msgCap || relayTap || o.flipP >= 0) ? activeFrame.entropy : 0;

      ctx.font = '600 9px ' + FONT_MONO;
      ctx.fillStyle = P.ink;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText('NET TAP', innerX, y + 8);

      const statTxt = o.flipP >= 0
        ? '1-BIT FLIPPED — REJECTED'
        : (burned
          ? 'NO CARRIER — 0.00 bits/B'
          : (msgCap
            ? ('CAPTURED ' + activeFrame.size + ' B — ' + entropyVal.toFixed(2) + ' bits/B')
            : (relayTap ? ('RELAY COPY — ' + entropyVal.toFixed(2) + ' bits/B') : 'STANDBY — 0.00 bits/B')));
      ctx.textAlign = 'right';
      ctx.fillStyle = (o.flipP >= 0 || burned) ? P.crimsonText : (relayTap ? P.amberText : (msgCap ? P.cobaltText : P.muted));
      ctx.fillText(statTxt, x + w - pad, y + 8);

      // Left: hex capture well, Right: mini Shannon Entropy Oscilloscope
      const bodyY = y + 24;
      const bodyH = Math.max(28, h - 32);
      const scopeW = Math.round(innerW * 0.36);
      const hexW = innerW - scopeW - 6;

      drawWell(ctx, innerX, bodyY, hexW, bodyH, P);
      ctx.save();
      ctx.beginPath();
      ctx.rect(innerX + 4, bodyY, hexW - 8, bodyH);
      ctx.clip();
      ctx.font = '400 8.5px ' + FONT_MONO;
      ctx.fillStyle = o.flipP >= 0 ? P.crimsonText : ((msgCap || relayTap) ? P.cobaltText : P.muted);
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      const hexTxt = burned
        ? '00 00 00 00 — FLATLINE'
        : (msgCap
          ? activeFrame.hex.slice(0, 8).join(' ')
          : (relayTap ? RELAY_HEX.slice(0, 8).join(' ') : 'NO PLAINTEXT ON WIRE'));
      ctx.fillText(hexTxt, innerX + 6, bodyY + bodyH * 0.5 + 0.5);
      ctx.restore();

      const sx = innerX + hexW + 6;
      drawWell(ctx, sx, bodyY, scopeW, bodyH, P);
      drawOscilloscope(ctx, sx + 4, bodyY + 4, scopeW - 8, bodyH - 8, P, {
        amp: burned ? 0 : (entropyVal > 1 ? 0.90 : 0),
        phase: o.idle,
        mode: 'noise',
        tone: o.flipP >= 0 ? 'crimson' : (relayTap ? 'amber' : (burned ? 'crimson' : 'cobalt'))
      });
    }

    function draw(t, tamper, dt, idle) {
      const clock = clamp(t, 0, END);
      const flipP = getFlipProgress(performance.now(), clock, !!tamper);

      // Blit pre-rendered drafting grid + crosshairs cache
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.drawImage(gridCache, 0, 0);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      if (cssW >= 760) drawDesktop(clock, !!tamper, idle || 0, flipP);
      else drawMobile(clock, !!tamper, idle || 0, flipP);

      updateDomOverlays(clock, !!tamper, flipP);
    }

    resize();

    return {
      draw: draw,
      resize: resize,
      setTheme: setTheme,
      setXray: setXray,
      flipBit: flipBit,
      cues: cues,
      sound: sound,
      settling: function () { return flipState.active; },
      stats: function () {
        return {
          renderer: 'canvas2d',
          theme: theme,
          xray: xray,
          width: cssW,
          height: cssH,
          dpr: dpr,
          realCrypto: fromYou.realCrypto,
          frameSize: fromYou.size,
          entropy: Number(fromYou.entropy.toFixed(2)),
          flipActive: flipState.active
        };
      }
    };
  }

  window.EphemeralBench = {
    TRACK: TRACK,
    END: END,
    TAMPER_END: TAMPER_END,
    STILLS: STILLS,
    createBench: createBench
  };
})();
