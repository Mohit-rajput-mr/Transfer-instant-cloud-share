// HOW A MOUSE WORKS — an optical mouse explained on one real-size model (mouse.js), a branded desk, and macro sets:
// the pad's weave under grazing LED light, the sensor's ~30 × 30 pixel array showing what it actually sees, frame-to-frame
// matching, the microswitch snap, the scroll wheel's slotted encoder (two sensors, quadrature), the USB report, and the old
// ball mouse. Branding lives inside the world (owner 2026-12-12, no URL end card): mark on the mouse, mousepad print,
// monitor wallpaper, wall poster, mug, PCB silkscreen, a t-shirt.
// Facts used: LED optical sensors light the surface at a low angle and image ~1 mm through a lens onto a CMOS array of
// roughly 16–36 px a side at thousands of frames/s (e.g. 30 × 30 at 6,400 fps); motion = the shift that best aligns two
// frames; clear glass gives no texture (standard LED sensors fail); microswitch = snap-action bent leaf spring; many wheels
// use a slotted disc + two photo-sensors in quadrature; USB mice report 125–1,000 Hz (gaming 1,000+); ball mice drove two
// rollers with slotted encoder wheels and collected lint.
import { THREE, H, RoundedBoxGeometry } from "./kit/hd.js";
import { buildMouse, CLIP, SWC, M, MD, TEX, yOf, tube, TAU, ghost, leafPts } from "./mouse.js";
import { buildFibres, frameImage, seen, PT } from "./fibres.js";
import { loadPerson, seat, handOnMouse } from "./person.js";
const { V, clamp, ease, smooth, out, back, lerp, win, prog, at, end, move, look, callout, title, hudEl, hudShow } = H;
const scene = H.scene;
window.FADEIN = 0.35; window.THREE = THREE; window.NOENDCARD = 1; window.FADEOUT = 0.8;
H.$("endc").style.display = "none";   // owner: no orbitransfer.com end card on this one — the brand is inside the film

// ---------------------------------------------------------------- word times + word-timed subtitles
let WORDS = {}; try { WORDS = await (await fetch("vo/words.json")).json(); } catch (e) {}
const norm = (s) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
function W(key, word, nth = 0, edge = 0) {
  const w = WORDS[key]; if (w) { let n = 0; for (const [tx, a, b] of w) if (norm(tx) === norm(word) || norm(tx).startsWith(norm(word))) { if (n++ === nth) return at(key) + (edge ? b : a); } }
  const L = H.L[key], ws = L.text.split(" "), tot = ws.reduce((s, x) => s + x.length + 2, 0); let acc = 0, n = 0;
  for (const x of ws) { if (norm(x) === norm(word) && n++ === nth) return L.at + (acc + (edge ? x.length : 0)) / tot * L.dur; acc += x.length + 2; }
  return L.at;
}
window.SUBSTARTS = {};
for (const ln of H.LINES.lines) { const tw = ln.text.split(" "), ww = WORDS[ln.key]; if (!ww || !ww.length) continue;
  const st = new Array(tw.length).fill(null); let j = 0;
  tw.forEach((x, i) => { for (let k = j; k < Math.min(ww.length, j + 4); k++) if (norm(ww[k][0]) === norm(x)) { st[i] = ww[k][1]; j = k + 1; break; } });
  const len = (i) => tw[i].length + 2; let i = 0;
  while (i < tw.length) { if (st[i] !== null) { i++; continue; } let e = i; while (e < tw.length && st[e] === null) e++;
    const a0 = i > 0 ? st[i - 1] : 0, a1 = e < tw.length ? st[e] : ln.dur - 0.1; const pre = i > 0 ? len(i - 1) : 0; let tot = pre; for (let q = i; q < e; q++) tot += len(q);
    let acc = pre; for (let q = i; q < e; q++) { st[q] = a0 + (a1 - a0) * (i > 0 ? acc / tot : (acc - pre) / Math.max(1, tot - pre)); acc += len(q); } i = e; }
  for (let q = 1; q < st.length; q++) st[q] = Math.max(st[q], st[q - 1] + 0.02);
  window.SUBSTARTS[ln.key] = st.map((x) => ln.at + x); }

// ---------------------------------------------------------------- brand images (house mark + wordmark) for in-world prints
const img = (src) => new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src; });
const [MARK, MARKD, WORD] = await Promise.all([img("assets/mark_white.png"), img("assets/mark_dark.png"), img("kit/logo.svg")]);
function wordmark(g, x, y, w, color = "#ffffff") {   // the wordmark SVG is white: tint by compositing on a scratch canvas
  if (!WORD) return; const h = (w * 290) / 2172, c = document.createElement("canvas"); c.width = Math.ceil(w); c.height = Math.ceil(h); const q = c.getContext("2d");
  q.drawImage(WORD, 0, 0, w, h); q.globalCompositeOperation = "source-in"; q.fillStyle = color; q.fillRect(0, 0, w, h); g.drawImage(c, x - w / 2, y - h / 2); }
const ctex = (w, h, draw) => { const t = H.canvasTex(w, h, draw); return t; };

// ---------------------------------------------------------------- lighting + camera
H.cam.near = 0.004; H.cam.far = 60; H.cam.updateProjectionMatrix();
H.cam.setViewOffset(H.W, H.HH, 0, 260, H.W, H.HH);   // subject sits above the subtitles
H.floor.visible = false;
H.backdrop.material.uniforms.top.value.set(0x1a1d24); H.backdrop.material.uniforms.bot.value.set(0x070809); H.backdrop.material.uniforms.hl.value.set(0x2a2f3a);
H.key.position.set(-0.8, 1.6, 1.0); H.key.target.position.set(0, 0, -0.1); H.key.intensity = 2.2; H.key.color.set(0xfff0dd);
Object.assign(H.key.shadow.camera, { left: -0.8, right: 0.8, top: 0.8, bottom: -0.8, near: 0.3, far: 5 }); H.key.shadow.camera.updateProjectionMatrix(); H.key.shadow.bias = -0.0003; H.key.shadow.normalBias = 0.002;
H.rimA.position.set(1.2, 0.8, -1.5); H.rimA.intensity = 1.0; H.rimB.position.set(-1.4, 0.6, -1.2); H.rimB.intensity = 0.7;
H.hemi.intensity = 0.6; H.envK.value = 0.7; H.bloom.strength = 0.25; H.bloom.threshold = 0.85;
const ledLight = new THREE.PointLight(0xff2010, 0, 0.12, 2); scene.add(ledLight);
const macroKey = new THREE.SpotLight(0xff2a18, 0, 4, 0.5, 0.6, 1.2); macroKey.castShadow = true; macroKey.shadow.mapSize.set(2048, 2048); macroKey.shadow.bias = -0.0005; scene.add(macroKey); scene.add(macroKey.target);

// ---------------------------------------------------------------- the desk (y = 0 is the desk top)
const DESK = new THREE.Group(); scene.add(DESK);
const wood = ctex(1024, 512, (g, w, h) => { g.fillStyle = "#6b4a30"; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 260; i++) { const y = Math.random() * h; g.strokeStyle = `rgba(${40 + Math.random() * 40},${25 + Math.random() * 20},${12 + Math.random() * 10},${0.15 + Math.random() * 0.25})`; g.lineWidth = 0.5 + Math.random() * 2.5; g.beginPath(); g.moveTo(0, y); for (let x = 0; x <= w; x += 32) g.lineTo(x, y + Math.sin(x * 0.01 + i) * 6 + Math.sin(x * 0.043 + i * 3) * 2); g.stroke(); } });
const desk = new THREE.Mesh(new RoundedBoxGeometry(1.5, 0.03, 0.75, 3, 0.006), new THREE.MeshPhysicalMaterial({ map: wood, roughness: 0.45, clearcoat: 0.3, clearcoatRoughness: 0.4 }));
desk.position.set(0, -0.015, -0.08); desk.receiveShadow = true; DESK.add(desk);
// wall + framed poster (mark + wordmark)
const wall = new THREE.Mesh(new THREE.PlaneGeometry(4, 2.4), new THREE.MeshStandardMaterial({ color: 0x2b3038, roughness: 0.95 })); wall.position.set(0, 0.6, -0.48); wall.receiveShadow = true; DESK.add(wall);
const posterT = ctex(600, 840, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, "#101318"); gr.addColorStop(1, "#05060a"); g.fillStyle = gr; g.fillRect(0, 0, w, h);
  g.fillStyle = "rgba(90,170,255,.12)"; g.beginPath(); g.arc(w / 2, h * 0.4, w * 0.42, 0, TAU); g.fill();
  if (MARK) g.drawImage(MARK, w * 0.17, h * 0.13, w * 0.66, w * 0.66); wordmark(g, w / 2, h * 0.78, w * 0.78); });
const poster = new THREE.Group(); poster.position.set(0.4, 0.33, -0.47); DESK.add(poster);
{ const fr = new THREE.Mesh(new RoundedBoxGeometry(0.33, 0.45, 0.02, 2, 0.003), new THREE.MeshPhysicalMaterial({ color: 0x0c0c0d, roughness: 0.4 })); poster.add(fr);
  const pp = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.42), new THREE.MeshStandardMaterial({ map: posterT, roughness: 0.6 })); pp.position.z = 0.0105; poster.add(pp);
  const gl = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.42), new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.05, transmission: 1, thickness: 0.002, transparent: true, opacity: 0.15 })); gl.position.z = 0.012; poster.add(gl); }
// monitor with live wallpaper + cursor
const SCR = { w: 1280, h: 720 };
const screenT = ctex(SCR.w, SCR.h, () => {});
const drawScreen = (cx, cy, frozen = false) => { const g = screenT.userData.g, w = SCR.w, h = SCR.h; cx = clamp(cx, 40, w - 80); cy = clamp(cy, 40, h - 110);
  const gr = g.createRadialGradient(w * 0.5, h * 0.45, 30, w * 0.5, h * 0.5, w * 0.7); gr.addColorStop(0, "#1b2a44"); gr.addColorStop(1, "#06080d"); g.fillStyle = gr; g.fillRect(0, 0, w, h);
  if (MARK) { g.globalAlpha = 0.95; g.drawImage(MARK, w / 2 - 170, h * 0.42 - 190, 340, 340); g.globalAlpha = 1; } wordmark(g, w / 2, h * 0.78, 520);
  g.fillStyle = "rgba(255,255,255,.08)"; g.fillRect(0, h - 44, w, 44); for (let i = 0; i < 6; i++) { g.fillStyle = "rgba(255,255,255,.25)"; g.fillRect(w / 2 - 150 + i * 52, h - 34, 30, 24); }
  // cursor arrow
  g.save(); g.translate(cx, cy); g.scale(2.6, 2.6); g.beginPath(); g.moveTo(0, 0); g.lineTo(0, 26); g.lineTo(7, 20); g.lineTo(12, 31); g.lineTo(16, 29); g.lineTo(11, 18); g.lineTo(20, 18); g.closePath(); g.fillStyle = frozen ? "#ffb0a8" : "#fff"; g.fill(); g.lineWidth = 1.6; g.strokeStyle = "#000"; g.stroke(); g.restore();
  screenT.needsUpdate = true; };
const monitor = new THREE.Group(); monitor.position.set(-0.02, 0, -0.27); DESK.add(monitor);
{ const dk = new THREE.MeshPhysicalMaterial({ color: 0x141518, roughness: 0.35, metalness: 0.3 });
  const foot = new THREE.Mesh(new RoundedBoxGeometry(0.24, 0.012, 0.17, 2, 0.004), dk); foot.position.y = 0.006; monitor.add(foot);
  const neck = new THREE.Mesh(new RoundedBoxGeometry(0.05, 0.12, 0.025, 2, 0.006), dk); neck.position.set(0, 0.07, -0.02); monitor.add(neck);
  const bez = new THREE.Mesh(new RoundedBoxGeometry(0.56, 0.33, 0.022, 3, 0.006), dk); bez.position.set(0, 0.215, 0); monitor.add(bez);
  const sc = new THREE.Mesh(new THREE.PlaneGeometry(0.544, 0.306), new THREE.MeshBasicMaterial({ map: screenT, toneMapped: false })); sc.position.set(0, 0.215, 0.0115); monitor.add(sc);
  const usb = new THREE.Mesh(new RoundedBoxGeometry(0.012, 0.006, 0.016, 2, 0.001), M.steel); usb.position.set(0.25, 0.085, -0.004); monitor.add(usb); }
// keyboard (generic, dark), mug with the mark, mousepad with the print
const keyboard = new THREE.Group(); keyboard.position.set(-0.3, 0, -0.04); keyboard.rotation.y = 0.04; DESK.add(keyboard);
{ const kb = new THREE.Mesh(new RoundedBoxGeometry(0.36, 0.018, 0.13, 3, 0.005), new THREE.MeshPhysicalMaterial({ color: 0x1a1b1e, roughness: 0.5 })); kb.position.y = 0.009; kb.castShadow = kb.receiveShadow = true; keyboard.add(kb);
  const kg = new RoundedBoxGeometry(0.0175, 0.008, 0.0175, 2, 0.002), km = new THREE.MeshPhysicalMaterial({ color: 0x26272b, roughness: 0.6 });
  const inst = new THREE.InstancedMesh(kg, km, 15 * 6); let n = 0; const mtx = new THREE.Matrix4();
  for (let r = 0; r < 6; r++) for (let c = 0; c < 15; c++) { mtx.makeTranslation(-0.165 + c * 0.0236 + (r % 2) * 0.006, 0.022, -0.054 + r * 0.021); inst.setMatrixAt(n++, mtx); } inst.castShadow = true; keyboard.add(inst); }
const mugT = ctex(1024, 256, (g, w, h) => { g.fillStyle = "#f1f1ee"; g.fillRect(0, 0, w, h); if (MARKD) g.drawImage(MARKD, w * 0.62, h * 0.12, h * 0.76, h * 0.76); });
const MUGR = window.MUGR || 1.4; const mug = new THREE.Group(); mug.position.set(0.3, 0, -0.17); mug.rotation.y = MUGR; DESK.add(mug);
{ const mm = new THREE.MeshPhysicalMaterial({ map: mugT, roughness: 0.2, clearcoat: 0.8 }); const body = new THREE.Mesh(new THREE.CylinderGeometry(0.041, 0.039, 0.1, 48, 1, true), mm); body.position.y = 0.05; body.castShadow = true; mug.add(body);
  const inside = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.036, 0.096, 48, 1, true), new THREE.MeshStandardMaterial({ color: 0xe8e6e0, side: THREE.BackSide })); inside.position.y = 0.052; mug.add(inside);
  const bot = new THREE.Mesh(new THREE.CylinderGeometry(0.039, 0.039, 0.004, 48), mm); bot.position.y = 0.002; mug.add(bot);
  const cof = new THREE.Mesh(new THREE.CircleGeometry(0.037, 40), new THREE.MeshPhysicalMaterial({ color: 0x2a160b, roughness: 0.1, clearcoat: 1 })); cof.rotation.x = -Math.PI / 2; cof.position.y = 0.085; mug.add(cof);
  const hd = new THREE.Mesh(new THREE.TorusGeometry(0.024, 0.006, 12, 32, Math.PI * 1.2), mm); hd.position.set(-0.044, 0.05, 0); hd.rotation.z = Math.PI / 2 + 0.6 * 0; hd.rotation.set(0, 0, Math.PI * 0.4); mug.add(hd); }
const PAD = { x: 0.08, z: 0.02, w: 0.32, d: 0.26, top: 0.003 };
const padT = ctex(1024, 832, (g, w, h) => { g.fillStyle = "#121316"; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 9000; i++) { g.fillStyle = `rgba(255,255,255,${Math.random() * 0.035})`; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); }
  if (MARK) { g.globalAlpha = 0.85; g.drawImage(MARK, w - 250, h - 270, 150, 150); g.globalAlpha = 1; } wordmark(g, w - 175, h - 90, 230, "rgba(255,255,255,.85)"); });
const padBump = ctex(512, 512, (g, w, h) => { g.fillStyle = "#808080"; g.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 4) for (let x = 0; x < w; x += 4) { const o = ((x >> 2) + (y >> 2)) % 2; g.fillStyle = o ? "#a0a0a0" : "#606060"; g.fillRect(x, y, 4, 4); } });
padBump.wrapS = padBump.wrapT = THREE.RepeatWrapping; padBump.repeat.set(PAD.w / (128 * PT), PAD.d / (128 * PT)); padBump.colorSpace = THREE.NoColorSpace;
const pad = new THREE.Mesh(new RoundedBoxGeometry(PAD.w, PAD.top, PAD.d, 3, 0.0012), new THREE.MeshStandardMaterial({ map: padT, bumpMap: padBump, bumpScale: 0.4, roughness: 0.92 }));
pad.position.set(PAD.x, PAD.top / 2, PAD.z); pad.receiveShadow = true; DESK.add(pad);
// a clear glass desk protector beside the pad (the mouse is slid onto it for "lost on clear glass")
const GLASS = { x: 0.33, z: 0.07, w: 0.17, d: 0.24, top: 0.004 };
const glassSlab = new THREE.Mesh(new RoundedBoxGeometry(GLASS.w, GLASS.top, GLASS.d, 2, 0.0015), new THREE.MeshPhysicalMaterial({ color: 0xbfe6dc, roughness: 0.02, metalness: 0.0, clearcoat: 1, transparent: true, opacity: 0.35, envMapIntensity: 1.5 }));
glassSlab.position.set(GLASS.x, GLASS.top / 2, GLASS.z); DESK.add(glassSlab);
{ const e = new THREE.LineSegments(new THREE.EdgesGeometry(glassSlab.geometry), new THREE.LineBasicMaterial({ color: 0xa8e0d4, transparent: true, opacity: 0.6 })); e.position.copy(glassSlab.position); DESK.add(e); }


const hsh = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
// ---------------------------------------------------------------- the mouse, the person, the cloth under the sensor
const wordT = ctex(720, 96, (g, w, h) => wordmark(g, w / 2, h / 2, w * 0.95, "#e8e6da"));
const MOUSE = buildMouse({ wordTex: wordT }); DESK.add(MOUSE); window.MOUSE = MOUSE; const MP = MOUSE.userData.P;
const MREST = V(PAD.x, PAD.top, PAD.z - 0.03);                 // where the hand rests the mouse
const SPOT = MREST.clone().add(MP.SPOT);                        // the sensor's patch on the pad when resting
const FIB = buildFibres(SPOT, PAD.top); DESK.add(FIB);
const P = await loadPerson();
const SEAT = V(MREST.x - 0.12, 0, 0.43);
const SHELL = MP.meshes("shell"), PCBM = MP.meshes("pcb"), BASEM = MP.meshes("base");
const LENSM = [MP.lens, MP.plate];
const LIVE = new Set([MP.led, MP.pipe, MP.pix, MP.encLed, ...MP.encS, ...MP.encBeam]);
const xr = (arr) => arr.filter((o) => !LENSM.includes(o) && !LIVE.has(o));
const HANDM = P.meshes;
// the LED's light leaves the light pipe low over the pad: a small spot with its own fine shadows (fibres shadow fibres)
const ledSpot = new THREE.SpotLight(0xff2a14, 0, 0.05, 0.75, 0.55, 1.4); ledSpot.castShadow = true; ledSpot.shadow.mapSize.set(2048, 2048);
Object.assign(ledSpot.shadow.camera, { near: 0.0005, far: 0.03 }); ledSpot.shadow.bias = -0.00002; ledSpot.shadow.normalBias = 0.000004; scene.add(ledSpot, ledSpot.target);
const ledGlow = new THREE.PointLight(0xff2010, 0, 0.08, 2); scene.add(ledGlow);
const secFill = new THREE.PointLight(0xfff2e6, 0, 0.4, 2); scene.add(secFill);   // a work light on the cut face
const rays = new THREE.Group(); MOUSE.add(rays);   // LED → pipe → patch → lens → sensor, drawn as light
const rayM = (c) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(2.2), transparent: true, opacity: 0, toneMapped: false, depthWrite: false, blending: THREE.AdditiveBlending });
for (const [pts, c] of [[[V(0, 0.0094, -0.0135), V(0, 0.006, -0.008), V(0, 0.0022, -0.0028), V(0, 0.0003, 0.004)], 0xff3020], [[V(0, 0.0003, 0.004), V(0, 0.0036, 0.004), V(0, 0.0054, 0.004)], 0xff6a50]])
  rays.add(tube(pts, 0.00035, rayM(c), 40, 8));
// glowing report packets along the cable
const pktM = new THREE.MeshBasicMaterial({ color: new THREE.Color(0x60c8ff).multiplyScalar(2.5), toneMapped: false, transparent: true, opacity: 0 });
const PKT = Array.from({ length: 8 }, () => { const m = new THREE.Mesh(new THREE.CapsuleGeometry(0.0022, 0.006, 6, 12), pktM); MOUSE.add(m); return m; });
// the sensor's frames as floating sheets (data view): under the 30 × 30 cells (1 mm each) lies the real photo of the
// fibres at that spot (the same weave, the same grazing LED light and shadows), so you see the threads AND what 30 pixels make of them
const PHN = 300;
const SHEET = () => { const g = new THREE.Group(); const inst = new THREE.InstancedMesh(new THREE.BoxGeometry(0.00092, 0.0002, 0.00092), new THREE.MeshBasicMaterial({ toneMapped: false, transparent: true, opacity: 1, depthWrite: false }), 900);
  const m4 = new THREE.Matrix4(); for (let j = 0; j < 30; j++) for (let i = 0; i < 30; i++) { m4.makeTranslation((i - 14.5) * 0.001, 0, (j - 14.5) * 0.001); inst.setMatrixAt(j * 30 + i, m4); inst.setColorAt(j * 30 + i, new THREE.Color(0, 0, 0)); }
  const fr = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(0.0305, 0.0002, 0.0305)), new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.5 }));
  const cv = document.createElement("canvas"); cv.width = cv.height = PHN; const ctx = cv.getContext("2d"), img = ctx.createImageData(PHN, PHN);
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const ph = new THREE.Mesh(new THREE.PlaneGeometry(0.03, 0.03), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false, transparent: true, side: THREE.DoubleSide }));
  ph.rotation.x = -Math.PI / 2; ph.position.y = -0.00016; inst.renderOrder = 2;
  g.add(ph, inst, fr); g.userData = { inst, fr, ph, photo: { ctx, img, tex } }; g.visible = false; DESK.add(g); return g; };
/** the fibre photo under a sheet: seen() sampled 10× finer than the pixels, over the same 1.5 mm field */
function paintPhoto(sh, cx, cz, tint, fov = 0.0015, glass = false) { const { ctx, img, tex } = sh.userData.photo, d = img.data;
  for (let r = 0; r < PHN; r++) for (let c = 0; c < PHN; c++) { const v = seen(cx + ((c + 0.5) / PHN - 0.5) * fov, cz + ((r + 0.5) / PHN - 0.5) * fov, glass), o = (r * PHN + c) * 4;
    d[o] = 255 * Math.min(1, v * tint[0]); d[o + 1] = 255 * Math.min(1, v * tint[1]); d[o + 2] = 255 * Math.min(1, v * tint[2]); d[o + 3] = 255; }
  ctx.putImageData(img, 0, 0); tex.needsUpdate = true; }
/** the REAL fibres under a sheet: the 3D fibre patch itself (twisted fibres, fuzz, the LED's grazing light and its shadows),
 *  photographed straight down by an orthographic camera over the same 1.5 mm field the chip sees, into the sheet's own texture */
const FOC = new THREE.OrthographicCamera(-0.00075, 0.00075, 0.00075, -0.00075, 0.00002, 0.004); FOC.up.set(0, 0, -1);
function fibrePhoto(sh, cx, cz, gain = 1) {
  const u = sh.userData; if (!u.rt) { u.rt = new THREE.WebGLRenderTarget(640, 640, { samples: 4 }); u.rt.texture.colorSpace = THREE.SRGBColorSpace; }
  u.ph.material.map = u.rt.texture; u.ph.material.color.setScalar(gain); u.ph.material.needsUpdate = true;
  const fv = FIB.visible, mv = MOUSE.visible, li = ledSpot.intensity, sf = secFill.intensity; FIB.visible = true; MOUSE.visible = false;   // the shell would sit between this camera and the pad ledSpot.intensity = 2.8; secFill.intensity = 0.02;
  FOC.position.set(SPOT.x + cx, SPOT.y + 0.0015, SPOT.z + cz); FOC.lookAt(SPOT.x + cx, SPOT.y, SPOT.z + cz); FOC.updateMatrixWorld();
  const R = H.r, tm = R.toneMapping; R.setRenderTarget(u.rt); R.render(H.scene, FOC); R.setRenderTarget(null); R.toneMapping = tm;
  // the chip's version of exactly this view: each of its 30 × 30 pixels = the average of the photo over that pixel
  const B = u.buf || (u.buf = new Uint8Array(640 * 640 * 4)); R.readRenderTargetPixels(u.rt, 0, 0, 640, 640, B);
  const px = u.px || (u.px = new Float32Array(900 * 3)); px.fill(0);
  for (let y = 0; y < 640; y++) { const j = 29 - Math.floor(y / 21.334); for (let x = 0; x < 640; x++) { const i = Math.floor(x / 21.334), o = (y * 640 + x) * 4, q = (j * 30 + i) * 3; px[q] += B[o]; px[q + 1] += B[o + 1]; px[q + 2] += B[o + 2]; } }
  const n = 21.334 * 21.334 * 255; for (let k = 0; k < px.length; k++) px[k] = Math.pow(px[k] / n, 2.2) * gain;   // sRGB bytes → linear for the cells
  FIB.visible = fv; MOUSE.visible = mv; ledSpot.intensity = li; secFill.intensity = sf;
}
// which way the mouse moved: a glowing arrow over the matched frames
const ARROW = (() => { const sh = new THREE.Shape(); sh.moveTo(-0.009, -0.0016); sh.lineTo(0.004, -0.0016); sh.lineTo(0.004, -0.0042); sh.lineTo(0.011, 0); sh.lineTo(0.004, 0.0042); sh.lineTo(0.004, 0.0016); sh.lineTo(-0.009, 0.0016); sh.closePath();
  const m = new THREE.Mesh(new THREE.ShapeGeometry(sh), new THREE.MeshBasicMaterial({ color: new THREE.Color(0x3dff8c).multiplyScalar(1.6), toneMapped: false, transparent: true, opacity: 0, depthTest: false, side: THREE.DoubleSide }));
  m.rotation.x = -Math.PI / 2; m.renderOrder = 5; return m; })();
const SH1 = SHEET(), SH2 = SHEET(); SH2.add(ARROW); ARROW.position.set(0, 0.0012, 0);
// "trace": a ring that follows one fibre crossing, and four lines tying the pixel sheet to the fibre photo under it
const RING = new THREE.Mesh(new THREE.RingGeometry(0.0026, 0.0034, 48), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffb84a).multiplyScalar(1.5), toneMapped: false, transparent: true, opacity: 0, depthTest: false, side: THREE.DoubleSide }));
RING.rotation.x = -Math.PI / 2; RING.renderOrder = 6; SH2.add(RING); RING.visible = false;
const CONN = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(new Float32Array(24), 3)), new THREE.LineBasicMaterial({ color: 0x3dff8c, transparent: true, opacity: 0 }));
CONN.frustumCulled = false; CONN.visible = false; DESK.add(CONN);
const tmpC = new THREE.Color();
/** cells from measured colours (linear RGB per pixel); tint > 0 recolours by brightness (frame N in blue) */
function paintRGB(inst, px, tint = null) { for (let i = 0; i < 900; i++) { const r = px[i * 3], g = px[i * 3 + 1], b = px[i * 3 + 2];
    if (tint) { const l = 0.5 * r + 0.35 * g + 0.15 * b; tmpC.setRGB(l * tint[0], l * tint[1], l * tint[2]); } else tmpC.setRGB(r, g, b); inst.setColorAt(i, tmpC); } inst.instanceColor.needsUpdate = true; }
function paint(inst, im, tint, k = 1) { for (let i = 0; i < im.length; i++) { const v = im[i] * k; inst.setColorAt(i, tmpC.setRGB(v * tint[0], v * tint[1], v * tint[2])); } inst.instanceColor.needsUpdate = true; }
// the click's path: a glowing trace from the switch pins to the controller
const clickTrace = tube([V(-0.0145, 0.0106, -0.036), V(-0.008, 0.0106, -0.03), V(0.004, 0.0106, -0.022), V(0.011, 0.0106, -0.0155)], 0.00028, rayM(0x40ff90), 48, 6); MOUSE.add(clickTrace);

// ---------------------------------------------------------------- an old ball mouse (real size) at the left end of the desk
const BP = V(-0.56, 0, 0.1), ballG = new THREE.Group(); ballG.position.copy(BP); DESK.add(ballG);
const beige = new THREE.MeshPhysicalMaterial({ color: 0xd8d0bb, roughness: 0.5, clearcoat: 0.2 });
const BTOP = new THREE.Group(); ballG.add(BTOP);
{ const shellB = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 32, 0, TAU, 0, Math.PI / 2), beige); shellB.scale.set(0.031, 0.036, 0.058); shellB.position.y = 0.004; shellB.castShadow = true; BTOP.add(shellB);
  const inB = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 32, 0, TAU, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x9a9384, roughness: 0.9, side: THREE.BackSide })); inB.scale.set(0.0295, 0.0345, 0.0565); inB.position.y = 0.004; BTOP.add(inB);
  for (const s of [-1, 1]) { const sl = new THREE.Mesh(new THREE.BoxGeometry(0.0006, 0.004, 0.03), new THREE.MeshStandardMaterial({ color: 0x55514a })); sl.position.set(s * 0.0004 * 0, 0.039, -0.035); sl.rotation.x = -0.5; void s; BTOP.add(sl); } }
const baseB = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 0.004, 64), beige); baseB.scale.set(0.031, 1, 0.058); baseB.position.y = 0.002; baseB.receiveShadow = true; ballG.add(baseB);
const ball = new THREE.Mesh(new THREE.SphereGeometry(0.011, 48, 32), new THREE.MeshPhysicalMaterial({ color: 0x45474c, roughness: 0.7, sheen: 0.6, sheenColor: new THREE.Color(0x7a7f88) })); ball.position.set(0, 0.011, 0.008); ball.castShadow = true; ballG.add(ball);
const rollers = [0, 1].map((k) => { const g = new THREE.Group(); ballG.add(g);
  const sh = new THREE.Mesh(new THREE.CylinderGeometry(0.0018, 0.0018, 0.03, 20), new THREE.MeshPhysicalMaterial({ color: 0xece6d6, roughness: 0.35 })); sh.castShadow = true;
  if (k === 0) { g.position.set(-0.0128, 0.012, 0.008); sh.rotation.x = Math.PI / 2; } else { g.position.set(0, 0.012, -0.0048); sh.rotation.z = Math.PI / 2; }
  g.add(sh); const lint = new THREE.Mesh(new THREE.TorusGeometry(0.0021, 0.0008, 8, 24), new THREE.MeshStandardMaterial({ color: 0x6a6052, roughness: 1 })); if (k === 0) lint.rotation.set(0, 0, 0); else lint.rotation.y = Math.PI / 2; g.add(lint); g.userData.lint = lint;
  const sh2 = new THREE.Shape(); sh2.absarc(0, 0, 0.0065, 0, TAU, false); for (let i = 0; i < 16; i++) { const a0 = (i / 16) * TAU, a1 = a0 + TAU / 32, p = new THREE.Path(); p.moveTo(Math.cos(a0) * 0.0042, Math.sin(a0) * 0.0042); p.absarc(0, 0, 0.0058, a0, a1, false); p.lineTo(Math.cos(a1) * 0.0042, Math.sin(a1) * 0.0042); p.absarc(0, 0, 0.0042, a1, a0, true); sh2.holes.push(p); }
  const dg = new THREE.ExtrudeGeometry(sh2, { depth: 0.0006, bevelEnabled: false, curveSegments: 4 }); const disc = new THREE.Mesh(dg, M.sw);
  if (k === 0) { disc.position.z = -0.014; } else { disc.rotation.y = Math.PI / 2; disc.position.x = 0.014; } g.add(disc);
  return g; });
const dust = Array.from({ length: 60 }, (_, i) => { const d = new THREE.Mesh(new THREE.SphereGeometry(0.0003 + 0.0004 * hsh(i, 3), 6, 4), new THREE.MeshStandardMaterial({ color: 0x7a7064, roughness: 1 }));
  d.position.set((hsh(i, 2) - 0.5) * 0.045, 0.0045 + hsh(i, 4) * 0.002, (hsh(i, 5) - 0.5) * 0.08); ballG.add(d); return d; });
ballG.add(tube([V(0, 0.01, -0.058), V(0, 0.006, -0.09), V(0.03, 0.002, -0.2)], 0.0017, M.cable, 40, 8));

// ---------------------------------------------------------------- HUD
const C = { ink: "#f2f4f7", dim: "#9aa4ae", red: "#ff5a3c", blue: "#5ab0ff", green: "#3dff8c", amber: "#ffb347" };
const box = (inner, w = 940) => `<div style="width:1080px;display:flex;justify-content:center"><div style="width:${w}px;padding:26px 34px;border-radius:26px;background:rgba(8,10,14,.8);border:1.5px solid rgba(255,255,255,.16)">${inner}</div></div>`;
const pill = (txt, col = C.dim) => `<div style="width:1080px;text-align:center"><span style="display:inline-block;padding:12px 24px;border-radius:999px;background:rgba(8,10,14,.72);border:1.5px solid rgba(255,255,255,.18);font:700 24px M;letter-spacing:.16em;color:${col}">${txt}</span></div>`;
const lab = (t, c = C.dim) => `<div style="font:600 24px M;letter-spacing:.14em;color:${c}">${t}</div>`;
hudEl("photos", box(`<div style="display:flex;justify-content:space-between;align-items:center">${lab("PHOTOS OF YOUR DESK")}<div id="phN" style="font:800 64px M;color:${C.ink}">0</div></div>`), { left: "0px", top: "1440px" });
hudEl("scale", pill('<b id="scaleT"></b>', C.blue), { left: "0px", top: "1780px" });
hudEl("px", box(`<div style="display:flex;justify-content:space-between;align-items:center">${lab("30 × 30 PIXELS")}<div style="text-align:right">${lab("FRAMES")}<div id="fN" style="font:800 56px M;color:${C.ink}">0</div></div></div>`), { left: "0px", top: "1440px" });
hudEl("shift", box(`<div style="display:flex;justify-content:space-between;align-items:center"><div>${lab("FRAME N vs N+1 · BEST MATCH")}<div id="sV" style="font:800 56px M;color:${C.green}">Δx 0 · Δy 0</div></div><div style="text-align:right">${lab("PIXELS")}</div></div>`), { left: "0px", top: "1440px" });
hudEl("counts", box(`<div style="display:flex;justify-content:space-between">${["X", "Y"].map((a) => `<div>${lab("COUNTS " + a)}<div id="c${a}" style="font:800 56px M;color:${C.ink}">0</div></div>`).join("")}</div>`), { left: "0px", top: "1440px" });
hudEl("lost", pill("NO TEXTURE · NO TRACKING", C.red), { left: "0px", top: "1780px" });
hudEl("circ", box(`<div style="display:flex;justify-content:space-between;align-items:center">${lab("CIRCUIT")}<div id="cS" style="font:800 56px M;color:${C.dim}">OPEN</div></div>`), { left: "0px", top: "1440px" });
hudEl("quad", box(`<div style="display:flex;justify-content:space-between">${lab("SENSOR A · SENSOR B")}<div id="qD" style="font:700 26px M;color:${C.green}"></div></div><svg id="qSvg" width="872" height="170" style="margin-top:10px"></svg>`), { left: "0px", top: "1420px" });
hudEl("pkt", box(`${lab("ONE REPORT")}<div style="display:flex;gap:12px;margin-top:14px">${["BTN", "X", "Y", "WHEEL"].map((k) => `<div style="flex:1;text-align:center;padding:12px 0;border-radius:14px;background:#1b1f26"><div style="font:600 20px M;color:${C.dim}">${k}</div><div id="p${k}" style="font:800 40px M;color:${C.ink}">0</div></div>`).join("")}</div><div id="pR" style="margin-top:14px;text-align:center;font:800 40px M;color:${C.amber}"></div>`), { left: "0px", top: "1400px" });
hudEl("slowS", pill("SLOWED DOWN"), { left: "0px", top: "1780px" });
H.callouts({ led: ["Red LED", C.red], pipe: ["Light pipe", C.red, "aims it low"], lens: ["Lens", C.blue], chip: ["Image sensor", C.green, "a tiny camera"], mcu: ["Processor", C.green],
  sw: ["Microswitch", C.amber], leaf: ["Bent metal strip", C.amber], disc: ["Slotted disc", C.amber], encs: ["Two light sensors", C.green], ball: ["Rubber ball", C.ink], roll: ["Rollers", C.amber, "turn slotted wheels"], lint: ["Dust", C.red],
  noparts: ["No moving parts", C.green, "LED · lens · sensor"], realF: ["Real fibres", C.ink, "what the lens shows · 1.5 mm"], track: ["Same fibre", C.amber, "slides left as the mouse moves right"], chipV: ["What the chip records", C.green, "30 × 30 pixels"], fibre: ["Single fibres", C.ink, "~0.02 mm"] });
const setScale = (txt) => { const s = H.$("scaleT"); if (s.textContent !== txt) s.textContent = txt; };

// ---------------------------------------------------------------- one camera track for the whole film (log-distance: the
// camera can travel from a desk view down to fibres without a cut). Keys: [time, position, target, fov]; positions are
// given as offsets from a target so zooms are smooth in log(distance).
const W2 = (p) => MOUSE.localToWorld(p.clone());   // mouse-local → world (the mouse's pose this frame)
function camAt(t, keys) {
  let i = 0; while (i < keys.length - 2 && t > keys[i + 1][0]) i++;
  const [ta, pa, ga, fa, ca] = keys[i], [tb, pb, gb, fb] = keys[i + 1];
  const A = { p: typeof pa === "function" ? pa() : pa, g: typeof ga === "function" ? ga() : ga }, B = { p: typeof pb === "function" ? pb() : pb, g: typeof gb === "function" ? gb() : gb };
  const k = t <= ta ? 0 : t >= tb ? 1 : (ca === "lin" ? prog(t, ta, tb) : ease(prog(t, ta, tb)));
  const oa = A.p.clone().sub(A.g), ob = B.p.clone().sub(B.g), da = oa.length(), db = ob.length();
  const d = Math.exp(lerp(Math.log(da), Math.log(db), k));
  const dir = oa.clone().normalize().lerp(ob.clone().normalize(), k).normalize();
  // the target eases in log-space too: near the small end the target moves as fast as the distance shrinks
  const kg = da === db ? k : clamp((Math.log(da) - Math.log(d)) / (Math.log(da) - Math.log(db)));
  const g = A.g.clone().lerp(B.g, da === db ? k : kg);
  const p = g.clone().addScaledVector(dir, d);
  p.x += Math.sin(t * 0.7) * d * 0.012; p.y += Math.sin(t * 0.53 + 1) * d * 0.009;    // a breath of hand-held drift, scaled to the shot
  look(p, g, lerp(fa, fb, k)); H.cam.near = Math.max(0.000005, d * 0.02); H.cam.far = Math.max(60, d * 500); H.cam.updateProjectionMatrix();
  return d;
}

// ---------------------------------------------------------------- the mouse's motion: the hand glides it; still while we look inside
const glide = (t) => V(0.03 * Math.sin(0.8 * t) + 0.012 * Math.sin(2.1 * t + 1), 0, 0.016 * Math.sin(1.1 * t + 0.6) + 0.006 * Math.sin(2.7 * t));
const T = { flip: W("under", "flip"), red: W("under", "red"), led: W("under", "led"), low: W("under", "low"), shadow: W("under", "shadow") };
function moveW(t) {   // 1 = gliding, 0 = held still
  const on = (a, b, f = 0.6) => smooth(prog(t, a - f, a)) * (1 - smooth(prog(t, b, b + f)));
  return Math.max(on(0, at("under") - 0.1), on(at("cursor") + 0.3, at("click") + 0.6), on(at("report"), at("ball") + 0.3), on(at("end") + 0.5, 999));
}
const GL_K = (t) => smooth(prog(t, W("glass", "lost") - 0.4, W("glass", "lost") + 0.7)) * (1 - smooth(prog(t, at("click") + 0.1, at("click") + 1.0)));
function mousePose(t) {
  const w = moveW(t), g = glide(t).multiplyScalar(w);
  const onGlass = GL_K(t), gp = V(GLASS.x - MREST.x, GLASS.top - PAD.top, GLASS.z - MREST.z);
  MOUSE.position.copy(MREST).add(g.lerp(g.clone().add(gp), onGlass)); MOUSE.rotation.set(0, 0.06 * Math.sin(0.6 * t) * w, 0);
  // flip it over: lift, roll onto its side (underside toward the camera, −x), hold, put it back down
  const up = smooth(prog(t, T.flip, T.flip + 0.8)) * (1 - smooth(prog(t, T.led + 0.6, T.led + 1.5)));
  const th = up * 1.15; MOUSE.rotation.x = th; MOUSE.position.y += 0.06 * Math.sin(th) + 0.045 * up;   // lifted clear of the pad so the gripping hand stays above it MOUSE.position.z += 0.06 * (1 - Math.cos(th));   // nose tipped up about its back edge
  return { w, up, onGlass };
}

// ---------------------------------------------------------------- shots
const K = [];   // the camera track (built once the words are known)
const m = (x, y, z) => () => W2(V(x, y, z));
const RST = (x, y, z) => MREST.clone().add(V(x, y, z));
const SP = (x, y, z) => SPOT.clone().add(V(x, y, z));
const WIDE = [V(0.62, 0.27, 0.14), V(0.04, 0.12, -0.12), 46];
const T_CAM = W("lens", "camera"), T_DIE = at("camera") + 0.2;
K.push(
  [0, V(0.5, 0.48, -0.3), V(0.0, 0.14, 0.15), 50],
  [end("hook") + 0.2, RST(0.12, 0.13, -0.15), RST(0.0, 0.03, 0.02), 42],
  [T.flip - 0.2, RST(-0.08, 0.1, -0.2), RST(0.0, 0.03, 0.0), 40],
  [T.flip + 0.9, RST(-0.05, 0.093, -0.17), RST(0.0, 0.088, 0.03), 38],
  [T.led + 1.4, RST(-0.06, 0.093, -0.16), RST(0.0, 0.078, 0.03), 38],
  // the unbroken dive: desk → under the mouse → the lit patch → single fibres
  [T.led + 1.6, RST(-0.08, 0.05, -0.1), RST(0.0, 0.01, 0.004), 38],
  [T.shadow + 0.2, SP(-0.0013, 0.0008, 0.0003), SP(0.0, 0.00012, 0.0), 40],
  [at("lens") + 0.2, SP(-0.0011, 0.0006, 0.0003), SP(0.0, 0.0001, 0.0001), 40],
  // back out to the section of the optics, then into the sensor die
  [W("lens", "lens") + 0.3, SP(-0.085, 0.014, -0.006), SP(0.0, 0.0052, -0.0065), 30],
  [T_CAM + 0.6, SP(-0.07, 0.012, -0.003), SP(0.0, 0.0052, -0.003), 30],
  [W("camera", "pixels"), SP(-0.0004, 0.0021, 0.0019), SP(0, 0.0055, 0.0), 40],
  [end("camera") + 0.1, SP(-0.0004, 0.0019, 0.0022), SP(0, 0.0055, 0.0), 40],
  // out of the mouse to the frames (data view): the real fibres, then the chip's pixels above them
  [at("trace") + 1.4, SP(-0.11, 0.06, 0.1), SP(-0.055, 0.03, 0.0), 40],
  [W("trace", "chip") - 0.2, SP(-0.105, 0.058, 0.095), SP(-0.055, 0.03, 0.0), 40],
  [end("trace") + 0.1, SP(-0.12, 0.075, 0.11), SP(-0.055, 0.045, 0.0), 40],
  // the processor that compares them, then back to the frames
  [W("compare", "processor") + 0.3, SP(-0.15, 0.085, 0.14), SP(-0.035, 0.035, -0.005), 40],
  [W("compare", "picture") + 0.4, SP(-0.11, 0.06, 0.1), SP(-0.055, 0.03, 0.0), 40],
  [at("cursor") - 0.2, SP(-0.1, 0.05, 0.09), SP(-0.055, 0.03, 0.0), 40],
  [at("cursor") + 1.6, ...WIDE],
  [at("glass") + 0.4, V(0.66, 0.24, 0.06), V(0.22, 0.08, -0.05), 44],
  [W("glass", "nothing"), V(0.62, 0.2, 0.08), V(0.27, 0.05, 0.0), 42],
  [at("click") + 0.3, V(0.6, 0.19, 0.08), V(0.26, 0.05, -0.01), 42],
  [at("click") + 1.2, RST(-0.1, 0.12, 0.2), RST(-0.01, 0.03, -0.03), 38],
  // into the left button: finger → x-ray → the switch, cut in half
  [W("click", "switch") + 0.2, m(-0.062, 0.024, -0.024), m(-0.0145, 0.0135, -0.041), 34],
  [W("click", "bent"), m(-0.052, 0.02, -0.032), m(-0.0145, 0.0135, -0.041), 34],
  [at("wheel") + 0.3, m(-0.05, 0.02, -0.034), m(-0.0145, 0.0135, -0.041), 34],
  // slide over to the wheel and its encoder
  [W("wheel", "slotted"), m(-0.07, 0.04, -0.012), m(-0.005, 0.016, -0.0335), 34],
  [W("wheel", "first"), m(-0.06, 0.032, -0.016), m(-0.006, 0.016, -0.0335), 34],
  [at("report") + 0.2, m(-0.062, 0.034, -0.014), m(-0.006, 0.016, -0.0335), 34],
  // pull back along the cable
  [at("report") + 1.0, m(-0.09, 0.07, 0.0), m(0.0, 0.02, -0.06), 38],
  [W("report", "hundreds"), V(0.5, 0.2, 0.08), V(0.06, 0.06, -0.14), 42],
  [at("ball") - 0.05, V(0.6, 0.26, 0.12), V(0.04, 0.1, -0.12), 46],
  // the old ball mouse (a different object on the same desk: a cut), opened up
  [at("ball"), () => BP.clone().add(V(0.15, 0.13, 0.2)), () => BP.clone().add(V(0, 0.03, 0)), 34, "cut"],
  [W("ball", "camera") - 0.35, () => BP.clone().add(V(0.11, 0.11, 0.15)), () => BP.clone().add(V(0, 0.028, 0.004)), 32],
  // back to the modern mouse, exploded: nothing moves in the sensor
  [W("ball", "camera") - 0.3, RST(-0.2, 0.16, 0.2), RST(0.0, 0.035, 0.0), 36, "cut"],
  [at("end") + 0.6, RST(-0.17, 0.14, 0.18), RST(0.0, 0.035, 0.0), 36],
  [window.DURATION, V(0.56, 0.52, -0.36), V(0.0, 0.13, 0.15), 50],
);
// a "cut" key starts a new shot: the track jumps instead of interpolating across it
function camera(t) { let i0 = 0; for (let i = 0; i < K.length; i++) if (K[i][4] === "cut" && t >= K[i][0]) i0 = i;
  let i1 = K.length; for (let i = i0 + 1; i < K.length; i++) if (K[i][4] === "cut") { i1 = i; break; }
  const ks = K.slice(i0, i1); if (ks.length === 1) ks.push(ks[0]); return camAt(t, ks); }

// sound cues for sfx.py (dump_cues.cjs), from the same timings as the picture
const CLICKS = () => [W("click", "snaps"), W("click", "closes"), W("click", "snap"), W("click", "click", 0)];
const SLOTS = 18, encPhi = (t) => { const a = W("wheel", "wheel") + 0.2, td = W("wheel", "which"); return t < a ? 0 : t < td ? (t - a) * 75 : (td - a) * 75 - (t - td) * 75; };
const slotOpen = (phi, s) => { const a = s * 5; const u = (((phi + a) % (360 / SLOTS)) + 360 / SLOTS) % (360 / SLOTS); return u < 360 / SLOTS / 2; };
window.SFX_CUES = () => { const c = [], add = (k, t, x = {}) => c.push({ k, t: +t.toFixed(4), ...x });
  const tp = W("hook", "photos") - 0.4; for (let t = tp; t < end("hook") + 0.2; t += 1 / 14) add("shutter", t);
  add("flip", T.flip); add("ledon", T.red - 0.3); add("whoosh", T.led + 1.6, { dur: T.shadow - T.led - 1.2 });
  for (const tk of CLICKS()) { add("down", tk - 0.04); add("up", tk + 0.42); }
  { let prev = null; for (let t = at("wheel"); t < end("wheel") + 0.3; t += 0.001) { const st = slotOpen(encPhi(t), -1); if (prev !== null && st !== prev) add("tick", t); prev = st; } }
  for (let t = W("report", "packed") - 0.2; t < end("report") + 0.2; t += 1 / 9) add("blip", t);
  add("roll", at("ball"), { until: W("ball", "camera") - 0.3 }); add("lost", W("glass", "nothing") - 0.15); add("glide", at("glass") + 0.2, { dur: 1.4 });
  return c.sort((x, y) => x.t - y.t); };

H.frame("", async (t) => { await shot(t); if (window.DBG) for (const c of window.DBG) (0, eval)(c); });
const KEYS = H.LINES.lines.map((l) => l.key); const keyAt = (t) => { let k = KEYS[0]; for (const kk of KEYS) if (t >= at(kk) - 0.001) k = kk; return k; };
let imgT = -1;
async function shot(t) {
  const key = keyAt(t);
  const st = mousePose(t); MOUSE.updateMatrixWorld(true); camera(t);
  // ---- the hand: on the mouse all film long; index presses the button / rolls the wheel
  seat(P, SEAT.x, SEAT.z);
  let press = 0; for (const tk of CLICKS()) { const u = t - tk; if (u > -0.18 && u < 0.6) press = Math.max(press, u < 0 ? 1 + u / 0.18 : u < 0.38 ? 1 : 1 - (u - 0.38) / 0.22); }
  const onWheel = smooth(prog(t, W("wheel", "wheel") - 0.6, W("wheel", "wheel"))) * (1 - smooth(prog(t, end("wheel"), end("wheel") + 0.6)));
  const phi = encPhi(t);
  handOnMouse(P, MOUSE, { press: clamp(press), wheel: onWheel, roll: phi * 0.05, floorY: DESK.position.y + PAD.top + (GLASS.top - PAD.top) * st.onGlass });
  // switch + wheel mechanics
  const sw = MP.sw[0].userData, pr = clamp(press), snapped = pr > 0.8 ? 1 : 0;
  sw.pl.position.y = 0.0064 - 0.0006 * pr; sw.post.position.y = sw.post0 - 0.0006 * pr; if (sw._k !== snapped) { sw.setLeaf(snapped); sw._k = snapped; }
  MP.sw[1].userData.pl.position.y = 0.0064;
  MP.wheel.rotation.x = (phi * Math.PI) / 180;
  const A_ = slotOpen(phi, -1), B_ = slotOpen(phi, 1), wk = onWheel;
  MP.encBeam[0].material.opacity = A_ ? 0.9 * wk : 0; MP.encBeam[1].material.opacity = B_ ? 0.9 * wk : 0;
  MP.encS[0].material = A_ && wk > 0.5 ? MD.beam : M.chip; MP.encS[1].material = B_ && wk > 0.5 ? MD.beam : M.chip; MP.encLed.material = wk > 0.2 ? M.ledOn : M.ledOff;
  // ---- the LED: always on (dimmer from far away), its beam lights the patch at a grazing angle
  MP.led.material = M.ledOn; M.pipe.emissiveIntensity = 1.2;
  MOUSE.updateMatrixWorld(true);
  const exitW = W2(V(0, 0.0024, -0.0032)), spotW = W2(V(0, 0, 0.004));
  ledSpot.position.copy(exitW); ledSpot.target.position.copy(spotW); ledSpot.target.updateMatrixWorld(); ledGlow.position.copy(W2(V(0, 0.002, 0)));
  const inside = smooth(prog(t, T.led + 1.6, T.led + 2.6)) * (1 - smooth(prog(t, at("lens"), W("lens", "lens"))));
  const sec = smooth(prog(t, at("lens") + 0.2, W("lens", "lens"))) * (1 - smooth(prog(t, at("cursor"), at("cursor") + 1)));
  ledSpot.intensity = 0.25 + 2.5 * inside + 0.3 * sec; ledGlow.intensity = 0.015;
  secFill.intensity = 0.05 * sec; secFill.position.copy(SP(-0.06, 0.04, 0.02));
  // ---- x-ray / section / exploded (defaults: solid, whole)
  CLIP.constant = 10; SWC.constant = 10; MP.explode(0); MOUSE.visible = true; FIB.visible = H.cam.position.distanceTo(SPOT) < 0.02; P.root.visible = true;
  let gShell = 0, goneShell = 0, gPcb = 0, gonePcb = 0, gBase = 0, goneBase = 0, gHand = 0, goneHand = 0, goneLens = 0;
  rays.children.forEach((r) => (r.material.opacity = 0)); SH1.visible = SH2.visible = false; ARROW.material.opacity = 0; RING.visible = false; CONN.visible = false; PKT.forEach((p) => (p.visible = false)); clickTrace.material.opacity = 0;
  for (const id of ["photos", "px", "shift", "counts", "lost", "circ", "quad", "pkt", "slowS", "scale"]) hudShow(id, 0);
  let cur = glide(t).multiplyScalar(moveW(t)); const frozen = st.onGlass > 0.5;
  if (!frozen) drawScreen(SCR.w / 2 + cur.x * 6000, SCR.h * 0.42 + cur.z * 6000); else if (!drawScreen._f) { drawScreen(SCR.w / 2 + cur.x * 6000, SCR.h * 0.42 + cur.z * 6000, true); }
  drawScreen._f = frozen;

  if (key === "hook") {
    const tp = W("hook", "photos") - 0.4;
    if (t > tp) H.$("phN").textContent = Math.floor((t - tp) * 6400).toLocaleString("en-US");
    hudShow("photos", win(t, tp, end("hook") + 0.2, 0.3, 0.3));
    title(t, at("hook") + 0.2, W("hook", "every") - 0.2, "A MOUSE, OPENED UP", "THE<br>TINY CAMERA", 150);
  }
  if (key === "under") {
    const dive = smooth(prog(t, T.led + 1.6, T.shadow - 1.4));
    gHand = clamp(dive * 2); goneHand = smooth(prog(t, T.led + 2.2, T.led + 3.0));
    gShell = clamp(dive * 2.5); goneShell = smooth(prog(t, T.led + 2.6, T.shadow - 1.6)); gPcb = gShell; gonePcb = goneShell; gBase = gShell; goneBase = smooth(prog(t, T.shadow - 2.4, T.shadow - 1.4)); goneLens = goneBase;
    callout("led", t, T.red + 0.2, T.led + 1.2, W2(V(0, 0.0024, -0.003)), 760, 520);
    const sc = t < T.led + 1.6 ? "" : t < T.shadow - 2 ? "ZOOMING IN" : t < T.shadow - 0.8 ? "1 MM" : "0.1 MM · REAL FIBRES";
    setScale(sc); hudShow("scale", sc ? 1 : 0);
    callout("fibre", t, T.shadow - 0.2, end("under") + 0.2, SP(0.00005, 0.00018, -0.0002), 760, 640);
  }
  if (key === "lens") {
    const out = smooth(prog(t, at("lens"), W("lens", "lens") + 0.3));
    goneHand = 1; gHand = 1; goneShell = 0; gShell = 0; gPcb = 0; gBase = 0; goneBase = 1 - out; gonePcb = 1 - out; goneShell = 1 - out; goneLens = 1 - out;
    if (out > 0.02) { CLIP.constant = -W2(V(0, 0, 0)).x; }
    rays.children.forEach((r, i) => (r.material.opacity = 0.9 * smooth(prog(t, W("lens", "lens") - 0.3 + i * 0.9, W("lens", "lens") + 0.3 + i * 0.9))));
    callout("led", t, W("lens", "lens") - 0.3, W("lens", "patch"), W2(V(0, 0.0094, -0.0135)), 300, 480);
    callout("pipe", t, W("lens", "lens") - 0.1, W("lens", "patch"), W2(V(0, 0.005, -0.007)), 300, 880);
    callout("lens", t, W("lens", "lens"), end("lens") + 0.2, W2(V(0, 0.0036, 0.004)), 780, 900);
    callout("chip", t, W("lens", "camera") - 0.2, end("lens") + 0.2, W2(V(0, 0.007, 0.004)), 780, 420);
    setScale(t < W("lens", "millimetre") - 0.3 ? "" : "PATCH ≈ 1 MM WIDE"); hudShow("scale", win(t, W("lens", "millimetre") - 0.3, end("lens"), 0.3, 0.3));
  }
  if (key === "camera" || key === "trace" || key === "compare") {
    goneHand = 1; gHand = 1; CLIP.constant = -W2(V(0, 0, 0)).x; goneLens = smooth(prog(t, at("camera") - 0.2, at("camera") + 0.6));
    if (key === "trace") goneLens = 1 - smooth(prog(t, at("trace") + 0.4, at("trace") + 1.4));
    if (key === "compare") goneLens = 0;
    // the die shows what it sees: the real weave under the spot, drifting as the hand moves it (slowed 50×)
    const PXL = 0.0015 / 30, SLIDE = 8 * PXL;   // "trace": the hand slides the mouse 8 pixels (0.4 mm) to the right
    const slide = key === "camera" ? 0 : key === "compare" ? SLIDE : SLIDE * smooth(prog(t, W("trace", "move") - 0.1, W("trace", "follow") + 0.3));
    const drift = (t - at("camera")) * 0.00004, sx = drift + slide, sz = 0.0;   // the mouse drifts to the right (+x)
    if (Math.abs(t - imgT) > 1e-6) { imgT = t; const im = frameImage(sx, sz); const inst = MP.pix; for (let i = 0; i < im.length; i++) inst.setColorAt(i, tmpC.setRGB(im[i] * 0.75, im[i] * 0.3, im[i] * 0.26)); inst.instanceColor.needsUpdate = true;
      if (key === "trace") { fibrePhoto(SH2, sx, sz); paintRGB(SH1.userData.inst, SH2.userData.px); }
      if (key === "compare") { const px = 0.0015 / 30, before = frameImage(sx - 2 * px, sz); paint(SH1.userData.inst, before, [0.4, 0.8, 1]); paint(SH2.userData.inst, im, [1, 0.35, 0.3]);
        fibrePhoto(SH1, sx - 2 * px, sz); fibrePhoto(SH2, sx, sz); paintRGB(SH1.userData.inst, SH1.userData.px, [0.45, 0.85, 1.25]); paintRGB(SH2.userData.inst, SH2.userData.px); } }
    if (key === "camera") { H.$("fN").textContent = Math.floor((t - at("camera")) * 6400).toLocaleString("en-US"); hudShow("px", win(t, W("camera", "30") - 0.5, end("camera") + 0.3, 0.3, 0.3)); setScale("SENSOR: 1.5 MM ACROSS"); hudShow("scale", win(t, at("camera") + 0.6, W("camera", "30") - 0.5, 0.3, 0.3)); }
    if (key === "compare") {
      // the two latest frames rise out of the chip as sheets (frame N above, N+1 below), slide together until they match
      const a = W("compare", "picture") - 0.3, tl = W("compare", "pattern"), ts = W("compare", "shifted");
      const up = 1, sep = 1 - ease(prog(t, tl - 0.4, tl + 0.8));
      const base0 = SP(-0.055, 0.03, 0.0);
      const shiftK = smooth(prog(t, ts - 0.2, ts + 0.6));
      SH1.visible = SH2.visible = up > 0.01;
      SH2.position.copy(base0); SH2.rotation.set(Math.PI / 2 - 0.3, 0, 0);
      SH1.position.copy(base0).add(V(0, 0.034 * sep + 0.0006, 0.0)); SH1.rotation.copy(SH2.rotation);
      SH1.position.x -= 0.002 * shiftK * (sep < 0.05 ? 1 : 0);   // frame N slides 2 px left onto N+1: the image moved left = the mouse moved right
      // first the real fibres (cells faint), then the 30 pixels the chip makes of them
      const cellK = 0.15 + 0.75 * smooth(prog(t, tl - 0.6, tl + 0.4)); SH2.userData.inst.material.opacity = cellK; SH1.userData.inst.material.opacity = sep < 0.05 ? cellK * 0.35 : cellK;
      SH1.userData.ph.material.opacity = (sep < 0.05 ? 0.3 : 1) * smooth(prog(t, at("compare"), a)); SH2.userData.ph.material.opacity = 1;
      const wayK = win(t, W("compare", "way") - 0.5, end("compare") + 0.3, 0.35, 0.3); ARROW.position.set(0, 0.0012, 0); ARROW.material.opacity = 0.95 * wayK; ARROW.scale.setScalar(0.6 + 0.4 * wayK);
      for (const s of [SH1, SH2]) s.scale.setScalar(Math.max(0.01, up));
      H.$("sV").textContent = `Δx +${Math.round(2 * shiftK * (sep < 0.05 ? 1 : 0))} · Δy 0` + (wayK > 0.3 ? "  → RIGHT" : ""); hudShow("shift", win(t, ts - 0.4, end("compare") + 0.3, 0.3, 0.3));
      SH1.userData.fr.material.color.set(shiftK > 0.95 && sep < 0.05 ? 0x3dff8c : 0xffffff);
      callout("mcu", t, W("compare", "processor") - 0.2, W("compare", "picture") - 0.4, W2(V(0.013, 0.0115, -0.013)), 760, 520);
    }
    if (key === "trace") {
      // 1. what the sensor really looks at: the fibres themselves (no pixels yet), on a sheet risen out of the chip
      const tA = at("trace"), tM = W("trace", "move"), tC = W("trace", "chip"), base0 = SP(-0.055, 0.03, 0.0);
      const up = smooth(prog(t, tA - 0.1, tA + 1.0));
      SH2.visible = up > 0.01; SH2.position.copy(base0); SH2.rotation.set(Math.PI / 2 - 0.3, 0, 0); SH2.scale.setScalar(Math.max(0.01, up));
      SH2.userData.inst.material.opacity = 0; SH2.userData.ph.material.opacity = 1; SH2.userData.fr.material.color.set(0xffffff);
      callout("realF", t, tA + 0.8, tM - 0.2, SH2.localToWorld(V(-0.012, 0, -0.012)), 300, 330);
      // 2. the mouse moves right: the same fibres slide left across the view, one crossing ringed so the eye can follow it
      const X0 = Math.round(((tM - at("camera")) * 0.00004 + 0.0004) / PT) * PT + 0.5 * PT, Z0 = 0.5 * PT;   // a thread crossing just right of centre
      RING.visible = SH2.visible; RING.position.set((X0 - sx) * 20, 0.0004, (Z0 - sz) * 20);
      const mvK = win(t, tM - 0.3, tC - 0.2, 0.3, 0.3); RING.material.opacity = 0.95 * mvK;
      ARROW.position.set(0, 0.0012, 0.0185); ARROW.scale.setScalar(0.55); ARROW.material.opacity = 0.9 * mvK;
      callout("track", t, tM + 0.2, tC - 0.2, SH2.localToWorld(RING.position.clone()), 800, 1180);
      // 3. the chip's version: the same view as 30 × 30 pixels, lifted above the real fibres and tied to them
      const pk = smooth(prog(t, tC - 0.4, tC + 0.8));
      SH1.visible = pk > 0.01; SH1.rotation.copy(SH2.rotation); SH1.position.copy(base0).add(V(0, 0.034 * pk + 0.0006, 0)); SH1.scale.setScalar(Math.max(0.01, pk));
      SH1.userData.inst.material.opacity = 1; SH1.userData.ph.material.opacity = 0; SH1.userData.fr.material.color.set(0x3dff8c);
      const cp = CONN.geometry.attributes.position; let q = 0;
      for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { for (const S of [SH2, SH1]) { const w = S.localToWorld(V(x * 0.015, 0, z * 0.015)); cp.setXYZ(q++, w.x, w.y, w.z); } }
      cp.needsUpdate = true; CONN.visible = pk > 0.01; CONN.material.opacity = 0.6 * pk;
      callout("chipV", t, tC + 0.5, end("trace") + 0.2, SH1.localToWorld(V(0.012, 0, -0.012)), 800, 260);
    }
  }
  if (key === "cursor") {
    const a = at("cursor"); goneHand = 1 - smooth(prog(t, a + 0.2, a + 1.2)); gHand = goneHand; CLIP.constant = t < a + 1.0 ? -W2(V(0, 0, 0)).x : 10;
    const c0 = glide(t).multiplyScalar(moveW(t));
    H.$("cX").textContent = Math.round(c0.x / 0.0254 * 400).toString(); H.$("cY").textContent = Math.round(c0.z / 0.0254 * 400).toString();
    hudShow("counts", win(t, W("cursor", "counts") - 0.3, end("cursor") + 0.3, 0.3, 0.3));
  }
  if (key === "glass" || key === "cursor") {
    if (key === "glass") hudShow("lost", win(t, W("glass", "nothing") - 0.2, end("glass") + 0.3, 0.3, 0.3));
    // what the sensor sees right now, floating above the mouse: the weave on the pad, flat grey on glass
    const k = key === "cursor" ? smooth(prog(t, W("cursor", "computer"), W("cursor", "computer") + 0.6)) : 1 - smooth(prog(t, end("glass"), end("glass") + 0.4));
    if (k > 0.01) { SH2.visible = true; SH2.scale.setScalar(k * 1.6); SH2.position.copy(W2(V(0, 0.075, 0))); SH2.lookAt(H.cam.position); SH2.rotateX(Math.PI / 2);
      const g = glide(t).multiplyScalar(moveW(t)); paint(SH2.userData.inst, frameImage(g.x * 0.02, g.z * 0.02, st.onGlass > 0.5), [1, 0.4, 0.34]); SH2.userData.inst.material.opacity = 0.8;
      SH2.userData.ph.material.map = SH2.userData.photo.tex; SH2.userData.ph.material.color.setScalar(1); paintPhoto(SH2, g.x * 0.02, g.z * 0.02, [1.15, 0.62, 0.52], 0.0015, st.onGlass > 0.5); SH2.userData.ph.material.opacity = 1; SH2.userData.fr.material.color.set(st.onGlass > 0.5 ? 0xff5a3c : 0xffffff); }
  }
  if (key === "click") {
    const z = smooth(prog(t, at("click") + 1.2, W("click", "switch") - 0.2));
    gShell = z; gHand = z; goneHand = smooth(prog(t, W("click", "switch") - 0.4, W("click", "bent") - 0.2)) * 0.85; gPcb = 0;
    SWC.constant = z > 0.5 ? -W2(MP.sw[0].position).x : 10;
    clickTrace.material.opacity = snapped * 0.95;
    H.$("cS").textContent = snapped ? "CLOSED" : "OPEN"; H.$("cS").style.color = snapped ? C.green : C.dim; hudShow("circ", win(t, W("click", "closes") - 0.5, end("click") + 0.3, 0.3, 0.3));
    callout("sw", t, W("click", "switch") - 0.2, W("click", "bent") - 0.1, W2(MP.sw[0].position.clone().add(V(0, 0.0066, 0.004))), 760, 520);
    callout("leaf", t, W("click", "bent") - 0.1, end("click") + 0.2, W2(MP.sw[0].position.clone().add(V(0, 0.0026, 0.0))), 300, 960);
    setScale("SWITCH: 13 MM LONG"); hudShow("scale", win(t, W("click", "switch"), W("click", "bent"), 0.3, 0.3));
  }
  if (key === "wheel") {
    gShell = 1; gHand = 1; goneHand = 0.85; SWC.constant = t < at("wheel") + 0.4 ? -W2(MP.sw[0].position).x : 10;
    callout("disc", t, W("wheel", "slotted") - 0.2, W("wheel", "sensors") - 0.2, W2(V(-0.0075, MP.wheel.position.y + 0.006, -0.0335)), 300, 520);
    callout("encs", t, W("wheel", "sensors") - 0.2, end("wheel"), W2(V(-0.0053, MP.wheel.position.y + 0.0067, -0.0335)), 780, 520);
    const svgW = 872, n = 120; let pa = "", pb = ""; for (let i = 0; i < n; i++) { const ph = encPhi(t - (n - i) * 0.01);
      const ya = slotOpen(ph, -1) ? 20 : 70, yb = slotOpen(ph, 1) ? 100 : 150; const x = (i / n) * svgW; pa += `${i ? "L" : "M"}${x.toFixed(1)},${ya}`; pb += `${i ? "L" : "M"}${x.toFixed(1)},${yb}`; }
    H.$("qSvg").innerHTML = `<path d="${pa}" fill="none" stroke="${C.red}" stroke-width="5"/><path d="${pb}" fill="none" stroke="${C.blue}" stroke-width="5"/>`;
    H.$("qD").textContent = t < W("wheel", "which") ? "A DARK FIRST → SCROLL DOWN" : "B DARK FIRST → SCROLL UP"; hudShow("quad", win(t, W("wheel", "two") - 0.3, end("wheel") + 0.3, 0.3, 0.3));
  }
  if (key === "report") {
    const a = at("report"), out = smooth(prog(t, a, a + 1.2)); gShell = 1 - out; gHand = 1 - out; goneHand = 0.85 * (1 - out);
    const curve = MP.cableCurve; PKT.forEach((p, i) => { const u = ((t - a) * 0.9 + i / PKT.length) % 1; p.visible = t > W("report", "packed") - 0.3; p.position.copy(curve.getPointAt(u)); p.lookAt(MOUSE.localToWorld(curve.getPointAt(Math.min(1, u + 0.01)))); p.rotateX(Math.PI / 2); });
    pktM.opacity = smooth(prog(t, W("report", "packed") - 0.3, W("report", "packed") + 0.2));
    const d = glide(t).sub(glide(t - 0.008)); H.$("pBTN").textContent = "0"; H.$("pX").textContent = Math.round(d.x / 0.0254 * 400); H.$("pY").textContent = Math.round(d.z / 0.0254 * 400); H.$("pWHEEL").textContent = "0";
    H.$("pR").textContent = t > W("report", "thousand") - 0.2 ? "1,000+ / SECOND" : t > W("report", "hundreds") - 0.2 ? "125–500 / SECOND" : "";
    hudShow("pkt", win(t, W("report", "packed") - 0.3, end("report") + 0.3, 0.3, 0.3));
  }
  if (key === "ball" || key === "end") {
    const tc = W("ball", "camera") - 0.3;
    // ball mouse: the top lifts off; ball turns the rollers; lint on the rollers
    const op = smooth(prog(t, at("ball") + 0.3, at("ball") + 1.4)); BTOP.position.y = 0.045 * op; BTOP.rotation.x = -0.25 * op;
    ball.rotation.x = t * 3; ball.rotation.z = t * 1.3; rollers[0].rotation.z = t * 5; rollers[1].rotation.x = t * 4;
    const lk = smooth(prog(t, W("ball", "clogged") - 0.3, W("ball", "dust") + 0.4)); rollers.forEach((r) => r.userData.lint.scale.setScalar(0.4 + lk * 1.2)); dust.forEach((d, i) => (d.visible = lk > hsh(i, 6) * 0.9));
    if (t < tc) { callout("ball", t, W("ball", "ball") - 0.3, tc, BP.clone().add(V(0, 0.016, 0.008)), 300, 900); callout("roll", t, W("ball", "wheels") - 0.4, tc, BP.clone().add(V(-0.0128, 0.013, 0.0)), 780, 620); callout("lint", t, W("ball", "dust") - 0.3, tc, BP.clone().add(V(0, 0.013, -0.0048)), 760, 900); }
    // the modern one, exploded: shell up, board up — LED, lens and sensor, nothing that moves
    const ex = smooth(prog(t, tc, tc + 1.0)) * (1 - smooth(prog(t, at("end") + 0.4, at("end") + 1.6)));
    MP.explode(ex); goneHand = Math.max(ex > 0.01 ? 1 : 0, 0) * (1 - smooth(prog(t, at("end") + 1.2, at("end") + 2.0))); gHand = goneHand;
    if (t > tc) callout("noparts", t, tc + 0.6, at("end") + 0.3, W2(V(0, 0.0056 + 0.015 * ex, 0.004)), 760, 520);
  }
  // apply the x-ray states
  ghost(SHELL, gShell, goneShell); ghost(xr(PCBM), gPcb, gonePcb); ghost(xr(BASEM), gBase, goneBase); ghost(LENSM, 0, goneLens);
  ghost(HANDM, gHand, goneHand);
}
await H.ready();
