// Pipe film world (metres, y up). A gravel-and-sand desert: two pipeline corridors run along z, graded flat
// (the test kilometre at x = 0, the real looped line at x = LOOPX), and wind-shaped dunes rise beyond them.
// A second, far-away set (x ≈ ALASKA.x) is Alaskan tundra in winter for the zigzag pipeline.
import { THREE } from "./kit/hd.js";
const hash = (x, z) => { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s); };
const vnoise = (x, z) => { const xi = Math.floor(x), zi = Math.floor(z), xf = x - xi, zf = z - zi, u = xf * xf * (3 - 2 * xf), v = zf * zf * (3 - 2 * zf);
  const a = hash(xi, zi), b = hash(xi + 1, zi), c = hash(xi, zi + 1), d = hash(xi + 1, zi + 1); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; };
export const fbm = (x, z, o = 4) => { let s = 0, a = 0.5, f = 1; for (let i = 0; i < o; i++) { s += a * vnoise(x * f, z * f); f *= 2.03; a *= 0.5; } return s; };

export const LOOPX = 600;                  // the real line (with expansion loops) runs along x = LOOPX
export const ALASKA = { x: 30000, z: 0 };  // the Alaskan set
const corridor = (x) => { const d = Math.min(Math.abs(x), Math.abs(x - LOOPX - 12)); return 1 - Math.exp(-Math.pow(d / (d === Math.abs(x) ? 34 : 46), 4)); };
// dunes: long transverse ridges (crest across the wind, steep lee side), broken up by noise; 0 on the graded corridors
export function heightAt(x, z) {
  if (x > ALASKA.x - 6000) { const dx = x - ALASKA.x, dz = z - ALASKA.z; const r = Math.hypot(dx, dz); return (fbm(x * 0.004, z * 0.004) - 0.5) * 3 * Math.min(1, r / 60) + Math.max(0, r - 1500) * 0.06 * fbm(x * 0.001, z * 0.001); }
  const w = x * 0.82 + z * 0.57, q = -x * 0.57 + z * 0.82;
  const ph = (w + fbm(q * 0.004, w * 0.004) * 90) / 70, f = ph - Math.floor(ph);
  const ridge = f < 0.68 ? Math.pow(f / 0.68, 1.5) : 0.5 + 0.5 * Math.cos((f - 0.68) / 0.32 * Math.PI);   // gentle stoss face, rounded lee (no knife edge)
  const amp = 4 + 10 * fbm(x * 0.002 + 3, z * 0.002, 3);
  let h = ridge * amp + (fbm(x * 0.02, z * 0.02, 3) - 0.5) * 1.4 + (fbm(x * 0.0008, z * 0.0008, 2) - 0.5) * 30;
  const k = corridor(x); return h * k + (fbm(x * 0.05, z * 0.05, 2) - 0.5) * 0.12 * (1 - k);
}
function warpAxis(c, minStep, grow, lo, hi) { const a = [c]; let s = minStep, x = c; while (x < hi) { x += s; s *= grow; a.push(Math.min(x, hi)); }
  x = c; s = minStep; while (x > lo) { x -= s; s *= grow; a.unshift(Math.max(x, lo)); } return a; }

// one ground mesh around a centre: fine near it, coarser outward; sand textures blended with the slope and a macro tint
export function buildGround(tex, centre, R, step, grow, snow = false) {
  const xs = warpAxis(centre[0], step, grow, centre[0] - R, centre[0] + R), zs = warpAxis(centre[1], step, grow, centre[1] - R, centre[1] + R);
  const P = [], I = [], NX = xs.length, NZ = zs.length;
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) P.push(xs[i], heightAt(xs[i], zs[j]), zs[j]);
  for (let j = 0; j < NZ - 1; j++) for (let i = 0; i < NX - 1; i++) { const a = j * NX + i, b = a + 1, c = a + NX, d = c + 1; I.push(a, c, b, b, c, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals();
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, metalness: 0 });
  const U = { tA: { value: tex.a }, tB: { value: tex.b }, tN: { value: tex.n }, uSnow: { value: snow ? 1 : 0 }, uStain: { value: new THREE.Vector4(0, 0, 0, 0) } };
  m.userData.U = U;
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vWP; varying vec3 vWN;")
      .replace("#include <worldpos_vertex>", "#include <worldpos_vertex>\nvWP = (modelMatrix * vec4(transformed, 1.0)).xyz; vWN = normalize(mat3(modelMatrix) * objectNormal);");
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", `#include <common>
varying vec3 vWP; varying vec3 vWN; uniform sampler2D tA, tB, tN; uniform float uSnow; uniform vec4 uStain;
float th(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(th(i), th(i + vec2(1, 0)), f.x), mix(th(i + vec2(0, 1)), th(i + vec2(1, 1)), f.x), f.y); }`)
      .replace("#include <map_fragment>", `
      vec2 P = vWP.xz; float dc = length(vWP - cameraPosition);
      vec3 a1 = texture2D(tA, P / 9.0).rgb, a2 = texture2D(tA, P / 47.0 + 0.31).rgb;          // rippled sand, two scales
      vec3 b1 = texture2D(tB, P / 3.2).rgb;                                                  // gravel-sand of the graded corridor
      float far = smoothstep(30.0, 160.0, dc); vec3 sand = mix(a1, a2, 0.35 + 0.4 * far);
      float corr = 1.0 - smoothstep(16.0, 34.0, min(abs(vWP.x), abs(vWP.x - ${LOOPX.toFixed(1)} - 12.0)));
      vec3 c = mix(sand, mix(b1, sand, 0.35), corr * (1.0 - far * 0.7));
      float mac = vn(P / 180.0) * 0.6 + vn(P / 40.0) * 0.4; c *= mix(vec3(1.02, 0.94, 0.84), vec3(1.12, 1.0, 0.86), mac);
      c *= vec3(1.18, 0.98, 0.78);                                                           // warm desert tint (the scans are pale)
      float slope = 1.0 - vWN.y; c *= 1.0 - smoothstep(0.15, 0.6, slope) * 0.18;              // lee faces a little darker
      if (uSnow > 0.5) { float l = dot(c, vec3(0.33)); c = mix(vec3(0.86, 0.9, 0.97), vec3(0.97, 0.98, 1.0), vn(P / 7.0)) * (0.92 + 0.1 * l); c = mix(c, vec3(0.5, 0.52, 0.5), smoothstep(0.55, 0.8, slope)); }
      if (uStain.w > 0.0) { float d = length(P - uStain.xy); c = mix(c, vec3(0.035, 0.028, 0.02), (1.0 - smoothstep(uStain.z * 0.6, uStain.z, d)) * uStain.w * 0.92); }   // the oil pool
      diffuseColor.rgb *= c;`)
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
      { vec3 tn = texture2D(tN, vWP.xz / 9.0).xyz * 2.0 - 1.0; float k = (1.0 - smoothstep(12.0, 60.0, length(vWP - cameraPosition))) * 0.22;
        vec3 nW = normalize(vWN + vec3(tn.x, 0.0, -tn.y) * k); normal = normalize((viewMatrix * vec4(nW, 0.0)).xyz); }`);
  };
  m.customProgramCacheKey = () => "ground" + (snow ? "s" : "d");
  const mesh = new THREE.Mesh(g, m); mesh.receiveShadow = true; return mesh;
}
