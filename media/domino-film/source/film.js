// EVERY DOMINO TIPS 2 — the picture. Everything comes from build() in sim.js; render(t) only reads it (render chunks need no warm-up).
// Seen from above: one unbroken zoom from the first domino out to the whole H-tree as the wave spreads.
import { build, P } from "./sim.js";
const cv = document.getElementById("c"), g = cv.getContext("2d");
const W = 1080, H = 1920, CX = P.CX, CY = P.CY, TAU = Math.PI * 2;
const B = build(), FINALE = 7.0, N = B.dom.length, END = B.END, GENS = P.GENS;
window.DURATION = Math.ceil((END + FINALE) * 10) / 10;
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), out3 = (u) => 1 - (1 - u) ** 3, ss = (u) => { u = clamp(u); return u * u * (3 - 2 * u); };
const back = (u) => { const s = 1.9; u = clamp(u); return 1 + (s + 1) * (u - 1) ** 3 + s * (u - 1) ** 2; };
const fmt = (n) => Math.round(n).toLocaleString("en-US");
await Promise.all([document.fonts.load('800 60px "Archivo"'), document.fonts.load('600 30px "JB"')]);
const THUMB = location.search.includes("thumb");
const ZOOM = THUMB ? parseFloat(new URLSearchParams(location.search).get("z")) || 0 : 0;   // thumbnail stills only: a closer camera
// one colour per generation: the fractal lights up as a rainbow from the middle out
const GCOL = ["#ffffff", "#ff4f6d", "#ff6a3d", "#ff9a2a", "#ffc531", "#d7e84a", "#2ad18b", "#23c6d9", "#23a0ff", "#7a6cff", "#d04fff"];
const rgb = GCOL.map((c) => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)]);
const glowSpr = (() => { const s = document.createElement("canvas"); s.width = s.height = 128; const q = s.getContext("2d"); const gr = q.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(0.25, "rgba(255,255,255,0.45)"); gr.addColorStop(1, "rgba(255,255,255,0)"); q.fillStyle = gr; q.fillRect(0, 0, 128, 128); return s; })();
const tint = GCOL.map((c) => { const s = document.createElement("canvas"); s.width = s.height = 128; const q = s.getContext("2d"); q.drawImage(glowSpr, 0, 0); q.globalCompositeOperation = "source-in"; q.fillStyle = c; q.fillRect(0, 0, 128, 128); return s; });
const bg = (() => { const s = document.createElement("canvas"); s.width = W; s.height = H; const q = s.getContext("2d");
  const gr = q.createRadialGradient(CX, CY, 80, CX, CY, 1250); gr.addColorStop(0, "#161b26"); gr.addColorStop(0.5, "#0b0e15"); gr.addColorStop(1, "#030407"); q.fillStyle = gr; q.fillRect(0, 0, W, H); return s; })();
const vig = (() => { const s = document.createElement("canvas"); s.width = W; s.height = H; const q = s.getContext("2d");
  const v = q.createRadialGradient(CX, CY, 520, CX, CY, 1150); v.addColorStop(0, "rgba(0,0,0,0)"); v.addColorStop(1, "rgba(0,0,0,0.7)"); q.fillStyle = v; q.fillRect(0, 0, W, H);
  const tp = q.createLinearGradient(0, 0, 0, 400); tp.addColorStop(0, "rgba(3,4,7,0.9)"); tp.addColorStop(0.7, "rgba(3,4,7,0.5)"); tp.addColorStop(1, "rgba(3,4,7,0)"); q.fillStyle = tp; q.fillRect(0, 0, W, 400);
  const bt = q.createLinearGradient(0, 1480, 0, H); bt.addColorStop(0, "rgba(3,4,7,0)"); bt.addColorStop(0.3, "rgba(3,4,7,0.7)"); bt.addColorStop(1, "rgba(3,4,7,0.95)"); q.fillStyle = bt; q.fillRect(0, 1480, W, H - 1480);
  return s; })();
function text(q, s, x, y, size, color, align = "left", font = "Archivo", weight = 800, alpha = 1) { if (alpha <= 0) return; q.save(); q.globalAlpha = alpha; q.font = `${weight} ${size}px "${font}"`; q.textAlign = align; q.textBaseline = "alphabetic"; q.fillStyle = color; q.fillText(s, x, y); q.restore(); }
const upto = (arr, t) => { let lo = 0, hi = arr.length; while (lo < hi) { const m = (lo + hi) >> 1; if (arr[m] <= t) lo = m + 1; else hi = m; } return lo; };
const HT = B.dom.map((d) => d.t);
// the camera: one unbroken zoom, from close on the first domino out to the whole square as the wave spreads (smoothed table)
const CAM = (() => { const dt = 0.01, n = Math.ceil((END + FINALE) / dt) + 2, s = new Float64Array(n); let E = 0, k = 0, cur = 3.2, vel = 0;
  for (let i = 0; i < n; i++) { const t = i * dt; while (k < N && B.dom[k].t <= t + 0.6) { const d = B.dom[k]; E = Math.max(E, Math.abs(d.x - CX), Math.abs(d.y - CY)); k++; }
    const target = clamp(440 / (E + 70), 1, 3.2); const w = 2.2; const acc = w * w * (target - cur) - 2 * w * vel; vel += acc * dt; cur += vel * dt; s[i] = cur; }
  return (t) => { const f = clamp(t / dt, 0, n - 1), i = Math.floor(f), u = f - i; return s[i] * (1 - u) + s[Math.min(n - 1, i + 1)] * u; }; })();
const LEAN = Math.asin((P.D - P.DT) / P.DH);
function domino(q, d, t, sc, boost) {
  const a = t - d.t, rest = d.end ? Math.PI / 2 : LEAN; let th = 0;
  if (a > 0) { const u = a / P.TAU; th = u < 1 ? rest * u * u : rest; if (u >= 1 && u < 1.4) th = rest - 0.06 * Math.sin((u - 1) / 0.4 * Math.PI) * rest; }
  const sn = Math.sin(th), cs = Math.cos(th), ux = d.ux, uy = d.uy, vx = -uy, vy = ux;
  const f0 = P.DT / 2 - P.DT * cs, f1 = P.DT / 2 + P.DH * sn, hw = P.DW / 2;
  const X = (s, w) => CX + sc * (d.x + ux * s + vx * w - CX), Y = (s, w) => CY + sc * (d.y + uy * s + vy * w - CY);
  const [r0, g0, b0] = rgb[d.gen];
  // standing: a pale neutral top edge (the set-up); fallen: its back is up (dominoes fall face down: no pips), in its line's colour
  const m = a > 0 ? clamp(sn / Math.sin(LEAN)) : 0, k0 = 0.42 + 0.58 * sn + boost;
  const r = (96 + 0.14 * r0) * (1 - m) + r0 * k0 * m, gg = (104 + 0.14 * g0) * (1 - m) + g0 * k0 * m, b = (118 + 0.14 * b0) * (1 - m) + b0 * k0 * m;
  // shadow, then the body
  q.fillStyle = "rgba(0,0,0,0.45)"; q.beginPath(); q.moveTo(X(f0, -hw) + 2.5, Y(f0, -hw) + 3.5); q.lineTo(X(f1, -hw) + 2.5, Y(f1, -hw) + 3.5); q.lineTo(X(f1, hw) + 2.5, Y(f1, hw) + 3.5); q.lineTo(X(f0, hw) + 2.5, Y(f0, hw) + 3.5); q.fill();
  q.fillStyle = `rgb(${Math.min(255, r) | 0},${Math.min(255, gg) | 0},${Math.min(255, b) | 0})`;
  q.beginPath(); q.moveTo(X(f0, -hw), Y(f0, -hw)); q.lineTo(X(f1, -hw), Y(f1, -hw)); q.lineTo(X(f1, hw), Y(f1, hw)); q.lineTo(X(f0, hw), Y(f0, hw)); q.fill();
  // standing: a bright top edge; lying: the face with its pips (only when big enough on screen to read)
  if (th < 0.2) { q.strokeStyle = `rgba(255,255,255,${0.55})`; q.lineWidth = Math.max(1, 0.12 * sc * P.DT); q.beginPath(); q.moveTo(X(f1, -hw), Y(f1, -hw)); q.lineTo(X(f1, hw), Y(f1, hw)); q.stroke(); }
  else { // the top end of a fallen domino catches the light; a soft dark line where it rests on the next
    q.strokeStyle = "rgba(255,255,255,0.45)"; q.lineWidth = Math.max(0.8, 0.1 * sc * P.DT); q.beginPath(); q.moveTo(X(f1, -hw), Y(f1, -hw)); q.lineTo(X(f1, hw), Y(f1, hw)); q.stroke();
    if (sc * P.DW > 18) { q.strokeStyle = "rgba(0,0,0,0.35)"; q.lineWidth = 0.08 * sc * P.DT + 0.5; q.beginPath(); q.moveTo(X(f0, -hw), Y(f0, -hw)); q.lineTo(X(f1, -hw), Y(f1, -hw)); q.lineTo(X(f1, hw), Y(f1, hw)); q.lineTo(X(f0, hw), Y(f0, hw)); q.closePath(); q.stroke(); } }
}
window.render = (t) => {
  const fe = t - END, sc = ZOOM || CAM(t);
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = "source-over"; g.drawImage(bg, 0, 0);
  // the table: a faint square under the whole tree
  { const h = 480 + 26; g.fillStyle = "rgba(14,18,28,0.85)"; g.strokeStyle = "rgba(160,180,210,0.22)"; g.lineWidth = 2; g.beginPath(); g.roundRect(CX - sc * h, CY - sc * h, 2 * sc * h, 2 * sc * h, 22 * sc); g.fill(); g.stroke(); }
  // the start: a glowing dot under the first domino until it is tipped
  if (t < P.T0 + 0.5) { const pu = 0.5 + 0.5 * Math.sin(t * 6), al = clamp((P.T0 + 0.5 - t) / 0.5); g.globalCompositeOperation = "lighter"; g.globalAlpha = 0.5 * al * (0.6 + 0.4 * pu); const s = 40 * sc / 3.2 + 30; g.drawImage(glowSpr, CX - s, CY - s, 2 * s, 2 * s); g.globalCompositeOperation = "source-over"; g.globalAlpha = 1; }
  // the replay after the end: a light runs out again along every path at once
  const rp = fe > 1.0 ? (fe - 1.0) / 1.3 : -1, pathMax = B.dom[N - 1].path;
  const n1 = upto(HT, t);
  for (let i = 0; i < N; i++) { const d = B.dom[i]; let bo = 0; if (rp >= 0 && rp < 1.3) { const z = (d.path / pathMax - rp) / 0.08; bo = 0.6 * Math.exp(-z * z); } domino(g, d, t, sc, bo); }
  // the falling fronts glow, and a ring pops at every T where a line splits in two
  g.globalCompositeOperation = "lighter";
  for (let i = upto(HT, t - 0.35); i < n1; i++) { const d = B.dom[i], a = (t - d.t) / 0.35, X = CX + sc * (d.x - CX), Y = CY + sc * (d.y - CY);
    g.globalAlpha = 0.55 * (1 - a) * (d.leaf ? 1 : 0.8); const s = (10 + 10 * a) * Math.max(1, sc * 0.7); g.drawImage(tint[d.gen], X - s, Y - s, 2 * s, 2 * s);
    if (d.end && !d.leaf) { g.globalAlpha = 0.7 * (1 - a); g.strokeStyle = GCOL[d.gen + 1]; g.lineWidth = 2; g.beginPath(); g.arc(X + d.ux * sc * 8, Y + d.uy * sc * 8, sc * (6 + 16 * out3(a)), 0, TAU); g.stroke(); } }
  // the moment all 1,024 fall together: one flash over the whole square
  if (fe > 0 && fe < 0.6) { g.globalAlpha = 0.35 * (1 - fe / 0.6); g.fillStyle = "#fff4d8"; g.fillRect(CX - sc * 500, CY - sc * 500, sc * 1000, sc * 1000); }
  g.globalAlpha = 1; g.globalCompositeOperation = "source-over";
  // ×2 above the middle for the first doublings
  if (!THUMB) for (let k = 1; k <= 5; k++) { const a = (t - B.genT[k]) / 0.9; if (a < 0 || a > 1) continue; const yy = CY - 150 - 40 * out3(a);
    g.save(); g.translate(CX, yy); const kk = back(a / 0.3); g.scale(kk, kk); g.shadowColor = "rgba(255,176,32,0.8)"; g.shadowBlur = 18; text(g, `×2 = ${fmt(2 ** k)}`, 0, 0, 56, "#ffb020", "center", "Archivo", 900, 1 - clamp((a - 0.6) / 0.4)); g.restore(); }
  g.drawImage(vig, 0, 0);
  const gen = Math.max(0, upto(B.genT, t) - 1), lines = t < P.T0 ? 1 : 2 ** gen, down = n1;
  const st = { t, lines, down, sc }; if (THUMB) { window.STATE = st; return; }
  text(g, "@orbi.films", CX, 1512, 28, "#ffffff", "center", "JB", 600, 0.35);
  // title
  const q1 = fe > 0.3 ? clamp((fe - 0.3) / 0.45) : 0;
  text(g, "1 domino.", CX, 175, 72, "#ffffff", "center", "Archivo", 800, 1 - q1);
  text(g, "Every fall tips 2.", CX, 258, 72, "#ffb020", "center", "Archivo", 800, 1 - q1);
  text(g, "How many fall at the end?", CX, 320, 40, "#aeb8c8", "center", "Archivo", 600, 1 - q1);
  if (q1 > 0) { const k = back(q1); g.save(); g.translate(CX, 200); g.scale(k, k); g.shadowColor = "rgba(255,176,32,0.8)"; g.shadowBlur = 30; text(g, "ALL 1,024 AT ONCE", 0, 0, 92, "#ffd25a", "center", "Archivo", 900, q1); g.restore();
    text(g, "every path from the middle is the same length", CX, 262, 36, "#ffffff", "center", "Archivo", 700, clamp((fe - 1.1) / 0.5));
    text(g, `1 → 1,024 in ${GENS} doublings · ${fmt(N)} dominoes`, CX, 316, 32, "#aeb8c8", "center", "JB", 600, clamp((fe - 1.8) / 0.5)); }
  // HUD
  const y0 = 1640;
  text(g, "LINES FALLING", 90, y0, 28, "#8d98aa", "left", "JB", 600);
  let pop = 0; if (gen >= 1) pop = clamp(1 - (t - B.genT[gen]) / 0.25);
  g.save(); g.translate(90, y0 + 96); const mk = 1 + 0.12 * pop; g.scale(mk, mk); g.shadowColor = "rgba(255,176,32,0.7)"; g.shadowBlur = 12 + 16 * pop; text(g, fmt(lines), 0, 0, 108, fe > 0 ? "#ffd25a" : "#ffb020", "left", "Archivo", 900); g.restore();
  text(g, "DOWN", W - 90, y0, 28, "#8d98aa", "right", "JB", 600);
  text(g, fmt(down), W - 90, y0 + 90, 84, down === N ? "#ffd25a" : "#ffffff", "right", "Archivo", 900);
  text(g, `of ${fmt(N)}`, W - 90, y0 + 134, 30, "#8d98aa", "right", "JB", 600);
  window.STATE = st;
};
window.ready = true;
