// THE TRUCK THAT FINALLY STARTED — v2: the owner's reel rebuilt in 3D shot-for-shot (owner 2026-12-09: "same camera angle,
// same body action, frame by frame"). One locked-off phone camera high in the room's front-right corner, as in the reel.
// Beats (reel seconds): lounging on the left end of a black sofa → hears the truck (1.2) → jumps up (1.6) → hurries to the
// front door on the left wall (2.2) → grabs the knob, swings the door open (3.3) → stands in the doorway, hands up on the
// frame, leaning out → an excited hop (10.4). Our own room dressing and wall art; no car is shown.
//  · man: Microsoft Rocketbox avatar (MIT), own wardrobe recolour (cream tee, green pyjama pants); Rocketbox mocap (idle, walk)
//  · sofa, cabinet, console, ceiling fan, floor/wall/ceiling textures: Poly Haven (CC0)
import { THREE, H } from "./kit/hd.js";
import { HTEXP } from "./kit/humans.js";
import { GLTFLoader } from "./kit/lib/jsm/loaders/GLTFLoader.js";
import { person, base, rot, lookAt, curl, handTo } from "./cast.js";
const { V, clamp, lerp, smooth, out, prog, hudEl, hudShow } = H;
const at = H.at, scene = H.scene, PI = Math.PI;
window.NOSUB = true; window.FADEIN = 0.05;
H.floor.visible = false;
const texL = new THREE.TextureLoader(); const TEXP = [];
const tex = (u, srgb = false, rx = 1, ry = rx) => { let ok; TEXP.push(new Promise((r) => (ok = r))); const t = texL.load(u, ok, undefined, ok); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
const pbr = (n, rx, ry = rx, k = "1k", o = {}) => new THREE.MeshStandardMaterial({ map: tex(`kit/ph/${n}/${n}_diff_${k}.jpg`, true, rx, ry), normalMap: tex(`kit/ph/${n}/${n}_nor_gl_${k}.jpg`, false, rx, ry), roughnessMap: tex(`kit/ph/${n}/${n}_rough_${k}.jpg`, false, rx, ry), ...o });
const hash = (i, k = 0) => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); };
const gl = new GLTFLoader();
async function glb(url) { const o = (await gl.loadAsync(url)).scene; o.traverse((m) => { if (m.isMesh) m.castShadow = m.receiveShadow = true; }); return o; }
const ph = (n) => `kit/ph/${n}/${n}_1k.gltf`;
const box = (w, h, d, m, x, y, z, parent = scene) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; parent.add(o); return o; };
const fit = (o, len, axis = "max") => { const b = new THREE.Box3().setFromObject(o), s = b.getSize(V()); const L = axis === "max" ? Math.max(s.x, s.y, s.z) : s[axis]; o.scale.multiplyScalar(len / L);
  const b2 = new THREE.Box3().setFromObject(o), c = b2.getCenter(V()); o.position.x -= c.x; o.position.z -= c.z; o.position.y -= b2.min.y; const g = new THREE.Group(); g.add(o); return g; };

// =====================================================================================================================
// TIMELINE — reel seconds (the sound script reads the same numbers)
// =====================================================================================================================
export const T = { hear: 1.1, rise0: 1.4, rise1: 2.0, walk0: 1.88, walk1: 2.55, reach: 2.45, open0: 3.3, open1: 3.85, step0: 3.55, step1: 4.0, hop: 10.25, cut: 12.13 };   // measured from the reel at 4 fps
window.T_CUES = T;

// =====================================================================================================================
// THE ROOM — the reel's layout: back wall ahead (sofa, two prints), left wall with the front door near the corner and a
// frosted-glass hall door nearer the camera, a raked ceiling rising to the right, laminate floor, black media unit bottom right
// =====================================================================================================================
const ROOM = new THREE.Group(); scene.add(ROOM);
const XL = -1.9, XR = 3.3, ZB = -2.2, ZF = 3.8;                      // walls
const CH = (x) => lerp(2.45, 3.25, (x - XL) / (XR - XL));            // ceiling height rises to the right (vaulted)
const wallM = new THREE.MeshStandardMaterial({ color: 0xf1f1ef, roughness: 0.9, normalMap: tex("kit/ph/white_plaster_02/white_plaster_02_nor_gl_1k.jpg", false, 2, 1.2), normalScale: new THREE.Vector2(0.15, 0.15) });
const wallM2 = wallM;
const floorM = pbr("laminate_floor_03", 2.2, 3.4, "1k", { roughness: 0.7 }); floorM.map = tex("assets/floor_grey.jpg", true, 2.2, 3.4);   // the reel's grey laminate: Poly Haven laminate, desaturated
const fl = new THREE.Mesh(new THREE.PlaneGeometry(XR - XL, ZF - ZB), floorM); fl.rotation.x = -PI / 2; fl.position.set((XL + XR) / 2, 0, (ZB + ZF) / 2); fl.receiveShadow = true; ROOM.add(fl);
{ // ceiling: a sloped plane from the left wall (2.45 m) to the right (3.25 m), popcorn plaster
  const w = Math.hypot(XR - XL, CH(XR) - CH(XL)); const c = new THREE.Mesh(new THREE.PlaneGeometry(w, ZF - ZB), new THREE.MeshStandardMaterial({ color: 0xe6e5e2, roughness: 1, normalMap: tex("kit/ph/white_plaster_02/white_plaster_02_nor_gl_1k.jpg", false, 5, 5), normalScale: new THREE.Vector2(0.6, 0.6) }));
  c.rotation.order = "ZXY"; c.rotation.x = PI / 2; c.rotation.z = Math.atan2(CH(XR) - CH(XL), XR - XL); c.position.set((XL + XR) / 2, (CH(XL) + CH(XR)) / 2, (ZB + ZF) / 2); c.receiveShadow = true; ROOM.add(c); }
// back wall: a trapezoid under the sloped ceiling
const trap = (x0, x1, y0f, y1f) => { const s = new THREE.Shape(); s.moveTo(x0, 0); s.lineTo(x1, 0); s.lineTo(x1, y1f); s.lineTo(x0, y0f); s.closePath(); return new THREE.ShapeGeometry(s); };
{ const g = trap(XL, XR, CH(XL), CH(XR)); const uv = g.attributes.uv, p = g.attributes.position; for (let i = 0; i < p.count; i++) uv.setXY(i, (p.getX(i) - XL) / 2.6, p.getY(i) / 2.6);
  const m = new THREE.Mesh(g, wallM); m.position.z = ZB; m.receiveShadow = true; ROOM.add(m); }
// right wall (mostly off frame) and front wall behind the camera
box(0.1, 3.4, ZF - ZB, wallM, XR + 0.05, 1.7, (ZB + ZF) / 2, ROOM); box(XR - XL, 3.4, 0.1, wallM, (XL + XR) / 2, 1.7, ZF + 0.05, ROOM);
// left wall with two openings: the FRONT DOOR (z −1.78…−0.88) and the hall door (z 0.25…1.15); wall height CH(XL)
const DZ0 = -1.78, DZ1 = -0.88, DH = 2.03, HZ0 = 0.25, HZ1 = 1.15;
const lw = (z0, z1, y0, y1) => { const b = box(0.12, y1 - y0, z1 - z0, wallM2, XL - 0.06, (y0 + y1) / 2, (z0 + z1) / 2, ROOM); return b; };
lw(ZB, DZ0, 0, CH(XL)); lw(DZ1, HZ0, 0, CH(XL)); lw(HZ1, ZF, 0, CH(XL)); lw(DZ0, DZ1, DH, CH(XL)); lw(HZ0, HZ1, DH, CH(XL));
// trim: white painted casing round both openings, skirting boards
const trimM = new THREE.MeshStandardMaterial({ color: 0xf6f5f2, roughness: 0.4 });
for (const [z0, z1] of [[DZ0, DZ1], [HZ0, HZ1]]) { box(0.03, DH + 0.07, 0.07, trimM, XL + 0.015, (DH + 0.07) / 2, z0 - 0.035, ROOM); box(0.03, DH + 0.07, 0.07, trimM, XL + 0.015, (DH + 0.07) / 2, z1 + 0.035, ROOM); box(0.03, 0.07, z1 - z0 + 0.14, trimM, XL + 0.015, DH + 0.035, (z0 + z1) / 2, ROOM);
  box(0.12, DH, 0.02, trimM, XL - 0.06, DH / 2, z0 + 0.01, ROOM); box(0.12, DH, 0.02, trimM, XL - 0.06, DH / 2, z1 - 0.01, ROOM); box(0.12, 0.02, z1 - z0, trimM, XL - 0.06, DH - 0.01, (z0 + z1) / 2, ROOM); }
for (const [z0, z1] of [[ZB, DZ0 - 0.07], [DZ1 + 0.07, HZ0 - 0.07], [HZ1 + 0.07, ZF]]) box(0.015, 0.09, z1 - z0, trimM, XL + 0.008, 0.045, (z0 + z1) / 2, ROOM);
box(XR - XL, 0.09, 0.015, trimM, (XL + XR) / 2, 0.045, ZB + 0.008, ROOM);
// the hall door: a frosted-glass panel door, closed
{ const gM = new THREE.MeshPhysicalMaterial({ color: 0xdfe6ea, roughness: 0.35, transmission: 0.6, thickness: 0.01, transparent: true, opacity: 0.85 });
  const fM = new THREE.MeshStandardMaterial({ color: 0xe9e9e6, roughness: 0.35 });
  const zc = (HZ0 + HZ1) / 2; box(0.035, DH - 0.01, HZ1 - HZ0 - 0.01, fM, XL - 0.03, DH / 2, zc, ROOM);
  const gp = new THREE.Mesh(new THREE.PlaneGeometry(HZ1 - HZ0 - 0.2, DH - 0.25), gM); gp.rotation.y = PI / 2; gp.position.set(XL - 0.01, DH / 2 + 0.03, zc); ROOM.add(gp);
  const hl = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.22, 16), new THREE.MeshStandardMaterial({ color: 0x2a2a2a, metalness: 0.8, roughness: 0.3 })); hl.position.set(XL + 0.03, 1.0, HZ1 - 0.07); ROOM.add(hl); }

// THE FRONT DOOR — white six-panel door on real hinges (pivot at the back edge), knob + deadbolt, opens into the room
const DOOR = new THREE.Group(); DOOR.position.set(XL - 0.02, 0, DZ0 + 0.005); ROOM.add(DOOR);
const DW = DZ1 - DZ0 - 0.01, DT = 0.044;
{ const dM = new THREE.MeshStandardMaterial({ color: 0xf7f6f3, roughness: 0.38 });
  box(DT, DH - 0.012, DW, dM, 0, (DH - 0.012) / 2, DW / 2, DOOR);
  // raised panels both faces: 2 × 3 grid, each a bevelled rectangle
  for (const s of [1, -1]) for (const [zc, yc, w, h] of [[0.25, 1.62, 0.3, 0.6], [0.62, 1.62, 0.3, 0.6], [0.25, 0.98, 0.3, 0.42], [0.62, 0.98, 0.3, 0.42], [0.25, 0.42, 0.3, 0.6], [0.62, 0.42, 0.3, 0.6]]) {
    const z = zc * DW / 0.87; box(0.008, h, w, dM, s * (DT / 2 + 0.004), yc, z, DOOR); box(0.004, h + 0.04, 0.012, dM, s * (DT / 2 + 0.002), yc, z - w / 2 - 0.01, DOOR); box(0.004, h + 0.04, 0.012, dM, s * (DT / 2 + 0.002), yc, z + w / 2 + 0.01, DOOR);
    box(0.004, 0.012, w + 0.04, dM, s * (DT / 2 + 0.002), yc - h / 2 - 0.01, z, DOOR); box(0.004, 0.012, w + 0.04, dM, s * (DT / 2 + 0.002), yc + h / 2 + 0.01, z, DOOR); }
  const nM = new THREE.MeshStandardMaterial({ color: 0xb9b4a8, metalness: 1, roughness: 0.28 });
  const prof = [[0, 0], [0.026, 0], [0.026, 0.004], [0.012, 0.012], [0.01, 0.035], [0.02, 0.045], [0.029, 0.058], [0.027, 0.07], [0.012, 0.078], [0, 0.079]].map(([r, y]) => new THREE.Vector2(r, y));
  for (const s of [1, -1]) { const k = new THREE.Mesh(new THREE.LatheGeometry(prof, 32), nM); k.rotation.z = -s * PI / 2; k.position.set(s * DT / 2, 0.95, DW - 0.07); k.castShadow = true; DOOR.add(k);
    const db = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.03, 0.012, 32), nM); db.rotation.z = PI / 2; db.position.set(s * (DT / 2 + 0.006), 1.12, DW - 0.07); DOOR.add(db); }
  for (const y of [0.25, 1.0, 1.75]) box(0.004, 0.1, 0.03, nM, DT / 2, y, 0.0, DOOR); }
{ const aM = new THREE.MeshStandardMaterial({ color: 0x2a2a2c, metalness: 0.6, roughness: 0.4 }), gM = new THREE.MeshPhysicalMaterial({ color: 0x0c0f14, roughness: 0.05, metalness: 0, transparent: true, opacity: 0.35, clearcoat: 1, depthWrite: false });
  const x = XL - 0.13, zc = (DZ0 + DZ1) / 2, w = DZ1 - DZ0 - 0.02;   // the glass storm door he presses against (the reel's door has one)
  box(0.03, DH - 0.02, 0.05, aM, x, DH / 2, DZ0 + 0.035, ROOM); box(0.03, DH - 0.02, 0.05, aM, x, DH / 2, DZ1 - 0.035, ROOM);
  for (const y of [0.06, 0.95, 1.05, DH - 0.06]) box(0.03, y < 0.1 || y > 2 ? 0.1 : 0.03, w, aM, x, y, zc, ROOM);
  for (const y of [0.55, 1.45]) box(0.015, 0.018, w, aM, x + 0.01, y, zc, ROOM);
  const g = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.08, DH - 0.2), gM); g.rotation.y = PI / 2; g.position.set(x, DH / 2, zc); ROOM.add(g);
  box(0.03, 0.14, 0.03, aM, x + 0.03, 1.0, DZ1 - 0.08, ROOM); }
export const KNOB = () => DOOR.localToWorld(V(DT / 2 + 0.07, 0.95, DW - 0.07));
const doorAng = (t) => PI * 0.52 * smooth(prog(t, T.open0, T.open1)) + 0.03 * Math.sin(prog(t, T.open1, T.open1 + 0.5) * PI);

// the black leather sofa on the back wall; he lounges on its left end
const SOFA = fit(await glb(ph("sofa_02")), 2.5, "x"); SOFA.position.set(1.45, 0, ZB + 0.55); ROOM.add(SOFA);
const SB = new THREE.Box3().setFromObject(SOFA);
SOFA.traverse((m) => { if (m.isMesh && m.material) { m.material = m.material.clone(); if (m.material.color) m.material.color.multiplyScalar(0.55); } });
// two framed prints above it — our own art: a pickup at sunset, and a lake cabin
const artA = H.canvasTex(512, 640, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, "#f0a35c"); gr.addColorStop(0.5, "#f6d39a"); gr.addColorStop(0.51, "#3b6f8f"); gr.addColorStop(1, "#1f3c52"); g.fillStyle = gr; g.fillRect(0, 0, w, h);
  g.fillStyle = "#ffe9b8"; g.beginPath(); g.arc(w * 0.5, h * 0.5, 70, PI, 0); g.fill(); g.fillStyle = "#c2412d"; g.fillRect(w * 0.18, h * 0.6, w * 0.52, h * 0.1); g.fillRect(w * 0.42, h * 0.52, w * 0.2, h * 0.09); g.fillStyle = "#1b1b1b"; g.beginPath(); g.arc(w * 0.3, h * 0.71, 26, 0, 2 * PI); g.arc(w * 0.6, h * 0.71, 26, 0, 2 * PI); g.fill();
  g.fillStyle = "#9fd2ef"; g.fillRect(w * 0.47, h * 0.535, w * 0.11, h * 0.05); g.font = "bold 54px sans-serif"; g.fillStyle = "#fff4dc"; g.textAlign = "center"; g.fillText("ROUTE 9", w / 2, h * 0.9); });
const artB = H.canvasTex(512, 640, (g, w, h) => { g.fillStyle = "#e8f2f1"; g.fillRect(0, 0, w, h); g.fillStyle = "#79b7c9"; g.fillRect(0, h * 0.55, w, h * 0.45); g.fillStyle = "#2f5d47";
  for (let i = 0; i < 9; i++) { const x = i * w / 8; g.beginPath(); g.moveTo(x - 40, h * 0.56); g.lineTo(x, h * (0.3 + 0.1 * hash(i))); g.lineTo(x + 40, h * 0.56); g.fill(); }
  g.fillStyle = "#b0563e"; g.fillRect(w * 0.6, h * 0.45, 90, 70); g.fillStyle = "#5b2a1f"; g.beginPath(); g.moveTo(w * 0.6 - 10, h * 0.45); g.lineTo(w * 0.6 + 45, h * 0.39); g.lineTo(w * 0.6 + 100, h * 0.45); g.fill();
  g.strokeStyle = "rgba(255,255,255,.6)"; g.lineWidth = 3; for (let i = 0; i < 8; i++) { g.beginPath(); g.moveTo(40 + 50 * i, h * (0.65 + 0.03 * i)); g.lineTo(110 + 50 * i, h * (0.65 + 0.03 * i)); g.stroke(); } });
for (const [x, y, w, h, map] of [[0.55, 1.55, 0.42, 0.54, artA], [1.22, 1.6, 0.52, 0.66, artB]]) { box(w + 0.05, h + 0.05, 0.025, new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.5 }), x, y, ZB + 0.013, ROOM);
  const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map, roughness: 0.35 })); p.position.set(x, y, ZB + 0.027); ROOM.add(p); }
// robot vacuum parked at the wall, a round dark rug by the door
{ const g = new THREE.Group(); const top = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.085, 48), new THREE.MeshStandardMaterial({ color: 0xf0f0ee, roughness: 0.3 })); top.position.y = 0.05;
  const bump = new THREE.Mesh(new THREE.CylinderGeometry(0.172, 0.172, 0.03, 48), new THREE.MeshStandardMaterial({ color: 0x222222, roughness: 0.6 })); bump.position.y = 0.03;
  const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.012, 32), new THREE.MeshStandardMaterial({ color: 0x9a9a9a, metalness: 0.6, roughness: 0.3 })); lid.position.set(0, 0.098, 0.06);
  g.add(top, bump, lid); g.traverse((m) => m.isMesh && (m.castShadow = m.receiveShadow = true)); g.position.set(-0.35, 0, ZB + 0.22); ROOM.add(g); }
{ const rT = H.canvasTex(512, 512, (g, w) => { g.fillStyle = "#26282b"; g.beginPath(); g.arc(w / 2, w / 2, w / 2 - 2, 0, 2 * PI); g.fill(); for (let k = 0; k < 9000; k++) { g.fillStyle = `rgba(255,255,255,${hash(k) * 0.05})`; g.fillRect(hash(k, 2) * w, hash(k, 3) * w, 2, 2); } });
  const rug = new THREE.Mesh(new THREE.CircleGeometry(0.62, 64), new THREE.MeshStandardMaterial({ map: rT, roughness: 1, transparent: true, alphaTest: 0.5 })); rug.rotation.x = -PI / 2; rug.position.set(-1.15, 0.005, -0.25); rug.receiveShadow = true; ROOM.add(rug); }
// ceiling fan, top right of frame
{ const F = fit(await glb(ph("ceiling_fan")), 1.25, "x"); const fb = new THREE.Box3().setFromObject(F); F.position.set(1.9, CH(1.9) - (fb.max.y - fb.min.y) - 0.01, 0.8); ROOM.add(F); }
// lights: warm ceiling light + fan light, cool fill from the hall glass, and the night porch light outside the door
const L1 = new THREE.PointLight(0xffe2c0, 9, 14, 1.3); L1.position.set(0.5, 2.1, 0.6); L1.castShadow = true; L1.shadow.mapSize.set(1024, 1024); L1.shadow.bias = -0.0006; scene.add(L1);
const L2 = new THREE.PointLight(0xffe6cc, 4, 10, 1.6); L2.position.set(1.6, 2.2, 1.6); scene.add(L2);

// OUTSIDE THE FRONT DOOR — night: porch slab, step, lawn, the porch light; headlight wash sweeps by once the truck runs
const OUT = new THREE.Group(); scene.add(OUT);
box(1.6, 0.12, 2.2, pbr("concrete_floor_worn_001", 1.5, 2), XL - 0.95, -0.06, (DZ0 + DZ1) / 2, OUT);
const lawn = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), pbr("sparse_grass", 12, 12, "2k", { color: 0x5a6a50 })); lawn.rotation.x = -PI / 2; lawn.position.set(XL - 16, -0.2, 0); lawn.receiveShadow = true; OUT.add(lawn);
{ const skyT = H.canvasTex(1024, 512, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, "#04070f"); gr.addColorStop(0.75, "#101a2c"); gr.addColorStop(1, "#16202e"); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.fillStyle = "#03050a"; g.beginPath(); g.moveTo(0, h); for (let x = 0; x <= w; x += 6) g.lineTo(x, h * (0.7 - 0.13 * hash(Math.floor(x / 20), 1))); g.lineTo(w, h); g.fill(); });
  const sky = new THREE.Mesh(new THREE.PlaneGeometry(40, 14), new THREE.MeshBasicMaterial({ map: skyT, fog: false })); sky.rotation.y = PI / 2; sky.position.set(XL - 18, 5, -1); OUT.add(sky); }
const PORCH = new THREE.PointLight(0xffc27a, 6, 6, 1.6); PORCH.position.set(XL - 0.35, 2.15, DZ1 + 0.35); scene.add(PORCH);
const HEAD = new THREE.SpotLight(0xf2f4ff, 0, 30, 0.5, 0.7, 1.2); HEAD.position.set(XL - 9, 0.8, -6); HEAD.target.position.set(XL - 0.5, 0.9, -1.3); scene.add(HEAD, HEAD.target);

// =====================================================================================================================
// THE MAN — Rocketbox avatar in the reel's outfit: cream tee + green pyjama pants (our own recolour of the texture)
// =====================================================================================================================
const MAN = await person("rb-red", "man");
MAN.cl.walk = await MAN.clip("rocketbox/m_walk_fast_01");
{ const nt = texL.load("assets/man_body.jpg"); TEXP.push(new Promise((r) => { const i = setInterval(() => { if (nt.image && nt.image.complete !== false) { clearInterval(i); r(); } }, 30); }));
  MAN.root.traverse((m) => { if (!m.isMesh) return; for (const mt of [].concat(m.material)) if (mt.map && /body_color/.test(mt.map.image?.src || mt.map.name || "") ) { nt.flipY = mt.map.flipY; nt.colorSpace = mt.map.colorSpace; nt.wrapS = mt.map.wrapS; nt.wrapT = mt.map.wrapT; mt.map = nt; mt.needsUpdate = true; } }); }
// a phone in his hands while he lounges
const PHONE = new THREE.Group(); scene.add(PHONE);
{ const cM = new THREE.MeshStandardMaterial({ color: 0x23324a, roughness: 0.7 }), pM = new THREE.MeshStandardMaterial({ color: 0xf1ece0, roughness: 0.9 });   // an open paperback
  for (const s of [-1, 1]) { const h = new THREE.Group(); h.rotation.y = s * 0.32; const c = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.2, 0.003), cM); c.position.set(s * 0.065, 0, -0.008); const pg = new THREE.Mesh(new THREE.BoxGeometry(0.125, 0.192, 0.012), pM); pg.position.set(s * 0.064, 0, 0); h.add(c, pg); PHONE.add(h); } }

const SEAT = V(SB.min.x + 0.5, 0, SB.min.z + 0.72), SEAT_YAW = 0.55;     // left end, angled toward the TV (front right)
const UP = V(SB.min.x + 0.3, 0, SB.max.z + 0.38);                         // where he stands after getting up
const DOORWAY = V(XL + 0.32, 0, (DZ0 + DZ1) / 2 + 0.05);                    // stood in the opening, facing out (−x)
const PRE = V(XL + 0.62, 0, DZ1 - 0.12);                                    // in front of the closed door, reaching the knob
function sitPose(P, k, recline = 1) {
  // reel: near (left) leg stretched out long toward the floor, far leg bent with the foot planted
  rot(P, "Bip01 L Thigh", -1.25 * k, 0, 0.18 * k); rot(P, "Bip01 R Thigh", -1.0 * k, 0, -0.2 * k);
  rot(P, "Bip01 L Calf", 0.18 * k, 0, 0); rot(P, "Bip01 R Calf", 1.05 * k, 0, 0); rot(P, "Bip01 L Foot", -0.25 * k, 0, 0);
  rot(P, "Bip01 Spine", -0.32 * k * recline, 0, 0.2 * k * recline); rot(P, "Bip01 Spine1", -0.12 * k * recline, 0, 0.08 * k * recline);
}
function lapHands(P, k, t) { if (k <= 0) return; P.root.updateMatrixWorld(true); const fw = V(0, 0, 1).applyQuaternion(P.root.quaternion), rt = V(-1, 0, 0).applyQuaternion(P.root.quaternion);
  const sp = P.wpos("Bip01 Spine2"); const c = sp.clone().addScaledVector(fw, 0.36).add(V(0, -0.06, 0));
  PHONE.position.copy(c).add(V(0, 0.03, 0)); PHONE.quaternion.setFromRotationMatrix(new THREE.Matrix4().lookAt(V(), fw.clone().multiplyScalar(-1).add(V(0, 1.4, 0)), V(0, 1, 0))).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0, PI, 0)));
  for (const [sd, s] of [["L", -1], ["R", 1]]) { const w0 = P.wpos(`Bip01 ${sd} Hand`); const tg = c.clone().addScaledVector(rt, s * 0.12).add(V(0, -0.02 + 0.004 * Math.sin(t * 3 + s), 0));
    handTo(P, sd, w0.lerp(tg, k), fw.clone().add(V(0, 0.6, 0)), V(0, 1, 0).add(fw.clone().multiplyScalar(-0.5)), rt.clone().multiplyScalar(s * 0.8).add(V(0, -1, 0))); curl(P, sd, 0.45 * k); } }
const yawTo = (a, b) => Math.atan2(b.x - a.x, b.z - a.z);
const ang = (a, b, k) => { let d = b - a; while (d > PI) d -= 2 * PI; while (d < -PI) d += 2 * PI; return a + d * k; };

// DOOR KEYS (reel, 4 fps read): [t, L hand, lean, R hand, ?, spine lean, step back (m), knee bend]; hand = [mode, y, z]:
// "g" = palm on the storm-door glass/frame at height y, z;  "c" = fists at the chest;  "f" = hand at the face;  "s" = hanging at the side
const G = (y, z) => ["g", y, z], S = ["s", 0, 0], C = ["c", 0, 0], F = ["f", 0, 0];
const DOORKEYS = [
  [3.85, G(1.5, -0.98), 0, S, 0, 0.1, 0, 0],
  [4.05, G(1.55, -0.98), 0, S, 0, 0.18, 0, 0],      // left palm to the glass, right arm still down
  [4.8, G(1.72, -1.0), 0, G(1.25, -1.3), 0, 0.22, 0, 0],
  [5.2, G(1.75, -1.0), 0, G(1.98, -1.5), 0, 0.25, 0, 0],   // right hand up on the frame top, leaning in
  [6.0, G(1.72, -1.02), 0, G(1.98, -1.5), 0, 0.32, 0, 0],  // head close to the glass
  [7.3, G(1.75, -1.0), 0, G(1.98, -1.5), 0, 0.26, 0, 0],
  [7.7, G(1.86, -1.0), 0, G(2.0, -1.48), 0, 0.24, 0, 0],   // both hands high
  [8.3, G(1.3, -1.05), 0, G(1.32, -1.45), 0, 0.2, 0, 0],   // both drop to chest height on the glass
  [9.1, G(1.3, -1.05), 0, F, 0, 0.18, 0, 0],               // right hand to his face: it's really going
  [9.8, G(1.32, -1.05), 0, F, 0, 0.18, 0, 0],
  [10.05, F, 0, F, 0, 0.2, 0, 0],                           // reel 9.9–10.1: both hands up by his face at the glass
  [10.25, C, 0, C, 0, 0.04, 0.3, 0.1],                      // steps back, fists at the chest…
  [11.0, C, 0, C, 0, 0.04, 0.32, 0.1],                      // …and bounces on his knees, heels down, no jump (BOUNCE below)
  [11.25, G(1.65, -1.02), 0, G(1.8, -1.45), 0, 0.22, 0.05, 0],   // straight back to the glass, hands up
  [11.5, G(1.72, -1.0), 0, G(1.92, -1.48), 0, 0.24, 0, 0],
  [11.68, C, 0, C, 0, 0.06, 0.16, 0.1],                     // fists back to the chest, bouncing again to the cut
  [12.4, C, 0, C, 0, 0.06, 0.18, 0.1],
  [12.8, G(1.7, -1.0), 0, G(2.0, -1.48), 0, 0.22, 0, 0],
  [20, G(1.7, -1.0), 0, G(2.0, -1.48), 0, 0.22, 0, 0]];
const kv = (K, t) => { if (t <= K[0][0]) return K[0][1]; for (let i = 1; i < K.length; i++) if (t <= K[i][0]) return lerp(K[i - 1][1], K[i][1], smooth((t - K[i - 1][0]) / (K[i][0] - K[i - 1][0]))); return K[K.length - 1][1]; };
const RISE_Y = [[1.4, -0.47], [1.6, -0.42], [1.76, -0.3], [1.92, -0.1], [2.08, 0]];        // hips: cushion → crouch → standing
const RISE_LEAN = [[1.4, 0], [1.58, 0.75], [1.76, 1.0], [1.95, 0.45], [2.15, 0.08]];        // torso forward (rad, spread over the spine)
const RISE_CROUCH = [[1.45, 0], [1.62, 0.6], [1.76, 1.0], [1.95, 0.35], [2.1, 0]];         // knees bent while he pushes off
// excited knee-bounce read off the reel at 15 fps: ~0.24 s per dip, heels stay down; 4 dips after the step back, 2–3 before the cut
const BOUNCE = (t) => { const w = (a, b) => smooth(prog(t, a, a + 0.08)) * (1 - smooth(prog(t, b - 0.08, b))); const amp = Math.max(w(10.28, 11.08), w(11.66, 12.6));
  return amp * 0.5 * (1 - Math.cos(2 * PI * (t - 10.28) / 0.24)); };
function manAt(t) {
  MAN.root.visible = true;
  const outLook = V(XL - 6, 0.9, -2.5);
  if (t < T.rise0) {                                       // lounging; at 1.15 his head snaps to the door
    base(MAN, t + 2, { pos: SEAT.clone().add(V(0, -0.47, 0)), yaw: SEAT_YAW });
    sitPose(MAN, 1); lapHands(MAN, 1, t); PHONE.visible = true;
    const h = smooth(prog(t, T.hear, T.hear + 0.18)); lookAt(MAN, h > 0 ? V(XL, 1.2, -1.2) : MAN.wpos("Bip01 Head").add(V(0.2, -0.6, 0.6)), 1);
    return;
  }
  // rise → turn → hurry to the door (blend sitting → standing → fast walk), root along a smooth path
  const kR = smooth(prog(t, T.rise0, T.rise1)), kW = prog(t, T.walk0, T.walk1);
  let pos, yaw, layers;
  if (t < T.walk1) {
    const p1 = SEAT.clone().lerp(UP, smooth(prog(t, T.rise0 + 0.12, T.walk0)));
    const path = (u) => { const a = UP, c = V(UP.x - 0.9, 0, UP.z + 0.25), b = PRE; return a.clone().multiplyScalar((1 - u) ** 2).add(c.clone().multiplyScalar(2 * u * (1 - u))).add(b.clone().multiplyScalar(u * u)); };
    const u = smooth(kW); pos = kW > 0 ? path(u) : p1; pos.y = kv(RISE_Y, t);
    const tgt = path(Math.min(1, u + 0.05)); const yW = yawTo(pos, tgt);
    yaw = ang(SEAT_YAW, kW > 0.02 ? yW : ang(SEAT_YAW, -PI / 2 - 0.3, kR), smooth(prog(t, T.rise0 + 0.2, T.walk0 + 0.25)));
    const wW = smooth(prog(t, T.walk0, T.walk0 + 0.25)) * (1 - smooth(prog(t, T.walk1 - 0.25, T.walk1)));
    layers = [[MAN.cl.idle, t + 2, 1 - wW + 1e-3], [MAN.cl.walk, (t - T.walk0) * 1.4, wW]];
  } else if (t < T.step0) { pos = PRE.clone(); yaw = ang(-PI / 2 - 0.3, -PI / 2, smooth(prog(t, T.walk1, T.reach + 0.5))); layers = [[MAN.cl.idle, t + 2, 1]]; }
  else { const k = smooth(prog(t, T.step0, T.step1)); pos = PRE.clone().lerp(DOORWAY, k); pos.y = 0.03 * Math.sin(k * PI); yaw = -PI / 2;
    const K = DOORKEYS; let a = 0; while (a < K.length - 2 && t > K[a + 1][0]) a++; const u = smooth(clamp((t - K[a][0]) / (K[a + 1][0] - K[a][0])));
    pos.x += lerp(K[a][6], K[a + 1][6], u); pos.y -= 0.16 * (lerp(K[a][7], K[a + 1][7], u) + 0.42 * BOUNCE(t)); layers = [[MAN.cl.idle, t + 2, 1]]; }
  base(MAN, t, { pos, yaw, layers });
  if (kR < 1) {   // reel 1.4–2.05: weight forward, deep lunge off the cushion (head low, knees bent), then up into the first stride
    const sk = 1 - smooth(prog(t, T.rise0, T.rise0 + 0.3)), lean = kv(RISE_LEAN, t), cr = kv(RISE_CROUCH, t);
    sitPose(MAN, sk, sk); rot(MAN, "Bip01 Spine", 0.4 * lean, 0, 0); rot(MAN, "Bip01 Spine1", 0.45 * lean, 0, 0); rot(MAN, "Bip01 Spine2", 0.2 * lean, 0, 0); rot(MAN, "Bip01 Neck", -0.45 * lean, 0, 0);
    if (cr > 0) { rot(MAN, "Bip01 L Thigh", -1.15 * cr, 0, 0.1 * cr); rot(MAN, "Bip01 R Thigh", -0.7 * cr, 0, -0.1 * cr); rot(MAN, "Bip01 L Calf", 1.25 * cr, 0, 0); rot(MAN, "Bip01 R Calf", 1.0 * cr, 0, 0); rot(MAN, "Bip01 L Foot", -0.3 * cr, 0, 0); } }   // reel 1.5–1.9: big forward lunge off the cushion, head low
  if (kR < 0.35) lapHands(MAN, 1 - kR / 0.35, t); else { PHONE.position.copy(SEAT).add(V(0.15, 0.47, 0.05)); PHONE.quaternion.setFromEuler(new THREE.Euler(-PI / 2, 0, 0.6)); }   // dropped on the cushion
  // the knob: left hand reaches, turns, pulls the door open along its arc, lets go
  const reach = smooth(prog(t, T.reach, T.open0)) * (1 - smooth(prog(t, T.open1 - 0.1, T.open1 + 0.2)));
  const inDoor = t > T.step0 ? smooth(prog(t, T.step0 + 0.2, T.step1 + 0.3)) : 0;
  if (reach > 0) { const w0 = MAN.wpos("Bip01 L Hand"); handTo(MAN, "L", w0.lerp(KNOB().add(V(0.04, 0, 0)), reach), V(-1, 0, 0), V(0, 0, -1), V(0.3, -1, 0.5)); curl(MAN, "L", 0.85 * reach); rot(MAN, "Bip01 Spine1", 0.12 * reach, 0.15 * reach, 0); }
  if (inDoor > 0) {                                          // at the storm-door glass: every hand / lean / knee key read off the reel
    const K = DOORKEYS; let a = 0; while (a < K.length - 2 && t > K[a + 1][0]) a++; const A = K[a], B = K[a + 1], u = smooth(clamp((t - A[0]) / (B[0] - A[0])));
    const L_ = (i) => lerp(A[i], B[i], u);
    const bn = BOUNCE(t), lean = L_(5) + 0.08 * bn, knee = L_(7) + 0.42 * bn;
    rot(MAN, "Bip01 Spine1", lean * inDoor, 0.06 * Math.sin(t * 0.9) * inDoor, 0); rot(MAN, "Bip01 Spine2", 0.5 * lean * inDoor, 0, 0);
    if (knee > 0) { for (const sd of ["L", "R"]) { rot(MAN, `Bip01 ${sd} Thigh`, -0.9 * knee, 0, 0); rot(MAN, `Bip01 ${sd} Calf`, 1.6 * knee, 0, 0); rot(MAN, `Bip01 ${sd} Foot`, -0.7 * knee, 0, 0); } }
    const hd = MAN.wpos("Bip01 Head"), fw = V(-1, 0, 0);
    const tgt = (m, y, z, sd) => m === "g" ? V(XL - 0.1, y, z) : m === "f" ? hd.clone().addScaledVector(fw, 0.16).add(V(0, -0.08, sd === "L" ? 0.05 : -0.05))
      : m === "c" ? hd.clone().addScaledVector(fw, 0.3).add(V(0, -0.42 + 0.05 * bn, sd === "L" ? 0.1 : -0.1)) : null;
    for (const [sd, i, pole] of [["L", 1, V(0.2, -1, 0.8)], ["R", 3, V(0.2, -1, -0.8)]]) {
      const ma = A[i], mb = B[i], pa = tgt(ma[0], ma[1], ma[2], sd), pb = tgt(mb[0], mb[1], mb[2], sd); const w0 = MAN.wpos(`Bip01 ${sd} Hand`);
      const p0 = pa || w0, p1 = pb || w0, wgt = (pa ? 1 - u : 0) + (pb ? u : 0); if (wgt <= 0.001) continue;
      const tp = p0.clone().lerp(p1, u); tp.y += 0.015 * Math.sin(t * 2.3 + i);
      const flat = (ma[0] === "g" || mb[0] === "g"); handTo(MAN, sd, w0.lerp(tp, wgt * inDoor), flat ? V(0, 1, 0) : V(-0.3, 1, 0), flat ? V(1, 0, 0) : V(0, 0, sd === "L" ? -1 : 1), pole);
      curl(MAN, sd, (flat ? 0.15 : 0.85) * inDoor); }
    lookAt(MAN, outLook.clone().add(V(0, 0, 2.0 * Math.sin(t * 0.5))), inDoor);
  } else if (t >= T.rise0) lookAt(MAN, V(XL, 1.3, -1.3), 1);
}

// =====================================================================================================================
// HUD — the heading, top centre, in the reel's plain white caption style
// =====================================================================================================================
{ const st = document.createElement("style"); st.textContent = '@font-face{font-family:"IGCap";src:url("assets/figtree-var.woff2") format("woff2");font-weight:300 900}'; document.head.appendChild(st); await document.fonts.load('750 75px "IGCap"'); }
// the reel's caption, measured against its frames (overlay-checked at 720p): bold geometric grotesque (Figtree, OFL — the free
// look-alike of the app's caption face), white with a thin solid dark outline, same size, line breaks, line pitch and position
hudEl("cap", `<div style="width:1080px;text-align:center;font:750 75px/90px IGCap;letter-spacing:-0.6px;color:#fff;text-shadow:2.40px 0.00px 0 rgba(0,0,0,.85),2.22px 0.92px 0 rgba(0,0,0,.85),1.70px 1.70px 0 rgba(0,0,0,.85),0.92px 2.22px 0 rgba(0,0,0,.85),0.00px 2.40px 0 rgba(0,0,0,.85),-0.92px 2.22px 0 rgba(0,0,0,.85),-1.70px 1.70px 0 rgba(0,0,0,.85),-2.22px 0.92px 0 rgba(0,0,0,.85),-2.40px 0.00px 0 rgba(0,0,0,.85),-2.22px -0.92px 0 rgba(0,0,0,.85),-1.70px -1.70px 0 rgba(0,0,0,.85),-0.92px -2.22px 0 rgba(0,0,0,.85),-0.00px -2.40px 0 rgba(0,0,0,.85),0.92px -2.22px 0 rgba(0,0,0,.85),1.70px -1.70px 0 rgba(0,0,0,.85),2.22px -0.92px 0 rgba(0,0,0,.85)">POV: someone’s stealing<br>your truck but you’re excited<br>to see it finally start</div>`, { left: "0px", top: "288px" });

await Promise.all([...TEXP, ...HTEXP]);
H.frame("Now you know", async (t) => {
  H.cam.up.set(0, 1, 0); if (H.cam.near !== 0.03) { H.cam.near = 0.03; H.cam.far = 120; H.cam.updateProjectionMatrix(); }
  scene.fog = null; H.r.toneMappingExposure = 0.95; H.grade.uniforms.uVig.value = 0.18; H.bokeh && (H.bokeh.enabled = false);
  H.key.color.set(0xffffff); H.key.intensity = 0.0; H.key.castShadow = false;
  H.hemi.color.set(0xfff6ea); H.hemi.groundColor.set(0x5a534c); H.hemi.intensity = 0.55; H.envK.value = 0.35; H.rimA.intensity = 0; H.rimB.intensity = 0;
  DOOR.rotation.y = doorAng(t);
  HEAD.intensity = t > T.open1 ? 40 * (0.6 + 0.4 * Math.sin(t * 0.7)) : 0; HEAD.position.z = -6 + 4 * Math.sin((t - T.open1) * 0.25);
  manAt(t);
  // locked-off phone on a shelf in the front-right corner, slight handheld-free drift only from the stabiliser (none)
  H.look(V(2.25, 1.85, 2.45), V(-0.35, 1.0, -1.6), 72);
  hudShow("cap", t < T.cut + 0.05 ? 1 : 0);
});
await H.ready();
