// The kitchen, the cook's tools and the physics props (1 unit = 1 m; counter top at y = CT).
import { THREE, H, RoundedBoxGeometry } from "./kit/hd.js";
import { GLTFLoader } from "./kit/lib/jsm/loaders/GLTFLoader.js";
const { V, sh, metal, matte, scene, clamp, lerp } = H;
export const OZ = -0.14, CT = 0.92, TAU = Math.PI * 2;
export const WAIT = [];
const texL = new THREE.TextureLoader();
export function tex(u, srgb, rx = 1, ry = rx) { let ok; WAIT.push(new Promise((r) => (ok = r))); const t = texL.load(u, ok, undefined, ok); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; }
export const ph = (n, rx, ry, o = {}) => new THREE.MeshPhysicalMaterial({ map: tex(`kit/ph/${n}/${n}_diff_1k.jpg`, true, rx, ry), normalMap: tex(`kit/ph/${n}/${n}_nor_gl_1k.jpg`, false, rx, ry), roughnessMap: tex(`kit/ph/${n}/${n}_rough_1k.jpg`, false, rx, ry), ...o });
const gl = new GLTFLoader();
export function model(n, pos, ry = 0, s = 1, pick) { const g = new THREE.Group(); g.position.copy(pos); g.rotation.y = ry; g.scale.setScalar(s); K.add(g);
  WAIT.push(new Promise((ok) => gl.load(`kit/ph/${n}/${n}_1k.gltf`, (r) => { const kids = [...r.scene.children]; for (const c of kids) { if (pick && !pick.test(c.name)) continue; if (pick) { c.position.x = 0; c.position.z = 0; } g.add(c); c.traverse((m) => m.isMesh && sh(m)); } ok(); }, undefined, (e) => { console.warn("model", n, String(e)); ok(); }))); return g; }
export const K = new THREE.Group(); scene.add(K);   // everything in the kitchen
const add = (geo, mat, x, y, z, p = K) => { const m = sh(new THREE.Mesh(geo, mat)); m.position.set(x, y, z); p.add(m); return m; };
const box = (w, h, d, r = 0.004) => new RoundedBoxGeometry(w, h, d, 3, r);

// ---------- room ----------
H.floor.visible = false;
const wall = ph("white_plaster_02", 2.2, 1.4, { color: 0xd9dfe0 }); add(new THREE.PlaneGeometry(9, 4), wall, 0, 2, -2.62);
const tiles = ph("long_white_tiles", 4.2, 1.0, { color: 0xb9d2cc, clearcoat: 0.7, clearcoatRoughness: 0.15 }); add(new THREE.PlaneGeometry(6.4, 0.82), tiles, 0, 1.36, -2.6);
const cab = ph("oak_veneer_01", 0.9, 0.9, { color: 0xffffff, clearcoat: 0.25, clearcoatRoughness: 0.4 }), dark = metal(0x2c2e31, 0.4);
add(new THREE.PlaneGeometry(12, 8), ph("oak_wood_planks" , 6, 4), 0, 0, 0).rotation.x = -Math.PI / 2;
for (let i = -4; i <= 4; i++) { add(box(0.695, 0.8, 0.55), cab, i * 0.7, 0.45, -2.32); add(box(0.2, 0.012, 0.012), dark, i * 0.7, 0.78, -2.035); }
const stone = ph("marble_01", 1.6, 0.4, { clearcoat: 0.5, clearcoatRoughness: 0.12 }); add(box(6.3, 0.035, 0.6), stone, 0, 0.875, -2.31);
for (const y of [1.86, 2.2]) add(box(3.4, 0.035, 0.24), cab, 0, y, -2.47);
// island in front of the cook
const top = ph("walnut_veneer", 1.5, 0.6, { color: 0xffe2c2, clearcoat: 0.55, clearcoatRoughness: 0.22 }); add(box(2.3, 0.045, 0.78, 0.008), top, 0, CT - 0.0225, 0.09);
add(box(2.2, 0.86, 0.62), matte(0x35443f, 0.6), 0, 0.445, 0.09);
// ---------- dressing (Poly Haven, CC0) ----------
model("wall_clock", V(-1.05, 2.02, -2.58), 0, 1);
model("jug_01", V(-0.95, 1.878, -2.46), 0.5); model("wooden_bowl_02", V(-0.45, 1.878, -2.46), 0, 1.5); model("potted_plant_04", V(0.72, 1.878, -2.46), 0.4); model("jug_01", V(1.2, 1.878, -2.46), 2.4, 0.8);
model("vintage_electric_kettle", V(-0.95, 0.893, -2.3), 0.7); model("long_life_food", V(1.0, 0.893, -2.3), 0, 1.0, /milk|tomatoes/);
model("potted_plant_04", V(0.55, 0.893, -2.35), 1, 1.1);
export const VEG = [];
const veg = (n, x, z, ry, s = 1, y = CT) => { const g = model(n, V(x, y, z), ry, s); VEG.push([g, g.position.clone(), g.rotation.clone()]); return g; };
export const board = model("wooden_cutting_board", V(0.56, CT, 0.12), 0.25);
veg("yellow_onion", 0.5, 0.1, 0.3, 1, CT + 0.041); veg("yellow_onion", 0.6, 0.02, 2.1, 0.9, CT + 0.041); veg("lemon", 0.68, 0.14, 1.2, 1, CT + 0.085); veg("food_lime_01", 0.6, 0.2, 0.4, 1, CT + 0.041);

// ---------- steel plate ----------
const brushed = (() => { const t = H.canvasTex(512, 512, (g) => { g.fillStyle = "#808080"; g.fillRect(0, 0, 512, 512); H.reseed(3); for (let i = 0; i < 5200; i++) { const v = 90 + H.rnd() * 90; g.fillStyle = `rgba(${v},${v},${v},0.32)`; g.fillRect(H.rnd() * 512 - 80, H.rnd() * 512, 60 + H.rnd() * 220, 1); } }); t.colorSpace = THREE.NoColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; })();
export const steel = (c = 0xb9bdc0, r = 0.62, o = {}) => metal(c, r, { roughnessMap: brushed, bumpMap: brushed, bumpScale: 0.25, ...o });
export const plateMat = steel(0x9da2a6, 0.75, { emissive: 0xff6a10, emissiveIntensity: 0, transparent: true });
export const plate = add(box(0.46, 0.008, 0.3, 0.003), plateMat, 0, CT + 0.004, OZ + 0.05);

// ---------- horseshoe magnet: origin at the centre of its bend, poles along −y; N red, S blue, bare steel tips ----------
export const MG = { R: 0.034, w: 0.021, leg: 0.075 };
export function makeMagnet() {
  const g = new THREE.Group(), { R, w, leg } = MG, half = (s) => { const p = new THREE.Shape(), a = R - w / 2, b = R + w / 2; p.moveTo(0, b); p.absarc(0, 0, b, Math.PI / 2, s > 0 ? 0 : Math.PI, s > 0); p.lineTo(s * b, -leg); p.lineTo(s * a, -leg); p.lineTo(s * a, 0); p.absarc(0, 0, a, s > 0 ? 0 : Math.PI, Math.PI / 2, s < 0); p.closePath(); return p; };
  const mk = (s, c) => { const e = new THREE.ExtrudeGeometry(half(s), { depth: 0.02, bevelEnabled: true, bevelSize: 0.0016, bevelThickness: 0.0016, bevelSegments: 3, curveSegments: 28 }); e.translate(0, 0, -0.01); g.add(sh(new THREE.Mesh(e, new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.36, clearcoat: 0.8, clearcoatRoughness: 0.2, bumpMap: brushed, bumpScale: 0.05 })))); };
  mk(-1, 0xb80f12); mk(1, 0x0f3fb0);
  for (const s of [-1, 1]) { const t = sh(new THREE.Mesh(box(w + 0.0035, 0.018, 0.0236, 0.0012), steel(0xc9ccd0, 0.5))); t.position.set(s * R, -leg - 0.007, 0); g.add(t);
    const l = new THREE.Mesh(new THREE.PlaneGeometry(0.016, 0.016), new THREE.MeshStandardMaterial({ map: H.canvasTex(128, 128, (c) => { c.clearRect(0, 0, 128, 128); c.fillStyle = "#fff"; c.font = "900 120px D, sans-serif"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(s < 0 ? "N" : "S", 64, 70); }), transparent: true, roughness: 0.5 })); l.position.set(s * R, -leg * 0.62, 0.01175); g.add(l); }
  K.add(g); return g; }

// ---------- steel pot (24 cm, real stock-pot proportions) + soup ----------
export const POT = new THREE.Group(); K.add(POT);   // origin: centre of the outside of the base
export const PR = 0.12, PH_ = 0.135;
export const heatU = { value: 0 }, heatH = { value: 0.05 };
const potMat = steel(0xd2d5d7, 0.5, { side: THREE.DoubleSide, metalness: 0.82 });
potMat.onBeforeCompile = (s) => { s.uniforms.uHeat = heatU; s.uniforms.uHH = heatH; s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vLP;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvLP = position;");
  s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vLP; uniform float uHeat, uHH;").replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
   { float k = uHeat * exp(-max(vLP.y, 0.0) / uHH); vec3 h = mix(vec3(0.5,0.02,0.0), vec3(1.0,0.32,0.03), smoothstep(0.25, 0.95, k)); totalEmissiveRadiance += h * k * 1.5; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.5,0.16,0.08), k * 0.75); }`); };
potMat.customProgramCacheKey = () => "potheat";
{ const p = [[0, 0], [PR - 0.012, 0], [PR - 0.004, 0.002], [PR, 0.008], [PR, 0.05], [PR, PH_ - 0.004], [PR + 0.005, PH_ - 0.001], [PR + 0.0065, PH_ + 0.002], [PR + 0.004, PH_ + 0.004], [PR - 0.001, PH_ + 0.001], [PR - 0.003, PH_ - 0.006], [PR - 0.003, 0.012], [PR - 0.012, 0.006], [0, 0.005]].map(([a, b]) => new THREE.Vector2(a, b));
  POT.add(sh(new THREE.Mesh(new THREE.LatheGeometry(p, 96), potMat)));
  for (const s of [-1, 1]) { const c = new THREE.CatmullRomCurve3([V(s * (PR - 0.002), 0.105, -0.036), V(s * (PR + 0.02), 0.107, -0.034), V(s * (PR + 0.036), 0.11, -0.022), V(s * (PR + 0.04), 0.111, 0), V(s * (PR + 0.036), 0.11, 0.022), V(s * (PR + 0.02), 0.107, 0.034), V(s * (PR - 0.002), 0.105, 0.036)]); POT.add(sh(new THREE.Mesh(new THREE.TubeGeometry(c, 40, 0.0042, 12), steel(0xd0d3d5, 0.4))));
    for (const z of [-0.036, 0.036]) { const f = sh(new THREE.Mesh(new RoundedBoxGeometry(0.004, 0.024, 0.02, 3, 0.0018), steel(0xd0d3d5, 0.4))); f.position.set(s * (PR + 0.001), 0.105, z); POT.add(f); } } }
const SG = new THREE.CircleGeometry(PR - 0.0035, 64, 0, TAU); { const n = 26, pos = [], idx = []; for (let r = 0; r <= n; r++) for (let a = 0; a < 64; a++) pos.push(Math.cos(a / 64 * TAU) * r / n * (PR - 0.0035), 0, Math.sin(a / 64 * TAU) * r / n * (PR - 0.0035)); for (let r = 0; r < n; r++) for (let a = 0; a < 64; a++) { const A = r * 64 + a, B = r * 64 + (a + 1) % 64, C = A + 64, D = B + 64; idx.push(A, B, C, B, D, C); } SG.deleteAttribute("uv"); SG.deleteAttribute("normal"); SG.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); SG.setIndex(idx); SG.computeVertexNormals(); }
export const soup = sh(new THREE.Mesh(SG, new THREE.MeshPhysicalMaterial({ color: 0xb4551a, roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.04, side: THREE.DoubleSide })), false, true); soup.position.y = 0.105; POT.add(soup);
H.reseed(21);
const bits = [...Array(34)].map((_, i) => { const a = H.rnd() * TAU, r = Math.sqrt(H.rnd()) * 0.1, kind = i % 3; const m = sh(new THREE.Mesh(kind === 0 ? new THREE.CylinderGeometry(0.011, 0.0115, 0.005, 20) : kind === 1 ? new RoundedBoxGeometry(0.013, 0.009, 0.012, 3, 0.002) : new THREE.SphereGeometry(0.0055, 14, 10), new THREE.MeshPhysicalMaterial({ color: [0xe8741c, 0xe9d9a0, 0x5d8f2a][kind], roughness: 0.4, clearcoat: 0.6 }))); POT.add(m); return { m, x: Math.cos(a) * r, z: Math.sin(a) * r, ph: H.rnd() * TAU }; });
const BN = 110, bub = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 14, 9), new THREE.MeshPhysicalMaterial({ color: 0xe0863c, roughness: 0.06, transparent: true, opacity: 0.55, clearcoat: 1 }), BN); bub.frustumCulled = false; POT.add(bub);
const bp = [...Array(BN)].map(() => ({ a: H.rnd() * TAU, r: Math.sqrt(H.rnd()) * 0.108, p: H.rnd(), s: 0.003 + H.rnd() * 0.007, f: 1.4 + H.rnd() * 1.6 }));
const _m = new THREE.Matrix4();
export function boil(t, k, jit = 0) { const P = SG.attributes.position; for (let i = 0; i < P.count; i++) { const x = P.getX(i), z = P.getZ(i); P.setY(i, 0.0022 * k * (Math.sin(x * 160 + t * 9) * Math.cos(z * 140 - t * 11) + 0.7 * Math.sin(x * 90 - z * 210 + t * 14)) + jit * 0.0011 * Math.sin(Math.hypot(x, z) * 420 - t * 60)); } P.needsUpdate = true; SG.computeVertexNormals();
  for (const b of bits) { b.m.position.set(b.x + 0.004 * k * Math.sin(t * 3 + b.ph), 0.105 + 0.003 * k * Math.sin(t * 8 + b.ph * 3), b.z + 0.004 * k * Math.cos(t * 2.6 + b.ph)); b.m.rotation.set(0.25 * Math.sin(b.ph) + 0.3 * k * Math.sin(t * 5 + b.ph), b.ph + t * 0.3 * k, 0.2 * Math.cos(b.ph)); }
  for (let i = 0; i < BN; i++) { const b = bp[i], q = (t * b.f + b.p) % 1, s = i / BN < k ? b.s * Math.min(1, q * 1.5) * (q > 0.92 ? 0 : 1) : 0; _m.makeScale(s || 1e-5, s * 0.8 || 1e-5, s || 1e-5).setPosition(Math.cos(b.a + Math.floor(t * b.f + b.p) * 2.4) * b.r, 0.1055, Math.sin(b.a + Math.floor(t * b.f + b.p) * 2.4) * b.r); bub.setMatrixAt(i, _m); } bub.instanceMatrix.needsUpdate = true; }
// steam: soft sprites that rise, spread and thin out
const puff = H.canvasTex(128, 128, (g) => { const r = g.createRadialGradient(64, 64, 2, 64, 64, 64); r.addColorStop(0, "rgba(255,255,255,.55)"); r.addColorStop(0.5, "rgba(255,255,255,.17)"); r.addColorStop(1, "rgba(255,255,255,0)"); g.clearRect(0, 0, 128, 128); g.fillStyle = r; g.fillRect(0, 0, 128, 128); });
const ST = [...Array(34)].map((_, i) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: puff, transparent: true, depthWrite: false, opacity: 0, color: 0xdfe6ea })); K.add(s); return { s, p: i / 34, a: H.rnd() * TAU, r: H.rnd() * 0.08, sp: 0.8 + H.rnd() * 0.5, rot: H.rnd() * 6 }; });
export function steam(t, k) { for (const e of ST) { const q = (t * 0.42 * e.sp + e.p) % 1; e.s.position.set(POT.position.x + Math.cos(e.a) * e.r + 0.05 * q * Math.sin(t * 0.9 + e.a * 3), POT.position.y + PH_ - 0.02 + q * 0.36, POT.position.z + Math.sin(e.a) * e.r); e.s.scale.setScalar(0.06 + q * 0.2); e.s.material.rotation = e.rot + t * 0.25; e.s.material.opacity = k * 0.42 * Math.min(1, q * 6) * (1 - q) ** 1.4; e.s.visible = k > 0.01 && POT.visible; } }

// ---------- wire stand (height h) ----------
export function makeStand(h, r = 0.1) { const g = new THREE.Group(), m = metal(0x33363a, 0.42), T = (pts, closed, rad = 0.0032) => g.add(sh(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, closed), 90, rad, 10, closed), m)));
  const ring = (R, y) => [...Array(24)].map((_, i) => V(Math.cos(i / 24 * TAU) * R, y, Math.sin(i / 24 * TAU) * R)); T(ring(r, h - 0.0035), true); if (h > 0.1) T(ring(r * 1.12, 0.05), true, 0.0024);
  for (let i = 0; i < 4; i++) { const a = Math.PI / 4 + i * Math.PI / 2, c = Math.cos(a), s = Math.sin(a); T([V(c * r, h - 0.0035, s * r), V(c * r * 1.05, h * 0.6, s * r * 1.05), V(c * r * 1.16, h * 0.12, s * r * 1.16), V(c * (r * 1.16 + 0.014), 0.0035, s * (r * 1.16 + 0.014))], false, 0.0036); }
  K.add(g); return g; }

// ---------- flat copper coil: one real spiral, 20 turns, 19 cm across ----------
export const COIL = new THREE.Group(); K.add(COIL); export const CR0 = 0.022, CR1 = 0.096, TURNS = 19;
const spiral = (u) => { const a = u * TURNS * TAU, r = lerp(CR0, CR1, u); return V(Math.cos(a) * r, 0, Math.sin(a) * r); };
class Sp extends THREE.Curve { getPoint(u, o = V()) { return o.copy(spiral(u)); } getPointAt(u, o) { return this.getPoint(u, o); } getTangentAt(u) { return this.getTangent(u); } }
export const coilMat = metal(0xc8713a, 0.3, { emissive: 0xffffff, emissiveIntensity: 0, clearcoat: 0.5, clearcoatRoughness: 0.2 });
export const coilGeo = new THREE.TubeGeometry(new Sp(), 1900, 0.00165, 8, false); COIL.add(sh(new THREE.Mesh(coilGeo, coilMat)));
export const coilN = coilGeo.index.count;
{ const lead = (p) => COIL.add(sh(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p), 60, 0.00165, 8), coilMat)));
  lead([V(CR1, 0, 0), V(CR1 + 0.004, -0.001, 0.02), V(CR1 + 0.03, -0.012, 0.045), V(0.24, -0.0195, 0.03), V(0.5, -0.0195, -0.05), V(1.1, -0.0195, -0.2)]); lead([V(CR0, 0, 0), V(CR0 + 0.004, -0.008, 0.004), V(0.05, -0.014, 0.012), V(0.12, -0.016, 0.03), V(0.24, -0.0195, 0.022), V(0.5, -0.0195, -0.06), V(1.1, -0.0195, -0.21)]); }
for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + 0.4; const b = sh(new THREE.Mesh(box(0.08, 0.016, 0.009, 0.002), matte(0x23262a, 0.55))); b.position.set(Math.cos(a) * 0.06, -0.0112, Math.sin(a) * 0.06); b.rotation.y = -a; COIL.add(b); }
// charges running along the wire
const CN = 130; export const chg = new THREE.InstancedMesh(new THREE.SphereGeometry(0.0021, 10, 8), H.glow(0x9fe4ff, 2.6), CN); chg.frustumCulled = false; COIL.add(chg);
export function charges(x, k) { chg.visible = k > 0.01; if (k > 0.01) for (let i = 0; i < CN; i++) { const u = (((i / CN + x) % 1) + 1) % 1, p = spiral(u); p.y += 0.0014; _m.makeScale(k, k, k).setPosition(p); chg.setMatrixAt(i, _m); } chg.instanceMatrix.needsUpdate = true; }
// field lines: dipole loops through the coil; B −1…1 sets brightness and direction (dots run the other way when it flips)
export const FIELD = new THREE.Group(); COIL.add(FIELD); const FLS = [], fm = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, toneMapped: false, vertexColors: true });
for (let a = 0; a < 10; a++) for (const [R, sc] of [[0.17, 0.62], [0.115, 0.7]]) { const pts = []; for (let i = 0; i <= 44; i++) { const th = 0.16 + (Math.PI - 0.32) * i / 44, r = R * Math.sin(th) ** 2, A = a / 10 * TAU + (R < 0.15 ? 0.31 : 0); pts.push(V(Math.cos(A) * (0.012 + r * Math.sin(th)), r * Math.cos(th) * sc * 1.9, Math.sin(A) * (0.012 + r * Math.sin(th)))); }
  const c = new THREE.CatmullRomCurve3(pts), g = new THREE.TubeGeometry(c, 60, 0.0009, 6), col = new Float32Array(g.attributes.position.count * 3); g.setAttribute("color", new THREE.BufferAttribute(col, 3)); const m = new THREE.Mesh(g, fm); m.frustumCulled = false; FIELD.add(m); FLS.push({ c, g, col }); }
const FD = 8, fd = new THREE.InstancedMesh(new THREE.SphereGeometry(0.0024, 8, 6), new THREE.MeshBasicMaterial({ toneMapped: false, transparent: true, depthWrite: false }), FLS.length * FD); fd.frustumCulled = false; FIELD.add(fd); for (let i = 0; i < FLS.length * FD; i++) fd.setColorAt(i, new THREE.Color(1, 1, 1));
const RED = new THREE.Color(2.2, 0.16, 0.12), BLU = new THREE.Color(0.12, 0.42, 2.4), _c = new THREE.Color();
export function field(B, k, ph) { FIELD.visible = k > 0.01; if (!FIELD.visible) return; const s = Math.abs(B) * k; fm.opacity = 0.75 * s; fd.material.opacity = Math.min(1, s * 1.3);
  const col = (y, o) => { const u = clamp(0.5 + (B >= 0 ? 1 : -1) * y * 14); o.copy(BLU).lerp(RED, u); };
  FLS.forEach((f, j) => { const P = f.g.attributes.position; for (let i = 0; i < P.count; i++) { col(P.getY(i), _c); f.col.set([_c.r, _c.g, _c.b], i * 3); } f.g.attributes.color.needsUpdate = true;
    for (let i = 0; i < FD; i++) { const u = (((i / FD + ph) % 1) + 1) % 1, p = f.c.getPoint(u), z = 0.5 + 0.5 * s; _m.makeScale(z, z, z).setPosition(p); fd.setMatrixAt(j * FD + i, _m); col(p.y, _c); fd.setColorAt(j * FD + i, _c); } }); fd.instanceMatrix.needsUpdate = true; fd.instanceColor.needsUpdate = true; }
export function coilTint(B, k) { coilMat.emissive.copy(BLU).lerp(RED, clamp(0.5 + B * 0.5)); coilMat.emissiveIntensity = k * (0.1 + 0.32 * Math.abs(B)); }

// ---------- eddy currents: electrons running in rings inside a metal sheet ----------
export function makeEddy(rings, n) { const N = rings.length * n, m = new THREE.InstancedMesh(new THREE.SphereGeometry(0.0023, 10, 8), H.glow(0x7fe0ff, 2.8), N); m.frustumCulled = false; K.add(m);
  return { m, upd(c, ph, k, sx = 1) { m.visible = k > 0.01; if (!m.visible) return; rings.forEach((r, j) => { for (let i = 0; i < n; i++) { const a = i / n * TAU + ph * (0.028 / r) * (j % 2 ? 1 : 1); _m.makeScale(k, k, k).setPosition(c.x + Math.cos(a) * r * sx, c.y, c.z + Math.sin(a) * r); m.setMatrixAt(j * n + i, _m); } }); m.instanceMatrix.needsUpdate = true; } }; }

// ---------- induction cooker ----------
export const HOB = new THREE.Group(); K.add(HOB); export const HH_ = 0.05;
export const hobGlass = new THREE.MeshPhysicalMaterial({ color: 0x08090b, roughness: 0.07, clearcoat: 1, clearcoatRoughness: 0.03, transparent: true, opacity: 1 });
{ const b = add(box(0.34, 0.036, 0.4, 0.01), matte(0x17191c, 0.45), 0, 0.02, 0.03, HOB); const g = add(box(0.335, 0.006, 0.395, 0.0025), hobGlass, 0, 0.0405 + 0.0055, 0.03, HOB); HOB.userData = { b, g };
  const im = new Image(); const t = H.canvasTex(1024, 1200, (c) => { c.clearRect(0, 0, 1024, 1200); c.strokeStyle = "rgba(225,232,238,.9)"; c.lineWidth = 7; c.beginPath(); c.arc(512, 510, 385, 0, TAU); c.stroke(); c.lineWidth = 4; for (let i = 0; i < 4; i++) { c.save(); c.translate(512, 510); c.rotate(i * Math.PI / 2 + Math.PI / 4); c.beginPath(); c.moveTo(330, 0); c.lineTo(385, 0); c.stroke(); c.restore(); }
    c.fillStyle = "rgba(225,232,238,.95)"; c.font = "800 58px D, sans-serif"; c.textAlign = "center"; c.fillText("ORBI", 512, 1010); c.font = "700 74px M, monospace"; c.fillText("−", 330, 1120); c.fillText("+", 694, 1120); c.fillStyle = "#ff3a1c"; c.fillText("9", 512, 1120); });
  const p = new THREE.Mesh(new THREE.PlaneGeometry(0.335, 0.393), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false })); p.rotation.x = -Math.PI / 2; p.position.set(0, 0.0493, 0.03); HOB.add(p); HOB.userData.p = p; }

// ---------- wall socket + plug (Type F, real 80 mm plate), off to the side of the kitchen ----------
export const SOCK = new THREE.Group(); SOCK.position.set(0, 1.3, -2.56); SOCK.visible = false; K.add(SOCK);
{ const w = new THREE.MeshPhysicalMaterial({ color: 0xf1efe9, roughness: 0.32, clearcoat: 0.5, clearcoatRoughness: 0.2 }); add(box(0.084, 0.084, 0.009, 0.004), w, 0, 0, 0.0045, SOCK);
  const L = (pts, m, z, p = SOCK) => { const o = add(new THREE.LatheGeometry(pts.map(([a, b]) => new THREE.Vector2(a, b)), 72), m, 0, 0, z, p); o.rotation.x = Math.PI / 2; return o; };
  add(box(0.066, 0.066, 0.006, 0.0025), w, 0, 0, 0.0095, SOCK);                                   // inner frame
  L([[0.0205, 0.001], [0.0212, 0.0024], [0.0232, 0.0024], [0.0242, 0.0008], [0.0242, 0]], w, 0.0125);   // rim of the round well
  L([[0.0204, 0.0004], [0.0196, -0.0002], [0.0190, 0.0002]], matte(0x3a3a3a, 0.8), 0.0125);           // shadow gap
  const PL = new THREE.Group(); SOCK.add(PL); SOCK.userData.plug = PL;
  L([[0, 0.024], [0.0100, 0.0238], [0.0148, 0.0222], [0.0172, 0.0185], [0.0182, 0.010], [0.0188, 0.0095], [0.0188, -0.004]], w, 0.0125, PL);
  const neck = new THREE.Shape(); neck.moveTo(-0.0135, 0); neck.bezierCurveTo(-0.0135, -0.014, -0.0068, -0.018, -0.0062, -0.034); neck.lineTo(0.0062, -0.034); neck.bezierCurveTo(0.0068, -0.018, 0.0135, -0.014, 0.0135, 0); neck.closePath();
  const ng = new THREE.ExtrudeGeometry(neck, { depth: 0.007, bevelEnabled: true, bevelSize: 0.0028, bevelThickness: 0.0028, bevelSegments: 6, curveSegments: 20 }); add(ng, w, 0, 0, 0.0245, PL);
  const rib = matte(0xe4e2dc, 0.5); for (let i = 0; i < 7; i++) add(new THREE.TorusGeometry(0.0056 - i * 0.00022, 0.0013, 8, 26), rib, 0, -0.0385 - i * 0.0033, 0.028, PL).rotation.x = Math.PI / 2;
  add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(0, -0.034, 0.028), V(0, -0.07, 0.028), V(0.004, -0.13, 0.034), V(0.02, -0.24, 0.05), V(0.05, -0.36, 0.09), V(0.1, -0.41, 0.2)]), 90, 0.0037, 14), w, 0, 0, 0, PL); }
export { add, box };
