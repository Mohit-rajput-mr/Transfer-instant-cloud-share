// EVERY BOUNCE MAKES 2 — our own deterministic physics sim (owner 2026-12-16: "create something with balls which multiplies,
// similar way"). One ball starts at the dot in the middle of a steel ring. No gravity: the balls fly in straight lines and bounce
// off each other like billiard balls (elastic, equal mass). Every time a ball bounces off the ring it splits into two: the
// bounced path is turned a little to one side for one half and to the other side for the other, and both take the next colour.
// So the count is 1 + (wall bounces) and it keeps doubling. The balls spread over the whole ring (no gravity), so it fills
// evenly; as it fills they slow down (the crowd jams). At 2,048 the ring is packed and it cracks: the balls burst out.
// Fixed step, seeded, + − × ÷ and sqrt only: the same numbers come out in Node (sound events) and in the browser (picture).
export const P = {
  W: 1080, H: 1920, CX: 540, CY: 960,
  R: 430,                          // inside radius of the ring (px)
  b: 9,                            // ball radius: 2,048 balls cover 90 % of the ring (close packing is 90.7 %)
  V0: 300,                         // ball speed (px/s) while the ring is empty
  DT: 1 / 480,                     // physics step
  CA: 0.93937271284737889, SA: 0.34289780745545134,   // cos / sin of 0.35 rad: the two halves part by ±20° (literals: same bits everywhere)
  D0: [0.28734788556634538, 0.95782628522115132],     // the first ball leaves the dot this way (unit vector)
  CRACKN: 4096,                    // owner v2: "don't break so quickly; overlap twice, no room or visible space": the ring is full at
                                   // ~1,800 (measured); the balls keep splitting and squeeze into each other; at 4,096 (12 doublings) it cracks
  FULLHOLE: 0.0005,                // "full" = measured: room for another ball in under 0.05 % of the ring
  TDO: 11, SOFT: 0.2, ETAZ: 0.8,             // once full, the count doubles every ~TDO s (a long squeeze); contacts soften to SOFT so they overlap smoothly
  TD: 2.4, TDL: 3.6, NC: 24,       // from 24 balls on, the crowd's speed is set so the count doubles every TD s (the last doubling TDL s):
  ZP: 0.75, MMAX: 6, KC: 0.5, TAUR: 1, VMIN: 0.04, SLEW: 0.6,    // a crowd hits the ring far more often per ball, so without this it would fill all at once
  KT: 0.03,                        // each step a ball's speed eases this much toward the crowd speed
  VSPLIT: 0.3, VABS: 40,          // a bounce counts (splits) only if the ball hits the ring at ≥ 30 % of the crowd speed and ≥ 40 px/s
                                   // (a nudge in a jammed crowd is not a bounce; without this the packed ring split in a chain, 500 in 0.4 s)
  GRAV: 1500, KICK: 1.9,           // after the crack: gravity, and the outward burst (px/s per px from the centre)
  FLOOR: 1545, ITP: 4, VCAP: 1300,            // … they fall and heap up on a floor between the screen edges (contact passes per step)
  MAXB: 4200,
};

export function createSim(opt = {}) {
  const p = Object.assign({}, P, opt), b = p.b, N = p.MAXB, R = p.R, RB = R - b;
  const x = new Float64Array(N), y = new Float64Array(N), vx = new Float64Array(N), vy = new Float64Array(N);
  const ox = new Float64Array(N), oy = new Float64Array(N), gen = new Int32Array(N), born = new Float64Array(N), pres = new Float64Array(N), last = new Float64Array(N);
  const S = { p, n: 0, t: 0, step: 0, crack: -1, dbl: 0, splits: 0, x, y, vx, vy, gen, born, pres, last, ev: [], eta: 0, vt: p.V0, rate: 0, sp0: 0, m: 1, fullN: -1, full: -1, holes: 1, stiff: 1 };
  const CS = 2 * b + 0.5, GX0 = -40, GY0 = -600, GW = Math.ceil((p.W + 80) / CS), GH = Math.ceil((p.H + 700) / CS);   // the whole screen (the balls fall out of the ring)
  const head = new Int32Array(GW * GH), next = new Int32Array(N);
  const cell = (xx, yy) => { const i = Math.min(GW - 1, Math.max(0, Math.floor((xx - GX0) / CS))), j = Math.min(GH - 1, Math.max(0, Math.floor((yy - GY0) / CS))); return j * GW + i; };
  function rebuild() { head.fill(-1); for (let i = 0; i < S.n; i++) { const c = cell(x[i], y[i]); next[i] = head[c]; head[c] = i; } }
  function add(xx, yy, ux, uy, g) { const i = S.n++; x[i] = xx; y[i] = yy; vx[i] = ux; vy[i] = uy; gen[i] = g; born[i] = S.t; last[i] = S.t; return i; }
  // a ball has hit the ring (outward normal nx, ny): bounce, then split into two that part by ±20°
  function bounce(i, nx, ny) { const vn = vx[i] * nx + vy[i] * ny; vx[i] -= 2 * vn * nx; vy[i] -= 2 * vn * ny;
    if (S.crack >= 0 || S.n >= p.CRACKN || vn < Math.max(p.VSPLIT * S.vt, p.VABS)) return false;
    const ux = vx[i], uy = vy[i], tx = -ny, ty = nx;
    const ax = ux * p.CA - uy * p.SA, ay = ux * p.SA + uy * p.CA;     // turned +20°
    const bx = ux * p.CA + uy * p.SA, by = -ux * p.SA + uy * p.CA;    // turned −20°
    const sg = (ax - bx) * tx + (ay - by) * ty > 0 ? 1 : -1;          // the +20° half sits on the side it heads to, so they part
    const x0 = x[i], y0 = y[i], g = gen[i] + 1;
    x[i] = x0 - sg * tx * b; y[i] = y0 - sg * ty * b; vx[i] = bx; vy[i] = by; gen[i] = g; last[i] = S.t;
    const j = add(x0 + sg * tx * b, y0 + sg * ty * b, ax, ay, g);
    for (const k of [i, j]) { const dx = x[k] - p.CX, dy = y[k] - p.CY, d = Math.sqrt(dx * dx + dy * dy); if (d > RB) { x[k] = p.CX + dx / d * RB; y[k] = p.CY + dy / d * RB; } }
    S.splits++;
    S.ev.push({ k: "split", t: S.t, x: x0, y: y0, nx, ny, g, n: S.n, v: vn });
    while (S.n >= 2 * (1 << S.dbl)) { S.dbl++; S.ev.push({ k: "double", t: S.t, d: S.dbl, n: 1 << S.dbl, x: x0, y: y0 }); }
    if (S.n >= p.CRACKN) { S.crack = S.t; S.ev.push({ k: "crack", t: S.t, n: S.n }); for (let k = 0; k < S.n; k++) { vx[k] += p.KICK * (x[k] - p.CX); vy[k] += p.KICK * (y[k] - p.CY); } }
    return true; }
  // ball–ball contacts: approaching pairs bounce (restitution e: 1 = elastic, equal masses), then overlaps are pushed apart
  // (positions only: no energy is added)
  function pairs(it, e, ks = 1) { const h = (1 + e) / 2;   // e = −1: positions only; ks: contact stiffness
    for (let i = 0; i < S.n; i++) { const c = cell(x[i], y[i]), ci = c % GW, cj = (c / GW) | 0;
      for (let dj = 0; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { if (dj === 0 && di < 0) continue; const cj2 = cj + dj, ci2 = ci + di; if (ci2 < 0 || ci2 >= GW || cj2 >= GH) continue;
        for (let k = head[cj2 * GW + ci2]; k >= 0; k = next[k]) { if (dj === 0 && di === 0 && k <= i) continue;
          const dx = x[k] - x[i], dy = y[k] - y[i], d2 = dx * dx + dy * dy, rs = 2 * b; if (d2 >= rs * rs || d2 === 0) continue;
          const d = Math.sqrt(d2), ux = dx / d, uy = dy / d, pen = (rs - d) * 0.5 * ks;
          if (it === 0) { const rv = ((vx[k] - vx[i]) * ux + (vy[k] - vy[i]) * uy) * h; if (rv < 0) { vx[i] += rv * ux; vy[i] += rv * uy; vx[k] -= rv * ux; vy[k] -= rv * uy; } pres[i] += pen; pres[k] += pen; }
          x[i] -= ux * pen; y[i] -= uy * pen; x[k] += ux * pen; y[k] += uy * pen; } } } }
  function stepOnce() {
    const dt = p.DT; S.t += dt; S.step++;
    if (S.crack >= 0) { // burst: no ring; gravity; they pour down and heap up on the floor. Position-based here (the velocity is
      // what the step actually moved, after the contacts): a heap of 2,048 rests still instead of jittering (measured: impulses
      // kept balls in the heap moving at up to 650 px/s)
      for (let i = 0; i < S.n; i++) { ox[i] = x[i]; oy[i] = y[i]; vy[i] += p.GRAV * dt; x[i] += vx[i] * dt; y[i] += vy[i] * dt; }
      rebuild(); pres.fill(0, 0, S.n); let nl = 0;
      for (let i = 0; i < S.n; i++) if (y[i] > p.FLOOR - b && vy[i] > 350 && nl < 4) { nl++; S.ev.push({ k: "land", t: S.t, x: x[i], v: vy[i] }); }
      for (let it = 0; it < p.ITP; it++) { pairs(it, -1);
        for (let i = 0; i < S.n; i++) { if (x[i] < b) x[i] = b + 0.6 * (i & 1); else if (x[i] > p.W - b) x[i] = p.W - b - 0.6 * (i & 1); if (y[i] > p.FLOOR - b) { y[i] = p.FLOOR - b; x[i] = ox[i] + (x[i] - ox[i]) * 0.8; } } }
      // (the screen edges hold the balls a hair apart, odd and even, so they cannot stand in a straight column up the edge)
      // (capped: the squeeze the ring held is let go as speed, and the deepest overlaps would otherwise fling balls off at 9,000 px/s)
      for (let i = 0; i < S.n; i++) { let ux = (x[i] - ox[i]) / dt, uy = (y[i] - oy[i]) / dt; const s2 = ux * ux + uy * uy;
        if (s2 > p.VCAP * p.VCAP) { const f = p.VCAP / Math.sqrt(s2); ux *= f; uy *= f; } vx[i] = ux; vy[i] = uy; }
      return; }
    // how full the ring is (area fraction) → the crowd speed
    S.eta = S.n * b * b / (R * R);
    // a crowd of discs hits the ring far more often per ball than a thin gas (hard discs: Z = (1 + η²/8)/(1 − η)² times), so it
    // would fill all at once. The crowd slows instead, just enough that the count keeps doubling at a steady pace (measured: splits
    // per ball per second, smoothed over TAUR s, against ln 2 / TD)
    S.rate += ((S.splits - S.sp0) / dt / S.n - S.rate) * (dt / p.TAUR); S.sp0 = S.splits;
    // the crowd's speed: V0 / Z^ZP (most of the crowding), times a slow correction m toward a steady doubling pace, and it may change
    // by at most SLEW of itself a second (no visible surges)
    const e = Math.min(S.eta, p.ETAZ), Z = (1 + e * e / 8) / ((1 - e) * (1 - e)), zr = p.ZP === 1 ? Z : p.ZP === 0.75 ? Math.sqrt(Z) * Math.sqrt(Math.sqrt(Z)) : Math.sqrt(Z) * Math.sqrt(Math.sqrt(Math.sqrt(Z)));   // Z^ZP (1, ¾ or ⅝)
    if (S.n >= p.NC) { const want = 0.6931471805599453 / (S.fullN > 0 ? p.TDO : S.n >= 1024 ? p.TDL : p.TD); S.m *= 1 + p.KC * dt * (1 - S.rate / want); S.m = Math.min(p.MMAX, Math.max(0.25, S.m)); }
    const goal = Math.min(p.V0, Math.max(p.VMIN * p.V0, p.V0 * S.m / zr)), sl = p.SLEW * dt * S.vt;
    S.vt = Math.min(S.vt + sl, Math.max(S.vt - sl, goal));
    // no swirl: a crowd that loses energy in its jostling (the overlap pushes) but is kept at speed drifts into one big rigid spin,
    // flung out to the ring with the middle empty (measured: 1,511 balls all in the outer half, the centre bare). Real balls on a
    // tray lose that spin to the tray, so the crowd's net rotation is taken out each step: it keeps filling every space evenly
    const n0 = S.n; let Lz = 0, I = 0;
    for (let i = 0; i < n0; i++) { const dx = x[i] - p.CX, dy = y[i] - p.CY; Lz += dx * vy[i] - dy * vx[i]; I += dx * dx + dy * dy; }
    if (I > 0) { const w = Lz / I; for (let i = 0; i < n0; i++) { vx[i] += w * (y[i] - p.CY); vy[i] -= w * (x[i] - p.CX); } }
    for (let i = 0; i < n0; i++) { const s2 = vx[i] * vx[i] + vy[i] * vy[i];
      if (s2 > 1e-9) { const s = Math.sqrt(s2), f = 1 + p.KT * (S.vt / s - 1); vx[i] *= f; vy[i] *= f; }
      x[i] += vx[i] * dt; y[i] += vy[i] * dt; }
    rebuild(); pres.fill(0, 0, S.n);
    // ball–ball: elastic for approaching pairs, then push overlaps apart (positions only: no energy is added)
    for (let it = 0; it < 2; it++) {
      pairs(it, 1, S.stiff);
      // the ring
      const nn = S.n;
      for (let i = 0; i < nn; i++) { const dx = x[i] - p.CX, dy = y[i] - p.CY, d2 = dx * dx + dy * dy; if (d2 <= RB * RB) continue;
        const d = Math.sqrt(d2), nx = dx / d, ny = dy / d; x[i] = p.CX + nx * RB; y[i] = p.CY + ny * RB;
        if (vx[i] * nx + vy[i] * ny > 0) { bounce(i, nx, ny); if (S.crack >= 0) return; } }
      if (S.n !== nn) rebuild();
    }
    // is the ring full? measured, not assumed: every 3 px, is there room for one more ball without touching another?
    if (S.fullN < 0 && S.n >= 1400 && S.step % 24 === 0) { rebuild(); S.holes = holes(); if (S.holes < p.FULLHOLE) { S.fullN = S.n; S.full = S.t; S.ev.push({ k: "full", t: S.t, n: S.n }); } }
    // overfull: the contacts soften, so the squeezed crowd settles into overlap instead of every pair fighting every step
    S.stiff = S.fullN < 0 ? 1 : 1 - (1 - p.SOFT) * Math.min(1, (S.n - S.fullN) / (0.3 * S.fullN));
  }
  function holes() { const G = 3, rr = RB; let free = 0, tot = 0;
    for (let yy = p.CY - rr; yy <= p.CY + rr; yy += G) for (let xx = p.CX - rr; xx <= p.CX + rr; xx += G) {
      const ax = xx - p.CX, ay = yy - p.CY; if (ax * ax + ay * ay > rr * rr) continue; tot++;
      const c = cell(xx, yy), ci = c % GW, cj = (c / GW) | 0; let ok = true;
      for (let dj = -1; dj <= 1 && ok; dj++) for (let di = -1; di <= 1 && ok; di++) { const cj2 = cj + dj, ci2 = ci + di; if (ci2 < 0 || cj2 < 0 || ci2 >= GW || cj2 >= GH) continue;
        for (let k = head[cj2 * GW + ci2]; k >= 0; k = next[k]) { const qx = x[k] - xx, qy = y[k] - yy; if (qx * qx + qy * qy < 4 * b * b) { ok = false; break; } } }
      if (ok) free++; }
    return free / tot; }
  S.stepOnce = stepOnce;
  add(p.CX, p.CY, p.D0[0] * p.V0, p.D0[1] * p.V0, 0);
  S.ev.push({ k: "start", t: 0 });
  S.advance = (t) => { while (S.t + p.DT * 0.5 < t) stepOnce(); };
  S.hash = () => { let h = 0; for (let i = 0; i < S.n; i++) h = (h * 31 + Math.round(x[i] * 100) + Math.round(y[i] * 7)) % 1000000007; return h + ":" + S.n + ":" + S.crack; };
  return S;
}
