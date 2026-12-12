// Shared world for the President's-car film: a real London street (Poly Haven HDRI "urban_street_04", CC0) projected
// onto a ground disc + sky dome, a shadow catcher, sun aligned with the photo, and the two licensed car models.
import { THREE, H } from "./kit/hd.js";
import { GLTFLoader } from "./kit/lib/jsm/loaders/GLTFLoader.js";
import { DRACOLoader } from "./kit/lib/jsm/loaders/DRACOLoader.js";
const { V } = H;
export const scene = H.scene;
H.floor.visible = false; H.backdrop.visible = false;
// ---- grounded panorama: a sphere whose lower half is flattened onto the ground at the photo's camera height ----
const CAMH = 1.7, R = 70;
const pano = new THREE.TextureLoader().load("kit/ph/urban_street_04/street.jpg"); pano.colorSpace = THREE.SRGBColorSpace; pano.anisotropy = 8;
const sg = new THREE.SphereGeometry(R, 256, 128); const p = sg.attributes.position;
for (let i = 0; i < p.count; i++) { const y = p.getY(i); if (y < -CAMH) { const k = -CAMH / y; p.setXYZ(i, p.getX(i) * k, -CAMH, p.getZ(i) * k); } }
sg.computeVertexNormals();
export const sky = new THREE.Mesh(sg, new THREE.MeshBasicMaterial({ map: pano, side: THREE.BackSide, depthWrite: false, toneMapped: false, fog: false }));
sky.position.y = CAMH; sky.renderOrder = -10; sky.material.color.setScalar(0.92); scene.add(sky);
export const setPanoYaw = (a) => (sky.rotation.y = a);
// shadow catcher on the photo road
export const ground = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.ShadowMaterial({ opacity: 0.55 })); ground.rotation.x = -Math.PI / 2; ground.position.y = 0.002; ground.receiveShadow = true; scene.add(ground);
// sun: high, from the photo's sun direction (set per film with setSun)
H.key.intensity = 3.2; H.key.color.setHex(0xfff3e0); H.hemi.intensity = 0.9; H.hemi.color.setHex(0xcfe0ff); H.hemi.groundColor.setHex(0x4a4640);
H.rimA.intensity = 0.6; H.rimB.intensity = 0.4;
export function setSun(az, el, target = V(0, 0, 0)) { H.key.position.set(target.x + Math.sin(az) * Math.cos(el) * 20, Math.sin(el) * 20, target.z + Math.cos(az) * Math.cos(el) * 20); H.key.target.position.copy(target); }
Object.assign(H.key.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6, near: 1, far: 50 }); H.key.shadow.camera.updateProjectionMatrix();
// ---- models ----
const draco = new DRACOLoader().setDecoderPath("kit/lib/jsm/libs/draco/gltf/");
const loader = new GLTFLoader().setDRACOLoader(draco);
const load = (u) => new Promise((ok, no) => loader.load(u, (g) => ok(g.scene), undefined, no));
/** a car normalised to: length along +x (front = +x), centred, wheels on y = 0, real length in metres */
async function car(url, length, yaw = 0) {
  const raw = await load(url); const g = new THREE.Group(); const inner = new THREE.Group(); inner.add(raw); g.add(inner);
  inner.rotation.y = yaw; inner.updateMatrixWorld(true);
  let b = new THREE.Box3().setFromObject(inner); const s = length / (b.max.x - b.min.x); inner.scale.setScalar(s); inner.updateMatrixWorld(true);
  b = new THREE.Box3().setFromObject(inner); inner.position.set(-(b.min.x + b.max.x) / 2, -b.min.y, -(b.min.z + b.max.z) / 2);
  const parts = {}; raw.traverse((o) => { if (o.name) parts[o.name] = o; if (o.isMesh) { o.castShadow = o.receiveShadow = true; o.frustumCulled = false; } });
  g.userData = { parts, size: new THREE.Box3().setFromObject(g).getSize(V()) };
  return g;
}
// ---- materials: replace the models' flat materials with physically based ones ----
export const MAT = {
  beastPaint: new THREE.MeshPhysicalMaterial({ color: 0x050608, metalness: 0.15, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.04 }),
  bluePaint: new THREE.MeshPhysicalMaterial({ color: 0xe0601a, metalness: 0.5, roughness: 0.36, clearcoat: 1, clearcoatRoughness: 0.06 }),
  glass: new THREE.MeshPhysicalMaterial({ color: 0x0d1418, metalness: 0.1, roughness: 0.04, transparent: true, opacity: 0.5, depthWrite: false, side: THREE.DoubleSide }),
  chrome: new THREE.MeshPhysicalMaterial({ color: 0xdfe3e8, metalness: 1, roughness: 0.12 }),
  alloy: new THREE.MeshPhysicalMaterial({ color: 0xc9ced4, metalness: 1, roughness: 0.28 }),
  rubber: new THREE.MeshStandardMaterial({ color: 0x141416, roughness: 0.92 }),
  plastic: new THREE.MeshPhysicalMaterial({ color: 0x0c0d0f, roughness: 0.35, clearcoat: 0.4 }),
  jetWhite: new THREE.MeshPhysicalMaterial({ color: 0xd4d8dc, metalness: 0.1, roughness: 0.4, clearcoat: 0.5, emissive: 0x2a2e33 }),
  chassis: new THREE.MeshPhysicalMaterial({ color: 0x1b1d20, metalness: 0.6, roughness: 0.55 }),
  lamp: new THREE.MeshPhysicalMaterial({ color: 0xe8eef2, metalness: 0.1, roughness: 0.05, clearcoat: 1, emissive: 0x202020 }),
  red: new THREE.MeshPhysicalMaterial({ color: 0x7a0a0c, emissive: 0x300000, roughness: 0.2, clearcoat: 1 }),
};
// no presidential seal or presidential flag in a marketing film (18 U.S.C. 713): door seal -> body paint, presidential flag -> US flag
let _flags = null;
function usFlags() { if (!_flags) { _flags = new THREE.TextureLoader().load("kit/models/beast/flags_us.png"); _flags.flipY = false; _flags.colorSpace = THREE.SRGBColorSpace; } return _flags; }
export function finish(g, kind) {
  g.traverse((o) => { if (!o.isMesh) return; const n = (o.material.name || "").toLowerCase();
    if (kind === "jet") { o.material = MAT.jetWhite; return; }
    if (kind === "chassis") { o.material = /disc|alum/.test(n) ? MAT.alloy : /glass/.test(n) ? o.material : MAT.chassis; return; }
    if (kind === "sedan" && n.startsWith("traffic")) { const b = new THREE.Box3().setFromObject(o); if ((b.min.x + b.max.x) / 2 > 0) { o.material = MAT.lamp; return; } }
    if (kind === "beast" && (/^logo/i.test(o.name) || /^(wheel|stering)_.*_(blue|yellow|red)_0$/.test(o.name))) { o.visible = false; return; }   // no carmaker crest (grille, boot, hubs, steering wheel): trademark
    if (kind === "beast") { if (n === "carpaint") o.material = MAT.beastPaint; else if (n === "windowglass") o.material = MAT.glass; else if (n === "chrome") o.material = MAT.chrome; else if (n === "tire") o.material = MAT.rubber; else if (n === "black") o.material = MAT.plastic; else if (n === "white") o.material = MAT.chrome; else if (n === "emblem") o.material = MAT.beastPaint; else if (n === "national_flags") { o.material = o.material.clone(); o.material.map = usFlags(); } }
    else { if (n.startsWith("car_paint")) o.material = MAT.bluePaint; else if (n.startsWith("glass")) o.material = MAT.glass; else if (n.startsWith("rubber")) o.material = MAT.rubber; else if (n.startsWith("aluminum")) o.material = MAT.alloy; else if (n.startsWith("plastic")) o.material = MAT.plastic; else if (n.startsWith("mirror")) o.material = MAT.chrome; else if (n.startsWith("traffic")) o.material = MAT.red; }
  });
  return g;
}
// ---- real asphalt (Poly Haven asphalt_02, CC0) over the photo road near the action, fading out into the photo ----
const TL = new THREE.TextureLoader(); const tx = (f, srgb) => { const t = TL.load("kit/ph/asphalt_02/" + f); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(9, 9); t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };
const asphaltMat = new THREE.MeshStandardMaterial({ map: tx("asphalt_02_diff_2k.jpg", true), normalMap: tx("asphalt_02_nor_gl_2k.jpg"), roughnessMap: tx("asphalt_02_rough_2k.jpg"), transparent: true, depthWrite: false, color: 0x8a8a8a });
asphaltMat.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace("#include <dithering_fragment>", "#include <dithering_fragment>\n { float rr = length(vWP.xz - uC); gl_FragColor.a *= 1.0 - smoothstep(9.0, 16.0, rr); }").replace("void main() {", "varying vec3 vWP; uniform vec2 uC;\nvoid main() {"); sh.vertexShader = sh.vertexShader.replace("void main() {", "varying vec3 vWP;\nvoid main() {").replace("#include <worldpos_vertex>", "#include <worldpos_vertex>\n vWP = (modelMatrix * vec4(transformed, 1.0)).xyz;"); sh.uniforms.uC = { value: new THREE.Vector2(0, 0) }; };
asphaltMat.customProgramCacheKey = () => "asphaltfade";
export const asphalt = new THREE.Mesh(new THREE.PlaneGeometry(36, 36), asphaltMat); asphalt.rotation.x = -Math.PI / 2; asphalt.position.y = 0.001; asphalt.receiveShadow = true; asphalt.renderOrder = -5; scene.add(asphalt);
export const MODELS = { car };

// ---- section cut: one plane shared by every car material (far away = no cut); back faces show a hatched section ----
export const CUT = new THREE.Plane(V(0, -1, 0), 1e4);
export const SEC = { value: 0 };
export function sectionable(root, color = 0xd8432c) {
  const done = new Set();
  root.traverse((o) => { if (!o.isMesh) return; for (const m of Array.isArray(o.material) ? o.material : [o.material]) { if (done.has(m)) continue; done.add(m);
    if (m.userData.sec) continue; m.userData.sec = true; m.clippingPlanes = [CUT]; m.clipShadows = true; if (m.transparent) continue; m.side = THREE.DoubleSide; m.shadowSide = THREE.FrontSide;
    const prev = m.onBeforeCompile; m.onBeforeCompile = (sh, rr) => { prev.call(m, sh, rr); sh.uniforms.uSec = SEC; sh.uniforms.uSecC = { value: new THREE.Color(m.userData.secColor ?? color) };
      sh.fragmentShader = "uniform float uSec; uniform vec3 uSecC;\n" + sh.fragmentShader.replace("#include <opaque_fragment>", `
        if (!gl_FrontFacing && uSec > 0.5) { float hz = step(0.55, fract((gl_FragCoord.x + gl_FragCoord.y) / 14.0)); outgoingLight = mix(uSecC, uSecC * 0.7, hz) * 0.9; }
        #include <opaque_fragment>`); };
    const pk = m.customProgramCacheKey; m.customProgramCacheKey = () => "sec|" + pk.call(m); m.needsUpdate = true; } });
}
/** cut everything on the far side of a plane: normal n points to the part that STAYS; p = a point on the plane */
export function cutAt(n, p) { CUT.setFromNormalAndCoplanarPoint(n.clone().normalize(), p); SEC.value = 1; }
export function noCut() { CUT.set(V(0, -1, 0), 1e4); SEC.value = 0; }

// ---- rig: wheels that roll and squash (own pivots, geometry baked), doors on hinges, optional taller body ----
export function rig(g, { wheels = [], yScale = 1, doors = {} } = {}) {
  const inner = g.children[0]; g.updateMatrixWorld(true);
  const W = {};
  for (const pre of wheels) {
    const ms = []; inner.traverse((o) => { if (o.isMesh && o.name.startsWith(pre)) ms.push(o); });
    const b = new THREE.Box3(); ms.forEach((m) => b.expandByObject(m)); const c = b.getCenter(V()); const r = (b.max.y - b.min.y) / 2;
    const pv = new THREE.Group(); pv.position.copy(c); g.add(pv); const spin = new THREE.Group(); pv.add(spin);
    const sq = new THREE.Group(); pv.add(sq); const tspin = new THREE.Group(); sq.add(tspin);
    for (const m of ms) { const geo = m.geometry.clone().applyMatrix4(m.matrixWorld); geo.translate(-c.x, -c.y, -c.z); const nm = new THREE.Mesh(geo, m.material); nm.castShadow = nm.receiveShadow = true; nm.name = m.name; nm.visible = m.visible;
      (m.material === MAT.rubber ? tspin : spin).add(nm); m.visible = false; }
    W[pre] = { pv, spin, sq, tspin, r, c: c.clone() };
  }
  inner.scale.y *= yScale; inner.position.y *= yScale; inner.updateMatrixWorld(true);
  const D = {};
  for (const [pre, side] of Object.entries(doors)) {
    const ms = []; inner.traverse((o) => { if (o.isMesh && o.name.startsWith(pre)) ms.push(o); });
    const b = new THREE.Box3(); ms.forEach((m) => b.expandByObject(m));
    const pv = new THREE.Group(); pv.position.set(b.max.x, 0, side < 0 ? b.min.z : b.max.z); g.add(pv); pv.updateMatrixWorld(true);
    ms.forEach((m) => pv.attach(m)); D[pre] = { pv, side, box: b };
  }
  g.userData.W = W; g.userData.D = D; g.userData.inner = inner; g.userData.y0 = inner.position.y; g.userData.yaw = inner.rotation.y;
  g.userData.size = new THREE.Box3().setFromObject(g).getSize(V());
  return g;
}
/** wheel state: roll distance (m), squash 0..1 (flat tyre), body drop (m) */
export function wheelSet(g, key, { roll = 0, flat = 0 } = {}) { const w = g.userData.W[key]; if (!w) return;
  w.spin.rotation.z = w.tspin.rotation.z = -roll / w.r; const drop = flat * w.r * 0.14; w.pv.position.y = w.c.y - drop;
  w.sq.scale.set(1 + flat * 0.05, (w.r - drop) / w.r, 1 + flat * 0.06); }
export function bodyDrop(g, d) { g.userData.inner.position.y = g.userData.y0 - d; }

// ---- x-ray: swap a model's materials for a glowing ghost (and back) ----
export const ghost = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  uniforms: { uK: { value: 1 }, uC: { value: new THREE.Color(0x7fc4ff) } },
  vertexShader: `varying vec3 vN, vV; void main(){ vec4 mv = modelViewMatrix * vec4(position,1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`,
  fragmentShader: `uniform float uK; uniform vec3 uC; varying vec3 vN, vV; void main(){ float f = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 2.2); gl_FragColor = vec4(uC * (0.025 + 0.55 * f) * uK, 1.0); }` });
export function xray(root, on, keep = () => false) {
  root.traverse((o) => { if (!o.isMesh) return; if (o.userData.mat0 === undefined) o.userData.mat0 = o.material;
    o.material = on && !keep(o) ? ghost : o.userData.mat0; o.castShadow = !(on && !keep(o)); });
}
export { load };
