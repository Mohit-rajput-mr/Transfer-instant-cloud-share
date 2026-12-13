// Traffic for each era, precomputed once (deterministic, so every render worker sees the same cars).
//  · Streets (E0 / E1 and ramp ends): every car follows the Intelligent Driver Model (real car-following: it keeps a time gap,
//    accelerates ~1.4 m/s², brakes ~2 m/s²) behind the car ahead in its lane, and treats the stop line as a wall until it may go.
//    E0 all-way stop: each car stops, waits ≥ 1 s, then the crossing serves one car at a time, first to stop goes first.
//    E1 signals: a 35 s two-phase cycle with protected left arrows; a car stops on red / yellow if it can, a queue clears
//    about one car every two seconds on green (that number comes out of the model, it isn't imposed).
//  · Highways and ramps without lights: free flow at a steady speed with a natural spread of gaps.
import { THREE, H } from "./kit/hd.js";
import { TYPES } from "./cars.js";
const { V, clamp } = H;
export const DT = 1 / 35;
const KINDS = [["sedan", 34], ["suv", 26], ["hatch", 20], ["pickup", 12], ["truck", 6]];

function rng(seed) { let s = seed >>> 0 || 1; return () => ((s = (s * 16807) % 2147483647) / 2147483647); }
function pickKind(R, trucks = 1) { const tot = KINDS.reduce((a, [, w], i) => a + (i === 4 ? w * trucks : w), 0); let x = R() * tot;
  for (let i = 0; i < KINDS.length; i++) { x -= i === 4 ? KINDS[i][1] * trucks : KINDS[i][1]; if (x <= 0) return KINDS[i][0]; } return "sedan"; }

/** signal state for a movement at time t. cycle: A green / yellow / A left arrow / yellow / all red / B … (s) */
export const CYCLE = [["Ag", 9], ["Ay", 2], ["AL", 4], ["ALy", 1.5], ["R1", 1], ["Bg", 9], ["By", 2], ["BL", 4], ["BLy", 1.5], ["R2", 1]];
const CYC = CYCLE.reduce((a, [, d]) => a + d, 0);
export function phase(t, off = 0) { let u = (((t + off) % CYC) + CYC) % CYC; for (const [p, d] of CYCLE) { if (u < d) return [p, u, d]; u -= d; } return ["R1", 0, 1]; }
/** light for an approach (0/2 = road A, 1/3 = road B) and turn: "g" | "y" | "r" */
export function light(t, app, turn, off = 0) { const [p] = phase(t, off), ax = app % 2 ? "B" : "A";
  if (p[0] !== ax) return "r";
  if (turn === "L") return p === ax + "L" ? "g" : p === ax + "Ly" ? "y" : "r";
  return p === ax + "g" ? "g" : p === ax + "y" ? "y" : "r"; }

/** IDM acceleration */
const IDM = { a: 1.4, b: 2.0, T: 1.25, s0: 2.2, d: 4 };
const idm = (v, v0, gap, dv) => { const ss = IDM.s0 + Math.max(0, v * IDM.T + (v * dv) / (2 * Math.sqrt(IDM.a * IDM.b))); return IDM.a * (1 - Math.pow(v / v0, IDM.d) - (ss / Math.max(0.1, gap)) ** 2); };

/**
 * A street scene: routes [{path, sStop, app, turn, lane}] (crossroads) → cars arriving on each approach lane.
 * control: "stop" | "signal". rate(t): arrivals per second per approach lane. returns {cars, track(t)}
 */
export function streets(routes, { control = "stop", t0 = 0, t1 = 60, warm = 40, rate = () => 0.1, v0 = 13.4, seed = 1, sigOff = 0, trucks = 1 }) {
  const R = rng(seed), lanes = new Map();
  for (const r of routes) { const k = r.app + ":" + r.lane; if (!lanes.has(k)) lanes.set(k, []); lanes.get(k).push(r); }
  const cars = [], N = Math.ceil((t1 - t0 + warm) / DT);
  // arrivals: a Poisson-like stream per lane, entering 330 m before the line
  for (const [, rs] of lanes) { let t = t0 - warm + R() * 4; while (t < t1) { const r = rs[Math.floor(R() * rs.length)], kind = pickKind(R, trucks);
      cars.push({ r, kind, len: TYPES[kind].L, paint: Math.floor(R() * 12), tIn: t, s: 0, v: v0 * 0.9, S: new Float32Array(N).fill(-1), lane: rs, stopAt: null, go: false, wait: 0 });
      const lam = Math.max(0.01, rate(t)); t += Math.max(1.6, -Math.log(1 - R()) / lam); } }
  cars.sort((a, b) => a.tIn - b.tIn);
  const byLane = new Map(); for (const c of cars) { const k = c.r.app + ":" + c.r.lane; if (!byLane.has(k)) byLane.set(k, []); byLane.get(k).push(c); }
  const fifo = []; let lastGo = -99, lastCar = null;
  for (let i = 0; i < N; i++) { const t = t0 - warm + i * DT;
    for (const [, list] of byLane) { let lead = null;
      for (const c of list) { if (t < c.tIn) break; if (c.s > c.r.path.len - 2) { c.done = true; continue; }
        // leader in the same lane, until the leader is past the box (then its own path diverges)
        let gap = 1e9, dv = 0; if (lead && !lead.done && lead.s < lead.r.sStop + 30) { gap = lead.s - c.s - lead.len; dv = c.v - lead.v; }
        // the stop line as a wall
        const dLine = c.r.sStop - c.s - c.len / 2;
        if (!c.go && dLine > -1) {
          if (control === "signal") { const L = light(t, c.r.app, c.r.turn, sigOff); const canStop = dLine > (c.v * c.v) / (2 * 3.5);
            if (L === "g" || (L === "y" && !canStop)) c.go = true; else if (dLine < gap) { gap = Math.max(0.05, dLine + IDM.s0); dv = c.v; } }
          else { if (dLine < gap) { gap = Math.max(0.05, dLine + IDM.s0); dv = c.v; }
            if (dLine < 1.2 && c.v < 0.3) { if (c.stopAt === null) { c.stopAt = t; fifo.push(c); } } } }
        const acc = clamp(idm(c.v, v0, gap, dv), -6, IDM.a); c.v = Math.max(0, c.v + acc * DT); c.s += c.v * DT; c.S[i] = c.s; lead = c; }
    }
    if (control === "stop" && fifo.length) { const c = fifo[0]; const clear = !lastCar || lastCar.s > lastCar.r.sStop + 16 || t - lastGo > 4.2;
      if (t - c.stopAt > 1.0 && clear) { c.go = true; fifo.shift(); lastGo = t; lastCar = c; } }
  }
  const P = V(), D = V();
  return { cars, each(t, f) { const i = Math.round((t - (t0 - warm)) / DT); if (i < 0 || i >= N) return;
    for (const c of cars) { const s = c.S[i]; if (s < 0 || s > c.r.path.len - 1) continue; c.r.path.at(s, c.r.off || 0, 0, P); c.r.path.tan(s, D); f(c.kind, P, D, c.paint, c); } } };
}

/** free flow on routes [{path, off}]: spacing ~ headway·v with a spread; each car keeps its slot (s = s0 + v·t mod len) */
export function flow(routes, { v = 29, headway = 2.2, seed = 7, trucks = 1, skipStart = 0 } = {}) {
  const R = rng(seed), cars = [];
  for (const r of routes) { const L = r.path.len, vv = (r.ramp ? 0.62 : 1) * v * (0.94 + R() * 0.1); let s = R() * 30;
    while (s < L) { const kind = pickKind(R, trucks); cars.push({ r, kind, paint: Math.floor(R() * 12), s0: s, v: vv }); s += vv * headway * (0.55 + R() * 1.3) + TYPES[kind].L; } }
  const P = V(), D = V();
  return { cars, each(t, f) { for (const c of cars) { const L = c.r.path.len; const s = (((c.s0 + c.v * t) % L) + L) % L; if (s < 1 || s > L - 1) continue;
    c.r.path.at(s, c.r.off || 0, 0, P); c.r.path.tan(s, D); f(c.kind, P, D, c.paint, c); } } };
}
