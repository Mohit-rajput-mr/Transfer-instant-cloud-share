// TRAIN: the E5 "Hayabusa" from the licensed model "Shinkansen e5 V.2.0" by hilalhikmahvv (CC BY 4.0, Sketchfab),
// re-proportioned to the real car (3.35 m wide, 3.65 m roof above rail), repainted in the real livery (Tokiwa green,
// Tsutsuji pink line, Hiun white) and with the head car's nose rebuilt to the real E5 shape: a 15 m long nose that
// sweeps down to a low, rounded "spatula" tip, the raised cab canopy with its dark windscreen, slit headlights low on
// the nose sides, the green running down the nose top to the tip.
// Frame: +X forward, +Y up (rail top = 0), Z across. The head car is centred on 0, its tip at X = +13.25.
import { THREE, H } from "./kit/hd.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { LoopSubdivision } from "three/addons/LoopSubdivision.js";   // three-subdivide 1.1.5 (MIT, Stephens Nunnally)
import { mergeVertices, toCreasedNormals, mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
const RAIL = 1.514, YS = 1.0, CAR = 26.5, HEAD_C = 26.45;   // model rail height, height scale, car length, head car centre (model)
// real E5 livery (sRGB): Tokiwa green (blue-green on the real train, owner 2026-12-09) ≈ #007A70, Tsutsuji pink ≈ #E4007F, Hiun white ≈ #F2F3F2
export const LIVERY = { green: new THREE.Color("#007A70"), pink: new THREE.Color("#E4007F"), white: new THREE.Color("#F2F3F2"), glass: new THREE.Color().setRGB(0.015, 0.02, 0.03), dark: new THREE.Color().setRGB(0.06, 0.065, 0.07) };
const gl = (await new GLTFLoader().loadAsync("models/e5.glb")).scene; gl.updateMatrixWorld(true);
// ---- one geometry in train frame, with per-vertex colours from the model's colour swatches mapped to the real livery
const parts = []; export let RAW_M = null;   // owner 2026-12-09: use the model exactly as sent — its own material, texture, normals, nose
gl.traverse((o) => {
  if (!o.isMesh) return;
  const g = o.geometry.clone().applyMatrix4(o.matrixWorld); const map = o.material.map, img = map.image; RAW_M = RAW_M || o.material;
  const c = document.createElement("canvas"); c.width = img.width; c.height = img.height; const cx = c.getContext("2d"); cx.drawImage(img, 0, 0); const px = cx.getImageData(0, 0, c.width, c.height).data;
  const p = g.attributes.position, uv = g.attributes.uv, n = p.count, col = new Float32Array(n * 3), pos = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    pos[i * 3] = z; pos[i * 3 + 1] = (y - RAIL) * YS; pos[i * 3 + 2] = -x * (3.35 / 3.52);
    const u = Math.min(c.width - 1, Math.max(0, Math.floor(uv.getX(i) * c.width))), v = Math.min(c.height - 1, Math.max(0, Math.floor(uv.getY(i) * c.height)));   // flipY is false on glTF textures
    const k = (v * c.width + u) * 4, r = px[k], gg = px[k + 1], b = px[k + 2];
    let cc;
    if (gg > 200 && r > 90 && r < 140 && b < 140) cc = LIVERY.green;
    else if (r > 230 && gg < 60) cc = LIVERY.pink;
    else if (r > 200 && gg > 200 && b > 200 && Math.abs(r - b) < 40) cc = r > 220 || b > 240 ? LIVERY.white : LIVERY.white.clone().multiplyScalar(0.92);
    else if (b > 150 && r < 130) cc = LIVERY.glass;                       // the model's blue / cyan = window glass
    else if (r + gg + b < 200) cc = LIVERY.dark;
    else cc = new THREE.Color(r / 255, gg / 255, b / 255).convertSRGBToLinear();
    col.set([cc.r, cc.g, cc.b], i * 3);
  }
  const ng = new THREE.BufferGeometry(); ng.setAttribute("position", new THREE.BufferAttribute(pos, 3)); ng.setAttribute("color", new THREE.BufferAttribute(col, 3));
  ng.setAttribute("uv", uv.clone()); { const nm = g.attributes.normal, nn = new Float32Array(n * 3); for (let i = 0; i < n; i++) { nn[i * 3] = nm.getZ(i); nn[i * 3 + 1] = nm.getY(i); nn[i * 3 + 2] = -nm.getX(i); } ng.setAttribute("normal", new THREE.BufferAttribute(nn, 3)); }
  ng.setIndex(g.index ? Array.from(g.index.array).map((i) => i) : null); if (!g.index) ng.setIndex(Array.from({ length: n }, (_, i) => i));
  // reverse the winding (the axis swap above mirrored the mesh)
  const idx = ng.index.array; for (let i = 0; i < idx.length; i += 3) { const t = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = t; }
  parts.push(ng);
});
// owner 2026-12-09: model unchanged except its green → the real E5 Tokiwa blue-green (texture pixels only)
if (RAW_M && RAW_M.map) { const img = RAW_M.map.image, c = document.createElement("canvas"); c.width = img.width; c.height = img.height; const cx = c.getContext("2d"); cx.drawImage(img, 0, 0);
  const d = cx.getImageData(0, 0, c.width, c.height), px = d.data;
  for (let k = 0; k < px.length; k += 4) { const r = px[k], g = px[k + 1], b = px[k + 2]; if (g > 90 && g > r * 1.25 && g > b * 1.2) { const L = g / 255; px[k] = Math.round(0x22 * L); px[k + 1] = Math.round(0xc8 * L); px[k + 2] = Math.round(0xb6 * L); /* turquoise-teal as on the real train (owner photo) */ } }
  cx.putImageData(d, 0, 0); const t = new THREE.CanvasTexture(c); t.flipY = RAW_M.map.flipY; t.colorSpace = RAW_M.map.colorSpace; t.wrapS = RAW_M.map.wrapS; t.wrapT = RAW_M.map.wrapT; t.anisotropy = 8;
  RAW_M = RAW_M.clone(); RAW_M.map = t; }
const ALL = mergeGeometries(parts.map((g) => g.toNonIndexed()));
/** the triangles whose centre lies in [x0, x1) (model length coords), shifted so the car centre is 0 */
function cut(x0, x1, centre) {
  const p = ALL.attributes.position.array, c = ALL.attributes.color.array, uv = ALL.attributes.uv.array, nm = ALL.attributes.normal.array, P = [], C = [], U = [], N = [];
  for (let i = 0; i < p.length; i += 9) { const cxm = (p[i] + p[i + 3] + p[i + 6]) / 3; if (cxm < x0 || cxm >= x1 || (x1 < 100 && Math.max(p[i], p[i + 3], p[i + 6]) > x1 + 0.02)) continue;
    for (let k = 0; k < 9; k += 3) { P.push(p[i + k] - centre, p[i + k + 1], p[i + k + 2]); C.push(c[i + k], c[i + k + 1], c[i + k + 2]); N.push(nm[i + k], nm[i + k + 1], nm[i + k + 2]); const t = (i + k) / 3 * 2; U.push(uv[t], uv[t + 1]); } }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(C, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(U, 2)); g.setAttribute("normal", new THREE.Float32BufferAttribute(N, 3));
  if (RAW) return g;   // the model's own normals, untouched
  return toCreasedNormals(g, 1.35);   // smooth shading across all but the hardest edges (owner: no polygon lines). pnSmooth() made this mesh lumpy
}
/** PN-triangle tessellation (curved patches from the vertex normals): every flat facet of the low-poly model becomes a
 *  smooth curved surface, so no polygon edges show in the silhouette or the shading. Edges between two crease vertices
 *  stay straight (hard body edges stay crisp); all others bend with the position-shared smooth normal, so no cracks. */
function pnSmooth(g, L, xMin = -1e9) {
  const p = g.attributes.position.array, n = g.attributes.normal.array, c = g.attributes.color.array, T = p.length / 9;
  const key = (i) => `${Math.round(p[i] * 2000)},${Math.round(p[i + 1] * 2000)},${Math.round(p[i + 2] * 2000)}`;
  const SN = new Map();
  for (let t = 0; t < T; t++) { const o = t * 9; const a = new THREE.Vector3(p[o], p[o + 1], p[o + 2]), b = new THREE.Vector3(p[o + 3], p[o + 4], p[o + 5]), d = new THREE.Vector3(p[o + 6], p[o + 7], p[o + 8]);
    const fn = new THREE.Vector3().crossVectors(b.clone().sub(a), d.clone().sub(a)); if (fn.lengthSq() < 1e-14) continue; fn.normalize();
    const P = [a, b, d]; for (let k = 0; k < 3; k++) { const e1 = P[(k + 1) % 3].clone().sub(P[k]).normalize(), e2 = P[(k + 2) % 3].clone().sub(P[k]).normalize(); const ang = Math.acos(Math.min(1, Math.max(-1, e1.dot(e2))));
      const kk = key(o + k * 3); const v = SN.get(kk) || SN.set(kk, new THREE.Vector3()).get(kk); v.addScaledVector(fn, ang); } }
  for (const v of SN.values()) v.normalize();
  const crease = (i) => { const s = SN.get(key(i)); if (!s) return true; return s.x * n[i] + s.y * n[i + 1] + s.z * n[i + 2] < 0.985; };
  const out = [], on = [], oc = [];
  const V3 = (i, a) => [a[i], a[i + 1], a[i + 2]];
  for (let t = 0; t < T; t++) { const o = t * 9; const lv = (p[o] + p[o + 3] + p[o + 6]) / 3 > xMin ? L : 1; const P = [V3(o, p), V3(o + 3, p), V3(o + 6, p)], N = [V3(o, n), V3(o + 3, n), V3(o + 6, n)], C = [V3(o, c), V3(o + 3, c), V3(o + 6, c)];
    const S = [0, 1, 2].map((k) => { const s = SN.get(key(o + k * 3)); return s ? [s.x, s.y, s.z] : N[k]; }), K = [0, 1, 2].map((k) => crease(o + k * 3));
    const ctrl = (i, j) => { if (K[i] && K[j]) return P[i].map((x, q) => (2 * x + P[j][q]) / 3); const w = (P[j][0] - P[i][0]) * S[i][0] + (P[j][1] - P[i][1]) * S[i][1] + (P[j][2] - P[i][2]) * S[i][2]; return P[i].map((x, q) => (2 * x + P[j][q] - w * S[i][q]) / 3); };
    const b210 = ctrl(0, 1), b120 = ctrl(1, 0), b021 = ctrl(1, 2), b012 = ctrl(2, 1), b102 = ctrl(2, 0), b201 = ctrl(0, 2);
    const E = [0, 1, 2].map((q) => (b210[q] + b120[q] + b021[q] + b012[q] + b102[q] + b201[q]) / 6), Vc = [0, 1, 2].map((q) => (P[0][q] + P[1][q] + P[2][q]) / 3), b111 = E.map((e, q) => e + (e - Vc[q]) / 2);
    const pt = (w, u, v) => [0, 1, 2].map((q) => P[0][q] * w * w * w + P[1][q] * u * u * u + P[2][q] * v * v * v + 3 * (b210[q] * w * w * u + b120[q] * w * u * u + b201[q] * w * w * v + b021[q] * u * u * v + b102[q] * w * v * v + b012[q] * u * v * v) + 6 * b111[q] * u * v * w);
    const lin = (A, w, u, v, nm) => { const r = [0, 1, 2].map((q) => A[0][q] * w + A[1][q] * u + A[2][q] * v); if (nm) { const l = Math.hypot(...r) || 1; return r.map((x) => x / l); } return r; };
    const vert = (i, j) => { const u = i / lv, v = j / lv, w = 1 - u - v; return [pt(w, u, v), lin(N, w, u, v, true), lin(C, w, u, v)]; };
    for (let i = 0; i < lv; i++) for (let j = 0; j < lv - i; j++) {
      const tri = (A, B, D) => { for (const X of [A, B, D]) { out.push(...X[0]); on.push(...X[1]); oc.push(...X[2]); } };
      tri(vert(i, j), vert(i + 1, j), vert(i, j + 1));
      if (i + j < lv - 1) tri(vert(i + 1, j), vert(i + 1, j + 1), vert(i, j + 1));
    } }
  const r = new THREE.BufferGeometry(); r.setAttribute("position", new THREE.Float32BufferAttribute(out, 3)); r.setAttribute("normal", new THREE.Float32BufferAttribute(on, 3)); r.setAttribute("color", new THREE.Float32BufferAttribute(oc, 3));
  console.log("pnSmooth", T, "→", out.length / 9); return r;
}
// which end of the model is which: pick the end whose last 2 m is lower as the 'head' end (both are noses; use +X)
const NOSE0 = 24.7;                                        // model X where the rebuilt nose starts (head car)
const RAW = true, OWN_NOSE = RAW || false;                                    // the model's own nose is too low-poly to smooth (Loop/PN tried): analytic smooth nose
const headFlat = cut(13.2, OWN_NOSE ? 1e9 : NOSE0, HEAD_C), midFlat = cut(-13.2, 13.2, 0);
// Loop subdivision (owner: no polygon edges): the low-poly facets become smooth curved surfaces; then crease-aware normals
const subd = (g, n) => { const r = LoopSubdivision.modify(g, n, { split: true, uvSmooth: false, preserveEdges: false, flatOnly: false }); r.deleteAttribute("normal"); const o = toCreasedNormals(r, 1.0); console.log("subd", g.attributes.position.count / 3, "→", o.attributes.position.count / 3); return o; };
const headBody = [headFlat], midCar = [midFlat];
// ---- the rebuilt nose: lofted from the body section at its start
// the body section (measured on the model: sides near-vertical from just above the rail to ~3.2 m, a rounded roof to 3.69 m)
const W0 = 1.75 * (3.35 / 3.52), SEC = { ybot: 0.22, ytop: 3.69 };
function halfW(y) { const ys = 3.05; if (y <= ys) return W0 * (y < 0.5 ? 0.96 + 0.04 * (y - 0.22) / 0.28 : 1); const k = Math.min(1, (y - ys) / (SEC.ytop - ys)); return W0 * Math.pow(Math.max(0, 1 - Math.pow(k, 3.2)), 1 / 3.2); }
const NL = 15.0;                                           // nose length (real E5: 15 m)
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
function noseGeo() {
  const NS = 360, NA = 140, { ybot, ytop } = SEC;
  const pos = [], aux = [], idx = [];
  // the section outline: angle a from -π/2 (bottom centre) round the right side to +π/2 (top centre), mirrored for the left
  const sect = []; { const yb = ybot, yt = ytop; const steps = NA / 2;
    for (let i = 0; i <= steps; i++) { const t = i / steps; let y, z;
      if (t < 0.12) { z = (t / 0.12) * halfW(yb + 0.02); y = yb; }                         // flat underside
      else if (t < 0.88) { y = yb + ((t - 0.12) / 0.76) * (yt - yb); z = halfW(Math.min(y, yt - 0.02)); }
      else { y = yt; z = (1 - (t - 0.88) / 0.12) * halfW(yt - 0.03); }
      sect.push([z, y]); } }
  const full = [...sect.slice().reverse().map(([z, y]) => [-z, y]), ...sect.slice(1)];   // left bottom … top … right bottom? (closed later)
  const M = full.length;
  for (let i = 0; i <= NS; i++) {
    const s = i / NS, X = NOSE0 - HEAD_C + s * NL;
    const W = 1 - 0.6 * Math.pow(s, 1.7);                                                 // plan: long taper
    const top = 0.98 + (ytop - 0.98) * Math.pow(1 - s, 1.55);                             // profile: concave sweep down to a low tip
    const bot = ybot + 0.22 * Math.pow(s, 3);
    const cap = s > 0.94 ? Math.sqrt(Math.max(0, 1 - Math.pow((s - 0.94) / 0.06, 2))) : 1; // the rounded spatula tip
    const canopy = 0.42 * Math.exp(-Math.pow((s - 0.4) / 0.13, 2));                       // raised cab canopy
    for (let j = 0; j < M; j++) {
      const [z0, y0] = full[j]; const ry = (y0 - SEC.ybot) / (SEC.ytop - SEC.ybot);
      let z = z0 * W, y = bot + ry * (top - bot);
      const cz = Math.max(0, 1 - Math.pow(z / (0.95 * W * 1.76), 2)); y += canopy * cz * smooth(0.55, 1.0, ry);
      // pull the section to its centre at the tip
      const ym = bot + (top - bot) * 0.45; z *= cap; y = ym + (y - ym) * (0.35 + 0.65 * cap);
      pos.push(X + (s > 0.94 ? (1 - cap) * -0.0 : 0), y, z);
      aux.push(s, ry, z / (W * W0 + 1e-4));
    }
  }
  for (let i = 0; i < NS; i++) for (let j = 0; j < M - 1; j++) { const a = i * M + j, b = a + 1, c = a + M, d = c + 1; idx.push(a, c, b, b, c, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("aux", new THREE.Float32BufferAttribute(aux, 3)); g.setIndex(idx);
  g.computeVertexNormals(); return g;
}
const G = (c) => `vec3(${c.r.toFixed(4)},${c.g.toFixed(4)},${c.b.toFixed(4)})`;
export const paintM = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.36, metalness: 0.0, clearcoat: 0.55, clearcoatRoughness: 0.12, envMapIntensity: 0.55, side: THREE.DoubleSide });
// the body sides: green above the window sill line, the pink line, white below (the model's own swatches miss the pink line)
paintM.onBeforeCompile = (sh) => {
  sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vLP2;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvLP2 = position;");
  sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vLP2;").replace("#include <color_fragment>", `#include <color_fragment>
    { float y = vLP2.y; float lum = dot(diffuseColor.rgb, vec3(0.3,0.59,0.11));
      bool paint = lum > 0.1 && abs(vLP2.z) > 1.45 && y > 0.45 && y < 3.1;   // the model's dark window band too (glass stays: lum < 0.03)
      if (paint) { vec3 c = mix(${G(LIVERY.white)}, ${G(LIVERY.pink)}, smoothstep(1.946, 1.954, y)); c = mix(c, ${G(LIVERY.green)}, smoothstep(2.036, 2.044, y));
        if (y > 2.04) diffuseColor.rgb = ${G(LIVERY.green)}; else diffuseColor.rgb = c; }
      if (lum <= 0.1 && abs(vLP2.z) > 1.45 && y > 2.0 && y < 3.1) diffuseColor.rgb = vec3(0.004, 0.006, 0.009); }   // window panes: deep tinted glass`);
};
/** head / tail cars: the same paint, plus the real E5 nose livery — the green/pink line leaves the window-sill height where
 *  the nose starts and sweeps down towards the tip (the model's own nose sides are white) */
export const headM = paintM.clone();
headM.onBeforeCompile = (sh) => {
  sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vLP2;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvLP2 = position;");
  sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vLP2;").replace("#include <color_fragment>", `#include <color_fragment>
    { float y = vLP2.y, x = vLP2.x; float lum = dot(diffuseColor.rgb, vec3(0.3,0.59,0.11));
      float k = smoothstep(0.6, 13.3, x); float line = 1.95 - 1.15 * pow(k, 1.25);
      bool body = abs(vLP2.z) > 1.45 || x > 0.6;
      if (body && lum > 0.1 && y > 0.3 && y < 3.1 + 0.0 * k) {
        vec3 c = mix(${G(LIVERY.white)}, ${G(LIVERY.pink)}, smoothstep(line - 0.005, line + 0.005, y));
        c = mix(c, ${G(LIVERY.green)}, smoothstep(line + 0.085, line + 0.095, y));
        diffuseColor.rgb = c; }
      if (x > 0.6 && y >= 3.1 && lum > 0.035) diffuseColor.rgb = ${G(LIVERY.green)};
      if (lum <= 0.1 && abs(vLP2.z) > 1.45 && y > 2.0 && y < 3.1) diffuseColor.rgb = vec3(0.004, 0.006, 0.009); }`);
};
headM.customProgramCacheKey = () => "e5head";
/** the nose: same clear-coated paint, the livery drawn per pixel from (s along the nose, height, across) */
export const noseM = new THREE.MeshPhysicalMaterial({ roughness: 0.36, metalness: 0.0, clearcoat: 0.55, clearcoatRoughness: 0.12, envMapIntensity: 0.55, side: THREE.DoubleSide });
noseM.onBeforeCompile = (sh) => {
  sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nattribute vec3 aux; varying vec3 vAux; varying vec3 vLP;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvAux = aux; vLP = position;");
  sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vAux; varying vec3 vLP;").replace("#include <color_fragment>", `#include <color_fragment>
    { float s = vAux.x, ry = vAux.y, zn = abs(vAux.z); float y = vLP.y;
      // the green/pink/white split follows the nose: same height ratio as on the body, so green runs all the way to the tip
      float hgt = 0.98 + 2.71 * pow(1.0 - s, 1.55) - 0.22 - 0.22 * pow(s, 3.0);
      float r0 = 0.4986 + 0.06 * smoothstep(0.55, 1.0, s), dr = 0.09 / hgt, ew = 0.008 / hgt;
      float line = 1.95;
      vec3 c = mix(${G(LIVERY.white)}, ${G(LIVERY.pink)}, smoothstep(r0 - ew, r0 + ew, ry));
      c = mix(c, ${G(LIVERY.green)}, smoothstep(r0 + dr - ew, r0 + dr + ew, ry));
      // windscreen: a rounded pane on the canopy front, a thin black frame round it
      float e = pow((s - 0.475) / 0.07, 2.0) + pow(zn / 0.8, 3.0);
      float onTop = smoothstep(0.56, 0.58, ry);
      c = mix(c, vec3(0.03,0.035,0.04), onTop * (1.0 - smoothstep(0.985, 1.0, e)));
      c = mix(c, vec3(0.002,0.004,0.006), onTop * (1.0 - smoothstep(0.88, 0.895, e)));
      // slit headlights low on both sides of the nose
      float hl = smoothstep(0.72, 0.73, s) * (1.0 - smoothstep(0.87, 0.88, s)) * smoothstep(r0 - 0.2, r0 - 0.18, ry) * (1.0 - smoothstep(r0 - 0.08, r0 - 0.06, ry)) * smoothstep(0.35, 0.4, zn);
      c = mix(c, vec3(0.9,0.92,0.95), hl);
      if (ry < 0.04) c = vec3(0.05);
      diffuseColor.rgb = c; }`);
};
const HEAD_BODY = headBody, NOSE = noseGeo();
/** a train of n cars: head car at 0 (tip at +13.25), then intermediate cars behind (−X), and a tail car facing back */
export function makeTrain(n = 10) {
  const G = new THREE.Group();
  for (let i = 0; i < n; i++) {
    const tail = i === n - 1 && n > 1;
    const m = new THREE.Group(); for (const geo of (i === 0 || tail ? HEAD_BODY : midCar)) m.add(new THREE.Mesh(geo, RAW ? RAW_M : i === 0 || tail ? headM : paintM)); if (!OWN_NOSE && (i === 0 || tail)) m.add(new THREE.Mesh(NOSE, noseM));
    m.position.x = -i * CAR; if (tail) m.rotation.y = Math.PI;
    m.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } }); G.add(m);
  }
  return G;
}
headFlat.computeBoundingBox();
export const NOSE_TIP = OWN_NOSE ? headFlat.boundingBox.max.x : NOSE0 - HEAD_C + NL;
