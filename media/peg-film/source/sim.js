// EVERY PEG MAKES 2 — our own deterministic model: one marble drops from the dot at the top of a peg triangle. Every time a
// marble hits a peg it splits into two: one bounces off to the left, one to the right. After 10 rows there are 2^10 = 1,024
// marbles, and the number that hit each peg (and land in each bin) is a number of Pascal's triangle: C(row, k). Each bounce
// is a ballistic hop (gravity G) of its own height, so the 1,024 spread out into a stream. Everything is precomputed from a
// seeded hash with + − × ÷ and sqrt only (bit-identical in Node and Chromium): sound (Node) and picture (browser) agree.
export const P = {
  W: 1080, H: 1920, CX: 540,
  ROWS: 10, SX: 82, SY: 60, Y0: 525,     // pegs: row k has k+1 pegs at x = CX + (j − k/2)·SX, y = Y0 + k·SY
  PR: 17, r: 6.2,                         // peg and marble radius
  G: 300,                                 // gravity for the hops (px/s²): low, so the film reads like slow motion
  T0: 2.2, T1: 0.75,                      // hop time off row 0 … off the last row (the first splits are slow and high)
  JIT: 1.0,                               // each bounce: hop time × (0.8 … 0.8 + JIT·(0.3 … 1 by row)): the marbles spread into a stream
  DROP: 0.7,                              // the first marble falls from the dot (at rest) onto the top peg
  BIN0: 1112, BINH: 462,                  // bins: mouth at BIN0, floor at BIN0 + BINH, walls between bins
};
const C = (n, k) => { let v = 1; for (let i = 1; i <= k; i++) v = v * (n - i + 1) / i; return Math.round(v); };
export function build(opt = {}) {
  const p = Object.assign({}, P, opt), N = p.ROWS, rr = p.r;
  const pegX = (k, j) => p.CX + (j - k / 2) * p.SX, pegY = (k) => p.Y0 + k * p.SY, seat = (k) => pegY(k) - p.PR - rr;  // where a marble touches a peg
  let a = 20261216 >>> 0; const R = () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  // a hop from (x0,y0) to (x1,y1) taking T: constant horizontal speed, vertical under gravity
  const hop = (x0, y0, x1, y1, t0, T) => ({ x0, y0, x1, y1, t0, T, vy: (y1 - y0 - 0.5 * p.G * T * T) / T });
  const marbles = [];   // each: { segs: [hop…], born, bin, slot, end, col path }
  const hits = [];      // every peg hit: { t, k, j }
  // breadth-first: a marble arriving at peg (k, j) at time t splits into two
  let front = [{ t: p.DROP, j: 0, segs: [hop(p.CX, seat(0) - 0.5 * p.G * p.DROP * p.DROP, p.CX, seat(0), 0, p.DROP)], born: 0 }];
  // the first segment above is a straight fall from the dot (vy0 = 0): y0 chosen so it starts at rest
  for (let k = 0; k < N; k++) { const next = [];
    for (const m of front) { hits.push({ t: m.t, k, j: m.j, x: pegX(k, m.j), y: pegY(k) });
      const Tk = p.T0 + (p.T1 - p.T0) * k / (N - 1);
      for (const side of [0, 1]) { const T = Tk * (0.8 + p.JIT * (0.3 + 0.7 * k / (N - 1)) * R()), j2 = m.j + side;
        const x1 = k + 1 < N ? pegX(k + 1, j2) : p.CX + (j2 - N / 2) * p.SX, y1 = k + 1 < N ? seat(k + 1) : p.BIN0;
        const sg = hop(pegX(k, m.j) + (side ? 1 : -1) * 2, seat(k), x1, y1, m.t, T);
        next.push({ t: m.t + T, j: j2, segs: side === 0 ? m.segs.concat([sg]) : [sg], born: side === 0 ? m.born : m.t, parent: side ? m : null }); } }
    front = next; }
  // landing: each marble falls from the bin mouth to its slot; slots fill in order of arrival
  const binCount = new Array(N + 1).fill(0), perRow = Math.floor((p.SX - 6) / (2 * rr));
  front.sort((u, v) => u.t - v.t);
  for (const m of front) { const s = binCount[m.j]++, row = Math.floor(s / perRow), col = s % perRow;
    const xs = p.CX + (m.j - N / 2) * p.SX + (col - (perRow - 1) / 2) * 2 * rr + (row % 2 ? 0.5 : -0.5) * rr;
    const ys = p.BIN0 + p.BINH - rr - 1 - row * 2 * rr * 0.88;
    const vIn = m.segs[m.segs.length - 1].vy + p.G * m.segs[m.segs.length - 1].T;      // speed at the bin mouth
    const dy = ys - p.BIN0, Tf = (-vIn + Math.sqrt(vIn * vIn + 2 * p.G * dy)) / p.G;
    m.segs.push({ x0: p.CX + (m.j - N / 2) * p.SX, y0: p.BIN0, x1: xs, y1: ys, t0: m.t, T: Tf, vy: vIn });
    m.land = m.t + Tf; m.bin = m.j; m.slot = s; m.xs = xs; m.ys = ys; marbles.push(m); }
  hits.sort((u, v) => u.t - v.t);
  const lands = marbles.map((m) => ({ t: m.land, bin: m.bin, slot: m.slot, x: m.xs, y: m.ys })).sort((u, v) => u.t - v.t);
  const END = lands[lands.length - 1].t;
  const DOT = [p.CX, seat(0) - 0.5 * p.G * p.DROP * p.DROP];
  return { p, marbles, hits, lands, END, C, pegX, pegY, perRow, DOT, binCount };
}
// position of a marble at time t (null if not born yet)
export function posAt(m, t) { if (t < m.born) return null; let sg = null; for (const s of m.segs) { if (t >= s.t0) sg = s; else break; }
  if (!sg) return null; const u = Math.min(t - sg.t0, sg.T); const x = sg.x0 + (sg.x1 - sg.x0) * (u / sg.T), y = sg.y0 + sg.vy * u + 0.5 * P.G * u * u;
  return u >= sg.T && sg === m.segs[m.segs.length - 1] ? [sg.x1, sg.y1, 1] : [x, y, 0]; }
