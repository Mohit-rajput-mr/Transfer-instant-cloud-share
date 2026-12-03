// HOW DOES SAND THINK? — enhanced remake of the reference (reference/), same lines in the same order, no people:
// every talking-head beat is a 3D shot. 30 fps, portrait. Acts live in actA.js … actK.js; this file only schedules shots.
import { THREE, H } from "./kit/hd.js";
import { ACT_A } from "./actA.js";
import { ACT_B } from "./actB.js";
import { ACT_C } from "./actC.js";
import { ACT_D } from "./actD.js";
import { ACT_E } from "./actE.js";
import { ACT_F } from "./actF.js";
import { ACT_H } from "./actH.js";
import { ACT_J } from "./actJ.js";
const { at, end, win, prog, clamp } = H;
window.FADEIN = 0.25;
const ALL = [...ACT_A.groups, ...ACT_B.groups, ...ACT_C.groups, ...ACT_D.groups, ...ACT_E.groups, ...ACT_F.groups, ...ACT_J.groups];
// the phone screen plays the sand shot: render set A1 into a texture with the main camera, then hand the frame back
const playOnPhone = (t) => { const c = H.cam, a = c.aspect; ALL.forEach((g) => (g.visible = false)); ACT_A.a1(t % 6, 0, 6); c.aspect = 540 / 1124; c.updateProjectionMatrix();
  H.r.setRenderTarget(ACT_B.screenRT); H.r.render(H.scene, c); H.r.setRenderTarget(null); c.aspect = a; c.updateProjectionMatrix(); ACT_A.A1.visible = false; H.scene.fog = null; };
// shot table: [start, end, fn] — start/end from the voice timings, so the picture follows the narration
const SH = () => [
  [0, at("a2") - 0.15, (t, a, b) => ACT_A.a1(t, a, b)],
  [at("a2") - 0.15, at("a3") - 0.1, ACT_A.a2],
  [at("a3") - 0.1, at("a4") - 0.1, ACT_A.a3],
  [at("a4") - 0.1, at("a5") - 0.1, ACT_A.a4],
  [at("a5") - 0.1, at("a6") - 0.1, ACT_A.a5],
  [at("a6") - 0.1, at("b1") - 0.1, ACT_A.a6],
  [at("b1") - 0.1, at("b2") - 0.1, (t, a, b) => ACT_B.b1(t, a, b, () => playOnPhone(t))],
  [at("b2") - 0.1, at("b3") - 0.1, (t, a, b) => ACT_B.zoom(t, a, b, 0.6, 0.22)],
  [at("b3") - 0.1, at("b4") - 0.1, (t, a, b) => ACT_B.zoom(t, a, b, 0.22, 0.02)],
  [at("b4") - 0.1, at("b5") - 0.1, (t, a, b) => ACT_B.zoom(t, a, b, 0.02, 0.0012)],
  [at("b5") - 0.1, at("b5") + 0.8, (t, a, b) => ACT_B.zoom(t, a, b, 0.0012, 0.00008)],
  [at("b5") + 0.8, at("c1") + 0.6, ACT_C.descend],
  [at("c1") + 0.6, at("c2") - 0.1, (t, a, b) => ACT_C.transistor(t, a, b, "show")],
  [at("c2") - 0.1, at("c3") - 0.1, ACT_C.billions],
  [at("c3") - 0.1, at("c4") - 0.1, (t, a, b) => ACT_C.transistor(t, a, b, "flip")],
  [at("c4") - 0.1, at("c5") - 0.1, (t, a, b) => ACT_C.transistor(t, a, b, "one")],
  [at("c5") - 0.1, at("c6") - 0.1, (t, a, b) => ACT_C.transistor(t, a, b, "zero")],
  [at("c6") - 0.1, at("d1") - 0.1, ACT_C.sea],
  [at("d1") - 0.1, at("d3") - 0.1, ACT_D.and],
  [at("d3") - 0.1, at("d4") - 0.1, ACT_D.or],
  [at("d4") - 0.1, at("d5") - 0.1, ACT_D.not],
  [at("d5") - 0.1, at("e1") - 0.1, ACT_D.field],
  [at("e1") - 0.1, at("e2") - 0.1, ACT_E.add],
  [at("e2") - 0.1, at("e3") - 0.1, ACT_E.more],
  [at("e3") - 0.1, at("e4") - 0.1, ACT_E.sky],
  [at("e4") - 0.1, at("f1") - 0.1, ACT_E.alu],
  [at("f1") - 0.1, at("f3") - 0.1, ACT_F.loop],
  [at("f3") - 0.1, at("f4") - 0.1, ACT_F.library],
  [at("f4") - 0.1, at("g1") - 0.1, ACT_F.memory],
  [at("g1") - 0.1, at("g2") - 0.1, ACT_F.idle],
  [at("g2") - 0.1, at("g3") - 0.1, ACT_F.program2],
  [at("g3") - 0.1, at("h1") - 0.1, ACT_F.program3],
  [at("h1") - 0.1, at("h2") - 0.1, ACT_H.control],
  [at("h2") - 0.1, at("h3") - 0.1, ACT_H.cycle],
  [at("h3") - 0.1, at("i1") - 0.1, ACT_H.again],
  [at("i1") - 0.1, at("i2") - 0.1, ACT_H.blur],
  [at("i2") - 0.1, at("i3") - 0.1, ACT_H.slow],
  [at("i3") - 0.1, at("i4") - 0.1, ACT_H.ram],
  [at("i4") - 0.1, at("i5") - 0.1, ACT_H.storage],
  [at("i5") - 0.1, at("i6") - 0.1, ACT_H.cache],
  [at("i6") - 0.1, at("j1") - 0.1, ACT_H.cacheT],
  [at("j1") - 0.1, at("j2") - 0.1, (t, a, b) => ACT_J.io(t, a, b, () => playOnPhone(t))],
  [at("j2") - 0.1, at("k1") - 0.1, (t, a, b) => ACT_J.everywhere(t, a, b, () => playOnPhone(t))],
  [at("k1") - 0.1, at("k2") - 0.1, ACT_C.sea],
  [at("k2") - 0.1, at("k3") - 0.1, ACT_J.k2],
  [at("k3") - 0.1, at("k4") - 0.1, ACT_J.k3],
  [at("k4") - 0.1, 1e9, finale],
];
// k4 + end: back to the grain of sand; the circuit inside it glows
function finale(t, ta, tb) {
  ACT_A.a1(t, ta, ta + 12, true);
  ACT_A.inner.material.opacity = 0.85 * H.smooth(prog(t, ta + 1.0, ta + 3.0)); ACT_A.inner.material.depthTest = false; ACT_A.inner.renderOrder = 10;
}
let SHOTS = null;
H.frame("", async (t) => {
  SHOTS = SHOTS || SH();
  ALL.forEach((g) => (g.visible = false)); ACT_H.hideCU(); ACT_J.hideIO(); ACT_A.inner.material.opacity = 0; H.scene.fog = null; H.bloom.strength = 0.32; H.cam.near = 0.05; H.cam.far = 400; H.cam.updateProjectionMatrix();
  const s = SHOTS.find(([a, b]) => t >= a && t < b) || SHOTS[SHOTS.length - 1];
  s[2](t, s[0], s[1]);
  // opening title, like the reference: "How does sand think?"
  H.title(t, 0.2, at("a1") + 1.6, "", "How does <span style='color:#ffb347'>sand</span> think?", 190);
});
await H.ready();
