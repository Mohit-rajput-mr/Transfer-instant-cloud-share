// ACT F–G — memory and program (lines f1–g3). Two NOT gates in a loop trap a pulse: one stored bit. That loop is one
// cell in a vast array; fly down the aisles of a "library" whose shelves carry addresses. Up to the chip's floor plan:
// a calculator (ALU) and a memory, idle. Instruction cards arrive, turn into ones and zeros and stream into memory rows.
// Set at y = -320.
import { THREE, H, RoundedBoxGeometry } from "./kit/hd.js";
import { G, R } from "./common.js";
import { wire, lightLine, flow, floor, label, symbolPts, symbolGeo, circuitLights, pathOf } from "./circuit.js";
const { V, clamp, ease, smooth, out, lerp, win, prog, at, end, look, hudEl, hudShow } = H;
const F = G("F"); const O = V(0, -320, 0); F.position.copy(O);
const W = (x, y, z) => V(x, y, z).add(O);
floor(F, 2600, 30, 13).position.x = 800;
const emissiveByColor = (m) => { m.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\n#ifdef USE_COLOR\n totalEmissiveRadiance *= (1.0 - vColor.b);\n#endif"); }; return m; };

// ------------------------------------------------ f1: the NOT-NOT loop
const LP = new THREE.Group(); F.add(LP);
const q = (x, z) => V(x, 0.7, z);
const plateM = () => new THREE.MeshPhysicalMaterial({ color: 0xc9a050, metalness: 1, roughness: 0.32, emissive: 0xff9a2a, emissiveIntensity: 0, transparent: true, opacity: 0.5 });
function notGate(x, z, flip) {
  const s = 7, geo = symbolGeo("not", s, 0.35); if (flip) geo.rotateY(Math.PI);
  const m = new THREE.Mesh(geo, plateM()); m.position.set(x, 0.05, z); LP.add(m);
  const l = lightLine(LP, symbolPts("not", s, 0.5).map((p) => (flip ? V(-p.x, p.y, -p.z) : p).add(V(x, 0, z))), { r: 0.13 });
  return { set(on) { m.material.emissiveIntensity = on * 0.8; l.set(1, 0.35 + 0.65 * on); } };
}
const n1 = notGate(-6, 0, false), n2 = notGate(6, 0, true);
const loopW = [wire(LP, [q(-6, -5.1), q(-6, -10), q(6, -10), q(6, -3.5)]), wire(LP, [q(6, 5.1), q(6, 10), q(-6, 10), q(-6, 3.5)])];
const inW = wire(LP, [q(-14, 22), q(-14, 10), q(-6.4, 10)]);
const inPad = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 1.9, 0.8, 40), new THREE.MeshPhysicalMaterial({ color: 0x3a4352, metalness: 0.9, roughness: 0.3, emissive: 0xffa040, emissiveIntensity: 0 }));
inPad.position.set(-14, 0.4, 23.5); LP.add(inPad);
const inTag = label(LP, V(-14, 3.2, 24), { size: 6.5, font: "800 96px D" });
const loopPath = pathOf([q(-6, 10), q(-6, -10), q(6, -10), q(6, 10), q(-6, 10)]), inPath = pathOf([q(-14, 22), q(-14, 10), q(-6, 10)]);
const beadM = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffd9a0).multiplyScalar(4), toneMapped: false, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
const beads = Array.from({ length: 16 }, (_, i) => { const b = new THREE.Mesh(new THREE.SphereGeometry(0.75 * (1 - i / 18), 16, 8), beadM.clone()); b.material.opacity = (1 - i / 16) ** 1.6; LP.add(b); return b; });
const bitTag = label(LP, V(0, 3.0, 0), { size: 9, font: "900 150px D", color: "#ffb347" });
// the loop as one cell of a huge array (f3 opening): tiles printed with the same loop
const loopTex = H.canvasTex(256, 256, (g, w, h) => { g.fillStyle = "#0e1724"; g.fillRect(0, 0, w, h); g.strokeStyle = "#ffb347"; g.lineWidth = 7; g.strokeRect(70, 40, 116, 176);
  g.beginPath(); g.moveTo(70, 150); g.lineTo(52, 100); g.lineTo(88, 100); g.closePath(); g.moveTo(186, 106); g.lineTo(168, 156); g.lineTo(204, 156); g.closePath(); g.stroke(); });
const CELLS = new THREE.InstancedMesh(new RoundedBoxGeometry(24, 0.6, 30, 2, 0.3), emissiveByColor(new THREE.MeshPhysicalMaterial({ map: loopTex, emissiveMap: loopTex, emissive: 0xffffff, emissiveIntensity: 1.2, metalness: 0.6, roughness: 0.4 })), 61 * 41);
{ let n = 0; const M = new THREE.Matrix4(), rr = R(9); for (let i = -30; i <= 30; i++) for (let j = -20; j <= 20; j++) { if (!i && !j) continue; M.makeTranslation(i * 30, 0.1, j * 36); CELLS.setMatrixAt(n, M); CELLS.setColorAt(n, new THREE.Color(1, 1, rr() < 0.5 ? 0.15 : 0.9)); n++; } CELLS.count = n; }
LP.add(CELLS);
// ------------------------------------------------ f3: the library — aisles of memory cells, shelves with addresses
const LIB = new THREE.Group(); LIB.position.x = 800; F.add(LIB);
const SHELVES = 10, LEN = 160, HGT = 7, cellM = emissiveByColor(new THREE.MeshPhysicalMaterial({ color: 0x49525f, metalness: 0.9, roughness: 0.3, emissive: 0xffa040, emissiveIntensity: 1.0 }));
const NL = SHELVES * 2 * (LEN / 2) * HGT; const libCells = new THREE.InstancedMesh(new RoundedBoxGeometry(0.85, 0.85, 1.7, 1, 0.1), cellM, NL);
{ let n = 0; const M = new THREE.Matrix4(), rr = R(21);
  for (let s = 0; s < SHELVES; s++) for (const side of [-1, 1]) for (let z = 0; z < LEN / 2; z++) for (let y = 0; y < HGT; y++) {
    if (n >= NL) break; const x = (s - SHELVES / 2 + 0.5) * 9 + side * 1.0; M.makeTranslation(x, 0.6 + y * 1.0, -z * 2); libCells.setMatrixAt(n, M); libCells.setColorAt(n, new THREE.Color(1, 1, rr() < 0.42 ? 0.0 : 1)); n++; }
  libCells.count = n; }
libCells.castShadow = libCells.receiveShadow = true; LIB.add(libCells);
const backs = new THREE.InstancedMesh(new THREE.BoxGeometry(1.0, HGT + 0.6, LEN), new THREE.MeshPhysicalMaterial({ color: 0x1b2330, metalness: 0.7, roughness: 0.4 }), SHELVES);
for (let s = 0; s < SHELVES; s++) backs.setMatrixAt(s, new THREE.Matrix4().makeTranslation((s - SHELVES / 2 + 0.5) * 9, (HGT + 0.6) / 2, -LEN / 2 + 1)); LIB.add(backs);
const plaques = []; for (const s of [4, 5]) for (let k = 0; k < 14; k++) { const side = s === 4 ? 1 : -1; const L = label(LIB, V((s - SHELVES / 2 + 0.5) * 9 + side * 1.75, HGT + 0.9, -4 - k * 11), { w: 384, h: 128, size: 3.0, font: "700 84px M", color: "#0b1018", bg: "rgba(255,179,71,.95)" }); plaques.push({ L, k, s }); }
// ------------------------------------------------ g: the floor plan — ALU block + MEMORY block on the die, instruction cards
const FP = new THREE.Group(); FP.position.x = 1700; F.add(FP);
const die = new THREE.Mesh(new RoundedBoxGeometry(90, 2, 120, 3, 0.8), new THREE.MeshPhysicalMaterial({ color: 0x1a2433, metalness: 0.8, roughness: 0.35, clearcoat: 0.6 })); die.position.y = 1; die.receiveShadow = true; FP.add(die);
const aluBox = new THREE.Mesh(new RoundedBoxGeometry(26, 6, 26, 3, 1), new THREE.MeshPhysicalMaterial({ color: 0x2a3340, metalness: 1, roughness: 0.28 })); aluBox.position.set(-20, 5, 30); aluBox.castShadow = true; FP.add(aluBox);
const aluGlowM = new THREE.MeshPhysicalMaterial({ color: 0xffb347, metalness: 0.3, emissive: 0xffa040, emissiveIntensity: 0.4, roughness: 0.4 });
const aluGlow = new THREE.InstancedMesh(new RoundedBoxGeometry(1.5, 1.5, 1.5, 1, 0.15), aluGlowM, 14 * 14 * 3); aluGlow.material = aluGlowM;
{ const M = new THREE.Matrix4(); let n = 0; for (let a = 0; a < 14; a++) for (let b = 0; b < 14; b++) for (let c = 0; c < 3; c++) { M.makeTranslation(-20 + (a - 6.5) * 1.65, 2.9 + c * 1.65, 30 + (b - 6.5) * 1.65); aluGlow.setMatrixAt(n++, M); } }
aluGlow.castShadow = true; FP.add(aluGlow); aluBox.visible = false;
const MR = 24, MC = 28; const memCells = new THREE.InstancedMesh(new RoundedBoxGeometry(1.5, 1.4, 1.5, 1, 0.15), emissiveByColor(new THREE.MeshPhysicalMaterial({ color: 0x49525f, metalness: 0.9, roughness: 0.3, emissive: 0xffa040, emissiveIntensity: 1.1 })), MR * MC);
{ const M = new THREE.Matrix4(); for (let r = 0; r < MR; r++) for (let c = 0; c < MC; c++) { M.makeTranslation(-3 + c * 1.9, 2.8, -48 + r * 2.4); memCells.setMatrixAt(r * MC + c, M); memCells.setColorAt(r * MC + c, new THREE.Color(1, 1, 1)); } }
memCells.castShadow = true; FP.add(memCells);
const tagALU = label(FP, V(-20, 13.5, 30), { size: 14, font: "900 120px D", color: "#ffb347" }), tagMEM = label(FP, V(23.5, 12, -20), { w: 768, size: 22, font: "900 120px D", color: "#ffffff" });

const busW = wire(FP, [V(-7, 2.5, 30), V(10, 2.5, 30), V(10, 2.5, 8)], { r: 0.6 });
// instruction cards (g2): readable panels; their text turns into bits (g3) and they fly into memory rows
const INS = [["ADD  R1, R2", "add these two numbers"], ["STORE R3 → 0x2F", "save the answer here"], ["LOAD R1 ← 0x10", "get a number"], ["JUMP 0x04", "go back and repeat"]];
const BIN = ["0000 0001 0010 0011", "0010 0011 0010 1111", "0001 0001 0001 0000", "0100 0000 0000 0100"];
const cards = INS.map(([op, say], i) => {
  const tex = H.canvasTex(1024, 300, () => {}); const m = new THREE.Mesh(new RoundedBoxGeometry(34, 10, 0.8, 3, 0.4), [0, 1, 2, 3].map(() => new THREE.MeshPhysicalMaterial({ color: 0x15202e, metalness: 0.4, roughness: 0.25, clearcoat: 1 })).concat([new THREE.MeshBasicMaterial({ map: tex, transparent: true, toneMapped: false }), new THREE.MeshPhysicalMaterial({ color: 0x15202e })]));
  m.castShadow = true; FP.add(m);
  let last = "";
  const draw = (k) => { const key = op + k.toFixed(2); if (key === last) return; last = key; const g = tex.userData.g; g.clearRect(0, 0, 1024, 300);
    g.fillStyle = "rgba(14,22,34,0.92)"; g.beginPath(); g.roundRect(4, 4, 1016, 292, 30); g.fill(); g.strokeStyle = "rgba(255,179,71,.8)"; g.lineWidth = 5; g.stroke();
    const n = Math.floor(k * op.length); const shown = BIN[i].slice(0, n) + op.slice(n);
    g.font = "700 96px M"; g.fillStyle = k > 0 ? "#ffb347" : "#ffffff"; g.textBaseline = "middle"; g.fillText(k >= 1 ? BIN[i] : shown, 52, 118);
    g.font = "500 52px D"; g.fillStyle = "#9fb3c9"; g.globalAlpha = 1 - k; g.fillText(say, 54, 228); g.globalAlpha = 1; tex.needsUpdate = true; };
  return { m, draw };
});
hudEl("mem1", `<div style="font:900 220px/1 D;color:#ffb347;text-align:center;text-shadow:0 0 50px rgba(255,180,80,.6)">1</div><div style="font:600 32px/1.4 M;color:#fff;text-align:center;letter-spacing:.2em;margin-top:8px">ONE BIT, REMEMBERED</div>`, { left: "0px", right: "0px", top: "140px" });
hudEl("memT", `<div style="font:800 110px/1 D;color:#fff;text-align:center;text-shadow:0 6px 30px rgba(0,0,0,.6)">Memory</div>`, { left: "0px", right: "0px", top: "150px" });
hudEl("progT", `<div style="font:800 110px/1 D;color:#fff;text-align:center;text-shadow:0 6px 30px rgba(0,0,0,.6)">Program</div><div style="font:600 30px/1.4 M;color:#ffb347;text-align:center;letter-spacing:.2em;margin-top:12px">STORED AS ONES AND ZEROS</div>`, { left: "0px", right: "0px", top: "150px" });
hudEl("addr", `<div id="addrN" style="font:700 44px/1 M;color:#ffb347;text-align:center;letter-spacing:.12em">ADDRESS 0x0047</div>`, { left: "0px", right: "0px", top: "180px" });

function setup(o, Rr = 50) { F.visible = true; circuitLights(o, Rr); H.bloom.strength = 0.38; LP.visible = LIB.visible = FP.visible = false; }
/** f1–f2: a pulse enters the loop and keeps circling after the input goes away */
function loop(t, ta, tb) {
  setup(W(0, 0, 0), 40); LP.visible = true; CELLS.visible = false;
  const t0 = at("f1") + H.L.f1.dur * 0.55, tIn = t0 + 0.7, P = 1.5;
  const inOn = t > t0 - 0.3 && t < tIn + 0.6; inPad.material.emissiveIntensity = inOn ? 0.6 : 0; inTag.set(`IN = ${inOn ? 1 : 0}`, inOn ? "#ffb347" : "#9fb3c9");
  const fi = flow(t, [[t0 - 0.3, tIn + 0.6]], 0.6); inW.set(fi.p, fi.a, t);
  const inLoop = t > tIn; loopW.forEach((w) => w.set(inLoop ? 1 : 0, inLoop ? 1 : 0, t)); n1.set(inLoop ? 1 : 0.0); n2.set(inLoop ? 1 : 0.0);
  beads.forEach((b, i) => { const tt = t - i * 0.022; let p;
    if (tt < t0) { b.visible = false; return; } b.visible = true;
    if (tt < tIn) p = inPath.getPointAt(clamp((tt - t0) / (tIn - t0))); else p = loopPath.getPointAt(((tt - tIn) / P) % 1);
    b.position.copy(p).add(V(0, 0.5, 0)); });
  bitTag.set("", "#ffb347", 0);
  const u = ease(prog(t, ta, at("f2"))), v = ease(prog(t, at("f2"), tb));
  look(W(lerp(-10, -3, u), lerp(30, 44, u) + v * 8, lerp(30, 26, u)), W(lerp(-6, -2, u), 0, lerp(2, 0, u)), 44);
  hudShow("mem1", win(t, at("f2") + 0.1, tb, 0.25, 0.25));
}
/** f3: up and out — the loop is one cell of a vast array — then down the aisles of the library, addresses ticking past */
function library(t, ta, tb) {
  const tLib = ta + Math.min(2.0, (tb - ta) * 0.45);
  if (t < tLib) {
    setup(W(0, 0, 0), 300); LP.visible = true; CELLS.visible = true; loop(t, at("f1"), at("f2") + 1); LP.visible = CELLS.visible = true; H.cam.far = 6000; H.cam.updateProjectionMatrix();
    const u = prog(t, ta, tLib); const y = Math.exp(lerp(Math.log(52), Math.log(900), ease(u)));
    look(W(-2, y, 26 + y * 0.35), W(-2, 0, 0), 44); bitTag.set("", "#ffb347", 0);
    H.flash(t, tLib, 0.8, 4, "#ffd9a0"); return;
  }
  setup(W(800, 0, -60), 90); LIB.visible = true;
  const u = prog(t, tLib, tb + 2.2), z = lerp(14, -110, u);
  look(W(800 + 0, lerp(15, 12, u), z + 6), W(800 + lerp(-0.5, 0.5, u), 1.0, z - 26), 50);
  plaques.forEach(({ L, k }) => L.set(`0x${(0x40 + k).toString(16).toUpperCase().padStart(4, "0")}`));
  const near = Math.max(0, Math.round((14 - z - 4) / 11)); H.$("addrN").textContent = `ADDRESS 0x${(0x40 + near).toString(16).toUpperCase().padStart(4, "0")}`;
  hudShow("addr", win(t, tLib + 0.8, tb + 2, 0.3, 0.2));
  H.flash(t, tLib, 0.8, 4, "#ffd9a0");
  H.bloom.strength = 0.4;
}
/** f4: rise: the whole library is one block on the chip — MEMORY */
function memory(t, ta, tb) {
  floorPlan(t, 0, 0); const u = ease(prog(t, ta, tb));
  look(W(1700 + lerp(30, 10, u), lerp(30, 120, u), lerp(-10, 70, u)), W(1700 + lerp(23, 10, u), 0, lerp(-24, -6, u)), 44);
  hudShow("memT", win(t, ta + 0.3, tb, 0.25, 0.25)); tagMEM.set("MEMORY", "#ffffff", 0);
}
function floorPlan(t, busy, cardsOn) {
  setup(W(1700, 0, 0), 90); FP.visible = true;
  H.key.position.copy(O).add(V(1700 + 60, 120, 80)); H.key.target.position.copy(O).add(V(1700, 0, 0));
  const c = new THREE.Color(); const rr = R(3);
  for (let i = 0; i < MR * MC; i++) { const r = Math.floor(i / MC); const on = (Math.sin(i * 12.9898) * 43758.5) % 1; c.setRGB(1, 1, Math.abs(on) < 0.45 ? 0.05 : 1); memCells.setColorAt(i, c); }
  memCells.instanceColor.needsUpdate = true;
  tagALU.set("ALU"); tagMEM.set("MEMORY");
  aluGlowM.emissiveIntensity = 0.6 + busy * 0.6 * (0.5 + 0.5 * Math.sin(t * 20));
  busW.set(busy ? 1 : 0, busy, t);
  cards.forEach((cd) => (cd.m.visible = !!cardsOn));
}
/** g1: calculator + memory, both idle — nothing tells them what to do */
function idle(t, ta, tb) {
  floorPlan(t, 0, 0); const u = ease(prog(t, ta, tb));
  const a = lerp(-0.3, 0.15, u);
  look(W(1700 + Math.sin(a) * 98, lerp(88, 76, u), Math.cos(a) * 98), W(1700 - 6, 0, 8), 46);
  tagMEM.set("MEMORY", "#ffffff", 1);
}
/** g2–g3: instruction cards fly in; then their text becomes bits and they stream into memory rows */
function program(t, ta, tb, phase) {
  floorPlan(t, 0, 1);
  const g2 = at("g2"), d2 = H.L.g2.dur, g3 = at("g3"), d3 = H.L.g3.dur;
  const appear = [g2 + d2 * 0.42, g2 + d2 * 0.78, g2 + d2 * 0.92, g2 + d2 * 1.0];
  const u = ease(prog(t, g2, g3 + d3));
  look(W(1700 + lerp(-6, 8, u), lerp(70, 105, u), lerp(110, 105, u)), W(1700 + lerp(-6, 4, u), lerp(14, 0, u), lerp(40, 4, u)), 44);
  const cam = H.cam, fw = V(0, 0, -1).applyQuaternion(cam.quaternion), up = V(0, 1, 0).applyQuaternion(cam.quaternion);
  const flat = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0));
  cards.forEach((cd, i) => { const s = out(clamp((t - appear[i]) / 0.5)); const bin = clamp((t - (g3 + d3 * 0.5 + i * 0.12)) / 0.7);
    const fly = ease(clamp((t - (g3 + d3 * 0.74 + i * 0.12)) / 0.9));
    const p0 = cam.position.clone().sub(O).sub(FP.position).add(fw.clone().multiplyScalar(62)).add(up.clone().multiplyScalar(9 - i * 7.2));
    const p1 = V(23.5, 4.5, -48 + i * 2.4 * 6);
    cd.m.position.copy(p0).lerp(p1, fly); cd.m.position.addScaledVector(V(1, 0, 0).applyQuaternion(cam.quaternion), (1 - s) * -45);
    cd.m.quaternion.copy(cam.quaternion).slerp(flat, fly); cd.m.scale.setScalar(lerp(0.7, 0.75, fly));
    cd.m.visible = t > appear[i] - 0.1; cd.draw(bin); });
  if (phase === 3) { const c = new THREE.Color(); for (let k = 0; k < 4; k++) { const lit = t > g3 + d3 * 0.78 + k * 0.1 + 0.9; if (!lit) continue; for (let cc = 0; cc < 16; cc++) { const i = (k * 6) * MC + cc + 6; c.setRGB(1, 1, BIN[k].replace(/ /g, "")[cc] === "1" ? 0 : 1); memCells.setColorAt(i, c); } } memCells.instanceColor.needsUpdate = true; }
  if (phase === 3) hudShow("progT", win(t, g3 + 0.1, tb, 0.25, 0.25));
}
export const FPX = { FP, O, floorPlan, memCells, MR, MC, aluGlowM, tagALU, tagMEM, busW, cards };
export const ACT_F = { groups: [F], loop, library, memory, idle, program2: (t, a, b) => program(t, a, b, 2), program3: (t, a, b) => program(t, a, b, 3) };
