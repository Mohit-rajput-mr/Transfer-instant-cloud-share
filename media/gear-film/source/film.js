// GEAR vs MARBLES — the picture. Draws the deterministic sim (sim.js) frame by frame on a 2-D canvas; render(t) only ever
// steps the sim forward, so a render chunk that starts mid-film first runs the physics up to its first frame.
import { createSim, P, M } from "./sim.js";
const TH = (await (await fetch("thresholds.json")).json()).TH;
const cv = document.getElementById("c"), g = cv.getContext("2d");
const W = 1080, H = 1920, CX = P.CX, CY = P.CY, Z = P.Z, RP = P.RP, TAU = Math.PI * 2;
const RIN = RP - M, RWALL = RP + 1.25 * M, RO = RWALL + 30;
const FINALE = 6.2;                                  // seconds after the lock: the fit, one turn together, the answer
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
const tint = COLS.map((c) => { const s = document.createElement("canvas"); s.width = s.height = 128; const q = s.getContext("2d"); q.drawImage(glowSpr, 0, 0); q.globalCompositeOperation = "source-in"; q.fillStyle = c; q.fillRect(0, 0, 128, 128); return s; });

// ---------------------------------------------------------------- the set: background, the steel ring (static parts cached)
const bg = (() => { const s = document.createElement("canvas"); s.width = W; s.height = H; const q = s.getContext("2d");
  const gr = q.createRadialGradient(CX, CY, 80, CX, CY, 1250); gr.addColorStop(0, "#161b26"); gr.addColorStop(0.5, "#0b0e15"); gr.addColorStop(1, "#030407"); q.fillStyle = gr; q.fillRect(0, 0, W, H);
  // a faint engineering grid behind the ring
  q.strokeStyle = "rgba(140,170,220,0.05)"; q.lineWidth = 1; for (let x = 0; x <= W; x += 40) { q.beginPath(); q.moveTo(x + 0.5, 0); q.lineTo(x + 0.5, H); q.stroke(); } for (let y = 0; y <= H; y += 40) { q.beginPath(); q.moveTo(0, y + 0.5); q.lineTo(W, y + 0.5); q.stroke(); }
  const v = q.createRadialGradient(CX, CY, 500, CX, CY, 1150); v.addColorStop(0, "rgba(0,0,0,0)"); v.addColorStop(1, "rgba(0,0,0,0.75)"); q.fillStyle = v; q.fillRect(0, 0, W, H);
  // the chamber inside the ring is darker
  const ch = q.createRadialGradient(CX, CY - 120, 40, CX, CY, RWALL); ch.addColorStop(0, "#0d1119"); ch.addColorStop(1, "#05070b"); q.fillStyle = ch; q.beginPath(); q.arc(CX, CY, RWALL + 2, 0, TAU); q.fill();
  return s; })();
// a gear outline: internal (teeth pointing in) or external (teeth pointing out); tooth discs of the sim drawn as rounded trapezoids
function teethPath(q, cx, cy, n, rPitch, rot, internal) { const a = TAU / n;
  const rRoot = internal ? RP + 1.25 * M : rPitch - 1.05 * M, rTip = internal ? rPitch - 0.86 * M : rPitch + 0.86 * M;
  const hwRoot = (internal ? 0.64 : 0.62) * M, hwTip = 0.36 * M;
  for (let k = 0; k <= n; k++) { const ak = rot + k * a;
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
function drawGear(q, cx, cy, n, rc, psi, glow) { q.save();
  q.beginPath(); teethPath(q, cx, cy, n, rc, psi, false); q.fillStyle = brass(q, cx, cy, psi * 0.15 + 1.1); q.fill();
  q.strokeStyle = "rgba(60,30,0,0.75)"; q.lineWidth = 2; q.stroke();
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

// ---------------------------------------------------------------- the film
let S = null, evI = 0;
const recent = [];                     // crush / spawn / tooth events of the last ~0.6 s, for the effects
window.DURATION = null;
function reset() { S = createSim({ TH }); evI = 0; recent.length = 0; }
reset();
// how long: run the sim once to the lock (fast, no drawing), then start again from zero for the frames
{ const T = createSim({ TH }); while (T.lock < 0 && T.t < 120) T.stepOnce(); window.LOCK = T.lock; window.DURATION = Math.ceil((T.lock + FINALE) * 10) / 10; window.FINAL_N = T.crushed; }
const LOCK = window.LOCK;
const THUMB = location.search.includes("thumb");   // clean stills for the thumbnails: no title, HUD, watermark or logo
function rateAt(t) { let n = 0; for (let i = recent.length - 1; i >= 0; i--) { const e = recent[i]; if (e.t < t - 1) break; if (e.k === "crush") n++; } return n; }

window.render = (t) => {
  if (t < S.t - 1e-6) reset();
  S.advance(Math.min(t, LOCK + 1.0));
  for (; evI < S.ev.length; evI++) { const e = S.ev[evI]; if (e.k === "crush" || e.k === "spawn" || e.k === "tooth" || e.k === "lock") recent.push(e); }
  while (recent.length && recent[0].t < t - 1.05) recent.shift();
  const fin = t - LOCK;                               // > 0: after the perfect fit
  const turn = fin > 0 ? ease(clamp((fin - 0.6) / 2.8)) * TAU : 0;
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = "source-over";
  g.drawImage(bg, 0, 0);
  // shake on the lock
  const sh = fin > 0 && fin < 0.5 ? (1 - fin / 0.5) * 7 : 0; if (sh) g.translate(Math.sin(fin * 90) * sh, Math.cos(fin * 77) * sh);
  // marbles
  const NOW = S.t;
  for (let i = 0; i < S.n; i++) { const r = S.rad[i], age = NOW - S.born[i], k = age < 0.16 ? back(age / 0.16) : 1, rr = r * k * 1.02; if (rr <= 0.2) continue;
    g.drawImage(sprite[S.col[i]], S.x[i] - rr, S.y[i] - rr, 2 * rr, 2 * rr); }
  // gear
  const gz = S.z, prevZ = gz - 1; let toothGlow = 0; for (let i = recent.length - 1; i >= 0; i--) { const e = recent[i]; if (e.k === "tooth") { toothGlow = Math.max(toothGlow, 1 - (t - e.t) / 0.35); break; } }
  const gcx = fin > 0 ? CX : S.cx, gcy = fin > 0 ? CY : S.cy;
  drawGear(g, gcx, gcy, gz, S.rc, S.psi + turn, clamp(toothGlow) + (fin > 0 ? clamp(1 - fin / 1.2) : 0));
  drawRing(g, turn);
  // effects (additive): crush bursts, spawn sparkles
  g.globalCompositeOperation = "lighter";
  for (const e of recent) { const a = t - e.t; if (a < 0) continue;
    if (e.k === "crush" && a < 0.55) { const R = hsh(e.id + 7), u = a / 0.55, c = e.c, rs = e.r || 8.5;
      const fl = (1 - u) ** 2; g.globalAlpha = 0.9 * fl; const fs = rs * (2.5 + 5 * u); g.drawImage(tint[c], e.x - fs, e.y - fs, 2 * fs, 2 * fs);
      g.globalAlpha = 0.85 * (1 - u); g.fillStyle = COLS[c];
      for (let s = 0; s < 7; s++) { const an = R() * TAU, sp = (140 + 260 * R()) * (rs / 8.5), d = sp * (a - 0.6 * a * a), sz = rs * (0.35 + 0.35 * R()) * (1 - u * 0.6), X = e.x + Math.cos(an) * d, Y = e.y + Math.sin(an) * d + 300 * a * a;
        g.beginPath(); g.moveTo(X + Math.cos(an) * sz, Y + Math.sin(an) * sz); g.lineTo(X + Math.cos(an + 2.3) * sz * 0.7, Y + Math.sin(an + 2.3) * sz * 0.7); g.lineTo(X + Math.cos(an - 2.2) * sz * 0.6, Y + Math.sin(an - 2.2) * sz * 0.6); g.fill(); }
      g.globalAlpha = 1 - u; g.fillStyle = "#fff6d8"; for (let s = 0; s < 4; s++) { const an = R() * TAU, d = (220 + 300 * R()) * a, X = e.x + Math.cos(an) * d, Y = e.y + Math.sin(an) * d; g.fillRect(X - 1.2, Y - 1.2, 2.4, 2.4); } }
    else if (e.k === "spawn" && a < 0.3) { const u = a / 0.3, rs = (e.r || 8.5) * (1.4 + 2.2 * u); g.globalAlpha = 0.55 * (1 - u); g.drawImage(tint[e.c], e.x - rs, e.y - rs, 2 * rs, 2 * rs); } }
  g.globalAlpha = 1; g.globalCompositeOperation = "source-over";
  if (sh) g.setTransform(1, 0, 0, 1, 0, 0);
  // the lock: a white flash, then a shine running round the teeth while both turn as one
  if (fin > 0) { if (fin < 0.5) { const fl = g.createRadialGradient(CX, CY, 50, CX, CY, RO + 120); fl.addColorStop(0, `rgba(255,246,220,${0.38 * (1 - fin / 0.5)})`); fl.addColorStop(1, "rgba(255,246,220,0)"); g.fillStyle = fl; g.fillRect(0, 0, W, H); }
    const sw = clamp((fin - 0.6) / 2.8); if (sw > 0 && sw < 1) { g.save(); g.globalCompositeOperation = "lighter"; const a0 = -Math.PI / 2 + sw * TAU * 1.0;
      const cg = g.createConicGradient(a0 - 0.5, CX, CY); cg.addColorStop(0, "rgba(255,240,200,0)"); cg.addColorStop(0.07, "rgba(255,240,200,0.55)"); cg.addColorStop(0.14, "rgba(255,240,200,0)"); cg.addColorStop(1, "rgba(255,240,200,0)");
      g.fillStyle = cg; g.beginPath(); g.arc(CX, CY, RO, 0, TAU); g.arc(CX, CY, RP - 2 * M, 0, TAU, true); g.fill(); g.restore(); } }
  if (THUMB) { window.STATE = { t, n: S.n, crushed: S.crushed, z: S.z }; return; }
  // watermark in the middle (owner: "@orbi.films as name in between")
  text(g, "@orbi.films", CX, CY + (fin > 0 ? 150 : 14), 34, "#ffffff", "center", "JB", 600, fin > 0 ? 0.55 : 0.32);
  // ---------------- title (top)
  const q1 = fin > 1.1 ? clamp((fin - 1.1) / 0.5) : 0;
  text(g, "Every crushed marble", CX, 250, 66, "#ffffff", "center", "Archivo", 800, 1 - q1);
  text(g, "grows the gear.", CX, 330, 66, "#ffb020", "center", "Archivo", 800, 1 - q1);
  text(g, "Will it fill the ring?", CX, 395, 40, "#aeb8c8", "center", "Archivo", 600, 1 - q1);
  if (q1 > 0) { const k = back(q1); g.save(); g.translate(CX, 330); g.scale(k, k); text(g, "PERFECT FIT", 0, 0, 104, "#ffd25a", "center", "Archivo", 900, q1); g.restore();
    text(g, `${Z} / ${Z} teeth · it fills the ring`, CX, 400, 40, "#ffffff", "center", "Archivo", 600, clamp((fin - 1.5) / 0.5)); }
  // ---------------- HUD (bottom)
  const y0 = CY + RO + 92;
  text(g, "GEAR", 90, y0, 28, "#8d98aa", "left", "JB", 600);
  const zc = gz >= Z ? "#ffd25a" : "#ffffff";
  text(g, `${gz}`, 90, y0 + 78, 84, zc, "left", "Archivo", 900);
  g.font = '900 84px "Archivo"'; const wz = g.measureText(`${gz}`).width; text(g, ` / ${Z} teeth`, 90 + wz, y0 + 78, 38, "#8d98aa", "left", "Archivo", 700);
  text(g, "CRUSHED", W - 90, y0, 28, "#8d98aa", "right", "JB", 600);
  const pulse = clamp(rateAt(NOW) / 900);
  // milestones (100 / 1,000 / 10,000 crushed): the counter jumps and a badge pops (the sound plays a sparkle)
  let ms = null; for (const e of recent) if (e.k === "crush" && (e.n === 100 || e.n === 1000 || e.n === 10000) && t - e.t < 0.9) ms = e;
  const mk = ms ? 1 + 0.22 * Math.sin(Math.PI * clamp((t - ms.t) / 0.45)) : 1;
  if (ms) { const u = clamp((t - ms.t) / 0.9); text(g, `${fmt(ms.n)} crushed!`, W - 90, y0 - 44 - 20 * out3(u), 34, "#ffd25a", "right", "Archivo", 800, 1 - u * u); }
  g.save(); g.shadowColor = `rgba(255,176,32,${0.35 + 0.5 * pulse})`; g.shadowBlur = 18 + 30 * pulse; g.translate(W - 90, y0 + 50); g.scale(mk, mk); text(g, fmt(S.crushed), 0, 28, 84, "#ffb020", "right", "Archivo", 900); g.restore();
  const rate = rateAt(NOW); text(g, rate > 0 && fin <= 0 ? `+${fmt(rate)} / s` : " ", W - 90, y0 + 122, 30, "#c9a24a", "right", "JB", 600);
  text(g, `marbles in the ring  ${fmt(S.n)}`, 90, y0 + 122, 30, "#8d98aa", "left", "JB", 600);
  // the tooth pips: one per ring tooth, gold as the gear gains it
  const py = y0 + 176, pw = (W - 180) / Z;
  for (let k = 0; k < Z; k++) { const on = k < gz, X = 90 + k * pw; let gl = 0; if (on && k === gz - 1) gl = clamp(toothGlow);
    g.fillStyle = on ? (gz >= Z ? "#ffd25a" : "#f2b84b") : "rgba(140,155,180,0.22)"; g.fillRect(X + 1.5, py - (on ? 26 + 10 * gl : 18), pw - 3, on ? 26 + 10 * gl : 18); }
  window.STATE = { t, n: S.n, crushed: S.crushed, z: S.z, hash: S.hash() };
};
window.ready = true;
