// hammer-film (owner 2026-12-17, a reference picture: "next this"): mode "hammer" — a steel hammer hangs from a pivot at the top
// of the tank and swings over a curved floor (an arc round the pivot, so the hammer's head skims it); a wedge stands on each end
// of the floor, its face pointing at the pivot. The hammer swings across and slams flush onto one wedge's face, then the other:
// one bang per swing (the music's beat). Every hit splits a ball; a ball caught between the head and a wedge is smashed in two.
// This is hammer-film's own copy of the engine (from swing-film v2).
// swing-film v2 (owner 2026-12-17, the second reference: a flat paddle hinged at the bottom of the V swings over and slams flush
// onto one plate, then the other — "add some satisfying music which properly syncs with each bang"): mode "paddle" below; this is
// swing-film's own copy of the overflow-film v4 engine.
// EVERY HIT SPLITS A BALL — v3 (owner 2026-12-17: a concrete wedge on the end of the bar, the balls split on it "until it
// overlaps 3 times; once it's done the entire structure is finished, including the circle"). From v3 this file is overflow-film's
// own (swing-film keeps its own copy of the v2 engine). Below: the v2 notes, still true for the filling part.
// Our own deterministic gravity sim, first written for two films (owner 2026-12-17: "two videos: one the arrow
// comes from up to down, the other is an inverted bell"):
//   mode "rod"  (overflow-film): a flat steel bar slides down from a block at the top of the tank to the bottom of its V floor
//   mode "bell" (swing-film):    an upside-down bell on a pivot at the bottom rocks side to side through the balls
// A round steel tank with a V floor and an opening at the top. Gravity on; balls bounce off the walls and each other. Every time
// the bar / bell hits a ball hard enough, that ball splits in two (the halves part by ±20°, next colour). The tank fills; when
// it is full the new balls have nowhere to go but up and out of the opening: it overflows, the balls pour down the outside and
// heap up on the floor.
// Position-based contacts (velocity = how far a ball actually moved), plus a bounce added back for real impacts, so the balls
// bounce when they fly and rest still in a heap. Fixed step, + − × ÷ and sqrt only (cos/sin of the swing come from a fixed
// polynomial): the same numbers in Node (sound events) and in Chromium (picture).
export const P = {
  W: 1080, H: 1920, CX: 540, CY: 860,
  R: 400, TW: 26,                  // tank: inside radius, wall thickness
  GAP: 0.99280863585386625,       // cos of the opening's half-angle (0.12 rad): the hole at the top is 96 px wide
  VY: 0.3, VA: 0.75,              // V floor: plates from the wall at CY + VY·R down to the apex at CY + VA·R
  b: 10,                           // ball radius
  GRAV: 1400, DT: 1 / 480, ITS: 4,
  EW: 0.95, EB: 0.93, VB: 70,      // restitution of the walls / between balls; below VB px/s a contact just rests (no bounce)
  EH: 0.9,                         // restitution of the hitter (bar / bell)
  VABS: 110,                       // a hit splits only if the hitter meets the ball at ≥ VABS px/s
  CD: 0.6,                         // a ball that just split must wait CD s before it can split again
  TD: 2.6,                         // the count may at most double every TD s (a budget of splits per second = n·ln2/TD)
  CA: 0.93937271284737889, SA: 0.34289780745545134,   // cos / sin of 0.35 rad: the halves part by ±20°
  FLOOR: 1300, VCAP: 1500,
  // v3: the tank is closed (no opening); a concrete wedge hangs on the bar (top edge WW px each side of the bar, point WH px
  // below); once the tank is measured full every ball touching the bar or wedge splits (paced: the count may grow ×2 per TDO s),
  // contacts soften so the crowd squeezes into itself, and at CRACKX × the full count the whole tank breaks apart
  OPEN: false, WW: 200, WH: 0,   // (WH is set from WW so the wedge's faces lie exactly along the V: see createSim)
  FULLHOLE: 0.004, TDO: 8, SOFT: 0.12, CRACKX: 4, HSQ: 260, SQDAMP: 0.97, VSQ: 260, VSQF: 900,
  KICK: 1.0, ITP: 4, VCAPB: 1300, FLOORB: 1912,   // (after the break: the balls pour down to the bottom edge of the screen)
  TOV: 7.5, NEND: 1e9,              // after the first ball spills out: splitting goes on TOV s (or to NEND balls), then it settles
  MAXB: 7600,
  // rod: the bar slides down from the cap (tip from YT0 to YT1 in TDN s, from ROD0 s), then hangs there; the first ball is
  // dropped in through the opening at DROP s
  TDN: 1.3, STAB0: 1e9, AMP: 320, PER: 1.5, BLKY: 362, YT0: 520, YT1: 830,
  // v4 (owner 2026-12-17: "the arrow should touch the exact bottom side, match the exact direction of it, come and smash down;
  // a ball there smashes and becomes two, and the 2 balls drop"): a press. From the top (tip YUP) it slams down in SLAM s until
  // the wedge sits flush in the V (GAPV px from it), holds HOLD s, rises in RISE s, waits; every SPER s
  PRESS: true, YUP: 610, SPER: 1.25, SLAM: 0.3, HOLD: 0.08, RISE: 0.5, GAPV: 7, KSQ: 1.6, VPOP: 260, EHW: 0.55,   // (the bar stops 74 px above the V: balls pass under it, both halves fill. Down to the floor it sealed
  //  the tank in two and every ball stayed on the side the first one fell into; ending 12 px above it wedged balls)
  ROD0: 0.2, DROP: 1.7, DX: 270, DROPY: 560,   // (DX: where the first ball drops in, px right of the bar; picked from a scan for a lively start)
 
  // the balls in the tank are kept lively: each one's energy (speed and height) eases toward E = GRAV·HREACH, i.e. on its own a
  // ball bounces up to HREACH px above the V's apex — below the opening, so nothing flies out: they only leave when it is full
  HREACH: 520, HFULL: 400, VFLY: 1, NSWIRL: 24, NOKEEP: 70, VUP: 120, VSIDE: 260, SPILLMAX: 340, OVERIN: 0.85,   // (a stray ball that bounces out early is not "overflow": that needs the tank ≥ 85 % full)   // (spin is taken out from NSWIRL balls on: one ball's own path is all "spin" about the centre)
  NFULL: 1080, KT: 0.02,   // … and lower as it fills (HFULL when NFULL balls are in): a full tank packs down instead of boiling over
  RW: 13,                     // the bar's half-width
  // bell: rocks ±BA rad with period BT about the pivot (the V apex); its outline in its own frame (y up = negative)
  BA: 0.75, BT: 1.8,
  // paddle: a tapered steel blade (half-width PW0 at the hinge, PW1 at the end, PLEN long) on a hinge above the V's apex; it lies
  // flush on a plate (GAPV off it), swings across in SWING s (speeding up: angle ∝ u²) and slams flush onto the other plate —
  // one bang every BEAT s (the music's beat), from PSTART s
  PDX: 170, PDROP: 0.5, HDX: 60, HDY: -60, PW0: 26, PW1: 70, PLEN: 340, BEAT: 0.75, SWING: 0.6, PSTART: 1.4, HUBX: 4,
  // hammer: pivot HP px below the inside top of the ring (hub HUBRH); the floor is a circle of radius RF round the pivot; the
  // head is a ring sector (radii HR1 = RF − GAPF and HR0 = HR1 − HH, half-width HW1 at its bottom) on a rod; the wedges' faces
  // lie along the lines at ±THW rad from straight down, from WR0 = HR0 − WTOP out to the floor; their top edges rise WRISE px to
  // the wall. The head rests flush on a face (GAPV px off), swings across (angle ∝ u²) and slams onto the other one
  HP: 34, HUBRH: 22, GRIPH: 12, SW1: 0.5, SQZ: 0.2, SQD: 0.028, RF: 620, GAPF: 7, HH: 150, HW1: 72, THW: 0.56, WTOP: 30, WRISE: 220, NARC: 6,
  MODE: "rod",
};
const LN2 = 0.6931471805599453;
// cos / sin for the bell's angle (|a| ≤ 1): Taylor to the 12th / 13th power — exact to 1e-12, and the same bits everywhere
function cs(a) { const a2 = a * a; let c = 1, s = a, tc = 1, ts = a;
  for (let k = 1; k <= 7; k++) { tc *= -a2 / ((2 * k - 1) * (2 * k)); ts *= -a2 / ((2 * k) * (2 * k + 1)); c += tc; s += ts; } return [c, s]; }
// a smooth 0→1 with zero speed at both ends (and its rate, per unit u)
const sm = (u) => u * u * (3 - 2 * u), dsm = (u) => 6 * u * (1 - u);
export const BELL = [[-12, 0], [-22, -70], [-40, -150], [-62, -215], [-74, -250], [74, -250], [62, -215], [40, -150], [22, -70], [12, 0]];   // closed outline (pivot at 0,0)
export function rodTip(p, t) {        // tip y (the wedge's top edge) and its speed (px/s, + = down)
  // v4, the press: slides down from the block to YUP, then strokes: slam (accelerating: y ∝ u²), hold flush in the V, rise
  // (smooth), wait at the top
  const u = (t - p.ROD0) / p.TDN; if (u <= 0) return [p.YT0, 0]; if (u < 1) return [p.YT0 + (p.YUP - p.YT0) * sm(u), (p.YUP - p.YT0) * dsm(u) / p.TDN];
  const t1 = t - p.ROD0 - p.TDN, S = p.YDN - p.YUP; if (t1 < p.SPER * 0.5) return [p.YUP, 0];   // (a beat at the top first)
  const ph = (t1 - p.SPER * 0.5) % p.SPER;
  if (ph < p.SLAM) { const v = ph / p.SLAM; return [p.YUP + S * v * v, 2 * S * v / p.SLAM]; }
  if (ph < p.SLAM + p.HOLD) return [p.YDN, 0];
  if (ph < p.SLAM + p.HOLD + p.RISE) { const v = (ph - p.SLAM - p.HOLD) / p.RISE; return [p.YDN - S * sm(v), -S * dsm(v) / p.RISE]; }
  return [p.YUP, 0]; }
export function slamTimes(p, t) {     // when the wedge lands in the V (for the sound and the picture), up to t
  const out = []; let k = p.ROD0 + p.TDN + p.SPER * 0.5 + p.SLAM; while (k <= t) { out.push(k); k += p.SPER; } return out; }
export function paddleAng(p, t) {     // angle (rad, + = leaning right) and rate; p.AMAX is set in createSim
  const A = p.AMAX; if (t < p.PSTART) return [-A, 0];
  const k = Math.floor((t - p.PSTART) / p.BEAT), ph = t - p.PSTART - k * p.BEAT, s0 = k % 2 === 0 ? -1 : 1;
  if (ph >= p.SWING) return [-s0 * A, 0];
  const u = ph / p.SWING; return [s0 * A - 2 * s0 * A * u * u, -2 * s0 * A * 2 * u / p.SWING]; }
// hammer v3 (owner 2026-12-18: "I should see a ball getting squeezed"): swings across fast (angle ∝ u², SW1 s) to SQD rad short of
// the wedge, then presses the rest slowly (SQZ s, slowing to a stop) — a caught ball is seen flattened before the slam crushes it
export function hammerAng(p, t) {
  const A = p.AMAX; if (t < p.PSTART) return [-A, 0];
  const k = Math.floor((t - p.PSTART) / p.BEAT), ph = t - p.PSTART - k * p.BEAT, s0 = k % 2 === 0 ? -1 : 1, D = 2 * A - p.SQD;
  if (ph >= p.SW1 + p.SQZ) return [-s0 * A, 0];
  if (ph < p.SW1) { const u = ph / p.SW1; return [s0 * A - s0 * D * u * u, -s0 * 2 * D * u / p.SW1]; }
  const v = (ph - p.SW1) / p.SQZ; return [s0 * A - s0 * (D + p.SQD * (1 - (1 - v) * (1 - v))), -s0 * p.SQD * 2 * (1 - v) / p.SQZ]; }
export function bangTimes(p, t) { const out = []; for (let k = 0; ; k++) { const tb = p.PSTART + k * p.BEAT + p.SWING; if (tb > t) return out; out.push(tb); } }
export const PADDLE = (p) => [[-p.PW0, 0], [-p.PW1, -p.PLEN], [p.PW1, -p.PLEN], [p.PW0, 0]];
export function bellAng(p, t) {       // angle (rad, + = clockwise on screen) and rate: a sine sweep, made from the polynomial
  const ph = (t / p.BT) % 1, u = 2 * Math.PI * ph; const [c, s] = csBig(u); const ramp = t < 1 ? sm(t) : 1, dr = t < 1 ? dsm(t) : 0;
  return [p.BA * s * ramp, p.BA * (c * 2 * Math.PI / p.BT * ramp + s * dr)]; }
function csBig(u) { // u in [0, 2π): reduce to |a| ≤ π/4 by quadrant, then the polynomial
  const q = Math.floor(u / (Math.PI / 2) + 0.5), a = u - q * (Math.PI / 2), [c, s] = cs(a);
  switch (((q % 4) + 4) % 4) { case 0: return [c, s]; case 1: return [-s, c]; case 2: return [-c, -s]; default: return [s, -c]; } }

export function createSim(opt = {}) {
  const p = Object.assign({}, P, opt), b = p.b, N = p.MAXB, R = p.R, CX = p.CX, CY = p.CY;
  const x = new Float64Array(N), y = new Float64Array(N), vx = new Float64Array(N), vy = new Float64Array(N), ox = new Float64Array(N), oy = new Float64Array(N);
  const hold = new Int8Array(N), pin = new Uint8Array(N), caught = new Int8Array(N), sq = new Float32Array(N).fill(1), sqs = new Int8Array(N), kx = new Float64Array(N), ky = new Float64Array(N), gen = new Int32Array(N), born = new Float64Array(N), last = new Float64Array(N), out = new Uint8Array(N), gone = new Uint8Array(N), hit = new Float64Array(N);
  const S = { sq, sqs, p, n: 0, t: 0, step: 0, dbl: 0, splits: 0, tok: 2, over: -1, stop: -1, nout: 0, x, y, vx, vy, gen, born, last, out, gone, hit, ev: [], tip: p.YT0, tipv: 0, ang: 0, angv: 0, full: -1, fullN: -1, crack: -1, stiff: 1, holes: 1 };
  const CS = 2 * b + 0.5, GX0 = -40, GY0 = -200, GW = Math.ceil((p.W + 80) / CS), GH = Math.ceil((p.H + 400) / CS);
  const head = new Int32Array(GW * GH), next = new Int32Array(N);
  const cell = (xx, yy) => { const i = Math.min(GW - 1, Math.max(0, Math.floor((xx - GX0) / CS))), j = Math.min(GH - 1, Math.max(0, Math.floor((yy - GY0) / CS))); return j * GW + i; };
  function rebuild() { head.fill(-1); for (let i = 0; i < S.n; i++) { const c = cell(x[i], y[i]); next[i] = head[c]; head[c] = i; } }
  function add(xx, yy, ux, uy, g) { const i = S.n++; x[i] = xx; y[i] = yy; ox[i] = xx; oy[i] = yy; vx[i] = ux; vy[i] = uy; gen[i] = g; born[i] = S.t; last[i] = S.t; return i; }
  // static walls: the V plates (segments), the tank's lips at the opening (points)
  const sx = R * Math.sqrt(1 - p.VY * p.VY);
  const PL = [CX - sx, CY + p.VY * R], PR = [CX + sx, CY + p.VY * R]; let PA = [CX, CY + p.VA * R];
  // v4: the wedge's lower faces run exactly along the V plates (same slope); at the bottom of a stroke they sit GAPV px off them
  const VLEN = Math.sqrt(sx * sx + (PA[1] - PL[1]) * (PA[1] - PL[1])), VC = sx / VLEN, VS = (PA[1] - PL[1]) / VLEN;
  p.WH = p.WW * VS / VC; p.YDN = PA[1] - p.GAPV / VC - p.WH; S.tip = p.YT0;
  // paddle: its faces lean out by phi from its middle line; flush on a plate when angle = 90° − slope − phi; the hinge sits
  // high enough above the apex that a flush face is GAPV off the plate; the hub round it touches both plates
  { const dw = p.PW1 - p.PW0, fl = Math.sqrt(dw * dw + p.PLEN * p.PLEN), cph = p.PLEN / fl, sph = dw / fl;
    const sA = VC * cph - VS * sph;        // sin(AMAX) = cos(slope + phi)
    let a = 1; for (let k = 0; k < 40; k++) { const [c, s] = cs(a); a -= (s - sA) / c; } p.AMAX = a;
    p.PDY = (p.GAPV + p.PW0 * cph) / VC; p.P0 = [CX, PA[1] - p.PDY]; p.HUBR = p.PDY * VC - 3 + p.HUBX; }
  // hammer: the pivot, the head (its outline in its own frame: u across, v down from the pivot), the wedges, the floor's bottom
  const WG = [];
  if (p.MODE === "hammer") {
    const P0 = [CX, CY - R + p.HP]; p.P0 = P0; p.HUBR = p.HUBRH; p.HR1 = p.RF - p.GAPF; p.HR0 = p.HR1 - p.HH;
    let f = 0.1; for (let k = 0; k < 40; k++) { const [c, s] = cs(f); f -= (s - p.HW1 / p.HR1) / c; } p.PHI = f;
    const [cW, sW] = cs(p.THW); p.cW = cW; p.sW = sW; p.GAMMA = p.GAPV / ((p.HR0 + p.HR1) / 2); p.AMAX = p.THW - p.PHI - p.GAMMA; p.WR0 = p.HR0 - p.WTOP;
    const HD = []; { const [c, s] = cs(p.PHI); HD.push([-p.HR0 * s, p.HR0 * c]); }
    for (let k = 0; k <= p.NARC; k++) { const [c, s] = cs(-p.PHI + 2 * p.PHI * k / p.NARC); HD.push([p.HR1 * s, p.HR1 * c]); }
    { const [c, s] = cs(p.PHI); HD.push([p.HR0 * s, p.HR0 * c]); } p.HD = HD;
    for (let sg = -1; sg <= 1; sg += 2) { const F0 = [P0[0] + sg * p.WR0 * sW, P0[1] + p.WR0 * cW], F1 = [P0[0] + sg * p.RF * sW, P0[1] + p.RF * cW];
      const wy = F0[1] - p.WRISE, W0 = [CX + sg * Math.sqrt(R * R - (wy - CY) * (wy - CY)), wy]; WG.push({ sg, F0, F1, W0 }); }
    p.WG = WG; PA = [CX, P0[1] + p.RF]; }
  const LIPY = CY - (R + p.TW / 2) * p.GAP, LIPX = (R + p.TW / 2) * Math.sqrt(1 - p.GAP * p.GAP);
  S.geo = { WG, PL, PA, PR, LIPX, LIPY, WH: p.WH, YDN: p.YDN, AMAX: p.AMAX, P0: p.P0, HUBR: p.HUBR, VC, VS }; const GEO_TOP = CY - R + p.NOKEEP;   // (no keeping-lively in the top NOKEEP px: what is pushed out there just spills)
  // push ball i out of a capsule (segment a→b, radius r), moving with velocity (wx, wy) at the contact; e: restitution.
  // Returns the approach speed if it touched (≥ 0), else −1. Positions are moved; the bounce is stored in kx/ky for the end of the step.
  function capsule(i, ax, ay, bx, by, r, wx, wy, e, first) {
    const ex = bx - ax, ey = by - ay, L2 = ex * ex + ey * ey; let u = L2 > 0 ? ((x[i] - ax) * ex + (y[i] - ay) * ey) / L2 : 0; u = u < 0 ? 0 : u > 1 ? 1 : u;
    const qx = ax + ex * u, qy = ay + ey * u, dx = x[i] - qx, dy = y[i] - qy, d2 = dx * dx + dy * dy, rr = r + b;
    if (d2 >= rr * rr) return -1;
    let nx, ny; if (d2 > 1e-12) { const d = Math.sqrt(d2); nx = dx / d; ny = dy / d; } else { const L = Math.sqrt(L2); nx = -ey / L; ny = ex / L; }
    const d = Math.sqrt(d2); x[i] += nx * (rr - d); y[i] += ny * (rr - d); S.tn = [nx, ny];
    if (!first) return 0;
    const vn = (vx[i] - wx) * nx + (vy[i] - wy) * ny;           // the ball's speed into the wall, before this step (relative)
    if (vn >= 0) return 0;
    if (-vn > p.VB) { kx[i] -= e * vn * nx; ky[i] -= e * vn * ny; }
    S.cn = [nx, ny]; return -vn; }
  // a split: ball i was just hit (normal nx, ny); after the bounce its velocity is (ux, uy). Two halves part by ±20°.
  function split(i, nx, ny, v) {
    if (!canSplit(i)) return;
    S.tok -= 1;
    const ux = vx[i] + kx[i], uy = vy[i] + ky[i];   // (not used for direction when slow: then it leaves along the normal)
    const sp = Math.sqrt(ux * ux + uy * uy), wx = sp > 1 ? ux : nx * v, wy = sp > 1 ? uy : ny * v;
    const tx = -ny, ty = nx;
    const ax = wx * p.CA - wy * p.SA, ay = wx * p.SA + wy * p.CA, bx = wx * p.CA + wy * p.SA, by = -wx * p.SA + wy * p.CA;
    const sg = (ax - bx) * tx + (ay - by) * ty > 0 ? 1 : -1, g = gen[i] + 1, x0 = x[i], y0 = y[i];
    x[i] = x0 - sg * tx * b * 0.9; y[i] = y0 - sg * ty * b * 0.9; gen[i] = g; last[i] = S.t;
    const j = add(x0 + sg * tx * b * 0.9, y0 + sg * ty * b * 0.9, 0, 0, g); out[j] = out[i];
    // the halves leave with ±20° turned copies of the bounced velocity: stored as the kick on top of where they move
    kx[i] = bx - vx[i]; ky[i] = by - vy[i]; ox[j] = x[j]; oy[j] = y[j]; vx[j] = 0; vy[j] = 0; kx[j] = ax; ky[j] = ay; hit[j] = -1;
    S.splits++; S.ev.push({ k: "split", t: S.t, x: x0, y: y0, nx, ny, g, n: S.n, v });
    counted(); }
  // hammer: ONLY a smash splits, and EVERY smashed ball splits — no budget, no cooldown; once per swing (not a half that already
  // split in this same swing). (Owner 2026-12-17 on jaws: "if 4 balls are smashed it should be 8" — a hidden budget broke that.)
  function canSmash(i) { return !(S.stop >= 0 || S.crack >= 0 || S.n >= p.MAXB || last[i] >= S.strT); }
  function canSplit(i) { if (p.MODE === "hammer") return canSmash(i); return !(S.stop >= 0 || S.crack >= 0 || S.n >= p.MAXB || S.t - last[i] < p.CD || S.tok < 1); }
  function counted() { while (S.n >= 2 * (1 << S.dbl)) { S.dbl++; S.ev.push({ k: "double", t: S.t, d: S.dbl, n: 1 << S.dbl }); }
    if (S.fullN > 0 && S.n >= p.CRACKX * S.fullN && S.crack < 0) { S.crack = S.t; S.stop = S.t; S.ev.push({ k: "crack", t: S.t, n: S.n });
      for (let k = 0; k < S.n; k++) { vx[k] += p.KICK * (x[k] - CX); vy[k] += p.KICK * (y[k] - CY); } } }
  // smashed under the wedge: out past its edge (along the plate, at a1), popping up and out; two halves if it may split
  function smash(i, tx, ty, nx, ny, a1) {
    const x0 = x[i], y0 = y[i], ok = canSplit(i), h = b + 3.5;
    const put = (k, a, up) => { x[k] = PA[0] + tx * a + nx * h; y[k] = PA[1] + ty * a + ny * h; ox[k] = x[k]; oy[k] = y[k]; vx[k] = 0; vy[k] = 0;
      kx[k] = tx * p.VPOP + nx * up; ky[k] = ty * p.VPOP + ny * up; };
    put(i, a1, p.VPOP * 0.9);
    if (!ok) return;
    S.tok -= 1; const g = gen[i] + 1; gen[i] = g; last[i] = S.t;
    const j = add(x[i], y[i], 0, 0, g); put(j, a1 + 2 * b + 1, p.VPOP * 1.4); hit[j] = -1;
    S.splits++; S.ev.push({ k: "split", t: S.t, x: x0, y: y0, nx: -nx, ny: -ny, g, n: S.n, v: 300, sm: 1 }); counted(); }
  // hammer: smashed between the head and wedge sg: out above the head, up along the wedge's face, popping up and away from it
  function smashH(i, sg) {
    // v3 (owner 2026-12-18: "if it crushes the ball on the left side, the split balls should come out of the other end" — the far
    // bottom corner of the head): the halves squirt out under the head's far side at the floor, laid in a few rows up that side and
    // outward, and shoot away along the floor
    const P0 = p.P0, [c, sn] = S.cs, x0 = x[i], y0 = y[i], ok = canSmash(i), aw = -sg;
    const put = (k, m) => { const r = m % 5, col = ((m / 5) | 0) % 8, v = p.HR1 - b - 1 - r * 2.1 * b, u = aw * (v * p.HW1 / p.HR1 + b + 4 + col * 2.1 * b);
      x[k] = P0[0] + u * c + v * sn; y[k] = P0[1] - u * sn + v * c; ox[k] = x[k]; oy[k] = y[k]; vx[k] = 0; vy[k] = 0; S.sq[k] = 1;
      kx[k] = aw * c * p.VPOP * 1.5 - sn * p.VPOP * 0.35; ky[k] = -aw * sn * p.VPOP * 1.5 - c * p.VPOP * 0.35; };
    const m = S.bitN; S.bitN += ok ? 2 : 1; put(i, m);
    if (!ok) return;
    const g = gen[i] + 1; gen[i] = g; last[i] = S.t;
    const jj = add(x[i], y[i], 0, 0, g); put(jj, m + 1); hit[jj] = -1; last[jj] = S.t;
    S.splits++; S.ev.push({ k: "split", t: S.t, x: x0, y: y0, nx: sg * p.cW, ny: -p.sW, g, n: S.n, v: 300, sm: 1 }); counted(); }
  function hitter(i, first) {
    if (p.MODE === "rod") {
      const tip = S.tip, w = S.tipv, top = -120;
      // a plain flat steel bar (owner 2026-12-17: "it should not look like the arrow"; the reference has a flat bar from the cap
      // to the floor): its sides are flat, its bottom end rounded off (hidden by the foot drawn there); moves only straight down
      // v3: the bar ends at the wedge's top edge; the wedge is a concrete triangle (its three edges, closed: nothing gets inside)
      let best = capsule(i, CX, top, CX, tip, p.RW, 0, w, p.EH, first), tn = best >= 0 ? S.tn : null, cn = S.cn;
      const L = [CX - p.WW, tip], Rr = [CX + p.WW, tip], A = [CX, tip + p.WH];
      for (const [a, c] of [[L, Rr], [L, A], [Rr, A]]) { const v = capsule(i, a[0], a[1], c[0], c[1], 4, 0, w, p.EHW, first); if (v >= 0 && v >= best) { best = v; tn = S.tn; cn = S.cn; } }
      S.tn = tn; S.cn = cn;
      // v4: under a lower face of the wedge (between it and the V plate under it, which is parallel). While the wedge comes down,
      // what it presses is squeezed out sideways along the plate; what is still under it when the gap gets thinner than a ball
      // is smashed: it splits in two and both halves pop out past the wedge's edge and drop (a ball that may not split now — it
      // split a moment ago, or the pace is used up — is only pushed out)
      if (S.crack < 0) for (let sg = -1; sg <= 1; sg += 2) {
        const tx = sg * VC, ty = -VS, nx = -sg * VS, ny = -VC;                 // t: along the plate, outward-up; n: off it, up
        const qx = x[i] - PA[0], qy = y[i] - PA[1], al = qx * tx + qy * ty, hV = qx * nx + qy * ny;
        const D = VC * (PA[1] - tip - p.WH), aA = VS * (PA[1] - tip - p.WH), FL = p.WW / VC;
        if (al < aA - b || al > aA + FL || hV > D) continue;
        if (D - 7 < 2 * b - 0.5) { smash(i, tx, ty, nx, ny, aA + FL + b + 3); break; }
        if (w > 0 && hV + b > D - 5) { const m = w * p.DT * p.KSQ / p.ITS; x[i] += tx * m; y[i] += ty * m; } }
      return best; }
    if (p.MODE === "hammer") {
      const w = S.angv, P0 = p.P0, HW = S.hw; let best = -1, tn = null, cn = null;
      // v3 (owner 2026-12-18: "I should see a ball getting squeezed"): a ball touching both the closing head and the wedge is held in
      // the gap — kept on its middle line, moving with it, flattened to the gap's width (sq = gap / ball width, drawn squashed) —
      // until the slam crushes it. It is not pushed out by either face.
      if (S.crack < 0 && w !== 0) { const sg = w > 0 ? 1 : -1, [cH, sH] = sg < 0 ? S.csL : S.csR, qx = x[i] - P0[0], qy = y[i] - P0[1];
        const dh = sg * (qx * cH - qy * sH), al = qx * sH + qy * cH, dw = qy * p.sW - sg * qx * p.cW, gp = dh + dw;
        // (and in the slow press every ball caught on this side and still in the grip is locked where it is: it cannot slip out)
        if (S.press && caught[i] === sg && dw > -b && dh > -p.GRIPH * b && al > p.HR0 - p.GRIPH * b && al < p.HR1 + b) pin[i] = 1;
        if (hold[i] === sg || (dh > -3 && dw > -3 && al > p.HR0 - 2 && al < p.HR1 + 2 && gp < 2 * b + 6)) { hold[i] = sg;   // (once held, held till the slam)
          const m = (dh - dw) / 2, nx = -sg * p.cW, ny = p.sW; x[i] += nx * m; y[i] += ny * m;          // onto the middle of the gap
          caught[i] = sg; S.sq[i] = Math.max(0.3, Math.min(1, gp / (2 * b))); S.sqs[i] = sg;
          kx[i] = 0; ky[i] = 0; vx[i] = w * (y[i] - P0[1]) * 0.5; vy[i] = -w * (x[i] - P0[0]) * 0.5; return -1; } }
      const wx = w * (y[i] - P0[1]), wy = -w * (x[i] - P0[0]);          // the hammer's velocity at the ball (ω × r)
      for (let k = 0; k < HW.length; k++) { const A = HW[k], B = HW[(k + 1) % HW.length];
        const v = capsule(i, A[0], A[1], B[0], B[1], 5, wx, wy, p.EHW, first); if (v >= 0 && v >= best) { best = v; tn = S.tn; cn = S.cn; } }
      { const v = capsule(i, P0[0], P0[1], S.rodE[0], S.rodE[1], p.RW, wx, wy, p.EHW, first); if (v >= 0 && v >= best) { best = v; tn = S.tn; cn = S.cn; } }
      capsule(i, P0[0], P0[1], P0[0], P0[1], p.HUBR, 0, 0, p.EW, first);                      // the hub
      // the head is solid: a ball that ended up inside it (pinned between it and the floor) is put out through its nearer side
      { const [c, sn] = S.cs, qx = x[i] - P0[0], qy = y[i] - P0[1], u = qx * c - qy * sn, v = qx * sn + qy * c, hw = v * p.HW1 / p.HR1;
        if (v > p.HR0 - b && v < p.HR1 && u > -hw - b && u < hw + b) { const tu = (u >= 0 ? hw + b + 5 : -hw - b - 5) - u; x[i] += tu * c; y[i] -= tu * sn; } }
      S.tn = tn; S.cn = cn;
      // between a side of the head and the wedge it swings onto: squeezed up (toward the pivot) while it closes; smashed (split,
      // both halves pop out above the head) when the gap there is thinner than a ball
      if (S.crack < 0) { const qx = x[i] - P0[0], qy = y[i] - P0[1];
        for (let sg = -1; sg <= 1; sg += 2) { const [cH, sH] = sg < 0 ? S.csL : S.csR;
          const dh = sg * (qx * cH - qy * sH); if (dh < 0) continue;                       // past the head's side, toward the wedge
          const al = qx * sH + qy * cH; if (al < p.HR0 - b || al > p.HR1 + b) continue;
          const dw = qy * p.sW - sg * qx * p.cW; if (dw < 0) continue;                    // still in front of the wedge's face
          if (sg * w > 0) caught[i] = sg;                                                  // in the closing gap: caught
        } }   // (v2: no squeeze-out — a caught ball is not let slip out; v3: it is crushed at the slam, held squeezed till then)
      return best; }
    if (p.MODE === "paddle") {
      const [c, s] = S.cs, w = S.angv, P0 = p.P0, PD = S.pad; let best = -1, tn = null, cn = null;
      const wx = -w * (y[i] - P0[1]), wy = w * (x[i] - P0[0]);          // the paddle's velocity at the ball (ω × r)
      for (let k = 0; k < 4; k++) { const A = PD[k], B = PD[(k + 1) % 4];
        const v = capsule(i, P0[0] + A[0] * c - A[1] * s, P0[1] + A[0] * s + A[1] * c, P0[0] + B[0] * c - B[1] * s, P0[1] + B[0] * s + B[1] * c, 5, wx, wy, p.EHW, first);
        if (v >= 0 && v >= best) { best = v; tn = S.tn; cn = S.cn; } }
      capsule(i, P0[0], P0[1], P0[0], P0[1], p.HUBR, 0, 0, p.EW, first);                      // the hub
      S.tn = tn; S.cn = cn;
      // between a face and the plate it swings onto: squeezed out along the plate while it closes; smashed (split, both halves
      // out past the paddle's end) when the gap there is thinner than a ball
      if (S.crack < 0) for (let sg = -1; sg <= 1; sg += 2) {
        const tx = sg * VC, ty = -VS, nx = -sg * VS, ny = -VC;
        const A = PD[sg < 0 ? 0 : 3], B = PD[sg < 0 ? 1 : 2];
        const e0x = P0[0] + A[0] * c - A[1] * s - PA[0], e0y = P0[1] + A[0] * s + A[1] * c - PA[1], e1x = P0[0] + B[0] * c - B[1] * s - PA[0], e1y = P0[1] + B[0] * s + B[1] * c - PA[1];
        const a0 = e0x * tx + e0y * ty, h0 = e0x * nx + e0y * ny, a1 = e1x * tx + e1y * ty, h1 = e1x * nx + e1y * ny;
        if (a1 < a0 + 1) continue;
        const qx = x[i] - PA[0], qy = y[i] - PA[1], al = qx * tx + qy * ty, hV = qx * nx + qy * ny;
        if (al < a0 - b || al > a1) continue;
        const u = al < a0 ? 0 : (al - a0) / (a1 - a0), hf = h0 + (h1 - h0) * u; if (hV > hf) continue;
        if (hf - 8 < 2 * b - 0.5) { smash(i, tx, ty, nx, ny, a1 + b + 3); break; }
        if (sg * w > 0 && hV + b > hf - 6) { const m = sg * w * (al > 0 ? al : 0) * p.DT * p.KSQ / p.ITS; x[i] += tx * m; y[i] += ty * m; } }
      return best; }
    // bell: its outline rotated about the pivot (the V apex); the velocity of a point is ω × r
    const [c, s] = S.cs, w = S.angv, pxp = PA[0], pyp = PA[1] - 6; let best = -1;
    for (let k = 0; k < BELL.length; k++) { const A = BELL[k], B = BELL[(k + 1) % BELL.length];
      const ax = pxp + A[0] * c - A[1] * s, ay = pyp + A[0] * s + A[1] * c, bx = pxp + B[0] * c - B[1] * s, by = pyp + B[0] * s + B[1] * c;
      // velocity at the ball's place: ω × (ball − pivot)
      const wx = -w * (y[i] - pyp), wy = w * (x[i] - pxp);
      const v = capsule(i, ax, ay, bx, by, 5, wx, wy, p.EH, first); if (v > best) best = v; }
    return best; }
  function walls(i, first) {
    const dx = x[i] - CX, dy = y[i] - CY, d2 = dx * dx + dy * dy, ri = R - b, ro = R + p.TW + b;
    if (d2 > ri * ri && d2 < ro * ro) { const d = Math.sqrt(d2), nx = dx / d, ny = dy / d;
      if (p.OPEN && -ny > p.GAP) { // in the opening: only the two lips stop it
        capsule(i, CX - LIPX, LIPY, CX - LIPX, LIPY, p.TW / 2, 0, 0, p.EW, first); capsule(i, CX + LIPX, LIPY, CX + LIPX, LIPY, p.TW / 2, 0, 0, p.EW, first); }
      else if (!out[i] || (!p.OPEN && d2 > ri * ri && p.MODE === "hammer")) { out[i] = 0; x[i] = CX + nx * ri; y[i] = CY + ny * ri; const vn = vx[i] * nx + vy[i] * ny; if (first && vn > p.VB) { kx[i] -= (1 + p.EW) * vn * nx * 0 + p.EW * vn * nx; ky[i] -= p.EW * vn * ny; } }
      else { x[i] = CX + nx * ro; y[i] = CY + ny * ro; const vn = vx[i] * nx + vy[i] * ny; if (first && vn < -p.VB) { kx[i] -= p.EW * vn * nx; ky[i] -= p.EW * vn * ny; } } }
    if (p.MODE === "rod") capsule(i, CX - 44, p.BLKY, CX + 44, p.BLKY, 24, 0, 0, p.EW, first);   // the motor block the rod hangs from
    if (p.MODE === "hammer") { if (out[i]) return;
      // the floor: a circle of radius RF round the pivot (the balls stay inside it)
      const P0 = p.P0, qx = x[i] - P0[0], qy = y[i] - P0[1], q2 = qx * qx + qy * qy, rf = p.RF - b;
      if (q2 > rf * rf) { const d = Math.sqrt(q2), nx = qx / d, ny = qy / d; x[i] = P0[0] + nx * rf; y[i] = P0[1] + ny * rf; const vn = vx[i] * nx + vy[i] * ny; if (first && vn > p.VB) { kx[i] -= p.EW * vn * nx; ky[i] -= p.EW * vn * ny; } }
      // the wedges: the face and the top edge; a ball that got in behind the face is put back in front of it
      for (const Wd of WG) { capsule(i, Wd.F0[0], Wd.F0[1], Wd.F1[0], Wd.F1[1], 3, 0, 0, p.EW, first); capsule(i, Wd.W0[0], Wd.W0[1], Wd.F0[0], Wd.F0[1], 3, 0, 0, p.EW, first);
        const sg = Wd.sg, rx = x[i] - P0[0], ry = y[i] - P0[1], dw = ry * p.sW - sg * rx * p.cW, al = sg * rx * p.sW + ry * p.cW;
        if (dw < 0 && al > p.WR0) { const ex = Wd.W0[0] - Wd.F0[0], ey = Wd.W0[1] - Wd.F0[1], cr = ex * (y[i] - Wd.F0[1]) - ey * (x[i] - Wd.F0[0]);
          if (sg * cr > 0) { const m = b + 3 - dw; x[i] += -sg * p.cW * m; y[i] += p.sW * m; } } }
      return; }
    if (!out[i]) { capsule(i, PL[0], PL[1], PA[0], PA[1], 3, 0, 0, p.EW, first); capsule(i, PA[0], PA[1], PR[0], PR[1], 3, 0, 0, p.EW, first); }
    else { // outside: the floor and the screen edges
      if (y[i] > p.FLOOR - b) { if (first && vy[i] > p.VB) { ky[i] -= p.EW * 0.5 * vy[i]; if (vy[i] > 380 && S.nl < 3) { S.nl++; S.ev.push({ k: "land", t: S.t, x: x[i], v: vy[i] }); } } y[i] = p.FLOOR - b; }
      if (x[i] < b) x[i] = b + 3 * (i & 1); else if (x[i] > p.W - b) x[i] = p.W - b - 3 * (i & 1); } }   // (odd and even a little apart: no straight column up the edge)
  function pairs(first) {
    for (let i = 0; i < S.n; i++) { const c = cell(x[i], y[i]), ci = c % GW, cj = (c / GW) | 0;
      for (let dj = 0; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { if (dj === 0 && di < 0) continue; const cj2 = cj + dj, ci2 = ci + di; if (ci2 < 0 || ci2 >= GW || cj2 >= GH) continue;
        for (let k = head[cj2 * GW + ci2]; k >= 0; k = next[k]) { if (dj === 0 && di === 0 && k <= i) continue;
          const dx = x[k] - x[i], dy = y[k] - y[i], d2 = dx * dx + dy * dy, rs = 2 * b; if (d2 >= rs * rs || d2 === 0) continue;
          const d = Math.sqrt(d2), ux = dx / d, uy = dy / d, pen = (rs - d) * 0.5 * S.stiff;
          if (first) { const rv = (vx[k] - vx[i]) * ux + (vy[k] - vy[i]) * uy; if (rv < -p.VB) { const q = -rv * p.EB * 0.5; kx[i] -= q * ux; ky[i] -= q * uy; kx[k] += q * ux; ky[k] += q * uy; } }
          x[i] -= ux * pen; y[i] -= uy * pen; x[k] += ux * pen; y[k] += uy * pen; } } } }
  function stepOnce() {
    const dt = p.DT; S.t += dt; S.step++; S.nl = 0;
    if (S.crack >= 0) { // broken: no tank, no bar; gravity; they pour down and heap up on the floor (position-based, as split-film:
      // a heap rests still instead of jittering; capped: the squeeze let go as speed would otherwise fling balls off at 9,000 px/s)
      for (let i = 0; i < S.n; i++) { ox[i] = x[i]; oy[i] = y[i]; vy[i] += p.GRAV * dt; x[i] += vx[i] * dt; y[i] += vy[i] * dt; }
      S.stiff = 1; let nl = 0;
      for (let i = 0; i < S.n; i++) if (y[i] > p.FLOORB - b && vy[i] > 350 && nl < 4) { nl++; S.ev.push({ k: "land", t: S.t, x: x[i], v: vy[i] }); }
      for (let it = 0; it < p.ITP; it++) { rebuild(); pairs(false);
        for (let i = 0; i < S.n; i++) { if (x[i] < b) x[i] = b + 0.6 * (i & 1); else if (x[i] > p.W - b) x[i] = p.W - b - 0.6 * (i & 1); if (y[i] > p.FLOORB - b) { y[i] = p.FLOORB - b; x[i] = ox[i] + (x[i] - ox[i]) * 0.8; } } }
      for (let i = 0; i < S.n; i++) { let ux = (x[i] - ox[i]) / dt, uy = (y[i] - oy[i]) / dt; const s2 = ux * ux + uy * uy;
        if (s2 > p.VCAPB * p.VCAPB) { const f = p.VCAPB / Math.sqrt(s2); ux *= f; uy *= f; } vx[i] = ux; vy[i] = uy; }
      return; }
    if (p.MODE === "rod") { const [ty, tv] = rodTip(p, S.t); if (tv > 0 && ty >= p.YDN - 1e-9 && S.tipv > 0) S.ev.push({ k: "slam", t: S.t, v: S.tipv }); S.tip = ty; S.tipv = tv; }
    else if (p.MODE === "hammer") { const [a, av] = hammerAng(p, S.t); pin.fill(0);
      { const tt = S.t - p.PSTART, ph = tt - Math.floor(tt / p.BEAT) * p.BEAT; S.press = tt >= 0 && ph >= p.SW1 && ph < p.SW1 + p.SQZ; } if (av !== 0 && S.angv === 0) { S.strT = S.t; S.bitN = 0; caught.fill(0); hold.fill(0); }
      const slam = av === 0 && S.angv !== 0, side = a > 0 ? 1 : -1; if (slam) S.ev.push({ k: "slam", t: S.t, v: Math.abs(S.angv), side });
      S.ang = a; S.angv = av; hammerPose();
      // v2 (owner 2026-12-18: "only crush the balls under the concrete wall and the hammer; a ball that bounces off must not split;
      // a caught ball must not slip outside"): at the slam every ball caught in the closing gap — still between the head's side and the
      // wedge, or squeezed up to GRIPH ball-radii above the head — is crushed in two. One that bounced away is not.
      if (slam && S.crack < 0) { const P0 = p.P0, [cH, sH] = side < 0 ? S.csL : S.csR;
        for (let i = 0; i < S.n; i++) { if (caught[i] !== side) continue; const qx = x[i] - P0[0], qy = y[i] - P0[1];
          const dh = side * (qx * cH - qy * sH), al = qx * sH + qy * cH, dw = qy * p.sW - side * qx * p.cW;
          if (dw > -b && dh > -p.GRIPH * b && al > p.HR0 - p.GRIPH * b && al < p.HR1 + b && canSmash(i)) smashH(i, side); }
        caught.fill(0); hold.fill(0); } }
    else if (p.MODE === "paddle") { const [a, av] = paddleAng(p, S.t); if (av === 0 && S.angv !== 0) S.ev.push({ k: "slam", t: S.t, v: Math.abs(S.angv), side: a > 0 ? 1 : -1 }); S.ang = a; S.angv = av; S.cs = cs(a); }
    else { const [a, av] = bellAng(p, S.t); S.ang = a; S.angv = av; S.cs = cs(a); }
    if (S.stop < 0) S.tok = Math.min(S.tok + S.n * LN2 / (S.fullN > 0 ? p.TDO : p.TD) * dt, Math.max(2, S.n * 0.04));
    if (!S.dropped && S.t >= (p.MODE === "rod" ? p.DROP : p.MODE === "paddle" || p.MODE === "hammer" ? p.PDROP : 0.4)) { S.dropped = true; if (p.MODE === "hammer") add(CX + p.HDX, CY + p.HDY, 0, 0, 0); else add(p.MODE === "paddle" ? CX + p.PDX : p.MODE === "rod" ? CX + p.DX : CX + 40, p.MODE === "rod" || p.MODE === "paddle" ? p.DROPY : CY - R - 60, 0, 0, 0); S.ev.push({ k: "drop", t: S.t }); }
    { const f = Math.min(1, S.n / p.NFULL); S.hr = S.fullN > 0 ? p.HSQ : p.HFULL + (p.HREACH - p.HFULL) * (1 - f); }
    const n0 = S.n;
    // no swirl: a crowd that is kept lively but loses energy in its jostling drifts into one big rigid spin (measured: the heap
    // climbed one wall to the top while the other side emptied). Real balls lose that spin to the tank, so the net rotation of
    // the balls in the tank about its centre is taken out each step
    if (n0 >= p.NSWIRL) for (let h = 0; h < 1; h++) {
      const inh = (i) => !out[i];
      const mx = CX, my = CY;
      let Lz = 0, I = 0; for (let i = 0; i < n0; i++) { if (!inh(i)) continue; const dx = x[i] - mx, dy = y[i] - my; Lz += dx * vy[i] - dy * vx[i]; I += dx * dx + dy * dy; }
      if (I > 0) { const w = Lz / I; for (let i = 0; i < n0; i++) { if (!inh(i)) continue; vx[i] += w * (y[i] - my); vy[i] -= w * (x[i] - mx); } } }
    for (let i = 0; i < n0; i++) { sq[i] = 1; ox[i] = x[i]; oy[i] = y[i]; kx[i] = 0; ky[i] = 0; vy[i] += p.GRAV * dt; x[i] += vx[i] * dt; y[i] += vy[i] * dt; }
    for (let it = 0; it < p.ITS; it++) { rebuild(); const first = it === 0; pairs(first);
      const nn = S.n;
      for (let i = 0; i < nn; i++) { walls(i, first);
        const v = hitter(i, first);
        if (p.MODE !== "hammer" && first && i < n0 && (v >= p.VABS || (S.fullN > 0 && v >= 0))) { const [nx, ny] = v >= p.VABS ? S.cn : S.tn; hit[i] = S.t; split(i, nx, ny, Math.max(v, 60)); if (S.crack >= 0) return; } } }
    // velocity = how far it really moved, plus the bounces; capped
    for (let i = 0; i < S.n; i++) { let ux = (x[i] - ox[i]) / dt + kx[i], uy = (y[i] - oy[i]) / dt + ky[i]; const s2 = ux * ux + uy * uy;
      if (s2 > p.VCAP * p.VCAP) { const f = p.VCAP / Math.sqrt(s2); ux *= f; uy *= f; }
      // overfull: a jammed crowd, not a boiling one — no keeping-lively, no bounces, and what the squeeze pushes around is damped
      // (measured without this: the soft, overlapping crowd boiled at > 1,000 px/s)
      if (S.fullN > 0) { const q = p.SQDAMP; ux = (ux - kx[i]) * q; uy = (uy - ky[i]) * q;
        // (v4: falling is let through up to VSQF — with the press, a pocket opens under the wedge as it rises and the crowd must
        // pour down into it; capped at VSQ it hung there as an empty hole)
        const cap = uy > 0 ? p.VSQF : p.VSQ; const s3 = ux * ux + uy * uy; if (s3 > cap * cap) { const f = cap / Math.sqrt(s3); ux *= f; uy *= f; } }
      // keep it lively — but only a ball that is flying (≥ VFLY px/s), and by at most KT of its speed a step: a ball at rest in
      // the heap is left at rest (boosting a jammed ball by its tiny speed blew the heap up into one-sided towers)
      if (!out[i] && S.stop < 0 && S.fullN < 0 && y[i] > GEO_TOP) { const s2b = ux * ux + uy * uy; if (s2b > p.VFLY * p.VFLY) { const want = 2 * p.GRAV * (S.hr - (PA[1] - y[i])), w2 = want > 400 ? want : 400;
        let f = 1 + p.KT * (Math.sqrt(w2 / s2b) - 1); f = f > 1 + p.KT ? 1 + p.KT : f; ux *= f; uy *= f; } }
      if (pin[i]) { ux = 0; uy = 0; }                         // hammer v3: caught in the press — held still
      vx[i] = ux; vy[i] = uy;
      // out of the tank? (over the rim, outside the wall)
      // inside or outside the tank: by where it is (a ball that pops up out of the opening and falls back is inside again)
      const dx = x[i] - CX, dy = y[i] - CY; out[i] = dx * dx + dy * dy > (R + p.TW * 0.5) * (R + p.TW * 0.5) ? 1 : 0;
      // a ball pushed out over the rim spills: it is squeezed out, not shot out (the push-apart of a packed tank released its
      // squeeze as speed and sprayed balls to the top of the screen) — it may rise and slide only slowly; falling is free
      if (out[i] && !gone[i]) { if (vy[i] < -p.VUP) vy[i] = -p.VUP; if (vx[i] > p.VSIDE) vx[i] = p.VSIDE; else if (vx[i] < -p.VSIDE) vx[i] = -p.VSIDE; }
      // spilled: outside and below the rim — it has gone over the edge and pours down the outside
      if (out[i] && !gone[i] && y[i] > LIPY + 30) { gone[i] = 1; S.nout++; if (S.over < 0 && S.n - S.nout >= p.OVERIN * p.NFULL) { S.over = S.t; S.ev.push({ k: "over", t: S.t, n: S.n }); } S.ev.push({ k: "spill", t: S.t, x: x[i] }); } }
    if (S.over >= 0 && S.stop < 0 && (S.t > S.over + p.TOV || S.nout >= p.SPILLMAX)) { S.stop = S.t; S.ev.push({ k: "stop", t: S.t, n: S.n }); }
    // is the tank full? measured, not assumed: every 4 px of the space a ball's centre can reach (inside the wall, above the V,
    // clear of the bar and wedge), is there room for one more ball without touching another?
    if (S.fullN < 0 && S.n >= 0.75 * p.NFULL && S.step % 8 === 0 && (p.MODE === "hammer" ? true : p.MODE === "paddle" ? S.angv === 0 : S.tip > p.YDN - 1)) { rebuild(); S.holes = holes(); if (S.holes < p.FULLHOLE) { S.fullN = S.n; S.full = S.t; S.ev.push({ k: "full", t: S.t, n: S.n }); } }
    // overfull: the contacts soften as the count climbs, so the squeezed crowd settles into overlap instead of fighting every step
    S.stiff = S.fullN < 0 ? 1 : 1 - (1 - p.SOFT) * Math.min(1, (S.n - S.fullN) / (0.4 * S.fullN));
  }
  function holes() { const G = 4, ri = R - b; let free = 0, tot = 0; const tip = S.tip, vs = (PA[1] - PL[1]) / (PA[0] - PL[0]);
    for (let yy = CY - ri; yy <= PA[1]; yy += G) for (let xx = CX - ri; xx <= CX + ri; xx += G) {
      const ax = xx - CX, ay = yy - CY; if (ax * ax + ay * ay > ri * ri) continue;
      if (p.MODE === "hammer") { const P0 = p.P0, qx = xx - P0[0], qy = yy - P0[1], rf = p.RF - (b + 3) * 1.1; if (qx * qx + qy * qy > rf * rf) continue;   // under the floor
        if (qx * qx + qy * qy < (p.HUBR + b) * (p.HUBR + b)) continue;                                                // the hub
        let inW = false; for (const Wd of WG) { const sg = Wd.sg, dw = qy * p.sW - sg * qx * p.cW, al = sg * qx * p.sW + qy * p.cW;
          if (dw < b && al > p.WR0 - b) { const ex = Wd.W0[0] - Wd.F0[0], ey = Wd.W0[1] - Wd.F0[1], L = Math.sqrt(ex * ex + ey * ey), cr = (ex * (yy - Wd.F0[1]) - ey * (xx - Wd.F0[0])) / L; if (sg * cr > -b) inW = true; } }
        if (inW) continue;                                                                                              // a wedge
        const [c, sn] = S.cs, u = qx * c - qy * sn, v = qx * sn + qy * c;
        if (v > -b && v < p.HR0 && Math.abs(u) < p.RW + b) continue;                                                    // the rod
        if (v > p.HR0 - b && v < p.HR1 + b && Math.abs(u) < v * p.HW1 / p.HR1 + b) continue;                           // the head
      } else {
      const vy0 = PA[1] - (b + 3) * 1.1 + Math.abs(xx - CX) * vs * -1; if (yy > vy0) continue;                       // below the V
      if (p.MODE === "paddle") { const [c, sn] = S.cs, dx = xx - p.P0[0], dy = yy - p.P0[1], lx = dx * c + dy * sn, ly = -dx * sn + dy * c;
        if (dx * dx + dy * dy < (p.HUBR + b) * (p.HUBR + b)) continue;                                               // the hub
        if (ly > -p.PLEN - b && ly < b && Math.abs(lx) < p.PW0 + (p.PW1 - p.PW0) * (ly < 0 ? -ly / p.PLEN : 0) + b) continue; }   // the paddle
      else {
      if (Math.abs(xx - CX) < p.RW + b && yy < tip) continue;                                                       // the bar
      if (yy > tip - b && yy < tip + p.WH + b && Math.abs(xx - CX) < (p.WW + b) * (1 - (yy - tip) / (p.WH + b)) + b) continue; } }  // the wedge
      tot++; const c = cell(xx, yy), ci = c % GW, cj = (c / GW) | 0; let ok = true;
      for (let dj = -1; dj <= 1 && ok; dj++) for (let di = -1; di <= 1 && ok; di++) { const cj2 = cj + dj, ci2 = ci + di; if (ci2 < 0 || cj2 < 0 || ci2 >= GW || cj2 >= GH) continue;
        for (let k = head[cj2 * GW + ci2]; k >= 0; k = next[k]) { const qx = x[k] - xx, qy = y[k] - yy; if (qx * qx + qy * qy < 4 * b * b) { ok = false; break; } } }
      if (ok) free++; }
    return free / tot; }
  // the hammer's outline on screen for its angle now (u across, v down from the pivot → screen)
  function hammerPose() { const [c, s] = cs(S.ang), P0 = p.P0; S.cs = [c, s]; S.hw = p.HD.map(([u, v]) => [P0[0] + u * c + v * s, P0[1] - u * s + v * c]);
    S.rodE = [P0[0] + p.HR0 * s, P0[1] + p.HR0 * c]; S.csL = cs(S.ang - p.PHI); S.csR = cs(S.ang + p.PHI); }
  S.pad = PADDLE(p); if (p.MODE === "paddle") { S.ang = -p.AMAX; S.cs = cs(-p.AMAX); }
  if (p.MODE === "hammer") { S.ang = -p.AMAX; S.angv = 0; hammerPose(); }
  S.strT = -1; S.bitN = 0; S.stepOnce = stepOnce;
  // the first ball: dropped in through the opening, a little off the middle (rod: beside the bar; bell: onto the bell)
  // the first ball sits in the bottom of the V, right under the bar (bell: dropped onto the bell)
  S.dropped = false;
  S.ev.push({ k: "start", t: 0 });
  S.advance = (t) => { while (S.t + p.DT * 0.5 < t) stepOnce(); };
  return S;
}
