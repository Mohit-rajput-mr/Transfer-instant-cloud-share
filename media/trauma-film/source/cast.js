// Cast for the trauma-bond film: hen (every feather its own piece, so it can be plucked one by one), king (front +
// side), the king's hand close-ups, nobles, advisers, guards. All drawn around (0,0) = feet on the floor, facing right
// unless dir = -1. Our own designs.
import { ctx, INK, ell, circ, line, curve, blob, shape, poly, limb, hash, clamp, lerp, wave, rng } from "./lib.js";

const TAU = Math.PI * 2;
const grad = (x0, y0, x1, y1, stops) => { const g = ctx.createLinearGradient(x0, y0, x1, y1); stops.forEach(([o, c]) => g.addColorStop(o, c)); return g; };
const rgrad = (x, y, r0, r1, stops) => { const g = ctx.createRadialGradient(x, y, r0, x, y, r1); stops.forEach(([o, c]) => g.addColorStop(o, c)); return g; };
export { grad, rgrad };

// ======================================================================================================== HEN
// o: { plucked 0..1, pose: "stand"|"walk"|"peck"|"hang"|"crouch", t, shake 0..1, open (beak) 0..1, flap 0..1, eye: "open"|"wide"|"shut", look }
const FEATHER = "#efe3c8", FEATHER_D = "#cdb894", SKIN = "#f1b3a2", SKIN_D = "#d98e80", COMB = "#c8261e", LEG = "#e8b33a";
export function hen(o = {}) {
  const { plucked = 0, pose = "stand", t = 0, shake = 0, open = 0, flap = 0, eye = "open" } = o;
  const P = clamp(plucked);
  ctx.save();
  if (o.dir === -1) ctx.scale(-1, 1);
  const jit = shake * 4;
  const jx = jit * Math.sin(t * 71), jy = jit * Math.cos(t * 53);
  // walk cycle
  const ph = pose === "walk" ? t * 2.2 : 0, s1 = Math.sin(ph * TAU);
  const bob = pose === "walk" ? Math.abs(s1) * -8 : 0;
  const crouch = pose === "crouch" ? 30 : 0;
  // legs (drawn first, body covers the thighs)
  const legs = [[-14, pose === "walk" ? s1 * 26 : -8, pose === "walk" ? Math.max(0, -s1) * 22 : 0], [18, pose === "walk" ? -s1 * 26 : 10, pose === "walk" ? Math.max(0, s1) * 22 : 0]];
  for (const [hx, fx, lift] of legs) {
    const top = [hx, -95 + crouch], knee = [hx + fx * 0.4 + 8, -52 + crouch * 0.6 - lift * 0.5], ft = [hx + fx, -lift];
    limb([top, knee, ft], 13, LEG);
    for (let k = 1; k < 4; k++) { const u = k / 4, x = lerp(knee[0], ft[0], u), y = lerp(knee[1], ft[1], u); line(x - 6, y, x + 6, y - 2, 2, "rgba(120,70,10,0.6)"); }
    // toes: three forward, one back
    for (const [dx, dy] of [[34, 2], [26, 10], [22, -6]]) limb([ft, [ft[0] + dx * 0.6, ft[1] + dy * 0.3 - 2], [ft[0] + dx, ft[1] + dy * 0.2]], 7, LEG);
    limb([ft, [ft[0] - 16, ft[1] + 2]], 7, LEG);
  }
  ctx.translate(jx, jy + bob + crouch);
  const lean = pose === "peck" ? 0.55 : pose === "crouch" ? 0.08 : 0;
  ctx.translate(0, -120); ctx.rotate(lean); ctx.translate(0, 120);
  // ---------- skin body (under the feathers)
  const thin = 1 - 0.12 * P;
  const body = () => { ctx.save(); ctx.translate(0, -150); ctx.scale(thin, thin); blobPathXY([[-120, -10], [-95, -70], [-20, -88], [60, -70], [112, -20], [110, 40], [60, 78], [-30, 80], [-100, 50]]); ctx.restore(); };
  shape(body, SKIN, 5);
  ctx.save(); ctx.beginPath(); body(); ctx.clip();
  ctx.fillStyle = grad(0, -240, 0, -60, [[0, "rgba(255,230,220,0.35)"], [1, "rgba(150,60,50,0.35)"]]); ctx.fillRect(-160, -260, 320, 220);
  const r = rng(91); for (let i = 0; i < 160; i++) { const x = -110 + r() * 220, y = -230 + r() * 160; circ(x, y, 2.6, SKIN_D, 0); }  // goose bumps
  ctx.restore();
  // ---------- tail (stub skin + feathers)
  const tailF = 9;
  for (let i = 0; i < tailF; i++) {
    if (hash(500 + i) < P) continue;
    const a = -2.3 + i * 0.13, L = 120 + (i % 3) * 22;
    ctx.save(); ctx.translate(-105, -185); ctx.rotate(a + (flap ? wave(t, 3, i * 0.1) * 0.1 * flap : 0));
    shape(() => { ctx.moveTo(0, -10); ctx.quadraticCurveTo(L * 0.6, -28, L, -6); ctx.quadraticCurveTo(L * 0.6, 14, 0, 10); ctx.closePath(); }, i % 2 ? FEATHER : "#e2d3b2", 4);
    line(4, 0, L * 0.9, -6, 2, "rgba(120,95,60,0.5)"); ctx.restore();
  }
  // ---------- body feathers: overlapping scallops, back to front, each with its own id
  const r2 = rng(7);
  const FE = [];
  for (let row = 0; row < 6; row++) for (let c = 0; c < 8; c++) {
    const x = -108 + c * 30 + (row % 2) * 15 + (r2() - 0.5) * 8, y = -228 + row * 27 + (r2() - 0.5) * 6;
    FE.push([x, y, row * 8 + c]);
  }
  ctx.save(); ctx.translate(0, -150); ctx.scale(thin, thin); ctx.translate(0, 150);
  ctx.save(); ctx.beginPath(); ctx.save(); ctx.translate(0, -150); ctx.scale(1.08, 1.1); blobPathXY([[-120, -10], [-95, -70], [-20, -88], [60, -70], [112, -20], [110, 40], [60, 78], [-30, 80], [-100, 50]]); ctx.restore(); ctx.clip();
  for (const [x, y, id] of FE) {
    if (hash(id + 11) < P) continue;
    ctx.save(); ctx.translate(x, y); ctx.rotate(-0.25);
    shape(() => { ctx.moveTo(-26, -18); ctx.quadraticCurveTo(0, -26, 26, -18); ctx.quadraticCurveTo(32, 10, 0, 30); ctx.quadraticCurveTo(-32, 10, -26, -18); }, (id % 5) ? FEATHER : "#f7eedb", 2.2, "#b8a27a");
    ctx.save(); ctx.globalAlpha = 0.5; curve([[-18, 14], [0, 26], [18, 14]], 3, "#d9c7a0"); ctx.restore();
    curve([[0, -14], [1, 6], [0, 24]], 1.3, "rgba(150,120,80,0.35)");
    ctx.restore();
  }
  ctx.restore(); ctx.restore();
  // feather shading over the body
  if (P < 1) { ctx.save(); ctx.globalAlpha = 1 - P; ctx.beginPath(); body(); ctx.clip(); ctx.fillStyle = grad(0, -240, 0, -70, [[0, "rgba(255,255,255,0.12)"], [1, "rgba(90,60,30,0.28)"]]); ctx.fillRect(-160, -260, 320, 220); ctx.restore(); }
  // ---------- wing
  ctx.save(); ctx.translate(-10, -172);
  ctx.rotate(-0.12 - flap * (0.6 + 0.5 * Math.sin(t * 22)));
  if (P > 0.7) { // bare wing: bony, pink
    shape(() => { ctx.moveTo(-10, -18); ctx.quadraticCurveTo(50, -30, 80, 0); ctx.quadraticCurveTo(40, 22, -14, 14); ctx.closePath(); }, SKIN, 4);
    for (let i = 0; i < 5; i++) circ(10 + i * 14, -2 + (i % 2) * 6, 2.4, SKIN_D, 0);
  }
  const WP = 8;
  for (let i = WP - 1; i >= 0; i--) {
    if (hash(300 + i) < P) continue;
    ctx.save(); ctx.translate(-30 + i * 6, -4 + i * 3); ctx.rotate(0.2 + i * 0.05 - 0.3);
    const L = 120 - i * 6;
    shape(() => { ctx.moveTo(0, -10); ctx.quadraticCurveTo(L * 0.5, -18, L, 0); ctx.quadraticCurveTo(L * 0.5, 14, 0, 10); ctx.closePath(); }, i % 2 ? "#e6d6b6" : FEATHER, 3.5);
    line(2, 0, L * 0.92, 0, 1.6, "rgba(120,95,60,0.5)"); ctx.restore();
  }
  // wing coverts
  for (let i = 0; i < 6; i++) { if (hash(400 + i) < P) continue; ctx.save(); ctx.translate(-20 + i * 14, -14 + (i % 2) * 6); shape(() => { ctx.moveTo(-14, -8); ctx.quadraticCurveTo(10, -14, 22, 0); ctx.quadraticCurveTo(6, 14, -14, 8); ctx.closePath(); }, "#f3e8d0", 3); ctx.restore(); }
  ctx.restore();
  // ---------- neck + head
  const hx = 104, hy = pose === "peck" ? -168 : -246;
  const neck = () => { ctx.moveTo(60, -215); ctx.quadraticCurveTo(95, -230, hx - 20, hy - 10); ctx.lineTo(hx + 18, hy + 6); ctx.quadraticCurveTo(110, -190, 96, -160); ctx.closePath(); };
  shape(neck, P > 0.5 ? SKIN : FEATHER, 5);
  if (P <= 0.5) { ctx.save(); ctx.beginPath(); neck(); ctx.clip(); for (let i = 0; i < 6; i++) curve([[70 + i * 6, -210 + i * 9], [84 + i * 6, -200 + i * 9], [96 + i * 4, -206 + i * 9]], 2, "rgba(140,110,70,0.4)"); ctx.restore(); }
  ctx.save(); ctx.translate(hx, hy);
  // comb (5 rounded lobes)
  shape(() => { ctx.moveTo(-26, -18); for (let i = 0; i < 5; i++) { const x = -22 + i * 11; ctx.quadraticCurveTo(x - 4, -48 - (i === 2 ? 10 : i % 2 ? 4 : 0), x + 6, -26); } ctx.lineTo(20, -14); ctx.closePath(); }, COMB, 4);
  // head
  circ(0, 0, 30, P > 0.5 ? SKIN : FEATHER, 5);
  ell(10, 2, 14, 12, "rgba(220,90,80,0.55)", 0);           // bare red face skin
  // wattles
  blob([[18, 18], [30, 22], [32, 44], [22, 54], [14, 40]], COMB, 4);
  blob([[8, 20], [18, 24], [18, 42], [8, 46], [4, 32]], "#b01f19", 3);
  ell(-8, 10, 6, 7, "#f6eee0", 2.5);                         // ear lobe
  // beak (upper + lower; opens)
  const ob = open * 0.5;
  shape(() => { ctx.moveTo(24, -6); ctx.quadraticCurveTo(46, -6, 52, 4 - ob * 6); ctx.lineTo(26, 6); ctx.closePath(); }, "#f0b13c", 3.5);
  shape(() => { ctx.moveTo(25, 6); ctx.lineTo(48, 8 + ob * 26); ctx.lineTo(26, 14); ctx.closePath(); }, "#d99a2c", 3.5);
  if (open > 0.2) { ctx.save(); ctx.globalAlpha = 0.6; for (let i = 0; i < 3; i++) curve([[60 + i * 10, -10 - i * 6], [70 + i * 12, -14 - i * 7]], 3, "#fff"); ctx.restore(); }
  // eye
  if (eye === "shut") curve([[-2, -6], [6, -2], [14, -6]], 3.5);
  else {
    const big = eye === "wide" ? 1.35 : 1;
    circ(6, -6, 8 * big, "#f5a623", 3); circ(7 + (o.look || 0) * 2, -6, 4.5 * big, INK, 0); circ(9, -9, 1.8, "#fff", 0);
  }
  ctx.restore();
  ctx.restore();
}
// smooth closed curve through points (local helper, same maths as lib blobPath)
function blobPathXY(pts) {
  const n = pts.length; ctx.moveTo((pts[0][0] + pts[n - 1][0]) / 2, (pts[0][1] + pts[n - 1][1]) / 2);
  for (let i = 0; i < n; i++) { const a = pts[i], b = pts[(i + 1) % n]; ctx.quadraticCurveTo(a[0], a[1], (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); }
  ctx.closePath();
}
export { blobPathXY };

// a loose feather (for the falling / piled feathers): x,y,rot,s
export function feather(x, y, rot = 0, s = 1, col = FEATHER) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(s, s);
  shape(() => { ctx.moveTo(-34, 0); ctx.quadraticCurveTo(-6, -15, 34, -2); ctx.quadraticCurveTo(-4, 13, -34, 0); }, col, 2.5);
  line(-40, 1, 30, -1, 1.8, "rgba(110,85,55,0.7)");
  for (let i = 0; i < 4; i++) line(-20 + i * 12, -1, -14 + i * 12, -9, 1, "rgba(110,85,55,0.35)");
  ctx.restore();
}
export function kernel(x, y, s = 1, rot = 0, glow = 0) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(s, s);
  if (glow) { ctx.fillStyle = rgrad(0, 0, 2, 40, [[0, `rgba(255,200,60,${0.45 * glow})`], [1, "rgba(255,200,60,0)"]]); ctx.fillRect(-40, -40, 80, 80); }
  shape(() => { ctx.moveTo(0, -13); ctx.quadraticCurveTo(12, -10, 10, 4); ctx.quadraticCurveTo(6, 13, 0, 13); ctx.quadraticCurveTo(-6, 13, -10, 4); ctx.quadraticCurveTo(-12, -10, 0, -13); }, "#f3b51f", 2.5);
  ell(-3, -4, 3, 5, "rgba(255,240,170,0.8)", 0);
  ctx.restore();
}

// ======================================================================================================== KING
const ROBE = "#7d1426", ROBE_D = "#4e0b17", ROBE_L = "#a3283a", GOLD = "#e0b43c", GOLD_D = "#9c7418", ERMINE = "#f4efe6", KSKIN = "#e0a47c", BEARD = "#5a4636";
export function ermineSpots(x0, y0, w, h, seed = 1) { const r = rng(seed); for (let i = 0; i < w * h / 2600; i++) { const x = x0 + r() * w, y = y0 + r() * h; shape(() => { ctx.moveTo(x, y - 7); ctx.lineTo(x + 4, y + 6); ctx.lineTo(x - 4, y + 6); ctx.closePath(); }, "#1a1414", 0); } }
export function crown(s = 1, glint = 0) {
  ctx.save(); ctx.scale(s, s);
  // ermine band + red cap
  blob([[-70, -10], [-60, -110], [0, -140], [60, -110], [70, -10]], "#8e1a2a", 4);
  shape(() => { ctx.moveTo(-82, 0); ctx.lineTo(-86, -70); for (let i = 0; i < 5; i++) { const x = -86 + i * 43; ctx.lineTo(x + 10, -70); ctx.lineTo(x + 21, -128 + (i === 2 ? -12 : 0)); ctx.lineTo(x + 32, -70); } ctx.lineTo(86, -70); ctx.lineTo(82, 0); ctx.closePath(); }, grad(0, -130, 0, 0, [[0, "#ffe28a"], [0.5, GOLD], [1, GOLD_D]]), 5);
  for (let i = 0; i < 5; i++) { const x = -86 + 21 + i * 43; circ(x, -132 + (i === 2 ? -12 : 0), 8, "#fff7e0", 3); }
  shape(() => ctx.roundRect(-90, -30, 180, 34, 10), ERMINE, 4); ermineSpots(-88, -28, 176, 30, 4);
  for (const [x, c] of [[-50, "#2f7de0"], [0, "#d0202a"], [50, "#2fa05a"]]) { circ(x, -50, 12, c, 3); circ(x - 3, -53, 3, "rgba(255,255,255,0.8)", 0); }
  if (glint) { ctx.save(); ctx.globalAlpha = glint; ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.moveTo(30, -150); ctx.lineTo(34, -120); ctx.lineTo(30, -90); ctx.lineTo(26, -120); ctx.closePath(); ctx.moveTo(10, -120); ctx.lineTo(30, -116); ctx.lineTo(50, -120); ctx.lineTo(30, -124); ctx.fill(); ctx.restore(); }
  ctx.restore();
}
// king's face (front). mood: "stern"|"smirk"|"cold"|"speak"; talk 0..1
export function kingFace(mood = "stern", talk = 0, look = [0, 0]) {
  // hair at sides
  blob([[-80, -40], [-92, 30], [-70, 80], [-50, 10]], "#6b5444", 4); blob([[80, -40], [92, 30], [70, 80], [50, 10]], "#6b5444", 4);
  ell(-74, 10, 12, 20, KSKIN, 4); ell(74, 10, 12, 20, KSKIN, 4);
  blob([[-70, -40], [-66, 40], [-40, 90], [0, 104], [40, 90], [66, 40], [70, -40], [40, -84], [0, -92], [-40, -84]], KSKIN, 5);
  ctx.save(); ctx.globalAlpha = 0.25; ell(-38, 30, 16, 10, "#c0504a", 0); ell(38, 30, 16, 10, "#c0504a", 0); ctx.restore();
  // beard + moustache
  blob([[-66, 30], [-60, 110], [-30, 170], [0, 186], [30, 170], [60, 110], [66, 30], [40, 70], [0, 80], [-40, 70]], BEARD, 5);
  ctx.save(); ctx.globalAlpha = 0.35; for (let i = 0; i < 9; i++) curve([[-44 + i * 11, 90], [-46 + i * 11.5, 130], [-40 + i * 10, 165]], 2, "#2e241c"); ctx.restore();
  const m = talk * 14;
  if (m > 1) ell(0, 78, 18, m, "#3a1414", 3);
  blob([[-54, 64], [-30, 50], [0, 58], [30, 50], [54, 64], [30, 70], [0, 66], [-30, 70]], "#4a3a2e", 4);
  if (mood === "smirk" && m <= 1) curve([[-14, 80], [6, 82], [22, 74]], 4);
  // nose
  curve([[-4, -10], [-10, 34], [6, 40], [12, 34]], 4.5); ctx.save(); ctx.globalAlpha = 0.15; ell(4, 30, 14, 10, "#7a3a2a", 0); ctx.restore();
  // eyes: hooded, cold
  for (const sx of [-1, 1]) {
    const ex = sx * 32, ey = -6;
    ell(ex, ey, 17, 11, "#fff8ee", 3.5); circ(ex + look[0] * 5, ey + 1 + look[1] * 3, 7, "#3a2a1e", 0); circ(ex + look[0] * 5, ey + 1, 3.2, INK, 0); circ(ex + 3, ey - 2, 2, "#fff", 0);
    shape(() => { ctx.moveTo(ex - 20, ey - 2); ctx.quadraticCurveTo(ex, ey - 16, ex + 20, ey - 2); ctx.lineTo(ex + 20, ey - 14); ctx.lineTo(ex - 20, ey - 14); ctx.closePath(); }, KSKIN, 0);   // heavy lid
    curve([[ex - 20, ey - 3], [ex, ey - 12], [ex + 20, ey - 3]], 3.5);
    const tilt = mood === "cold" || mood === "stern" ? sx * 8 : 0;
    shape(() => { ctx.moveTo(ex - 26, ey - 30 - tilt); ctx.lineTo(ex + 26, ey - 30 + tilt); ctx.lineTo(ex + 24, ey - 20 + tilt); ctx.lineTo(ex - 24, ey - 22 - tilt); ctx.closePath(); }, "#4a3a2e", 3);   // brows
  }
  curve([[-20, -58], [-10, -54], [0, -58]], 2.5, "rgba(100,50,30,0.4)");
}
// full king, front view. o: { armL, armR (angle from hanging, + = forward/out), hold: fn drawn at right hand, mood, talk, t }
export function kingFront(o = {}) {
  const { mood = "stern", talk = 0, t = 0 } = o;
  ctx.save();
  // boots
  for (const sx of [-1, 1]) { shape(() => ctx.roundRect(sx * 50 - 42, -40, 84, 44, 16), "#1d1512", 4); ell(sx * 50 + 10, -30, 16, 5, "rgba(255,255,255,0.15)", 0); }
  // robe body (trapezoid, folds)
  const robe = () => { ctx.moveTo(-120, -560); ctx.quadraticCurveTo(-170, -300, -230, -20); ctx.lineTo(230, -20); ctx.quadraticCurveTo(170, -300, 120, -560); ctx.closePath(); };
  shape(robe, grad(-230, 0, 230, 0, [[0, ROBE_D], [0.35, ROBE_L], [0.6, ROBE], [1, ROBE_D]]), 5);
  ctx.save(); ctx.beginPath(); robe(); ctx.clip(); ctx.globalAlpha = 0.35;
  for (let i = -4; i <= 4; i++) curve([[i * 22, -540], [i * 34 + wave(t, 0.3, i * 0.2) * 3, -280], [i * 50, -20]], 4, ROBE_D);
  ctx.restore();
  // front ermine strip + gold buttons + belt
  shape(() => { ctx.moveTo(-26, -560); ctx.lineTo(-40, -20); ctx.lineTo(40, -20); ctx.lineTo(26, -560); ctx.closePath(); }, ERMINE, 4); ermineSpots(-38, -540, 76, 520, 7);
  shape(() => ctx.rect(-236, -60, 472, 44), ERMINE, 4); ermineSpots(-232, -58, 464, 40, 8);
  shape(() => ctx.roundRect(-140, -330, 280, 30, 8), grad(0, -330, 0, -300, [[0, "#ffe28a"], [1, GOLD_D]]), 4); shape(() => ctx.roundRect(-24, -336, 48, 42, 8), GOLD, 4); circ(0, -315, 9, "#d0202a", 3);
  // arms
  const arm = (sx, a) => {
    ctx.save(); ctx.translate(sx * 125, -540); ctx.rotate(-sx * a);
    shape(() => { ctx.moveTo(-34, 0); ctx.quadraticCurveTo(-48 * sx * 0 - 40, 160, -30, 290); ctx.lineTo(34, 290); ctx.quadraticCurveTo(44, 160, 34, 0); ctx.closePath(); }, grad(-40, 0, 40, 0, [[0, ROBE_D], [0.5, ROBE_L], [1, ROBE_D]]), 5);
    shape(() => ctx.roundRect(-40, 270, 80, 34, 10), ERMINE, 4); ermineSpots(-38, 272, 76, 30, 9 + sx);
    // hand
    blob([[-24, 300], [24, 300], [30, 340], [16, 366], [-14, 366], [-30, 340]], KSKIN, 4);
    circ(sx * 10, 344, 7, GOLD, 3); circ(sx * 10, 344, 3, "#d0202a", 0);
    if (sx === 1 && o.hold) { ctx.save(); ctx.translate(0, 350); o.hold(); ctx.restore(); }
    ctx.restore();
  };
  arm(-1, o.armL || 0.06); arm(1, o.armR || 0.06);
  // ermine cape collar
  shape(() => { ctx.moveTo(-190, -500); ctx.quadraticCurveTo(-150, -600, 0, -612); ctx.quadraticCurveTo(150, -600, 190, -500); ctx.quadraticCurveTo(100, -440, 0, -450); ctx.quadraticCurveTo(-100, -440, -190, -500); }, ERMINE, 5); ermineSpots(-180, -600, 360, 140, 3);
  // gold chain + medallion
  curve([[-120, -520], [-60, -430], [0, -410], [60, -430], [120, -520]], 7, GOLD); circ(0, -400, 26, grad(0, -426, 0, -374, [[0, "#ffe28a"], [1, GOLD_D]]), 4); circ(0, -400, 10, "#d0202a", 3);
  // head
  ctx.save(); ctx.translate(0, -690); kingFace(mood, talk, o.look || [0, 0]); ctx.translate(0, -80); crown(0.95, o.glint || 0); ctx.restore();
  ctx.restore();
}
// side view, facing right. o: { step (walk phase), armF (front arm forward angle), drop (fingers open), t, mood }
export function kingSide(o = {}) {
  const { t = 0, walk = 0 } = o;
  const ph = walk ? t * 1.1 : 0, s1 = Math.sin(ph * TAU) * walk;
  ctx.save(); if (o.dir === -1) ctx.scale(-1, 1);
  // boots (stride)
  for (const [k, sh] of [[s1, "#1d1512"], [-s1, "#2a1f1a"]]) { ctx.save(); ctx.translate(k * 50, -Math.max(0, k) * 14); shape(() => { ctx.moveTo(-40, 0); ctx.lineTo(-40, -50); ctx.lineTo(20, -50); ctx.quadraticCurveTo(70, -30, 74, 0); ctx.closePath(); }, sh, 4); ell(30, -36, 14, 4, "rgba(255,255,255,0.18)", 0); ctx.restore(); }
  // robe (side), sways with the stride
  const sw = s1 * 12;
  const robe = () => { ctx.moveTo(-70, -560); ctx.quadraticCurveTo(-120 - sw, -280, -150 - sw, -40); ctx.lineTo(130 + sw, -40); ctx.quadraticCurveTo(110, -300, 80, -560); ctx.closePath(); };
  // cape behind
  shape(() => { ctx.moveTo(-60, -560); ctx.quadraticCurveTo(-180 - sw, -300, -210 - sw * 1.5, -30); ctx.lineTo(-100, -30); ctx.quadraticCurveTo(-90, -300, -20, -560); ctx.closePath(); }, ROBE_D, 5);
  shape(robe, grad(-150, 0, 130, 0, [[0, ROBE_D], [0.55, ROBE_L], [1, ROBE]]), 5);
  ctx.save(); ctx.beginPath(); robe(); ctx.clip(); ctx.globalAlpha = 0.35; for (let i = -3; i <= 3; i++) curve([[i * 18, -540], [i * 30 - sw * 0.5, -280], [i * 44 - sw, -40]], 4, ROBE_D); ctx.restore();
  shape(() => ctx.rect(-156 - sw, -76, 292 + sw * 2, 40), ERMINE, 4); ermineSpots(-150 - sw, -74, 280, 36, 12);
  shape(() => ctx.roundRect(-96, -330, 196, 28, 8), grad(0, -330, 0, -300, [[0, "#ffe28a"], [1, GOLD_D]]), 4);
  // collar
  shape(() => { ctx.moveTo(-110, -500); ctx.quadraticCurveTo(-90, -600, 20, -606); ctx.quadraticCurveTo(110, -590, 120, -500); ctx.quadraticCurveTo(10, -450, -110, -500); }, ERMINE, 5); ermineSpots(-100, -596, 210, 120, 13);
  // head (profile)
  ctx.save(); ctx.translate(10, -690);
  blob([[-70, -40], [-80, 40], [-50, 90], [-20, 40]], "#6b5444", 4);
  blob([[-72, -70], [-86, 20], [-60, 80], [-30, 70], [-20, -10], [20, -40], [40, -70], [0, -96], [-40, -92]], "#6b5444", 4);
  blob([[-62, -50], [-60, 50], [-30, 96], [20, 104], [52, 80], [60, 40], [74, 20], [62, 0], [64, -40], [30, -86], [-20, -92]], KSKIN, 5);
  shape(() => { ctx.moveTo(56, 0); ctx.quadraticCurveTo(90, 18, 70, 34); ctx.lineTo(58, 30); ctx.closePath(); }, KSKIN, 4);   // nose
  blob([[-20, 40], [0, 130], [30, 180], [56, 150], [70, 60], [50, 40], [20, 56]], BEARD, 5);
  blob([[20, 44], [60, 40], [74, 54], [40, 60]], "#4a3a2e", 3.5);
  ell(-24, 14, 12, 18, KSKIN, 4);
  ell(36, -6, 10, 7, "#fff8ee", 3); circ(40, -5, 4.5, INK, 0);
  shape(() => { ctx.moveTo(24, -10); ctx.quadraticCurveTo(36, -18, 50, -10); ctx.lineTo(50, -18); ctx.lineTo(24, -18); ctx.closePath(); }, KSKIN, 0); curve([[24, -9], [36, -16], [50, -9]], 3);
  shape(() => { ctx.moveTo(18, -30); ctx.lineTo(58, -26); ctx.lineTo(56, -18); ctx.lineTo(20, -22); ctx.closePath(); }, "#4a3a2e", 3);
  blob([[-66, -60], [-74, 10], [-56, 60], [-36, 40], [-30, -20], [10, -50], [30, -70], [-10, -90], [-44, -84]], "#6b5444", 4);
  ctx.translate(-6, -80); crown(0.85, o.glint || 0);
  ctx.restore();
  // front arm
  ctx.save(); ctx.translate(40, -530); ctx.rotate(-(o.armF || 0.05) + s1 * 0.08);
  shape(() => { ctx.moveTo(-32, 0); ctx.quadraticCurveTo(-40, 160, -30, 280); ctx.lineTo(32, 280); ctx.quadraticCurveTo(40, 160, 32, 0); ctx.closePath(); }, grad(-40, 0, 40, 0, [[0, ROBE], [0.5, ROBE_L], [1, ROBE_D]]), 5);
  shape(() => ctx.roundRect(-38, 262, 76, 32, 10), ERMINE, 4); ermineSpots(-36, 264, 72, 28, 21);
  blob([[-22, 292], [24, 292], [30, 330], [14, 356], [-12, 356], [-28, 330]], KSKIN, 4);
  if (o.drop) for (let i = 0; i < 4; i++) limb([[-16 + i * 10, 350], [-18 + i * 11, 372 + o.drop * 8]], 9, KSKIN);
  circ(8, 330, 6, GOLD, 3);
  if (o.hold) { ctx.save(); ctx.translate(0, 340); o.hold(); ctx.restore(); }
  ctx.restore();
  ctx.restore();
}
// big hand close-up (enters from the top). o: { pose: "grip"|"pinch"|"open"|"drop"|"palm", t }
export function kingHand(o = {}) {
  const { pose = "grip" } = o;
  ctx.save();
  // sleeve
  shape(() => { ctx.moveTo(-95, -520); ctx.lineTo(-90, -110); ctx.lineTo(90, -110); ctx.lineTo(95, -520); ctx.closePath(); }, grad(-95, 0, 95, 0, [[0, ROBE_D], [0.45, ROBE_L], [1, ROBE_D]]), 6);
  ctx.save(); ctx.globalAlpha = 0.3; for (let i = -2; i <= 2; i++) curve([[i * 30, -520], [i * 32 + 6, -300], [i * 30, -120]], 4, ROBE_D); ctx.restore();
  shape(() => ctx.roundRect(-104, -150, 208, 70, 18), ERMINE, 5); ermineSpots(-100, -146, 200, 62, 31);
  if (pose === "grip") {
    blob([[-80, -86], [80, -86], [96, -10], [70, 60], [-60, 66], [-92, 0]], KSKIN, 6);
    for (let i = 0; i < 4; i++) { const x = -58 + i * 36; shape(() => ctx.roundRect(x - 18, 10, 36, 64, 16), KSKIN, 5); curve([[x - 12, 40], [x + 12, 40]], 3, "rgba(120,60,40,0.5)"); }
    blob([[60, -50], [104, -20], [100, 30], [70, 40]], KSKIN, 5);
    shape(() => ctx.roundRect(-22, 22, 30, 22, 6), GOLD, 4); circ(-7, 33, 7, "#d0202a", 3);
  } else if (pose === "open" || pose === "palm" || pose === "drop") {
    const spread = pose === "drop" ? 1 : 0.4;
    blob([[-84, -86], [84, -86], [92, 40], [60, 100], [-60, 100], [-92, 40]], KSKIN, 6);
    for (let i = 0; i < 4; i++) { const x = -60 + i * 40, a = (i - 1.5) * 0.12 * spread; ctx.save(); ctx.translate(x, 90); ctx.rotate(a); shape(() => ctx.roundRect(-17, -10, 34, 110 - Math.abs(i - 1.5) * 14, 16), KSKIN, 5); curve([[-10, 40], [10, 40]], 3, "rgba(120,60,40,0.4)"); ctx.restore(); }
    ctx.save(); ctx.translate(86, 0); ctx.rotate(-0.7 - spread * 0.3); shape(() => ctx.roundRect(-18, -10, 36, 96, 16), KSKIN, 5); ctx.restore();
    curve([[-50, 10], [-10, 40], [40, 20]], 3, "rgba(150,70,50,0.45)"); curve([[-60, 50], [0, 64], [50, 50]], 3, "rgba(150,70,50,0.45)");
    shape(() => ctx.roundRect(-46, 120, 30, 20, 6), GOLD, 4); circ(-31, 130, 6, "#d0202a", 3);
  } else if (pose === "pinch") {
    blob([[-80, -86], [80, -86], [92, 0], [60, 60], [-60, 60], [-90, 0]], KSKIN, 6);
    for (let i = 1; i < 4; i++) { const x = -58 + i * 34; shape(() => ctx.roundRect(x - 16, 20, 32, 58, 15), KSKIN, 5); }
    ctx.save(); ctx.translate(-56, 40); ctx.rotate(0.5); shape(() => ctx.roundRect(-16, -6, 32, 96, 15), KSKIN, 5); ctx.restore();   // index, bent to pinch
    ctx.save(); ctx.translate(70, 10); ctx.rotate(0.9); shape(() => ctx.roundRect(-17, -6, 34, 100, 16), KSKIN, 5); ctx.restore();   // thumb
    shape(() => ctx.roundRect(4, 34, 28, 20, 6), GOLD, 4); circ(18, 44, 6, "#d0202a", 3);
  }
  ctx.restore();
}

// ======================================================================================================== COURT
const NOBLE = [
  { coat: "#3f5a3a", hat: "cap", hatCol: "#2a3826", skin: "#e8b48e", hair: "#3a2a1e", feather: "#d8c070" },
  { coat: "#2f4466", hat: "hood", hatCol: "#243550", skin: "#d89a72", hair: "#1e1612" },
  { coat: "#6b4a2a", hat: "coif", hatCol: "#efe6d4", skin: "#f0c4a0", hair: "#8a5a32", female: true },
  { coat: "#5a2e52", hat: "cap", hatCol: "#3a1e36", skin: "#c88a62", hair: "#2a1a12", feather: "#f0f0f0" },
  { coat: "#4a4a52", hat: "none", skin: "#e8b48e", hair: "#bfb6a8", beard: "#cfc8bb" },
  { coat: "#7a5a1e", hat: "hennin", hatCol: "#8a2a3a", skin: "#f0c8a8", hair: "#5a3a1e", female: true },
];
// o: { v (variant), mood: "calm"|"shock"|"fear"|"look", look, t, adviser (dark robe + chain) }
export function noble(o = {}) {
  const N = NOBLE[(o.v || 0) % NOBLE.length], { mood = "calm", t = 0 } = o;
  const coat = o.adviser ? "#221a24" : N.coat;
  ctx.save(); if (o.dir === -1) ctx.scale(-1, 1);
  shape(() => { ctx.moveTo(-60, -330); ctx.quadraticCurveTo(-90, -160, -110, 0); ctx.lineTo(110, 0); ctx.quadraticCurveTo(90, -160, 60, -330); ctx.closePath(); }, grad(-110, 0, 110, 0, [[0, shadeC(coat, -0.35)], [0.45, shadeC(coat, 0.18)], [1, shadeC(coat, -0.35)]]), 4.5);
  ctx.save(); ctx.globalAlpha = 0.3; for (let i = -2; i <= 2; i++) curve([[i * 16, -320], [i * 30, -150], [i * 44, -4]], 3, shadeC(coat, -0.5)); ctx.restore();
  if (o.adviser) { curve([[-50, -320], [0, -250], [50, -320]], 6, GOLD); circ(0, -246, 14, GOLD, 3); }
  else { shape(() => ctx.rect(-22, -330, 44, 330), shadeC(coat, 0.3), 0); for (let i = 0; i < 6; i++) circ(0, -300 + i * 48, 5, GOLD, 2); }
  // arms at sides (or hands to mouth in fear)
  for (const sx of [-1, 1]) { const up = mood === "fear" && sx === 1; limb(up ? [[sx * 54, -310], [sx * 70, -240], [10, -360]] : [[sx * 56, -310], [sx * 72, -200], [sx * 66, -120]], 34, shadeC(coat, -0.1)); circ(up ? 10 : sx * 66, up ? -360 : -116, 16, N.skin, 3.5); }
  // head
  ctx.save(); ctx.translate(0, -395);
  if (N.female) blob([[-50, -30], [-56, 50], [-36, 80], [36, 80], [56, 50], [50, -30]], N.hair, 4);
  ell(0, 52, 16, 14, N.skin, 4);
  blob([[-44, -20], [-42, 30], [-20, 58], [0, 62], [20, 58], [42, 30], [44, -20], [26, -52], [0, -58], [-26, -52]], N.skin, 4);
  if (N.beard) blob([[-40, 16], [-30, 66], [0, 84], [30, 66], [40, 16], [0, 40]], N.beard, 4);
  const lk = o.look || 0;
  for (const sx of [-1, 1]) {
    const ex = sx * 17, big = mood === "shock" || mood === "fear" ? 1.4 : 1;
    ell(ex, -2, 9 * big, 8 * big, "#fffaf0", 3); circ(ex + lk * 4, -1, 4.2, INK, 0); circ(ex + lk * 4 + 1.5, -3, 1.3, "#fff", 0);
    const by = mood === "shock" || mood === "fear" ? -22 : -15;
    line(ex - 10, by + (mood === "fear" ? sx * -3 : 0), ex + 10, by - (mood === "fear" ? sx * -3 : 0), 3.5);
  }
  curve([[-3, 4], [-6, 22], [4, 24]], 3);
  if (mood === "shock") ell(0, 38, 7, 10, "#5a1e1a", 3); else if (mood === "fear") curve([[-12, 40], [0, 34], [12, 40]], 3.5); else line(-10, 38, 10, 38, 3.5);
  if (mood === "fear" || mood === "shock") { ctx.save(); ctx.globalAlpha = 0.8; ell(38, -20, 4, 7, "#9fd8ff", 2); ctx.restore(); }  // sweat drop
  // hats
  if (N.hat === "cap") { blob([[-58, -40], [-30, -80], [30, -84], [60, -44], [0, -36]], N.hatCol, 4); if (N.feather) curve([[30, -76], [70, -120], [90, -110]], 7, N.feather); }
  if (N.hat === "hood") blob([[-58, 20], [-60, -50], [0, -90], [60, -50], [58, 20], [44, -36], [0, -60], [-44, -36]], N.hatCol, 4);
  if (N.hat === "coif") blob([[-52, 10], [-50, -50], [0, -72], [50, -50], [52, 10], [40, -34], [0, -50], [-40, -34]], N.hatCol, 4);
  if (N.hat === "hennin") { poly([[-34, -50], [34, -50], [0, -190]], N.hatCol, 4); curve([[0, -190], [40, -150], [60, -60]], 3, "rgba(255,255,255,0.6)"); }
  if (N.hat === "none") blob([[-46, -20], [-40, -56], [0, -64], [40, -56], [46, -20], [30, -44], [-30, -44]], N.hair, 4);
  ctx.restore();
  ctx.restore();
}
export function guard(o = {}) {
  ctx.save(); if (o.dir === -1) ctx.scale(-1, 1);
  shape(() => { ctx.moveTo(-56, -330); ctx.lineTo(-74, -150); ctx.lineTo(-60, 0); ctx.lineTo(60, 0); ctx.lineTo(74, -150); ctx.lineTo(56, -330); ctx.closePath(); }, grad(-70, 0, 70, 0, [[0, "#5d6470"], [0.5, "#b8c0cc"], [1, "#4d5460"]]), 4.5);
  shape(() => ctx.rect(-60, -200, 120, 120), "#7d1426", 3.5); poly([[-20, -170], [20, -170], [0, -120]], GOLD, 3);
  line(80, 20, 80, -560, 8, "#6b4a2f"); poly([[80, -560], [120, -520], [80, -500], [80, -470], [50, -520]], "#c9d0da", 4);
  ctx.save(); ctx.translate(0, -390); ell(0, 0, 40, 46, "#e0a47c", 4); shape(() => { ctx.moveTo(-48, 6); ctx.quadraticCurveTo(-46, -64, 0, -66); ctx.quadraticCurveTo(46, -64, 48, 6); ctx.lineTo(28, -6); ctx.lineTo(-28, -6); ctx.closePath(); }, "#aeb6c2", 4); line(0, -66, 0, -6, 4, "#7d8592");
  line(-22, 10, -8, 10, 3.5); line(8, 10, 22, 10, 3.5); line(-8, 30, 8, 30, 3); ctx.restore();
  ctx.restore();
}
export function shadeC(hex, k) {
  const n = parseInt(hex.slice(1), 16); let r = n >> 16, g = (n >> 8) & 255, b = n & 255;
  const f = (c) => Math.round(clamp(k > 0 ? c + (255 - c) * k : c * (1 + k), 0, 255));
  return `rgb(${f(r)},${f(g)},${f(b)})`;
}
export { ROBE, ROBE_D, ROBE_L, GOLD, ERMINE, KSKIN, FEATHER };
