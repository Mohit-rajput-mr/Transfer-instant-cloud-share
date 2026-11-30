// People for Gotthard v3: the kit's rigged mannequin (three.js "Xbot", Mixamo rig: 65 bones, fingers, proper skin
// weights) dressed by region — hi-vis shirt or a passenger's top, trousers, shoes, skin — with a hard hat on the head
// bone and a tool in the right hand. Poses are degree offsets on top of the T-pose bind (or a sampled clip), so arms
// bend without tearing (the anatomy scan used in v2 was never built to animate).
//   const P = makePerson({ shirt: 0xff6a10 }); scene.add(P.root); P.pose({ RightArm: [0, 0, 60] }); P.holdPick(pick)
import { THREE, H } from "./kit/hd.js";
import { GLTFLoader } from "./kit/lib/jsm/loaders/GLTFLoader.js";
import { clone as skClone } from "./kit/lib/jsm/utils/SkeletonUtils.js";
const GL = await new Promise((ok) => new GLTFLoader().load("kit/models/Xbot.glb", ok));
const D = Math.PI / 180;

function dressMat({ shirt, pants, skin, shoes, stripes }) {
  const m = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.7, metalness: 0, sheen: 0.4, sheenColor: new THREE.Color(0xffffff) });
  const U = { uShirt: { value: new THREE.Color(shirt) }, uPants: { value: new THREE.Color(pants) }, uSkin: { value: new THREE.Color(skin) }, uShoes: { value: new THREE.Color(shoes) }, uStripes: { value: stripes ? 1 : 0 }, uWet: { value: 0 } };
  m.onBeforeCompile = (s) => { Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vBind;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvBind = position;");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vBind; uniform vec3 uShirt, uPants, uSkin, uShoes; uniform float uStripes, uWet;")
      .replace("#include <color_fragment>", `#include <color_fragment>
        { vec3 p = vBind; float ax = abs(p.x); vec3 c;
          // T-pose bind: head above 1.52 m, hands beyond |x| 0.66 m, sleeves to the elbows (|x| < 0.48), shoes below 0.1 m
          if (p.y > 1.50 || ax > 0.66) c = uSkin;
          else if (p.y < 0.095) c = uShoes;
          else if (p.y < 1.06 && ax < 0.3) c = uPants;
          else if (ax < 0.48) c = uShirt;
          else c = uSkin;
          // reflective tape on the hi-vis shirt: a band round the chest and over the shoulders
          if (uStripes > 0.5 && ax < 0.48 && p.y > 0.98 && p.y < 1.5) { float band = step(abs(p.y - 1.17), 0.025) + step(abs(p.y - 1.07), 0.025) * 0.0 + step(abs(ax - 0.1), 0.022) * step(1.2, p.y); if (band > 0.0) c = vec3(0.82, 0.84, 0.86); }
          diffuseColor.rgb = c * mix(1.0, 0.6, uWet); }`)
      .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\n roughnessFactor = mix(roughnessFactor, 0.15, uWet);"); };
  m.customProgramCacheKey = () => "dress";
  m.userData.U = U; return m;
}

export function makePerson({ shirt = 0xff6a10, pants = 0x2b3446, skin = 0xc68e6a, shoes = 0x2a2420, helmet = true, stripes = true } = {}) {
  const fig = skClone(GL.scene); const root = new THREE.Group(); root.add(fig);
  const mat = dressMat({ shirt, pants, skin, shoes, stripes });
  fig.traverse((o) => { if (o.isSkinnedMesh) { o.material = mat; o.castShadow = o.receiveShadow = true; o.frustumCulled = false; } });
  const bones = {}; fig.traverse((o) => { if (o.isBone) bones[o.name.replace("mixamorig:", "").replace("mixamorig", "")] = o; });
  const bind = {}; for (const k in bones) bind[k] = bones[k].quaternion.clone();
  const mixer = new THREE.AnimationMixer(fig); const clips = Object.fromEntries(GL.animations.map((a) => [a.name, a])); let action = null;
  // the hard hat rides the head bone (bone space is centimetres under the 0.01 armature scale)
  let hat = null;
  if (helmet) { hat = new THREE.Group(); const hm = H.paint(0xf2c413, 0.3);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(10.5, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), hm); dome.scale.set(1, 0.95, 1.18); hat.add(dome);
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(12.6, 12.8, 1.0, 32), hm); brim.scale.set(1, 1, 1.22); brim.position.z = 2; hat.add(brim);
    const ridge = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.4, 22), hm); ridge.position.y = 9.6; hat.add(ridge);
    const lampH = new THREE.Mesh(new THREE.CylinderGeometry(1.8, 2.1, 2.6, 16), H.metal(0x2e2e2e, 0.4)); lampH.rotation.x = Math.PI / 2; lampH.position.set(0, 5.5, 12.4); hat.add(lampH);
    const lamp = new THREE.Mesh(new THREE.CircleGeometry(1.5, 16), H.glow(0xfff4dc, 2.2)); lamp.position.set(0, 5.5, 13.8); hat.add(lamp);
    hat.position.set(0, 13.5, 1.0); hat.traverse((o) => { if (o.isMesh) o.castShadow = true; }); bones.Head.add(hat); }
  let tool = null;
  const P = {
    root, bones, mat, hat,
    /** start from the bind T-pose, or from a clip sampled at time `at` */
    base(clip = null, at = 0) { if (clip && clips[clip]) { if (!action || action.getClip().name !== clip) { mixer.stopAllAction(); action = mixer.clipAction(clips[clip]); action.play(); } action.time = at; mixer.update(0); } else { mixer.stopAllAction(); action = null; for (const k in bones) bones[k].quaternion.copy(bind[k]); } return P; },
    /** degree offsets per bone, applied in the bone's own frame on top of the current base */
    pose(p = {}) { const q = new THREE.Quaternion(), e = new THREE.Euler(); for (const k in p) { const b = bones[k]; if (!b) continue; const r = p[k]; b.quaternion.multiply(q.setFromEuler(e.set(r[0] * D, r[1] * D, r[2] * D))); } root.updateMatrixWorld(true); return P; },
    /** a tool (Object3D, metres, handle along +y, grip near y 0) held in the right hand */
    hold(obj, { grip = 0.12, rot = [0, 0, 0] } = {}) { if (!obj) { if (tool) tool.parent?.remove(tool); tool = null; return P; } if (tool !== obj) { if (tool) tool.parent?.remove(tool); tool = obj; bones.RightHand.add(obj); obj.scale.setScalar(100); }
      obj.position.set(0, 9, 2); obj.rotation.set(rot[0] * D, rot[1] * D, rot[2] * D); obj.translateY(-grip * 100); return P; },
    /** point limb segments in body-space directions (character faces +z, its left is +x, up is +y), parents first:
     *  P.aim({ RightArm: [-0.2, -1, 0.5], RightForeArm: [0, 0.3, 1] }) */
    aim(dirs) { const CH = { LeftArm: "LeftForeArm", LeftForeArm: "LeftHand", RightArm: "RightForeArm", RightForeArm: "RightHand", LeftUpLeg: "LeftLeg", LeftLeg: "LeftFoot", RightUpLeg: "RightLeg", RightLeg: "RightFoot", LeftHand: "LeftHandMiddle1", RightHand: "RightHandMiddle1" };
      const order = ["LeftArm", "RightArm", "LeftForeArm", "RightForeArm", "LeftHand", "RightHand", "LeftUpLeg", "RightUpLeg", "LeftLeg", "RightLeg"];
      root.updateMatrixWorld(true); const rq = root.getWorldQuaternion(new THREE.Quaternion());
      for (const k of order) { if (!dirs[k]) continue; const b = bones[k], c = bones[CH[k]]; root.updateMatrixWorld(true);
        const bp = b.getWorldPosition(new THREE.Vector3()), cp = c.getWorldPosition(new THREE.Vector3()); const cur = cp.sub(bp).normalize();
        const want = new THREE.Vector3(...dirs[k]).normalize().applyQuaternion(rq);
        const delta = new THREE.Quaternion().setFromUnitVectors(cur, want); const bw = b.getWorldQuaternion(new THREE.Quaternion()), pw = b.parent.getWorldQuaternion(new THREE.Quaternion());
        b.quaternion.copy(pw.invert().multiply(delta.multiply(bw))); }
      root.updateMatrixWorld(true); return P; },
    wet(k) { mat.userData.U.uWet.value = k; },
    at(name, off = [0, 0, 0]) { return bones[name].localToWorld(new THREE.Vector3(...off)); },
  };
  P.base();
  return P;
}
