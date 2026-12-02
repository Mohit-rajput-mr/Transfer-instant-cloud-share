// The farm world for "300 hens": ground that really wears to bare dirt, grass blades with wind and grazing, sky/sun for the
// time of day, poultry netting, and PHYSICS particles (dirt clods, dust, pellets) that are integrated analytically, so any frame
// can be rendered on its own (the render farm renders frames out of order).
import { THREE, H } from "./kit/hd.js";
const { V, clamp, lerp } = H;
const texL = new THREE.TextureLoader();
export const tex = (u, srgb = false, rep = 1) => { const t = texL.load(u); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep, rep); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
const PH = (n, m) => `kit/ph/${n}/${n}_${m}_2k.jpg`;
export const pbr = (n, rep, o = {}) => new THREE.MeshStandardMaterial({ map: tex(PH(n, "diff"), true, rep), normalMap: tex(PH(n, "nor_gl"), false, rep), roughnessMap: tex(PH(n, "rough"), false, rep), roughness: 1, metalness: 0, ...o });

// ---------------------------------------------------------------- wear: where the ground is bare
// Up to 6 rectangles (x0, z0, x1, z1) each with an amount 0..1 (0 = lush grass, 1 = bare dirt). Wear starts at noise lows and
// along the hens' favourite paths, so it spreads in patches like a real overgrazed paddock — the same function drives the
// ground shader AND the grass blade heights.
export const WEAR = { rects: Array.from({ length: 6 }, () => new THREE.Vector4(0, 0, 0, 0)), amt: new Float32Array(6) };
const WEAR_GLSL = `
uniform vec4 uWR[6]; uniform float uWA[6];
float wh(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float wn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(wh(i), wh(i + vec2(1,0)), f.x), mix(wh(i + vec2(0,1)), wh(i + vec2(1,1)), f.x), f.y); }
float wearAt(vec2 p){ float w = 0.0; float n = wn(p * 0.35) * 0.6 + wn(p * 1.3) * 0.3 + wn(p * 5.0) * 0.1;
  for (int i = 0; i < 6; i++) { vec4 r = uWR[i]; if (uWA[i] <= 0.0) continue; vec2 d = max(vec2(r.x, r.y) - p, p - vec2(r.z, r.w)); float inside = 1.0 - smoothstep(-0.3, 0.3, max(d.x, d.y));
    w = max(w, inside * smoothstep(n - 0.12, n + 0.12, uWA[i] * 1.25 - 0.1)); }
  return w; }
`;
const wearUniforms = { uWR: { value: WEAR.rects }, uWA: { value: WEAR.amt } };
export function setWear(i, x0, z0, x1, z1, a) { WEAR.rects[i].set(x0, z0, x1, z1); WEAR.amt[i] = a; }
export function clearWear() { WEAR.amt.fill(0); }

// ---------------------------------------------------------------- ground
export function makeGround() {
  const grass = pbr("leafy_grass", 1), dirt = pbr("dirt", 1);
  const mat = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0 });
  const T = { gD: grass.map, gN: grass.normalMap, dD: dirt.map, dN: dirt.normalMap, lD: tex(PH("sparse_grass", "diff"), true) };
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, wearUniforms, { tGD: { value: T.gD }, tGN: { value: T.gN }, tDD: { value: T.dD }, tDN: { value: T.dN }, tLD: { value: T.lD } });
    sh.vertexShader = "varying vec3 vWP;\n" + sh.vertexShader.replace("#include <worldpos_vertex>", "#include <worldpos_vertex>\n vWP = (modelMatrix * vec4(transformed, 1.0)).xyz;");
    sh.fragmentShader = "varying vec3 vWP; uniform sampler2D tGD, tGN, tDD, tDN, tLD;\n" + WEAR_GLSL + sh.fragmentShader
      .replace("#include <map_fragment>", `vec2 uvG = vWP.xz / 2.2, uvD = vWP.xz / 2.6; float wr = wearAt(vWP.xz);
        vec3 g = texture2D(tGD, uvG).rgb * mix(0.75, 1.2, wn(vWP.xz * 0.08)) * mix(0.85, 1.1, wn(vWP.xz * 0.013 + 7.0)); g = mix(g, texture2D(tLD, vWP.xz / 3.1).rgb, 0.25 * wn(vWP.xz * 0.05 + 3.0));
        g *= mix(vec3(0.62, 0.98, 0.42), vec3(0.85, 0.95, 0.5), wn(vWP.xz * 0.02 + 1.0)) * 0.92;
        vec3 d = texture2D(tDD, uvD).rgb * vec3(0.95, 0.85, 0.72) * mix(0.8, 1.15, wn(vWP.xz * 0.11 + 5.0)); d = mix(d, texture2D(tDD, vWP.xz / 9.7).rgb * vec3(0.9, 0.8, 0.68), 0.35);
        diffuseColor.rgb *= mix(g, d, wr);`)
      .replace("#include <normal_fragment_maps>", `{ vec3 nG = texture2D(tGN, uvG).xyz * 2.0 - 1.0, nD = texture2D(tDN, uvD).xyz * 2.0 - 1.0; vec3 mn = normalize(mix(nG, nD, wr)); mn.xy *= 0.9; normal = normalize(tbn * mn); }`)
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor = mix(0.95, 0.88, wr);");
  };
  mat.customProgramCacheKey = () => "farmground";
  const g = new THREE.PlaneGeometry(900, 900, 1, 1); g.rotateX(-Math.PI / 2); g.computeTangents?.();
  const m = new THREE.Mesh(g, mat); m.receiveShadow = true; m.material.normalMap = T.gN; // forces tangent space code (tbn)
  return m;
}

// ---------------------------------------------------------------- grass blades: instanced, wind, grazed by WEAR
// Real pasture grass: 8–15 cm, ~2–4 mm wide blades, colour varies blade to blade; wind bends the tips with gusts that travel
// across the field (a front moving downwind at ~2 m/s), plus each blade's own flutter.
export function makeGrass(n = 280000, size = 16) {
  const seg = 4, w = 0.004, geo = new THREE.BufferGeometry(); const P = [], U = [], I = [];
  for (let i = 0; i <= seg; i++) { const v = i / seg, ww = w * (1 - v * 0.85); P.push(-ww, v, 0, ww, v, 0); U.push(0, v, 1, v); }
  for (let i = 0; i < seg; i++) { const a = i * 2; I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  geo.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); geo.setAttribute("uv", new THREE.Float32BufferAttribute(U, 2)); geo.setIndex(I); geo.computeVertexNormals();
  const ig = new THREE.InstancedBufferGeometry().copy(geo); ig.instanceCount = n;
  const off = new Float32Array(n * 4), off2 = new Float32Array(n * 3); H.reseed(321);
  // tufts: real pasture grows in clumps (tillers) — 8–30 blades round a centre, plus scattered singles
  let cx = 0, cz = 0, left = 0;
  for (let i = 0; i < n; i++) { if (left <= 0) { cx = (H.rnd() - 0.5) * size; cz = (H.rnd() - 0.5) * size; left = 8 + Math.floor(H.rnd() * 22); } left--;
    const r = Math.sqrt(-2 * Math.log(H.rnd() + 1e-6)) * 0.035, a = H.rnd() * 6.283; const single = H.rnd() < 0.25;
    off[i * 4] = single ? (H.rnd() - 0.5) * size : cx + Math.cos(a) * r; off[i * 4 + 1] = single ? (H.rnd() - 0.5) * size : cz + Math.sin(a) * r;
    off[i * 4 + 2] = H.rnd() * 6.283; off[i * 4 + 3] = H.rnd();
    off2[i * 3] = H.rnd() * 0.6;                 // lean (rad)
    off2[i * 3 + 1] = 0.4 + H.rnd() * 1.1;       // width factor
    off2[i * 3 + 2] = H.rnd(); }                 // dry tip amount
  ig.setAttribute("aOff", new THREE.InstancedBufferAttribute(off, 4)); ig.setAttribute("aOff2", new THREE.InstancedBufferAttribute(off2, 3));
  const uni = { uT: { value: 0 }, uC: { value: new THREE.Vector2() }, uSize: { value: size }, uWind: { value: 1 }, uH: { value: 1 } };
  const mat = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.75 });
  mat.onBeforeCompile = (sh) => { Object.assign(sh.uniforms, uni, wearUniforms);
    sh.vertexShader = `attribute vec4 aOff; attribute vec3 aOff2; uniform float uT, uSize, uWind, uH; uniform vec2 uC; varying float vV; varying float vR; varying float vDry;\n` + WEAR_GLSL + sh.vertexShader
      .replace("#include <begin_vertex>", `
        // blades tile round the camera target so the patch follows the camera (wrap into [−size/2, size/2))
        vec2 wp = floor(uC / uSize) * uSize + aOff.xy; wp += uSize * floor((uC - wp) / uSize + 0.5);
        float wr = wearAt(wp); float hgt = (0.05 + 0.07 * aOff.w * aOff.w) * (1.0 - wr * 0.97) * uH;
        float edge = 1.0 - smoothstep(uSize * 0.38, uSize * 0.5, length(wp - uC));          // fade at the patch edge
        float c = cos(aOff.z), s = sin(aOff.z); float yy = position.y; float lean = aOff2.x + 0.25 * yy;   // curl: lean grows toward the tip
        vec3 p = vec3(position.x * aOff2.y, yy * hgt * edge * cos(lean * yy), 0.0); p.z = sin(lean * yy) * yy * hgt * edge; p = vec3(p.x * c - p.z * s, p.y, p.x * s + p.z * c);
        float gust = 0.5 + 0.5 * sin(dot(wp, vec2(0.42, 0.25)) - uT * 2.0) ; float flut = sin(uT * 7.0 + aOff.w * 40.0) * 0.12;
        float bend = (0.35 * gust + flut + 0.15 * aOff.w) * uWind * position.y * position.y;
        p.x += bend * hgt * 0.9; p.y -= bend * bend * hgt * 0.25;
        vec3 transformed = p + vec3(wp.x, 0.0, wp.y); vV = position.y; vR = aOff.w; vDry = aOff2.z;`)
      .replace("#include <beginnormal_vertex>", "vec3 objectNormal = vec3(sin(aOff.z), 0.4, cos(aOff.z));");
    sh.fragmentShader = "varying float vV; varying float vR; varying float vDry;\n" + sh.fragmentShader.replace("#include <color_fragment>", `#include <color_fragment>
      diffuseColor.rgb = mix(vec3(0.09, 0.16, 0.04), mix(vec3(0.24, 0.40, 0.10), vec3(0.42, 0.50, 0.18), vR), vV) * (0.8 + 0.35 * vR); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.62, 0.56, 0.32), smoothstep(0.7, 1.0, vV) * step(0.75, vDry) * 0.7);`);
  };
  mat.customProgramCacheKey = () => "grassblades";
  const m = new THREE.Mesh(ig, mat); m.frustumCulled = false; m.receiveShadow = true; m.userData.uni = uni;
  m.follow = (t, c) => { uni.uT.value = t; uni.uC.value.set(c.x, c.z); };
  return m;
}

// ---------------------------------------------------------------- sky + sun for the time of day
export function makeSky() {
  const day = tex("kit/ph/qwantani_noon_puresky/sky_4k.jpg", true), dusk = tex("kit/ph/belfast_sunset_puresky/sky_4k.jpg", true);
  const mat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { d: { value: day }, k: { value: dusk }, mixK: { value: 0 }, night: { value: 0 } },
    vertexShader: `varying vec2 vUv; varying vec3 vD; void main(){ vUv = uv; vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform sampler2D d, k; uniform float mixK, night; varying vec2 vUv; varying vec3 vD;
      void main(){ vec2 uv = vec2(1.0 - vUv.x, vUv.y); vec3 c = mix(texture2D(d, uv).rgb, texture2D(k, uv).rgb, mixK);
        vec3 n = mix(vec3(0.010, 0.016, 0.035), vec3(0.04, 0.07, 0.14), smoothstep(-0.1, 0.5, vD.y)); float st = step(0.9985, fract(sin(dot(floor(vD * 900.0), vec3(12.9, 78.2, 37.7))) * 43758.5)) * smoothstep(0.05, 0.3, vD.y);
        gl_FragColor = vec4(mix(c, n + st * 0.8, night), 1.0); }` });
  return { mat, set(dayMix, nightK) { mat.uniforms.mixK.value = dayMix; mat.uniforms.night.value = nightK; } };
}
/** time of day: 0 = noon, 1 = sunset, 2 = night (blends); moves the sun and the light colours, shadow box follows `c` */
export function setTime(sky, tod, c, shadow = 22) {
  const dusk = clamp(tod), night = clamp(tod - 1);
  sky.set(dusk, night); H.backdrop.material = sky.mat; H.backdrop.scale.setScalar(3);
  const el = lerp(lerp(55, 6, dusk), 38, night) * Math.PI / 180, az = lerp(0.7, 1.9, dusk);
  const dir = V(Math.cos(el) * Math.sin(az), Math.sin(Math.max(el, 0.05)), Math.cos(el) * Math.cos(az));
  H.key.position.copy(c).addScaledVector(dir, 60); H.key.target.position.copy(c);
  H.key.color.setRGB(1, lerp(0.96, 0.62, dusk), lerp(0.9, 0.38, dusk)).lerp(new THREE.Color(0x9fb4ff), night);
  H.key.intensity = lerp(lerp(3.2, 2.0, dusk), 1.1, night); H.r.toneMappingExposure = lerp(1.0, 1.55, night);
  H.hemi.color.setRGB(lerp(0.78, 0.9, dusk), lerp(0.86, 0.62, dusk), lerp(1, 0.6, dusk)).lerp(new THREE.Color(0x203860), night); H.hemi.groundColor.set(0x3a3a22);
  H.hemi.intensity = lerp(lerp(0.85, 0.55, dusk), 0.42, night); H.envK.value = lerp(0.25, 0.05, night); H.rimA.intensity = 0; H.rimB.intensity = 0;
  const sc = H.key.shadow.camera; if (sc.right !== shadow) { Object.assign(sc, { left: -shadow, right: shadow, top: shadow, bottom: -shadow, near: 1, far: 160 }); sc.updateProjectionMatrix(); }
  H.key.shadow.bias = -0.0004; H.key.shadow.normalBias = 0.03;
  H.scene.fog = new THREE.FogExp2(new THREE.Color(0xb8c9d8).lerp(new THREE.Color(0xd89a70), dusk * 0.7).lerp(new THREE.Color(0x0a1020), night), lerp(0.0016, 0.004, night));
}

// ---------------------------------------------------------------- PHYSICS particles (analytic: any t on its own)
// Each particle: emitted at t0 from p0 with v0; quadratic drag is approximated by linear drag k (per kind); gravity g;
// it falls until it meets the ground, where it STOPS (dry soil: almost no bounce, a little slide) and stays as a crumb.
// Fine dust has high drag and a small settling speed (terminal velocity ~0.05–0.3 m/s for 10–50 µm grains) and drifts with
// the wind, so it hangs in the air and spreads — clods fly on short arcs and land in 0.2–0.4 s.
const G = 9.81;
export const KIND = { clod: { k: 1.2, r: [0.004, 0.012], col: 0x6b5538 }, grit: { k: 3, r: [0.0015, 0.004], col: 0x8a7458 }, dust: { k: 14, r: [0.08, 0.22], col: 0xc2a888 }, pellet: { k: 0.4, r: [0.0025, 0.0035], col: 0x9b7a42 }, shell: { k: 0.6, r: [0.003, 0.007], col: 0xe9e3d4 } };
function pos(p0, v0, k, wind, t, out) {           // linear-drag ballistic, closed form
  const e = Math.exp(-k * t), a = (1 - e) / k;
  out.set(p0.x + v0.x * a + wind.x * (t - a), p0.y + v0.y * a - (G / k) * (t - a), p0.z + v0.z * a + wind.z * (t - a)); return out; }
export function makeParticles(max = 6000) {
  const clodGeo = new THREE.IcosahedronGeometry(1, 0); const cm = new THREE.MeshStandardMaterial({ roughness: 1, vertexColors: false });
  const clods = new THREE.InstancedMesh(clodGeo, cm, max); clods.castShadow = true; clods.receiveShadow = true; clods.frustumCulled = false; clods.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3);
  const dustTex = H.canvasTex(64, 64, (g, w, h) => { const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, "rgba(255,255,255,0.55)"); r.addColorStop(0.5, "rgba(255,255,255,0.18)"); r.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = r; g.fillRect(0, 0, w, h); });
  const dm = new THREE.MeshBasicMaterial({ map: dustTex, transparent: true, depthWrite: false, color: KIND.dust.col, opacity: 0.8 });
  const dust = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), dm, max); dust.frustumCulled = false;
  const emitters = [];
  const sys = { clods, dust, emitters,
    /** emit n particles of `kind` at times t0 + i·dt from `at(i)` with velocity `vel(i)` (deterministic) */
    burst(kind, n, t0, dt, at, vel, wind = V(0, 0, 0)) { emitters.push({ kind, n, t0, dt, at, vel, wind }); },
    clear() { emitters.length = 0; },
    update(t, cam) { const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s = V(0, 0, 0), p = V(0, 0, 0), c = new THREE.Color(); let nc = 0, nd = 0; H.reseed(77);
      for (const e of emitters) { const K = KIND[e.kind];
        for (let i = 0; i < e.n; i++) { const te = e.t0 + i * e.dt; if (t < te) break; const age = t - te; const r = lerp(K.r[0], K.r[1], ((i * 0.618) % 1));
          const p0 = e.at(i), v0 = e.vel(i);
          if (e.kind === "dust") { if (age > 6 || nd >= max) continue; pos(p0, v0, K.k, e.wind, age, p); p.y = Math.max(p.y + Math.min(age, 3) * 0.02, 0.02); const grow = r * (1 + age * 1.6), a = Math.exp(-age * 0.55);
            q.copy(cam.quaternion); s.set(grow, grow, grow); m4.compose(p, q, s); dust.setMatrixAt(nd, m4); dust.setColorAt?.(nd, c.set(K.col).multiplyScalar(0.7 + 0.3 * a)); nd++; continue; }
          if (nc >= max) continue;
          // find landing time (first y ≤ r) by stepping, then rest there
          let tl = age; for (let tt = 0; tt <= age; tt += 0.01) { pos(p0, v0, K.k, e.wind, tt, p); if (tt > 0.02 && p.y <= r) { tl = tt; break; } }
          pos(p0, v0, K.k, e.wind, tl, p); if (tl < age) p.y = r * 0.6;
          q.setFromEuler(new THREE.Euler(i * 1.3, i * 2.1, i * 0.7)); s.set(r, r * 0.75, r * 1.1); m4.compose(p, q, s); clods.setMatrixAt(nc, m4); clods.setColorAt(nc, c.set(K.col).multiplyScalar(0.75 + 0.5 * ((i * 0.37) % 1))); nc++; } }
      clods.count = nc; dust.count = nd; clods.instanceMatrix.needsUpdate = true; dust.instanceMatrix.needsUpdate = true; if (clods.instanceColor) clods.instanceColor.needsUpdate = true; if (dust.instanceColor) dust.instanceColor.needsUpdate = true; },
  };
  return sys;
}

// ---------------------------------------------------------------- poultry netting (electric): posts + 13 horizontal strands + verticals
export function makeNetting(pts, h = 1.06) {
  const grp = new THREE.Group(); const postM = new THREE.MeshStandardMaterial({ color: 0xf2f2ee, roughness: 0.5 }), tipM = new THREE.MeshStandardMaterial({ color: 0xff6a1a, roughness: 0.5 });
  const lineP = [];
  for (let s = 0; s < pts.length - 1; s++) { const a = pts[s], b = pts[s + 1], L = a.distanceTo(b), np = Math.max(1, Math.round(L / 3.5));
    for (let k = 0; k <= np; k++) { const p = a.clone().lerp(b, k / np); const post = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, h + 0.15, 6), postM); post.position.copy(p).setY((h + 0.15) / 2 - 0.15); post.castShadow = true; grp.add(post); const tip = new THREE.Mesh(new THREE.ConeGeometry(0.013, 0.05, 6), tipM); tip.position.copy(p).setY(h + 0.02); grp.add(tip); }
    for (let j = 0; j < 13; j++) { const y = 0.03 + Math.pow(j / 12, 1.25) * (h - 0.03); for (let k = 0; k < np; k++) { const p0 = a.clone().lerp(b, k / np), p1 = a.clone().lerp(b, (k + 1) / np); const mid = p0.clone().lerp(p1, 0.5); const sag = 0.02 + 0.03 * (1 - j / 12); lineP.push(p0.x, y, p0.z, mid.x, y - sag, mid.z, mid.x, y - sag, mid.z, p1.x, y, p1.z); } }
    const nv = Math.round(L / 0.12); for (let k = 0; k <= nv; k++) { const p = a.clone().lerp(b, k / nv); lineP.push(p.x, 0.02, p.z, p.x, h - 0.02, p.z); } }
  const lg = new THREE.BufferGeometry(); lg.setAttribute("position", new THREE.Float32BufferAttribute(lineP, 3));
  const lines = new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: 0xcfcac0, transparent: true, opacity: 0.45 })); grp.add(lines);
  grp.rise = (k) => { grp.visible = k > 0.001; grp.scale.set(1, Math.max(0.001, k), 1); };
  return grp;
}
