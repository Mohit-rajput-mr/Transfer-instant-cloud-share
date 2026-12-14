// "Keep the change" — the world: a mansion porch at night and a pizza shop, built at real size (metres).
// Textures and props: Poly Haven (CC0). People: Microsoft Rocketbox (MIT) with their facial blendshapes (ARKit + visemes).
// Everything else (pizza box, bag, bucket, coins, phones, magnet, receipt, dough, cap) is built here.
import { THREE, H, RoundedBoxGeometry } from "./kit/hd.js";
import { GLTFLoader } from "./kit/lib/jsm/loaders/GLTFLoader.js";
import { RGBELoader } from "./kit/lib/jsm/loaders/RGBELoader.js";
const { V } = H;
export const scene = H.scene;
H.floor.visible = false; H.backdrop.visible = false;
H.cam.near = 0.012; H.cam.far = 400; H.cam.updateProjectionMatrix();
const TL = new THREE.TextureLoader();
const tx = (f, rx, ry = rx, srgb) => { const t = TL.load(f); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };
export const pbr = (name, rx, ry = rx, extra = {}) => new THREE.MeshStandardMaterial({ map: tx(`kit/ph/${name}/${name}_diff_1k.jpg`, rx, ry, true), normalMap: tx(`kit/ph/${name}/${name}_nor_gl_1k.jpg`, rx, ry), roughnessMap: tx(`kit/ph/${name}/${name}_rough_1k.jpg`, rx, ry), ...extra });
export function canvasTex(w, h, draw) { const c = document.createElement("canvas"); c.width = w; c.height = h; const g = c.getContext("2d"); draw(g, w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.userData = { c, g }; return t; }
const gl = new GLTFLoader();
export const load = (u) => new Promise((ok, no) => gl.load(u, (g) => ok(g.scene), undefined, no));
const shadowy = (o) => { o.traverse((m) => { if (m.isMesh) { m.castShadow = m.receiveShadow = true; } }); return o; };
const box = (w, h, d, mat, x, y, z, parent) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; (parent || scene).add(m); return m; };

// ---------- environment light (two HDRIs: night street for the porch, a studio for the shop) ----------
const pm = new THREE.PMREMGenerator(H.r);
const hdr = (f) => new Promise((ok) => new RGBELoader().load(f, (t) => { t.mapping = THREE.EquirectangularReflectionMapping; ok(t); }));
const nightT = await hdr("kit/ph/modern_buildings_night/modern_buildings_night_1k.hdr"), shopT = await hdr("kit/ph/brown_photostudio_02/brown_photostudio_02_1k.hdr");
export const ENV = { night: pm.fromEquirectangular(nightT).texture, shop: pm.fromEquirectangular(shopT).texture, nightBg: nightT };
H.rimA.intensity = 0; H.rimB.intensity = 0; H.key.shadow.mapSize.set(2048, 2048); H.key.shadow.map?.dispose(); H.key.shadow.map = null;

// ================= the porch (origin): house wall at z = 0, door at x = 0, porch floor to z = 4.5, steps beyond =================
export const PORCH = new THREE.Group(); scene.add(PORCH); export let porchMat;
{
  const stone = pbr("granite_tile", 4, 3), plaster = pbr("white_plaster_02", 3, 2, { color: 0x5b5d63 }), wood = pbr("oak_wood_planks", 1, 2, { color: 0x8a6a4a });
  box(12, 0.12, 5, stone, 0, -0.06, 2.5, PORCH);                                   // porch slab
  for (let i = 0; i < 3; i++) box(5, 0.18, 0.36, stone, 0, -0.09 - 0.18 * i - 0.06, 5.18 + i * 0.36, PORCH);   // steps down to the drive
  box(30, 0.1, 30, pbr("stone_tiles_02", 10, 10, { color: 0x666666 }), 0, -0.62, 20, PORCH);   // the drive
  // facade: dark plaster with a recessed doorway, stone pillars
  const wallL = box(5.4, 6, 0.4, plaster, -3.3, 3, -0.2, PORCH), wallR = box(5.4, 6, 0.4, plaster, 3.3, 3, -0.2, PORCH);
  box(1.2, 3.4, 0.4, plaster, 0, 4.7, -0.2, PORCH);
  for (const x of [-0.78, 0.78]) box(0.36, 3.0, 0.5, pbr("granite_tile", 0.3, 1.5, { color: 0x3a3a3c }), x, 1.5, 0.05, PORCH);   // door jambs
  box(1.92, 0.3, 0.5, pbr("granite_tile", 1, 0.2, { color: 0x3a3a3c }), 0, 3.12, 0.05, PORCH);
  // the hall behind the door (warm, lived-in)
  box(5, 3.2, 0.1, pbr("white_plaster_02", 2, 1, { color: 0xc9b89c }), 0, 1.6, -4.5, PORCH);
  box(0.1, 3.2, 4.5, pbr("white_plaster_02", 2, 1, { color: 0xc9b89c }), -2.4, 1.6, -2.3, PORCH); box(0.1, 3.2, 4.5, pbr("white_plaster_02", 2, 1, { color: 0xc9b89c }), 2.4, 1.6, -2.3, PORCH);
  box(5, 0.05, 4.5, pbr("oak_wood_planks", 3, 3), 0, 0.0, -2.3, PORCH); box(5, 0.05, 4.5, pbr("white_plaster_02", 2, 2, { color: 0xddd3c0 }), 0, 3.2, -2.3, PORCH);
  const hallL = new THREE.PointLight(0xffc98a, 3, 9, 2); hallL.position.set(0, 2.8, -2.4); PORCH.add(hallL);
  // windows with warm light inside
  const winM = new THREE.MeshStandardMaterial({ color: 0x221d18, emissive: 0xffb866, emissiveIntensity: 0.55, roughness: 0.15, metalness: 0.2 });
  for (const x of [-3.6, 3.6]) { box(2.2, 2.4, 0.05, winM, x, 1.8, 0.02, PORCH); box(2.3, 0.08, 0.12, wood, x, 3.04, 0.05, PORCH); box(0.06, 2.4, 0.08, wood, x, 1.8, 0.06, PORCH); }
  // wall sconces (warm), the porch's own light
  for (const x of [-1.35, 1.35]) { const s = box(0.14, 0.42, 0.14, new THREE.MeshStandardMaterial({ color: 0x15161a, metalness: 0.7, roughness: 0.35 }), x, 2.25, 0.08, PORCH);
    const g = box(0.08, 0.3, 0.02, new THREE.MeshStandardMaterial({ color: 0xfff0d0, emissive: 0xffd9a0, emissiveIntensity: 1.6 }), x, 2.25, 0.16, PORCH);
    const l = new THREE.PointLight(0xffd29a, 1.1, 7, 2); l.position.set(x, 2.25, 0.5); PORCH.add(l); }
  // door mat, planters with plants
  porchMat = box(1.3, 0.012, 0.7, new THREE.MeshStandardMaterial({ map: canvasTex(512, 256, (g, w, h) => { g.fillStyle = "#3b2f25"; g.fillRect(0, 0, w, h); for (let i = 0; i < 4000; i++) { g.fillStyle = `rgba(${90 + Math.random() * 40},${70 + Math.random() * 30},50,.5)`; g.fillRect(Math.random() * w, Math.random() * h, 2, 6); } g.fillStyle = "#8b7a63"; g.font = "700 64px Georgia"; g.textAlign = "center"; g.fillText("GO AWAY", w / 2, h / 2 + 22); }), roughness: 1 }), 0, 0.006, 0.5, PORCH);
}
// the front door (pivots at its left edge, x = −0.6)
export const door = new THREE.Group(); door.position.set(-0.6, 0, 0.05); PORCH.add(door);
{ const dm = pbr("oak_wood_planks", 1, 2.5, { color: 0x6b4a2e }); const d = box(1.2, 2.95, 0.07, dm, 0.6, 1.475, 0, door);
  for (let i = 0; i < 6; i++) box(0.02, 2.8, 0.012, new THREE.MeshStandardMaterial({ color: 0x2c1d12, roughness: 0.7 }), 0.1 + i * 0.2, 1.475, 0.04, door);
  const handle = box(0.03, 0.9, 0.05, new THREE.MeshStandardMaterial({ color: 0xc9b07a, metalness: 1, roughness: 0.25 }), 1.08, 1.2, 0.08, door); }

// ================= the pizza shop (offset), front window wall at z = SH.z + 4, counter across the room =================
export const SH = V(60, 0, 0);
export const SHOP = new THREE.Group(); SHOP.position.copy(SH); scene.add(SHOP);
export const shopParts = {};
{
  const floorT = canvasTex(1024, 1024, (g, w, h) => { const n = 8; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { g.fillStyle = (i + j) % 2 ? "#1b1b1d" : "#e9e5dc"; g.fillRect(i * w / n, j * h / n, w / n, h / n); }
    for (let i = 0; i < 9000; i++) { g.fillStyle = `rgba(0,0,0,${Math.random() * 0.05})`; g.fillRect(Math.random() * w, Math.random() * h, 3, 3); } }); floorT.wrapS = floorT.wrapT = THREE.RepeatWrapping; floorT.repeat.set(3, 2.5);
  box(12, 0.1, 10, new THREE.MeshStandardMaterial({ map: floorT, roughness: 0.35, metalness: 0.05 }), 0, -0.05, 0, SHOP);
  const brick = pbr("red_brick_03", 4, 1.6), plaster = pbr("white_plaster_02", 4, 1.5, { color: 0xf0e6d4 });
  box(12, 3.4, 0.2, brick, 0, 1.7, -5, SHOP);                                                  // back wall (ovens)
  box(0.2, 3.4, 10, plaster, -6, 1.7, 0, SHOP); box(0.2, 3.4, 10, plaster, 6, 1.7, 0, SHOP);
  box(12, 0.1, 10, new THREE.MeshStandardMaterial({ color: 0x2a2724, roughness: 0.9 }), 0, 3.4, 0, SHOP);
  // front: a real shopfront. Aluminium frames, glass sidelights and transom, a 1.1 m glass door with a steel kick plate,
  // a push bar inside, an OPEN sign, a bell over the door. Outside: the sidewalk, then the street (a CC0 street panorama).
  const glass = new THREE.MeshPhysicalMaterial({ color: 0xcfe2ea, roughness: 0.04, transparent: true, opacity: 0.16, metalness: 0.1, depthWrite: false });
  const alu = new THREE.MeshStandardMaterial({ color: 0x2b2d30, metalness: 0.8, roughness: 0.35 }), kickM = new THREE.MeshStandardMaterial({ color: 0xc8ccd0, metalness: 1, roughness: 0.28 });
  box(4.4, 3.4, 0.2, plaster, -3.8, 1.7, 5, SHOP); box(4.4, 3.4, 0.2, plaster, 3.8, 1.7, 5, SHOP); box(3.2, 0.8, 0.2, plaster, 0, 3.0, 5, SHOP);
  for (const [x0, x1] of [[-1.6, -0.6], [0.6, 1.6]]) { box(x1 - x0, 2.6, 0.012, glass, (x0 + x1) / 2, 1.3, 5, SHOP); box(x1 - x0, 0.3, 0.1, alu, (x0 + x1) / 2, 0.15, 5, SHOP); }   // sidelights on a low sill
  for (const x of [-1.6, -0.6, 0.6, 1.6]) box(0.07, 2.6, 0.12, alu, x, 1.3, 5, SHOP);
  box(3.2, 0.07, 0.12, alu, 0, 2.6, 5, SHOP); box(1.2, 0.07, 0.12, alu, 0, 2.24, 5, SHOP); box(1.13, 0.33, 0.012, glass, 0, 2.42, 5, SHOP);   // head, door head, transom
  shopParts.doorG = new THREE.Group(); shopParts.doorG.position.set(-0.56, 0, 5); SHOP.add(shopParts.doorG);   // hinge on the left jamb; swings in (−z)
  { const D = shopParts.doorG, w = 1.12;
    box(0.09, 2.2, 0.05, alu, 0.045, 1.1, 0, D); box(0.09, 2.2, 0.05, alu, w - 0.045, 1.1, 0, D); box(w, 0.09, 0.05, alu, w / 2, 2.155, 0, D); box(w, 0.28, 0.05, alu, w / 2, 0.14, 0, D);
    box(w - 0.18, 1.83, 0.01, glass, w / 2, 1.195, 0, D);
    box(w - 0.04, 0.26, 0.004, kickM, w / 2, 0.15, 0.028, D); box(w - 0.04, 0.26, 0.004, kickM, w / 2, 0.15, -0.028, D);   // the kick plate: where a shoe hits
    box(0.86, 0.035, 0.035, kickM, w / 2, 1.05, -0.07, D); for (const x of [0.15, w - 0.15]) box(0.03, 0.03, 0.06, kickM, x, 1.05, -0.04, D);   // push bar (inside)
    box(0.03, 0.4, 0.03, kickM, w - 0.12, 1.1, 0.06, D);   // pull handle (outside)
    const sign = canvasTex(256, 128, (g, W2, H2) => { g.fillStyle = "#b5161b"; g.fillRect(0, 0, W2, H2); g.fillStyle = "#fff"; g.font = "900 64px Arial"; g.textAlign = "center"; g.fillText("OPEN", W2 / 2, 86); });
    const sg = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.13), new THREE.MeshStandardMaterial({ map: sign, roughness: 0.6 })); sg.position.set(w / 2, 1.95, 0.012); D.add(sg);
    const sgb = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.13), new THREE.MeshStandardMaterial({ map: sign, roughness: 0.6 })); sgb.position.set(w / 2, 1.95, -0.012); sgb.rotation.y = Math.PI; D.add(sgb); }   // two-sided hanging sign, above head height
  shopParts.bell = new THREE.Group(); shopParts.bell.position.set(0.2, 2.2, 4.86); SHOP.add(shopParts.bell);   // brass bell on a spring arm, hit by the door
  { const brass = new THREE.MeshStandardMaterial({ color: 0xc9a253, metalness: 1, roughness: 0.25 }); const b = new THREE.Mesh(new THREE.SphereGeometry(0.035, 16, 8, 0, Math.PI * 2, 0, Math.PI * 0.62), brass); b.rotation.x = Math.PI; b.position.y = -0.05; shopParts.bell.add(b);
    box(0.006, 0.05, 0.006, brass, 0, -0.02, 0, shopParts.bell); }
  box(0.08, 0.05, 0.08, new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.9 }), -0.56 + 0.04, 0.025, 5 - 1.08, SHOP);   // floor door stop
  // outside: sidewalk, curb, then the street panorama on a big sphere (day) or a dark tint of it (night)
  const pave = new THREE.MeshStandardMaterial({ map: tx("kit/ph/concrete_pavement/concrete_pavement_diff_2k.jpg", 6, 1.5, true), normalMap: tx("kit/ph/concrete_pavement/concrete_pavement_nor_gl_2k.jpg", 6, 1.5), roughnessMap: tx("kit/ph/concrete_pavement/concrete_pavement_rough_2k.jpg", 6, 1.5) });
  box(16, 0.1, 4, pave, 0, -0.05, 7.1, SHOP); box(16, 0.15, 0.25, new THREE.MeshStandardMaterial({ color: 0x9a9890, roughness: 0.9 }), 0, -0.02, 9.2, SHOP);
  const stT = TL.load("kit/ph/urban_street_04/street.jpg"); stT.colorSpace = THREE.SRGBColorSpace;
  shopParts.street = new THREE.Mesh(new THREE.SphereGeometry(45, 64, 32), new THREE.MeshBasicMaterial({ map: stT, side: THREE.BackSide, color: 0xffffff }));
  shopParts.street.position.set(0, 1.7, 9); shopParts.street.rotation.y = -Math.PI / 2; SHOP.add(shopParts.street);
  shopParts.setDay = (day) => { shopParts.street.material.color.set(day ? 0xf2f0ea : 0x0b0d16); };
  // a wall clock over the door (inside)
  shopParts.clock = new THREE.Group(); shopParts.clock.position.set(-2.6, 2.55, 4.88); shopParts.clock.rotation.y = Math.PI; SHOP.add(shopParts.clock);
  { const face = canvasTex(256, 256, (g, W2, H2) => { g.fillStyle = "#f4f1ea"; g.beginPath(); g.arc(128, 128, 124, 0, 7); g.fill(); g.lineWidth = 10; g.strokeStyle = "#1d1d1d"; g.stroke(); g.fillStyle = "#1d1d1d";
      for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; g.fillRect(128 + Math.sin(a) * 100 - 3, 128 - Math.cos(a) * 100 - 10, 6, 20); } });
    const f = new THREE.Mesh(new THREE.CircleGeometry(0.17, 48), new THREE.MeshStandardMaterial({ map: face, roughness: 0.5 })); shopParts.clock.add(f);
    const handM = new THREE.MeshStandardMaterial({ color: 0x111111 }); const hh = new THREE.Group(), mh = new THREE.Group(); shopParts.clock.add(hh, mh); hh.position.z = mh.position.z = 0.006;
    const a = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.09, 0.004), handM); a.position.y = 0.04; hh.add(a); const b = new THREE.Mesh(new THREE.BoxGeometry(0.009, 0.14, 0.004), handM); b.position.y = 0.065; mh.add(b);
    shopParts.clockHands = (hours) => { hh.rotation.z = -hours / 12 * Math.PI * 2; mh.rotation.z = -(hours % 1) * Math.PI * 2; }; }
  // counter: red front with the shop's name, granite top, register
  const counterFront = canvasTex(2048, 256, (g, w, h) => { g.fillStyle = "#a3191c"; g.fillRect(0, 0, w, h); g.fillStyle = "#f4e8d0"; g.fillRect(0, 20, w, 10); g.fillRect(0, h - 30, w, 10);
    g.font = "italic 900 150px Georgia"; g.textAlign = "center"; g.fillText("Crust", w / 2 - 160, 180); g.font = "700 64px Arial"; g.fillText("PIZZA · SINCE 1987", w / 2 + 420, 160); });
  box(6, 1.0, 0.7, new THREE.MeshStandardMaterial({ map: counterFront, roughness: 0.6 }), 0, 0.5, 1.0, SHOP);
  shopParts.top = box(6.2, 0.05, 0.8, pbr("granite_tile", 3, 0.4, { color: 0x555555, roughness: 0.25 }), 0, 1.025, 1.0, SHOP);
  const reg = new THREE.Group(); reg.position.set(2.1, 1.05, 0.95); SHOP.add(reg);
  box(0.42, 0.12, 0.36, new THREE.MeshStandardMaterial({ color: 0x1d1f22, roughness: 0.4 }), 0, 0.06, 0, reg); box(0.36, 0.22, 0.03, new THREE.MeshStandardMaterial({ color: 0x0a0a0a, emissive: 0x2a8a5a, emissiveIntensity: 0.5 }), 0, 0.25, -0.12, reg);
  // ovens: stacked steel deck ovens along the back wall
  shopParts.ovens = [];
  const steel = pbr("metal_plate", 1, 1, { color: 0xb8bcc0, metalness: 0.85, roughness: 0.32 });
  for (const x of [-3.2, -1.2]) { const o = new THREE.Group(); o.position.set(x, 0, -4.4); SHOP.add(o); shopParts.ovens.push(o);
    for (const y of [0.55, 1.35]) { box(1.8, 0.7, 1.0, steel, 0, y, 0, o); box(1.5, 0.22, 0.02, new THREE.MeshStandardMaterial({ color: 0x1a0d06, emissive: 0xff6a20, emissiveIntensity: 0.45 }), 0, y + 0.05, 0.51, o); box(1.6, 0.05, 0.05, steel, 0, y + 0.3, 0.55, o); }
    box(1.8, 0.2, 1.0, steel, 0, 0.1, 0, o); }
  // prep table (the dough), fridge with magnets, menu board, framed receipt spot, brand poster
  box(2.2, 0.9, 0.8, steel, 2.2, 0.45, -3.6, SHOP); box(2.2, 0.04, 0.8, pbr("oak_wood_planks", 1, 0.4, { color: 0xd8b98c }), 2.2, 0.92, -3.6, SHOP);
  shopParts.fridge = new THREE.Group(); shopParts.fridge.position.set(5.2, 0, -2.6); SHOP.add(shopParts.fridge);
  box(1.0, 2.0, 0.8, new THREE.MeshStandardMaterial({ color: 0xe8e8e6, metalness: 0.3, roughness: 0.3 }), 0, 1.0, 0, shopParts.fridge);
  const menu = canvasTex(1024, 512, (g, w, h) => { g.fillStyle = "#151515"; g.fillRect(0, 0, w, h); g.fillStyle = "#f2e6c8"; g.font = "700 54px Georgia"; g.fillText("MENU", 40, 76);
    g.font = "500 34px Georgia"; [["Margherita", "14"], ["Pepperoni", "16"], ["Hot honey", "18"], ["Garlic knots", "6"], ["Large any", "40"]].forEach(([a, b], i) => { g.fillText(a, 40, 150 + i * 62); g.textAlign = "right"; g.fillText("$" + b, w - 40, 150 + i * 62); g.textAlign = "left"; }); });
  box(2.4, 1.2, 0.04, new THREE.MeshStandardMaterial({ map: menu, roughness: 0.8 }), 1.6, 2.4, -4.88, SHOP);
  const poster = canvasTex(512, 720, (g, w, h) => { g.fillStyle = "#0b0d10"; g.fillRect(0, 0, w, h); g.fillStyle = "#3dff8c"; g.font = "800 46px Arial"; g.fillText("OrbiTransfer", 40, 110); g.fillStyle = "#f2f5f8"; g.font = "600 38px Arial";
    ["Send any file.", "Instantly.", "", "No sign-up."].forEach((s, i) => g.fillText(s, 40, 220 + i * 56)); g.strokeStyle = "#3dff8c"; g.lineWidth = 6; g.beginPath(); g.arc(w / 2, 560, 70, 0, 7); g.stroke(); });
  box(0.7, 0.98, 0.02, new THREE.MeshStandardMaterial({ map: poster, roughness: 0.5 }), -5.88, 1.9, 2.2, SHOP).rotation.y = Math.PI / 2;
  // ceiling lights
  for (const x of [-3, 0, 3]) { box(0.9, 0.06, 0.25, new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff2dc, emissiveIntensity: 1.4 }), x, 3.36, 0.5, SHOP); const l = new THREE.PointLight(0xfff0dc, 7, 9, 2); l.position.set(x, 3.1, 0.5); SHOP.add(l); }
  const back = new THREE.PointLight(0xffc890, 5, 8, 2); back.position.set(-2, 2.4, -3.5); SHOP.add(back);
  // the framed receipt (empty frame until the end) by the register
  shopParts.frame = new THREE.Group(); shopParts.frame.position.set(3.6, 1.9, -4.88); SHOP.add(shopParts.frame);
  box(0.5, 0.66, 0.04, new THREE.MeshStandardMaterial({ color: 0x1a1410, roughness: 0.4 }), 0, 0, 0, shopParts.frame);
  shopParts.framePaper = box(0.4, 0.56, 0.01, new THREE.MeshStandardMaterial({ map: receiptTex(true), roughness: 0.9 }), 0, 0, 0.025, shopParts.frame);
  // the back room door (the bucket waits in there)
  box(1.0, 2.2, 0.06, pbr("oak_wood_planks", 1, 2, { color: 0x7a5a3a }), 4.6, 1.1, -4.86, SHOP);
}
export function receiptTex(framed) {
  return canvasTex(400, 560, (g, w, h) => { g.fillStyle = "#f6f2e8"; g.fillRect(0, 0, w, h); g.fillStyle = "#222"; g.textAlign = "center"; g.font = "italic 800 44px Georgia"; g.fillText("Crust", w / 2, 60);
    g.font = "500 18px Courier New"; g.fillText("PIZZA · SINCE 1987", w / 2, 88); g.textAlign = "left"; g.font = "500 22px Courier New";
    [["1 LG PEPPERONI", "$40.00"], ["DELIVERY", "$0.00"], ["", ""], ["TOTAL", "$40.00"], ["PAID: 4,000 x 1c", ""], ["CHANGE", "$0.00"]].forEach(([a, b], i) => { g.fillText(a, 30, 150 + i * 34); g.textAlign = "right"; g.fillText(b, w - 30, 150 + i * 34); g.textAlign = "left"; });
    g.save(); g.translate(w / 2, 440); g.rotate(-0.18); g.strokeStyle = "#c0161b"; g.lineWidth = 6; g.strokeRect(-150, -46, 300, 92); g.fillStyle = "#c0161b"; g.font = "900 46px Arial"; g.textAlign = "center"; g.fillText("PAID IN FULL", 0, 16); g.restore(); });
}

// ================= props =================
const logoTex = canvasTex(512, 512, (g, w, h) => { g.fillStyle = "#f3ede2"; g.fillRect(0, 0, w, h); g.strokeStyle = "#a3191c"; g.lineWidth = 14; g.beginPath(); g.arc(w / 2, h / 2, 190, 0, 7); g.stroke();
  g.fillStyle = "#a3191c"; g.textAlign = "center"; g.font = "italic 900 120px Georgia"; g.fillText("Crust", w / 2, h / 2 + 20); g.font = "700 34px Arial"; g.fillText("HOT · FRESH · FAST", w / 2, h / 2 + 90); });
export function pizzaBox() { const g = new THREE.Group(); const card = new THREE.MeshStandardMaterial({ color: 0xe9dfcc, roughness: 0.9 });
  const b = new THREE.Mesh(new RoundedBoxGeometry(0.42, 0.05, 0.42, 2, 0.004), [card, card, new THREE.MeshStandardMaterial({ map: logoTex, roughness: 0.85 }), card, card, card]); b.position.y = 0.025; g.add(b); return shadowy(g); }
export function deliveryBag() { const g = new THREE.Group(); const red = new THREE.MeshStandardMaterial({ color: 0xa3191c, roughness: 0.75 });
  const b = new THREE.Mesh(new RoundedBoxGeometry(0.5, 0.24, 0.5, 3, 0.03), [red, red, new THREE.MeshStandardMaterial({ color: 0x141414, roughness: 0.9 }), red, red, red]); b.position.y = 0.12; g.add(b);   // top face = the dark lining, seen when the lid is open
  const lidP = new THREE.Group(); lidP.position.set(0, 0.24, -0.25); g.add(lidP); g.userData.lid = lidP;   // zip lid hinged at the back edge: lidP.rotation.x = -1.9 opens it
  const lid = new THREE.Mesh(new RoundedBoxGeometry(0.5, 0.03, 0.5, 2, 0.012), [red, red, new THREE.MeshStandardMaterial({ map: logoTex, roughness: 0.8 }), red, red, red]); lid.position.set(0, 0.012, 0.25); lidP.add(lid);
  const strap = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.012, 6, 24, Math.PI), new THREE.MeshStandardMaterial({ color: 0x111111 })); strap.position.set(0, 0.255, 0.18); lidP.add(strap); strap.position.set(0, 0.03, 0.25); return shadowy(g); }
export function bucket() { const pts = []; for (let i = 0; i <= 10; i++) { const y = i * 0.032; pts.push(new THREE.Vector2(0.125 + y * 0.18 + (i === 10 ? 0.006 : 0), y)); }
  const m = new THREE.MeshStandardMaterial({ color: 0xa9adb0, metalness: 0.9, roughness: 0.38, side: THREE.DoubleSide });
  const g = new THREE.Group(); const s = new THREE.Mesh(new THREE.LatheGeometry(pts, 40), m); g.add(s); const bot = new THREE.Mesh(new THREE.CircleGeometry(0.125, 40), m); bot.rotation.x = -Math.PI / 2; bot.position.y = 0.003; g.add(bot);
  for (const y of [0.08, 0.2]) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.125 + y * 0.18 + 0.002, 0.004, 6, 48), m); r.rotation.x = Math.PI / 2; r.position.y = y; g.add(r); }
  const h = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.004, 6, 32, Math.PI), m); h.position.y = 0.32; g.add(h); return shadowy(g); }
export function phone(live) { const g = new THREE.Group(); const body = new THREE.Mesh(new RoundedBoxGeometry(0.074, 0.156, 0.008, 4, 0.008), new THREE.MeshStandardMaterial({ color: 0x1b1c1f, metalness: 0.7, roughness: 0.3 })); g.add(body);
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.068, 0.148), new THREE.MeshBasicMaterial({ map: live, toneMapped: false })); scr.position.z = 0.0042; g.add(scr);
  const cam = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.003, 16), new THREE.MeshStandardMaterial({ color: 0x050505, metalness: 0.5, roughness: 0.1 })); cam.rotation.x = Math.PI / 2; cam.position.set(-0.024, 0.062, -0.005); g.add(cam); return shadowy(g); }
export function magnet() { const g = new THREE.Group(); const m = new THREE.Mesh(new RoundedBoxGeometry(0.05, 0.035, 0.008, 2, 0.003), new THREE.MeshStandardMaterial({ map: canvasTex(128, 96, (c, w, h) => { c.fillStyle = "#ffcf33"; c.fillRect(0, 0, w, h); c.fillStyle = "#d22"; c.beginPath(); c.arc(64, 48, 30, 0, 7); c.fill(); c.fillStyle = "#fff"; c.font = "900 22px Arial"; c.textAlign = "center"; c.fillText("NY", 64, 56); }), roughness: 0.5 })); g.add(m); return shadowy(g); }
export function dough() { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.15, 0.012, 32), new THREE.MeshStandardMaterial({ color: 0xf1e2c2, roughness: 0.85 })); return shadowy(m); }
/** a print on a shirt (front or back), sized in metres */
export function shirtPrint(lines, w = 0.17, h = 0.09, bg = null) { return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: canvasTex(512, Math.round(512 * h / w), (c, W, H) => { c.textAlign = "center";
  if (bg) { const g = c.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.3, W / 2, H / 2, Math.max(W, H) * 0.55); g.addColorStop(0, bg); g.addColorStop(0.8, bg); g.addColorStop(1, "rgba(0,0,0,0)"); c.fillStyle = g; c.fillRect(0, 0, W, H); }
  lines.forEach(([txt, font, col, y]) => { c.font = font; c.fillStyle = col; c.fillText(txt, W / 2, y * H); }); }), transparent: true, roughness: 0.9, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 })); }
export function cap() { const g = new THREE.Group(); const red = new THREE.MeshStandardMaterial({ color: 0xa3191c, roughness: 0.8 });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.1, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), red); dome.scale.set(1, 1.05, 1.18); g.add(dome);   // a full-depth crown: it covers the hair down to the band
  // the shop's logo on the front panel of the crown
  const badge = new THREE.Mesh(new THREE.PlaneGeometry(0.075, 0.04), new THREE.MeshStandardMaterial({ map: canvasTex(256, 128, (c, w, h) => { c.fillStyle = "#f4e8d0"; c.font = "italic 900 72px Georgia"; c.textAlign = "center"; c.fillText("Crust", w / 2, 82); c.font = "700 22px Arial"; c.fillText("PIZZA", w / 2, 116); }), transparent: true, roughness: 0.8 }));
  badge.position.set(0, 0.052, 0.104); badge.rotation.x = -0.45; g.add(badge);
  const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.008, 24, 1, false, -Math.PI / 2, Math.PI), red); brim.scale.set(1, 1, 1.2); brim.position.set(0, 0.004, 0.088); g.add(brim); return shadowy(g); }

// ================= coins: US cents at real size (19.05 mm × 1.52 mm), relief from a drawn height map =================
function coinFace(date, shiny) {
  const h = canvasTex(512, 512, (g, w) => { g.fillStyle = "#808080"; g.fillRect(0, 0, w, w); const c = w / 2;
    g.strokeStyle = "#e0e0e0"; g.lineWidth = 22; g.beginPath(); g.arc(c, c, 236, 0, 7); g.stroke();
    // a bust in profile (soft relief)
    const grd = g.createRadialGradient(c + 10, c - 20, 10, c + 10, c - 10, 150); grd.addColorStop(0, "#d8d8d8"); grd.addColorStop(1, "#808080"); g.fillStyle = grd;
    g.beginPath(); g.ellipse(c + 14, c - 30, 92, 118, -0.15, 0, 7); g.fill(); g.beginPath(); g.moveTo(c - 70, c + 60); g.quadraticCurveTo(c + 10, c + 190, c + 120, c + 70); g.lineTo(c + 100, c + 40); g.closePath(); g.fill();
    g.fillStyle = "#c8c8c8"; g.font = "700 46px Georgia"; g.textAlign = "center";
    g.save(); g.translate(c, c); for (const [s, a0] of [["IN GOD WE TRUST", -2.2]]) { [...s].forEach((ch, i) => { g.save(); g.rotate(a0 + i * 0.19); g.fillText(ch, 0, -186); g.restore(); }); } g.restore();
    g.font = "700 50px Georgia"; g.fillText("LIBERTY", c - 140, c + 40); g.font = "700 58px Georgia"; g.fillText(date, c + 140, c + 120); });
  return h;
}
const heightToNormal = (ht, k = 3) => { const s = ht.userData.c, w = s.width, d = s.getContext("2d").getImageData(0, 0, w, w).data; const out = document.createElement("canvas"); out.width = out.height = w; const o = out.getContext("2d"), id = o.createImageData(w, w);
  for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4, hx = (d[(y * w + Math.min(w - 1, x + 1)) * 4] - d[(y * w + Math.max(0, x - 1)) * 4]) / 255, hy = (d[(Math.min(w - 1, y + 1) * w + x) * 4] - d[(Math.max(0, y - 1) * w + x) * 4]) / 255;
    const n = V(-hx * k, hy * k, 1).normalize(); id.data[i] = (n.x * 0.5 + 0.5) * 255; id.data[i + 1] = (n.y * 0.5 + 0.5) * 255; id.data[i + 2] = (n.z * 0.5 + 0.5) * 255; id.data[i + 3] = 255; }
  o.putImageData(id, 0, 0); const t = new THREE.CanvasTexture(out); t.anisotropy = 8; return t; };
export const COIN_R = 0.009525, COIN_H = 0.00152;
const coinGeo = new THREE.CylinderGeometry(COIN_R, COIN_R, COIN_H, 32, 1);
{ const uv = coinGeo.attributes.uv, p = coinGeo.attributes.position, n = coinGeo.attributes.normal; for (let i = 0; i < p.count; i++) if (Math.abs(n.getY(i)) > 0.9) uv.setXY(i, 0.5 + p.getX(i) / (2 * COIN_R), 0.5 - p.getZ(i) / (2 * COIN_R) * Math.sign(n.getY(i))); }
export function coinMat(date, color, rough, spots = 0.5) {
  const ht = coinFace(date); const nm = heightToNormal(ht, 2.4);
  const col = canvasTex(256, 256, (g, w) => { g.fillStyle = color; g.fillRect(0, 0, w, w); for (let i = 0; i < 1400 * spots; i++) { g.fillStyle = `rgba(${40 + Math.random() * 30},${25 + Math.random() * 15},10,${Math.random() * 0.22})`; g.beginPath(); g.arc(Math.random() * w, Math.random() * w, Math.random() * 3.5, 0, 7); g.fill(); }
    const r = g.createRadialGradient(w / 2, w / 2, w * 0.2, w / 2, w / 2, w * 0.5); r.addColorStop(0, "rgba(0,0,0,0)"); r.addColorStop(1, `rgba(30,15,5,${0.35 * spots})`); g.fillStyle = r; g.fillRect(0, 0, w, w); });   // fine tarnish specks, darker toward the rim
  return new THREE.MeshStandardMaterial({ map: col, normalMap: nm, normalScale: new THREE.Vector2(1.2, 1.2), metalness: 1, roughness: rough });
}
export const COINM = { brown: coinMat("1972", "#5c3421", 0.58, 1), special: coinMat("1943", "#e0915a", 0.2, 0.05), shiny82: coinMat("1982", "#e8a070", 0.18, 0.02) };
export const coinMesh = (mat) => { const m = new THREE.Mesh(coinGeo, mat); m.castShadow = true; m.receiveShadow = true; return m; };
export function coinField(n, mat = COINM.brown) { const m = new THREE.InstancedMesh(coinGeo, mat, n); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.count = 0; scene.add(m);
  // per-coin tint: worn, dark, a few brighter
  const c = new THREE.Color(); for (let i = 0; i < n; i++) { const r = Math.sin(i * 91.7) * 0.5 + 0.5; c.setRGB(0.7 + 0.45 * r, 0.62 + 0.4 * r, 0.55 + 0.35 * r); m.setColorAt(i, c); } return m; }

/** a deterministic pour: n coins leave a spout (point p0, velocity v0 ± spread) over [0, dur] s and pile up on a plane at y = y0.
 *  Coins tumble in flight, bounce once, slide down the pile to the angle of repose and lie flat. Returns frames(t) → matrices. */
export function pour({ n, p0, v0, spread = 0.35, dur = 1.2, y0 = 0, seed = 1, cell = 0.012, repose = 0.42, clampR = 0.9 }) {
  let s = seed; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const G = 200, hgt = new Float32Array(G * G), gi = (x, z) => [Math.max(0, Math.min(G - 1, Math.floor((x - p0.x) / cell + G / 2))), Math.max(0, Math.min(G - 1, Math.floor((z - p0.z) / cell + G / 2)))];
  const C = [];
  for (let i = 0; i < n; i++) {
    const t0 = (i / n) * dur * (0.6 + 0.4 * rnd()), v = V(v0.x + (rnd() - 0.5) * spread, v0.y + (rnd() - 0.5) * spread * 0.6, v0.z + (rnd() - 0.5) * spread);
    const sp = p0.clone().add(V((rnd() - 0.5) * 0.06, (rnd() - 0.5) * 0.03, (rnd() - 0.5) * 0.06));
    // flight to the plane (ignore the pile height for the time to land; resolve on the pile below)
    const a = -9.81 / 2, b = v.y, c = sp.y - y0, tl = (-b - Math.sqrt(b * b - 4 * a * c)) / (2 * a);
    let x = sp.x + v.x * tl, z = sp.z + v.z * tl;
    // bounce + slide outward (scatter) a little
    const sk = 0.08 + rnd() * 0.12, ang = Math.atan2(v.z, v.x) + (rnd() - 0.5) * 2.4; x += Math.cos(ang) * sk; z += Math.sin(ang) * sk;
    const dx = x - p0.x, dz = z - p0.z, r = Math.hypot(dx, dz); if (r > clampR) { x = p0.x + dx / r * clampR; z = p0.z + dz / r * clampR; }
    // slide down the pile: step to the lowest neighbour while the slope is steeper than the angle of repose
    let [ix, iz] = gi(x, z);
    for (let k = 0; k < 60; k++) { let best = null, bh = hgt[iz * G + ix]; for (const [ox, oz] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) { const jx = ix + ox, jz = iz + oz; if (jx < 0 || jz < 0 || jx >= G || jz >= G) continue; const hh = hgt[jz * G + jx]; if (bh - hh > repose * cell * Math.hypot(ox, oz) && (!best || hh < best[2])) best = [jx, jz, hh]; } if (!best) break; ix = best[0]; iz = best[1]; }
    const restY = y0 + hgt[iz * G + ix] + COIN_H / 2; hgt[iz * G + ix] += COIN_H * 1.35; for (const [ox, oz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (ix + ox >= 0 && iz + oz >= 0 && ix + ox < G && iz + oz < G) hgt[(iz + oz) * G + ix + ox] += COIN_H * 0.25;
    const rx = (ix - G / 2 + rnd()) * cell + p0.x, rz = (iz - G / 2 + rnd()) * cell + p0.z;
    const spin = V((rnd() - 0.5) * 50, (rnd() - 0.5) * 20, (rnd() - 0.5) * 50), tilt = V((rnd() - 0.5) * 0.5, rnd() * 6.28, (rnd() - 0.5) * 0.5), flip = rnd() < 0.5 ? 0 : Math.PI;
    C.push({ t0, sp, v, tl: Math.max(0.05, tl), rest: V(rx, restY, rz), land: V(sp.x + v.x * tl, y0 + COIN_H / 2, sp.z + v.z * tl), spin, tilt, flip });
  }
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), S1 = V(1, 1, 1), P = V();
  return {
    coins: C,
    /** coin i's matrix at time t after the pour began (null before it leaves the spout) */
    at(i, t) { const c = C[i]; const u = t - c.t0; if (u < 0) return null;
      if (u < c.tl) { P.copy(c.sp).addScaledVector(c.v, u); P.y += -4.905 * u * u; E.set(c.spin.x * u + c.flip, c.spin.y * u, c.spin.z * u); }
      else { const k = Math.min(1, (u - c.tl) / 0.35), e = 1 - (1 - k) ** 3; P.lerpVectors(c.land, c.rest, e); P.y += Math.sin(k * Math.PI) * 0.03 * (1 - k); const w = 1 - e; E.set(c.tilt.x * (0.4 + w) + c.flip, c.tilt.y + c.spin.y * 0.1 * w, c.tilt.z * (0.4 + w)); }
      Q.setFromEuler(E); return M.compose(P, Q, S1); },
    restMatrix(i) { const c = C[i]; Q.setFromEuler(E.set(c.tilt.x * 0.4 + c.flip, c.tilt.y, c.tilt.z * 0.4)); return M.compose(c.rest, Q, S1).clone(); },
  };
}

// ================= faces: ARKit blendshapes on the Rocketbox heads + lip sync + blinks =================
export function faceRig(P) {
  const mesh = P.meshes.find((m) => m.morphTargetDictionary); if (!mesh) return null;
  const dict = {}; for (const [k, i] of Object.entries(mesh.morphTargetDictionary)) dict[k.replace(/^blendShape1\./, "").replace(/^(AK|AU|AA)_\d+_(L_|R_)?/, (a, b, c) => (c || ""))] = i;
  const idx = (n) => { for (const [k, i] of Object.entries(mesh.morphTargetDictionary)) if (k.endsWith("_" + n)) return i; return undefined; };
  const set = (w) => { mesh.morphTargetInfluences.fill(0); for (const [n, v] of Object.entries(w)) { const i = idx(n); if (i !== undefined) mesh.morphTargetInfluences[i] = Math.max(0, Math.min(1, v)); } };
  return { mesh, set, idx };
}
// expressions (ARKit names)
export const EXPR = {
  neutral: {},
  smirk: { MouthSmileLeft: 0.75, CheekSquintLeft: 0.35, EyeSquintLeft: 0.25, BrowDownRight: 0.25, MouthDimpleLeft: 0.3 },
  grin: { MouthSmileLeft: 0.9, MouthSmileRight: 0.9, CheekSquintLeft: 0.5, CheekSquintRight: 0.5, EyeSquintLeft: 0.3, EyeSquintRight: 0.3 },
  laugh: { JawOpen: 0.45, MouthSmileLeft: 1, MouthSmileRight: 1, CheekSquintLeft: 0.7, CheekSquintRight: 0.7, EyeSquintLeft: 0.6, EyeSquintRight: 0.6, BrowInnerUp: 0.2 },
  hurt: { BrowInnerUp: 0.85, MouthFrownLeft: 0.55, MouthFrownRight: 0.55, MouthPressLeft: 0.3, MouthPressRight: 0.3, EyeLookDownLeft: 0.35, EyeLookDownRight: 0.35 },
  focus: { BrowDownLeft: 0.35, BrowDownRight: 0.35, EyeLookDownLeft: 0.75, EyeLookDownRight: 0.75, MouthPressLeft: 0.45, MouthPressRight: 0.45, EyeSquintLeft: 0.2, EyeSquintRight: 0.2 },
  shock: { JawOpen: 0.55, EyeWideLeft: 1, EyeWideRight: 1, BrowInnerUp: 0.9, BrowOuterUpLeft: 0.9, BrowOuterUpRight: 0.9, MouthFunnel: 0.2 },
  angry: { BrowDownLeft: 1, BrowDownRight: 1, NoseSneerLeft: 0.6, NoseSneerRight: 0.6, MouthUpperUpLeft: 0.45, MouthUpperUpRight: 0.45, JawOpen: 0.2, EyeSquintLeft: 0.4, EyeSquintRight: 0.4 },
  scream: { JawOpen: 1, MouthStretchLeft: 0.7, MouthStretchRight: 0.7, BrowInnerUp: 0.7, EyeWideLeft: 0.8, EyeWideRight: 0.8, MouthUpperUpLeft: 0.4, MouthUpperUpRight: 0.4 },
  stern: { BrowDownLeft: 0.55, BrowDownRight: 0.55, MouthPressLeft: 0.5, MouthPressRight: 0.5, MouthFrownLeft: 0.2, MouthFrownRight: 0.2 },
  calm: { MouthSmileLeft: 0.25, MouthSmileRight: 0.15, EyeSquintLeft: 0.15, EyeSquintRight: 0.15 },
  joy: { JawOpen: 0.95, MouthSmileLeft: 1, MouthSmileRight: 1, MouthStretchLeft: 0.35, MouthStretchRight: 0.35, CheekSquintLeft: 0.8, CheekSquintRight: 0.8, EyeSquintLeft: 0.45, EyeSquintRight: 0.45, BrowInnerUp: 0.55, BrowOuterUpLeft: 0.7, BrowOuterUpRight: 0.7, MouthUpperUpLeft: 0.5, MouthUpperUpRight: 0.5 },   // screaming with joy
  greedy: { EyeWideLeft: 0.6, EyeWideRight: 0.6, MouthSmileLeft: 0.5, MouthSmileRight: 0.5, JawOpen: 0.15, BrowOuterUpLeft: 0.4, BrowOuterUpRight: 0.4 },
};
export function mix(a, b, k) { const o = {}; for (const n of new Set([...Object.keys(a), ...Object.keys(b)])) o[n] = (a[n] || 0) * (1 - k) + (b[n] || 0) * k; return o; }

// ================= the auction house (that morning): a panelled saleroom, a lectern, a big bid screen =================
export const AU = V(-60, 0, 0);
export const AUCT = new THREE.Group(); AUCT.position.copy(AU); scene.add(AUCT); AUCT.visible = false;
export const auct = {};
{ const panel = pbr("oak_wood_planks", 3, 1.2, { color: 0x6a4a32, roughness: 0.55 }), wall = new THREE.MeshStandardMaterial({ color: 0x1f3a33, roughness: 0.85 }), carpet = new THREE.MeshStandardMaterial({ color: 0x5a1a1f, roughness: 0.95 });
  box(12, 0.1, 12, carpet, 0, -0.05, 0, AUCT); box(12, 4, 0.2, wall, 0, 2, -4.6, AUCT); box(0.2, 4, 12, wall, -5, 2, 0, AUCT); box(12, 4, 0.2, wall, 0, 2, 4.6, AUCT); box(12, 1.1, 0.04, panel, 0, 0.55, 4.48, AUCT); box(0.2, 4, 12, wall, 5, 2, 0, AUCT);
  box(12, 1.1, 0.04, panel, 0, 0.55, -4.48, AUCT); box(0.04, 1.1, 12, panel, -4.88, 0.55, 0, AUCT); box(0.04, 1.1, 12, panel, 4.88, 0.55, 0, AUCT);   // wood wainscot
  box(12, 0.1, 12, new THREE.MeshStandardMaterial({ color: 0x2a2622, roughness: 0.9 }), 0, 4, 0, AUCT);
  // the lectern, with the house's name and the lot number
  const lect = canvasTex(512, 512, (g, w, h) => { g.fillStyle = "#3a2516"; g.fillRect(0, 0, w, h); g.strokeStyle = "#c9a253"; g.lineWidth = 8; g.strokeRect(30, 30, w - 60, h - 60); g.fillStyle = "#e8d5a8"; g.textAlign = "center";
    g.font = "italic 700 60px Georgia"; g.fillText("Halden & Fry", w / 2, 190); g.font = "600 30px Georgia"; g.fillText("AUCTIONEERS · EST. 1911", w / 2, 250); g.font = "800 70px Georgia"; g.fillText("LOT 17", w / 2, 380); });
  box(0.8, 1.15, 0.55, new THREE.MeshStandardMaterial({ color: 0x3a2516, roughness: 0.5 }), 0.9, 0.575, -2.6, AUCT);
  const lf = new THREE.Mesh(new THREE.PlaneGeometry(0.72, 0.72), new THREE.MeshStandardMaterial({ map: lect, roughness: 0.6 })); lf.position.set(0.9, 0.6, -2.32); AUCT.add(lf);
  box(0.9, 0.04, 0.6, new THREE.MeshStandardMaterial({ color: 0x2a1a10, roughness: 0.35 }), 0.9, 1.17, -2.6, AUCT);
  // gavel + sound block (the gavel is its own group: the auctioneer's hand swings it)
  const darkW = new THREE.MeshStandardMaterial({ color: 0x2c160b, roughness: 0.35 });
  const blk = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.065, 0.025, 24), darkW); blk.position.set(0.72, 1.2, -2.45); AUCT.add(blk); auct.block = blk;
  auct.gavel = new THREE.Group(); AUCT.add(auct.gavel);
  { const h = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.011, 0.24, 12), darkW); h.rotation.z = Math.PI / 2; h.position.x = -0.12; auct.gavel.add(h);   // handle along −x from the head
    const hd = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.1, 20), darkW); hd.position.x = 0; auct.gavel.add(hd);   // head: axis along y (the striking faces down/up)
    for (const y of [-0.05, 0.05]) { const r = new THREE.Mesh(new THREE.CylinderGeometry(0.029, 0.029, 0.006, 20), new THREE.MeshStandardMaterial({ color: 0xc9a253, metalness: 1, roughness: 0.3 })); r.position.y = y * 0.82; auct.gavel.add(r); } }
  shadowy(auct.gavel);
  // the bid screen
  auct.scr = canvasTex(1280, 720, () => {}); const sc = new THREE.Mesh(new THREE.PlaneGeometry(2.56, 1.44), new THREE.MeshBasicMaterial({ map: auct.scr, toneMapped: false })); sc.position.set(-1.3, 2.15, -4.47); AUCT.add(sc);
  box(2.66, 1.54, 0.05, new THREE.MeshStandardMaterial({ color: 0x0c0c0c, roughness: 0.4 }), -1.3, 2.15, -4.5, AUCT);
  auct.draw = (bid, sold, t) => { const { c, g } = auct.scr.userData, w = c.width, h = c.height; g.fillStyle = "#0d0f12"; g.fillRect(0, 0, w, h);
    g.fillStyle = "#c9a253"; g.font = "700 40px Georgia"; g.fillText("LOT 17  ·  UNITED STATES ONE CENT, 1943, BRONZE", 50, 80); g.fillStyle = "#8a8f96"; g.font = "500 28px Arial"; g.fillText("Struck in error on a leftover bronze planchet  ·  3.11 g  ·  non-magnetic", 50, 125);
    const r = 180, cx = 290, cy = 400; const gr = g.createRadialGradient(cx - 50, cy - 60, 20, cx, cy, r); gr.addColorStop(0, "#ffd2a0"); gr.addColorStop(0.55, "#d9844a"); gr.addColorStop(1, "#7a3a16"); g.fillStyle = gr; g.beginPath(); g.arc(cx, cy, r, 0, 7); g.fill();
    g.strokeStyle = "rgba(90,40,12,.8)"; g.lineWidth = 8; g.beginPath(); g.arc(cx, cy, r - 14, 0, 7); g.stroke(); g.fillStyle = "rgba(80,32,10,.85)"; g.font = "800 46px Georgia"; g.textAlign = "center"; g.fillText("LIBERTY", cx, cy - 95); g.fillText("1943", cx + 70, cy + 120); g.textAlign = "left";
    g.fillStyle = "#8a8f96"; g.font = "600 34px Arial"; g.fillText(sold ? "HAMMER PRICE" : "CURRENT BID", 560, 300); g.fillStyle = sold ? "#3dff8c" : "#f4f1ea"; g.font = "800 120px Arial"; g.fillText("$" + Math.round(bid).toLocaleString("en-US"), 550, 430);
    g.fillStyle = "#8a8f96"; g.font = "500 30px Arial"; g.fillText(sold ? "Sold to paddle 214" : "Bidding: room · phone · online", 560, 500);
    if (sold) { g.save(); g.translate(930, 610); g.rotate(-0.12); g.strokeStyle = "#e23b3b"; g.lineWidth = 10; g.strokeRect(-170, -58, 340, 116); g.fillStyle = "#e23b3b"; g.font = "900 84px Arial"; g.textAlign = "center"; g.fillText("SOLD", 0, 30); g.restore(); }
    else if (Math.floor(t * 2) % 2) { g.fillStyle = "#e23b3b"; g.beginPath(); g.arc(565, 600, 12, 0, 7); g.fill(); g.fillStyle = "#f4f1ea"; g.font = "700 30px Arial"; g.fillText("LIVE", 588, 611); }
    auct.scr.needsUpdate = true; };
  // warm room light + picture lights over the screen
  for (const [x, z] of [[-2, -1], [2, -1], [0, 2]]) { const l = new THREE.PointLight(0xffe2bc, 6, 10, 2); l.position.set(x, 3.6, z); AUCT.add(l); }
  // a few rows of chairs at the back
  const seat = new THREE.MeshStandardMaterial({ color: 0x6b1d24, roughness: 0.8 }), leg = new THREE.MeshStandardMaterial({ color: 0xc9a253, metalness: 1, roughness: 0.35 });
  for (const z of [1.6, 2.4]) for (let x = -3.2; x <= 3.21; x += 0.62) { box(0.46, 0.06, 0.44, seat, x, 0.46, z, AUCT); box(0.46, 0.5, 0.06, seat, x, 0.74, z + 0.22, AUCT); for (const dx of [-0.2, 0.2]) for (const dz of [-0.19, 0.19]) box(0.025, 0.44, 0.025, leg, x + dx, 0.22, z + dz, AUCT); }
}
// the cold open's display: the 1943 cent upright in a small stand on black velvet, on a column in the saleroom's back corner
{ const col = new THREE.MeshStandardMaterial({ color: 0x1b120c, roughness: 0.4 }), vel = new THREE.MeshStandardMaterial({ color: 0x0c0a0c, roughness: 1 });
  box(0.32, 1.0, 0.32, col, -4.0, 0.5, 3.8, AUCT); box(0.26, 0.05, 0.26, vel, -4.0, 1.025, 3.8, AUCT);
  const st = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.004, 0.008), new THREE.MeshStandardMaterial({ color: 0x0a0a0a, metalness: 0.6, roughness: 0.4 })); st.position.set(-4.0, 1.052, 3.8); AUCT.add(st); }
export function paddle(n) { const g = new THREE.Group(); const t = canvasTex(256, 256, (c, w, h) => { c.fillStyle = "#f4f1ea"; c.beginPath(); c.arc(128, 128, 124, 0, 7); c.fill(); c.fillStyle = "#1d1d1d"; c.font = "900 110px Arial"; c.textAlign = "center"; c.fillText(String(n), 128, 165); });
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.006, 32), [new THREE.MeshStandardMaterial({ color: 0xeeeeee }), new THREE.MeshStandardMaterial({ map: t, roughness: 0.6 }), new THREE.MeshStandardMaterial({ map: t, roughness: 0.6 })]);
  disc.rotation.x = Math.PI / 2; disc.position.y = 0.2; g.add(disc); const h = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.16, 12), new THREE.MeshStandardMaterial({ color: 0x2c160b, roughness: 0.4 })); h.position.y = 0.05; g.add(h); return shadowy(g); }
// a digital kitchen scale (its display is redrawn with the weight)
export function kitchenScale() { const g = new THREE.Group(); const body = new THREE.Mesh(new RoundedBoxGeometry(0.17, 0.024, 0.2, 3, 0.008), new THREE.MeshStandardMaterial({ color: 0xeeeeec, roughness: 0.35 })); body.position.y = 0.012; g.add(body);
  const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.068, 0.004, 40), new THREE.MeshStandardMaterial({ color: 0xc8ccd0, metalness: 1, roughness: 0.22 })); plate.position.set(0, 0.026, -0.02); g.add(plate);
  const dt = canvasTex(256, 96, () => {}); const d = new THREE.Mesh(new THREE.PlaneGeometry(0.07, 0.026), new THREE.MeshBasicMaterial({ map: dt, toneMapped: false })); d.rotation.x = -Math.PI / 2 + 0.0; d.position.set(0, 0.0245, 0.072); g.add(d);
  g.userData.plateY = 0.028; g.userData.plateZ = -0.02;
  g.userData.show = (v) => { const { c, g: x } = dt.userData; x.fillStyle = "#1a2a22"; x.fillRect(0, 0, 256, 96); x.fillStyle = "#9dffb8"; x.font = "700 64px Courier New"; x.textAlign = "right"; x.fillText(v.toFixed(2), 200, 72); x.font = "700 34px Courier New"; x.fillText("g", 240, 72); dt.needsUpdate = true; };
  g.userData.show(0); return shadowy(g); }
// a steel paper clip (lies flat; its long axis along x), 33 mm
export function paperClip() { const mm = 0.001, P = [[9, 0], [27, 0], [29.5, 1.75], [27, 3.5], [3, 3.5], [0, 0], [3, -3.5], [31, -3.5], [34, -0.2], [31, 3.2], [18, 3.2]].map(([x, y]) => new THREE.Vector3((x - 17) * mm, 0, y * mm));
  const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P, false, "catmullrom", 0.3), 120, 0.0007, 6, false), new THREE.MeshStandardMaterial({ color: 0xd8262b, metalness: 0.2, roughness: 0.45 })); m.position.y = 0.0005; m.castShadow = true; const g = new THREE.Group(); g.add(m); return g; }
