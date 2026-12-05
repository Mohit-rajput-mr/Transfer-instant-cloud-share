// BULLWHIP, simulated (not keyframed): a braided leather thong (1.9 m, tapering 9 mm → 2 mm), a fall (0.45 m) and a nylon
// cracker (0.12 m), as a chain of point masses (mass ∝ cross-section, so the tip is ~60× lighter than the heel) with
// inextensible links, bending stiffness near the handle (second-neighbour links), air drag, gravity, and floor contact with
// friction. The heel of the thong is driven by the rigid handle in the cowboy's hand (his motion-captured arm). Energy put in
// by the throw travels down the loop into ever lighter segments, so the tip accelerates — the crack is the moment the tip's
// speed peaks (found by the sim, not chosen), where we put the puff, the shock ring and the sound.
// The whole run is simulated once at load (dt 1/2400 s) and stored at 480 Hz, so any frame can be rendered alone.
import { THREE, H } from "./kit/hd.js";
const { V } = H;
export const HANDLE = 0.3;
export function makeWhip(scene, { N = 46, floorY = 0, thong = 1.9, fall = 0.45, cracker = 0.12 } = {}) {
  const L = thong + fall + cracker, seg = L / N;
  const s = (i) => (i * seg) / L;                                   // 0 heel … 1 tip
  const rad = (u) => (u < thong / L ? 0.0095 - (0.0095 - 0.0032) * (u / (thong / L)) : u < (thong + fall) / L ? 0.0032 - 0.0008 * ((u - thong / L) / (fall / L)) : 0.0018);
  const invM = Array.from({ length: N + 1 }, (_, i) => { const r = rad(s(i)); return 1 / (r * r * 1e5); });
  const W = { N, seg, L, rad, runs: [], cracks: [] };

  /** simulate [t0, t1] with heel(t) → { p: heel position, d: handle direction }; init: array of N+1 positions or a function */
  W.simulate = (t0, t1, heel, init) => {
    const dt = 1 / 2400, sub = 5, n = N + 1;
    let x = new Float32Array(n * 3), px = new Float32Array(n * 3);
    const h0 = heel(t0); for (let i = 0; i < n; i++) { const q = init(i, h0); x.set([q.x, q.y, q.z], i * 3); }
    px.set(x);
    const frames = [], speeds = []; let t = t0, step = 0;
    const g = -9.81 * dt * dt;
    while (t <= t1 + 1e-6) {
      const h = heel(t); const hp = h.p.clone().addScaledVector(h.d, HANDLE);
      // integrate
      for (let i = 1; i < n; i++) { const k = i * 3; for (let c = 0; c < 3; c++) { const v = (x[k + c] - px[k + c]); const drag = 1 - Math.min(0.02, 0.0004 + Math.abs(v) * 0.08 * (1 - s(i) * 0.4)); px[k + c] = x[k + c]; x[k + c] += v * drag + (c === 1 ? g : 0); } }
      px[0] = x[0]; px[1] = x[1]; px[2] = x[2]; x[0] = hp.x; x[1] = hp.y; x[2] = hp.z;
      // node 1 leaves the handle along its axis (the knot at the heel is stiff)
      for (let it = 0; it < 24; it++) {
        // stiff start: node 1 pulled toward the handle axis
        { const k = 3; const tx = hp.x + h.d.x * seg, ty = hp.y + h.d.y * seg, tz = hp.z + h.d.z * seg; x[k] += (tx - x[k]) * 0.35; x[k + 1] += (ty - x[k + 1]) * 0.35; x[k + 2] += (tz - x[k + 2]) * 0.35; }
        for (let i = 0; i < N; i++) { const a = i * 3, b = a + 3; const dx = x[b] - x[a], dy = x[b + 1] - x[a + 1], dz = x[b + 2] - x[a + 2]; const d = Math.hypot(dx, dy, dz) || 1e-9;
          const wa = i === 0 ? 0 : invM[i], wb = invM[i + 1], k = (d - seg) / d / (wa + wb); x[a] += dx * k * wa; x[a + 1] += dy * k * wa; x[a + 2] += dz * k * wa; x[b] -= dx * k * wb; x[b + 1] -= dy * k * wb; x[b + 2] -= dz * k * wb; }
        // bending stiffness: strong at the heel, fading out by the middle of the thong
        for (let i = 0; i < N - 1; i++) { const st = 0.5 * Math.max(0, 1 - s(i) / 0.55); if (st <= 0) break; const a = i * 3, b = a + 6; const dx = x[b] - x[a], dy = x[b + 1] - x[a + 1], dz = x[b + 2] - x[a + 2]; const d = Math.hypot(dx, dy, dz) || 1e-9;
          if (d >= 2 * seg * 0.985) continue; const wa = i === 0 ? 0 : invM[i], wb = invM[i + 2], k = st * (d - 2 * seg * 0.985) / d / (wa + wb);
          x[a] += dx * k * wa; x[a + 1] += dy * k * wa; x[a + 2] += dz * k * wa; x[b] -= dx * k * wb; x[b + 1] -= dy * k * wb; x[b + 2] -= dz * k * wb; }
      }
      // floor + friction
      for (let i = 1; i < n; i++) { const k = i * 3, r = rad(s(i)); if (x[k + 1] < floorY + r) { x[k + 1] = floorY + r; px[k] += (x[k] - px[k]) * 0.35; px[k + 2] += (x[k + 2] - px[k + 2]) * 0.35; px[k + 1] = x[k + 1]; } }
      if (step % sub === 0) { frames.push(Float32Array.from(x)); const k = N * 3; speeds.push(Math.hypot(x[k] - px[k], x[k + 1] - px[k + 1], x[k + 2] - px[k + 2]) / dt); }
      t += dt; step++;
    }
    const run = { t0, t1, fps: 2400 / sub, frames, speeds }; W.runs.push(run);
    // cracks: tip-speed peaks above 40 % of the run's maximum, ≥ 0.25 s apart
    const mx = Math.max(...speeds.slice(Math.round(0.4 * run.fps))); for (let i = Math.round(0.4 * run.fps); i < speeds.length - 2; i++) if (speeds[i] > 0.4 * mx && speeds[i] >= speeds[i - 1] && speeds[i] >= speeds[i + 1] && speeds[i] >= speeds[i - 2] && speeds[i] >= speeds[i + 2]) {
      const tc = t0 + i / run.fps; const last = W.cracks[W.cracks.length - 1]; if (last && tc - last.t < 0.25) { if (speeds[i] > last.v) Object.assign(last, { t: tc, v: speeds[i], p: V(frames[i][N * 3], frames[i][N * 3 + 1], frames[i][N * 3 + 2]) }); continue; }
      W.cracks.push({ t: tc, v: speeds[i], p: V(frames[i][N * 3], frames[i][N * 3 + 1], frames[i][N * 3 + 2]) }); }
    return run;
  };

  // ---------- look: braided kangaroo-hide leather (8-plait), darker belly; the cracker is pale nylon ----------
  const braid = H.canvasTex(256, 64, (c, w, h) => { c.fillStyle = "#3a2214"; c.fillRect(0, 0, w, h);
    for (let k = -8; k < 24; k++) for (const dir of [1, -1]) { const x0 = k * 16; c.strokeStyle = dir > 0 ? "#6b4026" : "#5a3420"; c.lineWidth = 7; c.beginPath(); c.moveTo(x0, 0); c.lineTo(x0 + dir * 32, h); c.stroke();
      c.strokeStyle = "rgba(255,220,180,0.18)"; c.lineWidth = 2; c.beginPath(); c.moveTo(x0 + 2, 0); c.lineTo(x0 + 2 + dir * 32, h); c.stroke(); } });
  braid.wrapS = braid.wrapT = THREE.RepeatWrapping;
  const bump = H.canvasTex(256, 64, (c, w, h) => { c.fillStyle = "#777"; c.fillRect(0, 0, w, h); for (let k = -8; k < 24; k++) for (const dir of [1, -1]) { c.strokeStyle = "#ddd"; c.lineWidth = 5; c.beginPath(); c.moveTo(k * 16, 0); c.lineTo(k * 16 + dir * 32, h); c.stroke(); } });
  bump.wrapS = bump.wrapT = THREE.RepeatWrapping; bump.colorSpace = THREE.NoColorSpace;
  const mat = new THREE.MeshStandardMaterial({ map: braid, bumpMap: bump, bumpScale: 1.5, roughness: 0.55, metalness: 0 });
  const RS = 8, SEGS = N * 3; const ringN = SEGS + 1;
  const geo = new THREE.BufferGeometry(); const pos = new Float32Array(ringN * (RS + 1) * 3), nor = new Float32Array(pos.length), uv = new Float32Array(ringN * (RS + 1) * 2), col = new Float32Array(pos.length);
  const idx = []; for (let i = 0; i < SEGS; i++) for (let j = 0; j < RS; j++) { const a = i * (RS + 1) + j, b = a + RS + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  for (let i = 0; i < ringN; i++) for (let j = 0; j <= RS; j++) { const k = i * (RS + 1) + j, u = i / SEGS; uv[k * 2] = u * L * 30; uv[k * 2 + 1] = j / RS;
    const cr = u > (thong + fall) / L ? 1 : 0; col.set(cr ? [3.2, 3.0, 2.6] : u > thong / L ? [0.85, 0.8, 0.75] : [1, 1, 1], k * 3); }
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3)); geo.setAttribute("normal", new THREE.BufferAttribute(nor, 3)); geo.setAttribute("uv", new THREE.BufferAttribute(uv, 2)); geo.setAttribute("color", new THREE.BufferAttribute(col, 3)); geo.setIndex(idx);
  mat.vertexColors = true;
  const mesh = new THREE.Mesh(geo, mat); mesh.castShadow = true; mesh.frustumCulled = false; scene.add(mesh); W.mesh = mesh;
  // handle: 30 cm, braided over a steel core, knob at the butt, a wrist loop
  const hg = new THREE.Group(); scene.add(hg); W.handle = hg;
  const hm = new THREE.MeshStandardMaterial({ map: braid.clone(), bumpMap: bump, bumpScale: 2, roughness: 0.5 }); hm.map.repeat.set(3, 1);
  const hc = new THREE.Mesh(new THREE.CylinderGeometry(0.0115, 0.014, HANDLE, 16, 1), hm); hc.rotation.x = Math.PI / 2; hc.position.z = HANDLE / 2; hc.castShadow = true; hg.add(hc);
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.019, 20, 14), hm); knob.scale.set(1, 1, 1.25); hg.add(knob);
  const loop = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.003, 6, 30), new THREE.MeshStandardMaterial({ color: 0x3a2214, roughness: 0.6 })); loop.position.set(0, -0.05, -0.012); loop.rotation.y = Math.PI / 2; hg.add(loop);

  const P = Array.from({ length: N + 1 }, () => V()), c3 = new THREE.CatmullRomCurve3(P, false, "centripetal");
  const tmp = V(), tg = V(), nrm = V(), bin = V(), up = V(0, 1, 0);
  /** pose the whip at time t (returns false if t is outside every run) */
  W.update = (t, heel) => {
    const run = W.runs.find((r) => t >= r.t0 - 1e-6 && t <= r.t1 + 1e-6); if (!run) { mesh.visible = hg.visible = false; return false; }
    mesh.visible = hg.visible = true;
    const f = (t - run.t0) * run.fps, i0 = Math.min(run.frames.length - 1, Math.floor(f)), i1 = Math.min(run.frames.length - 1, i0 + 1), k = f - i0, A = run.frames[i0], B = run.frames[i1];
    for (let i = 0; i <= N; i++) P[i].set(A[i * 3] + (B[i * 3] - A[i * 3]) * k, A[i * 3 + 1] + (B[i * 3 + 1] - A[i * 3 + 1]) * k, A[i * 3 + 2] + (B[i * 3 + 2] - A[i * 3 + 2]) * k);
    if (heel) { const h = heel(t); hg.position.copy(h.p); hg.lookAt(h.p.clone().add(h.d)); P[0].copy(h.p).addScaledVector(h.d, HANDLE); }
    c3.updateArcLengths();
    let prevN = null;
    for (let i = 0; i < ringN; i++) { const u = i / SEGS; c3.getPoint(u, tmp); c3.getTangent(u, tg); tg.normalize();
      if (!prevN) { nrm.copy(Math.abs(tg.y) > 0.9 ? V(1, 0, 0) : up).cross(tg).normalize(); prevN = nrm.clone(); } else { nrm.copy(prevN).addScaledVector(tg, -prevN.dot(tg)).normalize(); prevN.copy(nrm); }
      bin.crossVectors(tg, nrm); const r = rad(u);
      for (let j = 0; j <= RS; j++) { const a = (j / RS) * Math.PI * 2, cs = Math.cos(a), sn = Math.sin(a), kk = (i * (RS + 1) + j) * 3;
        const nx = nrm.x * cs + bin.x * sn, ny = nrm.y * cs + bin.y * sn, nz = nrm.z * cs + bin.z * sn;
        pos[kk] = tmp.x + nx * r; pos[kk + 1] = tmp.y + ny * r; pos[kk + 2] = tmp.z + nz * r; nor[kk] = nx; nor[kk + 1] = ny; nor[kk + 2] = nz; } }
    geo.attributes.position.needsUpdate = true; geo.attributes.normal.needsUpdate = true; geo.computeBoundingSphere();
    return true;
  };
  W.tip = () => P[N].clone(); W.pt = (i) => P[i].clone();
  W.speedAt = (t) => { const run = W.runs.find((r) => t >= r.t0 && t <= r.t1); if (!run) return 0; return run.speeds[Math.min(run.speeds.length - 1, Math.floor((t - run.t0) * run.fps))]; };
  return W;
}
