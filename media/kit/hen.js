// Realistic laying hens (Remix 3D hen, CC0 via Ethereal Engine; kit/models/ee/Chicken.glb) with procedural animation in the
// vertex shader, so hundreds can be drawn as one InstancedMesh. The mesh has no rig; regions are found from its rest shape
// (measured 2026-12-02, mesh units, y up, head toward +z, height 3.84 → real hen ~0.40 m):
//   legs: y < 0.95 (below the body feathers), side by sign of x; hips ≈ (±0.33, 1.05, −0.05); rest pose: left foot forward
//   (+28°), right foot back (−19°).  neck/head: z > 0.7 and y > 2.0, pivot (0, 2.15, 0.85).
// Real chicken locomotion (measured in the literature): walking stride ~ 2 steps/s, legs swing ±25° about the hip, the foot
// lifts on the swing; the HEAD-BOB is head stabilisation — the head stays still in space while the body walks under it, then
// thrusts forward at the end of each step. Pecking: neck pitches down 60–75° fast (≈ 0.15 s) and back.
// Per-hen state (set from JS every frame): phase (steps, continuous), speed (m/s), peck (0..1), turn (rad, head yaw), crouch (0..1).
import { THREE, H } from "./hd.js";
import { loadEE } from "./eeload.js";
export const HEN_SCALE = 0.104;            // mesh units → metres

const DEFORM = `
attribute vec4 aHen;   // x: gait phase (steps), y: speed (m/s), z: peck 0..1, w: head yaw (rad)
attribute float aCrouch; attribute float aScr;   // aScr: scratching 0..1 (legs rake back alternately, body still)
mat3 rotX(float a){ float c = cos(a), s = sin(a); return mat3(1.0,0.0,0.0, 0.0,c,s, 0.0,-s,c); }
mat3 rotY(float a){ float c = cos(a), s = sin(a); return mat3(c,0.0,-s, 0.0,1.0,0.0, s,0.0,c); }
void henDeform(inout vec3 p, inout vec3 n){
  vec3 r = p; float ph = aHen.x, spd = aHen.y, pk = aHen.z, yaw = aHen.w;
  float walk = clamp(spd / 0.25, 0.0, 1.0);
  // legs: below the body feathers; blend out between y 0.95 and 1.15 so the feathers never tear
  float legW = 1.0 - smoothstep(0.85, 1.12, r.y);
  if (legW > 0.0) {
    float side = r.x > 0.0 ? 1.0 : -1.0;                       // +1 right, −1 left
    float s = sin(6.2831853 * (ph * 0.5) + (side > 0.0 ? 3.14159 : 0.0));     // one full cycle = 2 steps
    float rest = side > 0.0 ? -0.33 : 0.49;                    // the sculpted pose
    float target = mix(0.08 * side, 0.44 * s, walk);           // standing: feet near under the hips; walking: ±25°
    // scratching: one leg at a time rakes back hard and fast (≈ 2.5 rakes/s), the other stays planted
    float rk = sin(6.2831853 * ph * 1.25 + (side > 0.0 ? 0.0 : 3.14159)); target -= aScr * 0.75 * max(0.0, rk) * max(0.0, rk);
    float a = (target - rest) * legW;
    vec3 hip = vec3(0.33 * side, 1.05, -0.05);
    p = hip + rotX(-a) * (p - hip); n = rotX(-a) * n;
    float lift = max(0.0, cos(6.2831853 * (ph * 0.5) + (side > 0.0 ? 3.14159 : 0.0))) * walk + aScr * max(0.0, cos(6.2831853 * ph * 1.25 + (side > 0.0 ? 0.0 : 3.14159))) * 0.6;   // swing leg lifts
    p.y += lift * 0.22 * (1.0 - smoothstep(0.0, 0.7, r.y)) * legW;
  }
  // body bob (two per stride) and crouch (settling for the night / dust bathing)
  float body = smoothstep(0.85, 1.12, r.y);
  p.y += body * (0.05 * walk * abs(sin(3.14159 * ph)) - 0.45 * aCrouch);
  // neck + head: peck (pitch down), yaw, and the head-bob (head held still, then thrust)
  float neckW = smoothstep(0.55, 1.05, r.z) * smoothstep(1.85, 2.35, r.y);
  if (neckW > 0.0) {
    vec3 pv = vec3(0.0, 2.15, 0.85);
    float pitch = pk * 1.15 * neckW, yw = yaw * neckW;
    float hold = fract(ph); float bob = walk * (0.5 - (hold < 0.8 ? hold / 0.8 : 1.0 - (hold - 0.8) / 0.2)) * 0.55;   // sawtooth: slow back, fast forward
    p = pv + rotY(yw) * rotX(pitch) * (p - pv); n = rotY(yw) * rotX(pitch) * n;
    p.z += bob * neckW;
  }
}`;

/** load once; returns { geometry, makeFlock(n) } */
export async function loadHen() {
  const g = await loadEE("kit/models/ee/Chicken.glb"); let src; g.scene.traverse((o) => { if (o.isMesh) src = o; });
  const sm = src.material;
  const mat = new THREE.MeshStandardMaterial({ map: sm.map, normalMap: sm.normalMap, roughnessMap: sm.roughnessMap, aoMap: sm.aoMap || null, roughness: 0.8, metalness: 0, side: THREE.FrontSide });
  const patchV = (sh) => { sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\n" + DEFORM)
    .replace("#include <beginnormal_vertex>", "vec3 objectNormal = vec3(normal); vec3 henP = position; henDeform(henP, objectNormal);\n#ifdef USE_TANGENT\nvec3 objectTangent = vec3(tangent.xyz);\n#endif")
    .replace("#include <begin_vertex>", "vec3 transformed = henP;"); };
  mat.onBeforeCompile = (sh) => { patchV(sh);
    sh.fragmentShader = sh.fragmentShader.replace("#include <roughnessmap_fragment>", "float roughnessFactor = roughness; { vec4 sg = texture2D(roughnessMap, vRoughnessMapUv); roughnessFactor = clamp(1.0 - sg.a, 0.35, 1.0); }"); };
  mat.customProgramCacheKey = () => "hen";
  const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  depth.onBeforeCompile = (sh) => { sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\n" + DEFORM).replace("#include <begin_vertex>", "vec3 henP = position; vec3 henN = vec3(0.0, 1.0, 0.0); henDeform(henP, henN); vec3 transformed = henP;"); };
  depth.customProgramCacheKey = () => "hendepth";
  const geometry = src.geometry;
  // LODs (kit/models/ee/Chicken_lod.json: meshoptimizer index-only simplification → UVs untouched): 0 = 57k, 1 = 8.5k, 2 = 2.3k tris
  const lods = await (await fetch("kit/models/ee/Chicken_lod.json")).json();
  const geoLod = (lod) => { const g = geometry.clone(); if (lod > 0) g.setIndex(lods[lod === 1 ? "lod1" : "lod2"]); return g; };
  /** n hens as one InstancedMesh; hens[i] = { pos, heading, phase, speed, peck, turn, crouch, scale } — call flock.update() each frame */
  function makeFlock(n, lod = 0) {
    const geo = geoLod(lod);
    const aHen = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4), aCrouch = new THREE.InstancedBufferAttribute(new Float32Array(n), 1), aScr = new THREE.InstancedBufferAttribute(new Float32Array(n), 1);
    geo.setAttribute("aHen", aHen); geo.setAttribute("aCrouch", aCrouch); geo.setAttribute("aScr", aScr);
    const im = new THREE.InstancedMesh(geo, mat, n); im.castShadow = im.receiveShadow = true; im.frustumCulled = false; im.customDepthMaterial = depth;
    const hens = Array.from({ length: n }, () => ({ pos: new THREE.Vector3(), heading: 0, phase: 0, speed: 0, peck: 0, turn: 0, crouch: 0, scratch: 0, scale: 1, visible: true }));
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0);
    im.hens = hens;
    im.update = () => { let k = 0;
      for (const h of hens) { if (!h.visible) continue; q.setFromAxisAngle(Y, h.heading); s.setScalar(HEN_SCALE * h.scale); m4.compose(h.pos, q, s); im.setMatrixAt(k, m4);
        aHen.setXYZW(k, h.phase, h.speed, h.peck, h.turn); aCrouch.setX(k, h.crouch); aScr.setX(k, h.scratch); k++; }
      im.count = k; im.instanceMatrix.needsUpdate = true; aHen.needsUpdate = true; aCrouch.needsUpdate = true; aScr.needsUpdate = true; };
    return im;
  }
  return { geometry, material: mat, makeFlock };
}

/** a hen's behaviour over time, deterministic from a seed: wander/forage (walk–stop–peck bouts), like real flock time budgets
 *  (free-range hens spend ~50 % of daylight foraging: walking a few steps, pecking 1–2 times a second, scratching) */
export function forage(h, t, seed, area, opts = {}) {
  const R = (k) => { const x = Math.sin(seed * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); };
  const bout = 2.2 + R(1) * 1.6, i = Math.floor((t + R(2) * 10) / bout), f = ((t + R(2) * 10) / bout) - i;
  const walking = R(i + 3) < (opts.walkShare ?? 0.45) && f < 0.6;
  // heading changes per bout; position integrates speed (closed form per bout so any frame can be rendered alone)
  let x = area.cx + (R(4) - 0.5) * area.w, z = area.cz + (R(5) - 0.5) * area.d, hd = R(6) * 6.283;
  for (let b = Math.max(0, i - 40); b <= i; b++) { const hb = hd + (R(b + 7) - 0.5) * 2.2; const w = R(b + 3) < (opts.walkShare ?? 0.45);
    const dur = b < i ? 0.6 * bout : Math.min(f, 0.6) * bout; if (w) { x += Math.sin(hb) * 0.22 * dur; z += Math.cos(hb) * 0.22 * dur; } hd = hb;
    x = Math.min(area.cx + area.w / 2, Math.max(area.cx - area.w / 2, x)); z = Math.min(area.cz + area.d / 2, Math.max(area.cz - area.d / 2, z)); }
  h.pos.set(x, 0, z); h.heading = hd; h.speed = walking ? 0.22 : 0; h.phase = t * 2.1 + R(8) * 3;
  const pk = Math.max(0, Math.sin((t + R(9)) * 6.283 * 1.4)); h.peck = walking ? 0 : Math.pow(pk, 6) * (R(i + 11) < 0.7 ? 1 : 0.15);
  h.turn = walking ? 0 : Math.sin(t * 1.3 + R(12) * 6) * 0.5 * (Math.sin(t * 7 + seed) > 0.6 ? 1 : 0.3);
}
