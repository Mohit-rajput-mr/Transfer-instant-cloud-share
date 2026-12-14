// KEEP THE CHANGE — a delivery guy is paid $40 in 4,000 pennies to humiliate him on a live stream; one of them is a 1943 copper cent.
// Facts: 1943 US cents were struck in zinc-coated steel (copper went to the war); a few were struck on leftover bronze blanks by
// mistake; one sold for about $1.7 million (2010). Steel sticks to a magnet, bronze does not. 1982 is when the cent changed
// from 95% copper to copper-plated zinc: a shiny 1982 cent is worth one cent. Every name, face, place and line here is our own.
window.NOENDCARD = true;
import { THREE, H } from "./kit/hd.js";
import * as W from "./world.js";
import { loadAvatar } from "./kit/humans.js";
import { grasp, orientHand } from "./grasp.js";
const { V, clamp, lerp, out, ease, win, prog, at, end, fr } = H;
const PI = Math.PI, S = (x, y, z) => V(W.SH.x + x, y, z);   // shop coordinates
const EVENTS = (window.EVENTS = []); const ev = (k, t) => EVENTS.push({ k, t });
const smooth = (x) => x * x * (3 - 2 * x);
const mj = (x) => x * x * x * (10 - 15 * x + 6 * x * x);   // minimum-jerk (bell-shaped speed): how hands and bodies move between two rests
/** distance walked along a straight move p0→p1 over [t0, t0+d] with easing e, as a function of time (for act's dist) */
const pathD = (p0, p1, t0, d, e = mj) => (tt) => p0.distanceTo(p1) * e(Math.min(1, Math.max(0, (tt - t0) / d)));
/** a walk along a polyline (floor points), started at t0 at `v` m/s average with a minimum-jerk start and stop. R(t) → { p, yaw, d, on }:
 *  d = metres walked (act's dist: the stride matches the travel), yaw = the heading a little ahead (turns happen while walking, not on the spot) */
function route(pts, t0, v = 1.1) { const L = [0]; for (let i = 1; i < pts.length; i++) L.push(L[i - 1] + pts[i].distanceTo(pts[i - 1])); const tot = L[L.length - 1], dur = Math.max(0.6, (tot / v) * 1.25);
  const at_ = (d) => { d = Math.max(0, Math.min(tot, d)); let i = 1; while (i < L.length - 1 && L[i] < d) i++; const k = (d - L[i - 1]) / Math.max(1e-6, L[i] - L[i - 1]); return pts[i - 1].clone().lerp(pts[i], k); };
  const R = (t) => { const d = tot * mj(Math.min(1, Math.max(0, (t - t0) / dur))); const p = at_(d), a = at_(d - 0.25), b = at_(d + 0.25); const dir = b.clone().sub(a); return { p, d, yaw: dir.lengthSq() > 1e-6 ? Math.atan2(dir.x, dir.z) : Math.atan2(pts[pts.length - 1].x - pts[0].x, pts[pts.length - 1].z - pts[0].z), on: t > t0 && t < t0 + dur }; };
  R.t0 = t0; R.t1 = t0 + dur; R.dist = (t) => R(t).d; return R; }
/** turn smoothly from yaw a to yaw b over [t0, t0+d] (shortest way) */
const turn = (a, b, t, t0, d = 0.6) => { let df = ((b - a + PI * 3) % (PI * 2)) - PI; return a + df * smooth(clamp((t - t0) / d)); };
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
const leo = await person("rb-leo", false, ["idle", "breathe", "crouchIn", "crouch", "crouchG", "crouchOut", "walk", "knock", "take", "shrug", "cool", "think", "touch", "cocky", "excited", "cheer"]);
const brock = await person("rb-brock", false, ["idle", "angry", "angry2", "angryIdle", "cocky", "cool", "laugh", "take", "walk", "walkF", "crouchIn", "crouch", "crouchG", "cheer", "call", "deny", "nervous"]);
const jay = await person("rb-jay", false, ["idle", "picture", "laugh", "laughx", "text", "walk"]);
const mia = await person("rb-mia", true, ["idle", "picture", "laugh", "laughx", "text", "walk"]);
const PEOPLE = { leo, brock, jay, mia };   // no boss on screen (owner 2026-12-14): Leo finds it, sells it, plants the fake
for (const P of [leo, jay]) if (P.mats.opacity) P.mats.opacity.visible = false;   // their hair cards: Jay's curls drew as flat plates, Leo's poked through his cap; the painted scalp reads as a short cut
// the saleroom (that morning): the auctioneer and three bidders with paddles
const auc = await person("rb-businessmale01", false, ["idle", "excited"]);
const bidders = [await person("rb-businessmale02", false, ["idle"]), await person("rb-female01", true, ["idle"]), await person("rb-female04", true, ["idle"])];
const EXTRA = [auc, ...bidders];
for (const P of Object.values(PEOPLE)) for (const n of ["walk", "walkF"]) if (P.cl[n]) P.cycleSpeed(P.cl[n]);   // measured once: the speed each walk cycle's feet travel

/** act: a list of [t0, clip, {once, speed, off}] — the latest started plays, crossfading from the one before (0.4 s) */
function act(P, t, list, x, z, yaw, y = 0) {
  P.root.visible = true; P.root.position.set(x, y, z); P.root.rotation.set(0, yaw, 0); P.root.updateMatrixWorld(true);
  let i = 0; for (let j = 0; j < list.length; j++) if (t >= list[j][0]) i = j;
  const lt = (e) => { const c = P.cl[e[1]]; const o = e[2] || {}; let u = o.dist ? (o.dist(t) - o.dist(e[0])) / P.cycleSpeed(c) + (o.off || 0) : (t - e[0]) * (o.speed || 1) + (o.off || 0); /* dist: metres walked → clip time (stride matches travel: no foot sliding) */ if (o.back) u = c.dur * 20 - u; /* back: the walk played in reverse (stepping backwards) */ if (o.once) u = Math.min(u, c.dur - 0.02); return Math.max(0, u); };
  const cur = list[i], k = i > 0 ? smooth(clamp((t - cur[0]) / (cur[2]?.blend || 0.4))) : 1;
  P.play(k < 1 ? [[P.cl[list[i - 1][1]], lt(list[i - 1]), 1 - k], [P.cl[cur[1]], lt(cur), k]] : [[P.cl[cur[1]], lt(cur), 1]]);
  P.ground(FLOOR, { plant: true, tilt: 0 });   // the lowest foot (or knee-down toe) on the floor: no crouching in the air (owner v3)
}
const FLOOR = () => 0;
/** an overhand toss with one arm: hand back by the ear, snapped forward at `tr` toward `aim`, then back to the mocap pose */
function toss(P, s, t, tr, aim, reps = 1, gap = 0.32) {   // a flick: hand cocked in front of the chest (coins between thumb and fingers), snapped out toward `aim` at tr (then reps-1 more wrist snaps)
  const w = smooth(clamp((t - tr + 0.7) / 0.35)) * (1 - smooth(clamp((t - tr - (reps - 1) * gap - 0.45) / 0.4))); if (w <= 0) return;
  const sh = P.wpos(`Bip01 ${s} UpperArm`), f = fwd(P), rt = V(-f.z, 0, f.x).multiplyScalar(s === "R" ? 1 : -1);
  const toA = aim.clone().sub(sh); toA.y = Math.max(-0.5, Math.min(0.35, toA.y / Math.max(0.3, toA.length()))) * 1; toA.normalize();
  const fa = toA.clone().setY(0).normalize(); if (fa.dot(f) < 0.2) fa.copy(f);   // never across or behind the body
  const COCK = sh.clone().addScaledVector(f, 0.24).addScaledVector(rt, -0.04).add(V(0, -0.2, 0)), REL = sh.clone().addScaledVector(fa, 0.38).addScaledVector(rt, 0.03).add(V(0, 0.5 * toA.y - 0.08, 0));
  const u = t - tr; let key = u < -0.12 ? COCK : u < 0 ? COCK.clone().lerp(REL, ease(clamp((u + 0.12) / 0.12))) : REL.clone().add(V(0, -0.06 * clamp(u / 0.3), 0));
  if (u > 0 && u < (reps - 1) * gap + 0.05) { const ph = (u % gap) / gap, n = Math.floor(u / gap); if (n < reps - 1) key.addScaledVector(fa, -0.09 * Math.sin(clamp((ph - 0.2) / 0.8) * PI) ** 2); }   // cock back, snap
  P.ik(s, "arm", palm(P, s).lerp(key, w), rt.clone().add(V(0, -0.9, 0)).addScaledVector(f, -0.35)); grip(P, s, u < 0 ? 0.55 : 0.1); }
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
const CAP = { y: 0.105, z: 0.0, tilt: -0.17, s: 1.17 };   // down on the skull: the band sits just above the ears (v7 sat on the crown with hair showing under it)
/** lean the upper body forward (rad) about the person's own left-right axis */
function lean(P, a) { if (!a) return; const sp = P.bone("Bip01 Spine1"); const ax = V(1, 0, 0).applyQuaternion(P.root.quaternion); const wq = sp.getWorldQuaternion(new THREE.Quaternion());
  const q = new THREE.Quaternion().setFromAxisAngle(ax, a).multiply(wq); const pq = sp.parent.getWorldQuaternion(new THREE.Quaternion()).invert(); sp.quaternion.copy(pq.multiply(q)); sp.updateMatrixWorld(true); }
wearCap(leo, new THREE.Object3D());

// gaze: the head turns to what the person looks at (eyes lead with the ARKit look shapes). The face's forward axis in head-bone space
// comes from the reference pose (standing, yaw 0, facing +z).
for (const P of [...Object.values(PEOPLE), ...EXTRA]) { P.root.position.set(0, 0, 0); P.root.rotation.set(0, 0, 0); P.root.updateMatrixWorld(true); P.play([[P.cl.idle, 0, 1]]);
  P.faceF = V(0, 0, 1).applyQuaternion(P.bone("Bip01 Head").getWorldQuaternion(new THREE.Quaternion()).invert()); P.pelvY = P.wpos("Bip01 Pelvis").y; }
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
const printF = add(W.shirtPrint([["Crust", "italic 900 150px Georgia", "#e8382f", 0.55], ["PIZZA · DELIVERY", "800 52px Arial", "#f2e6c8", 0.78]], 0.23, 0.19)), printB = add(W.shirtPrint([["DELIVERY", "900 96px Arial", "#f2e6c8", 0.55], ["Crust PIZZA", "italic 800 70px Georgia", "#e8382f", 0.92]], 0.24, 0.12));
/** the print is part of the shirt: a patch of the body's own surface (found by casting rays at the chest / back in the standing pose),
 *  carrying the skin weights of the cloth under it, bound to the same skeleton: it bends and folds exactly as the shirt does (owner v6:
 *  "the print looks like it sticks out of the shirt"). 1.6 mm off the cloth + polygon offset, so it reads as ink, not a sticker. */
function skinPrint(P, mat, w, h, dy, back) {
  const r0 = P.root.rotation.y, p0 = P.root.position.clone(); P.root.position.set(0, 0, 0); P.root.rotation.set(0, 0, 0); P.root.updateMatrixWorld(true); P.play([[P.cl.idle, 0, 1]]); P.root.updateMatrixWorld(true);
  const bodies = []; P.root.traverse((o) => { if (o.isSkinnedMesh) { o.computeBoundingSphere(); bodies.push(o); } });
  const c = P.bone("Bip01 Spine2").getWorldPosition(V()).add(V(0, dy, 0)), rc = new THREE.Raycaster(), N = 24, M = 16, pos = [], uv = [], si = [], sw = [], ok = [];
  const m4 = new THREE.Matrix4(), acc = new THREE.Matrix4(), bm = new THREE.Matrix4();
  for (let j = 0; j <= M; j++) for (let i = 0; i <= N; i++) {
    const x = (i / N - 0.5) * w, y = (0.5 - j / M) * h, o = V(c.x + x, c.y + y, c.z + (back ? -0.6 : 0.6)); rc.set(o, V(0, 0, back ? 1 : -1));
    const hit = rc.intersectObjects(bodies, false)[0]; if (!hit) { pos.push(0, 0, 0); uv.push(0, 0); si.push(0, 0, 0, 0); sw.push(1, 0, 0, 0); ok.push(false); continue; }
    const m = hit.object, g = m.geometry, a = hit.face.a; const idx = [0, 1, 2, 3].map((k) => g.attributes.skinIndex.getComponent(a, k)), wt = [0, 1, 2, 3].map((k) => g.attributes.skinWeight.getComponent(a, k));
    acc.set(0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0); for (let k = 0; k < 4; k++) if (wt[k]) { m4.multiplyMatrices(m.skeleton.bones[idx[k]].matrixWorld, m.skeleton.boneInverses[idx[k]]); for (let e = 0; e < 16; e++) acc.elements[e] += m4.elements[e] * wt[k]; }
    // world = meshMW · bindInv · acc · bind · v  →  v = bind⁻¹ · acc⁻¹ · bindInv⁻¹(=bind) · meshMW⁻¹ · world
    const pw = hit.point.clone().add(V(0, 0, back ? -0.0016 : 0.0016)); const v = pw.applyMatrix4(bm.copy(m.matrixWorld).invert()).applyMatrix4(m.bindMatrix).applyMatrix4(acc.clone().invert()).applyMatrix4(m.bindMatrixInverse);
    pos.push(v.x, v.y, v.z); uv.push(back ? 1 - i / N : i / N, 1 - j / M); si.push(...idx); sw.push(...wt); ok.push(m); }
  const index = []; for (let j = 0; j < M; j++) for (let i = 0; i < N; i++) { const a = j * (N + 1) + i, b = a + 1, cc = a + N + 1, d = cc + 1; if (ok[a] && ok[b] && ok[cc] && ok[d]) { if (back) index.push(a, b, cc, b, d, cc); else index.push(a, cc, b, b, cc, d); } }
  const body = ok.find((x) => x); P.root.position.copy(p0); P.root.rotation.y = r0; P.root.updateMatrixWorld(true); if (!body) return null;
  const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  geo.setAttribute("skinIndex", new THREE.Uint16BufferAttribute(si, 4)); geo.setAttribute("skinWeight", new THREE.Float32BufferAttribute(sw, 4)); geo.setIndex(index); geo.computeVertexNormals();
  const sm = new THREE.SkinnedMesh(geo, mat); sm.bindMode = body.bindMode; body.parent.add(sm); sm.position.copy(body.position); sm.quaternion.copy(body.quaternion); sm.scale.copy(body.scale); sm.bind(body.skeleton, body.bindMatrix); sm.frustumCulled = false; sm.renderOrder = 2; return sm; }
const inkF = printF.material.clone(), inkB = printB.material.clone(); for (const m of [inkF, inkB]) { m.polygonOffset = true; m.polygonOffsetFactor = -4; m.depthWrite = false; m.transparent = true; m.side = THREE.FrontSide; m.roughness = 0.95; }
let PRINTS = null;
function wearPrints(P) { if (!PRINTS) PRINTS = [skinPrint(P, inkF, 0.23, 0.19, PRINT.fy, false), skinPrint(P, inkB, 0.24, 0.12, PRINT.by, true)]; printF.visible = printB.visible = false; }
const PRINT = { fy: -0.04, fz: 0.178, by: 0.02, bz: -0.125 };
wearPrints(leo);   // built once, in the standing pose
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
  const wr = ph.position.clone().addScaledVector(away, -0.085).addScaledVector(zw, -0.02).addScaledVector(yw, -0.035);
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
/** finger k of hand s curled by c (rad over the chain, 45/33/27 %), from the rest pose */
const FSPL = [0.45, 0.33, 0.27];
let CAMP = null; const CAMD = (pt) => (CAMP ? CAMP.clone().sub(pt).normalize() : V(0, 0, 1));   // toward the camera of this frame's shot
function curlF(P, s, k, c) { for (let j = 0; j < 3; j++) { const b = P.bones[`Bip01 ${s} Finger${k}${j ? j : ""}`]; if (!b) continue; b.quaternion.copy(P.restQ[`Bip01 ${s} Finger${k}${j ? j : ""}`]); b.rotateZ(c * FSPL[j]); } P.bones[`Bip01 ${s} Hand`].updateMatrixWorld(true); }
/** a closed fist at `wr` (wrist), fingers along f, palm toward p; w blends from the mocap arm (rest of the clip) */
function fistAt(P, s, wr, f, p, w, pole) { const hb = P.bones[`Bip01 ${s} Hand`], q0 = hb.getWorldQuaternion(new THREE.Quaternion());
  P.ik(s, "arm", P.wpos(`Bip01 ${s} Hand`).lerp(wr, w), pole); orientHand(P, s, f, p); const q1 = hb.getWorldQuaternion(new THREE.Quaternion());
  const wq = q0.slerp(q1, w); hb.quaternion.copy(hb.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(wq)); hb.updateMatrixWorld(true);
  for (const k of [1, 2, 3, 4]) curlF(P, s, k, 2.5 * w); curlF(P, s, 0, 1.1 * w); }
const tipP = (P, s, k) => { const a = P.wpos(`Bip01 ${s} Finger${k}1`), b = P.wpos(`Bip01 ${s} Finger${k}2`); return b.clone().addScaledVector(b.clone().sub(a).normalize(), 0.011); };
/** a coin gripped by its rim between the thumb and index pads (the pads on its two faces, the other fingers folded), turned so that
 *  its face looks along `show` (toward the camera); fingers point along `fdir`. open (0..1) lets go */
const PINCH = {};
function pinchCoin(P, s, coin, show, fdir, open = 0) {
  for (const k of [2, 3, 4]) curlF(P, s, k, 1.5 * (1 - open) + 0.4 * open);
  const key = P.root.name + s; if (!PINCH[key]) { let best = null; for (let i = 0; i <= 12; i++) for (let j = 0; j <= 12; j++) { const c0 = -0.4 + 1.8 * i / 12, c1 = 0.2 + 2.0 * j / 12; curlF(P, s, 0, c0); curlF(P, s, 1, c1);
      const e = Math.abs(tipP(P, s, 0).distanceTo(tipP(P, s, 1)) - 0.016) + 0.004 * c1 + 0.002 * Math.abs(c0 - 0.5); if (!best || e < best[0]) best = [e, c0, c1]; } PINCH[key] = best; }
  const [, c0, c1] = PINCH[key]; curlF(P, s, 0, c0 * (1 - open * 0.7)); curlF(P, s, 1, c1 * (1 - open * 0.6));
  // roll the hand about its finger axis until the thumb→index line looks at the camera
  const fd = fdir.clone().normalize(), b0 = Math.abs(fd.y) < 0.9 ? V(0, 1, 0) : V(1, 0, 0), e1 = b0.clone().addScaledVector(fd, -b0.dot(fd)).normalize(), e2 = fd.clone().cross(e1);
  let best = null; for (let i = 0; i < 24; i++) { const a = (i / 24) * PI * 2, pd = e1.clone().multiplyScalar(Math.cos(a)).addScaledVector(e2, Math.sin(a)); orientHand(P, s, fd, pd); const ax = tipP(P, s, 1).sub(tipP(P, s, 0)).normalize(); const sc = Math.abs(ax.dot(show)); if (!best || sc > best[0]) best = [sc, pd]; }
  orientHand(P, s, fd, best[1]); if (open > 0) return;
  const a = tipP(P, s, 0), b = tipP(P, s, 1), m = a.clone().lerp(b, 0.5), ax = b.clone().sub(a).normalize(); const n = ax.dot(show) > 0 ? ax.clone() : ax.clone().negate();
  const w = fd.clone().addScaledVector(n, -fd.dot(n)).normalize();   // out past the fingertips
  coin.position.copy(m).addScaledVector(w, W.COIN_R * 0.8); coin.quaternion.setFromUnitVectors(V(0, 1, 0), n); coin.visible = true; }
// the glint on the shiny coin: a soft star, additive
const glintS = new THREE.Sprite(new THREE.SpriteMaterial({ map: W.canvasTex(256, 256, (g, w, h) => { const r = g.createRadialGradient(128, 128, 0, 128, 128, 128); r.addColorStop(0, "rgba(255,250,235,1)"); r.addColorStop(0.08, "rgba(255,225,170,.85)"); r.addColorStop(0.3, "rgba(255,170,90,.18)"); r.addColorStop(1, "rgba(255,150,60,0)"); g.fillStyle = r; g.fillRect(0, 0, w, h);
  g.globalCompositeOperation = "lighter"; for (const [a, l] of [[0, 128], [Math.PI / 2, 128], [Math.PI / 4, 70], [-Math.PI / 4, 70]]) { g.save(); g.translate(128, 128); g.rotate(a); const lg = g.createLinearGradient(-l, 0, l, 0); lg.addColorStop(0, "rgba(255,230,180,0)"); lg.addColorStop(0.5, "rgba(255,245,220,.95)"); lg.addColorStop(1, "rgba(255,230,180,0)"); g.fillStyle = lg; g.fillRect(-l, -2.5, 2 * l, 5); g.restore(); } }), blending: THREE.AdditiveBlending, depthTest: false, transparent: true, toneMapped: false }));
W.scene.add(glintS); glintS.visible = false; glintS.renderOrder = 10;
function sparkle(c, t, a) { if (a <= 0.01) return; glintS.position.copy(c.position); const tw = 0.75 + 0.25 * Math.sin(t * 23) * Math.sin(t * 7.3); glintS.material.opacity = Math.min(1, a * tw); glintS.material.rotation = t * 0.6; glintS.scale.setScalar(0.05 + 0.07 * a); glintS.visible = true; }
// the bucket's load of pennies (a top layer of real coins over a copper bed): shown while it is full
const fillB = new THREE.Group(); { const bed = new THREE.Mesh(new THREE.CircleGeometry(0.171, 48), new THREE.MeshStandardMaterial({ color: 0x4a2a1a, metalness: 0.55, roughness: 0.5 })); bed.rotation.x = -Math.PI / 2; bed.position.y = 0.268; fillB.add(bed);
  let sd = 7; const rnd = () => ((sd = (sd * 16807) % 2147483647) / 2147483647); for (let i = 0; i < 150; i++) { const r = 0.158 * Math.sqrt(rnd()), a = rnd() * 7, c = W.coinMesh(W.COINM.brown); c.position.set(r * Math.cos(a), 0.2695 + rnd() * 0.0035, r * Math.sin(a)); c.rotation.set((rnd() - 0.5) * 0.35, rnd() * 7, (rnd() - 0.5) * 0.35); fillB.add(c); } }
fillB.visible = false; bucketB.add(fillB);
const fillA = fillB.clone(); bucketA.add(fillA); fillA.visible = false;   // Brock's bucket is full too, until he pours it
const flGl = [0, 1, 2].map(() => { const g = new THREE.Sprite(glintS.material.clone()); g.renderOrder = 10; g.visible = false; W.scene.add(g); return g; });   // a glint on each flicked penny
let CAPHIT = 0;
const paddles = [214, 88, 131].map((n) => add(W.paddle(n)));
const scaleK = add(W.kitchenScale()); const clip = add(W.paperClip());   // the cap jolts when a penny pings off it
/** a carried object hanging from a bar handle on top (bucket bail, bag strap): put it under the hand, then close the fingers round the bar */
function hang(P, s, obj, topY, r, w = 1) {
  const pf = fwd(P), hp = palm(P, s); obj.position.copy(hp).add(V(0, -topY - r + 0.08, 0));   // the wrist sits above the palm point: lift the load so the arm is not over-stretched
  obj.rotation.set(0, P.root.rotation.y - Math.PI / 2, 0); obj.updateMatrixWorld(true);
  const bar = V(1, 0, 0).transformDirection(obj.matrixWorld), rt = V(-pf.z, 0, pf.x).multiplyScalar(s === "R" ? 1 : -1), inw = bar.clone().cross(V(0, 1, 0)); if (inw.dot(rt) > 0) inw.negate();   // fingers point in toward the body
  if (w > 0) strapGrasp(P, s, obj, topY, r, w); }
/** the fist round a carried object's top bar (wherever the object is) */
function strapGrasp(P, s, obj, topY, r, w = 1) { if (w <= 0) return; obj.updateMatrixWorld(true); const pf = fwd(P), rt = V(-pf.z, 0, pf.x).multiplyScalar(s === "R" ? 1 : -1);
  const bar = V(1, 0, 0).transformDirection(obj.matrixWorld), inw = bar.clone().cross(V(0, 1, 0)); if (inw.dot(rt) > 0) inw.negate(); const top = V(0, topY, 0).applyMatrix4(obj.matrixWorld);
  grasp(P, s, [{ M: obj, cap: [[-0.05, topY, 0], [0.05, topY, 0], r] }], top.clone().addScaledVector(inw, -0.075).add(V(0, 0.03, 0)), inw, V(0, -1, 0), rt.clone().add(V(0, -0.5, 0)).addScaledVector(pf, -0.5), { w, relax: 0.4 }); }
function holdPhone(ph, P, side = "R", aim = null) {   // filming: the phone up between the eyes and the subject, its back camera on `aim`, the screen to the eyes
  const hd = headP(P), bf = fwd(P), sd = V(bf.z, 0, -bf.x).multiplyScalar(side === "R" ? -1 : 1);
  let d = aim ? aim.clone().sub(hd) : faceDir(P).clone(); d.normalize(); if (aim) { const h = Math.hypot(d.x, d.z) || 1; d.y = Math.max(-0.55, Math.min(0.25, d.y)); const hz = V(d.x, 0, d.z).normalize(); if (hz.dot(bf) < 0.35) hz.copy(bf); d = hz.multiplyScalar(Math.sqrt(1 - d.y * d.y)).setY(d.y); }
  const hzd = V(d.x, 0, d.z).normalize(); const p = hd.clone().addScaledVector(hzd, 0.38).addScaledVector(sd, 0.05).add(V(0, -0.1 + 0.006 * Math.sin(NOW * 1.7 + hd.x), 0));   // out at arm's length in front of the face (aiming down at a kneeling subject put it at the throat)
  ph.position.copy(p); ph.up.set(0, 1, 0); ph.lookAt(p.clone().sub(d)); ph.visible = true; gripPhone(ph, P, side); }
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
/** the heap's surface height at a floor point (the highest coin within 4 cm) */
const pileTop = (pr, p) => { let y = 0; for (let i = 0; i < pr.coins.length; i += 3) { const c = pr.coins[i]; if (Math.abs(c.rest.x - p.x) < 0.04 && Math.abs(c.rest.z - p.z) < 0.04) y = Math.max(y, c.rest.y); } return y + W.COIN_H; };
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
H.hudEl("count", `<div style="font:800 34px/1 M;color:#ffd27a;letter-spacing:.16em;text-align:center;text-shadow:0 4px 20px rgba(0,0,0,.8)">COUNTED<div id="cnt" style="font:800 150px/1.05 D;color:#fff;letter-spacing:0">0</div><div style="font:600 30px M;color:#ccc;letter-spacing:.08em">of 4,000 · $<span id="usd">0.00</span></div></div>`, { left: "50%", top: "70px", transform: "translateX(-50%)" });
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
{ const coinArt = (id, cap = "") => `<div style="display:flex;align-items:center;gap:22px"><div style="width:190px;height:190px;border-radius:50%;flex:none;background:radial-gradient(circle at 34% 28%,#fff1d8 0,#f4b98a 22%,#d98a55 48%,#9c5228 78%,#6e3517 100%);box-shadow:0 0 46px rgba(255,196,120,.75),inset 0 0 0 7px rgba(110,55,22,.55),inset 0 0 0 11px rgba(255,210,160,.35);position:relative;font-family:D;color:#6d3316">
  <div style="position:absolute;top:30px;width:100%;text-align:center;font:800 19px D;letter-spacing:3px">LIBERTY</div><div id="${id}" style="position:absolute;bottom:46px;right:26px;font:800 30px D">19??</div><div style="position:absolute;top:66px;left:50px;width:70px;height:70px;border-radius:50%;background:radial-gradient(circle at 40% 40%,rgba(255,230,200,.6),rgba(120,60,25,.25))"></div></div>${cap ? `<div style="font:800 38px/1.15 D;color:#fff;max-width:330px;white-space:normal">${cap}</div>` : ""}</div>`;
  H.callouts({ coin: [coinArt("cdate"), "#ffcf8a"], fake: [coinArt("fdate", 'The fake<br><span style="color:#ffcf8a">1982 · worth 1¢</span>'), "#ffcf8a"] }); }
H.hudEl("blk", `<div style="width:1080px;height:1920px;background:#000"></div>`, { left: "0", top: "0" });
H.hudEl("cred", `<div style="font:500 22px/1.4 M;color:rgba(255,255,255,.62);text-align:center;text-shadow:0 2px 8px rgba(0,0,0,.8)">People: Microsoft Rocketbox (MIT) · Textures, props and light: Poly Haven (CC0)<br>A made-up story with made-up people</div>`, { left: "50%", top: "1760px", transform: "translateX(-50%)" });
const $ = (id) => document.getElementById(id);
$("tt").style.fontSize = "80px"; $("title").style.padding = "0 70px";   // the kit's 104 px title overflowed the 1080 frame ("TWO DAYS LATER" ran off both edges)

// ================= timing =================
const T = {}; window.TCUES = T; T.cold = fr("h0", 0.5); T.open = fr("n1", 0.32); T.flip = fr("n1", 0.9); T.lift = T.flip - 0.7; T.pour = T.flip + 0.15; T.drop0 = T.pour + 3.7;
T.down = at("n4") - 0.25; T.cnt0 = at("n4") + 1.0; T.cnt1 = at("n5") + 0.2; T.pick = at("n5") + 0.9; T.up = T.pick + 0.45; T.offer = T.up + leo.cl.crouchOut.dur - 0.1; T.take = Math.max(T.offer + 0.8, fr("b2", 0.72));
T.flick = fr("n6", 0.5); T.slam = at("h1") + 2.6; T.sweep = T.slam + 1.25;
T.shop = at("n9") - 1.7; T.pourC = fr("n9", 0.45); T.glint = fr("n9", 0.78); T.mag = at("n12") + 0.1; T.clipJ = fr("n12", 0.42); T.mdown = at("n13b") - 1.3; T.sc0 = at("n13b") - 0.6; T.scl = at("n13b") + 0.3; T.later = at("n14") - 0.1;
T.kick = at("n16") + 1.55; T.rcpt = at("n17") - 0.1; T.lift2 = at("n18") + 0.45; T.dump = at("n18") + 2.55; T.kneel = at("n19") + 0.1; T.three = at("n20"); T.hold = fr("n20", 0.62); T.sold = at("s1"); T.ham = fr("s1", 0.69); T.swap = at("s2"); T.rel = fr("s2", 0.43); T.leave = at("n22") + 1.0; T.out = at("n23"); T.flick2 = fr("n23", 0.55);
const pourClock = (t, a, slow = 0.5) => (t - a) * slow;
const BP = S(-2.2, 0, 2.38), brockAt = (tt) => route([BP, S(-0.45, 0, 4.1), S(-0.15, 0, 6.4)], T.out, 0.95)(tt).p;   // Brock's spot in the shop, and where he is on his way out   // the porch pour plays in slow motion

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
  const p = h.clone().addScaledVector(d, -back + 0.05 * k).addScaledVector(sd, 0.2 + 0.15 * (back > 0.5)).add(V(0, 0.1, 0)); return { p, tg, fov: lerp(f0, f1, k), dof: p.distanceTo(tg) }; };
// --- porch ---
shot(0, fix(V(W.AU.x - 4.0 + 0.04, 1.08, 3.8 + 0.17), V(W.AU.x - 4.0, 1.066, 3.8), 28, V(W.AU.x - 4.0 + 0.025, 1.072, 3.8 + 0.12), V(W.AU.x - 4.0, 1.066, 3.8), 26, 0.12));   // cold open: the 1943 cent
shot(T.cold, fix(V(3.4, 1.0, 9.5), V(0, 2.2, 0), 40, V(1.6, 1.5, 5.4), V(0, 1.45, 0.6), 34));                                // the mansion, Leo at the door
shot(fr("n1", 0.5), cu(brock, 0.45, 1.9, 1.6, 32, 30, -0.05, -0.3));                                                      // the door opens: Brock and his bucket
shot(at("n2") - 0.2, fix(V(0.55, 0.13, 2.25), V(0, 0.35, 1.2), 36, V(0.42, 0.1, 2.0), V(0, 0.18, 1.2), 34, 1.0));        // coins hit the stone (slow)
shot(at("b1") - 0.1, cu(brock, 0.25, 0.85, 0.66, 30, 26, -0.14, -0.02));                                                  // low angle: the bully looks down                                                                 // Brock: count it
shot(at("n3"), ots(jay, -1, () => headP(leo).add(V(0, -0.25, 0)), 40, 36, 0.75));                                               // over Jay's shoulder: his live feed
shot(at("j1"), cu(jay, -1.0, 0.85, 0.7, 30, 26));   // Jay in three-quarter profile: the phone out in front of him, not on his chin
shot(at("n4"), fix(V(2.0, 1.3, 1.15), V(0.0, 0.55, 1.7), 44, V(1.85, 1.2, 1.2), V(0.0, 0.5, 1.7), 40, 2.0));              // Leo down on his knees
shot(fr("n4", 0.45), fix(V(1.6, 1.4, 1.8), V(0.0, 0.4, 1.6), 50, V(1.45, 1.3, 1.78), V(0.05, 0.35, 1.6), 46, 1.7));   // Leo on his knees, hand by hand: pile → stacks
shot(at("m1"), cu(mia, 0.35, 0.85, 0.68, 28, 24));                                                                         // Mia
shot(at("n5"), cu(leo, 0.55, 0.8, 0.62, 28, 24, 0.05));                                                                    // Leo's face: 3,997
shot(at("b2"), fix(V(0.5, 1.68, 2.95), V(0, 1.3, 0.8), 40, V(0.46, 1.66, 2.8), V(0, 1.32, 0.8), 38, 2.1));   // over Leo's shoulder onto Brock                // Brock takes the box
shot(at("n6"), fix(V(3.3, 1.1, 1.5), V(0, 0.85, 1.4), 44, V(3.1, 1.05, 1.55), V(0, 0.85, 1.4), 42, 3.2));               // the toss: both of them, head to toe
shot(T.flick - 0.55, fix(V(2.9, 1.5, 1.5), V(0, 1.42, 1.42), 32, V(2.75, 1.5, 1.5), V(0, 1.45, 1.42), 30, 2.85));        // the flick: side on, Brock's fingers to Leo's cap
shot(at("b3"), fix(V(0.38, 1.62, 2.5), V(0, 1.6, 1.0), 30, V(0.36, 1.62, 2.4), V(0, 1.6, 1.0), 28));                                                                        // there's your tip
shot(at("h1"), fix(V(1.9, 1.7, 2.6), V(-0.1, 1.1, 0.4), 44, V(1.8, 1.65, 2.5), V(-0.1, 1.1, 0.3), 42));                         // the slam
shot(T.sweep - 0.3, fix(V(0.6, 1.15, 1.0), V(0.45, 0.05, 1.65), 38, V(0.58, 1.0, 1.08), V(0.42, 0.05, 1.7), 34, 1.05));     // sweep into the bag
// --- shop ---
shot(T.shop, (k) => ({ p: S(-1.0, 1.7, -0.9), tg: headP(leo).add(V(0, -0.35, 0)), fov: 38, dof: 0 }));                   // back at the shop: in through the door
shot(fr("n9", 0.28), fix(S(-0.9, 1.42, 1.25), S(-2.5, 1.12, 1.15), 36, S(-1.05, 1.38, 1.3), S(-2.5, 1.1, 1.1), 32, 1.5));       // the bag on the counter
shot(fr("n9", 0.72), fix(S(-2.15, 1.18, 1.32), S(-2.37, 1.06, 1.05), 30, S(-2.22, 1.13, 1.2), S(-2.37, 1.065, 1.05), 24, 0.25)); // one coin catches the light
shot(at("n10"), fix(V(SPX + 0.12, SPY + 0.22, SPZ + 0.26), V(SPX, SPY, SPZ), 34, V(SPX + 0.09, SPY + 0.17, SPZ + 0.2), V(SPX, SPY, SPZ), 32, 0.3)); // the 1943 among the brown ones
shot(at("n11"), fix(S(-2.1, 1.22, 1.45), S(-2.37, 1.06, 1.05), 34, S(-2.18, 1.17, 1.32), S(-2.37, 1.06, 1.05), 30, 0.32));  // the coin under the search card
shot(at("n12"), fix(S(-1.2, 1.55, 2.65), S(-2.75, 1.38, 1.75), 42, S(-1.35, 1.5, 2.5), S(-2.6, 1.3, 1.6), 40));   // Leo takes the magnet off the fridge
shot(T.clipJ - 0.75, fix(S(-1.88, 1.072, 1.36), S(-2.12, 1.075, 1.22), 30, S(-1.9, 1.07, 1.34), S(-2.12, 1.078, 1.22), 28, 0.27));   // macro at counter level: the magnet comes down, the clip jumps up to it
shot(fr("n12", 0.72), fix(S(-2.13, 1.12, 0.84), S(-2.37, 1.075, 1.05), 30, S(-2.15, 1.115, 0.86), S(-2.37, 1.075, 1.05), 28, 0.32));   // macro from across the counter: the magnet over the bright coin, nothing moves

shot(T.scl - 0.15, fix(S(-1.95, 1.33, 1.34), S(-1.95, 1.066, 1.045), 28, S(-1.95, 1.3, 1.3), S(-1.95, 1.066, 1.045), 26, 0.4));   // the scale: the coin on the plate, the display reads 3.11 g
shot(at("n13c"), cu(leo, 0.3, 0.8, 0.62, 28, 24));                                                                          // paid in full
shot(T.later, (k) => { const tg = headP(brock).add(V(0, -0.16, 0)), p = V(0.95, 1.5, -0.55).lerp(V(0.8, 1.45, -0.75), k); return { p, tg, fov: 40, dof: p.distanceTo(tg) }; });      // two days later: the rich kid at home, over his phone
shot(at("b0") - 0.25, cu(brock, 0.2, 0.72, 0.55, 28, 24));                                                                // Brock: no, no, no
shot(at("n16"), fix(S(2.3, 1.55, 8.4), S(0.1, 1.1, 5.3), 46, S(2.0, 1.4, 8.0), S(0.1, 1.0, 5.4), 42));   // outside: Brock storms up the sidewalk to the shop door
shot(T.kick - 0.55, fix(S(1.3, 0.62, 5.62), S(0.05, 0.42, 5.12), 42, S(1.26, 0.6, 5.6), S(0.0, 0.42, 5.05), 40));   // low, side on: the heel into the kick plate, the door bursts in
shot(T.kick + 0.45, fix(S(-2.0, 1.45, 2.6), S(0.0, 1.2, 4.9), 44, S(-1.8, 1.42, 2.8), S(-0.1, 1.2, 4.6), 42));   // inside: he storms in through the open door
shot(at("b4"), cu(brock, 0.3, 0.8, 0.62, 28, 24));                                                                         // Brock: give it back
shot(at("n17"), (k) => { const tg = receipt.visible ? receipt.position.clone() : S(-1.5, 1.051, 1.25); const p = tg.clone().add(V(0.5, 0.32, 0.3 - 0.05 * k)); return { p, tg, fov: lerp(34, 30, k), dof: p.distanceTo(tg) }; });    // the receipt slides
shot(at("b5"), cu(brock, 0.75, 1.0, 0.9, 30, 28));                                                                         // lawyer
shot(at("n18"), fix(S(2.0, 1.45, 3.7), S(-1.0, 0.9, 2.2), 50, S(1.8, 1.4, 3.5), S(-1.6, 0.8, 2.1), 48));           // the bucket at his feet
shot(at("l1"), cu(leo, 0.3, 0.8, 0.65, 28, 24));                                                                           // Leo: count it
shot(at("n19"), fix(S(-0.6, 2.4, 0.9), S(-2.1, 0.4, 2.6), 56, S(-0.7, 2.3, 1.0), S(-2.1, 0.45, 2.6), 54));     // high wide: Leo stands over Brock on his knees, the phones up
shot(at("j2"), cu(jay, 0.3, 0.8, 0.65, 28, 24));                                                                           // Jay
shot(at("n20"), fix(S(-2.25, 2.15, 0.4), S(-2.3, 0.85, 3.4), 62, S(-2.2, 2.05, 0.55), S(-2.3, 0.85, 3.4), 58));     // three hours: Brock on his knees among his stacks, the clock over the door spinning
shot(T.hold - 0.3, (k) => { const tg = shiny.position.clone(), d = headP(jay).sub(tg).setY(0).normalize(); const p = tg.clone().addScaledVector(d, 0.3 - 0.06 * k).add(V(0, 0.2, 0)); return { p, tg, fov: 34, dof: p.distanceTo(tg) }; });   // the find: his fingers close on the shiny one
shot(T.hold + 0.45, (k) => { const h = headP(jay), tg = shiny.visible ? shiny.position.clone().lerp(headP(brock), 0.45) : headP(brock); const d = tg.clone().sub(h).setY(0).normalize(), sd = V(d.z, 0, -d.x); const p = h.clone().addScaledVector(d, -0.55 + 0.06 * k).addScaledVector(sd, -0.42).add(V(0, 0.06, 0)); return { p, tg, fov: lerp(36, 32, k), dof: p.distanceTo(tg) }; });   // over Jay's shoulder: his phone live, Brock screams the coin up at it
shot(at("n21") - 0.15, (k) => { const f = fwd(brock), rt = V(-f.z, 0, f.x), tg = shiny.position.clone().lerp(headP(brock), 0.12); const p = shiny.position.clone().addScaledVector(f.clone().addScaledVector(rt, 0.3).normalize(), lerp(0.5, 0.36, k)).add(V(0, 0.03, 0)); return { p, tg, fov: 30, dof: p.distanceTo(shiny.position) }; });   // 1982: the date, his face soft behind it
const AUp = (x, y, z) => V(W.AU.x + x, y, z);
shot(T.sold - 0.07, fix(AUp(-0.55, 2.0, 2.9), AUp(-0.5, 1.6, -4.4), 50, AUp(-0.5, 1.95, 2.55), AUp(-0.5, 1.62, -4.4), 47));   // behind the bidders: paddles up against the bid screen, the auctioneer at his lectern                // that morning: the saleroom, paddles up, the bid screen
shot(T.sold + 1.7, fix(AUp(-1.05, 1.62, -2.45), AUp(-0.25, 1.55, -0.5), 40, AUp(-1.0, 1.6, -2.3), AUp(-0.25, 1.58, -0.5), 36, 2.0));   // Leo among the bidders, watching the price climb
shot(T.ham - 0.55, fix(AUp(1.4, 1.42, -1.75), AUp(0.74, 1.24, -2.45), 34, AUp(1.32, 1.4, -1.85), AUp(0.74, 1.23, -2.45), 31, 0.95));   // the hammer comes down
shot(T.ham + 0.5, cu(leo, 0.3, 0.9, 0.72, 30, 26));                                                                          // Leo: sold
shot(T.swap, cu(leo, 0.35, 0.75, 0.6, 30, 26));                                                                          // he knew the rich kid would come back: Leo, a small smirk
shot(T.rel - 1.9, fix(S(2.12, 1.52, -2.72), S(1.6, 1.24, -3.42), 36, S(2.02, 1.44, -2.82), S(1.6, 1.22, -3.42), 30, 0.75));   // ...so he plants a shiny 1982 cent in the bucket
shot(fr("s2", 0.8), cu(leo, -0.3, 0.7, 0.62, 28, 25));                                                                    // worth one cent: Leo's smirk
shot(at("n22"), fix(S(-1.0, 1.65, -1.2), S(-2.2, 0.95, -4.4), 44, S(-1.3, 1.55, -1.9), S(-2.2, 0.95, -4.4), 40, 3.0));      // new ovens: polished steel, fires lit
shot(fr("n22", 0.5), fix(S(3.45, 1.95, -2.7), S(3.6, 1.9, -4.88), 38, S(3.52, 1.93, -3.05), S(3.6, 1.9, -4.88), 36, 1.9));   // the framed receipt: paid in full
shot(at("n23"), fix(S(2.2, 1.5, 4.2), S(-1.1, 1.05, 3.0), 50, S(2.0, 1.48, 4.0), S(-1.0, 1.05, 3.1), 48));   // side on: Brock walks out, Leo flicks three pennies at his back
shot(T.flick2 - 0.9, (k) => { const tg = brock.wpos("Bip01 Spine2"), p = S(-0.7, 1.85, 1.05).lerp(S(-0.72, 1.82, 1.2), k); return { p, tg, fov: 40, dof: p.distanceTo(tg) }; });   // over Leo's right shoulder: three pennies fly at Brock's back
shot(T.flick2 + 0.5, (k) => { const h = headP(brock), d = headP(leo).sub(h).setY(0).normalize(); const p = h.clone().addScaledVector(d, 1.25 - 0.15 * k).add(V(0, 0.02, 0)), tg = h.clone().add(V(0, -0.12, 0)); return { p, tg, fov: 34, dof: p.distanceTo(tg) }; });   // he stops and looks back over his shoulder
shot(at("l2") - 0.1, cu(leo, 0.25, 0.8, 0.62, 28, 24));                                                                    // keep the change
shot(at("mo") - 0.2, fix(S(3.45, 2.0, -2.7), S(3.6, 2.05, -4.88), 44, S(3.58, 2.0, -3.2), S(3.6, 2.05, -4.88), 40, 1.1));   // the moral: the framed receipt in the lower half, the words above it
SHOTS.sort((x, y) => x.a - y.a);   // shots by start time, whatever order they were written in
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
const NIGHT = new THREE.Color(0x05070c);
const porchKey = () => { H.r.toneMappingExposure = 0.78; W.scene.environment = W.ENV.night; W.scene.background = NIGHT; W.scene.backgroundIntensity = 1; W.scene.environmentIntensity = 0.22; H.envK.value = 0.04;
  H.key.color.set(0xffc98a); H.key.intensity = 0.6; H.key.position.set(1.4, 3.0, 2.6); H.key.target.position.set(0, 0, 1.0); H.hemi.intensity = 0.12; Object.assign(H.key.shadow.camera, { left: -3, right: 3, top: 3, bottom: -3, near: 0.5, far: 10 }); H.key.shadow.camera.updateProjectionMatrix(); };
const shopKey = (t) => { H.r.toneMappingExposure = 0.92; W.scene.environment = W.ENV.shop; W.scene.background = null; W.scene.environmentIntensity = 0.55; H.envK.value = 0.18;
  W.shopParts.setDay(t > T.later - 0.02); const morning = t > at("n16") - 0.5; H.key.color.set(morning ? 0xfff0dc : 0xffe6c4); H.key.intensity = morning ? 2.3 : 1.8; H.key.position.set(W.SH.x - 0.5, 3.3, 3.4); H.key.target.position.set(W.SH.x - 1.8, 0.8, 1.2); H.hemi.intensity = 0.25;
  Object.assign(H.key.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: 0.5, far: 12 }); H.key.shadow.camera.updateProjectionMatrix(); };
const auctKey = () => { H.r.toneMappingExposure = 0.95; W.scene.environment = W.ENV.shop; W.scene.background = null; W.scene.environmentIntensity = 0.5; H.envK.value = 0.16;
  H.key.color.set(0xffe4c4); H.key.intensity = 2.1; H.key.position.set(W.AU.x + 1.5, 3.6, 2.5); H.key.target.position.set(W.AU.x, 0.9, -1.5); H.hemi.intensity = 0.3;
  Object.assign(H.key.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5, near: 0.5, far: 14 }); H.key.shadow.camera.updateProjectionMatrix(); };
const glint = new THREE.SpotLight(0xffe2b0, 0, 3, 0.12, 0.6, 1.5); W.scene.add(glint, glint.target);
const ovenSteel = []; W.shopParts.ovens.forEach((o) => o.traverse((m) => { if (m.isMesh && m.material.metalness > 0.5) { m.material = m.material.clone(); m.material.userData.maps = [m.material.map, m.material.normalMap, m.material.roughnessMap]; ovenSteel.push(m.material); } }));
const frameRec = W.shopParts.frame;

// ================= per frame =================
let NOW = 0;
H.frame("", async (t) => { NOW = t; if (window.DBG) console.log("FRAME", t.toFixed(2));
  const sh = pickShot(t); const inShop = t >= T.shop; CAMP = sh.f(ease(clamp((t - sh.a) / Math.max(0.5, sh.b - sh.a)))).p.clone();   // last frame's people: a frame late at most
  W.PORCH.visible = !inShop; W.SHOP.visible = inShop; inShop ? shopKey(t) : porchKey();
  for (const P of [...Object.values(PEOPLE), ...EXTRA]) P.root.visible = false; W.AUCT.visible = false; paddles.forEach((p) => (p.visible = false)); W.auct.gavel.visible = true;
  glintS.visible = false; fillB.visible = false; bag.userData.lid.rotation.x = 0; W.shopParts.doorG.rotation.y = 0; W.shopParts.bell.rotation.z = 0; flGl.forEach((g) => (g.visible = false)); for (const o of [special0, phN, held, pbox, bag, bucketA, bucketB, capM, mag, doughM, receipt, special, shiny, phJ, phM, phB, fieldA, fieldB, fieldC, stacksA, stacksB, ...flick]) o.visible = false;
  glint.intensity = 0;
  H.hudShow("blk", Math.max(win(t, T.shop - 0.5, T.shop + 0.35, 0.45, 0.35), win(t, T.later - 0.45, T.later + 0.3, 0.4, 0.3)));

  if (!inShop) {
    // ----- the porch -----
    W.door.rotation.y = t < T.open ? 0 : t < T.slam ? 1.55 * out(clamp((t - T.open) / 0.9)) : 1.55 * (1 - clamp((t - T.slam) / 0.22) ** 2);
    if (t > T.slam && t < T.slam + 0.6) W.door.rotation.y += Math.sin((t - T.slam - 0.22) * 40) * 0.02 * clamp(1 - (t - T.slam - 0.22) / 0.35);
    if (Math.abs(t - T.slam - 0.22) < 0.02) ev("slam", T.slam + 0.22);
    // Leo: knocks with the box on his left palm; both hands under it; sets it down to kneel and count; picks it up, stands, offers it halfway
    // he knocks at the door itself (knuckles on the wood), then steps back two paces to wait, the box on his left palm
    const LEO0 = V(0, 0, 1.85), LK = V(0.1, 0, 0.66), CO = leo.cl.crouchOut.dur, RLb = route([LK, LEO0], T.cold + 1.9, 0.55), lb = t < RLb.t0 ? LK : RLb(t).p;
    act(leo, t, [[0, "idle"], [RLb.t0, "walk", { dist: RLb.dist, back: true, blend: 0.3 }], [RLb.t1 - 0.1, "idle"], [T.pour + 0.9, "shrug", { once: true }], [T.pour + 2.6, "idle"], [T.down, "crouchIn", { once: true }], [T.down + 1.1, "crouchG", { speed: 1.6 }], [at("n5") - 0.2, "crouch"],
      [T.up, "crouchOut", { once: true }], [T.up + CO - 0.15, "idle"], [T.flick + 0.55, "touch", { once: true, speed: 1.3 }], [T.flick + 2.4, "idle"], [T.slam + 0.25, "crouchIn", { once: true }], [T.slam + 1.3, "crouchG", { speed: 1.2 }]], lb.x, lb.z, PI);
    { const K = [0, 1, 2].map((i) => T.cold + 0.7 + i * 0.32), w = smooth(clamp((t - K[0] + 0.6) / 0.45)) * (1 - smooth(clamp((t - K[2] - 0.2) / 0.45)));   // knock knock knock (the sound's own times)
      if (w > 0) { const d = Math.min(...K.map((k) => Math.abs(t - k))), D = V(0.24, 1.4, 0.085 + 0.1 + 0.09 * smooth(clamp(d / 0.14)));   // wrist 10 cm off the wood at contact: the knuckles touch it
        fistAt(leo, "R", D, V(0, 0, -1), V(-1, -0.25, 0), w, V(1, -0.6, 0.5)); } }
    const lk = Math.max(0.5 * smooth(clamp((t - T.down - 0.2) / 0.5)) * (1 - smooth(clamp((t - T.down - 1.1) / 0.4))),
      t > at("n4") + 0.6 && t < T.pick ? 0.6 * smooth(clamp((t - at("n4") - 0.6) / 0.8)) * (1 - smooth(clamp((t - at("n5") - 0.3) / 0.8))) : 0,
      0.5 * smooth(clamp((t - T.pick + 0.2) / 0.3)) * (1 - smooth(clamp((t - T.up) / 0.7))), t > T.sweep - 0.5 ? 0.6 * smooth(clamp((t - T.sweep + 0.5) / 0.6)) : 0); lean(leo, lk);
    const FS = V(-0.52, 0, 1.6), CH = V(0, 0.98, 1.53), LH = V(lb.x - 0.16, 1.0, lb.z - 0.27), OFF = V(0, 0.95, 1.42);
    const BODY = () => V(0, leo.wpos("Bip01 Pelvis").y + CH.y - leo.pelvY, CH.z);   // carried: the box rides with his hips (it rises as he stands, never ahead of his hands)
    if (t < T.take + 0.35) { let under = 1, side = 0, wL = 1, wR = 1; const k0 = fr("n1", 0.45);
      if (t < k0) { pbox.position.copy(LH); wR = 0; }
      else if (t < T.down) { pbox.position.copy(LH).lerp(CH, mj(clamp((t - k0) / 0.5))); wR = smooth(clamp((t - k0) / 0.4)); }
      else if (t < T.pick) { const k = clamp((t - T.down) / 1.0); pbox.position.copy(CH).lerp(FS, smooth(k)); pbox.position.y = lerp(CH.y, FS.y, mj(k)); side = smooth(clamp((t - T.down) / 0.3)); under = 1 - side; wL = wR = 1 - smooth(clamp((t - T.down - 1.0) / 0.3)); }
      else { under = 0; side = 1; wL = wR = smooth(clamp((t - T.pick) / 0.4)); pbox.position.copy(FS).lerp(BODY(), mj(clamp((t - T.up + 0.05) / 0.6)));
        if (t > T.offer) pbox.position.copy(CH).lerp(OFF, mj(clamp((t - T.offer) / 0.8))); if (t > T.take) wL = wR = 1 - smooth(clamp((t - T.take - 0.05) / 0.3)); }
      pbox.rotation.set(0, 0, 0); pbox.visible = true; pbox.updateMatrixWorld(true);
      if (t < k0) boxGrip(leo, "L", pbox, BOX, 0.025, { under: true, ox: 0.0, oz: 0.02 });
      else for (const [s, w] of [["L", wL], ["R", wR]]) { if (under > 0) boxGrip(leo, s, pbox, BOX, 0.025, { under: true, w: w * under, floorY: 0 }); if (side > 0) boxGrip(leo, s, pbox, BOX, 0.025, { w: w * (under > 0 ? side : 1), floorY: 0 }); } }
    // counting: the right hand runs from the pile to the stacks
    const cnt = t < T.cnt0 ? 0 : t < T.cnt1 ? 3997 * smooth(clamp((t - T.cnt0) / (T.cnt1 - T.cnt0))) : 3997;
    if (t > T.cnt0 - 0.2 && t < T.cnt1 + 0.2) { const ph = (t * 2.4) % 1, a = V(-0.02 + 0.06 * Math.sin(t * 0.9), 0, 1.43 - 0.05 * Math.sin(t * 1.3)), b = V(0.36, 0.05, 1.67); a.y = pileTop(pourA, a) + 0.035; /* the wrist over the heap's surface: the fingertips pick from the top */ const p = a.clone().lerp(b, smooth(ph < 0.5 ? ph * 2 : 2 - ph * 2)); p.y += Math.sin(ph * 2 * PI) ** 2 * 0.06;
      leo.ik("R", "arm", p, V(1, 0.3, 0)); { const lp = V(-0.14 + 0.03 * Math.sin(t * 3.1), 0, 1.47); lp.y = pileTop(pourA, lp) + 0.04; leo.ik("L", "arm", lp, V(-1, 0.3, 0)); } grip(leo, "R", ph < 0.5 ? 0.55 : 0.1);
      if (ph > 0.03 && ph < 0.5) { held.position.copy(palm(leo, "R")).add(V(0, -0.012, 0)); held.rotation.set(0.4, t * 3, 0); held.visible = true; } }
    if (t > T.sweep - 0.3 && t < T.sweep + 3.2) { const ph = (t * 1.6) % 1; leo.ik("R", "arm", V(lerp(0.5, 0.25, ph), 0.03, lerp(1.5, 1.8, ph)), V(1, 0.3, 0)); leo.ik("L", "arm", V(lerp(0.1, 0.35, ph), 0.03, 1.55), V(-1, 0.3, 0)); }
    // Brock: walks out of the hall carrying the full bucket by its bail; lifts it (bail + bottom) and pours; drops it aside; steps up, takes the box, flicks, walks back in, slams
    const RB1 = route([V(0, 0, -0.9), V(0, 0, 0.8)], T.open + 0.2, 0.9), RB2 = route([V(0, 0, 0.8), V(0, 0, 1.0)], T.take - 1.35, 0.6), RB3 = route([V(0, 0, 1.0), V(0, 0, -0.9)], T.slam - 2.3, 1.3);   // clear of the threshold before the door slams
    const bz = t < RB2.t0 ? RB1(t).p.z : t < RB3.t0 ? RB2(t).p.z : RB3(t).p.z, bYaw = turn(0, PI, t, T.slam - 2.85, 0.55);
    const turnD = (tt) => 0.35 * smooth(clamp((tt - T.slam + 2.85) / 0.55)) + RB3.dist(tt);
    act(brock, t, [[0, "idle"], [RB1.t0, "walk", { dist: RB1.dist, blend: 0.25 }], [RB1.t1 - 0.15, "cocky", { speed: 0.6 }], [T.pour + 1.6, "laugh"], [at("b1"), "cocky"], [at("n3") + 0.5, "laugh"], [at("b2"), "cool"], [RB2.t0, "walk", { dist: RB2.dist, blend: 0.3 }],
      [RB2.t1 - 0.1, "cool"], [T.take - 0.35, "take", { once: true, speed: 1.3 }], [T.take + 1.2, "cocky"], [at("b3"), "laugh"], [T.slam - 2.85, "walkF", { dist: turnD, blend: 0.3 }]], 0, bz, bYaw);
    { const tip = clamp((t - T.flip) / 0.45), back = clamp((t - T.pour - 2.7) / 0.5), ang = 2.1 * ease(tip) * (1 - ease(back)), hBail = bucketA.children[4];   // 120 degrees: the mouth well down, the bail still in his fist
      fillA.visible = ang < 0.7; hBail.rotation.x = 0;   // the load stays in only while the bucket is near level: past ~40 degrees it is pouring out
      if (t < T.lift) { if (t > T.open - 0.3) { hang(brock, "R", bucketA, 0.51, 0.006); bucketA.visible = true; } }
      else if (t < T.drop0) { const SIDE = V(-0.45, 0.86, 0.78), k = mj(clamp((t - T.lift) / 0.7)), ks = mj(clamp((t - T.pour - 3.2) / 0.45));
        // the bail stays in his fist while the bucket turns under it (the bail swings on its ears up to ~90 degrees): the bucket is placed
        // from where the fist is, so the hand never leaves the bail; the fist rises and moves out as the bucket tips over
        const brel = -Math.min(1.55, ang), apexL = V(0, 0.32 + 0.19 * Math.cos(brel), 0.19 * Math.sin(brel)).applyAxisAngle(V(1, 0, 0), ang);
        const bpz = brock.root.position.z, HB = V(0, 1.24, bpz + 0.42).lerp(V(0, 1.2, bpz + 0.5), clamp(ang / 2.1)); lean(brock, 0.2 * clamp(ang / 2.1)); const hang0 = palm(brock, "R").add(V(0, -0.51 - 0.006 + 0.08, 0));
        bucketA.position.copy(hang0).lerp(HB.clone().sub(apexL), k).lerp(SIDE, ks); bucketA.rotation.set(ang, 0, 0); bucketA.updateMatrixWorld(true);
        hBail.rotation.x = brel; hBail.updateMatrixWorld(true); bucketA.visible = true;
        // right fist on the bail's top bar, left palm under the bottom
        const bar = V(1, 0, 0).transformDirection(hBail.matrixWorld), bu = V(0, 1, 0).transformDirection(hBail.matrixWorld), apex = V(0, 0.19, 0).applyMatrix4(hBail.matrixWorld);
        const inw = bar.clone().cross(bu).normalize(); if (inw.dot(brock.root.position.clone().add(V(0, 1.2, 0)).sub(apex)) > 0) inw.negate();   // overhand on a bar across his front: the wrist on his side of it, the fingers over and down the far side
        const bf = fwd(brock), brt = V(-bf.z, 0, bf.x);
        grasp(brock, "R", [{ M: hBail, cap: [[-0.05, 0.19, 0], [0.05, 0.19, 0], 0.004] }], apex.clone().addScaledVector(inw, -0.075).addScaledVector(bu, 0.03), inw, bu.clone().negate(), brt.clone().add(V(0, -0.6, 0)), { relax: 0.4 });
        const by = V(0, 1, 0).transformDirection(bucketA.matrixWorld), bzv = V(0, 0, 1).transformDirection(bucketA.matrixWorld), bot = V(0, 0, 0).applyMatrix4(bucketA.matrixWorld);
        grasp(brock, "L", [{ M: bucketA, cyl: [0.125, 0.1826, 0.32] }], bot.clone().addScaledVector(by, -0.03).addScaledVector(bzv, -0.17), bzv, by, brt.clone().negate().add(V(0, -0.8, 0)), { w: k * (1 - ks), relax: 0.3 }); }
      else { const u = t - T.drop0, y0 = 0.86 - 0.0, tl = Math.sqrt(2 * y0 / 9.8), yy = u < tl ? y0 - 4.9 * u * u : Math.abs(Math.sin((u - tl) * 14)) * 0.03 * Math.exp(-(u - tl) * 8);   // let go: it falls and rattles on the stone
        bucketA.position.set(-0.45, yy, 0.78); bucketA.rotation.set(0, 0, u > tl ? 0.06 * Math.sin((u - tl) * 22) * Math.exp(-(u - tl) * 5) : 0); bucketA.visible = true; if (Math.abs(u - tl) < 0.017) ev("thud", t); } }
    if (t >= T.take - 0.6 && t < T.slam + 0.3) { const f = fwd(brock), rt = V(-f.z, 0, f.x), bp = brock.root.position;
      const reach = smooth(clamp((t - T.take + 0.6) / 0.5)), pull = mj(clamp((t - T.take - 0.35) / 0.5)), oneH = mj(clamp((t - T.flick + 1.2) / 0.5));
      const chest = bp.clone().addScaledVector(f, 0.46).add(V(0, 1.02, 0)), side = bp.clone().addScaledVector(f, 0.3).addScaledVector(rt, 0.24).add(V(0, 0.98, 0));   // box to his right hand: the left one flicks
      if (t >= T.take + 0.35) { pbox.position.copy(OFF.clone().lerp(chest, pull).lerp(side, oneH)); pbox.rotation.set(0, brock.root.rotation.y * oneH, 0); }
      lean(brock, 0.42 * reach * (1 - pull));
      for (let k = 0; k < 2; k++) { pbox.updateMatrixWorld(true); const cR = boxGrip(brock, "R", pbox, BOX, 0.025, { w: reach, under: true, ox: (BOX[0] - 0.06) * (1 - oneH), oz: 0.02 }) ?? 1;
        const cL = oneH < 1 ? boxGrip(brock, "L", pbox, BOX, 0.025, { w: reach * (1 - oneH), under: true, ox: BOX[0] - 0.06, oz: 0.02 }) ?? 1 : 1;
        const lo = Math.min(cR, cL); if (lo >= 0 || t < T.take + 0.35) break; pbox.position.y += 0.0005 - lo; }
      pbox.visible = true; }
    toss(brock, "L", t, T.flick, capW().add(V(0, 0.03, 0)), 3, 0.32);
    // the pour (slow motion), the pile, Leo's stacks, then the sweep into the bag
    const tp = pourClock(t, T.pour); const bagP = V(0.72, 0, 2.05);
    if (t > T.pour) pile(fieldA, pourA, ordA, stacksA, V(0.28, 0, 1.5), 0.1, tp, cnt, 0, t > T.sweep ? bagP.clone().add(V(0, 0.2, 0)) : null, t - T.sweep);
    if (t > T.pour && t < T.pour + 2.5 && Math.floor(t * 30) % 3 === 0) ev("clink", t);
    special0.visible = t > T.pour + 2.6 && t < T.sweep + 0.4;
    bag.userData.lid.rotation.x = -1.9 * smooth(clamp((t - T.sweep + 0.8) / 0.4));   // lid open for the sweep
    if (t > at("n7")) { bag.position.copy(bagP); bag.rotation.y = 0.3; bag.visible = true; } else { bag.position.set(-0.5, 0, 2.35); bag.rotation.y = -0.4; bag.visible = true; }
    // three pennies, one after another: pinched in his left fingers, flicked at the cap; each pings off it and drops to the stone
    CAPHIT = 0;
    if (t > T.flick - 0.7) flick.forEach((c, i) => { const t0 = T.flick + i * 0.32, u = t - t0, fl = 0.36; const lf = fwd(leo), hit = capW().addScaledVector(lf, 0.07).add(V(0.02 * (i - 1), 0.04, 0));
      if (u < 0) { c.position.copy(palm(brock, "L")).add(V(0.008 * i, 0.012 + 0.004 * i, 0)); c.rotation.set(0.5, i, 0.2); c.visible = true; return; }
      const sh = brock.wpos("Bip01 L UpperArm"), from = sh.clone().addScaledVector(hit.clone().sub(sh).normalize(), 0.55);
      if (u < fl) { const k = u / fl; c.position.lerpVectors(from, hit, k); c.position.y += Math.sin(k * PI) * 0.12; c.rotation.set(u * 45, 0, u * 28); flGl[i].position.copy(c.position); flGl[i].material.opacity = 1; flGl[i].scale.setScalar(0.1); flGl[i].visible = true; }
      else { const v = u - fl, vx = 0.25 * (i - 1), vz = 0.7, vy = 0.9, y = hit.y + vy * v - 4.9 * v * v, land = Math.max(0.0008, y); c.position.set(hit.x + vx * v, land, hit.z + vz * Math.min(v, 0.62)); c.rotation.set(y > 0.002 ? v * 30 : 0, i, 0);
        if (v < 0.25) { flGl[i].position.copy(c.position); flGl[i].material.opacity = 1 - v / 0.25; flGl[i].scale.setScalar(0.09); flGl[i].visible = true; } }
      if (u > fl - 0.02 && u < fl + 0.12) CAPHIT = Math.max(CAPHIT, Math.sin(clamp((u - fl + 0.02) / 0.14) * PI));
      c.visible = true; if (Math.abs(u - fl) < 0.017) ev("ping", t); });
    // friends: out of the house behind Brock, phones already up and filming; to their spots either side of Leo; they walk back in ahead of Brock
    const JP = V(-1.15, 0, 1.05), MP = V(1.15, 0, 0.85);
    const RJi = route([V(-0.28, 0, -1.5), V(-0.3, 0, 0.35), JP], T.open + 0.9, 1.1), RMi = route([V(0.28, 0, -1.7), V(0.3, 0, 0.3), MP], T.open + 1.5, 1.1);
    const RJ = route([JP, V(-0.3, 0, 0.55), V(-0.3, 0, -1.2)], T.slam - 2.75, 1.5), RM = route([MP, V(0.3, 0, 0.45), V(0.3, 0, -1.2)], T.slam - 3.0, 1.5);
    const lH = headP(leo).add(V(0, -0.05, 0)), jp = t < RJ.t0 ? RJi(t) : RJ(t), mp = t < RM.t0 ? RMi(t) : RM(t);
    const fyaw = (R, r, Rout, home) => (t >= Rout.t0 ? r.yaw : turn(r.yaw, yawTo(home, LEO0), t, R.t1 - 0.35, 0.6));
    act(jay, t, [[0, "idle"], [RJi.t0, "walk", { dist: RJi.dist }], [RJi.t1 - 0.1, "idle"], [at("j1"), "laugh"], [at("n4") + 1, "idle", { off: 1.2 }], [at("m1"), "laugh"], [at("n5"), "idle", { off: 2.0 }], [RJ.t0, "walk", { dist: RJ.dist }]], jp.p.x, jp.p.z, fyaw(RJi, jp, RJ, JP));
    act(mia, t, [[0, "idle"], [RMi.t0, "walk", { dist: RMi.dist }], [RMi.t1 - 0.1, "idle", { off: 0.4 }], [at("m1"), "laughx"], [at("n5"), "idle", { off: 1.2 }], [at("b3"), "laugh"], [RM.t0, "walk", { dist: RM.dist }]], mp.p.x, mp.p.z, fyaw(RMi, mp, RM, MP));
    if (t < RJi.t0) jay.root.visible = false; if (t < RMi.t0) mia.root.visible = false;   // still inside the house
    if (t > T.slam + 0.3) { jay.root.visible = mia.root.visible = brock.root.visible = false; }
    if (t < T.slam) { if (jay.root.visible) holdPhone(phJ, jay, "R", t < RJ.t0 ? lH : null); if (mia.root.visible) holdPhone(phM, mia, "R", t < RM.t0 ? lH : null); drawUI(phJ, t, CHAT1, (1.2 + Math.max(0, t - at("n3")) * 0.21).toFixed(1) + "K"); drawUI(phM, t + 1.3, CHAT1.slice().reverse(), (0.8 + Math.max(0, t - at("n3")) * 0.13).toFixed(1) + "K");
      if (jay.root.visible) feed(phJ, t); if (mia.root.visible) feed(phM, t); }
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
    H.hudShow("count", Math.max(win(t, at("n4") + 0.8, at("m1") - 0.1, 0.4, 0.2), win(t, at("n5") + 0.2, at("b2") - 0.1, 0.3, 0.2))); $("cnt").textContent = Math.floor(cnt).toLocaleString("en-US"); $("usd").textContent = (Math.floor(cnt) / 100).toFixed(2);   // count HUD only over Leo, never on Mia's face
  } else {
    // ----- the shop -----
    const morning = t > at("n16") - 0.5;
    W.shopParts.clockHands(t < T.later ? 23.7 : t < at("n20") ? 9.2 + (t - at("n16")) / 3600 : 9.25 + 3 * smooth(clamp((t - at("n20")) / 2.6)));
    ovenSteel.forEach((m) => { const nw = t > at("n22") - 0.05, [mp, nm, rm] = m.userData.maps; m.color.set(nw ? 0xc9ced3 : 0x8d8a84); m.roughness = nw ? 0.22 : 0.45; m.metalness = nw ? 0.7 : 0.85;   /* new: smooth brushed steel, the old tread plate gone */
      if ((m.map === null) !== nw) { m.map = nw ? null : mp; m.normalMap = nw ? null : nm; m.roughnessMap = nw ? null : rm; m.needsUpdate = true; } });
    frameRec.visible = t > at("n22") + 1.9;
    const FB = t >= T.sold - 0.05 && t < at("n22") - 0.05; if (FB) H.grade.uniforms.uSepia.value = 0.7;   // that morning: a warm flashback
    const LS = S(-2.5, 0, 1.55);   // Leo at the counter (customer side), night
    // Leo: walks in, pours, reads, magnet; later behind the counter; bucket; flick
    if (t < T.later) {
      const RLs = route([S(0.25, 0, 4.5), S(-1.7, 0, 2.5), LS], T.shop - 0.9, 1.1), lr = RLs(t);
      act(leo, t, [[0, "walk", { dist: RLs.dist }], [RLs.t1 - 0.1, "idle"], [at("n11"), "think"], [T.mag - 0.1, "take", { once: true }], [T.mag + 1.4, "idle"], [at("n13c"), "excited", { speed: 0.7 }]], lr.p.x, lr.p.z, t < RLs.t1 - 0.3 ? lr.yaw : turn(lr.yaw, PI, t, RLs.t1 - 0.3, 0.5));
      // the bag: carried by its strap, tipped over the counter with both hands, righted, then set down at the counter's end
      // up onto the counter by its strap; both hands under its near edge; lid open; tipped away (the coins pour out of the mouth); righted, slid to the counter's end
      const tip = clamp((t - T.pourC + 0.6) / 0.6), rgt = mj(clamp((t - T.pourC - 1.6) / 0.9)), BAGR = S(-2.92, 1.05, 1.05), REST = S(-2.5, 1.05, 1.12), up0 = T.pourC - 1.5;
      if (t < up0) hang(leo, "R", bag, 0.4, 0.012);
      else if (t < T.pourC - 0.6) { const k = mj(clamp((t - up0) / 0.6)); hang(leo, "R", bag, 0.4, 0.012, 0); const h0 = bag.position.clone(); bag.position.copy(h0.lerp(REST, k)); bag.position.y += Math.sin(k * PI) * 0.12; bag.rotation.set(0, (1 - k) * (leo.root.rotation.y - PI / 2) + k * PI, 0); bag.updateMatrixWorld(true);
        strapGrasp(leo, "R", bag, 0.4, 0.012, 1 - smooth(clamp((t - T.pourC + 0.95) / 0.25)));
        const wu = smooth(clamp((t - T.pourC + 0.95) / 0.35)); if (wu > 0) for (const sd of ["L", "R"]) boxGrip(leo, sd, bag, BAGB, 0.12, { under: true, w: wu, oz: BAGB[2] - 0.05 }); }
      else { bag.userData.lid.rotation.x = -Math.min(smooth(clamp((t - T.pourC + 0.6) / 0.35)), 1 - smooth(clamp((t - T.pourC - 2.6) / 0.4))) * (1.6 + 2.0 * ease(tip) * (1 - rgt));   /* hinged on Leo's side; the open lid stays upright as the bag tips away, clear of the pour and the counter */ bag.position.copy(REST).add(V(0, 0.17 * Math.sin(Math.min(1, ease(tip)) * PI / 2) * (1 - rgt), 0)).lerp(BAGR, rgt); bag.rotation.set(-2.0 * ease(tip) * (1 - rgt), PI, 0);
        { const ca = Math.cos(bag.rotation.x), sa = Math.sin(bag.rotation.x); let lo = 0; for (const y of [0, 0.24]) for (const z of [-0.25, 0.25]) lo = Math.min(lo, y * ca - z * sa); bag.position.y = Math.max(bag.position.y, 1.09 - lo); }   /* held up clear: the low (hinge) edge never dips into the counter */
        bag.updateMatrixWorld(true);
        const rel = smooth(clamp((t - T.pourC - 2.5) / 0.35)); if (rel < 1) { boxGrip(leo, "L", bag, BAGB, 0.12, { under: true, oz: BAGB[2] - 0.05, w: 1 - rel }); boxGrip(leo, "R", bag, BAGB, 0.12, { under: true, oz: BAGB[2] - 0.05, w: (1 - rel) * (1 - rgt) }); } }
      bag.visible = true;
      // the magnet test: off the fridge, over a steel paper clip (it jumps up and sticks), then over the coin (nothing); then put down
      const CL = S(-2.12, 1.1, 1.22), CO = S(-2.37, 1.1, 1.05), MH = S(-2.72, 1.28, 1.3), MR = S(-2.2, 1.0545, 1.24);
      const mk = clamp((t - T.mag - 0.5) / 0.4), mv = clamp((t - T.mag - 0.9) / Math.max(0.3, T.clipJ - 0.15 - T.mag - 0.9)), mc = mj(clamp((t - T.clipJ - 0.55) / 0.8)), md = mj(clamp((t - T.mdown) / 0.5));
      if (t < T.mag + 0.5) mag.position.copy(MAG0); else if (mv <= 0) mag.position.copy(MAG0).lerp(MH, ease(mk)); else { mag.position.copy(MH).lerp(CL, mj(mv)).lerp(CO, mc); if (mc >= 1) mag.position.y = 1.088 + 0.003 * Math.sin(t * 5); mag.position.lerp(MR, md); }
      mag.rotation.set(mv > 0 ? -PI / 2 * mj(mv) : 0, PI / 2 * (1 - mj(mv)), 0); mag.visible = true; mag.updateMatrixWorld(true);
      lean(leo, 0.32 * mj(mv) * (1 - smooth(clamp((t - T.scl - 0.6) / 0.4))));
      if (t > T.mag + 0.1 && t < T.mdown + 0.9) { const my = V(0, 1, 0).transformDirection(mag.matrixWorld), mz = V(0, 0, 1).transformDirection(mag.matrixWorld); const toSh = leo.wpos("Bip01 L UpperArm").sub(mag.position);   // pinched: palm on the face toward him, fingers up its long side
        const pz = mz.clone().multiplyScalar(-(Math.sign(toSh.dot(mz)) || 1)); grasp(leo, "L", [{ M: mag, box: [0.025, 0.0175, 0.004] }], mag.position.clone().addScaledVector(pz, -0.03).addScaledVector(my, -0.07), my, pz, V(-1, -0.4, 0), { w: smooth(clamp((t - T.mag - 0.1) / 0.4)) * (1 - smooth(clamp((t - T.mdown - 0.5) / 0.3))), relax: 0.5 }); }
      // the clip: flat on the counter; at clipJ it snaps up to the magnet's underside and rides with it
      { const CL0 = S(-2.12, 1.0505, 1.22), u = t - T.clipJ; if (u < 0) { clip.position.copy(CL0); clip.rotation.set(0, 0.5, 0); }
        else { const bot = mag.position.clone().add(V(0.004, -0.0045 - 0.0005, 0)); const k = clamp(u / 0.07); clip.position.copy(CL0).lerp(bot, k * k); clip.rotation.set(0.25 * Math.sin(clamp(u / 0.3) * PI) * Math.exp(-u * 3), 0.5 + 0.4 * k, 0.06 * Math.sin(u * 30) * Math.exp(-u * 6));
          if (md > 0) { clip.position.copy(bot).lerp(MR.clone().add(V(0.038, -0.004, 0.0)), md); } if (Math.abs(u) < 0.017) ev("tick", t); }
        clip.visible = true; }
      // the scale: Leo pinches the coin off the pile and sets it on the plate; the display climbs to 3.11 g
      { const SC = S(-1.95, 1.05, 0.98); scaleK.position.copy(SC); scaleK.rotation.set(0, 0, 0); scaleK.visible = true; const plate = SC.clone().add(V(0, scaleK.userData.plateY + W.COIN_H / 2, scaleK.userData.plateZ));
        const g = t < T.scl ? 0 : Math.min(3.11, 3.11 * (1 - Math.exp(-(t - T.scl) * 9)) + 0.04 * Math.sin((t - T.scl) * 40) * Math.exp(-(t - T.scl) * 6)); scaleK.userData.show(Math.max(0, g));
        if (t > T.sc0 - 0.5 && t < T.scl + 0.7) { const f = fwd(leo), rt = V(-f.z, 0, f.x), from = V(SPX, SPY + 0.02, SPZ), over = plate.clone().add(V(0, 0.03, 0)), k = mj(clamp((t - T.sc0) / 0.75)), w = smooth(clamp((t - T.sc0 + 0.5) / 0.4)) * (1 - smooth(clamp((t - T.scl - 0.25) / 0.4)));
          const hp = from.clone().lerp(over, k).add(V(0, Math.sin(k * PI) * 0.05, 0)); leo.ik("R", "arm", palm(leo, "R").lerp(hp.clone().addScaledVector(f, 0.02), w), rt.clone().add(V(0, -1, 0)));
          if (t > T.sc0 && t < T.scl) { pinchCoin(leo, "R", special, V(0, 1, 0).addScaledVector(f, -0.6).normalize(), f.clone().add(V(0, -0.7, 0)).normalize()); }
          else if (t >= T.scl) pinchCoin(leo, "R", special, V(0, 1, 0), f.clone().add(V(0, -0.7, 0)).normalize(), clamp((t - T.scl) / 0.1)); }
        if (t >= T.scl) { const u = t - T.scl; special.position.copy(plate).add(V(0, Math.max(0, 0.02 - 4.9 * u * u), 0)); special.rotation.set(0, 0.8, 0); special.visible = true; if (Math.abs(u - 0.064) < 0.017) ev("tick", t); } }
    } else {
      // two days later Leo leans on the customer side of the counter (he watches the stream on his phone); the full bucket stands on the counter.
      // n18: two steps to the bucket, lifts it by the bail, two steps to the pile spot, tips it with both hands at the walls; then lets it drop.
      const L0 = S(-1.2, 0, 1.62), LB = S(-0.98, 0, 1.68), LD = S(-1.45, 0, 2.05), BK = S(-0.62, 1.05, 1.12);
      const RL1 = route([L0, LB], at("n18") - 0.45, 0.7), RL2 = route([LB, LD], T.lift2 + 0.45, 0.8);
      const lr = t < RL2.t0 ? RL1(t) : RL2(t), lp = lr.p;
      const yB = yawTo(L0, BP), ly = t < at("n16") ? PI : t < RL1.t0 ? turn(PI, yB, t, at("n16") + 0.4, 0.7) : t < RL1.t1 ? lr.yaw : t < RL2.t0 ? turn(lr.yaw, 1.75, t, RL1.t1 - 0.2, 0.4) : t < RL2.t1 ? lr.yaw : t < T.dump + 3.0 ? turn(lr.yaw, -1.3, t, RL2.t1 - 0.3, 0.5) : t < T.out ? turn(-1.3, yawTo(LD, BP), t, T.dump + 3.0, 0.6) : turn(yawTo(LD, BP), yawTo(LD, brockAt(T.flick2)), t, T.out, 0.7);
      act(leo, t, [[T.later, "idle"], [RL1.t0, "walk", { dist: RL1.dist }], [RL1.t1 - 0.1, "idle"], [RL2.t0, "walk", { dist: RL2.dist }], [RL2.t1 - 0.1, "idle"], [at("l1"), "cocky"], [at("n19"), "idle"], [T.out, "cool"], [at("l2"), "idle"]], lp.x, lp.z, ly);
      if (t > at("n18") - 0.5) { const dk = clamp((t - T.dump + 0.5) / 0.5);
        if (t < T.lift2) { bucketB.position.copy(BK); bucketB.rotation.set(0, 0.3, 0); bucketB.updateMatrixWorld(true); const hb = bucketB.children[4], apex = V(0, 0.19, 0).applyMatrix4(hb.matrixWorld); const bar = V(1, 0, 0).transformDirection(hb.matrixWorld);
          const inw = bar.clone().cross(V(0, 1, 0)).normalize(); if (inw.dot(leo.root.position.clone().sub(apex).setY(0)) < 0) inw.negate();
          grasp(leo, "R", [{ M: hb, cap: [[-0.05, 0.19, 0], [0.05, 0.19, 0], 0.004] }], apex.clone().addScaledVector(inw, -0.075).add(V(0, 0.03, 0)), inw, V(0, -1, 0), V(1, -0.6, 0.4), { w: smooth(clamp((t - T.lift2 + 0.45) / 0.4)), relax: 0.4 }); }
        else if (t < T.dump - 0.5) { hang(leo, "R", bucketB, 0.51, 0.006); if (t < T.lift2 + 0.25) bucketB.position.lerp(BK, 1 - smooth((t - T.lift2) / 0.25)); }
        else if (t < T.dump + 2.5) { const c = S(-1.8, 1.05, 2.12); bucketB.position.copy(c); bucketB.rotation.set(0, 0, 0); bucketB.rotation.z = 2.4 * ease(dk) * (1 - clamp((t - T.dump - 1.8) / 0.6)); bucketB.translateY(-0.16);
          bucketB.updateMatrixWorld(true); pail(leo, "R", bucketB, V(0, 0, -1), V(0.3, -0.6, -1)); pail(leo, "L", bucketB, V(0, 0, 1), V(0.3, -0.6, 1)); }   // both hands on the walls at the tipping axis
        else { const u = t - T.dump - 2.5, y0 = 0.89, tl = Math.sqrt(2 * y0 / 9.8), yy = u < tl ? y0 - 4.9 * u * u : Math.abs(Math.sin((u - tl) * 14)) * 0.03 * Math.exp(-(u - tl) * 8);   // he lets the empty bucket drop, as Brock did
          bucketB.position.set(W.SH.x - 1.8, yy, 2.12); bucketB.rotation.set(0, 0, u > tl ? 0.07 * Math.sin((u - tl) * 22) * Math.exp(-(u - tl) * 5) : 0); if (Math.abs(u - tl) < 0.017) ev("thud", t); }
        bucketB.visible = true; } else if (t > T.later - 0.02) { bucketB.position.copy(BK); bucketB.rotation.set(0, 0.3, 0); bucketB.visible = true; }
    }
    // the counter pour (the bag) + the 1943 coin on top, its glint
    if (t > T.pourC && t < T.later) { pile(fieldC, pourC, [], stacksB, V(), 0, t - T.pourC, 0); stacksB.visible = false; }
    if (t > T.pourC + 1.0 && t < T.sc0) { special.position.set(SPX, SPY + W.COIN_H * 0.6, SPZ); special.rotation.set(0.04, 0.8, 0.02); special.visible = true; }
    if (t > T.later) special.visible = false;
    if (t > T.glint - 0.6 && t < at("n13b")) { const g = clamp((t - T.glint + 0.6) / 1.6); glint.position.set(W.SH.x - 2.37 + lerp(-0.5, 0.5, g), 1.6, 1.4); glint.target.position.set(W.SH.x - 2.37, 1.06, 1.05); glint.intensity = 6 * Math.sin(clamp(g) * PI) + (t > at("n10") ? 2.5 : 0); }
    // the receipt slid across the counter
    if (t > T.rcpt && t < at("n22")) { const k = ease(clamp((t - T.rcpt - 0.15) / 0.9)); receipt.position.copy(S(-1.48, 1.051, 1.22).lerp(S(-1.98, 1.051, 1.3), k)); receipt.rotation.set(-PI / 2, 0, 0.5 - 0.3 * k); receipt.visible = true; }
    if (t > T.rcpt - 0.45 && t < T.rcpt + 1.5) { const w = smooth(clamp((t - T.rcpt + 0.45) / 0.4)) * (1 - smooth(clamp((t - T.rcpt - 1.1) / 0.4))), f = fwd(leo), rt = V(-f.z, 0, f.x);   // his fingers flat on it, pushing it along
      const on = (receipt.visible ? receipt.position.clone() : S(-1.48, 1.051, 1.22)).add(V(0, 0.012, 0)); grasp(leo, "R", [{ M: W.shopParts.top, box: [3.1, 0.025, 0.4] }], on.clone().addScaledVector(f, -0.06).add(V(0, 0.03, 0)), on.clone().sub(leo.wpos("Bip01 R UpperArm")).setY(0).normalize(), V(0, -1, 0), rt.clone().add(V(0, -1, 0)), { w, relax: 0.15 }); }
    // Brock and friends: in through the kicked door; the floor pile; counting; the 1982
    if (t > at("n16")) {
      // the kick: the door bursts open onto its floor stop, rebounds, and stays open; the bell over it jangles
      { const u = t - T.kick; W.shopParts.doorG.rotation.y = u < 0 ? 0 : u < 0.2 ? 1.42 * out(u / 0.2) : 1.42 - 0.16 * Math.abs(Math.sin((u - 0.2) * 11)) * Math.exp(-(u - 0.2) * 5);
        W.shopParts.bell.rotation.z = u > 0 ? 0.55 * Math.sin(u * 26) * Math.exp(-u * 3.2) : 0; if (Math.abs(u) < 0.017) { ev("kick", t); ev("bell", t + 0.05); } if (Math.abs(u - 0.2) < 0.017) ev("thud", t); }
      const BP = S(-2.2, 0, 2.38), KP = S(0.15, 0, 5.7);
      const RK1 = route([S(0.15, 0, 9.2), KP], T.kick - 0.5 - 2.75, 1.5), RK2 = route([KP, S(-0.15, 0, 4.4), BP], T.kick + 0.35, 1.3), RK3 = route([BP, S(-0.45, 0, 4.1), S(-0.15, 0, 6.4)], T.out, 0.95);
      const hitT = T.flick2 + 0.45, kr = t < RK2.t0 ? RK1(t) : t < T.out ? RK2(t) : RK3(Math.min(t, hitT + 0.25)); let bp = kr.p;   // the pennies hit: he takes one more step and stops
      const yH = RK3(hitT).yaw, dfL = ((yawTo(bp, leo.root.position) - yH + PI * 3) % (PI * 2)) - PI, yBack = yH + Math.sign(dfL) * Math.min(Math.abs(dfL), 1.05);
      const kneel = t > T.kneel && t < T.out;
      act(brock, t, [[0, "walkF", { dist: RK1.dist }], [RK1.t1 - 0.12, "angryIdle", { blend: 0.25 }], [RK2.t0, "walkF", { dist: RK2.dist, blend: 0.3 }], [RK2.t1 - 0.1, "angry"], [at("b4") + 1.6, "angryIdle"], [at("b5") - 0.2, "call"], [at("n18"), "angryIdle"], [at("l1"), "deny"], [T.kneel, "crouchIn", { once: true }], [T.kneel + 1.2, "crouchG", { speed: 1.5 }], [T.hold, "cheer", { once: true, speed: 0.8 }], [at("n21") + 0.6, "crouch"], [T.out, "walk", { dist: (tt) => RK3.dist(Math.min(tt, hitT + 0.25)) }], [hitT + 0.2, "angryIdle", { blend: 0.35 }]],
        bp.x, bp.z, t < RK2.t0 ? PI : t < T.out ? (t < RK2.t1 ? kr.yaw : turn(kr.yaw, PI, t, RK2.t1 - 0.3, 0.5)) : t < hitT + 0.15 ? kr.yaw : turn(yH, yBack, t, hitT + 0.15, 0.55));
      if (t > T.kick - 0.5 && t < T.kick + 0.45) {   // the front kick: knee up (chamber), the heel drives the kick plate, then the foot comes down a step ahead
        const u = t - T.kick, f = V(0, 0, -1), hipF = brock.wpos("Bip01 R Foot"), C = V(KP.x + 0.02, 0.27, 5.03 + 0.14), CH = KP.clone().add(V(-0.08, 0.46, -0.12)), LAND = KP.clone().add(V(-0.1, 0.09, -0.32));
        const tg = u < -0.2 ? hipF.clone().lerp(CH, smooth((u + 0.5) / 0.3)) : u < 0 ? CH.clone().lerp(C, ease((u + 0.2) / 0.2)) : u < 0.1 ? C.clone().add(V(0, 0, -0.08 * (u / 0.1))) : C.clone().add(V(0, 0, -0.08)).lerp(LAND, smooth((u - 0.1) / 0.35));
        const w = smooth(clamp((u + 0.5) / 0.12)) * (1 - smooth(clamp((u - 0.32) / 0.13))); brock.ik("R", "leg", hipF.lerp(tg, w), f.clone().add(V(0, 0.6, 0))); lean(brock, -0.12 * w); }
      if (t > at("b5") - 0.3 && t < at("n18") + 0.3) { // the call: phone at his right ear, his hand round it (owner v3: "why doesn't he have a hand on the phone")
        const hd = headP(brock), f = fwd(brock), rt = V(-f.z, 0, f.x), up = clamp((t - at("b5") + 0.3) / 0.45);
        const ear = hd.clone().addScaledVector(rt, 0.095).addScaledVector(f, 0.035).add(V(0, 0.02, 0)), low = brock.wpos("Bip01 R Forearm").lerp(palm(brock, "R"), 0.9);
        phB.position.copy(low.lerp(ear, ease(up))); phB.up.set(0, 1, 0); phB.lookAt(hd.x, phB.position.y, hd.z); phB.rotateX(0.35 * ease(up)); phB.visible = true; phB.updateMatrixWorld(true);
        const back = V(0, 0, -1).transformDirection(phB.matrixWorld), pu = V(0, 1, 0).transformDirection(phB.matrixWorld);
        grasp(brock, "R", PHONE(phB), phB.position.clone().addScaledVector(pu, -0.08).addScaledVector(back, 0.02), pu.clone().addScaledVector(back, -0.3), back.clone().multiplyScalar(-1), rt.clone().add(V(0, -1, 0)), { relax: 0.3 }); }
      // the friends: behind him on the sidewalk, in after the kick, to their spots; they walk out during the sale (the last toss: Leo and Brock alone)
      const JS = S(-1.3, 0, 2.95), MS = S(-3.05, 0, 2.95);
      const RJa = route([S(0.75, 0, 9.5), S(0.7, 0, 6.5)], T.kick - 0.3 - 2.6, 1.4), RJb = route([S(0.7, 0, 6.5), S(0.05, 0, 4.5), JS], T.kick + 0.9, 1.2), RJc = route([JS, S(-0.05, 0, 4.3), S(-0.1, 0, 6.9)], T.leave, 1.2);
      const RMa = route([S(-0.5, 0, 10.0), S(-0.45, 0, 6.6)], T.kick - 0.1 - 2.6, 1.4), RMb = route([S(-0.45, 0, 6.6), S(-0.2, 0, 4.4), MS], T.kick + 1.45, 1.2), RMc = route([MS, S(-0.3, 0, 4.2), S(-0.35, 0, 7.0)], T.leave + 0.3, 1.2);
      const fr3 = (P, Ra, Rb, Rc, list) => { const r = t < Rb.t0 ? Ra(t) : t < Rc.t0 ? Rb(t) : Rc(t); const settled = t >= Rb.t1 && t < Rc.t0;
        act(P, t, [[0, "walk", { dist: Ra.dist }], [Ra.t1 - 0.1, "idle"], [Rb.t0, "walk", { dist: Rb.dist }], ...list, [Rc.t0, "walk", { dist: Rc.dist }]], r.p.x, r.p.z, settled ? turn(r.yaw, yawTo(r.p, BP), t, Rb.t1 - 0.3, 0.6) : t < Ra.t1 ? r.yaw : t < Rb.t0 ? PI : r.yaw); };
      if (t < RMc.t1 + 0.2) { fr3(jay, RJa, RJb, RJc, [[RJb.t1 - 0.1, "idle"], [at("j2"), "laugh"], [at("n20"), "idle", { off: 1.2 }], [at("n21") + 0.5, "laughx"]]);
        fr3(mia, RMa, RMb, RMc, [[RMb.t1 - 0.1, "idle"], [at("n21") + 0.5, "laughx"]]);
        const bH = headP(brock).add(V(0, -0.15, 0));
        if (t > RJb.t1 - 0.2 && t < T.leave) { holdPhone(phJ, jay, "R", bH); drawUI(phJ, t, CHAT2, (1.1 + clamp((t - at("n19")) / (T.hold - at("n19"))) * 0.9).toFixed(1) + "M", "rich boy counts pennies"); feed(phJ, t); }
        if (t > RMb.t1 - 0.2 && t < T.leave + 0.3) { holdPhone(phM, mia, "R", bH); drawUI(phM, t + 2, CHAT2.slice().reverse(), "2.0M"); feed(phM, t); } }
      // the floor pile at his feet, then his stacks
      const bc = t < T.kneel + 1.4 ? 0 : t < T.hold ? 2400 * smooth(clamp((t - T.kneel - 1.4) / (T.hold - T.kneel - 1.4))) : 2400;
      if (t > T.dump - 0.3) pile(fieldB, pourB, ordB, stacksA, S(-2.65, 0, 2.05), -0.2, t - T.dump + 0.3, t < at("n22") ? bc : 2400);
      if (kneel && t > T.kneel + 1.4 && t < T.hold) { const ph = (t * 2.6) % 1, a = S(-2.0, 0.03, 1.95), b = S(-2.45, 0.05, 2.15); const p = a.clone().lerp(b, smooth(ph < 0.5 ? ph * 2 : 2 - ph * 2)); p.y += Math.sin(ph * 2 * PI) ** 2 * 0.06; brock.ik("L", "arm", p, V(-1, 0.3, 0)); grip(brock, "L", ph < 0.5 ? 0.55 : 0.1);
        if (ph > 0.03 && ph < 0.5) { held.position.copy(palm(brock, "L")).add(V(0, -0.012, 0)); held.rotation.set(0.4, t * 3, 0); held.visible = true; } }
      // the shiny one: pinched by its edge and thrust up at the phones (he screams), then brought close: 1982
      if (t > T.hold - 0.3 && t < T.out && !FB) { const hd = headP(brock), f = fwd(brock), rt = V(-f.z, 0, f.x), up = t < at("n21") - 0.25, rw = smooth(clamp((t - T.hold + 0.3) / 0.35));
        const toPh = phJ.position.clone().sub(hd).normalize(), tgt = up ? hd.clone().addScaledVector(toPh.clone().setY(0).normalize().addScaledVector(f, 0.6).normalize(), 0.5).add(V(0, 0.2 + 0.012 * Math.sin(t * 13), 0)) : hd.clone().addScaledVector(f, 0.27).addScaledVector(rt, 0.06).add(V(0, -0.05, 0));
        brock.ik("R", "arm", palm(brock, "R").lerp(tgt, rw), rt.clone().add(V(0, -1, 0)).addScaledVector(f, -0.3));
        pinchCoin(brock, "R", shiny, up ? CAMD(tgt) : f.clone().addScaledVector(rt, 0.3).normalize(), V(0, 1, 0).addScaledVector(f, up ? 0.2 : 0.35).addScaledVector(rt, up ? 0.1 : -0.2));
        sparkle(shiny, t, t < at("n21") ? 0.25 + 0.75 * Math.exp(-Math.max(0, t - T.hold) * 1.6) : 0.3); }
    }
    if (t > at("n18")) {   // after Brock is posed: Leo's toss aims at his back
      // three pennies at Brock's back
      if (brock.root.visible) toss(leo, "R", t, T.flick2, brock.wpos("Bip01 Spine2"));
      if (t > T.flick2 - 0.7) flick.forEach((c, i) => { const u = t - T.flick2 - i * 0.05, sh = leo.wpos("Bip01 R UpperArm"); const to = brock.root.visible ? brock.wpos("Bip01 Spine2") : S(-0.6, 1.2, 4.0); const from = u < 0 ? palm(leo, "R").add(V(0.01 * i, 0.012, 0)) : sh.clone().addScaledVector(to.clone().sub(sh).normalize(), 0.48); if (u < 0) { c.position.copy(from); c.visible = true; return; }
        if (u < 0.35) { c.position.lerpVectors(from, to, u / 0.35); c.position.y += Math.sin(u / 0.35 * PI) * 0.2; c.rotation.set(u * 40, 0, u * 20); flGl[i].position.copy(c.position); flGl[i].material.opacity = 1; flGl[i].scale.setScalar(0.09); flGl[i].visible = true; } else { const v = Math.min(u - 0.35, 0.5); c.position.copy(to).add(V(0.05 * i, -to.y * (v / 0.5) ** 2 + 0.0008, -0.15 * v)); c.rotation.set(0, i, 0); }
        c.visible = true; if (Math.abs(u - 0.35) < 0.017) ev("ping", t); });
    }
    // faces
    const coinT = () => S(-2.37, 1.06, 1.05);
    if (FB) { for (const P of [brock, jay, mia]) P.root.visible = false; for (const o of [phJ, phM, phB, fieldB, fieldC, stacksA, stacksB, receipt, held, ...flick]) o.visible = false; flGl.forEach((g) => (g.visible = false));   // the flashback holds only Leo, at the prep table
      act(leo, t, [[0, "idle"]], W.SH.x + 1.6, -2.88, PI); }
    if (t > T.later - 0.02 && t < T.dump - 0.45) fillB.visible = true;   // the bucket on the counter, then in Leo's hand, is full
    // flashback, that morning: back from the auction, Leo drops a shiny 1982 cent into the bucket
    if (FB) { if (t >= T.swap) { bucketB.position.copy(S(1.6, 0.94, -3.42)); bucketB.rotation.set(0, 0.4, 0); bucketB.visible = true; fillB.visible = true; bucketB.updateMatrixWorld(true);
        const top = S(1.6, 0.94 + 0.2715, -3.42), f = fwd(leo), rt = V(-f.z, 0, f.x), cam = S(2.05, 1.5, -2.75);
        const reach = smooth(clamp((t - T.rel + 1.7) / 0.8)), back = smooth(clamp((t - T.rel - 0.5) / 0.8)), op = clamp((t - T.rel) / 0.12);
        const over = top.clone().add(V(0, 0.15, 0)).addScaledVector(f, -0.04).addScaledVector(rt, 0.06);
        leo.ik("R", "arm", palm(leo, "R").lerp(over, reach * (1 - back)), rt.clone().add(V(0, -1, 0)));
        const show = cam.clone().sub(over).normalize(), fd = f.clone().add(V(0, -0.6, 0)).addScaledVector(rt, -0.2);
        if (t < T.rel) { if (reach > 0.3) { pinchCoin(leo, "R", shiny, show, fd); sparkle(shiny, t, 0.35 * reach); } }
        else { if (reach * (1 - back) > 0.5) pinchCoin(leo, "R", shiny, show, fd, op);
          if (!T.rel0) { /* where it left the fingers */ } const u = t - T.rel, y0 = over.y - 0.03, yl = top.y + W.COIN_H * 0.5 + 0.002, tl = Math.sqrt(2 * (y0 - yl) / 9.8);
          const k = Math.min(u, tl); shiny.position.set(over.x - 0.02 * k, Math.max(yl, y0 - 4.9 * k * k), over.z + 0.015 * k); const sp = Math.min(1, u / tl);
          shiny.quaternion.setFromUnitVectors(V(0, 1, 0), show.clone().lerp(V(0, 1, 0), sp).normalize()); if (u > tl) shiny.rotation.set(0.05, 0.7, 0.03); shiny.visible = true;
          sparkle(shiny, t, u > tl ? 0.9 * Math.exp(-(u - tl) * 1.2) + 0.25 : 0.3); if (Math.abs(u - tl) < 0.017) ev("clink", t); } } }
    gaze(leo, t, [[T.shop, () => S(-2.5, 1.1, 1.1), 0.5], [at("n9"), coinT], [at("n12"), () => MAG0.clone()], [T.mag + 1.0, coinT], [T.scl + 0.5, () => special.position.clone(), 0.7], [at("n16"), HEAD(brock)], [at("n17"), () => receipt.position.clone()], [at("b5"), HEAD(brock)],
      [at("n18") + 0.3, null], [T.dump - 0.6, () => S(-1.95, 0, 1.95)], [at("l1"), HEAD(brock)], [at("n19"), HEAD(brock, -0.1)], [T.out, HEAD(brock)], [at("l2"), HEAD(brock), 0.8]]);
    if (FB) gaze(leo, t, [[0, () => S(0.2, 1.75, -4.6), 0.6], [T.rel - 2.0, () => S(1.6, 1.21, -3.42), 0.9], [fr("s2", 0.78), () => S(1.3, 1.62, -4.6), 0.8]]);   // a knowing look off (he will be back), then down to the bucket
    gaze(brock, t, [[0, HEAD(leo)], [at("b4"), HEAD(leo)], [at("n17"), () => receipt.position.clone()], [at("b5"), HEAD(leo), 0.3], [at("n18") + 0.5, HEAD(leo)], [T.dump - 0.2, () => S(-1.95, 0, 1.95)], [at("l1"), HEAD(leo)],
      [T.kneel + 0.6, () => S(-2.1, 0, 2.0)], [T.hold - 0.3, HEAD(jay)], [at("n21") + 0.6, () => shiny.position.clone()], [T.out, null], [T.flick2 + 0.6, HEAD(leo)]]);
    gaze(jay, t, [[0, HEAD(brock)], [T.kick + 2.4, () => phJ.position.clone(), 0.7], [at("j2"), HEAD(brock, -0.2)], [at("n20"), () => phJ.position.clone(), 0.7]]);
    gaze(mia, t, [[0, HEAD(brock)], [T.kick + 2.6, () => phM.position.clone(), 0.7], [at("n21") + 0.5, HEAD(brock, -0.2)]]);
    face(leo, t, [[0, E.hurt], [at("n9"), E.calm], [T.glint - 0.3, E.focus], [at("n10"), E.shock], [at("n11"), E.focus], [at("n13b"), E.shock], [at("n13c"), E.grin], [T.later, E.calm], [T.swap, E.smirk], [at("n22") - 0.05, E.calm], [at("n16"), E.stern], [at("n17"), E.smirk], [at("l1"), E.smirk], [at("n19"), E.calm], [at("n21"), E.laugh], [T.out, E.smirk], [at("l2"), E.grin]], ["l1", "l2"]);
    face(brock, t, [[0, E.angry], [at("b5") + 1.4, E.angry], [at("l1"), E.stern], [T.kneel, E.focus], [T.hold - 0.3, E.joy], [at("n21") - 0.2, E.greedy], [at("n21") + 0.4, E.shock], [at("n21") + 1.2, E.hurt], [T.out, E.hurt], [T.flick2 + 0.5, E.angry]], ["b4", "b5"]);
    face(jay, t, [[0, E.grin], [at("j2"), E.laugh], [at("n20"), E.grin], [at("n21") + 0.5, E.laugh]], ["j2"]);
    face(mia, t, [[0, E.grin], [at("n21") + 0.5, E.laugh]]);
    // phones on screen
    H.hudShow("search", win(t, at("n11") + 0.3, end("n11") + 0.2, 0.35, 0.3)); $("q").textContent = "1943 copper penny".slice(0, Math.floor(clamp((t - at("n11") - 0.4) / 1.0) * 17));
    H.hudShow("post", win(t, at("n14") + 1.5, at("n15") + 2.4, 0.35, 0.3));
    { const pz = clamp((t - at("n15") - 0.15) / 0.7), fi = pz > 0 ? 17 : 3 + (Math.floor((t - at("n14")) * 12) % 21);   // the stream plays (12 fps), then pauses at 2:14 and zooms on the coin
      $("vclip").style.backgroundPosition = `${(fi % 6) * 20}% ${Math.floor(fi / 6) * (100 / 3)}%`; $("vclip").style.transform = `scale(${1 + 1.6 * ease(pz)})`;
      $("vring").style.opacity = clamp((t - at("n15") - 0.8) / 0.3); $("vring").style.transform = `scale(${1 + 0.25 * Math.max(0, 1 - (t - at("n15") - 0.8) / 0.3)})`; $("vpause").style.opacity = pz > 0 ? 1 : 0; $("vbar").style.width = (pz > 0 ? 40.5 : 38 + ((t - at("n14")) % 1.75)) + "%"; } $("views").textContent = (Math.min(6.2, 0.4 + clamp((t - T.later) / 2.6) * 5.8)).toFixed(1) + "M";
    $("topc").style.background = t > at("n15") - 0.1 ? "rgba(108,204,255,.14)" : "transparent";
  }
  // ----- two days later, night, the rich kid's hallway: he watches the replay; the top comment; he freezes (owner 2026-12-14) -----
  if (t >= T.later - 0.02 && t < at("n16") - 0.05) {
    W.SHOP.visible = W.AUCT.visible = false; W.PORCH.visible = true; porchKey(); W.door.rotation.y = 0; H.r.toneMappingExposure = 0.9;
    for (const P of [...Object.values(PEOPLE), ...EXTRA]) P.root.visible = false; for (const o of [special0, held, pbox, bag, bucketA, bucketB, capM, mag, doughM, receipt, special, shiny, phJ, phM, phB, fieldA, fieldB, fieldC, stacksA, stacksB, scaleK, clip, ...flick]) o.visible = false; flGl.forEach((g) => (g.visible = false)); glintS.visible = false;
    const HP = V(0.35, 0, -2.0), shock = at("n15") + 0.9;
    act(brock, t, [[0, "idle"], [shock, "nervous", { blend: 0.3 }], [at("b0") - 0.1, "deny", { speed: 0.9 }]], HP.x, HP.z, 0.25);
    lean(brock, -0.08 * smooth(clamp((t - shock) / 0.3)));   // he pulls back from the screen
    holdPhone(phN, brock, "R", HP.clone().add(V(Math.sin(0.25), 0, Math.cos(0.25)).multiplyScalar(2)).setY(1.0));   // held out in front of his chest whatever his head does
    gaze(brock, t, [[0, () => phN.position.clone(), 0.9], [at("b0") + 0.3, () => phN.position.clone().add(V(0, 0.25, 0)), 0.6]]);
    face(brock, t, [[0, E.smirk], [at("n15") - 0.2, E.focus], [shock, E.shock], [at("b0") + 0.6, E.hurt]], ["b0"]);
  }
  // ----- that morning, the saleroom: the real 1943 under the hammer -----
  if (t >= at("s1") - 0.05 && t < T.swap - 0.05) {
    W.SHOP.visible = W.PORCH.visible = false; W.AUCT.visible = true; auctKey(); H.grade.uniforms.uSepia.value = 0.7;
    for (const P of Object.values(PEOPLE)) P.root.visible = false; for (const o of [special0, phN, held, pbox, bag, bucketA, bucketB, capM, mag, doughM, receipt, special, shiny, phJ, phM, phB, fieldA, fieldB, fieldC, stacksA, stacksB, scaleK, clip, printF, printB, ...flick]) o.visible = false;
    const A = (x, y, z) => V(W.AU.x + x, y, z), a0 = at("s1"), LEC = A(0.9, 1.4, -2.6);
    act(leo, t, [[0, "idle"], [T.ham - 0.25, "cheer", { once: true, speed: 1.15 }]], A(-0.25, 0, -0.55).x, -0.55, yawTo(A(-0.25, 0, -0.55), A(-1.0, 0, -4.4)));
    act(auc, t, [[0, "excited", { speed: 0.8 }], [T.ham + 0.6, "idle"]], A(0.9, 0, -3.05).x, -3.05, 0);
    const BP = [A(-1.1, 0, 0.55), A(-0.5, 0, 0.95), A(0.1, 0, 0.45)], ups = [[a0 + 0.2, 0], [a0 + 0.95, 1], [a0 + 1.7, 2], [a0 + 2.45, 0]], bids = [820000, 900000, 960000, 1040000];
    let bid = 750000; ups.forEach(([u0], i) => { if (t > u0 + 0.25) bid = bids[i]; });
    bidders.forEach((P, i) => { act(P, t, [[0, "idle", { off: i * 1.3 }]], BP[i].x, BP[i].z, yawTo(BP[i], LEC)); P.root.visible = true;
      let w = 0; for (const [u0, j] of ups) if (j === i) w = Math.max(w, smooth(clamp((t - u0) / 0.25)) * (1 - smooth(clamp((t - u0 - 0.85) / 0.3))));
      const f = fwd(P), rt = V(-f.z, 0, f.x), sh = P.wpos("Bip01 R UpperArm"), up = sh.clone().add(V(0, 0.42, 0)).addScaledVector(f, 0.18).addScaledVector(rt, -0.08);
      if (w > 0) P.ik("R", "arm", palm(P, "R").lerp(up, w), rt.clone().add(V(0, -1, 0))); grip(P, "R", 0.85);
      const pd = paddles[i], hp = palm(P, "R"); pd.position.copy(hp).add(V(0, -0.04, 0)); pd.up.set(0, w > 0.5 ? 1 : -1, 0); pd.lookAt(w > 0.5 ? LEC : hp.clone().addScaledVector(f, 1)); if (w <= 0.5) pd.position.add(V(0, 0.06, 0)); pd.visible = true; });
    // the gavel in the auctioneer's right fist: lifted, then down on the block at "a million"
    { const B = W.auct.block.position.clone().add(W.AUCT.position), hit = B.clone().add(V(0, 0.0125 + 0.028, 0)), u = t - T.ham;
      const lift = u < -0.45 ? 0 : u < -0.12 ? smooth((u + 0.45) / 0.33) : u < 0 ? 1 - ((u + 0.12) / 0.12) ** 2 : u < 0.25 ? 0.12 * Math.sin(u / 0.25 * PI) : 0;
      const a = V(0, Math.sin(0.9 * lift), Math.cos(0.9 * lift)).normalize(), head = hit.clone().add(V(0, 0.2 * lift + (u > 0.4 ? 0.03 : 0), 0)), hand = head.clone().addScaledVector(a, -0.16);
      const f = fwd(auc), rt = V(-f.z, 0, f.x); auc.ik("R", "arm", hand, rt.clone().add(V(0, -1, 0))); for (const k of [1, 2, 3, 4]) curlF(auc, "R", k, 2.6); curlF(auc, "R", 0, 1.2);
      const hp = palm(auc, "R"), X = a.clone(), Y = V(0, 1, 0).addScaledVector(X, -X.y).normalize(), Z = X.clone().cross(Y); W.auct.gavel.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, Z)); W.auct.gavel.position.copy(hp).addScaledVector(a, 0.16).sub(W.AUCT.position);   // the gavel lives in the AUCT group
      if (Math.abs(u) < 0.017) ev("gavel", t); }
    W.auct.draw(bid, t > T.ham, t);
    gaze(leo, t, [[0, () => A(-1.3, 2.1, -4.4)], [a0 + 1.5, () => LEC.clone().add(V(0, 0.3, 0))], [T.ham + 0.4, () => CAMP && CAMP.clone(), 0.7]]);
    gaze(auc, t, [[0, () => headP(bidders[0])], [a0 + 0.95, () => headP(bidders[1])], [a0 + 1.7, () => headP(bidders[2])], [a0 + 2.45, () => headP(bidders[0])], [T.ham - 0.5, () => W.auct.block.position.clone().add(W.AUCT.position)], [T.ham + 0.3, () => headP(bidders[0])]]);
    face(leo, t, [[0, E.calm], [a0 + 1.6, E.focus], [T.ham, E.joy], [T.ham + 0.8, E.grin]]); face(auc, t, [[0, E.grin], [T.ham, E.smirk]]);
  }
  // ----- cold open: the million-dollar cent itself, upright on black velvet, turning in a spotlight -----
  if (t < T.cold) { W.SHOP.visible = W.PORCH.visible = false; W.AUCT.visible = true; auctKey(); H.key.intensity = 0.5; for (const P of [...Object.values(PEOPLE), ...EXTRA]) P.root.visible = false;
    for (const o of [special0, phN, held, pbox, bag, bucketA, bucketB, capM, mag, doughM, receipt, special, shiny, phJ, phM, phB, fieldA, fieldB, fieldC, stacksA, stacksB, scaleK, clip, printF, printB, ...flick, ...paddles]) o.visible = false;
    special.position.set(W.AU.x - 4.0, 1.051 + W.COIN_R, 3.8); special.rotation.set(PI / 2, 0, 0); special.rotateZ(0); special.rotateOnWorldAxis(V(0, 1, 0), 0.5 - 0.25 * t / T.cold); special.visible = true;   // coin seated 3 mm into the stand's slot
    glintS.position.copy(special.position).add(V(0.004, 0.005, 0.002)); sparkle(special, t, 0.5 + 0.5 * Math.sin(clamp(t / T.cold) * PI)); glintS.scale.setScalar(0.014 + 0.006 * Math.sin(t * 3)); glintS.material.opacity *= 0.55; glintS.position.copy(special.position).add(V(-0.004, 0.005, 0.003)); }
  H.title(t, T.later + 0.1, T.later + 2.2, "", "Two days later", 1560);
  H.title(t, at("n16"), at("n16") + 1.8, "", "The next morning", 1560);
  H.title(t, at("n20") + 0.1, at("n20") + 2.0, "", "Three hours later", 170);
  H.title(t, T.sold + 0.1, T.sold + 2.0, "", "That morning", 1560);
  H.title(t, at("mo") + 0.2, window.DURATION - 0.3, "The moral", 'Respect costs nothing.<div style="font-size:50px;line-height:1.15;margin-top:22px;color:#ffcf8a">Disrespect can cost you<br>a million dollars.</div>', 210);
  window.NOSUB = t > at("mo") - 0.05;   // the moral card carries the words: no double text
  H.hudShow("cred", win(t, window.DURATION - 4.2, window.DURATION + 1, 0.6, 0.1));
  wearPrints(leo); if (leo.root.visible) { wearCap(leo, capM); capRef.decompose(capM.position, capM.quaternion, capM.scale); if (CAPHIT > 0) capM.rotateX(-0.14 * CAPHIT); capM.visible = true; }   // last: after every look-at has turned the head
  if (window.DBG && window.LOGPOS) console.log("POS", t.toFixed(2), JSON.stringify(Object.fromEntries(Object.entries(PEOPLE).map(([k, P]) => [k, [P.root.visible, ...P.wpos("Bip01 Pelvis").toArray().map((v) => +v.toFixed(2)), ...P.root.position.toArray().map((v) => +v.toFixed(2))]]))));
  camera(t, sh);
  if (shiny.visible) { $("cdate").textContent = t > at("n21") - 0.2 ? "1982" : "19??"; $("fdate").textContent = "1982";
    H.callout("coin", t, T.hold + 0.25, end("n21") + 0.6, shiny.position, 780, 640); H.callout("fake", t, T.rel + 0.35, fr("s2", 0.8) - 0.05, shiny.position, 540, 560); }
});
await H.ready();
