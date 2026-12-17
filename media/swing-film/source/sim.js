// EVERY HIT SPLITS A BALL — our own deterministic gravity sim, shared by two films (owner 2026-12-17: "two videos: one the arrow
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
  EW: 0.88, EB: 0.85, VB: 70,      // restitution of the walls / between balls; below VB px/s a contact just rests (no bounce)
  EH: 0.9,                         // restitution of the hitter (bar / bell)
  VABS: 110,                       // a hit splits only if the hitter meets the ball at ≥ VABS px/s
  CD: 0.6,                         // a ball that just split must wait CD s before it can split again
  TD: 2.6,                         // the count may at most double every TD s (a budget of splits per second = n·ln2/TD)
  CA: 0.93937271284737889, SA: 0.34289780745545134,   // cos / sin of 0.35 rad: the halves part by ±20°
  FLOOR: 1300, VCAP: 1500,
  TOV: 7.5, NEND: 3200,              // after the first ball spills out: splitting goes on TOV s (or to NEND balls), then it settles
  MAXB: 3400,
  // rod: the bar slides down from the cap (tip from YT0 to YT1 in TDN s, from ROD0 s), then hangs there; the first ball is
  // dropped in through the opening at DROP s
  TDN: 1.3, STAB0: 1e9, AMP: 320, PER: 1.5, BLKY: 362, YT0: 420, YT1: 1080,   // (the bar stops 74 px above the V: balls pass under it, both halves fill. Down to the floor it sealed
  //  the tank in two and every ball stayed on the side the first one fell into; ending 12 px above it wedged balls)
  ROD0: 0.2, DROP: 1.7, DX: 24,   // (DX: where the first ball drops in, px right of the bar; picked from a scan for a lively start)
 
  // the balls in the tank are kept lively: each one's energy (speed and height) eases toward E = GRAV·HREACH, i.e. on its own a
  // ball bounces up to HREACH px above the V's apex — below the opening, so nothing flies out: they only leave when it is full
  HREACH: 560, HFULL: 420, VFLY: 1, NSWIRL: 24, NOKEEP: 70, VUP: 120, VSIDE: 260, SPILLMAX: 340, OVERIN: 0.85,   // (a stray ball that bounces out early is not "overflow": that needs the tank ≥ 85 % full)   // (spin is taken out from NSWIRL balls on: one ball's own path is all "spin" about the centre)
  NFULL: 1080, KT: 0.02,   // … and lower as it fills (HFULL when NFULL balls are in): a full tank packs down instead of boiling over
  RW: 13,                     // the bar's half-width
  // bell: rocks ±BA rad with period BT about the pivot (the V apex); its outline in its own frame (y up = negative)
  BA: 0.75, BT: 1.8,
  MODE: "rod",
};
const LN2 = 0.6931471805599453;
// cos / sin for the bell's angle (|a| ≤ 1): Taylor to the 12th / 13th power — exact to 1e-12, and the same bits everywhere
function cs(a) { const a2 = a * a; let c = 1, s = a, tc = 1, ts = a;
  for (let k = 1; k <= 7; k++) { tc *= -a2 / ((2 * k - 1) * (2 * k)); ts *= -a2 / ((2 * k) * (2 * k + 1)); c += tc; s += ts; } return [c, s]; }
// a smooth 0→1 with zero speed at both ends (and its rate, per unit u)
const sm = (u) => u * u * (3 - 2 * u), dsm = (u) => 6 * u * (1 - u);
export const BELL = [[-12, 0], [-22, -70], [-40, -150], [-62, -215], [-74, -250], [74, -250], [62, -215], [40, -150], [22, -70], [12, 0]];   // closed outline (pivot at 0,0)
export function rodTip(p, t) {        // tip y and its speed (px/s, + = down): it slides down from the cap into the tank, then keeps
  // stabbing: up AMP px and back down, every PER s (a sine, made from the polynomial) — it stirs the heap as the tank fills
  const u = (t - p.ROD0) / p.TDN; if (u <= 0) return [p.YT0, 0]; if (u < 1) return [p.YT0 + (p.YT1 - p.YT0) * sm(u), (p.YT1 - p.YT0) * dsm(u) / p.TDN];
  const t1 = t - p.ROD0 - p.TDN - p.STAB0; if (t1 <= 0) return [p.YT1, 0];
  const ph = (t1 / p.PER) % 1, [c, s] = csBig(2 * Math.PI * ph), ramp = t1 < 1 ? sm(t1) : 1, dr = t1 < 1 ? dsm(t1) : 0;
  return [p.YT1 - p.AMP * (1 - c) / 2 * ramp, -p.AMP * (s * Math.PI / p.PER * ramp + (1 - c) / 2 * dr)]; }
export function bellAng(p, t) {       // angle (rad, + = clockwise on screen) and rate: a sine sweep, made from the polynomial
  const ph = (t / p.BT) % 1, u = 2 * Math.PI * ph; const [c, s] = csBig(u); const ramp = t < 1 ? sm(t) : 1, dr = t < 1 ? dsm(t) : 0;
  return [p.BA * s * ramp, p.BA * (c * 2 * Math.PI / p.BT * ramp + s * dr)]; }
function csBig(u) { // u in [0, 2π): reduce to |a| ≤ π/4 by quadrant, then the polynomial
  const q = Math.floor(u / (Math.PI / 2) + 0.5), a = u - q * (Math.PI / 2), [c, s] = cs(a);
  switch (((q % 4) + 4) % 4) { case 0: return [c, s]; case 1: return [-s, c]; case 2: return [-c, -s]; default: return [s, -c]; } }

export function createSim(opt = {}) {
  const p = Object.assign({}, P, opt), b = p.b, N = p.MAXB, R = p.R, CX = p.CX, CY = p.CY;
  const x = new Float64Array(N), y = new Float64Array(N), vx = new Float64Array(N), vy = new Float64Array(N), ox = new Float64Array(N), oy = new Float64Array(N);
  const kx = new Float64Array(N), ky = new Float64Array(N), gen = new Int32Array(N), born = new Float64Array(N), last = new Float64Array(N), out = new Uint8Array(N), gone = new Uint8Array(N), hit = new Float64Array(N);
  const S = { p, n: 0, t: 0, step: 0, dbl: 0, splits: 0, tok: 2, over: -1, stop: -1, nout: 0, x, y, vx, vy, gen, born, last, out, gone, hit, ev: [], tip: p.YT0, tipv: 0, ang: 0, angv: 0 };
  const CS = 2 * b + 0.5, GX0 = -40, GY0 = -200, GW = Math.ceil((p.W + 80) / CS), GH = Math.ceil((p.H + 400) / CS);
  const head = new Int32Array(GW * GH), next = new Int32Array(N);
  const cell = (xx, yy) => { const i = Math.min(GW - 1, Math.max(0, Math.floor((xx - GX0) / CS))), j = Math.min(GH - 1, Math.max(0, Math.floor((yy - GY0) / CS))); return j * GW + i; };
  function rebuild() { head.fill(-1); for (let i = 0; i < S.n; i++) { const c = cell(x[i], y[i]); next[i] = head[c]; head[c] = i; } }
  function add(xx, yy, ux, uy, g) { const i = S.n++; x[i] = xx; y[i] = yy; ox[i] = xx; oy[i] = yy; vx[i] = ux; vy[i] = uy; gen[i] = g; born[i] = S.t; last[i] = S.t; return i; }
  // static walls: the V plates (segments), the tank's lips at the opening (points)
  const sx = R * Math.sqrt(1 - p.VY * p.VY);
  const PL = [CX - sx, CY + p.VY * R], PA = [CX, CY + p.VA * R], PR = [CX + sx, CY + p.VY * R];
  const LIPY = CY - (R + p.TW / 2) * p.GAP, LIPX = (R + p.TW / 2) * Math.sqrt(1 - p.GAP * p.GAP);
  S.geo = { PL, PA, PR, LIPX, LIPY }; const GEO_TOP = CY - R + p.NOKEEP;   // (no keeping-lively in the top NOKEEP px: what is pushed out there just spills)
  // push ball i out of a capsule (segment a→b, radius r), moving with velocity (wx, wy) at the contact; e: restitution.
  // Returns the approach speed if it touched (≥ 0), else −1. Positions are moved; the bounce is stored in kx/ky for the end of the step.
  function capsule(i, ax, ay, bx, by, r, wx, wy, e, first) {
    const ex = bx - ax, ey = by - ay, L2 = ex * ex + ey * ey; let u = L2 > 0 ? ((x[i] - ax) * ex + (y[i] - ay) * ey) / L2 : 0; u = u < 0 ? 0 : u > 1 ? 1 : u;
    const qx = ax + ex * u, qy = ay + ey * u, dx = x[i] - qx, dy = y[i] - qy, d2 = dx * dx + dy * dy, rr = r + b;
    if (d2 >= rr * rr) return -1;
    let nx, ny; if (d2 > 1e-12) { const d = Math.sqrt(d2); nx = dx / d; ny = dy / d; } else { const L = Math.sqrt(L2); nx = -ey / L; ny = ex / L; }
    const d = Math.sqrt(d2); x[i] += nx * (rr - d); y[i] += ny * (rr - d);
    if (!first) return 0;
    const vn = (vx[i] - wx) * nx + (vy[i] - wy) * ny;           // the ball's speed into the wall, before this step (relative)
    if (vn >= 0) return 0;
    if (-vn > p.VB) { kx[i] -= e * vn * nx; ky[i] -= e * vn * ny; }
    S.cn = [nx, ny]; return -vn; }
  // a split: ball i was just hit (normal nx, ny); after the bounce its velocity is (ux, uy). Two halves part by ±20°.
  function split(i, nx, ny, v) {
    if (S.stop >= 0 || S.n >= p.MAXB || S.t - last[i] < p.CD || S.tok < 1) return;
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
    while (S.n >= 2 * (1 << S.dbl)) { S.dbl++; S.ev.push({ k: "double", t: S.t, d: S.dbl, n: 1 << S.dbl }); }
    if (S.n >= p.NEND && S.stop < 0) { S.stop = S.t; S.ev.push({ k: "stop", t: S.t, n: S.n }); } }
  function hitter(i, first) {
    if (p.MODE === "rod") {
      const tip = S.tip, w = S.tipv, top = -120;
      // a plain flat steel bar (owner 2026-12-17: "it should not look like the arrow"; the reference has a flat bar from the cap
      // to the floor): its sides are flat, its bottom end rounded off (hidden by the foot drawn there); moves only straight down
      return capsule(i, CX, top, CX, tip - p.RW, p.RW, 0, w, p.EH, first); }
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
      if (-ny > p.GAP) { // in the opening: only the two lips stop it
        capsule(i, CX - LIPX, LIPY, CX - LIPX, LIPY, p.TW / 2, 0, 0, p.EW, first); capsule(i, CX + LIPX, LIPY, CX + LIPX, LIPY, p.TW / 2, 0, 0, p.EW, first); }
      else if (!out[i]) { x[i] = CX + nx * ri; y[i] = CY + ny * ri; const vn = vx[i] * nx + vy[i] * ny; if (first && vn > p.VB) { kx[i] -= (1 + p.EW) * vn * nx * 0 + p.EW * vn * nx; ky[i] -= p.EW * vn * ny; } }
      else { x[i] = CX + nx * ro; y[i] = CY + ny * ro; const vn = vx[i] * nx + vy[i] * ny; if (first && vn < -p.VB) { kx[i] -= p.EW * vn * nx; ky[i] -= p.EW * vn * ny; } } }
    if (p.MODE === "rod") capsule(i, CX - 44, p.BLKY, CX + 44, p.BLKY, 24, 0, 0, p.EW, first);   // the motor block the rod hangs from
    if (!out[i]) { capsule(i, PL[0], PL[1], PA[0], PA[1], 3, 0, 0, p.EW, first); capsule(i, PA[0], PA[1], PR[0], PR[1], 3, 0, 0, p.EW, first); }
    else { // outside: the floor and the screen edges
      if (y[i] > p.FLOOR - b) { if (first && vy[i] > p.VB) { ky[i] -= p.EW * 0.5 * vy[i]; if (vy[i] > 380 && S.nl < 3) { S.nl++; S.ev.push({ k: "land", t: S.t, x: x[i], v: vy[i] }); } } y[i] = p.FLOOR - b; }
      if (x[i] < b) x[i] = b + 3 * (i & 1); else if (x[i] > p.W - b) x[i] = p.W - b - 3 * (i & 1); } }   // (odd and even a little apart: no straight column up the edge)
  function pairs(first) {
    for (let i = 0; i < S.n; i++) { const c = cell(x[i], y[i]), ci = c % GW, cj = (c / GW) | 0;
      for (let dj = 0; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { if (dj === 0 && di < 0) continue; const cj2 = cj + dj, ci2 = ci + di; if (ci2 < 0 || ci2 >= GW || cj2 >= GH) continue;
        for (let k = head[cj2 * GW + ci2]; k >= 0; k = next[k]) { if (dj === 0 && di === 0 && k <= i) continue;
          const dx = x[k] - x[i], dy = y[k] - y[i], d2 = dx * dx + dy * dy, rs = 2 * b; if (d2 >= rs * rs || d2 === 0) continue;
          const d = Math.sqrt(d2), ux = dx / d, uy = dy / d, pen = (rs - d) * 0.5;
          if (first) { const rv = (vx[k] - vx[i]) * ux + (vy[k] - vy[i]) * uy; if (rv < -p.VB) { const q = -rv * p.EB * 0.5; kx[i] -= q * ux; ky[i] -= q * uy; kx[k] += q * ux; ky[k] += q * uy; } }
          x[i] -= ux * pen; y[i] -= uy * pen; x[k] += ux * pen; y[k] += uy * pen; } } } }
  function stepOnce() {
    const dt = p.DT; S.t += dt; S.step++; S.nl = 0;
    if (p.MODE === "rod") { const [ty, tv] = rodTip(p, S.t); S.tip = ty; S.tipv = tv; }
    else { const [a, av] = bellAng(p, S.t); S.ang = a; S.angv = av; S.cs = cs(a); }
    if (S.stop < 0) S.tok = Math.min(S.tok + S.n * LN2 / p.TD * dt, Math.max(2, S.n * 0.04));
    if (!S.dropped && S.t >= (p.MODE === "rod" ? p.DROP : 0.4)) { S.dropped = true; add(p.MODE === "rod" ? CX + p.DX : CX + 40, CY - R - 60, 0, 0, 0); S.ev.push({ k: "drop", t: S.t }); }
    { const f = Math.min(1, S.n / p.NFULL); S.hr = p.HFULL + (p.HREACH - p.HFULL) * (1 - f); }
    const n0 = S.n;
    // no swirl: a crowd that is kept lively but loses energy in its jostling drifts into one big rigid spin (measured: the heap
    // climbed one wall to the top while the other side emptied). Real balls lose that spin to the tank, so the net rotation of
    // the balls in the tank about its centre is taken out each step
    if (n0 >= p.NSWIRL) for (let h = 0; h < 1; h++) {
      const inh = (i) => !out[i];
      const mx = CX, my = CY;
      let Lz = 0, I = 0; for (let i = 0; i < n0; i++) { if (!inh(i)) continue; const dx = x[i] - mx, dy = y[i] - my; Lz += dx * vy[i] - dy * vx[i]; I += dx * dx + dy * dy; }
      if (I > 0) { const w = Lz / I; for (let i = 0; i < n0; i++) { if (!inh(i)) continue; vx[i] += w * (y[i] - my); vy[i] -= w * (x[i] - mx); } } }
    for (let i = 0; i < n0; i++) { ox[i] = x[i]; oy[i] = y[i]; kx[i] = 0; ky[i] = 0; vy[i] += p.GRAV * dt; x[i] += vx[i] * dt; y[i] += vy[i] * dt; }
    for (let it = 0; it < p.ITS; it++) { rebuild(); const first = it === 0; pairs(first);
      const nn = S.n;
      for (let i = 0; i < nn; i++) { walls(i, first);
        const v = hitter(i, first);
        if (first && v >= p.VABS && i < n0) { const [nx, ny] = S.cn; hit[i] = S.t; split(i, nx, ny, v); } } }
    // velocity = how far it really moved, plus the bounces; capped
    for (let i = 0; i < S.n; i++) { let ux = (x[i] - ox[i]) / dt + kx[i], uy = (y[i] - oy[i]) / dt + ky[i]; const s2 = ux * ux + uy * uy;
      if (s2 > p.VCAP * p.VCAP) { const f = p.VCAP / Math.sqrt(s2); ux *= f; uy *= f; }
      // keep it lively — but only a ball that is flying (≥ VFLY px/s), and by at most KT of its speed a step: a ball at rest in
      // the heap is left at rest (boosting a jammed ball by its tiny speed blew the heap up into one-sided towers)
      if (!out[i] && S.stop < 0 && y[i] > GEO_TOP) { const s2b = ux * ux + uy * uy; if (s2b > p.VFLY * p.VFLY) { const want = 2 * p.GRAV * (S.hr - (PA[1] - y[i])), w2 = want > 400 ? want : 400;
        let f = 1 + p.KT * (Math.sqrt(w2 / s2b) - 1); f = f > 1 + p.KT ? 1 + p.KT : f; ux *= f; uy *= f; } }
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
  }
  S.stepOnce = stepOnce;
  // the first ball: dropped in through the opening, a little off the middle (rod: beside the bar; bell: onto the bell)
  // the first ball sits in the bottom of the V, right under the bar (bell: dropped onto the bell)
  S.dropped = false;
  S.ev.push({ k: "start", t: 0 });
  S.advance = (t) => { while (S.t + p.DT * 0.5 < t) stepOnce(); };
  return S;
}
