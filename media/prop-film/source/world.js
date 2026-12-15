// Prop film world (metres, y up). The Western Front, summer 1915: the trench lines run along x at z ≈ 0 (Allied side +z, German side −z),
// a churned no-man's-land band between them, then hedged farmland on both sides. One big terrain (fine near the places we film),
// coloured in the shader: field patchwork (crop / pasture / ploughed), hedgerows, lanes, woods, the shell-torn band and the zigzag trenches.
import { THREE } from "./kit/hd.js";
const hash = (x, z) => { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s); };
const vnoise = (x, z) => { const xi = Math.floor(x), zi = Math.floor(z), xf = x - xi, zf = z - zi, u = xf * xf * (3 - 2 * xf), v = zf * zf * (3 - 2 * zf);
  const a = hash(xi, zi), b = hash(xi + 1, zi), c = hash(xi, zi + 1), d = hash(xi + 1, zi + 1); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; };
const fbm = (x, z, o = 4) => { let s = 0, a = 0.5, f = 1; for (let i = 0; i < o; i++) { s += a * vnoise(x * f, z * f); f *= 2.03; a *= 0.5; } return s; };

// places
export const PL = { airfield: [1800, 2600], landing: [900, -1100], range: [-1600, -2600], shop: [-2600, -3400] };
const flat = (x, z, c, r) => Math.exp(-((x - c[0]) ** 2 + (z - c[1]) ** 2) / (r * r));
export function heightAt(x, z) {
  let h = (fbm(x * 0.0012, z * 0.0012) - 0.5) * 60 + (fbm(x * 0.006, z * 0.006) - 0.5) * 6;
  // no man's land: shell craters (dimples) in the band |z| < 160
  const band = Math.exp(-Math.pow(z / 160, 6)); if (band > 0.01) { const c = fbm(x * 0.09, z * 0.09, 3); h -= band * Math.max(0, c - 0.55) * 9; }
  // the airfield, the landing meadow, the range and the works yard are flat
  let f = 0; for (const k in PL) f = Math.max(f, flat(x, z, PL[k], k === "airfield" ? 500 : 260));
  const h0 = (k) => (fbm(PL[k][0] * 0.0012, PL[k][1] * 0.0012) - 0.5) * 60;
  let target = h; for (const k in PL) { const w = flat(x, z, PL[k], k === "airfield" ? 500 : 260); if (w > 0.02) target = target * (1 - w) + h0(k) * w; }
  return f > 0.02 ? target : h;
}
function warpAxis(c, minStep, grow, lo, hi) { const a = [c]; let s = minStep, x = c; while (x < hi) { x += s; s *= grow; a.push(Math.min(x, hi)); }
  x = c; s = minStep; while (x > lo) { x -= s; s *= grow; a.unshift(Math.max(x, lo)); } return a; }

export function buildTerrain(tex, centre = [0, 0], R = 16000, step = 6, grow = 1.012) {
  const xs = warpAxis(centre[0], step, grow, centre[0] - R, centre[0] + R), zs = warpAxis(centre[1], step, grow, centre[1] - R, centre[1] + R);
  const P = [], I = [], NX = xs.length, NZ = zs.length;
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) P.push(xs[i], heightAt(xs[i], zs[j]), zs[j]);
  for (let j = 0; j < NZ - 1; j++) for (let i = 0; i < NX - 1; i++) { const a = j * NX + i, b = a + 1, c = a + NX, d = c + 1; I.push(a, c, b, b, c, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals();
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, metalness: 0 });
  const U = { tGrass: { value: tex.grass }, tMud: { value: tex.mud }, uAir: { value: new THREE.Vector2(...PL.airfield) } };
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vWP; varying vec3 vWN;")
      .replace("#include <worldpos_vertex>", "#include <worldpos_vertex>\nvWP = (modelMatrix * vec4(transformed, 1.0)).xyz; vWN = normalize(mat3(modelMatrix) * objectNormal);");
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", `#include <common>
varying vec3 vWP; varying vec3 vWN; uniform sampler2D tGrass, tMud; uniform vec2 uAir;
float th(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float tn(vec2 p){ vec2 i = floor(p), f = fract(p); vec2 u = f*f*(3.0-2.0*f); return mix(mix(th(i), th(i+vec2(1,0)), u.x), mix(th(i+vec2(0,1)), th(i+vec2(1,1)), u.x), u.y); }
float fb(vec2 p){ return 0.5 * tn(p) + 0.25 * tn(p * 2.03) + 0.125 * tn(p * 4.1) + 0.0625 * tn(p * 8.3); }
// fields: a warped grid of plots 120–260 m; each plot its own crop; the borders are hedgerows
vec4 plot(vec2 p){ vec2 q = p + vec2(fb(p * 0.004), fb(p * 0.004 + 7.0)) * 160.0; vec2 s = vec2(190.0, 150.0); vec2 c = floor(q / s); vec2 f = fract(q / s);
  // split some plots in two (strips)
  float k = th(c); if (k > 0.6) { f.x = fract(f.x * 2.0); c.x += step(0.5, fract(q.x / s.x)) * 0.37; }
  float e = min(min(f.x, 1.0 - f.x) * s.x, min(f.y, 1.0 - f.y) * s.y); return vec4(c, e, th(c + 3.1)); }`)
      .replace("#include <map_fragment>", `
  { vec3 n = normalize(vWN); float d = length(vWP - cameraPosition); float far = smoothstep(80.0, 600.0, d);
    vec3 gt = mix(texture2D(tGrass, vWP.xz * 0.08).rgb, texture2D(tGrass, vWP.xz * 0.008).rgb, far);
    float gl = dot(gt, vec3(0.333));
    vec4 pl = plot(vWP.xz); float r = pl.w;
    // crop colours of a 1915 summer: pasture greens, ripening wheat, ploughed brown, hay
    vec3 col = r < 0.35 ? vec3(0.38, 0.46, 0.22) : r < 0.55 ? vec3(0.58, 0.55, 0.32) : r < 0.68 ? vec3(0.44, 0.37, 0.27) : r < 0.85 ? vec3(0.45, 0.5, 0.27) : vec3(0.52, 0.52, 0.34); col = mix(col, vec3(0.45, 0.48, 0.3), 0.25);
    col *= mix(0.75 + 0.5 * gl, 0.45 + 1.1 * gl, 1.0 - far); col *= 0.9 + 0.2 * fb(vWP.xz * 0.02);
    // furrows / crop rows
    float rows = 0.5 + 0.5 * sin((r > 0.5 ? vWP.x : vWP.z) * 2.2 + r * 30.0); col *= mix(1.0, 0.9 + 0.1 * rows, 1.0 - far);
    // woods: dark irregular patches
    float wood = smoothstep(0.62, 0.68, fb(vWP.xz * 0.0018 + 3.0)); col = mix(col, vec3(0.13, 0.19, 0.09) * (0.7 + 0.6 * tn(vWP.xz * 0.15)), wood);
    // hedgerows along the plot edges, lanes along some
    float hedge = (1.0 - smoothstep(1.5, 4.0 + far * 2.0, pl.z)) * step(0.25, th(floor(vWP.xz / 60.0) + pl.xy)); col = mix(col, vec3(0.16, 0.22, 0.1) * (0.8 + 0.4 * tn(vWP.xz * 0.3)), hedge * (1.0 - wood) * 0.75);
    // the front: no man's land (|z| < 150) churned mud and water-filled craters; the trench lines zigzag at z = ±150 and ±200
    float band = 1.0 - smoothstep(110.0, 190.0, abs(vWP.z + (fb(vWP.xz * 0.003) - 0.5) * 80.0));
    vec3 mud = mix(texture2D(tMud, vWP.xz * 0.1).rgb, texture2D(tMud, vWP.xz * 0.01).rgb, far) * vec3(0.8, 0.72, 0.6);
    float crater = smoothstep(0.55, 0.62, fb(vWP.xz * 0.09)); mud = mix(mud, vec3(0.22, 0.2, 0.17), crater * 0.6);
    col = mix(col, mud, band);
    for (int s = 0; s < 4; s++) { float zc = (s < 2 ? 1.0 : -1.0) * (s == 0 || s == 2 ? 150.0 : 205.0);
      float zz = vWP.z - zc - (abs(fract(vWP.x / 24.0) - 0.5) - 0.25) * 16.0; float tr = 1.0 - smoothstep(1.2, 2.6 + far * 4.0, abs(zz));
      col = mix(col, vec3(0.16, 0.13, 0.1), tr); float bank = (1.0 - smoothstep(2.6, 5.0 + far * 5.0, abs(zz))) * (1.0 - tr); col = mix(col, vec3(0.55, 0.5, 0.42), bank * 0.6); }
    // the airfield: one big mown meadow, lighter
    float af = 1.0 - smoothstep(380.0, 470.0, length(vWP.xz - uAir)); col = mix(col, vec3(0.42, 0.52, 0.25) * (0.8 + 0.4 * gl), af);
    col = mix(col, col * vec3(0.85, 0.9, 1.0), smoothstep(800.0, 6000.0, d) * 0.4);
    diffuseColor.rgb *= col; }`);
  };
  m.customProgramCacheKey = () => "prop-terrain";
  const mesh = new THREE.Mesh(g, m); mesh.receiveShadow = true; mesh.name = "terrain";
  return mesh;
}

/** hedgerow trees and wood edges near a place: instanced trunks + leafy crowns (round clusters), scattered on the plot borders */
export function trees(centre, R, n, seed = 1) {
  const crownG = new THREE.IcosahedronGeometry(1, 2); { const P = crownG.attributes.position; for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i); const k = 1 + 0.18 * Math.sin(x * 5 + seed) * Math.sin(y * 4) * Math.sin(z * 6); P.setXYZ(i, x * k, y * k * 0.85, z * k); } crownG.computeVertexNormals(); }
  const crown = new THREE.InstancedMesh(crownG, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95 }), n * 3);
  const trunk = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.18, 0.3, 1, 6).translate(0, 0.5, 0), new THREE.MeshStandardMaterial({ color: 0x4a3c2e, roughness: 1 }), n);
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), c = new THREE.Color(); let k = 0;
  for (let i = 0; i < n; i++) { const a = hash(i, seed) * 6.283, r = Math.sqrt(hash(i, seed + 1)) * R; const x = centre[0] + Math.cos(a) * r, z = centre[1] + Math.sin(a) * r, y = heightAt(x, z);
    const h = 5 + hash(i, seed + 2) * 9; M.compose(new THREE.Vector3(x, y - 0.3, z), Q, new THREE.Vector3(1, h * 0.55, 1)); trunk.setMatrixAt(i, M);
    for (let j = 0; j < 3; j++) { const s = h * (0.32 + 0.12 * hash(i, j + seed + 5)); M.compose(new THREE.Vector3(x + (hash(i, j + 9) - 0.5) * h * 0.4, y + h * (0.6 + 0.15 * j), z + (hash(i, j + 13) - 0.5) * h * 0.4), Q, new THREE.Vector3(s, s, s));
      crown.setMatrixAt(k, M); c.setHSL(0.23 + hash(i, j + 3) * 0.06, 0.42, 0.2 + hash(i, j + 4) * 0.1); crown.setColorAt(k++, c); } }
  crown.castShadow = trunk.castShadow = true; crown.receiveShadow = true; const g = new THREE.Group(); g.add(crown, trunk); return g;
}
