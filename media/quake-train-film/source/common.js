// shared helpers for the quake-train film sets
import { THREE, H } from "./kit/hd.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
export const texL = new THREE.TextureLoader();
/** every texture load is tracked so the film waits for all of them before rendering (await loaded()) */
export const LOADS = [];
{ const _load = texL.load.bind(texL); texL.load = (u, a, b, c) => { let res; LOADS.push(new Promise((r) => (res = r))); return _load(u, (t) => { res(); a && a(t); }, b, (e) => { console.log("tex fail " + u); res(); c && c(e); }); }; }
export const loaded = () => Promise.all(LOADS);
export const V = (x, y, z) => new THREE.Vector3(x, y, z);
/** a Poly Haven texture set (diff / nor_gl / rough), repeated */
export function phMat(id, rep = [1, 1], o = {}) {
  const ld = (k, srgb) => { const t = texL.load(`kit/ph/${id}/${id}_${k}_1k.jpg`); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep[0], rep[1]); t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };
  return new THREE.MeshStandardMaterial({ map: ld("diff", true), normalMap: ld("nor_gl"), roughnessMap: ld("rough"), roughness: 1, metalness: 0, ...o });
}
export async function gltf(id) { const g = (await new GLTFLoader().loadAsync(`kit/ph/${id}/${id}_1k.gltf`)).scene; g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } }); return g; }
/** photo sky dome (CC0 Poly Haven) */
export function skyDome(r, sky, k = 1) {
  const t = texL.load(`kit/ph/${sky}/sky_4k.jpg`); t.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.MeshBasicMaterial({ map: t, side: THREE.BackSide, fog: false, depthWrite: false, color: new THREE.Color(k, k, k) });
  const s = new THREE.Mesh(new THREE.SphereGeometry(r, 64, 32), m); s.renderOrder = -10; return s;
}
/** GLSL: hash / value noise / fbm, shared by the shader sets */
export const NOISE = `
float hs(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(hs(i), hs(i+vec2(1,0)), f.x), mix(hs(i+vec2(0,1)), hs(i+vec2(1,1)), f.x), f.y); }
float fbm(vec2 p){ float s = 0.0, a = 0.5; for (int i = 0; i < 5; i++){ s += a * vn(p); p = p * 2.03 + 1.7; a *= 0.5; } return s; }`;
/** GLSL: Japanese rice-paddy landscape colour at ground point p (metres), as seen with view direction vd; flooded paddies mirror the sky */
export const PADDY = `
vec3 skyC(vec3 d){ float k = clamp(d.y, 0.0, 1.0); return mix(vec3(0.86,0.83,0.76), vec3(0.42,0.6,0.86), pow(k, 0.55)); }
vec3 paddy(vec2 p, vec3 vd, vec3 sunD, out float wet){
  vec2 cs = vec2(30.0, 100.0);                                   // standard 30 m × 100 m paddy (0.3 ha)
  vec2 q = p / cs; vec2 c = floor(q), f = fract(q);
  float blk = hs(floor(c / vec2(6.0, 3.0)) + 7.0);               // neighbourhoods share a crop stage
  float h = hs(c), h2 = hs(c + 31.7);
  vec3 col; wet = 0.0;
  float type = fract(h * 0.6 + blk * 0.8);
  if (type < 0.42) { wet = 1.0; col = vec3(0.32,0.36,0.33); }  // flooded, just planted
  else if (type < 0.8) col = mix(vec3(0.33,0.52,0.17), vec3(0.47,0.62,0.22), h2);   // young rice
  else col = mix(vec3(0.42,0.33,0.24), vec3(0.52,0.43,0.31), h2); // tilled soil
  // rows of seedlings
  float rows = 0.5 + 0.5 * sin(p.x * 20.0); col *= mix(1.0, 0.9 + 0.1 * rows, 1.0 - wet);
  col *= 0.88 + 0.24 * fbm(p * 0.05);
  // the low grass bunds between paddies, farm roads every 6 paddies
  float bw = 0.6 / cs.x, bz = 0.6 / cs.y;
  float bund = 1.0 - smoothstep(0.0, bw, f.x) * smoothstep(0.0, bz, f.y);
  float road = 1.0 - smoothstep(0.0, 4.0 / (cs.x * 6.0), fract(q.x / 6.0)) ;
  col = mix(col, vec3(0.36,0.47,0.2), bund);
  col = mix(col, vec3(0.56,0.54,0.5), road);
  wet *= (1.0 - bund) * (1.0 - road);
  if (wet > 0.0) {   // water: sky reflection + fresnel + sun glint, slight wind ripples
    vec3 n = normalize(vec3((fbm(p * 0.9) - 0.5) * 0.06, 1.0, (fbm(p * 0.9 + 9.0) - 0.5) * 0.06));
    vec3 r = reflect(vd, n); float fr = 0.04 + 0.96 * pow(1.0 - max(dot(-vd, n), 0.0), 5.0);
    vec3 refl = skyC(r) + vec3(1.0,0.9,0.7) * pow(max(dot(r, sunD), 0.0), 300.0) * 6.0;
    col = mix(col, refl, clamp(fr * 1.6 + 0.25, 0.0, 1.0) * wet);
  }
  return col;
}`;
