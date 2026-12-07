// Sets and props: savanna by time of day, camp, modern rooms, skeletons, maps, farm, city.
import { ink, ctx, W, H, INK, PAPER, rng, ell, circ, blob, line, curve, poly, shape, text, wave, clamp, lerp, sm, card } from "./lib.js";
import { flame } from "./chars.js";

export const HZ = 640; // horizon y

const SKIES = {
  dawn: ["#f6c99a", "#f4a97c", "#fbe3bf"], day: ["#9fd0e6", "#c4e3ee", "#eef3e6"], noon: ["#a7d8ec", "#d6edf1", "#fff6dc"],
  dusk: ["#5d4b7a", "#e0795a", "#f8c27c"], night: ["#0f1630", "#1d2a4f", "#2e3b60"], heat: ["#f0b35e", "#f6d28a", "#fff0c4"],
};
export function sky(kind = "day", t = 0, sunK = null) {
  const c = SKIES[kind];
  const g = ctx.createLinearGradient(0, 0, 0, HZ + 40); g.addColorStop(0, c[0]); g.addColorStop(0.6, c[1]); g.addColorStop(1, c[2]);
  ctx.fillStyle = g; ctx.fillRect(-400, -400, W + 800, HZ + 440);
  if (kind === "night") {
    const r = rng(77); ctx.fillStyle = "#fff8de";
    for (let i = 0; i < 160; i++) { const x = r() * (W + 400) - 200, y = r() * HZ * 0.9, s = r() * 2.6 + 0.6, tw = 0.6 + 0.4 * wave(t, 0.5 + r(), r()); ctx.globalAlpha = tw; ctx.beginPath(); ctx.arc(x, y, s, 0, 7); ctx.fill(); }
    ctx.globalAlpha = 1; circ(1500, 170, 46, "#fff3c8", 4); circ(1522, 158, 40, c[0], 0);
  } else {
    const sx = { dawn: 420, day: 1460, noon: 980, dusk: 1500, heat: 980 }[kind], sy = { dawn: HZ - 60, day: 190, noon: 120, dusk: HZ - 40, heat: 130 }[kind];
    const g2 = ctx.createRadialGradient(sx, sy, 20, sx, sy, 260); g2.addColorStop(0, "rgba(255,240,190,0.9)"); g2.addColorStop(1, "rgba(255,240,190,0)");
    ctx.fillStyle = g2; ctx.fillRect(sx - 270, sy - 270, 540, 540);
    circ(sx, sy, kind === "heat" ? 80 : 62, kind === "dusk" ? "#f6914f" : "#ffe08a", 4);
    if (kind === "heat") for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283 + t * 0.2; line(sx + Math.cos(a) * 100, sy + Math.sin(a) * 100, sx + Math.cos(a) * 140, sy + Math.sin(a) * 140, 6, "#e9a23b"); }
    // clouds
    if (kind !== "heat") { const r = rng(9); for (let i = 0; i < 3; i++) { const x = ((r() * W + t * 12) % (W + 400)) - 200, y = 90 + r() * 200; cloud(x, y, 0.7 + r() * 0.6); } }
  }
}
export function cloud(x, y, s) { ctx.save(); ctx.translate(x, y); ctx.scale(s, s); blob([[-120, 20], [-90, -20], [-30, -50], [30, -46], [90, -20], [130, 18], [60, 34], [-60, 34]], "rgba(255,255,255,0.85)", 4); ctx.restore(); }

export function land(kind = "day", t = 0, o = {}) {
  const night = kind === "night", dusk = kind === "dusk";
  const far = night ? "#2b3352" : dusk ? "#9a6a6e" : "#c9b48a", mid = night ? "#232a44" : dusk ? "#8a5d4f" : "#d8b878", near = night ? "#1b2036" : dusk ? "#6e4a37" : "#e3c07f";
  // far hills
  blob([[-300, HZ + 10], [-100, HZ - 50], [200, HZ - 80], [520, HZ - 40], [800, HZ - 90], [1150, HZ - 50], [1500, HZ - 110], [1900, HZ - 50], [2300, HZ - 20], [2300, HZ + 60], [-300, HZ + 60]], far, 4);
  shape(() => ctx.rect(-400, HZ, W + 800, H - HZ + 400), mid, 0);
  line(-400, HZ, W + 400, HZ, 4);
  // ground texture strokes
  const r = rng(o.seed || 3); ctx.save(); ctx.globalAlpha = 0.35;
  for (let i = 0; i < 70; i++) { const y = HZ + 20 + Math.pow(r(), 1.6) * (H - HZ), x = r() * (W + 600) - 300, l = 20 + (y - HZ) * 0.15; line(x, y, x + l, y, 3, night ? "#11152a" : "#a98448"); }
  ctx.restore();
  // acacia trees
  if (o.trees !== false) for (const [x, y, s] of o.treeAt || [[260, HZ + 6, 0.8], [1650, HZ + 2, 1.1], [1190, HZ - 4, 0.5]]) acacia(x, y, s, night ? "#141a2e" : null);
  // grass tufts
  const r2 = rng((o.seed || 3) + 1);
  for (let i = 0; i < (o.grass ?? 40); i++) { const x = r2() * (W + 400) - 200, y = HZ + 30 + r2() * (H - HZ - 20); tuft(x, y, 0.5 + (y - HZ) / 500, t, night ? "#2a3150" : "#b49452"); }
}
export function acacia(x, y, s = 1, col = null) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  const trunk = col || "#6b4a2f", leaf = col || "#7c9a4b";
  shape(() => { ctx.moveTo(-10, 0); ctx.lineTo(-6, -120); ctx.lineTo(-60, -190); ctx.lineTo(-50, -196); ctx.lineTo(0, -140); ctx.lineTo(56, -200); ctx.lineTo(66, -192); ctx.lineTo(10, -120); ctx.lineTo(12, 0); ctx.closePath(); }, trunk, 4);
  blob([[-190, -200], [-120, -250], [0, -268], [130, -252], [200, -206], [100, -190], [-100, -188]], leaf, 4);
  ctx.restore();
}
export function tuft(x, y, s, t, col) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  const b = wave(t, 0.4, x * 0.001) * 4;
  for (const a of [-0.5, -0.2, 0.1, 0.4]) curve([[0, 0], [a * 20 + b * 0.5, -18], [a * 40 + b, -36]], 4, col);
  ctx.restore();
}
export function hut(x, y, s = 1, night = false) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  blob([[-150, 0], [-130, -90], [-60, -150], [20, -160], [100, -120], [150, -40], [156, 0]], night ? "#2c2a3a" : "#b8955a", 5);
  ctx.save(); ctx.globalAlpha = 0.4; for (let i = 0; i < 9; i++) curve([[-130 + i * 32, -10], [-110 + i * 30, -80], [-60 + i * 18, -140]], 3); ctx.restore();
  blob([[-36, 0], [-30, -60], [0, -76], [30, -60], [36, 0]], night ? "#0e0c16" : "#3a2a1c", 4);
  ctx.restore();
}
export function fire(x, y, s = 1, t = 0, lit = 1) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2; ell(Math.cos(a) * 80, Math.sin(a) * 22 + 10, 26, 16, "#8d8a84", 4); }
  line(-60, 8, 50, -16, 14, "#5a3a22"); line(-50, -14, 60, 10, 14, "#6a4428");
  if (lit > 0.05) { flame(0, 0, 0.6 * lit, t); const r = rng(Math.floor(t * 6)); ctx.fillStyle = "#ffc56a"; for (let i = 0; i < 6; i++) { const k = (t * 0.7 + i / 6) % 1; ctx.globalAlpha = 1 - k; ctx.beginPath(); ctx.arc(Math.sin(i * 7 + t) * 30 * k, -60 - k * 220, 4, 0, 7); ctx.fill(); } ctx.globalAlpha = 1; }
  else { ctx.save(); ctx.globalAlpha = 0.5; for (let i = 0; i < 3; i++) curve([[i * 14 - 14, -20], [i * 14 - 4 + wave(t, 0.5, i) * 10, -80], [i * 14 - 14, -140]], 5, "#9c9a96"); ctx.restore(); circ(0, -6, 18, "#e2502a", 0); }
  ctx.restore();
}
export function rack(x, y, s = 1, meat = 3) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  line(-110, 0, -90, -170, 8, "#6b4a2f"); line(-70, 0, -90, -170, 8, "#6b4a2f"); line(110, 0, 90, -170, 8, "#6b4a2f"); line(70, 0, 90, -170, 8, "#6b4a2f");
  line(-110, -160, 110, -160, 8, "#6b4a2f");
  for (let i = 0; i < meat; i++) { const mx = -60 + i * 50; line(mx, -160, mx, -140, 3); blob([[mx - 14, -140], [mx + 14, -140], [mx + 10, -90], [mx, -80], [mx - 10, -92]], "#a8432f", 4); }
  ctx.restore();
}
export function ground(kind = "dirt") {
  shape(() => ctx.rect(-400, HZ, W + 800, H - HZ + 400), kind === "dirt" ? "#c49a63" : "#8fae5a", 0);
  line(-400, HZ, W + 400, HZ, 5);
}

// ---------- modern ----------
export function room(o = {}) {
  const { wall = "#e8dcc6", floor = "#a7835c", win = true, night = false } = o;
  shape(() => ctx.rect(-400, -400, W + 800, 1170), night ? "#3d4260" : wall, 0);
  shape(() => ctx.rect(-400, 770, W + 800, 600), floor, 0); line(-400, 770, W + 400, 770, 5);
  ctx.save(); ctx.globalAlpha = 0.25; for (let i = 0; i < 12; i++) line(-200 + i * 220, 770, -360 + i * 260, 1100, 3); ctx.restore();
  if (win) {
    const wx = o.winX ?? 1380;
    shape(() => ctx.rect(wx, 180, 340, 300), night ? "#18213f" : "#bfe2f2", 5);
    if (night) { circ(wx + 250, 260, 22, "#fff3c8", 3); } else { circ(wx + 80, 260, 34, "#ffe08a", 3); }
    line(wx + 170, 180, wx + 170, 480, 5); line(wx, 330, wx + 340, 330, 5);
    shape(() => ctx.rect(wx - 30, 480, 400, 22), "#d8c7a8", 4);
  }
}
export function bed(x, y, sleeper) {
  ctx.save(); ctx.translate(x, y);
  shape(() => ctx.rect(-360, -150, 40, 200), "#7a5230", 5);
  shape(() => ctx.roundRect(-330, -80, 680, 100, 14), "#f5f0e6", 5);
  shape(() => ctx.roundRect(-310, -120, 170, 60, 26), "#ffffff", 5);
  if (sleeper) sleeper();
  shape(() => ctx.roundRect(-170, -96, 520, 90, 30), "#6e93c9", 5);
  shape(() => ctx.rect(-330, 20, 680, 40), "#7a5230", 5);
  ctx.restore();
}
export function nightstand(x, y) { ctx.save(); ctx.translate(x, y); shape(() => ctx.rect(-80, -120, 160, 120), "#9c7146", 5); line(-80, -70, 80, -70, 4); circ(0, -95, 6, INK, 0); ctx.restore(); }
export function alarm(x, y, s = 1, t = 0, ringing = 1, time = "6:30") {
  ctx.save(); ctx.translate(x + (ringing ? wave(t, 14) * 7 : 0), y); ctx.rotate(ringing ? wave(t, 11) * 0.08 : 0); ctx.scale(s, s);
  line(-40, 50, -54, 74, 8); line(40, 50, 54, 74, 8);
  circ(-46, -58, 24, "#c0392b", 5); circ(46, -58, 24, "#c0392b", 5); line(0, -70, 0, -86, 6);
  circ(0, 0, 70, "#d9473a", 6); circ(0, 0, 54, "#fff8ec", 4);
  for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283; line(Math.cos(a) * 46, Math.sin(a) * 46, Math.cos(a) * 52, Math.sin(a) * 52, 3); }
  const [hh, mm] = time.split(":").map(Number);
  const ah = ((hh % 12) + mm / 60) / 12 * 6.283 - 1.5708, am = mm / 60 * 6.283 - 1.5708;
  line(0, 0, Math.cos(ah) * 26, Math.sin(ah) * 26, 6); line(0, 0, Math.cos(am) * 40, Math.sin(am) * 40, 4);
  if (ringing) for (const sd of [-1, 1]) for (let i = 0; i < 3; i++) { const k = (t * 2 + i / 3) % 1; ctx.save(); ctx.globalAlpha = 1 - k; curve([[sd * (90 + k * 40), -40 - i * 4], [sd * (104 + k * 40), 0], [sd * (90 + k * 40), 40]], 5, "#c0392b"); ctx.restore(); }
  ctx.restore();
}
export function desk(x, y) {
  ctx.save(); ctx.translate(x, y);
  shape(() => ctx.rect(-260, -20, 520, 30), "#8a6440", 5); line(-230, 10, -230, 200, 8); line(230, 10, 230, 200, 8);
  shape(() => ctx.roundRect(-110, -170, 220, 140, 8), "#2d3240", 5); ctx.fillStyle = "#9cd2f0"; ctx.fillRect(-96, -158, 192, 114);
  shape(() => ctx.rect(-130, -30, 260, 12), "#555", 4);
  ctx.restore();
}
export function washer(x, y, s = 1, t = 0) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  shape(() => ctx.roundRect(-110, -260, 220, 260, 16), "#f4f4f2", 5); line(-110, -210, 110, -210, 4);
  circ(0, -110, 70, "#9fc7dd", 6); circ(0, -110, 50, "#cfe6f2", 4);
  ctx.save(); ctx.translate(0, -110); ctx.rotate(t * 6); for (let i = 0; i < 3; i++) { ctx.rotate(2.09); blob([[10, 0], [36, -8], [40, 12], [16, 16]], ["#e06a5a", "#6b8fd6", "#f2c94c"][i], 3); } ctx.restore();
  circ(70, -236, 10, "#ccc", 3); circ(40, -236, 10, "#ccc", 3);
  ctx.restore();
}
export function microwave(x, y, s = 1) { ctx.save(); ctx.translate(x, y); ctx.scale(s, s); shape(() => ctx.roundRect(-150, -120, 300, 120, 10), "#e4e4e8", 5); shape(() => ctx.rect(-130, -100, 190, 80), "#3b4550", 4); for (let i = 0; i < 6; i++) circ(100, -96 + i * 14, 4, INK, 0); ctx.restore(); }
export function car(x, y, s = 1, col = "#d9473a", t = 0) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  blob([[-200, -30], [-180, -80], [-90, -90], [-40, -150], [80, -150], [140, -90], [210, -70], [220, -30], [200, -10], [-190, -10]], col, 5);
  poly([[-30, -138], [70, -138], [118, -92], [-80, -92]], "#bfe2f2", 4); line(20, -138, 20, -92, 4);
  for (const wx of [-120, 130]) { ctx.save(); ctx.translate(wx, -10); ctx.rotate(t * 8); circ(0, 0, 40, "#333", 5); circ(0, 0, 16, "#bbb", 4); line(-14, 0, 14, 0, 3); ctx.restore(); }
  ctx.restore();
}
export function clockFace(x, y, r, hFrac, opts = {}) {
  circ(x, y, r, opts.fill || "#fff8ec", 6);
  for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283 - 1.5708; line(x + Math.cos(a) * r * 0.82, y + Math.sin(a) * r * 0.82, x + Math.cos(a) * r * 0.92, y + Math.sin(a) * r * 0.92, 4); }
  const a = hFrac * 6.283 - 1.5708; line(x, y, x + Math.cos(a) * r * 0.55, y + Math.sin(a) * r * 0.55, 8);
  const m = (hFrac * 12 % 1) * 6.283 - 1.5708; line(x, y, x + Math.cos(m) * r * 0.78, y + Math.sin(m) * r * 0.78, 5);
  circ(x, y, 7, INK, 0);
}

// ---------- skeleton in a dig cross-section ----------
// health 1 = strong hunter-gatherer, 0 = worn farmer; lying horizontally, head to the left; len ~ 520 at s=1
export function skeleton(x, y, s = 1, health = 1, t = 0, hi = null) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s * (health > 0.5 ? 1.08 : 0.9), s * (health > 0.5 ? 1.0 : 0.94));
  const bone = health > 0.5 ? "#f1e6cc" : "#e2d3ad", th = health > 0.5 ? 1.25 : 0.85;
  const B = (x1, y1, x2, y2, w) => { line(x1, y1, x2, y2, w * th + 9); line(x1, y1, x2, y2, w * th, bone); circ(x1, y1, w * th * 0.75, bone, 4); circ(x2, y2, w * th * 0.75, bone, 4); };
  // spine (curved & worn for the farmer)
  const sp = []; for (let i = 0; i < 16; i++) { const u = i / 15; sp.push([-150 + u * 290, (health > 0.5 ? 0 : -26 * Math.sin(u * Math.PI)) ]); }
  for (let i = 0; i < 16; i++) { const [vx, vy] = sp[i]; ell(vx, vy, 9, 12, bone, 4); if (health < 0.5 && i % 3 === 1) { ctx.save(); ctx.globalAlpha = 0.7; circ(vx, vy + 14, 5, "#b55a3c", 0); ctx.restore(); } }
  // ribs
  for (let i = 0; i < 6; i++) { const rx = -110 + i * 22; ctx.beginPath(); ctx.ellipse(rx, sp[2 + i][1], 16, 58 - i * 3, 0.15, -1.4, 1.4); ink(10 * th + 4); ctx.stroke(); ink(7 * th, bone); ctx.stroke(); }
  // skull
  blob([[-250, -20], [-246, -60], [-210, -78], [-170, -62], [-160, -20], [-176, 14], [-206, 26], [-240, 14]], bone, 5);
  circ(-214, -26, 13, INK, 0); circ(-186, -24, 11, INK, 0);
  shape(() => ctx.rect(-214, 6, 40, 18), bone, 4);
  for (let i = 0; i < 5; i++) { const decay = health < 0.5 && (i === 1 || i === 3); shape(() => ctx.rect(-212 + i * 8, 8, 7, 12), decay ? "#6b4a2b" : "#fffdf3", 2); }
  // pelvis
  blob([[130, -40], [178, -58], [196, -10], [180, 40], [134, 48], [120, 6]], bone, 5);
  // arms
  B(-120, -30, -40, -70, 12); B(-40, -70, 40, -50, 10);
  B(-120, 30, -40, 70, 12); B(-40, 70, 40, 54, 10);
  // legs
  B(180, -20, 300, -36, 16); B(300, -36, 420, -30, 14);
  B(180, 26, 300, 40, 16); B(300, 40, 420, 34, 14);
  for (const fy of [-30, 34]) blob([[420, fy - 10], [460, fy - 16], [470, fy], [460, fy + 12], [420, fy + 10]], bone, 4);
  if (health < 0.5) { ctx.save(); ctx.globalAlpha = 0.65; for (const [jx, jy] of [[300, -36], [300, 40]]) circ(jx, jy, 22, "rgba(190,70,50,0.55)", 0); ctx.restore(); }
  if (hi) { ctx.save(); ctx.globalAlpha = 0.9; const [hx, hy, hr] = hi; ctx.beginPath(); ctx.ellipse(hx, hy, hr, hr * 0.8, 0, 0, 7); ink(7, "#c0392b"); ctx.stroke(); ctx.restore(); }
  ctx.restore();
}
export function digSite(t, o = {}) {
  // ground cross-section with strata
  shape(() => ctx.rect(-400, 300, W + 800, H), "#a97b4f", 0);
  const bands = ["#b98a5a", "#a3754b", "#8f643f", "#7b5537"];
  bands.forEach((c, i) => blob([[-400, 380 + i * 170], [400, 360 + i * 170 + wave(0.1 * i, 1) * 20], [1000, 390 + i * 170], [1600, 370 + i * 170], [2300, 385 + i * 170], [2300, 560 + i * 170], [-400, 560 + i * 170]], c, 0));
  const r = rng(11); for (let i = 0; i < 60; i++) ell(r() * W, 340 + r() * 760, 6 + r() * 14, 4 + r() * 8, "#6e4c31", 3);
  shape(() => ctx.rect(-400, -400, W + 800, 700), o.skyCol || "#cfe5ef", 0); line(-400, 300, W + 400, 300, 5);
}

// ---------- map ----------
let COUNTRIES = null;
export async function loadMap() { COUNTRIES = await (await fetch("countries.json")).json(); }
// view: [lon0, lat0, scale]; hi: {name: colour}
export function worldMap(view, hi = {}, o = {}) {
  const [lon0, lat0, k] = view, proj = (lon, lat) => [W / 2 + (lon - lon0) * k, H / 2 - (lat - lat0) * k * 1.12];
  shape(() => ctx.rect(-400, -400, W + 800, H + 800), o.sea || "#bfdbe4", 0);
  for (const [n, polys] of Object.entries(COUNTRIES)) {
    const col = hi[n] || o.land || "#efe2c2";
    if (n === "Antarctica") continue;
    for (const pts of polys) {
      // unwrap rings that cross the date line (Russia, Fiji) so no line streaks across the map
      let prev = pts[0][0];
      ctx.beginPath(); pts.forEach(([lo, la], i) => { while (lo - prev > 180) lo -= 360; while (prev - lo > 180) lo += 360; prev = lo; const [x, y] = proj(lo, la); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }); ctx.closePath();
      ctx.fillStyle = col; ctx.fill(); ctx.lineWidth = hi[n] ? 4 : 2; ctx.strokeStyle = INK; ctx.stroke();
    }
  }
  return proj;
}
export function pin(x, y, t, at, label, col = "#c0392b", side = 1) {
  const k = clamp((t - at) / 0.35); if (k <= 0) return;
  const b = 1 + 0.3 * Math.sin(clamp((t - at) / 0.35) * Math.PI);
  ctx.save(); ctx.translate(x, y); ctx.scale(b * k, b * k);
  shape(() => { ctx.moveTo(0, 0); ctx.bezierCurveTo(-30, -40, -26, -70, 0, -72); ctx.bezierCurveTo(26, -70, 30, -40, 0, 0); }, col, 5); circ(0, -48, 10, "#fff", 3);
  ctx.restore();
  if (label) text(label, x + side * 30, y - 90, 54, { align: side > 0 ? "left" : "right", k: k, stroke: 10 });
}

// ---------- farming ----------
export function wheat(x, y, s = 1, t = 0, grow = 1) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s * grow);
  const b = wave(t, 0.5, x * 0.003) * 6;
  curve([[0, 0], [b * 0.3, -60], [b, -120]], 5, "#b38a3a");
  for (let i = 0; i < 5; i++) { ell(b + (i % 2 ? 9 : -9), -126 - i * 14, 7, 12, "#e2b64a", 3, i % 2 ? 0.5 : -0.5); }
  ctx.restore();
}
export function field(x0, x1, y, rows, t, grow = 1, s = 0.8) {
  for (let r = 0; r < rows; r++) for (let x = x0 + (r % 2) * 30; x < x1; x += 60) wheat(x, y + r * 40, s + r * 0.05, t, grow);
}
export function house(x, y, s = 1, col = "#d9b98a") {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  shape(() => ctx.rect(-110, -150, 220, 150), col, 5); poly([[-130, -150], [0, -240], [130, -150]], "#a0522d", 5);
  shape(() => ctx.rect(-26, -80, 52, 80), "#6b4a2f", 4); shape(() => ctx.rect(46, -120, 40, 36), "#bfe2f2", 4);
  ctx.restore();
}
export function tower(x, y, s = 1, col = "#c8b79a") {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  shape(() => ctx.rect(-70, -380, 140, 380), col, 5);
  for (let i = 0; i < 4; i++) shape(() => ctx.rect(-70 + i * 40, -410, 22, 30), col, 4);
  for (let i = 0; i < 4; i++) shape(() => ctx.rect(-14, -330 + i * 80, 28, 40), "#3a2a1c", 3);
  ctx.restore();
}
export function coin(x, y, r = 30) { circ(x, y, r, "#e7b93a", 5); circ(x, y, r * 0.65, null, 3); text("$", x, y + 2, r * 1.1, { col: "#8a6414" }); }
