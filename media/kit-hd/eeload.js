// GLTF loading for older libraries (Microsoft Remix 3D / Ethereal Engine "Open Asset Kit", CC0): their materials use
// KHR_materials_pbrSpecularGlossiness, which three.js r160 no longer reads (models come out white). This plugin maps them to
// MeshStandardMaterial: diffuse → map, glossiness (alpha of the spec-gloss map) → roughness = 1 − gloss.
import { THREE } from "./hd.js";
import { GLTFLoader } from "./lib/jsm/loaders/GLTFLoader.js";
import { DRACOLoader } from "./lib/jsm/loaders/DRACOLoader.js";
const NAME = "KHR_materials_pbrSpecularGlossiness";
class SpecGloss {
  constructor(parser) { this.parser = parser; this.name = NAME; }
  getMaterialType(i) { const e = this.parser.json.materials[i].extensions; return e && e[NAME] ? THREE.MeshStandardMaterial : null; }
  extendMaterialParams(i, p) {
    const e = (this.parser.json.materials[i].extensions || {})[NAME]; if (!e) return Promise.resolve();
    const pr = [];
    if (e.diffuseFactor) { p.color = new THREE.Color().fromArray(e.diffuseFactor); p.opacity = e.diffuseFactor[3]; }
    if (e.diffuseTexture) pr.push(this.parser.assignTexture(p, "map", e.diffuseTexture, THREE.SRGBColorSpace));
    p.metalness = 0; p.roughness = 1 - (e.glossinessFactor ?? 1) * 0.5;
    if (e.specularGlossinessTexture) pr.push(this.parser.assignTexture(p, "roughnessMap", e.specularGlossinessTexture).then(() => { p.userData = { glossMap: true }; }));
    return Promise.all(pr);
  }
}
const dr = new DRACOLoader(); dr.setDecoderPath("kit/lib/jsm/libs/draco/gltf/");
const L = new GLTFLoader(); L.setDRACOLoader(dr); L.register((p) => new SpecGloss(p));
/** load a GLB; spec-gloss roughness maps are read as gloss (alpha) → roughness */
export async function loadEE(url) {
  const g = await L.loadAsync(url);
  g.scene.traverse((o) => { if (!o.isMesh) return; o.castShadow = o.receiveShadow = true; const ms = Array.isArray(o.material) ? o.material : [o.material];
    for (const m of ms) if (m.roughnessMap && m.isMeshStandardMaterial) { m.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace("#include <roughnessmap_fragment>", "float roughnessFactor = roughness; { vec4 sg = texture2D(roughnessMap, vRoughnessMapUv); roughnessFactor = clamp(1.0 - sg.a, 0.25, 1.0); }"); }; m.customProgramCacheKey = () => "specgloss"; } });
  return g;
}
export { GLTFLoader };
