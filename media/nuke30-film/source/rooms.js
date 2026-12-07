// ROOMS + PEOPLE. Rooms are built at true scale (metres) from plain walls and Poly Haven CC0 materials/props; people are
// Microsoft Rocketbox avatars (MIT) on Rocketbox motion capture (MIT), with the facial rig driven for blinks, eye saccades,
// brows and mouth (face.js). Generic people only: no likeness of a real person, no seals or insignia of office.
//   OPS  (x = 3000): the warning room inside the mountain — wall screen, desks with monitors, four officers.
//   OFF  (x = 3100): an office at night — the President (generic figure), the military aide with the bag, the code card.
//   BUNK (x = 3200): 1983, a Soviet early-warning bunker — one duty officer, an old CRT console (sepia).
//   DOOR (x = 3300): a blast door in a rock tunnel.
import { THREE, H } from "./kit/hd.js";
import { loadAvatar, HTEXP } from "./kit/humans.js";
import { graftHead, shapeBody } from "./kit/graft.js";
import { GLTFLoader } from "./kit/lib/jsm/loaders/GLTFLoader.js";
import { face, EXPR, mix } from "./face.js";
import { ll } from "./globe.js";
const { V, clamp, smooth, lerp, prog, at, look } = H;
const TAU = Math.PI * 2;
const texL = new THREE.TextureLoader();
const PHT = (n, k, rep = 1, srgb = false, res = "1k") => { const t = texL.load(`kit/ph/${n}/${n}_${k}_${res}.jpg`); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep, rep); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
const pbr = (n, rep, extra = {}, res = "1k") => new THREE.MeshStandardMaterial({ map: PHT(n, "diff", rep, true, res), normalMap: PHT(n, "nor_gl", rep, false, res), roughnessMap: PHT(n, "rough", rep, false, res), ...extra });
const ALL = [];
const set = (x) => { const g = new THREE.Group(); g.position.set(x, 0, 0); g.visible = false; H.scene.add(g); ALL.push(g); return g; };
export const OPS = set(3000), OFF = set(3100), BUNK = set(3200), DOOR = set(3300);
const box = (w, h, d, m) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
const sh = (m) => { m.castShadow = m.receiveShadow = true; return m; };
const glowM = (c, k = 1) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), toneMapped: false });

// ---------------------------------------------------------------- screens (canvas textures redrawn when the story changes)
function screen(w, h, draw) { const t = H.canvasTex(w, h, draw); t.userData.redraw = (...a) => { const { c, g } = t.userData; g.clearRect(0, 0, c.width, c.height); draw(g, c.width, c.height, ...a); t.needsUpdate = true; }; return t; }
let MAPIMG = null;   // the night-lights map drawn into the big wall screen
const llXY = (lat, lon, w, h) => [((lon + 180) / 360) * w, ((90 - lat) / 180) * h];
function drawWall(g, w, h, s = 0, mode = "track") {
  g.fillStyle = "#03070c"; g.fillRect(0, 0, w, h);
  if (MAPIMG) { g.globalAlpha = 0.9; g.drawImage(MAPIMG, 0, h * 0.04, w, h * 0.92); g.globalAlpha = 1; }
  g.strokeStyle = "rgba(90,160,220,.18)"; g.lineWidth = 1; for (let x = 0; x < w; x += w / 24) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); } for (let y = 0; y < h; y += h / 12) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
  const arc = (a, b, k, col, wd = 5) => { const [x0, y0] = llXY(a[0], a[1], w, h * 0.92), [x1, y1] = llXY(b[0], b[1], w, h * 0.92); g.strokeStyle = col; g.lineWidth = wd; g.shadowColor = col; g.shadowBlur = 18; g.beginPath();
    for (let i = 0; i <= 60 * k; i++) { const u = i / 60; const x = lerp(x0, x1, u), y = lerp(y0, y1, u) + h * 0.04 - Math.sin(Math.PI * u) * h * 0.28; i ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke(); g.shadowBlur = 0; };
  if (mode === "track") arc([56, 92], [40.5, -97 + 360], 1, "rgba(255,80,60,.35)", 3), arc([56, 92], [40.5, -97 + 360], s, "#ff4a3a", 6);
  if (mode === "mass") for (let i = 0; i < 22; i++) arc([50 + (i % 5) * 3, 40 + i * 4], [30 + (i * 7) % 18, -120 + (i * 13) % 50 + 360], clamp(s * 1.2 - i * 0.02), "#ff3a2a", 3);
  g.font = "700 44px monospace"; g.fillStyle = "#ff5a4a"; g.fillText(mode === "mass" ? "MISSILE ATTACK · MULTIPLE TRACKS" : "LAUNCH DETECTED · 1 TRACK", 40, 70);
  g.font = "600 30px monospace"; g.fillStyle = "#9fd0ff"; g.fillText("SPACE-BASED IR · RADAR CORRELATION PENDING", 40, h - 40);
}
const wallT = screen(2048, 820, (g, w, h, s = 0, mode = "track") => drawWall(g, w, h, s, mode));
const monT = [0, 1, 2].map((i) => screen(512, 320, (g, w, h, t = 0) => { g.fillStyle = "#04101a"; g.fillRect(0, 0, w, h);
  if (i === 0) { g.strokeStyle = "#2aff9a"; g.lineWidth = 2; g.beginPath(); g.arc(w / 2, h / 2, 130, 0, TAU); g.stroke(); g.beginPath(); g.arc(w / 2, h / 2, 70, 0, TAU); g.stroke(); const a = t * 2; g.beginPath(); g.moveTo(w / 2, h / 2); g.lineTo(w / 2 + Math.cos(a) * 130, h / 2 + Math.sin(a) * 130); g.stroke(); g.fillStyle = "#ff5a4a"; g.beginPath(); g.arc(w / 2 + 60, h / 2 - 70, 6, 0, TAU); g.fill(); }
  else { g.font = "600 22px monospace"; for (let r = 0; r < 10; r++) { g.fillStyle = r === 3 ? "#ff6a5a" : "#7fd3ff"; g.fillText(`${(1000 + r * 37 + i * 91) % 9999} TRK ${r === 3 ? "HOSTILE" : "NOMINAL"} ${(r * 13 + i * 7) % 99}°`, 18, 34 + r * 28); } } }));

// ---------------------------------------------------------------- OPS: the warning room
const floorM = pbr("concrete_floor_worn_001", 6, { color: 0x6c7480, roughness: 0.6 });
const wallM = pbr("concrete_wall_008", 3, { color: 0x3a4250 });
{ const fl = sh(new THREE.Mesh(new THREE.PlaneGeometry(22, 18), floorM)); fl.rotation.x = -Math.PI / 2; OPS.add(fl);
  const back = sh(new THREE.Mesh(new THREE.PlaneGeometry(22, 7), wallM)); back.position.set(0, 3.5, -7); OPS.add(back);
  for (const sx of [-1, 1]) { const w = sh(new THREE.Mesh(new THREE.PlaneGeometry(18, 7), wallM)); w.position.set(sx * 11, 3.5, 2); w.rotation.y = -sx * Math.PI / 2; OPS.add(w); }
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(22, 18), new THREE.MeshStandardMaterial({ color: 0x15181d, roughness: 0.9 })); ceil.rotation.x = Math.PI / 2; ceil.position.y = 5.2; OPS.add(ceil);
  for (let i = 0; i < 4; i++) { const s = box(0.18, 0.04, 14, glowM(0xcfe2ff, 0.7)); s.position.set(-6 + i * 4, 5.15, 1); OPS.add(s); }
  // wall screen with a bezel, and two side screens
  const sc = new THREE.Mesh(new THREE.PlaneGeometry(10, 4), new THREE.MeshBasicMaterial({ map: wallT, toneMapped: false })); sc.position.set(0, 3.1, -6.9); OPS.add(sc);
  const bz = box(10.3, 4.3, 0.12, new THREE.MeshStandardMaterial({ color: 0x0b0d10, roughness: 0.4, metalness: 0.6 })); bz.position.set(0, 3.1, -6.98); OPS.add(bz);
  for (const sx of [-1, 1]) { const s2 = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 1.9), new THREE.MeshBasicMaterial({ map: monT[sx > 0 ? 1 : 2], toneMapped: false })); s2.position.set(sx * 7.4, 3.3, -6.9); OPS.add(s2); }
  const scL = new THREE.PointLight(0x7fb0ff, 9, 16, 1.6); scL.position.set(0, 3, -5.5); OPS.add(scL); OPS.userData.scL = scL;
  const fill = new THREE.PointLight(0xffe6cc, 5, 18, 1.6); fill.position.set(2, 4.6, 3); OPS.add(fill); }
// desks: Poly Haven metal office desk (CC0) in three tiers, two monitors each
const DESKS = [];
for (let r = 0; r < 2; r++) for (let c = 0; c < 4; c++) DESKS.push([(c - 1.5) * 2.6, -3.2 + r * 2.6, r * 0.25]);
for (const [x, z, y] of DESKS) { const tier = box(2.6, y + 0.001, 2.2, floorM); tier.position.set(x, y / 2, z); if (y > 0) OPS.add(sh(tier)); }
const monMeshes = [];
function addMonitors(parent, x, y, z) { for (const s of [-0.38, 0.38]) { const m = new THREE.Group(); m.position.set(x + s, y + 0.75, z - 0.35); parent.add(m);
  const fr = sh(box(0.62, 0.4, 0.03, new THREE.MeshStandardMaterial({ color: 0x111318, roughness: 0.35, metalness: 0.4 }))); m.add(fr);
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.58, 0.36), new THREE.MeshBasicMaterial({ map: monT[(Math.abs(Math.round(x * 3 + s * 7 + z)) % 3)], toneMapped: false })); scr.position.z = 0.017; m.add(scr);
  const st = sh(box(0.05, 0.22, 0.05, fr.material)); st.position.y = -0.3; m.add(st); m.rotation.y = -s * 0.25; monMeshes.push(m); } }
// ---------------------------------------------------------------- OFF: office at night
{ const fl = sh(new THREE.Mesh(new THREE.PlaneGeometry(12, 12), pbr("wood_floor", 4, { color: 0x8a7464 }, "2k"))); fl.rotation.x = -Math.PI / 2; OFF.add(fl);
  const wm = new THREE.MeshStandardMaterial({ color: 0xd9d2c4, roughness: 0.85 });
  const back = sh(new THREE.Mesh(new THREE.PlaneGeometry(12, 4.2), wm)); back.position.set(0, 2.1, -4); OFF.add(back);
  for (const sx of [-1, 1]) { const w = sh(new THREE.Mesh(new THREE.PlaneGeometry(12, 4.2), wm)); w.position.set(sx * 6, 2.1, 2); w.rotation.y = -sx * Math.PI / 2; OFF.add(w); }
  // tall windows at night (deep blue glass, mullions), curtains
  for (const x of [-2.6, 0, 2.6]) { const gl = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 2.6), new THREE.MeshBasicMaterial({ color: 0x0c1a30 })); gl.position.set(x, 2.0, -3.98); OFF.add(gl);
    const fr = box(1.62, 2.72, 0.06, new THREE.MeshStandardMaterial({ color: 0xf1ede4, roughness: 0.6 })); fr.position.set(x, 2.0, -4.0); OFF.add(fr);
    const mul = box(0.05, 2.6, 0.08, fr.material); mul.position.set(x, 2.0, -3.94); OFF.add(mul); const mh = box(1.5, 0.05, 0.08, fr.material); mh.position.set(x, 2.2, -3.94); OFF.add(mh);
    for (const s of [-1, 1]) { const cu = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 3.3, 20, 1, true), new THREE.MeshStandardMaterial({ color: 0x5a1e22, roughness: 0.95, side: THREE.DoubleSide }))); cu.position.set(x + s * 0.88, 2.05, -3.85); cu.scale.z = 0.4; OFF.add(cu); } }
  const desk = sh(box(2.2, 0.08, 1.0, new THREE.MeshStandardMaterial({ color: 0x3a2216, roughness: 0.35, metalness: 0.05 }))); desk.position.set(-1.5, 0.78, -1.6); OFF.add(desk);
  for (const s of [-1, 1]) { const leg = sh(box(0.5, 0.74, 0.9, desk.material)); leg.position.set(-1.5 + s * 0.8, 0.37, -1.6); OFF.add(leg); }
  const lamp = new THREE.PointLight(0xffd2a0, 4, 9, 1.8); lamp.position.set(-1.0, 1.6, -1.4); OFF.add(lamp);
  const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.2, 0.22, 32, 1, true), new THREE.MeshStandardMaterial({ color: 0xfff0d8, emissive: 0xffc890, emissiveIntensity: 1.2, side: THREE.DoubleSide })); shade.position.set(-1.0, 1.15, -1.5); OFF.add(shade);
  const pole = box(0.02, 0.32, 0.02, new THREE.MeshStandardMaterial({ color: 0xb89a5a, metalness: 1, roughness: 0.3 })); pole.position.set(-1.0, 0.98, -1.5); OFF.add(pole);
  const fill = new THREE.PointLight(0xbfd4ff, 2.5, 12, 1.6); fill.position.set(2, 3, 2); OFF.add(fill); }
// the bag ("the football"): a black leather case on a frame, with a strap and handle (generic; no markings)
export const BAG = new THREE.Group(); H.scene.add(BAG); BAG.visible = false;   // world space: it follows the aide's hand
{ const lm = pbr("leather_white", 2, { color: 0x15130f, roughness: 0.55 });
  const body = sh(new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.34, 0.16, 6, 6, 3), lm)); BAG.add(body);
  { const p = body.geometry.attributes.position, v = new THREE.Vector3(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const r = 0.035;
      const cx = clamp(Math.abs(v.x) - (0.23 - r), 0, 1), cy = clamp(Math.abs(v.y) - (0.17 - r), 0, 1), cz = clamp(Math.abs(v.z) - (0.08 - r), 0, 1); const k = Math.hypot(cx, cy, cz);
      if (k > 0) { const s = r / Math.max(r, k) ; v.x -= Math.sign(v.x) * cx * (1 - s); v.y -= Math.sign(v.y) * cy * (1 - s); v.z -= Math.sign(v.z) * cz * (1 - s); } v.z *= 1 + 0.08 * (1 - Math.abs(v.y) / 0.17); p.setXYZ(i, v.x, v.y, v.z); } body.geometry.computeVertexNormals(); }
  const strapM = new THREE.MeshStandardMaterial({ color: 0x0c0b09, roughness: 0.6 }), metal = new THREE.MeshStandardMaterial({ color: 0x9a9890, metalness: 1, roughness: 0.3 });
  for (const s of [-1, 1]) { const st = sh(box(0.035, 0.36, 0.17, strapM)); st.position.set(s * 0.13, 0, 0); BAG.add(st); const bk = sh(box(0.05, 0.035, 0.012, metal)); bk.position.set(s * 0.13, 0.02, 0.088); BAG.add(bk); }
  const handle = sh(new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.012, 12, 32, Math.PI), strapM)); handle.position.set(0, 0.17, 0); BAG.add(handle);
  BAG.userData.handle = V(0, 0.22, 0); }
// the code card ("the biscuit"): a plain card with code columns (invented codes)
const cardT = H.canvasTex(1024, 640, (g, w, h) => { g.fillStyle = "#f2efe6"; g.fillRect(0, 0, w, h); g.fillStyle = "#1a1a1a"; g.font = "700 40px monospace"; g.fillText("AUTHENTICATION", 60, 80);
  g.font = "600 46px monospace"; const r = (i) => "ABCDEFGHJKLMNPQRSTUVWXYZ"[(i * 7 + 3) % 24]; for (let row = 0; row < 7; row++) { g.fillText(`${row + 1}  ${r(row)}${r(row + 5)}${r(row * 3)}  ${r(row + 9)}${r(row + 2)}  ${(row * 37 + 11) % 90 + 10}`, 70, 170 + row * 62); }
  g.strokeStyle = "#1a1a1a"; g.lineWidth = 3; g.strokeRect(30, 30, w - 60, h - 60); });
export const CARD = new THREE.Mesh(new THREE.BoxGeometry(0.086, 0.054, 0.0008), [0, 0, 0, 0, new THREE.MeshStandardMaterial({ map: cardT, roughness: 0.6 }), new THREE.MeshStandardMaterial({ color: 0xe8e4da, roughness: 0.7 })].map((m) => m || new THREE.MeshStandardMaterial({ color: 0xe8e4da })));
H.scene.add(CARD); CARD.visible = false;
// ---------------------------------------------------------------- BUNK: 1983 bunker console
const crtT = screen(512, 384, (g, w, h, k = 0) => { g.fillStyle = "#020a04"; g.fillRect(0, 0, w, h); g.strokeStyle = "rgba(80,255,120,.25)"; for (let y = 0; y < h; y += 4) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
  if (k > 0) { g.fillStyle = `rgba(255,60,40,${k})`; g.font = "800 110px monospace"; g.textAlign = "center"; g.fillText("СТАРТ", w / 2, h / 2 + 20); g.font = "700 34px monospace"; g.fillText("× 5", w / 2, h / 2 + 90); } });
{ const fl = sh(new THREE.Mesh(new THREE.PlaneGeometry(10, 10), floorM)); fl.rotation.x = -Math.PI / 2; BUNK.add(fl);
  const wm = pbr("concrete_wall_008", 2, { color: 0x4c5446 }); const back = sh(new THREE.Mesh(new THREE.PlaneGeometry(10, 4), wm)); back.position.set(0, 2, -2.2); BUNK.add(back);
  const con = sh(box(3.4, 1.0, 0.9, pbr("metal_plate", 1, { color: 0x6a7462, metalness: 0.5, roughness: 0.5 }))); con.position.set(0, 0.5, -1.5); BUNK.add(con);
  const hood = sh(box(3.4, 0.9, 0.5, con.material)); hood.position.set(0, 1.45, -1.85); BUNK.add(hood);
  const crt = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.46), new THREE.MeshBasicMaterial({ map: crtT, toneMapped: false })); crt.position.set(0, 1.45, -1.59); BUNK.add(crt);
  for (let i = 0; i < 24; i++) { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.02, 16), glowM([0xff4a3a, 0x6fff8a, 0xffd36f][i % 3], 0.6 + (i % 4) * 0.2)); b.rotation.x = Math.PI / 2 - 0.5; b.position.set(-1.4 + (i % 12) * 0.12 + (i > 11 ? 1.6 : 0) * 0, 1.02, -1.08 - Math.floor(i / 12) * 0.1); if (Math.abs(b.position.x) > 0.4) BUNK.add(b); }
  const red = new THREE.PointLight(0xff3a2a, 0, 6, 1.6); red.position.set(0, 1.6, -1.0); BUNK.add(red); BUNK.userData.red = red;
  const bulb = new THREE.PointLight(0xffd8a0, 3, 9, 1.8); bulb.position.set(1.5, 3.2, 1); BUNK.add(bulb); }
// ---------------------------------------------------------------- DOOR: blast door in a rock tunnel
export const BDOOR = new THREE.Group(); DOOR.add(BDOOR);
{ const rock = pbr("rock_face", 3, { color: 0x8a8478 }); const tun = sh(new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.2, 30, 64, 1, true), rock)); tun.rotation.x = Math.PI / 2; tun.position.set(0, 0.6, -8); tun.material.side = THREE.BackSide; DOOR.add(tun);
  const fl = sh(new THREE.Mesh(new THREE.PlaneGeometry(8.4, 30), floorM)); fl.rotation.x = -Math.PI / 2; fl.position.z = -8; DOOR.add(fl);
  const steel = pbr("metal_plate", 2, { color: 0x8c9096, metalness: 0.85, roughness: 0.38 });
  const frame = sh(new THREE.Mesh(new THREE.TorusGeometry(2.05, 0.28, 24, 96), steel)); frame.position.set(0, 2.1, -14); DOOR.add(frame);
  const slab = sh(new THREE.Mesh(new THREE.CylinderGeometry(1.95, 1.95, 1.0, 96), steel)); slab.rotation.x = Math.PI / 2; BDOOR.add(slab);
  for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU; const bolt = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.25, 16), steel)); bolt.position.set(Math.cos(a) * 1.75, Math.sin(a) * 1.75, 0.55); bolt.rotation.x = Math.PI / 2; BDOOR.add(bolt); }
  const hub = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.3, 48), steel)); hub.rotation.x = Math.PI / 2; hub.position.z = 0.6; BDOOR.add(hub);
  for (let i = 0; i < 4; i++) { const sp = sh(box(0.08, 1.3, 0.08, steel)); sp.position.z = 0.72; sp.rotation.z = i * Math.PI / 4; BDOOR.add(sp); }
  BDOOR.position.set(0, 2.1, -14); const hinge = new THREE.Group(); hinge.position.set(-2.1, 2.1, -13.5); DOOR.add(hinge); DOOR.userData.hinge = hinge;
  DOOR.remove(BDOOR); hinge.add(BDOOR); BDOOR.position.set(2.1, 0, -0.5);
  for (let i = 0; i < 5; i++) { const l = new THREE.PointLight(0xffc890, 4, 10, 1.6); l.position.set(i % 2 ? 2.6 : -2.6, 3.6, -2 - i * 2.6); DOOR.add(l); const f = new THREE.Mesh(new THREE.SphereGeometry(0.08, 12, 8), glowM(0xffd8a0, 2)); f.position.copy(l.position); DOOR.add(f); }
  const dl = new THREE.SpotLight(0xffe0c0, 60, 20, 0.5, 0.6, 1.5); dl.position.set(1.5, 4, -7); dl.target.position.set(0, 2, -14); DOOR.add(dl, dl.target);
  const warn = new THREE.PointLight(0xff3a1a, 0, 8, 1.6); warn.position.set(2.6, 4.3, -12.5); DOOR.add(warn); DOOR.userData.warn = warn; }

// ---------------------------------------------------------------- people
const CAST = {};
const blinkAt = (t, seed) => { const per = 3.1 + (seed % 5) * 0.53, ph = ((t + seed * 1.7) % per) / per; return ph < 0.04 ? Math.sin(ph / 0.04 * Math.PI) : 0; };
const sacc = (t, seed) => { const i = Math.floor((t + seed) / 1.3); return [Math.sin(i * 12.9898 + seed) * 0.35, Math.sin(i * 78.233 + seed) * 0.2]; };
// turn head + neck toward a world point (shared between the two bones, clamped), after the clip has posed the body
function lookAtW(P, p, k = 1) { if (k <= 0) return; for (const [n, w] of [["Bip01 Neck", 0.4], ["Bip01 Head", 0.6]]) { const b = P.bones[n]; if (!b) continue;
    b.updateMatrixWorld(true); const bp = b.getWorldPosition(V()), fwd = V(0, 0, 1).applyQuaternion(P.root.getWorldQuaternion(new THREE.Quaternion()));
    const to = p.clone().sub(bp).normalize(); const q = new THREE.Quaternion().setFromUnitVectors(fwd, to); const e = new THREE.Euler().setFromQuaternion(q, "YXZ");
    e.y = clamp(e.y, -1.0, 1.0) * w * k; e.x = clamp(e.x, -0.6, 0.5) * w * k; e.z = 0; const wq = new THREE.Quaternion().setFromEuler(e);
    const pq = b.parent.getWorldQuaternion(new THREE.Quaternion()); const cur = b.getWorldQuaternion(new THREE.Quaternion()); b.quaternion.copy(pq.invert().multiply(wq.multiply(cur))); b.updateMatrixWorld(true); } }
function alive(P, t, seed, expr, gaze) { const [lx, ly] = sacc(t, seed); face(P, { ...expr, blink: Math.max(blinkAt(t, seed), expr.blink || 0), lookX: (expr.lookX || 0) + lx * 0.5, lookY: (expr.lookY || 0) + ly * 0.4 }); }
export async function load() { const T0 = performance.now(); const lg = (m) => console.log("load", m, Math.round(performance.now() - T0));
  const img = new Image(); img.src = "kit/models/planets/earth_lights_2048.png"; await img.decode().catch(() => {}); MAPIMG = img; wallT.userData.redraw(0, "track");
  const g = await new GLTFLoader().loadAsync("kit/ph/metal_office_desk/metal_office_desk_1k.gltf"); const D = g.scene; D.traverse((o) => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; } });
  const bb = new THREE.Box3().setFromObject(D), sz = bb.getSize(V()); const s = 1.6 / Math.max(sz.x, sz.z);
  for (const [x, z, y] of DESKS) { const d = D.clone(true); d.scale.setScalar(s); d.position.set(x, y, z); OPS.add(d); addMonitors(OPS, x, y + sz.y * s - 0.75 + 0.02, z); }
  lg("desk"); const mk = async (id, dir) => { const P = await loadAvatar(dir, { name: id }); lg(id); H.scene.add(P.root); P.root.visible = false; CAST[id] = P; return P; };
  const A = await mk("a", "rb-soldier2"), B = await mk("b", "rb-soldier5"), C = await mk("c", "rb-pilot"), D2 = await mk("d", "rb-soldier2");
  const PR = await mk("pres", "rb-suit"); await graftHead(PR, "kit/models/trump-head/head.glb", { eyes: { r: 0.0122, x: 0.0345, y: 1.690, z: [0.0942, 0.0968] }, neck: 0.012, neckTint: 0xf0c8a8 }); shapeBody(PR); PR.big = 1.05; PR.cari = { k: 0.5, head: 1 }; const AIDE = await mk("aide", "rb-soldier5"), OLD = await mk("old", "rb-officer-olive");
  const RB = (P, n) => P.clip("rocketbox/" + n);
  for (const P of Object.values(CAST)) P.cl = { idle: await RB(P, "m_idle_breathe_01"), nerv: await RB(P, "m_idle_nervous_01"), look: await RB(P, "m_idle_look_around_01"), work: await RB(P, "m_work_mid"), walk: await RB(P, "m_walk_neutral") };
  lg("clips"); D2.mats && D2.mats.body && D2.mats.body.color.set(0xd8dcd0);
  OLD.root.traverse((o) => { if (o.isMesh) { const ms = Array.isArray(o.material) ? o.material : [o.material]; ms.forEach((m) => { if (m.map && /body/i.test(m.map.image?.src || "")) m.color.set(0x7a8a5a); }); } });
  await Promise.all(HTEXP);
}
export function reset() { ALL.forEach((g) => (g.visible = false)); BAG.visible = false; CARD.visible = false; for (const P of Object.values(CAST)) P.root.visible = false; H.grade.uniforms.uSepia.value = 0; }
function place(P, set, x, z, yaw, scale = 1) { P.root.visible = true; P.root.position.set(set.position.x + x, 0, z); P.root.rotation.set(0, yaw, 0); P.root.scale.setScalar(scale * (P.big || 1)); }
function roomLights(key = 0.6) { H.backdrop.visible = false; H.floor.visible = false; H.key.intensity = key; H.key.color.set(0xdfe8ff); H.hemi.intensity = 0.25; H.rimA.intensity = 0.3; H.rimB.intensity = 0.2; H.key.castShadow = true; }
const W = (set, x, y, z) => V(set.position.x + x, y, z);

// n1: the warning reaches the room. Officers turn to the wall screen; one walks in fast; the duty officer at a desk works.
export function norad(t, a, b, mode = "track", s = null) {
  OPS.visible = true; roomLights(0.5); H.key.position.set(3002, 8, 4); H.key.target.position.set(3000, 0, -2);
  const k = prog(t, a, b); wallT.userData.redraw(s ?? clamp((t - a) / 6), mode); monT.forEach((m, i) => m.userData.redraw(t + i));
  const scr = W(OPS, 0, 3.1, -6.9);
  const { a: A, b: B, c: C, d: D } = CAST;
  place(A, OPS, -1.2, -1.2, Math.PI + 0.25); A.play([[A.cl.nerv, t + 0.3, 1]]); lookAtW(A, scr, 1); alive(A, t, 1, mode === "mass" ? EXPR.shock : EXPR.worry);
  place(B, OPS, 1.0, -0.6, Math.PI - 0.3); B.play([[B.cl.look, t + 1.1, 0.4], [B.cl.idle, t, 0.6]]); lookAtW(B, scr, 1); alive(B, t, 2, mode === "mass" ? mix(EXPR.shock, EXPR.worry, 0.4) : EXPR.stern);
  place(C, OPS, -3.9, -3.4 + 0.25, 0.2); C.root.position.y = 0.25; C.play([[C.cl.work, t * 0.9, 1]]); alive(C, t, 3, EXPR.stern);
  // the runner: walks in from the right at the speed his feet travel (no sliding)
  const sp = D.cycleSpeed(D.cl.walk) * 1.2, wx = 6 - (t - a) * sp; place(D, OPS, Math.max(2.4, wx), 1.6, -Math.PI / 2 - 0.2);
  D.play([[D.cl.walk, (t - a) * 1.2, wx > 2.4 ? 1 : 0.001], [D.cl.idle, t, wx > 2.4 ? 0.001 : 1]]); lookAtW(D, scr, wx > 2.4 ? 0.3 : 1); alive(D, t, 4, EXPR.worry);
  // camera: low behind the officers, slow push toward the wall screen
  look(W(OPS, lerp(3.2, 2.0, k), lerp(1.75, 1.65, k), lerp(4.6, 3.0, k)), W(OPS, lerp(-0.6, -0.2, k), lerp(2.0, 2.4, k), -6), 40);
  H.bokeh.enabled = true; H.bokeh.uniforms.focus.value = H.cam.position.distanceTo(A.root.position) ; H.bokeh.uniforms.aperture.value = 0.0012; H.bokeh.uniforms.maxblur.value = 0.006;
}
// n3: 1979 — a training tape shows a full attack. Sepia, the board fills with tracks, faces in shock; a stamp says what it was.
export function tape1979(t, a, b) { norad(t, a, b, "mass", clamp((t - a) / 3)); H.grade.uniforms.uSepia.value = 0.55;
  const { a: A } = CAST; const k = prog(t, a, b); const hp = A.wpos("Bip01 Head");
  look(hp.clone().add(V(0.9, 0.05, -1.25 + 0.15 * k)), hp.clone().add(V(0, -0.02, 0)), 30);
  H.bokeh.uniforms.focus.value = H.cam.position.distanceTo(hp); H.bokeh.uniforms.aperture.value = 0.004; H.bokeh.uniforms.maxblur.value = 0.01;
  stamp(t, a + 2.2, b, "1979 · IT WAS A TRAINING TAPE"); }
H.hudEl("stamp", `<div id="stT" style="font:850 54px/1 D;white-space:nowrap;color:#ffefe0;padding:18px 34px;border:5px solid #ff5a4a;border-radius:8px;background:rgba(40,8,6,.55);letter-spacing:.04em;transform:rotate(-4deg)"></div>`, { left: "640px", top: "150px" });
function stamp(t, a, b, txt) { const k = clamp((t - a) / 0.25) * clamp((b - t) / 0.3); if (k <= 0) return; H.$("stT").textContent = txt; H.hudShow("stamp", k, { transform: `scale(${lerp(1.4, 1, clamp((t - a) / 0.25))})` }); }
// n4: 1983 — the duty officer in the bunker. The screen says START ×5; he weighs it; decides it's false.
export function petrov(t, a, b) { BUNK.visible = true; roomLights(0.25); H.key.position.set(3203, 6, 4); H.key.target.position.set(3200, 1, -1); H.grade.uniforms.uSepia.value = 0.45;
  const on = clamp((t - a - 0.5) / 0.3) * (Math.sin(t * 7) > -0.4 ? 1 : 0.55); crtT.userData.redraw(on); BUNK.userData.red.intensity = 4 * on;
  const P = CAST.old; place(P, BUNK, 0, -0.5, Math.PI); P.play([[P.cl.idle, t, 0.7], [P.cl.nerv, t, 0.3]]);
  const crt = W(BUNK, 0, 1.45, -1.59); lookAtW(P, crt, 1);
  const k = prog(t, a, b), decide = smooth(prog(t, at("n4") + 4.0, at("n4") + 5.5));
  alive(P, t, 5, mix(mix(EXPR.worry, { browIn: 1, smile: -0.4, squint: 0.4, jaw: 0.05 }, smooth(prog(t, a + 1.5, a + 3))), { brows: -0.3, squint: 0.3, smile: -0.1 }, decide), null);
  const hp = P.wpos("Bip01 Head"); look(hp.clone().add(V(lerp(-0.75, -0.55, k), 0.05, -0.85)), hp.clone().add(V(0.0, -0.03, 0.0)), 32);
  H.bokeh.enabled = true; H.bokeh.uniforms.focus.value = H.cam.position.distanceTo(hp); H.bokeh.uniforms.aperture.value = 0.005; H.bokeh.uniforms.maxblur.value = 0.012;
  stamp(t, at("n4") + 6.0, b, "1983 · FALSE ALARM"); }
// p1: the President is told. An officer (the aide) walks in; the President turns from the window.
function office(t) { OFF.visible = true; roomLights(0.35); H.key.position.set(3104, 6, 5); H.key.target.position.set(3100, 1, -1); }
// an acting track: [[time, expression], ...] → the expression at t (smooth between keys)
function track(t, keys) { if (t <= keys[0][0]) return keys[0][1]; for (let i = 1; i < keys.length; i++) if (t < keys[i][0]) { const [t0, e0] = keys[i - 1], [t1, e1] = keys[i]; return mix(e0, e1, smooth((t - t0) / (t1 - t0))); } return keys[keys.length - 1][1]; }
// a breath: chest and shoulders rise, then fall (k 0..1..0); dip: the head bows a little
function breath(P, k, dip = 0) { const b = P.bones; b["Bip01 Spine2"]?.rotateZ(-0.05 * k); for (const s of ["L", "R"]) b[`Bip01 ${s} Clavicle`]?.rotateY((s === "L" ? 1 : -1) * 0.06 * k); b["Bip01 Head"]?.rotateZ(0.12 * dip); P.root.updateMatrixWorld(true); }
export function told(t, a, b) { office(t); const PR = CAST.pres, AI = CAST.aide;
  const turn = smooth(prog(t, a + 1.0, a + 2.4)); place(PR, OFF, 0.6, -2.7, lerp(Math.PI, 0.35, turn)); PR.play([[PR.cl.idle, t, 1]]);
  const sp = AI.cycleSpeed(AI.cl.walk), wz = Math.min(-0.6, 2.8 - (t - a) * sp); place(AI, OFF, 1.6, wz, Math.PI + 0.25);
  AI.play([[AI.cl.walk, t - a, wz < -0.6 ? 1 : 0.001], [AI.cl.idle, t, wz < -0.6 ? 0.001 : 1]]); BAG.visible = true; holdBag(AI, t);
  lookAtW(PR, AI.wpos("Bip01 Head"), turn); lookAtW(AI, PR.wpos("Bip01 Head"), 1);
  const sw = Math.exp(-(((t - a - 3.7) / 0.18) ** 2));   // a hard swallow
  alive(PR, t, 6, track(t, [[a + 2.1, { smile: 0.1 }], [a + 2.5, { jaw: 0.3, brows: 0.9, wide: 1, smile: -0.25 }], [a + 3.3, { jaw: 0.12, brows: 0.6, wide: 0.7, browIn: 0.5 }],
    [a + 4.4, { browIn: 1, smile: -0.6, wide: 0.35 }], [b, { browIn: 0.9, smile: -0.5, squint: 0.15, wide: 0.2 }]])); alive(AI, t, 7, EXPR.stern);
  breath(PR, Math.sin(Math.PI * clamp((t - a - 3.4) / 1.8)) * 0.8 + sw * 0.3);
  const k = prog(t, a, b);
  if (t < a + 2.3) look(W(OFF, lerp(-2.2, -1.6, k), 1.65, lerp(2.6, 1.8, k)), W(OFF, 0.9, 1.45, -2.0), 38);
  else { // cut in on his reaction, over the aide's shoulder
    const hp = PR.wpos("Bip01 Head"), ap = AI.wpos("Bip01 Head"), kk = smooth(prog(t, a + 2.3, b)); const d = hp.clone().sub(ap).normalize();
    look(ap.clone().addScaledVector(d, lerp(0.35, 0.6, kk)).add(V(0.22, 0.02, 0)), hp.clone().add(V(0, -0.03, 0)), 30); }
  H.bokeh.enabled = true; H.bokeh.uniforms.focus.value = H.cam.position.distanceTo(t < a + 2.3 ? PR.root.position : PR.wpos("Bip01 Head")); H.bokeh.uniforms.aperture.value = 0.0016; H.bokeh.uniforms.maxblur.value = 0.006; }
// the bag hangs from the aide's right hand: handle at the hand, the bag below it swinging a little with the walk
function holdBag(AI, t) { const hand = AI.wpos("Bip01 R Hand"); AI.root.updateMatrixWorld(true);
  const sw = Math.sin(t * 5.6) * 0.06; BAG.position.copy(hand).add(V(0, -0.24, 0)); BAG.rotation.set(sw, AI.root.rotation.y + Math.PI / 2, 0);
  const R = AI.bones["Bip01 R Finger1"]; if (R) for (let f = 0; f < 5; f++) for (const j of ["", "1", "2"]) { const bn = AI.bones[`Bip01 R Finger${f}${j}`]; if (bn) bn.rotateZ(f === 0 ? -0.4 : -1.1); } }
// p2: the bag. The aide stands; slow orbit close to the case; his face in the back, alert.
export function football(t, a, b) { office(t); const AI = CAST.aide, PR = CAST.pres; place(AI, OFF, 1.6, -0.6, Math.PI + 0.25); AI.play([[AI.cl.idle, t, 1]]); BAG.visible = true; holdBag(AI, t);
  place(PR, OFF, 0.6, -2.7, 0.35); PR.play([[PR.cl.idle, t, 1]]); lookAtW(AI, PR.wpos("Bip01 Head"), 1); alive(AI, t, 7, EXPR.stern); lookAtW(PR, BAG.position, 0.8); alive(PR, t, 6, { browIn: 0.9, smile: -0.55, squint: 0.25, pucker: 0.15, lookY: 0.4 });
  const k = prog(t, a, b), c = BAG.position.clone(); look(c.clone().add(V(Math.sin(lerp(0.9, 0.3, k)) * 1.2, 0.35, Math.cos(lerp(0.9, 0.3, k)) * 1.2)), c.clone().add(V(0, 0.25, 0)), 34);
  H.bokeh.enabled = true; H.bokeh.uniforms.focus.value = H.cam.position.distanceTo(c); H.bokeh.uniforms.aperture.value = 0.006; H.bokeh.uniforms.maxblur.value = 0.012; }
// p3: the card. The President takes it from his jacket: card in the left hand (IK), macro.
export function biscuit(t, a, b) { office(t); const PR = CAST.pres; place(PR, OFF, 0.6, -2.4, 0.35); PR.play([[PR.cl.idle, t, 1]]);
  const tgt = PR.root.localToWorld(V(0.08, 1.22, 0.32)); PR.ik("L", "arm", tgt, V(0.6, -0.5, -0.2)); PR.root.updateMatrixWorld(true);
  const hand = PR.wpos("Bip01 L Finger1").lerp(PR.wpos("Bip01 L Finger0"), 0.5); CARD.visible = true; CARD.position.copy(hand).add(V(0.0, -0.01, 0.0)); CARD.quaternion.copy(PR.root.quaternion); CARD.rotateX(-0.45);
  lookAtW(PR, CARD.position, 1); alive(PR, t, 6, track(t, [[a, { browIn: 0.6, smile: -0.35, squint: 0.3, lookY: 0.5 }], [a + 2.5, { browIn: 0.9, smile: -0.55, squint: 0.45, pucker: 0.2, lookY: 0.6 }], [a + 3.4, { browIn: 0.9, smile: -0.55, squint: 0.3, blink: 0.9, lookY: 0.6 }], [a + 4.0, { browIn: 0.8, smile: -0.5, squint: 0.3, lookY: 0.55 }]])); breath(PR, Math.sin(Math.PI * clamp((t - a - 1.5) / 3)) * 0.7);
  const k = prog(t, a, b); look(CARD.position.clone().add(V(-0.12, 0.1, 0.32).applyQuaternion(PR.root.quaternion).multiplyScalar(lerp(1.4, 1.0, k))), CARD.position, 32);
  H.bokeh.enabled = true; H.bokeh.uniforms.focus.value = H.cam.position.distanceTo(CARD.position); H.bokeh.uniforms.aperture.value = 0.01; H.bokeh.uniforms.maxblur.value = 0.014; }
// p4: deciding. A slow push on the President's face; on screen, the decision window.
export function decide(t, a, b) { office(t); const PR = CAST.pres, AI = CAST.aide; place(PR, OFF, 0.6, -2.4, 0.35); PR.play([[PR.cl.idle, t, 0.7], [PR.cl.nerv, t, 0.3]]);
  place(AI, OFF, 1.6, -0.6, Math.PI + 0.25); AI.play([[AI.cl.idle, t, 1]]); BAG.visible = true; holdBag(AI, t);
  lookAtW(PR, AI.wpos("Bip01 Head").add(V(0.4, -0.2, 0)), 0.6); alive(PR, t, 6, track(t, [[a, { browIn: 1, smile: -0.6, wide: 0.45, brows: 0.3 }], [a + 2.6, { browIn: 1, smile: -0.7, wide: 0.3, jaw: 0.06 }], [a + 3.2, { browIn: 0.8, smile: -0.5, blink: 1 }],
    [a + 5.0, { browIn: 0.7, smile: -0.45, blink: 1 }], [a + 5.6, { brows: -0.3, smile: -0.4, squint: 0.4 }], [b, { brows: -0.7, smile: -0.45, squint: 0.55, sneer: 0.15 }]]));
  breath(PR, Math.sin(Math.PI * clamp((t - a - 3.0) / 2.6)), Math.sin(Math.PI * clamp((t - a - 3.0) / 2.8)));
  const hp = PR.wpos("Bip01 Head"), k = prog(t, a, b); const f = V(0, 0, 1).applyQuaternion(PR.root.quaternion);
  look(hp.clone().addScaledVector(f, lerp(1.1, 0.7, k)).add(V(0.25, 0.02, 0)), hp.clone().add(V(0, -0.02, 0)), 30);
  H.bokeh.enabled = true; H.bokeh.uniforms.focus.value = H.cam.position.distanceTo(hp); H.bokeh.uniforms.aperture.value = 0.004; H.bokeh.uniforms.maxblur.value = 0.012;
  window.DECIDE = 1; }
// c4: the blast door swings shut (a 25-ton door moves slowly: ease in, ease out, a heavy stop)
export function door(t, a, b) { DOOR.visible = true; roomLights(0.2); H.key.position.set(3304, 8, 2); H.key.target.position.set(3300, 0, -10);
  const k = smooth(prog(t, a + 0.3, b - 0.3)); DOOR.userData.hinge.rotation.y = lerp(-1.35, 0, k); DOOR.userData.warn.intensity = 5 * (Math.sin(t * 6) > 0 ? 1 : 0.15);
  look(W(DOOR, 1.6, 1.6, lerp(-6.5, -8.0, k)), W(DOOR, -0.4, 2.1, -14), 38); H.scene.fog = new THREE.FogExp2(0x15120e, 0.02); }
