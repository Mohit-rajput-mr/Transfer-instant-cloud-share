// GEAR vs MARBLES v2 — the picture. One marble; every crushed marble becomes two (1, 2, 4, 8 …) until the ring is jammed and
// the gear cracks. Draws the deterministic sim (sim.js) frame by frame on a 2-D canvas; render(t) only ever steps the sim
// forward, so a render chunk that starts mid-film first runs the physics up to its first frame. When the gear cracks is worked out once,
// at load, from a full run of the same sim (so every chunk knows when the crack comes).
import { createSim, P, M } from "./sim.js";
const cv = document.getElementById("c"), g = cv.getContext("2d");
const W = 1080, H = 1920, CX = P.CX, CY = P.CY, DOTX = P.CX, DOTY = P.CY + P.DOTY, Z = P.Z, RP = P.RP, TAU = Math.PI * 2;
const RIN = RP - M, RWALL = RP + 1.25 * M, RO = RWALL + 30;
const FINALE = 6.4;                                  // seconds after the crack: shards fly, the marbles slump, the answer
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), ease = (u) => u * u * (3 - 2 * u), out3 = (u) => 1 - (1 - u) ** 3;
const back = (u) => { const s = 1.9; u = clamp(u); return 1 + (s + 1) * (u - 1) ** 3 + s * (u - 1) ** 2; };
const fmt = (n) => Math.round(n).toLocaleString("en-US");
const hsh = (n) => { let a = (n * 2654435761) >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

await Promise.all([document.fonts.load('800 60px "Archivo"'), document.fonts.load('600 30px "JB"')]);
const mark = await new Promise((r) => { const im = new Image(); im.onload = () => r(im); im.onerror = () => r(null); im.src = "assets/mark_white.png"; });

// ---------------------------------------------------------------- the marbles: glass, one sprite per colour
const COLS = ["#ff5a3c", "#ffb020", "#2ad18b", "#23b6ff", "#7a6cff", "#ff4fa3", "#e8f04a"];
const sprite = COLS.map((c) => { const s = document.createElement("canvas"); s.width = s.height = 64; const q = s.getContext("2d");
  const gr = q.createRadialGradient(24, 22, 2, 32, 32, 31); gr.addColorStop(0, "#ffffff"); gr.addColorStop(0.16, c); gr.addColorStop(0.75, c); gr.addColorStop(1, "rgba(0,0,0,0.85)");
  q.fillStyle = gr; q.beginPath(); q.arc(32, 32, 31, 0, TAU); q.fill();
  const rim = q.createRadialGradient(36, 40, 18, 32, 32, 31); rim.addColorStop(0, "rgba(255,255,255,0)"); rim.addColorStop(0.85, "rgba(255,255,255,0)"); rim.addColorStop(1, "rgba(255,255,255,0.35)");
  q.fillStyle = rim; q.beginPath(); q.arc(32, 32, 31, 0, TAU); q.fill();
  q.fillStyle = "rgba(255,255,255,0.9)"; q.beginPath(); q.ellipse(22, 19, 7, 4.5, -0.6, 0, TAU); q.fill(); return s; });
const glowSpr = (() => { const s = document.createElement("canvas"); s.width = s.height = 128; const q = s.getContext("2d"); const gr = q.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(0.25, "rgba(255,255,255,0.45)"); gr.addColorStop(1, "rgba(255,255,255,0)"); q.fillStyle = gr; q.fillRect(0, 0, 128, 128); return s; })();
const hotSpr = (() => { const s = document.createElement("canvas"); s.width = s.height = 128; const q = s.getContext("2d"); q.drawImage(glowSpr, 0, 0); q.globalCompositeOperation = "source-in"; q.fillStyle = "#ff5a2a"; q.fillRect(0, 0, 128, 128); return s; })();
const tint = COLS.map((c) => { const s = document.createElement("canvas"); s.width = s.height = 128; const q = s.getContext("2d"); q.drawImage(glowSpr, 0, 0); q.globalCompositeOperation = "source-in"; q.fillStyle = c; q.fillRect(0, 0, 128, 128); return s; });

// ---------------------------------------------------------------- the set: background, the steel ring (static parts cached)
const bg = (() => { const s = document.createElement("canvas"); s.width = W; s.height = H; const q = s.getContext("2d");
  const gr = q.createRadialGradient(CX, CY, 80, CX, CY, 1250); gr.addColorStop(0, "#161b26"); gr.addColorStop(0.5, "#0b0e15"); gr.addColorStop(1, "#030407"); q.fillStyle = gr; q.fillRect(0, 0, W, H);
  // a faint engineering grid behind the ring
  q.strokeStyle = "rgba(140,170,220,0.05)"; q.lineWidth = 1; for (let x = 0; x <= W; x += 40) { q.beginPath(); q.moveTo(x + 0.5, 0); q.lineTo(x + 0.5, H); q.stroke(); } for (let y = 0; y <= H; y += 40) { q.beginPath(); q.moveTo(0, y + 0.5); q.lineTo(W, y + 0.5); q.stroke(); }
  // the chamber inside the ring is darker
  const ch = q.createRadialGradient(CX, CY - 120, 40, CX, CY, RWALL); ch.addColorStop(0, "#0d1119"); ch.addColorStop(1, "#05070b"); q.fillStyle = ch; q.beginPath(); q.arc(CX, CY, RWALL + 2, 0, TAU); q.fill();
  return s; })();
const vig = (() => { const s = document.createElement("canvas"); s.width = W; s.height = H; const q = s.getContext("2d");
  const v = q.createRadialGradient(CX, CY, 500, CX, CY, 1150); v.addColorStop(0, "rgba(0,0,0,0)"); v.addColorStop(1, "rgba(0,0,0,0.75)"); q.fillStyle = v; q.fillRect(0, 0, W, H);
  const tp = q.createLinearGradient(0, 0, 0, 470); tp.addColorStop(0, "rgba(3,4,7,0.92)"); tp.addColorStop(0.75, "rgba(3,4,7,0.55)"); tp.addColorStop(1, "rgba(3,4,7,0)"); q.fillStyle = tp; q.fillRect(0, 0, W, 470);
  const bt = q.createLinearGradient(0, 1440, 0, H); bt.addColorStop(0, "rgba(3,4,7,0)"); bt.addColorStop(0.3, "rgba(3,4,7,0.7)"); bt.addColorStop(1, "rgba(3,4,7,0.95)"); q.fillStyle = bt; q.fillRect(0, 1440, W, H - 1440);
  return s; })();
// a gear outline: internal (teeth pointing in) or external (teeth pointing out); tooth discs of the sim drawn as rounded trapezoids
function teethPath(q, cx, cy, n, rPitch, rot, internal) { const a = TAU / n;
  const rRoot = internal ? RP + 1.25 * M : rPitch - 1.05 * M, rTip = internal ? rPitch - 0.86 * M : rPitch + 0.86 * M;
  const hwRoot = (internal ? 0.64 : 0.62) * M, hwTip = 0.36 * M;
  for (let k = 0; k < n; k++) { const ak = rot + k * a;   // k < n: tooth 0 drawn twice cancels itself out under the ring's even-odd fill (it was a black hole at 3 o'clock)
    const pts = [[rRoot, ak - 0.5 * a], [rRoot, ak - hwRoot / rRoot], [rTip, ak - hwTip / rTip], [rTip, ak + hwTip / rTip], [rRoot, ak + hwRoot / rRoot]];
    for (let j = 0; j < pts.length; j++) { const [r, an] = pts[j], X = cx + r * Math.cos(an), Y = cy + r * Math.sin(an); if (k === 0 && j === 0) q.moveTo(X, Y); else q.lineTo(X, Y); } }
  q.closePath(); }
function steel(q, cx, cy, rot, warm = 0) { const cg = q.createConicGradient(rot - 0.6, cx, cy); const st = [[0, "#7d8593"], [0.12, "#e7ebf2"], [0.22, "#8b93a1"], [0.38, "#c9cfd9"], [0.5, "#6b7381"], [0.63, "#dfe4ec"], [0.78, "#7b8391"], [0.9, "#cdd3dc"], [1, "#7d8593"]];
  for (const [o, c] of st) cg.addColorStop(o, c); return cg; }
function drawRing(q, rot) { q.save();
  q.beginPath(); q.arc(CX, CY, RO, 0, TAU); teethPath(q, CX, CY, Z, RP, rot + Math.PI / Z * 0, true); q.fillStyle = steel(q, CX, CY, rot); q.fill("evenodd");
  q.lineWidth = 2; q.strokeStyle = "rgba(255,255,255,0.35)"; q.beginPath(); q.arc(CX, CY, RO - 1, 0, TAU); q.stroke();
  q.strokeStyle = "rgba(0,0,0,0.5)"; q.lineWidth = 3; q.beginPath(); q.arc(CX, CY, RO - 14, 0, TAU); q.stroke();
  q.strokeStyle = "rgba(255,255,255,0.18)"; q.lineWidth = 1.5; q.beginPath(); q.arc(CX, CY, RO - 16, 0, TAU); q.stroke();
  q.beginPath(); teethPath(q, CX, CY, Z, RP, rot, true); q.strokeStyle = "rgba(20,24,32,0.7)"; q.lineWidth = 2; q.stroke();
  // bolt heads round the rim
  for (let k = 0; k < 24; k++) { const a = rot + (k + 0.5) / 24 * TAU, X = CX + (RO - 8 + 0) * Math.cos(a) * 0 + (RWALL + 15) * Math.cos(a), Y = CY + (RWALL + 15) * Math.sin(a);
    const gr = q.createRadialGradient(X - 2, Y - 2, 0.5, X, Y, 5.5); gr.addColorStop(0, "#ffffff"); gr.addColorStop(0.5, "#a7afbc"); gr.addColorStop(1, "#3c424d"); q.fillStyle = gr; q.beginPath(); q.arc(X, Y, 5, 0, TAU); q.fill(); }
  q.restore(); }
function brass(q, cx, cy, rot) { const cg = q.createConicGradient(rot, cx, cy); const st = [[0, "#8a5a16"], [0.1, "#ffd77a"], [0.22, "#b67a22"], [0.36, "#f2c15a"], [0.5, "#7d5114"], [0.64, "#ffe08e"], [0.78, "#a86f1d"], [0.9, "#f0bd52"], [1, "#8a5a16"]];
  for (const [o, c] of st) cg.addColorStop(o, c); return cg; }
function drawGear(q, cx, cy, n, rc, psi, glow, heat = 0) { q.save();
  q.beginPath(); teethPath(q, cx, cy, n, rc, psi, false); q.fillStyle = brass(q, cx, cy, psi * 0.15 + 1.1); q.fill();
  q.strokeStyle = "rgba(60,30,0,0.75)"; q.lineWidth = 2; q.stroke();
  if (heat > 0) { q.fillStyle = `rgba(255,70,25,${0.42 * heat})`; q.fill(); }        // strain: the brass runs hot before it gives
  if (glow > 0) { q.globalCompositeOperation = "lighter"; q.strokeStyle = `rgba(255,214,120,${0.9 * glow})`; q.lineWidth = 3 + 10 * glow; q.stroke(); q.globalCompositeOperation = "source-over"; }
  // face: a recessed web with lightening holes (when it is big enough), a raised rim and a hub
  const rr = rc - 1.35 * M;
  if (rr > 40) { q.strokeStyle = "rgba(70,40,5,0.65)"; q.lineWidth = 3; q.beginPath(); q.arc(cx, cy, rr, 0, TAU); q.stroke(); q.strokeStyle = "rgba(255,235,170,0.35)"; q.lineWidth = 1.5; q.beginPath(); q.arc(cx, cy, rr - 3, 0, TAU); q.stroke(); }
  if (rc > 110) { const nh = rc > 260 ? 8 : 6, hr = Math.min(0.17 * rc, 70);
    for (let k = 0; k < nh; k++) { const a = psi + (k + 0.5) / nh * TAU, X = cx + 0.58 * rc * Math.cos(a), Y = cy + 0.58 * rc * Math.sin(a);
      const gr = q.createRadialGradient(X, Y - hr * 0.3, hr * 0.2, X, Y, hr); gr.addColorStop(0, "#0b0e15"); gr.addColorStop(1, "#05070b"); q.fillStyle = gr; q.beginPath(); q.arc(X, Y, hr, 0, TAU); q.fill();
      q.strokeStyle = "rgba(255,226,150,0.55)"; q.lineWidth = 2; q.stroke(); q.strokeStyle = "rgba(60,32,4,0.8)"; q.lineWidth = 1; q.beginPath(); q.arc(X, Y, hr + 2, 0, TAU); q.stroke(); } }
  const hb = Math.max(20, Math.min(0.2 * rc, 92));
  const hg = q.createRadialGradient(cx - hb * 0.3, cy - hb * 0.3, 2, cx, cy, hb); hg.addColorStop(0, "#3a3f4b"); hg.addColorStop(1, "#11141b"); q.fillStyle = hg; q.beginPath(); q.arc(cx, cy, hb, 0, TAU); q.fill();
  q.strokeStyle = "rgba(255,226,150,0.8)"; q.lineWidth = 2; q.stroke();
  if (mark && !THUMB) { q.save(); q.translate(cx, cy); q.rotate(psi); const s = hb * 1.25; q.globalAlpha = 0.95; q.drawImage(mark, -s / 2, -s / 2, s, s); q.restore(); }
  q.restore(); }

// ---------------------------------------------------------------- HUD
function text(q, s, x, y, size, color, align = "left", font = "Archivo", weight = 800, alpha = 1) { q.save(); q.globalAlpha = alpha; q.font = `${weight} ${size}px "${font}"`; q.textAlign = align; q.textBaseline = "alphabetic"; q.fillStyle = color; q.fillText(s, x, y); q.restore(); }

// ---------------------------------------------------------------- one full run first: when the gear cracks
const THUMB = location.search.includes("thumb");   // clean stills for the thumbnails: no title, HUD, watermark or logo
let CRACK, FINAL_N, FULL_N = 0, FULL_T = 1e9; const DBL = [];
{ const T = createSim(); while (T.crack < 0 && T.t < 120) T.stepOnce();
  CRACK = T.crack; FINAL_N = T.n; for (const e of T.ev) { if (e.k === "double") DBL.push(e); if (e.k === "full") { FULL_N = e.n; FULL_T = e.t; } }
  window.DURATION = Math.ceil((CRACK + FINALE) * 10) / 10; window.CRACK = CRACK; window.FINAL_N = FINAL_N; }

// ---------------------------------------------------------------- the crack: jagged lines from the teeth to the hub, then shards
const KS = 7, CR = hsh(4242), TH0 = []; for (let j = 0; j < KS; j++) TH0.push((j + 0.5 + 0.55 * (CR() - 0.5)) * TAU / KS);
const CRL = TH0.map((th) => { const pts = [], n = 8; let a = th; for (let m = 0; m <= n; m++) { pts.push([1 - m / n, a]); a += (CR() - 0.5) * 0.16; } return { pts, delay: CR() * 0.45, v: 230 + 260 * CR(), w: (CR() - 0.5) * 7 }; });
const HUBV = { v: 60, w: (CR() - 0.5) * 2 };
// polar (u: 0 = hub edge … 1 = past the tooth tips, a: angle on the gear) → page
const crackXY = (cx, cy, rc, hb, psi, u, a) => { const r = hb * 0.95 + u * (rc + M + 8 - hb * 0.95); return [cx + r * Math.cos(psi + a), cy + r * Math.sin(psi + a)]; };

// ---------------------------------------------------------------- the film
let S = null, evI = 0;
const recent = [];                     // crush / spawn / tooth / double events of the last ~1 s, for the effects
function reset() { S = createSim(); evI = 0; recent.length = 0; }
reset();
let crackPose = null;                  // the gear at the moment it cracked (it stops rolling then)

window.render = (t) => {
  if (t < S.t - 1e-6) reset();
  S.advance(Math.min(t, CRACK + FINALE));
  for (; evI < S.ev.length; evI++) { const e = S.ev[evI]; if (e.k === "crush" || e.k === "spawn" || e.k === "tooth" || e.k === "double" || e.k === "crack") recent.push(e); }
  while (recent.length && recent[0].t < t - 1.25) recent.shift();
  const fc = t - CRACK;                                 // > 0: after the crack
  if (fc > 0 && !crackPose) crackPose = { cx: S.cx, cy: S.cy, rc: S.rc, psi: S.psi, z: S.z };
  if (fc <= 0) crackPose = null;
  const strain = clamp((t - (CRACK - 2.6)) / 2.6);       // the last seconds before it gives: heat, tremble, cracks
  const cz = 1;
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = "source-over";
  g.fillStyle = "#030407"; g.fillRect(0, 0, W, H);
  // shake (the strain trembles; the crack kicks)
  let shx = 0, shy = 0; if (fc > 0 && fc < 0.7) { const a = (1 - fc / 0.7) ** 2 * 16; shx = Math.sin(fc * 93) * a; shy = Math.cos(fc * 71) * a; } else if (fc <= 0 && (strain > 0 || S.press > 0)) { const a = Math.max(strain ** 2 * 2.6, S.press * 1.6); shx = Math.sin(t * 157) * a; shy = Math.cos(t * 131) * a; }
  g.setTransform(1, 0, 0, 1, shx, shy);
  g.drawImage(bg, 0, 0);
  // marbles
  const NOW = S.t;
  for (let i = 0; i < S.n; i++) { const r = S.rad[i], age = NOW - S.born[i], k = age < 0.16 ? back(age / 0.16) : 1, rr = r * k * 1.02; if (rr <= 0.2) continue;
    g.drawImage(sprite[S.col[i]], S.x[i] - rr, S.y[i] - rr, 2 * rr, 2 * rr); }
  // under tension: each marble pressed into its neighbours glows hot in proportion to how far they overlap
  if (S.n > 1200) { g.globalCompositeOperation = "lighter";
    for (let i = 0; i < S.n; i++) { const q = clamp((S.pres[i] - 2.5) / 18); if (q <= 0.02) continue; const hr = S.rad[i] * (1.3 + 0.7 * q);
      g.globalAlpha = 0.38 * q; g.drawImage(hotSpr, S.x[i] - hr, S.y[i] - hr, 2 * hr, 2 * hr); }
    g.globalAlpha = 1; g.globalCompositeOperation = "source-over"; }
  // while there are only a few, each marble gets a soft halo in its own colour so it reads on a phone
  if (S.n < 64) { const ha = 0.55 * clamp((64 - S.n) / 48); g.globalCompositeOperation = "lighter"; g.globalAlpha = ha;
    for (let i = 0; i < S.n; i++) { const hr = S.rad[i] * 5; g.drawImage(tint[S.col[i]], S.x[i] - hr, S.y[i] - hr, 2 * hr, 2 * hr); }
    g.globalAlpha = 1; g.globalCompositeOperation = "source-over"; }
  // gear (whole, before the crack)
  const gz = S.z; let toothGlow = 0; for (let i = recent.length - 1; i >= 0; i--) { const e = recent[i]; if (e.k === "tooth") { toothGlow = Math.max(toothGlow, 1 - (t - e.t) / 0.35); break; } }
  const hbOf = (rc) => Math.max(20, Math.min(0.2 * rc, 92));
  if (fc <= 0) { drawGear(g, S.cx, S.cy, gz, S.rc, S.psi, clamp(toothGlow), Math.max(strain * strain, 0.75 * S.press));
    if (strain > 0) { // cracks run in from the teeth toward the hub
      const hb = hbOf(S.rc); g.save(); g.lineJoin = "round"; g.lineCap = "round";
      for (const c of CRL) { const f = clamp((strain - 0.35 - c.delay * 0.8) / 0.45); if (f <= 0) continue; const m = Math.max(1, Math.round(f * (c.pts.length - 1)));
        g.beginPath(); for (let q = 0; q <= m; q++) { const [X, Y] = crackXY(S.cx, S.cy, S.rc, hb, S.psi, c.pts[q][0], c.pts[q][1]); if (q) g.lineTo(X, Y); else g.moveTo(X, Y); }
        g.strokeStyle = "rgba(25,8,0,0.95)"; g.lineWidth = 4; g.stroke(); g.globalCompositeOperation = "lighter"; g.strokeStyle = `rgba(255,120,40,${0.5 + 0.5 * f})`; g.lineWidth = 1.6; g.stroke(); g.globalCompositeOperation = "source-over"; }
      g.restore(); } }
  drawRing(g, 0);
  // the shards: each piece of the gear flies out, turning, and falls
  if (fc > 0 && crackPose) { const { cx, cy, rc, psi, z } = crackPose, hb = hbOf(rc), G = 1700;
    for (let j = 0; j <= KS; j++) { g.save();
      let path = new Path2D(), mid, v, w;
      if (j < KS) { const A = CRL[j], B = CRL[(j + 1) % KS], wrap = j + 1 === KS ? TAU : 0;
        for (const [u, a] of A.pts) { const [X, Y] = crackXY(cx, cy, rc, hb, psi, u, a); path.lineTo(X, Y); }
        for (let q = B.pts.length - 1; q >= 0; q--) { const [X, Y] = crackXY(cx, cy, rc, hb, psi, B.pts[q][0], B.pts[q][1] + wrap); path.lineTo(X, Y); }
        path.arc(cx, cy, rc + M + 40, psi + B.pts[0][1] + wrap, psi + A.pts[0][1], true); path.closePath();
        mid = psi + (TH0[j] + TH0[(j + 1) % KS] + wrap) / 2; v = A.v; w = A.w; }
      else { for (const c of CRL) { const [X, Y] = crackXY(cx, cy, rc, hb, psi, c.pts[c.pts.length - 1][0], c.pts[c.pts.length - 1][1]); path.lineTo(X, Y); } path.closePath(); mid = -Math.PI / 2; v = HUBV.v; w = HUBV.w; }
      const ox = cx + (j < KS ? 0.62 * rc : 0) * Math.cos(mid), oy = cy + (j < KS ? 0.62 * rc : 0) * Math.sin(mid);
      const dx = Math.cos(mid) * v * fc, dy = (Math.sin(mid) * v - 260) * fc + 0.5 * G * fc * fc;
      g.translate(ox + dx, oy + dy); g.rotate(w * fc); g.translate(-ox, -oy);
      g.clip(path); drawGear(g, cx, cy, z, rc, psi, 0, clamp(1 - fc / 1.5)); g.restore();
      g.save(); g.translate(ox + dx, oy + dy); g.rotate(w * fc); g.translate(-ox, -oy); g.strokeStyle = "rgba(40,18,0,0.9)"; g.lineWidth = 2; g.stroke(path); g.restore(); } }
  // effects (additive): crush bursts, the two new marbles flying out of each one, ×2 pops, the crack burst
  g.globalCompositeOperation = "lighter";
  for (const e of recent) { const a = t - e.t; if (a < 0) continue;
    if (e.k === "crush" && a < 0.55) { const R = hsh(e.id + 7), u = a / 0.55, c = e.c, rs = e.r || 8.5;
      const fl = (1 - u) ** 2; g.globalAlpha = 0.9 * fl; const fs = rs * (2.5 + 5 * u); g.drawImage(tint[c], e.x - fs, e.y - fs, 2 * fs, 2 * fs);
      g.globalAlpha = 0.85 * (1 - u); g.fillStyle = COLS[c];
      for (let s = 0; s < 7; s++) { const an = R() * TAU, sp = (140 + 260 * R()) * (rs / 8.5), d = sp * (a - 0.6 * a * a), sz = rs * (0.35 + 0.35 * R()) * (1 - u * 0.6), X = e.x + Math.cos(an) * d, Y = e.y + Math.sin(an) * d + 300 * a * a;
        g.beginPath(); g.moveTo(X + Math.cos(an) * sz, Y + Math.sin(an) * sz); g.lineTo(X + Math.cos(an + 2.3) * sz * 0.7, Y + Math.sin(an + 2.3) * sz * 0.7); g.lineTo(X + Math.cos(an - 2.2) * sz * 0.6, Y + Math.sin(an - 2.2) * sz * 0.6); g.fill(); }
      g.globalAlpha = 1 - u; g.fillStyle = "#fff6d8"; for (let s = 0; s < 4; s++) { const an = R() * TAU, d = (220 + 300 * R()) * a, X = e.x + Math.cos(an) * d, Y = e.y + Math.sin(an) * d; g.fillRect(X - 1.2, Y - 1.2, 2.4, 2.4); } }
    else if (e.k === "spawn" && a < 0.35) { const u = a / 0.35, rs = (e.r || 8.5) * (1.4 + 2.6 * u); g.globalAlpha = 0.6 * (1 - u); g.drawImage(tint[e.c], e.x - rs, e.y - rs, 2 * rs, 2 * rs);
      if (S.n < 400 && e.fx !== undefined) { const gr = g.createLinearGradient(e.fx, e.fy, DOTX, DOTY); gr.addColorStop(0, "rgba(255,255,255,0)"); gr.addColorStop(1, COLS[e.c]);
        g.globalAlpha = 0.55 * (1 - u); g.strokeStyle = gr; g.lineWidth = 2.4; g.beginPath(); g.moveTo(e.fx, e.fy); g.lineTo(DOTX, DOTY); g.stroke(); } }
    else if (e.k === "crack" && a < 1.2) { const R = hsh(991), u = a / 1.2;
      g.globalAlpha = 0.8 * (1 - u) ** 2; const fs = 140 + 500 * u; g.drawImage(glowSpr, crackPose ? crackPose.cx - fs : e.x - fs, (crackPose ? crackPose.cy : e.y) - fs, 2 * fs, 2 * fs);
      for (let s = 0; s < 90; s++) { const an = R() * TAU, sp = 300 + 900 * R(), d = sp * (a - 0.45 * a * a), X = (crackPose ? crackPose.cx : e.x) + Math.cos(an) * d * (crackPose ? 1 : 1), Y = (crackPose ? crackPose.cy : e.y) + Math.sin(an) * d + 600 * a * a;
        g.globalAlpha = (1 - u) * (0.5 + 0.5 * R()); g.fillStyle = s % 3 ? "#ffc861" : "#fff2cf"; const sz = 1.5 + 2.5 * R(); g.fillRect(X - sz, Y - sz, 2 * sz, 2 * sz); } } }
  g.globalAlpha = 1; g.globalCompositeOperation = "source-over";
  // the dot every new marble is born at (above the @orbi.films name): pulses on each birth
  { let pu = 0; for (let i = recent.length - 1; i >= 0; i--) { const e = recent[i]; if (e.k === "spawn") { pu = Math.max(pu, clamp(1 - (t - e.t) / 0.3)); if (t - e.t > 0.3) break; } }
    const dim = fc > 0 ? clamp(1 - fc / 1.5) * 0.6 + 0.25 : 1, gs = 22 + 30 * pu;
    g.globalCompositeOperation = "lighter"; g.globalAlpha = (0.35 + 0.6 * pu) * dim; g.drawImage(glowSpr, DOTX - gs, DOTY - gs, 2 * gs, 2 * gs); g.globalCompositeOperation = "source-over";
    g.globalAlpha = dim; g.strokeStyle = "rgba(255,226,150,0.9)"; g.lineWidth = 2; g.beginPath(); g.arc(DOTX, DOTY, 9 + 3 * pu, 0, TAU); g.stroke();
    g.fillStyle = "#fff6d8"; g.beginPath(); g.arc(DOTX, DOTY, 3.2 + 1.5 * pu, 0, TAU); g.fill(); g.globalAlpha = 1; }
  // ×2: the first doublings get a big pop at the marble that made them
  if (!THUMB) for (const e of recent) if (e.k === "double" && e.d <= 6) { const a = t - e.t; if (a < 0 || a > 1.15) continue; const u = a / 1.15, k = back(clamp(a / 0.3));
    g.save(); g.translate(DOTX, DOTY - 62 - 40 * out3(u)); g.scale(k * 2, k * 2); g.shadowColor = "rgba(255,176,32,0.9)"; g.shadowBlur = 16; text(g, `×2 = ${e.n}`, 0, 0, 40, "#ffd25a", "center", "Archivo", 900, 1 - u * u * u); g.restore(); }
  g.setTransform(1, 0, 0, 1, 0, 0);
  // the crack: a hot white flash
  if (fc > 0 && fc < 0.6) { const fl = g.createRadialGradient(W / 2, H / 2, 60, W / 2, H / 2, 900); fl.addColorStop(0, `rgba(255,236,200,${0.55 * (1 - fc / 0.6)})`); fl.addColorStop(1, "rgba(255,236,200,0)"); g.fillStyle = fl; g.fillRect(0, 0, W, H); }
  g.drawImage(vig, 0, 0);
  const st = { t, n: S.n, crushed: S.crushed, z: S.z, hash: S.hash() };
  if (THUMB) { window.STATE = st; return; }
  // watermark in the middle of the frame (owner: "@orbi.films as name in between")
  text(g, "@orbi.films", W / 2, H / 2 + 14, 34, "#ffffff", "center", "JB", 600, fc > 0 ? 0.5 : 0.32);
  // ---------------- title (top)
  const q1 = fc > 0.7 ? clamp((fc - 0.7) / 0.45) : 0;
  text(g, "1 marble.", CX, 205, 72, "#ffffff", "center", "Archivo", 800, 1 - q1);
  text(g, "Every crush makes 2.", CX, 290, 72, "#ffb020", "center", "Archivo", 800, 1 - q1);
  const qf = clamp((t - FULL_T) / 0.4);
  text(g, "How many until the gear cracks?", CX, 355, 40, "#aeb8c8", "center", "Archivo", 600, (1 - q1) * (1 - qf));
  if (qf > 0) text(g, "The ring is full. They keep squeezing in…", CX, 355, 40, "#ff8a5a", "center", "Archivo", 700, (1 - q1) * qf);
  if (q1 > 0) { const k = back(q1); g.save(); g.translate(CX, 270); g.scale(k, k); g.shadowColor = "rgba(255,80,30,0.8)"; g.shadowBlur = 30; text(g, "IT CRACKED", 0, 0, 118, "#ff6a3d", "center", "Archivo", 900, q1); g.restore();
    text(g, `1 marble → ${fmt(FINAL_N)} marbles`, CX, 350, 44, "#ffffff", "center", "Archivo", 700, clamp((fc - 1.3) / 0.5));
    text(g, `${DBL.length} doublings · ${(FINAL_N / FULL_N).toFixed(0)}× what filled the ring (${fmt(FULL_N)})`, CX, 405, 32, "#aeb8c8", "center", "JB", 600, clamp((fc - 1.8) / 0.5)); }
  // ---------------- HUD (bottom)
  const y0 = 1556;
  text(g, "MARBLES", 90, y0, 28, "#8d98aa", "left", "JB", 600);
  let dl = null; for (const e of recent) if (e.k === "double" && t - e.t < 0.6 && t >= e.t) dl = e;
  const mk = dl ? 1 + 0.28 * Math.sin(Math.PI * clamp((t - dl.t) / 0.45)) : 1;
  g.save(); g.translate(90, y0 + 92); g.scale(mk, mk); g.shadowColor = "rgba(255,176,32,0.7)"; g.shadowBlur = dl ? 30 : 12; text(g, fmt(S.n), 0, 0, 104, "#ffb020", "left", "Archivo", 900); g.restore();
  text(g, `crushed ${fmt(S.crushed)}`, 90, y0 + 138, 30, "#8d98aa", "left", "JB", 600);
  text(g, "GEAR", W - 90, y0, 28, "#8d98aa", "right", "JB", 600);
  const zc = fc > 0 ? "#ff6a3d" : toothGlow > 0 ? "#ffd25a" : "#ffffff";
  g.font = '700 38px "Archivo"'; const wt = g.measureText(" teeth").width;
  text(g, fc > 0 ? "cracked" : " teeth", W - 90, y0 + 92, 38, "#8d98aa", "right", "Archivo", 700); if (fc <= 0) text(g, `${gz}`, W - 90 - wt, y0 + 92, 84, zc, "right", "Archivo", 900);
  else text(g, `${gz}`, W - 90 - g.measureText("cracked").width - 12, y0 + 92, 84, zc, "right", "Archivo", 900);
  window.STATE = st;
};
window.ready = true;
