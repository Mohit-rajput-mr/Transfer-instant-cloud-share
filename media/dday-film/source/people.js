// The people. German side: the CC0 "WW2 Panzergrenadier" (Mixamo rig, scanned-quality face, camo scrim helmet), posed bone by bone,
// arms by two-bone IK, with a FACE RIG we add ourselves: the model has no jaw bone or blendshapes, so the skinning shader moves the
// face vertices in bind space (jaw drop, lips apart, brows down and together, eyes narrowed, cheek tension, breathing, blinks).
// POV arms: the first-person uniform (tunic sleeves + gloves), posed by IK onto the gun's grips.
// American side: the CC BY "American soldier WW2", unrigged, so its limbs are swung in the vertex shader (hips, knees, shoulders),
// one instanced crowd per material, each man with his own phase, speed, wade depth and fall.
import { THREE } from "./kit/hd.js";
import { glb } from "./world.js";
import { clone as skClone } from "./kit/lib/jsm/utils/SkeletonUtils.js";
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

export function setWorldQ(b, wq) { b.parent.updateMatrixWorld(true); const pq = b.parent.getWorldQuaternion(new THREE.Quaternion()); b.quaternion.copy(pq.invert().multiply(wq)); b.updateMatrixWorld(true); }
export function twoBone(A, B, C, target, pole) {
  A.parent.updateMatrixWorld(true); A.updateMatrixWorld(true);
  const a = A.getWorldPosition(V()), b = B.getWorldPosition(V()), c = C.getWorldPosition(V());
  const l1 = a.distanceTo(b), l2 = b.distanceTo(c); const d = target.clone().sub(a); const len = Math.min(d.length(), (l1 + l2) * 0.999); d.setLength(Math.max(len, Math.abs(l1 - l2) + 1e-4));
  const axis = d.clone().normalize(); let bend = pole ? pole.clone() : b.clone().sub(a); bend.addScaledVector(axis, -bend.dot(axis)); if (bend.lengthSq() < 1e-10) bend = V(0, 0, 1).cross(axis); bend.normalize();
  const L = d.length(); const x = (l1 * l1 - l2 * l2 + L * L) / (2 * L), y = Math.sqrt(Math.max(0, l1 * l1 - x * x));
  const bNew = a.clone().addScaledVector(axis, x).addScaledVector(bend, y), cNew = a.clone().add(d);
  const swing = (bone, from, to) => { const q = new THREE.Quaternion().setFromUnitVectors(from.normalize(), to.normalize()); setWorldQ(bone, q.multiply(bone.getWorldQuaternion(new THREE.Quaternion()))); };
  swing(A, b.clone().sub(a), bNew.clone().sub(a));
  const b2 = B.getWorldPosition(V()), c2 = C.getWorldPosition(V()); swing(B, c2.clone().sub(b2), cNew.clone().sub(b2));
}
const bmap = (root) => { const m = {}; root.traverse((o) => { if (o.isBone) m[o.name.replace(/^mixamorig:?/, "").replace(/^ValveBiped\.?/, "").replace(/_\d+$/, "")] = o; }); return m; };

// ---------------------------------------------------------------- the grenadier (sergeant, comrades)
// face rig in the model's bind space (units: the model's own, the head is ~16 units tall). Measured on the mesh: chin ≈ y 74.5,
// mouth ≈ y 76.6, nose tip ≈ y 78.4 z 9.0, eyes ≈ y 79.6 x ±3.0, brows ≈ y 81.0; the face looks +z.
export const FACE = { mouthY: 76.6, chinY: 74.2, browY: 81.0, eyeY: 79.6, eyeX: 3.0, front: 4.5 };
export async function loadGrenadier({ tint = 1 } = {}) {
  const g = await glb("ww2_panzergrenadier_2k_cc0.glb"); const root = skClone(g.scene); const holder = new THREE.Group(); holder.add(root);
  root.updateMatrixWorld(true); const box = new THREE.Box3().setFromObject(root); const k = 1.8 / (box.max.y - box.min.y);
  root.scale.multiplyScalar(k); root.position.y = -box.min.y * k;
  const B = bmap(root); const rest = {}; for (const n in B) rest[n] = B[n].quaternion.clone();
  const FU = { uJaw: { value: 0 }, uBrow: { value: 0 }, uSquint: { value: 0 }, uLips: { value: 0 }, uSneer: { value: 0 }, uBlink: { value: 0 } };
  root.traverse((o) => { if (!o.isMesh) return; o.castShadow = o.receiveShadow = true; o.frustumCulled = false;
    if (o.material.name !== "Material.003") return;   // the body + head mesh
    const m = o.material.clone(); o.material = m;
    m.onBeforeCompile = (sh) => { Object.assign(sh.uniforms, FU);
      sh.vertexShader = sh.vertexShader.replace("#include <common>", `#include <common>
uniform float uJaw, uBrow, uSquint, uLips, uSneer, uBlink;`).replace("#include <begin_vertex>", `#include <begin_vertex>
  { vec3 p = transformed; float face = smoothstep(${FACE.front.toFixed(1)}, ${(FACE.front + 2.5).toFixed(1)}, p.z) * (1.0 - smoothstep(6.5, 8.5, abs(p.x)));
    // jaw: everything under the mouth line, inside the head, swings down/back about the ear axis
    float jw = smoothstep(${FACE.mouthY.toFixed(1)} + 0.3, ${FACE.mouthY.toFixed(1)} - 0.6, p.y) * smoothstep(${(FACE.chinY - 3.2).toFixed(1)}, ${(FACE.chinY - 0.6).toFixed(1)}, p.y) * smoothstep(-1.0, 3.0, p.z) * (1.0 - smoothstep(5.5, 7.5, abs(p.x)));
    float ang = uJaw * 0.22 * jw; vec3 pv = vec3(0.0, 79.0, -1.0); vec3 r = p - pv; r = vec3(r.x, r.y * cos(ang) - r.z * sin(ang) * -1.0, r.z * cos(ang) + r.y * sin(ang) * -1.0); p = mix(p, pv + r, jw);
    // lips: the mouth corners pull out and the lips part (fear / shouting), a sneer lifts the upper lip
    float lip = face * smoothstep(1.6, 0.0, abs(p.y - ${FACE.mouthY.toFixed(1)})) * (1.0 - smoothstep(1.5, 3.2, abs(p.x)));
    p.x += sign(p.x) * uLips * 0.35 * lip; p.y += (p.y > ${FACE.mouthY.toFixed(1)} ? 1.0 : -0.6) * uLips * 0.25 * lip + uSneer * 0.25 * lip * step(${FACE.mouthY.toFixed(1)}, p.y);
    // brows: down and together (anger / strain) — or up (fear) when uBrow < 0
    float brw = face * smoothstep(1.4, 0.0, abs(p.y - ${FACE.browY.toFixed(1)})) * (1.0 - smoothstep(1.0, 4.8, abs(p.x)));
    p.y -= uBrow * 0.45 * brw; p.x -= sign(p.x) * max(uBrow, 0.0) * 0.25 * brw * (1.0 - smoothstep(0.5, 3.0, abs(p.x))); p.z += max(uBrow, 0.0) * 0.12 * brw;
    // eyes: lids close by squint and blink (the lid band above/below the eye centre moves toward it)
    float eye = face * smoothstep(1.3, 0.2, length(vec2(abs(p.x) - ${FACE.eyeX.toFixed(1)}, (p.y - ${FACE.eyeY.toFixed(1)}) * 0.9)));
    float close = clamp(uSquint * 0.45 + uBlink, 0.0, 1.0); p.y += (${FACE.eyeY.toFixed(1)} - p.y) * close * eye * 0.85;
    transformed = p; }`);
    };
    m.customProgramCacheKey = () => "grenface"; });
  const P = { holder, root, B, FU, k };
  const y0 = root.position.y; P.y0 = y0;
  P.reset = () => { for (const n in rest) B[n].quaternion.copy(rest[n]); root.position.set(0, y0, 0); root.rotation.set(0, 0, 0); root.updateMatrixWorld(true); };
  /** local euler (deg) on a bone, multiplied onto its rest pose */
  P.rot = (n, x = 0, y = 0, z = 0) => { const b = B[n]; if (!b) return; b.quaternion.copy(rest[n]).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(x * Math.PI / 180, y * Math.PI / 180, z * Math.PI / 180))); };
  P.ik = (side, target, pole) => { const S = side === "L" ? "Left" : "Right"; root.updateMatrixWorld(true); twoBone(B[S + "Arm"], B[S + "ForeArm"], B[S + "Hand"], target, pole); };
  P.legIK = (side, target, pole) => { const S = side === "L" ? "Left" : "Right"; root.updateMatrixWorld(true); twoBone(B[S + "UpLeg"], B[S + "Leg"], B[S + "Foot"], target, pole); };
  /** fingers: curl 0 = open, 1 = fist (each joint ~ 70°), thumb separately */
  P.fingers = (side, curl, thumb = curl * 0.6, spread = 0) => { const S = side === "L" ? "Left" : "Right", sg = side === "L" ? -1 : 1;
    for (const f of ["Index", "Middle", "Ring", "Pinky"]) for (let j = 1; j <= 3; j++) { const b = B[`${S}Hand${f}${j}`]; if (!b) continue; const n = `${S}Hand${f}${j}`;
      b.quaternion.copy(rest[n]).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, sg * curl * (j === 1 ? 1.15 : 1.25) * (f === "Pinky" ? 1.1 : 1), "XYZ"))); }
    for (let j = 1; j <= 3; j++) { const n = `${S}HandThumb${j}`, b = B[n]; if (!b) continue; b.quaternion.copy(rest[n]).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0, sg * thumb * 0.6, sg * thumb * 0.25))); } };
  P.head = () => B.Head.getWorldPosition(V());
  // measured on this rig: fingers along the hand bone's +Y, the palm faces +X (left hand) / −X (right hand), the index side is +Z. Aim a hand: fingers along fy, palm toward pn
  P.aimHand = (side, fy, pn) => { const y = fy.clone().normalize(), x = (side === "L" ? pn.clone() : pn.clone().negate()); x.addScaledVector(y, -x.dot(y)).normalize(); const z = x.clone().cross(y);
    setWorldQ(B[side === "L" ? "LeftHand" : "RightHand"], new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z))); root.updateMatrixWorld(true); };
  P.face = (o) => { for (const k in o) if (FU["u" + k[0].toUpperCase() + k.slice(1)]) FU["u" + k[0].toUpperCase() + k.slice(1)].value = o[k]; };
  return P;
}

// ---------------------------------------------------------------- first-person arms (the uniform viewmodel)
export async function loadPOV() {
  const g = await glb("german_tunic_uniform.glb"); const root = skClone(g.scene); const holder = new THREE.Group(); holder.add(root);
  const B = bmap(root); const rest = {}; for (const n in B) rest[n] = B[n].quaternion.clone();
  let glove = null; root.traverse((o) => { if (!o.isMesh) return; o.frustumCulled = false; o.castShadow = true; o.receiveShadow = true; if (/legs/.test(o.material.name)) o.visible = false; if (/glove/.test(o.material.name)) glove = o; });
  const P = { holder, root, B, glove, gloveM: glove && glove.material };
  P.reset = () => { for (const n in rest) B[n].quaternion.copy(rest[n]); root.updateMatrixWorld(true); };
  P.ik = (side, target, pole) => { const S = side === "L" ? "L" : "R"; root.updateMatrixWorld(true); twoBone(B[`Bip01_${S}_UpperArm`], B[`Bip01_${S}_Forearm`], B[`Bip01_${S}_Hand`], target, pole);
    // the forearm roll bones follow the hand (else the sleeve twists flat)
    for (const r of ["", "1", "2"]) { const n = (S === "L" ? "LeftForeArmRoll" : "RightForeArmRoll") + r; if (B[n]) B[n].quaternion.copy(rest[n]); } };
  P.handQ = (side, wq) => { const b = B[`Bip01_${side}_Hand`]; setWorldQ(b, wq); };
  // measured on this rig: the fingers run along the hand bone's +X, the palm faces +Y (both hands). Aim the hand: fingers along fx, palm toward pn
  P.aimHand = (side, fx, pn) => { const x = fx.clone().normalize(), z = x.clone().cross(pn).normalize(), y = z.clone().cross(x);
    P.handQ(side, new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z))); root.updateMatrixWorld(true); };
  P.fingers = (side, curl, thumb = curl * 0.5, index = curl) => { for (const k of Object.keys(B)) { const m = k.match(new RegExp(`^Bip01_${side}_Finger(\\d)(\\d)?$`)); if (!m) continue;
      const f = +m[1], j = m[2] ? +m[2] : 0; const cu = f === 1 ? index : curl;
      // measured on this rig (palm-side test): fingers flex about +Z (−Z bent them backwards); the thumb opposes about ∓Y with a little +Z
      const e = f === 0 ? new THREE.Euler(0, (side === "R" ? -0.7 : 0.7) * thumb * (j === 0 ? 1 : 0.6), 0.4 * thumb, "XYZ") : new THREE.Euler(0, 0, cu * (j === 0 ? 1.0 : 1.15), "XYZ");
      B[k].quaternion.copy(rest[k]).multiply(new THREE.Quaternion().setFromEuler(e)); } };
  P.head = () => B.Bip01_Head1.getWorldPosition(V());
  return P;
}

// ---------------------------------------------------------------- the American infantry: an instanced crowd with shader limbs
// bind pose of the model (2 units tall, feet at −1, the shoulders at y ≈ 0.48, hips at y ≈ −0.08, arms hanging out to x ±0.58).
export async function loadCrowd(N) {
  const g = await glb("american_soldier_ww2.glb"); const src = g.scene; src.updateMatrixWorld(true);
  const meshes = []; src.traverse((o) => { if (o.isMesh) meshes.push(o); });
  const group = new THREE.Group(); const S = 1.78 / 2;   // 1.78 m tall
  // per instance: phase, speed (run cycle rate), pose (0 run, 1 wade/arms up, 2 fallen/crawl, 3 climb)
  const aPh = new Float32Array(N), aPose = new Float32Array(N);
  for (let i = 0; i < N; i++) { aPh[i] = Math.random() * 6.283; }
  const U = { uT: { value: 0 } }; const IM = [];
  for (const m of meshes) {
    const geo = m.geometry.clone(); geo.applyMatrix4(m.matrixWorld); geo.translate(0, 1, 0); geo.scale(S, S, S);   // feet at 0, metres
    geo.setAttribute("aPh", new THREE.InstancedBufferAttribute(aPh, 1)); geo.setAttribute("aPose", new THREE.InstancedBufferAttribute(aPose, 1));
    const mat = m.material.clone();
    mat.onBeforeCompile = (sh) => { Object.assign(sh.uniforms, U);
      sh.vertexShader = sh.vertexShader.replace("#include <common>", `#include <common>
attribute float aPh; attribute float aPose; uniform float uT;
vec3 rotX(vec3 p, vec3 o, float a){ p -= o; float c = cos(a), s = sin(a); return o + vec3(p.x, p.y * c - p.z * s, p.y * s + p.z * c); }
vec3 rotZ(vec3 p, vec3 o, float a){ p -= o; float c = cos(a), s = sin(a); return o + vec3(p.x * c - p.y * s, p.x * s + p.y * c, p.z); }`)
        .replace("#include <begin_vertex>", `#include <begin_vertex>
  { vec3 p = transformed; float ph = aPh + uT * (aPose < 0.5 ? 10.5 : aPose < 1.5 ? 4.5 : 3.0);
    float sd = p.x > 0.0 ? 1.0 : -1.0; float sw = sin(ph + (sd > 0.0 ? 0.0 : 3.1416));
    float hipY = ${(0.92).toFixed(2)}, kneeY = 0.5, shY = 1.32;
    // legs: below the hips, swing about the hip; the shin folds back at the knee on the back swing
    float leg = 1.0 - smoothstep(hipY - 0.06, hipY + 0.04, p.y);
    float amp = aPose < 0.5 ? 0.62 : aPose < 1.5 ? 0.32 : 0.15;
    float knee = (1.0 - smoothstep(kneeY - 0.04, kneeY + 0.04, p.y)) * leg;
    // climb (pose 3): the lead leg steps high (hip forward, knee folded), the other pushes straight; slow alternating steps
    float up = 0.5 + 0.5 * sw;
    float kA = aPose > 2.5 ? 0.25 + 1.25 * up : max(0.0, -sw) * amp * 1.4 + 0.05;
    float hA = aPose > 2.5 ? -0.15 - 0.95 * up : sw * amp;
    p = mix(p, rotX(p, vec3(0.0, kneeY, 0.0), kA), knee);
    p = mix(p, rotX(p, vec3(0.0, hipY, 0.0), hA), leg);
    // arms: hanging (rotate the A-pose arms down to the body), then the rifle carry: both forearms forward and up
    float arm = smoothstep(0.17, 0.26, abs(p.x)) * smoothstep(0.75, 0.95, p.y);
    vec3 sh = vec3(sd * 0.2, shY, 0.0);
    p = mix(p, rotZ(p, sh, -sd * 0.62), arm);
    float carry = aPose < 0.5 ? 0.0 : aPose < 1.5 ? 1.0 : 0.4;
    // running: the elbows bend (forearms forward) and the arms pump against the legs
    float run = aPose < 0.5 ? 1.0 : 0.0;
    float elb = arm * (1.0 - smoothstep(0.98, 1.06, p.y)) * run;
    p = mix(p, rotX(p, vec3(0.0, 1.03, 0.0), -1.35), elb);
    // climbers reach ahead for hand-holds, alternating with the legs
    float armA = aPose > 2.5 ? -1.55 + 0.45 * sw : run > 0.5 ? -sw * 0.75 - 0.1 : -0.9 * carry - sw * 0.25 * (1.0 - carry * 0.6);
    p = mix(p, rotX(p, sh, armA), arm);
    // torso lean forward when running / wading
    float lean = aPose < 0.5 ? 0.28 : aPose < 1.5 ? 0.12 : aPose > 2.5 ? 0.62 : 0.0;
    p = mix(p, rotX(p, vec3(0.0, hipY, 0.0), lean), smoothstep(hipY - 0.05, hipY + 0.1, p.y));
    p.y += (aPose < 0.5 ? abs(sin(ph)) * 0.06 : aPose > 2.5 ? up * 0.08 - 0.12 : 0.0);
    transformed = p; }`);
    };
    mat.customProgramCacheKey = () => "crowd" + m.material.name;
    const im = new THREE.InstancedMesh(geo, mat, N); im.castShadow = true; im.receiveShadow = true; im.frustumCulled = false; im.count = 0; group.add(im); IM.push(im);
  }
  const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = V(1, 1, 1);
  const C = { group, U, N, aPose, IM, n: 0 };
  /** begin a frame */
  C.begin = (t) => { U.uT.value = t; C.n = 0; };
  /** one man: world pos, heading (rad, 0 = +z), pose, phase, fall (0 standing … 1 lying), sink (water depth hides nothing: the water does) */
  C.add = (p, head, pose = 0, ph = 0, fall = 0) => { if (C.n >= N) return; const i = C.n++;
    _q.setFromEuler(new THREE.Euler(-fall * 1.45, head, 0, "YXZ")); _m.compose(p, _q, _s);
    for (const im of IM) { im.setMatrixAt(i, _m); im.geometry.attributes.aPh.array[i] = ph; im.geometry.attributes.aPose.array[i] = pose; } };
  C.end = () => { for (const im of IM) { im.count = C.n; im.instanceMatrix.needsUpdate = true; im.geometry.attributes.aPh.needsUpdate = true; im.geometry.attributes.aPose.needsUpdate = true; } };
  return C;
}
