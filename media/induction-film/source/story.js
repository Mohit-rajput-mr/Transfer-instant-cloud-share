// COOKING WITH A MAGNET — how an induction cooker works (owner's reference: "boils water without fire"; same topic and order,
// our own words, gags and pictures). Physics shown as it is: a changing magnetic field drives eddy currents in the steel, and the
// steel's resistance turns them into heat. A steady field heats nothing. Mains = 50/60 cycles a second (audible buzz);
// real cookers switch at roughly 20,000–100,000 a second, above human hearing. Heat colours are a thermal-camera look.
import { THREE, H } from "./kit/hd.js";
import * as S from "./set.js";
import * as CK from "./cook.js";
import { HTEXP } from "./kit/humans.js";
const { V, clamp, lerp, smooth, ease, prog, win, at, end, fr, callout, hudEl, hudShow, sh, scene } = H, { OZ, CT, K, POT, COIL, HOB } = S, C = CK.C, TAU = Math.PI * 2;

// ---------- light ----------
H.key.position.set(2.2, 3.6, 2.6); H.key.target.position.set(0, 1, -0.1); Object.assign(H.key.shadow.camera, { left: -1.5, right: 1.5, top: 1.5, bottom: -1.5, near: 0.5, far: 9 }); H.key.shadow.camera.updateProjectionMatrix(); H.key.shadow.normalBias = 0.004; H.key.intensity = 2.9; H.hemi.intensity = 0.75; H.hemi.groundColor.set(0x5a4634);
const fill = new THREE.DirectionalLight(0xffe9d2, 1.0); fill.position.set(-0.6, 1.5, 3); scene.add(fill); H.rimA.intensity = 0.9; H.rimB.intensity = 0.9;
const heatL = new THREE.PointLight(0xff5a18, 0, 0.9, 1.6); K.add(heatL);

// ---------- props ----------
const mag = S.makeMagnet(), tall = S.makeStand(0.21), low = S.makeStand(0.045, 0.1); tall.position.set(0, CT, OZ); low.position.set(0, CT, OZ); COIL.position.set(0, CT + 0.0205, OZ); HOB.position.set(0, CT, OZ);
const G = new THREE.Group(); K.add(G); const D = S.model("Drill_01", V(0, -0.078, 0.004), Math.PI / 2); K.remove(D); G.add(D);
const shank = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.0042, 0.0042, 0.05, 20), H.metal(0xc8ccd0, 0.3))); shank.rotation.x = Math.PI / 2; shank.position.set(0, 0.072, 0.145); G.add(shank);
const spoon = S.model("wooden_spoon", V(0, 0, 0)); K.remove(spoon); const SP = new THREE.Group(); K.add(SP); SP.add(spoon);
const ed = S.makeEddy([0.012, 0.021, 0.03], 26), ed2 = S.makeEddy([0.012, 0.021, 0.03], 26), edP = S.makeEddy([0.03, 0.052, 0.074, 0.096], 40);

// ---------- inside the steel: iron atoms (body-centred lattice) and electrons driven through them ----------
const MIC = new THREE.Group(); scene.add(MIC); MIC.visible = false; const NX = 11, NY = 5, NZ = 4, AT = [];
for (let c = 0; c < 2; c++) for (let x = 0; x < NX; x++) for (let y = 0; y < NY; y++) for (let z = 0; z < NZ; z++) AT.push(V((x - NX / 2 + 0.25 + c * 0.5), y - NY / 2 + 0.25 + c * 0.5, -(z + c * 0.5)));
const atom = new THREE.InstancedMesh(new THREE.SphereGeometry(0.3, 30, 20), new THREE.MeshPhysicalMaterial({ color: 0xffffff, metalness: 0.75, roughness: 0.3, clearcoat: 0.6 }), AT.length); atom.frustumCulled = false; AT.forEach((_, i) => atom.setColorAt(i, new THREE.Color(1, 1, 1))); MIC.add(atom);
const aGlow = new THREE.InstancedMesh(new THREE.SphereGeometry(0.306, 20, 14), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }), AT.length); aGlow.frustumCulled = false; AT.forEach((_, i) => aGlow.setColorAt(i, new THREE.Color(0, 0, 0))); MIC.add(aGlow);
const NE = 90, eM = new THREE.InstancedMesh(new THREE.SphereGeometry(0.055, 14, 10), H.glow(0x66d9ff, 3), NE), tl = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.03, 0.004, 1, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.25, 0.8, 1.4), transparent: true, opacity: 0.5, depthWrite: false, toneMapped: false }), NE); eM.frustumCulled = tl.frustumCulled = false; MIC.add(eM, tl);
H.reseed(77); const E = [...Array(NE)].map(() => ({ y: (H.rnd() - 0.5) * NY, z: -0.1 - H.rnd() * 2.2, x: H.rnd() * NX, p: H.rnd() * 9, v: 2.2 + H.rnd() * 1.4 }));
const mL = new THREE.PointLight(0xffffff, 14, 20, 1.4); mL.position.set(2, 3, 6); MIC.add(mL);
const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), UP = V(0, 1, 0), COLD = new THREE.Color(0xaab2ba), WARM = new THREE.Color(0xff7a3a), cc = new THREE.Color();
/** an electron's path: it drifts along x, swerving between atoms and bouncing off one every ~0.35 s */
const ePos = (e, t) => { const s = t * e.v + e.x, k = Math.floor(s / 1.0), f = s / 1.0 - k, h = (i) => ((Math.sin((i + e.p * 13.7) * 91.7) * 43758.5) % 1 + 1) % 1 - 0.5; const y0 = h(k), y1 = h(k + 1), b = Math.sin(f * Math.PI); return V(((s % NX) + NX) % NX - NX / 2, clamp(e.y + lerp(y0, y1, f) * 0.9 + b * 0.18, -NY / 2, NY / 2), e.z + lerp(h(k + 50), h(k + 51), f) * 0.4); };
function micro(t, heat) { const ps = E.map((e) => ePos(e, t)); const jig = 0.012 + 0.075 * heat;
  AT.forEach((a, i) => { const s = i * 7.13; const p = V(a.x + jig * Math.sin(t * 41 + s), a.y + jig * Math.sin(t * 47 + s * 1.7), a.z + jig * Math.sin(t * 37 + s * 2.3)); let g = 0; for (const q of ps) { const d = q.distanceToSquared(p); if (d < 0.36) g += 1 - d / 0.36; }
    M4.makeTranslation(p.x, p.y, p.z); atom.setMatrixAt(i, M4); aGlow.setMatrixAt(i, M4); atom.setColorAt(i, cc.copy(COLD).lerp(WARM, heat * 0.85)); const w = heat * 0.3 + Math.min(1, g) * (0.25 + 0.5 * heat); aGlow.setColorAt(i, cc.setRGB(w * 1.5, w * 0.34, w * 0.05)); });
  ps.forEach((p, i) => { M4.makeTranslation(p.x, p.y, p.z); eM.setMatrixAt(i, M4); const q = ePos(E[i], t - 0.09), d = p.clone().sub(q), L = d.length(); if (L > 1) { M4.makeScale(0, 0, 0); } else { Q.setFromUnitVectors(UP, d.clone().normalize()); M4.compose(p.clone().add(q).multiplyScalar(0.5), Q, V(1, L, 1)); } tl.setMatrixAt(i, M4); });
  for (const m of [atom, aGlow, eM, tl]) m.instanceMatrix.needsUpdate = true; atom.instanceColor.needsUpdate = aGlow.instanceColor.needsUpdate = true; }

// ---------- overlays ----------
H.callouts({ mg: ["Strong magnet", "#ff5a4a"], pl: ["Steel plate", "#b9c4cc"], el: ["Electrons", "#6fdcff", "pushed by the moving field"], fe: ["Iron atoms", "#c9d2d8"], po: ["Steel pot", "#b9c4cc"], dr: ["Power drill", "#cfe04a"], co: ["Copper coil", "#e08a4a", "19 turns, no moving parts"], n: ["N", "#ff4a3a"], s: ["S", "#4a86ff"], hot: ["Pot: hot", "#ff8a2a"], cool: ["Coil: not the heater", "#6fdcff"], gl: ["Glass top", "#9fd0ff"], cu: ["Current", "#8fe0ff"] });
const mono = `font:700 34px/1 M;letter-spacing:.06em;color:#dfe7ee`, big = `font:900 118px/1 D;font-stretch:112%;color:#fff;font-variant-numeric:tabular-nums`;
const card = "left:90px;top:190px;width:900px;padding:34px 0 30px;border-radius:26px;background:rgba(10,13,17,.72);border:1.5px solid rgba(255,255,255,.16);text-align:center;box-sizing:border-box";
hudEl("temp", `<div style="${card}"><div style="${mono}" id="tmk">SOUP</div><div style="${big};margin-top:14px" id="tmv"></div></div>`, { left: "0", top: "0" });
hudEl("wave", `<div style="${card}"><div style="${mono}" id="wvk">CURRENT</div><div style="${big};margin-top:12px" id="wvv"></div><svg id="wvs" width="820" height="170" viewBox="0 0 820 170" style="margin-top:14px"><line x1="0" x2="820" y1="85" y2="85" stroke="#fff" stroke-opacity=".18" stroke-width="2"/><path id="wvp" fill="none" stroke="#6fdcff" stroke-width="6" stroke-linejoin="round" stroke-linecap="round"/></svg></div>`, { left: "0", top: "0" });
const el = (id) => document.getElementById(id);
function temp(k, label, v, col = "#fff") { if (k <= 0) return; hudShow("temp", k); el("tmk").textContent = label; el("tmv").textContent = v; el("tmv").style.color = col; }
/** cycles across the panel n, phase in cycles, steady: 0 = alternating … 1 = flat line */
function wave(k, label, v, n, ph, steady = 0) { if (k <= 0) return; hudShow("wave", k); el("wvk").textContent = label; el("wvv").textContent = v; let d = ""; const N = 700; for (let i = 0; i <= N; i++) { const u = i / N, y = lerp(Math.sin(TAU * (u * n - ph)), 0.75, steady); d += (i ? "L" : "M") + (u * 820).toFixed(1) + " " + (85 - y * 66).toFixed(1); } el("wvp").setAttribute("d", d); el("wvp").setAttribute("stroke-width", n > 40 ? 2.5 : 6); }

const mv = (t, a, b, A, B, fov0 = 36, fov1 = fov0) => H.move(t, a, b, [A[0], A[1], fov0], [B[0], B[1], fov1], 0.18);
const P0 = V(0, 0, OZ);   // floor point under the pot
const o = (x, y, z) => V(x, CT + y, OZ + z);

/** the magnet under the pot, poles toward +x, held or spun; r = roll about its long axis */
function magUnder(x, y, r = 0) { mag.position.copy(o(x, y, 0)); mag.rotation.set(0, 0, 0); mag.quaternion.setFromAxisAngle(V(1, 0, 0), r).multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), Math.PI / 2)); }
function stir(t, h = 0) { const a = t * 2.6, b = POT.position.clone().add(V(Math.cos(a) * 0.045, 0.075, Math.sin(a) * 0.035)), tp = POT.position.clone().add(V(-0.055 + Math.cos(a) * 0.018, 0.325 + h, -0.055 + Math.sin(a) * 0.014)); const d = tp.clone().sub(b).normalize(); SP.visible = true; SP.position.copy(b); SP.quaternion.setFromUnitVectors(V(0, 0, -1), d); spoon.position.set(0, 0, -0.07);
  CK.fist("R", b.clone().addScaledVector(d, 0.215), d, V(0.35, -0.1, 1), V(-1, -0.5, 0), 1.3); }

const fspin = (t) => { const a = at("l6"); return TAU * 11 * Math.max(0, t - a - 0.55) * Math.min(1, (t - a) / 1.6); };
// the flipping current of l9 (slow enough to see): B(t) and its integral for the running charges
const FL = 0.55, Bs = (t) => { const s = Math.sin(TAU * FL * (t - at("l9") - 0.9)); return clamp(s * 2.2, -1, 1); };
let Bint = null; const chargeAt = (t) => { if (!Bint) { Bint = [0]; for (let i = 1; i < 6000; i++) { const x = i / 60; Bint.push(Bint[i - 1] + cur(x) / 60); } } const i = clamp(t * 60, 0, 5998), j = Math.floor(i); return lerp(Bint[j], Bint[j + 1], i - j); };
/** coil current −1…1 through the film */
const cur = (t) => { const on = fr("l7", 0.62); if (t < on) return 0; if (t < at("l9") + 0.9) return clamp((t - on) / 0.5); if (t < at("l10")) return Bs(t); return Math.sin(TAU * 1.6 * (t - at("l10"))); };

H.frame("Now you know", async (t) => {
  // ---- defaults (every frame sets everything: shards render out of order) ----
  K.visible = true; MIC.visible = false; mag.visible = tall.visible = low.visible = G.visible = SP.visible = COIL.visible = HOB.visible = S.SOCK.visible = false; POT.visible = true; S.plate.visible = false; S.plateMat.opacity = 1; S.plateMat.emissiveIntensity = 0; S.heatU.value = 0; S.heatH.value = 0.05; heatL.intensity = 0; COIL.rotation.set(0, 0, 0); COIL.position.set(0, CT + 0.0205, OZ); COIL.scale.setScalar(1);
  S.coilGeo.setDrawRange(0, Infinity); S.coilTint(0, 0); S.field(0, 0, 0); S.charges(0, 0); ed.upd(P0, 0, 0); ed2.upd(P0, 0, 0); edP.upd(P0, 0, 0); H.backdrop.visible = true; H.envK.value = 1; H.bloom.strength = 0.32; H.r.toneMappingExposure = 1.12;
  S.VEG.forEach(([g, p, r]) => { g.position.copy(p); g.rotation.copy(r); }); S.board.position.y = CT; K.position.set(0, 0, 0);
  let boil = 0, st = 0, jit = 0; const potAt = (h) => POT.position.set(0, CT + h, OZ);
  const A = (k) => at(k);

  if (t < A("l2") - 0.1) {                                            // ===== l1: wave it over a plate
    S.plate.visible = mag.visible = true; POT.visible = false; const e = A("l2"), w = smooth(clamp((t - 0.25) / 0.5)), x = 0.085 * Math.sin(TAU * 2.7 * t) * w;
    mag.position.copy(o(x - 0.01, 0.108, 0.045)); mag.rotation.set(0, 0, -x * 1.4);
    CK.stand(t, { lean: 0.36, twist: x * 0.5 }); CK.face(o(0, 0, 0.05), 0.5); CK.fist("R", mag.position.clone().add(V(0.034 * Math.sin(-mag.rotation.z), 0.034, 0)), V(Math.cos(mag.rotation.z), Math.sin(mag.rotation.z), 0), V(0, -1, 0), V(-0.9, -0.5, -0.4)); CK.rest("L");
    S.plateMat.emissiveIntensity = 0.16 * smooth(prog(t, 1.2, e));
    if (t < 2.7) mv(t, 0, 2.7, [V(0.5, 1.62, 1.05), V(0, 1.16, -0.2)], [V(0.36, 1.45, 0.78), V(0, 1.08, -0.14)], 38); else mv(t, 2.7, e, [V(0.3, 1.12, 0.34), V(0, 0.985, -0.1)], [V(0.14, 1.1, 0.3), V(0, 0.98, -0.1)], 36);
    callout("mg", t, 0.5, 2.6, mag.position, 270, 470); callout("pl", t, 1.0, 2.6, o(0.16, 0.008, 0.12), 760, 1080);
  } else if (t < A("l3") + 0.15) {                                     // ===== l2: electrons run in circles (x-ray of the plate)
    S.plate.visible = mag.visible = true; POT.visible = false; const a = A("l2") - 0.1, b = A("l3") + 0.15, sp = 1.1, x = 0.085 * Math.sin(TAU * sp * t);
    mag.position.copy(o(x, 0.108, 0.045)); mag.rotation.set(0, 0, 0); CK.stand(t, { lean: 0.36, twist: x * 0.5 }); CK.face(o(0, 0, 0.05), 0.5); CK.fist("R", mag.position.clone().add(V(0, 0.034, 0)), V(1, 0, 0), V(0, -1, 0), V(-0.9, -0.5, -0.4)); CK.rest("L");
    const k = smooth(prog(t, a + 0.7, a + 1.5)); S.plateMat.opacity = 1 - 0.55 * k; S.plateMat.emissiveIntensity = 0.16;
    for (const [q, s] of [[ed, -1], [ed2, 1]]) q.upd(V(mag.position.x + s * 0.034, CT + 0.0095, mag.position.z), s * x * 62, k);
    const zm = ease(prog(t, b - 0.55, b)); mv(t, a, b - 0.5, [V(0.2, 1.17, 0.27), V(0, 0.965, -0.1)], [V(0.1, 1.14, 0.17), V(0, 0.95, -0.095)], 36); if (zm > 0) H.look(H.cam.position.clone().lerp(o(0.02, 0.03, 0.09), zm), V(0, 0.95, -0.095).lerp(o(0, 0.0, 0.05), zm), lerp(36, 28, zm));
    callout("el", t, fr("l2", 0.42), b - 0.5, V(mag.position.x + 0.034, CT + 0.0095, mag.position.z + 0.03), 700, 1090);
  } else if (t < A("l4") - 0.1) {                                      // ===== l3: crashing into atoms = heat
    const a = A("l3") + 0.15, b = A("l4") - 0.1, u = prog(t, a, b); K.visible = false; MIC.visible = true; H.envK.value = 0.8; H.bloom.strength = 0.42; micro(t, smooth(prog(t, fr("l3", 0.4), fr("l3", 0.95))));
    H.look(V(lerp(-2.4, -0.6, u), lerp(1.5, 0.6, u), lerp(6.4, 4.7, ease(u))), V(lerp(-0.6, 0.2, u), 0, -1), 42); callout("fe", t, a + 0.35, fr("l3", 0.52), V(0.25 - 0.5 + 0.0, 1.75, 0), 300, 420); callout("el", t, a + 1.0, fr("l3", 0.55), ePos(E[3], t), 720, 1060);
    H.flash(t, a, 0.75, 5, "#ffd9b8");
  } else if (t < A("l5") - 0.1) {                                      // ===== l4: under a pot
    const a = A("l4") - 0.1, b = A("l5") - 0.1; tall.visible = mag.visible = true; potAt(0.21); const x = 0.045 * Math.sin(TAU * 2.6 * t); magUnder(-0.055 + x, 0.11); CK.stand(t, { lean: 0.3, twist: 0.1 + x * 0.6 }); CK.face(POT.position, 0.55); CK.fist("R", mag.position.clone().add(V(-0.034, 0, 0)), V(0, 1, 0), V(0, 0, -1), V(-1, -0.4, 0.1)); CK.rest("L");
    const h = smooth(prog(t, fr("l4", 0.3), b)); S.heatU.value = 0.75 * h; S.heatH.value = 0.03 + 0.03 * h; boil = 0.25 * h; st = 0.5 * h; heatL.position.copy(o(0, 0.19, 0)); heatL.intensity = 0.25 * h;
    if (t < fr("l4", 0.42)) mv(t, a, fr("l4", 0.42), [V(0.5, 1.45, 0.85), V(0, 1.14, -0.15)], [V(0.42, 1.38, 0.72), V(0, 1.12, -0.15)], 38); else mv(t, fr("l4", 0.42), b, [V(0.24, 1.09, 0.4), V(-0.02, 1.1, -0.14)], [V(0.12, 1.06, 0.36), V(-0.02, 1.1, -0.14)], 38);
    callout("po", t, a + 0.5, fr("l4", 0.42), POT.position.clone().add(V(0.12, 0.08, 0)), 800, 560);
  } else if (t < A("l6") - 0.15) {                                     // ===== l5: the arm gives up
    const a = A("l5") - 0.1, b = A("l6") - 0.15; tall.visible = mag.visible = true; potAt(0.21); const tire = smooth(prog(t, a + 0.4, fr("l5", 0.8))), f = lerp(2.4, 0.45, tire), x = lerp(0.045, 0.016, tire) * Math.sin(TAU * (2.4 * (t - a) - (2.4 - f) * 0.5 * (t - a))) ; magUnder(-0.055 + x, lerp(0.11, 0.055, tire));
    CK.stand(t, { lean: lerp(0.3, 0.46, tire), twist: 0.1 + x, side: 0.1 * tire, breathe: 1 + 1.4 * tire }); CK.face(V(lerp(0, 0.35, tire), lerp(1.1, 0.95, tire), 0.35), 0.6); CK.fist("R", mag.position.clone().add(V(-0.034, 0, 0)), V(0, 1, 0), V(0, 0, -1), V(-1, -0.6, 0.1)); CK.rest("L");
    mv(t, a, b, [V(0.42, 1.42, 1.0), V(0, 1.2, -0.2)], [V(0.32, 1.4, 0.86), V(0, 1.2, -0.2)], 38); const tv = 20 + 0.3 * prog(t, a, b); temp(win(t, a + 0.25, b - 0.05), "SOUP AFTER ALL THAT WAVING", tv.toFixed(1) + " °C", "#8fd8ff");
  } else if (t < A("l7") - 0.1) {                                      // ===== l6: a power drill does it
    const a = A("l6") - 0.15, b = A("l7") - 0.1, on = smooth(clamp((t - a - 0.7) / 0.8)); tall.visible = mag.visible = G.visible = true; potAt(0.21);
    const n = (k) => Math.sin(t * k) + 0.6 * Math.sin(t * k * 1.71 + 1); const sx = 0.0016 * on; G.position.copy(o(-0.232 + sx * n(130), 0.034 + sx * n(151), sx * n(141))); G.rotation.set(0, Math.PI / 2, 0); G.updateMatrixWorld(true);
    const ch = G.localToWorld(V(0, 0.072, 0.17)); mag.position.copy(ch).add(V(0.036, 0, 0)); mag.quaternion.setFromAxisAngle(V(1, 0, 0), fspin(t)).multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), Math.PI / 2)); shank.rotation.y = fspin(t);
    CK.stand(t, { lean: 0.26, twist: 0.05 }); CK.face(POT.position.clone().add(V(-0.1, -0.05, 0)), 0.6); C.rightOnGrip(CK.P, G, { trig: 1 }); CK.rest("L", 0.34);
    if (on > 0.02) { POT.position.x += 0.0013 * on * n(120); POT.position.y += 0.0012 * on * Math.abs(n(99)); jit = on; S.VEG.forEach(([g, p], i) => { g.position.y = p.y + 0.004 * on * Math.abs(Math.sin(t * 47 + i * 2)); g.rotation.y += t * 0.5 * on * (i % 2 ? 1 : -1); }); }
    const h = smooth(prog(t, a + 1.2, b)); S.heatU.value = 0.6 * h; S.heatH.value = 0.045; boil = 0.3 * h; st = 0.4 * h;
    const m1 = fr("l6", 0.36), m2 = fr("l6", 0.72); if (t < m1) mv(t, a, m1, [V(0.35, 1.45, 0.98), V(-0.08, 1.14, -0.15)], [V(0.25, 1.38, 0.82), V(-0.08, 1.1, -0.15)], 38); else if (t < m2) mv(t, m1, m2, [V(0.02, 1.1, 0.34), V(-0.11, 1.05, -0.14)], [V(-0.03, 1.08, 0.28), V(-0.1, 1.045, -0.14)], 40); else mv(t, m2, b, [V(0.55, 1.35, 0.75), V(0.12, 1.08, -0.1)], [V(0.4, 1.4, 0.95), V(0.0, 1.16, -0.15)], 38);
    H.cam.position.x += 0.0018 * on * n(83); H.cam.position.y += 0.0018 * on * n(97); callout("dr", t, a + 0.3, m1 - 0.1, G.localToWorld(V(0, 0.07, 0.02)), 260, 1080);
    if (on > 0.3) { H.trail.enabled = true; H.trail.uniforms.damp.value = 0.6; H.trailSteps = 4; H.trailDt = 1 / 150; }
  } else if (t < A("l9") - 0.05) {                                     // ===== l7 + l8: a flat coil; a steady magnet heats nothing
    const a = A("l7") - 0.1, m = A("l8") - 0.1, b = A("l9") - 0.05; COIL.visible = true; const i = cur(t), k = smooth(clamp(i)); potAt(0.045); POT.visible = low.visible = t >= m;
    CK.stand(t, { lean: t < m ? 0.16 : 0.24 }); CK.face(o(0, 0.05, 0), 0.6); if (t < m) CK.rest("R"); CK.rest("L");
    if (t < m) { const g = ease(prog(t, fr("l7", 0.22), fr("l7", 0.56))); S.coilGeo.setDrawRange(0, Math.floor(S.coilN * Math.max(0.002, 1 - 0) * g / 3) * 3); COIL.visible = g > 0.01; S.charges(chargeAt(t) * 0.05, k); S.coilTint(1, k * 0.55); S.field(1, k, t * 0.35);
      mv(t, a, m, [V(0.34, 1.42, 0.62), V(0, 0.96, -0.12)], [V(0.12, 1.32, 0.38), V(0, 0.95, -0.13)], 38, 40); callout("co", t, fr("l7", 0.34), fr("l7", 0.62), o(0.06, 0.02, 0.05), 640, 1090); callout("cu", t, fr("l7", 0.62), fr("l7", 0.8), o(0.12, 0.004, 0.04), 780, 1080);
      callout("n", t, fr("l7", 0.8), m, o(0, 0.13, 0), 540, 420); }
    else { S.charges(chargeAt(t) * 0.05, 1); S.coilTint(1, 0.55); S.field(1, 0.9, 0.2); const q = prog(t, m, b);   // field frozen
      // he checks the pot: a flat hand above the soup
      CK.hand("R", POT.position.clone().add(V(-0.07, 0.235 + 0.01 * Math.sin(t * 2), -0.1)), V(0.35, -0.12, 1), V(0, -1, 0), V(-1, -0.4, -0.2), 0.12);
      mv(t, m, b, [V(0.42, 1.26, 0.72), V(0, 1.07, -0.15)], [V(0.34, 1.22, 0.62), V(0, 1.06, -0.15)], 38); wave(win(t, m + 0.2, b), "STEADY CURRENT", "NO HEAT", 1, 0, 1); }
  } else if (t < A("l10") - 0.05) {                                    // ===== l9: flip the current
    const a = A("l9") - 0.05, b = A("l10") - 0.05, B = Bs(t), sw = t < A("l9") + 0.9 ? 1 : B; COIL.visible = low.visible = true; potAt(0.045); S.charges(chargeAt(t) * 0.05, 1); S.coilTint(sw, 0.8); S.field(sw, 1, chargeAt(t) * 0.35);
    const h = smooth(prog(t, a + 1.4, b)); S.heatU.value = 0.65 * h; S.heatH.value = 0.022 + 0.02 * h; edP.upd(o(0, 0.043, 0), -chargeAt(t) * 3, h > 0 ? 1 : 0); boil = 0.15 * h; st = 0.25 * h; CK.stand(t, { lean: 0.22 }); CK.face(o(0, 0.05, 0), 0.6); CK.rest("L"); CK.rest("R");
    mv(t, a, b, [V(0.36, 1.02, 0.5), V(0, 0.99, -0.14)], [V(-0.12, 1.0, 0.48), V(0, 0.985, -0.14)], 36); const N = sw >= 0; callout("n", t, a + 0.9, b, o(0.0, N ? 0.028 : 0.005, 0.1), 250, N ? 1010 : 1100); callout("s", t, a + 0.9, b, o(0.03, N ? 0.005 : 0.028, 0.1), 830, N ? 1100 : 1010);
    wave(win(t, a + 0.7, b), "CURRENT", sw >= 0 ? "THIS WAY" : "THAT WAY", 2.4, FL * (t - a) * 1.0);
  } else if (t < A("l11") - 0.1) {                                     // ===== l10: wall power, and the buzz
    const a = A("l10") - 0.05, m = fr("l10", 0.55), b = A("l11") - 0.1;
    if (t < m) { S.SOCK.visible = true; POT.visible = false; CK.stand(t); CK.P.root.visible = false; const c = S.SOCK.position; mv(t, a, m, [c.clone().add(V(0.2, 0.06, 0.4)), c.clone().add(V(0, 0.035, 0))], [c.clone().add(V(0.1, 0.03, 0.27)), c.clone().add(V(0, 0.018, 0))], 34); wave(win(t, a + 0.15, m), "WALL POWER", "50–60 Hz", 3, t * 1.6); }
    else { COIL.visible = low.visible = true; potAt(0.045); const n = (k) => Math.sin(t * k), q = Math.min(1, (t - m) / 0.4); POT.position.x += 0.0011 * n(207) * q; POT.position.y += 0.0009 * Math.abs(n(188)) * q; jit = q; S.VEG.forEach(([g, p], i) => { g.position.y = p.y + 0.003 * q * Math.abs(Math.sin(t * 60 + i * 2)); });
      const c = cur(t); S.coilTint(c, 0.8); S.field(c, 0.8, chargeAt(t) * 0.3); S.charges(chargeAt(t) * 0.05, 1); S.heatU.value = 0.6; S.heatH.value = 0.04; boil = 0.35; st = 0.4;
      CK.stand(t, { lean: 0.12, side: 0.05 * Math.sin(t * 5) }); CK.face(V(0.1, 1.35, 1), 0.8); const hd = CK.P.wpos("Bip01 Head"); for (const [sd, s] of [["R", -1], ["L", 1]]) CK.hand(sd, hd.clone().add(V(s * 0.115, 0.0, 0.055)), V(-s * 0.12, 0.92, -0.42), V(-s, -0.05, 0), V(s * 1, -0.5, 0.35), 0.18);
      mv(t, m, b, [V(0.32, 1.5, 1.12), V(0, 1.3, -0.2)], [V(0.24, 1.48, 0.98), V(0, 1.3, -0.2)], 38); H.cam.position.x += 0.0012 * n(190) * q; H.cam.position.y += 0.0012 * n(171) * q; }
  } else if (t < A("l12") - 0.1) {                                     // ===== l11: speed it up past hearing
    const a = A("l11") - 0.1, b = A("l12") - 0.1, u = ease(prog(t, a + 0.5, fr("l11", 0.6))), hz = 50 * (24000 / 50) ** u; COIL.visible = low.visible = true; potAt(0.045); const vis = lerp(1.6, 7, u), c = Math.sin(TAU * vis * (t - a)); const q = 1 - smooth(prog(u, 0.55, 0.9)); POT.position.x += 0.001 * Math.sin(t * 207) * q; jit = q;
    S.coilTint(c, lerp(0.8, 0.5, u)); S.field(c, 1, t * 0.2); S.heatU.value = lerp(0.6, 0.95, u); S.heatH.value = lerp(0.04, 0.05, u); boil = lerp(0.35, 0.8, u); st = lerp(0.4, 0.8, u); edP.upd(o(0, 0.043, 0), Math.sin(TAU * vis * (t - a)) * 1.2, 1); heatL.position.copy(o(0, 0.03, 0.16)); heatL.intensity = 0.12 * u;
    CK.stand(t, { lean: 0.2 }); CK.face(o(0, 0.1, 0), 0.6); CK.rest("L"); CK.rest("R"); mv(t, a, b, [V(0.3, 1.1, 0.52), V(0, 1.0, -0.14)], [V(0.05, 1.06, 0.44), V(0, 0.995, -0.14)], 37);
    wave(win(t, a + 0.1, b), hz > 20000 ? "TOO HIGH TO HEAR" : "TIMES A SECOND", Math.round(hz < 1000 ? hz : Math.round(hz / 100) * 100).toLocaleString("en-US"), lerp(3, 90, u ** 1.6), t * lerp(1.6, 4, u));
  } else if (t < A("l13") - 0.1) {                                     // ===== l12: silence; the pot is the heater
    const a = A("l12") - 0.1, b = A("l13") - 0.1; COIL.visible = low.visible = true; potAt(0.045); S.heatU.value = 1; S.heatH.value = 0.055; boil = 1; st = 1; edP.upd(o(0, 0.043, 0), t * 9, 1); heatL.position.copy(o(0, 0.03, 0.16)); heatL.intensity = 0.16; S.field(Math.sin(t * 40), 0.35, t * 0.2);
    CK.stand(t, { lean: 0.22 }); CK.face(POT.position.clone().add(V(0, 0.12, 0)), 0.55); CK.rest("L"); stir(t); const m = fr("l12", 0.3); if (t < m) mv(t, a, m, [V(0.34, 1.5, 0.85), V(0, 1.18, -0.18)], [V(0.3, 1.46, 0.76), V(0, 1.16, -0.18)], 38); else mv(t, m, b, [V(0.26, 0.985, 0.42), V(0, 0.985, -0.14)], [V(0.1, 0.975, 0.36), V(0, 0.985, -0.14)], 36);
    callout("cool", t, fr("l12", 0.42), b, o(0.04, 0.02, 0.09), 640, 1110); callout("hot", t, fr("l12", 0.6), b, o(-0.06, 0.07, 0.105), 260, 420);
  } else {                                                             // ===== l13 + end: glass on top = the cooker
    const a = A("l13") - 0.1, s1 = ease(prog(t, a + 0.35, a + 1.5)), drop = ease(prog(t, a + 1.45, a + 2.0)); HOB.visible = true; COIL.visible = s1 < 1 || t < a + 2.6; const { b, g, p } = HOB.userData; const fade = smooth(prog(t, a + 1.9, a + 2.6));
    b.visible = p.visible = fade > 0.02 ? true : false; HOB.position.set(0, CT, OZ); g.position.set((1 - s1) * 0.62, 0.046, 0.03); p.material.opacity = fade; b.position.y = 0.02 - (1 - fade) * 0.05; S.hobGlass.opacity = lerp(0.42, 1, fade); COIL.position.y = CT + 0.0205 + 0.012 * s1;
    potAt(lerp(lerp(0.045, 0.17, ease(prog(t, a, a + 0.45))), 0.0495, drop)); low.visible = t < a + 0.25; const k = drop; S.heatU.value = lerp(0.55, 0.9, k); S.heatH.value = 0.035; boil = lerp(0.5, 1, k); st = lerp(0.6, 1, k); heatL.position.copy(o(0, 0.1, 0.16)); heatL.intensity = 0.1 * k;
    CK.stand(t, { lean: 0.22 }); CK.face(POT.position.clone().add(V(0, 0.12, 0)), 0.5);
    if (t < a + 2.0) { for (const [sd, s] of [["R", -1], ["L", 1]]) CK.fist(sd, POT.position.clone().add(V(s * 0.16, 0.111, 0)), V(0, 0, 1), V(-s * 0.2, -1, 0), V(s, -0.4, 0), 1.35); } else { CK.rest("L", 0.33); stir(t); }
    if (t < a + 2.1) mv(t, a, a + 2.1, [V(0.4, 1.24, 0.66), V(0.03, 1.03, -0.12)], [V(0.36, 1.22, 0.6), V(0, 1.03, -0.12)], 38); else mv(t, a + 2.1, end("l13") + 1.0, [V(0.42, 1.42, 0.86), V(0, 1.12, -0.16)], [V(0.2, 1.46, 0.98), V(0, 1.18, -0.18)], 38);
    callout("gl", t, a + 0.7, a + 1.9, o(g.position.x + 0.12, 0.05, 0.2), 780, 1090);
  }
  S.boil(t, boil, jit); S.steam(t, st);
  if (t > at("end") - 0.05) H.look(H.cam.position, H.cam.getWorldDirection(V()).add(H.cam.position), H.cam.fov);
});
await Promise.all([...S.WAIT, ...HTEXP]); await H.ready();
