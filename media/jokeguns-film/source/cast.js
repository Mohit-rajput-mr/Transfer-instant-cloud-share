// THE CAST: Microsoft Rocketbox facial avatars (MIT) — original people, our own wardrobe picks.
//   #5 red shirt (rb-red) + his helper in camo (rb-soldier2) · #4 light-blue shirt (rb-blue) · #3 hi-vis worker (rb-worker-f)
//   #2 hoodie (rb-hoodie) · #1 soldier (rb-soldier5)
// Body: Rocketbox mocap (idle / crouch) underneath, then the shooting pose built on real joints: spine/neck/head turned in the
// body frame, both arms solved by two-bone IK onto the gun's grip points, hands oriented by a measured basis
// (Bip01 hand: +X = toward the fingers, +Y = palm normal), fingers curled round the grip, trigger finger on the trigger.
import { THREE, H } from "./kit/hd.js";
import { loadAvatar } from "./kit/humans.js";
import { face, EXPR, mix } from "./face.js";
const { V, clamp, lerp } = H;
export { face, EXPR, mix };
const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _m = new THREE.Matrix4();

export async function person(dir, name) {
  const P = await loadAvatar(dir, { name }); H.scene.add(P.root); P.root.visible = false;
  P.cl = { idle: await P.clip("rocketbox/m_idle_breathe_01"), crouch: await P.clip("rocketbox/m_crouch_idle"), nerv: await P.clip("rocketbox/m_idle_nervous_01"), look: await P.clip("rocketbox/m_idle_look_around_01") };
  return P;
}
/** body frame helpers */
export const rootQ = (P) => P.root.getWorldQuaternion(new THREE.Quaternion());
export const L2W = (P, x, y, z) => P.root.localToWorld(V(x, y, z));
export const D2W = (P, x, y, z) => V(x, y, z).applyQuaternion(rootQ(P));
/** rotate a bone by Euler (x pitch fwd, y yaw left, z roll) expressed in the BODY frame (applied in world) */
export function rot(P, n, x = 0, y = 0, z = 0) { const b = P.bones[n]; if (!b) return; const rq = rootQ(P);
  const q = rq.clone().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z, "YXZ"))).multiply(rq.clone().invert());
  const pq = b.parent.getWorldQuaternion(_q).invert(); b.quaternion.copy(pq.multiply(q.multiply(b.getWorldQuaternion(_q2)))); b.updateMatrixWorld(true); }
export function setWorldQ(b, wq) { const pq = b.parent.getWorldQuaternion(_q).invert(); b.quaternion.copy(pq.multiply(wq)); b.updateMatrixWorld(true); }
/** place the person: position, yaw (0 = facing +z), mocap base layer(s) */
export function base(P, t, { pos = V(), yaw = 0, layers = null, crouch = 0, nerv = 0 } = {}) {
  P.root.visible = true; P.root.position.copy(pos); P.root.rotation.set(0, yaw, 0); P.root.updateMatrixWorld(true);
  P.play(layers || [[P.cl.idle, t, 1 - crouch - nerv + 1e-3], ...(crouch > 0 ? [[P.cl.crouch, t, crouch]] : []), ...(nerv > 0 ? [[P.cl.nerv, t, nerv]] : [])]);
}
/** hand world orientation from "fingers point" and "palm faces" directions */
export function orientHand(P, sd, fingers, palm) {
  const x = fingers.clone().normalize(), y = palm.clone().addScaledVector(x, -palm.dot(x)).normalize(), z = x.clone().cross(y);
  _m.makeBasis(x, y, z); setWorldQ(P.bones[`Bip01 ${sd} Hand`], new THREE.Quaternion().setFromRotationMatrix(_m)); }
/** wrist (hand bone) to a world point, then orient; pole = elbow direction hint (world) */
export function handTo(P, sd, wrist, fingers, palm, pole) { P.ik(sd, "arm", wrist, pole); if (fingers) orientHand(P, sd, fingers, palm); }
export const CURLS = { R: 1, L: 1 };
/** curl fingers round a grip: k 0..1; trig = index finger straightness (0 curled, 1 straight along the frame); thumb wraps */
export function curl(P, sd, k = 1, { trig = 0, idx = null, thumb = 1, spread = 0 } = {}) {
  for (let f = 0; f < 5; f++) for (const j of ["", "1", "2"]) { const b = P.bones[`Bip01 ${sd} Finger${f}${j}`]; if (!b) continue;
    let kk = k; if (f === 1) kk = idx ?? k * (1 - trig * 0.75); if (f === 0) kk = k * thumb;
    b.rotateZ((f === 0 ? 0.45 : 1.15) * CURLS[sd] * kk * (j === "" ? 0.85 : 1)); if (j === "" && spread && f > 1) b.rotateY((f - 2.5) * 0.12 * spread); }
  P.root.updateMatrixWorld(true); }
/** turn head (+neck) to look at a world point, weight k */
export function lookAt(P, target, k = 1) { const hd = P.bones["Bip01 Head"]; const hp = hd.getWorldPosition(V()); const d = target.clone().sub(hp).applyQuaternion(rootQ(P).invert()).normalize();
  const yaw = Math.atan2(d.x, d.z), pitch = -Math.asin(clamp(d.y, -1, 1)); rot(P, "Bip01 Neck", pitch * 0.35 * k, yaw * 0.4 * k, 0); rot(P, "Bip01 Head", pitch * 0.55 * k, yaw * 0.55 * k, 0); }
/** gun frame: world matrix from grip position + forward (muzzle dir) + up hint; returns quaternion */
export function gunQ(fwd, up = V(0, 1, 0)) { const z = fwd.clone().normalize(), x = up.clone().cross(z).normalize(), y = z.clone().cross(x); return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z)); }
export function placeGun(G, gripW, q) { G.position.copy(gripW); G.quaternion.copy(q); G.updateMatrixWorld(true); }
export const gw = (G, p) => G.localToWorld(p.clone());                      // gun-local → world
export const gd = (G, d) => d.clone().applyQuaternion(G.getWorldQuaternion(new THREE.Quaternion()));   // gun-local dir → world
/** right hand on a pistol-type grip: palm on the grip's right side, web high on the backstrap, metacarpals across the grip,
 *  fingers wrapping round its front to the left side, index on the trigger (trig 1) */
export const GRIPT = { fx: 0.94, fy: -0.2, back: 0.072, side: 0.03, up: 0.006, py: 0.1, k: 0.95 };
export function rightOnGrip(P, G, { trig = 1, elbowOut = 1, k = GRIPT.k } = {}) {
  const up = gd(G, V(0, 1, 0)), fw = gd(G, V(0, 0, 1)), lf = gd(G, V(1, 0, 0));
  const X = fw.clone().multiplyScalar(GRIPT.fx).addScaledVector(up, GRIPT.fy).normalize(), Y = lf.clone().addScaledVector(up, GRIPT.py).normalize();
  const wrist = gw(G, V(0, 0, 0)).addScaledVector(lf, -GRIPT.side).addScaledVector(up, GRIPT.up).addScaledVector(X, -GRIPT.back);
  handTo(P, "R", wrist, X, Y, D2W(P, -0.6 * elbowOut, -1, -0.2));
  curl(P, "R", k, { trig }); }
/** support hand under a fore-end / cupping (palm up, fingers along the left side), wrist below the support point */
export function leftSupport(P, G, sp, { k = 0.8, elbow = V(0.5, -1, 0) } = {}) {
  const up = gd(G, V(0, 1, 0)), fw = gd(G, V(0, 0, 1)), lf = gd(G, V(1, 0, 0));
  const wrist = gw(G, sp).addScaledVector(up, -0.035).addScaledVector(lf, -0.06).addScaledVector(fw, -0.03);
  handTo(P, "L", wrist, lf.clone().multiplyScalar(0.9).addScaledVector(fw, 0.4).addScaledVector(up, 0.25), up.clone().addScaledVector(lf, -0.3), D2W(P, elbow.x, elbow.y, elbow.z));
  curl(P, "L", k); }
/** left hand wrapping the right hand on a pistol (cup grip): palm against the right fingers from the left, fingers round to the right */
export const CUPT = { side: 0.03, down: 0.05, back: -0.015, k: 1.0 };
export function leftCup(P, G, { k = CUPT.k } = {}) {
  const up = gd(G, V(0, 1, 0)), fw = gd(G, V(0, 0, 1)), lf = gd(G, V(1, 0, 0));
  const X = fw.clone().multiplyScalar(0.55).addScaledVector(up, -0.55).addScaledVector(lf, -0.35).normalize(), Y = lf.clone().negate().addScaledVector(up, 0.15);
  const wrist = gw(G, V(0, 0, 0)).addScaledVector(lf, CUPT.side).addScaledVector(up, -CUPT.down).addScaledVector(fw, -CUPT.back).addScaledVector(X, -0.03);
  handTo(P, "L", wrist, X, Y, D2W(P, 0.7, -1, -0.2));
  curl(P, "L", k); }
/** eye position (between the eyes, a little forward) */
export const eye = (P) => { const l = P.wpos("Bip01 LEye"), r = P.wpos("Bip01 REye"); return l.add(r).multiplyScalar(0.5); };
