// The hand that holds the card: a Rocketbox avatar (MIT; authored skin weights, Bip01 skeleton) standing out of frame,
// its right hand pinching the card's long edge: thumb pad on the label, index pad under the card, the other fingers
// relaxed below it.
// Contact is solved from the skinned vertices against the card's box (no guessing): the wrist is placed so the index tip is
// under the grip point; the hand is raised (bisection) until the index just touches the underside (gap CONTACT); the thumb
// curls (bisection) until its pad just touches the top; the other fingers curl on until they clear the card.
// P._clear = closest skin-to-card distance of each finger in mm (QC: all ≥ 0; thumb and index ≈ CONTACT).
import { THREE, H } from "./kit/hd.js";
import { loadAvatar } from "./kit/humans.js";
const { V } = H;
const _q = new THREE.Quaternion(), _m = new THREE.Matrix4(), _v = new THREE.Vector3(), _inv = new THREE.Matrix4();
const CONTACT = 0.00004;
export function setWorldQ(b, wq) { const pq = b.parent.getWorldQuaternion(_q).invert(); b.quaternion.copy(pq.multiply(wq)); b.updateMatrixWorld(true); }
export function orientHand(P, sd, fingers, palm) {
  const x = fingers.clone().normalize(), y = palm.clone().addScaledVector(x, -palm.dot(x)).normalize(), z = x.clone().cross(y);
  _m.makeBasis(x, y, z); setWorldQ(P.bones[`Bip01 ${sd} Hand`], new THREE.Quaternion().setFromRotationMatrix(_m)); }
const FINGERS = [0, 1, 2, 3, 4].map((f) => ["", "1", "2"].map((j) => `Bip01 R Finger${f}${j}`));


// Loop subdivision of the hand only (the Rocketbox mesh is game-resolution: at fingertip range its knuckles are facets).
// Works on the non-indexed FBX triangles: topology by welded position; skin weights of new vertices = merged weights of
// their parents (top 4, normalised); vertices on the region's border stay put so the hand joins the arm without a seam.
function loopHand(mesh, isHand, levels = 2) {
  let g = mesh.geometry; if (g.index) g = g.toNonIndexed();
  const groups = g.groups.length ? g.groups.map((x) => ({ ...x })) : [{ start: 0, count: g.attributes.position.count, materialIndex: 0 }];
  for (let L = 0; L < levels; L++) {
    const A = g.attributes, n = A.position.count, pos = A.position.array, nrm = A.normal?.array, uv = A.uv?.array, si = A.skinIndex.array, sw = A.skinWeight.array;
    // weld by position
    const key = (i) => `${Math.round(pos[i * 3] * 1e4)},${Math.round(pos[i * 3 + 1] * 1e4)},${Math.round(pos[i * 3 + 2] * 1e4)}`;
    const wid = new Int32Array(n), W = new Map(), wp = []; for (let i = 0; i < n; i++) { const k = key(i); let w = W.get(k); if (w === undefined) { w = wp.length; W.set(k, w); wp.push([pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]]); } wid[i] = w; }
    const triHand = (t) => isHand(si, sw, t * 3) && isHand(si, sw, t * 3 + 1) && isHand(si, sw, t * 3 + 2);
    const nT = n / 3, sel = new Uint8Array(nT); for (let t = 0; t < nT; t++) sel[t] = triHand(t) ? 1 : 0;
    // edges of selected triangles: edge key → { opp: [..] }, count
    const E = new Map(), ek = (a, b) => (a < b ? a * 1e7 + b : b * 1e7 + a), nb = new Map(), border = new Set();
    for (let t = 0; t < nT; t++) { const w = [wid[t * 3], wid[t * 3 + 1], wid[t * 3 + 2]];
      for (let e = 0; e < 3; e++) { const a = w[e], b = w[(e + 1) % 3], c = w[(e + 2) % 3], k = ek(a, b); let r = E.get(k); if (!r) E.set(k, (r = { a, b, opp: [], sel: 0, all: 0 })); r.all++; if (sel[t]) { r.opp.push(c); r.sel++; } } }
    for (const r of E.values()) { if (r.sel === 0) continue; if (r.all !== 2 || r.sel !== 2) { border.add(r.a); border.add(r.b); }
      (nb.get(r.a) || nb.set(r.a, new Set()).get(r.a)).add(r.b); (nb.get(r.b) || nb.set(r.b, new Set()).get(r.b)).add(r.a); }
    // new positions of old (welded) vertices
    const np = new Map(); for (const [v, s] of nb) { if (border.has(v)) { np.set(v, wp[v]); continue; } const k = s.size, beta = k === 3 ? 3 / 16 : 3 / (8 * k), p = wp[v].map((x) => x * (1 - k * beta)); for (const q of s) for (let c = 0; c < 3; c++) p[c] += beta * wp[q][c]; np.set(v, p); }
    const ep = (a, b) => { const r = E.get(ek(a, b)); if (r.opp.length === 2 && !(border.has(a) && border.has(b) && r.all !== 2)) return [0, 1, 2].map((c) => 0.375 * (wp[a][c] + wp[b][c]) + 0.125 * (wp[r.opp[0]][c] + wp[r.opp[1]][c])); return [0, 1, 2].map((c) => 0.5 * (wp[a][c] + wp[b][c])); };
    // output
    const P = [], N = [], U = [], SI = [], SW = [];
    const push = (p, nn, u, idx, wt) => { P.push(...p); if (nrm) N.push(...nn); if (uv) U.push(...u); SI.push(...idx); SW.push(...wt); };
    const vtx = (i) => [[pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]], nrm ? [nrm[i * 3], nrm[i * 3 + 1], nrm[i * 3 + 2]] : null, uv ? [uv[i * 2], uv[i * 2 + 1]] : null, [si[i * 4], si[i * 4 + 1], si[i * 4 + 2], si[i * 4 + 3]], [sw[i * 4], sw[i * 4 + 1], sw[i * 4 + 2], sw[i * 4 + 3]]];
    const mid = (i, j) => { const a = vtx(i), b = vtx(j), m = new Map(); for (const v of [a, b]) for (let c = 0; c < 4; c++) if (v[4][c] > 0) m.set(v[3][c], (m.get(v[3][c]) || 0) + v[4][c] / 2);
      const top = [...m.entries()].sort((x, y) => y[1] - x[1]).slice(0, 4); while (top.length < 4) top.push([0, 0]); const s = top.reduce((q, x) => q + x[1], 0) || 1;
      return [ep(wid[i], wid[j]), a[1] && a[1].map((x, c) => x + b[1][c]), a[2] && a[2].map((x, c) => (x + b[2][c]) / 2), top.map((x) => x[0]), top.map((x) => x[1] / s)]; };
    const old = (i) => { const v = vtx(i); const p = np.get(wid[i]); if (p) v[0] = p; return v; };
    const ng = [];
    for (const gr of groups) { const start = P.length / 3; for (let t = gr.start / 3; t < (gr.start + gr.count) / 3; t++) { const i0 = t * 3, i1 = i0 + 1, i2 = i0 + 2;
        if (!sel[t]) { for (const i of [i0, i1, i2]) push(...old(i)); continue; }
        const a = old(i0), b = old(i1), c = old(i2), ab = mid(i0, i1), bc = mid(i1, i2), ca = mid(i2, i0);
        for (const tri of [[a, ab, ca], [ab, b, bc], [ca, bc, c], [ab, bc, ca]]) for (const v of tri) push(...v); }
      ng.push({ start: start, count: P.length / 3 - start, materialIndex: gr.materialIndex }); }
    const G2 = new THREE.BufferGeometry(); G2.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); if (uv) G2.setAttribute("uv", new THREE.Float32BufferAttribute(U, 2));
    G2.setAttribute("skinIndex", new THREE.Uint16BufferAttribute(SI, 4)); G2.setAttribute("skinWeight", new THREE.Float32BufferAttribute(SW, 4));
    for (const gr of ng) G2.addGroup(gr.start, gr.count, gr.materialIndex);
    groups.length = 0; groups.push(...ng); g = G2;
  }
  // smooth normals across the welded positions (keeps the uv seams of the texture)
  g.computeVertexNormals(); { const pa = g.attributes.position, na = g.attributes.normal, acc = new Map(); for (let i = 0; i < pa.count; i++) { const k = `${Math.round(pa.getX(i) * 1e4)},${Math.round(pa.getY(i) * 1e4)},${Math.round(pa.getZ(i) * 1e4)}`; const a = acc.get(k) || acc.set(k, [0, 0, 0, []]).get(k); a[0] += na.getX(i); a[1] += na.getY(i); a[2] += na.getZ(i); a[3].push(i); }
    for (const a of acc.values()) { const l = Math.hypot(a[0], a[1], a[2]) || 1; for (const i of a[3]) na.setXYZ(i, a[0] / l, a[1] / l, a[2] / l); } }
  mesh.geometry = g;
}

export async function loadHand() {
  const P = await loadAvatar("rocketbox-male16", { name: "holder" }); H.scene.add(P.root);
  for (const m of P.meshes) { if (!m.isSkinnedMesh) continue; const hb = new Set(m.skeleton.bones.map((b, i) => (/R (Hand|Finger)/.test(b.name.replace(/_/g, " ")) ? i : -1)).filter((i) => i >= 0));
    if (!hb.size) continue; loopHand(m, (si, sw, i) => { let h = 0; for (let c = 0; c < 4; c++) if (hb.has(si[i * 4 + c])) h += sw[i * 4 + c]; return h > 0.5; }, window.HANDSUB ?? 2); }
  const G = {};   // vertices of the right hand by their main bone (for the contact solve)
  for (const m of P.meshes) { if (!m.isSkinnedMesh) continue; const si = m.geometry.attributes.skinIndex, sw = m.geometry.attributes.skinWeight;
    for (let i = 0; i < si.count; i++) { let bi = -1, bw = 0; for (let c = 0; c < 4; c++) { const w = sw.getComponent(i, c); if (w > bw) { bw = w; bi = si.getComponent(i, c); } }
      const b = m.skeleton.bones[bi]; if (!b) continue; const n = b.name.replace(/_/g, " ").replace(/^Bip0\d/, "Bip01");
      if (/^Bip01 R (Hand|Finger)/.test(n)) (G[n] ||= []).push([m, i]); } }
  P._hv = G;
  return P;
}
const each = (P, names, fn) => { for (const n of names) for (const [m, i] of P._hv[n] || []) { m.getVertexPosition(i, _v); _v.applyMatrix4(m.matrixWorld); fn(_v); } };
/** signed distance from a card-frame point to the card box (outside +, inside −) */
function boxSD(p, C) { const dx = Math.abs(p.x - C.cx) - C.hx, dy = Math.abs(p.y - C.cy) - C.hy, dz = Math.abs(p.z - C.cz) - C.hz;
  const o = Math.hypot(Math.max(dx, 0), Math.max(dy, 0), Math.max(dz, 0)); return o > 0 ? o : Math.max(dx, dy, dz); }
function clearance(P, card, names, C) { let lo = Infinity; _inv.copy(card.matrixWorld).invert(); each(P, names, (v) => { v.applyMatrix4(_inv); lo = Math.min(lo, boxSD(v, C)); }); return lo; }

/** grip = card-frame point on the card's +z long edge where thumb and index meet; t = time (fingers breathe a little) */
export function holdCard(P, card, o = {}) {
  // the hand's roll about the finger axis is searched once (the roll whose thumb reaches the label), then reused
  if (P._roll === undefined || window.HANDP !== P._hp) { let best = null; P._hp = window.HANDP;
    for (let r = -1.4; r <= 1.41; r += 0.2) { solveHold(P, card, { ...o, roll: r }); const sc = P._tt + Math.max(0, -P._clear[1]) * 50 + Math.max(0, P._clear[1] - 0.2) * 10; if (!best || sc < best[0]) best = [sc, r]; }
    P._roll = best[1]; }
  return solveHold(P, card, { ...o, roll: P._roll });
}
function solveHold(P, card, { grip = V(0.001, 0, 0.0055), t = 0, box, roll = 0 } = {}) {
  for (const [n, b] of Object.entries(P.bones)) { b.quaternion.copy(P.restQ[n]); b.position.copy(P.restP[n]); }
  const S = window.STAND || { x: 0.27, y: -1.21, z: 0.0, yaw: -Math.PI / 2 - 0.25 };
  P.root.position.set(S.x, S.y, S.z); P.root.rotation.set(0, S.yaw, 0); P.root.updateMatrixWorld(true); card.updateMatrixWorld(true);
  const C = box || { cx: 0, cy: 0.0004, cz: 0, hx: 0.0075, hy: 0.0004, hz: 0.0055 };
  const CQ = card.getWorldQuaternion(new THREE.Quaternion()), cdir = (a) => V(...a).applyQuaternion(CQ).normalize();
  const HP = window.HANDP || { fa: [0, -0.35, -1], pa: [1, 0.3, 0], pole: [0.3, -1, -0.4], ci: 1.3, cm: 1.3, cr: 1.4, cp: 1.5, tin: 0.004, wb: [0, 0, 0] };
  const fdir = cdir(HP.fa), pdir = cdir(HP.pa).applyAxisAngle(cdir(HP.fa), roll), up = cdir([0, 1, 0]);
  const SPLIT = [0.42, 0.33, 0.25];
  const curl = [0, HP.ci, HP.cm, HP.cr, HP.cp];
  // curl = rotation about the hand's side axis (fingers × palm normal), applied base → tip, so the tips move toward the palm
  const HX = fdir.clone(), HY = pdir.clone().addScaledVector(fdir, -pdir.dot(fdir)).normalize(), HZ = HX.clone().cross(HY).multiplyScalar(HP.cs ?? 1);
  const rotW = (b, axis, ang) => { const wq = b.getWorldQuaternion(new THREE.Quaternion()); setWorldQ(b, new THREE.Quaternion().setFromAxisAngle(axis, ang).multiply(wq)); };
  const setFinger = (f, c) => { if (f === 0) return; FINGERS[f].forEach((n) => { const b = P.bones[n]; if (b) { b.quaternion.copy(P.restQ[n]); b.updateMatrixWorld(true); } });
    FINGERS[f].forEach((n, j) => { const b = P.bones[n]; if (b) rotW(b, HZ, c * SPLIT[j] * 2.2); }); };
  // thumb: CCD of its three joints so the pad (the tip vertex) reaches a point; then backed off to touch
  const tipOf = (f) => { let best = -Infinity; const o = V(), dir = f === 0 ? null : fdir; const b2 = P.bones[FINGERS[f][2]], b1 = P.bones[FINGERS[f][1]];
    const ax = b2.getWorldPosition(V()).sub(b1.getWorldPosition(V())).normalize(); each(P, [FINGERS[f][2]], (v) => { const s = v.dot(dir || ax); if (s > best) { best = s; o.copy(v); } }); return o; };
  const thumbTo = (target) => { for (const n of FINGERS[0]) { const b = P.bones[n]; b.quaternion.copy(P.restQ[n]); } P.bones[FINGERS[0][0]].updateMatrixWorld(true);
    for (let it = 0; it < 6; it++) for (let j = 2; j >= 0; j--) { const b = P.bones[FINGERS[0][j]], o = b.getWorldPosition(V()), tp = tipOf(0);
      const a = tp.sub(o).normalize(), g = target.clone().sub(o).normalize(), q = new THREE.Quaternion().setFromUnitVectors(a, g); const ang = 2 * Math.acos(Math.min(1, Math.abs(q.w)));
      if (ang > 0.6) q.slerp(new THREE.Quaternion(), 1 - 0.6 / ang); setWorldQ(b, q.multiply(b.getWorldQuaternion(new THREE.Quaternion()))); }
    P._dbg = [tipOf(0).distanceTo(target), P.bones[FINGERS[0][0]].getWorldPosition(V()).distanceTo(target), P.bones[FINGERS[0][2]].getWorldPosition(V()).distanceTo(target)].map((x) => (x * 1000).toFixed(1)).join('/'); };
  const pose = (wrist) => { P.ik("R", "arm", wrist, V(...HP.pole).normalize()); orientHand(P, "R", fdir, pdir);
    for (let f = 1; f < 5; f++) setFinger(f, curl[f] + (f > 1 ? 0.03 * Math.sin(t * 0.8 + f) : 0)); P.root.updateMatrixWorld(true); };
  // index tip = the vertex of the distal phalanx farthest along the finger
  const tip = () => { let best = -Infinity; const o = V(); each(P, [FINGERS[1][2]], (v) => { const s = v.dot(fdir); if (s > best) { best = s; o.copy(v); } }); return o; };
  // 1) the index tip under the grip point, tin inside the edge, 3 mm under the card
  const goal = card.localToWorld(grip.clone().add(V(0, -0.003, -HP.tin)));
  let wrist = goal.clone().addScaledVector(fdir, -0.09).add(V(...HP.wb));
  for (let it = 0; it < 10; it++) { pose(wrist); const e = goal.clone().sub(tip()); if (e.length() < 0.00003) break; wrist.add(e); }
  // 2) raise along card-up until the index just touches the underside
  const at = (h) => { pose(wrist.clone().addScaledVector(up, h)); return clearance(P, card, FINGERS[1], C); };
  let lo = -0.002, hi = 0.008;
  if (at(lo) > CONTACT && at(hi) < CONTACT) { for (let s = 0; s < 24; s++) { const m = (lo + hi) / 2; if (at(m) > CONTACT) lo = m; else hi = m; } }
  wrist.addScaledVector(up, lo); pose(wrist);
  // 3) thumb: its pad onto the label above the index contact, lowered (bisection) until it just touches
  { const top = (h) => card.localToWorld(grip.clone().add(V(HP.tx ?? 0, 2 * C.hy + h, -HP.tin - (HP.tz ?? 0))));
    let a = 0.008, b = -0.002; const F = (h) => { thumbTo(top(h)); P.root.updateMatrixWorld(true); return clearance(P, card, FINGERS[0], C); };
    if (F(b) > CONTACT) a = b; else for (let s = 0; s < 16; s++) { const m = (a + b) / 2; if (F(m) > CONTACT) a = m; else b = m; }
    F(a); P._th = +(a * 1000).toFixed(2); P._tt = +(tipOf(0).distanceTo(top(a)) * 1000).toFixed(1); P._tb = Object.keys(P._hv).filter((k) => /Finger0/.test(k)).map((k) => k.slice(9) + ':' + P._hv[k].length).join(' '); }
  // 4) the other fingers curl on (or open) until clear of the card
  for (const f of [2, 3, 4]) { let c = curl[f]; for (let s = 0; s < 14 && clearance(P, card, FINGERS[f], C) < CONTACT * 2; s++) { c -= 0.1; setFinger(f, c); } curl[f] = c; }
  P.root.updateMatrixWorld(true);
  P._clear = FINGERS.map((ch) => +(clearance(P, card, ch, C) * 1000).toFixed(3));
  P._rl = roll; P._curl = curl.map((x) => +x.toFixed(2)); P._wrist = wrist.toArray().map((x) => +x.toFixed(4));
  return P;
}
