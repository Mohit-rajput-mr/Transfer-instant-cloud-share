// KEEP THE CHANGE — a delivery guy is paid $40 in 4,000 pennies to humiliate him on a live stream; one of them is a 1943 copper cent.
// Facts: 1943 US cents were struck in zinc-coated steel (copper went to the war); a few were struck on leftover bronze blanks by
// mistake; one sold for about $1.7 million (2010). Steel sticks to a magnet, bronze does not. 1982 is when the cent changed
// from 95% copper to copper-plated zinc: a shiny 1982 cent is worth one cent. Every name, face, place and line here is our own.
window.NOENDCARD = true;
import { THREE, H } from "./kit/hd.js";
import * as W from "./world.js";
import { loadAvatar } from "./kit/humans.js";
import { grasp } from "./grasp.js";
const { V, clamp, lerp, out, ease, win, prog, at, end, fr } = H;
const PI = Math.PI, S = (x, y, z) => V(W.SH.x + x, y, z);   // shop coordinates
const EVENTS = (window.EVENTS = []); const ev = (k, t) => EVENTS.push({ k, t });
const smooth = (x) => x * x * (3 - 2 * x);
H.bloom.enabled = false; H.r.toneMappingExposure = 0.92; H.grade.uniforms.uVig.value = 0.42;   // no glow (owner): the night is dark, lit by the lamps

// ================= people =================
const LIP = await fetch("vo/lip.json").then((r) => (r.ok ? r.json() : {})).catch(() => ({}));
async function person(dir, f, names) {
  const P = await loadAvatar(dir, { name: dir }); W.scene.add(P.root); P.root.visible = false; P.cl = {};
  for (const n of names) P.cl[n] = await P.clip("rocketbox/" + (f && ["idle", "picture", "laugh", "laughx", "cheer", "text", "walk"].includes(n) ? { idle: "f_idle_neutral_01", picture: "f_take_picture", laugh: "f_gestic_laugh_loud", laughx: "f_gestic_laugh_extreme", cheer: "f_cheer_01", text: "f_cell_phone_textmessage", walk: "f_walk_neutral_01" }[n] : CLIP[n]));
  P.face = W.faceRig(P); return P;
}
const CLIP = { idle: "m_idle_neutral_01", breathe: "m_idle_breathe_01", crouchIn: "m_crouch_in", crouch: "m_crouch_idle", crouchG: "m_crouch_gestic", crouchOut: "m_crouch_out", angry: "m_gestic_talk_angry_01", angry2: "m_gestic_talk_angry_02",
  angryIdle: "m_idle_angry_01", laugh: "m_gestic_laugh_loud", laughx: "m_gestic_laugh_extreme", picture: "m_take_picture", text: "m_cell_phone_textmessage", call: "m_cell_phone_talk_01", cocky: "m_gestic_talk_self_assured_01",
  cool: "m_gestic_talk_cool", walk: "m_walk_neutral_01", walkF: "m_walk_fast_01", cheer: "m_cheer_01", shrug: "m_gestic_shrug_01", think: "m_gestic_thoughtful_01", table: "m_work_table", take: "m_documents_take",
  deny: "m_gestic_listen_deny_01", nervous: "m_idle_nervous_02", excited: "m_gestic_talk_excited_01", knock: "m_knock_door", touch: "m_idle_touch_face_01", wait: "m_idle_waiting_01", scratch: "m_idle_scratch_head_01" };
const leo = await person("rb-leo", false, ["idle", "breathe", "crouchIn", "crouch", "crouchG", "crouchOut", "walk", "knock", "take", "shrug", "cool", "think", "touch", "cocky", "excited"]);
const brock = await person("rb-brock", false, ["idle", "angry", "angry2", "angryIdle", "cocky", "cool", "laugh", "take", "walk", "walkF", "crouchIn", "crouch", "crouchG", "cheer", "call", "deny", "nervous"]);
const jay = await person("rb-jay", false, ["idle", "picture", "laugh", "laughx", "text", "walk"]);
const mia = await person("rb-mia", true, ["idle", "picture", "laugh", "laughx", "text", "walk"]);
const nico = await person("rb-nico", false, ["idle", "table", "think", "deny", "excited", "cool", "shrug", "touch", "walk"]);
const PEOPLE = { leo, brock, jay, mia, nico };

/** act: a list of [t0, clip, {once, speed, off}] — the latest started plays, crossfading from the one before (0.4 s) */
function act(P, t, list, x, z, yaw, y = 0) {
  P.root.visible = true; P.root.position.set(x, y, z); P.root.rotation.set(0, yaw, 0); P.root.updateMatrixWorld(true);
  let i = 0; for (let j = 0; j < list.length; j++) if (t >= list[j][0]) i = j;
  const lt = (e) => { const c = P.cl[e[1]]; const o = e[2] || {}; let u = (t - e[0]) * (o.speed || 1) + (o.off || 0); if (o.once) u = Math.min(u, c.dur - 0.02); return Math.max(0, u); };
  const cur = list[i], k = i > 0 ? smooth(clamp((t - cur[0]) / (cur[2]?.blend || 0.4))) : 1;
  P.play(k < 1 ? [[P.cl[list[i - 1][1]], lt(list[i - 1]), 1 - k], [P.cl[cur[1]], lt(cur), k]] : [[P.cl[cur[1]], lt(cur), 1]]);
  P.ground(FLOOR, { plant: true, tilt: 0 });   // the lowest foot (or knee-down toe) on the floor: no crouching in the air (owner v3)
}
const FLOOR = () => 0;
/** an overhand toss with one arm: hand back by the ear, snapped forward at `tr` toward `aim`, then back to the mocap pose */
function toss(P, s, t, tr, aim) { const w = smooth(clamp((t - tr + 0.75) / 0.35)) * (1 - smooth(clamp((t - tr - 0.35) / 0.35))); if (w <= 0) return;
  const sh = P.wpos(`Bip01 ${s} UpperArm`), f = fwd(P), rt = V(-f.z, 0, f.x).multiplyScalar(s === "R" ? 1 : -1), toA = aim.clone().sub(sh).normalize();
  const W = sh.clone().add(V(0, 0.26, 0)).addScaledVector(f, -0.12).addScaledVector(rt, 0.14), R = sh.clone().addScaledVector(toA, 0.55).addScaledVector(rt, 0.05);
  const u = t - tr; const key = u < -0.16 ? W : u < 0 ? W.clone().lerp(R, ease(clamp((u + 0.16) / 0.16))) : R.clone().add(V(0, -0.12 * clamp(u / 0.35), 0));
  const tg = palm(P, s).lerp(key, w); P.ik(s, "arm", tg, rt.clone().add(V(0, -1, 0))); grip(P, s, u < 0 ? 0.7 : 0.15); }
/** curl the fingers of one hand round a held thing (0 open … 1 fist) */
function grip(P, s, a = 0.8) { for (const f of [1, 2, 3, 4]) for (const j of ["", "1", "2"]) { const b = P.bone(`Bip01 ${s} Finger${f}${j}`); if (b) { b.rotateZ(-a * (j === "" ? 0.9 : 1.1)); b.updateMatrixWorld(true); } }
  for (const j of ["1", "2"]) { const b = P.bone(`Bip01 ${s} Finger0${j}`); if (b) { b.rotateZ(-a * 0.5); b.updateMatrixWorld(true); } } }
const yawTo = (from, to) => Math.atan2(to.x - from.x, to.z - from.z);
const palm = (P, s) => P.wpos(`Bip01 ${s} Hand`).lerp(P.wpos(`Bip01 ${s} Finger2`), 0.55);
const headP = (P) => P.wpos("Bip01 Head");
// faces: expression schedule [t0, EXPR] (crossfade 0.45 s) + lip sync from the voice + blinks
function face(P, t, list, talk = []) {
  if (!P.face) return; let i = 0; for (let j = 0; j < list.length; j++) if (t >= list[j][0]) i = j;
  const k = i > 0 ? smooth(clamp((t - list[i][0]) / 0.45)) : 1; const w = W.mix(i > 0 ? list[i - 1][1] : list[0][1], list[i][1], k);
  for (const key of talk) { const a = at(key), d = H.L[key].dur; if (t < a - 0.05 || t > a + d + 0.1) continue;
    const env = LIP[key] ? LIP[key][Math.max(0, Math.min(LIP[key].length - 1, Math.round((t - a) * 60)))] : 0.5 + 0.5 * Math.sin((t - a) * 19) * Math.sin((t - a) * 7.3);
    w.JawOpen = Math.max(w.JawOpen || 0, env * 0.55); w.MouthFunnel = (w.MouthFunnel || 0) + env * 0.25 * (0.5 + 0.5 * Math.sin((t - a) * 23));
    w.MouthStretchLeft = (w.MouthStretchLeft || 0) + env * 0.15; w.MouthStretchRight = (w.MouthStretchRight || 0) + env * 0.15; w.MouthClose = (1 - env) * 0.1;
    const acc = env * (0.5 + 0.5 * Math.sin((t - a) * 4.1)); w.BrowInnerUp = (w.BrowInnerUp || 0) + acc * 0.25; w.BrowOuterUpLeft = (w.BrowOuterUpLeft || 0) + acc * 0.18; w.BrowOuterUpRight = (w.BrowOuterUpRight || 0) + acc * 0.15; }
  const ph = (t + (P.root.name.length * 0.71)) % 3.7, b = ph < 0.16 ? Math.sin(ph / 0.16 * PI) : 0;   // a blink every 3.7 s
  w.EyeBlinkLeft = Math.max(w.EyeBlinkLeft || 0, b); w.EyeBlinkRight = Math.max(w.EyeBlinkRight || 0, b); P.face.set(w);
}
const E = W.EXPR;
// a cap worn on the head: its rotation follows the head bone relative to the standing reference pose (yaw 0)
let capRef = null;
function wearCap(P, c) { const hb = P.bone("Bip01 Head"); hb.updateMatrixWorld(true);
  if (!capRef) { const r = P.root.rotation.y, p = P.root.position.clone(); P.root.position.set(0, 0, 0); P.root.rotation.set(0, 0, 0); P.root.updateMatrixWorld(true); P.play([[P.cl.idle, 0, 1]]);
    const want = new THREE.Matrix4().compose(hb.getWorldPosition(V()).add(V(0, CAP.y, CAP.z)), new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), CAP.tilt), V(CAP.s, CAP.s, CAP.s));
    capRef = hb.matrixWorld.clone().invert().multiply(want); P.root.position.copy(p); P.root.rotation.y = r; P.root.updateMatrixWorld(true); }
  if (c.parent !== hb) { hb.add(c); capRef.decompose(c.position, c.quaternion, c.scale); } }   // a child of the head bone: it moves exactly as the skull is drawn
const capW = () => capM.getWorldPosition(V());
const CAP = { y: 0.14, z: -0.01, tilt: -0.17, s: 1.06 };
/** lean the upper body forward (rad) about the person's own left-right axis */
function lean(P, a) { if (!a) return; const sp = P.bone("Bip01 Spine1"); const ax = V(1, 0, 0).applyQuaternion(P.root.quaternion); const wq = sp.getWorldQuaternion(new THREE.Quaternion());
  const q = new THREE.Quaternion().setFromAxisAngle(ax, a).multiply(wq); const pq = sp.parent.getWorldQuaternion(new THREE.Quaternion()).invert(); sp.quaternion.copy(pq.multiply(q)); sp.updateMatrixWorld(true); }
wearCap(leo, new THREE.Object3D());

// gaze: the head turns to what the person looks at (eyes lead with the ARKit look shapes). The face's forward axis in head-bone space
// comes from the reference pose (standing, yaw 0, facing +z).
for (const P of Object.values(PEOPLE)) { P.root.position.set(0, 0, 0); P.root.rotation.set(0, 0, 0); P.root.updateMatrixWorld(true); P.play([[P.cl.idle, 0, 1]]);
  P.faceF = V(0, 0, 1).applyQuaternion(P.bone("Bip01 Head").getWorldQuaternion(new THREE.Quaternion()).invert()); }
/** look: list of [t0, () => target point | null, weight]; blends 0.5 s; the head turns at most 52° */
function gaze(P, t, list) { let i = -1; for (let j = 0; j < list.length; j++) if (t >= list[j][0]) i = j; if (i < 0) return;
  const k = smooth(clamp((t - list[i][0]) / 0.5)); const one = (e) => { const tg = e && e[1] && e[1](); if (!tg) return null; const hb = P.bone("Bip01 Head"); const hq = hb.getWorldQuaternion(new THREE.Quaternion());
    const cur = P.faceF.clone().applyQuaternion(hq).normalize(), want = tg.clone().sub(hb.getWorldPosition(V())).normalize(); let q = new THREE.Quaternion().setFromUnitVectors(cur, want);
    const ang = 2 * Math.acos(Math.min(1, Math.abs(q.w))); if (ang > 0.9) q = new THREE.Quaternion().slerp(q, 0.9 / ang); return q; };
  const qa = one(list[i - 1]) || new THREE.Quaternion(), qb = one(list[i]) || new THREE.Quaternion(); const q = qa.clone().slerp(qb, k);
  const w = lerp(i > 0 ? list[i - 1][2] ?? 1 : 1, list[i][2] ?? 1, k); const hb = P.bone("Bip01 Head"); const wq = new THREE.Quaternion().slerp(q, w).multiply(hb.getWorldQuaternion(new THREE.Quaternion()));
  hb.quaternion.copy(hb.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(wq)); hb.updateMatrixWorld(true); }
const HEAD = (P, dy = 0) => () => (P.root.visible ? headP(P).add(V(0, dy, 0)) : null);

// ================= props =================
const add = (o, p) => { if (p) o.position.copy(p); W.scene.add(o); return o; };
const pbox = add(W.pizzaBox()), bag = add(W.deliveryBag()), bucketA = add(W.bucket()), bucketB = add(W.bucket()), capM = add(W.cap()), mag = add(W.magnet()), doughM = add(W.dough());
const receipt = add(new THREE.Mesh(new THREE.PlaneGeometry(0.1, 0.14), new THREE.MeshStandardMaterial({ map: W.receiptTex(), roughness: 0.9 }))); receipt.rotation.x = -PI / 2;
// Leo's work shirt: the shop's print on the chest, DELIVERY across the back (follow the upper spine)
const printF = add(W.shirtPrint([["Nico's", "italic 900 150px Georgia", "#e8382f", 0.55], ["PIZZA · DELIVERY", "800 52px Arial", "#f2e6c8", 0.78]], 0.23, 0.19, "#23252c")), printB = add(W.shirtPrint([["DELIVERY", "900 96px Arial", "#f2e6c8", 0.55], ["Nico's PIZZA", "italic 800 70px Georgia", "#e8382f", 0.92]], 0.24, 0.12));
let spRef = null;
function wearPrints(P) { const sb = P.bone("Bip01 Spine2"); if (!spRef) { const r = P.root.rotation.y, p = P.root.position.clone(); P.root.position.set(0, 0, 0); P.root.rotation.set(0, 0, 0); P.root.updateMatrixWorld(true); P.play([[P.cl.idle, 0, 1]]);
    spRef = sb.getWorldQuaternion(new THREE.Quaternion()).invert(); P.root.position.copy(p); P.root.rotation.y = r; P.root.updateMatrixWorld(true); }
  const d = sb.getWorldQuaternion(new THREE.Quaternion()).multiply(spRef), c = sb.getWorldPosition(V());
  printF.quaternion.copy(d); printF.position.copy(c).add(V(0, PRINT.fy, PRINT.fz).applyQuaternion(d));
  printB.quaternion.copy(d).multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), PI)); printB.position.copy(c).add(V(0, PRINT.by, PRINT.bz).applyQuaternion(d)); printF.visible = printB.visible = P.root.visible; }
const PRINT = { fy: -0.04, fz: 0.178, by: 0.02, bz: -0.125 };
W.porchMat.position.z = 0.5;
W.shopParts.fridge.position.set(-3.3, 0, 2.3); W.shopParts.fridge.rotation.y = PI / 2;
// magnets on the drinks fridge (the one Leo grabs + a few)
for (let i = 0; i < 4; i++) { const m = W.magnet(); m.position.set(0.12 + (i % 2) * 0.16 - 0.2, 1.45 + Math.floor(i / 2) * 0.14, 0.405); m.rotation.z = (i - 1.5) * 0.2; W.shopParts.fridge.add(m); }
const MAG0 = S(-3.3 + 0.405, 1.5, 2.3 - 0.4);   // the NY magnet's spot on the fridge door (fridge turned to face +x)
// phones with a live feed (rendered from the phone's own camera) + a UI layer
const feedRT = new THREE.WebGLRenderTarget(240, 520); feedRT.texture.colorSpace = THREE.SRGBColorSpace;
const feedCam = new THREE.PerspectiveCamera(62, 240 / 520, 0.05, 60);
function livePhone(user) { const g = W.phone(feedRT.texture); const ui = W.canvasTex(270, 585, () => {}); const pl = new THREE.Mesh(new THREE.PlaneGeometry(0.068, 0.148), new THREE.MeshBasicMaterial({ map: ui, transparent: true, toneMapped: false }));
  pl.position.z = 0.0046; g.add(pl); g.userData = { ui, user }; W.scene.add(g); return g; }
const phJ = livePhone("jaybird.live"), phM = livePhone("mia.mp4"), phB = W.phone(W.canvasTex(270, 585, (g, w, h) => { g.fillStyle = "#0a0a0c"; g.fillRect(0, 0, w, h); g.fillStyle = "#3ddc84"; g.font = "600 20px Arial"; g.fillText("Calling…", 90, 150); g.fillStyle = "#fff"; g.font = "700 26px Arial"; g.fillText("Lawyer (Dad's)", 50, 200); }));
W.scene.add(phB);
const phN = W.phone(W.canvasTex(270, 585, (g, w, h) => { g.fillStyle = "#0b0b0d"; g.fillRect(0, 0, w, h); g.fillStyle = "#3a2a20"; g.fillRect(0, 120, w, 300); g.fillStyle = "#ff2d55"; g.fillRect(0, 418, w * 0.61, 5); g.fillStyle = "#fff"; g.font = "700 17px Arial"; g.fillText("pizza guy counts 4,000 pennies", 12, 450); })); W.scene.add(phN);
const CHAT1 = [["kyle_dripz", "LMAOOO"], ["nina.x", "he really bout to count it"], ["big_tone", "rent money fr"], ["sav.ii", "bro brought a calculator?"], ["mrkt.boy", "4000 PENNIES"], ["jj_on_top", "this is crazy"], ["dee.r", "count faster pizza boy"], ["k_lo", "nah this is evil"], ["tray_99", "he's gonna be here all night"], ["ry.mp4", "the pizza getting cold"]];
const CHAT2 = [["k_lo", "karma is REAL"], ["nina.x", "count faster rich boy"], ["w.pizza.guy", "W PIZZA GUY"], ["coinhunter_ray", "check the dates lol"], ["big_tone", "this is the best day of my life"], ["sav.ii", "he's sweating"], ["dee.r", "2 MILLION WATCHING"], ["mrkt.boy", "1 down 3999 to go"], ["tray_99", "not the lawyer call"], ["jj_on_top", "the pizza guy won"]];
function drawUI(ph, t, chat, viewers, title) { const { c, g } = ph.userData.ui.userData; const w = c.width, h = c.height; g.clearRect(0, 0, w, h);
  g.fillStyle = "rgba(0,0,0,.35)"; g.fillRect(0, 0, w, 60); g.fillStyle = "#ff2d55"; g.beginPath(); g.roundRect(14, 18, 54, 26, 5); g.fill(); g.fillStyle = "#fff"; g.font = "800 16px Arial"; g.fillText("LIVE", 22, 37);
  g.fillStyle = "rgba(0,0,0,.5)"; g.beginPath(); g.roundRect(74, 18, 84, 26, 5); g.fill(); g.fillStyle = "#fff"; g.font = "600 15px Arial"; g.fillText("👁 " + viewers, 82, 37); g.font = "700 15px Arial"; g.fillText(ph.userData.user, 14, 82);
  const n = Math.floor(t * 2.2); const grad = g.createLinearGradient(0, h - 260, 0, h); grad.addColorStop(0, "rgba(0,0,0,0)"); grad.addColorStop(1, "rgba(0,0,0,.6)"); g.fillStyle = grad; g.fillRect(0, h - 260, w, 260);
  for (let i = 0; i < 6; i++) { const m = chat[(n + i) % chat.length], y = h - 200 + i * 30 - ((t * 2.2) % 1) * 30; if (y < h - 220) continue; g.font = "700 15px Arial"; g.fillStyle = `hsl(${(m[0].length * 47) % 360},80%,70%)`; g.fillText(m[0], 12, y); const tw = g.measureText(m[0]).width; g.font = "500 15px Arial"; g.fillStyle = "#fff"; g.fillText(m[1], 18 + tw, y); }
  if (title) { g.font = "800 17px Arial"; g.fillStyle = "#fff"; g.fillText(title, 14, 108); }
  g.strokeStyle = "rgba(255,255,255,.85)"; g.lineWidth = 3; g.beginPath(); g.arc(w / 2, h - 34, 20, 0, 7); g.stroke(); ph.userData.ui.needsUpdate = true; }
/** a held phone: at the palm, back camera facing away from the holder's head */
const PHONE = (ph) => [{ M: ph, box: [0.037, 0.078, 0.0045] }];
/** a phone gripped in one hand: palm on its back, fingers round the far edge, thumb on the near one (contact solver) */
function gripPhone(ph, P, side, w = 1) { ph.updateMatrixWorld(true); const xw = V(1, 0, 0).transformDirection(ph.matrixWorld), yw = V(0, 1, 0).transformDirection(ph.matrixWorld), zw = V(0, 0, 1).transformDirection(ph.matrixWorld);
  const hs = P.wpos(`Bip01 ${side} UpperArm`).sub(ph.position); const away = xw.clone().multiplyScalar(-Math.sign(hs.dot(xw)) || 1);   // the fingers reach across, away from the arm
  const wr = ph.position.clone().addScaledVector(away, -0.115).addScaledVector(zw, -0.02).addScaledVector(yw, -0.035);
  grasp(P, side, PHONE(ph), wr, away.clone().addScaledVector(yw, 0.12), zw, away.clone().multiplyScalar(-1).add(V(0, -1, 0)), { w, relax: 0.3 }); }
/** two-handed / one-handed box holds (contact solver). `under`: palm up below the box, else palm cupping its side edge.
 *  ox / oz: where along the box (from its centre) the hand goes: across the body, toward the holder. */
function boxGrip(P, s, M, half, cy, { w = 1, under = false, ox, oz, floorY } = {}) {
  if (w <= 0) return; M.updateMatrixWorld(true);
  const ax = V(1, 0, 0).transformDirection(M.matrixWorld), az = V(0, 0, 1).transformDirection(M.matrixWorld), ay = V(0, 1, 0).transformDirection(M.matrixWorld);
  const pf = fwd(P), rt = V(-pf.z, 0, pf.x), sg = s === "R" ? 1 : -1, xa = Math.abs(rt.dot(ax)) >= Math.abs(rt.dot(az));
  const across = xa ? ax : az, along = xa ? az : ax, hx = xa ? half[0] : half[2], hz = xa ? half[2] : half[0];
  const out = across.clone().multiplyScalar((Math.sign(rt.dot(across)) || 1) * sg), toMe = along.clone().multiplyScalar(-(Math.sign(pf.dot(along)) || 1));
  const c = V(0, cy, 0).applyMatrix4(M.matrixWorld), shapes = [{ M, box: half, c: [0, cy, 0] }];
  const pole = out.clone().add(V(0, -1, 0)).addScaledVector(toMe, 0.4);
  if (under) { const f = toMe.clone().negate(), pt = c.clone().addScaledVector(out, ox ?? hx - 0.07).addScaledVector(toMe, oz ?? hz - 0.09).addScaledVector(ay, -half[1]);
    return grasp(P, s, shapes, pt.addScaledVector(f, -0.07).addScaledVector(ay, -0.03), f, ay, pole, { w, relax: 0.25, floorY }); }
  const p = out.clone().negate().addScaledVector(ay, 0.55).normalize(), f = toMe.clone().negate().addScaledVector(ay, -0.25).normalize();
  const pt = c.clone().addScaledVector(out, hx).addScaledVector(toMe, oz ?? hz - 0.1).addScaledVector(ay, -half[1] * 0.5);
  return grasp(P, s, shapes, pt.addScaledVector(f, -0.075).addScaledVector(p, -0.03), f, p, pole, { w, relax: 0.3, floorY }); }
/** a hand on a bucket's wall near the rim: palm in toward its axis, fingers up toward the rim. side = the bucket-local direction of the hand (unit, horizontal) */
function pail(P, s, B, side, pole, y = 0.2) { B.updateMatrixWorld(true); const bw = B.matrixWorld, by = V(0, 1, 0).transformDirection(bw), bx = side.clone().transformDirection(bw);
  grasp(P, s, [{ M: B, cyl: [0.125, 0.1826, 0.32] }], side.clone().multiplyScalar(0.125 + y * 0.18 + 0.004).setY(y).applyMatrix4(bw).addScaledVector(by, -0.07).addScaledVector(bx, 0.03), by, bx.clone().negate(), pole, { relax: 0.35 }); }
const BOX = [0.21, 0.025, 0.21], BAGB = [0.25, 0.12, 0.25];
/** a carried object hanging from a bar handle on top (bucket bail, bag strap): put it under the hand, then close the fingers round the bar */
function hang(P, s, obj, topY, r, w = 1) {
  const pf = fwd(P), hp = palm(P, s); obj.position.copy(hp).add(V(0, -topY - r + 0.08, 0));   // the wrist sits above the palm point: lift the load so the arm is not over-stretched
  obj.rotation.set(0, P.root.rotation.y - Math.PI / 2, 0); obj.updateMatrixWorld(true);
  const bar = V(1, 0, 0).transformDirection(obj.matrixWorld), rt = V(-pf.z, 0, pf.x).multiplyScalar(s === "R" ? 1 : -1), inw = bar.clone().cross(V(0, 1, 0)); if (inw.dot(rt) > 0) inw.negate();   // fingers point in toward the body
  const top = V(0, topY, 0).applyMatrix4(obj.matrixWorld);
  grasp(P, s, [{ M: obj, cap: [[-0.05, topY, 0], [0.05, topY, 0], r] }], top.clone().addScaledVector(inw, -0.075).add(V(0, 0.03, 0)), inw, V(0, -1, 0), rt.clone().add(V(0, -0.5, 0)).addScaledVector(pf, -0.5), { w, relax: 0.4 }); }
function holdPhone(ph, P, side = "R") {   // filming: the phone up in front of the face, screen to the eyes
  const hd = headP(P), f = faceDir(P), sd = V(f.z, 0, -f.x).multiplyScalar(side === "R" ? -1 : 1);
  const p = hd.clone().addScaledVector(f, 0.34).addScaledVector(sd, 0.07).add(V(0, -0.1 + 0.006 * Math.sin(NOW * 1.7 + hd.x), 0));
  ph.position.copy(p); ph.up.set(0, 1, 0); ph.lookAt(hd.x, hd.y + 0.02, hd.z); ph.visible = true; gripPhone(ph, P, side); }
function feed(ph, t) { feedCam.position.copy(ph.position); const d = V(0, 0, -1).applyQuaternion(ph.quaternion); feedCam.lookAt(ph.position.clone().add(d)); ph.visible = false;
  const vis = []; for (const o of [phJ, phM]) { vis.push(o.visible); o.visible = false; } H.r.setRenderTarget(feedRT); H.r.render(W.scene, feedCam); H.r.setRenderTarget(null); [phJ, phM].forEach((o, i) => (o.visible = vis[i])); ph.visible = true; }

// ================= coins =================
const PO = V(0, 0.95, 1.2), OFFER = V(0, 0.9, 1.3);   // the bucket's mouth; where Leo holds the box out                                    // the bucket's mouth over the porch
const pourA = W.pour({ n: 4000, p0: PO, v0: V(0, -0.4, 0.55), spread: 0.9, dur: 1.5, y0: 0, seed: 11, cell: 0.017, repose: 0.5, clampR: 0.62 });
const fieldA = W.coinField(4000);
const pourC = W.pour({ n: 1400, p0: S(-2.5, 1.3, 1.0), v0: V(0, -0.3, 0.05), spread: 0.45, dur: 1.4, y0: 1.05, seed: 5, cell: 0.017, repose: 0.55, clampR: 0.3 });
const fieldC = W.coinField(1400);
const pourB = W.pour({ n: 4000, p0: S(-1.95, 0.9, 1.95), v0: V(0, -0.3, 0.1), spread: 0.9, dur: 1.3, y0: 0, seed: 23, cell: 0.017, repose: 0.5, clampR: 0.55 });
const fieldB = W.coinField(4000);
// the 1943 coin lies on top of the counter pile: above the highest coin around its spot
const SPX = W.SH.x - 2.37, SPZ = 1.05; let SPY = 1.05; for (const c of pourC.coins) if (Math.hypot(c.rest.x - SPX, c.rest.z - SPZ) < 0.02) SPY = Math.max(SPY, c.rest.y + W.COIN_H / 2);
const SP0 = V(-0.22, 0, 1.34); for (const c of pourA.coins) if (Math.hypot(c.rest.x - SP0.x, c.rest.z - SP0.z) < 0.02) SP0.y = Math.max(SP0.y, c.rest.y + W.COIN_H / 2);
const special0 = add(W.coinMesh(W.COINM.special)); special0.position.copy(SP0).add(V(0, W.COIN_H * 0.6, 0)); special0.rotation.set(0.05, 2.1, -0.03);
const special = add(W.coinMesh(W.COINM.special)), shiny = add(W.coinMesh(W.COINM.shiny82)); const flick = [0, 1, 2].map(() => add(W.coinMesh(W.COINM.brown))), held = add(W.coinMesh(W.COINM.brown));   // held: the penny in the counting hand
// counting stacks: 25 a stack (a bank roll is 50), 16 stacks a row
const stacksA = W.coinField(4000), stacksB = W.coinField(4000);
const ordA = [...Array(4000).keys()].sort((a, b) => pourA.coins[b].rest.y - pourA.coins[a].rest.y), ordB = [...Array(4000).keys()].sort((a, b) => pourB.coins[b].rest.y - pourB.coins[a].rest.y);
const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), P3 = V(), ONE = V(1, 1, 1);
const stackM = (i, base, yawR = 0) => { const s = Math.floor(i / 25), l = i % 25, c = s % 16, r = Math.floor(s / 16); const jx = Math.sin(i * 7.1) * 0.0007, jz = Math.cos(i * 5.3) * 0.0007;
  P3.set(base.x + c * 0.03 * Math.cos(yawR) - r * 0.03 * Math.sin(yawR) + jx, base.y + W.COIN_H * (l + 0.5), base.z + c * 0.03 * Math.sin(yawR) + r * 0.03 * Math.cos(yawR) + jz);
  Q.setFromAxisAngle(V(0, 1, 0), i * 2.3); return M4.compose(P3, Q, ONE); };
/** pile + count: the pour, then `n` coins taken (top first) onto stacks */
function pile(field, pr, ord, stacks, sb, yawR, tp, n, gone = 0, sweepTo = null, tSweep = 0) {
  const taken = new Set(ord.slice(0, Math.floor(n))); field.count = pr.coins.length;
  for (let i = 0; i < pr.coins.length; i++) { let m = pr.at(i, tp); if (!m || taken.has(i)) { field.setMatrixAt(i, M4.makeScale(0, 0, 0)); continue; } field.setMatrixAt(i, m); }
  stacks.count = Math.floor(n); for (let i = 0; i < stacks.count; i++) stacks.setMatrixAt(i, stackM(i, sb, yawR));
  if (sweepTo) { // the sweep: stacks (then stragglers) fly into the bag in order
    for (let i = 0; i < stacks.count; i++) { const u = clamp((tSweep - (i / stacks.count) * 2.6) / 0.45); if (u <= 0) continue; const m = stackM(i, sb, yawR); P3.setFromMatrixPosition(m);
      const p = P3.clone().lerp(sweepTo, ease(u)); p.y += Math.sin(u * PI) * 0.12; stacks.setMatrixAt(i, u >= 1 ? M4.makeScale(0, 0, 0) : M4.compose(p, Q.setFromAxisAngle(V(1, 0, 0), u * 9), ONE)); } }
  field.instanceMatrix.needsUpdate = true; stacks.instanceMatrix.needsUpdate = true; field.visible = stacks.visible = true;
}

// ================= HUD =================
const card = "font:600 30px/1.3 M;color:#f2f2f2;background:rgba(14,15,18,0.92);border:1px solid rgba(255,255,255,.14);border-radius:34px;box-shadow:0 30px 80px rgba(0,0,0,.55);";
H.hudEl("count", `<div style="font:800 34px/1 M;color:#ffd27a;letter-spacing:.16em;text-align:center;text-shadow:0 4px 20px rgba(0,0,0,.8)">COUNTED<div id="cnt" style="font:800 150px/1.05 D;color:#fff;letter-spacing:0">0</div><div style="font:600 30px M;color:#ccc;letter-spacing:.08em">of 4,000 · $<span id="usd">0.00</span></div></div>`, { left: "50%", top: "250px", transform: "translateX(-50%)" });
H.hudEl("search", `<div style="${card}width:860px;padding:44px 50px"><div style="display:flex;gap:16px;align-items:center;background:#24262b;border-radius:40px;padding:18px 28px;font:500 32px M;color:#ddd">⌕ <span id="q">1943 copper penny</span></div>
 <div style="margin-top:34px;font:700 40px M;color:#fff">1943 bronze cent</div><div style="font:500 28px/1.45 M;color:#bbb;margin-top:10px">In 1943 the U.S. Mint struck cents in <b style="color:#ddd">zinc-coated steel</b> — copper went to the war.<br>A few were struck on <b style="color:#ffb27a">leftover bronze blanks</b> by mistake.</div>
 <div style="display:flex;gap:22px;margin-top:30px"><div style="flex:1;background:#1c1e22;border-radius:22px;padding:22px"><div style="font:600 24px M;color:#9aa">Steel 1943</div><div style="font:700 34px M">1¢ – 50¢</div><div style="font:500 24px M;color:#9aa">magnet: sticks</div></div>
 <div style="flex:1;background:#2a1a10;border:2px solid #ff9d57;border-radius:22px;padding:22px"><div style="font:600 24px M;color:#ffb27a">Bronze 1943</div><div style="font:800 34px M;color:#ffd27a">$1,000,000+</div><div style="font:500 24px M;color:#ffb27a">magnet: nothing</div></div></div></div>`, { left: "50%", top: "150px", transform: "translateX(-50%)" });
const cmt = (u, txt, likes, c = "#bbb") => `<div style="display:flex;gap:18px;margin-top:26px"><div style="width:58px;height:58px;border-radius:29px;background:${c};flex:none"></div><div><div style="font:600 24px M;color:#999">@${u}</div><div style="font:500 31px/1.3 M;color:#f4f4f4">${txt}</div><div style="font:500 22px M;color:#888;margin-top:6px">♥ ${likes} · Reply</div></div></div>`;
H.hudEl("post", `<div style="${card}width:860px;overflow:hidden"><div style="height:700px;background:#000;position:relative;overflow:hidden"><div id="vclip" style="position:absolute;inset:0;background:url(clip.jpg) 0 0/600% 400% no-repeat;transform-origin:32% 82%"></div>
 <div id="vring" style="position:absolute;left:calc(32% - 70px);top:calc(82% - 70px);width:128px;height:128px;border:7px solid #ff3b30;border-radius:50%;opacity:0;box-shadow:0 0 30px rgba(255,59,48,.6)"></div>
 <div style="position:absolute;left:0;right:0;bottom:0;height:150px;background:linear-gradient(transparent,rgba(0,0,0,.75))"></div><div style="position:absolute;left:34px;bottom:34px;font:800 38px M;color:#fff">pizza guy counts 4,000 pennies 💀</div><div style="position:absolute;right:30px;top:26px;background:#ff2d55;border-radius:10px;padding:6px 14px;font:800 24px M">REPLAY</div>
 <div id="vpause" style="position:absolute;left:30px;top:26px;background:rgba(0,0,0,.6);border-radius:10px;padding:6px 16px;font:800 26px M;color:#fff;opacity:0">❚❚ 2:14</div><div style="position:absolute;left:0;right:0;bottom:0;height:8px;background:#444"><div id="vbar" style="width:40%;height:100%;background:#ff2d55"></div></div></div>
 <div style="padding:26px 40px 40px"><div style="font:700 34px M"><span id="views">6.2M</span> views · 2 days ago</div><div style="font:600 24px M;color:#999;margin-top:8px">jaybird.live · 41.6K comments</div>
 <div id="topc" style="border-radius:20px;margin:16px -16px 0;padding:0 16px 18px">${cmt("coinhunter_ray", "Pause at <b style='color:#6cf'>2:14</b>. That's the million-dollar penny.", "412K", "#c9822e")}</div>${cmt("nina.x", "wait WHAT", "38K", "#7a5cff")}</div></div>`, { left: "50%", top: "110px", transform: "translateX(-50%)" });
H.hudEl("send", `<div style="${card}width:820px;padding:40px 46px"><div style="display:flex;align-items:center;gap:16px"><div style="width:64px;height:64px;border-radius:18px;background:#0b0d10;border:3px solid #3dff8c;display:grid;place-items:center;font:800 30px M;color:#3dff8c">O</div><div><div style="font:800 34px M;color:#3dff8c">OrbiTransfer</div><div style="font:500 24px M;color:#999">to: auction house · 24 photos · 1 video</div></div></div>
 <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:12px;margin-top:26px">${[...Array(8)].map((_, i) => `<div style="aspect-ratio:1;border-radius:14px;background:radial-gradient(circle at ${40 + i * 3}% 45%,#ffb27a 0 18%,#7a3d1c 19% 31%,#1c1e22 32%)"></div>`).join("")}</div>
 <div style="height:16px;border-radius:8px;background:#26292e;margin-top:28px;overflow:hidden"><div id="sbar" style="height:100%;width:0;background:#3dff8c"></div></div><div id="stx" style="font:700 28px M;margin-top:14px;color:#ddd">Sending…</div>
 <div id="sold" style="margin-top:26px;border-radius:22px;background:#2a1a10;border:2px solid #ff9d57;padding:24px 28px;opacity:0"><div style="font:600 24px M;color:#ffb27a">LOT 117 · 1943 bronze cent</div><div style="font:800 64px D;color:#ffd27a">SOLD</div></div></div>`, { left: "50%", top: "320px", transform: "translateX(-50%)" });
H.hudEl("blk", `<div style="width:1080px;height:1920px;background:#000"></div>`, { left: "0", top: "0" });
H.hudEl("cred", `<div style="font:500 22px/1.4 M;color:rgba(255,255,255,.62);text-align:center;text-shadow:0 2px 8px rgba(0,0,0,.8)">People: Microsoft Rocketbox (MIT) · Textures, props and light: Poly Haven (CC0)<br>A made-up story with made-up people</div>`, { left: "50%", top: "1760px", transform: "translateX(-50%)" });
const $ = (id) => document.getElementById(id);

// ================= timing =================
const T = {}; T.open = fr("n1", 0.55); T.flip = fr("n1", 0.86); T.pour = T.flip + 0.35;
T.cnt0 = at("n4") + 0.6; T.cnt1 = at("n5") + 0.2; T.offer = at("n5") + 1.3; T.take = at("b2") + 0.5; T.flick = fr("n6", 0.55); T.slam = at("n7") + 0.3; T.sweep = fr("n7", 0.45);
T.shop = at("n8") - 0.15; T.pourC = fr("n9", 0.18); T.glint = fr("n9", 0.72); T.mag = at("n12") + 0.2; T.drop = at("n13") + 0.55; T.later = at("n14") - 0.1;
T.kick = at("n16") + 0.6; T.rcpt = at("n17") + 0.2; T.dump = fr("n18", 0.6); T.kneel = at("n19") + 0.1; T.three = at("n20"); T.hold = fr("n20", 0.62); T.sold = at("n22"); T.leave = at("n22") + 1.0; T.out = at("n23"); T.flick2 = fr("n23", 0.55);
const pourClock = (t, a, slow = 0.5) => (t - a) * slow;   // the porch pour plays in slow motion

// ================= camera: shots (set after the people are posed, so close-ups follow faces) =================
const SHOTS = [];
const shot = (a, f) => SHOTS.push({ a, f });
const fwd = (P) => V(Math.sin(P.root.rotation.y), 0, Math.cos(P.root.rotation.y));
/** where the face points (level), from the head bone: close-ups follow the look */
const faceDir = (P) => { const d = P.faceF.clone().applyQuaternion(P.bone("Bip01 Head").getWorldQuaternion(new THREE.Quaternion())); d.y = 0; return d.lengthSq() > 1e-4 ? d.normalize() : fwd(P); };
/** a fixed move from one framing to another */
const fix = (p0, t0, f0, p1 = p0, t1 = t0, f1 = f0, dof = 0) => (k) => ({ p: p0.clone().lerp(p1, k), tg: t0.clone().lerp(t1, k), fov: lerp(f0, f1, k), dof });
/** a close-up of P's face: camera `ang` rad off his line of sight, distance d0 → d1 */
const cu = (P, ang, d0, d1, f0, f1, dy = 0, tdy = 0.03) => (k) => { const tg = headP(P).add(V(0, tdy - 0.16, 0)); const d = faceDir(P).applyAxisAngle(V(0, 1, 0), ang); const dist = 0.9 + 1.15 * lerp(d0, d1, k); const p = tg.clone().addScaledVector(d, dist); p.y += dy + 0.1; return { p, tg, fov: lerp(f0, f1, k) + 6, dof: dist }; };
/** over A's shoulder onto a point (a function of nothing) */
const ots = (A, side, tgf, f0, f1, back = 0.42) => (k) => { const h = headP(A), tg = tgf(); const d = tg.clone().sub(h); d.y = 0; d.normalize(); const sd = V(d.z, 0, -d.x).multiplyScalar(side);
  const p = h.clone().addScaledVector(d, -back + 0.05 * k).addScaledVector(sd, 0.2).add(V(0, 0.1, 0)); return { p, tg, fov: lerp(f0, f1, k), dof: p.distanceTo(tg) }; };
// --- porch ---
shot(0, fix(V(3.4, 1.0, 9.5), V(0, 2.2, 0), 40, V(1.6, 1.5, 5.4), V(0, 1.45, 0.6), 34));                                // the mansion, Leo at the door
shot(fr("n1", 0.5), cu(brock, 0.45, 1.9, 1.6, 32, 30, -0.05, -0.3));                                                      // the door opens: Brock and his bucket
shot(at("n2") - 0.2, fix(V(0.55, 0.13, 2.25), V(0, 0.35, 1.2), 36, V(0.42, 0.1, 2.0), V(0, 0.18, 1.2), 34, 1.0));        // coins hit the stone (slow)
shot(at("b1") - 0.1, cu(brock, 0.25, 0.85, 0.66, 30, 26, -0.14, -0.02));                                                  // low angle: the bully looks down                                                                 // Brock: count it
shot(at("n3"), ots(jay, -1, () => headP(leo).add(V(0, -0.25, 0)), 40, 36));                                               // over Jay's shoulder: his live feed
shot(at("j1"), cu(jay, -0.35, 0.85, 0.68, 28, 24));                                                                        // Jay laughing
shot(at("n4"), fix(V(1.3, 1.5, 3.3), V(0.0, 0.45, 1.6), 34, V(1.1, 1.2, 3.0), V(0.05, 0.4, 1.7), 30, 1.9));              // Leo down on his knees
shot(fr("n4", 0.45), fix(V(0.8, 1.05, 0.75), V(0.08, 0.22, 1.6), 42, V(0.75, 1.0, 0.8), V(0.08, 0.2, 1.6), 40, 1.35));   // Leo on his knees, hand by hand: pile → stacks
shot(at("m1"), cu(mia, 0.35, 0.85, 0.68, 28, 24));                                                                         // Mia
shot(at("n5"), cu(leo, 0.55, 0.8, 0.62, 28, 24, 0.05));                                                                    // Leo's face: 3,997
shot(at("b2"), fix(V(1.3, 1.45, 3.1), V(0, 1.15, 1.0), 34, V(1.1, 1.45, 2.8), V(0, 1.2, 1.0), 32, 2.2));                // Brock takes the box
shot(at("n6"), fix(V(3.3, 1.1, 1.5), V(0, 0.85, 1.4), 44, V(3.1, 1.05, 1.55), V(0, 0.85, 1.4), 42, 3.2));               // the toss: both of them, head to toe
shot(at("b3"), cu(brock, -0.3, 0.85, 0.66, 30, 26, -0.36, -0.04));                                                                        // there's your tip
shot(at("n7"), fix(V(0.9, 2.2, 4.2), V(0, 1.0, 0.6), 34, V(0.6, 1.8, 3.6), V(0, 0.7, 1.0), 32));                         // the slam
shot(T.sweep - 0.3, fix(V(0.6, 1.15, 1.0), V(0.45, 0.05, 1.65), 38, V(0.58, 1.0, 1.08), V(0.42, 0.05, 1.7), 34, 1.05));     // sweep into the bag
// --- shop ---
shot(T.shop, (k) => ({ p: S(-1.0, 1.7, -0.9), tg: headP(leo).add(V(0, -0.35, 0)), fov: 38, dof: 0 }));                   // back at the shop: in through the door
shot(at("c1"), cu(nico, 1.15, 1.1, 0.9, 30, 26, 0.12));                                                                   // Nico, not looking up
shot(at("n9"), fix(S(-0.9, 1.42, 1.25), S(-2.5, 1.12, 1.15), 36, S(-1.05, 1.38, 1.3), S(-2.5, 1.1, 1.1), 32, 1.5));       // the bag on the counter
shot(fr("n9", 0.62), fix(S(-2.15, 1.18, 1.32), S(-2.37, 1.06, 1.05), 30, S(-2.22, 1.13, 1.2), S(-2.37, 1.065, 1.05), 24, 0.25)); // one coin catches the light
shot(at("n10"), fix(V(SPX + 0.12, SPY + 0.22, SPZ + 0.26), V(SPX, SPY, SPZ), 34, V(SPX + 0.09, SPY + 0.17, SPZ + 0.2), V(SPX, SPY, SPZ), 32, 0.3)); // the 1943 among the brown ones
shot(at("n11"), fix(S(-2.1, 1.22, 1.45), S(-2.37, 1.06, 1.05), 34, S(-2.18, 1.17, 1.32), S(-2.37, 1.06, 1.05), 30, 0.32));  // the coin under the search card
shot(at("n12"), (k) => { const tg = mag.position.clone(); return { p: S(-3.2, 1.75, 0.4).lerp(S(-2.65, 1.35, 0.62), ease(k)), tg, fov: 36, dof: 0 }; });   // magnet off the fridge → over the coin
shot(fr("n12", 0.72), fix(S(-2.24, 1.13, 1.22), S(-2.37, 1.07, 1.05), 30, S(-2.26, 1.12, 1.18), S(-2.37, 1.07, 1.05), 28, 0.18)); // nothing sticks
shot(at("n13") + 0.35, cu(nico, 0.3, 1.6, 1.4, 36, 34, -0.1, -0.15));                                                     // Nico drops the dough
shot(at("c2"), cu(nico, 0.3, 0.8, 0.62, 28, 24));                                                                          // paid in full
shot(T.later, fix(S(-1.5, 1.5, 2.3), S(-1.65, 1.25, 0.3), 42, S(-1.55, 1.48, 2.0), S(-1.65, 1.28, 0.3), 40, 1.8));      // two days later: Nico and Leo over his phone
shot(at("n15") + 2.45, cu(nico, 0.25, 0.75, 0.65, 28, 26));                                                                // Nico: the million-dollar penny
shot(at("n16"), fix(S(-3.3, 1.6, -0.35), S(-0.4, 1.3, 4.6), 36, S(-3.2, 1.6, -0.2), S(-0.8, 1.4, 4.0), 34));               // the door kicked open
shot(at("b4"), cu(brock, 0.3, 0.8, 0.62, 28, 24));                                                                         // Brock: give it back
shot(at("n17"), (k) => { const tg = receipt.position.clone(); const p = tg.clone().add(V(0.5, 0.32, 0.3 - 0.05 * k)); return { p, tg, fov: lerp(34, 30, k), dof: p.distanceTo(tg) }; });    // the receipt slides
shot(at("b5"), cu(brock, -0.75, 1.0, 0.9, 30, 28));                                                                         // lawyer
shot(at("n18"), fix(S(2.0, 1.45, 3.7), S(-1.0, 0.9, 2.2), 50, S(1.8, 1.4, 3.5), S(-1.6, 0.8, 2.1), 48));           // the bucket at his feet
shot(at("l1"), cu(leo, 0.3, 0.8, 0.65, 28, 24));                                                                           // Leo: count it
shot(at("n19"), fix(S(-0.6, 2.4, 0.9), S(-2.1, 0.4, 2.6), 56, S(-0.7, 2.3, 1.0), S(-2.1, 0.45, 2.6), 54));     // high wide: Leo stands over Brock on his knees, the phones up
shot(at("j2"), cu(jay, 0.3, 0.8, 0.65, 28, 24));                                                                           // Jay
shot(at("n20"), fix(S(-3.1, 2.3, 0.9), S(-2.1, 0.4, 2.6), 56, S(-3.0, 2.2, 1.0), S(-2.1, 0.4, 2.6), 54));     // three hours: Brock on his knees, head to toe, among his stacks
shot(T.hold - 0.2, cu(brock, 0.25, 1.0, 0.8, 32, 28, 0.05, 0.1));                                                           // he holds it up, screaming
shot(at("n21"), cu(brock, 0.4, 0.75, 0.68, 30, 28, 0.02, 0.05));                                                         // 1982: the coin up by his face
shot(at("n22"), fix(S(0.5, 1.7, 3.0), S(-1.2, 1.2, -2.0), 36, S(1.8, 1.7, 0.2), S(3.6, 1.8, -4.8), 30, 2.4));              // new ovens → the framed receipt
shot(at("n23"), fix(S(-0.55, 1.45, 4.7), S(-1.6, 1.0, 2.6), 50, S(-0.6, 1.42, 4.6), S(-1.6, 1.0, 2.7), 48));                 // Brock walks at us, Leo behind him tosses                 // the toss at his back, both head to toe
shot(at("l2") - 0.1, cu(leo, 0.25, 0.8, 0.62, 28, 24));                                                                    // keep the change
const pickShot = (t) => { let i = 0; for (let j = 0; j < SHOTS.length; j++) if (t >= SHOTS[j].a) i = j; return { ...SHOTS[i], b: SHOTS[i + 1] ? SHOTS[i + 1].a : window.DURATION }; };
function camera(t, s) {
  const k = ease(clamp((t - s.a) / Math.max(0.5, s.b - s.a))); const c = s.f(k);
  c.p.x += Math.sin(t * 0.9) * 0.006 + Math.sin(t * 2.3) * 0.002; c.p.y += Math.sin(t * 0.7 + 1) * 0.005;   // a hand-held breath
  for (const e of [T.slam + 0.22, T.kick]) { const u = t - e; if (u > 0 && u < 0.5) { const a = 0.018 * Math.exp(-u * 9); c.p.x += Math.sin(u * 83) * a; c.p.y += Math.sin(u * 61 + 1) * a; c.tg.x += Math.sin(u * 71) * a; } }
  H.look(c.p, c.tg, c.fov);
  if (window.DBG) { const d = JSON.parse(window.DBG[0]); H.look(V(d[0], d[1], d[2]), V(d[3], d[4], d[5]), d[6]); return; }   // debug: a fixed camera
  if (c.dof) { H.bokeh.enabled = true; H.bokeh.uniforms.focus.value = c.dof; H.bokeh.uniforms.aperture.value = c.dof < 0.3 ? 0.0006 : 0.00028; H.bokeh.uniforms.maxblur.value = 0.006; }
}

// ================= lights per place =================
const porchKey = () => { H.r.toneMappingExposure = 0.78; W.scene.environment = W.ENV.night; W.scene.background = W.ENV.nightBg; W.scene.backgroundIntensity = 0.12; W.scene.environmentIntensity = 0.22; H.envK.value = 0.04;
  H.key.color.set(0xffc98a); H.key.intensity = 0.6; H.key.position.set(1.4, 3.0, 2.6); H.key.target.position.set(0, 0, 1.0); H.hemi.intensity = 0.12; Object.assign(H.key.shadow.camera, { left: -3, right: 3, top: 3, bottom: -3, near: 0.5, far: 10 }); H.key.shadow.camera.updateProjectionMatrix(); };
const shopKey = (t) => { H.r.toneMappingExposure = 0.92; W.scene.environment = W.ENV.shop; W.scene.background = null; W.scene.environmentIntensity = 0.55; H.envK.value = 0.18;
  const morning = t > at("n16") - 0.5; H.key.color.set(morning ? 0xfff0dc : 0xffe6c4); H.key.intensity = morning ? 2.3 : 1.8; H.key.position.set(W.SH.x - 0.5, 3.3, 3.4); H.key.target.position.set(W.SH.x - 1.8, 0.8, 1.2); H.hemi.intensity = 0.25;
  Object.assign(H.key.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: 0.5, far: 12 }); H.key.shadow.camera.updateProjectionMatrix(); };
const glint = new THREE.SpotLight(0xffe2b0, 0, 3, 0.12, 0.6, 1.5); W.scene.add(glint, glint.target);
const ovenSteel = []; W.shopParts.ovens.forEach((o) => o.traverse((m) => { if (m.isMesh && m.material.metalness > 0.5) { m.material = m.material.clone(); ovenSteel.push(m.material); } }));
const frameRec = W.shopParts.frame;

// ================= per frame =================
let NOW = 0;
H.frame("", async (t) => { NOW = t; if (window.DBG) console.log("FRAME", t.toFixed(2));
  const sh = pickShot(t); const inShop = t >= T.shop;
  W.PORCH.visible = !inShop; W.SHOP.visible = inShop; inShop ? shopKey(t) : porchKey();
  for (const P of Object.values(PEOPLE)) P.root.visible = false;
  for (const o of [special0, phN, held, pbox, bag, bucketA, bucketB, capM, mag, doughM, receipt, special, shiny, phJ, phM, phB, fieldA, fieldB, fieldC, stacksA, stacksB, ...flick]) o.visible = false;
  glint.intensity = 0;
  H.hudShow("blk", Math.max(win(t, T.shop - 0.5, T.shop + 0.35, 0.45, 0.35), win(t, T.later - 0.45, T.later + 0.3, 0.4, 0.3)));

  if (!inShop) {
    // ----- the porch -----
    W.door.rotation.y = t < T.open ? 0 : t < T.slam ? 1.55 * out(clamp((t - T.open) / 0.9)) : 1.55 * (1 - clamp((t - T.slam) / 0.22) ** 2);
    if (t > T.slam && t < T.slam + 0.6) W.door.rotation.y += Math.sin((t - T.slam - 0.22) * 40) * 0.02 * clamp(1 - (t - T.slam - 0.22) / 0.35);
    if (Math.abs(t - T.slam - 0.22) < 0.02) ev("slam", T.slam + 0.22);
    // Leo: knocks, holds the box, kneels to count, gets up only at the end
    const LEO0 = V(0, 0, t < at("n4") ? 2.05 : lerp(2.05, 1.8, ease(clamp((t - at("n4") - 0.3) / 0.9))));
    act(leo, t, [[0, "knock", { once: true, speed: 0.8 }], [fr("n1", 0.48), "idle"], [T.pour + 1.2, "shrug", { once: true }], [at("n4") - 0.2, "crouchIn", { once: true }], [at("n4") + 1.0, "crouchG", { speed: 1.6 }], [at("n5") - 0.2, "crouch"],
      [T.flick + 0.2, "crouch"], [at("n7") + 0.3, "crouchG", { speed: 1.2 }]], LEO0.x, LEO0.z, PI);
    if (t < at("n4")) { // the box in both hands, then on the floor by his side
      const hold = t < at("n3") + 0.4; if (hold) { pbox.position.set(LEO0.x, 0.98, LEO0.z - 0.3); pbox.rotation.set(0, 0, 0); boxGrip(leo, "L", pbox, BOX, 0.025, { under: true }); boxGrip(leo, "R", pbox, BOX, 0.025, { under: true }); }
      else pbox.position.set(-0.55, 0, 1.75);
      pbox.visible = true;
    } else if (t < T.take) { const u = ease(clamp((t - T.offer) / 0.8)); pbox.position.set(-0.55, 0, 1.75).lerp(OFFER, u); pbox.rotation.set(0, 0.2 * (1 - u), 0); pbox.visible = true; }
    if (t > T.offer - 0.3 && t < T.take + 0.3) { const r = clamp((t - T.offer + 0.3) / 0.3) * (1 - smooth(clamp((t - T.take + 0.05) / 0.3)));   // Leo cups the side edges, lets go as Brock takes it
      for (const s of ["L", "R"]) boxGrip(leo, s, pbox, BOX, 0.025, { w: r, floorY: 0 }); }
    // counting: the right hand runs from the pile to the stacks
    const cnt = t < T.cnt0 ? 0 : t < T.cnt1 ? 3997 * smooth(clamp((t - T.cnt0) / (T.cnt1 - T.cnt0))) : 3997;
    const lk = t > at("n4") + 0.6 && t < T.flick ? smooth(clamp((t - at("n4") - 0.6) / 0.8)) * (1 - smooth(clamp((t - at("n5") - 0.3) / 0.8))) : t > T.sweep - 0.5 ? smooth(clamp((t - T.sweep + 0.5) / 0.6)) : 0; lean(leo, 0.6 * lk);
    if (t > at("n4") + 1.0 && t < T.cnt1 + 0.2) { const ph = (t * 2.4) % 1, a = V(-0.02 + 0.06 * Math.sin(t * 0.9), 0.03, 1.38 - 0.05 * Math.sin(t * 1.3)), b = V(0.36, 0.05, 1.62); const p = a.clone().lerp(b, smooth(ph < 0.5 ? ph * 2 : 2 - ph * 2)); p.y += Math.sin(ph * 2 * PI) ** 2 * 0.06;
      leo.ik("R", "arm", p, V(1, 0.3, 0)); leo.ik("L", "arm", V(-0.14 + 0.03 * Math.sin(t * 3.1), 0.03, 1.42), V(-1, 0.3, 0)); grip(leo, "R", ph < 0.5 ? 0.55 : 0.1);
      if (ph > 0.03 && ph < 0.5) { held.position.copy(palm(leo, "R")).add(V(0, -0.012, 0)); held.rotation.set(0.4, t * 3, 0); held.visible = true; } }
    if (t > T.sweep - 0.3 && t < T.sweep + 3.2) { const ph = (t * 1.6) % 1; leo.ik("R", "arm", V(lerp(0.5, 0.25, ph), 0.03, lerp(1.45, 1.75, ph)), V(1, 0.3, 0)); leo.ik("L", "arm", V(lerp(0.1, 0.35, ph), 0.03, 1.5), V(-1, 0.3, 0)); }
    // cap on Leo's head
    // Brock: in the doorway with the bucket; steps out, takes the box, flicks, slams
    const bz = t < T.open ? -1.2 : t < T.take - 1.2 ? lerp(-0.6, 0.45, ease(clamp((t - T.open) / 1.3))) : t < T.slam - 1.6 ? lerp(0.45, 1.0, ease(clamp((t - T.take + 1.2) / 0.9))) : lerp(1.0, -0.8, ease(clamp((t - T.slam + 1.6) / 1.3)));
    const bYaw = t > T.slam - 1.8 ? lerp(0, PI, clamp((t - T.slam + 1.8) / 0.4)) : 0;
    act(brock, t, [[0, "idle"], [T.open, "cocky", { speed: 0.6 }], [T.pour + 1.6, "laugh"], [at("b1"), "cocky"], [at("n3") + 0.5, "laugh"], [at("b2"), "cool"], [T.take - 0.1, "take", { once: true, speed: 1.3 }], [T.take + 1.2, "cocky"], [at("b3"), "laugh"], [T.slam - 1.7, "walkF"]], 0, bz, bYaw);
    { const tip = clamp((t - T.flip) / 0.45), back = clamp((t - T.pour - 3.4) / 0.6); const ang = PI * 0.82 * ease(tip) * (1 - ease(back));
      if (t < T.pour + 4.4) { const c = V(0, 1.02, bz + 0.38); bucketA.position.copy(c); bucketA.rotation.set(ang, 0, 0); bucketA.translateY(-0.16); bucketA.updateMatrixWorld(true);
        pail(brock, "L", bucketA, V(1, 0, 0), V(1, -0.6, -0.4)); pail(brock, "R", bucketA, V(-1, 0, 0), V(-1, -0.6, -0.4)); bucketA.visible = t > T.open - 0.3; }
      else { bucketA.position.set(0.75, 0, -0.55); bucketA.rotation.set(0, 0, 0); bucketA.visible = true; } }
    if (t >= T.take - 0.45 && t < T.slam + 0.3) { const f = fwd(brock), rt = V(-f.z, 0, f.x), bp = brock.root.position;
      const reach = smooth(clamp((t - T.take + 0.45) / 0.4)), pull = ease(clamp((t - T.take) / 0.45)), oneH = ease(clamp((t - T.flick + 1.0) / 0.5));
      const chest = bp.clone().addScaledVector(f, 0.46).add(V(0, 1.02, 0)), side = bp.clone().addScaledVector(f, 0.3).addScaledVector(rt, 0.24).add(V(0, 0.98, 0));   // box to his right hand: the left one tosses, toward the camera side
      if (t >= T.take) { pbox.position.copy(OFFER.clone().lerp(chest, pull).lerp(side, oneH)); pbox.rotation.set(0, brock.root.rotation.y, 0); }
      const c = pbox.position, bc = c.clone().add(V(0, 0.03, 0)); lean(brock, 0.42 * reach * (1 - pull));
      for (let k = 0; k < 2; k++) { pbox.updateMatrixWorld(true); const cR = boxGrip(brock, "R", pbox, BOX, 0.025, { w: reach, under: true, ox: (BOX[0] - 0.06) * (1 - oneH), oz: 0.02 }) ?? 1;   // palms under it; then on one palm at his side
        const cL = oneH < 1 ? boxGrip(brock, "L", pbox, BOX, 0.025, { w: reach * (1 - oneH), under: true, ox: BOX[0] - 0.06, oz: 0.02 }) ?? 1 : 1;
        const lo = Math.min(cR, cL); if (lo >= 0) break; pbox.position.y += 0.0005 - lo; }   // a hand that cannot get under it lifts the box instead
      pbox.visible = true; }
    toss(brock, "L", t, T.flick, capW());
    // the pour (slow motion), the pile, Leo's stacks, then the sweep into the bag
    const tp = pourClock(t, T.pour); const bagP = V(0.42, 0, 1.95);
    if (t > T.pour) pile(fieldA, pourA, ordA, stacksA, V(0.28, 0, 1.5), 0.1, tp, cnt, 0, t > T.sweep ? bagP.clone().add(V(0, 0.2, 0)) : null, t - T.sweep);
    if (t > T.pour && t < T.pour + 2.5 && Math.floor(t * 30) % 3 === 0) ev("clink", t);
    special0.visible = t > T.pour + 2.6 && t < T.sweep + 0.4;
    if (t > at("n7")) { bag.position.copy(bagP); bag.rotation.y = 0.3; bag.visible = true; } else { bag.position.set(-0.5, 0, 2.3); bag.rotation.y = -0.4; bag.visible = true; }
    // three pennies flicked off the cap, then onto the stone
    if (t > T.flick - 0.7) flick.forEach((c, i) => { const t0 = T.flick + i * 0.04, u = t - t0; if (u < 0) { c.position.copy(palm(brock, "L")).add(V(0.01 * i, 0.012, 0)); c.visible = true; return; } const hit = capW().add(V(0.03 * (i - 1), 0.03, 0)), sh = brock.wpos("Bip01 L UpperArm"), from = sh.clone().addScaledVector(hit.clone().sub(sh).normalize(), 0.62);
      if (u < 0.28) { c.position.lerpVectors(from, hit, u / 0.28); c.position.y += Math.sin(u / 0.28 * PI) * 0.15; c.rotation.set(u * 40, 0, u * 25); }
      else { const v = u - 0.28, land = V(0.3 - i * 0.25, 0.0008, 2.3 + i * 0.1); c.position.lerpVectors(hit, land, clamp(v / 0.45)); c.position.y += Math.max(0, Math.sin(clamp(v / 0.45) * PI) * 0.25); c.rotation.set(v < 0.45 ? v * 30 : PI / 2 * 0 , i, 0); if (v >= 0.45) c.rotation.set(0, i, 0); }
      c.visible = true; if (Math.abs(u - 0.28) < 0.017) ev("ping", t); });
    // friends with phones up
    act(jay, t, [[0, "idle"], [T.pour + 0.6, "picture", { speed: 0.5 }], [at("j1"), "laugh"], [at("n4") + 1, "picture", { speed: 0.3, off: 1.2 }], [at("m1"), "laugh"], [at("n5"), "picture", { speed: 0.3, off: 1.2 }]], -1.0, t < T.open + 0.5 ? -1.6 : lerp(-1.0, 1.2, ease(clamp((t - T.open - 0.5) / 1.4))), 0.62);
    act(mia, t, [[0, "idle"], [T.pour + 0.9, "picture", { speed: 0.5 }], [at("m1"), "laughx"], [at("n5"), "picture", { speed: 0.3, off: 1.2 }], [at("b3"), "laugh"]], 1.1, t < T.open + 0.7 ? -1.6 : lerp(-1.0, 0.8, ease(clamp((t - T.open - 0.7) / 1.4))), -0.62);
    if (t > T.slam + 0.3) { jay.root.visible = mia.root.visible = brock.root.visible = false; }
    if (t > T.pour + 1 && t < T.slam) { holdPhone(phJ, jay); holdPhone(phM, mia); drawUI(phJ, t, CHAT1, (1.2 + Math.max(0, t - at("n3")) * 0.21).toFixed(1) + "K"); drawUI(phM, t + 1.3, CHAT1.slice().reverse(), (0.8 + Math.max(0, t - at("n3")) * 0.13).toFixed(1) + "K");
      feed(phJ, t); feed(phM, t); }
    // faces
    const pileP = () => V(0.1, 0.0, 1.45), capT = () => capW(), phJt = () => phJ.position.clone(), phMt = () => phM.position.clone();
    gaze(leo, t, [[0, () => V(0, 1.6, 0)], [T.open, HEAD(brock)], [T.pour, () => V(0, 0.3, 1.3)], [T.pour + 2.2, HEAD(brock)], [at("n3"), HEAD(jay), 0.8], [at("n4"), pileP], [at("n5") + 0.5, HEAD(brock), 0.55], [T.flick + 0.5, () => V(0.2, 0, 2.4), 0.6], [at("b3"), HEAD(brock), 0.55], [at("n7") + 0.6, pileP]]);
    gaze(brock, t, [[0, HEAD(leo)], [T.flip - 0.3, () => PO.clone().add(V(0, -0.6, 0.2)), 0.8], [T.pour + 1.6, HEAD(leo)], [at("n3"), HEAD(jay)], [at("j1") + 1.0, HEAD(leo)], [at("m1"), HEAD(mia)], [at("n5"), HEAD(leo)], [T.take - 0.2, () => pbox.position.clone()], [T.take + 1.0, HEAD(leo)], [T.flick - 0.4, capT], [at("b3"), HEAD(leo)], [at("b3") + 1.2, HEAD(jay)]]);
    gaze(jay, t, [[0, HEAD(leo)], [T.pour + 0.6, phJt, 0.7], [at("j1"), HEAD(leo), 0.6], [at("n4") + 1, phJt, 0.7], [at("m1"), HEAD(mia)], [at("n5"), phJt, 0.7]]);
    gaze(mia, t, [[0, HEAD(leo)], [T.pour + 0.9, phMt, 0.7], [at("m1"), HEAD(jay)], [at("m1") + 1.2, HEAD(leo)], [at("n5"), phMt, 0.7]]);
    face(leo, t, [[0, E.calm], [T.open + 0.3, E.neutral], [T.pour, E.shock], [at("b1") + 0.3, E.hurt], [at("n4"), E.focus], [at("n5"), E.hurt], [at("b2") + 0.6, E.hurt], [T.flick + 0.45, E.stern], [at("n7"), E.focus]]);
    face(brock, t, [[0, E.smirk], [T.pour + 0.6, E.laugh], [at("b1"), E.smirk], [at("n3") + 0.4, E.laugh], [at("b2"), E.smirk], [at("b3"), E.grin], [at("b3") + 1.0, E.laugh]], ["b1", "b2", "b3"]);
    face(jay, t, [[0, E.grin], [at("j1"), E.laugh], [at("n4"), E.grin], [at("m1"), E.laugh]], ["j1"]);
    face(mia, t, [[0, E.smirk], [at("m1"), E.laugh], [at("n5"), E.grin]], ["m1"]);
    H.hudShow("count", win(t, at("n4") + 0.8, at("b2") + 0.4, 0.4, 0.3)); $("cnt").textContent = Math.floor(cnt).toLocaleString("en-US"); $("usd").textContent = (Math.floor(cnt) / 100).toFixed(2);
  } else {
    // ----- the shop -----
    const morning = t > at("n16") - 0.5;
    ovenSteel.forEach((m) => { const nw = t > T.sold + 1.2; m.color.set(nw ? 0xdfe3e6 : 0x8d8a84); m.roughness = nw ? 0.18 : 0.45; });
    frameRec.visible = t > T.sold + 2.5;
    const LS = S(-2.5, 0, 1.55);   // Leo at the counter (customer side), night
    // Nico: at the prep table; walks to the counter when the bag is poured
    const nWalk = clamp((t - (T.pourC + 1.0)) / 2.2); const nPos = t < T.later ? S(1.5, 0, -2.95).lerp(S(-2.3, 0, 0.3), ease(nWalk)) : S(-2.0, 0, 0.3);
    act(nico, t, [[0, "table"], [T.pourC + 1.0, "walk"], [T.pourC + 3.2, "think"], [at("n12"), "idle"], [T.drop, "excited", { speed: 0.6 }], [at("c2"), "excited"], [T.later, "idle"], [at("n17"), "cool"], [at("b5"), "shrug", { once: true }], [at("n19"), "idle"], [at("n22"), "excited"]], nPos.x, nPos.z, t < T.pourC + 1.0 ? PI : nWalk < 1 && t < T.later ? yawTo(S(1.5, 0, -2.95), S(-2.3, 0, 0.3)) : 0);
    // the dough: spun over Nico's hands, then dropped
    if (t < T.later) { const hp = nico.root.position.clone().addScaledVector(fwd(nico), 0.34).add(V(0, 1.0, 0)); /* in front of him, over the counter's back edge */ if (t < T.drop) { doughM.position.copy(hp).add(V(0, t < T.pourC + 1 ? 0.03 : 0.25 + 0.03 * Math.sin(t * 9), 0)); doughM.rotation.set(0.1 * Math.sin(t * 3), t * 9, 0); }
      else { const u = t - T.drop, y0 = hp.y + 0.25; doughM.position.set(hp.x + u * 0.1, Math.max(0.006, y0 - 4.9 * u * u), hp.z + 0.05); doughM.rotation.set(Math.min(1, u * 3) * 0.0, u * 2, 0); if (Math.abs(u - Math.sqrt(y0 / 4.9)) < 0.017) ev("thud", t); }
      if (t < T.drop) { doughM.updateMatrixWorld(true); const nf = fwd(nico), nr = V(-nf.z, 0, nf.x), DSH = [{ M: doughM, cyl: [0.15, 0.16, 0.012], c: [0, -0.006, 0] }];   // flat palms under the dough
        for (const [s, sg] of [["R", 1], ["L", -1]]) { const pt = doughM.position.clone().addScaledVector(nr, 0.09 * sg).add(V(0, -0.006, 0)); grasp(nico, s, DSH, pt.addScaledVector(nf, -0.06).add(V(0, -0.03, 0)), nf, V(0, 1, 0), nr.clone().multiplyScalar(sg).add(V(0, -0.5, -0.5)), { relax: 0.12 }); } }
      doughM.visible = true; } else { doughM.position.set(W.SH.x - 1.9, 0.006, 0.45); doughM.visible = t < T.sold; }
    if (t > T.later - 0.6 && t < at("n16") - 0.3) holdPhone(phN, nico, "R");   // two days later: the stream on Nico's phone
    // Leo: walks in, pours, reads, magnet; later behind the counter; bucket; flick
    if (t < T.later) {
      const wk = clamp((t - T.shop) / 2.6); const p = S(0.3, 0, 4.4).lerp(LS, ease(wk));
      act(leo, t, [[T.shop - 1, "walk"], [T.shop + 2.6, "idle"], [at("n11"), "think"], [T.mag - 0.1, "take", { once: true }], [T.mag + 1.4, "idle"], [at("c2"), "touch", { once: true }]], p.x, p.z, wk < 1 ? yawTo(S(0.3, 0, 4.4), LS) : PI);
      // the bag: carried, then tipped over the counter
      const tip = clamp((t - T.pourC + 0.6) / 0.6); if (t < T.pourC - 0.6) hang(leo, "R", bag, 0.4, 0.012); else { bag.position.copy(S(-2.5, 1.12 + 0.18 * ease(tip), 1.12)); bag.rotation.set(-2.0 * ease(tip) * (1 - clamp((t - T.pourC - 1.6) / 0.5)), 0, 0); } bag.visible = true;
      if (t > T.pourC - 0.6 && t < T.pourC + 2.0) for (const s of ["L", "R"]) boxGrip(leo, s, bag, BAGB, 0.12, { oz: 0.05 });
      // the magnet: off the fridge door, over the coin
      const mk = clamp((t - T.mag - 0.5) / 0.4), mv = clamp((t - T.mag - 1.2) / 1.1); const MH = S(-2.72, 1.28, 1.3); if (t < T.mag + 0.5) mag.position.copy(MAG0); else if (mv <= 0) mag.position.copy(MAG0).lerp(MH, ease(mk)); else mag.position.copy(MH).lerp(S(-2.37, 1.1 + 0.01 * Math.sin(t * 5), 1.05), ease(mv)); if (t < at("c2")) lean(leo, 0.32 * ease(mv) * (1 - smooth(clamp((t - at("c2") + 0.4) / 0.4))));
      mag.rotation.set(mv > 0 ? -PI / 2 * ease(mv) : 0, PI / 2 * (1 - ease(mv)), 0); mag.visible = true; if (t > T.mag + 0.1 && t < at("c2")) { mag.updateMatrixWorld(true); const my = V(0, 1, 0).transformDirection(mag.matrixWorld), mz = V(0, 0, 1).transformDirection(mag.matrixWorld); const toSh = leo.wpos("Bip01 L UpperArm").sub(mag.position);   // pinched: palm on the face toward him, fingers up its long side
        const pz = mz.clone().multiplyScalar(-(Math.sign(toSh.dot(mz)) || 1)); grasp(leo, "L", [{ M: mag, box: [0.025, 0.0175, 0.004] }], mag.position.clone().addScaledVector(pz, -0.03).addScaledVector(my, -0.07), my, pz, V(-1, -0.4, 0), { w: smooth(clamp((t - T.mag - 0.1) / 0.4)) * (1 - smooth(clamp((t - at("c2") + 0.3) / 0.3))), relax: 0.5 }); }
    } else {
      const wb = clamp((t - (at("n18") + 0.3)) / 2.2); const bk = S(1.6, 0, 2.6).lerp(S(-1.45, 0, 2.05), ease(wb));
      const lp = t < at("n18") + 0.3 ? S(-1.3, 0, 0.3) : bk; const ly = t < at("n18") + 0.3 ? 0 : wb < 1 ? yawTo(S(1.6, 0, 2.6), S(-1.45, 0, 2.05)) : t > T.out ? -0.12 : -1.3;
      act(leo, t, [[T.later, "idle"], [at("n16"), "idle"], [at("n18") + 0.3, "walk"], [at("n18") + 2.5, "idle"], [at("l1"), "cocky"], [at("n19"), "idle"], [T.out, "cool"], [at("l2"), "idle"]], lp.x, lp.z, ly);
      if (t > at("n18")) { const dk = clamp((t - T.dump + 0.5) / 0.5); if (t < T.dump - 0.5) hang(leo, "R", bucketB, 0.51, 0.006);
        else { const c = S(-1.8, 1.05, 2.12); bucketB.position.copy(c); bucketB.rotation.set(0, 0, 0); bucketB.rotateOnWorldAxis(V(1, 0, 0), 0); bucketB.rotation.z = 2.4 * ease(dk) * (1 - clamp((t - T.dump - 1.8) / 0.6)); bucketB.translateY(-0.16);
          bucketB.updateMatrixWorld(true); pail(leo, "R", bucketB, V(0, 0, -1), V(0.3, -0.6, -1)); pail(leo, "L", bucketB, V(0, 0, 1), V(0.3, -0.6, 1)); }   // both hands on the walls at the tipping axis
        bucketB.visible = t < T.dump + 2.6; if (t >= T.dump + 2.6) { bucketB.position.set(W.SH.x - 1.2, 0, 2.5); bucketB.rotation.set(0, 0, 0); bucketB.visible = true; } }
    }
    // the counter pour (the bag) + the 1943 coin on top, its glint
    if (t > T.pourC && t < T.later) { pile(fieldC, pourC, [], stacksB, V(), 0, t - T.pourC, 0); stacksB.visible = false; }
    if (t > T.pourC + 1.0) { special.position.set(SPX, SPY + W.COIN_H * 0.6, SPZ); special.rotation.set(0.04, 0.8, 0.02); special.visible = t < T.later || t < T.sold; if (t > T.later) special.visible = false; }
    if (t > T.glint - 0.6 && t < at("n13")) { const g = clamp((t - T.glint + 0.6) / 1.6); glint.position.set(W.SH.x - 2.37 + lerp(-0.5, 0.5, g), 1.6, 1.4); glint.target.position.set(W.SH.x - 2.37, 1.06, 1.05); glint.intensity = 6 * Math.sin(clamp(g) * PI) + (t > at("n10") ? 2.5 : 0); }
    // the receipt slid across the counter
    if (t > T.rcpt && t < at("n22")) { const k = ease(clamp((t - T.rcpt) / 0.9)); receipt.position.set(W.SH.x - 2.15 + 0.0 * k, 1.051, lerp(0.75, 1.3, k)); receipt.rotation.set(-PI / 2, 0, 0.3 * (1 - k)); receipt.visible = true; if (t < T.rcpt + 1) nico.ik("R", "arm", receipt.position.clone().add(V(0.02, 0.02, -0.04)), V(1, -0.5, 0)); }
    // Brock and friends: in through the kicked door; the floor pile; counting; the 1982
    if (t > at("n16")) {
      W.shopParts.doorG.rotation.y = t < T.kick ? 0 : 1.5 * out(clamp((t - T.kick) / 0.25)) - Math.sin(clamp((t - T.kick - 0.25) / 0.6) * PI) * 0.15; if (Math.abs(t - T.kick) < 0.02) ev("kick", T.kick);
      const bw = clamp((t - T.kick - 0.2) / 1.6); const BP = S(-2.2, 0, 2.38); let bp = S(-0.2, 0, 5.4).lerp(BP, ease(bw)); if (t > T.out) bp = BP.clone().lerp(S(-0.4, 0, 5.6), ease(clamp((t - T.out) / 4.6)));
      const kneel = t > T.kneel && t < T.out;
      act(brock, t, [[0, "walkF"], [T.kick + 1.8, "angry"], [at("b4") + 1.6, "angryIdle"], [at("b5") - 0.2, "call"], [at("n18"), "angryIdle"], [at("l1"), "deny"], [T.kneel, "crouchIn", { once: true }], [T.kneel + 1.2, "crouchG", { speed: 1.5 }], [T.hold, "cheer", { once: true, speed: 0.8 }], [at("n21") + 0.6, "crouch"], [T.out, "walk", { speed: 0.72 }]],
        bp.x, bp.z, t > T.out ? yawTo(BP, S(-0.4, 0, 5.6)) : bw < 1 ? yawTo(S(-0.2, 0, 5.4), BP) : PI);
      if (t > at("b5") - 0.3 && t < at("n18") + 0.3) { // the call: phone at his right ear, his hand round it (owner v3: "why doesn't he have a hand on the phone")
        const hd = headP(brock), f = fwd(brock), rt = V(-f.z, 0, f.x), up = clamp((t - at("b5") + 0.3) / 0.45);
        const ear = hd.clone().addScaledVector(rt, 0.095).addScaledVector(f, 0.035).add(V(0, 0.02, 0)), low = brock.wpos("Bip01 R Forearm").lerp(palm(brock, "R"), 0.9);
        phB.position.copy(low.lerp(ear, ease(up))); phB.up.set(0, 1, 0); phB.lookAt(hd.x, phB.position.y, hd.z); phB.rotateX(0.35 * ease(up)); phB.visible = true; phB.updateMatrixWorld(true);
        const back = V(0, 0, -1).transformDirection(phB.matrixWorld), pu = V(0, 1, 0).transformDirection(phB.matrixWorld);
        grasp(brock, "R", PHONE(phB), phB.position.clone().addScaledVector(pu, -0.08).addScaledVector(back, 0.02), pu.clone().addScaledVector(back, -0.3), back.clone().multiplyScalar(-1), rt.clone().add(V(0, -1, 0)), { relax: 0.3 }); }
      const EXIT = S(-0.2, 0, 6.4);   // the friends walk out during the sale montage: the last toss has Leo and Brock alone, nobody in between
      const fr2 = (P, x, z, list) => { const w = clamp((t - T.kick - 0.6) / 1.8), o = ease(clamp((t - T.leave) / 2.8)); const p = S(-0.2, 0, 5.6).lerp(S(x, 0, z), ease(w)).lerp(EXIT, o); act(P, t, list, p.x, p.z, t > T.leave ? yawTo(S(x, 0, z), EXIT) : w < 1 ? yawTo(S(-0.2, 0, 5.6), S(x, 0, z)) : yawTo(S(x, 0, z), BP)); };
      if (t < T.leave + 2.8) { fr2(jay, -1.3, 2.95, [[0, "walk"], [T.kick + 2.4, "picture", { speed: 0.4 }], [at("j2"), "laugh"], [at("n20"), "picture", { speed: 0.3, off: 1.2 }], [at("n21") + 0.5, "laughx"], [T.leave, "walk"]]);
        fr2(mia, -3.05, 2.95, [[0, "walk"], [T.kick + 2.6, "picture", { speed: 0.4 }], [at("n21") + 0.5, "laughx"], [T.leave, "walk"]]);
        if (t > T.kick + 2.4 && t < T.leave) { holdPhone(phJ, jay); holdPhone(phM, mia); drawUI(phJ, t, CHAT2, (1.1 + clamp((t - at("n19")) / (T.hold - at("n19"))) * 0.9).toFixed(1) + "M", "rich boy counts pennies"); drawUI(phM, t + 2, CHAT2.slice().reverse(), "2.0M"); feed(phJ, t); feed(phM, t); } }
      // the floor pile at his feet, then his stacks
      const bc = t < T.kneel + 1.4 ? 0 : t < T.hold ? 2400 * smooth(clamp((t - T.kneel - 1.4) / (T.hold - T.kneel - 1.4))) : 2400;
      if (t > T.dump - 0.3) pile(fieldB, pourB, ordB, stacksA, S(-2.65, 0, 2.05), -0.2, t - T.dump + 0.3, t < at("n22") ? bc : 2400);
      if (kneel && t > T.kneel + 1.4 && t < T.hold) { const ph = (t * 2.6) % 1, a = S(-2.0, 0.03, 1.95), b = S(-2.45, 0.05, 2.15); const p = a.clone().lerp(b, smooth(ph < 0.5 ? ph * 2 : 2 - ph * 2)); p.y += Math.sin(ph * 2 * PI) ** 2 * 0.06; brock.ik("L", "arm", p, V(-1, 0.3, 0)); grip(brock, "L", ph < 0.5 ? 0.55 : 0.1);
        if (ph > 0.03 && ph < 0.5) { held.position.copy(palm(brock, "L")).add(V(0, -0.012, 0)); held.rotation.set(0.4, t * 3, 0); held.visible = true; } }
      // the shiny one, held up to the camera
      if (t > T.hold - 0.3 && t < T.out) { const hp = palm(brock, "R"); shiny.position.copy(hp).add(V(0, 0.035, 0.02)); shiny.rotation.set(PI / 2, 0, 0); shiny.visible = true;
        if (t > at("n21") - 0.3) { brock.ik("R", "arm", S(-2.1, 1.45, 2.02), V(1, -0.5, 0)); shiny.position.set(W.SH.x - 2.1, 1.47, 1.99); shiny.quaternion.setFromUnitVectors(V(0, 1, 0), fwd(brock).applyAxisAngle(V(0, 1, 0), 0.3)); } }
    }
    if (t > at("n18")) {   // after Brock is posed: Leo's toss aims at his back
      // three pennies at Brock's back
      if (brock.root.visible) toss(leo, "R", t, T.flick2, brock.wpos("Bip01 Spine2"));
      if (t > T.flick2 - 0.7) flick.forEach((c, i) => { const u = t - T.flick2 - i * 0.05, sh = leo.wpos("Bip01 R UpperArm"); const to = brock.root.visible ? brock.wpos("Bip01 Spine2") : S(-0.6, 1.2, 4.0); const from = u < 0 ? palm(leo, "R").add(V(0.01 * i, 0.012, 0)) : sh.clone().addScaledVector(to.clone().sub(sh).normalize(), 0.62); if (u < 0) { c.position.copy(from); c.visible = true; return; }
        if (u < 0.35) { c.position.lerpVectors(from, to, u / 0.35); c.position.y += Math.sin(u / 0.35 * PI) * 0.2; c.rotation.set(u * 40, 0, u * 20); } else { const v = Math.min(u - 0.35, 0.5); c.position.copy(to).add(V(0.05 * i, -to.y * (v / 0.5) ** 2 + 0.0008, -0.15 * v)); c.rotation.set(0, i, 0); }
        c.visible = true; if (Math.abs(u - 0.35) < 0.017) ev("ping", t); });
    }
    // faces
    const coinT = () => S(-2.37, 1.06, 1.05);
    gaze(leo, t, [[T.shop, HEAD(nico), 0.6], [at("n9"), coinT], [at("n12"), () => MAG0.clone()], [T.mag + 1.0, coinT], [at("n13") + 0.3, HEAD(nico)], [T.later - 0.4, () => phN.position.clone(), 0.8], [at("n16"), HEAD(brock)], [at("n17"), () => receipt.position.clone()], [at("b5"), HEAD(brock)],
      [at("n18") + 0.3, null], [T.dump - 0.6, () => S(-1.95, 0, 1.95)], [at("l1"), HEAD(brock)], [at("n19"), HEAD(brock, -0.1)], [T.out, HEAD(brock)], [at("l2"), HEAD(nico), 0.7]]);
    gaze(nico, t, [[0, () => doughM.position.clone()], [T.pourC + 1.0, null], [T.pourC + 3.0, coinT], [T.drop - 0.3, coinT, 0.6], [at("c2"), HEAD(leo)], [T.later - 0.4, () => phN.position.clone(), 0.8], [at("n16"), HEAD(brock)], [at("n17"), () => receipt.position.clone()], [at("n17") + 1.2, HEAD(brock)], [at("n22"), HEAD(leo)]]);
    gaze(brock, t, [[0, HEAD(leo)], [at("b4"), HEAD(leo)], [at("n17"), () => receipt.position.clone()], [at("b5"), HEAD(nico), 0], [at("n18") + 0.5, HEAD(leo)], [T.dump - 0.2, () => S(-1.95, 0, 1.95)], [at("l1"), HEAD(leo)],
      [T.kneel + 0.6, () => S(-2.1, 0, 2.0)], [T.hold - 0.3, HEAD(jay)], [at("n21") + 0.6, () => shiny.position.clone()], [T.out, null]]);
    gaze(jay, t, [[0, HEAD(brock)], [T.kick + 2.4, () => phJ.position.clone(), 0.7], [at("j2"), HEAD(brock, -0.2)], [at("n20"), () => phJ.position.clone(), 0.7]]);
    gaze(mia, t, [[0, HEAD(brock)], [T.kick + 2.6, () => phM.position.clone(), 0.7], [at("n21") + 0.5, HEAD(brock, -0.2)]]);
    face(leo, t, [[0, E.hurt], [at("c1"), E.stern], [T.glint - 0.3, E.focus], [at("n10"), E.shock], [at("n11"), E.focus], [at("n13"), E.shock], [at("c2"), E.grin], [T.later, E.calm], [at("n16"), E.stern], [at("n17"), E.smirk], [at("l1"), E.smirk], [at("n19"), E.calm], [at("n21"), E.laugh], [T.out, E.smirk], [at("l2"), E.grin]], ["l1", "l2"]);
    face(nico, t, [[0, E.stern], [at("n12"), E.focus], [T.drop - 0.2, E.shock], [at("c2"), E.laugh], [at("c2") + 1.2, E.grin], [T.later, E.calm], [at("n15") + 1.5, E.shock], [at("n16"), E.stern], [at("n17"), E.smirk], [at("n22"), E.grin]], ["c1", "c2"]);
    face(brock, t, [[0, E.angry], [at("b5") + 1.4, E.angry], [at("l1"), E.stern], [T.kneel, E.focus], [T.hold - 0.3, E.scream], [at("n21") + 0.4, E.shock], [at("n21") + 1.2, E.hurt], [T.out, E.hurt]], ["b4", "b5"]);
    face(jay, t, [[0, E.grin], [at("j2"), E.laugh], [at("n20"), E.grin], [at("n21") + 0.5, E.laugh]], ["j2"]);
    face(mia, t, [[0, E.grin], [at("n21") + 0.5, E.laugh]]);
    // phones on screen
    H.hudShow("search", win(t, at("n11") + 0.3, end("n11") + 0.2, 0.35, 0.3)); $("q").textContent = "1943 copper penny".slice(0, Math.floor(clamp((t - at("n11") - 0.4) / 1.0) * 17));
    H.hudShow("post", win(t, at("n14") + 1.5, at("n15") + 2.4, 0.35, 0.3));
    { const pz = clamp((t - at("n15") - 0.15) / 0.7), fi = pz > 0 ? 17 : 3 + (Math.floor((t - at("n14")) * 12) % 21);   // the stream plays (12 fps), then pauses at 2:14 and zooms on the coin
      $("vclip").style.backgroundPosition = `${(fi % 6) * 20}% ${Math.floor(fi / 6) * (100 / 3)}%`; $("vclip").style.transform = `scale(${1 + 1.6 * ease(pz)})`;
      $("vring").style.opacity = clamp((t - at("n15") - 0.8) / 0.3); $("vring").style.transform = `scale(${1 + 0.25 * Math.max(0, 1 - (t - at("n15") - 0.8) / 0.3)})`; $("vpause").style.opacity = pz > 0 ? 1 : 0; $("vbar").style.width = (pz > 0 ? 40.5 : 38 + ((t - at("n14")) % 1.75)) + "%"; } $("views").textContent = (Math.min(6.2, 0.4 + clamp((t - T.later) / 2.6) * 5.8)).toFixed(1) + "M";
    $("topc").style.background = t > at("n15") - 0.1 ? "rgba(108,204,255,.14)" : "transparent";
    H.hudShow("send", win(t, T.sold + 0.1, fr("n22", 0.55), 0.35, 0.3)); { const k = clamp((t - T.sold - 0.5) / 1.8); $("sbar").style.width = k * 100 + "%"; $("stx").textContent = k < 1 ? `Sending… ${Math.round(k * 24)} / 24` : "Delivered ✓"; $("sold").style.opacity = clamp((t - T.sold - 2.6) / 0.4); }
  }
  H.title(t, T.later + 0.1, T.later + 2.2, "", "Two days later", 1560);
  H.title(t, at("n16"), at("n16") + 1.8, "", "The next morning", 1560);
  H.title(t, at("n20") + 0.1, at("n20") + 2.0, "", "Three hours later", 1560);
  H.hudShow("cred", win(t, window.DURATION - 4.2, window.DURATION + 1, 0.6, 0.1));
  wearPrints(leo); if (leo.root.visible) { wearCap(leo, capM); capM.visible = true; }   // last: after every look-at has turned the head
  if (window.DBG && window.LOGPOS) console.log("POS", t.toFixed(2), JSON.stringify(Object.fromEntries(Object.entries(PEOPLE).map(([k, P]) => [k, [P.root.visible, ...P.wpos("Bip01 Pelvis").toArray().map((v) => +v.toFixed(2)), ...P.root.position.toArray().map((v) => +v.toFixed(2))]]))));
  camera(t, sh);
});
await H.ready();
