// D-Day film world (metres). The beach runs along x; the sea is +z; the bluff rises behind (−z).
// Our casemate sits at the foot of the bluff at x ≈ 0 and fires ALONG the beach (+x), shielded from the sea by a wing wall.
// Terrain: analytic height (beach slope 1:80 like the Normandy tidal flat, a shingle bank, a 40 m bluff cut by "draws"),
// one warped grid (fine near the bunker, coarse far away), textured by slope/height: wet sand, dry sand, shingle, cliff rock, grass.
import { THREE, H } from "./kit/hd.js";
import { loadEE } from "./kit/eeload.js";
import { clone as skClone } from "./kit/lib/jsm/utils/SkeletonUtils.js";

export const BEACH = { y0: 2.2, slope: 0.0125 };   // sand height at the shingle foot (z = 0) and its fall toward the sea
const hash = (x, z) => { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s); };
const vnoise = (x, z) => { const xi = Math.floor(x), zi = Math.floor(z), xf = x - xi, zf = z - zi, u = xf * xf * (3 - 2 * xf), v = zf * zf * (3 - 2 * zf);
  const a = hash(xi, zi), b = hash(xi + 1, zi), c = hash(xi, zi + 1), d = hash(xi + 1, zi + 1); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; };
const fbm = (x, z, o = 4) => { let s = 0, a = 0.5, f = 1; for (let i = 0; i < o; i++) { s += a * vnoise(x * f, z * f); f *= 2.03; a *= 0.5; } return s; };
const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
// the draws (valleys) between the strongpoints: x centres
export const DRAWS = [-420, 520, 1450];
export function heightAt(x, z) {
  if (z >= 0) return BEACH.y0 - BEACH.slope * z + (fbm(x * 0.05, z * 0.05) - 0.5) * 0.25 * sstep(0, 40, z);   // sand, small ripples
  // shingle bank then the bluff (steep right behind the bunker), lower where a draw cuts through
  const sh = Math.min(-z, 12) * 0.12;
  let draw = 0; for (const d of DRAWS) draw = Math.max(draw, Math.exp(-Math.pow((x - d) / 70, 2)));
  const top = 27 * (1 - 0.7 * draw) + (fbm(x * 0.012, z * 0.012) - 0.5) * 8;
  const steep = 1 - 0.55 * draw;
  const bl = sstep(-12, -12 - 82 / steep, z);   // owner: the bluff was too steep; ~27 m over ~82 m (max ~26°)
  const rough = (fbm(x * 0.08, z * 0.08, 5) - 0.5) * 5 * Math.sin(Math.PI * bl);
  return BEACH.y0 + sh + bl * top + rough;
}
const W2 = (u) => u;   // (kept simple)
function warpAxis(c, minStep, grow, lo, hi) { const a = [c]; let s = minStep, x = c; while (x < hi) { x += s; s *= grow; a.push(Math.min(x, hi)); }
  x = c; s = minStep; while (x > lo) { x -= s; s *= grow; a.unshift(Math.max(x, lo)); } return a; }

export function buildTerrain(tex) {
  const xs = warpAxis(20, 0.6, 1.018, -2600, 4200), zs = warpAxis(0, 0.5, 1.03, -900, 700);
  const P = [], I = [], NX = xs.length, NZ = zs.length;
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) P.push(xs[i], heightAt(xs[i], zs[j]), zs[j]);
  for (let j = 0; j < NZ - 1; j++) for (let i = 0; i < NX - 1; i++) { const a = j * NX + i, b = a + 1, c = a + NX, d = c + 1; I.push(a, c, b, b, c, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals();
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, metalness: 0 });
  const U = { tSandW: { value: tex.sandW }, tSandD: { value: tex.sandD }, tRock: { value: tex.rock }, tGrass: { value: tex.grass }, tShingle: { value: tex.shingle }, uWet: { value: 2.6 }, uCutA: { value: [0,0,0,0,0,0].map(() => new THREE.Vector3(1e6, 1e6, 1e6)) }, uCutB: { value: [0,0,0,0,0,0].map(() => new THREE.Vector3(-1e6, -1e6, -1e6)) } };
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vWP; varying vec3 vWN;")
      .replace("#include <worldpos_vertex>", "#include <worldpos_vertex>\nvWP = (modelMatrix * vec4(transformed, 1.0)).xyz; vWN = normalize(mat3(modelMatrix) * objectNormal);");
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", `#include <common>
varying vec3 vWP; varying vec3 vWN; uniform sampler2D tSandW, tSandD, tRock, tGrass, tShingle; uniform float uWet; uniform vec3 uCutA[6], uCutB[6];
float th(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float tn(vec2 p){ vec2 i = floor(p), f = fract(p); vec2 u = f*f*(3.0-2.0*f); return mix(mix(th(i), th(i+vec2(1,0)), u.x), mix(th(i+vec2(0,1)), th(i+vec2(1,1)), u.x), u.y); }
vec3 tri(sampler2D t, vec3 p, vec3 n, float s){ vec3 w = pow(abs(n), vec3(4.0)); w /= (w.x + w.y + w.z);
  return texture2D(t, p.zy * s).rgb * w.x + texture2D(t, p.xz * s).rgb * w.y + texture2D(t, p.xy * s).rgb * w.z; }`)
      .replace("#include <map_fragment>", `
  for (int i = 0; i < 6; i++) if (all(greaterThan(vWP, uCutA[i])) && all(lessThan(vWP, uCutB[i]))) discard;   // holes for the bunker rooms and the trench
  { vec3 n = normalize(vWN); float slope = 1.0 - n.y; float d = length(vWP - cameraPosition); float s = 0.25;
    float far = smoothstep(60.0, 400.0, d);
    vec3 wet = mix(texture2D(tSandW, vWP.xz * s).rgb, texture2D(tSandW, vWP.xz * s * 0.07).rgb, far);
    vec3 dry = mix(texture2D(tSandD, vWP.xz * s).rgb, texture2D(tSandD, vWP.xz * s * 0.07).rgb, far);
    vec3 shg = texture2D(tShingle, vWP.xz * 0.5).rgb * vec3(0.8, 0.8, 0.82);
    vec3 rock = tri(tRock, vWP, n, 0.08) * vec3(0.95, 0.93, 0.9);
    vec3 grass = mix(texture2D(tGrass, vWP.xz * 0.06).rgb, texture2D(tGrass, vWP.xz * 0.006).rgb, far) * vec3(0.85, 0.95, 0.7);
    float wetK = 1.0 - smoothstep(uWet - 0.4, uWet + 0.6, vWP.y + (tn(vWP.xz * 0.08) - 0.5) * 0.6);
    vec3 c = mix(dry, wet * 0.78, wetK);
    c = mix(c, shg, smoothstep(-2.0, -6.0, vWP.z) * (1.0 - smoothstep(-14.0, -20.0, vWP.z)));
    float rk = smoothstep(0.32, 0.55, slope + (tn(vWP.xz * 0.15) - 0.5) * 0.25) * smoothstep(-8.0, -16.0, vWP.z);
    float gr = smoothstep(-14.0, -22.0, vWP.z) * (1.0 - rk);
    c = mix(c, grass, gr); c = mix(c, rock, rk);
    c *= 0.85 + 0.3 * tn(vWP.xz * 0.02);
    diffuseColor.rgb *= c; }`);
  };
  m.customProgramCacheKey = () => "dday-terrain";
  const mesh = new THREE.Mesh(g, m); mesh.userData.U = U; mesh.receiveShadow = true; mesh.castShadow = true; mesh.name = "terrain";
  return mesh;
}

// ---------------------------------------------------------------- GLB props (the owner's kit, CC BY / CC BY-SA / CC0; see README)
const cache = {};
export async function glb(file) { const g = await (cache[file] ||= loadEE("assets/" + file)); return g; }
/** a prop scaled so its longest side (or given axis) = size m, base on y = 0, centred in x/z */
export async function prop(file, size, { axis = "max", shadow = true } = {}) {
  const g = await glb(file); const o = skClone(g.scene); o.updateMatrixWorld(true);
  const b = new THREE.Box3().setFromObject(o), s = b.getSize(new THREE.Vector3());
  const L = axis === "max" ? Math.max(s.x, s.y, s.z) : s[axis]; const k = size / L; const root = new THREE.Group();
  o.scale.multiplyScalar(k); o.position.set(-((b.min.x + b.max.x) / 2) * k, -b.min.y * k, -((b.min.z + b.max.z) / 2) * k); root.add(o);
  o.traverse((m) => { if (m.isMesh) { m.castShadow = shadow; m.receiveShadow = true; } });
  root.userData.size = s.clone().multiplyScalar(k); return root;
}
