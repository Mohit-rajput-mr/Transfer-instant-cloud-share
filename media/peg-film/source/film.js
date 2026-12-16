// EVERY PEG MAKES 2 — the picture. Everything is precomputed in sim.js (build): every marble's hops, every peg hit, every
// landing; render(t) just reads them at time t, so any frame can be drawn on its own (render chunks need no warm-up).
import { build, posAt, P } from "./sim.js";
const cv = document.getElementById("c"), g = cv.getContext("2d");
const W = 1080, H = 1920, CX = P.CX, TAU = Math.PI * 2, N = P.ROWS;
const B = build(), FINALE = 7.5;
window.DURATION = Math.ceil((B.END + FINALE) * 10) / 10;
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), out3 = (u) => 1 - (1 - u) ** 3;
const back = (u) => { const s = 1.9; u = clamp(u); return 1 + (s + 1) * (u - 1) ** 3 + s * (u - 1) ** 2; };
const fmt = (n) => Math.round(n).toLocaleString("en-US");
await Promise.all([document.fonts.load('800 60px "Archivo"'), document.fonts.load('600 30px "JB"')]);
const THUMB = location.search.includes("thumb");
// colour by the bin a marble ends in: the stream sorts itself into a rainbow
const BCOL = ["#ff4f6d", "#ff6a3d", "#ff9a2a", "#ffc531", "#d7e84a", "#2ad18b", "#23c6d9", "#23a0ff", "#5a7cff", "#8a63ff", "#d04fff"];
const sprite = BCOL.map((c) => { const s = document.createElement("canvas"); s.width = s.height = 64; const q = s.getContext("2d");
  const gr = q.createRadialGradient(24, 22, 2, 32, 32, 31); gr.addColorStop(0, "#ffffff"); gr.addColorStop(0.16, c); gr.addColorStop(0.75, c); gr.addColorStop(1, "rgba(0,0,0,0.85)");
  q.fillStyle = gr; q.beginPath(); q.arc(32, 32, 31, 0, TAU); q.fill(); q.fillStyle = "rgba(255,255,255,0.9)"; q.beginPath(); q.ellipse(22, 19, 7, 4.5, -0.6, 0, TAU); q.fill(); return s; });
const glowSpr = (() => { const s = document.createElement("canvas"); s.width = s.height = 128; const q = s.getContext("2d"); const gr = q.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(0.25, "rgba(255,255,255,0.45)"); gr.addColorStop(1, "rgba(255,255,255,0)"); q.fillStyle = gr; q.fillRect(0, 0, 128, 128); return s; })();
const tint = BCOL.map((c) => { const s = document.createElement("canvas"); s.width = s.height = 128; const q = s.getContext("2d"); q.drawImage(glowSpr, 0, 0); q.globalCompositeOperation = "source-in"; q.fillStyle = c; q.fillRect(0, 0, 128, 128); return s; });
const binX = (j) => CX + (j - N / 2) * P.SX, FLOOR = P.BIN0 + P.BINH;
const bg = (() => { const s = document.createElement("canvas"); s.width = W; s.height = H; const q = s.getContext("2d");
  const gr = q.createRadialGradient(CX, 960, 80, CX, 960, 1250); gr.addColorStop(0, "#161b26"); gr.addColorStop(0.5, "#0b0e15"); gr.addColorStop(1, "#030407"); q.fillStyle = gr; q.fillRect(0, 0, W, H);
  q.strokeStyle = "rgba(140,170,220,0.05)"; q.lineWidth = 1; for (let x = 0; x <= W; x += 40) { q.beginPath(); q.moveTo(x + 0.5, 0); q.lineTo(x + 0.5, H); q.stroke(); } for (let y = 0; y <= H; y += 40) { q.beginPath(); q.moveTo(0, y + 0.5); q.lineTo(W, y + 0.5); q.stroke(); }
  const v = q.createRadialGradient(CX, 960, 500, CX, 960, 1150); v.addColorStop(0, "rgba(0,0,0,0)"); v.addColorStop(1, "rgba(0,0,0,0.75)"); q.fillStyle = v; q.fillRect(0, 0, W, H);
  // the board: a dark glass panel behind the pegs and bins
  q.fillStyle = "rgba(10,14,22,0.75)"; q.strokeStyle = "rgba(160,180,210,0.25)"; q.lineWidth = 2; q.beginPath(); q.roundRect(binX(0) - P.SX / 2 - 22, P.Y0 - 150, (N + 1) * P.SX + 44, FLOOR - P.Y0 + 175, 26); q.fill(); q.stroke();
  // the bins: steel dividers and floor
  for (let j = 0; j <= N + 1; j++) { const x = binX(j) - P.SX / 2; const sg = q.createLinearGradient(x - 3, 0, x + 3, 0); sg.addColorStop(0, "#6b7381"); sg.addColorStop(0.5, "#e7ebf2"); sg.addColorStop(1, "#6b7381");
    q.fillStyle = sg; q.fillRect(x - 2.5, P.BIN0 - 6, 5, P.BINH + 6); }
  const fg = q.createLinearGradient(0, FLOOR, 0, FLOOR + 10); fg.addColorStop(0, "#e7ebf2"); fg.addColorStop(1, "#5d6572"); q.fillStyle = fg; q.fillRect(binX(0) - P.SX / 2 - 3, FLOOR, (N + 1) * P.SX + 6, 9);
  return s; })();
function text(q, s, x, y, size, color, align = "left", font = "Archivo", weight = 800, alpha = 1) { q.save(); q.globalAlpha = alpha; q.font = `${weight} ${size}px "${font}"`; q.textAlign = align; q.textBaseline = "alphabetic"; q.fillStyle = color; q.fillText(s, x, y); q.restore(); }
// per peg: its hit times (sorted) → the count at any time; per bin: landing times
const PEG = []; for (let k = 0; k < N; k++) for (let j = 0; j <= k; j++) PEG.push({ k, j, x: B.pegX(k, j), y: B.pegY(k), ts: [] });
const pegIdx = (k, j) => k * (k + 1) / 2 + j; for (const h of B.hits) PEG[pegIdx(h.k, h.j)].ts.push(h.t);
const BIN = Array.from({ length: N + 1 }, () => []); for (const l of B.lands) BIN[l.bin].push(l.t);
const upto = (arr, t) => { let lo = 0, hi = arr.length; while (lo < hi) { const m = (lo + hi) >> 1; if (arr[m] <= t) lo = m + 1; else hi = m; } return lo; };
const HT = B.hits.map((h) => h.t), LT = B.lands.map((l) => l.t);
window.render = (t) => {
  const fe = t - B.END;
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = "source-over";
  g.drawImage(bg, 0, 0);
  // the dot the first marble falls from
  { const [dx, dy] = B.DOT; g.globalCompositeOperation = "lighter"; g.globalAlpha = 0.4; g.drawImage(glowSpr, dx - 22, dy - 22, 44, 44); g.globalCompositeOperation = "source-over"; g.globalAlpha = 1;
    g.fillStyle = "#fff6d8"; g.beginPath(); g.arc(dx, dy, 3.4, 0, TAU); g.fill(); g.strokeStyle = "rgba(255,226,150,0.8)"; g.lineWidth = 2; g.beginPath(); g.arc(dx, dy, 9, 0, TAU); g.stroke(); }
  // marbles
  for (const m of B.marbles) { if (t < m.born) continue; const q = posAt(m, t); if (!q) continue; const age = t - m.born, k = m.born > 0 && age < 0.15 ? back(age / 0.15) : 1, rr = P.r * 1.04 * k;
    g.drawImage(sprite[m.bin], q[0] - rr, q[1] - rr, 2 * rr, 2 * rr); }
  // pegs: brass studs, each showing how many marbles have hit it (they build Pascal's triangle)
  const h0 = upto(HT, t - 0.35), h1 = upto(HT, t);
  for (const pg of PEG) { const n = upto(pg.ts, t); let fl = 0; if (n > 0) fl = clamp(1 - (t - pg.ts[n - 1]) / 0.3);
    const rowGlow = fe > 1.0 ? clamp(1 - Math.abs(fe - 1.0 - pg.k * 0.18) / 0.35) : 0;
    const gr = g.createRadialGradient(pg.x - 4, pg.y - 5, 1, pg.x, pg.y, P.PR); gr.addColorStop(0, n ? "#fff1c2" : "#c9ced8"); gr.addColorStop(0.45, n ? "#e8b24a" : "#7d8593"); gr.addColorStop(1, n ? "#7a4f12" : "#3b414c");
    g.fillStyle = gr; g.beginPath(); g.arc(pg.x, pg.y, P.PR, 0, TAU); g.fill();
    if (fl > 0 || rowGlow > 0) { g.globalCompositeOperation = "lighter"; g.globalAlpha = Math.max(0.8 * fl, 0.9 * rowGlow); const s = 22 + 26 * Math.max(fl, rowGlow); g.drawImage(glowSpr, pg.x - s, pg.y - s, 2 * s, 2 * s); g.globalCompositeOperation = "source-over"; g.globalAlpha = 1; }
    if (n > 0) text(g, String(n), pg.x, pg.y + 6, n > 99 ? 14 : 17, "#1a1205", "center", "Archivo", 900); }
  // splits: a ring pops off each peg as it is hit
  g.globalCompositeOperation = "lighter";
  for (let i = h0; i < h1; i++) { const h = B.hits[i], a = (t - h.t) / 0.35; g.globalAlpha = 0.7 * (1 - a); g.strokeStyle = "#fff2cf"; g.lineWidth = 2; g.beginPath(); g.arc(h.x, h.y, P.PR + 4 + 22 * out3(a), 0, TAU); g.stroke(); }
  // landings: a small flash at each new marble in a bin
  const l0 = upto(LT, t - 0.25), l1 = upto(LT, t);
  for (let i = l0; i < l1; i++) { const l = B.lands[i], a = (t - l.t) / 0.25; g.globalAlpha = 0.6 * (1 - a); const s = 10 + 14 * a; g.drawImage(tint[l.bin], l.x - s, l.y - s, 2 * s, 2 * s); }
  g.globalAlpha = 1; g.globalCompositeOperation = "source-over";
  // the bell: once they are all down, a curve over the tops of the stacks
  if (fe > 0.4) { const u = clamp((fe - 0.4) / 1.2); g.save(); g.beginPath(); const x0 = binX(0) - P.SX / 2, x1 = binX(N) + P.SX / 2;
    for (let s = 0; s <= 120 * u; s++) { const x = x0 + (x1 - x0) * s / 120, z = (x - CX) / (P.SX * Math.sqrt(N / 4)), hgt = 252 / B.perRow * 2 * P.r * 0.88 * Math.exp(-0.5 * z * z) + 2 * P.r; const y = FLOOR - hgt - 10; if (s) g.lineTo(x, y); else g.moveTo(x, y); }
    g.shadowColor = "rgba(255,210,90,0.9)"; g.shadowBlur = 16; g.strokeStyle = "#ffd25a"; g.lineWidth = 4; g.stroke(); g.restore(); }
  // bin counts under the floor
  for (let j = 0; j <= N; j++) { const n = upto(BIN[j], t); if (!n) continue; text(g, fmt(n), binX(j), FLOOR + 44, n > 99 ? 24 : 28, fe > 1.6 ? "#ffd25a" : "#ffffff", "center", "Archivo", 900); }
  const nM = 1 + h1, landed = l1, st = { t, marbles: nM, landed };
  if (THUMB) { window.STATE = st; return; }
  text(g, "@orbi.films", CX, 983, 28, "#ffffff", "center", "JB", 600, 0.3);
  // title
  const q1 = fe > 1.6 ? clamp((fe - 1.6) / 0.45) : 0;
  text(g, "1 marble.", CX, 175, 72, "#ffffff", "center", "Archivo", 800, 1 - q1);
  text(g, "Every peg makes 2.", CX, 258, 72, "#ffb020", "center", "Archivo", 800, 1 - q1);
  text(g, "Where will they land?", CX, 320, 40, "#aeb8c8", "center", "Archivo", 600, 1 - q1);
  if (q1 > 0) { const k = back(q1); g.save(); g.translate(CX, 235); g.scale(k, k); g.shadowColor = "rgba(255,176,32,0.8)"; g.shadowBlur = 30; text(g, "PASCAL'S TRIANGLE", 0, 0, 86, "#ffd25a", "center", "Archivo", 900, q1); g.restore();
    text(g, "each peg's count = the two above it, added", CX, 300, 36, "#ffffff", "center", "Archivo", 700, clamp((fe - 2.2) / 0.5)); }
  // HUD
  const y0 = 1690;
  text(g, "MARBLES", 90, y0, 28, "#8d98aa", "left", "JB", 600);
  let pop = 0; if (h1 > 0) pop = clamp(1 - (t - HT[h1 - 1]) / 0.2);
  g.save(); g.translate(90, y0 + 92); const mk = 1 + 0.1 * pop; g.scale(mk, mk); g.shadowColor = "rgba(255,176,32,0.7)"; g.shadowBlur = 12 + 14 * pop; text(g, fmt(nM), 0, 0, 104, "#ffb020", "left", "Archivo", 900); g.restore();
  text(g, "LANDED", W - 90, y0, 28, "#8d98aa", "right", "JB", 600);
  text(g, `${fmt(landed)}`, W - 90, y0 + 92, 84, landed === B.marbles.length ? "#ffd25a" : "#ffffff", "right", "Archivo", 900);
  text(g, `of ${fmt(B.marbles.length)}`, W - 90, y0 + 136, 30, "#8d98aa", "right", "JB", 600);
  window.STATE = st;
};
window.ready = true;
