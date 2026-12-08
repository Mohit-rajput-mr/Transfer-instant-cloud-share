// Sets: the throne hall in real one-point perspective (stone floor, carpet, columns, torches, moonlit windows,
// banners, throne), plus the modern sets (home, office, a nation's palace + crowd). Our own designs.
import { W, H, ctx, INK, ell, circ, line, curve, blob, shape, poly, wave, clamp, lerp, rng, hash } from "./lib.js";
import { grad, rgrad, GOLD, shadeC } from "./cast.js";

// ---------- perspective camera: floor point (X, z) with height Y -> screen
export const CAM = { f: 1000, hz: 760, h: 380, cx: 0 };
export function setCam(o) { Object.assign(CAM, { f: 1000, hz: 760, h: 380, cx: 0 }, o); }
export const P3 = (X, Y, z) => [W / 2 + (X - CAM.cx) * CAM.f / z, CAM.hz + (CAM.h - Y) * CAM.f / z, CAM.f / z];
// draw fn at a floor point, scaled by depth (fn draws a figure with feet at 0,0, world units)
export function atFloor(X, z, fn, k = 1) { const [x, y, s] = P3(X, 0, z); ctx.save(); ctx.translate(x, y); ctx.scale(s * k, s * k); fn(); ctx.restore(); }

const HALL_W = 620, ZN = 260, ZF = 5200, COL_H = 1500;
// o: { t, crowd: (z-sorted list of [X, z, fn]), throne, doorGlow, beams }
export function hall(o = {}) {
  const t = o.t || 0;
  // back wall
  const [bx0, by0] = P3(-HALL_W, COL_H + 200, ZF), [bx1, by1] = P3(HALL_W, 0, ZF);
  // side walls (left/right)
  for (const sx of [-1, 1]) {
    const a = P3(sx * HALL_W, 0, ZN), b = P3(sx * HALL_W, 0, ZF), c = P3(sx * HALL_W, COL_H + 200, ZF), d = P3(sx * HALL_W, COL_H + 200, ZN);
    shape(() => { ctx.moveTo(a[0] + sx * 2000, a[1]); ctx.lineTo(b[0], b[1]); ctx.lineTo(c[0], c[1]); ctx.lineTo(d[0] + sx * 2000, d[1] - 2000); ctx.closePath(); }, grad(a[0], 0, b[0], 0, [[0, "#1e1714"], [1, "#2e2520"]]), 0);
    // stone courses on the side wall
    ctx.save(); ctx.globalAlpha = 0.25; for (let Y = 100; Y < COL_H; Y += 120) { const p = P3(sx * HALL_W, Y, ZN * 0.6), q = P3(sx * HALL_W, Y, ZF); line(p[0], p[1], q[0], q[1], 2, "#000"); } ctx.restore();
  }
  // ceiling
  { const a = P3(-HALL_W, COL_H + 200, ZF), b = P3(HALL_W, COL_H + 200, ZF); shape(() => { ctx.moveTo(-2000, -2000); ctx.lineTo(W + 2000, -2000); ctx.lineTo(b[0], b[1]); ctx.lineTo(a[0], a[1]); ctx.closePath(); }, "#120d0b", 0); }
  shape(() => ctx.rect(bx0, by0, bx1 - bx0, by1 - by0), grad(0, by0, 0, by1, [[0, "#2a201b"], [1, "#3a2c24"]]), 3);
  // back wall: arched doorway (light) + throne on steps + two banners
  { const [dx, dy, ds] = P3(0, 0, ZF); const dw = 260 * ds, dh = 700 * ds;
    shape(() => { ctx.moveTo(dx - dw, dy); ctx.lineTo(dx - dw, dy - dh); ctx.arc(dx, dy - dh, dw, Math.PI, 0); ctx.lineTo(dx + dw, dy); ctx.closePath(); }, o.doorGlow ? grad(0, dy - dh - dw, 0, dy, [[0, "#f7d9a0"], [1, "#c88a4a"]]) : "#120c0a", 3);
    for (const sx of [-1, 1]) { const [x, y, s] = P3(sx * 430, 1300, ZF); shape(() => { ctx.moveTo(x - 70 * s, y); ctx.lineTo(x + 70 * s, y); ctx.lineTo(x + 70 * s, y + 560 * s); ctx.lineTo(x, y + 500 * s); ctx.lineTo(x - 70 * s, y + 560 * s); ctx.closePath(); }, "#6e1020", 2); circ(x, y + 200 * s, 30 * s, GOLD, 2); }
  }
  // floor: stone tiles + carpet
  { const a = P3(-HALL_W, 0, ZN * 0.5), b = P3(HALL_W, 0, ZN * 0.5), c = P3(HALL_W, 0, ZF), d = P3(-HALL_W, 0, ZF);
    shape(() => { ctx.moveTo(a[0] - 3000, a[1] + 600); ctx.lineTo(b[0] + 3000, b[1] + 600); ctx.lineTo(c[0], c[1]); ctx.lineTo(d[0], d[1]); ctx.closePath(); }, grad(0, c[1], 0, H, [[0, "#2c2826"], [1, "#4a4542"]]), 0);
    ctx.save(); ctx.beginPath(); ctx.moveTo(a[0] - 3000, a[1] + 600); ctx.lineTo(b[0] + 3000, b[1] + 600); ctx.lineTo(c[0], c[1]); ctx.lineTo(d[0], d[1]); ctx.closePath(); ctx.clip();
    // checker
    for (let zi = 0; zi < 40; zi++) { const z0 = ZN * 0.5 * Math.pow(1.12, zi), z1 = z0 * 1.12; if (z0 > ZF) break;
      for (let xi = -8; xi < 8; xi++) { if ((xi + zi) % 2) continue; const X0 = xi * 155, X1 = X0 + 155; const p = [P3(X0, 0, z0), P3(X1, 0, z0), P3(X1, 0, z1), P3(X0, 0, z1)];
        shape(() => { ctx.moveTo(p[0][0], p[0][1]); for (const q of p.slice(1)) ctx.lineTo(q[0], q[1]); ctx.closePath(); }, "rgba(255,255,255,0.05)", 0); } }
    ctx.globalAlpha = 0.35; for (let xi = -8; xi <= 8; xi++) { const p = P3(xi * 155, 0, ZN * 0.5), q = P3(xi * 155, 0, ZF); line(p[0], p[1], q[0], q[1], 1.5, "#111"); }
    ctx.restore();
    if (o.carpet !== false) { const p = [P3(-150, 0, ZN * 0.5), P3(150, 0, ZN * 0.5), P3(150, 0, ZF), P3(-150, 0, ZF)];
      shape(() => { ctx.moveTo(p[0][0], p[0][1]); for (const q of p.slice(1)) ctx.lineTo(q[0], q[1]); ctx.closePath(); }, grad(0, p[2][1], 0, H, [[0, "#3e0a14"], [1, "#7a1426"]]), 0);
      for (const X of [-125, 125]) { const a2 = P3(X, 0, ZN * 0.5), b2 = P3(X, 0, ZF); line(a2[0], a2[1], b2[0], b2[1], 3, "#b48a2a"); } }
  }
  // moonbeams from the left windows onto the floor
  if (o.beams !== false) { ctx.save(); ctx.globalCompositeOperation = "lighter";
    for (let i = 0; i < 5; i++) { const z = 700 + i * 900; const w0 = P3(-HALL_W, 1150, z), w1 = P3(-HALL_W, 1150, z + 300), f0 = P3(260, 0, z + 500), f1 = P3(260, 0, z + 900);
      ctx.fillStyle = grad(w0[0], w0[1], f0[0], f0[1], [[0, "rgba(120,150,210,0.10)"], [1, "rgba(120,150,210,0.02)"]]); ctx.beginPath(); ctx.moveTo(w0[0], w0[1]); ctx.lineTo(w1[0], w1[1]); ctx.lineTo(f1[0], f1[1]); ctx.lineTo(f0[0], f0[1]); ctx.closePath(); ctx.fill(); }
    ctx.restore(); }
  // columns, windows, torches, crowd — far to near
  const items = [];
  for (let z = 700; z < ZF; z += 900) for (const sx of [-1, 1]) items.push([z, () => column(sx * (HALL_W - 60), z, t, sx)]);
  for (let z = 1150; z < ZF; z += 900) items.push([z + 1, () => windowL(-HALL_W, z)]);
  for (const c of o.crowd || []) items.push([c[1], () => atFloor(c[0], c[1], c[2], c[3] || 1)]);
  items.sort((a, b) => b[0] - a[0]).forEach((it) => it[1]());
}
function column(X, z, t, sx) {
  const [x0, y0, s] = P3(X, 0, z), [, y1] = P3(X, COL_H, z), w = 70 * s;
  if (x0 < -300 || x0 > W + 300) return;
  shape(() => ctx.rect(x0 - w * 1.4, y0 - 40 * s, w * 2.8, 40 * s), "#4a403a", 2);
  shape(() => ctx.rect(x0 - w, y1, w * 2, y0 - y1 - 40 * s), grad(x0 - w, 0, x0 + w, 0, [[0, "#2a2320"], [0.4, "#6a5e55"], [0.6, "#5a4f48"], [1, "#221c19"]]), 2.5);
  ctx.save(); ctx.globalAlpha = 0.25; for (let i = -1; i <= 1; i++) line(x0 + i * w * 0.5, y1, x0 + i * w * 0.5, y0 - 40 * s, 1.5, "#000"); ctx.restore();
  shape(() => ctx.rect(x0 - w * 1.5, y1 - 50 * s, w * 3, 50 * s), "#4a403a", 2);
  // torch on the column, facing the carpet
  const [tx, ty] = P3(X - sx * 80, 820, z), fl = 1 + 0.12 * Math.sin(t * 17 + z) + 0.08 * Math.sin(t * 29 + z * 0.3);
  ctx.save(); ctx.globalCompositeOperation = "lighter"; ctx.fillStyle = rgrad(tx, ty - 30 * s, 0, 520 * s * fl, [[0, "rgba(255,170,70,0.35)"], [0.4, "rgba(255,120,40,0.10)"], [1, "rgba(255,120,40,0)"]]); ctx.fillRect(tx - 600 * s, ty - 600 * s, 1200 * s, 1200 * s); ctx.restore();
  shape(() => { ctx.moveTo(tx - 14 * s, ty); ctx.lineTo(tx + 14 * s, ty); ctx.lineTo(tx + 8 * s, ty + 80 * s); ctx.lineTo(tx - 8 * s, ty + 80 * s); ctx.closePath(); }, "#3a2a1c", 2);
  const fh = 70 * s * fl;
  shape(() => { ctx.moveTo(tx - 20 * s, ty); ctx.quadraticCurveTo(tx - 24 * s, ty - fh * 0.6, tx + 4 * s * Math.sin(t * 9 + z), ty - fh); ctx.quadraticCurveTo(tx + 24 * s, ty - fh * 0.6, tx + 20 * s, ty); ctx.closePath(); }, "#ffb23a", 0);
  shape(() => { ctx.moveTo(tx - 10 * s, ty); ctx.quadraticCurveTo(tx - 10 * s, ty - fh * 0.4, tx, ty - fh * 0.6); ctx.quadraticCurveTo(tx + 10 * s, ty - fh * 0.4, tx + 10 * s, ty); ctx.closePath(); }, "#fff0b0", 0);
}
function windowL(X, z) {
  const a = P3(X, 1000, z), b = P3(X, 1000, z + 300), c = P3(X, 1500, z + 300), d = P3(X, 1500, z);
  shape(() => { ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.lineTo(c[0], c[1]); ctx.quadraticCurveTo((c[0] + d[0]) / 2, c[1] - 140 * a[2], d[0], d[1]); ctx.closePath(); }, grad(a[0], 0, b[0], 0, [[0, "#3c5a8a"], [1, "#203458"]]), 2.5);
  const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], n = [(c[0] + d[0]) / 2, (c[1] + d[1]) / 2 - 50 * a[2]]; line(m[0], m[1], n[0], n[1], 2, "#120d0b");
}
// a full-screen dim overlay + vignette for close-ups on the hall
export function dimHall(k = 0.55) { ctx.fillStyle = `rgba(8,5,4,${k})`; ctx.fillRect(-500, -500, W + 1000, H + 1000); }
// cold flagstone floor for close-ups (plain, front view): top at y0
export function stoneFloor(y0, t = 0, warm = 0) {
  shape(() => ctx.rect(-500, y0, W + 1000, H - y0 + 500), grad(0, y0, 0, H, [[0, "#2a2725"], [1, "#4c4744"]]), 0);
  const r = rng(3);
  ctx.save(); ctx.globalAlpha = 0.4;
  for (let row = 0; row < 8; row++) { const y = y0 + Math.pow(row / 8, 1.6) * (H - y0 + 300); line(-500, y, W + 500, y, 1.5, "#141110");
    for (let i = 0; i < 6; i++) { const x = ((i + row * 0.5) * 260 - 200) + r() * 30; line(x, y, x + (x - W / 2) * 0.15, y + 40 + row * 30, 1.5, "#141110"); } }
  ctx.restore();
  line(-500, y0, W + 500, y0, 3, "#0d0a09");
}

// ---------- modern sets (front view, 1080 wide)
export function homeSet() {
  shape(() => ctx.rect(-500, -500, W + 1000, 1500), "#2c2a3a", 0); shape(() => ctx.rect(-500, 1000, W + 1000, 1500), "#3a2c24", 0);
  shape(() => ctx.rect(120, 380, 300, 380), "#1a2040", 5); circ(320, 470, 26, "#f0e6c0", 3); line(270, 380, 270, 760, 5); line(120, 570, 420, 570, 5);
  shape(() => ctx.rect(640, 520, 300, 220), "#5a4636", 5); shape(() => ctx.rect(660, 540, 260, 180), "#8aa0b8", 3);   // picture
  line(-500, 1000, W + 500, 1000, 5);
  ctx.save(); ctx.globalCompositeOperation = "lighter"; ctx.fillStyle = rgrad(540, 300, 10, 700, [[0, "rgba(255,200,120,0.18)"], [1, "rgba(0,0,0,0)"]]); ctx.fillRect(0, 0, W, H); ctx.restore();
  line(540, -10, 540, 260, 3, "#111"); shape(() => { ctx.moveTo(480, 300); ctx.lineTo(600, 300); ctx.lineTo(570, 260); ctx.lineTo(510, 260); ctx.closePath(); }, "#c9a060", 3); circ(540, 310, 14, "#fff3c0", 0);
}
export function officeSet() {
  shape(() => ctx.rect(-500, -500, W + 1000, 1500), "#2a3138", 0); shape(() => ctx.rect(-500, 1000, W + 1000, 1500), "#252a30", 0);
  for (let i = 0; i < 3; i++) { shape(() => ctx.rect(80 + i * 330, 200, 260, 420), "#3e5068", 4); ctx.save(); ctx.globalAlpha = 0.3; for (let k = 0; k < 6; k++) line(80 + i * 330, 260 + k * 60, 340 + i * 330, 260 + k * 60, 2, "#9ab"); ctx.restore(); }
  ctx.save(); ctx.globalAlpha = 0.5; for (let i = 0; i < 5; i++) shape(() => ctx.rect(-40 + i * 250, 220, 200, 30), "#dfe8f0", 0); ctx.restore();
  line(-500, 1000, W + 500, 1000, 5);
  shape(() => ctx.rect(560, 860, 460, 30), "#6b5038", 4); line(590, 890, 590, 1000, 8); line(990, 890, 990, 1000, 8);
  shape(() => ctx.roundRect(690, 720, 200, 140, 8), "#1e2330", 4); ctx.fillStyle = "#7fc4e8"; ctx.fillRect(702, 732, 176, 110);
  for (let i = 0; i < 4; i++) shape(() => ctx.rect(600 + i * 8, 820 - i * 14, 70, 12), "#e8e4da", 2);
}
export function nationSet(t = 0) {
  shape(() => ctx.rect(-500, -500, W + 1000, 2600), grad(0, 0, 0, 1200, [[0, "#1a1c2c"], [1, "#3a2a2a"]]), 0);
  // generic government palace (not a real building): steps, columns, pediment, dome, flags
  const cx = 540, by = 980;
  shape(() => ctx.rect(cx - 420, by - 60, 840, 60), "#8a8378", 4); shape(() => ctx.rect(cx - 380, by - 110, 760, 50), "#9a9388", 4);
  shape(() => ctx.rect(cx - 340, by - 470, 680, 360), "#b8b0a2", 5);
  for (let i = 0; i < 8; i++) { const x = cx - 300 + i * 85.7; shape(() => ctx.rect(x - 18, by - 450, 36, 340), grad(x - 18, 0, x + 18, 0, [[0, "#8f887c"], [0.5, "#e8e0d0"], [1, "#8f887c"]]), 3); }
  poly([[cx - 370, by - 470], [cx + 370, by - 470], [cx, by - 600]], "#c8c0b0", 5);
  shape(() => ctx.rect(cx - 140, by - 680, 280, 90), "#b0a898", 4);
  shape(() => { ctx.moveTo(cx - 150, by - 680); ctx.quadraticCurveTo(cx - 150, by - 860, cx, by - 870); ctx.quadraticCurveTo(cx + 150, by - 860, cx + 150, by - 680); ctx.closePath(); }, grad(cx - 150, 0, cx + 150, 0, [[0, "#7a7468"], [0.45, "#dcd4c4"], [1, "#7a7468"]]), 5);
  line(cx, by - 870, cx, by - 960, 5); for (const sx of [-1, 1]) { line(cx + sx * 380, by - 470, cx + sx * 380, by - 640, 4); shape(() => { ctx.moveTo(cx + sx * 380, by - 640); ctx.quadraticCurveTo(cx + sx * 440, by - 620 + wave(t, 0.8) * 8, cx + sx * 500, by - 630); ctx.lineTo(cx + sx * 500, by - 590); ctx.quadraticCurveTo(cx + sx * 440, by - 580 + wave(t, 0.8, 0.3) * 8, cx + sx * 380, by - 600); ctx.closePath(); }, "#7d1426", 3); }
  // balcony
  shape(() => ctx.rect(cx - 120, by - 300, 240, 26), "#d8d0c0", 4); for (let i = 0; i < 7; i++) line(cx - 110 + i * 36, by - 274, cx - 110 + i * 36, by - 230, 4);
  shape(() => ctx.rect(-500, by, W + 1000, 1500), "#2a2622", 0);
}
