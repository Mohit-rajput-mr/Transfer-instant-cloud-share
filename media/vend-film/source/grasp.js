// HAND CONTACT SOLVER (house rule, FILM_PROMPT §2 "Hands and fingers"): a hand that holds something is fitted to the object's real
// shape every frame. The skinned hand vertices are measured against the object's signed distance: the palm rests on it, each finger
// curls as one natural chain (base 45 %, middle 33 %, tip 27 %) by bisection until it just touches (CONTACT gap), never through it.
// The hand basis (which local axis runs to the fingers, which side is the palm) is calibrated per avatar and side from the bones.
// Shapes (in an object's local frame): { M, box: [hx, hy, hz], c: [x, y, z] } · { M, cyl: [r0, r1, h], c } (solid, r0 at the bottom)
// · { M, cap: [[x0,y0,z0], [x1,y1,z1], r] } (a bar: handles, straps).
import { THREE } from "./kit/hd.js";
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const CONTACT = 0.0005;
const _v = V(), _p = V(), _inv = new THREE.Matrix4(), _q = new THREE.Quaternion(), _m = new THREE.Matrix4();
const FING = (s) => [0, 1, 2, 3, 4].map((f) => ["", "1", "2"].map((j) => `Bip01 ${s} Finger${f}${j}`));
const SPLIT = [0.45, 0.33, 0.27], TSPLIT = [0.35, 0.3, 0.35];
function setWorldQ(b, wq) { const pq = b.parent.getWorldQuaternion(_q).invert(); b.quaternion.copy(pq.multiply(wq)); b.updateMatrixWorld(true); }

function handVerts(P, s) {
  P._hv ||= {}; if (P._hv[s]) return P._hv[s]; const G = {}, re = new RegExp(`^Bip01 ${s} (Hand|Finger)`);
  for (const m of P.meshes) { if (!m.isSkinnedMesh) continue; const si = m.geometry.attributes.skinIndex, sw = m.geometry.attributes.skinWeight;
    for (let i = 0; i < si.count; i++) { let bi = -1, bw = 0; for (let c = 0; c < 4; c++) { const w = sw.getComponent(i, c); if (w > bw) { bw = w; bi = si.getComponent(i, c); } }
      const b = m.skeleton.bones[bi]; if (!b) continue; const n = b.name.replace(/_/g, " ").replace(/^Bip0\d/, "Bip01"); if (re.test(n)) (G[n] ||= []).push([m, i]); } }
  for (const n in G) { const a = G[n], step = Math.max(1, Math.floor(a.length / 70)); G[n] = a.filter((_, k) => k % step === 0); }
  return (P._hv[s] = G);
}
/** per side: which hand-local axis points to the fingers (±x) and which side the fingers curl to (the palm, ±y) under rotateZ(+) */
function calib(P, s) {
  P._cal ||= {}; if (P._cal[s]) return P._cal[s]; const hb = P.bones[`Bip01 ${s} Hand`], ch = FING(s)[2].map((n) => P.bones[n]);
  const save = ch.map((b) => b.quaternion.clone()); ch.forEach((b, j) => b.quaternion.copy(P.restQ[FING(s)[2][j]])); hb.updateMatrixWorld(true);
  const tip = () => { const w = ch[2].getWorldPosition(V()); return hb.worldToLocal(w); }; const t0 = tip();
  ch.forEach((b) => b.rotateZ(0.7)); hb.updateMatrixWorld(true); const t1 = tip(); ch.forEach((b, j) => b.quaternion.copy(save[j])); hb.updateMatrixWorld(true);
  const d = t1.sub(t0); return (P._cal[s] = { fx: Math.sign(t0.x) || 1, py: Math.sign(d.y) || 1 });
}
function sd(sh, w) {
  _inv.copy(sh.M.matrixWorld).invert(); _p.copy(w).applyMatrix4(_inv); const sc = sh.M.matrixWorld.getMaxScaleOnAxis ? 1 : 1;
  if (sh.box) { const c = sh.c || [0, 0, 0]; const qx = Math.abs(_p.x - c[0]) - sh.box[0], qy = Math.abs(_p.y - c[1]) - sh.box[1], qz = Math.abs(_p.z - c[2]) - sh.box[2];
    return Math.hypot(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qy, qz), 0); }
  if (sh.cyl) { const c = sh.c || [0, 0, 0], [r0, r1, h] = sh.cyl; const y = _p.y - c[1], r = Math.hypot(_p.x - c[0], _p.z - c[2]); const rr = r0 + (r1 - r0) * Math.min(1, Math.max(0, y / h));
    const dr = r - rr, dy = Math.max(-y, y - h); return dr > 0 && dy > 0 ? Math.hypot(dr, dy) : Math.max(dr, dy); }
  if (sh.cap) { const [a, b, r] = sh.cap; const A = V(...a), B = V(...b), ab = B.clone().sub(A); const t = Math.min(1, Math.max(0, _p.clone().sub(A).dot(ab) / ab.lengthSq())); return _p.distanceTo(A.addScaledVector(ab, t)) - r; }
  return Infinity;
}
function clearance(P, s, shapes, names, floorY) {
  let lo = Infinity; for (const n of names) for (const [m, i] of P._hv[s][n] || []) { m.getVertexPosition(i, _v); _v.applyMatrix4(m.matrixWorld);
    for (const sh of shapes) lo = Math.min(lo, sd(sh, _v)); if (floorY !== undefined) lo = Math.min(lo, _v.y - floorY); }
  return lo;
}
/** the hand basis: fingers along `f`, palm facing `p` (both world) */
export function orientHand(P, s, f, p) { const c = calib(P, s); const x = f.clone().normalize().multiplyScalar(c.fx), y = p.clone().addScaledVector(f.clone().normalize(), -p.dot(f.clone().normalize())).normalize().multiplyScalar(c.py);
  const z = x.clone().cross(y); _m.makeBasis(x, y, z); setWorldQ(P.bones[`Bip01 ${s} Hand`], new THREE.Quaternion().setFromRotationMatrix(_m)); }

/** fit hand `s` of P on `shapes`: wrist near `wrist`, fingers along `f`, palm toward the object along `p`; pole = elbow hint.
 *  w (0..1) blends from the mocap hand into the grip (reach / release). Returns the worst clearance (m). */
export function grasp(P, s, shapes, wrist, f, p, pole, { w = 1, relax = 0.35, floorY, thumb = true } = {}) {
  if (w <= 0) return 0; for (const sh of shapes) sh.M.updateMatrixWorld(true); handVerts(P, s);
  const hb = P.bones[`Bip01 ${s} Hand`], F = FING(s), all = F.flat(); const animQ = {}; for (const n of all) if (P.bones[n]) animQ[n] = P.bones[n].quaternion.clone();
  const animP = hb.getWorldPosition(V()), animHQ = hb.getWorldQuaternion(new THREE.Quaternion());
  const pd = p.clone().normalize(), W = wrist.clone();
  const pose = () => { P.ik(s, "arm", W, pole); orientHand(P, s, f, pd); for (const n of all) if (P.bones[n]) P.bones[n].quaternion.copy(P.restQ[n]); hb.updateMatrixWorld(true); };
  const palm = [`Bip01 ${s} Hand`, ...[1, 2, 3, 4].map((k) => `Bip01 ${s} Finger${k}`)];
  for (let it = 0; it < 7; it++) { pose(); const c = clearance(P, s, shapes, palm, floorY); if (Math.abs(c - CONTACT) < 0.0002) break; W.addScaledVector(pd, Math.max(-0.05, Math.min(0.05, c - CONTACT))); }
  pose();
  const setCurl = (k, c, q0) => { const ch = F[k]; for (let j = 0; j < 3; j++) { const b = P.bones[ch[j]]; if (!b) continue; b.quaternion.copy(q0[j]); b.rotateZ(c * (k === 0 ? TSPLIT : SPLIT)[j]); b.updateMatrixWorld(true); } };
  let worst = Infinity;
  const solve = () => { worst = Infinity; for (let k = thumb ? 0 : 1; k < 5; k++) { const ch = F[k], q0 = ch.map((n) => P.bones[n] && P.bones[n].quaternion.clone());
      const FF = (c) => { setCurl(k, c, q0); return clearance(P, s, shapes, ch, floorY); };
      const lo = k === 0 ? -1.2 : -0.2, hi = k === 0 ? 1.6 : 2.6, N = 12; let c;
      // scan open → closed: the curl stops where the finger first meets the surface; a finger that starts inside (the thumb against a
      // side) opens until it clears; if no curl clears, the least-penetrating one is taken and reported
      const smp = [...Array(N + 1).keys()].map((i) => { const cc = lo + (hi - lo) * i / N; return [cc, FF(cc)]; });
      const relaxC = relax * (k === 0 ? 1.2 : 2.2); let i0 = smp.findIndex((e, i) => e[1] >= CONTACT && (i === N || smp[i + 1][1] < CONTACT) && e[0] <= Math.max(relaxC, e[0]));
      if (smp.every((e) => e[1] >= CONTACT)) { const m = smp.reduce((a, e) => (e[1] < a[1] ? e : a));   // nothing to touch
        if (m[1] > 0.03) c = relaxC;                                                            // far from everything: a relaxed curl
        else { let a = Math.max(lo, m[0] - (hi - lo) / N), b = Math.min(hi, m[0] + (hi - lo) / N); for (let i = 0; i < 12; i++) { const m1 = a + (b - a) / 3, m2 = b - (b - a) / 3; if (FF(m1) < FF(m2)) b = m2; else a = m1; } c = (a + b) / 2; } }   // a thin bar inside the fist: close round it
      else if (smp[0][1] < CONTACT && smp.some((e) => e[1] >= CONTACT)) { const j = smp.findIndex((e) => e[1] >= CONTACT); let c0 = smp[j - 1][0], c1 = smp[j][0];   // starts inside: the least curl that clears
        for (let i = 0; i < 10; i++) { const m = (c0 + c1) / 2; if (FF(m) >= CONTACT) c1 = m; else c0 = m; } c = c1; }
      else if (i0 < 0) { const best = smp.reduce((a, e) => (e[1] > a[1] ? e : a)); c = best[0]; worst = Math.min(worst, best[1]); }
      else if (i0 === N) c = smp[N][0];
      else { let c0 = smp[i0][0], c1 = smp[i0 + 1][0]; for (let i = 0; i < 10; i++) { const m = (c0 + c1) / 2; if (FF(m) >= CONTACT) c0 = m; else c1 = m; } c = c0; }
      setCurl(k, c, q0); } return worst; };
  for (let it = 0; it < 6; it++) { const wv = solve(); if (wv >= CONTACT - 0.0002) break; W.addScaledVector(pd, wv - CONTACT - 0.001); pose(); }   // a finger that cannot clear: the whole hand backs off
  if (w < 1) { // reach / release: from the mocap hand to the grip
    const gQ = {}; for (const n of all) if (P.bones[n]) gQ[n] = P.bones[n].quaternion.clone(); const gHQ = hb.getWorldQuaternion(new THREE.Quaternion());
    const BW = animP.clone().lerp(W, w), hq = animHQ.clone().slerp(gHQ, w);
    const bl = () => { P.ik(s, "arm", BW, pole); setWorldQ(hb, hq); for (const n of all) if (P.bones[n]) { P.bones[n].quaternion.copy(animQ[n]).slerp(gQ[n], w); P.bones[n].updateMatrixWorld(true); } };
    bl(); for (let it = 0; it < 4; it++) { const c = clearance(P, s, shapes, all, floorY); if (c >= CONTACT - 0.0002) break; BW.addScaledVector(pd, c - CONTACT - 0.001); bl(); } }   // mid-reach: never through the object
  if (window.DBG && shapes[0].box) { const inv = shapes[0].M.matrixWorld.clone().invert(); console.log("TIPS", P.root.name, s, [0, 1, 2, 3, 4].map((k) => P.bones[`Bip01 ${s} Finger${k}2`].getWorldPosition(V()).applyMatrix4(inv).toArray().map((v) => (v * 100).toFixed(1)).join(",")).join(" | "), "wrist", hb.getWorldPosition(V()).applyMatrix4(inv).toArray().map((v) => (v * 100).toFixed(1)).join(",")); }
  if (window.DBG) { const hq = hb.getWorldQuaternion(new THREE.Quaternion()); const c = calib(P, s); console.log("AX", P.root.name, s, JSON.stringify(c), "x.f", V(1, 0, 0).applyQuaternion(hq).dot(f.clone().normalize()).toFixed(2), "y.p", V(0, 1, 0).applyQuaternion(hq).dot(pd).toFixed(2), "z.p", V(0, 0, 1).applyQuaternion(hq).dot(pd).toFixed(2)); }
  if (window.DBG) console.log("HQC", P.root.name || "?", s, "worst mm", (clearance(P, s, shapes, all, floorY) * 1000).toFixed(2), "per finger", F.map((ch) => (clearance(P, s, shapes, ch, floorY) * 1000).toFixed(1)).join(" "), "palm", (clearance(P, s, shapes, [`Bip01 ${s} Hand`], floorY) * 1000).toFixed(1));
  return clearance(P, s, shapes, all, floorY);
}
