// ACT P — attention (at1–at2), the score for every word and the pick (p1–p2), and training (r1–r4).
import { THREE, H, RoundedBoxGeometry } from "./kit/hd.js";
import { G, R } from "./common.js";
import { studioAt, label3d, face, tile, fmt } from "./ui.js";
import { ACT_N, NET } from "./actN.js";
const { V, clamp, ease, smooth, out, lerp, win, prog, look, hudEl, hudShow } = H;
const O = V(600, 0, 0); const P = G("P"); P.position.copy(O); const W = (v) => v.clone().add(O);
function base(o) { P.visible = true; studioAt(O, o); for (const c of P.children) c.visible = false; }
// ---------------------------------------------------------------- attention: "I sat on the river bank"
const SENT = ["I", "sat", "on", "the", "river", "bank"], ATT = [0.04, 0.12, 0.07, 0.05, 0.62, 0.1];
const sT = SENT.map((w, i) => { const tl = tile(w, i === 5 ? "#ffb347" : i === 4 ? "#6fe3ff" : "#dfe8f2"); P.add(tl); return tl; });
const arcP = (i) => { const a = lerp(-1.05, 1.05, i / (SENT.length - 1)); return V(Math.sin(a) * 2.2, 0, -Math.cos(a) * 2.2 + 2.2); };
const beams = []; // from each word to every earlier word
for (let i = 1; i < SENT.length; i++) for (let j = 0; j < i; j++) { const a = arcP(i), b = arcP(j); const mid = a.clone().lerp(b, 0.5).add(V(0, 0.7 + Math.abs(i - j) * 0.3, 0));
  const curve = new THREE.QuadraticBezierCurve3(a.clone().add(V(0, 0.4, 0)), mid, b.clone().add(V(0, 0.4, 0)));
  const m = new THREE.Mesh(new THREE.TubeGeometry(curve, 48, 1, 8), new THREE.MeshBasicMaterial({ color: 0x6fe3ff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
  m.userData = { i, j, curve }; P.add(m); beams.push(m); }
const setBeam = (m, w, col, k) => { const r = 0.004 + w * 0.05; m.geometry.dispose(); m.geometry = new THREE.TubeGeometry(m.userData.curve, 48, r, 8); m.material.color.set(col).multiplyScalar(0.6 + w * 4); m.material.opacity = k; };
const pctL = ATT.map((a, j) => { const l = label3d(Math.round(a * 100) + "%", 0.2, { font: "D", weight: 800, color: j === 4 ? "#6fe3ff" : "#9aa6b2" }); P.add(l); return l; });
// the two meanings: a river with reeds (✓) and a stack of coins (✗)
const RIV = new THREE.Group(); P.add(RIV); RIV.position.set(-1.05, 2.6, 1.0);
{ const water = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.7, 40, 10), new THREE.MeshPhysicalMaterial({ color: 0x1d5a7a, roughness: 0.05, metalness: 0.1, clearcoat: 1, transparent: true, opacity: 0.92 })); water.rotation.x = -Math.PI / 2; RIV.add(water); RIV.userData.water = water;
  const bank = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.16, 0.45), new THREE.MeshStandardMaterial({ color: 0x3e6b2a, roughness: 0.9 })); bank.position.set(0, -0.02, 0.55); RIV.add(bank);
  const soil = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.2, 0.45), new THREE.MeshStandardMaterial({ color: 0x4a3524, roughness: 1 })); soil.position.set(0, -0.2, 0.55); RIV.add(soil);
  const r = R(3); for (let i = 0; i < 70; i++) { const h = 0.12 + r() * 0.22; const reed = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.007, h, 4), new THREE.MeshStandardMaterial({ color: r() < 0.5 ? 0x5f8a33 : 0x7a9a3a })); reed.position.set(-0.75 + r() * 1.5, 0.06 + h / 2, 0.38 + r() * 0.3); reed.rotation.z = (r() - 0.5) * 0.3; RIV.add(reed); } }
const COIN = new THREE.Group(); P.add(COIN); COIN.position.set(1.05, 2.6, 1.0);
{ const gold = H.metal(0xd9a640, 0.28); for (let s = 0; s < 3; s++) for (let i = 0; i < 6 + s * 2; i++) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.035, 48), gold); c.position.set((s - 1) * 0.36 + Math.sin(i) * 0.008, i * 0.037, (s % 2) * 0.12); COIN.add(c); } }
const tick = label3d("✓", 0.45, { font: "D", weight: 800, color: "#3dff8c" }), cross = label3d("✗", 0.45, { font: "D", weight: 800, color: "#ff3b4a" }); P.add(tick, cross);
/** at1: every word looks back at the others (all beams, gently pulsing) */
function attend(t, ta, tb) {
  base({ bloom: 0.6 }); const k = prog(t, ta, tb);
  sT.forEach((tl, i) => { tl.visible = true; tl.scale.setScalar(0.8); tl.position.copy(arcP(i)); tl.rotation.y = -lerp(-1.05, 1.05, i / 5) * 0.8; });
  beams.forEach((m) => { m.visible = true; const w = 0.2 + 0.2 * Math.sin(t * 3 + m.userData.i * 1.7 + m.userData.j); setBeam(m, w, 0x6fe3ff, smooth(prog(t, ta + 0.3 + m.userData.i * 0.15, ta + 0.9 + m.userData.i * 0.15)) * 0.8); });
  look(W(V(lerp(-1.0, 1.0, ease(k)), 3.0, lerp(12.6, 12.0, k))), W(V(0, 0.9, 1.0)), 40);
}
/** at2: "bank" looks hardest at "river" → the river meaning lights up, the money one fades */
function bank(t, ta, tb) {
  base({ bloom: 0.6 }); const k = prog(t, ta, tb);
  sT.forEach((tl, i) => { tl.visible = true; tl.scale.setScalar(0.8); tl.position.copy(arcP(i)); tl.rotation.y = -lerp(-1.05, 1.05, i / 5) * 0.8; });
  const f = smooth(prog(t, ta + 1.0, ta + 2.4));
  beams.forEach((m) => { m.visible = m.userData.i === 5; if (m.visible) setBeam(m, ATT[m.userData.j] * f + 0.02, m.userData.j === 4 ? 0x6fe3ff : 0xb8c4d0, 0.9); });
  pctL.forEach((l, j) => { l.visible = f > 0.2; const p = arcP(j); l.position.copy(p).add(V(0, -0.65, 0)); l.material.opacity = f; face(l); });
  const m = smooth(prog(t, ta + 2.6, ta + 3.6));
  RIV.visible = COIN.visible = m > 0; RIV.scale.setScalar(lerp(0.6, 1.0 + 0.15 * smooth(prog(t, ta + 4.0, ta + 5.0)), m)); COIN.scale.setScalar(m * lerp(1, 0.8, smooth(prog(t, ta + 4.0, ta + 5.0))));
  COIN.traverse((o) => { if (o.material) { o.material.transparent = true; o.material.opacity = lerp(1, 0.35, smooth(prog(t, ta + 4.0, ta + 5.0))); } });
  RIV.userData.water.position.y = Math.sin(t * 2) * 0.004;
  tick.visible = cross.visible = t > ta + 4.0; tick.position.copy(RIV.position).add(V(0, 0.75, 0)); cross.position.copy(COIN.position).add(V(0, 0.75, 0)); tick.material.opacity = cross.material.opacity = smooth(prog(t, ta + 4.0, ta + 4.4));
  look(W(V(lerp(0.6, 0.0, ease(k)), lerp(2.4, 3.2, k), lerp(12.6, 13.4, k))), W(V(0, lerp(0.8, 1.5, smooth(prog(t, ta + 2.4, ta + 3.6))), 1.0)), 40);
}
// ---------------------------------------------------------------- prediction: a score for every word, then the pick
const ROUNDS = [[["Because", 0.46], ["Sunlight", 0.17], ["The", 0.13], ["It's", 0.09], ["Light", 0.06], ["Air", 0.04], ["Blue", 0.03]],
  [["sunlight", 0.58], ["light", 0.21], ["the", 0.09], ["of", 0.05], ["air", 0.04], ["blue", 0.02], ["it", 0.01]],
  [["bounces", 0.39], ["scatters", 0.31], ["hits", 0.14], ["is", 0.08], ["travels", 0.05], ["gets", 0.02], ["has", 0.01]],
  [["off", 0.71], ["around", 0.12], ["through", 0.07], ["in", 0.05], ["from", 0.03], ["into", 0.01], ["on", 0.01]]];
const NB = 7, barM = new THREE.MeshPhysicalMaterial({ color: 0x2b6cff, metalness: 0.2, roughness: 0.25, clearcoat: 1, emissive: 0x0a1a40 });
const bars = Array.from({ length: NB }, (_, i) => { const m = new THREE.Mesh(new RoundedBoxGeometry(0.44, 1, 0.44, 3, 0.05), barM.clone()); P.add(m);
  const wl = label3d("w", 0.2, { color: "#fff" }), pl = label3d("0%", 0.2, { font: "D", weight: 800, color: "#9fd0ff" }); P.add(wl, pl); return { m, wl, pl, cur: "" }; });
const ground = new THREE.Mesh(new THREE.PlaneGeometry(9, 4), new THREE.MeshPhysicalMaterial({ color: 0x0a0d12, roughness: 0.3, clearcoat: 0.6 })); ground.rotation.x = -Math.PI / 2; ground.position.y = -0.01; P.add(ground);
const ans = ["Because", "sunlight", "bounces", "off"].map((w) => { const tl = tile(w, "#6fffb0"); tl.scale.setScalar(0.45); P.add(tl); return tl; });
const relab = (lbl, txt, o) => { if (lbl.userData.txt === txt) return; lbl.userData.txt = txt; const n = label3d(txt, lbl.scale.y, o); lbl.geometry = n.geometry; lbl.material.map = n.material.map; lbl.scale.copy(n.scale); lbl.userData.redraw = n.userData.redraw; };
hudEl("vocab", `<div style="text-align:center"><div style="font:800 96px/1 D;color:#fff;text-shadow:0 6px 30px rgba(0,0,0,.6)">50,257</div><div style="font:700 30px/1.4 M;color:#9fd0ff;letter-spacing:.2em;margin-top:8px">POSSIBLE NEXT TOKENS</div></div>`, { left: "0px", right: "0px", top: "1440px" });
const BX = (i) => (i - (NB - 1) / 2) * 0.6, BZ = 0;
function drawBars(t, r, grow, pick) {
  const rd = ROUNDS[r];
  bars.forEach((b, i) => { const [w, p] = rd[i]; const h = Math.max(0.02, p * 4.2 * grow); b.m.visible = b.wl.visible = b.pl.visible = true;
    b.m.scale.set(1, h, 1); b.m.position.set(BX(i), h / 2, BZ);
    const win_ = i === 0 && pick > 0; b.m.material.color.set(win_ ? 0x23d27a : 0x2b6cff); b.m.material.emissive.set(win_ ? 0x0c5a30 : 0x0a1a40).multiplyScalar(1 + (win_ ? pick * 2 : 0));
    relab(b.wl, w, { color: "#fff", bg: "rgba(10,14,22,0.6)" }); b.wl.position.set(BX(i), -0.28, 0.4); b.wl.rotation.set(-0.5, 0, 0);
    relab(b.pl, Math.round(p * 100 * grow) + "%", { font: "D", weight: 800, color: win_ ? "#6fffb0" : "#9fd0ff" }); b.pl.position.set(BX(i), h + 0.22, 0); face(b.pl); });
}
/** p1: the bars grow: a score for every word it knows (7 shown of 50,257) */
function scores(t, ta, tb) {
  base({ bloom: 0.5 }); ground.visible = true; const k = prog(t, ta, tb);
  drawBars(t, 0, ease(prog(t, ta + 0.4, ta + 2.2)), 0);
  look(W(V(lerp(-1.2, 0.8, ease(k)), lerp(3.0, 2.6, k), lerp(10.4, 10.0, k))), W(V(0, 1.1, 0)), 40);
  hudShow("vocab", win(t, ta + 0.8, tb, 0.3, 0.3));
}
/** p2: it picks one, the word flies up into the answer, and the whole thing runs again (rounds speed up) */
function pick(t, ta, tb) {
  base({ bloom: 0.5 }); ground.visible = true; const D = tb - ta; const len = [0.42, 0.24, 0.18, 0.16].map((x) => x * D); let s = ta, r = 0;
  while (r < 3 && t > s + len[r]) { s += len[r]; r++; } const f = prog(t, s, s + len[r]);
  drawBars(t, r, ease(prog(f, 0, 0.35)), smooth(prog(f, 0.4, 0.55)));
  const AX = [-1.62, -0.6, 0.52, 1.36]; ans.forEach((a, i) => { a.visible = i < r || (i === r && f > 0.55); const x0 = AX[i]; const fly = i === r ? ease(prog(f, 0.55, 0.9)) : 1;
    a.position.set(lerp(BX(0), x0, fly), lerp(1.9, 3.3, fly), lerp(0, -0.4, fly)); face(a); });
  look(W(V(0.0, 3.2, 11.4)), W(V(0, 1.8, 0)), 42);
}
// ---------------------------------------------------------------- training
// r1: a wall of dials set at random ("who set them?")
const DW = 14, DHh = 9, dials = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.16, 0.17, 0.08, 32), new THREE.MeshPhysicalMaterial({ color: 0xb8bec6, metalness: 1, roughness: 0.3 }), DW * DHh); P.add(dials);
const marks = new THREE.InstancedMesh(new THREE.BoxGeometry(0.03, 0.012, 0.13), H.glow(0xffb347, 3), DW * DHh); P.add(marks);
const dang = Array.from({ length: DW * DHh }, (_, i) => Math.sin(i * 77.7) * 3); const dmy = new THREE.Object3D();
function drawDials(t, mode, k) {
  dials.visible = marks.visible = true;
  for (let i = 0; i < DW * DHh; i++) { const x = (i % DW - (DW - 1) / 2) * 0.42, y = (Math.floor(i / DW) - (DHh - 1) / 2) * 0.42;
    let a = dang[i] + (mode === "spin" ? t * (1 + (i % 5)) * 0.8 : 0) + (mode === "nudge" ? Math.sin(i * 3.1) * 0.25 * k : 0);
    dmy.position.set(x, y + 1.6, 0); dmy.rotation.set(Math.PI / 2, a, 0); dmy.updateMatrix(); dials.setMatrixAt(i, dmy.matrix);
    dmy.position.set(x - Math.sin(a) * 0.08, y + 1.6 + Math.cos(a) * 0.08, 0.05); dmy.rotation.set(Math.PI / 2, 0, 0); dmy.rotateY(0); dmy.rotation.z = a; dmy.updateMatrix(); marks.setMatrixAt(i, dmy.matrix); }
  dials.instanceMatrix.needsUpdate = marks.instanceMatrix.needsUpdate = true;
}
const nobody = label3d("NOBODY", 0.5, { font: "D", weight: 800, color: "#fff", stroke: "#000" }); P.add(nobody);
function wall(t, ta, tb) {
  base({ key: 2.2 }); drawDials(t, "spin", 0); const k = prog(t, ta, tb);
  nobody.visible = t > ta + 1.6; nobody.position.set(0, 1.6, 0.6); nobody.material.opacity = smooth(prog(t, ta + 1.6, ta + 2.0)); nobody.scale.multiplyScalar(1);
  look(W(V(lerp(1.2, -0.4, k), lerp(2.3, 1.8, k), lerp(7.4, 6.2, ease(k)))), W(V(0, 1.6, 0)), 42);
}
// r2: a mountain of text (pages) and the guessing game
const NPg = 2600, pageTex = H.canvasTex(512, 512, (g, w, h) => { g.fillStyle = "#e9e4d8"; g.fillRect(0, 0, w, h); const r = R(8);
  for (let y = 30; y < h - 20; y += 22) { let x = 26; while (x < w - 30) { const ww = 16 + r() * 60; g.fillStyle = `rgba(40,40,50,${0.5 + r() * 0.4})`; g.fillRect(x, y, Math.min(ww, w - 30 - x), 9); x += ww + 10; } } });
const pages = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.42, 0.56), new THREE.MeshStandardMaterial({ map: pageTex, roughness: 0.8, side: THREE.DoubleSide }), NPg); P.add(pages);
{ const r = R(31); for (let i = 0; i < NPg; i++) { const a = r() * Math.PI * 2, rr = Math.pow(r(), 0.7) * 5.5; const h = Math.max(0, 3.6 * (1 - rr / 5.5)) * (0.7 + r() * 0.3);
  dmy.position.set(Math.cos(a) * rr, h * r() + 0.05, Math.sin(a) * rr - 6); dmy.rotation.set(-Math.PI / 2 + (r() - 0.5) * 1.4, (r() - 0.5) * 1.2, r() * 6.28); dmy.updateMatrix(); pages.setMatrixAt(i, dmy.matrix); } }
const quiz = ["The", "cat", "sat", "on", "the"].map((w) => { const tl = tile(w, "#dfe8f2"); tl.scale.setScalar(0.5); P.add(tl); return tl; });
const blank = tile("moon", "#ff5a6a"); blank.scale.setScalar(0.5); P.add(blank); const right = tile("mat", "#6fffb0"); right.scale.setScalar(0.5); P.add(right);
const wrongX = label3d("✗", 0.5, { font: "D", weight: 800, color: "#ff3b4a" }); P.add(wrongX);
function mountain(t, ta, tb) {
  base({ key: 2.4, top: 0x101828, bot: 0x05070a }); pages.visible = true; const k = prog(t, ta, tb);
  const g = smooth(prog(t, ta + 1.8, ta + 2.4));
  quiz.forEach((q, i) => { q.visible = t > ta + 1.2; q.position.set(-1.5 + (i % 3) * 0.75, i < 3 ? 1.65 : 1.05, 1.6); face(q); });
  const guessT = ta + 2.4, realT = ta + 3.6;
  blank.visible = t > guessT && t < realT + 0.4; blank.position.set(0.75, 1.05 + (t > realT ? -(t - realT) * 2 : 0), 1.6); face(blank);
  wrongX.visible = t > guessT + 0.6 && t < realT + 0.4; wrongX.position.set(0.75, 1.5, 1.7); face(wrongX);
  right.visible = t > realT; right.position.set(0.75, lerp(2.2, 1.05, out(prog(t, realT, realT + 0.4))), 1.6); face(right);
  look(W(V(lerp(3.0, 0.2, ease(k)), lerp(4.6, 2.0, ease(k)), lerp(7.5, 6.6, k))), W(V(-0.3, lerp(1.0, 1.35, k), lerp(-4, 0, ease(k)))), 42);
}
/** r3: the mistake runs backwards through the network as a red wave; the dials turn a hair */
function nudge(t, ta, tb) {
  ACT_N.base({ bloom: 0.6 }); NET.showNet(); const k = prog(t, ta, tb);
  NET.paint(t, prog(t, ta, tb - 0.3), "back");
  const a = -0.9 + k * 0.4, r = 6.4; look(ACT_N.W(V(Math.sin(a) * r, 1.0, Math.cos(a) * r)), ACT_N.W(V(0, 0, 0)), 40);
}
hudEl("guess", `<div style="text-align:center"><div id="gN" style="font:800 92px/1 D;color:#fff;text-shadow:0 6px 30px rgba(0,0,0,.6)">0</div><div style="font:700 30px/1.4 M;color:#6fffb0;letter-spacing:.2em;margin-top:8px">GUESSES</div></div>`, { left: "0px", right: "0px", top: "1440px" });
/** r4: time-lapse: billions of guesses; the network goes from noise to order */
function learn(t, ta, tb) {
  ACT_N.base({ bloom: 0.65 }); NET.showNet(); const k = prog(t, ta, tb);
  NET.paint(t * 3, (k * 5) % 1.1, Math.floor(k * 10) % 2 ? "back" : "fwd", smooth(k));
  const a = -0.5 + k * 1.2, r = lerp(6.4, 8.0, k); look(ACT_N.W(V(Math.sin(a) * r, lerp(1.0, 2.0, k), Math.cos(a) * r)), ACT_N.W(V(0, 0, 0)), 40);
  hudShow("guess", win(t, ta + 0.2, tb, 0.3, 0.3)); H.$("gN").textContent = fmt(Math.pow(prog(t, ta + 0.2, tb - 0.6), 3) * 300e9);
}
export const ACT_P = { groups: [P], attend, bank, scores, pick, wall, mountain, nudge, learn };
