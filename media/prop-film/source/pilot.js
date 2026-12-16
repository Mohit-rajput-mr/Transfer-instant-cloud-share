// The pilot (the owner's model: Chernov-Egor "Russian pilot", CC BY 4.0) comes as a static A-pose mesh with no skeleton.
// We give him one: bones at the joints measured from the mesh (cm, facing +z, his left = +x), skin weights from the distance of
// each vertex to each bone segment (left/right limbs kept apart), then a small pose API in the body frame:
//   rot(bone, euler deg) for the spine / head, ik(limb, target, pole) two-bone IK for arms and legs, hand(side, fingersDir, palmDir), grip(side, curl).
import * as THREE from "three";
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const CM = 0.01;

// measured (cm): hips, spine, chest, neck, head; arms (A-pose, 37° down); legs; hand: fingers (0.70,−0.71,−0.07) palm down-in, thumb forward
const J = {
  hips: [0, 95, -6], spine: [0, 112, -6], chest: [0, 130, -7], neck: [0, 150, -6], head: [0, 160, -4], headE: [0, 182, -4],
  LArm: [18, 141, -8], LFore: [42, 124, -13], LHand: [59, 105, -12], LFing: [67, 97.5, -13], LFing2: [70.5, 94.3, -12.5], LFingE: [73.5, 91.5, -12],
  LUp: [10, 91, -5], LLeg: [16, 50, -4], LFoot: [20, 10, -8], LToe: [23, 1, 10],
};
for (const k of Object.keys(J)) if (k[0] === "L") J["R" + k.slice(1)] = [-J[k][0], J[k][1], J[k][2]];
const PARENT = { hips: null, spine: "hips", chest: "spine", neck: "chest", head: "neck", headE: "head",
  LArm: "chest", LFore: "LArm", LHand: "LFore", LFing: "LHand", LFing2: "LFing", LFingE: "LFing2", LUp: "hips", LLeg: "LUp", LFoot: "LLeg", LToe: "LFoot" };
for (const k of Object.keys(PARENT)) if (k[0] === "L") PARENT["R" + k.slice(1)] = PARENT[k] && PARENT[k][0] === "L" ? "R" + PARENT[k].slice(1) : PARENT[k];
const ORDER = Object.keys(PARENT);   // parents before children
const SKIN = ORDER.filter((k) => !/E$|Toe$/.test(k));   // bones that carry vertices (segment = bone → its child)
const CHILD = { hips: "spine", spine: "chest", chest: "neck", neck: "head", head: "headE" };
for (const s of ["L", "R"]) Object.assign(CHILD, { [s + "Arm"]: s + "Fore", [s + "Fore"]: s + "Hand", [s + "Hand"]: s + "Fing", [s + "Fing"]: s + "Fing2", [s + "Fing2"]: s + "FingE", [s + "Up"]: s + "Leg", [s + "Leg"]: s + "Foot", [s + "Foot"]: s + "Toe" });

function segDist(p, a, b) { const ab = b.clone().sub(a), t = Math.max(0, Math.min(1, p.clone().sub(a).dot(ab) / ab.lengthSq())); return p.distanceTo(a.clone().addScaledVector(ab, t)); }

export async function loadPilot(gltf) {
  const src = gltf.scene; src.updateMatrixWorld(true);
  const root = new THREE.Group(); root.name = "pilot";
  const bones = {}, rest = {};
  for (const k of ORDER) { rest[k] = V(...J[k]).multiplyScalar(CM); const b = new THREE.Bone(); b.name = k; bones[k] = b; }
  for (const k of ORDER) { const p = PARENT[k]; if (p) { bones[p].add(bones[k]); bones[k].position.copy(rest[k]).sub(rest[p]); } else { root.add(bones[k]); bones[k].position.copy(rest[k]); } }
  root.updateMatrixWorld(true); const list = ORDER.map((k) => bones[k]); const skel = new THREE.Skeleton(list);
  const segs = SKIN.map((k) => [ORDER.indexOf(k), rest[k], rest[CHILD[k]], k]);
  const meshes = []; src.traverse((m) => { if (m.isMesh) meshes.push(m); });
  for (const m of meshes) {
    const g = m.geometry.clone(); g.applyMatrix4(new THREE.Matrix4().makeScale(CM, CM, CM).multiply(m.matrixWorld));
    const P = g.attributes.position, n = P.count, si = new Uint16Array(n * 4), sw = new Float32Array(n * 4), p = V();
    for (let i = 0; i < n; i++) { p.fromBufferAttribute(P, i); const side = p.x > 0.03 ? "L" : p.x < -0.03 ? "R" : "";
      const ds = []; for (const [bi, a, b, k] of segs) { if ((k[0] === "L" || k[0] === "R") && side && k[0] !== side) continue;
        let d = segDist(p, a, b); if (k === "hips" && p.y < 0.86) d += 0.06;   // the crotch / thighs belong to the legs
        if (/Arm$/.test(k) && Math.abs(p.x) < 0.19 + Math.max(0, 1.36 - p.y) * 0.6) d += 0.05;   // the torso's sides under the armpit stay with the chest
        ds.push([d, bi]); }
      ds.sort((x, y) => x[0] - y[0]); const d0 = ds[0][0]; let tot = 0; const w = [];
      for (let j = 0; j < Math.min(3, ds.length); j++) { const x = Math.exp(-(ds[j][0] - d0) / 0.018); w.push([ds[j][1], x]); tot += x; }
      w.forEach(([bi, x], j) => { si[i * 4 + j] = bi; sw[i * 4 + j] = x / tot; }); }
    g.setAttribute("skinIndex", new THREE.Uint16BufferAttribute(si, 4)); g.setAttribute("skinWeight", new THREE.Float32BufferAttribute(sw, 4));
    const mat = m.material.clone(); const sm = new THREE.SkinnedMesh(g, mat); sm.castShadow = true; sm.receiveShadow = true; sm.frustumCulled = false; sm.name = m.name;
    root.add(sm); sm.updateMatrixWorld(true); sm.bind(skel); }

  // ---- pose state: L[k] local rotation (bind = identity), Q[k] rotation in the body frame, X[k] joint position in the body frame
  const L = {}, Q = {}, X = {};
  const reset = () => { for (const k of ORDER) L[k] = new THREE.Quaternion(); update(); };
  function update() { for (const k of ORDER) { const p = PARENT[k];
      if (!p) { Q[k] = L[k].clone(); X[k] = rest[k].clone(); } else { Q[k] = Q[p].clone().multiply(L[k]); X[k] = X[p].clone().add(rest[k].clone().sub(rest[p]).applyQuaternion(Q[p])); } }
    for (const k of ORDER) bones[k].quaternion.copy(L[k]); }
  const basis = (d, s) => { const x = d.clone().normalize(), z = x.clone().cross(s).normalize(), y = z.clone().cross(x); return new THREE.Matrix4().makeBasis(x, y, z); };
  /** turn bone k so its rest direction (to its child) points along d and its rest side s0 along s (body frame) */
  function aim(k, d, s, s0) { const d0 = rest[CHILD[k]].clone().sub(rest[k]).normalize();
    const R = basis(d, s).multiply(basis(d0, s0).invert()); const Rq = new THREE.Quaternion().setFromRotationMatrix(R);
    const p = PARENT[k]; L[k] = (p ? Q[p].clone().invert() : new THREE.Quaternion()).multiply(Rq); update(); }
  const FWD = V(0, 0, 1);
  const s0 = (k) => { const d0 = rest[CHILD[k]].clone().sub(rest[k]).normalize(); return d0.clone().cross(/Up|Leg/.test(k) ? FWD.clone().negate() : FWD).normalize(); };   // the hinge axis at rest
  /** two-bone IK in the body frame: limb "LArm"/"RArm"/"LUp"/"RUp", target for the end joint, pole = where the elbow / knee points */
  function ik(limb, T, pole) { const k2 = CHILD[limb], k3 = CHILD[k2]; const S = X[limb].clone();
    const a = rest[k2].distanceTo(rest[limb]), b = rest[k3].distanceTo(rest[k2]); let D = T.clone().sub(S); let d = D.length(); d = Math.max(Math.abs(a - b) + 1e-3, Math.min(a + b - 1e-4, d)); const u = D.normalize();
    const w = pole.clone().addScaledVector(u, -pole.dot(u)).normalize(); const ca = (a * a + d * d - b * b) / (2 * a * d), sa = Math.sqrt(Math.max(0, 1 - ca * ca));
    const E = S.clone().addScaledVector(u, a * ca).addScaledVector(w, a * sa), Tc = S.clone().addScaledVector(u, d);
    let ax = E.clone().sub(S).cross(Tc.clone().sub(E)); if (ax.length() < 1e-5) ax = u.clone().cross(w).negate(); ax.normalize();
    const flip = 1;   // s0 already uses −FWD for the legs: a second flip here twisted each thigh 180° (kneecap and toes on the back; owner 2026-12-16)
    aim(limb, E.clone().sub(S), ax.clone().multiplyScalar(flip), s0(limb)); aim(k2, Tc.clone().sub(E), ax.clone().multiplyScalar(flip), s0(k2)); }
  // the hands: rest fingers direction and palm normal (measured), thumb forward
  const HF = { L: V(0.70, -0.71, -0.07).normalize(), R: V(-0.70, -0.71, -0.07).normalize() }, HP = { L: V(-0.72, -0.70, -0.02).normalize(), R: V(0.72, -0.70, -0.02).normalize() };
  function hand(s, fdir, palm) { const k = s + "Hand", p = PARENT[k];
    const R = basis(fdir, palm).multiply(basis(HF[s], HP[s]).invert()); const Rq = new THREE.Quaternion().setFromRotationMatrix(R);
    L[k] = Q[p].clone().invert().multiply(Rq); update(); }
  /** curl the fingers toward the palm (0 open … 1 fist, ~1.6 rad at the knuckles) */
  function grip(s, c) { const k = s + "Fing"; const ax = HF[s].clone().cross(HP[s]).normalize();   // bending toward the palm
    L[k] = new THREE.Quaternion().setFromAxisAngle(ax, 1.25 * c); L[s + "Fing2"] = new THREE.Quaternion().setFromAxisAngle(ax, 1.35 * c); update(); }
  function rot(k, x, y, z) { const e = new THREE.Euler(x * Math.PI / 180, y * Math.PI / 180, z * Math.PI / 180, "YXZ"); L[k] = L[k].clone().multiply(new THREE.Quaternion().setFromEuler(e)); update(); }
  /** body-frame point → world, world → body frame */
  const toWorld = (p) => root.localToWorld(p.clone()), toBody = (p) => { root.updateMatrixWorld(true); return root.worldToLocal(p.clone()); };
  reset();
  return { root, bones, X, Q, rest, reset, update, aim, ik, hand, grip, rot, toWorld, toBody, s0 };
}
