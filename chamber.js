/* "How it works": one continuous 3D shot of a room, from first key to burn.
 * The story is a pure function of the clock, and how.js ties the clock to scrolling, so it runs
 * both ways at any speed. A second, wall-clock time only drives idle motion.
 * The message frames are sealed with real AES-256-GCM in this tab. Nothing is sent or stored.
 * Strict CSP safe: no inline styles, no eval, no network beyond ./vendor/three.min.js.
 */
import * as T from './vendor/three.min.js';

// Where the story is after each step has scrolled past. Pairs of [steps scrolled, clock].
export const TRACK = [[-0.6, 0.9], [0, 2.4], [0.3, 4.7], [0.55, 6.2], [0.75, 7.6], [1, 9.6], [1.3, 13.4], [1.55, 15.6], [1.8, 18.9], [2, 21.6], [2.2, 25.0], [2.4, 27.0], [2.8, 31.2], [3, 33.6], [3.2, 36.0], [3.4, 38.6], [3.62, 40.4], [3.8, 43.0], [4, 47.4], [4.2, 49.2], [4.42, 51.2], [4.6, 53.4], [4.7, 54.8], [4.73, 56.3], [4.84, 59.5]];
export const END = 61;
export const TAMPER_END = 35.5;
// The moment that explains each step best. Shown when the animation is paused or motion is reduced.
export const STILLS = [8.9, 21.9, 31.5, 39.5, 59.5];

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
const blend = (a, b, k) => [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)];
const times = (c, k) => [c[0] * k, c[1] * k, c[2] * k];

const YELLOW = lin('#f0c033');
const GREEN = lin('#4cc38a');
const RED = lin('#e5636b');
const WHITE = lin('#f2f3f5');
const STEEL = lin('#8b8f97');
const VOID = '#0b0c0e';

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

/* ---------- batched drawing: glyphs, lines, glows ---------- */
const shared = { uClipY: { value: -100 }, uRes: { value: new T.Vector2(1, 1) }, uPx: { value: 1 } };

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

function glyphAtlas() {
  const c = document.createElement('canvas');
  c.width = 1024; c.height = 768;
  const x = c.getContext('2d');
  x.fillStyle = '#fff';
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  x.font = '500 84px "IBM Plex Mono", ui-monospace, Menlo, Consolas, monospace';
  for (let i = 0; i < 96; i += 1) x.fillText(String.fromCharCode(32 + i), (i % 16) * 64 + 32, Math.floor(i / 16) * 128 + 66);
  const tex = new T.CanvasTexture(c);
  tex.anisotropy = 8;
  return tex;
}

function makeGlyphs(max) {
  const b = instanced(max, { iPos: 3, iR: 3, iU: 3, iCol: 4, iG: 1 }, new T.ShaderMaterial({
    transparent: true, depthWrite: false, side: T.DoubleSide,
    uniforms: { uMap: { value: glyphAtlas() }, uClipY: shared.uClipY },
    vertexShader: `attribute vec3 iPos,iR,iU; attribute vec4 iCol; attribute float iG; varying vec2 vUv; varying vec4 vCol; varying float vY;
      void main(){ vec2 c=vec2(mod(iG,16.),floor(iG/16.)); vUv=vec2((c.x+position.x+.5)/16., 1.-(c.y+.5-position.y)/6.);
      vec3 p=iPos+iR*position.x+iU*position.y; vY=p.y; vCol=iCol; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
    fragmentShader: `uniform sampler2D uMap; uniform float uClipY; varying vec2 vUv; varying vec4 vCol; varying float vY;
      void main(){ if(vY<uClipY) discard; float a=texture2D(uMap,vUv).a*vCol.a; if(a<.004) discard; gl_FragColor=vec4(vCol.rgb,a); }`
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
    transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide,
    uniforms: shared,
    vertexShader: `attribute vec3 iA,iB; attribute vec4 iCol; attribute float iW; uniform vec2 uRes; uniform float uPx; varying vec4 vCol; varying float vS,vY;
      void main(){ vec4 a=viewMatrix*vec4(iA,1.), b=viewMatrix*vec4(iB,1.); float n=-.12;
        if(a.z>n&&b.z>n){ gl_Position=vec4(2.,2.,2.,1.); return; }
        if(a.z>n) a=mix(b,a,(n-b.z)/(a.z-b.z)); else if(b.z>n) b=mix(a,b,(n-a.z)/(b.z-a.z));
        vec4 ca=projectionMatrix*a, cb=projectionMatrix*b; vec2 d=(cb.xy/cb.w-ca.xy/ca.w)*uRes; float l=length(d); d=l>0.?d/l:vec2(1.,0.);
        vec4 c=position.x<0.?ca:cb; vec2 o=(vec2(-d.y,d.x)*position.y*2.+d*position.x)*iW*uPx;
        c.xy+=o/uRes*2.*c.w; vS=position.y*2.; vCol=iCol; vY=position.x<0.?iA.y:iB.y; gl_Position=c; }`,
    fragmentShader: `uniform float uClipY; varying vec4 vCol; varying float vS,vY;
      void main(){ if(vY<uClipY) discard; float f=1.-abs(vS); gl_FragColor=vec4(vCol.rgb,vCol.a*smoothstep(0.,.7,f)); }`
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
    transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: shared,
    vertexShader: `attribute vec3 iPos; attribute vec4 iCol; attribute vec2 iS; varying vec2 vP; varying vec4 vCol; varying float vY;
      void main(){ vec4 v=viewMatrix*vec4(iPos,1.); v.xy+=position.xy*iS; vP=position.xy*2.; vCol=iCol; vY=iPos.y; gl_Position=projectionMatrix*v; }`,
    fragmentShader: `uniform float uClipY; varying vec2 vP; varying vec4 vCol; varying float vY;
      void main(){ if(vY<uClipY) discard; float d=1.-min(1.,length(vP)); gl_FragColor=vec4(vCol.rgb,vCol.a*(d*d*.55+pow(d,7.)*.9)); }`
  }));
  b.mesh.renderOrder = 4;
  b.add = function (x, y, z, w, h, c, a) {
    if (this.n >= max || a < 0.004) return;
    const i = this.n++; const d = this.data;
    d.iPos.setXYZ(i, x, y, z); d.iCol.setXYZW(i, c[0], c[1], c[2], a); d.iS.setXY(i, w, h);
  };
  return b;
}

/* ---------- the key pair: a padlock to share (public) and the key that opens it (private) ---------- */
function merge(parts) {
  const flat = parts.map((g) => { const n = g.index ? g.toNonIndexed() : g; return n; });
  const total = flat.reduce((n, g) => n + g.getAttribute('position').count, 0);
  const pos = new Float32Array(total * 3); const nor = new Float32Array(total * 3); let o = 0;
  flat.forEach((g) => { pos.set(g.getAttribute('position').array, o); nor.set(g.getAttribute('normal').array, o); o += g.getAttribute('position').count * 3; });
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('normal', new T.BufferAttribute(nor, 3));
  return g;
}
// Origin: the keyhole in the underside of the lock. The lock sits above it, the key hangs below.
function lockGeometry() {
  const w = 0.5; const h = 0.8; const r = 0.13; const s = new T.Shape();
  s.moveTo(-w + r, 0); s.lineTo(w - r, 0); s.quadraticCurveTo(w, 0, w, r); s.lineTo(w, h - r); s.quadraticCurveTo(w, h, w - r, h); s.lineTo(-w + r, h); s.quadraticCurveTo(-w, h, -w, h - r); s.lineTo(-w, r); s.quadraticCurveTo(-w, 0, -w + r, 0);
  const body = new T.ExtrudeGeometry(s, { depth: 0.26, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.04, bevelSegments: 3, curveSegments: 8 }); body.translate(0, 0, -0.13);
  const bow = new T.TorusGeometry(0.3, 0.075, 12, 28, Math.PI); bow.translate(0, h + 0.24, 0);
  const legs = [-0.3, 0.3].map((x) => { const l = new T.CylinderGeometry(0.075, 0.075, 0.3, 14); l.translate(x, h + 0.1, 0); return l; });
  return merge([body, bow, ...legs]);
}
function keyholeGeometry() {
  const a = new T.CircleGeometry(0.1, 24); a.translate(0, 0.46, 0.186);
  const b = new T.PlaneGeometry(0.085, 0.26); b.translate(0, 0.32, 0.186);
  return merge([a, b]);
}
function keyGeometry() {
  const shaft = new T.CylinderGeometry(0.055, 0.055, 1.0, 14); shaft.translate(0, -0.18, 0);
  const collar = new T.CylinderGeometry(0.09, 0.09, 0.07, 18); collar.translate(0, -0.62, 0);
  const bow = new T.TorusGeometry(0.22, 0.06, 12, 32); bow.translate(0, -0.9, 0);
  const teeth = [[0.2, 0.2], [0.05, 0.13], [-0.09, 0.2]].map(([y, l]) => { const b = new T.BoxGeometry(l, 0.085, 0.07); b.translate(l / 2 + 0.03, y, 0); return b; });
  return merge([shaft, collar, bow, ...teeth]);
}

/* ---------- particle swarm: noise that can gather into the lock and key and later turn to ash ---------- */
function makeSwarm(count, spread, surface, keyFrom) {
  const raw = new Uint32Array(count * 4);
  for (let i = 0; i < raw.length; i += 16384) crypto.getRandomValues(raw.subarray(i, i + 16384));
  const u = (i) => raw[i] / 4294967296;
  const a = new Float32Array(count * 3); const b = new Float32Array(count * 3); const s = new Float32Array(count); const isKey = new Float32Array(count);
  const tris = surface ? surface.getAttribute('position') : null;
  const area = [];
  if (tris) {
    const p = tris.array; let sum = 0;
    for (let k = 0; k < p.length; k += 9) {
      const x1 = p[k + 3] - p[k]; const y1 = p[k + 4] - p[k + 1]; const z1 = p[k + 5] - p[k + 2]; const x2 = p[k + 6] - p[k]; const y2 = p[k + 7] - p[k + 1]; const z2 = p[k + 8] - p[k + 2];
      sum += Math.hypot(y1 * z2 - z1 * y2, z1 * x2 - x1 * z2, x1 * y2 - y1 * x2) * (k / 3 >= keyFrom ? 2.2 : 1); area.push(sum);
    }
  }
  const pick = (v) => { let lo = 0; let hi = area.length - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (area[m] < v) lo = m + 1; else hi = m; } return lo; };
  for (let i = 0; i < count; i += 1) {
    const th = u(i * 4) * Math.PI * 2; const cz = u(i * 4 + 1) * 2 - 1; const r = Math.cbrt(u(i * 4 + 2)) * spread; const q = Math.sqrt(1 - cz * cz);
    a.set([q * Math.cos(th) * r, cz * r, q * Math.sin(th) * r], i * 3);
    s[i] = u(i * 4 + 3);
    if (tris) {
      const k = pick((i + 0.5) / count * area[area.length - 1]) * 3; isKey[i] = k >= keyFrom ? 1 : 0; let p = hash(i + 11); let v = hash(i + 29);
      if (p + v > 1) { p = 1 - p; v = 1 - v; }
      for (let d = 0; d < 3; d += 1) {
        const P = tris.array[k * 3 + d]; const Q = tris.array[k * 3 + 3 + d]; const R = tris.array[k * 3 + 6 + d];
        b[i * 3 + d] = P + (Q - P) * p + (R - P) * v;
      }
    } else for (let d = 0; d < 3; d += 1) b[i * 3 + d] = (hash(i * 3 + d + 5) - 0.5) * 0.9;
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.BufferAttribute(a, 3));
  g.setAttribute('aB', new T.BufferAttribute(b, 3));
  g.setAttribute('aS', new T.BufferAttribute(s, 1));
  g.setAttribute('aK', new T.BufferAttribute(isKey, 1));
  const m = new T.Points(g, new T.ShaderMaterial({
    transparent: true, depthWrite: false, blending: T.AdditiveBlending,
    uniforms: { uT: { value: 0 }, uGather: { value: 0 }, uAsh: { value: 0 }, uAlpha: { value: 0 }, uCol: { value: new T.Color() }, uSize: { value: 1 }, uSpin: { value: 0 }, uFold: { value: 0 }, uPx: shared.uPx, uClipY: shared.uClipY },
    vertexShader: `attribute vec3 aB; attribute float aS,aK; uniform float uT,uGather,uAsh,uSize,uPx,uSpin,uFold; varying float vA,vY;
      mat2 r2(float a){ float c=cos(a),s=sin(a); return mat2(c,-s,s,c); }
      void main(){ float k=clamp(uGather*1.5-aS*.5,0.,1.); float e=k*k*k;
        vec3 n=vec3(sin(uT*.7+aS*40.+position.y*2.),cos(uT*.6+aS*70.+position.z*2.),sin(uT*.5+aS*90.+position.x*2.));
        vec3 p=position+n*.16; p.xz=r2(uT*.12+e*3.2)*p.xz*(1.+.25*sin(3.14159*k));
        vec3 q=aB; q.y-=aK*uFold; q.xz=r2(uSpin)*q.xz; p=mix(p,q,e);
        float h=clamp(uAsh*1.5-aS*.5,0.,1.); p+=normalize(position+.001)*h*(.35+aS*.9)+n*h*.35+vec3(0.,h*h*(.5+aS*1.6),0.);
        vec4 w=modelMatrix*vec4(p,1.); vY=w.y; vec4 v=viewMatrix*w; gl_Position=projectionMatrix*v;
        float tw=.55+.45*sin(uT*(3.+aS*9.)+aS*200.); vA=mix(tw,1.,e)*(1.-h)*(.35+.65*aS);
        gl_PointSize=max(1.2,uSize*uPx*(.6+aS)*11./-v.z); }`,
    fragmentShader: `uniform vec3 uCol; uniform float uAlpha,uClipY; varying float vA,vY;
      void main(){ if(vY<uClipY) discard; float d=length(gl_PointCoord-.5)*2.; gl_FragColor=vec4(uCol,smoothstep(1.,.1,d)*vA*uAlpha); }`
  }));
  m.frustumCulled = false;
  m.renderOrder = 5;
  m.put = function (t, o) {
    const w = this.material.uniforms;
    this.visible = o.alpha > 0.004;
    if (!this.visible) return;
    this.position.set(o.x, o.y, o.z);
    w.uT.value = t; w.uGather.value = o.gather || 0; w.uAsh.value = o.ash || 0; w.uAlpha.value = o.alpha; w.uSpin.value = o.spin || 0; w.uFold.value = o.fold || 0;
    w.uCol.value.setRGB(...o.color); w.uSize.value = o.size || 1;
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
function shotAt(keys, t) {
  let i = 0;
  while (i < keys.length - 2 && t >= keys[i + 1][0]) i += 1;
  const a = keys[i]; const b = keys[i + 1]; const k = ss(a[0], b[0], t);
  return a.map((v, j) => mix(v, b[j], k));
}

/* ---------- captions ---------- */
const CAPTIONS = [
  [2.0, 4.2, 'RANDOM BYTES FROM YOUR BROWSER', ''],
  [4.6, 6.2, 'YOUR KEY PAIR: A LOCK AND ITS KEY', ''],
  [7.6, 9.3, 'THE KEY NEVER LEAVES THIS TAB', ''],
  [11.8, 13.5, 'INVITE SEALED ON YOUR DEVICE', ''],
  [14.0, 16.0, 'RELAY SEES ENCRYPTED SETUP DATA ONLY', 'y'],
  [16.9, 18.9, 'LOOKING FOR A DIRECT ROUTE', ''],
  [19.1, 22.1, 'DIRECT CONNECTION', 'y'],
  [23.2, 26.4, 'BOTH SIDES DERIVE 60 DIGITS', ''],
  [26.8, 31.1, 'READ THEM ALOUD ON A CALL', ''],
  [31.2, 33.8, 'CODES MATCH', 'g'],
  [34.6, 36.0, 'YOU TYPE', ''],
  [36.0, 37.8, 'SEALED WITH AES-256-GCM', 'y'],
  [41.4, 43.0, 'TAG VALID', 'g'],
  [43.6, 45.4, 'NEW KEY. NEW NONCE.', 'y'],
  [48.0, 49.1, 'BURN ROOM', 'r'],
  [50.0, 52.0, 'KEYS OVERWRITTEN WITH ZEROS', 'r']
];
const CAPTIONS_TAMPER = CAPTIONS.filter((c) => c[0] < 19).concat([
  [19.1, 22.1, 'SOMEONE IS IN THE MIDDLE', 'r'],
  [23.2, 26.4, 'EACH SIDE GETS DIFFERENT DIGITS', ''],
  [26.8, 28.4, 'READ THEM ALOUD ON A CALL', ''],
  [28.4, 30.4, 'CODES DIFFER. YOU STOP HERE.', 'r'],
  [30.7, TAMPER_END + 1, 'ROOM CLOSED. NO MESSAGE WAS SENT.', 'r']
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

/* ---------- final image: tone, grain, wireframe grade, CRT collapse ---------- */
const FINISH = {
  uniforms: { tDiffuse: { value: null }, uT: { value: 0 }, uXray: { value: 0 }, uSquash: { value: 0 }, uPinch: { value: 0 }, uVoid: { value: 0 }, uAb: { value: 0 }, uDim: { value: 1 }, uFlash: { value: new T.Vector3() }, uMid: { value: new T.Vector2(0.5, 0.5) } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float uT,uXray,uSquash,uPinch,uVoid,uAb,uDim; uniform vec2 uMid; uniform vec3 uFlash; varying vec2 vUv;
    const vec3 BG=vec3(.00335,.00367,.00439);
    vec3 enc(vec3 c){ return mix(c*12.92,1.055*pow(max(c,vec3(.0031308)),vec3(1./2.4))-.055,step(.0031308,c)); }
    float h(vec2 p){ return fract(sin(dot(p,vec2(12.98,78.23)))*43758.5); }
    void main(){ vec2 p=vUv-uMid; float sy=mix(1.,.0035,uSquash), sx=mix(1.,.002,uPinch); vec2 q=vec2(p.x/sx,p.y/sy);
      vec2 u=q+uMid; vec2 o=q*(uAb*.012);
      vec3 c=vec3(texture2D(tDiffuse,clamp(u+o,0.,1.)).r,texture2D(tDiffuse,clamp(u,0.,1.)).g,texture2D(tDiffuse,clamp(u-o,0.,1.)).b);
      float v=smoothstep(1.05,.35,length(p*vec2(1.,.9))); c=mix(BG,c,mix(v,1.,.45))*uDim+uFlash;
      float g=dot(c,vec3(.3,.6,.1)); float warm=clamp((c.r-c.b)/(max(c.r,.001))*1.4-.3,0.,1.);
      vec3 x=mix(vec3(g),vec3(.87,.53,.033)*g*1.6,warm); c=mix(c,x*1.15,uXray);
      if(uSquash>0.){ vec2 d=max(abs(u-.5)-.5,0.); float inside=step(d.x+d.y,.0001); c=mix(c,vec3(1.3,.62,.6),pow(uSquash,7.)*.95)*inside;
        float gl=exp(-abs(p.y)*mix(20.,95.,uSquash))*exp(-max(abs(p.x)-.5*sx,0.)*38.); c+=vec3(.8,.13,.15)*gl*uSquash*uSquash*.8; c=max(c,BG); }
      c=mix(c,BG,uVoid);
      float m=max(c.r,max(c.g,c.b)); if(m>.8){ float t=.8+.2*(1.-exp(-(m-.8)*1.6)); c=mix(c*(t/m),vec3(t),clamp((m-1.)*.16,0.,.6)); }
      c=enc(c)+(h(vUv+fract(uT))-.5)*.014*(1.-uVoid); gl_FragColor=vec4(c,1.); }`
};

/* ====================================================================== */
export async function createChamber(stage, hud) {
  const canvas = stage.querySelector('canvas');
  const small = Math.min(window.innerWidth, window.innerHeight) < 700;
  const renderer = new T.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false });
  renderer.toneMapping = T.NoToneMapping;
  renderer.info.autoReset = false;
  const [fromYou, fromSam] = await Promise.all([
    sealFrame(TEXT_YOU, 0, 1), sealFrame(TEXT_SAM, 1, 1),
    document.fonts.load('500 84px "IBM Plex Mono"').catch(() => null)
  ]);

  const scene = new T.Scene();
  scene.background = new T.Color(VOID);
  const camera = new T.PerspectiveCamera(34, 1.6, 0.1, 120);
  const mirror = new T.PerspectiveCamera(34, 1.6, 0.1, 120);

  /* ---------- studio light, baked once for reflections ---------- */
  const env = (() => {
    const s = new T.Scene();
    s.background = new T.Color(0x020203);
    const card = (w, h, x, y, z, k) => {
      const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(k, k, k * 1.04), side: T.DoubleSide }));
      m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m);
    };
    card(1.2, 14, -9, 3, 7, 9); card(0.5, 14, -6.6, 3, 9, 5);
    card(1.2, 14, 10, 3, 5, 7); card(12, 0.7, 0, 9, 4, 8); card(9, 0.4, 0, 3, -10, 5); card(5, 3, 3, 10, -4, 1.5);
    // slim strips behind the camera: these slide across the monolith faces as the view turns
    card(0.5, 9, 2.1, 1.5, 11, 1.5); card(0.12, 9, 3.0, 1.5, 11, 3); card(0.7, 9, -3.4, 1.5, 11, 0.9); card(0.1, 9, -1.2, 1.5, 11, 1.6);
    const p = new T.PMREMGenerator(renderer);
    const t = p.fromScene(s, 0.015).texture;
    p.dispose();
    return t;
  })();

  const solids = [];
  const wireMat = new T.MeshBasicMaterial({ color: 0xb9bcc4, wireframe: true, transparent: true, opacity: 0.32, depthWrite: false });
  function solid(geometry, material, parent = scene) {
    const m = new T.Mesh(geometry, material);
    solids.push([m, material]);
    parent.add(m);
    return m;
  }
  const glass = () => new T.MeshPhysicalMaterial({ color: 0x050607, metalness: 0.2, roughness: 0.1, clearcoat: 1, clearcoatRoughness: 0.04, envMap: env });
  const chrome = (rough = 0.28, color = 0x3a3d44) => new T.MeshStandardMaterial({ color, metalness: 1, roughness: rough, envMap: env });

  scene.add(new T.AmbientLight(0xffffff, 0.12));
  const lampYou = new T.PointLight(0xffffff, 0, 9, 1.6);
  const lampSam = new T.PointLight(0xffffff, 0, 9, 1.6);
  const lampMid = new T.PointLight(0xffffff, 0, 12, 1.4);
  const lampTap = new T.PointLight(0xffffff, 0, 7, 1.6);
  scene.add(lampYou, lampSam, lampMid, lampTap);

  const glyphs = makeGlyphs(2600);
  const lines = makeLines(3600);
  const glows = makeGlows(420);
  scene.add(glows.mesh, lines.mesh, glyphs.mesh);

  /* ---------- floor: grid, light pools, shockwaves and a mirror pass ---------- */
  const mirrorRT = new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType });
  const floorMat = new T.ShaderMaterial({
    uniforms: { uRefl: { value: mirrorRT.texture }, uVP: { value: new T.Matrix4() }, uLit: { value: new T.Vector2() }, uSpan: { value: 5 }, uWave: { value: new T.Vector4(0, 0, 0, 0) }, uPoolY: { value: new T.Vector3() }, uPoolS: { value: new T.Vector3() }, uMirror: { value: small ? 0 : 1 }, uXray: { value: 0 } },
    vertexShader: 'varying vec3 vW; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }',
    fragmentShader: `uniform sampler2D uRefl; uniform mat4 uVP; uniform vec2 uLit; uniform float uSpan,uMirror,uXray; uniform vec4 uWave; uniform vec3 uPoolY,uPoolS; varying vec3 vW;
      float grid(vec2 p,float s){ vec2 q=p/s; vec2 g=abs(fract(q-.5)-.5)/fwidth(q); return 1.-min(min(g.x,g.y),1.); }
      void main(){ float lit=vW.x<0.?uLit.x:uLit.y; vec3 V=normalize(cameraPosition-vW); float fr=pow(1.-max(V.y,0.),4.);
        float cx=vW.x<0.?-uSpan:uSpan; float d=length(vW.xz-vec2(cx,.4)); float fade=exp(-d*d*.035);
        vec3 c=vec3(.0045,.0049,.0058)*lit+vec3(.03,.032,.036)*(grid(vW.xz,1.)*.5+grid(vW.xz,.25)*.12)*fade*lit;
        c+=(vW.x<0.?uPoolY:uPoolS)*exp(-d*d*.55)*.16;
        if(uMirror>.5){ vec4 p=uVP*vec4(vW,1.); vec2 u=p.xy/p.w*.5+.5; vec3 r=vec3(0.); float b=.0016+.0009*d;
          for(int i=-2;i<=2;i++) r+=texture2D(uRefl,u+vec2(float(i)*b*.6,float(i)*b)).rgb; c+=min(max(r/5.-.004,0.),.3)*(.2+.6*fr)*(1.-uXray*.7); }
        float w=length(vW.xz-vec2(uWave.x,1.15))-uWave.y; c+=vec3(.87,.53,.033)*uWave.z*exp(-w*w*26.);
        gl_FragColor=vec4(c,1.); }`
  });

  /* ---------- the two sides ---------- */
  const lockShape = lockGeometry(); const keyShape = keyGeometry(); const holeShape = keyholeGeometry(); const pairShape = merge([lockShape, keyShape]);
  function buildSide(sign) {
    const g = new T.Group();
    scene.add(g);
    const slab = glass(); slab.roughness = 0.3;
    // everything is authored for the right-hand side, then flipped by position
    const at = (m, x, y, z) => { m.position.set(x * sign, y, z); return m; };
    const hidden = [];
    const W = 12;
    const floor = new T.Mesh(new T.PlaneGeometry(W, 7.7), floorMat);
    floor.rotation.x = -Math.PI / 2;
    at(floor, W / 2 - 2, 0.002, -2.15); g.add(floor); hidden.push(floor);
    hidden.push(at(solid(new T.BoxGeometry(W, 0.2, 7.7), slab, g), W / 2 - 2, -0.1, -2.15));
    const back = new T.MeshStandardMaterial({ color: 0x050607, roughness: 0.6, metalness: 0.4, envMap: env, envMapIntensity: 0.25 });
    hidden.push(at(solid(new T.BoxGeometry(W, 2, 0.1), back, g), W / 2 - 2, -1.2, 0.7));
    hidden.push(at(solid(new T.BoxGeometry(W, 0.12, 1.02), back, g), W / 2 - 2, -2.2, 1.19));
    [-1.94, 1.94].forEach((x) => hidden.push(at(solid(new T.BoxGeometry(0.1, 2, 1.0), slab, g), x, -1.2, 1.2)));
    // the cliff below, lost in the dark
    const cliff = new T.Mesh(new T.BoxGeometry(W, 12, 7.7), new T.ShaderMaterial({
      uniforms: { uLit: { value: 0 }, uTap: { value: 0 } },
      vertexShader: 'varying vec3 vW,vN; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; vN=normalize(mat3(modelMatrix)*normal); gl_Position=projectionMatrix*viewMatrix*w; }',
      fragmentShader: `uniform float uLit,uTap; varying vec3 vW,vN; float ln(float x){ float g=abs(fract(x-.5)-.5)/fwidth(x); return 1.-min(g,1.); }
        void main(){ float f=exp((vW.y+2.2)*.42); float side=abs(vN.x); float u=side>.5?vW.z:vW.x;
          float l=ln(vW.y*1.6)*.55+ln(u*.8)*.25; vec3 c=vec3(.0034,.0037,.0044)+vec3(.02,.021,.024)*l*f*uLit; c+=vec3(.05,.052,.056)*uTap*side*exp(-abs(vW.y+2.4)*.8)*(.3+l);
          gl_FragColor=vec4(c,1.); }`
    }));
    at(cliff, W / 2 - 2, -8.26, -2.15); g.add(cliff); hidden.push(cliff);

    const mono = new T.Group(); g.add(mono);
    const mat = glass();
    const bevel = new T.Shape();
    bevel.moveTo(-1, -2.1); bevel.lineTo(1, -2.1); bevel.lineTo(1, 2.1); bevel.lineTo(-1, 2.1); bevel.closePath();
    const block = new T.ExtrudeGeometry(bevel, { depth: 0.5, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 2 });
    block.translate(0, 2.35, -0.55);
    solid(block, mat, mono);

    const steel = chrome(0.42, 0x5a5e66);
    const shutters = [-1, 1].map((k) => { const m = solid(new T.BoxGeometry(0.62, 0.05, 1.0), steel, g); m.userData.k = k; hidden.push(m); return m; });
    const hatch = new T.Mesh(new T.PlaneGeometry(1.1, 0.96), new T.MeshBasicMaterial({ color: 0x010101 }));
    hatch.rotation.x = -Math.PI / 2; hatch.position.set(0, 0.006, 1.15); g.add(hatch); hidden.push(hatch);

    const lock = solid(lockShape, new T.MeshPhysicalMaterial({ color: 0xd9a92a, metalness: 0.9, roughness: 0.42, clearcoat: 0.25, clearcoatRoughness: 0.4, envMap: env, envMapIntensity: 0.85 }), g);
    const hole = new T.Mesh(holeShape, new T.MeshBasicMaterial({ color: 0x050506 })); lock.add(hole);
    const key = solid(keyShape, new T.MeshStandardMaterial({ color: 0xe8eaee, metalness: 1, roughness: 0.24, envMap: env, envMapIntensity: 1.7 }), g);
    const swarm = makeSwarm(small ? 2600 : 7000, 2.5, pairShape, lockShape.getAttribute('position').count);
    g.add(swarm);
    const ram = crypto.getRandomValues(new Uint8Array(48));
    return { sign, g, mono, mat, slab, cliff, shutters, lock, key, skin: [lock.material, key.material], swarm, hidden, ram };
  }
  const you = buildSide(-1);
  const sam = buildSide(1);

  /* ---------- far field: dead monoliths, for scale ---------- */
  const far = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), new T.ShaderMaterial({
    uniforms: { uLit: { value: 0 } },
    vertexShader: 'varying float vY; varying vec3 vP; void main(){ vP=position; vec4 w=modelMatrix*instanceMatrix*vec4(position,1.); vY=w.y; gl_Position=projectionMatrix*viewMatrix*w; }',
    fragmentShader: 'uniform float uLit; varying float vY; varying vec3 vP; void main(){ float e=smoothstep(.47,.5,abs(vP.x)); float f=smoothstep(-6.,3.,vY)*(1.-smoothstep(4.,10.,vY)); gl_FragColor=vec4(vec3(.0033,.0036,.0043)+vec3(.012,.0125,.014)*(e*1.4+.12)*f*uLit,1.); }'
  }), 34);
  {
    const m = new T.Matrix4();
    for (let i = 0; i < 34; i += 1) {
      const x = (i - 16.5) * 2.5 + rnd(i) * 1.1; const z = -13 - hash(i + 7) * 16; const h = 7 + hash(i + 50) * 9;
      m.makeScale(1 + hash(i + 9) * 1.2, h, 0.6); m.setPosition(x, h / 2 - 6, z); far.setMatrixAt(i, m);
    }
  }
  far.frustumCulled = false;
  scene.add(far);

  /* ---------- the tap: a rack in the gap whose screen shows what the network can read ---------- */
  const tap = new T.Group(); scene.add(tap);
  const TW = 3.1; const TH = 1.62;
  const leds = [];
  {
    const shell = new T.MeshPhysicalMaterial({ color: 0x0c0d10, metalness: 0.7, roughness: 0.34, clearcoat: 0.5, envMap: env, envMapIntensity: 0.9 });
    const trim = chrome(0.3, 0x4a4d55);
    const put = (w, h, d, x, y, z, m) => { const o = solid(new T.BoxGeometry(w, h, d), m, tap); o.position.set(x, y, z); return o; };
    put(TW + 0.3, 2.9, 0.9, 0, -0.42, -0.5, shell);
    [-1, 1].forEach((k) => put(0.07, 2.96, 0.96, k * (TW / 2 + 0.17), -0.42, -0.48, trim));
    put(TW + 0.3, 0.05, 0.1, 0, 1.03, -0.04, trim); put(TW + 0.3, 0.05, 0.1, 0, -0.78, -0.04, trim);
    const glassFront = new T.Mesh(new T.PlaneGeometry(TW, TH), new T.MeshBasicMaterial({ color: 0x050608 })); glassFront.position.set(0, 0.13, -0.045); tap.add(glassFront);
    const port = new T.MeshStandardMaterial({ color: 0x020203, roughness: 0.7, metalness: 0.3 });
    for (let r = 0; r < 2; r += 1) for (let i = 0; i < 12; i += 1) { const x = (i - 5.5) * 0.245; put(0.17, 0.15, 0.03, x, -1.02 - r * 0.36, -0.045, port); leds.push([x, -1.16 - r * 0.36]); }
    const mast = new T.Mesh(new T.CylinderGeometry(0.1, 0.16, 0.2, 24), trim); solids.push([mast, trim]); mast.position.set(0, 1.14, -0.45); tap.add(mast);
  }
  const cone = (() => {
    const g = new T.CylinderGeometry(0.42, 0.1, 1, 40, 1, true); g.translate(0, 0.5, 0);
    const m = new T.Mesh(g, new T.ShaderMaterial({
      transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending,
      uniforms: { uA: { value: 0 }, uT: { value: 0 } },
      vertexShader: 'varying vec2 vUv; varying vec3 vN,vV; void main(){ vUv=uv; vec4 v=modelViewMatrix*vec4(position,1.); vN=normalize(normalMatrix*normal); vV=normalize(-v.xyz); gl_Position=projectionMatrix*v; }',
      fragmentShader: 'uniform float uA,uT; varying vec2 vUv; varying vec3 vN,vV; void main(){ float f=pow(abs(dot(normalize(vN),vV)),2.6); float s=.85+.15*sin(vUv.y*60.-uT*22.); gl_FragColor=vec4(vec3(.92,.95,1.),f*s*uA*(1.-vUv.y*.75)); }'
    }));
    m.frustumCulled = false; m.renderOrder = 3; scene.add(m);
    m.aim = function (a, b, w, alpha, t) {
      this.visible = alpha > 0.004; if (!this.visible) return;
      const d = b.clone().sub(a); const l = d.length();
      this.position.copy(a); this.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize()); this.scale.set(w, l, w);
      this.material.uniforms.uA.value = alpha; this.material.uniforms.uT.value = t;
    };
    return m;
  })();

  /* ---------- beam and shield ---------- */
  const tube = (r, seg, frag, uniforms) => {
    const g = new T.CylinderGeometry(r, r, 1, seg, 1, true); g.rotateZ(-Math.PI / 2);
    const m = new T.Mesh(g, new T.ShaderMaterial({
      transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms,
      vertexShader: 'varying vec2 vUv; varying vec3 vN,vV; varying float vX; void main(){ vUv=uv; vec4 w=modelMatrix*vec4(position,1.); vX=w.x; vec4 v=viewMatrix*w; vN=normalize(normalMatrix*normal); vV=normalize(-v.xyz); gl_Position=projectionMatrix*v; }',
      fragmentShader: 'varying vec2 vUv; varying vec3 vN,vV; varying float vX;' + frag
    }));
    m.frustumCulled = false; m.renderOrder = 3; scene.add(m); return m;
  };
  const beam = tube(0.13, 20, `uniform vec3 uCol; uniform float uA,uT; void main(){ float f=abs(dot(normalize(vN),vV)); float n=.75+.25*sin(vX*9.-uT*30.)*sin(vX*3.1+uT*11.);
    gl_FragColor=vec4(uCol*(1.+pow(f,8.)*1.3),pow(f,2.4)*n*uA); }`, { uCol: { value: new T.Color() }, uA: { value: 0 }, uT: { value: 0 } });
  const shield = tube(0.62, 48, `uniform float uA,uFront,uSpan; const vec2 S=vec2(1.,1.7320508);
    float hx(vec2 p){ p=abs(p); return max(dot(p,S*.5),p.x); }
    void main(){ vec2 p=vec2(vUv.x*22.,vX*3.4); vec4 hc=floor(vec4(p,p-vec2(.5,1.))/S.xyxy)+.5; vec4 h=vec4(p-hc.xy*S,p-(hc.zw+.5)*S);
      vec2 q=dot(h.xy,h.xy)<dot(h.zw,h.zw)?h.xy:h.zw; float e=smoothstep(.43,.49,hx(q)); float d=abs(vX)/uSpan; float on=step(d,uFront); float edge=exp(-abs(d-uFront)*14.);
      float fr=1.-abs(dot(normalize(vN),vV)); gl_FragColor=vec4(vec3(.073,.546,.254)*(1.+edge*2.5),(e*(.3+.5*fr)+fr*fr*.16)*on*uA+edge*uA*.35*on); }`,
  { uA: { value: 0 }, uFront: { value: 0 }, uSpan: { value: 4 } });

  /* ---------- relay cube, kiln, capsules, intruder ---------- */
  const ash = makeSwarm(small ? 500 : 1100, 1.0, null); scene.add(ash);
  const kiln = new T.Group(); scene.add(kiln);
  const kilnMat = chrome(0.22, 0x4a4d55);
  const kilnRings = [-0.42, 0, 0.42].map((x, i) => { const o = solid(new T.TorusGeometry(i === 1 ? 0.6 : 0.52, i === 1 ? 0.05 : 0.035, 12, 60), kilnMat, kiln); o.rotation.y = Math.PI / 2; o.position.x = x; return o; });
  const wheel = new T.Group(); kiln.add(wheel); wheel.position.x = 0;
  for (let i = 0; i < 24; i += 1) { const a = i / 24 * Math.PI * 2; const o = solid(new T.BoxGeometry(0.1, 0.09, 0.035), kilnMat, wheel); o.position.set(0, Math.cos(a) * 0.69, Math.sin(a) * 0.69); o.rotation.x = -a; }
  function buildCapsule() {
    const g = new T.Group(); scene.add(g);
    const shell = solid(new T.CapsuleGeometry(0.15, 0.5, 10, 28), new T.MeshPhysicalMaterial({ color: 0x08080a, metalness: 0.7, roughness: 0.16, clearcoat: 1, envMap: env, envMapIntensity: 2 }), g);
    shell.rotation.z = Math.PI / 2;
    const gold = new T.MeshStandardMaterial({ color: 0xf0c033, metalness: 1, roughness: 0.24, envMap: env, envMapIntensity: 1.6, emissive: 0xf0c033, emissiveIntensity: 0.35 });
    [-0.02, 0.12, 0.22].forEach((x) => { const o = solid(new T.TorusGeometry(0.152, 0.014, 8, 40), gold, g); o.rotation.y = Math.PI / 2; o.position.x = x; });
    const seal = solid(new T.TorusGeometry(0.17, 0.03, 10, 40), new T.MeshStandardMaterial({ color: 0x4cc38a, emissive: 0x4cc38a, emissiveIntensity: 1.4, roughness: 0.4 }), g);
    seal.rotation.y = Math.PI / 2; seal.position.x = -0.25;
    return g;
  }
  const capsuleYou = buildCapsule(); const capsuleSam = buildCapsule(); capsuleSam.rotation.y = Math.PI;
  const intruder = solid(new T.OctahedronGeometry(0.5, 0), new T.MeshPhysicalMaterial({ color: 0x14060a, emissive: 0xe5636b, emissiveIntensity: 0.35, metalness: 0.3, roughness: 0.1, clearcoat: 1, envMap: env, envMapIntensity: 1.5, flatShading: true }));
  intruder.scale.set(0.55, 1.5, 0.55);

  /* ---------- safety code tumblers ---------- */
  const DR = 0.85; const DW = 0.5;
  const drumMat = new T.MeshPhysicalMaterial({ color: 0x0b0c0e, metalness: 0.75, roughness: 0.3, clearcoat: 0.6, envMap: env, envMapIntensity: 0.8, transparent: true });
  const drumGeo = new T.CylinderGeometry(DR - 0.03, DR - 0.03, DW - 0.05, 48, 1); drumGeo.rotateZ(Math.PI / 2);
  const drums = new T.InstancedMesh(drumGeo, drumMat, 24); drums.frustumCulled = false; scene.add(drums); solids.push([drums, drumMat]);

  /* ---------- post ---------- */
  const composer = new T.EffectComposer(renderer, new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, samples: 2 }));
  composer.addPass(new T.RenderPass(scene, camera));
  const bloom = new T.UnrealBloomPass(new T.Vector2(4, 4), 0.22, 0.3, 0.5);
  composer.addPass(bloom);
  const finish = new T.ShaderPass(FINISH);
  composer.addPass(finish);
  const post = finish.uniforms;

  /* ---------- sizing ---------- */
  let S = 5; let aspect = 1.6; let cssW = 1; let cssH = 1; let quality = 1;
  const frameAt = { x: 0, y: 0 }; // how far the picture sits from the middle, as a share of the stage
  function resize() {
    cssW = Math.max(1, stage.clientWidth); cssH = Math.max(1, stage.clientHeight);
    aspect = cssW / cssH;
    const wide = cssW > 960; frameAt.x = wide ? 0.15 : 0; frameAt.y = wide ? 0.03 : -0.13;
    S = clamp(mix(3.1, 5, ramp(0.8, 1.7, aspect * (1 - 2 * frameAt.x))), 3.1, 5);
    const dpr = Math.max(0.6, Math.min(window.devicePixelRatio || 1, small ? 2 : 1.75, Math.sqrt((small ? 1.6e6 : 1.7e6) / (cssW * cssH))) * quality);
    renderer.setPixelRatio(dpr); renderer.setSize(cssW, cssH, false);
    composer.setPixelRatio(dpr); composer.setSize(cssW, cssH);
    mirrorRT.setSize(Math.ceil(cssW * dpr / 3), Math.ceil(cssH * dpr / 3));
    shared.uRes.value.set(cssW * dpr, cssH * dpr); shared.uPx.value = dpr * clamp(cssW / 700, 0.7, 1);
    floorMat.uniforms.uSpan.value = S; post.uMid.value.set(0.5 + frameAt.x, 0.5 - frameAt.y);
  }

  /* ---------- small drawing helpers ---------- */
  function box(cx, cy, cz, w, h, d, width, c, a, spin = 0) {
    const cs = Math.cos(spin); const sn = Math.sin(spin);
    const p = (i) => { const x = (i & 1 ? 1 : -1) * w / 2; const z = (i & 4 ? 1 : -1) * d / 2; return [cx + x * cs - z * sn, cy + (i & 2 ? 1 : -1) * h / 2, cz + x * sn + z * cs]; };
    [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]].forEach(([i, j]) => { const A = p(i); const B = p(j); lines.add(...A, ...B, width, c, a); });
  }
  function bolt(ax, ay, az, bx, by, bz, seed, jag, width, c, a, steps = 13) {
    let px = ax; let py = ay; let pz = az;
    for (let i = 1; i <= steps; i += 1) {
      const k = i / steps; const e = Math.sin(k * Math.PI) * jag;
      const x = mix(ax, bx, k) + rnd(seed + i * 3.1) * e * 0.4; const y = mix(ay, by, k) + rnd(seed + i * 5.7) * e; const z = mix(az, bz, k) + rnd(seed + i * 7.3) * e;
      lines.add(px, py, pz, x, y, z, width, c, a);
      if (hash(seed + i * 11) > 0.72) lines.add(x, y, z, x + rnd(seed + i) * 0.5, y + rnd(seed + i * 2) * 0.55, z + rnd(seed + i * 4) * 0.4, width * 0.6, c, a * 0.55);
      px = x; py = y; pz = z;
    }
  }

  /* ---------- message: text to ciphertext to text ---------- */
  const TS = 0.3; const TA = TS * 0.48;
  function message(t, text, frame, from, times4, capsule) {
    const [appear, melt, launch, land, done] = times4;
    if (t < appear || t > done) return null;
    const dir = -from.sign;
    const sx = from.sign * S; const other = -sx;
    const kx = from.sign * (S - 1.95); const nx = -kx;
    const n = text.length; const w = (n - 1) * TA;
    const packX = kx + dir * 0.75;
    const uLaunch = launch;
    // slow the first message to a crawl over the tap, then let it go
    let u;
    if (capsule === capsuleYou) {
      const a = uLaunch + 0.8; const b = a + 1.8;
      u = t < a ? 0.42 * easeIn(ramp(uLaunch, a, t)) + 0 : t < b ? mix(0.42, 0.58, ramp(a, b, t)) : mix(0.58, 1, 1 - Math.pow(1 - ramp(b, land, t), 2));
    } else u = ss(uLaunch, land, t);
    const cx = mix(packX, -packX, u); const cz = capsule === capsuleSam ? Math.sin(u * Math.PI) * 0.0 : 0;
    const live = t > launch - 0.55 && t < land + 0.12;
    capsule.visible = live;
    if (live) {
      const grow = easeOut(ramp(launch - 0.55, launch - 0.1, t)) * (1 - easeIn(ramp(land, land + 0.12, t)));
      capsule.position.set(cx, BEAM_Y, cz); capsule.scale.setScalar(Math.max(0.001, grow * 1.35)); capsule.rotation.x = live * 1.6;
      glows.add(cx, BEAM_Y, cz, 1.5, 0.9, YELLOW, 0.4 * grow);
      glows.add(cx - dir * 0.34, BEAM_Y, cz, 0.7, 0.7, GREEN, 0.5 * grow);
      const speed = t < launch ? 0 : capsule === capsuleYou && t > launch + 0.8 && t < launch + 2.6 ? 0.25 : 1;
      for (let i = 0; i < 26; i += 1) {
        const back = hash(i + 4) * 2.2 * speed; const px = cx - dir * (0.35 + back); if (dir > 0 ? px < packX : px > packX) continue;
        lines.add(px, BEAM_Y + rnd(i) * 0.14, cz + rnd(i + 9) * 0.14, px - dir * 0.35 * speed, BEAM_Y + rnd(i) * 0.16, cz + rnd(i + 9) * 0.16, 1.4, YELLOW, 0.5 * (1 - back / 2.3) * grow);
        if (i < 14) glyphs.add(frame.hex[i % frame.size].charCodeAt(i & 1), px, BEAM_Y + rnd(i + 30) * 0.3, cz + rnd(i + 60) * 0.3, 0.14, YELLOW, 0.55 * (1 - back / 2.3) * grow);
      }
    }
    for (let i = 0; i < n; i += 1) {
      const code = text.charCodeAt(i);
      // out: the leading character enters the ring first
      const order = dir > 0 ? (n - 1 - i) / n : i / n;
      const ty = from === you ? BEAM_Y : BEAM_Y - 0.55; const tx = sx + (i * TA - w / 2);
      if (t < launch) {
        const k = ramp(melt + order * 0.75, melt + order * 0.75 + 0.7, t);
        const x = mix(tx, kx, k * k); const z = mix(0.75, 0, k);
        const inA = ss(appear + i * 0.055, appear + i * 0.055 + 0.18, t);
        const y = mix(ty, BEAM_Y, k);
        if (k < 1) {
          if (code > 32) glyphs.add(code, x, y, z, TS * (1 - 0.35 * k), blend(times(WHITE, 1.15), YELLOW, k), inA);
        }
        // shards: four hex characters per letter, pulled into the capsule
        const s0 = melt + order * 0.75 + 0.62; const q = ramp(s0, s0 + 0.62, t);
        if (q > 0 && q < 1) for (let j = 0; j < 7; j += 1) {
          const id = i * 7 + j; const e = Math.sin(q * Math.PI); const f = frame.hex[id % frame.size];
          glyphs.add(f.charCodeAt(j & 1), mix(kx, packX, q) + rnd(id) * 0.3 * e, BEAM_Y + rnd(id + 40) * 0.62 * e, rnd(id + 80) * 0.62 * e, 0.2 + 0.07 * e, times(YELLOW, 1.4), 1 - easeIn(q) * 0.4);
        }
      } else if (t > land) {
        const at = land + (dir > 0 ? i / n : (n - 1 - i) / n) * 0.35; const q = ramp(at, at + 0.75, t);
        const X = other + (i * TA - w / 2); const e = easeOut(q); const out = 1 - ss(done - 0.6, done, t);
        if (q > 0.55 && code > 32) glyphs.add(code, X, ty, 0.75, TS, blend(YELLOW, times(WHITE, 1.15), ss(0.7, 1, q)), ss(0.55, 0.85, q) * out);
        if (q > 0 && q < 0.9) for (let j = 0; j < 7; j += 1) {
          const id = i * 7 + j; const a = Math.sin(e * Math.PI); const f = frame.hex[id % frame.size];
          glyphs.add(f.charCodeAt(j & 1), mix(-packX, X, e) + rnd(id) * 0.35 * a, mix(BEAM_Y, ty, e) + rnd(id + 40) * 0.8 * a, 0.75 * e + rnd(id + 80) * 0.6 * a, 0.22, times(YELLOW, 1.3), 1 - ss(0.55, 0.9, q));
        }
      }
    }
    // the plaintext you typed stays on your own screen, dimmed
    if (t > launch + 0.4) {
      const a = 0.42 * ss(launch + 0.4, launch + 1.2, t) * (1 - ss(done - 0.6, done, t));
      glyphs.text(text, sx - w / 2, from === you ? BEAM_Y : BEAM_Y - 0.55, 0.75, TS, WHITE, a);
    }
    return { x: cx, u };
  }

  /* ---------- one frame ---------- */
  const V = (x, y, z) => new T.Vector3(x, y, z);
  const labels = {};
  hud.querySelectorAll('[data-hud]').forEach((el) => { labels[el.dataset.hud] = el; });
  const tmp = new T.Vector3();
  function label(name, x, y, z, a, dx = 0, dy = 0) {
    const el = labels[name];
    const on = a > 0.02;
    if (el.hidden === on) el.hidden = !on;
    if (!on) return;
    tmp.set(x, y, z).project(camera);
    if (Math.abs(tmp.x) > 1 || tmp.z > 1) { el.style.opacity = '0'; return; }
    const half = el.offsetWidth / 2 + 10;
    const px = clamp((tmp.x * 0.5 + 0.5) * cssW + dx, half, Math.max(half, cssW - half)); const py = clamp((0.5 - tmp.y * 0.5) * cssH + dy, 16, cssH - 60);
    el.style.transform = 'translate(-50%, -50%) translate(' + px.toFixed(1) + 'px,' + py.toFixed(1) + 'px)';
    el.style.opacity = Math.min(1, a).toFixed(3);
  }
  function say(el, text) { if (el.textContent !== text) el.textContent = text; }

  let xray = false;
  function setXray(on) {
    xray = on;
    solids.forEach(([m, mat]) => { m.material = on ? wireMat : mat; });
    say(labels.frame, '{"t":"f","c":1,\n "iv":"' + fromYou.nonce.join('') + '",\n "ct":"' + fromYou.hex.slice(0, 14).join('') + '…"}\n' + fromYou.size + ' bytes, sealed in this tab');
  }

  const orbit = { x: 0, y: 0, tx: 0, ty: 0 };
  function side(s, t, o) {
    const x = s.sign * S;
    s.g.position.x = x;
    s.mono.position.y = o.rise;
    s.mono.visible = o.lit > 0.003 && !o.hide;
    s.mat.envMapIntensity = 1.15 * o.lit; s.slab.envMapIntensity = 0.5 * o.lit; s.cliff.material.uniforms.uLit.value = o.lit;
    s.hidden.forEach((m) => { m.visible = !o.hide; });
    if (!o.hide) {
      const e = 0.3 * o.lit * (1 - o.dark);
      box(x, 2.35 + o.rise, -0.3, 2.07, 4.27, 0.57, 1.3, WHITE, e * 0.75);
      const edge = x - s.sign * 2;
      lines.add(edge, 0.01, 1.7, edge + s.sign * 9, 0.01, 1.7, 1.4, STEEL, 0.55 * o.lit);
      lines.add(edge, 0.01, 1.7, edge, 0.01, -6, 1.4, STEEL, 0.4 * o.lit);
      glows.add(x, 0.12, 0.2, 4.2, 0.5, WHITE, 0.07 * o.lit);
      // memory in the vault
      const wipe = o.wipe; const rows = 6;
      for (let r = 0; r < rows; r += 1) for (let c = 0; c < 8; c += 1) {
        const id = r * 8 + c; const y = -0.52 - r * 0.25; const gx = (c < 4 ? -1.72 + c * 0.36 : 0.64 + (c - 4) * 0.36);
        const front = wipe * (rows + 1.5) - r - hash(id) * 0.5; let v = s.ram[id]; let col = STEEL; let a = 0.5 * o.lit * o.mem;
        if (hash(id + Math.floor(live * 2.5) * 0.37) > 0.955) { v = Math.floor(hash(id + Math.floor(live * 9)) * 256); a *= 1.8; col = YELLOW; }
        if (o.scramble > 0 && front < 0.6) { v = Math.floor(hash(id * 3.3 + Math.floor(live * 16)) * 256); col = RED; a = 0.95 * o.scramble; }
        if (front >= 0.6) { v = 0; col = blend(RED, STEEL, clamp((front - 0.6) * 0.5)); a = mix(0.9, 0.34, clamp((front - 0.6) * 0.5)); }
        const h = hex2(v);
        glyphs.add(h.charCodeAt(0), x + gx, y, 0.8, 0.23, col, a); glyphs.add(h.charCodeAt(1), x + gx + 0.125, y, 0.8, 0.23, col, a);
      }
      if (wipe > 0 && wipe < 1) {
        const y = -0.4 - wipe * 1.65; lines.add(x - 1.86, y, 1.0, x + 1.86, y, 1.0, 3, times(RED, 2), 1); glows.add(x, y, 1.0, 4.4, 0.5, RED, 0.5);
      }
      s.shutters.forEach((m) => { m.position.set(m.userData.k * mix(0.95, 0.31, o.shut), 0.045, 1.15); m.visible = !o.hide && o.mem > 0; });
    }
    // key pair
    const p = o.pub; const q = o.priv; const spin = Math.sin(live * 0.7) * 0.42 + 0.12; const cr = 1 - ss(0.0, 0.35, o.ash);
    s.lock.visible = o.key * cr > 0.02 && !o.hide; s.key.visible = s.lock.visible;
    s.lock.position.set(0, p, 1.15 * o.keyZ); s.key.position.set(0, q, 1.15);
    s.lock.rotation.y = spin; s.key.rotation.y = spin;
    s.skin[0].emissive.setRGB(...times(blend(YELLOW, RED, o.heat), 0.03 + 0.1 * o.pubGlow + o.heat * 0.6));
    s.skin[1].emissive.setRGB(...times(blend(WHITE, RED, o.heat), 0.05 + o.heat * 0.6));
    if (o.key > 0.01 && !o.hide) {
      const cA = blend(blend(WHITE, YELLOW, Math.max(o.pubGlow, 0.25)), RED, o.heat);
      glows.add(x, p + 0.4, 1.15 * o.keyZ, 2.3, 2.3, cA, (0.12 + 0.3 * o.pubGlow) * o.key * cr);
    }
    s.swarm.put(live, { x: 0, y: o.swarmY, z: 1.15 * (o.ash > 0 ? o.keyZ : 1), gather: o.gather, ash: o.ash, fold: o.ash > 0 ? p - q : 0.0, alpha: o.swarmA, spin: spin, color: o.ash > 0 ? blend(RED, STEEL, ss(0.2, 0.7, o.ash)) : blend(WHITE, YELLOW, 0.35 + 0.65 * o.gather), size: 1.0 });
  }

  let live = 0;
  function draw(t, tamper, dt, idle) {
    live = idle;
    glyphs.begin(); lines.begin(); glows.begin();
    const b = t - BURN; const burned = !tamper && b > 0;
    const inTunnel = hump(22.9, 23.7, 32.0, 32.9, t) * (tamper ? 1 - ss(30.0, 30.9, t) : 1);
    const hide = inTunnel > 0.94;
    const dimSides = 1 - inTunnel;
    const inhale = burned ? hump(0, 0.24, 0.27, 0.34, b) : 0;

    /* sides */
    const forge = (at) => { // key making, relative to its start
      const d = t - at; return {
        gather: ramp(2.6, 4.4, d), swarmA: ss(0, 0.9, d) * (1 - ss(4.4, 5.0, d)), key: ss(4.25, 4.5, d), split: easeOut(ramp(5.9, 6.5, d)), drop: easeIn(ramp(6.3, 7.4, d)), shut: easeIn(ramp(7.2, 7.5, d)), glow: ss(6.0, 7.2, d), up: ss(9.3, 11.0, d)
      };
    };
    const kY = forge(0);
    const s0 = 15.0; const dS = (t - s0) * 2.6 + 1.6; // Sam does the same, faster
    const kS = { gather: ramp(2.6, 4.4, dS), swarmA: ss(1.6, 2.4, dS) * (1 - ss(4.4, 5.0, dS)), key: ss(4.25, 4.5, dS), split: easeOut(ramp(5.6, 6.3, dS)), drop: easeIn(ramp(6.0, 7.4, dS)), shut: easeIn(ramp(7.2, 7.8, dS)), glow: ss(6, 7.4, dS), up: ss(8, 11.5, dS) };
    const heat = burned ? ss(1.6, 2.7, b) : 0; const ashK = burned ? ramp(2.6, 4.9, b) : 0;
    const wipeY = burned ? ramp(1.55, 2.9, b) : 0; const wipeS = burned ? ramp(1.75, 3.1, b) : 0;
    const scr = burned ? hump(0.7, 0.85, 3.0, 3.2, b) : 0;
    const make = (k, lit, rise, wipe) => {
      const c = 2.4; const pub = mix(c + 0.1 * k.split, 3.05, k.up); const priv = c - 0.42 * k.split - k.drop * 2.4;
      return { lit: lit * dimSides * (1 - inhale * 0.9), dark: inhale, rise, hide, wipe, scramble: scr, mem: k.shut * 0.75 + 0.25 * ss(5, 7, t), shut: burned ? k.shut * (1 - easeOut(ramp(0.6, 0.9, b))) : k.shut,
        key: k.key, pub, priv, keyZ: mix(1, 0.62, k.up), pubGlow: k.glow * (1 - heat), heat, ash: ashK, gather: ashK > 0 ? 1 : k.gather, swarmA: ashK > 0 ? 1 - ss(0.8, 1, ashK) : k.swarmA, swarmY: ashK > 0 ? 3.05 : c };
    };
    const litY = mix(0.05, 1, ss(4.4, 7.4, t)); const litS = ss(10.0, 12.0, t);
    side(you, t, make(kY, litY, 0, wipeY));
    side(sam, t, make(kS, litS, -5.2 * (1 - easeOut(ramp(9.9, 12.0, t))), wipeS));
    far.material.uniforms.uLit.value = ss(6, 11, t) * dimSides * (1 - inhale); far.visible = !hide;

    /* act 1: the cut and the slam */
    const glint = hump(5.4, 5.7, 5.9, 6.3, t);
    if (glint > 0) { glows.add(-S, 2.4, 1.4, 2.6, 0.3, WHITE, glint); glows.add(-S, 2.4, 1.4, 1.2, 1.2, YELLOW, glint * 0.8); }
    const wave = hit(7.5, t, 1.6); const waveS = hit(s0 + 2.38, t, 1.8);
    const fw = floorMat.uniforms.uWave.value;
    if (waveS > 0.02) fw.set(S, (t - s0 - 2.38) * 3.6, waveS * 0.5, 0); else fw.set(-S, (t - 7.5) * 3.4, wave * 0.7, 0);
    floorMat.uniforms.uLit.value.set(litY * dimSides * (1 - inhale), litS * dimSides * (1 - inhale));
    const cY = times(blend(YELLOW, RED, heat), kY.key * (0.35 + 0.65 * kY.glow) * (1 - ashK) * dimSides * (1 - 0.6 * kY.up)); const cS = times(blend(YELLOW, RED, heat), kS.key * kS.glow * (1 - ashK) * dimSides * (1 - 0.6 * kS.up));
    floorMat.uniforms.uPoolY.value.set(...cY); floorMat.uniforms.uPoolS.value.set(...cS);
    lampYou.position.set(-S, mix(2.7, 4.8, kY.up), 2.2); lampYou.color.setRGB(...cY); lampYou.intensity = 0;
    lampSam.position.set(S, mix(2.7, 4.8, kS.up), 2.2); lampSam.color.setRGB(...cS); lampSam.intensity = 0;

    /* act 2: invite, relay, tap, direct route */
    const cubeY = 3.35; const cubeIn = easeOut(ramp(12.5, 13.1, t)); const boom = ramp(19.15, 19.5, t); const cube = cubeIn * (1 - easeIn(boom));
    const packetA = ramp(11.8, 12.6, t);
    if (packetA > 0 && packetA < 1) {
      const k = ss(0, 1, packetA);
      for (let i = 0; i < 14; i += 1) { const q = clamp(k - i * 0.014); glows.add(mix(-S + 1, 0, q), mix(BEAM_Y, cubeY, q) + Math.sin(q * Math.PI) * 0.7, 0.2, 0.5 - i * 0.025, 0.5 - i * 0.025, YELLOW, 1 - i / 14); }
    }
    if (cube > 0.01) {
      const spin = live * 0.5; const z = 1.0 * cube; const hot = 0.65 + 0.2 * Math.sin(live * 5);
      box(0, cubeY, 0, z, z, z, 2.2, times(YELLOW, 1.3), hot, spin); box(0, cubeY, 0, z * 0.62, z * 0.62, z * 0.62, 1.2, YELLOW, 0.35, -spin * 1.4);
      glows.add(0, cubeY, 0, 3 * z, 3 * z, YELLOW, 0.28 + boom);
      for (let i = 0; i < 46; i += 1) {
        const h = fromYou.hex[(i * 5 + Math.floor(live * 3 + hash(i) * 3)) % fromYou.size];
        glyphs.add(h.charCodeAt(i & 1), rnd(i) * 0.3 * z, cubeY + rnd(i + 70) * 0.3 * z, rnd(i + 140) * 0.3 * z, 0.13, YELLOW, 0.75);
      }
    }
    const grab = ramp(16.5, 17.1, t);
    if (grab > 0 && grab < 1) for (let i = 0; i < 12; i += 1) { const q = clamp(ss(0, 1, grab) - i * 0.016); glows.add(mix(0, S - 1, q), mix(cubeY, BEAM_Y, q) + Math.sin(q * Math.PI) * 0.4, 0.2, 0.45, 0.45, YELLOW, 1 - i / 12); }
    ash.put(live, { x: 0, y: cubeY, z: 0, gather: 1, ash: ramp(19.35, 21.8, t), alpha: t > 19.3 && t < 21.8 ? 1 : 0, color: blend(YELLOW, STEEL, ss(20, 21.6, t)), size: 0.9 });

    const tryA = hump(17.0, 17.3, 18.95, 19.03, t); const snap = 19.0;
    if (tryA > 0) {
      const f = Math.floor(live * 13);
      for (let i = 0; i < 12; i += 1) [-1, 1].forEach((k) => {
        const id = f * 1.7 + i * 13.3 + k * 91; if (hash(id) < 0.35) return;
        const reach = mix(0.25, 1.02, ramp(17, 18.9, t)) * (0.55 + 0.45 * hash(id + 5));
        bolt(k * (S - 1), mix(0.8, 4.1, hash(i + k * 7 + 9)), 0, k * (S - 1) * (1 - reach), BEAM_Y + rnd(id + 3) * 1.6, rnd(id + 8) * 1.1, id, 0.42, 1.1, i % 3 ? times(WHITE, 1.2) : times(YELLOW, 1.7), 0.8 * tryA, 26);
      });
      [-1, 1].forEach((k) => glows.add(k * (S - 1), BEAM_Y, 0, 1.6, 3.6, YELLOW, 0.28 * tryA));
    }

    /* the direct beam, until it is cut */
    const cutAt = tamper ? SEVER : BURN + 0.27;
    const on = t < snap || t > cutAt ? 0 : 1;
    const redBeam = tamper ? ss(28.3, 28.6, t) : ss(0.02, 0.16, b);
    const beamC = blend(YELLOW, RED, redBeam);
    const len = 2 * (S - 1); const wobble = hit(snap, t, 6) * 0.3;
    beam.visible = on > 0;
    if (on) {
      const fade = 1 - inTunnel * 0.8; const pulse = 1 + hit(snap, t, 3) * 2;
      beam.position.set(0, BEAM_Y + Math.sin(live * 90) * wobble * 0.3, 0); beam.scale.set(len, 1, 1);
      beam.material.uniforms.uCol.value.setRGB(...times(beamC, 1.5)); const quiet = 1 - 0.62 * hump(34, 35, 47, 48, t);
      beam.material.uniforms.uA.value = 0.6 * quiet * (1 - inTunnel) * (0.8 + 0.2 * pulse); beam.material.uniforms.uT.value = live;
      if (!hide) lines.add(-S + 1, BEAM_Y, 0, S - 1, BEAM_Y, 0, 2.2 + wobble * 8, times(blend(beamC, WHITE, 0.45), 1.7), fade * quiet);
      [-1, 1].forEach((k) => glows.add(k * (S - 1), BEAM_Y, 0.1, 1.3, 1.3, beamC, 0.55 * fade));
      glows.add(0, BEAM_Y, 0, len * 1.2, 1.5, beamC, 0.07 * fade * pulse * quiet);
    }
    lampMid.position.set(0, BEAM_Y, 1); lampMid.color.setRGB(...beamC); lampMid.intensity = on * 7 * dimSides + cube * 5;
    const since = t - cutAt;
    if (since > 0 && since < 2.2) {
      const N = 340; const f = 1 - ss(0.5, 2.2, since);
      for (let i = 0; i < N; i += 1) {
        const x = rnd(i) * (S - 1); const start = Math.abs(x) / (S - 1) * 0.16; const k = since - start; if (k < 0) continue;
        const e = 1 - Math.exp(-k * 2.4); const a = hash(i + 50) * 6.283; const r = e * (0.3 + hash(i + 90) * 2.3); const L = 0.08 + hash(i + 130) * 0.34; const tw = a + k * rnd(i + 170) * 7;
        const px = x + rnd(i + 210) * e * 1.2; const py = BEAM_Y + Math.sin(a) * r + k * 0.12; const pz = Math.cos(a) * r;
        lines.add(px, py, pz, px + Math.cos(tw) * L, py + Math.sin(tw) * L, pz + Math.sin(tw * 1.3) * L, 1.8, times(blend(RED, WHITE, hash(i * 1.7 + 333.3) > 0.86 ? 0.7 : 0), 1.6), f * (0.4 + 0.6 * hash(i + 7)));
      }
      glows.add(0, BEAM_Y, 0, len * 1.5 * (1 + since), 4, RED, 0.75 * Math.exp(-since * 5));
    }

    /* act 3: tumblers */
    const drum = hump(22.9, 23.8, tamper ? 30.2 : 31.7, tamper ? 30.7 : 32.6, t);
    drums.visible = false;
    if (drum > 0.01) {
      const apart = ss(25.7, 27.0, t); const rip = tamper ? ss(28.3, 28.7, t) * (1 + 5 * easeIn(ramp(29.2, 30.6, t))) : 0;
      const m = new T.Matrix4(); const qn = new T.Quaternion(); const X = V(1, 0, 0);
      drums.visible = apart > 0.35; drumMat.opacity = ss(0.35, 0.9, apart) * drum;
      for (let who = 0; who < 2; who += 1) {
        const dir = who ? -1 : 1; const R = who ? DR : mix(DR * 1.42, DR, apart);
        const cy = BEAM_Y + dir * 1.02 * apart; const codes = who && tamper ? FORGED : SAFETY;
        for (let i = 0; i < 12; i += 1) {
          const L = LOCK_AT + i * LOCK_GAP; const d = L - t; const locked = !tamper && d <= 0;
          let rot = d > 0 ? dir * (0.5 * d + 0.55 * Math.pow(Math.max(0, d), 1.35)) * (1 + 0.13 * i / 12) : dir * 0.1 * Math.exp(d * 9) * Math.cos(d * 38);
          if (tamper) { const d2 = 28.2 - t; rot = d2 > 0 ? dir * (0.5 * d2 + 0.5 * Math.pow(d2, 1.35)) : dir * rnd(i + who * 20 + Math.floor(live * 11)) * 0.035 * (1 + rip); }
          const flash = locked ? Math.exp(d * 5) : 0;
          const bad = tamper ? ss(28.2, 28.4, t) : 0;
          const c = blend(times(blend(YELLOW, GREEN, locked ? 1 : 0), 1 + flash * 1.8), times(RED, 1.35), bad);
          const jx = tamper ? rnd(i * 3 + who) * rip * 0.16 : 0; const jy = tamper ? rnd(i * 5 + who + 9) * rip * 0.2 : 0; const jz = tamper ? rnd(i * 7 + who + 4) * rip * 0.22 : 0;
          const x = (i - 5.5) * DW + jx; const y0 = cy + jy;
          m.makeRotationX(0); qn.setFromAxisAngle(X, rot); m.compose(V(x, y0, jz), qn, V(1, R / DR, R / DR)); drums.setMatrixAt(who * 12 + i, m);
          for (let r = 0; r < 15; r += 1) {
            const a = (2 - (r % 5)) * 0.4 + Math.floor(r / 5) * Math.PI * 2 / 3 + rot; const ca = Math.cos(a); const sa = Math.sin(a);
            const face = mix(0.6, ss(0.42, 0.86, ca), apart); if (face < 0.02) continue;
            glyphs.add(codes[i].charCodeAt(r % 5), x, y0 + sa * (R + 0.012), jz + ca * (R + 0.012), 0.37, c, drum * face, [1, 0, 0], [0, ca, -sa]);
          }
          const rim = apart > 0.5 ? 26 : 34; const edge = x - DW / 2 + 0.01;
          for (let k = 0; k < rim; k += 1) {
            const a0 = k / rim * 6.2832 + rot; const a1 = a0 + 6.2832 / rim * (who ? 0.94 : 0.6); const cz = Math.cos(a0); if (apart > 0.9 && cz < -0.1) continue;
            lines.add(edge, y0 + Math.sin(a0) * R, jz + cz * R, edge, y0 + Math.sin(a1) * R, jz + Math.cos(a1) * R, 1.1 + flash, c, drum * (0.3 + 0.5 * flash) * mix(1, 0.75, apart));
          }
          if (flash > 0.05) glows.add(x, y0, R, 1.0, 2.0, GREEN, flash * 0.55);
          if (bad > 0 && i % 2 === 0) for (let k = 0; k < 5; k += 1) {
            const id = i * 31 + who * 77 + k; const q = (live * 1.6 + hash(id)) % 1; const sx = x + rnd(id + 3) * q * 1.3; const sy = y0 + rnd(id + 5) * q * 1.4 - q * q * 0.6; const sz = R + q * 0.7;
            lines.add(sx, sy, sz, sx + rnd(id + 3) * 0.13, sy + rnd(id + 5) * 0.13 - q * 0.1, sz, 1.6, times(RED, 2), (1 - q) * drum * bad);
          }
        }
      }
      drums.instanceMatrix.needsUpdate = true;
      // a voice call between the two rows
      const call = drum * ss(26.6, 27.2, t);
      if (call > 0.01 && !(tamper && t > 28.6)) {
        let py = 0; const n = 90;
        for (let i = 0; i <= n; i += 1) {
          const k = i / n; const x = mix(-3, 3, k); const e = Math.sin(k * Math.PI) * (0.35 + 0.65 * Math.abs(Math.sin(live * 3.1) * Math.sin(live * 7.3)));
          const y = BEAM_Y + (Math.sin(k * 60 + live * 19) * 0.6 + Math.sin(k * 113 - live * 31) * 0.4) * e * 0.13;
          if (i) lines.add(x - 6 / n, py, 0.95, x, y, 0.95, 1.4, WHITE, 0.7 * call); py = y;
        }
      }
    }
    const shA = tamper ? 0 : ss(31.3, 31.7, t) * (1 - ss(-0.05, 0.1, b)) * mix(1, 0.2, ss(34, 35, t));
    shield.visible = shA > 0.01;
    if (shield.visible) { shield.position.set(0, BEAM_Y, 0); shield.scale.set(len, 1, 1); const w = shield.material.uniforms; w.uA.value = shA; w.uFront.value = easeOut(ramp(31.4, 33.2, t)) * 1.05; w.uSpan.value = S - 1; }

    /* act 4: the kiln and two messages */
    const kA = hump(34.2, 35.2, 47.2, 48, t); kiln.visible = kA > 0.01 && !tamper;
    let flying = null;
    capsuleYou.visible = false; capsuleSam.visible = false;
    if (!tamper) {
      flying = message(t, TEXT_YOU, fromYou, you, [34.5, 36.0, 37.9, 41.2, 47.9], capsuleYou);
      message(t, TEXT_SAM, fromSam, sam, [42.6, 43.4, 44.3, 45.5, 47.9], capsuleSam);
    }
    if (kiln.visible) {
      const atSam = ss(41.6, 42.6, t); const kx = atSam < 0.5 ? -(S - 1.95) : S - 1.95; const sc = kA * Math.abs(atSam * 2 - 1);
      kiln.position.set(kx, BEAM_Y, 0); kiln.scale.setScalar(Math.max(0.001, sc));
      const click = atSam < 0.5 ? easeOut(ramp(35.95, 36.15, t)) : 1 + easeOut(ramp(43.5, 43.7, t)); wheel.rotation.x = click * Math.PI / 12; kilnRings[1].rotation.z = live * 0.3;
      const work = Math.max(hump(36.4, 36.8, 37.7, 38.1, t), hump(43.7, 43.9, 44.3, 44.6, t));
      glows.add(kx, BEAM_Y, 0, 2.4 * sc, 2.4 * sc, YELLOW, 0.12 + 0.6 * work);
      [-0.42, 0.42].forEach((o) => { for (let i = 0; i < 44; i += 1) { const a = i / 44 * 6.2832; const a1 = a + 0.143; lines.add(kx + o * sc, BEAM_Y + Math.sin(a) * 0.49 * sc, Math.cos(a) * 0.49 * sc, kx + o * sc, BEAM_Y + Math.sin(a1) * 0.49 * sc, Math.cos(a1) * 0.49 * sc, 1.8, YELLOW, (0.35 + 0.65 * work) * kA); } });
    }

    /* the tap */
    const scan1 = hump(13.7, 14.0, 14.8, 15.0, t); const recoil = hit(14.85, t, 1.6) * ss(14.85, 15.0, t);
    const lunge = tamper ? 0 : hump(38.5, 38.75, 40.35, 40.9, t);
    const blind = tamper ? 0 : hump(32.0, 32.9, 37.4, 38.3, t);
    const riseT = easeOut(ramp(10.6, 13.0, t)); const tapY = mix(-9, -1.0, riseT) - recoil * 0.35 + lunge * 0.3 - blind * 0.25 - (burned ? ss(0.3, 2, b) * 4 : 0);
    tap.visible = !hide && riseT > 0.01;
    let aim = V(Math.sin(live * 0.5) * 2.6, 3, 1.2); aim = aim.lerp(V(0, cubeY, 0), Math.max(scan1, ss(13, 13.6, t) * (1 - ss(15, 16, t))));
    const ts = clamp((S - 2) / 1.95, 0.42, 1); tap.scale.setScalar(ts); tap.position.set(0, tapY, 0.4); tap.rotation.set(-0.1, 0, 0);
    const lamp = riseT * (1 - blind) * dimSides * (burned ? 1 - ss(0, 0.3, b) : 1); const mouth = V(0, tapY + 1.26 * ts, 0.0);
    lampTap.position.set(0, tapY + 1.9 * ts, 1.2); lampTap.intensity = lamp * (2 + 6 * scan1 + 8 * lunge);
    you.cliff.material.uniforms.uTap.value = lamp * 0.5; sam.cliff.material.uniforms.uTap.value = lamp * 0.5;
    if (tap.visible) {
      glows.add(mouth.x, mouth.y, mouth.z, 0.9 * ts, 0.6 * ts, WHITE, lamp * (0.35 + 0.5 * scan1 + 0.6 * lunge));
      const cs = Math.cos(0.1); const sn = Math.sin(0.1); const up = [0, cs, -sn]; const right = [1, 0, 0];
      const at = (x, y) => [x * ts, tapY + (y * cs) * ts, 0.4 - y * sn * ts]; // the front face leans back a little
      const write = (str, x, y, size, c, a) => { for (let i = 0; i < str.length; i += 1) glyphs.add(str.charCodeAt(i), ...at(x + i * size * 0.52, y), size * ts, c, a, right, up); };
      const shut = blind > 0.5; const got = scan1 > 0.3 || lunge > 0.3 || recoil > 0.12; const on = riseT * dimSides * (burned ? 1 - ss(0, 0.4, b) : 1);
      const screen = shut ? STEEL : YELLOW; const strong = got ? 1.25 : 0.5;
      write(shut ? 'NETWORK  NO SIGNAL' : got ? 'NETWORK  CAPTURING' : 'NETWORK  LISTENING', -TW / 2 + 0.16, 0.77, 0.21, shut ? STEEL : WHITE, on * 0.95);
      const src = t > 43 ? fromSam : fromYou; const roll = Math.floor(live * (got ? 9 : 2.2));
      for (let r = 0; r < 5; r += 1) for (let c = 0; c < 10; c += 1) {
        const id = r * 10 + c; const h = shut ? '--' : src.hex[(id + roll * 10) % src.size];
        const flick = shut ? 0.25 : 0.55 + 0.45 * hash(id + roll * 3.1);
        write(h, -TW / 2 + 0.16 + c * 0.288, 0.46 - r * 0.245, 0.25, times(screen, strong), on * flick);
      }
      if (!shut) { const p = at(0, 0.13); glows.add(p[0], p[1], p[2] + 0.1, 4.4 * ts, 2.6 * ts, YELLOW, on * (got ? 0.2 : 0.07)); }
      leds.forEach(([x, y], i) => { const busy = !shut && hash(i + Math.floor(live * (got ? 12 : 4)) * 1.3) > 0.45; const p = at(x, y); glows.add(p[0], p[1], p[2] + 0.02, 0.1 * ts, 0.1 * ts, busy ? (i % 5 ? YELLOW : GREEN) : STEEL, on * (busy ? 1.6 : 0.25)); });
    }
    const target = lunge > 0.01 && flying ? V(flying.x, BEAM_Y, 0) : scan1 > 0.01 ? V(0, cubeY, 0) : mouth.clone().addScaledVector(V(aim.x, aim.y + 3, aim.z).sub(mouth).normalize(), 8);
    cone.aim(mouth, target, lunge > 0.01 ? 1.5 : scan1 > 0.01 ? 1.5 : 1.7, hide ? 0 : lamp * (0.045 + 0.4 * scan1 + 0.34 * lunge) * (1 - recoil), live);
    // what the scan gets back: noise
    const sh = t - 14.0;
    if (sh > 0 && sh < 2.2) for (let i = 0; i < 170; i += 1) {
      const k = sh - hash(i + 2) * 0.85; if (k <= 0 || k > 1.25) continue;
      const a = hash(i + 40) * 6.283; const c = rnd(i + 80); const q = Math.sqrt(1 - c * c); const r = 0.45 + easeOut(k / 1.25) * (1.0 + 1.7 * hash(i + 120)); const f = 1 - ss(0.5, 1.25, k);
      const x = Math.cos(a) * q * r; const y = cubeY + (c * 0.8 + 0.25) * r; const z = Math.sin(a) * q * r;
      if (i % 2) glyphs.add(fromYou.hex[i % fromYou.size].charCodeAt(0), x, y, z, 0.24, times(YELLOW, 1.5), f);
      else lines.add(x, y, z, x + Math.cos(a) * q * 0.3, y + c * 0.24, z + Math.sin(a) * q * 0.3, 1.8, times(YELLOW, 1.7), f);
    }

    /* the intruder */
    const iA = tamper ? ss(18.6, 19.2, t) * (1 - ss(SEVER, SEVER + 0.4, t)) : 0; intruder.visible = iA > 0.01 && !hide;
    if (intruder.visible) { intruder.position.set(0, BEAM_Y + (1 - iA) * 4, 0); intruder.rotation.y = live * 1.4; intruder.rotation.z = Math.sin(live * 9) * 0.05; glows.add(0, intruder.position.y, 0, 3, 3, RED, 0.5 * iA); }

    /* act 5 ending */
    const p5 = burned ? b : -1;
    const squash = burned ? easeIn(ramp(4.35, 4.85, p5)) : 0; const pinch = burned ? easeIn(ramp(4.95, 5.4, p5)) : 0;
    post.uSquash.value = squash; post.uPinch.value = pinch; post.uVoid.value = burned ? ss(5.4, 5.75, p5) : 0;
    const fl = Math.max(hit(4.4, t, 7) * 0.05, hit(snap, t, 6) * 0.07); const rf = (burned ? hit(BURN + 0.27, t, 5) : 0) * 0.16 + (tamper ? hit(SEVER, t, 5) * 0.13 : 0);
    post.uFlash.value.set(fl + rf, fl * 0.85 + rf * 0.12, fl * 0.5 + rf * 0.14);
    post.uAb.value = 0.06 + hit(4.4, t, 4) * 0.6 + hit(snap, t, 5) * 0.8 + lunge * 0.45 + (burned ? hit(BURN + 0.27, t, 3) * 1.6 : 0) + (tamper ? hump(28.2, 28.4, 30, 31, t) * 0.8 : 0);
    post.uDim.value = 1 * (1 - inhale * 0.65); post.uT.value = live; post.uXray.value = xray ? 1 : 0; floorMat.uniforms.uXray.value = xray ? 1 : 0;

    if (lunge > 0.01 && flying) { // tactical reticle
      const x = flying.x; const k = mix(2.2, 1, easeOut(ramp(38.55, 38.95, t))); const w = 0.62 * k; const h = 0.36 * k; const c = times(WHITE, 1.4);
      [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([sx, sy]) => { lines.add(x + sx * w, BEAM_Y + sy * h, 0.2, x + sx * (w - 0.18), BEAM_Y + sy * h, 0.2, 2, c, lunge); lines.add(x + sx * w, BEAM_Y + sy * h, 0.2, x + sx * w, BEAM_Y + sy * (h - 0.14), 0.2, 2, c, lunge); });
    }

    /* camera */
    const k = shotAt(tamper ? SHOT_TAMPER : SHOT, t);
    let tx = k[1] * S + k[2]; const track = tamper ? 0 : hump(38.1, 38.7, 40.4, 41.0, t); if (flying && track) tx = mix(tx, flying.x, track);
    const e = 1 - Math.pow(0.002, dt); orbit.x += (orbit.tx - orbit.x) * e; orbit.y += (orbit.ty - orbit.y) * e;
    const az = (k[5] + orbit.x * 8 + Math.sin(live * 0.31) * 0.8) * Math.PI / 180; const el = clamp(k[6] + orbit.y * 6, -4, 40) * Math.PI / 180;
    const tan = Math.tan(k[10] * Math.PI / 360); const dist = Math.max((k[7] * S + k[8]) / (tan * aspect * (1 - 2 * frameAt.x)), k[9] / (tan * (1 - 2 * Math.abs(frameAt.y))));
    const shake = hit(7.5, t, 5) * 0.05 + (burned ? hit(BURN + 0.27, t, 2.4) * 0.12 : 0) + (tamper ? hump(28.3, 28.4, 30.4, 31, t) * 0.03 + hit(SEVER, t, 3) * 0.1 : 0);
    const look = V(tx + Math.sin(live * 71) * shake, k[3] + Math.sin(live * 83 + 1) * shake, k[4]);
    camera.fov = k[10]; camera.setViewOffset(cssW, cssH, -frameAt.x * cssW, -frameAt.y * cssH, cssW, cssH);
    camera.position.set(look.x + Math.sin(az) * Math.cos(el) * dist, look.y + Math.sin(el) * dist, look.z + Math.cos(az) * Math.cos(el) * dist); camera.lookAt(look); camera.updateMatrixWorld();

    glyphs.end(); lines.end(); glows.end();

    /* mirror pass, then the picture */
    renderer.info.reset();
    if (!hide && !small && post.uVoid.value < 1 && t > 0.2) {
      mirror.fov = camera.fov; mirror.aspect = aspect * (1 + 2 * frameAt.x); mirror.updateProjectionMatrix(); mirror.position.set(camera.position.x, -camera.position.y, camera.position.z); mirror.up.set(0, -1, 0); mirror.lookAt(look.x, -look.y, look.z); mirror.updateMatrixWorld();
      floorMat.uniforms.uVP.value.multiplyMatrices(mirror.projectionMatrix, mirror.matrixWorldInverse);
      const off = [...you.hidden, ...sam.hidden, far, tap, cone, ...[you, sam].filter((o) => o.key.position.y < 1.3).map((o) => o.key)].filter((m) => m.visible);
      off.forEach((m) => { m.visible = false; }); shared.uClipY.value = 0.0;
      renderer.setRenderTarget(mirrorRT); renderer.render(scene, mirror); renderer.setRenderTarget(null);
      off.forEach((m) => { m.visible = true; }); shared.uClipY.value = -100;
    }
    composer.render();

    /* overlay */
    const gone = burned ? 1 - ss(0.2, 0.5, b) : 1; const names = (1 - ss(0.05, 0.3, inTunnel)) * gone;
    label('you', -S, 0.62, 0, ss(7.6, 8.4, t) * names * (1 - track)); label('sam', S, 0.62, 0, ss(11.6, 12.2, t) * names * (1 - track));
    label('relay', 0, cubeY - 0.92, 0, cube > 0.6 ? 1 : 0); if (cube > 0.5) say(labels.relay, 'RELAY COPY EXPIRES IN ' + (120 - (t - 12.6)).toFixed(2) + ' s');
    const capA = lunge > 0.6 ? 1 : 0; label('capture', flying ? flying.x : 0, BEAM_Y + 0.62, 0, capA, 0, cssW < 600 ? -30 : -34); if (capA) say(labels.capture, 'CAPTURED ' + fromYou.size + ' BYTES\nNO KEY. NOT READABLE.');
    label('nonce', (t < 42 ? -1 : 1) * (S - 1.95), BEAM_Y + 0.95, 0, tamper ? 0 : Math.max(hump(35.6, 35.9, 37.6, 37.9, t), hump(43.3, 43.5, 44.2, 44.5, t)), 0, -6);
    if (t < 42) say(labels.nonce, 'NONCE ' + (t < 36.05 ? fromYou.nonce.slice(0, 11).join('') + '00' : fromYou.nonce.join(''))); else say(labels.nonce, 'NONCE ' + (t < 43.6 ? fromSam.nonce.slice(0, 11).join('') + '00' : fromSam.nonce.join('')));
    const rowsA = hump(26.9, 27.3, tamper ? 30 : 31.5, tamper ? 30.3 : 31.9, t); label('rowYou', 0, BEAM_Y + 1.02 + DR, DR * 0.4, rowsA, 0, -18); label('rowSam', 0, BEAM_Y - 1.02 - DR, DR * 0.4, rowsA, 0, 18);
    labels.frame.hidden = !xray || t < 34 || t > 49 || tamper;

    const cap = (tamper ? CAPTIONS_TAMPER : CAPTIONS).find((c) => t >= c[0] && t < c[1]);
    labels.caption.hidden = !cap; if (cap) { say(labels.caption, cap[2]); labels.caption.dataset.tone = cap[3]; labels.caption.style.opacity = hump(cap[0], cap[0] + 0.25, cap[1] - 0.25, cap[1], t).toFixed(3); }
    const typed = burned ? b - 7.4 : -1; const L1 = 'KEYS ZEROED. ROOM CLOSED.' + (cssW < 560 ? '\n' : ' ') + 'NO CHAT SAVED.';
    labels.end.hidden = typed < 0; if (typed >= 0) { say(labels.endMain, L1.slice(0, Math.floor(typed * 26))); labels.endNote.style.opacity = ss(2.0, 2.8, typed).toFixed(3); }
  }

  resize();
  setXray(false);
  await renderer.compileAsync(scene, camera);
  return {
    draw, resize, setXray, orbit, sound: makeSound(), cues,
    settling: () => Math.abs(orbit.tx - orbit.x) + Math.abs(orbit.ty - orbit.y) > 0.004,
    lowerQuality() { if (quality <= 0.5) return false; quality = Math.max(0.5, quality - 0.17); resize(); return true; },
    stats: () => ({ calls: renderer.info.render.calls, tris: renderer.info.render.triangles, quality, glyphs: glyphs.n, lines: lines.n, glows: glows.n })
  };
}
