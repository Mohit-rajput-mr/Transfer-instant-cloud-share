// THE COWBOY: Rocketbox Construction_Male_08 (MIT; hi-vis vest, work clothes, facial rig), hard hat hidden, a real leather
// cowboy hat (Objaverse d4bee845, CC BY). Moved by motion capture only (CMU Graphics Lab, retargeted by kit/humans.js):
//   13_01 "sit on high stool, stand up" (asleep in the armchair → stands), 79_34 "fishing" (the overhead cast = the whip
//   throw), Rocketbox m_idle_breathe_01 between. Face by face.js (blink, snore, shock, shout with lip-sync from the VO).
import { THREE, H } from "./kit/hd.js";
import { loadAvatar, HTEXP } from "./kit/humans.js";
import { face, faceRig, EXPR, mix } from "./face.js";
import { glb, ROOM, RO } from "./set.js";
import { makeWhip, HANDLE } from "./whip.js";
const { V, clamp, smooth } = H; const lerp = (a, b, k) => a + (b - a) * k;
export { HTEXP };

export const CB = await loadAvatar("rb-cowboy", { name: "cowboy" }); H.scene.add(CB.root);
for (const m of CB.meshes) if (Array.isArray(m.material)) m.material = m.material.map((mt, i) => /helmet/i.test(m.userData.matNames[i]) ? new THREE.MeshBasicMaterial({ visible: false }) : mt);
faceRig(CB);
CB.lipGain = 2.2; CB.jawSign = -1;   // this facial rig: MJaw opens on +Z and the lips need a stronger pull
CB.cari = { head: 1.08, eye: 1.08, nose: 1.1, jaw: 1.05, cheek: 1.05, brow: 1.15, k: 1.5 };   // a touch of caricature: readable at phone size
export const HAT = await glb("assets/hat_d4bee845.glb");
{ const b = new THREE.Box3().setFromObject(HAT); const s = 0.46 / Math.max(b.max.x - b.min.x, b.max.z - b.min.z); HAT.scale.setScalar(s); const c = b.getCenter(V()).multiplyScalar(s);
  const w = new THREE.Group(); HAT.position.set(-c.x, -b.min.y * s, -c.z); w.add(HAT); H.scene.add(w); CB.hat = w; }
const C = { stand: await CB.clip("cmu/13_01"), cast: await CB.clip("cmu/79_34"), idle: await CB.clip("rocketbox/m_idle_breathe_01") };
const ENV = await (await fetch("vo/env.json")).json();

// ---------- helpers (from the absurd film's cast.js) ----------
export function rot(P, n, x = 0, y = 0, z = 0) { const b = P.bones[n]; const rq = P.root.getWorldQuaternion(new THREE.Quaternion());
  const q = rq.clone().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z, "YXZ"))).multiply(rq.clone().invert());
  const pq = b.parent.getWorldQuaternion(new THREE.Quaternion()); b.quaternion.copy(pq.invert().multiply(q.multiply(b.getWorldQuaternion(new THREE.Quaternion())))); b.updateMatrixWorld(true); }
export function headTurn(P, yaw = 0, pitch = 0, roll = 0) { const h = P.bones["Bip01 Head"], n = P.bones["Bip01 Neck"];
  for (const [b, k] of [[n, 0.4], [h, 0.6]]) { const pq = b.parent.getWorldQuaternion(new THREE.Quaternion()); const rq = P.root.getWorldQuaternion(new THREE.Quaternion());
    const want = rq.clone().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(pitch * k, yaw * k, roll * k, "YXZ"))).multiply(rq.clone().invert()).multiply(b.getWorldQuaternion(new THREE.Quaternion()));
    b.quaternion.copy(pq.invert().multiply(want)); b.updateMatrixWorld(true); } }
export function grip(P, sd, k) { for (let f = 0; f < 5; f++) for (const j of ["", "1", "2"]) { const b = P.bones[`Bip01 ${sd} Finger${f}${j}`]; if (!b) continue; const a = (f === 0 ? -0.5 * (P.thumbK ?? 1) : -1.25) * k * (j === "" ? 0.8 : 1) * (P.gripSign || 1); if (P.gripAxis === "y") b.rotateY(a); else if (P.gripAxis === "x") b.rotateX(a); else b.rotateZ(a); } P.root.updateMatrixWorld(true); }   // per-rig curl axis (P.gripAxis, P.gripSign)
export function onHead(P, o, off, rotE = new THREE.Euler()) { const h = P.bones["Bip01 Head"]; const hq = h.getWorldQuaternion(new THREE.Quaternion()).multiply(P._hq0);
  o.position.copy(h.getWorldPosition(V()).add(off.clone().multiplyScalar(P.cari?.head || 1).applyQuaternion(hq))); o.quaternion.copy(hq).multiply(new THREE.Quaternion().setFromEuler(rotE)); }

// ---------- where things are ----------
const YAW = 0.45;                                              // facing out of the armchair, toward the rug
export const T = {};
export function setTimes(at) {
  T.punch = 3.6; T.jolt = 3.72; T.standA = 3.98; T.standB = T.standA + 1.1;
  T.crack1 = at("wheel") + 0.06; T.crack2 = at("faster") + 0.04;
}
// the throw path, r = t − (crack target) − THROW_DT: [r, hand (x right, y up, z forward) in m from the feet, wrist flex rad]
const THROW = [
  [-9, 0.26, 0.98, 0.22, -0.1],
  [-0.75, 0.27, 0.97, 0.26, -0.05],
  [-0.6, 0.33, 1.04, 0.18, -0.12],
  [-0.42, 0.45, 1.2, -0.16, -0.38],
  [-0.27, 0.5, 1.36, -0.45, -0.6],
  [-0.2, 0.5, 1.4, -0.5, -0.65],
  [-0.12, 0.44, 1.47, -0.2, -0.45],
  [-0.02, 0.32, 1.38, 0.4, 0.35],
  [0.03, 0.28, 1.3, 0.58, 0.55],
  [0.45, 0.22, 1.2, 0.55, 0.3],
  [1.0, 0.24, 1.0, 0.3, 0],
  [9, 0.24, 0.98, 0.22, -0.1]];
const HOLD = new Set([1, 5, 8]);   // zero velocity at these keys: the settles, the top of the back-swing, and the hard stop
let THROW_DT = -0.017;   // shifts the whole throw so the simulated crack lands on its cue (calibrated from the WHIP peak log)
function throwAt(r) {
  let i = 0; while (i < THROW.length - 2 && r > THROW[i + 1][0]) i++;
  const k0 = THROW[i], k1 = THROW[i + 1], h = k1[0] - k0[0], u = clamp((r - k0[0]) / h);
  const tan = (j, c) => { if (HOLD.has(j) || j === 0 || j === THROW.length - 1) return 0; const a = THROW[j - 1], b = THROW[j + 1]; return (b[c] - a[c]) / (b[0] - a[0]); };   // Catmull-Rom slopes
  const H = (c) => { const h00 = 2 * u ** 3 - 3 * u ** 2 + 1, h10 = u ** 3 - 2 * u ** 2 + u, h01 = -2 * u ** 3 + 3 * u ** 2, h11 = u ** 3 - u ** 2; return h00 * k0[c] + h10 * h * tan(i, c) + h01 * k1[c] + h11 * h * tan(i + 1, c); };
  const coil = Math.exp(-(((r + 0.22) / 0.15) ** 2));                                              // body wound up at the top
  const w = smooth(clamp((r + 0.12) / 0.14)) * (1 - smooth(clamp((r - 0.5) / 0.6)));               // weight forward from the drive
  return { p: { x: H(1), y: H(2), z: H(3) }, flex: H(4), coil, w };
}
const CT_CRACK = 2.007;                                          // cast-clip time of the throw's crack (calibrated from the sim below)
const ctCast = (t, tc) => CT_CRACK - (tc - t);
let SEAT = null, R1 = null, R1F = null, R2 = null, SNAP = null;
export function placeInChair(chair) {
  // seat top under the cushion centre: ray down through the chair
  H.scene.updateMatrixWorld(true); const c = new THREE.Box3().setFromObject(chair).getCenter(V()); const fwd = V(Math.sin(YAW), 0, Math.cos(YAW));
  const o = c.clone().addScaledVector(fwd, 0.08); o.y = 3; const rc = new THREE.Raycaster(o, V(0, -1, 0)); const hit = rc.intersectObject(chair, true)[0];
  SEAT = hit ? hit.point : c.clone().setY(0.55);
  // root so that the mocap's seated pelvis sits on the cushion
  CB.root.position.set(0, 0, 0); CB.root.rotation.set(0, YAW, 0); CB.root.updateMatrixWorld(true);
  CB.play([[C.stand, 17.0, 1]], { keepTravel: true }); const pel = CB.wpos("Bip01 Pelvis");
  R1 = SEAT.clone().sub(pel); R1.y = SEAT.y + 0.1 - pel.y; R1F = R1.clone().addScaledVector(V(Math.sin(YAW), 0, Math.cos(YAW)), 0.42); R1F.y = 0; R1.addScaledVector(fwd, 0.2);   // slid forward in his sleep: knees clear the cushion's front edge
  // the standing end: pelvis position → root for the in-place clips
  CB.root.position.copy(R1F); CB.root.updateMatrixWorld(true); CB.play([[C.stand, 18.5, 1]], { keepTravel: true }); const pe = CB.wpos("Bip01 Pelvis"); R2 = V(pe.x, 0, pe.z);
  SNAP = {}; for (const [n, b] of Object.entries(CB.bones)) SNAP[n] = b.quaternion.clone(); SNAP.pel = CB.bones["Bip01 Pelvis"].getWorldPosition(V());
  console.log("COWBOY seat", SEAT.toArray().map((v) => v.toFixed(2)).join(","), "R1", R1.toArray().map((v) => v.toFixed(2)).join(","), "R2", R2.toArray().map((v) => v.toFixed(2)).join(","));
}

/** the whole performance: body, face, hat; returns the whip heel { p, d } */
export function cowboyAt(t, { faceOn = true } = {}) {
  const P = CB; P.root.visible = true; P.root.rotation.set(0, YAW, 0);
  const sleepK = t < T.standA ? 1 : 0;
  const castW = (tc, a = 0.2) => clamp((t - (tc - (CT_CRACK - 0.75))) / a + 0.5);        // cast layer weight ramps in at its start
  let f = {};
  if (t < T.standB) {   // asleep → jolt → stand
    const ct = t < T.standA ? 17.0 + Math.sin(t * 0.8) * 0.02 : lerp(17.0 + Math.sin(T.standA * 0.8) * 0.02, 17.4, smooth(clamp((t - T.standA) / 0.3))) + (t - T.standA) * (1.1 / (T.standB - T.standA));   // continuous at standA (a pose jump there snapped the whip)
    const up = t < T.standA ? 0 : smooth(clamp((t - T.standA) / (T.standB - T.standA)));
    P.root.position.copy(R1).lerp(R1F, up); P.root.updateMatrixWorld(true); P.play([[C.stand, ct, 1]], { keepTravel: true });
    if (t < T.standA) {
      const jolt = clamp((t - T.jolt) / 0.12) * (1 - clamp((t - T.jolt - 0.35) / 0.4)), breathe = Math.sin(t * Math.PI * 2 / 3.2);   // snoring: a slow 3.2 s breath
      rot(P, "Bip01 Spine1", -0.28 * (1 - jolt) + breathe * 0.02); rot(P, "Bip01 Spine2", -0.12 * (1 - jolt));
      headTurn(P, 0.25 * (1 - jolt), 0.55 * (1 - jolt) + jolt * -0.1, 0.35 * (1 - jolt));
      rot(P, "Bip01 L Clavicle", 0, 0, -0.25 * jolt); rot(P, "Bip01 R Clavicle", 0, 0, 0.25 * jolt);
      const asleep = 1 - clamp((t - T.jolt) / 0.06);
      f = mix({ blink: 1, jaw: 0.28 + 0.14 * Math.max(0, breathe), brows: -0.2, smile: -0.1 }, { wide: 1, brows: 1.1, jaw: 0.55, smile: -0.4 }, 1 - asleep);
    } else { const k = smooth(clamp((t - T.standA) / 0.3)); headTurn(P, 0, lerp(-0.1, 0.32, clamp((t - T.standA) / 0.5))); rot(P, "Bip01 L Clavicle", 0, 0, -0.25 * (1 - k)); rot(P, "Bip01 R Clavicle", 0, 0, 0.25 * (1 - k));   // the jolt's shrug eases out
      f = mix({ wide: 0.6, brows: 0.6, jaw: 0.15, smile: -0.4 }, { brows: -0.9, squint: 0.5, smile: -0.6, sneer: 0.4 }, clamp((t - T.standA) / 0.8)); }
    // feet planted on the floor in front of the chair (the clip's seated shins went through the cushion); hands over to the clip as he rises
    { const fw = V(Math.sin(YAW), 0, Math.cos(YAW)), rt = V(-fw.z, 0, fw.x), wgt = 1 - up;
      if (wgt > 0) for (const [sd, sg] of [["L", -1], ["R", 1]]) { const hip = P.wpos(`Bip01 ${sd} Thigh`), cur = P.wpos(`Bip01 ${sd} Foot`);
        const tg = hip.clone().addScaledVector(fw, 0.48 + (sd === "R" ? 0.06 : 0)).addScaledVector(rt, sg * 0.06); tg.y = 0.095;
        P.ik(sd, "leg", cur.lerp(tg, wgt), fw.clone().add(V(0, 0.5, 0)).addScaledVector(rt, sg * 0.25).normalize()); } P.root.updateMatrixWorld(true); }
  } else {
    // standing: the throw is authored from whip mechanics (supervisor pass, v2), not a canned clip:
    //   back-swing → the hand rises behind the right shoulder, wrist cocked, the thong streams out behind;
    //   pause → the whip straightens; drive → hips turn first, then shoulders, elbow, hand (kinetic chain), the
    //   left foot steps forward and the weight moves onto it; hard STOP → the hand decelerates to zero and the wrist
    //   snaps, so the momentum leaves the hand as a rolling loop that runs down the tapering thong and cracks out front.
    P.root.position.copy(R2); P.root.rotation.set(0, YAW, 0); P.root.updateMatrixWorld(true);
    P.play([[C.idle, t, 1]]);
    const bk = 1 - smooth(clamp((t - T.standB) / 0.35));   // the first 0.35 s after rising: blend from the risen pose
    if (bk > 0) { for (const [n, b] of Object.entries(P.bones)) if (SNAP[n]) b.quaternion.slerp(SNAP[n], bk);
      const pel = P.bones["Bip01 Pelvis"]; P.root.updateMatrixWorld(true); const cur = pel.getWorldPosition(V()).lerp(SNAP.pel, bk); pel.parent.updateMatrixWorld(true); pel.position.copy(pel.parent.worldToLocal(cur)); P.root.updateMatrixWorld(true); }
    const tc = t > (T.crack1 + T.crack2) / 2 ? T.crack2 : T.crack1, r = t - tc - THROW_DT;
    const th = throwAt(r), fwd = V(Math.sin(YAW), 0, Math.cos(YAW)), right = V(-fwd.z, 0, fwd.x), up = V(0, 1, 0);
    // feet planted (world) from the base pose; the lead (left) foot steps forward for the drive
    const feet = {}; for (const sd of ["L", "R"]) feet[sd] = P.wpos(`Bip01 ${sd} Foot`);
    const step = smooth(clamp((r + 0.36) / 0.22)) * (1 - smooth(clamp((r - 0.9) / 0.4))), lift = Math.sin(Math.PI * clamp((r + 0.36) / 0.22)) * 0.06;
    feet.L.addScaledVector(fwd, 0.24 * step).addScaledVector(right, -0.04 * step).y += lift;
    // weight shift: the body moves over the stepping foot, leans back a touch on the back-swing
    const shift = 0.13 * th.w - 0.04 * th.coil; P.root.position.addScaledVector(fwd, shift); P.root.position.y -= 0.03 * th.w; P.root.updateMatrixWorld(true);
    // hips lead the shoulders: pelvis turns first, the chest follows ~0.05 s later
    rot(P, "Bip01 Pelvis", 0, -0.22 * th.coil + 0.2 * throwAt(r + 0.05).w, 0);
    rot(P, "Bip01 Spine1", 0.06 * th.w, -0.18 * th.coil + 0.12 * th.w, 0); rot(P, "Bip01 Spine2", 0.08 * th.w - 0.05 * th.coil, -0.14 * th.coil + 0.14 * th.w, 0);
    for (const sd of ["L", "R"]) P.ik(sd, "leg", feet[sd], fwd.clone().add(V(0, 0.1, 0)));
    const ARMS = ["L", "R"].flatMap((sd) => ["UpperArm", "Forearm", "Hand"].map((b) => P.bones[`Bip01 ${sd} ${b}`])), pre = ARMS.map((b) => b.quaternion.clone());   // the risen pose, to blend the arm rig in from
    // the throwing arm: hand on the authored path (body frame), elbow up and out overhead, out and down in front
    const hp = P.root.position.clone().addScaledVector(right, th.p.x).addScaledVector(up, th.p.y).addScaledVector(fwd, th.p.z);
    hp.lerp(P.wpos("Bip01 R Hand"), bk);   // while the risen pose blends out, the hand eases onto the path (no whip-lash)
    const hiK = clamp((th.p.y - 1.4) / 0.4); const act = smooth(clamp((r + 0.75) / 0.2)) * (1 - smooth(clamp((r - 0.5) / 0.5)));   // 0 at rest, 1 through the throw
    const poleThrow = right.clone().multiplyScalar(0.8).add(V(0, lerp(-0.6, 0.5, hiK), 0)).addScaledVector(fwd, lerp(0, 0.3, hiK)).normalize(), poleRest = right.clone().multiplyScalar(0.35).add(V(0, -1, 0)).addScaledVector(fwd, -0.25).normalize();
    P.ik("R", "arm", hp, poleRest.lerp(poleThrow, act).normalize());   // elbow hangs down/back at rest (not splayed); up and out through the throw
    // the off arm counter-balances: out to the side and forward as the body turns
    P.ik("L", "arm", P.root.position.clone().addScaledVector(right, -0.3 - 0.1 * th.coil).addScaledVector(up, 0.96 + 0.12 * th.w + 0.08 * th.coil).addScaledVector(fwd, 0.06 + 0.14 * th.w), right.clone().multiplyScalar(-0.35).add(V(0, -1, 0)).addScaledVector(fwd, -0.2).normalize());
    // wrist: cocked back at the top, snapped forward at the stop (rotation in the throwing plane about the body's right axis)
    { const hb = P.bones["Bip01 R Hand"]; const wq = hb.getWorldQuaternion(new THREE.Quaternion()); const nq = new THREE.Quaternion().setFromAxisAngle(right, -th.flex).multiply(wq);
      const pq = hb.parent.getWorldQuaternion(new THREE.Quaternion()); hb.quaternion.copy(pq.invert().multiply(nq)); P.root.updateMatrixWorld(true); }
    if (bk > 0) { ARMS.forEach((b, i) => b.quaternion.slerp(pre[i], bk)); P.root.updateMatrixWorld(true); }   // the arm rig eases in over the blend (no pop → no whip-lash)
    P.flex = th.flex * (1 - bk); P.right = right;
    const wc = th.coil + th.w;
    headTurn(P, -0.1 + 0.12 * th.coil, 0.12 + 0.08 * clamp(wc));   // eyes on the hamster through the throw
    const env = (k, t0) => { const a = ENV[k], i = Math.floor((t - t0) * 60); return i >= 0 && i < a.length ? a[i] : 0; };
    const talk = 0.55 * Math.exp(-(((t - tc - 0.12) / 0.35) ** 2));   // no voice (owner v2): a wordless yell with the crack, mouth open, no lip-sync
    const shout = clamp((t - (T.crack1 - 0.25)) / 0.2) * (1 - clamp((t - (WHEEL_AT + 3.0)) / 0.6)) + clamp((t - (T.crack2 - 0.3)) / 0.2) * (1 - clamp((t - (FASTER_AT + 1.6)) / 0.6));
    f = mix({ brows: -0.6, squint: 0.3, smile: -0.4 }, { brows: -1.1, squint: 0.25, wide: 0.2, sneer: 0.8, smile: -0.5, jaw: 0.1 + 0.85 * talk }, clamp(shout));
    const effort = Math.exp(-(((r + 0.08) / 0.18) ** 2));   // effort: teeth set, eyes narrowed through the drive
    f.squint = (f.squint || 0) + 0.45 * effort; f.sneer = Math.max(f.sneer || 0, 0.9 * effort); f.brows = Math.min(f.brows || 0, -1.2 * effort);
    if (shout < 0.05) f.blink = Math.max(0, 1 - Math.abs(((t * 0.31) % 1) - 0.5) * 30);
  }
  grip(P, "R", 0.85);
  const fo = window.DBG && window.DBG.find((d) => d.startsWith("fovr:")); if (fo) { const o = JSON.parse(fo.slice(5)); f = o.f; P.lipGain = o.g; P.jawSign = o.s; }
  if (faceOn) face(P, f);
  onHead(P, P.hat, V(0, 0.125, -0.012), new THREE.Euler(-0.12, 0, 0));
  const hand = P.wpos("Bip01 R Hand"), fa = P.wpos("Bip01 R Forearm"), d = hand.clone().sub(fa).normalize();
  if (P.flex !== undefined && t >= T.standB) d.applyAxisAngle(P.right, -P.flex);   // the handle follows the wrist
  // the handle leaves the fist along the forearm, tilted toward the thumb side
  return { p: hand.clone().addScaledVector(d, -0.05), d };
}
let WHEEL_AT = 0, FASTER_AT = 0;
export function setLineTimes(w, f) { WHEEL_AT = w; FASTER_AT = f; }

// ---------- the whip: simulated across both performances ----------
export let WHIP = null;
export function buildWhip(floorY) {
  WHIP = makeWhip(H.scene, { floorY });
  const heel = (t) => cowboyAt(t, { faceOn: false });
  const lay = (dir) => (i, h) => { const p0 = h.p.clone().addScaledVector(h.d, HANDLE); const q = p0.clone().addScaledVector(dir, i * WHIP.seg * 0.98); q.y = Math.max(floorY + 0.01, p0.y - i * 0.12); return q; };
  const fwd = V(Math.sin(YAW + 0.5), 0, Math.cos(YAW + 0.5));
  WHIP.simulate(2.2, T.crack1 + 2.2, heel, lay(fwd));
  WHIP.simulate(T.crack2 - 2.2, T.crack2 + 2.6, heel, lay(fwd));
  for (const tc of [T.crack1, T.crack2]) { let best = 0, bt = 0; for (let t = tc - 0.6; t < tc + 0.9; t += 1 / 480) { const v = WHIP.speedAt(t); if (v > best) { best = v; bt = t; } } console.log("WHIP peak near", tc.toFixed(3), "at", bt.toFixed(3), "v", best.toFixed(0)); }
  { const fw = V(Math.sin(YAW), 0, Math.cos(YAW)), rt = V(-fw.z, 0, fw.x); const loc = (p) => { const d = p.clone().sub(R2); return [d.dot(rt), d.y, d.dot(fw)].map((v) => v.toFixed(2)).join(","); };
    const rows = []; for (let t = 3.7; t < T.crack1 + 0.7; t += 0.04) { const h = heel(t); WHIP.update(t); rows.push(t.toFixed(2) + " hand " + loc(h.p) + " tip " + loc(WHIP.tip()) + " v " + WHIP.speedAt(t).toFixed(0)); } console.log("TIPLOG\n" + rows.join("\n")); 
    const dump = []; for (let t = T.crack1 - 0.5; t < T.crack1 + 0.25; t += 0.02) { const h = heel(t); WHIP.update(t, heel); const sh = CB.wpos("Bip01 R UpperArm"), hd = CB.wpos("Bip01 Head"); dump.push({ t, hand: loc(h.p), sh: loc(sh), head: loc(hd), w: Array.from({ length: WHIP.N + 1 }, (_, i) => loc(WHIP.pt(i))) }); }
    console.log("WDUMP " + JSON.stringify(dump)); }
  console.log("WHIP cracks", WHIP.cracks.map((c) => `${c.t.toFixed(3)}@${c.v.toFixed(0)}m/s`).join(" "), "targets", T.crack1.toFixed(3), T.crack2.toFixed(3));
  return WHIP;
}
