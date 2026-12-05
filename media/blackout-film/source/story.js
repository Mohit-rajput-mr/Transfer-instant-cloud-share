// THE BLACKOUT BOMB — after the reference beat for beat (same lines, order and gags), made real: the CBU-94/B to its true
// dimensions over NASA's night-lights map of Serbia, real F-117As, 202 bomblets, 147 spools each, a physically simulated
// cobweb of filament falling on a 400 kV switchyard, real arcs, and Rocketbox crews sweeping in hi-vis.
import { THREE, H } from "./kit/hd.js";
import * as A from "./air.js";
import * as Y from "./yard.js";
import * as W from "./weapons.js";
import * as T from "./threads.js";
import * as C from "./crew.js";
const { V, clamp, lerp, ease, smooth, out, back, prog, at, end, fr } = H;
const scene = H.scene, TAU = Math.PI * 2;
const F117 = await W.loadF117();
await Promise.all(Y.YTEXP); await C.ready(); await H.ready();
const hash = T.hash, vn1 = T.vn1;

// ---------- shot boundaries (cut just before each line) ----------
const S = { bomb: 0, cbu: at("cbu") - 0.15, may: at("may") - 0.15, map: fr("may", 0.8), spins: at("spins") - 0.15, chute: at("chute") - 0.15, spools: at("spools") - 0.15, km: at("km") - 0.15,
  drift: at("drift") - 0.15, short: at("short") - 0.15, off: at("off") - 0.15, used: at("used") - 0.15, cobweb: at("cobweb") - 0.15, sweep: at("sweep") - 0.15, breeze: at("breeze") - 0.15, back: at("back") - 0.15, end: at("end") };

// ---------- cast of objects ----------
const BOMB = W.makeBomb();
const JETS = [0, 1, 2].map(() => F117.make());
const BL = W.makeBomblet(); scene.add(BL.g);
const blCap = new THREE.Mesh(new THREE.CylinderGeometry(0.031, 0.031, 0.006, 24), BL.can.material); BL.g.add(blCap);
const blHole = new THREE.Mesh(new THREE.CircleGeometry(0.03, 24), new THREE.MeshBasicMaterial({ color: 0x050505 })); blHole.rotation.x = Math.PI / 2; blHole.position.y = -0.084; BL.g.add(blHole);
// a crowd of bomblets (spill) and of parachutes (background)
const NB = 202;
const BLI = new THREE.InstancedMesh(BL.can.geometry, BL.can.material, NB); BLI.frustumCulled = false; scene.add(BLI);
const NC = 60;
const CHI = new THREE.InstancedMesh(BL.canopy.geometry, BL.canopy.material, NB); CHI.frustumCulled = false; scene.add(CHI);
const CHC = new THREE.InstancedMesh(BL.can.geometry, BL.can.material, NC); CHC.frustumCulled = false; scene.add(CHC);
// spools
const NSP = 147;
const SPI = new THREE.InstancedMesh(W.reelGeo(), W.REELM, NSP * 4); SPI.frustumCulled = false; scene.add(SPI);
const AIRT = new T.Strands(NSP * 4, 40, { color: 0x9aa3ad, width: 1.25, glint: 1.2 }); scene.add(AIRT.mesh);
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), ONE = V(1, 1, 1);
// the hero bomblet: an open-bottom shell (the end cap closes it), a dark liner, and a cutaway plane that slices
// away the half facing the camera so the packed spools inside can be seen before they are blown out
const ALUM = BL.can.material, ALUG = BL.can.geometry;
const CUT = new THREE.Plane(V(1, 0, 0), 1e3);
const HERO = ALUM.clone(); HERO.clippingPlanes = [CUT]; HERO.clipShadows = true;
BL.can.geometry = new THREE.LatheGeometry([[0.03, -0.085], [0.033, -0.08], [0.033, 0.075], [0.03, 0.08], [0.0, 0.08]].map(([r, y]) => new THREE.Vector2(r, y)), 64);
BL.can.material = HERO; blCap.material = HERO; BL.cap.material = HERO;
BL.g.traverse((o) => { if (o.isMesh && o !== BL.can && o !== BL.cap && o !== BL.canopy && o.material !== HERO) { o.material = o.material.clone(); o.material.clippingPlanes = [CUT]; } });
const LINER = new THREE.Mesh(new THREE.CylinderGeometry(0.0322, 0.0322, 0.162, 48, 1, true), new THREE.MeshStandardMaterial({ color: 0xa4aab2, roughness: 0.5, metalness: 0.25, side: THREE.BackSide, clippingPlanes: [CUT] }));
LINER.position.y = -0.003; BL.g.add(LINER);
// 147 spools packed 19 to a layer (1 + 6 + 12), 8 layers; the bottom layer leaves first
const SPS = 0.6, SPH = 0.017, SLIDE = 0.283;
const SLOT = Array.from({ length: NSP }, (_, j) => { const L = Math.floor(j / 19), q = j % 19; const r = q === 0 ? 0 : q < 7 ? 0.0135 : 0.0252, a = q < 7 ? (q - 1) * TAU / 6 : (q - 7) * TAU / 12 + TAU / 24;
  return { L, p: V(Math.cos(a) * r, -0.075 + L * SPH, Math.sin(a) * r) }; });
const hideAll = () => { BOMB.g.visible = false; for (const j of JETS) j.visible = false; if (typeof BOMBS2 !== 'undefined') for (const b of BOMBS2) b.g.visible = false; BL.g.visible = false; CUT.constant = 1e3; BLI.count = 0; CHI.count = 0; CHC.count = 0; SPI.count = 0; AIRT.mesh.visible = false;
  A.AIR.visible = false; A.SKY.visible = false; Y.YARD.visible = false; C.hide(); YT.mesh.visible = false; GT.mesh.visible = false; ARC.S.mesh.visible = false; ARC.light.intensity = 0; CANS.count = 0; if (typeof COB !== 'undefined') COB.mesh.visible = false; SPARK.count = 0; };

// ---------- overlays ----------
H.callouts({ suu: ["SUU-66/B dispenser", "#ffb547", "2.3 m · 202 bomblets inside"], jet: ["F-117A Nighthawk", "#3dff8c", "two weapon bays"], bl: ["BLU-114/B bomblet", "#ffb547", "17 cm · about 1 kg"],
  spl: ["147 spools", "#7fd0ff", "150 m of thread each"], cnt: ["202 bomblets", "#ffb547", "BLU-114/B"], yd: ["400 kV switchyard", "#ffd54a", "Obrenovac · 2 May 1999"], tom: ["First used in 1991", "#7fd0ff", "on Tomahawk missiles over Iraq"] });
const css = `font:900 150px/1 'D';font-stretch:112%;color:#fff;text-shadow:0 8px 30px rgba(0,0,0,.6);text-align:center;width:1080px;left:0;`;
H.hudEl("pct", `<div id="pctN" style="${css}">0%</div><div style="font:700 34px/1.2 'M';letter-spacing:.2em;color:#ffcf6a;text-align:center;text-transform:uppercase">of Serbia's power out</div>`, { left: "0px", top: "260px", width: "1080px" });
H.hudEl("km", `<div id="kmN" style="${css}">0 km</div><div style="font:700 34px/1.2 'M';letter-spacing:.2em;color:#9fdcff;text-align:center;text-transform:uppercase">of thread · one bomblet</div>`, { left: "0px", top: "300px", width: "1080px" });

// =====================================================================================================================
// AIR: the bomb, the jets, the map, the spill, the parachutes, the spools
// =====================================================================================================================
const P1 = V(-14000, 7400, 11000);                         // where we meet the falling bomb (west of Belgrade, toward Obrenovac)
const V1 = V(-35, -150, 10);                                // its velocity (m/s)
function airLight(cityK = 1) {
  // owner 2026-12-05: night only slightly dark; the hardware (bomb, jets, bomblets, chutes) lit neutral, true colours as by day:
  // a white key over the camera's shoulder (follows the camera, so every object is front-lit), neutral sky/ground fill, white rims
  const k = H.key; k.color.set(0xffffff); k.intensity = 3.2; k.position.copy(H.cam.position).add(V(0.45, 0.75, 0.5).applyQuaternion(H.cam.quaternion).multiplyScalar(600)); k.target.position.copy(H.cam.position).add(V(0, 0, -20).applyQuaternion(H.cam.quaternion)); k.castShadow = false;
  H.hemi.color.set(0xe4ebf4); H.hemi.groundColor.set(0x9c978e); H.hemi.intensity = 1.1; H.envK.value = 1.0;
  H.rimA.color.set(0xf0f4ff); H.rimA.intensity = 1.0; H.rimA.position.set(-8, 5, -6);
  H.rimB.color.set(0xffffff); H.rimB.intensity = 0.5; H.rimB.position.set(3, -8, 2);
  H.backdrop.visible = false; H.floor.visible = false; scene.fog = null; A.SKY.visible = true; A.AIR.visible = true;
  H.cam.near = 0.2; H.cam.far = 900000;
}
const look = (p, tg, fov) => { H.cam.position.copy(p); H.cam.lookAt(tg); H.cam.fov = fov; H.cam.updateProjectionMatrix(); };
/** bomb pose: position, nose direction, roll */
function bombAt(p, dir, roll, fin, open = 0) { BOMB.g.visible = true; BOMB.g.position.copy(p); BOMB.g.quaternion.setFromUnitVectors(V(0, 0, 1), dir.clone().normalize()); BOMB.set(fin, open, roll); }

function shotBomb(t) {  // S1 + S2: the bomb falling over the lights, then close on its stencils, fins spring out
  const s2 = t >= S.cbu; const tt = t; const bp = P1.clone().addScaledVector(V1, tt);
  const dir = V(-0.25, -1, -0.55).applyAxisAngle(V(0, 1, 0), 0.15 * Math.sin(t * 0.4));
  const finK = s2 ? out(prog(t, fr("cbu", 0.52), fr("cbu", 0.52) + 0.35)) : 0;
  bombAt(bp, dir, t * 0.9, finK);
  if (!s2) { const k = prog(t, 0, S.cbu); const off = V(lerp(2.6, 2.1, k), lerp(1.3, 0.9, k), lerp(4.6, 3.6, k)); look(bp.clone().add(off), bp.clone().add(V(-0.5, -1.0, -1.6)), 46); }
  else { const k = prog(t, S.cbu, S.may); const a = lerp(-0.2, 0.75, ease(k)); const r = lerp(2.4, 3.6, k);
    const side = V(Math.cos(a), 0, Math.sin(a)); const p = bp.clone().addScaledVector(side, r).add(V(0, lerp(0.6, 1.4, k), 0)); look(p, bp.clone().add(V(0, -0.2, 0)), 38); }
  airLight();
  H.callout("suu", t, fr("cbu", 0.62), S.may, bp.clone().addScaledVector(dir, 0.6), 540, 330);
}

// jets: heading −x at 230 m/s, 6.5 km up, in echelon right
const JV = 230, J0 = V(-6000, 7800, 9000);
const jetPos = (t, i) => J0.clone().add(V(-JV * (t - S.may) + i * 30, -i * 4, i * 22));
function shotJets(t) {
  const lp = jetPos(t, 0); const q = new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), -Math.PI / 2);
  JETS.forEach((j, i) => { j.visible = true; j.position.copy(jetPos(t, i)); j.quaternion.copy(q).multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), 0.02 * Math.sin(t * 0.7 + i))); j.openBay(0); });
  const tb = fr("may", 0.55), tr = fr("may", 0.68);
  JETS[0].openBay(out(prog(t, tb, tb + 0.6)));
  // the bomb in the bay → released, falls clear (drag pulls it back relative to the jet)
  const by = JETS[0].userData.belly; const tau = Math.max(0, t - tr);
  const bp = lp.clone().add(V(0.4 + 0 * tau, by + 0.15 - 4.9 * tau * tau, 0)).add(V(12 * tau * tau, 0, 0));
  bombAt(bp, V(-1, -0.05 - tau * 0.4, 0), 0, 0);
  BOMB.g.visible = t > tb;
  // camera: wide alongside the formation → under the lead's belly for the drop
  const k1 = prog(t, S.may, tb - 0.3);
  if (t < tb - 0.3) { const kk = lerp(3.4, 2.9, ease(k1)); look(lp.clone().add(V(30 * kk, -4 * kk + 14, 22 * kk - 12)), lp.clone().add(V(30, -4, 22)), 34); }
  else { const k = prog(t, tb - 0.3, S.map); look(lp.clone().add(V(lerp(-14, -10, k), lerp(7, 5, k), lerp(-17, -15, k))), lp.clone().add(V(lerp(1, 5, k), lerp(-2.5, -8, k), 0)), 44); }
  airLight(0.7); if (t > tb - 0.3) { H.rimA.intensity = 1.4; H.rimA.position.set(-6, 8, -4); }
  H.callout("jet", t, fr("may", 0.33), tb - 0.3, lp.clone(), 700, 420);
}

// the country from 300 km: five switchyards hit, lights die in waves
function shotMap(t) {
  airLight(); H.cam.near = 500;
  const k = prog(t, S.map, S.spins); const c = A.geo(44.05, 20.75);
  look(c.clone().add(V(lerp(-20000, 10000, k), lerp(360000, 300000, k), lerp(260000, 215000, k))), c.clone().add(V(0, 0, -20000)), 36);
  A.U.uOut.value = 1; A.U.uOutT.value = lerp(0, 1.25, prog(t, fr("out", 0.45), end("out") + 0.2));
  RINGS.visible = true; RINGS.children.forEach((r, i) => { const a = prog(t, fr("may", 0.86) + i * 0.08, fr("may", 0.86) + i * 0.08 + 0.3); r.scale.setScalar(9000 * (0.6 + 0.4 * back(a)) * (1 + 0.15 * Math.sin(t * 6 + i))); r.material.opacity = a; r.lookAt(H.cam.position); });
  const pc = Math.round(70 * smooth(prog(t, fr("out", 0.45), end("out") + 0.1))); H.$("pctN").textContent = pc + "%"; H.hudShow("pct", prog(t, at("out") + 0.2, at("out") + 0.5));
}
const RINGS = new THREE.Group(); scene.add(RINGS); RINGS.visible = false;
for (const p of A.YARDS) { const r = new THREE.Mesh(new THREE.RingGeometry(0.55, 0.75, 48), new THREE.MeshBasicMaterial({ color: 0xffd54a, transparent: true, toneMapped: false, depthTest: false })); r.position.copy(p).add(V(0, 300, 0)); r.renderOrder = 20;
  const dot = new THREE.Mesh(new THREE.CircleGeometry(0.22, 24), r.material); r.add(dot); RINGS.add(r); }

// the spin, the split and the spill (202 bomblets) — then from above as they spread
const P5 = V(-21000, 5200, 15500), V5 = V(-30, -60, 8);
const tSplit = fr("spins", 0.33), tSpill = fr("spins", 0.36);
const SPILL = Array.from({ length: NB }, (_, i) => { const z = -0.62 + 1.3 * ((i * 0.618) % 1), a = i * 2.4, r = 0.07 + 0.08 * hash(i * 3.3);
  return { p0: V(Math.cos(a) * r, Math.sin(a) * r, z), out: V(Math.cos(a), Math.sin(a), 0), sp: 6 + 9 * hash(i * 7.7), spin: V(hash(i) * 9 - 4.5, hash(i + 1) * 9 - 4.5, hash(i + 2) * 9 - 4.5), d: 0.5 + 0.3 * hash(i * 1.9) }; });
const dragPos = (v0, k, g, tau) => { const vT = g.clone().multiplyScalar(1 / k); return v0.clone().sub(vT).multiplyScalar((1 - Math.exp(-k * tau)) / k).addScaledVector(vT, tau); };
function spinAngle(t) { const a = at("spins"); const w = (x) => (x < 0 ? 0 : x < 1.4 ? 0.5 * 9 * x * x : 0.5 * 9 * 1.96 + 12.6 * (x - 1.4)); return w(t - a) * TAU * 0.5; }
function shotSpill(t) {
  const bp = P5.clone().addScaledVector(V5, t - S.spins); const dir = V(-0.45, -0.85, 0.2).normalize();
  const open = Math.max(0, t - tSplit); bombAt(bp, dir, spinAngle(t), 1, open < 0.001 ? 0 : 0.15 + open * 4.5 + open * open * 3);
  // the bomblets: start packed inside (rotating with the body), fly out radially + tangentially, then fall with drag
  const q = BOMB.g.quaternion.clone().multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), 0)), roll = spinAngle(Math.min(t, tSpill));
  const rq = q.clone().multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), roll));
  BLI.count = t > tSplit ? NB : 0; CHI.count = t > tSpill + 0.9 ? NB : 0; const cen = V(); let ncen = 0;
  SPILL.forEach((b, i) => { const tau = Math.max(0, t - tSpill - b.d * 0.25); const p0 = b.p0.clone().applyQuaternion(rq).add(BOMB.g.position);
    const vout = b.out.clone().applyQuaternion(rq).multiplyScalar(b.sp).add(V(-b.out.y, b.out.x, 0).applyQuaternion(rq).multiplyScalar(4)).add(V5);
    const p = tau > 0 ? p0.clone().sub(BOMB.g.position).add(P5.clone().addScaledVector(V5, tSpill + b.d * 0.25 - S.spins)).add(dragPos(vout, 0.9, V(0, -9.81, 0), tau)) : p0;
    const ch = clamp((tau - 0.9 - b.d) / 0.5);                     // the parachute blooms, the can swings under it
    _q.setFromEuler(_e.set(b.spin.x * tau * (1 - ch), b.spin.y * tau, b.spin.z * tau * (1 - ch))).premultiply(rq).multiply(new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), Math.PI / 2));
    if (ch > 0) _q.slerp(new THREE.Quaternion(), ch);
    BLI.setMatrixAt(i, _m.compose(p, _q, ONE)); if (tau > 0) { cen.add(p); ncen++; }
    CHI.setMatrixAt(i, _m.compose(p.clone().add(V(0, 0.32 * ch, 0)), new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), b.d * 9), V(ch, ch * ch, ch))); });
  BLI.instanceMatrix.needsUpdate = CHI.instanceMatrix.needsUpdate = true; if (ncen) cen.multiplyScalar(1 / ncen);
  const tw = fr("spins", 0.55);
  if (t < tw) { const k = prog(t, S.spins, tw); look(bp.clone().add(V(lerp(2.2, 3.2, k), lerp(1.2, 2.0, k), lerp(2.6, 3.6, k))), bp.clone().add(V(0, -0.3, 0)), 40); }
  else { const k = ease(prog(t, tw, S.chute)); const c = ncen ? cen : bp; look(c.clone().add(V(lerp(5, 9, k), lerp(4, 11, k), lerp(6, 10, k))), c.clone().add(V(0, -2 * k, 0)), lerp(44, 54, k)); }
  if (t > tw) H.trailSteps = 0;
  if (t > at("spins") && t < tSplit) { H.trail.enabled = true; H.trail.uniforms.damp.value = 0.7; H.trailSteps = 3; H.trailDt = 1 / 240; }
  airLight();
  H.callout("cnt", t, fr("spins", 0.62), S.chute, BLI.count ? new THREE.Vector3().setFromMatrixPosition(_m) : bp, 300, 380);
}

// one bomblet under its parachute (others around), its end cap pops; spools and their threads pour out
const P6 = V(-23000, 1500, 16500), V6 = V(-1.2, -9, 0.6);
const tPop = fr("chute", 0.78);
const blAt = (t) => P6.clone().addScaledVector(V6, t - S.chute);
const CROWD = Array.from({ length: NC }, (_, i) => ({ o: V((hash(i * 1.1) - 0.5) * 160, (hash(i * 2.3) - 0.5) * 70, (hash(i * 3.7) - 0.5) * 160 - 40), ph: hash(i * 5.1) * TAU }));
function chutePose(t, g, ph = 0) { const sw = Math.sin(t * 1.7 + ph) * 0.12, sw2 = Math.cos(t * 1.3 + ph) * 0.09; g.rotation.set(sw, t * 0.35 + ph, sw2); }
// spool trajectories (deterministic, closed form), threads = the path each spool has travelled, drifting slowly
const SPOOLS = Array.from({ length: NSP * 4 }, (_, i) => { const g = Math.floor(i / NSP), j = i % NSP; const a = hash(i * 1.37) * TAU, c = 0.35 + 0.6 * hash(i * 2.11);
  return { g, j, v: V(Math.cos(a) * c * 9, -6 - 8 * hash(i * 3.3), Math.sin(a) * c * 9), t0: g ? hash(i * 4.4) * 0.55 : 0.04 + (0.015 + SLOT[j].L * SPH) / SLIDE + hash(i * 4.4) * 0.012, k: 1.1 + 0.6 * hash(i * 5.5), ph: hash(i * 6.6) * 100 }; });
const GOFF = [V(0, 0, 0), V(38, 14, -60), V(-55, -6, -90), V(70, 20, -150)];
// the hero group leaves slowly at first (it can be followed coming out of the can), then catches up with the full path
function spoolPos(b, tau, base) { const w = b.g ? 1 : 0.22 + 0.78 * smooth(clamp(tau / 1.3)); return base.clone().addScaledVector(V6, tau).add(dragPos(b.v.clone().add(V6), b.k, V(0, -9.81, 0), tau).addScaledVector(V6, -tau).multiplyScalar(w)); }
function slotOff(b, tg) { const p = SLOT[b.j].p; const a = -(tg * 0.35); return V(p.x * Math.cos(a) - p.z * Math.sin(a), 0, p.x * Math.sin(a) + p.z * Math.cos(a)); }
function drawSpools(t, tPopG, groups = 4) {
  AIRT.mesh.visible = true; SPI.count = NSP * groups; AIRT.u.uL.value.set(-0.3, 0.2, -1).normalize();
  for (let i = 0; i < NSP * 4; i++) { const b = SPOOLS[i]; if (b.g >= groups) { AIRT.hide(i); continue; }
    const tg = tPopG + b.g * 0.35 + b.t0; const tau = t - tg; const base = blAt(tg).add(GOFF[b.g]).add(V(0, -0.09, 0)); if (!b.g) base.add(slotOff(b, tg));
    if (tau <= 0) { AIRT.hide(i); if (b.g || !BL.g.visible) { SPI.setMatrixAt(i, _m.makeScale(0, 0, 0)); continue; }
      // still in the can: the stack slides down and out of the open end
      const lp = SLOT[b.j].p.clone(); lp.y -= Math.max(0, t - tPopG - 0.04) * SLIDE; SPI.setMatrixAt(i, _m.compose(lp.applyMatrix4(BL.g.matrixWorld), BL.g.quaternion, V(SPS, SPS, SPS))); continue; }
    const pts = []; const M = AIRT.m;
    for (let k = 0; k < M; k++) { const s = k / (M - 1); const tk = tau * s;   // s = 0: still at the bomblet, s = 1: the spool
      const p = spoolPos(b, tk, base); const age = tau - tk; p.y -= age * 0.8; p.x += vn1(b.ph + age * 0.9 + s * 3) * age * 1.6; p.z += vn1(b.ph * 1.3 + age * 0.8 + s * 2.5) * age * 1.6; pts.push(p); }
    // the start of every thread rides down with the bomblet
    const bb = blAt(t).add(GOFF[b.g]).add(V(0, -0.09, 0)); for (let k = 0; k < 4; k++) pts[k].lerp(bb, (4 - k) / 4);
    AIRT.set(i, pts, (u) => 0.85 * Math.min(1, u * 8));
    const sp = b.g ? 1 : smooth(clamp(tau / 0.5)); _q.setFromEuler(_e.set((tau * 7 + b.ph) * sp, tau * 3 * sp, tau * 5 * sp)); SPI.setMatrixAt(i, _m.compose(pts[M - 1], _q, V(SPS, SPS, SPS))); }
  AIRT.commit(); SPI.instanceMatrix.needsUpdate = true;
}
function shotChute(t) {
  const bp = blAt(t); BL.g.visible = true; BL.g.position.copy(bp); chutePose(t, BL.g);
  // 1) the top cap flicks off and the packed canopy streams out of the can, then blooms open
  const tD = S.chute + 0.12, ck = prog(t, tD, tD + 0.45);
  BL.cap.visible = t < tD + 0.45; BL.cap.position.set(0.05 * out(ck), 0.08 + 0.16 * out(ck), -0.03 * out(ck)); BL.cap.rotation.set(ck * 2.6, 0, ck * 1.4);
  const lk = smooth(prog(t, tD + 0.03, tD + 0.42)), sk = prog(t, tD + 0.3, tD + 1.05);
  const l = lerp(0.1, 1, lk), sw = lerp(0.09, 1, sk > 0 ? back(sk) : 0) * (1 + 0.035 * Math.sin((t - tD) * 11) * Math.exp(-Math.max(0, t - tD - 1.05) * 2.5) * (sk > 0.5 ? 1 : 0));
  BL.chute.visible = t > tD + 0.02; BL.chute.scale.set(sw, l, sw); BL.chute.position.y = 0.08 * (1 - l); BL.canopy.rotation.y = (1 - sk) * 0.6;
  // 2) the end cap is blown off, the stack of spools slides out of the open end
  const pop = prog(t, tPop, tPop + 0.14); blCap.position.set(0.05 * out(pop) + Math.max(0, t - tPop - 0.14) * 0.25, -0.087 - out(pop) * 0.09 - Math.max(0, t - tPop - 0.14) * 1.2, 0); blCap.rotation.set(pop * 2.4 + Math.max(0, t - tPop - 0.14) * 6, 0, pop * 0.8); blCap.visible = t < tPop + 1.2;
  blHole.visible = false;
  CHI.count = CHC.count = NC; CROWD.forEach((c, i) => { const p = bp.clone().add(c.o).add(V(0, Math.sin(t * 0.3 + c.ph) * 0.5, 0)); const g = new THREE.Object3D(); g.position.copy(p); chutePose(t, g, c.ph); g.updateMatrix();
    CHC.setMatrixAt(i, g.matrix); _m.copy(g.matrix).multiply(new THREE.Matrix4().makeTranslation(0, 0.32, 0)); CHI.setMatrixAt(i, _m); });
  CHI.instanceMatrix.needsUpdate = CHC.instanceMatrix.needsUpdate = true;
  if (t < S.spools) { const k = prog(t, S.chute, S.spools); const a = lerp(0.3, 1.3, k), z = smooth(prog(t, tPop - 1.5, tPop - 0.7)); const d = lerp(0.95, 0.62, z); look(bp.clone().add(V(Math.cos(a) * d, lerp(lerp(0.02, -0.12, k), -0.05, z), Math.sin(a) * d)), bp.clone().add(V(0, lerp(lerp(0.17, 0.05, k), -0.07, z), 0)), 40); }
  else if (t < S.km) { const k = ease(prog(t, S.spools, S.km)); look(bp.clone().add(V(lerp(1.4, 4.0, k), lerp(-0.6, -5.5, k), lerp(1.2, 3.2, k))), bp.clone().add(V(0, lerp(-0.6, -9, k), 0)), lerp(42, 55, k)); }
  else { // ride down with the spools: long threads streaming up out of frame
    const k = prog(t, S.km, S.drift); const c = spoolPos(SPOOLS[5], t - tPop - SPOOLS[5].t0, blAt(tPop + SPOOLS[5].t0)); look(c.clone().add(V(6, lerp(3, 6, k), 9)), c.clone().add(V(-1, lerp(5, 2, k), -4)), 48); }
  // 3) cutaway: the half of the can facing the camera is sliced away a moment before the pop, so the spools are seen leaving
  BL.g.updateMatrixWorld(true); const nT = H.cam.position.clone().sub(bp).setY(0).normalize(); const rv = t < S.spools ? smooth(prog(t, tPop - 1.05, tPop - 0.55)) : 0;
  CUT.normal.copy(nT).negate(); CUT.constant = nT.dot(bp) + lerp(0.05, -0.002, rv); if (rv <= 0) CUT.constant = 1e3;
  if (t > tPop - 1.1) drawSpools(t, tPop, t > S.spools + 1 ? 4 : 1);
  airLight(); BL.g.traverse((o) => { if (o.isMesh) o.castShadow = false; });
  H.callout("bl", t, fr("chute", 0.1), tPop - 0.1, bp.clone(), 300, 360);
  H.callout("spl", t, fr("spools", 0.35), end("spools") + 0.1, bp.clone().add(V(0, -2, 0)), 720, 380);
  const km = Math.round(22 * smooth(prog(t, at("km") + 0.4, end("km") - 0.2))); H.$("kmN").textContent = km + " km"; H.hudShow("km", prog(t, at("km") + 0.1, at("km") + 0.4));
}

// =====================================================================================================================
// THE SWITCHYARD
// =====================================================================================================================
const YT = new T.Strands(420, 26, { color: 0x8d949c, width: 1.3, glint: 1.4 }); scene.add(YT.mesh);
const GT = new T.Strands(90, 22, { color: 0x8d949c, width: 1.3, glint: 1.4 }); scene.add(GT.mesh);
const ARC = new T.Arcs(16); scene.add(ARC.S.mesh);
const CANM = ALUM.clone(); CANM.metalness = 0.35; CANM.roughness = 0.42; CANM.color.set(0xd2d6da);   // empty cans on the gravel: read silver, not a dark mirror of the ground
const CANS = new THREE.InstancedMesh(ALUG, CANM, 40); CANS.frustumCulled = false; scene.add(CANS);
const SPARK = new THREE.InstancedMesh(new THREE.SphereGeometry(0.06, 6, 4), new THREE.MeshBasicMaterial({ color: 0xffd9a0, toneMapped: false }), 400); SPARK.frustumCulled = false; scene.add(SPARK);
// the cloud of thread: 260 strands, 26 points × 0.7 m (18 m of each visible), falling slowly with the wind
const T9 = S.drift - 1.0;
const yInit = Array.from({ length: 420 }, (_, s) => { const x = -95 + 190 * hash(s * 1.7), z = s % 3 ? -12 + 26 * hash(s * 2.9) : -10 + 56 * hash(s * 2.9), y = 28 + 40 * hash(s * 3.1); const a = hash(s * 4.3) * TAU, tilt = 0.25 + 0.6 * hash(s * 5.9);
  const d = V(Math.cos(a) * tilt, -1, Math.sin(a) * tilt).normalize(); return Array.from({ length: 26 }, (_, k) => V(x, y, z).addScaledVector(d, k * 0.7).add(V(vn1(s + k * 0.3) * 0.6, 0, vn1(s * 2 + k * 0.3) * 0.6))); });
const SIM = T.simulate({ init: yInit, wires: Y.WIRES, t0: T9, t1: S.used + 0.5, seg: 0.7,
  wind: (t, x, y, z, o, i) => { const g = 0.6 + 0.4 * vn1(t * 0.5); o.x = 2.2 * g + vn1(i * 0.37 + t * 1.3) * 1.2; o.y = -6.5 + vn1(i * 0.21 + t * 0.9) * 1.2; o.z = 0.9 + vn1(i * 0.53 + t * 1.1) * 1.2; } });
const EV = SIM.events.filter((e) => e.t > S.drift + 1.2).sort((a, b) => a.t - b.t);
console.log("arc events", SIM.events.length, "in shot", EV.length);

function yardLook(t, morning) { Y.yardFrame(t, { morning, lit: LIT(t) }); H.cam.near = 0.3; H.cam.far = 9000; }
function LIT(t) { if (t < fr("off", 0.28)) return 1; const f = hash(Math.floor(t * 24)); if (t < fr("off", 0.28) + 0.35) return f > 0.5 ? 0.6 : 0.1;
  if (t > fr("off", 0.66) && t < fr("off", 0.66) + 0.4) return t < fr("off", 0.66) + 0.18 ? 0.9 : f > 0.6 ? 0.4 : 0; return 0; }
function strandPts(sim, e, t) { const f = clamp(Math.round((t - sim.t0) * sim.fps), 0, sim.frames.length - 1), F = sim.frames[f], o = e.s * sim.m * 3; const k0 = Math.min(e.ka, e.kb), k1 = Math.max(e.ka, e.kb);
  const pts = []; for (let k = k0; k <= k1; k++) pts.push(V(F[o + k * 3], F[o + k * 3 + 1], F[o + k * 3 + 2])); return pts; }
const arcList = (t, sim = SIM, ev = EV, dur = 0.32) => { const L = []; for (const e of ev) { const d = t - e.t; if (d < 0 || d > dur) continue; L.push({ a: e.a, b: e.b, path: strandPts(sim, e, e.t), k: (1 - d / dur) * (0.6 + 0.4 * hash(Math.floor(t * 30) + e.s)), seed: e.s * 3.7 }); }
  return L; };
function drawSparks(t, list) { let n = 0; for (const e of list) { for (let i = 0; i < 24 && n < 400; i++) { const tau = ((t * 30) % 1) / 30 + i * 0.012; const d = V(hash(e.seed + i) - 0.5, hash(e.seed + i * 2) * 0.6, hash(e.seed + i * 3) - 0.5).normalize().multiplyScalar(9);
  const p = e.a.clone().lerp(e.b, hash(e.seed * 2 + i)).addScaledVector(d, tau).add(V(0, -4.9 * tau * tau, 0)); SPARK.setMatrixAt(n++, _m.compose(p, _q.identity(), V(1, 1, 3))); } } SPARK.count = n; SPARK.instanceMatrix.needsUpdate = true; }
function shotYard(t) {
  const morning = t >= S.used ? 1 : 0; yardLook(t, morning); if (morning) H.callout("tom", t, fr("used", 0.35), S.cobweb, CANPOS[2].clone().add(V(0, 0.05, 0)), 540, 380);
  YT.mesh.visible = true; YT.u.uL.value.copy(morning ? V(-0.2, 0.1, -1).normalize() : V(0.3, 0.6, 0.6).normalize()); T.showSim(SIM, YT, Math.min(t, S.used + 0.4), (u) => 0.9); if (morning) { YT.u.uG.value = 2.2; YT.u.uC.value.set(0x3a3d42); YT.u.uW.value = 1.9; YT.u.uWW.value = 0.004; } else { YT.u.uG.value = 1.4; YT.u.uC.value.set(0x8d949c); YT.u.uW.value = 1.3; YT.u.uWW.value = 0; }
  YT.commit();
  const L = t < S.used ? arcList(t) : [];
  if (t > fr("off", 0.66) && t < fr("off", 0.66) + 0.3) { const e = EV[EV.length - 1] || SIM.events[0]; if (e) L.push({ a: e.a, b: e.b, k: 1 - (t - fr("off", 0.66)) / 0.3, seed: 99 }); }
  ARC.S.mesh.visible = true; ARC.draw(L, Math.floor(t * 30)); drawSparks(t, L); ARC.light.intensity *= 0.05;   // arcs light the yard, never wash it out
  if (L.length) H.flash(t, t, 0.035 * Math.min(2, L.length), 5, "#cfe0ff");
  // framing: down the main bus from the west end, so every portal, string and conductor stands whole in frame as the cloud lands
  if (t < S.short) { const k = ease(prog(t, S.drift, S.short)); look(V(lerp(-134, -124, k), lerp(11, 12, k), lerp(5, 3, k)), V(0, lerp(26, 18, k), -1), 52); }
  else if (t < S.off) { const k = prog(t, S.short, S.off); look(V(lerp(-132, -127, k), lerp(10, 11, k), lerp(3, 2, k)), V(-30, 16, -0.5), 52); }
  else if (t < S.used) { const k = prog(t, S.off, S.used); look(V(lerp(-20, -24, k), lerp(52, 55, k), lerp(150, 160, k)), V(28, 12, -520), 46); }   // high: the whole station and both stacks, the yard whole below it
  else if (t < S.cobweb) { const k = ease(prog(t, S.used, S.cobweb)); look(V(lerp(9.85, 10.1, k), lerp(0.62, 0.8, k), lerp(29.45, 29.6, k)), V(7.2, lerp(0.04, 0.1, k), 28.05), 40); }   // along the line of empty cans on the gravel, all whole in frame
  else if (t < S.sweep) { const k = ease(prog(t, S.cobweb, S.sweep)); look(V(lerp(16, 12, k), lerp(1.4, 1.2, k), lerp(16, 12, k)), V(-14, lerp(15, 18, k), -6), 46); }
  if (morning) morningShots(t);
  H.callout("yd", t, fr("short", 0.15), S.off, V(0, 19, 0), 540, 300);
}

// =====================================================================================================================
// FRAME
// =====================================================================================================================
H.frame("Now you know", async (t) => {
  hideAll(); A.airFrame(t, false); H.bokeh.enabled = false;
  if (t < S.may) shotBomb(t);
  else if (t < S.map) shotJets(t);
  else if (t < S.spins) shotMap(t);
  else if (t < S.chute) shotSpill(t);
  else if (t < S.drift) shotChute(t);
  else if (t < S.back) shotYard(t);
  else shotBack(t);
  H.cam.updateProjectionMatrix(); for (const sk of [A.SKY, Y.YSKY]) { sk.position.copy(H.cam.position); sk.scale.setScalar(H.cam.far * 0.9); }
  if (t < S.map || t >= S.back) RINGS.visible = false;
  if (!(t >= S.map && t < S.spins)) { RINGS.visible = false; A.U.uOut.value = t >= S.back ? 1 : 0; A.U.uOutT.value = t >= S.back ? 2 : 0; }
});
const BOMBS2 = [W.makeBomb(), W.makeBomb(), W.makeBomb()];
function shotBack(t) { // five nights later: the formation over the dark country, bays open, three more bombs fall away
  const tt = S.may + (t - S.back) * 0.8; const lp = jetPos(tt, 0); const q = new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), -Math.PI / 2);
  const tb2 = S.back + 0.5, tr2 = S.back + 1.4;
  JETS.forEach((j, i) => { j.visible = true; j.position.copy(jetPos(tt, i)); j.quaternion.copy(q); j.openBay(out(prog(t, tb2, tb2 + 0.6)));
    const tau = Math.max(0, t - tr2 - i * 0.15); const b = BOMBS2[i]; b.g.visible = t > tb2; b.g.position.copy(j.position).add(V(0.4 + 12 * tau * tau * 0.8, j.userData.belly + 0.15 - 4.9 * tau * tau, 0));
    b.g.quaternion.setFromUnitVectors(V(0, 0, 1), V(-1, -0.05 - tau * 0.4, 0).normalize()); b.set(0, 0, 0); });
  A.U.uOut.value = 1; A.U.uOutT.value = 2;
  const k = ease(prog(t, S.back, S.end)); const kk = lerp(3.3, 2.6, k); look(lp.clone().add(V(30 * kk, -4 * kk + lerp(14, 18, k), 22 * kk - 12)), lp.clone().add(V(30, lerp(-4, -9, k), 22)), 36);
  airLight(0.3);
}

// =====================================================================================================================
// THE MORNING AFTER: empty cans, the cobweb, the sweepers, the breeze
// =====================================================================================================================
const CANPOS = Array.from({ length: 40 }, (_, i) => V(-6 + 14 * hash(i * 9.1), 0.033, 22 + 12 * hash(i * 4.7)));
CANPOS[2].set(7.7, 0.033, 29.1); CANPOS[3].set(8.5, 0.033, 28.6); CANPOS[5].set(7.0, 0.033, 28.0); CANPOS[6].set(6.2, 0.033, 27.2);
// threads lying on the gravel where the crew works: scattered → swept into heaps → lifted by the breeze (simulated)
const GM = 22, GL = 0.5;
const GH = Array.from({ length: 90 }, (_, s) => { const w = C.SPOTS[s % 8]; const x = w[0] + (hash(s * 1.3) - 0.5) * 7, z = w[1] + 0.8 + hash(s * 2.7) * 4.5; const a = hash(s * 3.9) * Math.PI * 2;
  const scat = [], heap = []; let p = V(x, 0.03, z), q = V(w[0] + (hash(s) - 0.5) * 1.2, 0.05, w[1] + 1.6 + hash(s * 5) * 0.8), ang = a, ang2 = a;
  for (let k = 0; k < GM; k++) { scat.push(p.clone()); heap.push(q.clone().add(V(0, Math.min(0.5, k * 0.025) * hash(s + k), 0))); ang += (hash(s * 7 + k) - 0.5) * 1.4; ang2 += 1.9 + hash(k + s) * 0.6;
    p = p.clone().add(V(Math.cos(ang) * GL, 0, Math.sin(ang) * GL)); q = q.clone().add(V(Math.cos(ang2) * GL * 0.55, 0.02, Math.sin(ang2) * GL * 0.55)); }
  return { scat, heap }; });
const GUST = S.breeze + 0.35;
const SIM2 = T.simulate({ init: GH.map((g) => g.heap), wires: Y.WIRES, t0: S.breeze, t1: S.back + 0.2, seg: GL * 0.6, drag: 2.2,
  wind: (t, x, y, z, o, i) => { const g = clamp((t - GUST) / 0.6) * clamp(1 - (t - GUST - 1.9) / 1.4); o.x = (1.6 + vn1(i * 0.31 + t * 1.7) * 1.4) * (0.3 + g); o.z = -0.6 * g + vn1(i * 0.47 + t * 1.3) * 1.0 * g;
    o.y = g * (8.5 - y * 0.62 + vn1(i * 0.23 + t * 2.1) * 2.0) + (1 - g) * -1.6; } });
const EV2 = SIM2.events.filter((e) => e.t > GUST + 1.2 && e.t < S.back - 0.3).sort((a, b) => a.t - b.t).slice(0, 6);
if (!EV2.length) { const tz = fr("breeze", 0.82); const f = Math.round((tz - SIM2.t0) * SIM2.fps); let best = null, bd = 1e9; const F = SIM2.frames[f];
  for (let s = 0; s < SIM2.n; s++) { const o = s * GM * 3; const y = F[o + 10 * 3 + 1]; const d = Math.abs(y - 8.2); if (d < bd) { bd = d; best = s; } }
  EV2.push({ t: tz, s: best, ka: 2, kb: GM - 3, a: V(F[best * GM * 3 + 6], F[best * GM * 3 + 7], F[best * GM * 3 + 8]), b: V(F[(best * GM + GM - 3) * 3], F[(best * GM + GM - 3) * 3 + 1], F[(best * GM + GM - 3) * 3 + 2]) }); }
const tZap = EV2[0].t;
console.log("SFXT " + JSON.stringify({ arcs: EV.map((e) => +e.t.toFixed(3)), zap: EV2.map((e) => +e.t.toFixed(3)), gust: GUST }));
// the cobweb left in the morning: filament draped over every conductor and slung between the phases (deterministic)
const COBN = 340, COB = new T.Strands(COBN, 26, { color: 0x3a3d42, width: 1.7, glint: 2.2, wworld: 0.004 }); scene.add(COB.mesh);
{ const live = Y.WIRES.filter((w) => w.ph >= 0); const at = (w, u) => { const f = u * (w.pts.length - 1), i = Math.min(w.pts.length - 2, Math.floor(f)); return w.pts[i].clone().lerp(w.pts[i + 1], f - i); };
  for (let s = 0; s < COBN; s++) { const w = live[Math.floor(hash(s * 1.31) * live.length)]; const A = at(w, 0.05 + 0.9 * hash(s * 2.17)); let B = null, bd = 1e9;
    if (hash(s * 3.3) < 0.6) for (const w2 of live) { if (w2.ph === w.ph) continue; for (const q of w2.pts) { const d = q.distanceTo(A) + Math.abs(q.x - A.x - (hash(s * 4.1) - 0.5) * 6) * 2; if (d < bd) { bd = d; B = q.clone(); } } }
    const pts = [];
    if (B && A.distanceTo(B) < 13) { const L = A.distanceTo(B), sag = L * (0.12 + 0.25 * hash(s * 5.3)); for (let k = 0; k < 26; k++) { const u = k / 25; const p = A.clone().lerp(B, u); p.y -= 4 * sag * u * (1 - u); p.x += Math.sin(u * Math.PI) * (hash(s * 6.1) - 0.5) * 2; pts.push(p); } }
    else { const len = 3 + 9 * hash(s * 7.7), sw = (hash(s * 8.9) - 0.5) * 1.6; for (let k = 0; k < 26; k++) { const u = k / 25, side = u < 0.5 ? -1 : 1, d = Math.abs(u - 0.5) * 2 * len;
        pts.push(A.clone().add(V(side * 0.25 * Math.min(1, d) + sw * d * 0.12, 0.03 - d, side * 0.15 * Math.min(1, d) + sw * d * 0.05))); } }
    COB.set(s, pts, 0.95); } COB.commit(); COB.mesh.visible = false; }
function morningShots(t) {
  COB.mesh.visible = true; COB.u.uL.value.set(-0.2, 0.1, -1).normalize();
  CANS.count = 40; CANPOS.forEach((p, i) => { _q.setFromEuler(_e.set(Math.PI / 2, hash(i * 2.2) * 6, 0)); CANS.setMatrixAt(i, _m.compose(p, _q, ONE)); }); CANS.instanceMatrix.needsUpdate = true;
  if (t < S.sweep) return;
  const look2 = t < S.breeze ? 0 : smooth(prog(t, GUST + 0.3, GUST + 1.0)); const fl = t > tZap ? Math.max(0, 1 - (t - tZap - 0.25) / 1.0) * smooth(prog(t, tZap, tZap + 0.12)) : 0;
  const sw = t < S.breeze ? 1 : 1 - smooth(prog(t, GUST, GUST + 0.5));
  C.pose(t, { sweep: sw, look: look2, flinch: fl });
  GT.mesh.visible = true; GT.u.uL.value.set(-0.2, 0.15, -1).normalize(); GT.u.uG.value = 2.2; GT.u.uC.value.set(0x4a4d52); GT.u.uW.value = 1.8; GT.u.uWW.value = 0.004;
  if (t < S.breeze) { const k = smooth(prog(t, S.sweep + 0.3, S.breeze - 0.1)); GH.forEach((g, s) => GT.set(s, g.scat.map((p, j) => p.clone().lerp(g.heap[j], clamp(k * 1.25 - hash(s) * 0.25))), 0.9)); }
  else T.showSim(SIM2, GT, t, 0.9);
  GT.commit();
  const L = arcList(t, SIM2, EV2, 0.28); if (L.length) { ARC.S.mesh.visible = true; ARC.draw(L, Math.floor(t * 30)); drawSparks(t, L); ARC.light.intensity *= 0.04; H.flash(t, t, 0.05, 5, "#d8e6ff"); }
  if (t < S.breeze) { const k = ease(prog(t, S.sweep, S.breeze)); look(V(lerp(-19, -15, k), lerp(3.4, 2.6, k), lerp(49, 46, k)), V(lerp(1, 0, k), lerp(0.6, 0.9, k), 36.5), 38); }
  else { const k = ease(prog(t, S.breeze, S.back)); look(V(lerp(1.5, 2.5, k), lerp(1.3, 1.0, k), lerp(50, 51, k)), V(-1, lerp(2.5, 7, k), 33), lerp(46, 52, k)); }
}
