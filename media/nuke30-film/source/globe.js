// THE GLOBE SET: night Earth (NASA Blue Marble day map + city lights, normal + specular maps, clouds, atmosphere), stars,
// the missile's ballistic arc over the pole, the launch plume, the coasting warhead + decoys, early-warning satellites in
// geostationary orbit (glints + sensor cones, a diagram: no model of a real satellite is built), radar fans, interceptor
// arcs from Alaska and California, command-plane orbits and bunker pins. Earth radius R = 10 units (1 unit = 637 km).
import { THREE, H } from "./kit/hd.js";
const { V, clamp, smooth, lerp } = H;
export const R = 10;
export const GL = new THREE.Group(); GL.name = "globe"; H.scene.add(GL);
const texL = new THREE.TextureLoader();
const T = (u, srgb = true) => { const t = texL.load(u); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
const P = "kit/models/planets/";
// lat/lon (deg) → point on the sphere of radius r (matches three's SphereGeometry UVs: lon 0 at +x, +90 E at −z)
export function ll(lat, lon, r = R) { const la = lat * Math.PI / 180, ph = (lon + 180) * Math.PI / 180; return V(-Math.cos(ph) * Math.cos(la) * r, Math.sin(la) * r, Math.sin(ph) * Math.cos(la) * r); }
export const SITES = {
  launch: [56.0, 92.0], target: [40.5, -97.0], greely: [63.95, -145.7], vandenberg: [34.73, -120.57], clear: [64.3, -149.2],
  pituffik: [76.53, -68.7], cheyenne: [38.74, -104.85], pentagon: [38.87, -77.06], ravenrock: [39.73, -77.42], greenbrier: [37.79, -80.31],
  offutt: [41.12, -95.91], tinker: [35.41, -97.39], hawaii: [20.8, -157.5],
};
// ---------------------------------------------------------------- Earth
export const SUN0 = ll(-28, 15, 1).normalize();   // sun over the South Atlantic: the Arctic and North America are in night, a crescent of day on the far limb
export const SUN = { value: SUN0.clone() };
const earthU = { day: { value: T(P + "earth_atmos_2048.jpg") }, night: { value: T(P + "earth_lights_2048.png") }, spec: { value: T(P + "earth_specular_2048.jpg", false) },
  sun: SUN, uIR: { value: 0 }, hot: { value: ll(...SITES.launch, 1) }, hotK: { value: 0 }, lightsK: { value: 1.4 }, dayK: { value: 1 } };
const earthMat = new THREE.ShaderMaterial({ uniforms: earthU,
  vertexShader: `varying vec2 vUv; varying vec3 vN, vW, vP; void main(){ vUv = uv; vN = normalize(mat3(modelMatrix) * normal); vP = normalize(position); vec4 w = modelMatrix * vec4(position,1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
  fragmentShader: `uniform sampler2D day, night, spec; uniform vec3 sun, hot; uniform float uIR, hotK, lightsK, dayK; varying vec2 vUv; varying vec3 vN, vW, vP;
  void main(){ vec3 n = normalize(vN); float d = dot(n, sun); float dl = smoothstep(-0.12, 0.22, d);
    vec3 dc = texture2D(day, vUv).rgb; vec3 nc = texture2D(night, vUv).rgb; float sp = texture2D(spec, vUv).r;
    vec3 V = normalize(cameraPosition - vW); vec3 h = normalize(sun + V); float gl = pow(max(dot(n, h), 0.), 140.) * sp * dl;
    vec3 col = dc * (0.035 + dl * 0.85) * dayK + vec3(1.0, 0.78, 0.45) * pow(nc.r, 1.4) * lightsK * (1. - dl) + vec3(1.,0.9,0.75) * gl * 0.22;
    col += vec3(0.02, 0.035, 0.06) * (1. - dl);   // moonlit night side stays readable (never crushed to black)
    float fr = pow(1. - max(dot(n, V), 0.), 3.); col += vec3(0.25, 0.5, 1.0) * fr * (0.15 + 0.6 * dl);
    // infrared (what a warning satellite sees): cool planet in greys, a hot rocket plume as a white-hot bloom
    float lum = dot(dc, vec3(0.3, 0.5, 0.2)); vec3 ir = vec3(0.10 + 0.22 * lum + 0.05 * (1. - sp));
    float hd = distance(vP, hot); ir += vec3(1.0, 0.95, 0.85) * hotK * (exp(-hd * hd * 9000.) * 2.5 + exp(-hd * hd * 600.) * 0.6);
    gl_FragColor = vec4(mix(col, ir, uIR), 1.); }` });
export const earth = new THREE.Mesh(new THREE.SphereGeometry(R, 128, 64), earthMat); GL.add(earth);
earth.userData.noStudio = true;
export const clouds = new THREE.Mesh(new THREE.SphereGeometry(R * 1.006, 96, 48), new THREE.MeshLambertMaterial({ map: T(P + "earth_clouds_1024.png"), color: 0x9aa2ac, transparent: true, opacity: 0.28, depthWrite: false }));
GL.add(clouds);
const atmo = new THREE.Mesh(new THREE.SphereGeometry(R * 1.035, 96, 48), new THREE.ShaderMaterial({ side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { sun: SUN, k: { value: 1 } },
  vertexShader: `varying vec3 vN, vW; void main(){ vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position,1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
  fragmentShader: `uniform vec3 sun; uniform float k; varying vec3 vN, vW; void main(){ vec3 V = normalize(cameraPosition - vW); float r = pow(clamp(1. - abs(dot(normalize(vN), V)) , 0., 1.), 1.0);
    float i = pow(clamp(dot(-normalize(vN), V) * 1.0 + 0.0, 0., 1.), 0.0); float lit = 0.35 + 0.65 * smoothstep(-0.3, 0.5, dot(-normalize(vN), sun));
    float a = smoothstep(0.0, 1.0, 1. - abs(dot(normalize(vN), V))); gl_FragColor = vec4(vec3(0.32, 0.6, 1.0) * lit * k, a * a * 0.9 * k); }` }));
GL.add(atmo);
export const atmoU = atmo.material.uniforms;
// stars
{ const N = 6000, p = new Float32Array(N * 3), c = new Float32Array(N * 3); let s = 9;
  const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < N; i++) { const u = r() * 2 - 1, a = r() * Math.PI * 2, q = Math.sqrt(1 - u * u); p.set([q * Math.cos(a) * 900, u * 900, q * Math.sin(a) * 900], i * 3);
    const b = 0.35 + Math.pow(r(), 6) * 2.2, w = r(); c.set([b * (0.85 + 0.15 * w), b * 0.92, b * (1.05 - 0.2 * w)], i * 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(p, 3)); g.setAttribute("color", new THREE.BufferAttribute(c, 3));
  const st = new THREE.Points(g, new THREE.PointsMaterial({ size: 1.6, sizeAttenuation: false, vertexColors: true, depthWrite: false, fog: false })); st.userData.noStudio = true; GL.add(st); }

// ---------------------------------------------------------------- arcs (glowing tubes that draw on with a bright head)
const arcVS = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }`;
const arcFS = `uniform vec3 col; uniform float prog, k, dash; varying vec2 vUv; void main(){ float x = vUv.x; if (x > prog) discard;
  float head = exp(-(prog - x) * 40.); float body = 0.55 + 0.45 * smoothstep(0., 0.35, x);
  float d = dash > 0. ? step(0.5, fract(x * dash)) : 1.; float edge = 1. - abs(vUv.y - 0.5) * 2.;
  gl_FragColor = vec4(col * (body + head * 3.) , (0.35 + 0.65 * edge) * k * d); }`;
export function arcPts(a, b, hMax, n = 160, rr = R) {
  const A = ll(...a, 1), B = ll(...b, 1), om = A.angleTo(B), pts = [];
  for (let i = 0; i <= n; i++) { const s = i / n; const p = A.clone().multiplyScalar(Math.sin((1 - s) * om)).add(B.clone().multiplyScalar(Math.sin(s * om))).divideScalar(Math.sin(om));
    pts.push(p.normalize().multiplyScalar(rr * 1.003 + hMax * Math.sin(Math.PI * s))); }
  return pts;
}
export function makeArc(pts, color, rad = 0.035, dash = 0) {
  const curve = new THREE.CatmullRomCurve3(pts);
  const m = new THREE.Mesh(new THREE.TubeGeometry(curve, pts.length * 2, rad, 8, false), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { col: { value: new THREE.Color(color).multiplyScalar(1.6) }, prog: { value: 0 }, k: { value: 1 }, dash: { value: dash } }, vertexShader: arcVS, fragmentShader: arcFS, toneMapped: false }));
  m.userData.curve = curve; m.userData.noStudio = true; GL.add(m); return m;
}
export const MIS = arcPts(SITES.launch, SITES.target, 2.4);      // apogee ~1,500 km (drawn ×1)
export const missileArc = makeArc(MIS, 0xff4a2a, 0.04);
export const missileGhost = makeArc(MIS, 0xff8a6a, 0.018, 60);   // the predicted path, dashed
export const intArcs = [[SITES.greely, 0.42, 0x6fe3ff], [SITES.vandenberg, 0.5, 0x6fe3ff]].map(([s, f, c]) => {
  const tgt = MIS[Math.round(MIS.length * 0.62)].clone().normalize(); const la = Math.asin(tgt.y) * 180 / Math.PI;
  const lo = Math.atan2(tgt.z, -tgt.x) * 180 / Math.PI - 180;
  const pts = arcPts(s, [la, lo], 1.3); pts[pts.length - 1] = MIS[Math.round(MIS.length * 0.62)].clone(); return makeArc(pts, c, 0.03); });
// glowing sprites: rocket plume head, interceptor heads, flashes
const glowT = H.canvasTex(128, 128, (g, w, h) => { const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(0.18, "rgba(255,230,190,.85)"); gr.addColorStop(0.45, "rgba(255,140,60,.25)"); gr.addColorStop(1, "rgba(255,80,20,0)"); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
export function glow(color = 0xffffff, s = 1) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowT, color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })); sp.scale.setScalar(s); sp.userData.noStudio = true; GL.add(sp); return sp; }
export const head = glow(0xffd0a0, 0.9), launchFlash = glow(0xffb070, 3), hitFlash = glow(0xffffff, 2.5);
// plume: a short bright trail behind the rocket while the engines burn (first ~10 % of the arc)
export const plume = makeArc(MIS.slice(0, 40), 0xffc070, 0.09);
// the warehead bus + decoys in space (small cones, ablative dark shell), seen only in the midcourse close-up
export const RV = new THREE.Group(); GL.add(RV);
{ const shell = new THREE.MeshStandardMaterial({ color: 0x3a3632, roughness: 0.75, metalness: 0.15 });
  const cone = new THREE.ConeGeometry(0.11, 0.55, 48, 1); cone.rotateX(Math.PI / 2);
  for (let i = 0; i < 7; i++) { const m = new THREE.Mesh(cone, i === 0 ? shell : new THREE.MeshStandardMaterial({ color: 0x8a8a8e, roughness: 0.35, metalness: 0.6 }));
    m.position.set((i % 3 - 1) * 0.6 + (i ? Math.sin(i * 3.1) * 0.25 : 0), Math.cos(i * 1.7) * 0.35 * (i ? 1 : 0), i ? -0.4 - i * 0.35 : 0); m.userData.decoy = i > 0; RV.add(m); } }
// geostationary warning satellites (glints + sensor cones) and their orbit ring
export const GEO = new THREE.Group(); GL.add(GEO);
const GEOR = R * 6.62;
{ const ring = new THREE.Mesh(new THREE.TorusGeometry(GEOR, 0.05, 6, 360), new THREE.MeshBasicMaterial({ color: 0x6fa8ff, transparent: true, opacity: 0.45, toneMapped: false })); ring.rotation.x = Math.PI / 2; GEO.add(ring); }
export const sats = [70, -40, 180, -110].map((lon) => { const p = ll(0, lon, GEOR); const s = glow(0xbfe0ff, 2.2); GEO.add(s); s.position.copy(p);
  const c = new THREE.Mesh(new THREE.ConeGeometry(R * 1.05, GEOR - R * 0.4, 64, 1, true), new THREE.MeshBasicMaterial({ color: 0x6fd0ff, transparent: true, opacity: 0.018, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
  c.position.copy(p.clone().multiplyScalar(0.53)); c.lookAt(0, 0, 0); c.rotateX(-Math.PI / 2); GEO.add(c); return { s, c, p }; });
// radar fans (early-warning radars in Alaska and Greenland): flat wedges standing on the surface
export const fans = [SITES.clear, SITES.pituffik].map((s) => { const p = ll(...s); const g = new THREE.Group(); g.position.copy(p); g.lookAt(p.clone().multiplyScalar(2)); GL.add(g);
  const m = new THREE.Mesh(new THREE.CircleGeometry(3.2, 64, -0.7, 1.4), new THREE.MeshBasicMaterial({ color: 0x6fffb0, transparent: true, opacity: 0.18, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
  m.rotation.y = Math.PI / 2; g.add(m); return { g, m }; });
// pins: a glowing dot + ring on the surface, label drawn as HTML by story (H.project)
export function pin(site, color = 0xffd36f) { const p = ll(...site, R * 1.004); const g = new THREE.Group(); g.position.copy(p); g.lookAt(p.clone().multiplyScalar(2)); GL.add(g);
  const dot = new THREE.Mesh(new THREE.CircleGeometry(0.06, 24), new THREE.MeshBasicMaterial({ color, toneMapped: false, transparent: true })); g.add(dot);
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.1, 0.13, 48), new THREE.MeshBasicMaterial({ color, toneMapped: false, transparent: true, depthWrite: false })); g.add(ring);
  g.userData = { dot, ring, p }; return g; }
// command planes: a racetrack orbit drawn above the US with a moving marker (diagram; no plane model is code-built)
export function orbitLoop(site, rx, rz, h, color) { const c = ll(...site, R + h), up = c.clone().normalize(), e = new THREE.Vector3(0, 1, 0).cross(up).normalize(), n = up.clone().cross(e);
  const pts = []; for (let i = 0; i <= 128; i++) { const a = (i / 128) * Math.PI * 2; pts.push(c.clone().addScaledVector(e, Math.cos(a) * rx).addScaledVector(n, Math.sin(a) * rz)); }
  const m = makeArc(pts, color, 0.012); m.material.uniforms.prog.value = 1; m.userData.pts = pts; m.userData.c = c; return m; }
export const loopE4 = orbitLoop(SITES.offutt, 0.55, 0.25, 0.25, 0xffd36f), loopE6 = orbitLoop(SITES.tinker, 0.5, 0.22, 0.22, 0x9fd0ff);
export const planeE4 = glow(0xffe2a0, 0.35), planeE6 = glow(0xcfe6ff, 0.35);
// the E-6B's trailing wire: hangs almost straight down when the plane flies a tight circle (a drogue at the end)
export const wire = makeArc(Array.from({ length: 40 }, (_, i) => V(0, -i * 0.006, 0)), 0x9fd0ff, 0.005);
export const PINS = { cheyenne: pin(SITES.cheyenne, 0x6fffb0), pentagon: pin(SITES.pentagon, 0x6fffb0), ravenrock: pin(SITES.ravenrock, 0xffd36f), greenbrier: pin(SITES.greenbrier, 0xffd36f),
  greely: pin(SITES.greely, 0x6fe3ff), vandenberg: pin(SITES.vandenberg, 0x6fe3ff), hawaii: pin(SITES.hawaii, 0xff6a5a) };

export function reset() {
  GL.visible = false; earthU.uIR.value = 0; earthU.hotK.value = 0; earthU.lightsK.value = 1.4; earthU.dayK.value = 1; atmoU.k.value = 1;
  [missileArc, missileGhost, plume, ...intArcs].forEach((a) => { a.material.uniforms.prog.value = 0; a.material.uniforms.k.value = 1; a.visible = false; });
  [head, launchFlash, hitFlash, planeE4, planeE6].forEach((s) => (s.visible = false));
  RV.visible = false; GEO.visible = false; fans.forEach((f) => (f.g.visible = false)); loopE4.visible = loopE6.visible = wire.visible = false;
  Object.values(PINS).forEach((p) => (p.visible = false)); clouds.visible = true;
}
export function show(t) {
  GL.visible = true; H.backdrop.visible = false; H.floor.visible = false; H.scene.fog = null;
  earth.rotation.y = 0; clouds.rotation.y = t * 0.004;
  H.key.intensity = 2.2; H.key.color.set(0xfff4e8); H.key.position.copy(SUN.value.clone().multiplyScalar(80)); H.key.target.position.set(0, 0, 0); H.key.castShadow = false;
  H.hemi.intensity = 0.25; H.rimA.intensity = 0.0; H.rimB.intensity = 0.0;
}
/** the missile at arc fraction s: position + direction */
export function missileAt(s) { const c = missileArc.userData.curve; s = clamp(s, 0, 1); return { p: c.getPointAt(s), d: c.getTangentAt(s) }; }
export function drawMissile(s, plumeK = 1) {
  missileArc.visible = missileGhost.visible = true; missileArc.material.uniforms.prog.value = s; missileGhost.material.uniforms.k.value = 0.5;
  missileGhost.material.uniforms.prog.value = 1;
  const { p } = missileAt(s); head.visible = true; head.position.copy(p); head.scale.setScalar(0.5 + 0.5 * plumeK);
  plume.visible = s < 0.2; plume.material.uniforms.prog.value = clamp(s / 0.12) ; plume.material.uniforms.k.value = plumeK * clamp((0.2 - s) / 0.08);
}
export const earthUniforms = earthU;
