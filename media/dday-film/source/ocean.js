// (D-Day film: the carrier film's sea + a shore: the beach is an analytic slope, so the water knows its depth, fades its waves
// in the shallows, turns sandy-green and breaks into surf lines on the sand)
// The open sea: a camera-centred radial grid displaced by Gerstner waves (sea state ≈ 3), lit by the real sky (HDRI):
// Fresnel reflection of the sky, the sun's glitter, deep-water colour with light scattered through wave crests, crest foam,
// and the ship's wake (turbulent centre line + Kelvin arms at 19.5°) and bow wave, all in the ship's frame. No bloom.
import { THREE } from "./kit/hd.js";

// [dir (deg), wavelength (m), amplitude (m), steepness]
const WAVES = [[8.0, 130, 0.866, 0.50], [-21.0, 88, 0.598, 0.47], [-13.5, 61, 0.422, 0.48], [-56.4, 44, 0.310, 0.53], [54.3, 31, 0.222, 0.61], [34.5, 22.5, 0.164, 0.49], [4.8, 16, 0.118, 0.51], [-42.6, 11.3, 0.085, 0.47], [-37.1, 8.1, 0.056, 0.64], [42.8, 5.7, 0.040, 0.61], [39.1, 4.0, 0.029, 0.49], [-24.7, 2.9, 0.021, 0.58]];
const NW = WAVES.length;
const glslWaves = `
const int NW = ${NW};
const vec4 WV[NW] = vec4[NW](${WAVES.map(([d, L, A, Q]) => `vec4(${Math.sin((d * Math.PI) / 180).toFixed(5)}, ${Math.cos((d * Math.PI) / 180).toFixed(5)}, ${L.toFixed(3)}, ${A.toFixed(3)})`).join(", ")});
const float WQ[NW] = float[NW](${WAVES.map((w) => w[3].toFixed(3)).join(", ")});
uniform float uTime, uSea; uniform vec2 uFlow;
// Gerstner displacement and its normal at world xz (the water flows past the ship: uFlow·t)
vec3 gerst(vec2 xz, out vec3 nrm, float fade) {
  vec3 p = vec3(0.0); vec3 n = vec3(0.0, 1.0, 0.0); vec2 q = xz + uFlow * uTime;
  for (int i = 0; i < NW; i++) {
    vec2 d = WV[i].xy; float L = WV[i].z, A = WV[i].w * uSea * fade, k = 6.2831853 / L, c = sqrt(9.81 / k);
    float f = k * (dot(d, q) - c * uTime), Q = WQ[i] / (k * max(WV[i].w * uSea, 1e-3) * float(NW));
    p.xz += Q * A * d * cos(f); p.y += A * sin(f);
    n.xz -= d * k * A * cos(f); n.y -= Q * k * A * sin(f);
  }
  nrm = normalize(n); return p;
}`;

const vert = `${glslWaves}
uniform vec3 uCam; uniform vec3 uBeach; varying vec3 vW; varying float vH, vFade;
float sandY(float z) { return z >= 0.0 ? uBeach.x - uBeach.y * z : 9.0; }
void main() {
  vec3 w = (modelMatrix * vec4(position, 1.0)).xyz;
  float dist = length(w.xz - uCam.xz); float fade = (1.0 - smoothstep(300.0, 2500.0, dist)) * smoothstep(0.0, 5.0, w.y - sandY(w.z));
  vec3 n; vec3 d = gerst(w.xz, n, fade); w += d; vW = w; vH = d.y; vFade = fade;
  gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
}`;

const frag = `${glslWaves}
uniform vec3 uCam, uSun, uSunCol, uDeep, uScat, uHaze; uniform sampler2D uSky; uniform float uSkyRot, uSkyK, uFoamK;
uniform mat4 uShip; uniform vec3 uShipDim; uniform mat4 uEsc[4]; uniform vec3 uEscDim[4];   // ship frame (world → ship), (half beam, stern z, bow z)
uniform mat4 uBoat; uniform vec3 uBoatDim; uniform float uBoatSink; uniform float uSee; uniform vec3 uBeach; uniform vec3 uShallow;
float sandY(float z) { return z >= 0.0 ? uBeach.x - uBeach.y * z : 9.0; }   // uSee: the sea around the ship turns see-through (the x-ray of the hull below the waterline)
varying vec3 vW; varying float vH, vFade;
vec3 sky(vec3 d, float lod) { float a = atan(d.z, d.x) + uSkyRot; vec2 uv = vec2(a / 6.2831853 + 0.5, asin(clamp(d.y, -1.0, 1.0)) / 3.14159265 + 0.5); return textureLod(uSky, uv, lod).rgb * uSkyK; }
float h21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vn(vec2 p) { vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(h21(i), h21(i + vec2(1, 0)), u.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), u.x), u.y); }
float fbm(vec2 p) { float s = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { s += a * vn(p); p = p * 2.03 + 17.1; a *= 0.5; } return s; }
// one ship's wake (s = this point in the ship's frame; dim = half beam, stern z, bow z): turbulent centre line, Kelvin arms
// at 19.5°, bow wave and hull wash
float shipWake(vec3 s, vec3 dim) {
  float hb = dim.x, zs = dim.y, zb = dim.z, behind = zs - s.z, side = abs(s.x), wake = 0.0, L = zb - zs;
  vec2 sq = vec2(s.x, s.z + uTime * 2.0);
  if (behind > -20.0) {
    float b = max(behind, 0.0), fall = L / 333.0;
    float wid = hb * 0.5 + 0.09 * b; float core = (1.0 - smoothstep(wid * 0.35, wid, side)) * exp(-b / (1100.0 * fall)) * smoothstep(-20.0, 10.0, behind);
    core *= smoothstep(0.25, 0.75, fbm(sq * 0.05 + vec2(0.0, b * 0.002)) * 0.6 + fbm(sq * 0.22) * 0.6) * (1.0 - 0.5 * smoothstep(0.0, 600.0, b));
    float arm = exp(-pow((side - 0.354 * b - hb * 0.6) / (4.0 + 0.05 * b), 2.0)) * exp(-b / (450.0 * fall)) * smoothstep(0.45, 0.8, fbm(sq * 0.12));
    wake = max(core, arm * 0.35);
  }
  float zt = clamp((s.z - zs) / L, 0.0, 1.0); float hw = hb * sqrt(max(0.0, 1.0 - pow(abs(zt * 2.0 - 1.0), 3.5)));
  float edge = side - hw; float along = smoothstep(zs - 10.0, zs + 10.0, s.z) * (1.0 - smoothstep(zb, zb + 25.0, s.z));
  return max(wake, along * (1.0 - smoothstep(0.0, 1.5 + 5.0 * zt * zt, edge)) * step(-2.0, edge) * (0.2 + 0.6 * smoothstep(0.7, 0.95, zt)) * smoothstep(0.35, 0.65, fbm(sq * 0.4)));
}
// fine ripples: a gradient of moving noise, faded where it would alias
vec2 ripple(vec2 p, float t, float px) {
  float e = 0.05; vec2 g = vec2(0.0); float amp = 1.0, sc = 0.35;
  for (int i = 0; i < 4; i++) { vec2 q = p * sc + vec2(t * 0.11 * float(i + 1), -t * 0.07 * float(i + 2));
    float a = vn(q), bx = vn(q + vec2(e, 0.0)), bz = vn(q + vec2(0.0, e)); float fa = 1.0 - smoothstep(0.25, 1.0, px * sc * 2.0);
    g += amp * fa * vec2(bx - a, bz - a) / e * sc; amp *= 0.55; sc *= 2.3; }
  return g;
}
void main() {
  vec3 nG; vec3 dd = gerst(vW.xz, nG, vFade);
  float dist = length(vW - uCam); float px = dist * 0.0012;
  vec2 rg = ripple(vW.xz + uFlow * uTime, uTime, px) * 0.09 * (1.0 - smoothstep(150.0, 900.0, dist));
  vec3 n = normalize(nG + vec3(-rg.x, 0.0, -rg.y));
  vec3 v = normalize(uCam - vW);
  float NdV = max(dot(n, v), 0.0); float F = 0.02 + 0.98 * pow(1.0 - NdV, 5.0);
  vec3 r = reflect(-v, n); r.y = abs(r.y);
  vec3 refl = sky(r, 1.0 + 3.0 * smoothstep(200.0, 3000.0, dist));
  float gk = smoothstep(0.03, 0.5, px); float ge = mix(900.0, 90.0, gk);   // far away, one pixel covers many glints: a wider, dimmer lobe (no flicker, no moiré)
  float sp = pow(max(dot(r, uSun), 0.0), ge) * mix(18.0, 1.6, gk) + pow(max(dot(r, uSun), 0.0), 60.0) * 0.6;
  vec3 body = uDeep * (0.5 + 0.5 * max(uSun.y, 0.0)) + uScat * clamp(vH * 1.4 + 0.25, 0.0, 1.4) * max(dot(normalize(vec3(-uSun.x, 0.0, -uSun.z) + v * 0.3), v) * 0.5 + 0.5, 0.0);
  vec3 col = mix(body, refl, F) + uSunCol * sp;
  // foam: wave crests
  vec2 fq = vW.xz + uFlow * uTime;
  float crest = smoothstep(0.95, 1.6, vH / max(uSea, 0.2) + (fbm(fq * 0.21) - 0.5) * 1.1) * 0.45 * smoothstep(0.55, 0.75, fbm(fq * 0.9));
  // the ships' wakes (the carrier, then the escorts: destroyers, submarines), each in its own frame
  vec3 s = (uShip * vec4(vW, 1.0)).xyz; float hb = uShipDim.x, zs = uShipDim.y, zb = uShipDim.z, side = abs(s.x);
  float wake = shipWake(s, uShipDim);
  for (int i = 0; i < 4; i++) { if (uEscDim[i].x > 0.0) wake = max(wake, shipWake((uEsc[i] * vec4(vW, 1.0)).xyz, uEscDim[i])); }
  // the fishing boat: a ring of wash, more as it sinks
  vec3 bq = (uBoat * vec4(vW, 1.0)).xyz; float be = length(bq.xz / uBoatDim.xz) - 1.0; be *= 4.0;
  wake = max(wake, (1.0 - smoothstep(0.0, 0.6 + 3.0 * uBoatSink, be)) * step(-0.05, be) * (0.3 + 0.6 * uBoatSink) * smoothstep(0.3, 0.7, fbm(bq.xz * 2.5 + uTime * 0.3)));
  float foam = clamp(max(crest, wake) * uFoamK, 0.0, 1.0);
  vec3 foamCol = sky(vec3(0.0, 1.0, 0.0), 6.0) * 0.8 + uSunCol * max(uSun.y, 0.0) * 0.75;
  col = mix(col, foamCol, foam * (0.85 + 0.15 * fbm(fq * 2.0)));
  // the shore: shallow water turns sandy green, surf lines roll in and break on the sand, the edge laps
  float dep = vW.y - sandY(vW.z);
  if (dep < 0.0) discard;
  float sh = 1.0 - smoothstep(0.0, 2.5, dep);
  col = mix(col, mix(col, uShallow, 0.75), sh);
  float surf = smoothstep(0.55, 0.95, sin(vW.z * 0.21 + uTime * 1.3 + fbm(vW.xz * 0.05) * 6.0)) * (1.0 - smoothstep(0.2, 1.6, dep)) * smoothstep(0.35, 0.75, fbm(vW.xz * 0.3 + uTime * 0.2));
  float edge = 1.0 - smoothstep(0.0, 0.12, dep);
  col = mix(col, foamCol, clamp(surf * 0.8 + edge * 0.7, 0.0, 1.0));
  // haze toward the horizon
  col = mix(col, uHaze, 1.0 - exp(-dist / 9000.0));
  float inShip = (1.0 - smoothstep(hb + 8.0, hb + 45.0, side)) * smoothstep(zs - 50.0, zs - 10.0, s.z) * (1.0 - smoothstep(zb + 10.0, zb + 50.0, s.z));
  gl_FragColor = vec4(col, (1.0 - 0.8 * uSee * inShip) * mix(1.0, smoothstep(0.0, 0.35, dep), 1.0));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export function buildOcean(skyTex) {
  // radial rings: ~0.25 m apart near the camera, growing geometrically out to 30 km
  const segA = 384, rings = 260, P = [], I = [];
  P.push(0, 0, 0);
  for (let j = 1; j <= rings; j++) { const r = 0.25 * Math.pow(1.0475, j) - 0.25 + 0.25 * j * 0.0; for (let i = 0; i < segA; i++) { const a = (i / segA) * Math.PI * 2; P.push(Math.cos(a) * r, 0, Math.sin(a) * r); } }
  for (let i = 0; i < segA; i++) I.push(0, 1 + ((i + 1) % segA), 1 + i);
  for (let j = 1; j < rings; j++) { const a0 = 1 + (j - 1) * segA, b0 = 1 + j * segA; for (let i = 0; i < segA; i++) { const i1 = (i + 1) % segA; I.push(a0 + i, a0 + i1, b0 + i, a0 + i1, b0 + i1, b0 + i); } }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I);
  const U = {
    uTime: { value: 0 }, uSea: { value: 0.7 }, uFlow: { value: new THREE.Vector2(0, 0) }, uCam: { value: new THREE.Vector3() },
    uSun: { value: new THREE.Vector3(0.4, 0.6, 0.3).normalize() }, uSunCol: { value: new THREE.Color(1.0, 0.93, 0.82) },
    uDeep: { value: new THREE.Color(0.004, 0.028, 0.045) }, uScat: { value: new THREE.Color(0.0, 0.035, 0.034) }, uHaze: { value: new THREE.Color(0.55, 0.62, 0.70) },
    uSky: { value: skyTex }, uBeach: { value: new THREE.Vector3(2.2, 0.0125, 0) }, uShallow: { value: new THREE.Color(0.10, 0.12, 0.09) }, uSkyRot: { value: 0 }, uSkyK: { value: 1 }, uFoamK: { value: 1 },
    uShip: { value: new THREE.Matrix4() }, uShipDim: { value: new THREE.Vector3(19, -160, 165) },
    uBoat: { value: new THREE.Matrix4() }, uBoatDim: { value: new THREE.Vector3(1.6, 1, 4.8) }, uBoatSink: { value: 0 }, uSee: { value: 0 }, uEsc: { value: [0, 1, 2, 3].map(() => new THREE.Matrix4()) }, uEscDim: { value: [0, 1, 2, 3].map(() => new THREE.Vector3(0, 0, 0)) },
  };
  const m = new THREE.ShaderMaterial({ uniforms: U, vertexShader: vert, fragmentShader: frag, transparent: true, depthWrite: true });
  m.userData.studio = true;
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = -1;
  /** height of the sea at world (x, z), time t (same waves as the shader, full amplitude) */
  const height = (x, z) => { const t = U.uTime.value, qx = x + U.uFlow.value.x * t, qz = z + U.uFlow.value.y * t; let y = 0;
    for (const [d, L, A] of WAVES) { const k = (2 * Math.PI) / L, c = Math.sqrt(9.81 / k), dx = Math.sin((d * Math.PI) / 180), dz = Math.cos((d * Math.PI) / 180); y += A * U.uSea.value * Math.sin(k * (dx * qx + dz * qz - c * t)); } return y; };
  mesh.userData = { U, height, follow(cam, level = 0) { const p = cam.position; mesh.position.set(p.x, level, p.z); U.uCam.value.copy(p); } };
  return mesh;
}
