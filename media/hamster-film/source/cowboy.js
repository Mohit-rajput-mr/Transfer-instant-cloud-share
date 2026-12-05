// THE COWBOY: Rocketbox Construction_Male_08 (MIT; hi-vis vest, work clothes, facial rig), hard hat hidden, a real leather
// cowboy hat (Objaverse d4bee845, CC BY). Moved by motion capture only (CMU Graphics Lab, retargeted by kit/humans.js):
//   13_01 "sit on high stool, stand up" (asleep in the armchair → stands), 79_34 "fishing" (the overhead cast = the whip
//   throw), Rocketbox m_idle_breathe_01 between. Face by face.js (blink, snore, shock, shout with lip-sync from the VO).
import { THREE, H } from "./kit/hd.js";
import { loadAvatar, HTEXP } from "./kit/humans.js";
import { face, faceRig, EXPR, mix } from "./face.js";
import { glb, ROOM, RO } from "./set.js";
import { makeWhip, HANDLE } from "./whip.js";
const { V, clamp, smooth } = H;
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
export function grip(P, sd, k) { for (let f = 0; f < 5; f++) for (const j of ["", "1", "2"]) { const b = P.bones[`Bip01 ${sd} Finger${f}${j}`]; if (!b) continue; b.rotateZ((f === 0 ? -0.5 : -1.25) * k * (j === "" ? 0.8 : 1)); } P.root.updateMatrixWorld(true); }
export function onHead(P, o, off, rotE = new THREE.Euler()) { const h = P.bones["Bip01 Head"]; const hq = h.getWorldQuaternion(new THREE.Quaternion()).multiply(P._hq0);
  o.position.copy(h.getWorldPosition(V()).add(off.clone().multiplyScalar(P.cari?.head || 1).applyQuaternion(hq))); o.quaternion.copy(hq).multiply(new THREE.Quaternion().setFromEuler(rotE)); }

// ---------- where things are ----------
const YAW = 0.45;                                              // facing out of the armchair, toward the rug
export const T = {};
export function setTimes(at) {
  T.punch = 3.6; T.jolt = 3.72; T.standA = 3.98; T.standB = T.standA + 1.1;
  T.crack1 = at("wheel") + 0.06; T.crack2 = at("faster") + 0.04;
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
  R1 = SEAT.clone().sub(pel); R1.y = SEAT.y + 0.07 - pel.y; R1F = R1.clone().addScaledVector(V(Math.sin(YAW), 0, Math.cos(YAW)), 0.42); R1F.y = 0;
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
    const ct = t < T.standA ? 17.0 + Math.sin(t * 0.8) * 0.02 : 17.4 + (t - T.standA) * (1.1 / (T.standB - T.standA));
    const up = t < T.standA ? 0 : smooth(clamp((t - T.standA) / (T.standB - T.standA)));
    P.root.position.copy(R1).lerp(R1F, up); P.root.updateMatrixWorld(true); P.play([[C.stand, ct, 1]], { keepTravel: true });
    if (t < T.standA) {
      const jolt = clamp((t - T.jolt) / 0.12) * (1 - clamp((t - T.jolt - 0.35) / 0.4)), breathe = Math.sin(t * Math.PI * 2 / 3.2);   // snoring: a slow 3.2 s breath
      rot(P, "Bip01 Spine1", -0.28 * (1 - jolt) + breathe * 0.02); rot(P, "Bip01 Spine2", -0.12 * (1 - jolt));
      headTurn(P, 0.25 * (1 - jolt), 0.55 * (1 - jolt) + jolt * -0.1, 0.35 * (1 - jolt));
      rot(P, "Bip01 L Clavicle", 0, 0, -0.25 * jolt); rot(P, "Bip01 R Clavicle", 0, 0, 0.25 * jolt);
      const asleep = 1 - clamp((t - T.jolt) / 0.06);
      f = mix({ blink: 1, jaw: 0.28 + 0.14 * Math.max(0, breathe), brows: -0.2, smile: -0.1 }, { wide: 1, brows: 1.1, jaw: 0.55, smile: -0.4 }, 1 - asleep);
    } else { headTurn(P, 0, 0.32 * clamp((t - T.standA) / 0.5)); f = mix({ wide: 0.6, brows: 0.6, jaw: 0.15, smile: -0.4 }, { brows: -0.9, squint: 0.5, smile: -0.6, sneer: 0.4 }, clamp((t - T.standA) / 0.8)); }
  } else {
    // standing: cast 1 (crack 1) → idle → cast 2 (crack 2) → idle
    P.root.position.copy(R2); P.root.updateMatrixWorld(true);
    const c1 = ctCast(t, T.crack1), c2 = ctCast(t, T.crack2);
    const inCast2 = t > T.crack2 - (CT_CRACK - 0.75) - 0.25;
    const ct = inCast2 ? c2 : c1, tc = inCast2 ? T.crack2 : T.crack1;
    const wIn = clamp((ct - 0.6) / 0.25), wOut = 1 - clamp((ct - 3.3) / 0.5);
    const wc = inCast2 ? wIn * wOut : (t < T.crack1 ? 1 : wOut);       // after standing, the cast's start pose is the bridge
    const layers = [[C.idle, t, 1]]; if (wc > 0.001) layers.push([C.cast, Math.max(0.6, Math.min(3.8, ct)), Math.min(1e4, wc / Math.max(1e-4, 1 - wc))]);   // weight → blend k = wc
    P.play(layers);
    // the first 0.35 s after rising: blend from the risen pose (same body, no pop)
    const bk = 1 - smooth(clamp((t - T.standB) / 0.35));
    if (bk > 0) { for (const [n, b] of Object.entries(P.bones)) if (SNAP[n]) b.quaternion.slerp(SNAP[n], bk);
      const pel = P.bones["Bip01 Pelvis"]; P.root.updateMatrixWorld(true); const cur = pel.getWorldPosition(V()).lerp(SNAP.pel, bk); pel.parent.updateMatrixWorld(true); pel.position.copy(pel.parent.worldToLocal(cur)); P.root.updateMatrixWorld(true); }
    headTurn(P, -0.15, 0.3 * wc + 0.28);   // the caster looks up at his line: bring the eyes down to the hamster
    const env = (k, t0) => { const a = ENV[k], i = Math.floor((t - t0) * 60); return i >= 0 && i < a.length ? a[i] : 0; };
    const talk = Math.max(env("wheel", WHEEL_AT), env("faster", FASTER_AT));
    const shout = clamp((t - (T.crack1 - 0.25)) / 0.2) * (1 - clamp((t - (WHEEL_AT + 3.0)) / 0.6)) + clamp((t - (T.crack2 - 0.3)) / 0.2) * (1 - clamp((t - (FASTER_AT + 1.6)) / 0.6));
    f = mix({ brows: -0.6, squint: 0.3, smile: -0.4 }, { brows: -1.1, squint: 0.25, wide: 0.2, sneer: 0.8, smile: -0.5, jaw: 0.1 + 0.85 * talk }, clamp(shout));
    if (shout < 0.05) f.blink = Math.max(0, 1 - Math.abs(((t * 0.31) % 1) - 0.5) * 30);
  }
  grip(P, "R", 0.85);
  const fo = window.DBG && window.DBG.find((d) => d.startsWith("fovr:")); if (fo) { const o = JSON.parse(fo.slice(5)); f = o.f; P.lipGain = o.g; P.jawSign = o.s; }
  if (faceOn) face(P, f);
  onHead(P, P.hat, V(0, 0.125, -0.012), new THREE.Euler(-0.12, 0, 0));
  const hand = P.wpos("Bip01 R Hand"), fa = P.wpos("Bip01 R Forearm"), d = hand.clone().sub(fa).normalize();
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
  console.log("WHIP cracks", WHIP.cracks.map((c) => `${c.t.toFixed(3)}@${c.v.toFixed(0)}m/s`).join(" "), "targets", T.crack1.toFixed(3), T.crack2.toFixed(3));
  return WHIP;
}
