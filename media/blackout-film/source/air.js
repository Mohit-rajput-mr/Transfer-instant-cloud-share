// THE NIGHT AIR SET: Serbia from 3–9 km up on the night of 2 May 1999. The ground lights are REAL — NASA VIIRS Black Marble
// (public domain, GIBS) for 42–46.5°N, 18.5–23.5°E, mapped 1:1 in metres around Belgrade — with a street-grid shader adding
// the fine detail the 500 m satellite pixels can't. A soft cloud deck lit orange from below, a starry sky with the blue
// rim of the horizon, and the blackout: lights die region by region from the five hit switchyards.
import { THREE, H } from "./kit/hd.js";
const { V, clamp, lerp } = H;
const scene = H.scene;
export const NOISE = `float hh(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
float vn(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hh(i), hh(i + vec3(1,0,0)), f.x), mix(hh(i + vec3(0,1,0)), hh(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(hh(i + vec3(0,0,1)), hh(i + vec3(1,0,1)), f.x), mix(hh(i + vec3(0,1,1)), hh(i + vec3(1,1,1)), f.x), f.y), f.z); }
float fbm(vec3 p){ float a = 0.5, s = 0.0; for (int i = 0; i < 5; i++){ s += a * vn(p); p *= 2.03; a *= 0.5; } return s; }`;

// ---------- geography: metres around Belgrade (x east, z south) ----------
const LON0 = 20.46, LAT0 = 44.81, MX = 79100, MZ = 111200;
export const geo = (lat, lon, y = 0) => V((lon - LON0) * MX, y, -(lat - LAT0) * MZ);
const BB = { w: 18.5, e: 23.5, s: 42.0, n: 46.5 };
// the five switchyards hit on 2 May 1999 (approximate sites): Obrenovac (TENT A), Belgrade-8, Drmno/Kostolac, Bajina Bašta area, Niš
export const YARDS = [geo(44.66, 20.17), geo(44.79, 20.53), geo(44.70, 21.22), geo(43.97, 19.57), geo(43.33, 21.90)];
export const AIR = new THREE.Group(); scene.add(AIR);
export const U = { uTime: { value: 0 }, uOut: { value: 0 }, uOutT: { value: 0 }, uYards: { value: YARDS.map((p) => new THREE.Vector2(p.x, p.z)) }, uDark: { value: 0 } };

// ---------- sky: stars, deep navy zenith, the thin blue rim of the horizon, a faint orange city haze low down ----------
export const SKY = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 32), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false, uniforms: U,
  vertexShader: `varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position = p.xyww; }`,
  fragmentShader: `varying vec3 vD; uniform float uDark; ${NOISE}
  void main(){ vec3 d = normalize(vD); float h = d.y;
    vec3 zen = vec3(0.004, 0.009, 0.03), mid = vec3(0.02, 0.06, 0.2), rim = vec3(0.16, 0.36, 0.75);
    vec3 c = mix(mid, zen, smoothstep(0.0, 0.55, h));
    c = mix(c, rim, pow(1.0 - clamp(abs(h + 0.035) * 6.0, 0.0, 1.0), 3.0) * 0.9);
    c += vec3(0.25, 0.12, 0.05) * pow(1.0 - clamp(abs(h + 0.06) * 9.0, 0.0, 1.0), 4.0) * 0.35 * (1.0 - uDark);
    // stars: hashed cells on the sphere, a few bright, many faint, slight colour
    vec3 q = d * 420.0; vec3 cell = floor(q); vec3 f = fract(q) - 0.5; float r = hh(cell);
    float s = step(0.985, r) * smoothstep(0.17, 0.0, length(f)) * (0.4 + 3.0 * pow(hh(cell + 3.1), 6.0));
    c += s * mix(vec3(0.75, 0.85, 1.0), vec3(1.0, 0.9, 0.75), hh(cell + 7.0)) * smoothstep(-0.02, 0.12, h);
    gl_FragColor = vec4(c, 1.0); }` }));
SKY.renderOrder = -10; SKY.frustumCulled = false; scene.add(SKY);

// ---------- the ground: Black Marble lights + street-grid detail; land faintly lit by the moon ----------
const tl = new THREE.TextureLoader();
const NIGHT = tl.load("assets/serbia_night.jpg"); NIGHT.colorSpace = THREE.NoColorSpace; NIGHT.anisotropy = 8;
const g0 = geo(BB.n, BB.w), g1 = geo(BB.s, BB.e);
const GW = g1.x - g0.x, GD = g1.z - g0.z;
export const GROUND = new THREE.Mesh(new THREE.PlaneGeometry(GW * 3, GD * 3, 1, 1), new THREE.ShaderMaterial({ uniforms: { ...U, tN: { value: NIGHT }, uB: { value: new THREE.Vector4(g0.x, g0.z, GW, GD) } }, fog: false,
  vertexShader: `varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
  fragmentShader: `uniform sampler2D tN; uniform vec4 uB; uniform float uOut, uOutT, uTime; uniform vec2 uYards[5]; varying vec3 vW; ${NOISE}
  vec3 lin(vec3 c){ return pow(c, vec3(2.2)); }
  // anti-aliased street lines: width w (m) in world, widened to the pixel footprint with energy kept (no aliasing, no fat lines)
  float street(vec2 p, float a, float sc, float w, float fp, float drop, float sd){ float c = cos(a), s = sin(a); vec2 q = mat2(c, -s, s, c) * p; vec2 g = abs(fract(q / sc) - 0.5) * sc;
    float ww = max(w, fp); float lx = smoothstep(ww, 0.0, g.x), lz = smoothstep(ww, 0.0, g.y);
    // lamps every 32 m along each street (dots), only when they can be resolved
    vec2 lp = abs(fract(q / 32.0) - 0.5) * 32.0; float lamp = mix(1.0, 0.03 + 2.8 * smoothstep(max(3.5, fp), 0.0, min(lp.x, lp.y)), clamp(1.0 - fp / 14.0, 0.0, 1.0));
    vec2 cell = floor(q / sc); float kx = step(drop, hh(vec3(cell.x, cell.y, sd))), kz = step(drop, hh(vec3(cell.y, cell.x, sd + 1.0)));
    return max(lx * kx, lz * kz) * lamp * (w / ww); }
  void main(){
    vec2 uv = (vW.xz - uB.xy) / uB.zw; uv.y = 1.0 - uv.y;
    float inside = step(0.0, uv.x) * step(uv.x, 1.0) * step(0.0, uv.y) * step(uv.y, 1.0);
    // the satellite map, softened (bilinear + a 4-tap blur hides its 200 m pixels)
    // the satellite map, softened: 9 taps over ±1.2 px hide its 200 m pixels; a low-frequency warp breaks the squares
    vec2 px = 1.0 / vec2(2000.0, 1800.0); vec2 uw = uv + px * vec2(vn(vec3(vW.xz * 0.0009, 9.0)) - 0.5, vn(vec3(vW.xz * 0.0009, 11.0)) - 0.5) * 1.6; vec3 m = vec3(0.0);
    for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++) m += texture2D(tN, uw + px * vec2(float(i), float(j)) * 1.2).rgb * (i == 0 && j == 0 ? 0.2 : 0.1);
    m = lin(m) * inside; float L = dot(m, vec3(0.33, 0.45, 0.22));
    vec2 p = vW.xz; float fp = length(fwidth(p)) * 0.7;
    float ang = 0.3 + 1.2 * floor(vn(vec3(p * 0.00035, 1.0)) * 3.0) / 3.0;                       // districts with their own grid angle
    float dens = smoothstep(0.01, 0.35, L);
    float st = street(p, ang, 110.0, 4.0, fp, 1.0 - dens * 0.95, 3.0) * 0.8 + street(p + 41.0, ang + 0.785 * step(0.6, vn(vec3(p * 0.0002, 4.0))), 260.0, 6.0, fp, 0.35, 5.0) * 0.6;
    float av = street(p, 0.25 + 0.5 * vn(vec3(p * 0.00008, 2.0)), 1300.0, 9.0, fp, 0.25, 7.0) * 2.2;
    float hs = step(0.93, hh(vec3(floor(p / 18.0), 5.0))) * smoothstep(max(4.0, fp), 0.0, length(fract(p / 18.0) - 0.5) * 18.0) * clamp(1.0 - fp / 10.0, 0.0, 1.0);
    float detail = (st + av + hs * 0.8) * 9.0 * smoothstep(0.004, 0.06, L) * (0.75 + 0.5 * vn(vec3(p * 0.004, 13.0)));
    float far = clamp((fp - 25.0) / 120.0, 0.0, 1.0);                                              // far away: the satellite map alone
    float fine = mix(detail, 1.0, far);
    vec3 sodium = vec3(1.0, 0.6, 0.26), white = vec3(0.95, 0.92, 0.85);
    vec3 col = mix(sodium, white, smoothstep(0.35, 1.2, L) * 0.6 + av * 0.15) * L * fine * 2.4 + vec3(dot(m, vec3(0.3))) * 0.12 * far;
    // blackout: every place fed by a hit switchyard goes dark (≈70 %), in waves outward from the yards, flickering as it goes
    float nearest = 1e9; for (int i = 0; i < 5; i++) nearest = min(nearest, length(vW.xz - uYards[i]));
    float region = vn(vec3(vW.xz * 0.000025, 7.0));
    float hit = step(region, 0.78);                                             // ~70 % of the lit area is fed by the hit yards
    float wave = smoothstep(nearest / 70000.0, nearest / 70000.0 + 0.15, uOutT);
    float flick = step(0.5, hh(vec3(floor(vW.xz / 3000.0), floor(uTime * 12.0)))) * (1.0 - wave) * step(0.001, uOutT) * step(nearest / 70000.0 - 0.25, uOutT);
    col *= 1.0 - uOut * hit * max(wave, flick * 0.6);
    // the land: faint moonlight, river Danube / Sava darker
    vec3 land = vec3(0.010, 0.013, 0.02) * (0.7 + 0.6 * fbm(vec3(vW.xz * 0.00015, 0.0)));
    gl_FragColor = vec4(land + col, 1.0); }` }));
GROUND.rotation.x = -Math.PI / 2; GROUND.position.set(g0.x + GW / 2, 0, g0.z + GD / 2); AIR.add(GROUND);

// ---------- clouds: a broken deck at 2.2–3.4 km, soft billboards lit from below by the city, from above by the moon ----------
const CN = 900;
const cG = new THREE.PlaneGeometry(1, 1);
const cM = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, uniforms: { ...U, tN: { value: NIGHT }, uB: { value: new THREE.Vector4(g0.x, g0.z, GW, GD) } },
  vertexShader: `attribute vec4 aC; varying vec2 vUv; varying vec4 vC; varying vec3 vW;
    void main(){ vUv = uv; vC = aC; vec3 c = (instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz; float s = length((instanceMatrix * vec4(1.0, 0.0, 0.0, 0.0)).xyz);
      vec3 r = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), u = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
      vec3 w = c + (r * position.x + u * position.y * 0.55) * s; vW = w; gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0); }`,
  fragmentShader: `uniform sampler2D tN; uniform vec4 uB; uniform float uOut; varying vec2 vUv; varying vec4 vC; varying vec3 vW; ${NOISE}
    vec3 lin(vec3 c){ return pow(c, vec3(2.2)); }
    void main(){ vec2 q = vUv - 0.5; float r = length(q * vec2(1.0, 1.25));
      float n = fbm(vec3(vUv * 3.0 + vC.x * 17.0, vC.y * 5.0)); float a = smoothstep(0.5, 0.15, r + (0.5 - n) * 0.45);
      if (a < 0.01) discard;
      vec2 uv = (vW.xz - uB.xy) / uB.zw; vec3 m = lin(texture2D(tN, vec2(uv.x, 1.0 - uv.y)).rgb);
      float L = dot(m, vec3(0.33, 0.45, 0.22)) * (1.0 - uOut * 0.7);
      float under = smoothstep(0.55, 0.0, vUv.y + (n - 0.5) * 0.4);          // the belly of each puff, lit by the street lights
      vec3 moon = vec3(0.05, 0.07, 0.13) * (0.6 + 0.8 * n), glow = vec3(1.0, 0.55, 0.3) * (0.04 + L * 3.5);
      vec3 c = moon + glow * under;
      gl_FragColor = vec4(c, a * vC.z); }` });
export const CLOUDS = new THREE.InstancedMesh(cG, cM, CN); CLOUDS.frustumCulled = false; CLOUDS.renderOrder = 2; AIR.add(CLOUDS);
{ const aC = new Float32Array(CN * 4); const m = new THREE.Matrix4(); let s = 11; const R = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < CN; i++) { let x, z, k = 0; do { x = (R() - 0.5) * 120000; z = (R() - 0.5) * 120000 + 8000; k++; } while (k < 20 && Math.sin(x * 0.00011) * Math.cos(z * 0.00009) + Math.sin((x + z) * 0.00005) < 0.15);
    const sz = 1600 + R() * 3200; m.makeScale(sz, sz, sz); m.setPosition(x, 2300 + R() * 1100, z); CLOUDS.setMatrixAt(i, m); aC.set([R(), R(), 0.55 + 0.4 * R(), 0], i * 4); }
  cG.setAttribute("aC", new THREE.InstancedBufferAttribute(aC, 4)); }

/** per frame: sky follows the camera; far plane wide for altitude shots */
export function airFrame(t, on = true) {
  U.uTime.value = t; AIR.visible = on; SKY.visible = true;
  SKY.position.copy(H.cam.position); SKY.scale.setScalar(H.cam.far * 0.9);
}
