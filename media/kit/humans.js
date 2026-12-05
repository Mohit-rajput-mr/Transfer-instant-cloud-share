// REAL HUMAN MOTION for films (owner 2026-12-02: "hand motion, running and the rest as close to real human body physics as possible").
//  · People: Microsoft Rocketbox avatars (MIT) — real clothes, authored skin weights, Bip01 skeleton.     kit/models/rb-*/
//  · Motion: motion-captured clips only, never hand-waved limbs:
//      – Rocketbox mocap (MIT), same skeleton → played directly                                              kit/models/anim/rocketbox/*.max.fbx
//      – CMU Graphics Lab mocap (mocap.cs.cmu.edu; may be used in commercial products, not resold) as BVH → retargeted
//        onto Bip01 by world-rotation deltas from a matched T-pose                                            kit/models/anim/cmu/*.bvh
//  · Physics on top: in-place cycles are driven at the speed their feet actually travel (no foot sliding), two-bone IK
//    plants the feet on uneven ground (sand, slopes, steps) and drops the pelvis so the legs can reach, and hands can be
//    pinned to props (a shovel shaft runs through both hands).
//  Use:  const W = await loadAvatar("rb-worker");  scene.add(W.root);
//        const run = await W.clip("rocketbox/m_run_fast_01");  const dig = await W.clip("cmu/80_05");
//        W.play([[run, t * run.rate, 1]]);  W.ground(heightAt);  W.ik("R", "leg", target)
import * as THREE from "three";
import { clone as skClone } from "./lib/jsm/utils/SkeletonUtils.js";
import { FBXLoader } from "./lib/jsm/loaders/FBXLoader.js";
import { BVHLoader } from "./lib/jsm/loaders/BVHLoader.js";

const texL = new THREE.TextureLoader();
export const HTEXP = [];   // texture loads (await Promise.all(HTEXP) before rendering)
const tex = (u, srgb) => { let ok; HTEXP.push(new Promise((r) => (ok = r))); const t = texL.load(u, ok, undefined, ok); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
const fbxCache = {}, bvhCache = {};
const loadFBX = (u) => (fbxCache[u] ||= new Promise((ok, no) => new FBXLoader().load(u, ok, undefined, no)));
const loadBVH = (u) => (bvhCache[u] ||= new Promise((ok, no) => new BVHLoader().load(u, ok, undefined, no)));
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

// CMU (MotionBuilder-friendly BVH names) → Rocketbox Bip01
const CMU2RB = { Hips: "Bip01 Pelvis", LowerBack: "Bip01 Spine", Spine: "Bip01 Spine1", Spine1: "Bip01 Spine2", Neck: "Bip01 Neck", Head: "Bip01 Head",
  LeftShoulder: "Bip01 L Clavicle", LeftArm: "Bip01 L UpperArm", LeftForeArm: "Bip01 L Forearm", LeftHand: "Bip01 L Hand",
  RightShoulder: "Bip01 R Clavicle", RightArm: "Bip01 R UpperArm", RightForeArm: "Bip01 R Forearm", RightHand: "Bip01 R Hand",
  LeftUpLeg: "Bip01 L Thigh", LeftLeg: "Bip01 L Calf", LeftFoot: "Bip01 L Foot", LeftToeBase: "Bip01 L Toe0",
  RightUpLeg: "Bip01 R Thigh", RightLeg: "Bip01 R Calf", RightFoot: "Bip01 R Foot", RightToeBase: "Bip01 R Toe0" };
// the bone each mapped bone points AT (its direction defines the swing used to build the matched T-pose)
const AIM = { "Bip01 Spine": "Bip01 Neck", "Bip01 Spine1": "Bip01 Neck", "Bip01 Spine2": "Bip01 Neck", "Bip01 Neck": "Bip01 Head",
  "Bip01 L Clavicle": "Bip01 L UpperArm", "Bip01 L UpperArm": "Bip01 L Forearm", "Bip01 L Forearm": "Bip01 L Hand", "Bip01 L Hand": "Bip01 L Finger2",
  "Bip01 R Clavicle": "Bip01 R UpperArm", "Bip01 R UpperArm": "Bip01 R Forearm", "Bip01 R Forearm": "Bip01 R Hand", "Bip01 R Hand": "Bip01 R Finger2",
  "Bip01 L Thigh": "Bip01 L Calf", "Bip01 L Calf": "Bip01 L Foot", "Bip01 L Foot": "Bip01 L Toe0", "Bip01 R Thigh": "Bip01 R Calf", "Bip01 R Calf": "Bip01 R Foot", "Bip01 R Foot": "Bip01 R Toe0" };

export async function loadAvatar(dir, { name } = {}) {
  const base = `kit/models/${dir}/`;
  const list = await (await fetch(base + "files.json")).json();          // written by the asset script: { fbx, tex: { body, head, helmet, opacity } }
  const fbx = await loadFBX(base + list.fbx);
  const obj = skClone(fbx);   // several people may share one model
  const mk = (k, extra = {}) => list.tex[k] && new THREE.MeshPhysicalMaterial({ map: tex(base + list.tex[k] + "_color.jpg", true), normalMap: tex(base + list.tex[k] + "_normal.png"),
    roughnessMap: tex(base + list.tex[k] + "_specular.jpg"), roughness: 1, sheen: 0.3, sheenRoughness: 0.7, sheenColor: new THREE.Color(k === "head" ? 0xffc8b0 : 0x8899aa), ...extra });
  const mats = { body: mk("body"), head: mk("head"), helmet: mk("helmet", { sheen: 0, clearcoat: 0.6, clearcoatRoughness: 0.3 }) };
  if (list.tex.opacity) mats.opacity = new THREE.MeshStandardMaterial({ map: tex(base + list.tex.opacity + ".png", true), alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.8 });   // hair cards / lashes: cut out by the png alpha
  for (const m of Object.values(mats)) if (m && m.roughnessMap) m.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace("#include <roughnessmap_fragment>", `float roughnessFactor = roughness; { vec4 sp = texture2D(roughnessMap, vRoughnessMapUv); roughnessFactor = mix(0.93, 0.36, sp.g); }`); };
  const meshes = [], bones = {};
  obj.traverse((o) => {
    if (o.isBone) bones[o.name.replace(/_/g, " ").replace(/^Bip0\d/, "Bip01")] = o;   // the child rig is "Bip02"
    if (o.isMesh) { meshes.push(o); o.castShadow = o.receiveShadow = true; o.frustumCulled = false;
      const ms = Array.isArray(o.material) ? o.material : [o.material];
      const pick = (m) => { const mn = m.name.toLowerCase(); const n = /body|head|opacity|helmet|hat|hair|lash/.test(mn) ? mn : (mn + " " + o.name).toLowerCase(); return (/opacity|lash|hair_|brow/.test(n) && mats.opacity) || (/helmet|hat/.test(n) && mats.helmet) || (/head|face|eye|teeth|tongue/.test(n) && mats.head) || mats.body; };
      const nm = ms.map(pick); o.material = Array.isArray(o.material) ? nm : nm[0]; o.userData.matNames = ms.map((m) => m.name); }
  });
  const box = new THREE.Box3().setFromObject(obj); const s = box.max.y - box.min.y > 10 ? 0.01 : 1; obj.scale.multiplyScalar(s);
  const root = new THREE.Group(); root.name = name || dir; root.add(obj); obj.updateMatrixWorld(true);
  const b2 = new THREE.Box3().setFromObject(obj); obj.position.y -= b2.min.y; obj.updateMatrixWorld(true);
  const restQ = {}, restP = {}; for (const [n, b] of Object.entries(bones)) { restQ[n] = b.quaternion.clone(); restP[n] = b.position.clone(); }
  const mixer = new THREE.AnimationMixer(obj);
  const P = { root, obj, bones, meshes, mats, mixer, height: b2.max.y - b2.min.y, restQ, restP, _tpose: null };

  // ---------- matched T-pose (world rotations, avatar frame): every limb swung to the SOURCE's rest directions ----------
  //  dirs: { targetBone: unit vector in avatar frame (facing +z, up +y, its left = +x) } taken from the mocap's frame 0
  const TORDER = ["Bip01 Spine", "Bip01 Spine1", "Bip01 Spine2", "Bip01 Neck", "Bip01 L Clavicle", "Bip01 L UpperArm", "Bip01 L Forearm", "Bip01 L Hand", "Bip01 R Clavicle", "Bip01 R UpperArm", "Bip01 R Forearm", "Bip01 R Hand",
    "Bip01 L Thigh", "Bip01 L Calf", "Bip01 L Foot", "Bip01 R Thigh", "Bip01 R Calf", "Bip01 R Foot"];
  const restAll = () => { for (const [n, b] of Object.entries(bones)) { b.quaternion.copy(restQ[n]); b.position.copy(restP[n]); } root.updateMatrixWorld(true); };
  P.tpose = (dirs) => {
    restAll();
    const rootQ = root.getWorldQuaternion(new THREE.Quaternion()), rootQi = rootQ.clone().invert();
    for (const n of TORDER) { const b = bones[n], c = bones[AIM[n]]; const w = dirs[n]; if (!b || !c || !w) continue;
      const pb = b.getWorldPosition(V()), pc = c.getWorldPosition(V()); const d = pc.sub(pb).applyQuaternion(rootQi).normalize();
      const swing = new THREE.Quaternion().setFromUnitVectors(d, w);
      const wqA = rootQi.clone().multiply(b.getWorldQuaternion(new THREE.Quaternion()));
      setWorldQ(b, rootQ.clone().multiply(swing.multiply(wqA))); b.updateMatrixWorld(true); }
    const T = {}; for (const n of Object.values(CMU2RB)) if (bones[n]) T[n] = rootQi.clone().multiply(bones[n].getWorldQuaternion(new THREE.Quaternion()));
    const hip = root.worldToLocal(bones["Bip01 Pelvis"].getWorldPosition(V()));
    const legL = bones["Bip01 L Thigh"].getWorldPosition(V()).distanceTo(bones["Bip01 L Calf"].getWorldPosition(V())) + bones["Bip01 L Calf"].getWorldPosition(V()).distanceTo(bones["Bip01 L Foot"].getWorldPosition(V()));
    restAll();
    return { T, hip, legL };
  };
  // sole heights in the rest pose (feet flat on y = 0): ankle and toe joint above the ground
  const sole = {}; for (const sd of ["L", "R"]) sole[sd] = { ankle: root.worldToLocal(bones[`Bip01 ${sd} Foot`].getWorldPosition(V())).y, toe: root.worldToLocal(bones[`Bip01 ${sd} Toe0`].getWorldPosition(V())).y };
  P.sole = sole;
  const restFootEl = {}; for (const sd of ["L", "R"]) { const d = bones[`Bip01 ${sd} Toe0`].getWorldPosition(V()).sub(bones[`Bip01 ${sd} Foot`].getWorldPosition(V())); restFootEl[sd] = Math.atan2(d.y, Math.hypot(d.x, d.z)); }

  // ---------- clips ----------
  P.clip = async (id, opt = {}) => {
    const [lib, file] = id.split("/");
    if (lib === "rocketbox") { const f = await loadFBX(`kit/models/anim/rocketbox/${file}.max.fbx`); const src = f.animations[0];
      const clip = src.clone(); clip.tracks = clip.tracks.filter((tr) => !/Bip01\.position|Bip01\.quaternion|Bip01_Footsteps/.test(tr.name));   // the root node stays ours
      // keep the pelvis' vertical bob, drop its horizontal travel (we drive the root along a path)
      for (const tr of clip.tracks) if (/Bip01_Pelvis\.position/.test(tr.name) && !opt.travel) { const v = tr.values, x0 = v[0], z0 = v[2]; for (let i = 0; i < v.length; i += 3) { v[i] = x0; v[i + 2] = z0; } }
      // sampled by hand (no AnimationMixer: its "unchanged value" cache skips writes after we reset bones to rest)
      const ch = []; for (const tr of clip.tracks) { const m = tr.name.match(/^(.*)\.(quaternion|position)$/); if (!m) continue; const b = bones[m[1].replace(/_/g, " ")]; if (!b) continue;
        ch.push({ b, prop: m[2], ip: tr.createInterpolant(), out: m[2] === "quaternion" ? new THREE.Quaternion() : V() }); }
      return { kind: "rb", id, ch, dur: clip.duration, speed: 0, loop: opt.loop };
    }
    // CMU BVH → sampled on its own skeleton, retargeted per frame
    const r = await loadBVH(`kit/models/anim/cmu/${file}.bvh`);
    // own copy of the source skeleton per avatar (the loaded BVH is cached and shared)
    const rb0 = r.skeleton.bones[0].clone(true), sroot = new THREE.Group(); sroot.add(rb0); const smix = new THREE.AnimationMixer(rb0);
    const act = smix.clipAction(r.clip); act.play(); act.paused = true;
    const sb = {}; rb0.traverse((b) => { if (b.isBone) sb[b.name] = b; });
    // source rest = frame 0 (the 2010 conversion starts in a T-pose); facing of the source: hips left-right axis
    act.time = 0; smix.update(0); sroot.updateMatrixWorld(true);
    const L = sb.LeftUpLeg.getWorldPosition(V()), R = sb.RightUpLeg.getWorldPosition(V()); const side = L.sub(R); side.y = 0; side.normalize();
    const yaw = Math.atan2(side.z, side.x);                                    // rotate the source so its left = +x (facing +z)
    sroot.rotation.y = yaw; sroot.updateMatrixWorld(true);
    const S0 = {}; for (const [s, t] of Object.entries(CMU2RB)) if (sb[s]) S0[t] = sb[s].getWorldQuaternion(new THREE.Quaternion());
    const RB2 = Object.fromEntries(Object.entries(CMU2RB).map(([a, b]) => [b, a])); RB2["Bip01 L Finger2"] = "LeftFingerBase"; RB2["Bip01 R Finger2"] = "RightFingerBase";
    const dirs = {}; for (const n of TORDER) { const s0 = sb[RB2[n]], s1 = sb[RB2[AIM[n]]]; if (s0 && s1) dirs[n] = s1.getWorldPosition(V()).sub(s0.getWorldPosition(V())).normalize(); }
    // feet: the ankle→toe line sits at a different angle on each skeleton (CMU ≈ −20°, Rocketbox ≈ −36° when flat), so keep the
    // source heading but the avatar's own flat-foot elevation — a flat mocap foot stays flat on the avatar
    for (const sd of ["L", "R"]) { const n = `Bip01 ${sd} Foot`, d = dirs[n]; if (!d) continue; const hz = Math.hypot(d.x, d.z) || 1; const e = restFootEl[sd];
      dirs[n] = V(d.x / hz * Math.cos(e), Math.sin(e), d.z / hz * Math.cos(e)); }
    const tp = P.tpose(dirs);
    const h0 = sb.Hips.getWorldPosition(V()); const legS = sb.LeftUpLeg.getWorldPosition(V()).distanceTo(sb.LeftLeg.getWorldPosition(V())) + sb.LeftLeg.getWorldPosition(V()).distanceTo(sb.LeftFoot.getWorldPosition(V()));
    const fps = 1 / (r.clip.tracks[0].times[1] - r.clip.tracks[0].times[0]);
    return { kind: "cmu", id, smix, act, sb, sroot, S0, h0, legS, tp, dur: r.clip.duration, fps, yawFix: yaw, trim: opt.trim || [0, r.clip.duration] };
  };

  // ---------- pose = weighted sum of clips at given times; layers: [[clip, time, weight], …] ----------
  const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion();
  P.play = (layers, { keepTravel = false } = {}) => {
    for (const [n, b] of Object.entries(bones)) { b.quaternion.copy(restQ[n]); b.position.copy(restP[n]); }
    const rb = layers.filter((l) => l[0].kind === "rb"), cm = layers.filter((l) => l[0].kind === "cmu");
    let wsum = 0; for (const [c, tt, w] of rb) { const tm = c.loop === false ? Math.min(c.dur, Math.max(0, tt)) : ((tt % c.dur) + c.dur) % c.dur; const k = w / (wsum + w);
      for (const h of c.ch) { const r = h.ip.evaluate(tm); if (h.prop === "quaternion") { h.out.fromArray(r); h.out.normalize(); if (wsum === 0) h.b.quaternion.copy(h.out); else h.b.quaternion.slerp(h.out, k); }
        else { h.out.fromArray(r); if (wsum === 0) h.b.position.copy(h.out); else h.b.position.lerp(h.out, k); } }
      wsum += w; }
    if (cm.length) { // blend CMU poses (slerp in order of weight)
      root.updateMatrixWorld(true); const tp = cm[0][0].tp;
      const rootQ = root.getWorldQuaternion(new THREE.Quaternion());
      let acc = null, accW = 0, hipAcc = V();
      for (const [c, tt, w] of cm) {
        const T0 = c.trim[0], T1 = c.trim[1]; c.act.time = Math.min(T1, Math.max(T0, tt)); c.smix.update(0); c.sroot.updateMatrixWorld(true);
        const Q = {}; for (const [s, t] of Object.entries(CMU2RB)) if (c.sb[s] && tp.T[t]) { const sq = c.sb[s].getWorldQuaternion(new THREE.Quaternion()); Q[t] = sq.multiply(c.S0[t].clone().invert()).multiply(c.tp.T[t]); }
        const hp = c.sb.Hips.getWorldPosition(V()).sub(c.h0).multiplyScalar(c.tp.legL / c.legS);
        if (!keepTravel) { hp.x = 0; hp.z = 0; }
        if (!acc) { acc = Q; accW = w; hipAcc.copy(hp).multiplyScalar(w); }
        else { const k = w / (accW + w); for (const n in acc) if (Q[n]) acc[n].slerp(Q[n], k); hipAcc.addScaledVector(hp, w); accW += w; }
      }
      hipAcc.multiplyScalar(1 / accW);
      const k = rb.length ? Math.min(1, accW / (accW + wsum)) : 1;              // CMU on top of a Rocketbox pose, by weight
      const order = ["Bip01 Pelvis", "Bip01 Spine", "Bip01 Spine1", "Bip01 Spine2", "Bip01 Neck", "Bip01 Head", "Bip01 L Clavicle", "Bip01 L UpperArm", "Bip01 L Forearm", "Bip01 L Hand",
        "Bip01 R Clavicle", "Bip01 R UpperArm", "Bip01 R Forearm", "Bip01 R Hand", "Bip01 L Thigh", "Bip01 L Calf", "Bip01 L Foot", "Bip01 L Toe0", "Bip01 R Thigh", "Bip01 R Calf", "Bip01 R Foot", "Bip01 R Toe0"];
      for (const n of order) { const b = bones[n]; if (!b || !acc[n]) continue; b.parent.updateMatrixWorld(true);
        const cur = b.getWorldQuaternion(_q2); const want = rootQ.clone().multiply(acc[n]); setWorldQ(b, k >= 0.999 ? want : cur.clone().slerp(want, k)); b.updateMatrixWorld(true); }
      // pelvis height (and travel if asked) from the source, scaled to this body
      const pel = bones["Bip01 Pelvis"]; const wp = root.localToWorld(tp.hip.clone().add(hipAcc)); const cur = pel.getWorldPosition(V()); cur.lerp(wp, k); pel.parent.updateMatrixWorld(true); pel.position.copy(pel.parent.worldToLocal(cur));
    }
    root.updateMatrixWorld(true);
  };

  // ---------- speed of an in-place locomotion cycle (m/s): how fast the planted foot moves backwards ----------
  P.cycleSpeed = (c) => { if (c.speed) return c.speed; const f = bones["Bip01 L Foot"], g = bones["Bip01 R Foot"]; const n = 48, pts = [];
    const save = root.matrixWorld.clone();
    for (let i = 0; i <= n; i++) { P.play([[c, (i / n) * c.dur, 1]]); const a = root.worldToLocal(f.getWorldPosition(V())), b = root.worldToLocal(g.getWorldPosition(V())); pts.push([a, b]); }
    let s = 0, k = 0; for (let i = 0; i < n; i++) for (const j of [0, 1]) { const p0 = pts[i][j], p1 = pts[i + 1][j]; const low = Math.min(...pts.map((p) => p[j].y)); if (p0.y < low + 0.03) { s += (p0.z - p1.z) / (c.dur / n); k++; } }
    c.speed = Math.abs(s / Math.max(1, k)); return c.speed; };

  // ---------- two-bone IK (world target), pole = knee/elbow direction hint ----------
  P.ik = (side, limb, target, pole) => {
    const S = side === "L" ? "L" : "R"; const [a, b, c] = limb === "leg" ? [`Bip01 ${S} Thigh`, `Bip01 ${S} Calf`, `Bip01 ${S} Foot`] : [`Bip01 ${S} UpperArm`, `Bip01 ${S} Forearm`, `Bip01 ${S} Hand`];
    twoBone(bones[a], bones[b], bones[c], target, pole); };
  // ---------- feet on a height field h(x, z) (world) ----------
  //  plant: false (running, jumping: flight phases stay in the air) → each foot keeps its height above the ground under the body,
  //         the ground under each foot is followed by two-bone IK and the pelvis drops if a leg can't reach;
  //  plant: true (standing, digging, climbing a slope) → the body is lowered/raised so the lower foot's sole touches, the other foot
  //         is lifted out of the ground if it would sink. Feet near the ground tilt to the slope (sole on the surface).
  P.ground = (h, { plant = false, tilt = 1 } = {}) => {
    root.updateMatrixWorld(true); const base = root.getWorldPosition(V()); const h0 = h(base.x, base.z);
    const rq = root.getWorldQuaternion(new THREE.Quaternion()); const knee = V(0, 0, 1).applyQuaternion(rq);
    const foot = (sd) => { const a = bones[`Bip01 ${sd} Foot`].getWorldPosition(V()), t = bones[`Bip01 ${sd} Toe0`].getWorldPosition(V());
      const ga = h(a.x, a.z), gt = h(t.x, t.z); return { sd, a, t, ga, gt, c: Math.min(a.y - base.y - sole[sd].ankle - (ga - h0) + (h0 - base.y), t.y - base.y - sole[sd].toe - (gt - h0) + (h0 - base.y)) }; };
    let F = ["L", "R"].map(foot);
    const pel = bones["Bip01 Pelvis"]; const shiftPelvis = (dy) => { const wp = pel.getWorldPosition(V()); wp.y += dy; pel.parent.updateMatrixWorld(true); pel.position.copy(pel.parent.worldToLocal(wp)); root.updateMatrixWorld(true); };
    if (plant) {
      // contact of each foot = lowest of (ankle, toe) above its own ground → shift the body so the lowest touches
      const cc = F.map((f) => Math.min(f.a.y - sole[f.sd].ankle - f.ga, f.t.y - sole[f.sd].toe - f.gt)); shiftPelvis(-Math.min(...cc)); F = ["L", "R"].map(foot);
      for (const f of F) { const pen = Math.min(f.a.y - sole[f.sd].ankle - f.ga, f.t.y - sole[f.sd].toe - f.gt); if (pen < -0.002) { const tg = f.a.clone(); tg.y -= pen; P.ik(f.sd, "leg", tg, knee); } }
    } else {
      const d = F.map((f) => f.ga - h0); const drop = Math.min(0, ...d); shiftPelvis(drop + (h0 - base.y));
      F.forEach((f, i) => { const tg = f.a.clone(); tg.y += d[i] + (h0 - base.y); P.ik(f.sd, "leg", tg, knee); });
    }
    if (tilt > 0) for (const sd of ["L", "R"]) { // sole follows the slope while the foot is near the ground
      const fb = bones[`Bip01 ${sd} Foot`]; const a = fb.getWorldPosition(V()); const g = h(a.x, a.z); const near = clamp01(1 - (a.y - sole[sd].ankle - g) / 0.12);
      if (near <= 0) continue; const e = 0.05; const n = V(-(h(a.x + e, a.z) - h(a.x - e, a.z)) / (2 * e), 1, -(h(a.x, a.z + e) - h(a.x, a.z - e)) / (2 * e)).normalize();
      const q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), n); const id = new THREE.Quaternion(); id.slerp(q, near * tilt);
      setWorldQ(fb, id.multiply(fb.getWorldQuaternion(new THREE.Quaternion()))); fb.updateMatrixWorld(true); }
  };
  P.bone = (n) => bones[n];
  P.wpos = (n) => bones[n].getWorldPosition(V());
  return P;
}

const clamp01 = (x) => Math.max(0, Math.min(1, x));
function setWorldQ(b, wq) { const pq = b.parent.getWorldQuaternion(new THREE.Quaternion()); b.quaternion.copy(pq.invert().multiply(wq)); }
function twoBone(A, B, C, target, pole) {
  A.parent.updateMatrixWorld(true); A.updateMatrixWorld(true);
  const a = A.getWorldPosition(V()), b = B.getWorldPosition(V()), c = C.getWorldPosition(V());
  const l1 = a.distanceTo(b), l2 = b.distanceTo(c); const t = target.clone(); let d = t.clone().sub(a); const len = Math.min(d.length(), (l1 + l2) * 0.9995, ); d.setLength(Math.max(len, Math.abs(l1 - l2) + 1e-4));
  // bend plane: current knee offset (or pole), perpendicular to the a→target line
  const axis = d.clone().normalize(); let bend = (pole ? pole.clone() : b.clone().sub(a)); bend.addScaledVector(axis, -bend.dot(axis)); if (bend.lengthSq() < 1e-8) bend = new THREE.Vector3(0, 0, 1).cross(axis); bend.normalize();
  const L = d.length(); const x = (l1 * l1 - l2 * l2 + L * L) / (2 * L), y = Math.sqrt(Math.max(0, l1 * l1 - x * x));
  const bNew = a.clone().addScaledVector(axis, x).addScaledVector(bend, y), cNew = a.clone().add(d);
  // rotate A so a→b points to bNew, then B so b→c points to cNew (world swings, keep twist)
  const swing = (bone, from, to) => { const q = new THREE.Quaternion().setFromUnitVectors(from.normalize(), to.normalize()); const wq = bone.getWorldQuaternion(new THREE.Quaternion()); setWorldQ(bone, q.multiply(wq)); bone.updateMatrixWorld(true); };
  swing(A, b.clone().sub(a), bNew.clone().sub(a)); B.updateMatrixWorld(true);
  const b2 = B.getWorldPosition(V()), c2 = C.getWorldPosition(V()); swing(B, c2.clone().sub(b2), cNew.clone().sub(b2)); C.updateMatrixWorld(true);
}
