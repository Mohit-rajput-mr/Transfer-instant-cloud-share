// GEAR vs MARBLES v2 — our own deterministic physics sim (owner 2026-12-16: "it's a math: start with ONE marble; every marble
// it crushes becomes 2: 1, 2, 4, 8 … until it is so congested the gear cracks"; "new balls fall from the centre, from the dot";
// "the gear broke too early, it should survive; the balls overlap a bit, real tension").
// A brass gear rolls round the inside of a steel ring gear (a real internal mesh: same tooth size, the gear turns backwards as it
// rolls). Marbles fall under gravity at first. A marble trapped between the gear and the ring is crushed and splits into exactly
// TWO new marbles, born at the dot in the middle of the ring (above the @orbi.films name), so the count is always 1 + crushed and
// doubles once a whole "generation" is crushed. Each doubling (2, 4, 8 …) adds two teeth to the gear. v6 (owner: "why is there a
// space at the side? don't pull them towards gravity; they should take every possible space before overlapping"): as the ring
// fills, gravity fades out, the marbles push each other apart (pressure) and the packed pile flows round the moving gear like a
// liquid, so it fills the ring evenly and the gap behind the gear closes at once. "Full" is measured (no hole left a marble
// would fit in); then new marbles squeeze in at the dot anyway, overlapping; the gear labours, slower and slower, and at 3× the
// count at which the ring was full it cracks.
// Everything is fixed-step and seeded: the same numbers come out in Node (sound events) and in the browser (picture).
export const P = {
  W: 1080, H: 1920, CX: 540, CY: 960,
  Z: 60, RP: 444,                 // ring: 60 teeth, pitch radius (px)
  z0: 8, ZPER: 2,                 // the gear starts with 8 teeth and gains 2 per doubling
  b: 7,                           // marble radius
  g: 2300,                        // gravity px/s²
  DT: 1 / 240,                    // physics step
  OMEGA: 1.4,                     // carrier: one lap of the ring in 4.5 s at the start
  SPEEDUP: 1.2,                   // … a little faster as the gear grows
  DOTY: -34,                      // the dot the new marbles are born at: the ring's centre, just above the @orbi.films name
  VT: 110, VUP: 60,               // … nudged apart sideways (and a little up) so the two can be seen as two
  NCRACK: 9000,                   // scale of the squeeze (how overfull, 0 … 1): the gear survives the ring filling up; marbles keep coming
  CRACKX: 3,                      // … and squeeze into each other until there are 3× as many as when the ring was measured full: then it cracks
  CAP: 2300,                      // about this many fit at random packing (area); the ramps below are set from it
  FULLHOLE: 0.005,                // "full" = measured: fewer than 0.5 % of the ring still has a hole a whole marble would fit in
  SQRATE: 420, B0: 0.45,          // from 45 % of CAP the gear crushes at most this many a second (falling to 40 % of it as it labours),
                                  // so the pile has time to spread into every space before it is called full
  SOFT: 0.1,                      // contact stiffness once the ring is full
  JAM: 0.9,                       // velocity kept per step once the ring is full (a jammed pile does not bounce about)
  G0: 0.3, G1: 0.7,               // owner 2026-12-16 v6: "don't make them pull towards gravity": gravity fades out between 30 % and 70 % of CAP
  HS: 18, KS: 2, S0: 0.3, S1: 0.7, // pressure: marbles push apart a little beyond touching (range HS), strength KS, faded in over S0 … S1 of CAP
  DB: 1, F0: 0.4, F1: 0.8,        // liquid flow round the moving gear, faded in over F0 … F1 of CAP
  SPR: 150,                       // new marbles look for room only this close to the dot; else they squeeze in at the dot
  MAXB: 10000, VMAX: 2600,
};
export const M = 2 * P.RP / P.Z;  // module (px per tooth / π)

function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const TAU = Math.PI * 2;
const hyp = (a, b) => Math.sqrt(a * a + b * b);           // not Math.hypot: its rounding differs between JS engines; sqrt is exact (IEEE)
// sin / cos / atan2 from + − × ÷ and sqrt only: Math.sin/cos/atan2 are NOT bit-identical between Node and Chromium (different
// libm), and one rounding difference grows into a different film. These are exact to ~1e-15 and give the same bits everywhere.
const PIO2_HI = 1.5707963267341256, PIO2_LO = 6.077100506506192e-11;
function sc(x) { const k = Math.round(x / 1.5707963267948966), r = (x - k * PIO2_HI) - k * PIO2_LO, r2 = r * r;
  const s = r * (1 + r2 * (-1 / 6 + r2 * (1 / 120 + r2 * (-1 / 5040 + r2 * (1 / 362880 + r2 * (-1 / 39916800 + r2 * (1 / 6227020800 + r2 * (-1 / 1307674368000))))))));
  const c = 1 + r2 * (-1 / 2 + r2 * (1 / 24 + r2 * (-1 / 720 + r2 * (1 / 40320 + r2 * (-1 / 3628800 + r2 * (1 / 479001600 + r2 * (-1 / 87178291200 + r2 / 20922789888000)))))));
  const q = ((k % 4) + 4) % 4; return q === 0 ? [s, c] : q === 1 ? [c, -s] : q === 2 ? [-s, -c] : [-c, s]; }
export const dsin = (x) => sc(x)[0], dcos = (x) => sc(x)[1];
function datan(t) { let neg = t < 0; if (neg) t = -t; let inv = t > 1; if (inv) t = 1 / t;
  t = t / (1 + Math.sqrt(1 + t * t)); t = t / (1 + Math.sqrt(1 + t * t));   // atan(t) = 4·atan(t'), |t'| ≤ 0.2
  const t2 = t * t; let s = 0; for (let n = 21; n >= 1; n -= 2) s = 1 / n - t2 * s; let a = 4 * t * s; if (inv) a = 1.5707963267948966 - a; return neg ? -a : a; }
export function datan2(y, x) { if (x > 0) return datan(y / x); if (x < 0) return y >= 0 ? datan(y / x) + Math.PI : datan(y / x) - Math.PI; return y > 0 ? 1.5707963267948966 : y < 0 ? -1.5707963267948966 : 0; }

export function createSim(opt = {}) {
  const p = Object.assign({}, P, opt), b = p.b, N = p.MAXB;
  const x = new Float64Array(N), y = new Float64Array(N), px = new Float64Array(N), py = new Float64Array(N);
  const pres = new Float64Array(N), rad = new Float64Array(N), col = new Uint8Array(N), born = new Float64Array(N), id = new Int32Array(N);
  const R = rng(20261216);
  const S = { p, n: 0, t: 0, step: 0, phi: Math.PI / 2, crushed: 0, z: p.z0, rc: M * p.z0 / 2, psi: 0, cx: 0, cy: 0, crack: -1, full: -1, fullN: -1, holes: 1, budget: 0, nextId: 0, dbl: 0,
    x, y, rad, col, born, id, pres, press: 0, ev: [], ticks: 0, lastTick: 0 };
  const KRC = 0.0577869003210697;                   // 1 − exp(−DT/0.07) as a literal (DT 1/240 s): the same bits in every engine
  const RIN = p.RP - M, RWALL = p.RP + 1.25 * M;                     // ring tooth tips / roots
  // grid for marble-marble contacts
  const CS = 2 * b + 0.5, GX0 = p.CX - p.RP - 60, GY0 = p.CY - p.RP - 60, GW = Math.ceil((2 * p.RP + 120) / CS), GH = GW;
  const head = new Int32Array(GW * GH), next = new Int32Array(N);
  const cell = (xx, yy) => { const i = Math.min(GW - 1, Math.max(0, Math.floor((xx - GX0) / CS))), j = Math.min(GH - 1, Math.max(0, Math.floor((yy - GY0) / CS))); return j * GW + i; };
  function rebuild() { head.fill(-1); for (let i = 0; i < S.n; i++) { const c = cell(x[i], y[i]); next[i] = head[c]; head[c] = i; } }
  function add(xx, yy, vx = 0, vy = 0, r = b) { if (S.n >= N) return -1; const i = S.n++; x[i] = xx; y[i] = yy; rad[i] = r; px[i] = xx - vx * p.DT; py[i] = yy - vy * p.DT; col[i] = Math.floor(R() * 7); born[i] = S.t; id[i] = S.nextId++; return i; }
  function remove(i) { const j = --S.n; if (i !== j) { x[i] = x[j]; y[i] = y[j]; rad[i] = rad[j]; pres[i] = pres[j]; px[i] = px[j]; py[i] = py[j]; col[i] = col[j]; born[i] = born[j]; id[i] = id[j]; } }
  // the gear's pose from the carrier angle: centre on a circle of radius RP − rc; spin so its teeth sit in the ring's gaps
  function pose() { const e = p.RP - S.rc; S.cx = p.CX + e * dcos(S.phi); S.cy = p.CY + e * dsin(S.phi);
    S.psi = S.phi - (p.Z * S.phi - Math.PI) / S.z; }
  const free = (xx, yy, r) => { const dc = hyp(xx - S.cx, yy - S.cy); if (dc < S.rc + M + r + 2) return false;
    const c = cell(xx, yy), ci = c % GW, cj = (c / GW) | 0;
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { const cj2 = cj + dj, ci2 = ci + di; if (ci2 < 0 || cj2 < 0 || ci2 >= GW || cj2 >= GH) continue;
      for (let k = head[cj2 * GW + ci2]; k >= 0; k = next[k]) if (k < S.n && (x[k] - xx) ** 2 + (y[k] - yy) ** 2 < (rad[k] + r + 1) ** 2) return false; }
    return true; };
  // the two new marbles are born at the dot in the middle of the ring (just above "@orbi.films", owner 2026-12-16) and fall
  // from there, nudged apart (side = +1 / −1). If the dot is covered, the nearest free place to it (rings of places round
  // it); if there is no room anywhere in the ring, the ring is jammed
  function spawnNear(side) { rebuild(); const ox = p.CX, oy = p.CY + p.DOTY, st = 2 * b + 1;
    if (free(ox + side * (b + 0.6), oy, b)) return add(ox + side * (b + 0.6), oy, side * p.VT, -p.VUP, b);
    for (let k = 1; k * st < p.SPR; k++) { const rr = k * st, na = Math.max(6, Math.floor(TAU * rr / st)), a0 = side > 0 ? 0 : Math.PI;
      for (let m = 0; m < na; m++) { const a = a0 + side * m * TAU / na, xx = ox + rr * dcos(a), yy = oy + rr * dsin(a);
        if (free(xx, yy, b) && ringPen(xx, yy, b) <= 0 && hyp(xx - p.CX, yy - p.CY) < RWALL - b - 1) return add(xx, yy, side * p.VT * 0.5, 0, b); } }
    // no room near the dot: it squeezes in right there anyway, overlapping its neighbours (the pile is under tension now)
    return add(ox + side * (2 + 3 * R()), oy + (R() - 0.5) * 4, 0, 0, b); }
  // push a marble out of a disc obstacle; returns the penetration that was removed
  function outOf(i, ox, oy, rr) { const dx = x[i] - ox, dy = y[i] - oy, d2 = dx * dx + dy * dy, m = rr + rad[i]; if (d2 >= m * m) return 0; const d = Math.sqrt(d2) || 1e-6, pen = m - d; x[i] += dx / d * pen; y[i] += dy / d * pen; return pen; }
  // ring: wall (stay inside the root circle) + its teeth (two discs per tooth); returns the deepest penetration
  function ring(i, measureOnly = false) { const b = rad[i], dx = x[i] - p.CX, dy = y[i] - p.CY, d = hyp(dx, dy); let pen = 0;
    if (d > RWALL - b) { const q = d - (RWALL - b); pen = q; if (!measureOnly) { x[i] -= dx / d * q; y[i] -= dy / d * q; } }
    if (d > RIN - b - 2) { const a = datan2(dy, dx), k0 = Math.round(a / TAU * p.Z);
      for (let k = k0 - 1; k <= k0 + 1; k++) { const ak = k * TAU / p.Z, c = dcos(ak), s = dsin(ak);
        for (const [rr, rad] of [[p.RP - 0.42 * M, 0.42 * M], [p.RP + 0.45 * M, 0.62 * M]]) { const ox = p.CX + c * rr, oy = p.CY + s * rr;
          if (measureOnly) { const q = rad + b - hyp(x[i] - ox, y[i] - oy); if (q > pen) pen = q; } else { const q = outOf(i, ox, oy, rad); if (q > pen) pen = q; } } } }
    return pen; }
  function ringPen(xx, yy, r) { const sx = x[N - 1], sy = y[N - 1], sr = rad[N - 1]; x[N - 1] = xx; y[N - 1] = yy; rad[N - 1] = r; const q = ring(N - 1, true); x[N - 1] = sx; y[N - 1] = sy; rad[N - 1] = sr; return q; }
  // the gear: body (root circle) + teeth (two discs per tooth), moves the marble out (kinematic)
  function gear(i) { const b = rad[i], dx = x[i] - S.cx, dy = y[i] - S.cy, d = hyp(dx, dy); if (d > S.rc + M + b + 1) return 0; let pen = 0;
    const q0 = outOf(i, S.cx, S.cy, S.rc - 1.25 * M); if (q0 > pen) pen = q0;
    const a = datan2(dy, dx), k0 = Math.round((a - S.psi) / TAU * S.z);
    for (let k = k0 - 1; k <= k0 + 1; k++) { const ak = S.psi + k * TAU / S.z, c = dcos(ak), s = dsin(ak);
      for (const [rr, rad] of [[S.rc + 0.42 * M, 0.42 * M], [S.rc - 0.45 * M, 0.62 * M]]) { const q = outOf(i, S.cx + c * rr, S.cy + s * rr, rad); if (q > pen) pen = q; } }
    return pen; }
  function crush(i) { const cx0 = x[i], cy0 = y[i]; S.ev.push({ k: "crush", t: S.t, x: cx0, y: cy0, c: col[i], id: id[i], r: rad[i], n: S.crushed + 1 }); S.crushed++; remove(i);
    for (const side of [1, -1]) { const j = spawnNear(side);
      S.ev.push({ k: "spawn", t: S.t, x: x[j], y: y[j], c: col[j], id: id[j], r: rad[j], fx: cx0, fy: cy0 }); }
    // a new power of two: the marbles have doubled again → two more teeth on the gear
    while (S.n >= 2 ** (S.dbl + 1)) { S.dbl++; S.ev.push({ k: "double", t: S.t, d: S.dbl, n: 2 ** S.dbl, x: cx0, y: cy0 }); S.z = p.z0 + p.ZPER * S.dbl; S.ev.push({ k: "tooth", t: S.t, z: S.z }); }
    if (S.full < 0 && S.n >= p.CAP) S.full = S.n;   // the pile is packed from here on (contacts soften, motion is damped)
    // three times what the ring holds: the gear cannot take any more
    if (S.fullN > 0 && S.n >= p.CRACKX * S.fullN) { S.crack = S.t; S.ev.push({ k: "crack", t: S.t, x: cx0, y: cy0, n: S.n }); } }
  function stepOnce() {
    const dt = p.DT; S.t += dt; S.step++;
    const gz = (S.z - p.z0) / 22;
    S.press = Math.min(1, Math.max(0, (S.n - p.CAP) / (p.NCRACK - p.CAP)));       // how overfull the ring is (0 … 1)
    if (S.crack < 0) S.phi += p.OMEGA * (1 + p.SPEEDUP * gz * gz) * (0.12 + 0.88 * (1 - S.press) ** 2) * dt;   // a little faster as it grows; it labours, slower and slower, once the ring is overfull
    S.rc += (M * S.z / 2 - S.rc) * KRC;                                          // the radius eases to the new size in ~0.2 s
    const ocx = S.cx, ocy = S.cy; pose();
    // once the ring is packed the pile moves like a dense liquid: the gear pushes it round itself and it closes in behind at once
    // (potential flow of a disc of radius rc moving with velocity V, with the ring wall as a streamline by the circle theorem:
    // u − iv = V a²/(z − z0)² − V̄ a² R²/(R² − z̄0 z)²). Carried along, not pushed: positions and previous positions move together
    const fw = p.DB * Math.min(1, Math.max(0, (S.n / p.CAP - p.F0) / (p.F1 - p.F0)));
    if (fw > 0 && S.step > 1) { const Vx = (S.cx - ocx) * fw, Vy = (S.cy - ocy) * fw, ae = S.rc + M + b, a2 = ae * ae, R2 = RWALL * RWALL, z0x = S.cx - p.CX, z0y = S.cy - p.CY;
      for (let i = 0; i < S.n; i++) { const zx = x[i] - p.CX, zy = y[i] - p.CY;
        // term 1: V a² / (z − z0)²
        let dx = zx - z0x, dy = zy - z0y; let q = dx * dx + dy * dy; if (q < a2) continue; let qx = (dx * dx - dy * dy) / (q * q), qy = -2 * dx * dy / (q * q);   // 1/(dz)²
        let wx = a2 * (Vx * qx - Vy * qy), wy = a2 * (Vx * qy + Vy * qx);
        // term 2: − V̄ a² R² / (R² − z̄0 z)²
        const ex = R2 - (z0x * zx + z0y * zy), ey = -(z0x * zy - z0y * zx); q = ex * ex + ey * ey; qx = (ex * ex - ey * ey) / (q * q); qy = -2 * ex * ey / (q * q);
        wx -= a2 * R2 * (Vx * qx + Vy * qy); wy -= a2 * R2 * (Vx * qy - Vy * qx);
        // w = u − iv  →  (u, v) = (wx, −wy)
        x[i] += wx; y[i] -= wy; px[i] += wx; py[i] -= wy; } }
    const tk = Math.floor(S.phi * p.Z / TAU); if (tk !== S.lastTick && S.crack < 0) { S.lastTick = tk; S.ev.push({ k: "tick", t: S.t, z: S.z }); }
    // integrate
    // once the ring is overfull, the pile is jammed: strong damping, or the overlap pushes (position-based) turn into speed
    // and the whole pile boils (measured 40 px a frame without it)
    const dmp = S.full >= 0 ? p.JAM : S.n > 0.8 * p.CAP ? 0.9995 - (0.9995 - p.JAM) * (S.n - 0.8 * p.CAP) / (0.2 * p.CAP) : 0.9995;
    // … and gravity eases off: in a jammed, overfull ring the squeeze from every side holds the pile up, so it stays full to the top
    const gk = 1 - Math.min(1, Math.max(0, (S.n - p.G0 * p.CAP) / ((p.G1 - p.G0) * p.CAP)));
    for (let i = 0; i < S.n; i++) { let vx = (x[i] - px[i]) * dmp, vy = (y[i] - py[i]) * dmp + p.g * gk * dt * dt; const v = hyp(vx, vy) / dt; if (v > p.VMAX) { vx *= p.VMAX / v; vy *= p.VMAX / v; }
      px[i] = x[i]; py[i] = y[i]; x[i] += vx; y[i] += vy; }
    rebuild(); pres.fill(0, 0, S.n);
    // overfull: softer contacts (the squeezed pile settles into overlap instead of every pair fighting every step)
    const stiff = S.full >= 0 ? 1 - (1 - p.SOFT) * Math.min(1, S.press / 0.1) : 1;
    let hits = 0;
    for (let it = 0; it < 2; it++) {
      for (let i = 0; i < S.n; i++) { const c = cell(x[i], y[i]), ci = c % GW, cj = (c / GW) | 0;
        for (let dj = 0; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { if (dj === 0 && di < 0) continue; const cj2 = cj + dj, ci2 = ci + di; if (ci2 < 0 || ci2 >= GW || cj2 >= GH) continue;
          for (let k = head[cj2 * GW + ci2]; k >= 0; k = next[k]) { if (dj === 0 && di === 0 && k <= i) continue;
            const dx = x[k] - x[i], dy = y[k] - y[i], d2 = dx * dx + dy * dy, rs = rad[i] + rad[k]; if (d2 >= rs * rs || d2 === 0) continue; const d = Math.sqrt(d2), pen = (rs - d) * 0.5 * stiff, ux = dx / d, uy = dy / d;
            x[i] -= ux * pen; y[i] -= uy * pen; x[k] += ux * pen; y[k] += uy * pen; if (it === 0) { pres[i] += pen; pres[k] += pen; }
            if (it === 0) { const rv = ((x[k] - px[k]) - (x[i] - px[i])) * ux + ((y[k] - py[k]) - (y[i] - py[i])) * uy; if (rv < -900 * dt && hits < 3) { hits++; S.ev.push({ k: "clack", t: S.t, x: x[i], y: y[i], v: -rv / dt }); } } } } }
      for (let i = 0; i < S.n; i++) { const vv = it === 0 ? hyp(x[i] - px[i], y[i] - py[i]) / dt : 0; const q = ring(i); if (it === 0 && q > 0.5 && vv > 700 && hits < 5) { hits++; S.ev.push({ k: "wall", t: S.t, x: x[i], y: y[i], v: vv }); } }
      if (S.crack < 0) for (let i = 0; i < S.n; i++) gear(i);   // cracked: the gear is gone, the marbles slump into its space
    }
    // pressure: marbles push each other apart a little beyond touching (range HS), so the pile spreads evenly over every free
    // space in the ring before anything overlaps, and the gap the gear leaves behind refills at once
    const ks = p.KS * Math.min(1, Math.max(0, (S.n - p.S0 * p.CAP) / ((p.S1 - p.S0) * p.CAP)));
    if (ks > 0) { const H = p.HS, H2 = H * H, R2 = 2;
      for (let i = 0; i < S.n; i++) { const c = cell(x[i], y[i]), ci = c % GW, cj = (c / GW) | 0;
        for (let dj = 0; dj <= R2; dj++) for (let di = -R2; di <= R2; di++) { if (dj === 0 && di < 0) continue; const cj2 = cj + dj, ci2 = ci + di; if (ci2 < 0 || ci2 >= GW || cj2 >= GH) continue;
          for (let k = head[cj2 * GW + ci2]; k >= 0; k = next[k]) { if (dj === 0 && di === 0 && k <= i) continue;
            const dx = x[k] - x[i], dy = y[k] - y[i], d2 = dx * dx + dy * dy; if (d2 >= H2 || d2 === 0) continue; const d = Math.sqrt(d2), w = 1 - d / H, f = ks * w * w / d;
            x[i] -= dx * f; y[i] -= dy * f; x[k] += dx * f; y[k] += dy * f; } } }
      for (let i = 0; i < S.n; i++) ring(i);
      if (S.crack < 0) for (let i = 0; i < S.n; i++) gear(i); }
    // is the ring full? measured, not assumed: sample it every 4 px (outside the gear) and count the places where a whole marble
    // would still fit without touching another; under FULLHOLE of the ring → full (the subtitle, the strain sound and the crack
    // count, CRACKX × this, all follow from it)
    if (S.fullN < 0 && S.n >= 0.9 * p.CAP && S.step % 12 === 0) { rebuild(); S.holes = holes();
      if (S.holes < p.FULLHOLE || S.n >= 1.6 * p.CAP) { S.fullN = S.n; S.ev.push({ k: "full", t: S.t, n: S.n, holes: S.holes }); } }
    // crushed: after the gear has pushed it, the marble is still deep in the ring's wall or teeth: there was no room
    // once the ring is full the gear can only crush so fast: a steady budget, so the squeeze builds evenly and holds out
    const metered = S.n >= p.B0 * p.CAP;
    if (metered) S.budget = Math.min(S.budget + p.SQRATE * (1 - 0.6 * S.press) * dt, 4);
    if (S.crack < 0) for (let i = S.n - 1; i >= 0 && S.crack < 0; i--) { if (i >= S.n) continue; if (metered && S.budget < 1) break; const dc = hyp(x[i] - S.cx, y[i] - S.cy); if (dc > S.rc + M + rad[i] + 2) continue; if (ring(i, true) > 0.32 * rad[i]) { if (metered) S.budget -= 1; crush(i); } }
  }
  function holes() { const G = 4, rr = RIN - b, ge = S.rc + M + b; let free = 0, tot = 0;
    for (let yy = p.CY - rr; yy <= p.CY + rr; yy += G) for (let xx = p.CX - rr; xx <= p.CX + rr; xx += G) {
      const ax = xx - p.CX, ay = yy - p.CY, gx = xx - S.cx, gy = yy - S.cy; if (ax * ax + ay * ay > rr * rr || gx * gx + gy * gy < ge * ge) continue; tot++;
      const c = cell(xx, yy), ci = c % GW, cj = (c / GW) | 0; let ok = true;
      for (let dj = -1; dj <= 1 && ok; dj++) for (let di = -1; di <= 1 && ok; di++) { const cj2 = cj + dj, ci2 = ci + di; if (ci2 < 0 || cj2 < 0 || ci2 >= GW || cj2 >= GH) continue;
        for (let k = head[cj2 * GW + ci2]; k >= 0; k = next[k]) { const qx = x[k] - xx, qy = y[k] - yy; if (qx * qx + qy * qy < 4 * b * b) { ok = false; break; } } }
      if (ok) free++; }
    return free / tot; }
  S.add = add; S.stepOnce = stepOnce; S.pose = pose;
  // ONE marble, falling from the dot
  pose(); add(p.CX, p.CY + p.DOTY, 0, 0);
  S.ev.push({ k: "start", t: 0 });
  S.advance = (t) => { while (S.t + p.DT * 0.5 < t) stepOnce(); };
  S.hash = () => { let h = 0; for (let i = 0; i < S.n; i++) h = (h * 31 + Math.round(x[i] * 100) + Math.round(y[i] * 7)) % 1000000007; return h + ":" + S.n + ":" + S.crushed + ":" + S.z + ":" + S.crack; };
  return S;
}
