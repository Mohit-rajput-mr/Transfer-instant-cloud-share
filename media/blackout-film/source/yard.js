// THE SWITCHYARD: a 400 kV outdoor substation built to real practice (engineering geometry, not a landmark):
//  · strung main bus: galvanised lattice portals (20 m beams), twin-bundle aluminium conductors on strain strings of
//    cap-and-pin disc insulators, jumpers looping under each beam; 3 phases 7 m apart;
//  · three feeder bays below it: disconnectors, current transformers, live-tank SF6 breakers (T-heads, two breaks),
//    surge arresters, all on brown glazed porcelain with grading rings, joined by flexible jumpers ~8 m up;
//  · transformers, cable trenches, control building, floodlight masts, gravel; transmission towers leaving the yard;
//  · a coal power station behind it (boiler house, turbine hall, two stacks, plumes).
// Every live conductor is also exported as a polyline (WIRES) for the thread simulation (contacts → short circuits).
import { THREE, H } from "./kit/hd.js";
import { mergeGeometries } from "./kit/lib/jsm/utils/BufferGeometryUtils.js";
import { NOISE } from "./air.js";
const { V, clamp, lerp } = H;
const scene = H.scene;
const TAU = Math.PI * 2;
export const YARD = new THREE.Group(); scene.add(YARD); YARD.visible = false;
export const YTEXP = [];
const texL = new THREE.TextureLoader();
const tex = (u, srgb = false, rx = 1, ry = rx) => { let ok; YTEXP.push(new Promise((r) => (ok = r))); const t = texL.load(u, ok, undefined, ok); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
export const YU = { uLit: { value: 1 }, uMorning: { value: 0 }, uTime: { value: 0 } };   // floodlights / plant windows on; morning look

// ---------- materials ----------
const GALV = new THREE.MeshStandardMaterial({ color: 0x9ca3a8, roughness: 0.5, metalness: 0.7 });
const GALVD = new THREE.MeshStandardMaterial({ color: 0x7d858b, roughness: 0.55, metalness: 0.65 });
const PORC = new THREE.MeshPhysicalMaterial({ color: 0x4b2a1b, roughness: 0.22, metalness: 0, clearcoat: 0.9, clearcoatRoughness: 0.12 });
const POLY = new THREE.MeshPhysicalMaterial({ color: 0x8e9396, roughness: 0.4, clearcoat: 0.4 });
const GLASS = new THREE.MeshPhysicalMaterial({ color: 0x3f6a5c, roughness: 0.08, metalness: 0, clearcoat: 1, transmission: 0, sheen: 0 });
const ALU = new THREE.MeshStandardMaterial({ color: 0xc2c6c9, roughness: 0.32, metalness: 0.92 });
const GREY = new THREE.MeshStandardMaterial({ color: 0x6c7276, roughness: 0.45, metalness: 0.5 });
const CAB = new THREE.MeshStandardMaterial({ color: 0x9aa3a0, roughness: 0.55, metalness: 0.35 });
const TANK = new THREE.MeshStandardMaterial({ color: 0x5d6a63, roughness: 0.5, metalness: 0.4 });
const CONC = new THREE.MeshStandardMaterial({ map: tex("kit/ph/concrete_floor_worn_001/concrete_floor_worn_001_diff_1k.jpg", true, 1, 1), color: 0xb8b4ac, roughness: 0.9 });

// ---------- geometry helpers ----------
const _o = new THREE.Object3D();
/** a box member from a to b (section s × s, or sx × sy) */
function member(a, b, sx, sy = sx) { const L = a.distanceTo(b); const g = new THREE.BoxGeometry(sx, sy, L); _o.position.copy(a).lerp(b, 0.5); _o.lookAt(b); _o.updateMatrix(); g.applyMatrix4(_o.matrix); return g; }
function cyl(a, b, r, seg = 10, r2 = r) { const L = a.distanceTo(b); const g = new THREE.CylinderGeometry(r2, r, L, seg, 1); g.rotateX(Math.PI / 2); _o.position.copy(a).lerp(b, 0.5); _o.lookAt(b); _o.updateMatrix(); g.applyMatrix4(_o.matrix); return g; }
const merge = (gs) => { const ng = gs.map((g) => (g.index ? g.toNonIndexed() : g)); for (const g of ng) { for (const k of Object.keys(g.attributes)) if (!["position", "normal", "uv"].includes(k)) g.deleteAttribute(k); } return mergeGeometries(ng); };
/** tapered square lattice column, base w0 → top w1, height h (galvanised angles + K bracing) */
function latticeCol(h, w0, w1, step = 1.4, leg = 0.11, br = 0.06) {
  const gs = []; const n = Math.max(2, Math.round(h / step)); const c = (i, sx, sz) => { const k = i / n, w = lerp(w0, w1, k) / 2; return V(sx * w, k * h, sz * w); };
  const C = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  for (let i = 0; i < n; i++) for (let j = 0; j < 4; j++) { const [ax, az] = C[j], [bx, bz] = C[(j + 1) % 4];
    gs.push(member(c(i, ax, az), c(i + 1, ax, az), leg));
    gs.push(member(c(i, ax, az), c(i, bx, bz), br * 0.9));
    gs.push(member(i % 2 ? c(i, ax, az) : c(i, bx, bz), i % 2 ? c(i + 1, bx, bz) : c(i + 1, ax, az), br)); }
  for (let j = 0; j < 4; j++) { const [ax, az] = C[j], [bx, bz] = C[(j + 1) % 4]; gs.push(member(c(n, ax, az), c(n, bx, bz), br)); }
  return merge(gs); }
/** square lattice truss along +x, length L, section w (y) × d (z) */
function truss(L, w, d, step = 1.25) {
  const gs = []; const n = Math.round(L / step); const p = (i, sy, sz) => V((i / n) * L, sy * w / 2, sz * d / 2);
  const C = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  for (let j = 0; j < 4; j++) { const [ay, az] = C[j]; gs.push(member(p(0, ay, az), p(n, ay, az), 0.1)); }
  for (let i = 0; i <= n; i++) for (let j = 0; j < 4; j++) { const [ay, az] = C[j], [by, bz] = C[(j + 1) % 4]; gs.push(member(p(i, ay, az), p(i, by, bz), 0.055));
    if (i < n) gs.push(member(i % 2 ? p(i, ay, az) : p(i, by, bz), i % 2 ? p(i + 1, by, bz) : p(i + 1, ay, az), 0.05)); }
  return merge(gs); }
/** ribbed insulator (lathe), height h, core r, sheds big/small alternating every pitch; base at y = 0 */
function ribbed(h, r, R1, R2, pitch = 0.075, seg = 20) {
  const pts = [V(0, 0, 0), V(r + 0.04, 0, 0), V(r + 0.04, 0.09, 0), V(r, 0.1, 0)]; let y = 0.14, k = 0;
  while (y < h - 0.16) { const R = k++ % 2 ? R2 : R1; pts.push(V(r, y, 0), V(R, y + 0.012, 0), V(R - 0.006, y + 0.022, 0), V(r + 0.01, y + pitch * 0.55, 0)); y += pitch; }
  pts.push(V(r, h - 0.1, 0), V(r + 0.04, h - 0.09, 0), V(r + 0.04, h, 0), V(0, h, 0));
  return new THREE.LatheGeometry(pts.map((p) => new THREE.Vector2(p.x, p.y)), seg); }
/** cap-and-pin disc (146 mm pitch, 255 mm dia), axis y */
const DISC = (() => { const pts = [[0, 0.0], [0.03, 0.0], [0.035, 0.02], [0.05, 0.04], [0.127, 0.03], [0.128, 0.04], [0.06, 0.07], [0.045, 0.09], [0.03, 0.11], [0.03, 0.146], [0, 0.146]]; return new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), 16); })();
const RING = new THREE.TorusGeometry(0.42, 0.04, 8, 32); RING.rotateX(Math.PI / 2);

// instancing: collect matrices per (geometry, material)
const INST = new Map();
function put(geo, mat, m) { const key = geo.uuid + mat.uuid; if (!INST.has(key)) INST.set(key, { geo, mat, ms: [] }); INST.get(key).ms.push(m.clone()); }
const M = (p, q = new THREE.Quaternion(), s = V(1, 1, 1)) => new THREE.Matrix4().compose(p, q, s);
const Qy = (a) => new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), a);
const Qz = (a) => new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), a);
const Qdir = (d) => new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.clone().normalize());

// ---------- layout ----------
export const PH = [-7, 0, 7];                       // main bus phases (z)
const PX = [-75, -25, 25, 75];                      // portal x
const BEAM = 20, ATT = 19.4, SPAN_IN = 3.9;           // beam height, conductor attachment, strain string length
export const BAYS = [-50, 0, 50];                   // feeder bay centres (x)
const BPH = [-6, 0, 6];                             // bay phase offsets (x)
const BZ = { ds: 20, ct: 28, cb: 37, sa: 46 };      // bay equipment along z
export const WIRES = [];                            // { pts: [V], r, ph } live conductors (ph 0..2) and earthed steel (ph -1)
const CONDG = [];                                   // conductor tube geometries (merged at the end)
const catenary = (a, b, sag, n = 24) => { const p = []; for (let i = 0; i <= n; i++) { const k = i / n; const q = a.clone().lerp(b, k); q.y -= 4 * sag * k * (1 - k); p.push(q); } return p; };
function conductor(pts, r = 0.016, ph, bundle = 0) {
  const curve = new THREE.CatmullRomCurve3(pts);
  if (bundle) { for (const s of [-1, 1]) { const off = pts.map((p) => p.clone().add(V(0, 0, s * bundle))); CONDG.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(off), pts.length * 2, r, 6)); } }
  else CONDG.push(new THREE.TubeGeometry(curve, pts.length * 2, r, 6));
  WIRES.push({ pts, r: Math.max(r, bundle) + 0.03, ph }); }

// main bus portals + beams
const COL = latticeCol(BEAM + 1.0, 1.4, 0.75);
const BEAMG = truss(PH[2] - PH[0] + 9, 1.1, 1.1);
for (const x of PX) {
  for (const z of [PH[0] - 4.5, PH[2] + 4.5]) put(COL, GALV, M(V(x, 0, z)));
  put(BEAMG, GALV, M(V(x, BEAM, PH[0] - 4.5), Qy(-Math.PI / 2)));
  WIRES.push({ pts: [V(x, BEAM, PH[0] - 4.5), V(x, BEAM, PH[2] + 4.5)], r: 0.7, ph: -1 });   // earthed steel
  // earth-wire peaks
  for (const z of [PH[0] - 4.5, PH[2] + 4.5]) put(COL, GALV, M(V(x, BEAM + 0.9, z), new THREE.Quaternion(), V(0.45, 0.22, 0.45)));
}
// strain strings + spans + jumpers
const strings = [];
for (let i = 0; i < PX.length; i++) for (let p = 0; p < 3; p++) for (const sd of [-1, 1]) {
  if ((i === 0 && sd < 0) || (i === PX.length - 1 && sd > 0)) continue;
  const a = V(PX[i] + sd * 0.6, ATT + 0.2, PH[p]), b = V(PX[i] + sd * SPAN_IN, ATT, PH[p]); strings.push([a, b]);
}
for (const [a, b] of strings) { const d = b.clone().sub(a); const n = Math.floor(d.length() / 0.146); const q = Qdir(d);
  for (const s of [-0.22, 0.22]) for (let k = 0; k < n; k++) put(DISC, GLASS, M(a.clone().add(V(0, 0, s)).addScaledVector(d, k / n), q));
  put(cyl(a, b, 0.02), GALVD, M(V(0, 0, 0)));                                     // yoke rod (merged)
}
for (let i = 0; i < PX.length - 1; i++) for (let p = 0; p < 3; p++) conductor(catenary(V(PX[i] + SPAN_IN, ATT, PH[p]), V(PX[i + 1] - SPAN_IN, ATT, PH[p]), 1.9), 0.016, p, 0.22);
for (let i = 1; i < PX.length - 1; i++) for (let p = 0; p < 3; p++) { const a = V(PX[i] - SPAN_IN, ATT, PH[p]), b = V(PX[i] + SPAN_IN, ATT, PH[p]); conductor([a, V(PX[i] - 2, ATT - 2.0, PH[p]), V(PX[i], ATT - 2.6, PH[p]), V(PX[i] + 2, ATT - 2.0, PH[p]), b], 0.016, p, 0.22); }

// ---------- bay equipment ----------
const POST = ribbed(3.7, 0.12, 0.24, 0.19);           // station post insulator
const ARR = ribbed(3.4, 0.09, 0.2, 0.16, 0.065);      // surge arrester (polymer)
const CTI = ribbed(3.9, 0.17, 0.32, 0.26);            // CT porcelain
const BRK = ribbed(3.6, 0.16, 0.3, 0.25);             // breaker column
const INTR = ribbed(1.9, 0.15, 0.27, 0.23, 0.07);     // interrupter chamber (laid horizontal)
const SUP = (h) => merge([cyl(V(0, 0, 0), V(0, h, 0), 0.17, 12), new THREE.CylinderGeometry(0.32, 0.32, 0.03, 16).translate(0, h, 0)]);
const SUP28 = SUP(2.8), SUP25 = SUP(2.5);
const FOUND = new THREE.BoxGeometry(1.1, 0.35, 1.1).translate(0, 0.12, 0);
const TOPS = {};   // terminal points per bay/phase/equipment
function standPost(p, h = 2.8) { put(h === 2.5 ? SUP25 : SUP28, GALVD, M(p)); put(FOUND, CONC, M(p)); }
for (const bx of BAYS) for (let j = 0; j < 3; j++) { const x = bx + BPH[j], T = (TOPS[`${bx}_${j}`] = {});
  // disconnector (centre-break): base beam on two posts, two rotating insulators, two arms closed in the middle
  { const z0 = BZ.ds - 2, z1 = BZ.ds + 2; for (const z of [z0, z1]) standPost(V(x, 0, z));
    put(member(V(x, 2.85, z0 - 0.3), V(x, 2.85, z1 + 0.3), 0.28, 0.2), GALVD, M(V(0, 0, 0)));
    for (const z of [z0 + 0.3, z1 - 0.3]) { put(POST, PORC, M(V(x, 2.95, z))); }
    const top = 2.95 + 3.7; put(member(V(x, top + 0.08, z0 + 0.3), V(x, top + 0.12, BZ.ds - 0.05), 0.11, 0.11), ALU, M(V(0, 0, 0)));
    put(member(V(x, top + 0.08, z1 - 0.3), V(x, top + 0.12, BZ.ds + 0.05), 0.11, 0.11), ALU, M(V(0, 0, 0)));
    for (const z of [z0 + 0.3, z1 - 0.3]) put(new THREE.BoxGeometry(0.3, 0.16, 0.4), ALU, M(V(x, top + 0.08, z)));
    T.dsA = V(x, top + 0.2, z0 + 0.3); T.dsB = V(x, top + 0.2, z1 - 0.3); }
  // current transformer: post + tall porcelain + oil tank head
  { const z = BZ.ct; standPost(V(x, 0, z), 2.5); put(CTI, PORC, M(V(x, 2.55, z))); const ty = 2.55 + 3.9;
    put(new THREE.CylinderGeometry(0.42, 0.36, 0.8, 24).translate(0, 0.4, 0), TANK, M(V(x, ty, z)));
    put(new THREE.SphereGeometry(0.42, 24, 10, 0, TAU, 0, Math.PI / 2).translate(0, 0.8, 0), TANK, M(V(x, ty, z)));
    put(new THREE.BoxGeometry(0.5, 0.5, 0.4).translate(0, 0.25, 0), CAB, M(V(x, 0.4, z + 0.45)));
    T.ctA = V(x, ty + 0.6, z - 0.5); T.ctB = V(x, ty + 0.6, z + 0.5);
    put(new THREE.CylinderGeometry(0.05, 0.05, 1.1, 8).rotateX(Math.PI / 2), ALU, M(V(x, ty + 0.6, z))); }
  // live-tank SF6 breaker pole: support, column, T-head with two interrupters, grading rings, operating mechanism
  { const z = BZ.cb; standPost(V(x, 0, z)); put(new THREE.BoxGeometry(0.75, 1.1, 0.55).translate(0, 0.55, 0), CAB, M(V(x, 0.35, z + 0.6)));
    put(BRK, PORC, M(V(x, 2.85, z))); const hy = 2.85 + 3.6 + 0.35;
    put(new THREE.CylinderGeometry(0.33, 0.33, 0.7, 20), GREY, M(V(x, hy, z)));
    for (const s of [-1, 1]) { put(INTR, PORC, M(V(x, hy, z + s * 0.3), new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), s * Math.PI / 2)));
      put(new THREE.CylinderGeometry(0.22, 0.22, 0.3, 16).rotateX(Math.PI / 2), GREY, M(V(x, hy, z + s * 2.35)));
      put(RING, ALU, M(V(x, hy, z + s * 2.45), new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), Math.PI / 2), V(1.1, 1.1, 1.1)));
      put(cyl(V(x + 0.38, hy, z + s * 0.5), V(x + 0.38, hy, z + s * 2.2), 0.06, 10), POLY, M(V(0, 0, 0)));   // grading capacitor
    }
    T.cbA = V(x, hy, z - 2.55); T.cbB = V(x, hy, z + 2.55); }
  // surge arrester
  { const z = BZ.sa; standPost(V(x, 0, z)); put(ARR, POLY, M(V(x, 2.85, z))); put(ARR, POLY, M(V(x, 2.85 + 3.4, z)));
    put(RING, ALU, M(V(x, 2.85 + 6.5, z), new THREE.Quaternion(), V(1.4, 1.4, 1.4))); T.sa = V(x, 2.85 + 6.85, z); }
  // dropper from the main bus + tube on posts to the disconnector
  { const pz = PH[j]; const bus = V(x, ATT - 4 * 1.9 * 0.25, pz); const tz = pz + 3;
    const ty = 8.9; standPost(V(x, 0, tz), 2.5); put(POST, PORC, M(V(x, 2.55, tz)));
    standPost(V(x, 0, 11), 2.5); put(POST, PORC, M(V(x, 2.55, 11)));
    conductor([bus, V(x, lerp(bus.y, ty, 0.5), pz + 1.2), V(x, ty + 0.4, tz)], 0.02, j);
    conductor([V(x, ty - 2.65, tz), V(x, ty - 2.6, 11)], 0.06, j);
    conductor([V(x, ty - 2.6, 11), V(x, ty - 2.2, 15), T.dsA], 0.02, j); }
  // flexible jumpers between equipment (sagging)
  conductor(catenary(T.dsB, T.ctA, 0.5, 10), 0.02, j);
  conductor(catenary(T.ctB, T.cbA, 0.6, 10), 0.02, j);
  conductor(catenary(T.cbB, T.sa, 0.7, 10), 0.02, j);
  conductor([T.sa, V(x, 11, 52), V(x, 15.5, 58)], 0.02, j);
}
// outgoing line portals (one per bay) at z = 58
const COL2 = latticeCol(18, 1.2, 0.7), BEAM2 = truss(16, 1.0, 1.0);
for (const bx of BAYS) { for (const s of [-1, 1]) put(COL2, GALV, M(V(bx + s * 8, 0, 58))); put(BEAM2, GALV, M(V(bx - 8, 17.4, 58))); WIRES.push({ pts: [V(bx - 8, 17.4, 58), V(bx + 8, 17.4, 58)], r: 0.6, ph: -1 });
  for (let j = 0; j < 3; j++) { const x = bx + BPH[j]; const a = V(x, 16.9, 58), b = V(x, 15.6, 58); for (let k = 0; k < 9; k++) put(DISC, GLASS, M(a.clone().lerp(b, k / 9), Qdir(b.clone().sub(a)))); } }

// transformers (behind the bus, -z): tank, radiators, bushings, conservator
for (const tx of [-40, 40]) { const z = -30; put(new THREE.BoxGeometry(9, 4.6, 4).translate(0, 2.3, 0), TANK, M(V(tx, 0.6, z))); put(new THREE.BoxGeometry(10, 0.6, 5), CONC, M(V(tx, 0.3, z)));
  const fin = new THREE.BoxGeometry(0.05, 3.6, 1.0); for (let i = 0; i < 24; i++) for (const s of [-1, 1]) put(fin, TANK, M(V(tx - 4.2 + i * 0.36, 2.9, z + s * 2.6)));
  put(new THREE.CylinderGeometry(0.55, 0.55, 5, 20).rotateZ(Math.PI / 2), TANK, M(V(tx, 6.6, z - 1.2)));
  for (let k = 0; k < 3; k++) put(ribbed(3.8, 0.13, 0.24, 0.2), PORC, M(V(tx - 2.5 + k * 2.5, 5.2, z + 0.8), new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), 0.18))); }
// control building + cable trenches + floodlight masts
put(new THREE.BoxGeometry(24, 5, 10).translate(0, 2.5, 0), CONC, M(V(-95, 0, 30)));
const TRENCH = new THREE.BoxGeometry(1, 0.12, 1).translate(0, 0.06, 0);
for (const bx of BAYS) put(TRENCH, CONC, M(V(bx + 3, 0, 30), new THREE.Quaternion(), V(0.8, 1, 50)));
put(TRENCH, CONC, M(V(0, 0, 14), new THREE.Quaternion(), V(170, 1, 0.8)));
const MAST = merge([cyl(V(0, 0, 0), V(0, 24, 0), 0.22, 10, 0.12)]);
export const LAMPS = [];
for (const [x, z] of [[-88, 52], [88, 52], [-88, -48], [88, -48], [-20, 66], [62, -12]]) { put(MAST, GALVD, M(V(x, 0, z)));
  const head = new THREE.BoxGeometry(1.6, 0.35, 0.8); const d = V(-x, -24, -z).normalize(); for (let k = 0; k < 3; k++) put(head, GREY, M(V(x + (k - 1) * 0.9, 24.2, z), Qy(Math.atan2(-x, -z))));
  LAMPS.push({ p: V(x, 24.2, z), d }); }
const LAMPGLOW = new THREE.InstancedMesh(new THREE.PlaneGeometry(2.8, 0.28), new THREE.MeshBasicMaterial({ color: 0xffe0b0, side: THREE.DoubleSide, toneMapped: false }), LAMPS.length);
LAMPS.forEach((l, i) => LAMPGLOW.setMatrixAt(i, M(l.p.clone().add(V(0, -0.2, 0)), new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0)))));
YARD.add(LAMPGLOW);

// transmission towers leaving the yard (two lines toward the horizon, +x and -x, and north -z)
const TOWER = (() => { const body = latticeCol(36, 7, 1.6, 2.2, 0.16, 0.08); const arms = []; for (const [y, w] of [[28, 11], [34, 8]]) arms.push(truss(w * 2, 1.2, 1.4).translate(-w, y, 0)); const top = latticeCol(6, 1.6, 0.3, 1.5).translate(0, 36, 0); return merge([body, ...arms, top]); })();
const TOWERS = []; for (let i = 1; i < 9; i++) for (const [dx, dz, ox] of [[1, -0.25, 95], [-1, -0.35, -95]]) { const p = V(ox + dx * i * 330, 0, -20 + dz * i * 330); TOWERS.push(p); put(TOWER, GALV, M(p, Qy(Math.atan2(dx, dz) + Math.PI / 2))); }

// ---------- build instanced meshes ----------
for (const { geo, mat, ms } of INST.values()) { const im = new THREE.InstancedMesh(geo, mat, ms.length); ms.forEach((m, i) => im.setMatrixAt(i, m)); im.castShadow = im.receiveShadow = true; YARD.add(im); }
export const COND = new THREE.Mesh(mergeGeometries(CONDG.map((g) => { g.deleteAttribute("uv"); return g; })), ALU); COND.castShadow = true; YARD.add(COND);
// line conductors between the towers
{ const gs = []; const lines = [[V(95, 15, 58), 0], [V(-95, 15, 58), 1]]; for (let k = 0; k < 2; k++) { const tw = TOWERS.filter((_, i) => i % 2 === k); let prev = [V(k ? -60 : 60, 16, 58)];
  for (const p of tw) { const dir = V(1, 0, 0).applyAxisAngle(V(0, 1, 0), Math.atan2(k ? -1 : 1, k ? -0.35 : -0.25) + Math.PI / 2); const pts = [-9, -4.5, 4.5, 9].map((o) => p.clone().addScaledVector(dir, o).add(V(0, o * o > 40 ? 27.6 : 33.6, 0)));
    if (prev.length === 4) for (let j = 0; j < 4; j++) gs.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(catenary(prev[j], pts[j], 8, 16)), 24, 0.05, 4)); prev = pts; } }
  const lm = new THREE.Mesh(mergeGeometries(gs.map((g) => { g.deleteAttribute("uv"); return g; })), ALU); YARD.add(lm); }

// ---------- ground: gravel inside the fence, dry grass outside ----------
const gravelT = (n) => tex(`kit/ph/gravel_floor/gravel_floor_${n}_1k.jpg`, n === "diff", 90, 90);
export const GRAVEL = new THREE.Mesh(new THREE.PlaneGeometry(220, 220), new THREE.MeshStandardMaterial({ map: gravelT("diff"), normalMap: gravelT("nor_gl"), roughnessMap: gravelT("rough"), aoMap: gravelT("ao"), color: 0xb3ada5, roughness: 1 }));
GRAVEL.rotation.x = -Math.PI / 2; GRAVEL.receiveShadow = true; GRAVEL.position.set(0, 0, 5); YARD.add(GRAVEL);
const fieldT = (n) => tex(`kit/ph/dry_ground_01/dry_ground_01_${n}_2k.jpg`, n === "diff", 300, 300);
const FIELD = new THREE.Mesh(new THREE.PlaneGeometry(9000, 9000), new THREE.MeshStandardMaterial({ map: fieldT("diff"), color: 0x8a8f6a, roughness: 1 }));
FIELD.rotation.x = -Math.PI / 2; FIELD.position.y = -0.35; FIELD.receiveShadow = true; YARD.add(FIELD);
// fence (posts + mesh) around the gravel
{ const fw = tex("kit/ph/modular_chainlink_fence/textures/modular_chainlink_fence_wire_diff_1k.jpg", true, 55, 1);
  const fm = new THREE.MeshStandardMaterial({ map: fw, alphaTest: 0.5, side: THREE.DoubleSide, color: 0xb0b4b4, metalness: 0.5, roughness: 0.5 });
  for (const [x, z, ry, L] of [[0, 115, 0, 220], [0, -105, 0, 220], [110, 5, Math.PI / 2, 220], [-110, 5, Math.PI / 2, 220]]) { const f = new THREE.Mesh(new THREE.PlaneGeometry(L, 2.4), fm); f.position.set(x, 1.2, z); f.rotation.y = ry; YARD.add(f); }
}

// ---------- the power station behind (generic coal plant, 1960s–70s style) ----------
function facade(w, h, rows, cols, lit) {
  const c = document.createElement("canvas"); c.width = 1024; c.height = 512; const x = c.getContext("2d");
  x.fillStyle = lit ? "#000" : "#8d9294"; x.fillRect(0, 0, 1024, 512);
  if (!lit) for (let i = 0; i < 40; i++) { x.fillStyle = `rgba(${i % 2 ? "60,64,66" : "150,154,156"},0.12)`; x.fillRect(0, (i / 40) * 512, 1024, 4 + Math.random() * 8); }
  for (let r = 0; r < rows; r++) for (let k = 0; k < cols; k++) { const on = Math.random(); const X = 20 + (k / cols) * 984, Y = 30 + (r / rows) * 450; const ww = 984 / cols - 10, hh = 450 / rows * 0.4;
    if (lit) { if (on < 0.16) { x.fillStyle = on < 0.03 ? "#9fd1ff" : "#ffcf86"; x.globalAlpha = 0.5 + on; x.fillRect(X, Y, ww, hh); x.globalAlpha = 1; } }
    else { x.fillStyle = "#3a4246"; x.fillRect(X, Y, ww, hh); } }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; return t; }
export const PLANT = new THREE.Group(); PLANT.position.set(30, 0, -520); YARD.add(PLANT);
const winU = { uLit: YU.uLit };
const plantMat = (rows, cols) => { const m = new THREE.MeshStandardMaterial({ map: facade(1, 1, rows, cols, false), emissiveMap: facade(1, 1, rows, cols, true), emissive: 0xffffff, emissiveIntensity: 1, roughness: 0.8, metalness: 0.2 });
  m.onBeforeCompile = (s) => { s.uniforms.uLit = YU.uLit; s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nuniform float uLit;").replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance *= uLit * 1.6;"); }; return m; };
{ const boiler = new THREE.Mesh(new THREE.BoxGeometry(70, 78, 46), plantMat(14, 22)); boiler.position.set(0, 39, 0); PLANT.add(boiler);
  const turb = new THREE.Mesh(new THREE.BoxGeometry(150, 34, 40), plantMat(5, 40)); turb.position.set(-10, 17, 48); PLANT.add(turb);
  const roof = new THREE.Mesh(new THREE.BoxGeometry(150.5, 1.2, 40.5), GREY); roof.position.set(-10, 34.4, 48); PLANT.add(roof);
  const bunker = new THREE.Mesh(new THREE.BoxGeometry(70, 58, 16), plantMat(9, 22)); bunker.position.set(0, 29, 31); PLANT.add(bunker);
  for (const bx of [-75, 75]) { const b2 = new THREE.Mesh(new THREE.BoxGeometry(60, 66, 42), plantMat(12, 18)); b2.position.set(bx, 33, -2); PLANT.add(b2); }
  // conveyor gantry up to the bunker
  const conv = new THREE.Mesh(new THREE.BoxGeometry(5, 5, 160), GREY); conv.position.set(60, 30, -90); conv.rotation.x = -0.32; PLANT.add(conv);
  // two stacks, 220 m and 150 m, concrete with red/white aviation bands and red lights
  const stackT = (() => { const c = document.createElement("canvas"); c.width = 64; c.height = 1024; const x = c.getContext("2d"); x.fillStyle = "#a7a69f"; x.fillRect(0, 0, 64, 1024);
    for (let i = 0; i < 120; i++) { x.fillStyle = `rgba(70,70,66,${Math.random() * 0.12})`; x.fillRect(0, Math.random() * 1024, 64, 2 + Math.random() * 10); }
    for (let i = 0; i < 6; i++) { x.fillStyle = i % 2 ? "#ece9e2" : "#b8382b"; x.fillRect(0, i * 26, 64, 26); } x.fillStyle = "#222"; x.fillRect(0, 0, 64, 8);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
  for (const [sx, sz, h] of [[-50, -40, 220], [40, -50, 150]]) { const s = new THREE.Mesh(new THREE.CylinderGeometry(h * 0.045, h * 0.075, h, 32, 1, true), new THREE.MeshStandardMaterial({ map: stackT, roughness: 0.9 }));
    s.position.set(sx, h / 2, sz); PLANT.add(s); PLANT.userData.stacks = (PLANT.userData.stacks || []).concat([V(sx, h, sz).add(PLANT.position)]); }
}
// plumes: soft billboards rising and bending downwind from each stack top
const PLN = 70;
export const PLUME = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { ...YU, uDay: YU.uMorning },
  vertexShader: `attribute vec4 aP; varying vec2 vUv; varying vec4 vP; uniform float uTime;
    void main(){ vUv = uv; vP = aP; float k = fract(aP.w + uTime * 0.035); vec3 c = (instanceMatrix * vec4(0,0,0,1)).xyz;
      c += vec3(k * 260.0, k * 90.0 * (1.0 - k * 0.4), k * 60.0); float s = mix(14.0, 90.0, k) * (0.8 + aP.x * 0.4);
      vec4 mv = modelViewMatrix * vec4(c, 1.0); mv.xy += position.xy * s; vP.w = k; gl_Position = projectionMatrix * mv; }`,
  fragmentShader: NOISE + `uniform float uDay, uTime; varying vec2 vUv; varying vec4 vP;
    void main(){ vec2 d = vUv - 0.5; float r = length(d) * 2.0; float n = fbm(vec3(vUv * 3.0 + vP.xy * 7.0, uTime * 0.05 + vP.z)); float a = smoothstep(1.0, 0.25, r + (n - 0.5) * 0.7);
      a *= smoothstep(0.0, 0.08, vP.w) * (1.0 - smoothstep(0.55, 1.0, vP.w)) * 0.55;
      vec3 c = mix(vec3(0.09, 0.1, 0.13), vec3(0.92, 0.9, 0.88), uDay) * (0.85 + n * 0.3);
      gl_FragColor = vec4(c, a); }` }), PLN * 2);
{ const aP = new Float32Array(PLN * 2 * 4); let s = 5; const R = () => ((s = (s * 16807) % 2147483647) / 2147483647); const st = PLANT.userData.stacks;
  for (let i = 0; i < PLN * 2; i++) { PLUME.setMatrixAt(i, M(st[i % 2].clone().add(V(0, 4, 0)))); aP.set([R(), R(), R(), i / (PLN * 2) + R() * 0.02], i * 4); }
  PLUME.geometry.setAttribute("aP", new THREE.InstancedBufferAttribute(aP, 4)); PLUME.frustumCulled = false; PLUME.renderOrder = 3; YARD.add(PLUME); }
// aviation lights
export const AVL = new THREE.InstancedMesh(new THREE.SphereGeometry(1.6, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff2a10, toneMapped: false }), 4);
PLANT.userData.stacks.forEach((p, i) => { AVL.setMatrixAt(i * 2, M(p.clone().add(V(0, 1, 0)))); AVL.setMatrixAt(i * 2 + 1, M(p.clone().add(V(0, -p.y * 0.5, 0)))); }); YARD.add(AVL);

// ---------- sky (Poly Haven pure skies: dusk for the attack, sunrise for the morning after) ----------
const SKYT = { dusk: tex("kit/ph/belfast_sunset_puresky/sky_4k.jpg", true), dawn: tex("kit/ph/qwantani_sunrise_puresky/sky_4k.jpg", true) };
for (const t of Object.values(SKYT)) { t.wrapT = THREE.ClampToEdgeWrapping; }
export const YSKY = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 32), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false,
  uniforms: { ...YU, tA: { value: SKYT.dusk }, tB: { value: SKYT.dawn }, uRotA: { value: 2.3 }, uRotB: { value: 1.95 } },
  vertexShader: `varying vec3 vD; void main(){ vD = position; gl_Position = (projectionMatrix * modelViewMatrix * vec4(position, 1.0)).xyww; }`,
  fragmentShader: NOISE + `uniform sampler2D tA, tB; uniform float uMorning, uRotA, uRotB; varying vec3 vD;
    vec2 eq(vec3 d, float r){ return vec2((atan(d.z, d.x) + r) / 6.2831853 + 0.5, asin(clamp(d.y, -1.0, 1.0)) / 3.14159265 + 0.5); }
    void main(){ vec3 d = normalize(vD); float y = max(d.y, 0.002);
      vec3 a = texture2D(tA, eq(vec3(d.x, y, d.z), uRotA)).rgb; a = a * vec3(0.4, 0.46, 0.64) + vec3(0.01, 0.015, 0.03);   // dusk → blue hour (owner: only slightly dark)
      a += vec3(0.9, 0.95, 1.0) * smoothstep(0.985, 1.0, hh(floor(d * 900.0))) * smoothstep(0.08, 0.35, d.y) * 0.8;       // first stars
      vec3 b = texture2D(tB, eq(vec3(d.x, y, d.z), uRotB)).rgb * 1.05;
      gl_FragColor = vec4(mix(a, b, uMorning), 1.0); }` }));
YSKY.renderOrder = -10; YSKY.frustumCulled = false; YARD.add(YSKY);

// ---------- light rig for the yard ----------
const FL = LAMPS.slice(0, 4).map((l) => { const s = new THREE.SpotLight(0xfff0dc, 0, 260, 0.8, 0.7, 1.6); s.position.copy(l.p); s.target.position.copy(l.p.clone().addScaledVector(l.d, 30)); YARD.add(s, s.target); return s; });
export function yardFrame(t, { morning = 0, lit = 1 } = {}) {
  YARD.visible = true; YU.uTime.value = t; YU.uMorning.value = morning; YU.uLit.value = lit * (1 - morning);
  YSKY.position.copy(H.cam.position); YSKY.scale.setScalar(H.cam.far * 0.9);
  for (const s of FL) s.intensity = 1500 * lit * (1 - morning);
  LAMPGLOW.material.color.setScalar(lit * (1 - morning) * 6).multiply(new THREE.Color(0xffe0b0));
  AVL.visible = morning < 0.5;
  const k = H.key, hm = H.hemi;
  if (morning > 0.5) { k.color.set(0xffd6a6); k.intensity = 2.7; k.position.set(-60, 26, -300); k.target.position.set(0, 0, 0);
    hm.color.set(0x9fb9e0); hm.groundColor.set(0x5a4a38); hm.intensity = 0.9; H.envK.value = 0.55;
    scene.fog = new THREE.FogExp2(0xb8c2cc, 0.0016); }
  else { k.color.set(0xeef2fa); k.intensity = 1.7 * (0.55 + 0.45 * lit); k.position.set(90, 140, 170); k.target.position.set(0, 0, 0);   // neutral light from the camera side: steel, porcelain, plant read in true colours
    hm.color.set(0x9aa8c4); hm.groundColor.set(0x47443e); hm.intensity = 0.95; H.envK.value = 0.6;
    scene.fog = new THREE.FogExp2(0x2c3650, 0.0009); }
  k.castShadow = true; Object.assign(k.shadow.camera, { left: -70, right: 70, top: 70, bottom: -70, near: 1, far: 800 }); k.shadow.camera.updateProjectionMatrix(); k.shadow.bias = -0.0004; k.shadow.normalBias = 0.05;
  H.rimA.intensity = 0; H.rimB.intensity = 0; H.backdrop.visible = false; H.floor.visible = false;
}
