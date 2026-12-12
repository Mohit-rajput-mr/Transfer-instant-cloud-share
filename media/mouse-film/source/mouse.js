// A real-size optical mouse (120 × 64 × 38 mm), built from code like an engineering model: an ergonomic shell
// defined by one height function over a rounded plan outline (so decals and seams sit exactly on it), a hollow
// cutaway (outer skin + inner skin, the cut rim hatched), base with PTFE feet, and the parts that make it work:
// red LED + light pipe aimed low at the surface, a moulded lens, the image-sensor chip on the PCB, two microswitches
// under the buttons, the scroll wheel with its slotted encoder disc, LED and two photo-sensors, the USB cable.
// Branding: the house mark sits on the palm rest and the wordmark on the PCB silkscreen (owner: logo inside the content).
import { THREE, H, RoundedBoxGeometry } from "./kit/hd.js";
const { V } = H;
export const CLIP = new THREE.Plane(new THREE.Vector3(1, 0, 0), 10);   // off (constant 10); cutX(x) keeps x ≥ x0
export const TAU = Math.PI * 2;

// ---------------------------------------------------------------- shape (metres; desk top y = 0, nose toward −z)
export const A = 0.032, B = 0.06, HMAX = 0.038, BASE = 0.0035, NSE = 3.2;
const taper = (z) => 1 - 0.13 * Math.max(0, -z / B);                    // narrower at the nose
export function rOf(x, z) { const a = A * taper(z); return Math.pow(Math.pow(Math.abs(x / a), NSE) + Math.pow(Math.abs(z / B), NSE), 1 / NSE); }
const crown = (x, z) => HMAX * Math.exp(-(((z - 0.014) / 0.072) ** 2)) * (1 - 0.18 * (x / A) ** 2) - 0.0015 * (x / A);   // a slight lean to the right
const dome = (r) => Math.pow(Math.max(0, 1 - Math.pow(Math.min(1, r), 7)), 0.3);
export function yOf(x, z) { const r = rOf(x, z); return BASE + Math.max(0, crown(x, z) - BASE) * dome(r); }
export function nOf(x, z) { const e = 0.0004; return V(-(yOf(x + e, z) - yOf(x - e, z)) / (2 * e), 1, -(yOf(x, z + e) - yOf(x, z - e)) / (2 * e)).normalize(); }
function outline(phi, s = 1) { const c = Math.cos(phi), sn = Math.sin(phi); const z = B * Math.sign(sn) * Math.pow(Math.abs(sn), 2 / NSE); return [A * taper(z) * Math.sign(c) * Math.pow(Math.abs(c), 2 / NSE) * s, z * s]; }

/** the shell surface: polar grid (φ around the outline, ρ from the crown to the edge). inset > 0 gives the inner skin */
function shellGeo(inset = 0, segU = 160, segV = 48) {
  const pos = [], uv = [], idx = [];
  const sx = 1 - inset / A, sz = 1 - inset / B, sy = 1 - inset / HMAX;
  for (let j = 0; j <= segV; j++) { const rho = Math.pow(j / segV, 0.8);
    for (let i = 0; i <= segU; i++) { const [x, z] = outline((i / segU) * TAU, rho * 0.9995); let y = yOf(x, z);
      if (j === segV) y = BASE; pos.push(x * sx, BASE + (y - BASE) * sy, z * sz); uv.push(i / segU, j / segV); } }
  for (let j = 0; j < segV; j++) for (let i = 0; i < segU; i++) { const a = j * (segU + 1) + i, b = a + segU + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  const g = new THREE.BufferGeometry(); g.setIndex(idx); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals(); return g;
}
/** a patch lying on the shell (decal / seam inlay): rectangle in x–z, lifted along the normal */
function patchGeo(x0, x1, z0, z1, lift = 0.00025, n = 24) {
  const pos = [], uv = [], idx = [];
  for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { const x = x0 + (x1 - x0) * (i / n), z = z0 + (z1 - z0) * (j / n); const p = V(x, yOf(x, z), z).addScaledVector(nOf(x, z), lift); pos.push(p.x, p.y, p.z); uv.push(i / n, 1 - j / n); }
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, b = a + n + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new THREE.BufferGeometry(); g.setIndex(idx); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals(); return g;
}
const curveOn = (pts, lift = 0.0002) => new THREE.CatmullRomCurve3(pts.map(([x, z]) => V(x, yOf(x, z), z).addScaledVector(nOf(x, z), lift)));
export const tube = (pts, r, mat, seg = 64, rs = 10) => new THREE.Mesh(new THREE.TubeGeometry(pts instanceof THREE.Curve ? pts : new THREE.CatmullRomCurve3(pts), seg, r, rs, false), mat);
const mesh = (g, m, cast = true) => { const o = new THREE.Mesh(g, m); o.castShadow = cast; o.receiveShadow = true; return o; };

// ---------------------------------------------------------------- materials
const tl = new THREE.TextureLoader();
export const TEX = { markW: tl.load("assets/mark_white.png"), markD: tl.load("assets/mark_dark.png") };
for (const t of Object.values(TEX)) { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; }
const cutM = (m, c = 0xd8432c) => { H.cutaway(m, c); m.clippingPlanes = [CLIP]; return m; };
export const M = {
  shell: cutM(new THREE.MeshPhysicalMaterial({ color: 0x17181b, roughness: 0.42, metalness: 0, clearcoat: 0.35, clearcoatRoughness: 0.35, sheen: 0.2, sheenColor: new THREE.Color(0x30343a) })),
  inner: Object.assign(new THREE.MeshStandardMaterial({ color: 0x2b2d31, roughness: 0.8, side: THREE.BackSide }), { clippingPlanes: [CLIP] }),
  grip: cutM(new THREE.MeshStandardMaterial({ color: 0x232427, roughness: 0.95 })),
  base: cutM(new THREE.MeshStandardMaterial({ color: 0x1c1d20, roughness: 0.7 })),
  ptfe: Object.assign(new THREE.MeshStandardMaterial({ color: 0xe8e6e0, roughness: 0.35 }), { clippingPlanes: [CLIP] }),
  seam: new THREE.MeshStandardMaterial({ color: 0x050506, roughness: 0.9 }),
  rubber: new THREE.MeshStandardMaterial({ color: 0x1a1b1d, roughness: 0.92 }),
  pcb: new THREE.MeshPhysicalMaterial({ color: 0x0d4a2a, roughness: 0.4, clearcoat: 0.6 }),
  chip: new THREE.MeshPhysicalMaterial({ color: 0x141416, roughness: 0.55 }),
  pin: new THREE.MeshPhysicalMaterial({ color: 0xd8d2c4, metalness: 1, roughness: 0.25 }),
  copper: new THREE.MeshPhysicalMaterial({ color: 0xc8874e, metalness: 1, roughness: 0.3 }),
  lens: new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.05, transmission: 0.95, thickness: 0.004, ior: 1.49, transparent: true, opacity: 0.9 }),
  pipe: new THREE.MeshPhysicalMaterial({ color: 0xffd0d0, roughness: 0.08, transmission: 0.85, thickness: 0.004, ior: 1.49, transparent: true, opacity: 0.85, emissive: new THREE.Color(0xff1a10), emissiveIntensity: 0 }),
  ledOn: new THREE.MeshBasicMaterial({ color: new THREE.Color(1.0, 0.08, 0.04).multiplyScalar(4), toneMapped: false }),
  ledOff: new THREE.MeshStandardMaterial({ color: 0x5a1010, roughness: 0.3 }),
  sw: new THREE.MeshPhysicalMaterial({ color: 0x101012, roughness: 0.5 }),
  plunger: new THREE.MeshPhysicalMaterial({ color: 0xc0281f, roughness: 0.45 }),
  steel: new THREE.MeshPhysicalMaterial({ color: 0xb9bec4, metalness: 1, roughness: 0.3 }),
  cable: new THREE.MeshStandardMaterial({ color: 0x111113, roughness: 0.6 }),
  silk: new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false }),
};

// ---------------------------------------------------------------- the mouse
export function buildMouse({ markTex = TEX.markW, wordTex = null } = {}) {
  const G = new THREE.Group(), P = {};
  // shell: outer skin (cut rim hatched) + inner skin 2 mm in (so a cut shows a hollow shell, not a solid lump)
  const outer = mesh(shellGeo(0), M.shell); G.add(outer); P.outer = outer;
  const inner = mesh(shellGeo(0.0019), M.inner, false); G.add(inner); P.inner = inner;
  // side grips: textured rubber patches on both flanks
  for (const s of [-1, 1]) { const g = mesh(patchGeo(s > 0 ? 0.021 : -0.032, s > 0 ? 0.032 : -0.021, -0.005, 0.03, 0.0002), M.grip, false); G.add(g); }
  // seams: the gap between the two buttons and across the palm rest
  const seamX = [], seamZ = [];
  for (let k = 0; k <= 24; k++) { const z = -0.058 + (0.052 * k) / 24; seamZ.push([0, z]); }
  for (let k = 0; k <= 40; k++) { const x = -A * 0.98 + (2 * A * 0.98 * k) / 40; seamX.push([x, -0.006 + 0.004 * (x / A) ** 2]); }
  G.add(tube(curveOn(seamZ.filter(([x, z]) => z < -0.045 || z > -0.022)), 0.00045, M.seam, 64, 6));
  G.add(tube(curveOn(seamX.filter(([x, z]) => rOf(x, z) < 0.985)), 0.00045, M.seam, 96, 6));
  // wheel slot + wheel (Ø 22 mm rubber tyre with ribs), axle along x
  const slot = mesh(patchGeo(-0.0055, 0.0055, -0.045, -0.022, 0.0003, 12), M.seam, false); G.add(slot);
  const wheel = new THREE.Group(); const WZ = -0.0335, WY = yOf(0, WZ) - 0.0072; wheel.position.set(0, WY, WZ); G.add(wheel); P.wheel = wheel;
  { const tyre = mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.0075, 48), M.rubber); tyre.rotation.z = Math.PI / 2; wheel.add(tyre);
    for (let k = 0; k < 24; k++) { const rib = mesh(new THREE.BoxGeometry(0.0072, 0.0009, 0.0014), M.rubber, false); const a = (k / 24) * TAU; rib.position.set(0, Math.cos(a) * 0.0112, Math.sin(a) * 0.0112); rib.rotation.x = -a; wheel.add(rib); }
    const hub = mesh(new THREE.CylinderGeometry(0.0085, 0.0085, 0.0079, 40), M.sw); hub.rotation.z = Math.PI / 2; wheel.add(hub);
    const axle = mesh(new THREE.CylinderGeometry(0.0012, 0.0012, 0.024, 12), M.steel); axle.rotation.z = Math.PI / 2; wheel.add(axle);
    // the encoder disc beside the tyre: 18 slots
    const disc = new THREE.Group(); disc.position.x = -0.0075; wheel.add(disc); P.disc = disc;
    const sh = new THREE.Shape(); sh.absarc(0, 0, 0.0085, 0, TAU, false); const hole = new THREE.Path(); hole.absarc(0, 0, 0.0016, 0, TAU, true); sh.holes.push(hole);
    for (let k = 0; k < 18; k++) { const a0 = (k / 18) * TAU, a1 = a0 + TAU / 36; const p = new THREE.Path(); p.moveTo(Math.cos(a0) * 0.0056, Math.sin(a0) * 0.0056); p.absarc(0, 0, 0.0078, a0, a1, false); p.lineTo(Math.cos(a1) * 0.0056, Math.sin(a1) * 0.0056); p.absarc(0, 0, 0.0056, a1, a0, true); sh.holes.push(p); }
    const dg = new THREE.ExtrudeGeometry(sh, { depth: 0.0008, bevelEnabled: false, curveSegments: 6 }); dg.translate(0, 0, -0.0004); dg.rotateY(Math.PI / 2);
    disc.add(mesh(dg, M.sw)); }
  // encoder optics: IR LED one side of the disc, two photo-sensors the other side, a quarter slot apart (quadrature)
  { const enc = new THREE.Group(); enc.position.set(-0.0075, WY, WZ); G.add(enc); P.enc = enc;
    const led = mesh(new THREE.BoxGeometry(0.0018, 0.003, 0.003), M.ledOff); led.position.set(-0.0022, 0.0067, 0); enc.add(led); P.encLed = led;
    P.encS = [-1, 1].map((s) => { const q = mesh(new THREE.BoxGeometry(0.0018, 0.0026, 0.0022), M.chip); q.position.set(0.0022, 0.0067 + 0.0005 * s, 0.0016 * s); enc.add(q); return q; }); }
  // base plate (outline extruded), feet, sensor window
  { const s = new THREE.Shape(); for (let i = 0; i <= 120; i++) { const [x, z] = outline((i / 120) * TAU, 0.985); i ? s.lineTo(x, z) : s.moveTo(x, z); }
    const win = new THREE.Path(); win.absarc(0, 0.004, 0.0055, 0, TAU, true); s.holes.push(win);
    const g = new THREE.ExtrudeGeometry(s, { depth: BASE - 0.0012, bevelEnabled: false, curveSegments: 4 }); g.rotateX(Math.PI / 2); g.translate(0, BASE, 0);
    const base = mesh(g, M.base); G.add(base); P.base = base;
    for (const [x0, x1, z0, z1] of [[-0.022, 0.022, -0.056, -0.05], [-0.02, 0.02, 0.05, 0.056]]) { const f = mesh(new RoundedBoxGeometry(x1 - x0, 0.0008, z1 - z0, 2, 0.0003), M.ptfe); f.position.set((x0 + x1) / 2, 0.0008, (z0 + z1) / 2); G.add(f); }
    const ring = mesh(new THREE.TorusGeometry(0.0062, 0.0007, 8, 40), M.ptfe); ring.rotation.x = Math.PI / 2; ring.position.set(0, 0.0008, 0.004); G.add(ring); }
  // PCB with silkscreen wordmark
  const PCBY = 0.0105;
  { const s = new THREE.Shape(); for (let i = 0; i <= 80; i++) { const [x, z] = outline((i / 80) * TAU, 0.86); i ? s.lineTo(x, z) : s.moveTo(x, z); }
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.0016, bevelEnabled: false }); g.rotateX(Math.PI / 2); g.translate(0, PCBY, 0);
    const pcb = mesh(g, M.pcb); G.add(pcb); P.pcb = pcb;
    if (wordTex) { const sm = M.silk.clone(); sm.map = wordTex; const w = mesh(new THREE.PlaneGeometry(0.036, 0.0048), sm, false); w.rotation.x = -Math.PI / 2; w.position.set(0.0, PCBY + 0.0002, 0.03); G.add(w); }
    // traces
    for (let k = 0; k < 9; k++) { const tr = mesh(new THREE.BoxGeometry(0.0004, 0.00005, 0.02 + 0.002 * k), M.copper, false); tr.position.set(-0.016 + k * 0.004, PCBY + 0.0001, 0.012); G.add(tr); } }
  // image sensor (DIP package on the PCB, looking down through the lens) — chip window above the spot at z = 0.004
  const SPOT = V(0, 0, 0.004); P.SPOT = SPOT;
  { const chip = mesh(new RoundedBoxGeometry(0.0095, 0.0032, 0.0115, 2, 0.0004), M.chip); chip.position.set(0, PCBY - 0.0034, 0.004); G.add(chip); P.chip = chip;
    for (const s of [-1, 1]) for (let k = 0; k < 4; k++) { const pn = mesh(new THREE.BoxGeometry(0.0022, 0.0004, 0.0006), M.pin, false); pn.position.set(s * 0.0055, PCBY - 0.0024, 0.0004 + k * 0.0024); G.add(pn); } }
  // moulded lens: clear plastic plate with a bi-convex lens over the spot, and the light pipe from the LED
  { const plate = mesh(new RoundedBoxGeometry(0.016, 0.0012, 0.02, 2, 0.0004), M.lens, false); plate.position.set(0, 0.0036, 0.002); G.add(plate); P.plate = plate;
    const lens = mesh(new THREE.SphereGeometry(0.0024, 32, 16), M.lens, false); lens.scale.y = 0.42; lens.position.set(0, 0.0036, 0.004); G.add(lens); P.lens = lens;
    const pipe = tube([V(0, 0.0085, -0.012), V(0, 0.006, -0.008), V(0, 0.0022, -0.0028)], 0.0011, M.pipe, 24, 10); G.add(pipe); P.pipe = pipe;
    const led = mesh(new THREE.CylinderGeometry(0.0017, 0.0017, 0.004, 20), M.ledOff); led.position.set(0, 0.0094, -0.0135); led.rotation.x = 0.5; G.add(led); P.led = led; }
  // the palm-rest mark (house logo) and the USB cable out of the nose
  const mm = new THREE.MeshPhysicalMaterial({ map: markTex, transparent: true, roughness: 0.35, metalness: 0.2, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
  const mark = mesh(patchGeo(-0.0105, 0.0105, 0.017, 0.038, 0.0003, 20), mm, false); G.add(mark); P.mark = mark;
  const cablePts = [V(0, 0.012, -0.059), V(0, 0.011, -0.075), V(0.004, 0.004, -0.11), V(0.02, 0.002, -0.2), V(0.04, 0.002, -0.32)];
  P.cableCurve = new THREE.CatmullRomCurve3(cablePts); const cable = tube(P.cableCurve, 0.0018, M.cable, 120, 10); G.add(cable); P.cable = cable;
  const strain = mesh(new THREE.CylinderGeometry(0.0028, 0.0024, 0.01, 16), M.cable); strain.rotation.x = Math.PI / 2; strain.position.set(0, 0.012, -0.062); G.add(strain);
  detail(G, P, PCBY, WY, WZ);
  // layers for x-ray and the exploded view
  P.L = { shell: [], pcb: [], base: [], cable: [] };
  for (const c of G.children) { const m = c.material;
    const k = (c === P.outer || c === P.inner || c === P.mark || m === M.grip || m === M.seam) ? "shell" : (c === P.base || m === M.ptfe || c === P.lens || c === P.plate) ? "base" : (m === M.cable) ? "cable" : "pcb";
    P.L[k].push(c); c.userData.y0 = c.position.y; }
  P.meshes = (k) => { const out = []; for (const c of P.L[k]) c.traverse((o) => { if (o.isMesh || o.isInstancedMesh) out.push(o); }); return out; };
  P.explode = (k, dy = { shell: 0.034, pcb: 0.015, base: 0 }) => { for (const [n, arr] of Object.entries(P.L)) for (const c of arr) c.position.y = c.userData.y0 + (dy[n] || 0) * k; };
  G.userData.P = P; G.traverse((o) => { if (o.isMesh) o.frustumCulled = false; });
  return G;
}

// ---------------------------------------------------------------- the inside, in detail (real sizes)
export const SWC = new THREE.Plane(new THREE.Vector3(1, 0, 0), 10);   // section plane through the switch (off: 10)
const rnd = (() => { let s = 7; return () => ((s = (s * 16807) % 2147483647) / 2147483647); })();
const MD = {
  res: new THREE.MeshPhysicalMaterial({ color: 0x141416, roughness: 0.5 }), cap: new THREE.MeshPhysicalMaterial({ color: 0x9a7a52, roughness: 0.45 }),
  tin: new THREE.MeshPhysicalMaterial({ color: 0xd9dde0, metalness: 1, roughness: 0.22 }), gold: new THREE.MeshPhysicalMaterial({ color: 0xe8c068, metalness: 1, roughness: 0.25 }),
  swCase: new THREE.MeshPhysicalMaterial({ color: 0x15161a, roughness: 0.45, clearcoat: 0.3 }), swCav: new THREE.MeshStandardMaterial({ color: 0x26272c, roughness: 0.8, side: THREE.BackSide }),
  bronze: new THREE.MeshPhysicalMaterial({ color: 0xd49a5c, metalness: 1, roughness: 0.2 }), silver: new THREE.MeshPhysicalMaterial({ color: 0xe6eaee, metalness: 1, roughness: 0.12 }),
  hdr: new THREE.MeshPhysicalMaterial({ color: 0xeeeae0, roughness: 0.5 }), die: new THREE.MeshPhysicalMaterial({ color: 0x39405a, metalness: 0.7, roughness: 0.22, iridescence: 0.7, iridescenceIOR: 1.7 }),
  beam: new THREE.MeshBasicMaterial({ color: new THREE.Color(1, 0.25, 0.12).multiplyScalar(2), transparent: true, opacity: 0, toneMapped: false, depthWrite: false, blending: THREE.AdditiveBlending }),
};
H.cutaway(MD.swCase, 0xd8432c); MD.swCase.clippingPlanes = [SWC]; MD.swCav.clippingPlanes = [SWC];
export { MD };
/** the leaf spring's centre line in switch coordinates (z along the switch, y up): k 0 = resting on NC (up), 1 = snapped to NO */
export function leafPts(k) { const pts = []; for (let i = 0; i <= 28; i++) { const u = i / 28, z = -0.0046 + u * 0.0092;
  const y = 0.0024 + 0.0012 * Math.sin(Math.PI * u) * (1 - 2 * k) + (k ? -0.0011 : 0.0012) * u * u; pts.push(V(0, y, z)); } return pts; }
function buildSwitch(s) {
  const g = new THREE.Group(); const sh = (m) => { m.castShadow = m.receiveShadow = true; return m; };
  const body = sh(new THREE.Mesh(new RoundedBoxGeometry(0.0058, 0.0065, 0.0128, 2, 0.0004), MD.swCase)); body.position.y = 0.00325; g.add(body);
  const cav = new THREE.Mesh(new THREE.BoxGeometry(0.0046, 0.0052, 0.0114), MD.swCav); cav.position.y = 0.0033; g.add(cav);
  for (const z of [-0.0048, 0, 0.0048]) { const pn = sh(new THREE.Mesh(new THREE.BoxGeometry(0.0006, 0.0042, 0.0016), MD.tin)); pn.position.set(0, -0.0016, z); g.add(pn);
    const sj = new THREE.Mesh(new THREE.ConeGeometry(0.0011, 0.0008, 12), MD.tin); sj.position.set(0, -0.0021, z); sj.rotation.x = Math.PI; g.add(sj); }
  const post = sh(new THREE.Mesh(new THREE.BoxGeometry(0.0026, 0.0022, 0.0012), MD.silver)); post.position.set(0, 0.0011, -0.0048); g.add(post);
  const no = sh(new THREE.Mesh(new THREE.BoxGeometry(0.0026, 0.0006, 0.0014), MD.silver)); no.position.set(0, 0.0009, 0.0046); g.add(no);
  const nc = sh(new THREE.Mesh(new THREE.BoxGeometry(0.0026, 0.0006, 0.0014), MD.silver)); nc.position.set(0, 0.0049, 0.0046); g.add(nc);
  const pl = sh(new THREE.Mesh(new RoundedBoxGeometry(0.0022, 0.0022, 0.0022, 2, 0.0003), M.plunger)); pl.position.set(0, 0.0064, -0.0008); g.add(pl);
  const leaf = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(leafPts(0)), 40, 0.00013, 4, false), MD.bronze); leaf.scale.x = 9; g.add(leaf);
  const setLeaf = (k) => { leaf.geometry.dispose(); leaf.geometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(leafPts(k)), 40, 0.00013, 4, false); };
  return Object.assign(g, { userData: { pl, leaf, setLeaf, no, nc } });
}
export function ghostMat(base) { const m = new THREE.MeshStandardMaterial({ color: base.color ? base.color.clone() : new THREE.Color(0x222222), map: base.map || null, roughness: 0.3, transparent: true, depthWrite: false, side: THREE.FrontSide });
  if (base.clippingPlanes) m.clippingPlanes = base.clippingPlanes;
  m.userData.k = { value: 0 }; m.userData.g = { value: 1 };
  m.onBeforeCompile = (sh) => { sh.uniforms.uK = m.userData.k; sh.uniforms.uG = m.userData.g; sh.fragmentShader = "uniform float uK, uG;\n" + sh.fragmentShader.replace("#include <dithering_fragment>", `#include <dithering_fragment>
    { float f = pow(1.0 - abs(dot(normalize(normal), normalize(vViewPosition))), 2.0); vec3 gl = mix(gl_FragColor.rgb * 0.35, vec3(0.55, 0.8, 1.2), f);
      gl_FragColor.rgb = mix(gl_FragColor.rgb, gl, uK); gl_FragColor.a = mix(1.0, 0.04 + 0.7 * f, uK) * uG; }`); };
  return m; }
/** x-ray: k 0 = solid → 1 = fresnel glass; gone 0..1 fades the glass out completely */
export function ghost(meshes, k, gone = 0) { for (const o of meshes) { if (!o.userData.solid) { o.userData.solid = o.material; o.userData.gm = Array.isArray(o.material) ? o.material.map(ghostMat) : ghostMat(o.material); o.userData.cast0 = o.castShadow; }
  const on = k > 0.001 || gone > 0.001; o.material = on ? o.userData.gm : o.userData.solid;
  for (const g of [].concat(o.userData.gm)) { g.userData.k.value = Math.min(1, k); g.userData.g.value = 1 - Math.min(1, gone); }
  o.visible = gone < 0.999; } }

function detail(G, P, PCBY, WY, WZ) {
  const add = (geo, mat, x, y, z, cast = true) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = cast; m.receiveShadow = true; G.add(m); return m; };
  const TOP = PCBY;   // PCB top surface (the board spans PCBY-0.0016 .. PCBY)
  // image-sensor die in a window on the chip's underside: 30 × 30 photo-sites, 50 µm pitch (1.5 mm), facing the lens
  const CY = PCBY - 0.0034 - 0.0016;   // chip underside
  add(new THREE.BoxGeometry(0.0034, 0.0001, 0.0034), MD.gold, 0, CY - 0.00002, 0.004, false);
  P.die = add(new THREE.BoxGeometry(0.0021, 0.0001, 0.0021), MD.die, 0, CY - 0.00008, 0.004, false);
  const N = 30, PP = 0.00005; const pix = new THREE.InstancedMesh(new THREE.BoxGeometry(PP * 0.86, 0.00002, PP * 0.86), new THREE.MeshBasicMaterial({ toneMapped: false }), N * N);
  const mt = new THREE.Matrix4(), c = new THREE.Color(0.1, 0.1, 0.1);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { mt.makeTranslation((i - N / 2 + 0.5) * PP, CY - 0.00014, 0.004 + (j - N / 2 + 0.5) * PP); pix.setMatrixAt(j * N + i, mt); pix.setColorAt(j * N + i, c); }
  G.add(pix); P.pix = pix; P.PIXY = CY - 0.00014; P.PP = PP;
  for (let k = 0; k < 12; k++) for (const s of [-1, 1]) { const x = (k - 5.5) * 0.00014; add(new THREE.BoxGeometry(0.00008, 0.00002, 0.00008), MD.gold, x, CY - 0.0001, 0.004 + s * 0.00098, false); }
  // the sensor's leads soldered on top, the MCU, a crystal, passives, traces, screws, the cable header
  for (const s of [-1, 1]) for (let k = 0; k < 4; k++) add(new THREE.SphereGeometry(0.0005, 10, 6, 0, TAU, 0, Math.PI / 2), MD.tin, s * 0.0055, TOP, 0.0004 + k * 0.0024, false);
  const mcu = add(new RoundedBoxGeometry(0.005, 0.0009, 0.005, 2, 0.0002), M.chip, 0.013, TOP + 0.00045, -0.013); P.mcu = mcu;
  for (let k = 0; k < 8; k++) for (const [dx, dz, rx] of [[-1, 0, 0], [1, 0, 0], [0, -1, 1], [0, 1, 1]]) { const o = (k - 3.5) * 0.0005;
    add(new THREE.BoxGeometry(rx ? 0.0002 : 0.0005, 0.0001, rx ? 0.0005 : 0.0002), MD.tin, 0.013 + dx * 0.0027 + (rx ? o : 0), TOP + 0.00005, -0.013 + dz * 0.0027 + (rx ? 0 : o), false); }
  add(new RoundedBoxGeometry(0.0032, 0.0009, 0.0016, 2, 0.0003), MD.silver, 0.0135, TOP + 0.00045, -0.004);
  const parts = new THREE.Group(); G.add(parts);
  let n = 0; while (n < 46) { const x = (rnd() - 0.5) * 0.04, z = -0.024 + rnd() * 0.058;
    if (Math.hypot(x, z - 0.004) < 0.009 || Math.abs(x - 0.013) < 0.0045 && Math.abs(z + 0.013) < 0.0045 || x > -0.012 && x < 0.008 && z < -0.02 || Math.abs(Math.abs(x) - 0.0145) < 0.005 && z < -0.03) continue;
    const cap = rnd() < 0.4, rx = rnd() < 0.5, L = 0.0016, W = 0.0008;
    const b = new THREE.Mesh(new THREE.BoxGeometry(rx ? L * 0.6 : W, 0.00045, rx ? W : L * 0.6), cap ? MD.cap : MD.res); b.position.set(x, TOP + 0.00023, z); parts.add(b);
    for (const e of [-1, 1]) { const t = new THREE.Mesh(new THREE.BoxGeometry(rx ? L * 0.2 : W, 0.00047, rx ? W : L * 0.2), MD.tin); t.position.set(x + (rx ? e * L * 0.4 : 0), TOP + 0.00024, z + (rx ? 0 : e * L * 0.4)); parts.add(t); }
    n++; }
  P.parts = parts;
  const trM = new THREE.MeshPhysicalMaterial({ color: 0x1d7a46, roughness: 0.35, clearcoat: 0.8 });
  for (let k = 0; k < 30; k++) { const x0 = (rnd() - 0.5) * 0.036, z0 = -0.02 + rnd() * 0.05, x1 = x0 + (rnd() - 0.5) * 0.02, z1 = z0 + (rnd() - 0.5) * 0.02;
    add(new THREE.BoxGeometry(Math.abs(x1 - x0) + 0.0003, 0.00003, 0.0003), trM, (x0 + x1) / 2, TOP + 0.00002, z0, false);
    add(new THREE.BoxGeometry(0.0003, 0.00003, Math.abs(z1 - z0) + 0.0003), trM, x1, TOP + 0.00002, (z0 + z1) / 2, false); }
  for (const [x, z] of [[-0.011, 0.031], [0.011, 0.031], [0, -0.016]]) { const hd = add(new THREE.CylinderGeometry(0.0019, 0.0019, 0.0009, 24), MD.silver, x, TOP + 0.00045, z);
    add(new THREE.BoxGeometry(0.0024, 0.00012, 0.0004), M.chip, x, TOP + 0.00092, z, false); add(new THREE.BoxGeometry(0.0004, 0.00012, 0.0024), M.chip, x, TOP + 0.00092, z, false); void hd; }
  const hdr = add(new RoundedBoxGeometry(0.0072, 0.0035, 0.0028, 2, 0.0003), MD.hdr, 0, TOP + 0.00175, -0.051);
  void hdr; const wc = [0xd02a20, 0xf0f0f0, 0x2aa04a, 0x111111];
  for (let k = 0; k < 4; k++) { const x = (k - 1.5) * 0.0015; G.add(tube([V(x, TOP + 0.0028, -0.0524), V(x * 0.8, TOP + 0.004, -0.056), V(x * 0.3, 0.012, -0.059)], 0.00042, new THREE.MeshPhysicalMaterial({ color: wc[k], roughness: 0.4 }), 16, 6)); }
  // detailed microswitches under the buttons, each with the button's post above its plunger
  P.sw = [-1, 1].map((s) => { const g = buildSwitch(s); g.position.set(s * 0.0145, TOP, -0.041); G.add(g);
    const top = yOf(s * 0.0145, -0.0418) - 0.0019, post = new THREE.Mesh(new THREE.BoxGeometry(0.0026, top - TOP - 0.0075, 0.0026), M.inner.clone()); post.material.side = THREE.FrontSide;
    post.position.set(0, (top - TOP + 0.0075) / 2, -0.0008); g.add(post); g.userData.post = post; g.userData.post0 = post.position.y; return g; });
  // encoder beams (LED → each photo-sensor), lit while a slot lets the light through
  P.encBeam = P.encS.map((q) => { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.00022, 0.00022, 0.0044, 8), MD.beam.clone()); b.rotation.z = Math.PI / 2; b.position.set(0, q.position.y, q.position.z); P.enc.add(b); return b; });
  // encoder housing: a U-shaped holder around the disc edge
  for (const s of [-1, 1]) { const w = new THREE.Mesh(new RoundedBoxGeometry(0.0012, 0.0042, 0.0062, 2, 0.0003), MD.swCase); w.position.set(s * 0.003, 0.0062, 0); P.enc.add(w); }
}
