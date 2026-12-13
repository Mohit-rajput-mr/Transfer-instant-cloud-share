// The same crossroads through five eras, each one a real road layout at real size (x east, z south, y up; right-hand traffic):
//  E0 village: two 2-lane roads, all-way stop.             E1 town: 4-lane roads, mast-arm signals with left arrows.
//  E2 highway: road B becomes a 6-lane divided highway on the ground, road A crosses it on a bridge, diamond ramps end at lights.
//  E3 cloverleaf: A becomes a highway too (viaduct, y 8 m); four 270° loops for left turns, outer ramps for right turns.
//  E4 five-level stack: L1 frontage streets (y 0, signals) · L2 highway B (y 8) · L3 highway A (y 16) · L4 two left-turn
//     flyovers (y 24) · L5 the other two (y 32). Right turns on wide outer connectors between L2 and L3.
// Every layout returns its group (for the construction time-lapse), its routes (paths the traffic drives) and its signals.
import { THREE, H } from "./kit/hd.js";
import { Path, prof, road, LANE, SHOULDER, laneOff, stopSign, signal, MAT, right } from "./roads.js";
const { V } = H;
export const MED = 4, CW = 3 * LANE + 2 * SHOULDER, CX = MED / 2 + CW / 2, AUX = CX + LANE + LANE;   // carriageway width 15.75, centre 9.875, aux lane 17.175
const FAR = 1200;

/** resample a chain of paths (concatenated) into one uniform path */
export function chain(...paths) {
  const pts = []; for (const p of paths) for (let i = 0; i < p.n; i++) { const q = p.P[i]; if (pts.length && pts[pts.length - 1].distanceTo(q) < 0.05) continue; pts.push(q.clone()); }
  const cum = [0]; for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + pts[i].distanceTo(pts[i - 1]));
  const L = cum[cum.length - 1], n = Math.max(2, Math.round(L / 0.5)), P = []; let j = 0;
  for (let i = 0; i <= n; i++) { const s = (L * i) / n; while (j < cum.length - 2 && cum[j + 1] < s) j++; const k = (s - cum[j]) / Math.max(1e-6, cum[j + 1] - cum[j]); P.push(pts[j].clone().lerp(pts[j + 1], Math.min(1, k))); }
  const p = Object.create(Path.prototype); p.n = P.length; p.step = L / n; p.len = L; p.P = P;
  p.T = P.map((_, i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(p.n - 1, i + 1)]; return b.clone().sub(a).normalize(); }); return p;
}
const HEAD = [0, Math.PI / 2, Math.PI, -Math.PI / 2];   // approach headings: from west (→ east), from north (→ south), from east, from south
const dirOf = (h) => V(Math.cos(h), 0, Math.sin(h));

// ---------------------------------------------------------------- E0 / E1: an at-grade crossroads
/** lanesEach: lanes per direction (1 = village, 2 = town). returns { group, routes: [{path, sStop, app, turn, lane}], signals: [per approach] } */
export function crossroads({ lanesEach = 1, signals = false, cx = 0, cz = 0, name = "x" } = {}) {
  const G = new THREE.Group(); G.name = name; const lanes = lanesEach * 2, w = lanes * LANE + 2 * SHOULDER, hw = w / 2;
  const A = new Path([cx - FAR, cz], 0, [{ line: 2 * FAR }]), B = new Path([cx, cz - FAR], Math.PI / 2, [{ line: 2 * FAR }]);
  G.add(road(A, { lanes, kind: "two", barriers: false, name: "A" }));
  const gb = road(B, { lanes, kind: "two", barriers: false, name: "B" }); gb.position.y = 0.012; G.add(gb);
  // the box: plain asphalt, stop bars, crosswalks
  const boxT = H.canvasTex(512, 512, (g, W) => { g.fillStyle = "#4d4d50"; g.fillRect(0, 0, W, W); const im = g.getImageData(0, 0, W, W); for (let i = 0; i < W * W; i++) { const n = (Math.random() - 0.5) * 22; im.data[i * 4] += n; im.data[i * 4 + 1] += n; im.data[i * 4 + 2] += n; } g.putImageData(im, 0, 0); });
  const box = new THREE.Mesh(new THREE.PlaneGeometry(w + 0.1, w + 0.1), new THREE.MeshStandardMaterial({ map: boxT, roughness: 0.92 })); box.rotation.x = -Math.PI / 2; box.position.set(cx, 0.045, cz); box.receiveShadow = true; G.add(box);
  const paint = new THREE.MeshStandardMaterial({ color: 0xe9e8e2, roughness: 0.7 });
  for (let a = 0; a < 4; a++) { const d = dirOf(HEAD[a]), r = right(d);
    // stop bar across the approach lanes, zebra crosswalk beyond it
    const bar = new THREE.Mesh(new THREE.PlaneGeometry(0.45, lanesEach * LANE), paint); bar.rotation.x = -Math.PI / 2; bar.rotation.z = -HEAD[a];
    const pb = V(cx, 0.05, cz).addScaledVector(d, -(hw + 4.2)).addScaledVector(r, (lanesEach * LANE) / 2); bar.position.copy(pb); G.add(bar);
    for (let k = -Math.floor(hw / 1.2); k <= Math.floor(hw / 1.2); k++) { const st = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.55), paint); st.rotation.x = -Math.PI / 2; st.rotation.z = -HEAD[a];
      st.position.copy(V(cx, 0.05, cz).addScaledVector(d, -(hw + 1.9)).addScaledVector(r, k * 1.2)); G.add(st); }
  }
  // routes: every approach, every lane, left / straight / right
  const routes = [], sig = [];
  for (let a = 0; a < 4; a++) { const h = HEAD[a], d = dirOf(h), r = right(d);
    for (let l = 0; l < lanesEach; l++) { const o = laneOff(l, lanes, "two"), c = hw + 4.4, app = 360;
      const p0 = V(cx, 0, cz).addScaledVector(d, -(c + app)).addScaledVector(r, o);
      const turns = lanesEach === 1 ? ["S", "L", "R"] : l === 0 ? ["S", "R"] : ["S", "L"];
      for (const tn of turns) { let segs;
        if (tn === "S") segs = [{ line: app + 2 * c + 360 }];
        else if (tn === "R") segs = [{ line: app }, { arc: c - laneOff(0, lanes, "two"), turn: -Math.PI / 2 }, { line: 360 }];
        else segs = [{ line: app }, { arc: c + laneOff(lanesEach - 1, lanes, "two"), turn: Math.PI / 2 }, { line: 360 }];
        routes.push({ path: new Path([p0.x, p0.z], h, segs), sStop: app - 0.6, app: a, turn: tn, lane: l }); } }
    if (signals) { const s = signal(lanesEach * LANE + 3.5, lanesEach + 1); const corner = V(cx, 0, cz).addScaledVector(d, -(hw + 3.0)).addScaledVector(r, hw + 1.4);
      s.position.copy(corner); s.rotation.y = -h + Math.PI / 2 - Math.PI / 2; s.lookAt(corner.clone().addScaledVector(d, -10)); s.rotateY(Math.PI / 2); G.add(s); sig.push(s); }
    else { const s = stopSign(); s.position.copy(V(cx, 0, cz).addScaledVector(d, -(hw + 4.6)).addScaledVector(r, hw + 0.9)); s.lookAt(s.position.clone().addScaledVector(d, -10)); G.add(s); sig.push(s); }
  }
  G.userData = { routes, signals: sig, hw };
  return G;
}

// ---------------------------------------------------------------- highways
function carriage(axis, sgn, height) {   // axis "B" (along z) or "A" (along x); sgn +1 = the carriageway heading +z / +x
  if (axis === "B") return sgn > 0 ? new Path([-CX, -FAR], Math.PI / 2, [{ line: 2 * FAR }], height) : new Path([CX, FAR], -Math.PI / 2, [{ line: 2 * FAR }], height);
  return sgn > 0 ? new Path([-FAR, CX], 0, [{ line: 2 * FAR }], height) : new Path([FAR, -CX], Math.PI, [{ line: 2 * FAR }], height);
}
/** a height profile along a carriageway: y0 flat in |coord| < flat, easing to 0 by |coord| = down */
const hwyProf = (y0, flat, down) => { const u = (c) => (c + FAR) / (2 * FAR); return prof([0, 0], [u(-down), 0], [u(-flat), y0], [u(flat), y0], [u(down), 0], [1, 0]); };
const hwyRoutes = (path, n, tag) => Array.from({ length: n }, (_, l) => ({ path, off: laneOff(l, n), flow: true, tag }));

// ---------------------------------------------------------------- E2: highway B on the ground, road A bridges over, diamond ramps
export function diamond() {
  const G = new THREE.Group(); G.name = "diamond"; const routes = [], sig = [];
  const SB = carriage("B", 1, () => 0), NB = carriage("B", -1, () => 0);
  G.add(road(SB, { lanes: 3 }), road(NB, { lanes: 3 }));
  const Ah = hwyProf(7.5, 60, 200), A = new Path([-FAR, 0], 0, [{ line: 2 * FAR }], Ah);
  G.add(road(A, { lanes: 4, kind: "two", barriers: true, noPier: (x) => Math.abs(x) < 19 }));
  const offR = Path.spline([[-AUX, -440], [-AUX, -300], [-24, -200], [-38, -110], [-45, -50], [-45, -13]], prof([0, 0], [0.5, 0], [1, 7.5]));
  const onR = Path.spline([[-45, 13], [-45, 50], [-38, 110], [-24, 200], [-AUX, 300], [-AUX, 440]], prof([0, 7.5], [0.5, 0], [1, 0]));
  const ramps = [offR, onR, offR.rotated(Math.PI), onR.rotated(Math.PI)];
  for (const p of ramps) G.add(road(p, { lanes: 1, noPier: (x) => Math.abs(x) < 19 }));
  routes.push(...hwyRoutes(SB, 3, "SB"), ...hwyRoutes(NB, 3, "NB"));
  for (const [i, p] of [[0, offR], [2, ramps[2]]].map((x) => x)) routes.push({ path: p, sStop: p.len - 1, ramp: true, tag: "off" + i });
  for (const [sgn] of [[1], [-1]]) for (let l = 0; l < 2; l++) routes.push({ path: sgn > 0 ? A : new Path([FAR, 0], Math.PI, [{ line: 2 * FAR }], (u) => Ah(1 - u)), off: laneOff(l, 4, "two"), flow: true, tag: "A" });
  // ramp-terminal signals on the bridge
  for (const sx of [-1, 1]) { const s = signal(5.5, 1); s.position.set(sx * 45 + sx * 6, 7.5, -sx * 13); s.lookAt(s.position.clone().add(V(0, 0, -sx * 10))); s.rotateY(Math.PI / 2); G.add(s); sig.push(s); }
  G.userData = { routes, signals: sig, ramps, A };
  return G;
}

// ---------------------------------------------------------------- E3: cloverleaf
export function clover() {
  const G = new THREE.Group(); G.name = "clover"; const routes = [];
  const SB = carriage("B", 1, () => 0), NB = carriage("B", -1, () => 0);
  const Ap = hwyProf(8, 260, 420), EB = carriage("A", 1, Ap), WB = carriage("A", -1, (u) => Ap(1 - u));
  const notOnB = (x) => Math.abs(x) < 19;
  G.add(road(SB, { lanes: 3 }), road(NB, { lanes: 3 }), road(EB, { lanes: 3, noPier: notOnB }), road(WB, { lanes: 3, noPier: notOnB }));
  // SB → EB loop (south-west quadrant), the others by symmetry (odd rotations climb the other way)
  const up = prof([0, 0], [0.22, 0], [0.84, 8], [1, 8]), dn = (u) => 8 - up(u);
  const loop = new Path([-AUX, -6], Math.PI / 2, [{ line: 53.2 }, { arc: 30, turn: -1.5 * Math.PI }, { line: 36 }], up);
  const loops = [0, 1, 2, 3].map((k) => (k ? loop.rotated((k * Math.PI) / 2, k % 2 ? dn : up) : loop));
  const outerPts = [[-AUX, -300], [-AUX, -220], [-26, -160], [-70, -110], [-110, -70], [-160, -26], [-220, -AUX], [-300, -AUX]];
  const oup = prof([0, 0], [0.3, 0], [0.75, 8], [1, 8]), odn = (u) => 8 - oup(u);
  const outer0 = Path.spline(outerPts, oup); const outers = [0, 1, 2, 3].map((k) => (k ? outer0.rotated((k * Math.PI) / 2, k % 2 ? odn : oup) : outer0));
  for (const p of [...loops, ...outers]) G.add(road(p, { lanes: 1, noPier: notOnB }));
  routes.push(...hwyRoutes(SB, 3, "SB"), ...hwyRoutes(NB, 3, "NB"), ...hwyRoutes(EB, 3, "EB"), ...hwyRoutes(WB, 3, "WB"));
  loops.forEach((p, k) => routes.push({ path: p, off: 0, flow: true, tag: "loop" + k, ramp: true }));
  outers.forEach((p, k) => routes.push({ path: p, off: 0, flow: true, tag: "outer" + k, ramp: true }));
  G.userData = { routes, loops, outers, SB, EB };
  return G;
}

// ---------------------------------------------------------------- E4: the five-level stack
export const LV = [0, 8, 16, 24, 32];
export function stack() {
  const G = new THREE.Group(); G.name = "stack"; const routes = [], levels = [[], [], [], [], []];
  const add = (lv, obj) => { G.add(obj); levels[lv].push(obj); obj.userData.level = lv; };
  const Bp = hwyProf(8, 450, 620), Ap = hwyProf(16, 450, 680);
  const SB = carriage("B", 1, Bp), NB = carriage("B", -1, (u) => Bp(1 - u)), EB = carriage("A", 1, Ap), WB = carriage("A", -1, (u) => Ap(1 - u));
  const FR = 46, onFront = (x, z) => [x, z].some((c) => Math.abs(Math.abs(c) - FR) < 8);
  const onB = (x) => Math.abs(x) < 19, onA = (x, z) => Math.abs(z) < 19;
  add(1, road(SB, { lanes: 3, noPier: (x, z) => onFront(x, z) })); add(1, road(NB, { lanes: 3, noPier: (x, z) => onFront(x, z) }));
  add(2, road(EB, { lanes: 3, noPier: (x, z) => onFront(x, z) || onB(x) })); add(2, road(WB, { lanes: 3, noPier: (x, z) => onFront(x, z) || onB(x) }));
  // L1: one-way frontage streets around the core, 2 lanes, signals at the four corners
  const fr = [new Path([-FR, -FAR], Math.PI / 2, [{ line: 2 * FAR }]), new Path([FR, FAR], -Math.PI / 2, [{ line: 2 * FAR }]), new Path([-FAR, FR], 0, [{ line: 2 * FAR }]), new Path([FAR, -FR], Math.PI, [{ line: 2 * FAR }])];
  fr.forEach((p, i) => { const r = road(p, { lanes: 2, barriers: false }); r.position.y = 0.01 * (i % 2 ? 1 : 2); add(0, r); routes.push(...[0, 1].map((l) => ({ path: p, off: laneOff(l, 2), flow: true, tag: "front", level: 0 }))); });
  const sig = []; for (const [x, z] of [[-FR, -FR], [FR, -FR], [-FR, FR], [FR, FR]]) { const s = signal(7.5, 2); s.position.set(x + 7.5 * Math.sign(x), 0, z + 7.5 * Math.sign(z)); s.lookAt(V(x, 0, z)); add(0, s); sig.push(s); }
  // L4 / L5: left-turn flyovers (SB→EB and NB→WB on L4; EB→NB and WB→SB on L5)
  const D = 70, Rr = D + AUX;
  const p4 = prof([0, 8], [0.06, 8], [0.36, 24], [0.62, 24], [0.94, 16], [1, 16]), p5 = prof([0, 16], [0.06, 16], [0.36, 32], [0.62, 32], [0.97, 8], [1, 8]);   // grades ≤ 9 %
  const fly = new Path([-AUX, -D - 320], Math.PI / 2, [{ line: 320 }, { arc: Rr, turn: Math.PI / 2 }, { line: 320 }], p4);
  const flys = [fly, fly.rotated(-Math.PI / 2, p5), fly.rotated(Math.PI, p4), fly.rotated(Math.PI / 2, p5)];   // SB→EB, EB→NB, NB→WB, WB→SB
  const low = (lv) => (x, z) => onFront(x, z) || onB(x) || onA(x, z);
  flys.forEach((p, k) => { const lv = k % 2 ? 4 : 3; add(lv, road(p, { lanes: 1, depth: 2.0, noPier: low(lv), straddle: true })); routes.push({ path: p, off: 0, flow: true, tag: "fly" + k, level: lv, ramp: true }); });
  // right turns: wide outer connectors L2 ↔ L3
  const rp = prof([0, 8], [0.25, 8], [0.75, 16], [1, 16]), rpd = (u) => 24 - rp(u) - 0 * u;
  const rt0 = Path.spline([[-AUX, -560], [-AUX, -460], [-26, -390], [-80, -300], [-190, -190], [-300, -80], [-390, -26], [-460, -AUX], [-560, -AUX]], rp);
  const rts = [0, 1, 2, 3].map((k) => (k ? rt0.rotated((k * Math.PI) / 2, k % 2 ? (u) => 16 - (rp(u) - 8) : rp) : rt0));
  rts.forEach((p, k) => { add(k % 2 ? 2 : 1, road(p, { lanes: 1, noPier: low(1) })); routes.push({ path: p, off: 0, flow: true, tag: "right" + k, ramp: true }); });
  routes.push(...hwyRoutes(SB, 3, "SB").map((r) => ({ ...r, level: 1 })), ...hwyRoutes(NB, 3, "NB").map((r) => ({ ...r, level: 1 })), ...hwyRoutes(EB, 3, "EB").map((r) => ({ ...r, level: 2 })), ...hwyRoutes(WB, 3, "WB").map((r) => ({ ...r, level: 2 })));
  G.userData = { routes, levels, flys, rts, SB, NB, EB, WB, signals: sig, FR };
  return G;
}
