// A 2 TB microSD card at real size (metres), built from code: the moulded body with its printed label and the eight gold
// contacts, and inside it the real package: a thin substrate with gold traces, a controller die, and a staircase stack of
// memory dies (40 µm silicon + 10 µm die-attach film each), every die wire-bonded to the substrate with gold wire.
// Card frame: x = length (15 mm, contacts at −x), z = width (11 mm), y = up (1.0 mm thick). Origin = card centre, bottom face.
import { THREE, H } from "./kit/hd.js";
const { V } = H;
export const MM = 0.001, UM = 1e-6, NM = 1e-9;
export const CARD = { L: 15 * MM, W: 11 * MM, T: 1.0 * MM };
export const SUB = { y0: 0, t: 0.2 * MM };                               // substrate (the card's bottom; contacts under it)
export const DIE = { L: 9.2 * MM, W: 7.4 * MM, t: 40 * UM, daf: 10 * UM, n: 8, step: 0.11 * MM, x0: 1.3 * MM };
export const dieY = (k) => SUB.y0 + SUB.t + k * (DIE.t + DIE.daf) + DIE.daf;   // bottom of die k (0 = lowest)
export const dieX = (k) => DIE.x0 - k * DIE.step;                               // staircase: each die steps back to expose its pads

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
    const gr = q.createLinearGradient(0, 0, 0, 1500); gr.addColorStop(0, "#5f6166"); gr.addColorStop(1, "#4a4c51"); q.fillStyle = gr; q.fillRect(0, 0, 1100, 1500);
    const rb = q.createLinearGradient(0, 0, 0, 420); rb.addColorStop(0, "#e3283e"); rb.addColorStop(1, "#c41a2f"); q.fillStyle = rb; q.fillRect(0, 0, 1100, 420);
    if (mark) q.drawImage(mark, 110, 120, 200, 200);
    q.fillStyle = "#fff"; q.font = "800 150px Archivo, sans-serif"; q.textBaseline = "alphabetic"; q.fillText("ORBI", 340, 280);
    q.font = "600 64px sans-serif"; q.fillStyle = "rgba(255,255,255,0.85)"; q.fillText("micro SD card", 345, 365);
    q.fillStyle = "#f1f1f1"; q.font = "300 520px sans-serif"; q.fillText("2", 110, 1080); q.font = "500 150px sans-serif"; q.fillText("TB", 400, 1080);
    q.font = "700 110px sans-serif"; q.fillStyle = "#e8e8e8"; q.fillText("XC", 700, 760); q.fillText("V30", 700, 900); q.fillText("A2", 700, 1050);
    q.lineWidth = 12; q.strokeStyle = "#e8e8e8"; q.beginPath(); q.moveTo(905, 960); q.lineTo(905, 1040); q.quadraticCurveTo(905, 1075, 940, 1075); q.lineTo(990, 1075); q.quadraticCurveTo(1025, 1075, 1025, 1040); q.lineTo(1025, 960); q.stroke(); q.font = "800 70px sans-serif"; q.fillText("3", 945, 1050);
    q.font = "600 46px monospace"; q.fillStyle = "rgba(255,255,255,0.45)"; q.fillText("0R-2T-2612", 110, 1400);
    q.fillStyle = "rgba(255,255,255,0.03)"; for (let k = 0; k < 9000; k++) q.fillRect(Math.random() * 1100, Math.random() * 1500, 2, 2);
    g.setTransform(0, -1, 1, 0, 0, h); g.drawImage(P, 0, 0); g.setTransform(1, 0, 0, 1, 0, 0);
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
  return H.canvasTex(2048, 1648, (g, w, h) => {
    g.fillStyle = "#14161c"; g.fillRect(0, 0, w, h);
    const px = 90, py = 70, gx = 40, pw = (w - 2 * px - gx) / 2, ph = (h - 2 * py - gx - 120) / 2;
    for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) { const x = px + i * (pw + gx), y = py + 120 + j * (ph + gx);
      const gr = g.createLinearGradient(x, y, x + pw, y + ph); gr.addColorStop(0, "#5b3f9e"); gr.addColorStop(0.45, "#2f7d6a"); gr.addColorStop(0.75, "#4a6fb8"); gr.addColorStop(1, "#7a3f92"); g.fillStyle = gr; g.fillRect(x, y, pw, ph);
      g.strokeStyle = "rgba(220,230,255,0.10)"; g.lineWidth = 1; for (let k = 0; k < pw; k += 3) { g.beginPath(); g.moveTo(x + k, y); g.lineTo(x + k, y + ph); g.stroke(); }
      g.fillStyle = "rgba(0,0,0,0.35)"; for (let k = 0; k < 16; k++) g.fillRect(x, y + (k * ph) / 16, pw, 2);
      g.fillStyle = "#6c6f78"; g.fillRect(x - 18, y, 14, ph); g.fillRect(x + pw + 4, y, 14, ph); }
    g.fillStyle = "#2a2d36"; g.fillRect(px, py, w - 2 * px, 90);   // periphery logic
    g.fillStyle = "rgba(160,170,190,0.25)"; for (let k = 0; k < 2000; k++) g.fillRect(px + Math.random() * (w - 2 * px), py + Math.random() * 90, 3, 1 + Math.random() * 4);
    g.fillStyle = "#c9a24a"; for (let k = 0; k < 40; k++) g.fillRect(20, 120 + k * ((h - 200) / 40), 34, 22);   // bond pads (−x edge)
  });
}

export function buildCard(mark) {
  const G = new THREE.Group(); G.name = "card";
  const ext = (y0, y1, bevel, sc = 1) => { const g = new THREE.ExtrudeGeometry(outline(sc), { depth: (y1 - y0) * 1000 - (bevel ? 0.1 : 0), bevelEnabled: !!bevel, bevelThickness: 0.05, bevelSize: bevel ? 0.05 : 0, bevelSegments: 3, curveSegments: 8 });
    g.rotateX(-Math.PI / 2); g.translate(0, y0 * 1000 + (bevel ? 0.05 : 0), 0); g.scale(MM, MM, MM); g.computeVertexNormals(); return g; };
  const flat = (y, sc = 1) => { const g = new THREE.ShapeGeometry(outline(sc), 8); g.rotateX(-Math.PI / 2); g.scale(MM, MM, MM); g.translate(0, y, 0); return g; };
  // --- substrate core: BT resin with a green solder mask on top (gold bond fingers, test pads), card-shaped
  const subTex = shapeUV(H.canvasTex(CW_, CH_, (g, w, h) => { g.fillStyle = "#1c4a32"; g.fillRect(0, 0, w, h);
    g.fillStyle = "rgba(10,30,18,0.5)"; for (let k = 0; k < 40; k++) { const [x, y] = M(-6 + RND() * 12, -5 + RND() * 10); g.fillRect(x, y, 30 + RND() * 300, 6); }
    g.fillStyle = "#e3c06a"; for (let k = 0; k < 64; k++) { const [x, y] = M(-3.75 - (k % 2) * 0.12, -4.1 + Math.floor(k / 2) * 0.24); g.fillRect(x, y, 9, 14); }
    for (let k = 0; k < 14; k++) { const [x, y] = M(-6.4 + RND() * 1.4, -4.5 + RND() * 8.5); g.beginPath(); g.arc(x, y, 9, 0, 7); g.fill(); }
    g.fillStyle = "rgba(255,255,255,0.05)"; for (let k = 0; k < 7000; k++) g.fillRect(Math.random() * w, Math.random() * h, 2, 2); }));
  const subM = new THREE.MeshPhysicalMaterial({ map: subTex, roughness: 0.36, clearcoat: 0.8, clearcoatRoughness: 0.18 }), edgeM = new THREE.MeshStandardMaterial({ color: 0x6b6a3a, roughness: 0.6 });
  const sub = new THREE.Mesh(ext(0.03 * MM, SUB.t - 0.02 * MM, false), [subM, edgeM]); sub.castShadow = sub.receiveShadow = true; G.add(sub);
  // --- the two copper layers (exploded they float free as orange lace; assembled they sit under / in the core)
  const cuM = (tex) => new THREE.MeshPhysicalMaterial({ color: 0xf0a060, metalness: 1, roughness: 0.26, alphaMap: shapeUV(tex), alphaTest: 0.5, alphaToCoverage: true, side: THREE.DoubleSide });
  const cuTop = new THREE.Group(), cuBot = new THREE.Group();
  for (const [grp, tex, y] of [[cuBot, copperTex(7, true), 0.015 * MM], [cuTop, copperTex(31, false), SUB.t - 0.012 * MM]]) { const m = cuM(tex);
    const a = new THREE.Mesh(flat(0), m), b2 = new THREE.Mesh(flat(-0.016 * MM), m); a.castShadow = b2.castShadow = true; grp.add(a, b2); grp.position.y = y; grp.userData.y0 = y; G.add(grp); }
  // --- contacts: 8 gold pads under the insertion end
  const gold = new THREE.MeshPhysicalMaterial({ color: 0xffc35a, metalness: 1, roughness: 0.2 });
  const pads = new THREE.Group(); for (let i = 0; i < 8; i++) { const p = new THREE.Mesh(new THREE.BoxGeometry(2.6 * MM, 0.02 * MM, 0.84 * MM), gold); p.position.set(-5.6 * MM, -0.011 * MM, (-4.4 + i * 1.1) * MM); pads.add(p); } G.add(pads);
  // --- passives: 0201-size capacitors and resistors on the substrate (ceramic body, tinned ends)
  const cerM = new THREE.MeshPhysicalMaterial({ color: 0xb8a27a, roughness: 0.55 }), resM = new THREE.MeshPhysicalMaterial({ color: 0x1d1d1f, roughness: 0.5 }), tinM = new THREE.MeshPhysicalMaterial({ color: 0xd8dade, metalness: 1, roughness: 0.25 });
  const passives = new THREE.Group(); G.add(passives);
  [[-6.3, 2.2, 0], [-6.3, 3.0, 0], [-5.6, 4.2, 1], [-4.2, -4.9, 0], [-3.6, -4.9, 0], [5.8, -4.6, 1], [6.3, -3.9, 0], [6.3, 4.4, 0], [-6.6, -1.0, 1]].forEach(([x, z, k], i) => {
    const c = new THREE.Group(); const L = 0.6 * MM, Wd = 0.3 * MM, T = 0.26 * MM;
    const body = new THREE.Mesh(new THREE.BoxGeometry(L * 0.7, T, Wd), k ? resM : cerM); body.position.y = T / 2; c.add(body);
    for (const sx of [-1, 1]) { const e = new THREE.Mesh(new THREE.BoxGeometry(L * 0.16, T * 1.02, Wd * 1.02), tinM); e.position.set(sx * L * 0.42, T / 2, 0); c.add(e); }
    c.position.set(x * MM, SUB.t, z * MM); c.rotation.y = (i % 3) * Math.PI / 2 * 0.0 + (i === 2 ? Math.PI / 2 : 0); c.traverse((o) => (o.castShadow = true)); passives.add(c); });
  // --- the moulded epoxy cap over everything (the body you hold) + the printed label skin on it
  const bodyM = new THREE.MeshPhysicalMaterial({ color: 0x55575c, roughness: 0.55, clearcoat: 0.2, clearcoatRoughness: 0.5, sheen: 0.2, sheenColor: new THREE.Color(0x888888), transparent: true, opacity: 1 });
  const body = new THREE.Mesh(ext(SUB.t, CARD.T, true), bodyM); body.castShadow = true; G.add(body);
  const lab = new THREE.Mesh(flat(0, 0.985), new THREE.MeshPhysicalMaterial({ map: shapeUV(labelTex(mark)), roughness: 0.5, clearcoat: 0.35, clearcoatRoughness: 0.35, transparent: true }));
  lab.position.set(0, CARD.T + 0.006 * MM, 0); G.add(lab); lab.userData.y0 = lab.position.y;
  // --- inside: controller, die stack, bond wires
  const IN = new THREE.Group(); IN.name = "inside"; G.add(IN);
  const dieM = new THREE.MeshPhysicalMaterial({ map: dieTex(), roughness: 0.3, metalness: 0.2, iridescence: 1, iridescenceIOR: 2.0, iridescenceThicknessRange: [320, 880], clearcoat: 0.6 });
  const sideM = new THREE.MeshStandardMaterial({ color: 0x8d919a, roughness: 0.28, metalness: 0.7 });
  const dafM = new THREE.MeshStandardMaterial({ color: 0x2c2a26, roughness: 0.9 });
  const dies = [];
  for (let k = 0; k < DIE.n; k++) {
    const d = new THREE.Group(); d.name = "die" + k;
    const si = new THREE.Mesh(new THREE.BoxGeometry(DIE.L, DIE.t, DIE.W), [sideM, sideM, dieM, sideM, sideM, sideM]); si.position.y = DIE.t / 2; si.castShadow = si.receiveShadow = true; d.add(si);
    const daf = new THREE.Mesh(new THREE.BoxGeometry(DIE.L, DIE.daf, DIE.W), dafM); daf.position.y = -DIE.daf / 2; d.add(daf);
    d.position.set(dieX(k), dieY(k), 0.3 * MM); d.userData = { k, base: dieY(k) }; IN.add(d); dies.push(d); }
  const ctl = new THREE.Mesh(new THREE.BoxGeometry(1.9 * MM, 0.08 * MM, 1.9 * MM), [sideM, sideM, new THREE.MeshPhysicalMaterial({ color: 0x3a3550, roughness: 0.2, metalness: 0.4, iridescence: 1, iridescenceIOR: 1.7 }), sideM, sideM, sideM]);
  ctl.position.set(-5.0 * MM, SUB.y0 + SUB.t + 0.04 * MM, -3.9 * MM); ctl.castShadow = true; IN.add(ctl); ctl.userData.y0 = ctl.position.y;
  const wires = []; const wireM = new THREE.MeshPhysicalMaterial({ color: 0xffcf6a, metalness: 1, roughness: 0.18 });
  for (let k = 0; k < DIE.n; k++) for (let i = 0; i < 18; i++) {
    const z = 0.3 * MM - DIE.W / 2 + (i + 0.5) * (DIE.W / 18), x0 = dieX(k) - DIE.L / 2 + 0.06 * MM, y0 = dieY(k) + DIE.t, x1 = DIE.x0 - DIE.L / 2 - 0.55 * MM - 0.02 * MM * k, y1 = SUB.y0 + SUB.t;
    const c = new THREE.CubicBezierCurve3(V(x0, y0, z), V(x0, y0 + 0.08 * MM, z), V(x1 + 0.1 * MM, y1 + 0.12 * MM, z), V(x1, y1, z));
    const w = new THREE.Mesh(new THREE.TubeGeometry(c, 14, 12.5 * UM, 6), wireM); w.userData = { k }; IN.add(w); wires.push(w); }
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
  const { bodyM, lab } = card.userData; bodyM.opacity = 1 - 0.9 * k; bodyM.depthWrite = k < 0.5; bodyM.color.setRGB(0.11 + 0.25 * k, 0.115 + 0.3 * k, 0.125 + 0.4 * k);
  lab.material.opacity = 1 - k; lab.visible = k < 0.99;
}
