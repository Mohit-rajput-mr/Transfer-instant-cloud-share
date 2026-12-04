// ACT E — arithmetic (lines e1–e4). A real half adder built from the three gates: carry = A AND B,
// sum = (A OR B) AND NOT(A AND B). 1 + 1 → carry 1, sum 0 → "10" = two. Then a row of adder tiles runs − × ÷,
// a skyline of circuits pulses ("it can do anything"), and the skyline swarms into one block: the ALU.
// Set at y = -260. Schematic runs up the portrait screen (inputs near camera at +z, outputs far at -z).
import { THREE, H, RoundedBoxGeometry } from "./kit/hd.js";
import { G, R } from "./common.js";
import { wire, lightLine, flow, floor, label, symbolPts, symbolGeo, circuitLights, PAD } from "./circuit.js";
const { V, clamp, ease, smooth, out, lerp, win, prog, at, end, look, hudEl, hudShow } = H;
const E = G("E"); const O = V(0, -260, 0); E.position.copy(O);
const W = (x, y, z) => V(x, y, z).add(O);
floor(E, 900, 12, 9);

// ------------------------------------------------ the half adder
const HA = new THREE.Group(); E.add(HA);
const q = (x, z, y = 0.7) => V(x, y, z);
const plateM = () => new THREE.MeshPhysicalMaterial({ color: 0xc9a050, metalness: 1, roughness: 0.32, emissive: 0xff9a2a, emissiveIntensity: 0, transparent: true, opacity: 0.55 });
function gate(kind, x, z, s) {
  const m = new THREE.Mesh(symbolGeo(kind, s, 0.35), plateM()); m.position.set(x, 0.05, z); m.receiveShadow = true; HA.add(m);
  const l = lightLine(HA, symbolPts(kind, s, 0.5).map((p) => p.add(V(x, 0, z))), { r: 0.13 });
  const tag = label(HA, V(x, 1.2, z + (kind === "not" ? -0.6 : 0.4)), { size: 3.6, font: "700 84px M", color: "#ffe2b0" }); tag.set(kind.toUpperCase());
  return { m, l, tag, set(on, drawn = 1) { m.material.emissiveIntensity = on * 0.9; m.material.opacity = 0.35 + 0.5 * on; l.set(drawn, 0.35 + 0.65 * on); } };
}
const gAND1 = gate("and", -6, 6, 6), gOR = gate("or", 6, 6, 6), gNOT = gate("not", -6, -4, 5), gAND2 = gate("and", 2, -14, 6);
function pad(x, z) { const m = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 1.9, 0.8, 40), new THREE.MeshPhysicalMaterial({ color: 0xd2d7de, metalness: 1, roughness: 0.22, emissive: 0xffa040, emissiveIntensity: 0 })); m.position.set(x, 0.4, z); m.castShadow = true; HA.add(m); return m; }
const pA = pad(-5, 18), pB = pad(5, 18), pC = pad(-14, -22), pS = pad(2, -22);
const lA = label(HA, V(-5, 3.4, 18.4), { size: 7, font: "800 100px D" }), lB = label(HA, V(5, 3.4, 18.4), { size: 7, font: "800 100px D" });
const lC = label(HA, V(-14, 4.2, -22), { size: 11, font: "900 150px D" }), lS = label(HA, V(2, 4.2, -22), { size: 11, font: "900 150px D" });
const nC = label(HA, V(-14, 1.0, -18.6), { size: 7, font: "700 64px M", color: "#9fb3c9" }), nS = label(HA, V(2, 1.0, -18.6), { size: 7, font: "700 64px M", color: "#9fb3c9" });
nC.set("CARRY"); nS.set("SUM");
const Wd = {
  A1: wire(HA, [q(-5, 16.4), q(-5, 12.5), q(-7.5, 12.5), q(-7.5, 9)]), A2: wire(HA, [q(-5, 12.5), q(4.5, 12.5), q(4.5, 9)]),
  B1: wire(HA, [q(5, 16.4, 1.3), q(5, 11, 1.3), q(-4.5, 11, 1.3), q(-4.5, 9, 1.3)]), B2: wire(HA, [q(5, 11, 1.3), q(7.5, 11, 1.3), q(7.5, 9, 1.3)]),
  andN: wire(HA, [q(-6, 3.3), q(-6, -1.5)]), andC: wire(HA, [q(-6, 1.6), q(-14, 1.6), q(-14, -20.3)]),
  orO: wire(HA, [q(6, 2.5), q(6, -8), q(3.5, -8), q(3.5, -11)]), notO: wire(HA, [q(-6, -7.7), q(-6, -9), q(0.5, -9), q(0.5, -11)]),
  sum: wire(HA, [q(2, -16.8), q(2, -20.3)]),
};
// ------------------------------------------------ adder tiles (e2): the same schematic drawn on chips, 4 in a row → a 4-bit unit
const tileTex = H.canvasTex(512, 512, (g, w, h) => {
  g.fillStyle = "#101a2a"; g.fillRect(0, 0, w, h); g.strokeStyle = "#ffb347"; g.lineWidth = 6; g.lineJoin = "round";
  const sym = (k, x, y, s) => { const P = symbolPts(k, s, 0); g.beginPath(); P.forEach((p, i) => { const X = x + p.x * 10, Y = y + p.z * 10; i ? g.lineTo(X, Y) : g.moveTo(X, Y); }); g.stroke(); };
  sym("and", 190, 190, 6); sym("or", 330, 190, 6); sym("not", 190, 300, 5); sym("and", 270, 400, 6);
  g.globalAlpha = 0.6; g.beginPath(); [[160, 40, 160, 120], [350, 40, 350, 120], [190, 225, 190, 255], [330, 225, 330, 340], [190, 335, 250, 360], [270, 430, 270, 490]].forEach(([a, b, c, d]) => { g.moveTo(a, b); g.lineTo(c, d); }); g.stroke();
});
const TILES = new THREE.Group(); E.add(TILES);
const tiles = [];
for (let i = 0; i < 4; i++) {
  const m = new THREE.Mesh(new RoundedBoxGeometry(40, 2, 46, 3, 0.8), new THREE.MeshPhysicalMaterial({ color: 0x9aa6b6, metalness: 0.8, roughness: 0.35, emissiveMap: tileTex, emissive: 0xffffff, emissiveIntensity: 0.4, map: tileTex }));
  m.position.set(i % 2 ? 23 : -23, 0, i < 2 ? 26 : -26); m.castShadow = m.receiveShadow = true; TILES.add(m); tiles.push(m);
}
// bit pads above (A, B) and below (result) each tile column — the 3D half adder stands in for the 4th (rightmost) tile
const bitM = () => new THREE.MeshPhysicalMaterial({ color: 0x3a4352, metalness: 0.9, roughness: 0.3, emissive: 0xffa040, emissiveIntensity: 0 });
const bits = { A: [], B: [], R: [] };
const BX = (i) => (i - 1.5) * 23;   // bit column x
for (let i = 0; i < 4; i++) for (const [row, z] of [["A", 64], ["B", 56]]) { const m = new THREE.Mesh(new THREE.CylinderGeometry(3, 3.2, 0.8, 32), bitM()); m.position.set(BX(i), 0.4, z); E.add(m); bits[row].push(m); }
for (let i = 0; i < 5; i++) { const m = new THREE.Mesh(new THREE.CylinderGeometry(3, 3.2, 0.8, 32), bitM()); m.position.set((i - 2) * 18, 0.4, -62); E.add(m); bits.R.push(m); }
const bitL = { A: [], B: [], R: [] };
for (const r of ["A", "B", "R"]) bits[r].forEach((m) => bitL[r].push(label(E, m.position.clone().add(V(0, 4.5, 0)), { size: 11, font: "900 120px D" })));
HA.position.set(23, 0, -22.5);   // the live half adder is the 4th tile of the row
tiles[3].visible = false;
// ------------------------------------------------ skyline (e3) that swarms into the ALU (e4)
const SX = 64, SZ = 36, SP = 2.4, NS = SX * SZ;
const SKY = new THREE.Group(); SKY.position.set(0, 0, -420); E.add(SKY);
const colM = new THREE.MeshPhysicalMaterial({ color: 0x3d4450, metalness: 0.9, roughness: 0.34, emissive: 0xffa040, emissiveIntensity: 0.6 });
colM.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\n#ifdef USE_COLOR\n totalEmissiveRadiance *= (1.0 - vColor.b);\n#endif"); };
const cols = new THREE.InstancedMesh(new RoundedBoxGeometry(1, 1, 1, 2, 0.08), colM, NS); cols.castShadow = true; cols.receiveShadow = true; SKY.add(cols);
const cell = []; const rs = R(77);
for (let i = 0; i < SX; i++) for (let j = 0; j < SZ; j++) cell.push({ x: (i - SX / 2 + 0.5) * SP, z: (j - SZ / 2 + 0.5) * SP, r: rs(),
  bx: ((cell.length % 16) - 7.5) * 1.05, by: Math.floor(cell.length / 256) * 1.05 + 1.6, bz: (Math.floor(cell.length / 16) % 16 - 7.5) * 1.05 });
for (let i = 0; i < NS; i++) cols.setColorAt(i, new THREE.Color(1, 1, 1));
const shell = new THREE.Mesh(new RoundedBoxGeometry(19, 11.6, 19, 4, 1.2), new THREE.MeshPhysicalMaterial({ color: 0x9fb0c4, metalness: 0.2, roughness: 0.08, transmission: 0.85, thickness: 2, transparent: true, opacity: 0.0, clearcoat: 1 }));
shell.position.y = 5.4; SKY.add(shell);
const lid = new THREE.Mesh(new RoundedBoxGeometry(19.4, 1.2, 19.4, 4, 0.5), new THREE.MeshPhysicalMaterial({ color: 0x2a3340, metalness: 1, roughness: 0.28 })); lid.position.y = 11.8; SKY.add(lid);
const aluTag = label(SKY, V(0, 16, 0), { size: 13, font: "900 140px D", color: "#ffb347" });
const skyH = (c, t) => { const a = Math.sin(c.x * 0.09 + t * 2.1) * Math.cos(c.z * 0.13 - t * 1.4), b = Math.sin(Math.hypot(c.x, c.z) * 0.12 - t * 3.2);
  return 1.2 + Math.max(0, (a * 0.55 + b * 0.45 + 0.35)) * 16 * (0.6 + c.r * 0.4); };

hudEl("eq", `<div id="eqT" style="font:800 104px/1 D;color:#fff;text-align:center;letter-spacing:.02em;text-shadow:0 6px 30px rgba(0,0,0,.6)">1 + 1 =</div><div id="eqS" style="font:600 32px/1.4 M;color:#ffb347;text-align:center;letter-spacing:.18em;margin-top:16px"></div>`, { left: "0px", right: "0px", top: "140px" });
hudEl("alu", `<div style="font:600 34px/1.4 M;color:#ffb347;text-align:center;letter-spacing:.22em">ARITHMETIC · LOGIC · UNIT</div>`, { left: "0px", right: "0px", top: "230px" });

function setup(o, Rr = 60) { E.visible = true; circuitLights(o, Rr); H.bloom.strength = 0.36; }
const big = (L, v, on) => L.set(String(v), on ? "#ffb347" : "#7d8ca0");

/** e1: 1 + 1 → 10 through the real gates */
function add(t, ta, tb) {
  setup(W(23, 0, -22.5), 40); HA.visible = true; TILES.visible = false; SKY.visible = false;
  bits.A.concat(bits.B, bits.R).forEach((m) => (m.visible = false)); [...bitL.A, ...bitL.B, ...bitL.R].forEach((l) => (l.sp.visible = false));
  halfAdder(t, at("e1") + 0.7);
  const u = ease(prog(t, ta, at("e1") + 2.6));
  look(W(23 + lerp(-2, -3, u), lerp(26, 58, u), -22.5 + lerp(30, 34, u)), W(23 - 2, 0, -22.5 + lerp(10, -3, u)), 44);
  hudShow("eq", win(t, at("e1") + 0.3, tb, 0.25, 0.25)); const done = t > at("e1") + 2.3;
  H.$("eqT").innerHTML = done ? `1 + 1 = <span style="color:#ffb347">10</span>` : "1 + 1 =";
  H.$("eqS").textContent = done ? "10 IN BINARY = 2" : "";
}
function halfAdder(t, t0, a = 1, b = 1) {
  const on = t > t0; [pA, pB].forEach((p) => (p.material.emissiveIntensity = on ? 0.45 : 0));
  lA.set(`A = ${on ? a : 0}`, on ? "#ffb347" : "#9fb3c9"); lB.set(`B = ${on ? b : 0}`, on ? "#ffb347" : "#9fb3c9");
  const f = (w, s, d = 0.45) => { const r = flow(t, [[s, null]], d); w.set(r.p, r.a, t); };
  f(Wd.A1, t0); f(Wd.A2, t0, 0.55); f(Wd.B1, t0); f(Wd.B2, t0, 0.3);
  const t1 = t0 + 0.6, t2 = t1 + 0.55, t3 = t2 + 0.5;
  gAND1.set(t > t1 ? 1 : 0); gOR.set(t > t1 ? 1 : 0); gNOT.set(0); gAND2.set(0);
  f(Wd.andN, t1, 0.3); f(Wd.andC, t1, 0.9); f(Wd.orO, t1, 0.7); Wd.notO.set(1, 0.0, t); Wd.sum.set(0, 0, t);
  const cOn = t > t1 + 0.9; pC.material.emissiveIntensity = cOn ? 0.6 : 0; pS.material.emissiveIntensity = 0;
  big(lC, t > t3 ? 1 : "", true); big(lS, t > t3 ? 0 : "", false);
}
/** e2: pull back — the adder is one tile of a 4-bit unit; it runs − × ÷ */
const EQ = [["5 + 3 = 8", [0, 1, 0, 1], [0, 0, 1, 1], [0, 1, 0, 0, 0]], ["8 − 3 = 5", [1, 0, 0, 0], [0, 0, 1, 1], [0, 0, 1, 0, 1]],
  ["4 × 3 = 12", [0, 1, 0, 0], [0, 0, 1, 1], [0, 1, 1, 0, 0]], ["15 ÷ 3 = 5", [1, 1, 1, 1], [0, 0, 1, 1], [0, 0, 1, 0, 1]]];
function more(t, ta, tb) {
  setup(W(0, 0, 0), 90); HA.visible = true; TILES.visible = true; SKY.visible = false;
  bits.A.concat(bits.B, bits.R).forEach((m) => (m.visible = true)); [...bitL.A, ...bitL.B, ...bitL.R].forEach((l) => (l.sp.visible = true));
  halfAdder(t, -10);
  const d = H.L.e2.dur, t0 = at("e2"), marks = [ta, t0 + d * 0.34, t0 + d * 0.55, t0 + d * 0.78];
  let k = 0; marks.forEach((m, i) => { if (t >= m) k = i; });
  const [txt, A, B, Rr] = EQ[k], since = t - marks[k];
  for (let i = 0; i < 4; i++) { const rip = clamp((since - (3 - i) * 0.09) / 0.12); bits.A[i].material.emissiveIntensity = A[i] * 0.6; bits.B[i].material.emissiveIntensity = B[i] * 0.6;
    big(bitL.A[i], A[i], A[i]); big(bitL.B[i], B[i], B[i]); tiles[i].material.emissiveIntensity = 0.35 + 1.2 * Math.max(0, 1 - Math.abs(since - (3 - i) * 0.09 - 0.1) * 5) * (since < 0.8 ? 1 : 0); }
  for (let i = 0; i < 5; i++) { const shown = since > 0.15 + (4 - i) * 0.07; bits.R[i].material.emissiveIntensity = shown ? Rr[i] * 0.7 : 0; big(bitL.R[i], shown ? Rr[i] : "", Rr[i]); }
  const u = ease(prog(t, ta, ta + 1.4));
  look(W(lerp(20, 0, u), lerp(58, 165, u), lerp(11.5, 92, u)), W(lerp(21, 0, u), 0, lerp(-25.5, -4, u)), 44);
  hudShow("eq", win(t, ta + 0.1, tb, 0.25, 0.25)); H.$("eqT").innerHTML = txt.replace(/= (\d+)/, `= <span style="color:#ffb347">$1</span>`); H.$("eqS").textContent = "";
}
/** e3: a skyline of circuits pulsing — "it can do anything" */
function sky(t, ta, tb) {
  setup(W(0, 0, -420), 90); HA.visible = TILES.visible = false; SKY.visible = true; bits.A.concat(bits.B, bits.R).forEach((m) => (m.visible = false)); [...bitL.A, ...bitL.B, ...bitL.R].forEach((l) => (l.sp.visible = false));
  swarm(t, 0); shell.material.opacity = 0; lid.visible = false; aluTag.sp.visible = false;
  const u = ease(prog(t, ta, tb));
  look(W(lerp(-40, 30, u), lerp(14, 30, u), -420 + lerp(70, 64, u)), W(lerp(-10, 6, u), 4, -420 + lerp(-10, -16, u)), 46);
  H.bloom.strength = 0.34;
}
function swarm(t, k) {
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), c = new THREE.Color(), P = V(0, 0, 0), S = V(1, 1, 1);
  cell.forEach((cl, i) => { const h = skyH(cl, t); const s = clamp(k * 1.6 - (Math.hypot(cl.x, cl.z) / 90) * 0.6 - cl.r * 0.1), e = ease(s);
    P.set(lerp(cl.x, cl.bx, e), lerp(h / 2, cl.by, e) + Math.sin(e * Math.PI) * 18 * (0.5 + cl.r), lerp(cl.z, cl.bz, e));
    S.set(lerp(1.7, 0.9, e), lerp(h, 0.9, e), lerp(1.7, 0.9, e));
    Q.setFromEuler(new THREE.Euler(Math.sin(e * Math.PI) * (cl.r - 0.5) * 3, Math.sin(e * Math.PI) * cl.r * 4, 0));
    M.compose(P, Q, S); cols.setMatrixAt(i, M);
    const lit = s > 0 && s < 1 ? 1 : (s >= 1 ? 0.25 + 0.75 * (Math.sin(t * 9 + cl.r * 40) > 0.6 ? 1 : 0) : clamp((h - 15) / 5));
    c.setRGB(1, 1, 1 - lit); cols.setColorAt(i, c); });
  cols.instanceMatrix.needsUpdate = true; cols.instanceColor.needsUpdate = true;
}
/** e4: everything packs into one block → the ALU */
function alu(t, ta, tb) {
  setup(W(0, 0, -420), 90); HA.visible = TILES.visible = false; SKY.visible = true; bits.A.concat(bits.B, bits.R).forEach((m) => (m.visible = false)); [...bitL.A, ...bitL.B, ...bitL.R].forEach((l) => (l.sp.visible = false));
  const sc = Math.min(1, (tb - ta) / 4.6);                     /* the swarm, lid and label fit a shorter shot */
  const k = prog(t, ta, ta + 3.0 * sc); swarm(t, k);
  const cl = smooth(prog(t, ta + 2.8 * sc, ta + 3.6 * sc)); shell.material.opacity = cl * 0.55; lid.visible = cl > 0; lid.position.y = lerp(30, 11.8, out(cl)); lid.material.opacity = 1;
  aluTag.sp.visible = true; aluTag.set("ALU", "#ffb347", smooth(prog(t, ta + 3.5 * sc, ta + 3.9 * sc)));
  const u = ease(prog(t, ta, tb));
  look(W(lerp(30, 22, u), lerp(30, 26, u), -420 + lerp(64, 30, u)), W(0, lerp(4, 6, u), -420), lerp(46, 40, u));
  hudShow("alu", win(t, ta + 3.6 * sc, tb + 0.4, 0.3, 0.2));
  H.bloom.strength = 0.42;
}
export const ACT_E = { groups: [E], add, more, sky, alu };
