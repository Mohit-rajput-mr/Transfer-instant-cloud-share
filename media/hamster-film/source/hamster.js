// Golden (Syrian) hamster: Objaverse c635ad41 (author a955090, CC BY) — a photo-scanned body, 4.1k tris, one photo texture.
// Made film-grade here: Phong tessellation (curved silhouette, 16× tris), smooth normals across UV seams, fur shells
// (strands from 3D cell noise on the rest surface, combed back and down, lag when running), glossy eyes, whiskers, and a
// procedural rig in the vertex shader (no skeleton in the scan): gallop gait, startle jump, breathing, head turn.
// Mesh units after the root transform: x forward (nose +x), y up, z left/right; real hamster ≈ 15 cm, film scale is a prop.
import { THREE, H } from "./kit/hd.js";
import { GLTFLoader } from "./kit/lib/jsm/loaders/GLTFLoader.js";

/** Phong tessellation of an indexed mesh: n×n sub-triangles per face, smooth normals by position (ignores UV seams) */
function tessellate(geo, n, alpha = 0.6) {
  const P = geo.attributes.position, UV = geo.attributes.uv, I = geo.index.array;
  // smooth normals keyed by position
  const key = (i) => `${P.getX(i).toFixed(4)},${P.getY(i).toFixed(4)},${P.getZ(i).toFixed(4)}`;
  const acc = new Map(), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), fn = new THREE.Vector3();
  for (let f = 0; f < I.length; f += 3) {
    a.fromBufferAttribute(P, I[f]); b.fromBufferAttribute(P, I[f + 1]); c.fromBufferAttribute(P, I[f + 2]);
    fn.subVectors(c, b).cross(a.clone().sub(b)); // area weighted
    for (let k = 0; k < 3; k++) { const kk = key(I[f + k]); const v = acc.get(kk) || new THREE.Vector3(); v.add(fn); acc.set(kk, v); }
  }
  const N = []; for (let i = 0; i < P.count; i++) N.push(acc.get(key(i)).clone().normalize());
  const pos = [], nor = [], uvs = [];
  const Pi = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()], p = new THREE.Vector3(), q = new THREE.Vector3(), t = new THREE.Vector3();
  const emit = (f, u, v) => { const w = 1 - u - v, W = [w, u, v];
    p.set(0, 0, 0); for (let k = 0; k < 3; k++) p.addScaledVector(Pi[k], W[k]);
    q.set(0, 0, 0); for (let k = 0; k < 3; k++) { const nk = N[I[f + k]]; t.copy(p).addScaledVector(nk, -p.clone().sub(Pi[k]).dot(nk)); q.addScaledVector(t, W[k]); }
    p.lerp(q, alpha); pos.push(p.x, p.y, p.z);
    t.set(0, 0, 0); for (let k = 0; k < 3; k++) t.addScaledVector(N[I[f + k]], W[k]); t.normalize(); nor.push(t.x, t.y, t.z);
    let uu = 0, vv = 0; for (let k = 0; k < 3; k++) { uu += UV.getX(I[f + k]) * W[k]; vv += UV.getY(I[f + k]) * W[k]; } uvs.push(uu, vv); };
  for (let f = 0; f < I.length; f += 3) {
    for (let k = 0; k < 3; k++) Pi[k].fromBufferAttribute(P, I[f + k]);
    for (let i = 0; i < n; i++) for (let j = 0; j < n - i; j++) {
      emit(f, i / n, j / n); emit(f, (i + 1) / n, j / n); emit(f, i / n, (j + 1) / n);
      if (j < n - i - 1) { emit(f, (i + 1) / n, j / n); emit(f, (i + 1) / n, (j + 1) / n); emit(f, i / n, (j + 1) / n); }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  return g;
}

// rig: regions found from the rest shape (see analyse notes in PLAN.md); all in mesh units
const RIG = `
uniform float uPh, uRun, uBound, uDuty, uJump, uBreath, uYaw, uPitch, uCrouch, uT, uRear;
mat3 rZ(float a){ float c = cos(a), s = sin(a); return mat3(c,s,0.0, -s,c,0.0, 0.0,0.0,1.0); }
mat3 rY(float a){ float c = cos(a), s = sin(a); return mat3(c,0.0,-s, 0.0,1.0,0.0, s,0.0,c); }
mat3 rX(float a){ float c = cos(a), s = sin(a); return mat3(1.0,0.0,0.0, 0.0,c,s, 0.0,-s,c); }
// legs (connected parts below y −0.12, measured 2026-12-05): front A (0.03,−0.21,−0.06) reaching down, front B (0.44,−0.15,0.14)
// reaching forward under the chin, hind C (−0.23,−0.18,−0.01) and D (−0.23,−0.18,0.17); midline z ≈ 0.08, nose (0.64, 0, −0.03)
// v2e gait (owner: "legs don't replicate his natural run"): rodent locomotion research (Bellardita & Kiehn 2015 Curr Biol;
// Lemieux et al. 2016 Front Neurosci; wheel-running stride studies): trot (diagonal pairs) at middle speeds, half-bound /
// bound (hind pair together, fronts staggered) at high speed; duty factor ~0.6 → ~0.4 as speed rises. Each paw now has a
// real STANCE (planted: sweeps back at ground speed, leg extends so the paw stays on the ground, no lift) and a fast SWING
// (paw lifts, the lower leg folds back, then reaches forward and unfolds to land) instead of a sine pendulum.
void leg(inout vec3 p, inout vec3 n, vec3 r, vec3 c, vec3 pv, float rest, float rr, float off, float amp, float wgt, float len){
  float w = wgt * (1.0 - smoothstep(0.07, 0.13, length((r - c) * vec3(1.0, 0.6, 1.4))));
  w *= 1.0 - smoothstep(pv.y - 0.06, pv.y + 0.02, r.y);
  if (w <= 0.0) return;
  float L = length(c - pv) + 0.02, dep = clamp((pv.y - r.y) / L, 0.0, 1.0);   // 0 at the shoulder/hip → 1 at the paw
  float u = fract(uPh + off), D = uDuty, a, lift = 0.0, tuck = 0.0;
  if (u < D) { a = mix(amp, -amp, u / D); }                                                   // stance: front → back, linear (ground speed)
  else { float s = (u - D) / (1.0 - D), e = s * s * (3.0 - 2.0 * s); a = mix(-amp, amp, e);  // swing: back → front, eased
         lift = sin(3.14159 * s); tuck = sin(3.14159 * min(1.0, s * 1.3)); }
  a = mix(0.0, a - rest * 0.6, uRun) - uRear * rr * 0.6;   // rr: the startle rear-up pose (unchanged)
  p = pv + (p - pv) * mix(1.0, len, w * smoothstep(0.1, 0.6, dep) * uRun);   // the scan's outstretched front leg is too long once it points down
  mat3 m = rZ(a * w); p = pv + m * (p - pv); n = m * n;
  p.y -= w * dep * L * (1.0 - cos(a)) * uRun;                                // leg extends in stance: the paw stays planted at the extremes
  p.y += w * dep * lift * 0.055 * uRun;                                      // swing: paw clears the ground
  if (tuck > 0.0 && dep > 0.45) { vec3 kn = pv + m * (c - pv) * 0.55; mat3 f = rZ(-0.9 * tuck * uRun * w * smoothstep(0.45, 0.9, dep)); p = kn + f * (p - kn); n = f * n; }   // lower leg / paw folds back
}
void hamDeform(inout vec3 p, inout vec3 n){
  vec3 r = p; float ph = 6.2831853 * uPh;
  // breathing: fast (≈ 1.7 breaths/s at rest), ribcage swells sideways and up
  float chest = smoothstep(-0.45, -0.05, r.x) * (1.0 - smoothstep(0.15, 0.4, r.x)) * smoothstep(-0.15, 0.05, r.y);
  float br = sin(uBreath * 6.2831853) * 0.014 * (1.0 - uRun * 0.6);
  p.z += (r.z - 0.08) * br * chest * 2.4; p.y += br * chest;
  // phase offsets blend trot → half-bound with speed (uBound). A,C on one side, B,D on the other: trot pairs A+D, B+C
  float tb = uBound;
  leg(p, n, r, vec3(0.03, -0.24, -0.06), vec3(0.06, -0.1, -0.06), -0.2, -0.25, mix(0.5, 0.5, tb), 0.5, 1.0, 1.0);    // front A
  leg(p, n, r, vec3(0.44, -0.16, 0.14), vec3(0.26, -0.08, 0.14), 1.5, 0.3, mix(0.0, 0.62, tb), 0.5, 1.0, 0.62);       // front B
  leg(p, n, r, vec3(-0.23, -0.2, -0.01), vec3(-0.16, -0.09, -0.01), -0.35, 0.15, mix(0.0, 0.0, tb), 0.62, 1.0, 1.0);   // hind C
  leg(p, n, r, vec3(-0.23, -0.2, 0.17), vec3(-0.16, -0.09, 0.17), -0.35, 0.15, mix(0.5, 0.07, tb), 0.62, 1.0, 1.0);    // hind D
  // spine: the bound arches and stretches the back; crouch before a jump; rear-up (startle) pitches the body about the hips
  float body = smoothstep(-0.2, -0.06, r.y);
  float flex = cos(ph) * uRun * uBound;   // bound: back arches as the hinds land (u=0) under the body, stretches at front reach
  p.y += body * (flex * 0.05 * (1.0 - r.x * r.x * 3.0) - uCrouch * 0.06);
  p.x += body * flex * 0.04 * r.x;
  if (uRear > 0.0) { vec3 pv = vec3(-0.25, -0.2, 0.08); mat3 m = rZ(uRear * 0.75 * smoothstep(-0.5, 0.0, r.x)); p = pv + m * (p - pv); n = m * n; }
  // head: yaw / pitch about the neck
  float headW = smoothstep(0.22, 0.42, r.x) * smoothstep(-0.14, -0.04, r.y + (r.x - 0.4) * 0.3);
  if (headW > 0.0) { vec3 pv = vec3(0.3, 0.1, 0.06); mat3 m = rY(uYaw * headW) * rZ(uPitch * headW); p = pv + m * (p - pv); n = m * n; }
}`;

const FIXC = `
// the scan's texture is one side photo projected across the body: where it grazes (rump, ear backs) it picks up the white
// studio background and grey card — repaint those texels with the coat colour, keeping their light/dark variation
vec3 fixCol(vec3 c, vec3 r){
  float l = dot(c, vec3(0.333)), sat = max(c.r, max(c.g, c.b)) - min(c.r, min(c.g, c.b));
  vec3 gold = vec3(0.42, 0.17, 0.055) * (0.75 + 0.5 * l);
  float rump = 1.0 - smoothstep(-0.66, -0.5, r.x);
  c = mix(c, vec3(0.42, 0.17, 0.055) * (0.8 + 0.4 * clamp(l * 2.0, 0.0, 1.0)), rump * (0.55 + 0.45 * smoothstep(0.12, 0.3, l)));
  float ear = smoothstep(0.2, 0.26, r.y) * smoothstep(0.1, 0.17, r.x) * (1.0 - smoothstep(0.44, 0.52, r.x));
  c = mix(c, vec3(0.6, 0.34, 0.3) * (0.75 + 0.5 * l), ear * max(1.0 - smoothstep(0.06, 0.16, sat), 1.0 - smoothstep(0.12, 0.3, l)));   // grey card / black shadow in the ear → thin pink skin
  return c;
}`;
const FUR = `
attribute float aShell; attribute float aFur; uniform float uFurLen; uniform vec3 uLag; varying float vH; varying vec3 vRest; varying float vFur;`;

export async function loadHamster(opts = {}) {
  const gl = await new GLTFLoader().loadAsync("assets/hamster_c635ad41.glb");
  let src; gl.scene.updateMatrixWorld(true); gl.scene.traverse((o) => { if (o.isMesh) src = o; });
  const geo0 = src.geometry.clone(); geo0.applyMatrix4(src.matrixWorld); geo0.rotateY(Math.PI);   // nose → +x
  const map = src.material.map; map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
  const body = tessellate(geo0, 4), shellGeo = tessellate(geo0, 2);
  // texture pixels (fur mask: no fur on pink skin — paws, ears, nose — or on the dark glossy eyes)
  const img = map.image, cv = document.createElement("canvas"); cv.width = img.width; cv.height = img.height; const cx = cv.getContext("2d"); cx.drawImage(img, 0, 0);
  const pix = cx.getImageData(0, 0, cv.width, cv.height).data;
  const texel = (u, v) => { const x = Math.min(cv.width - 1, Math.max(0, Math.round(u * (cv.width - 1)))), y = Math.min(cv.height - 1, Math.max(0, Math.round(v * (cv.height - 1)))); const i = (y * cv.width + x) * 4; return [pix[i], pix[i + 1], pix[i + 2]]; };
  const furMask = (x, y, z, u, v) => { const [R, G, B] = texel(u, v), L = (R + G + B) / 3;
    let k = 1;
    if (R > 150 && R - G > 35 && B > G - 10) k = 0;                                   // pink skin
    if (L < 70 && x > 0.45 && y < 0.2 && y > 0.0) k = 0;                              // eyes
    if (y > 0.3 && x > 0.15 && x < 0.45) k *= 0.15;                                   // ears
    if (x > 0.55) k *= 0.35;                                                          // short fur on the muzzle
    if (y < -0.12) k *= 0.3;                                                          // legs
    return k; };
  { const P = shellGeo.attributes.position, UVa = shellGeo.attributes.uv, f = new Float32Array(P.count);
    for (let i = 0; i < P.count; i++) f[i] = furMask(P.getX(i), P.getY(i), P.getZ(i), UVa.getX(i), UVa.getY(i));
    shellGeo.setAttribute("aFur", new THREE.BufferAttribute(f, 1)); }
  { const P = body.attributes.position, UVa = body.attributes.uv, f = new Float32Array(P.count);
    for (let i = 0; i < P.count; i++) { const [R, G, B] = texel(UVa.getX(i), UVa.getY(i)); f[i] = ((R + G + B) / 3 < 70 && P.getX(i) > 0.45 && P.getY(i) < 0.2 && P.getY(i) > 0.0) ? 1 : 0; }   // the eyes sit at x≈0.52, y≈0.12 (the dark ear base at x≈0.35, y≈0.25 is not an eye)
    
    body.setAttribute("aEye", new THREE.BufferAttribute(f, 1)); }
  const U = { uPh: { value: 0 }, uRun: { value: 0 }, uBound: { value: 0 }, uDuty: { value: 0.6 }, uJump: { value: 0 }, uBreath: { value: 0 }, uYaw: { value: 0 }, uPitch: { value: 0 }, uCrouch: { value: 0 }, uRear: { value: 0 }, uT: { value: 0 },
    uLid: { value: 0 }, uLag: { value: new THREE.Vector3() }, uFurLen: { value: opts.furLen ?? 0.032 } };
  const deformV = (sh, extra = "", after = "") => { Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\n" + RIG + extra)
      .replace("#include <beginnormal_vertex>", "vec3 objectNormal = vec3(normal); vec3 hP = position; hamDeform(hP, objectNormal);" + after + "\n#ifdef USE_TANGENT\nvec3 objectTangent = vec3(tangent.xyz);\n#endif")
      .replace("#include <begin_vertex>", "vec3 transformed = hP;"); };
  // skin: the photo texture; eyes made wet and glossy
  const mat = new THREE.MeshPhysicalMaterial({ map, roughness: 0.82, metalness: 0, sheen: 0.6, sheenRoughness: 0.5, sheenColor: new THREE.Color(0xffd9a8) });
  mat.onBeforeCompile = (sh) => { deformV(sh, "attribute float aEye; varying float vEye; varying vec3 vRP;", "vEye = aEye; vRP = position;");
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying float vEye; varying vec3 vRP; uniform float uLid;" + FIXC)
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor = mix(roughness, 0.06, smoothstep(0.3, 0.9, vEye) * (1.0 - uLid));")
      .replace("#include <map_fragment>", "#include <map_fragment>\n diffuseColor.rgb = fixCol(diffuseColor.rgb, vRP); diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.012, 0.010, 0.012), vec3(0.2, 0.085, 0.03), uLid), smoothstep(0.3, 0.9, vEye));"); };
  mat.customProgramCacheKey = () => "ham";
  const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  depth.onBeforeCompile = (sh) => { Object.assign(sh.uniforms, U); sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\n" + RIG).replace("#include <begin_vertex>", "vec3 hP = position; vec3 hN = vec3(0.0,1.0,0.0); hamDeform(hP, hN); vec3 transformed = hP;"); };
  depth.customProgramCacheKey = () => "hamdepth";
  const g = new THREE.Group(); const m = new THREE.Mesh(body, mat); m.castShadow = m.receiveShadow = true; m.customDepthMaterial = depth; m.frustumCulled = false; g.add(m);
  // fur: NS shells, one instanced draw; strands from 3D cell noise on the rest surface; combed back + down; roots shadowed
  const NS = opts.shells ?? 18;
  const sg = shellGeo.clone(); const inst = new THREE.InstancedMesh(sg, null, NS);
  const aShell = new Float32Array(NS); for (let i = 0; i < NS; i++) { aShell[i] = (i + 1) / NS; inst.setMatrixAt(i, new THREE.Matrix4()); }
  sg.setAttribute("aShell", new THREE.InstancedBufferAttribute(aShell, 1));
  const fur = new THREE.MeshStandardMaterial({ map, roughness: 0.9, metalness: 0 });
  fur.onBeforeCompile = (sh) => { deformV(sh, FUR, `
      vH = aShell; vRest = position; vFur = aFur;
      vec3 comb = vec3(-1.0, -0.35, 0.0) - objectNormal * dot(vec3(-1.0, -0.35, 0.0), objectNormal);
      hP += objectNormal * uFurLen * aShell * aFur + (comb * 0.55 * uFurLen + uLag) * aShell * aShell * aFur;`);
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", `#include <common>
      varying float vH; varying vec3 vRest; varying float vFur;
      ${FIXC}
      float h31(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }`)
      .replace("#include <clipping_planes_fragment>", `#include <clipping_planes_fragment>
      { vec3 q = vRest * 380.0; vec3 c = floor(q); float rnd = h31(c); vec3 f = fract(q) - 0.5;
        float rad = 0.62 * (1.0 - vH * 0.85);                   // strands taper to the tip
        if (vFur < 0.05 || rnd < vH * 0.9 + (1.0 - vFur) * 0.6 || length(f) > rad) discard; }`)
      .replace("#include <map_fragment>", `#include <map_fragment>
      diffuseColor.rgb = fixCol(diffuseColor.rgb, vRest) * mix(0.42, 1.12, vH);                    // roots in the shade of the coat, tips catch light`); };
  fur.customProgramCacheKey = () => "hamfur";
  inst.material = fur; inst.frustumCulled = false; inst.castShadow = false; inst.receiveShadow = true; g.add(inst);
  // whiskers (mystacial vibrissae): ~11 a side from the whisker pads, fanning back and out, tapering, slight droop; they whisk
  { const pos = [], wv = [], idx = []; const R = (k) => { const x = Math.sin(k * 91.7 + 3.1) * 43758.5; return x - Math.floor(x); };
    for (const side of [-1, 1]) for (let i = 0; i < 11; i++) {
      const row = i % 4, col = Math.floor(i / 4), L = 0.22 + R(i + side * 20) * 0.2 + (row < 2 ? 0.08 : 0);
      const root = new THREE.Vector3(0.575 - col * 0.025, 0.035 - row * 0.022, -0.03 + side * (0.05 + col * 0.008));
      const dir = new THREE.Vector3(-0.35 - R(i * 3 + side) * 0.35, (1.5 - row) * 0.22 + (R(i * 7) - 0.5) * 0.15, side * (0.85 + R(i * 5) * 0.3)).normalize();
      const pts = []; for (let k = 0; k <= 8; k++) { const u = k / 8; pts.push(root.clone().addScaledVector(dir, L * u).add(new THREE.Vector3(0, -0.06 * u * u * L, 0))); }
      const curve = new THREE.CatmullRomCurve3(pts), tg = new THREE.TubeGeometry(curve, 16, 1, 3, false), tp = tg.attributes.position, base = pos.length / 3;
      for (let k = 0; k < tp.count; k++) { const seg = Math.floor(k / 4), u = seg / 16, c = curve.getPointAt(u), p = new THREE.Vector3().fromBufferAttribute(tp, k);
        p.sub(c).multiplyScalar(0.0028 * (1 - u * 0.85)).add(c); pos.push(p.x, p.y, p.z); wv.push(u, side, i); }
      for (let k = 0; k < tg.index.count; k++) idx.push(tg.index.array[k] + base);
    }
    const wg = new THREE.BufferGeometry(); wg.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); wg.setAttribute("aW", new THREE.Float32BufferAttribute(wv, 3)); wg.setIndex(idx); wg.computeVertexNormals();
    const wm = new THREE.MeshStandardMaterial({ color: 0xe8e2d8, roughness: 0.35, metalness: 0, transparent: true, opacity: 0.85 });
    wm.onBeforeCompile = (sh) => { Object.assign(sh.uniforms, U);
      sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\n" + RIG + "\nattribute vec3 aW;")
        .replace("#include <beginnormal_vertex>", `vec3 objectNormal = vec3(normal); vec3 hP = position;
          { float a = (sin(uT * 52.0 + aW.z * 0.3) * 0.5 + 0.5) * 0.22 * aW.x * aW.x; vec3 pad = vec3(0.57, 0.02, -0.03 + aW.y * 0.05);
            float c = cos(a * aW.y), s2 = sin(a * aW.y); vec3 d = hP - pad; hP = pad + vec3(c * d.x - s2 * d.z, d.y, s2 * d.x + c * d.z); }
          hamDeform(hP, objectNormal);`)
        .replace("#include <begin_vertex>", "vec3 transformed = hP;"); };
    wm.customProgramCacheKey = () => "hamwhisk";
    const wmesh = new THREE.Mesh(wg, wm); wmesh.frustumCulled = false; g.add(wmesh); }
  return { group: g, U, mesh: m, fur: inst, map };
}
