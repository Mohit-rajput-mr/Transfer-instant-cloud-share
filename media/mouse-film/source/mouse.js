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
  ptfe: new THREE.MeshStandardMaterial({ color: 0xe8e6e0, roughness: 0.35 }),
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
  { const plate = mesh(new RoundedBoxGeometry(0.016, 0.0016, 0.02, 2, 0.0005), M.lens, false); plate.position.set(0, 0.0045, 0.002); G.add(plate);
    const lens = mesh(new THREE.SphereGeometry(0.0032, 32, 16), M.lens, false); lens.scale.y = 0.45; lens.position.set(0, 0.0045, 0.004); G.add(lens); P.lens = lens;
    const pipe = tube([V(0, 0.0085, -0.012), V(0, 0.006, -0.008), V(0, 0.0022, -0.0028)], 0.0011, M.pipe, 24, 10); G.add(pipe); P.pipe = pipe;
    const led = mesh(new THREE.CylinderGeometry(0.0017, 0.0017, 0.004, 20), M.ledOff); led.position.set(0, 0.0094, -0.0135); led.rotation.x = 0.5; G.add(led); P.led = led; }
  // microswitches under the two buttons (6 × 6 × 6 mm bodies, red plungers), button levers above them
  P.sw = [-1, 1].map((s) => { const g = new THREE.Group(); g.position.set(s * 0.0145, PCBY + 0.0001, -0.041); G.add(g);
    const body = mesh(new RoundedBoxGeometry(0.0058, 0.0055, 0.0124, 2, 0.0004), M.sw); body.position.y = 0.00275; g.add(body);
    const pl = mesh(new THREE.BoxGeometry(0.0022, 0.0018, 0.0022), M.plunger); pl.position.y = 0.0062; g.add(pl); g.userData.pl = pl;
    const post = mesh(new THREE.BoxGeometry(0.003, yOf(s * 0.0145, -0.041) - PCBY - 0.0095, 0.003), M.inner.clone()); post.material.side = THREE.FrontSide; post.position.y = (yOf(s * 0.0145, -0.041) - PCBY + 0.007) / 2 + 0.0003; g.add(post);
    return g; });
  // the palm-rest mark (house logo) and the USB cable out of the nose
  const mm = new THREE.MeshPhysicalMaterial({ map: markTex, transparent: true, roughness: 0.35, metalness: 0.2, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
  const mark = mesh(patchGeo(-0.0105, 0.0105, 0.017, 0.038, 0.0003, 20), mm, false); G.add(mark); P.mark = mark;
  const cablePts = [V(0, 0.012, -0.059), V(0, 0.011, -0.075), V(0.004, 0.004, -0.11), V(0.02, 0.002, -0.2), V(0.04, 0.002, -0.32)];
  P.cableCurve = new THREE.CatmullRomCurve3(cablePts); const cable = tube(P.cableCurve, 0.0018, M.cable, 120, 10); G.add(cable); P.cable = cable;
  const strain = mesh(new THREE.CylinderGeometry(0.0028, 0.0024, 0.01, 16), M.cable); strain.rotation.x = Math.PI / 2; strain.position.set(0, 0.012, -0.062); G.add(strain);
  G.userData.P = P; G.traverse((o) => { if (o.isMesh) o.frustumCulled = false; });
  return G;
}
