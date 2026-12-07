// HOW DOES AI THINK? — sequel to "How does sand think?". Our own story (no reference). 30 fps, portrait.
// Acts: phone + chat (A, via actB's phone), tokens + map of meaning (T), network + dial (N), attention / prediction /
// training (P), chips (G, plus actB's die zoom into the phone's neural engine), sand finale (actA). This file schedules.
import { THREE, H } from "./kit/hd.js";
import { ACT_A } from "./actA.js";
import { ACT_B } from "./actB.js";
import { ACT_T } from "./actT.js";
import { ACT_N } from "./actN.js";
import { ACT_P } from "./actP.js";
import { ACT_G } from "./actG.js";
import { chatTex, drawChat, digitsOver, Q1, A1, Q2, A2 } from "./chat.js";
import { refreshLabels } from "./ui.js";
import { guide } from "./guide.js";
const { at, end, prog, clamp, smooth, lerp, look, V } = H;
window.FADEIN = 0.25;
const ALL = [...ACT_A.groups, ...ACT_B.groups, ...ACT_T.groups, ...ACT_N.groups, ...ACT_P.groups, ...ACT_G.groups];
ACT_B.screenMat.map = chatTex; ACT_B.screenMat.needsUpdate = true;
// chat timeline: the question is typed during a1, sent at its end; the answer streams in during a2 (fast, like real AI)
const chat1 = (t) => { const ts = at("a1") + 0.4, te = end("a1") - 0.2; if (t < te) return drawChat(Q1, Math.round(Q1.length * clamp((t - ts) / (te - ts - 0.4))), A1, 0, t);
  drawChat(Q1, -1, A1, Math.round(A1.length * clamp((t - te - 0.4) / 2.6)), t); };
const chat2 = (t, ta) => { const ts = ta + 0.2, te = ta + 1.6; if (t < te) return drawChat(Q2, Math.round(Q2.length * clamp((t - ts) / (te - ts - 0.2))), A2, 0, t);
  drawChat(Q2, -1, A2, Math.round(A2.length * clamp((t - te - 0.3) / 1.0)), t, clamp((t - at("w2") - 0.6) / 0.4)); };
const hideCalc = () => { const e = H.$("h_calc"); if (e) e.style.opacity = 0; const s = H.$("h_scale"); if (s) s.style.opacity = 0; };
const SH = () => [
  [0, at("a3") - 0.1, (t, a, b) => { chat1(t); ACT_B.phoneShot(t, a, b); }],
  [at("a3") - 0.1, at("a4") - 0.1, (t, a, b) => { chat1(t); digitsOver(smooth(prog(t, a + 0.8, b)), t); ACT_B.phoneShot(t, a - 4, b); }],
  [at("a4") - 0.1, at("t1") - 0.1, (t, a, b) => { ACT_B.b1(t, a, b, () => { chat1(t); digitsOver(1, t); }); hideCalc(); }],
  [at("t1") - 0.1, at("t2") - 0.1, ACT_T.cut],
  [at("t2") - 0.1, at("t3") - 0.1, ACT_T.numbers],
  [at("t3") - 0.1, at("t4") - 0.1, (t, a, b) => ACT_T.meaning(t, a, b, "in")],
  [at("t4") - 0.1, at("n1") - 0.1, (t, a, b) => ACT_T.meaning(t, a, b, "fly")],
  [at("n1") - 0.1, at("n2") - 0.1, ACT_N.net],
  [at("n2") - 0.1, at("n3") - 0.1, ACT_N.count],
  [at("n3") - 0.1, at("n4") - 0.1, ACT_N.dial],
  [at("n4") - 0.1, at("at1") - 0.1, ACT_N.fire],
  [at("at1") - 0.1, at("at2") - 0.1, ACT_P.attend],
  [at("at2") - 0.1, at("p1") - 0.1, ACT_P.bank],
  [at("p1") - 0.1, at("p2") - 0.1, ACT_P.scores],
  [at("p2") - 0.1, at("p3") - 0.1, ACT_P.pick],
  [at("p3") - 0.1, at("r1") - 0.1, (t, a, b) => { const tt = at("a1") + (t - a) * 0.0; drawChat(Q1, -1, A1, Math.round(A1.length * clamp((t - a) / (b - a - 0.6))), t); ACT_B.phoneShot(t, a, b, null, 1); }],
  [at("r1") - 0.1, at("r2") - 0.1, ACT_P.wall],
  [at("r2") - 0.1, at("r3") - 0.1, ACT_P.mountain],
  [at("r3") - 0.1, at("r4") - 0.1, ACT_P.nudge],
  [at("r4") - 0.1, at("g1") - 0.1, ACT_P.learn],
  [at("g1") - 0.1, at("g2") - 0.1, ACT_G.module],
  [at("g2") - 0.1, at("g3") - 0.1, ACT_G.cpuGpu],
  [at("g3") - 0.1, at("g4") - 0.1, ACT_G.tensor],
  [at("g4") - 0.1, at("g5") - 0.1, ACT_G.memory],
  [at("g5") - 0.1, at("g6") - 0.1, ACT_G.hall],
  [at("g6") - 0.1, at("w1") - 0.1, (t, a, b) => { ACT_B.zoom(t, a, b, 0.6, 0.012, "Neural engine"); hideCalc(); ACT_G.neural(t, a, b); H.callout("gne", t, a + 0.6 * (b - a), b - 0.3, ACT_B.blockWorld("Neural engine"), 760, 420); }],
  [at("w1") - 0.1, at("e1") - 0.1, (t, a, b) => { chat2(t, a); ACT_B.phoneShot(t, a, b, null, 1); }],
  [at("e1") - 0.1, 1e9, finale],
];
function finale(t, ta, tb) {
  ACT_A.a1(t, ta, ta + 12, true);
  ACT_A.inner.material.opacity = 0.85 * H.smooth(prog(t, ta + 0.6, ta + 2.4)); ACT_A.inner.material.depthTest = false; ACT_A.inner.renderOrder = 10;
}
let SHOTS = null;
H.frame("", async (t) => {
  SHOTS = SHOTS || SH(); refreshLabels();
  ALL.forEach((g) => (g.visible = false)); ACT_A.inner.material.opacity = 0; H.scene.fog = null; H.bloom.strength = 0.32; H.cam.near = 0.05; H.cam.far = 400; H.cam.updateProjectionMatrix();
  const s = SHOTS.find(([a, b]) => t >= a && t < b) || SHOTS[SHOTS.length - 1];
  s[2](t, s[0], s[1]);
  guide(t);
  H.title(t, 0.2, at("a2") - 0.2, "", "How does <span style='color:#6fe3ff'>AI</span> think?", 190);
});
await H.ready();
