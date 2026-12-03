// ACT D — logic gates (lines d1–d5). Current is light flowing through copper; each switch is a transistor (gate drops and
// glows = ON). AND = two switches in a row, OR = side by side, NOT = a switch that steals the current to ground.
// Then the gate symbol is drawn in light around the real circuit, and the camera rises over a field of gates.
// Set at y = -200 (near the origin for precision). Circuits run up the portrait screen (input near camera at +z).
import { THREE, H } from "./kit/hd.js";
import { G, R } from "./common.js";
import { wire, lightLine, flow, live, floor, switchModel, lamp, label, symbolPts, symbolGeo, circuitLights } from "./circuit.js";
const { V, clamp, ease, smooth, out, lerp, win, prog, at, end, look, hudEl, hudShow } = H;
const D = G("D"); const O = V(0, -200, 0); D.position.copy(O);
const W = (x, y, z) => V(x, y, z).add(O);
floor(D, 700, 9, 5).position.x = 120;

const Y = 0.7;   // wire height
const p3 = (x, z) => V(x, Y, z);
function source(parent, x, z) {   // power pad: a bright terminal marked +
  const m = new THREE.Mesh(new THREE.CylinderGeometry(2.0, 2.2, 1.0, 40), new THREE.MeshPhysicalMaterial({ color: 0xd2d7de, metalness: 1, roughness: 0.2, emissive: 0x2a7fff, emissiveIntensity: 0.25 }));
  m.position.set(x, 0.5, z); m.castShadow = true; parent.add(m);
  label(parent, V(x, 2.0, z + 0.2), { size: 4, font: "800 120px D", color: "#9fd3ff" }).set("+");
}
// ------------------------------------------------ AND: in a row
const AND = new THREE.Group(); D.add(AND);
source(AND, 0, 20);
const aw = [wire(AND, [p3(0, 18), p3(0, 9.4)]), wire(AND, [p3(0, 4.6), p3(0, -2.4)]), wire(AND, [p3(0, -7.2), p3(0, -14.5)])];
const aA = switchModel(AND, V(0, 0, 7)), aB = switchModel(AND, V(0, 0, -4.8)), aL = lamp(AND, V(0, 0, -17));
const aTagA = label(AND, V(4.6, 2.6, 7.6), { size: 5.5, bg: "rgba(10,14,22,.85)", font: "700 96px D" }), aTagB = label(AND, V(4.6, 2.6, -4.2), { size: 5.5, bg: "rgba(10,14,22,.85)", font: "700 96px D" });
const aSym = lightLine(AND, symbolPts("and", 22).map((p) => p.add(V(0, 0, -1.5))), { r: 0.14 });
// ------------------------------------------------ OR: side by side
const OR = new THREE.Group(); OR.position.x = 80; D.add(OR);
source(OR, 0, 20);
const ow = { trunk: wire(OR, [p3(0, 18), p3(0, 13)]), la: wire(OR, [p3(0, 13), p3(-6, 13), p3(-6, 6.6)]), lb: wire(OR, [p3(0, 13), p3(6, 13), p3(6, 6.6)]),
  ra: wire(OR, [p3(-6, -0.6), p3(-6, -6), p3(0, -6)]), rb: wire(OR, [p3(6, -0.6), p3(6, -6), p3(0, -6)]), out: wire(OR, [p3(0, -6), p3(0, -14.5)]) };
const oA = switchModel(OR, V(-6, 0, 3)), oB = switchModel(OR, V(6, 0, 3)), oL = lamp(OR, V(0, 0, -17));
const oTagA = label(OR, V(-11.5, 2.2, 3), { size: 5.5, bg: "rgba(10,14,22,.85)", font: "700 96px D" }), oTagB = label(OR, V(11.5, 2.2, 3), { size: 5.5, bg: "rgba(10,14,22,.85)", font: "700 96px D" });
const oSym = lightLine(OR, symbolPts("or", 22).map((p) => p.add(V(0, 0, -1.5))), { r: 0.14 });
// ------------------------------------------------ NOT: a switch to ground; when it's ON the current takes the short way down
const NT = new THREE.Group(); NT.position.x = 160; D.add(NT);
source(NT, 0, 20);
const nw = { trunk: wire(NT, [p3(0, 18), p3(0, 4)]), up: wire(NT, [p3(0, 4), p3(0, -14.5)]), gnd: wire(NT, [p3(0, 4), p3(4.2, 4)]), gnd2: wire(NT, [p3(8.8, 4), p3(12, 4), V(12, -3, 4)]) };
const nS = switchModel(NT, V(6.5, 0, 4), "x"), nL = lamp(NT, V(0, 0, -17));
{ const gm = new THREE.MeshPhysicalMaterial({ color: 0x8a93a0, metalness: 1, roughness: 0.3 }); for (let i = 0; i < 3; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(3.6 - i * 1.1, 0.35, 0.45), gm); b.position.set(12, 0.2 - i * 0.0, 5.6 + i * 0.9); NT.add(b); } }
const nGnd = label(NT, V(12, 2.0, 9.2), { size: 7, font: "700 70px M", color: "#9fb3c9" }); nGnd.set("GROUND");
const nTag = label(NT, V(6.5, 3.4, -0.6), { size: 5.5, bg: "rgba(10,14,22,.85)", font: "700 96px D" });
const nSym = lightLine(NT, symbolPts("not", 17).map((p) => p.add(V(0, 0, -2))), { r: 0.14 });
// ------------------------------------------------ field of gates (d5): plates of AND / OR / NOT wired on a grid, signals racing
const F = new THREE.Group(); F.position.x = 420; D.add(F);
const FN = 34, FS = 9; const rf = R(31);
const plate = new THREE.MeshPhysicalMaterial({ color: 0xd9a441, metalness: 1, roughness: 0.3, emissive: 0xff9a2a, emissiveIntensity: 0.0 });
// per-instance glow: instance colour blue channel 1 → dark, 0 → lit (emissive × (1 − b)); the gold barely changes
plate.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\n#ifdef USE_COLOR\n totalEmissiveRadiance *= (1.0 - vColor.b);\n#endif"); };
const kinds = ["and", "or", "not"].map((k) => new THREE.InstancedMesh(symbolGeo(k, 4.2, 0.5), plate, FN * FN));
kinds.forEach((m) => { m.count = 0; m.castShadow = true; m.receiveShadow = true; F.add(m); });
const cells = [];
for (let i = 0; i < FN; i++) for (let j = 0; j < FN; j++) { const k = Math.floor(rf() * 3); const M = kinds[k]; const x = (i - FN / 2) * FS, z = (j - FN / 2) * FS;
  M.setMatrixAt(M.count, new THREE.Matrix4().makeTranslation(x, 0.1, z)); M.setColorAt(M.count, new THREE.Color(1, 1, 1)); cells.push({ k, n: M.count, x, z, ph: rf() }); M.count++; }
kinds.forEach((m) => { m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; });
// wires between gates: one merged tube mesh per row/column with a flowing pulse shader driven by world position
const fwMat = new THREE.ShaderMaterial({ uniforms: { uT: { value: 0 }, uR: { value: 0 } },
  vertexShader: `varying vec3 vP; void main(){ vec4 w = modelMatrix * vec4(position,1.0); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
  fragmentShader: `uniform float uT, uR; varying vec3 vP; float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233))) * 43758.5453); }
    void main(){ vec2 q = vP.xz; float lane = floor(q.x / 9.0 + 0.5) * 7.0 + floor(q.y / 9.0 + 0.5) * 13.0; float s = q.x + q.y;
      float pulse = pow(max(0.0, 1.0 - abs(fract(s / 60.0 - uT * (0.4 + h(vec2(lane)) * 0.5) + h(vec2(lane, 3.0))) - 0.5) * 6.0), 2.0);
      float reach = smoothstep(uR, uR - 40.0, length(q));
      vec3 c = mix(vec3(0.55,0.33,0.16) * 0.5, vec3(1.8,1.05,0.45), pulse) * mix(0.25, 1.0, reach);
      gl_FragColor = vec4(c, 1.0); }`, toneMapped: false });
{ const tubes = [];
  for (let i = 0; i < FN; i++) { const x = (i - FN / 2) * FS; tubes.push(new THREE.TubeGeometry(new THREE.LineCurve3(V(x, 0.35, (-FN / 2) * FS), V(x, 0.35, (FN / 2) * FS)), 200, 0.22, 6)); }
  for (let j = 0; j < FN; j++) { const z = (j - FN / 2) * FS + FS / 2; tubes.push(new THREE.TubeGeometry(new THREE.LineCurve3(V((-FN / 2) * FS, 0.3, z), V((FN / 2) * FS, 0.3, z)), 200, 0.18, 6)); }
  const { mergeGeometries } = await import("three/addons/utils/BufferGeometryUtils.js");
  F.add(new THREE.Mesh(mergeGeometries(tubes), fwMat)); }

// ------------------------------------------------ HUD: big gate name like a chapter word
hudEl("gname", `<div id="gN" style="font:900 150px/1 D;color:#fff;text-align:center;letter-spacing:.04em;text-shadow:0 0 40px rgba(255,180,80,.55)">AND</div>`, { left: "0px", right: "0px", top: "150px" });
const tagSet = (L, name, v) => L.set(`${name} = ${v ? 1 : 0}`, v ? "#ffb347" : "#9fb3c9");

function setup(t) { D.visible = true; circuitLights(O.clone().add(V(0, 0, 0)), 60); H.bloom.strength = 0.36; }
const keyAt = (x) => { H.key.position.copy(O).add(V(x + 30, 60, 42)); H.key.target.position.copy(O).add(V(x, 0, 0)); };

/** d1–d2: AND. d1: A turns on (current stops at B), then B (lamp lights). d2: symbol drawn round it */
function and(t, ta, tb) {
  setup(t); keyAt(0);
  const t1 = at("d1"), tA = t1 + 1.3, tB = t1 + Math.min(3.6, H.L.d1.dur * 0.62), tE = end("d2") + 2;
  const sA = smooth(prog(t, tA - 0.15, tA + 0.15)), sB = smooth(prog(t, tB - 0.15, tB + 0.15)); aA.set(sA); aB.set(sB);
  const f0 = flow(t, [[t1 + 0.2, null]], 0.5), f1 = flow(t, [[tA + 0.15, null]], 0.5), f2 = flow(t, [[tB + 0.15, null]], 0.5);
  aw[0].set(f0.p, f0.a, t); aw[1].set(f1.p, f1.a, t); aw[2].set(f2.p, f2.a, t);
  aL.set(smooth(prog(t, tB + 0.55, tB + 0.8)) * (1 + 0.04 * Math.sin(t * 40)));
  tagSet(aTagA, "A", sA > 0.5); tagSet(aTagB, "B", sB > 0.5);
  const sym = prog(t, at("d2") - 0.05, at("d2") + 0.9); aSym.set(ease(sym), sym > 0 ? 1 : 0);
  // camera: low over the input looking up the wire, then rises to see the whole gate as the symbol draws
  const u = ease(prog(t, ta, tB + 0.6)), v = ease(prog(t, at("d2") - 0.3, end("d2")));
  look(W(lerp(9, 4, u) - v * 4, lerp(10, 16, u) + v * 22, lerp(30, 26, u) + v * 4), W(0, 0, lerp(4, -3, u) + v * 0.5), lerp(42, 46, v));
  if (t > at("d2") - 0.1) { hudShow("gname", win(t, at("d2") + 0.05, tb, 0.25, 0.25)); H.$("gN").textContent = "AND"; }
}
/** d3: OR — A alone lights it, A off + B on still lights it; then the OR symbol */
function or(t, ta, tb) {
  setup(t); keyAt(80);
  const t0 = ta, tA = t0 + 0.7, tAoff = t0 + 2.6, tB = t0 + 2.2, tSym = at("d3") + H.L.d3.dur * 0.66;
  const sA = smooth(prog(t, tA - 0.15, tA + 0.15)) * (1 - smooth(prog(t, tAoff - 0.15, tAoff + 0.15))), sB = smooth(prog(t, tB - 0.15, tB + 0.15)); oA.set(sA); oB.set(sB);
  const tr = flow(t, [[t0, null]], 0.4); ow.trunk.set(tr.p, tr.a, t);
  const l = flow(t, [[t0 + 0.4, null]], 0.4); ow.la.set(l.p, l.a, t); ow.lb.set(l.p, l.a, t);
  const ra = flow(t, [[tA + 0.15, tAoff]], 0.4), rb = flow(t, [[tB + 0.15, null]], 0.4); ow.ra.set(ra.p, ra.a, t); ow.rb.set(rb.p, rb.a, t);
  const o = flow(t, [[tA + 0.55, null]], 0.4); ow.out.set(o.p, o.a, t);
  oL.set(smooth(prog(t, tA + 0.9, tA + 1.1)));
  tagSet(oTagA, "A", sA > 0.5); tagSet(oTagB, "B", sB > 0.5);
  const sym = prog(t, tSym, tSym + 0.9); oSym.set(ease(sym), sym > 0 ? 1 : 0);
  const u = ease(prog(t, ta, tb));
  look(W(80 + lerp(-8, 6, u), lerp(34, 40, u), lerp(30, 24, u)), W(80, 0, lerp(-1, -2, u)), 46);
  hudShow("gname", win(t, tSym + 0.1, tb, 0.25, 0.25)); if (t > tSym) H.$("gN").textContent = "OR";
}
/** d4: NOT — input 0: lamp on; input 1: the switch dumps the current to ground, lamp off */
function not(t, ta, tb) {
  setup(t); keyAt(160);
  const t0 = ta, tOn = t0 + 1.1, tOff = t0 + 2.5;
  const s = smooth(prog(t, tOn - 0.15, tOn + 0.15)) * (1 - smooth(prog(t, tOff - 0.15, tOff + 0.15))); nS.set(s);
  const tr = flow(t, [[t0 - 0.6, null]], 0.4); nw.trunk.set(tr.p, tr.a, t);
  const up = flow(t, [[t0 - 0.2, tOn + 0.05], [tOff + 0.1, null]], 0.4); nw.up.set(up.p, up.a, t);
  const g1 = flow(t, [[t0 - 0.2, null]], 0.25); nw.gnd.set(g1.p, g1.a, t);
  const g2 = flow(t, [[tOn + 0.1, tOff]], 0.3); nw.gnd2.set(g2.p, g2.a, t);
  nL.set(live(t, [[t0 + 0.15, tOn + 0.1], [tOff + 0.45, null]]) ? 1 : 0);
  nTag.set(`IN = ${s > 0.5 ? 1 : 0}`, s > 0.5 ? "#ffb347" : "#9fb3c9");
  const sym = prog(t, at("d4") + 0.2, at("d4") + 1.0); nSym.set(ease(sym), sym > 0 ? 1 : 0);
  const u = ease(prog(t, ta, tb));
  look(W(160 + lerp(10, 4, u), lerp(36, 42, u), lerp(28, 30, u)), W(160 + 3, 0, lerp(0, -1, u)), 46);
  hudShow("gname", win(t, at("d4") + 0.3, tb, 0.25, 0.25)); if (t > at("d4")) H.$("gN").textContent = "NOT";
}
/** d5: rise over a field of gates; signals race through it in waves */
function field(t, ta, tb) {
  setup(t); H.key.position.copy(O).add(V(420 + 60, 120, 80)); H.key.target.position.copy(O).add(V(420, 0, 0));
  Object.assign(H.key.shadow.camera, { left: -160, right: 160, top: 160, bottom: -160, near: 1, far: 500 }); H.key.shadow.camera.updateProjectionMatrix();
  const u = prog(t, ta, tb), e = ease(u);
  fwMat.uniforms.uT.value = t; fwMat.uniforms.uR.value = lerp(10, 260, out(u));
  const c = new THREE.Color();
  plate.emissiveIntensity = 0.9;
  for (const q of cells) { const d = Math.hypot(q.x, q.z), on = d < lerp(10, 260, out(u)) - 20 && Math.sin(t * 5 + q.ph * 30) > 0.2 ? 1 : 0; c.setRGB(1, 1, 1 - on); kinds[q.k].setColorAt(q.n, c); }
  kinds.forEach((m) => (m.instanceColor.needsUpdate = true));
  look(W(420 + lerp(4, 30, e), lerp(14, 150, e), lerp(22, 120, e)), W(420, 0, lerp(-6, -20, e)), lerp(46, 40, e));
  H.bloom.strength = 0.4;
}
export const ACT_D = { groups: [D], and, or, not, field };
