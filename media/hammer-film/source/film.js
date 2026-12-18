// hammer-film: a steel hammer hangs from the top of the tank and swings over a curved floor, slamming flush onto a wedge at each
// end; every ball it hits splits in two (once per swing, no limit). From swing-film v2's picture:
// swing-film v2: the paddle (owner's second reference) — from the overflow-film v4 picture. EVERY HIT SPLITS A BALL — the picture. A closed steel tank; a flat steel bar hangs from a block at
// the top with a concrete wedge on its end (owner 2026-12-17: "a cement break in front of the bar, in that shape; when a ball
// comes in there it breaks into two, until it overlaps 3 times; once done, the entire structure is finished, including the
// circle"). Draws the deterministic sim (sim.js) frame by frame; render(t) only steps the sim forward. When the tank is full and
// when it breaks is worked out once, at load, from a full run.
import { createSim, P, PADDLE } from "./sim.js";
import { CFG } from "./cfg.js";
const cv = document.getElementById("c"), g = cv.getContext("2d");
const W = 1080, H = 1920, CX = P.CX, CY = P.CY, R = P.R, TW = P.TW, TAU = Math.PI * 2;
const FINALE = 7;                                   // seconds after the break: the pieces fall, the balls pour down, the answer
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), out3 = (u) => 1 - (1 - u) ** 3;
const back = (u) => { const s = 1.9; u = clamp(u); return 1 + (s + 1) * (u - 1) ** 3 + s * (u - 1) ** 2; };
const fmt = (n) => Math.round(n).toLocaleString("en-US");
const hsh = (n) => { let a = (n * 2654435761) >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
await Promise.all([document.fonts.load('800 60px "Archivo"'), document.fonts.load('600 30px "JB"')]);
const THUMB = location.search.includes("thumb");
const SIMOPT = { MODE: "hammer" };

// ---------------------------------------------------------------- balls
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

// ---------------------------------------------------------------- the set
const S0 = createSim(SIMOPT), GEO = S0.geo, PL = GEO.PL, PA = GEO.PA, PR = GEO.PR, FLOOR = P.FLOOR, WH = GEO.WH;
function steelGrad(q, cx, cy, r0, r1) { const gr = q.createRadialGradient(cx, cy, r0, cx, cy, r1); gr.addColorStop(0, "#5d6572"); gr.addColorStop(0.18, "#e7ebf2"); gr.addColorStop(0.45, "#9aa3b2"); gr.addColorStop(0.75, "#cfd5df"); gr.addColorStop(1, "#4a515d"); return gr; }
const bg = (() => { const s = document.createElement("canvas"); s.width = W; s.height = H; const q = s.getContext("2d");
  const gr = q.createRadialGradient(CX, CY, 80, CX, CY, 1250); gr.addColorStop(0, "#161b26"); gr.addColorStop(0.5, "#0b0e15"); gr.addColorStop(1, "#030407"); q.fillStyle = gr; q.fillRect(0, 0, W, H);
  q.strokeStyle = "rgba(140,170,220,0.05)"; q.lineWidth = 1; for (let x = 0; x <= W; x += 40) { q.beginPath(); q.moveTo(x + 0.5, 0); q.lineTo(x + 0.5, H); q.stroke(); } for (let y = 0; y <= H; y += 40) { q.beginPath(); q.moveTo(0, y + 0.5); q.lineTo(W, y + 0.5); q.stroke(); }
  const v = q.createRadialGradient(CX, CY, 500, CX, CY, 1150); v.addColorStop(0, "rgba(0,0,0,0)"); v.addColorStop(1, "rgba(0,0,0,0.75)"); q.fillStyle = v; q.fillRect(0, 0, W, H);
  return s; })();
const tray = (() => { const s = document.createElement("canvas"); s.width = W; s.height = H; const q = s.getContext("2d");
  const tg = q.createRadialGradient(CX, CY - 120, 40, CX, CY, R); tg.addColorStop(0, "#151b28"); tg.addColorStop(1, "#0a0d14"); q.fillStyle = tg; q.beginPath(); q.arc(CX, CY, R + 2, 0, TAU); q.fill(); return s; })();
function floorLine(q, a) { if (a <= 0) return; q.save(); q.globalAlpha = a; const fg = q.createLinearGradient(0, FLOOR, 0, FLOOR + 40); fg.addColorStop(0, "#cfd5df"); fg.addColorStop(0.08, "#6b7380"); fg.addColorStop(1, "rgba(20,24,32,0)"); q.fillStyle = fg; q.fillRect(0, FLOOR, W, 40);
  for (const sg of [-1, 1]) { const fx = CX + sg * 170, y0 = CY + Math.sqrt((R + TW) ** 2 - 170 * 170) - 14; q.fillStyle = "#2a303a"; q.fillRect(fx - 26, y0, 52, FLOOR - y0); } q.restore(); }
// hammer: the curved floor (a block filling the tank under the arc round the pivot) and the two wedges
const HG = createSim(SIMOPT).p, HP0 = HG.P0, RFL = HG.RF, WGS = GEO.WG;
const DD = R - HG.HP, cE = (DD * DD + RFL * RFL - R * R) / (2 * DD * RFL), sE = Math.sqrt(1 - cE * cE);
const EP = (sg) => [HP0[0] + sg * RFL * sE, HP0[1] + RFL * cE];            // where the floor meets the wall
const angP = (pt) => Math.atan2(pt[1] - HP0[1], pt[0] - HP0[0]), angC = (pt) => Math.atan2(pt[1] - CY, pt[0] - CX);
function floorBlock(q) { const EL = EP(-1), ER = EP(1);
  q.save(); q.beginPath(); q.arc(HP0[0], HP0[1], RFL, angP(EL), angP(ER), true); q.arc(CX, CY, R + 1, angC(ER), angC(EL), false); q.closePath();
  const pg = q.createLinearGradient(0, EL[1], 0, CY + R); pg.addColorStop(0, "#3a414d"); pg.addColorStop(0.5, "#252b35"); pg.addColorStop(1, "#171b22"); q.fillStyle = pg; q.fill(); q.save(); q.clip();
  q.strokeStyle = "rgba(255,255,255,0.05)"; q.lineWidth = 2; for (let r = RFL + 16; r < RFL + 260; r += 16) { q.beginPath(); q.arc(HP0[0], HP0[1], r, 0.3, Math.PI - 0.3); q.stroke(); }
  q.font = '700 30px "JB"'; q.textAlign = "center"; q.fillStyle = "rgba(210,220,235,0.28)"; q.fillText("orbi.films", CX, CY + R - 52); q.restore();
  q.strokeStyle = "#0e1117"; q.lineWidth = 12; q.beginPath(); q.arc(HP0[0], HP0[1], RFL, angP(EL), angP(ER), true); q.stroke();
  const vg = q.createLinearGradient(0, EL[1], 0, HP0[1] + RFL); vg.addColorStop(0, "#8d96a5"); vg.addColorStop(1, "#e7ebf2"); q.strokeStyle = vg; q.lineWidth = 7; q.stroke(); q.restore(); }
function wedgeH(q, Wd, flash) { const sg = Wd.sg, E = EP(sg);
  q.save(); q.beginPath(); q.moveTo(Wd.F0[0], Wd.F0[1]); q.lineTo(Wd.F1[0], Wd.F1[1]); q.arc(HP0[0], HP0[1], RFL, angP(Wd.F1), angP(E), sg > 0);
  q.arc(CX, CY, R + 1, angC(E), angC(Wd.W0), sg > 0); q.closePath();
  q.save(); q.clip(); q.drawImage(conc, Math.min(Wd.F0[0], Wd.W0[0]) - 40, Wd.W0[1] - 10, 260, Wd.F1[1] - Wd.W0[1] + 40);
  const sh = q.createLinearGradient(Wd.F0[0], 0, Wd.W0[0], 0); sh.addColorStop(0, "rgba(255,255,255,0.14)"); sh.addColorStop(1, "rgba(0,0,0,0.4)"); q.fillStyle = sh; q.fillRect(0, Wd.W0[1] - 10, W, Wd.F1[1] - Wd.W0[1] + 60);
  if (flash > 0) { q.globalCompositeOperation = "lighter"; q.fillStyle = `rgba(255,225,170,${0.45 * flash})`; q.fillRect(0, Wd.W0[1] - 10, W, Wd.F1[1] - Wd.W0[1] + 60); }
  q.restore(); q.strokeStyle = "rgba(25,22,18,0.95)"; q.lineWidth = 3; q.lineJoin = "round"; q.stroke();
  // a steel strike plate along the face
  q.lineCap = "round"; q.strokeStyle = "#e7ebf2"; q.lineWidth = 6; q.beginPath(); q.moveTo(Wd.F0[0], Wd.F0[1]); q.lineTo(Wd.F1[0], Wd.F1[1]); q.stroke();
  q.strokeStyle = "rgba(255,176,32,0.9)"; q.lineWidth = 2; q.beginPath(); q.moveTo(Wd.F0[0] - sg * 5, Wd.F0[1] + 2); q.lineTo(Wd.F1[0] - sg * 5, Wd.F1[1]); q.stroke(); q.restore(); }
// the hammer: rod from the pivot, a tapered steel head (a ring sector round the pivot) — drawn in its own frame (u across, v down)
function hammer(q, ang, flash, cracks, part = 3) { const HR0 = HG.HR0, HR1 = HG.HR1, PH = HG.PHI, rw = HG.RW;
  q.save(); q.translate(HP0[0], HP0[1]); q.rotate(-ang);
  if (part & 1) { const sg = q.createLinearGradient(-rw, 0, rw, 0); sg.addColorStop(0, "#3c434e"); sg.addColorStop(0.2, "#aeb6c3"); sg.addColorStop(0.5, "#eef1f6"); sg.addColorStop(0.8, "#9aa3b2"); sg.addColorStop(1, "#3c434e");
    q.fillStyle = sg; q.fillRect(-rw, 0, 2 * rw, HR0 + 4); q.strokeStyle = "rgba(15,18,24,0.9)"; q.lineWidth = 2; q.strokeRect(-rw, 0, 2 * rw, HR0 + 4);
    for (let v = 110; v < HR0 - 20; v += 110) { q.fillStyle = "#596170"; q.fillRect(-rw - 2, v - 6, 2 * rw + 4, 12); }
    if (cracks > 0) { q.strokeStyle = `rgba(30,24,20,${0.9 * cracks})`; q.lineWidth = 2; q.beginPath(); q.moveTo(-rw, HR0 * 0.55); q.lineTo(2, HR0 * 0.58); q.lineTo(rw, HR0 * 0.54); q.stroke(); } }
  if (part & 2) { q.beginPath(); q.moveTo(-HR0 * Math.sin(PH), HR0 * Math.cos(PH)); q.arc(0, 0, HR1, Math.PI / 2 + PH, Math.PI / 2 - PH, true); q.lineTo(HR0 * Math.sin(PH), HR0 * Math.cos(PH)); q.closePath();
    const hg = q.createLinearGradient(-HG.HW1, 0, HG.HW1, 0); hg.addColorStop(0, "#4a515d"); hg.addColorStop(0.18, "#c9d0db"); hg.addColorStop(0.5, "#f2f4f8"); hg.addColorStop(0.82, "#aab2bf"); hg.addColorStop(1, "#4a515d");
    q.fillStyle = hg; q.fill(); q.save(); q.clip();
    // hazard band near the striking edge, engraved grooves, the brand, two bolts
    q.fillStyle = "#1c2028"; q.fillRect(-HG.HW1 - 4, HR1 - 30, 2 * HG.HW1 + 8, 18);
    q.fillStyle = "#ffb020"; for (let u = -HG.HW1 - 30; u < HG.HW1 + 10; u += 22) { q.beginPath(); q.moveTo(u, HR1 - 12); q.lineTo(u + 11, HR1 - 12); q.lineTo(u + 22, HR1 - 30); q.lineTo(u + 11, HR1 - 30); q.closePath(); q.fill(); }
    q.strokeStyle = "rgba(40,46,56,0.5)"; q.lineWidth = 3; for (let k = 0; k < 3; k++) { const v = HR0 + 22 + k * 16; q.beginPath(); q.moveTo(-v * HG.HW1 / HR1 * 0.7, v); q.lineTo(v * HG.HW1 / HR1 * 0.7, v); q.stroke(); }
    q.font = '900 30px "Archivo"'; q.textAlign = "center"; q.fillStyle = "rgba(30,34,42,0.75)"; q.fillText("ORBI", 0, HR0 + 98);
    for (const u of [-1, 1]) { q.fillStyle = "#3a414d"; q.beginPath(); q.arc(u * 34, HR0 + 18, 7, 0, TAU); q.fill(); q.fillStyle = "#d9dee6"; q.beginPath(); q.arc(u * 34, HR0 + 18, 3, 0, TAU); q.fill(); }
    if (cracks > 0) { q.strokeStyle = `rgba(30,24,20,${0.9 * cracks})`; q.lineWidth = 2.5; q.beginPath(); q.moveTo(-50, HR0 + 30); q.lineTo(-10, HR0 + 70); q.lineTo(-22, HR0 + 110); q.lineTo(20, HR1 - 10); q.stroke(); }
    if (flash > 0) { q.globalCompositeOperation = "lighter"; q.fillStyle = `rgba(255,225,170,${0.4 * flash})`; q.fillRect(-HG.HW1 - 10, HR0 - 10, 2 * HG.HW1 + 20, HR1 - HR0 + 20); }
    q.restore(); q.strokeStyle = "rgba(15,18,24,0.95)"; q.lineWidth = 2.5; q.lineJoin = "round"; q.stroke(); }
  q.restore(); }
function hubH(q, dy = 0) { q.save(); q.translate(HP0[0], HP0[1] + dy);
  q.fillStyle = "#2a303a"; q.fillRect(-30, -HG.HP - 16, 60, HG.HP + 4); q.strokeStyle = "#1a1e26"; q.lineWidth = 2; q.strokeRect(-30, -HG.HP - 16, 60, HG.HP + 4);
  const r = HG.HUBR + 6, gr = q.createRadialGradient(-8, -10, 2, 0, 0, r); gr.addColorStop(0, "#eef1f6"); gr.addColorStop(0.6, "#8d96a5"); gr.addColorStop(1, "#3c434e");
  q.fillStyle = gr; q.beginPath(); q.arc(0, 0, r, 0, TAU); q.fill(); q.strokeStyle = "#1a1e26"; q.lineWidth = 2.5; q.stroke();
  q.fillStyle = "#2a303a"; q.beginPath(); q.arc(0, 0, 10, 0, TAU); q.fill(); q.fillStyle = "#d9dee6"; q.beginPath(); q.arc(0, 0, 4.5, 0, TAU); q.fill(); q.restore(); }
// the V floor and the block under it (one piece: it drops out after the break)
function vblock(q) {
  q.save(); q.beginPath(); q.moveTo(PL[0], PL[1]); q.lineTo(PA[0], PA[1]); q.lineTo(PR[0], PR[1]); q.arc(CX, CY, R + 1, Math.atan2(PR[1] - CY, PR[0] - CX), Math.atan2(PL[1] - CY, PL[0] - CX)); q.closePath();
  const pg = q.createLinearGradient(0, PL[1], 0, CY + R); pg.addColorStop(0, "#3a414d"); pg.addColorStop(0.5, "#252b35"); pg.addColorStop(1, "#171b22"); q.fillStyle = pg; q.fill(); q.save(); q.clip();
  q.strokeStyle = "rgba(255,255,255,0.04)"; q.lineWidth = 2; for (let y = PL[1] + 18; y < CY + R; y += 14) { q.beginPath(); q.moveTo(0, y); q.lineTo(W, y); q.stroke(); }
  q.font = '700 30px "JB"'; q.textAlign = "center"; q.fillStyle = "rgba(210,220,235,0.28)"; q.fillText("orbi.films", CX, CY + R - 52); q.restore();
  q.lineCap = "round"; q.lineJoin = "round"; q.strokeStyle = "#0e1117"; q.lineWidth = 12; q.beginPath(); q.moveTo(PL[0], PL[1]); q.lineTo(PA[0], PA[1]); q.lineTo(PR[0], PR[1]); q.stroke();
  const vg = q.createLinearGradient(0, PL[1] - 4, 0, PA[1] + 4); vg.addColorStop(0, "#e7ebf2"); vg.addColorStop(1, "#8d96a5"); q.strokeStyle = vg; q.lineWidth = 7; q.stroke(); q.restore(); }
// an arc of the steel ring (whole, or a shard after the break)
function steel(q, cx, cy, a0, a1, heat) {
  q.save(); q.beginPath(); q.arc(cx, cy, R + TW, a0, a1); q.arc(cx, cy, R, a1, a0, true); q.closePath(); q.fillStyle = steelGrad(q, cx, cy, R, R + TW); q.fill();
  if (heat > 0) { q.globalCompositeOperation = "source-atop"; q.fillStyle = `rgba(255,${Math.round(120 - 50 * heat)},20,${0.5 * heat})`; q.fill();
    q.globalCompositeOperation = "lighter"; q.shadowColor = "rgba(255,120,30,1)"; q.shadowBlur = 30 * heat; q.strokeStyle = `rgba(255,170,60,${0.6 * heat})`; q.lineWidth = 3; q.stroke(); q.shadowBlur = 0; q.globalCompositeOperation = "source-over"; }
  q.strokeStyle = "rgba(20,24,32,0.9)"; q.lineWidth = 1.5; q.stroke(); q.restore(); }
function text(q, s, x, y, size, color, align = "left", font = "Archivo", weight = 800, alpha = 1) { if (alpha <= 0) return; q.save(); q.globalAlpha = alpha; q.font = `${weight} ${size}px "${font}"`; q.textAlign = align; q.textBaseline = "alphabetic"; q.fillStyle = color; q.fillText(s, x, y); q.restore(); }
// concrete: a speckled grey fill, made once
const conc = (() => { const s = document.createElement("canvas"); s.width = 320; s.height = 200; const q = s.getContext("2d"); const r = hsh(77);
  const gr = q.createLinearGradient(0, 0, 0, 200); gr.addColorStop(0, "#b9b4aa"); gr.addColorStop(1, "#7d786f"); q.fillStyle = gr; q.fillRect(0, 0, 320, 200);
  for (let k = 0; k < 900; k++) { const v = r(); q.fillStyle = v < 0.5 ? `rgba(60,56,50,${0.15 + 0.3 * r()})` : `rgba(235,230,220,${0.1 + 0.25 * r()})`; q.beginPath(); q.arc(r() * 320, r() * 200, 0.6 + 2.2 * r(), 0, TAU); q.fill(); }
  for (let k = 0; k < 14; k++) { q.fillStyle = `rgba(40,36,32,${0.35 + 0.3 * r()})`; q.beginPath(); q.ellipse(r() * 320, r() * 200, 2 + 4 * r(), 1.5 + 3 * r(), r() * 3, 0, TAU); q.fill(); }
  return s; })();
// the wedge outline (top-left, top-right, point), at tip y; and chunks for when it breaks
const wedgePts = (tip) => [[CX - P.WW, tip], [CX + P.WW, tip], [CX, tip + WH]];
function wedge(q, tip, flash, cracks) {
  const [a, b, c] = wedgePts(tip);
  q.save(); q.beginPath(); q.moveTo(a[0], a[1]); q.lineTo(b[0], b[1]); q.lineTo(c[0], c[1]); q.closePath(); q.save(); q.clip(); q.drawImage(conc, CX - P.WW - 10, tip - 20, 2 * P.WW + 20, WH + 40);
  // a darker band along the top (a steel cap the bar is bolted to) and shading toward the point
  const sh = q.createLinearGradient(0, tip, 0, tip + WH); sh.addColorStop(0, "rgba(255,255,255,0.12)"); sh.addColorStop(1, "rgba(0,0,0,0.35)"); q.fillStyle = sh; q.fillRect(CX - P.WW - 10, tip, 2 * P.WW + 20, WH);
  if (cracks > 0) { q.strokeStyle = `rgba(30,24,20,${0.9 * cracks})`; q.lineWidth = 2.5; for (const cl of WCR) { q.beginPath(); cl.forEach(([dx, dy], m) => { const X = CX + dx, Y = tip + dy; if (m) q.lineTo(X, Y); else q.moveTo(X, Y); }); q.stroke(); } }
  if (flash > 0) { q.globalCompositeOperation = "lighter"; q.fillStyle = `rgba(255,225,170,${0.4 * flash})`; q.fillRect(CX - P.WW - 10, tip, 2 * P.WW + 20, WH); }
  q.restore();
  q.strokeStyle = "rgba(25,22,18,0.95)"; q.lineWidth = 3; q.lineJoin = "round"; q.stroke();
  const cg = q.createLinearGradient(0, tip - 9, 0, tip + 6); cg.addColorStop(0, "#e7ebf2"); cg.addColorStop(1, "#5d6572"); q.fillStyle = cg; q.fillRect(CX - P.WW + 4, tip - 2, 2 * P.WW - 8, 9);
  q.restore(); }
// hairline cracks across the wedge (relative to its top centre), and its chunks
const WR = hsh(31), WCR = [];
for (let k = 0; k < 4; k++) { let x0 = -P.WW * 0.7 + k * P.WW * 0.47, y0 = 6; const pts = [[x0, y0]]; for (let m = 0; m < 6; m++) { x0 += (WR() - 0.5) * 34; y0 += 16 + WR() * 10; pts.push([x0, y0]); } WCR.push(pts); }
function drawBar(q, tip, flash, y0 = P.BLKY, y1 = tip) {
  const rw = P.RW; const sg = q.createLinearGradient(CX - rw, 0, CX + rw, 0); sg.addColorStop(0, "#3c434e"); sg.addColorStop(0.18, "#aeb6c3"); sg.addColorStop(0.45, "#e9edf3"); sg.addColorStop(0.75, "#9aa3b2"); sg.addColorStop(1, "#3c434e");
  q.save(); q.fillStyle = sg; q.fillRect(CX - rw, y0, 2 * rw, y1 - y0); q.strokeStyle = "rgba(15,18,24,0.9)"; q.lineWidth = 2; q.strokeRect(CX - rw, y0, 2 * rw, y1 - y0);
  for (let y = P.BLKY + 120; y < tip - 30; y += 120) { if (y < y0 || y > y1) continue; q.fillStyle = "#596170"; q.fillRect(CX - rw - 2, y - 7, 2 * rw + 4, 14); q.fillStyle = "#d9dee6"; q.beginPath(); q.arc(CX - 6, y, 2.4, 0, TAU); q.arc(CX + 6, y, 2.4, 0, TAU); q.fill(); }
  if (flash > 0) { q.globalCompositeOperation = "lighter"; q.fillStyle = `rgba(255,220,150,${0.4 * flash})`; q.fillRect(CX - rw, y0, 2 * rw, y1 - y0); }
  q.restore(); }
function drawBlock(q) { const by = P.BLKY, bw = 96, bh = 64; q.save();
  q.fillStyle = "#2a303a"; q.fillRect(CX - 12, 0, 24, by - bh / 2);
  const bgd = q.createLinearGradient(0, by - bh / 2, 0, by + bh / 2); bgd.addColorStop(0, "#e7ebf2"); bgd.addColorStop(0.5, "#8d96a5"); bgd.addColorStop(1, "#3c434e");
  q.fillStyle = bgd; q.fillRect(CX - bw / 2, by - bh / 2, bw, bh); q.strokeStyle = "#1a1e26"; q.lineWidth = 2; q.strokeRect(CX - bw / 2, by - bh / 2, bw, bh);
  q.fillStyle = "#d9dee6"; for (const [dx, dy] of [[-38, -24], [38, -24], [-38, 24], [38, 24]]) { q.beginPath(); q.arc(CX + dx, by + dy, 3, 0, TAU); q.fill(); }
  q.font = '800 22px "Archivo"'; q.textAlign = "center"; q.fillStyle = "#1a1e26"; q.fillText("ORBI", CX, by + 8); q.restore(); }
// the collar where the bar goes through the top of the tank
function collar(q) { const y = CY - R - TW / 2; const cg = q.createLinearGradient(CX - 34, 0, CX + 34, 0); cg.addColorStop(0, "#4a515d"); cg.addColorStop(0.4, "#e7ebf2"); cg.addColorStop(1, "#4a515d");
  q.fillStyle = cg; q.fillRect(CX - 34, y - 20, 68, 40); q.strokeStyle = "#1a1e26"; q.lineWidth = 2; q.strokeRect(CX - 34, y - 20, 68, 40); }

// the paddle: a tapered steel blade on its hinge (P0), engraved across, a bolt near its end; f0..f1: the part of its length to
// draw (all of it, or one piece after the break)
const PG = createSim(Object.assign({}, SIMOPT, { MODE: "paddle" })).p, P0 = PG.P0, PD = PADDLE(PG), HUBR = PG.HUBR;
function paddle(q, ang, flash, cracks, f0 = 0, f1 = 1) {
  const L = PG.PLEN, w = (f) => PG.PW0 + (PG.PW1 - PG.PW0) * f;
  q.save(); q.translate(P0[0], P0[1]); q.rotate(ang);
  q.beginPath(); q.moveTo(-w(f0), -L * f0); q.lineTo(-w(f1), -L * f1); q.lineTo(w(f1), -L * f1); q.lineTo(w(f0), -L * f0); q.closePath();
  const gr = q.createLinearGradient(-PG.PW1, 0, PG.PW1, 0); gr.addColorStop(0, "#5d6572"); gr.addColorStop(0.2, "#c9d0db"); gr.addColorStop(0.5, "#eef1f6"); gr.addColorStop(0.8, "#aab2bf"); gr.addColorStop(1, "#4a515d");
  q.fillStyle = gr; q.fill(); q.save(); q.clip();
  q.strokeStyle = "rgba(40,46,56,0.55)"; q.lineWidth = 3; for (let k = 1; k <= 5; k++) { const yy = -L * (0.3 + 0.11 * k), ww = w(0.3 + 0.11 * k) * 0.55; q.beginPath(); q.moveTo(-ww, yy); q.lineTo(ww, yy + 8); q.stroke(); }
  q.fillStyle = "#3a414d"; q.beginPath(); q.arc(0, -L * 0.9, 9, 0, TAU); q.fill(); q.fillStyle = "#d9dee6"; q.beginPath(); q.arc(0, -L * 0.9, 4, 0, TAU); q.fill();
  q.save(); q.translate(0, -L * 0.2); q.rotate(-Math.PI / 2); q.font = '800 24px "Archivo"'; q.textAlign = "center"; q.fillStyle = "rgba(30,34,42,0.6)"; q.fillText("ORBI", 0, 8); q.restore();
  if (cracks > 0) { q.strokeStyle = `rgba(30,24,20,${0.9 * cracks})`; q.lineWidth = 2.5; for (const cl of PCR) { q.beginPath(); cl.forEach(([dx, dy], m) => (m ? q.lineTo(dx, dy) : q.moveTo(dx, dy))); q.stroke(); } }
  if (flash > 0) { q.globalCompositeOperation = "lighter"; q.fillStyle = `rgba(255,225,170,${0.35 * flash})`; q.fillRect(-PG.PW1, -L, 2 * PG.PW1, L); }
  q.restore(); q.strokeStyle = "rgba(15,18,24,0.95)"; q.lineWidth = 2.5; q.lineJoin = "round"; q.stroke(); q.restore(); }
const PCRr = hsh(57), PCR = []; for (let k = 0; k < 3; k++) { let x0 = (PCRr() - 0.5) * 40, y0 = -PG.PLEN * (0.35 + 0.22 * k); const pts = [[x0 - 60, y0 + (PCRr() - 0.5) * 20]];
  for (let m = 0; m < 5; m++) { pts.push([x0 - 60 + 30 * (m + 1), y0 + (PCRr() - 0.5) * 24]); } PCR.push(pts); }
function hub(q, dy = 0) { q.save(); q.translate(P0[0], P0[1] + dy); const r = HUBR + 6;
  const gr = q.createRadialGradient(-8, -10, 2, 0, 0, r); gr.addColorStop(0, "#eef1f6"); gr.addColorStop(0.6, "#8d96a5"); gr.addColorStop(1, "#3c434e");
  q.fillStyle = gr; q.beginPath(); q.arc(0, 0, r, 0, TAU); q.fill(); q.strokeStyle = "#1a1e26"; q.lineWidth = 2.5; q.stroke();
  q.fillStyle = "#2a303a"; q.beginPath(); q.arc(0, 0, 11, 0, TAU); q.fill(); q.fillStyle = "#d9dee6"; q.beginPath(); q.arc(0, 0, 5, 0, TAU); q.fill(); q.restore(); }

// ---------------------------------------------------------------- one full run first: when it is full, when it breaks
let FULL = 1e9, FULL_N = 0, CRACK = 0, FINAL_N = 0, TIPC = 0, ANGC = 0; const DBL = [];
{ const T = createSim(SIMOPT); while (T.crack < 0 && T.t < 150) T.stepOnce(); CRACK = T.crack; FINAL_N = T.n; TIPC = T.tip; ANGC = T.ang;
  for (const e of T.ev) { if (e.k === "double") DBL.push(e); if (e.k === "full") { FULL = e.t; FULL_N = e.n; } }
  window.DURATION = Math.ceil((CRACK + FINALE) * 10) / 10; window.FULL = FULL; window.FULL_N = FULL_N; window.CRACK = CRACK; window.FINAL_N = FINAL_N; }
// the break: ring shards; the bar in three pieces; the wedge in chunks; the V block drops
const CR = hsh(3084), NSH = 12, SHA = []; { let a = -Math.PI / 2 + 0.27; for (let k = 0; k < NSH; k++) SHA.push(a + k * TAU / NSH + (CR() - 0.5) * 0.25); }
const SHARDS = SHA.map((a0, k) => { const a1 = k + 1 < NSH ? SHA[k + 1] : SHA[0] + TAU, am = (a0 + a1) / 2; return { a0, a1, am, v: 380 + 300 * CR(), w: (CR() - 0.5) * 5, up: 200 + 300 * CR() }; });
const CRL = SHA.map((a) => { const pts = []; let aa = a; for (let m = 0; m <= 6; m++) { pts.push([m / 6, aa]); aa += (CR() - 0.5) * 0.035; } return { pts, delay: CR() * 0.5 }; });
const PPC = [[0, 0.36], [0.36, 0.7], [0.7, 1]].map(([f0, f1]) => ({ f0, f1, vx: (CR() - 0.5) * 600, up: 200 + 300 * CR(), w: (CR() - 0.5) * 7 }));
const BARP = [[P.BLKY, P.BLKY + 170], [P.BLKY + 170, P.BLKY + 330], [P.BLKY + 330, TIPC]].map(([y0, y1]) => ({ y0, y1, vx: (CR() - 0.5) * 500, up: 150 + 250 * CR(), w: (CR() - 0.5) * 6 }));
// wedge chunks: the triangle cut along its crack lines into 5 pieces (polygons relative to the wedge's top centre)
const WCH = (() => { const T = P.WW, Hh = WH, xs = [-T, -T * 0.45, 0, T * 0.45, T], out = [];
  const edgeY = (x) => Hh * (1 - Math.abs(x) / T);   // the lower edges of the triangle
  for (let k = 0; k < 4; k++) { const xa = xs[k], xb = xs[k + 1]; out.push([[xa, 0], [xb, 0], [xb * 0.98, edgeY(xb)], [xa * 0.98, edgeY(xa)]]); }
  return out.map((pts) => { const mx = pts.reduce((s, p) => s + p[0], 0) / pts.length; return { pts, vx: mx * 3 + (CR() - 0.5) * 120, up: 250 + 300 * CR(), w: (CR() - 0.5) * 7 }; }); })();

// ---------------------------------------------------------------- the film
const SQL = [];   // balls squeezed in the gap this frame
// a squeezed ball: flattened across the gap to its width, spread along it (same area), drawn over the hammer and wedge so it shows
function squashed(q, i) { const qz = Math.max(0.42, S.sq[i]), rr = P.b * 1.04, fa = S.sqs[i] > 0 ? -HG.THW : HG.THW;
  q.save(); q.translate(S.x[i], S.y[i]); q.rotate(Math.PI / 2 + fa); q.scale(1 / qz, qz); q.drawImage(sprite[colOf(S.gen[i])], -rr, -rr, 2 * rr, 2 * rr); q.restore(); }
let S = null, evI = 0; const recent = []; let lastHit = -9, lastSlam = -9, lastSide = 0;
function reset() { S = createSim(SIMOPT); evI = 0; recent.length = 0; lastHit = -9; lastSlam = -9; lastSide = 0; }
reset();
window.render = (t) => {
  if (t < S.t - 1e-6) reset();
  S.advance(Math.min(t, CRACK + FINALE));
  for (; evI < S.ev.length; evI++) { const e = S.ev[evI]; if (e.k === "split" || e.k === "double") recent.push(e); if (e.k === "split") lastHit = e.t; if (e.k === "slam") { lastSlam = e.t; lastSide = e.side; } }
  while (recent.length && recent[0].t < t - 0.6) recent.shift();
  const fc = t - CRACK, ff = t - FULL, over = S.n / Math.max(1, FULL_N), strain = 0;   // (v3, owner 2026-12-18: nothing before the break — no strain, glow, red ring, cracks or shake)
  const sq = 0;
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = "source-over";
  g.drawImage(bg, 0, 0);
  // shake: the strain before the break, the jolt at it
  let shx = 0, shy = 0;
  if (fc > 0 && fc < 0.8) { const a = (1 - fc / 0.8) ** 2 * 18; shx = Math.sin(fc * 93) * a; shy = Math.cos(fc * 71) * a; }
  else if (fc <= 0 && (strain > 0 || sq > 0)) { const a = Math.max(strain ** 2 * 3, sq * 1.2); shx = Math.sin(t * 157) * a; shy = Math.cos(t * 131) * a; }
  { const ds = t - lastSlam; if (fc <= 0 && ds >= 0 && ds < 0.25) { const a = (1 - ds / 0.25) ** 2 * 5; shy += a * Math.cos(ds * 120); } }
  g.setTransform(1, 0, 0, 1, shx, shy);
  if (fc <= 0.3) { g.globalAlpha = fc > 0 ? 1 - fc / 0.3 : 1; g.drawImage(tray, 0, 0); g.globalAlpha = 1; }
  floorLine(g, fc > 0 ? 1 - clamp(fc / 0.5) : 1);
  const flash = clamp(1 - (t - lastHit) / 0.18) * (S.n < 300 ? 1 : 0.45);
  // balls (squeezed past full: the ones near the bar glow hot)
  const NOW = S.t, b = P.b; SQL.length = 0;
  for (let i = 0; i < S.n; i++) { const age = NOW - S.born[i], k = age < 0.14 && S.gen[i] > 0 ? back(age / 0.14) : 1, rr = b * 1.04 * k; if (rr <= 0.2) continue;
    if (S.sq[i] < 0.999) { SQL.push(i); continue; }   // v3: held in the closing gap — drawn after the hammer, flattened
    g.drawImage(sprite[colOf(S.gen[i])], S.x[i] - rr, S.y[i] - rr, 2 * rr, 2 * rr); }
  if (S.n < 64) { g.globalCompositeOperation = "lighter"; g.globalAlpha = 0.45 * clamp((64 - S.n) / 48);
    for (let i = 0; i < S.n; i++) { const hr = b * 4.5; g.drawImage(tint[colOf(S.gen[i])], S.x[i] - hr, S.y[i] - hr, 2 * hr, 2 * hr); }
    g.globalAlpha = 1; g.globalCompositeOperation = "source-over"; }
  // the squeeze: a red-hot glow building over the packed tank
  if (sq > 0) { g.save(); g.globalCompositeOperation = "lighter"; g.globalAlpha = 0.28 * sq; const s = R * 1.1; g.drawImage(tint[2], CX - s, CY - s, 2 * s, 2 * s); g.restore(); }
  // every split: a pop where the two halves part
  g.globalCompositeOperation = "lighter";
  { let drawn = 0; const lim = S.n < 256 ? 300 : 120;
    for (let j = recent.length - 1; j >= 0 && drawn < lim; j--) { const e = recent[j]; if (e.k !== "split") continue; const a = (t - e.t) / 0.32; if (a < 0 || a >= 1) continue; drawn++;
      const sz = S.n < 64 ? 1 : 0.65; g.globalAlpha = 0.85 * (1 - a) * sz; g.strokeStyle = COLS[colOf(e.g)]; g.lineWidth = 2.5; g.beginPath(); g.arc(e.x, e.y, b + 4 + 24 * sz * out3(a), 0, TAU); g.stroke();
      g.globalAlpha = 0.5 * (1 - a) * sz; const s = 24 * sz; g.drawImage(tint[colOf(e.g)], e.x - e.nx * (b + 4) - s, e.y - e.ny * (b + 4) - s, 2 * s, 2 * s); } }
  g.globalAlpha = 1; g.globalCompositeOperation = "source-over";
  const heat = Math.max(strain * strain, 0.6 * sq);
  if (fc <= 0) {
    floorBlock(g); { const ds = t - lastSlam, wf = ds >= 0 && ds < 0.2 ? (1 - ds / 0.2) : 0; for (const Wd of WGS) wedgeH(g, Wd, Wd.sg === lastSide ? wf : 0); } steel(g, CX, CY, 0, TAU, heat);
    { g.save(); g.globalCompositeOperation = "lighter"; const a = 0.4 + 0.05 * t; g.strokeStyle = "rgba(255,255,255,0.09)"; g.lineWidth = 6; g.beginPath(); g.arc(CX, CY, R + 9, a, a + 0.8); g.stroke(); g.restore(); }
    // hairline cracks creeping across the ring in the last seconds
    if (strain > 0.35) { g.save(); g.strokeStyle = `rgba(255,236,190,${0.9 * clamp((strain - 0.35) / 0.3)})`; g.lineWidth = 2; g.shadowColor = "rgba(255,140,40,0.9)"; g.shadowBlur = 10;
      for (const c of CRL) { const u = clamp((strain - 0.35 - c.delay * 0.5) / 0.4); if (u <= 0) continue; g.beginPath();
        for (let m = 0; m < c.pts.length; m++) { const [f, a] = c.pts[m]; if (f > u) break; const r = R + f * TW; const X = CX + r * Math.cos(a), Y = CY + r * Math.sin(a); if (m) g.lineTo(X, Y); else g.moveTo(X, Y); } g.stroke(); }
      g.restore(); }
    hammer(g, S.ang, flash, 0); hubH(g); for (const i of SQL) squashed(g, i);
  } else {
    const tt = fc, G = 1500;
    // the V block drops straight down
    g.save(); g.translate(0, 0.5 * G * tt * tt + 60 * tt); floorBlock(g); g.restore();
    for (const Wd of WGS) { const mx = (Wd.F0[0] + Wd.W0[0]) / 2, my = (Wd.F0[1] + Wd.F1[1]) / 2; g.save(); g.translate(mx + Wd.sg * 260 * tt, my - 220 * tt + 0.5 * G * tt * tt); g.rotate(Wd.sg * 2.2 * tt); g.translate(-mx, -my); wedgeH(g, Wd, 0); g.restore(); }
    for (const s of SHARDS) { const dx = Math.cos(s.am) * s.v * tt, dy = Math.sin(s.am) * s.v * tt - s.up * tt + 0.5 * G * tt * tt;
      g.save(); g.translate(CX + dx, CY + dy); g.rotate(s.w * tt); g.translate(-CX, -CY); steel(g, CX, CY, s.a0 + 0.012, s.a1 - 0.012, 0); g.restore(); }
    // the paddle breaks in three and flies; the hub drops with the V block
    // the hammer: the rod and the head part and fly; the hub drops
    [[1, -180, 380, -4], [2, 260, 300, 5]].forEach(([part, vx, up, w], k) => { const v = part === 1 ? HG.HR0 * 0.5 : (HG.HR0 + HG.HR1) / 2, mx = HP0[0] + Math.sin(ANGC) * v, my = HP0[1] + Math.cos(ANGC) * v;
      g.save(); g.translate(mx + vx * tt, my - up * tt + 0.5 * G * tt * tt); g.rotate(w * tt); g.translate(-mx, -my); hammer(g, ANGC, 0, 1, part); g.restore(); });
    hubH(g, 0.5 * G * tt * tt + 60 * tt);
    if (fc < 0.5) { g.globalCompositeOperation = "lighter"; g.globalAlpha = (1 - fc / 0.5) ** 2; const s = 900; g.drawImage(glowSpr, CX - s, CY - s, 2 * s, 2 * s); g.globalAlpha = 1; g.globalCompositeOperation = "source-over"; }
  }
  const st = { t, n: S.n, crack: CRACK };
  if (THUMB) { window.STATE = st; return; }
  g.setTransform(1, 0, 0, 1, 0, 0);
  // title, then the answer
  const q1 = fc > 1.2 ? clamp((fc - 1.2) / 0.4) : 0, qa = 1 - clamp((fc - 0.1) / 0.4);
  text(g, CFG.title[0], CX, 150, 74, "#ffffff", "center", "Archivo", 800, qa);
  text(g, CFG.title[1], CX, 232, 74, "#ffb020", "center", "Archivo", 800, qa);
  text(g, CFG.ask, CX, 292, 40, "#aeb8c8", "center", "Archivo", 600, qa);
  if (q1 > 0) { const k = back(q1); g.save(); g.translate(CX, 220); g.scale(k, k); g.shadowColor = "rgba(255,176,32,0.8)"; g.shadowBlur = 30; text(g, fmt(FINAL_N), 0, 0, 150, "#ffd25a", "center", "Archivo", 900, q1); g.restore();
    text(g, `${P.CRACKX}× what fills the tank · from 1 ball`, CX, 292, 44, "#ffffff", "center", "Archivo", 700, clamp((fc - 1.8) / 0.5)); }
  // HUD (gone with the tank)
  const hud = fc > 0 ? 1 - clamp(fc / 0.4) : 1, y0 = 1420;
  if (hud > 0) { g.save(); g.globalAlpha = hud;
    text(g, "BALLS", 90, y0, 28, "#8d98aa", "left", "JB", 600);
    let pop = 0; for (let j = recent.length - 1; j >= 0; j--) if (recent[j].k === "split") { pop = clamp(1 - (t - recent[j].t) / 0.2); break; }
    g.save(); g.translate(90, y0 + 104); const mk = 1 + (S.n < 256 ? 0.12 : 0.04) * pop; g.scale(mk, mk); g.shadowColor = "rgba(255,176,32,0.7)"; g.shadowBlur = 12 + 14 * pop; text(g, fmt(S.n), 0, 0, 116, "#ffb020", "left", "Archivo", 900); g.restore();
    text(g, ff > 0 ? "× FULL" : "DOUBLINGS", W - 90, y0, 28, "#8d98aa", "right", "JB", 600);
    if (ff > 0) text(g, over.toFixed(2) + "×", W - 90, y0 + 104, 116, "#ffffff", "right", "Archivo", 900);
    else { let dd = 0, dpop = 0; for (const e of DBL) if (e.t <= t) { dd = e.d; dpop = clamp(1 - (t - e.t) / 0.35); }
      g.save(); g.translate(W - 90, y0 + 104); const dk = 1 + 0.15 * dpop; g.scale(dk, dk); text(g, String(dd), 0, 0, 116, dpop > 0 ? "#ffd25a" : "#ffffff", "right", "Archivo", 900); g.restore(); }
    text(g, `only a ball crushed against a wall splits in two`, CX, y0 + 200, 34, "#aeb8c8", "center", "Archivo", 600, clamp(1 - (t - 8) / 1));
    text(g, ff > 0 ? `no room left — they squeeze in · it breaks at ${P.CRACKX}×` : "", CX, y0 + 200, 34, "#aeb8c8", "center", "Archivo", 700, clamp(ff / 0.4));
    g.restore(); }
  text(g, "@orbi.films", CX, CY - 40, 26, "#ffffff", "center", "JB", 600, 0.16 * clamp(1 - S.n / 400));
  window.STATE = st;
};
window.ready = true;
