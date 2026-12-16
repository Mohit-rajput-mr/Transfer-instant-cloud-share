// EVERY BOUNCE MAKES 2 — the picture. Draws the deterministic sim (sim.js) frame by frame on a 2-D canvas; render(t) only ever
// steps the sim forward, so a render chunk that starts mid-film first runs the physics up to its first frame. When the ring
// cracks is worked out once, at load, from a full run of the same sim.
import { createSim, P } from "./sim.js";
const cv = document.getElementById("c"), g = cv.getContext("2d");
const W = 1080, H = 1920, CX = P.CX, CY = P.CY, R = P.R, TAU = Math.PI * 2;
const RW = 30, RO = R + RW;                          // the steel ring: inside radius R, 30 px thick
const FINALE = 7;                                  // seconds after the crack: the burst, the answer
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), out3 = (u) => 1 - (1 - u) ** 3, ease = (u) => u * u * (3 - 2 * u);
const back = (u) => { const s = 1.9; u = clamp(u); return 1 + (s + 1) * (u - 1) ** 3 + s * (u - 1) ** 2; };
const fmt = (n) => Math.round(n).toLocaleString("en-US");
const hsh = (n) => { let a = (n * 2654435761) >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
await Promise.all([document.fonts.load('800 60px "Archivo"'), document.fonts.load('600 30px "JB"')]);
const THUMB = location.search.includes("thumb");    // clean stills for the thumbnails: no title, HUD or watermark

// ---------------------------------------------------------------- balls: glossy, one colour per generation (each bounce → the next colour)
const COLS = ["#ffffff", "#ff4f6d", "#ff7a2f", "#ffb020", "#e8f04a", "#7be04a", "#2ad18b", "#23c6d9", "#23a0ff", "#5a7cff", "#8a63ff", "#d04fff", "#ff4fb0"];
const colOf = (gn) => gn === 0 ? 0 : 1 + ((gn - 1) % (COLS.length - 1));
const sprite = COLS.map((c) => { const s = document.createElement("canvas"); s.width = s.height = 64; const q = s.getContext("2d");
  const gr = q.createRadialGradient(24, 22, 2, 32, 32, 31); gr.addColorStop(0, "#ffffff"); gr.addColorStop(0.16, c); gr.addColorStop(0.75, c); gr.addColorStop(1, "rgba(0,0,0,0.85)");
  q.fillStyle = gr; q.beginPath(); q.arc(32, 32, 31, 0, TAU); q.fill();
  q.fillStyle = "rgba(255,255,255,0.9)"; q.beginPath(); q.ellipse(22, 19, 7, 4.5, -0.6, 0, TAU); q.fill(); return s; });
const glowSpr = (() => { const s = document.createElement("canvas"); s.width = s.height = 128; const q = s.getContext("2d"); const gr = q.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(0.25, "rgba(255,255,255,0.45)"); gr.addColorStop(1, "rgba(255,255,255,0)"); q.fillStyle = gr; q.fillRect(0, 0, 128, 128); return s; })();
const tintOf = (c) => { const s = document.createElement("canvas"); s.width = s.height = 128; const q = s.getContext("2d"); q.drawImage(glowSpr, 0, 0); q.globalCompositeOperation = "source-in"; q.fillStyle = c; q.fillRect(0, 0, 128, 128); return s; };
const tint = COLS.map(tintOf), hotSpr = tintOf("#ff5a2a");

// ---------------------------------------------------------------- background + the steel ring (drawn once)
const bg = (() => { const s = document.createElement("canvas"); s.width = W; s.height = H; const q = s.getContext("2d");
  const gr = q.createRadialGradient(CX, CY, 80, CX, CY, 1250); gr.addColorStop(0, "#161b26"); gr.addColorStop(0.5, "#0b0e15"); gr.addColorStop(1, "#030407"); q.fillStyle = gr; q.fillRect(0, 0, W, H);
  q.strokeStyle = "rgba(140,170,220,0.05)"; q.lineWidth = 1; for (let x = 0; x <= W; x += 40) { q.beginPath(); q.moveTo(x + 0.5, 0); q.lineTo(x + 0.5, H); q.stroke(); } for (let y = 0; y <= H; y += 40) { q.beginPath(); q.moveTo(0, y + 0.5); q.lineTo(W, y + 0.5); q.stroke(); }
  const v = q.createRadialGradient(CX, CY, 500, CX, CY, 1150); v.addColorStop(0, "rgba(0,0,0,0)"); v.addColorStop(1, "rgba(0,0,0,0.75)"); q.fillStyle = v; q.fillRect(0, 0, W, H);
  return s; })();
// the tray inside the ring: a slightly lighter disc (gone with the ring)
const tray = (() => { const s = document.createElement("canvas"); s.width = W; s.height = H; const q = s.getContext("2d");
  const tg = q.createRadialGradient(CX, CY - 120, 40, CX, CY, R); tg.addColorStop(0, "#141a26"); tg.addColorStop(1, "#0a0d14"); q.fillStyle = tg; q.beginPath(); q.arc(CX, CY, R + 2, 0, TAU); q.fill(); return s; })();
// the floor the balls heap up on after the crack
function floor(q, a) { if (a <= 0) return; q.save(); q.globalAlpha = a; const y = P.FLOOR; const fg = q.createLinearGradient(0, y, 0, y + 12); fg.addColorStop(0, "#e7ebf2"); fg.addColorStop(1, "#5d6572"); q.fillStyle = fg; q.fillRect(0, y, W, 10); q.restore(); }
// an arc of steel ring from a0 to a1 (radians), centred on (cx, cy) — the whole ring, or a shard of it after the crack
function steel(q, cx, cy, a0, a1, heat) {
  q.save(); q.beginPath(); q.arc(cx, cy, RO, a0, a1); q.arc(cx, cy, R, a1, a0, true); q.closePath();
  const gr = q.createRadialGradient(cx, cy, R, cx, cy, RO); gr.addColorStop(0, "#5d6572"); gr.addColorStop(0.18, "#e7ebf2"); gr.addColorStop(0.45, "#9aa3b2"); gr.addColorStop(0.75, "#cfd5df"); gr.addColorStop(1, "#4a515d");
  q.fillStyle = gr; q.fill();
  if (heat > 0) { q.globalCompositeOperation = "source-atop"; q.fillStyle = `rgba(255,${Math.round(120 - 50 * heat)},20,${0.5 * heat})`; q.fill();
    q.globalCompositeOperation = "lighter"; q.shadowColor = "rgba(255,120,30,1)"; q.shadowBlur = 30 * heat; q.strokeStyle = `rgba(255,170,60,${0.6 * heat})`; q.lineWidth = 3; q.stroke(); q.shadowBlur = 0; q.globalCompositeOperation = "source-over"; }
  q.strokeStyle = "rgba(20,24,32,0.9)"; q.lineWidth = 1.5; q.stroke(); q.restore(); }
// a little sheen that slides round the ring
function sheen(q, t) { q.save(); q.globalCompositeOperation = "lighter"; const a = -1.2 + 0.08 * t; q.strokeStyle = "rgba(255,255,255,0.10)"; q.lineWidth = 6; q.beginPath(); q.arc(CX, CY, R + 8, a, a + 0.9); q.stroke(); q.restore(); }

function text(q, s, x, y, size, color, align = "left", font = "Archivo", weight = 800, alpha = 1) { q.save(); q.globalAlpha = alpha; q.font = `${weight} ${size}px "${font}"`; q.textAlign = align; q.textBaseline = "alphabetic"; q.fillStyle = color; q.fillText(s, x, y); q.restore(); }

// ---------------------------------------------------------------- one full run first: when the ring cracks
let CRACK, FINAL_N, FULL_N = 1e9, FULL_T = 1e9; const DBL = [];
{ const T = createSim(); while (T.crack < 0 && T.t < 120) T.stepOnce(); CRACK = T.crack; FINAL_N = T.n; for (const e of T.ev) { if (e.k === "double") DBL.push(e); if (e.k === "full") { FULL_N = e.n; FULL_T = e.t; } }
  window.DURATION = Math.ceil((CRACK + FINALE) * 10) / 10; window.CRACK = CRACK; window.FINAL_N = FINAL_N; }
// the crack: the ring breaks into shards between these angles; each flies out, spins and falls
const CR = hsh(2048), NSH = 13, SHA = []; { let a = -Math.PI / 2 + 0.2; for (let k = 0; k < NSH; k++) SHA.push(a + k * TAU / NSH + (CR() - 0.5) * 0.25); }
const SHARDS = SHA.map((a0, k) => { const a1 = k + 1 < NSH ? SHA[k + 1] : SHA[0] + TAU, am = (a0 + a1) / 2; return { a0, a1, am, v: 380 + 300 * CR(), w: (CR() - 0.5) * 5, up: 200 + 300 * CR() }; });
// hairline cracks that creep across the ring in its last seconds, at the shard edges
const CRL = SHA.map((a) => { const pts = []; let aa = a; for (let m = 0; m <= 6; m++) { pts.push([m / 6, aa]); aa += (CR() - 0.5) * 0.035; } return { pts, delay: CR() * 0.5 }; });

// ---------------------------------------------------------------- the film
let S = null, evI = 0; const recent = [];
function reset() { S = createSim(); evI = 0; recent.length = 0; }
reset();
window.render = (t) => {
  if (t < S.t - 1e-6) reset();
  S.advance(Math.min(t, CRACK + FINALE));
  for (; evI < S.ev.length; evI++) { const e = S.ev[evI]; if (e.k === "split" || e.k === "double" || e.k === "crack") recent.push(e); }
  while (recent.length && recent[0].t < t - 0.6) recent.shift();
  const fc = t - CRACK, eta = S.n * P.b * P.b / (R * R), sq = fc <= 0 && S.n > FULL_N ? clamp((S.n / FULL_N - 1) / 1.4) : 0;   // how far past full
  const strain = clamp((t - (CRACK - 3)) / 3);             // the last seconds: the ring heats, trembles and cracks
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = "source-over";
  g.fillStyle = "#030407"; g.fillRect(0, 0, W, H);
  let shx = 0, shy = 0;
  if (fc > 0 && fc < 0.8) { const a = (1 - fc / 0.8) ** 2 * 18; shx = Math.sin(fc * 93) * a; shy = Math.cos(fc * 71) * a; }
  else if (fc <= 0 && (strain > 0 || sq > 0)) { const a = Math.max(strain ** 2 * 3, sq * 1.3); shx = Math.sin(t * 157) * a; shy = Math.cos(t * 131) * a; }
  g.setTransform(1, 0, 0, 1, shx, shy);
  g.drawImage(bg, 0, 0);
  if (fc <= 0.3) { g.globalAlpha = fc > 0 ? 1 - fc / 0.3 : 1; g.drawImage(tray, 0, 0); g.globalAlpha = 1; }
  floor(g, clamp((fc - 0.2) / 0.4));
  // the dot the first ball starts from, and the name under it (the balls cover them as the ring fills)
  if (fc <= 0) { g.globalCompositeOperation = "lighter"; g.globalAlpha = 0.45; g.drawImage(glowSpr, CX - 24, CY - 24, 48, 48); g.globalCompositeOperation = "source-over"; g.globalAlpha = 1;
    g.fillStyle = "#fff6d8"; g.beginPath(); g.arc(CX, CY, 3.6, 0, TAU); g.fill(); g.strokeStyle = "rgba(255,226,150,0.8)"; g.lineWidth = 2; g.beginPath(); g.arc(CX, CY, 10, 0, TAU); g.stroke(); }
  // balls
  const NOW = S.t, b = P.b;
  for (let i = 0; i < S.n; i++) { const age = NOW - S.born[i], k = i > 0 && age < 0.14 ? back(age / 0.14) : 1, rr = b * 1.03 * k; if (rr <= 0.2) continue;
    g.drawImage(sprite[colOf(S.gen[i])], S.x[i] - rr, S.y[i] - rr, 2 * rr, 2 * rr); }
  // squeezed: a ball pressed into its neighbours glows hot
  if (sq > 0) { g.globalCompositeOperation = "lighter";
    for (let i = 0; i < S.n; i++) { const q = sq * clamp(S.pres[i] / 3); if (q <= 0.02) continue; const hr = b * (1.25 + 0.5 * q); g.globalAlpha = 0.2 * q; g.drawImage(hotSpr, S.x[i] - hr, S.y[i] - hr, 2 * hr, 2 * hr); }
    g.globalAlpha = 1; g.globalCompositeOperation = "source-over"; }
  // few balls: a soft halo in each ball's own colour so it reads on a phone
  if (S.n < 64) { g.globalCompositeOperation = "lighter"; g.globalAlpha = 0.5 * clamp((64 - S.n) / 48);
    for (let i = 0; i < S.n; i++) { const hr = b * 5; g.drawImage(tint[colOf(S.gen[i])], S.x[i] - hr, S.y[i] - hr, 2 * hr, 2 * hr); }
    g.globalAlpha = 1; g.globalCompositeOperation = "source-over"; }
  // every split: a pop where the two halves part (the newest few hundred)
  g.globalCompositeOperation = "lighter";
  if (fc <= 0) { let drawn = 0; const lim = S.n < 256 ? 400 : 160;
    for (let j = recent.length - 1; j >= 0 && drawn < lim; j--) { const e = recent[j]; if (e.k !== "split") continue; const a = (t - e.t) / 0.32; if (a < 0 || a >= 1) continue; drawn++;
      const sz = S.n < 64 ? 1 : 0.6; g.globalAlpha = 0.85 * (1 - a) * sz; g.strokeStyle = COLS[colOf(e.g)]; g.lineWidth = 2.5; g.beginPath(); g.arc(e.x, e.y, b + 4 + 26 * sz * out3(a), 0, TAU); g.stroke();
      g.globalAlpha = 0.5 * (1 - a) * sz; const s = 26 * sz; g.drawImage(tint[colOf(e.g)], e.x + e.nx * (b + 8) - s, e.y + e.ny * (b + 8) - s, 2 * s, 2 * s); } }
  g.globalAlpha = 1; g.globalCompositeOperation = "source-over";
  // the ring: whole until the crack, then shards
  const heat = Math.max(strain * strain, 0.15 * clamp((eta - 0.6) / 0.15), 0.7 * sq);
  if (fc <= 0) { steel(g, CX, CY, 0, TAU, heat); sheen(g, t);
    // where balls hit it: the steel flashes (each split lights its spot on the ring)
    g.globalCompositeOperation = "lighter";
    { let drawn = 0; for (let j = recent.length - 1; j >= 0 && drawn < 120; j--) { const e = recent[j]; if (e.k !== "split") continue; const a = (t - e.t) / 0.25; if (a < 0 || a >= 1) continue; drawn++;
      g.globalAlpha = (S.n < 128 ? 0.9 : 0.4) * (1 - a); const s = S.n < 128 ? 34 : 22; g.drawImage(tint[colOf(e.g)], CX + e.nx * (R + 12) - s, CY + e.ny * (R + 12) - s, 2 * s, 2 * s); } }
    g.globalAlpha = 1; g.globalCompositeOperation = "source-over";
    // hairline cracks creeping across the steel in the last seconds
    if (strain > 0.35) { g.save(); g.strokeStyle = `rgba(255,236,190,${0.9 * clamp((strain - 0.35) / 0.3)})`; g.lineWidth = 2; g.shadowColor = "rgba(255,140,40,0.9)"; g.shadowBlur = 10;
      for (const c of CRL) { const u = clamp((strain - 0.35 - c.delay * 0.5) / 0.4); if (u <= 0) continue; g.beginPath();
        for (let m = 0; m < c.pts.length; m++) { const [f, a] = c.pts[m]; if (f > u) break; const r = R + f * RW; const X = CX + r * Math.cos(a), Y = CY + r * Math.sin(a); if (m) g.lineTo(X, Y); else g.moveTo(X, Y); } g.stroke(); }
      g.restore(); } }
  else { for (const s of SHARDS) { const tt = fc, dx = Math.cos(s.am) * s.v * tt, dy = Math.sin(s.am) * s.v * tt - s.up * tt + 0.5 * 1500 * tt * tt;
      g.save(); g.translate(CX + dx, CY + dy); g.rotate(s.w * tt); g.translate(-CX, -CY); steel(g, CX, CY, s.a0 + 0.012, s.a1 - 0.012, clamp(1 - tt / 1.5)); g.restore(); }
    if (fc < 0.5) { g.globalCompositeOperation = "lighter"; g.globalAlpha = (1 - fc / 0.5) ** 2; const s = 900; g.drawImage(glowSpr, CX - s, CY - s, 2 * s, 2 * s); g.globalAlpha = 1; g.globalCompositeOperation = "source-over"; } }
  const st = { t, n: S.n, crack: CRACK };
  if (THUMB) { window.STATE = st; return; }
  g.setTransform(1, 0, 0, 1, 0, 0);
  text(g, "@orbi.films", CX, CY + 50, 28, "#ffffff", "center", "JB", 600, fc > 0 ? 0.3 * clamp(1 - fc / 0.4) : 0.32);
  // title
  const q1 = fc > 1.4 ? clamp((fc - 1.4) / 0.4) : 0;
  text(g, "1 ball.", CX, 200, 76, "#ffffff", "center", "Archivo", 800, 1 - q1);
  text(g, "Every bounce makes 2.", CX, 286, 76, "#ffb020", "center", "Archivo", 800, 1 - q1);
  text(g, "How many until the ring breaks?", CX, 350, 40, "#aeb8c8", "center", "Archivo", 600, 1 - q1);
  // the answer
  if (q1 > 0) { const k = back(q1); g.save(); g.translate(CX, 270); g.scale(k, k); g.shadowColor = "rgba(255,176,32,0.8)"; g.shadowBlur = 30; text(g, fmt(FINAL_N), 0, 0, 150, "#ffd25a", "center", "Archivo", 900, q1); g.restore();
    text(g, `${DBL.length} doublings · ${(FINAL_N / FULL_N).toFixed(1)}× what filled the ring · 1 ball`, CX, 345, 40, "#ffffff", "center", "Archivo", 700, clamp((fc - 2.0) / 0.5)); }
  // HUD
  const y0 = 1600;
  text(g, "BALLS", 90, y0, 28, "#8d98aa", "left", "JB", 600);
  let pop = 0; for (let j = recent.length - 1; j >= 0; j--) if (recent[j].k === "split") { pop = clamp(1 - (t - recent[j].t) / 0.2); break; }
  g.save(); g.translate(90, y0 + 104); const mk = 1 + (S.n < 256 ? 0.12 : 0.04) * pop; g.scale(mk, mk); g.shadowColor = "rgba(255,176,32,0.7)"; g.shadowBlur = 12 + 14 * pop; text(g, fmt(S.n), 0, 0, 116, "#ffb020", "left", "Archivo", 900); g.restore();
  text(g, "DOUBLINGS", W - 90, y0, 28, "#8d98aa", "right", "JB", 600);
  let dd = 0, dpop = 0; for (const e of DBL) if (e.t <= t) { dd = e.d; dpop = clamp(1 - (t - e.t) / 0.35); }
  g.save(); g.translate(W - 90, y0 + 104); const dk = 1 + 0.15 * dpop; g.scale(dk, dk); text(g, String(dd), 0, 0, 116, dpop > 0 ? "#ffd25a" : "#ffffff", "right", "Archivo", 900); g.restore();
  text(g, fc > 0 ? "the ring broke" : S.n >= FULL_N ? `no room left · ${(S.n / FULL_N).toFixed(2)}× what fills the ring` : "", CX, y0 + 190, 36, fc > 0 ? "#ff8a5a" : sq > 0.5 ? "#ffb07a" : "#aeb8c8", "center", "Archivo", 700, fc > 0 ? 1 : clamp((t - FULL_T) / 0.4));
  window.STATE = st;
};
window.ready = true;
