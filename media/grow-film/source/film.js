// EVERY BOUNCE, IT GROWS — the picture. Draws the deterministic sim (sim.js) on a 2-D canvas; render(t) only steps the sim
// forward (a render chunk that starts mid-film first runs the physics up to its first frame, keeping the same trail history).
import { createSim, P } from "./sim.js";
const cv = document.getElementById("c"), g = cv.getContext("2d");
const W = 1080, H = 1920, CX = P.CX, CY = P.CY, R = P.R, TAU = Math.PI * 2, RO = R + 36;
const FINALE = 5.6;
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), ease = (u) => u * u * (3 - 2 * u), out3 = (u) => 1 - (1 - u) ** 3;
const back = (u) => { const s = 1.9; u = clamp(u); return 1 + (s + 1) * (u - 1) ** 3 + s * (u - 1) ** 2; };
const fmt = (n) => Math.round(n).toLocaleString("en-US");
const hsh = (n) => { let a = (n * 2654435761) >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
await Promise.all([document.fonts.load('800 60px "Archivo"'), document.fonts.load('600 30px "JB"')]);
const THUMB = location.search.includes("thumb");
const COLS = ["#ff5a3c", "#ffb020", "#2ad18b", "#23b6ff", "#7a6cff", "#ff4fa3", "#e8f04a"];
const glowSpr = (() => { const s = document.createElement("canvas"); s.width = s.height = 128; const q = s.getContext("2d"); const gr = q.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(0.25, "rgba(255,255,255,0.45)"); gr.addColorStop(1, "rgba(255,255,255,0)"); q.fillStyle = gr; q.fillRect(0, 0, 128, 128); return s; })();
const tint = COLS.map((c) => { const s = document.createElement("canvas"); s.width = s.height = 128; const q = s.getContext("2d"); q.drawImage(glowSpr, 0, 0); q.globalCompositeOperation = "source-in"; q.fillStyle = c; q.fillRect(0, 0, 128, 128); return s; });
const bg = (() => { const s = document.createElement("canvas"); s.width = W; s.height = H; const q = s.getContext("2d");
  const gr = q.createRadialGradient(CX, CY, 80, CX, CY, 1250); gr.addColorStop(0, "#161b26"); gr.addColorStop(0.5, "#0b0e15"); gr.addColorStop(1, "#030407"); q.fillStyle = gr; q.fillRect(0, 0, W, H);
  q.strokeStyle = "rgba(140,170,220,0.05)"; q.lineWidth = 1; for (let x = 0; x <= W; x += 40) { q.beginPath(); q.moveTo(x + 0.5, 0); q.lineTo(x + 0.5, H); q.stroke(); } for (let y = 0; y <= H; y += 40) { q.beginPath(); q.moveTo(0, y + 0.5); q.lineTo(W, y + 0.5); q.stroke(); }
  const v = q.createRadialGradient(CX, CY, 500, CX, CY, 1150); v.addColorStop(0, "rgba(0,0,0,0)"); v.addColorStop(1, "rgba(0,0,0,0.75)"); q.fillStyle = v; q.fillRect(0, 0, W, H);
  const ch = q.createRadialGradient(CX, CY - 120, 40, CX, CY, R); ch.addColorStop(0, "#0d1119"); ch.addColorStop(1, "#05070b"); q.fillStyle = ch; q.beginPath(); q.arc(CX, CY, R + 2, 0, TAU); q.fill();
  return s; })();
// the steel ring (static): a thick bevelled band with bolts
const ringImg = (() => { const s = document.createElement("canvas"); s.width = W; s.height = H; const q = s.getContext("2d");
  const cg = q.createConicGradient(-0.6, CX, CY); for (const [o, c] of [[0, "#7d8593"], [0.12, "#e7ebf2"], [0.22, "#8b93a1"], [0.38, "#c9cfd9"], [0.5, "#6b7381"], [0.63, "#dfe4ec"], [0.78, "#7b8391"], [0.9, "#cdd3dc"], [1, "#7d8593"]]) cg.addColorStop(o, c);
  q.beginPath(); q.arc(CX, CY, RO, 0, TAU); q.arc(CX, CY, R, 0, TAU, true); q.fillStyle = cg; q.fill();
  q.lineWidth = 2; q.strokeStyle = "rgba(255,255,255,0.4)"; q.beginPath(); q.arc(CX, CY, RO - 1, 0, TAU); q.stroke();
  q.strokeStyle = "rgba(0,0,0,0.55)"; q.lineWidth = 3; q.beginPath(); q.arc(CX, CY, R + 1.5, 0, TAU); q.stroke();
  q.strokeStyle = "rgba(255,255,255,0.22)"; q.lineWidth = 1.5; q.beginPath(); q.arc(CX, CY, R + 6, 0, TAU); q.stroke();
  for (let k = 0; k < 24; k++) { const a = (k + 0.5) / 24 * TAU, X = CX + (R + 20) * Math.cos(a), Y = CY + (R + 20) * Math.sin(a);
    const gr = q.createRadialGradient(X - 2, Y - 2, 0.5, X, Y, 5.5); gr.addColorStop(0, "#ffffff"); gr.addColorStop(0.5, "#a7afbc"); gr.addColorStop(1, "#3c424d"); q.fillStyle = gr; q.beginPath(); q.arc(X, Y, 5, 0, TAU); q.fill(); }
  return s; })();
function text(q, s, x, y, size, color, align = "left", font = "Archivo", weight = 800, alpha = 1) { q.save(); q.globalAlpha = alpha; q.font = `${weight} ${size}px "${font}"`; q.textAlign = align; q.textBaseline = "alphabetic"; q.fillStyle = color; q.fillText(s, x, y); q.restore(); }
function ball(q, x, y, r, col, glow) { // a glossy glass ball in its colour
  const gr = q.createRadialGradient(x - 0.35 * r, y - 0.4 * r, 0.05 * r, x, y, r); gr.addColorStop(0, "#ffffff"); gr.addColorStop(0.14, col); gr.addColorStop(0.78, col); gr.addColorStop(1, "rgba(0,0,0,0.85)");
  q.fillStyle = gr; q.beginPath(); q.arc(x, y, r, 0, TAU); q.fill();
  const rim = q.createRadialGradient(x + 0.12 * r, y + 0.25 * r, 0.55 * r, x, y, r); rim.addColorStop(0, "rgba(255,255,255,0)"); rim.addColorStop(0.85, "rgba(255,255,255,0)"); rim.addColorStop(1, "rgba(255,255,255,0.35)");
  q.fillStyle = rim; q.beginPath(); q.arc(x, y, r, 0, TAU); q.fill();
  q.fillStyle = "rgba(255,255,255,0.85)"; q.beginPath(); q.ellipse(x - 0.32 * r, y - 0.42 * r, 0.22 * r, 0.13 * r, -0.6, 0, TAU); q.fill();
  if (glow > 0) { q.globalCompositeOperation = "lighter"; q.strokeStyle = `rgba(255,255,255,${0.7 * glow})`; q.lineWidth = 2 + 6 * glow; q.beginPath(); q.arc(x, y, r - 1, 0, TAU); q.stroke(); q.globalCompositeOperation = "source-over"; } }

// one full run first: when it fits, and how many bounces
let FIT, NB; { const T = createSim(); while (T.fit < 0 && T.t < 200) T.stepOnce(); FIT = T.fit; NB = T.n; window.DURATION = Math.ceil((FIT + FINALE) * 10) / 10; window.FIT = FIT; window.NB = NB; }
let S = null, evI = 0; const recent = [], trail = [];
function reset() { S = createSim(); evI = 0; recent.length = 0; trail.length = 0; }
reset();
const colOf = (n) => COLS[n % COLS.length];
window.render = (t) => {
  if (t < S.t - 1e-6) reset();
  const T1 = Math.min(t, FIT + 0.5); let k = 0;
  while (S.t + P.DT * 0.5 < T1) { S.stepOnce(); if (++k % 12 === 0) { trail.push([S.t, S.x, S.y, S.r, S.n]); if (trail.length > 400) trail.shift(); } }
  for (; evI < S.ev.length; evI++) recent.push(S.ev[evI]);
  while (recent.length && recent[0].t < t - 1.0) recent.shift();
  while (trail.length && trail[0][0] < t - 0.45) trail.shift();
  const ff = t - FIT;
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = "source-over";
  g.drawImage(bg, 0, 0);
  // the dot it was dropped from
  if (S.r < 200) { g.globalCompositeOperation = "lighter"; g.globalAlpha = 0.35; g.drawImage(glowSpr, CX - 20, CY + P.DOTY - 20, 40, 40); g.globalCompositeOperation = "source-over"; g.globalAlpha = 1;
    g.fillStyle = "#fff6d8"; g.beginPath(); g.arc(CX, CY + P.DOTY, 3.2, 0, TAU); g.fill(); }
  // trail: fading outlines of where it was
  g.lineWidth = 2;
  for (let i = 0; i < trail.length; i += 2) { const [tt, x, y, r, n] = trail[i], a = clamp(1 - (t - tt) / 0.45); if (a <= 0 || ff > 0) continue;
    g.globalAlpha = 0.28 * a * a; g.strokeStyle = colOf(n); g.beginPath(); g.arc(CX + x, CY + y, r, 0, TAU); g.stroke(); }
  g.globalAlpha = 1;
  // the ball
  let lastB = null; for (let i = recent.length - 1; i >= 0; i--) if (recent[i].k === "bounce") { lastB = recent[i]; break; }
  const hit = lastB ? clamp(1 - (t - lastB.t) / 0.18) : 0, bx = CX + S.x, by = CY + S.y;
  const pulse = ff > 0 ? 0.04 * Math.sin(clamp(ff / 0.6) * Math.PI) : 0;
  ball(g, bx, by, S.r * (1 - pulse * 0), colOf(S.n), Math.max(hit * 0.8, ff > 0 ? clamp(1 - ff / 1.5) : 0));
  // the count lives inside the ball once it is big enough
  if (!THUMB && S.r > 46) { const fs = Math.min(0.62 * S.r, 260); text(g, fmt(S.n), bx, by + 0.36 * fs, fs, "rgba(255,255,255,0.9)", "center", "Archivo", 900, clamp((S.r - 46) / 30)); }
  g.drawImage(ringImg, 0, 0);
  // impacts: a flash on the ring, a ripple running round it both ways, sparks
  g.globalCompositeOperation = "lighter";
  for (const e of recent) { if (e.k !== "bounce") continue; const a = t - e.t; if (a < 0 || a > 0.6) continue; const u = a / 0.6, c = e.n % COLS.length, an = Math.atan2(e.ny, e.nx);
    g.globalAlpha = 0.9 * (1 - u) ** 2; const fs = 30 + 90 * u; g.drawImage(tint[c], e.x - fs, e.y - fs, 2 * fs, 2 * fs);
    const sp = 0.25 + 1.6 * out3(u); g.globalAlpha = 0.85 * (1 - u); g.strokeStyle = COLS[c]; g.lineWidth = 6 * (1 - u) + 1.5;
    g.beginPath(); g.arc(CX, CY, R + 8, an - sp, an + sp); g.stroke();
    const Rn = hsh(e.n * 7 + 3); g.fillStyle = "#fff6d8"; g.globalAlpha = 1 - u;
    for (let s = 0; s < 8; s++) { const da = an + Math.PI + (Rn() - 0.5) * 2.2, d = (160 + 260 * Rn()) * a * (1 - 0.6 * u), X = e.x + Math.cos(da) * d, Y = e.y + Math.sin(da) * d + 500 * a * a; g.fillRect(X - 1.5, Y - 1.5, 3, 3); } }
  g.globalAlpha = 1; g.globalCompositeOperation = "source-over";
  // the fit: a warm flash, then a shine running round the ring
  if (ff > 0) { if (ff < 0.5) { const fl = g.createRadialGradient(CX, CY, 50, CX, CY, RO + 160); fl.addColorStop(0, `rgba(255,246,220,${0.4 * (1 - ff / 0.5)})`); fl.addColorStop(1, "rgba(255,246,220,0)"); g.fillStyle = fl; g.fillRect(0, 0, W, H); }
    const sw = clamp((ff - 0.4) / 2.2); if (sw > 0 && sw < 1) { g.save(); g.globalCompositeOperation = "lighter"; const a0 = -Math.PI / 2 + sw * TAU;
      const cg = g.createConicGradient(a0 - 0.5, CX, CY); cg.addColorStop(0, "rgba(255,240,200,0)"); cg.addColorStop(0.07, "rgba(255,240,200,0.6)"); cg.addColorStop(0.14, "rgba(255,240,200,0)"); cg.addColorStop(1, "rgba(255,240,200,0)");
      g.fillStyle = cg; g.beginPath(); g.arc(CX, CY, RO, 0, TAU); g.fill(); g.restore(); } }
  const st = { t, n: S.n, r: S.r, hash: S.hash() };
  if (THUMB) { window.STATE = st; return; }
  text(g, "@orbi.films", CX, CY + 14 + (S.r > 46 ? 0.36 * Math.min(0.62 * S.r, 260) + 40 : 0), 34, "#ffffff", "center", "JB", 600, 0.34);
  // title
  const q1 = ff > 0.9 ? clamp((ff - 0.9) / 0.45) : 0;
  text(g, "Every bounce,", CX, 215, 76, "#ffffff", "center", "Archivo", 800, 1 - q1);
  text(g, "it grows.", CX, 300, 76, "#ffb020", "center", "Archivo", 800, 1 - q1);
  text(g, "Can it fill the ring?", CX, 365, 40, "#aeb8c8", "center", "Archivo", 600, 1 - q1);
  if (q1 > 0) { const k = back(q1); g.save(); g.translate(CX, 285); g.scale(k, k); g.shadowColor = "rgba(255,176,32,0.8)"; g.shadowBlur = 30; text(g, "PERFECT FIT", 0, 0, 112, "#ffd25a", "center", "Archivo", 900, q1); g.restore();
    text(g, `${fmt(NB)} bounces to fill the ring`, CX, 360, 42, "#ffffff", "center", "Archivo", 700, clamp((ff - 1.4) / 0.5)); }
  // HUD
  const y0 = 1556;
  text(g, "BOUNCES", 90, y0, 28, "#8d98aa", "left", "JB", 600);
  const mk = 1 + 0.18 * hit; g.save(); g.translate(90, y0 + 92); g.scale(mk, mk); g.shadowColor = "rgba(255,176,32,0.7)"; g.shadowBlur = 12 + 20 * hit; text(g, fmt(S.n), 0, 0, 104, "#ffb020", "left", "Archivo", 900); g.restore();
  text(g, "SIZE", W - 90, y0, 28, "#8d98aa", "right", "JB", 600);
  const pct = ff > 0 ? 100 : Math.min(99.9, 100 * S.r / R);
  text(g, pct >= 99.5 && ff <= 0 ? pct.toFixed(1) + "%" : Math.floor(pct) + "%", W - 90, y0 + 92, 84, ff > 0 ? "#ffd25a" : "#ffffff", "right", "Archivo", 900);
  text(g, "of the ring", W - 90, y0 + 138, 30, "#8d98aa", "right", "JB", 600);
  window.STATE = st;
};
window.ready = true;
