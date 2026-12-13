// Pieces of the film. Licensed: pump, canopy, shop, restrooms and price sign (Elbolilloduro, "Gas station Props", CC BY);
// ten cars ("Generic passenger car pack", comrade1280, CC BY); pickup (DanielZhabotinsky, CC BY); school bus
// ("Generic civil service vehicles pack", comrade1280, CC BY); EV charger (LagzDesign, CC BY); cowboy hat (wolfgar74, CC BY).
// Built here at real size: underground fuel tank + pipe + submersible pump, travel center, big canopies, car wash tunnel,
// highway signs, billboard, flagpole + Texas flag, football field.
import { THREE, H, RoundedBoxGeometry } from "./kit/hd.js";
import * as W from "./world.js";
const { V } = H;
const { MAT } = W;

// ---------- split a merged model by boxes [x0,x1,z0,z1] (world, after load) ----------
export function splitByBox(root, boxes, skip = /cylinder/i) {
  root.updateMatrixWorld(true);
  const out = boxes.map(() => new Map());
  root.traverse((m) => {
    if (!m.isMesh || skip.test(m.name)) return; const g = W.floatGeo(m.geometry); g.applyMatrix4(m.matrixWorld);
    const p = g.attributes.position, n = p.count / 3; const keep = boxes.map(() => []);
    for (let i = 0; i < n; i++) { const cx = (p.getX(3 * i) + p.getX(3 * i + 1) + p.getX(3 * i + 2)) / 3, cz = (p.getZ(3 * i) + p.getZ(3 * i + 1) + p.getZ(3 * i + 2)) / 3;
      const k = boxes.findIndex((b) => cx >= b[0] && cx <= b[1] && cz >= b[2] && cz <= b[3]); if (k >= 0) keep[k].push(i); }
    keep.forEach((ids, k) => { if (!ids.length) return; const ng = new THREE.BufferGeometry();
      for (const [name, a] of Object.entries(g.attributes)) { const arr = new a.array.constructor(ids.length * 3 * a.itemSize);
        ids.forEach((tri, j) => { for (let v = 0; v < 3; v++) for (let c = 0; c < a.itemSize; c++) arr[(j * 3 + v) * a.itemSize + c] = a.array[(tri * 3 + v) * a.itemSize + c]; });
        ng.setAttribute(name, new THREE.BufferAttribute(arr, a.itemSize, a.normalized)); }
      const b = boxes[k]; ng.translate(-(b[0] + b[1]) / 2, 0, -(b[2] + b[3]) / 2);
      const l = out[k].get(m.material) || []; l.push(ng); out[k].set(m.material, l); });
  });
  return out.map((mp) => { const grp = new THREE.Group(); for (const [mat, gs] of mp) { const mm = new THREE.Mesh(W.mergeGeo(gs), mat); mm.castShadow = mm.receiveShadow = true; grp.add(mm); } return grp; });
}

// ---------- the station kit ----------
export async function stationKit() {
  const raw = await W.load("kit/models/gas/props.glb");
  // own signs instead of the model's made-up brand: price sign face and the canopy logo
  raw.traverse((o) => { if (!o.isMesh) return; const n = (o.material.name || "").toLowerCase();
    if (n === "6twelve_sign" || n === "6twelve.001") { o.material = o.material.clone(); o.material.map = priceTex(); o.material.emissiveMap = o.material.map; o.material.emissive = new THREE.Color(0x777777); } });
  const [shop, bath, canopy, pump, sign] = splitByBox(raw, [[-28.5, -14.5, -14.5, 2.5], [-12.5, -3.6, -15, -8.8], [-3.5, 20.5, -14.5, 3.5], [-10.7, -9.3, -0.5, 0.4], [-8, -4.7, -0.7, 0.2]]);
  return { shop, bath, canopy, pump, sign };
}
function priceTex() {
  return W.signTex(512, 1024, (g, w, h) => {
    g.fillStyle = "#16191d"; g.fillRect(0, 0, w, h);
    g.fillStyle = "#f4f1ea"; g.fillRect(24, 24, w - 48, 380); g.fillStyle = "#b3261e"; g.font = "900 150px Arial"; g.textAlign = "center"; g.fillText("GAS", w / 2, 230);
    g.fillStyle = "#1d3557"; g.font = "800 56px Arial"; g.fillText("FOOD · RESTROOMS", w / 2, 330);
    const rows = [["REGULAR", "2.79"], ["PREMIUM", "3.29"], ["DIESEL", "3.49"]];
    rows.forEach(([a, b], i) => { const y = 470 + i * 170; g.fillStyle = "#0b0d10"; g.fillRect(24, y, w - 48, 140); g.fillStyle = "#e9e6df"; g.font = "700 44px Arial"; g.textAlign = "left"; g.fillText(a, 44, y + 86);
      g.fillStyle = "#ff8a2a"; g.font = "700 84px Arial"; g.textAlign = "right"; g.fillText(b, w - 44, y + 104); });
  });
}

// ---------- cars ----------
const CARC = { compact: [-4.09, 5.66], coupe: [-6.1, 1.99], hatch: [-3.88, -5.45], minivan: [-6.33, -2.05], offroad: [6.1, 1.95], pickup: [0, -6.51], sedan: [0, 6.69], sport: [3.98, -5.48], suv: [5.88, -1.94], wagon: [3.8, 5.15] };
export async function carKit() {
  const raw = await W.load("kit/models/gas/cars.glb");
  const names = Object.keys(CARC), grp = W.splitByCentres(raw, names.map((k) => CARC[k]), 3.4);
  const flips = window.CARFLIP || { offroad: 1, sedan: 1, sport: 1, suv: 1, wagon: 1 };
  const out = {}; names.forEach((k, i) => { const a = W.alongX(grp[i], !!flips[k]); out[k] = wheelify(W.fit(a)); });
  return out;
}

/** cut a car's wheel meshes (material /wheel|tire/) into 4 wheels, each on its own pivot "wheel" at its hub, so they can
 *  roll: spin(car, metres) turns them by distance / radius. Works on the fitted group (car length along +x, axle along z). */
export function wheelify(car, test = /^whe|tire/i) {
  car.updateMatrixWorld(true); const inv = car.matrixWorld.clone().invert(), meshes = [];
  car.traverse((m) => { if (m.isMesh && test.test(m.material.name || "")) meshes.push(m); });
  if (!meshes.length) return car;
  const c = new THREE.Box3().setFromObject(car, true).getCenter(V()); const quads = [0, 1, 2, 3].map(() => new Map());
  for (const m of meshes) { const g = W.floatGeo(m.geometry); g.applyMatrix4(inv.clone().multiply(m.matrixWorld)); const p = g.attributes.position, n = p.count / 3, keep = [[], [], [], []];
    for (let i = 0; i < n; i++) { const x = (p.getX(3 * i) + p.getX(3 * i + 1) + p.getX(3 * i + 2)) / 3, z = (p.getZ(3 * i) + p.getZ(3 * i + 1) + p.getZ(3 * i + 2)) / 3; keep[(x > c.x ? 1 : 0) + (z > c.z ? 2 : 0)].push(i); }
    keep.forEach((ids, q) => { if (!ids.length) return; const ng = new THREE.BufferGeometry();
      for (const [name, a] of Object.entries(g.attributes)) { const arr = new Float32Array(ids.length * 3 * a.itemSize);
        ids.forEach((tri, j) => { for (let v = 0; v < 3; v++) for (let k = 0; k < a.itemSize; k++) arr[(j * 3 + v) * a.itemSize + k] = a.getComponent(tri * 3 + v, k); });
        ng.setAttribute(name, new THREE.BufferAttribute(arr, a.itemSize)); }
      const l = quads[q].get(m.material) || []; l.push(ng); quads[q].set(m.material, l); });
    m.parent.remove(m); }
  for (const q of quads) { if (!q.size) continue; const gs = []; for (const [mat, l] of q) gs.push([mat, W.mergeGeo(l)]);
    const b = new THREE.Box3(); for (const [, g] of gs) { g.computeBoundingBox(); b.union(g.boundingBox); } const hub = b.getCenter(V());
    const piv = new THREE.Group(); piv.name = "wheel"; piv.position.copy(hub); piv.userData.r = (b.max.y - b.min.y) / 2; car.add(piv);
    for (const [mat, g] of gs) { g.translate(-hub.x, -hub.y, -hub.z); const mm = new THREE.Mesh(g, mat); mm.castShadow = mm.receiveShadow = true; piv.add(mm); } }
  return car;
}
/** roll a car's wheels by the distance it has driven (metres, forward = +x of the car) */
export function spin(car, dist) { car.traverse((o) => { if (o.name === "wheel") o.rotation.z = -dist / Math.max(0.2, o.userData.r); }); }

// ---------- underground fuel tank: double-wall steel, 3.0 m Ø × 10.7 m (≈ 20,000 US gal, 75.6 m³), top 1.2 m below grade ----------
export function tank() {
  const g = new THREE.Group(); const R = 1.5, L = 10.7;
  const body = new THREE.Mesh(new THREE.CylinderGeometry(R, R, L - 2 * 0.45, 48, 1, true), MAT.tankSteel); body.rotation.z = Math.PI / 2; g.add(body);
  for (const s of [-1, 1]) { const cap = new THREE.Mesh(new THREE.SphereGeometry(R, 48, 16, 0, Math.PI * 2, 0, Math.PI / 2), MAT.tankSteel); cap.scale.set(1, 0.3, 1); cap.rotation.z = -s * Math.PI / 2; cap.position.x = s * (L / 2 - 0.45); g.add(cap); }
  for (let i = -4; i <= 4; i++) { const rib = new THREE.Mesh(new THREE.TorusGeometry(R + 0.015, 0.03, 8, 48), MAT.tankSteel); rib.rotation.y = Math.PI / 2; rib.position.x = i * 1.1; g.add(rib); }
  // fuel inside (level 0..1 shown through the cut) + submersible turbine pump on its riser
  const fuel = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.97, R * 0.97, L - 1.0, 48, 1, false, 0, Math.PI * 2), MAT.fuel.clone()); fuel.rotation.z = Math.PI / 2; fuel.material.emissiveIntensity = 0.35; fuel.scale.set(0.97, 1, 0.97); g.add(fuel);
  const riser = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.9, 16), MAT.galv); riser.position.set(-3.2, 0.2, 0); g.add(riser);
  const motor = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.7, 20), MAT.steel); motor.position.set(-3.2, -1.05, 0); g.add(motor);
  const manhole = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.6, 32), MAT.galv); manhole.position.set(-3.2, R + 0.25, 0); g.add(manhole);
  g.traverse((m) => { if (m.isMesh) { m.castShadow = m.receiveShadow = true; } });
  g.userData = { R, L, fuel, motor, riser };
  return g;
}
/** a pipe along a polyline of points (tube) */
export function pipe(pts, r = 0.05, mat = MAT.galv) { const c = new THREE.CatmullRomCurve3(pts, false, "catmullrom", 0.05); const m = new THREE.Mesh(new THREE.TubeGeometry(c, 64, r, 12, false), mat); m.castShadow = true; return Object.assign(m, { curve: c }); }

// ---------- a long canopy over a row of pump islands (galvanised columns, white fascia with a red band, lit underside) ----------
export function bigCanopy(len, dep = 14) {
  const g = new THREE.Group(); const hgt = 5.6;
  const roof = new THREE.Mesh(new RoundedBoxGeometry(len, 1.0, dep, 2, 0.08), new THREE.MeshStandardMaterial({ color: 0xc4c7ca, roughness: 0.7 })); roof.position.y = hgt + 0.5; g.add(roof);
  const band = new THREE.Mesh(new THREE.BoxGeometry(len + 0.06, 0.26, dep + 0.06), new THREE.MeshStandardMaterial({ color: 0xb3261e, roughness: 0.5 })); band.position.y = hgt + 0.42; g.add(band);
  const under = new THREE.Mesh(new THREE.PlaneGeometry(len - 0.2, dep - 0.2), new THREE.MeshStandardMaterial({ color: 0xdedede, emissive: 0x3a3a36, roughness: 0.9 })); under.rotation.x = Math.PI / 2; under.position.y = hgt - 0.01; g.add(under);
  const lights = new THREE.InstancedMesh(new THREE.BoxGeometry(1.2, 0.06, 0.6), new THREE.MeshStandardMaterial({ color: 0xf4f4ee, emissive: 0xffffff, emissiveIntensity: 0.35 }), Math.floor(len / 4) * 2);
  const o = new THREE.Object3D(); let k = 0; for (let i = 0; i < Math.floor(len / 4); i++) for (const s of [-1, 1]) { o.position.set(-len / 2 + 2 + i * 4, hgt - 0.04, s * dep * 0.25); o.updateMatrix(); lights.setMatrixAt(k++, o.matrix); } g.add(lights);
  const ncol = Math.max(2, Math.round(len / 12) + 1);
  for (let i = 0; i < ncol; i++) { const c = new THREE.Mesh(new THREE.BoxGeometry(0.5, hgt, 0.5), MAT.galv); c.position.set(-len / 2 + 2 + (i * (len - 4)) / (ncol - 1), hgt / 2, 0); g.add(c); }
  g.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
  return g;
}

// ---------- the travel center: 120 m × 58 m (≈ 75,000 sq ft), 9 m high, stone base, glass entrance, sign ----------
export function travelCenter(w = 120, d = 58) {
  const g = new THREE.Group(); const hgt = 9;
  const wallM = new THREE.MeshStandardMaterial({ color: 0xe8dcc4, roughness: 0.85 });
  const stoneM = W.pbrConcrete(w, 2.4);
  const box = new THREE.Mesh(new THREE.BoxGeometry(w, hgt, d), wallM); box.position.y = hgt / 2; g.add(box);
  const base = new THREE.Mesh(new THREE.BoxGeometry(w + 0.2, 2.4, d + 0.2), stoneM); base.position.y = 1.2; g.add(base);
  const parM = new THREE.MeshStandardMaterial({ color: 0x8c2a22, roughness: 0.6 });   // parapet: a 0.5 m red band round the roof edge
  for (const [pw, pd, px, pz] of [[w + 0.4, 0.5, 0, d / 2], [w + 0.4, 0.5, 0, -d / 2], [0.5, d, w / 2, 0], [0.5, d, -w / 2, 0]]) { const pp = new THREE.Mesh(new THREE.BoxGeometry(pw, 1.2, pd), parM); pp.position.set(px, hgt + 0.4, pz); g.add(pp); }
  const roof = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.2, d - 0.2), new THREE.MeshStandardMaterial({ color: 0xcfd2d4, roughness: 0.7 })); roof.rotation.x = -Math.PI / 2; roof.position.y = hgt + 0.02; g.add(roof);
  // rooftop units
  const ru = new THREE.InstancedMesh(new THREE.BoxGeometry(3, 1.4, 2.2), MAT.galv, 18); const o = new THREE.Object3D();
  for (let i = 0; i < 18; i++) { o.position.set(-w / 2 + 10 + (i % 6) * ((w - 20) / 5), hgt + 0.7, -d / 2 + 12 + Math.floor(i / 6) * ((d - 24) / 2)); o.updateMatrix(); ru.setMatrixAt(i, o.matrix); } g.add(ru);
  // front (+z): glass storefront in the middle, entrance tower with the sign
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.6, 5), MAT.glass); glass.position.set(0, 3.6, d / 2 + 0.06); g.add(glass);
  for (let i = 0; i <= 18; i++) { const mul = new THREE.Mesh(new THREE.BoxGeometry(0.12, 5, 0.12), MAT.dark); mul.position.set(-w * 0.3 + (i * w * 0.6) / 18, 3.6, d / 2 + 0.1); g.add(mul); }
  const tower = new THREE.Mesh(new THREE.BoxGeometry(26, 14, 4), wallM); tower.position.set(0, 7, d / 2 + 1); g.add(tower);
  const signT = W.signTex(2048, 512, (c, ww, hh) => { c.fillStyle = "#8c2a22"; c.fillRect(0, 0, ww, hh); c.fillStyle = "#fff6e6"; c.font = "900 230px Arial"; c.textAlign = "center"; c.fillText("TRAVEL CENTER", ww / 2, 300);
    c.font = "700 92px Arial"; c.fillText("FUEL · FOOD · RESTROOMS", ww / 2, 440); });
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(22, 5.5), new THREE.MeshStandardMaterial({ map: signT, emissive: 0x333333, emissiveMap: signT, roughness: 0.5 })); sign.position.set(0, 10.5, d / 2 + 3.05); g.add(sign);
  const canopyE = new THREE.Mesh(new THREE.BoxGeometry(w * 0.62, 0.5, 4), MAT.dark); canopyE.position.set(0, 6.4, d / 2 + 2); g.add(canopyE);
  g.traverse((m) => { if (m.isMesh) { m.castShadow = m.receiveShadow = true; } });
  g.userData = { w, d, hgt };
  return g;
}

// ---------- car wash tunnel: 255 ft = 77.7 m long, 7 m wide, 5 m high, glass sides, brushes and blowers inside ----------
export function carWash(len = 77.7) {
  const g = new THREE.Group(); const wd = 7.2, hgt = 5.2;
  const wallM = new THREE.MeshStandardMaterial({ color: 0xe9e4da, roughness: 0.8 });
  const roof = new THREE.Mesh(new THREE.BoxGeometry(len, 0.6, wd + 0.6), wallM); roof.position.y = hgt; g.add(roof);
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(len + 0.05, 0.3, wd + 0.65), new THREE.MeshStandardMaterial({ color: 0x1f6fb5, roughness: 0.5 })); stripe.position.y = hgt - 0.1; g.add(stripe);
  for (const s of [-1, 1]) {
    const gl = new THREE.Mesh(new THREE.PlaneGeometry(len - 1, hgt - 1.4), new THREE.MeshPhysicalMaterial({ color: 0x9fc4d8, metalness: 0, roughness: 0.05, transparent: true, opacity: 0.28, depthWrite: false, side: THREE.DoubleSide }));
    gl.position.set(0, (hgt - 1.4) / 2 + 0.9, s * wd / 2); g.add(gl);
    const curb = new THREE.Mesh(new THREE.BoxGeometry(len, 0.9, 0.3), wallM); curb.position.set(0, 0.45, s * wd / 2); g.add(curb);
    for (let i = 0; i <= Math.round(len / 6); i++) { const c = new THREE.Mesh(new THREE.BoxGeometry(0.25, hgt, 0.25), MAT.galv); c.position.set(-len / 2 + (i * len) / Math.round(len / 6), hgt / 2, s * wd / 2); g.add(c); }
  }
  const floor = W.slabMesh(MAT.concrete, len, wd, 4); g.add(floor);
  // brushes: vertical side brushes and top brushes, spun in the story
  const brushM = new THREE.MeshStandardMaterial({ color: 0x2f7fd0, roughness: 0.9 });
  const brushes = [];
  for (let i = 0; i < 6; i++) { const x = -len / 2 + 10 + i * 10.5;
    for (const s of [-1, 1]) { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 2.6, 18, 4), brushM); b.position.set(x, 1.4, s * 2.3); g.add(b); brushes.push(b); }
    const top = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 5.4, 18, 4), brushM); top.rotation.x = Math.PI / 2; top.position.set(x + 4, 3.2, 0); g.add(top); brushes.push(top); }
  g.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
  g.userData = { len, brushes };
  return g;
}

// ---------- highway sign (MUTCD green guide sign) on two posts ----------
export function guideSign(lines, w = 5.2, h = 2.4) {
  const g = new THREE.Group();
  const t = W.signTex(1024, Math.round((1024 * h) / w), (c, ww, hh) => { c.fillStyle = "#006b3f"; c.fillRect(0, 0, ww, hh); c.strokeStyle = "#ffffff"; c.lineWidth = 14; c.strokeRect(16, 16, ww - 32, hh - 32);
    c.fillStyle = "#fff"; c.textAlign = "center"; lines.forEach((l, i) => { c.font = `700 ${l.s || 120}px Arial`; c.fillText(l.t, ww / 2, (hh * (i + 1)) / (lines.length + 1) + (l.s || 120) * 0.35); }); });
  const face = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.08), [MAT.galv, MAT.galv, MAT.galv, MAT.galv, new THREE.MeshStandardMaterial({ map: t, roughness: 0.4 }), MAT.galv]); face.position.y = 2.4 + h / 2; g.add(face);
  for (const s of [-1, 1]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.15, 2.4 + h, 0.15), MAT.galv); p.position.set(s * w * 0.3, (2.4 + h) / 2, -0.1); g.add(p); }
  g.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
  return g;
}

// ---------- billboard (14 × 48 ft bulletin) with the OrbiTransfer ad: true claim only ----------
export async function billboard() {
  const g = new THREE.Group(); const w = 14.6, h = 4.3;
  const [mark, word] = await Promise.all([W.img("assets/mark_white.png"), W.img("kit/logo.svg")]);
  const t = W.signTex(2048, 604, (c, ww, hh) => { const gr = c.createLinearGradient(0, 0, ww, hh); gr.addColorStop(0, "#0c1220"); gr.addColorStop(1, "#16243d"); c.fillStyle = gr; c.fillRect(0, 0, ww, hh);
    if (mark) c.drawImage(mark, 70, 90, 420, 420); if (word) { const wh = (1100 * 290) / 2172; c.drawImage(word, 560, 120, 1100, wh); }
    c.fillStyle = "#3dff8c"; c.font = "700 74px Arial"; c.fillText("Send any file. Instantly.", 570, 420); c.fillStyle = "#cfd8e6"; c.font = "600 58px Arial"; c.fillText("orbitransfer.com", 570, 520); });
  const face = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: t, roughness: 0.6, emissive: 0x222222, emissiveMap: t })); face.position.y = 9 + h / 2; g.add(face);
  const back = new THREE.Mesh(new THREE.BoxGeometry(w + 0.3, h + 0.3, 0.3), MAT.dark); back.position.set(0, 9 + h / 2, -0.2); g.add(back);
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.55, 9.2, 16), MAT.galv); pole.position.set(0, 4.6, -0.5); g.add(pole);
  const cat = new THREE.Mesh(new THREE.BoxGeometry(w, 0.1, 1.1), MAT.galv); cat.position.set(0, 8.9, 0.3); g.add(cat);
  g.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
  return g;
}

// ---------- flagpole + Texas flag (lone star; state flag, public domain design), cloth waved by a vertex shader ----------
export function texasFlag(poleH = 40, fw = 18, usTex = null) {
  const g = new THREE.Group(); const fh = usTex ? fw / 1.9 : fw * (2 / 3);
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.4, poleH, 20), MAT.steel); pole.position.y = poleH / 2; g.add(pole);
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.45, 20, 12), new THREE.MeshPhysicalMaterial({ color: 0xd4af37, metalness: 1, roughness: 0.25 })); ball.position.y = poleH + 0.4; g.add(ball);
  const t = usTex || W.signTex(1200, 800, (c) => { c.fillStyle = "#002868"; c.fillRect(0, 0, 400, 800); c.fillStyle = "#ffffff"; c.fillRect(400, 0, 800, 400); c.fillStyle = "#bf0a30"; c.fillRect(400, 400, 800, 400);
    c.fillStyle = "#fff"; c.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 62 : 160, a = -Math.PI / 2 + (i * Math.PI) / 5; c.lineTo(200 + Math.cos(a) * r, 400 + Math.sin(a) * r); } c.closePath(); c.fill(); });
  const geo = new THREE.PlaneGeometry(fw, fh, 48, 24); geo.translate(fw / 2, 0, 0);
  const mat = new THREE.MeshStandardMaterial({ map: t, side: THREE.DoubleSide, roughness: 0.8 });
  const uT = { value: 0 };
  mat.onBeforeCompile = (sh) => { sh.uniforms.uT = uT; sh.vertexShader = "uniform float uT;\n" + sh.vertexShader.replace("#include <begin_vertex>", `#include <begin_vertex>
    float k = position.x / ${fw.toFixed(1)}; transformed.z += sin(position.x * 0.45 - uT * 3.2) * 0.9 * k + sin(position.x * 0.9 + position.y * 0.3 - uT * 5.1) * 0.25 * k; transformed.y -= k * k * 0.8;`); };
  mat.customProgramCacheKey = () => "flag" + fw;
  const flag = new THREE.Mesh(geo, mat); flag.position.set(0.3, poleH - fh / 2 - 0.3, 0); flag.castShadow = true; g.add(flag);
  g.traverse((m) => { if (m.isMesh) { m.castShadow = true; } });
  g.userData = { uT, flag };
  return g;
}

// ---------- American football field: 360 × 160 ft incl. end zones (109.7 × 48.8 m = 57,600 sq ft), yard lines every 5 yd ----------
export function footballField() {
  const L = 109.73, Wd = 48.77;
  const t = W.signTex(2048, 910, (c, ww, hh) => { c.fillStyle = "#2f8a3b"; c.fillRect(0, 0, ww, hh);
    for (let i = 0; i < 20; i++) { c.fillStyle = i % 2 ? "#2b8037" : "#33923f"; c.fillRect((ww * (10 + i * 5)) / 120, 0, ww * 5 / 120, hh); }
    c.fillStyle = "#1f5f9a"; c.fillRect(0, 0, (ww * 10) / 120, hh); c.fillRect((ww * 110) / 120, 0, (ww * 10) / 120, hh);
    c.strokeStyle = "#fff"; c.lineWidth = 6; c.strokeRect(3, 3, ww - 6, hh - 6);
    for (let y = 10; y <= 110; y += 5) { c.beginPath(); c.moveTo((ww * y) / 120, 0); c.lineTo((ww * y) / 120, hh); c.lineWidth = y % 10 ? 3 : 6; c.stroke(); }
    c.fillStyle = "#fff"; c.font = "700 64px Arial"; c.textAlign = "center"; [10, 20, 30, 40, 50, 40, 30, 20, 10].forEach((n, i) => { c.fillText(String(n), (ww * (20 + i * 10)) / 120, hh * 0.86); c.fillText(String(n), (ww * (20 + i * 10)) / 120, hh * 0.2); }); });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(L, Wd), new THREE.MeshBasicMaterial({ map: t, transparent: true, opacity: 0.85, depthWrite: false, toneMapped: false }));
  m.rotation.x = -Math.PI / 2; m.userData = { L, Wd }; return m;
}

// ---------- our own price pylon: the model's sign face showed only a sliver of the texture (three blank orange "2"s) ----------
export function pricePylon() {
  const g = new THREE.Group(), tex = priceTex(); tex.anisotropy = 8;
  const frame = new THREE.MeshStandardMaterial({ color: 0x2a2d31, roughness: 0.5, metalness: 0.4 });
  const face = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.55, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.12 });
  for (const x of [-0.85, 0.85]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.28, 2.6, 0.28), W.MAT.galv); p.position.set(x, 1.3, 0); g.add(p); }
  const box = new THREE.Mesh(new THREE.BoxGeometry(2.7, 5.2, 0.4), frame); box.position.y = 2.5 + 2.6; g.add(box);
  for (const s of [1, -1]) { const f = new THREE.Mesh(new THREE.PlaneGeometry(2.5, 5.0), face); f.position.set(0, 5.1, s * 0.205); if (s < 0) f.rotation.y = Math.PI; g.add(f); }
  const base = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.4, 0.9), W.MAT.concrete); base.position.y = 0.2; g.add(base);
  g.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
  return g;
}
