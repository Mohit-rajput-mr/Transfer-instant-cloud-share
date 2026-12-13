// The gas-station film's world: open West Texas plains (Poly Haven sky "kloofendal_48d_partly_cloudy_puresky" + ground
// "withered_grass" / "aerial_grass_rock", CC0), a four-lane divided highway, the licensed models (pump, canopy and shop,
// cars, pickup, school bus, EV charger, cowboy hat) and the parts built here at real size (tank, pipes, travel center,
// car wash tunnel, canopies, signs, flag). Units: metres. x runs along the highway (east = +x), the site is north (−z).
import { THREE, H } from "./kit/hd.js";
import { GLTFLoader } from "./kit/lib/jsm/loaders/GLTFLoader.js";
import { DRACOLoader } from "./kit/lib/jsm/loaders/DRACOLoader.js";
import { mergeGeometries } from "./kit/lib/jsm/utils/BufferGeometryUtils.js";
const { V } = H;
export const scene = H.scene;
H.floor.visible = false; H.backdrop.visible = false;
H.cam.far = 6000; H.cam.near = 0.4;   // near 0.4 (not 0.05): depth precision far away, so the road never flickers under the grass H.cam.updateProjectionMatrix();

// ---------- sky + haze ----------
const TL = new THREE.TextureLoader();
const skyT = TL.load("kit/ph/kloofendal_43d_clear_puresky/sky4k.jpg"); skyT.colorSpace = THREE.SRGBColorSpace; skyT.mapping = THREE.EquirectangularReflectionMapping;
export const sky = new THREE.Mesh(new THREE.SphereGeometry(5000, 64, 32), new THREE.MeshBasicMaterial({ map: skyT, side: THREE.BackSide, depthWrite: false, fog: false, toneMapped: false }));
sky.material.color.setScalar(1.0); sky.renderOrder = -10; scene.add(sky);
scene.fog = new THREE.Fog(0xd8d3c4, 800, 5200);   // pale, warm heat haze

// ---------- light: high Texas sun ----------
H.key.intensity = 4.6; H.key.color.setHex(0xfff1d8); H.hemi.intensity = 0.9; H.hemi.color.setHex(0xdbe8ff); H.hemi.groundColor.setHex(0xa88a5c); H.r.toneMappingExposure = 0.98;
H.rimA.intensity = 0; H.rimB.intensity = 0; H.key.shadow.mapSize.set(4096, 4096); H.key.shadow.map?.dispose(); H.key.shadow.map = null;
const SUN = V(0.42, 0.86, 0.30).normalize();   // high noon-ish Texas sun: short, hard shadows
/** aim the sun's shadow box at a point, sized for what the camera sees (r metres) */
export function sunAt(c, r) {
  H.key.position.copy(c).addScaledVector(SUN, Math.max(60, r * 3)); H.key.target.position.copy(c);
  const s = H.key.shadow.camera; s.left = -r; s.right = r; s.top = r; s.bottom = -r; s.near = 1; s.far = Math.max(200, r * 7); s.updateProjectionMatrix();
  H.key.shadow.bias = -0.0002 * Math.max(1, r / 15); H.key.shadow.normalBias = 0.02 * Math.max(1, r / 20);
}

// ---------- textures ----------
const tx = (f, rep, srgb) => { const t = TL.load(f); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep, rep); t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };
const pbr = (name, rep, extra = {}) => new THREE.MeshStandardMaterial({ map: tx(`kit/ph/${name}/${name}_diff_2k.jpg`, rep, true), normalMap: tx(`kit/ph/${name}/${name}_nor_gl_2k.jpg`, rep), roughnessMap: tx(`kit/ph/${name}/${name}_rough_2k.jpg`, rep), ...extra });

// ground: dry grass close up, the aerial grass-and-rock photo over it at a large scale so the plains never tile visibly
const G = 8000;
const groundM = pbr("withered_grass", G / 6, { color: 0xffffff });
const aerial = tx("kit/ph/aerial_grass_rock/aerial_grass_rock_diff_2k.jpg", G / 140, true);
groundM.onBeforeCompile = (sh) => {
  sh.uniforms.uAer = { value: aerial }; sh.uniforms.uRep = { value: G / 140 };
  sh.fragmentShader = "uniform sampler2D uAer; uniform float uRep;\n" + sh.fragmentShader.replace("#include <map_fragment>", `#include <map_fragment>
    vec3 aer = texture2D(uAer, vMapUv * uRep / ${(G / 6).toFixed(1)}).rgb; vec3 aer2 = texture2D(uAer, vMapUv * uRep / ${(G / 6).toFixed(1)} * 0.17).rgb;
    diffuseColor.rgb = mix(diffuseColor.rgb, aer * 1.25, 0.45) * mix(vec3(1.0), aer2 * 1.5, 0.3);`);
};
groundM.customProgramCacheKey = () => "gasground";
groundM.polygonOffset = true; groundM.polygonOffsetFactor = 2; groundM.polygonOffsetUnits = 4;   // the plain sits behind every slab and paint line
export const ground = new THREE.Mesh(new THREE.PlaneGeometry(G, G, 200, 200), groundM); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);

export const MAT = {
  asphalt: pbr("clean_asphalt", 1, { color: 0x8c8c8c }),
  concrete: pbr("concrete_pavement", 1, { color: 0xd2cec6 }),
  white: new THREE.MeshStandardMaterial({ color: 0xf2f2ee, roughness: 0.55 }),
  paintW: new THREE.MeshStandardMaterial({ color: 0xe9e9e2, roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -2 }),
  paintY: new THREE.MeshStandardMaterial({ color: 0xe0b42a, roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -2 }),
  steel: new THREE.MeshPhysicalMaterial({ color: 0xb8bec4, metalness: 0.9, roughness: 0.35 }),
  galv: new THREE.MeshPhysicalMaterial({ color: 0x9aa0a4, metalness: 0.8, roughness: 0.5 }),
  dark: new THREE.MeshStandardMaterial({ color: 0x23262a, roughness: 0.6 }),
  glass: new THREE.MeshPhysicalMaterial({ color: 0x1b2a33, metalness: 0.2, roughness: 0.05, clearcoat: 1, envMapIntensity: 1.4 }),
  fuel: new THREE.MeshStandardMaterial({ color: 0xffb12a, emissive: 0xff8a00, emissiveIntensity: 1.6, roughness: 0.4 }),
  tankSteel: new THREE.MeshPhysicalMaterial({ color: 0x3a6b4a, metalness: 0.4, roughness: 0.45, clearcoat: 0.3 }),
  soil: new THREE.MeshStandardMaterial({ color: 0x7a5a3a, roughness: 0.95 }),
};
// ground section texture for the cut (packed soil, a little gravel)
MAT.soil.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace("#include <map_fragment>", `#include <map_fragment>
  { vec2 q = gl_FragCoord.xy * 0.11; float n = fract(sin(dot(floor(q), vec2(12.9898, 78.233))) * 43758.5453); diffuseColor.rgb *= 0.82 + 0.3 * n; }`); };

// slabs and the plain are split into ≤20/40 m cells: one 7 km triangle lost depth precision near the camera (the road vanished under the grass)
/** asphalt / concrete slab with world-scaled texture: w (x) × d (z), centred at (x, z), top at y */
export function slab(mat, w, d, x, z, y = 0.02, tile = 6) {
  const m = mat.clone(); for (const k of ["map", "normalMap", "roughnessMap"]) if (m[k]) { m[k] = m[k].clone(); m[k].repeat.set(w / tile, d / tile); m[k].needsUpdate = true; }
  const s = new THREE.Mesh(new THREE.BoxGeometry(w, 0.12, d, Math.min(400, Math.ceil(w / 20)), 1, Math.min(400, Math.ceil(d / 20))), m); s.position.set(x, y - 0.06, z); s.receiveShadow = true; scene.add(s); return s;
}
/** a painted line on the ground (instanced dashes): from (x0,z0) to (x1,z1), width w, dash / gap lengths */
export function line(mat, x0, z0, x1, z1, w = 0.15, dash = 0, gap = 0, y = 0.03) {
  const L = Math.hypot(x1 - x0, z1 - z0), a = Math.atan2(z1 - z0, x1 - x0);
  const n = dash ? Math.floor(L / (dash + gap)) : 1, len = dash || L;
  const m = new THREE.InstancedMesh(new THREE.PlaneGeometry(len, w), mat, n); const o = new THREE.Object3D();
  for (let i = 0; i < n; i++) { const s = dash ? i * (dash + gap) + dash / 2 : L / 2; o.position.set(x0 + Math.cos(a) * s, y, z0 + Math.sin(a) * s); o.rotation.set(-Math.PI / 2, 0, -a); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }
  m.receiveShadow = true; scene.add(m); return m;
}

// ---------- the highway: I-10 style, two 2-lane carriageways (3.7 m lanes, 3 m shoulders) and a grass median ----------
export const HW = { z: 46, lane: 3.7, len: 7000 };
for (const side of [-1, 1]) {
  const zc = HW.z + side * 11.5; slab(MAT.asphalt, HW.len, 13.4, 0, zc, 0.03, 8);
  const zin = zc - side * 6.7 + side * 0.6, zout = zc + side * 6.7 - side * 3.0;
  line(MAT.paintY, -HW.len / 2, zin, HW.len / 2, zin, 0.15);                     // yellow edge line by the median
  line(MAT.paintW, -HW.len / 2, zout, HW.len / 2, zout, 0.15);                   // white edge line by the shoulder
  line(MAT.paintW, -1500, (zin + zout) / 2, 1500, (zin + zout) / 2, 0.12, 3.05, 9.15);   // 10 ft dashes, 30 ft gaps
}
// the exit lane + driveway into the site (north side carriageway is eastbound... drivers exit at x ≈ −60)
slab(MAT.asphalt, 14, 26, -40, 26, 0.03, 8);
slab(MAT.asphalt, 14, 26, 40, 26, 0.03, 8);

// ---------- loaders ----------
const draco = new DRACOLoader().setDecoderPath("kit/lib/jsm/libs/draco/gltf/");
const loader = new GLTFLoader().setDRACOLoader(draco);
export const load = (u) => new Promise((ok, no) => loader.load(u, (g) => ok(g.scene), undefined, no));
export function prep(o) { o.traverse((m) => { if (m.isMesh) { m.castShadow = m.receiveShadow = true; } }); return o; }

/** split a model whose meshes are merged across several objects (one mesh per material) into one group per object:
 *  every triangle goes to the nearest of the given centres (x, z) within r. Returns groups centred at the origin. */
export function splitByCentres(root, centres, r) {
  root.updateMatrixWorld(true);
  const parts = centres.map(() => new Map());
  root.traverse((m) => {
    if (!m.isMesh || /cylinder/i.test(m.name)) return; const g = floatGeo(m.geometry); g.applyMatrix4(m.matrixWorld);
    const p = g.attributes.position, n = p.count / 3, keep = centres.map(() => []);
    for (let i = 0; i < n; i++) {
      const cx = (p.getX(3 * i) + p.getX(3 * i + 1) + p.getX(3 * i + 2)) / 3, cz = (p.getZ(3 * i) + p.getZ(3 * i + 1) + p.getZ(3 * i + 2)) / 3;
      let best = -1, bd = r * r; centres.forEach((c, k) => { const d = (cx - c[0]) ** 2 + (cz - c[1]) ** 2; if (d < bd) { bd = d; best = k; } });
      if (best >= 0) keep[best].push(i);
    }
    keep.forEach((ids, k) => {
      if (!ids.length) return; const ng = new THREE.BufferGeometry();
      for (const [name, a] of Object.entries(g.attributes)) { const arr = new a.array.constructor(ids.length * 3 * a.itemSize);
        ids.forEach((tri, j) => { for (let v = 0; v < 3; v++) for (let c = 0; c < a.itemSize; c++) arr[(j * 3 + v) * a.itemSize + c] = a.array[(tri * 3 + v) * a.itemSize + c]; });
        ng.setAttribute(name, new THREE.BufferAttribute(arr, a.itemSize, a.normalized)); }
      ng.translate(-centres[k][0], 0, -centres[k][1]);
      const list = parts[k].get(m.material) || []; list.push(ng); parts[k].set(m.material, list);
    });
  });
  return parts.map((mp) => { const grp = new THREE.Group(); for (const [mat, gs] of mp) { const mm = new THREE.Mesh(mergeGeometries(gs), mat); mm.castShadow = mm.receiveShadow = true; grp.add(mm); } return grp; });
}

/** turn a group so its long axis runs along +x (PCA of its vertices in x-z); flip=true turns it 180° more */
export function alongX(grp, flip = false) {
  let sxx = 0, szz = 0, sxz = 0, n = 0;
  grp.traverse((m) => { if (!m.isMesh) return; const p = m.geometry.attributes.position; for (let i = 0; i < p.count; i += 7) { const x = p.getX(i), z = p.getZ(i); sxx += x * x; szz += z * z; sxz += x * z; n++; } });
  const a = 0.5 * Math.atan2(2 * sxz, sxx - szz) + (flip ? Math.PI : 0);
  const out = new THREE.Group(); out.add(grp); grp.rotation.y = a;   // rotate the long axis onto +x
  return out;
}
/** wrap a model so its footprint is centred, its base sits on y = 0 and its length along x is L metres */
export function fit(obj, L, axis = "x") {
  const g = new THREE.Group(); g.add(obj); g.updateMatrixWorld(true);
  let b = new THREE.Box3().setFromObject(obj, true); const sz = b.getSize(V());
  if (L) obj.scale.multiplyScalar(L / (axis === "x" ? sz.x : axis === "z" ? sz.z : sz.y)); g.updateMatrixWorld(true);
  b = new THREE.Box3().setFromObject(obj, true); obj.position.x -= (b.min.x + b.max.x) / 2; obj.position.z -= (b.min.z + b.max.z) / 2; obj.position.y -= b.min.y;
  g.userData.size = new THREE.Box3().setFromObject(g, true).getSize(V()); return g;
}

// ---------- canvas signs ----------
export function signTex(w, h, draw) { const c = document.createElement("canvas"); c.width = w; c.height = h; const g = c.getContext("2d"); draw(g, w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }
export const img = (s) => new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = s; });
export const mergeGeo = (gs) => mergeGeometries(gs.map((g) => { for (const k of Object.keys(g.attributes)) if (!["position", "normal", "uv"].includes(k)) g.deleteAttribute(k); if (!g.attributes.uv) g.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2)); if (!g.attributes.normal) g.computeVertexNormals(); return g; }));
/** concrete wall/stone material tiled for a w × h face */
export function pbrConcrete(w, h, tile = 3) { const m = MAT.concrete.clone(); for (const k of ["map", "normalMap", "roughnessMap"]) { m[k] = m[k].clone(); m[k].repeat.set(w / tile, h / tile); m[k].needsUpdate = true; } m.color = new THREE.Color(0xb9a58a); return m; }
/** a flat slab mesh (not added to the scene): w along x, d along z */
export function slabMesh(mat, w, d, tile = 6) { const m = mat.clone(); for (const k of ["map", "normalMap", "roughnessMap"]) if (m[k]) { m[k] = m[k].clone(); m[k].repeat.set(w / tile, d / tile); m[k].needsUpdate = true; }
  const s = new THREE.Mesh(new THREE.BoxGeometry(w, 0.12, d, Math.min(400, Math.ceil(w / 20)), 1, Math.min(400, Math.ceil(d / 20))), m); s.position.y = -0.04; s.receiveShadow = true; return s; }
/** float copy of a geometry (quantized / normalized attributes → Float32), non-indexed */
export function floatGeo(geo) {
  const g = geo.index ? geo.toNonIndexed() : geo.clone();
  for (const [k, a] of Object.entries(g.attributes)) { if (a.array instanceof Float32Array && !a.normalized && !a.isInterleavedBufferAttribute) continue;
    const n = a.count, s = a.itemSize, f = new Float32Array(n * s);
    for (let i = 0; i < n; i++) for (let c = 0; c < s; c++) f[i * s + c] = a.getComponent ? a.getComponent(i, c) : [a.getX(i), a.getY(i), a.getZ(i), a.getW(i)][c];
    g.setAttribute(k, new THREE.BufferAttribute(f, s)); }
  return g;
}

// ---------- sky reflections: every material reflects the real sky (sharp on glass / paint, blurred on rough things) ----------
// Replaces the kit's studio environment: an equirect lookup of the same sky (two blur levels) + the sunlit ground below the
// horizon. Cheap on the CPU renderer (two texture reads), unlike a PMREM.
const skyImg = await new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.src = "kit/ph/kloofendal_43d_clear_puresky/sky4k.jpg"; });
const envTex = (w, h, blur) => { const c = document.createElement("canvas"); c.width = w; c.height = h; const g = c.getContext("2d"); g.filter = `blur(${blur}px)`; g.drawImage(skyImg, -blur * 2, -blur * 2, w + blur * 4, h + blur * 4);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; return t; };
const SKY = { uSkyS: { value: envTex(1024, 512, 0) }, uSkyB: { value: envTex(128, 64, 6) }, uEnvI: { value: 1.0 } };
const ENV = `uniform sampler2D uSkyS, uSkyB; uniform float uEnvI;
vec3 skyAt(vec3 d, float r){
  vec2 uv = vec2(atan(d.z, -d.x) / 6.2831853 + 0.5, 0.5 + asin(clamp(d.y, -1.0, 1.0)) / 3.14159265);
  uv.y = max(uv.y, 0.5);
  vec3 s = mix(texture2D(uSkyS, uv).rgb, texture2D(uSkyB, uv).rgb, smoothstep(0.08, 0.55, r));
  vec3 gnd = vec3(0.50, 0.42, 0.30);
  return mix(gnd, s * 1.15, smoothstep(-0.08, 0.04, d.y)) * uEnvI;
}`;
export function skyEnvAll() {
  scene.traverse((o) => { const ms = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : [];
    for (const m of ms) { if (!m.isMeshStandardMaterial || m.userData.studio) continue; m.userData.studio = true;
      const prev = m.onBeforeCompile, pk = m.customProgramCacheKey;
      m.onBeforeCompile = (sh, rr) => { prev && prev.call(m, sh, rr); Object.assign(sh.uniforms, SKY);
        sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\n" + ENV).replace("#include <lights_fragment_maps>", `#include <lights_fragment_maps>
        { vec3 nW = normalize(inverseTransformDirection(geometryNormal, viewMatrix));
          vec3 rW = normalize(inverseTransformDirection(reflect(-geometryViewDir, geometryNormal), viewMatrix));
          iblIrradiance += 3.14159 * skyAt(nW, 1.0) * 0.30;
          radiance += skyAt(rW, material.roughness);
          #ifdef USE_CLEARCOAT
          clearcoatRadiance += skyAt(normalize(inverseTransformDirection(reflect(-geometryViewDir, geometryClearcoatNormal), viewMatrix)), material.clearcoatRoughness);
          #endif
        }`); };
      m.customProgramCacheKey = () => "sky|" + (pk ? pk.call(m) : ""); m.needsUpdate = true; } });
}

// ---------- heat: shimmer just above the horizon + a warm, sun-bleached grade ----------
import { ShaderPass } from "./kit/lib/jsm/postprocessing/ShaderPass.js";
export const heat = new ShaderPass({
  uniforms: { tDiffuse: { value: null }, uT: { value: 0 }, uHz: { value: 0.5 }, uAmt: { value: 1 } },
  vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
  fragmentShader: `uniform sampler2D tDiffuse; uniform float uT, uHz, uAmt; varying vec2 vUv;
  void main(){ float m = exp(-pow((vUv.y - uHz) / 0.035, 2.0)) * uAmt;
    vec2 uv = vUv + vec2(sin(vUv.y * 900.0 + uT * 9.0) * 0.0009, sin(vUv.x * 300.0 + uT * 6.0) * 0.0006) * m;
    vec3 c = texture2D(tDiffuse, uv).rgb;
    c = mix(c, c * vec3(1.06, 1.0, 0.9), 0.7);                     // warm
    float l = dot(c, vec3(0.299, 0.587, 0.114)); c = mix(vec3(l), c, 1.08);   // a little more saturation
    c = (c - 0.5) * 1.05 + 0.5;                                    // a little more contrast
    gl_FragColor = vec4(c, 1.0); }`,
});
H.comp.insertPass(heat, H.comp.passes.indexOf(H.grade));
