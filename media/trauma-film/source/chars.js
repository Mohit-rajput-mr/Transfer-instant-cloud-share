// Our own character design: chunky "bean" people with big expressive eyes, rubber-hose limbs, skin-tone heads,
// hide clothes (ancient) or hoodies/shirts (modern). Drawn with feet at (0,0), ~420 px tall at s = 1.
import { ink, ctx, INK, ell, circ, blob, limb, line, curve, poly, shape, wave, clamp, lerp } from "./lib.js";

export const SKIN = { a: "#e9b48a", b: "#c98a5c", c: "#a8693f", d: "#7d4a2b", e: "#f2c9a0" };
const DEG = Math.PI / 180;

// pose presets; t = time (for cycles)
export function P(name, t = 0, k = 1) {
  const s = Math.sin(t * Math.PI * 2 * k), c = Math.cos(t * Math.PI * 2 * k);
  switch (name) {
    case "walk": return { aL: [-0.5 * s, -0.4], aR: [0.5 * s, -0.4], lL: [0.45 * s, Math.max(0, -s) * 0.8], lR: [-0.45 * s, Math.max(0, s) * 0.8], bob: Math.abs(c) * -8 };
    case "jog": return { aL: [-0.8 * s, -1.4], aR: [0.8 * s, -1.4], lL: [0.7 * s, 0.3 + Math.max(0, -s) * 1.1], lR: [-0.7 * s, 0.3 + Math.max(0, s) * 1.1], bob: Math.abs(c) * -16, lean: 0.12 };
    case "run": return { aL: [-1.1 * s, -1.6], aR: [1.1 * s, -1.6], lL: [1.0 * s, 0.4 + Math.max(0, -s) * 1.5], lR: [-1.0 * s, 0.4 + Math.max(0, s) * 1.5], bob: Math.abs(c) * -24, lean: 0.25 };
    case "wave": return { aL: [0.15, 0], aR: [-2.6 + 0.25 * s, -0.5 + 0.3 * s] };
    case "cheer": return { aL: [2.7 + 0.1 * s, 0.3], aR: [-2.7 - 0.1 * s, -0.3], bob: Math.abs(s) * -10 };
    case "shrug": return { aL: [0.9, 1.6], aR: [-0.9, -1.6] };
    case "point": return { aL: [0.1, 0], aR: [-1.5, -0.1] };
    case "pointL": return { aL: [1.5, 0.1], aR: [-0.1, 0] };
    case "think": return { aL: [0.5, 1.9], aR: [-0.6, -2.2], tilt: 0.1 };
    case "work": return { aL: [0.9 + 0.12 * s, 1.0], aR: [-0.9 - 0.12 * s, -1.0], lean: 0.08 };
    case "hold": return { aL: [0.7, 1.4], aR: [-0.7, -1.4] };
    case "hips": return { aL: [0.7, -1.8], aR: [-0.7, 1.8] };
    case "sad": return { aL: [0.1, 0.1], aR: [-0.1, -0.1], tilt: 0.12, lean: 0.06 };
    case "facepalm": return { aL: [0.1, 0], aR: [-0.6, -2.5], tilt: 0.15 };
    case "spear": return { aL: [0.2, 0.2], aR: [-0.35, -1.9] };
    case "throw": return { aL: [0.8, 0.4], aR: [-2.8, -0.2], lean: -0.08 };
    case "tired": return { aL: [0.05, 0.05], aR: [-0.05, -0.05], tilt: 0.25, lean: 0.18, bob: 6 };
    case "carry": return { aL: [2.6, 0.8], aR: [-2.6, -0.8] };
    default: return {};
  }
}

export function person(o = {}) {
  const { dir = 1, skin = SKIN.b, hair = "shag", hairCol = "#3a2517", outfit = "hide", top = "#b07a45", pants = "#7a5230",
    beard = false, female = false, kid = false, old = false, t = 0 } = o;
  const p = { aL: [0.12, 0.1], aR: [-0.12, -0.1], lL: [0.05, 0], lR: [-0.05, 0], lean: 0, tilt: 0, bob: 0, ...(o.pose || {}) };
  const f = { mood: "smile", look: [0.3, 0], blink: 0, talk: 0, ...(o.face || {}) };
  ctx.save(); ctx.scale(dir < 0 ? -1 : 1, 1);
  if (kid) ctx.scale(0.72, 0.72);
  if (o.sit) { ctx.translate(0, 60); }
  ctx.translate(0, p.bob || 0);
  ctx.rotate(p.lean || 0);
  const hipY = -170, shY = -298, hx = 30;
  // legs
  const leg = (side, a) => {
    const hip = [side * 26, hipY];
    if (o.sit) { const k = [side * 30 + 70, hipY + 8], ft = [side * 30 + 80, hipY + 95]; limb([hip, k, ft], 34, pants === "skin" ? skin : (outfit === "hide" ? skin : pants)); foot(ft, 1); return; }
    const a1 = a[0], a2 = a[1];
    const knee = [hip[0] + Math.sin(a1) * 88, hip[1] + Math.cos(a1) * 88];
    const ft = [knee[0] + Math.sin(a1 - a2) * 84, knee[1] + Math.cos(a1 - a2) * 84];
    limb([hip, knee, ft], 34, outfit === "hide" || outfit === "robe" ? skin : pants);
    foot(ft, 1);
  };
  const foot = (ft, s) => { ell(ft[0] + 14, ft[1] + 2, 26, 14, outfit === "hide" ? "#8a5a32" : "#3b3b45", 5); };
  leg(-1, p.lR); leg(1, p.lL);
  // back arm
  const arm = (side, a, front) => {
    const sh = [side * 50, shY + 14];
    const el = [sh[0] + Math.sin(a[0]) * 74 * (side > 0 ? 1 : 1), sh[1] + Math.cos(a[0]) * 74];
    const hd = [el[0] + Math.sin(a[0] + a[1]) * 72, el[1] + Math.cos(a[0] + a[1]) * 72];
    const sleeve = outfit === "hoodie" || outfit === "shirt" || outfit === "farmer" || outfit === "soldier" || outfit === "robe";
    limb([sh, el, hd], 30, sleeve ? top : skin);
    circ(hd[0], hd[1], 19, skin, 5);
    return hd;
  };
  const hands = {};
  hands.R = arm(-1, p.aR);
  // torso
  if (outfit === "hide") {
    blob([[-58, shY], [58, shY], [66, -230], [62, hipY + 10], [40, hipY + 44], [10, hipY + 30], [-20, hipY + 48], [-50, hipY + 34], [-64, hipY + 8], [-66, -230]], top, 5);
    // fur trim + stitches
    ctx.save(); ctx.globalAlpha = 0.5; for (let i = 0; i < 5; i++) line(-40 + i * 20, shY + 40 + (i % 2) * 18, -34 + i * 20, shY + 52 + (i % 2) * 18, 3); ctx.restore();
    if (female) curve([[-50, shY + 4], [0, shY + 30], [50, shY + 4]], 4);
    // shoulder strap
    poly([[-60, shY + 6], [-20, shY - 6], [52, hipY + 6], [30, hipY + 14]], "rgba(90,50,20,0.35)", 0);
  } else if (outfit === "robe") {
    blob([[-56, shY], [56, shY], [70, -150], [76, -10], [-76, -10], [-70, -150]], top, 5);
  } else {
    blob([[-60, shY], [60, shY], [64, -220], [58, hipY + 6], [-58, hipY + 6], [-64, -220]], top, 5);
    if (outfit === "hoodie") { curve([[-34, shY + 4], [0, shY + 34], [34, shY + 4]], 4); line(-10, shY + 30, -12, shY + 70, 3); line(10, shY + 30, 12, shY + 70, 3); blob([[-40, hipY - 40], [40, hipY - 40], [34, hipY - 4], [-34, hipY - 4]], "rgba(0,0,0,0.08)", 3); }
    if (outfit === "shirt") { poly([[-16, shY], [0, shY + 30], [16, shY]], "#fff", 3); line(0, shY + 30, 0, hipY, 3); }
    if (outfit === "soldier") { line(-60, shY + 60, 60, shY + 60, 6); circ(0, shY + 60, 10, "#d4a530", 4); }
  }
  // neck + head
  const hy = shY - 70 + (kid ? 6 : 0);
  ctx.save(); ctx.translate(0, hy); ctx.rotate(p.tilt || 0);
  if (!o.noHead) head(o, f, skin, hair, hairCol, beard, female, kid, old, t);
  ctx.restore();
  hands.L = arm(1, p.aL);
  // held items
  if (o.hold) for (const [side, it] of Object.entries(o.hold)) holdItem(it, hands[side], o.t || 0);
  ctx.restore();
}

function head(o, f, skin, hair, hairCol, beard, female, kid, old, t) {
  const r = 64;
  // hair back layer
  if (hair === "long") blob([[-70, -20], [-74, 60], [-58, 120], [58, 120], [74, 60], [70, -20], [0, -80]], hairCol, 5);
  if (hair === "white" || hair === "shag") blob([[-68, -10], [-72, 40], [-50, 70], [50, 70], [72, 40], [68, -10], [0, -70]], hairCol, 5);
  ell(0, 52, 22, 20, skin, 5); // neck
  // face
  blob([[-60, -20], [-56, 30], [-30, 62], [0, 70], [30, 62], [56, 30], [60, -20], [40, -62], [0, -72], [-40, -62]], skin, 5);
  ell(-60, 10, 12, 18, skin, 4); ell(60, 10, 12, 18, skin, 4); // ears
  // cheeks
  ctx.save(); ctx.globalAlpha = 0.25; ell(-34, 30, 14, 9, "#e0675a", 0); ell(34, 30, 14, 9, "#e0675a", 0); ctx.restore();
  // eyes
  const lx = f.look[0] * 7, ly = f.look[1] * 6;
  const blink = f.blink || (Math.abs(((t + (o.seed || 0)) % 3.7) - 1.9) < 0.07 ? 1 : 0);
  const eye = (x) => {
    if (f.mood === "sleep" || blink >= 1) { curve([[x - 14, 2], [x, 8], [x + 14, 2]], 5); return; }
    if (f.mood === "laugh") { curve([[x - 14, 6], [x, -4], [x + 14, 6]], 5); return; }
    const big = f.mood === "shock" ? 1.25 : 1;
    ell(x, 0, 15 * big, 19 * big, "#fff", 4);
    circ(x + lx + 2, 2 + ly, f.mood === "shock" ? 6 : 8.5, INK, 0);
    circ(x + lx + 5, -2 + ly, 2.5, "#fff", 0);
    if (f.mood === "tired" || f.mood === "sad") { shape(() => { ctx.ellipse(x, 0, 16, 20, 0, Math.PI * 1.05, Math.PI * 1.95); ctx.closePath(); }, skin, 4); }
    if (f.mood === "angry") { shape(() => { ctx.moveTo(x - 17, -14); ctx.lineTo(x + 17, -4); ctx.lineTo(x + 17, -22); ctx.lineTo(x - 17, -22); ctx.closePath(); }, skin, 0); }
  };
  eye(-24); eye(24);
  // brows
  const bm = { shock: [-8, 0.0], sad: [-4, -0.35], angry: [2, 0.4], tired: [0, -0.2], worry: [-4, -0.35], laugh: [-6, 0], think: [-4, 0.2] }[f.mood] || [0, 0];
  for (const s of [-1, 1]) { ctx.save(); ctx.translate(s * 24, -30 + bm[0]); ctx.rotate(s * bm[1]); line(-13, 0, 13, 0, 6); ctx.restore(); }
  // nose
  curve([[-2, 4], [-7, 22], [3, 26]], 4);
  // mouth
  const m = f.mood, talk = clamp(f.talk || 0);
  const mY = 42;
  if (m === "shock") ell(0, mY + 4, 11, 15, "#6b2a22", 4);
  else if (m === "laugh" || m === "grin" || talk > 0.2) shape(() => { ctx.moveTo(-20, mY - 4); ctx.quadraticCurveTo(0, mY + 10 + 16 * Math.max(talk, m === "laugh" ? 1 : 0.6), 20, mY - 4); ctx.closePath(); }, "#6b2a22", 4);
  else if (m === "sad" || m === "tired" || m === "worry") curve([[-16, mY + 8], [0, mY - 1], [16, mY + 8]], 5);
  else if (m === "flat" || m === "angry") line(-14, mY + 2, 14, mY + 2, 5);
  else if (m === "sleep") ell(0, mY + 2, 6, 5, "#6b2a22", 3);
  else curve([[-18, mY - 2], [0, mY + 9], [18, mY - 2]], 5);
  if (f.tears) { ctx.save(); ctx.globalAlpha = 0.8; for (const s of [-1, 1]) { const y = 20 + ((t * 1.2) % 1) * 40; blob([[s * 26, y - 6], [s * 30, y + 4], [s * 26, y + 8], [s * 22, y + 4]], "#8fd0f0", 2); } ctx.restore(); }
  if (f.sweat) { blob([[56, -40], [62, -26], [56, -20], [50, -26]], "#8fd0f0", 3); }
  // beard
  if (beard) blob([[-56, 20], [-40, 70], [0, 92], [40, 70], [56, 20], [30, 52], [0, 58], [-30, 52]], hairCol, 5);
  // hair front
  if (hair === "shag") blob([[-66, -6], [-50, -50], [-10, -80], [40, -72], [66, -20], [40, -44], [10, -36], [-20, -48], [-40, -30]], hairCol, 5);
  if (hair === "white") blob([[-66, -6], [-50, -50], [-10, -80], [40, -72], [66, -20], [40, -44], [10, -36], [-20, -48], [-40, -30]], hairCol, 5);
  if (hair === "long") { blob([[-66, -2], [-46, -56], [0, -82], [46, -56], [66, -2], [30, -40], [0, -48], [-30, -40]], hairCol, 5); line(-58, -36, 58, -36, 5, "#c94f2a"); }
  if (hair === "bun") { circ(0, -84, 26, hairCol, 5); blob([[-64, -6], [-46, -56], [0, -76], [46, -56], [64, -6], [30, -42], [-30, -42]], hairCol, 5); }
  if (hair === "tuft") { blob([[-50, -40], [-20, -76], [10, -64], [30, -90], [40, -60], [60, -30], [20, -48], [-20, -50]], hairCol, 5); }
  if (hair === "mod") blob([[-64, -10], [-56, -56], [-10, -80], [44, -70], [66, -16], [52, -40], [10, -52], [-30, -46]], hairCol, 5);
}

export function holdItem(it, h, t) {
  if (!h) return;
  ctx.save(); ctx.translate(h[0], h[1]);
  if (it === "spear") { line(0, 220, 0, -230, 8, "#7a5530"); poly([[0, -300], [14, -240], [0, -226], [-14, -240]], "#9aa0a6", 4); line(-6, -228, 6, -224, 3); }
  if (it === "spearLow") { ctx.rotate(1.1); line(0, 200, 0, -220, 8, "#7a5530"); poly([[0, -290], [14, -230], [0, -216], [-14, -230]], "#9aa0a6", 4); }
  if (it === "stick") { ctx.rotate(-0.4); line(0, 60, 0, -60, 7, "#7a5530"); }
  if (it === "bone") { ctx.rotate(-0.6); line(0, -38, 0, 38, 12, "#eee3c8"); circ(-5, -42, 8, "#eee3c8", 4); circ(5, -42, 8, "#eee3c8", 4); circ(-5, 42, 8, "#eee3c8", 4); circ(5, 42, 8, "#eee3c8", 4); }
  if (it === "shell") { blob([[0, -18], [14, -6], [10, 14], [0, 20], [-10, 14], [-14, -6]], "#f2dcc2", 4); circ(0, 0, 3, INK, 0); }
  if (it === "berries") { ell(0, 6, 36, 20, "#a0703c", 5); for (let i = 0; i < 6; i++) circ(-20 + i * 8, -4 - (i % 2) * 6, 8, "#8e2b55", 3); }
  if (it === "meat") { blob([[-30, -10], [20, -22], [36, 0], [16, 22], [-24, 14]], "#b5523d", 5); line(30, 0, 52, 0, 10, "#eee3c8"); }
  if (it === "phone") { ctx.rotate(-0.2); shape(() => ctx.roundRect(-16, -30, 32, 60, 6), "#222", 4); ctx.fillStyle = "#7fc8ff"; ctx.fillRect(-11, -24, 22, 44); }
  if (it === "flute") { ctx.rotate(-1.2); line(-70, 0, 70, 0, 14, "#eee3c8"); for (let i = 0; i < 5; i++) circ(-30 + i * 18, 0, 3.5, INK, 0); }
  if (it === "hide") { ctx.rotate(0.2); blob([[-70, -40], [60, -50], [80, 10], [50, 60], [-60, 50], [-84, 0]], "#c2915c", 5); }
  if (it === "hoe") { ctx.rotate(-0.5); line(0, 120, 0, -120, 8, "#7a5530"); poly([[0, -120], [-50, -110], [-56, -96], [0, -104]], "#777", 4); }
  if (it === "basket") { ell(0, 20, 50, 30, "#c79a55", 5); curve([[-46, 14], [0, -40], [46, 14]], 5); }
  if (it === "torch") { line(0, 60, 0, -40, 8, "#7a5530"); flame(0, -50, 0.6, t); }
  ctx.restore();
}

export function flame(x, y, s = 1, t = 0) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  const g = ctx.createRadialGradient(0, -20, 10, 0, -20, 260); g.addColorStop(0, "rgba(255,190,90,0.45)"); g.addColorStop(1, "rgba(255,190,90,0)");
  ctx.fillStyle = g; ctx.fillRect(-260, -280, 520, 520);
  for (const [c, k, ph] of [["#e2502a", 1, 0], ["#f39a2b", 0.72, 0.3], ["#ffd65a", 0.45, 0.6]]) {
    const a = wave(t, 3.1, ph) * 8, b = wave(t, 4.3, ph + 0.2) * 10;
    blob([[-60 * k, 0], [-40 * k + a, -60 * k], [-14 * k + b, -150 * k], [0, -190 * k - b], [20 * k - a, -110 * k], [44 * k + b, -70 * k], [60 * k, 0], [0, 18 * k]], c, k === 1 ? 5 : 0);
  }
  ctx.restore();
}

// side-view gazelle; ph = running phase (0..1), heat 0..1 tints it red and slows it
export function gazelle(o = {}) {
  const { ph = 0, run = 1, heat = 0, down = 0 } = o;
  ctx.save();
  if (down) { ctx.translate(0, 40 * down); ctx.rotate(-Math.PI / 2 * 0.0); }
  const s = Math.sin(ph * Math.PI * 2), c = Math.cos(ph * Math.PI * 2);
  const bob = run ? Math.abs(c) * -14 : 0;
  ctx.translate(0, bob);
  const body = `rgb(${Math.round(lerp(196, 214, heat))},${Math.round(lerp(140, 98, heat))},${Math.round(lerp(82, 70, heat))})`;
  const leg = (x, a, b) => { const k = [x + Math.sin(a) * 60, -10 + Math.cos(a) * 60]; const f = [k[0] + Math.sin(a + b) * 62, k[1] + Math.cos(a + b) * 62]; ctx.beginPath(); ctx.moveTo(x, -20); ctx.lineTo(k[0], k[1]); ctx.lineTo(f[0], f[1]); ink(14); ctx.stroke(); ink(8, body); ctx.stroke(); };
  const A = run ? 0.75 : 0.08;
  if (down < 0.5) { leg(60, A * s, -A * 0.6 * Math.max(0, s)); leg(-55, -A * s, A * 0.8 * Math.max(0, -s)); }
  blob([[-90, -40], [-40, -70], [60, -72], [100, -50], [96, -10], [40, 0], [-60, 0], [-100, -16]], body, 5);
  blob([[-70, -10], [60, -12], [40, 0], [-60, 0]], "#f3ead6", 0);
  line(-70, -26, 70, -32, 7, "#5a3a22");
  // neck + head
  blob([[70, -60], [104, -120], [124, -150], [150, -146], [162, -126], [130, -112], [110, -44]], body, 5);
  ell(150, -130, 6, 6, INK, 0);
  if (heat > 0.5) { ctx.save(); ctx.globalAlpha = heat - 0.4; for (let i = 0; i < 3; i++) curve([[120 + i * 16, -190 - i * 6], [126 + i * 16, -210 - i * 6], [118 + i * 16, -228 - i * 6]], 4, "#c0392b"); ctx.restore(); circ(166, -122, 5, "#e88", 0); }
  // horns
  curve([[128, -150], [118, -200], [132, -240], [146, -230]], 6);
  curve([[136, -148], [130, -196], [146, -236]], 5);
  // tail
  curve([[-96, -40], [-118, -30], [-112, -14]], 5);
  if (down < 0.5) { leg(80, -A * s, A * 0.7 * Math.max(0, -s)); leg(-40, A * s, -A * 0.6 * Math.max(0, s)); }
  ctx.restore();
}
