// THE CREW: Rocketbox construction workers (MIT; hard hat, work clothes) as the street cleaners sent into the yard,
// each with a Poly Haven broom (CC0). Body from Rocketbox mocap (idle / nervous), torso twisted and bent into a sweep,
// both hands put on the broom handle by two-bone IK, heads turned by hand for the reactions.
import { THREE, H } from "./kit/hd.js";
import { loadAvatar, HTEXP } from "./kit/humans.js";
import { GLTFLoader } from "./kit/lib/jsm/loaders/GLTFLoader.js";
const { V, clamp, lerp } = H;
const scene = H.scene;

export const SPOTS = [[-3, 31.5], [3, 32.6], [-9, 33.2], [9, 31.2], [-3.4, 40.6], [3, 41.5], [-8.8, 42.2], [8.6, 40.4], [-14.5, 36], [14, 37.5], [-1, 49.5], [-12, 49]];
export const CREW = [];
let BROOM, CL = {};
export async function ready() {
  for (let i = 0; i < SPOTS.length; i++) { const P = await loadAvatar("rb-worker", { name: "w" + i }); scene.add(P.root); P.root.visible = false; CREW.push(P); }
  const RB = (P, n) => P.clip("rocketbox/" + n);
  CL = { idle: await RB(CREW[0], "m_idle_breathe_01"), nerv: await RB(CREW[0], "m_idle_nervous_01"), look: await RB(CREW[0], "m_idle_look_around_01") };
  for (const P of CREW.slice(1)) { P.cl = { idle: await RB(P, "m_idle_breathe_01"), nerv: await RB(P, "m_idle_nervous_01") }; } CREW[0].cl = CL;
  const g = await new GLTFLoader().loadAsync("kit/ph/wooden_broom/wooden_broom_1k.gltf"); BROOM = g.scene; BROOM.traverse((o) => { if (o.isMesh) o.castShadow = o.receiveShadow = true; });
  for (const P of CREW) { const b = BROOM.clone(true); b.scale.setScalar(1.2); scene.add(b); P.broom = b; b.visible = false; }
  await Promise.all(HTEXP);
}
export function hide() { for (const P of CREW) { P.root.visible = false; if (P.broom) P.broom.visible = false; } }

const dirL = (P, x, y, z) => V(x, y, z).applyQuaternion(P.root.getWorldQuaternion(new THREE.Quaternion()));
const local = (P, x, y, z) => P.root.localToWorld(V(x, y, z));
function rot(P, n, x = 0, y = 0, z = 0) { const b = P.bones[n]; const rq = P.root.getWorldQuaternion(new THREE.Quaternion());
  const q = rq.clone().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z, "YXZ"))).multiply(rq.clone().invert());
  const pq = b.parent.getWorldQuaternion(new THREE.Quaternion()); b.quaternion.copy(pq.invert().multiply(q.multiply(b.getWorldQuaternion(new THREE.Quaternion())))); b.updateMatrixWorld(true); }
function grip(P, sd, k) { for (let f = 0; f < 5; f++) for (const j of ["", "1", "2"]) { const b = P.bones[`Bip01 ${sd} Finger${f}${j}`]; if (!b) continue; b.rotateZ((f === 0 ? -0.5 : -1.25) * k * (j === "" ? 0.8 : 1)); } }

/**
 * pose every worker at time t.  sweep 0..1 (how hard they sweep), look 0..1 (heads up at the gust), flinch 0..1 (duck at the bang)
 * returns the broom heads (world) for pushing the threads
 */
export function pose(t, { sweep = 1, look = 0, flinch = 0, n = CREW.length } = {}) {
  const heads = [];
  CREW.forEach((P, i) => { if (i >= n) return; const [x, z] = SPOTS[i]; P.root.visible = true; P.broom.visible = true;
    const yaw = Math.PI + 0.35 * Math.sin(i * 2.1) + (i % 2 ? 0.25 : -0.2);                 // facing +z-ish (toward the camera), each a little different
    P.root.position.set(x, 0, z); P.root.rotation.set(0, yaw + Math.PI, 0); P.root.scale.setScalar(0.96 + 0.08 * ((i * 0.37) % 1));
    const nerv = clamp(look * 1.2); P.play([[P.cl.idle, t + i * 0.7, 1 - nerv * 0.6], [P.cl.nerv, t + i * 0.4, nerv * 0.6 + 1e-3]]);
    const ph = t * (2.1 + 0.25 * ((i * 0.61) % 1)) + i * 1.3, s = Math.sin(ph) * sweep, s2 = Math.cos(ph) * sweep;
    const bend = 0.32 * sweep * (1 - look) + 0.25 * flinch;
    rot(P, "Bip01 Spine", bend * 0.5, s * 0.18); rot(P, "Bip01 Spine1", bend * 0.4, s * 0.16); rot(P, "Bip01 Spine2", bend * 0.2, s * 0.1);
    rot(P, "Bip01 Head", -0.15 * sweep * (1 - look) - 0.75 * look + 0.4 * flinch, 0.3 * look * Math.sin(i), 0);
    if (flinch > 0) { const pel = P.bones["Bip01 Pelvis"]; pel.position.y -= 0; }
    // broom: bristles on the gravel in front, swinging side to side; handle leaning back toward the hands
    const lift = look * 0.25 + flinch * 0.15;
    const head = local(P, 0.42 * s, 0.02 + Math.max(0, s2) * 0.05 * sweep + lift, 0.82 - 0.1 * look);
    const top = local(P, 0.12 * s - 0.08, 1.2 + lift * 0.5, 0.18 + 0.05 * look);
    const d = top.clone().sub(head).normalize();
    P.broom.position.copy(head); P.broom.quaternion.setFromUnitVectors(V(0, 1, 0), d);
    P.broom.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(d, (P.root.rotation.y)));
    const L = 1.33 * 1.2; const hR = head.clone().addScaledVector(d, L * 0.92), hL = head.clone().addScaledVector(d, L * 0.6);
    P.root.updateMatrixWorld(true);
    P.ik("R", "arm", hR, dirL(P, -0.5, -0.7, -0.3)); P.ik("L", "arm", hL, dirL(P, 0.6, -0.6, -0.2));
    grip(P, "L", 0.85); grip(P, "R", 0.85);
    heads.push(head); });
  for (let i = n; i < CREW.length; i++) { CREW[i].root.visible = false; CREW[i].broom.visible = false; }
  return heads;
}
