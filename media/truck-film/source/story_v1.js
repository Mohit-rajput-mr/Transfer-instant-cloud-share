// THE TRUCK THAT FINALLY STARTED — 9:16 comedy short (owner's reel idea, our own staging, caption and sound).
// Night. A man on his couch hears a thief trying to start his old pickup in the driveway — the truck that hasn't started in
// years. Crank… nothing. Crank… sputter. He stands, goes to the window, hands on the glass… it FIRES. He cheers.
//  · truck: "1993 GMC Sierra" by David_Holiday (Objaverse, CC BY 4.0) — mismatched door panel, as found
//  · man + thief: Microsoft Rocketbox avatars (MIT), Rocketbox mocap (idle, cheer)
//  · sofa, coffee table, TV, plant, street lamp, floor/wall/asphalt/grass textures: Poly Haven (CC0)
import { THREE, H } from "./kit/hd.js";
import { HTEXP } from "./kit/humans.js";
import { GLTFLoader } from "./kit/lib/jsm/loaders/GLTFLoader.js";
import { person, base, rot, lookAt, curl, handTo } from "./cast.js";
import { burst, updateFX } from "./fx.js";
const { V, clamp, lerp, smooth, ease, out, win, prog, hudEl, hudShow } = H;
const at = H.at, scene = H.scene, PI = Math.PI;
window.NOSUB = true; window.FADEIN = 0.2;
H.floor.visible = false;
const texL = new THREE.TextureLoader(); const TEXP = [];
const tex = (u, srgb = false, rx = 1, ry = rx) => { let ok; TEXP.push(new Promise((r) => (ok = r))); const t = texL.load(u, ok, undefined, ok); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
const pbr = (n, rx, ry = rx, k = "1k", o = {}) => new THREE.MeshStandardMaterial({ map: tex(`kit/ph/${n}/${n}_diff_${k}.jpg`, true, rx, ry), normalMap: tex(`kit/ph/${n}/${n}_nor_gl_${k}.jpg`, false, rx, ry), roughnessMap: tex(`kit/ph/${n}/${n}_rough_${k}.jpg`, false, rx, ry), ...o });
const hash = (i, k = 0) => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); };
const gl = new GLTFLoader();
async function glb(url) { const o = (await gl.loadAsync(url)).scene; o.traverse((m) => { if (m.isMesh) m.castShadow = m.receiveShadow = true; }); return o; }
const ph = (n) => `kit/ph/${n}/${n}_1k.gltf`;
const box = (w, h, d, m, x, y, z, parent = scene) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; parent.add(o); return o; };

// =====================================================================================================================
// TIMELINE (seconds) — every cue the sound script uses is here too
// =====================================================================================================================
export const T = { c1: [0.9, 2.5], c2: [3.3, 4.6], s3: 4.6, s4: 6.0, c3: [7.0, 9.9], fire: 9.9, s7: 11.3, away: 12.4 };
window.T_CUES = T;

// =====================================================================================================================
// THE ROOM — 6 × 5 m living room, 2.6 m ceiling; big window in the back wall looking onto the driveway
// =====================================================================================================================
const ROOM = new THREE.Group(); scene.add(ROOM);
const RW = 6, RD = 5, RH = 2.6, WX0 = -1.7, WX1 = 0.5, WY0 = 0.85, WY1 = 2.25;   // window opening (back wall, z = -RD/2)
const wallM = pbr("painted_plaster_wall", 2, 1, "1k", { color: 0xe9e4da });
const floorM = pbr("wood_floor", 3, 3, "2k", { roughness: 0.9 });
const fl = new THREE.Mesh(new THREE.PlaneGeometry(RW, RD), floorM); fl.rotation.x = -PI / 2; fl.receiveShadow = true; ROOM.add(fl);
const ceil = new THREE.Mesh(new THREE.PlaneGeometry(RW, RD), new THREE.MeshStandardMaterial({ color: 0xe8e6e0, roughness: 0.95 })); ceil.rotation.x = PI / 2; ceil.position.y = RH; ROOM.add(ceil);
// back wall in four pieces round the window
const bz = -RD / 2;
box(WX0 + RW / 2, RH, 0.15, wallM, (-RW / 2 + WX0) / 2, RH / 2, bz - 0.075, ROOM);
box(RW / 2 - WX1, RH, 0.15, wallM, (WX1 + RW / 2) / 2, RH / 2, bz - 0.075, ROOM);
box(WX1 - WX0, WY0, 0.15, wallM, (WX0 + WX1) / 2, WY0 / 2, bz - 0.075, ROOM);
box(WX1 - WX0, RH - WY1, 0.15, wallM, (WX0 + WX1) / 2, (RH + WY1) / 2, bz - 0.075, ROOM);
box(0.15, RH, RD, wallM, -RW / 2 - 0.075, RH / 2, 0, ROOM); box(0.15, RH, RD, wallM, RW / 2 + 0.075, RH / 2, 0, ROOM);
box(RW, RH, 0.15, wallM, 0, RH / 2, RD / 2 + 0.075, ROOM);
// skirting boards, window frame (white painted timber), sill, glass with a faint reflection
const trimM = new THREE.MeshStandardMaterial({ color: 0xf3f1ec, roughness: 0.45 });
for (const [x, w] of [[(-RW / 2 + WX0) / 2, WX0 + RW / 2], [(WX1 + RW / 2) / 2, RW / 2 - WX1]]) box(w, 0.1, 0.02, trimM, x, 0.05, bz + 0.01, ROOM);
const fw = 0.06; box(WX1 - WX0 + 2 * fw, fw, 0.18, trimM, (WX0 + WX1) / 2, WY1 + fw / 2, bz - 0.06, ROOM); box(WX1 - WX0 + 0.16, 0.035, 0.26, trimM, (WX0 + WX1) / 2, WY0 - 0.017, bz + 0.03, ROOM);
box(fw, WY1 - WY0, 0.18, trimM, WX0 - fw / 2, (WY0 + WY1) / 2, bz - 0.06, ROOM); box(fw, WY1 - WY0, 0.18, trimM, WX1 + fw / 2, (WY0 + WY1) / 2, bz - 0.06, ROOM);
box(0.045, WY1 - WY0, 0.1, trimM, (WX0 + WX1) / 2, (WY0 + WY1) / 2, bz - 0.06, ROOM); box(WX1 - WX0, 0.045, 0.1, trimM, (WX0 + WX1) / 2, lerp(WY0, WY1, 0.8), bz - 0.06, ROOM).castShadow = false;
const glass = new THREE.Mesh(new THREE.PlaneGeometry(WX1 - WX0, WY1 - WY0), new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.02, transparent: true, opacity: 0.08, clearcoat: 1, depthWrite: false }));
glass.position.set((WX0 + WX1) / 2, (WY0 + WY1) / 2, bz - 0.08); ROOM.add(glass);
// a framed print on the left wall and a rug
const art = H.canvasTex(512, 640, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, "#1d3b5a"); gr.addColorStop(0.55, "#d98c4a"); gr.addColorStop(1, "#2a2320"); g.fillStyle = gr; g.fillRect(0, 0, w, h); g.fillStyle = "#1a1612"; g.beginPath(); g.moveTo(0, h * 0.75); for (let x = 0; x <= w; x += 16) g.lineTo(x, h * (0.66 + 0.06 * Math.sin(x * 0.02) + 0.03 * Math.sin(x * 0.07))); g.lineTo(w, h); g.lineTo(0, h); g.fill(); });
const frame_ = box(0.04, 0.9, 0.72, new THREE.MeshStandardMaterial({ color: 0x1b1a18, roughness: 0.5 }), -RW / 2 + 0.03, 1.6, -0.6, ROOM);
const pic = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.8), new THREE.MeshStandardMaterial({ map: art, roughness: 0.6 })); pic.rotation.y = PI / 2; pic.position.set(-RW / 2 + 0.055, 1.6, -0.6); ROOM.add(pic);
const rugT = H.canvasTex(1024, 768, (g, w, h) => { g.fillStyle = "#4d5a63"; g.fillRect(0, 0, w, h); g.strokeStyle = "#cfc7b8"; g.lineWidth = 10; g.strokeRect(40, 40, w - 80, h - 80); for (let k = 0; k < 30000; k++) { g.fillStyle = `rgba(${hash(k) > 0.5 ? 255 : 0},${hash(k) > 0.5 ? 255 : 0},${hash(k) > 0.5 ? 255 : 0},0.04)`; g.fillRect(hash(k, 1) * w, hash(k, 2) * h, 3, 3); } });
const rug = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.9), new THREE.MeshStandardMaterial({ map: rugT, roughness: 1 })); rug.rotation.x = -PI / 2; rug.position.set(-0.6, 0.006, -0.8); rug.receiveShadow = true; ROOM.add(rug);
// furniture (Poly Haven): sofa against the right side facing the TV on the left wall
const fit = (o, len, axis = "max") => { const b = new THREE.Box3().setFromObject(o), s = b.getSize(V()); const L = axis === "max" ? Math.max(s.x, s.y, s.z) : s[axis]; o.scale.multiplyScalar(len / L); const b2 = new THREE.Box3().setFromObject(o), c = b2.getCenter(V()); o.position.x -= c.x; o.position.z -= c.z; o.position.y -= b2.min.y; const w = new THREE.Group(); w.add(o); return w; };
const SOFA = fit(await glb(ph("sofa_02")), 2.0); SOFA.rotation.y = 0; SOFA.position.set(-0.6, 0, -2.02); ROOM.add(SOFA);
const TABLE = fit(await glb(ph("modern_coffee_table_01")), 1.1); TABLE.rotation.y = 0; TABLE.position.set(0.5, 0, -0.6); ROOM.add(TABLE);
const TV = fit(await glb(ph("Television_01")), 0.75, "x"); TV.rotation.y = PI; TV.position.set(-0.6, 0.55, 2.3); ROOM.add(TV);
box(1.5, 0.55, 0.45, new THREE.MeshStandardMaterial({ color: 0x2b2522, roughness: 0.6 }), -0.6, 0.275, 2.25, ROOM);   // TV cabinet
const PLANT = fit(await glb(ph("potted_plant_02")), 1.1, "y"); PLANT.position.set(1.4, 0, -2.1); ROOM.add(PLANT);
// lights: the TV's flicker (blue), a dim lamp glow from the hall, moonlight through the window
const TVL = new THREE.PointLight(0x9cc0ff, 0, 7, 1.6); TVL.position.set(-0.6, 1.0, 1.9); scene.add(TVL);
const HALL = new THREE.PointLight(0xffc68a, 6, 9, 1.7); HALL.position.set(2.6, 2.3, 2.2); scene.add(HALL);
const FACEL = new THREE.PointLight(0xb8c8ff, 0, 4, 2); FACEL.position.set(-0.3, 1.75, -3.1); scene.add(FACEL);   // street-lamp spill on his face, outside shot only

// =====================================================================================================================
// OUTSIDE — driveway (asphalt), lawn, a street lamp, the truck parked side-on, nose to the left
// =====================================================================================================================
const OUT = new THREE.Group(); scene.add(OUT);
const asph = new THREE.Mesh(new THREE.PlaneGeometry(8, 14), pbr("asphalt_02", 3, 5)); asph.rotation.x = -PI / 2; asph.position.set(-0.6, -0.02, -9.5); asph.receiveShadow = true; OUT.add(asph);
const grass = new THREE.Mesh(new THREE.PlaneGeometry(60, 40), pbr("sparse_grass", 20, 14, "2k", { color: 0x9fb08a })); grass.rotation.x = -PI / 2; grass.position.set(0, -0.03, -20); grass.receiveShadow = true; OUT.add(grass);
const LAMP = fit(await glb(ph("street_lamp_01")), 5.2, "y"); LAMP.position.set(4.2, 0, -12.5); OUT.add(LAMP);
const LAMPL = new THREE.SpotLight(0xffb36b, 160, 26, 0.95, 0.6, 1.4); LAMPL.position.set(3.4, 5.0, -12.3); LAMPL.target.position.set(0, 0, -9.5); LAMPL.castShadow = true; LAMPL.shadow.mapSize.set(1024, 1024); LAMPL.shadow.bias = -0.0004; scene.add(LAMPL, LAMPL.target);
// the night sky beyond: deep blue gradient + far tree line
const skyT = H.canvasTex(2048, 512, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, "#050914"); gr.addColorStop(0.7, "#14223a"); gr.addColorStop(1, "#1d2a3c"); g.fillStyle = gr; g.fillRect(0, 0, w, h);
  g.fillStyle = "#04060a"; g.beginPath(); g.moveTo(0, h); for (let x = 0; x <= w; x += 6) g.lineTo(x, h * (0.72 - 0.12 * hash(Math.floor(x / 22), 1) - 0.04 * Math.sin(x * 0.05))); g.lineTo(w, h); g.fill();
  for (let k = 0; k < 220; k++) { g.fillStyle = `rgba(255,255,255,${0.2 + hash(k, 4) * 0.6})`; g.fillRect(hash(k, 5) * w, hash(k, 6) * h * 0.55, 1.5, 1.5); } });
const SKY = new THREE.Mesh(new THREE.CylinderGeometry(45, 45, 30, 64, 1, true), new THREE.MeshBasicMaterial({ map: skyT, side: THREE.BackSide, fog: false })); SKY.position.set(0, 10, -8); OUT.add(SKY);
// THE TRUCK
const TRUCK = new THREE.Group(); OUT.add(TRUCK);
{ const raw = await glb("assets/gmc_sierra_1993.glb"); const b = new THREE.Box3().setFromObject(raw), s = b.getSize(V()); raw.scale.multiplyScalar(5.55 / s.z);
  const b2 = new THREE.Box3().setFromObject(raw), c = b2.getCenter(V()); raw.position.sub(V(c.x, b2.min.y, c.z)); TRUCK.add(raw);
  const lines = []; raw.traverse((o) => { if (o.isLine || o.isLineSegments) lines.push(o); }); lines.forEach((o) => (o.visible = false));   // SketchUp edge lines off
  const glassM = new THREE.MeshPhysicalMaterial({ color: 0x0b0e12, roughness: 0.04, metalness: 0.1, transparent: true, opacity: 0.32, clearcoat: 1, depthWrite: false });
  raw.traverse((o) => { if (o.isMesh && o.material && o.material.color && o.material.color.getHex() === 0 && !o.material.map) o.material = glassM; });
  raw.traverse((o) => { const n = o.isMesh && o.geometry.attributes.normal; if (!n) return;   // SketchUp export: zero-length normals → NaN shading → black blocks after the blur pass
    for (let i = 0; i < n.count; i++) { const x = n.getX(i), y = n.getY(i), z = n.getZ(i), l = Math.hypot(x, y, z); if (!(l > 1e-6)) n.setXYZ(i, 0, 1, 0); else if (Math.abs(l - 1) > 1e-3) n.setXYZ(i, x / l, y / l, z / l); } n.needsUpdate = true; }); }
TRUCK.rotation.y = -PI / 2; TRUCK.position.set(-0.6, 0, -9.0);                 // model front (+z) → world −x
const TRUCKB = new THREE.Box3().setFromObject(TRUCK); console.log("truck", TRUCKB.min.toArray().map((v) => v.toFixed(2)), TRUCKB.max.toArray().map((v) => v.toFixed(2)));
const tloc = (fx, y, side) => V(lerp(TRUCKB.max.x, TRUCKB.min.x, fx), y, side);   // fx 0 = rear … 1 = nose
// headlights (two spots + lens glow sprites), tail lights, dash light inside the cab
const HL = [0, 1].map((i) => { const s = new THREE.SpotLight(0xfff1d6, 0, 30, 0.42, 0.45, 1.2); s.position.copy(tloc(0.99, 0.82, -9.0 + (i ? 0.62 : -0.62))); s.target.position.copy(s.position).add(V(-8, -0.6, 0)); scene.add(s, s.target); return s; });
HL[0].castShadow = true;
const lensT = H.canvasTex(128, 128, (g, w) => { const r = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); r.addColorStop(0, "rgba(255,250,235,1)"); r.addColorStop(0.25, "rgba(255,235,200,0.5)"); r.addColorStop(1, "rgba(255,220,180,0)"); g.fillStyle = r; g.fillRect(0, 0, w, w); });
const LENS = [0, 1].map((i) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: lensT, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); s.position.copy(HL[i].position).add(V(-0.05, 0, 0)); s.scale.setScalar(0.28); scene.add(s); return s; });
const TAIL = new THREE.PointLight(0xff2a1a, 0, 4, 2); TAIL.position.copy(tloc(0.0, 0.9, -9.0)).add(V(0.15, 0, 0)); scene.add(TAIL);
const DASH = new THREE.PointLight(0x9fd0ff, 0, 1.6, 2); DASH.position.copy(tloc(0.62, 1.25, -9.0)); scene.add(DASH);
const DOME = new THREE.PointLight(0xffd9a0, 2.4, 2.2, 2); scene.add(DOME);   // the door is open → the cab dome light is on
const EXH = tloc(0.02, 0.32, -9.0 + 0.55);                                    // tailpipe, passenger side rear

// =====================================================================================================================
// PEOPLE
// =====================================================================================================================
const MAN = await person("rb-neighbor", "man"); MAN.cl.cheer = await MAN.clip("rocketbox/m_cheer_01");
const THIEF = await person("rb-hoodie", "thief");
const SEAT = V(-0.6, 0, -1.78);          // on the sofa under the window, facing +z (the TV)
const WIN = V(-0.2, 0, -1.42);           // standing behind… in front of the sofa, turned to the window, leaning over the back
function sit(P, k) {    // k 1 = sitting on the sofa, 0 = standing (blend of real joint rotations)
  rot(P, "Bip01 L Thigh", -1.45 * k, 0, 0.06 * k); rot(P, "Bip01 R Thigh", -1.45 * k, 0, -0.06 * k);
  rot(P, "Bip01 L Calf", 1.5 * k, 0, 0); rot(P, "Bip01 R Calf", 1.5 * k, 0, 0); rot(P, "Bip01 L Foot", -0.1 * k, 0, 0); rot(P, "Bip01 R Foot", -0.1 * k, 0, 0); }
function armsLap(P, k) { if (k <= 0) return; P.root.updateMatrixWorld(true); const fw = V(0, 0, 1).applyQuaternion(P.root.quaternion);   // hands resting on the thighs (IK), blended in by k
  for (const sd of ["L", "R"]) { const th = P.bones[`Bip01 ${sd} Thigh`].getWorldPosition(V()), kn = P.bones[`Bip01 ${sd} Calf`].getWorldPosition(V()), wr0 = P.bones[`Bip01 ${sd} Hand`].getWorldPosition(V());
    const tg = th.clone().lerp(kn, 0.62); tg.y += 0.1; const side = th.clone().sub(P.root.position).setY(0).normalize();
    handTo(P, sd, wr0.lerp(tg, k), fw.clone().multiplyScalar(0.9).add(V(0, -0.4, 0)), V(0, -1, 0), side.multiplyScalar(1).add(V(0, -0.6, 0)).addScaledVector(fw, -0.5)); } }
function manAt(t, pos, yaw, { sitK = 0, lean = 0, headTo = null, layers = null, clasp = 0, hands = 0 } = {}) {
  base(MAN, t, { pos, yaw, layers }); MAN.root.position.y -= 0.47 * sitK; MAN.root.position.addScaledVector(V(Math.sin(yaw), 0, Math.cos(yaw)), -0.12 * sitK); MAN.root.updateMatrixWorld(true);
  if (sitK > 0) { sit(MAN, sitK); armsLap(MAN, sitK * (1 - clasp)); }
  if (lean) rot(MAN, "Bip01 Spine1", 0.35 * lean, 0, 0);
  if (clasp) { rot(MAN, "Bip01 L UpperArm", -0.9 * clasp, 0, 0.75 * clasp); rot(MAN, "Bip01 R UpperArm", -0.9 * clasp, 0, -0.75 * clasp); rot(MAN, "Bip01 L Forearm", 0, 0, 1.6 * clasp); rot(MAN, "Bip01 R Forearm", 0, 0, -1.6 * clasp); curl(MAN, "L", 0.8 * clasp); curl(MAN, "R", 0.8 * clasp); }
  if (hands) { rot(MAN, "Bip01 L UpperArm", -1.1 * hands, 0, 0.35 * hands); rot(MAN, "Bip01 R UpperArm", -1.1 * hands, 0, -0.35 * hands); rot(MAN, "Bip01 L Forearm", 0, 0, 0.9 * hands); rot(MAN, "Bip01 R Forearm", 0, 0, -0.9 * hands); }
  if (headTo) { const d = headTo.clone().sub(MAN.root.position).applyQuaternion(MAN.root.quaternion.clone().invert()); const yaw = Math.atan2(d.x, d.z); if (Math.abs(yaw) > 1.2) rot(MAN, "Bip01 Spine2", 0, Math.sign(yaw) * 0.45, 0); lookAt(MAN, headTo, 1); } }
// the thief, sitting behind the wheel (left-hand drive: driver's side faces the house), leaning on each crank
function thiefAt(t, k = 0) { base(THIEF, t, { pos: tloc(0.6, -0.02, -9.0 + 0.36), yaw: -PI / 2 }); THIEF.root.updateMatrixWorld(true); sit(THIEF, 1); armsLap(THIEF, 0);
  rot(THIEF, "Bip01 Spine1", 0.15 + 0.12 * k, 0, 0); rot(THIEF, "Bip01 Head", 0.1 * k, 0, 0); }

// =====================================================================================================================
// HUD — the caption (our own wording), on screen the whole time
// =====================================================================================================================
hudEl("cap", `<div style="width:960px;text-align:center;font:800 54px/1.18 D;color:#fff;text-shadow:0 3px 0 #000,0 0 18px rgba(0,0,0,.8)">POV: a thief is stealing your truck<br>that hasn't started since 2019</div>`, { left: "60px", top: "190px" });
hudEl("yes", `<div style="width:1080px;text-align:center;font:900 130px/1 D;color:#ffd23f;text-shadow:0 6px 0 #000,0 0 30px rgba(0,0,0,.7);transform:rotate(-6deg)">IT STARTED!</div>`, { left: "0px", top: "1250px" });

// =====================================================================================================================
// SHOTS
// =====================================================================================================================
await Promise.all([...TEXP, ...HTEXP]);
// exhaust: a puff on each failed crank, a big black-blue cloud when it catches, then idle smoke
for (const [a] of [T.c1, T.c2]) burst("smoke", a + 0.9, 6, (i) => ({ p: EXH.clone(), v: V(0.6 + hash(i) * 0.6, 0.3, 0.4 + hash(i, 2) * 0.4), r: 0.06, grow: 1.6, drag: 3, buoy: 0.4, life: 2.2, a: 0.25, col: 0x8b8c90 }), 0.05);
burst("smoke", T.fire, 40, (i) => ({ p: EXH.clone(), v: V(2.5 + hash(i) * 2, 0.4 + hash(i, 1), 1.5 * (hash(i, 2) - 0.2)), r: 0.12, grow: 2.6, drag: 2.4, buoy: 0.6, life: 3.5, a: 0.55, col: 0x3a3d44, fadeIn: 0.02 }), 0.01);
burst("smoke", T.fire + 0.5, 50, (i) => ({ p: EXH.clone(), v: V(1.0 + hash(i) * 0.6, 0.25, 0.3), r: 0.06, grow: 1.8, drag: 3, buoy: 0.5, life: 2.4, a: 0.2, col: 0x9a9ca2 }), 0.06);
const crank = (t, [a, b]) => t >= a && t < b ? 0.5 + 0.5 * Math.sin((t - a) * 2 * PI * 4.2) : 0;   // compression strokes while cranking
H.frame("Now you know", async (t) => { if (window.DEBUGTOP) { H.look(V(2.2, 1.0, -1.6), V(-0.6, 0.8, -1.8), 40); manAt(t, SEAT, 0, { sitK: 1 }); return; }
  H.cam.up.set(0, 1, 0); if (H.cam.near !== 0.03) { H.cam.near = 0.03; H.cam.far = 200; H.cam.updateProjectionMatrix(); }
  scene.fog = new THREE.FogExp2(0x0b1018, 0.018); H.r.toneMappingExposure = 1.15; H.grade.uniforms.uVig.value = 0.42;
  H.key.color.set(0x8aa4d6); H.key.intensity = 0.35; H.key.position.set(-8, 14, -18); H.key.target.position.set(0, 0, -6); H.key.castShadow = false;
  H.hemi.color.set(0x5a6a8a); H.hemi.groundColor.set(0x1a1612); H.hemi.intensity = 0.22; H.envK.value = 0.12; H.rimA.intensity = 0; H.rimB.intensity = 0.1;
  TVL.intensity = 5 + 3 * Math.sin(t * 7.1) * Math.sin(t * 2.3) + 1.5 * Math.sin(t * 13.7);
  // the truck: cranking makes the dash flicker and the lights dip; firing → headlights, tail lights, shake; then it drives off
  const ck = crank(t, T.c1) + crank(t, T.c2) + crank(t, T.c3) * (1 + 0.6 * (t > T.c3[1] - 0.8));
  const fired = t >= T.fire, idle = fired ? 1 : 0, go = smooth(prog(t, T.away, T.away + 2.4));
  DASH.intensity = (t > T.c1[0] - 0.4 ? 1.2 : 0) * (1 - 0.6 * ck);
  for (const h of HL) h.intensity = fired ? 90 * (1 + 0.6 * Math.exp(-(t - T.fire) * 3)) : 0; LENS.forEach((s) => (s.visible = fired)); TAIL.intensity = fired ? 2.2 : 0;
  const shake = (ck * 0.012) + (fired ? 0.006 * Math.sin(t * 2 * PI * 11) + 0.03 * Math.exp(-(t - T.fire) * 4) * Math.sin((t - T.fire) * 50) : 0);
  TRUCK.rotation.z = shake * 0.4; TRUCK.position.y = Math.abs(shake) * 0.5; TRUCK.position.x = -0.6 - go * 9.5;
  for (const [i, h] of HL.entries()) { h.position.copy(tloc(0.99, 0.82, -9.0 + (i ? 0.62 : -0.62))).add(V(-go * 9.5 - 0.0, 0, 0)); h.target.position.copy(h.position).add(V(-8, -0.6, -go * 2)); LENS[i].position.copy(h.position).add(V(-0.05, 0, 0)); }
  TAIL.position.copy(tloc(0.0, 0.9, -9.0)).add(V(0.15 - go * 9.5, 0, 0)); DASH.position.copy(tloc(0.62, 1.25, -9.0)).add(V(-go * 9.5, 0, 0)); DOME.position.copy(tloc(0.58, 1.5, -9.0 + 0.3)).add(V(-go * 9.5, 0, 0)); DOME.intensity = 2.4 * (1 - go);
  thiefAt(t, ck); THIEF.root.position.x -= go * 9.5; THIEF.root.updateMatrixWorld(true);
  const winLook = TRUCK.position.clone().add(V(0, 1.0, 0));
  H.$("h_cap").style.opacity = t < at("end") - 0.2 ? 1 : 0;

  // ---- S1 wide: living room at night, him on the sofa, the truck in the window; crank #1
  if (t < 3.1) { manAt(t, SEAT, 0, { sitK: 1, headTo: t > T.c1[0] + 0.5 ? winLook : V(-0.6, 0.9, 2.3) });
    const k = prog(t, 0, 3.1); H.look(V(lerp(1.0, 0.85, k), 1.3, lerp(1.7, 1.55, k)), V(-0.75, 1.0, -1.9), 50); }
  // ---- S2 outside: the thief at the wheel, crank #2 (dash flicker, the body dips with each stroke), a puff of smoke
  else if (t < T.s3) { manAt(t, SEAT, 0, { sitK: 1, headTo: winLook }); const k = prog(t, 3.1, T.s3);
    const c = tloc(0.62, 1.2, -9.0); H.look(c.clone().add(V(lerp(-0.5, -0.25, k), 0.4, -3.6)), c.clone().add(V(0.1, -0.1, 0.5)), 38); }
  // ---- S3 close: his face to the window, he leans in, hands clasped — "come on…"
  else if (t < T.s4) { const k = prog(t, T.s3, T.s4); manAt(t, SEAT, 0, { sitK: 1, lean: smooth(k) * 0.5, headTo: winLook });
    const hd = MAN.wpos("Bip01 Head"); H.look(hd.clone().add(V(0.05, -0.04, -0.7)), hd.clone().add(V(0, -0.06, 0)), 40); }
  // ---- S4 wide: he gets up (sit → stand) and turns to the window; crank #3 starts
  else if (t < T.c3[0] + 0.6) { const k = smooth(prog(t, T.s4, T.s4 + 0.9)), turn = smooth(prog(t, T.s4 + 0.4, T.c3[0] + 0.6));
    const pos = SEAT.clone().lerp(WIN, k); manAt(t, pos, lerp(0, PI, turn), { sitK: 1 - k, lean: 0.4 * turn, headTo: winLook });
    H.look(V(0.85, 1.35, 1.55), V(-0.7, 1.1, -1.9), 50); }
  // ---- S5 over his shoulder at the window: hands on the glass; the truck shudders, sputters
  else if (t < T.fire) { manAt(t, WIN, PI, { lean: 0.55, headTo: winLook }); const k = prog(t, T.c3[0] + 0.6, T.fire);
    const h = MAN.wpos("Bip01 Head"); H.look(h.clone().add(V(0.55, 0.12, 1.3 - 0.25 * k)), h.clone().add(V(-0.3, -0.25, -1.3)), 44); }
  // ---- S6 outside: IT FIRES — headlights blaze, a black cloud from the tailpipe, the truck rocks
  else if (t < T.s7) { manAt(t, WIN, PI, { hands: 1, lean: 0.55, headTo: winLook }); const k = prog(t, T.fire, T.s7);
    const c = TRUCK.position.clone().add(V(-1.2, 1.0, 0)); H.look(c.clone().add(V(lerp(-4.2, -4.6, k), 0.1, 4.6)), c, 36);
    if (t > T.fire + 0.25) hudShow("yes", win(t, T.fire + 0.25, T.s7, 0.08, 0.15), { transform: `scale(${lerp(1.4, 1, out(prog(t, T.fire + 0.25, T.fire + 0.5)))})` }); }
  // ---- S7 from outside, looking in through the window: he cheers; the truck pulls away, its lights sweep the room
  else { const tc = t - T.s7; manAt(t, WIN, PI, { layers: [[MAN.cl.cheer, tc + 0.3, 1]], headTo: winLook });
    const k = prog(t, T.s7, at("end")); H.look(V(lerp(-0.4, -0.55, k), 1.55, bz - lerp(2.3, 2.7, k)), V(-0.6, 1.35, -1.4), 40);
    HALL.intensity = 6; FACEL.intensity = 2.2; }
  if (t < T.s7) FACEL.intensity = 0;
  updateFX(t, V(0.1, 0, 0));
});
await H.ready();
