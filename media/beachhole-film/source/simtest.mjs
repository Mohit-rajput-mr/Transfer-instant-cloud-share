// node simtest.mjs — checks the solver: still water stays still (well-balanced), mass is conserved, a bore runs up a beach,
// the sand hill is eroded and slumps. Prints numbers; exits 1 on failure.
import { Sim } from "./sim.js";
let bad = 0; const ok = (c, m) => { console.log((c ? "ok  " : "FAIL") + " " + m); if (!c) bad++; };
// 1. lake at rest over a bump
{ const s = new Sim({ x0: 0, z0: 0, nx: 40, nz: 40, dx: 0.25, dt: 1 / 120, sand: false, bed: (x, z) => 0.3 * Math.exp(-((x - 5) ** 2 + (z - 5) ** 2)), wet0: () => 1 });
  for (let i = 0; i < 240; i++) s.step(); let m = 0; for (let k = 0; k < s.N; k++) m = Math.max(m, Math.hypot(s.hu[k], s.hv[k])); ok(m < 1e-4, "lake at rest: max |hu| " + m.toExponential(2)); }
// 2. dam break in a closed-ish box: mass
{ const s = new Sim({ x0: 0, z0: 0, nx: 60, nz: 20, dx: 0.2, dt: 1 / 240, sand: false, bed: () => 0, wet0: (x) => x < 4 ? 1 : 0.1 , solidFn: (x, z) => x < 0.2 || x > 11.8 || z < 0.2 || z > 3.8 });
  const M = () => s.h.reduce((a, b) => a + b, 0); const m0 = M(); for (let i = 0; i < 480; i++) s.step(); ok(Math.abs(M() - m0) / m0 < 1e-4, "dam break mass drift " + (Math.abs(M() - m0) / m0).toExponential(2)); }
// 3. bore up a beach with a sand hill
{ const bed = (x, z) => -1.5 + 0.04 * z + 1.6 * Math.max(0, 1 - Math.hypot(x, z - 40) / 2.6) ** 1.6;
  const s = new Sim({ x0: -10, z0: 0, nx: 80, nz: 260, dx: 0.25, dt: 1 / 120, bed, wet0: () => 0, bc: (t) => ({ eta: Math.min(1, t / 3) * 2.2, base: 0 }) });
  const t0 = Date.now(); const hill0 = s.sample("b", 0, 40); let tFront = null;
  while (s.t < 25) { s.step(); if (tFront == null && (s.sample("h", 0, 30) ?? 0) > 0.1) tFront = s.t; }
  const ms = (Date.now() - t0) / s.steps; const hill1 = s.sample("b", 0, 40);
  console.log("  step " + ms.toFixed(2) + " ms for " + s.N + " cells; front at z=30 at t=" + tFront?.toFixed(2) + "; speed there", s.vel(0, 30).map(v => v.toFixed(2)).join(","), "; hill top", hill0.toFixed(2), "->", hill1.toFixed(2), "; foam max", Math.max(...s.foam).toFixed(2), "; C max", Math.max(...s.C).toFixed(3), "spray", s.spray.length);
  ok(tFront != null, "bore reaches the hill"); ok(hill1 < hill0 - 0.2, "hill eroded/slumped"); ok(s.h.every(Number.isFinite), "finite");
  let mn = 0; for (let k = 0; k < s.N; k++) mn = Math.min(mn, s.h[k]); ok(mn >= 0, "depth ≥ 0"); }
// 4. a bore against a wall: push, spray; a body stops against a square block and slides past a round one
{ const s = new Sim({ x0: -6, z0: -20, nx: 60, nz: 140, dx: 0.2, dt: 1 / 120, sand: false, bed: (x, z) => 0.02 * z, wet0: () => 0,
    solidFn: (x, z) => (Math.abs(x + 3) < 0.3 && Math.abs(z - 3) < 0.3) || Math.hypot(x - 3, z - 3) < 0.6, bc: (t) => ({ eta: 1.5, u: 3 }) });
  const sq = s.addBody({ id: "sq", x: -3, z: -6, yaw: 0, r: 0.4, len: 0, mass: 0.15, area: 0.5, draft: 0.2 }), rd = s.addBody({ id: "rd", x: 3.3, z: -6, yaw: 0, r: 0.4, len: 0, mass: 0.15, area: 0.5, draft: 0.2 });
  let F = 0; while (s.t < 12) { s.step(); F = Math.max(F, s.force); }
  console.log("  peak push", (F * 1.025).toFixed(2), "t·m/s² → kN", (F * 1.025).toFixed(1), "; square body z", sq.z.toFixed(2), "hit", sq.hitT.toFixed(2), "; round body z", rd.z.toFixed(2), "x", rd.x.toFixed(2), "spray", s.spray.length);
  ok(sq.z < 3 && sq.hitT > 0, "square column stops the body"); ok(rd.z > 5, "round column lets it slide past"); ok(F > 0, "wall push measured"); }
process.exit(bad ? 1 : 0);
