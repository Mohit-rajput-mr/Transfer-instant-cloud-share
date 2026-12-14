// Skins for the kit models that came without colour or texture (owner 2026-12-14: "some of them have no colour, detail or skin
// layer: add those"). Most of those meshes also have no UVs, so the skin is triplanar in the model's OWN space (it moves with the
// model: no swimming textures on the moving destroyer), with Poly Haven CC0 photo textures for colour, bumps and roughness, plus
// procedural grime: dirt gathering low, rust streaks running down, chipped paint on edges (from the normal-map curvature).
import { THREE } from "./kit/hd.js";

const TL = new THREE.TextureLoader(); const tcache = {};
function tex(name, kind, srgb) { const k = name + kind; if (tcache[k]) return tcache[k];
  const t = TL.load(`kit/ph/${name}/${name}_${kind}_1k.jpg`); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return (tcache[k] = t); }
export const PH = (name) => ({ d: tex(name, "diff", true), n: tex(name, "nor_gl"), r: tex(name, "rough") });

/** a weathered material: tint × photo texture (triplanar in object space, `scale` tiles per model unit), rust/grime overlay */
export function weathered({ base = "painted_metal_shutter", tint = 0x6c7078, metal = 0.3, rough = 1.0, scale = 0.5, rust = 0.25, grime = 0.4, rustTex = "rusty_metal_02", unit = 1, side = THREE.FrontSide, keepUV = null } = {}) {
  const B = PH(base), R = PH(rustTex);
  const m = new THREE.MeshStandardMaterial({ color: tint, metalness: metal, roughness: rough, side, map: B.d, normalMap: B.n, roughnessMap: B.r });
  const U = { tRd: { value: R.d }, uS: { value: scale * unit }, uRust: { value: rust }, uGrime: { value: grime }, uUV: { value: keepUV ? 1 : 0 } };
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vOP; varying vec3 vON;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvOP = position; vON = normal;");
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", `#include <common>
varying vec3 vOP; varying vec3 vON; uniform sampler2D tRd; uniform float uS, uRust, uGrime;
vec3 W3; vec2 P0, P1, P2;
vec4 tp(sampler2D t){ return texture2D(t, P0) * W3.x + texture2D(t, P1) * W3.y + texture2D(t, P2) * W3.z; }
float hh(vec3 p){ return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
float nz(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
  return mix(mix(mix(hh(i), hh(i+vec3(1,0,0)), f.x), mix(hh(i+vec3(0,1,0)), hh(i+vec3(1,1,0)), f.x), f.y),
             mix(mix(hh(i+vec3(0,0,1)), hh(i+vec3(1,0,1)), f.x), mix(hh(i+vec3(0,1,1)), hh(i+vec3(1,1,1)), f.x), f.y), f.z); }`)
      .replace("#include <map_fragment>", `
  vec3 on = normalize(vON); W3 = pow(abs(on), vec3(4.0)); W3 /= (W3.x + W3.y + W3.z);
  vec3 sp = vOP * uS; P0 = sp.zy; P1 = sp.xz; P2 = sp.xy;
  vec4 bc = tp(map); float g = 0.299 * bc.r + 0.587 * bc.g + 0.114 * bc.b;
  vec3 col = diffuseColor.rgb * (0.55 + 0.9 * g);                          // the photo's detail under our paint colour
  float n1 = nz(vOP * uS * 3.0), n2 = nz(vOP * uS * 11.0 + 7.0);
  float streak = nz(vec3(vOP.x * uS * 9.0, vOP.y * uS * 0.8, vOP.z * uS * 9.0));   // rust runs: long vertically
  float rk = clamp(smoothstep(0.62, 0.9, n1 * 0.6 + streak * 0.55 + n2 * 0.2) * uRust * 2.0, 0.0, 1.0);
  col = mix(col, tp(tRd).rgb * vec3(0.9, 0.75, 0.62), rk);
  float gk = uGrime * (0.35 + 0.65 * smoothstep(0.3, 0.8, n1)) * (0.6 + 0.4 * (1.0 - clamp(on.y, 0.0, 1.0)));
  col *= 1.0 - 0.45 * gk;
  diffuseColor.rgb = col;`)
      .replace("#include <normal_fragment_maps>", `{ vec3 mapN = tp(normalMap).xyz * 2.0 - 1.0; mapN.xy *= normalScale;
  vec3 t1 = normalize(cross(normal, abs(normal.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0))); vec3 t2 = cross(normal, t1);
  normal = normalize(t1 * mapN.x + t2 * mapN.y + normal * mapN.z); }`)
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor = roughness * tp(roughnessMap).g;")
      .replace("#include <metalnessmap_fragment>", "float metalnessFactor = metalness * (1.0 - 0.8 * rk);");
  };
  m.customProgramCacheKey = () => "weathered";
  return m;
}

const swap = (root, fn) => root.traverse((o) => { if (!o.isMesh) return;
  if (Array.isArray(o.material)) o.material = o.material.map((m) => fn(m, o) || m); else o.material = fn(o.material, o) || o.material; });
const unitOf = (root) => { const s = new THREE.Vector3(); root.updateMatrixWorld(true); let k = 1; root.traverse((o) => { if (o.isMesh && k === 1) { o.matrixWorld.decompose(new THREE.Vector3(), new THREE.Quaternion(), s); k = s.x; } }); return k; };

/** MG42: dark parkerised (phosphate) steel, black bakelite, walnut, brass ammo, olive sling, all worn at the edges */
export function skinMG42(root) {
  const u = unitOf(root);
  const steel = weathered({ base: "metal_plate", tint: 0x2e2f30, metal: 0.75, rough: 0.9, scale: 2.2, rust: 0.06, grime: 0.5, unit: u });
  const bake = weathered({ base: "painted_metal_shutter", tint: 0x1b1a18, metal: 0.05, rough: 0.7, scale: 3, rust: 0, grime: 0.3, unit: u });
  const wood = weathered({ base: "rough_wood", tint: 0x6a4428, metal: 0, rough: 0.8, scale: 1.4, rust: 0, grime: 0.5, unit: u });
  const brass = new THREE.MeshStandardMaterial({ color: 0xb08a45, metalness: 1, roughness: 0.35 });
  const olive = weathered({ base: "rough_wood", tint: 0x4d5233, metal: 0, rough: 1, scale: 4, rust: 0, grime: 0.6, unit: u });
  swap(root, (m) => ({ stell: steel, "h-190": bake, wood_walnut: wood, copper: brass, olive })[m.name]);
  return { steel };
}
/** the 250-round belt box: field-grey painted steel, chipped, rusty edges */
export function skinBeltBox(root) { const u = unitOf(root);
  const m = weathered({ base: "painted_metal_shutter", tint: 0x5a5d50, metal: 0.4, rough: 0.95, scale: 3, rust: 0.35, grime: 0.5, unit: u });
  swap(root, () => m); }
/** Czech hedgehog edges: rusty rolled steel (the textured part keeps its own rust) */
export function skinHedgehog(root) { const u = unitOf(root);
  const m = weathered({ base: "rusty_metal_02", tint: 0x8a6a55, metal: 0.4, rough: 1, scale: 0.8, rust: 0.6, grime: 0.6, unit: u });
  swap(root, (x) => (x.map ? null : m)); }
/** the Fletcher-class destroyer: navy haze-grey paint (1944 "Measure 21/22" style dark hull), weathered, rust at the waterline */
export function skinDestroyer(root) { const u = unitOf(root);
  const hull = weathered({ base: "painted_metal_shutter", tint: 0x5d6670, metal: 0.25, rough: 0.9, scale: 0.15, rust: 0.3, grime: 0.5, unit: u });
  const dark = weathered({ base: "painted_metal_shutter", tint: 0x3a4048, metal: 0.25, rough: 0.9, scale: 0.15, rust: 0.35, grime: 0.6, unit: u });
  const deck = weathered({ base: "metal_plate", tint: 0x3a3d40, metal: 0.2, rough: 1, scale: 0.3, rust: 0.1, grime: 0.7, unit: u });
  const gun = weathered({ base: "metal_plate", tint: 0x555c63, metal: 0.4, rough: 0.8, scale: 0.4, rust: 0.12, grime: 0.4, unit: u });
  const red = weathered({ base: "rust_coarse_01", tint: 0x6a2a22, metal: 0.1, rough: 1, scale: 0.2, rust: 0.3, grime: 0.6, unit: u });
  const glass = new THREE.MeshStandardMaterial({ color: 0x1a2228, metalness: 0.9, roughness: 0.15 });
  const prop = new THREE.MeshStandardMaterial({ color: 0x8a6a3a, metalness: 1, roughness: 0.4 });
  swap(root, (m) => { if (m.map) return null; const n = m.name;
    if (n === "deck") return deck; if (n === "hulldark") return dark; if (n === "hullred") return red; if (n === "window") return glass; if (n === "propeller") return prop;
    if (/gun|depth|anchor|chain|engine/.test(n)) return gun; return hull; });
}
/** the trench model's untextured parts: wet mud (its blend "water" puddle stays) */
export function skinTrench(root) { const u = unitOf(root);
  const mud = weathered({ base: "brown_mud_02", tint: 0x8a7a66, metal: 0, rough: 1, scale: 0.4, rust: 0, grime: 0.5, unit: u, side: THREE.DoubleSide });
  swap(root, (m) => (m.name === "initialShadingGroup" ? mud : null)); }
/** Kar98k: its one untextured part (bolt/metal) */
export function skinKar(root) { const u = unitOf(root);
  const st = weathered({ base: "metal_plate", tint: 0x2c2d2f, metal: 0.8, rough: 0.6, scale: 3, rust: 0.05, grime: 0.3, unit: u });
  swap(root, (m) => (m.name === "Material_004" ? st : null)); }
/** the officer model's red armband → field-grey (no political insignia in our film) */
export function skinOfficer(root) { swap(root, (m) => { if (m.color && m.color.r > 0.4 && m.color.g < 0.15 && m.color.b < 0.15) { const c = m.clone(); c.color.set(0x4a4d44); return c; } return null; }); }
