// EVERY DOMINO TIPS 2 — our own model (owner 2026-12-16 picked "1 domino tips 2, those tip 4 … until 1,024 fall in a wave").
// One domino stands in the middle. It falls and tips two lines, left and right; every line ends at a T where its last domino tips
// two more lines, at right angles; ten doublings: 1 → 2 → 4 … → 1,024. The lines are laid out as an H-tree (a fractal that fills
// a square; chips use the same shape to send one clock signal to many places at the same moment): every path from the middle to
// an end is the same length, and the wave runs at one speed, so all 1,024 last dominoes fall at exactly the same instant.
// The lines halve in length every second doubling (48, 48, 24, 24, 12, 12, 6, 6, 3, 3 dominoes), so the doublings come faster and
// faster. Everything is precomputed (build): render(t) just reads it, so any frame can be drawn on its own.
export const P = {
  W: 1080, H: 1920, CX: 540, CY: 960,
  GENS: 10,                 // doublings
  L1: 240,                  // the first two lines are 240 px long; every second generation halves: 240 240 120 120 … 15 15
  D: 5,                     // domino spacing along a line (px): half the height, as real domino lines are set
  V: 62,                    // the wave: px per second (one domino every D/V = 0.08 s on every line)
  T0: 1.5,                  // the first domino is tipped
  TAU: 0.3,                 // a domino takes this long to fall
  DW: 5, DT: 1.7, DH: 10,   // a domino seen from above: width across the line, thickness, height (it falls this far). Real 2 : 1
                            // proportions; 10 is the most that lets an end domino fall flat without landing on the line 15 px away
};
export function build(opt = {}) {
  const p = Object.assign({}, P, opt), dom = [], br = [];
  // the first domino: in the middle, falls "up" (away from the viewer's chin) into the T of the first two lines
  dom.push({ x: p.CX, y: p.CY, ux: 0, uy: -1, gen: 0, t: p.T0, end: true, leaf: false, path: 0 });
  let tips = [{ x: p.CX, y: p.CY, path: 0 }];
  for (let g = 1; g <= p.GENS; g++) {
    const L = p.L1 / 2 ** Math.floor((g - 1) / 2), horiz = g % 2 === 1, n = Math.round(L / p.D), nt = [];
    for (const tp of tips) for (const sgn of [-1, 1]) { const ux = horiz ? sgn : 0, uy = horiz ? 0 : sgn, b = { gen: g, x0: tp.x, y0: tp.y, ux, uy, L, t0: p.T0 + (tp.path + p.D) / p.V, i0: dom.length };
      for (let i = 1; i <= n; i++) { const s = i * p.D, path = tp.path + s;
        dom.push({ x: tp.x + ux * s, y: tp.y + uy * s, ux, uy, gen: g, t: p.T0 + path / p.V, end: i === n, leaf: i === n && g === p.GENS, path }); }
      b.i1 = dom.length; br.push(b); nt.push({ x: tp.x + ux * L, y: tp.y + uy * L, path: tp.path + L }); }
    tips = nt; }
  const END = Math.max(...dom.map((d) => d.t));
  // the wave is synchronous: every distinct hit time, with how many dominoes are hit at it (all fronts of one generation together)
  const groups = []; { const m = new Map(); for (const d of dom) { const k = d.t.toFixed(6); if (!m.has(k)) m.set(k, { t: d.t, gen: d.gen, n: 0, leaf: d.leaf, end: d.end }); m.get(k).n++; }
    for (const v of m.values()) groups.push(v); groups.sort((a, b) => a.t - b.t); }
  const genT = []; for (let g = 0; g <= p.GENS; g++) genT.push(Math.min(...dom.filter((d) => d.gen === g).map((d) => d.t)));
  dom.sort((a, b) => a.t - b.t);
  return { p, dom, br, groups, genT, END, leaves: dom.filter((d) => d.leaf).length };
}
