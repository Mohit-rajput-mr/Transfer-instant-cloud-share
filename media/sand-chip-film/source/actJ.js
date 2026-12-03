// ACT J–K — a whole computer, everywhere, and what the switches add up to (lines j1–k4).
// j1: on the same board an input (a camera module) and an output (a screen showing this film) join the core.
// j2: a supercomputer hall, then the phone you're watching on. k2–k3: a dot-matrix of meaningless bits becomes a face
// and a voice, then the signal arcs across the globe. (The face is a stylised dot-matrix portrait — no real person.)
// Set J at y = -400; the board parts are added to act F's floor plan.
import { THREE, H, RoundedBoxGeometry } from "./kit/hd.js";
import { G, R, tex } from "./common.js";
import { wire, label, lightLine, floorTex } from "./circuit.js";
import { FPX } from "./actF.js";
import { ACT_B } from "./actB.js";
const { V, clamp, ease, smooth, out, lerp, win, prog, at, end, look, hudEl, hudShow } = H;
const { FP, O } = FPX;
const WF = (x, y, z) => V(1700 + x, y, z).add(O);
const J = G("J"); const OJ = V(0, -400, 0); J.position.copy(OJ);
const WJ = (x, y, z) => V(x, y, z).add(OJ);

// ------------------------------------------------ j1: camera module (input) and a screen (output) on the board
const IO = new THREE.Group(); FP.add(IO);
const camMod = new THREE.Group(); camMod.position.set(10, 0, 96); IO.add(camMod);
{ const dark = new THREE.MeshPhysicalMaterial({ color: 0x1b2028, metalness: 0.8, roughness: 0.3, clearcoat: 0.6 }), steel = new THREE.MeshPhysicalMaterial({ color: 0x9aa1aa, metalness: 1, roughness: 0.2 });
  const b = new THREE.Mesh(new RoundedBoxGeometry(34, 5, 34, 3, 1.2), dark); b.position.y = 2.5; b.castShadow = true; camMod.add(b);
  const r1 = new THREE.Mesh(new THREE.CylinderGeometry(12, 12.5, 5, 64), steel); r1.position.y = 7; r1.castShadow = true; camMod.add(r1);
  const r2 = new THREE.Mesh(new THREE.CylinderGeometry(9.5, 10, 4, 64), dark); r2.position.y = 10.5; camMod.add(r2);
  const lens = new THREE.Mesh(new THREE.SphereGeometry(8.2, 64, 32, 0, Math.PI * 2, 0, Math.PI * 0.32), new THREE.MeshPhysicalMaterial({ color: 0x05070c, roughness: 0.02, metalness: 0.1, clearcoat: 1, iridescence: 0.9, iridescenceIOR: 1.6, iridescenceThicknessRange: [180, 600] }));
  lens.position.y = 5.6; camMod.add(lens); }
const scr = new THREE.Group(); scr.position.set(40, 0, -150); IO.add(scr);
const scrFrame = new THREE.Mesh(new RoundedBoxGeometry(66, 118, 3, 4, 3), new THREE.MeshPhysicalMaterial({ color: 0x1b2028, metalness: 0.8, roughness: 0.3 })); scr.add(scrFrame);
const scrFace = new THREE.Mesh(new THREE.PlaneGeometry(61, 113), new THREE.MeshBasicMaterial({ map: ACT_B.screenRT.texture, toneMapped: false })); scrFace.position.z = 1.6; scr.add(scrFace);
scr.rotation.x = -0.35; scr.position.y = 58;
const inTag = label(IO, V(10, 24, 122), { w: 768, size: 30, font: "900 110px D" }), outTag = label(IO, V(40, 128, -150), { w: 768, size: 30, font: "900 110px D" });
const wIn = wire(IO, [V(10, 2.5, 78), V(10, 2.5, 61)], { r: 0.9 }), wOut = wire(IO, [V(40, 2.5, -61), V(40, 2.5, -128)], { r: 0.9 });
// ------------------------------------------------ j2: supercomputer hall
const HALL = new THREE.Group(); J.add(HALL);
const rackTex = H.canvasTex(256, 512, (g, w, h) => { g.fillStyle = "#0b0f15"; g.fillRect(0, 0, w, h); const r = R(4);
  for (let y = 12; y < h - 12; y += 22) { g.fillStyle = "#141a22"; g.fillRect(10, y, w - 20, 18); for (let x = 18; x < w - 40; x += 9) { g.fillStyle = `rgba(90,110,130,${0.25 + r() * 0.2})`; g.fillRect(x, y + 4, 5, 10); }
    for (let k = 0; k < 3; k++) { g.fillStyle = r() < 0.6 ? "#5fd0ff" : "#ffb347"; g.globalAlpha = r() < 0.7 ? 1 : 0.2; g.fillRect(w - 34 + k * 8, y + 6, 5, 5); g.globalAlpha = 1; } } });
const rackEm = H.canvasTex(256, 512, (g, w, h) => { g.fillStyle = "#000"; g.fillRect(0, 0, w, h); const r = R(4);
  for (let y = 12; y < h - 12; y += 22) { for (let x = 18; x < w - 40; x += 9) r(); for (let k = 0; k < 3; k++) { const c = r() < 0.6 ? "#5fd0ff" : "#ffb347"; const on = r() < 0.7; if (on) { g.fillStyle = c; g.fillRect(w - 34 + k * 8, y + 6, 5, 5); } } } });
rackEm.wrapT = THREE.RepeatWrapping;
const rackMats = [0, 1, 2, 3].map(() => new THREE.MeshPhysicalMaterial({ color: 0x20262f, metalness: 0.7, roughness: 0.35 }));
const frontM = new THREE.MeshPhysicalMaterial({ map: rackTex, emissiveMap: rackEm, emissive: 0xffffff, emissiveIntensity: 2.2, metalness: 0.5, roughness: 0.3 });
const rackGeo = new THREE.BoxGeometry(0.6, 2.1, 1.1);
const NRK = 40; const racks = [];
for (const row of [-1.2, 1.2, -4.6, 4.6, -8, 8]) { const face = row < 0 ? 1 : -1;
  const m = new THREE.InstancedMesh(rackGeo, [rackMats[0], rackMats[1], rackMats[2], rackMats[3], face > 0 ? frontM : rackMats[0], face > 0 ? rackMats[0] : frontM], NRK);
  for (let i = 0; i < NRK; i++) m.setMatrixAt(i, new THREE.Matrix4().makeTranslation(row + (row < 0 ? -0.55 : 0.55) * 0, 1.05, -i * 0.62)); m.rotation.y = face > 0 ? Math.PI / 2 : -Math.PI / 2;
  const g = new THREE.Group(); g.add(m); g.position.x = row; HALL.add(g); racks.push(m);
  m.position.set(0, 0, 0); m.rotation.set(0, 0, 0); for (let i = 0; i < NRK; i++) m.setMatrixAt(i, new THREE.Matrix4().makeRotationY(face > 0 ? Math.PI / 2 : -Math.PI / 2).setPosition(0, 1.05, -i * 0.62)); }
const hallFloor = new THREE.Mesh(new THREE.PlaneGeometry(40, 60), new THREE.MeshPhysicalMaterial({ map: (() => { const t = floorTex(61); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(6, 9); return t; })(), color: 0x8090a8, roughness: 0.18, metalness: 0.5, clearcoat: 1 }));
hallFloor.rotation.x = -Math.PI / 2; hallFloor.position.z = -20; hallFloor.receiveShadow = true; HALL.add(hallFloor);
for (const x of [-2.9, 0, 2.9, -6.3, 6.3]) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.03, 26), new THREE.MeshBasicMaterial({ color: new THREE.Color(0x9fd3ff).multiplyScalar(2.2), toneMapped: false })); l.position.set(x, 3.2, -12); HALL.add(l); }
// ------------------------------------------------ k2–k3: dot-matrix that becomes a face; voice bars
const DOT = new THREE.Group(); DOT.position.set(200, 0, 0); J.add(DOT);
const DX = 72, DY = 108, ND = DX * DY;
const dotM = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
const dots = new THREE.InstancedMesh(new THREE.CircleGeometry(0.42, 12), dotM, ND); DOT.add(dots);
for (let i = 0; i < ND; i++) dots.setColorAt(i, new THREE.Color(0, 0, 0));
const faceL = new Float32Array(ND);
{ // stylised portrait: head + neck + shoulders as soft shapes, lit from the upper left (dot-matrix luminance 0..1)
  const sm = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
  for (let j = 0; j < DY; j++) for (let i = 0; i < DX; i++) {
    const u = (i - DX / 2) / (DX / 2), v = (DY / 2 - j) / (DY / 2);   // u: -1..1, v: -1..1 (up)
    let L = 0;
    const hx = u / 0.5, hy = (v - 0.18) / 0.62, hd = hx * hx + hy * hy;
    if (hd < 1) { const nz = Math.sqrt(1 - hd); L = clamp(0.25 + 0.75 * (nz * 0.7 - hx * 0.35 + hy * 0.25)); }
    const hair = (hx * hx + ((v - 0.34) / 0.58) ** 2) < 1 && v > 0.42 + 0.06 * Math.cos(u * 6); if (hair) L *= 0.25;
    for (const ex of [-0.19, 0.19]) { const e = ((u - ex) / 0.1) ** 2 + ((v - 0.2) / 0.045) ** 2; if (e < 1) L *= 0.15 + 0.85 * sm(0.4, 1, e); const b = ((u - ex) / 0.13) ** 2 + ((v - 0.3) / 0.02) ** 2; if (b < 1) L *= 0.35; }
    const nose = ((u - 0.03) / 0.05) ** 2 + ((v + 0.02) / 0.13) ** 2; if (nose < 1 && u > 0.02) L *= 0.7;
    const my = v + 0.2 - 0.18 * u * u; if (Math.abs(u) < 0.17 && Math.abs(my) < 0.022) L *= 0.25;
    const nk = Math.abs(u) < 0.2 && v < -0.38 && v > -0.62; if (nk && hd >= 1) L = 0.35 - u * 0.4;
    const sh = (u / 0.95) ** 2 + ((v + 1.25) / 0.68) ** 2; if (sh < 1 && v < -0.55) L = Math.max(L, clamp(0.3 - u * 0.25 + (v + 0.6) * 0.3));
    faceL[j * DX + i] = clamp(L);
  } }
const bars = new THREE.InstancedMesh(new RoundedBoxGeometry(0.7, 1, 0.3, 1, 0.1), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffb347).multiplyScalar(1.6), toneMapped: false }), 40); DOT.add(bars);
// ------------------------------------------------ k3: the globe and a signal arcing across it
const GL = new THREE.Group(); GL.position.set(500, 0, 0); J.add(GL);
const P = "kit/models/planets/";
const earth = new THREE.Mesh(new THREE.SphereGeometry(20, 128, 64), new THREE.MeshPhongMaterial({ map: tex(P + "earth_atmos_2048.jpg", true), normalMap: tex(P + "earth_normal_2048.jpg"), specularMap: tex(P + "earth_specular_2048.jpg"), specular: 0x333333, shininess: 14,
  emissiveMap: tex(P + "earth_lights_2048.png", true), emissive: 0xffc070, emissiveIntensity: 1.2 }));
earth.material.map.repeat.set(1, 1); earth.material.normalMap.repeat.set(1, 1); earth.material.specularMap.repeat.set(1, 1); earth.material.emissiveMap.repeat.set(1, 1);
earth.material.userData.studio = true; GL.add(earth);
const atmo = new THREE.Mesh(new THREE.SphereGeometry(20.9, 96, 48), new THREE.ShaderMaterial({ transparent: true, blending: THREE.AdditiveBlending, side: THREE.BackSide, depthWrite: false,
  vertexShader: `varying vec3 vN; varying vec3 vV; void main(){ vec4 w = modelViewMatrix * vec4(position,1.0); vN = normalize(normalMatrix * normal); vV = normalize(-w.xyz); gl_Position = projectionMatrix * w; }`,
  fragmentShader: `varying vec3 vN; varying vec3 vV; void main(){ float r = pow(1.0 - abs(dot(vN, vV)), 2.5); gl_FragColor = vec4(vec3(0.35,0.6,1.0) * r * 1.6, r); }` })); GL.add(atmo);
// three.js sphere UVs put Greenwich at +x and 90°E at -z
const ll = (lat, lon, r = 20) => { const a = THREE.MathUtils.degToRad(lat), b = THREE.MathUtils.degToRad(lon); return V(r * Math.cos(a) * Math.cos(b), r * Math.sin(a), -r * Math.cos(a) * Math.sin(b)); };
const A = ll(28.6, 77.2), Bp = ll(51.5, -0.1);   // Delhi → London
const MID = A.clone().add(Bp).normalize(), BASE = Math.atan2(-MID.x, MID.z);
const arcPts = []; for (let i = 0; i <= 120; i++) { const u = i / 120; const p = A.clone().normalize().lerp(Bp.clone().normalize(), u).normalize(); arcPts.push(p.multiplyScalar(20.15 + Math.sin(u * Math.PI) * 7)); }
const arc = lightLine(earth, arcPts, { r: 0.12, color: 0xffc070, k: 2.6 });
const stars = new THREE.Points(new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(Array.from({ length: 3 * 2500 }, (_, i) => { const r = R(900 + Math.floor(i / 3)); const a = r() * Math.PI * 2, b = Math.acos(2 * r() - 1); const k = i % 3; return 600 * (k === 0 ? Math.sin(b) * Math.cos(a) : k === 1 ? Math.cos(b) : Math.sin(b) * Math.sin(a)); }), 3)),
  new THREE.PointsMaterial({ color: 0xdfe8ff, size: 1.3, sizeAttenuation: true, transparent: true, opacity: 0.8 })); GL.add(stars);
const pins = [A, Bp].map((p) => { const m = new THREE.Mesh(new THREE.SphereGeometry(0.35, 16, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffd090).multiplyScalar(3), toneMapped: false })); m.position.copy(p); earth.add(m); return m; });

hudEl("comp", `<div style="font:800 112px/1 D;color:#fff;text-align:center;text-shadow:0 6px 30px rgba(0,0,0,.6)">Computer</div><div style="font:600 30px/1.4 M;color:#ffb347;text-align:center;letter-spacing:.2em;margin-top:12px">INPUT · CONTROL · ALU · MEMORY · OUTPUT</div>`, { left: "0px", right: "0px", top: "140px" });

function boardBase(t) { FPX.floorPlan(t, 0, 0); IO.visible = true; inTag.set("INPUT"); outTag.set("OUTPUT"); }
/** j1: add a camera (input) and a screen (output) to the board → a computer */
function io(t, ta, tb, renderScreen) {
  if (renderScreen) renderScreen();
  boardBase(t); const d = H.L.j1.dur, t0 = at("j1");
  const tIn = t0 + d * 0.05, tOut = t0 + d * 0.42, tAll = t0 + d * 0.72;
  const ci = out(prog(t, tIn, tIn + 0.8)); camMod.position.y = lerp(-20, 0, ci); camMod.visible = ci > 0;
  const so = out(prog(t, tOut, tOut + 0.8)); scr.position.y = lerp(-80, 58, so); scr.visible = so > 0; scrFace.material.color.setScalar(smooth(prog(t, tOut + 0.6, tOut + 1.0)));
  const fi = prog(t, tIn + 0.6, tIn + 1.6); wIn.set(fi, fi > 0 ? 1 : 0, t); const fo = prog(t, tOut + 0.6, tOut + 1.4); wOut.set(fo, fo > 0 ? 1 : 0, t);
  inTag.set("INPUT", "#ffffff", smooth(prog(t, tIn + 0.5, tIn + 0.9))); outTag.set("OUTPUT", "#ffffff", smooth(prog(t, tOut + 0.5, tOut + 0.9)));
  FPX.aluGlowM.emissiveIntensity = 0.8 + 0.6 * Math.max(0, Math.sin(t * 9));
  const u = ease(prog(t, ta, tb));
  look(WF(lerp(30, 20, u), lerp(170, 300, u), lerp(250, 330, u)), WF(lerp(10, 15, u), lerp(0, 20, u), lerp(40, -30, u)), 44);
  hudShow("comp", win(t, tAll, tb + 0.3, 0.3, 0.2));
}
/** j2: a supercomputer hall… then the phone you're watching on */
function everywhere(t, ta, tb, renderScreen) {
  const cut = at("j2") + H.L.j2.dur * 0.58;
  if (t < cut) {
    J.visible = true; HALL.visible = true; DOT.visible = GL.visible = false;
    H.backdrop.visible = true; H.floor.visible = false; H.backdrop.material.uniforms.top.value.set(0x0a1220); H.backdrop.material.uniforms.bot.value.set(0x03060c);
    H.scene.fog = new THREE.FogExp2(0x0b1522, 0.06);
    H.key.color.set(0xcfe4ff); H.key.intensity = 1.2; H.key.position.copy(OJ).add(V(4, 10, 6)); H.key.target.position.copy(OJ).add(V(0, 0, -12));
    Object.assign(H.key.shadow.camera, { left: -14, right: 14, top: 20, bottom: -20, near: 1, far: 60 }); H.key.shadow.camera.updateProjectionMatrix();
    H.rimA.intensity = 1.2; H.rimA.color.set(0x5aa9ff); H.rimA.position.copy(OJ).add(V(-6, 3, -20)); H.rimB.intensity = 0.8; H.rimB.color.set(0xffa860); H.rimB.position.copy(OJ).add(V(6, 3, -20));
    H.hemi.intensity = 0.25; H.envK.value = 0.7; H.cam.near = 0.05; H.cam.far = 400; H.cam.updateProjectionMatrix();
    rackEm.offset.y = Math.floor(t * 6) * 0.043;
    const u = prog(t, ta, cut);
    look(WJ(lerp(0.4, -0.3, u), lerp(1.5, 1.7, u), lerp(4, -10, u)), WJ(lerp(0, 0.2, u), 1.3, lerp(-10, -26, u)), 50);
    H.bloom.strength = 0.4; return;
  }
  ACT_B.phoneShot(t, cut, tb + 1.0, renderScreen);
}
/** k2–k3: noise → face + voice; then the signal crosses the world */
function face(t, ta, tb, phase) {
  J.visible = true; HALL.visible = false; DOT.visible = true; GL.visible = false;
  H.backdrop.visible = true; H.floor.visible = false; H.scene.fog = null; H.backdrop.material.uniforms.top.value.set(0x0b111b); H.backdrop.material.uniforms.bot.value.set(0x020306);
  H.cam.near = 0.1; H.cam.far = 2000; H.cam.updateProjectionMatrix();
  const k3 = at("k3"), d3 = H.L.k3.dur, form = phase === 3 ? smooth(prog(t, k3 + d3 * 0.12, k3 + d3 * 0.42)) : 0;
  const M = new THREE.Matrix4(), c = new THREE.Color(), Q = new THREE.Quaternion();
  for (let j = 0; j < DY; j++) for (let i = 0; i < DX; i++) { const n = j * DX + i, hsh = Math.sin(n * 91.7) * 43758.5453 % 1;
    const noise = (Math.sin(n * 12.9898 + Math.floor(t * 12) * 3.1) * 43758.5453 % 1 + 1) % 1 > 0.5 ? 0.75 : 0.06;
    const delay = clamp(form * 1.6 - Math.abs(hsh) * 0.6); const L = lerp(noise, faceL[n], delay);
    const s = lerp(0.65, 0.25 + 0.95 * L, delay);
    M.compose(V((i - DX / 2) * 1.0, (DY / 2 - j) * 1.0 + 6, 0), Q, V(s, s, 1)); dots.setMatrixAt(n, M);
    c.setRGB(1.6 * L, 1.0 * L, 0.45 * L); dots.setColorAt(n, c); }
  dots.instanceMatrix.needsUpdate = true; dots.instanceColor.needsUpdate = true;
  const speak = phase === 3 ? smooth(prog(t, k3 + d3 * 0.3, k3 + d3 * 0.42)) : 0;
  for (let b = 0; b < 40; b++) { const h = 0.4 + speak * (Math.abs(Math.sin(t * 7.3 + b * 0.7) * Math.sin(t * 3.1 + b * 0.23)) * 9 + 1) * (1 - Math.abs(b - 19.5) / 26);
    M.compose(V((b - 19.5) * 1.6, -56, 0), Q, V(1, h, 1)); bars.setMatrixAt(b, M); }
  bars.instanceMatrix.needsUpdate = true;
  const u = ease(prog(t, ta, tb));
  look(WJ(200 + lerp(-14, 8, u), lerp(-6, 2, u), lerp(150, 132, u)), WJ(200, -2, 0), 44);
  H.bloom.strength = 0.55;
}
function globe(t, ta, tb) {
  J.visible = true; HALL.visible = DOT.visible = false; GL.visible = true;
  H.backdrop.visible = false; H.floor.visible = false; H.scene.fog = null; H.scene.background = null;
  H.key.color.set(0xfff2e0); H.key.intensity = 2.6; H.key.position.copy(OJ).add(V(500 - 60, 30, 60)); H.key.target.position.copy(OJ).add(V(500, 0, 0));
  H.rimA.intensity = 0; H.rimB.intensity = 0; H.hemi.intensity = 0.05; H.cam.near = 0.1; H.cam.far = 3000; H.cam.updateProjectionMatrix();
  const u = prog(t, ta, tb), e = ease(u);
  earth.rotation.set(0.5, BASE + lerp(0.35, -0.05, e), 0);
  arc.set(ease(prog(t, ta + 0.2, ta + 1.6)), 1); pins.forEach((p) => p.scale.setScalar(1 + 0.4 * Math.sin(t * 8)));
  look(WJ(500 + lerp(10, -6, e), lerp(26, 22, e), lerp(70, 58, e)), WJ(500, lerp(8, 10, e), 0), 40);
  H.bloom.strength = 0.5;
}
export const ACT_J = { groups: [J], io, everywhere, k2: (t, a, b) => face(t, a, b, 2), k3: (t, a, b) => (t < at("k3") + H.L.k3.dur * 0.62 ? face(t, a, b, 3) : globe(t, at("k3") + H.L.k3.dur * 0.62, b)),
  hideIO: () => { IO.visible = false; } };
