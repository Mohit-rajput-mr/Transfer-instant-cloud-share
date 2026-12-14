// "Fake coin" — the world: an office break room with two vending machines, built at real size (metres).
// M1: a classic glass-front drinks machine with a mechanical coin mech behind its slot (layout + physics in mech.js).
// M2: a newer machine with an electronic coin validator (two coils on a circuit board).
// Textures, light and props: Poly Haven (CC0). The person: Microsoft Rocketbox (MIT). Everything else is built here.
// No real brand on any product: the drinks, the machine and the coins carry our own made-up designs.
import { THREE, H, RoundedBoxGeometry } from "./kit/hd.js";
import { GLTFLoader } from "./kit/lib/jsm/loaders/GLTFLoader.js";
import { RGBELoader } from "./kit/lib/jsm/loaders/RGBELoader.js";
import { LineSegments2 } from "./kit/lib/jsm/lines/LineSegments2.js";
import { LineSegmentsGeometry } from "./kit/lib/jsm/lines/LineSegmentsGeometry.js";
import { LineMaterial } from "./kit/lib/jsm/lines/LineMaterial.js";
import * as MC from "./mech.js";
const { V } = H; const PI = Math.PI;
export const scene = H.scene;
H.floor.visible = false; H.backdrop.visible = false;
H.cam.near = 0.004; H.cam.far = 40; H.cam.updateProjectionMatrix();
const TL = new THREE.TextureLoader();
const tx = (f, rx, ry = rx, srgb) => { const t = TL.load(f); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };
export const pbr = (name, rx, ry = rx, extra = {}) => new THREE.MeshStandardMaterial({ map: tx(`kit/ph/${name}/${name}_diff_1k.jpg`, rx, ry, true), normalMap: tx(`kit/ph/${name}/${name}_nor_gl_1k.jpg`, rx, ry), roughnessMap: tx(`kit/ph/${name}/${name}_rough_1k.jpg`, rx, ry), ...extra });
export function canvasTex(w, h, draw) { const c = document.createElement("canvas"); c.width = w; c.height = h; const g = c.getContext("2d"); draw(g, w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.userData = { c, g, draw }; return t; }
export const img = (s) => new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = s; });
const gl = new GLTFLoader();
export const load = (u) => new Promise((ok, no) => gl.load(u, (g) => ok(g.scene), undefined, no));
const shadowy = (o) => { o.traverse((m) => { if (m.isMesh) { m.castShadow = m.receiveShadow = true; } }); return o; };
const box = (w, h, d, mat, x, y, z, parent) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; (parent || scene).add(m); return m; };
const rbox = (w, h, d, r, mat, x, y, z, parent) => { const m = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 3, r), mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; (parent || scene).add(m); return m; };
const cyl = (r0, r1, h, mat, seg = 24) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, h, seg), mat); m.castShadow = m.receiveShadow = true; return m; };
const noiseTex = (n = 256, lo = 150, hi = 230, rep = 4) => { const t = canvasTex(n, n, (g, w) => { const im = g.createImageData(w, w); for (let i = 0; i < w * w; i++) { const v = lo + Math.random() * (hi - lo); im.data[i * 4] = im.data[i * 4 + 1] = im.data[i * 4 + 2] = v; im.data[i * 4 + 3] = 255; } g.putImageData(im, 0, 0); });
  t.colorSpace = THREE.NoColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep, rep); return t; };
const brushed = (n = 512) => { const t = canvasTex(n, n, (g, w) => { g.fillStyle = "#b8b8b8"; g.fillRect(0, 0, w, w); for (let i = 0; i < 2600; i++) { const y = Math.random() * w, v = 150 + Math.random() * 100; g.fillStyle = `rgb(${v},${v},${v})`; g.globalAlpha = 0.25; g.fillRect(0, y, w, 1); } });
  t.colorSpace = THREE.NoColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };

// ---------- light: a soft studio HDRI for reflections, the room's ceiling panels as the key ----------
const pm = new THREE.PMREMGenerator(H.r);
const hdr = (f) => new Promise((ok) => new RGBELoader().load(f, (t) => { t.mapping = THREE.EquirectangularReflectionMapping; ok(t); }));
const roomT = await hdr("kit/ph/brown_photostudio_02/brown_photostudio_02_1k.hdr");
export const ENV = { room: pm.fromEquirectangular(roomT).texture };
H.rimA.intensity = 0; H.rimB.intensity = 0;

// ---------- materials ----------
export const MAT = {
  steel: new THREE.MeshStandardMaterial({ color: 0xc9ced3, metalness: 1, roughness: 0.3, roughnessMap: brushed() }),
  zinc: new THREE.MeshStandardMaterial({ color: 0x4d5a6c, metalness: 0.55, roughness: 0.48, roughnessMap: noiseTex(256, 190, 230, 24) }),   // the mech body: dark die-cast, satin
  chrome: new THREE.MeshStandardMaterial({ color: 0xe8ecef, metalness: 1, roughness: 0.12 }),
  black: new THREE.MeshStandardMaterial({ color: 0x141518, metalness: 0.1, roughness: 0.55 }),
  blackSteel: new THREE.MeshStandardMaterial({ color: 0x24262a, metalness: 0.8, roughness: 0.42 }),
  ferrite: new THREE.MeshStandardMaterial({ color: 0x3a3b3d, metalness: 0.15, roughness: 0.85, roughnessMap: noiseTex(128, 160, 255, 3) }),
  brass: new THREE.MeshStandardMaterial({ color: 0xc08a32, metalness: 1, roughness: 0.3 }),
  copper: new THREE.MeshStandardMaterial({ color: 0xc8714a, metalness: 1, roughness: 0.3 }),
  pcb: new THREE.MeshStandardMaterial({ color: 0x1f5f3a, metalness: 0.1, roughness: 0.45 }),
  rubber: new THREE.MeshStandardMaterial({ color: 0x0c0c0d, roughness: 0.95 }),
  plateBlue: new THREE.MeshStandardMaterial({ color: 0x7fa6d8, metalness: 0.05, roughness: 0.8 }),   // the mech backplate: light blue (reads clearly behind dark rails)
  rail: new THREE.MeshStandardMaterial({ color: 0x30363f, metalness: 0.35, roughness: 0.45 }),
  dark: new THREE.MeshStandardMaterial({ color: 0x1d2228, metalness: 0.3, roughness: 0.5 }),
  arm: new THREE.MeshStandardMaterial({ color: 0xf7c21b, metalness: 0.15, roughness: 0.45 }),          // the balance: yellow
  magRed: new THREE.MeshStandardMaterial({ color: 0xe0302a, metalness: 0.1, roughness: 0.45 }),       // the magnet: red
  acrylic: (col, op = 0.42) => new THREE.MeshPhysicalMaterial({ color: col, roughness: 0.15, metalness: 0, transparent: true, opacity: op, depthWrite: false, side: THREE.DoubleSide }),
  smoke: new THREE.MeshPhysicalMaterial({ color: 0x5a6470, roughness: 0.08, metalness: 0, transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide }),
  glass: new THREE.MeshPhysicalMaterial({ color: 0xdfeaf0, roughness: 0.03, metalness: 0, transparent: true, opacity: 0.12, depthWrite: false }),
};

// ================= the break room: tile floor, painted walls, ceiling panels =================
export const ROOM = new THREE.Group(); scene.add(ROOM);
{
  box(8, 0.04, 7, pbr("large_grey_tiles", 8, 7, { color: 0xbfc2c6, roughness: 0.6 }), 0.4, -0.02, 1.6, ROOM);
  const wall = pbr("white_plaster_02", 4, 1.6, { color: 0xb9c4cc });
  box(8, 3.0, 0.12, wall, 0.4, 1.5, -1.0, ROOM);                       // back wall
  box(0.12, 3.0, 7, wall, -3.0, 1.5, 1.6, ROOM); box(0.12, 3.0, 7, wall, 3.6, 1.5, 1.6, ROOM);
  box(8, 0.1, 0.02, MAT.black, 0.4, 0.05, -0.93, ROOM);               // skirting
  box(8, 0.05, 7, new THREE.MeshStandardMaterial({ color: 0xe8eaec, roughness: 0.9 }), 0.4, 3.0, 1.6, ROOM);
  // ceiling: recessed LED panels (the key light of the room)
  const pan = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff4e6, emissiveIntensity: 1.2 });
  for (const [x, z] of [[-1.2, 0.6], [1.0, 0.6], [-1.2, 2.6], [1.0, 2.6]]) box(0.6, 0.01, 0.6, pan, x, 2.97, z, ROOM);
  for (const [x, z] of [[-0.2, 1.4], [1.4, 1.6]]) { const l = new THREE.PointLight(0xfff1de, 3.2, 7, 1.6); l.position.set(x, 2.8, z); ROOM.add(l); }
  // a wall clock, a notice board with pinned papers, a bin
  const clock = canvasTex(256, 256, (g) => { g.fillStyle = "#f6f6f2"; g.beginPath(); g.arc(128, 128, 124, 0, 7); g.fill(); g.lineWidth = 9; g.strokeStyle = "#222"; g.stroke(); g.fillStyle = "#222";
    for (let i = 0; i < 12; i++) { const a = i / 12 * PI * 2; g.fillRect(128 + Math.sin(a) * 100 - 3, 128 - Math.cos(a) * 100 - 9, 6, 18); }
    g.lineCap = "round"; g.lineWidth = 9; g.beginPath(); g.moveTo(128, 128); g.lineTo(128 + 50, 128 - 30); g.stroke(); g.lineWidth = 6; g.beginPath(); g.moveTo(128, 128); g.lineTo(128 - 20, 128 - 92); g.stroke(); });
  const ck = new THREE.Mesh(new THREE.CircleGeometry(0.16, 48), new THREE.MeshStandardMaterial({ map: clock, roughness: 0.5 })); ck.position.set(-1.9, 2.25, -0.935); ROOM.add(ck);
  const board = canvasTex(512, 384, (g, w, h) => { g.fillStyle = "#a27b52"; g.fillRect(0, 0, w, h); for (let i = 0; i < 2500; i++) { g.fillStyle = `rgba(60,35,15,${Math.random() * 0.2})`; g.fillRect(Math.random() * w, Math.random() * h, 3, 3); }
    const pap = [[30, 30, 150, 190, "#f6f3e8"], [200, 40, 130, 110, "#fff5a8"], [350, 30, 130, 170, "#e8f1ff"], [190, 175, 140, 170, "#ffffff"]];
    for (const [x, y, ww, hh, c] of pap) { g.fillStyle = c; g.fillRect(x, y, ww, hh); g.fillStyle = "#555"; for (let k = 0; k < 7; k++) g.fillRect(x + 12, y + 22 + k * 18, ww - 24 - (k % 3) * 18, 5); g.fillStyle = "#c0392b"; g.beginPath(); g.arc(x + ww / 2, y + 8, 6, 0, 7); g.fill(); } });
  box(0.75, 0.56, 0.02, new THREE.MeshStandardMaterial({ map: board, roughness: 0.9 }), -1.95, 1.55, -0.93, ROOM);
  const bin = cyl(0.15, 0.13, 0.42, new THREE.MeshStandardMaterial({ color: 0x2e3338, metalness: 0.6, roughness: 0.4 }), 32); bin.position.set(-0.78, 0.21, -0.55); ROOM.add(bin);
}
// props from Poly Haven
export const props = {};
try { const plant = await load("kit/ph/potted_plant_02/potted_plant_02_1k.gltf"); plant.scale.setScalar(1.15); plant.position.set(-2.55, 0, -0.6); ROOM.add(shadowy(plant)); } catch (e) {}
try { const ch = await load("kit/ph/bar_chair_round_01/bar_chair_round_01_1k.gltf"); ch.position.set(-1.55, 0, 1.25); ch.rotation.y = 0.6; ROOM.add(shadowy(ch)); } catch (e) {}
// a small round table with a mug (our brand on the mug)
{ const top = cyl(0.32, 0.32, 0.03, new THREE.MeshStandardMaterial({ color: 0xe9e6df, roughness: 0.35 }), 48); top.position.set(3.0, 0.74, 0.6); ROOM.add(top);
  const leg = cyl(0.03, 0.03, 0.72, MAT.blackSteel); leg.position.set(3.0, 0.37, 0.6); ROOM.add(leg); const foot = cyl(0.22, 0.24, 0.02, MAT.blackSteel, 32); foot.position.set(3.0, 0.01, 0.6); ROOM.add(foot);
  props.mug = new THREE.Group(); props.mug.position.set(2.8, 0.755, 0.8); ROOM.add(props.mug); }

// ================= M1: the glass-front drinks machine (front at z = 0, x −0.475…0.475, 1.83 m tall) =================
export const M1 = { g: new THREE.Group() }; scene.add(M1.g);
export const SLOT = V(0.30, 1.15, 0);          // the coin slot (vertical): coins go in edge first, faces looking along ±x
export const RET = V(0.385, 1.15, 0);          // the coin return button
export const CUP = V(0.30, 0.935, 0);          // the coin return cup
const BODY = 0x1d2a3a;                         // the cabinet's paint: deep navy
{
  const G = M1.g, paintM = new THREE.MeshPhysicalMaterial({ color: BODY, metalness: 0.35, roughness: 0.38, clearcoat: 0.7, clearcoatRoughness: 0.2 });
  M1.paint = paintM;
  box(0.95, 1.79, 0.82, paintM, 0, 0.93, -0.43, G).name = "cabinet";
  M1.g.children[0].visible = false;             // the cabinet is drawn as panels (so one side can go x-ray)
  const pnl = (w, h, d, x, y, z, m = paintM) => box(w, h, d, m, x, y, z, G);
  pnl(0.02, 1.79, 0.84, -0.465, 0.935, -0.42); M1.side = pnl(0.02, 1.79, 0.84, 0.465, 0.935, -0.42, paintM.clone());   // left side, right side (x-ray)
  M1.side.material.transparent = true;
  pnl(0.95, 1.79, 0.02, 0, 0.935, -0.84); pnl(0.95, 0.02, 0.84, 0, 1.82, -0.42); pnl(0.95, 0.04, 0.84, 0, 0.06, -0.42);
  // front frame round the window, the control column face
  pnl(0.95, 0.10, 0.03, 0, 1.78, -0.015); pnl(0.95, 0.06, 0.03, 0, 0.47, -0.015); pnl(0.04, 1.3, 0.03, -0.455, 1.13, -0.015); pnl(0.03, 1.3, 0.03, 0.185, 1.13, -0.015);
  { const cm = new THREE.MeshPhysicalMaterial({ color: 0x172a44, metalness: 0.4, roughness: 0.35, clearcoat: 0.6 });   // control column face, with an opening for the return cup
    pnl(0.28, 0.43, 0.03, 0.335, 0.695, -0.015, cm); pnl(0.28, 0.82, 0.03, 0.335, 1.37, -0.015, cm); pnl(0.072, 0.05, 0.03, 0.231, 0.935, -0.015, cm); pnl(0.142, 0.05, 0.03, 0.404, 0.935, -0.015, cm); }
  // header: the machine's own name (made up) on a lit sign
  const head = canvasTex(1024, 96, (g, w, h) => { const gr = g.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, "#0e3a66"); gr.addColorStop(1, "#1677c8"); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.fillStyle = "#fff"; g.font = "italic 900 62px Arial"; g.textAlign = "left"; g.fillText("ICE·BOX", 40, 70); g.font = "700 34px Arial"; g.fillStyle = "#cfe8ff"; g.fillText("COLD DRINKS  ·  SNACKS", 360, 62); });
  const hd = new THREE.Mesh(new THREE.PlaneGeometry(0.93, 0.087), new THREE.MeshStandardMaterial({ map: head, emissive: 0xffffff, emissiveMap: head, emissiveIntensity: 0.7, roughness: 0.4 })); hd.position.set(0, 1.78, 0.001); G.add(hd);
  // window glass, inner light strips
  M1.glassM = MAT.glass.clone(); box(0.6, 1.23, 0.006, M1.glassM, -0.135, 1.125, -0.012, G);
  const led = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xeaf4ff, emissiveIntensity: 2.2 });
  for (const x of [-0.425, 0.155]) box(0.012, 1.18, 0.012, led, x, 1.12, -0.04, G);
  const inL = new THREE.PointLight(0xe8f2ff, 0.9, 1.6, 1.4); inL.position.set(-0.13, 1.3, -0.2); G.add(inL);
  // inside: back wall (lighter, so the cans read), five shelves of spiral coils with cans
  box(0.63, 1.25, 0.01, new THREE.MeshStandardMaterial({ color: 0x3d5a78, roughness: 0.6 }), -0.14, 1.12, -0.78, G);
  box(0.01, 1.25, 0.76, new THREE.MeshStandardMaterial({ color: 0x2a2f36, roughness: 0.6 }), 0.172, 1.12, -0.41, G);   // the partition between the products and the control column
  M1.rows = [0.58, 0.81, 1.04, 1.27, 1.50]; M1.cols = [-0.36, -0.215, -0.07, 0.075]; M1.spirals = []; M1.canRows = [];
  const shelfM = new THREE.MeshStandardMaterial({ color: 0x9aa0a6, metalness: 0.6, roughness: 0.4 });
  const PITCH = 0.078, TURNS = 8;
  const helix = new THREE.TubeGeometry(new (class extends THREE.Curve { getPoint(u, o = V()) { const a = u * TURNS * PI * 2; return o.set(Math.sin(a) * 0.04, Math.cos(a) * 0.04 + 0.04, -u * TURNS * PITCH); } })(), 400, 0.0022, 6, false);
  M1.labels = ["FIZZ", "LIME·UP", "COLA", "ORANGE"].map((n, i) => canvasTex(512, 256, (g, w, h) => { const col = ["#d32f2f", "#2e9d48", "#3a2216", "#ef7d16"][i]; g.fillStyle = col; g.fillRect(0, 0, w, h);
    g.fillStyle = "rgba(255,255,255,0.9)"; g.fillRect(0, h * 0.2, w, 8); g.fillRect(0, h * 0.78, w, 8); g.font = "italic 900 92px Arial"; g.textAlign = "center"; g.fillStyle = "#fff"; for (const x of [w * 0.25, w * 0.75]) g.fillText(n, x, h * 0.62); }));
  const canGeo = new THREE.CylinderGeometry(0.033, 0.033, 0.122, 36, 1, false); const lid = new THREE.MeshStandardMaterial({ color: 0xd9dde0, metalness: 1, roughness: 0.25 });
  M1.canMats = M1.labels.map((t) => [new THREE.MeshStandardMaterial({ map: t, metalness: 0.6, roughness: 0.28 }), lid, lid]);
  M1.canGeo = canGeo;
  M1.rows.forEach((y, ri) => {
    box(0.61, 0.012, 0.66, shelfM, -0.14, y - 0.006, -0.45, G);
    const lab = canvasTex(512, 48, (g, w, h) => { g.fillStyle = "#f4f4f2"; g.fillRect(0, 0, w, h); g.fillStyle = "#222"; g.font = "800 30px Arial"; M1.cols.forEach((_, ci) => { g.fillText(`${"ABCDE"[ri]}${ci + 1}  $1.50`, 14 + ci * 128, 34); }); });
    const lb = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.026), new THREE.MeshStandardMaterial({ map: lab, roughness: 0.7 })); lb.position.set(-0.142, y - 0.02, -0.115); G.add(lb);
    M1.cols.forEach((x, ci) => {
      const sp = new THREE.Mesh(helix, MAT.chrome); sp.position.set(x, y, -0.12); sp.castShadow = true; G.add(sp); M1.spirals.push(sp);
      const mot = box(0.06, 0.06, 0.04, MAT.black, x, y + 0.04, -0.75, G);
      const ki = (ri + ci * 2) % 4, row = [];
      for (let k = 0; k < 7; k++) { const c = new THREE.Mesh(canGeo, M1.canMats[ki]); c.castShadow = true; c.position.set(x, y + 0.061, -0.12 - PITCH * (k + 0.5)); c.rotation.y = 0.3 + k; G.add(c); row.push(c); }
      M1.canRows.push({ row, x, y, ri, ci, ki });
    });
  });
  M1.PITCH = PITCH;
  // the control column: display, keypad, bill slot, coin slot, return button, coin return cup
  M1.disp = canvasTex(512, 160, () => {}); const dsp = new THREE.Mesh(new THREE.PlaneGeometry(0.17, 0.053), new THREE.MeshBasicMaterial({ map: M1.disp, toneMapped: false })); dsp.position.set(0.33, 1.6, 0.0036); G.add(dsp);
  rbox(0.19, 0.072, 0.008, 0.003, MAT.black, 0.33, 1.6, -0.001, G);
  M1.setDisp = (l1, l2, col = "#7dff9a") => { const { g, c } = M1.disp.userData; g.fillStyle = "#06110a"; g.fillRect(0, 0, c.width, c.height); g.fillStyle = col; g.textAlign = "center"; g.font = "700 54px 'M', monospace"; g.fillText(l1, c.width / 2, 66); g.font = "700 46px 'M', monospace"; g.fillText(l2 || "", c.width / 2, 130); M1.disp.needsUpdate = true; };
  M1.setDisp("INSERT COINS", "$1.50");
  M1.keys = [];
  const keyT = (s) => canvasTex(64, 64, (g) => { g.fillStyle = "#d9dde2"; g.fillRect(0, 0, 64, 64); g.fillStyle = "#15181c"; g.font = "800 38px Arial"; g.textAlign = "center"; g.fillText(s, 32, 46); });
  ["A", "B", "C", "1", "2", "3", "D", "E", "4", "5", "6", "✓"].forEach((s, i) => { const r = Math.floor(i / 3), c = i % 3; const k = rbox(0.026, 0.02, 0.008, 0.003, new THREE.MeshStandardMaterial({ map: keyT(s), roughness: 0.35, metalness: 0.2 }), 0.30 + c * 0.032, 1.47 - r * 0.026, 0.003, G); M1.keys.push(k); });
  rbox(0.12, 0.022, 0.006, 0.002, MAT.chrome, 0.33, 1.29, 0.002, G); box(0.085, 0.004, 0.01, MAT.black, 0.33, 1.29, 0.004, G);   // bill slot
  const bl = canvasTex(256, 32, (g) => { g.fillStyle = "#cfd6dd"; g.font = "700 22px Arial"; g.fillText("BILLS  $1  $5", 40, 23); }); const bll = new THREE.Mesh(new THREE.PlaneGeometry(0.1, 0.0125), new THREE.MeshBasicMaterial({ map: bl, transparent: true })); bll.position.set(0.33, 1.265, 0.0015); G.add(bll);
  // coin bezel: chrome plate, a vertical slot 2.6 mm × 27 mm (a quarter is 1.75 mm × 24.26 mm), the return button beside it
  M1.bezel = new THREE.Group(); M1.bezel.position.copy(SLOT); G.add(M1.bezel);
  { const bz = M1.bezel; const plate = rbox(0.05, 0.08, 0.006, 0.004, MAT.chrome, 0, 0, 0.003, bz);
    const lip = rbox(0.016, 0.044, 0.008, 0.003, MAT.chrome, 0, 0, 0.007, bz);
    const hole = box(0.0026, 0.027, 0.012, new THREE.MeshBasicMaterial({ color: 0x020203 }), 0, 0, 0.006, bz);
    const lt = canvasTex(128, 64, (g) => { g.fillStyle = "#dfe6ec"; g.font = "800 26px Arial"; g.textAlign = "center"; g.fillText("25¢ 10¢", 64, 26); g.fillText("5¢", 64, 56); });
    const lbl = new THREE.Mesh(new THREE.PlaneGeometry(0.03, 0.015), new THREE.MeshBasicMaterial({ map: lt, transparent: true })); lbl.position.set(0, -0.031, 0.0065); bz.add(lbl); }
  M1.retBtn = new THREE.Group(); M1.retBtn.position.copy(RET); G.add(M1.retBtn);
  { const ring = cyl(0.017, 0.017, 0.006, MAT.chrome, 40); ring.rotation.x = PI / 2; ring.position.z = 0.003; M1.retBtn.add(ring);
    M1.retCap = cyl(0.012, 0.012, 0.008, new THREE.MeshPhysicalMaterial({ color: 0xc8202a, roughness: 0.3, clearcoat: 1 }), 40); M1.retCap.rotation.x = PI / 2; M1.retCap.position.z = 0.008; M1.retBtn.add(M1.retCap);
    const lt = canvasTex(128, 32, (g) => { g.fillStyle = "#dfe6ec"; g.font = "800 24px Arial"; g.textAlign = "center"; g.fillText("RETURN", 64, 24); });
    const l = new THREE.Mesh(new THREE.PlaneGeometry(0.036, 0.009), new THREE.MeshBasicMaterial({ map: lt, transparent: true })); l.position.set(0, -0.026, 0.0016); M1.retBtn.add(l); }
  // coin return cup: a chrome pocket with a clear flap; the returned coins lie on its floor
  M1.cup = new THREE.Group(); M1.cup.position.copy(CUP); G.add(M1.cup);
  { const c = M1.cup; for (const [ww, hh, x, y] of [[0.085, 0.01, 0, 0.03], [0.085, 0.01, 0, -0.03], [0.01, 0.07, -0.0375, 0], [0.01, 0.07, 0.0375, 0]]) rbox(ww, hh, 0.01, 0.003, MAT.chrome, x, y, 0.004, c);
    box(0.066, 0.05, 0.05, new THREE.MeshStandardMaterial({ color: 0x0c0d0f, roughness: 0.6, side: THREE.BackSide }), 0, 0, -0.016, c);
    box(0.064, 0.004, 0.048, MAT.steel, 0, -0.023, -0.016, c);
    M1.cupFlap = new THREE.Group(); M1.cupFlap.position.set(0, 0.024, 0.01); c.add(M1.cupFlap);
    const fm = MAT.smoke.clone(); fm.opacity = 0.1; box(0.064, 0.046, 0.002, fm, 0, -0.023, 0, M1.cupFlap);
    const cl = new THREE.PointLight(0xfff2e0, 0.16, 0.15, 1.2); cl.position.set(0, 0.018, -0.005); c.add(cl);
    const lt = canvasTex(256, 32, (g) => { g.fillStyle = "#dfe6ec"; g.font = "800 22px Arial"; g.textAlign = "center"; g.fillText("COIN RETURN", 128, 24); });
    const l = new THREE.Mesh(new THREE.PlaneGeometry(0.06, 0.0075), new THREE.MeshBasicMaterial({ map: lt, transparent: true })); l.position.set(0, 0.041, 0.0095); c.add(l); }
  // delivery bin with its push flap
  box(0.6, 0.29, 0.03, paintM, -0.135, 0.29, -0.015, G).visible = false;
  M1.bin = new THREE.Group(); M1.bin.position.set(-0.135, 0.13, 0); G.add(M1.bin);
  box(0.56, 0.006, 0.18, MAT.black, 0, 0.0, -0.09, M1.bin); box(0.56, 0.26, 0.006, MAT.black, 0, 0.13, -0.18, M1.bin);
  box(0.6, 0.04, 0.03, paintM, 0, -0.02, -0.015, M1.bin);
  M1.flap = new THREE.Group(); M1.flap.position.set(0, 0.3, 0.0); M1.bin.add(M1.flap);
  { const ft = canvasTex(512, 160, (g, w, h) => { g.fillStyle = "rgba(20,28,38,0.32)"; g.fillRect(0, 0, w, h); g.fillStyle = "rgba(235,242,250,0.9)"; g.font = "900 44px Arial"; g.textAlign = "center"; g.fillText("PUSH", w / 2, 40); });
    box(0.56, 0.26, 0.004, new THREE.MeshPhysicalMaterial({ map: ft, color: 0x9fb4c8, transparent: true, depthWrite: false, roughness: 0.15, metalness: 0, clearcoat: 1 }), 0, -0.13, 0.002, M1.flap); }
  box(0.95, 0.08, 0.02, new THREE.MeshStandardMaterial({ color: 0x0d0f12, roughness: 0.7 }), 0, 0.06, 0.005, G);   // kick plate (grille)
  for (let i = 0; i < 18; i++) box(0.04, 0.008, 0.004, MAT.black, -0.4 + i * 0.047, 0.06, 0.016, G);
  for (const x of [-0.42, 0.42]) for (const z of [-0.06, -0.78]) { const f = cyl(0.025, 0.03, 0.04, MAT.rubber); f.position.set(x, 0.02, z); G.add(f); }
  // the brand inside the scene: an OrbiTransfer sticker on the machine's side, top corner ("pay with a QR: get the receipt by link")
}

// ================= the coin mech (in M1, behind the slot). Local frame = mech.js: X deeper, Y up, coins in Z = 0 =================
// world = (0.30 + Z, 1.15 + Y, −0.03 − X): its plane is the machine's side-to-side plane, so a camera at +x sees it side on.
export const MECH = new THREE.Group(); MECH.position.set(SLOT.x, SLOT.y, -0.03); MECH.rotation.y = PI / 2; scene.add(MECH);
export const mechW = (X, Y, Z = 0) => MECH.localToWorld(V(X, Y, Z));
const P = MC.P;
export const MP = {};   // moving parts
{
  const G = MECH, seg = (a, b, th, depth, mat, z = 0, off = 0) => { const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy); const m = new THREE.Mesh(new THREE.BoxGeometry(L, th, depth), mat);
    const ang = Math.atan2(dy, dx); m.position.set((a[0] + b[0]) / 2 + Math.sin(ang) * (th / 2 + off), (a[1] + b[1]) / 2 - Math.cos(ang) * (th / 2 + off), z); m.rotation.z = ang; m.castShadow = m.receiveShadow = true; G.add(m); return m; };
  // backplate: die-cast zinc with ribs and bosses; behind the coin plane (Z < 0)
  const bp = new THREE.Shape(); bp.moveTo(-0.004, 0.04); bp.lineTo(0.35, 0.04); bp.lineTo(0.35, -0.30); bp.lineTo(-0.004, -0.30); bp.closePath();
  const plate = new THREE.Mesh(new THREE.ExtrudeGeometry(bp, { depth: 0.004, bevelEnabled: true, bevelSize: 0.0012, bevelThickness: 0.0008, bevelSegments: 2 }), MAT.plateBlue); plate.position.z = -0.0105; plate.castShadow = plate.receiveShadow = true; G.add(plate); MP.plate = plate;
  for (const [x0, y0, x1, y1] of [[0.0, 0.038, 0.345, 0.038], [0.0, -0.298, 0.345, -0.298], [0.347, 0.04, 0.347, -0.30]]) seg([x0, y0], [x1, y1], 0.004, 0.01, MAT.dark, -0.004);
  for (const [x, y] of [[0.01, 0.03], [0.335, 0.03], [0.335, -0.285], [0.01, -0.285], [0.17, -0.18]]) { const s = cyl(0.0035, 0.0035, 0.003, MAT.chrome, 16); s.rotation.x = PI / 2; s.position.set(x, y, 0.0045); G.add(s);
    const sl = box(0.005, 0.0008, 0.001, MAT.black, x, y, 0.0062, G); sl.rotation.z = 0.6; }
  const inset = new THREE.MeshStandardMaterial({ color: 0x6d93c6, metalness: 0.05, roughness: 0.8 });
  for (const [x0, x1, y0, y1] of [[0.04, 0.115, -0.11, -0.02], [0.13, 0.31, -0.15, -0.13], [0.02, 0.2, -0.25, -0.225]]) box(x1 - x0, y1 - y0, 0.001, inset, (x0 + x1) / 2, (y0 + y1) / 2, -0.0058, G);
  const stamp = (txt, x, y, w = 0.05, col = "#c9d1d9") => { const t = canvasTex(512, 96, (c, ww, hh) => { c.fillStyle = col; c.font = "800 64px Arial"; c.textAlign = "center"; c.fillText(txt, ww / 2, 70); });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, w * 96 / 512), new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: 0.6 })); m.position.set(x, y, -0.0052); G.add(m); };
  stamp("ACCEPT", (P.knife[0] + P.far[0]) / 2, -0.262, 0.03, "#0f7a3a"); stamp("◂ REJECT", 0.12, -0.232, 0.05, "#c2410c"); stamp("CM-25", 0.08, -0.065, 0.04, "#2a3a50"); stamp("WEIGH", 0.12, -0.035, 0.035, "#2a3a50");
  const ys = canvasTex(256, 128, (c, ww, hh) => { c.fillStyle = "#f2c230"; c.fillRect(0, 0, ww, hh); c.fillStyle = "#1a1a1a"; c.font = "900 54px Arial"; c.textAlign = "center"; c.fillText("25¢", ww / 2, 60); c.font = "800 28px Arial"; c.fillText("US ONLY", ww / 2, 104); });
  const yl = new THREE.Mesh(new THREE.PlaneGeometry(0.024, 0.012), new THREE.MeshStandardMaterial({ map: ys, roughness: 0.7 })); yl.position.set(0.29, 0.02, -0.0052); G.add(yl);
  const stk = canvasTex(256, 96, (g, w, h) => { g.fillStyle = "#e9e4d6"; g.fillRect(0, 0, w, h); g.fillStyle = "#222"; g.font = "800 34px Arial"; g.fillText("CM-25", 14, 40); g.font = "600 22px Arial"; g.fillText("25¢ ACCEPTOR · MECH", 14, 72); });
  const st = new THREE.Mesh(new THREE.PlaneGeometry(0.05, 0.019), new THREE.MeshStandardMaterial({ map: stk, roughness: 0.8 })); st.position.set(0.06, -0.24, -0.0058); G.add(st);
  // entry chute (the slot's back), its cap, and the anti-string pawl: a toothed, one-way gate hanging in the entry
  seg([0.031, 0.034], [0.031, -0.004], 0.0025, 0.009, MAT.rail); seg([0.0, 0.034], [0.031, 0.034], 0.0025, 0.009, MAT.rail);
  MP.pawl = new THREE.Group(); MP.pawl.position.set(0.026, 0.028, 0.0); G.add(MP.pawl);
  { const sh = new THREE.Shape(); sh.moveTo(0, 0.002); sh.lineTo(-0.006, -0.002); for (let i = 0; i < 5; i++) { sh.lineTo(-0.008 - i * 0.0018, -0.004 - i * 0.0026); sh.lineTo(-0.006 - i * 0.0018, -0.0058 - i * 0.0026); } sh.lineTo(-0.0125, -0.019); sh.lineTo(0.002, -0.002); sh.closePath();
    const pm2 = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.0016, bevelEnabled: false }), MAT.dark); pm2.position.z = 0.0034; MP.pawl.add(pm2);
    const pin = cyl(0.0012, 0.0012, 0.012, MAT.chrome, 12); pin.rotation.x = PI / 2; MP.pawl.add(pin); }
  // rail 1 with the undersize gap; the light-coin gap; the balance (cradle on a pivot with a counterweight); rail 2
  MP.r1 = []; for (const r of [P.r1a, P.r1b]) MP.r1.push(seg(r[0], r[1], 0.0026, 0.009, MAT.rail), seg(r[0], r[1], 0.009, 0.0012, MAT.rail, -0.0048, 0.0));
  // rail 2 sits on a hinged gate: the coin return lever swings it back out of the coin's path
  MP.r2 = new THREE.Group(); G.add(MP.r2);
  for (const m of [seg(P.r2[0], P.r2[1], 0.0026, 0.009, MAT.rail), seg(P.r2[0], P.r2[1], 0.009, 0.0012, MAT.rail, -0.0048, 0.0), seg(P.r2[0], [P.r2[0][0], P.r2[0][1] + 0.012], 0.002, 0.009, MAT.rail)]) MP.r2.add(m);
  MP.cradle = new THREE.Group(); MP.cradle.position.set(P.cradle.piv[0], P.cradle.piv[1], 0); G.add(MP.cradle);
  { const c = MP.cradle, hf = P.cradle.half, y = P.cradle.y; box(hf * 2, 0.0022, 0.009, MAT.arm, 0, y - 0.0011, 0, c); box(hf * 2, 0.006, 0.0012, MAT.arm, 0, y - 0.003, -0.0048, c);
    box(0.0025, 0.004, 0.009, MAT.arm, -hf + 0.001, y + 0.001, 0, c).visible = false;
    const arm = box(0.003, 0.028, 0.002, MAT.arm, 0.004, -0.012, -0.002, c); arm.rotation.z = -0.15;
    MP.cw = rbox(0.014, 0.01, 0.006, 0.0015, new THREE.MeshStandardMaterial({ color: 0x6e7378, metalness: 0.9, roughness: 0.45 }), 0.007, -0.027, -0.002, c);
    const pv = cyl(0.0022, 0.0022, 0.016, MAT.chrome, 16); pv.rotation.x = PI / 2; c.add(pv); }
  // the magnet: two ferrite blocks either side of rail 2, steel pole plates, a bracket hinged on the return lever
  MP.mag = new THREE.Group(); const mcx = (P.mag.x0 + P.mag.x1) / 2, mw = P.mag.x1 - P.mag.x0; MP.mag.position.set(mcx, P.mag.yc + 0.03, 0); G.add(MP.mag); MP.magHome = MP.mag.position.clone();
  { const g = MP.mag; MP.magNear = []; for (const s of [1, -1]) { const fm = s > 0 ? MAT.magRed.clone() : MAT.magRed, sm = s > 0 ? MAT.rail.clone() : MAT.rail;
      const f = rbox(mw, 0.026, 0.006, 0.0012, fm, 0, -0.03, s * 0.0072, g), p = box(mw + 0.002, 0.028, 0.0012, sm, 0, -0.03, s * 0.0108, g); if (s > 0) { fm.transparent = sm.transparent = true; MP.magNear.push(f, p); } }
    // the yoke: a red arch over the rail joins the two legs into a horseshoe magnet; silver pole tips at the bottom of each leg
    { const sh = new THREE.Shape(); sh.absarc(0, 0, 0.0102, 0, Math.PI, false); sh.lineTo(-0.0042, 0); sh.absarc(0, 0, 0.0042, Math.PI, 0, true); sh.lineTo(0.0102, 0);
      const yk = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: mw, bevelEnabled: true, bevelSize: 0.0006, bevelThickness: 0.0006, bevelSegments: 2, curveSegments: 24 }), MAT.magRed);
      yk.rotation.y = Math.PI / 2; yk.position.set(-mw / 2, -0.017, 0); yk.castShadow = yk.receiveShadow = true; g.add(yk); MP.yoke = yk; }
    for (const s of [1, -1]) { const cm = s > 0 ? MAT.chrome.clone() : MAT.chrome; const tp = box(mw + 0.0004, 0.005, 0.0064, cm, 0, -0.0405, s * 0.0072, g); if (s > 0) { cm.transparent = true; MP.magNear.push(tp); } }
    const hb = cyl(0.0024, 0.0024, 0.028, MAT.chrome, 16); hb.rotation.x = PI / 2; hb.position.set(-mw / 2 - 0.004, -0.012, 0); g.add(hb);
    const lab = canvasTex(128, 64, (c) => { c.fillStyle = "#e9e4d6"; c.fillRect(0, 0, 128, 64); c.fillStyle = "#c0392b"; c.font = "900 30px Arial"; c.textAlign = "center"; c.fillText("N", 64, 46); });
    const l = new THREE.Mesh(new THREE.PlaneGeometry(0.008, 0.004), new THREE.MeshStandardMaterial({ map: lab })); l.position.set(0, -0.024, 0.0115); g.add(l); }
  // knife edge, reject slide (to the coin return), accept chute (to the coin tube)
  MP.knife = seg(P.knife, [P.knife[0], -0.25], 0.0018, 0.009, MAT.rail);
  { const tip = new THREE.Mesh(new THREE.ConeGeometry(0.0016, 0.004, 4), MAT.rail); tip.position.set(P.knife[0], P.knife[1] + 0.0005, 0); G.add(tip); }
  seg(P.rejTop[0], P.rejTop[1], 0.0022, 0.009, MAT.rail); seg(P.rejTop[0], P.rejTop[1], 0.008, 0.0012, MAT.rail, -0.0048);
  seg(P.far, [P.far[0], -0.295], 0.0018, 0.009, MAT.rail); { const tip = new THREE.Mesh(new THREE.ConeGeometry(0.0016, 0.004, 4), MAT.rail); tip.position.set(P.far[0], P.far[1] + 0.0005, 0); G.add(tip); }
  seg([P.backX, -0.06], [P.backX, -0.295], 0.0022, 0.009, MAT.rail);
  // coloured acrylic chute plates behind the coin path: green = accept (between the knife and the far edge), orange = reject
  const plateQ = (pts, mat, z = -0.0052) => { const s = new THREE.Shape(); s.moveTo(...pts[0]); for (const p of pts.slice(1)) s.lineTo(...p); s.closePath(); const m = new THREE.Mesh(new THREE.ShapeGeometry(s), mat); m.position.z = z; m.renderOrder = 2; G.add(m); return m; };
  MP.accPlate = plateQ([[P.knife[0], P.knife[1]], [P.far[0], P.far[1]], [P.far[0], -0.295], [P.knife[0], -0.295]], MAT.acrylic(0x22c55e, 0.55));
  MP.fastPlate = plateQ([[P.far[0], P.far[1]], [P.backX, P.far[1] + 0.02], [P.backX, -0.295], [P.far[0], -0.295]], MAT.acrylic(0xff7a1a, 0.5));
  MP.rejPlate = plateQ([[P.rejTop[0][0], P.rejTop[0][1]], [P.knife[0], P.knife[1] - 0.004], [P.knife[0], -0.295], [0.0, -0.295], [0.0, P.rejTop[1][1] - 0.004], [P.rejTop[1][0], P.rejTop[1][1]]], MAT.acrylic(0xff7a1a, 0.35), -0.0054);
  // the thickness gauge: two purple spring stops either side of the coin path, just inside the slot (a coin thicker than 2.1 mm can't pass)
  MP.stops = new THREE.Group(); MP.stops.position.set(P.stops[0], P.stops[1] - 0.0128, 0); G.add(MP.stops);
  { const pm = new THREE.MeshStandardMaterial({ color: 0x8b5cf6, metalness: 0.1, roughness: 0.4 }); MP.stopJaw = [];
    for (const s of [1, -1]) { const j = new THREE.Group(); j.position.z = s * (MC.Q.maxH / 2 + 0.0009); MP.stops.add(j); MP.stopJaw.push(j);
      rbox(0.014, 0.004, 0.0018, 0.0006, pm, 0, 0, 0, j); const sp = new THREE.Mesh(new THREE.TubeGeometry(new (class extends THREE.Curve { getPoint(u, o = V()) { const a = u * 6 * PI * 2; return o.set(Math.sin(a) * 0.0011, Math.cos(a) * 0.0011, u * 0.005 * s); } })(), 80, 0.00022, 5), MAT.chrome); sp.position.z = s * 0.0009; j.add(sp); } }
  // the spring pin over rail 1b: it presses on each coin's face at the coin's centre line; a hole lets it drop in
  const r1bY = (x) => P.r1b[0][1] + (x - P.r1b[0][0]) / (P.r1b[1][0] - P.r1b[0][0]) * (P.r1b[1][1] - P.r1b[0][1]);
  MP.pinG = new THREE.Group(); MP.pinG.position.set(P.pin[0], r1bY(P.pin[0]) + 0.0121 + 0.0013, 0); G.add(MP.pinG);
  { const cm = new THREE.MeshStandardMaterial({ color: 0x06b6d4, metalness: 0.3, roughness: 0.35 }); MP.pin = new THREE.Group(); MP.pinG.add(MP.pin);
    const pn = cyl(0.0014, 0.0014, 0.006, cm, 20); pn.rotation.x = PI / 2; pn.position.z = 0.0003 + 0.003; MP.pin.add(pn);
    const hd = cyl(0.0026, 0.0026, 0.0012, cm, 20); hd.rotation.x = PI / 2; hd.position.z = 0.0066; MP.pin.add(hd);
    const sp = new THREE.Mesh(new THREE.TubeGeometry(new (class extends THREE.Curve { getPoint(u, o = V()) { const a = u * 7 * PI * 2; return o.set(Math.sin(a) * 0.0022, Math.cos(a) * 0.0022, 0.0072 + u * 0.006); } })(), 90, 0.00025, 5), MAT.chrome); MP.pinG.add(sp);
    const br = box(0.008, 0.003, 0.002, MAT.dark, 0, 0, 0.0142, MP.pinG); }
  MP.pinG.userData.r1bY = r1bY;
  MP.tube = new THREE.Group(); MP.tube.position.set(P.knife[0] + 0.03, -0.25, 0); G.add(MP.tube);
  { const tb = new THREE.Mesh(new THREE.CylinderGeometry(0.0135, 0.0135, 0.11, 32, 1, true), MAT.smoke.clone()); tb.rotation.x = PI / 2; tb.rotation.z = 0; MP.tube.add(tb); tb.visible = false; }
  // the front gate: a hinged smoked polycarbonate cover over the coin path (real mechs have one; we fade it for the x-ray view)
  const gs = new THREE.Shape(); gs.moveTo(-0.002, 0.036); gs.lineTo(0.32, 0.036); gs.lineTo(0.32, -0.255); gs.lineTo(-0.002, -0.255); gs.closePath();
  MP.cover = new THREE.Mesh(new THREE.ShapeGeometry(gs), MAT.smoke.clone()); MP.cover.position.z = 0.0062; G.add(MP.cover);
  // the return lever: a steel bar from the return button over the top of the mech; pushing it swings the magnet and wipes the rails
  MP.lever = new THREE.Group(); MP.lever.position.set(0.0, 0.05, 0.0); G.add(MP.lever);
  { box(0.2, 0.004, 0.0025, MAT.dark, 0.1, 0, 0.0085, MP.lever); for (const x of [0.03, 0.17]) { const s = cyl(0.002, 0.002, 0.004, MAT.chrome, 12); s.rotation.x = PI / 2; s.position.set(x, 0, 0.0105); MP.lever.add(s); } }
  MP.spring = new THREE.Mesh(new THREE.TubeGeometry(new (class extends THREE.Curve { getPoint(u, o = V()) { const a = u * 12 * PI * 2; return o.set(u * 0.022, Math.sin(a) * 0.0018, Math.cos(a) * 0.0018); } })(), 200, 0.0003, 5), MAT.rail);
  MP.spring.position.set(0.205, 0.05, 0.0085); G.add(MP.spring);
  G.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
}

// ================= coins: real sizes, our own designs (no real coin art) =================
// The quarter: copper-nickel faces over a copper core. On the reeded edge the core shows as a copper stripe (true of every clad US quarter).
const faceTex = (lines, ring = true, extra) => canvasTex(512, 512, (g, w) => { g.fillStyle = "#808080"; g.fillRect(0, 0, w, w); const c = w / 2;
  if (ring) { g.strokeStyle = "#d8d8d8"; g.lineWidth = 18; g.beginPath(); g.arc(c, c, 238, 0, 7); g.stroke(); }
  for (let i = 0; i < 60; i++) { const a = i / 60 * PI * 2; g.fillStyle = "#b8b8b8"; g.beginPath(); g.arc(c + Math.cos(a) * 214, c + Math.sin(a) * 214, 5, 0, 7); g.fill(); }   // beaded border
  if (extra) extra(g, c); g.fillStyle = "#d0d0d0"; g.textAlign = "center"; for (const [s, f, y] of lines) { g.font = f; g.fillText(s, c, c + y); } });
const heightToNormal = (ht, k = 3) => { const s = ht.userData.c, w = s.width, d = s.getContext("2d").getImageData(0, 0, w, w).data; const out = document.createElement("canvas"); out.width = out.height = w; const o = out.getContext("2d"), id = o.createImageData(w, w);
  for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4, hx = (d[(y * w + Math.min(w - 1, x + 1)) * 4] - d[(y * w + Math.max(0, x - 1)) * 4]) / 255, hy = (d[(Math.min(w - 1, y + 1) * w + x) * 4] - d[(Math.max(0, y - 1) * w + x) * 4]) / 255;
    const n = V(-hx * k, hy * k, 1).normalize(); id.data[i] = (n.x * 0.5 + 0.5) * 255; id.data[i + 1] = (n.y * 0.5 + 0.5) * 255; id.data[i + 2] = (n.z * 0.5 + 0.5) * 255; id.data[i + 3] = 255; }
  o.putImageData(id, 0, 0); const t = new THREE.CanvasTexture(out); t.anisotropy = 8; return t; };
const laurel = (g, c) => { g.strokeStyle = "#c4c4c4"; g.lineWidth = 7; for (const s of [-1, 1]) for (let i = 0; i < 9; i++) { const a = PI / 2 + s * (0.35 + i * 0.2); g.beginPath(); g.ellipse(c + Math.cos(a) * 165, c + Math.sin(a) * 165, 22, 9, a + s * 0.9, 0, 7); g.stroke(); } };
const FACES = {
  q: faceTex([["25", "900 190px Georgia", 70], ["CENTS", "700 54px Georgia", 140], ["★ ★ ★", "700 40px Georgia", -120]], true, laurel),
  q2: faceTex([["QUARTER", "800 62px Georgia", -40], ["DOLLAR", "800 62px Georgia", 40], ["2026", "700 48px Georgia", 130]], true),
  d: faceTex([["10", "900 200px Georgia", 72], ["CENTS", "700 56px Georgia", 150]], true, laurel),
  big: faceTex([["50", "900 210px Georgia", 72], ["HALF", "700 56px Georgia", -110]], true, laurel),
  ca: faceTex([["25", "900 180px Georgia", 60], ["CENTS", "700 54px Georgia", 130], ["✱", "700 70px Georgia", -120]], true),
  tok: faceTex([["TOKEN", "900 86px Arial", 30], ["NO CASH VALUE", "700 32px Arial", 100]], false),
};
const NRM = Object.fromEntries(Object.entries(FACES).map(([k, t]) => [k, heightToNormal(t, 2.6)]));
const edgeTex = (bands, reeds) => { const t = canvasTex(1024, 64, (g, w, h) => { for (const [y0, y1, col] of bands) { g.fillStyle = col; g.fillRect(0, y0 * h, w, (y1 - y0) * h); } });
  const n = canvasTex(256, 16, (g, w, h) => { for (let x = 0; x < w; x++) { const v = Math.sin((x / w) * PI * 2 * 8); g.fillStyle = `rgb(${128 + v * 110},128,255)`; g.fillRect(x, 0, 1, h); } }); n.colorSpace = THREE.NoColorSpace; n.wrapS = THREE.RepeatWrapping; n.repeat.x = reeds / 8;
  return [t, n]; };
function coinMats(kind) {
  const cuni = 0xd2d3d0, face = (nm, col, rough, metal = 1) => new THREE.MeshStandardMaterial({ color: col, metalness: metal, roughness: rough, normalMap: nm, normalScale: new THREE.Vector2(1.1, 1.1) });
  if (kind === "quarter" || kind === "worn" || kind === "dime") { const [e, n] = edgeTex([[0, 0.17, "#d6d7d4"], [0.17, 0.83, "#c46a3f"], [0.83, 1, "#d6d7d4"]], kind === "dime" ? 118 : 119);
    const em = new THREE.MeshStandardMaterial({ map: e, normalMap: n, metalness: 1, roughness: 0.32 }); const r = kind === "worn" ? 0.62 : 0.24, col = kind === "worn" ? 0x6f6656 : cuni;
    const nf = kind === "dime" ? NRM.d : NRM.q; return [em, face(nf, col, r), face(kind === "dime" ? NRM.d : NRM.q2, col, r)]; }
  if (kind === "big") { const [e, n] = edgeTex([[0, 0.17, "#d6d7d4"], [0.17, 0.83, "#c46a3f"], [0.83, 1, "#d6d7d4"]], 150); return [new THREE.MeshStandardMaterial({ map: e, normalMap: n, metalness: 1, roughness: 0.3 }), face(NRM.big, cuni, 0.25), face(NRM.big, cuni, 0.25)]; }
  if (kind === "canada") { const [e, n] = edgeTex([[0, 1, "#cfd2d4"]], 126); return [new THREE.MeshStandardMaterial({ map: e, normalMap: n, metalness: 1, roughness: 0.28 }), face(NRM.ca, 0xd9dbdc, 0.2), face(NRM.ca, 0xd9dbdc, 0.2)]; }
  if (kind === "token") { const m = new THREE.MeshPhysicalMaterial({ color: 0x7b3fb8, roughness: 0.35, clearcoat: 0.6, normalMap: NRM.tok, normalScale: new THREE.Vector2(0.8, 0.8) }); return [new THREE.MeshPhysicalMaterial({ color: 0x6a2fa4, roughness: 0.4 }), m, m]; }
  if (kind === "copper") { NRM.slug ??= heightToNormal(canvasTex(512, 512, (g, s) => { g.fillStyle = "#808080"; g.fillRect(0, 0, s, s); for (let r = s / 2; r > 4; r -= 3) { const v = 110 + Math.random() * 40 | 0; g.strokeStyle = `rgb(${v},${v},${v})`; g.lineWidth = 1.5; g.beginPath(); g.arc(s / 2, s / 2, r, 0, 2 * PI); g.stroke(); } }), 1.2);
    const f = new THREE.MeshStandardMaterial({ color: 0xc99a7c, metalness: 1, roughness: 0.2, normalMap: NRM.slug }), e = new THREE.MeshStandardMaterial({ color: 0xbf8c6c, metalness: 1, roughness: 0.26, roughnessMap: noiseTex(128, 140, 230, 2) }); return [e, f, f]; }
  if (kind === "lead") { const m = new THREE.MeshStandardMaterial({ color: 0x6f7780, metalness: 0.6, roughness: 0.62, roughnessMap: noiseTex(128, 120, 230, 2) }); return [m, m, m]; }   // dull grey lead
  if (kind === "alloyThin" || kind === "alloyThick") { const m = new THREE.MeshStandardMaterial({ color: 0xd9894a, metalness: 0.9, roughness: 0.3, roughnessMap: noiseTex(128, 150, 230, 2) }); return [m, m, m]; }   // reddish copper alloy
  if (kind === "holed") { const m = new THREE.MeshStandardMaterial({ color: 0xe3b341, metalness: 0.9, roughness: 0.3 }); return [m, m, m]; }   // brass token
  if (kind === "washer") { const m = new THREE.MeshStandardMaterial({ color: 0xb9bec4, metalness: 1, roughness: 0.42, roughnessMap: noiseTex(128, 120, 230, 2) }); return [m, m, m]; }
}
/** a coin: a group whose local Z is the coin's axis (faces look along ±Z), spun about Z with .spin */
export function coin(kind) {
  const C = MC.COINS[kind === "worn" ? "quarter" : kind]; const g = new THREE.Group(); g.userData.kind = kind; g.userData.C = C;
  let geo; if (kind === "washer" || kind === "holed") { const ri = kind === "holed" ? C.hole : 0.0042; const pts = [V(ri, -C.h / 2), V(C.r, -C.h / 2), V(C.r, C.h / 2), V(ri, C.h / 2), V(ri, -C.h / 2)].map((p) => new THREE.Vector2(p.x, p.y)); geo = new THREE.LatheGeometry(pts, 64); }
  else { geo = new THREE.CylinderGeometry(C.r, C.r, C.h, 96, 1); const uv = geo.attributes.uv, p = geo.attributes.position, n = geo.attributes.normal; for (let i = 0; i < p.count; i++) if (Math.abs(n.getY(i)) > 0.9) uv.setXY(i, 0.5 + p.getX(i) / (2 * C.r), 0.5 - p.getZ(i) / (2 * C.r) * Math.sign(n.getY(i))); }
  const mats = coinMats(kind); const m = new THREE.Mesh(geo, kind === "washer" || kind === "holed" ? mats[0] : mats); m.rotation.x = PI / 2; m.castShadow = m.receiveShadow = true; g.add(m); g.userData.mesh = m; outline(m); return g;
}

// ================= M2: the newer machine (front at z = 0, x 0.725…1.575) with an electronic validator =================
export const M2 = { g: new THREE.Group() }; scene.add(M2.g); M2.g.position.set(2.1, 0, 0);
export const SLOT2 = V(2.1 + 0.27, 1.12, 0);
{
  const G = M2.g, paintM = new THREE.MeshPhysicalMaterial({ color: 0x2c3036, metalness: 0.5, roughness: 0.3, clearcoat: 0.8, clearcoatRoughness: 0.15 });
  const pnl = (w, h, d, x, y, z, m = paintM) => box(w, h, d, m, x, y, z, G);
  pnl(0.02, 1.85, 0.8, -0.415, 0.94, -0.4); M2.side = pnl(0.02, 1.85, 0.8, 0.415, 0.94, -0.4, paintM.clone()); M2.side.material.transparent = true;
  pnl(0.85, 1.85, 0.02, 0, 0.94, -0.8); pnl(0.85, 0.02, 0.8, 0, 1.86, -0.4); pnl(0.85, 0.04, 0.8, 0, 0.04, -0.4);
  pnl(0.85, 0.1, 0.03, 0, 1.81, -0.015); pnl(0.85, 0.3, 0.03, 0, 0.17, -0.015); pnl(0.03, 1.42, 0.03, -0.41, 1.04, -0.015); pnl(0.22, 1.42, 0.03, 0.3, 1.04, -0.015, new THREE.MeshPhysicalMaterial({ color: 0x23272d, metalness: 0.4, roughness: 0.3, clearcoat: 0.6 }));
  box(0.58, 1.38, 0.006, MAT.glass.clone(), -0.105, 1.04, -0.012, G);
  const led = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xeaf4ff, emissiveIntensity: 2.0 }); for (const x of [-0.39, 0.18]) box(0.01, 1.3, 0.01, led, x, 1.04, -0.04, G);
  const inL = new THREE.PointLight(0xe8f2ff, 0.7, 1.4, 1.4); inL.position.set(-0.1, 1.2, -0.2); G.add(inL);
  box(0.8, 1.36, 0.01, new THREE.MeshStandardMaterial({ color: 0x2c3e55, roughness: 0.6 }), -0.06, 1.04, -0.76, G);
  for (const y of [0.42, 0.7, 0.98, 1.26, 1.54]) { box(0.56, 0.01, 0.6, new THREE.MeshStandardMaterial({ color: 0x9aa0a6, metalness: 0.6, roughness: 0.4 }), -0.105, y, -0.42, G);
    for (let i = 0; i < 5; i++) { const c = new THREE.Mesh(M1.canGeo, M1.canMats[(i + Math.round(y * 10)) % 4]); c.position.set(-0.34 + i * 0.11, y + 0.066, -0.16); c.castShadow = true; G.add(c);
      const c2 = c.clone(); c2.position.z = -0.32; G.add(c2); } }
  // touchscreen (our brand on its idle ad), card tap pad, coin slot, coin return
  M2.screen = canvasTex(400, 640, () => {}); const sc = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.256), new THREE.MeshBasicMaterial({ map: M2.screen, toneMapped: false })); sc.position.set(0.3, 1.5, 0.002); G.add(sc);
  rbox(0.18, 0.28, 0.008, 0.006, MAT.black, 0.3, 1.5, -0.002, G);
  const pad = canvasTex(256, 256, (g) => { g.fillStyle = "#15181c"; g.fillRect(0, 0, 256, 256); g.strokeStyle = "#9fd8ff"; g.lineWidth = 8; for (const r of [30, 55, 80]) { g.beginPath(); g.arc(128, 128, r, -0.8, 0.8); g.stroke(); } });
  rbox(0.1, 0.1, 0.01, 0.008, new THREE.MeshStandardMaterial({ map: pad, roughness: 0.4 }), 0.3, 1.27, 0.0, G);
  const bz = rbox(0.045, 0.07, 0.006, 0.004, MAT.chrome, SLOT2.x - 2.1, SLOT2.y, 0.003, G); box(0.0026, 0.027, 0.012, new THREE.MeshBasicMaterial({ color: 0x020203 }), SLOT2.x - 2.1, SLOT2.y, 0.006, G);
  rbox(0.075, 0.06, 0.01, 0.004, MAT.chrome, SLOT2.x - 2.1, 0.93, 0.004, G); box(0.06, 0.04, 0.04, new THREE.MeshStandardMaterial({ color: 0x0c0d0f, side: THREE.BackSide }), SLOT2.x - 2.1, 0.93, -0.015, G);
  for (const x of [-0.38, 0.38]) for (const z of [-0.06, -0.74]) { const f = cyl(0.025, 0.03, 0.04, MAT.rubber); f.position.set(x, 0.02, z); G.add(f); }
}
// the electronic validator inside M2, behind its slot: a short inclined rail between two coils on a circuit board, then a gate
export const VAL = new THREE.Group(); VAL.position.set(SLOT2.x, SLOT2.y, -0.03); VAL.rotation.y = PI / 2; scene.add(VAL);
export const VP = { rail: [[0.004, -0.032], [0.13, -0.078]], coil: [0.066, -0.043], coilR: 0.0175, gate: [0.142, -0.08] };
{
  const G = VAL, seg = (a, b, th, depth, mat, z = 0) => { const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy); const m = new THREE.Mesh(new THREE.BoxGeometry(L, th, depth), mat); const ang = Math.atan2(dy, dx);
    m.position.set((a[0] + b[0]) / 2 + Math.sin(ang) * th / 2, (a[1] + b[1]) / 2 - Math.cos(ang) * th / 2, z); m.rotation.z = ang; m.castShadow = m.receiveShadow = true; G.add(m); return m; };
  const housing = new THREE.MeshStandardMaterial({ color: 0x2a2d31, roughness: 0.5, metalness: 0.1 });
  box(0.19, 0.15, 0.004, housing, 0.085, -0.05, -0.0125, G);
  seg(VP.rail[0], VP.rail[1], 0.0025, 0.009, MAT.steel); seg([0.0, 0.03], [0.0, -0.03], 0.002, 0.009, MAT.steel); seg([0.03, 0.03], [0.03, -0.01], 0.002, 0.009, MAT.steel);
  // the PCB behind the coin path: copper traces, a microcontroller, capacitors, an LED
  M2.pcb = new THREE.Group(); M2.pcb.position.set(0.11, -0.02, -0.0095); G.add(M2.pcb);
  { const tr = canvasTex(512, 384, (g, w, h) => { g.fillStyle = "#1f5f3a"; g.fillRect(0, 0, w, h); g.strokeStyle = "#c9a14a"; g.lineWidth = 5; for (let i = 0; i < 14; i++) { g.beginPath(); g.moveTo(20 + i * 34, h); g.lineTo(20 + i * 34, h - 120 - (i % 4) * 30); g.lineTo(120 + i * 22, 90 + (i % 3) * 20); g.stroke(); }
      g.fillStyle = "#e8e8e8"; g.font = "700 22px Arial"; g.fillText("VAL-2 · DUAL COIL", 20, 34); });
    box(0.075, 0.056, 0.0016, new THREE.MeshStandardMaterial({ map: tr, roughness: 0.45 }), 0, 0, 0, M2.pcb);
    rbox(0.016, 0.016, 0.003, 0.0006, MAT.black, 0.012, 0.006, 0.002, M2.pcb);
    for (let i = 0; i < 4; i++) { const c = cyl(0.0022, 0.0022, 0.005, new THREE.MeshStandardMaterial({ color: 0x1e3f8a, roughness: 0.4 }), 16); c.rotation.x = PI / 2; c.position.set(-0.025 + i * 0.006, -0.018, 0.0033); M2.pcb.add(c); }
    M2.led = cyl(0.0016, 0.0016, 0.002, new THREE.MeshStandardMaterial({ color: 0x113311, emissive: 0x22ff55, emissiveIntensity: 0 }), 12); M2.led.rotation.x = PI / 2; M2.led.position.set(0.03, 0.022, 0.002); M2.pcb.add(M2.led); }
  // two pot-core coils, one each side of the coin plane: a ferrite cup, a copper winding, its centre post
  M2.coils = [];
  for (const s of [1, -1]) { const c = new THREE.Group(); c.position.set(VP.coil[0], VP.coil[1], s * 0.0062); c.rotation.x = s > 0 ? -PI / 2 : PI / 2; G.add(c);
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(VP.coilR, VP.coilR, 0.007, 48, 1, true), MAT.ferrite); cup.position.y = -0.0035; c.add(cup);
    const back = cyl(VP.coilR, VP.coilR, 0.0015, MAT.ferrite, 48); back.position.y = -0.0068; c.add(back);
    const wind = new THREE.Mesh(new THREE.TorusGeometry(0.0108, 0.0034, 12, 64), MAT.copper); wind.rotation.x = PI / 2; wind.position.y = -0.0035; c.add(wind);
    const post = cyl(0.005, 0.005, 0.007, MAT.ferrite, 24); post.position.y = -0.0035; c.add(post); M2.coils.push(c); }
  // the accept gate: a solenoid-driven flap after the coils
  M2.gate = new THREE.Group(); M2.gate.position.set(VP.gate[0], VP.gate[1], 0); G.add(M2.gate);
  box(0.03, 0.0022, 0.009, MAT.steel, 0.015, 0, 0, M2.gate);
  const sol = cyl(0.006, 0.006, 0.02, MAT.copper, 24); sol.position.set(0.155, -0.05, 0); G.add(sol);
  seg([0.0, -0.03], [0.0, -0.13], 0.002, 0.009, MAT.steel); seg([0.135, -0.09], [0.035, -0.13], 0.002, 0.009, MAT.steel);
  M2.cover = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.18), MAT.smoke.clone()); M2.cover.position.set(0.09, -0.05, 0.0065); G.add(M2.cover);
  G.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
}

// ================= the brand in the room (OrbiTransfer): a wall poster, the M2 screen's idle ad, the mug =================
const [mark, markD, word] = await Promise.all([img("assets/mark_white.png"), img("assets/mark_dark.png"), img("kit/logo.svg")]);
{
  const t = canvasTex(768, 1024, (c, w, h) => { const gr = c.createLinearGradient(0, 0, w, h); gr.addColorStop(0, "#0c1220"); gr.addColorStop(1, "#18284a"); c.fillStyle = gr; c.fillRect(0, 0, w, h);
    if (mark) c.drawImage(mark, w / 2 - 170, 120, 340, 340); if (word) c.drawImage(word, 70, 520, w - 140, (w - 140) * 290 / 2172);
    c.fillStyle = "#3dff8c"; c.font = "800 56px Arial"; c.textAlign = "center"; c.fillText("Send any file.", w / 2, 720); c.fillText("Instantly.", w / 2, 790);
    c.fillStyle = "#cfd8e6"; c.font = "600 34px Arial"; c.fillText("No sign-up. Just drop it.", w / 2, 880); });
  const fr = rbox(0.5, 0.66, 0.02, 0.004, MAT.blackSteel, 1.08, 1.5, -0.93, ROOM);
  const p = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.62), new THREE.MeshStandardMaterial({ map: t, roughness: 0.35, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.12 })); p.position.set(1.08, 1.5, -0.918); ROOM.add(p); props.poster = p;
  // the mug: white ceramic with the mark
  const mt = canvasTex(512, 256, (c, w, h) => { c.fillStyle = "#f3f3f1"; c.fillRect(0, 0, w, h); if (markD) c.drawImage(markD, w * 0.25 - 80, 48, 160, 160); if (markD) c.drawImage(markD, w * 0.75 - 80, 48, 160, 160); });
  const mug = new THREE.Mesh(new THREE.CylinderGeometry(0.041, 0.038, 0.1, 40, 1, true), new THREE.MeshPhysicalMaterial({ map: mt, roughness: 0.25, clearcoat: 1, side: THREE.DoubleSide })); mug.position.y = 0.05; mug.rotation.y = -1.9; props.mug.add(mug);
  const bot = cyl(0.038, 0.038, 0.006, new THREE.MeshPhysicalMaterial({ color: 0xf3f3f1, roughness: 0.25 }), 40); bot.position.y = 0.003; props.mug.add(bot);
  const cof = cyl(0.039, 0.039, 0.002, new THREE.MeshStandardMaterial({ color: 0x2a1408, roughness: 0.15 }), 40); cof.position.y = 0.085; props.mug.add(cof);
  const hdl = new THREE.Mesh(new THREE.TorusGeometry(0.026, 0.006, 10, 24, PI), new THREE.MeshPhysicalMaterial({ color: 0xf3f3f1, roughness: 0.25, clearcoat: 1 })); hdl.rotation.z = -PI / 2; hdl.position.set(0.041, 0.05, 0); hdl.rotation.y = 0; props.mug.add(hdl); shadowy(props.mug);
  // M2's idle screen: drawn per frame by the story (M2.drawScreen)
  M2.drawScreen = (t, mode) => { const { g, c } = M2.screen.userData; const w = c.width, h = c.height;
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, "#0c1220"); gr.addColorStop(1, "#16284a"); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    if (mode === "ad") { if (mark) g.drawImage(mark, w / 2 - 90, 70 + Math.sin(t * 1.5) * 6, 180, 180); if (word) g.drawImage(word, 30, 290, w - 60, (w - 60) * 290 / 2172);
      g.fillStyle = "#3dff8c"; g.font = "800 36px Arial"; g.textAlign = "center"; g.fillText("Send any file.", w / 2, 410); g.fillText("Instantly.", w / 2, 452); g.fillStyle = "#9fb3cc"; g.font = "600 24px Arial"; g.fillText("Tap to buy a drink", w / 2, 590); }
    else { g.fillStyle = "#fff"; g.font = "800 40px Arial"; g.textAlign = "center"; g.fillText(mode, w / 2, 330); }
    M2.screen.needsUpdate = true; };
  M2.drawScreen(0, "ad");
  // a sticker on M1's side panel, top: "pay by QR, receipt by link" (true of the brand: files and links shared instantly)
  const sk = canvasTex(512, 256, (c, w, h) => { c.fillStyle = "#0c1220"; c.fillRect(0, 0, w, h); if (mark) c.drawImage(mark, 26, 38, 180, 180); if (word) c.drawImage(word, 220, 80, 270, 270 * 290 / 2172); c.fillStyle = "#3dff8c"; c.font = "800 34px Arial"; c.fillText("share in seconds", 222, 176); });
  const s = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.15), new THREE.MeshStandardMaterial({ map: sk, roughness: 0.4 })); s.position.set(-0.477, 1.55, -0.3); s.rotation.y = -PI / 2; M1.g.add(s); props.sticker = s;
}

// ================= outlines: a dark ink line round every part of the mech, the validator and the coins (an illustrated, easy-to-read look) =================
export const INK = new LineMaterial({ color: 0x14181e, linewidth: 2.2, worldUnits: false, transparent: true, depthWrite: false });
{ const s = new THREE.Vector2(); H.r.getSize(s); INK.resolution.set(s.x, s.y); }
export function outline(root, angle = 32) { const list = []; root.traverse((m) => { if (m.isMesh && !m.userData.noInk && !(m.material && m.material.transparent && m.material.opacity < 0.6 && !m.userData.ink)) list.push(m); });
  for (const m of list) { const eg = new THREE.EdgesGeometry(m.geometry, angle); if (!eg.attributes.position.count) continue; const lg = new LineSegmentsGeometry().fromEdgesGeometry(eg); const l = new LineSegments2(lg, INK); l.userData.noInk = true; l.renderOrder = 3; m.add(l); } }
outline(MECH); outline(VAL);
// the cash box under the accept chute: a clear box already holding a few quarters
export const CASH = new THREE.Group(); CASH.position.set((P.knife[0] + P.far[0]) / 2, -0.318, 0); MECH.add(CASH);
{ const cb = MAT.acrylic(0xdbeafe, 0.35); box(0.06, 0.04, 0.03, cb, 0, 0, 0, CASH).userData.ink = true; for (let i = 0; i < 6; i++) { const c = coin("quarter"); c.rotation.set(PI / 2 + (Math.random() - 0.5) * 0.4, 0, Math.random() * 6); c.position.set(-0.018 + (i % 3) * 0.018, -0.016 + Math.floor(i / 3) * 0.003, -0.004 + (i % 2) * 0.008); CASH.add(c); }
  const t = canvasTex(256, 64, (g, w, h) => { g.fillStyle = "#16a34a"; g.fillRect(0, 0, w, h); g.fillStyle = "#fff"; g.font = "900 44px Arial"; g.textAlign = "center"; g.fillText("CASH BOX", w / 2, 48); });
  const l = new THREE.Mesh(new THREE.PlaneGeometry(0.04, 0.01), new THREE.MeshStandardMaterial({ map: t, roughness: 0.6 })); l.position.set(0, 0.008, 0.0152); CASH.add(l); outline(CASH); }
// the simplest machine: a cardboard box of soda with a hole cut in the top, a flap at the bottom front where a can comes out
export const BOXM = new THREE.Group(); BOXM.position.set(3.08, 0.755, 0.5); BOXM.rotation.y = -0.5; scene.add(BOXM);
{ const card = new THREE.MeshStandardMaterial({ color: 0xc8955a, roughness: 0.85 }), cardIn = new THREE.MeshStandardMaterial({ color: 0x8a5a2b, roughness: 0.9, side: THREE.BackSide });
  const bw = 0.26, bh = 0.2, bd = 0.2; box(bw, 0.004, bd, card, 0, 0.002, 0, BOXM); box(0.004, bh, bd, card, -bw / 2, bh / 2, 0, BOXM); box(0.004, bh, bd, card, bw / 2, bh / 2, 0, BOXM); box(bw, bh, 0.004, card, 0, bh / 2, -bd / 2, BOXM);
  box(bw, bh - 0.05, 0.004, card, 0, 0.05 + (bh - 0.05) / 2, bd / 2, BOXM);   // front, open at the bottom 5 cm (the can comes out there)
  const top = new THREE.Shape(); top.moveTo(-bw / 2, -bd / 2); top.lineTo(bw / 2, -bd / 2); top.lineTo(bw / 2, bd / 2); top.lineTo(-bw / 2, bd / 2); top.closePath();
  const hole = new THREE.Path(); hole.absarc(0.04, 0.02, 0.022, 0, PI * 2, true); top.holes.push(hole);
  const tm = new THREE.Mesh(new THREE.ShapeGeometry(top, 24), new THREE.MeshStandardMaterial({ color: 0xc8955a, roughness: 0.85, side: THREE.DoubleSide })); tm.rotation.x = -PI / 2; tm.position.y = bh; BOXM.add(tm);
  const lt = canvasTex(512, 256, (g, w, h) => { g.fillStyle = "#c8955a"; g.fillRect(0, 0, w, h); g.fillStyle = "#3b2410"; g.font = "900 64px Arial"; g.textAlign = "center"; g.fillText("SODA", w / 2, 110); g.font = "800 40px Arial"; g.fillText("$1 → hole ↑", w / 2, 180); });
  const lb = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.1), new THREE.MeshStandardMaterial({ map: lt, roughness: 0.85 })); lb.position.set(0, 0.12, bd / 2 + 0.0025); BOXM.add(lb);
  BOXM.userData.size = [bw, bh, bd]; outline(BOXM); }
export const CAP = new THREE.Group(); scene.add(CAP); CAP.visible = false;   // a crimped bottle cap
{ const cm = new THREE.MeshStandardMaterial({ color: 0xd62828, metalness: 0.6, roughness: 0.35 }); const c = cyl(0.0145, 0.0145, 0.0065, cm, 21); CAP.add(c); const tp = cyl(0.0132, 0.0132, 0.001, new THREE.MeshStandardMaterial({ color: 0xf2f2f2, metalness: 0.5, roughness: 0.4 }), 32); tp.position.y = 0.0033; CAP.add(tp); outline(CAP); }

// ================= visual aids: field lines, eddy-current loops, arrows, trajectory traces =================
export const FX = new THREE.Group(); scene.add(FX);
/** a glowing line material (no tone map; additive) */
export const glowLine = (col, op = 0.9, add = true) => new THREE.MeshBasicMaterial({ color: new THREE.Color(col), transparent: true, opacity: op, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending, depthWrite: false, depthTest: false, toneMapped: false });
/** a tube along points (local to parent) */
export function tube(pts, r, mat) { const c = new THREE.CatmullRomCurve3(pts); return new THREE.Mesh(new THREE.TubeGeometry(c, Math.max(16, pts.length * 6), r, 6, false), mat); }
/** an arrow (shaft + head) from 0 along +x, length L, in the parent's frame */
export function arrow(L, r, mat) { const g = new THREE.Group(); const s = new THREE.Mesh(new THREE.CylinderGeometry(r, r, L * 0.72, 12), mat); s.rotation.z = -PI / 2; s.position.x = L * 0.36; g.add(s);
  const h = new THREE.Mesh(new THREE.ConeGeometry(r * 2.6, L * 0.28, 16), mat); h.rotation.z = -PI / 2; h.position.x = L * 0.86; g.add(h); return g; }
/** eddy-current loop on a coin face: a ring of arrows going round (dir ±1); radius r */
export function eddyLoop(r, dir, col) { const g = new THREE.Group(); const m = glowLine(col, 1, false); const ring = new THREE.Mesh(new THREE.TorusGeometry(r, r * 0.1, 8, 64), m); g.add(ring);
  g.userData.heads = []; for (let i = 0; i < 3; i++) { const h = new THREE.Mesh(new THREE.ConeGeometry(r * 0.24, r * 0.48, 12), m); g.add(h); g.userData.heads.push(h); }
  g.userData.set = (ph) => { g.userData.heads.forEach((h, i) => { const a = ph * dir + i * PI * 2 / 3; h.position.set(Math.cos(a) * r, Math.sin(a) * r, 0); h.rotation.z = a + (dir > 0 ? 0 : PI); }); }; g.userData.set(0); return g; }
H.ready && null;
