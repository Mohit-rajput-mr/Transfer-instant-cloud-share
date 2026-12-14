// The coin mech: a 2D layout (the plane the coins roll in) and a small physics sim, pure JS (runs in the browser and in node).
// Frame: X = metres deeper into the machine from the inside of the door, Y = metres up from the slot's centre line, coins in the
// plane Z = 0 (their faces look along ±Z). Every coin seen in the film runs through this sim; the numbers on screen come from it.
//
// Real physics used:
//  · a disc rolling without slipping down a slope θ accelerates at (2/3)·g·sin θ (half its energy goes into spin);
//  · a conductor moving through a magnet's field gets eddy currents that brake it with a force ∝ its speed: dv/dt = −k·v,
//    k grows with the metal's conductivity (copper > the quarter's copper-nickel sandwich > nickel-plated steel);
//  · steel is ferromagnetic: the magnet pulls it in and holds it;
//  · off the end of a rail the coin flies a parabola; how far it gets depends on its exit speed.
export const G = 9.81;
// ---- coins (real sizes; masses from size × density, or the mint's published weight) ----
export const COINS = {
  // st = in-plane conductance of the disc, σ·t summed over its layers (MS/m · mm): what the eddy currents flow in.
  //   quarter: two Cu-Ni faces 0.29 mm (σ ≈ 2.9) + a pure copper core 1.17 mm (σ ≈ 58) → 58·1.17 + 2.9·0.58 ≈ 69.5
  //   copper slug: 58 · 1.75 = 101.5 (but heavier: 7.25 g) → it brakes ≈ 14 % harder per gram than the quarter
  quarter: { name: "US quarter", r: 0.01213, h: 0.00175, m: 5.67, st: 69.5, steel: false },   // 24.26 mm × 1.75 mm, 5.67 g
  dime: { name: "dime", r: 0.008955, h: 0.00135, m: 2.268, st: 53.6, steel: false },          // 17.91 mm × 1.35 mm, 2.268 g, same sandwich
  big: { name: "bigger coin", r: 0.0153, h: 0.00215, m: 11.34, st: 85.4, steel: false },       // 30.61 mm (half-dollar size)
  token: { name: "plastic token", r: 0.01213, h: 0.00175, m: 1.1, st: 0, steel: false },       // same size, ~1 g of plastic
  washer: { name: "steel washer", r: 0.0120, h: 0.0016, m: 5.4, st: 0, steel: true },         // 24 mm zinc-plated steel washer
  copper: { name: "copper slug", r: 0.01213, h: 0.00175, m: 7.25, st: 101.5, steel: false },    // solid copper, same size: 7.25 g
  canada: { name: "Canadian quarter", r: 0.01194, h: 0.00158, m: 4.4, st: 0, steel: true },   // 23.88 mm × 1.58 mm, multi-ply plated steel
  // lead: σ ≈ 4.8 MS/m and dense (11.3 g/cm³): st = 4.8·1.75 = 8.4 for 9.1 g → it hardly brakes at all
  lead: { name: "lead slug", r: 0.01213, h: 0.00175, m: 9.1, st: 8.4, steel: false },
  // a low-alloy copper (σ ≈ 50 MS/m, 8.9 g/cm³): σ/ρ ≈ the quarter's, so it brakes almost the same at any thickness.
  //   thin (0.6 mm): 2.5 g, below what tips the balance; thick (2.4 mm): heavy enough, but thicker than the gauge allows
  alloyThin: { name: "thin copper alloy", r: 0.01213, h: 0.0006, m: 2.47, st: 30, steel: false },
  alloyThick: { name: "thick copper alloy", r: 0.01213, h: 0.0024, m: 9.9, st: 120, steel: false },
  // a brass token with a 6 mm hole in the middle: the spring pin drops into the hole and holds it
  holed: { name: "token with a hole", r: 0.01213, h: 0.00175, m: 6.1, st: 25, steel: false, hole: 0.003 },
};
// ---- the parts (segments the coin's rim touches), built from a few numbers so the layout can be tuned against the sim ----
const S = (a, b, tag) => ({ a, b, tag });
export const Q = { s1: 0.28, g1: 0.0205, d1: 0.0020, l1a: 0.036, l1b: 0.030, g2: 0.022, d2: 0.014, half: 0.019, rest: 0.16, tip: -0.30, s2: 0.31, l2: 0.085, dr2: 0.018, knife: 0.0302, kdy: 0.035, kmag: 0.9, m0: 0.3, m1: 0.75, far: 0.0344, fdy: 0.03, back: 0.075, maxH: 0.0021, pin: 0.016 };
export const P = {};
export function build(q = Q) {
  Object.assign(Q, q); const y0 = -0.030, x0 = -0.001;
  const a1 = [x0, y0], b1 = [x0 + Q.l1a, y0 - Q.l1a * Q.s1];
  const a1b = [b1[0] + Q.g1, b1[1] - Q.g1 * Q.s1 - Q.d1], b1b = [a1b[0] + Q.l1b, a1b[1] - Q.l1b * Q.s1];
  const cf = [b1b[0] + Q.g2, b1b[1] - Q.d2];   // the cradle's front end (at rest)
  const ca = Q.rest, piv = [cf[0] + Q.half * Math.cos(ca), cf[1] + Q.half * Math.sin(ca) - 0.0045];
  const cEnd = [piv[0] + Q.half * Math.cos(Q.tip), piv[1] + Q.half * Math.sin(Q.tip)];
  const a2 = [cEnd[0] + 0.002, cEnd[1] - Q.dr2], b2 = [a2[0] + Q.l2, a2[1] - Q.l2 * Q.s2];
  Object.assign(P, { slotY: 0, entryX: 0.013, r1a: [a1, b1], r1b: [a1b, b1b],
    cradle: { piv, half: Q.half, y: 0.0045, rest: Q.rest, tip: Q.tip, need: 3.0 },
    r2: [a2, b2], mag: { x0: a2[0] + Q.l2 * Q.m0, x1: a2[0] + Q.l2 * Q.m1, yc: 0, gap: 0.0042 },
    knife: [b2[0] + Q.knife, b2[1] - Q.kdy] });
  P.far = [P.knife[0] + Q.far, P.knife[1] - Q.fdy];   // the accept window's far edge: a coin flying past it was too fast
  P.backX = P.knife[0] + Q.back;
  P.pin = [a1b[0] + Q.pin, 0];   // the spring pin over rail 1b (its height is set by the coin track)
  P.stops = [P.entryX, P.slotY];   // the thickness gauge: two spring stops at the entry
  P.mag.yc = a2[1] - (P.mag.x0 + P.mag.x1 - 2 * a2[0]) / 2 * Q.s2 + 0.012;
  P.rejTop = [[P.knife[0] - 0.001, P.knife[1] - 0.012], [0.006, -0.214]];
  P.lightDrop = [b1b[0], cf[0]]; P.smallDrop = [b1[0], a1b[0]];
  return P;
}
build();
// static walls: the door, the entry chute, the rails, the chutes
export function walls(st, open = false) {   // open: the return lever has swung the rails, the balance and the magnet back: everything drops to the reject slide
  const w = [
    S([0, 0.03], [0, -0.031], "door"), S([0.031, 0.03], [0.031, -0.004], "entryBack"),
    ...(open ? [] : [S(P.r1a[0], P.r1a[1], "r1"), S(P.r1b[0], P.r1b[1], "r1"), S(P.r2[0], P.r2[1], "r2"), S(P.r2[0], [P.r2[0][0], P.r2[0][1] + 0.012], "r2lip")]),
    ...(Q.noKnife ? [] : [S(P.knife, [P.knife[0], -0.30], "knife")]),
    S(P.rejTop[0], P.rejTop[1], "rej"),
    S([0.006, -0.214], [-0.004, -0.2165], "rejLip"),
    S(P.far, [P.far[0], -0.30], "far"),
    S([P.backX, -0.05], [P.backX, -0.30], "back"),
  ];
  if (!open) { const c = cradleSeg(st ? st.cradleA : P.cradle.rest); w.push(S(c[0], c[1], "cradle")); }
  return w;
}
export function cradleSeg(a) {
  const { piv, half, y } = P.cradle, ca = Math.cos(a), sa = Math.sin(a);
  const pt = (x, yy) => [piv[0] + x * ca - yy * sa, piv[1] + x * sa + yy * ca];
  return [pt(-half, y), pt(half, y)];
}
// distance from point p to segment ab, with the closest point
function segDist(p, a, b) {
  const ab = [b[0] - a[0], b[1] - a[1]], ap = [p[0] - a[0], p[1] - a[1]]; const L2 = ab[0] * ab[0] + ab[1] * ab[1];
  const t = Math.max(0, Math.min(1, (ap[0] * ab[0] + ap[1] * ab[1]) / L2)); const c = [a[0] + ab[0] * t, a[1] + ab[1] * t];
  const d = Math.hypot(p[0] - c[0], p[1] - c[1]); return { d, c, t };
}
/** run one coin. opts: { p0:[x,y], v0:[vx,vy], t0, dt, tEnd, gates: (t) => ({ cradleLock, open }) }
 *  returns samples every `every` s: { t, x, y, a (spin, rad), v, mode, cradleA, tag } and events */
export function run(coinKey, opts = {}) {
  const C = COINS[coinKey]; const R = C.r; const dt = opts.dt || 0.0002, every = opts.every || 1 / 240, tEnd = opts.tEnd || 3;
  let p = (opts.p0 || [P.entryX, P.slotY]).slice(), v = (opts.v0 || [0.12, 0]).slice(), spin = 0, w = 0, t = 0;
  const st = { cradleA: P.cradle.rest, cradleW: 0 }; const out = [], ev = [];
  let mode = "fall", stuck = null, last = -1, tag = "", onCradle = 0, done = false;
  const mark = (k) => { if (!ev.find((e) => e.k === k)) ev.push({ k, t, x: p[0], y: p[1], v: Math.hypot(v[0], v[1]) }); };
  for (let i = 0; t <= tEnd && !done; i++, t += dt) {
    // the balance: a coin resting on the cradle adds its weight at its lever arm; heavy enough → it tips (a damped swing)
    const cs = cradleSeg(st.cradleA); const onC = segDist(p, cs[0], cs[1]).d < R + 0.0006;
    if (onC) onCradle += dt; else onCradle = 0;
    const heavy = onC && C.m >= P.cradle.need && !(opts.lockCradle);
    const target = heavy ? P.cradle.tip : P.cradle.rest; const kS = heavy ? 260 : 120;
    st.cradleW += (-(st.cradleA - target) * kS - st.cradleW * 18) * dt; st.cradleA += st.cradleW * dt;
    st.cradleA = Math.max(P.cradle.tip, Math.min(P.cradle.rest, st.cradleA));
    // the magnet: a steel coin is pulled in and held; a conductor is braked (eddy currents)
    const inMag = p[0] > P.mag.x0 - R * 0.6 && p[0] < P.mag.x1 + R * 0.6 && Math.abs(p[1] - P.mag.yc) < 0.02 && !(opts.magOpen && opts.magOpen(t));
    if (inMag) mark("magIn"); else if (ev.find((e) => e.k === "magIn")) mark("magOut");
    if (!stuck && C.h > Q.maxH && t < 0.05) { stuck = P.stops.slice(); mark("blocked"); }   // too thick: the gauge's stops hold it in the entry
    if (!stuck && C.hole && mode === "roll" && tag === "r1" && p[0] >= P.pin[0]) { stuck = p.slice(); mark("pinned"); }   // the pin drops into the hole
    if (stuck) { if (opts.magOpen && opts.magOpen(t)) { stuck = null; mode = "fall"; } else { p = stuck.slice(); v = [0, 0]; w = 0; } }
    if (!stuck) {
      let ax = 0, ay = -G;
      if (inMag && C.steel) { const cx = (P.mag.x0 + P.mag.x1) / 2; ax += (cx - p[0]) * 900; ay += (P.mag.yc - p[1]) * 900 + G * 0.9; v = [v[0] * 0.97, v[1] * 0.97];
        if (Math.hypot(v[0], v[1]) < 0.02 && Math.abs(cx - p[0]) < 0.004) { stuck = p.slice(); mark("stuck"); } }
      const kE = Q.kmag * C.st / C.m; if (inMag && kE) { ax += -kE * v[0]; ay += -kE * v[1]; }
      // contact: find the supporting surfaces
      const ws = walls(st, !!(opts.magOpen && opts.magOpen(t))); let contact = null;
      v[0] += ax * dt; v[1] += ay * dt; p[0] += v[0] * dt; p[1] += v[1] * dt;
      for (const s of ws) { const q = segDist(p, s.a, s.b); if (q.d < R && q.d > 1e-9) {
        const n = [(p[0] - q.c[0]) / q.d, (p[1] - q.c[1]) / q.d]; p[0] += n[0] * (R - q.d); p[1] += n[1] * (R - q.d);
        // a moving cradle pushes the coin with its own surface speed
        let sv = [0, 0]; if (s.tag === "cradle") { const r = [q.c[0] - P.cradle.piv[0], q.c[1] - P.cradle.piv[1]]; sv = [-st.cradleW * r[1], st.cradleW * r[0]]; }
        const rv = [v[0] - sv[0], v[1] - sv[1]], vn = rv[0] * n[0] + rv[1] * n[1];
        if (vn < 0) { const e = Math.abs(vn) > 0.25 ? 0.22 : 0.0; v[0] -= (1 + e) * vn * n[0]; v[1] -= (1 + e) * vn * n[1]; if (Math.abs(vn) > 0.12) ev.push({ k: "hit", tag: s.tag, t, x: p[0], y: p[1], vn: -vn }); }
        if (n[1] > 0.35) contact = { n, s }; } }
      // rolling: on a support, only 2/3 of gravity's pull along the slope speeds it up (the rest spins it up)
      if (contact) { const n = contact.n, tg = [n[1], -n[0]]; const gt = -G * tg[1]; const vt = v[0] * tg[0] + v[1] * tg[1];
        const corr = gt * (1 - 2 / 3) * dt; v[0] -= corr * tg[0]; v[1] -= corr * tg[1]; w = -vt / R; mode = "roll"; tag = contact.s.tag;
        if (tag === "r1") mark("r1"); if (tag === "cradle") mark("cradle"); if (tag === "r2") mark("r2"); if (tag === "rej") mark("reject"); }
      else mode = "fly";
      spin += w * dt;
      if (p[0] > P.knife[0] && p[0] < P.far[0] && p[1] < P.far[1] - 0.012) mark("accept");
      if (p[0] > P.far[0] && p[1] < P.far[1] - 0.008) mark("fast");
      if (!ev.find((e) => e.k === "cross") && p[1] < P.knife[1] && p[0] > P.r2[1][0]) ev.push({ k: "cross", t, x: p[0], y: p[1], v: Math.hypot(v[0], v[1]) });
      if (p[1] < -0.29) { done = true; }
      if (p[0] < -0.004 && p[1] < -0.2) { mark("returned"); done = true; }
    }
    if (t - last >= every - 1e-9) { last = t; out.push({ t, x: p[0], y: p[1], a: spin, v: Math.hypot(v[0], v[1]), vx: v[0], vy: v[1], mode, tag, cradleA: st.cradleA, stuck: !!stuck }); }
  }
  return { coin: coinKey, R, out, ev, every, end: t };
}
/** sample a run at time t (linear between samples) */
export function at(run_, t) {
  const o = run_.out; if (t <= 0) return o[0]; const i = Math.min(o.length - 2, Math.floor(t / run_.every)); if (i < 0) return o[0];
  const a = o[i], b = o[i + 1], k = Math.max(0, Math.min(1, (t - a.t) / Math.max(1e-6, b.t - a.t)));
  const L = (x, y) => x + (y - x) * k; return { ...a, x: L(a.x, b.x), y: L(a.y, b.y), a: L(a.a, b.a), v: L(a.v, b.v), cradleA: L(a.cradleA, b.cradleA), done: t > o[o.length - 1].t };
}
export const evT = (r, k) => (r.ev.find((e) => e.k === k) || {}).t;
