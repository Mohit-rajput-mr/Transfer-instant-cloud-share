// THE HOOK (owner 2026-12-07): people on a hill, tears in their eyes, watching a nuclear blast far away; the blast wave
// rolls across the land toward them carrying debris — CUT just before it reaches them. Then the story starts.
// Everything real-looking: Rocketbox people (MIT) with face rig + wet tears; Poly Haven grass, trees, poles, textures (CC0);
// the mushroom cloud and the dust wall are ray-marched volumes (fbm noise), lit by the fireball.
import { THREE, H } from "./kit/hd.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { loadAvatar, HTEXP } from "./kit/humans.js";
import { face } from "./face.js";
const { V, clamp, smooth, lerp, prog, look } = H;
const OX = 4600;                                  // the set lives here, away from the other sets
const HK = new THREE.Group(); HK.position.set(OX, 0, 0); HK.visible = false; H.scene.add(HK);
const W = (x, y, z) => V(OX + x, y, z);
const GZ = -7000;                                 // ground zero: 7 km in front of the people (they face -z)
const texL = new THREE.TextureLoader();
const PHT = (n, k, rep = 1, srgb = false, res = "1k") => { const t = texL.load(`kit/ph/${n}/${n}_${k}_${res}.jpg`); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep, rep); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
const pbr = (n, rep, extra = {}, res = "1k") => new THREE.MeshStandardMaterial({ map: PHT(n, "diff", rep, true, res), normalMap: PHT(n, "nor_gl", rep, false, res), roughnessMap: PHT(n, "rough", rep, false, res), ...extra });
const hash = (i, n) => ((Math.sin(i * 12.9898 + n * 78.233) * 43758.5453) % 1 + 1) % 1;

function groundY(x, z) { const r = Math.hypot(x, z), k = smooth(clamp((r - 30) / 400));
  return -14 * smooth(clamp((r - 20) / 380)) + (Math.sin(x * 0.0011) * 9 + Math.cos(z * 0.0009 + 1) * 7) * k; }
// ---------------------------------------------------------------- land: a grassy hilltop, the plain below, a ridge far off
const ground = (() => { const g = new THREE.PlaneGeometry(40000, 40000, 400, 400).rotateX(-Math.PI / 2); const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), r = Math.hypot(x, z);
    let y = groundY(x, z);   // the hill drops to the plain
    p.setY(i, y); }
  g.computeVertexNormals(); const m = pbr("aerial_grass_rock", 2250, { color: 0x7a7458 }, "2k"); m.roughnessMap = null; m.roughness = 1; m.normalScale = new THREE.Vector2(1.5, 1.5); const s = new THREE.Mesh(g, m); s.receiveShadow = true; m.depthWrite = false; s.renderOrder = -2; return s; })();
HK.add(ground);
const near = new THREE.Mesh(new THREE.CircleGeometry(60, 64).rotateX(-Math.PI / 2), pbr("leafy_grass", 14, { color: 0x8a8a6a, roughness: 1 }, "2k")); near.material.roughnessMap = null; near.position.y = 0.02; near.receiveShadow = true; near.material.depthWrite = false; near.renderOrder = -1; HK.add(near);

// ---------------------------------------------------------------- volume: mushroom cloud + base surge (the blast wave's dust wall)
const VU = { uT: { value: 0 }, uRw: { value: 0 }, uFire: { value: 1 }, uC: { value: V(OX, 0, GZ) }, uLight: { value: V(0.25, 0.9, -0.35).normalize() }, uAmb: { value: new THREE.Color(0x3a2c24) }, uDust: { value: new THREE.Color(0x7a6450) } };
const volM = new THREE.ShaderMaterial({ uniforms: VU, transparent: true, depthWrite: false, side: THREE.BackSide, fog: false, premultipliedAlpha: true,
  blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
  vertexShader: `varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position,1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
  fragmentShader: `precision highp float; varying vec3 vW; uniform float uT, uRw, uFire; uniform vec3 uC, uLight, uAmb, uDust;
  float h3(vec3 p){ p = fract(p * 0.3183099 + .1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  float vn(vec3 x){ vec3 i = floor(x), f = fract(x); f = f*f*(3.-2.*f);
    return mix(mix(mix(h3(i), h3(i+vec3(1,0,0)), f.x), mix(h3(i+vec3(0,1,0)), h3(i+vec3(1,1,0)), f.x), f.y), mix(mix(h3(i+vec3(0,0,1)), h3(i+vec3(1,0,1)), f.x), mix(h3(i+vec3(0,1,1)), h3(i+vec3(1,1,1)), f.x), f.y), f.z); }
  float fbm(vec3 p){ float a = .5, s = 0.; for (int i = 0; i < 4; i++){ s += a * vn(p); p = p * 2.03 + 17.1; a *= .5; } return s; }
  // density + fire at a point p (metres, relative to ground zero)
  float gy(vec3 p){ float x = p.x, z = p.z + ${GZ.toFixed(1)}; float r = length(vec2(x, z)); float k = smoothstep(0., 1., clamp((r - 30.) / 400., 0., 1.));
    return -14. * smoothstep(0., 1., clamp((r - 20.) / 380., 0., 1.)) + (sin(x * 0.0011) * 9. + cos(z * 0.0009 + 1.) * 7.) * k - 1.5; }
  float capY, capR, capM;
  vec3 dens(vec3 p){
    float r = length(p.xz);
    // rolling torus cap + stem
    vec2 q = vec2(r - capR, p.y - capY); float ang = atan(q.y, q.x);
    float roll = fbm(vec3(ang * 1.6 - uT * 0.35, length(q) * 0.004, atan(p.z, p.x) * 3.0) * 2.2 + vec3(0., 0., uT * 0.05));
    float dt = length(q) - capM * (0.75 + 0.5 * roll);
    float dome = length(vec3(p.x, (p.y - capY - capM * 0.35) * 1.5, p.z)) - capR * 0.95;
    float cap = smoothstep(120., -220., min(dt, dome + 160. * roll));
    float sr = 260. + 140. * fbm(vec3(p.y * 0.004 - uT * 0.3, atan(p.z, p.x) * 2.0, 1.0)) + max(0., 600. - p.y) * 0.5;
    float stem = smoothstep(sr, sr * 0.45, r) * smoothstep(capY, capY - 400., p.y);
    float fire = cap * smoothstep(-80., -520., dt) * 1.4 + stem * smoothstep(sr * 0.7, 0., r) * 0.6;
    // base surge: a wall of dust rolling outward, tallest at its front, thinning behind
    float d = r - uRw; float n = fbm(vec3(p.x * 0.011, p.y * 0.014 - uT * 0.9, p.z * 0.011) + vec3(0., 0., -d * 0.006)); n = mix(n, fbm(p * 0.05 + vec3(0., -uT * 2.5, -uT * 3.)), 0.55 * smoothstep(2500., 0., length(p - (cameraPosition - uC))));
    float hW = 150. + 160. * n + 0.01 * uRw;
    float wall = smoothstep(12., -45., d + (n - 0.5) * 340.) * smoothstep(hW, hW * 0.25, p.y) * mix(1., 0.0, smoothstep(-250., -1300., d)) * (0.55 + n);
    float ring = smoothstep(500., 0., abs(r - 900.)) * smoothstep(380., 0., p.y) * 0.6 * n;   // dust sucked up around the stem's foot
    float cl = max(cap, stem); return vec3(max(cl, max(wall, ring)) * (0.6 + 0.8 * n), fire, step(cl, max(wall, ring)));
  }
  void shade(vec3 p, vec3 df, float dtS, inout vec3 col, inout float T){
    float sig = df.x * mix(0.006, 0.028, df.z);                    // the dust wall is thick and opaque; the cloud softer
    float a = 1. - exp(-sig * dtS);
    float sh = exp(-dens(p + uLight * 90.).x * 2.4);
    vec3 fireC = mix(vec3(1.0, 0.35, 0.08), vec3(1.0, 0.75, 0.4), clamp(df.y - 0.5, 0., 1.)) * df.y * uFire * 2.6;
    vec3 lit = uDust * (0.06 + 1.3 * sh) + uAmb * mix(0.45, 0.2, df.z) + fireC + vec3(1.0, 0.42, 0.12) * uFire * 0.35 * smoothstep(2500., 0., length(p - vec3(0., capY - capM, 0.)));
    lit += vec3(1.0, 0.5, 0.2) * uFire * 0.5 * df.z * sh * smoothstep(0., 120., p.y);   // the wall's top catches the fireball light
    col += T * a * lit; T *= 1. - a; }
  void main(){
    capY = 1300. + 1900. * (1. - exp(-uT * 0.22)); capR = 520. + 520. * (1. - exp(-uT * 0.2)); capM = 360. + 280. * (1. - exp(-uT * 0.2));
    vec3 ro = cameraPosition - uC, rd = normalize(vW - cameraPosition);
    // clip the ray to the volume box (x,z ±8000, y 0..5200)
    vec3 bmin = vec3(-8000., -20., -8000.), bmax = vec3(8000., 5200., 8000.);
    vec3 t0 = (bmin - ro) / rd, t1 = (bmax - ro) / rd; vec3 tmn = min(t0, t1), tmx = max(t0, t1);
    float ta = max(max(max(tmn.x, tmn.y), tmn.z), 0.), tb = min(min(tmx.x, tmx.y), tmx.z); if (tb <= ta) discard;
    // only march where something can be: the cloud column or the dust band
    tb = min(tb, ta + 16000.); float jit = h3(vec3(gl_FragCoord.xy, uT));
    // cloud box around the column
    vec3 cmin = vec3(-2000., 0., -2000.), cmax = vec3(2000., 4800., 2000.);
    vec3 c0 = (cmin - ro) / rd, c1 = (cmax - ro) / rd; vec3 cmn = min(c0, c1), cmx = max(c0, c1);
    float ca = max(max(max(cmn.x, cmn.y), cmn.z), ta), cb = min(min(min(cmx.x, cmx.y), cmx.z), tb); bool hitC = cb > ca;
    float nearEnd = hitC ? ca : tb;
    vec3 col = vec3(0.); float T = 1.;
    const int N = 64; const float KX = 5.0; float span = nearEnd - ta, den = exp(KX) - 1.;
    for (int i = 0; i < N; i++){
      float f0 = (exp(KX * float(i) / float(N)) - 1.) / den, f1 = (exp(KX * float(i + 1) / float(N)) - 1.) / den; float dtS = (f1 - f0) * span;
      vec3 p = ro + rd * (ta + mix(f0, f1, jit) * span); if (p.y < gy(p)) break;
      vec3 df = dens(p); if (df.x < 0.01) continue; shade(p, df, dtS, col, T); if (T < 0.02) break; }
    if (hitC && T > 0.02) { const int M = 44; float dtS = (cb - ca) / float(M);
      for (int i = 0; i < M; i++){ vec3 p = ro + rd * (ca + (float(i) + jit) * dtS); if (p.y < gy(p)) break; vec3 df = dens(p); if (df.x < 0.01) continue; shade(p, df, dtS, col, T); if (T < 0.02) break; } }
    gl_FragColor = vec4(col, 1. - T);
  }` });
const VOL = new THREE.Mesh(new THREE.BoxGeometry(16000, 5220, 16000), volM); VOL.position.set(0, 2600 - 20, GZ); VOL.frustumCulled = false; VOL.renderOrder = 5; HK.add(VOL);

// the sky: a dusk photo sky (CC0), darkened and warmed by the blast
const skyT = texL.load("kit/ph/belfast_sunset_puresky/sky_4k.jpg"); skyT.colorSpace = THREE.SRGBColorSpace; skyT.mapping = THREE.EquirectangularReflectionMapping;
const skyM = new THREE.MeshBasicMaterial({ map: skyT, side: THREE.BackSide, fog: false, depthWrite: false, color: 0x6a5048 });
const SKY = new THREE.Mesh(new THREE.SphereGeometry(15000, 64, 32), skyM); SKY.rotation.y = 2.2; SKY.renderOrder = -3; HK.add(SKY);

// ---------------------------------------------------------------- debris: planks, roof tiles, rocks carried in the wall's front
const planks = pbr("brown_planks_05", 1, {}, "2k"), tiles = pbr("clay_roof_tiles", 1), rockM = pbr("rock_face", 1, { color: 0x8a8070 }, "1k");
const rockG = (() => { const g = new THREE.IcosahedronGeometry(1, 2); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const v = V(p.getX(i), p.getY(i), p.getZ(i)); v.multiplyScalar(0.75 + 0.35 * hash(i, 3)); p.setXYZ(i, v.x, v.y * 0.7, v.z); } g.computeVertexNormals(); return g; })();
const DEB = [[new THREE.BoxGeometry(2.4, 0.22, 0.05), planks, 420], [new THREE.BoxGeometry(0.42, 0.02, 0.28), tiles, 520], [rockG, rockM, 300], [new THREE.BoxGeometry(1.2, 0.12, 0.03), planks, 300]]
  .map(([g, m, n]) => { const im = new THREE.InstancedMesh(g, m, n); im.castShadow = false; im.frustumCulled = false; HK.add(im); return im; });
const DP = DEB.map((im, k) => Array.from({ length: im.count }, (_, i) => ({ a: (hash(i, k + 1) - 0.5) * 1.0, ahead: hash(i, k + 7) < 0.35 ? hash(i, k + 17) * 45 : -hash(i, k + 7) * 160 - 10, h: Math.pow(hash(i, k + 3), 2.2) * 120 + 1, s: (k === 2 ? 0.3 + 1.2 * hash(i, 9) : 0.9 + 0.8 * hash(i, 5)), sp: V(hash(i, 11) - 0.5, hash(i, 12) - 0.5, hash(i, 13) - 0.5).multiplyScalar(9), ph: hash(i, 14) * 6 })));
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler();
function debris(t, Rw) { DEB.forEach((im, k) => DP[k].forEach((d, i) => {
  // a piece rides at the front of the wall, spread across the view, tumbling; the closest ones fly past the people's sides
  const rr = Rw + d.ahead, ang = d.a * (0.25 + 1400 / Math.max(500, Math.abs(GZ) - rr)) * 0.5, x = Math.sin(ang) * rr, z = GZ + Math.cos(ang) * rr;
  const y = d.h * (0.4 + 0.6 * clamp(rr / 6000)) + Math.sin(t * 1.3 + d.ph) * 6;
  _e.set(d.sp.x * t + d.ph, d.sp.y * t, d.sp.z * t); _q.setFromEuler(_e); const sc = d.s * (Math.abs(GZ) - rr > 4 ? 1 : 0);
  _m.compose(V(x, y, z), _q, V(sc, sc, sc)); im.setMatrixAt(i, _m); })); DEB.forEach((im) => (im.instanceMatrix.needsUpdate = true)); }

// ---------------------------------------------------------------- props: grass clumps around the people, trees and power poles on the slope below
const TREES = [], POLES = [], GRASS = [];
async function gl(id) { const g = (await new GLTFLoader().loadAsync(`kit/ph/${id}/${id}_1k.gltf`)).scene; g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } }); return g; }
function fit(g, size, byH = true) { const bb = new THREE.Box3().setFromObject(g), sz = bb.getSize(V()); const s = size / (byH ? sz.y : Math.max(sz.x, sz.z)); const w = new THREE.Group(); const c = bb.getCenter(V());
  g.scale.setScalar(s); g.position.set(-c.x * s, -bb.min.y * s, -c.z * s); w.add(g); return w; }


// ---------------------------------------------------------------- the people
const CAST = {};
export async function load() {
  const [t1, t2, pole, g1, g2] = await Promise.all([gl("island_tree_01"), gl("island_tree_02"), gl("modular_electricity_poles"), gl("grass_medium_01"), gl("grass_medium_02")]);
  for (let i = 0; i < 26; i++) { const src = i % 2 ? t1 : t2; const tr = fit(src.clone(true), 9 + hash(i, 2) * 7); const d = 320 + hash(i, 1) * 1500, a = (hash(i, 3) - 0.5) * 1.6; const x = Math.sin(a) * d, z = -Math.cos(a) * d;
    tr.position.set(x, groundY(x, z) - 0.3, z); tr.rotation.y = hash(i, 4) * 6; tr.userData.d = Math.abs(GZ) - Math.hypot(x, z - GZ); HK.add(tr); TREES.push(tr); }
  for (let i = 0; i < 7; i++) { const p = fit(pole.clone(true), 11); const z = -90 - i * 80, x = -60 + i * 12; p.position.set(x, groundY(x, z), z); p.rotation.y = 0.15; p.userData.d = Math.abs(GZ) - Math.hypot(x, z - GZ); HK.add(p); POLES.push(p); }
  for (let i = 0; i < 160; i++) { const g = fit((i % 2 ? g1 : g2).clone(true), 0.45 + hash(i, 6) * 0.35); const r = 6 + Math.pow(hash(i, 7), 0.7) * 22, a = hash(i, 8) * 6.283; g.position.set(Math.cos(a) * r, 0, Math.sin(a) * r); g.rotation.y = hash(i, 9) * 6; HK.add(g); GRASS.push(g); }
  const mk = async (id, dir) => { const P = await loadAvatar(dir, { name: id }); H.scene.add(P.root); P.root.visible = false; CAST[id] = P; return P; };
  const A = await mk("woman", "rb-woman2"), B = await mk("man", "rb-red"), C = await mk("kid", "rb-child"), D = await mk("old", "rb-neighbor"), E = await mk("girl", "rb-mother-f");
  const RB = (P, n) => P.clip("rocketbox/" + n);
  for (const P of [B, C, D]) P.cl = { idle: await RB(P, "m_idle_breathe_01"), nerv: await RB(P, "m_idle_nervous_01") };
  for (const P of [A, E]) P.cl = { idle: await RB(P, "f_idle_breathe_01"), nerv: await RB(P, "f_idle_nervous_01") };
  for (const P of [A, B, C, D, E]) P.tears = [tear(), tear()];
  await Promise.all(HTEXP);
}
// where each stands (hilltop, facing the blast at -z), seed, how hard they cry
const SPOT = { woman: [0.15, 0, Math.PI + 0.05, 3, 1], man: [-0.62, 0.15, Math.PI - 0.08, 5, 0.6], kid: [0.48, -0.32, Math.PI + 0.12, 7, 0.9], old: [-1.45, 0.55, Math.PI + 0.1, 9, 0.75], girl: [1.25, 0.45, Math.PI - 0.15, 11, 0.85] };

// tears: a thin wet bead line that runs from the lower lid down the cheek; points found on the skin by ray casts (so it sits on the face as it moves)
function tear() { const m = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.03, metalness: 0, transparent: true, opacity: 0.16, emissive: 0x403028, depthWrite: false }));
  m.frustumCulled = false; m.visible = false; m.renderOrder = 3; H.scene.add(m); return m; }
const RC = new THREE.Raycaster();
function tears(P, k, t, seed) { const head = P.bones["Bip01 Head"]; if (!head) return; const hq = head.getWorldQuaternion(new THREE.Quaternion()), hp = head.getWorldPosition(V());
  // head frame axes from the avatar's facing (root yaw) + head tilt: forward = root +z, up = +y
  const fw = V(0, 0, 1).applyQuaternion(P.root.quaternion), up = V(0, 1, 0), side = V().crossVectors(up, fw).normalize();
  const eyeY = P.eyeH || 0.095, mesh = P.meshes[0];
  P.tears.forEach((tm, j) => { const sx = j ? 1 : -1, len = clamp(k) * (0.035 + 0.02 * hash(seed, j)); if (len < 0.004) { tm.visible = false; return; }
    const pts = []; for (let s = 0; s <= 10; s++) { const f = s / 10; const o = hp.clone().addScaledVector(up, eyeY - 0.012 - f * len).addScaledVector(side, sx * (0.033 + 0.006 * f)).addScaledVector(fw, 0.25);
      RC.set(o, fw.clone().negate()); RC.far = 0.4; const hit = RC.intersectObject(mesh, false)[0]; if (!hit) continue; pts.push(hit.point.addScaledVector(fw, 0.0012)); }
    if (pts.length < 3) { tm.visible = false; return; }
    const cur = new THREE.CatmullRomCurve3(pts); const g = new THREE.TubeGeometry(cur, 24, 0.0007, 6, false);
    // a bead at the end
    const r = g.attributes.position; for (let i = 0; i < r.count; i++) {} tm.geometry.dispose(); tm.geometry = g; tm.visible = true; }); }

// a sob: shoulders lift and fall in quick catches; head trembles a little
function sob(P, t, k, seed) { const b = P.bones; const s = Math.max(0, Math.sin(t * 7.5 + seed)) ** 3 * k, tr = Math.sin(t * 23 + seed * 3) * 0.012 * k;
  b["Bip01 Spine2"]?.rotateZ(-0.05 * s); for (const q of ["L", "R"]) b[`Bip01 ${q} Clavicle`]?.rotateY((q === "L" ? 1 : -1) * 0.07 * s); b["Bip01 Head"]?.rotateX(tr); b["Bip01 Head"]?.rotateZ(0.06 * k); P.root.updateMatrixWorld(true); }

export function reset() { HK.visible = false; for (const P of Object.values(CAST)) { P.root.visible = false; P.tears?.forEach((m) => (m.visible = false)); } }

// light of the blast: a flash that fades to a deep orange glow, from the cloud's direction
function lights(t, flash) { H.backdrop.visible = false; H.floor.visible = false; const dir = V(0, 0.18, -1).normalize();
  H.key.position.copy(W(0, 0, 0).addScaledVector(dir, 60)); H.key.target.position.copy(W(0, 1, 0)); H.key.castShadow = true;
  const f = flash; H.key.intensity = 1.2 + 9 * f; H.key.color.setRGB(1, lerp(0.55, 0.95, f), lerp(0.3, 0.9, f));
  H.hemi.intensity = 0.22 + 0.6 * f; H.hemi.color?.set(0x8a6a58); H.rimA.intensity = 0.25; H.rimB.intensity = 0.1;
  skyM.color.setRGB(lerp(0.42, 1.2, f), lerp(0.3, 1.0, f), lerp(0.28, 0.9, f)); VU.uFire.value = 0.55 + 0.9 * f; }

function people(t, cry) { for (const [id, [x, z, yaw, seed, ck]] of Object.entries(SPOT)) { const P = CAST[id]; P.root.visible = true; P.root.position.copy(W(x, 0, z)); P.root.rotation.set(0, yaw, 0);
    P.play([[P.cl.idle, t + seed, 0.6], [P.cl.nerv, t + seed, 0.4]]);
    const k = ck * cry, q = Math.max(0, Math.sin(t * 7.5 + seed)), ex = { browIn: 1 * k, smile: -0.75 * k, squint: 0.42 * k, pucker: 0.12 * k * q, sneer: 0.1 * k, jaw: (0.05 + 0.07 * q) * k, cheek: 0.45 * k, lookY: 0.1, blink: Math.max(Math.max(0, Math.sin(t * 0.9 + seed)) ** 40, 0.25 * k) };
    sob(P, t, k * 0.8, seed); face(P, ex); tears(P, k * (id === "woman" ? 0.45 + 0.55 * smooth(clamp((t - 3.5) / 0.8)) : 0.7), t, seed); } }

// the hook: timing inside [a, b) — a = 0. Cuts: A faces (0–1.9) · B1 wide (1.9–3.5) · A2 close (3.5–4.3) · B2 the wave arrives (4.3–cut) · black
export const CUT = 5.95;
export function hook(t, a, b) {
  if (t >= CUT) { H.scene.background = new THREE.Color(0); HK.visible = false; reset(); look(W(0, -500, 0), W(0, -600, 0), 30); return; }   // black: the cut
  HK.visible = true; H.cam.far = 60000; H.cam.near = 0.05; H.cam.updateProjectionMatrix(); H.scene.fog = new THREE.FogExp2(0x4a3a30, 0.00009);
  const tb = 9 + t;                               // seconds since the detonation (the wave left ground zero 9 s before we join)
  const flash = Math.exp(-t * 1.4) * 0.8 + 0.12 * (0.5 + 0.5 * Math.sin(t * 13) * Math.sin(t * 7.3));
  lights(t, flash); VU.uT.value = tb;
  const Rw = lerp(3300, Math.abs(GZ) - 55, Math.pow(clamp(t / CUT), 1.35)); VU.uRw.value = Rw; debris(t, Rw);
  // trees and poles bend, then fall as the front passes them
  for (const o of [...TREES, ...POLES]) { const k = clamp((Rw - o.userData.d + 40) / 120); o.rotation.x = -k * 1.35 - Math.sin(t * 9 + o.userData.d) * 0.03 * clamp((Rw - o.userData.d + 400) / 400); o.visible = Rw < o.userData.d + 4; }
  const gust = clamp((Rw - (Math.abs(GZ) - 900)) / 800); for (const [i, g] of GRASS.entries()) g.rotation.x = Math.sin(t * 6 + i) * 0.06 * (0.3 + gust) + 0.35 * gust;
  const cry = 1;
  people(t, cry);
  const fp = CAST.woman.wpos("Bip01 Head");
  if (t < 1.9) {                                  // A: the faces, a slow push in (front, lit by the blast)
    const k = smooth(t / 1.9); look(W(lerp(0.9, 0.55, k), 1.5, lerp(-3.4, -2.7, k)), W(-0.05, 1.42, 0.05), 32);
    H.bokeh.enabled = true; H.bokeh.uniforms.focus.value = H.cam.position.distanceTo(fp); H.bokeh.uniforms.aperture.value = 0.0035; H.bokeh.uniforms.maxblur.value = 0.01;
  } else if (t < 3.5) {                            // B1: over their shoulders — the cloud, the dust wall coming across the plain
    const k = smooth((t - 1.9) / 1.6); look(W(lerp(1.9, 1.6, k), lerp(1.05, 1.15, k), lerp(3.4, 3.0, k)), W(-120, 900, -7000), 46); H.bokeh.enabled = false;
  } else if (t < 4.3) {                            // A2: close on her face, a tear running
    const k = smooth((t - 3.5) / 0.8); const fw = V(0, 0, 1).applyQuaternion(CAST.woman.root.quaternion);
    look(fp.clone().addScaledVector(fw, lerp(0.62, 0.5, k)).add(V(0.12, 0.0, 0)), fp.clone().add(V(0, 0.07, 0)), 28);
    H.bokeh.enabled = true; H.bokeh.uniforms.focus.value = H.cam.position.distanceTo(fp); H.bokeh.uniforms.aperture.value = 0.006; H.bokeh.uniforms.maxblur.value = 0.014;
  } else {                                         // B2: the wall arrives — low, wide, it fills the frame; cut just before it hits
    const k = smooth((t - 4.3) / (CUT - 4.3)); const shake = 0.02 * k * k;
    look(W(lerp(0.4, 0.2, k) + Math.sin(t * 31) * shake, lerp(0.9, 0.85, k) + Math.sin(t * 27) * shake, lerp(2.6, 2.3, k)), W(-40, lerp(260, 140, k), -7000), lerp(48, 54, k)); H.bokeh.enabled = false; }
}
