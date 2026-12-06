// RANKING THE FUNNIEST JOKE GUNS — story. Same countdown, lines, gags and camera angles as the owner's reference, in our own
// world (original courtyard, original people, original weapon builds). Times come from the voice (vo/lines.json).
// Layout: a white band on top with the title and the 1–5 ranking (filled as each clip starts, #1 never named), the picture
// below it (the camera's optical centre is moved to the middle of the picture area with a view offset).
import { THREE, H } from "./kit/hd.js";
import { HTEXP } from "./kit/humans.js";
import { buildSet, setSky, loadProps, STEXP, LAY, shadowFocus, swingTargets, PROPS, TGT } from "./set.js";
import * as GN from "./guns.js";
import { person, base, rot, L2W, D2W, gunQ, placeGun, gw, gd, rightOnGrip, leftSupport, leftCup, lookAt, eye, face, EXPR, mix, curl, handTo, orientHand, rootQ } from "./cast.js";
import { burst, updateFX, gunSmoke, dustBurst, fireball } from "./fx.js";
const { V, clamp, lerp, smooth, ease, win, prog } = H;
const at = H.at, end = H.end, fr = H.fr;
const PI = Math.PI;
window.NOSUB = false; window.FADEIN = 0;

// ---------------------------------------------------------------- frame layout: white band + picture
const BAND = 500;
H.cam.aspect = H.W / (H.HH + BAND); H.cam.setViewOffset(H.W, H.HH + BAND, 0, 0, H.W, H.HH); H.cam.updateProjectionMatrix();
H.$("sub").style.top = "1520px";
H.hudEl("band", `<div style="position:absolute;left:0;top:0;width:1080px;height:${BAND}px;background:#fff;box-shadow:0 6px 18px rgba(0,0,0,0.25)">
  <div style="position:absolute;left:0;right:0;top:34px;text-align:center;font:900 60px/1 D;color:#111;letter-spacing:-0.01em;white-space:nowrap">Ranking The Funniest Joke Guns</div>
  ${[1, 2, 3, 4, 5].map((n, i) => `<div style="position:absolute;left:150px;top:${136 + i * 70}px;font:800 56px/1 D;color:#111">${n}. <span id="rk${n}" style="color:#111"></span></div>`).join("")}</div>`, { inset: 0, zIndex: 25 });
const RANK = { 5: ["No Sound", "#3a6fd8"], 4: ["Ayo", "#9a3ad8"], 3: ["DANG!", "#e0261e"], 2: ["Accurate", "#1f9a46"], 1: ["Stop It!", "#e07a12"] };
H.hudEl("lbox", `<div style="position:absolute;left:0;top:${BAND}px;width:1080px;height:150px;background:#000"></div><div style="position:absolute;left:0;bottom:0;width:1080px;height:230px;background:#000"></div>`, { inset: 0, zIndex: 23 });
H.hudEl("bars", `<div style="position:absolute;inset:0;background:#000">${["#c0c0c0", "#c0c000", "#00c0c0", "#00c000", "#c000c0", "#c00000", "#0000c0"].map((c, i) => `<div style="position:absolute;left:${i * 1080 / 7}px;width:${1080 / 7 + 1}px;top:0;height:1300px;background:${c}"></div>`).join("")}
  ${["#0000c0", "#111", "#c000c0", "#111", "#00c0c0", "#111", "#c0c0c0"].map((c, i) => `<div style="position:absolute;left:${i * 1080 / 7}px;width:${1080 / 7 + 1}px;top:1300px;height:150px;background:${c}"></div>`).join("")}
  <div style="position:absolute;left:0;top:1450px;width:1080px;height:470px;background:linear-gradient(90deg,#00214c 0 18%,#fff 18% 36%,#32006a 36% 54%,#131313 54% 100%)"></div>
  <div id="barsN" style="position:absolute;inset:0;opacity:0.18;background:repeating-linear-gradient(0deg,rgba(255,255,255,0.4) 0 2px,rgba(0,0,0,0.4) 2px 5px)"></div></div>`, { inset: 0, zIndex: 40 });

// ---------------------------------------------------------------- world + cast + guns
setSky(); buildSet(); await loadProps();
const RED = await person("rb-red", "red"), HELP = await person("rb-soldier2", "help"), BLUE = await person("rb-blue", "blue"),
  WORK = await person("rb-worker-f", "work"), HOOD = await person("rb-hoodie", "hood"), SOLD = await person("rb-soldier5", "sold");
const CAST = [RED, HELP, BLUE, WORK, HOOD, SOLD];
BLUE.cl.cheer = await BLUE.clip("rocketbox/m_cheer_01"); HELP.cl.walk = await HELP.clip("rocketbox/m_walk_neutral");
const RV = await GN.makeRevolver(), SIL = GN.makeSilencer(), PU1 = await GN.makePump("p1"), PU2 = await GN.makePump("p2"), HOOP = GN.makeHoop(), DRUM = GN.makeDrum(),
  SIX = await GN.makeSixteen(), JUICE = GN.makeJuice(), PAT = GN.makePatrick();
const GUNS = [RV, SIL, PU1, PU2, HOOP, DRUM, SIX, JUICE, PAT]; for (const g of GUNS) { H.scene.add(g); g.visible = false; }
const FLASH = [0, 1, 2, 3].map(() => { const f = GN.makeFlash(1); H.scene.add(f); return f; });
const BIGFLASH = GN.makeFlash(4.5); H.scene.add(BIGFLASH);
const POTP = PROPS.cartPot;
await Promise.all([...STEXP, ...HTEXP]);
function hideAll() { for (const P of CAST) P.root.visible = false; for (const g of GUNS) g.visible = false; for (const f of [...FLASH, BIGFLASH]) f.userData.set(0); }

// ---------------------------------------------------------------- shared helpers
const FWD = V(0, 0, -1);                    // the firing line runs north
const rec = (evs, t, kick = 1) => { let b = 0, p = 0; for (const e of evs) { const s = t - e.t; if (s < 0 || s > 0.6) continue; const k = Math.exp(-s * 11) * Math.sin(Math.min(PI, s * 30) + 0.3) * kick; b += k * 0.04 * (e.k ?? 1); p += k * 0.12 * (e.k ?? 1); } return { b, p }; };
const EV = [];                              // fire events: { t, gun, muz (local), k, shell, seg, fwd (bool: toward the targets) }
const HITS = [];                            // plate hits
function aimDir(P, pitch = 0, yaw = 0) { return D2W(P, Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)); }
const lyingQ = (yaw, pitch, roll = 0) => new THREE.Euler(pitch, yaw, roll, "YXZ");
function lie(P, k, { yaw = PI, back = true, lift = 0.13 } = {}) {   // blend the root toward lying on the back (k 0..1)
  const e = lyingQ(yaw, (back ? -1 : 1) * PI / 2 * k, 0); P.root.rotation.copy(e); P.root.position.y += lift * k; P.root.updateMatrixWorld(true); }
function limbsSplay(P, k, w = 0) { // arms out, legs a little apart (lying)
  rot(P, "Bip01 R UpperArm", -0.2 * k, 0, -1.25 * k + 0.15 * Math.sin(w)); rot(P, "Bip01 L UpperArm", -0.2 * k, 0, 1.25 * k - 0.15 * Math.sin(w + 1));
  rot(P, "Bip01 R Forearm", 0, 0, -0.4 * k); rot(P, "Bip01 L Forearm", 0, 0, 0.4 * k);
  rot(P, "Bip01 R Thigh", -0.25 * k, 0, -0.22 * k); rot(P, "Bip01 L Thigh", -0.45 * k, 0, 0.2 * k); rot(P, "Bip01 L Calf", 0.6 * k, 0, 0); rot(P, "Bip01 R Calf", 0.25 * k, 0, 0); }
function armsUp(P, k, w = 0) { rot(P, "Bip01 R UpperArm", -0.6 * k, 0, -2.3 * k + 0.2 * Math.sin(w)); rot(P, "Bip01 L UpperArm", -0.6 * k, 0, 2.3 * k + 0.2 * Math.sin(w + 2)); rot(P, "Bip01 R Forearm", 0, 0, -0.6 * k); rot(P, "Bip01 L Forearm", 0, 0, 0.6 * k); curl(P, "R", 0.3 * k, { spread: 1 }); curl(P, "L", 0.3 * k, { spread: 1 }); }

// ================================================================ #5 "NO SOUND": the revolver with the giant silencer
const K5 = { dry1: end("l01") - 0.12, dry2: end("l03") - 0.1, inspect0: at("l05") - 0.1, uns0: at("l06") + 0.1, uns1: at("l06") + 1.6, walk0: at("l06") + 0.4, walk1: at("l06") + 2.1, lift1: at("l06") + 2.8, drop: at("l07") - 0.32 };
K5.land = K5.drop + 0.46; K5.end = at("l08") - 0.15;
const HELPAT = V(0.12, 0, -1.95);
let silW = null;                                 // the silencer's world transform after the drop (computed below)
function silencerFall(t) {      // free: from the gun-held pose, drop on the helper → fall flat → bounce → roll sideways
  const s = t - K5.drop; const q0 = silW.q0, p0 = silW.p0;
  const ax = V(0, 0, 1).applyQuaternion(q0); const c0 = p0.clone().addScaledVector(ax, 1.75);    // centre of mass ~1.75 m along
  const fallT = 0.46; const gy = 1.0 * 0.33 * 0.86;     // rest height of the axis (cone lies on its big end's rim)
  let c = c0.clone(), tilt = 0, roll = 0;
  if (s < fallT) { const k = s / fallT; c.y = lerp(c0.y, gy, k * k); tilt = -0.12 * k; c.x += 0.15 * k; }
  else { const u = s - fallT; const hop = Math.max(0, 0.16 * Math.sin(Math.min(PI, u / 0.32 * PI))) * Math.exp(-u * 2); const dist = 1.25 * (1 - Math.exp(-u * 1.6));
    c.y = gy + hop; c.x += 0.15 + dist; tilt = -0.12 + 0.1 * (1 - Math.exp(-u * 3)); roll = dist / 0.2; }
  const q = new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), tilt).premultiply(q0.clone()); const qr = new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), roll); q.multiply(qr);
  SIL.quaternion.copy(q); SIL.position.copy(c).addScaledVector(V(0, 0, 1).applyQuaternion(q), -1.75); SIL.updateMatrixWorld(true);
}
function pose5(t) {
  const P = RED; base(P, t, { pos: V(0, 0, 0), yaw: PI, nerv: clamp((t - K5.drop - 0.1) / 0.4) * 0.8 });
  const r = rec(EV.filter((e) => e.seg === 5), t, 0.5);
  let pitch = 0.004 * Math.sin(t * 1.7) + r.p, yaw = 0.006 * Math.sin(t * 1.1), roll = 0, gx = -0.03, gy = 1.38, gz = 0.5;
  const insp = win(t, K5.inspect0, at("l06") + 0.05, 0.35, 0.3); pitch += 0.32 * insp; roll += 0.35 * insp; gz -= 0.12 * insp; gy += 0.05 * insp;   // "does the gun work?" tilts it up to look
  const drop = clamp((t - K5.drop) / 0.25);
  if (t > K5.drop) { pitch += lerp(0, 1.1, smooth(clamp((t - K5.drop - 0.2) / 0.4))); gz -= 0.15 * drop; gy += 0.1 * drop; }   // "no no no": gun up, arms up
  rot(P, "Bip01 Spine1", 0.05, 0.12, 0); rot(P, "Bip01 Spine2", 0.05 - 0.06 * insp, 0.08, 0);
  const grip = L2W(P, gx, gy + r.b * 0.3, gz - r.b); const dir = aimDir(P, pitch, yaw); const up = D2W(P, Math.sin(-roll), Math.cos(roll), 0);
  placeGun(RV, grip, gunQ(dir, up)); RV.visible = true;
  rightOnGrip(P, RV);
  // left hand: cup grip; during the unscrew it goes to the coupling nut and twists
  const un = win(t, K5.uns0 - 0.25, K5.uns1 + 0.25, 0.3, 0.3);
  if (t > K5.drop + 0.05) { armsUp(P, smooth(clamp((t - K5.drop - 0.1) / 0.35)) * 0.8, t * 9); }
  else if (un > 0.01) { const nut = gw(RV, RV.userData.muzzle).addScaledVector(dir, 0.02); const tw = Math.sin((t - K5.uns0) * 9) * 0.5 * un;
    const fw = dir.clone(), upv = gd(RV, V(0, 1, 0)), lf = gd(RV, V(1, 0, 0));
    const wrist = nut.clone().addScaledVector(upv, 0.06).addScaledVector(lf, 0.03).addScaledVector(fw, -0.02);
    handTo(P, "L", wrist, upv.clone().negate().addScaledVector(lf, -0.3).applyAxisAngle(fw, tw), fw.clone().negate().addScaledVector(upv, -0.2), D2W(P, 0.8, -0.6, -0.3)); curl(P, "L", 0.85); }
  else leftCup(P, RV);
  lookAt(P, insp > 0.3 ? gw(RV, V(0, 0.05, 0.1)) : grip.clone().addScaledVector(dir, 4).add(V(0, 0.04, 0)), 1);
  face(P, t > K5.drop ? mix(EXPR.shock, { jaw: 0.6 + 0.3 * Math.sin(t * 14) }, 0.5) : insp > 0.3 ? mix(EXPR.blank, { browIn: 1, smile: -0.3 }, insp) : t > at("l04") - 0.1 && t < at("l05") ? mix(EXPR.blank, { brows: 0.8, wide: 0.6 }, 1) : EXPR.stern);
  // the silencer: screwed on (turning while unscrewed), then the fall
  SIL.visible = true;
  if (t < K5.drop) { const ut = clamp((t - K5.uns0) / (K5.uns1 - K5.uns0)); SIL.position.copy(gw(RV, RV.userData.muzzle)).addScaledVector(dir, 0.004 + ut * 0.02);
    SIL.quaternion.copy(RV.quaternion).multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), -ut * 5.5)); SIL.updateMatrixWorld(true);
    if (t > K5.lift1 - 0.7) { // the helper takes the weight: the silencer rests on his shoulders (a little sag of the far end)
      const k = smooth(clamp((t - (K5.lift1 - 0.7)) / 0.7)); SIL.rotateX(0.01 * k); SIL.updateMatrixWorld(true); }
    silW = { q0: SIL.quaternion.clone(), p0: SIL.position.clone() }; }
  else silencerFall(t);
  // HELPER: walks in from the right, turns, crouches under the silencer and takes it on his shoulders; buckles at the drop
  const Hp = HELP;
  if (t > K5.walk0 - 0.1) {
    const wk = clamp((t - K5.walk0) / (K5.walk1 - K5.walk0)); const from = V(2.6, 0, -1.95);
    const p = from.clone().lerp(HELPAT, ease(wk)); const walking = wk > 0 && wk < 1;
    const crouch = smooth(clamp((t - K5.walk1) / 0.6)) * 0.75;
    base(Hp, t, { pos: p, yaw: -PI / 2, layers: walking ? [[Hp.cl.walk, (t - K5.walk0) * 1.05, 1]] : [[Hp.cl.idle, t, 1 - crouch + 1e-3], [Hp.cl.crouch, t, crouch + 1e-3]] });
    if (!walking && t < K5.drop + 0.1) { // hands up on the silencer above his shoulders
      const ax = V(0, 0, 1).applyQuaternion(SIL.quaternion), c = SIL.position.clone().addScaledVector(ax, HELPAT.distanceTo(V(SIL.position.x, 0, SIL.position.z)) - 0.0);
      const k = smooth(clamp((t - K5.walk1 - 0.2) / 0.5)); rot(Hp, "Bip01 Spine1", 0.25 * k, 0, 0); rot(Hp, "Bip01 Head", 0.3 * k, 0.25 * k, 0);
      const side = D2W(Hp, 1, 0, 0); const rr = 0.13;
      if (k > 0.05) { handTo(Hp, "L", c.clone().addScaledVector(side, 0.14).add(V(0, rr * 0.4, 0)), V(0, 1, 0).addScaledVector(side, -0.5), side.clone().negate(), D2W(Hp, 1, -0.5, 0.5));
        handTo(Hp, "R", c.clone().addScaledVector(side, -0.14).add(V(0, rr * 0.4, 0)), V(0, 1, 0).addScaledVector(side, 0.5), side.clone(), D2W(Hp, -1, -0.5, 0.5)); curl(Hp, "L", 0.8); curl(Hp, "R", 0.8); }
      face(Hp, mix(EXPR.worry, { squint: 0.8, jaw: 0.2 }, k));
    }
    if (t > K5.drop + 0.1) { const k = ease(clamp((t - K5.drop - 0.1) / 0.5)); lie(Hp, k, { yaw: -PI / 2 }); limbsSplay(Hp, k, t * 3); face(Hp, mix(EXPR.shock, { blink: 0.8 }, smooth(clamp((t - K5.land - 0.6) / 0.4)))); }
  }
}

// ================================================================ #4 "AYO": the hula hoop, the back towel, both barrels forward
const K4 = { a: at("l08") - 0.2, stop: at("l11") + 0.1, hunch: at("l11") + 0.25, yank: fr("l11", 0.62), both: end("l11") - 0.2, towel: at("l12") - 0.05, spin0: at("l12") + 0.4, spin1: end("l12") - 0.1, bend0: at("l13") + 0.1, bend1: at("l13") + 1.4, drum0: fr("l13", 0.45), drum1: fr("l13", 0.6), un0: fr("l13", 0.8), un1: at("l14") - 0.55, e: at("l14") - 0.12 };
const OM = 2 * PI * 1.35;                     // hoop turns per second (= hip-circle frequency)
const tA = K4.stop - 0.4 - (PI / 2 + 2 * PI * Math.floor(OM * (K4.stop - K4.a) / (2 * PI))) / OM;
function hoopAngle(t) { if (t < K4.stop - 0.8) return OM * (t - tA); const s = Math.min(t - (K4.stop - 0.8), 0.8); return OM * (K4.stop - 0.8 - tA) + OM * s - OM * s * s / 1.6; }
function pose4(t) {
  const P = BLUE; const spinning = t < K4.stop; const th = hoopAngle(t);
  const sw = spinning ? 1 : Math.max(0, 1 - (t - K4.stop) / 0.3);
  let yaw = PI; if (t > K4.spin0 && t < K4.spin1 + 0.3) yaw += 2 * PI * ease(clamp((t - K4.spin0) / (K4.spin1 - K4.spin0)));
  const hunch = win(t, K4.hunch, K4.towel - 0.1, 0.3, 0.4), low = t > K4.towel ? 0.35 : hunch * 0.5;
  const un = win(t, K4.un0 - 0.2, K4.e, 0.2, 0.4);
  base(P, t, { pos: V(0, 0, 0), yaw, layers: spinning ? [[P.cl.cheer, t * 0.9, 0.6], [P.cl.idle, t, 0.4]] : [[P.cl.idle, t, 1 - low + 1e-3], [P.cl.crouch, t, low + 1e-3]] });
  // hips circle with the hoop (pelvis moves on a small circle, chest counter-sways)
  const pel = P.bones["Bip01 Pelvis"]; const hc = 0.06 * sw;
  const off = D2W(P, Math.cos(th) * hc, 0, Math.sin(th) * hc); const pw = pel.getWorldPosition(V()).add(off); pel.parent.updateMatrixWorld(true); pel.position.copy(pel.parent.worldToLocal(pw)); P.root.updateMatrixWorld(true);
  rot(P, "Bip01 Pelvis", -Math.sin(th) * 0.12 * sw, 0, Math.cos(th) * 0.12 * sw); rot(P, "Bip01 Spine", Math.sin(th) * 0.08 * sw, 0, -Math.cos(th) * 0.08 * sw); rot(P, "Bip01 Spine1", 0.35 * hunch + (un > 0 ? 0.1 : 0), 0, 0);
  // the rig on the pelvis
  const pp = P.wpos("Bip01 Pelvis").add(D2W(P, 0, 0.05, 0)); const rq = rootQ(P);
  HOOP.position.copy(pp); HOOP.quaternion.copy(rq).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.sin(th) * 0.18 * sw, 0, -Math.cos(th) * 0.18 * sw))); HOOP.updateMatrixWorld(true); HOOP.visible = true;
  HOOP.userData.ring.visible = true; HOOP.userData.belt.visible = false; HOOP.userData.clamps.visible = false;
  // gun placement on the ring: angle a (0 = his front, + = toward his left), tangent along the ring (or forward when bent)
  const R = 0.37;
  const ringPt = (a) => HOOP.localToWorld(V(Math.sin(a) * R, 0, Math.cos(a) * R));
  const tan = (a, s) => V(Math.cos(a) * s, 0, -Math.sin(a) * s).applyQuaternion(HOOP.quaternion);
  let a1 = spinning ? th : PI / 2, a2 = a1 + PI; let d1 = tan(a1, 1), d2 = tan(a2, 1);
  const bend = smooth(clamp((t - K4.bend0) / (K4.bend1 - K4.bend0)));
  if (t > K4.bend0) { a1 = lerp(PI / 2, 0.22, bend); a2 = lerp(3 * PI / 2, -0.22 + 0 * PI, bend) + (bend > 0 ? 0 : 0); if (bend > 0) a2 = lerp(3 * PI / 2, 2 * PI - 0.22, bend);
    d1 = tan(a1, 1).lerp(D2W(P, 0, 0, 1), bend).normalize(); d2 = tan(a2, 1).lerp(D2W(P, 0, 0, 1), bend).normalize(); }
  const r4 = rec(EV.filter((e) => e.seg === 4 && e.gun === PU1), t), r4b = rec(EV.filter((e) => e.seg === 4 && e.gun === PU2), t);
  const upR = HOOP.localToWorld(V(0, 1, 0)).sub(HOOP.position).normalize();
  placeGun(PU1, ringPt(a1).addScaledVector(d1, -r4.b * 0.6).addScaledVector(upR, -0.03), gunQ(d1, upR)); PU1.rotateX(-r4.p * 0.5); PU1.updateMatrixWorld(true);
  placeGun(PU2, ringPt(a2).addScaledVector(d2, -r4b.b * 0.6).addScaledVector(upR, -0.03), gunQ(d2, upR)); PU2.rotateX(-r4b.p * 0.5); PU2.updateMatrixWorld(true);
  PU1.visible = PU2.visible = true;
  // pumps: the yank (both back together) and the cycling during the unload
  let pmp = 0.09 * win(t, K4.yank, K4.yank + 0.35, 0.08, 0.15); for (const e of EV) if (e.seg === 4 && t > e.t + 0.05 && t < e.t + 0.3) pmp = Math.max(pmp, 0.09 * Math.sin((t - e.t - 0.05) / 0.25 * PI));
  PU1.userData.U.uPump.value = pmp; PU2.userData.U.uPump.value = pmp * (t > K4.bend0 ? 1 : 1);
  // drum: from his left hand to under the two guns
  DRUM.visible = t > K4.drum0 - 0.6 && t < K4.e + 2;
  if (DRUM.visible) { const mid = gw(PU1, PU1.userData.support).add(gw(PU2, PU2.userData.support)).multiplyScalar(0.5).addScaledVector(upR, -0.02); const k = smooth(clamp((t - K4.drum0) / (K4.drum1 - K4.drum0)));
    const from = L2W(P, 0.45, 0.8, 0.25); DRUM.position.copy(from.lerp(mid, k)); DRUM.quaternion.copy(PU1.quaternion); DRUM.updateMatrixWorld(true); }
  // hands
  if (spinning) { const k = 1; rot(P, "Bip01 R UpperArm", 0, 0, -0.3 * k); rot(P, "Bip01 L UpperArm", 0, 0, 0.3 * k); }
  else if (t < K4.towel) { // hunched: hands on the two pumps
    leftSupport(P, PU1, PU1.userData.support.clone().add(V(0, 0, -pmp)), { elbow: V(1, -0.3, 0) });
    const s2 = gw(PU2, PU2.userData.support.clone().add(V(0, 0, -pmp))); const u2 = gd(PU2, V(0, 1, 0)), f2 = gd(PU2, V(0, 0, 1)), l2 = gd(PU2, V(1, 0, 0));
    handTo(P, "R", s2.clone().addScaledVector(u2, -0.035).addScaledVector(l2, 0.06), l2.clone().negate().addScaledVector(f2, 0.4), u2, D2W(P, -1, -0.3, 0)); curl(P, "R", 0.8); }
  else if (t < K4.bend0) { // the towel spin: hands on the hoop at the hips
    for (const [sd, a] of [["L", PI / 2 - 0.5], ["R", -PI / 2 + 0.5]]) { const p = ringPt(a).addScaledVector(upR, 0.02); handTo(P, sd, p.clone().addScaledVector(upR, 0.04), tan(a, sd === "L" ? -1 : 1).addScaledVector(upR, -0.3), upR.clone().negate(), D2W(P, sd === "L" ? 1 : -1, -0.2, -0.6)); curl(P, sd, 0.9); } }
  else { rightOnGrip(P, PU2, { elbowOut: 0.6 }); leftSupport(P, PU1, PU1.userData.support.clone().add(V(0, 0, -pmp)), { elbow: V(1, -0.6, 0) }); }
  lookAt(P, spinning ? L2W(P, 0, 1.5, 3).add(D2W(P, Math.sin(t * 2) * 0.6, 0, 0)) : L2W(P, 0, 0.9, 3), 0.8);
  face(P, spinning ? mix(EXPR.grin, { jaw: 0.3 }, 0.6) : t > K4.un0 ? mix(EXPR.grin, { squint: 0.8 }, 0.5) : EXPR.proud);
}

// ================================================================ #3 "DANG!": the 16-barrel shotgun
const K3 = { a: at("l14") - 0.15, lift0: at("l15"), lift1: end("l15") + 0.1, open0: at("l16") + 0.15, open1: at("l16") + 0.75, shut: at("l16") + 5.3, shoulder: at("l17") - 0.2, sw0: fr("l20", 0.18), sw1: fr("l20", 0.52), fire: end("l20") + 0.05 };
K3.down = K3.fire + 0.75; K3.e = at("l21") - 0.15;
function pose3(t) {
  const P = WORK; const fly = clamp((t - K3.fire) / 0.75);
  base(P, t, { pos: V(0, 0, 0).addScaledVector(D2W(P, 0, 0, -1).setY(0).normalize().multiplyScalar(0), 0), yaw: PI });
  const lift = win(t, K3.lift0, K3.lift1, 0.35, 0.35), sh = smooth(clamp((t - K3.shoulder) / 0.6));
  const opn = clamp((t - K3.open0) / (K3.open1 - K3.open0)) * (1 - clamp((t - K3.shut) / 0.1));
  // hip carry → shoulder; lift = muzzles up; the open shows the breech face to him
  let gx = lerp(-0.14, -0.12, sh), gy = lerp(1.05, 1.42, sh), gz = lerp(0.34, 0.22, sh), pitch = lerp(0.06, 0.0, sh) + 0.85 * lift - 0.25 * smooth(opn) * (1 - sh);
  if (t < K3.lift0) { gz += 0.08 * Math.sin((t - K3.a) * 3.2) * (1 - sh); }          // pushes it at the lens
  const strain = sh * win(t, at("l18"), K3.fire, 0.4, 0.1);
  pitch += 0.015 * Math.sin(t * 23) * strain;
  rot(P, "Bip01 Spine", -0.06 * sh, 0.0, 0); rot(P, "Bip01 Spine1", 0.08, 0.25 * sh, 0); rot(P, "Bip01 Spine2", 0.06, 0.15 * sh, 0);
  const grip = L2W(P, gx, gy, gz), dir = aimDir(P, pitch, -0.04 * sh);
  placeGun(SIX, grip, gunQ(dir)); SIX.visible = true; SIX.userData.open(0.62 * smooth(opn)); SIX.updateMatrixWorld(true);
  if (t > K3.fire) { // recoil: gun and man thrown back
    const k = ease(fly); const back = D2W(P, 0, 0, -1);
    P.root.position.addScaledVector(back, 1.7 * k); P.root.updateMatrixWorld(true); lie(P, k, { yaw: PI }); limbsSplay(P, k, t * 2);
    const gp = L2W(P, 0, 0.35, 0.1).add(V(0, 0.25 * Math.sin(Math.min(1, fly) * PI) * 1.0, 0)); placeGun(SIX, gp, gunQ(D2W(P, 0.5, 0.85, 0.2).normalize(), V(0, 0, 1))); SIX.userData.open(0.3 * k); SIX.updateMatrixWorld(true);
    face(P, mix(EXPR.shock, { blink: 1 }, k)); return; }
  { // reaching for the far triggers: the chest leans in and turns so the left shoulder comes forward
    const swq = clamp((t - K3.sw0) / (K3.sw1 - K3.sw0)), on = win(t, at("l18") - 0.2, K3.fire, 0.3, 0.05) * (t > at("l18") ? 1 : 0);
    const tp = gw(SIX, SIX.userData.triggers[Math.min(15, Math.floor(swq * 15))]), sh0 = P.wpos("Bip01 L UpperArm"), need = clamp(tp.distanceTo(sh0) - 0.36, 0, 0.4) * on;
    rot(P, "Bip01 Spine1", need * 0.9, -need * 1.4, 0); rot(P, "Bip01 Spine2", need * 0.5, -need * 0.8, 0); rot(P, "Bip01 L Clavicle", 0, -need * 1.0, 0); }
  rightOnGrip(P, SIX, { trig: 0, elbowOut: 0.7 });
  const swp = clamp((t - K3.sw0) / (K3.sw1 - K3.sw0)), onT = win(t, at("l18") - 0.2, K3.fire, 0.3, 0.05);
  if (onT > 0.05 && t > at("l18")) { // the left index on the trigger row: first (front) → last
    const TR = SIX.userData.triggers; const fi = Math.min(15, swp * 15), i0 = Math.floor(fi), i1 = Math.min(15, i0 + 1), tp = TR[i0].clone().lerp(TR[i1], fi - i0);
    const tip = gw(SIX, tp).addScaledVector(gd(SIX, V(0, 1, 0)), -0.004); const fw = gd(SIX, V(0, 0, 1)), up = gd(SIX, V(0, 1, 0)), lf = gd(SIX, V(1, 0, 0));
    handTo(P, "L", tip.clone().addScaledVector(up, -0.075).addScaledVector(fw, 0.03).addScaledVector(lf, 0.03), up.clone().multiplyScalar(0.9).addScaledVector(fw, -0.3), lf.clone().negate(), D2W(P, 0.9, -0.8, 0.1));
    curl(P, "L", 0.9, { idx: 0.15 }); }
  else if (opn > 0.05 && t < K3.shut + 0.3) { const blk = SIX.userData.blk; const p = blk.localToWorld(V(0, 0.11 - 0.085, 0.4)); const up = gd(SIX, V(0, 1, 0)), fw = gd(SIX, V(0, 0, 1)), lf = gd(SIX, V(1, 0, 0));
    handTo(P, "L", p.clone().addScaledVector(up, 0.12).addScaledVector(lf, 0.03), up.clone().negate().addScaledVector(fw, 0.3), up.clone().negate(), D2W(P, 1, -0.4, 0)); curl(P, "L", 0.6); }
  else leftSupport(P, SIX, SIX.userData.support, { elbow: V(0.9, -0.8, 0) });
  lookAt(P, opn > 0.2 ? gw(SIX, V(0, 0.12, 0.1)) : grip.clone().addScaledVector(dir, 5).add(V(0, 0.05 * sh, 0)), 1);
  face(P, strain > 0.1 ? mix(EXPR.stern, { squint: 1, sneer: 0.8, jaw: 0.15, browIn: 0.6 }, strain) : t > K3.lift0 && t < at("l17") ? mix(EXPR.blank, { brows: 0.4, smile: -0.2 }, 1) : EXPR.proud);
}

// ================================================================ #2 "ACCURATE": the juice box
const H0 = V(5.2, 0, -1.6);
const K2 = { a: at("l21") - 0.1, push: at("l22") + 0.5, show: at("l23") - 0.05, place0: at("l24") + 0.1, place1: at("l24") + 1.3, crouch: end("l24") + 0.05, jump: end("l24") + 0.55, land: end("l24") + 0.85 };
// launch: from the box over the tower onto the cart (real g, apex 17 m)
const LAND = LAY.cart.clone().add(V(0, 0.75, 0)); const APEX = 17;
const vUp = Math.sqrt(2 * 9.81 * APEX), tUp = vUp / 9.81, tDn = Math.sqrt(2 * (APEX - LAND.y) / 9.81); K2.crash = K2.land + 0.05 + tUp + tDn; K2.e = at("l26") - 0.12;
const HOODYAW = Math.atan2(LAND.x - H0.x, LAND.z - H0.z) + PI;   // he faces away from the tower (toward the camera)
function hoodFlight(t) { const s = t - K2.land - 0.05; const T = tUp + tDn; const k = clamp(s / T); const p = H0.clone().lerp(LAND, k); p.y = vUp * s - 0.5 * 9.81 * s * s; if (s >= T) p.y = LAND.y; return p; }
function pose2(t) {
  const P = HOOD; const crouch = win(t, K2.place0, K2.place1, 0.35, 0.35) * 0.9 + win(t, K2.crouch, K2.jump, 0.2, 0.05) * 0.8;
  base(P, t, { pos: H0, yaw: HOODYAW, crouch });
  const box0 = L2W(P, 0.0, 0, 0.32); JUICE.visible = true;
  const flying = t > K2.land + 0.05;
  if (!flying) {
    if (t < K2.place0 + 0.6) { // in his right hand, out in front
      const k = t < K2.show ? 1 : 0, pushK = smooth(clamp((t - K2.push) / 0.5)) * (1 - smooth(clamp((t - K2.show) / 0.4)));
      const bob = 0.012 * Math.sin(t * 2.6);
      const pl = clamp((t - K2.place0) / 0.6);
      const hp = L2W(P, -0.12 + 0.08 * pushK, 1.32 + bob - 0.1 * pushK, 0.48 + 0.14 * pushK).lerp(box0.clone().add(V(0, 0.06, 0)), smooth(pl));
      JUICE.position.copy(hp).add(V(0, -0.05, 0)); JUICE.quaternion.copy(rootQ(P)).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0, PI + 0.25 - 0.25 * pl, 0))); JUICE.updateMatrixWorld(true);
      const lf = D2W(P, 1, 0, 0), fw = D2W(P, 0, 0, 1);
      handTo(P, "R", JUICE.localToWorld(V(-0.045, 0.045, 0.0)).addScaledVector(fw, -0.02), V(0, 1, 0).addScaledVector(fw, 0.4), lf, D2W(P, -0.7, -1, -0.2)); curl(P, "R", 0.75);
    } else { JUICE.position.copy(box0); JUICE.quaternion.copy(rootQ(P)).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0, PI, 0))); JUICE.updateMatrixWorld(true); }
    // the jump: up and down onto the box with both feet
    if (t > K2.jump) { const s = t - K2.jump, T = 0.3; const y = Math.max(0, 1.47 * s - 4.905 * s * s); P.root.position.add(D2W(P, 0, 0, 1).multiplyScalar(0.32 * clamp(s / T))); P.root.position.y = y; P.root.updateMatrixWorld(true); armsUp(P, 0.6); }
    lookAt(P, t < K2.place0 ? JUICE.position : t < K2.crouch ? box0 : box0, t < K2.show ? 1 : 0.8);
    face(P, t < K2.place0 ? EXPR.proud : mix(EXPR.stern, { squint: 0.5 }, 1));
  } else {
    JUICE.position.copy(box0); JUICE.quaternion.copy(rootQ(P)).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0, PI, 0))); JUICE.updateMatrixWorld(true);
    const s = t - K2.land - 0.05; const p = hoodFlight(t); const crashed = t > K2.crash;
    P.root.position.copy(p); const tum = crashed ? 0 : s * 5.5;
    P.root.rotation.set(-tum, HOODYAW + s * 1.3, Math.sin(s * 3) * 0.6, "YXZ"); if (crashed) { P.root.rotation.set(-PI / 2 - 0.4, HOODYAW + (tUp + tDn) * 1.3, 0.2, "YXZ"); P.root.position.y = LAND.y + 0.05; }
    P.root.updateMatrixWorld(true);
    if (!crashed) { armsUp(P, 0.9, t * 16); rot(P, "Bip01 L Thigh", -0.7 * Math.sin(t * 13), 0, 0.2); rot(P, "Bip01 R Thigh", 0.7 * Math.sin(t * 13), 0, -0.2); face(P, mix(EXPR.shock, { jaw: 1 }, 1)); }
    else { limbsSplay(P, 1, t); rot(P, "Bip01 L Thigh", -1.2, 0, 0.3); rot(P, "Bip01 R Thigh", -1.0, 0, -0.3); face(P, mix(EXPR.blank, { blink: 0.7, jaw: 0.4 }, 1)); }
  }
  // the cart breaks, the pot flies
  const ck = clamp((t - K2.crash) / 0.25); PROPS.cart.rotation.z = 0.12 * Math.sin(Math.min(1, ck) * PI * 0.5) * ck; PROPS.cart.position.y = -0.08 * ck;
  const pp = LAY.cart.clone().add(V(-0.9, 0.98, 0.2)); if (t > K2.crash) { const s = t - K2.crash; const vp = V(-1.8, 5.5, 2.2); const y = pp.y + vp.y * s - 4.905 * s * s; if (y > 0.0) pp.set(pp.x + vp.x * s, y, pp.z + vp.z * s); else { const tl = (vp.y + Math.sqrt(vp.y * vp.y + 2 * 9.81 * pp.y)) / 9.81; pp.set(pp.x + vp.x * tl, 0, pp.z + vp.z * tl); } POTP.rotation.set(s * 7 * (y > 0 ? 1 : 0), 0, Math.min(s, 1.1) * 5); }
  POTP.position.copy(pp); POTP.visible = true;
}
function potRest() { POTP.position.copy(LAY.cart).add(V(-0.9, 0.98, 0.2)); POTP.rotation.set(0, 0, 0); }

// ================================================================ #1 "PATRICK"
const K1 = { a: at("l26") - 0.1, turn0: at("l27") + 0.05, turn1: at("l27") + 0.9, back0: end("l27") - 0.1, aim0: at("l28"), fing0: at("l29"), push0: at("l31") + 0.6, fire0: end("l31") + 0.5, stop: at("l33") + 0.25 };
const PSHOTS = []; { let t = K1.fire0; PSHOTS.push(t); t += 0.9; PSHOTS.push(t); t = at("l32") - 0.3; while (t < K1.stop) { PSHOTS.push(t); t += 0.085 + 0.01 * Math.sin(t * 7); } }
function pose1(t) {
  const P = SOLD; base(P, t, { pos: V(0, 0, 0), yaw: PI });
  const turn = smooth(clamp((t - K1.turn0) / (K1.turn1 - K1.turn0))) * (1 - smooth(clamp((t - K1.back0) / 0.6)));
  const aim = smooth(clamp((t - K1.aim0) / 0.6));
  const r = rec(EV.filter((e) => e.seg === 1), t, 1.4);
  const fireN = PSHOTS.filter((s) => s < t).length; const spin = fireN * (2 * PI / 5) * 0.5 + (t > at("l32") - 0.3 ? 0 : 0);
  // held at the chest in both hands (left on the lower magazine), then the arm goes out toward the targets
  const gp = L2W(P, lerp(0.0, -0.02, aim), lerp(1.22, 1.4, aim) + r.b * 0.2, lerp(0.32, 0.52, aim) - r.b);
  const dir = aimDir(P, r.p * 0.6 + 0.02 * Math.sin(t * 9) * (t > at("l32") ? 1 : 0), 0.0).applyAxisAngle(V(0, 1, 0), PI * turn);
  PAT.position.copy(gp); PAT.quaternion.copy(gunQ(dir)); PAT.rotateZ(-spin * smooth(clamp((t - at("l32") + 0.3) / 0.2)) + (t > at("l32") ? 0 : 0)); PAT.updateMatrixWorld(true); PAT.visible = true;
  // LED: green until the finger is in, then red
  const fingIn = smooth(clamp((t - K1.push0) / 0.5)); PAT.userData.led.material.color.setRGB(lerp(0.4, 4, fingIn), lerp(4, 0.3, fingIn), lerp(1.2, 0.2, fingIn));
  // right hand behind the hub: index into the hole (straight), others curled
  const up = gd(PAT, V(0, 1, 0)), fw = gd(PAT, V(0, 0, 1)), lf = gd(PAT, V(1, 0, 0));
  const hole = gw(PAT, PAT.userData.hole); const near = win(t, K1.fing0 - 0.2, K1.stop + 1, 0.4, 0.3);
  const tipTarget = hole.clone().addScaledVector(fw, lerp(-0.06, 0.012, fingIn) * near - 0.09 * (1 - near));
  handTo(P, "R", tipTarget.clone().addScaledVector(fw, -0.085).addScaledVector(up, -0.03).addScaledVector(lf, -0.02), fw.clone().addScaledVector(up, 0.25), lf.clone().addScaledVector(up, 0.3), D2W(P, -0.7, -1, -0.3));
  curl(P, "R", 0.95, { idx: 0.05 * near + 0.6 * (1 - near) });
  // left hand grips the magazine nearest to 7 o'clock
  const M = PAT.userData.MAG; let best = null, bd = 1e9; for (const m of M) { const p = m.localToWorld(V(0, 0.15, 0)); const d = p.distanceTo(L2W(P, 0.25, 1.0, 0.35)); if (d < bd) { bd = d; best = m; } }
  const mp = best.localToWorld(V(0.005, 0.15, 0)), md = best.localToWorld(V(0, 1, 0)).sub(best.localToWorld(V(0, 0, 0))).normalize();
  handTo(P, "L", mp.clone().addScaledVector(md, -0.02).addScaledVector(fw, -0.07), fw.clone(), md.clone().cross(fw).normalize().negate(), D2W(P, 0.8, -1, -0.2)); curl(P, "L", 0.9);
  lookAt(P, t > K1.aim0 && t < K1.fing0 + 0.2 ? LAY.targets.clone().add(V(0, 1.4, 0)) : gw(PAT, V(0, 0, -0.05)), 1);
  const awk = win(t, at("l30") - 0.1, end("l30") + 0.2, 0.25, 0.3);
  face(P, awk > 0 ? mix(EXPR.blank, { lookX: 0.9 * Math.sin(Math.min(1, (t - at("l30")) / 0.6) * PI * 0.5), brows: 0.6, smile: -0.2 }, awk) : t > K1.fire0 ? mix(EXPR.grin, { squint: 0.9 }, 0.7) : EXPR.stern);
}

// ---------------------------------------------------------------- which segment poses at t
const SEG = [[0, 5, pose5], [K4.a, 4, pose4], [K3.a, 3, pose3], [K2.a, 2, pose2], [K1.a, 1, pose1]];
function poseAt(t) { hideAll(); potRest(); let s = SEG[0]; for (const x of SEG) if (t >= x[0]) s = x; s[2](t); return s[1]; }

// ---------------------------------------------------------------- fire events (bursts registered at their times)
function addEv(t, gun, seg, o = {}) { EV.push({ t, gun, seg, muz: gun.userData.muzzle, k: 1, ...o }); }
addEv(K5.dry1, RV, 5, { k: 0.4, silent: true }); addEv(K5.dry2, RV, 5, { k: 0.4, silent: true });
{ let t = at("l09") - 0.25, i = 0; while (t < K4.stop - 0.5) { addEv(t, i % 2 ? PU2 : PU1, 4, { shell: "shell" }); t += 0.32; i++; } }
addEv(K4.both, PU1, 4, { shell: "shell", k: 1.3 }); addEv(K4.both + 0.01, PU2, 4, { shell: "shell", k: 1.3 });
for (let k = 0; k < 4; k++) { addEv(K4.spin0 + 0.25 + k * 0.42, k % 2 ? PU2 : PU1, 4, { shell: "shell" }); }
{ let t = K4.un0, i = 0; while (t < K4.un1) { addEv(t, i % 2 ? PU2 : PU1, 4, { shell: "shell", fwd: true }); t += 0.15; i++; } }
for (const s of PSHOTS) addEv(s, PAT, 1, { shell: "brass", fwd: true, k: 0.6 });
EV.sort((a, b) => a.t - b.t);
for (const [i, e] of EV.entries()) {
  poseAt(e.t); const mz = gw(e.gun, e.muz), d = gd(e.gun, V(0, 0, 1)); e.mzW = mz; e.dW = d;
  if (e.silent) continue;
  gunSmoke(e.t, mz, d, { n: e.gun === PAT ? 3 : 8, k: e.gun === PAT ? 0.6 : 1 });
  if (e.shell) { const ej = gd(e.gun, V(-1, 0.6, -0.2)).normalize(); const pt = gw(e.gun, V(-0.02, 0.04, e.gun === PAT ? -0.02 : 0.1));
    burst(e.shell, e.t + 0.04, 1, () => ({ p: pt, v: ej.clone().multiplyScalar(3 + (i % 3) * 0.4).add(V(0, 1.2, 0)), drag: 0.3, life: 30, spin: 14 })); }
  if (d.z < -0.6 && Math.abs(d.y) < 0.3) HITS.push({ i: i % 4, t: e.t + 0.03 });
}
// the 16-barrel's blast and the man's landing, the silencer's crash, the juice pop, the cart crash
poseAt(K3.fire); const sixMz = gw(SIX, SIX.userData.muzzle), sixD = gd(SIX, V(0, 0, 1));
fireball(K3.fire, sixMz, sixD, { R: 1.4, n: 90 }); dustBurst(K3.down, L2W(WORK, 0, 0, 0), { n: 30, R: 1.4 });
poseAt(K5.land); dustBurst(K5.land, SIL.position.clone().addScaledVector(V(0, 0, 1).applyQuaternion(SIL.quaternion), 1.6).setY(0.05), { n: 36, R: 1.8, k: 1.1 });
burst("fire", K5.land + 0.1, 30, (i) => ({ p: V(1.2 + (i % 5) * 0.06, 0.15, -3.6), v: V(0, 0.8, 0), r: 0.07, grow: 0.6, drag: 3, buoy: 1, life: 0.6, a: 0.7 }), 0.12);   // a little fire behind
dustBurst(K2.land, H0.clone().add(D2W(HOOD, 0, 0, 0)), { n: 45, R: 1.6, k: 1.6, up: 2 });
burst("drop", K2.land, 40, (i) => ({ p: L2W(HOOD, 0, 0.06, 0.32), v: V(Math.cos(i * 2.4) * 2.5, 3 + (i % 5), Math.sin(i * 2.4) * 2.5), drag: 0.5, life: 4 }));
dustBurst(K2.crash, LAND.clone().setY(0.4), { n: 45, R: 1.8, k: 1.2, col: 0xb8a68c });
burst("wood", K2.crash, 14, (i) => ({ p: LAND.clone().add(V((i % 4 - 1.5) * 0.4, 0.2, 0)), v: V(Math.cos(i * 1.7) * 4, 3 + (i % 3) * 2, Math.sin(i * 1.7) * 4), drag: 0.3, life: 30, spin: 6 }));
// bottles: shattered by the last burst
const BOT = PROPS.bottles; const tBot = PSHOTS[Math.min(PSHOTS.length - 1, 30)];
burst("glass", tBot, 40, (i) => ({ p: LAY.bottles.clone().add(V(-0.1, 1.15, 0)), v: V(Math.cos(i * 2.1) * 2.5, 1.5 + (i % 4), Math.sin(i * 2.1) * 2.5 - 1), drag: 0.4, life: 30, spin: 15 }));

// ================================================================ CAMERA — the shots (reference angles)
const SHOTS = [];
const shot = (t0, f) => SHOTS.push([t0, f]);
const pov = (P, G, { fov = 62, up = 0.0, side = 0.0, ahead = 0.06, look = 4 } = {}) => { const e = eye(P); const d = D2W(P, 0, 0, 1); const p = e.clone().addScaledVector(d, ahead).add(V(0, up, 0)).addScaledVector(D2W(P, 1, 0, 0), side); const tg = G ? gw(G, G.userData.muzzle).addScaledVector(gd(G, V(0, 0, 1)), look).add(V(0, 0.12, 0)).addScaledVector(D2W(P, 1, 0, 0), 0.25) : p.clone().addScaledVector(d, 5); H.look(p, tg, fov); };
const rel = (P, x, y, z) => L2W(P, x, y, z);
// --- #5
shot(0, (t) => pov(RED, RV, { fov: 64, look: 3 }));
shot(1.35, (t) => H.move(t, 1.35, 2.1, [rel(RED, -1.6, 1.5, 2.6), rel(RED, 0, 1.3, 0.2), 40], [rel(RED, -1.4, 1.45, 2.3), rel(RED, 0, 1.3, 0.2), 38]));
shot(2.1, (t) => H.move(t, 2.1, at("l02"), [rel(RED, 0.95, 0.55, -1.0), rel(RED, -0.6, 1.9, 5.5), 74], [rel(RED, 0.92, 0.52, -1.05), rel(RED, -0.6, 1.85, 5.5), 72], 0.4));
shot(at("l02") - 0.05, (t) => H.look(rel(RED, -1.9, 1.35, 6.2), rel(RED, 0.1, 1.2, 0.6), 34));
shot(end("l02") + 0.2, (t) => pov(RED, RV, { fov: 60, look: 3 }));
shot(at("l04") - 0.12, (t) => { const s = SIL; const tip = s.localToWorld(V(0, 0, 3.2)); const d = V(0, 0, 1).applyQuaternion(s.quaternion); H.look(tip.clone().add(V(0.55, 0.32, 0)).addScaledVector(d, -0.6), tip.clone().addScaledVector(d, 6), 52); });
shot(at("l04") + 0.75, (t) => { const tip = SIL.localToWorld(V(0, 0, 3.2)); H.look(tip.clone().add(V(-0.5, 0.15, -1.1)), tip.clone().add(V(0.1, 0, 0.6)), 38); });
shot(at("l04") + 1.3, (t) => H.look(rel(RED, 0.9, 1.5, 3.4), rel(RED, 0, 1.45, 0), 32));
shot(at("l05") - 0.05, (t) => pov(RED, RV, { fov: 56, look: 0.3, up: -0.02 }));
shot(at("l06") - 0.05, (t) => { const j = gw(RV, RV.userData.muzzle); H.look(j.clone().add(D2W(RED, 0.35, 0.12, -0.25)), j, 36); });
shot(K5.uns1 - 0.15, (t) => H.move(t, K5.uns1 - 0.15, K5.drop, [V(4.6, 1.15, -2.2), V(0.4, 1.15, -2.0), 40], [V(4.4, 1.1, -2.3), V(0.4, 1.1, -2.0), 40]));
shot(K5.drop, (t) => H.move(t, K5.drop, K5.end, [V(5.4, 1.0, -0.8), V(0.8, 0.8, -2.6), 44], [V(5.6, 1.1, -0.6), V(1.0, 0.7, -2.8), 46], 0.6));
// --- #4
shot(K4.a, (t) => H.move(t, K4.a, K4.a + 0.9, [rel(BLUE, 0.6, 1.4, 6.0), rel(BLUE, 0, 1.1, 0), 34], [rel(BLUE, 0.35, 1.25, 3.4), rel(BLUE, 0, 1.0, 0), 34]));
shot(K4.a + 0.9, (t) => H.move(t, K4.a + 0.9, at("l09") - 0.3, [rel(BLUE, -0.8, 0.55, 2.4), rel(BLUE, 0, 1.1, 0), 40], [rel(BLUE, -0.6, 0.6, 2.2), rel(BLUE, 0, 1.15, 0), 40]));
shot(at("l09") - 0.3, (t) => H.look(rel(BLUE, 1.6, 1.4, 6.5), rel(BLUE, 0, 1.0, 0), 36));
shot(at("l09") + 1.0, (t) => H.move(t, at("l09") + 1.0, at("l10"), [rel(BLUE, 1.3, 1.1, 2.4), rel(BLUE, 0, 1.0, 0), 38], [rel(BLUE, 1.1, 1.1, 2.6), rel(BLUE, 0, 1.0, 0), 38]));
shot(at("l10"), (t) => H.move(t, at("l10"), end("l10"), [rel(BLUE, -2.2, 1.2, -2.0), rel(BLUE, 0, 1.0, 0), 38], [rel(BLUE, -2.4, 1.25, -1.4), rel(BLUE, 0, 1.0, 0), 38]));
shot(end("l10"), (t) => H.look(rel(BLUE, 1.5, 1.2, 2.2), rel(BLUE, 0, 1.0, 0), 38));
shot(at("l11"), (t) => H.look(rel(BLUE, -1.2, 1.5, 5.2), rel(BLUE, 0, 0.9, 0), 36));
shot(at("l11") + 0.9, (t) => H.move(t, at("l11") + 0.9, end("l11"), [rel(BLUE, 1.25, 0.95, 1.3), rel(BLUE, 0, 0.85, 0), 40], [rel(BLUE, 1.1, 0.9, 1.15), rel(BLUE, 0, 0.85, 0), 40]));
shot(end("l11"), (t) => H.look(rel(BLUE, 0.2, 1.0, 2.6), rel(BLUE, 0, 0.9, 0), 40));
shot(at("l12") - 0.05, (t) => H.look(V(2.6, 1.3, 3.2), V(0, 0.9, 0), 36));
shot(end("l12") - 0.05, (t) => { const k = clamp((t - end("l12") + 0.05) / 0.25); H.look(V(lerp(2.6, -3, ease(k)), 1.2, lerp(3.2, 4.5, k)), V(lerp(0, -4, ease(k)), 1.0, 0), 34); if (k >= 1) H.look(V(0.6, 1.3, 5.4), V(0, 0.9, 0), 34); });
shot(at("l13"), (t) => H.move(t, at("l13"), at("l13") + 1.5, [rel(BLUE, 0.55, 0.85, 1.3), rel(BLUE, 0, 0.9, 0.3), 40], [rel(BLUE, 0.45, 0.85, 1.15), rel(BLUE, 0, 0.9, 0.3), 40]));
shot(at("l13") + 1.5, (t) => H.look(rel(BLUE, -0.45, 0.75, 1.05), rel(BLUE, 0, 0.85, 0.45), 40));
shot(K4.un0 - 0.15, (t) => H.move(t, K4.un0 - 0.15, K4.e, [rel(BLUE, 0.15, 0.85, 1.6), rel(BLUE, 0, 0.95, 0), 42], [rel(BLUE, 0.3, 1.1, 3.0), rel(BLUE, 0, 1.0, 0), 40]));
// --- #3
shot(K3.a, (t) => { const m = gw(SIX, SIX.userData.muzzle); H.look(m.clone().addScaledVector(gd(SIX, V(0, 0, 1)), 0.75).add(V(0.12, -0.25, 0)), rel(WORK, 0, 1.1, 0), 58); });
shot(K3.a + 0.75, (t) => H.look(rel(WORK, -0.15, 1.2, 2.3), rel(WORK, -0.1, 1.05, 0.4), 36));
shot(K3.a + 1.6, (t) => { const m = gw(SIX, V(0, 0, 0.1)); H.look(m.clone().add(D2W(WORK, -0.55, 0.0, 0.25)), m.clone().add(D2W(WORK, 0, -0.02, 0.25)), 42); H.hudShow("lbox", 1); });
shot(K3.lift0, (t) => H.look(rel(WORK, -1.6, 1.5, 3.0), rel(WORK, 0, 1.3, 0), 38));
shot(K3.open0 + 0.05, (t) => H.move(t, K3.open0, K3.open0 + 1.6, [rel(WORK, -1.0, 1.25, 1.6), rel(WORK, -0.1, 1.0, 0.4), 38], [rel(WORK, -0.85, 1.2, 1.4), rel(WORK, -0.1, 1.0, 0.4), 38]));
shot(K3.open0 + 1.6, (t) => { const b = SIX.userData.blk.localToWorld(V(0, 0.11, -0.01)); const fw = gd(SIX, V(0, 0, 1)); H.look(b.clone().addScaledVector(fw, -0.5).add(V(0, 0.12, 0)).add(D2W(WORK, -0.05, 0, 0)), b, 30); });
shot(K3.shut - 0.5, (t) => { const m = gw(SIX, V(0, 0, 0.2)); H.look(m.clone().add(D2W(WORK, -0.7, 0.12, 0.1)), m.clone().add(D2W(WORK, 0, 0, 0.3)), 40); });
shot(at("l17") - 0.1, (t) => H.look(rel(WORK, 1.2, 1.5, 4.2), rel(WORK, 0, 1.3, 0), 36));
shot(end("l17") - 0.1, (t) => H.look(rel(WORK, -1.8, 1.45, 0.6), rel(WORK, 0, 1.35, 0.3), 36));
shot(at("l18") + 0.1, (t) => { const m = gw(SIX, SIX.userData.triggers[8]); H.look(m.clone().add(D2W(WORK, -0.42, -0.06, 0.05)), m, 36); H.hudShow("lbox", 1); });
shot(at("l18") + 1.1, (t) => { const e = eye(WORK); H.look(e.clone().add(D2W(WORK, -0.25, 0.0, 0.55)), e.clone().add(V(0, -0.04, 0)), 32); });
shot(at("l19"), (t) => { const m = WORK.wpos("Bip01 L Finger12").lerp(gw(SIX, SIX.userData.triggers[7]), 0.5); H.look(m.clone().add(D2W(WORK, -0.55, -0.22, 0.12)), m, 40); H.hudShow("lbox", 1); });
shot(K3.sw0 - 0.1, (t) => { const m = WORK.wpos("Bip01 L Finger12").lerp(gw(SIX, SIX.userData.triggers[7]), 0.35); H.look(m.clone().add(D2W(WORK, -0.55, -0.12, 0.05)), m, 44); });   // follows the finger down the row
shot(fr("l20", 0.56), (t) => { const e = eye(WORK); H.look(e.clone().add(D2W(WORK, 0.42, 0.14, 0.42)), e.clone().add(V(0, -0.05, 0)), 36); });
shot(fr("l20", 0.7), (t) => H.look(rel(WORK, -2.0, 1.4, 3.4), rel(WORK, 0, 1.25, 0.2), 38));
shot(K3.fire - 0.02, (t) => H.move(t, K3.fire, K3.e, [V(-3.8, 1.5, 2.6), V(0, 1.0, -0.8), 46], [V(-4.0, 1.6, 2.8), V(0, 0.8, 0.6), 48], 0));
// --- #2
shot(K2.a, (t) => { const e = eye(HOOD), d = D2W(HOOD, 0, 0, 1); const p = e.clone().addScaledVector(d, 0.06); H.look(p, JUICE.position.clone().lerp(p.clone().addScaledVector(d, 4).add(V(0, -0.9, 0)), 0.3).addScaledVector(D2W(HOOD, 1, 0, 0), 0.06), 54); });   // POV: his juice box held out in front
shot(K2.show, (t) => H.look(rel(HOOD, 0.3, 1.4, 1.9), rel(HOOD, -0.05, 1.3, 0.2), 36));
shot(K2.place0, (t) => H.look(rel(HOOD, 0.35, 0.12, 1.35), rel(HOOD, 0, 0.35, 0.1), 50));
shot(K2.land - 0.08, (t) => H.look(rel(HOOD, 0.9, 0.5, 3.0), rel(HOOD, 0, 1.2, 0), 50));
shot(K2.land + 0.35, (t) => H.look(L2W(HOOD, 0, 0, 0).setY(0).add(V(0, 0.15, 0)).add(D2W(HOOD, 0.25, 0, 0.6)), H0.clone().add(V(0, 0.1, 0)), 40));
shot(K2.land + 0.7, (t) => { const p = hoodFlight(t); H.look(V(1.0, 1.2, 4.0), p.clone().lerp(LAY.tower.clone().add(V(0, 12, 0)), 0.35), 46); });
shot(K2.crash - 0.55, (t) => H.move(t, K2.crash - 0.55, at("l26") - 0.9, [V(5.0, 1.6, -9.0), LAND.clone().add(V(0, 0.8, 0)), 46], [V(5.2, 1.5, -9.4), LAND.clone().add(V(0, 0.5, 0)), 44]));
shot(at("l26") - 0.9, (t) => H.look(H0.clone().add(D2W(HOOD, 0.0, 0, 0)).add(V(0.4, 0.22, 0.5)), L2W(HOOD, 0, 0, 0).setY(0.06).add(V(0, 0, 0)).copy(JUICE.position).add(V(0, 0.05, 0)), 30));
// --- #1
shot(K1.a, (t) => H.move(t, K1.a, at("l27"), [rel(SOLD, 0.25, 1.35, 1.0), PAT.position.clone(), 40], [rel(SOLD, 0.3, 1.3, 0.9), PAT.position.clone(), 38]));
shot(at("l27"), (t) => H.look(rel(SOLD, -0.4, 1.4, 1.6), rel(SOLD, 0, 1.25, 0.3), 36));
shot(K1.turn1 - 0.1, (t) => { const h = gw(PAT, PAT.userData.hole); H.look(h.clone().add(D2W(SOLD, 0.05, 0.05, 0.4)), h, 40); });
shot(at("l28"), (t) => { const k = win(t, at("l28") + 0.5, end("l28") + 0.4, 0.6, 0.6); const e = eye(SOLD); H.look(e.clone().add(D2W(SOLD, 0.25, 0.1, -0.5)), e.clone().lerp(LAY.targets.clone().add(V(0, 1.3, 0)), 0.5 + 0.5 * k), lerp(50, 26, k)); });
shot(at("l29"), (t) => { const h = gw(PAT, PAT.userData.hole); H.look(h.clone().add(D2W(SOLD, -0.3, 0.12, -0.15)), h, 38); });
shot(at("l30") - 0.05, (t) => { const e = eye(SOLD); H.look(e.clone().add(D2W(SOLD, 0.4, -0.06, 0.46)), e.clone().add(V(0, -0.02, 0)), 34); });
shot(at("l31"), (t) => { const h = gw(PAT, PAT.userData.hole); H.look(h.clone().add(D2W(SOLD, -0.25, 0.08, -0.25)), h.clone().add(gd(PAT, V(0, 0, 0.05))), 36); });
shot(K1.fire0 - 0.3, (t) => pov(SOLD, PAT, { fov: 62, look: 3, up: 0.07, ahead: -0.02 }));
shot(at("l32") - 0.4, (t) => H.move(t, at("l32") - 0.4, at("l33") - 1.2, [rel(SOLD, 1.6, 1.45, 2.4), rel(SOLD, 0, 1.3, 0.3), 38], [rel(SOLD, 1.2, 1.4, 1.9), rel(SOLD, 0, 1.3, 0.3), 38]));
shot(at("l33") - 1.2, (t) => { const h = PAT.position; H.look(h.clone().add(D2W(SOLD, 0.35, 0.1, 0.75)), h, 40); });
shot(at("l33") - 0.5, (t) => H.look(rel(SOLD, -1.3, 1.5, 3.4), rel(SOLD, 0, 1.2, 0), 38));
SHOTS.sort((a, b) => a[0] - b[0]);
const BARS = at("l33") + 0.45;
// sound-design timing (jokeguns_sfx.py): LOG=1 RS=0.1 node kit/render.cjs still 0.1 <dir> | grep SFXT
const SFXT = () => console.log("SFXT" + JSON.stringify({ K5, K4, K3, K2, K1, tBot, BARS, cuts: SHOTS.map((s) => s.t ?? s[0]),
  EV: EV.map((e) => ({ t: e.t, seg: e.seg, g: e.gun === RV ? "rv" : e.gun === PAT ? "pat" : "pump", s: !!e.silent })) }));
let sfxtDone = false;

// ---------------------------------------------------------------- per frame
H.frame("Now you know", async (t) => {
  // HUD band + ranking
  if (window.DBG?.[0] === "sfxt" && !sfxtDone) { sfxtDone = true; SFXT(); }
  H.hudShow("band", t < BARS ? 1 : 0);
  const fill = { 5: 0, 4: K4.a, 3: K3.a, 2: K2.a, 1: at("l33") + 0.1 }; for (const n of [5, 4, 3, 2, 1]) { const el = document.getElementById("rk" + n); const on = t >= fill[n]; el.textContent = on ? RANK[n][0] : ""; el.style.color = RANK[n][1]; }
  const seg = poseAt(t);
  // shadows follow the action
  const foc = seg === 2 ? (t > K2.land + 0.5 ? LAND : H0) : V(0, 0, -1); shadowFocus(foc, seg === 2 && t > K2.land + 0.5 ? 14 : 9);
  swingTargets(t, HITS); BOT.visible = t < tBot;
  // camera
  let s = SHOTS[0]; for (const x of SHOTS) if (t >= x[0]) s = x; s[1](t);
  // the fov each shot names is for the PICTURE area (below the band): widen the virtual frame to match
  { const f = H.cam.fov * PI / 180; H.cam.fov = Math.min(110, 2 * Math.atan(Math.tan(f / 2) * (H.HH + BAND) / (H.HH - BAND)) * 180 / PI); H.cam.updateProjectionMatrix(); }
  if (window.DBG?.[0]?.startsWith("cam")) { const v = window.DBG[0].split(",").slice(1).map(Number); H.look(V(v[0], v[1], v[2]), V(v[3], v[4], v[5]), v[6] || 40); }
  // muzzle flashes (current gun pose)
  let fi = 0; for (const e of EV) { const s2 = t - e.t; if (s2 < 0 || s2 > 0.05 || e.silent || fi >= FLASH.length) continue; const f = FLASH[fi++];
    f.position.copy(gw(e.gun, e.muz)); f.quaternion.copy(e.gun.getWorldQuaternion(new THREE.Quaternion())); f.userData.set((1 - s2 / 0.05) * (e.k ?? 1), e.t * 7); }
  const sb = t - K3.fire; if (sb >= 0 && sb < 0.12) { BIGFLASH.position.copy(sixMz); BIGFLASH.quaternion.copy(gunQ(sixD)); BIGFLASH.userData.set(1 - sb / 0.12, 3); }
  if (sb >= 0 && sb < 0.2) H.flash(t, K3.fire, 0.5, 4, "#ffd9a0");
  updateFX(t);
  // colour bars at the end
  if (t >= BARS && t < at("end")) { H.hudShow("bars", 1); document.getElementById("barsN").style.transform = `translateY(${(t * 173) % 7}px)`; }
});
await H.ready();
