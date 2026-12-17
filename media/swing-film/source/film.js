// EVERY HIT SPLITS A BALL — the picture (shared by overflow-film and swing-film; cfg.js says which). Draws the deterministic
// sim (sim.js) frame by frame on a 2-D canvas; render(t) only steps the sim forward, so a chunk that starts mid-film first runs
// the physics up to its first frame. When it overflows and when it stops is worked out once, at load, from a full run.
import { createSim, P, BELL } from "./sim.js";
import { CFG } from "./cfg.js";
const cv = document.getElementById("c"), g = cv.getContext("2d");
const W = 1080, H = 1920, CX = P.CX, CY = P.CY, R = P.R, TW = P.TW, TAU = Math.PI * 2, MODE = CFG.mode;
const SETTLE = 5;                                   // seconds after the splitting stops: it settles, the answer stays up
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), out3 = (u) => 1 - (1 - u) ** 3;
const back = (u) => { const s = 1.9; u = clamp(u); return 1 + (s + 1) * (u - 1) ** 3 + s * (u - 1) ** 2; };
const fmt = (n) => Math.round(n).toLocaleString("en-US");
await Promise.all([document.fonts.load('800 60px "Archivo"'), document.fonts.load('600 30px "JB"')]);
const THUMB = location.search.includes("thumb");    // clean stills for the thumbnails: no title, HUD or watermark
const SIMOPT = { MODE };

// ---------------------------------------------------------------- balls: glossy, one colour per generation
const COLS = ["#ffffff", "#ff4f6d", "#ff7a2f", "#ffb020", "#e8f04a", "#7be04a", "#2ad18b", "#23c6d9", "#23a0ff", "#5a7cff", "#8a63ff", "#d04fff", "#ff4fb0"];
const colOf = (gn) => gn === 0 ? 0 : 1 + ((gn - 1) % (COLS.length - 1));
const sprite = COLS.map((c) => { const s = document.createElement("canvas"); s.width = s.height = 64; const q = s.getContext("2d");
  const gr = q.createRadialGradient(24, 22, 2, 32, 32, 31); gr.addColorStop(0, "#ffffff"); gr.addColorStop(0.16, c); gr.addColorStop(0.75, c); gr.addColorStop(1, "rgba(0,0,0,0.85)");
  q.fillStyle = gr; q.beginPath(); q.arc(32, 32, 31, 0, TAU); q.fill();
  q.fillStyle = "rgba(255,255,255,0.9)"; q.beginPath(); q.ellipse(22, 19, 7, 4.5, -0.6, 0, TAU); q.fill(); return s; });
const glowSpr = (() => { const s = document.createElement("canvas"); s.width = s.height = 128; const q = s.getContext("2d"); const gr = q.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(0.25, "rgba(255,255,255,0.45)"); gr.addColorStop(1, "rgba(255,255,255,0)"); q.fillStyle = gr; q.fillRect(0, 0, 128, 128); return s; })();
const tintOf = (c) => { const s = document.createElement("canvas"); s.width = s.height = 128; const q = s.getContext("2d"); q.drawImage(glowSpr, 0, 0); q.globalCompositeOperation = "source-in"; q.fillStyle = c; q.fillRect(0, 0, 128, 128); return s; };
const tint = COLS.map(tintOf);

// ---------------------------------------------------------------- the set (drawn once): background, tank, V floor, floor
const S0 = createSim(SIMOPT), GEO = S0.geo, PL = GEO.PL, PA = GEO.PA, PR = GEO.PR, FLOOR = P.FLOOR;
const GAPA = Math.acos(P.GAP);                       // half-angle of the opening
const A0 = -Math.PI / 2 + GAPA, A1 = -Math.PI / 2 - GAPA + TAU;   // the wall runs from the right lip, round the bottom, to the left lip
function steelGrad(q, r0, r1) { const gr = q.createRadialGradient(CX, CY, r0, CX, CY, r1); gr.addColorStop(0, "#5d6572"); gr.addColorStop(0.18, "#e7ebf2"); gr.addColorStop(0.45, "#9aa3b2"); gr.addColorStop(0.75, "#cfd5df"); gr.addColorStop(1, "#4a515d"); return gr; }
function plateGrad(q, x0, y0, x1, y1) { const gr = q.createLinearGradient(x0, y0, x1, y1); gr.addColorStop(0, "#3a414d"); gr.addColorStop(0.5, "#252b35"); gr.addColorStop(1, "#171b22"); return gr; }
const bg = (() => { const s = document.createElement("canvas"); s.width = W; s.height = H; const q = s.getContext("2d");
  const gr = q.createRadialGradient(CX, CY, 80, CX, CY, 1250); gr.addColorStop(0, "#161b26"); gr.addColorStop(0.5, "#0b0e15"); gr.addColorStop(1, "#030407"); q.fillStyle = gr; q.fillRect(0, 0, W, H);
  q.strokeStyle = "rgba(140,170,220,0.05)"; q.lineWidth = 1; for (let x = 0; x <= W; x += 40) { q.beginPath(); q.moveTo(x + 0.5, 0); q.lineTo(x + 0.5, H); q.stroke(); } for (let y = 0; y <= H; y += 40) { q.beginPath(); q.moveTo(0, y + 0.5); q.lineTo(W, y + 0.5); q.stroke(); }
  const v = q.createRadialGradient(CX, CY, 500, CX, CY, 1150); v.addColorStop(0, "rgba(0,0,0,0)"); v.addColorStop(1, "rgba(0,0,0,0.75)"); q.fillStyle = v; q.fillRect(0, 0, W, H);
  // inside the tank: a slightly lighter disc
  const tg = q.createRadialGradient(CX, CY - 120, 40, CX, CY, R); tg.addColorStop(0, "#151b28"); tg.addColorStop(1, "#0a0d14"); q.fillStyle = tg; q.beginPath(); q.arc(CX, CY, R + 2, 0, TAU); q.fill();
  // the floor
  const fg = q.createLinearGradient(0, FLOOR, 0, FLOOR + 40); fg.addColorStop(0, "#cfd5df"); fg.addColorStop(0.08, "#6b7380"); fg.addColorStop(1, "rgba(20,24,32,0)"); q.fillStyle = fg; q.fillRect(0, FLOOR, W, 40);
  return s; })();
// the tank's front: the wall (with the opening at the top) and the V floor with the solid block under it
const tank = (() => { const s = document.createElement("canvas"); s.width = W; s.height = H; const q = s.getContext("2d");
  // under the V: a dark steel block, the brand engraved on it
  q.save(); q.beginPath(); q.moveTo(PL[0], PL[1]); q.lineTo(PA[0], PA[1]); q.lineTo(PR[0], PR[1]); q.arc(CX, CY, R + 1, Math.atan2(PR[1] - CY, PR[0] - CX), Math.atan2(PL[1] - CY, PL[0] - CX)); q.closePath();
  q.fillStyle = plateGrad(q, 0, PL[1], 0, CY + R); q.fill(); q.clip();
  q.strokeStyle = "rgba(255,255,255,0.04)"; q.lineWidth = 2; for (let y = PL[1] + 18; y < CY + R; y += 14) { q.beginPath(); q.moveTo(0, y); q.lineTo(W, y); q.stroke(); }
  q.font = '700 30px "JB"'; q.textAlign = "center"; q.fillStyle = "rgba(210,220,235,0.28)"; q.fillText("orbi.films", CX, CY + R - 52);
  q.restore();
  // the V plates
  q.save(); q.lineCap = "round"; q.lineJoin = "round"; q.strokeStyle = "#0e1117"; q.lineWidth = 12; q.beginPath(); q.moveTo(PL[0], PL[1]); q.lineTo(PA[0], PA[1]); q.lineTo(PR[0], PR[1]); q.stroke();
  const vg = q.createLinearGradient(0, PL[1] - 4, 0, PA[1] + 4); vg.addColorStop(0, "#e7ebf2"); vg.addColorStop(1, "#8d96a5"); q.strokeStyle = vg; q.lineWidth = 7; q.stroke(); q.restore();
  // the wall
  q.save(); q.beginPath(); q.arc(CX, CY, R + TW, A0, A1); q.arc(CX, CY, R, A1, A0, true); q.closePath(); q.fillStyle = steelGrad(q, R, R + TW); q.fill(); q.strokeStyle = "rgba(20,24,32,0.9)"; q.lineWidth = 1.5; q.stroke();
  // round lips at the opening
  for (const sg of [-1, 1]) { const lx = CX + sg * GEO.LIPX, ly = GEO.LIPY, lg = q.createRadialGradient(lx - 4, ly - 5, 1, lx, ly, TW / 2); lg.addColorStop(0, "#ffffff"); lg.addColorStop(0.5, "#b9c1cd"); lg.addColorStop(1, "#4a515d");
    q.fillStyle = lg; q.beginPath(); q.arc(lx, ly, TW / 2, 0, TAU); q.fill(); }
  // feet: the tank stands on the floor
  for (const sg of [-1, 1]) { const fx = CX + sg * 170; q.fillStyle = "#2a303a"; q.fillRect(fx - 26, CY + Math.sqrt((R + TW) ** 2 - 170 * 170) - 14, 52, FLOOR - (CY + Math.sqrt((R + TW) ** 2 - 170 * 170)) + 14); }
  q.restore(); return s; })();
function sheen(q, t) { q.save(); q.globalCompositeOperation = "lighter"; const a = 0.4 + 0.05 * t; q.strokeStyle = "rgba(255,255,255,0.09)"; q.lineWidth = 6; q.beginPath(); q.arc(CX, CY, R + 9, a, a + 0.8); q.stroke(); q.restore(); }
function text(q, s, x, y, size, color, align = "left", font = "Archivo", weight = 800, alpha = 1) { if (alpha <= 0) return; q.save(); q.globalAlpha = alpha; q.font = `${weight} ${size}px "${font}"`; q.textAlign = align; q.textBaseline = "alphabetic"; q.fillStyle = color; q.fillText(s, x, y); q.restore(); }

// the hitter: a flat steel bar hung from a square block (rod mode) …
function drawRod(q, tip, flash) {
  const by = P.BLKY, rw = P.RW;
  // the bar: brushed steel, a bevel down each edge, bolt plates every 120 px
  const sg = q.createLinearGradient(CX - rw, 0, CX + rw, 0); sg.addColorStop(0, "#3c434e"); sg.addColorStop(0.18, "#aeb6c3"); sg.addColorStop(0.45, "#e9edf3"); sg.addColorStop(0.75, "#9aa3b2"); sg.addColorStop(1, "#3c434e");
  q.save(); q.fillStyle = sg; q.fillRect(CX - rw, by, 2 * rw, tip - by);
  q.strokeStyle = "rgba(15,18,24,0.9)"; q.lineWidth = 2; q.strokeRect(CX - rw, by, 2 * rw, tip - by);
  q.fillStyle = "rgba(20,24,32,0.35)"; q.fillRect(CX - 1.5, by + 40, 3, tip - by - 60);
  for (let y = by + 120; y < tip - 40; y += 120) { q.fillStyle = "#596170"; q.fillRect(CX - rw - 2, y - 7, 2 * rw + 4, 14); q.fillStyle = "#d9dee6"; q.beginPath(); q.arc(CX - 6, y, 2.4, 0, TAU); q.arc(CX + 6, y, 2.4, 0, TAU); q.fill(); }
  if (flash > 0) { q.globalCompositeOperation = "lighter"; q.fillStyle = `rgba(255,220,150,${0.45 * flash})`; q.fillRect(CX - rw, by, 2 * rw, tip - by); q.globalCompositeOperation = "source-over"; }
  // the foot at its lower end: a short wider plate
  const fg = q.createLinearGradient(0, tip - 22, 0, tip); fg.addColorStop(0, "#cfd5df"); fg.addColorStop(1, "#4a515d");
  q.fillStyle = fg; q.beginPath(); q.moveTo(CX - rw - 6, tip - 22); q.lineTo(CX + rw + 6, tip - 22); q.lineTo(CX + rw, tip); q.lineTo(CX - rw, tip); q.closePath(); q.fill(); q.strokeStyle = "#1a1e26"; q.lineWidth = 1.5; q.stroke();
  // the square block it hangs from, the name on it
  const bw = 96, bh = 64; const bgd = q.createLinearGradient(0, by - bh / 2, 0, by + bh / 2); bgd.addColorStop(0, "#e7ebf2"); bgd.addColorStop(0.5, "#8d96a5"); bgd.addColorStop(1, "#3c434e");
  q.fillStyle = bgd; q.fillRect(CX - bw / 2, by - bh / 2, bw, bh); q.strokeStyle = "#1a1e26"; q.lineWidth = 2; q.strokeRect(CX - bw / 2, by - bh / 2, bw, bh);
  q.fillStyle = "#d9dee6"; for (const [dx, dy] of [[-38, -24], [38, -24], [-38, 24], [38, 24]]) { q.beginPath(); q.arc(CX + dx, by + dy, 3, 0, TAU); q.fill(); }
  q.font = '800 22px "Archivo"'; q.textAlign = "center"; q.fillStyle = "#1a1e26"; q.fillText("ORBI", CX, by + 8);
  // the arm that holds the block, from the top of the frame
  q.fillStyle = "#2a303a"; q.fillRect(CX - 12, 0, 24, by - bh / 2); q.restore(); }
// … or the upside-down bell on its pivot (bell mode)
function drawBell(q, a, flash) {
  const px = PA[0], py = PA[1] - 6;
  q.save(); q.translate(px, py); q.rotate(a);
  q.beginPath(); q.moveTo(BELL[0][0], BELL[0][1]); for (let k = 1; k < BELL.length; k++) { const [xx, yy] = BELL[k]; q.lineTo(xx, yy); } q.closePath();
  // smooth the flanks: draw as a curve through the outline points
  q.beginPath(); q.moveTo(12, 0); q.bezierCurveTo(26, -90, 30, -170, 76, -248); q.quadraticCurveTo(0, -262, -76, -248); q.bezierCurveTo(-30, -170, -26, -90, -12, 0); q.closePath();
  const bgd = q.createLinearGradient(-76, 0, 76, 0); bgd.addColorStop(0, "#9a5c12"); bgd.addColorStop(0.35, "#ffd27a"); bgd.addColorStop(0.55, "#e7a33c"); bgd.addColorStop(1, "#7a4609"); q.fillStyle = bgd; q.fill();
  q.strokeStyle = "rgba(30,18,4,0.85)"; q.lineWidth = 2.5; q.stroke();
  if (flash > 0) { q.globalCompositeOperation = "lighter"; q.fillStyle = `rgba(255,230,160,${0.5 * flash})`; q.fill(); q.globalCompositeOperation = "source-over"; }
  // the lip and two bands
  q.strokeStyle = "rgba(255,240,200,0.7)"; q.lineWidth = 4; q.beginPath(); q.moveTo(-72, -246); q.quadraticCurveTo(0, -258, 72, -246); q.stroke();
  q.strokeStyle = "rgba(60,35,5,0.5)"; q.lineWidth = 3; q.beginPath(); q.moveTo(-34, -160); q.quadraticCurveTo(0, -166, 34, -160); q.stroke(); q.beginPath(); q.moveTo(-22, -80); q.quadraticCurveTo(0, -84, 22, -80); q.stroke();
  q.font = '800 22px "Archivo"'; q.textAlign = "center"; q.fillStyle = "rgba(60,35,5,0.75)"; q.fillText("ORBI", 0, -114);
  q.restore();
  // the hub
  const hg = q.createRadialGradient(px - 5, py - 6, 2, px, py, 22); hg.addColorStop(0, "#ffffff"); hg.addColorStop(0.4, "#b9c1cd"); hg.addColorStop(1, "#3c434e");
  q.fillStyle = hg; q.beginPath(); q.arc(px, py, 20, 0, TAU); q.fill(); q.strokeStyle = "#1a1e26"; q.lineWidth = 2; q.stroke();
  q.fillStyle = "#1a1e26"; q.beginPath(); q.arc(px, py, 5, 0, TAU); q.fill(); }

// ---------------------------------------------------------------- one full run first: when it overflows, when it stops
let OVER = 1e9, OVER_N = 0, STOP = 0, FINAL_N = 0; const DBL = [];
{ const T = createSim(SIMOPT); while (T.stop < 0 && T.t < 150) T.stepOnce(); STOP = T.stop; FINAL_N = T.n;
  for (const e of T.ev) { if (e.k === "double") DBL.push(e); if (e.k === "over") { OVER = e.t; OVER_N = e.n; } }
  window.DURATION = Math.ceil((STOP + SETTLE) * 10) / 10; window.OVER = OVER; window.OVER_N = OVER_N; window.FINAL_N = FINAL_N; }

// ---------------------------------------------------------------- the film
let S = null, evI = 0; const recent = []; let lastHit = -9;
function reset() { S = createSim(SIMOPT); evI = 0; recent.length = 0; lastHit = -9; }
reset();
window.render = (t) => {
  if (t < S.t - 1e-6) reset();
  S.advance(t);
  for (; evI < S.ev.length; evI++) { const e = S.ev[evI]; if (e.k === "split" || e.k === "double" || e.k === "spill") recent.push(e); if (e.k === "split") lastHit = e.t; }
  while (recent.length && recent[0].t < t - 0.6) recent.shift();
  const fo = t - OVER, fs = t - STOP;
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = "source-over";
  g.drawImage(bg, 0, 0);
  // the hitter flashes on each hit
  const flash = clamp(1 - (t - lastHit) / 0.18) * (S.n < 300 ? 1 : 0.5);
  if (MODE === "bell") drawBell(g, S.ang, flash);
  // balls
  const NOW = S.t, b = P.b;
  for (let i = 0; i < S.n; i++) { const age = NOW - S.born[i], k = age < 0.14 && S.gen[i] > 0 ? back(age / 0.14) : 1, rr = b * 1.04 * k; if (rr <= 0.2) continue;
    g.drawImage(sprite[colOf(S.gen[i])], S.x[i] - rr, S.y[i] - rr, 2 * rr, 2 * rr); }
  // few balls: a soft halo in each ball's own colour so it reads on a phone
  if (S.n < 64) { g.globalCompositeOperation = "lighter"; g.globalAlpha = 0.45 * clamp((64 - S.n) / 48);
    for (let i = 0; i < S.n; i++) { const hr = b * 4.5; g.drawImage(tint[colOf(S.gen[i])], S.x[i] - hr, S.y[i] - hr, 2 * hr, 2 * hr); }
    g.globalAlpha = 1; g.globalCompositeOperation = "source-over"; }
  // every split: a pop where the two halves part
  g.globalCompositeOperation = "lighter";
  { let drawn = 0; const lim = S.n < 256 ? 300 : 120;
    for (let j = recent.length - 1; j >= 0 && drawn < lim; j--) { const e = recent[j]; if (e.k !== "split") continue; const a = (t - e.t) / 0.32; if (a < 0 || a >= 1) continue; drawn++;
      const sz = S.n < 64 ? 1 : 0.65; g.globalAlpha = 0.85 * (1 - a) * sz; g.strokeStyle = COLS[colOf(e.g)]; g.lineWidth = 2.5; g.beginPath(); g.arc(e.x, e.y, b + 4 + 24 * sz * out3(a), 0, TAU); g.stroke();
      g.globalAlpha = 0.5 * (1 - a) * sz; const s = 24 * sz; g.drawImage(tint[colOf(e.g)], e.x - e.nx * (b + 4) - s, e.y - e.ny * (b + 4) - s, 2 * s, 2 * s); } }
  g.globalAlpha = 1; g.globalCompositeOperation = "source-over";
  g.drawImage(tank, 0, 0); sheen(g, t);
  if (MODE === "rod") drawRod(g, S.tip, flash);
  // the tank turns hot-red at the rim while it overflows
  if (fo > 0) { const a = clamp(fo / 0.5) * clamp(1 - (fs - 1) / 2); if (a > 0) { g.save(); g.globalCompositeOperation = "lighter"; g.globalAlpha = 0.6 * a; const s = 150; g.drawImage(tint[2], CX - s, GEO.LIPY - s, 2 * s, 2 * s); g.restore(); } }
  const st = { t, n: S.n, out: S.nout };
  if (THUMB) { window.STATE = st; return; }
  // title
  const q1 = fs > 0.6 ? clamp((fs - 0.6) / 0.4) : 0, qa = 1 - clamp((fs - 0.1) / 0.4);   // the question goes, then the answer comes
  text(g, CFG.title[0], CX, 150, 74, "#ffffff", "center", "Archivo", 800, qa);
  text(g, CFG.title[1], CX, 232, 74, "#ffb020", "center", "Archivo", 800, qa);
  text(g, CFG.ask, CX, 292, 40, "#aeb8c8", "center", "Archivo", 600, qa * (MODE === "rod" ? 1 : 1));
  // the answer
  if (q1 > 0) { const k = back(q1); g.save(); g.translate(CX, 200); g.scale(k, k); g.shadowColor = "rgba(255,176,32,0.8)"; g.shadowBlur = 30; text(g, "OVERFLOW", 0, 0, 120, "#ffd25a", "center", "Archivo", 900, q1); g.restore();
    text(g, `at ${fmt(OVER_N)} balls · from 1`, CX, 272, 46, "#ffffff", "center", "Archivo", 700, clamp((fs - 1.2) / 0.5)); }
  // HUD
  const y0 = 1420;
  text(g, "BALLS", 90, y0, 28, "#8d98aa", "left", "JB", 600);
  let pop = 0; for (let j = recent.length - 1; j >= 0; j--) if (recent[j].k === "split") { pop = clamp(1 - (t - recent[j].t) / 0.2); break; }
  g.save(); g.translate(90, y0 + 104); const mk = 1 + (S.n < 256 ? 0.12 : 0.04) * pop; g.scale(mk, mk); g.shadowColor = "rgba(255,176,32,0.7)"; g.shadowBlur = 12 + 14 * pop; text(g, fmt(S.n), 0, 0, 116, "#ffb020", "left", "Archivo", 900); g.restore();
  text(g, fo > 0 ? "SPILLED" : "DOUBLINGS", W - 90, y0, 28, fo > 0 ? "#ff8a5a" : "#8d98aa", "right", "JB", 600);
  if (fo > 0) text(g, fmt(S.nout), W - 90, y0 + 104, 116, "#ff8a5a", "right", "Archivo", 900);
  else { let dd = 0, dpop = 0; for (const e of DBL) if (e.t <= t) { dd = e.d; dpop = clamp(1 - (t - e.t) / 0.35); }
    g.save(); g.translate(W - 90, y0 + 104); const dk = 1 + 0.15 * dpop; g.scale(dk, dk); text(g, String(dd), 0, 0, 116, dpop > 0 ? "#ffd25a" : "#ffffff", "right", "Archivo", 900); g.restore(); }
  text(g, `every time ${CFG.hit} hits a ball, it splits in two`, CX, y0 + 200, 34, "#aeb8c8", "center", "Archivo", 600, clamp(1 - (t - 8) / 1));
  text(g, fo > 0 ? "no room left — they pour out over the top" : "", CX, y0 + 200, 34, "#ff9a6a", "center", "Archivo", 700, clamp(fo / 0.4));
  text(g, "@orbi.films", CX, CY - 40, 26, "#ffffff", "center", "JB", 600, 0.16 * clamp(1 - S.n / 400));
  window.STATE = st;
};
window.ready = true;
