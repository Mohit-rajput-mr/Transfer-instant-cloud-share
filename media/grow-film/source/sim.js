// EVERY BOUNCE, IT GROWS — our own deterministic physics: one ball drops from the dot in the middle of a steel ring and bounces
// under gravity; every time it hits the ring it grows a little. The bigger it is, the less room it has, so the bounces come
// faster and faster, until the ball fills the ring exactly. Fixed step, only + − × ÷ and sqrt (bit-identical in Node and
// Chromium), so the sound (Node) and the picture (browser) come from the same numbers.
export const P = {
  W: 1080, H: 1920, CX: 540, CY: 960,
  R: 440,              // inside radius of the ring
  r0: 16,              // the ball at the start
  DOTY: -34,           // it drops from the dot above the @orbi.films name
  g: 2200,             // gravity px/s²
  DT: 1 / 1200,
  GK: 0.012, GMIN: 0.55, // growth per bounce: GK × the gap left, at least GMIN px
  VX0: 240,            // a small sideways push at the start
  HE: 470,             // energy: every bounce restores the speed the ball would have falling from this height above the centre
};
export function createSim(opt = {}) {
  const p = Object.assign({}, P, opt);
  const S = { p, t: 0, x: 0, y: p.DOTY, vx: p.VX0, vy: 0, r: p.r0, n: 0, fit: -1, ev: [], hist: [] };
  const E = p.g * p.HE;                                   // ½v² − g·y = E  (y down, centre at 0)
  function stepOnce() {
    const dt = p.DT; S.t += dt;
    if (S.fit >= 0) return;
    S.vy += p.g * dt; S.x += S.vx * dt; S.y += S.vy * dt;
    const d = Math.sqrt(S.x * S.x + S.y * S.y), lim = p.R - S.r;
    if (d > lim) {
      const nx = S.x / d, ny = S.y / d; S.x = nx * lim; S.y = ny * lim;
      const vn = S.vx * nx + S.vy * ny;
      if (vn > 0) { S.vx -= 2 * vn * nx; S.vy -= 2 * vn * ny;
        const sp0 = Math.sqrt(S.vx * S.vx + S.vy * S.vy), want = 2 * (E + p.g * S.y);
        if (want > 0 && sp0 > 0) { const k = Math.sqrt(want) / sp0; S.vx *= k; S.vy *= k; }
        S.n++; const gap = p.R - S.r, gr = Math.max(p.GMIN, p.GK * gap);
        S.ev.push({ k: "bounce", t: S.t, x: p.CX + nx * p.R, y: p.CY + ny * p.R, nx, ny, r: S.r, n: S.n, v: vn });
        S.r = Math.min(p.R, S.r + gr);
        if (p.R - S.r < 0.6) { S.r = p.R; S.x = 0; S.y = 0; S.fit = S.t; S.ev.push({ k: "fit", t: S.t, n: S.n }); return; }
        const l2 = p.R - S.r, d2 = Math.sqrt(S.x * S.x + S.y * S.y); if (d2 > l2) { S.x = S.x / d2 * l2; S.y = S.y / d2 * l2; } } } }
  S.stepOnce = stepOnce;
  S.advance = (t) => { while (S.t + p.DT * 0.5 < t) stepOnce(); };
  S.hash = () => `${Math.round(S.x * 1000)}:${Math.round(S.y * 1000)}:${S.n}:${Math.round(S.r * 1000)}`;
  return S;
}
