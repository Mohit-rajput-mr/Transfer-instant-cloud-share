// Props for "300 hens": built to real dimensions (feet converted to metres) with PBR textures (Poly Haven, CC0).
import { THREE, H } from "./kit/hd.js";
import { loadEE } from "./kit/eeload.js";
import { GLTFLoader } from "./kit/lib/jsm/loaders/GLTFLoader.js";
import { tex, pbr } from "./world.js";
const { V } = H;
export const FT = 0.3048, IN = 0.0254;
const sh = (m) => { m.traverse?.((o) => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; } }); if (m.isMesh) m.castShadow = m.receiveShadow = true; return m; };
const box = (w, h, d, mat) => sh(new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat));
const gl = new GLTFLoader(); const gltf = (u) => gl.loadAsync(u);
/** fit a loaded scene to a target size (largest side) and stand it on y = 0 */
export function fit(o, size, axis = "max") { o.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(o, true), s = b.getSize(V(0, 0, 0)); const k = size / (axis === "y" ? s.y : Math.max(s.x, s.y, s.z)); o.scale.multiplyScalar(k); o.updateMatrixWorld(true); const b2 = new THREE.Box3().setFromObject(o, true); const g = new THREE.Group(); o.position.set(-(b2.min.x + b2.max.x) / 2, -b2.min.y, -(b2.min.z + b2.max.z) / 2); g.add(o); return sh(g); }

// ---------------------------------------------------------------- materials
const M = {};
export function mats() {
  if (M.red) return M;
  M.red = pbr("distressed_painted_planks", 1); M.red.color.set(0xd2452f);                       // red barn boards
  M.white = pbr("distressed_painted_planks", 1); M.white.color.set(0xf4f1ea);
  M.roof = pbr("corrugated_iron_02", 1); M.roof.metalness = 0.15; M.roof.color.setRGB(2.1, 2.15, 2.2); M.roof.roughness = 0.9;
  M.wood = pbr("brown_planks_05", 1); M.shav = pbr("wood_chips", 1); M.dirt = pbr("dirt", 1); M.dirt.color.set(0xd8c4a8);
  M.galv = new THREE.MeshStandardMaterial({ color: 0xb9bec4, metalness: 0.85, roughness: 0.38 });
  M.redPlastic = new THREE.MeshPhysicalMaterial({ color: 0xc61f1a, roughness: 0.35, clearcoat: 0.4 });
  M.plastic = new THREE.MeshPhysicalMaterial({ color: 0xe9e4d8, roughness: 0.4, transmission: 0.0 });
  M.egg = new THREE.MeshPhysicalMaterial({ color: 0xd9a36d, roughness: 0.55, sheen: 0.3, sheenColor: new THREE.Color(0xffe0c0) });
  M.eggW = new THREE.MeshPhysicalMaterial({ color: 0xf3efe6, roughness: 0.25, clearcoat: 0.9 });      // ceramic fake egg
  M.mesh = new THREE.MeshStandardMaterial({ color: 0xc8ccd2, metalness: 0.9, roughness: 0.3, emissive: new THREE.Color(0x202428), transparent: true, alphaMap: H.canvasTex(256, 256, (g, w, h) => { g.fillStyle = "#000"; g.fillRect(0, 0, w, h); g.strokeStyle = "#fff"; g.lineWidth = 3; for (let i = 0; i <= 16; i++) { g.beginPath(); g.moveTo(i * 16, 0); g.lineTo(i * 16, h); g.stroke(); g.beginPath(); g.moveTo(0, i * 16); g.lineTo(w, i * 16); g.stroke(); } }), side: THREE.DoubleSide, alphaTest: 0.4 });
  M.mesh.alphaMap.wrapS = M.mesh.alphaMap.wrapT = THREE.RepeatWrapping;
  return M;
}
const uvScale = (g, sx, sy) => { const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * sx, uv.getY(i) * sy); return g; };

// ---------------------------------------------------------------- an egg: the real ovoid (Hügelschäffer-style: one end blunter)
export function eggGeo(L = 0.057, W = 0.043) { const pts = []; for (let i = 0; i <= 32; i++) { const t = i / 32 * Math.PI, y = -Math.cos(t) * L / 2; const r = Math.sin(t) * W / 2 * (1 + 0.12 * Math.cos(t)); pts.push(new THREE.Vector2(Math.max(r, 1e-5), y)); } return new THREE.LatheGeometry(pts, 32); }

// ---------------------------------------------------------------- the shed: 16 × 30 ft, board-and-batten, metal roof, vents/windows with hardware cloth
export function makeShed() {
  const m = mats(), W = 16 * FT, L = 30 * FT, Hw = 7 * FT, Hr = 9.5 * FT; const g = new THREE.Group();
  const wall = (len, x, z, ry, hh = Hw) => { const geo = uvScale(new THREE.BoxGeometry(len, hh, 0.04), len / 2.4, hh / 2.4); const w = new THREE.Mesh(geo, m.red); w.position.set(x, hh / 2, z); w.rotation.y = ry; return sh(w); };
  const walls = new THREE.Group(); g.add(walls);
  const wallN = wall(L, 0, -W / 2, 0), wallS = wall(L, 0, W / 2, 0); walls.add(wallN, wallS);
  // gable ends with the door at +x
  for (const sx of [-1, 1]) { const gs = new THREE.Shape([new THREE.Vector2(-W / 2, 0), new THREE.Vector2(W / 2, 0), new THREE.Vector2(W / 2, Hw), new THREE.Vector2(0, Hr), new THREE.Vector2(-W / 2, Hw)]);
    if (sx > 0) { const hole = new THREE.Path([new THREE.Vector2(-0.5, 0.02), new THREE.Vector2(0.5, 0.02), new THREE.Vector2(0.5, 2.0), new THREE.Vector2(-0.5, 2.0)]); gs.holes.push(hole); }
    const geo = new THREE.ExtrudeGeometry(gs, { depth: 0.04, bevelEnabled: false }); const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 2.4, uv.getY(i) / 2.4);
    const e = sh(new THREE.Mesh(geo, m.red)); e.rotation.y = Math.PI / 2; e.position.x = sx * L / 2 - (sx > 0 ? 0 : 0.04); walls.add(e); }
  // white trim
  for (const [x, z, w, d] of [[0, -W / 2, L + 0.1, 0.08], [0, W / 2, L + 0.1, 0.08]]) { const t = box(w, 0.12, d, m.white); t.position.set(x, Hw - 0.06, z); t.userData.south = z > 0; walls.add(t); }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const t = box(0.1, Hw, 0.1, m.white); t.position.set(sx * L / 2, Hw / 2, sz * W / 2); walls.add(t); }
  // roof: two corrugated panels, 1 ft overhang
  const slope = Math.hypot(W / 2 + FT, Hr - Hw + FT * 0.3); const ang = Math.atan2(Hr - Hw, W / 2);
  const roof = new THREE.Group(); g.add(roof);
  for (const sz of [-1, 1]) { const geo = uvScale(new THREE.BoxGeometry(L + 2 * FT, 0.03, slope), (L + 2 * FT) / 1.2, slope / 1.2); const r = sh(new THREE.Mesh(geo, m.roof)); r.position.set(0, (Hw + Hr) / 2 + 0.02, sz * (W / 4 + FT * 0.25)); r.rotation.x = sz * ang; roof.add(r); }
  // windows (2 per long side) and ridge vents with hardware cloth (½-inch galvanised mesh)
  const wins = []; for (const sz of [-1, 1]) for (const x of [-L / 4, L / 4]) { const fr = new THREE.Group(); const glassHole = box(1.2, 0.8, 0.06, new THREE.MeshStandardMaterial({ color: 0x15130f, roughness: 1 })); fr.add(glassHole);
      for (const [w, h, y, xx] of [[1.32, 0.08, 0.44, 0], [1.32, 0.08, -0.44, 0], [0.08, 0.96, 0, 0.62], [0.08, 0.96, 0, -0.62]]) { const t = box(w, h, 0.08, m.white); t.position.set(xx, y, 0.01); fr.add(t); }
      const cloth = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.8), m.mesh.clone()); cloth.material.alphaMap = m.mesh.alphaMap.clone(); cloth.material.alphaMap.repeat.set(1.2 / (16 * 0.0127), 0.8 / (16 * 0.0127)); cloth.material.alphaMap.needsUpdate = true; cloth.position.z = 0.035; fr.add(cloth); fr.userData.cloth = cloth;
      fr.position.set(x, 1.6, sz * (W / 2 + 0.01)); fr.rotation.y = sz > 0 ? 0 : Math.PI; fr.userData.south = sz > 0; walls.add(fr); wins.push(fr); }
  // door (pivots on its left edge) with a double latch: a barrel bolt + a hook-and-eye
  const doorP = new THREE.Group(); doorP.position.set(L / 2 + 0.03, 0, -0.5); g.add(doorP);
  const door = box(0.05, 1.98, 1.0, m.red); door.position.set(0, 1.0, 0.5); doorP.add(door);
  for (const [y, rz] of [[0.25, 0], [1.75, 0], [1.0, 0]]) { const t = box(0.06, 0.1, 1.0, m.white); t.position.set(0.01, y, 0.5); doorP.add(t); }
  const diag = box(0.06, 0.1, 1.6, m.white); diag.position.set(0.01, 1.0, 0.5); diag.rotation.x = 0.98; doorP.add(diag);
  const bolt = new THREE.Group(); const bb = box(0.03, 0.04, 0.16, m.galv); bolt.add(bb); const knob = box(0.05, 0.02, 0.02, m.galv); knob.position.set(0.02, 0.02, 0); bolt.add(knob); bolt.position.set(0.05, 1.15, 0.9); doorP.add(bolt);
  const hook = new THREE.Mesh(new THREE.TorusGeometry(0.02, 0.004, 8, 16), m.galv); hook.position.set(0.05, 0.6, 0.94); hook.rotation.y = Math.PI / 2; doorP.add(hook);
  // buried hardware-cloth apron: 1 ft down round the whole footprint (seen in cutaway)
  const apron = new THREE.Group(); g.add(apron);
  for (const [w, x, z, ry] of [[L, 0, -W / 2, 0], [L, 0, W / 2, 0], [W, -L / 2, 0, Math.PI / 2], [W, L / 2, 0, Math.PI / 2]]) { const a = new THREE.Mesh(new THREE.PlaneGeometry(w, FT), m.mesh.clone()); a.material.alphaMap = m.mesh.alphaMap.clone(); a.material.alphaMap.repeat.set(w / (16 * 0.0127), FT / (16 * 0.0127)); a.material.alphaMap.needsUpdate = true; a.position.set(x, -FT / 2, z); a.rotation.y = ry; apron.add(a); }
  // floor: pine shavings, slightly raised
  const floor = new THREE.Mesh(uvScale(new THREE.PlaneGeometry(L, W), L / 1.6, W / 1.6), m.shav); floor.rotation.x = -Math.PI / 2; floor.position.y = 0.02; floor.receiveShadow = true; g.add(floor);
  // ceiling light bulb on a cord
  const bulbG = new THREE.Group(); const cord = box(0.006, 0.6, 0.006, new THREE.MeshStandardMaterial({ color: 0x111111 })); cord.position.y = Hw - 0.3; bulbG.add(cord);
  const bulbM = new THREE.MeshStandardMaterial({ color: 0xfff3d8, emissive: new THREE.Color(0xffd9a0), emissiveIntensity: 0, roughness: 0.2 }); const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.04, 16, 12), bulbM); bulb.position.y = Hw - 0.62; bulbG.add(bulb);
  const bulbL = new THREE.PointLight(0xffd29a, 0, 9, 2); bulbL.position.y = Hw - 0.66; bulbG.add(bulbL); g.add(bulbG);
  Object.assign(g.userData, { wallN, wallS, W, L, Hw, Hr, walls, roof, wins, doorP, bolt, hook, apron, floor, bulbM, bulbL, bulbG });
  return g;
}

// ---------------------------------------------------------------- roosts: a ladder of 2×4 bars (wide side up), 8 in of bar per hen → 300 × 8 in = 200 ft
export function makeRoosts(len = 6.5, rows = 5) { const m = mats(), g = new THREE.Group(); const bars = [];
  for (let i = 0; i < rows; i++) { const y = 0.75 + i * 0.32, z = -i * 0.36; const b = box(len, 0.04, 0.09, m.wood); b.position.set(0, y, z); g.add(b); bars.push(b); }
  for (const x of [-len / 2, 0, len / 2]) { const rail = box(0.09, 0.04, Math.hypot(rows * 0.36, rows * 0.32) + 0.3, m.wood); rail.position.set(x, 0.75 + (rows - 1) * 0.16 - 0.05, -(rows - 1) * 0.18); rail.rotation.x = Math.atan2(0.32, 0.36); g.add(rail);
    const leg = box(0.09, 0.75, 0.09, m.wood); leg.position.set(x, 0.37, 0.05); g.add(leg); }
  g.userData.bars = bars; return g; }

// ---------------------------------------------------------------- nest boxes: 12 × 12 × 12 in cubbies, curtain over the front, a sloped lid
export function makeNests(cols = 10, rows = 5) { const m = mats(), g = new THREE.Group(), s = 12 * IN, cells = [];
  const ply = pbr("brown_planks_05", 1); ply.color.set(0xd8b48a);
  const curtainM = new THREE.MeshStandardMaterial({ map: H.canvasTex(256, 256, (gg, w, h) => { gg.fillStyle = "#7a5636"; gg.fillRect(0, 0, w, h); for (let i = 0; i < 256; i += 3) { gg.fillStyle = `rgba(${Math.random() < 0.5 ? "40,25,10" : "190,150,100"},0.35)`; gg.fillRect(i, 0, 1, h); gg.fillRect(0, i, w, 1); } }), roughness: 1, side: THREE.DoubleSide });   // burlap
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) { const x = (c - (cols - 1) / 2) * s, y = 0.45 + r * s;
    const back = box(s, s, 0.012, ply); back.position.set(x, y + s / 2, -s / 2); g.add(back);
    const bot = box(s, 0.012, s, ply); bot.position.set(x, y, 0); g.add(bot);
    const side = box(0.012, s, s, ply); side.position.set(x - s / 2, y + s / 2, 0); g.add(side);
    const lip = box(s, 0.05, 0.012, ply); lip.position.set(x, y + 0.025, s / 2); g.add(lip);
    const cur = new THREE.Mesh(new THREE.PlaneGeometry(s * 0.98, s * 0.62, 6, 6), curtainM); cur.position.set(x, y + s - s * 0.31, s / 2 + 0.006); g.add(cur);
    const straw = new THREE.Mesh(new THREE.CylinderGeometry(s * 0.42, s * 0.48, 0.04, 16), new THREE.MeshStandardMaterial({ color: 0xd9bd72, roughness: 1 })); straw.position.set(x, y + 0.03, 0); g.add(straw);
    cells.push({ x, y, cur }); }
  const side = box(0.012, rows * s, s, ply); side.position.set((cols / 2) * s, 0.45 + rows * s / 2, 0); g.add(side);
  const lid = box(cols * s + 0.05, 0.015, s * 1.3, ply); lid.position.set(0, 0.45 + rows * s + 0.08, -0.05); lid.rotation.x = 0.5; g.add(lid);
  for (const x of [-(cols / 2) * s, (cols / 2) * s]) { const leg = box(0.06, 0.45, 0.06, m.wood); leg.position.set(x, 0.22, 0); g.add(leg); }
  sh(g); g.userData.cells = cells; g.userData.s = s; return g; }

// ---------------------------------------------------------------- hanging tube feeder (red pan) and a double-wall galvanised waterer
export function makeFeeder() { const m = mats(), g = new THREE.Group();
  const pan = new THREE.Mesh(new THREE.LatheGeometry([0, 0.05, 0.16, 0.2, 0.2, 0.17].map((r, i) => new THREE.Vector2(r + 0.001, [0, 0, 0.01, 0.05, 0.07, 0.07][i])), 32), m.redPlastic); g.add(pan);
  const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.38, 32, 1, true), m.plastic); tube.position.y = 0.26; g.add(tube);
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.12, 0.06, 32), m.redPlastic); cap.position.y = 0.48; g.add(cap);
  const feed = new THREE.Mesh(new THREE.CylinderGeometry(0.098, 0.098, 0.3, 32), new THREE.MeshStandardMaterial({ color: 0xa88449, roughness: 1 })); feed.position.y = 0.22; g.add(feed);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.03, 8, 32), new THREE.MeshStandardMaterial({ color: 0x9e7a40, roughness: 1 })); ring.rotation.x = Math.PI / 2; ring.position.y = 0.05; g.add(ring);
  const wire = box(0.003, 1.2, 0.003, m.galv); wire.position.y = 1.1; g.add(wire);
  g.position.y = 0.1; const o = new THREE.Group(); o.add(g); return sh(o); }
export function makeWaterer() { const m = mats(), pts = [[0.2, 0], [0.21, 0.02], [0.2, 0.06], [0.15, 0.07], [0.15, 0.42], [0.12, 0.47], [0.04, 0.5], [0.02, 0.56], [0, 0.57]].map(([r, y]) => new THREE.Vector2(r, y));
  const g = new THREE.Group(); g.add(new THREE.Mesh(new THREE.LatheGeometry(pts, 40), m.galv)); const water = new THREE.Mesh(new THREE.RingGeometry(0.155, 0.198, 40), new THREE.MeshPhysicalMaterial({ color: 0x7aa0b0, roughness: 0.05, transmission: 0.3, transparent: true, opacity: 0.8 })); water.rotation.x = -Math.PI / 2; water.position.y = 0.05; g.add(water);
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.006, 8, 24, Math.PI), m.galv); handle.position.y = 0.57; g.add(handle); return sh(g); }

// ---------------------------------------------------------------- a 50 lb layer-feed bag (woven poly), oyster-shell dish
export function makeFeedBag() { const g = new THREE.Group(); const lab = H.canvasTex(512, 768, (c, w, h) => { c.fillStyle = "#f2efe6"; c.fillRect(0, 0, w, h); c.fillStyle = "#2f6b2a"; c.fillRect(0, 0, w, 170); c.fillStyle = "#fff"; c.font = "900 92px Arial"; c.textAlign = "center"; c.fillText("LAYER", w / 2, 120);
    c.fillStyle = "#2f6b2a"; c.font = "800 64px Arial"; c.fillText("16% PROTEIN", w / 2, 260); c.font = "600 40px Arial"; c.fillText("Complete feed for laying hens", w / 2, 330); c.fillText("18 weeks +", w / 2, 390); c.fillStyle = "#c79a3c"; c.beginPath(); c.ellipse(w / 2, 540, 110, 140, 0, 0, 6.283); c.fill(); c.fillStyle = "#333"; c.font = "700 44px Arial"; c.fillText("50 LB  (22.7 kg)", w / 2, 730);
    for (let i = 0; i < 4000; i++) { c.fillStyle = `rgba(0,0,0,${Math.random() * 0.04})`; c.fillRect(Math.random() * w, Math.random() * h, 2, 1); } });
  const geo = new THREE.BoxGeometry(0.42, 0.66, 0.16, 8, 12, 4); const p = geo.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); const k = 1 - Math.pow(Math.abs(y) / 0.33, 4) * 0.5; p.setXYZ(i, x * (1 - Math.pow(Math.abs(y) / 0.33, 6) * 0.08), y, z * k + Math.sin(x * 20) * 0.003); } geo.computeVertexNormals();
  const bag = new THREE.Mesh(geo, [new THREE.MeshStandardMaterial({ color: 0xece7da, roughness: 0.8 }), new THREE.MeshStandardMaterial({ color: 0xece7da, roughness: 0.8 }), new THREE.MeshStandardMaterial({ color: 0xe0dacb, roughness: 0.8 }), new THREE.MeshStandardMaterial({ color: 0xe0dacb, roughness: 0.8 }), new THREE.MeshStandardMaterial({ map: lab, roughness: 0.75 }), new THREE.MeshStandardMaterial({ color: 0xece7da, roughness: 0.8 })]);
  bag.position.y = 0.33; g.add(bag); return sh(g); }
export function makeDish(fill = 0xe9e3d4) { const m = mats(), g = new THREE.Group(); g.add(new THREE.Mesh(new THREE.LatheGeometry([[0.001, 0], [0.12, 0], [0.15, 0.05], [0.155, 0.055]].map(([r, y]) => new THREE.Vector2(r, y)), 32), m.galv));
  const shells = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshStandardMaterial({ color: fill, roughness: 0.6 }), 260); const m4 = new THREE.Matrix4(); H.reseed(5);
  for (let i = 0; i < 260; i++) { const a = H.rnd() * 6.28, r = Math.sqrt(H.rnd()) * 0.13; const s = 0.004 + H.rnd() * 0.006; m4.compose(V(Math.cos(a) * r, 0.015 + H.rnd() * 0.025, Math.sin(a) * r), new THREE.Quaternion().setFromEuler(new THREE.Euler(H.rnd() * 3, H.rnd() * 3, H.rnd() * 3)), V(s, s * 0.35, s * 0.8)); shells.setMatrixAt(i, m4); } g.add(shells); return sh(g); }

// ---------------------------------------------------------------- loaded models
export async function loadModels() {
  const [barn, eagle, fox, truck, hay] = await Promise.all([loadEE("kit/models/ee/RedBarn.glb"), loadEE("kit/models/ee/Whereisthiseaglelanding.glb"), gltf("kit/models/khronos-fox/Fox.glb"), loadEE("kit/models/ee/PickupTruck.glb"), loadEE("kit/models/ee/Haystack.glb")]);
  // the eagle model, recoloured to a red-tailed hawk (brown head and body, rufous tail) — the hawk of North American farms
  eagle.scene.traverse((o) => { if (o.isMesh) { const ms = Array.isArray(o.material) ? o.material : [o.material]; for (const mm of ms) if (mm.map && mm.map.image) {
    // repaint the texture: the bald eagle's white head and tail → a red-tailed hawk's brown head and rufous tail
    const im = mm.map.image, c = document.createElement("canvas"); c.width = im.width; c.height = im.height; const g = c.getContext("2d"); g.drawImage(im, 0, 0); const d = g.getImageData(0, 0, c.width, c.height), a = d.data;
    for (let k = 0; k < a.length; k += 4) { const l = (a[k] * 0.3 + a[k + 1] * 0.59 + a[k + 2] * 0.11) / 255; if (l > 0.55) { const f = 0.75 + 0.35 * l; a[k] = 150 * f; a[k + 1] = 92 * f; a[k + 2] = 52 * f; } }
    g.putImageData(d, 0, 0); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.flipY = mm.map.flipY; t.channel = mm.map.channel; mm.map = t; mm.needsUpdate = true; } } });
  return { barn: fit(barn.scene, 2.2), hawk: fit(eagle.scene, 1.25), fox: fox, truck: fit(truck.scene, 5.3), hay: fit(hay.scene, 1.4) };
}
