// PHYSICS FX, analytic (any frame computes on its own, so the farm can render frames in any order):
//  · smoke / dust / fire: camera-facing soft sprites (instanced), each a particle with linear drag, buoyancy (hot gas rises,
//    dust settles), growth by entrainment (r ∝ age^0.6), fading; fire sprites are additive and cool from white-yellow to red;
//  · solids: shell casings, sparks, glass, wood splinters, juice drops — ballistic with drag, they stop on the bricks (y = 0)
//    with one damped bounce and keep their last spin.
import { THREE, H } from "./kit/hd.js";
const { V, lerp, clamp } = H;
const G = 9.81;
function hash(i, k = 0) { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); }
// billowy smoke texture: many soft blobs (a cauliflower edge), white, alpha in the texture
const smokeTex = H.canvasTex(256, 256, (g, w, h) => { const c = w / 2;
  for (let i = 0; i < 70; i++) { const a = hash(i) * 6.283, rr = Math.pow(hash(i, 1), 0.7) * c * 0.62, x = c + Math.cos(a) * rr, y = c + Math.sin(a) * rr, r = c * (0.18 + 0.22 * hash(i, 2));
    const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, `rgba(255,255,255,${0.16 + 0.1 * hash(i, 3)})`); gr.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = gr; g.fillRect(0, 0, w, h); } });
smokeTex.colorSpace = THREE.NoColorSpace;
const VS = `attribute vec3 iPos; attribute vec4 iCol; attribute vec2 iSR; varying vec2 vUv; varying vec4 vCol; varying float vH;
  void main(){ vUv = uv; vCol = iCol; vec4 mv = modelViewMatrix * vec4(iPos, 1.0); float c = cos(iSR.y), s = sin(iSR.y);
    vec2 o = vec2(c * position.x - s * position.y, s * position.x + c * position.y) * iSR.x; mv.xy += o; vH = position.y + 0.5; gl_Position = projectionMatrix * mv; }`;
const FS_SMOKE = `uniform sampler2D map; uniform vec3 sun, amb; varying vec2 vUv; varying vec4 vCol; varying float vH;
  void main(){ float a = texture2D(map, vUv).a * vCol.a; if (a < 0.003) discard; vec3 c = vCol.rgb * (amb + sun * (0.35 + 0.65 * vH)); gl_FragColor = vec4(c, a); }`;
const FS_FIRE = `uniform sampler2D map; varying vec2 vUv; varying vec4 vCol; void main(){ float a = texture2D(map, vUv).a; gl_FragColor = vec4(vCol.rgb * a * vCol.a * 4.0, 1.0); }`;
function spriteSys(max, fire) {
  const g = new THREE.InstancedBufferGeometry(); const pl = new THREE.PlaneGeometry(1, 1); g.index = pl.index; g.setAttribute("position", pl.attributes.position); g.setAttribute("uv", pl.attributes.uv);
  const P = new Float32Array(max * 3), C = new Float32Array(max * 4), S = new Float32Array(max * 2);
  g.setAttribute("iPos", new THREE.InstancedBufferAttribute(P, 3)); g.setAttribute("iCol", new THREE.InstancedBufferAttribute(C, 4)); g.setAttribute("iSR", new THREE.InstancedBufferAttribute(S, 2));
  const mat = new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: fire ? FS_FIRE : FS_SMOKE, transparent: true, depthWrite: false, blending: fire ? THREE.AdditiveBlending : THREE.NormalBlending,
    uniforms: { map: { value: smokeTex }, sun: { value: new THREE.Color(1.15, 1.08, 0.98) }, amb: { value: new THREE.Color(0.48, 0.52, 0.6) } } });
  const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = fire ? 6 : 5; H.scene.add(m);
  return { m, g, P, C, S, n: 0, max };
}
const SM = spriteSys(4000, false), FI = spriteSys(1500, true);
// solids
const solidGeo = { shell: (() => { const g = new THREE.CylinderGeometry(0.0105, 0.0105, 0.068, 10); g.rotateX(Math.PI / 2); return g; })(), brass: (() => { const g = new THREE.CylinderGeometry(0.0062, 0.0062, 0.033, 8); g.rotateX(Math.PI / 2); return g; })(),
  spark: new THREE.BoxGeometry(0.004, 0.004, 0.05), glass: new THREE.TetrahedronGeometry(0.02), wood: new THREE.BoxGeometry(0.05, 0.02, 0.4), drop: new THREE.SphereGeometry(0.008, 6, 4), chip: new THREE.DodecahedronGeometry(0.02) };
const solidMat = { shell: new THREE.MeshPhysicalMaterial({ color: 0xb22a20, roughness: 0.4, clearcoat: 0.6 }), brass: new THREE.MeshStandardMaterial({ color: 0xd1a54a, metalness: 1, roughness: 0.25 }),
  spark: new THREE.MeshBasicMaterial({ color: new THREE.Color(4, 2.6, 1.0), toneMapped: false }), glass: new THREE.MeshPhysicalMaterial({ color: 0x2f5a2a, roughness: 0.05, transparent: true, opacity: 0.7, clearcoat: 1 }),
  wood: new THREE.MeshStandardMaterial({ color: 0x7a5a3a, roughness: 0.85 }), drop: new THREE.MeshPhysicalMaterial({ color: 0xff8a10, roughness: 0.1, clearcoat: 1, transmission: 0 }), chip: new THREE.MeshStandardMaterial({ color: 0x9b8a74, roughness: 0.9 }) };
const SOL = {}; for (const k in solidGeo) { const im = new THREE.InstancedMesh(solidGeo[k], solidMat[k], 600); im.castShadow = k !== "spark"; im.frustumCulled = false; im.count = 0; H.scene.add(im); SOL[k] = im; }

const bursts = [];
/** add a burst: kind ∈ smoke|dust|fire|steam (sprites) or a solid kind; f(i) → { p, v, r (start radius), life, col, drag, buoy, grow, a } */
export function burst(kind, t0, n, f, dt = 0) { bursts.push({ kind, t0, n, f, dt, cache: [] }); }
export function clearFX() { bursts.length = 0; }
const _m4 = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = V(), _p = V(), _c = new THREE.Color();
function ballistic(p0, v0, k, buoy, age, out) { const e = Math.exp(-k * age), a = (1 - e) / k; const gy = -G + buoy;
  out.set(p0.x + v0.x * a, p0.y + v0.y * a + (gy / k) * (age - a), p0.z + v0.z * a); return out; }
/** per frame: build every live particle at time t (frames are independent) */
export function updateFX(t, wind = V(0.25, 0, -0.1)) {
  SM.n = FI.n = 0; const cnt = {}; for (const k in SOL) cnt[k] = 0;
  for (const B of bursts) {
    if (t < B.t0) continue;
    for (let i = 0; i < B.n; i++) {
      const te = B.t0 + i * B.dt; if (t < te) break; const age = t - te;
      const d = B.cache[i] ||= B.f(i);
      if (age > (d.life ?? 3)) continue;
      if (SOL[B.kind]) { const k = d.drag ?? 0.4; let tl = age; const r = 0.01;
        for (let tt = 0.02; tt <= age; tt += 0.015) { ballistic(d.p, d.v, k, 0, tt, _p); if (_p.y <= r) { tl = tt; break; } }
        ballistic(d.p, d.v, k, 0, tl, _p); let spin = Math.min(age, tl);
        if (tl < age) { // one small bounce then rest
          const s = age - tl, vb = 1.2 * (d.bounce ?? 0.25); const hop = Math.max(0, vb * s - 0.5 * G * s * s); _p.y = r + hop; const sl = Math.min(s, 0.3); _p.x += d.v.x * 0.08 * sl; _p.z += d.v.z * 0.08 * sl; spin = tl + Math.min(s, 0.25); }
        _p.y = Math.max(_p.y, d.floor ?? 0.006);
        const w = d.spin ?? 12; _e.set(hash(i, 5) * 6 + spin * w, hash(i, 6) * 6 + spin * w * 0.7, hash(i, 7) * 6); _q.setFromEuler(_e);
        let sc = d.r ?? 1; if (B.kind === "spark") { sc *= clamp(1 - age / (d.life ?? 0.4)); if (sc <= 0) continue; }
        _s.set(sc, sc, sc); _m4.compose(_p, _q, _s); const im = SOL[B.kind]; if (cnt[B.kind] < 600) im.setMatrixAt(cnt[B.kind]++, _m4); continue; }
      const sys = B.kind === "fire" ? FI : SM; if (sys.n >= sys.max) continue;
      const k = d.drag ?? 2.5; ballistic(d.p, d.v, k, (d.buoy ?? 0) + G * (B.kind === "dust" ? 0.97 : 1.0), age, _p);
      _p.addScaledVector(wind, age * (d.windK ?? 1)); if (_p.y < (d.r0floor ?? 0.05)) _p.y = d.r0floor ?? 0.05;
      const L = d.life ?? 3, u = age / L; const r = (d.r ?? 0.2) * (1 + (d.grow ?? 2.5) * Math.pow(age, 0.6));
      let a = (d.a ?? 0.6) * Math.min(1, age / (d.fadeIn ?? 0.05)) * Math.pow(1 - u, d.fadePow ?? 1.4);
      const j = sys.n++; sys.P[j * 3] = _p.x; sys.P[j * 3 + 1] = _p.y; sys.P[j * 3 + 2] = _p.z; sys.S[j * 2] = r * 2; sys.S[j * 2 + 1] = hash(i, 9) * 6.28 + age * (hash(i, 10) - 0.5) * 0.8;
      if (B.kind === "fire") { const cool = clamp(u * 1.6); _c.setRGB(1, lerp(0.85, 0.32, cool), lerp(0.55, 0.05, cool)); }
      else _c.set(d.col ?? 0xbfbcb6);
      sys.C[j * 4] = _c.r; sys.C[j * 4 + 1] = _c.g; sys.C[j * 4 + 2] = _c.b; sys.C[j * 4 + 3] = a;
    }
  }
  for (const s of [SM, FI]) { s.g.instanceCount = s.n; for (const k of ["iPos", "iCol", "iSR"]) s.g.attributes[k].needsUpdate = true; }
  for (const k in SOL) { SOL[k].count = cnt[k]; SOL[k].instanceMatrix.needsUpdate = true; }
}
// ---------- presets ----------
const rv = (i, k, s = 1) => (hash(i, k) - 0.5) * 2 * s;
/** gun smoke from a muzzle: p muzzle (world), dir (world unit) */
export function gunSmoke(t0, p, dir, { n = 10, k = 1, col = 0xd8d6d0 } = {}) {
  burst("smoke", t0, n, (i) => ({ p: p.clone().addScaledVector(dir, 0.05 + 0.03 * i), v: dir.clone().multiplyScalar(lerp(6, 1, i / n) * k).add(V(rv(i, 1, 0.4), rv(i, 2, 0.3) + 0.2, rv(i, 3, 0.4))), r: 0.05 * k, grow: 1.6, drag: 4, buoy: 0.4, life: 2.6 + hash(i, 4), a: 0.3, col, windK: 1 }));
}
/** a big dust burst on the ground at p (silencer drop, landing, cart crash) */
export function dustBurst(t0, p, { n = 40, R = 1.2, k = 1, col = 0xc9b8a0, up = 1.2 } = {}) {
  burst("dust", t0, n, (i) => { const a = hash(i, 1) * 6.283, s = (0.5 + hash(i, 2)) * 3.2 * k; return { p: p.clone().add(V(Math.cos(a) * 0.2 * R, 0.1 + hash(i, 3) * 0.3, Math.sin(a) * 0.2 * R)), v: V(Math.cos(a) * s, (0.3 + hash(i, 4)) * 1.1 * up, Math.sin(a) * s), r: 0.16 * R, grow: 1.5, drag: 3.6, buoy: 0, life: 2.0 + hash(i, 5) * 1.0, a: 0.2, col, fadeIn: 0.04 }; });
  burst("chip", t0, Math.round(n * 0.6), (i) => { const a = hash(i, 11) * 6.283, s = 1.5 + hash(i, 12) * 3; return { p: p.clone().add(V(0, 0.1, 0)), v: V(Math.cos(a) * s, 1 + hash(i, 13) * 3, Math.sin(a) * s), drag: 0.3, r: 0.4 + hash(i, 14) * 0.8, life: 9 }; });
}
/** fireball: hot core expanding + rising, then a rolling dark plume; sparks */
export function fireball(t0, p, dir, { R = 1, n = 60 } = {}) {
  burst("fire", t0, n, (i) => { const s = (0.4 + hash(i, 1)) * 7 * R; const v = dir.clone().multiplyScalar(s * 1.1).add(V(rv(i, 2, s * 0.5), rv(i, 3, s * 0.4) + 0.5, rv(i, 4, s * 0.5))); return { p: p.clone(), v, r: 0.12 * R, grow: 3.2, drag: 5, buoy: 4, life: 0.5 + hash(i, 5) * 0.45, a: 1, fadeIn: 0.01, fadePow: 1.2 }; }, 0.002);
  burst("smoke", t0 + 0.12, n, (i) => { const s = (0.3 + hash(i, 6)) * 4 * R; return { p: p.clone().addScaledVector(dir, 0.6 * R), v: dir.clone().multiplyScalar(s).add(V(rv(i, 7, s * 0.5), hash(i, 8) * 2, rv(i, 9, s * 0.5))), r: 0.25 * R, grow: 2.4, drag: 3, buoy: 1.4, life: 4 + hash(i, 10) * 2, a: 0.55, col: 0x3a3632, fadeIn: 0.15 }; }, 0.004);
  burst("spark", t0, 40, (i) => ({ p: p.clone(), v: dir.clone().multiplyScalar(8).add(V(rv(i, 11, 6), rv(i, 12, 5) + 2, rv(i, 13, 6))), drag: 0.8, life: 0.5 + hash(i, 14) * 0.6, spin: 0 }));
}
