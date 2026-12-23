// The cook: Microsoft Rocketbox avatar (MIT), Rocketbox mocap underneath, hands on real grips by IK. Set every frame.
import { THREE, H } from "./kit/hd.js";
import * as C from "./cast.js";
import { CT } from "./set.js";
const { V, clamp, lerp, smooth } = H;
export const P = await C.person("rb-brock", "cook"); P.root.visible = true;
export const AT = V(0.03, 0, -0.45);
export function stand(t, { lean = 0.1, twist = 0, pos = AT, side = 0, breathe = 1 } = {}) { C.base(P, t * breathe, { pos }); C.rot(P, "Bip01 Spine", lean * 0.4, twist * 0.4, side * 0.4); C.rot(P, "Bip01 Spine1", lean * 0.35, twist * 0.3, side * 0.3); C.rot(P, "Bip01 Spine2", lean * 0.25, twist * 0.3, side * 0.3); }
/** a fist round a bar: bar centre, unit bar axis, where the palm faces, elbow hint */
export const FI = { x: 0.084, y: 0.026, k: 1.15 };
export function fist(sd, c, axis, palm, pole, k = FI.k) { const y = palm.clone().normalize(), z = axis.clone().addScaledVector(y, -axis.dot(y)).normalize(), x = y.clone().cross(z);
  dbg.w = c.clone().addScaledVector(x, -FI.x).addScaledVector(y, -FI.y).toArray().map((v) => +v.toFixed(3)); dbg.x = x.toArray().map((v) => +v.toFixed(2)); C.handTo(P, sd, V(...dbg.w), x, y, C.D2W(P, pole.x, pole.y, pole.z)); C.curl(P, sd, k, { thumb: 1.1 }); }
export function rest(sd, x = 0.36, z = 0.0, k = 0.12) { const s = sd === "L" ? 1 : -1; C.handTo(P, sd, V(s * x + AT.x, CT + 0.026, z - 0.1), V(-s * 0.15, -0.08, 1), V(0, -1, 0), C.D2W(P, s * 0.8, -0.3, -0.5)); C.curl(P, sd, k); }
export function hand(sd, w, f, p, pole, k = 0.25) { C.handTo(P, sd, w, f, p, C.D2W(P, pole.x, pole.y, pole.z)); C.curl(P, sd, k); }
export const dbg = {};
// NOTE: the clavicles are children of the neck in this rig: turn the head BEFORE placing the hands
export const face = (p, k = 1) => C.lookAt(P, p, k);
export { C };
