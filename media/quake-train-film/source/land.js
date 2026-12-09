// LAND: the Tōhoku plain in late spring — 30 × 100 m rice paddies (flooded ones mirror the sky), farm hamlets, trees, hills,
// and the Shinkansen on its concrete viaduct (≈ 10 m deck, piers every 30 m, slab track, catenary masts every 50 m).
// The train is only ever seen at a distance or from the side (no close-up of the nose): 10 cars × 25 m, E5 colours.
// The ground can roll: uWave = position of the S-wave front (m along +x), uAmp = how hard it shakes.
import { THREE, H } from "./kit/hd.js";
import { NOISE, skyDome, phMat, V } from "./common.js";
export const LAND = new THREE.Group(); LAND.visible = false; H.scene.add(LAND);
export const SUN = new THREE.Vector3(-0.5, 0.36, 0.79).normalize();   // late-afternoon sun, low and behind-left
export const landU = { uT: { value: 0 }, uWave: { value: -1e5 }, uAmp: { value: 0 }, uSun: { value: SUN }, uCam: { value: new THREE.Vector3() }, uRed: { value: 0 } };
const WAVE = `uniform float uWave, uAmp, uT;
float quake(vec2 p){ float d = uWave - p.x; float env = smoothstep(0.0, 120.0, d) * exp(-max(d, 0.0) / 2500.0);
  return uAmp * env * (sin(d * 0.045 - uT * 9.0) * 0.7 + sin(d * 0.11 + p.y * 0.02 - uT * 14.0) * 0.3); }`;
export { WAVE };
// ---- ground: a real aerial photo of the Ōsaki plain (GSI Japan seamless photo, 3.82 km across, ~0.93 m / pixel),
// mirrored beyond its edge and fading into haze; displaced by the quake, tinted red where the S wave is passing
import { texL } from "./common.js";
export const PHOTO_M = 3824; const SHADOW_OFF = -15;
const photo = texL.load("geo/paddy17.jpg"); photo.colorSpace = THREE.SRGBColorSpace; photo.anisotropy = 16; photo.wrapS = photo.wrapT = THREE.MirroredRepeatWrapping;
landU.uPhoto = { value: photo }; landU.uFog = { value: new THREE.Color(0.86, 0.9, 0.97) };
const G = 16000;
const ground = new THREE.Mesh(new THREE.PlaneGeometry(G, G, 360, 360).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ uniforms: landU,
  vertexShader: `${WAVE} varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position,1.0); w.y += quake(w.xz); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
  fragmentShader: `uniform vec3 uSun, uCam, uFog; uniform float uRed, uWave, uAmp; uniform sampler2D uPhoto; varying vec3 vW; ${NOISE}
  void main(){ vec2 uv = vec2(vW.x / ${PHOTO_M}.0 + 0.5, 0.5 - vW.z / ${PHOTO_M}.0 + 0.06);
    vec3 c = texture2D(uPhoto, uv).rgb * vec3(1.0, 0.98, 0.9) * 0.62; c = mix(vec3(dot(c, vec3(0.3,0.59,0.11))), c, 1.25);
    c *= 0.93 + 0.14 * vn(vW.xz * 0.35);                                  // fine soil grain below the photo's pixel size
    vec3 n = normalize(cross(dFdx(vW), dFdy(vW))); if (n.y < 0.0) n = -n;
    c *= 0.8 + 0.35 * max(dot(n, uSun), 0.0) / max(uSun.y, 0.2);          // the ground rolling under the quake catches the sun
    float sh = smoothstep(7.5, 5.0, abs(vW.z + ${SHADOW_OFF}.0)) * 0.45; c *= 1.0 - sh;   // the viaduct's shadow on the fields
    float d = uWave - vW.x; float band = smoothstep(0.0, 60.0, d) * exp(-max(d, 0.0) / 1400.0);
    c = mix(c, c * vec3(1.7,0.42,0.32) + vec3(0.16,0.0,0.0), band * uRed);
    float dist = length(vW.xz - uCam.xz); float fog = 1.0 - exp(-dist / 6500.0);
    c = mix(c, uFog * 0.8, fog * 0.75);
    gl_FragColor = vec4(c, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }` }));
ground.frustumCulled = false; LAND.add(ground);
// ---- hills on the horizon (a noisy ring), hazy
{ const g = new THREE.CylinderGeometry(7600, 7600, 1, 256, 12, true); const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), y = p.getY(i) + 0.5, a = Math.atan2(z, x);
    const h = 160 + 620 * Math.pow(Math.abs(Math.sin(a * 2.3 + 1) * 0.6 + Math.sin(a * 7.1) * 0.25 + Math.sin(a * 19.0) * 0.1), 1.3);
    p.setY(i, y * h - 8); }
  g.computeVertexNormals();
  const hills = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0x9aa8b4, side: THREE.BackSide, fog: false })); LAND.add(hills); }
export const sky = skyDome(9000, "qwantani_late_afternoon_puresky", 1.05); sky.rotation.y = 2.2; LAND.add(sky);

// ---- viaduct along x at z = 0: deck top 10.5 m
export const DECK = 10.5, VLEN = 7000;
const conc = phMat("concrete_wall_008", [700, 1], { color: 0xd4d4d0 }); conc.map = null;
const concP = phMat("concrete_wall_008", [1, 2], { color: 0xc8c8c3 }); concP.map = null;
export const VIA = new THREE.Group(); LAND.add(VIA);
const deck = new THREE.Mesh(new THREE.BoxGeometry(VLEN, 2.0, 11.4), conc); deck.position.y = DECK - 1.0; VIA.add(deck);
for (const s of [-1, 1]) {   // parapets / noise barriers
  const w = new THREE.Mesh(new THREE.BoxGeometry(VLEN, 2.1, 0.25), conc); w.position.set(0, DECK + 1.05, s * 5.6); VIA.add(w);
  const cap = new THREE.Mesh(new THREE.BoxGeometry(VLEN, 0.12, 0.42), concP); cap.position.set(0, DECK + 2.16, s * 5.6); VIA.add(cap); }
// piers (with a hammerhead cap), instanced
const NP = Math.floor(VLEN / 30);
const pierG = new THREE.BoxGeometry(2.4, DECK - 2.0, 2.4); pierG.translate(0, (DECK - 2.0) / 2, 0);
const capG = new THREE.BoxGeometry(2.6, 1.0, 9.0); capG.translate(0, DECK - 2.5, 0);
const piers = new THREE.InstancedMesh(pierG, concP, NP), caps = new THREE.InstancedMesh(capG, concP, NP);
{ const m = new THREE.Matrix4(); for (let i = 0; i < NP; i++) { m.makeTranslation(-VLEN / 2 + 15 + i * 30, 0, 0); piers.setMatrixAt(i, m); caps.setMatrixAt(i, m); } }
VIA.add(piers, caps);
// slab track: 2 tracks at z = ±2.25 (standard gauge 1.435 m), concrete slabs + rails
const steel = new THREE.MeshStandardMaterial({ color: 0x9aa0a6, metalness: 1, roughness: 0.35 });
const slabM = new THREE.MeshStandardMaterial({ color: 0x8e8b86, roughness: 0.9 });
export const TRACK_Z = [-2.25, 2.25];
for (const z of TRACK_Z) {
  const slab = new THREE.Mesh(new THREE.BoxGeometry(VLEN, 0.19, 2.34), slabM); slab.position.set(0, DECK + 0.1, z); VIA.add(slab);
  for (const s of [-1, 1]) { const r = new THREE.Mesh(new THREE.BoxGeometry(VLEN, 0.17, 0.07), steel); r.position.set(0, DECK + 0.29, z + s * 0.7525); VIA.add(r); } }
// catenary: H-section masts on both parapets every 50 m, cantilever arms, messenger + contact wire 5.0 m above rail
const NM = Math.floor(VLEN / 50);
const mastM = new THREE.MeshStandardMaterial({ color: 0x6f747a, metalness: 0.6, roughness: 0.5 });
const mastG = new THREE.BoxGeometry(0.3, 7.6, 0.35); mastG.translate(0, DECK + 2.2 + 3.8, 0);
const armG = new THREE.BoxGeometry(0.1, 0.1, 4.2); armG.translate(0, 0, 0);
const masts = new THREE.InstancedMesh(mastG, mastM, NM * 2), arms = new THREE.InstancedMesh(armG, mastM, NM * 4);
{ const m = new THREE.Matrix4(); let k = 0, j = 0;
  for (let i = 0; i < NM; i++) for (const s of [-1, 1]) { const x = -VLEN / 2 + 25 + i * 50;
    m.makeTranslation(x, 0, s * 5.9); masts.setMatrixAt(k++, m);
    m.makeTranslation(x, DECK + 7.0, s * 3.9); arms.setMatrixAt(j++, m); m.makeTranslation(x, DECK + 5.7, s * 3.9); arms.setMatrixAt(j++, m); } }
VIA.add(masts, arms);
export const wireM = new THREE.MeshStandardMaterial({ color: 0x3a2c22, metalness: 0.8, roughness: 0.4 });
export const WIRES = [];
for (const z of TRACK_Z) for (const h of [5.3, 6.7]) { const w = new THREE.Mesh(new THREE.BoxGeometry(VLEN, 0.03, 0.03), wireM); w.position.set(0, DECK + 0.29 + h, z); w.userData.h = h; VIA.add(w); WIRES.push(w); }

// ---- the train: the licensed E5 model (train.js), 10 cars, head car nose tip at local +13.25
import { makeTrain } from "./train.js";
export const trainU = { uLit: { value: 0.35 }, uSun: { value: SUN } };
export const TRAIN = makeTrain(10); LAND.add(TRAIN);
TRAIN.position.set(0, DECK + 0.375, TRACK_Z[1]);
/** place the train: head at x, on track z, shaking dy / dz */
export function trainAt(x, sway = 0, bounce = 0) { TRAIN.position.set(x, DECK + 0.375 + bounce, TRACK_Z[1] + sway); TRAIN.rotation.x = sway * 0.02; }
