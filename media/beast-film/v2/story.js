// THE PRESIDENT'S CAR (v2, realistic): how a normal car turns into the Beast, one attack at a time.
// Real licensed models on a real London street (Poly Haven HDRI, CC0): "Presidential State Car" (CAPTAAINRO, CC BY),
// "Modern Sedan" (Chazbc, CC BY), "Airbus A320 Airliner" (Kyaie, CC BY), "Truck Chassis" (Gerhald, CC BY),
// Microsoft Rocketbox people + mocap (MIT). Simple engineering parts (glass layers, armour plates, run-flat ring, floor plate,
// oxygen tanks, launcher tubes) are built here. Every event time is a formula of the voice timing (EV) and the sound script
// reads the same numbers (window.EVENTS → events.json).
import { THREE, H } from "./kit/hd.js";
import { scene, sky, ground, asphalt, setSun, MODELS, setPanoYaw, finish, MAT, sectionable, cutAt, noCut, rig, wheelSet, bodyDrop, xray, ghost } from "./world.js";
import { person, base, rot, lookAt, handTo, curl } from "./cast.js";
import { HTEXP } from "./kit/humans.js";
const { V, clamp, lerp, smooth, ease, out, prog, win, at, end, fr, callout, title, hudEl, hudShow, flash } = H;
const PI = Math.PI;
const hash = (i, k = 0) => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); };
const sm = (t, a, b) => smooth(prog(t, a, b));
for (const m of Object.values(MAT)) H.studio(m);
MAT.rubber.userData.secColor = 0x2c2d30; MAT.alloy.userData.secColor = 0xd0d5db; MAT.plastic.userData.secColor = 0x3a3d42;

// ======================================================================================================== cast & cars
const sedan = rig(finish(await MODELS.car("kit/models/beast/sedan.glb", 4.6, 0), "sedan"), { yScale: 0.84 }); scene.add(sedan); sectionable(sedan, 0x8a95a3);
const WH = ["wheel_fl", "wheel_fr", "wheel_bl", "wheel_br"];
async function mkBeast() { const b = rig(finish(await MODELS.car("kit/models/beast/state-car.glb", 5.6, PI / 2), "beast"), { wheels: WH, yScale: 1.2, doors: { Door_Front_Left: -1 } }); scene.add(b); sectionable(b, 0xb8bec6); return b; }
const beast = await mkBeast(), twin = await mkBeast();
const jet = finish(await MODELS.car("kit/models/beast/jet.glb", 37.6, 0), "jet"); scene.add(jet);
const chassis = finish(await MODELS.car("kit/models/beast/chassis.glb", 5.0, 1.5 * PI), "chassis"); scene.add(chassis);
const VIP = await person("rb-businessmale01", "vip"); VIP.cl.sit = await VIP.clip("rocketbox/m_sit_chair_breathe_01");
const AGENT = await person("rb-businessmale02", "agent");
const PED1 = await person("rocketbox-male16", "ped1"), PED2 = await person("rb-worker", "ped2");
const PEOPLE = [VIP, AGENT, PED1, PED2];
const BW = beast.userData.size, SW = sedan.userData.size;   // beast ≈ 5.6 × 1.76 × 2.0 m, sedan ≈ 4.6 × 1.5 × 1.9 m
console.log("sizes", JSON.stringify(BW), JSON.stringify(SW), JSON.stringify(chassis.userData.size), JSON.stringify(jet.userData.size));

// ======================================================================================================== props
const glassM = new THREE.MeshPhysicalMaterial({ color: 0x9fd8cc, metalness: 0, roughness: 0.04, transparent: true, opacity: 0.32, clearcoat: 1, depthWrite: false, side: THREE.DoubleSide });
const polyM = new THREE.MeshPhysicalMaterial({ color: 0xe9f2ff, metalness: 0, roughness: 0.25, transparent: true, opacity: 0.5, depthWrite: false, side: THREE.DoubleSide });
const secGlassM = new THREE.MeshPhysicalMaterial({ color: 0x86d3c4, roughness: 0.12, metalness: 0, clearcoat: 1 }), secPolyM = new THREE.MeshPhysicalMaterial({ color: 0xf2f5fa, roughness: 0.3 });
secGlassM.userData.secColor = 0x5fb8a8; secPolyM.userData.secColor = 0xdfe6ee;
const steelM = new THREE.MeshPhysicalMaterial({ color: 0x6d737b, metalness: 1, roughness: 0.38 });
const titanM = new THREE.MeshPhysicalMaterial({ color: 0x8a95a8, metalness: 1, roughness: 0.3 });
const ceramM = new THREE.MeshPhysicalMaterial({ color: 0xe7e1d3, metalness: 0, roughness: 0.6 });
const copperM = new THREE.MeshPhysicalMaterial({ color: 0xc27a45, metalness: 1, roughness: 0.25 });
const darkM = new THREE.MeshStandardMaterial({ color: 0x1d1f22, roughness: 0.7 });
for (const m of [secGlassM, secPolyM, glassM, polyM, steelM, titanM, ceramM, copperM, darkM]) H.studio(m);
steelM.userData.secColor = 0xa3abb5; titanM.userData.secColor = 0x93a3bd; ceramM.userData.secColor = 0xe7e1d3; darkM.userData.secColor = 0x3a3d42; copperM.userData.secColor = 0xc27a45;
const _sg = new THREE.Group(); _sg.add(new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.1), secGlassM), new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.1), secPolyM), new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.1), steelM), new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.1), titanM), new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.1), ceramM), new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.1), darkM)); sectionable(_sg);
const box = (w, h, d, m, parent = scene) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.castShadow = o.receiveShadow = true; parent.add(o); return o; };
// bullet: 9 mm-style round nose (lathe), with a soft air wake behind it in slow motion
function mkBullet() {
  const pts = []; for (let i = 0; i <= 14; i++) { const a = i / 14; pts.push(new THREE.Vector2(0.0045 * Math.cos(a * PI / 2) ** 0.6, 0.009 + 0.0075 * Math.sin(a * PI / 2))); } pts.unshift(new THREE.Vector2(0.0045, 0)); pts.unshift(new THREE.Vector2(0.0001, 0));
  const g = new THREE.Group(); const m = new THREE.Mesh(new THREE.LatheGeometry(pts, 24), copperM); m.rotation.x = PI / 2; g.add(m);   // nose along +z
  const wake = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.0005, 0.35, 12, 1, true), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.12, depthWrite: false }));
  wake.rotation.x = PI / 2; wake.position.z = -0.18; g.add(wake); g.userData = { m, wake }; g.visible = false; scene.add(g); return g;
}
const BUL = [mkBullet(), mkBullet(), mkBullet()];
/** bullet along a path: from → to, k 0..1 (k may go past 1 for overshoot along the same line) */
function shoot(b, from, to, k, { flat = 0 } = {}) { b.visible = true; b.position.copy(from).lerp(to, k); b.lookAt(to.clone().add(to.clone().sub(from))); b.userData.m.scale.set(1 + flat * 1.6, 1 + flat * 1.6, 1 - flat * 0.7); b.userData.wake.visible = flat === 0; }
// crack star (canvas): radial cracks + broken rings
const crackTex = H.canvasTex(512, 512, (g, w) => { g.clearRect(0, 0, w, w); g.translate(w / 2, w / 2); g.strokeStyle = "rgba(255,255,255,0.95)"; g.lineCap = "round";
  for (let i = 0; i < 26; i++) { let a = (i / 26) * PI * 2 + hash(i) * 0.2, r = 6; g.lineWidth = 2.2 - hash(i, 2) * 1.2; g.beginPath(); g.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    while (r < 240 * (0.55 + hash(i, 3) * 0.45)) { r += 14 + hash(i, r) * 16; a += (hash(i, r * 2) - 0.5) * 0.18; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.stroke(); }
  for (let k = 0; k < 5; k++) { const R = 26 + k * 34 + hash(k) * 10; g.lineWidth = 1.3; for (let i = 0; i < 26; i++) { if (hash(i, k + 9) < 0.35) continue; const a0 = (i / 26) * PI * 2, a1 = ((i + 1) / 26) * PI * 2; g.beginPath(); g.moveTo(Math.cos(a0) * R, Math.sin(a0) * R); g.lineTo(Math.cos(a1) * (R + 6), Math.sin(a1) * (R + 6)); g.stroke(); } }
  const rg = g.createRadialGradient(0, 0, 0, 0, 0, 26); rg.addColorStop(0, "rgba(255,255,255,0.95)"); rg.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = rg; g.beginPath(); g.arc(0, 0, 26, 0, PI * 2); g.fill(); });
const crackM = new THREE.MeshBasicMaterial({ map: crackTex, transparent: true, depthWrite: false, opacity: 0.9 });
const mkCrack = () => { const c = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), crackM); c.visible = false; scene.add(c); return c; };
const CRK = [mkCrack(), mkCrack(), mkCrack(), mkCrack(), mkCrack(), mkCrack()];
const holeTex = H.canvasTex(128, 128, (g, w) => { const rg = g.createRadialGradient(64, 64, 4, 64, 64, 62); rg.addColorStop(0, "rgba(5,5,6,1)"); rg.addColorStop(0.28, "rgba(10,10,12,1)"); rg.addColorStop(0.36, "rgba(190,195,200,0.95)"); rg.addColorStop(0.55, "rgba(60,60,64,0.5)"); rg.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = rg; g.fillRect(0, 0, w, w); });
const holeM = new THREE.MeshBasicMaterial({ map: holeTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 });
const HOLES = Array.from({ length: 6 }, () => { const h = new THREE.Mesh(new THREE.PlaneGeometry(0.05, 0.05), holeM); h.visible = false; scene.add(h); return h; });
// shards / sparks / debris: one instanced mesh of small triangles, positions are a pure function of time
const shardGeo = new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute([0, 0, 0, 0.012, 0.004, 0, 0.004, 0.014, 0.002], 3)); shardGeo.computeVertexNormals();
const SH = new THREE.InstancedMesh(shardGeo, new THREE.MeshPhysicalMaterial({ color: 0xd8f0ea, roughness: 0.05, metalness: 0.2, side: THREE.DoubleSide, transparent: true, opacity: 0.85 }), 400); SH.count = 0; SH.frustumCulled = false; scene.add(SH);
const _m4 = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = V(1, 1, 1);
let shN = 0; const shReset = () => { shN = 0; SH.count = 0; };
/** burst of n bits from p at time t0 (now t): dir = mean velocity, spread, gravity, size */
function burst(t, t0, p, dir, n, { spread = 1.2, g = 9.8, size = 1, seed = 1, life = 1.5, floor = 0 } = {}) {
  const dt = t - t0; if (dt < 0 || dt > life) return;
  for (let i = 0; i < n && shN < 400; i++) { const v = dir.clone().add(V(hash(i, seed) - 0.5, hash(i, seed + 1) - 0.5, hash(i, seed + 2) - 0.5).multiplyScalar(spread * 2)).multiplyScalar(0.6 + hash(i, seed + 3) * 0.8);
    const q = p.clone().addScaledVector(v, dt); q.y -= 0.5 * g * dt * dt; if (q.y < floor) q.y = floor + 0.002;
    _e.set(dt * 9 * hash(i, 4) + i, dt * 7 * hash(i, 5), i); _q.setFromEuler(_e); _s.setScalar(size * (0.5 + hash(i, seed + 6)));
    SH.setMatrixAt(shN++, _m4.compose(q, _q, _s)); }
  SH.count = shN; SH.instanceMatrix.needsUpdate = true;
}
// soft puffs (smoke, gas, fire): pooled sprites
const puffTex = H.canvasTex(128, 128, (g, w) => { const rg = g.createRadialGradient(64, 64, 2, 64, 64, 62); rg.addColorStop(0, "rgba(255,255,255,0.9)"); rg.addColorStop(0.5, "rgba(255,255,255,0.35)"); rg.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = rg; g.fillRect(0, 0, w, w); });
const PUFF = Array.from({ length: 180 }, () => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffTex, transparent: true, depthWrite: false, color: 0xffffff, opacity: 0 })); s.visible = false; scene.add(s); return s; });
let pN = 0; const pReset = () => { for (let i = 0; i < pN; i++) PUFF[i].visible = false; pN = 0; };
function puff(pos, size, color, op, additive = false) { if (pN >= PUFF.length) return; const s = PUFF[pN++]; s.visible = true; s.position.copy(pos); s.scale.setScalar(size); s.material.color.setHex(color); s.material.opacity = op; s.material.blending = additive ? THREE.AdditiveBlending : THREE.NormalBlending; s.material.rotation = pN * 1.7; }
const FIRE = new THREE.PointLight(0xff8a3a, 0, 14, 1.6); scene.add(FIRE);

// window pane that rolls up (sedan driver window) + the thick bullet-proof stack built on it
const SILL = new THREE.Plane(V(0, 1, 0), -0.98);
const paneM = new THREE.MeshPhysicalMaterial({ color: 0x1c2a30, metalness: 0.1, roughness: 0.03, transparent: true, opacity: 0.35, clearcoat: 1, depthWrite: false, clippingPlanes: [SILL] }); H.studio(paneM);
const WIN = { c: V(-0.05, 1.2, -0.84), w: 0.78, h: 0.36 };   // sedan front-left window (calibrated on stills)
const pane = box(WIN.w, WIN.h, 0.005, paneM); pane.castShadow = false;
const STACK = []; { const T = [0.013, 0.006, 0.013, 0.006, 0.013, 0.006, 0.013, 0.006, 0.013, 0.006, 0.013, 0.006, 0.019]; let z = 0;
  for (let i = 0; i < T.length; i++) { const m = box(WIN.w, WIN.h, T[i], i % 2 ? polyM : glassM); m.castShadow = false; m.userData = { z: z + T[i] / 2, d: T[i], glass: i % 2 === 0 }; z += T[i]; STACK.push(m); } }
const STACKD = STACK.reduce((s, m) => s + m.userData.d, 0);   // 0.127 m = 5 in

// door section inserts (sedan: skin + air + inner panel; beast: + steel / titanium / ceramic)
const SEC = new THREE.Group(); scene.add(SEC);
const secSkin = box(1.05, 0.02, 0.004, steelM, SEC), secInner = box(1.05, 0.02, 0.004, darkM, SEC);
const armour = [box(1.0, 0.02, 0.05, steelM, SEC), box(1.0, 0.02, 0.04, titanM, SEC), box(1.0, 0.02, 0.07, ceramM, SEC)];
const airM = new THREE.MeshBasicMaterial({ color: 0x7fc4ff, transparent: true, opacity: 0.18, depthWrite: false }); const air = box(1.05, 0.015, 0.11, airM, SEC);
// beast door: thick armour block on the open door's edge
const doorSlab = box(0.95, 0.5, 0.2, steelM); doorSlab.visible = false;
// run-flat ring (inside the front-left tyre)
const ringGeo = new THREE.LatheGeometry([new THREE.Vector2(0.20, -0.08), new THREE.Vector2(0.30, -0.08), new THREE.Vector2(0.30, 0.08), new THREE.Vector2(0.20, 0.08), new THREE.Vector2(0.20, -0.08)], 64); ringGeo.rotateX(PI / 2);
const ring = new THREE.Mesh(ringGeo, steelM); ring.castShadow = true; sectionable(ring, 0x9aa3ad);
// bomb on the road: a plain dark case with a blinking light
const bomb = new THREE.Group(); { const b = box(0.34, 0.14, 0.22, darkM, bomb); b.position.y = 0.07; const l = new THREE.Mesh(new THREE.SphereGeometry(0.012, 12, 8), H.glow(0xff2a1a, 4)); l.position.set(0.1, 0.145, 0.05); bomb.add(l); bomb.userData.led = l; } scene.add(bomb);
// floor plate (under the beast)
const plate = box(4.3, 0.05, 1.75, steelM); plate.visible = false; const bolts = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.018, 0.018, 0.02, 10), H.metal(0xb5bcc4, 0.3), 24); scene.add(bolts); bolts.visible = false;
// oxygen tanks + pipe
const tankM = new THREE.MeshPhysicalMaterial({ color: 0x2e7d4f, metalness: 0.3, roughness: 0.35, clearcoat: 0.6 }); H.studio(tankM);
const tanks = new THREE.Group(); for (const z of [-0.24, 0.24]) { const c = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.62, 8, 24), tankM); c.rotation.x = PI / 2; c.position.set(0, 0, z * 0 + (z < 0 ? -0.36 : 0.36) * 0, 0); c.position.set(z < 0 ? -0.12 : 0.12, 0, 0); c.castShadow = true; tanks.add(c); } scene.add(tanks);
const pipe = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(-2.3, 0.95, 0), V(-2.0, 0.98, 0.1), V(-1.6, 0.9, 0.3), V(-1.0, 0.85, 0.32), V(-0.5, 1.2, 0.3), V(-0.3, 1.5, 0.2)]), 60, 0.014, 8), H.metal(0xb87333, 0.3)); scene.add(pipe);
// weighbridge plates
const scaleM = new THREE.MeshPhysicalMaterial({ color: 0x4a4f55, metalness: 0.8, roughness: 0.5 }); H.studio(scaleM);
const SCALES = [box(5.2, 0.06, 2.4, scaleM), box(6.2, 0.06, 2.6, scaleM)];
// tear-gas launchers, night-vision lens, fridge with blood bags
const tubes = new THREE.Group(); for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.16, 16), H.metal(0x2a2d31, 0.4)); c.rotation.z = PI / 2 - 0.45; c.position.set(0, i * 0.065, s * 0.52); tubes.add(c); } scene.add(tubes);
const lens = new THREE.Group(); { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.06, 24), darkM); c.rotation.z = PI / 2; const g = new THREE.Mesh(new THREE.CircleGeometry(0.026, 24), H.glow(0x3dff8c, 1.6)); g.rotation.y = PI / 2; g.position.x = 0.031; lens.add(c, g); } scene.add(lens);
const fridge = new THREE.Group(); { const f = box(0.5, 0.42, 0.42, new THREE.MeshPhysicalMaterial({ color: 0xf2f3f5, roughness: 0.3, clearcoat: 0.5 }), fridge); const bagM = new THREE.MeshPhysicalMaterial({ color: 0x8c0d12, roughness: 0.25, clearcoat: 1, transparent: true, opacity: 0.92 });
  for (let i = 0; i < 4; i++) { const b = new THREE.Mesh(new THREE.CapsuleGeometry(0.045, 0.12, 6, 12), bagM); b.scale.z = 0.45; b.position.set(-0.15 + i * 0.1, 0.06, 0.22); fridge.add(b); } fridge.userData.bags = fridge.children.slice(1); } scene.add(fridge);
// highlight frames (jet door vs beast door)
const frameM = new THREE.MeshBasicMaterial({ color: 0x3dff8c, transparent: true, opacity: 0.9, depthTest: false });
const mkFrame = (w, h) => { const g = new THREE.Group(); const t = 0.025; for (const [x, y, ww, hh] of [[0, h / 2, w, t], [0, -h / 2, w, t], [w / 2, 0, t, h], [-w / 2, 0, t, h]]) { const b = new THREE.Mesh(new THREE.PlaneGeometry(ww + t, hh + t), frameM); b.position.set(x, y, 0); b.renderOrder = 50; g.add(b); } scene.add(g); return g; };
const jetFrame = mkFrame(0.85, 1.85), carFrame = mkFrame(1.05, 1.05);

// ======================================================================================================== overlays
H.callouts({
  win: ["Normal window", "#9fd8cc", "one thin sheet, about 4 mm"],
  glass: ["Glass", "#9fd8cc", "hard"], poly: ["Clear plastic", "#e9f2ff", "polycarbonate, soft"],
  flatten: ["Hard glass flattens it", "#9fd8cc"], net: ["Soft plastic catches it", "#e9f2ff", "like a net"],
  skin: ["Thin steel skin", "#b8bec6", "under 1 mm"], air: ["Empty air", "#7fc4ff"],
  steel: ["Steel", "#8b929b"], titan: ["Titanium", "#9fb0c8"], ceram: ["Ceramic", "#e7e1d3"],
  ring: ["Steel ring", "#b8bec6", "inside the tyre"], plate: ["Steel plate", "#b8bec6", "under the whole floor"],
  seal: ["Sealed cabin", "#7fc4ff", "airtight"], tank: ["Oxygen tanks", "#3dbf7a", "its own air"],
  frame: ["Truck frame", "#ffb070"], engine: ["Truck engine", "#ffb070"], wheels: ["Truck wheels", "#ffb070"],
  nv: ["Night vision camera", "#3dff8c"], gasl: ["Tear gas launchers", "#ffd24a"], fridge: ["Fridge", "#ff5a5a", "bags of your blood type"],
  jetd: ["Jet cabin door", "#3dff8c"], card: ["One car door", "#3dff8c"],
  q1: ["?", "#ffd24a"], q2: ["?", "#ffd24a"],
});
const badge = (txt, col) => `<div style="font:800 64px/1 'D';color:#fff;background:rgba(10,12,15,0.72);border:2px solid ${col};border-radius:18px;padding:18px 30px;letter-spacing:0.02em;text-align:center">${txt}</div>`;
hudEl("thick", badge(`<span id="thickv">0</span><small style="display:block;font:600 26px/1.3 'M';color:#9aa6b2;margin-top:8px" id="thicku"></small>`, "#9fd8cc"), { left: "50%", top: "300px", transform: "translateX(-50%)" });
hudEl("w1", badge(`<span id="w1v">0</span>`, "#9aa6b2"), {}); hudEl("w2", badge(`<span id="w2v">0</span>`, "#ff5a5a"), {});
hudEl("eq", `<div style="font:900 120px/1 'D';color:#3dff8c;text-shadow:0 6px 24px rgba(0,0,0,.6)">≈</div>`, {});
hudEl("three", badge(`3 in<small style="display:block;font:600 26px/1.3 'M';color:#9aa6b2;margin-top:8px">7.6 cm, that's all</small>`, "#ffd24a"), { left: "50%", top: "1420px", transform: "translateX(-50%)" });
hudEl("qa", `<div style="font:900 150px/1 'D';color:#ffd24a;text-shadow:0 6px 24px rgba(0,0,0,.7)">?</div>`, {}); hudEl("qb", `<div style="font:900 150px/1 'D';color:#ffd24a;text-shadow:0 6px 24px rgba(0,0,0,.7)">?</div>`, {});
hudEl("no", `<div style="font:900 220px/1 'D';color:#ff3b3b;text-shadow:0 8px 30px rgba(0,0,0,.6)">✕</div>`, {});
hudEl("target", `<div style="width:100%;height:100%;border:4px solid #ff3b3b;border-radius:14px;box-shadow:0 0 30px rgba(255,59,59,.5)"></div>`, {});
hudEl("lock", badge(`Sealed shut`, "#ff5a5a"), {});
const $ = H.$, setTxt = (id, s) => { const e = $(id); if (e.textContent !== s) e.textContent = s; };
const scr = (p) => H.project(p);   // [x, y, z] in 1080×1920 px

// ======================================================================================================== events (sound uses the same)
const L = H.L;
export const EV = {
  // hook
  rollUp: fr("hook", 0.3), hookShot: fr("hook", 0.74),
  // glass layers land
  layers: STACK.map((_, i) => fr("glass", 0.12 + (i / STACK.length) * 0.62)),
  catchHit: fr("catch", 0.08), catchIn: fr("catch", 0.4), catchStop: fr("catch", 0.68),
  doorShots: [0, 1, 2].map((i) => fr("door", 0.1 + i * 0.07)),
  plates: [fr("armor", 0.12), fr("armor", 0.32), fr("armor", 0.52)], doorOpen: fr("armor", 0.74),
  tyreShots: [fr("tyres", 0.18), fr("tyres", 0.36)],
  ringIn: fr("runflat", 0.1), flatRun: fr("runflat", 0.45), driveOn: fr("runflat", 0.68),
  bombBoom: fr("plate", 0.5), plateUp: fr("plate", 0.1),
  gasIn: at("gas"), sealClose: fr("seal", 0.12),
  winDown: fr("window", 0.42), bagBump: fr("window", 0.8),
  w1: fr("weight", 0.42), w2: fr("weight", 0.62),
  sinkGo: fr("sink", 0.05), sinkHit: fr("sink", 0.62),
  bodyUp: fr("truck", 0.04), bodyDown: fr("truck", 0.78),
  twinSwap: fr("twin", 0.42), nvOn: fr("extras", 0.06), gasFire: [fr("extras", 0.42), fr("extras", 0.47)], fridgeOpen: fr("extras", 0.7),
  heroIn: at("beast"), titleIn: fr("beast", 0.55),
};
window.EVENTS = EV;

const EXTRA = [];
// ======================================================================================================== per-frame state reset
function reset(t) {
  for (const o of [sedan, beast, twin, jet, chassis, pane, SEC, doorSlab, ring, bomb, plate, bolts, tanks, pipe, tubes, lens, fridge, jetFrame, carFrame, ...SCALES, ...STACK, ...BUL, ...CRK, ...HOLES]) o.visible = false;
  for (const P of PEOPLE) P.root.visible = false;
  for (const g of [sedan, beast, twin]) { g.position.set(0, 0, 0); g.rotation.set(0, 0, 0); }
  for (const g of [beast, twin]) { xray(g, false); for (const k of WH) wheelSet(g, k, {}); bodyDrop(g, 0); g.userData.inner.rotation.set(0, g.userData.yaw, 0); g.userData.D.Door_Front_Left.pv.rotation.y = 0; for (const w of Object.values(g.userData.W)) w.pv.visible = true; }
  for (const o of EXTRA) o.visible = false; noCut(); shReset(); pReset(); FIRE.intensity = 0;
  sky.visible = asphalt.visible = ground.visible = true; H.backdrop.visible = H.floor.visible = false;
  setPanoYaw(2.2); setSun(0.9, 0.9); H.grade.uniforms.uVig.value = 0.32;
}
const roll = (g, d, flat = {}) => { for (const k of WH) wheelSet(g, k, { roll: d, flat: flat[k] || 0 }); };
/** seated: the clip's pelvis is pinned to a seat point (world) */
const sit = (P, t, pelvis, yaw) => { base(P, t, { pos: V(0, 0, 0), yaw, layers: [[P.cl.sit, t, 1]] }); P.root.updateMatrixWorld(true); const pp = P.bones["Bip01 Pelvis"].getWorldPosition(V()); P.root.position.add(pelvis.clone().sub(pp)); P.root.updateMatrixWorld(true); };
const idle = (P, t, pos, yaw) => base(P, t, { pos, yaw });

// ======================================================================================================== shots
const SHOTS = [];
const beat = (key, fn) => SHOTS.push({ key, fn });

// ---- HOOK: a normal car, a window rolls up, and the first bullet goes straight through it
const DRIVER = { pos: V(-0.22, 0.6, -0.4), yaw: PI / 2 };   // VIP in the sedan's driver seat (left-hand drive)
beat("hook", (t, k) => {
  sedan.visible = true; sit(VIP, t, DRIVER.pos, DRIVER.yaw);
  pane.visible = true; const up = sm(t, EV.rollUp - 0.1, EV.rollUp + 0.9); pane.position.set(WIN.c.x, WIN.c.y - (1 - up) * WIN.h, WIN.c.z - 0.012);
  if (k < 0.3) H.move(t, at("hook"), fr("hook", 0.3), [V(7.5, 1.35, -7.2), V(0, 0.9, 0), 34], [V(4.6, 1.3, -4.8), V(0, 0.95, -0.2), 32]);
  else if (k < 0.62) { H.move(t, fr("hook", 0.3), fr("hook", 0.62), [V(1.9, 1.3, -2.9), V(-0.1, 1.15, -0.8), 34], [V(1.6, 1.28, -2.5), V(-0.1, 1.17, -0.8), 32]); callout("win", t, fr("hook", 0.4), fr("hook", 0.62), V(0.15, 1.3, -0.85), 360, 760); }
  else { // slow motion: the round flies in from the left and punches through the pane
    H.move(t, fr("hook", 0.62), end("hook") + 0.4, [V(1.15, 1.22, -2.0), V(-0.15, 1.18, -0.85), 30], [V(1.05, 1.22, -1.85), V(-0.15, 1.18, -0.85), 28], 0.3);
    const hit = V(-0.02, 1.2, -0.845), from = V(-0.6, 1.25, -5.5), to = hit; const kk = prog(t, fr("hook", 0.64), EV.hookShot);
    if (t < EV.hookShot) shoot(BUL[0], from, to, kk); else shoot(BUL[0], from, to, 1 + Math.min(0.03, (t - EV.hookShot) * 0.03));
    if (t >= EV.hookShot) { const c = CRK[0]; c.visible = true; c.position.copy(hit).add(V(0, 0, -0.008)); c.scale.setScalar(0.04 + 0.32 * out(clamp((t - EV.hookShot) / 0.25))); c.lookAt(hit.clone().add(V(0, 0, -1)));
      burst(t, EV.hookShot, hit.clone().add(V(0, 0, 0.01)), V(0, 0.3, 1.2), 60, { spread: 0.9, g: 3, size: 0.9, seed: 3, life: 3 }); flash(t, EV.hookShot, 0.35, 6); }
  }
});
// ---- GLASS: layer after layer of glass and clear plastic, five inches thick
beat("glass", (t, k) => {
  sedan.visible = true; sit(VIP, t, DRIVER.pos, DRIVER.yaw);
  let d = 0; STACK.forEach((m, i) => { const t0 = EV.layers[i]; if (t < t0 - 0.35) return; m.visible = true; const a = out(clamp((t - (t0 - 0.35)) / 0.35));
    m.position.set(WIN.c.x, WIN.c.y, WIN.c.z - 0.01 - m.userData.z - (1 - a) * 0.6); m.rotation.y = (1 - a) * 0.25; if (t >= t0) d += m.userData.d; });
  H.move(t, at("glass"), end("glass"), [V(1.5, 1.42, -1.9), V(-0.08, 1.18, -0.92), 34], [V(1.25, 1.38, -1.75), V(-0.08, 1.18, -0.95), 32], 0.5);
  callout("glass", t, EV.layers[0] + 0.2, end("glass"), V(-0.4, 1.33, -0.86 - 0.01), 250, 640); callout("poly", t, EV.layers[1] + 0.2, end("glass"), V(-0.35, 1.06, -0.86 - 0.02), 250, 1080);
  hudShow("thick", win(t, EV.layers[0], end("glass") + 0.2)); const inch = d / 0.0254; setTxt("thickv", `${inch.toFixed(1).replace(".0", "")} in`); setTxt("thicku", `${(d * 100).toFixed(1)} cm thick`);
});
// ---- CATCH: outside, the glass cracks; edge-on, the bullet flattens and the plastic catches it
const SLAB0 = WIN.c.z - 0.01 - STACKD;   // outer face z
beat("catch", (t, k) => {
  sedan.visible = true; sit(VIP, t, DRIVER.pos, DRIVER.yaw);
  STACK.forEach((m) => { m.visible = true; m.material = m.userData.glass ? glassM : polyM; m.position.set(WIN.c.x, WIN.c.y, WIN.c.z - 0.01 - m.userData.z); m.rotation.y = 0; });
  const hit = V(-0.05, 1.19, SLAB0), from = V(-0.3, 1.21, -4.5);
  const pen = 0.085 * out(prog(t, EV.catchIn, EV.catchStop));   // stops inside the 9th layer
  if (k < 0.32) {
    H.move(t, at("catch"), fr("catch", 0.32), [V(0.9, 1.28, -2.2), V(-0.05, 1.19, -0.95), 30], [V(0.8, 1.25, -2.0), V(-0.05, 1.19, -0.95), 28], 0.3);
    if (t < EV.catchHit) shoot(BUL[0], from, hit, prog(t, at("catch"), EV.catchHit)); else { shoot(BUL[0], from, hit, 1.004, { flat: 0.5 }); const c = CRK[0]; c.visible = true; c.position.copy(hit).add(V(0, 0, -0.002)); c.lookAt(hit.clone().add(V(0, 0, -1))); c.scale.setScalar(0.03 + 0.26 * out(clamp((t - EV.catchHit) / 0.3))); }
  } else { // section through the stack at the bullet's height, seen from above: the layers read as stripes
    cutAt(V(0, -1, 0), V(0, hit.y, 0)); STACK.forEach((m) => (m.material = m.userData.glass ? secGlassM : secPolyM)); VIP.root.visible = false;
    H.move(t, fr("catch", 0.32), end("catch") + 0.3, [V(hit.x + 0.32, hit.y + 0.42, SLAB0 - 0.3), V(hit.x, hit.y, SLAB0 + 0.05), 28], [V(hit.x + 0.26, hit.y + 0.36, SLAB0 - 0.24), V(hit.x, hit.y, SLAB0 + 0.06), 26], 0.15);
    const f = clamp(pen / 0.05); shoot(BUL[0], hit.clone().add(V(0, 0, -0.25)), hit, 1 + (t < EV.catchIn ? -0.25 * (1 - prog(t, fr("catch", 0.3), EV.catchIn)) : 0) + pen / 0.25, { flat: t < EV.catchIn ? 0 : 0.2 + 0.8 * f });
    STACK.forEach((m, i) => { if (!m.userData.glass || true) return; const z = SLAB0 + (STACKD - m.userData.z); if (STACKD - m.userData.z > pen + 0.01) return; const c = CRK[1 + (i / 2) % 5 | 0]; c.visible = true; c.position.set(hit.x, hit.y, WIN.c.z - 0.01 - m.userData.z); c.rotation.set(0, 0, i); c.scale.setScalar(0.05 + 0.2 * out(clamp((t - EV.catchIn) / 0.4))); });
    const net = STACK[9]; const bulge = 1 + 0.25 * sm(t, EV.catchStop - 0.25, EV.catchStop) * (1 - 0.6 * sm(t, EV.catchStop, EV.catchStop + 0.6)); net.scale.z = bulge;
    callout("flatten", t, EV.catchIn - 0.1, EV.catchStop + 0.2, hit.clone().add(V(0, 0, 0.03)), 540, 620); callout("net", t, EV.catchStop - 0.1, end("catch") + 0.3, hit.clone().add(V(0, -0.02, 0.1)), 540, 1100);
  }
});
// ---- DOOR: they aim lower; the door is thin metal and air
const DOORX = [-0.25, 0.75], DY = 0.72;
beat("door", (t, k) => {
  sedan.visible = true;
  const hits = [V(0.05, 0.74, -0.93), V(0.3, 0.68, -0.93), V(0.52, 0.78, -0.93)];
  if (k < 0.42) {
    sit(VIP, t, DRIVER.pos, DRIVER.yaw); pane.visible = true; pane.position.set(WIN.c.x, WIN.c.y, WIN.c.z - 0.012);
    H.move(t, at("door"), fr("door", 0.42), [V(1.9, 1.0, -3.4), V(0.2, 0.75, -0.9), 34], [V(1.6, 0.95, -3.0), V(0.2, 0.74, -0.9), 32]);
    hits.forEach((h, i) => { const t0 = EV.doorShots[i]; if (t < t0 - 0.25) return; if (t < t0) shoot(BUL[i], h.clone().add(V(-0.4, 0.1, -4)), h, prog(t, t0 - 0.25, t0)); else { const o = HOLES[i]; o.visible = true; o.position.copy(h).add(V(0, 0, -0.005)); o.lookAt(h.clone().add(V(0, 0, -1)));
      burst(t, t0, h, V(0, 0.8, -1.2), 14, { spread: 1, g: 9.8, size: 0.6, seed: 20 + i, life: 0.8 }); } });
  } else { // top-down section through the door at hand height
    cutAt(V(0, -1, 0), V(0, DY, 0));
    H.move(t, fr("door", 0.42), end("door") + 0.3, [V(0.6, 2.6, -2.2), V(0.25, DY, -0.75), 36], [V(0.45, 2.3, -1.9), V(0.25, DY, -0.8), 34]);
    SEC.visible = true; SEC.position.set(0.25, DY - 0.01, 0); for (const o of SEC.children) o.visible = false; secSkin.visible = secInner.visible = air.visible = true;
    secSkin.position.set(0, 0, -0.92); secInner.position.set(0, 0, -0.8); air.position.set(0, 0, -0.86); airM.opacity = 0.18 + 0.1 * Math.sin(t * 5);
    callout("skin", t, fr("door", 0.48), end("door") + 0.3, V(0.6, DY, -0.92), 300, 560); callout("air", t, fr("door", 0.62), end("door") + 0.3, V(0.1, DY, -0.86), 760, 1060);
  }
});
// ---- ARMOR: fill the door with steel, titanium and ceramic, eight inches thick
beat("armor", (t, k) => {
  beast.visible = true;
  if (t < EV.doorOpen - 0.2) {
    cutAt(V(0, -1, 0), V(0, DY, 0));
    H.move(t, at("armor"), EV.doorOpen, [V(0.6, 2.6, -2.3), V(0.25, DY, -0.8), 36], [V(0.5, 2.4, -2.1), V(0.25, DY, -0.85), 34]);
    SEC.visible = true; SEC.position.set(0.25, DY - 0.01, 0); for (const o of SEC.children) o.visible = false;
    const zs = [-0.97, -0.92, -0.875, -0.81]; secSkin.visible = true; secSkin.position.set(0, 0, -1.0); secInner.visible = true; secInner.position.set(0, 0, -0.78);
    armour.forEach((a, i) => { const t0 = EV.plates[i]; if (t < t0 - 0.4) return; a.visible = true; const kk = out(clamp((t - (t0 - 0.4)) / 0.4)); a.position.set(0, (1 - kk) * 0.9, [-0.97, -0.925, -0.87][i] + [0, 0, 0][i]); });
    callout("steel", t, EV.plates[0], EV.doorOpen, V(0.6, DY, -0.97), 260, 600); callout("titan", t, EV.plates[1], EV.doorOpen, V(0.3, DY, -0.925), 820, 640); callout("ceram", t, EV.plates[2], EV.doorOpen, V(0.0, DY, -0.87), 300, 1100);
    hudShow("thick", win(t, EV.plates[2] + 0.3, EV.doorOpen)); setTxt("thickv", "8 in"); setTxt("thicku", "20 cm, every door");
  } else { // outside: the heavy door swings open and shows its thickness
    const dr = beast.userData.D.Door_Front_Left; dr.pv.rotation.y = -1.0 * out(prog(t, EV.doorOpen - 0.2, EV.doorOpen + 0.9));
    if (doorSlab.parent !== dr.pv) { dr.pv.add(doorSlab); doorSlab.position.set(-0.5, 0.74, 0.1); } doorSlab.visible = true;
    H.move(t, EV.doorOpen - 0.2, end("armor") + 0.4, [V(4.6, 1.6, -5.2), V(0.2, 0.95, -0.9), 34], [V(4.2, 1.5, -4.8), V(0.1, 0.95, -1.0), 34]);
  }
});
// ---- JET: one door weighs about as much as a passenger jet's door (studio stage)
beat("jet", (t, k) => {
  sky.visible = asphalt.visible = ground.visible = false; H.backdrop.visible = H.floor.visible = true;
  jet.visible = true; jet.position.set(15, 0, -6); beast.visible = true; beast.position.set(1.2, 0, 0.6); beast.rotation.y = PI;
  const dr = beast.userData.D.Door_Front_Left; dr.pv.rotation.y = -0.9 * sm(t, at("jet"), at("jet") + 0.8);
  H.move(t, at("jet") - 0.25, end("jet") + 0.4, [V(3.2, 2.2, 13.5), V(1.2, 2.6, -2), 46], [V(2.9, 2.1, 12.2), V(1.2, 2.6, -2), 46]);
  const jd = V(1.75, 4.25, -3.95); jetFrame.visible = win(t, fr("jet", 0.25), end("jet") + 0.4) > 0; jetFrame.position.copy(jd); jetFrame.rotation.set(0, 0, 0);
  const dc = new THREE.Box3().setFromObject(dr.pv).getCenter(V()); carFrame.visible = win(t, fr("jet", 0.05), end("jet") + 0.4) > 0; carFrame.position.copy(dc); carFrame.lookAt(H.cam.position);
  callout("card", t, fr("jet", 0.05), end("jet") + 0.4, dc, 300, 1250); callout("jetd", t, fr("jet", 0.25), end("jet") + 0.4, jd.clone().add(V(0.45, 0, 0)), 760, 520);
  hudShow("eq", win(t, fr("jet", 0.5), end("jet") + 0.4), { left: "470px", top: "820px" });
});

// remaining beats are added below
// CC BY 4.0 credit on the end card (also in the post description)
document.getElementById("endc").insertAdjacentHTML("beforeend", `<div style="position:absolute;left:60px;right:60px;top:1700px;text-align:center;font:500 22px/1.4 Archivo,sans-serif;color:rgba(255,255,255,.5)">3D models: CAPTAAINRO, Chazbc, Kyaie, Gerhald (CC BY 4.0) · People: Microsoft Rocketbox (MIT) · Street: Poly Haven (CC0)</div>`);
await import("./story_b.js").then((m) => m.more({ EXTRA, beat, EV, reset, roll, sit, idle, sm, hash, burst, puff, shoot, scr, setTxt, beast, twin, sedan, chassis, jet, VIP, AGENT, PED1, PED2, ring, bomb, plate, bolts, tanks, pipe, tubes, lens, fridge, SCALES, BUL, CRK, HOLES, FIRE, DRIVER, WIN, pane }));

// ======================================================================================================== frame
H.frame("", async (t) => {
  reset(t);
  let s = SHOTS[0]; for (const x of SHOTS) if (t >= at(x.key) - 0.25) s = x;
  const k = clamp((t - at(s.key)) / L[s.key].dur, 0, 1.4);
  s.fn(t, k);
});
await Promise.all(HTEXP);
await H.ready();
