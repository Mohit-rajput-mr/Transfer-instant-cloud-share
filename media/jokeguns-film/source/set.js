// THE COURTYARD: an original sunny Mediterranean yard (our own world — not any game's map).
//  · ground: herringbone brick (Poly Haven CC0), worn sandstone kerbs and steps;
//  · north: a two-storey plastered house (clay plaster, sandstone base course, deep window reveals, green plank shutters,
//    sills, a big wooden door up three steps), clay-tile roof with eaves;  west: a whitewashed house;  south: an arched wall;
//  · east: a round stone tower (castle-wall stone, corbelled parapet with merlons, arrow slits) + a stone curtain wall;
//  · a wooden utility pole with crossarm, glass insulators and sagging wires; Poly Haven props (planters, plants, café
//    table set, barrels, wine bottles, crates, ammo box, road barrier, street lamp); Objaverse scooter + cart (CC BY);
//  · a steel-plate target rack (welded angle-iron frame, chains, white-painted AR500 plates with lead splashes).
// Every built mesh gets world-scale box-projected UVs, so one texture tile = its real size everywhere.
import { THREE, H } from "./kit/hd.js";
import { GLTFLoader } from "./kit/lib/jsm/loaders/GLTFLoader.js";
import { mergeGeometries } from "./kit/lib/jsm/utils/BufferGeometryUtils.js";
const { V, lerp } = H;
const scene = H.scene;
export const SET = new THREE.Group(); scene.add(SET);
export const STEXP = [];
const texL = new THREE.TextureLoader();
const tex = (u, srgb = false) => { let ok; STEXP.push(new Promise((r) => (ok = r))); const t = texL.load(u, ok, undefined, ok); t.wrapS = t.wrapT = THREE.RepeatWrapping; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
/** Poly Haven PBR set; `size` = metres one texture tile covers (UVs are in metres) */
function pbr(name, res, size, o = {}) {
  const b = `kit/ph/${name}/${name}_`; const k = 1 / size;
  const { nScale, ...mo } = o;
  const m = new THREE.MeshStandardMaterial({ map: tex(`${b}diff_${res}.jpg`, true), normalMap: tex(`${b}nor_gl_${res}.jpg`), roughnessMap: tex(`${b}arm_${res}.jpg`), roughness: 1, metalness: 0, ...mo });
  for (const t of [m.map, m.normalMap, m.roughnessMap]) t.repeat.set(k, k);
  if (o.nScale) m.normalScale.set(o.nScale, o.nScale);
  return m;
}
export const MAT = {
  brick: pbr("herringbone_brick", "2k", 1.6, { nScale: 1.2 }),
  plaster: pbr("white_plaster_02", "1k", 2.5, { color: 0xf0d2a2 }),
  white: pbr("white_plaster_02", "1k", 2.5, { color: 0xf6f1e8 }),
  stone: pbr("castle_wall_varriation", "2k", 3.2),
  sand: pbr("old_sandstone_02", "1k", 1.4, { color: 0xe8d6b8 }),
  tiles: pbr("clay_roof_tiles", "1k", 1.8),
  planks: pbr("distressed_painted_planks", "2k", 1.2, { color: 0x9fc4a8 }),
  wood: pbr("weathered_planks", "2k", 1.5),
};
export const SKYTEX = tex("kit/ph/qwantani_noon_puresky/sky_4k.jpg", true); SKYTEX.mapping = THREE.EquirectangularReflectionMapping;
// glass + gun metal reflect the real sky (equirect env map → PMREM by three); everything else uses the kit's cheap studio env
const GLASS = new THREE.MeshPhysicalMaterial({ color: 0x223038, roughness: 0.06, metalness: 0.0, envMap: SKYTEX, envMapIntensity: 0.55 });
const FRAME = new THREE.MeshStandardMaterial({ color: 0xece6d8, roughness: 0.55 });
const IRON = new THREE.MeshStandardMaterial({ color: 0x24262a, roughness: 0.55, metalness: 0.7 });
const POLE = new THREE.MeshStandardMaterial({ color: 0x5a4632, roughness: 0.85 });
const DARK = new THREE.MeshStandardMaterial({ color: 0x0b0b0c, roughness: 1 });

// ---------- geometry helpers ----------
const _o = new THREE.Object3D();
/** world-scale UVs by box projection on each triangle's dominant normal axis (in place; geometry already in world space) */
export function worldUV(g) {
  if (g.index) g = g.toNonIndexed(); g.computeVertexNormals();
  const p = g.attributes.position, n = g.attributes.normal, uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i += 3) {
    let nx = 0, ny = 0, nz = 0; for (let j = 0; j < 3; j++) { nx += n.getX(i + j); ny += n.getY(i + j); nz += n.getZ(i + j); }
    const ax = Math.abs(nx), ay = Math.abs(ny), az = Math.abs(nz);
    for (let j = 0; j < 3; j++) { const x = p.getX(i + j), y = p.getY(i + j), z = p.getZ(i + j);
      let u, v; if (ay >= ax && ay >= az) { u = x; v = z; } else if (ax >= az) { u = z * Math.sign(nx || 1) * -1; v = y; } else { u = x * Math.sign(nz || 1); v = y; }
      uv[(i + j) * 2] = u; uv[(i + j) * 2 + 1] = v; } }
  g.setAttribute("uv", new THREE.BufferAttribute(uv, 2)); return g;
}
const box = (w, h, d, x, y, z, ry = 0) => { const g = new THREE.BoxGeometry(w, h, d); _o.position.set(x, y, z); _o.rotation.set(0, ry, 0); _o.updateMatrix(); g.applyMatrix4(_o.matrix); return g; };
const merge = (gs) => mergeGeometries(gs.map((g) => { g = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(g.attributes)) if (!["position", "normal", "uv"].includes(k)) g.deleteAttribute(k); if (!g.attributes.uv) g.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2)); return g; }));
function mesh(geo, mat, uv = true, parent = SET) { const m = new THREE.Mesh(uv ? worldUV(geo) : geo, mat); m.castShadow = m.receiveShadow = true; parent.add(m); return m; }
function cyl(a, b, r, seg = 10, r2 = r) { const L = a.distanceTo(b); const g = new THREE.CylinderGeometry(r2, r, L, seg, 1); g.rotateX(Math.PI / 2); _o.position.copy(a).lerp(b, 0.5); _o.rotation.set(0, 0, 0); _o.lookAt(b); _o.updateMatrix(); g.applyMatrix4(_o.matrix); return g; }

// ---------- layout (metres; the shooters stand near the origin and fire north, toward −z) ----------
export const LAY = {
  northZ: -16, westX: -12, southZ: 13, eastX: 12.5,
  tower: V(8.6, 0, -9.6), towerR: 3.1, towerH: 12.5,
  door: V(-3.2, 0, -16), targets: V(-1.2, 0, -10.5), bottles: V(4.6, 0, -11.2),
  cart: V(10.1, 0, -14.0), scooter: V(-10.2, 0, -2.5), pole: V(-9.8, 0, 9.8),
};

/** a plastered facade facing +n (local: x along the wall, y up, wall front at z = 0, thickness d into −z), with window holes */
function facade(W, Ht, d, wins, mat, place) {
  const s = new THREE.Shape(); s.moveTo(0, 0); s.lineTo(W, 0); s.lineTo(W, Ht); s.lineTo(0, Ht); s.lineTo(0, 0);
  for (const w of wins) { const hp = new THREE.Path(); const [x, y, ww, hh, arch] = w; hp.moveTo(x, y); hp.lineTo(x + ww, y); hp.lineTo(x + ww, y + hh);
    if (arch) hp.absarc(x + ww / 2, y + hh, ww / 2, 0, Math.PI, false); hp.lineTo(x, y + hh); hp.lineTo(x, y); s.holes.push(hp); }
  const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false, curveSegments: 10 }); g.translate(0, 0, -d);
  g.applyMatrix4(place); return mesh(g, mat);
}
/** window furniture in a hole (local wall frame → `place`): glass set back, frame + mullions, sill, open shutters */
function windowKit(x, y, w, h, d, place, shutters = true) {
  const gs = { glass: [], frame: [], sill: [], shut: [], iron: [] };
  const back = -d + 0.08;
  gs.glass.push(box(w, h, 0.02, x + w / 2, y + h / 2, back));
  const fw = 0.07; gs.frame.push(box(w, fw, 0.07, x + w / 2, y + fw / 2, back + 0.03), box(w, fw, 0.07, x + w / 2, y + h - fw / 2, back + 0.03), box(fw, h, 0.07, x + fw / 2, y + h / 2, back + 0.03), box(fw, h, 0.07, x + w - fw / 2, y + h / 2, back + 0.03),
    box(0.05, h, 0.06, x + w / 2, y + h / 2, back + 0.03), box(w, 0.04, 0.06, x + w / 2, y + h * 0.62, back + 0.03));
  gs.sill.push(box(w + 0.24, 0.07, d + 0.1, x + w / 2, y - 0.035, -d / 2 + 0.05));
  if (shutters) for (const sd of [-1, 1]) { const sw = w / 2 + 0.02; const hx = sd < 0 ? x : x + w; const g = new THREE.BoxGeometry(sw, h, 0.04); g.translate(sd * sw / 2, 0, 0); g.rotateY(sd * -0.08); g.translate(hx, y + h / 2, 0.03 + 0.02);
    gs.shut.push(g); for (const yy of [0.18, h - 0.18]) gs.iron.push(box(sw * 0.8, 0.03, 0.012, hx + sd * sw * 0.42, y + yy, 0.08)); }
  for (const k in gs) for (const g of gs[k]) g.applyMatrix4(place);
  return gs;
}
const M4 = (x, y, z, ry = 0) => new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), ry), V(1, 1, 1));

export function buildSet() {
  // ground: brick everywhere, sandstone kerb along the walls
  const gr = new THREE.PlaneGeometry(60, 60, 1, 1); gr.rotateX(-Math.PI / 2); mesh(gr, MAT.brick).castShadow = false;
  const kit = { glass: [], frame: [], sill: [], shut: [], iron: [] }; const add = (k) => { for (const n in k) kit[n].push(...k[n]); };

  // NORTH house: 28 m wide, 8.4 m to the eaves, windows on two floors, door + steps
  { const W = 28, Ht = 8.4, d = 0.45, x0 = -14, place = M4(x0, 0, LAY.northZ);
    const wins = []; const dx = LAY.door.x - x0;
    wins.push([dx - 1.1, 0.75, 2.2, 2.6, true]);                                   // arched doorway (door sits in it)
    for (const xx of [2.2, 6.4, 15.2, 19.4, 23.6]) wins.push([xx, 1.6, 1.15, 1.55]);
    for (const xx of [2.2, 6.4, dx - 0.58, 15.2, 19.4, 23.6]) wins.push([xx, 5.0, 1.15, 1.6]);
    facade(W, Ht, d, wins, MAT.plaster, place);
    for (const w of wins.slice(1)) add(windowKit(w[0], w[1], w[2], w[3], d, place));
    mesh(box(W + 0.1, 0.95, 0.08, x0 + W / 2, 0.475, LAY.northZ + 0.04), MAT.sand);                  // base course
    mesh(box(W + 0.1, 0.22, 0.14, x0 + W / 2, Ht - 0.11, LAY.northZ + 0.07), MAT.sand);              // cornice
    mesh(box(W + 0.6, 0.12, 6, x0 + W / 2, Ht + 0.02, LAY.northZ - 2.6), MAT.plaster);               // roof edge slab
    const roof = new THREE.BoxGeometry(W + 0.8, 0.14, 5.2); roof.rotateX(0.42); roof.translate(x0 + W / 2, Ht + 1.15, LAY.northZ - 2.1); mesh(roof, MAT.tiles);
    for (let i = 0; i < 40; i++) mesh(box(0.1, 0.12, 0.5, x0 + 0.4 + i * 0.7, Ht - 0.02, LAY.northZ + 0.2), MAT.wood, true);   // rafter ends under the eave
    // steps up to the door: three sandstone steps
    for (let i = 0; i < 3; i++) mesh(box(3.6 - i * 0.3, 0.25, 1.35 - i * 0.4, LAY.door.x, 0.125 + i * 0.25, LAY.northZ + 0.68 - i * 0.2), MAT.sand);
  }
  // WEST house (whitewashed), facing +x
  { const W = 29, Ht = 7.2, d = 0.42, place = M4(LAY.westX, 0, LAY.northZ + W - 0.0 + 0.001, Math.PI / 2);
    // local x runs along −z → windows from the south end
    const wins = []; for (const xx of [2.0, 6.5, 11.0, 17.5, 22.0]) { wins.push([xx, 1.5, 1.1, 1.5]); wins.push([xx, 4.5, 1.1, 1.5]); }
    wins.push([14.0, 0, 1.6, 2.4, true]);
    facade(W, Ht, d, wins, MAT.white, place);
    for (const w of wins.slice(0, -1)) add(windowKit(w[0], w[1], w[2], w[3], d, place));
    mesh(box(0.08, 0.8, W, LAY.westX + 0.04, 0.4, LAY.northZ + W / 2), MAT.sand);
    const roof = new THREE.BoxGeometry(5, 0.14, W + 0.6); roof.rotateZ(-0.42); roof.translate(LAY.westX - 2.0, Ht + 1.1, LAY.northZ + W / 2); mesh(roof, MAT.tiles);
    const dk = box(1.6, 2.4, 0.1, 0, 1.2, -0.3); dk.applyMatrix4(place); mesh(box(0.1, 2.4 + 0.8, 1.6, LAY.westX - 0.35, 1.2, LAY.northZ + W - 14.8), DARK);
  }
  // SOUTH arched wall (behind the camera for reverse shots)
  { const W = 25, Ht = 4.6, d = 0.6, place = M4(LAY.eastX, 0, LAY.southZ, Math.PI);
    const wins = []; for (const xx of [3, 9.5, 16]) wins.push([xx, 0, 2.6, 2.4, true]);
    facade(W, Ht, d, wins, MAT.stone, place);
    mesh(box(W, 0.25, d + 0.2, 0.25, Ht + 0.12, LAY.southZ - 0.3), MAT.sand);
    for (const xx of [3, 9.5, 16]) mesh(box(2.6, 4, 0.1, LAY.eastX - xx - 1.3, 1.6, LAY.southZ + 2.2), MAT.plaster);   // what is seen through the arches
  }
  // EAST curtain wall + ROUND TOWER
  { mesh(box(0.8, 5.2, 29, LAY.eastX + 0.4, 2.6, LAY.northZ + 14.5), MAT.stone); mesh(box(1.0, 0.3, 29, LAY.eastX + 0.4, 5.35, LAY.northZ + 14.5), MAT.sand);
    for (let i = 0; i < 22; i++) mesh(box(0.8, 0.6, 0.7, LAY.eastX + 0.4, 5.8, LAY.northZ + 0.6 + i * 1.3), MAT.stone);
    const T = LAY.tower, R = LAY.towerR, Ht = LAY.towerH;
    const body = new THREE.CylinderGeometry(R, R * 1.06, Ht, 56, 1, true); body.translate(T.x, Ht / 2, T.z);
    // cylinder UVs: u around (circumference), v up — in metres
    const uv = body.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 2 * Math.PI * R, uv.getY(i) * Ht);
    const tw = new THREE.Mesh(body, MAT.stone); tw.castShadow = tw.receiveShadow = true; SET.add(tw);
    const cap = new THREE.CircleGeometry(R, 40); cap.rotateX(-Math.PI / 2); cap.translate(T.x, Ht - 0.05, T.z); mesh(cap, MAT.sand);
    const ring = new THREE.CylinderGeometry(R + 0.35, R, 0.6, 56, 1, true); ring.translate(T.x, Ht + 0.3, T.z); mesh(ring, MAT.sand);   // corbel band
    const par = new THREE.CylinderGeometry(R + 0.35, R + 0.35, 0.9, 56, 1, true); par.translate(T.x, Ht + 1.05, T.z); mesh(par, MAT.stone);
    const mg = []; for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2; mg.push(box(0.75, 0.75, 0.45, T.x + Math.cos(a) * (R + 0.18), Ht + 1.85, T.z + Math.sin(a) * (R + 0.18), -a + Math.PI / 2)); } mesh(merge(mg), MAT.stone);
    for (const [a, y] of [[2.6, 3.2], [3.4, 6.6], [2.2, 9.4], [4.2, 9.0]]) { const g = box(0.14, 1.0, 0.3, T.x + Math.cos(a) * (R - 0.05), y, T.z + Math.sin(a) * (R - 0.05), -a + Math.PI / 2); mesh(g, DARK, false); }
    // tower door (Poly Haven large castle door) is placed in loadProps
  }
  // utility pole + wires running over the south-west corner
  { const P = LAY.pole; mesh(cyl(V(P.x, 0, P.z), V(P.x, 10.5, P.z), 0.15, 14, 0.12), POLE, false);
    mesh(box(2.2, 0.12, 0.12, P.x, 9.6, P.z), POLE); const ins = [];
    for (const dx of [-0.9, 0, 0.9]) ins.push(cyl(V(P.x + dx, 9.66, P.z), V(P.x + dx, 9.86, P.z), 0.05, 10, 0.07));
    const gm = new THREE.MeshPhysicalMaterial({ color: 0x5fa38f, roughness: 0.1, transmission: 0, clearcoat: 1 }); mesh(merge(ins), gm, false);
    const wp = []; for (const dx of [-0.9, 0, 0.9]) { const a = V(P.x + dx, 9.86, P.z), b = V(P.x + dx + 14, 10.6, P.z + 26); const n = 24; for (let i = 0; i < n; i++) { const s0 = i / n, s1 = (i + 1) / n; const p0 = a.clone().lerp(b, s0), p1 = a.clone().lerp(b, s1); p0.y -= 1.6 * 4 * s0 * (1 - s0); p1.y -= 1.6 * 4 * s1 * (1 - s1); wp.push(cyl(p0, p1, 0.012, 5)); } }
    mesh(merge(wp), IRON, false); }
  for (const k in kit) if (kit[k].length) mesh(merge(kit[k]), { glass: GLASS, frame: FRAME, sill: MAT.sand, shut: MAT.planks, iron: IRON }[k], k !== "glass");
}

// ---------- sky + sun (Poly Haven "qwantani noon" pure sky, CC0) ----------
export function setSky() {
  const sky = tex("kit/ph/qwantani_noon_puresky/sky_4k.jpg", true); sky.wrapS = THREE.RepeatWrapping;
  H.backdrop.material = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { d: { value: sky } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform sampler2D d; varying vec2 vUv; void main(){ gl_FragColor = vec4(texture2D(d, vec2(1.0 - vUv.x, vUv.y)).rgb * 1.05, 1.0); }` });
  H.backdrop.scale.setScalar(1.6); H.floor.visible = false;
  const el = 50 * Math.PI / 180, az = 0.62; const dir = V(Math.cos(el) * Math.sin(az), Math.sin(el), Math.cos(el) * Math.cos(az));
  H.key.position.copy(dir.multiplyScalar(40)); H.key.target.position.set(0, 0, -3); H.key.color.setRGB(1, 0.95, 0.86); H.key.intensity = 4.6;
  const sc = H.key.shadow.camera; Object.assign(sc, { left: -22, right: 22, top: 22, bottom: -22, near: 1, far: 90 }); sc.updateProjectionMatrix(); H.key.shadow.mapSize.set(4096, 4096);
  H.key.shadow.bias = -0.0003; H.key.shadow.normalBias = 0.025; H.key.shadow.radius = 3;
  H.hemi.color.set(0xc4d8f2); H.hemi.groundColor.set(0x8a6a50); H.hemi.intensity = 1.25; H.envK.value = 0.3; H.rimA.intensity = 0; H.rimB.intensity = 0.25;
  scene.fog = new THREE.FogExp2(0xc9d8e6, 0.004); H.r.toneMappingExposure = 1.12; H.grade.uniforms.uVig.value = 0.22;
}
/** tighten the sun's shadow box around a point for close shots (sharper shadows) */
export function shadowFocus(c, half = 22) { const sc = H.key.shadow.camera; if (sc.right !== half) { Object.assign(sc, { left: -half, right: half, top: half, bottom: -half }); sc.updateProjectionMatrix(); }
  const d = H.key.position.clone().sub(H.key.target.position).normalize(); H.key.target.position.copy(c); H.key.position.copy(c).addScaledVector(d, 40); H.key.target.updateMatrixWorld(); }

// ---------- props ----------
const gl = new GLTFLoader();
const cache = {};
export async function glb(url) { const g = await (cache[url] ||= gl.loadAsync(url)); const o = g.scene.clone(true); o.traverse((m) => { if (m.isMesh) { m.castShadow = m.receiveShadow = true; } }); return o; }
const ph = (n) => `kit/ph/${n}/${n}_1k.gltf`;
/** fit a model: scale so its largest/`axis` extent = len, sit it on y = 0, centre it on x/z */
export function fit(o, len, axis = "max") { const b = new THREE.Box3().setFromObject(o), s = b.getSize(V()); const L = axis === "max" ? Math.max(s.x, s.y, s.z) : s[axis]; o.scale.multiplyScalar(len / L);
  const b2 = new THREE.Box3().setFromObject(o), c = b2.getCenter(V()); o.position.x -= c.x; o.position.z -= c.z; o.position.y -= b2.min.y; const w = new THREE.Group(); w.add(o); return w; }
const put = (o, x, z, ry = 0, y = 0) => { o.position.set(x, y, z); o.rotation.y = ry; SET.add(o); return o; };
export const PROPS = {};
export async function loadProps() {
  const [plant1, plant2, planter, table, barrels, bottles, crate1, crate2, lamp, door, ammo, barrier, pot] = await Promise.all(
    ["potted_plant_01", "potted_plant_02", "planter_box_01", "outdoor_table_chair_set_01", "wooden_barrels_01", "wine_bottles_01", "wooden_crate_01", "wooden_crate_02", "street_lamp_02", "large_castle_door", "ammo_box", "concrete_road_barrier", "planter_pot_clay"].map((n) => glb(ph(n))));
  // north wall: planters + plants either side of the steps, café table by the west corner
  put(planter, -8.2, LAY.northZ + 0.6); for (const [x, o] of [[1.0, plant1], [-6.6, plant2]]) put(o, x, LAY.northZ + 0.55);
  put(plant1.clone(true), 9.6, LAY.northZ + 0.6); put(plant2.clone(true), 3.6, LAY.northZ + 0.55);
  put(pot, -11.2, -12.0); put(pot.clone(true), -11.3, 4.2);
  put(table, -9.0, -9.5, 0.4);
  // door in the north arch
  const dd = fit(door, 3.35, "y"); dd.scale.x *= 2.2 / Math.max(0.01, new THREE.Box3().setFromObject(dd).getSize(V()).x); put(dd, LAY.door.x, LAY.northZ - 0.25, 0, 0.75);
  const td = fit(door.clone(true), 2.6, "y"); put(td, LAY.tower.x - LAY.towerR * 1.06 - 0.02, LAY.tower.z + 0.3, -Math.PI / 2);
  // barrels with wine bottles on top (the bottle targets), crates, ammo box at the firing line, barrier
  put(barrels, LAY.bottles.x, LAY.bottles.z, 0.3); const bb = new THREE.Box3().setFromObject(barrels); put(bottles, LAY.bottles.x - 0.15, LAY.bottles.z, 0, bb.max.y);
  PROPS.bottles = bottles;
  put(crate1, -6.2, -13.8, 0.25); PROPS.crate = crate1; put(crate2, -6.0, -13.6, -0.3, new THREE.Box3().setFromObject(crate1).max.y);
  put(ammo, 1.6, 1.6, 0.6); put(barrier, -4.6, -6.5, 0.1); PROPS.ammo = ammo;
  put(lamp, 11.4, 4.5, -Math.PI / 2);
  // Objaverse (CC BY): Little Orange Scooter (dbugg1138), Carretilla cart (Alex.Moya)
  const sco = fit(await glb("assets/scooter_1dd9473a.glb"), 1.8, "max"); put(sco, LAY.scooter.x, LAY.scooter.z, 0.35); PROPS.scooter = sco;
  const cartRaw = await glb("assets/cart_9a9ff690.glb"); cartRaw.traverse((m) => { if (m.isMesh && !/L0/.test(m.name + m.parent?.name)) m.visible = false; });   // the file holds 3 carts: keep L0
  const cart = fit(cartRaw, 2.9, "max"); put(cart, LAY.cart.x, LAY.cart.z, Math.PI / 2 + 0.08); PROPS.cart = cart;
  const cpot = await glb(ph("planter_pot_clay")); PROPS.cartPot = fit(cpot, 0.42, "y"); SET.add(PROPS.cartPot);
  buildTargets();
}

// ---------- steel-plate target rack ----------
export const TGT = { plates: [] };
function buildTargets() {
  const T = LAY.targets; const g = new THREE.Group(); g.position.copy(T); SET.add(g);
  const steel = new THREE.MeshStandardMaterial({ color: 0x3c3f42, roughness: 0.6, metalness: 0.6 });
  const splat = H.canvasTex(256, 256, (c, w, h) => { c.fillStyle = "#f1f0ea"; c.fillRect(0, 0, w, h); H.reseed(11); for (let i = 0; i < 26; i++) { const x = 30 + H.rnd() * 196, y = 30 + H.rnd() * 196, r = 3 + H.rnd() * 9; c.fillStyle = "rgba(120,124,128,0.85)"; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); for (let k = 0; k < 6; k++) { const a = H.rnd() * 7; c.fillRect(x + Math.cos(a) * r, y + Math.sin(a) * r, 2 + H.rnd() * r, 1.5); } } });
  const plateM = new THREE.MeshStandardMaterial({ map: splat, roughness: 0.7, metalness: 0.1 });
  const ang = (a, b) => { const L = a.distanceTo(b); const s = new THREE.Shape(); s.moveTo(0, 0); s.lineTo(0.05, 0); s.lineTo(0.05, 0.006); s.lineTo(0.006, 0.006); s.lineTo(0.006, 0.05); s.lineTo(0, 0.05); const e = new THREE.ExtrudeGeometry(s, { depth: L, bevelEnabled: false }); _o.position.copy(a); _o.rotation.set(0, 0, 0); _o.lookAt(b); _o.updateMatrix(); e.applyMatrix4(_o.matrix); return e; };
  const fr = [ang(V(-2.2, 0, 0), V(-2.2, 1.6, 0)), ang(V(2.2, 0, 0), V(2.2, 1.6, 0)), ang(V(-2.25, 1.6, 0), V(2.25, 1.6, 0)), ang(V(-2.2, 0, -0.5), V(-2.2, 0, 0.5)), ang(V(2.2, 0, -0.5), V(2.2, 0, 0.5)), ang(V(-2.2, 0.05, -0.45), V(-2.2, 1.2, 0)), ang(V(2.2, 0.05, -0.45), V(2.2, 1.2, 0))];
  const fm = new THREE.Mesh(merge(fr), steel); fm.castShadow = fm.receiveShadow = true; g.add(fm);
  [-1.6, -0.55, 0.55, 1.6].forEach((x, i) => { const r = [0.2, 0.25, 0.15, 0.22][i]; const pv = new THREE.Group(); pv.position.set(x, 1.6, 0); g.add(pv);
    const ch = []; for (let k = 0; k < 6; k++) { const t = new THREE.TorusGeometry(0.018, 0.004, 5, 10); if (k % 2) t.rotateY(Math.PI / 2); t.translate(0, -0.03 - k * 0.032, 0); ch.push(t); }
    const chm = new THREE.Mesh(merge(ch), steel); pv.add(chm);
    const p = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.012, 40), plateM); p.rotation.x = Math.PI / 2; p.position.y = -0.2 - r; p.castShadow = true; pv.add(p);
    TGT.plates.push({ pv, r, x, hits: [] }); });
}
/** swing the plates: hits = [{ i, t }]: each hit kicks plate i backward, a damped pendulum (f ≈ 0.9 Hz) */
export function swingTargets(t, hits) { for (const [i, P] of TGT.plates.entries()) { let a = 0; for (const h of hits) if (h.i === i && t > h.t) { const s = t - h.t; a += 0.55 * Math.exp(-s * 1.4) * Math.sin(s * 5.6); } P.pv.rotation.x = -a; } }
