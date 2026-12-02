// THE CAST: four real rigged people (Rocketbox, MIT) moved only by motion capture (Rocketbox mocap, CMU mocap retargeted) with
// feet planted by IK, plus the props they touch (Poly Haven CC0 spade, bucket, radio) and the junk the wave brings
// (Khronos concept car CC BY 4.0, Poly Haven barrel/crates/tyre/lifebuoy CC0, generic fishing boats). The crab, fish and
// blanket are generic geometry.
import { THREE, H } from "./kit/hd.js";
import { loadAvatar } from "./kit/humans.js";
import { GLTFLoader } from "./kit/lib/jsm/loaders/GLTFLoader.js";
import { tex, NOISE, hash, sandH } from "./world.js";
const { V, clamp, lerp, smooth } = H;
const scene = H.scene, TAU = Math.PI * 2;
const gl = new GLTFLoader(); const gltf = (u) => new Promise((ok, no) => gl.load(u, ok, undefined, no));
const shadowAll = (o) => o.traverse((c) => { if (c.isMesh) { c.castShadow = c.receiveShadow = true; c.frustumCulled = false; } });

// ---------------- people ----------------
export const WORKER = await loadAvatar("rb-worker", { name: "worker" });
export const DAD = await loadAvatar("rb-father", { name: "dad" });
export const MOM = await loadAvatar("rb-mother", { name: "mom" });
export const KID = await loadAvatar("rb-child", { name: "kid" }); KID.root.scale.setScalar(0.8);
export const PEOPLE = [WORKER, DAD, MOM, KID];
for (const P of PEOPLE) { scene.add(P.root); P.root.visible = false; }
const RB = (P, n, o) => P.clip("rocketbox/" + n, o), CMU = (P, n, o) => P.clip("cmu/" + n, o);
export const C = { W: {}, D: {}, M: {}, K: {} };
// worker: digging (CMU 79_04), running, scramble out (CMU 01_02 playground climb), climbing a slope (CMU 13_35 three steps),
// scared (CMU 79_73), duck (CMU 77_09), lift/pour (CMU 26_10), shovel scoop (CMU 02_06), idle/cheer (Rocketbox)
Object.assign(C.W, { dig: await CMU(WORKER, "79_04"), run: await RB(WORKER, "m_run_fast_01"), runN: await RB(WORKER, "m_run_neutral"), walk: await RB(WORKER, "m_walk_neutral"),
  idle: await RB(WORKER, "m_idle_breathe_01"), nerv: await RB(WORKER, "m_idle_nervous_01"), look: await RB(WORKER, "m_idle_look_around_01"), cheer: await RB(WORKER, "m_cheer_01"),
  climb: await CMU(WORKER, "01_02"), steps: await CMU(WORKER, "13_35"), scared: await CMU(WORKER, "79_73"), duck: await CMU(WORKER, "77_09"), lift: await CMU(WORKER, "26_10"),
  scoop: await CMU(WORKER, "02_06"), ladder: await CMU(WORKER, "13_33"), work: await RB(WORKER, "m_work_mid"), wave: await RB(WORKER, "m_wave_01"),
  crouch: await RB(WORKER, "m_crouch_idle") });
for (const [P, k, f] of [[DAD, "D", "m"], [KID, "K", "m"], [MOM, "M", "f"]]) Object.assign(C[k], {
  run: await RB(P, f + "_run_fast_01"), runN: await RB(P, f + "_run_neutral"), walk: await RB(P, f + "_walk_fast_01"), idle: await RB(P, f + "_idle_breathe_01"),
  nerv: await RB(P, f + "_idle_nervous_01"), look: await RB(P, f + "_idle_look_around_01"), cheer: await RB(P, f + "_cheer_01"), wave: await RB(P, f + "_wave_01"),
  clap: await RB(P, f + "_claphands_01"), crouch: await RB(P, f + "_crouch_idle"), ladder: await CMU(P, "13_33"), stairs: await CMU(P, "83_27") });

/** place a person: root at p (ground under it), facing yaw (0 = +z), posed by layers [[clip, time, weight]], feet on hFn */
export function pose(P, p, yaw, layers, { ground = null, plant = false, travel = false } = {}) {
  P.root.visible = true; P.root.position.copy(p); P.root.rotation.set(0, yaw, 0); P.root.updateMatrixWorld(true);
  P.play(layers, { keepTravel: travel });
  if (ground) P.ground(ground, { plant });
}
/** jaw / face: open mouth (0..1) for shouting, gasping */
export function face(P, { jaw = 0 } = {}) { const j = P.bones["Bip01 MJaw"]; if (j) j.rotateZ(-jaw * 0.32); }
export const yawTo = (a, b) => Math.atan2(b.x - a.x, b.z - a.z);
/** a run along a polyline path at speed v (m/s) from time t0: returns {p, yaw, s} */
export function along(path, t, t0, v) { let s = Math.max(0, (t - t0) * v); for (let i = 0; i < path.length - 1; i++) { const a = path[i], b = path[i + 1], L = a.distanceTo(b);
    if (s <= L || i === path.length - 2) { const k = clamp(s / L); return { p: a.clone().lerp(b, k), yaw: yawTo(a, b), s: (t - t0) * v, done: s > L && i === path.length - 2 }; } s -= L; } }

// ---------------- props ----------------
const load = async (a) => { const g = await gltf(`kit/ph/${a}/${a}_1k.gltf`); const o = g.scene; shadowAll(o); return o; };
export const SPADE = await load("rusted_spade_01"); scene.add(SPADE); SPADE.visible = false;
export const BUCKET = await load("wooden_bucket_01"); scene.add(BUCKET); BUCKET.visible = false; BUCKET.scale.setScalar(1.15);
export const RADIO = await load("vintage_radio_transceiver"); scene.add(RADIO); RADIO.visible = false;
const proto = { barrel: await load("Barrel_02"), crate: await load("wooden_crate_02"), tyre: await load("old_tyre"), buoy: await load("lifebuoy"), bin: await load("plastic_crate_03") };
const carG = await gltf("kit/models/car/carconcept.glb"); export const CARP = carG.scene; shadowAll(CARP);
CARP.traverse((o) => { if (o.isMesh && /logo|badge|emblem/i.test(o.name + (o.material && o.material.name))) o.visible = false; });   // no brand marks
/** hold the spade with both hands: shaft from the right hand through the left hand, blade beyond */
export function holdSpade(P, { reach = 0.62 } = {}) {
  const r = P.wpos("Bip01 R Hand"), l = P.wpos("Bip01 L Hand"); const d = l.clone().sub(r); if (d.lengthSq() < 1e-4) d.set(0, -1, 0); d.normalize();
  // the spade's long axis is local +y with the blade at −y: put the grip (top, +0.55) at the right hand, pointing the blade along d
  SPADE.visible = true; SPADE.quaternion.setFromUnitVectors(V(0, -1, 0), d); SPADE.position.copy(r).addScaledVector(d, 0.55 - 0.05);
  return { tip: r.clone().addScaledVector(d, 0.55 + 0.5), dir: d };
}
/** a bucket hanging from / tipping out of the right hand */
export function holdBucket(P, tilt = 0) { const r = P.wpos("Bip01 R Hand"), l = P.wpos("Bip01 L Hand"); const m = r.clone().lerp(l, 0.5);
  BUCKET.visible = true; BUCKET.position.copy(m).add(V(0, -0.32 * (1 - tilt), 0)); BUCKET.rotation.set(0, P.root.rotation.y, 0); BUCKET.rotateX(tilt * 2.0); return m; }

// ---------------- generic fishing boat (panga): lofted hull, painted ----------------
function boatGeo(L = 6.2, B = 1.75, D = 0.85) {
  const NU = 40, NV = 16, pos = [], idx = [];
  for (let i = 0; i <= NU; i++) { const u = i / NU; const bow = Math.pow(u, 2.4), w = (B / 2) * Math.sqrt(Math.max(0, 1 - bow)) * (0.82 + 0.18 * Math.sin(Math.PI * Math.min(1, u * 1.4)));
    const sheer = D * (1 + 0.35 * bow), keel = -0.12 * bow;
    for (let j = 0; j <= NV; j++) { const v = (j / NV) * 2 - 1; const x = w * Math.sin(v * Math.PI / 2); const y = keel + (sheer - keel) * Math.pow(Math.abs(v), 1.6); pos.push(x, y, (u - 0.4) * L); } }
  for (let i = 0; i < NU; i++) for (let j = 0; j < NV; j++) { const a = i * (NV + 1) + j, b = a + 1, c = a + NV + 1, d = c + 1; idx.push(a, c, b, b, c, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g; }
function boat(hue) {
  const g = new THREE.Group(); const m = new THREE.MeshPhysicalMaterial({ color: 0xf4f1ea, roughness: 0.45, clearcoat: 0.4, side: THREE.DoubleSide });
  const stripe = new THREE.Color(hue);
  m.onBeforeCompile = (sh) => { sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vP;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvP = position;");
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", `#include <common>\nvarying vec3 vP;\n${NOISE}`).replace("#include <color_fragment>", `#include <color_fragment>
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(${stripe.r.toFixed(3)}, ${stripe.g.toFixed(3)}, ${stripe.b.toFixed(3)}), step(0.55, vP.y) * step(vP.y, 0.72) + step(vP.y, 0.12) * 0.85);
      diffuseColor.rgb *= 0.82 + 0.2 * fbm(vP * 3.0); if (!gl_FrontFacing) diffuseColor.rgb *= vec3(0.75, 0.62, 0.45);`); };
  const hull = new THREE.Mesh(boatGeo(), m); g.add(hull);
  const wood = new THREE.MeshStandardMaterial({ map: tex("kit/ph/weathered_planks/weathered_planks_diff_2k.jpg", true, 0.5), color: 0xb8a487, roughness: 0.8 });
  for (const z of [-1.2, 0.3, 1.5]) { const b = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.05, 0.32), wood); b.position.set(0, 0.62, z); g.add(b); }
  const eng = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.55, 0.42), new THREE.MeshStandardMaterial({ color: 0x2a2d31, roughness: 0.4, metalness: 0.3 })); eng.position.set(0, 0.95, -2.62); g.add(eng);
  shadowAll(g); return g; }
export const BOATS = [boat(0x1f5aa6), boat(0xc23b2a), boat(0x1e8a6e)]; for (const b of BOATS) { scene.add(b); b.visible = false; }
export const CARS = [CARP, CARP.clone(true)]; for (const c of CARS) { scene.add(c); c.visible = false; }
{ // recolour the second car (paint only)
  CARS[1].traverse((o) => { if (o.isMesh && o.material && /paint|body|car/i.test(o.material.name)) { o.material = o.material.clone(); o.material.color && o.material.color.set(0x8fa3b5); } }); }
export const JUNK = []; for (let i = 0; i < 26; i++) { const k = ["barrel", "crate", "tyre", "buoy", "bin"][i % 5]; const o = proto[k].clone(true); o.visible = false; scene.add(o); JUNK.push({ o, k, r: hash(i * 7.3) }); }

// ---------------- the crab (generic): carapace, eyes on stalks, 8 walking legs, 2 claws ----------------
export const CRAB = new THREE.Group(); scene.add(CRAB); CRAB.visible = false;
const crabM = new THREE.MeshPhysicalMaterial({ color: 0xd2562c, roughness: 0.42, clearcoat: 0.5, clearcoatRoughness: 0.4 });
crabM.onBeforeCompile = (sh) => { sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vP;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvP = position;");
  sh.fragmentShader = sh.fragmentShader.replace("#include <common>", `#include <common>\nvarying vec3 vP;\n${NOISE}`).replace("#include <color_fragment>", `#include <color_fragment>
    float n = fbm(vP * 60.0); diffuseColor.rgb *= 0.75 + 0.45 * n; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.95, 0.85, 0.7), smoothstep(-0.005, -0.03, vP.y) * 0.6);`); };
{ const cg = new THREE.SphereGeometry(0.1, 32, 16); const p = cg.attributes.position;
  for (let i = 0; i < p.count; i++) { let x = p.getX(i), y = p.getY(i), z = p.getZ(i); y *= y > 0 ? 0.42 : 0.25; x *= 1.25; z *= 0.95 - 0.15 * (x * x * 20); const n = Math.sin(x * 90) * Math.sin(z * 70) * 0.004; p.setXYZ(i, x, y + (y > 0 ? n : 0), z); }
  cg.computeVertexNormals(); CRAB.add(new THREE.Mesh(cg, crabM)); CRAB.userData.legs = [];
  const seg = (l, r) => { const g = new THREE.CylinderGeometry(r * 0.8, r, l, 8); g.translate(0, -l / 2, 0); return g; };
  for (const sd of [-1, 1]) for (let i = 0; i < 4; i++) { const a = new THREE.Group(); a.position.set(sd * 0.1, 0.0, -0.045 + i * 0.03); CRAB.add(a);
    const u = new THREE.Mesh(seg(0.08, 0.012), crabM); u.rotation.z = sd * -1.15; a.add(u); const b = new THREE.Group(); b.position.set(0, -0.08, 0); u.add(b); const lo = new THREE.Mesh(seg(0.09, 0.01), crabM); lo.rotation.z = sd * 0.95; b.add(lo);
    CRAB.userData.legs.push({ a, sd, i }); }
  for (const sd of [-1, 1]) { const arm = new THREE.Group(); arm.position.set(sd * 0.07, 0.01, 0.09); CRAB.add(arm); const fa = new THREE.Mesh(seg(0.07, 0.014), crabM); fa.rotation.set(-1.2, 0, sd * -0.5); arm.add(fa);
    const cl = new THREE.Mesh(new THREE.SphereGeometry(0.035, 16, 10), crabM); cl.scale.set(0.9, 0.6, 1.4); cl.position.set(sd * 0.03, 0.0, 0.08); arm.add(cl);
    const pin = new THREE.Mesh(new THREE.ConeGeometry(0.012, 0.06, 8), crabM); pin.rotation.x = Math.PI / 2; pin.position.set(sd * 0.03, 0.012, 0.13); arm.add(pin); CRAB.userData["claw" + sd] = arm; }
  const eyeM = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.15 });
  for (const sd of [-1, 1]) { const st = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.005, 0.035, 6), crabM); st.position.set(sd * 0.025, 0.045, 0.085); CRAB.add(st);
    const e = new THREE.Mesh(new THREE.SphereGeometry(0.009, 10, 8), eyeM); e.position.set(sd * 0.025, 0.065, 0.085); CRAB.add(e); }
  shadowAll(CRAB); }
/** crab walking sideways: phase drives the 8 legs (alternating tetrapod gait), claws wave */
export function crabPose(t, walk = 1, wave = 0) { for (const L of CRAB.userData.legs) { const ph = t * 9 * walk + L.i * 1.3 + (L.sd > 0 ? Math.PI : 0);
    L.a.rotation.set(0, Math.sin(ph) * 0.35 * walk, Math.max(0, Math.cos(ph)) * 0.3 * walk * L.sd); }
  for (const sd of [-1, 1]) { const c = CRAB.userData["claw" + sd]; c.rotation.set(-wave * (0.5 + 0.5 * Math.sin(t * 6 + sd)), 0, sd * wave * 0.4); } }

// ---------------- stranded fish (generic), flopping ----------------
const fishG = (() => { const g = new THREE.SphereGeometry(0.1, 24, 12); const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { let x = p.getX(i), y = p.getY(i), z = p.getZ(i); const u = (z / 0.1 + 1) / 2; x *= 0.35 * (0.3 + 0.7 * Math.sin(Math.PI * Math.min(1, u * 1.1 + 0.05))); y *= 0.9 * (0.3 + 0.7 * Math.sin(Math.PI * u)); z *= 2.2;
    if (u < 0.12) { y *= 3.5 * (0.12 - u) / 0.12 + 0.3; x *= 0.3; } p.setXYZ(i, x, y, z); }
  g.computeVertexNormals(); return g; })();
const fishM = new THREE.MeshPhysicalMaterial({ color: 0xb9c6cf, metalness: 0.5, roughness: 0.25, clearcoat: 1, iridescence: 0.6 });
fishM.onBeforeCompile = (sh) => { sh.uniforms.uT = { value: 0 }; fishM.userData.sh = sh;
  sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nattribute float aPh; uniform float uT; varying vec3 vP;").replace("#include <begin_vertex>", `#include <begin_vertex>
    vP = position; float fl = max(0.0, sin(uT * 7.0 + aPh * 6.28)); transformed.x += sin(position.z * 9.0 + uT * 14.0 + aPh * 6.0) * 0.03 * (0.4 + fl) * smoothstep(0.0, -0.2, position.z);
    transformed.y += fl * fl * 0.06;`);
  sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vP;").replace("#include <color_fragment>", `#include <color_fragment>
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.12, 0.2, 0.3), smoothstep(0.0, 0.06, vP.y)); diffuseColor.rgb *= 0.85 + 0.15 * sin(vP.z * 120.0) * sin(vP.y * 140.0);`); };
export const FISH = new THREE.InstancedMesh(fishG, fishM, 14); FISH.castShadow = true; FISH.visible = false; scene.add(FISH);
{ const ph = new Float32Array(14); for (let i = 0; i < 14; i++) ph[i] = hash(i * 4.1); fishG.setAttribute("aPh", new THREE.InstancedBufferAttribute(ph, 1)); }
export function fishAt(t, pts) { const m = new THREE.Matrix4(); pts.forEach((p, i) => { m.compose(V(p.x, sandH(p.x, p.z) + 0.035, p.z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, hash(i) * TAU, Math.PI / 2 * (hash(i + 9) > 0.5 ? 1 : -1))), V(1, 1, 1)); FISH.setMatrixAt(i, m); });
  FISH.count = pts.length; FISH.instanceMatrix.needsUpdate = true; if (fishM.userData.sh) fishM.userData.sh.uniforms.uT.value = t; FISH.visible = true; }

// ---------------- the blanket (generic): checked wool, draped on the roof ----------------
export const BLANKET = (() => { const g = new THREE.PlaneGeometry(2.0, 1.5, 40, 30); g.rotateX(-Math.PI / 2); const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); p.setY(i, 0.02 + 0.03 * Math.sin(x * 7 + z * 3) * Math.sin(z * 6) + 0.02 * Math.sin(x * 13)); }
  g.computeVertexNormals();
  const t = H.canvasTex(512, 512, (c) => { c.fillStyle = "#b8352f"; c.fillRect(0, 0, 512, 512); c.fillStyle = "rgba(240,230,210,0.85)"; for (let i = 0; i < 8; i++) { c.fillRect(i * 64 + 22, 0, 18, 512); c.fillRect(0, i * 64 + 22, 512, 18); }
    c.fillStyle = "rgba(30,30,40,0.5)"; for (let i = 0; i < 8; i++) { c.fillRect(i * 64 + 4, 0, 6, 512); c.fillRect(0, i * 64 + 4, 512, 6); } });
  const m = new THREE.Mesh(g, new THREE.MeshPhysicalMaterial({ map: t, roughness: 0.95, sheen: 0.8, sheenColor: new THREE.Color(0xffd8c8), sheenRoughness: 0.6, side: THREE.DoubleSide })); m.castShadow = m.receiveShadow = true; m.visible = false; scene.add(m); return m; })();
