// MAP: real Tōhoku relief (AWS terrain tiles incl. ETOPO bathymetry: the Japan Trench is real) under Sentinel-2 cloudless imagery,
// lit in the shader (low western sun), with the quake overlays drawn on the ground: the P-wave front (thin, fast), the S-wave
// front (thick red), the epicentre flash. The Tōhoku Shinkansen route follows the real stations.
import { THREE, H } from "./kit/hd.js";
import { texL, NOISE } from "./common.js";
const B = { W: 135.0, E: 146.25, S: 34.307143856288036, N: 43.06888777416962 };
export const SZ = 12;                                  // map units across; 1 unit ≈ 83 km
export const KM = SZ / ((B.E - B.W) * 111.32 * Math.cos(38.6 * Math.PI / 180));   // map units per km (at 38.6° N)
const merc = (lat) => Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360));
const mS = merc(B.S), mN = merc(B.N);
const RES = 512, LAND = 6 / 83000, SEA = 4 / 83000;   // vertical exaggeration: land ×14, sea floor ×4
export const MAP = new THREE.Group(); MAP.visible = false; H.scene.add(MAP);
let heights = null;
const img = await new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.src = "geo/tohoku_dem.png"; });
{ const c = document.createElement("canvas"); c.width = c.height = 2048; const g = c.getContext("2d"); g.drawImage(img, 0, 0); heights = g.getImageData(0, 0, 2048, 2048).data; }
function hAt(u, v) {   // u, v in 0..1 (v = 0 at north): metres
  const x = Math.min(2047, Math.max(0, Math.round(u * 2047))), y = Math.min(2047, Math.max(0, Math.round(v * 2047))), i = (y * 2048 + x) * 4;
  return heights[i] * 256 + heights[i + 1] + heights[i + 2] / 256 - 32768;
}
const yOf = (h) => (h > 0 ? h * LAND : h * SEA);
/** lat/lon → map position (on the ground + lift) */
export function ll(lat, lon, lift = 0.01) {
  const u = (lon - B.W) / (B.E - B.W), v = 1 - (merc(lat) - mS) / (mN - mS);
  return new THREE.Vector3((u - 0.5) * SZ, Math.max(0, yOf(hAt(u, v))) + lift, (v - 0.5) * SZ);
}
// ---- terrain mesh
const geo = new THREE.PlaneGeometry(SZ, SZ, RES, RES); geo.rotateX(-Math.PI / 2);
{ const p = geo.attributes.position; for (let i = 0; i < p.count; i++) { const u = p.getX(i) / SZ + 0.5, v = p.getZ(i) / SZ + 0.5; p.setY(i, yOf(hAt(u, v))); } geo.computeVertexNormals(); }
const sat = texL.load("geo/tohoku_img.jpg"); sat.colorSpace = THREE.SRGBColorSpace; sat.anisotropy = 8;
export const EPI = ll(38.297, 142.373, 0);            // 2011 Tōhoku epicentre (USGS)
export const mapU = { uSat: { value: sat }, uC: { value: new THREE.Vector2(EPI.x, EPI.z) }, uP: { value: -1 }, uS: { value: -1 }, uFlash: { value: 0 }, uDim: { value: 1 }, uSun: { value: new THREE.Vector3(-0.6, 0.55, 0.35).normalize() }, uShake: { value: 0 }, uT: { value: 0 } };
const terrain = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: mapU,
  vertexShader: `varying vec2 vU; varying vec3 vN, vW; void main(){ vU = uv; vN = normal; vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
  fragmentShader: `uniform sampler2D uSat; uniform vec2 uC; uniform float uP, uS, uFlash, uDim, uShake, uT; uniform vec3 uSun; varying vec2 vU; varying vec3 vN, vW; ${NOISE}
  void main(){
    vec3 s = texture2D(uSat, vU).rgb; 
    vec3 n = normalize(vN); float sea = step(vW.y, 0.0005);
    float dif = max(dot(n, uSun), 0.0), amb = 0.5 + 0.2 * n.y;
    vec3 c = s * (amb + dif * 1.3) * 1.25;
    c = mix(c, c * vec3(0.75,0.95,1.25) + vec3(0.0,0.012,0.03), sea * 0.6);   // the sea: cooler, depth-shaded by the real bathymetry
    c = mix(c, mix(vec3(0.004,0.02,0.06), vec3(0.03,0.16,0.3), smoothstep(-0.36, -0.01, vW.y)) * (0.7 + 0.6 * dif), sea * 0.72);
    float d = length(vW.xz - uC);
    // S wave: a thick red front with a tinted inside (the strong shaking)
    if (uS > 0.0) { float band = smoothstep(0.16, 0.0, abs(d - uS)); float inside = step(d, uS) * smoothstep(uS, uS * 0.2, d);
      c = mix(c, vec3(1.0,0.12,0.06), band * 0.75 + inside * 0.22); c += vec3(0.9,0.1,0.03) * band * 0.6; }
    // P wave: a thin bright front
    if (uP > 0.0) { float line = smoothstep(0.03, 0.0, abs(d - uP)); c = mix(c, vec3(1.0,0.85,0.8), line * 0.9); c += vec3(1.0,0.45,0.35) * line * 0.8; }
    c += vec3(1.0,0.4,0.2) * uFlash * exp(-d * d * 18.0) * 3.0;
    gl_FragColor = vec4(c * uDim, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }` }));
MAP.add(terrain);
// sea-level sheen: a thin glassy sheet over the ocean so the coast reads clearly
const seaMat = new THREE.MeshPhysicalMaterial({ color: 0x1b4a78, transparent: true, opacity: 0.28, roughness: 0.2, metalness: 0, depthWrite: false });

// space backdrop around the map edge
const back = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.MeshBasicMaterial({ color: 0x04070d })); back.rotation.x = -Math.PI / 2; back.position.y = -0.6; MAP.add(back);

// ---- the Tōhoku Shinkansen (Tokyo → Shin-Aomori), real station coordinates
export const STATIONS = [["Tokyo", 35.681, 139.767], ["Ōmiya", 35.906, 139.624], ["Utsunomiya", 36.559, 139.898], ["Nasushiobara", 36.932, 140.021], ["Shin-Shirakawa", 37.124, 140.188], ["Kōriyama", 37.398, 140.388], ["Fukushima", 37.754, 140.459], ["Shiroishi-Zaō", 38.002, 140.614], ["Sendai", 38.26, 140.882], ["Furukawa", 38.571, 140.968], ["Kurikoma-Kōgen", 38.747, 141.073], ["Ichinoseki", 38.926, 141.137], ["Mizusawa-Esashi", 39.145, 141.188], ["Kitakami", 39.288, 141.112], ["Shin-Hanamaki", 39.405, 141.17], ["Morioka", 39.701, 141.136], ["Iwate-Numakunai", 39.968, 141.22], ["Ninohe", 40.262, 141.302], ["Hachinohe", 40.509, 141.431], ["Shichinohe-Towada", 40.722, 141.153], ["Shin-Aomori", 40.827, 140.694]];
export const LINE = new THREE.CatmullRomCurve3(STATIONS.map(([, a, b]) => ll(a, b, 0.012)));
const lineMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.0, 0.86, 0.25).multiplyScalar(1.6), toneMapped: false, transparent: true });
export const lineMesh = new THREE.Mesh(new THREE.TubeGeometry(LINE, 600, 0.012, 6), lineMat); MAP.add(lineMesh);
export { lineMat };
/** glowing map dots (sprites): stations, substations, trains, the coast sensor */
const dotTex = (() => { const c = document.createElement("canvas"); c.width = c.height = 128; const g = c.getContext("2d"); const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  r.addColorStop(0, "rgba(255,255,255,1)"); r.addColorStop(0.28, "rgba(255,255,255,1)"); r.addColorStop(0.36, "rgba(255,255,255,0.55)"); r.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = r; g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c); return t; })();
export function dot(p, color, size = 0.12) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: dotTex, color: new THREE.Color(color).multiplyScalar(2), toneMapped: false, transparent: true, depthTest: false }));
  s.position.copy(p); s.scale.set(size, size, 1); s.renderOrder = 5; MAP.add(s); return s;
}
// 27 trains spread along the line (the 2011 count on the Tōhoku Shinkansen), substations every ~25 km
export const TRAINS = Array.from({ length: 27 }, (_, i) => { const u = 0.03 + (i / 26) * 0.94 + Math.sin(i * 7.3) * 0.012; const s = dot(LINE.getPointAt(u).add(new THREE.Vector3(0, 0.01, 0)), 0x4dffa0, 0.15); s.userData.u = u; s.visible = false; return s; });
export const SUBS = Array.from({ length: 24 }, (_, i) => { const u = (i + 0.5) / 24; const s = dot(LINE.getPointAt(u), 0xffd24a, 0.075); s.userData.u = u; s.visible = false; return s; });
export const SENSOR = ll(38.3, 141.505, 0.012);   // coastal seismometer (Oshika peninsula / Kinkasan area, where JR East's coast sensors sit)
export const sensorDot = dot(SENSOR, 0x7fd8ff, 0.14); sensorDot.visible = false;
export const YOU = dot(LINE.getPointAt(0.53), 0xffffff, 0.16); YOU.visible = false;   // "your" train, north of Sendai
