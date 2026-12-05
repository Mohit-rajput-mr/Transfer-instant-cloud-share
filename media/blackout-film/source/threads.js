// THE THREADS: treated carbon-fibre filament, a fraction of a millimetre thick, kilometres of it.
//  · Strands: screen-space ribbons (≥ 1.3 px wide, so they never break up into dots), Kajiya-Kay glint along the fibre,
//    alpha per point (ends fade), drawn in one mesh for hundreds of strands.
//  · simulate(): deterministic verlet ropes under gravity + heavy air drag + gusting wind, colliding with every conductor
//    and the gravel, sticking where they touch (friction). Contacts across two phases (or phase → earthed steel) are
//    recorded as short-circuit events. Run once at load and stored at 30 Hz (the farm renders shards out of order).
import { THREE, H } from "./kit/hd.js";
const { V, clamp, lerp } = H;

export class Strands {
  constructor(n, m, { color = 0xb9c0c8, width = 1.4, glint = 1, additive = false, opacity = 1, wworld = 0 } = {}) {
    this.n = n; this.m = m; const nv = n * m * 2;
    const g = new THREE.BufferGeometry();
    this.P = new Float32Array(nv * 3); this.T = new Float32Array(nv * 3); this.A = new Float32Array(nv); const S = new Float32Array(nv);
    for (let i = 0; i < n * m; i++) { S[i * 2] = -1; S[i * 2 + 1] = 1; }
    const idx = []; for (let s = 0; s < n; s++) for (let k = 0; k < m - 1; k++) { const a = (s * m + k) * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    g.setIndex(idx); g.setAttribute("position", new THREE.BufferAttribute(this.P, 3)); g.setAttribute("aT", new THREE.BufferAttribute(this.T, 3));
    g.setAttribute("aA", new THREE.BufferAttribute(this.A, 1)); g.setAttribute("aS", new THREE.BufferAttribute(S, 1));
    this.u = { uW: { value: width }, uWW: { value: wworld }, uRes: { value: new THREE.Vector2(H.W, H.HH) }, uC: { value: new THREE.Color(color) }, uL: { value: V(0, 1, 0) }, uG: { value: glint }, uO: { value: opacity }, uHot: { value: new THREE.Color(0, 0, 0) } };
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: this.u, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      vertexShader: `attribute vec3 aT; attribute float aA, aS; uniform float uW, uWW; uniform vec2 uRes; varying float vA, vG; varying vec3 vT, vV;
        void main(){ vec4 c0 = projectionMatrix * modelViewMatrix * vec4(position, 1.0); vec4 c1 = projectionMatrix * modelViewMatrix * vec4(position + aT * 0.05, 1.0);
          vec2 s0 = c0.xy / c0.w, s1 = c1.xy / c1.w; vec2 d = normalize((s1 - s0) * uRes + 1e-6); vec2 nrm = vec2(-d.y, d.x);
          float px = max(uW, uWW * uRes.y * projectionMatrix[1][1] * 0.5 / max(c0.w, 1e-3));        // world width → pixels, never thinner than uW
          float fade = clamp(px / max(uW, 1e-3), 0.0, 1.0);
          c0.xy += nrm * aS * max(px, uW) / uRes * c0.w; gl_Position = c0;
          vA = aA * min(1.0, px / 1.0); vT = normalize((modelMatrix * vec4(aT, 0.0)).xyz); vV = normalize(cameraPosition - (modelMatrix * vec4(position, 1.0)).xyz); }`,
      fragmentShader: `uniform vec3 uC, uL, uHot; uniform float uG, uO; varying float vA; varying vec3 vT, vV;
        void main(){ vec3 Hh = normalize(uL + vV); float th = dot(vT, Hh); float kk = pow(sqrt(max(0.0, 1.0 - th * th)), 60.0);
          float dif = sqrt(max(0.0, 1.0 - pow(dot(vT, uL), 2.0)));
          float fwd = pow(max(0.0, dot(-vV, uL)), 6.0);   // backlit: light scattered forward along the fibre (dew, dust)
          vec3 c = uC * (0.35 + 0.4 * dif) + vec3(1.0, 0.95, 0.85) * (kk * 2.5 + fwd * 1.6) * uG + uHot;
          gl_FragColor = vec4(c, vA * uO); }` }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 4;
  }
  /** write strand s from an array of points (length m), alpha per point via fn(k) */
  set(s, pts, alpha = 1) { const m = this.m; for (let k = 0; k < m; k++) { const p = pts[Math.min(k, pts.length - 1)], q = pts[Math.min(k + 1, pts.length - 1)], o = pts[Math.max(k - 1, 0)];
      const tx = q.x - o.x, ty = q.y - o.y, tz = q.z - o.z, l = Math.hypot(tx, ty, tz) || 1; const a = typeof alpha === "function" ? alpha(k / (m - 1)) : alpha;
      for (const j of [0, 1]) { const v = (s * m + k) * 2 + j; this.P.set([p.x, p.y, p.z], v * 3); this.T.set([tx / l, ty / l, tz / l], v * 3); this.A[v] = a; } } }
  /** write from a flat Float32Array (m points × 3) at offset */
  setF(s, F, off, alpha = 1, lerpF = null, k2 = 0) { const m = this.m;
    const g = (k, c) => { const i = off + Math.min(m - 1, Math.max(0, k)) * 3 + c; return lerpF ? F[i] + (lerpF[i] - F[i]) * k2 : F[i]; };
    for (let k = 0; k < m; k++) { const tx = g(k + 1, 0) - g(k - 1, 0), ty = g(k + 1, 1) - g(k - 1, 1), tz = g(k + 1, 2) - g(k - 1, 2), l = Math.hypot(tx, ty, tz) || 1;
      const a = typeof alpha === "function" ? alpha(k / (m - 1)) : alpha;
      for (const j of [0, 1]) { const v = (s * m + k) * 2 + j; this.P[v * 3] = g(k, 0); this.P[v * 3 + 1] = g(k, 1); this.P[v * 3 + 2] = g(k, 2); this.T[v * 3] = tx / l; this.T[v * 3 + 1] = ty / l; this.T[v * 3 + 2] = tz / l; this.A[v] = a; } } }
  hide(s) { const m = this.m; for (let k = 0; k < m * 2; k++) this.A[s * m * 2 + k] = 0; }
  commit() { const a = this.mesh.geometry.attributes; a.position.needsUpdate = a.aT.needsUpdate = a.aA.needsUpdate = true; }
}

// ---------- deterministic noise for wind ----------
const hash = (n) => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };
const vn1 = (x) => { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return lerp(hash(i), hash(i + 1), u) * 2 - 1; };
export { hash, vn1 };

/**
 * Verlet rope simulation.
 *  init: array of strands, each an array of V (m points);   wires: [{ pts, r, ph }];   wind(t, x, y, z, out) → sets out (m/s)
 *  returns { frames: Float32Array[] (each n*m*3), fps, t0, events: [{ t, a, b, s }], landed: Float32Array (final) }
 */
export function simulate({ init, wires, wind, t0, t1, fps = 30, sub = 3, seg, drag = 2.6, stick = 0.985, ground = 0.02, iters = 6, pin = null }) {
  const n = init.length, m = init[0].length, N = n * m;
  const p = new Float32Array(N * 3), q = new Float32Array(N * 3); init.forEach((s, i) => s.forEach((v, k) => { p.set([v.x, v.y, v.z], (i * m + k) * 3); }));
  q.set(p);
  const L = seg || init[0][0].distanceTo(init[0][1]);
  // segment grid (x, z) for the wires
  const CS = 4, grid = new Map(), segs = [];
  for (const w of wires) for (let i = 0; i < w.pts.length - 1; i++) { const a = w.pts[i], b = w.pts[i + 1]; const sg = { ax: a.x, ay: a.y, az: a.z, bx: b.x, by: b.y, bz: b.z, r: w.r, ph: w.ph, ymin: Math.min(a.y, b.y) - w.r, ymax: Math.max(a.y, b.y) + w.r }; segs.push(sg);
    const x0 = Math.floor((Math.min(a.x, b.x) - w.r) / CS), x1 = Math.floor((Math.max(a.x, b.x) + w.r) / CS), z0 = Math.floor((Math.min(a.z, b.z) - w.r) / CS), z1 = Math.floor((Math.max(a.z, b.z) + w.r) / CS);
    for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) { const k = x * 100003 + z; if (!grid.has(k)) grid.set(k, []); grid.get(k).push(sg); } }
  let YMAX = -1e9; for (const s of segs) YMAX = Math.max(YMAX, s.ymax);
  const contact = new Int8Array(N).fill(-9), fired = new Uint8Array(n), events = [], wv = { x: 0, y: 0, z: 0 };
  const dt = 1 / (fps * sub); const frames = []; const steps = Math.round((t1 - t0) * fps);
  for (let f = 0; f <= steps; f++) {
    frames.push(p.slice());
    if (f === steps) break;
    for (let ss = 0; ss < sub; ss++) { const t = t0 + (f + ss / sub) * (1 / fps);
      // integrate: velocity relaxes toward the local wind (fibres are almost weightless), plus a little gravity
      for (let i = 0; i < N; i++) { const o = i * 3; const x = p[o], y = p[o + 1], z = p[o + 2];
        let vx = (x - q[o]) / dt, vy = (y - q[o + 1]) / dt, vz = (z - q[o + 2]) / dt;
        if (pin && pin(i, t)) { q[o] = x; q[o + 1] = y; q[o + 2] = z; continue; }
        wind(t, x, y, z, wv, i);
        if (contact[i] !== -9) { vx *= stick; vy *= stick; vz *= stick; }
        vx += (wv.x - vx) * drag * dt; vy += (wv.y - vy) * drag * dt; vz += (wv.z - vz) * drag * dt;
        q[o] = x; q[o + 1] = y; q[o + 2] = z; p[o] = x + vx * dt; p[o + 1] = y + vy * dt; p[o + 2] = z + vz * dt; }
      // constraints (inextensible) + collisions
      for (let it = 0; it < iters; it++) {
        for (let s = 0; s < n; s++) for (let k = 0; k < m - 1; k++) { const a = (s * m + k) * 3, b = a + 3; const dx = p[b] - p[a], dy = p[b + 1] - p[a + 1], dz = p[b + 2] - p[a + 2]; const d = Math.hypot(dx, dy, dz) || 1e-6; const c = (d - L) / d * 0.5;
          const ca = contact[s * m + k] !== -9 ? 0.2 : 1, cb = contact[s * m + k + 1] !== -9 ? 0.2 : 1, w = ca + cb; p[a] += dx * c * 2 * ca / w; p[a + 1] += dy * c * 2 * ca / w; p[a + 2] += dz * c * 2 * ca / w; p[b] -= dx * c * 2 * cb / w; p[b + 1] -= dy * c * 2 * cb / w; p[b + 2] -= dz * c * 2 * cb / w; }
        if (it % 2 === 1 || it === iters - 1) for (let i = 0; i < N; i++) { const o = i * 3; let x = p[o], y = p[o + 1], z = p[o + 2]; let hit = -9;
          if (y < ground) { p[o + 1] = ground; q[o] = lerp(q[o], x, 0.9); q[o + 2] = lerp(q[o + 2], z, 0.9); hit = -2; }
          else if (y < YMAX + 0.5) { const cell = grid.get(Math.floor(x / CS) * 100003 + Math.floor(z / CS)); if (cell) for (const sg of cell) { if (y < sg.ymin || y > sg.ymax) continue;
            const ex = sg.bx - sg.ax, ey = sg.by - sg.ay, ez = sg.bz - sg.az; const ll = ex * ex + ey * ey + ez * ez; let u = ((x - sg.ax) * ex + (y - sg.ay) * ey + (z - sg.az) * ez) / ll; u = u < 0 ? 0 : u > 1 ? 1 : u;
            const cx = sg.ax + ex * u, cy = sg.ay + ey * u, cz = sg.az + ez * u; const dx = x - cx, dy = y - cy, dz = z - cz; const d = Math.hypot(dx, dy, dz);
            if (d < sg.r) { const k2 = (sg.r - d) / (d || 1e-6); x += dx * k2; y += dy * k2; z += dz * k2; if (d < 1e-6) y = cy + sg.r; p[o] = x; p[o + 1] = y; p[o + 2] = z;
              q[o] = lerp(q[o], x, 0.85); q[o + 1] = lerp(q[o + 1], y, 0.85); q[o + 2] = lerp(q[o + 2], z, 0.85); hit = sg.ph; } } }
          contact[i] = hit; }
      }
      // short circuits: a strand touching two different live phases, or a live phase and earthed steel / the ground
      if (ss === 0) for (let s = 0; s < n; s++) { if (fired[s] > 1) continue; let pa = -9, ia = -1, pb = -9, ib = -1;
        for (let k = 0; k < m; k++) { const c = contact[s * m + k]; if (c === -9) continue; if (pa === -9) { pa = c; ia = k; } else if (c !== pa && (c >= 0 || pa >= 0)) { pb = c; ib = k; break; } }
        if (pb !== -9 && (pa >= 0 || pb >= 0)) { const A = V(p[(s * m + ia) * 3], p[(s * m + ia) * 3 + 1], p[(s * m + ia) * 3 + 2]), B = V(p[(s * m + ib) * 3], p[(s * m + ib) * 3 + 1], p[(s * m + ib) * 3 + 2]);
          if (!fired[s] || t - events[events.length - 1].t > 0.4) { events.push({ t, a: A, b: B, s, ka: ia, kb: ib, pa, pb }); fired[s]++; } } }
    }
  }
  return { frames, fps, t0, t1, events, n, m, contact };
}
/** sample a simulation at time t into a Strands object (strands s0.. of it) */
export function showSim(sim, S, t, alpha = 1, s0 = 0) {
  const f = clamp((t - sim.t0) * sim.fps, 0, sim.frames.length - 1.001); const i = Math.floor(f), k = f - i;
  for (let s = 0; s < sim.n; s++) S.setF(s0 + s, sim.frames[i], s * sim.m * 3, alpha, sim.frames[i + 1], k);
}

// ---------- electric arcs: jagged, branching, flickering every frame ----------
export class Arcs {
  constructor(max = 24) { this.S = new Strands(max * 3, 18, { color: 0x000000, width: 3.2, glint: 0, additive: true }); this.S.u.uHot.value.set(2.2, 2.6, 4.2); this.max = max;
    this.light = new THREE.PointLight(0xaec8ff, 0, 400, 1.6); H.scene.add(this.light); }
  /** list: [{ a, b, k (0..1 brightness), seed }] */
  draw(list, frameSeed) { let si = 0; const L = V(); let tot = 0; for (const s of [this.S]) for (let i = 0; i < this.S.n; i++) this.S.hide(i);
    for (const e of list.slice(0, this.max)) { if (e.k <= 0) continue; tot += e.k; L.addScaledVector(e.a.clone().add(e.b), 0.5 * e.k);
      for (let br = 0; br < 3; br++) { const pts = []; const len = e.a.distanceTo(e.b); const amp = len * (br ? 0.22 : 0.13);
        const b2 = br ? e.a.clone().lerp(e.b, 0.3 + 0.4 * hash(e.seed + br * 7 + frameSeed)).add(V(vn1(e.seed + br + frameSeed) * len * 0.4, -len * 0.3 * hash(br + frameSeed * 3.1), vn1(e.seed * 2 + br + frameSeed) * len * 0.4)) : e.b;
        const along = (u) => { if (!e.path || br) return e.a.clone().lerp(b2, u); const f = u * (e.path.length - 1), i = Math.min(e.path.length - 2, Math.floor(f)); return e.path[i].clone().lerp(e.path[i + 1], f - i); };
        for (let k = 0; k < 18; k++) { const u = k / 17; const p = along(u); const env = Math.sin(Math.PI * u) * (e.path && !br ? 0.35 : 1);
          p.x += vn1(e.seed * 13 + k * 1.7 + frameSeed * 5.3 + br * 31) * amp * env; p.y += vn1(e.seed * 7 + k * 1.3 + frameSeed * 3.7 + br * 17) * amp * env; p.z += vn1(e.seed * 3 + k * 1.9 + frameSeed * 4.1 + br * 11) * amp * env; pts.push(p); }
        this.S.set(si++, pts, (u) => e.k * (br ? 0.55 : 1) * (br ? 1 - u : 1)); } }
    this.S.commit(); this.light.intensity = tot > 0 ? 2.2e4 * Math.min(2, tot) : 0; if (tot > 0) this.light.position.copy(L.multiplyScalar(1 / tot)); return tot; }
}
