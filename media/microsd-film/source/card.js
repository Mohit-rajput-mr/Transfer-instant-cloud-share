// A 2 TB microSD card at real size (metres), built from code: the moulded body with its printed label and the eight gold
// contacts, and inside it the real package: a thin substrate with gold traces, a controller die, and a staircase stack of
// memory dies (40 µm silicon + 10 µm die-attach film each), every die wire-bonded to the substrate with gold wire.
// Card frame: x = length (15 mm, contacts at −x), z = width (11 mm), y = up (1.0 mm thick). Origin = card centre, bottom face.
import { THREE, H } from "./kit/hd.js";
import { RoundedBoxGeometry } from "./kit/lib/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "./kit/lib/jsm/utils/BufferGeometryUtils.js";
const { V } = H;
export const MM = 0.001, UM = 1e-6, NM = 1e-9;
export const CARD = { L: 15 * MM, W: 11 * MM, T: 0.7 * MM, RIDGE: 1.0 * MM, RX: 6.35 * MM };   // body 0.7 mm; the grip ridge at the back is 1.0 mm
export const SUB = { y0: 0, t: 0.2 * MM };                               // substrate (the card's bottom; contacts under it)
export const DIE = { L: 9.2 * MM, W: 7.4 * MM, t: 40 * UM, daf: 10 * UM, n: 8, step: 0.11 * MM, x0: 0.55 * MM };
export const dieY = (k) => SUB.y0 + SUB.t + k * (DIE.t + DIE.daf) + DIE.daf;   // bottom of die k (0 = lowest)
export const dieX = (k) => DIE.x0 + k * DIE.step;                               // staircase: each die steps back (+x) so the pads of the one under it stay bare

// the card outline, after the standard microSD form (11 × 15 mm): insertion end (contacts) narrower, a small latch notch and
// a step on one side, rounded corners. Points as (u across, v down from the insertion end) in mm → card (x = v − 7.5, z = u).
const OUT = [[-4.85, 0, 0.35], [5.5, 0, 0.45], [5.5, 15, 0.6], [-5.5, 15, 0.6], [-5.5, 7.0, 0.2], [-5.18, 6.4, 0.2], [-5.18, 1.35, 0.15], [-4.85, 1.0, 0.15]];
export const outlineXZ = OUT.map(([u, v]) => [v - 7.5, u]);
function outline(scale = 1) {
  const s = new THREE.Shape(), P = OUT.map(([u, v, r]) => [(v - 7.5) * scale, -u * scale, r * scale]);   // shape y = −card z
  const n = P.length; for (let i = 0; i < n; i++) { const a = P[(i + n - 1) % n], b = P[i], c = P[(i + 1) % n], rr = b[2];
    const d1 = V(a[0] - b[0], a[1] - b[1], 0).normalize(), d2 = V(c[0] - b[0], c[1] - b[1], 0).normalize();
    const p1 = [b[0] + d1.x * rr, b[1] + d1.y * rr], p2 = [b[0] + d2.x * rr, b[1] + d2.y * rr];
    if (i === 0) s.moveTo(...p1); else s.lineTo(...p1); s.quadraticCurveTo(b[0], b[1], ...p2); }
  s.closePath(); return s;
}
// textures in card coordinates: 100 px per mm, canvas x = card x + 7.5 mm, canvas y = card z + 5.5 mm
const PX = 100, CW_ = 1500, CH_ = 1100, M = (x, z) => [(x + 7.5) * PX, (z + 5.5) * PX];
const clipCard = (g, inset = 0) => { g.beginPath(); outlineXZ.forEach(([x, z], i) => { const [px, py] = M(x * (1 - inset), z * (1 - inset)); i ? g.lineTo(px, py) : g.moveTo(px, py); }); g.closePath(); g.clip(); };
const shapeUV = (t) => { t.repeat.set(1 / 15, 1 / 11); t.offset.set(0.5, 0.5); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; return t; };
const RND = (() => { let s = 11; return () => ((s = (s * 16807) % 2147483647) / 2147483647); })();

/** label print (our own design): a satin grey body print, a red band at the insertion end with our mark, "2TB", speed marks.
 *  Drawn upright (insertion end up) on a portrait canvas, then turned into card coordinates. */
function labelTex(mark) {
  return H.canvasTex(CW_, CH_, (g, w, h) => {
    const P = document.createElement("canvas"); P.width = 1100; P.height = 1500; const q = P.getContext("2d");
    q.clearRect(0, 0, 1100, 1500); q.fillStyle = "#151619"; q.fillRect(0, 0, 1100, 1370);           // printed area stops before the grip ridge
    const rb = q.createLinearGradient(0, 0, 0, 300); rb.addColorStop(0, "#d42436"); rb.addColorStop(1, "#b81a2c"); q.fillStyle = rb; q.fillRect(0, 0, 1100, 300);
    if (!/nobrand/.test(location.search)) {   // thumbnails are rendered without the brand (owner rule)
    if (mark) q.drawImage(mark, 90, 60, 180, 180);
      q.fillStyle = "#fff"; q.font = "800 132px Archivo, sans-serif"; q.textBaseline = "alphabetic"; q.fillText("ORBI", 300, 200); }
    q.fillStyle = "#f3f3f3"; q.font = "700 470px Archivo, sans-serif"; q.fillText("2", 90, 900); q.font = "700 170px Archivo, sans-serif"; q.fillText("TB", 380, 900);
    q.font = "700 96px sans-serif"; q.fillStyle = "#e6e6e6"; q.fillText("microSDXC", 90, 1060);
    q.font = "700 92px sans-serif"; q.fillText("V30", 700, 560); q.fillText("A2", 700, 690);
    q.lineWidth = 11; q.strokeStyle = "#e6e6e6"; q.beginPath(); q.moveTo(705, 735); q.lineTo(705, 815); q.quadraticCurveTo(705, 850, 740, 850); q.lineTo(790, 850); q.quadraticCurveTo(825, 850, 825, 815); q.lineTo(825, 735); q.stroke(); q.font = "800 66px sans-serif"; q.fillText("3", 745, 825);
    q.font = "500 44px monospace"; q.fillStyle = "rgba(255,255,255,0.4)"; q.fillText("OR2T-A2612", 90, 1250);
    g.clearRect(0, 0, w, h); g.setTransform(0, -1, 1, 0, 0, h); g.drawImage(P, 0, 0); g.setTransform(1, 0, 0, 1, 0, 0);
  });
}
/** one copper routing layer (alpha = copper): bond fingers along the die edge, bundles of parallel traces with 45° jogs,
 *  vias, a hatched ground pour with clearances; the bottom layer also carries the 8 contact pads' feeds */
function copperTex(seed, bottom) {
  let s = seed; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  return H.canvasTex(CW_, CH_, (g, w, h) => {
    g.fillStyle = "#000"; g.fillRect(0, 0, w, h); g.save(); clipCard(g, 0.02); g.fillStyle = "#fff"; g.strokeStyle = "#fff"; g.lineCap = "round"; g.lineJoin = "round";
    // ground pour (hatched) over part of the layer, with round clearances
    g.save(); g.beginPath(); const [px0, py0] = M(bottom ? -1 : 2.5, -5.5), [px1, py1] = M(7.5, 5.5); g.rect(px0, py0, px1 - px0, py1 - py0); g.clip();
    g.lineWidth = 12; for (let k = -h; k < w; k += 52) { g.beginPath(); g.moveTo(k, 0); g.lineTo(k + h, h); g.stroke(); g.beginPath(); g.moveTo(k + h, 0); g.lineTo(k, h); g.stroke(); }
    g.globalCompositeOperation = "destination-out"; for (let k = 0; k < 70; k++) { g.beginPath(); g.arc(px0 + r() * (px1 - px0), py0 + r() * (py1 - py0), 22 + r() * 14, 0, 7); g.fill(); }
    g.globalCompositeOperation = "source-over"; g.restore();
    // bundles: from a finger row near x = −3.4 mm (the die's pad edge) fanning out to via fields
    for (let b = 0; b < 8; b++) { const n = 4 + Math.floor(r() * 5), z0 = -4.6 + b * 1.15, dir = r() < 0.5 ? -1 : 1, len1 = 0.6 + r() * 1.8, len2 = 1 + r() * 3.5, x0 = bottom ? -5.8 : -3.6;
      for (let i = 0; i < n; i++) { const z = z0 + i * 0.16; let [x, y] = M(x0, z); g.lineWidth = 8 + (bottom ? 3 : 0);
        g.beginPath(); g.moveTo(x, y); x += len1 * PX; g.lineTo(x, y); const j = (dir * (0.5 + i * 0.16)) * PX; x += Math.abs(j); y += j; g.lineTo(x, y); x += (len2 + i * 0.05) * PX; g.lineTo(x, y); g.stroke();
        g.beginPath(); g.arc(x, y, 14, 0, 7); g.fill(); }
      const [fx, fy] = M(x0 - 0.15, z0); g.fillRect(fx - 14, fy - 8, 30, n * 0.16 * PX); }
    // meanders (length-matched lines) + via field
    for (let m = 0; m < 4; m++) { let [x, y] = M(-2 + r() * 6, -4 + r() * 8); g.lineWidth = 9; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 9; k++) { y += (k % 2 ? 1 : -1) * 60; g.lineTo(x, y); x += 26; g.lineTo(x, y); } g.stroke(); }
    for (let k = 0; k < 40; k++) { const [x, y] = M(-6 + r() * 13, -5 + r() * 10); g.beginPath(); g.arc(x, y, 12 + r() * 6, 0, 7); g.fill(); }
    if (bottom) for (let i = 0; i < 8; i++) { const [x, y] = M(-6.9, -4.4 + i * 1.1); g.fillRect(x, y - 0.42 * PX, 2.6 * PX, 0.84 * PX); }
    g.restore();
  });
}
/** the top of a memory die: four planes of cell array, word-line staircases between them, pads along one edge */
export function dieTex() {
  // the top of a NAND die: grey-violet glass over four planes of cell array, each split into a grid of blocks, word-line
  // staircase strips between planes, page-buffer / logic along the pad edge, and the bond-pad row on the −x edge
  return H.canvasTex(2048, 1648, (g, w, h) => {
    g.fillStyle = "#3c3946"; g.fillRect(0, 0, w, h);
    const px = 150, py = 60, gx = 46, pw = (w - px - 60 - gx) / 2, ph = (h - 2 * py - gx) / 2;
    for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) { const x = px + i * (pw + gx), y = py + j * (ph + gx);
      const gr = g.createLinearGradient(x, y, x + pw, y + ph); gr.addColorStop(0, "#5a5670"); gr.addColorStop(1, "#4d4a60"); g.fillStyle = gr; g.fillRect(x, y, pw, ph);
      for (let b = 0; b < 26; b++) { const yy = y + (b * ph) / 26; g.fillStyle = b % 2 ? "rgba(255,255,255,0.035)" : "rgba(0,0,0,0.05)"; g.fillRect(x, yy, pw, ph / 26); g.fillStyle = "rgba(20,18,30,0.55)"; g.fillRect(x, yy, pw, 2); }
      for (let c = 1; c < 6; c++) { g.fillStyle = "rgba(20,18,30,0.5)"; g.fillRect(x + (c * pw) / 6, y, 3, ph); }
      g.fillStyle = "#6e6b80"; g.fillRect(x - 16, y, 12, ph); g.fillRect(x + pw + 4, y, 12, ph);   // word-line staircase strips
      g.fillStyle = "#2f2d39"; g.fillRect(x, y + ph - 14, pw, 14); }                                 // page buffers
    g.fillStyle = "#2b2934"; g.fillRect(70, py, 70, h - 2 * py);   // logic along the pad edge
    g.fillStyle = "rgba(190,185,215,0.22)"; for (let k = 0; k < 2500; k++) g.fillRect(70 + Math.random() * 70, py + Math.random() * (h - 2 * py), 2 + Math.random() * 4, 1 + Math.random() * 3);
    for (let k = 0; k < 36; k++) { const y = 90 + k * ((h - 180) / 36); g.fillStyle = "#8a8aa0"; g.fillRect(14, y - 2, 44, 30); g.fillStyle = "#c9c9d6"; g.fillRect(18, y + 2, 36, 22); }   // aluminium bond pads
  });
}
// gold with fine polishing scratches (bump), used for pads and wires
function scratchTex() { const t = H.canvasTex(512, 512, (g, w, h) => { g.fillStyle = "#808080"; g.fillRect(0, 0, w, h); g.lineWidth = 1;
  for (let k = 0; k < 600; k++) { const x = Math.random() * w, y = Math.random() * h, a = (Math.random() - 0.5) * 0.25, L = 20 + Math.random() * 160; g.strokeStyle = `rgba(${Math.random() < 0.5 ? 255 : 0},${Math.random() < 0.5 ? 255 : 0},${Math.random() < 0.5 ? 255 : 0},0.25)`; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * L, y + Math.sin(a) * L); g.stroke(); } });
  t.colorSpace = THREE.NoColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; }
function grainTex(seed, amp = 40) { const t = H.canvasTex(512, 512, (g, w, h) => { const im = g.createImageData(w, h); let s = seed; for (let i = 0; i < w * h; i++) { s = (s * 16807) % 2147483647; const v = 128 + ((s / 2147483647) - 0.5) * amp; im.data[i * 4] = im.data[i * 4 + 1] = im.data[i * 4 + 2] = v; im.data[i * 4 + 3] = 255; } g.putImageData(im, 0, 0); });
  t.colorSpace = THREE.NoColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; }
/** raised copper routing (real geometry, 18 µm thick): traces as boxes with round joints, vias as rings, bond fingers,
 *  a power plane with round clearances. All in card mm → merged meshes. */
function copperLayer(seed, bottom, mat) {
  let s = seed; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const T = 0.018, geos = [];
  const seg = (x0, z0, x1, z1, w) => { const L = Math.hypot(x1 - x0, z1 - z0); if (L < 1e-4) return; const g = new THREE.BoxGeometry(L, T, w); g.rotateY(-Math.atan2(z1 - z0, x1 - x0)); g.translate((x0 + x1) / 2, T / 2, (z0 + z1) / 2); geos.push(g); };
  const dot = (x, z, rad, h = T) => { const g = new THREE.CylinderGeometry(rad, rad, h, 14); g.translate(x, h / 2, z); geos.push(g); };
  const ring = (x, z, r0, r1) => { const g = new THREE.RingGeometry(r0, r1, 16); g.rotateX(-Math.PI / 2); g.translate(x, T * 1.02, z); geos.push(g); dot(x, z, r1, T); };
  const line = (pts, w) => { for (let i = 0; i + 1 < pts.length; i++) seg(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], w); pts.forEach(([x, z]) => dot(x, z, w / 2)); };
  const inside = (x, z) => x > -7.1 && x < 7.1 && z > -4.6 && z < 5.0;
  // bundles fanning out from the bond-finger row near the die's pad edge
  for (let b = 0; b < 7; b++) { const n = 4 + Math.floor(r() * 4), z0 = -4.2 + b * 1.25, dir = r() < 0.5 ? -1 : 1, l1 = 0.5 + r() * 1.4, l2 = 0.8 + r() * 3.2, x0 = bottom ? -5.8 : -4.75;
    for (let i = 0; i < n; i++) { const z = z0 + i * 0.13, j = dir * (0.4 + i * 0.13); let x = x0; const pts = [[x, z]]; x += l1; pts.push([x, z]); x += Math.abs(j); pts.push([x, z + j]); x += l2 + i * 0.05; pts.push([x, z + j]);
      if (pts.every(([a, c]) => inside(a, c))) { line(pts, 0.05); ring(x, z + j, 0.04, 0.09); } }
    if (!bottom) for (let i = 0; i < n; i++) { const g = new THREE.BoxGeometry(0.16, T, 0.07); g.translate(x0 - 0.08, T / 2, z0 + i * 0.13); geos.push(g); } }
  // length-matched meanders
  for (let m = 0; m < 3; m++) { let x = -1 + r() * 5, z = -3 + r() * 6; const pts = [[x, z]]; for (let k = 0; k < 9; k++) { z += (k % 2 ? 1 : -1) * 0.5; pts.push([x, z]); x += 0.18; pts.push([x, z]); } if (pts.every(([a, c]) => inside(a, c))) line(pts, 0.045); }
  // a copper plane with clearances (real holes), bevelled edges
  { const sh = new THREE.Shape(); const X0 = bottom ? 0.5 : 3.2, X1 = 6.9, Z0 = -4.3, Z1 = 4.3; sh.moveTo(X0, -Z0); sh.lineTo(X1, -Z0); sh.lineTo(X1, -Z1); sh.lineTo(X0, -Z1); sh.closePath();
    for (let k = 0; k < 26; k++) { const h = new THREE.Path(); h.absarc(X0 + 0.3 + r() * (X1 - X0 - 0.6), -(Z0 + 0.3 + r() * (Z1 - Z0 - 0.6)), 0.1 + r() * 0.08, 0, Math.PI * 2, true); sh.holes.push(h); }
    const g = new THREE.ExtrudeGeometry(sh, { depth: T * 0.6, bevelEnabled: true, bevelThickness: T * 0.2, bevelSize: 0.012, bevelSegments: 1, curveSegments: 10 }); g.rotateX(-Math.PI / 2); g.translate(0, T * 0.2, 0); geos.push(g.toNonIndexed()); }
  if (bottom) for (let i = 0; i < 8; i++) { const z = -4.4 + i * 1.1; line([[-4.5, z], [-3.6, z], [-3.2, z + 0.3 * Math.sign(z + 0.01)]], 0.12); ring(-3.2, z + 0.3 * Math.sign(z + 0.01), 0.06, 0.13); }
  const norm = geos.map((g) => { const q = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(q.attributes)) if (!["position", "normal", "uv"].includes(k)) q.deleteAttribute(k); if (!q.attributes.uv) q.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(q.attributes.position.count * 2), 2)); return q; });
  const merged = mergeGeometries(norm); merged.scale(MM, MM, MM);
  const m = new THREE.Mesh(merged, mat); m.castShadow = m.receiveShadow = true; return m;
}
export function buildCard(mark) {
  const G = new THREE.Group(); G.name = "card";
  const ext = (y0, y1, bevel, sc = 1) => { const g = new THREE.ExtrudeGeometry(outline(sc), { depth: (y1 - y0) * 1000 - (bevel ? 2 * bevel : 0), bevelEnabled: !!bevel, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 4, curveSegments: 10 });
    g.rotateX(-Math.PI / 2); g.translate(0, y0 * 1000 + (bevel || 0), 0); g.scale(MM, MM, MM); g.computeVertexNormals(); return g; };
  const flat = (y, sc = 1) => { const g = new THREE.ShapeGeometry(outline(sc), 10); g.rotateX(-Math.PI / 2); g.scale(MM, MM, MM); g.translate(0, y, 0); return g; };
  const scr = scratchTex(), grn = grainTex(5, 60);
  // --- substrate core: BT resin under a green solder mask (bond fingers in gold, test pads), card-shaped, bevelled
  const subTex = shapeUV(H.canvasTex(CW_, CH_, (g, w, h) => { g.fillStyle = "#1f4a33"; g.fillRect(0, 0, w, h);
    g.fillStyle = "rgba(255,255,255,0.045)"; for (let k = 0; k < 9000; k++) g.fillRect(Math.random() * w, Math.random() * h, 2, 2);
    g.fillStyle = "#e1bd63"; for (let k = 0; k < 64; k++) { const [x, y] = M(-4.42 - (k % 2) * 0.14, -3.3 + Math.floor(k / 2) * 0.235); g.fillRect(x, y, 10, 15); }
    for (let k = 0; k < 10; k++) { const [x, y] = M(-6.6 + RND() * 1.2, -4.3 + RND() * 8.3); g.beginPath(); g.arc(x, y, 10, 0, 7); g.fill(); }
    g.fillStyle = "#e9e9e0"; g.font = "600 30px monospace"; const [tx, ty] = M(4.0, 4.6); g.fillText("SD-2T  R2.1", tx, ty); }));
  const subM = new THREE.MeshPhysicalMaterial({ map: subTex, roughness: 0.35, clearcoat: 0.8, clearcoatRoughness: 0.2, bumpMap: grn, bumpScale: 0.002 }), edgeM = new THREE.MeshStandardMaterial({ color: 0x75703f, roughness: 0.65 });
  const sub = new THREE.Mesh(ext(0.02 * MM, SUB.t - 0.02 * MM, 0.012), [subM, edgeM]); sub.castShadow = sub.receiveShadow = true; G.add(sub);
  // --- copper: raised routing on top of the core and under it (they float free in the exploded view)
  const cuMat = new THREE.MeshPhysicalMaterial({ color: 0xe6905a, metalness: 1, roughness: 0.28, bumpMap: scr, bumpScale: 0.0015 });
  const cuTop = new THREE.Group(), cuBot = new THREE.Group();
  cuTop.add(copperLayer(31, false, cuMat)); cuBot.add(copperLayer(7, true, cuMat));
  cuTop.position.y = SUB.t - 0.02 * MM; cuBot.position.y = 0.0; cuTop.userData.y0 = cuTop.position.y; cuBot.userData.y0 = cuBot.position.y; G.add(cuTop, cuBot);
  // --- contacts: 8 gold pads under the insertion end (the two in the middle shorter), bevelled
  const gold = new THREE.MeshPhysicalMaterial({ color: 0xffc461, metalness: 1, roughness: 0.22, bumpMap: scr, bumpScale: 0.0012 });
  const pads = new THREE.Group(); for (let i = 0; i < 8; i++) { const short = i === 3 || i === 4, L = short ? 2.0 : 2.6;
    const p = new THREE.Mesh(new RoundedBoxGeometry(L * MM, 0.025 * MM, 0.82 * MM, 2, 0.01 * MM), gold); p.position.set((-7.15 + (short ? 0.75 : 0) + L / 2) * MM, -0.012 * MM, (-3.85 + i * 1.1) * MM); p.receiveShadow = true; pads.add(p); } G.add(pads);
  // --- passives: 0201 capacitors / resistors (ceramic body, tinned ends, rounded)
  const cerM = new THREE.MeshPhysicalMaterial({ color: 0xa89470, roughness: 0.55, bumpMap: grn, bumpScale: 0.001 }), resM = new THREE.MeshPhysicalMaterial({ color: 0x18181a, roughness: 0.5 }), tinM = new THREE.MeshPhysicalMaterial({ color: 0xd8dade, metalness: 1, roughness: 0.3, bumpMap: scr, bumpScale: 0.001 });
  const passives = new THREE.Group(); G.add(passives);
  [[-6.3, 2.2, 0, 0], [-6.3, 3.0, 0, 0], [-5.8, 4.3, 1, 1], [-4.3, -4.3, 0, 0], [-3.7, -4.3, 0, 0], [5.6, -4.2, 1, 0], [6.2, -3.6, 0, 1], [6.0, 4.2, 0, 0], [6.6, -1.0, 1, 1]].forEach(([x, z, k, rot]) => {
    const c = new THREE.Group(); const L = 0.6 * MM, Wd = 0.3 * MM, T = 0.26 * MM;
    const body = new THREE.Mesh(new RoundedBoxGeometry(L * 0.72, T * 0.98, Wd * 0.98, 2, 0.02 * MM), k ? resM : cerM); body.position.y = T / 2; c.add(body);
    for (const sx of [-1, 1]) { const e = new THREE.Mesh(new RoundedBoxGeometry(L * 0.17, T, Wd, 2, 0.03 * MM), tinM); e.position.set(sx * L * 0.415, T / 2, 0); c.add(e); }
    c.position.set(x * MM, SUB.t, z * MM); c.rotation.y = rot ? Math.PI / 2 : 0; c.traverse((o) => (o.castShadow = o.receiveShadow = true)); passives.add(c); });
  // --- moulding compound: matte black epoxy body (0.7 mm) + the grip ridge at the back (1.0 mm); printed label on top
  const bodyM = new THREE.MeshPhysicalMaterial({ color: 0x141517, roughness: 0.62, bumpMap: grn, bumpScale: 0.0015, transparent: true, opacity: 1 });
  const body = new THREE.Group();
  const bm = new THREE.Mesh(ext(SUB.t, CARD.T, 0.05), bodyM); bm.castShadow = bm.receiveShadow = true; body.add(bm);
  const ridgeZ0 = -5.5, ridgeZ1 = 5.5;
  const rg = new THREE.Mesh(new RoundedBoxGeometry((7.5 - 6.35) * MM, (CARD.RIDGE - CARD.T + 0.1 * MM), (ridgeZ1 - ridgeZ0 - 0.1) * MM, 3, 0.12 * MM), bodyM);
  rg.position.set(((6.35 + 7.5) / 2 - 0.03) * MM, CARD.T + (CARD.RIDGE - CARD.T - 0.1 * MM) / 2, 0); rg.castShadow = rg.receiveShadow = true; body.add(rg); G.add(body);
  const lab = new THREE.Mesh(flat(0, 0.985), new THREE.MeshPhysicalMaterial({ map: shapeUV(labelTex(mark)), roughness: 0.42, clearcoat: 0.3, clearcoatRoughness: 0.35, transparent: true, alphaTest: 0.02 }));
  lab.position.set(0, CARD.T + 0.004 * MM, 0); G.add(lab); lab.userData.y0 = lab.position.y;
  // --- inside: controller, die stack, bond wires
  const IN = new THREE.Group(); IN.name = "inside"; G.add(IN);
  const sideM = new THREE.MeshStandardMaterial({ color: 0x8d8f98, roughness: 0.3, metalness: 0.7 });
  const dafM = new THREE.MeshStandardMaterial({ color: 0x2c2a26, roughness: 0.85 });
  const dtex = dieTex(), dies = [];
  for (let k = 0; k < DIE.n; k++) {
    const dieM = new THREE.MeshPhysicalMaterial({ map: dtex, roughness: 0.1, metalness: 0.55, iridescence: 0.75, iridescenceIOR: 1.9, iridescenceThicknessRange: [260 + 25 * k, 560 + 40 * k], clearcoat: 0.7, clearcoatRoughness: 0.08 });
    const d = new THREE.Group(); d.name = "die" + k;
    const si = new THREE.Mesh(new RoundedBoxGeometry(DIE.L, DIE.t, DIE.W, 2, 4 * UM), [sideM, sideM, dieM, sideM, sideM, sideM]);
    si.geometry.clearGroups(); si.material = dieM; si.position.y = DIE.t / 2; si.castShadow = si.receiveShadow = true; d.add(si);
    // box UVs on a RoundedBox: give the top face the die texture by planar mapping
    { const pa = si.geometry.attributes.position, uv = si.geometry.attributes.uv; for (let i = 0; i < pa.count; i++) uv.setXY(i, pa.getX(i) / DIE.L + 0.5, 0.5 - pa.getZ(i) / DIE.W); uv.needsUpdate = true; }
    const daf = new THREE.Mesh(new THREE.BoxGeometry(DIE.L * 0.998, DIE.daf, DIE.W * 0.998), dafM); daf.position.y = -DIE.daf / 2; d.add(daf);
    d.position.set(dieX(k), dieY(k), 0.3 * MM); d.userData = { k, base: dieY(k) }; IN.add(d); dies.push(d); }
  const ctlM = new THREE.MeshPhysicalMaterial({ color: 0x3e3a4e, roughness: 0.12, metalness: 0.5, iridescence: 0.6, iridescenceIOR: 1.8, clearcoat: 0.7 });
  const ctl = new THREE.Mesh(new RoundedBoxGeometry(1.5 * MM, 0.08 * MM, 1.7 * MM, 2, 6 * UM), ctlM);
  ctl.position.set(-6.05 * MM, SUB.y0 + SUB.t + 0.04 * MM, -3.0 * MM); ctl.castShadow = ctl.receiveShadow = true; IN.add(ctl); ctl.userData.y0 = ctl.position.y;
  const wires = []; const wireM = new THREE.MeshPhysicalMaterial({ color: 0xffcf6a, metalness: 1, roughness: 0.18 });
  for (let k = 0; k < DIE.n; k++) for (let i = 0; i < 18; i++) {
    const z = 0.3 * MM - DIE.W / 2 + (i + 0.5) * (DIE.W / 18), x0 = dieX(k) - DIE.L / 2 + 0.06 * MM, y0 = dieY(k) + DIE.t, x1 = DIE.x0 - DIE.L / 2 - 0.32 * MM - 0.025 * MM * k, y1 = SUB.y0 + SUB.t;
    const c = new THREE.CubicBezierCurve3(V(x0, y0, z), V(x0 - 0.02 * MM, y0 + 0.1 * MM, z), V(x1 + 0.12 * MM, y1 + 0.14 * MM, z), V(x1, y1, z));
    const w = new THREE.Mesh(new THREE.TubeGeometry(c, 24, 12.5 * UM, 8), wireM); w.castShadow = true; w.userData = { k }; IN.add(w); wires.push(w); }
  G.userData = { body, lab, pads, IN, dies, ctl, sub, wires, bodyM, cuTop, cuBot, passives };
  return G;
}
/** split the card into its parts along +y (0 = assembled, 1 = fully apart): contacts drop, chips spread, cap and label rise */
export function explodeCard(card, k, tilt = 0) {
  const { body, lab, pads, dies, ctl, wires, cuTop, cuBot, passives, sub } = card.userData;
  pads.position.y = -k * 2.4 * MM; cuBot.position.y = cuBot.userData.y0 - k * 1.3 * MM; sub.position.y = 0;
  cuTop.position.y = cuTop.userData.y0 + k * 1.2 * MM; passives.position.y = k * 2.0 * MM; ctl.position.y = ctl.userData.y0 + k * 2.0 * MM;
  dies.forEach((d, i) => { d.position.y = d.userData.base + k * (3.0 + i * 0.95) * MM; d.rotation.z = k * tilt * (i - 3.5) * 0.004; });
  wires.forEach((w) => { w.visible = k < 0.015; });
  body.position.y = k * 12.5 * MM; lab.position.y = lab.userData.y0 + k * 14.5 * MM;
}
/** the body as x-ray glass: 0 = solid card, 1 = clear with a soft rim (the inside shows) */
export function xray(card, k) {
  const { bodyM, lab } = card.userData; bodyM.opacity = 1 - 0.86 * k; bodyM.depthWrite = k < 0.5;
  bodyM.color.setRGB(0.08 + 0.3 * k, 0.085 + 0.34 * k, 0.095 + 0.42 * k); bodyM.roughness = 0.62 - 0.45 * k;
  lab.material.opacity = 1 - k; lab.visible = k < 0.99;
}
