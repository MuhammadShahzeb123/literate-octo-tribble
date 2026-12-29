/* "How it works": one continuous 3D shot of a room, from first key to burn.
 * The story is a pure function of the clock, and how.js ties the clock to scrolling, so it runs
 * both ways at any speed. A second, wall-clock time only drives idle motion.
 * The message frames are sealed with real AES-256-GCM in this tab. Nothing is sent or stored.
 * Strict CSP safe: no inline styles beyond dynamic HUD placement, no eval, no network beyond ./vendor/three.min.js.
 */
import * as T from './vendor/three.min.js';

// Where the story is after each step has scrolled past. Pairs of [steps scrolled, clock].
export const TRACK = [
  [-0.6, 0.9], [0, 2.4], [0.3, 4.7], [0.55, 6.2], [0.75, 7.6], [1, 9.6],
  [1.3, 13.4], [1.55, 15.6], [1.8, 18.9], [2, 21.6], [2.2, 25.0], [2.4, 27.0],
  [2.8, 31.2], [3, 33.6], [3.2, 36.0], [3.4, 38.6], [3.62, 40.4], [3.8, 43.0],
  [4, 47.4], [4.2, 49.2], [4.45, 51.4], [4.62, 53.4], [4.76, 55.2], [4.95, 59.5]
];
export const END = 61;
export const TAMPER_END = 35.5;
// The moment that explains each step best. Shown when the animation is paused or motion is reduced.
export const STILLS = [8.9, 14.6, 31.5, 39.5, 59.5];

const SAFETY = ['48291', '07364', '91528', '60417', '32895', '14062', '77319', '85240', '61903', '24581', '93047', '56128'];
const FORGED = ['90316', '52748', '18065', '73921', '40687', '95213', '26450', '61894', '37102', '88539', '05276', '49713'];
const TEXT_YOU = 'Meet me at six';
const TEXT_SAM = 'See you there';
const BEAM_Y = 2.35;
const LOCK_AT = 27.1;
const LOCK_GAP = 0.33;
const BURN = 49;
const SEVER = 30.4;

/* ---------- maths ---------- */
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const mix = (a, b, k) => a + (b - a) * k;
const ramp = (a, b, t) => clamp((t - a) / (b - a));
const ss = (a, b, t) => { const k = ramp(a, b, t); return k * k * (3 - 2 * k); };
const easeIn = (k) => k * k * k;
const easeOut = (k) => 1 - Math.pow(1 - k, 3);
const hump = (a, b, c, d, t) => ss(a, b, t) * (1 - ss(c, d, t));
const hit = (at, t, decay = 5) => (t < at ? 0 : Math.exp(-(t - at) * decay));
const hash = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
const rnd = (n) => hash(n) * 2 - 1;
const lin = (hex) => { const c = new T.Color(hex); return [c.r, c.g, c.b]; };
const blend = (a, b, k, out = [0, 0, 0]) => {
  out[0] = mix(a[0], b[0], k);
  out[1] = mix(a[1], b[1], k);
  out[2] = mix(a[2], b[2], k);
  return out;
};
const times = (c, k, out = [0, 0, 0]) => {
  out[0] = c[0] * k;
  out[1] = c[1] * k;
  out[2] = c[2] * k;
  return out;
};

/* ---------- dual-theme cryptographic palettes (zero yellow) ---------- */
const PALETTES = {
  light: {
    bgHex: '#ffffff',
    bgLin: [1, 1, 1],
    accent: lin('#1254e6'),
    accentDeep: lin('#0b4fd6'),
    cyan: lin('#0284c7'),
    green: lin('#0a7248'),
    red: lin('#c02636'),
    ink: lin('#0f172a'),
    steel: lin('#475569'),
    monoEdge: lin('#64748b'),
    ramBase: lin('#334155'),
    swarmStart: lin('#1e293b'),
    glint: lin('#0b4fd6'),
    reticle: lin('#0f172a'),
    voice: lin('#0f172a'),
    beam: lin('#0b4fd6'),
    shield: lin('#0a7248'),
    tapHead: lin('#eef4ff'),
    tapHex: lin('#60a5fa'),
    tapShut: lin('#64748b'),
    tapLedA: lin('#60a5fa'),
    tapLedB: lin('#34d399'),
    tapLedIdle: lin('#334155'),
    tapCone: lin('#1d4ed8'),
    monoCol: new T.Color('#edf2f7'),
    slabCol: new T.Color('#dbe4ef'),
    backCol: new T.Color('#cbd5e1'),
    steelCol: new T.Color('#94a3b8'),
    hatchCol: new T.Color('#0f172a'),
    lockCol: new T.Color('#1d4ed8'),
    holeCol: new T.Color('#0b1220'),
    keyCol: new T.Color('#334155'),
    kilnCol: new T.Color('#475569'),
    drumCol: new T.Color('#edf2f7'),
    wireCol: new T.Color('#1e3a8a'),
    farBase: lin('#f1f5f9'),
    farEdge: lin('#cbd5e1'),
    cliffLine: lin('#cbd5e1')
  },
  dark: {
    bgHex: '#090c10',
    bgLin: lin('#090c10'),
    accent: lin('#60a5fa'),
    accentDeep: lin('#3b82f6'),
    cyan: lin('#38bdf8'),
    green: lin('#34d399'),
    red: lin('#f26d78'),
    ink: lin('#eef2f7'),
    steel: lin('#8b96a8'),
    monoEdge: lin('#cbd5e1'),
    ramBase: lin('#8b96a8'),
    swarmStart: lin('#eef2f7'),
    glint: lin('#eef2f7'),
    reticle: lin('#eef2f7'),
    voice: lin('#eef2f7'),
    beam: lin('#60a5fa'),
    shield: lin('#34d399'),
    tapHead: lin('#eef4ff'),
    tapHex: lin('#60a5fa'),
    tapShut: lin('#64748b'),
    tapLedA: lin('#60a5fa'),
    tapLedB: lin('#34d399'),
    tapLedIdle: lin('#475569'),
    tapCone: lin('#93c5fd'),
    monoCol: new T.Color('#10151d'),
    slabCol: new T.Color('#0d121a'),
    backCol: new T.Color('#080b10'),
    steelCol: new T.Color('#475569'),
    hatchCol: new T.Color('#020305'),
    lockCol: new T.Color('#2563eb'),
    holeCol: new T.Color('#04070d'),
    keyCol: new T.Color('#e2e8f0'),
    kilnCol: new T.Color('#64748b'),
    drumCol: new T.Color('#0e141f'),
    wireCol: new T.Color('#93c5fd'),
    farBase: lin('#0d121b'),
    farEdge: lin('#253244'),
    cliffLine: lin('#2a3444')
  }
};

/* ---------- real message frames, in the shape the room client sends ---------- */
const hex2 = (b) => b.toString(16).padStart(2, '0');
async function sealFrame(text, dir, counter) {
  const plain = new TextEncoder().encode(JSON.stringify({ t: 'msg', text }));
  const iv = new Uint8Array(12);
  iv[0] = dir;
  new DataView(iv.buffer).setBigUint64(4, BigInt(counter));
  let ct;
  try {
    const key = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt']);
    const additionalData = new TextEncoder().encode('eph-v3|' + dir + '|' + counter);
    ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData }, key, plain));
  } catch (_) {
    ct = crypto.getRandomValues(new Uint8Array(plain.length + 16)); // plain HTTP: no WebCrypto
  }
  return { size: ct.length, hex: Array.from(ct, hex2), nonce: Array.from(iv, hex2) };
}

/* ---------- fast deterministic PRNG for decorative particle layouts ---------- */
function makePrng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* ---------- batched drawing: glyphs, lines, glows ---------- */
const shared = { uRes: { value: new T.Vector2(1, 1) }, uPx: { value: 1 } };

function instanced(max, spec, material) {
  const g = new T.BufferGeometry();
  g.isInstancedBufferGeometry = true;
  g.type = 'InstancedBufferGeometry';
  g.setAttribute('position', new T.Float32BufferAttribute([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0], 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  g.instanceCount = 0;
  const data = {};
  for (const name in spec) {
    const attr = new T.InstancedBufferAttribute(new Float32Array(max * spec[name]), spec[name]);
    attr.setUsage(T.DynamicDrawUsage);
    g.setAttribute(name, attr);
    data[name] = attr;
  }
  const mesh = new T.Mesh(g, material);
  mesh.frustumCulled = false;
  return {
    mesh, data, n: 0, max,
    begin() { this.n = 0; },
    end() {
      g.instanceCount = this.n;
      mesh.visible = this.n > 0;
      for (const name in data) {
        data[name].clearUpdateRanges();
        data[name].addUpdateRange(0, this.n * spec[name]);
        data[name].needsUpdate = true;
      }
    }
  };
}

function makeGlyphAtlas(small, fontPromise) {
  const c = document.createElement('canvas');
  const w = small ? 512 : 1024;
  const h = small ? 384 : 768;
  const cellW = w / 16;
  const cellH = h / 6;
  const fontSize = small ? 42 : 84;
  c.width = w; c.height = h;
  const ctx = c.getContext('2d');
  const paint = () => {
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#fff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '500 ' + fontSize + 'px "IBM Plex Mono", ui-monospace, Menlo, Consolas, monospace';
    for (let i = 0; i < 96; i += 1) {
      ctx.fillText(String.fromCharCode(32 + i), (i % 16) * cellW + cellW * 0.5, Math.floor(i / 16) * cellH + cellH * 0.515);
    }
  };
  paint();
  const tex = new T.CanvasTexture(c);
  tex.anisotropy = small ? 4 : 8;
  if (fontPromise) {
    fontPromise.then((loaded) => {
      if (loaded) { paint(); tex.needsUpdate = true; }
    }).catch(() => {});
  }
  return tex;
}

function makeGlyphs(max, atlasTex) {
  const b = instanced(max, { iPos: 3, iR: 3, iU: 3, iCol: 4, iG: 1 }, new T.ShaderMaterial({
    transparent: true, depthWrite: false, side: T.DoubleSide,
    uniforms: { uMap: { value: atlasTex } },
    vertexShader: `attribute vec3 iPos,iR,iU; attribute vec4 iCol; attribute float iG; varying vec2 vUv; varying vec4 vCol;
      void main(){ vec2 c=vec2(mod(iG,16.),floor(iG/16.)); vUv=vec2((c.x+position.x+.5)/16., 1.-(c.y+.5-position.y)/6.);
      vec3 p=iPos+iR*position.x+iU*position.y; vCol=iCol; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
    fragmentShader: `uniform sampler2D uMap; varying vec2 vUv; varying vec4 vCol;
      void main(){ float a=texture2D(uMap,vUv).a*vCol.a; if(a<.004) discard; gl_FragColor=vec4(vCol.rgb,a); }`
  }));
  b.mesh.renderOrder = 6;
  // size is the cell height; cells are half as wide as they are tall
  b.add = function (code, x, y, z, size, c, a, r, u) {
    if (this.n >= max || a < 0.005 || code <= 32) return;
    const i = this.n++; const d = this.data; const w = size * 0.5;
    d.iPos.setXYZ(i, x, y, z);
    if (r) { d.iR.setXYZ(i, r[0] * w, r[1] * w, r[2] * w); d.iU.setXYZ(i, u[0] * size, u[1] * size, u[2] * size); }
    else { d.iR.setXYZ(i, w, 0, 0); d.iU.setXYZ(i, 0, size, 0); }
    d.iCol.setXYZW(i, c[0], c[1], c[2], a);
    d.iG.setX(i, code - 32);
  };
  b.text = function (s, x, y, z, size, c, a) {
    for (let i = 0; i < s.length; i += 1) this.add(s.charCodeAt(i), x + i * size * 0.48, y, z, size, c, a);
  };
  return b;
}

function makeLines(max) {
  const b = instanced(max, { iA: 3, iB: 3, iCol: 4, iW: 1 }, new T.ShaderMaterial({
    transparent: true, depthWrite: false, blending: T.NormalBlending, side: T.DoubleSide,
    uniforms: shared,
    vertexShader: `attribute vec3 iA,iB; attribute vec4 iCol; attribute float iW; uniform vec2 uRes; uniform float uPx; varying vec4 vCol; varying float vS;
      void main(){ vec4 a=viewMatrix*vec4(iA,1.), b=viewMatrix*vec4(iB,1.); float n=-.12;
        if(a.z>n&&b.z>n){ gl_Position=vec4(2.,2.,2.,1.); return; }
        if(a.z>n) a=mix(b,a,(n-b.z)/(a.z-b.z)); else if(b.z>n) b=mix(a,b,(n-a.z)/(b.z-a.z));
        vec4 ca=projectionMatrix*a, cb=projectionMatrix*b; vec2 d=(cb.xy/cb.w-ca.xy/ca.w)*uRes; float l=length(d); d=l>0.?d/l:vec2(1.,0.);
        vec4 c=position.x<0.?ca:cb; vec2 o=(vec2(-d.y,d.x)*position.y*2.+d*position.x)*iW*uPx;
        c.xy+=o/uRes*2.*c.w; vS=position.y*2.; vCol=iCol; gl_Position=c; }`,
    fragmentShader: `varying vec4 vCol; varying float vS;
      void main(){ float f=1.-abs(vS); gl_FragColor=vec4(vCol.rgb,min(1.,vCol.a*smoothstep(0.,.7,f))); }`
  }));
  b.mesh.renderOrder = 5;
  b.add = function (x0, y0, z0, x1, y1, z1, w, c, a) {
    if (this.n >= max || a < 0.005) return;
    const i = this.n++; const d = this.data;
    d.iA.setXYZ(i, x0, y0, z0); d.iB.setXYZ(i, x1, y1, z1);
    d.iCol.setXYZW(i, c[0], c[1], c[2], a); d.iW.setX(i, w);
  };
  return b;
}

function makeGlows(max) {
  const b = instanced(max, { iPos: 3, iCol: 4, iS: 2 }, new T.ShaderMaterial({
    transparent: true, depthWrite: false, blending: T.NormalBlending,
    uniforms: { uAlphaScale: { value: 0.24 } },
    vertexShader: `attribute vec3 iPos; attribute vec4 iCol; attribute vec2 iS; varying vec2 vP; varying vec4 vCol;
      void main(){ vec4 v=viewMatrix*vec4(iPos,1.); v.xy+=position.xy*iS; vP=position.xy*2.; vCol=iCol; gl_Position=projectionMatrix*v; }`,
    fragmentShader: `uniform float uAlphaScale; varying vec2 vP; varying vec4 vCol;
      void main(){ float d=1.-min(1.,length(vP)); float a=min(1.,vCol.a*uAlphaScale*(d*d*.55+pow(d,7.)*.9)); if(a<.003) discard; gl_FragColor=vec4(vCol.rgb,a); }`
  }));
  b.mesh.renderOrder = 4;
  b.add = function (x, y, z, w, h, c, a) {
    if (this.n >= max || a < 0.004) return;
    const i = this.n++; const d = this.data;
    d.iPos.setXYZ(i, x, y, z); d.iCol.setXYZW(i, c[0], c[1], c[2], a); d.iS.setXY(i, w, h);
  };
  return b;
}

/* ---------- geometry merge with child cleanup ---------- */
function merge(parts, keepOriginals = false) {
  const flat = parts.map((g) => (g.index ? g.toNonIndexed() : g));
  const total = flat.reduce((n, g) => n + g.getAttribute('position').count, 0);
  const pos = new Float32Array(total * 3);
  const nor = new Float32Array(total * 3);
  let o = 0;
  for (let i = 0; i < flat.length; i += 1) {
    const g = flat[i];
    pos.set(g.getAttribute('position').array, o);
    nor.set(g.getAttribute('normal').array, o);
    o += g.getAttribute('position').count * 3;
    if (g !== parts[i]) g.dispose();
    if (!keepOriginals) parts[i].dispose();
  }
  const out = new T.BufferGeometry();
  out.setAttribute('position', new T.BufferAttribute(pos, 3));
  out.setAttribute('normal', new T.BufferAttribute(nor, 3));
  return out;
}

/* ---------- CNC-chamfered octagonal HSM padlock & hardware-token key ---------- */
// Origin: the keyhole in the underside of the lock. The lock sits above it, the key hangs below.
function lockGeometry() {
  const w = 0.5; const h = 0.8; const ch = 0.12;
  const s = new T.Shape();
  s.moveTo(-w + ch, 0);
  s.lineTo(w - ch, 0);
  s.lineTo(w, ch);
  s.lineTo(w, h - ch);
  s.lineTo(w - ch, h);
  s.lineTo(-w + ch, h);
  s.lineTo(-w, h - ch);
  s.lineTo(-w, ch);
  s.closePath();
  const body = new T.ExtrudeGeometry(s, { depth: 0.26, bevelEnabled: true, bevelThickness: 0.045, bevelSize: 0.038, bevelSegments: 1, curveSegments: 1 });
  body.translate(0, 0, -0.13);
  const bow = new T.TorusGeometry(0.3, 0.068, 6, 12, Math.PI);
  bow.translate(0, h + 0.24, 0);
  const legL = new T.CylinderGeometry(0.068, 0.068, 0.3, 6); legL.translate(-0.3, h + 0.1, 0);
  const legR = new T.CylinderGeometry(0.068, 0.068, 0.3, 6); legR.translate(0.3, h + 0.1, 0);
  return merge([body, bow, legL, legR]);
}

function keyholeGeometry() {
  const a = new T.CircleGeometry(0.085, 6); a.rotateZ(Math.PI / 6); a.translate(0, 0.46, 0.18);
  const b = new T.PlaneGeometry(0.065, 0.22); b.translate(0, 0.32, 0.18);
  return merge([a, b]);
}

function keyGeometry() {
  // YubiKey-inspired hardware-token bow with centered cutout
  const bw = 0.23; const y0 = -1.14; const y1 = -0.62; const c = 0.08;
  const bowShape = new T.Shape();
  bowShape.moveTo(-bw + c, y0);
  bowShape.lineTo(bw - c, y0);
  bowShape.lineTo(bw, y0 + c);
  bowShape.lineTo(bw, y1 - c);
  bowShape.lineTo(bw - c, y1);
  bowShape.lineTo(-bw + c, y1);
  bowShape.lineTo(-bw, y1 - c);
  bowShape.lineTo(-bw, y0 + c);
  bowShape.closePath();

  const hw = 0.095; const hy0 = -0.97; const hy1 = -0.79; const hc = 0.03;
  const hole = new T.Shape();
  hole.moveTo(-hw + hc, hy0);
  hole.lineTo(hw - hc, hy0);
  hole.lineTo(hw, hy0 + hc);
  hole.lineTo(hw, hy1 - hc);
  hole.lineTo(hw - hc, hy1);
  hole.lineTo(-hw + hc, hy1);
  hole.lineTo(-hw, hy1 - hc);
  hole.lineTo(-hw, hy0 + hc);
  hole.closePath();
  bowShape.holes.push(hole);

  const bow = new T.ExtrudeGeometry(bowShape, { depth: 0.06, bevelEnabled: true, bevelThickness: 0.014, bevelSize: 0.014, bevelSegments: 1, curveSegments: 1 });
  bow.translate(0, 0, -0.03);
  const blade = new T.BoxGeometry(0.08, 0.88, 0.055);
  blade.translate(0, -0.2, 0);
  const notches = [[0.18, 0.19], [0.04, 0.12], [-0.09, 0.19]].map(([y, l]) => {
    const b = new T.BoxGeometry(l, 0.075, 0.055);
    b.translate(l / 2 + 0.035, y, 0);
    return b;
  });
  return merge([bow, blade, ...notches]);
}

/* ---------- shared particle swarm geometry & instances ---------- */
function makeSwarmGeo(count, spread, surface, keyFrom, seed) {
  const rand = makePrng(seed);
  const a = new Float32Array(count * 3);
  const b = new Float32Array(count * 3);
  const s = new Float32Array(count);
  const isKey = new Float32Array(count);
  const tris = surface ? surface.getAttribute('position') : null;
  const area = [];
  if (tris) {
    const p = tris.array; let sum = 0;
    for (let k = 0; k < p.length; k += 9) {
      const x1 = p[k + 3] - p[k]; const y1 = p[k + 4] - p[k + 1]; const z1 = p[k + 5] - p[k + 2];
      const x2 = p[k + 6] - p[k]; const y2 = p[k + 7] - p[k + 1]; const z2 = p[k + 8] - p[k + 2];
      sum += Math.hypot(y1 * z2 - z1 * y2, z1 * x2 - x1 * z2, x1 * y2 - y1 * x2) * (k / 3 >= keyFrom ? 2.2 : 1);
      area.push(sum);
    }
  }
  const pick = (v) => {
    let lo = 0; let hi = area.length - 1;
    while (lo < hi) { const m = (lo + hi) >> 1; if (area[m] < v) lo = m + 1; else hi = m; }
    return lo;
  };
  for (let i = 0; i < count; i += 1) {
    const th = rand() * Math.PI * 2;
    const cz = rand() * 2 - 1;
    const r = Math.cbrt(rand()) * spread;
    const q = Math.sqrt(1 - cz * cz);
    a.set([q * Math.cos(th) * r, cz * r, q * Math.sin(th) * r], i * 3);
    s[i] = rand();
    if (tris) {
      const k = pick((i + 0.5) / count * area[area.length - 1]) * 3;
      isKey[i] = k >= keyFrom ? 1 : 0;
      let p = hash(i + 11); let v = hash(i + 29);
      if (p + v > 1) { p = 1 - p; v = 1 - v; }
      for (let d = 0; d < 3; d += 1) {
        const P = tris.array[k * 3 + d]; const Q = tris.array[k * 3 + 3 + d]; const R = tris.array[k * 3 + 6 + d];
        b[i * 3 + d] = P + (Q - P) * p + (R - P) * v;
      }
    } else {
      for (let d = 0; d < 3; d += 1) b[i * 3 + d] = (hash(i * 3 + d + 5) - 0.5) * 0.9;
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.BufferAttribute(a, 3));
  g.setAttribute('aB', new T.BufferAttribute(b, 3));
  g.setAttribute('aS', new T.BufferAttribute(s, 1));
  g.setAttribute('aK', new T.BufferAttribute(isKey, 1));
  return g;
}

function makeSwarmMesh(g) {
  const m = new T.Points(g, new T.ShaderMaterial({
    transparent: true, depthWrite: false, blending: T.NormalBlending,
    uniforms: {
      uT: { value: 0 }, uGather: { value: 0 }, uAsh: { value: 0 }, uAlpha: { value: 0 },
      uCol: { value: new T.Color() }, uSize: { value: 1.15 }, uSpin: { value: 0 }, uFold: { value: 0 }, uPx: shared.uPx
    },
    vertexShader: `attribute vec3 aB; attribute float aS,aK; uniform float uT,uGather,uAsh,uSize,uPx,uSpin,uFold; varying float vA;
      mat2 r2(float a){ float c=cos(a),s=sin(a); return mat2(c,-s,s,c); }
      void main(){ float k=clamp(uGather*1.5-aS*.5,0.,1.); float e=k*k*k;
        vec3 n=vec3(sin(uT*.7+aS*40.+position.y*2.),cos(uT*.6+aS*70.+position.z*2.),sin(uT*.5+aS*90.+position.x*2.));
        vec3 p=position+n*.16; p.xz=r2(uT*.12+e*3.2)*p.xz*(1.+.25*sin(3.14159*k));
        vec3 q=aB; q.y-=aK*uFold; q.xz=r2(uSpin)*q.xz; p=mix(p,q,e);
        float h=clamp(uAsh*1.5-aS*.5,0.,1.); p+=normalize(position+.001)*h*(.35+aS*.9)+n*h*.35+vec3(0.,h*h*(.5+aS*1.6),0.);
        vec4 v=viewMatrix*modelMatrix*vec4(p,1.); gl_Position=projectionMatrix*v;
        float tw=.55+.45*sin(uT*(3.+aS*9.)+aS*200.); vA=mix(tw,1.,e)*(1.-h)*(.35+.65*aS);
        gl_PointSize=max(1.4,uSize*uPx*(.6+aS)*11./-v.z); }`,
    fragmentShader: `uniform vec3 uCol; uniform float uAlpha; varying float vA;
      void main(){ float d=length(gl_PointCoord-.5)*2.; float a=smoothstep(1.,.2,d)*vA*uAlpha; if(a<.004) discard; gl_FragColor=vec4(uCol,a); }`
  }));
  m.frustumCulled = false;
  m.renderOrder = 5;
  m.put = function (t, o) {
    const w = this.material.uniforms;
    this.visible = o.alpha > 0.004;
    if (!this.visible) return;
    this.position.set(o.x, o.y, o.z);
    w.uT.value = t; w.uGather.value = o.gather || 0; w.uAsh.value = o.ash || 0;
    w.uAlpha.value = o.alpha; w.uSpin.value = o.spin || 0; w.uFold.value = o.fold || 0;
    w.uCol.value.setRGB(o.color[0], o.color[1], o.color[2]); w.uSize.value = o.size || 1.15;
  };
  return m;
}

/* ---------- camera moves ----------
 * [time, target x in spans, x offset, y, z, azimuth, elevation, half width in spans, + offset, half height, fov] */
const SHOT = [
  [0, -1, 0, 2.4, 1.1, -16, 3, 0, 3.0, 2.7, 34],
  [3.0, -1, 0, 2.4, 1.1, -4, 4, 0, 2.5, 2.3, 34],
  [4.5, -1, 0, 2.5, 1.1, 4, 4, 0, 1.75, 2.0, 34],
  [6.1, -1, 0, 2.2, 1.1, 12, 5, 0, 1.9, 2.3, 34],
  [7.5, -1, 0, 1.25, 1.1, 14, 9, 0, 2.6, 3.6, 34],
  [9.4, -1, 0, 1.25, 1.0, 6, 9, 0, 2.7, 3.6, 34],
  [12.0, 0, 0, 1.55, 0, 0, 9, 1, 2.0, 4.0, 34],
  [13.9, 0, 0, 1.35, 0, -14, 14, 0, 3.4, 3.7, 34],
  [15.6, 0, 0, 1.35, 0, -20, 13, 0, 3.6, 3.8, 34],
  [17.3, 0, 0, 1.35, 0, -6, 8, 1, 1.4, 3.8, 34],
  [19.0, 0, 0, 1.6, 0, 5, 6, 1, 0.9, 3.5, 34],
  [21.8, 0, 0, 1.6, 0, 9, 9, 1, 1.9, 3.9, 34],
  [24.0, 0, 0, BEAM_Y, 0, 86, 1, 0, 1.55, 1.55, 62],
  [25.6, 0, 0, BEAM_Y, 0, 78, 3, 0, 1.6, 1.6, 62],
  [27.1, 0, 0, BEAM_Y, 0, 0, 0, 0, 3.55, 2.55, 34],
  [31.4, 0, 0, BEAM_Y, 0, -5, 1, 0, 3.5, 2.5, 34],
  [33.3, 0, 0, 1.6, 0, -8, 10, 1, 1.9, 3.9, 34],
  [35.0, -1, 0.7, 2.3, 0.6, 14, 5, 0, 2.7, 2.1, 34],
  [37.5, -1, 1.7, 2.3, 0.4, 6, 6, 0, 2.5, 2.0, 34],
  [38.7, 0, 0, 1.95, 0, -20, 17, 0, 2.7, 2.2, 34],
  [40.4, 0, 0, 1.95, 0, -30, 18, 0, 2.5, 2.1, 34],
  [41.4, 1, -0.7, 2.3, 0.5, -10, 5, 0, 2.7, 2.1, 34],
  [43.2, 1, -0.9, 2.3, 0.5, -4, 5, 0, 2.8, 2.1, 34],
  [44.8, 0, 0.3, 2.3, 0.3, 42, 7, 0, 2.6, 2.0, 40],
  [46.0, -1, 0.7, 2.3, 0.5, 8, 5, 0, 2.8, 2.1, 34],
  [48.2, 0, 0, 1.4, 0, 0, 8, 1, 2.0, 4.0, 34],
  [50.2, 0, 0, 1.1, 0, 0, 7, 1, 1.9, 3.9, 34],
  [54, 0, 0, 1.1, 0, 0, 6, 1, 1.7, 3.7, 34],
  [END, 0, 0, 1.1, 0, 0, 6, 1, 1.7, 3.7, 34]
];
const SHOT_TAMPER = SHOT.filter((k) => k[0] < 28).concat([
  [29.6, 0, 0, BEAM_Y, 0, 4, 1, 0, 3.6, 2.6, 34],
  [31.2, 0, 0, 1.7, 0, 0, 8, 1, 1.9, 3.8, 34],
  [TAMPER_END, 0, 0, 1.7, 0, 6, 8, 1, 2.0, 3.9, 34]
]);
const _shot = new Float64Array(11);
function shotAt(keys, t) {
  let i = 0;
  while (i < keys.length - 2 && t >= keys[i + 1][0]) i += 1;
  const a = keys[i]; const b = keys[i + 1]; const k = ss(a[0], b[0], t);
  for (let j = 0; j < 11; j += 1) _shot[j] = mix(a[j], b[j], k);
  return _shot;
}

/* ---------- captions (zero middle dots) ---------- */
const CAPTIONS = [
  [2.0, 4.3, '256-BIT RANDOMNESS FROM YOUR BROWSER', ''],
  [4.6, 6.1, 'KEY PAIR: PUBLIC LOCK AND PRIVATE KEY', ''],
  [6.2, 7.5, 'PRIVATE KEY LOCKED IN TAB RAM', ''],
  [7.6, 9.4, 'SHARE THE LOCK — KEY NEVER LEAVES', 'y'],
  [11.8, 13.5, 'INVITE ENCRYPTED ON YOUR DEVICE', ''],
  [14.0, 16.0, 'RELAY AND WIRE SEE CIPHERTEXT ONLY', 'y'],
  [16.9, 18.9, 'NEGOTIATING DIRECT P2P ROUTE', ''],
  [19.1, 22.1, 'DIRECT P2P LINK — RELAY DISCARDED', 'y'],
  [23.2, 26.4, 'BOTH KEYS HASH TO 60 SAFETY DIGITS', ''],
  [26.8, 31.1, 'COMPARE ALL 60 DIGITS ON A CALL', ''],
  [31.2, 33.8, 'CODES MATCH — NO MIDDLEMAN', 'g'],
  [34.6, 36.0, 'PLAINTEXT ONLY ON YOUR DEVICE', ''],
  [36.0, 37.8, 'SEALED WITH AES-256-GCM AND AUTH TAG', 'y'],
  [38.2, 40.9, 'NETWORK TAP CAPTURES CIPHERTEXT ONLY', 'y'],
  [41.4, 43.0, 'AUTH TAG VALID — DECRYPTED', 'g'],
  [43.6, 45.4, 'RATCHET STEP — NEW KEY AND NONCE', 'y'],
  [48.0, 49.1, 'BURN ROOM TRIGGERED', 'r'],
  [50.0, 52.8, 'ZEROING RAM — KEYS OVERWRITTEN 0x00', 'r']
];
const CAPTIONS_TAMPER = CAPTIONS.filter((c) => c[0] < 19).concat([
  [19.1, 22.1, 'MITM ATTACKER INTERCEPTS THE LINK', 'r'],
  [23.2, 26.4, 'FORGED KEYS PRODUCE DIFFERENT DIGITS', ''],
  [26.8, 28.4, 'COMPARE ALL 60 DIGITS ON A CALL', ''],
  [28.4, 30.4, 'MISMATCH DETECTED — ATTACK EXPOSED', 'r'],
  [30.7, TAMPER_END + 1, 'LINK SEVERED — NO MESSAGE SENT', 'r']
]);

/* ---------- sound: synthesised, off until asked for ---------- */
function makeSound() {
  let ac = null; let out = null; let noise = null;
  function wake() {
    if (!ac) {
      ac = new (window.AudioContext || window.webkitAudioContext)();
      out = ac.createDynamicsCompressor();
      const g = ac.createGain(); g.gain.value = 0.55; out.connect(g).connect(ac.destination);
      noise = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
      const d = noise.getChannelData(0); for (let i = 0; i < d.length; i += 1) d[i] = Math.random() * 2 - 1;
    }
    ac.resume();
  }
  function tone(type, f0, f1, len, vol, attack = 0.005) {
    const o = ac.createOscillator(); const g = ac.createGain(); const n = ac.currentTime;
    o.type = type; o.frequency.setValueAtTime(f0, n); o.frequency.exponentialRampToValueAtTime(f1, n + len);
    g.gain.setValueAtTime(0.0001, n); g.gain.exponentialRampToValueAtTime(vol, n + attack); g.gain.exponentialRampToValueAtTime(0.0001, n + len);
    o.connect(g).connect(out); o.start(n); o.stop(n + len + 0.05);
  }
  function hiss(kind, f0, f1, len, vol, q = 1, attack = 0.01) {
    const s = ac.createBufferSource(); const f = ac.createBiquadFilter(); const g = ac.createGain(); const n = ac.currentTime;
    s.buffer = noise; s.loop = true; f.type = kind; f.Q.value = q;
    f.frequency.setValueAtTime(f0, n); f.frequency.exponentialRampToValueAtTime(f1, n + len);
    g.gain.setValueAtTime(0.0001, n); g.gain.exponentialRampToValueAtTime(vol, n + attack); g.gain.exponentialRampToValueAtTime(0.0001, n + len);
    s.connect(f).connect(g).connect(out); s.start(n); s.stop(n + len + 0.05);
  }
  const fx = {
    swell() { tone('sine', 32, 58, 2.4, 0.7, 1.7); hiss('bandpass', 300, 2600, 2.0, 0.05, 2, 1.6); },
    form() { tone('sine', 72, 38, 0.9, 0.8); tone('sine', 1760, 1755, 1.6, 0.05); },
    slice() { hiss('highpass', 3000, 9000, 0.35, 0.1); },
    slam() { tone('sine', 90, 34, 0.7, 0.9); hiss('lowpass', 900, 120, 0.25, 0.4); },
    scan() { hiss('bandpass', 900, 3400, 0.8, 0.12, 6, 0.1); },
    crackle() { for (let i = 0; i < 9; i += 1) setTimeout(() => hiss('highpass', 2500, 6000, 0.05, 0.12), i * 190 + Math.random() * 90); },
    snap() { tone('sawtooth', 220, 55, 0.35, 0.18); tone('sine', 110, 55, 1.4, 0.5); hiss('highpass', 5000, 1500, 0.12, 0.3); },
    tick() { tone('square', 2600, 1900, 0.035, 0.09, 0.001); hiss('bandpass', 5200, 3800, 0.05, 0.28, 5, 0.001); tone('sine', 170, 90, 0.09, 0.3); },
    good() { tone('sine', 523, 523, 1.3, 0.1); tone('sine', 784, 784, 1.6, 0.08); },
    bad() { tone('sawtooth', 130, 48, 0.9, 0.3); tone('square', 97, 41, 0.9, 0.15); hiss('bandpass', 1800, 300, 0.8, 0.3, 2); },
    kiln() { hiss('bandpass', 500, 4200, 1.2, 0.09, 4, 0.5); tone('triangle', 180, 520, 1.2, 0.08, 0.6); },
    notch() { fx.tick(); },
    whoosh() { hiss('lowpass', 260, 900, 1.9, 0.55, 1, 0.8); tone('sine', 62, 40, 1.9, 0.4, 0.3); },
    pass() { hiss('bandpass', 2200, 300, 0.8, 0.3, 1, 0.25); },
    inhale() { hiss('bandpass', 200, 3800, 0.27, 0.3, 1, 0.24); },
    blast() { tone('sine', 120, 26, 1.6, 1); hiss('lowpass', 5000, 90, 1.5, 0.6); },
    crt() { tone('sine', 88, 24, 0.9, 1); hiss('highpass', 7000, 2500, 0.09, 0.3); tone('sine', 9200, 2400, 0.5, 0.02); }
  };
  return {
    enable() { wake(); },
    suspend() { if (ac) ac.suspend(); },
    resume() { if (ac) ac.resume(); },
    play(name) { if (ac && ac.state === 'running') fx[name](); }
  };
}

function cues(tamper) {
  const c = [[2.4, 'swell'], [4.4, 'form'], [5.5, 'slice'], [7.5, 'slam'], [14, 'scan'], [15.6, 'form'], [17, 'crackle'], [19, 'snap']];
  if (tamper) return c.concat([[LOCK_AT, 'tick'], [28.4, 'bad'], [SEVER, 'blast']]);
  for (let i = 0; i < 12; i += 1) c.push([LOCK_AT + i * LOCK_GAP, 'tick']);
  return c.concat([[31.2, 'good'], [35.9, 'kiln'], [36.0, 'notch'], [38.5, 'whoosh'], [41.2, 'good'], [43.6, 'notch'], [44.4, 'pass'], [BURN, 'inhale'], [BURN + 0.27, 'blast'], [53.4, 'crt']]);
}

/* ---------- final image: dual-theme tone, blueprint X-ray, CRT zeroize collapse ---------- */
const FINISH = {
  uniforms: {
    tDiffuse: { value: null },
    uT: { value: 0 },
    uXray: { value: 0 },
    uSquash: { value: 0 },
    uPinch: { value: 0 },
    uVoid: { value: 0 },
    uAb: { value: 0 },
    uDim: { value: 1 },
    uLight: { value: 1 },
    uGrain: { value: 0 },
    uBg: { value: new T.Vector3(1, 1, 1) },
    uFlash: { value: new T.Vector3() },
    uMid: { value: new T.Vector2(0.5, 0.5) }
  },
  vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float uT,uXray,uSquash,uPinch,uVoid,uAb,uDim,uLight,uGrain; uniform vec2 uMid; uniform vec3 uBg,uFlash; varying vec2 vUv;
    vec3 enc(vec3 c){ c=clamp(c,0.,1.); return mix(c*12.92,1.055*pow(max(c,vec3(.0031308)),vec3(1./2.4))-.055,step(.0031308,c)); }
    float h(vec2 p){ return fract(sin(dot(p,vec2(12.98,78.23)))*43758.5); }
    void main(){
      vec2 p=vUv-uMid;
      float sy=mix(1.,.0035,uSquash), sx=mix(1.,.002,uPinch);
      vec2 q=vec2(p.x/sx,p.y/sy);
      vec2 u=q+uMid;
      vec2 o=q*(uAb*.010);
      vec3 c=vec3(texture2D(tDiffuse,clamp(u+o,0.,1.)).r,texture2D(tDiffuse,clamp(u,0.,1.)).g,texture2D(tDiffuse,clamp(u-o,0.,1.)).b);
      float v=smoothstep(1.08,.36,length(p*vec2(1.,.9)));
      c=mix(uBg,c,mix(v,1.,mix(.48,.92,uLight)));
      c=mix(uBg,c,uDim);
      if(uLight<.5){ c+=uFlash; } else { float rf=max(0.,uFlash.r-uFlash.b); c=mix(c,vec3(.53,.02,.04),clamp(rf*2.1,0.,.32)); }

      // Dual-channel Cryptographic Blueprint X-ray grade: preserves BOTH Protocol Cobalt and Zeroize Crimson
      if(uXray>.001){
        float lum=dot(c,vec3(.299,.587,.114));
        float cool=clamp((c.b-c.r)/max(c.b,.001)*1.4-.3,0.,1.)*smoothstep(.008,.04,c.b);
        float hot=clamp((c.r-c.b)/max(c.r,.001)*1.4-.3,0.,1.)*smoothstep(.008,.04,c.r);
        vec3 xDark=mix(mix(vec3(lum*.92,lum*.97,lum*1.06),vec3(.14,.46,1.)*(lum*1.65),cool),vec3(1.15,.16,.22)*(lum*1.85),hot)*1.12;
        vec3 xLight=mix(mix(vec3(lum),vec3(.04,.26,.82)*mix(.45,1.,lum),cool),vec3(.74,.08,.16)*mix(.45,1.,lum),hot);
        c=mix(c,mix(xDark,xLight,uLight),uXray);
      }

      // CRT zeroize collapse
      if(uSquash>0.){
        vec2 d=max(abs(u-.5)-.5,0.);
        float inside=step(d.x+d.y,.0001);
        if(uLight<.5){
          c=mix(uBg,mix(c,vec3(1.2,.34,.38),pow(uSquash,6.)*.95),inside);
          float gl=exp(-abs(p.y)*mix(20.,95.,uSquash))*exp(-max(abs(p.x)-.5*sx,0.)*38.);
          c+=vec3(.86,.12,.16)*gl*uSquash*uSquash*.85;
          c=max(c,uBg);
        } else {
          vec3 crim=vec3(.527,.019,.037);
          c=mix(uBg,mix(c,crim,pow(uSquash,3.5)*.95),inside);
          float gl=exp(-abs(p.y)*mix(36.,140.,uSquash))*exp(-max(abs(p.x)-.5*sx,0.)*42.);
          c=mix(c,crim,clamp(gl*uSquash*uSquash*1.15,0.,1.));
        }
      }
      c=mix(c,uBg,uVoid);

      // Gate highlight soft-knee to dark mode only so #ffffff stays exact #ffffff
      float m=max(c.r,max(c.g,c.b));
      if(uLight<.5 && m>.8){
        float t=.8+.2*(1.-exp(-(m-.8)*1.6));
        c=mix(c*(t/m),vec3(t),clamp((m-1.)*.16,0.,.6));
      }
      c=enc(c)+(h(vUv+fract(uT))-.5)*uGrain*(1.-uVoid);
      gl_FragColor=vec4(clamp(c,0.,1.),1.);
    }`
};

/* ====================================================================== */
export async function createChamber(stage, hud, initialTheme = 'light') {
  const canvas = stage.querySelector('canvas');
  const small = Math.min(window.innerWidth, window.innerHeight) < 700;
  const renderer = new T.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false });
  renderer.toneMapping = T.NoToneMapping;
  renderer.info.autoReset = false;

  // Non-blocking font load: race IBM Plex Mono against 350 ms so slow networks never stall WebGL init
  const fontPromise = (document.fonts && document.fonts.load)
    ? document.fonts.load('500 84px "IBM Plex Mono"').catch(() => null)
    : Promise.resolve(null);
  const fontWait = Promise.race([fontPromise, new Promise((r) => setTimeout(() => r(null), 350))]);

  const [fromYou, fromSam] = await Promise.all([
    sealFrame(TEXT_YOU, 0, 1),
    sealFrame(TEXT_SAM, 1, 1),
    fontWait
  ]);

  let isLight = initialTheme !== 'dark';
  let P = isLight ? PALETTES.light : PALETTES.dark;

  const scene = new T.Scene();
  scene.background = new T.Color(P.bgHex);
  const camera = new T.PerspectiveCamera(34, 1.6, 0.1, 120);

  /* ---------- crisp 3-point architectural lighting rig (zero PMREM bake stall) ---------- */
  const hemiLight = new T.HemisphereLight(0xffffff, 0xdce6f5, 1.35);
  const keyLight = new T.DirectionalLight(0xffffff, 1.15);
  keyLight.position.set(6, 12, 9);
  const rimLight = new T.DirectionalLight(0xdbeafe, 0.65);
  rimLight.position.set(-8, 6, -10);
  const lampMid = new T.PointLight(0xffffff, 0, 12, 1.4);
  const lampTap = new T.PointLight(0xffffff, 0, 7, 1.6);
  scene.add(hemiLight, keyLight, rimLight, lampMid, lampTap);

  const solids = [];
  const wireMat = new T.MeshBasicMaterial({ color: P.wireCol, wireframe: true, transparent: true, opacity: 0.36, depthWrite: false });
  function solid(geometry, material, parent = scene) {
    const m = new T.Mesh(geometry, material);
    solids.push([m, material]);
    parent.add(m);
    return m;
  }

  const atlasTex = makeGlyphAtlas(small, fontPromise);
  const glyphs = makeGlyphs(2400, atlasTex);
  const lines = makeLines(3200);
  const glows = makeGlows(360);
  scene.add(glows.mesh, lines.mesh, glyphs.mesh);

  /* ---------- single-pass CAD floor: dual-theme grid, analytical contact shadow, cobalt shockwave ---------- */
  const floorMat = new T.ShaderMaterial({
    uniforms: {
      uLit: { value: new T.Vector2() },
      uSpan: { value: 5 },
      uWave: { value: new T.Vector4(0, 0, 0, 0) },
      uPoolY: { value: new T.Vector3() },
      uPoolS: { value: new T.Vector3() },
      uXray: { value: 0 },
      uLight: { value: isLight ? 1 : 0 },
      uBg: { value: new T.Vector3(...P.bgLin) },
      uWaveCol: { value: new T.Vector3(...P.accent) }
    },
    vertexShader: 'varying vec3 vW; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }',
    fragmentShader: `uniform vec2 uLit; uniform float uSpan,uXray,uLight; uniform vec4 uWave; uniform vec3 uPoolY,uPoolS,uBg,uWaveCol; varying vec3 vW;
      float grid(vec2 p,float s){ vec2 q=p/s; vec2 g=abs(fract(q-.5)-.5)/fwidth(q); return 1.-min(min(g.x,g.y),1.); }
      void main(){
        float lit=vW.x<0.?uLit.x:uLit.y;
        float cx=vW.x<0.?-uSpan:uSpan;
        float d=length(vW.xz-vec2(cx,.4));
        float fade=exp(-d*d*.038);
        float gMaj=grid(vW.xz,1.);
        float gMin=grid(vW.xz,.25);
        vec3 pool=vW.x<0.?uPoolY:uPoolS;
        float poolW=exp(-d*d*.55);
        float w=length(vW.xz-vec2(uWave.x,1.15))-uWave.y;
        float ring=uWave.z*exp(-w*w*26.);
        vec3 c;
        if(uLight>.5){
          c=mix(uBg,vec3(.955,.966,.984),fade*lit);
          vec3 lineCol=mix(vec3(.78,.83,.90),vec3(.70,.78,.92),uXray);
          float gA=clamp((gMaj*.55+gMin*.18)*fade*lit,0.,1.);
          c=mix(c,lineCol,gA);
          // Soft analytical contact shadow directly beneath the ceramic monolith
          vec2 md=abs(vW.xz-vec2(cx,-.3))-vec2(1.06,.34);
          float sh=exp(-length(max(md,0.))*3.4);
          c*=mix(1.,.86,sh*lit*(1.-uXray*.5));
          float pLen=min(1.,length(pool)*poolW*.24);
          if(pLen>.001) c=mix(c,pool/max(length(pool),.001),pLen);
          c=mix(c,uWaveCol,clamp(ring*.85,0.,1.));
        } else {
          c=uBg+vec3(.004,.006,.010)*lit+vec3(.026,.038,.056)*(gMaj*.55+gMin*.15)*fade*lit;
          c+=pool*poolW*.18;
          c+=uWaveCol*ring*1.1;
        }
        gl_FragColor=vec4(c,1.);
      }`
  });

  /* ---------- shared geometries for lock, key, hole, monolith, swarm ---------- */
  const lockShape = lockGeometry();
  const keyShape = keyGeometry();
  const holeShape = keyholeGeometry();
  const pairShape = merge([lockShape, keyShape], true);
  const sharedSwarmGeo = makeSwarmGeo(small ? 1500 : 3400, 2.5, pairShape, lockShape.getAttribute('position').count, 424242);
  pairShape.dispose();

  const monoBevel = new T.Shape();
  monoBevel.moveTo(-1, -2.1); monoBevel.lineTo(1, -2.1); monoBevel.lineTo(1, 2.1); monoBevel.lineTo(-1, 2.1); monoBevel.closePath();
  const monoGeo = new T.ExtrudeGeometry(monoBevel, { depth: 0.5, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 1, curveSegments: 1 });
  monoGeo.translate(0, 2.35, -0.55);
  const shutterGeo = new T.BoxGeometry(0.62, 0.032, 1.0);
  const hatchGeo = new T.PlaneGeometry(1.1, 0.96);

  /* ---------- the two sides ---------- */
  function buildSide(sign) {
    const g = new T.Group();
    scene.add(g);
    const W = 12;
    const hidden = [];

    const floor = new T.Mesh(new T.PlaneGeometry(W, 7.7), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.set((W / 2 - 2) * sign, 0.002, -2.15);
    g.add(floor); hidden.push(floor);

    // Merge deck slab + 2 vault side pillars into 1 geometry
    const slabMat = new T.MeshStandardMaterial({ color: P.slabCol.clone(), metalness: 0.12, roughness: 0.48 });
    const slabParts = [new T.BoxGeometry(W, 0.2, 7.7)];
    slabParts[0].translate((W / 2 - 2) * sign, -0.1, -2.15);
    [-1.94, 1.94].forEach((px) => {
      const p = new T.BoxGeometry(0.1, 2, 1.0);
      p.translate(px * sign, -1.2, 1.2);
      slabParts.push(p);
    });
    hidden.push(solid(merge(slabParts), slabMat, g));

    // Merge vault back wall + bottom shelf into 1 geometry
    const backMat = new T.MeshStandardMaterial({ color: P.backCol.clone(), metalness: 0.1, roughness: 0.62 });
    const backWall = new T.BoxGeometry(W, 2, 0.1); backWall.translate((W / 2 - 2) * sign, -1.2, 0.7);
    const shelf = new T.BoxGeometry(W, 0.12, 1.02); shelf.translate((W / 2 - 2) * sign, -2.2, 1.19);
    hidden.push(solid(merge([backWall, shelf]), backMat, g));

    // Architectural cliff beneath vault, fading smoothly into theme background
    const cliff = new T.Mesh(new T.BoxGeometry(W, 12, 7.7), new T.ShaderMaterial({
      uniforms: {
        uLit: { value: 0 },
        uTap: { value: 0 },
        uLight: { value: isLight ? 1 : 0 },
        uBg: { value: new T.Vector3(...P.bgLin) },
        uLineCol: { value: new T.Vector3(...P.cliffLine) }
      },
      vertexShader: 'varying vec3 vW,vN; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; vN=normalize(mat3(modelMatrix)*normal); gl_Position=projectionMatrix*viewMatrix*w; }',
      fragmentShader: `uniform float uLit,uTap,uLight; uniform vec3 uBg,uLineCol; varying vec3 vW,vN;
        float ln(float x){ float g=abs(fract(x-.5)-.5)/fwidth(x); return 1.-min(g,1.); }
        void main(){
          float f=exp((vW.y+2.2)*.42);
          float side=abs(vN.x);
          float u=side>.5?vW.z:vW.x;
          float l=ln(vW.y*1.6)*.55+ln(u*.8)*.25;
          vec3 c;
          if(uLight>.5){
            c=mix(uBg,uLineCol,clamp((l*.35+.08)*f*uLit,0.,1.));
            c=mix(c,vec3(.74,.82,.95),clamp(uTap*side*exp(-abs(vW.y+2.4)*.8)*(.22+l*.35),0.,1.));
          } else {
            c=uBg+uLineCol*l*f*uLit*.85;
            c+=vec3(.045,.07,.12)*uTap*side*exp(-abs(vW.y+2.4)*.8)*(.3+l);
          }
          gl_FragColor=vec4(c,1.);
        }`
    }));
    cliff.position.set((W / 2 - 2) * sign, -8.26, -2.15);
    g.add(cliff); hidden.push(cliff);

    const mono = new T.Group(); g.add(mono);
    const mat = new T.MeshStandardMaterial({ color: P.monoCol.clone(), metalness: 0.08, roughness: 0.42 });
    solid(monoGeo, mat, mono);

    const steel = new T.MeshStandardMaterial({ color: P.steelCol.clone(), metalness: 0.45, roughness: 0.36 });
    const shutters = [-1, 1].map((k) => {
      const m = solid(shutterGeo, steel, g);
      m.userData.k = k;
      hidden.push(m);
      return m;
    });
    const hatchMat = new T.MeshBasicMaterial({ color: P.hatchCol.clone() });
    const hatch = new T.Mesh(hatchGeo, hatchMat);
    hatch.rotation.x = -Math.PI / 2; hatch.position.set(0, 0.006, 1.15);
    g.add(hatch); hidden.push(hatch);

    const lockMat = new T.MeshStandardMaterial({ color: P.lockCol.clone(), metalness: 0.42, roughness: 0.32 });
    const lock = solid(lockShape, lockMat, g);
    const holeMat = new T.MeshBasicMaterial({ color: P.holeCol.clone() });
    const hole = new T.Mesh(holeShape, holeMat); lock.add(hole);
    const keyMat = new T.MeshStandardMaterial({ color: P.keyCol.clone(), metalness: 0.62, roughness: 0.28 });
    const key = solid(keyShape, keyMat, g);
    const swarm = makeSwarmMesh(sharedSwarmGeo);
    g.add(swarm);
    const ram = crypto.getRandomValues(new Uint8Array(48));
    return { sign, g, mono, mat, slab: slabMat, back: backMat, steel, hatchMat, holeMat, cliff, shutters, lock, key, skin: [lockMat, keyMat], swarm, hidden, ram };
  }
  const you = buildSide(-1);
  const sam = buildSide(1);

  /* ---------- far field: 14 clean architectural horizon silhouettes ---------- */
  const far = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), new T.ShaderMaterial({
    uniforms: {
      uLit: { value: 0 },
      uBg: { value: new T.Vector3(...P.bgLin) },
      uBase: { value: new T.Vector3(...P.farBase) },
      uEdge: { value: new T.Vector3(...P.farEdge) }
    },
    vertexShader: 'varying float vY; varying vec3 vP; void main(){ vP=position; vec4 w=modelMatrix*instanceMatrix*vec4(position,1.); vY=w.y; gl_Position=projectionMatrix*viewMatrix*w; }',
    fragmentShader: `uniform float uLit; uniform vec3 uBg,uBase,uEdge; varying float vY; varying vec3 vP;
      void main(){ float e=smoothstep(.46,.5,abs(vP.x)); float f=smoothstep(-6.,2.5,vY)*(1.-smoothstep(4.,9.5,vY));
        vec3 col=mix(uBase,uEdge,e*.85); gl_FragColor=vec4(mix(uBg,col,f*uLit),1.); }`
  }), 14);
  {
    const m = new T.Matrix4();
    for (let i = 0; i < 14; i += 1) {
      const x = (i - 6.5) * 4.8 + rnd(i) * 1.4;
      const z = -14 - hash(i + 7) * 14;
      const h = 7 + hash(i + 50) * 8;
      m.makeScale(1.2 + hash(i + 9) * 1.3, h, 0.6);
      m.setPosition(x, h / 2 - 6, z);
      far.setMatrixAt(i, m);
    }
  }
  far.frustumCulled = false;
  scene.add(far);

  /* ---------- the tap: always dark carbon-obsidian sniffer appliance ---------- */
  const tap = new T.Group(); scene.add(tap);
  const TW = 3.1; const TH = 1.62;
  const leds = [];
  {
    const shell = new T.MeshStandardMaterial({ color: 0x0c1220, metalness: 0.48, roughness: 0.34 });
    const trim = new T.MeshStandardMaterial({ color: 0x334155, metalness: 0.72, roughness: 0.28 });
    const chassis = new T.BoxGeometry(TW + 0.3, 2.9, 0.9); chassis.translate(0, -0.42, -0.5);
    solid(chassis, shell, tap);

    // Merge 4 trim bars + 6-sided optical probe emitter into 1 mesh
    const trimParts = [];
    [-1, 1].forEach((k) => { const r = new T.BoxGeometry(0.07, 2.96, 0.96); r.translate(k * (TW / 2 + 0.17), -0.42, -0.48); trimParts.push(r); });
    const topBar = new T.BoxGeometry(TW + 0.3, 0.05, 0.1); topBar.translate(0, 1.03, -0.04); trimParts.push(topBar);
    const botBar = new T.BoxGeometry(TW + 0.3, 0.05, 0.1); botBar.translate(0, -0.78, -0.04); trimParts.push(botBar);
    const mast = new T.CylinderGeometry(0.1, 0.16, 0.2, 6); mast.translate(0, 1.14, -0.45); trimParts.push(mast);
    solid(merge(trimParts), trim, tap);

    const glassFront = new T.Mesh(new T.PlaneGeometry(TW, TH), new T.MeshBasicMaterial({ color: 0x070b14 }));
    glassFront.position.set(0, 0.13, -0.045); tap.add(glassFront);

    // 8 wider fiber-tap blades merged into 1 geometry + 8 calm telemetry LEDs
    const portMat = new T.MeshStandardMaterial({ color: 0x050810, roughness: 0.65, metalness: 0.3 });
    const bladeParts = [];
    for (let i = 0; i < 8; i += 1) {
      const x = (i - 3.5) * 0.355;
      const blade = new T.BoxGeometry(0.24, 0.18, 0.035);
      blade.translate(x, -1.08, -0.045);
      bladeParts.push(blade);
      leds.push([x, -1.27]);
    }
    solid(merge(bladeParts), portMat, tap);
  }

  const _coneDir = new T.Vector3();
  const _upY = new T.Vector3(0, 1, 0);
  const cone = (() => {
    const g = new T.CylinderGeometry(0.42, 0.1, 1, 16, 1, true); g.translate(0, 0.5, 0);
    const m = new T.Mesh(g, new T.ShaderMaterial({
      transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.NormalBlending,
      uniforms: { uA: { value: 0 }, uT: { value: 0 }, uCol: { value: new T.Color().setRGB(...P.tapCone) } },
      vertexShader: 'varying vec2 vUv; varying vec3 vN,vV; void main(){ vUv=uv; vec4 v=modelViewMatrix*vec4(position,1.); vN=normalize(normalMatrix*normal); vV=normalize(-v.xyz); gl_Position=projectionMatrix*v; }',
      fragmentShader: 'uniform float uA,uT; uniform vec3 uCol; varying vec2 vUv; varying vec3 vN,vV; void main(){ float f=pow(abs(dot(normalize(vN),vV)),2.4); float s=.85+.15*sin(vUv.y*60.-uT*22.); gl_FragColor=vec4(uCol,min(1.,f*s*uA*(1.-vUv.y*.75))); }'
    }));
    m.frustumCulled = false; m.renderOrder = 3; scene.add(m);
    m.aim = function (a, b, w, alpha, t) {
      this.visible = alpha > 0.004; if (!this.visible) return;
      _coneDir.subVectors(b, a);
      const l = _coneDir.length();
      if (l < 0.0001) { this.visible = false; return; }
      this.position.copy(a);
      this.quaternion.setFromUnitVectors(_upY, _coneDir.divideScalar(l));
      this.scale.set(w, l, w);
      this.material.uniforms.uA.value = alpha;
      this.material.uniforms.uT.value = t;
    };
    return m;
  })();

  /* ---------- optical fiber beam & verified emerald hex shield ---------- */
  const tube = (r, seg, frag, uniforms) => {
    const g = new T.CylinderGeometry(r, r, 1, seg, 1, true); g.rotateZ(-Math.PI / 2);
    const m = new T.Mesh(g, new T.ShaderMaterial({
      transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.NormalBlending, uniforms,
      vertexShader: 'varying vec2 vUv; varying vec3 vN,vV; varying float vX; void main(){ vUv=uv; vec4 w=modelMatrix*vec4(position,1.); vX=w.x; vec4 v=viewMatrix*w; vN=normalize(normalMatrix*normal); vV=normalize(-v.xyz); gl_Position=projectionMatrix*v; }',
      fragmentShader: 'varying vec2 vUv; varying vec3 vN,vV; varying float vX;' + frag
    }));
    m.frustumCulled = false; m.renderOrder = 3; scene.add(m); return m;
  };
  const beam = tube(0.13, 18, `uniform vec3 uCol; uniform float uA,uT,uLight;
    void main(){
      float f=abs(dot(normalize(vN),vV));
      float n=.78+.22*sin(vX*9.-uT*30.)*sin(vX*3.1+uT*11.);
      vec3 col=mix(uCol*(1.+pow(f,8.)*1.3),mix(uCol,vec3(.92,.96,1.),pow(f,5.)*.72),uLight);
      float al=mix(pow(f,2.4)*n*uA,smoothstep(.08,.56,f)*(.75+.25*n)*min(1.,uA*1.45),uLight);
      gl_FragColor=vec4(col,al);
    }`, { uCol: { value: new T.Color() }, uA: { value: 0 }, uT: { value: 0 }, uLight: { value: isLight ? 1 : 0 } });

  const shield = tube(0.62, 32, `uniform float uA,uFront,uSpan,uLight; uniform vec3 uCol; const vec2 S=vec2(1.,1.7320508);
    float hx(vec2 p){ p=abs(p); return max(dot(p,S*.5),p.x); }
    void main(){
      vec2 p=vec2(vUv.x*22.,vX*3.4);
      vec4 hc=floor(vec4(p,p-vec2(.5,1.))/S.xyxy)+.5;
      vec4 h=vec4(p-hc.xy*S,p-(hc.zw+.5)*S);
      vec2 q=dot(h.xy,h.xy)<dot(h.zw,h.zw)?h.xy:h.zw;
      float e=smoothstep(.43,.49,hx(q));
      float d=abs(vX)/uSpan; float on=step(d,uFront); float edge=exp(-abs(d-uFront)*14.);
      float fr=1.-abs(dot(normalize(vN),vV));
      vec3 col=uCol*mix(1.+edge*2.2,1.+edge*.35,uLight);
      float al=((e*(.34+.52*fr)+fr*fr*mix(.16,.24,uLight))*on*uA+edge*uA*.4*on)*mix(1.,1.25,uLight);
      gl_FragColor=vec4(col,clamp(al,0.,1.));
    }`, { uA: { value: 0 }, uFront: { value: 0 }, uSpan: { value: 4 }, uLight: { value: isLight ? 1 : 0 }, uCol: { value: new T.Color().setRGB(...P.shield) } });

  /* ---------- relay ash, cryptographic ratchet aperture (kiln), faceted AEAD capsules, intruder ---------- */
  const ash = makeSwarmMesh(makeSwarmGeo(small ? 280 : 550, 1.0, null, 0, 991123)); scene.add(ash);

  const kiln = new T.Group(); scene.add(kiln);
  const kilnMat = new T.MeshStandardMaterial({ color: P.kilnCol.clone(), metalness: 0.65, roughness: 0.28 });
  // 2 merged 16-sided diamond-bevel frames
  const frameL = new T.TorusGeometry(0.52, 0.032, 4, 16); frameL.rotateY(Math.PI / 2); frameL.translate(-0.42, 0, 0);
  const frameR = new T.TorusGeometry(0.52, 0.032, 4, 16); frameR.rotateY(Math.PI / 2); frameR.translate(0.42, 0, 0);
  solid(merge([frameL, frameR]), kilnMat, kiln);
  // 1 center 24-sided collar
  const collarGeo = new T.TorusGeometry(0.6, 0.045, 6, 24); collarGeo.rotateY(Math.PI / 2);
  const kilnCollar = solid(collarGeo, kilnMat, kiln);
  // 12 merged ratchet index detents (matches Math.PI / 12 ratchet click)
  const detentParts = [];
  for (let i = 0; i < 12; i += 1) {
    const a = i / 12 * Math.PI * 2;
    const b = new T.BoxGeometry(0.11, 0.085, 0.04);
    b.rotateX(-a);
    b.translate(0, Math.cos(a) * 0.68, Math.sin(a) * 0.68);
    detentParts.push(b);
  }
  const wheel = solid(merge(detentParts), kilnMat, kiln);

  // Faceted hexagonal AEAD cipher packet (shared geometry + themeable bands & emerald GCM tag)
  const capBodyGeo = (() => {
    const mid = new T.CylinderGeometry(0.15, 0.15, 0.44, 6); mid.rotateZ(-Math.PI / 2);
    const nose = new T.CylinderGeometry(0.055, 0.15, 0.16, 6); nose.rotateZ(-Math.PI / 2); nose.translate(0.3, 0, 0);
    const tail = new T.CylinderGeometry(0.15, 0.08, 0.14, 6); tail.rotateZ(-Math.PI / 2); tail.translate(-0.29, 0, 0);
    return merge([mid, nose, tail]);
  })();
  const capBandsGeo = (() => {
    const b1 = new T.TorusGeometry(0.154, 0.015, 4, 6); b1.rotateY(Math.PI / 2); b1.translate(0.04, 0, 0);
    const b2 = new T.TorusGeometry(0.154, 0.015, 4, 6); b2.rotateY(Math.PI / 2); b2.translate(0.18, 0, 0);
    return merge([b1, b2]);
  })();
  const capSealGeo = new T.TorusGeometry(0.168, 0.028, 6, 6); capSealGeo.rotateY(Math.PI / 2); capSealGeo.translate(-0.21, 0, 0);

  const capShellMat = new T.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.45, roughness: 0.26, flatShading: true });
  const capBandMat = new T.MeshStandardMaterial({ color: 0x1d4ed8, emissive: 0x1d4ed8, emissiveIntensity: 0.35, metalness: 0.55, roughness: 0.25 });
  const capSealMat = new T.MeshStandardMaterial({ color: 0x0a7248, emissive: 0x10b981, emissiveIntensity: 0.85, roughness: 0.32 });

  function buildCapsule() {
    const g = new T.Group(); scene.add(g);
    solid(capBodyGeo, capShellMat, g);
    solid(capBandsGeo, capBandMat, g);
    solid(capSealGeo, capSealMat, g);
    return g;
  }
  const capsuleYou = buildCapsule();
  const capsuleSam = buildCapsule(); capsuleSam.rotation.y = Math.PI;

  // MITM Intruder: dark faceted crimson prism (always dark for instant contrast on white!)
  const intruder = solid(
    new T.OctahedronGeometry(0.5, 0),
    new T.MeshStandardMaterial({ color: 0x1e0a12, emissive: 0xc02636, emissiveIntensity: 0.48, metalness: 0.35, roughness: 0.22, flatShading: true })
  );
  intruder.scale.set(0.55, 1.5, 0.55);

  // 6-edge wireframe tetrahedral cage vertices & edge pairs for MITM intruder
  const CAGE_V = [[0, 1.05, 0], [0.54, -0.58, 0.46], [-0.54, -0.58, 0.46], [0, -0.58, -0.62]];
  const CAGE_E = [[0, 1], [0, 2], [0, 3], [1, 2], [2, 3], [3, 1]];

  /* ---------- safety code tumblers (24 radial segments) ---------- */
  const DR = 0.85; const DW = 0.5;
  const drumMat = new T.MeshStandardMaterial({ color: P.drumCol.clone(), metalness: 0.12, roughness: 0.42, transparent: true });
  const drumGeo = new T.CylinderGeometry(DR - 0.03, DR - 0.03, DW - 0.05, 24, 1); drumGeo.rotateZ(Math.PI / 2);
  const drums = new T.InstancedMesh(drumGeo, drumMat, 24); drums.frustumCulled = false; scene.add(drums); solids.push([drums, drumMat]);

  /* ---------- lean 2-pass post (RenderPass + ShaderPass, zero UnrealBloom) ---------- */
  const composer = new T.EffectComposer(renderer, new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, samples: 0 }));
  composer.addPass(new T.RenderPass(scene, camera));
  const finish = new T.ShaderPass(FINISH);
  composer.addPass(finish);
  const post = finish.uniforms;

  /* ---------- dual-theme switcher ---------- */
  const blendMats = [
    lines.mesh.material, glows.mesh.material,
    you.swarm.material, sam.swarm.material, ash.material,
    cone.material, beam.material, shield.material
  ];
  function setTheme(mode) {
    isLight = mode !== 'dark';
    P = isLight ? PALETTES.light : PALETTES.dark;
    scene.background.set(P.bgHex);

    // 3-point architectural lighting rig
    if (isLight) {
      hemiLight.color.setHex(0xffffff); hemiLight.groundColor.setHex(0xdce6f5); hemiLight.intensity = 1.35;
      keyLight.color.setHex(0xffffff); keyLight.intensity = 1.15;
      rimLight.color.setHex(0xdbeafe); rimLight.intensity = 0.65;
    } else {
      hemiLight.color.setHex(0xdbeafe); hemiLight.groundColor.setHex(0x0f172a); hemiLight.intensity = 0.72;
      keyLight.color.setHex(0xeef4ff); keyLight.intensity = 1.35;
      rimLight.color.setHex(0x60a5fa); rimLight.intensity = 0.85;
    }

    // Finish shader uniforms
    post.uBg.value.set(P.bgLin[0], P.bgLin[1], P.bgLin[2]);
    post.uLight.value = isLight ? 1 : 0;
    post.uGrain.value = isLight ? 0 : 0.008;

    // Floor, cliff, far field uniforms
    floorMat.uniforms.uLight.value = isLight ? 1 : 0;
    floorMat.uniforms.uBg.value.set(P.bgLin[0], P.bgLin[1], P.bgLin[2]);
    floorMat.uniforms.uWaveCol.value.set(P.accent[0], P.accent[1], P.accent[2]);
    [you.cliff, sam.cliff].forEach((cl) => {
      cl.material.uniforms.uLight.value = isLight ? 1 : 0;
      cl.material.uniforms.uBg.value.set(P.bgLin[0], P.bgLin[1], P.bgLin[2]);
      cl.material.uniforms.uLineCol.value.set(P.cliffLine[0], P.cliffLine[1], P.cliffLine[2]);
    });
    far.material.uniforms.uBg.value.set(P.bgLin[0], P.bgLin[1], P.bgLin[2]);
    far.material.uniforms.uBase.value.set(P.farBase[0], P.farBase[1], P.farBase[2]);
    far.material.uniforms.uEdge.value.set(P.farEdge[0], P.farEdge[1], P.farEdge[2]);

    // Critical WebGL blending mode switch: NormalBlending on white, AdditiveBlending on obsidian
    const bMode = isLight ? T.NormalBlending : T.AdditiveBlending;
    for (let i = 0; i < blendMats.length; i += 1) {
      if (blendMats[i].blending !== bMode) {
        blendMats[i].blending = bMode;
        blendMats[i].needsUpdate = true;
      }
    }
    glows.mesh.material.uniforms.uAlphaScale.value = isLight ? 0.24 : 1.0;
    cone.material.uniforms.uCol.value.setRGB(P.tapCone[0], P.tapCone[1], P.tapCone[2]);
    beam.material.uniforms.uLight.value = isLight ? 1 : 0;
    shield.material.uniforms.uLight.value = isLight ? 1 : 0;
    shield.material.uniforms.uCol.value.setRGB(P.shield[0], P.shield[1], P.shield[2]);

    // Endpoint & hardware materials
    [you, sam].forEach((s) => {
      s.mat.metalness = isLight ? 0.08 : 0.25; s.mat.roughness = isLight ? 0.42 : 0.36;
      s.slab.metalness = isLight ? 0.12 : 0.3; s.slab.roughness = isLight ? 0.48 : 0.42;
      s.back.metalness = isLight ? 0.1 : 0.28; s.back.roughness = isLight ? 0.62 : 0.6;
      s.steel.metalness = isLight ? 0.45 : 0.72; s.steel.roughness = isLight ? 0.36 : 0.32;
      s.holeMat.color.copy(P.holeCol);
      s.skin[0].color.copy(P.lockCol); s.skin[0].metalness = isLight ? 0.42 : 0.65; s.skin[0].roughness = isLight ? 0.32 : 0.28;
      s.skin[1].color.copy(P.keyCol); s.skin[1].metalness = isLight ? 0.62 : 0.85; s.skin[1].roughness = isLight ? 0.28 : 0.22;
    });
    kilnMat.color.copy(P.kilnCol); kilnMat.metalness = isLight ? 0.65 : 0.82; kilnMat.roughness = isLight ? 0.28 : 0.24;
    capBandMat.color.setHex(isLight ? 0x1d4ed8 : 0x3b82f6);
    capBandMat.emissive.setHex(isLight ? 0x1d4ed8 : 0x60a5fa);
    capBandMat.emissiveIntensity = isLight ? 0.35 : 0.55;
    capSealMat.color.setHex(isLight ? 0x0a7248 : 0x10b981);
    capSealMat.emissive.setHex(isLight ? 0x10b981 : 0x34d399);
    capSealMat.emissiveIntensity = isLight ? 0.85 : 1.35;
    drumMat.color.copy(P.drumCol); drumMat.metalness = isLight ? 0.12 : 0.62; drumMat.roughness = isLight ? 0.42 : 0.32;
    wireMat.color.copy(P.wireCol); wireMat.opacity = isLight ? 0.36 : 0.34;
  }

  /* ---------- HUD label cache (zero layout thrashing) ---------- */
  const labels = {};
  const labelCache = {};
  if (hud) {
    hud.querySelectorAll('[data-hud]').forEach((el) => {
      const k = el.dataset.hud;
      labels[k] = el;
      labelCache[k] = { w: 0, tf: '', op: '', txt: el.textContent };
    });
  }

  /* ---------- sizing ---------- */
  let S = 5; let aspect = 1.6; let cssW = 1; let cssH = 1; let quality = 1;
  const frameAt = { x: 0, y: 0 };
  function resize() {
    cssW = Math.max(1, stage.clientWidth); cssH = Math.max(1, stage.clientHeight);
    aspect = cssW / cssH;
    const wide = cssW > 960; frameAt.x = wide ? 0.15 : 0; frameAt.y = wide ? 0.03 : -0.13;
    S = clamp(mix(3.1, 5, ramp(0.8, 1.7, aspect * (1 - 2 * frameAt.x))), 3.1, 5);
    const dpr = Math.max(0.6, Math.min(window.devicePixelRatio || 1, small ? 2 : 1.75, Math.sqrt((small ? 1.5e6 : 1.65e6) / (cssW * cssH))) * quality);
    renderer.setPixelRatio(dpr); renderer.setSize(cssW, cssH, false);
    composer.setPixelRatio(dpr); composer.setSize(cssW, cssH);
    shared.uRes.value.set(cssW * dpr, cssH * dpr); shared.uPx.value = dpr * clamp(cssW / 700, 0.7, 1);
    floorMat.uniforms.uSpan.value = S; post.uMid.value.set(0.5 + frameAt.x, 0.5 - frameAt.y);
    for (const k in labelCache) labelCache[k].w = 0;
  }

  /* ---------- hoisted scratch math objects (zero per-frame GC churn) ---------- */
  const _tmp = new T.Vector3();
  const _look = new T.Vector3();
  const _aim = new T.Vector3();
  const _aimCube = new T.Vector3();
  const _mouth = new T.Vector3();
  const _target = new T.Vector3();
  const _axisX = new T.Vector3(1, 0, 0);
  const _mat4 = new T.Matrix4();
  const _quat = new T.Quaternion();
  const _pos = new T.Vector3();
  const _scl = new T.Vector3();
  const _c1 = [0, 0, 0]; const _c2 = [0, 0, 0]; const _c3 = [0, 0, 0];
  const _c4 = [0, 0, 0]; const _c5 = [0, 0, 0];
  const _bgCol = new T.Color();
  const _redCol = new T.Color();

  const boost = (c, k, out = _c5) => (isLight ? c : times(c, k, out));

  /* ---------- small drawing helpers ---------- */
  const BOX_E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  const _bx = new Float64Array(24);
  function box(cx, cy, cz, w, h, d, width, c, a, spin = 0) {
    const cs = Math.cos(spin); const sn = Math.sin(spin);
    const hw = w * 0.5; const hh = h * 0.5; const hd = d * 0.5;
    for (let i = 0; i < 8; i += 1) {
      const lx = (i & 1 ? hw : -hw);
      const ly = (i & 2 ? hh : -hh);
      const lz = (i & 4 ? hd : -hd);
      _bx[i * 3] = cx + lx * cs - lz * sn;
      _bx[i * 3 + 1] = cy + ly;
      _bx[i * 3 + 2] = cz + lx * sn + lz * cs;
    }
    for (let e = 0; e < 12; e += 1) {
      const i = BOX_E[e][0] * 3; const j = BOX_E[e][1] * 3;
      lines.add(_bx[i], _bx[i + 1], _bx[i + 2], _bx[j], _bx[j + 1], _bx[j + 2], width, c, a);
    }
  }

  function bolt(ax, ay, az, bx, by, bz, seed, jag, width, c, a, steps = 16) {
    let px = ax; let py = ay; let pz = az;
    for (let i = 1; i <= steps; i += 1) {
      const k = i / steps; const e = Math.sin(k * Math.PI) * jag;
      const x = mix(ax, bx, k) + rnd(seed + i * 3.1) * e * 0.4;
      const y = mix(ay, by, k) + rnd(seed + i * 5.7) * e;
      const z = mix(az, bz, k) + rnd(seed + i * 7.3) * e;
      lines.add(px, py, pz, x, y, z, width, c, a);
      if (hash(seed + i * 11) > 0.78) {
        lines.add(x, y, z, x + rnd(seed + i) * 0.38, y + rnd(seed + i * 2) * 0.42, z + rnd(seed + i * 4) * 0.32, width * 0.6, c, a * 0.52);
      }
      px = x; py = y; pz = z;
    }
  }

  /* ---------- message: plaintext to AES-256-GCM ciphertext to plaintext ---------- */
  const TS = 0.3; const TA = TS * 0.48;
  const _flyOut = { x: 0, u: 0 };
  function message(t, text, frame, from, times5, capsule) {
    const [appear, melt, launch, land, done] = times5;
    if (t < appear || t > done) return null;
    const dir = -from.sign;
    const sx = from.sign * S; const other = -sx;
    const kx = from.sign * (S - 1.95);
    const n = text.length; const w = (n - 1) * TA;
    const packX = kx + dir * 0.75;
    const uLaunch = launch;
    let u;
    if (capsule === capsuleYou) {
      const a = uLaunch + 0.8; const b = a + 1.8;
      u = t < a ? 0.42 * easeIn(ramp(uLaunch, a, t)) : t < b ? mix(0.42, 0.58, ramp(a, b, t)) : mix(0.58, 1, 1 - Math.pow(1 - ramp(b, land, t), 2));
    } else u = ss(uLaunch, land, t);
    const cx = mix(packX, -packX, u);
    const liveCap = t > launch - 0.55 && t < land + 0.12;
    capsule.visible = liveCap;
    if (liveCap) {
      const grow = easeOut(ramp(launch - 0.55, launch - 0.1, t)) * (1 - easeIn(ramp(land, land + 0.12, t)));
      capsule.position.set(cx, BEAM_Y, 0);
      capsule.scale.setScalar(Math.max(0.001, grow * 1.35));
      capsule.rotation.x = live * 1.4;
      glows.add(cx, BEAM_Y, 0, 1.45, 0.85, P.accent, 0.42 * grow);
      glows.add(cx - dir * 0.32, BEAM_Y, 0, 0.68, 0.68, P.green, 0.55 * grow);
      const speed = t < launch ? 0 : capsule === capsuleYou && t > launch + 0.8 && t < launch + 2.6 ? 0.25 : 1;
      for (let i = 0; i < 14; i += 1) {
        const back = hash(i + 4) * 2.1 * speed;
        const px = cx - dir * (0.35 + back);
        if (dir > 0 ? px < packX : px > packX) continue;
        lines.add(px, BEAM_Y + rnd(i) * 0.13, rnd(i + 9) * 0.13, px - dir * 0.35 * speed, BEAM_Y + rnd(i) * 0.15, rnd(i + 9) * 0.15, 1.45, P.accent, 0.58 * (1 - back / 2.2) * grow);
        if (i < 8) glyphs.add(frame.hex[i % frame.size].charCodeAt(i & 1), px, BEAM_Y + rnd(i + 30) * 0.28, rnd(i + 60) * 0.28, 0.15, P.accent, 0.72 * (1 - back / 2.2) * grow);
      }
    }
    const plainCol = boost(P.ink, 1.15, _c3);
    const shardCol = boost(P.accent, 1.35, _c4);
    for (let i = 0; i < n; i += 1) {
      const code = text.charCodeAt(i);
      const order = dir > 0 ? (n - 1 - i) / n : i / n;
      const ty = from === you ? BEAM_Y : BEAM_Y - 0.55;
      const tx = sx + (i * TA - w / 2);
      if (t < launch) {
        const k = ramp(melt + order * 0.75, melt + order * 0.75 + 0.7, t);
        const x = mix(tx, kx, k * k); const z = mix(0.75, 0, k);
        const inA = ss(appear + i * 0.055, appear + i * 0.055 + 0.18, t);
        const y = mix(ty, BEAM_Y, k);
        if (k < 1 && code > 32) {
          glyphs.add(code, x, y, z, TS * (1 - 0.35 * k), blend(plainCol, P.accent, k, _c1), inA);
        }
        const s0 = melt + order * 0.75 + 0.62; const q = ramp(s0, s0 + 0.62, t);
        if (q > 0 && q < 1) {
          for (let j = 0; j < 5; j += 1) {
            const id = i * 7 + j; const e = Math.sin(q * Math.PI); const f = frame.hex[id % frame.size];
            glyphs.add(f.charCodeAt(j & 1), mix(kx, packX, q) + rnd(id) * 0.28 * e, BEAM_Y + rnd(id + 40) * 0.56 * e, rnd(id + 80) * 0.56 * e, 0.2 + 0.06 * e, shardCol, 1 - easeIn(q) * 0.4);
          }
        }
      } else if (t > land) {
        const at = land + (dir > 0 ? i / n : (n - 1 - i) / n) * 0.35; const q = ramp(at, at + 0.75, t);
        const X = other + (i * TA - w / 2); const e = easeOut(q); const out = 1 - ss(done - 0.6, done, t);
        if (q > 0.55 && code > 32) {
          glyphs.add(code, X, ty, 0.75, TS, blend(P.accent, plainCol, ss(0.7, 1, q), _c1), ss(0.55, 0.85, q) * out);
        }
        if (q > 0 && q < 0.9) {
          for (let j = 0; j < 5; j += 1) {
            const id = i * 7 + j; const a = Math.sin(e * Math.PI); const f = frame.hex[id % frame.size];
            glyphs.add(f.charCodeAt(j & 1), mix(-packX, X, e) + rnd(id) * 0.32 * a, mix(BEAM_Y, ty, e) + rnd(id + 40) * 0.72 * a, 0.75 * e + rnd(id + 80) * 0.54 * a, 0.21, shardCol, 1 - ss(0.55, 0.9, q));
          }
        }
      }
    }
    if (t > launch + 0.4) {
      const a = (isLight ? 0.52 : 0.42) * ss(launch + 0.4, launch + 1.2, t) * (1 - ss(done - 0.6, done, t));
      glyphs.text(text, sx - w / 2, from === you ? BEAM_Y : BEAM_Y - 0.55, 0.75, TS, P.ink, a);
    }
    _flyOut.x = cx; _flyOut.u = u;
    return _flyOut;
  }

  /* ---------- HUD helpers (gracefully optional + cached widths) ---------- */
  function say(name, text) {
    const el = labels[name];
    if (!el) return;
    const st = labelCache[name];
    if (st.txt !== text) {
      el.textContent = text;
      st.txt = text;
      st.w = 0;
    }
  }
  function label(name, x, y, z, a, dx = 0, dy = 0) {
    const el = labels[name];
    if (!el) return;
    const st = labelCache[name];
    const on = a > 0.02;
    if (el.hidden === on) el.hidden = !on;
    if (!on) return;
    _tmp.set(x, y, z).project(camera);
    if (Math.abs(_tmp.x) > 1 || _tmp.z > 1) {
      if (st.op !== '0') { el.style.opacity = '0'; st.op = '0'; }
      return;
    }
    if (!st.w) st.w = el.offsetWidth;
    const half = st.w * 0.5 + 10;
    const px = clamp((_tmp.x * 0.5 + 0.5) * cssW + dx, half, Math.max(half, cssW - half));
    const py = clamp((0.5 - _tmp.y * 0.5) * cssH + dy, 16, cssH - 60);
    const tf = 'translate(-50%, -50%) translate(' + px.toFixed(1) + 'px,' + py.toFixed(1) + 'px)';
    const op = Math.min(1, a).toFixed(3);
    if (st.tf !== tf) { el.style.transform = tf; st.tf = tf; }
    if (st.op !== op) { el.style.opacity = op; st.op = op; }
  }

  let xray = false;
  function setXray(on) {
    xray = on;
    for (let i = 0; i < solids.length; i += 1) solids[i][0].material = on ? wireMat : solids[i][1];
  }

  const orbit = { x: 0, y: 0, tx: 0, ty: 0 };

  function side(s, o) {
    const x = s.sign * S;
    s.g.position.x = x;
    s.mono.position.y = o.rise;
    s.mono.visible = o.lit > 0.004 && !o.hide;

    // Smoothly materialize monolith & vault out of theme background with o.lit (no PMREM needed)
    _bgCol.setRGB(P.bgLin[0], P.bgLin[1], P.bgLin[2]);
    s.mat.color.copy(_bgCol).lerp(P.monoCol, o.lit);
    s.slab.color.copy(_bgCol).lerp(P.slabCol, o.lit);
    s.back.color.copy(_bgCol).lerp(P.backCol, o.lit);
    s.steel.color.copy(_bgCol).lerp(P.steelCol, o.lit);
    s.hatchMat.color.copy(_bgCol).lerp(P.hatchCol, o.lit);
    s.cliff.material.uniforms.uLit.value = o.lit;

    for (let i = 0; i < s.hidden.length; i += 1) s.hidden[i].visible = !o.hide;
    if (!o.hide) {
      const e = (isLight ? 0.42 : 0.32) * o.lit * (1 - o.dark);
      box(x, 2.35 + o.rise, -0.3, 2.07, 4.27, 0.57, 1.25, P.monoEdge, e * 0.78);
      const edge = x - s.sign * 2;
      lines.add(edge, 0.01, 1.7, edge + s.sign * 9, 0.01, 1.7, 1.4, P.steel, 0.55 * o.lit);
      lines.add(edge, 0.01, 1.7, edge, 0.01, -6, 1.4, P.steel, 0.4 * o.lit);
      if (!isLight) glows.add(x, 0.12, 0.2, 4.2, 0.5, P.ink, 0.07 * o.lit);

      // Live memory hex bytes inside the tab RAM vault
      const wipe = o.wipe; const rows = 6;
      const baseAlpha = (isLight ? 0.72 : 0.5) * o.lit * o.mem;
      for (let r = 0; r < rows; r += 1) {
        for (let c = 0; c < 8; c += 1) {
          const id = r * 8 + c;
          const y = -0.52 - r * 0.25;
          const gx = (c < 4 ? -1.72 + c * 0.36 : 0.64 + (c - 4) * 0.36);
          const front = wipe * (rows + 1.5) - r - hash(id) * 0.5;
          let v = s.ram[id]; let col = P.ramBase; let a = baseAlpha;
          if (hash(id + Math.floor(live * 2.5) * 0.37) > 0.955) {
            v = Math.floor(hash(id + Math.floor(live * 9)) * 256);
            a = Math.min(1, a * 1.65);
            col = P.accent;
          }
          if (o.scramble > 0 && front < 0.6) {
            v = Math.floor(hash(id * 3.3 + Math.floor(live * 16)) * 256);
            col = P.red;
            a = 0.95 * o.scramble;
          }
          if (front >= 0.6) {
            v = 0;
            const zf = clamp((front - 0.6) * 0.5);
            col = blend(P.red, P.ramBase, zf, _c1);
            a = mix(0.92, isLight ? 0.45 : 0.34, zf);
          }
          const h = hex2(v);
          glyphs.add(h.charCodeAt(0), x + gx, y, 0.8, 0.23, col, a);
          glyphs.add(h.charCodeAt(1), x + gx + 0.125, y, 0.8, 0.23, col, a);
        }
      }
      if (wipe > 0 && wipe < 1) {
        const y = -0.4 - wipe * 1.65;
        lines.add(x - 1.86, y, 1.0, x + 1.86, y, 1.0, 3, boost(P.red, 1.9, _c1), 1);
        glows.add(x, y, 1.0, 4.4, 0.5, P.red, 0.55);
      }
      for (let i = 0; i < s.shutters.length; i += 1) {
        const m = s.shutters[i];
        m.position.set(m.userData.k * mix(0.95, 0.31, o.shut), 0.024, 1.15);
        m.visible = !o.hide && o.mem > 0;
      }
    }

    // Key pair: public HSM padlock + private hardware-token key
    const p = o.pub; const q = o.priv;
    const spin = Math.sin(live * 0.7) * 0.42 + 0.12;
    const cr = 1 - ss(0.0, 0.35, o.ash);
    s.lock.visible = o.key * cr > 0.02 && !o.hide;
    s.key.visible = s.lock.visible;
    s.lock.position.set(0, p, 1.15 * o.keyZ);
    s.key.position.set(0, q, 1.15);
    s.lock.rotation.y = spin;
    s.key.rotation.y = spin;

    _redCol.setRGB(P.red[0], P.red[1], P.red[2]);
    const burnMix = Math.min(1, o.heat * 1.45);
    s.skin[0].color.copy(P.lockCol).lerp(_redCol, burnMix);
    s.skin[1].color.copy(P.keyCol).lerp(_redCol, Math.min(1, o.heat * 1.25));
    const lockEm = times(blend(P.accent, P.red, burnMix, _c1), (isLight ? 0.04 : 0.06) + (isLight ? 0.1 : 0.14) * o.pubGlow + o.heat * (isLight ? 0.36 : 0.62), _c2);
    const keyEm = times(blend(P.ink, P.red, burnMix, _c1), (isLight ? 0.01 : 0.05) + o.heat * (isLight ? 0.34 : 0.6), _c3);
    s.skin[0].emissive.setRGB(lockEm[0], lockEm[1], lockEm[2]);
    s.skin[1].emissive.setRGB(keyEm[0], keyEm[1], keyEm[2]);
    if (o.key > 0.01 && !o.hide) {
      const cA = blend(P.accent, P.red, o.heat, _c1);
      glows.add(x, p + 0.4, 1.15 * o.keyZ, 2.2, 2.2, cA, (0.14 + 0.3 * o.pubGlow) * o.key * cr);
    }
    const swCol = o.ash > 0
      ? blend(P.red, P.steel, ss(0.2, 0.7, o.ash), _c1)
      : blend(P.swarmStart, P.accent, 0.25 + 0.75 * o.gather, _c1);
    s.swarm.put(live, {
      x: 0, y: o.swarmY, z: 1.15 * (o.ash > 0 ? o.keyZ : 1),
      gather: o.gather, ash: o.ash, fold: o.ash > 0 ? p - q : 0.0,
      alpha: o.swarmA, spin, color: swCol, size: 1.15
    });
  }

  let live = 0;
  function draw(t, tamper, dt, idle) {
    live = idle;
    glyphs.begin(); lines.begin(); glows.begin();
    const b = t - BURN;
    const burned = !tamper && b > 0;
    const inTunnel = hump(22.9, 23.7, 32.0, 32.9, t) * (tamper ? 1 - ss(30.0, 30.9, t) : 1);
    const hide = inTunnel > 0.94;
    const dimSides = 1 - inTunnel;
    const inhale = burned ? hump(0, 0.24, 0.27, 0.34, b) : 0;

    /* sides */
    const forge = (at) => {
      const d = t - at;
      return {
        gather: ramp(2.6, 4.4, d),
        swarmA: ss(0, 0.9, d) * (1 - ss(4.4, 5.0, d)),
        key: ss(4.25, 4.5, d),
        split: easeOut(ramp(5.9, 6.5, d)),
        drop: easeIn(ramp(6.3, 7.4, d)),
        shut: easeIn(ramp(7.2, 7.5, d)),
        glow: ss(6.0, 7.2, d),
        up: ss(9.3, 11.0, d)
      };
    };
    const kY = forge(0);
    const s0 = 15.0; const dS = (t - s0) * 2.6 + 1.6;
    const kS = {
      gather: ramp(2.6, 4.4, dS),
      swarmA: ss(1.6, 2.4, dS) * (1 - ss(4.4, 5.0, dS)),
      key: ss(4.25, 4.5, dS),
      split: easeOut(ramp(5.6, 6.3, dS)),
      drop: easeIn(ramp(6.0, 7.4, dS)),
      shut: easeIn(ramp(7.2, 7.8, dS)),
      glow: ss(6, 7.4, dS),
      up: ss(8, 11.5, dS)
    };
    const heat = burned ? ss(1.6, 2.7, b) : 0;
    const ashK = burned ? ramp(2.6, 4.9, b) : 0;
    const wipeY = burned ? ramp(1.55, 2.9, b) : 0;
    const wipeS = burned ? ramp(1.75, 3.1, b) : 0;
    const scr = burned ? hump(0.7, 0.85, 3.0, 3.2, b) : 0;
    const makeSideState = (k, lit, rise, wipe) => {
      const c = 2.4;
      const pub = mix(c + 0.1 * k.split, 3.05, k.up);
      const priv = c - 0.42 * k.split - k.drop * 2.4;
      return {
        lit: lit * dimSides * (1 - inhale * 0.9), dark: inhale, rise, hide, wipe, scramble: scr,
        mem: k.shut * 0.75 + 0.25 * ss(5, 7, t),
        shut: burned ? k.shut * (1 - easeOut(ramp(0.6, 0.9, b))) : k.shut,
        key: k.key, pub, priv, keyZ: mix(1, 0.62, k.up),
        pubGlow: k.glow * (1 - heat), heat, ash: ashK,
        gather: ashK > 0 ? 1 : k.gather,
        swarmA: ashK > 0 ? 1 - ss(0.8, 1, ashK) : k.swarmA,
        swarmY: ashK > 0 ? 3.05 : c
      };
    };
    const litY = mix(0.05, 1, ss(4.4, 7.4, t));
    const litS = ss(10.0, 12.0, t);
    const stY = makeSideState(kY, litY, 0, wipeY);
    const stS = makeSideState(kS, litS, -5.2 * (1 - easeOut(ramp(9.9, 12.0, t))), wipeS);
    side(you, stY);
    side(sam, stS);
    far.material.uniforms.uLit.value = ss(6, 11, t) * dimSides * (1 - inhale);
    far.visible = !hide;

    /* act 1: the split glint and the vault slam shockwave */
    const glint = hump(5.4, 5.7, 5.9, 6.3, t);
    if (glint > 0) {
      lines.add(-S - 0.9, 2.4, 1.4, -S + 0.9, 2.4, 1.4, 2.4, P.glint, glint * (isLight ? 0.85 : 0.9));
      glows.add(-S, 2.4, 1.4, 2.6, 0.35, P.glint, glint * (isLight ? 1.4 : 1.0));
      glows.add(-S, 2.4, 1.4, 1.2, 1.2, P.accent, glint * (isLight ? 1.2 : 0.8));
    }
    const wave = hit(7.5, t, 1.6); const waveS = hit(s0 + 2.38, t, 1.8);
    const fw = floorMat.uniforms.uWave.value;
    if (waveS > 0.02) fw.set(S, (t - s0 - 2.38) * 3.6, waveS * 0.5, 0);
    else fw.set(-S, (t - 7.5) * 3.4, wave * 0.7, 0);
    floorMat.uniforms.uLit.value.set(litY * dimSides * (1 - inhale), litS * dimSides * (1 - inhale));
    const poolCol = blend(P.accent, P.red, heat, _c1);
    const pYK = kY.key * (0.35 + 0.65 * kY.glow) * (1 - ashK) * dimSides * (1 - 0.6 * kY.up);
    const pSK = kS.key * kS.glow * (1 - ashK) * dimSides * (1 - 0.6 * kS.up);
    floorMat.uniforms.uPoolY.value.set(poolCol[0] * pYK, poolCol[1] * pYK, poolCol[2] * pYK);
    floorMat.uniforms.uPoolS.value.set(poolCol[0] * pSK, poolCol[1] * pSK, poolCol[2] * pSK);

    /* act 2: invite, relay, tap, direct route */
    const cubeY = 3.35;
    const cubeIn = easeOut(ramp(12.5, 13.1, t));
    const boom = ramp(19.15, 19.5, t);
    const cube = cubeIn * (1 - easeIn(boom));
    const packetA = ramp(11.8, 12.6, t);
    if (packetA > 0 && packetA < 1) {
      const k = ss(0, 1, packetA);
      let px0 = 0; let py0 = 0;
      for (let i = 0; i < 12; i += 1) {
        const q = clamp(k - i * 0.016);
        const px = mix(-S + 1, 0, q);
        const py = mix(BEAM_Y, cubeY, q) + Math.sin(q * Math.PI) * 0.7;
        const al = 1 - i / 12;
        if (i > 0) lines.add(px0, py0, 0.2, px, py, 0.2, 2.4 * al, P.accent, al * (isLight ? 0.85 : 0.75));
        glows.add(px, py, 0.2, 0.48 - i * 0.025, 0.48 - i * 0.025, P.accent, al * (isLight ? 2.1 : 1.0));
        px0 = px; py0 = py;
      }
    }
    if (cube > 0.01) {
      const spin = live * 0.5; const z = 1.0 * cube;
      const hot = isLight ? 0.82 + 0.14 * Math.sin(live * 5) : 0.65 + 0.2 * Math.sin(live * 5);
      box(0, cubeY, 0, z, z, z, 2.2, boost(P.accent, 1.3, _c1), hot, spin);
      box(0, cubeY, 0, z * 0.62, z * 0.62, z * 0.62, 1.25, P.accent, isLight ? 0.5 : 0.35, -spin * 1.4);
      glows.add(0, cubeY, 0, 2.8 * z, 2.8 * z, P.accent, 0.28 + boom);
      for (let i = 0; i < 24; i += 1) {
        const h = fromYou.hex[(i * 5 + Math.floor(live * 3 + hash(i) * 3)) % fromYou.size];
        glyphs.add(h.charCodeAt(i & 1), rnd(i) * 0.3 * z, cubeY + rnd(i + 70) * 0.3 * z, rnd(i + 140) * 0.3 * z, 0.14, P.accent, 0.82);
      }
    }
    const grab = ramp(16.5, 17.1, t);
    if (grab > 0 && grab < 1) {
      const k = ss(0, 1, grab);
      let px0 = 0; let py0 = 0;
      for (let i = 0; i < 10; i += 1) {
        const q = clamp(k - i * 0.018);
        const px = mix(0, S - 1, q);
        const py = mix(cubeY, BEAM_Y, q) + Math.sin(q * Math.PI) * 0.4;
        const al = 1 - i / 10;
        if (i > 0) lines.add(px0, py0, 0.2, px, py, 0.2, 2.2 * al, P.accent, al * (isLight ? 0.85 : 0.75));
        glows.add(px, py, 0.2, 0.44, 0.44, P.accent, al * (isLight ? 2.1 : 1.0));
        px0 = px; py0 = py;
      }
    }
    ash.put(live, {
      x: 0, y: cubeY, z: 0, gather: 1, ash: ramp(19.35, 21.8, t),
      alpha: t > 19.3 && t < 21.8 ? 1 : 0,
      color: blend(P.accent, P.steel, ss(20, 21.6, t), _c1), size: 0.95
    });

    // Act 2 ICE probing arcs: 5 cleaner Cobalt / Cyan arcs (jag 0.22, steps 16)
    const tryA = hump(17.0, 17.3, 18.95, 19.03, t); const snap = 19.0;
    if (tryA > 0) {
      const f = Math.floor(live * 11);
      for (let i = 0; i < 5; i += 1) {
        for (let k = -1; k <= 1; k += 2) {
          const id = f * 1.7 + i * 13.3 + k * 91;
          if (hash(id) < 0.28) continue;
          const reach = mix(0.28, 1.02, ramp(17, 18.9, t)) * (0.58 + 0.42 * hash(id + 5));
          const col = i % 2 ? boost(P.cyan, 1.25, _c1) : boost(P.accent, 1.45, _c1);
          bolt(k * (S - 1), mix(0.9, 3.9, hash(i + k * 7 + 9)), 0, k * (S - 1) * (1 - reach), BEAM_Y + rnd(id + 3) * 1.4, rnd(id + 8) * 0.9, id, 0.22, 1.25, col, 0.85 * tryA, 16);
        }
      }
      glows.add(-(S - 1), BEAM_Y, 0, 1.6, 3.2, P.accent, 0.28 * tryA);
      glows.add(S - 1, BEAM_Y, 0, 1.6, 3.2, P.accent, 0.28 * tryA);
    }

    /* direct optical fiber beam, until severed or burned */
    const cutAt = tamper ? SEVER : BURN + 0.27;
    const on = t < snap || t > cutAt ? 0 : 1;
    const redBeam = tamper ? ss(28.3, 28.6, t) : ss(0.02, 0.16, b);
    const beamC = blend(P.beam, P.red, redBeam, _c2);
    const len = 2 * (S - 1); const wobble = hit(snap, t, 6) * 0.3;
    beam.visible = on > 0;
    if (on) {
      const fade = 1 - inTunnel * 0.8; const pulse = 1 + hit(snap, t, 3) * 2;
      beam.position.set(0, BEAM_Y + Math.sin(live * 90) * wobble * 0.3, 0);
      beam.scale.set(len, 1, 1);
      const bCol = boost(beamC, 1.45, _c1);
      beam.material.uniforms.uCol.value.setRGB(bCol[0], bCol[1], bCol[2]);
      const quiet = 1 - 0.62 * hump(34, 35, 47, 48, t);
      beam.material.uniforms.uA.value = (isLight ? 0.72 : 0.6) * quiet * (1 - inTunnel) * (0.8 + 0.2 * pulse);
      beam.material.uniforms.uT.value = live;
      if (!hide) {
        const lineCol = isLight ? beamC : times(blend(beamC, P.ink, 0.45, _c1), 1.65, _c3);
        lines.add(-S + 1, BEAM_Y, 0, S - 1, BEAM_Y, 0, 2.2 + wobble * 7, lineCol, fade * quiet);
      }
      glows.add(-(S - 1), BEAM_Y, 0.1, 1.3, 1.3, beamC, 0.55 * fade);
      glows.add(S - 1, BEAM_Y, 0.1, 1.3, 1.3, beamC, 0.55 * fade);
      glows.add(0, BEAM_Y, 0, len * 1.2, 1.5, beamC, 0.08 * fade * pulse * quiet);
    }
    lampMid.position.set(0, BEAM_Y, 1);
    lampMid.color.setRGB(beamC[0], beamC[1], beamC[2]);
    lampMid.intensity = (on * 6.5 * dimSides + cube * 4.5) * (isLight ? 0.42 : 1.0);

    const since = t - cutAt;
    if (since > 0 && since < 2.2) {
      const N = 150; const f = 1 - ss(0.5, 2.2, since);
      for (let i = 0; i < N; i += 1) {
        const x = rnd(i) * (S - 1); const start = Math.abs(x) / (S - 1) * 0.16; const k = since - start; if (k < 0) continue;
        const e = 1 - Math.exp(-k * 2.4); const a = hash(i + 50) * 6.283; const r = e * (0.3 + hash(i + 90) * 2.3);
        const L = 0.09 + hash(i + 130) * 0.34; const tw = a + k * rnd(i + 170) * 7;
        const px = x + rnd(i + 210) * e * 1.2; const py = BEAM_Y + Math.sin(a) * r + k * 0.12; const pz = Math.cos(a) * r;
        const shCol = isLight
          ? blend(P.red, P.ink, hash(i * 1.7 + 333.3) > 0.86 ? 0.45 : 0, _c1)
          : times(blend(P.red, P.ink, hash(i * 1.7 + 333.3) > 0.86 ? 0.7 : 0, _c1), 1.6, _c3);
        lines.add(px, py, pz, px + Math.cos(tw) * L, py + Math.sin(tw) * L, pz + Math.sin(tw * 1.3) * L, 1.9, shCol, f * (0.45 + 0.55 * hash(i + 7)));
      }
      glows.add(0, BEAM_Y, 0, len * 1.4 * (1 + since), 3.6, P.red, 0.72 * Math.exp(-since * 5));
    }

    /* act 3: safety code tumblers */
    const drum = hump(22.9, 23.8, tamper ? 30.2 : 31.7, tamper ? 30.7 : 32.6, t);
    drums.visible = false;
    if (drum > 0.01) {
      const apart = ss(25.7, 27.0, t);
      const rip = tamper ? ss(28.3, 28.7, t) * (1 + 5 * easeIn(ramp(29.2, 30.6, t))) : 0;
      drums.visible = apart > 0.35;
      drumMat.opacity = ss(0.35, 0.9, apart) * drum;
      for (let who = 0; who < 2; who += 1) {
        const dir = who ? -1 : 1;
        const R = who ? DR : mix(DR * 1.42, DR, apart);
        const cy = BEAM_Y + dir * 1.02 * apart;
        const codes = who && tamper ? FORGED : SAFETY;
        for (let i = 0; i < 12; i += 1) {
          const L = LOCK_AT + i * LOCK_GAP; const d = L - t; const locked = !tamper && d <= 0;
          let rot = d > 0 ? dir * (0.5 * d + 0.55 * Math.pow(Math.max(0, d), 1.35)) * (1 + 0.13 * i / 12) : dir * 0.1 * Math.exp(d * 9) * Math.cos(d * 38);
          if (tamper) {
            const d2 = 28.2 - t;
            rot = d2 > 0 ? dir * (0.5 * d2 + 0.5 * Math.pow(d2, 1.35)) : dir * rnd(i + who * 20 + Math.floor(live * 11)) * 0.035 * (1 + rip);
          }
          const flash = locked ? Math.exp(d * 5) : 0;
          const bad = tamper ? ss(28.2, 28.4, t) : 0;
          const baseD = blend(P.accent, P.green, locked ? 1 : 0, _c1);
          const litD = isLight ? baseD : times(baseD, 1 + flash * 1.6, _c3);
          const c = blend(litD, boost(P.red, 1.35, _c4), bad, _c5);
          const jx = tamper ? rnd(i * 3 + who) * rip * 0.16 : 0;
          const jy = tamper ? rnd(i * 5 + who + 9) * rip * 0.2 : 0;
          const jz = tamper ? rnd(i * 7 + who + 4) * rip * 0.22 : 0;
          const x = (i - 5.5) * DW + jx; const y0 = cy + jy;
          _quat.setFromAxisAngle(_axisX, rot);
          _pos.set(x, y0, jz);
          _scl.set(1, R / DR, R / DR);
          _mat4.compose(_pos, _quat, _scl);
          drums.setMatrixAt(who * 12 + i, _mat4);
          for (let r = 0; r < 15; r += 1) {
            const a = (2 - (r % 5)) * 0.4 + Math.floor(r / 5) * Math.PI * 2 / 3 + rot;
            const ca = Math.cos(a); const sa = Math.sin(a);
            const face = mix(0.6, ss(0.42, 0.86, ca), apart);
            if (face < 0.02) continue;
            glyphs.add(codes[i].charCodeAt(r % 5), x, y0 + sa * (R + 0.012), jz + ca * (R + 0.012), 0.37, c, drum * face, [1, 0, 0], [0, ca, -sa]);
          }
          const rim = apart > 0.5 ? 16 : 20;
          const edge = x - DW / 2 + 0.01;
          for (let k = 0; k < rim; k += 1) {
            const a0 = k / rim * 6.2832 + rot; const a1 = a0 + 6.2832 / rim * (who ? 0.94 : 0.6);
            const cz = Math.cos(a0); if (apart > 0.9 && cz < -0.1) continue;
            lines.add(edge, y0 + Math.sin(a0) * R, jz + cz * R, edge, y0 + Math.sin(a1) * R, jz + Math.cos(a1) * R, 1.15 + flash, c, drum * (0.35 + 0.5 * flash) * mix(1, 0.78, apart));
          }
          if (flash > 0.05) glows.add(x, y0, R, 1.0, 2.0, P.green, flash * 0.55);
          if (bad > 0 && i % 2 === 0) {
            for (let k = 0; k < 4; k += 1) {
              const id = i * 31 + who * 77 + k; const q = (live * 1.6 + hash(id)) % 1;
              const sx = x + rnd(id + 3) * q * 1.3; const sy = y0 + rnd(id + 5) * q * 1.4 - q * q * 0.6; const sz = R + q * 0.7;
              lines.add(sx, sy, sz, sx + rnd(id + 3) * 0.13, sy + rnd(id + 5) * 0.13 - q * 0.1, sz, 1.6, boost(P.red, 1.9, _c1), (1 - q) * drum * bad);
            }
          }
        }
      }
      drums.instanceMatrix.needsUpdate = true;

      // Voice call waveform between the two rows (56 segs)
      const call = drum * ss(26.6, 27.2, t);
      if (call > 0.01 && !(tamper && t > 28.6)) {
        let py = 0; const n = 56;
        for (let i = 0; i <= n; i += 1) {
          const k = i / n; const x = mix(-3, 3, k);
          const e = Math.sin(k * Math.PI) * (0.35 + 0.65 * Math.abs(Math.sin(live * 3.1) * Math.sin(live * 7.3)));
          const y = BEAM_Y + (Math.sin(k * 60 + live * 19) * 0.6 + Math.sin(k * 113 - live * 31) * 0.4) * e * 0.13;
          if (i) lines.add(x - 6 / n, py, 0.95, x, y, 0.95, 1.5, P.voice, 0.75 * call);
          py = y;
        }
      }
    }

    const shA = tamper ? 0 : ss(31.3, 31.7, t) * (1 - ss(-0.05, 0.1, b)) * mix(1, 0.22, ss(34, 35, t));
    shield.visible = shA > 0.01;
    if (shield.visible) {
      shield.position.set(0, BEAM_Y, 0); shield.scale.set(len, 1, 1);
      const w = shield.material.uniforms;
      w.uA.value = shA; w.uFront.value = easeOut(ramp(31.4, 33.2, t)) * 1.05; w.uSpan.value = S - 1;
    }

    /* act 4: cryptographic ratchet aperture (kiln) and two messages */
    const kA = hump(34.2, 35.2, 47.2, 48, t); kiln.visible = kA > 0.01 && !tamper;
    let flying = null;
    capsuleYou.visible = false; capsuleSam.visible = false;
    if (!tamper) {
      flying = message(t, TEXT_YOU, fromYou, you, [34.5, 36.0, 37.9, 41.2, 47.9], capsuleYou);
      message(t, TEXT_SAM, fromSam, sam, [42.6, 43.4, 44.3, 45.5, 47.9], capsuleSam);
    }
    if (kiln.visible) {
      const atSam = ss(41.6, 42.6, t);
      const kx = atSam < 0.5 ? -(S - 1.95) : S - 1.95;
      const sc = kA * Math.abs(atSam * 2 - 1);
      kiln.position.set(kx, BEAM_Y, 0); kiln.scale.setScalar(Math.max(0.001, sc));
      const click = atSam < 0.5 ? easeOut(ramp(35.95, 36.15, t)) : 1 + easeOut(ramp(43.5, 43.7, t));
      wheel.rotation.x = click * Math.PI / 12;
      kilnCollar.rotation.x = live * 0.35;
      const work = Math.max(hump(36.4, 36.8, 37.7, 38.1, t), hump(43.7, 43.9, 44.3, 44.6, t));
      glows.add(kx, BEAM_Y, 0, 2.3 * sc, 2.3 * sc, P.accent, 0.14 + 0.58 * work);
      // 2x16 clean procedural aperture rings
      for (let sideIdx = 0; sideIdx < 2; sideIdx += 1) {
        const ox = sideIdx === 0 ? -0.42 : 0.42;
        for (let i = 0; i < 16; i += 1) {
          const a0 = i / 16 * 6.2832; const a1 = (i + 1) / 16 * 6.2832;
          lines.add(kx + ox * sc, BEAM_Y + Math.sin(a0) * 0.49 * sc, Math.cos(a0) * 0.49 * sc, kx + ox * sc, BEAM_Y + Math.sin(a1) * 0.49 * sc, Math.cos(a1) * 0.49 * sc, 1.85, P.accent, (0.4 + 0.6 * work) * kA);
        }
      }
    }

    /* the tap: passive network sniffer */
    const scan1 = hump(13.7, 14.0, 14.8, 15.0, t);
    const recoil = hit(14.85, t, 1.6) * ss(14.85, 15.0, t);
    const lunge = tamper ? 0 : hump(38.5, 38.75, 40.35, 40.9, t);
    const blind = tamper ? 0 : hump(32.0, 32.9, 37.4, 38.3, t);
    const riseT = easeOut(ramp(10.6, 13.0, t));
    const tapY = mix(-9, -1.0, riseT) - recoil * 0.35 + lunge * 0.3 - blind * 0.25 - (burned ? ss(0.3, 2, b) * 4 : 0);
    tap.visible = !hide && riseT > 0.01;
    _aim.set(Math.sin(live * 0.5) * 2.6, 3, 1.2);
    _aimCube.set(0, cubeY, 0);
    _aim.lerp(_aimCube, Math.max(scan1, ss(13, 13.6, t) * (1 - ss(15, 16, t))));
    const ts = clamp((S - 2) / 1.95, 0.42, 1);
    tap.scale.setScalar(ts); tap.position.set(0, tapY, 0.4); tap.rotation.set(-0.1, 0, 0);
    const lamp = riseT * (1 - blind) * dimSides * (burned ? 1 - ss(0, 0.3, b) : 1);
    _mouth.set(0, tapY + 1.26 * ts, 0.0);
    lampTap.position.set(0, tapY + 1.9 * ts, 1.2);
    lampTap.color.setRGB(P.tapHex[0], P.tapHex[1], P.tapHex[2]);
    lampTap.intensity = lamp * (2 + 6 * scan1 + 8 * lunge) * (isLight ? 0.35 : 0.9);
    you.cliff.material.uniforms.uTap.value = lamp * 0.5;
    sam.cliff.material.uniforms.uTap.value = lamp * 0.5;

    if (tap.visible) {
      glows.add(_mouth.x, _mouth.y, _mouth.z, 0.85 * ts, 0.55 * ts, P.tapCone, lamp * (0.38 + 0.5 * scan1 + 0.6 * lunge));
      const cs = Math.cos(0.1); const sn = Math.sin(0.1); const up = [0, cs, -sn]; const right = [1, 0, 0];
      const write = (str, x, y, size, c, a) => {
        for (let i = 0; i < str.length; i += 1) {
          const sx = (x + i * size * 0.52) * ts;
          glyphs.add(str.charCodeAt(i), sx, tapY + y * cs * ts, 0.4 - y * sn * ts, size * ts, c, a, right, up);
        }
      };
      const shut = blind > 0.5;
      const got = scan1 > 0.3 || lunge > 0.3 || recoil > 0.12;
      const tapOn = riseT * dimSides * (burned ? 1 - ss(0, 0.4, b) : 1);
      const screen = shut ? P.tapShut : P.tapHex;
      const strong = got ? 1.15 : 0.82;
      write(shut ? 'NETWORK  NO SIGNAL' : got ? 'NETWORK  CAPTURING' : 'NETWORK  LISTENING', -TW / 2 + 0.16, 0.77, 0.21, shut ? P.tapShut : P.tapHead, tapOn * 0.95);
      const src = t > 43 ? fromSam : fromYou;
      const roll = Math.floor(live * (got ? 9 : 2.2));
      const scrCol = times(screen, strong, _c1);
      for (let r = 0; r < 5; r += 1) {
        for (let c = 0; c < 10; c += 1) {
          const id = r * 10 + c;
          const h = shut ? '--' : src.hex[(id + roll * 10) % src.size];
          const flick = shut ? 0.35 : 0.62 + 0.38 * hash(id + roll * 3.1);
          write(h, -TW / 2 + 0.16 + c * 0.288, 0.46 - r * 0.245, 0.25, scrCol, tapOn * flick);
        }
      }
      if (!shut && !isLight) {
        glows.add(0, tapY + 0.13 * cs * ts, 0.4 - 0.13 * sn * ts + 0.1, 4.2 * ts, 2.4 * ts, P.tapHex, tapOn * (got ? 0.2 : 0.07));
      }
      // 8 calm telemetry LEDs below the 8 fiber-tap blades
      const ledBoost = isLight ? 2.6 : 1.0;
      for (let i = 0; i < leds.length; i += 1) {
        const lx = leds[i][0]; const ly = leds[i][1];
        const busy = !shut && hash(i + Math.floor(live * (got ? 5 : 1.8)) * 1.3) > 0.42;
        const px = lx * ts; const py = tapY + ly * cs * ts; const pz = 0.4 - ly * sn * ts + 0.025;
        glows.add(px, py, pz, 0.13 * ts, 0.13 * ts, busy ? (i % 3 ? P.tapLedA : P.tapLedB) : P.tapLedIdle, tapOn * (busy ? 1.5 : 0.35) * ledBoost);
      }
    }

    if (lunge > 0.01 && flying) {
      _target.set(flying.x, BEAM_Y, 0);
    } else if (scan1 > 0.01) {
      _target.set(0, cubeY, 0);
    } else {
      _target.set(_aim.x, _aim.y + 3, _aim.z).sub(_mouth).normalize().multiplyScalar(8).add(_mouth);
    }
    const coneAlpha = hide ? 0 : lamp * (0.06 + 0.42 * scan1 + 0.36 * lunge) * (1 - recoil) * (isLight ? 0.65 : 1.0);
    cone.aim(_mouth, _target, lunge > 0.01 ? 1.5 : scan1 > 0.01 ? 1.5 : 1.7, coneAlpha, live);

    // Act 2 tap scan shards: 88 crisp ciphertext fragments
    const sh = t - 14.0;
    if (sh > 0 && sh < 2.2) {
      const shCol = boost(P.accent, 1.45, _c1);
      for (let i = 0; i < 88; i += 1) {
        const k = sh - hash(i + 2) * 0.85;
        if (k <= 0 || k > 1.25) continue;
        const a = hash(i + 40) * 6.283; const c = rnd(i + 80); const q = Math.sqrt(1 - c * c);
        const r = 0.45 + easeOut(k / 1.25) * (1.0 + 1.65 * hash(i + 120));
        const f = 1 - ss(0.5, 1.25, k);
        const x = Math.cos(a) * q * r; const y = cubeY + (c * 0.8 + 0.25) * r; const z = Math.sin(a) * q * r;
        if (i % 2) glyphs.add(fromYou.hex[i % fromYou.size].charCodeAt(0), x, y, z, 0.24, shCol, f);
        else lines.add(x, y, z, x + Math.cos(a) * q * 0.3, y + c * 0.24, z + Math.sin(a) * q * 0.3, 1.8, shCol, f);
      }
    }

    /* the MITM intruder: stays visible past SEVER (31.2..32.0) + counter-rotating 6-edge Crimson cage */
    const iA = tamper ? ss(18.6, 19.2, t) * (1 - ss(31.2, 32.0, t)) : 0;
    intruder.visible = iA > 0.01 && !hide;
    if (intruder.visible) {
      const iy = BEAM_Y + (1 - ss(18.6, 19.2, t)) * 4;
      const shakeI = t > SEVER ? (1 - ss(SEVER, 31.8, t)) * 0.14 : 0;
      const ix = Math.sin(live * 47) * shakeI;
      intruder.position.set(ix, iy, 0);
      intruder.rotation.y = live * 1.4;
      intruder.rotation.z = Math.sin(live * 9) * 0.05;
      glows.add(ix, iy, 0, 2.8, 2.8, P.red, 0.48 * iA);

      // Counter-rotating 6-edge Crimson wireframe tetrahedral cage
      const cSpin = -live * 1.05;
      const cs = Math.cos(cSpin); const sn = Math.sin(cSpin);
      const cageCol = boost(P.red, 1.5, _c1);
      for (let e = 0; e < 6; e += 1) {
        const va = CAGE_V[CAGE_E[e][0]]; const vb = CAGE_V[CAGE_E[e][1]];
        const ax = ix + va[0] * cs - va[2] * sn; const ay = iy + va[1]; const az = va[0] * sn + va[2] * cs;
        const bx = ix + vb[0] * cs - vb[2] * sn; const by = iy + vb[1]; const bz = vb[0] * sn + vb[2] * cs;
        lines.add(ax, ay, az, bx, by, bz, 1.75, cageCol, 0.85 * iA);
      }
    }

    /* act 5 ending & finish uniforms */
    const p5 = burned ? b : -1;
    const squash = burned ? easeIn(ramp(4.35, 4.85, p5)) : 0;
    const pinch = burned ? easeIn(ramp(4.95, 5.4, p5)) : 0;
    post.uSquash.value = squash;
    post.uPinch.value = pinch;
    post.uVoid.value = burned ? ss(5.4, 5.75, p5) : 0;
    const fl = Math.max(hit(4.4, t, 7) * 0.045, hit(snap, t, 6) * 0.065);
    const rf = (burned ? hit(BURN + 0.27, t, 5) : 0) * 0.16 + (tamper ? hit(SEVER, t, 5) * 0.13 : 0);
    post.uFlash.value.set(fl * 0.65 + rf, fl * 0.82 + rf * 0.12, fl * 1.0 + rf * 0.14);
    post.uAb.value = (isLight ? 0.02 : 0.06) + hit(4.4, t, 4) * 0.55 + hit(snap, t, 5) * 0.75 + lunge * 0.45 + (burned ? hit(BURN + 0.27, t, 3) * 1.5 : 0) + (tamper ? hump(28.2, 28.4, 30, 31, t) * 0.75 : 0);
    post.uDim.value = 1 * (1 - inhale * 0.65);
    post.uT.value = live;
    post.uXray.value = xray ? 1 : 0;
    floorMat.uniforms.uXray.value = xray ? 1 : 0;

    if (lunge > 0.01 && flying) { // tactical reticle
      const x = flying.x; const k = mix(2.2, 1, easeOut(ramp(38.55, 38.95, t)));
      const w = 0.62 * k; const h = 0.36 * k; const c = boost(P.reticle, 1.35, _c1);
      [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([sx, sy]) => {
        lines.add(x + sx * w, BEAM_Y + sy * h, 0.2, x + sx * (w - 0.18), BEAM_Y + sy * h, 0.2, 2, c, lunge);
        lines.add(x + sx * w, BEAM_Y + sy * h, 0.2, x + sx * w, BEAM_Y + sy * (h - 0.14), 0.2, 2, c, lunge);
      });
    }

    /* camera */
    const k = shotAt(tamper ? SHOT_TAMPER : SHOT, t);
    let tx = k[1] * S + k[2];
    const track = tamper ? 0 : hump(38.1, 38.7, 40.4, 41.0, t);
    if (flying && track) tx = mix(tx, flying.x, track);
    const e = 1 - Math.pow(0.002, dt);
    orbit.x += (orbit.tx - orbit.x) * e;
    orbit.y += (orbit.ty - orbit.y) * e;
    const az = (k[5] + orbit.x * 8 + Math.sin(live * 0.31) * 0.8) * Math.PI / 180;
    const el = clamp(k[6] + orbit.y * 6, -4, 40) * Math.PI / 180;
    const tan = Math.tan(k[10] * Math.PI / 360);
    const dist = Math.max((k[7] * S + k[8]) / (tan * aspect * (1 - 2 * frameAt.x)), k[9] / (tan * (1 - 2 * Math.abs(frameAt.y))));
    const shake = hit(7.5, t, 5) * 0.05 + (burned ? hit(BURN + 0.27, t, 2.4) * 0.12 : 0) + (tamper ? hump(28.3, 28.4, 30.4, 31, t) * 0.03 + hit(SEVER, t, 3) * 0.1 : 0);
    _look.set(tx + Math.sin(live * 71) * shake, k[3] + Math.sin(live * 83 + 1) * shake, k[4]);
    camera.fov = k[10];
    camera.setViewOffset(cssW, cssH, -frameAt.x * cssW, -frameAt.y * cssH, cssW, cssH);
    camera.position.set(_look.x + Math.sin(az) * Math.cos(el) * dist, _look.y + Math.sin(el) * dist, _look.z + Math.cos(az) * Math.cos(el) * dist);
    camera.lookAt(_look);
    camera.updateMatrixWorld();

    glyphs.end(); lines.end(); glows.end();

    /* lean 2-pass render */
    renderer.info.reset();
    composer.render();

    /* HUD overlay */
    const gone = burned ? 1 - ss(0.2, 0.5, b) : 1;
    const names = (1 - ss(0.05, 0.3, inTunnel)) * gone;
    label('you', -S, 0.62, 0, ss(4.6, 5.4, t) * names * (1 - track));
    label('sam', S, 0.62, 0, ss(11.6, 12.2, t) * names * (1 - track));

    // Optional Act 1 key-pair labels (5.0..7.5)
    const kpA = hump(5.0, 5.35, 7.15, 7.5, t) * gone;
    if (kpA > 0.02) { say('pubLock', 'PUBLIC LOCK'); say('privKey', 'PRIVATE KEY'); }
    label('pubLock', -S, stY.pub + 1.62, 1.15 * stY.keyZ, kpA, 0, -14);
    label('privKey', -S + 0.85, stY.priv - 0.35, 1.15, kpA, 14, 0);

    // Act 2 relay TTL (clean integer seconds)
    label('relay', 0, cubeY - 0.92, 0, cube > 0.6 ? 1 : 0);
    if (cube > 0.5) say('relay', 'ENCRYPTED INVITE, EXPIRES IN ' + Math.max(0, Math.ceil(120 - (t - 12.6))) + 's');

    // Act 3 tumbler row & voice call labels
    const rowsA = hump(26.9, 27.3, tamper ? 30 : 31.5, tamper ? 30.3 : 31.9, t);
    label('rowYou', 0, BEAM_Y + 1.02 + DR, DR * 0.4, rowsA, 0, -18);
    label('rowSam', 0, BEAM_Y - 1.02 - DR, DR * 0.4, rowsA, 0, 18);
    const voiceA = hump(26.9, 27.25, tamper ? 30.1 : 30.9, tamper ? 30.4 : 31.2, t);
    if (voiceA > 0.02) say('voice', tamper && t >= 28.3 ? 'MISMATCH — MITM' : 'VOICE CALL');
    label('voice', 0, BEAM_Y, 0.95, voiceA, 0, -14);

    // Act 4 tap capture & nonce labels
    const capA = lunge > 0.6 ? 1 : 0;
    label('capture', flying ? flying.x : 0, BEAM_Y + 0.62, 0, capA, 0, cssW < 600 ? -30 : -34);
    if (capA) say('capture', 'CAPTURED ' + fromYou.size + ' BYTES\nNO KEY, NOT READABLE');

    label('nonce', (t < 42 ? -1 : 1) * (S - 1.95), BEAM_Y + 0.95, 0, tamper ? 0 : Math.max(hump(35.6, 35.9, 37.6, 37.9, t), hump(43.3, 43.5, 44.2, 44.5, t)), 0, -6);
    if (t < 42) say('nonce', 'NONCE ' + (t < 36.05 ? fromYou.nonce.slice(0, 11).join('') + '00' : fromYou.nonce.join('')));
    else say('nonce', 'NONCE ' + (t < 43.6 ? fromSam.nonce.slice(0, 11).join('') + '00' : fromSam.nonce.join('')));

    // Optional Act 5 RAM zeroize badge
    const rzA = !tamper ? hump(50.5, 50.85, 52.25, 52.6, t) : 0;
    if (rzA > 0.02) say('ramZero', 'RAM ZEROED 0x00');
    label('ramZero', -S, -2.02, 1.05, rzA, 0, 12);

    // Act-aware X-ray telemetry across ALL 5 acts
    const typed = burned ? b - 7.4 : -1;
    if (labels.frame) {
      const showFrame = xray && typed < 0;
      if (labels.frame.hidden === showFrame) labels.frame.hidden = !showFrame;
      if (showFrame) {
        let tele;
        if (t < 10) {
          tele = 'X25519 KEYPAIR (CSPRNG)\npub: shareable lock\npriv: non-extractable tab RAM';
        } else if (t < 22.5) {
          tele = 'SIGNALING ENVELOPE\nTTL: ' + Math.max(0, Math.ceil(120 - Math.max(0, t - 12.6))) + 's\npayload: encrypted SDP only';
        } else if (t < 34 || tamper) {
          tele = 'SAFETY NUMBER (SAS)\nSHA-256 -> 60 decimal digits\nstatus: ' + (tamper ? 'MISMATCH (MITM)' : 'COMPARE ON CALL');
        } else if (t < 49) {
          const fr = t >= 42.6 ? fromSam : fromYou;
          tele = '{"t":"f","c":1,\n "iv":"' + fr.nonce.join('') + '",\n "ct":"' + fr.hex.slice(0, 14).join('') + '…"}\n' + fr.size + ' bytes, sealed in this tab';
        } else {
          tele = 'ZEROIZE RAM\nUint8Array.fill(0)\nkeys: 0x00, history: none';
        }
        say('frame', tele);
      }
    }

    // Captions
    if (labels.caption) {
      const cap = (tamper ? CAPTIONS_TAMPER : CAPTIONS).find((c) => t >= c[0] && t < c[1]);
      labels.caption.hidden = !cap;
      if (cap) {
        say('caption', cap[2]);
        if (labels.caption.dataset.tone !== cap[3]) labels.caption.dataset.tone = cap[3];
        const op = hump(cap[0], cap[0] + 0.25, cap[1] - 0.25, cap[1], t).toFixed(3);
        if (labelCache.caption.op !== op) { labels.caption.style.opacity = op; labelCache.caption.op = op; }
      }
    }

    // End card typewriter
    if (labels.end) {
      const L1 = 'KEYS ZEROED. ROOM CLOSED.' + (cssW < 560 ? '\n' : ' ') + 'NO CHAT SAVED.';
      labels.end.hidden = typed < 0;
      if (typed >= 0) {
        say('endMain', L1.slice(0, Math.floor(typed * 26)));
        if (labels.endNote) {
          const nop = ss(2.0, 2.8, typed).toFixed(3);
          if (labelCache.endNote.op !== nop) { labels.endNote.style.opacity = nop; labelCache.endNote.op = nop; }
        }
      }
    }
  }

  // Initialize theme, size, and pre-compile both shaded & X-ray pipelines to eliminate first-toggle hitch
  setTheme(initialTheme);
  resize();
  setXray(true);
  await renderer.compileAsync(scene, camera);
  setXray(false);
  await renderer.compileAsync(scene, camera);

  return {
    draw,
    resize,
    setXray,
    setTheme,
    orbit,
    sound: makeSound(),
    cues,
    settling: () => Math.abs(orbit.tx - orbit.x) + Math.abs(orbit.ty - orbit.y) > 0.004,
    lowerQuality() { if (quality <= 0.5) return false; quality = Math.max(0.5, quality - 0.17); resize(); return true; },
    stats: () => ({ calls: renderer.info.render.calls, tris: renderer.info.render.triangles, quality, theme: isLight ? 'light' : 'dark', glyphs: glyphs.n, lines: lines.n, glows: glows.n })
  };
}
