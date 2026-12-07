// YOU: a home at night (x = 3400). A man on his sofa gets the alert; the phone close-up shows the January 2018 Hawaii text
// (quoted); then the house in cutaway: a family in the middle of the basement, away from windows; fallout drifting down
// outside while walls + earth stop most of it (diagram arrows). Rocketbox avatars (MIT) + mocap; generic people.
import { THREE, H, RoundedBoxGeometry } from "./kit/hd.js";
import { loadAvatar, HTEXP } from "./kit/humans.js";
import { GLTFLoader } from "./kit/lib/jsm/loaders/GLTFLoader.js";
import { face, EXPR, mix } from "./face.js";
const { V, clamp, smooth, lerp, prog, at, look } = H;
const TAU = Math.PI * 2;
const HOME = new THREE.Group(); HOME.position.set(3400, 0, 0); HOME.visible = false; H.scene.add(HOME);
const texL = new THREE.TextureLoader();
const PHT = (n, k, rep = 1, srgb = false, res = "1k") => { const t = texL.load(`kit/ph/${n}/${n}_${k}_${res}.jpg`); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep, rep); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
const pbr = (n, rep, extra = {}, res = "1k") => new THREE.MeshStandardMaterial({ map: PHT(n, "diff", rep, true, res), normalMap: PHT(n, "nor_gl", rep, false, res), roughnessMap: PHT(n, "rough", rep, false, res), ...extra });
const box = (w, h, d, m) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.castShadow = b.receiveShadow = true; return b; };
const W = (x, y, z) => V(3400 + x, y, z);

// ---------------------------------------------------------------- the house: ground floor living room + basement, cut open
const wallM = pbr("painted_plaster_wall", 2, { color: 0xd8cfc0 }), cutM = new THREE.MeshStandardMaterial({ color: 0x6a645a, roughness: 1 });
const conc = pbr("concrete_wall_008", 2, { color: 0x9a968c }), wood = pbr("wood_floor", 3, { color: 0x9a7a60 }, "2k"), soil = pbr("brown_mud_dry", 3, { color: 0x6a5a48 });
{ // ground floor (y 0..2.7), basement (y -2.6..0), soil around the basement, lawn
  const f1 = box(9, 0.2, 7, wood); f1.position.set(0, -0.1, 0); HOME.add(f1);
  const bf = box(9, 0.2, 7, conc); bf.position.set(0, -2.7, 0); HOME.add(bf);
  for (const [x, z, w, d] of [[0, -3.5, 9, 0.25], [-4.5, 0, 0.25, 7], [4.5, 0, 0.25, 7]]) { const g1 = box(w, 2.7, d, wallM); g1.position.set(x, 1.35, z); HOME.add(g1); const g2 = box(w, 2.6, d, conc); g2.position.set(x, -1.3, z); HOME.add(g2); }
  const roofM = new THREE.MeshStandardMaterial({ color: 0x3a3430, roughness: 0.8 }); for (const s of [-1, 1]) { const r = box(9.6, 0.18, 4.4, roofM); r.position.set(0, 3.9, s * 1.9 - 0.5); r.rotation.x = s * 0.55; HOME.add(r); }
  const ceil = box(9, 0.15, 7, wallM); ceil.position.set(0, 2.75, 0); HOME.add(ceil);
  const soilB = box(30, 2.8, 20, soil); soilB.position.set(0, -1.45, -13.7); HOME.add(soilB);
  for (const s of [-1, 1]) { const sb = box(10, 2.8, 20, soil); sb.position.set(s * 9.75, -1.45, -1.3); HOME.add(sb); }
  const lawn = box(60, 0.1, 40, new THREE.MeshStandardMaterial({ map: PHT("aerial_grass_rock", "diff", 12, true, "2k"), normalMap: PHT("aerial_grass_rock", "nor_gl", 12, false, "2k"), color: 0x8a9a7a, roughness: 0.95 })); lawn.position.set(0, -0.05, -24); HOME.add(lawn);
  // window in the back wall of the living room (the cut faces the camera at +z), lit night outside
  const win = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.3), new THREE.MeshBasicMaterial({ color: 0x18263c })); win.position.set(1.8, 1.6, -3.36); HOME.add(win);
  // stairs down to the basement
  for (let i = 0; i < 12; i++) { const st = box(1.0, 0.2, 0.28, wood); st.position.set(-3.7, -0.15 - i * 0.215, -2.9 + i * 0.27); HOME.add(st); }
  // sofa, lamp, TV in the living room; shelves, water, a radio, blankets in the basement
  // (sofa, TV, tables, frames, lamp, plant: Poly Haven CC0 models, loaded in load())
  for (let i = 0; i < 8; i++) { const jug = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.3, 16), new THREE.MeshPhysicalMaterial({ color: 0xbfe0ff, roughness: 0.1, transmission: 0.6, thickness: 0.1 })); jug.position.set(2.2 + (i % 4) * 0.27, -1.83 + Math.floor(i / 4) * 0.6, -3.05); HOME.add(jug); }
  const rug = box(2.6, 0.03, 2.0, new THREE.MeshStandardMaterial({ color: 0x7a3a30, roughness: 1 })); rug.position.set(0.3, -2.58, -0.6); HOME.add(rug);
  const bulbB = new THREE.PointLight(0xffd0a0, 2.2, 9, 1.6); bulbB.position.set(0.2, -0.25, -1.2); HOME.add(bulbB); HOME.userData.bulbB = bulbB;
  const lampL = new THREE.PointLight(0xffc890, 3, 8, 1.8); lampL.position.set(-3.2, 1.9, -1.0); HOME.add(lampL); HOME.userData.lampL = lampL;
  const moon = new THREE.DirectionalLight(0x9fb8ff, 0.6); moon.position.set(3430, 20, -20); moon.target.position.set(3400, 0, 0); HOME.add(moon); }
// the phone (generic, no brand) with a canvas screen
const PW = 0.072, PHh = 0.15, PD = 0.008;
export const PHONE = new THREE.Group(); H.scene.add(PHONE);
const phoneT = H.canvasTex(720, 1500, () => {});
{ const fr = new THREE.Mesh(new RoundedBoxGeometry(PW, PHh, PD, 4, 0.009), new THREE.MeshPhysicalMaterial({ color: 0x2a2e36, metalness: 0.9, roughness: 0.25, clearcoat: 0.6 })); PHONE.add(fr);
  const sc = new THREE.Mesh(new THREE.PlaneGeometry(PW - 0.005, PHh - 0.005), new THREE.MeshBasicMaterial({ map: phoneT, toneMapped: false })); sc.position.z = PD / 2 + 0.0002; PHONE.add(sc);
  const glow = new THREE.PointLight(0xcfe0ff, 0, 0.8, 2); glow.position.z = 0.18; PHONE.add(glow); PHONE.userData.glow = glow; }
function drawPhone(k, alert) { const { c, g } = phoneT.userData; const w = c.width, h = c.height; g.fillStyle = "#0b0f18"; g.fillRect(0, 0, w, h);
  const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, "#1b2a44"); gr.addColorStop(1, "#0b0f18"); g.fillStyle = gr; g.fillRect(0, 0, w, h);
  g.fillStyle = "#fff"; g.font = "300 190px sans-serif"; g.textAlign = "center"; g.fillText("8:07", w / 2, 330); g.font = "500 44px sans-serif"; g.fillText("Saturday, January 13", w / 2, 410);
  if (alert > 0) { g.globalAlpha = alert; const y = 520; g.fillStyle = "rgba(240,240,245,.96)"; roundRect(g, 40, y, w - 80, 560, 44); g.fill();
    g.fillStyle = "#c0201a"; g.font = "800 40px sans-serif"; g.textAlign = "left"; g.fillText("⚠ Emergency Alert", 80, y + 80);
    g.fillStyle = "#111"; const L = ["BALLISTIC MISSILE THREAT", "INBOUND TO HAWAII. SEEK", "IMMEDIATE SHELTER. THIS", "IS NOT A DRILL."];
    let fs = 46; g.font = `700 ${fs}px sans-serif`; const mw = Math.max(...L.map((s) => g.measureText(s).width)); fs = Math.floor(fs * Math.min(1, (w - 170) / mw)); g.font = `700 ${fs}px sans-serif`;   // fit the card
    L.forEach((s, i) => g.fillText(s, 80, y + 170 + i * 70));
    g.fillStyle = "#666"; g.font = "500 34px sans-serif"; g.fillText("now", w - 160, y + 80); g.globalAlpha = 1; }
  phoneT.needsUpdate = true; }
function roundRect(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
// fallout: grey ash falling outside the house (stops at the ground and on the roof)
const ASH = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.035, 0), new THREE.MeshStandardMaterial({ color: 0xd8d2c8, roughness: 1, emissive: 0x302c28 }), 2500); ASH.frustumCulled = false; HOME.add(ASH);
const ASHP = Array.from({ length: 2500 }, (_, i) => { const r = (n) => ((Math.sin(i * 12.9898 + n * 78.233) * 43758.5453) % 1 + 1) % 1; return [(r(1) - 0.5) * 26, r(2) * 12, -3.6 - r(3) * 16 + (r(4) < 0.35 ? 13 : 0), 0.25 + r(5) * 0.35, r(6) * TAU]; });
// "walls block it": radiation arrows (red) that stop at the walls / earth, drawn as glowing lines
const ARR = new THREE.Group(); HOME.add(ARR);
const arrM = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xff5a3a).multiplyScalar(1.6), transparent: true, toneMapped: false, depthTest: false });
for (let i = 0; i < 9; i++) { const len = i < 6 ? 2.2 : 1.2; const a = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, len, 8), arrM); const x = -4 + i; a.position.set(x * 1.0 + 0.5, 3.6 + (i < 6 ? 0 : -1.5), -4.6 + (i % 3) * 0.3); a.rotation.z = 0.5; a.renderOrder = 20; ARR.add(a); }
const CAST = {};
// a Poly Haven model, scaled so its largest side (or its height with byH) is `size`, sitting on y, turned by yaw
async function prop(id, size, x, y, z, yaw = 0, byH = false) {
  const g = (await new GLTFLoader().loadAsync(`kit/ph/${id}/${id}_1k.gltf`)).scene; g.traverse((o) => { if (o.isMesh) o.castShadow = o.receiveShadow = true; });
  const bb = new THREE.Box3().setFromObject(g), sz = bb.getSize(V()); const s = size / (byH ? sz.y : Math.max(sz.x, sz.y, sz.z)); g.scale.setScalar(s);
  const c = bb.getCenter(V()); const wrap = new THREE.Group(); g.position.set(-c.x * s, -bb.min.y * s, -c.z * s); wrap.add(g); wrap.position.set(x, y, z); wrap.rotation.y = yaw; HOME.add(wrap); return wrap; }
export async function load() {
  await Promise.all([prop("sofa_02", 2.2, -0.6, 0, 0.55), prop("modern_coffee_table_01", 1.1, -0.6, 0, 1.75), prop("side_table_01", 0.6, -0.6, 0, 3.05, Math.PI, true),
    prop("Television_01", 0.72, -0.6, 0.6, 3.05, Math.PI), prop("hanging_picture_frame_01", 0.9, -2.2, 1.2, -3.33, 0, true), prop("hanging_picture_frame_01", 0.7, -0.6, 1.35, -3.33, 0, true),
    prop("modern_ceiling_lamp_01", 0.5, 0.3, 2.2, 0.8, 0, true), prop("potted_plant_01", 1.2, 3.7, 0, -2.9, 0, true), prop("ArmChair_01", 1.0, 2.9, 0, 0.6, -0.9, true),
    prop("steel_frame_shelves_01", 1.9, 2.6, -2.6, -3.05, 0, true), prop("wooden_crate_01", 0.5, -2.6, -2.6, -2.8, 0.3, true), prop("lightbulb_01", 0.14, 0.2, -0.32, -1.2, 0, true).then((b) => b.rotation.x = Math.PI)]);
  const mk = async (id, dir) => { const P = await loadAvatar(dir, { name: id }); H.scene.add(P.root); P.root.visible = false; CAST[id] = P; return P; };
  const M = await mk("man", "rb-hoodie"), F = await mk("mom", "rb-mother"), K = await mk("kid", "rb-child");
  const RB = (P, n) => P.clip("rocketbox/" + n);
  for (const P of [M]) P.cl = { idle: await RB(P, "m_idle_breathe_01"), nerv: await RB(P, "m_idle_nervous_01"), crouch: await RB(P, "m_crouch_idle"), look: await RB(P, "m_idle_look_around_01") };
  F.cl = { idle: await RB(F, "f_idle_breathe_01"), nerv: await RB(F, "f_idle_nervous_01"), crouch: await RB(F, "f_crouch_idle") };
  K.cl = { idle: await RB(K, "m_idle_breathe_01"), nerv: await RB(K, "m_idle_nervous_01"), crouch: await RB(K, "m_crouch_idle") };
  await Promise.all(HTEXP);
}
const blinkAt = (t, seed) => { const per = 2.9 + (seed % 5) * 0.53, ph = ((t + seed * 1.7) % per) / per; return ph < 0.045 ? Math.sin(ph / 0.045 * Math.PI) : 0; };
const alive = (P, t, seed, ex) => { const i = Math.floor((t + seed) / 1.2); face(P, { ...ex, blink: blinkAt(t, seed), lookX: (ex.lookX || 0) + Math.sin(i * 12.98 + seed) * 0.2, lookY: (ex.lookY || 0) + Math.sin(i * 78.2) * 0.12 }); };
export function reset() { HOME.visible = false; PHONE.visible = false; for (const P of Object.values(CAST)) P.root.visible = false; ASH.visible = false; ARR.visible = false; }
function lights() { H.backdrop.visible = false; H.floor.visible = false; H.key.intensity = 0.3; H.key.color.set(0x9fb8ff); H.key.position.set(3410, 14, 12); H.key.target.position.set(3400, 0, 0); H.hemi.intensity = 0.18; H.rimA.intensity = 0.15; H.rimB.intensity = 0; H.key.castShadow = true; }
function place(P, x, y, z, yaw) { P.root.visible = true; P.root.position.copy(W(x, y, z)); P.root.rotation.set(0, yaw, 0); }
// the man on the sofa edge (standing-idle mocap, legs folded by IK onto the seat would fight the clip → he stands by the sofa)
function man(t, ex, phoneUp = 1) { const M = CAST.man; place(M, 0.4, 0, 1.3, 0.25); M.play([[M.cl.idle, t, 1 - ex.nerv], [M.cl.nerv, t, ex.nerv + 1e-3]]);
  // phone in the right hand, raised in front of the chest; the head looks down at it
  const tgt = M.root.localToWorld(V(-0.06, 1.18, 0.32)); M.ik("R", "arm", tgt, V(-0.6, -0.6, -0.3)); M.root.updateMatrixWorld(true);
  const hand = M.wpos("Bip01 R Hand"); PHONE.visible = true; PHONE.position.copy(hand).add(V(0.02, 0.06, 0.03).applyQuaternion(M.root.quaternion)); PHONE.quaternion.copy(M.root.quaternion); PHONE.rotateY(Math.PI); PHONE.rotateX(-0.75);   // screen faces his eyes
  const hb = M.bones["Bip01 Head"]; hb.rotateZ(0.3 * phoneUp); M.root.updateMatrixWorld(true); alive(M, t, 9, ex.face); return M; }
export function phoneIdle(t, a, b) { HOME.visible = true; lights(); drawPhone(1, 0); PHONE.userData.glow.intensity = 0.01;
  const M = man(t, { nerv: 0, face: { lookY: 0.6 } }); const hp = M.wpos("Bip01 Head"), k = prog(t, a, b);
  look(W(lerp(1.9, 1.5, k), 1.55, lerp(3.4, 2.9, k)), hp.clone().add(V(0, -0.15, 0)), 36);
  H.bokeh.enabled = true; H.bokeh.uniforms.focus.value = H.cam.position.distanceTo(hp); H.bokeh.uniforms.aperture.value = 0.002; H.bokeh.uniforms.maxblur.value = 0.008; }
export function alert(t, a, b) { HOME.visible = true; lights(); const ak = clamp((t - a - 0.3) / 0.25); drawPhone(1, ak); PHONE.userData.glow.intensity = 0.01 + 0.012 * ak;   // no blown-out sleeve in the close-up
  const shock = smooth(prog(t, a + 0.5, a + 1.2)), calm = smooth(prog(t, at("y3"), at("y3") + 1.5));
  const M = man(t, { nerv: shock * (1 - calm) * 0.3, face: mix(mix({ lookY: 0.6 }, { ...EXPR.shock, lookY: 0.5, jaw: 0.35 }, shock), { browIn: 0.6, smile: -0.3, lookY: 0.4 }, calm) });
  const k = prog(t, a, b);
  if (t < at("y3")) { // close on the phone, then on his face
    const n = V(0, 0, 1).applyQuaternion(PHONE.quaternion), p = PHONE.position.clone().add(V(0, 0.022, 0).applyQuaternion(PHONE.quaternion)); const fk = t > a + 3.4 ? 1 : 0;   // a hard cut phone → face (a move between them passes through his arm)
    const hp = M.wpos("Bip01 Head"); const camP = p.clone().addScaledVector(n, 0.22).add(V(0, 0.02, 0)).lerp(hp.clone().add(V(0.15, 0.02, 0.6).applyQuaternion(M.root.quaternion)), fk);
    look(camP, p.clone().lerp(hp, fk), lerp(24, 30, fk)); H.bokeh.enabled = true; H.bokeh.uniforms.focus.value = camP.distanceTo(p.clone().lerp(hp, fk)); H.bokeh.uniforms.aperture.value = 0.012; H.bokeh.uniforms.maxblur.value = 0.012;
  } else { look(W(1.9, 1.55, 3.2), M.wpos("Bip01 Head"), 34); H.bokeh.enabled = true; H.bokeh.uniforms.focus.value = H.cam.position.distanceTo(M.wpos("Bip01 Head")); H.bokeh.uniforms.aperture.value = 0.002; H.bokeh.uniforms.maxblur.value = 0.008;
    big38(t); } }
H.hudEl("min38", `<div style="text-align:center"><div style="font:850 140px/1 D;color:#fff;text-shadow:0 8px 40px rgba(0,0,0,.8)">38 MIN</div><div style="font:700 26px/1.5 M;color:#ff9a8a;letter-spacing:.3em">UNTIL THE CORRECTION</div></div>`, { left: "1080px", top: "380px" });
function big38(t) { const k = clamp((t - at("y3") - 0.6) / 0.4) * clamp((at("y4") - 0.3 - t) / 0.3); H.hudShow("min38", k); }
// y4–y5: the house in cutaway; the family in the middle of the basement, away from the windows
export function shelter(t, a, b) { HOME.visible = true; lights(); H.key.intensity = 0.55; HOME.userData.lampL.intensity = 0.8;
  const M = CAST.man, F = CAST.mom, K = CAST.kid;
  place(M, 0.9, -2.6, -0.3, Math.PI * 0.85); M.play([[M.cl.idle, t, 0.6], [M.cl.nerv, t, 0.4]]); alive(M, t, 9, { browIn: 0.6, smile: -0.2 });
  place(F, -0.2, -2.6, -0.9, Math.PI * 0.1); F.play([[F.cl.crouch, t, 1]]); alive(F, t, 3, EXPR.worry);
  place(K, 0.3, -2.6, -1.3, Math.PI * 0.2); K.play([[K.cl.crouch, t, 1]]);
  const k = smooth(prog(t, a, b)); look(W(lerp(5.5, 2.6, k), lerp(1.4, -1.0, k), lerp(9.5, 4.6, k)), W(0.3, lerp(-0.6, -1.7, k), -0.8), 34);
  steps(t, a, b); }
H.hudEl("steps", `<div style="display:flex;flex-direction:column;gap:18px">${["GET INSIDE", "STAY INSIDE", "STAY TUNED"].map((s, i) => `<div id="st${i}" style="font:850 64px/1 D;color:#fff;text-shadow:0 6px 30px rgba(0,0,0,.8);opacity:0"><span style="color:#6fffb0">${i + 1}</span> ${s}</div>`).join("")}
  <div id="st3" style="font:700 28px/1.5 M;color:#cfe6ff;letter-spacing:.12em;opacity:0;margin-top:8px">BASEMENT OR CENTRE OF A BIG BUILDING<br>AWAY FROM WINDOWS · AT LEAST 24 HOURS</div></div>`, { left: "96px", top: "300px" });
function steps(t, a, b) { H.hudShow("steps", Math.min(1, clamp((b - t) / 0.4))); const t0 = at("y4"); [1.6, 2.6, 3.6].forEach((d, i) => (H.$("st" + i).style.opacity = clamp((t - t0 - d) / 0.3)));
  H.$("st3").style.opacity = clamp((t - at("y5") - 0.5) / 0.4); }
// y6: outside, fallout drifting down; red arrows stop at roof, walls and earth; inside, the family is safe in the middle
export function fallout(t, a, b) { shelter(t, a - 20, b); H.hudShow("steps", 0); ASH.visible = true; ARR.visible = true;
  const M4 = new THREE.Matrix4(), q = new THREE.Quaternion(); ASHP.forEach(([x, y0, z, v, ph], i) => { const y = 12 - ((12 - y0 + (t - a) * v) % 12.5); M4.compose(V(x + Math.sin(t * 0.7 + ph) * 0.3, Math.max(0.01, y), z), q, V(1, 1, 1)); ASH.setMatrixAt(i, M4); }); ASH.instanceMatrix.needsUpdate = true;
  arrM.opacity = 0.5 + 0.4 * Math.sin(t * 5);
  const k = smooth(prog(t, a, b)); look(W(lerp(9, 7, k), lerp(3.5, 2.2, k), lerp(13, 11, k)), W(0, -0.2, -1.5), 36); }
