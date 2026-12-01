// People for Gotthard v3+: a stylized human WITH A FACE — pixiv's VRM sample (kit/models/vrm-sample, commercial use
// allowed) — dressed by recolouring its own clothes (hi-vis top, work trousers), a hard hat that follows the head, a
// tool in the right hand, and facial expressions (happy, angry, sad, surprised, blink, mouth shapes).
// Posing is rig-independent: pose() turns joints about BODY axes (the character faces +z, its left is +x, up is +y:
// x = bend forward / thigh forward (negative) / knee bend (positive), y = twist/turn, z = tilt); aim() points limbs.
//   const P = makePerson({ shirt: 0xff6a10 }); scene.add(P.root); P.base().pose({ Spine: [20, 0, 0] }).aim({...}).face({ happy: 1 })
import { THREE, H } from "./kit/hd.js";
import { GLTFLoader } from "./kit/lib/jsm/loaders/GLTFLoader.js";
import { clone as skClone } from "./kit/lib/jsm/utils/SkeletonUtils.js";
const GL = await new Promise((ok) => new GLTFLoader().load("kit/models/vrm-sample/person.vrm", ok));
const VRMX = GL.parser.json.extensions.VRMC_vrm;
const NODE = (i) => GL.parser.json.nodes[i].name;
// our joint names → VRM humanoid bones
const MAP = { Hips: "hips", Spine: "spine", Spine1: "chest", Spine2: "upperChest", Neck: "neck", Head: "head",
  LeftShoulder: "leftShoulder", LeftArm: "leftUpperArm", LeftForeArm: "leftLowerArm", LeftHand: "leftHand", LeftHandMiddle1: "leftMiddleProximal",
  RightShoulder: "rightShoulder", RightArm: "rightUpperArm", RightForeArm: "rightLowerArm", RightHand: "rightHand", RightHandMiddle1: "rightMiddleProximal",
  LeftUpLeg: "leftUpperLeg", LeftLeg: "leftLowerLeg", LeftFoot: "leftFoot", RightUpLeg: "rightUpperLeg", RightLeg: "rightLowerLeg", RightFoot: "rightFoot" };
const EXPR = Object.fromEntries(Object.entries(VRMX.expressions.preset).map(([k, v]) => [k, (v.morphTargetBinds || []).map((b) => ({ node: NODE(b.node), index: b.index, weight: b.weight }))]));
const D = Math.PI / 180, ORDER = ["Hips", "Spine", "Spine1", "Spine2", "Neck", "Head", "LeftUpLeg", "RightUpLeg", "LeftLeg", "RightLeg", "LeftFoot", "RightFoot"];

export function makePerson({ shirt = 0xff6a10, pants = 0x2b3446, helmet = true, stripes = true, scale = 1.12, hair = null } = {}) {
  const fig = skClone(GL.scene); const root = new THREE.Group(); root.add(fig); fig.scale.setScalar(scale);
  const byName = {}; fig.traverse((o) => { byName[o.name] = byName[o.name] || o; });
  const bones = {}; for (const k in MAP) { const hb = VRMX.humanoid.humanBones[MAP[k]]; if (hb) bones[k] = byName[NODE(hb.node)]; }
  const bind = {}; for (const k in bones) bind[k] = bones[k].quaternion.clone();
  // clothes: recolour this person's own copies of the cloth materials (the textures are mostly white → the tint shows)
  const mats = {};
  fig.traverse((o) => { if (!o.isMesh) return; o.castShadow = o.receiveShadow = true; o.frustumCulled = false;
    const fix = (m) => { const c = m.clone(); mats[m.name] = c;
      if (/Tops/.test(m.name)) c.color = new THREE.Color(shirt);
      if (/Bottoms/.test(m.name)) c.color = new THREE.Color(pants);
      if (/Shoes/.test(m.name)) c.color = new THREE.Color(0x3a2e24);
      if (hair && /HAIR/.test(m.name)) c.color = new THREE.Color(hair);
      return c; };
    o.material = Array.isArray(o.material) ? o.material.map(fix) : fix(o.material); });
  // reflective tape on a hi-vis top: two bands, painted as thin rings around the chest
  if (stripes) { const tape = new THREE.MeshStandardMaterial({ color: 0xd8dbe0, roughness: 0.3, metalness: 0.4, emissive: new THREE.Color(0x222222) });
    for (const y of [0.0, 0.07]) { const ring = new THREE.Mesh(new THREE.TorusGeometry(0.135, 0.012, 6, 40), tape); ring.rotation.x = Math.PI / 2; ring.scale.set(1, 0.72, 1); ring.position.y = y; ring.userData.tape = true; bones.Spine1.add(ring); } }
  if (helmet) { const tm = new THREE.MeshStandardMaterial({ color: pants, roughness: 0.85 });
    for (const [up, lo, ft] of [["LeftUpLeg", "LeftLeg", "LeftFoot"], ["RightUpLeg", "RightLeg", "RightFoot"]]) {
      const a = bones[up].getWorldPosition(new THREE.Vector3()), b = bones[lo].getWorldPosition(new THREE.Vector3()), c = bones[ft].getWorldPosition(new THREE.Vector3());
      const seg = (p, q, r0, r1, bone) => { const len = p.distanceTo(q); const g = new THREE.CylinderGeometry(r1, r0, len, 16, 1, true); g.translate(0, len / 2, 0);
        const m = new THREE.Mesh(g, tm); m.castShadow = true; bone.add(m); m.position.copy(bone.worldToLocal(p.clone())); const dirW = q.clone().sub(p).normalize();
        const bq = bone.getWorldQuaternion(new THREE.Quaternion()); m.quaternion.copy(bq.invert().multiply(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dirW))); m.scale.setScalar(1 / scale); };
      seg(a, b, 0.088 * scale, 0.066 * scale, bones[up]); seg(b, c.clone().add(new THREE.Vector3(0, 0.03, 0)), 0.066 * scale, 0.058 * scale, bones[lo]); } }
  // morph meshes (for expressions) by node name
  const morphs = {}; fig.traverse((o) => { if (o.morphTargetInfluences) { const n = o.name in morphs ? o.name : o.parent?.name; (morphs[o.name] = morphs[o.name] || []).push(o); if (o.parent) (morphs[o.parent.name] = morphs[o.parent.name] || []).push(o); } });
  fig.updateMatrixWorld(true);
  // the hard hat: placed upright on the head in the bind pose, then carried by the head bone
  let hat = null;
  if (helmet) { hat = new THREE.Group(); const hm = H.paint(0xf2c413, 0.3);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.118, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), hm); dome.scale.set(1, 0.92, 1.16); hat.add(dome);
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.142, 0.145, 0.01, 32), hm); brim.scale.set(1, 1, 1.22); brim.position.z = 0.022; hat.add(brim);
    const ridge = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.016, 0.25), hm); ridge.position.y = 0.105; hat.add(ridge);
    const lampH = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.024, 0.03, 16), H.metal(0x2e2e2e, 0.4)); lampH.rotation.x = Math.PI / 2; lampH.position.set(0, 0.062, 0.142); hat.add(lampH);
    const lamp = new THREE.Mesh(new THREE.CircleGeometry(0.017, 16), H.glow(0xfff4dc, 2)); lamp.position.set(0, 0.062, 0.158); hat.add(lamp);
    hat.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    const head = bones.Head, top = head.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0, 0.1 * scale, 0.0));
    head.add(hat); hat.position.copy(head.worldToLocal(top)); hat.quaternion.copy(head.getWorldQuaternion(new THREE.Quaternion()).invert()); hat.scale.setScalar(1.3 / scale); hat.translateY(0.035 / scale); }
  let tool = null;
  const toolFrame = (() => { const h = bones.RightHand, f = bones.RightHandMiddle1; const hp = h.getWorldPosition(new THREE.Vector3()), fp = f.getWorldPosition(new THREE.Vector3());
    const along = fp.sub(hp).normalize(); return h.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), along)); })();
  const P = {
    root, bones, hat,
    /** back to the rest pose, neutral face */
    base() { for (const k in bones) bones[k].quaternion.copy(bind[k]); P.face({}); return P; },
    /** turn joints about body axes, degrees: { Spine: [bendForward, twist, tilt], LeftUpLeg: [-80, 0, 0], ... } */
    pose(p = {}) { root.updateMatrixWorld(true); const rq = root.getWorldQuaternion(new THREE.Quaternion());
      for (const k of ORDER) { const r = p[k], b = bones[k]; if (!r || !b) continue;
        const w = new THREE.Quaternion().setFromEuler(new THREE.Euler(r[0] * D, r[1] * D, r[2] * D, "YXZ")); const wq = rq.clone().multiply(w).multiply(rq.clone().invert());
        const bw = b.getWorldQuaternion(new THREE.Quaternion()), pw = b.parent.getWorldQuaternion(new THREE.Quaternion());
        b.quaternion.copy(pw.invert().multiply(wq.multiply(bw))); b.updateMatrixWorld(true); }
      root.updateMatrixWorld(true); return P; },
    /** point limb segments in body-space directions, parents first */
    aim(dirs) { const CH = { LeftArm: "LeftForeArm", LeftForeArm: "LeftHand", RightArm: "RightForeArm", RightForeArm: "RightHand", LeftUpLeg: "LeftLeg", LeftLeg: "LeftFoot", RightUpLeg: "RightLeg", RightLeg: "RightFoot", LeftHand: "LeftHandMiddle1", RightHand: "RightHandMiddle1" };
      const order = ["LeftArm", "RightArm", "LeftForeArm", "RightForeArm", "LeftHand", "RightHand", "LeftUpLeg", "RightUpLeg", "LeftLeg", "RightLeg"];
      root.updateMatrixWorld(true); const rq = root.getWorldQuaternion(new THREE.Quaternion());
      for (const k of order) { if (!dirs[k]) continue; const b = bones[k], c = bones[CH[k]]; root.updateMatrixWorld(true);
        const bp = b.getWorldPosition(new THREE.Vector3()), cp = c.getWorldPosition(new THREE.Vector3()); const cur = cp.sub(bp).normalize();
        const want = new THREE.Vector3(...dirs[k]).normalize().applyQuaternion(rq);
        const delta = new THREE.Quaternion().setFromUnitVectors(cur, want); const bw = b.getWorldQuaternion(new THREE.Quaternion()), pw = b.parent.getWorldQuaternion(new THREE.Quaternion());
        b.quaternion.copy(pw.invert().multiply(delta.multiply(bw))); }
      root.updateMatrixWorld(true); return P; },
    /** facial expression weights, e.g. { angry: 1, aa: 0.5 } (others go to 0) */
    face(w = {}) { for (const list of Object.values(morphs)) for (const m of list) m.morphTargetInfluences.fill(0);
      for (const [name, k] of Object.entries(w)) for (const b of EXPR[name] || []) for (const m of morphs[b.node] || []) if (b.index < m.morphTargetInfluences.length) m.morphTargetInfluences[b.index] = Math.min(1, m.morphTargetInfluences[b.index] + b.weight * k);
      return P; },
    /** a tool (Object3D, metres, handle along +y, grip near y 0) held in the right hand, its handle along the fingers */
    hold(obj, { grip = 0.1, roll = 0 } = {}) { if (!obj) { if (tool) tool.parent?.remove(tool); tool = null; return P; }
      if (tool !== obj) { if (tool) tool.parent?.remove(tool); tool = obj; bones.RightHand.add(obj); obj.scale.setScalar(1 / scale); }
      obj.quaternion.copy(toolFrame).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), roll)); obj.position.set(0, 0, 0); obj.translateY(-grip); return P; },
    wet(k) { for (const m of Object.values(mats)) { if (m.roughness !== undefined) m.roughness = 1 - 0.85 * k; } },
    /** a point near a joint: offset in centimetres along the BODY axes */
    at(name, off = [0, 0, 0]) { root.updateMatrixWorld(true); return bones[name].getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(...off.map((v) => v / 100)).applyQuaternion(root.getWorldQuaternion(new THREE.Quaternion()))); },
  };
  P.base();
  return P;
}
