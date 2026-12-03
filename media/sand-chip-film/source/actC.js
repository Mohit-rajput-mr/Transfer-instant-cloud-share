// ACT C — inside the chip: down through the copper wiring stack to the transistors; one FinFET up close; on = 1, off = 0;
// a field of switches speaking binary (lines b5 end – c6). Units: 1 unit = 10 nm. Set lives at y = -100 (near the origin).
import { THREE, H, RoundedBoxGeometry } from "./kit/hd.js";
import { G, R, DIE, fmt, countUp } from "./common.js";
import { dieShader } from "./actB.js";
const { V, clamp, ease, smooth, out, back, lerp, win, prog, at, end, look, move, hudEl, hudShow } = H;
const C = G("C"); const O = V(0, -100, 0); C.position.copy(O);
const W = (x, y, z) => V(x, y, z).add(O);

// ---------------------------------------------------------------- materials (navy + amber house look of the reference, but PBR)
const mSi = new THREE.MeshPhysicalMaterial({ color: 0x9fb4cc, roughness: 0.35, metalness: 0.2, clearcoat: 0.3 });           // silicon fins
const mSub = new THREE.MeshPhysicalMaterial({ color: 0x40546e, roughness: 0.55, metalness: 0.1 });                            // substrate
const mOx = new THREE.MeshPhysicalMaterial({ color: 0x5c7fa8, roughness: 0.12, transmission: 0.5, thickness: 2, transparent: true, opacity: 0.85 }); // STI oxide
const mGate = new THREE.MeshPhysicalMaterial({ color: 0xd9a441, metalness: 1, roughness: 0.28, emissive: new THREE.Color(0xff9a2a), emissiveIntensity: 0, transparent: true }); // metal gate
const mSpacer = new THREE.MeshPhysicalMaterial({ color: 0xe8eef6, roughness: 0.3, transmission: 0.3, transparent: true, opacity: 0.9 });
const mEpi = new THREE.MeshPhysicalMaterial({ color: 0x6d7f96, roughness: 0.25, metalness: 0.4, clearcoat: 0.6 });            // SiGe / Si:P epi
const mW = new THREE.MeshPhysicalMaterial({ color: 0xc7ccd4, metalness: 1, roughness: 0.25 });                                // contacts
const mCu = new THREE.MeshPhysicalMaterial({ color: 0xd98b52, metalness: 1, roughness: 0.26 });                               // copper wiring

// ---------------------------------------------------------------- one FinFET (built once, reused by the array)
const FP = 3.0, FW = 0.6, FH = 5.0, GP = 5.0, GL = 1.6;
function finfet(nf = 2, len = GP, hero = false) {
  const g = new THREE.Group();
  const zs = Array.from({ length: nf }, (_, i) => (i - (nf - 1) / 2) * FP);
  for (const z of zs) { const f = new THREE.Mesh(new RoundedBoxGeometry(len, FH, FW, 3, 0.22), mSi); f.position.set(0, FH / 2, z); g.add(f); f.userData.fin = true; }
  const ox = new THREE.Mesh(new THREE.BoxGeometry(len, 2.0, nf * FP + 1.4), mOx); ox.position.y = 1.0; g.add(ox);
  const gate = new THREE.Mesh(new RoundedBoxGeometry(GL, FH + 2.6 - 2.0, nf * FP + 0.6, 3, 0.2), mGate); gate.position.set(0, 2.0 + (FH + 0.6) / 2, 0); g.add(gate);
  for (const sx of [-1, 1]) { const sp = new THREE.Mesh(new THREE.BoxGeometry(0.32, FH + 0.6 - 0.0, nf * FP + 0.6), mSpacer); sp.position.set(sx * (GL / 2 + 0.16), 2.0 + (FH + 0.6) / 2 - 0.3, 0); g.add(sp); }
  const epis = [];
  for (const sx of [-1, 1]) for (const z of zs) {     // faceted diamond epi grown on the fin either side of the gate (source / drain)
    const sh = new THREE.Shape(); sh.moveTo(0, -1.3); sh.lineTo(1.25, 0.4); sh.lineTo(0, 2.0); sh.lineTo(-1.25, 0.4); sh.closePath();
    const e = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: GP / 2 - GL / 2 - 0.45, bevelEnabled: true, bevelThickness: 0.12, bevelSize: 0.1, bevelSegments: 2 }), mEpi);
    e.rotation.y = Math.PI / 2; e.position.set(sx > 0 ? GL / 2 + 0.38 : -(GP / 2) + 0.07, FH - 0.6, z); g.add(e); epis.push(e);
  }
  if (hero) for (const sx of [-1, 1]) { const c = new THREE.Mesh(new THREE.BoxGeometry(1.0, 4.2, nf * FP + 0.2), mW); c.position.set(sx * (GP / 2 - 0.2) * 0.62 + sx * 0.4, FH + 2.6, 0); g.add(c); }
  g.userData = { gate, zs, epis };
  return g;
}
// hero transistor: substrate block cut open so you can see the fins rising out of the silicon
const hero = finfet(2, 3 * GP, true); C.add(hero);
const sub = new THREE.Mesh(new THREE.BoxGeometry(3 * GP, 6, 2 * FP + 4), mSub); sub.position.y = -3; hero.add(sub);
const gateC = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 3.2, 20), mW); gateC.position.set(0, FH + 2.6 + 1.2, 0); hero.add(gateC);
// electrons: when the gate is on, the field opens a channel in the fin skin under the gate and they stream source → drain
const NE = 260, EL = []; { const r = R(17); for (let i = 0; i < NE; i++) EL.push({ z: (r() < 0.5 ? -1 : 1) * FP / 2 + (r() - 0.5) * FW * 0.9, y: FH - 0.2 - r() * 3.6, ph: r(), v: 0.7 + r() * 0.6, j: r() * 6 }); }
const elec = new THREE.InstancedMesh(new THREE.SphereGeometry(0.11, 8, 6), H.glow(0x6fe3ff, 4.5), NE); elec.frustumCulled = false; hero.add(elec);
const chanGlow = new THREE.Mesh(new THREE.BoxGeometry(GL + 0.6, FH * 0.8, FW * 1.25), new THREE.MeshBasicMaterial({ color: new THREE.Color(0x4fd0ff).multiplyScalar(2), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
const chans = [-1, 1].map((s) => { const m = chanGlow.clone(); m.material = chanGlow.material; m.position.set(0, FH * 0.55, s * FP / 2); hero.add(m); return m; });

// ---------------------------------------------------------------- the transistor array + copper wiring stack above it
const ARR = new THREE.Group(); C.add(ARR); ARR.position.set(0, 0, 0);
const NXG = 18, NZF = 14;                                                     // gates × fins in the visible patch
const finIM = new THREE.InstancedMesh(new RoundedBoxGeometry(NXG * GP, FH, FW, 2, 0.2), mSi, NZF); { const M = new THREE.Matrix4(); for (let j = 0; j < NZF; j++) { M.makeTranslation(0, FH / 2, (j - NZF / 2) * FP); finIM.setMatrixAt(j, M); } } ARR.add(finIM);
const oxA = new THREE.Mesh(new THREE.BoxGeometry(NXG * GP, 2, NZF * FP + 2), mOx); oxA.position.y = 1; ARR.add(oxA);
const subA = new THREE.Mesh(new THREE.BoxGeometry(NXG * GP, 6, NZF * FP + 2), mSub); subA.position.y = -3; ARR.add(subA);
const gateIM = new THREE.InstancedMesh(new RoundedBoxGeometry(GL, FH + 0.6, NZF * FP, 2, 0.2), mGate.clone(), NXG); { const M = new THREE.Matrix4(); for (let i = 0; i < NXG; i++) { M.makeTranslation((i - NXG / 2 + 0.5) * GP, 2.0 + (FH + 0.6) / 2, -FP / 2); gateIM.setMatrixAt(i, M); } } ARR.add(gateIM);
const epiIM = new THREE.InstancedMesh(new THREE.OctahedronGeometry(1.1, 0), mEpi, NXG * NZF); { const M = new THREE.Matrix4(); let k = 0; for (let i = 0; i < NXG; i++) for (let j = 0; j < NZF; j++) { M.compose(V((i - NXG / 2) * GP, FH - 0.2, (j - NZF / 2) * FP), new THREE.Quaternion(), V(1.3, 1.25, 1.0)); epiIM.setMatrixAt(k++, M); } } ARR.add(epiIM);
// wiring: 8 copper layers, alternating direction, thicker and wider-spaced going up (real BEOL scaling), vias between
const LAYERS = [[10, 1.0, 2.8, 1.4], [14, 1.0, 2.8, 1.4], [19, 1.4, 4.0, 2], [25, 2.0, 6, 3], [33, 3.0, 9, 4], [44, 4.4, 14, 6], [58, 6.5, 20, 8], [78, 10, 32, 12]]; // y, width, pitch, thickness
const SPAN = 70; const wires = [], vias = [];
{ const r = R(66); const M = new THREE.Matrix4();
  LAYERS.forEach(([y, w, p, th], li) => { const alongX = li % 2 === 0; const segs = [];
    for (let o = -SPAN; o <= SPAN; o += p) { let s = -SPAN; while (s < SPAN) { const L = (0.2 + r() * 0.8) * SPAN * (li < 3 ? 0.35 : 0.7); if (r() < 0.82) segs.push([o, s, Math.min(SPAN, s + L)]); s += L + p * (0.6 + r()); } }
    const im = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), mCu, segs.length);
    segs.forEach(([o, a, b], k) => { const c = (a + b) / 2, L = b - a; M.compose(alongX ? V(c, y, o) : V(o, y, c), new THREE.Quaternion(), alongX ? V(L, th, w) : V(w, th, L)); im.setMatrixAt(k, M); });
    im.userData = { y, li }; ARR.add(im); wires.push(im);
    if (li > 0) { const [y0] = LAYERS[li - 1]; const n = 160; const vim = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), mCu, n);
      for (let k = 0; k < n; k++) { const x = (r() - 0.5) * 2 * SPAN, z = (r() - 0.5) * 2 * SPAN; M.compose(V(x, (y + y0) / 2, z), new THREE.Quaternion(), V(w * 0.7, y - y0, w * 0.7)); vim.setMatrixAt(k, M); } ARR.add(vim); vias.push(vim); } });
}
// sea of switches for c6: simplified transistor modules seen from above at an angle; each speaks 1 or 0
const SN = 34, SEA = new THREE.Group(); C.add(SEA); SEA.position.set(0, 0, 400);
const seaBase = new THREE.InstancedMesh(new RoundedBoxGeometry(4.2, 1.2, 4.2, 2, 0.25), new THREE.MeshPhysicalMaterial({ color: 0x1b2a40, roughness: 0.4, metalness: 0.3 }), SN * SN);
const seaFin = new THREE.InstancedMesh(new RoundedBoxGeometry(3.6, 1.6, 0.5, 2, 0.15), mSi, SN * SN * 2);
const seaGate = new THREE.InstancedMesh(new RoundedBoxGeometry(0.9, 2.4, 3.0, 2, 0.2), new THREE.MeshPhysicalMaterial({ color: 0x3a4a66, metalness: 0.8, roughness: 0.3 }), SN * SN);
const seaGlow = new THREE.InstancedMesh(new RoundedBoxGeometry(0.95, 2.45, 3.05, 2, 0.2), H.glow(0xffb347, 3.2), SN * SN);
const glyph = (ch) => H.canvasTex(128, 128, (g, w, h) => { g.clearRect(0, 0, w, h); g.font = "900 104px Arial"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillStyle = "#fff"; g.fillText(ch, w / 2, h / 2 + 6); });
const oneM = new THREE.InstancedMesh(new THREE.PlaneGeometry(2.4, 2.4), new THREE.MeshBasicMaterial({ map: glyph("1"), color: new THREE.Color(0xffc060).multiplyScalar(2.2), transparent: true, depthWrite: false, toneMapped: false }), SN * SN);
const zeroM = new THREE.InstancedMesh(new THREE.PlaneGeometry(2.4, 2.4), new THREE.MeshBasicMaterial({ map: glyph("0"), color: new THREE.Color(0xbcd4ff).multiplyScalar(1.1), transparent: true, depthWrite: false, toneMapped: false }), SN * SN);
SEA.add(seaBase, seaFin, seaGate, seaGlow, oneM, zeroM); [oneM, zeroM, seaGlow].forEach((m) => (m.frustumCulled = false));
{ const M = new THREE.Matrix4(); for (let i = 0; i < SN; i++) for (let j = 0; j < SN; j++) { const k = i * SN + j, x = (i - SN / 2) * 5, z = (j - SN / 2) * 5;
  M.makeTranslation(x, 0.6, z); seaBase.setMatrixAt(k, M); M.makeTranslation(x, 1.9, z - 0.8); seaFin.setMatrixAt(2 * k, M); M.makeTranslation(x, 1.9, z + 0.8); seaFin.setMatrixAt(2 * k + 1, M); M.makeTranslation(x, 2.4, z); seaGate.setMatrixAt(k, M); } }
const bitAt = (k, t) => { const s = Math.sin(k * 12.9898 + Math.floor(t * 5 + (k % 7) * 0.13) * 78.233) * 43758.5; return (s - Math.floor(s)) > 0.5 ? 1 : 0; };

// ---------------------------------------------------------------- the coin + die (twenty billion on a fingernail-size chip)
const DM = new THREE.Group(); C.add(DM); DM.position.set(400, 0, 0);
const coinT = H.canvasTex(1024, 1024, (g, w, h) => { const gr = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2); gr.addColorStop(0, "#d9dde2"); gr.addColorStop(0.8, "#b8bec6"); gr.addColorStop(1, "#8e959e"); g.fillStyle = gr; g.fillRect(0, 0, w, h);
  g.strokeStyle = "#7e858e"; g.lineWidth = 10; g.beginPath(); g.arc(w / 2, h / 2, w * 0.43, 0, Math.PI * 2); g.stroke(); for (let i = 0; i < 120; i++) { const a = i / 120 * Math.PI * 2; g.fillStyle = "#9aa1aa"; g.beginPath(); g.arc(w / 2 + Math.cos(a) * w * 0.465, h / 2 + Math.sin(a) * w * 0.465, 6, 0, 7); g.fill(); }
  g.fillStyle = "#a7aeb7"; g.font = "800 300px Arial"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("1", w / 2, h / 2 + 10); });
const coin = new THREE.Mesh(new THREE.CylinderGeometry(13, 13, 1.8, 96), [new THREE.MeshPhysicalMaterial({ color: 0xb5bcc5, metalness: 1, roughness: 0.3 }), new THREE.MeshPhysicalMaterial({ map: coinT, metalness: 1, roughness: 0.28, bumpMap: coinT, bumpScale: 0.6 }), new THREE.MeshPhysicalMaterial({ color: 0xb5bcc5, metalness: 1, roughness: 0.3 })]);
coin.position.set(-12, 0.9, 6); DM.add(coin);                                   // units here: 1 unit = 1 mm; the coin is 26 mm
const bigDie = new THREE.Mesh(new THREE.PlaneGeometry(10, 10), dieShader(DIE.tex)); bigDie.rotation.x = -Math.PI / 2; bigDie.position.set(8, 0.31, -3); DM.add(bigDie);
const bigDieB = new THREE.Mesh(new THREE.BoxGeometry(10, 0.3, 10), new THREE.MeshPhysicalMaterial({ color: 0x9aa3ad, metalness: 1, roughness: 0.25 })); bigDieB.position.set(8, 0.15, -3); DM.add(bigDieB);
const mat = new THREE.Mesh(new THREE.PlaneGeometry(120, 120), new THREE.MeshStandardMaterial({ color: 0x10151d, roughness: 0.8, map: H.canvasTex(1024, 1024, (g, w, h) => { g.fillStyle = "#0e131b"; g.fillRect(0, 0, w, h); g.strokeStyle = "rgba(120,150,190,0.18)"; for (let i = 0; i <= 120; i++) { g.lineWidth = i % 10 ? 1 : 3; g.beginPath(); g.moveTo(i / 120 * w, 0); g.lineTo(i / 120 * w, h); g.stroke(); g.beginPath(); g.moveTo(0, i / 120 * h); g.lineTo(w, i / 120 * h); g.stroke(); } }) }));
mat.rotation.x = -Math.PI / 2; DM.add(mat);

// ---------------------------------------------------------------- HUD
hudEl("bil", `<div id="bilN" style="font:800 96px/1 D;color:#fff;text-align:center;text-shadow:0 6px 30px rgba(0,0,0,.6)">0</div><div style="font:600 30px/1.4 M;color:#ffb347;text-align:center;letter-spacing:.2em;margin-top:12px">TRANSISTORS ON ONE 1 cm² CHIP</div>`, { left: "0px", right: "0px", top: "150px" });
hudEl("bit", `<div id="bitN" style="font:900 300px/1 D;text-align:center;text-shadow:0 0 60px rgba(255,180,80,.7)">1</div>`, { left: "0px", right: "0px", top: "160px" });
hudEl("onoff", `<div style="display:flex;gap:26px;justify-content:center"><div id="onT" class="tag" style="opacity:1;font-size:54px">ON</div><div id="offT" class="tag" style="opacity:1;font-size:54px">OFF</div></div>`, { left: "0px", right: "0px", top: "200px" });
H.callouts({ src: ["Source", "#6fe3ff"], gate: ["Gate", "#ffb347"], drn: ["Drain", "#6fe3ff"] });

function lights() {
  H.backdrop.visible = true; H.floor.visible = false; H.scene.fog = null;
  H.backdrop.material.uniforms.top.value.set(0x0c1524); H.backdrop.material.uniforms.bot.value.set(0x03060c); H.backdrop.material.uniforms.hl.value.set(0x15233a);
  H.key.color.set(0xffe9d0); H.key.intensity = 2.4; H.key.position.copy(O).add(V(30, 60, 40)); H.key.target.position.copy(O);
  Object.assign(H.key.shadow.camera, { left: -40, right: 40, top: 40, bottom: -40, near: 1, far: 200 }); H.key.shadow.camera.updateProjectionMatrix();
  H.rimA.intensity = 1.8; H.rimA.color.set(0x5aa9ff); H.rimA.position.copy(O).add(V(-40, 20, -30)); H.rimB.intensity = 1.2; H.rimB.color.set(0xffa860); H.rimB.position.copy(O).add(V(40, 10, -30));
  H.hemi.intensity = 0.35; H.envK.value = 0.9; H.cam.near = 0.1; H.cam.far = 2000; H.cam.updateProjectionMatrix();
}
function setGate(on, t) {   // gate voltage: amber glow, a channel opens in the fins, electrons stream through
  mGate.emissiveIntensity = on * 0.9; chans.forEach((c) => (c.material.opacity = 0.18 * on));
  const M = new THREE.Matrix4(); EL.forEach((e, i) => { const s = (t * e.v * 0.45 + e.ph) % 1; const x = lerp(-1.4 * GP, 1.4 * GP, s); const inCh = Math.abs(x) < GP * 1.4;
    M.compose(V(x, e.y + Math.sin(t * 9 + e.j) * 0.05, e.z), new THREE.Quaternion(), V(1, 1, 1).multiplyScalar(on > 0.05 && inCh ? on : 0)); elec.setMatrixAt(i, M); }); elec.instanceMatrix.needsUpdate = true;
}
/** the descent: from above the top copper layer down through the stack to the transistors, landing on the hero */
function descend(t, ta, tb) {
  C.visible = true; lights(); ARR.visible = true; hero.visible = false; SEA.visible = false; DM.visible = false; setGate(0, t);
  const T = prog(t, ta, tb), k = ease(T); const y = Math.exp(lerp(Math.log(140), Math.log(15), k));
  const R = lerp(34, 34, k), a = 0.65;
  look(W(lerp(18, Math.sin(a) * R, k), y, lerp(26, Math.cos(a) * R, k)), W(0, lerp(40, 5.5, k), 0), lerp(50, 34, k));
  wires.forEach((w) => (w.visible = w.userData.y < y - 5.5)); vias.forEach((v, i) => (v.visible = LAYERS[i + 1][0] < y - 5.5));
  gateIM.material.emissiveIntensity = 0.0;
  H.bloom.strength = 0.35;
}
/** c1: the hero transistor, labelled */
function transistor(t, ta, tb, mode) {
  C.visible = true; lights(); ARR.visible = false; hero.visible = true; SEA.visible = false; DM.visible = false;
  const T = prog(t, ta, tb);
  let on = 0;
  if (mode === "show") on = 0;
  else if (mode === "flip") on = Math.floor((t - ta) * 2.2) % 2 ? 1 : 0;      // on / off / on …
  else if (mode === "one") on = smooth(prog(t, ta + 0.2, ta + 0.6));
  else if (mode === "zero") on = 1 - smooth(prog(t, ta + 0.2, ta + 0.6));
  setGate(on, t); mGate.opacity = lerp(1, 0.55, on);
  const a = lerp(0.65, 0.95, T) + (mode === "show" ? 0 : 0.25);
  const R = mode === "show" ? lerp(34, 30, T) : 30;
  look(W(Math.sin(a) * R, lerp(16, 13, T), Math.cos(a) * R), W(0, 5.5, 0), 34);
  if (mode === "show") { H.callout("src", t, ta + 0.4, tb, W(-5.5, FH, 0), 230, 1500); H.callout("gate", t, ta + 0.6, tb, W(0, FH + 2.6, 0), 540, 420); H.callout("drn", t, ta + 0.8, tb, W(5.5, FH, 0), 850, 1500); }
  if (mode === "flip") { hudShow("onoff", win(t, ta + 0.1, tb, 0.25, 0.25)); H.$("onT").style.background = on ? "#ffb347" : "rgba(10,12,16,0.82)"; H.$("onT").style.color = on ? "#111" : "#6b7787"; H.$("offT").style.background = on ? "rgba(10,12,16,0.82)" : "#e8eef6"; H.$("offT").style.color = on ? "#6b7787" : "#111"; }
  if (mode === "one" || mode === "zero") { hudShow("bit", win(t, ta + 0.35, tb, 0.2, 0.25)); H.$("bitN").textContent = mode === "one" ? "1" : "0"; H.$("bitN").style.color = mode === "one" ? "#ffb347" : "#e8eef6"; }
  H.bloom.strength = 0.5;
}
/** c2: twenty billion fit on a chip the size of a fingernail — die next to a coin on a 1 mm grid mat */
function billions(t, ta, tb) {
  C.visible = true; lights(); ARR.visible = hero.visible = SEA.visible = false; DM.visible = true;
  H.key.position.copy(O).add(V(430, 60, 40)); H.key.target.position.copy(O).add(V(400, 0, 0));
  const T = prog(t, ta, tb);
  bigDie.material.uniforms.uT.value = t; bigDie.material.uniforms.uGlow.value = 0.6;
  look(W(400 + lerp(14, 8, T), lerp(30, 24, T), lerp(32, 26, T)), W(400 + lerp(4, 6, T), 0, 0), 38);
  hudShow("bil", win(t, ta + 0.2, tb, 0.3, 0.3)); H.$("bilN").textContent = fmt(countUp(t, ta + 0.2, tb - 0.4, 20_000_000_000));
  H.bloom.strength = 0.35;
}
/** c6: a field of switches flipping — each one shows its bit */
function sea(t, ta, tb) {
  C.visible = true; lights(); ARR.visible = hero.visible = DM.visible = false; SEA.visible = true;
  H.key.position.copy(O).add(V(30, 60, 440)); H.key.target.position.copy(O).add(V(0, 0, 400));
  const T = prog(t, ta, tb), M = new THREE.Matrix4(), q = H.cam.quaternion;
  look(W(lerp(10, -6, T), lerp(26, 40, T), 400 + lerp(34, 46, T)), W(0, 0, 400 - 6), 44);
  for (let i = 0; i < SN; i++) for (let j = 0; j < SN; j++) { const k = i * SN + j, x = (i - SN / 2) * 5, z = (j - SN / 2) * 5, b = bitAt(k, t);
    M.compose(V(x, 2.4, z), new THREE.Quaternion(), V(1, 1, 1).multiplyScalar(b)); seaGlow.setMatrixAt(k, M);
    M.compose(V(x, 5.6, z), q, V(1, 1, 1).multiplyScalar(b)); oneM.setMatrixAt(k, M); M.compose(V(x, 5.6, z), q, V(1, 1, 1).multiplyScalar(1 - b)); zeroM.setMatrixAt(k, M); }
  [seaGlow, oneM, zeroM].forEach((m) => (m.instanceMatrix.needsUpdate = true));
  H.bloom.strength = 0.55;
}
export const ACT_C = { groups: [C], descend, transistor, billions, sea, finfet, mats: { mSi, mGate, mSub, mOx, mCu, mW } };
