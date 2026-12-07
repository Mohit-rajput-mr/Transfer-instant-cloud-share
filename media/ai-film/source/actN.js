// ACT N — the network of weights (n1–n4), attention inside a layer (at1–at2), the score for every word (p1–p2), and
// training (r1–r4) on the same network. GPT-3 facts: 175 billion weights, 96 layers, 50,257 tokens it can output.
import { THREE, H, RoundedBoxGeometry } from "./kit/hd.js";
import { G, R } from "./common.js";
import { studioAt, label3d, face, tile, fmt } from "./ui.js";
const { V, clamp, ease, smooth, out, lerp, win, prog, look, hudEl, hudShow } = H;
const O = V(400, 0, 0); const N = G("N"); N.position.copy(O);
const W = (v) => v.clone().add(O);
// ---------------------------------------------------------------- the network: 12 visible layers × 20×20 neurons
const NL = 12, NG = 20, SP = 0.12, LZ = 0.62, nN = NL * NG * NG;
const nodeG = new THREE.SphereGeometry(0.022, 10, 8);
const nodes = new THREE.InstancedMesh(nodeG, new THREE.MeshBasicMaterial({ toneMapped: false }), nN); nodes.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(nN * 3), 3); N.add(nodes);
const nodeP = []; const dm = new THREE.Object3D();
for (let l = 0; l < NL; l++) for (let i = 0; i < NG; i++) for (let j = 0; j < NG; j++) { const p = V((i - NG / 2 + 0.5) * SP, (j - NG / 2 + 0.5) * SP, (l - NL / 2 + 0.5) * LZ); nodeP.push(p); dm.position.copy(p); dm.updateMatrix(); nodes.setMatrixAt(nodeP.length - 1, dm.matrix); }
nodes.instanceMatrix.needsUpdate = true;
// layer plates: thin glass panels with a fine grid
const plateTex = H.canvasTex(512, 512, (g, w, h) => { g.fillStyle = "rgba(40,80,140,0.10)"; g.fillRect(0, 0, w, h); g.strokeStyle = "rgba(120,180,255,0.35)"; g.lineWidth = 2; g.strokeRect(2, 2, w - 4, h - 4); g.strokeStyle = "rgba(120,180,255,0.10)"; g.lineWidth = 1; for (let i = 0; i <= 20; i++) { g.beginPath(); g.moveTo(i * w / 20, 0); g.lineTo(i * w / 20, h); g.stroke(); g.beginPath(); g.moveTo(0, i * h / 20); g.lineTo(w, i * h / 20); g.stroke(); } });
const plates = []; for (let l = 0; l < NL; l++) { const p = new THREE.Mesh(new THREE.PlaneGeometry(NG * SP + 0.1, NG * SP + 0.1), new THREE.MeshBasicMaterial({ map: plateTex, transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false })); p.position.z = (l - NL / 2 + 0.5) * LZ; N.add(p); plates.push(p); }
// connections between neighbouring layers (a random subset), drawn additive; pulses run along them
const NCON = 5000, rnd = R(21); const cA = [], cB = [];
const segP = new Float32Array(NCON * 6), segC = new Float32Array(NCON * 6);
for (let k = 0; k < NCON; k++) { const l = Math.floor(rnd() * (NL - 1)); const a = l * NG * NG + Math.floor(rnd() * NG * NG), b = (l + 1) * NG * NG + Math.floor(rnd() * NG * NG); cA.push(a); cB.push(b);
  segP.set([nodeP[a].x, nodeP[a].y, nodeP[a].z, nodeP[b].x, nodeP[b].y, nodeP[b].z], k * 6); }
const segs = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(segP, 3)).setAttribute("color", new THREE.BufferAttribute(segC, 3)), new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })); N.add(segs);
const NP = 1600; const pulseP = new Float32Array(NP * 3); const pulses = new THREE.Points(new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(pulseP, 3)), new THREE.PointsMaterial({ color: new THREE.Color(0x9fe6ff).multiplyScalar(3), size: 0.05, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
  map: H.canvasTex(64, 64, (g) => { const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, "#fff"); gr.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); }) })); N.add(pulses);
const pr = Array.from({ length: NP }, () => [Math.floor(rnd() * NCON), rnd()]);
const C = new THREE.Color();
/** light the network: wave = position of the activation front along z (0..1), err = red backward wave (training), calm = order */
function paint(t, wave, mode = "fwd", order = 0) {
  const zf = lerp(-NL / 2 * LZ - 0.5, NL / 2 * LZ + 0.5, wave);
  for (let i = 0; i < nN; i++) { const p = nodeP[i]; const d = mode === "fwd" ? zf - p.z : p.z - zf; const lit = d > 0 ? Math.exp(-d * 0.6) : 0;
    const h = Math.sin(i * 12.9898 + Math.floor(t * 6) * 3.1) * 43758.5; const fl = h - Math.floor(h);
    const act = lit * (order > 0 ? lerp(fl, (Math.sin(p.x * 9 + p.y * 7 + p.z * 3) > 0.3 ? 1 : 0.1), order) : fl);
    if (mode === "fwd") C.setRGB(0.08 + act * 1.2, 0.18 + act * 2.0, 0.35 + act * 2.6); else C.setRGB(0.12 + act * 3.0, 0.1 + act * 0.4, 0.14 + act * 0.4);
    nodes.setColorAt(i, C); }
  nodes.instanceColor.needsUpdate = true;
  for (let k = 0; k < NCON; k++) { const z = nodeP[cA[k]].z; const d = mode === "fwd" ? zf - z : z - zf; const a = d > 0 ? Math.exp(-d * 0.8) * 0.5 : 0.03;
    if (mode === "fwd") segC.set([a * 0.3, a * 0.7, a, a * 0.3, a * 0.7, a], k * 6); else segC.set([a, a * 0.15, a * 0.2, a, a * 0.15, a * 0.2], k * 6); }
  segs.geometry.attributes.color.needsUpdate = true;
  pulses.material.color.set(mode === "fwd" ? 0x9fe6ff : 0xff5a6a).multiplyScalar(3);
  for (let i = 0; i < NP; i++) { const [k, ph] = pr[i]; let f = (ph + t * 1.4) % 1; if (mode !== "fwd") f = 1 - f; const a = nodeP[cA[k]], b = nodeP[cB[k]];
    const z = lerp(a.z, b.z, f); const vis = mode === "fwd" ? z < zf : z > zf; const p = vis ? a.clone().lerp(b, f) : V(0, -999, 0); pulseP.set([p.x, p.y, p.z], i * 3); }
  pulses.geometry.attributes.position.needsUpdate = true;
}
// ---------------------------------------------------------------- one dial (a single weight), machined like an instrument knob
const DIAL = new THREE.Group(); N.add(DIAL); DIAL.position.set(0, 0, 30);
{ const pts = []; for (let i = 0; i <= 60; i++) { const y = i / 60 * 0.5; const r = 0.62 - 0.05 * Math.pow(i / 60, 3) + (i > 4 && i < 50 ? 0.012 * (Math.sin(i * 2.6) > 0 ? 1 : 0) : 0); pts.push(new THREE.Vector2(r, y)); } pts.push(new THREE.Vector2(0, 0.5));
  const knurl = H.canvasTex(1024, 64, (g, w, h) => { g.fillStyle = "#888"; g.fillRect(0, 0, w, h); for (let x = 0; x < w; x += 8) { g.fillStyle = "#555"; g.fillRect(x, 0, 3, h); } });
  const knob = new THREE.Mesh(new THREE.LatheGeometry(pts, 160), new THREE.MeshPhysicalMaterial({ color: 0xc9ced6, metalness: 1, roughness: 0.25, bumpMap: knurl, bumpScale: 0.6, clearcoat: 0.3 })); knob.rotation.x = Math.PI / 2; DIAL.add(knob); DIAL.userData.knob = knob;
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.01, 96), new THREE.MeshPhysicalMaterial({ color: 0x1a1d22, metalness: 0.6, roughness: 0.35, clearcoat: 1 })); cap.rotation.x = Math.PI / 2; cap.position.z = 0.505; knob.add(cap); cap.rotation.set(0, 0, 0); cap.position.set(0, 0.505, 0);
  const mark = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.012, 0.36), H.glow(0xffb347, 4)); mark.position.set(0, 0.512, -0.22); knob.add(mark);
  const ring = new THREE.Group(); DIAL.add(ring);
  for (let i = 0; i <= 40; i++) { const a = lerp(-2.4, 2.4, i / 40); const tk = new THREE.Mesh(new THREE.BoxGeometry(i % 5 ? 0.012 : 0.022, i % 5 ? 0.07 : 0.12, 0.01), H.glow(0xdfe8f2, i % 5 ? 1.2 : 2)); tk.position.set(Math.sin(a) * 0.8, Math.cos(a) * 0.8, 0); tk.rotation.z = -a; ring.add(tk); }
  const base = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.05, 0.06, 96), new THREE.MeshPhysicalMaterial({ color: 0x0d1015, metalness: 0.5, roughness: 0.4 })); base.rotation.x = Math.PI / 2; base.position.z = -0.04; DIAL.add(base); }
const dialT = label3d("WEIGHT 1.37", 0.16, { font: "M", weight: 700, color: "#ffb347" }); DIAL.add(dialT); dialT.position.set(0, 1.08, 0);
const inT = label3d("0.82", 0.24, { font: "D", weight: 800, color: "#7fd3ff" }); DIAL.add(inT);
const outT = label3d("1.12", 0.24, { font: "D", weight: 800, color: "#6fffb0" }); DIAL.add(outT);
const sumT = label3d("+  others", 0.16, { color: "#9aa6b2" }); DIAL.add(sumT);
const xT = label3d("×", 0.3, { font: "D", weight: 800, color: "#fff" }); DIAL.add(xT);
hudEl("wts", `<div style="text-align:center"><div id="wtsN" style="font:800 96px/1 D;color:#fff;text-shadow:0 6px 30px rgba(0,0,0,.6)">0</div><div id="wtsK" style="font:700 30px/1.4 M;color:#7fd3ff;letter-spacing:.2em;margin-top:8px">WEIGHTS</div></div>`, { left: "0px", right: "0px", top: "1440px" });
hudEl("eq", `<div style="font:800 64px/1 D;color:#fff;text-align:center;text-shadow:0 6px 30px rgba(0,0,0,.7)"><span style="color:#7fd3ff">0.82</span> × <span style="color:#ffb347">1.37</span> = <span style="color:#6fffb0">1.12</span></div><div style="font:700 28px/1.5 M;color:#9aa6b2;letter-spacing:.18em;text-align:center;margin-top:12px">MULTIPLY · THEN ADD</div>`, { left: "0px", right: "0px", top: "1450px" });

function base(o) { N.visible = true; studioAt(O, o); for (const c of N.children) c.visible = false; }
function showNet() { nodes.visible = segs.visible = pulses.visible = true; plates.forEach((p) => (p.visible = true)); }
/** n1: numbers flow in and through the layers */
function net(t, ta, tb) {
  base({ bloom: 0.55 }); showNet(); const k = prog(t, ta, tb);
  paint(t, prog(t, ta, tb - 0.4));
  const a = lerp(-0.9, -0.35, ease(k)); const r = lerp(7.5, 6.0, ease(k)); look(W(V(Math.sin(a) * r, lerp(1.6, 0.9, k), Math.cos(a) * r)), W(V(0, 0, 0)), 40);
}
/** n2: pull back; 175 billion counter; the 12 layers repeat into a tower */
function count(t, ta, tb) {
  base({ bloom: 0.55 }); showNet(); const k = prog(t, ta, tb);
  paint(t, 1);
  const a = -0.35 - k * 0.5, r = lerp(6.0, 11.0, ease(k)); look(W(V(Math.sin(a) * r, lerp(0.9, 2.5, k), Math.cos(a) * r)), W(V(0, 0, 0)), 40);
  hudShow("wts", win(t, ta + 0.2, tb, 0.3, 0.3)); H.$("wtsN").textContent = fmt(Math.pow(prog(t, ta + 0.2, tb - 0.8), 0.35) * 175e9); H.$("wtsK").textContent = "WEIGHTS · GPT-3";
}
/** n3: one dial: 0.82 comes in, × the weight 1.37, out goes 1.12, added to the others */
function dial(t, ta, tb) {
  base({ key: 2.4, bloom: 0.5 }); DIAL.visible = true; const k = prog(t, ta, tb);
  DIAL.userData.knob.rotation.y = lerp(-1.2, 0.6, ease(prog(t, ta, ta + 1.2)));
  const f = prog(t, ta + 0.8, tb - 0.6);
  inT.visible = true; inT.position.set(lerp(-1.3, -0.95, ease(clamp(f * 2.5))), lerp(1.4, 0.75, ease(clamp(f * 2.5))), 0.3); inT.material.opacity = clamp(f * 5);
  xT.visible = false; sumT.visible = false; if (0) xT.visible = f > 0.3; xT.position.set(-1.25, 0.42, 0.6); xT.material.opacity = smooth(prog(f, 0.3, 0.4));
  outT.visible = f > 0.5; outT.position.set(lerp(0.7, 0.95, ease(prog(f, 0.5, 0.8))), lerp(-0.6, -1.25, ease(prog(f, 0.5, 0.8))), 0.3); outT.material.opacity = smooth(prog(f, 0.5, 0.6));
  if (0) sumT.visible = f > 0.75; sumT.position.set(1.3, -1.75, 0.3); sumT.material.opacity = smooth(prog(f, 0.75, 0.9));
  dialT.visible = true;
  look(W(V(lerp(0.7, -0.2, k), lerp(0.2, -0.2, k), 30 + lerp(8.6, 9.4, k))), W(V(0.0, -0.75, 30)), 34);
  hudShow("eq", win(t, ta + 1.4, tb, 0.3, 0.3));
}
/** n4: back to the network, everything fires; counter of multiply-adds for ONE word */
function fire(t, ta, tb) {
  base({ bloom: 0.7 }); showNet(); const k = prog(t, ta, tb);
  paint(t * 2.2, (prog(t, ta, tb) * 2.4) % 1.2);
  const a = 0.4 + k * 0.8, r = lerp(5.0, 4.2, k); look(W(V(Math.sin(a) * r, 0.5, Math.cos(a) * r)), W(V(0, 0, 0)), 42);
  hudShow("wts", win(t, ta + 0.2, tb, 0.3, 0.3)); H.$("wtsN").textContent = fmt(Math.pow(prog(t, ta + 0.4, tb - 0.4), 0.35) * 175e9); H.$("wtsK").textContent = "MULTIPLY-ADDS · FOR ONE WORD";
}
export const NET = { paint, showNet, nodes, segs, pulses, plates, NL, LZ };
export const ACT_N = { groups: [N], net, count, dial, fire, base, W, O };
