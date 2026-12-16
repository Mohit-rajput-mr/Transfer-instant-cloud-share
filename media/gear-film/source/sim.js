// GEAR vs MARBLES v2 — our own deterministic physics sim (owner 2026-12-16: "it's a math: start with ONE marble; every marble
// it crushes becomes 2: 1, 2, 4, 8 … until the ring is so full that the gear cracks").
// A brass gear rolls round the inside of a steel ring gear (a real internal mesh: same tooth size, the gear turns backwards as it
// rolls). Marbles fall under gravity. A marble trapped between the gear and the ring is crushed and splits into exactly TWO new
// marbles, thrown out to both sides along the ring — so the count is always 1 + crushed, and it doubles every time all the
// marbles of a "generation" have been crushed. Each doubling (2, 4, 8 … marbles) adds two teeth to the gear. When a crushed
// marble's two halves find no room anywhere in the ring, the ring is jammed: the gear cracks.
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
  VT: 380, VIN: 900, VUP: 500,     // the two halves are thrown out: along the ring, in toward the middle, and up
  MAXB: 6000, VMAX: 2600,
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
  const rad = new Float64Array(N), col = new Uint8Array(N), born = new Float64Array(N), id = new Int32Array(N);
  const R = rng(20261216);
  const S = { p, n: 0, t: 0, step: 0, phi: Math.PI / 2, crushed: 0, z: p.z0, rc: M * p.z0 / 2, psi: 0, cx: 0, cy: 0, crack: -1, nextId: 0, dbl: 0,
    x, y, rad, col, born, id, ev: [], ticks: 0, lastTick: 0 };
  const KRC = 0.0577869003210697;                   // 1 − exp(−DT/0.07) as a literal (DT 1/240 s): the same bits in every engine
  const RIN = p.RP - M, RWALL = p.RP + 1.25 * M;                     // ring tooth tips / roots
  // grid for marble-marble contacts
  const CS = 2 * b + 0.5, GX0 = p.CX - p.RP - 60, GY0 = p.CY - p.RP - 60, GW = Math.ceil((2 * p.RP + 120) / CS), GH = GW;
  const head = new Int32Array(GW * GH), next = new Int32Array(N);
  const cell = (xx, yy) => { const i = Math.min(GW - 1, Math.max(0, Math.floor((xx - GX0) / CS))), j = Math.min(GH - 1, Math.max(0, Math.floor((yy - GY0) / CS))); return j * GW + i; };
  function rebuild() { head.fill(-1); for (let i = 0; i < S.n; i++) { const c = cell(x[i], y[i]); next[i] = head[c]; head[c] = i; } }
  function add(xx, yy, vx = 0, vy = 0, r = b) { if (S.n >= N) return -1; const i = S.n++; x[i] = xx; y[i] = yy; rad[i] = r; px[i] = xx - vx * p.DT; py[i] = yy - vy * p.DT; col[i] = Math.floor(R() * 7); born[i] = S.t; id[i] = S.nextId++; return i; }
  function remove(i) { const j = --S.n; if (i !== j) { x[i] = x[j]; y[i] = y[j]; rad[i] = rad[j]; px[i] = px[j]; py[i] = py[j]; col[i] = col[j]; born[i] = born[j]; id[i] = id[j]; } }
  // the gear's pose from the carrier angle: centre on a circle of radius RP − rc; spin so its teeth sit in the ring's gaps
  function pose() { const e = p.RP - S.rc; S.cx = p.CX + e * dcos(S.phi); S.cy = p.CY + e * dsin(S.phi);
    S.psi = S.phi - (p.Z * S.phi - Math.PI) / S.z; }
  const free = (xx, yy, r) => { const dc = hyp(xx - S.cx, yy - S.cy); if (dc < S.rc + M + r + 2) return false;
    const c = cell(xx, yy), ci = c % GW, cj = (c / GW) | 0;
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { const cj2 = cj + dj, ci2 = ci + di; if (ci2 < 0 || cj2 < 0 || ci2 >= GW || cj2 >= GH) continue;
      for (let k = head[cj2 * GW + ci2]; k >= 0; k = next[k]) if (k < S.n && (x[k] - xx) ** 2 + (y[k] - yy) ** 2 < (rad[k] + r + 1) ** 2) return false; }
    return true; };
  // the two new marbles: the nearest free places along the ring on each side of the crush (side = +1 / −1), thrown away from
  // it; if one side is blocked all the way round, anywhere free in the ring; if there is no room at all, the ring is jammed
  function spawnNear(xc, yc, side) { rebuild(); const a0 = datan2(yc - p.CY, xc - p.CX), dA = (2 * b + 1.5) / (RWALL - b);
    // first choice: popped out over the gear, on the ring-centre side of it (side by side), thrown up and apart
    { const ux = dcos(a0), uy = dsin(a0), e = p.RP - S.rc, r0 = e - S.rc - M - b - 4;
      for (let m = 0; m < 6 && r0 - m * (2 * b + 1) > 0; m++) { const rr = r0 - m * (2 * b + 1), xx = p.CX + ux * rr - uy * side * (b + 1.5), yy = p.CY + uy * rr + ux * side * (b + 1.5);
        if (free(xx, yy, b) && ringPen(xx, yy, b) <= 0) return add(xx, yy, -uy * side * p.VT - ux * p.VIN * 0.5, ux * side * p.VT - uy * p.VIN * 0.5 - p.VUP, b); } }
    for (let st = 1; st * dA < Math.PI * 1.02; st++) { const a = a0 + side * st * dA, ca = dcos(a), sa = dsin(a);
      for (let m = 0; m < 4; m++) { const rr = RWALL - b - 1 - m * (2 * b + 0.5), xx = p.CX + rr * ca, yy = p.CY + rr * sa;
        if (free(xx, yy, b) && ringPen(xx, yy, b) <= 0) { const tx = -sa * side, ty = ca * side; return add(xx, yy, tx * p.VT - ca * p.VIN, ty * p.VT - sa * p.VIN - p.VUP, b); } } }
    const r1 = RWALL - b - 1;
    for (let tries = 0; tries < 600; tries++) { const a = R() * TAU, rr = Math.sqrt(R()) * r1, xx = p.CX + rr * dcos(a), yy = p.CY + rr * dsin(a);
      if (free(xx, yy, b) && ringPen(xx, yy, b) <= 0) return add(xx, yy, 0, -120, b); }
    return -1; }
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
    for (const side of [1, -1]) { const j = spawnNear(cx0, cy0, side);
      if (j < 0) { S.crack = S.t; S.ev.push({ k: "crack", t: S.t, x: cx0, y: cy0, n: S.n }); return; }
      S.ev.push({ k: "spawn", t: S.t, x: x[j], y: y[j], c: col[j], id: id[j], r: rad[j], fx: cx0, fy: cy0 }); }
    // a new power of two: the marbles have doubled again → two more teeth on the gear
    while (S.n >= 2 ** (S.dbl + 1)) { S.dbl++; S.ev.push({ k: "double", t: S.t, d: S.dbl, n: 2 ** S.dbl, x: cx0, y: cy0 }); S.z = p.z0 + p.ZPER * S.dbl; S.ev.push({ k: "tooth", t: S.t, z: S.z }); } }
  function stepOnce() {
    const dt = p.DT; S.t += dt; S.step++;
    const gz = (S.z - p.z0) / 22;
    if (S.crack < 0) S.phi += p.OMEGA * (1 + p.SPEEDUP * gz * gz) * dt;          // the gear rolls a little faster as it grows
    S.rc += (M * S.z / 2 - S.rc) * KRC;                                          // the radius eases to the new size in ~0.2 s
    pose();
    const tk = Math.floor(S.phi * p.Z / TAU); if (tk !== S.lastTick && S.crack < 0) { S.lastTick = tk; S.ev.push({ k: "tick", t: S.t, z: S.z }); }
    // integrate
    for (let i = 0; i < S.n; i++) { let vx = (x[i] - px[i]) * 0.9995, vy = (y[i] - py[i]) * 0.9995 + p.g * dt * dt; const v = hyp(vx, vy) / dt; if (v > p.VMAX) { vx *= p.VMAX / v; vy *= p.VMAX / v; }
      px[i] = x[i]; py[i] = y[i]; x[i] += vx; y[i] += vy; }
    rebuild();
    let hits = 0;
    for (let it = 0; it < 2; it++) {
      for (let i = 0; i < S.n; i++) { const c = cell(x[i], y[i]), ci = c % GW, cj = (c / GW) | 0;
        for (let dj = 0; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { if (dj === 0 && di < 0) continue; const cj2 = cj + dj, ci2 = ci + di; if (ci2 < 0 || ci2 >= GW || cj2 >= GH) continue;
          for (let k = head[cj2 * GW + ci2]; k >= 0; k = next[k]) { if (dj === 0 && di === 0 && k <= i) continue;
            const dx = x[k] - x[i], dy = y[k] - y[i], d2 = dx * dx + dy * dy, rs = rad[i] + rad[k]; if (d2 >= rs * rs || d2 === 0) continue; const d = Math.sqrt(d2), pen = (rs - d) * 0.5, ux = dx / d, uy = dy / d;
            x[i] -= ux * pen; y[i] -= uy * pen; x[k] += ux * pen; y[k] += uy * pen;
            if (it === 0) { const rv = ((x[k] - px[k]) - (x[i] - px[i])) * ux + ((y[k] - py[k]) - (y[i] - py[i])) * uy; if (rv < -900 * dt && hits < 3) { hits++; S.ev.push({ k: "clack", t: S.t, x: x[i], y: y[i], v: -rv / dt }); } } } } }
      for (let i = 0; i < S.n; i++) { const vv = it === 0 ? hyp(x[i] - px[i], y[i] - py[i]) / dt : 0; const q = ring(i); if (it === 0 && q > 0.5 && vv > 700 && hits < 5) { hits++; S.ev.push({ k: "wall", t: S.t, x: x[i], y: y[i], v: vv }); } }
      if (S.crack < 0) for (let i = 0; i < S.n; i++) gear(i);   // cracked: the gear is gone, the marbles slump into its space
    }
    // crushed: after the gear has pushed it, the marble is still deep in the ring's wall or teeth: there was no room
    if (S.crack < 0) for (let i = S.n - 1; i >= 0 && S.crack < 0; i--) { if (i >= S.n) continue; const dc = hyp(x[i] - S.cx, y[i] - S.cy); if (dc > S.rc + M + rad[i] + 2) continue; if (ring(i, true) > 0.32 * rad[i]) crush(i); }
  }
  S.add = add; S.stepOnce = stepOnce; S.pose = pose;
  // ONE marble drops in from the top
  pose(); add(p.CX + 40, p.CY - 300, 0, 0);
  S.ev.push({ k: "start", t: 0 });
  S.advance = (t) => { while (S.t + p.DT * 0.5 < t) stepOnce(); };
  S.hash = () => { let h = 0; for (let i = 0; i < S.n; i++) h = (h * 31 + Math.round(x[i] * 100) + Math.round(y[i] * 7)) % 1000000007; return h + ":" + S.n + ":" + S.crushed + ":" + S.z + ":" + S.crack; };
  return S;
}
