// "How a car engine works" — a 3D cutaway film on the kit (Zach-style: real cut-open parts, callouts, physics, counters).
// One engine, built from real parts, cut in half along the cylinders: block + liners, pistons (slider-crank kinematics),
// connecting rods, crankshaft (throws 0/180/180/0), head with ports, valves + springs, camshaft at half crank speed,
// timing belt, spark plugs + coils, flywheel with ring gear, then the systems around it (fuel, throttle, cooling, oil,
// exhaust, starter, alternator). Firing order 1-3-4-2; one cylinder is always on its power stroke.
// Facts used (checked): 4 strokes = 2 crank turns; cam turns at half speed; ~10:1 compression; coil: 12 V → tens of
// thousands of volts; stoichiometric ≈ 14.7 g air per g petrol; peak burn gas > 2,000 °C, aluminium melts at 660 °C;
// 3,000 rpm → each cylinder fires 25×/s, ×4 = 100/s; a petrol car turns well under a third of fuel energy into motion.
import { THREE, K } from "./kit/engine.js";
const { V, clamp, ease, out, back, lerp, rnd, canvasTex, sh, flat, makePhone, screen, addWorld, world, look, lookV, orbit, project,
  at, fr, prog, tag, tags, big, counter, flash, timer, frame, ready, scene } = K;
const TAU = Math.PI * 2, D2R = Math.PI / 180;
const glow = (col, op = 1) => new THREE.MeshBasicMaterial({ color: col, transparent: op < 1, opacity: op, toneMapped: false });
const win = (t, a, b, f = 0.3) => clamp((t - a) / f) * clamp((b - t) / f);
const mod = (a, n) => ((a % n) + n) % n;

// ---------- a soft studio reflection for metal ----------
const ENV = (() => {
  const pm = new THREE.PMREMGenerator(K.r), s = new THREE.Scene();
  s.add(new THREE.Mesh(new THREE.BoxGeometry(30, 30, 30), new THREE.MeshBasicMaterial({ color: 0x6d737c, side: THREE.BackSide })));
  const panel = (x, y, z, w, h, c) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c, c, c), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
  panel(0, 12, 0, 16, 10, 4); panel(-12, 3, 4, 6, 12, 2.2); panel(12, 2, -3, 5, 10, 1.6); panel(0, -2, 13, 20, 3, 1.2);
  return pm.fromScene(s, 0.03).texture;
})();
const met = (color, rough = 0.3, o = {}) => new THREE.MeshStandardMaterial({ color, metalness: 0.85, roughness: rough, envMap: ENV, ...o });
const M = {
  alu: new THREE.MeshStandardMaterial({ color: 0xc9cdd3, roughness: 0.55, metalness: 0.3, envMap: ENV, flatShading: true }),
  cut: new THREE.MeshStandardMaterial({ color: 0xeee8de, roughness: 0.8 }),
  liner: met(0xb7bec7, 0.35, { side: THREE.DoubleSide }),
  steel: met(0xc4cad2, 0.25), dark: met(0x3a3e45, 0.45), piston: met(0xd9dde2, 0.3), ring: met(0x55595f, 0.4),
  brass: met(0xc9a24a, 0.3), belt: new THREE.MeshStandardMaterial({ color: 0x23252a, roughness: 0.8 }),
  ceramic: new THREE.MeshStandardMaterial({ color: 0xf2efe8, roughness: 0.35 }), coil: new THREE.MeshStandardMaterial({ color: 0x1d1f24, roughness: 0.5 }),
  red: new THREE.MeshStandardMaterial({ color: 0xc9362b, roughness: 0.5, flatShading: true }),
  water: new THREE.MeshBasicMaterial({ color: 0x2f8fff, transparent: true, opacity: 0.55, toneMapped: false }),
  oil: new THREE.MeshStandardMaterial({ color: 0xe0a326, roughness: 0.2, metalness: 0.1, emissive: 0x6a4300, emissiveIntensity: 0.35 }),
  pipe: met(0x9aa1aa, 0.4), hose: new THREE.MeshStandardMaterial({ color: 0x24262b, roughness: 0.7 }),
  blue: new THREE.MeshStandardMaterial({ color: 0x3f73c8, roughness: 0.55, flatShading: true }),
  rust: met(0x8a6a52, 0.6), wood: new THREE.MeshStandardMaterial({ color: 0xb88a5a, roughness: 0.85, flatShading: true }),
};

// ---------- the garage ----------
const shop = addWorld("shop", { bg: 0xe6dfd3, fog: [12, 34], hemi: 1.0, sun: 2.2, sky: 0xfff4e6 });
{
  const fl = sh(new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.MeshStandardMaterial({ color: 0xcfc6b8, roughness: 0.95 }))); fl.rotation.x = -Math.PI / 2; shop.add(fl);
  const wall = (w, h, x, z, ry, c) => { const m = sh(new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.2), flat(c))); m.position.set(x, h / 2, z); m.rotation.y = ry; shop.add(m); return m; };
  wall(30, 7, 0, -5.2, 0, 0xdde3e4); wall(30, 7, -9, 3, Math.PI / 2, 0xd9dcd6);
  const box = (w, h, d, x, y, z, mat) => { const m = sh(new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat)); m.position.set(x, y, z); shop.add(m); return m; };
  // bench, tool chest, shelves, paint cans, pegboard
  box(5.5, 0.12, 1.2, 0.5, 1.45, -4.4, M.wood); for (const x of [-2.1, 3.1]) box(0.12, 1.4, 1.0, x, 0.7, -4.4, flat(0x4a4d52));
  const chest = flat(0xd0402f); box(1.4, 1.3, 0.9, -6.4, 0.65, -4.5, chest); for (let i = 0; i < 4; i++) box(1.3, 0.04, 0.02, -6.4, 0.3 + i * 0.28, -4.04, flat(0xf2f2f2));
  box(1.4, 0.7, 0.9, -6.4, 2.0, -4.5, chest);
  box(5.5, 0.08, 0.6, 0.5, 3.4, -4.8, M.wood); box(5.5, 0.08, 0.6, 0.5, 4.4, -4.8, M.wood);
  const cans = [0xe8b23a, 0x3f73c8, 0xd0402f, 0xf2f2f2, 0x5aa36a];
  for (let i = 0; i < 9; i++) { const c = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.36, 8), flat(cans[i % 5]))); c.position.set(-1.6 + i * 0.5, 3.62 + (i % 2) * 1.0, -4.75); shop.add(c); }
  box(3.0, 1.6, 0.05, 0.9, 2.45, -5.05, flat(0xc9a77a)); for (let i = 0; i < 6; i++) box(0.05, 0.5 + (i % 3) * 0.2, 0.05, -0.3 + i * 0.45, 2.5, -5.0, flat(0x4a4d52));
  box(3, 0.6, 1.6, 5.5, 0.3, -3.8, flat(0x8a8f96)); box(1.1, 1.1, 1.1, 5.6, 1.15, -3.8, flat(0xb88a5a));
  // tyres stacked by the side wall
  for (let i = 0; i < 3; i++) { const ty = sh(new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.2, 8, 16), flat(0x26282c))); ty.rotation.x = Math.PI / 2; ty.position.set(-7.6, 0.2 + i * 0.4, 0.6); shop.add(ty); }
}

// ---------- engine geometry ----------
const NC = 4, SP = 1.15, XC = [...Array(NC)].map((_, i) => (i - 1.5) * SP);
const CY = 1.5, RC = 0.4, LR = 1.25, RB = 0.4, DECK = CY + 2.0, HT = 0.62, CAMY = DECK + HT + 0.45;
const XF = XC[0] - SP / 2 - 0.14, XB = XC[3] + SP / 2 + 0.18; // front (belt) and back (flywheel) planes
const KIDX = [0, 3, 1, 2]; // firing order 1-3-4-2 → cylinder i fires k-th
const E = new THREE.Group(); shop.add(E);
const parts = {}; const P_ = (k, o) => ((parts[k] = parts[k] || []).push(o), o);
const add = (k, mesh, parent = E) => { parent.add(mesh); return P_(k, mesh); };
const shp = (pts, holes = []) => { const s = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y))); for (const h of holes) s.holes.push(new THREE.Path(h.map(([x, y]) => new THREE.Vector2(x, y)))); return s; };
const RED = new THREE.LineBasicMaterial({ color: 0xd8402e });
const slab = (pts, depth, holes = [], mats = [M.cut, M.alu]) => { const g = new THREE.ExtrudeGeometry(shp(pts, holes), { depth, bevelEnabled: false }); g.translate(0, 0, -depth); const m = new THREE.Mesh(g, mats); m.castShadow = m.receiveShadow = true;
  if (mats[0] === M.cut) { const eg = new THREE.EdgesGeometry(g, 20), a = eg.attributes.position.array, keep = []; for (let i = 0; i < a.length; i += 6) if (a[i + 2] > -0.005 && a[i + 5] > -0.005) for (const dz of [0.004, 0.012]) keep.push(a[i], a[i + 1], a[i + 2] + dz, a[i + 3], a[i + 4], a[i + 5] + dz);
    const lg = new THREE.BufferGeometry(); lg.setAttribute("position", new THREE.Float32BufferAttribute(keep, 3)); m.add(new THREE.LineSegments(lg, RED)); }
  return m; };
const YB = CY + 0.72; // bottom of the block's cylinder section
const C = []; // per cylinder
for (let i = 0; i < NC; i++) {
  const x0 = XC[i], c = { i, x: x0, k: KIDX[i] }; C.push(c);
  const g = new THREE.Group(); g.position.x = x0; E.add(g); c.g = g; P_("cyl" + i, g);
  // block: two walls (each with a water-jacket slot), the liner (back half) and the jacket water
  for (const sd of [-1, 1]) {
    const a = sd * RB, b = sd * SP / 2, xa = Math.min(a, b), xb = Math.max(a, b);
    const w = slab([[xa, YB], [xb, YB], [xb, DECK], [xa, DECK]], 0.62, [[[xa + 0.05, YB + 0.12], [xb - 0.05, YB + 0.12], [xb - 0.05, DECK - 0.08], [xa + 0.05, DECK - 0.08]]]);
    g.add(w);
    const wt = new THREE.Mesh(new THREE.PlaneGeometry(xb - xa - 0.1, DECK - YB - 0.2), M.water); wt.position.set((xa + xb) / 2, (YB + DECK) / 2 - 0.02, -0.3); g.add(wt);
    c["jx" + (sd < 0 ? "L" : "R")] = (xa + xb) / 2;
  }
  const ln = new THREE.Mesh(new THREE.LatheGeometry([new THREE.Vector2(RB, YB), new THREE.Vector2(RB, DECK)], 32, Math.PI / 2, Math.PI), M.liner); ln.receiveShadow = true; g.add(ln);
  const back = new THREE.Mesh(new THREE.BoxGeometry(SP, DECK - YB, 0.12), M.alu); back.position.set(0, (YB + DECK) / 2, -0.56); g.add(back);
  // head: three cut pieces (ports in between), with a pent-roof chamber
  const H0 = DECK, H1 = DECK + HT;
  const hg = new THREE.Group(); g.add(hg); c.head = hg; P_("head", hg);
  hg.add(slab([[-SP / 2, H0], [-RB, H0], [-0.31, H0 + 0.11], [-0.44, H1], [-SP / 2, H1]], 0.62));
  hg.add(slab([[-0.07, H0 + 0.17], [0.07, H0 + 0.17], [0.2, H1], [-0.2, H1]], 0.62));
  hg.add(slab([[SP / 2, H0], [RB, H0], [0.31, H0 + 0.11], [0.44, H1], [SP / 2, H1]], 0.62));
  const portBack = (sd) => { const m = new THREE.Mesh(new THREE.BoxGeometry(0.3, HT - 0.1, 0.1), M.alu); m.position.set(sd * 0.25, H0 + HT / 2 + 0.05, -0.57); hg.add(m); };
  portBack(-1); portBack(1);
  const roof = new THREE.Mesh(new THREE.BoxGeometry(SP, 0.1, 0.62), M.alu); roof.position.set(0, H1 + 0.05, -0.31); hg.add(roof); roof.visible = false;
  // valves (intake left, exhaust right): stem + head, spring, retainer
  c.valves = [-1, 1].map((sd) => {
    const v = new THREE.Group(); g.add(v); P_("valves", v);
    const stem = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, CAMY - 0.11 - (H0 + 0.14), 8), M.steel)); stem.position.y = (CAMY - 0.11 - (H0 + 0.14)) / 2; v.add(stem);
    const vh = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.125, 0.05, 20), M.steel)); vh.position.y = 0.0; v.add(vh);
    const ret = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.03, 14), M.steel)); ret.position.y = CAMY - 0.22 - (H0 + 0.14); v.add(ret);
    v.position.set(sd * 0.19, H0 + 0.14, 0.0);
    const pts = []; for (let j = 0; j <= 120; j++) { const a = (j / 120) * 7 * TAU; pts.push(V(Math.cos(a) * 0.07, j / 120, Math.sin(a) * 0.07)); }
    const spr = sh(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 240, 0.012, 5), met(sd < 0 ? 0x4f8fe0 : 0xe0784f, 0.35))); spr.position.set(sd * 0.19, H1, 0); g.add(spr); P_("valves", spr);
    return { v, spr, sd, ret };
  });
  // spark plug + coil
  const plug = new THREE.Group(); g.add(plug); P_("plug", plug); c.plug = plug;
  const ins = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.06, 0.42, 12), M.ceramic)); ins.position.y = H0 + 0.48; plug.add(ins);
  const hex = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.08, 6), M.steel)); hex.position.y = H0 + 0.26; plug.add(hex);
  const thr = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.1, 10), M.steel)); thr.position.y = H0 + 0.19; plug.add(thr);
  const coil = sh(new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.34, 0.16), M.coil)); coil.position.y = H0 + 0.82; plug.add(coil); c.coil = coil;
  c.coilMat = new THREE.MeshBasicMaterial({ color: 0x66ccff, transparent: true, opacity: 0, toneMapped: false });
  const cg = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.35, 0.17), c.coilMat); cg.position.copy(coil.position); plug.add(cg);
  plug.position.z = 0.0;
  // spark + flame
  c.spark = new THREE.Mesh(new THREE.IcosahedronGeometry(0.06, 1), glow(0xbfe8ff)); c.spark.position.set(0, H0 + 0.13, 0); g.add(c.spark);
  c.flame = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), new THREE.MeshBasicMaterial({ color: 0xff8a2a, transparent: true, opacity: 0, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending })); g.add(c.flame);
  // piston (rings) + rod
  const pg = new THREE.Group(); g.add(pg); c.piston = pg; P_("piston", pg);
  const prof = [[0, -0.36], [RB - 0.04, -0.36], [RB - 0.012, -0.3], [RB - 0.012, 0.14], [RB - 0.01, 0.17], [RB * 0.6, 0.18], [0, 0.17]].map(([r, y]) => new THREE.Vector2(r, y));
  pg.add(sh(new THREE.Mesh(new THREE.LatheGeometry(prof, 36), M.piston)));
  for (const y of [0.1, 0.05, 0.0]) { const rg = new THREE.Mesh(new THREE.CylinderGeometry(RB - 0.004, RB - 0.004, 0.018, 36, 1, true), M.ring); rg.position.y = y; pg.add(rg); }
  const pin = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, RB * 1.6, 12), M.steel)); pin.rotation.z = Math.PI / 2; pin.position.y = -0.12; pg.add(pin);
  const rodG = new THREE.BoxGeometry(0.11, 1, 0.07); rodG.translate(0, 0.5, 0);
  c.rod = sh(new THREE.Mesh(rodG, M.steel)); g.add(c.rod); P_("rod", c.rod);
  c.bigEnd = sh(new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.04, 8, 18), M.steel)); c.bigEnd.rotation.y = Math.PI / 2; g.add(c.bigEnd); P_("rod", c.bigEnd);
  // gas particles inside the cylinder
  const N = 150, gm = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.017, 0), new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }), N);
  gm.frustumCulled = false; for (let j = 0; j < N; j++) gm.setColorAt(j, new THREE.Color(1, 1, 1)); g.add(gm); c.gas = gm;
  K.reseed(20 + i); c.gp = [...Array(N)].map(() => ({ ux: rnd() * 2 - 1, uy: rnd(), uz: rnd(), ph: rnd() * TAU, fuel: rnd() < 0.32 }));
  // cylinder number badge anchor
  c.badge = V(x0, DECK + HT + 0.95, 0.1);
}
// crankshaft: main journals, throws (webs + pin + counterweights), front pulleys, rotating as one
const crank = new THREE.Group(); crank.position.set(0, CY, 0); E.add(crank); P_("crank", crank);
{
  const main = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 1, 16), M.steel)); main.rotation.z = Math.PI / 2; crank.add(main); crank.userData.main = main;
  C.forEach((c) => {
    const tg = new THREE.Group(); tg.position.x = c.x; tg.rotation.x = c.i === 1 || c.i === 2 ? Math.PI : 0; crank.add(tg); c.throw = tg; P_("cyl" + c.i, tg);
    for (const sd of [-1, 1]) {
      const web = sh(new THREE.Mesh(new THREE.BoxGeometry(0.08, RC + 0.24, 0.26), M.steel)); web.position.set(sd * 0.18, RC / 2, 0); tg.add(web);
      const cw = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.08, 18, 1, false, Math.PI / 2, Math.PI), M.dark)); cw.rotation.z = Math.PI / 2; cw.position.set(sd * 0.18, -0.02, 0); tg.add(cw);
    }
    const cp = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.36, 14), M.steel)); cp.rotation.z = Math.PI / 2; cp.position.y = RC; tg.add(cp);
  });
}
// pulleys + timing belt (front), cam pulley twice the crank pulley → half speed
const camS = new THREE.Group(); camS.position.set(0, CAMY, 0); E.add(camS); P_("cam", camS);
{ const sft = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1, 12), M.steel)); sft.rotation.z = Math.PI / 2; camS.add(sft); camS.userData.main = sft; }
const egg = (() => { const s = new THREE.Shape(); const n = 40; for (let j = 0; j <= n; j++) { const a = (j / n) * TAU; const r = 0.11 + 0.1 * Math.pow(Math.max(0, Math.cos(a)), 3); const x = Math.sin(a) * r, y = -Math.cos(a) * r; j ? s.lineTo(x, y) : s.moveTo(x, y); } const g = new THREE.ExtrudeGeometry(s, { depth: 0.08, bevelEnabled: false }); g.translate(0, 0, -0.04); g.rotateY(Math.PI / 2); return g; })();
C.forEach((c) => { c.lobes = [-1, 1].map((sd) => { const l = sh(new THREE.Mesh(egg, met(sd < 0 ? 0x7fb0ee : 0xeea07f, 0.3))); l.position.set(c.x + sd * 0.19, CAMY, 0); E.add(l); P_("cam", l); P_("cyl" + c.i, l); return l; }); });
const pulley = (x, y, z, r, col = M.steel) => { const g = new THREE.Group(); g.position.set(x, y, z); const d = sh(new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.12, 32), col)); d.rotation.z = Math.PI / 2; g.add(d); for (let j = 0; j < 4; j++) { const h = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.16, r * 0.16, 0.13, 10), M.dark); h.rotation.z = Math.PI / 2; const a = (j / 4) * TAU; h.position.set(0, Math.cos(a) * r * 0.55, Math.sin(a) * r * 0.55); g.add(h); } E.add(g); return g; };
const pCrank = pulley(XF, CY, 0, 0.19), pCam = pulley(XF, CAMY, 0, 0.38, met(0xd6b25a, 0.3));
P_("belt", pCrank); P_("belt", pCam);
function hullBelt(circles, x, r = 0.03, nTeeth = 60) {
  const pts = []; for (const [y, z, rr] of circles) for (let j = 0; j < 72; j++) { const a = (j / 72) * TAU; pts.push([y + Math.cos(a) * (rr + 0.02), z + Math.sin(a) * (rr + 0.02)]); }
  pts.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo = [], up = []; for (const p of pts) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop(); lo.push(p); }
  for (const p of pts.slice().reverse()) { while (up.length >= 2 && cr(up[up.length - 2], up[up.length - 1], p) <= 0) up.pop(); up.push(p); }
  const hull = lo.slice(0, -1).concat(up.slice(0, -1)).map(([y, z]) => V(x, y, z));
  const curve = new THREE.CatmullRomCurve3(hull, true);
  const m = new THREE.Mesh(new THREE.TubeGeometry(curve, 300, r, 6, true), M.belt); m.castShadow = true; E.add(m);
  const teeth = new THREE.InstancedMesh(new THREE.BoxGeometry(0.1, 0.03, 0.03), new THREE.MeshStandardMaterial({ color: 0xf2c21b, roughness: 0.6 }), nTeeth); teeth.frustumCulled = false; E.add(teeth);
  return { m, teeth, curve, n: nTeeth, len: curve.getLength() };
}
const belt = hullBelt([[CY, 0, 0.19], [CAMY, 0, 0.38]], XF); P_("belt", belt.m); P_("belt", belt.teeth);
const _m4 = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s1 = V(1, 1, 1);
function runBelt(b, dist) { for (let j = 0; j < b.n; j++) { const u = mod(j / b.n + dist / b.len, 1), p = b.curve.getPointAt(u), tn = b.curve.getTangentAt(u); _q.setFromUnitVectors(V(0, 1, 0), tn); b.teeth.setMatrixAt(j, _m4.compose(p, _q, _s1)); } b.teeth.instanceMatrix.needsUpdate = true; }
// flywheel with ring gear, starter motor
const fly = new THREE.Group(); fly.position.set(XB, CY, 0); E.add(fly); P_("fly", fly);
{ const d = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.85, 0.14, 48), M.dark)); d.rotation.z = Math.PI / 2; fly.add(d);
  const hub = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.2, 20), M.steel)); hub.rotation.z = Math.PI / 2; fly.add(hub);
  for (let j = 0; j < 6; j++) { const h = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.16, 8), M.steel); h.rotation.z = Math.PI / 2; const a = (j / 6) * TAU; h.position.set(0, Math.cos(a) * 0.45, Math.sin(a) * 0.45); fly.add(h); }
  const tg = new THREE.BoxGeometry(0.12, 0.06, 0.05); for (let j = 0; j < 80; j++) { const a = (j / 80) * TAU, m = new THREE.Mesh(tg, M.steel); m.position.set(0, Math.cos(a) * 0.88, Math.sin(a) * 0.88); m.rotation.x = -a; fly.add(m); }
  const mk = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.3, 0.06), glow(0xffd24a)); mk.position.set(0, 0.6, 0); fly.add(mk); }
const starter = new THREE.Group(); starter.position.set(XB + 0.35, CY - 0.62, 0.68); E.add(starter); P_("starter", starter);
{ const b = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.7, 18), M.blue)); b.rotation.z = Math.PI / 2; b.position.x = 0.3; starter.add(b);
  const sol = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.5, 14), M.steel)); sol.rotation.z = Math.PI / 2; sol.position.set(0.3, 0.26, 0); starter.add(sol); }
const pinion = new THREE.Group(); pinion.position.set(XB - 0.02, CY - 0.62, 0.68); E.add(pinion); P_("starter", pinion);
{ const d = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.16, 10), M.brass)); d.rotation.z = Math.PI / 2; pinion.add(d); const s = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.4, 8), M.steel); s.rotation.z = Math.PI / 2; s.position.x = 0.2; pinion.add(s); }
// alternator + accessory belt (front, a second groove on the crank pulley)
const XA = XF - 0.17;
const alt = new THREE.Group(); alt.position.set(XA + 0.32, CY + 0.62, 0.72); E.add(alt); P_("alt", alt);
{ const b = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.42, 20), M.steel)); b.rotation.z = Math.PI / 2; alt.add(b);
  for (let j = 0; j < 10; j++) { const f = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.03, 0.05), M.dark); const a = (j / 10) * TAU; f.position.set(0, Math.cos(a) * 0.24, Math.sin(a) * 0.24); f.rotation.x = -a; alt.add(f); } }
const pAlt = pulley(XA, CY + 0.62, 0.72, 0.1), pCrank2 = pulley(XA, CY, 0, 0.17); P_("alt", pAlt); P_("alt", pCrank2);
const aBelt = hullBelt([[CY, 0, 0.17], [CY + 0.62, 0.72, 0.1]], XA, 0.025, 36); P_("alt", aBelt.m); P_("alt", aBelt.teeth);
// battery (12 V) + cables
const battTex = canvasTex(256, 128, (g) => { g.fillStyle = "#24262b"; g.fillRect(0, 0, 256, 128); g.fillStyle = "#d0402f"; g.fillRect(0, 60, 256, 68); g.fillStyle = "#fff"; g.font = "800 54px D"; g.fillText("12V", 76, 112); g.fillStyle = "#3dff8c"; g.fillRect(20, 14, 60, 30); });
const batt = new THREE.Group(); batt.position.set(XF - 0.9, 0, 1.25); E.add(batt); P_("batt", batt);
{ const b = sh(new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.6, 0.55), [M.coil, M.coil, M.coil, M.coil, new THREE.MeshStandardMaterial({ map: battTex }), M.coil])); b.position.y = 0.3; batt.add(b);
  for (const [x, c] of [[-0.28, 0xd0402f], [0.28, 0x222222]]) { const tt = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.1, 10), flat(c))); tt.position.set(x, 0.64, 0); batt.add(tt); } }
const cable = (pts, col = 0xd0402f) => { const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => V(...p))), 80, 0.03, 6), flat(col)); m.castShadow = true; E.add(m); return m; };
P_("batt", cable([[XF - 1.18, 0.66, 1.25], [XF - 1.2, 1.0, 1.0], [XA + 0.3, CY + 0.95, 0.75]]));
P_("batt", cable([[XF - 1.18, 0.66, 1.25], [XF - 1.0, 0.12, 1.4], [XB, 0.12, 1.3], [XB + 0.4, CY - 0.4, 0.75]]));
// oil pan (cut), oil level, pump pickup, gallery
const pan = new THREE.Group(); E.add(pan); P_("pan", pan);
{ const y0 = CY - 1.05, y1 = CY - 0.55;
  pan.add(slab([[XF + 0.05, y0], [XB - 0.12, y0], [XB - 0.12, y1], [XB - 0.2, y1], [XB - 0.2, y0 + 0.06], [XF + 0.13, y0 + 0.06], [XF + 0.13, y1], [XF + 0.05, y1]], 0.6, [], [M.cut, met(0x6d737c, 0.4)]));
  const bk = new THREE.Mesh(new THREE.BoxGeometry(XB - XF - 0.17, y1 - y0, 0.05), met(0x6d737c, 0.4)); bk.position.set((XF + XB) / 2 - 0.035, (y0 + y1) / 2, -0.6); pan.add(bk);
  const lvl = new THREE.Mesh(new THREE.BoxGeometry(XB - XF - 0.33, 0.2, 0.55), M.oil); lvl.position.set((XF + XB) / 2 - 0.035, y0 + 0.16, -0.3); pan.add(lvl);
  const skirt = slab([[XF + 0.05, y1], [XB - 0.12, y1], [XB - 0.12, YB], [XF + 0.05, YB]], 0.12, [], [M.alu, M.alu]); skirt.position.z = -0.48; pan.add(skirt); }
const oilPick = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(XC[1] + 0.5, CY - 0.95, -0.35), V(XC[1] + 0.5, CY - 0.5, -0.4), V(XC[1] + 0.5, CY - 0.2, -0.42), V(XC[1] + 0.5, CY + 0.15, -0.42)]), 40, 0.035, 8), M.brass); E.add(oilPick); P_("oil", oilPick);
const gallery = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, XB - XF - 0.4, 8), M.brass); gallery.rotation.z = Math.PI / 2; gallery.position.set((XF + XB) / 2, CY + 0.15, -0.42); E.add(gallery); P_("oil", gallery);
const oilPump = sh(new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.22, 0.22), M.brass)); oilPump.position.set(XC[1] + 0.5, CY - 0.62, -0.4); E.add(oilPump); P_("oil", oilPump);
// intake runners + plenum + throttle + air filter; exhaust headers
const tube = (pts, r, mat, seg = 60) => { const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), seg, r, 10), mat); m.castShadow = true; E.add(m); return m; };
const H1 = DECK + HT, PLY = H1 + 0.55, PLZ = -1.25;
const runners = C.map((c) => tube([V(c.x - 0.3, H1 - 0.05, -0.3), V(c.x - 0.3, H1 + 0.25, -0.45), V(c.x - 0.3, PLY, -0.85), V(c.x - 0.3, PLY, PLZ)], 0.1, M.pipe));
runners.forEach((m) => P_("intake", m));
const plenum = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, XC[3] - XC[0] + 0.5, 20), M.alu)); plenum.rotation.z = Math.PI / 2; plenum.position.set((XC[0] + XC[3]) / 2 - 0.3, PLY, PLZ); E.add(plenum); P_("intake", plenum);
const XT = XC[0] - 0.85;
const thBody = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.3, 24, 1, true), met(0x8a8f96, 0.35, { side: THREE.DoubleSide }))); thBody.rotation.z = Math.PI / 2; thBody.position.set(XT, PLY, PLZ); E.add(thBody); P_("intake", thBody);
const flap = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.185, 0.185, 0.015, 24), met(0xd6b25a, 0.3))); const flapG = new THREE.Group(); flapG.position.set(XT, PLY, PLZ); flapG.add(flap); flap.rotation.z = Math.PI / 2; E.add(flapG); P_("intake", flapG);
const airbox = sh(new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.55, 0.7), flat(0x2b2e33))); airbox.position.set(XT - 1.25, PLY, PLZ); E.add(airbox); P_("intake", airbox);
const airPipe = tube([V(XT - 0.95, PLY, PLZ), V(XT - 0.75, PLY, PLZ)], 0.17, M.hose, 4); P_("intake", airPipe);
const headers = C.map((c) => tube([V(c.x + 0.3, H1 - 0.05, -0.3), V(c.x + 0.3, H1 + 0.15, -0.5), V(c.x + 0.3, DECK - 0.3, -0.85), V(c.x + 0.2, CY - 0.2, -1.0), V(c.x + 0.1, CY - 0.55, -1.0)], 0.085, M.rust));
headers.forEach((m) => P_("headers", m));
const collector = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, XC[3] - XC[0] + 0.3, 14), M.rust)); collector.rotation.z = Math.PI / 2; collector.position.set((XC[0] + XC[3]) / 2 + 0.1, CY - 0.62, -1.0); E.add(collector); P_("headers", collector);
// exhaust line → catalytic converter → muffler (to the right, along the floor)
const XCAT = XB + 1.9, XMUF = XB + 4.2;
const exPipe = tube([V(XC[3] + 0.4, CY - 0.62, -1.0), V(XB + 0.4, CY - 0.7, -1.0), V(XB + 0.9, 0.45, -0.6), V(XCAT - 0.6, 0.45, -0.3)], 0.1, M.rust); P_("exh", exPipe);
const catTex = canvasTex(256, 128, (g) => { g.fillStyle = "#9a9ea6"; g.fillRect(0, 0, 256, 128); g.fillStyle = "#5a5f66"; for (let y = 8; y < 128; y += 16) for (let x = 8; x < 256; x += 16) g.fillRect(x, y, 10, 10); });
const cat = sh(new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.5, 0.6), [met(0xb9bec6, 0.35), met(0xb9bec6, 0.35), met(0xb9bec6, 0.35), met(0xb9bec6, 0.35), new THREE.MeshStandardMaterial({ map: catTex, roughness: 0.7 }), met(0xb9bec6, 0.35)])); cat.position.set(XCAT, 0.45, -0.3); E.add(cat); P_("exh", cat);
const catGlow = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.52, 0.62), new THREE.MeshBasicMaterial({ color: 0xff7a2a, transparent: true, opacity: 0, depthWrite: false, toneMapped: false })); catGlow.position.copy(cat.position); E.add(catGlow); P_("exh", catGlow);
const exPipe2 = tube([V(XCAT + 0.55, 0.45, -0.3), V(XMUF - 0.8, 0.45, -0.3)], 0.09, M.rust, 4); P_("exh", exPipe2);
const muf = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 1.5, 24), met(0x9aa1aa, 0.4))); muf.rotation.z = Math.PI / 2; muf.scale.set(1, 1, 0.7); muf.position.set(XMUF, 0.45, -0.3); E.add(muf); P_("exh", muf);
const tail = tube([V(XMUF + 0.75, 0.45, -0.3), V(XMUF + 1.4, 0.45, -0.3)], 0.06, M.pipe, 4); P_("exh", tail);
// fuel: tank (pump inside), line, rail, injectors; the ECU
const tank = new THREE.Group(); tank.position.set(XC[0] - 1.4, 0, -2.6); E.add(tank); P_("fuel", tank);
const tankTex = canvasTex(256, 128, (g) => { g.fillStyle = "#3f73c8"; g.fillRect(0, 0, 256, 128); g.fillStyle = "#fff"; g.beginPath(); g.arc(40, 64, 14, 0, TAU); g.fill(); g.font = "800 40px D"; g.fillText("FUEL", 70, 78); });
{ const b = sh(new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.8, 1.0), [M.blue, M.blue, M.blue, M.blue, new THREE.MeshStandardMaterial({ map: tankTex, roughness: 0.6 }), M.blue])); b.position.y = 0.42; tank.add(b);
  const cap = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.12, 14), M.dark)); cap.position.set(0.3, 0.88, 0); tank.add(cap); }
const XR = (XC[0] + XC[3]) / 2 - 0.3;
const fuelPts = [V(XC[0] - 1.1, 0.88, -2.6), V(XC[0] - 1.1, 1.8, -2.0), V(XC[0] - 0.9, H1 + 0.45, -1.0), V(XC[0] - 0.55, H1 + 0.45, -0.75)];
const fuelLine = tube(fuelPts, 0.035, flat(0xe8b23a)); P_("fuel", fuelLine);
const fuelCurve = new THREE.CatmullRomCurve3(fuelPts);
const rail = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, XC[3] - XC[0] + 0.5, 10), flat(0xe8b23a))); rail.rotation.z = Math.PI / 2; rail.position.set(XR, H1 + 0.45, -0.75); E.add(rail); P_("fuel", rail);
const injs = C.map((c) => { const m = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.03, 0.28, 10), M.coil)); m.position.set(c.x - 0.3, H1 + 0.33, -0.62); m.rotation.x = 0.5; E.add(m); P_("fuel", m); return m; });
const ecuTex = canvasTex(256, 160, () => {});
const ecuCanvas = ecuTex.image, ecuCtx = ecuCanvas.getContext("2d");
const ecu = new THREE.Group(); ecu.position.set(XC[0] - 0.4, 3.0, -2.3); ecu.rotation.y = 0.2; E.add(ecu); P_("ecu", ecu);
{ const b = sh(new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.62, 0.16), flat(0x2b2e33))); ecu.add(b); const sc = new THREE.Mesh(new THREE.PlaneGeometry(0.76, 0.48), new THREE.MeshBasicMaterial({ map: ecuTex, toneMapped: false })); sc.position.z = 0.081; ecu.add(sc);
  const pole = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.8, 6), flat(0x4a4d52))); pole.position.y = -1.2; ecu.add(pole); }
const ecuWire = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(XC[0] - 0.4, 2.7, -2.25), V(XC[0] - 0.4, H1 + 0.7, -1.6), V(XC[0] - 0.4, H1 + 0.5, -0.8)]), 40, 0.012, 5), glow(0x3dff8c)); E.add(ecuWire); P_("ecu", ecuWire);
function drawEcu(txt, sub) { const g = ecuCtx; g.fillStyle = "#0a1a10"; g.fillRect(0, 0, 256, 160); g.fillStyle = "#3dff8c"; g.font = "800 56px M"; g.textAlign = "center"; g.fillText(txt, 128, 92); g.font = "700 22px M"; g.fillText(sub, 128, 132); ecuTex.needsUpdate = true; }
drawEcu("14.7:1", "AIR : FUEL");
// gas pedal + wire to the throttle
const pedal = new THREE.Group(); pedal.position.set(XC[0] - 1.9, 0.05, 1.6); E.add(pedal); P_("pedal", pedal);
const pedalArm = new THREE.Group(); pedal.add(pedalArm);
{ const base = sh(new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.06, 0.7), flat(0x2b2e33))); pedal.add(base); const pl = sh(new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.05, 0.6), flat(0x1d1f24))); pl.position.set(0, 0.0, 0.3); pedalArm.add(pl); pedalArm.position.set(0, 0.08, -0.3); }
const pedalWire = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(XC[0] - 1.9, 0.06, 1.3), V(XC[0] - 2.0, 0.04, 0.0), V(XT - 0.3, 0.04, PLZ - 0.5), V(XT - 0.2, PLY - 0.4, PLZ - 0.4), V(XT, PLY - 0.2, PLZ - 0.1)]), 80, 0.012, 5), glow(0x3dff8c)); E.add(pedalWire); P_("pedal", pedalWire);
// cooling: radiator + fan + hoses + water pump (front)
const XRAD = XF - 1.45;
const radTex = canvasTex(128, 256, (g) => { g.fillStyle = "#8a9099"; g.fillRect(0, 0, 128, 256); g.strokeStyle = "#5c626b"; g.lineWidth = 3; for (let x = 4; x < 128; x += 8) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 256); g.stroke(); } });
const rad = new THREE.Group(); rad.position.set(XRAD, 2.1, 0); E.add(rad); P_("rad", rad);
{ const core = sh(new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.5, 1.7), [new THREE.MeshStandardMaterial({ map: radTex }), new THREE.MeshStandardMaterial({ map: radTex }), M.dark, M.dark, M.dark, M.dark])); rad.add(core);
  for (const y of [0.82, -0.82]) { const tk = sh(new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.16, 1.8), M.dark)); tk.position.y = y; rad.add(tk); }
  const legs = sh(new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.3, 0.1), flat(0x4a4d52))); legs.position.y = -1.45; rad.add(legs); }
const fan = new THREE.Group(); fan.position.set(XRAD + 0.35, 2.1, 0); E.add(fan); P_("rad", fan);
{ const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.12, 12), M.dark); hub.rotation.z = Math.PI / 2; fan.add(hub);
  for (let j = 0; j < 7; j++) { const bl = sh(new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.62, 0.16), flat(0x2b2e33))); bl.position.y = 0.36; const gg = new THREE.Group(); gg.rotation.x = (j / 7) * TAU; bl.rotation.y = 0.4; gg.add(bl); fan.add(gg); }
  const shroud = new THREE.Mesh(new THREE.TorusGeometry(0.72, 0.04, 6, 30), M.dark); shroud.rotation.y = Math.PI / 2; fan.add(shroud); }
const hosePts1 = [V(XF + 0.1, DECK - 0.15, -0.3), V(XF - 0.5, DECK + 0.4, -0.4), V(XRAD - 0.05, 2.85, -0.4)];
const hosePts2 = [V(XRAD - 0.05, 1.32, 0.4), V(XF - 0.6, 0.9, 0.5), V(XF + 0.1, YB + 0.1, -0.2)];
const hose1 = tube(hosePts1, 0.07, M.hose), hose2 = tube(hosePts2, 0.07, M.hose); P_("rad", hose1); P_("rad", hose2);
const hoseC = [new THREE.CatmullRomCurve3(hosePts1), new THREE.CatmullRomCurve3(hosePts2)];
const wpump = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.2, 16), M.alu)); wpump.rotation.z = Math.PI / 2; wpump.position.set(XF + 0.02, YB + 0.1, 0.3); E.add(wpump); P_("rad", wpump);
// stand
for (const x of [XC[0] - 0.2, XC[3] + 0.2]) { const s = sh(new THREE.Mesh(new THREE.BoxGeometry(0.14, CY - 1.05, 0.9), flat(0x2f6fb0))); s.position.set(x, (CY - 1.05) / 2, -0.3); E.add(s); }

// ---------- particles: fuel, air, coolant, oil, exhaust, sparks ----------
const DOT = new THREE.IcosahedronGeometry(1, 0);
function dots(n, col) { const m = new THREE.InstancedMesh(DOT, new THREE.MeshBasicMaterial({ color: col, toneMapped: false, transparent: true }), n); m.frustumCulled = false; for (let j = 0; j < n; j++) m.setMatrixAt(j, _Z); E.add(m); return m; }
const _Z = new THREE.Matrix4().makeScale(0, 0, 0), _M = new THREE.Matrix4();
const pDot = (m, j, p, s = 0.03) => m.setMatrixAt(j, _M.makeScale(s, s, s).setPosition(p));
const hideD = (m) => { for (let j = 0; j < m.count; j++) m.setMatrixAt(j, _Z); m.instanceMatrix.needsUpdate = true; };
const fuelD = dots(60, 0xffc93a), mistD = dots(160, 0xffe58a), airD = dots(120, 0xcfeeff), coolD = dots(260, 0x4fa8ff), oilD = dots(240, 0xffb32a), exD = dots(200, 0xffffff), elD = dots(80, 0xff4a3a), heatD = dots(180, 0xff7a2a);
const ALLD = [fuelD, mistD, airD, coolD, oilD, exD, elD, heatD];
const comLight = new THREE.PointLight(0xff9a3a, 0, 4, 2); E.add(comLight);

// ---------- the can (the first engine) ----------
const canG = new THREE.Group(); canG.position.set(0, 0, 1.8); shop.add(canG);
{ const stand = sh(new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.6, 1.2), M.wood)); stand.position.y = 0.3; canG.add(stand);
  const body = sh(new THREE.Mesh(new THREE.LatheGeometry([new THREE.Vector2(0.001, 0.6), new THREE.Vector2(0.34, 0.6), new THREE.Vector2(0.36, 0.62), new THREE.Vector2(0.36, 1.42), new THREE.Vector2(0.34, 1.44), new THREE.Vector2(0.33, 1.44), new THREE.Vector2(0.33, 0.64)], 36), met(0xd5d9de, 0.3, { side: THREE.DoubleSide }))); canG.add(body);
  const lab = new THREE.Mesh(new THREE.CylinderGeometry(0.362, 0.362, 0.32, 36, 1, true), new THREE.MeshStandardMaterial({ color: 0xf2c21b, roughness: 0.5 })); lab.position.y = 1.02; canG.add(lab); }
const lid = new THREE.Group(); canG.add(lid);
{ const d = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.37, 0.37, 0.05, 36), met(0xc9ced4, 0.25))); lid.add(d); const rim = new THREE.Mesh(new THREE.TorusGeometry(0.35, 0.02, 6, 36), met(0xc9ced4, 0.25)); rim.rotation.x = Math.PI / 2; lid.add(rim); }
const drop = new THREE.Mesh(new THREE.SphereGeometry(0.06, 14, 10), glow(0xffd24a)); drop.scale.y = 1.4; canG.add(drop);
const canFire = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), new THREE.MeshBasicMaterial({ color: 0xff8a2a, transparent: true, opacity: 0, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending })); canG.add(canFire);
const canLight = new THREE.PointLight(0xff9a3a, 0, 5, 2); canLight.position.y = 1.3; canG.add(canLight);
const canSparks = new THREE.InstancedMesh(DOT, new THREE.MeshBasicMaterial({ color: 0xffd27a, toneMapped: false }), 80); canSparks.frustumCulled = false; canG.add(canSparks);
K.reseed(9); const CS = [...Array(80)].map(() => [rnd() * 2 - 1, rnd() * 1.2 + 0.6, rnd() * 2 - 1, rnd()]);

// ---------- Orbi world ----------
const orb = addWorld("orbi", { bg: 0x07090f, fog: [10, 30], hemi: 0.8, sun: 1.4, sky: 0x9fb8ff });
orb.add(new THREE.GridHelper(40, 40, 0x173a2a, 0x10241a));
const PA = { phone: makePhone() }; PA.phone.g.scale.setScalar(12); PA.phone.g.position.set(-0.75, 2.2, 0); PA.phone.g.rotation.y = 0.22; orb.add(PA.phone.g);
const PB = { phone: makePhone() }; PB.phone.g.scale.setScalar(12); PB.phone.g.position.set(0.75, 2.2, 0); PB.phone.g.rotation.y = -0.22; orb.add(PB.phone.g);
const NPC = 12, pieces = [...Array(NPC)].map(() => { const m = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.15, 0.15), K.lockMat); m.castShadow = true; orb.add(m); return m; });
const pieceEdge = pieces.map((p) => { const e = K.edge(p.geometry, 0x3dff8c); p.add(e); return e; });
K.reseed(3); const EN = 220, emberGeo = new THREE.BufferGeometry(), emberPos = new Float32Array(EN * 3), emberDir = [...Array(EN)].map(() => [(rnd() - 0.5) * 3.4, rnd() * 3 + 0.5, (rnd() - 0.5) * 2.4]);
emberGeo.setAttribute("position", new THREE.BufferAttribute(emberPos, 3));
const embers = new THREE.Points(emberGeo, new THREE.PointsMaterial({ color: 0xffa04a, size: 0.09, transparent: true, opacity: 0, toneMapped: false })); orb.add(embers);

// ---------- overlays: callouts, stroke strip, cylinder badges, energy bar ----------
document.body.insertAdjacentHTML("beforeend", `<svg class="ov" id="coL" width="1080" height="1920" style="left:0;top:0;z-index:30"></svg>` +
  [...Array(6)].map((_, i) => `<div class="ov" id="co${i}" style="z-index:31;padding:14px 24px;border-radius:14px;background:rgba(255,255,255,.96);color:#111;font:800 40px/1 D;white-space:nowrap;box-shadow:0 10px 30px rgba(0,0,0,.3);opacity:0;transform:translate(-50%,-50%)"></div>`).join("") +
  `<div class="ov" id="strip" style="left:0;right:0;top:1560px;display:flex;justify-content:center;gap:18px;opacity:0;z-index:32">` +
  ["SUCK", "SQUEEZE", "BANG", "BLOW"].map((s, i) => `<div id="st${i}" style="padding:16px 22px;border-radius:999px;background:rgba(20,22,26,.78);border:3px solid rgba(255,255,255,.35);font:800 34px/1 D;color:#fff"><span style="opacity:.6">${i + 1}</span> ${s}</div>`).join("") + `</div>` +
  [0, 1, 2, 3].map((i) => `<div class="ov" id="bd${i}" style="z-index:32;width:96px;height:96px;margin:-48px 0 0 -48px;border-radius:50%;display:grid;place-items:center;font:900 54px/1 D;color:#111;background:#fff;border:5px solid #111;opacity:0">${i + 1}</div>`).join("") +
  `<div class="ov" id="ebar" style="left:90px;right:90px;top:1500px;height:120px;opacity:0;z-index:32"><div style="display:flex;height:78px;border-radius:20px;overflow:hidden;border:4px solid #fff;box-shadow:0 10px 30px rgba(0,0,0,.35)"><div id="eb1" style="background:#ff7a2a;width:0%"></div><div id="eb2" style="background:#3dff8c;width:0%"></div></div><div style="display:flex;justify-content:space-between;margin-top:12px;font:800 36px/1 D;color:#fff;-webkit-text-stroke:2px #000;paint-order:stroke fill"><span>HEAT</span><span id="eb3">MOTION</span></div></div>`);
let COS = [];
const callout = (t, a, b, v3, lx, ly, text, col = "#ff9a2a") => { const k = win(t, a, b); if (k > 0) COS.push({ k, v3: v3.clone(), lx, ly, text, col, a, t }); };
function drawCallouts() {
  scene.updateMatrixWorld(true);
  let svg = "";
  COS.slice(0, 6).forEach((c, i) => { const [x, y] = project(c.v3), el = document.getElementById("co" + i), grow = out(clamp((c.t - c.a) / 0.45));
    el.innerHTML = `<span style="display:inline-block;width:22px;height:22px;border-radius:50%;background:${c.col};margin-right:14px;vertical-align:-2px"></span>${c.text}`;
    Object.assign(el.style, { left: c.lx + "px", top: c.ly + "px", opacity: c.k });
    const ex = lerp(c.lx, x, grow), ey = lerp(c.ly, y, grow);
    svg += `<line x1="${c.lx}" y1="${c.ly}" x2="${ex}" y2="${ey}" stroke="#fff" stroke-width="6" opacity="${c.k}"/><line x1="${c.lx}" y1="${c.ly}" x2="${ex}" y2="${ey}" stroke="${c.col}" stroke-width="3" opacity="${c.k}"/>` +
      (grow > 0.95 ? `<circle cx="${x}" cy="${y}" r="13" fill="${c.col}" stroke="#fff" stroke-width="5" opacity="${c.k}"/>` : ""); });
  for (let i = COS.length; i < 6; i++) document.getElementById("co" + i).style.opacity = 0;
  document.getElementById("coL").innerHTML = svg; COS = [];
}
tags({ tP: "Cut into <b>pieces</b>", t3: "<b>3</b> at a time", tL: "Locked <b>on your phone</b>", tR: "Signal drop → <b>only missing parts</b>", t20: "Up to <b>20 GB</b>" });

// ---------- engine state: crank angle over time ----------
const A = (k) => at(k), F = fr;
const KEYS = K.LINES.lines.map((l) => l.key);
const OMEGA = { hook: 900, can: 0, piston: 0, crank: 200, valves: 110, cam: 160, spark: 40, four: 300, fly: 300, fuel: 220, throttle: 240, heat: 260, oil: 240, exhaust: 280, start: 0, count: 1500, waste: 500, orbi: 300, orbi2: 300, end: 300 };
const DUR = window.DURATION, DT = 1 / 120, TH = new Float32Array(Math.ceil(DUR / DT) + 4);
const nextA = (k) => (KEYS[KEYS.indexOf(k) + 1] ? A(KEYS[KEYS.indexOf(k) + 1]) : DUR);
const keyAt = (t) => { let k = KEYS[0]; for (const kk of KEYS) if (t >= A(kk) - 0.001) k = kk; return k; };
{ // integrate, with the s1-s4 lines pinned to exact strokes and the start line spinning up from rest
  let th = 0; const s1 = A("s1"), sE = A("spark");
  for (let j = 0; j < TH.length; j++) {
    const t = j * DT, k = keyAt(t);
    if (t >= s1 && t < sE) { const q = ["s1", "s2", "s3", "s4"]; let idx = 3; for (let n = 0; n < 4; n++) if (t >= A(q[n])) idx = n; const a = A(q[idx]), b = idx < 3 ? A(q[idx + 1]) : sE; TH[j] = TH0 + 180 * idx + 180 * ease(clamp((t - a) / (b - a - 0.15))); continue; }
    if (t >= sE && th < TH0 + 720) th = TH0 + 720;
    let w = OMEGA[k] ?? 200;
    if (k === "start") { w = t < F("start", 0.45) ? 0 : t < F("start", 0.62) ? 500 * clamp((t - F("start", 0.45)) / 0.4) : 260; }
    if (k === "count") w = 300 + 1500 * clamp((t - A("count")) / 1.5);
    th += w * DT; TH[j] = th;
    if (t + DT >= s1 && t < s1) { var TH0 = Math.ceil(th / 720) * 720; }
  }
  // make the run-up to s1 land exactly on a cycle start: shift all earlier angles
  const j1 = Math.round(s1 / DT), shift = TH0 - TH[Math.max(0, j1 - 1)];
  for (let j = 0; j < j1; j++) TH[j] += shift;
}
window.TH_TABLE = { dt: DT, th: Array.from(TH) };
const thetaAt = (t) => { const j = clamp(t / DT, 0, TH.length - 2), j0 = Math.floor(j); return lerp(TH[j0], TH[j0 + 1], j - j0); };
const cyc = (c, th) => mod(th - 180 * c.k, 720);
const pinY = (a) => RC * Math.cos(a * D2R) + Math.sqrt(LR * LR - Math.pow(RC * Math.sin(a * D2R), 2));
const valveLift = (cc, intake) => { if (intake) { const u = (mod(cc + 15, 720)) / 210; return u < 1 ? 0.1 * Math.sin(Math.PI * u) : 0; } const u = (cc - 525) / 210; return u > 0 && u < 1 ? 0.1 * Math.sin(Math.PI * u) : 0; };

const show = (k, v) => (parts[k] || []).forEach((o) => (o.visible = v));
function poseEngine(t, th, o = {}) {
  const n = o.n ?? 4, now = th;
  { const x1 = n === 4 ? XB : XC[0] + 0.6, m = crank.userData.main; m.scale.y = x1 - XF + 0.1; m.position.x = (XF + x1) / 2; const mc = camS.userData.main, x2 = n === 4 ? XB - 0.2 : XC[0] + 0.5; mc.scale.y = x2 - XF; mc.position.x = (XF + x2) / 2; }
  crank.rotation.x = th * D2R; pCrank.rotation.x = pCrank2.rotation.x = th * D2R; pCam.rotation.x = camS.rotation.x = th * D2R / 2; fly.rotation.x = th * D2R;
  pAlt.rotation.x = alt.rotation.x = th * D2R * 1.9;
  runBelt(belt, th * D2R * 0.19); runBelt(aBelt, th * D2R * 0.17);
  let fired = -1, fireK = 0;
  for (const c of C) {
    const on = c.i < n; c.g.visible = on; c.throw.visible = on; for (const l of c.lobes) l.visible = on && o.cam !== false;
    if (!on) { c.gas.visible = false; c.flame.material.opacity = 0; c.spark.visible = false; continue; }
    const cc = cyc(c, now), a = mod(cc, 360);
    let py = pinY(a); if (o.pistonY !== undefined) py = o.pistonY;
    const top = CY + py + 0.3;
    c.piston.position.set(0, CY + py + 0.12, 0);
    const pin = V(0, CY + RC * Math.cos(a * D2R), RC * Math.sin(a * D2R)), pp = V(0, CY + py, 0);
    c.rod.position.copy(pin); const d = pp.clone().sub(pin); c.rod.scale.set(1, d.length(), 1); c.rod.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize());
    c.bigEnd.position.copy(pin); c.rod.visible = c.bigEnd.visible = o.rod !== false;
    c.throw.visible = o.rod !== false;
    for (const vv of c.valves) { const lift = o.valvesShut ? 0 : valveLift(cc, vv.sd < 0); vv.v.position.y = DECK + 0.14 - lift; vv.spr.scale.y = (CAMY - 0.22 - (DECK + HT) - lift) ; vv.v.visible = vv.spr.visible = o.valves !== false; }
    c.lobes.forEach((l, j) => { const mid = j === 0 ? 90 : 630; l.rotation.x = -((cc - mid) / 2) * D2R; });
    // spark + flame
    const sp = o.sparkAlways ? (Math.sin(t * 37 + c.i) > 0.2 ? 1 : 0) : (cc > 352 && cc < 372 ? 1 : 0);
    c.spark.visible = sp > 0 && o.plug !== false; c.spark.scale.setScalar(0.8 + Math.sin(t * 90) * 0.3);
    const fk = cc >= 358 && cc < 520 ? Math.pow(1 - (cc - 358) / 162, 1.4) : 0;
    c.flame.material.opacity = fk * 0.55 * (o.flame ?? 1); const vol = (DECK + 0.12 - top) / 2;
    c.flame.position.set(0, top + vol, -0.1); c.flame.scale.set(RB * 0.95, Math.max(0.05, vol), RB * 0.7);
    if (fk > fireK) { fireK = fk; fired = c.i; }
    c.coilMat.opacity = o.sparkAlways ? 0.4 + 0.3 * Math.sin(t * 20) : sp * 0.5;
    // gas
    c.gas.visible = o.gas !== false;
    if (c.gas.visible) {
      const ceil = DECK + 0.15, col = new THREE.Color();
      c.gp.forEach((p, j) => {
        const jj = j / c.gp.length; let vis = true, s = 1, px, py2, pz;
        const lx = p.ux * RB * 0.85; px = lx; pz = -p.uz * Math.sqrt(Math.max(0, RB * RB - lx * lx)) * 0.85; py2 = top + 0.03 + p.uy * (ceil - top - 0.06);
        px += Math.sin(t * 3 + p.ph) * 0.015; py2 += Math.cos(t * 2.6 + p.ph) * 0.01;
        if (cc < 180) { const f = cc / 165; if (jj > f) vis = false; else { const k2 = clamp((f - jj) * 5); px = lerp(-0.19, px, k2); py2 = lerp(DECK + 0.25, py2, k2); pz = lerp(-0.05, pz, k2); } }
        if (cc >= 540) { const f = 1 - (cc - 545) / 170; if (jj > f + 0.18) vis = false; else if (jj > f) { const k2 = (jj - f) / 0.18; px = lerp(px, 0.2, k2); py2 = lerp(py2, DECK + 0.4, k2); pz = lerp(pz, -0.05, k2); } }
        if (cc < 360) col.set(p.fuel ? 0xffd24a : 0xd6efff).lerp(new THREE.Color(0xffb070), clamp((cc - 180) / 180) * 0.35);
        else if (cc < 540) { const q = (cc - 360) / 180; col.set(0xfff2c0).lerp(new THREE.Color(0xff6a1a), clamp(q * 2)).lerp(new THREE.Color(0x8d9299), clamp(q * 1.4 - 0.4)); s = 1.2; }
        else col.set(0x8d9299);
        c.gas.setColorAt(j, col);
        c.gas.setMatrixAt(j, vis ? _M.makeScale(s, s, s).setPosition(px, py2, pz) : _Z);
      });
      c.gas.instanceMatrix.needsUpdate = true; c.gas.instanceColor.needsUpdate = true;
    }
  }
  if (fired >= 0 && o.flame !== 0) { comLight.position.set(XC[fired], DECK - 0.2, 0.3); comLight.intensity = fireK * 6 * (o.flame ?? 1); } else comLight.intensity = 0;
  return fired;
}
const cylTop = (i, th) => CY + pinY(mod(cyc(C[i], th), 360)) + 0.3;

// ---------- the film ----------
frame("Try it on two phones", async (t) => {
  const k = (a, b) => prog(t, a, b);
  const key = keyAt(t), th = thetaAt(t);
  ALLD.forEach(hideD);
  for (const id of ["strip", "ebar", "bd0", "bd1", "bd2", "bd3"]) document.getElementById(id).style.opacity = 0;
  canG.visible = false; E.visible = true;
  // what exists so far (parts get added as the story builds the engine)
  const past = (kk) => t >= A(kk);
  for (const p of ["rad", "fuel", "ecu", "pedal", "exh", "oil", "starter", "alt", "batt", "intake", "headers"]) show(p, false);
  show("belt", true); show("cam", true); show("plug", true); show("fly", true); show("pan", true);
  let n = 4, opt = {};
  const full = t < A("can") || past("four");
  if (full) { show("intake", true); show("headers", true); show("starter", true); show("alt", true); show("batt", true); show("oil", true); show("fuel", true); show("ecu", true); show("pedal", true); show("rad", true); show("exh", true);
    if (t < A("can")) { for (const p of ["fuel", "ecu", "pedal", "rad", "exh", "batt"]) show(p, false); }
    else { show("fuel", past("fuel")); show("ecu", past("fuel")); show("pedal", past("throttle")); show("rad", past("heat")); show("oil", past("oil")); show("exh", past("exhaust")); show("starter", past("start")); show("alt", past("start")); show("batt", past("spark") && past("start")); }
  } else {
    n = 1; show("fly", false); show("pan", false);
    show("belt", past("cam")); show("cam", past("cam")); show("plug", past("valves"));
    opt = { n: 1, rod: past("crank"), valves: past("valves"), cam: past("cam"), plug: past("valves") };
    if (past("valves") && !past("four")) { show("intake", false); }
  }
  let fired = -1;

  // ===== hook: the whole engine at speed =====
  if (t < A("can")) {
    world("shop"); fired = poseEngine(t, th, {});
    const q = k(0, A("can"));
    if (q < 0.4) orbit(V(0.3, 2.4, 0), lerp(-0.4, 0.05, q / 0.4), lerp(14.5, 13.5, q / 0.4), 1.6, 42);
    else if (q < 0.7) { const c = XC[fired >= 0 ? fired : 1]; look(c + 1.1, DECK + 0.4, 2.6, c * 0.7, DECK - 0.3, 0, 40); }
    else orbit(V(0.3, 2.4, 0), lerp(0.3, 0.45, (q - 0.7) / 0.3), lerp(13, 12, (q - 0.7) / 0.3), 1.2, 42);
    big(t, F("hook", 0.12), F("hook", 0.42), "100 BANGS<br>A SECOND", 300);
    if (t > F("hook", 0.82)) flash(t, F("hook", 0.86), 0.7, 4);
    callout(t, F("hook", 0.5), F("hook", 0.8), V(XC[1], DECK - 0.4, 0), 780, 330, "NEVER BLOWS APART", "#ff9a2a");
  }
  // ===== the can =====
  else if (t < A("piston")) {
    world("shop"); E.visible = false; canG.visible = true;
    const a0 = A("can"), tf = F("can", 0.2), tb = F("can", 0.36);
    const dk = clamp((t - tf) / (tb - tf - 0.15));
    drop.visible = t < tb; drop.position.set(0, lerp(1.75, 0.68, dk * dk), 0);
    const fl = t - tb, up = fl > 0 ? Math.max(0, 5.2 * fl - 4.9 * fl * fl) : 0;
    lid.position.set(fl > 0 ? Math.min(fl, 1.06) * 0.6 : 0, 1.47 + up, 0); lid.rotation.set(fl > 0 ? Math.min(fl, 1.06) * 5 : 0, 0, fl > 0 ? Math.min(fl, 1.06) * 2 : 0);
    if (fl > 1.06) { lid.position.set(0.64 + (fl - 1.06) * 0.3, Math.max(0.62, 1.47 + up), 0.5); }
    const fk = fl > 0 ? Math.exp(-fl * 3) : 0;
    canFire.material.opacity = fk * 0.8; canFire.position.y = 1.1 + fl * 0.6; canFire.scale.setScalar(0.3 + (1 - fk) * 0.9); canLight.intensity = fk * 14;
    CS.forEach((s, j) => { const tt = fl; if (tt <= 0 || tt > 1.4) return canSparks.setMatrixAt(j, _Z); canSparks.setMatrixAt(j, _M.makeScale(0.025, 0.025, 0.025).setPosition(s[0] * tt * 1.2, 1.44 + s[1] * tt * 1.8 - 2 * tt * tt, s[2] * tt * 1.2)); });
    canSparks.instanceMatrix.needsUpdate = true;
    if (fl > 0) flash(t, tb, 0.85, 5);
    const q = k(a0, A("piston"));
    if (t < tb) look(lerp(1.6, 1.3, q), lerp(2.6, 2.4, q), 1.8 + lerp(3.4, 3.0, q), 0, 1.15, 1.8, 40);
    else look(0.5, 1.9, 1.8 + 4.6, 0.2, 1.75, 1.8, 42);
    if (t > tb && t < tb + 1.2) big(t, tb, tb + 1.1, "BANG!", 300);
    callout(t, F("can", 0.62), A("piston"), V(lid.position.x, lid.position.y + 0.05, 1.8), 800, 330, "ONE PUSH", "#ffd24a");
    callout(t, F("can", 0.1), F("can", 0.32), V(0, 1.75, 1.8).lerp(V(0, 0.68, 1.8), dk), 790, 330, "A DROP OF FUEL", "#ffc93a");
  }
  // ===== single cylinder: piston → crank → valves → cam → four strokes → spark =====
  else if (t < A("four")) {
    world("shop");
    const x0 = XC[0];
    if (key === "piston") {
      // no crank yet: blasts shove the piston down, it creeps back up
      const per = 1.6, ph = mod(t - F("piston", 0.3), per), bl = t > F("piston", 0.3);
      const py = bl ? (ph < 0.25 ? lerp(LR + RC, LR - RC, out(ph / 0.25)) : lerp(LR - RC, LR + RC, ease((ph - 0.25) / (per - 0.25)))) : LR + RC;
      const fire = bl && ph < 0.4 ? 1 - ph / 0.4 : 0;
      poseEngine(t, 0, { ...opt, pistonY: py, gas: false, valvesShut: true, flame: 0 });
      const c = C[0], top = CY + py + 0.3, vol = (DECK + 0.12 - top) / 2;
      c.flame.material.opacity = fire * 0.6; c.flame.position.set(0, top + vol, -0.1); c.flame.scale.set(RB * 0.95, Math.max(0.05, vol), RB * 0.7);
      comLight.position.set(x0, DECK - 0.2, 0.3); comLight.intensity = fire * 7; if (fire > 0.95) flash(t, t, 0.25, 1);
      c.rod.visible = c.bigEnd.visible = false; c.throw.visible = false; crank.visible = false;
      const q = k(A("piston"), A("crank"));
      look(x0 + lerp(2.0, 1.6, q), lerp(3.4, 3.2, q), lerp(4.4, 3.9, q), x0, CY + 1.55, -0.1, 42);
      callout(t, F("piston", 0.3), A("crank"), V(x0, CY + py + 0.3, 0.2), 800, 330, "PISTON", "#ff9a2a");
      callout(t, F("piston", 0.5), A("crank"), V(x0 - RB, CY + 1.0, -0.05), 260, 1500, "CYLINDER", "#4fc3ff");
    } else {
      crank.visible = true;
      fired = poseEngine(t, th, { ...opt, n: 1, gas: past("valves"), sparkAlways: key === "spark" });
      if (!past("valves")) { C[0].gas.visible = false; }
      const q = k(A(key), nextA(key));
      const c = C[0], a = mod(cyc(c, th), 360), pinP = V(x0, CY + RC * Math.cos(a * D2R), RC * Math.sin(a * D2R));
      if (key === "crank") {
        if (q < 0.55) look(x0 + lerp(3.0, 2.6, q), lerp(3.0, 2.8, q), lerp(4.6, 4.2, q), x0, CY + 1.0, 0, 42);
        else look(x0 + 2.6, 2.0, 3.6, x0, CY + 0.6, 0, 42);
        callout(t, F("crank", 0.25), F("crank", 0.62), V(x0, CY + 0.9, 0).lerp(pinP, 0.4), 800, 300, "CONNECTING ROD", "#ff9a2a");
        callout(t, F("crank", 0.62), A("valves"), pinP, 800, 300, "CRANKSHAFT", "#4fc3ff");
        big(t, F("crank", 0.4), F("crank", 0.6), "PUSH → TURN", 1500);
      } else if (key === "valves") {
        look(x0 + lerp(1.4, 1.2, q), DECK + lerp(0.7, 0.55, q), lerp(2.6, 2.3, q), x0, DECK + 0.15, 0, 40);
        callout(t, F("valves", 0.35), A("cam"), V(x0 - 0.19, DECK + 0.12, 0.05), 240, 300, "INTAKE VALVE", "#4f8fe0");
        callout(t, F("valves", 0.55), A("cam"), V(x0 + 0.19, DECK + 0.12, 0.05), 830, 470, "EXHAUST VALVE", "#e0784f");
        callout(t, F("valves", 0.15), F("valves", 0.35), V(x0, DECK - 0.3, -0.15), 800, 300, "SMOKE", "#8d9299");
      } else if (key === "cam") {
        if (q < 0.45) look(x0 + 1.3, CAMY + 0.3, 2.1, x0, CAMY - 0.25, 0, 40);
        else look(XF - 2.6, lerp(2.9, 3.1, q), lerp(2.6, 2.9, q), XF + 0.4, (CY + CAMY) / 2, 0, 44);
        callout(t, F("cam", 0.12), F("cam", 0.45), V(x0 - 0.19, CAMY - 0.15, 0.04), 260, 300, "CAMSHAFT", "#ffd24a");
        callout(t, F("cam", 0.5), A("s1"), V(XF, (CY + CAMY) / 2, 0.3), 800, 300, "TIMING BELT", "#f2c21b");
        callout(t, F("cam", 0.6), A("s1"), V(XF, CAMY + 0.38, 0), 260, 420, "TURNS ½ AS FAST", "#d6b25a");
      } else if (["s1", "s2", "s3", "s4"].includes(key)) {
        const si = ["s1", "s2", "s3", "s4"].indexOf(key);
        look(x0 + lerp(1.7, 1.9, k(A("s1"), A("spark"))), CY + 1.9, 3.5, x0, CY + 1.45, -0.1, 42);
        document.getElementById("strip").style.opacity = 1;
        for (let j = 0; j < 4; j++) { const el = document.getElementById("st" + j); const on = j === si; Object.assign(el.style, { background: on ? ["#4f8fe0", "#e8b23a", "#ff5a1a", "#8d9299"][j] : "rgba(20,22,26,.78)", transform: on ? "scale(1.12)" : "scale(1)", color: "#fff" }); }
        if (key === "s2") counter(t, F("s2", 0.45), A("s3"), "≈ 10 : 1");
        if (key === "s3") { flash(t, A("s3") + 0.05, 0.6, 3); big(t, F("s3", 0.05), F("s3", 0.3), "SPARK!", 300); }
        if (key === "s4") { counter(t, F("s4", 0.8), A("spark"), "4 STROKES = 2 TURNS"); }
        callout(t, F("s1", 0.25), A("s2"), V(x0 - 0.19, DECK + 0.05, 0.05), 240, 330, "INTAKE OPEN", "#4f8fe0");
        callout(t, F("s3", 0.3), A("s4"), V(x0, cylTop(0, th) + 0.05, 0.2), 800, 330, "THE POWER STROKE", "#ff5a1a");
        callout(t, F("s4", 0.05), F("s4", 0.5), V(x0 + 0.19, DECK + 0.05, 0.05), 830, 330, "EXHAUST OPEN", "#e0784f");
      } else if (key === "spark") {
        look(x0 + lerp(1.5, 1.3, q), DECK + lerp(0.8, 0.7, q), lerp(2.5, 2.2, q), x0, DECK + 0.35, 0, 40);
        callout(t, F("spark", 0.05), A("four"), V(x0, DECK + 0.48, 0.05), 800, 300, "SPARK PLUG", "#f2efe8");
        callout(t, F("spark", 0.35), A("four"), V(x0, DECK + 0.82, 0.09), 260, 300, "IGNITION COIL", "#66ccff");
        const v = F("spark", 0.4), v2 = F("spark", 0.85); counter(t, F("spark", 0.3), A("four"), t < v ? "12 V" : `${Math.round(lerp(12, 25000, ease(k(v, v2)))).toLocaleString("en-US")} V`);
        if (Math.sin(t * 37) > 0.2) flash(t, t, 0.08, 1);
      }
    }
  }
  // ===== four cylinders and everything around them =====
  else if (t < A("orbi")) {
    world("shop");
    const startK = key === "start" ? clamp((t - F("start", 0.45)) / 0.4) : 1;
    fired = poseEngine(t, th, { flame: key === "start" && t < F("start", 0.5) ? 0 : 1, gas: !(key === "start" && t < F("start", 0.5)) });
    const q = k(A(key), nextA(key));
    const badges = (on) => { if (!on) return; K.cam.updateMatrixWorld(); C.forEach((c) => { const [x, y] = project(c.badge); const el = document.getElementById("bd" + c.i); const hot = fired === c.i; Object.assign(el.style, { left: x + "px", top: y + "px", opacity: 1, background: hot ? "#ff7a2a" : "#fff", transform: `scale(${hot ? 1.25 : 1})` }); }); };
    if (key === "four") {
      orbit(V(0.3, 2.5, 0), lerp(-0.2, 0.15, q), lerp(14, 13, q), 1.4, 42); badges(t > F("four", 0.45));
      if (t > F("four", 0.62)) counter(t, F("four", 0.62), A("fly"), "1 · 3 · 4 · 2");
      callout(t, F("four", 0.05), F("four", 0.4), V(XC[0], DECK - 0.4, 0.2), 260, 330, "1 BLAST / 2 TURNS", "#ff5a1a");
    } else if (key === "fly") {
      look(XB + 2.6, 2.4, 3.4, XB - 0.3, CY + 0.2, 0, 42);
      callout(t, F("fly", 0.3), A("fuel"), V(XB + 0.08, CY + 0.6, 0.3), 800, 330, "FLYWHEEL", "#ffd24a");
    } else if (key === "fuel") {
      const qq = q;
      if (qq < 0.36) look(XC[0] - 3.0, 2.0, 0.9, XC[0] - 1.4, 0.6, -2.6, 44);
      else if (qq < 0.66) look(XC[0] + 1.0, H1 + 2.0, 2.4, XC[0] - 0.2, H1 + 0.35, -0.65, 42);
      else look(XC[0] - 2.4, 3.5, 0.6, XC[0] - 0.4, 3.0, -2.3, 40);
      for (let j = 0; j < fuelD.count; j++) { const u = mod(j / fuelD.count + t * 0.25, 1); pDot(fuelD, j, fuelCurve.getPointAt(u), 0.035); } fuelD.instanceMatrix.needsUpdate = true;
      callout(t, F("fuel", 0.02), F("fuel", 0.34), V(XC[0] - 1.4, 0.85, -2.6), 790, 330, "TANK + PUMP", "#3f73c8");
      callout(t, F("fuel", 0.38), F("fuel", 0.66), injs[0].position.clone(), 800, 330, "INJECTOR", "#ffc93a");
      callout(t, F("fuel", 0.68), A("throttle"), V(XC[0] - 0.75, 3.25, -2.2), 800, 330, "COMPUTER (ECU)", "#3dff8c");
      drawEcu("14.7:1", "AIR : FUEL (BY WEIGHT)");
    } else if (key === "throttle") {
      const press = ease(k(F("throttle", 0.25), F("throttle", 0.5))); pedalArm.rotation.x = 0.35 - press * 0.3;
      flapG.rotation.y = 0; flap.rotation.set(0, 0, Math.PI / 2); flapG.rotation.z = 0; flapG.rotation.x = 0; flapG.rotation.y = lerp(0.12, 1.35, press);
      if (q < 0.42) look(XC[0] - 1.2, 1.2, 3.2, XC[0] - 1.9, 0.2, 1.6, 40);
      else look(XT - 1.3, PLY + 0.9, PLZ + 2.3, XT - 0.1, PLY, PLZ, 40);
      for (let j = 0; j < airD.count; j++) { const u = mod(j / airD.count + t * (0.2 + press * 0.8), 1); const vis = j / airD.count < 0.25 + press * 0.75; pDot(airD, j, vis ? V(lerp(XT - 1.0, XC[3], u), PLY + Math.sin(j * 7.3) * 0.12, PLZ + Math.cos(j * 3.1) * 0.12) : V(0, -9, 0), vis ? 0.03 : 0); } airD.instanceMatrix.needsUpdate = true;
      callout(t, F("throttle", 0.15), F("throttle", 0.42), V(XC[0] - 1.9, 0.18, 1.7), 800, 330, "GAS PEDAL", "#3dff8c");
      callout(t, F("throttle", 0.5), A("heat"), V(XT, PLY + 0.15, PLZ + 0.05), 800, 330, "THROTTLE FLAP", "#d6b25a");
      big(t, F("throttle", 0.62), F("throttle", 0.85), "MORE AIR", 1500);
      drawEcu(`${(14.7).toFixed(1)}:1`, "FUEL MATCHED");
    } else if (key === "heat") {
      if (q < 0.42) { const c = XC[1]; look(c + 1.0, DECK, 2.4, c, DECK - 0.5, -0.2, 40); }
      else if (q < 0.62) look(XC[0] + 0.5, DECK - 0.3, 2.2, XC[0] - 0.4, DECK - 0.6, -0.3, 42);
      else look(XRAD + 2.8, 3.2, 3.4, XRAD + 0.2, 2.1, 0, 42);
      const hot = F("heat", 0.02), hot2 = F("heat", 0.3);
      if (t < F("heat", 0.42)) counter(t, hot, F("heat", 0.42), t < hot2 ? `${Math.round(lerp(20, 2000, ease(k(hot, F("heat", 0.2)))))} °C` : "ALUMINIUM MELTS: 660 °C");
      M.water.opacity = 0.55 + 0.3 * clamp((t - F("heat", 0.42)) / 0.5);
      let j = 0; for (const c of C) for (const jx of [c.jxL, c.jxR]) for (let m = 0; m < 18; m++, j++) { const u = mod(m / 18 + t * 0.35, 1); pDot(coolD, j, V(c.x + jx + Math.sin(m * 5.1) * 0.02, lerp(YB + 0.15, DECK - 0.1, u), 0.01), 0.025); }
      for (let m = 0; j < coolD.count; m++, j++) { const hc = hoseC[m % 2], u = mod(m / 58 + t * 0.3, 1); pDot(coolD, j, hc.getPointAt(u), 0.04); }
      coolD.instanceMatrix.needsUpdate = true;
      fan.rotation.x = t * 14;
      callout(t, F("heat", 0.42), F("heat", 0.66), V(XC[0] + C[0].jxL, DECK - 0.5, 0), 260, 330, "WATER JACKET", "#4fa8ff");
      callout(t, F("heat", 0.62), A("oil"), V(XRAD, 2.4, 0.5), 800, 330, "RADIATOR", "#4fa8ff");
      callout(t, F("heat", 0.78), A("oil"), V(XRAD + 0.35, 1.8, 0.2), 800, 470, "FAN", "#8a9099");
    } else if (key === "oil") {
      if (q < 0.5) look(XC[1] + 2.0, CY + 0.2, 2.6, XC[1] + 0.3, CY - 0.4, -0.3, 42);
      else look(XC[2] + 1.5, CY + 0.6, 2.6, XC[2], CY - 0.25, -0.1, 40);
      let j = 0; const g0 = V(XC[1] + 0.5, CY - 0.95, -0.35);
      for (let m = 0; m < 60; m++, j++) { const u = mod(m / 60 + t * 0.4, 1); pDot(oilD, j, V(XC[1] + 0.5, lerp(CY - 0.95, CY + 0.15, u), -0.42), 0.03); }
      for (let m = 0; m < 80; m++, j++) { const u = mod(m / 80 + t * 0.25, 1); pDot(oilD, j, V(lerp(XF + 0.3, XB - 0.3, u), CY + 0.15, -0.42), 0.028); }
      for (let m = 0; j < oilD.count; m++, j++) { const c = C[m % 4], u = mod(m / 100 * 4 + t * 0.6, 1), s = (m % 2 ? 1 : -1) * 0.22; pDot(oilD, j, V(c.x + s + Math.sin(m) * 0.05, lerp(CY + 0.05, CY - 0.95, u * u), lerp(-0.3, -0.2, u)), 0.03); }
      oilD.instanceMatrix.needsUpdate = true; void g0;
      callout(t, F("oil", 0.3), F("oil", 0.58), oilPump.position.clone(), 800, 330, "OIL PUMP", "#ffb32a");
      callout(t, F("oil", 0.58), A("exhaust"), V(XC[2], CY + 0.05, 0.12), 800, 330, "OIL FILM < A HAIR", "#ffb32a");
      callout(t, F("oil", 0.2), F("oil", 0.58), V(XC[1], CY - 0.85, -0.1), 260, 1550, "OIL PAN", "#e0a326");
    } else if (key === "exhaust") {
      if (q < 0.55) look(XCAT - 0.6, 1.6, 2.8, XCAT, 0.45, -0.3, 40); else look(XMUF - 0.8, 1.5, 2.8, XMUF + 0.2, 0.45, -0.3, 40);
      const exC = new THREE.CatmullRomCurve3([V(XC[3] + 0.4, CY - 0.62, -1.0), V(XB + 0.4, CY - 0.7, -1.0), V(XB + 0.9, 0.45, -0.6), V(XCAT, 0.45, -0.3), V(XMUF + 1.5, 0.45, -0.3)]);
      for (let j = 0; j < exD.count; j++) { const u = mod(j / exD.count + t * 0.18, 1), p = exC.getPointAt(u); pDot(exD, j, p.add(V(0, Math.sin(j * 4.7) * 0.05, Math.cos(j * 2.3) * 0.05)), 0.035);
        exD.setColorAt(j, new THREE.Color(p.x > XCAT + 0.2 ? 0x7fd0ff : 0x4a4e55)); } exD.instanceMatrix.needsUpdate = true; if (exD.instanceColor) exD.instanceColor.needsUpdate = true;
      catGlow.material.opacity = 0.18 + 0.08 * Math.sin(t * 5);
      callout(t, F("exhaust", 0.08), F("exhaust", 0.55), V(XCAT, 0.75, -0.3), 790, 330, "CATALYTIC CONVERTER", "#ff7a2a");
      callout(t, F("exhaust", 0.3), F("exhaust", 0.55), V(XCAT + 0.3, 0.5, 0.0), 260, 1520, "CO → CO₂ · NOx → N₂", "#3dff8c");
      callout(t, F("exhaust", 0.6), A("start"), V(XMUF, 0.8, -0.3), 790, 330, "MUFFLER", "#9aa1aa");
    } else if (key === "start") {
      const sp = t > F("start", 0.3) && t < F("start", 0.62);
      pinion.rotation.x = sp ? t * 40 : 0; pinion.position.x = XB - 0.02 - (sp ? 0 : 0.12);
      if (q < 0.62) look(XB + 2.2, CY + 0.6, 3.0, XB, CY - 0.4, 0.4, 42); else look(XF - 2.2, CY + 1.4, 3.0, XA, CY + 0.4, 0.4, 42);
      if (sp) { let j = 0; const cp = [V(XF - 1.18, 0.66, 1.25), V(XF - 1.0, 0.12, 1.4), V(XB, 0.12, 1.3), V(XB + 0.4, CY - 0.4, 0.75)], cc = new THREE.CatmullRomCurve3(cp); for (; j < elD.count; j++) pDot(elD, j, cc.getPointAt(mod(j / elD.count + t * 0.6, 1)), 0.035); elD.instanceMatrix.needsUpdate = true; }
      if (t > F("start", 0.65)) { const cc = new THREE.CatmullRomCurve3([V(XA + 0.3, CY + 0.95, 0.75), V(XF - 1.2, 1.0, 1.0), V(XF - 1.18, 0.66, 1.25)]); for (let j = 0; j < elD.count; j++) pDot(elD, j, cc.getPointAt(mod(j / elD.count + t * 0.5, 1)), 0.035); elD.instanceMatrix.needsUpdate = true; }
      callout(t, F("start", 0.3), F("start", 0.62), V(XB + 0.6, CY - 0.62, 0.68), 800, 330, "STARTER MOTOR", "#3f73c8");
      callout(t, F("start", 0.66), A("count"), V(XA + 0.32, CY + 0.62, 0.95), 260, 330, "ALTERNATOR", "#c4cad2");
      callout(t, F("start", 0.78), A("count"), V(XF - 0.9, 0.62, 1.25), 800, 1550, "BATTERY 12 V", "#d0402f");
      big(t, F("start", 0.0), F("start", 0.25), "TURN ⇄ BLAST", 300);
    } else if (key === "count") {
      if (q < 0.5) orbit(V(0.3, 2.5, 0), lerp(-0.25, 0.0, q / 0.5), 13.5, 1.3, 42); else { const c = XC[2]; look(c + 1.3, DECK + 0.2, 2.4, c, DECK - 0.4, 0, 40); }
      const rpm = Math.round(lerp(1000, 3000, ease(k(A("count"), F("count", 0.25)))) / 10) * 10;
      counter(t, A("count"), F("count", 0.5), `${rpm.toLocaleString("en-US")} RPM`);
      if (t > F("count", 0.5)) counter(t, F("count", 0.5), F("count", 0.75), "25 / SECOND");
      if (t > F("count", 0.75)) big(t, F("count", 0.75), A("waste"), "× 4 = 100 / s", 300);
      badges(q < 0.5);
    } else if (key === "waste") {
      orbit(V(0.6, 2.4, 0), lerp(0.1, 0.35, q), lerp(15, 16, q), 1.6, 42);
      const eb = document.getElementById("ebar"); eb.style.opacity = clamp((t - A("waste")) / 0.4);
      const g = ease(k(F("waste", 0.1), F("waste", 0.5)));
      document.getElementById("eb1").style.width = `${70 * g}%`; document.getElementById("eb2").style.width = `${30 * ease(k(F("waste", 0.55), F("waste", 0.85)))}%`;
      document.getElementById("eb3").textContent = "MOTION < ⅓";
      let j = 0; for (; j < heatD.count; j++) { const u = mod(j / heatD.count * 3 + t * 0.4, 1), c = XC[j % 4]; pDot(heatD, j, V(c + Math.sin(j * 9.1) * 0.6, DECK + 0.2 + u * 2.6, Math.cos(j * 4.3) * 0.5), 0.04 * (1 - u)); } heatD.instanceMatrix.needsUpdate = true;
    }
  }
  // ===== Orbi =====
  else {
    world("orbi");
    const O = A("orbi"), O2 = A("orbi2"), EN0 = A("end");
    screen(PA, { layers: [["many", 1]] }); screen(PB, { layers: [["one", t > F("orbi", 0.75) ? 1 : 0.0]] });
    const cutK = ease(k(F("orbi", 0.3), F("orbi", 0.5)));
    pieces.forEach((p, j) => {
      const row = Math.floor(j / 4), col = j % 4, home = V(-0.75 + (col - 1.5) * 0.17 * (1 + cutK * 0.3), 2.2 + (row - 1) * 0.17 * (1 + cutK * 0.3), 0.45);
      const wave = Math.floor(j / 3), t0 = F("orbi", 0.55) + wave * 0.65, fk = clamp((t - t0) / 0.9);
      const dst = V(0.75 + (col - 1.5) * 0.17, 2.2 + (row - 1) * 0.17, 0.45);
      let p3 = home.clone().lerp(dst, ease(fk)); p3.y += Math.sin(Math.PI * fk) * 0.7; p3.z += Math.sin(Math.PI * fk) * 0.5;
      // the signal drop: piece 7 falls, then goes again
      if (j === 7 && t > O2 - 0.2) { const r0 = F("orbi2", 0.3), r1 = F("orbi2", 0.55); if (t < r0) { const dk = clamp((t - F("orbi2", 0.2)) / 0.5); p3 = home.clone().lerp(dst, 0.5); p3.y += 1.2 - dk * dk * 2.5; } else { const fk2 = clamp((t - r1) / 0.9); p3 = home.clone().lerp(dst, ease(fk2)); p3.y += Math.sin(Math.PI * fk2) * 1.2; } }
      const burn = clamp((t - F("orbi2", 0.8)) / 0.6);
      p.position.copy(p3); p.rotation.set(t * 0.8 + j, t * 0.6 + j * 0.5, 0); p.scale.setScalar((t < F("orbi", 0.3) ? 0.0001 + clamp((t - F("orbi", 0.25)) / 0.2) : 1) * (1 - burn));
      p.visible = t > F("orbi", 0.25) && burn < 1;
      pieceEdge[j].visible = t > O2;
    });
    const bk = clamp((t - F("orbi2", 0.8)) / 1.4);
    embers.material.opacity = bk > 0 && bk < 1 ? 1 - bk : 0;
    for (let i = 0; i < EN; i++) { const [dx, dy, dz] = emberDir[i]; emberPos[i * 3] = 0.75 + dx * bk * 0.4; emberPos[i * 3 + 1] = 2.2 + dy * bk; emberPos[i * 3 + 2] = 0.6 + dz * bk * 0.6; }
    emberGeo.attributes.position.needsUpdate = true;
    look(lerp(0, 0.12, k(O, EN0)), lerp(2.45, 2.35, k(O, EN0)), lerp(6.4, 6.0, k(O, EN0)), 0, 2.3, 0, 42);
    tag("tP", t, F("orbi", 0.3), F("orbi", 0.55), 540, 330); tag("t3", t, F("orbi", 0.55), F("orbi", 0.8), 540, 330); tag("t20", t, F("orbi", 0.8), O2, 540, 330);
    tag("tL", t, O2, F("orbi2", 0.3), 540, 330); tag("tR", t, F("orbi2", 0.3), F("orbi2", 0.65), 540, 330);
    timer(t, F("orbi2", 0.7), F("orbi2", 0.98));
    if (t > O && t < O + 0.4) flash(t, O, 0.8, 3);
  }
  drawCallouts();
});
await ready();
