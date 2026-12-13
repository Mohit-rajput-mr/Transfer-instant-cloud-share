// The hand that holds the card: a Rocketbox avatar (MIT; scanned-style skin, authored skin weights, Bip01 skeleton),
// standing off to the right, arm out, palm up, the card resting flat on the pad of the index finger.
// Contact is solved from the skinned vertices, not guessed: the wrist moves until the highest point of the index
// fingertip pad is exactly under the card's bottom face (gap CONTACT) and under its centre; the other fingers relax into
// a natural curl and are checked to stay below the card.
import { THREE, H } from "./kit/hd.js";
import { loadAvatar } from "./kit/humans.js";
const { V } = H;
const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _m = new THREE.Matrix4(), _v = new THREE.Vector3();
const CONTACT = 0.00008;
export function setWorldQ(b, wq) { const pq = b.parent.getWorldQuaternion(_q).invert(); b.quaternion.copy(pq.multiply(wq)); b.updateMatrixWorld(true); }
export function orientHand(P, sd, fingers, palm) {
  const x = fingers.clone().normalize(), y = palm.clone().addScaledVector(x, -palm.dot(x)).normalize(), z = x.clone().cross(y);
  _m.makeBasis(x, y, z); setWorldQ(P.bones[`Bip01 ${sd} Hand`], new THREE.Quaternion().setFromRotationMatrix(_m)); }
const FINGERS = [0, 1, 2, 3, 4].map((f) => ["", "1", "2"].map((j) => `Bip01 R Finger${f}${j}`));

export async function loadHand() {
  const P = await loadAvatar("rocketbox-male16", { name: "holder" }); H.scene.add(P.root);
  // vertices of the right hand by bone (for the contact solve)
  const G = {};
  for (const m of P.meshes) { if (!m.isSkinnedMesh) continue; const si = m.geometry.attributes.skinIndex, sw = m.geometry.attributes.skinWeight;
    for (let i = 0; i < si.count; i++) { let bi = -1, bw = 0; for (let c = 0; c < 4; c++) { const w = sw.getComponent(i, c); if (w > bw) { bw = w; bi = si.getComponent(i, c); } }
      const b = m.skeleton.bones[bi]; if (!b) continue; const n = b.name.replace(/_/g, " ").replace(/^Bip0\d/, "Bip01");
      if (/^Bip01 R (Hand|Finger)/.test(n)) (G[n] ||= []).push([m, i]); } }
  P._hv = G;
  return P;
}
const verts = (P, names, fn) => { for (const n of names) for (const [m, i] of P._hv[n] || []) { m.getVertexPosition(i, _v); _v.applyMatrix4(m.matrixWorld); fn(_v); } };

/** pose: card = the card group (level, bottom face at its origin y), at = card-local contact point; breathe = small sway */
export function holdCard(P, card, { at = V(0.0015, 0, 0), t = 0 } = {}) {
  for (const [n, b] of Object.entries(P.bones)) { b.quaternion.copy(P.restQ[n]); b.position.copy(P.restP[n]); }
  const S = window.STAND || { x: 0.27, y: -1.21, z: 0.0, yaw: -Math.PI / 2 - 0.25 };
  P.root.position.set(S.x, S.y, S.z); P.root.rotation.set(0, S.yaw, 0); P.root.updateMatrixWorld(true);
  card.updateMatrixWorld(true);
  const goal = card.localToWorld(at.clone()); const cardY = goal.y;
  const HP = window.HANDP || { fx: -1, fy: 0.05, fz: 0.12, pole: [0.3, -1, -0.4], curl: [0.3, 0.06, 0.2, 0.3, 0.42] };
  const fdir = V(HP.fx, HP.fy, HP.fz).normalize(), pdir = V(0.08, 1, 0.05);
  // relaxed fingers: one curl per finger spread over its three joints (base most); index almost straight
  const SPLIT = [0.42, 0.33, 0.25];
  const curls = HP.curl.map((c, f) => c + (f > 1 ? 0.04 * Math.sin(t * 0.9 + f) : 0));
  const pose = (wrist) => {
    P.ik("R", "arm", wrist, V(...HP.pole).normalize()); orientHand(P, "R", fdir, pdir);
    for (let f = 0; f < 5; f++) FINGERS[f].forEach((n, j) => { const b = P.bones[n]; if (!b) return; b.quaternion.copy(P.restQ[n]); b.rotateZ(curls[f] * (f === 0 ? 0.33 : SPLIT[j]) * (f === 0 ? 1 : 2.2)); b.updateMatrixWorld(true); });
    P.root.updateMatrixWorld(true);
  };
  // the pad: the top-most vertices of the index tip
  const pad = () => { let top = -Infinity; const c = V(); let n = 0; const pts = [];
    verts(P, ["Bip01 R Finger12"], (p) => pts.push(p.clone())); for (const p of pts) top = Math.max(top, p.y);
    for (const p of pts) if (p.y > top - 0.0015) { c.add(p); n++; } return c.multiplyScalar(1 / Math.max(1, n)).setY(top); };
  let wrist = window.WRIST0 ? V(...window.WRIST0) : goal.clone().add(V(0.085, -0.035, 0.0));
  for (let it = 0; it < 8; it++) { pose(wrist); const p = pad(); const e = goal.clone().sub(p); e.y = cardY - CONTACT - p.y; if (e.length() < 0.00003) break; wrist.add(e); }
  pose(wrist);
  // the other fingers must stay under the card's bottom face: measure, and lift the card if not (DBG only reports)
  let lo = Infinity; card.updateMatrixWorld(true); const inv = card.matrixWorld.clone().invert();
  for (let f = 0; f < 5; f++) if (f !== 1) verts(P, FINGERS[f], (p) => { const q = p.clone().applyMatrix4(inv); if (Math.abs(q.x) < 0.0075 && Math.abs(q.z) < 0.0055) lo = Math.min(lo, -q.y); });
  P._clear = lo; P._wrist = wrist.toArray().map((x) => +x.toFixed(4)); P._pad = pad().toArray().map((x) => +x.toFixed(4)); P._goal = goal.toArray().map((x) => +x.toFixed(4));
  P._sh = P.bones["Bip01 R UpperArm"].getWorldPosition(V()).toArray().map((x) => +x.toFixed(3)); P._nv = Object.keys(P._hv).map((k) => k.slice(9) + ':' + P._hv[k].length).join(' ');
  return P;
}
