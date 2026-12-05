// THE WORLD: a real sky (Poly Haven "qwantani late afternoon", CC0) turned so the sun sits where we want it, and an
// endless Utah-range desert (ridges, mesas, washes) streaming under the jet. Flight frame = world: the jet sits at the
// origin, nose toward -z; the ground moves by uDist metres (jet speed × time). Terrain uses Poly Haven aerial_rocks_02 /
// aerial_sand (CC0) at two scales + macro colour noise, lit by the same sun; uIR turns it into the DAS thermal picture
// (white-hot, green phosphor) everywhere (uIRall) or only inside a screen window (uWin, pixels) = what the visor shows.
import { THREE, H } from "./kit/hd.js";
export const NOISE = `
float hh(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float nz(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hh(i), hh(i + vec3(1,0,0)), f.x), mix(hh(i + vec3(0,1,0)), hh(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(hh(i + vec3(0,0,1)), hh(i + vec3(1,0,1)), f.x), mix(hh(i + vec3(0,1,1)), hh(i + vec3(1,1,1)), f.x), f.y), f.z); }
float fbm(vec3 p){ float a = 0.5, s = 0.0; for (int i = 0; i < 5; i++) { s += a * nz(p); p = p * 2.03 + 3.1; a *= 0.5; } return s; }
float rfbm(vec2 p){ float a = 0.5, s = 0.0; for (int i = 0; i < 5; i++) { float n = 1.0 - abs(nz(vec3(p, 1.7)) * 2.0 - 1.0); s += a * n * n; p = p * 2.1 + 1.3; a *= 0.5; } return s; }`;
// ground height (m) at ground-frame point q: ridged ranges + mesas (terraced) + dunes; the jet flies ~150 m above the base
export const HEIGHT = `
float gH(vec2 q){
  float r = rfbm(q / 2100.0) * 230.0;                                   // ranges
  float m = fbm(vec3(q / 2600.0, 4.0)); float mesa = smoothstep(0.55, 0.6, m) * 90.0; // flat-topped mesas
  mesa = floor(mesa / 15.0) * 15.0 + smoothstep(0.0, 1.0, fract(mesa / 15.0)) * 15.0;   // terraces (sandstone ledges)
  float d = fbm(vec3(q / 300.0, 2.0)) * 26.0 + fbm(vec3(q / 60.0, 9.0)) * 4.0;       // dunes + rubble
  return r + mesa + d - 360.0; }`;
const texL = new THREE.TextureLoader();
export const TEXP = [];
export const tex = (u, srgb = false, rep = true) => { let ok; TEXP.push(new Promise((r) => (ok = r))); const t = texL.load(u, ok, undefined, ok); if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };

// sun chosen in the flight frame: left of the jet, a little ahead, 22° up (the HDRI's sun elevation)
export const SUN = new THREE.Vector3(-0.75, 0.0, -0.3).normalize().multiplyScalar(Math.cos(0.38)).setY(Math.sin(0.38)).normalize();
const SUN_HDRI = new THREE.Vector3(0.81 * 0.93, 0.37, 0.59 * 0.93).normalize();   // where the sun is in the equirect
const yawHDRI = Math.atan2(SUN_HDRI.z, SUN_HDRI.x) - Math.atan2(SUN.z, SUN.x);     // rotate lookups by this about y

export function makeWorld(scene) {
  const W = new THREE.Group(); scene.add(W);
  // ---------- sky dome ----------
  const skyTex = tex("kit/ph/qwantani_late_afternoon_puresky/sky_4k.jpg", true, false);
  const SKY = { uTex: { value: skyTex }, uYaw: { value: yawHDRI }, uK: { value: 1 }, uIR: { value: 0 }, uSun: { value: SUN } };
  const skyMat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false, uniforms: SKY,
    vertexShader: `varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position = p.xyww; }`,
    fragmentShader: `uniform sampler2D uTex; uniform float uYaw, uK, uIR; uniform vec3 uSun; varying vec3 vD;
      void main(){ vec3 d = normalize(vD); float c = cos(uYaw), s = sin(uYaw); vec3 r = vec3(c * d.x - s * d.z, d.y, s * d.x + c * d.z);
        vec2 uv = vec2(atan(r.z, r.x) * 0.15915494 + 0.5, asin(clamp(max(r.y, 0.02), -1.0, 1.0)) * 0.31830988 + 0.5);
        vec3 col = texture2D(uTex, uv).rgb * uK;
        float sd = max(dot(d, uSun), 0.0); col += vec3(1.0, 0.92, 0.8) * pow(sd, 1500.0) * 6.0;          // the sun disc (HDR)
        if (uIR > 0.0) { float l = dot(col, vec3(0.3, 0.5, 0.2)); col = mix(col, vec3(0.03, 0.09, 0.05) + vec3(0.1, 0.35, 0.16) * (1.0 - d.y) * l, uIR); }
        gl_FragColor = vec4(col, 1.0); }` });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(30000, 64, 32), skyMat); sky.renderOrder = -10; sky.frustumCulled = false; W.add(sky);

  // ---------- environment for reflections: the same rotated sky, prefiltered once ----------
  const envScene = new THREE.Scene(); const envSky = new THREE.Mesh(new THREE.SphereGeometry(100, 64, 32), skyMat.clone()); envSky.material.uniforms = SKY; envScene.add(envSky);
  // v3: reflections of the REAL outside — a cube capture of this world (desert below, sky + sun above) from the jet's
  // altitude, prefiltered once. Visor, canopy and metal now mirror the ground instead of a sky-only dome.
  const env = { tex: null, ready: async () => { await Promise.all(TEXP); const pm = new THREE.PMREMGenerator(H.r);
    const crt = new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType }); const cc = new THREE.CubeCamera(1, 40000, crt);
    cc.position.set(0, 0, 0); scene.add(cc); cc.updateMatrixWorld(true); cc.update(H.r, scene); scene.remove(cc);
    env.tex = pm.fromCubemap(crt.texture).texture; return env.tex; } };

  // ---------- terrain: polar grid around the camera (dense near, coarse far) ----------
  const NR = 240, NA = 320, pos = [], idx = [];
  for (let i = 0; i <= NR; i++) { const r = i === 0 ? 0 : 3 * Math.pow(9000 / 3, i / NR); for (let j = 0; j < NA; j++) { const a = (j / NA) * Math.PI * 2; pos.push(Math.cos(a) * r, 0, Math.sin(a) * r); } }
  for (let i = 0; i < NR; i++) for (let j = 0; j < NA; j++) { const a = i * NA + j, b = i * NA + ((j + 1) % NA), c = (i + 1) * NA + j, d = (i + 1) * NA + ((j + 1) % NA); idx.push(a, b, c, b, d, c); }
  const tg = new THREE.BufferGeometry(); tg.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); tg.setIndex(idx);
  const GU = { uDist: { value: 0 }, uSun: { value: SUN }, uC: { value: new THREE.Vector2() }, uIR: { value: 0 }, uIRall: { value: 0 }, uWin: { value: new THREE.Vector4(0, 0, 0, 0) }, uWinK: { value: 0 },
    uRock: { value: tex("kit/ph/aerial_rocks_02/aerial_rocks_02_diff_2k.jpg", true) }, uSand: { value: tex("kit/ph/aerial_sand/aerial_sand_diff_2k.jpg", true) },
    uRockN: { value: tex("kit/ph/aerial_rocks_02/aerial_rocks_02_nor_gl_2k.jpg") }, uHaze: { value: new THREE.Color(0.72, 0.76, 0.82) }, uSkyK: { value: 1 }, uT: { value: 0 }, uHot: { value: 0 } };
  const terrMat = new THREE.ShaderMaterial({ uniforms: GU, fog: false,
    vertexShader: `uniform float uDist; uniform vec2 uC; varying vec3 vW; varying vec2 vQ; varying vec3 vN; ${NOISE} ${HEIGHT}
      void main(){ vec3 p = position + vec3(uC.x, 0.0, uC.y); vec2 q = vec2(p.x, p.z - uDist);
        float h = gH(q); float e = max(2.0, length(position.xz) * 0.01);
        vec3 n = normalize(vec3(gH(q - vec2(e, 0.0)) - gH(q + vec2(e, 0.0)), 2.0 * e, gH(q - vec2(0.0, e)) - gH(q + vec2(0.0, e))));
        p.y = h; vW = p; vQ = q; vN = n; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }`,
    fragmentShader: `uniform sampler2D uRock, uSand, uRockN; uniform vec3 uSun, uHaze; uniform float uIR, uIRall, uWinK, uSkyK, uT, uHot; uniform vec4 uWin; varying vec3 vW; varying vec2 vQ; varying vec3 vN; ${NOISE}
      vec3 lin(vec3 c){ return pow(c, vec3(2.2)); }
      void main(){
        vec3 n = normalize(vN); float slope = 1.0 - n.y; float dist = length(vW - cameraPosition);
        // anti-tiling: two lookups per texture at unrelated scales/rotations, blended by noise
        mat2 R1 = mat2(0.8, -0.6, 0.6, 0.8); float bl = smoothstep(0.35, 0.65, fbm(vec3(vQ / 140.0, 5.0)));
        vec3 rk = mix(texture2D(uRock, vQ / 47.0).rgb, texture2D(uRock, R1 * vQ / 29.0 + 0.37).rgb, bl) * 0.55 + texture2D(uRock, R1 * vQ / 410.0).rgb * 0.45;
        vec3 sd = mix(texture2D(uSand, vQ / 31.0).rgb, texture2D(uSand, R1 * vQ / 19.0 + 0.71).rgb, bl) * 0.5 + texture2D(uSand, R1 * vQ / 260.0).rgb * 0.45;
        float m = fbm(vec3(vQ / 1300.0, 3.0)), wash = smoothstep(0.66, 0.72, fbm(vec3(vQ / 700.0, 7.0)));
        float rock = smoothstep(0.16, 0.42, slope + (m - 0.5) * 0.2);
        vec3 base = mix(sd * vec3(1.08, 0.9, 0.74), rk, rock);
        // Utah palette: rust-red Navajo-sandstone cliffs with pale strata bands, buff flats, dark desert varnish streaks
        float strata = 0.5 + 0.5 * sin(vW.y * 0.42 + fbm(vec3(vQ / 300.0, 1.0)) * 4.0);
        vec3 cliff = mix(vec3(0.62, 0.3, 0.17), vec3(0.86, 0.66, 0.5), smoothstep(0.6, 0.95, strata) * 0.6) * (0.75 + 0.5 * dot(rk, vec3(0.33)));
        base = mix(base, cliff, rock * 0.75);
        base *= mix(vec3(1.1, 0.82, 0.64), vec3(1.0, 0.9, 0.78), smoothstep(0.3, 0.7, m));
        base = mix(base, vec3(0.8, 0.74, 0.64), wash * 0.3);                                           // pale dry washes
        float scrub = step(0.84, nz(vec3(vQ / 5.0, 1.0))) * (1.0 - rock) * smoothstep(0.35, 0.65, m); base = mix(base, vec3(0.3, 0.31, 0.22), clamp(scrub, 0.0, 1.0) * 0.55); // sagebrush
        vec3 dn = texture2D(uRockN, vQ / 47.0).xyz * 2.0 - 1.0; vec3 nn = normalize(n + vec3(dn.x, 0.0, dn.y) * 0.35 * exp(-dist / 900.0));
        float sun = max(dot(nn, uSun), 0.0), sky = 0.5 + 0.5 * nn.y;
        vec3 col = lin(base) * (vec3(1.0, 0.93, 0.82) * sun * 2.6 + vec3(0.42, 0.5, 0.65) * sky * 0.55 * uSkyK);
        float hz = 1.0 - exp(-dist / 11000.0); col = mix(col, lin(uHaze) * 0.75, hz * 0.8);
        // thermal (DAS): sun-facing rock is hottest, shade and sand cooler; green phosphor, white-hot
        bool inWin = uWinK > 0.0 && gl_FragCoord.x > uWin.x && gl_FragCoord.x < uWin.z && gl_FragCoord.y > uWin.y && gl_FragCoord.y < uWin.w;
        float ir = max(uIRall, inWin ? uWinK : 0.0) * uIR;
        if (ir > 0.0) { float th = dot(lin(base), vec3(0.4, 0.4, 0.2)) * (0.35 + 1.3 * sun) + slope * 0.08 + uHot;
          th = smoothstep(0.08, 0.95, pow(clamp(th * 1.6, 0.0, 1.0), 0.8)) * (1.0 - hz * 0.6);   // more contrast: rock ridges white-hot, shade dark
          float scan = 0.96 + 0.04 * sin(gl_FragCoord.y * 1.6);  vec3 g = vec3(0.02, 0.06, 0.03) + vec3(0.45, 1.25, 0.6) * th * scan;
          col = mix(col, g, ir); }
        gl_FragColor = vec4(col, 1.0); }` });
  const terr = new THREE.Mesh(tg, terrMat); terr.frustumCulled = false; W.add(terr);
  const groundH = () => 0;
  return { W, sky, SKY, env, terr, GU, groundH };
}
