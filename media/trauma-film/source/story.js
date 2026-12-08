// "The king and the hen" — trauma bonding, 9:16 2D cartoon. Our own script (script.json), art and sound.
// One shot per voice line (vo/lines.json timing). window.render(t) draws frame t; deterministic (farm renders shards).
import { W, H, INK, setup, begin, finish, ctx, ell, circ, line, curve, blob, shape, poly, text, clamp, lerp, ease, sm, pop, wave, hash, rng } from "./lib.js";
import { hen, feather, kernel, kingFront, kingSide, kingHand, noble, guard, crown, grad, rgrad, shadeC, ROBE, GOLD } from "./cast.js";
import { hall, setCam, atFloor, P3, CAM, dimHall, stoneFloor, homeSet, officeSet, nationSet } from "./scene.js";
import { person, P } from "./chars.js";

const q = new URLSearchParams(location.search);
setup(+(q.get("rs") || 0.5));
let LINES, T = {}, KEYS = [];
async function loadLines() {
  for (const f of ["vo/lines.json", "vo/est.json"]) { try { const r = await fetch(f); if (r.ok) { LINES = await r.json(); break; } } catch {} }
  LINES.lines.forEach((l, i) => { T[l.key] = { at: l.at, dur: l.dur, text: l.text, i }; KEYS.push(l.key); });
  window.DURATION = LINES.duration;
}
const S = {};
const PI = Math.PI;
const A = (k) => T[k].at, E = (k) => T[k].at + T[k].dur;

// ------------------------------------------------------------------ plucking model (a2 … a7), global time
const NPL = 46;                                    // pluck events (each pulls 1–2 feathers)
const plStart = () => A("a2") + 0.6, plEnd = () => A("a7") + T.a7.dur * 0.45;
// events speed up during the struggle (a3–a5): warp time
const plT = (j) => { const u = j / (NPL - 1); return lerp(plStart(), plEnd(), Math.pow(u, 0.85)); };
const plucked = (t) => { let n = 0; for (let j = 0; j < NPL; j++) if (t >= plT(j)) n++; return n / NPL; };
const HANG = { x: 540, y: 470, s: 2.0 };          // close-up: the hen hangs from the king's fist
// a loose feather after its pluck: flutters down with drag, sways, lands on the floor and stays
function looseFeather(j, t, floorY, ox = HANG.x, oy = HANG.y + 330) {
  const t0 = plT(j); if (t < t0) return null;
  const dt = t - t0, r = (k) => hash(j * 13 + k);
  const x0 = ox + (r(1) - 0.5) * 220, y0 = oy + (r(2) - 0.3) * 300;
  const vx = (r(3) - 0.5) * 700, vy = -220 - r(4) * 260, k = 2.6;
  let x = x0 + vx * (1 - Math.exp(-k * dt)) / k + Math.sin(dt * 2.6 + j) * 46 * Math.min(1, dt);
  let y = y0 + vy * (1 - Math.exp(-k * dt)) / k + 170 * dt;
  let rot = j + Math.sin(dt * 2.3 + j) * 0.9, landed = false;
  const fy = floorY - (j % 6) * 7;
  if (y >= fy) { y = fy; landed = true; rot = (r(5) - 0.5) * 0.6; }
  return [x, y, rot, landed];
}
function featherPile(t, floorY, k = 1, cx = 540) {
  // landed loose feathers + a growing heap under the hen
  const n = Math.floor(plucked(t) * 70 * k), rr = rng(41);
  for (let i = 0; i < n; i++) { const a = rr() * PI, rad = rr(); feather(cx + Math.cos(a) * rad * 300 * k, floorY - Math.sin(a) * rad * 40 * k - rr() * 10, (rr() - 0.5) * 1.2, 1.3 * k, i % 4 ? "#efe3c8" : "#e2d3b2"); }
  for (let j = 0; j < NPL; j++) { const f = looseFeather(j, t, floorY); if (f) feather(f[0], f[1], f[2], 1.4); }
}

// ------------------------------------------------------------------ helpers
const cam = (z = 1, x = 0, y = 0, cx = W / 2, cy = H / 2) => { ctx.translate(cx, cy); ctx.scale(z, z); ctx.translate(-cx + x, -cy + y); };
const glowAt = (x, y, r, col, a = 1) => { ctx.save(); ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = a; ctx.fillStyle = rgrad(x, y, 0, r, [[0, col], [1, "rgba(0,0,0,0)"]]); ctx.fillRect(x - r, y - r, 2 * r, 2 * r); ctx.restore(); };
const spot = (x, y, r, a = 0.9) => { ctx.save(); ctx.fillStyle = rgrad(x, y, r * 0.35, r, [[0, "rgba(0,0,0,0)"], [1, `rgba(5,3,3,${a})`]]); ctx.fillRect(-500, -500, W + 1000, H + 1000); ctx.restore(); };
const talk = (lt) => 0.35 + 0.35 * Math.abs(Math.sin(lt * 11)) * Math.abs(Math.sin(lt * 3.3));
const shotFlash = (lt) => { if (lt > -0.25 && lt < 0.05) { ctx.fillStyle = `rgba(255,255,255,${0.12 * (1 - (lt + 0.25) / 0.3)})`; ctx.fillRect(-500, -500, W + 1000, H + 1000); } };
// the court: two rows of nobles (both sides of the carpet) looking at the middle; z from z0 step dz
function courtRows(z0, n, opts = {}) {
  const out = [];
  for (let i = 0; i < n; i++) for (const sx of [-1, 1]) {
    const v = (i * 2 + (sx > 0)) % 6, z = z0 + i * 420 + (sx > 0 ? 160 : 0);
    out.push([sx * (300 + (i % 2) * 70), z, () => noble({ v, mood: opts.mood ? opts.mood(i, sx) : "calm", look: -sx * 0.8, dir: 1, adviser: opts.adviser && i === 0 }), 1]);
  }
  return out;
}
function hungHen(t, lt, P_, flap, extra = {}) {
  ctx.save(); ctx.translate(HANG.x, HANG.y); ctx.rotate(PI + 0.05 * Math.sin(lt * 6) * flap); ctx.scale(HANG.s, HANG.s);
  hen({ plucked: P_, t, flap, shake: 0.3 * flap, eye: flap > 0.5 ? "wide" : "open", dir: -1, ...extra }); ctx.restore();
}
function gripHand(y = HANG.y - 150) { ctx.save(); ctx.translate(HANG.x, y); kingHand({ pose: "grip" }); ctx.restore(); }
// plucking hand from the right: reaches in before each pluck, yanks out after it
function pinchHand(t) {
  let j = 0; for (let i = 0; i < NPL; i++) if (t >= plT(i) - 0.35) j = i;
  const u = clamp((t - (plT(j) - 0.35)) / 0.7), reach = u < 0.5 ? sm(u / 0.5) : 1 - sm((u - 0.5) / 0.5) * 0.9;
  const tx = 600 + hash(j * 13 + 1) * 100, ty = 750 + hash(j * 13 + 2) * 220;
  const x = lerp(1250, tx + 180, reach), y = lerp(ty + 40, ty, reach);
  ctx.save(); ctx.translate(x, y); ctx.rotate(PI / 2 + 0.15); kingHand({ pose: "pinch" });
  if (u > 0.45 && u < 0.9) feather(0, 110, 0.3, 1.3);   // the feather just pulled, in his fingers
  ctx.restore();
}
function closeBG(t, floorY = 1560) {
  setCam({ f: 1700, hz: 820, h: 520 }); hall({ t, beams: true }); dimHall(0.55);
  stoneFloor(floorY, t);
}

// ================================================================== THE STORY
// a1: hook — the fist and the dangling, flapping hen; then the wide court
S.a1 = (lt, D, t) => {
  if (lt < D * 0.5) {
    cam(1.08 - lt * 0.012);
    closeBG(t); gripHand(); hungHen(t, lt, 0, 0.9 + 0.1 * Math.sin(lt * 3));
    glowAt(540, 900, 600, "rgba(255,170,90,0.10)");
  } else {
    const k = (lt - D * 0.5) / (D * 0.5);
    setCam({ f: 1000, hz: 700, h: 420, cx: 0 }); cam(1 + k * 0.06, 0, 0, 540, 900);
    const kz = 1500;
    hall({ t, crowd: [...courtRows(700, 4, { mood: () => "shock" }), [0, kz, () => kingFront({ mood: "stern", armR: 0.9, t, hold: () => { ctx.rotate(PI - 0.9); ctx.scale(0.55, 0.55); hen({ flap: 1, t, eye: "wide", dir: -1 }); } }), 0.9]] });
  }
  shotFlash(lt);
};
// a2: plucking begins — feather after feather
S.a2 = (lt, D, t) => { cam(1.12 - lt * 0.01, 0, 30); closeBG(t); featherPile(t, 1560); gripHand(); hungHen(t, lt, plucked(t), 0.35); pinchHand(t); };
// a3: it shrieks — beak wide, sound lines, camera jolt
S.a3 = (lt, D, t) => {
  const jolt = Math.exp(-lt * 6) * 18 * Math.sin(lt * 60);
  cam(1.45, 0, -160 + jolt, 540, 1000); closeBG(t); featherPile(t, 1560); gripHand(); hungHen(t, lt, plucked(t), 0.8, { open: 0.6 + 0.4 * Math.abs(Math.sin(lt * 9)) });
  pinchHand(t);
  ctx.save(); ctx.globalAlpha = 0.5 + 0.5 * Math.abs(Math.sin(lt * 9)); for (let i = 0; i < 4; i++) { const r = 90 + i * 50 + (lt * 120) % 50; ctx.beginPath(); ctx.arc(360, 1060, r, 2.2, 3.6); ctx.lineWidth = 6; ctx.strokeStyle = "#fff"; ctx.stroke(); } ctx.restore();
};
// a4: thrashing and clawing — wings beat, legs kick, feathers burst
S.a4 = (lt, D, t) => { cam(1.15, Math.sin(lt * 40) * 6, 20); closeBG(t); featherPile(t, 1560); gripHand(); hungHen(t, lt, plucked(t), 1); pinchHand(t);
  for (let i = 0; i < 10; i++) { const u = (lt * 1.6 + i / 10) % 1; feather(540 + Math.cos(i * 2.4) * (120 + u * 380), 900 + Math.sin(i * 2.4) * (80 + u * 300) + u * 200, i + u * 6, 1.4 * (1 - u * 0.4)); }
};
// a5: struggling with everything it has (fewer feathers left, still fighting) — slow push-in, sweat on the fist
S.a5 = (lt, D, t) => { cam(1.05 + lt * 0.03, 0, 10); closeBG(t); featherPile(t, 1560); gripHand(); hungHen(t, lt, plucked(t), 0.75 - lt * 0.05); pinchHand(t); };
// a6: the court is silent — faces frozen, one feather drifts past
S.a6 = (lt, D, t) => {
  setCam({ f: 1200, hz: 640, h: 620, cx: lerp(-120, 120, lt / D) }); hall({ t, beams: true });
  const row = [];
  for (let i = 0; i < 5; i++) row.push([-560 + i * 280, 900 + (i % 2) * 120, () => noble({ v: i + 1, mood: i % 2 ? "fear" : "shock", look: 0.2 }), 1]);
  for (const r of row.sort((a, b) => b[1] - a[1])) atFloor(r[0], r[1], r[2], r[3]);
  const u = lt / D; feather(540 + Math.sin(lt * 1.8) * 160, lerp(200, 1500, u), Math.sin(lt * 2) * 0.8, 2.2);
  spot(540, 950, 900, 0.6);
};
// a7: the last feather, then he lets go: the hen drops onto the cold stone
S.a7 = (lt, D, t) => {
  const rel = D * 0.5, fall = clamp((lt - rel) / 0.45);
  cam(1.0, 0, 0); closeBG(t); featherPile(t, 1560);
  ctx.save(); ctx.translate(HANG.x, HANG.y - 150); kingHand({ pose: lt < rel ? "grip" : "drop" }); ctx.restore();
  if (lt < rel) { hungHen(t, lt, plucked(t), 0.4); pinchHand(t); }
  else {
    const y = lerp(HANG.y, 1560, fall * fall), bounce = fall >= 1 ? Math.abs(Math.sin((lt - rel - 0.45) * 12)) * Math.exp(-(lt - rel - 0.45) * 6) * 40 : 0;
    ctx.save(); ctx.translate(HANG.x, fall >= 1 ? 1560 - bounce : y); ctx.rotate(PI * (1 - sm(fall))); ctx.scale(HANG.s, HANG.s); hen({ plucked: 1, t, shake: 1, eye: "wide", dir: -1, flap: (1 - fall) * 0.8 }); ctx.restore();
    if (fall >= 1 && lt - rel - 0.45 < 0.6) { ctx.save(); ctx.globalAlpha = 1 - (lt - rel - 0.45) / 0.6; for (let i = 0; i < 8; i++) { const a = PI + i * PI / 7; line(540 + Math.cos(a) * 160, 1580 + Math.sin(a) * 30, 540 + Math.cos(a) * 260, 1580 + Math.sin(a) * 60, 5, "#cfc7bd"); } ctx.restore(); }
  }
};
// a8: bare, trembling, alone — the camera backs away until it is a tiny figure on a huge cold floor
S.a8 = (lt, D, t) => {
  const u = sm(lt / D), z = lerp(1.6, 0.55, u);
  shape(() => ctx.rect(-500, -500, W + 1000, H + 1000), "#0c0908", 0);
  setCam({ f: 1700, hz: 820, h: 520 }); hall({ t, beams: true }); dimHall(0.75);
  stoneFloor(1560, t);
  ctx.save(); ctx.globalCompositeOperation = "lighter"; ctx.fillStyle = grad(540, -200, 540, 1700, [[0, "rgba(120,150,210,0.0)"], [1, "rgba(140,170,230,0.22)"]]); ctx.beginPath(); ctx.moveTo(420, -200); ctx.lineTo(660, -200); ctx.lineTo(820, 1700); ctx.lineTo(260, 1700); ctx.closePath(); ctx.fill(); ctx.restore();
  const rr = rng(5); for (let i = 0; i < 40; i++) feather(540 + (rr() - 0.5) * 900 * z, 1560 + rr() * 30, rr() * 3, 1.2 * z);
  ctx.save(); ctx.translate(540, 1570); ctx.scale(z * 1.6, z * 1.6); hen({ plucked: 1, t, shake: 1, eye: "wide", pose: "crouch", dir: -1 }); ctx.restore();
  spot(540, 1450, lerp(700, 1100, u), 0.8);
};
// a9: the court waits for it to run — wide hall, the open door at the far end
S.a9 = (lt, D, t) => {
  setCam({ f: 1000, hz: 620, h: 900, cx: 0 }); cam(1 + lt * 0.01, 0, 0, 540, 900);
  hall({ t, doorGlow: true, crowd: [...courtRows(900, 5, { mood: (i) => (i % 2 ? "shock" : "look") }), [0, 1300, () => hen({ plucked: 1, t, shake: 1, eye: "wide", dir: -1 }), 0.9]] });
};
// a10: the king does something strange — low angle, slow push, a smile under the beard
S.a10 = (lt, D, t) => {
  setCam({ f: 1400, hz: 1300, h: 200 }); hall({ t, carpet: true }); dimHall(0.35);
  cam(1 + lt * 0.035, 0, 0, 540, 700);
  ctx.save(); ctx.translate(540, 2020); ctx.scale(1.95, 1.95); kingFront({ mood: lt > D * 0.4 ? "smirk" : "stern", t, glint: clamp(1 - Math.abs(lt - D * 0.6) * 3) }); ctx.restore();
  glowAt(540, 300, 500, "rgba(255,200,120,0.12)");
};
// kernels thrown at time t0 from (x0,y0): fall, bounce, settle on the floor
function kernels(t, t0, x0, y0, floorY, n = 9, seed = 1, eatenAfter = null) {
  for (let i = 0; i < n; i++) {
    const r = (k) => hash(seed * 97 + i * 7 + k), dt = t - t0 - r(9) * 0.35; if (dt < 0) continue;
    if (eatenAfter && t > eatenAfter[i]) continue;
    const vx = (r(1) - 0.5) * 420, g = 2600; let x = x0 + (r(2) - 0.5) * 60 + vx * Math.min(dt, 1.2), y = y0 + 0.5 * g * dt * dt;
    const tl = Math.sqrt(2 * (floorY - y0) / g);
    if (dt > tl) { const d2 = dt - tl, b = Math.abs(Math.sin(d2 * 9)) * Math.exp(-d2 * 5) * 70; y = floorY - b; x = x0 + (r(2) - 0.5) * 60 + vx * Math.min(tl + d2 * 0.25, 1.2); }
    kernel(x, y, 1.6, r(3) * 6 + dt * 4 * (dt < tl), dt > tl ? 1 : 0.4);
  }
}
const CORN = { x: 640, floor: 1560 };
// a11: a hand into the robe, then corn scattered on the floor
S.a11 = (lt, D, t) => {
  if (lt < D * 0.4) {
    setCam({ f: 1400, hz: 1100, h: 300 }); hall({ t }); dimHall(0.35);
    const reach = sm(lt / (D * 0.35));
    ctx.save(); ctx.translate(540, 1900); ctx.scale(1.55, 1.55); kingFront({ mood: "smirk", t, armR: -0.55 * reach }); ctx.restore();
  } else {
    closeBG(t);
    const rr = rng(5); for (let i = 0; i < 30; i++) feather(80 + rr() * 900, 1570 + rr() * 30, rr() * 3, 1.3);
    const open = lt > D * 0.55;
    ctx.save(); ctx.translate(CORN.x, 420); kingHand({ pose: open ? "drop" : "grip" }); ctx.restore();
    kernels(t, A("a11") + D * 0.55, CORN.x, 560, CORN.floor, 9, 1);
  }
};
// the hen on the stone floor, side view, with the corn ahead of it
function henFloor(t, x, o = {}) { ctx.save(); ctx.translate(x, CORN.floor + 10); ctx.scale(1.7, 1.7); hen({ plucked: 1, t, ...o }); ctx.restore(); }
// a12: it stops trembling; its eye finds the corn
S.a12 = (lt, D, t) => {
  cam(1.25, -60, -60, 540, 1400); closeBG(t);
  kernels(t, A("a11") + T.a11.dur * 0.55, CORN.x + 200, 560, CORN.floor, 9, 1);
  henFloor(t, 330, { shake: clamp(1 - lt / (D * 0.8)), eye: lt > D * 0.5 ? "open" : "wide", look: 1 });
};
// a13: it creeps over and eats — kernels vanish one by one
S.a13 = (lt, D, t) => {
  cam(1.1, 0, -40, 540, 1400); closeBG(t);
  const walkE = D * 0.45, x = lerp(330, 640, sm(lt / walkE));
  const eat = []; for (let i = 0; i < 9; i++) eat.push(A("a13") + walkE + i * (D * 0.5 / 9));
  kernels(t, A("a11") + T.a11.dur * 0.55, CORN.x + 200, 560, CORN.floor, 9, 1, eat);
  henFloor(t, x, lt < walkE ? { pose: "walk" } : { pose: Math.sin((lt - walkE) * 12) > 0 ? "peck" : "stand" });
};
// side-on hall for the walk across: columns + torches scroll past, stone floor line
function sideHall(scroll, t, floorY = 1500) {
  shape(() => ctx.rect(-500, -500, W + 1000, floorY + 500), grad(0, 0, 0, floorY, [[0, "#140f0d"], [1, "#2a211c"]]), 0);
  for (let i = -2; i < 6; i++) { const x = ((i * 520 - scroll) % 2600 + 2600) % 2600 - 600;
    shape(() => ctx.rect(x - 55, 0, 110, floorY), grad(x - 55, 0, x + 55, 0, [[0, "#1e1815"], [0.4, "#4a3f38"], [1, "#1a1412"]]), 3);
    const fl = 1 + 0.12 * Math.sin(t * 17 + i); glowAt(x + 90, 760, 420 * fl, "rgba(255,150,60,0.28)");
    shape(() => ctx.rect(x + 80, 760, 20, 70), "#3a2a1c", 2); shape(() => { ctx.moveTo(x + 72, 760); ctx.quadraticCurveTo(x + 90, 690 - 10 * fl, x + 108, 760); ctx.closePath(); }, "#ffb23a", 0);
    if (i % 2) { const bx = x + 260; shape(() => { ctx.moveTo(bx - 70, 200); ctx.lineTo(bx + 70, 200); ctx.lineTo(bx + 70, 640); ctx.lineTo(bx, 590); ctx.lineTo(bx - 70, 640); ctx.closePath(); }, "#6e1020", 3); crownMini(bx, 380); }
  }
  shape(() => ctx.rect(-500, floorY, W + 1000, 900), grad(0, floorY, 0, H, [[0, "#3a3533"], [1, "#4c4744"]]), 0); line(-500, floorY, W + 500, floorY, 4, "#0d0a09");
  shape(() => ctx.rect(-500, floorY + 8, W + 1000, 26), "#6e1424", 0);
}
function crownMini(x, y) { ctx.save(); ctx.translate(x, y); crown(0.4); ctx.restore(); }
// a14: he walks on and lets a few more grains fall
S.a14 = (lt, D, t) => {
  const sc = lt * 230; sideHall(sc, t);
  ctx.save(); ctx.translate(560, 1500); ctx.scale(1.25, 1.25); kingSide({ walk: 1, t, dir: -1, armF: 0.35, drop: lt > D * 0.4 ? 1 : 0 }); ctx.restore();
  // grains fall from his hand and stay behind on the floor (they scroll with the floor)
  for (let i = 0; i < 4; i++) { const td = D * 0.45 + i * 0.25, dt = lt - td; if (dt < 0) continue; const xh = 560 - 60 * 1.25 + (lt - td) * 230 * 0 ; const fx = 470 + (sc - (td * 230)) * -1 * -1; const y = Math.min(1500, 1080 + 0.5 * 2600 * dt * dt); kernel(470 + (lt - td) * 230 - i * 6, y - 8, 1.4, i, y >= 1500 ? 1 : 0.4); }
};
// a15: the hen comes after him
S.a15 = (lt, D, t) => {
  const sc = (T.a14.dur + lt) * 230; sideHall(sc, t);
  ctx.save(); ctx.translate(340, 1500); ctx.scale(1.0, 1.0); kingSide({ walk: 1, t, dir: -1, armF: 0.1 }); ctx.restore();
  for (let i = 0; i < 3; i++) kernel(700 + i * 60 + lt * 230 - lt * 230 * 0.0, 1492, 1.3, i, 1);
  ctx.save(); ctx.translate(lerp(900, 760, sm(lt / D)), 1500); ctx.scale(1.15, 1.15); hen({ plucked: 1, t, pose: "walk", dir: -1 }); ctx.restore();
};
// a16: all the way across the hall; then it presses itself against his boots
S.a16 = (lt, D, t) => {
  if (lt < D * 0.55) {
    setCam({ f: 1000, hz: 640, h: 1400, cx: 0 }); hall({ t, crowd: [...courtRows(800, 5, { mood: () => "shock" }),
      [lerp(-80, 60, lt / D), lerp(1300, 3600, sm(lt / (D * 0.55))), () => kingSide({ walk: 1, t, dir: 1 }), 1],
      [lerp(-80, 60, lt / D) - 40, lerp(1100, 3300, sm(lt / (D * 0.55))), () => hen({ plucked: 1, t, pose: "walk" }), 0.9]] });
  } else {
    const u = (lt - D * 0.55) / (D * 0.45);
    cam(1 + u * 0.05, 0, 0, 540, 1400);
    sideHall(0, t, 1640);
    const rr = rng(9); for (let i = 0; i < 26; i++) feather(rr() * 1080, 1650 + rr() * 20, rr() * 3, 1.2);
    // lower robe + boots, huge
    ctx.save(); ctx.translate(560, 1660); ctx.scale(2.6, 2.6); kingSide({ t, dir: 1 }); ctx.restore();
    ctx.save(); ctx.translate(700, 1660); ctx.scale(1.9, 1.9); ctx.rotate(-0.08); hen({ plucked: 1, t, eye: u > 0.4 ? "shut" : "open", dir: -1, pose: "crouch" }); ctx.restore();
  }
};
// a17: to his advisers: "that is how you control a people"
S.a17 = (lt, D, t) => {
  setCam({ f: 1000, hz: 900, h: 600 }); hall({ t, beams: false }); dimHall(0.3);
  const adv = []; for (let i = 0; i < 5; i++) adv.push([-520 + i * 260, 1500 + (i % 2) * 80, () => noble({ v: i, adviser: true, mood: i % 2 ? "fear" : "calm", look: 0 })]);
  adv.sort((a, b) => b[1] - a[1]).forEach((a) => atFloor(a[0], a[1], a[2], 1.1));
  ctx.save(); ctx.translate(560, 2060); ctx.scale(1.7, 1.7); kingFront({ mood: "speak", talk: lt > D * 0.4 ? talk(lt) : 0, t }); ctx.restore();
  ctx.save(); ctx.translate(820, 1900); ctx.scale(1.3, 1.3); hen({ plucked: 1, t, dir: -1, eye: "shut" }); ctx.restore();
};
// b1: "trauma bonding" — the king sinks into shadow, the hen stays lit
S.b1 = (lt, D, t) => {
  setCam({ f: 1000, hz: 900, h: 600 }); hall({ t, beams: false }); dimHall(0.3 + 0.5 * sm(lt / D));
  ctx.save(); ctx.translate(560, 2060); ctx.scale(1.7, 1.7); kingFront({ mood: "smirk", t }); ctx.restore();
  ctx.fillStyle = `rgba(5,3,3,${0.75 * sm(lt / (D * 0.7))})`; ctx.fillRect(-500, -500, W + 1000, H + 1000);
  ctx.save(); ctx.translate(820, 1900); ctx.scale(1.3, 1.3); hen({ plucked: 1, t, dir: -1, eye: "shut" }); ctx.restore();
  glowAt(820, 1760, 300, "rgba(255,190,140,0.18)");
  const k = pop(lt, D * 0.35);
  text("TRAUMA", 540, 560, 170, { font: "Inter Black", col: "#fff", k, stroke: 14, strokeCol: "#000" });
  text("BONDING", 540, 740, 170, { font: "Inter Black", col: "#e0313a", k: pop(lt, D * 0.45), stroke: 14, strokeCol: "#000" });
};
// ---- the modern half
const YOU = { skin: "#e9b48a", hair: "mod", hairCol: "#6b4426", outfit: "hoodie", top: "#5b7fbf", pants: "#3b4a6b" };
const BOSS = { skin: "#e0a47c", hair: "mod", hairCol: "#3a2a1e", outfit: "shirt", top: "#1d2740", pants: "#1d2740" };
function stage(t, col = "#16121a") { shape(() => ctx.rect(-500, -500, W + 1000, H + 1000), col, 0); shape(() => ctx.rect(-500, 1500, W + 1000, 800), "#221c24", 0); line(-500, 1500, W + 500, 1500, 4, "#000"); }
function bossHand(x, y, pose, s = 1) { ctx.save(); ctx.translate(x, y); ctx.scale(s, s); kingHand({ pose }); ctx.restore(); }
function icon(kind, x, y, s = 1) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  if (kind === "shield") { shape(() => { ctx.moveTo(0, -70); ctx.lineTo(60, -46); ctx.quadraticCurveTo(60, 40, 0, 76); ctx.quadraticCurveTo(-60, 40, -60, -46); ctx.closePath(); }, grad(0, -70, 0, 76, [[0, "#7fb0e8"], [1, "#2f5a9a"]]), 5); curve([[-22, 0], [-4, 20], [26, -18]], 9, "#fff"); }
  if (kind === "money") { for (let i = 0; i < 4; i++) { ell(0, 40 - i * 18, 56, 16, "#e7b93a", 4); } shape(() => ctx.roundRect(-70, -70, 90, 50, 6), "#6ab04c", 4); text("$", -25, -44, 40, { font: "Inter Black", col: "#2a5a1a" }); }
  if (kind === "medal") { poly([[-26, -80], [0, -30], [26, -80]], "#c0392b", 4); circ(0, 0, 50, grad(0, -50, 0, 50, [[0, "#ffe28a"], [1, "#b8861a"]]), 5); poly([[0, -26], [8, -8], [27, -8], [12, 4], [17, 24], [0, 12], [-17, 24], [-12, 4], [-27, -8], [-8, -8]], "#fff6d0", 3); }
  ctx.restore();
}
// b2: step one — take everything: security, money, self-respect (a hand snatches each)
S.b2 = (lt, D, t) => {
  stage(t); glowAt(540, 1100, 700, "rgba(255,220,170,0.14)");
  const grabs = [0.38, 0.58, 0.8].map((f) => f * D), kinds = ["shield", "money", "medal"], pos = [[250, 820], [540, 640], [830, 820]];
  let lost = 0; grabs.forEach((g, i) => { if (lt > g + 0.5) lost++; });
  ctx.save(); ctx.translate(540, 1500); ctx.scale(1.7, 1.7);
  person({ ...YOU, pose: lost >= 3 ? P("sad") : lost ? { aL: [0.3, 0.2], aR: [-0.3, -0.2], tilt: 0.05 * lost } : P("hold"), face: { mood: lost >= 2 ? "sad" : lost ? "worry" : "smile", tears: lost >= 3 ? 1 : 0 } }); ctx.restore();
  for (let i = 0; i < 3; i++) {
    const g = grabs[i], u = clamp((lt - g) / 0.5), up = clamp((lt - g - 0.5) / 0.6);
    const [x, y] = pos[i], bob = Math.sin(lt * 2 + i) * 10;
    if (lt < g + 0.5) icon(kinds[i], x, y + bob, 1.3);
    const hy = lerp(-200, y - 230, sm(u)) - sm(up) * 900;
    if (lt > g - 0.2 && up < 1) { bossHand(x, hy, u < 0.9 ? "open" : "grip", 0.8); if (u >= 0.9) icon(kinds[i], x, hy + 230, 1.0); }
    text(["SECURITY", "MONEY", "SELF-RESPECT"][i], x, y + 130, 44, { font: "Inter Black", col: lt < g + 0.5 ? "#fff" : "rgba(255,255,255,0.25)", k: pop(lt, g - 0.6) });
  }
};
// b3: step two — hand back a crumb; he kneels and takes it gratefully
S.b3 = (lt, D, t) => {
  stage(t); glowAt(540, 1200, 600, "rgba(255,220,170,0.12)");
  const drop = D * 0.35, dt = lt - drop;
  bossHand(736, lerp(-120, 260, sm(lt / drop)), dt > 0 ? "drop" : "grip", 0.9);
  const cy = dt > 0 ? Math.min(1105, 480 + 0.5 * 2600 * dt * dt) : 480;
  ctx.save(); ctx.translate(540, 1500); ctx.scale(1.7, 1.7);
  person({ ...YOU, sit: dt > 0.4, pose: dt > 0.4 ? { aL: [0.35, 2.2], aR: [-0.35, -2.2], tilt: 0.1 } : P("sad"), face: { mood: dt > 0.6 ? "smile" : "sad", look: [0, -0.8] } }); ctx.restore();
  ctx.save(); ctx.translate(736, cy); circ(0, 0, 26, "#e7b93a", 4); circ(0, 0, 16, null, 3); ctx.restore(); glowAt(736, cy, 160, "rgba(255,200,60,0.4)");
};
// b4: they forget who hurt them — a giant in a suit; the crown's shadow on the wall
S.b4 = (lt, D, t) => {
  stage(t, "#1a1620");
  ctx.save(); ctx.globalAlpha = 0.5; ctx.translate(760, 1500); ctx.scale(3.2, 3.2); ctx.filter = "blur(6px)"; ctx.fillStyle = "#000"; ctx.translate(-60, -40); crown(1.2); ctx.restore();
  ctx.save(); ctx.translate(720, 1500 + 600); ctx.scale(3.4, 3.4); person({ ...BOSS, pose: P("hips"), face: { mood: "smile", look: [-1, 0.6] } }); ctx.restore();
  ctx.save(); ctx.translate(250, 1500); ctx.scale(1.25, 1.25); person({ ...YOU, pose: P("hold"), face: { mood: "smile", look: [1, -1] } }); ctx.restore();
  ctx.save(); ctx.translate(250 + 20, 1500 - 40 * 1.25 * 4); circ(0, 0, 18, "#e7b93a", 3); ctx.restore();
};
// b5: they see you as the one who keeps them alive — he hugs the giant's leg (the hen at the boot, again)
S.b5 = (lt, D, t) => {
  stage(t, "#1a1620");
  ctx.save(); ctx.translate(640, 1500 + 900); ctx.scale(4.4, 4.4); person({ ...BOSS, pose: P("hips") }); ctx.restore();
  ctx.save(); ctx.translate(470, 1500); ctx.scale(1.3, 1.3); person({ ...YOU, pose: { aL: [1.6, 0.5], aR: [-1.4, -0.4], tilt: -0.15, lean: -0.08 }, face: { mood: "smile", blink: 1 } }); ctx.restore();
  // small echo: the hen against the boot, in a vignette
  const k = pop(lt, D * 0.4);
  if (k > 0) { ctx.save(); ctx.translate(860, 380); ctx.scale(k, k); circ(0, 0, 170, "#2a211c", 6); ctx.save(); ctx.beginPath(); ctx.arc(0, 0, 166, 0, PI * 2); ctx.clip(); shape(() => ctx.rect(-200, 60, 400, 200), "#3a3533", 0); ctx.translate(-30, 70); ctx.scale(0.55, 0.55); kingSide({ t }); ctx.translate(140, 0); ctx.scale(1.3, 1.3); hen({ plucked: 1, dir: -1, eye: "shut", t }); ctx.restore(); ctx.restore(); }
};
// b6: families, workplaces, whole nations — three quick scenes
S.b6 = (lt, D, t) => {
  const third = D / 3, i = Math.min(2, Math.floor(lt / third)), l = lt - i * third;
  if (i === 0) { homeSet(); ctx.save(); ctx.translate(380, 1000 + 520); ctx.scale(2.3, 2.3); person({ skin: "#d89a72", hair: "mod", hairCol: "#2a1a12", outfit: "shirt", top: "#7a4a3a", pants: "#3a3030", pose: P("point"), face: { mood: "angry", talk: talk(l) } }); ctx.restore(); ctx.save(); ctx.translate(830, 1000 + 120); ctx.scale(1.25, 1.25); person({ ...YOU, top: "#8a6aa8", pose: P("sad"), face: { mood: "sad" } }); ctx.restore(); }
  if (i === 1) { officeSet(); ctx.save(); ctx.translate(330, 1000 + 520); ctx.scale(2.3, 2.3); person({ ...BOSS, pose: P("point"), face: { mood: "angry", talk: talk(l) } }); ctx.restore(); ctx.save(); ctx.translate(800, 1000 + 120); ctx.scale(1.25, 1.25); person({ ...YOU, pose: P("tired"), face: { mood: "tired", sweat: 1 } }); ctx.restore(); }
  if (i === 2) { nationSet(t); ctx.save(); ctx.translate(540, 980 - 300); ctx.scale(0.55, 0.55); person({ ...BOSS, pose: P("wave", l), face: { mood: "smile" } }); ctx.restore();
    const rr = rng(3); for (let k = 0; k < 60; k++) { const x = rr() * 1200 - 60, y = 1100 + rr() * 500, s = 0.35 + (y - 1100) / 1500; ctx.save(); ctx.translate(x, y); ctx.scale(s, s); circ(0, -60, 26, "#1a1416", 0); ell(0, 20, 40, 60, "#1a1416", 0); if (k % 3 === 0) { line(30, -10, 50 + Math.sin(l * 6 + k) * 10, -90, 14, "#1a1416"); } ctx.restore(); } }
  const lab = ["FAMILIES", "WORKPLACES", "NATIONS"][i];
  ctx.save(); ctx.translate(540, 230); ctx.scale(pop(l, 0.05), pop(l, 0.05)); shape(() => ctx.roundRect(-230, -56, 460, 112, 18), "#e0313a", 6); text(lab, 0, 4, 76, { font: "Inter Black", col: "#fff" }); ctx.restore();
  shotFlash(l);
};
// b7: the hand that feeds you — then what it took: a mountain of feathers
S.b7 = (lt, D, t) => {
  const rev = D * 0.45, u = sm(clamp((lt - rev) / (D * 0.4)));
  shape(() => ctx.rect(-500, -500, W + 1000, H + 1000), "#0e0a0a", 0);
  // the mountain of feathers rises behind as the camera pulls back
  if (lt > rev - 0.2) {
    ctx.save(); ctx.translate(540, 1900); ctx.scale(lerp(0.4, 1, u), lerp(0.4, 1, u));
    const rr = rng(77); for (let i = 0; i < 420; i++) { const a = rr(), y = -rr() * 1300 * (1 - Math.abs(a - 0.5) * 1.9); const x = (a - 0.5) * 1500; if (y > 0) continue; feather(x, y, rr() * 6, 1.6 + rr() * 0.6, i % 5 ? "#efe3c8" : "#d8c7a4"); }
    ctx.restore();
    for (let i = 0; i < 6; i++) { const ff = (lt * 0.25 + i / 6) % 1; feather(100 + i * 170 + Math.sin(lt + i) * 40, lerp(-50, 1500, ff), lt + i, 1.6); }
  }
  // the hand, palm up, offering corn — shrinks as the mountain is revealed
  const hs = lerp(1.25, 0.45, u), hy = lerp(1500, 620, u);
  ctx.save(); ctx.translate(540, hy); ctx.rotate(PI); ctx.scale(hs, hs); kingHand({ pose: "palm" }); ctx.restore();
  for (let i = 0; i < 5; i++) kernel(540 + (i - 2) * 26 * hs, hy - 60 * hs - (i % 2) * 14 * hs, 1.8 * hs, i, 1);
  glowAt(540, hy - 60 * hs, 260 * hs, "rgba(255,200,60,0.35)");
};
// end card
let LOGO; const logoImg = new Image(); logoImg.src = "logo.svg"; logoImg.onload = () => (LOGO = logoImg);
S.end = (lt, D, t) => {
  shape(() => ctx.rect(-500, -500, W + 1000, H + 1000), "#0b0808", 0);
  glowAt(540, 900, 700, "rgba(224,49,58,0.18)");
  const k = pop(lt, 0.1);
  if (LOGO) { ctx.save(); ctx.translate(540, 820); ctx.scale(k, k); const w = 860, h = w * 290 / 2172; ctx.drawImage(LOGO, -w / 2, -h / 2, w, h); ctx.restore(); }
  text("orbitransfer.com", 540, 980, 64, { font: "Inter Black", col: "#ffd27a", k: pop(lt, 0.5) });
  text("NOW YOU KNOW", 540, 1140, 96, { font: "Inter Black", col: "#fff", k: pop(lt, 1.0), stroke: 10, strokeCol: "#000" });
  ctx.save(); ctx.translate(540, 1420); ctx.scale(0.9, 0.9); kernel(0, 0, 3, 0, 1); ctx.restore();
};

// ------------------------------------------------------------------ captions: 2–3 words at a time, timed by letters
function captions(t) {
  if (window.NOTEXT) return;
  let k = null; for (const key of KEYS) if (t >= T[key].at - 0.05 && t <= T[key].at + T[key].dur + 0.15) k = key;
  if (!k || k === "end") return;
  const L = T[k], words = L.text.split(" "), chunks = []; for (let i = 0; i < words.length;) { const n = words[i].length > 7 ? 2 : 3; chunks.push(words.slice(i, i + n).join(" ")); i += n; }
  const tot = chunks.reduce((a, c) => a + c.length + 2, 0); let a = L.at, c = chunks[chunks.length - 1], ca = a;
  for (const ch of chunks) { const d = L.dur * (ch.length + 2) / tot; if (t < a + d) { c = ch; ca = a; break; } a += d; }
  const KEY = /trauma|bonding|corn|feather|king|hen|control|everything|alive|hurt|first|nations|money|security|self-respect/i;
  const s = pop(t, ca, 0.18);
  ctx.save(); ctx.translate(540, 1410); ctx.scale(lerp(0.85, 1, s), lerp(0.85, 1, s));
  ctx.font = '78px "Inter Black"'; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.lineJoin = "round";
  const up = c.toUpperCase(); ctx.lineWidth = 16; ctx.strokeStyle = "#000"; ctx.strokeText(up, 0, 0);
  ctx.fillStyle = KEY.test(c) ? "#ffd23a" : "#fff"; ctx.fillText(up, 0, 0);
  ctx.restore();
}

// ------------------------------------------------------------------ boot + render
async function boot() {
  for (const [n, f] of [["Caveat Brush", "CaveatBrush-Regular.ttf"], ["Inter Black", "Inter-Black.otf"]]) { const ff = new FontFace(n, `url(fonts/${f})`); await ff.load(); document.fonts.add(ff); }
  await loadLines(); await new Promise((r) => { if (logoImg.complete) r(); else { logoImg.onload = () => { LOGO = logoImg; r(); }; logoImg.onerror = r; } }); if (logoImg.complete && logoImg.naturalWidth) LOGO = logoImg;
  window.ready = true;
}
const LEAD = 0.25;
window.render = (t) => {
  let k = KEYS[0];
  for (const key of KEYS) { if (!S[key]) continue; if (T[key].at - LEAD <= t) k = key; }
  const L = T[k], lt = t - L.at;
  begin(); ctx.save();
  try { S[k](lt, L.dur, t); } catch (e) { console.error(k, e); }
  ctx.restore();
  captions(t);
  if (t < 0.4) { ctx.fillStyle = `rgba(0,0,0,${1 - t / 0.4})`; ctx.fillRect(0, 0, W, H); }
  if (t > window.DURATION - 0.6) { ctx.fillStyle = `rgba(0,0,0,${clamp((t - window.DURATION + 0.6) / 0.6)})`; ctx.fillRect(0, 0, W, H); }
  finish(t);
};
boot();
