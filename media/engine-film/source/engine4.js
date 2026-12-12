// A real-proportioned inline-4 (86 × 86 mm bore × stroke, 143 mm rods, 96 mm bore spacing, DOHC, 4 valves drawn as 1+1 per
// cross-section, firing order 1-3-4-2), built in metres from engineering geometry (allowed by MODEL_SOURCING_RULES §1:
// pistons, gears, pipes, castings from real dimensions). Casings are solids so a clipping plane opens them like a real
// sectioned engine: the cut faces are hatched (H.cutaway). Moving parts stay whole, exactly as on a sectioned show engine.
// Kinematics: slider-crank pin height s(a) = r cos a + √(l² − r² sin² a); cam = crank/2; cylinder k-th in the firing order
// fires when the crank angle θ ≡ 360 + 180·k (mod 720) — cycle angle cc = θ − 180·k: 0–180 intake, 180–360 compression,
// 360 spark (TDC), 360–540 power, 540–720 exhaust. Valve lift comes from the same lobe function the cams are cut from.
import { THREE, H } from "./kit/hd.js";
const { V } = H;
export const D2R = Math.PI / 180, TAU = Math.PI * 2;
export const mod = (a, n) => ((a % n) + n) % n;

// ---------------------------------------------------------------- dimensions (m)
export const R = 0.043, r = 0.043, l = 0.143, CH = 0.031, SP = 0.096;
export const DECK = r + l + CH + 0.0015, LV = 0.115;                 // crank axis → head face (crown 1.5 mm below at TDC)
export const HT = 0.085;                                  // head height
export const XC = [-1.5, -0.5, 0.5, 1.5].map((k) => k * SP);
export const KIDX = [0, 3, 1, 2];                         // cylinder i fires KIDX[i]-th: order 1-3-4-2 → cyl1 0th, cyl3 1st, cyl4 2nd, cyl2 3rd
export const XF = XC[0] - SP / 2 - 0.012, XB = XC[3] + SP / 2 + 0.012;   // front / back faces of the block
export const BW = 0.075, HW = 0.088;                      // block / head half-width (z)
export const VANG = 14 * D2R;                             // valve angle from the bore axis
export const LIFT = 0.0095;                               // valve lift
export const pinY = (a) => r * Math.cos(a * D2R) + Math.sqrt(l * l - (r * Math.sin(a * D2R)) ** 2);
export const crownY = (a) => pinY(a) + CH;
export const cyc = (i, th) => mod(th - 180 * KIDX[i], 720);
// lobe: lift as a function of the cam angle from the nose (deg of cam) — 120° of cam = 240° of crank open
export const lobeLift = (phi) => { const p = mod(phi + 180, 360) - 180; return Math.abs(p) < 60 ? LIFT * Math.cos((p / 120) * Math.PI) ** 2 : 0; };
export const NOSE = { in: 110, ex: 615 };                 // cycle angle of peak lift
export const valveLift = (cc, kind) => lobeLift((cc - NOSE[kind]) / 2);

// ---------------------------------------------------------------- materials
export const CLIP = new THREE.Plane(new THREE.Vector3(0, 0, -1), 10);   // one shared section plane (constant 10 = off)
export const CLIP2 = new THREE.Plane(new THREE.Vector3(0, 0, -1), 10);  // a second one (e.g. a corner cut)
const CL = [CLIP, CLIP2];
export const M = {};
function mats() {
  if (M.alu) return M;
  const cast = H.castTex(5), cast2 = H.castTex(12);
  const cutM = (m, col) => { H.cutaway(m, col); m.clippingPlanes = CL; return m; };
  M.alu = cutM(new THREE.MeshPhysicalMaterial({ color: 0xb4b8bd, metalness: 0.85, roughness: 0.55, roughnessMap: cast, bumpMap: cast2, bumpScale: 0.4 }), 0xc8452f);
  M.head = cutM(new THREE.MeshPhysicalMaterial({ color: 0xc3c6ca, metalness: 0.85, roughness: 0.48, roughnessMap: cast, bumpMap: cast2, bumpScale: 0.4 }), 0xc8452f);
  M.liner = cutM(new THREE.MeshPhysicalMaterial({ color: 0x6b7078, metalness: 0.9, roughness: 0.28 }), 0x8f3424);
  M.cover = cutM(new THREE.MeshPhysicalMaterial({ color: 0x17181b, metalness: 0.2, roughness: 0.62, clearcoat: 0.3, clearcoatRoughness: 0.6, bumpMap: cast2, bumpScale: 1.2 }), 0x9b3a2a);
  M.pan = cutM(new THREE.MeshPhysicalMaterial({ color: 0x24262a, metalness: 0.6, roughness: 0.38, clearcoat: 0.5 }), 0x9b3a2a);
  M.iron = cutM(new THREE.MeshPhysicalMaterial({ color: 0x55504b, metalness: 0.85, roughness: 0.72, roughnessMap: cast, emissive: new THREE.Color(0), emissiveIntensity: 1 }), 0x8f3424);
  M.intake = cutM(new THREE.MeshPhysicalMaterial({ color: 0x1c1d20, metalness: 0.0, roughness: 0.45, clearcoat: 0.4 }), 0x9b3a2a);
  M.cool = new THREE.MeshPhysicalMaterial({ color: 0x1ea0ff, metalness: 0, roughness: 0.1, transparent: true, opacity: 0.55, depthWrite: false, emissive: new THREE.Color(0x0a4a9a), emissiveIntensity: 0.6 }); M.cool.clippingPlanes = CL;
  M.oil = new THREE.MeshPhysicalMaterial({ color: 0xc98a12, metalness: 0, roughness: 0.08, transparent: true, opacity: 0.85, emissive: new THREE.Color(0x4a2a00), emissiveIntensity: 0.8, clearcoat: 1 }); M.oil.clippingPlanes = CL;
  M.forged = new THREE.MeshPhysicalMaterial({ color: 0x80868e, metalness: 1, roughness: 0.42, roughnessMap: cast2 });
  M.polish = new THREE.MeshPhysicalMaterial({ color: 0xd9dde2, metalness: 1, roughness: 0.12 });
  M.piston = new THREE.MeshPhysicalMaterial({ color: 0xc9ccd0, metalness: 0.9, roughness: 0.3, roughnessMap: cast2 });
  M.crown = new THREE.MeshPhysicalMaterial({ color: 0x8d8a86, metalness: 0.7, roughness: 0.55, emissive: new THREE.Color(0), emissiveIntensity: 1 });
  M.ring = new THREE.MeshPhysicalMaterial({ color: 0x3c3f44, metalness: 1, roughness: 0.3 });
  M.valve = new THREE.MeshPhysicalMaterial({ color: 0xb9bec5, metalness: 1, roughness: 0.25 });
  M.spring = new THREE.MeshPhysicalMaterial({ color: 0x4a7fc8, metalness: 0.6, roughness: 0.35 });
  M.springEx = new THREE.MeshPhysicalMaterial({ color: 0xd2733f, metalness: 0.6, roughness: 0.35 });
  M.cam = new THREE.MeshPhysicalMaterial({ color: 0xa4aab1, metalness: 1, roughness: 0.2 });
  M.ceramic = new THREE.MeshPhysicalMaterial({ color: 0xf2efe7, roughness: 0.22, clearcoat: 0.9 });
  M.black = new THREE.MeshPhysicalMaterial({ color: 0x141518, roughness: 0.5, clearcoat: 0.3 });
  M.rubber = new THREE.MeshStandardMaterial({ color: 0x1a1a1c, roughness: 0.88 });
  M.brass = new THREE.MeshPhysicalMaterial({ color: 0xc8a050, metalness: 1, roughness: 0.3 });
  M.copper = new THREE.MeshPhysicalMaterial({ color: 0xb87348, metalness: 1, roughness: 0.3 });
  M.redcap = new THREE.MeshPhysicalMaterial({ color: 0xa8261c, roughness: 0.4, clearcoat: 0.6 });
  M.steel = new THREE.MeshPhysicalMaterial({ color: 0xa3a9b0, metalness: 1, roughness: 0.32 });
  M.zinc = new THREE.MeshPhysicalMaterial({ color: 0xb6b0a2, metalness: 1, roughness: 0.4 });
  return M;
}

// ---------------------------------------------------------------- geometry helpers
const shapeOf = (pts) => { const s = new THREE.Shape(); pts.forEach(([a, b], i) => (i ? s.lineTo(a, b) : s.moveTo(a, b))); s.closePath(); return s; };
const circ = (cx, cy, rad, n = 48) => { const p = new THREE.Path(); p.absarc(cx, cy, rad, 0, TAU, true); return p; };
/** extrude a (z, y) section along x from x0 to x1 */
// pieces that meet end to end are shortened by GAP at each end: two coplanar caps would z-fight and hide the hatched section
const GAP = 0.0004;
export function exX(shape, x0, x1, bevel = 0.0006) {
  x0 += GAP; x1 -= GAP;
  const g = new THREE.ExtrudeGeometry(shape, { depth: x1 - x0 - 2 * bevel, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2, curveSegments: 18 });
  g.rotateY(-Math.PI / 2); g.translate(x1 - bevel, 0, 0); return g;
}
/** extrude an (x, z) plan along y from y0 to y1 */
export function exY(shape, y0, y1, bevel = 0.0002) {
  const g = new THREE.ExtrudeGeometry(shape, { depth: y1 - y0 - 2 * bevel, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2, curveSegments: 40 });
  g.rotateX(Math.PI / 2); g.translate(0, y1 - bevel, 0); return g;   // plan y = world z (a proper rotation: no mirror, faces stay outward)
}
const mesh = (g, m, cast = true) => { const o = new THREE.Mesh(g, m); o.castShadow = cast; o.receiveShadow = true; return o; };
const cylX = (rad, x0, x1, m, seg = 40) => { const o = mesh(new THREE.CylinderGeometry(rad, rad, x1 - x0, seg), m); o.rotation.z = Math.PI / 2; o.position.x = (x0 + x1) / 2; return o; };
export const tube = (pts, rad, m, seg = 48, rs = 16, closed = false) => mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, closed, "centripetal"), seg, rad, rs, closed), m);
function helix(rad, h, turns, wire) { const pts = []; const n = Math.round(turns * 28); for (let i = 0; i <= n; i++) { const a = (i / 28) * TAU; const u = i / n; const y = u < 0.06 ? u * 0.5 : u > 0.94 ? 1 - (1 - u) * 0.5 : u; pts.push(V(Math.cos(a) * rad, y * h, Math.sin(a) * rad)); } return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), n * 2, wire, 8, false); }
/** a gear / sprocket ring of teeth as one geometry: n teeth on radius rad, width w (along x) */
function teethGeo(n, rad, depth, w, tw = 0.5) { const s = new THREE.Shape(); for (let k = 0; k <= n; k++) { const a0 = (k / n) * TAU, a1 = a0 + (TAU / n) * tw * 0.5, a2 = a0 + (TAU / n) * tw, a3 = a0 + TAU / n;
    const P = (a, rr) => [Math.cos(a) * rr, Math.sin(a) * rr]; const p0 = P(a0, rad), p1 = P(a0 + (TAU / n) * 0.1, rad + depth), p2 = P(a2 - (TAU / n) * 0.1, rad + depth), p3 = P(a2, rad);
    k ? s.lineTo(...p0) : s.moveTo(...p0); if (k < n) { s.lineTo(...p1); s.lineTo(...p2); s.lineTo(...p3); s.absarc(0, 0, rad, a2, a3, false); } }
  s.holes.push(circ(0, 0, rad * 0.55)); const g = new THREE.ExtrudeGeometry(s, { depth: w, bevelEnabled: true, bevelSize: 0.0005, bevelThickness: 0.0005, bevelSegments: 1, curveSegments: 6 }); g.translate(0, 0, -w / 2); g.rotateY(Math.PI / 2); return g; }

// ---------------------------------------------------------------- parts
function pistonGeo() { const p = [[0, CH + 0.0], [R * 0.6, CH + 0.0012], [R * 0.985, CH - 0.0005], [R * 0.995, CH - 0.002], [R * 0.995, CH - 0.004], [R * 0.965, CH - 0.0045], [R * 0.965, CH - 0.0065], [R * 0.995, CH - 0.007],
    [R * 0.995, CH - 0.0095], [R * 0.965, CH - 0.01], [R * 0.965, CH - 0.012], [R * 0.995, CH - 0.0125], [R * 0.995, CH - 0.015], [R * 0.96, CH - 0.0155], [R * 0.96, CH - 0.019], [R * 0.995, CH - 0.0195],
    [R * 0.995, -0.022], [R * 0.97, -0.026], [R * 0.9, -0.026]];
  return new THREE.LatheGeometry(p.map(([a, b]) => new THREE.Vector2(a, b)), 56); }
function rodGeo() { // I-beam conrod side profile (in the y-z plane, big end at 0, small end at +l), extruded 22 mm along x
  const s = new THREE.Shape(), Rb = 0.034, Rs = 0.0145; const a0 = Math.asin(0.012 / Rb), a1 = Math.asin(0.0085 / Rs);
  s.moveTo(Math.sin(a0) * Rb, Math.cos(a0) * Rb); s.lineTo(0.0085, l - Math.cos(a1) * Rs); s.absarc(0, l, Rs, -Math.PI / 2 + a1, Math.PI * 1.5 - a1, false);
  s.lineTo(-Math.sin(a0) * Rb, Math.cos(a0) * Rb); s.absarc(0, 0, Rb, Math.PI / 2 + a0, Math.PI * 2.5 - a0, false);
  s.holes.push(circ(0, 0, 0.0255)); s.holes.push(circ(0, l, 0.0095));
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.020, bevelEnabled: true, bevelSize: 0.0012, bevelThickness: 0.0012, bevelSegments: 2, curveSegments: 28 });
  g.translate(0, 0, -0.010); g.rotateY(Math.PI / 2); return g; }            // shape x → world -z (sign irrelevant: symmetric)
function rodWebGeo() { const g = new THREE.BoxGeometry(0.024, l - 0.062, 0.010); g.translate(0, 0.031 + (l - 0.062) / 2, 0); return g; }   // the I-beam flanges read as a thicker edge: a dark recess plate
function webGeo() { // crank web: boss round the pin, a neck, big counterweight opposite (in the y-z plane; pin at +y·r)
  const s = new THREE.Shape(); const cw = 0.066, pr = 0.030; s.absarc(0, 0, cw, Math.PI * 1.12, Math.PI * 1.88, false); s.lineTo(Math.cos(-0.25) * 0.036, Math.sin(-0.25) * 0.036 + 0.0); s.absarc(0, r, pr, -0.1, Math.PI + 0.1, false); s.lineTo(Math.cos(Math.PI + 0.25) * 0.036, Math.sin(Math.PI + 0.25) * 0.036); s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.014, bevelEnabled: true, bevelSize: 0.002, bevelThickness: 0.002, bevelSegments: 2, curveSegments: 28 });
  g.translate(0, 0, -0.007); g.rotateY(-Math.PI / 2); return g; }
function camLobeGeo(rb, w) { const s = new THREE.Shape(); const n = 96; for (let i = 0; i <= n; i++) { const phi = (i / n) * 360; const rr = rb + lobeLift(phi); const a = phi * D2R; const p = [Math.sin(a) * rr, Math.cos(a) * rr]; i ? s.lineTo(...p) : s.moveTo(...p); }
  const g = new THREE.ExtrudeGeometry(s, { depth: w, bevelEnabled: true, bevelSize: 0.0006, bevelThickness: 0.0006, bevelSegments: 1, curveSegments: 4 }); g.translate(0, 0, -w / 2); g.rotateY(-Math.PI / 2); return g; }   // nose at local +y (rotation about x)
function valveGeo(dh) { const p = [[0, -0.0015], [dh / 2, -0.0015], [dh / 2, 0.0005], [dh / 2 - 0.0025, 0.0022], [0.0065, 0.009], [0.0034, 0.022], [0.0029, 0.03], [0.0029, LV], [0, LV]];
  return new THREE.LatheGeometry(p.map(([a, b]) => new THREE.Vector2(a, b)), 32); }
function plugGeo() { const g = new THREE.Group(); // spark plug, 14 mm thread, along +y from the electrode (0) up
  const thr = mesh(new THREE.CylinderGeometry(0.0068, 0.0068, 0.019, 20), M.zinc); thr.position.y = 0.0095; g.add(thr);
  for (let k = 0; k < 9; k++) { const tr = mesh(new THREE.TorusGeometry(0.0069, 0.0006, 4, 20), M.zinc); tr.rotation.x = Math.PI / 2; tr.position.y = 0.002 + k * 0.0019; g.add(tr); }
  const hex = mesh(new THREE.CylinderGeometry(0.0105, 0.0105, 0.009, 6), M.zinc); hex.position.y = 0.024; g.add(hex);
  const ins = mesh(new THREE.LatheGeometry([[0.0001, 0.028], [0.0075, 0.028], [0.0062, 0.034], [0.0058, 0.05], [0.0048, 0.052], [0.004, 0.06], [0.0001, 0.06]].map(([a, b]) => new THREE.Vector2(a, b)), 24), M.ceramic); g.add(ins);
  const ce = mesh(new THREE.CylinderGeometry(0.0012, 0.0012, 0.004, 8), M.steel); ce.position.y = -0.001; g.add(ce);
  const ge = mesh(new THREE.BoxGeometry(0.0016, 0.0016, 0.006), M.steel); ge.position.set(0, -0.0035, 0.002); g.add(ge);
  const ge2 = mesh(new THREE.BoxGeometry(0.0016, 0.004, 0.0016), M.steel); ge2.position.set(0, -0.0015, 0.0048); g.add(ge2);
  return g; }

// ---------------------------------------------------------------- the engine
export function buildEngine() {
  mats();
  const E = new THREE.Group(); E.name = "engine";
  const parts = {}; const tag = (k, o) => ((parts[k] ||= []).push(o), o);
  const add = (k, o, p = E) => { p.add(o); return tag(k, o); };
  const C = [];
  // ---------- block: per-cylinder barrel module (plan section extruded up), water jacket, liner; skirt and bulkheads below
  const YB = 0.072;                         // barrel bottom
  const jIn = 0.051, jOut = 0.061;          // water jacket between these half-widths
  for (let i = 0; i < 4; i++) {
    const xc = XC[i], x0 = xc - SP / 2 - (i === 0 ? 0.012 : 0), x1 = xc + SP / 2 + (i === 3 ? 0.012 : 0);
    const c = { i, x: xc, k: KIDX[i] }; C.push(c);
    const grp = new THREE.Group(); E.add(grp); c.g = grp; tag("cyl" + i, grp);
    // inner barrel: rectangle minus the bore (liner OD 0.0465)
    const q0 = x0 + GAP, q1 = x1 - GAP;
    const inner = shapeOf([[q0, -jIn], [q1, -jIn], [q1, jIn], [q0, jIn]]); inner.holes.push(circ(xc, 0, R + 0.0035, 64));
    tag("block", grp.add(mesh(exY(inner, YB, DECK - 0.012 - GAP), M.alu)) && grp.children[grp.children.length - 1]);
    const deckRing = shapeOf([[q0, -BW], [q1, -BW], [q1, BW], [q0, BW]]); deckRing.holes.push(circ(xc, 0, R + 0.0035, 64));
    tag("block", grp.add(mesh(exY(deckRing, DECK - 0.012 + GAP, DECK), M.alu)) && grp.children[grp.children.length - 1]);
    for (const sd of [-1, 1]) { // outer walls + jacket coolant
      const w = shapeOf([[q0, sd * jOut], [q1, sd * jOut], [q1, sd * BW], [q0, sd * BW]]); grp.add(tag("block", mesh(exY(w, YB, DECK - 0.012), M.alu)));
      const jc = shapeOf([[x0 + 0.002, sd * jIn], [x1 - 0.002, sd * jIn], [x1 - 0.002, sd * jOut], [x0 + 0.002, sd * jOut]]); const cm = mesh(exY(jc, YB + 0.01, DECK - 0.014, 0), M.cool, false); cm.renderOrder = 3; grp.add(tag("coolant", cm)); }
    if (i === 0 || i === 3) { const xe0 = i === 0 ? x0 : x1 - 0.012, xe1 = xe0 + 0.012; const e = shapeOf([[xe0, -jOut], [xe1, -jOut], [xe1, jOut], [xe0, jOut]]); grp.add(tag("block", mesh(exY(e, YB, DECK - 0.012), M.alu))); }
    // liner: an iron sleeve (lathe solid: an annulus)
    const lin = mesh(new THREE.LatheGeometry([[R, YB + 0.005], [R + 0.0035, YB + 0.005], [R + 0.0035, DECK], [R, DECK]].map(([a, b]) => new THREE.Vector2(a, b)).concat([new THREE.Vector2(R, YB + 0.005)]), 64), M.liner); lin.position.x = xc; grp.add(tag("liner", lin));
    // crankcase skirt (section in y-z, extruded along x) and the bulkhead behind this bay
    for (const sd of [-1, 1]) { const sk = shapeOf([[sd * BW, YB + 0.002], [sd * (BW - 0.009), YB + 0.002], [sd * (0.086), 0.0], [sd * 0.086, -0.074], [sd * 0.095, -0.074], [sd * 0.095, 0.0], [sd * BW, YB + 0.002]].map(([z, y]) => [z, y]));
      grp.add(tag("block", mesh(exX(sk, x0, x1), M.alu))); }
    // main-bearing bulkheads at both ends of the bay (shared between bays: build at x0 for every bay, and at x1 for the last)
    for (const xb of i === 3 ? [x0, x1 - 0.016] : [x0]) { const bh = shapeOf([[-0.086, -0.074], [0.086, -0.074], [0.086, 0.03], [0.05, YB], [-0.05, YB], [-0.086, 0.03]]); bh.holes.push(circ(0, 0, 0.0285, 40));
      const bx0 = i === 0 && xb === x0 ? x0 : xb - (xb === x0 ? 0.008 : 0), m0 = mesh(exX(bh, bx0, bx0 + 0.016), M.alu); grp.add(tag("block", m0)); }
    // oil pan: a stamped shell (U section) with oil in the sump
    const pan = shapeOf([[-0.095, -0.074], [-0.095, -0.08], [-0.088, -0.15], [-0.075, -0.162], [0.075, -0.162], [0.088, -0.15], [0.095, -0.08], [0.095, -0.074], [0.0925, -0.074], [0.0925, -0.08], [0.0855, -0.149], [0.0735, -0.1595], [-0.0735, -0.1595], [-0.0855, -0.149], [-0.0925, -0.08], [-0.0925, -0.074]]);
    grp.add(tag("pan", mesh(exX(pan, x0, x1, 0.0005), M.pan)));
    const oilS = shapeOf([[-0.085, -0.159], [0.085, -0.159], [0.086, -0.142], [-0.086, -0.142]]); const om = mesh(exX(oilS, x0 + 0.001, x1 - 0.001, 0), M.oil, false); grp.add(tag("oilsump", om));
    if (i === 0 || i === 3) { const ep = shapeOf([[-0.095, -0.074], [0.095, -0.074], [0.088, -0.15], [0.075, -0.162], [-0.075, -0.162], [-0.088, -0.15]]); const xe = i === 0 ? x0 : x1 - 0.003; grp.add(tag("pan", mesh(exX(ep, xe, xe + 0.003, 0.0005), M.pan))); }
    // ---------- head: ported section over the bore, solid at the ends of the module
    const hg = new THREE.Group(); hg.position.y = DECK; grp.add(hg); tag("head", hg); c.head = hg;
    const roofY = (z) => 0.017 * (1 - Math.abs(z) / R);
    const zi1 = -0.034, zi2 = -0.004, ze1 = 0.006, ze2 = 0.033;
    const pL = new THREE.Shape(); pL.moveTo(-HW, 0); pL.lineTo(-R, 0); pL.lineTo(zi1, roofY(zi1)); pL.quadraticCurveTo(-0.05, 0.012, -HW, 0.030); pL.closePath();
    const pR = new THREE.Shape(); pR.moveTo(HW, 0); pR.lineTo(HW, 0.028); pR.quadraticCurveTo(0.05, 0.012, ze2, roofY(ze2)); pR.lineTo(R, 0); pR.closePath();
    const pT = new THREE.Shape(); pT.moveTo(-HW, 0.058); pT.quadraticCurveTo(-0.02, 0.05, zi2, roofY(zi2)); pT.lineTo(0, 0.017); pT.lineTo(ze1, roofY(ze1)); pT.quadraticCurveTo(0.02, 0.048, HW, 0.054); pT.lineTo(HW, 0.068); pT.lineTo(-HW, 0.068); pT.closePath();
    const full = shapeOf([[-HW, 0], [HW, 0], [HW, 0.068], [-HW, 0.068]]);
    const hx0 = xc - R - 0.0015, hx1 = xc + R + 0.0015;
    for (const s of [pL, pR, pT]) hg.add(tag("headcast", mesh(exX(s, hx0, hx1), M.head)));
    hg.add(tag("headcast", mesh(exX(full, x0, hx0), M.head))); hg.add(tag("headcast", mesh(exX(full, hx1, x1), M.head)));
    // head gasket line
    const gk = mesh(new THREE.BoxGeometry(x1 - x0, 0.0012, 2 * HW), M.steel); gk.position.set((x0 + x1) / 2, 0.0006, 0); gk.material = M.ring; hg.add(tag("headcast", gk));
    // valves: intake (−z, tilted up toward −z), exhaust (+z)
    c.valves = [];
    for (const [kind, zs, dh, sgn] of [["in", (zi1 + zi2) / 2, 0.031, -1], ["ex", (ze1 + ze2) / 2, 0.026, 1]]) {
      const axis = V(0, Math.cos(VANG), sgn * Math.sin(VANG)); const seat = V(xc, roofY(zs) + 0.0004, zs);
      const vg = new THREE.Group(); vg.position.copy(seat); vg.quaternion.setFromUnitVectors(V(0, 1, 0), axis); hg.add(vg);
      const mv = new THREE.Group(); vg.add(mv);               // moves along the axis by −lift
      mv.add(mesh(valveGeo(dh), M.valve));
      const ret = mesh(new THREE.CylinderGeometry(0.0085, 0.0065, 0.004, 20), M.steel); ret.position.y = LV - 0.002; mv.add(ret);
      const buck = mesh(new THREE.CylinderGeometry(0.0145, 0.0145, 0.012, 32), M.polish); buck.position.y = LV + 0.006; mv.add(buck);
      const spr = mesh(helix(0.0105, 1, 6.5, 0.0016), kind === "in" ? M.spring : M.springEx); spr.position.y = 0.072; vg.add(spr);
      // camshaft lobe above the bucket: the lobe touches the bucket top at the base circle when the valve is shut
      const rb = 0.017, camC = seat.clone().add(axis.clone().multiplyScalar(LV + 0.012 + rb)); camC.x = 0;
      c.valves.push({ kind, vg, mv, spr, axis, seat, camC, dh });
    }
    // spark plug at the apex of the roof
    const plug = plugGeo(); plug.position.set(xc, 0.0175, 0); hg.add(plug); c.plug = plug; tag("plug", plug);
    // spark (a small, physical arc at the gap) + the combustion light
    c.spark = new THREE.Sprite(new THREE.SpriteMaterial({ map: sparkTex(), color: new THREE.Color(0xcfe6ff).multiplyScalar(1.4), transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, toneMapped: false }));
    c.spark.position.set(xc, 0.0145, 0.0015); c.spark.scale.setScalar(0.012); c.spark.renderOrder = 12; hg.add(c.spark);
    // piston, wrist pin, rings; conrod
    const pg = new THREE.Group(); pg.position.x = xc; grp.add(pg); c.piston = pg; tag("piston", pg);
    pg.add(mesh(pistonGeo(), M.piston));
    const crown = mesh(new THREE.CircleGeometry(R * 0.99, 56), M.crown); crown.rotation.x = -Math.PI / 2; crown.position.y = CH + 0.0013; pg.add(crown); c.crown = crown;
    for (const y of [CH - 0.0055, CH - 0.011, CH - 0.017]) { const rg = mesh(new THREE.TorusGeometry(R * 0.983, 0.0011, 6, 64), M.ring); rg.rotation.x = Math.PI / 2; rg.position.y = y; pg.add(rg); }
    const wp = mesh(new THREE.CylinderGeometry(0.0105, 0.0105, R * 1.7, 24), M.polish); wp.rotation.z = Math.PI / 2; pg.add(wp);
    const rod = new THREE.Group(); rod.position.x = xc; grp.add(rod); c.rod = rod; tag("rod", rod);
    rod.add(mesh(rodGeo(), M.forged)); const rw = mesh(rodWebGeo(), M.forged); rw.scale.set(1, 1, 1); rod.add(rw);
    const capLine = mesh(new THREE.BoxGeometry(0.0225, 0.0008, 0.07), M.ring); capLine.position.y = -0.0005; rod.add(capLine);
    for (const sz of [-0.029, 0.029]) { const bolt = mesh(new THREE.CylinderGeometry(0.0042, 0.0042, 0.012, 6), M.steel); bolt.position.set(0, -0.012, sz); rod.add(bolt); }
    const brg = mesh(new THREE.TorusGeometry(0.0255, 0.0012, 6, 40), M.brass); brg.rotation.y = Math.PI / 2; rod.add(brg);
    // charge (the gas above the piston) — a shader volume, and the port flow particles
    c.charge = chargeMesh(); c.charge.position.x = xc; hg.add(c.charge); tag("charge", c.charge);
  }
  // ---------- crankshaft (throws 0, 180, 180, 0 for cylinders 1..4), main journals, nose, flange
  const crank = new THREE.Group(); E.add(crank); tag("crank", crank);
  const throwAng = [0, 180, 180, 0], throws = [], mains = [];
  for (let i = 0; i < 4; i++) { const t = new THREE.Group(); throws.push(t); t.position.x = XC[i]; t.rotation.x = -throwAng[i] * D2R; crank.add(t);
    for (const dx of [-0.0195, 0.0195]) { const w = mesh(webGeo(), M.forged); w.position.x = dx; t.add(w); }
    const pin = cylX(0.0245, -0.0125, 0.0125, M.polish); pin.position.y = r; t.add(pin); }
  for (let i = 0; i <= 4; i++) { const xm = (i < 4 ? XC[i] - SP / 2 : XC[3] + SP / 2); mains.push(crank.add(cylX(0.027, xm - 0.022, xm + 0.022, M.polish)) && crank.children[crank.children.length - 1]); }
  crank.add(cylX(0.019, XF - 0.07, XF - 0.0, M.forged));                   // nose
  const flange = cylX(0.04, XB + 0.004, XB + 0.016, M.forged); crank.add(flange);   // flywheel flange (hidden when one cylinder is shown alone)
  // ---------- flywheel with ring gear (118 teeth) — at the back
  const fly = new THREE.Group(); fly.position.x = XB + 0.026; E.add(fly); tag("fly", fly);
  { const d = mesh(new THREE.CylinderGeometry(0.135, 0.135, 0.022, 96), M.forged); d.rotation.z = Math.PI / 2; fly.add(d);
    const face = mesh(new THREE.RingGeometry(0.05, 0.125, 96), M.polish); face.rotation.y = Math.PI / 2; face.position.x = 0.0111; fly.add(face);
    const tg = mesh(teethGeo(118, 0.1375, 0.0045, 0.014, 0.55), M.steel); fly.add(tg);
    for (let k = 0; k < 6; k++) { const a = (k / 6) * TAU; const b = mesh(new THREE.CylinderGeometry(0.0055, 0.0055, 0.026, 6), M.steel); b.rotation.z = Math.PI / 2; b.position.set(0, Math.cos(a) * 0.032, Math.sin(a) * 0.032); fly.add(b); }
    for (let k = 0; k < 8; k++) { const a = (k / 8) * TAU + 0.2; const h = mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.023, 16), M.ring); h.rotation.z = Math.PI / 2; h.position.set(0, Math.cos(a) * 0.09, Math.sin(a) * 0.09); fly.add(h); } }
  // ---------- camshafts: two, at half crank speed, lobes phased per cylinder, journals in towers; sprockets at the front
  const cams = {};
  for (const kind of ["in", "ex"]) { const v0 = C[0].valves.find((v) => v.kind === kind); const cg = new THREE.Group(); cg.position.set(0, DECK + v0.camC.y, v0.camC.z); E.add(cg); tag("cams", cg);
    const sh = cylX(0.012, XF - 0.035, XB - 0.01, M.cam); cg.add(sh); const lobes = []; cg.userData.shaft = sh;
    for (let i = 0; i < 4; i++) for (const dx of [-0.016, 0.016]) { const lb = mesh(camLobeGeo(0.017, 0.013), M.cam); lb.position.x = XC[i] + dx; cg.add(lb); lobes.push({ lb, i }); }
    cams[kind] = { g: cg, lobes, axis: v0.axis };
    // cam towers / bearing caps between cylinders
    for (let i = 0; i <= 4; i++) { const xm = i < 4 ? XC[i] - SP / 2 + 0.002 : XC[3] + SP / 2 - 0.012; const tw = mesh(new THREE.BoxGeometry(0.012, 0.036, 0.036), M.head); tw.position.set(xm + 0.005, DECK + v0.camC.y - 0.012, v0.camC.z); tw.material = M.head; E.add(tag("towers", tw)); }
    const spk = new THREE.Group(); spk.position.set(XF - 0.03, DECK + v0.camC.y, v0.camC.z); E.add(spk); tag("belt", spk);
    spk.add(mesh(teethGeo(42, 0.06, 0.004, 0.024, 0.5), M.steel)); const hub = cylX(0.022, -0.014, 0.014, M.forged); spk.add(hub);
    for (let k = 0; k < 5; k++) { const a = (k / 5) * TAU; const sp = mesh(new THREE.BoxGeometry(0.012, 0.03, 0.01), M.forged); sp.position.set(0, Math.cos(a) * 0.04, Math.sin(a) * 0.04); sp.rotation.x = -a; spk.add(sp); }
    cams[kind].spk = spk; }
  // crank sprocket (21 teeth = half the cams' 42) + idler, and the timing belt around them
  const cs = new THREE.Group(); cs.position.set(XF - 0.03, 0, 0); E.add(cs); tag("belt", cs); cs.add(mesh(teethGeo(21, 0.03, 0.004, 0.024, 0.5), M.steel));
  const beltPts = []; { // wrap: go round each pulley on the outside in order crank → ex cam → in cam (a convex hull of three circles)
    const cx = [[0, 0, 0.035], [cams.ex.g.position.y, cams.ex.g.position.z, 0.065], [cams.in.g.position.y, cams.in.g.position.z, 0.065]];
    const tan = (a, b) => { const dy = b[0] - a[0], dz = b[1] - a[1], d = Math.hypot(dy, dz), ang = Math.atan2(dz, dy), off = Math.acos((a[2] - b[2]) / d); return [ang - off, ang - off]; };
    for (let j = 0; j < 3; j++) { const a = cx[j], b = cx[(j + 1) % 3], pv = cx[(j + 2) % 3]; const [t1] = tan(a, b); const [t0] = tan(pv, a);
      let s = t0, e = t1; while (e < s) e += TAU; for (let q = 0; q <= 14; q++) { const ang = s + (e - s) * (q / 14); beltPts.push(V(XF - 0.03, a[0] + Math.cos(ang) * (a[2] + 0.002), a[1] + Math.sin(ang) * (a[2] + 0.002))); } } }
  const belt = mesh(flatBelt(beltPts, 0.024, 0.003), beltMat()); E.add(tag("belt", belt));
  // ---------- valve cover (a ribbed casting over the cams), coil-on-plug packs, oil filler cap
  const VCP = [[-HW, 0.066], [-HW, 0.13], [-0.078, 0.178], [-0.04, 0.195], [0.04, 0.195], [0.078, 0.178], [HW, 0.13], [HW, 0.066]];
  const vcS = shapeOf([...VCP, ...VCP.slice().reverse().map(([z, y]) => [z * 0.965, y === 0.066 ? 0.066 : y - 0.003])]);
  const vc = mesh(exX(vcS, XF - 0.004, XB + 0.004, 0.002), M.cover); vc.position.y = DECK; E.add(tag("cover", vc));
  for (const xe of [XF - 0.004, XB + 0.001]) { const cap = shapeOf(VCP); const m = mesh(exX(cap, xe, xe + 0.003, 0.001), M.cover); m.position.y = DECK; E.add(tag("cover", m)); }
  for (let i = 0; i < 4; i++) { const cg = new THREE.Group(); cg.position.set(XC[i], DECK + 0.195, 0); E.add(tag("coils", cg));
    const body = mesh(new RoundedBox(0.03, 0.03, 0.05), M.black); body.position.y = 0.014; cg.add(body); const con = mesh(new THREE.BoxGeometry(0.016, 0.014, 0.02), M.black); con.position.set(0, 0.03, -0.022); cg.add(con);
    const lock = mesh(new THREE.BoxGeometry(0.012, 0.004, 0.012), M.redcap); lock.position.set(0, 0.038, -0.024); cg.add(lock);
    const boot = mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.12, 20), M.black); boot.position.y = -0.058; cg.add(boot); C[i].coil = cg; }
  // harness along the coils
  E.add(tag("coils", tube([V(XF - 0.02, DECK + 0.228, -0.03), ...XC.map((x) => V(x, DECK + 0.228, -0.024)), V(XB + 0.04, DECK + 0.21, -0.05)], 0.004, M.black, 64, 8)));
  // ---------- intake manifold (−z): plenum + four curved runners to the ports, injectors, fuel rail, throttle body
  const IN = new THREE.Group(); E.add(IN); tag("intake", IN);
  for (let i = 0; i < 4; i++) { const xc = XC[i]; const p0 = V(xc, DECK + 0.044, -HW - 0.002); const pts = [p0, V(xc, DECK + 0.055, -HW - 0.05), V(xc, DECK + 0.03, -HW - 0.12), V(xc, DECK - 0.04, -HW - 0.14), V(xc, DECK - 0.085, -HW - 0.105)];
    const rn = tube(pts, 0.0175, M.intake, 48, 20); IN.add(rn); C[i].runner = pts;
    const fl = mesh(new THREE.BoxGeometry(0.06, 0.04, 0.008), M.intake); fl.position.set(xc, DECK + 0.044, -HW - 0.004); IN.add(fl);
    const inj = new THREE.Group(); inj.position.set(xc, DECK + 0.072, -HW - 0.03); inj.rotation.x = -0.9; IN.add(inj); tag("injectors", inj);
    const ib = mesh(new THREE.CylinderGeometry(0.0055, 0.0042, 0.034, 16), M.black); ib.position.y = 0.017; inj.add(ib); const ic = mesh(new THREE.BoxGeometry(0.012, 0.01, 0.012), M.intake); ic.position.y = 0.036; inj.add(ic);
    const nz = mesh(new THREE.CylinderGeometry(0.0022, 0.003, 0.006, 12), M.steel); nz.position.y = -0.002; inj.add(nz); C[i].inj = inj; }
  const plen = cylX(0.04, XF - 0.01, XB + 0.03, M.intake, 48); plen.position.set(0, DECK - 0.09, -HW - 0.11); plen.scale.set(1, 1, 1); IN.add(plen);
  for (const xe of [XF - 0.01, XB + 0.03]) { const cap = mesh(new THREE.SphereGeometry(0.04, 32, 16, 0, TAU, 0, Math.PI / 2), M.intake); cap.rotation.z = xe < 0 ? Math.PI / 2 : -Math.PI / 2; cap.position.set(xe, DECK - 0.09, -HW - 0.11); cap.scale.set(1, 0.35, 1); IN.add(cap); }
  const rail = cylX(0.0075, XF - 0.01, XB + 0.01, M.steel, 20); rail.position.set(0, DECK + 0.095, -HW - 0.045); IN.add(tag("rail", rail));
  // throttle body at the back of the plenum, with the butterfly (flap) inside
  const tb = new THREE.Group(); tb.position.set(XB + 0.075, DECK - 0.09, -HW - 0.11); E.add(tag("throttle", tb));
  { const sh = new THREE.Shape(); sh.absarc(0, 0, 0.038, 0, TAU, false); sh.holes.push(circ(0, 0, 0.031)); const body = mesh(exX(sh, -0.035, 0.035, 0.001), M.alu); tb.add(body);
    const motor = mesh(new THREE.BoxGeometry(0.05, 0.035, 0.04), M.black); motor.position.set(0, 0.0, 0.052); tb.add(motor);
    const flap = mesh(new THREE.CylinderGeometry(0.0305, 0.0305, 0.0016, 40), M.brass); flap.rotation.z = Math.PI / 2; const fh = new THREE.Group(); fh.add(flap); tb.add(fh); tb.userData.flap = fh;
    const shaft = mesh(new THREE.CylinderGeometry(0.003, 0.003, 0.08, 10), M.steel); shaft.rotation.x = Math.PI / 2; tb.add(shaft); }
  // ---------- exhaust manifold (+z): cast iron, four primaries into a collector and the down pipe
  const EX = new THREE.Group(); E.add(EX); tag("exman", EX);
  const coll = V(XC[3] + 0.04, -0.03, HW + 0.11);
  for (let i = 0; i < 4; i++) { const xc = XC[i]; const pts = [V(xc, DECK + 0.041, HW - 0.002), V(xc, DECK + 0.045, HW + 0.04), V(xc + (coll.x - xc) * 0.25, DECK - 0.01, HW + 0.09), V(xc + (coll.x - xc) * 0.7, 0.05, HW + 0.115), coll.clone().add(V(-0.01 * (3 - i), 0.02, 0))];
    const p = tube(pts, 0.016, M.iron, 48, 18); EX.add(p); C[i].header = pts;
    const fl = mesh(new THREE.BoxGeometry(0.056, 0.038, 0.008), M.iron); fl.position.set(xc, DECK + 0.041, HW + 0.003); EX.add(fl); }
  const down = [coll, V(coll.x + 0.02, -0.12, coll.z + 0.01), V(coll.x + 0.08, -0.2, coll.z + 0.02), V(coll.x + 0.2, -0.24, coll.z + 0.03)];
  EX.add(tube(down, 0.025, M.iron, 32, 18)); E.userData.downEnd = down[3];
  // ---------- front: crank pulley (accessory), water pump, alternator, serpentine belt; back: starter
  const pul = new THREE.Group(); pul.position.x = XF - 0.068; E.add(tag("front", pul)); pul.add(cylX(0.075, -0.012, 0.012, M.forged, 64));
  for (let k = 0; k < 6; k++) { const g = mesh(new THREE.TorusGeometry(0.0752, 0.0012, 4, 64), M.ring); g.rotation.y = Math.PI / 2; g.position.x = -0.009 + k * 0.0036; pul.add(g); }
  const alt = new THREE.Group(); alt.position.set(XF - 0.02, 0.17, 0.17); E.add(tag("alt", alt));
  { const body = cylX(0.058, 0.0, 0.085, M.alu, 48); alt.add(body); for (let k = 0; k < 14; k++) { const a = (k / 14) * TAU; const f = mesh(new THREE.BoxGeometry(0.07, 0.004, 0.012), M.alu); f.position.set(0.042, Math.cos(a) * 0.058, Math.sin(a) * 0.058); f.rotation.x = -a; alt.add(f); }
    const ap = new THREE.Group(); ap.position.x = -0.048; alt.add(ap); ap.add(cylX(0.028, -0.012, 0.012, M.forged, 40)); const fan = new THREE.Group(); fan.position.x = -0.02; alt.add(fan);
    for (let k = 0; k < 10; k++) { const b = mesh(new THREE.BoxGeometry(0.006, 0.05, 0.012), M.steel); b.rotation.x = (k / 10) * TAU; b.position.set(0, Math.cos((k / 10) * TAU) * 0.025, Math.sin((k / 10) * TAU) * 0.025); fan.add(b); }
    alt.userData.spin = [ap, fan]; const post = mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.02, 12), M.copper); post.position.set(0.09, 0.03, 0.02); post.rotation.z = Math.PI / 2; alt.add(post); }
  const wp = new THREE.Group(); wp.position.set(XF - 0.04, 0.115, -0.03); E.add(tag("wpump", wp)); wp.add(cylX(0.034, -0.03, 0.012, M.forged, 40)); const wpb = cylX(0.036, 0.0, 0.035, M.alu, 40); wp.add(wpb);
  // serpentine: crank pulley → alternator → water pump (outer hull), drawn as a flat ribbed belt
  { const cx = [[0, 0, 0.0765], [0.17, 0.17, 0.0295], [0.115, -0.03, 0.0355]]; const pts = [];
    const tan = (a, b) => { const dy = b[0] - a[0], dz = b[1] - a[1], d = Math.hypot(dy, dz), ang = Math.atan2(dz, dy), off = Math.acos((a[2] - b[2]) / d); return ang - off; };
    for (let j = 0; j < 3; j++) { const a = cx[j], b = cx[(j + 1) % 3], pv = cx[(j + 2) % 3]; const t1 = tan(a, b), t0 = tan(pv, a); let s = t0, e = t1; while (e < s) e += TAU; for (let q = 0; q <= 14; q++) { const ang = s + (e - s) * (q / 14); pts.push(V(XF - 0.068, a[0] + Math.cos(ang) * a[2], a[1] + Math.sin(ang) * a[2])); } }
    const sb = mesh(flatBelt(pts, 0.021, 0.003), beltMat()); E.add(tag("serp", sb)); }
  const st = new THREE.Group(); st.position.set(XB + 0.036, -0.108, -0.105); E.add(tag("starter", st));
  { st.add(cylX(0.036, 0.0, 0.11, M.black, 40)); const sol = cylX(0.02, 0.02, 0.09, M.zinc, 32); sol.position.set(0.055, 0.045, -0.02); st.add(sol);
    const pin = new THREE.Group(); pin.position.x = -0.012; st.add(pin); pin.add(mesh(teethGeo(10, 0.0105, 0.004, 0.012, 0.55), M.steel)); st.userData.pinion = pin;
    const cbl = tube([V(0.07, 0.06, -0.02), V(0.1, 0.1, -0.06), V(0.15, 0.12, -0.12)], 0.006, M.redcap, 16, 8); st.add(cbl); }
  // oil filter (blue can) on the intake side of the block, dipstick
  const of = mesh(new THREE.CylinderGeometry(0.038, 0.038, 0.09, 40), new THREE.MeshPhysicalMaterial({ color: 0x1f4fa0, roughness: 0.35, clearcoat: 0.8 })); of.rotation.x = Math.PI / 2; of.position.set(XC[1], 0.02, -HW - 0.06); E.add(tag("filter", of));
  return { E, C, crank, fly, cams, parts, IN, EX, tb, alt, wp, st, belt, cs, pul, throws, mains, flange };
}
class RoundedBox extends THREE.BoxGeometry {}
// a flat toothed belt: a ribbon of width w and thickness tk along a closed path (in the y-z plane, at the path's x)
function flatBelt(pts, w, tk) { const curve = new THREE.CatmullRomCurve3(pts, true, "centripetal"); const n = 360; const pos = [], uv = [], idx = [];
  for (let i = 0; i <= n; i++) { const u = i / n, p = curve.getPointAt(u % 1), t = curve.getTangentAt(u % 1); const nrm = V(0, -t.z, t.y).normalize();   // outward-ish normal in y-z
    for (const [dx, dn] of [[-w / 2, 0], [w / 2, 0], [w / 2, tk], [-w / 2, tk]]) { pos.push(p.x + dx, p.y + nrm.y * dn, p.z + nrm.z * dn); uv.push(u * 160, dx > 0 ? 1 : 0); } }
  for (let i = 0; i < n; i++) for (let s = 0; s < 4; s++) { const a = i * 4 + s, b = i * 4 + ((s + 1) % 4), c = a + 4, d = b + 4; idx.push(a, c, b, b, c, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g; }
let BELT = null;
function beltMat() { if (BELT) return BELT; const t = H.canvasTex(64, 16, (g, w, h) => { g.fillStyle = "#1b1b1d"; g.fillRect(0, 0, w, h); g.fillStyle = "#2c2c30"; g.fillRect(0, 0, w / 2, h); }); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.NoColorSpace;
  BELT = new THREE.MeshStandardMaterial({ color: 0x232326, roughness: 0.85, roughnessMap: t, bumpMap: t, bumpScale: 2 }); BELT.userData.tex = t; return BELT; }
let SPARK = null;
export function sparkTex() { if (SPARK) return SPARK; const c = document.createElement("canvas"); c.width = c.height = 128; const g = c.getContext("2d");
  const rg = g.createRadialGradient(64, 64, 0, 64, 64, 64); rg.addColorStop(0, "rgba(255,255,255,1)"); rg.addColorStop(0.12, "rgba(200,225,255,0.8)"); rg.addColorStop(0.4, "rgba(110,150,255,0.18)"); rg.addColorStop(1, "rgba(60,90,255,0)"); g.fillStyle = rg; g.fillRect(0, 0, 128, 128);
  SPARK = new THREE.CanvasTexture(c); return SPARK; }

// ---------------------------------------------------------------- the charge: gas in the cylinder, a shader volume
// uniforms: uTop (crown height in head space, negative = below deck), uMode 0 mix (blue haze + fuel mist), 1 squeezed (denser,
// warmer), 2 burning (flame front radius uFront from the plug, then glowing gas), 3 exhaust (brown-grey smoke), uK opacity.
const CHG_VS = `varying vec3 vW, vL; void main(){ vL = position; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
const CHG_FS = `uniform float uMode, uFront, uK, uT, uDen; varying vec3 vW, vL;
  float hh(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
  float nz(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
    return mix(mix(mix(hh(i), hh(i+vec3(1,0,0)), f.x), mix(hh(i+vec3(0,1,0)), hh(i+vec3(1,1,0)), f.x), f.y), mix(mix(hh(i+vec3(0,0,1)), hh(i+vec3(1,0,1)), f.x), mix(hh(i+vec3(0,1,1)), hh(i+vec3(1,1,1)), f.x), f.y), f.z); }
  void main(){ vec3 p = vL * 160.0; float n = nz(p + vec3(0.0, uT * 2.0, uT)) * 0.6 + nz(p * 2.3 - uT * 1.7) * 0.4;
    vec3 col; float a;
    if (uMode < 0.5) { col = mix(vec3(0.55, 0.75, 1.0), vec3(1.0, 0.82, 0.35), step(0.78, n)); a = 0.22 + 0.25 * n; }
    else if (uMode < 1.5) { col = mix(vec3(0.6, 0.72, 0.95), vec3(1.0, 0.7, 0.35), 0.35 + 0.3 * uDen); a = (0.3 + 0.3 * n) * (0.8 + 0.6 * uDen); }
    else if (uMode < 2.5) { float d = length(vL - vec3(0.0, 0.0145, 0.0)); float fr = uFront + (n - 0.5) * 0.008;
      float burnt = smoothstep(fr + 0.002, fr - 0.004, d), edge = exp(-pow((d - fr) / 0.003, 2.0));
      vec3 hot = mix(vec3(1.0, 0.55, 0.12), vec3(1.0, 0.85, 0.55), n);
      col = mix(vec3(0.55, 0.72, 1.0) * 0.6, hot * (1.4 + 1.6 * uDen), burnt) + vec3(0.4, 0.6, 1.0) * edge * 2.0; a = mix(0.25, 0.55 + 0.35 * uDen, burnt) + edge * 0.6; }
    else { col = mix(vec3(0.36, 0.33, 0.3), vec3(0.62, 0.58, 0.52), n); a = 0.35 + 0.35 * n; }
    gl_FragColor = vec4(col, clamp(a * uK, 0.0, 1.0)); }`;
function chargeMesh() { const g = new THREE.CylinderGeometry(R * 0.985, R * 0.985, 1, 48, 6); g.translate(0, -0.5, 0);
  const m = new THREE.ShaderMaterial({ vertexShader: CHG_VS, fragmentShader: CHG_FS, transparent: true, depthWrite: false, toneMapped: false, clipping: true,
    uniforms: { uMode: { value: 0 }, uFront: { value: 0 }, uK: { value: 0 }, uT: { value: 0 }, uDen: { value: 0 } } });
  m.clippingPlanes = CL; const o = new THREE.Mesh(g, m); o.renderOrder = 5; o.frustumCulled = false; return o; }

/** pose every moving part from the crank angle θ (deg). o: { n (cylinders shown), fire (combustion on), charge (gas on) } */
export function pose(eng, th, t, o = {}) {
  const { C, crank, fly, cams, alt, wp, st, belt, cs, pul } = eng;
  crank.rotation.x = -th * D2R; fly.rotation.x = -th * D2R; cs.rotation.x = -th * D2R; pul.rotation.x = -th * D2R;
  for (const k of ["in", "ex"]) { cams[k].g.rotation.x = -(th / 2) * D2R; cams[k].spk.rotation.x = -(th / 2) * D2R; }
  alt.userData.spin.forEach((s) => (s.rotation.x = -th * 2.6 * D2R)); wp.rotation.x = 0;
  if (BELT) BELT.userData.tex.offset.x = (th / 360) * 0.03 * TAU / 0.0095 * (160 / 2.6) * 0.001;
  let fired = -1, best = 0;
  for (const c of C) {
    const cc = cyc(c.i, th), a = mod(cc, 360);   // crank angle of this throw from its TDC
    const py = pinY(a);
    c.piston.position.y = py;
    const pin = V(0, r * Math.cos(a * D2R), -r * Math.sin(a * D2R));   // crank turns −x: pin moves toward −z after TDC
    c.rod.position.set(c.x, pin.y, pin.z); c.rod.rotation.x = Math.atan2(-pin.z, py - pin.y);
    for (const v of c.valves) { const lift = o.valvesShut ? 0 : valveLift(cc, v.kind); v.mv.position.y = -lift; v.spr.scale.y = LV - 0.004 - 0.072 - lift; }
    // lobes: the nose points along the valve axis (toward the bucket) at the cycle angle of peak lift
    // spark: 6° before TDC to 4° after (a real coil discharges for ~1–2 ms); the flame front then grows over ~50° of crank
    const sp = o.fire !== false && ((cc > 352 && cc < 364) || o.sparkAlways);
    c.spark.visible = !!sp; c.spark.material.opacity = 0.9;
    const top = crownY(a) - DECK;        // crown height in head space (≤ 0)
    const ch = c.charge; const k = o.charge === false ? 0 : 1;
    ch.scale.y = Math.max(0.001, -top + 0.017); ch.position.y = 0.017;
    const u = ch.material.uniforms; u.uT.value = t; u.uK.value = k;
    if (cc < 180) { u.uMode.value = 0; u.uK.value = k * Math.min(1, cc / 40); }
    else if (cc < 356) { u.uMode.value = 1; u.uDen.value = (cc - 180) / 176; }
    else if (cc < 540) { const q = mod(cc - 356, 720); u.uMode.value = o.fire === false ? 1 : 2; u.uFront.value = Math.min(0.12, (q / 50) * 0.06); u.uDen.value = Math.max(0, 1 - q / 184); if (o.fire !== false && q < 184) { const e = Math.max(0, 1 - q / 184); if (e > best) { best = e; fired = c.i; } } }
    else { u.uMode.value = 3; u.uK.value = k * Math.max(0.25, 1 - (cc - 540) / 200); }
    c.crown.material.emissive.setRGB(0, 0, 0);
  }
  for (const k of ["in", "ex"]) for (const { lb, i } of cams[k].lobes) { const cc = cyc(i, th); const nose = NOSE[k];
    // the lobe nose must point at the bucket (direction −axis from the cam centre) when cc = nose; cam turns at θ/2
    const dir = cams[k].axis; const base = Math.atan2(-dir.z, -dir.y);   // angle of −axis in the y-z plane, measured from +y toward +z
    lb.rotation.x = base - ((cc - nose) / 2) * D2R + (th / 2) * D2R; }
  return { fired, best };
}

/** show n cylinders (1 or 4): hides the other cylinders, their crank throws, journals and cam lobes; shortens the shafts */
export function cylinders(eng, n) {
  eng.C.forEach((c, i) => (c.g.visible = i < n));
  eng.throws.forEach((t, i) => (t.visible = i < n)); if (eng.flange) eng.flange.visible = n >= 4; eng.mains.forEach((m, i) => (m.visible = i <= n));
  for (const k of ["in", "ex"]) { const cg = eng.cams[k]; cg.lobes.forEach(({ lb, i }) => (lb.visible = i < n));
    const sh = cg.g.userData.shaft, x0 = XF - 0.035, x1 = n >= 4 ? XB - 0.01 : XC[n - 1] + SP / 2; sh.scale.y = (x1 - x0) / (XB - 0.01 - x0); sh.position.x = (x0 + x1) / 2; }
  const x1 = n >= 4 ? XB : XC[n - 1] + SP / 2;
  for (const k of ["cover", "intake", "rail", "coils", "exman"]) (eng.parts[k] || []).forEach((o) => (o.userData.n4 = true));
  return x1;
}
