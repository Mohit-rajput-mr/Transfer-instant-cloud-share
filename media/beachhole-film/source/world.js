// THE BEACH WORLD: sky, sun, a sand beach that can be dug (pit), piled (hill) and washed away, and ONE water surface that is
// both the calm sea and the tsunami (a turbulent bore that runs up the beach, floods, flows through, and the drawback).
// Units: metres. Land is +z, the sea is −z, still water y = 0. The same terrain/water functions exist in GLSL (for drawing) and
// JS (for feet IK, floating debris, splash placement) and are driven by ONE uniform set U.
import { THREE, H } from "./kit/hd.js";
const { V, clamp, smooth, lerp } = H;
export const scene = H.scene, TAU = Math.PI * 2;
H.floor.visible = false; H.backdrop.visible = false; H.envK.value = 0.55;
const texL = new THREE.TextureLoader();
export const TEXP = [];   // every texture's load, so the film waits for all of them before frame 0
export const tex = (u, srgb = false, rx = 1, ry = rx) => { let ok; TEXP.push(new Promise((r) => (ok = r))); const t = texL.load(u, ok, undefined, ok); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };

// ---------- the shared state ----------
export const PIT = V(-2.0, 0, 6.5), HILL = V(1.5, 0, 9.0), TOWER = V(0, 0, 24);
export const U = {
  uTime: { value: 0 }, uPit: { value: 0 }, uPitRim: { value: 0 }, uPitFill: { value: -9 }, uHill: { value: 0 }, uWash: { value: 0 },
  uFront: { value: -400 }, uSurge: { value: 0 }, uFrontW: { value: 3.0 }, uDraw: { value: 0 }, uFlow: { value: 0 }, uSeaAmp: { value: 1 },
  uWet: { value: 0 }, uPitW: { value: -9 }, uDark: { value: 0 }, uSunDir: { value: V(-0.45, 0.62, -0.64).normalize() }, uTowerOn: { value: 0 }, uTowerR: { value: V(5.2, 5.2, 0) },
  uCols: { value: Array.from({ length: 9 }, () => new THREE.Vector4(0, 0, 0, 0)) },   // xz + radius + on, for wakes
  // the physics (sim.js): when on, the sand and water inside the sim's rectangle come from the solver's fields
  uSimOn: { value: 0 }, uSimO: { value: new THREE.Vector4(0, 0, 1, 1.5) }, uSimN: { value: new THREE.Vector2(2, 2) }, uSimSea: { value: 0 },
  uSimA: { value: null }, uSimB: { value: null },
};
{ const z = () => { const t = new THREE.DataTexture(new Float32Array(16), 2, 2, THREE.RGBAFormat, THREE.FloatType); t.needsUpdate = true; return t; }; U.uSimA.value = z(); U.uSimB.value = z(); }
export const NOISE = `float hh(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
float nz(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
  return mix(mix(mix(hh(i), hh(i + vec3(1,0,0)), f.x), mix(hh(i + vec3(0,1,0)), hh(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(hh(i + vec3(0,0,1)), hh(i + vec3(1,0,1)), f.x), mix(hh(i + vec3(0,1,1)), hh(i + vec3(1,1,1)), f.x), f.y), f.z); }
float fbm(vec3 p){ float a = 0.5, s = 0.0; for (int i = 0; i < 5; i++) { s += a * nz(p); p = p * 2.03 + 3.1; a *= 0.5; } return s; }`;
// ---------- terrain ----------
const GL_TERRAIN = `uniform float uPit, uPitRim, uPitFill, uHill, uWash, uFront, uSurge, uFrontW, uDraw, uFlow, uSeaAmp, uTime, uTowerOn; uniform vec3 uTowerR; uniform vec4 uCols[9];
const vec2 PIT = vec2(${PIT.x.toFixed(2)}, ${PIT.z.toFixed(2)}); const vec2 HILL = vec2(${HILL.x.toFixed(2)}, ${HILL.z.toFixed(2)}); const vec2 TOWER = vec2(${TOWER.x.toFixed(2)}, ${TOWER.z.toFixed(2)});
float sandA(vec2 p){
  float b = 0.035 * p.y + 0.05 * min(p.y + 30.0, 0.0);
  b += 0.12 * sin(0.21 * p.x + 0.13 * p.y) * sin(0.17 * p.y - 0.09 * p.x) * smoothstep(3.0, 12.0, p.y) * (1.0 - smoothstep(14.0, 18.0, length(p - TOWER)) * 0.0);
  b += 0.05 * sin(0.9 * p.x + 0.4 * p.y) * smoothstep(-6.0, 0.0, p.y) * smoothstep(4.0, 0.0, p.y);     // the swash ridges at the waterline
  // tower pad: flatten around the tower
  b = mix(b, 0.035 * TOWER.y, uTowerOn * (1.0 - smoothstep(7.5, 12.0, max(abs(p.x - TOWER.x), abs(p.y - TOWER.y)))));
  float r = length(p - PIT); float bowl = r < 1.25 ? 0.5 * (1.0 + cos(3.14159 * r / 1.25)) : 0.0;
  float pit = -uPit * bowl + uPitRim * exp(-pow((r - 1.75) / 0.5, 2.0)) * 0.55;
  pit = max(pit, uPitFill - b);                                                                               // pit refilled (sand slumps back in)
  b += pit;
  float hr = 2.6 * (1.0 + 1.4 * uWash); float hk = uHill * (1.0 - smoothstep(0.0, 1.0, uWash)) + uHill * 0.12 * smoothstep(0.0, 1.0, uWash);
  float hx = length((p - HILL) * vec2(1.0, 0.85)); b += hk * exp(-pow(hx / hr, 2.0)) * (1.0 + 0.06 * sin(atan(p.y - HILL.y, p.x - HILL.x) * 5.0 + 1.0) * smoothstep(0.0, 1.0, uWash));
  return b;
}
float frontZ(float x, float t){ return uFront + 1.6 * sin(x * 0.07 + 0.5) + 0.8 * sin(x * 0.23 + t * 0.7) + 0.4 * sin(x * 0.61 - t); }
// water level (absolute): calm sea (+ drawback) and the bore of the tsunami behind its front
float seaWaves(vec2 p, float t){ float a = uSeaAmp * smoothstep(-1.0, -40.0, p.y - uDraw * 8.0);
  return a * (0.22 * sin(0.33 * p.y + 0.9 * t + 0.1 * p.x) + 0.12 * sin(0.61 * p.y - 0.05 * p.x + 1.4 * t + 1.3) + 0.06 * sin(1.3 * p.y + 0.3 * p.x + 2.2 * t)); }
uniform float uPitW;
float waterA(vec2 p, float t){
  float sea = uDraw + seaWaves(p, t); sea = mix(sea, -50.0, smoothstep(1.5, 3.5, p.y));
  if (length(p - PIT) < 1.6) sea = max(sea, uPitW + 0.03 * sin(t * 3.0 + p.x * 4.0));
  float fz = frontZ(p.x, t); float s = smoothstep(fz, fz - uFrontW, p.y);                    // 1 behind the front
  float turb = (fbm(vec3(p * 0.35, t * 0.6)) - 0.5) * 0.7 + (fbm(vec3(p * 1.3 + vec2(0.0, -t * uFlow * 0.4), t)) - 0.5) * 0.25;
  float bore = uSurge * s * (1.0 + 0.08 * sin(p.x * 0.11 + 1.0) + 0.05 * sin(p.x * 0.37)) + turb * s * smoothstep(0.0, 2.0, uSurge);
  bore = s > 0.002 ? bore : -50.0;
  return max(sea, bore);
}
// ---- the physics fields: A = (bed, depth, foam, sand concentration), B = (u, v, wet memory, −); bilinear, clamped to the edge ----
uniform float uSimOn, uSimSea; uniform vec4 uSimO; uniform vec2 uSimN; uniform highp sampler2D uSimA; uniform highp sampler2D uSimB;
vec4 simF(highp sampler2D T, vec2 p){ vec2 f = clamp((p - uSimO.xy) / uSimO.z - 0.5, vec2(0.0), uSimN - 1.0001); ivec2 i = ivec2(floor(f)); vec2 a = f - vec2(i);
  return mix(mix(texelFetch(T, i, 0), texelFetch(T, i + ivec2(1, 0), 0), a.x), mix(texelFetch(T, i + ivec2(0, 1), 0), texelFetch(T, i + ivec2(1, 1), 0), a.x), a.y); }
// depth for the surface: cubic B-spline over 4×4 cells (C² — a wet front never shows the grid's stair steps), sampled at a
// point jittered by under a cell so the front's outline is not aligned with the grid either
float simDepth(vec2 p){ p += (vec2(nz(vec3(p * 0.9, 1.7)), nz(vec3(p * 0.9 + 5.3, 4.1))) - 0.5) * uSimO.z * 1.4;
  vec2 f = (p - uSimO.xy) / uSimO.z - 0.5; ivec2 i = ivec2(floor(f)); vec2 a = f - vec2(i), b = 1.0 - a;
  vec4 wx = vec4(b.x * b.x * b.x, 3.0 * a.x * a.x * a.x - 6.0 * a.x * a.x + 4.0, -3.0 * a.x * a.x * a.x + 3.0 * a.x * a.x + 3.0 * a.x + 1.0, a.x * a.x * a.x) / 6.0;
  vec4 wy = vec4(b.y * b.y * b.y, 3.0 * a.y * a.y * a.y - 6.0 * a.y * a.y + 4.0, -3.0 * a.y * a.y * a.y + 3.0 * a.y * a.y + 3.0 * a.y + 1.0, a.y * a.y * a.y) / 6.0;
  ivec2 mx = ivec2(uSimN) - 1; float h = 0.0;
  for (int y = 0; y < 4; y++) for (int x = 0; x < 4; x++) h += wx[x] * wy[y] * texelFetch(uSimA, clamp(i + ivec2(x - 1, y - 1), ivec2(0), mx), 0).y;
  return h; }
float simIn(vec2 p){ vec2 hi = uSimO.xy + uSimN * uSimO.z; return min(min(p.x - uSimO.x, hi.x - p.x), min(p.y - uSimO.y, hi.y - p.y)); }
float sandH(vec2 p){ float a = sandA(p); if (uSimOn < 0.5) return a; float d = simIn(p); if (d <= 0.0) return a; return mix(a, simF(uSimA, p).x, smoothstep(0.0, uSimO.w, d)); }
// sub-grid turbulence: the solver's cells are 15–50 cm, the churn of real flood water is smaller; noise carried by the flow (two-phase flow map)
float simTurb(vec2 p, float t, vec4 A, vec2 vel){ float amp = clamp(length(vel) * 0.035 + A.z * 0.10, 0.0, 0.28) * smoothstep(0.03, 0.8, A.y);
  if (amp < 0.002) return 0.0; float ph = fract(t * 0.4), w = abs(ph * 2.0 - 1.0); vec2 o1 = vel * ph * 2.5, o2 = vel * fract(t * 0.4 + 0.5) * 2.5;
  float n1 = nz(vec3((p - o1) * 0.8, t * 0.35)) * 0.65 + nz(vec3((p - o1) * 2.1, t * 0.6 + 2.0)) * 0.35, n2 = nz(vec3((p - o2) * 0.8 + 7.1, t * 0.35)) * 0.65 + nz(vec3((p - o2) * 2.1 + 3.3, t * 0.6 + 2.0)) * 0.35;
  return (mix(n1, n2, w) - 0.5) * 2.0 * amp; }
float waterH(vec2 p, float t){ if (uSimOn < 0.5) return waterA(p, t);
  vec4 A = simF(uSimA, p); float d = simIn(p);
  // inside: bed + depth, both bilinear — the surface meets the sand exactly where the depth runs out (a smooth shoreline)
  // continuous across the shoreline (vertex-interpolated surfaces then cross the sand on a smooth curve, not cell by cell)
  if (d > 0.0) { float h = simDepth(p), w = smoothstep(0.0, 0.04, h); return sandH(p) + h - 0.12 * (1.0 - w) + (w > 0.0 ? simTurb(p, t, A, simF(uSimB, p).xy) * w : 0.0); }
  float e = A.y > 0.01 ? A.x + A.y : sandH(p) - 0.12;
  if (p.y < uSimO.y) e = (A.y > 0.01 ? A.x + A.y : max(uSimSea, sandH(p) - 0.12)) + seaWaves(p, t) * smoothstep(0.0, 25.0, uSimO.y - p.y);
  return e; }`;
const _f = (x) => x - Math.floor(x);
const hh = (x, y, z) => _f(Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453);
function nz(x, y, z) { const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z); let fx = x - i, fy = y - j, fz = z - k; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy); fz = fz * fz * (3 - 2 * fz);
  const L = (a, b, t) => a + (b - a) * t; return L(L(L(hh(i, j, k), hh(i + 1, j, k), fx), L(hh(i, j + 1, k), hh(i + 1, j + 1, k), fx), fy), L(L(hh(i, j, k + 1), hh(i + 1, j, k + 1), fx), L(hh(i, j + 1, k + 1), hh(i + 1, j + 1, k + 1), fx), fy), fz); }
function fbm(x, y, z) { let a = 0.5, s = 0; for (let i = 0; i < 5; i++) { s += a * nz(x, y, z); x = x * 2.03 + 3.1; y = y * 2.03 + 3.1; z = z * 2.03 + 3.1; a *= 0.5; } return s; }
const ss = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export function sandA(x, z) {
  const u = (k) => U[k].value;
  let b = 0.035 * z + 0.05 * Math.min(z + 30, 0);
  b += 0.12 * Math.sin(0.21 * x + 0.13 * z) * Math.sin(0.17 * z - 0.09 * x) * ss(3, 12, z);
  b += 0.05 * Math.sin(0.9 * x + 0.4 * z) * ss(-6, 0, z) * ss(4, 0, z);
  b = lerp(b, 0.035 * TOWER.z, u("uTowerOn") * (1 - ss(7.5, 12, Math.max(Math.abs(x - TOWER.x), Math.abs(z - TOWER.z)))));
  const r = Math.hypot(x - PIT.x, z - PIT.z); const bowl = r < 1.25 ? 0.5 * (1 + Math.cos(Math.PI * r / 1.25)) : 0;
  let pit = -u("uPit") * bowl + u("uPitRim") * Math.exp(-(((r - 1.75) / 0.5) ** 2)) * 0.55; pit = Math.max(pit, u("uPitFill") - b); b += pit;
  const w = u("uWash"), hr = 2.6 * (1 + 1.4 * w), hk = u("uHill") * (1 - ss(0, 1, w)) + u("uHill") * 0.12 * ss(0, 1, w);
  const hx = Math.hypot(x - HILL.x, (z - HILL.z) * 0.85); b += hk * Math.exp(-((hx / hr) ** 2)) * (1 + 0.06 * Math.sin(Math.atan2(z - HILL.z, x - HILL.x) * 5 + 1) * ss(0, 1, w));
  return b;
}
export function waterA(x, z, t = U.uTime.value) {
  const u = (k) => U[k].value; const a = u("uSeaAmp") * ss(-1, -40, z - u("uDraw") * 8);
  let sea = u("uDraw") + a * (0.22 * Math.sin(0.33 * z + 0.9 * t + 0.1 * x) + 0.12 * Math.sin(0.61 * z - 0.05 * x + 1.4 * t + 1.3) + 0.06 * Math.sin(1.3 * z + 0.3 * x + 2.2 * t));
  sea = lerp(sea, -50, ss(1.5, 3.5, z)); if (Math.hypot(x - PIT.x, z - PIT.z) < 1.6) sea = Math.max(sea, u("uPitW"));
  const fz = u("uFront") + 1.6 * Math.sin(x * 0.07 + 0.5) + 0.8 * Math.sin(x * 0.23 + t * 0.7) + 0.4 * Math.sin(x * 0.61 - t); const s = ss(fz, fz - u("uFrontW"), z);
  const turb = (fbm(x * 0.35, z * 0.35, t * 0.6) - 0.5) * 0.7 + (fbm(x * 1.3, z * 1.3 - t * u("uFlow") * 0.4, t) - 0.5) * 0.25;
  const bore = s > 0.002 ? u("uSurge") * s * (1 + 0.08 * Math.sin(x * 0.11 + 1) + 0.05 * Math.sin(x * 0.37)) + turb * s * ss(0, 2, u("uSurge")) : -50;
  return Math.max(sea, bore);
}
const seaWavesJS = (x, z, t) => { const a = U.uSeaAmp.value * ss(-1, -40, z - U.uDraw.value * 8);
  return a * (0.22 * Math.sin(0.33 * z + 0.9 * t + 0.1 * x) + 0.12 * Math.sin(0.61 * z - 0.05 * x + 1.4 * t + 1.3) + 0.06 * Math.sin(1.3 * z + 0.3 * x + 2.2 * t)); };
// ---------- the physics binding: SIMS.cur is the solver drawn this frame (or null: the analytic beach) ----------
export const SIMS = { cur: null };
const SIM_M = 1.5;   // metres over which the solver's bed blends into the analytic beach at its edges
export function sandH(x, z) { const a = sandA(x, z), s = SIMS.cur; if (!s) return a; const d = s.inside(x, z); if (d <= 0) return a; return lerp(a, s.sample("b", x, z), ss(0, SIM_M, d)); }
export function waterH(x, z, t = U.uTime.value) { const s = SIMS.cur; if (!s) return waterA(x, z, t);
  const h = s.sample("h", x, z), b = s.sample("b", x, z), d = s.inside(x, z);
  if (d > 0) return sandH(x, z) + h - 0.12 * (1 - ss(0, 0.04, h));
  let e = h > 0.01 ? b + h : sandH(x, z) - 0.12; if (z < s.z0) e = (h > 0.01 ? b + h : Math.max(U.uSimSea.value, sandH(x, z) - 0.12)) + seaWavesJS(x, z, t) * ss(0, 25, s.z0 - z); return e; }
export const depthAt = (x, z) => waterH(x, z) - sandH(x, z);
let TA = null, TB = null, lastKey = "";
const mkT = (w, h) => { const t = new THREE.DataTexture(new Float32Array(w * h * 4), w, h, THREE.RGBAFormat, THREE.FloatType); t.minFilter = t.magFilter = THREE.NearestFilter; t.generateMipmaps = false; return t; };
/** draw this solver (or none) — uploads its fields to the shaders when it has stepped since the last upload */
export function bindSim(s, sea = 0) { SIMS.cur = s || null; U.uSimOn.value = s ? 1 : 0; if (!s) return;
  if (!TA || TA.image.width !== s.nx || TA.image.height !== s.nz) { TA && TA.dispose(); TB && TB.dispose(); TA = mkT(s.nx, s.nz); TB = mkT(s.nx, s.nz); lastKey = ""; }
  const key = s.uid + ":" + s.steps;
  if (key !== lastKey) { const a = TA.image.data, b = TB.image.data;
    for (let k = 0; k < s.N; k++) { const h = s.h[k], q = k * 4; a[q] = s.b[k]; a[q + 1] = s.solid[k] ? 0 : h; a[q + 2] = s.foam[k]; a[q + 3] = s.C[k];
      b[q] = h > 0.03 ? s.hu[k] / h : 0; b[q + 1] = h > 0.03 ? s.hv[k] / h : 0; b[q + 2] = s.wet[k]; b[q + 3] = 0; }
    TA.needsUpdate = TB.needsUpdate = true; lastKey = key; }
  U.uSimA.value = TA; U.uSimB.value = TB; U.uSimO.value.set(s.x0, s.z0, s.dx, SIM_M); U.uSimN.value.set(s.nx, s.nz); U.uSimSea.value = sea; }

// ---------- grid helper: dense where the action is ----------
function grid(xs, zs) {
  const pos = new Float32Array(xs.length * zs.length * 3), idx = [];
  zs.forEach((z, j) => xs.forEach((x, i) => pos.set([x, 0, z], (j * xs.length + i) * 3)));
  for (let j = 0; j < zs.length - 1; j++) for (let i = 0; i < xs.length - 1; i++) { const a = j * xs.length + i, b = a + 1, c = a + xs.length, d = c + 1; idx.push(a, c, b, b, c, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(pos.length).map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  g.setAttribute("uv", new THREE.BufferAttribute(new Float32Array((pos.length / 3) * 2).map((_, i) => (i % 2 ? pos[(i >> 1) * 3 + 2] : pos[(i >> 1) * 3])), 2));
  g.setIndex(idx); return g;
}
const axis = (a, b, c0, c1, fine, coarse) => { const r = []; let x = a; while (x < b) { r.push(x); const inC = x > c0 && x < c1; x += inC ? fine : Math.min(coarse, fine + Math.min(Math.abs(x - c0), Math.abs(x - c1)) * 0.08); } r.push(b); return r; };

// ---------- the sky: procedural dome (gradient, sun, drifting clouds), darkening when the sea turns ----------
export const SKY = new THREE.Mesh(new THREE.SphereGeometry(900, 48, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: U,
  vertexShader: `varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position = p.xyww; }`,
  fragmentShader: `uniform float uTime, uDark; uniform vec3 uSunDir; varying vec3 vD; ${NOISE}
  vec3 lin(vec3 c){ return pow(c, vec3(2.2)); }
  void main(){ vec3 d = normalize(vD); float y = max(d.y, -0.05);
    vec3 top = lin(vec3(0.20, 0.45, 0.82)), hor = lin(vec3(0.70, 0.84, 0.95));
    vec3 c = mix(hor, top, pow(smoothstep(-0.02, 0.6, y), 0.7));
    float sd = max(dot(d, uSunDir), 0.0); c += lin(vec3(1.0, 0.92, 0.75)) * (pow(sd, 900.0) * 30.0 + pow(sd, 12.0) * 0.35);
    vec2 q = d.xz / (y + 0.12) * 1.6; float cl = fbm(vec3(q * 1.2 + vec2(uTime * 0.01, 0.0), 1.0)); cl = smoothstep(0.5, 0.78, cl) * smoothstep(0.0, 0.12, y);
    vec3 cc = mix(lin(vec3(1.0)), lin(vec3(0.62, 0.66, 0.74)), smoothstep(0.55, 0.9, fbm(vec3(q * 2.4, 3.0))));
    c = mix(c, cc * (1.0 + pow(sd, 6.0) * 0.6), cl * 0.92);
    c = mix(c, c * vec3(0.55, 0.6, 0.68) + lin(vec3(0.1, 0.12, 0.15)), uDark);
    gl_FragColor = vec4(c, 1.0);
    #include <colorspace_fragment>
  }` }));
SKY.renderOrder = -10; SKY.frustumCulled = false; scene.add(SKY);
export const skyGLSL = `vec3 skyCol(vec3 d){ vec3 lin0 = pow(vec3(0.20, 0.45, 0.82), vec3(2.2)), lin1 = pow(vec3(0.70, 0.84, 0.95), vec3(2.2)); return mix(lin1, lin0, pow(smoothstep(-0.02, 0.6, max(d.y, 0.0)), 0.7)) * (1.0 - 0.4 * uDark); }`;

// ---------- sun + sky light ----------
export const SUN = H.key; SUN.color.set(0xfff0dc); SUN.intensity = 3.2; H.hemi.color.set(0xbcd6f2); H.hemi.groundColor.set(0xc8b08a); H.hemi.intensity = 0.9;
H.rimA.intensity = 0.0; H.rimB.intensity = 0.0;
SUN.shadow.mapSize.set(2048, 2048); SUN.shadow.bias = -0.0004; SUN.shadow.normalBias = 0.04;
/** put the sun's shadow box around what the camera is looking at */
export function sunFocus(c, size = 12) { const d = U.uSunDir.value; SUN.target.position.copy(c); SUN.position.copy(c).addScaledVector(d, 80);
  const s = SUN.shadow.camera; if (s.right !== size) { Object.assign(s, { left: -size, right: size, top: size, bottom: -size, near: 20, far: 160 }); s.updateProjectionMatrix(); } SUN.target.updateMatrixWorld(); }

// ---------- sand (Poly Haven coast_sand_05, CC0) displaced by sandH, wet where the water has been ----------
const SANDG = grid(axis(-500, 500, -20, 16, 0.14, 8.0), axis(-60, 700, -4, 34, 0.14, 8.0));
export const SANDM = new THREE.MeshStandardMaterial({ map: tex("kit/ph/aerial_sand/aerial_sand_diff_2k.jpg", true, 0.3), normalMap: tex("kit/ph/aerial_sand/aerial_sand_nor_gl_2k.jpg", false, 0.3),
  roughnessMap: tex("kit/ph/aerial_sand/aerial_sand_rough_2k.jpg", false, 0.3), color: 0xffffff, roughness: 1, normalScale: new THREE.Vector2(1.0, 1.0) });
SANDM.onBeforeCompile = (sh) => { Object.assign(sh.uniforms, U);
  sh.vertexShader = sh.vertexShader.replace("#include <common>", `#include <common>\n${NOISE}\n${GL_TERRAIN}\nvarying vec3 vW; varying float vWL, vSW;`)
    .replace("#include <beginnormal_vertex>", `vec2 p0 = (modelMatrix * vec4(position, 1.0)).xz; float e = 0.06;
      vec3 objectNormal = normalize(vec3(-(sandH(p0 + vec2(e, 0.0)) - sandH(p0 - vec2(e, 0.0))) / (2.0 * e), 1.0, -(sandH(p0 + vec2(0.0, e)) - sandH(p0 - vec2(0.0, e))) / (2.0 * e)));
      #ifdef USE_TANGENT
      vec3 objectTangent = vec3(tangent.xyz);
      #endif`)
    .replace("#include <begin_vertex>", `vec3 transformed = vec3(position.x, sandH(p0), position.z); vW = vec3(p0.x, transformed.y, p0.y); vWL = waterH(p0, uTime); vSW = uSimOn > 0.5 && simIn(p0) > 0.0 ? simF(uSimB, p0).z : 0.0;`);
  sh.fragmentShader = sh.fragmentShader.replace("#include <common>", `#include <common>\nuniform float uWet, uTime, uDark, uDraw; varying vec3 vW; varying float vWL, vSW;\n${NOISE}`)
    .replace("#include <color_fragment>", `#include <color_fragment>
      float wet = max(smoothstep(0.6, -0.4, vW.z - uDraw * 10.0), uWet * smoothstep(0.0, -0.05, vW.y - (vWL + 0.4)));   // wet shore and anything the flood touched
      wet = max(wet, smoothstep(0.08, -0.02, vW.y - vWL)); wet = max(wet, vSW * 0.95);   // the solver remembers where the water has been
      float n = fbm(vW * 0.7); diffuseColor.rgb *= 0.92 + 0.16 * n;
      diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.55, 0.52, 0.48), wet);
      diffuseColor.rgb *= mix(vec3(1.0), vec3(1.04, 0.98, 0.9), smoothstep(0.3, 0.7, fbm(vW * 0.08)));       // large-scale tint drift`)
    .replace("#include <roughnessmap_fragment>", `#include <roughnessmap_fragment>
      // damp sand is dark but still matte; only a freshly drained water film glistens, and that film fills the grains (flat normal)
      float gloss = max(smoothstep(0.06, -0.01, vW.y - vWL), smoothstep(0.9, 1.0, vSW)) * wet;
      roughnessFactor = mix(mix(roughnessFactor, 0.62, wet), 0.14, gloss);`)
    .replace("#include <normal_fragment_begin>", `#include <normal_fragment_begin>
      vec3 nFlat = normal;`)
    .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
      normal = normalize(mix(normal, nFlat, gloss * 0.85));`);
};
export const SAND = new THREE.Mesh(SANDG, SANDM); SAND.receiveShadow = true; SAND.castShadow = false; SAND.frustumCulled = false; scene.add(SAND);

// ---------- water: one surface for sea + tsunami ----------
const WG = grid(axis(-160, 160, -22, 16, 0.2, 5.0), axis(-700, 140, -30, 42, 0.2, 6.0));
export const WATERM = new THREE.ShaderMaterial({ uniforms: U, transparent: false, side: THREE.DoubleSide, lights: false,
  vertexShader: `${NOISE}\n${GL_TERRAIN}\nvarying vec3 vW; varying vec3 vN; varying float vD, vFront, vSteep; varying vec4 vS;
    void main(){ vec2 p = (modelMatrix * vec4(position, 1.0)).xz; float h = waterH(p, uTime); float e = 0.25;
      float hx = waterH(p + vec2(e, 0.0), uTime) - waterH(p - vec2(e, 0.0), uTime), hz = waterH(p + vec2(0.0, e), uTime) - waterH(p - vec2(0.0, e), uTime);
      vN = normalize(vec3(-hx / (2.0 * e), 1.0, -hz / (2.0 * e))); vSteep = 1.0 - vN.y;
      vec3 wp = vec3(p.x, h, p.y);
      // the face of the bore leans forward a little (a toppling front, not a cliff)
      float fz = frontZ(p.x, uTime); float face = smoothstep(fz - uFrontW, fz, p.y) * smoothstep(fz + 0.3, fz - 0.3, p.y);
      wp.z += face * uSurge * 0.12 * smoothstep(0.0, 1.0, (h - sandH(p)) / max(uSurge, 0.1));
      vD = h - sandH(p); vFront = face; vW = wp;
      vS = vec4(0.0); if (uSimOn > 0.5) { vec4 A = simF(uSimA, p), B = simF(uSimB, p); vS = vec4(B.xy, A.z, A.w); } gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0); }`,
  fragmentShader: `${NOISE}\nuniform float uTime, uDark, uFlow, uSurge, uFront; uniform vec3 uSunDir; uniform vec4 uCols[9];\n${skyGLSL}
    varying vec3 vW; varying vec3 vN; varying float vD, vFront, vSteep; varying vec4 vS; uniform float uSimOn;
    float worley(vec2 p){ vec2 i = floor(p), f = fract(p); float d = 1.0; for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 g = vec2(float(x), float(y));
      vec2 o = vec2(hh(vec3(i + g, 1.0)), hh(vec3(i + g, 7.0))); d = min(d, length(g + o - f)); } return d; }
    void main(){ if (vD < -0.01) discard;
      // the physics fields: flow velocity, foam made by breaking/impacts (carried by the flow), suspended sand
      vec2 vel = vS.xy; float simFoam = vS.z, sedC = vS.w, ph = fract(uTime * 0.35), fw = abs(ph * 2.0 - 1.0);
      vec2 o1 = vel * ph * 2.857, o2 = vel * fract(uTime * 0.35 + 0.5) * 2.857;
      vec3 Vd = normalize(cameraPosition - vW);
      // small ripples on top of the large shape
      vec2 fl = vec2(0.0, -uTime * uFlow);
      float r1 = fbm(vec3(vW.xz * 1.7 + fl * 1.1, uTime * 0.5)), r2 = fbm(vec3(vW.xz * 4.1 + fl * 1.6, uTime * 0.8 + 3.0));
      if (uSimOn > 0.5) { r1 = mix(fbm(vec3((vW.xz - o1) * 1.7, uTime * 0.5)), fbm(vec3((vW.xz - o2) * 1.7 + 4.0, uTime * 0.5)), fw);
        r2 = mix(fbm(vec3((vW.xz - o1) * 4.1, uTime * 0.8 + 3.0)), fbm(vec3((vW.xz - o2) * 4.1 + 2.0, uTime * 0.8 + 3.0)), fw); }
      vec3 n = normalize(vN + vec3(r1 - 0.5, 0.0, r2 - 0.5) * 0.35);
      float fr = 0.02 + 0.98 * pow(1.0 - max(dot(n, Vd), 0.0), 5.0);
      vec3 refl = skyCol(reflect(-Vd, n));
      vec3 deep = pow(vec3(0.03, 0.17, 0.23), vec3(2.2)) * 1.6, shal = pow(vec3(0.24, 0.62, 0.58), vec3(2.2)), sandc = pow(vec3(0.78, 0.68, 0.52), vec3(2.2));
      float turbid = smoothstep(0.2, 2.0, uSurge) * smoothstep(-3.0, 0.0, vW.z - uFront + 200.0);              // flood water is sandy brown-green
      turbid = max(turbid, clamp(sedC * 40.0 + simFoam * 0.25, 0.0, 1.0));                                             // …from the sand it actually carries
      deep = mix(deep, pow(vec3(0.25, 0.27, 0.2), vec3(2.2)), turbid * 0.8); shal = mix(shal, pow(vec3(0.42, 0.4, 0.3), vec3(2.2)), turbid * 0.8);
      vec3 body = mix(shal, deep, smoothstep(0.0, 3.5, vD));
      body = mix(sandc * 0.8, body, smoothstep(0.0, 0.35, vD));                                                      // see-through at the edge
      float lit = 0.55 + 0.45 * max(dot(n, uSunDir), 0.0);
      vec3 c = mix(body * lit, refl, fr * 0.8);
      c += pow(max(dot(reflect(-uSunDir, n), Vd), 0.0), 300.0) * vec3(3.0, 2.7, 2.3) * (1.0 - uDark);
      // the bore: a churning white roller on top of the front, torn streaks down its face, a boil at its toe, and a foamy back
      float hr = vW.y / max(uSurge, 0.1);
      float n1 = fbm(vec3(vW.xz * 0.9 + fl * 0.9, uTime * 0.7 + vW.y * 0.3)), n2 = fbm(vec3(vW.xz * 5.0 + fl * 2.0, uTime + vW.y * 2.0));
      float fn = n1 * 0.7 + n2 * 0.5;
      float roller = smoothstep(uFront - 8.0, uFront - 1.5, vW.z) * smoothstep(0.62, 0.92, hr + (n1 - 0.5) * 0.3) * smoothstep(0.5, 2.0, uSurge);
      float streak = vFront * smoothstep(0.58, 0.72, fbm(vec3(vW.x * 1.6, vW.y * 0.18 + uTime * 2.2, 0.0)) + (n2 - 0.5) * 0.25);
      float toe = vFront * smoothstep(1.0, 0.0, vD) * smoothstep(0.4, 0.6, n2 + 0.15);
      float back = smoothstep(0.6, 3.0, uSurge) * smoothstep(uFront - 45.0, uFront - 6.0, vW.z) * smoothstep(0.62, 0.8, fn) * (1.0 - vFront);
      float swash = smoothstep(0.12, 0.0, vD) * smoothstep(0.45, 0.6, fn) + smoothstep(0.35, 0.8, vSteep) * (1.0 - vFront) * smoothstep(0.5, 0.7, fn);
      float wake = 0.0;
      for (int i = 0; i < 9; i++) { vec4 cc = uCols[i]; if (cc.w < 0.5) continue; vec2 dd = vW.xz - cc.xy; float bh = dd.y > 0.0 ? 1.0 : 0.3;
        wake += exp(-pow(abs(dd.x) / (cc.z * (1.0 + dd.y * 0.25)), 2.0)) * exp(-abs(dd.y) / 5.0) * bh * smoothstep(0.2, 1.0, uFlow); }
      wake = smoothstep(0.4, 0.8, wake * fn * 1.6);
      float foam = clamp(max(max(max(roller, streak * 0.85), max(toe, back * 0.8)), max(swash, wake)), 0.0, 1.0);
      if (uSimOn > 0.5) { // foam as it really looks: a lace of bubble cells, dense where it was just made, torn into patches as it ages
        float sp = length(vel); vec2 fd = sp > 0.05 ? vel / sp : vec2(0.0, 1.0); mat2 st = mat2(fd.y, -fd.x, fd.x, fd.y);   // stretch along the flow (streaks)
        vec2 fp = vW.xz + vec2(0.0, vW.y * 0.8);   // steep faces: let the pattern run up the face instead of striping
        vec2 q1 = st * (fp - o1), q2 = st * (fp - o2); vec2 sq = vec2(1.0, 1.0 / (1.0 + min(sp, 6.0) * 0.25));
        float l = mix(worley(q1 * sq * 9.0) * 0.55 + worley(q1 * sq * 22.0) * 0.45, worley(q2 * sq * 9.0 + 3.7) * 0.55 + worley(q2 * sq * 22.0 + 1.3) * 0.45, fw);
        float big = mix(fbm(vec3(q1 * sq * 2.2, 1.0)), fbm(vec3(q2 * sq * 2.2, 5.0)), fw);
        float cov = clamp(simFoam, 0.0, 1.0); cov = cov * cov * (0.6 + 0.4 * cov);            // fresh, dense whitewater only where it was just made
        float tex = l * 0.55 + big * 0.7, th = 1.22 - cov * 0.62;
        float fm = smoothstep(th, th + 0.12, tex) * smoothstep(0.01, 0.1, cov);
        // steep faces (impact run-up, a breaking front): aerated water pours DOWN them — fine vertical tear lines, not flat-water lace
        float stp = smoothstep(0.3, 0.75, vSteep); if (stp > 0.0) { vec2 th2 = normalize(vec2(-vN.z, vN.x) + 1e-4); float u = dot(vW.xz, th2);
          float tear = fbm(vec3(u * 5.0, vW.y * 0.35 + uTime * 1.8, 2.0)) * 0.6 + fbm(vec3(u * 17.0, vW.y * 0.9 + uTime * 3.1, 7.0)) * 0.4;
          float fs = max(smoothstep(0.5 - cov * 0.45, 0.8 - cov * 0.4, tear), cov * 0.6) * smoothstep(0.01, 0.1, cov);   // mostly white sheet, softer tears
          fm = mix(fm, fs, stp); foam = mix(foam, max(foam * 0.5, fs), stp); }
        foam = max(foam, fm * (0.75 + 0.25 * cov)); }
      // light through the thin top of the front (green glow)
      c += shal * 1.6 * vFront * smoothstep(0.4, 0.85, vW.y / max(uSurge, 0.1)) * (1.0 - foam) * (1.0 - uDark * 0.5);
      c = mix(c, vec3(0.92, 0.94, 0.95) * (0.62 + 0.38 * lit), foam);
      c *= 1.0 - 0.35 * uDark;
      gl_FragColor = vec4(c, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` });
export const WATER = new THREE.Mesh(WG, WATERM); WATER.frustumCulled = false; scene.add(WATER);

// ---------- spray / sand particles: one pooled point cloud, filled by the story each frame ----------
const PN = 6000; const PP = new Float32Array(PN * 3), PS = new Float32Array(PN), PC = new Float32Array(PN * 3);
const PG = new THREE.BufferGeometry(); PG.setAttribute("position", new THREE.BufferAttribute(PP, 3)); PG.setAttribute("size", new THREE.BufferAttribute(PS, 1)); PG.setAttribute("color", new THREE.BufferAttribute(PC, 3));
export const PARTS = new THREE.Points(PG, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, vertexColors: true,
  uniforms: { uPS: { value: 1 } },   // drawing-buffer height ÷ 1920: a drop is the same size in the frame at any render scale
  vertexShader: `uniform float uPS; attribute float size; varying vec3 vC; varying float vS; void main(){ vC = color; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_PointSize = min(size * 1100.0 / -mv.z, 90.0) * uPS; vS = size * smoothstep(0.6, 2.0, -mv.z); gl_Position = projectionMatrix * mv; }`,
  fragmentShader: `varying vec3 vC; varying float vS; void main(){ vec2 q = gl_PointCoord - 0.5; float d = length(q); if (d > 0.5 || vS <= 0.0) discard; gl_FragColor = vec4(vC, smoothstep(0.5, 0.15, d) * 0.85);
    #include <colorspace_fragment>
  }` }));
PARTS.frustumCulled = false; scene.add(PARTS);
const _ps = new THREE.Vector2(); PARTS.onBeforeRender = (r) => { PARTS.material.uniforms.uPS.value = r.getDrawingBufferSize(_ps).y / 1920; };
let pn = 0;
export const parts = {
  begin() { pn = 0; },
  add(p, size, c) { if (pn >= PN) return; PP[pn * 3] = p.x; PP[pn * 3 + 1] = p.y; PP[pn * 3 + 2] = p.z; PS[pn] = size; PC[pn * 3] = c[0]; PC[pn * 3 + 1] = c[1]; PC[pn * 3 + 2] = c[2]; pn++; },
  end() { for (let i = pn; i < PN; i++) PS[i] = 0; PG.attributes.position.needsUpdate = PG.attributes.size.needsUpdate = PG.attributes.color.needsUpdate = true; PG.setDrawRange(0, PN); },
};
export const hash = (s) => { const x = Math.sin(s * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
// a ballistic puff: n particles thrown from p0 along dir at time t0 (deterministic per seed); g = gravity
export function puff(t, t0, p0, dir, n, { spread = 0.6, speed = 4, g = 9.8, life = 1.4, size = 0.06, col = [0.9, 0.82, 0.66], seed = 1 } = {}) {
  const a = t - t0; if (a < 0 || a > life + 0.6) return;
  for (let i = 0; i < n; i++) { const r = hash(seed * 31 + i), r2 = hash(seed * 77 + i * 3.1), r3 = hash(seed * 13 + i * 7.7); const ai = a - r * 0.25; if (ai < 0 || ai > life) continue;
    const d = V(dir.x + (r2 - 0.5) * spread * 2, dir.y + (r3 - 0.5) * spread, dir.z + (hash(i + seed) - 0.5) * spread * 2).normalize().multiplyScalar(speed * (0.6 + 0.6 * r));
    const p = p0.clone().addScaledVector(d, ai); p.y -= 0.5 * g * ai * ai; const fl = sandH(p.x, p.z); if (p.y < fl) continue;
    parts.add(p, size * (0.6 + 0.8 * r3) * (1 - 0.4 * ai / life), col); }
}
export { fbm, nz, ss };
