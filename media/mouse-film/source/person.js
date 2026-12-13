// The person at the desk: a Microsoft Rocketbox avatar (MIT; scanned-style skin and clothes, authored skin weights,
// Bip01 skeleton) seated on a chair, his T-shirt print replaced by the house mark + name (owner: brand inside the film).
// The right arm is solved by two-bone IK so the wrist rests behind the mouse, the hand is oriented by a measured basis
// (Bip01 hand: +X toward the fingers, +Y palm normal) and the fingers drape over the buttons; the index finger can press
// the left button or roll the wheel, the thumb rests on the left flank.
import { THREE, H } from "./kit/hd.js";
import { loadAvatar } from "./kit/humans.js";
import { yOf, rOf, A as MA } from "./mouse.js";
const { V, clamp } = H;
const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _m = new THREE.Matrix4();

export const rootQ = (P) => P.root.getWorldQuaternion(new THREE.Quaternion());
export function setWorldQ(b, wq) { const pq = b.parent.getWorldQuaternion(_q).invert(); b.quaternion.copy(pq.multiply(wq)); b.updateMatrixWorld(true); }
/** rotate a bone by Euler (x pitch, y yaw, z roll) expressed in the BODY frame */
export function rot(P, n, x = 0, y = 0, z = 0) { const b = P.bones[n]; if (!b) return; const rq = rootQ(P);
  const q = rq.clone().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z, "YXZ"))).multiply(rq.clone().invert());
  const pq = b.parent.getWorldQuaternion(_q).invert(); b.quaternion.copy(pq.multiply(q.multiply(b.getWorldQuaternion(_q2)))); b.updateMatrixWorld(true); }
export function orientHand(P, sd, fingers, palm) {
  const x = fingers.clone().normalize(), y = palm.clone().addScaledVector(x, -palm.dot(x)).normalize(), z = x.clone().cross(y);
  _m.makeBasis(x, y, z); setWorldQ(P.bones[`Bip01 ${sd} Hand`], new THREE.Quaternion().setFromRotationMatrix(_m)); }

/** branded shirt: the atlas' chest print is covered with clean cloth from the back panel, then the mark + name drawn on */
async function brandShirt(P, markSrc, wordSrc) {
  const img = (s) => new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = s; });
  const [base, mark, word] = await Promise.all([img("kit/models/rocketbox-male16/m019_body_color.jpg"), img(markSrc), img(wordSrc)]);
  if (!base) return;
  const c = document.createElement("canvas"); c.width = c.height = 2048; const g = c.getContext("2d"); g.drawImage(base, 0, 0);
  // clean cloth patch (same column, upper back panel) over the print, feathered edges
  const pw = 330, ph = 470, px = 862, py = 1075;
  const tmp = document.createElement("canvas"); tmp.width = pw; tmp.height = ph; const tg = tmp.getContext("2d");
  tg.drawImage(c, px, 210, pw, ph, 0, 0, pw, ph);
  const fe = tg.createLinearGradient(0, 0, pw, 0); tg.globalCompositeOperation = "destination-in";
  const mk = document.createElement("canvas"); mk.width = pw; mk.height = ph; const mg = mk.getContext("2d"); mg.fillStyle = "#000";
  mg.filter = "blur(14px)"; mg.fillRect(22, 22, pw - 44, ph - 44); tg.drawImage(mk, 0, 0); void fe;
  g.drawImage(tmp, px, py);
  // print: mark + wordmark, slightly worn (multiply a little cloth texture back through it)
  const T = window.SHIRT || { x: 1027, y: 1235, s: 210, wy: 1420, ws: 300, flip: 0 };
  g.save(); if (T.flip) { g.translate(2 * T.x, 0); g.scale(-1, 1); }
  g.globalAlpha = 0.93; if (mark) g.drawImage(mark, T.x - T.s / 2, T.y - T.s / 2, T.s, T.s);
  if (word) { const h = (T.ws * 290) / 2172; g.drawImage(word, T.x - T.ws / 2, T.wy - h / 2, T.ws, h); }
  g.restore();
  g.globalCompositeOperation = "multiply"; g.globalAlpha = 0.35; g.drawImage(base, px, 210, pw, ph, px, py, pw, ph); g.globalCompositeOperation = "source-over"; g.globalAlpha = 1;
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.flipY = P.mats.body.map.flipY;
  P.mats.body.map = t; P.mats.body.needsUpdate = true;
}

export async function loadPerson() {
  const P = await loadAvatar("rocketbox-male16", { name: "user" }); H.scene.add(P.root);
  await brandShirt(P, "assets/mark_white.png", "kit/logo.svg");
  return P;
}

/** seated at the desk (desk top y = 0, floor y = -0.74), facing −z, chair at (x, z) */
export function seat(P, x, z, { lean = 0.32, yaw = 0 } = {}) {
  for (const [n, b] of Object.entries(P.bones)) { b.quaternion.copy(P.restQ[n]); b.position.copy(P.restP[n]); }
  P.root.position.set(x, -0.74 - (window.SEATDY ?? 0.44), z); P.root.rotation.set(0, Math.PI + yaw, 0); P.root.updateMatrixWorld(true);
  const S = window.SEATP || { th: -1.55, ca: 1.45, sp: lean };
  for (const sd of ["L", "R"]) { rot(P, `Bip01 ${sd} Thigh`, S.th, sd === "L" ? 0.12 : -0.12, 0); rot(P, `Bip01 ${sd} Calf`, S.ca, 0, 0); }
  rot(P, "Bip01 Spine", S.sp * 0.45, 0, 0); rot(P, "Bip01 Spine1", S.sp * 0.35, 0, 0); rot(P, "Bip01 Spine2", S.sp * 0.2, 0, 0);
  rot(P, "Bip01 Neck", 0.15, 0, 0); rot(P, "Bip01 Head", 0.35, 0, 0);
  // left forearm resting on the desk by the keyboard
  rot(P, "Bip01 L UpperArm", 0, 0, -0.9); rot(P, "Bip01 L Forearm", 0, -1.2, 0);
  P.root.updateMatrixWorld(true);
}

// ---------------------------------------------------------------- contact: the hand never enters the mouse
// Every frame the skinned hand vertices are measured against the mouse's own shape (the shell height field yOf over its
// plan outline, the scroll wheel cylinder, the surface it stands on). The wrist is moved along the mouse's up axis until
// the palm rests on the shell, then each finger joint (base → tip) is solved by bisection so its segment and everything
// beyond it just touches the surface (CONTACT gap) — skin on plastic, never through it, never floating above it.
const CONTACT = 0.0004, _v = new THREE.Vector3(), _inv = new THREE.Matrix4();
const WHEEL = { y: yOf(0, -0.0335) - 0.0072, z: -0.0335, r: 0.0118, hw: 0.0042 };
function handVerts(P) {
  if (P._hv) return P._hv;
  const G = {};
  for (const m of P.meshes) { if (!m.isSkinnedMesh) continue; const si = m.geometry.attributes.skinIndex, sw = m.geometry.attributes.skinWeight;
    for (let i = 0; i < si.count; i++) { let bi = -1, bw = 0; for (let c = 0; c < 4; c++) { const w = sw.getComponent(i, c); if (w > bw) { bw = w; bi = si.getComponent(i, c); } }
      const b = m.skeleton.bones[bi]; if (!b) continue; const n = b.name.replace(/_/g, " ").replace(/^Bip0\d/, "Bip01");
      if (/^Bip01 R (Hand|Finger)/.test(n)) (G[n] ||= []).push([m, i]); } }
  for (const n in G) { const a = G[n], step = Math.max(1, Math.floor(a.length / 90)); G[n] = a.filter((_, k) => k % step === 0); }
  return (P._hv = G);
}
/** signed clearance (m) of a point in the mouse frame: + outside the shell / wheel, − inside */
function mouseSD(x, y, z) {
  const r = rOf(x, z); let d;
  if (r < 1 && y > 0) { const top = yOf(x, z); d = y > top ? y - top : -Math.min(top - y, (1 - r) * MA * 0.8); }
  else d = r >= 1 ? (r - 1) * MA * 0.8 : -y;
  const ax = Math.abs(x) - WHEEL.hw, rad = Math.hypot(y - WHEEL.y, z - WHEEL.z) - WHEEL.r;
  const dw = ax > 0 && rad > 0 ? Math.hypot(ax, rad) : Math.max(ax, rad);
  return Math.min(d, dw);
}
function clearance(P, M, names, floorY) {
  let lo = Infinity; _inv.copy(M.matrixWorld).invert();
  for (const n of names) for (const [m, i] of P._hv[n] || []) { m.getVertexPosition(i, _v); _v.applyMatrix4(m.matrixWorld);
    const fy = window.NOFLOOR ? 1 : _v.y - floorY; _v.applyMatrix4(_inv); lo = Math.min(lo, mouseSD(_v.x, _v.y, _v.z), fy); }
  return lo;
}
const FINGERS = [0, 1, 2, 3, 4].map((f) => ["", "1", "2"].map((j) => `Bip01 R Finger${f}${j}`));

/** the right hand on the mouse M (a group whose local frame: nose −z, up +y). press: index pressed 0..1, wheel: index on the
 *  wheel 0..1 with roll angle; lift: mouse lifted (the hand follows) */
export function handOnMouse(P, M, { press = 0, wheel = 0, roll = 0, k = 1, floorY = -1 } = {}) {
  M.updateMatrixWorld(true); handVerts(P);
  const L = (x, y, z) => M.localToWorld(V(x, y, z)), D = (x, y, z) => V(x, y, z).transformDirection(M.matrixWorld);
  const G = window.GRIP || { wx: 0.006, wy: 0.045, wz: 0.095, fx: -0.15, fy: -0.12, px: 0.25, py: -1, curl: 0.42, thumb: 0.5 };
  const up = D(0, 1, 0), fdir = D(G.fx, G.fy, -1), pdir = D(G.px, G.py, 0.15);
  const pose = (wrist) => { P.ik("R", "arm", wrist, V(0.6, -0.6, 0.4)); orientHand(P, "R", fdir, pdir);
    for (const ch of FINGERS) for (const n of ch) { const b = P.bones[n]; if (b) b.quaternion.copy(P.restQ[n]); }
    P.bones["Bip01 R Hand"].updateMatrixWorld(true); };
  // 1. palm on the shell: move the wrist along the mouse's up axis until the palm (hand + finger roots, fingers straight) rests on it
  const wrist = L(G.wx, G.wy, G.wz); const palm = ["Bip01 R Hand", "Bip01 R Finger1", "Bip01 R Finger2", "Bip01 R Finger3", "Bip01 R Finger4"];
  for (let it = 0; it < 6; it++) { pose(wrist); const c = clearance(P, M, palm, floorY); if (Math.abs(c - CONTACT) < 0.0001) break; wrist.addScaledVector(up, CONTACT - c); }
  pose(wrist);
  // 2. each finger bends as a real finger does (all three joints together, the base most), by one amount per finger,
  //    found by bisection so the whole finger just rests on the surface; if a finger can't clear it even straight, the hand lifts
  const bend = (b, a) => { b.rotateZ(a); b.updateMatrixWorld(true); };
  const SPLIT = [0.45, 0.33, 0.27], TSPLIT = [0.35, 0.3, 0.35];
  const setCurl = (f, c, q0) => { const ch = FINGERS[f]; for (let j = 0; j < 3; j++) { const b = P.bones[ch[j]]; if (!b) continue; b.quaternion.copy(q0[j]); bend(b, c * (f === 0 ? TSPLIT : SPLIT)[j]); } };
  const solveFingers = () => { let worst = Infinity;
    for (let f = 0; f < 5; f++) { const ch = FINGERS[f], q0 = ch.map((n) => P.bones[n] && P.bones[n].quaternion.clone());
      const F = (c) => { setCurl(f, c, q0); return clearance(P, M, ch, floorY); };
      const lo = f === 0 ? -0.6 : -0.35, hi = f === 0 ? 1.6 : 2.4; let c;
      if (F(hi) > CONTACT) c = (f === 0 ? G.thumb : G.curl) * k * 2.2;              // nothing to touch: a relaxed curl
      else if (F(lo) < CONTACT) { c = lo; worst = Math.min(worst, F(lo)); }
      else { let c0 = lo, c1 = hi; for (let s = 0; s < 16; s++) { const m = (c0 + c1) / 2; if (F(m) > CONTACT) c0 = m; else c1 = m; } c = c0; }
      setCurl(f, c, q0); (P._ang ||= {})[f] = c.toFixed(2); }
    return worst; };
  for (let it = 0; it < 4; it++) { const w = solveFingers(); if (w >= CONTACT - 0.0001) break; wrist.addScaledVector(up, CONTACT - w + 0.0003); pose(wrist); }
  // 3. the index finger presses (the button travels 0.6 mm) or rolls the wheel
  const ix = P.bones["Bip01 R Finger1"], ix2 = P.bones["Bip01 R Finger12"];
  if (ix) { bend(ix, 0.025 * press + 0.03 * wheel * Math.sin(roll)); }
  if (ix2 && wheel) bend(ix2, 0.04 * wheel);
  P.root.updateMatrixWorld(true);
  if (window.HANDDBG) window.DBGOUT = "ang " + JSON.stringify(P._ang) + " hand clearance mm: " + FINGERS.map((ch) => (clearance(P, M, ch, floorY) * 1000).toFixed(2)).join(" ") + " palm " + (clearance(P, M, ["Bip01 R Hand"], floorY) * 1000).toFixed(2) + " seg " + FINGERS.flat().map((n) => (clearance(P, M, [n], floorY) * 1000).toFixed(1)).join(",");
}
