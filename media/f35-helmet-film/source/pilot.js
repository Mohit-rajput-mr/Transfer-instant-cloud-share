// THE PILOT: Rocketbox Military_Male_06 (MIT) in a sage-green flight suit (texture recoloured, folds kept), seated with
// two-bone IK (feet on the pedals, right hand on the side-stick, left on the throttle).
// THE HELMET: HGU-55/P shell + fittings (Printables 475861 by Daniel, CC BY-SA 4.0) dressed as the F-35 Gen III HMDS:
// a large display visor (the combiner the projectors shine onto), the night-vision camera on the brow, the two projector
// housings at the temples, a head-tracker sensor on top, an MBU-20/P-style oxygen mask with a corrugated hose.
import { THREE, H, RoundedBoxGeometry } from "./kit/hd.js";
import { GLTFLoader } from "./kit/lib/jsm/loaders/GLTFLoader.js";
import { loadAvatar, HTEXP } from "./kit/humans.js";
const { V } = H;

function corrugatedTube(curve, r0, n = 220, rings = 70, seg = 14) {
  const pos = [], idx = [], fr = curve.computeFrenetFrames(n, false);
  for (let i = 0; i <= n; i++) { const s = i / n, p = curve.getPointAt(s), N = fr.normals[i], B = fr.binormals[i]; const r = r0 * (1 + 0.13 * Math.pow(Math.abs(Math.sin(s * Math.PI * rings)), 3));
    for (let j = 0; j <= seg; j++) { const a = (j / seg) * Math.PI * 2; pos.push(p.x + r * (Math.cos(a) * N.x + Math.sin(a) * B.x), p.y + r * (Math.cos(a) * N.y + Math.sin(a) * B.y), p.z + r * (Math.cos(a) * N.z + Math.sin(a) * B.z)); } }
  for (let i = 0; i < n; i++) for (let j = 0; j < seg; j++) { const a = i * (seg + 1) + j, b = a + seg + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}

export async function makeHelmet(env) {
  const HM = new THREE.Group();     // origin = centre of the dome, +y up, +z where the face looks
  const g = await new GLTFLoader().loadAsync("kit/models/helmet/hgu55.glb");
  const shellM = new THREE.MeshPhysicalMaterial({ color: 0x2c3034, roughness: 0.32, metalness: 0.1, clearcoat: 1, clearcoatRoughness: 0.18, envMap: env, envMapIntensity: 0.9 });
  const partM = new THREE.MeshPhysicalMaterial({ color: 0x1a1b1c, roughness: 0.55, metalness: 0.35, envMap: env, envMapIntensity: 0.6 });
  g.scene.traverse((o) => { if (o.isMesh) { o.material = /shell|cover/.test(o.name) ? shellM : partM; o.castShadow = o.receiveShadow = true; } });
  g.scene.scale.setScalar(1.08); HM.add(g.scene);                                     // the Gen III shell is bulkier than an HGU-55
  // the display visor: a section of an ellipsoid in front of the face (brow → below the nose)
  const visorG = new THREE.SphereGeometry(0.158, 64, 32, Math.PI * 0.5 - 1.15, 2.3, Math.PI * 0.43, Math.PI * 0.27); visorG.scale(1.0, 1.08, 1.12);
  // SphereGeometry phi starts at -x going around: rotate so the section is centred on +z
  visorG.rotateY(-Math.PI / 2 + Math.PI / 2);
  const visorM = new THREE.MeshPhysicalMaterial({ color: 0x8a6a2a, roughness: 0.04, metalness: 1.0, envMap: env, envMapIntensity: 1.5, transparent: true, opacity: 0.9, clearcoat: 1, side: THREE.FrontSide });
  const visor = new THREE.Mesh(visorG, visorM); visor.position.set(0, -0.005, 0.012); HM.add(visor);
  // inside of the visor: the projected picture (green symbology / IR) — a canvas on the back face, additive
  const VIS = document.createElement("canvas"); VIS.width = 512; VIS.height = 256; const vt = new THREE.CanvasTexture(VIS); vt.colorSpace = THREE.SRGBColorSpace;
  const innerM = new THREE.MeshBasicMaterial({ map: vt, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
  const inner = new THREE.Mesh(visorG, innerM); inner.position.copy(visor.position); inner.scale.setScalar(0.995); HM.add(inner);
  // visor guard / rail along the top edge of the visor
  const rail = new THREE.Mesh(new THREE.TorusGeometry(0.163, 0.009, 20, 160, 2.2), partM); rail.rotation.set(Math.PI / 2 - 0.25, 0, Math.PI / 2 - 1.1 + Math.PI); rail.position.set(0, 0.035, 0.004); rail.scale.set(1, 1.12, 1); HM.add(rail);
  // brow night-vision camera, projector housings at the temples, tracker sensor on top
  // v3: every fitting is a smooth moulded shape (lathe / ellipsoid), not a box
  const glassM = new THREE.MeshPhysicalMaterial({ color: 0x020203, roughness: 0.02, metalness: 0.2, envMap: env, envMapIntensity: 2.2, clearcoat: 1, clearcoatRoughness: 0.02, iridescence: 0.6, iridescenceIOR: 1.6 });
  const ringM = new THREE.MeshPhysicalMaterial({ color: 0x6b7178, roughness: 0.28, metalness: 0.9, envMap: env, envMapIntensity: 1.2 });
  const pod = (rx, ry, rz) => { const g = new THREE.SphereGeometry(1, 48, 32); g.scale(rx, ry, rz); return g; };
  // night-vision camera (ISIE-11 class): a streamlined pod on the brow, lens + bright bezel ring + window gasket
  const camH = new THREE.Group(); camH.position.set(0, 0.112, 0.1); camH.rotation.x = 0.42; HM.add(camH);
  { const prof = []; for (let i = 0; i <= 24; i++) { const u = i / 24; prof.push(new THREE.Vector2(0.0001 + 0.021 * Math.sin(Math.PI * Math.min(1, u * 1.15)) ** 0.6 * (1 - 0.25 * u), -0.03 + 0.062 * u)); }
    const body = new THREE.Mesh(new THREE.LatheGeometry(prof, 48), shellM); body.rotation.x = Math.PI / 2; body.scale.set(1.25, 1, 0.8); camH.add(body);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.0125, 0.0022, 16, 48), ringM); ring.position.z = 0.03; camH.add(ring);
    const lens = new THREE.Mesh(new THREE.SphereGeometry(0.0118, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), glassM); lens.rotation.x = Math.PI / 2; lens.scale.set(1, 1, 0.35); lens.position.z = 0.03; camH.add(lens);
    const foot = new THREE.Mesh(pod(0.03, 0.008, 0.04), partM); foot.position.set(0, -0.012, -0.01); camH.add(foot); }
  // projector housings at the temples: long smooth pods following the shell, a seam + a small vent grille
  const PROJ = [-1, 1].map((s) => { const p = new THREE.Group(); p.position.set(s * 0.141, 0.014, 0.04); p.rotation.y = s * 0.3; HM.add(p);
    const b = new THREE.Mesh(pod(0.02, 0.026, 0.062), shellM); b.castShadow = true; p.add(b);
    const seam = new THREE.Mesh(new THREE.TorusGeometry(0.0205, 0.0012, 8, 48), partM); seam.rotation.y = Math.PI / 2; seam.scale.set(1, 1.27, 1); seam.position.z = 0.0; p.add(seam);
    for (let i = 0; i < 5; i++) { const v = new THREE.Mesh(new THREE.CapsuleGeometry(0.0016, 0.022, 4, 8), partM); v.rotation.x = Math.PI / 2; v.position.set(s * 0.0195, -0.012 + i * 0.006, -0.025); p.add(v); }
    return p; });
  // head-tracker sensor: a low flush dome on the crown
  const SENS = new THREE.Mesh(pod(0.024, 0.007, 0.03), partM); SENS.position.set(0, 0.149, -0.02); HM.add(SENS);
  // visor pivot bosses
  for (const s of [-1, 1]) { const bo = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.018, 0.012, 40), ringM); bo.rotation.z = Math.PI / 2; bo.position.set(s * 0.157, 0.0, 0.0); HM.add(bo); }
  // oxygen mask: hard shell (nose bridge narrow, chin wide), rubber face seal, exhalation valve, bayonet straps, hose
  const MK = new THREE.Group(); MK.position.set(0, -0.1, 0.122); MK.rotation.x = -0.12; HM.add(MK);
  const mg = new THREE.SphereGeometry(0.06, 40, 28); { const p = mg.attributes.position; for (let i = 0; i < p.count; i++) { let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const w = 0.62 + 0.38 * (0.5 - y / 0.12); x *= w * 1.05; y *= 1.25; z = z > 0 ? z * 0.95 : z * 0.35; p.setXYZ(i, x, y, z); } mg.computeVertexNormals(); }
  const maskM = new THREE.MeshPhysicalMaterial({ color: 0x343a33, roughness: 0.45, metalness: 0.05, clearcoat: 0.6, clearcoatRoughness: 0.3, envMap: env, envMapIntensity: 0.7 });
  MK.add(new THREE.Mesh(mg, maskM));
  const valve = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.022, 0.03, 24), partM); valve.rotation.x = Math.PI / 2 + 0.6; valve.position.set(0, -0.03, 0.05); MK.add(valve);
  for (const s of [-1, 1]) { const st = new THREE.Mesh(new RoundedBoxGeometry(0.012, 0.018, 0.13, 2, 0.004), partM); st.position.set(s * 0.07, 0.03, -0.05); st.rotation.y = s * 0.55; st.rotation.x = 0.25; MK.add(st); }
  const hoseCurve = new THREE.CatmullRomCurve3([V(0, -0.045, 0.06), V(0.01, -0.14, 0.09), V(0.07, -0.3, 0.06), V(0.12, -0.42, 0.0)]);
  const hose = new THREE.Mesh(corrugatedTube(hoseCurve, 0.015), new THREE.MeshPhysicalMaterial({ color: 0x2c302a, roughness: 0.6, envMap: env, envMapIntensity: 0.5 })); MK.add(hose);
  const draw = (fn) => { const c = VIS.getContext("2d"); c.clearRect(0, 0, 512, 256); fn && fn(c, 512, 256); vt.needsUpdate = true; };
  return { HM, visor, visorM, inner, innerM, draw, PROJ, camH, SENS, MK, shellM, partM };
}

export async function makePilot(env) {
  const P = await loadAvatar("rb-pilot", { name: "pilot" }); await Promise.all(HTEXP);
  const WR = new THREE.Group();                       // wrapper: origin = pelvis, rotated into the seat
  P.root.rotation.y = Math.PI; WR.add(P.root);
  P.root.updateMatrixWorld(true); const pel = P.wpos("Bip01 Pelvis"); P.root.position.set(pel.x, -pel.y, pel.z);   // pelvis → wrapper origin (after the 180° turn)
  // helmet fit, measured in the rest pose (facing -z after the turn): dome centre 11 cm below the top of the head
  const HELM = await makeHelmet(env); WR.add(HELM.HM);
  P.root.updateMatrixWorld(true); const head = P.bone("Bip01 Head"); const hq = head.getWorldQuaternion(new THREE.Quaternion()), hp = head.getWorldPosition(V());
  const box = new THREE.Box3(); P.meshes.forEach((m) => box.expandByObject(m)); const top = box.max.y;
  const dome = V(hp.x, top - 0.105, hp.z - 0.012);
  const want = new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), Math.PI);   // helmet face (+z) → the pilot's face (-z)
  const qOff = hq.clone().invert().multiply(want), pOff = dome.clone().sub(hp).applyQuaternion(hq.clone().invert());
  const helmetFollow = () => { P.root.updateMatrixWorld(true); const q = head.getWorldQuaternion(new THREE.Quaternion()), p = head.getWorldPosition(V());
    const wq = q.clone().multiply(qOff), wp = p.clone().add(pOff.clone().applyQuaternion(q));
    const pq = WR.getWorldQuaternion(new THREE.Quaternion()).invert(); HELM.HM.quaternion.copy(pq.clone().multiply(wq)); HELM.HM.position.copy(WR.worldToLocal(wp)); };
  // hide the cap/hair the avatar wears (inside the helmet)
  P.meshes.forEach((m) => { if (/hat|cap|hair/i.test(m.name + (m.userData.matNames || []).join())) m.visible = false; });
  // seated pose: head yaw/pitch (look), hands + feet by IK to world targets
  const D = Math.PI / 180;
  const sit = ({ yaw = 0, pitch = 0, roll = 0, stick, thr, pedL, pedR, spine = 0 } = {}) => {
    P.pose ? P.pose({}) : null;
    for (const [n, b] of Object.entries(P.bones)) { if (P.restQ[n]) b.quaternion.copy(P.restQ[n]); if (P.restP[n]) b.position.copy(P.restP[n]); }
    WR.updateMatrixWorld(true);
    // neck + head share the look (world-space yaw about the seat's up, pitch about the shoulders' axis)
    const turn = (n, k) => { const b = P.bone(n); if (!b) return; const wq = b.getWorldQuaternion(new THREE.Quaternion());
      const up = V(0, 1, 0).applyQuaternion(WR.getWorldQuaternion(new THREE.Quaternion())), side = V(1, 0, 0).applyQuaternion(WR.getWorldQuaternion(new THREE.Quaternion()));
      const fwd = V(0, 0, -1).applyQuaternion(WR.getWorldQuaternion(new THREE.Quaternion()));
      const dq = new THREE.Quaternion().setFromAxisAngle(up, yaw * k * D).multiply(new THREE.Quaternion().setFromAxisAngle(side, -pitch * k * D)).multiply(new THREE.Quaternion().setFromAxisAngle(fwd, roll * k * D));
      const pq = b.parent.getWorldQuaternion(new THREE.Quaternion()).invert(); b.quaternion.copy(pq.multiply(dq.multiply(wq))); b.updateMatrixWorld(true); };
    if (spine) { const s = P.bone("Bip01 Spine1"); s.rotateZ(spine * D); }
    turn("Bip01 Spine2", 0.15); turn("Bip01 Neck", 0.4); turn("Bip01 Head", 0.45);
    WR.updateMatrixWorld(true);
    const fwd = V(0, 0, -1).applyQuaternion(WR.getWorldQuaternion(new THREE.Quaternion()));
    if (pedL) P.ik("L", "leg", pedL, fwd.clone().add(V(0, 0.6, 0)));
    if (pedR) P.ik("R", "leg", pedR, fwd.clone().add(V(0, 0.6, 0)));
    const out = V(1, 0, 0).applyQuaternion(WR.getWorldQuaternion(new THREE.Quaternion()));
    if (stick) P.ik("R", "arm", stick, out.clone().add(V(0, -1, 0)));
    if (thr) P.ik("L", "arm", thr, out.clone().multiplyScalar(-1).add(V(0, -1, 0)));
    helmetFollow();
  };
  return { P, WR, HELM, sit, helmetFollow };
}
