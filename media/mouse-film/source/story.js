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
import { buildMouse, CLIP, M, TEX, yOf, tube, TAU } from "./mouse.js";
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
padBump.wrapS = padBump.wrapT = THREE.RepeatWrapping; padBump.repeat.set(40, 32); padBump.colorSpace = THREE.NoColorSpace;
const pad = new THREE.Mesh(new RoundedBoxGeometry(PAD.w, PAD.top, PAD.d, 3, 0.0012), new THREE.MeshStandardMaterial({ map: padT, bumpMap: padBump, bumpScale: 0.4, roughness: 0.92 }));
pad.position.set(PAD.x, PAD.top / 2, PAD.z); pad.receiveShadow = true; DESK.add(pad);
const glassSlab = new THREE.Mesh(new RoundedBoxGeometry(0.5, 0.008, 0.36, 2, 0.002), new THREE.MeshPhysicalMaterial({ color: 0x9fd8cc, roughness: 0.03, metalness: 0.1, clearcoat: 1, transparent: true, opacity: 0.42 }));
glassSlab.position.set(PAD.x, 0.004, PAD.z); glassSlab.visible = false; DESK.add(glassSlab);

// ---------------------------------------------------------------- the mouse (on the pad); its motion drives the sensor image and the cursor
const wordT = ctex(720, 96, (g, w, h) => wordmark(g, w / 2, h / 2, w * 0.95, "#e8e6da"));
const MOUSE = buildMouse({ wordTex: wordT }); DESK.add(MOUSE); const MP = MOUSE.userData.P;
CLIP.constant = 10;
const MBASE = V(PAD.x, PAD.top, PAD.z - 0.03);
const rays = new THREE.Group(); MOUSE.add(rays); rays.visible = false;   // LED → light pipe → grazing spot → lens → sensor
for (const [pts, col] of [[[V(0, 0.0094, -0.0135), V(0, 0.006, -0.008), V(0, 0.0022, -0.0028), V(0, 0.0002, 0.004)], 0xff3020], [[V(0, 0.0002, 0.004), V(0, 0.0045, 0.004), V(0, 0.0072, 0.004)], 0x80c8ff]])
  rays.add(tube(pts, 0.0005, new THREE.MeshBasicMaterial({ color: new THREE.Color(col).multiplyScalar(2), transparent: true, opacity: 0, toneMapped: false, depthTest: false }), 32, 6));
function mpath(t) {   // mouse position on the pad (m): slow figure moves
  return V(0.045 * Math.sin(0.8 * t) + 0.015 * Math.sin(2.1 * t + 1), 0, 0.018 * Math.sin(1.1 * t + 0.6) + 0.006 * Math.sin(2.7 * t)); }

// ---------------------------------------------------------------- the pad's weave as a height field (m) — what the sensor photographs
const hsh = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
const vnoise = (x, y) => { const i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  return lerp(lerp(hsh(i, j), hsh(i + 1, j), u), lerp(hsh(i, j + 1), hsh(i + 1, j + 1), u), v); };
const PITCH = 0.00022;   // thread pitch 0.22 mm
function weave(x, z) {   // over/under weave + fibre fuzz, height in m (± ~40 µm)
  const a = x / PITCH, b = z / PITCH, ia = Math.floor(a), ib = Math.floor(b), fa = a - ia, fb = b - ib;
  const warp = Math.cos((fa - 0.5) * Math.PI) ** 0.6 * (((ia + ib) & 1) ? 1 : 0.55), weft = Math.cos((fb - 0.5) * Math.PI) ** 0.6 * (((ia + ib) & 1) ? 0.55 : 1);
  return (Math.max(warp, weft) * 0.000035) + (vnoise(x * 9000, z * 9000) - 0.5) * 0.000018 + (vnoise(x * 2600 + 7, z * 2600) - 0.5) * 0.00002; }
// what one pixel sees: grazing light from the nose side (−z): slopes facing it bright, the far side in shadow
function seen(x, z, glass = false) { if (glass) return 0.16 + 0.025 * (hsh(Math.floor(x * 1e5), Math.floor(z * 1e5)) - 0.5);
  const e = 0.000012, s = (weave(x, z - e) - weave(x, z + e)) / (2 * e); return clamp(0.42 - 1.25 * s + 0.6 * (weave(x, z) / 0.00004 - 0.4) * 0.3, 0.03, 1); }
const NPX = 30, FOV = 0.001;   // 30 × 30 pixels over a 1 mm patch
function frameImage(cx, cz, glass = false) { const a = new Float32Array(NPX * NPX); for (let j = 0; j < NPX; j++) for (let i = 0; i < NPX; i++) a[j * NPX + i] = seen(cx + ((i - NPX / 2 + 0.5) / NPX) * FOV, cz + ((j - NPX / 2 + 0.5) / NPX) * FOV, glass); return a; }

// ---------------------------------------------------------------- macro set S: the weave under the LED, 250× (1 mm → 0.25 m), far from the desk
const SP_ = V(20, 0, 0), SK = 250;
const macro = new THREE.Group(); macro.position.copy(SP_); scene.add(macro);
const MW = 0.0016, MN = 260;
const weaveGeo = new THREE.PlaneGeometry(MW * SK, MW * SK, MN, MN); weaveGeo.rotateX(-Math.PI / 2);
const weaveMat = new THREE.MeshStandardMaterial({ color: 0x8f8a86, roughness: 0.9 });
const weaveMesh = new THREE.Mesh(weaveGeo, weaveMat); weaveMesh.castShadow = weaveMesh.receiveShadow = true; macro.add(weaveMesh);
function weaveAt(cx, cz) { const p = weaveGeo.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i) / SK + cx, z = p.getZ(i) / SK + cz; p.setY(i, weave(x, z) * SK * 1.4); } p.needsUpdate = true; weaveGeo.computeVertexNormals(); }
const glassMacro = new THREE.Mesh(new THREE.BoxGeometry(MW * SK, 0.02, MW * SK), new THREE.MeshPhysicalMaterial({ color: 0xbfe0da, roughness: 0.03, metalness: 0, transmission: 0.9, thickness: 0.02, transparent: true, opacity: 0.6 })); glassMacro.position.y = -0.008; glassMacro.visible = false; macro.add(glassMacro);
// the sensor's field of view as a glowing square outline on the weave (1 mm)
const fovSq = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(FOV * SK, 0.0001, FOV * SK)), new THREE.LineBasicMaterial({ color: 0x7fd0ff, transparent: true, opacity: 0, toneMapped: false })); fovSq.position.y = 0.02; macro.add(fovSq);

// ---------------------------------------------------------------- macro set C: the sensor die, 30 × 30 photo-sites (instanced), and a second one for "the frame before"
const CP = V(40, 0, 0); const dieG = new THREE.Group(); dieG.position.copy(CP); scene.add(dieG);
const PXS = 0.012, PXG = 0.0016;
function pixelArray() { const g = new THREE.Group();
  const die = new THREE.Mesh(new RoundedBoxGeometry(NPX * PXS + 0.05, 0.01, NPX * PXS + 0.05, 2, 0.002), new THREE.MeshPhysicalMaterial({ color: 0x2b3550, metalness: 0.8, roughness: 0.25, iridescence: 0.6, iridescenceIOR: 1.6 })); die.position.y = -0.006; g.add(die);
  const inst = new THREE.InstancedMesh(new THREE.BoxGeometry(PXS - PXG, 0.003, PXS - PXG), new THREE.MeshBasicMaterial({ toneMapped: false }), NPX * NPX);
  const m = new THREE.Matrix4(); for (let j = 0; j < NPX; j++) for (let i = 0; i < NPX; i++) { m.makeTranslation((i - NPX / 2 + 0.5) * PXS, 0, (j - NPX / 2 + 0.5) * PXS); inst.setMatrixAt(j * NPX + i, m); inst.setColorAt(j * NPX + i, new THREE.Color(0.2, 0.2, 0.2)); }
  g.add(inst); g.userData.inst = inst;
  // bond pads + wires to the package edge
  const pm = new THREE.MeshPhysicalMaterial({ color: 0xe8c66a, metalness: 1, roughness: 0.25 });
  for (let k = 0; k < 16; k++) for (const s of [-1, 1]) { const x = (k - 7.5) * 0.024, z = s * (NPX * PXS / 2 + 0.018); const p = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.002, 0.008), pm); p.position.set(x, -0.0005, z); g.add(p);
    g.add(tube([V(x, 0.0005, z), V(x, 0.03, z + s * 0.04), V(x * 1.15, -0.004, z + s * 0.09)], 0.0012, pm, 12, 6)); }
  return g; }
const ARR = pixelArray(), ARR2 = pixelArray(); dieG.add(ARR, ARR2); ARR2.visible = false;
const tmpC = new THREE.Color();
function showImage(arr, im, tint = [1, 1, 1], k = 1) { const inst = arr.userData.inst; for (let i = 0; i < im.length; i++) { const v = im[i] * k; inst.setColorAt(i, tmpC.setRGB(v * tint[0], v * tint[1], v * tint[2])); } inst.instanceColor.needsUpdate = true; }
const pkg = new THREE.Mesh(new RoundedBoxGeometry(0.62, 0.05, 0.62, 3, 0.01), new THREE.MeshPhysicalMaterial({ color: 0x121214, roughness: 0.5 })); pkg.position.set(0, -0.04, 0); dieG.add(pkg);
// "photos" flying up in the hook: small canvas tiles of real sensor frames
const PH = Array.from({ length: 14 }, () => { const t = ctex(30, 30, () => {}); t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; t.generateMipmaps = false;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(0.018, 0.018), new THREE.MeshBasicMaterial({ map: t, transparent: true, toneMapped: false, side: THREE.DoubleSide })); m.visible = false; DESK.add(m); return m; });
function paintTile(tex, im) { const g = tex.userData.g, d = g.createImageData(NPX, NPX); for (let i = 0; i < im.length; i++) { const v = Math.round(im[i] * 255); d.data[i * 4] = v; d.data[i * 4 + 1] = Math.round(v * 0.35); d.data[i * 4 + 2] = Math.round(v * 0.3); d.data[i * 4 + 3] = 255; } g.putImageData(d, 0, 0); tex.needsUpdate = true; }

// ---------------------------------------------------------------- macro set SW: a microswitch, 18× (body 6 × 5.5 × 12.4 mm → 0.11 × 0.1 × 0.22 m), cut in half
const SWP = V(60, 0, 0), swG = new THREE.Group(); swG.position.copy(SWP); scene.add(swG);
const SWCLIP = new THREE.Plane(new THREE.Vector3(0, 0, -1), 0);   // keeps z ≤ 0: the near half of the case is cut away
const swCase = new THREE.MeshPhysicalMaterial({ color: 0x141416, roughness: 0.5 }); H.cutaway(swCase, 0xd8432c); swCase.clippingPlanes = [SWCLIP];
{ const body = new THREE.Mesh(new RoundedBoxGeometry(0.22, 0.1, 0.11, 3, 0.006), swCase); body.position.y = 0.05; swG.add(body);
  const cav = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.075, 0.09), new THREE.MeshStandardMaterial({ color: 0x232327, roughness: 0.8, side: THREE.BackSide })); cav.position.y = 0.052; cav.material.clippingPlanes = [SWCLIP]; swG.add(cav);
  for (const x of [-0.08, 0, 0.08]) { const pin = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.07, 0.004), M.pin); pin.position.set(x, -0.03, 0); swG.add(pin); } }
const brass = new THREE.MeshPhysicalMaterial({ color: 0xd0a060, metalness: 1, roughness: 0.25 }), silver = new THREE.MeshPhysicalMaterial({ color: 0xdfe3e6, metalness: 1, roughness: 0.15 });
const swPl = new THREE.Mesh(new RoundedBoxGeometry(0.036, 0.05, 0.036, 2, 0.004), M.plunger); swPl.position.set(-0.01, 0.105, 0); swG.add(swPl);
// the leaf spring: a strip fixed at the left post, its free end over the contacts; a curved tongue gives the snap (two shapes, blended fast)
const leafA = (k) => { const pts = []; for (let i = 0; i <= 24; i++) { const u = i / 24; const x = -0.085 + u * 0.17, y = 0.045 + 0.018 * Math.sin(Math.PI * u) * (1 - 2 * k) + (k * -0.022) * u * u - 0.004 * (1 - k) * u; pts.push(V(x, y, 0)); } return pts; };
let leaf = null; function setLeaf(k) { if (leaf) { swG.remove(leaf); leaf.geometry.dispose(); } leaf = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(leafA(k)), 48, 0.003, 4, false), brass); leaf.scale.z = 4; swG.add(leaf); }
setLeaf(0);
const cNO = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.008, 0.03), silver); cNO.position.set(0.085, 0.017, 0); swG.add(cNO);
const cNC = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.008, 0.03), silver); cNC.position.set(0.085, 0.078, 0); swG.add(cNC);
const post = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.04, 0.03), silver); post.position.set(-0.088, 0.03, 0); swG.add(post);
const arc = new THREE.PointLight(0x9cd0ff, 0, 0.2, 2); arc.position.set(0.085, 0.025, 0.02); swG.add(arc);
// the button lever above, coming down onto the plunger
const lever = new THREE.Mesh(new RoundedBoxGeometry(0.34, 0.02, 0.14, 3, 0.006), new THREE.MeshPhysicalMaterial({ color: 0x17181b, roughness: 0.4, clearcoat: 0.4 })); lever.position.set(-0.02, 0.15, 0); swG.add(lever);
const finger = new THREE.Mesh(new THREE.CapsuleGeometry(0.05, 0.12, 8, 24), new THREE.MeshPhysicalMaterial({ color: 0xc89478, roughness: 0.55, sheen: 0.4, sheenColor: new THREE.Color(0xffc0a0) })); finger.rotation.z = Math.PI / 2 + 0.3; finger.position.set(-0.02, 0.215, 0); finger.visible = false;
// circuit trace that lights when closed
const trace = tube([V(-0.088, 0.0, 0), V(-0.088, -0.06, 0), V(0.0, -0.08, 0), V(0.085, -0.06, 0), V(0.085, 0.012, 0)], 0.004, new THREE.MeshBasicMaterial({ color: 0x40ff90, toneMapped: false, transparent: true, opacity: 0 }), 64, 8); swG.add(trace);

// ---------------------------------------------------------------- macro set WH: the wheel's encoder, 9× (disc Ø 17 mm → 0.15 m)
const WHP = V(80, 0, 0), whG = new THREE.Group(); whG.position.copy(WHP); scene.add(whG);
const BIG = MP.wheel.clone(true); BIG.position.set(0, 0, 0); BIG.scale.setScalar(9); whG.add(BIG);
BIG.children.forEach((c) => { if (!(c.isGroup && Math.abs(c.position.x + 0.0075) < 1e-6) && !(c.geometry && c.geometry.parameters && c.geometry.parameters.height === 0.024)) c.visible = false; });   // disc + axle only
const encLed = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.016, 0.04), new THREE.MeshBasicMaterial({ color: new THREE.Color(1, 0.3, 0.2).multiplyScalar(1.6), toneMapped: false })); encLed.position.set(-0.0075 * 9 - 0.03, 0.062, 0); whG.add(encLed);
const sens = [-1, 1].map((s) => { const q = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.026, 0.022), new THREE.MeshPhysicalMaterial({ color: 0x141416, roughness: 0.4, emissive: new THREE.Color(0x40ff90), emissiveIntensity: 0 })); q.position.set(-0.0075 * 9 + 0.03, 0.062 + 0.004 * s, 0.0148 * s); whG.add(q); return q; });
const beams = sens.map((q) => { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.003, 0.06, 8), new THREE.MeshBasicMaterial({ color: 0xff6040, transparent: true, opacity: 0, toneMapped: false })); b.rotation.z = Math.PI / 2; b.position.set(-0.0075 * 9, q.position.y, q.position.z); whG.add(b); return b; });
const SLOTS = 18;
function slotOpen(phiDeg, zOff) { // is the beam at sensor offset zOff (along z at radius ~6.7 mm) passing a slot? disc angle phi (deg)
  const a = (Math.atan2(zOff, 0.0667) * 180) / Math.PI;   // angle of the beam point around the axle (beam at height 6.7 mm × 9)
  const u = (((phiDeg + a) % (360 / SLOTS)) + 360 / SLOTS) % (360 / SLOTS); return u < 360 / SLOTS / 2; }

// ---------------------------------------------------------------- macro set B: an old ball mouse, 3× scale, cut open
const BP = V(100, 0, 0), ballG = new THREE.Group(); ballG.position.copy(BP); scene.add(ballG);
const BCLIP = new THREE.Plane(new THREE.Vector3(0, 0, -1), 0.02);
const beige = new THREE.MeshPhysicalMaterial({ color: 0xd9d2bf, roughness: 0.55 }); H.cutaway(beige, 0xd8432c); beige.clippingPlanes = [BCLIP];
{ const shellB = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 32, 0, TAU, 0, Math.PI / 2), beige); shellB.scale.set(0.1, 0.11, 0.16); ballG.add(shellB);
  const inB = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 32, 0, TAU, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x8f8a7c, roughness: 0.9, side: THREE.BackSide })); inB.scale.set(0.094, 0.104, 0.154); inB.material.clippingPlanes = [BCLIP]; ballG.add(inB);
  const baseB = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 0.01, 64), beige); baseB.scale.set(0.1, 1, 0.16); baseB.position.y = 0.005; ballG.add(baseB);
  const btn = new THREE.Mesh(new THREE.BoxGeometry(0.003, 0.03, 0.05), new THREE.MeshStandardMaterial({ color: 0x5a564c })); btn.position.set(0, 0.105, -0.07); ballG.add(btn); }
const ball = new THREE.Mesh(new THREE.SphereGeometry(0.035, 48, 32), new THREE.MeshPhysicalMaterial({ color: 0x45474c, roughness: 0.75, sheen: 0.5, sheenColor: new THREE.Color(0x7a7f88) })); ball.position.set(0, 0.032, 0.03); ballG.add(ball);
const rollers = [[0, 1], [1, 0]].map(([ax, az], k) => { const g = new THREE.Group(); ballG.add(g);
  const sh = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.12, 20), new THREE.MeshPhysicalMaterial({ color: 0xe9e4d6, roughness: 0.4 }));
  if (k === 0) { g.position.set(-0.041, 0.04, 0.03); sh.rotation.x = Math.PI / 2; } else { g.position.set(0, 0.04, -0.011); sh.rotation.z = Math.PI / 2; }
  g.add(sh); const lint = new THREE.Mesh(new THREE.TorusGeometry(0.0068, 0.0022, 8, 24), new THREE.MeshStandardMaterial({ color: 0x5e554a, roughness: 1 })); if (k === 0) lint.rotation.y = 0; else lint.rotation.y = Math.PI / 2; g.add(lint); g.userData.lint = lint;
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.003, 24, 1), M.sw); if (k === 0) { disc.rotation.x = Math.PI / 2; disc.position.z = -0.05; } else { disc.rotation.z = Math.PI / 2; disc.position.x = 0.05; } g.add(disc);
  return g; });
const dust = Array.from({ length: 70 }, (_, i) => { const d = new THREE.Mesh(new THREE.SphereGeometry(0.0012 + 0.0012 * hsh(i, 3), 6, 4), new THREE.MeshStandardMaterial({ color: 0x7a7064, roughness: 1 })); ballG.add(d); return d; });

// ---------------------------------------------------------------- HUD
const C = { ink: "#f2f4f7", dim: "#9aa4ae", red: "#ff5a3c", blue: "#5ab0ff", green: "#3dff8c", amber: "#ffb347" };
const box = (inner, w = 940) => `<div style="width:1080px;display:flex;justify-content:center"><div style="width:${w}px;padding:26px 34px;border-radius:26px;background:rgba(8,10,14,.8);border:1.5px solid rgba(255,255,255,.16)">${inner}</div></div>`;
const pill = (txt, col = C.dim) => `<div style="width:1080px;text-align:center"><span style="display:inline-block;padding:12px 24px;border-radius:999px;background:rgba(8,10,14,.72);border:1.5px solid rgba(255,255,255,.18);font:700 24px M;letter-spacing:.16em;color:${col}">${txt}</span></div>`;
const lab = (t, c = C.dim) => `<div style="font:600 24px M;letter-spacing:.14em;color:${c}">${t}</div>`;
hudEl("photos", box(`<div style="display:flex;justify-content:space-between;align-items:center">${lab("PHOTOS OF YOUR DESK")}<div id="phN" style="font:800 64px M;color:${C.ink}">0</div></div>`), { left: "0px", top: "1440px" });
hudEl("mm", pill("PATCH ≈ 1 MM WIDE", C.blue), { left: "0px", top: "1760px" });
hudEl("px", box(`<div style="display:flex;justify-content:space-between;align-items:center">${lab("30 × 30 PIXELS")}<div style="text-align:right">${lab("FRAMES")}<div id="fN" style="font:800 56px M;color:${C.ink}">0</div></div></div>`), { left: "0px", top: "1440px" });
hudEl("shift", box(`<div style="display:flex;justify-content:space-between;align-items:center"><div>${lab("BEST MATCH")}<div id="sV" style="font:800 56px M;color:${C.green}">Δx 0 · Δy 0</div></div><div style="text-align:right">${lab("PIXELS")}</div></div>`), { left: "0px", top: "1440px" });
hudEl("counts", box(`<div style="display:flex;justify-content:space-between">${["X", "Y"].map((a) => `<div>${lab("COUNTS " + a)}<div id="c${a}" style="font:800 56px M;color:${C.ink}">0</div></div>`).join("")}</div>`), { left: "0px", top: "1440px" });
hudEl("lost", pill("NO TEXTURE · NO TRACKING", C.red), { left: "0px", top: "1760px" });
hudEl("circ", box(`<div style="display:flex;justify-content:space-between;align-items:center">${lab("CIRCUIT")}<div id="cS" style="font:800 56px M;color:${C.dim}">OPEN</div></div>`), { left: "0px", top: "1440px" });
hudEl("quad", box(`<div style="display:flex;justify-content:space-between">${lab("SENSOR A · SENSOR B")}<div id="qD" style="font:700 26px M;color:${C.green}"></div></div><svg id="qSvg" width="872" height="170" style="margin-top:10px"></svg>`), { left: "0px", top: "1420px" });
hudEl("pkt", box(`${lab("ONE REPORT")}<div style="display:flex;gap:12px;margin-top:14px">${["BTN", "X", "Y", "WHEEL"].map((k) => `<div style="flex:1;text-align:center;padding:12px 0;border-radius:14px;background:#1b1f26"><div style="font:600 20px M;color:${C.dim}">${k}</div><div id="p${k}" style="font:800 40px M;color:${C.ink}">0</div></div>`).join("")}</div><div id="pR" style="margin-top:14px;text-align:center;font:800 40px M;color:${C.amber}"></div>`), { left: "0px", top: "1400px" });
hudEl("slowS", pill("SLOWED DOWN"), { left: "0px", top: "1780px" });
hudEl("mag", pill("MAGNIFIED 250×"), { left: "0px", top: "1780px" });
H.callouts({ led: ["Red LED", C.red], lens: ["Lens", C.blue], chip: ["Image sensor", C.green, "a tiny camera"], sw: ["Microswitch", C.amber], leaf: ["Bent metal strip", C.amber], disc: ["Slotted disc", C.amber], ball: ["Rubber ball", C.ink], roll: ["Rollers", C.amber, "turn slotted wheels"], lint: ["Dust", C.red] });

// ---------------------------------------------------------------- per-frame helpers
const placeMouse = (p, ry = 0) => { MOUSE.position.copy(MBASE).add(p); MOUSE.rotation.set(0, ry, 0); };
const ledOn = (on, k = 1) => { MP.led.material = on ? M.ledOn : M.ledOff; M.pipe.emissiveIntensity = on ? 1.2 * k : 0; ledLight.intensity = on ? 0.15 * k : 0; const p = MP.SPOT.clone(); MOUSE.localToWorld(p); ledLight.position.copy(p).add(V(0, 0.002, -0.004)); };
const spotWorld = (t) => { const p = mpath(t); return V(MBASE.x + p.x, 0, MBASE.z + p.z + 0.004); };
let lastPhotoT = -1;
const T_FLIP = W("under", "flip"), T_RED = W("under", "red"), T_LOW = W("under", "low"), T_EVERY = W("under", "every");

// sound cues from the same timings the picture uses (dump_cues.cjs → sfx_cues.json → sfx.py)
window.SFX_CUES = () => { const c = [], add = (k, t, x = {}) => c.push({ k, t: +t.toFixed(4), ...x });
  const tp = W("hook", "photos") - 0.4; for (let t = tp; t < end("hook") + 0.2; t += 1 / 14) add("shutter", t);
  add("flip", T_FLIP); add("ledon", T_RED - 0.3);
  for (const tk of [W("click", "snaps"), W("click", "closes"), W("click", "snap"), W("click", "click", 0)]) { add("down", tk - 0.036); add("up", tk + 0.545); }
  { const a = at("wheel"), b = end("wheel"), td = W("wheel", "which"); let prev = null;
    for (let t = a; t < b + 0.3; t += 0.001) { const ph = t < td ? (t - a) * 60 : (td - a) * 60 - (t - td) * 60, st = slotOpen(ph, -0.0148); if (prev !== null && st !== prev) add("tick", t); prev = st; } }
  for (let t = W("report", "packed") - 0.2; t < end("report") + 0.2; t += 1 / 9) add("blip", t);
  add("roll", at("ball"), { until: W("ball", "camera") - 0.3 }); add("lost", W("glass", "nothing") - 0.15);
  return c.sort((x, y) => x.t - y.t); };
H.frame("", async (t) => { await shot(t); if (window.DBG) for (const c of window.DBG) (0, eval)(c); });
const KEYS = H.LINES.lines.map((l) => l.key); const keyAt = (t) => { let k = KEYS[0]; for (const kk of KEYS) if (t >= at(kk) - 0.001) k = kk; return k; };
async function shot(t) {
  const key = keyAt(t);
  // defaults
  CLIP.constant = 10; SWCLIP.constant = 0; keyboard.visible = true; rays.visible = false; glassSlab.visible = false; pad.visible = true; MOUSE.visible = true; ledOn(false); macroKey.intensity = 0; fovSq.material.opacity = 0;
  PH.forEach((m) => (m.visible = false)); ARR2.visible = false; ARR.position.set(0, 0, 0); ARR2.position.set(0, 0, 0); glassMacro.visible = false;
  H.zoom = 1; placeMouse(mpath(t)); MP.wheel.rotation.x = 0;
  let cur = mpath(t); drawScreen(SCR.w / 2 + cur.x * 4000, SCR.h * 0.42 + cur.z * 4000);

  if (key === "hook") {   // close on the mouse gliding; frames fly up from under it; pull back to the desk
    ledOn(true, 0.6);
    const a = at("hook"), b = end("hook"), mp = MOUSE.position;
    move(t, a, b + 0.3, [V(mp.x + 0.1, 0.11, mp.z + 0.2), V(mp.x, 0.02, mp.z - 0.01), 34], [V(0.14, 0.3, 0.55), V(0.06, 0.09, -0.12), 44], 0.4);
    const tp = W("hook", "photos") - 0.4;
    if (t > tp) { const n = Math.floor((t - tp) * 6400); H.$("phN").textContent = n.toLocaleString("en-US"); }
    hudShow("photos", win(t, tp, b + 0.2, 0.3, 0.3));
    PH.forEach((m, i) => { const ph = t - tp - i * 0.12; if (ph < 0 || t > b + 0.2) return; const u = (ph % 1.4) / 1.4, id = Math.floor(ph / 1.4) * 14 + i;
      if (id !== m.userData.id) { m.userData.id = id; const s = spotWorld(tp + id * 0.05); paintTile(m.material.map, frameImage(s.x, s.z)); }
      m.visible = true; m.position.set(mp.x + Math.sin(i * 2.4) * 0.03 * u, 0.02 + u * 0.16, mp.z + Math.cos(i * 1.7) * 0.02 * u); m.rotation.set(-0.3, 0.4 + i, 0); m.material.opacity = Math.min(1, u * 4) * (1 - u); m.scale.setScalar(0.6 + u); });
    title(t, a + 0.2, W("hook", "every") - 0.2, "A MOUSE, OPENED UP", "THE<br>TINY CAMERA", 150);
    return;
  }
  if (key === "under") {  // flip it over: red glow from the window; then the weave under grazing light (macro)
    const a = at("under"), b = end("under"), fl = ease(prog(t, T_FLIP, T_FLIP + 0.9));
    if (t < T_LOW - 0.3) {
      placeMouse(V(0, 0, 0)); MOUSE.rotation.z = Math.PI * fl; MOUSE.position.y = MBASE.y + Math.sin(Math.PI * fl) * 0.05 + fl * 0.042; ledOn(fl > 0.6 && t > T_RED - 0.4, smooth(prog(t, T_RED - 0.4, T_RED)));
      const mp = MOUSE.position; move(t, a, T_LOW - 0.3, [V(mp.x + 0.22, 0.12, mp.z + 0.2), V(mp.x, 0.03, mp.z), 30], [V(mp.x + 0.05, 0.3, mp.z + 0.14), V(mp.x, 0.04, mp.z), 30]);
      callout("led", t, T_RED + 0.2, T_LOW - 0.3, V(mp.x, mp.y + 0.002, mp.z + 0.004), 760, 560);
      return; }
    // macro: the weave, lit low from one side by the red LED; long shadows
    MOUSE.visible = false; macroKey.intensity = 22; const s = spotWorld(t * 0.2);
    weaveAt(s.x, s.z); macroKey.position.set(SP_.x - 0.0, 0.035, SP_.z - 0.55); macroKey.target.position.copy(SP_);
    move(t, T_LOW - 0.3, b + 0.3, [V(SP_.x + 0.22, 0.12, SP_.z + 0.26), V(SP_.x, 0, SP_.z), 30], [V(SP_.x + 0.12, 0.08, SP_.z + 0.2), V(SP_.x, 0, SP_.z - 0.02), 30]);
    hudShow("mag", win(t, T_LOW - 0.2, b + 0.3, 0.2, 0.3));
    return;
  }
  if (key === "lens") {   // side cut through the middle: LED → light pipe → grazing spot → lens → chip
    placeMouse(V(0, 0, 0)); const mp = MOUSE.position; CLIP.constant = -mp.x; ledOn(true, 0.35); keyboard.visible = false; rays.visible = true;
    rays.children.forEach((r, i) => (r.material.opacity = 0.85 * smooth(prog(t, at("lens") + 0.3 + i * 0.5, at("lens") + 0.8 + i * 0.5))));
    const a = at("lens"), b = end("lens");
    move(t, a, b + 0.3, [V(mp.x - 0.32, 0.09, mp.z + 0.06), V(mp.x, 0.014, mp.z - 0.01), 30], [V(mp.x - 0.24, 0.04, mp.z + 0.02), V(mp.x, 0.01, mp.z - 0.006), 30]);
    callout("led", t, a + 0.2, W("lens", "lens") + 0.6, V(mp.x, 0.0094, mp.z - 0.0135), 280, 520); callout("lens", t, W("lens", "lens") - 0.1, b + 0.2, V(mp.x, 0.0045, mp.z + 0.004), 780, 860); callout("chip", t, W("lens", "camera") - 0.2, b + 0.3, V(mp.x, 0.007, mp.z + 0.004), 780, 420);
    hudShow("mm", win(t, W("lens", "patch") - 0.2, b + 0.2, 0.3, 0.3));
    return;
  }
  if (key === "camera" || key === "compare" || key === "glass") {   // the sensor die: what it sees, live
    MOUSE.visible = true; const a = at(key), b = end(key);
    const glass = key === "glass" && t > W("glass", "clear") - 0.3, fps = 6400;
    const tt = at("camera") + (t - at("camera")) * 0.02;   // shown 50× slowed, so frames visibly change
    const s = spotWorld(tt * 40);
    const im = frameImage(s.x, s.z, glass);
    if (key === "glass" && t < W("glass", "clear") - 0.3) {   // first: the mouse on a glass desk, cursor frozen
      pad.visible = false; glassSlab.visible = true; MOUSE.position.y = 0.008; const mp = MOUSE.position; drawScreen(SCR.w / 2, SCR.h * 0.42, true);
      move(t, a, W("glass", "clear") - 0.3, [V(0.16, 0.32, 0.58), V(0.06, 0.09, -0.12), 44], [V(0.14, 0.3, 0.55), V(0.06, 0.09, -0.12), 44]);
      return; }
    if (key === "compare") {
      const prev = spotWorld((tt - 1 / fps) * 40), imP = frameImage(prev.x, prev.z);
      const tl = W("compare", "lines"), ts = W("compare", "shifted");
      ARR2.visible = true; const sep = 0.2 * (1 - ease(prog(t, tl + 0.3, tl + 1.6)));
      // the "before" frame slides over the "now" frame; it locks on at the shift that makes them match
      // portrait: "now" below, "before" above; the before frame slides down onto it, then steps 2 pixels until they match
      const dx = 2; ARR.position.set(0, 0, sep); ARR2.position.set(0, 0.004 + 0.02 * (sep > 0.01 ? 1 : 0), -sep);
      const shiftK = smooth(prog(t, ts - 0.3, ts + 0.5)); ARR2.position.x += shiftK * dx * PXS * (sep < 0.01 ? 1 : 0);
      showImage(ARR, frameImage(s.x, s.z), [1, 0.45, 0.4]); showImage(ARR2, frameImage(s.x - (2 / NPX) * FOV * 1, s.z), [0.45, 0.85, 1], sep < 0.01 ? 0.55 : 1);
      move(t, a, b + 0.3, [V(CP.x, 1.25, CP.z + 0.42), V(CP.x, 0, CP.z + 0.02), 34], [V(CP.x + 0.04, 0.85, CP.z + 0.38), V(CP.x, 0, CP.z + 0.01), 32]);
      const k = shiftK; H.$("sV").textContent = `Δx ${Math.round(2 * k)} · Δy 0`; hudShow("shift", win(t, ts - 0.4, b + 0.3, 0.3, 0.3)); hudShow("slowS", 0.85);
      return; }
    showImage(ARR, im, glass ? [0.9, 0.9, 0.9] : [1, 0.45, 0.4]);
    if (key === "camera") { move(t, a, b + 0.3, [V(CP.x + 0.3, 0.55, CP.z + 0.75), V(CP.x, 0, CP.z), 30], [V(CP.x + 0.08, 0.7, CP.z + 0.45), V(CP.x, 0, CP.z), 30]);
      H.$("fN").textContent = Math.floor((t - a) * 6400).toLocaleString("en-US"); hudShow("px", win(t, W("camera", "pixels") - 0.6, b + 0.3, 0.3, 0.3)); }
    else { move(t, W("glass", "clear") - 0.3, b + 0.3, [V(CP.x, 0.8, CP.z + 0.5), V(CP.x, 0, CP.z), 30], [V(CP.x, 0.7, CP.z + 0.42), V(CP.x, 0, CP.z), 30]); hudShow("lost", win(t, W("glass", "nothing") - 0.2, b + 0.3, 0.3, 0.3)); }
    return;
  }
  if (key === "cursor") {   // the desk: hand-less mouse glides, the cursor follows the counts
    ledOn(true, 0.5); const a = at("cursor"), b = end("cursor"); const p = mpath(t * 1.4); placeMouse(p);
    const c0 = V(0, 0, 0); const cx = SCR.w / 2 + (p.x - c0.x) * 4000, cy = SCR.h * 0.42 + (p.z - c0.z) * 4000; drawScreen(cx, cy);
    move(t, a, b + 0.3, [V(0.17, 0.32, 0.6), V(0.06, 0.09, -0.12), 44], [V(0.14, 0.3, 0.55), V(0.06, 0.09, -0.12), 44]);
    H.$("cX").textContent = Math.round((p.x - c0.x) / 0.0254 * 400).toString(); H.$("cY").textContent = Math.round((p.z - c0.z) / 0.0254 * 400).toString();
    hudShow("counts", win(t, W("cursor", "counts") - 0.3, b + 0.3, 0.3, 0.3));
    return;
  }
  if (key === "click") {   // macro microswitch, cut open
    MOUSE.visible = false; const a = at("click"), b = end("click");
    const taps = [W("click", "snaps"), W("click", "closes"), W("click", "snap"), W("click", "click", 0)];
    let press = 0; for (const tk of taps) { const u = t - tk; if (u > -0.2 && u < 0.75) press = Math.max(press, u < 0 ? 1 + u / 0.2 : u < 0.5 ? 1 : 1 - (u - 0.5) / 0.25); }
    const pr = clamp(press); lever.position.y = 0.15 - 0.012 * pr; finger.position.y = 0.215 - 0.012 * pr; swPl.position.y = 0.105 - 0.012 * pr;
    const snapped = pr > 0.82 ? 1 : 0; const sk = snapped; setLeaf(sk);
    arc.intensity = snapped ? 0.6 : 0; trace.material.opacity = snapped ? 0.9 : 0;
    H.$("cS").textContent = snapped ? "CLOSED" : "OPEN"; H.$("cS").style.color = snapped ? C.green : C.dim; hudShow("circ", win(t, W("click", "closes") - 0.5, b + 0.3, 0.3, 0.3));
    move(t, a, b + 0.3, [V(SWP.x + 0.2, 0.3, SWP.z + 1.35), V(SWP.x, 0.08, SWP.z), 30], [V(SWP.x + 0.1, 0.22, SWP.z + 1.15), V(SWP.x + 0.01, 0.07, SWP.z), 30]);
    callout("sw", t, a + 0.3, W("click", "bent") - 0.1, V(SWP.x + 0.08, 0.1, SWP.z), 760, 560); callout("leaf", t, W("click", "bent") - 0.1, b + 0.2, V(SWP.x + 0.02, 0.05, SWP.z), 300, 980);
    return;
  }
  if (key === "wheel") {   // macro encoder: disc between a light and two sensors, a quarter slot apart
    MOUSE.visible = false; const a = at("wheel"), b = end("wheel"), td = W("wheel", "which");
    const phi = t < td ? (t - a) * 60 : (td - a) * 60 - (t - td) * 60;   // scroll down, then up
    BIG.rotation.x = (phi * Math.PI) / 180;
    const za = -0.0148, zb = 0.0148; const A_ = slotOpen(phi, za), B_ = slotOpen(phi, zb);
    sens[0].material.emissiveIntensity = A_ ? 1.5 : 0; sens[1].material.emissiveIntensity = B_ ? 1.5 : 0; beams[0].material.opacity = A_ ? 0.8 : 0; beams[1].material.opacity = B_ ? 0.8 : 0;
    move(t, a, b + 0.3, [V(WHP.x - 0.7, 0.35, WHP.z + 0.6), V(WHP.x - 0.05, 0.02, WHP.z), 30], [V(WHP.x - 0.75, 0.22, WHP.z + 0.4), V(WHP.x - 0.06, 0.03, WHP.z), 30]);
    callout("disc", t, W("wheel", "slotted") - 0.2, W("wheel", "which") - 0.2, V(WHP.x - 0.0675, 0.0, WHP.z), 300, 520);
    // waveforms over the last second of disc angle
    const svgW = 872, n = 120; let pa = "", pb = ""; for (let i = 0; i < n; i++) { const tt = t - (n - i) * 0.012, ph = tt < td ? (tt - a) * 60 : (td - a) * 60 - (tt - td) * 60;
      const ya = slotOpen(ph, za) ? 20 : 70, yb = slotOpen(ph, zb) ? 100 : 150; const x = (i / n) * svgW; pa += `${i ? "L" : "M"}${x.toFixed(1)},${ya}`; pb += `${i ? "L" : "M"}${x.toFixed(1)},${yb}`; }
    H.$("qSvg").innerHTML = `<path d="${pa}" fill="none" stroke="${C.red}" stroke-width="5"/><path d="${pb}" fill="none" stroke="${C.blue}" stroke-width="5"/>`;
    H.$("qD").textContent = t < td ? "A LEADS → SCROLL DOWN" : "B LEADS → SCROLL UP"; hudShow("quad", win(t, W("wheel", "two") - 0.3, b + 0.3, 0.3, 0.3)); hudShow("slowS", 0.85);
    return;
  }
  if (key === "report") {   // the desk: packets run up the cable to the monitor
    ledOn(true, 0.5); const a = at("report"), b = end("report"); const p = mpath(t); placeMouse(p);
    move(t, a, b + 0.3, [V(0.2, 0.14, 0.34), V(0.06, 0.04, -0.1), 40], [V(0.14, 0.3, 0.55), V(0.06, 0.09, -0.12), 44]);
    const dx = Math.round((mpath(t).x - mpath(t - 0.004).x) / 0.0254 * 800), dy = Math.round((mpath(t).z - mpath(t - 0.004).z) / 0.0254 * 800);
    H.$("pBTN").textContent = "0"; H.$("pX").textContent = (dx > 0 ? "+" : "") + dx; H.$("pY").textContent = (dy > 0 ? "+" : "") + dy; H.$("pWHEEL").textContent = "0";
    H.$("pR").textContent = t > W("report", "thousand") - 0.2 ? "1,000+ / SECOND" : t > W("report", "hundreds") - 0.2 ? "125–500 / SECOND" : "";
    hudShow("pkt", win(t, W("report", "packed") - 0.3, b + 0.3, 0.3, 0.3));
    return;
  }
  if (key === "ball") {   // the old ball mouse, cut open: ball turns the rollers, lint builds up
    MOUSE.visible = false; const a = at("ball"), b = end("ball"), tc = W("ball", "camera") - 0.3;
    if (t < tc) {
      ball.rotation.x = t * 3; ball.rotation.z = t * 1.3; rollers[0].rotation.z = 0; rollers[0].children[0].rotation.y = t * 6; rollers[1].children[0].rotation.y = t * 4;
      const lk = smooth(prog(t, W("ball", "clogged") - 0.3, W("ball", "dust") + 0.4)); rollers.forEach((r) => r.userData.lint.scale.setScalar(0.4 + lk * 1.2));
      dust.forEach((d, i) => { const u = (t * 0.15 + hsh(i, 1)) % 1; d.position.set((hsh(i, 2) - 0.5) * 0.16, 0.002 + hsh(i, 4) * 0.01 + (1 - lk) * 0.0, (hsh(i, 5) - 0.5) * 0.2); d.visible = lk > hsh(i, 6) * 0.9; });
      move(t, a, tc, [V(BP.x + 0.4, 0.5, BP.z + 0.95), V(BP.x, 0.04, BP.z), 30], [V(BP.x + 0.25, 0.4, BP.z + 0.8), V(BP.x - 0.01, 0.04, BP.z + 0.01), 30]);
      callout("ball", t, W("ball", "ball") - 0.3, tc, V(BP.x, 0.04, BP.z + 0.03), 300, 900); callout("roll", t, W("ball", "wheels") - 0.4, tc, V(BP.x - 0.041, 0.045, BP.z + 0.0), 780, 620); callout("lint", t, W("ball", "dust") - 0.3, tc, V(BP.x - 0.041, 0.04, BP.z + 0.02), 760, 900);
      return; }
    // back to the modern one: underside, the LED glowing, nothing to move
    MOUSE.visible = true; placeMouse(V(0, 0, 0)); MOUSE.rotation.z = Math.PI; MOUSE.position.y = MBASE.y + 0.042; ledOn(true, 1); const mp = MOUSE.position;
    move(t, tc, b + 0.3, [V(mp.x + 0.16, 0.2, mp.z + 0.22), V(mp.x, 0.075, mp.z), 30], [V(mp.x + 0.12, 0.17, mp.z + 0.18), V(mp.x, 0.07, mp.z), 30]);
    return;
  }
  // end: the desk, wide; the mouse glides; the brand on everything
  ledOn(true, 0.5); const a = at("end"), b = H.DURATION || window.DURATION; const p = mpath(t); placeMouse(p);
  const c0 = V(0, 0, 0); drawScreen(SCR.w / 2 + (p.x - c0.x) * 4000, SCR.h * 0.42 + (p.z - c0.z) * 4000);
  move(t, a, b, [V(0.14, 0.3, 0.55), V(0.06, 0.09, -0.12), 44], [V(-0.06, 0.3, 0.78), V(0.22, 0.24, -0.3), 50], 0.4);
}
await H.ready();
