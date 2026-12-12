// The person at the desk: a Microsoft Rocketbox avatar (MIT; scanned-style skin and clothes, authored skin weights,
// Bip01 skeleton) seated on a chair, his T-shirt print replaced by the house mark + name (owner: brand inside the film).
// The right arm is solved by two-bone IK so the wrist rests behind the mouse, the hand is oriented by a measured basis
// (Bip01 hand: +X toward the fingers, +Y palm normal) and the fingers drape over the buttons; the index finger can press
// the left button or roll the wheel, the thumb rests on the left flank.
import { THREE, H } from "./kit/hd.js";
import { loadAvatar } from "./kit/humans.js";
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

/** the right hand on the mouse M (a group whose local frame: nose −z, up +y). press: index pressed 0..1, wheel: index on the
 *  wheel 0..1 with roll angle; lift: mouse lifted (the hand follows) */
export function handOnMouse(P, M, { press = 0, wheel = 0, roll = 0, k = 1 } = {}) {
  M.updateMatrixWorld(true);
  const L = (x, y, z) => M.localToWorld(V(x, y, z)), D = (x, y, z) => V(x, y, z).transformDirection(M.matrixWorld);
  const G = window.GRIP || { wx: 0.006, wy: 0.045, wz: 0.095, fx: -0.15, fy: -0.12, px: 0.25, py: -1, curl: 0.42, thumb: 0.5 };
  const wrist = L(G.wx, G.wy, G.wz);
  P.ik("R", "arm", wrist, V(0.6, -0.6, 0.4));
  orientHand(P, "R", D(G.fx, G.fy, -1), D(G.px, G.py, 0.15));
  // fingers drape over the buttons; index presses or moves onto the wheel
  for (let f = 0; f < 5; f++) for (const j of ["", "1", "2"]) { const b = P.bones[`Bip01 R Finger${f}${j}`]; if (!b) continue;
    let kk = G.curl * k; if (f === 0) kk = G.thumb * k; if (f === 1) kk = G.curl * k + 0.18 * press + 0.25 * wheel * (j === "" ? 1 : 0.6) + (j === "2" ? 0.1 * Math.sin(roll) * wheel : 0);
    if (f === 4) kk *= 1.35;
    b.rotateZ((f === 0 ? 0.5 : 1.0) * kk * (j === "" ? 0.75 : 1)); if (j === "" && f > 1) b.rotateY((f - 2.5) * -0.06);
    if (f === 1 && j === "" && wheel) b.rotateY(0.22 * wheel); }
  P.root.updateMatrixWorld(true);
}
