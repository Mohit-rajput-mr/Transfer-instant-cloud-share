// HOW ONE PUMP BECOMES THE BIGGEST GAS STATION ON EARTH — one continuous camera over one real-size world.
// Facts: the biggest gas station (Luling, Texas, 2024): ~75,000 sq ft store, 120 fuel pumps; the longest car wash
// (Katy, Texas, Guinness): 255 ft; an American football field incl. end zones: 360 × 160 ft = 57,600 sq ft; a 20,000-gal
// underground tank ≈ 3.0 m Ø × 10.7 m; a school bus ≈ 12 m. No brand names: the place is "a travel center".
window.NOENDCARD = true;
import { THREE, H } from "./kit/hd.js";
import * as W from "./world.js";
import * as P from "./parts.js";
import { loadAvatar } from "./kit/humans.js";
import * as D from "./detail.js";
const { V, clamp, lerp, out, ease, win, prog, at, end, fr } = H;
const PI = Math.PI;
const EVENTS = (window.EVENTS = []); const ev = (k, t) => EVENTS.push({ k, t });

// ================= the world's pieces =================
const K = await P.stationKit();
const CARS = await P.carKit();
const prep = (o) => W.prep(o);
const pickup = P.wheelify(W.fit(prep(await W.load("kit/models/gas/pickup.glb")), 5.0));
const hat = W.fit(prep(await W.load("kit/models/gas/hat.glb")), 20, "x");        // a giant roof-top hat, 20 m across
const evRaw = prep(await W.load("kit/models/gas/ev.glb"));
const civ = await W.load("kit/models/gas/civil.glb"); civ.updateMatrixWorld(true); const busRaw = new THREE.Group();
// the bus sits rotated in the pack: bake each part into world space, then turn its long axis onto x and scale it to 12.2 m
civ.traverse((o) => { if (o.isMesh && /^school_bus/.test(o.name)) { const g = W.floatGeo(o.geometry); g.applyMatrix4(o.matrixWorld); busRaw.add(new THREE.Mesh(g, o.material)); } });
const bus = W.fit(prep(W.alongX(busRaw)), 12.2);
const DET = await D.build(); const lotDeco = D.lot();

const add = (o, x = 0, y = 0, z = 0, ry = 0) => { o.position.set(x, y, z); o.rotation.y = ry; W.scene.add(o); return o; };
const rise = (o, t, a, d = 1.1) => { const k = clamp((t - a) / d); o.visible = k > 0; o.scale.y = Math.max(0.001, out(k) * (1 + 0.06 * Math.sin(k * PI))); return k; };
const drop = (o, t, a, y1, d = 0.9, h = 14) => { const k = clamp((t - a) / d); o.visible = k > 0; o.position.y = y1 + h * (1 - out(k)) ** 2; return k; };

// ---- site: stage 1 (one pump on a pad) ----
const PUMP0 = V(0, 0, 14);
const pad0 = add(W.slabMesh(W.MAT.concrete, 12, 9, 4), PUMP0.x, 0.06, PUMP0.z - 1);
const pump0 = add(K.pump.clone(), PUMP0.x, 0, PUMP0.z, 0); pump0.traverse((m) => { if (m.isMesh) m.material = m.material.clone(); });
const priceSign = add(P.pricePylon(), 22, 0, 27, 0.6);   // faces the westbound traffic and the camera
// ---- underground: tank, riser, pipe to the pump ----
const TANK = V(3.5, -2.75, 11.5);
const tank = add(P.tank(), TANK.x, TANK.y, TANK.z);
const tankShell = []; tank.traverse((m) => { if (m.isMesh && m.material === W.MAT.tankSteel) { m.material = W.MAT.tankSteel.clone(); m.material.transparent = true; tankShell.push(m); } });   // x-ray: the steel turns see-through to show the pump inside
const riserTop = V(TANK.x - 3.2, TANK.y + 1.65, TANK.z);
const fuelPipe = P.pipe([riserTop, V(riserTop.x, -0.6, TANK.z), V(riserTop.x - 0.6, -0.55, TANK.z + 1.0), V(PUMP0.x, -0.55, PUMP0.z - 0.4), V(PUMP0.x, 0.6, PUMP0.z)], 0.055); W.scene.add(fuelPipe);
// trench (section): ground and pad are cut away inside HOLE, soil faces drawn around it
const HOLE = { x0: -8, x1: 15, z0: 8.5, z1: 17.5, y: -4.9 };
const holeU = { value: 0 };
const holeify = (m) => { const prev = m.onBeforeCompile; m.onBeforeCompile = (sh, r) => { prev && prev.call(m, sh, r); sh.uniforms.uHole = holeU;
  sh.vertexShader = sh.vertexShader.replace("void main() {", "varying vec3 vHW;\nvoid main() {").replace("#include <worldpos_vertex>", "#include <worldpos_vertex>\n vHW = (modelMatrix * vec4(transformed, 1.0)).xyz;");
  sh.fragmentShader = "uniform float uHole; varying vec3 vHW;\n" + sh.fragmentShader.replace("void main() {", `void main() { if (uHole > 0.5 && vHW.x > ${HOLE.x0.toFixed(2)} && vHW.x < ${HOLE.x1.toFixed(2)} && vHW.z > ${HOLE.z0.toFixed(2)} && vHW.z < ${HOLE.z1.toFixed(2)} && vHW.y > -0.5) discard;`); };
  const pk = m.customProgramCacheKey; m.customProgramCacheKey = () => "hole|" + pk.call(m); m.needsUpdate = true; };
holeify(W.ground.material); holeify(pad0.material);
const trench = new THREE.Group(); W.scene.add(trench);
{ const { x0, x1, z0, z1, y } = HOLE, wx = x1 - x0, dz = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, dh = -y;
  const soil = (w, h, px, py, pz, ry) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), W.MAT.soil); m.position.set(px, py, pz); m.rotation.y = ry; m.receiveShadow = true; trench.add(m); };
  soil(wx, dh, cx, y / 2, z0, 0); soil(dz, dh, x0, y / 2, cz, PI / 2); soil(dz, dh, x1, y / 2, cz, -PI / 2);
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(wx, dz), W.MAT.soil); fl.rotation.x = -PI / 2; fl.position.set(cx, y, cz); fl.receiveShadow = true; trench.add(fl);
  const lip = new THREE.Mesh(new THREE.BoxGeometry(wx + 0.3, 0.3, 0.3), W.MAT.concrete); lip.position.set(cx, -0.15, z1); trench.add(lip);
  // pea-gravel backfill bed under the tank
  const bed = new THREE.Mesh(new THREE.BoxGeometry(12, 0.6, 4), new THREE.MeshStandardMaterial({ color: 0x9c938a, roughness: 1 })); bed.position.set(TANK.x, y + 0.3, TANK.z); bed.receiveShadow = true; trench.add(bed); }
// school bus for scale, beside the tank (ghost)
// the school bus parks on the ground right behind the trench, parallel to the tank, for the length comparison
const busG = add(bus, TANK.x, 0, 5.2, 0);
// dimension bars: tank 10.7 m (35 ft) under the bus 12.2 m (40 ft), left ends lined up
const dimM = (c) => new THREE.MeshBasicMaterial({ color: c, toneMapped: false, transparent: true });
const dimTank = add(new THREE.Mesh(new THREE.BoxGeometry(10.7, 0.12, 0.12), dimM(0x3ddc84)), TANK.x - 0.75, -1.05, TANK.z + 1.6);
const dimBus = add(new THREE.Mesh(new THREE.BoxGeometry(12.2, 0.12, 0.12), dimM(0xf5c518)), TANK.x, 3.6, 5.2); const ghostBus = []; bus.traverse((m) => { if (m.isMesh) { m.material = m.material.clone(); m.material.transparent = true; ghostBus.push(m.material); } });
// fuel flow: glowing beads along the pipe
const beads = new THREE.InstancedMesh(new THREE.SphereGeometry(0.05, 10, 8), W.MAT.fuel, 60); beads.frustumCulled = false; W.scene.add(beads);
// pump x-ray: the meter (a positive-displacement piston meter + pulser) inside the pump
const meter = new THREE.Group(); add(meter, PUMP0.x, 0.55, PUMP0.z);
{ const body = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.22, 24), W.MAT.steel); meter.add(body);
  const gear = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.02, 8, 24), new THREE.MeshStandardMaterial({ color: 0xffc24a, emissive: 0x6a4500 })); gear.rotation.x = PI / 2; gear.position.y = 0.14; meter.add(gear); meter.userData.gear = gear; }
// the pump's display (same numbers as the HUD)
const dispC = document.createElement("canvas"); dispC.width = 256; dispC.height = 160; const dispT = new THREE.CanvasTexture(dispC); dispT.colorSpace = THREE.SRGBColorSpace;
const disp = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.29), new THREE.MeshBasicMaterial({ map: dispT, toneMapped: false })); add(disp, PUMP0.x, 1.62, PUMP0.z + 0.33);
const PRICE = 2.79;
function drawDisp(gal) { const g = dispC.getContext("2d"); g.fillStyle = "#0b0f0c"; g.fillRect(0, 0, 256, 160); g.fillStyle = "#9dff8a"; g.font = "700 44px monospace"; g.textAlign = "right";
  g.fillText("$" + (gal * PRICE).toFixed(2), 244, 62); g.font = "700 36px monospace"; g.fillText(gal.toFixed(3), 244, 118); g.font = "600 20px monospace"; g.textAlign = "left"; g.fillText("SALE", 12, 30); g.fillText("GAL", 12, 118); dispT.needsUpdate = true; }

// ---- stage 2: canopy + 8 pumps, tiny shop ----
const can0 = add(K.canopy.clone(), 0, 0, 10.5);
const P8 = []; for (let r = 0; r < 2; r++) for (let i = 0; i < 4; i++) { if (r === 1 && i === 1) { P8.push(pump0); continue; } P8.push(add(K.pump.clone(), -7.5 + i * 5, 0, 7.5 + r * 6.5)); }
const pad2 = add(W.slabMesh(W.MAT.concrete, 34, 24, 4), 0, 0.05, 10);
const shop = add(K.shop.clone(), -34, 0, 6, 0);
const shopPad = add(W.slabMesh(W.MAT.concrete, 20, 20, 4), -34, 0.05, 6);
// ---- stage 3: travel center ----
const STORE = V(0, 0, -128);
const store = add(P.travelCenter(), STORE.x, 0, STORE.z);
const storeLot = add(W.slabMesh(W.MAT.concrete, 250, 150, 5), 0, 0.04, -62);
// ---- stage 4: 6 rows × 20 pumps under long canopies ----
const ROWZ = [4, -10, -24, -38, -52, -66], NPR = 20, PSTEP = 5.5;
const bigCan = ROWZ.map((z) => add(P.bigCanopy(NPR * PSTEP + 4, 13), 0, 0, z));
const pumpBox = new THREE.Box3().setFromObject(K.pump); const PUMPS = [];
const pumpI = []; K.pump.traverse((m) => { if (m.isMesh) { const im = new THREE.InstancedMesh(m.geometry, m.material, 120); im.frustumCulled = false; im.castShadow = im.receiveShadow = true; im.count = 0; W.scene.add(im); pumpI.push(im); } });
const pumpPos = []; ROWZ.forEach((z) => { for (let i = 0; i < NPR; i++) pumpPos.push(V(-(NPR - 1) * PSTEP / 2 + i * PSTEP, 0, z)); });
// order the 120 so they fill from the middle row outwards (the count on screen = pumps drawn)
pumpPos.sort((a, b) => Math.abs(a.z + 31) * 3 + Math.abs(a.x) - (Math.abs(b.z + 31) * 3 + Math.abs(b.x)));
function showPumps(n, t0, t) { const o = new THREE.Object3D(); let c = 0;
  for (let i = 0; i < n; i++) { const p = pumpPos[i]; const k = clamp((t - t0 - i * 0.012) / 0.4); o.position.copy(p); o.scale.set(1, Math.max(0.001, out(k)), 1); o.updateMatrix(); for (const im of pumpI) im.setMatrixAt(c, o.matrix); c++; }
  for (const im of pumpI) { im.count = c; im.instanceMatrix.needsUpdate = true; } }
// ---- car wash (77.7 m = 255 ft) along −z at x = 112 ----
const WASH = V(112, 0, -62);
const wash = add(P.carWash(), WASH.x, 0, WASH.z, PI / 2);
const washPad = add(W.slabMesh(W.MAT.concrete, 14, 100, 4), WASH.x, 0.05, WASH.z);
// ruler beside the tunnel
const ruler = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.4, 77.7), new THREE.MeshBasicMaterial({ color: 0xffd23a, toneMapped: false })); add(ruler, WASH.x - 6, 6.2, WASH.z);
// ---- EV chargers ----
const EVX = 72, EVZ = (i) => -12 - i * 5.2;

const chargers = []; for (let i = 0; i < 10; i++) { const c = W.fit(evRaw.clone(), 1.9, "y"); chargers.push(add(c, EVX, 0, EVZ(i), -PI / 2)); }
const cable = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshStandardMaterial({ color: 0x15171a, roughness: 0.5 })); cable.castShadow = true; W.scene.add(cable);
// ---- Texas: flag, hat, pickup ----
const flag = add(P.texasFlag(42, 18), 44, 0, -96);
// the US flag flies beside it on a taller pole (US flag above any state flag), 50 stars and 13 stripes drawn here
const usTex = W.signTex(1900, 1000, (c, w, h) => { for (let i = 0; i < 13; i++) { c.fillStyle = i % 2 ? "#ffffff" : "#b22234"; c.fillRect(0, (i * h) / 13, w, h / 13 + 1); }
  const cw = w * 0.4, ch = (h * 7) / 13; c.fillStyle = "#3c3b6e"; c.fillRect(0, 0, cw, ch); c.fillStyle = "#fff";
  const star = (x, y, r) => { c.beginPath(); for (let k = 0; k < 10; k++) { const rr = k % 2 ? r * 0.38 : r, a = -PI / 2 + (k * PI) / 5; c.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } c.closePath(); c.fill(); };
  for (let r = 0; r < 9; r++) for (let k = 0; k < (r % 2 ? 5 : 6); k++) star((cw / 12) * (2 * k + 1 + (r % 2)), (ch / 10) * (r + 1), ch * 0.031); });
const usFlag = add(P.texasFlag(46, 18, usTex), 30, 0, -96);
add(hat, STORE.x, 9.2, STORE.z);
// ---- highway furniture: guide sign, billboard ----
const gsign = add(P.guideSign([{ t: "NEXT GAS", s: 130 }, { t: "100 MILES", s: 130 }]), 185, 0, 26.5, PI / 2);
const bb = add(await P.billboard(), -60, 0, 24, 0.12);
const bb1 = add(await P.billboard(), 142, 0, 12, PI / 2 - 0.35);   // clear of the wagon's exit path (it used to drive through the post)
if (window.THUMB) { bb.visible = false; bb1.visible = false; bb.scale.setScalar(0.001); bb1.scale.setScalar(0.001); }
// ---- football field over the store roof ----
const field = add(P.footballField(), STORE.x, 9.75, STORE.z);

// ================= cars =================
// a fleet: one instanced mesh per car-part, so hundreds of cars cost a few draws
const TYPES = Object.keys(CARS);
const FLEET = {}; for (const k of TYPES) { FLEET[k] = []; CARS[k].updateMatrixWorld(true);
  CARS[k].traverse((m) => { if (!m.isMesh) return; const im = new THREE.InstancedMesh(m.geometry, m.material, 160); im.count = 0; im.frustumCulled = false; im.castShadow = im.receiveShadow = true; im.userData.local = m.matrixWorld.clone(); W.scene.add(im); FLEET[k].push(im); }); }
const _o = new THREE.Object3D(), _m4 = new THREE.Matrix4();
let FL = []; const fleetCar = (type, x, z, yaw) => FL.push([type, x, z, yaw]);
function flushFleet() { const n = {}; for (const k of TYPES) n[k] = 0;
  for (const [k, x, z, yaw] of FL) { _o.position.set(x, 0, z); _o.rotation.set(0, yaw, 0); _o.scale.set(1, 1, 1); _o.updateMatrix(); for (const im of FLEET[k]) { _m4.multiplyMatrices(_o.matrix, im.userData.local); im.setMatrixAt(n[k], _m4); } n[k]++; }
  for (const k of TYPES) for (const im of FLEET[k]) { im.count = n[k]; im.instanceMatrix.needsUpdate = true; } FL = []; }
// hero cars are real groups (their paint can get dirty)
const hero = add(CARS.sedan, 0, 0, 0, PI);              // the car that runs dry
const famCar = add(CARS.minivan.clone(), 0, 0, 0, 0);   // the first customer
const dirty = add(CARS.wagon.clone(), 0, 0, 0, 0);       // the dusty one that goes through the wash
const evCar = add(CARS.compact.clone(), 0, 0, 0, 0);     // the electric one
const dirtU = { value: 0 };
const dirtInv = { value: new THREE.Matrix4() };
// the dust plume (soft points, sized in metres)
const NPL = 90, plGeo = new THREE.BufferGeometry(); plGeo.setAttribute("position", new THREE.Float32BufferAttribute(new Float32Array(NPL * 3), 3)); plGeo.setAttribute("a", new THREE.Float32BufferAttribute(new Float32Array(NPL), 1)); plGeo.setAttribute("s", new THREE.Float32BufferAttribute(new Float32Array(NPL), 1));
const plume = new THREE.Points(plGeo, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uH: { value: H.HH } },
  vertexShader: "attribute float a, s; varying float vA; uniform float uH; void main(){ vA = a; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_PointSize = s * uH * projectionMatrix[1][1] * 0.5 / -mv.z; gl_Position = projectionMatrix * mv; }",
  fragmentShader: "varying float vA; void main(){ vec2 d = gl_PointCoord - 0.5; float r = dot(d, d) * 4.0; if (r > 1.0) discard; gl_FragColor = vec4(0.80, 0.70, 0.53, vA * (1.0 - r) * (1.0 - r)); }" }));
plume.frustumCulled = false; W.scene.add(plume);
// dust: a 3-D value noise in the car's own metres (it travels with the car), heavier low down and on the paint than on the glass
dirty.traverse((m) => { if (!m.isMesh) return; m.material = m.material.clone(); const glass = m.material.transparent || /glass|window/i.test(m.material.name) ? 0.45 : 1.0;
  m.material.onBeforeCompile = (sh) => { sh.uniforms.uDirt = dirtU; sh.uniforms.uInv = dirtInv;
  sh.vertexShader = sh.vertexShader.replace("void main() {", "uniform mat4 uInv; varying vec3 vDP;\nvoid main() {").replace("#include <begin_vertex>", "#include <begin_vertex>\n vDP = (uInv * modelMatrix * vec4(transformed, 1.0)).xyz;");
  sh.fragmentShader = "uniform float uDirt; varying vec3 vDP;\nfloat h3(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }\nfloat vn(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);\n return mix(mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y), mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y), f.z); }\n" + sh.fragmentShader.replace("#include <map_fragment>", `#include <map_fragment>
  { float n = vn(vDP * 3.0) * 0.6 + vn(vDP * 11.0) * 0.4; float low = 1.0 - smoothstep(0.25, 1.35, vDP.y);
    float streak = vn(vec3(vDP.x * 14.0, vDP.y * 1.2, vDP.z * 14.0)); streak = smoothstep(0.55, 0.85, streak) * (1.0 - smoothstep(0.4, 1.4, vDP.y));
    float splash = smoothstep(0.9, 0.1, vDP.y) * smoothstep(0.35, 0.75, vn(vDP * 23.0) + 0.25 * low);
    float a = clamp(uDirt * ${glass.toFixed(2)} * ((0.38 + 0.5 * low) * (0.55 + 0.6 * n) + 0.35 * streak + 0.4 * splash), 0.0, 0.97);
    vec3 dust = mix(vec3(0.62, 0.52, 0.38), vec3(0.42, 0.33, 0.23), splash) * (0.82 + 0.3 * n);
    diffuseColor.rgb = mix(diffuseColor.rgb, dust, a); }`)
  .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\n roughnessFactor = mix(roughnessFactor, 1.0, uDirt * 0.8);"); }; m.material.customProgramCacheKey = () => "dirt" + glass; });
// an OrbiTransfer decal on the EV's doors (brand inside the scene)
{ const [mark, word] = await Promise.all([W.img("assets/mark_dark.png"), W.img("kit/logo.svg")]);
  const t = W.signTex(1024, 256, (g) => { g.clearRect(0, 0, 1024, 256); if (mark) g.drawImage(mark, 10, 18, 220, 220); if (word) { g.filter = "invert(1)"; g.drawImage(word, 250, 70, 740, (740 * 290) / 2172); g.filter = "none"; } });
  for (const s of [-1, 1]) { const d = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 0.42), new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: 0.4, polygonOffset: true, polygonOffsetFactor: -4 }));
    const sz = CARS.compact.userData.size; d.position.set(-0.1, 0.62, s * (sz.z / 2 + 0.005)); d.rotation.y = s > 0 ? 0 : PI; evCar.add(d); } }

// ================= people (Microsoft Rocketbox, MIT) =================
const ppl = {};
async function person(dir, name, female) { const Pp = await loadAvatar(dir, { name }); W.scene.add(Pp.root); Pp.root.visible = false;
  Pp.cl = { idle: await Pp.clip("rocketbox/m_idle_breathe_01"), walk: await Pp.clip(female ? "rocketbox/f_walk_neutral_01" : "rocketbox/m_walk_neutral_01"), look: await Pp.clip("rocketbox/m_idle_look_around_01") }; return Pp; }
ppl.dad = await person("rocketbox-male16", "dad"); await brandShirt(ppl.dad);
ppl.mom = await person("rb-female01", "mom", true); ppl.kid = await person("rb-boy01", "kid"); ppl.f2 = await person("rb-female04", "f2", true);
ppl.m2 = await person("rb-businessmale01", "m2"); ppl.wk = await person("rb-worker", "wk");
// the rush into the tiny shop: ten more shoppers (clones of the same Rocketbox people, MIT)
const CROWD = await Promise.all([["rb-businessmale02"], ["rb-female01", 1], ["rb-worker"], ["rb-female04", 1], ["rb-boy01"], ["rb-businessmale01"], ["rb-female01", 1], ["rb-businessmale02"], ["rb-female04", 1], ["rb-worker"]].map(([d, f], i) => person(d, "c" + i, !!f)));
async function brandShirt(Pp) {
  const [base, mark, word] = await Promise.all([W.img("kit/models/rocketbox-male16/m019_body_color.jpg"), W.img("assets/mark_white.png"), W.img("kit/logo.svg")]); if (!base) return;
  const c = document.createElement("canvas"); c.width = c.height = 2048; const g = c.getContext("2d"); g.drawImage(base, 0, 0);
  const pw = 330, ph = 470, px = 862, py = 1075; g.drawImage(c, px, 210, pw, ph, px, py, pw, ph);
  g.globalAlpha = 0.93; if (mark) g.drawImage(mark, 1027 - 105, 1235 - 105, 210, 210); if (word) { const h = (300 * 290) / 2172; g.drawImage(word, 1027 - 150, 1420 - h / 2, 300, h); }
  g.globalCompositeOperation = "multiply"; g.globalAlpha = 0.35; g.drawImage(base, px, 210, pw, ph, px, py, pw, ph); g.globalCompositeOperation = "source-over"; g.globalAlpha = 1;
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.flipY = Pp.mats.body.map.flipY; if (window.THUMB) return; Pp.mats.body.map = t; Pp.mats.body.needsUpdate = true; }
const stand = (Pp, t, x, z, yaw, clip = "idle") => { Pp.root.visible = true; Pp.root.position.set(x, 0, z); Pp.root.rotation.set(0, yaw, 0); Pp.root.updateMatrixWorld(true); Pp.play([[Pp.cl[clip], t, 1]]); };
/** walk along a polyline at v m/s starting at t0 (stands at the ends) */
function walk(Pp, t, t0, pts, v = 1.3) { let s = Math.max(0, (t - t0) * v), i = 0; const L = (a, b) => a.distanceTo(b);
  while (i < pts.length - 2 && s > L(pts[i], pts[i + 1])) { s -= L(pts[i], pts[i + 1]); i++; }
  const a = pts[i], b = pts[i + 1], seg = L(a, b), k = Math.min(1, s / seg), p = a.clone().lerp(b, k), yaw = Math.atan2(b.x - a.x, b.z - a.z);
  const moving = t >= t0 && !(i === pts.length - 2 && k >= 1); stand(Pp, t, p.x, p.z, yaw, moving ? "walk" : "idle"); }

// ================= overlays =================
H.callouts({ pump: ["One pump", "#ffb12a"], tank: ["Fuel tank: 35 ft", "#3ddc84", "≈ 20,000 gallons of fuel"], bus: ["School bus: 40 ft", "#f5c518", "almost the same length"], stp: ["Pump in the tank", "#ff8a2a", "pushes fuel up"],
  meter: ["Meter", "#6fd3ff", "counts every gallon"], canopy: ["Canopy", "#ffffff", "one roof over all the pumps"], shop: ["Tiny shop", "#ff6b6b", "about 2,000 sq ft"], store: ["Travel center", "#ffd23a", "store ≈ 75,000 sq ft"],
  wash: ["Car wash", "#4fb3ff", "255 ft long · world record"], chg: ["Fast chargers", "#3ddc84"], hat: ["Cowboy hat", "#d9a066"], flag: ["Texas flag", "#bf0a30"], usf: ["US flag", "#3c6fd8"], pk: ["Pickup truck", "#9aa4b2"],
  storeA: ["The store", "#ffd23a", "≈ 75,000 sq ft"], fieldA: ["Football field", "#3ddc84", "57,600 sq ft"], bb: ["OrbiTransfer", "#3dff8c", "send any file, instantly"], bb1: ["OrbiTransfer", "#3dff8c", "send any file, instantly"], dust: ["Covered in dust", "#d9a066", "hours of Texas road"], clean: ["Clean again", "#4fb3ff", "after 255 ft of brushes"] });
const hudCss = "font:700 34px/1.1 M;color:#fff;background:rgba(12,14,18,0.74);border:1.5px solid rgba(255,255,255,0.2);border-radius:16px;padding:18px 26px;";
H.hudEl("fuel", `<div style="${hudCss}display:flex;align-items:center;gap:18px"><span style="font-size:26px;letter-spacing:.12em;color:#aab">FUEL</span><div style="width:300px;height:22px;border-radius:11px;background:#2a2f37;overflow:hidden"><div id="fuelbar" style="height:100%;width:50%;background:#ffb12a"></div></div><span id="fueltx">E</span></div>`, { left: "50%", top: "1520px", transform: "translateX(-50%)" });
H.hudEl("gal", `<div style="${hudCss}text-align:right"><div style="font-size:24px;letter-spacing:.12em;color:#9dff8a">PUMPED</div><div id="galtx" style="font-size:64px;color:#9dff8a">0.000 gal</div><div id="usdtx" style="font-size:40px">$0.00</div></div>`, { right: "70px", top: "1450px" });
H.hudEl("count", `<div style="${hudCss}text-align:center;padding:22px 40px"><div style="font-size:26px;letter-spacing:.14em;color:#ffd23a">PUMPS</div><div id="cnttx" style="font-size:120px;line-height:1">8</div></div>`, { left: "50%", top: "1420px", transform: "translateX(-50%)" });
H.hudEl("batt", `<div style="${hudCss}display:flex;align-items:center;gap:18px"><span style="font-size:26px;letter-spacing:.12em;color:#3ddc84">BATTERY</span><div style="width:280px;height:26px;border-radius:13px;background:#2a2f37;overflow:hidden"><div id="battbar" style="height:100%;width:10%;background:#3ddc84"></div></div><span id="batttx">10%</span></div>`, { left: "50%", top: "1520px", transform: "translateX(-50%)" });
H.hudEl("q", `<div style="font:900 150px/1 D;color:#fff;text-shadow:0 6px 24px rgba(0,0,0,.6)">?</div>`, {});
H.hudEl("ruler", `<div style="font:800 64px/1 D;color:#ffd23a;text-shadow:0 4px 18px rgba(0,0,0,.7)">255 FT</div>`, {});
H.hudEl("cred", `<div style="font:500 22px/1.4 M;color:rgba(255,255,255,.62);text-align:center;text-shadow:0 2px 8px rgba(0,0,0,.8)">3D models: Elbolilloduro, comrade1280, DanielZhabotinsky, LagzDesign, wolfgar74 (CC BY 4.0)<br>People: Microsoft Rocketbox (MIT) · Sky and ground: Poly Haven (CC0)</div>`, { left: "40px", right: "40px", top: "1800px" });
const $ = (id) => document.getElementById(id);
const scr = (p) => { const [x, y, z] = H.project(p); return [x, y, z]; };

// ================= camera: one continuous path (cubic Hermite through timed keys) =================
let KEYS = [];
function camAt(t) {
  let i = 0; while (i < KEYS.length - 2 && t > KEYS[i + 1][0]) i++;
  const k0 = KEYS[Math.max(0, i - 1)], k1 = KEYS[i], k2 = KEYS[i + 1], k3 = KEYS[Math.min(KEYS.length - 1, i + 2)];
  const u = clamp((t - k1[0]) / (k2[0] - k1[0] || 1)), d = k2[0] - k1[0];
  // monotone cubic (Fritsch–Carlson per axis): the camera never overshoots a key (no dips under the ground)
  const slope = (a, b, ta, tb) => (tb - ta > 1e-3 ? b.clone().sub(a).divideScalar(tb - ta) : V(0, 0, 0));
  const tang = (sa, sb) => V(...["x", "y", "z"].map((c) => (sa[c] * sb[c] <= 0 ? 0 : 2 / (1 / sa[c] + 1 / sb[c]))));
  const herm = (a0, a1, a2, a3) => { const s0 = slope(a0, a1, k0[0], k1[0]), s1 = slope(a1, a2, k1[0], k2[0]), s2 = slope(a2, a3, k2[0], k3[0]);
    const m1 = (k0 === k1 ? s1.clone() : tang(s0, s1)).multiplyScalar(d), m2 = (k3 === k2 ? s1.clone() : tang(s1, s2)).multiplyScalar(d);
    if (k1[4] === "hold") m1.set(0, 0, 0); if (k2[4] === "hold") m2.set(0, 0, 0);
    const u2 = u * u, u3 = u2 * u; return a1.clone().multiplyScalar(2 * u3 - 3 * u2 + 1).add(m1.multiplyScalar(u3 - 2 * u2 + u)).add(a2.clone().multiplyScalar(-2 * u3 + 3 * u2)).add(m2.multiplyScalar(u3 - u2)); };
  const p = herm(k0[1], k1[1], k2[1], k3[1]), tg = herm(k0[2], k1[2], k2[2], k3[2]); const fov = lerp(k1[3], k2[3], u * u * (3 - 2 * u));
  return { p, tg, fov };
}

// ================= timeline =================
const T = {};
function plan() {
  T.stuck = fr("hook", 0.72); T.FOL = end("hook") - 0.15; T.pump = at("one") + 0.2; T.hole = at("tank") - 0.3; T.flow = fr("meter", 0.12); T.line = at("line");
  T.canopy = fr("canopy", 0.18); T.shop = fr("shop", 0.15); T.store = fr("store", 0.2); T.more = at("more"); T.dust = at("dust"); T.wash = at("wash") - 0.3;
  T.ev = at("ev"); T.chg = fr("charge", 0.15); T.field = at("field"); T.tex = at("texas"); T.end = at("end");
  const k = (t, p, g, f = 40, m) => KEYS.push([t, p, g, f, m]);
  KEYS = [];
  // hook: chase the westbound car, low, then rise as it coasts onto the shoulder
  { const f = follow(T.FOL); k(T.FOL, f.p, f.tg, 40); }
  k(at("one") + 0.9, V(40, 18, 62), V(6, 0, 16), 40);
  // one pump: settle on the pump and the family's car
  k(at("one") + 2.4, V(14, 7.5, 34), V(1, 1.2, 14), 40);
  // tank: drop to the trench edge, look into the section
  k(at("tank") + 0.8, V(18, 15, 40), V(4, -0.8, 10), 46);
  k(end("tank"), V(12, 13, 38), V(3.5, -0.8, 10), 46);
  // meter: follow the fuel up the pipe into the pump, x-ray
  k(fr("meter", 0.5), V(3.4, 1.4, 19.5), V(0.3, 0.2, 14), 42);
  k(end("meter"), V(2.6, 1.9, 18.2), V(0, 1.1, 14), 38);
  // line: lift to see the queue back to the highway
  k(fr("line", 0.6), V(46, 34, 62), V(-6, 0, 18), 42);
  k(end("line") + 0.2, V(52, 42, 66), V(-8, 0, 12), 42);
  // canopy, shop
  k(fr("canopy", 0.7), V(38, 22, 44), V(-4, 3, 8), 40);
  k(fr("shop", 0.55), V(-24, 9, 46), V(-34, 1.0, 17), 40);   // face the shop door: the rush and the line out of it fill the frame
  // store: pull back and up so the travel center fills the frame behind
  k(fr("store", 0.75), V(40, 46, 60), V(0, 4, -60), 44);
  // back: the waiting comes back (aerial)
  k(end("back"), V(60, 70, 80), V(0, 0, -30), 44);
  // more: high aerial over the pump field
  k(fr("more", 0.2), V(96, 7, -19), V(0, 2, -24), 46);   // come down outside the canopy edge (the camera used to skim over the roof)
  k(fr("more", 0.45), V(64, 3.1, -20.5), V(0, 1.7, -24), 46);
  k(fr("more", 0.88), V(44, 3.3, -19.8), V(-12, 1.7, -25), 46);
  k(end("more") + 0.5, V(80, 16, 12), V(20, 0, -30), 44);
  // dust: down onto the highway, the wagon on the frontage road
  k(fr("dust", 0.8), V(150, 8, 18), V(126, 1, 6), 40);
  // wash: along the tunnel
  k(fr("wash", 0.5), V(130, 24, -132), V(112, 0, -76), 44);
  k(end("wash") + 0.2, V(128, 22, -138), V(112, 0, -84), 44);
  // ev, chargers
  k(fr("ev", 0.6), V(96, 12, 0), V(68, 1, -26), 42);
  k(end("charge") + 0.1, V(51, 5.5, -40), V(69, 1.0, -26), 40);
  // field: straight above the store
  k(fr("field", 0.35), V(2, 260, -110), V(0, 0, -128), 40);
  k(end("field") + 0.1, V(1, 245, -112), V(0, 0, -128), 40);
  // texas: down to the flag, hat and pickup
  k(fr("texas", 0.5), V(90, 28, -30), V(30, 10, -100), 42);
  k(end("texas") + 0.2, V(60, 26, -30), V(10, 12, -110), 44);
  // end: the long pull-back over the whole place, the billboard by the highway in the foreground
  k(end("end") - 0.4, V(-60, 150, 250), V(0, 0, -50), 44);
  k(window.DURATION, V(-66, 160, 262), V(0, 0, -50), 44, "hold");
}

// queue path: from the pump back along the driveway to the highway exit
const QPATH = [V(0, 0, 18.5), V(-10, 0, 22), V(-28, 0, 25), V(-40, 0, 27), V(-70, 0, 29.5), V(-130, 0, 30)];
function along(path, s) { let i = 0; while (i < path.length - 2 && s > path[i].distanceTo(path[i + 1])) { s -= path[i].distanceTo(path[i + 1]); i++; }
  const a = path[i], b = path[i + 1], k = clamp(s / a.distanceTo(b)); return { p: a.clone().lerp(b, k), yaw: Math.atan2(-(b.z - a.z), b.x - a.x) + PI }; }

H.frame("", async (t) => {
  if (!T.stuck) plan();
  // ---- defaults ----
  holeU.value = 0; trench.visible = false; busG.visible = false; beads.visible = false; meter.visible = false; disp.visible = false; field.visible = false; ruler.visible = false;
  pump0.traverse((m) => { if (m.isMesh) { m.material.transparent = false; m.material.opacity = 1; } });
  for (const Pp of [...Object.values(ppl), ...CROWD]) Pp.root.visible = false;
  hero.visible = famCar.visible = dirty.visible = evCar.visible = pickup.visible = false;
  // ---- the build-out, in story order ----
  const k1 = drop(pump0, t, T.pump, 0, 0.8); pad0.visible = t > T.pump - 0.1; priceSign.visible = t > T.pump + 0.4 && t < T.more; if (k1 > 0 && k1 < 0.05) ev("thud", t);
  tank.visible = t > T.hole - 0.2 && t < T.line; fuelPipe.visible = tank.visible;
  const kc = rise(can0, t, T.canopy, 1.2); P8.forEach((p, i) => { if (p !== pump0) drop(p, t, T.canopy + 0.5 + i * 0.12, 0, 0.6, 6); }); pad2.visible = t > T.canopy - 0.2;
  if (t > T.more) { can0.visible = false; P8.forEach((p) => (p.visible = false)); pump0.visible = false; pad0.visible = false; }
  shop.scale.set(1, 1, 1); rise(shop, t, T.shop, 1.0); shopPad.visible = t > T.shop - 0.2; if (t > T.store + 0.8) { const k = clamp((t - T.store - 0.8) / 0.6); shop.scale.setScalar(Math.max(0.001, 1 - k)); shop.visible = k < 1; shopPad.visible = shop.visible; }
  rise(store, t, T.store, 1.6); storeLot.visible = t > T.store - 0.3; lotDeco.visible = t > T.store + 0.8;
  bigCan.forEach((c, i) => rise(c, t, T.more + 0.2 + i * 0.25, 0.9));
  const nP = t < T.more ? 0 : t < fr("more", 0.42) ? 30 : t < fr("more", 0.66) ? 60 : 120; const t0P = t < fr("more", 0.42) ? T.more + 0.3 : t < fr("more", 0.66) ? fr("more", 0.42) : fr("more", 0.66);
  showPumps(nP, t0P, t); if (nP === 0) for (const im of pumpI) im.count = 0;
  rise(wash, t, T.wash, 1.4); washPad.visible = t > T.wash - 0.2;
  chargers.forEach((c, i) => drop(c, t, T.chg + i * 0.1, 0, 0.6, 8));
  { const k = clamp((t - T.tex - 0.2) / 1.6); flag.visible = k > 0; flag.scale.y = Math.max(0.001, out(k)); flag.userData.uT.value = t; usFlag.visible = k > 0; usFlag.scale.y = Math.max(0.001, out(k)); usFlag.userData.uT.value = t + 0.7; }
  drop(hat, t, fr("texas", 0.45), 9.2, 1.0, 40);
  // ---- moving things ----
  // highway traffic (both ways), from the opening on
  for (let i = 0; i < 10; i++) { const dir = i % 2 ? 1 : -1, sp = 31 + (i % 3) * 2.5, x = (((i * 397 + t * sp * dir) % 1400) + 1400) % 1400 - 700; const z = dir > 0 ? 55.6 + (i % 4 < 2 ? 0 : 3.7) : 36.3 - (i % 4 < 2 ? 0 : 3.7);
    if (t < T.stuck && Math.abs(x - heroX(t)) < 60 && dir < 0) continue; fleetCar(TYPES[(i * 3) % TYPES.length], x, z, dir > 0 ? 0 : PI); }
  // the hero car runs dry: 31 m/s, then coasts onto the shoulder and stops at x = 46
  hero.visible = t < T.line; hero.position.set(heroX(t), 0, heroZ(t)); hero.rotation.y = PI;
  // the family's car arrives at the new pump and fills up
  if (t > T.pump + 0.6 && t < T.more) { const k = ease(clamp((t - T.pump - 0.6) / 2.6)); const a = along(QPATH, (1 - k) * 60); famCar.visible = true; famCar.position.copy(a.p); famCar.rotation.y = a.yaw; }
  if (t > T.pump + 0.7 && t < T.more) { stand(ppl.dad, t, 1.6, 7.6, -0.1); }   // the man who planted the pump stands behind it (OrbiTransfer T-shirt)
  // queues: cars waiting back to the road during "line" and again during "back"
  const queue = (n, s0, creep) => { for (let i = 0; i < n; i++) { const a = along(QPATH, s0 + i * 6.6 + creep); fleetCar(TYPES[(i * 7 + 2) % TYPES.length], a.p.x, a.p.z, a.yaw); } };
  if (t > fr("line", 0.15) && t < T.canopy + 1.5) queue(Math.min(14, Math.floor((t - fr("line", 0.15)) * 6)), 7.5, -((t * 0.6) % 6.6));
  if (t > at("back") && t < T.more + 1) { const n = Math.min(26, Math.floor((t - at("back")) * 9)); for (let i = 0; i < n; i++) { const a = along([V(30, 0, 18), V(0, 0, 20), V(-40, 0, 27), V(-130, 0, 30), V(-400, 0, 30)], i * 6.4); fleetCar(TYPES[(i * 5 + 1) % TYPES.length], a.p.x, a.p.z, a.yaw); } }
  // at the pumps: 8 then the big field, parked cars round the store
  if (t > T.canopy + 2 && t < T.more) P8.forEach((p, i) => { if (i % 3 !== 1 && p !== pump0) fleetCar(TYPES[(i * 3 + 1) % TYPES.length], p.x + 0, p.z + 2.6, i % 2 ? 0 : PI); });
  if (t > fr("more", 0.7)) pumpPos.slice(0, 120).forEach((p, i) => { if ((i * 37) % 10 < 6) fleetCar(TYPES[(i * 7) % TYPES.length], p.x + 0.4, p.z + 2.8 * (i % 2 ? 1 : -1), i % 2 ? 0 : PI); });
  if (t > T.store + 1.5) for (let r = 0; r < 4; r++) for (let i = 0; i < 37; i++) { if ((i * 13 + r * 7) % 10 < (t > T.more ? 7 : 3)) fleetCar(TYPES[(i + r * 3) % TYPES.length], -110 + i * 5.6, -84 - r * 6.5 + (r > 1 ? -3 : 0), r % 2 ? PI / 2 : -PI / 2); }
  // dust → wash: the wagon drives in filthy, crawls through the tunnel and comes out clean
  dirtU.value = 0;
  if (t > T.dust - 0.5 && t < T.ev) { dirty.visible = true; const ent = V(WASH.x, 0, WASH.z + 42), ex = V(WASH.x, 0, WASH.z - 48);
    const WP = [V(240, 0, 32.65), V(150, 0, 32.65), V(126, 0, 27.5), V(114, 0, 14), ent], WL = WP.reduce((s, p, i) => s + (i ? p.distanceTo(WP[i - 1]) : 0), 0);
    if (t < T.wash + 0.8) { const k = clamp((t - T.dust + 0.5) / (T.wash + 0.8 - T.dust + 0.5)); const a = along(WP, WL * (1 - (1 - k) * (1 - k))); dirty.userData.d = WL * (1 - (1 - k) * (1 - k)); dirty.position.copy(a.p); dirty.rotation.y = a.yaw - PI; dirtU.value = 1; }
    else { const k = clamp((t - T.wash - 0.8) / (end("wash") - T.wash - 1.6)); dirty.position.set(WASH.x, 0, lerp(ent.z, ex.z, ease(k))); dirty.userData.d = WL + (ent.z - dirty.position.z); dirty.rotation.y = PI / 2; dirtU.value = 1 - clamp((WASH.z + 30 - dirty.position.z) / 60); } dirty.updateMatrixWorld(); dirtInv.value.copy(dirty.matrixWorld).invert(); }
  for (const b of wash.userData.brushes) b.rotation.y = t * 9;
  // wheels roll with the distance each car has driven
  P.spin(hero, 262 - heroX(t)); P.spin(famCar, 60 * ease(clamp((t - T.pump - 0.6) / 2.6))); P.spin(dirty, dirty.userData.d || 0);
  for (const j of DET.jacks) { const a = Math.sin(t * 1.3 + j.ph) * 0.32; j.beam.rotation.z = a; j.crank.rotation.z = t * 1.3 + j.ph; }
  // EV arrives, finds no plug, then charges
  if (t > T.ev - 0.6) { evCar.visible = true; const slot = V(EVX - 4.4, 0, EVZ(3)); const k = ease(clamp((t - T.ev + 0.6) / 2.6)); evCar.position.set(slot.x, 0, lerp(24, slot.z, k)); evCar.rotation.y = PI / 2; }
  // the charging cable: charger → the car's port, a sagging curve
  cable.visible = false;
  if (t > T.chg + 0.9) { const a = V(EVX - 0.35, 1.05, EVZ(3)), b = evCar.position.clone().add(V(0.95, 0.78, 1.25)), k = out(clamp((t - T.chg - 0.9) / 0.5));
    const e = a.clone().lerp(b, k), m = a.clone().lerp(e, 0.5).add(V(0, -0.55 * k, 0)); cable.geometry.dispose(); cable.geometry = new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(a, m, e), 24, 0.025, 8); cable.visible = true; }
  // pickup rolls up to the store front
  if (t > fr("texas", 0.6)) { pickup.visible = true; const k = ease(clamp((t - fr("texas", 0.6)) / 1.8)); pickup.position.set(lerp(72, 28, k), 0, -91); pickup.rotation.y = PI; }
  P.spin(evCar, 24 - evCar.position.z); P.spin(pickup, 72 - pickup.position.x);
  // shoppers: the tiny shop is packed
  // everyone rushes for the one door at once: a crowd converges, a line spills out of the door, the shop is full inside
  if (t > T.shop - 0.3 && t < T.store + 0.8) { const door = V(-33.3, 0, 14.2), all = [ppl.mom, ppl.kid, ppl.f2, ppl.m2, ppl.wk, ...CROWD];
    all.forEach((Pp, i) => { if (i >= 11) { const q = [[-38.5, 11.2, 2.6], [-36.2, 9.6, -2.4], [-30.5, 11.4, 2.9], [-29.4, 8.8, -0.6]][i - 11]; stand(Pp, t + i, q[0], q[1], q[2], i % 2 ? "look" : "idle"); return; }   // inside, seen through the glass
      const slot = i < 7 ? V(door.x + (i % 2 ? 0.32 : -0.32), 0, door.z + 0.7 + i * 0.78) : V(door.x + 0.9 + (i - 6) * 0.78, 0, door.z + 0.7 + 6 * 0.78 + 0.4);   // the line out of the door
      const a = -0.9 + (i * 0.61) % 1.8, r = 5 + (i * 7) % 4, start = V(door.x + Math.sin(a) * r, 0, door.z + 3 + Math.cos(a) * r);
      walk(Pp, t, T.shop - 1.6 + (i % 6) * 0.2, [start, slot.clone().add(V(0, 0, 1.2)), slot], 2.0); }); }
  // ---- the fuel story: section + flow + meter ----
  let gal = 0;
  if (t > T.hole - 0.4 && t < T.line) { holeU.value = 1; trench.visible = true; }
  if (t > at("tank") + 1.4 && t < end("tank") + 0.3) { busG.visible = true; const k = win(t, at("tank") + 1.4, end("tank") + 0.3, 0.5, 0.4); ghostBus.forEach((m) => { m.opacity = k; m.transparent = k < 0.99; m.depthWrite = k > 0.5; }); }
  { const k = win(t, at("tank") + 2.0, end("tank") + 0.3, 0.6, 0.4); dimTank.visible = dimBus.visible = k > 0; dimTank.material.opacity = dimBus.material.opacity = k; dimTank.scale.x = dimBus.scale.x = Math.max(0.001, out(clamp((t - at("tank") - 2.0) / 0.8))); }
  if (t > T.flow - 0.2 && t < T.line) { beads.visible = true; meter.visible = true; disp.visible = true;
    const L = fuelPipe.curve.getLength(); for (let i = 0; i < 60; i++) { const s = ((i / 60 + (t - T.flow) * 0.35) % 1 + 1) % 1; const p = fuelPipe.curve.getPointAt(s); _o.position.copy(p); _o.scale.setScalar(t > T.flow ? 1 : 0.001); _o.updateMatrix(); beads.setMatrixAt(i, _o.matrix); } beads.instanceMatrix.needsUpdate = true; void L;
    meter.userData.gear.rotation.z = Math.max(0, t - T.flow) * 8; gal = Math.max(0, t - T.flow) * 0.17 * 6;   // shown sped up 6× (a pump gives ≈ 10 gal/min)
    pump0.traverse((m) => { if (m.isMesh) { m.material.transparent = true; m.material.opacity = 1 - 0.72 * win(t, fr("meter", 0.25), end("meter"), 0.5, 0.3); } }); }
  { const xr = win(t, at("meter") - 0.2, fr("meter", 0.5), 0.5, 0.5); tankShell.forEach((m) => { m.material.opacity = 1 - 0.7 * xr; m.material.depthWrite = xr < 0.05; }); }
  drawDisp(gal);
  // ---- camera (before the overlays, so labels sit on this frame's picture) + sun and shadows following its target ----
  let c = t < T.FOL ? follow(t) : camAt(t);
  // the dusty wagon: the camera rides along with it from the highway to the wash entrance
  { const w = win(t, T.dust - 0.6, fr("wash", 0.25), 0.9, 1.0); if (w > 0) { const q = dirty.position, sm = w * w * (3 - 2 * w); c = { fov: c.fov, p: c.p.clone().lerp(V(q.x + 9, 3.6, q.z + 11), sm), tg: c.tg.clone().lerp(V(q.x - 2, 1.0, q.z - 3), sm) }; } }
  H.look(c.p, c.tg, c.fov || 40);
  { const f = c.tg.clone().sub(c.p).setY(0).normalize(); const [, hy] = scr(c.p.clone().addScaledVector(f, 3000)); W.heat.uniforms.uHz.value = 1 - hy / H.HH; W.heat.uniforms.uT.value = t; W.heat.uniforms.uAmt.value = clamp(1.2 - c.p.y / 70); }
  // dust: a plume of fine Texas dust kicked up behind the dusty wagon while it drives on the highway
  plume.visible = false;   // owner 2026-12-13: no dust plume, no glow effects
  if (false) { plume.visible = true; const fw = V(Math.cos(dirty.rotation.y), 0, -Math.sin(dirty.rotation.y)), sd = V(fw.z, 0, -fw.x), pp = plume.geometry.attributes.position, pa = plume.geometry.attributes.a, ps = plume.geometry.attributes.s;
    for (let i = 0; i < NPL; i++) { const age = ((i / NPL + t * 0.9) % 1), r = Math.sin(i * 12.9898) * 0.5; const q = dirty.position.clone().addScaledVector(fw, -2.4 - age * 9).addScaledVector(sd, r * (1 + age * 3)); q.y = 0.3 + age * 2.2 + Math.abs(Math.sin(i * 3.1)) * 0.4;
      pp.setXYZ(i, q.x, q.y, q.z); pa.setX(i, 0.2 * (1 - age) * Math.min(1, age * 6) * clamp((T.wash + 0.6 - t) / 1.2) * clamp((q.distanceTo(H.cam.position) - 4) / 6)); ps.setX(i, 1.5 + age * 5); }
    pp.needsUpdate = pa.needsUpdate = ps.needsUpdate = true; }
  W.sunAt(c.tg.clone().setY(0), clamp(c.p.distanceTo(c.tg) * 0.9, 14, 260));
  // thumbnail stills (thumb.html?v): clean frame, own camera, no overlays and no brand prints (FILM_PROMPT §6)
  if (window.THUMB) { const q = window.THUMB; if (q.dad) stand(ppl.dad, t, ...q.dad); dimTank.visible = dimBus.visible = false; H.look(V(...q.p), V(...q.tg), q.fov || 40); W.sunAt(V(...q.tg).setY(0), q.r || 40); bb.visible = bb1.visible = false; flushFleet(); return; }
  // ---- HUD + callouts ----
  const fuel = clamp(1 - t / T.stuck) * 0.22; $("fuelbar").style.width = (fuel / 0.22) * 22 + "%"; $("fueltx").textContent = fuel < 0.005 ? "EMPTY" : "LOW";
  H.hudShow("fuel", win(t, 0.4, T.stuck + 1.2));
  $("galtx").textContent = gal.toFixed(3) + " gal"; $("usdtx").textContent = "$" + (gal * PRICE).toFixed(2); H.hudShow("gal", win(t, T.flow, end("meter") + 0.2));
  { const shown = t < T.more ? 8 : nP; $("cnttx").textContent = String(Math.min(shown, nP ? countUp(t, t0P, nP) : 8)); H.hudShow("count", win(t, T.more - 0.2, end("more") + 0.3)); }
  H.callout("pump", t, T.pump + 0.6, end("one"), PUMP0.clone().add(V(0, 2.4, 0)), 300, 720);
  H.callout("tank", t, at("tank") + 0.6, end("tank") + 0.4, TANK.clone().add(V(2, 1.0, 0.6)), 760, 520);
  H.callout("bus", t, at("tank") + 2.0, end("tank") + 0.4, V(TANK.x + 4, 3.6, 5.2), 780, 300);
  H.callout("stp", t, fr("meter", 0.05), fr("meter", 0.5), V(TANK.x - 3.2, TANK.y - 1.0, TANK.z), 300, 1180);
  H.callout("meter", t, fr("meter", 0.5), end("meter") + 0.2, V(PUMP0.x, 0.7, PUMP0.z), 290, 640);
  H.callout("canopy", t, T.canopy + 1.0, end("canopy") + 0.2, V(0, 6.2, 10.5), 540, 520);
  H.callout("shop", t, T.shop + 0.8, end("shop") + 0.2, V(-34, 4.2, 6), 330, 540);
  H.callout("store", t, T.store + 1.4, end("store") + 0.3, V(0, 12, -100), 540, 470);
  H.callout("wash", t, fr("wash", 0.3), end("wash") + 0.2, V(WASH.x, 5.2, WASH.z + 20), 330, 520);
  H.callout("chg", t, T.chg + 1.0, end("charge") + 0.2, V(EVX, 2.0, EVZ(2)), 760, 560);
  H.callout("storeA", t, fr("field", 0.5), end("field") + 0.3, V(-50, 9, -150), 290, 420);
  H.callout("fieldA", t, fr("field", 0.6), end("field") + 0.3, V(30, 9.5, -128), 790, 1180);
  H.callout("dust", t, at("dust") + 0.4, end("dust") + 0.2, dirty.position.clone().add(V(0, 1.5, 0)), 300, 560);
  H.callout("clean", t, end("wash") - 1.0, end("wash") + 0.3, dirty.position.clone().add(V(0, 1.6, 0)), 760, 700);
  H.callout("flag", t, fr("texas", 0.2), end("texas") + 0.2, V(44, 30, -96), 800, 520);
  H.callout("usf", t, fr("texas", 0.3), end("texas") + 0.2, V(30, 36, -96), 300, 380);
  H.callout("hat", t, fr("texas", 0.5), end("texas") + 0.2, V(0, 18, -128), 300, 560);
  H.callout("pk", t, fr("texas", 0.75), end("texas") + 0.2, V(pickup.position.x, 2.2, -91), 760, 1180);
  H.callout("bb1", t, fr("hook", 0.5), T.stuck + 0.6, V(142, 13, 12), 300, 560);
  H.callout("bb", t, end("texas") + 0.6, window.DURATION - 1.5, V(-60, 11, 22), 300, 1240);
  // ruler: the tunnel's length, measured on the model (77.7 m → 255 ft)
  if (t > fr("wash", 0.35) && t < end("wash") + 0.3) { ruler.visible = true; ruler.scale.z = Math.max(0.001, out(clamp((t - fr("wash", 0.35)) / 0.8))); const [x, y] = scr(V(WASH.x - 6, 8, WASH.z)); H.hudShow("ruler", win(t, fr("wash", 0.45), end("wash") + 0.3), { left: x - 110 + "px", top: y - 40 + "px" }); }
  // the EV's question
  if (t > T.ev + 1.5 && t < T.chg + 0.4) { const [x, y] = scr(evCar.position.clone().add(V(0, 3, 0))); H.hudShow("q", win(t, T.ev + 1.5, T.chg + 0.4), { left: x - 40 + "px", top: y - 150 + "px" }); }
  { const b = clamp((t - T.chg - 1.2) / 3.5); $("battbar").style.width = (10 + 70 * b) + "%"; $("batttx").textContent = Math.round(10 + 70 * b) + "%"; H.hudShow("batt", win(t, T.chg + 1.0, end("charge") + 0.2)); }
  // football field over the roof: area from the same numbers as the labels
  if (t > T.field) { field.visible = true; field.material.opacity = 0.88 * win(t, T.field + 0.3, end("field") + 0.4, 0.6, 0.5); }
  H.hudShow("cred", win(t, window.DURATION - 4.2, window.DURATION + 1, 0.6, 0.1));
  flushFleet();
});
function heroX(t) { const tb = T.stuck - 1.6; if (t < tb) return 262 - 31 * t; const v0 = 31, d = 1.6, u = clamp((t - tb) / d); return 262 - 31 * tb - v0 * d * (u - u * u / 2); }
function follow(t) { const x = heroX(t), z = heroZ(t), k = clamp((t - T.stuck + 1.6) / 2.0); return { p: V(x + lerp(15, 13, k), lerp(3.0, 6, k), z + lerp(4.5, 9, k)), tg: V(x - lerp(20, 1.5, k), 0.9, z - 0.5), fov: 40 }; }
function heroZ(t) { const tb = T.stuck - 1.6; const u = clamp((t - tb) / 1.6); return lerp(32.65, 29.0, u * u * (3 - 2 * u)); }
function countUp(t, t0, n) { const prev = n === 30 ? 8 : n === 60 ? 30 : 60; return Math.round(lerp(prev, n, clamp((t - t0) / 0.7))); }
W.skyEnvAll(); H.grade.uniforms.uGrain.value = 0.012; H.grade.uniforms.uCA.value = 0.0006; H.bloom.enabled = false;
await H.ready();
