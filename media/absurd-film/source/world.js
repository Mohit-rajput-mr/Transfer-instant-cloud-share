// THE NEIGHBOURHOOD: a quiet suburban street on a sunny day — two clapboard houses side by side with a fence between their
// back gardens, the neighbour's garden holding two concrete cooling towers puffing steam, a mailbox on a post, a dentist's
// practice down the street, plus two indoor sets: a teal photo studio and a teal dental surgery.
// Textures: Poly Haven (CC0). Props: Poly Haven models (CC0). Houses, fence, mailbox, towers, sign: built here to real sizes.
import { THREE, H } from "./kit/hd.js";
import { GLTFLoader } from "./kit/lib/jsm/loaders/GLTFLoader.js";
const { V, clamp, lerp } = H;
export const scene = H.scene, TAU = Math.PI * 2;
H.floor.visible = false; H.backdrop.visible = false; H.envK.value = 0.5;

// ---------- textures ----------
const texL = new THREE.TextureLoader();
export const TEXP = [];
export const tex = (u, srgb = false, rx = 1, ry = rx) => { let ok; TEXP.push(new Promise((r) => (ok = r))); const t = texL.load(u, ok, undefined, ok); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
/** Poly Haven PBR set: kit/ph/<n>/<n>_{diff,nor_gl,rough}_<res>.jpg, repeated rx × ry */
export function pbr(n, rx = 1, ry = rx, o = {}, res = "1k") { const b = `kit/ph/${n}/${n}_`;
  return new THREE.MeshStandardMaterial({ map: tex(b + `diff_${res}.jpg`, true, rx, ry), normalMap: tex(b + `nor_gl_${res}.jpg`, false, rx, ry), roughnessMap: tex(b + `rough_${res}.jpg`, false, rx, ry), ...o }); }
export const hash = (s) => { const x = Math.sin(s * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const sh = (m) => { m.castShadow = m.receiveShadow = true; return m; };
const mesh = (g, m, p, parent) => { const o = sh(new THREE.Mesh(g, m)); if (p) o.position.copy(p); if (parent) parent.add(o); return o; };
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const canvas = (w, h, draw, srgb = true) => { const t = H.canvasTex(w, h, draw); if (!srgb) t.colorSpace = THREE.NoColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };

// ---------- sky (procedural: gradient, sun, soft cumulus) ----------
export const U = { uTime: { value: 0 }, uSunDir: { value: V(-0.45, 0.62, 0.64).normalize() } };
const NOISE = `float hh(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
float vn(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hh(i), hh(i + vec3(1,0,0)), f.x), mix(hh(i + vec3(0,1,0)), hh(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(hh(i + vec3(0,0,1)), hh(i + vec3(1,0,1)), f.x), mix(hh(i + vec3(0,1,1)), hh(i + vec3(1,1,1)), f.x), f.y), f.z); }
float fbm(vec3 p){ float a = 0.5, s = 0.0; for (int i = 0; i < 5; i++){ s += a * vn(p); p *= 2.03; a *= 0.5; } return s; }`;
export const SKY = new THREE.Mesh(new THREE.SphereGeometry(900, 48, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: U,
  vertexShader: `varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position = p.xyww; }`,
  fragmentShader: `uniform float uTime; uniform vec3 uSunDir; varying vec3 vD; ${NOISE}
  vec3 lin(vec3 c){ return pow(c, vec3(2.2)); }
  void main(){ vec3 d = normalize(vD); float y = max(d.y, -0.05);
    vec3 c = mix(lin(vec3(0.74, 0.86, 0.96)), lin(vec3(0.24, 0.50, 0.86)), pow(smoothstep(-0.02, 0.6, y), 0.7));
    float sd = max(dot(d, uSunDir), 0.0); c += lin(vec3(1.0, 0.93, 0.78)) * (pow(sd, 900.0) * 30.0 + pow(sd, 10.0) * 0.3);
    vec2 q = d.xz / (y + 0.12) * 1.4; float cl = fbm(vec3(q * 1.1 + vec2(uTime * 0.01, 0.0), 1.0)); cl = smoothstep(0.52, 0.8, cl) * smoothstep(0.0, 0.14, y);
    vec3 cc = mix(lin(vec3(1.0)), lin(vec3(0.66, 0.70, 0.78)), smoothstep(0.55, 0.9, fbm(vec3(q * 2.4, 3.0))));
    c = mix(c, cc * (1.0 + pow(sd, 6.0) * 0.5), cl * 0.9);
    gl_FragColor = vec4(c, 1.0);
    #include <colorspace_fragment>
  }` }));
SKY.renderOrder = -10; SKY.frustumCulled = false; scene.add(SKY);
scene.fog = new THREE.Fog(0xc4d6ea, 90, 520);

// ---------- sun + sky light ----------
export const SUN = H.key; SUN.color.set(0xfff1dc); SUN.intensity = 3.0; H.hemi.color.set(0xbcd6f2); H.hemi.groundColor.set(0x8a9a6a); H.hemi.intensity = 1.0;
H.rimA.intensity = 0; H.rimB.intensity = 0;
SUN.shadow.mapSize.set(2048, 2048); SUN.shadow.bias = -0.0004; SUN.shadow.normalBias = 0.03;
export function sunFocus(c, size = 12) { const d = U.uSunDir.value; SUN.target.position.copy(c); SUN.position.copy(c).addScaledVector(d, 90);
  const s = SUN.shadow.camera; if (s.right !== size) { Object.assign(s, { left: -size, right: size, top: size, bottom: -size, near: 20, far: 200 }); s.updateProjectionMatrix(); } SUN.target.updateMatrixWorld(); }

// =====================================================================================================================
// LAYOUT (metres): street along x at z 12..19, pavement z 10..12. Our house x -5..5 (front at z 4), the neighbour's
// x 9..19. The garden fence runs along x = 7 from the house backs to z -22. Cooling towers in the neighbour's garden.
// The dentist's practice is down the street at x ≈ -46.
export const OUR = V(0, 0, 0), NEXT = V(14, 0, 0), FENCE_X = 7, DENT = V(-46, 0, 0);
export const MAILBOX = V(2.4, 0, 9.4), DOOR = V(0.9, 0, 4.0), DDOOR = V(-46, 0, 6.2);

// ---------- ground: lawn, street, pavement, kerbs, drive ----------
const lawnM = pbr("leafy_grass", 1, 1, { roughness: 1 }, "2k"); for (const k of ["map", "normalMap", "roughnessMap"]) lawnM[k].repeat.set(160, 160);
lawnM.color.set(0xa8c27a);
export const LAWN = mesh(new THREE.PlaneGeometry(700, 700).rotateX(-Math.PI / 2), lawnM, V(0, 0, 0), scene); LAWN.castShadow = false;
const road = pbr("asphalt_02", 120, 1.6); const ROAD = mesh(new THREE.PlaneGeometry(600, 7.2).rotateX(-Math.PI / 2), road, V(0, 0.012, 15.6), scene); ROAD.castShadow = false;
const pave = pbr("concrete_floor_worn_001", 300, 1, { color: 0xd9d6cf });
for (const z of [11.0, 20.6]) { const p = mesh(new THREE.BoxGeometry(600, 0.14, 2.0), pave, V(0, 0.07, z), scene); p.castShadow = false;
  // kerb stones
  mesh(new THREE.BoxGeometry(600, 0.16, 0.16), pbr("concrete_wall_006", 300, 0.2), V(0, 0.08, z + (z < 15 ? 1.06 : -1.06)), scene); }
// road paint: dashed centre line
{ const dash = new THREE.InstancedMesh(new THREE.PlaneGeometry(3, 0.12).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xe8e0b0, roughness: 0.7 }), 100);
  for (let i = 0; i < 100; i++) dash.setMatrixAt(i, new THREE.Matrix4().makeTranslation(-300 + i * 6, 0.016, 15.6)); dash.receiveShadow = true; scene.add(dash); }
// front paths and driveways
for (const [x, w] of [[0.9, 1.3], [14.9, 1.3], [-46, 2.2]]) mesh(new THREE.BoxGeometry(w, 0.05, 6.0), pave, V(x, 0.025, 7.0), scene);
for (const x of [6.0, 21.0, -14]) mesh(new THREE.BoxGeometry(3.2, 0.05, 8.0), pbr("concrete_floor_worn_001", 1.5, 3, { color: 0xc9c6bf }), V(x, 0.025, 6.0), scene);

// ---------- clapboard siding, roofs, windows, doors ----------
function sidingTex(base) { // horizontal lap boards 0.17 m, each lower edge casts a thin shadow line; slight board-to-board tone change
  const col = canvas(512, 512, (g, w, h) => { const n = 12; for (let i = 0; i < n; i++) { const y = i * h / n, k = 0.93 + 0.07 * hash(i * 3.1);
      const c = new THREE.Color(base).multiplyScalar(k); g.fillStyle = `#${c.getHexString()}`; g.fillRect(0, y, w, h / n);
      const gr = g.createLinearGradient(0, y, 0, y + h / n); gr.addColorStop(0, "rgba(255,255,255,0.10)"); gr.addColorStop(0.85, "rgba(0,0,0,0.0)"); gr.addColorStop(0.97, "rgba(0,0,0,0.28)"); gr.addColorStop(1, "rgba(0,0,0,0.45)");
      g.fillStyle = gr; g.fillRect(0, y, w, h / n);
      for (let j = 0; j < 40; j++) { g.fillStyle = `rgba(0,0,0,${0.03 * hash(i * 17 + j)})`; g.fillRect(hash(j * 7 + i) * w, y + hash(j * 5 + i * 2) * h / n, 60 + 80 * hash(j), 1.5); } } });
  const bump = canvas(64, 512, (g, w, h) => { const n = 12; for (let i = 0; i < n; i++) { const gr = g.createLinearGradient(0, i * h / n, 0, (i + 1) * h / n); gr.addColorStop(0, "#606060"); gr.addColorStop(0.9, "#c8c8c8"); gr.addColorStop(1, "#000"); g.fillStyle = gr; g.fillRect(0, i * h / n, w, h / n); } }, false);
  return { col, bump };
}
function sidingMat(base, w, h) { const t = sidingTex(base); const m = new THREE.MeshStandardMaterial({ map: t.col, bumpMap: t.bump, bumpScale: 2.0, roughness: 0.72 });
  m.map.repeat.set(w / 2.04, h / 2.04); m.bumpMap.repeat.set(w / 2.04, h / 2.04); return m; }
const trimM = new THREE.MeshStandardMaterial({ color: 0xf1efe9, roughness: 0.55 });
const glassM = new THREE.MeshPhysicalMaterial({ color: 0x15202a, roughness: 0.05, metalness: 0.0, clearcoat: 1, clearcoatRoughness: 0.03, reflectivity: 0.6 });
const curtainM = (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.95 });
/** a sash window (w × h) set into a wall facing +z of its parent: frame, sill, mullions, glass, curtains behind */
function windowAt(parent, x, y, z, w = 1.0, h = 1.35, curtain = 0xe9e0cc, ry = 0) {
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry; parent.add(g);
  const f = 0.07;
  mesh(box(w + 2 * f, f, 0.08), trimM, V(0, h / 2 + f / 2, 0.02), g); mesh(box(w + 0.3, 0.06, 0.16), trimM, V(0, -h / 2 - 0.03, 0.06), g);
  for (const s of [-1, 1]) mesh(box(f, h, 0.08), trimM, V(s * (w / 2 + f / 2), 0, 0.02), g);
  mesh(box(w, 0.045, 0.06), trimM, V(0, 0, 0.0), g); mesh(box(0.03, h, 0.05), trimM, V(0, h / 4, 0.0), g); mesh(box(0.03, h, 0.05), trimM, V(0, -h / 4, -0.01), g);
  mesh(new THREE.PlaneGeometry(w, h), glassM, V(0, 0, -0.01), g).castShadow = false;
  for (const s of [-1, 1]) { const c = mesh(new THREE.PlaneGeometry(w * 0.32, h * 0.95), curtainM(curtain), V(s * w * 0.33, 0, -0.12), g); c.castShadow = false; }
  mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ color: 0x2a2622, roughness: 1 }), V(0, 0, -0.3), g).castShadow = false;
  return g;
}
function doorTex(base) { return canvas(256, 512, (g, w, h) => { g.fillStyle = base; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 300; i++) { g.fillStyle = `rgba(0,0,0,${0.05 * hash(i)})`; g.fillRect(0, hash(i * 3) * h, w, 1 + 2 * hash(i * 7)); }
  const panel = (x, y, pw, ph) => { g.strokeStyle = "rgba(0,0,0,0.45)"; g.lineWidth = 5; g.strokeRect(x, y, pw, ph); g.strokeStyle = "rgba(255,255,255,0.18)"; g.lineWidth = 2; g.strokeRect(x + 6, y + 6, pw - 12, ph - 12); };
  panel(30, 30, 85, 190); panel(141, 30, 85, 190); panel(30, 260, 85, 220); panel(141, 260, 85, 220); }); }
function doorAt(parent, x, z, base = "#6b3f22") { const g = new THREE.Group(); g.position.set(x, 0, z); parent.add(g);
  const leaf = new THREE.Group(); leaf.position.set(-0.46, 0.35, 0.02); g.add(leaf);   // hinge on the left
  mesh(box(0.92, 2.05, 0.05), new THREE.MeshStandardMaterial({ map: doorTex(base), roughness: 0.45 }), V(0.46, 1.025, 0), leaf);
  const brass = new THREE.MeshStandardMaterial({ color: 0xc9a35a, metalness: 1, roughness: 0.25 });
  mesh(new THREE.SphereGeometry(0.032, 16, 12), brass, V(0.82, 1.0, 0.06), leaf); mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.03, 16).rotateX(Math.PI / 2), brass, V(0.82, 1.0, 0.035), leaf);
  mesh(box(1.12, 0.1, 0.12), trimM, V(0, 2.45, 0.04), g); for (const s of [-1, 1]) mesh(box(0.1, 2.1, 0.12), trimM, V(s * 0.51, 1.4, 0.04), g);
  // porch: two steps and a small roof on brackets
  const stepM = pbr("concrete_floor_worn_001", 1, 0.4, { color: 0xcfcac2 });
  mesh(box(1.8, 0.17, 1.4), stepM, V(0, 0.085, 0.7), g); mesh(box(1.8, 0.17, 0.9), stepM, V(0, 0.255, 0.45), g);
  return { g, leaf };
}
function gableRoof(parent, w, d, h, y, mat, over = 0.45) { // ridge along x
  const half = d / 2 + over, L = Math.hypot(half, h), a = Math.atan2(h, half);
  for (const s of [-1, 1]) { const r = mesh(box(w + 2 * over, 0.12, L), mat, V(0, y + h / 2, s * half / 2), parent); r.rotation.x = s * a; }
  mesh(box(w + 2 * over + 0.02, 0.16, 0.22), mat, V(0, y + h + 0.02, 0), parent);
  // gable ends (triangles) carry the siding
  const tri = new THREE.Shape(); tri.moveTo(-d / 2, 0); tri.lineTo(d / 2, 0); tri.lineTo(0, h); tri.closePath();
  return { L, a, ridge: y + h };
}
/** a two-storey clapboard house, front facing +z at local z = d/2 */
export function makeHouse({ w = 10, d = 10, colour = 0x8f969c, roof = "grey_roof_01", door = "#6b3f22", curtain = 0xe9e0cc, storeys = 2 } = {}) {
  const g = new THREE.Group(); const wallH = storeys * 2.8 + 0.4;
  const wallM = sidingMat(colour, w, wallH), sideM = sidingMat(colour, d, wallH);
  mesh(box(w, 0.5, d), pbr("concrete_wall_006", w / 2, 0.25), V(0, 0.25, 0), g);   // foundation
  const body = mesh(box(w, wallH, d), [sideM, sideM, trimM, trimM, wallM, wallM], V(0, 0.5 + wallH / 2, 0), g);
  for (const s of [-1, 1]) for (const zz of [-1, 1]) mesh(box(0.16, wallH, 0.16), trimM, V(s * (w / 2 + 0.02), 0.5 + wallH / 2, zz * (d / 2 + 0.02)), g);
  const roofM = pbr(roof, w / 3, 2.2); const rh = d * 0.32;
  const R = gableRoof(g, w, d, rh, 0.5 + wallH, roofM);
  const gab = new THREE.Shape(); gab.moveTo(-d / 2, 0); gab.lineTo(d / 2, 0); gab.lineTo(0, rh); gab.closePath();
  for (const s of [-1, 1]) { const gm = mesh(new THREE.ShapeGeometry(gab), sidingMat(colour, d, rh), V(s * (w / 2 + 0.005), 0.5 + wallH, 0), g); gm.rotation.y = s * Math.PI / 2; }
  // fascia boards + gutters along the eaves
  for (const s of [-1, 1]) { mesh(box(w + 0.9, 0.2, 0.05), trimM, V(0, 0.5 + wallH - 0.05, s * (d / 2 + 0.43)), g);
    mesh(new THREE.CylinderGeometry(0.07, 0.07, w + 0.9, 12, 1, true, 0, Math.PI).rotateZ(Math.PI / 2), trimM, V(0, 0.5 + wallH - 0.12, s * (d / 2 + 0.5)), g); }
  // chimney
  mesh(box(0.9, 2.6, 0.9), pbr("rough_block_wall", 0.6, 1.6, { color: 0xb07a62 }), V(-w * 0.3, 0.5 + wallH + rh * 0.6, -d * 0.12), g);
  // windows: front 4 (+ door), back 4, sides 2
  const fz = d / 2 + 0.005; const y1 = 0.5 + 1.55, y2 = 0.5 + 2.8 + 1.5;
  const front = new THREE.Group(); front.position.z = fz; g.add(front);
  for (const x of [-w * 0.3, w * 0.3]) windowAt(front, x, y1, 0, 1.1, 1.4, curtain);
  for (const x of [-w * 0.3, 0.05 * w, w * 0.3]) if (storeys > 1) windowAt(front, x, y2, 0, 1.0, 1.3, curtain);
  const back = new THREE.Group(); back.position.z = -fz; back.rotation.y = Math.PI; g.add(back);
  for (const x of [-w * 0.3, 0, w * 0.3]) { windowAt(back, x, y1, 0, 1.1, 1.4, curtain); if (storeys > 1) windowAt(back, x, y2, 0, 1.0, 1.3, curtain); }
  for (const s of [-1, 1]) { const side = new THREE.Group(); side.position.x = s * (w / 2 + 0.005); side.rotation.y = s * Math.PI / 2; g.add(side);
    windowAt(side, 0, y1, 0, 0.9, 1.3, curtain); if (storeys > 1) windowAt(side, 0, y2, 0, 0.9, 1.2, curtain); }
  const D = doorAt(front, 0.09 * w, 0, door); D.g.position.y = 0.35;
  return { g, w, d, wallH, roofY: 0.5 + wallH, ridge: R.ridge, rh, roofA: R.a, door: D };
}

// ---------- the two houses + street fillers ----------
export const HOUSE = makeHouse({ colour: 0x8c949b, door: "#5f371d", curtain: 0xe8dfcc }); HOUSE.g.position.copy(OUR); scene.add(HOUSE.g);
export const NHOUSE = makeHouse({ colour: 0x5f8fc4, roof: "grey_roof_01", door: "#8c2a22", curtain: 0xf2e6c4 }); NHOUSE.g.position.copy(NEXT); scene.add(NHOUSE.g);
const fillers = [[-14, 0x9db58e, "clay_roof_tiles"], [-27, 0xd9cdb4, "grey_roof_01"], [28, 0xc7b393, "clay_roof_tiles"], [41, 0xa9b9c8, "grey_roof_01"]];
for (const [x, c, r] of fillers) { const h = makeHouse({ colour: c, roof: r, w: 9, d: 9, curtain: 0xefe6d2 }); h.g.position.set(x, 0, 0); scene.add(h.g); }
for (let i = 0; i < 7; i++) { const h = makeHouse({ colour: [0xb7c4a5, 0xd8c9a6, 0x8fa3b9, 0xc49b86, 0xe0ddd4, 0x9fb1a0, 0xcfb58e][i], roof: i % 2 ? "clay_roof_tiles" : "grey_roof_01", w: 9, d: 9 });
  h.g.position.set(-60 + i * 15, 0, 30); h.g.rotation.y = Math.PI; scene.add(h.g); }

// ---------- garden fence (vertical planks on posts and two rails) along x = FENCE_X, plus the back-garden fences ----------
const plankM = pbr("weathered_planks", 0.25, 1.2, { color: 0xc9b597 }, "2k");
export const FENCE = new THREE.Group(); scene.add(FENCE);
function fenceRun(a, b, h = 1.45) { const L = a.distanceTo(b), dir = b.clone().sub(a).normalize(), yaw = Math.atan2(dir.x, dir.z);
  const g = new THREE.Group(); g.position.copy(a); g.rotation.y = yaw; FENCE.add(g);
  const n = Math.floor(L / 0.155); const pl = new THREE.InstancedMesh(box(0.14, 1, 0.022), plankM, n); pl.castShadow = pl.receiveShadow = true;
  for (let i = 0; i < n; i++) { const hh = h + (hash(i * 1.7) - 0.5) * 0.03; const m = new THREE.Matrix4().compose(V(0.012, hh / 2 + 0.04, 0.08 + i * 0.155), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, Math.PI / 2 + (hash(i) - 0.5) * 0.02, 0)), V(1, hh, 1)); pl.setMatrixAt(i, m); }
  g.add(pl);
  const postM = pbr("weathered_planks", 0.1, 0.6, { color: 0xa8957a }, "2k");
  for (let s = 0; s <= L; s += 2.4) mesh(box(0.09, h + 0.12, 0.09), postM, V(-0.05, (h + 0.12) / 2, s), g);
  for (const y of [0.3, h - 0.25]) mesh(box(0.04, 0.09, L), postM, V(-0.04, y, L / 2), g);
  return g; }
fenceRun(V(FENCE_X, 0, -5.2), V(FENCE_X, 0, -24), 1.22);
fenceRun(V(-7.5, 0, -24), V(FENCE_X, 0, -24));
// (no back fence on the neighbour's side, owner 2026-12-05: his garden runs straight to HIS towers)

// ---------- cooling towers (hyperboloid shells, real proportions: base Ø ≈ 0.8 × height, throat at ~80 %) ----------
const concM = pbr("concrete_wall_008", 6, 4, { color: 0xc4c8ca, roughness: 0.95 });
// weathering: dark rain streaks running down from the rim, a darker band at the top, lighter towards the base
// BUILD = the time-lapse construction height (world metres): concrete above it does not exist yet; the last lift below the
// edge is fresh (darker, wet) concrete; the weathering only shows once the tower is finished (BUILDW 0 → 1)
export const BUILD = { value: 1e3 }, BUILDW = { value: 1 };
concM.onBeforeCompile = (sh) => { sh.uniforms.uBuild = BUILD; sh.uniforms.uBuildW = BUILDW;
  sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vOP; varying float vWy;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvOP = position; vWy = (modelMatrix * vec4(position, 1.0)).y;");
  sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vOP; varying float vWy; uniform float uBuild, uBuildW;\n" + NOISE).replace("#include <clipping_planes_fragment>", "#include <clipping_planes_fragment>\nif (vWy > uBuild) discard;").replace("#include <color_fragment>", `#include <color_fragment>
    { float a = atan(vOP.z, vOP.x); float h = vOP.y; float streak = smoothstep(0.55, 0.8, vn(vec3(a * 40.0, h * 0.08, 1.0))) * smoothstep(8.0, 30.0, h) * uBuildW;
      float top = smoothstep(27.0, 33.0, h) * uBuildW; diffuseColor.rgb *= (1.0 - 0.28 * streak) * (1.0 - 0.25 * top) * (0.92 + 0.12 * vn(vOP * 0.3));
      float wet = 1.0 - smoothstep(0.0, 1.6, uBuild - vWy); diffuseColor.rgb *= 1.0 - 0.38 * wet; }`); };
export const TOWERS = [];
const SCAFM = (() => { const c = document.createElement("canvas"); c.width = 256; c.height = 64; const x = c.getContext("2d");
  x.strokeStyle = "#c8a23a"; x.lineWidth = 3; x.strokeRect(0, 4, 256, 2); x.strokeRect(0, 30, 256, 2); x.strokeRect(0, 58, 256, 4);
  x.strokeStyle = "#5d646b"; x.lineWidth = 3; for (let i = 0; i <= 256; i += 16) { x.beginPath(); x.moveTo(i, 4); x.lineTo(i, 62); x.stroke(); x.beginPath(); x.moveTo(i, 62); x.lineTo(i + 16, 4); x.stroke(); }
  const t = new THREE.CanvasTexture(c); t.wrapS = THREE.RepeatWrapping; t.repeat.set(24, 1); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return new THREE.MeshStandardMaterial({ map: t, alphaTest: 0.4, transparent: false, side: THREE.DoubleSide, roughness: 0.6, metalness: 0.4 }); })();
/** time-lapse build: h = world height of the pour (both towers rise together); scaffolds ride the edge */
export function buildTowers(h, weather = 1) { BUILD.value = h; BUILDW.value = weather;
  for (const T of TOWERS) { const on = h > 0.5 && h < T.top - 0.05; T.scaf.visible = on; if (!on) continue;
    const r = T.rAt(h) + 0.35; T.scaf.scale.set(r, 1, r); T.scaf.position.y = h - 0.2; } }
function tower(x, z, H0 = 42) {
  const pts = []; const rb = H0 * 0.40, rt = H0 * 0.27, rth = H0 * 0.245, yth = H0 * 0.78;
  for (let i = 0; i <= 40; i++) { const y = (i / 40) * H0; let r;
    if (y < yth) { const k = y / yth; r = rth + (rb - rth) * Math.pow(1 - k, 1.9); } else { const k = (y - yth) / (H0 - yth); r = rth + (rt - rth) * k * k; }
    pts.push(new THREE.Vector2(r, y)); }
  const g = new THREE.Group(); g.position.set(x, 0, z); scene.add(g);
  const shell = mesh(new THREE.LatheGeometry(pts, 96), concM, V(0, 2.2, 0), g); concM.side = THREE.DoubleSide;
  // stains: darker streaks under the rim
  // the shell stands on a ring of diagonal columns (the air intake)
  const n = 44; const colG = new THREE.CylinderGeometry(0.28, 0.28, 3.1, 8);
  for (let i = 0; i < n; i++) { const a = (i / n) * TAU; for (const s of [-1, 1]) { const c = mesh(colG, concM, V(Math.cos(a) * rb * 0.98, 1.1, Math.sin(a) * rb * 0.98), g); c.rotation.set(0, -a, s * 0.55); } }
  mesh(new THREE.CylinderGeometry(rb * 1.02, rb * 1.02, 0.4, 96), concM, V(0, 0.2, 0), g);
  // slip-form scaffold: a steel deck ring with a railing lattice, riding the top edge while the shell is poured
  const scaf = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1.6, 96, 1, true), SCAFM); g.add(scaf); scaf.visible = false;
  const rAt = (y) => { const yy = clamp(y - 2.2, 0, H0); const p = pts[Math.min(40, Math.round(yy / H0 * 40))]; return p.x; };
  const T = { g, x, z, top: H0 + 2.2, rt, H0, scaf, rAt }; TOWERS.push(T); return T;
}
tower(29, -82, 34); tower(47, -93, 38);   // far back in his (absurdly long) garden, so both stand whole in the frame

// ---------- steam: round puffs that rise, grow and drift (instanced, lumpy, lit by the sun) ----------
const puffG = new THREE.IcosahedronGeometry(1, 5);
const puffM = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, transparent: true, depthWrite: false });
puffM.onBeforeCompile = (sh) => {
  sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\n" + NOISE + "\nattribute float aSeed; varying float vA;")
    .replace("#include <begin_vertex>", `#include <begin_vertex>
      transformed *= 1.0 + 0.22 * (fbm(position * 1.6 + aSeed * 7.0) - 0.5) * 2.0; vA = aSeed;`);
  sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying float vA;")
    .replace("#include <dithering_fragment>", `#include <dithering_fragment>
      gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(0.86, 0.9, 0.96), 0.3); gl_FragColor.a = fract(vA * 10.0) * pow(abs(normal.z), 1.6);   // soft, feathered edges (no hard silhouette)`);
};
// alpha per instance packed in aSeed's fraction × 10 → we write seeds as k + alpha/10
export const STEAM = new THREE.InstancedMesh(puffG, puffM, 160); STEAM.frustumCulled = false; scene.add(STEAM);
const seeds = new Float32Array(160); STEAM.geometry.setAttribute("aSeed", new THREE.InstancedBufferAttribute(seeds, 1));
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion();
/** steam at time t: 80 puffs per tower, each born at the rim, rising ~2.2 m/s, growing, drifting with the wind */
export function steamAt(t, k = 1) {
  let i = 0; const kk = k;
  for (const T of TOWERS) for (let k = 0; k < 80; k++, i++) {
    const life = 16, age = ((t + k * life / 80 + T.x) % life + life) % life, u = age / life;
    const a = hash(k * 3.3 + T.x) * TAU, r0 = T.rt * 0.55 * Math.sqrt(hash(k * 1.7));
    const p = V(T.x + Math.cos(a) * r0 + u * 26, T.top + age * 2.0 - u * u * 6, T.z + Math.sin(a) * r0 - u * 8);
    const s = (T.rt * 0.36) * (0.5 + 1.8 * u) * (0.75 + 0.5 * hash(k));
    _m.compose(p, _q.setFromEuler(new THREE.Euler(k, k * 2, 0)), V(s, s * 0.92, s)); STEAM.setMatrixAt(i, _m);
    const al = clamp(u / 0.06) * (1 - clamp((u - 0.4) / 0.5)) * 0.7 * kk;
    seeds[i] = Math.floor(hash(k * 9.1) * 50) + Math.min(0.099, al / 10);
  }
  STEAM.instanceMatrix.needsUpdate = true; STEAM.geometry.attributes.aSeed.needsUpdate = true;
}

// ---------- the mailbox: a rural-style steel box (arched top) on a wooden post, door hinged at the bottom, red flag ----------
export const MBOX = (() => {
  const g = new THREE.Group(); g.position.copy(MAILBOX); scene.add(g);
  const blue = new THREE.MeshPhysicalMaterial({ color: 0x1d4f9c, metalness: 0.55, roughness: 0.32, clearcoat: 0.8, clearcoatRoughness: 0.2 });
  const inner = new THREE.MeshStandardMaterial({ color: 0x1b2430, metalness: 0.6, roughness: 0.6, side: THREE.DoubleSide });
  const postM = pbr("weathered_planks", 0.15, 0.6, { color: 0x8a7258 }, "2k");
  mesh(box(0.11, 1.08, 0.11), postM, V(0, 0.54, 0), g); mesh(box(0.2, 0.05, 0.5), postM, V(0, 1.08, 0.02), g);
  const W = 0.165, Hh = 0.2, L = 0.48; // body: arched profile extruded along z
  const prof = new THREE.Shape(); prof.moveTo(-W / 2, 0); prof.lineTo(W / 2, 0); prof.lineTo(W / 2, Hh - W / 2); prof.absarc(0, Hh - W / 2, W / 2, 0, Math.PI, false); prof.closePath();
  const hole = new THREE.Path(); const w2 = W / 2 - 0.006; hole.moveTo(-w2, 0.006); hole.lineTo(w2, 0.006); hole.lineTo(w2, Hh - W / 2); hole.absarc(0, Hh - W / 2, w2, 0, Math.PI, false); hole.closePath(); prof.holes.push(hole);
  const body = mesh(new THREE.ExtrudeGeometry(prof, { depth: L, bevelEnabled: false, curveSegments: 24 }), blue, V(0, 1.105, -L / 2 + 0.02), g);
  mesh(new THREE.ShapeGeometry((() => { const s = new THREE.Shape(); s.moveTo(-W / 2, 0); s.lineTo(W / 2, 0); s.lineTo(W / 2, Hh - W / 2); s.absarc(0, Hh - W / 2, W / 2, 0, Math.PI, false); s.closePath(); return s; })(), 24), blue, V(0, 1.105, -L / 2 + 0.021), g);
  mesh(box(W - 0.012, 0.004, L), inner, V(0, 1.112, 0.02), g);
  // door (hinge along its bottom edge)
  const door = new THREE.Group(); door.position.set(0, 1.105, L / 2 + 0.022); g.add(door);
  const ds = new THREE.Shape(); ds.moveTo(-W / 2 - 0.004, 0); ds.lineTo(W / 2 + 0.004, 0); ds.lineTo(W / 2 + 0.004, Hh - W / 2); ds.absarc(0, Hh - W / 2, W / 2 + 0.004, 0, Math.PI, false); ds.closePath();
  mesh(new THREE.ExtrudeGeometry(ds, { depth: 0.006, bevelEnabled: false, curveSegments: 24 }), blue, V(0, 0, 0), door);
  mesh(box(0.05, 0.012, 0.02), new THREE.MeshStandardMaterial({ color: 0xb8bcc2, metalness: 1, roughness: 0.3 }), V(0, Hh - 0.03, 0.016), door);
  // flag on the right side (hinged at its foot)
  const flag = new THREE.Group(); flag.position.set(W / 2 + 0.012, 1.16, -0.08); g.add(flag);
  const red = new THREE.MeshStandardMaterial({ color: 0xd2231c, roughness: 0.4, metalness: 0.3 });
  mesh(box(0.008, 0.02, 0.2), red, V(0, 0, -0.1 + 0.1), flag); mesh(box(0.008, 0.07, 0.07), red, V(0, 0.025, 0.17), flag);
  flag.rotation.x = 0;
  // number plate
  const num = canvas(256, 96, (c, w, h) => { c.fillStyle = "#f2f0ea"; c.fillRect(0, 0, w, h); c.fillStyle = "#1b1b1b"; c.font = "700 70px M"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText("1428", w / 2, h / 2 + 4); });
  mesh(new THREE.PlaneGeometry(0.12, 0.045), new THREE.MeshStandardMaterial({ map: num, roughness: 0.5 }), V(W / 2 + 0.002, 1.17, 0.12), g).rotation.y = Math.PI / 2;
  return { g, door, flag, L, mouth: V(MAILBOX.x, MAILBOX.y + 1.19, MAILBOX.z + L / 2 + 0.02) };
})();

// ---------- the dentist's practice: single-storey, render + big glass front, sign "DENTIST" with a tooth logo ----------
export const DENTIST = (() => {
  const g = new THREE.Group(); g.position.copy(DENT); scene.add(g);
  const wM = pbr("white_plaster_02", 4, 1.4, { color: 0xeef1f0 });
  const W = 13, D = 10, Hh = 4.2;
  mesh(box(W, Hh, D), wM, V(0, Hh / 2, 0), g);
  mesh(box(W + 0.4, 0.35, D + 0.4), pbr("concrete_wall_006", 6, 0.2, { color: 0x9aa3a8 }), V(0, Hh + 0.17, 0), g);   // parapet
  const fz = D / 2 + 0.01;
  // shopfront: teal band, glass, door
  const teal = new THREE.MeshStandardMaterial({ color: 0x1f9e9a, roughness: 0.45 });
  mesh(box(W + 0.02, 0.9, 0.12), teal, V(0, Hh - 0.6, fz + 0.04), g);
  for (const x of [-4.3, 4.3]) { mesh(new THREE.PlaneGeometry(3.6, 2.4), glassM, V(x, 1.65, fz + 0.002), g).castShadow = false;
    mesh(box(3.75, 0.08, 0.12), new THREE.MeshStandardMaterial({ color: 0xd9dde0, metalness: 0.8, roughness: 0.3 }), V(x, 0.45, fz + 0.04), g); }
  const sign = canvas(1536, 256, (c, w, h) => { c.fillStyle = "#1f9e9a"; c.fillRect(0, 0, w, h); c.fillStyle = "#ffffff"; c.font = "900 170px D"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText("DENTIST", w / 2 + 70, h / 2 + 10);
    // tooth logo
    c.save(); c.translate(250, h / 2); c.scale(1.5, 1.5); c.beginPath(); c.moveTo(-40, -45); c.bezierCurveTo(-60, -45, -62, -10, -50, 10); c.bezierCurveTo(-42, 30, -38, 55, -26, 58); c.bezierCurveTo(-14, 60, -12, 22, 0, 20);
    c.bezierCurveTo(12, 22, 14, 60, 26, 58); c.bezierCurveTo(38, 55, 42, 30, 50, 10); c.bezierCurveTo(62, -10, 60, -45, 40, -45); c.bezierCurveTo(22, -45, 14, -36, 0, -36); c.bezierCurveTo(-14, -36, -22, -45, -40, -45); c.fill(); c.restore(); });
  mesh(new THREE.PlaneGeometry(6.6, 1.1), new THREE.MeshStandardMaterial({ map: sign, roughness: 0.35, emissive: 0xffffff, emissiveMap: sign, emissiveIntensity: 0.12 }), V(0, Hh - 0.6, fz + 0.105), g);
  const door = doorAt(g, 0, fz, "#2a6f73"); door.g.position.y = 0; // glass-panelled clinic door
  return { g, door, W, D, Hh };
})();

// ---------- street furniture & planting (Poly Haven CC0 models) ----------
const gltfL = new GLTFLoader(); const gl = (u) => new Promise((ok, no) => gltfL.load(u, ok, undefined, no));
export const ph = async (n) => { const s = (await gl(`kit/ph/${n}/${n}_1k.gltf`)).scene; s.traverse((o) => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; } }); return s; };
export const PROPS = {};
export async function loadProps() {
  const [shrub1, shrub2, lamp, hyd, grass, chair, plant, vase, table] = await Promise.all(["shrub_01", "shrub_02", "street_lamp_01", "fire_hydrant", "grass_medium_01", "BarberShopChair_01", "potted_plant_04", "ceramic_vase_01", "wooden_picnic_table"].map(ph));
  Object.assign(PROPS, { shrub1, shrub2, lamp, hyd, grass, chair, plant, vase, table });
  const put = (o, x, z, s = 1, ry = 0) => { const c = o.clone(true); c.position.set(x, 0, z); c.scale.setScalar(s); c.rotation.y = ry; scene.add(c); return c; };
  for (const [x, z, s] of [[-4.6, 5.0, 1.1], [4.4, 5.2, 0.9], [-2.2, 5.0, 0.8], [9.6, 5.0, 1.0], [18.4, 5.0, 1.2], [-5.8, -9, 1.4], [6.2, -18, 1.3], [-50.5, 6.0, 1.0], [-41.5, 6.0, 1.0], [12, -16, 1.5], [22, -12, 1.4]])
    put(hash(x) > 0.5 ? shrub1 : shrub2, x, z, s, hash(z) * TAU);
  for (const x of [-56, -35, 10, 38]) put(lamp, x, 10.25, 1, Math.PI);
  put(hyd, -6.5, 10.6, 1, 0.3); put(table, -2.5, -12, 1, 0.4);
  // grass clumps in the back gardens (what the low cameras see)
  for (let i = 0; i < 90; i++) { const x = lerp(-7, 22, hash(i * 1.3)), z = lerp(-23, -6, hash(i * 2.9)); if (Math.abs(x - FENCE_X) < 0.4) continue; put(grass, x, z, 0.8 + 0.6 * hash(i), hash(i * 5) * TAU); }
  for (let i = 0; i < 40; i++) { const x = lerp(-6, 22, hash(i * 4.1)), z = lerp(4.6, 9.6, hash(i * 3.7)); if (Math.abs(x - 0.9) < 1 || Math.abs(x - 14.9) < 1) continue; put(grass, x, z, 0.6 + 0.5 * hash(i), hash(i * 7) * TAU); }
}
