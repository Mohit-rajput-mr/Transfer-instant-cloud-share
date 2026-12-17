// "Hide under the sea" — the world, built at real size (metres). One made-up attack submarine (our own design, no real boat copied):
// 100 m long, 10 m across, a 7-blade skewed propeller, main ballast tanks at both ends outside a steel pressure hull braced by ring
// frames, a reactor → steam → turbine → shaft plant, an electrolysis oxygen generator, a bow sonar sphere and a towed array.
// Sea: a wave surface seen from above and from below (Snell's window), depth-dependent light and colour, marine snow.
// Crew: Microsoft Rocketbox avatars (MIT). Everything else is built here.
import { THREE, H, RoundedBoxGeometry } from "./kit/hd.js";
import { mergeGeometries } from "./kit/lib/jsm/utils/BufferGeometryUtils.js";
const { V, clamp, lerp } = H; const PI = Math.PI;
export const scene = H.scene;
H.floor.visible = false; H.backdrop.visible = false;
H.cam.near = 0.05; H.cam.far = 4000; H.cam.updateProjectionMatrix();
H.r.shadowMap.enabled = false; H.key.castShadow = false;
let sd = 11; export const rnd = () => ((sd = (sd * 16807) % 2147483647) / 2147483647);
export const canvasTex = H.canvasTex;

// ================= materials =================
export const CUT = new THREE.Plane(V(0, 0, -1), 1e4);   // the cutaway plane (constant 0 = remove the half facing the camera, z > 0)
const clipM = (m, col = 0xc8452e) => { H.cutaway(m, col); m.clippingPlanes = [CUT]; return m; };
const tileTex = H.canvasTex(256, 256, (g, w) => { g.fillStyle = "#8a8a8a"; g.fillRect(0, 0, w, w); g.strokeStyle = "#3a3a3a"; g.lineWidth = 6; for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(i * w / 4, 0); g.lineTo(i * w / 4, w); g.stroke(); g.beginPath(); g.moveTo(0, i * w / 4); g.lineTo(w, i * w / 4); g.stroke(); } });
tileTex.colorSpace = THREE.NoColorSpace; tileTex.wrapS = tileTex.wrapT = THREE.RepeatWrapping; tileTex.repeat.set(13, 40);
export const MAT = {
  hull: clipM(new THREE.MeshStandardMaterial({ color: 0x1b1e22, roughness: 0.78, roughnessMap: tileTex, bumpMap: tileTex, bumpScale: 0.6, metalness: 0.0, transparent: true }), 0x2a2e34),
  steel: clipM(new THREE.MeshStandardMaterial({ color: 0x6d757e, roughness: 0.5, metalness: 0.7 })),
  frame: clipM(new THREE.MeshStandardMaterial({ color: 0xa9b2bb, roughness: 0.38, metalness: 0.85 })),
  deck: clipM(new THREE.MeshStandardMaterial({ color: 0x5d646c, roughness: 0.6, metalness: 0.4 }), 0x555c63),
  inner: new THREE.MeshStandardMaterial({ color: 0xd9dde0, roughness: 0.55, metalness: 0.05 }),
  dark: new THREE.MeshStandardMaterial({ color: 0x24282d, roughness: 0.6, metalness: 0.3 }),
  bronze: new THREE.MeshStandardMaterial({ color: 0xb08a4e, roughness: 0.3, metalness: 1, side: THREE.DoubleSide }),
  green: new THREE.MeshStandardMaterial({ color: 0x3f7a4c, roughness: 0.4, metalness: 0.3 }),
  yellow: new THREE.MeshStandardMaterial({ color: 0xe0b23a, roughness: 0.45, metalness: 0.2 }),
  pipe: new THREE.MeshStandardMaterial({ color: 0xc9ced3, roughness: 0.3, metalness: 0.9 }),
  red: new THREE.MeshStandardMaterial({ color: 0xc23b2b, roughness: 0.5, metalness: 0.2 }),
  rubber: new THREE.MeshStandardMaterial({ color: 0x15171a, roughness: 0.9 }),
  water: new THREE.MeshStandardMaterial({ color: 0x1677c4, emissive: 0x0a3d66, roughness: 0.15, transparent: true, opacity: 0.8, depthWrite: false, side: THREE.DoubleSide }),
  air: new THREE.MeshBasicMaterial({ color: 0xbfe9ff, transparent: true, opacity: 0.05, depthWrite: false, side: THREE.DoubleSide }),
};
MAT.water.clippingPlanes = [new THREE.Plane(V(0, -1, 0), 0)];   // per-frame: keep below the water level
/** x-ray edges: an additive fresnel glow that outlines a shape (the hull you can see through) */
export const ghost = (col = 0x5fd0ff, k = 1) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  uniforms: { uC: { value: new THREE.Color(col) }, uK: { value: k } },
  vertexShader: `varying vec3 vN; varying vec3 vV; void main(){ vec4 mv = modelViewMatrix * vec4(position,1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`,
  fragmentShader: `uniform vec3 uC; uniform float uK; varying vec3 vN; varying vec3 vV; void main(){ float f = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 2.2); gl_FragColor = vec4(uC * (0.06 + f * 0.9) * uK, 1.0); }` });

// ================= the submarine (local frame: bow +x, up +y, starboard +z) =================
export const SUB = new THREE.Group(); scene.add(SUB);
export const R = (x) => x >= 38 ? 5 * Math.sqrt(Math.max(0, 1 - ((x - 38) / 12) ** 2)) : x >= -14 ? 5 : (() => { const u = clamp((-14 - x) / 34); return 0.7 + 4.3 * (1 - u * u); })();
const lathe = (fx, x0, x1, n = 80, seg = 64) => { const pts = []; for (let i = 0; i <= n; i++) { const x = lerp(x0, x1, i / n); pts.push(new THREE.Vector2(Math.max(0.001, fx(x)), x)); } const g = new THREE.LatheGeometry(pts, seg); g.rotateZ(-PI / 2); return g; };
const hullG = lathe(R, -48.2, 50, 160, 72);
export const hull = new THREE.Mesh(hullG, MAT.hull); hull.renderOrder = 2; SUB.add(hull);
export const hullGhost = new THREE.Mesh(hullG, ghost(0x6fd6ff, 1)); hullGhost.renderOrder = 5; SUB.add(hullGhost);
// sail (fin) with fairwater planes, and the masts inside it
const sailShape = new THREE.Shape(); { const L = 10, Wd = 0.85; sailShape.moveTo(-L / 2, 0); for (let i = 0; i <= 24; i++) { const u = i / 24, x = lerp(-L / 2, L / 2, u), w = Wd * Math.pow(Math.sin(PI * Math.pow(1 - u, 0.6) * 0.999 + 0.001), 0.7) * (u < 0.15 ? Math.sqrt(u / 0.15) : 1); sailShape.lineTo(x, w); }
  for (let i = 24; i >= 0; i--) { const u = i / 24, x = lerp(-L / 2, L / 2, u), w = Wd * Math.pow(Math.sin(PI * Math.pow(1 - u, 0.6) * 0.999 + 0.001), 0.7) * (u < 0.15 ? Math.sqrt(u / 0.15) : 1); sailShape.lineTo(x, -w); } }
const sailG = new THREE.ExtrudeGeometry(sailShape, { depth: 6.6, bevelEnabled: true, bevelThickness: 0.35, bevelSize: 0.3, bevelSegments: 3, curveSegments: 4 }); sailG.rotateX(-PI / 2);
export const sail = new THREE.Mesh(sailG, MAT.hull); sail.position.set(24, 4.4, 0); sail.renderOrder = 2; SUB.add(sail);
export const sailGhost = new THREE.Mesh(sailG, ghost(0x6fd6ff, 0.8)); sailGhost.position.copy(sail.position); SUB.add(sailGhost);
const finShape = (span, root, tip) => { const s = new THREE.Shape(); s.moveTo(-root / 2, 0); s.lineTo(root / 2, 0); s.lineTo(tip / 2 - (root - tip) * 0.15, span); s.lineTo(-tip / 2 - (root - tip) * 0.45, span); s.closePath(); const g = new THREE.ExtrudeGeometry(s, { depth: 0.22, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.06, bevelSegments: 2 }); g.translate(0, 0, -0.11); return g; };
const fwG = finShape(3.1, 2.6, 1.5);
for (const sgn of [1, -1]) { const f = new THREE.Mesh(fwG, MAT.hull); f.rotation.x = sgn * PI / 2; f.position.set(25.2, 8.6, sgn * 0.7); SUB.add(f); }
// stern: cruciform rudders and planes
export const fins = []; const sternG = finShape(4.6, 5.2, 2.6);
for (let i = 0; i < 4; i++) { const f = new THREE.Mesh(sternG, MAT.hull); const g = new THREE.Group(); g.rotation.x = i * PI / 2; f.position.set(-41.5, R(-41.5) - 0.3, 0); g.add(f); SUB.add(g); fins.push(f); }
// the brand on the sail (the boat's own name)
const nameTex = H.canvasTex(512, 128, (g, w, h) => { g.clearRect(0, 0, w, h); g.fillStyle = "rgba(235,238,240,0.88)"; g.font = "800 92px D, Arial Black, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("ORBI", w / 2, h / 2 + 4); });
for (const sgn of [1, -1]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 0.8), new THREE.MeshStandardMaterial({ map: nameTex, transparent: true, roughness: 0.7, depthWrite: false })); p.position.set(23.2, 9.6, sgn * 0.93); p.rotation.y = sgn > 0 ? 0 : PI; SUB.add(p); }

// ---- propeller: 7 wide, skewed blades (slow + quiet) and, for the comparison, a small 3-blade fast one
function blade(R0, R1, chord, skew, pitch, thick = 0.06) {
  const nr = 14, nc = 8, pos = [], idx = [];
  for (let side = 0; side < 2; side++) for (let i = 0; i <= nr; i++) { const s = i / nr, r = lerp(R0, R1, s), c = chord * (0.55 + 0.75 * Math.sin(PI * Math.min(1, s * 0.92 + 0.08)) ** 0.8) * (1 - 0.85 * s ** 6), th0 = skew * s * s;
      for (let j = 0; j <= nc; j++) { const u = j / nc - 0.5, th = th0 + (u * c) / r, ax = -u * c * Math.sin(pitch) + (side ? thick : -thick) * (1 - (2 * u) ** 2) * (1 - s * 0.8); pos.push(ax, r * Math.cos(th), r * Math.sin(th)); } }
  const row = nc + 1, sideN = (nr + 1) * row;
  for (let side = 0; side < 2; side++) for (let i = 0; i < nr; i++) for (let j = 0; j < nc; j++) { const a = side * sideN + i * row + j, b = a + row; if (side) idx.push(a, a + 1, b, b, a + 1, b + 1); else idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
export const PROP = new THREE.Group(); PROP.position.set(-48.8, 0, 0); SUB.add(PROP);
{ const bl = blade(0.55, 3.3, 1.45, 0.85, 0.6); const parts = []; for (let i = 0; i < 7; i++) { const g = bl.clone(); g.rotateX((i / 7) * 2 * PI); parts.push(g); } PROP.add(new THREE.Mesh(mergeGeometries(parts), MAT.bronze));
  const hub = new THREE.Mesh(new THREE.SphereGeometry(0.62, 24, 12, 0, 2 * PI, 0, PI / 2), MAT.bronze); hub.rotation.z = PI / 2; hub.scale.set(1, 1.7, 1); PROP.add(hub);
  const hub2 = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.7, 0.9, 24), MAT.bronze); hub2.rotation.z = PI / 2; hub2.position.x = 0.45; PROP.add(hub2); }
export const FASTPROP = new THREE.Group(); FASTPROP.position.copy(PROP.position); FASTPROP.visible = false; SUB.add(FASTPROP);
{ const bl = blade(0.4, 1.7, 0.42, 0.05, 0.95, 0.04); const parts = []; for (let i = 0; i < 3; i++) { const g = bl.clone(); g.rotateX((i / 3) * 2 * PI); parts.push(g); } FASTPROP.add(new THREE.Mesh(mergeGeometries(parts), new THREE.MeshStandardMaterial({ color: 0xc8c8c8, metalness: 1, roughness: 0.3, side: THREE.DoubleSide })));
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.6, 1.0, 20), MAT.pipe); hub.rotation.z = PI / 2; FASTPROP.add(hub); }

// ---- inside the outer hull (seen in x-ray): ballast tanks, air flasks, the pressure hull and its rings
export const IN = new THREE.Group(); SUB.add(IN);   // everything you only see in x-ray / cutaway
export const PH = { x0: -25, x1: 31, ro: 4.3, ri: 3.95 };
const phProfile = [new THREE.Vector2(PH.ri, PH.x0), new THREE.Vector2(PH.ro, PH.x0), new THREE.Vector2(PH.ro, PH.x1), new THREE.Vector2(PH.ri, PH.x1), new THREE.Vector2(PH.ri, PH.x0)];
const phG = new THREE.LatheGeometry(phProfile, 72); phG.rotateZ(-PI / 2);
export const pHull = new THREE.Mesh(phG, MAT.steel); IN.add(pHull);
{ const rings = []; for (let x = PH.x0 + 1.0; x < PH.x1 - 0.5; x += 1.6) { const g = new THREE.LatheGeometry([new THREE.Vector2(3.55, x - 0.12), new THREE.Vector2(PH.ri + 0.01, x - 0.12), new THREE.Vector2(PH.ri + 0.01, x + 0.12), new THREE.Vector2(3.55, x + 0.12), new THREE.Vector2(3.55, x - 0.12)], 64); g.rotateZ(-PI / 2); rings.push(g); }
  IN.add(new THREE.Mesh(mergeGeometries(rings), MAT.frame));
  for (const x of [PH.x0, PH.x1]) { const d = new THREE.Mesh(new THREE.SphereGeometry(PH.ro, 48, 16, 0, 2 * PI, 0, 0.62), MAT.steel); d.rotation.z = x > 0 ? -PI / 2 : PI / 2; d.position.x = x - (x > 0 ? 1 : -1) * PH.ro * Math.cos(0.62); IN.add(d); } }
export const phGhost = new THREE.Mesh(phG, ghost(0xffb35a, 0.9)); IN.add(phGhost);
// main ballast tanks: the space between the pressure hull ends and the outer hull, fore and aft (free-flooding: open at the bottom)
export const TANKS = [];
function tank(x0, x1, name) {
  const inset = (x) => Math.max(0.05, R(x) - 0.25);
  const vol = lathe(inset, x0, x1, 40, 48);
  const water = new THREE.Mesh(vol, MAT.water.clone()); water.material.clippingPlanes = [new THREE.Plane(V(0, -1, 0), 0), CUT]; water.renderOrder = 3;
  const air = new THREE.Mesh(vol, MAT.air.clone()); air.material.clippingPlanes = [CUT]; air.renderOrder = 3;
  const edge = new THREE.Mesh(vol, ghost(0x7fe3ff, 0.55)); edge.renderOrder = 4;
  IN.add(water, air, edge);
  // flood holes along the bottom, vents on top
  const holes = [], vents = [];
  for (let x = x0 + 0.8; x < x1 - 0.6; x += 1.1) for (const s of [-1, 1]) { const r = R(x), a = PI + s * 0.35; const h = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.05, 0.28), MAT.rubber); h.position.set(x, r * Math.cos(a) * 0.995, r * Math.sin(a) * 0.995 * -1); h.rotation.x = -s * 0.35; SUB.add(h); holes.push(h); }
  for (const f of [0.3, 0.55, 0.8]) { const x = lerp(x0, x1, f), r = R(x); const v = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.12, 16), MAT.dark); v.position.set(x, r - 0.02, 0); SUB.add(v); vents.push(V(x, r, 0)); }
  const T = { name, x0, x1, water, air, edge, holes, vents, level: 1 }; TANKS.push(T); return T;
}
export const MBT_F = tank(31.4, 40.8, "fore"), MBT_A = tank(-33.5, -25.4, "aft");
/** the water level in a tank: 0 = empty (all air), 1 = full; sets the clip plane in the world frame (the sub may pitch) */
export function tankLevel(T, k) {
  T.level = k; const top = R((T.x0 + T.x1) / 2) - 0.25; const ly = lerp(-top, top, k);
  SUB.updateMatrixWorld(true); const n = V(0, -1, 0).applyQuaternion(SUB.quaternion), p = SUB.localToWorld(V((T.x0 + T.x1) / 2, ly, 0));
  T.water.material.clippingPlanes[0].setFromNormalAndCoplanarPoint(n, p); T.water.visible = k > 0.01; T.air.visible = k < 0.99;
}
// high-pressure air flasks (green bottles) in the fore tank, with a pipe up to the tank top
export const FLASKS = new THREE.Group(); IN.add(FLASKS);
for (const [z, y] of [[-1.3, -2.6], [1.3, -2.6], [0, -3.2]]) { const b = new THREE.Mesh(new THREE.CapsuleGeometry(0.42, 3.6, 6, 16), MAT.green); b.rotation.z = PI / 2; b.position.set(35.6, y, z); FLASKS.add(b); }
{ const p = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(37.8, -2.6, 0), V(38.4, -1, 0), V(38.4, 2.8, 0), V(37, 4.2, 0)]), 20, 0.09, 8), MAT.pipe); FLASKS.add(p); }
// trim tanks inside the pressure hull, fore and aft
export const TRIM = [];
for (const x of [28.6, -22.6]) { const g = new THREE.Group(); g.position.set(x, -2.9, 0); IN.add(g);
  const shell = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.2, 3.6), new THREE.MeshBasicMaterial({ color: 0x9fe8ff, transparent: true, opacity: 0.12, depthWrite: false })); g.add(shell);
  const e = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(2.6, 1.2, 3.6)), new THREE.LineBasicMaterial({ color: 0x9fe8ff })); g.add(e);
  const w = new THREE.Mesh(new THREE.BoxGeometry(2.5, 1.1, 3.5), new THREE.MeshStandardMaterial({ color: 0x2a9be0, transparent: true, opacity: 0.85, roughness: 0.2 })); w.geometry.translate(0, 0.55, 0); w.position.y = -0.55; g.add(w);
  TRIM.push({ g, w }); }
export function trimLevel(i, k) { const w = TRIM[i].w; w.scale.y = Math.max(0.02, k); }

// ---- decks and compartments inside the pressure hull
const deckW = (y) => 2 * Math.sqrt(PH.ri * PH.ri - y * y) - 0.1;
export const DECKS = [];
for (const y of [-1.6, 1.1]) { const d = new THREE.Mesh(new THREE.BoxGeometry(PH.x1 - PH.x0 - 1.2, 0.16, deckW(y)), MAT.deck); d.position.set((PH.x0 + PH.x1) / 2, y, 0); IN.add(d); DECKS.push(d); }
// bulkheads between compartments (cut by the same plane)
for (const x of [-11, 0.5, 9]) { const b = new THREE.Mesh(new THREE.CylinderGeometry(PH.ri, PH.ri, 0.14, 48), MAT.deck); b.rotation.z = PI / 2; b.position.x = x; IN.add(b); }
const box = (w, h, d, mat, x, y, z, parent = IN) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); parent.add(m); return m; };
const rbox = (w, h, d, r, mat, x, y, z, parent = IN) => { const m = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 3, r), mat); m.position.set(x, y, z); parent.add(m); return m; };
const cyl = (r0, r1, h, mat, seg = 24) => new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, h, seg), mat);
const tube = (pts, r, mat, parent = IN) => { const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 48, r, 10), mat); parent.add(m); return m; };

// reactor compartment (x -11 … 0.5): vessel, glowing core, steam generator, shield tank
export const RX = {};
{ RX.g = new THREE.Group(); RX.g.position.set(-5.5, 0, -0.2); IN.add(RX.g);
  RX.vessel = cyl(1.25, 1.25, 4.4, new THREE.MeshStandardMaterial({ color: 0x9aa2aa, metalness: 0.9, roughness: 0.35, transparent: true, opacity: 0.35, depthWrite: false }), 40); RX.vessel.position.y = -0.5; RX.g.add(RX.vessel);
  RX.core = cyl(0.78, 0.78, 2.2, new THREE.MeshBasicMaterial({ color: new THREE.Color(0x4fb6ff).multiplyScalar(2.2), toneMapped: false }), 32); RX.core.position.y = -1.0; RX.g.add(RX.core);
  RX.rods = new THREE.Group(); RX.g.add(RX.rods); for (let i = 0; i < 12; i++) { const a = i / 12 * 2 * PI, r = 0.5; const rd = cyl(0.05, 0.05, 2.6, MAT.dark, 8); rd.position.set(Math.cos(a) * r, 0.6, Math.sin(a) * r); RX.rods.add(rd); }
  const shield = new THREE.Mesh(new THREE.CylinderGeometry(1.75, 1.75, 5.2, 40, 1, true), new THREE.MeshStandardMaterial({ color: 0xe0b23a, roughness: 0.5, transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide })); shield.position.y = -0.4; RX.g.add(shield);
  RX.sg = cyl(0.8, 0.8, 5.6, MAT.pipe, 32); RX.sg.position.set(3.0, 0.2, -1.4); RX.g.add(RX.sg);
  const loop = tube([V(0, 1.2, 0), V(0.6, 2.2, -0.4), V(2.2, 2.4, -1.2), V(3.0, 2.0, -1.4)], 0.18, MAT.red, RX.g);
  const back = tube([V(3.0, -2.0, -1.4), V(2.2, -2.6, -1.0), V(0.6, -2.6, -0.3), V(0, -2.5, 0)], 0.18, new THREE.MeshStandardMaterial({ color: 0x3f82c8, roughness: 0.4, metalness: 0.3 }), RX.g); }
// engine room (x -25 … -11): two turbines, reduction gear, condenser, the shaft out through the stern to the propeller
export const ENG = { turbines: [] };
{ for (const [x, z] of [[-15.4, -1.3], [-15.4, 1.3]]) { const g = new THREE.Group(); g.position.set(x, 0.1, z); IN.add(g);
    const casing = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.75, 3.4, 32, 1, true), new THREE.MeshStandardMaterial({ color: 0x8c949c, metalness: 0.9, roughness: 0.35, transparent: true, opacity: 0.3, depthWrite: false, side: THREE.DoubleSide })); casing.rotation.z = PI / 2; g.add(casing);
    const rotor = new THREE.Group(); g.add(rotor); const disks = [];
    for (let i = 0; i < 7; i++) { const r = lerp(0.85, 0.62, i / 6); for (let k = 0; k < 18; k++) { const bl = new THREE.BoxGeometry(0.05, r - 0.25, 0.12); bl.translate(0, 0.25 + (r - 0.25) / 2, 0); bl.rotateY(0.6); bl.rotateX((k / 18) * 2 * PI); bl.translate(lerp(1.4, -1.4, i / 6), 0, 0); disks.push(bl); } }
    rotor.add(new THREE.Mesh(mergeGeometries(disks), MAT.pipe)); const sh = cyl(0.18, 0.18, 3.8, MAT.dark, 16); sh.rotation.z = PI / 2; rotor.add(sh);
    ENG.turbines.push({ g, rotor }); }
  ENG.gear = rbox(2.4, 2.4, 3.6, 0.2, MAT.yellow, -18.6, -0.1, 0);
  ENG.mounts = []; for (const [x, z] of [[-19.4, -1.3], [-17.8, -1.3], [-19.4, 1.3], [-17.8, 1.3], [-16.6, -1.3], [-14.2, -1.3], [-16.6, 1.3], [-14.2, 1.3]]) { const m = rbox(0.55, 0.32, 0.55, 0.08, MAT.rubber, x, x > -17 ? -0.95 : -1.43, z); ENG.mounts.push(m); }
  ENG.cond = rbox(3.6, 1.4, 3.2, 0.25, MAT.dark, -15.4, -2.45, 0);
  ENG.shaft = cyl(0.28, 0.28, 29.0, MAT.pipe, 20); ENG.shaft.rotation.z = PI / 2; ENG.shaft.position.set(-34.4, 0, 0); IN.add(ENG.shaft);
  ENG.steamA = tube([V(-2.5, 2.2, -1.6), V(-7, 2.8, -1.6), V(-11.5, 2.6, -1.4), V(-13.4, 1.0, -1.3)], 0.16, MAT.pipe);
  ENG.steamB = tube([V(-2.5, 2.2, -1.6), V(-7, 3.0, 0), V(-11.5, 2.6, 1.3), V(-13.4, 1.0, 1.3)], 0.16, MAT.pipe); }
export const STEAM_PATH = [new THREE.CatmullRomCurve3([V(-2.5, 2.2, -1.6), V(-7, 2.8, -1.6), V(-11.5, 2.6, -1.4), V(-13.4, 1.0, -1.3), V(-17, 0.1, -1.3)]), new THREE.CatmullRomCurve3([V(-2.5, 2.2, -1.6), V(-7, 3.0, 0), V(-11.5, 2.6, 1.3), V(-13.4, 1.0, 1.3), V(-17, 0.1, 1.3)])];
// life support (x 0.5 … 9, lower deck): the oxygen generator (electrolysis cell you can see into) + CO2 scrubber + the hydrogen line overboard
export const O2 = {};
{ O2.g = new THREE.Group(); O2.g.position.set(4.2, -1.52, -1.6); IN.add(O2.g);
  rbox(2.6, 2.3, 0.6, 0.08, new THREE.MeshStandardMaterial({ color: 0x8d969e, roughness: 0.5, metalness: 0.3 }), 0, 1.15, -0.5, O2.g);
  O2.cell = new THREE.Mesh(new THREE.BoxGeometry(1.7, 1.2, 0.55), new THREE.MeshStandardMaterial({ color: 0xbfe6ff, transparent: true, opacity: 0.28, roughness: 0.05, depthWrite: false })); O2.cell.position.set(0, 1.25, 0.45); O2.g.add(O2.cell);
  O2.wat = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.95, 0.46), new THREE.MeshStandardMaterial({ color: 0x4aa8e0, transparent: true, opacity: 0.45, roughness: 0.1, depthWrite: false })); O2.wat.position.set(0, 1.13, 0.45); O2.g.add(O2.wat);
  O2.elA = box(0.08, 1.0, 0.36, new THREE.MeshStandardMaterial({ color: 0x8a96a0, metalness: 1, roughness: 0.3 }), -0.45, 1.2, 0.45, O2.g);   // − (hydrogen)
  O2.elB = box(0.08, 1.0, 0.36, new THREE.MeshStandardMaterial({ color: 0xd5a24a, metalness: 1, roughness: 0.3 }), 0.45, 1.2, 0.45, O2.g);    // + (oxygen)
  O2.h2 = tube([V(-0.45, 1.95, 0.45), V(-0.45, 2.6, 0.3), V(-1.2, 3.6, 0.0), V(-2.0, 5.0, -0.6), V(-2.4, 5.5, -0.9)], 0.06, MAT.pipe, O2.g);
  O2.o2 = tube([V(0.45, 1.95, 0.45), V(0.6, 2.4, 0.3), V(1.6, 2.6, 0.6)], 0.06, MAT.pipe, O2.g);
  O2.scrub = rbox(1.4, 2.0, 1.0, 0.08, MAT.inner, 2.6, 1.0, -0.2, O2.g);
  O2.panel = H.canvasTex(512, 256, (g, w, h) => { g.fillStyle = "#11161c"; g.fillRect(0, 0, w, h); g.fillStyle = "#3dff8c"; g.font = "700 40px M, monospace"; g.fillText("O₂ GENERATOR", 28, 62); g.fillStyle = "#cfe3f0"; g.font = "600 30px M, monospace"; g.fillText("H₂ → OVERBOARD", 28, 120); g.fillText("O₂ → SHIP AIR", 28, 166); g.fillStyle = "#7f8b96"; g.font = "600 24px M, monospace"; g.fillText("orbi.films · deck 2", 28, 226); });
  const pn = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.45), new THREE.MeshBasicMaterial({ map: O2.panel, toneMapped: false })); pn.position.set(0.85, 2.0, 0.41); O2.g.add(pn); }
// galley / mess (x 9 … 15, lower deck): table, bench, a mug (brand), food stores
export const MESS = {};
{ MESS.g = new THREE.Group(); MESS.g.position.set(12.2, -1.52, -0.6); IN.add(MESS.g);
  rbox(2.4, 0.06, 0.9, 0.02, new THREE.MeshStandardMaterial({ color: 0x8c6a4a, roughness: 0.5 }), 0, 0.76, 0, MESS.g); box(0.1, 0.74, 0.1, MAT.dark, 0, 0.37, 0, MESS.g);
  rbox(2.4, 0.08, 0.4, 0.03, MAT.red, 0, 0.45, -0.75, MESS.g);
  const mugTex = H.canvasTex(256, 128, (g, w, h) => { g.fillStyle = "#f4f4f2"; g.fillRect(0, 0, w, h); g.fillStyle = "#0b0d10"; g.font = "800 46px D, Arial Black"; g.textAlign = "center"; g.fillText("orbi", w * 0.3, h * 0.62); });
  MESS.mug = cyl(0.045, 0.042, 0.1, new THREE.MeshStandardMaterial({ map: mugTex, roughness: 0.3 }), 24); MESS.mug.position.set(0.35, 0.84, 0.15); MESS.mug.rotation.y = -1.0; MESS.g.add(MESS.mug);
  for (let i = 0; i < 5; i++) for (let j = 0; j < 4; j++) { const c = cyl(0.05, 0.05, 0.12, new THREE.MeshStandardMaterial({ color: [0xc0392b, 0xe0b23a, 0x2e86c1, 0x27ae60][j], roughness: 0.4, metalness: 0.5 }), 14); c.position.set(1.6 + i * 0.12, 0.3 + j * 0.3, -1.2); MESS.g.add(c); }
  for (let j = 0; j < 4; j++) box(0.75, 0.03, 0.4, MAT.inner, 1.84, 0.23 + j * 0.3, -1.2, MESS.g); }
// control room (x 15 … 24, upper deck) with the mast well; sonar room (x 24 … 30.5, upper deck)
export const SON = {};
{ for (let i = 0; i < 4; i++) rbox(1.1, 1.3, 0.7, 0.06, MAT.dark, 16.5 + i * 1.5, 1.85, -2.9);
  SON.g = new THREE.Group(); SON.g.position.set(27.2, 1.18, -2.3); IN.add(SON.g);
  rbox(2.2, 0.08, 0.8, 0.03, MAT.dark, 0, 0.74, 0.1, SON.g); box(2.2, 0.74, 0.1, MAT.dark, 0, 0.37, -0.25, SON.g);
  SON.scr = H.canvasTex(512, 384, () => {}); SON.screen = new THREE.Mesh(new THREE.PlaneGeometry(1.25, 0.94), new THREE.MeshBasicMaterial({ map: SON.scr, toneMapped: false })); SON.screen.position.set(0, 1.35, -0.08); SON.screen.rotation.x = -0.12; SON.g.add(SON.screen);
  rbox(1.4, 1.1, 0.12, 0.04, MAT.dark, 0, 1.35, -0.15, SON.g);
  SON.chair = new THREE.Group(); SON.chair.position.set(0, 0, 0.95); SON.g.add(SON.chair); rbox(0.5, 0.08, 0.5, 0.03, MAT.rubber, 0, 0.47, 0, SON.chair); rbox(0.5, 0.6, 0.07, 0.03, MAT.rubber, 0, 0.8, 0.26, SON.chair); box(0.06, 0.45, 0.06, MAT.pipe, 0, 0.23, 0, SON.chair); }
/** the sonar waterfall: time runs down, bearing across; a bright trace where a ship is heard */
export function drawSonar(t, bearing, k) {
  const g = SON.scr.userData.g, w = 512, h = 384; g.fillStyle = "#04110a"; g.fillRect(0, 0, w, h);
  let s = 5; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let y = 40; y < h - 10; y += 4) for (let x = 10; x < w - 10; x += 4) { const n = r(); const b = Math.exp(-(((x - (bearing + (y - 40) * 0.08) * 1.0)) ** 2) / 90) * k; const v = Math.min(1, n * 0.35 + b * (0.7 + 0.3 * r())); g.fillStyle = `rgba(80,255,140,${v * 0.9})`; g.fillRect(x, y, 3, 3); }
  g.fillStyle = "#3dff8c"; g.font = "700 22px M, monospace"; g.fillText("PASSIVE · BOW SPHERE", 12, 26); g.fillStyle = "#6f8f7c"; g.font = "600 18px M, monospace"; g.fillText("orbi.films", w - 118, 26);
  SON.scr.needsUpdate = true;
}
// bow sonar sphere: hundreds of hydrophones on a sphere in the nose (free-flooding, ahead of the pressure hull)
export const SPH = {};
{ SPH.g = new THREE.Group(); SPH.g.position.set(45.2, 0, 0); IN.add(SPH.g); const pos = []; const N = 520;
  for (let i = 0; i < N; i++) { const y = 1 - (i + 0.5) / N * 2, rr = Math.sqrt(1 - y * y), a = i * 2.39996; pos.push(Math.cos(a) * rr * 3.1, y * 3.1, Math.sin(a) * rr * 3.1); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(new Float32Array(N * 3).fill(0.3), 3));
  SPH.pts = new THREE.Points(g, new THREE.PointsMaterial({ size: 0.17, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); SPH.g.add(SPH.pts);
  SPH.shell = new THREE.Mesh(new THREE.SphereGeometry(3.1, 32, 20), ghost(0x3dff8c, 0.6)); SPH.g.add(SPH.shell); SPH.N = N; SPH.base = pos; }
/** light the hydrophones that face a sound arriving from direction d (sub-local), strength k */
export function sphereHear(d, k, t) { const c = SPH.pts.geometry.attributes.color; const n = d.clone().normalize();
  for (let i = 0; i < SPH.N; i++) { const p = V(SPH.base[i * 3], SPH.base[i * 3 + 1], SPH.base[i * 3 + 2]).multiplyScalar(1 / 3.1); const f = Math.max(0, p.dot(n)) ** 6 * k * (0.75 + 0.25 * Math.sin(t * 30 + i)); c.setXYZ(i, 0.15 + f * 0.6, 0.35 + f * 2.2, 0.2 + f * 0.9); } c.needsUpdate = true; }
// towed array: a long cable streamed from the top rudder, hydrophones near its end
export const TOW = {};
{ TOW.n = 60; const g = new THREE.BufferGeometry(); TOW.pos = new Float32Array(TOW.n * 3); g.setAttribute("position", new THREE.BufferAttribute(TOW.pos, 3));
  TOW.line = new THREE.Line(g, new THREE.LineBasicMaterial({ color: 0x9fb4c2 })); SUB.add(TOW.line);
  TOW.hp = new THREE.Points(g, new THREE.PointsMaterial({ size: 0.35, color: 0x3dff8c, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); SUB.add(TOW.hp); }
/** stream the array out: k 0..1 of its length (up to 600 m behind) */
export function towOut(k, t) { const Lm = 600 * k; for (let i = 0; i < TOW.n; i++) { const s = i / (TOW.n - 1), x = -44 - s * Lm, y = 5.4 - Math.min(1, s * 8) * 4 - s * 6 + Math.sin(t * 0.4 + s * 6) * 0.4 * s; TOW.pos.set([x, y, Math.sin(t * 0.3 + s * 4) * 1.5 * s], i * 3); } TOW.line.geometry.attributes.position.needsUpdate = true; TOW.line.visible = TOW.hp.visible = k > 0.002; TOW.line.geometry.computeBoundingSphere(); }
// masts in the sail: the camera mast (photonics) rises through the top of the sail
export const MAST = new THREE.Group(); MAST.position.set(22.8, 4.4, 0); SUB.add(MAST);
{ const m = cyl(0.22, 0.22, 9, MAT.dark, 20); m.position.y = 4.5; MAST.add(m); const head = new THREE.Mesh(new THREE.CapsuleGeometry(0.34, 0.9, 6, 16), MAT.dark); head.position.y = 9.4; MAST.add(head);
  const lens = new THREE.Mesh(new THREE.CircleGeometry(0.17, 20), new THREE.MeshPhysicalMaterial({ color: 0x0b2a4a, roughness: 0.02, metalness: 0.5, clearcoat: 1 })); lens.position.set(0.345, 9.55, 0); lens.rotation.y = PI / 2; MAST.add(lens); }
export function mastUp(k) { MAST.position.y = 4.4 + lerp(-2.2, 6.8, k) - 0; MAST.visible = k > 0.001; }
// pressure "squeeze" arrows around the hull and a 1 m × 1 m patch on it
export const ARROWS = new THREE.Group(); SUB.add(ARROWS);
{ const shaft = new THREE.CylinderGeometry(0.11, 0.11, 1.6, 8); shaft.translate(0, 1.8, 0); const head = new THREE.ConeGeometry(0.32, 0.7, 12); head.rotateX(PI); head.translate(0, 0.65, 0); const ag = mergeGeometries([shaft, head]);
  const am = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xff5a3c).multiplyScalar(1.6), toneMapped: false, transparent: true });
  for (let x = -30; x <= 38; x += 4) for (let i = 0; i < 8; i++) { const a = (i / 8) * 2 * PI + (x / 4 % 2) * 0.39; const r = R(x); const m = new THREE.Mesh(ag, am); m.position.set(x, Math.cos(a) * r, Math.sin(a) * r); m.rotation.x = a; m.userData.a = a; m.userData.r = r; ARROWS.add(m); } ARROWS.userData.mat = am; }
export const PATCH = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffd23a).multiplyScalar(1.4), toneMapped: false, transparent: true, opacity: 0.7, side: THREE.DoubleSide, depthWrite: false }));
PATCH.position.set(8, 3.4, 3.62); PATCH.lookAt(SUB.localToWorld(V(8, 3.4 * 2, 3.62 * 2))); SUB.add(PATCH);
{ const e = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.PlaneGeometry(1, 1)), new THREE.LineBasicMaterial({ color: 0xffd23a })); PATCH.add(e); }

// ================= the sea =================
export const SEA = { depthOf: (y) => Math.max(0, -y) };
const WAVE = `float wv(vec2 p, float t){ return 0.55*sin(dot(p, vec2(0.021, 0.013))*6.2832 + t*0.9) + 0.35*sin(dot(p, vec2(-0.017, 0.031))*6.2832 + t*1.25) + 0.18*sin(dot(p, vec2(0.061, -0.043))*6.2832 + t*2.1) + 0.09*sin(dot(p, vec2(-0.11, -0.083))*6.2832 + t*3.3); }`;
export function waveH(x, z, t) { const f = (a, b, w, s, A) => A * Math.sin((x * a + z * b) * 2 * PI + t * w + s); return f(0.021, 0.013, 0.9, 0, 0.55) + f(-0.017, 0.031, 1.25, 0, 0.35) + f(0.061, -0.043, 2.1, 0, 0.18) + f(-0.11, -0.083, 3.3, 0, 0.09); }
export const SURF = new THREE.Mesh(new THREE.PlaneGeometry(2400, 2400, 240, 240).rotateX(-PI / 2), new THREE.ShaderMaterial({ side: THREE.DoubleSide,
  uniforms: { uT: { value: 0 }, uSun: { value: V(0.35, 0.8, -0.48).normalize() }, uCam: { value: V() }, uDeep: { value: new THREE.Color(0x041c2e) }, uSky: { value: new THREE.Color(0x5f8fbd) }, uUnder: { value: new THREE.Color(0x0b5a74) }, uFogA: { value: 0.00025 }, uFogU: { value: 0.006 } },
  vertexShader: `uniform float uT; varying vec3 vW; varying vec3 vN; ${WAVE}
    void main(){ vec3 p = (modelMatrix * vec4(position,1.0)).xyz; float e = 0.6; float h = wv(p.xz, uT); float hx = wv(p.xz + vec2(e,0.0), uT), hz = wv(p.xz + vec2(0.0,e), uT);
      p.y += h; vN = normalize(vec3(-(hx-h)/e, 1.0, -(hz-h)/e)); vW = p; gl_Position = projectionMatrix * viewMatrix * vec4(p,1.0); }`,
  fragmentShader: `uniform vec3 uSun, uCam, uDeep, uSky, uUnder; uniform float uFogA, uFogU, uT; varying vec3 vW; varying vec3 vN;
    void main(){ vec3 v = normalize(uCam - vW); vec3 n = normalize(vN); float d = length(uCam - vW); vec3 c;
      if (uCam.y > 0.0) { float fr = 0.03 + 0.97 * pow(1.0 - max(dot(n, v), 0.0), 5.0); vec3 rf = reflect(-v, n); float sp = pow(max(dot(rf, uSun), 0.0), 260.0) * 6.0;
        c = mix(uDeep + vec3(0.0,0.05,0.06) * max(0.0, n.x), uSky, fr) + vec3(1.0,0.95,0.85) * sp; float fg = 1.0 - exp(-d * uFogA); c = mix(c, vec3(0.62,0.74,0.84), fg); }
      else { vec3 vu = -v; float cosA = vu.y; float win = smoothstep(0.62, 0.70, cosA); float rip = 0.5 + 0.5 * sin(vW.x * 0.9 + n.x * 30.0 + uT * 1.3) * sin(vW.z * 0.8 + n.z * 30.0 - uT);
        c = mix(uUnder * 0.85, vec3(0.62,0.86,0.95) * (0.85 + 0.3 * rip), win) + vec3(1.0,0.97,0.9) * pow(max(dot(refract(vu, -n, 1.33), uSun), 0.0), 40.0) * win * 2.0;
        float fg = 1.0 - exp(-pow(d * uFogU, 1.4)); c = mix(c, uUnder, fg); }
      gl_FragColor = vec4(c, 1.0);
      #include <colorspace_fragment>
    }` }));
SURF.frustumCulled = false; scene.add(SURF);
// sky dome above water, sea-light dome below (both follow the camera)
export const DOME = new THREE.Mesh(new THREE.SphereGeometry(3000, 48, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false,
  uniforms: { uUnderK: { value: 0 }, uLight: { value: 1 }, uUnder: { value: new THREE.Color(0x0b5a74) }, uSun: { value: V(0.35, 0.8, -0.48).normalize() } },
  vertexShader: `varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
  fragmentShader: `uniform float uUnderK, uLight; uniform vec3 uUnder, uSun; varying vec3 vD;
    void main(){ vec3 sky = mix(vec3(0.62,0.78,0.9), vec3(0.2,0.42,0.72), smoothstep(0.0, 0.6, vD.y)) + vec3(1.0,0.9,0.7) * pow(max(dot(vD, uSun), 0.0), 60.0) * 1.5 + vec3(1.0,0.95,0.8) * pow(max(dot(vD, uSun), 0.0), 900.0) * 6.0;
      sky = mix(sky, vec3(0.03,0.12,0.18), smoothstep(0.0, -0.05, vD.y));
      vec3 und = uUnder * mix(0.35, 1.35, smoothstep(-0.8, 0.9, vD.y)) * uLight;
      gl_FragColor = vec4(mix(sky, und, uUnderK), 1.0);
      #include <colorspace_fragment>
    }` }));
DOME.renderOrder = -10; DOME.frustumCulled = false; scene.add(DOME);
// god rays near the surface (additive soft shafts)
export const RAYS = new THREE.Group(); scene.add(RAYS);
{ const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { uK: { value: 0.5 } },
    vertexShader: `varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `uniform float uK; varying vec2 vU; void main(){ float a = pow(vU.y, 1.6) * sin(vU.x * 3.14159) * uK; gl_FragColor = vec4(vec3(0.55,0.85,0.95) * a, 1.0); }` });
  for (let i = 0; i < 26; i++) { const p = new THREE.Mesh(new THREE.PlaneGeometry(4 + rnd() * 8, 120), m); p.position.set((rnd() - 0.5) * 220, -60, (rnd() - 0.5) * 220); p.rotation.set(0.3, rnd() * PI, 0.18); RAYS.add(p); } RAYS.userData.mat = m; }
// marine snow: specks that drift past (they show the sub's motion through the water)
export const SNOW = (() => { const N = 2600, pos = new Float32Array(N * 3), base = []; for (let i = 0; i < N; i++) base.push(rnd(), rnd(), rnd());
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  const pts = new THREE.Points(g, new THREE.PointsMaterial({ size: 0.09, color: 0xcfe8ee, transparent: true, opacity: 0.55, depthWrite: false })); pts.frustumCulled = false; scene.add(pts); return { pts, pos, base, N }; })();
export function snow(cam, flowX, k) { const S = 46; for (let i = 0; i < SNOW.N; i++) { const b = SNOW.base; const w = (v, c) => c + ((((v - c) % S) + S * 1.5) % S) - S / 2;
    SNOW.pos[i * 3] = w(b[i * 3] * S * 7 - flowX, cam.x); SNOW.pos[i * 3 + 1] = w(b[i * 3 + 1] * S * 5, cam.y); SNOW.pos[i * 3 + 2] = w(b[i * 3 + 2] * S * 3, cam.z); }
  SNOW.pts.geometry.attributes.position.needsUpdate = true; SNOW.pts.material.opacity = 0.55 * k; SNOW.pts.visible = k > 0.01; }
// bubbles: one pool of particles, filled per frame by the story (vents, flooding, cavitation, electrolysis, hydrogen overboard)
export const BUB = (() => { const N = 9000, pos = new Float32Array(N * 3), sz = new Float32Array(N); const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("sz", new THREE.BufferAttribute(sz, 1));
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uS: { value: 1 } },
    vertexShader: `attribute float sz; uniform float uS; void main(){ vec4 mv = modelViewMatrix * vec4(position,1.0); gl_PointSize = sz * uS * 900.0 / -mv.z; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `void main(){ vec2 d = gl_PointCoord - 0.5; float r = length(d); if (r > 0.5) discard; float rim = smoothstep(0.32, 0.47, r) * (1.0 - smoothstep(0.47, 0.5, r)); float hl = smoothstep(0.14, 0.0, length(d - vec2(-0.14, -0.14)));
      gl_FragColor = vec4(vec3(0.85,0.95,1.0), rim * 0.85 + hl * 0.9 + 0.08); }` });
  const pts = new THREE.Points(g, m); pts.frustumCulled = false; scene.add(pts); let n = 0;
  return { pts, pos, sz, N, reset() { n = 0; }, add(p, s) { if (n >= N) return; pos[n * 3] = p.x; pos[n * 3 + 1] = p.y; pos[n * 3 + 2] = p.z; sz[n] = s; n++; },
    done() { for (let i = n; i < N; i++) sz[i] = 0; g.attributes.position.needsUpdate = true; g.attributes.sz.needsUpdate = true; g.setDrawRange(0, Math.max(1, n)); } }; })();
// sound rings: expanding shells (a sound wave front), additive at the rim
export const RINGS = [];
for (let i = 0; i < 14; i++) { const m = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 24), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { uC: { value: new THREE.Color(0xffd23a) }, uK: { value: 1 } },
    vertexShader: `varying vec3 vN; varying vec3 vV; void main(){ vec4 mv = modelViewMatrix * vec4(position,1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform vec3 uC; uniform float uK; varying vec3 vN; varying vec3 vV; void main(){ float f = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 9.0) * 0.8; gl_FragColor = vec4(uC * f * uK, 1.0); }` }));
  m.visible = false; m.frustumCulled = false; scene.add(m); RINGS.push(m); }

// ================= the warship (our own design: a generic frigate) =================
export const SHIP = new THREE.Group(); scene.add(SHIP);
{ const L = 130, B = 15, D = 6.5; const g = new THREE.BoxGeometry(L, D * 2, B, 40, 4, 6); const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { let x = p.getX(i), y = p.getY(i), z = p.getZ(i); const u = (x + L / 2) / L; const bowT = Math.max(0, (u - 0.72) / 0.28), sternT = Math.max(0, (0.06 - u) / 0.06);
    const yk = (y + D) / (2 * D); z *= (1 - bowT ** 1.6) * (0.55 + 0.45 * Math.sqrt(yk)) * (1 - sternT * 0.3); y = y - D * 0.2; if (y < -D * 0.2) y = -D * 0.2 - (-D * 0.2 - y) * (1 - bowT * 0.6); p.setXYZ(i, x, y, z); }
  g.computeVertexNormals(); const grey = new THREE.MeshStandardMaterial({ color: 0x6e7781, roughness: 0.6, metalness: 0.2 });
  const hullM = new THREE.Mesh(g, grey); SHIP.add(hullM);
  const bot = new THREE.Mesh(new THREE.BoxGeometry(L * 0.9, 0.4, B * 0.7), new THREE.MeshStandardMaterial({ color: 0x5a2a24, roughness: 0.7 })); bot.position.y = -7.6; SHIP.add(bot);
  const sup = (w, h, d, x, y) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), grey); m.position.set(x, y, 0); SHIP.add(m); };
  sup(36, 6, 12, 5, 8); sup(16, 5, 9, 10, 13); sup(6, 9, 4, 2, 19); sup(8, 4, 8, -22, 7.5);
  const mast = cyl(0.4, 0.6, 14, grey, 8); mast.position.set(8, 22, 0); SHIP.add(mast);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(2.2, 20, 12), new THREE.MeshStandardMaterial({ color: 0x3a3f45, roughness: 0.6 })); dome.scale.set(2.2, 1, 1); dome.position.set(48, -7.8, 0); SHIP.add(dome);
  SHIP.userData.props = []; for (const z of [-3.5, 3.5]) { const pr = new THREE.Group(); pr.position.set(-58, -6.8, z); const b = blade(0.4, 2.0, 0.9, 0.3, 0.7); const parts = []; for (let i = 0; i < 5; i++) { const q = b.clone(); q.rotateX(i / 5 * 2 * PI); parts.push(q); } pr.add(new THREE.Mesh(mergeGeometries(parts), MAT.bronze)); SHIP.add(pr); SHIP.userData.props.push(pr); } }
SHIP.visible = false;

// ================= light: sun from above, dimmed and tinted by depth; a soft fill so the x-ray stays readable =================
export const FILL = new THREE.PointLight(0xbfe8ff, 0, 0, 0); scene.add(FILL);
export const ROOMLIGHT = [V(27.2, 3.2, -0.6), V(12.4, 0.6, -0.4), V(4.6, 0.8, -0.2), V(18.5, 3.2, -0.6)].map((p) => { const l = new THREE.PointLight(0xfff0dc, 0, 9, 1.5); l.position.copy(p); SUB.add(l); return l; });
export function seaLight(camY, subY, look) {
  const under = camY < 0, dep = Math.max(0, -camY);
  const sunK = under ? Math.exp(-dep / 55) : 1;
  const und = new THREE.Color(0x0e6c88).lerp(new THREE.Color(0x02121c), clamp(dep / 220)).lerp(new THREE.Color(0x010508), clamp((dep - 220) / 140));
  SURF.material.uniforms.uUnder.value.copy(und); DOME.material.uniforms.uUnder.value.copy(und); DOME.material.uniforms.uUnderK.value = under ? 1 : 0; DOME.material.uniforms.uLight.value = 1;
  scene.fog = under ? new THREE.FogExp2(und.getHex(), lerp(0.0032, 0.006, clamp(dep / 200))) : new THREE.FogExp2(0xa8c8dc, 0.00045);
  H.key.color.set(under ? 0x9fe6ff : 0xfff1e2); H.key.intensity = (under ? 2.2 : 2.8) * sunK + look.key; H.key.position.set(60, 200, 80);
  H.hemi.color.set(under ? 0x5fc8e0 : 0xbfd4ff); H.hemi.groundColor.set(under ? 0x021018 : 0x1a2a34); H.hemi.intensity = (under ? 1.0 : 0.6) * Math.max(sunK, 0.08) + look.hemi;
  H.rimA.intensity = look.rim; H.rimB.intensity = look.rim * 0.6; H.envK.value = under ? lerp(0.6, 0.25, clamp(dep / 150)) + look.env : 1.0;
  RAYS.visible = under && dep < 120; RAYS.userData.mat.uniforms.uK.value = 0.22 * Math.exp(-dep / 30);
  return { under, dep, und };
}
