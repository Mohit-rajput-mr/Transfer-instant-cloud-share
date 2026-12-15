// YOUR BUNKER ON D-DAY — built on the owner's reference: a German machine-gunner's morning at a flanking casemate on a Normandy
// beach, one beat per line ("So… / But…"), first person at the gun, binocular views of the fleet, big one-word captions.
// Real-size world in metres: the beach runs along x, the sea is +z, the bluff rises behind (−z). Models: the owner's kit (CC BY /
// CC BY-SA / CC0, see README), Poly Haven textures + sky (CC0). Everything is computed from t alone (frames render in shards).
import { THREE, H } from "./kit/hd.js";
import { RGBELoader } from "./kit/lib/jsm/loaders/RGBELoader.js";
import { buildOcean } from "./ocean.js";
import { buildTerrain, heightAt, prop, glb, BEACH } from "./world.js";
import { buildBunker, BK, EMB } from "./bunker.js";
import { skinMG42, skinBeltBox, skinHedgehog, skinDestroyer, skinKar, weathered, PH } from "./skin.js";
import { loadGrenadier, loadPOV, loadCrowd, setWorldQ } from "./people.js";
const { V, clamp, smooth, prog, at, end, look, hudEl, hudShow } = H;
const scene = H.scene;
window.FADEIN = 0.25; window.FADEOUT = 1.2; window.THREE = THREE; window.NOENDCARD = 1;
H.$("endc").style.display = "none";
const sm = (x) => smooth(clamp(x));
const span = (t, a, b) => sm(prog(t, a, b));
const lerp = (a, b, k) => a + (b - a) * k;
const rnd = (i, k) => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); };
const UP = V(0, 1, 0);

// ---------------------------------------------------------------- word times (+ word-timed subtitles)
let WORDS = {}; try { WORDS = await (await fetch("vo/words.json")).json(); } catch (e) {}
const norm = (s) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
function W(key, word, nth = 0) {
  const AL = { thirtyfour: ["34"], thousand: ["000", "34000"] }, cand = [word, ...(AL[norm(word)] || [])].map(norm);
  const w = WORDS[key]; if (w) { let n = 0; for (const [tx, a] of w) if (cand.some((c) => norm(tx) === c || norm(tx).startsWith(c))) { if (n++ === nth) return at(key) + a; } }
  const L = H.L[key], ws = L.text.split(" "), tot = ws.reduce((s, x) => s + x.length + 2, 0); let acc = 0, n = 0;
  for (const x of ws) { if ((norm(x) === norm(word) || norm(x).startsWith(norm(word))) && n++ === nth) return L.at + (acc / tot) * L.dur; acc += x.length + 2; }
  console.log("W miss", key, word, nth); return L.at;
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

// ---------------------------------------------------------------- the sky: an overcast Normandy morning (Poly Haven farmland_overcast)
const HDR = await new RGBELoader().loadAsync("ph/farmland_overcast/farmland_overcast_2k.hdr");
HDR.generateMipmaps = true; HDR.minFilter = THREE.LinearMipmapLinearFilter; HDR.magFilter = THREE.LinearFilter; HDR.needsUpdate = true;
H.eqrTex = HDR; H.eqrU.uEqrRot.value = 0;
// the sky: the HDR is an inland farmland panorama whose tree line sits on the horizon — wrong behind a sea horizon.
// A dome samples it with the lowest band (the trees, 0–9° up) skipped, so the sky meets the sea; below the horizon it holds the haze.
const SKYU = { uSky: { value: HDR }, uInt: { value: 0.75 } };
const sky = new THREE.Mesh(new THREE.SphereGeometry(30000, 48, 24), new THREE.ShaderMaterial({ uniforms: SKYU, side: THREE.BackSide, depthWrite: false, fog: false,
  vertexShader: `varying vec3 vD; void main(){ vD = normalize((modelMatrix * vec4(position, 1.0)).xyz - cameraPosition); gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.0); gl_Position.z = gl_Position.w; }`,
  fragmentShader: `uniform sampler2D uSky; uniform float uInt; varying vec3 vD;
    void main(){ vec3 d = normalize(vD); float e = asin(clamp(d.y, -1.0, 1.0)); const float B = 0.16; float e2 = mix(B, 1.5707963, clamp(e, 0.0, 1.5707963) / 1.5707963);
      vec2 uv = vec2(atan(d.z, d.x) * 0.1591549 + 0.5, e2 * 0.3183099 + 0.5); gl_FragColor = vec4(texture2D(uSky, uv).rgb * uInt, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` }));
sky.renderOrder = -10; sky.frustumCulled = false; scene.add(sky); scene.background = null;
H.backdrop.visible = false; H.floor.visible = false;
H.bloom.enabled = false; H.bloom.strength = 0;
H.key.color.set(0xe8ecf0); H.rimA.intensity = 0; H.rimB.intensity = 0; H.key.shadow.mapSize.set(4096, 4096);
const SUN = V(0.62, 0.5, 0.6).normalize();   // a pale morning sun from the east-north-east, behind the cloud
scene.fog = new THREE.FogExp2(0x9aa3a8, 0.00011); scene.backgroundIntensity = 0.75;

// ---------------------------------------------------------------- textures
const TL = new THREE.TextureLoader(); const LOADS = [];
const T = (p, srgb) => { const t = TL.load(p); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };
const ph = (n, k, s) => T(`ph/${n}/${n}_${k}_1k.jpg`, s);
const tx = { concD: ph("concrete_wall_008", "diff", 1), concN: ph("concrete_wall_008", "nor_gl"), concR: ph("concrete_wall_008", "rough"),
  floorD: ph("concrete_floor_damaged_01", "diff", 1), floorN: ph("concrete_floor_damaged_01", "nor_gl"), floorR: ph("concrete_floor_damaged_01", "rough"),
  woodD: ph("rough_wood", "diff", 1), woodN: ph("rough_wood", "nor_gl") };
const ttx = { sandW: ph("damp_beach_sand_02", "diff", 1), sandD: ph("coast_sand_01", "diff", 1), rock: ph("cliff_side", "diff", 1), grass: ph("aerial_grass_rock", "diff", 1), shingle: ph("clean_pebbles", "diff", 1) };

// ---------------------------------------------------------------- the world: beach, bluff, sea
const terrain = buildTerrain(ttx); terrain.castShadow = false; scene.add(terrain); const TU = terrain.userData.U;
const ocean = buildOcean(HDR), OU = ocean.userData.U; scene.add(ocean); OU.uSun.value.copy(SUN);
const TIDE = -0.4;   // low tide (the landing was timed for it: the obstacles stand dry); the water's edge is at z ≈ 256
const sandY = (z) => BEACH.y0 - BEACH.slope * z;
const shoreZ = (lv) => (BEACH.y0 - lv) / BEACH.slope;

// ---------------------------------------------------------------- the casemate (built in bunker.js), placed at the foot of the bluff
const BP = V(0, 3.0, -8);   // interior floor
const bunker = buildBunker(tx); bunker.position.copy(BP); scene.add(bunker); bunker.updateMatrixWorld(true); const BU = bunker.userData;
const bw = (x, y, z) => bunker.localToWorld(V(x, y, z));
// holes in the ground for the rooms (the terrain must never show inside): casemate, corridor, T, supply room
TU.uCutA.value[0].set(-BK.hx - 1.4, BP.y - 0.2, -BK.hz - 1.4 + BP.z); TU.uCutB.value[0].set(BK.hx + 1.4, BP.y + BK.h + 1.5, BK.hz + 1.3 + BP.z);
TU.uCutA.value[1].set(BU.supply.x0 - 0.4, BP.y - 0.2, BU.supply.z0 - 0.5 + BP.z); TU.uCutB.value[1].set(BU.door.x1 + 3.0, BP.y + 2.8, -BK.hz + BP.z);

// ---------------------------------------------------------------- the gun: MG42 on its mount under the slit
const GUN = new THREE.Group(); bunker.add(GUN);
const PIV = V(BK.hx - 0.28, 1.13, 0.0);   // the mount's pivot (local), the barrel through the slit
GUN.position.copy(PIV);
const mg = await prop("low-poly_mg42.glb", 1.22); skinMG42(mg); mg.traverse((o) => { if (o.isMesh && o.material && o.material.name === "olive") o.visible = false; }); mg.rotation.y = 0; GUN.add(mg);
{ const b = new THREE.Box3().setFromObject(mg); mg.position.x -= 0.0; mg.position.y = -0.09; }
// the gun's own frame: +x is the muzzle. Grips (measured on the model): pistol grip, top cover, barrel jacket, butt.
const GP = { grip: V(-0.26, -0.02, 0.032), stockTop: V(-0.46, 0.11, 0.032),   // grip/stock measured on the mesh (vertex slices below the receiver), 2026-12-15
  grip0: V(-0.34, -0.12, 0.0), top: V(-0.15, 0.02, 0.0), jacket: V(0.25, 0.09, 0.032), muzzle: V(0.66, 0.09, 0.032), butt: V(-0.58, -0.05, 0) };
// mount: a steel post on the table
{ const st = weathered({ base: "metal_plate", tint: 0x2c2e30, metal: 0.7, rough: 0.8, scale: 3, rust: 0.15, grime: 0.5 });
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.05, 0.16, 16), st); post.position.set(PIV.x, 1.05, 0); bunker.add(post);
  const yoke = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.05, 0.1), st); yoke.position.set(0, -0.04, 0); GUN.add(yoke); }
// the barrel glow (red hot), the muzzle flash, the hot-barrel shimmer
const glowM = new THREE.MeshBasicMaterial({ color: 0xff3a10, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
const glow = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.3, 16), glowM); glow.rotation.z = Math.PI / 2; glow.position.set(0.33, 0.09, 0.032); GUN.add(glow);
const flashTex = (() => { const c = document.createElement("canvas"); c.width = c.height = 256; const g = c.getContext("2d");
  const gr = g.createRadialGradient(128, 128, 0, 128, 128, 128); gr.addColorStop(0, "rgba(255,250,220,1)"); gr.addColorStop(0.25, "rgba(255,200,90,0.9)"); gr.addColorStop(0.6, "rgba(255,120,30,0.35)"); gr.addColorStop(1, "rgba(255,80,0,0)");
  g.fillStyle = gr; g.fillRect(0, 0, 256, 256); g.globalCompositeOperation = "lighter";
  for (let i = 0; i < 5; i++) { const a = i * 1.257 + 0.3, gr2 = g.createLinearGradient(128, 128, 128 + Math.cos(a) * 120, 128 + Math.sin(a) * 120); gr2.addColorStop(0, "rgba(255,220,140,0.7)"); gr2.addColorStop(1, "rgba(255,140,40,0)"); g.strokeStyle = gr2; g.lineWidth = 14; g.beginPath(); g.moveTo(128, 128); g.lineTo(128 + Math.cos(a) * 120, 128 + Math.sin(a) * 120); g.stroke(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
const flash = new THREE.Sprite(new THREE.SpriteMaterial({ map: flashTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0 })); flash.scale.setScalar(0.5); GUN.add(flash); flash.position.copy(GP.muzzle).add(V(0.12, 0, 0));
const flashL = new THREE.PointLight(0xffb060, 0, 7, 2); GUN.add(flashL); flashL.position.copy(GP.muzzle).add(V(-0.2, 0.05, 0));
// the ammunition belt: brass rounds in steel links, hanging from the box on the left into the feed tray
const beltBox = await prop("vr_ready_mg42_belt_box_-_low_poly.glb", 0.3); skinBeltBox(beltBox); beltBox.position.set(BK.hx - 0.45, 0.98, -0.62); beltBox.rotation.y = Math.PI / 2; bunker.add(beltBox);
const beltBox2 = beltBox.clone(); beltBox2.position.set(BK.hx - 0.7, 0.98, 0.75); bunker.add(beltBox2);
const RND_N = 40; const round = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.0062, 0.0062, 0.078, 8).rotateZ(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xb8913f, metalness: 1, roughness: 0.32 }), RND_N);
round.castShadow = true; bunker.add(round);
const links = new THREE.InstancedMesh(new THREE.BoxGeometry(0.012, 0.016, 0.03), new THREE.MeshStandardMaterial({ color: 0x2a2a2a, metalness: 0.8, roughness: 0.5 }), RND_N); links.castShadow = true; bunker.add(links);
const beltPath = (u) => { const a = V(BK.hx - 0.45, 1.18, -0.55), c = bunker.worldToLocal(GUN.localToWorld(V(-0.12, 0.01, -0.05))), b = V((a.x + c.x) / 2, Math.min(a.y, c.y) - 0.09, (a.z + c.z) / 2 + 0.05);
  return a.clone().multiplyScalar((1 - u) * (1 - u)).add(b.clone().multiplyScalar(2 * u * (1 - u))).add(c.clone().multiplyScalar(u * u)); };
// spent cases on the floor (they pile up as you fire), and the ones in the air
const CASE_N = 220; const cases = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.0055, 0.0055, 0.057, 7), new THREE.MeshStandardMaterial({ color: 0xa8843a, metalness: 1, roughness: 0.4 }), CASE_N); cases.castShadow = true; bunker.add(cases);
// a spare barrel (for the barrel change) and the asbestos mitt
const spare = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.56, 14), weathered({ base: "metal_plate", tint: 0x303234, metal: 0.8, rough: 0.6, scale: 4, rust: 0.05, grime: 0.3 })); spare.rotation.z = Math.PI / 2; bunker.add(spare);

// ---------------------------------------------------------------- the room's things: field phone, helmet, rifles, crates, a bench
const phone = await prop("german_field_telephone.glb", 0.3); phone.position.set(BK.hx - 0.55, 0.98, 0.55); phone.rotation.y = -Math.PI / 2 + 0.4; bunker.add(phone);
const binoc = await prop("german_binocular_6x30.glb", 0.17); binoc.position.set(BK.hx - 0.7, 0.98, -0.25); binoc.rotation.y = 1.2; bunker.add(binoc);
const helm = await prop("german_stahlhelm_m16_ww1.glb", 0.3); helm.position.set(-BK.hx + 0.25, 1.5, -1.2); helm.rotation.set(0.3, 0.5, 0); bunker.add(helm);
for (let i = 0; i < 3; i++) { const k = await prop("kar98k_free_model.glb", 1.1); skinKar(k); k.rotation.set(0, Math.PI / 2, -1.35); k.position.set(-BK.hx + 0.12, 0.05, 0.2 + i * 0.22); bunker.add(k); }
// ammunition boxes: rough wooden crates with rope handles and a stencil (built here: the kit's crates carry other armies' markings)
const boxTex = (() => { const c = document.createElement("canvas"); c.width = 512; c.height = 256; const g = c.getContext("2d"); g.fillStyle = "rgba(0,0,0,0)"; g.fillRect(0, 0, 512, 256);
  g.fillStyle = "rgba(20,18,14,0.85)"; g.font = "bold 64px monospace"; g.fillText("PATRONEN", 70, 110); g.font = "bold 40px monospace"; g.fillText("7,9 mm  S.m.K.  1500", 60, 175); g.fillRect(40, 200, 430, 8);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
const boxWood = weathered({ base: "rough_wood", tint: 0x8a7656, metal: 0, rough: 1, scale: 2.2, rust: 0, grime: 0.6 }), boxEdge = weathered({ base: "rough_wood", tint: 0x5a4a34, metal: 0, rough: 1, scale: 2.2, rust: 0, grime: 0.7 });
const ropeM = new THREE.MeshStandardMaterial({ color: 0x8a7a5a, roughness: 1 });
function ammoBox(w = 0.62, h = 0.3, d = 0.34) { const g = new THREE.Group(); const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), boxWood); b.position.y = h / 2; b.castShadow = b.receiveShadow = true; g.add(b);
  for (const sx of [-1, 1]) { const e = new THREE.Mesh(new THREE.BoxGeometry(0.04, h + 0.01, d + 0.01), boxEdge); e.position.set(sx * (w / 2 - 0.03), h / 2, 0); g.add(e);
    const r = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.008, 6, 12, Math.PI), ropeM); r.position.set(sx * (w / 2 + 0.005), h * 0.62, 0); r.rotation.y = Math.PI / 2; g.add(r); }
  const lab = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.8, h * 0.6), new THREE.MeshStandardMaterial({ map: boxTex, transparent: true, roughness: 1, depthWrite: false })); lab.position.set(0, h / 2, d / 2 + 0.002); g.add(lab);
  const lab2 = lab.clone(); lab2.position.z = -d / 2 - 0.002; lab2.rotation.y = Math.PI; g.add(lab2); return g; }
for (let i = 0; i < 5; i++) { const b = ammoBox(); b.position.set(-0.9 + (i % 3) * 0.66, Math.floor(i / 3) * 0.3, BK.hz - 0.25); b.rotation.y = (rnd(i, 3) - 0.5) * 0.15; bunker.add(b); }
const ammoCrate = ammoBox(); bunker.add(ammoCrate);   // the last crate (dragged in by the sergeant)
const bench = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.06, 2.0), BU.wood); bench.position.set(-BK.hx + 0.35, 0.45, 0.6); bench.castShadow = true; bunker.add(bench);
for (const z of [-0.2, 1.4]) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.45, 0.3), BU.wood); l.position.set(-BK.hx + 0.35, 0.22, z); bunker.add(l); }
// supply room: stacked crates and belt boxes
for (let i = 0; i < 14; i++) { const c = ammoBox(); c.position.set(BU.supply.x0 + 0.45 + (i % 3) * 0.68, Math.floor(i / 6) * 0.3, BU.supply.z0 + 0.4 + (Math.floor(i / 3) % 2) * 0.4); c.rotation.y = (rnd(i, 5) - 0.5) * 0.2; bunker.add(c); }
// sandbags outside the slit and on the roof edge
const bags = await prop("sandbag_wall.glb", 6); bags.position.set(BK.hx + 7, 0.0, -3.3); bags.rotation.y = 0.1; bunker.add(bags);

// ---------------------------------------------------------------- the beach: obstacles (Czech hedgehogs, mined stakes), wire
const HOG_N = 140, STK_N = 220;
async function instanced(file, size, n, skin) { const p = await prop(file, size); if (skin) skin(p); p.updateMatrixWorld(true); const out = [];
  p.traverse((o) => { if (!o.isMesh) return; const im = new THREE.InstancedMesh(o.geometry, o.material, n); im.userData.base = o.matrixWorld.clone(); im.castShadow = true; im.receiveShadow = true; im.frustumCulled = false; out.push(im); scene.add(im); });
  const _m = new THREE.Matrix4(); return { out, set: (i, m) => { for (const im of out) { _m.multiplyMatrices(m, im.userData.base); im.setMatrixAt(i, _m); } }, done: (c) => { for (const im of out) { im.count = c ?? n; im.instanceMatrix.needsUpdate = true; } } }; }
const hogs = await instanced("czech_hedgehog.glb", 2.0, HOG_N, skinHedgehog);
// the stakes: rough logs ~3 m long, driven in leaning toward the sea, a Teller mine wired on the top (Rommel's "asparagus")
const stakes = (() => { const g = new THREE.CylinderGeometry(0.09, 0.12, 3.2, 9, 4); g.translate(0, 1.6, 0);
  { const P = g.attributes.position; for (let i = 0; i < P.count; i++) { const y = P.getY(i); const k = 1 + 0.08 * Math.sin(y * 7 + P.getX(i) * 30); P.setX(i, P.getX(i) * k); P.setZ(i, P.getZ(i) * k); } g.computeVertexNormals(); }
  const m = weathered({ base: "rough_wood", tint: 0x6f5a44, metal: 0, rough: 1, scale: 1.5, rust: 0, grime: 0.8 });
  const im = new THREE.InstancedMesh(g, m, STK_N); im.castShadow = true; im.receiveShadow = true; im.frustumCulled = false; scene.add(im);
  return { set: (i, M) => im.setMatrixAt(i, M), done: (c) => { im.count = c ?? STK_N; im.instanceMatrix.needsUpdate = true; } }; })();
const mines = await instanced("soviet_at_land_mine.glb", 0.3, STK_N);
const OB = [];   // obstacle positions (world) for the binocular shots
{ const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = V(1, 1, 1);
  let h = 0, s = 0;
  for (let row = 0; row < 3; row++) for (let i = 0; i < 120; i++) {
    const x = -600 + i * 14 + rnd(i, row) * 8, z = 95 + row * 32 + rnd(i, row + 5) * 10, y = sandY(z) - 0.15;
    if (row === 1 && h < HOG_N) { Q.setFromEuler(new THREE.Euler(0, rnd(i, 9) * 3, 0)); M.compose(V(x, y, z), Q, S); hogs.set(h++, M); OB.push([x, z, 0]); }
    else if (s < STK_N) { // stakes lean toward the sea (a boat runs up them onto the mine)
      Q.setFromEuler(new THREE.Euler(0.55 + rnd(i, 3) * 0.12, (rnd(i, 4) - 0.5) * 0.3, 0, "YXZ")); M.compose(V(x, y - 0.3, z), Q, S); stakes.set(s, M);
      const tip = V(0, 2.9, 0).applyQuaternion(Q).add(V(x, y - 0.3, z)); M.compose(tip, Q, S); mines.set(s++, M); OB.push([x, z, 1, tip.clone()]); } }
  hogs.done(h); stakes.done(s); mines.done(s); }
// the bocage inland: fields boxed by thick hedgerows on earth banks, a few big trees, stone farm buildings
{ const g = new THREE.IcosahedronGeometry(1, 4); { const P = g.attributes.position; for (let i = 0; i < P.count; i++) { const v = V(P.getX(i), P.getY(i), P.getZ(i)); const k = 1 + 0.22 * Math.sin(v.x * 5.1 + v.y * 3.7) * Math.sin(v.z * 4.3 + v.x * 2.1); P.setXYZ(i, v.x * k, v.y * k, v.z * k); } g.computeVertexNormals(); }
  const leaf = weathered({ base: "aerial_grass_rock", tint: 0x56653a, metal: 0, rough: 1, scale: 0.35, rust: 0, grime: 0.5 });
  const NH = 2600; const im = new THREE.InstancedMesh(g, leaf, NH); im.castShadow = false; im.receiveShadow = true; im.frustumCulled = false; scene.add(im);
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(); let n = 0;
  const hedge = (x0, z0, x1, z1) => { const L = Math.hypot(x1 - x0, z1 - z0), k = Math.floor(L / 6); for (let i = 0; i <= k && n < NH; i++) { const x = lerp(x0, x1, i / k) + (rnd(n, 1) - 0.5) * 3, z = lerp(z0, z1, i / k) + (rnd(n, 2) - 0.5) * 3;
      const tree = rnd(n, 3) < 0.12, sx = tree ? 6 + rnd(n, 4) * 3 : 3 + rnd(n, 4) * 1.5; Q.setFromEuler(new THREE.Euler(0, rnd(n, 5) * 6, 0));
      M.compose(V(x, heightAt(x, z) + (tree ? 7 : 1.6), z), Q, V(sx, tree ? sx * 1.2 : 2.2 + rnd(n, 6), sx)); im.setMatrixAt(n++, M); } };
  for (let fx = -1500; fx < 1700; fx += 160 + rnd(fx, 1) * 60) hedge(fx, -260, fx + (rnd(fx, 2) - 0.5) * 60, -1900);
  for (let fz = -270; fz > -1900; fz -= 120 + rnd(fz, 3) * 60) hedge(-1500, fz, 1700, fz + (rnd(fz, 4) - 0.5) * 40);
  im.count = n; im.instanceMatrix.needsUpdate = true;
  const stone = weathered({ base: "concrete_wall_008", tint: 0xa49a88, metal: 0, rough: 1, scale: 0.3, rust: 0, grime: 0.6 }), roof = weathered({ base: "rough_wood", tint: 0x4a3c34, metal: 0, rough: 1, scale: 0.3, rust: 0, grime: 0.5 });
  for (let i = 0; i < 14; i++) { const x = -1200 + rnd(i, 7) * 2600, z = -260 - rnd(i, 8) * 1500, y = heightAt(x, z); const b = new THREE.Mesh(new THREE.BoxGeometry(14, 6, 8), stone); b.position.set(x, y + 3, z); b.rotation.y = rnd(i, 9) * 3; scene.add(b);
    const r = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 6.2, 4, 4, 1).rotateY(Math.PI / 4).scale(1.6, 1, 0.95), roof); r.position.set(x, y + 8, z); r.rotation.y = b.rotation.y; scene.add(r); } }
// barbed wire along the shingle
const WIRE = []; for (let i = 0; i < 16; i++) { const w = await prop("barbed_wire_wooden_-_2part.glb", 12.5); const x = -40 + i * 12.6; w.position.set(x, heightAt(x, 6) - 0.05, 6); w.rotation.y = 0; scene.add(w); WIRE.push(w); }

// ---------------------------------------------------------------- the fleet: transports (Liberty ships), battleships, destroyers
const SHIP_YAW0 = window.SHIPYAW ?? Math.PI;   // the models' bows point +z (checked side-on): turn them to −z, toward the beach
const libs = await instanced("liberty_ship.glb", 135, 260);
const bbs = await instanced("french_battleship_lorraine.glb", 178, 6);
const dds = await instanced("french_destroyer_la_bourdonnais.glb", 120, 24);
// every ship comes in bow-first toward the beach (−z), a little angled, at its own slow speed; placed per frame by fleetAt(t)
const SHIPS = [];
for (let i = 0; i < 260; i++) SHIPS.push({ m: libs, i, x: -6500 + rnd(i, 1) * 13000, z: 2400 + rnd(i, 2) * 6000, y: -3.5, yaw: (rnd(i, 3) - 0.5) * 0.7, v: 2 + rnd(i, 9) * 2.5 });
const BBP = [[-2600, 5200], [1500, 5800], [4200, 4800], [-5200, 6600], [300, 4300], [-900, 7000]];
BBP.forEach(([x, z], i) => SHIPS.push({ m: bbs, i, x, z, y: -6.5, yaw: (rnd(i, 4) - 0.5) * 0.9, v: 1.2 }));
for (let i = 0; i < 24; i++) SHIPS.push({ m: dds, i, x: -4000 + rnd(i, 5) * 8000, z: 1400 + rnd(i, 6) * 1800, y: -2.5, yaw: (rnd(i, 8) - 0.5) * 0.8, v: 3 + rnd(i, 10) * 2 });
const FLEET = SHIPS.filter((s) => s.m === libs).map((s) => V(s.x, 0, s.z));
function fleetAt(t) { const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = V(1, 1, 1);
  for (const s of SHIPS) { const z = s.z - s.v * t; Q.setFromEuler(new THREE.Euler(0, SHIP_YAW0 + s.yaw, 0)); M.compose(V(s.x - Math.sin(s.yaw) * s.v * t, s.y, z), Q, S); s.m.set(s.i, M); }
  libs.done(); bbs.done(); dds.done(); }
fleetAt(0);
const BBPOS = [V(-2600, 18, 5200), V(1500, 18, 5800), V(4200, 18, 4800), V(-5200, 18, 6600), V(300, 18, 4300), V(-900, 18, 7000)];
// the destroyer that comes in to the beach (a Fletcher, re-skinned)
const dd = await prop("fletcher.glb", 114); skinDestroyer(dd); scene.add(dd);
// its two forward 5-inch mounts are their own nodes (Plane.003 = mount 51, Plane.005 = mount 52; x forward, z up): they can traverse
const DDM = ["Plane003", "Plane.003", "Plane005", "Plane.005"].map((n) => dd.getObjectByName(n)).filter(Boolean).filter((o, i, a) => a.indexOf(o) === i);
const SLIT = () => bw(BK.hx + 0.4, 1.2, 0);
function ddGuns(t) { const k = sm(span(t, TT.aim - 0.15, TT.aim + 0.75)); dd.updateMatrixWorld(true);
  for (const m of DDM) { const q = m.parent.worldToLocal(SLIT()).sub(m.position); m.rotation.set(0, 0, k * Math.atan2(q.y, q.x)); } }
function ddMount() { dd.updateMatrixWorld(true); return DDM[0] ? DDM[0].getWorldPosition(V()) : ddAt(0, 40, 0, 6); }
const DDX = 620;   // it runs in toward the beach in front of our slit, about 600 m down the beach
// the landing craft (LCVP "Higgins boats")
const LC_N = 26, lcs = [];
for (let i = 0; i < LC_N; i++) { const b = await prop("lcvp_higgins_boat.glb", 11.0); scene.add(b); lcs.push(b); }

// ---------------------------------------------------------------- the planes: B-17s at 3,500 m, P-47s low
const b17 = await instanced("b-17g_flying_fortress__mary_alice.glb", 31.6, 120);
const p47 = await instanced("plane__p-47_thunderbolt_490460.glb", 11, 12);

// ---------------------------------------------------------------- the people
const sgt = await loadGrenadier(); scene.add(sgt.holder);
const cmd = await loadGrenadier(); scene.add(cmd.holder);
const me = await loadGrenadier(); scene.add(me.holder); me.holder.visible = false;   // "you", seen once: the call   // the commander (last beats) / the comrade in the trench
const pov = await loadPOV(); scene.add(pov.holder);
const crowd = await loadCrowd(1800); scene.add(crowd.group);
// the asbestos mitt for the barrel change: thick grey-white woven fabric, sooty
const ASB = (await import("./skin.js")).weathered({ base: "rough_wood", tint: 0xd9d2c2, metal: 0, rough: 1, scale: 18, rust: 0, grime: 0.8 });
// a field-telephone handset (black Bakelite): grip bar along +y, the ear cup at the top, the mouthpiece at the bottom, both facing +z
function mkHandset() { const m = new THREE.MeshStandardMaterial({ color: 0x161514, roughness: 0.35, metalness: 0.05 }); const g = new THREE.Group();
  const bar = new THREE.Mesh(new THREE.CapsuleGeometry(0.014, 0.15, 6, 12), m); g.add(bar);
  for (const [y, r] of [[0.095, 0.03], [-0.095, 0.026]]) { const c = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 0.8, 0.03, 18), m); c.rotation.x = Math.PI / 2; c.position.set(0, y, 0.018); g.add(c);
    const k = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.014, 0.035, 10), m); k.position.set(0, y * 0.86, 0.008); k.rotation.x = Math.sign(y) * 0.5; g.add(k); }
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; }); return g; }
const handset = mkHandset(); scene.add(handset);
const povHS = mkHandset(); povHS.visible = false; scene.add(povHS);   // the one you lift in the bunker

// ---------------------------------------------------------------- the trench on the bluff top (for the last beats)
const TR = { z: -86, x0: -70, x1: 70, w: 1.1, d: 1.15 };   // owner: walls half as high, so the field, the sandbags and the rest show over the top
const trY = (x) => heightAt(x, TR.z);
TU.uCutA.value[2].set(TR.x0, -100, TR.z - TR.w / 2); TU.uCutB.value[2].set(TR.x1, 400, TR.z + TR.w / 2);
const trench = new THREE.Group(); scene.add(trench);
{ const mud = weathered({ base: "brown_mud_02", tint: 0x8d7c68, metal: 0, rough: 1, scale: 0.5, rust: 0, grime: 0.6, side: THREE.DoubleSide });
  const plank = weathered({ base: "rough_wood", tint: 0x7a6650, metal: 0, rough: 1, scale: 1.0, rust: 0, grime: 0.7 });
  // walls follow the ground: one strip per side, the top at ground level, 2 m deep; duckboards on the floor; revetment posts
  for (const sd of [-1, 1]) { const P = [], I = []; const N = 140; for (let i = 0; i <= N; i++) { const x = TR.x0 + (TR.x1 - TR.x0) * i / N, g = trY(x), z = TR.z + sd * TR.w / 2;
      P.push(x, g + 0.05, z + sd * 0.12, x, g - TR.d, z); if (i < N) { const a = i * 2; I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
    const gg = new THREE.BufferGeometry(); gg.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); gg.setIndex(I); gg.computeVertexNormals();
    const w = new THREE.Mesh(gg, mud); w.receiveShadow = true; w.castShadow = true; trench.add(w); }
  { const P = [], I = []; const N = 140; for (let i = 0; i <= N; i++) { const x = TR.x0 + (TR.x1 - TR.x0) * i / N, g = trY(x) - TR.d; P.push(x, g, TR.z - TR.w / 2, x, g, TR.z + TR.w / 2); if (i < N) { const a = i * 2; I.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } }
    const gg = new THREE.BufferGeometry(); gg.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); gg.setIndex(I); gg.computeVertexNormals(); const f = new THREE.Mesh(gg, mud); f.receiveShadow = true; trench.add(f); }
  for (let x = TR.x0 + 1; x < TR.x1; x += 0.62) { const g = trY(x) - TR.d; const b = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.04, TR.w - 0.25), plank); b.position.set(x, g + 0.08, TR.z); b.rotation.y = (rnd(x, 1) - 0.5) * 0.1; b.receiveShadow = true; trench.add(b); }
  const PLN = { N: 1500, n: 0, im: new THREE.InstancedMesh(new THREE.BoxGeometry(1.62, 0.22, 0.035), plank, 1500) }, PLM = new THREE.Matrix4(); PLN.im.receiveShadow = true; PLN.im.castShadow = true; PLN.im.frustumCulled = false; trench.add(PLN.im);
  for (let x = TR.x0 + 0.5; x < TR.x1; x += 1.6) for (const sd of [-1, 1]) { const g = trY(x); const p = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, TR.d + 0.3, 8), plank); p.position.set(x, g - TR.d / 2, TR.z + sd * (TR.w / 2 - 0.04)); p.rotation.z = (rnd(x, sd) - 0.5) * 0.08; p.castShadow = true; trench.add(p);
    for (let k = 0; k < Math.ceil(TR.d / 0.235); k++) { if (PLN.n >= PLN.N) break; PLM.compose(V(x + 0.8, g - 0.12 - k * 0.235, TR.z + sd * (TR.w / 2 - 0.02)), new THREE.Quaternion().setFromEuler(new THREE.Euler((rnd(x, k) - 0.5) * 0.04, 0, (rnd(k, x) - 0.5) * 0.05)), V(1, 1, 1)); PLN.im.setMatrixAt(PLN.n++, PLM); } }
  PLN.im.count = PLN.n; PLN.im.instanceMatrix.needsUpdate = true;
  // sandbag parapet on the sea side
  for (let i = 0; i < 26; i++) { const bg = bags.clone(); const x = TR.x0 + 3 + i * 5.3; bg.position.set(x, trY(x) - 0.25, TR.z + TR.w / 2 + 0.9); bg.scale.setScalar(0.24); bg.rotation.y = (rnd(i, 8) - 0.5) * 0.1; trench.add(bg); }
  // the back parapet (spoil side) and a few sandbagged firing bays / dugout roofs along the line
  for (let i = 0; i < 14; i++) { const bg = bags.clone(); const x = TR.x0 + 7 + i * 9.7; bg.position.set(x, trY(x) - 0.3, TR.z - TR.w / 2 - 0.9); bg.scale.setScalar(0.2); bg.rotation.y = Math.PI + (rnd(i, 9) - 0.5) * 0.15; trench.add(bg); }
  for (let i = 0; i < 5; i++) { const x = -48 + i * 24, bg = bags.clone(); bg.position.set(x, trY(x) - 0.1, TR.z + TR.w / 2 + 2.4); bg.scale.setScalar(0.3); bg.rotation.y = Math.PI / 2; trench.add(bg); } }
const tPhone = phone.clone(); scene.add(tPhone);
// the rope ladders the climbers use
const ladders = []; for (let i = 0; i < 3; i++) { const l = await prop("ladder_rope.glb", 6); scene.add(l); ladders.push(l); }

// ---------------------------------------------------------------- smoke, dust, fire: billboard puffs (deterministic in t)
const puffTex = (() => { const c = document.createElement("canvas"); c.width = c.height = 128; const g = c.getContext("2d");
  for (let k = 0; k < 14; k++) { const x = 30 + Math.random() * 68, y = 30 + Math.random() * 68, r = 18 + Math.random() * 30; const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, "rgba(255,255,255,0.5)"); gr.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
const PUFFN = 2400, puffs = []; for (let i = 0; i < PUFFN; i++) { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: puffTex, transparent: true, depthWrite: false, opacity: 0, fog: true })); m.visible = false; m.renderOrder = 5; scene.add(m); puffs.push(m); }
let puffI = 0;
function runEmit(t, t0, t1, n, pos, { vel = V(0, 1, 0), spread = 1, size = [1, 4], life = 2, col = 0xffffff, op = 0.6, add = false, seed = 0 } = {}) {
  for (let i = 0; i < n; i++) { const ts = t0 + ((t1 - t0) * i) / n, age = t - ts; if (age < 0 || age > life || puffI >= PUFFN) continue;
    const m = puffs[puffI++], u = age / life, j = i + seed * 1000; const p = pos(ts, i).add(vel.clone().multiplyScalar(age * (0.6 + 0.8 * rnd(j, 6)))).add(V(rnd(j, 1) - 0.5, rnd(j, 2) * 0.5, rnd(j, 3) - 0.5).multiplyScalar(spread * (0.3 + u)));
    m.position.copy(p); m.quaternion.copy(H.cam.quaternion); m.rotateZ(rnd(j, 5) * 6.28 + age * 0.2); m.scale.setScalar(lerp(size[0], size[1], Math.sqrt(u)) * (0.8 + 0.4 * rnd(j, 4)));
    m.material.color.set(col); m.material.blending = add ? THREE.AdditiveBlending : THREE.NormalBlending; m.material.opacity = op * (1 - u) * Math.min(1, age * 6); m.visible = true; } }
/** a shell or bomb burst at p (world), time t0: fireball, black-grey column, sand/water thrown up */
function burst(t, t0, p, { big = 1, water = false, seed = 0 } = {}) {
  if (t < t0 || t > t0 + 9) return;
  runEmit(t, t0, t0 + 0.12, 6, () => p.clone().add(V(0, 1.5 * big, 0)), { vel: V(0, 6 * big, 0), spread: 4 * big, size: [3 * big, 9 * big], life: 0.6, col: 0xffa040, op: 0.9, add: true, seed: seed + 1 });
  runEmit(t, t0, t0 + 0.5, 16, () => p.clone().add(V(0, 2 * big, 0)), { vel: V(0.8, 7 * big, 0.3), spread: 7 * big, size: [4 * big, 18 * big], life: 7, col: water ? 0xe6ecef : 0x4a4540, op: water ? 0.8 : 0.85, seed: seed + 2 });
  runEmit(t, t0, t0 + 0.2, 10, () => p.clone(), { vel: V(0, 14 * big, 0), spread: 5 * big, size: [2 * big, 7 * big], life: 1.6, col: water ? 0xffffff : 0x9a8a70, op: 0.8, seed: seed + 3 });
}
/** a bomb far inland: a ground flash, a dark column that rises and leans with the wind, dirt thrown out */
const CRAT = new THREE.InstancedMesh(new THREE.CircleGeometry(1, 20), new THREE.MeshStandardMaterial({ color: 0x3a3026, roughness: 1, transparent: true, opacity: 0.6, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 }), 80); CRAT.count = 0; CRAT.frustumCulled = false; scene.add(CRAT);
const bombL = new THREE.PointLight(0xffb070, 0, 600, 1.6); scene.add(bombL);
const BOMBM = new THREE.InstancedMesh(new THREE.CapsuleGeometry(0.55, 2.6, 4, 8), new THREE.MeshStandardMaterial({ color: 0x2a2c28, roughness: 0.6, metalness: 0.3 }), 80); BOMBM.count = 0; BOMBM.frustumCulled = false; scene.add(BOMBM);
function bombBurst(t, t0, p, big, seed) {
  // the bomb itself, falling the last 4 s from the bombers' height (nose down, drifting forward as it falls)
  if (t > t0 - 4 && t < t0 && BOMBM.count < 80) { const a = (t - t0 + 4) / 4, M = new THREE.Matrix4(), Q = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.4 - 1.0 * a, 0, 0));
    M.compose(p.clone().add(V(0, 380 * (1 - a * a), 160 * (1 - a))), Q, V(1, 1, 1)); BOMBM.setMatrixAt(BOMBM.count++, M); BOMBM.instanceMatrix.needsUpdate = true; }
  if (t < t0 || t > t0 + 10) return;
  runEmit(t, t0, t0 + 0.06, 6, () => p.clone().add(V(0, 5, 0)), { vel: V(0, 14, 0), spread: 14, size: [6 * big / 3, 22 * big / 3], life: 0.32, col: 0xffc888, op: 0.9, add: true, seed: seed + 4 });   // the fireball
  runEmit(t, t0, t0 + 0.08, 16, (ts, i) => p.clone().add(V(Math.cos(i * 0.39) * 4, 1, Math.sin(i * 0.39) * 4)), { vel: V(0, 0.6, 0), spread: 30 * big / 3, size: [8, 30 * big / 3], life: 4, col: 0x8a7a62, op: 0.75, seed: seed + 5 });   // the ground shock: a dust ring
  runEmit(t, t0, t0 + 0.1, 12, () => p.clone().add(V(0, 2, 0)), { vel: V(0, 40, 0), spread: 22, size: [2, 6], life: 1.8, col: 0x2e2620, op: 0.95, seed: seed + 6 });   // dirt clods thrown high
  runEmit(t, t0, t0 + 0.1, 4, () => p.clone().add(V(0, 3, 0)), { vel: V(0, 10, 0), spread: 8, size: [10, 26], life: 0.5, col: 0xffb050, op: 1, add: true, seed: seed + 1 });
  runEmit(t, t0, t0 + 1.2, 9, (ts, i) => p.clone().add(V(0, 4 + i * 3.5, 0)), { vel: V(3, 11, 1), spread: 12, size: [14 * big / 3, 48 * big / 3], life: 9, col: 0x56504a, op: 0.85, seed: seed + 2 });
  runEmit(t, t0, t0 + 0.15, 8, () => p.clone().add(V(0, 2, 0)), { vel: V(0, 26, 0), spread: 14, size: [5, 14], life: 1.3, col: 0x6a5a44, op: 0.85, seed: seed + 3 });
}
const flashes = [];   // naval gun flashes: sprites on the battleships
for (let i = 0; i < 6; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: flashTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0, fog: false })); scene.add(s); flashes.push(s); }
// tracers: every 5th round of the MG42 burns (thin glowing streaks)
const TRN = 24, tracers = []; for (let i = 0; i < TRN; i++) { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1, 5).rotateZ(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffb46a, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false })); m.visible = false; scene.add(m); tracers.push(m); }
// falling dust inside (from the ceiling when shells hit)
const DUST_N = 600; const dustG = new THREE.BufferGeometry(); dustG.setAttribute("position", new THREE.Float32BufferAttribute(new Float32Array(DUST_N * 3), 3));
const dust = new THREE.Points(dustG, new THREE.PointsMaterial({ color: 0xbcb2a0, size: 0.012, transparent: true, opacity: 0.8, depthWrite: false })); bunker.add(dust);

// ---------------------------------------------------------------- HUD: captions, tags, binoculars, numbers
const CAPS = []; const cap = (t, text, col = "#fff", dur = 1.5) => CAPS.push({ t, text, col, dur });
hudEl("cap", `<div id="capT" style="display:inline-block;font:900 112px/1.05 D, sans-serif;letter-spacing:-1px;-webkit-text-stroke:5px #000;paint-order:stroke fill;text-shadow:0 8px 26px rgba(0,0,0,0.7);max-width:1000px"></div>`,
  { left: "0", right: "0", top: "760px", textAlign: "center" });
hudEl("big", `<div style="display:inline-block;text-align:center"><div id="bigN" style="font:900 170px/1 D, sans-serif;color:#ffd23f;-webkit-text-stroke:7px #000;paint-order:stroke fill;text-shadow:0 10px 30px rgba(0,0,0,0.75)"></div><div id="bigS" style="font:900 62px/1.1 D, sans-serif;color:#fff;-webkit-text-stroke:4px #000;paint-order:stroke fill;letter-spacing:4px"></div></div>`,
  { left: "0", right: "0", top: "300px", textAlign: "center" });
const TAGS = {}; const tag = (id, text, col = "#ffd23f") => { TAGS[id] = hudEl("tag_" + id, `<div style="font:800 44px D, sans-serif;color:${col};-webkit-text-stroke:3px #000;paint-order:stroke fill;text-shadow:0 4px 14px rgba(0,0,0,.8);white-space:nowrap">${text}</div><div style="width:4px;height:80px;background:${col};margin:4px auto 0;box-shadow:0 0 0 2px #000"></div>`, { left: "0", top: "0", transform: "translate(-50%,-100%)" }); };
tag("phone", "FIELD PHONE"); tag("mine", "MINE", "#ff4545"); tag("range", "400 m"); tag("glove", "ASBESTOS GLOVE"); tag("crate", "LAST CRATE");
function placeTag(id, wp, on) { const s = wp.clone().project(H.cam); const el = TAGS[id]; el.style.left = `${((s.x + 1) / 2 * 1080).toFixed(0)}px`; el.style.top = `${((1 - s.y) / 2 * 1920 - 10).toFixed(0)}px`; hudShow("tag_" + id, on && s.z < 1 ? 1 : 0); }
hudEl("arrow", `<div style="display:flex;align-items:center;gap:14px;font:900 66px D, sans-serif;color:#ff6a3d;-webkit-text-stroke:3px #000;paint-order:stroke fill;text-shadow:0 4px 14px rgba(0,0,0,.8)">THE SEA <svg width="150" height="60" viewBox="0 0 150 60"><path d="M4 30 H120 M96 8 L140 30 L96 52" stroke="#000" stroke-width="16" fill="none" stroke-linecap="round"/><path d="M4 30 H120 M96 8 L140 30 L96 52" stroke="#ff6a3d" stroke-width="9" fill="none" stroke-linecap="round"/></svg></div>`, { left: "300px", top: "560px" });
hudEl("fan", `<svg width="1080" height="1920" viewBox="0 0 1080 1920"><path id="fanP" d="" fill="rgba(255,60,40,0.28)" stroke="#ff4a3a" stroke-width="6"/></svg>`, { left: "0", top: "0" });
// binoculars: the fused figure-8 view (one shape, no seam: the eyes merge the two circles), soft outer edge, the 6×30 reticle (mil scale)
hudEl("bino", `<svg width="1080" height="1920" viewBox="0 0 1080 1920"><defs><filter id="bf" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="34"/></filter>
  <mask id="bm"><rect width="1080" height="1920" fill="#fff"/><g filter="url(#bf)" fill="#000"><circle cx="330" cy="960" r="760"/><circle cx="750" cy="960" r="760"/></g></mask></defs>
  <rect width="1080" height="1920" fill="#000" mask="url(#bm)"/>
  <g stroke="rgba(10,10,10,0.7)" stroke-width="3" fill="none"><line x1="300" y1="1010" x2="780" y2="1010"/>${[...Array(9)].map((_, i) => `<line x1="${320 + i * 55}" y1="${i % 2 ? 1000 : 992}" x2="${320 + i * 55}" y2="1010"/>`).join("")}<line x1="540" y1="930" x2="540" y2="1010"/><path d="M520 930 L540 900 L560 930"/></g></svg>`, { left: "0", top: "0" });
// the wobble of hand-held binoculars
const C = { red: "#ff4545", yel: "#ffd23f", wht: "#ffffff" };

// ---------------------------------------------------------------- the timeline
const ln = (k) => [at(k), end(k)];
const TT = {
  fleet: W("open", "whole") - 0.15,
  fire: W("gun", "warships") + 0.35, shake: W("gun", "shakes") - 0.25,
  arrow: W("slit", "doesn't") - 0.1, fan: W("slit", "faces") - 0.1,
  bombers: at("planes") + 0.2, fields: W("floor", "bombs") - 0.1,
  fireK: W("knees", "then") - 0.1, red: at("red"), swap: W("swap", "swap"), smoke: at("smoke"),
  dd: at("destroyer"), scrape: W("destroyer", "scrapes") - 0.2, aim: W("destroyer", "aims") - 0.2, ddFire: W("dive", "back") + 0.1,
  climb: at("cliff"), climb2: W("cliff", "small") - 0.1, behind: W("cliff", "behind") - 0.4, run: at("run"), drop: W("run", "drop") - 0.1, night: at("night"),
};
window.TT = TT;
// MG bursts: [t0, t1] (the gun cycles at 1,200 rounds a minute = 20 a second)
const BURSTS = [];
{ const b = (a, d) => BURSTS.push([a, a + d]);
  b(TT.fireK + 0.25, 1.1); b(TT.fireK + 1.7, 1.4); b(at("red") - 0.2, 1.2); b(at("smoke") + 0.6, 0.9); b(at("anyway") + 0.05, 1.5); b(at("ammo") + 0.1, 0.9); }
const firing = (t) => BURSTS.some(([a, c]) => t >= a && t < c);
const roundsFired = (t) => { let n = 0; for (const [a, c] of BURSTS) if (t > a) n += Math.floor((Math.min(t, c) - a) * 20); return n; };
// shell impacts near the bunker during "the warships open fire", and the destroyer's shot
const SHELLS = [];
{ for (let i = 0; i < 14; i++) { const t0 = TT.fire + 0.9 + i * 0.33 + rnd(i, 1) * 0.25; if (t0 > end("cover") + 0.5) break;
    SHELLS.push({ t0, p: V(-60 + rnd(i, 2) * 160, 0, -40 + rnd(i, 3) * 60), big: 1 + rnd(i, 4) }); }
  SHELLS.forEach((s) => { s.p.y = heightAt(s.p.x, s.p.z); }); }
const BOMBS = []; for (let i = 0; i < 60; i++) { const x = -300 + rnd(i, 11) * 600, z = -170 - rnd(i, 12) * 520; BOMBS.push({ t0: TT.fields - 1.0 + i * 0.05 + rnd(i, 13) * 0.6, p: V(x, heightAt(x, z), z), big: 2.5 + rnd(i, 14) * 1.5 }); }

// shots: { t, cam(t,u) → {p, g, f, up?}, inside (camera in the rooms), pov (show the arms), bino }
const IN = (x, y, z) => bw(x, y, z);
const GUNEYE = () => IN(BK.hx - 1.18, 1.56, -0.12);
/** where the gunner aims (world): down the beach; then the men wading in, swept along the line; into the smoke */
function aimAt(t) {
  if (t < at("knees")) return V(520, 3.0, 30);
  if (t < at("red")) { const sw = t > TT.fireK ? Math.sin((t - TT.fireK) * 1.1) * 50 : 0; return V(520 + sw, TIDE + 0.6, 215); }
  if (t < at("smoke")) return V(520, TIDE + 0.6, 215);
  return V(480 + Math.sin(t * 0.9) * 40, 1.5, 170);
}
/** the gun on its pivot turns to the aim (limits of the embrasure), with the recoil buzz while firing */
function aimGun(t, fire) { GUN.updateMatrixWorld(true); const pw = bunker.localToWorld(PIV.clone()); const d = aimAt(t).sub(pw);
  const yaw = clamp(-Math.atan2(d.z, d.x), -0.7, 0.3), pitch = Math.atan2(d.y, Math.hypot(d.x, d.z));
  GUN.rotation.set(0, yaw + (fire ? Math.sin(t * 117) * 0.003 : 0), pitch + (fire ? Math.sin(t * 125) * 0.005 : 0), "YZX"); GUN.updateMatrixWorld(true); }
/** first person behind the gun: the eye rides with it (cheek near the top cover) */
function gunCam(f) { GUN.updateMatrixWorld(true); return { p: GUN.localToWorld(V(-0.56, 0.2, -0.02)), g: GUN.localToWorld(V(8, -2.9, 0.1)), f: f + 8 }; }   // the gunner's eye: cheek on the stock, looking a little down over the sights
const shakeAt = (t) => { let s = 0; for (const e of SHELLS) { const d = t - e.t0; if (d > 0 && d < 1.2) s += Math.exp(-d * 4) * e.big * 0.5; }
  for (const e of BOMBS) { const d = t - e.t0; if (d > 0 && d < 1.5) s += Math.exp(-d * 3) * 0.03; }
  const dd = t - TT.ddFire; if (dd > 0 && dd < 2) s += Math.exp(-dd * 2.5) * 2.2; if (firing(t)) s += 0.08; return s; };
const shake = (c, t) => { const s = shakeAt(t); if (s <= 0) return c; const k = Math.min(0.06, s * 0.025);
  c.p.add(V(Math.sin(t * 61) * k, Math.sin(t * 53 + 1) * k, Math.sin(t * 47 + 2) * k)); c.g.add(V(Math.sin(t * 37 + 3) * k * 3, Math.sin(t * 41) * k * 3, 0)); return c; };
const SEA_VIEW = V(0.3, 0, 1).normalize();
const BINO = () => IN(-0.5, BK.h + 3.4, 1.0);   // the observer on the roof (behind the parapet)
const SHOTS = [
  // open: inside the casemate, behind the gun: the slit, the beach outside, the grey sea far right
  { t: 0, inside: 1, cam: (t, u) => ({ p: IN(-0.7 + u * 0.12, 1.62, -1.3 + u * 0.03), g: IN(BK.hx + 3, 1.15, 0.6), f: 70 }) },
  // ...the whole sea goes black with ships (binoculars)
  { t: TT.fleet, bino: 1, cam: (t, u) => ({ p: BINO(), g: BINO().add(V(0.15 + u * 0.01, -0.0075, 1).normalize().multiplyScalar(1000)), f: 14 - u * 0.4 }) },
  // phone: POV down at the field phone, the hand on the crank
  { t: at("phone"), inside: 1, cam: (t, u) => { const h = me.B.Head.getWorldPosition(V()); return { p: faceCam(me, 0.85, -0.55, -0.25), g: h.add(V(0, -0.22 + 0.12 * sm(span(t, at("phone") + 0.5, at("phone") + 1.3)), 0)), f: 52 }; } },
  // headed: binoculars, the ships turning toward the beach
  { t: at("headed"), bino: 1, cam: (t, u) => ({ p: BINO(), g: BINO().add(V(-0.12, -0.0072, 1).normalize().multiplyScalar(1000)), f: 10 - u * 0.6 }) },
  // gun: POV behind the MG, the beach through the slit; the warships open fire
  { t: at("gun"), inside: 1, gunner: 1, cam: (t, u) => shake(shoulderCam(48, 3), t) },
  // cover: down behind the wall, the sergeant opposite, dust raining down
  { t: at("cover"), inside: 1, cam: (t, u) => shake({ p: IN(BK.hx - 0.75, 0.62, -1.25), g: IN(-0.4, 0.9, 0.9), f: 75 }, t) },
  // slit: from the gun, the wall on the right where the sea is…
  { t: at("slit"), inside: 1, gunner: 1, cam: (t, u) => shoulderCam(66, 1) },
  // …it faces down the beach: from above, the field of fire painted on the sand
  { t: TT.fan, cam: (t, u) => ({ p: IN(-60 + u * 3, 95 - u, 150), g: IN(90, 0, 10), f: 50 }) },
  // planes: outside, looking up past the bluff: the bombers overhead
  { t: at("planes"), cam: (t, u) => { const k = sm(span(t, at("planes") + 0.5, at("planes") + 2.3)); const p = IN(1.0, BK.h + 2.2, 2.5);
    // first the sea and the fleet coming in, then the head tilts up: the bombers coming in over the ships
    const d = V(0.32, 0.015, 1).normalize().lerp(V(0.08, 1.5, 0.75).normalize(), k).normalize(); return { p, g: p.clone().addScaledVector(d, 1000), f: lerp(55, 72, k) }; } },
  // floor: on the floor, looking back at the door, the ceiling shaking
  { t: at("floor"), inside: 1, cam: (t, u) => shake({ p: IN(BK.hx - 0.8, 0.28, 0.9), g: IN(-1.6, 1.3, -2.6), f: 78 }, t) },
  // …in the fields: from the bluff top, the carpet of bombs inland
  { t: TT.fields, cam: (t, u) => ({ p: V(-40 + u * 4, 90, 160), g: V(0, -69, -330), f: 60 }) },   // high over the beach: your bunker below, the bluff, the fields beyond
  // missed: the sergeant's face
  { t: at("missed"), inside: 1, cam: (t, u) => ({ p: faceCam(sgt, 0.75, 0.25, -0.02), g: sgtHead().add(V(0, -0.06, 0)), f: 50 }) },
  // craft: binoculars, the landing boats coming in over the low tide
  { t: at("craft"), bino: 1, cam: (t, u) => ({ p: BINO(), g: V(620, -1, 330), f: 10 }) },
  // stakes: binoculars, close on a mined stake
  { t: at("stakes"), bino: 1, cam: (t, u) => ({ p: BINO(), g: stakeTarget().add(V(u * 0.4, -0.3, 0)), f: 3.2 }) },
  // sergeant: his hand up: wait
  { t: at("sergeant"), inside: 1, cam: (t, u) => ({ p: faceCam(sgt, 1.25, -0.35, -0.1), g: sgtHead().add(V(0, -0.22, 0)), f: 55 }) },
  // knees: POV on the gun, the men wading in; at "then" you fire
  { t: at("knees"), inside: 1, cam: (t, u) => ({ p: GUN.localToWorld(V(-0.62, 0.2, 0)), g: aimAt(t).add(V(0, 1.0, 0)), f: lerp(14, 7, span(t, at("knees"), at("knees") + 2.0)) }) },
  { t: W("knees", "because") - 0.1, inside: 1, gunner: 1, cam: (t, u) => shake(shoulderCam(50, 0), t) },
  // red: the barrel, glowing
  { t: at("red"), inside: 1, cam: (t, u) => ({ p: GUN.localToWorld(V(-0.05, 0.16, -0.42)), g: GUN.localToWorld(V(0.34, 0.09, 0.032)), f: 50 }) },
  // swap: the gloved hand pulls the barrel out sideways, a fresh one goes in
  { t: at("swap"), inside: 1, pov: "swap", cam: (t, u) => ({ p: GUN.localToWorld(V(-0.2, 0.4, -0.35)), g: GUN.localToWorld(V(0.3, 0.12, -0.1)), f: 74 }) },
  // smoke: out of the slit, the beach goes grey
  { t: at("smoke"), inside: 1, gunner: 1, cam: (t, u) => shoulderCam(58, 0) },
  // anyway: you fire into the smoke
  { t: at("anyway"), inside: 1, gunner: 1, cam: (t, u) => shake(shoulderCam(56, 2), t) },
  // ranges: look up at the painted ranges over the slit
  { t: at("ranges"), inside: 1, cam: (t, u) => ({ p: IN(BK.hx - 1.25, 1.5, 0.15), g: IN(BK.hx, lerp(1.4, 1.85, span(t, at("ranges"), at("ranges") + 0.8)), 0.1), f: 70 }) },
  // ammo: the belt's last rounds run into the gun
  { t: at("ammo"), inside: 1, gunner: 1, cam: (t, u) => ({ p: GUN.localToWorld(V(-0.42, 0.3, -0.5)), g: GUN.localToWorld(V(-0.2, -0.03, -0.12)), f: 55 }) },
  // crawl: low in the corridor, the sergeant crawls in dragging the crate
  { t: at("crawl"), inside: 1, cam: (t, u) => ({ p: IN(BU.door.x0 + 0.4, 0.35, -BK.hz + 0.8), g: IN(BU.door.x0 + 0.5, 0.3, BU.corr.z1), f: 75 }) },
  // destroyer: out of the slit, the destroyer running in close
  { t: at("destroyer"), cam: (t, u) => ({ p: IN(BK.hx + 1.6, 1.3, 0.6), g: ddPos(t).add(V(0, 6, 0)), f: lerp(34, 24, span(t, at("destroyer"), TT.scrape)) }) },
  // …its hull scrapes the sand: low at the waterline by the bow
  { t: TT.scrape, cam: (t, u) => ({ p: ddAt(t, 75, -40, 1.2), g: ddAt(t, 35, 0, 0), f: 55 }) },
  // …and it aims at your slit: down the barrels of the forward gun
  // …it aims: on its deck, in front of the forward gun, on the line to your bunker: the mount swings round until the muzzle stares at you
  { t: TT.aim, cam: (t, u) => { const m = ddMount(), d = SLIT().sub(m).normalize(), sd = V(-d.z, 0, d.x); return { p: m.clone().addScaledVector(d, 10).addScaledVector(sd, 1.2).add(V(0, -0.6, 0)), g: m.clone().add(V(0, 1.2, 0)), f: 42 }; } },
  // …right at your slit: back at the slit, down the barrels
  { t: W("destroyer", "your") - 0.12, cam: (t, u) => ({ p: IN(BK.hx + 1.5, 1.25, 0.2), g: ddMount().add(V(0, 1.5, 0)), f: lerp(6, 3.2, span(t, W("destroyer", "your") - 0.12, TT.aim + 2.2)) }) },
  // dive: to the back wall, the blast comes in through the slit
  { t: at("dive"), inside: 1, cam: (t, u) => shake({ p: IN(0.9, 1.6, -BK.hz + 0.3), g: IN(-BK.hx + 0.5, 0.8, 0.35), f: 70 }, t) },
  // cliff: on the bluff edge, the climbers on the slope between the bunkers
  // …watching the beach: from the bunker roof, the binocular view of men running at you, pulling back wide
  { t: at("cliff"), cam: (t, u) => { const k = sm(span(t, at("cliff") + 0.25, TT.climb2 - 0.1)); return { p: V(6, 6.2, -5), g: V(lerp(190, 120, k), 2.4, lerp(40, 22, k)), f: lerp(6.5, 40, k) }; } },
  // …small teams climb the cliff: on the bluff, the teams running up the slope
  { t: TT.climb2, cam: (t, u) => ({ p: V(28 + u * 2, heightAt(28, -40) + 3.0, -40), g: V(92, heightAt(92, -46) - 1.0, -46), f: 46 }) },
  // …right behind you: high behind the trench: the trench, the sandbags, the bluff edge, your bunker below, and them coming over the top at us
  { t: TT.behind, cam: (t, u) => ({ p: V(-2 + u * 1.5, trY(-2) + 6.5, TR.z - 8), g: V(8, trY(8) - 7, TR.z + 34), f: 56 }) },
  // run: POV running down the trench
  { t: at("run"), run: 1, cam: (t, u) => { const x = -2 - u * 4.6; const b = Math.sin(u * 15); return { p: V(x, trY(x) - TR.d + 1.62 + Math.abs(b) * 0.06, TR.z + b * 0.04), g: V(x - 10, trY(x - 10) - TR.d + 1.45, TR.z), f: 80 }; } },
  // morning: in the trench, a commander on the phone, sure of himself
  { t: at("morning"), cam: (t, u) => ({ p: faceCam(cmd, 1.1, 0.3, -0.1), g: cmdHead().add(V(0, -0.2, 0)), f: 50 }) },
  // night: the beach at dusk, full of men
  { t: at("night"), cam: (t, u) => ({ p: V(-140 + u * 3, 48 - u * 1.5, -46), g: V(160, 0, 50), f: 46 }) },
];
for (let i = 1; i < SHOTS.length; i++) if (SHOTS[i].t <= SHOTS[i - 1].t + 0.4) { console.log("shot", i, "too short"); SHOTS[i].t = SHOTS[i - 1].t + 0.4; }

// captions (one big word or number per beat, like the reference)
cap(TT.fleet + 0.1, "", C.wht, 0);
cap(at("gun") + 0.1, "MG 42", C.wht, 1.2);
cap(TT.shake, "BOOM", C.red, 0.9);
cap(at("planes") + 0.4, "BOMBERS", C.wht, 1.6);
cap(TT.fields + 0.2, "THE FIELDS", C.yel, 1.6);
cap(at("missed") + 0.05, "MISSED", C.yel, 1.0);
cap(W("craft", "low") - 0.05, "LOW TIDE", C.wht, 1.3);
cap(at("sergeant") + 0.15, "WAIT", C.wht, 1.1);
cap(W("knees", "knees") - 0.05, "KNEE DEEP", C.wht, 1.4);
cap(W("red", "red") - 0.05, "RED HOT", C.red, 1.4);
cap(at("smoke") + 0.3, "SMOKE", C.wht, 1.3);
cap(W("ammo", "running") - 0.1, "LAST BELT", C.red, 1.4);
cap(W("destroyer", "aims") - 0.05, "AT YOUR SLIT", C.red, 1.5);
cap(W("cliff", "climb") - 0.1, "THE CLIFF", C.yel, 1.5);
cap(at("run") + 0.1, "RUN", C.red, 1.0);
const BIG = [[TT.fleet + 0.25, at("phone") - 0.05, "5,000", "SHIPS"], [W("night", "thirty") - 0.05, H.LINES.duration, "34,000", "MEN"], [W("swap", "seconds") - 0.1, end("swap") + 0.1, "6 SEC", "BARREL SWAP"]];

// ---------------------------------------------------------------- helpers used by the shots
/** a camera in front of a person's face: d m out along the face, side m to his left, up m */
function faceCam(P, d, side, up) { P.root.updateMatrixWorld(true); const q = P.holder.getWorldQuaternion(new THREE.Quaternion()); const f = V(0, 0, 1).applyQuaternion(q), l = V(1, 0, 0).applyQuaternion(q);
  return P.B.Head.getWorldPosition(V()).add(V(0, 0.08 + up, 0)).addScaledVector(f, d).addScaledVector(l, side); }
function sgtHead() { sgt.root.updateMatrixWorld(true); return sgt.B.Head.getWorldPosition(V()).add(V(0, 0.08, 0)); }
function cmdHead() { cmd.root.updateMatrixWorld(true); return cmd.B.Head.getWorldPosition(V()).add(V(0, 0.08, 0)); }
let STAKE = null; function stakeTarget() { if (!STAKE) { const o = (OB.filter(([x, z, k]) => k === 1 && x > 280 && x < 420 && z > 150).sort((a, b) => a[0] - b[0])[0] || OB.find((o) => o[2] === 1)); STAKE = o[3].clone(); } return STAKE.clone(); }
// it steams straight down our line of sight, bow on, ~6 m/s slowing as it closes in, and grounds at DDF0 (z 250, the waterline)
const DDF0 = V(DDX, 0, 250), DDU = V(DDX, 0, 258).normalize(), DDFWD = DDU.clone().negate();   // DDU: from the bunker out to sea
function ddPos(t) { const d = Math.max(0, TT.scrape + 0.3 - t); return DDF0.clone().addScaledVector(DDU, Math.min(700, d * 6 + d * d * 0.15)); }
const ddAt = (t, along, side = 0, up = 0) => ddPos(t).addScaledVector(DDFWD, along).addScaledVector(V(-DDFWD.z, 0, DDFWD.x), side).add(V(0, up, 0));

// ---------------------------------------------------------------- per frame
H.frame("", async (t) => {
  puffI = 0; puffs.forEach((m) => (m.visible = false)); tracers.forEach((m) => (m.visible = false));
  if (window.DBG) for (const c of window.DBG) eval(c);
  OU.uTime.value = t; fleetAt(t); povHS.visible = false;
  let si = 0; while (si < SHOTS.length - 1 && t >= SHOTS[si + 1].t) si++;
  const shot = SHOTS[si], u = t - shot.t; const inside = !!shot.inside;

  // --- the tide: low, rising through the morning (≈ 1 m in this hour; we move it a little so the edge visibly creeps up)
  const lvl = TIDE + 0.25 * span(t, 0, at("night")) + (t >= at("night") ? 1.0 : 0);
  OU.uSea.value = 0.55; OU.uFlow.value.set(0, -2.5);

  // --- landing craft: they come in during "craft" … "knees", ramps at the edge, then (night) beached in rows
  const lcT = span(t, at("craft") - 4, at("knees") + 1.5);
  lcs.forEach((b, i) => { const x = 300 + i * 30 + rnd(i, 1) * 12, zEdge = shoreZ(lvl) + 40 + rnd(i, 2) * 25, z0 = zEdge + 900 + rnd(i, 3) * 500;
    const z = t >= at("night") ? shoreZ(lvl) + 6 : lerp(z0, zEdge, lcT); b.position.set(x - (t >= at("night") ? 600 : 0), lvl - 0.55 + 0.1 * Math.sin(t * 1.3 + i), z); b.rotation.set(0.02 * Math.sin(t * 1.1 + i), Math.PI + (rnd(i, 4) - 0.5) * 0.15, 0.03 * Math.sin(t * 0.9 + i)); b.visible = t > at("craft") - 4; });

  // --- the destroyer
  { const on = t >= TT.dd - 0.1 && t < at("cliff"); dd.visible = on; const p = ddPos(t); dd.position.set(p.x, lvl - 4.5, p.z); dd.rotation.set(0, Math.atan2(-DDFWD.z, DDFWD.x) + span(t, TT.scrape - 1, TT.aim + 1) * 0.9, 0); }   // the model's bow is +x (measured: narrow end, mast forward)

  // --- planes: the B-17 stream at 3 km going inland, the P-47s low over the beach
  { const on = t >= at("planes") - 0.1 && t < at("missed"); const M = new THREE.Matrix4(), Q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, Math.PI, 0)), S = V(1, 1, 1);
    // loose groups, not a grid: each group its own place and height, each plane its own offset, a slow heading wobble and bank
    for (let i = 0; i < 120; i++) { const box = Math.floor(i / 12), k = i % 12;
      const gx = -1500 + rnd(box, 11) * 3000, gy = 520 + rnd(box, 12) * 420, gz = 500 + rnd(box, 13) * 1300, gv = 64 + rnd(box, 14) * 16;
      const x = gx + (rnd(i, 1) - 0.5) * 220 + Math.sin(t * 0.3 + i) * 6, y = gy + (rnd(i, 2) - 0.5) * 90, z = gz + (rnd(i, 3) - 0.5) * 260 - (t - at("planes")) * (gv + (rnd(i, 4) - 0.5) * 4);
      Q.setFromEuler(new THREE.Euler((rnd(i, 5) - 0.5) * 0.04, Math.PI + (rnd(i, 6) - 0.5) * 0.12 + Math.sin(t * 0.4 + i) * 0.02, (rnd(i, 7) - 0.5) * 0.12 + Math.sin(t * 0.5 + i * 2) * 0.03, "YXZ"));
      M.compose(V(x, y, z), Q, S); b17.set(i, M);  ddGuns(t);}
    b17.done(on ? 120 : 0); p47.done(0); }

  // --- the American infantry: wading in, then (night) the beach covered with men
  crowd.begin(t);
  if (t >= at("craft") && t < at("destroyer")) {
    const k = span(t, at("craft") + 1, at("smoke"));
    for (let i = 0; i < 260; i++) { const lc = lcs[i % LC_N]; const x0 = lc.position.x + (rnd(i, 1) - 0.5) * 4, d = 4 + rnd(i, 2) * 16 + 34 * span(t, at("red"), at("destroyer")) * rnd(i, 6);
      const z = lc.position.z - d; if (z > lc.position.z - 4 || t < at("knees") - 1) continue;
      const fallen = t > TT.fireK + 0.4 && rnd(i, 7) < 0.25 * span(t, TT.fireK, TT.fireK + 3) && x0 < 800;
      crowd.add(V(x0, Math.max(sandY(z), lvl - 0.5) - (sandY(z) < lvl ? Math.min(0.5, lvl - sandY(z)) * 0 : 0), z), Math.PI, 1, rnd(i, 3) * 6, fallen ? 1 : 0); } }
  if (t >= at("cliff") && t < at("run")) {   // the climbing teams on the bluff face, then over the trench
    // the beach: men running in from the water's edge, straight at the bunker (and the camera)
    if (t < TT.climb2 + 0.2) for (let i = 0; i < 140; i++) { const z0 = 10 + rnd(i, 2) * 70, x0 = 50 + rnd(i, 1) * 300, v = 3.2 + rnd(i, 3) * 1.6;
      const s = V(x0, 0, z0), d = V(2 - x0, 0, -6 - z0).normalize(), q = s.addScaledVector(d, v * (t - at("cliff") + 2)); const crawl = rnd(i, 5) < 0.12;
      if (rnd(i, 6) < 0.08) { crowd.add(V(x0, sandY(z0), z0), Math.atan2(d.x, d.z), 2, 0, 1); continue; }
      crowd.add(V(q.x, sandY(q.z), q.z), Math.atan2(d.x, d.z) + (rnd(i, 4) - 0.5) * 0.25, crawl ? 2 : 0, rnd(i, 7) * 6, 0); }
    // the bluff teams: running up the (lower) slope, rifles low
    for (let i = 0; i < 30; i++) { const team = i % 3, x = 60 + team * 34 + (rnd(i, 1) - 0.5) * 8; const z = lerp(-14, -86, clamp((t - at("cliff")) * 0.06 + rnd(i, 2) * 0.55));   // ~4 m/s
      crowd.add(V(x, heightAt(x, z), z), Math.PI + (rnd(i, 4) - 0.5) * 0.2, 0, rnd(i, 3) * 6, 0); }
    // …right behind you: over the bluff edge and across the plateau, toward the trench and the camera
    if (t > TT.behind - 0.1) for (let i = 0; i < 12; i++) { const x = -4 + rnd(i, 1) * 26, z = Math.max(TR.z + 1.4, TR.z + 16 + rnd(i, 2) * 14 - (4 + rnd(i, 3) * 1.2) * (t - TT.behind)); crowd.add(V(x, heightAt(x, z), z), Math.PI + (rnd(i, 5) - 0.5) * 0.4, 0, rnd(i, 4) * 6, 0); } }
  if (t >= at("night")) {   // 34,000 men: the whole beach
    for (let i = 0; i < 1800; i++) { let x, z; if (i < 1400) { x = -500 + rnd(i, 1) * 1400; z = -6 + rnd(i, 2) * (shoreZ(lvl) - 2); }
      else { const d = [-420, 520][i % 2]; x = d + (rnd(i, 1) - 0.5) * 60; z = -10 - rnd(i, 2) * 70; }   // up the draws
      const runs = rnd(i, 5) < 0.6, dn = t - at("night");   // most run inland (toward the bluff, −z); the rest dig in / lie
      if (runs) { const r = i < 1400 ? shoreZ(lvl) + 4 : 70; z = (i < 1400 ? -6 : -10) + (((z + 6 - (3 + rnd(i, 6) * 2) * dn) % r) + r) % r - (i < 1400 ? 0 : 70); }
      const y = z >= 0 ? sandY(z) : heightAt(x, z); crowd.add(V(x, y - 0.02, z), runs ? Math.PI + (rnd(i, 4) - 0.5) * 0.4 : (rnd(i, 4) - 0.5) * 6, runs ? 0 : 2, rnd(i, 3) * 6, 0); } }
  crowd.end();

  // --- the sergeant: crouched opposite (cover), on the floor (missed), hand up (sergeant), crawling with the crate (crawl)
  sgt.reset(); sgt.holder.visible = inside && ["cover", "floor", "missed", "sergeant", "crawl", "knees"].some((k) => t >= at(k) - 0.2 && t < end(k) + 0.3);
  poseSergeant(t);
  me.reset(); const meDive = inside && t >= at("dive") - 0.05 && t < at("cliff"); me.holder.visible = (inside && t >= at("phone") - 0.1 && t < at("headed")) || meDive; if (me.holder.visible) { if (meDive) poseMeDive(t); else poseMe(t); }
  // --- the commander in the trench (morning), the comrade
  cmd.reset(); cmd.holder.visible = t >= at("morning") && t < at("night"); poseCommander(t); handset.visible = cmd.holder.visible;

  // --- the gun: recoil, flash, belt, glow, cases, swap
  const fire = firing(t), shotN = Math.floor(t * 20);
  aimGun(t, fire);
  if (shot.gunner) { me.reset(); me.holder.visible = true; poseMeGun(t, fire); }
  mg.position.x = fire ? -0.012 * ((t * 20) % 1 < 0.5 ? 1 : 0) : 0;
  flash.material.opacity = fire && (shotN % 2 === 0) ? 0.85 : 0; flash.scale.setScalar(0.22 + 0.14 * rnd(shotN, 1)); flash.material.rotation = rnd(shotN, 2) * 6;
  flashL.intensity = flash.material.opacity * 6;
  const heat = clamp(roundsFired(t) / 90) * (t < TT.swap + 0.6 ? 1 : 0);
  glowM.opacity = 0.75 * sm((heat - 0.35) / 0.65) * (0.85 + 0.15 * Math.sin(t * 9));
  // the swap: the barrel slides out to the right on its hinge, the glove pulls it, the fresh one goes in
  const sw = span(t, TT.swap - 0.1, TT.swap + 0.9), sw2 = span(t, TT.swap + 1.1, TT.swap + 2.0);
  spare.visible = t >= at("swap") - 0.1 && t < end("swap") + 0.2;
  { const out = GUN.localToWorld(V(0.36, 0.09, 0.032)); const p = bunker.worldToLocal(out.clone()); spare.position.set(p.x - sw * 0.25 + sw2 * 0.0, p.y + sw * 0.18 - sw2 * 0.4, p.z - sw * 0.35);
    spare.rotation.set(0, sw * 0.9, Math.PI / 2 + sw * 0.25); spare.material.emissive = new THREE.Color(0xff3a10).multiplyScalar(sw2 < 1 ? 0.9 * (1 - sw2 * 0.5) : 0); }
  glow.visible = !(t >= TT.swap && t < TT.swap + 1.1);
  // belt: the rounds left run toward the feed; at the "ammo" beat the end of the belt runs in
  const left = t < at("ammo") ? 40 : Math.max(0, 40 - Math.floor((t - at("ammo") - 0.1) * 20)); const shift = fire ? (t * 20) % 1 : 0;
  for (let i = 0; i < RND_N; i++) { const uu = 1 - (i + shift) / RND_N; const vis = i < left; const p = beltPath(clamp(uu)); const p2 = beltPath(clamp(uu + 0.01));
    const m = new THREE.Matrix4().lookAt(p, p2, UP); m.setPosition(p); if (!vis) m.makeScale(0, 0, 0); round.setMatrixAt(i, m); links.setMatrixAt(i, m); }
  round.instanceMatrix.needsUpdate = true; links.instanceMatrix.needsUpdate = true;
  { const n = Math.min(CASE_N, roundsFired(t)); const M = new THREE.Matrix4(), Q = new THREE.Quaternion();
    for (let i = 0; i < CASE_N; i++) { if (i >= n) { M.makeScale(0, 0, 0); cases.setMatrixAt(i, M); continue; }
      Q.setFromEuler(new THREE.Euler(Math.PI / 2, rnd(i, 1) * 6, 0)); M.compose(V(BK.hx - 0.6 - rnd(i, 2) * 0.5, 0.006, -0.3 + (rnd(i, 3) - 0.5) * 0.8), Q, V(1, 1, 1)); cases.setMatrixAt(i, M); }
    cases.instanceMatrix.needsUpdate = true; }
  // tracers flying down the beach
  if (fire && inside) { const m0 = GUN.localToWorld(GP.muzzle.clone()), dir = GUN.localToWorld(V(10, 0, 0)).sub(GUN.localToWorld(V(0, 0, 0))).normalize();
    for (let k = 0; k < 4; k++) { const n = Math.floor(t * 4) - k; const age = t - n / 4; if (age < 0 || age > 0.9) continue; const m = tracers[k];
      const p = m0.clone().addScaledVector(dir, 15 + age * 750).add(V(0, -age * age * 4, (rnd(n, 1) - 0.5) * age * 8)); m.position.copy(p); m.scale.set(18, 1.5, 1.5); m.quaternion.setFromUnitVectors(V(1, 0, 0), dir); m.material.opacity = 0.9; m.visible = true; } }

  // --- POV arms
  pov.holder.visible = !!shot.pov; pov.reset(); if (shot.pov) poseArms(shot, t, u); if (window.DBGPOSE) window.DBGPOSE(shot, t);
  if (pov.glove) pov.glove.material = shot.pov === "swap" ? ASB : pov.gloveM;

  // --- the lamp swings when the shells land; dust falls from the ceiling
  const sh = shakeAt(t); BU.lampG.rotation.set(Math.sin(t * 3.1) * 0.25 * Math.min(1, sh), 0, Math.sin(t * 2.7) * 0.2 * Math.min(1, sh)); BU.lamp.intensity = 6.0 * (sh > 0.4 && Math.sin(t * 40) > 0.6 ? 0.3 : 1) * (t >= at("dive") && t < at("cliff") ? 0.55 : 1);
  { const a = dustG.attributes.position.array; let dens = 0; for (const e of SHELLS) { const d = t - e.t0; if (d > 0 && d < 4) dens = Math.max(dens, 1 - d / 4); } for (const e of BOMBS) { const d = t - e.t0; if (d > 0 && d < 3) dens = Math.max(dens, 0.4 * (1 - d / 3)); } if (t > TT.ddFire && t < TT.ddFire + 4) dens = 1;
    for (let i = 0; i < DUST_N; i++) { const ph = (t * 0.7 + rnd(i, 1)) % 1; const on = rnd(i, 2) < dens; a[i * 3] = (rnd(i, 3) - 0.5) * 2 * BK.hx; a[i * 3 + 1] = on ? BK.h - ph * BK.h * 1.1 : -10; a[i * 3 + 2] = (rnd(i, 4) - 0.5) * 2 * BK.hz; }
    dustG.attributes.position.needsUpdate = true; dust.visible = inside; }

  // --- naval gunfire: flashes on the battleships, shells landing around the bunker
  flashes.forEach((s, i) => { const bb = SHIPS.find((q) => q.m === bbs && q.i === i); const p = BBPOS[i].clone().add(V(-Math.sin(bb.yaw) * bb.v * t, 0, -bb.v * t)); const ph = ((t - TT.fire) * (0.7 + i * 0.13) + rnd(i, 1)) % 1; const on = t > TT.fire && t < end("cover") + 2 && ph < 0.06;
    s.position.copy(p).add(V(60, 4, 0)); s.scale.setScalar(140); s.material.opacity = on ? 1 - ph / 0.06 : 0;
    if (t > TT.fire && t < end("cover") + 2) runEmit(t, TT.fire, end("cover") + 2, 12, (ts) => p.clone().add(V(60, 10, 0)), { vel: V(15, 8, 0), spread: 60, size: [60, 160], life: 6, col: 0x8e8e8a, op: 0.5, seed: 40 + i }); });
  SHELLS.forEach((s, i) => burst(t, s.t0, s.p, { big: s.big * 1.6, seed: 100 + i }));
  BOMBM.count = 0; CRAT.count = 0; let bl = 0, bp = null;
  BOMBS.forEach((b, i) => { bombBurst(t, b.t0, b.p, b.big, 300 + i); const d = t - b.t0;
    if (d > 0) { const M = new THREE.Matrix4().compose(b.p.clone().add(V(0, 0.4, 0)), new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, rnd(i, 21) * 6)), V(1, 0.7 + rnd(i, 23) * 0.5, 1).multiplyScalar(b.big * (1.6 + rnd(i, 22) * 1.2))); CRAT.setMatrixAt(CRAT.count++, M); }   // the crater stays
    if (d > 0 && d < 0.5) { const e = Math.exp(-d * 9) * b.big; if (e > bl) { bl = e; bp = b.p; } } });
  CRAT.instanceMatrix.needsUpdate = true; bombL.intensity = bl * 4e4; if (bp) bombL.position.copy(bp).add(V(0, 25, 0));   // each blast lights the ground and the smoke around it
  // the smoke screen of the battle (smoke beat on): it drifts along the beach and swallows it
  if (t > at("smoke") - 0.5 && t < at("destroyer")) runEmit(t, at("smoke") - 8, at("destroyer"), 260, (ts, i) => { const x = 50 + rnd(i, 1) * 420, z = 5 + rnd(i, 2) * 220 * (x / 300); return V(x, Math.max(heightAt(x, z), TIDE) - 7, z); }, { vel: V(-3, 0.05, -2.5), spread: 20, size: [25, 80], life: 16, col: 0xa4a49e, op: 1, seed: 600 });
  // MG impacts: sand spurts along the beach where the tracers go
  if (fire && t > at("knees")) runEmit(t, t - 0.6, t, 8, (ts, i) => V(380 + rnd(i + Math.floor(ts * 20), 1) * 260, 0, 200 + rnd(i + Math.floor(ts * 20), 2) * 50).setY(lvl + 0.1), { vel: V(0, 3, 0), spread: 1.5, size: [0.6, 2.2], life: 0.6, col: 0xe8ece9, op: 0.7, seed: 700 });
  // the hot barrel smokes
  if (t > at("red") - 0.3 && t < TT.swap + 0.5) runEmit(t, at("red") - 2, TT.swap + 0.5, 50, (ts) => GUN.localToWorld(V(0.3 + rnd(Math.floor(ts * 10), 1) * 0.3, 0.12, 0.032)), { vel: V(0.02, 0.25, 0), spread: 0.05, size: [0.03, 0.25], life: 2.0, col: 0xcfcfcf, op: 0.35, seed: 800 });
  // the hull in the shallows: churned sand and foam at the bow and along the waterline
  if (t > TT.scrape - 0.3 && t < at("dive")) { const bp = ddPos(t); runEmit(t, TT.scrape - 0.5, at("dive"), 40, (ts, i) => ddAt(t, 50 - rnd(i, 2) * 70, (rnd(i, 1) - 0.5) * 8, lvl + 0.2), { vel: V(0, 1.2, -1), spread: 4, size: [3, 12], life: 3, col: 0x8a7a5e, op: 0.55, seed: 1200 });
    runEmit(t, TT.scrape - 0.5, at("dive"), 30, (ts, i) => ddAt(t, 55 - rnd(i, 4) * 10, (rnd(i, 3) - 0.5) * 10, lvl + 0.3), { vel: V(0, 2, -2), spread: 3, size: [2, 7], life: 1.6, col: 0xf0f2f0, op: 0.7, seed: 1300 }); }
  // the destroyer's shot: a flash at the slit, then the blast fills the room
  if (t > TT.ddFire - 0.05 && t < at("cliff")) { const sp = bw(BK.hx + 1.2, 1.3, 0); runEmit(t, TT.ddFire, TT.ddFire + 0.6, 40, () => sp.clone(), { vel: V(-6, 0.5, 0), spread: 2, size: [0.8, 4], life: 3.0, col: 0x9c9284, op: 0.95, seed: 900 });
    runEmit(t, TT.ddFire, TT.ddFire + 0.1, 6, () => sp.clone(), { vel: V(-4, 0, 0), spread: 1, size: [1, 3], life: 0.35, col: 0xffb050, op: 1, add: true, seed: 901 }); }
  // smoke over the beach in the night shot, burning craft
  if (t > at("night") - 0.2) for (let i = 0; i < 5; i++) runEmit(t, at("night") - 8, at("night") + 5, 10, () => V(-200 + i * 160, 2, shoreZ(lvl) - 10), { vel: V(3, 5, 0), spread: 15, size: [10, 50], life: 14, col: 0x3c3a38, op: 0.6, seed: 1000 + i });

  // --- the trench props
  tPhone.visible = t >= at("morning") && t < at("night");
  ladders.forEach((l, i) => { l.visible = false; const x = 60 + i * 34; l.position.set(x, heightAt(x, -44) - 2, -44); l.rotation.set(-0.75, Math.PI, 0); });

  // --- camera
  scene.updateMatrixWorld();
  const c = window.CC ? { p: V(...window.CC.p), g: V(...window.CC.g), f: window.CC.f || 26, up: window.CC.up && V(...window.CC.up) } : shot.cam(t, u);
  if (shot.bino) { const w = 0.0015; c.g.add(V(Math.sin(t * 1.7) * w * 1000, Math.sin(t * 2.3 + 1) * w * 700, 0).multiplyScalar(c.p.distanceTo(c.g) / 1000)); }
  H.cam.up.copy(c.up || UP); look(c.p, c.g, c.f);
  H.cam.near = inside || shot.pov ? 0.03 : 0.2; H.cam.far = 40000; H.cam.updateProjectionMatrix();
  ocean.userData.follow(H.cam, lvl); OU.uBeach.value.set(BEACH.y0, BEACH.slope, 0);
  TU.uWet.value = lvl + 1.4;
  const d = c.p.distanceTo(c.g);
  const focus = inside ? bw(BK.hx + 6, 1, 0) : c.g; const ss = inside ? 30 : Math.min(500, d * 0.8 + 20);
  H.key.position.copy(focus).addScaledVector(SUN, 600); H.key.target.position.copy(focus); H.key.target.updateMatrixWorld();
  const sc = H.key.shadow.camera; Object.assign(sc, { left: -ss, right: ss, top: ss, bottom: -ss, near: 1, far: 1400 }); sc.updateProjectionMatrix();
  H.key.shadow.normalBias = 0.02; H.key.shadow.bias = -0.0004;
  // light: overcast outside; inside the casemate only the slit's daylight and the lamp
  const night = span(t, at("night") - 0.05, at("night") + 0.2);
  H.key.intensity = inside ? 1.4 : 1.6 * (1 - 0.4 * night); H.envK.value = inside ? 0.3 : 0.8 * (1 - 0.35 * night); H.hemi.intensity = inside ? 0.12 : 0.2;
  H.r.toneMappingExposure = inside ? 1.45 : 1.15 + 0.15 * night;   // owner: everything read too dark; brighter, still moody
  H.key.color.set(night > 0.5 ? 0xffa060 : 0xe8ecf0); scene.backgroundIntensity = 0.75 - 0.4 * night; SKYU.uInt.value = scene.backgroundIntensity; sky.position.copy(H.cam.position);
  scene.fog.density = (inside ? 0.00004 : 0.00011) + (t > at("smoke") && t < at("ranges") ? 0.0008 : 0);
  scene.fog.color.set(night > 0.5 ? 0x6a5a50 : 0x9aa3a8);

  // --- HUD
  hudShow("bino", shot.bino ? 1 : 0);
  const cc = CAPS.filter((k) => t >= k.t && t < k.t + k.dur && k.text).pop();
  if (cc) { const a = t - cc.t, s = a < 0.1 ? 0.55 + 0.6 * (a / 0.1) : a < 0.2 ? 1.15 - 1.5 * (a - 0.1) : 1; H.$("capT").textContent = cc.text; H.$("capT").style.color = cc.col; H.$("capT").style.transform = `scale(${s.toFixed(3)})`; }
  hudShow("cap", cc ? Math.min(1, (cc.t + cc.dur - t) / 0.15) : 0);
  const bg = BIG.find(([a, b]) => t >= a && t < b);
  if (bg) { H.$("bigN").textContent = bg[2]; H.$("bigS").textContent = bg[3]; }
  hudShow("big", bg ? 1 : 0);
  hudShow("arrow", t >= TT.arrow && t < TT.fan ? 1 : 0);
  placeTag("phone", bw(BK.hx - 0.55, 1.32, 0.55), si === 2 && t < at("phone") + 0.55);
  placeTag("mine", stakeTarget().add(V(0, 0.4, 0)), shot === SHOTS[13] && t > W("stakes", "mined") - 0.1);
  placeTag("range", bw(BK.hx - 0.03, EMB.y1 + 0.45, 0.27), t >= W("ranges", "painted") - 0.1 && t < end("ranges") + 0.1);
  placeTag("glove", pov.B.Bip01_R_Hand.getWorldPosition(V()).add(V(0, 0.05, 0)), si === 17 && t > TT.swap - 0.2);
  placeTag("crate", bw(ammoCrate.position.x, 0.7, ammoCrate.position.z), t > W("crawl", "last") - 0.1 && t < end("crawl"));
  // the field of fire, drawn on the sand from above
  if (t >= TT.fan && t < at("planes")) { const o = bw(BK.hx + 1.5, 0, 0); o.y = 3; const pts = [o, V(o.x + 900, sandY(40), -10), V(o.x + 900, sandY(220), 260)].map((p) => p.project(H.cam));
    H.$("fanP").setAttribute("d", "M" + pts.map((s) => `${((s.x + 1) / 2 * 1080).toFixed(0)} ${((1 - s.y) / 2 * 1920).toFixed(0)}`).join(" L") + " Z"); }
  hudShow("fan", t >= TT.fan + 0.2 && t < at("planes") ? 1 : 0);
});

// ---------------------------------------------------------------- the sergeant's poses and faces
function poseSergeant(t) {
  const P = sgt; let base, head = 0, face = {};
  if (t < at("floor")) { base = bw(-0.6, 0, 0.35); P.holder.rotation.y = Math.PI / 2 + 0.25; crouch(P, 1); face = { brow: -0.6, lips: 0.6, jaw: 0.3 + 0.2 * Math.sin(t * 7), squint: 0.4 }; P.rot("Head", -20, 0, 0); P.rot("Neck", -10, 0, 0); }
  else if (t < at("missed") - 0.2) { base = bw(-1.2, 0, 0.3); P.holder.rotation.y = Math.PI / 2; crouch(P, 1); face = { brow: -0.8, lips: 0.7, jaw: 0.5, squint: 0.6 }; }
  else if (t < at("sergeant") - 0.1) { base = bw(BK.hx - 1.6, 0, 0.6); P.holder.rotation.y = Math.PI / 2 + 0.9; crouch(P, 0.8); const k = span(t, at("missed"), at("missed") + 0.7); face = { brow: lerp(-0.9, 0.2, k), lips: lerp(0.4, 0.15, k), jaw: lerp(0.5, 0.15, k), squint: 0.2, sneer: 0.3 * k }; P.rot("Head", lerp(-35, -5, k), 15, 0); }
  else if (t < at("knees")) { base = bw(BK.hx - 1.85, 0, 0.75); P.holder.rotation.y = Math.PI / 2 + 0.7; crouch(P, 0.25); face = { brow: 0.9, lips: 0.0, jaw: 0.08, squint: 0.7, sneer: 0.2 };
    P.rot("Head", 5, 8, 0); // the hold: right arm out, palm up toward you (and the gun)
    const tg = bw(BK.hx - 1.35, 1.32, 0.38); P.ik("R", tg, V(0, -1, -0.3)); P.fingers("R", 0.05, 0.1); P.rot("RightHand", 0, 0, 0); }
  else if (t < end("knees") + 0.3) { base = bw(BK.hx - 1.55, 0, 0.85); P.holder.rotation.y = Math.PI / 2 + 0.4; crouch(P, 0.3); face = { brow: 0.6, squint: 0.8, lips: 0.2, jaw: 0.25 }; }
  else { // crawl: on the corridor floor, dragging the crate ahead of him toward us
    const k = span(t, at("crawl") + 0.2, end("crawl") - 0.2); const z = lerp(BU.corr.z1 + 0.6, -BK.hz - 1.2, k) + 0.04 * Math.sin(t * 8);
    base = bw(BU.door.x0 + 0.45, 0.0, z); ammoCrate.position.set(BU.door.x0 + 0.45, 0, z + 0.95); ammoCrate.rotation.y = 0.05 * Math.sin(t * 3);
    P.holder.position.copy(base); P.holder.rotation.y = 0; P.holder.updateMatrixWorld(true); prone(P, t); face = { brow: 0.8, squint: 0.9, lips: 0.6, jaw: 0.35 }; }
  if (t < at("crawl")) ammoCrate.position.set(BU.supply.x0 + 1.2, 0, BU.supply.z0 + 2.0);
  P.holder.position.copy(base);
  const bl = (t * 0.37 + 0.2) % 1 < 0.03 ? 1 : 0; face.blink = bl;
  P.face(face); P.root.updateMatrixWorld(true);
}
function crouch(P, k) { // a squat by IK: feet stay planted, hips drop and go back, knees forward, back rounded, arms on the knees
  const R = P.holder.children[0]; P.holder.updateMatrixWorld(true);
  const q = P.holder.getWorldQuaternion(new THREE.Quaternion()), fw = V(0, 0, 1).applyQuaternion(q);
  const fL = P.B.LeftFoot.getWorldPosition(V()), fR = P.B.RightFoot.getWorldPosition(V());
  R.position.y = P.y0 - 0.62 * k; R.position.z = -0.18 * k; R.updateMatrixWorld(true);
  P.legIK("L", fL.clone().addScaledVector(fw, 0.08 * k), fw.clone().add(V(0.15, 0, 0))); P.legIK("R", fR.clone().addScaledVector(fw, 0.08 * k), fw.clone().add(V(-0.15, 0, 0)));
  P.rot("Spine", 22 * k, 0, 0); P.rot("Spine1", 12 * k, 0, 0); P.rot("Neck", -14 * k, 0, 0); P.root.updateMatrixWorld(true);
  const kL = P.B.LeftLeg.getWorldPosition(V()), kR = P.B.RightLeg.getWorldPosition(V());
  P.ik("L", kL.clone().addScaledVector(fw, 0.06).add(V(0, 0.04, 0)), V(0, -0.3, 0).sub(fw)); P.ik("R", kR.clone().addScaledVector(fw, 0.06).add(V(0, 0.04, 0)), V(0, -0.3, 0).sub(fw));
  P.fingers("L", 0.55); P.fingers("R", 0.55); }
function prone(P, t) { const R = P.holder.children[0]; R.rotation.x = Math.PI / 2 * 0.93; R.position.set(0, 0.2, -0.9); const s = Math.sin(t * 8);
  P.rot("LeftUpLeg", -15 - s * 22, 0, 12); P.rot("RightUpLeg", -15 + s * 22, 0, -12); P.rot("LeftLeg", 35 + s * 25, 0, 0); P.rot("RightLeg", 35 - s * 25, 0, 0);
  P.rot("Head", -38, 0, 0); P.rot("Neck", -22, 0, 0); P.root.updateMatrixWorld(true);
  const fl = P.holder.getWorldPosition(V()).y + 0.03, fwd = V(0, 0, 1).applyQuaternion(P.holder.getWorldQuaternion(new THREE.Quaternion())), lft = V(1, 0, 0).applyQuaternion(P.holder.getWorldQuaternion(new THREE.Quaternion()));
  const shL = P.B.LeftArm.getWorldPosition(V()), shR = P.B.RightArm.getWorldPosition(V());
  // right hand on the crate's rope handle, left hand clawing at the floor ahead (alternating reach)
  ammoCrate.updateMatrixWorld(true); const hR = ammoCrate.localToWorld(V(-0.33, 0.19, 0)); P.ik("R", hR, V(0, 1, 0).addScaledVector(lft, -1));
  const hL = shL.clone().addScaledVector(fwd, 0.38 + 0.12 * s).addScaledVector(lft, 0.12); hL.y = fl + 0.02; P.ik("L", hL, V(0, 1, 0).addScaledVector(lft, 1));
  P.fingers("R", 0.85); P.fingers("L", 0.5 + 0.3 * s); }
function poseCommander(t) { const P = cmd; const x = 6; P.holder.position.set(x, trY(x) - TR.d + 0.1, TR.z - 0.1); P.holder.rotation.y = -Math.PI / 2 - 0.4; P.holder.children[0].position.y = cmd.holder.children[0].position.y;
  // phone to the ear (left hand), the right on the hip; a confident half smile
  const ear = P.root.localToWorld(V(0, 0, 0)); P.root.updateMatrixWorld(true); const hd = P.B.Head.getWorldPosition(V());
  const hq = P.holder.getWorldQuaternion(new THREE.Quaternion()), fw = V(0, 0, 1).applyQuaternion(hq), lf = V(1, 0, 0).applyQuaternion(hq);
  const earR = hd.clone().addScaledVector(lf, -0.11).addScaledVector(fw, 0.03).add(V(0, -0.03, 0));
  P.ik("R", earR.clone().addScaledVector(lf, -0.03).add(V(0, -0.05, 0)), V(0, -1, 0).addScaledVector(lf, -0.5)); P.fingers("R", 0.75);
  P.rot("LeftArm", 0, 0, -62); P.rot("LeftForeArm", 0, -40, 0);
  P.face({ brow: -0.1, lips: 0.25, sneer: 0.35, jaw: 0.08 + 0.12 * Math.max(0, Math.sin(t * 9)), squint: 0.3, blink: (t * 0.4) % 1 < 0.03 ? 1 : 0 });
  P.root.updateMatrixWorld(true); const hand = P.B.RightHand.getWorldPosition(V()); tPhone.position.set(x + 0.5, trY(x) - TR.d + 1.1, TR.z + 0.4); tPhone.rotation.y = 1;
  handset.visible = true; handset.position.copy(earR).addScaledVector(lf, -0.02).add(V(0, -0.04, 0)); handset.quaternion.setFromUnitVectors(UP, fw.clone().multiplyScalar(0.6).add(V(0, 1, 0)).normalize()); }

// "you" at the field phone: crank the generator, then lift the handset to the right ear; tense, waiting for the line
function poseMe(t) { const P = me; P.holder.position.copy(bw(BK.hx - 0.98, 0, 0.62)); P.holder.rotation.y = Math.PI / 2 - 0.15;
  P.rot("Spine", 12, 0, 0); P.rot("Spine1", 6, 0, 0); P.root.updateMatrixWorld(true);
  const k = sm(span(t, at("phone") + 0.55, at("phone") + 1.25)); const hd = P.B.Head.getWorldPosition(V());
  const hq = P.holder.getWorldQuaternion(new THREE.Quaternion()), fw = V(0, 0, 1).applyQuaternion(hq), lf = V(1, 0, 0).applyQuaternion(hq);
  const earR = hd.clone().addScaledVector(lf, -0.1).addScaledVector(fw, 0.02).add(V(0, -0.03, 0));
  const crank = bw(BK.hx - 0.42, 1.12, 0.62), a = Math.min(t - at("phone"), 0.55) * 30, cp = crank.clone().add(V(0, Math.sin(a) * 0.04, Math.cos(a) * 0.04));
  const rest = bw(BK.hx - 0.55, 1.14, 0.5); const hp = rest.clone().lerp(earR, k).add(V(0, Math.sin(k * Math.PI) * 0.1, 0));
  // the right hand: on the crank, then on the handset; the left steadies the box
  const barK = V(0, 0, 1).lerp(fw.clone().multiplyScalar(0.5).add(V(0, 1, 0)).normalize(), k).normalize(), fxK = fw.clone().addScaledVector(barK, -fw.dot(barK)).normalize();
  const rh = k > 0 ? hp.clone().addScaledVector(fxK, -0.07).addScaledVector(lf, -0.03) : cp;   // the wrist behind and outside the bar, so the palm closes on it
  P.ik("R", rh, V(0, -1, 0).addScaledVector(lf, -0.6));
  if (k > 0) { const bar = V(0, 0, 1).lerp(fw.clone().multiplyScalar(0.5).add(V(0, 1, 0)).normalize(), k).normalize(); const fx = fw.clone().addScaledVector(bar, -fw.dot(bar)).normalize(); P.aimHand("R", fx, lf); P.fingers("R", 0.95, 0.8); }   // fingers round the handset bar, palm toward it
  else { P.aimHand("R", V(0, -1, 0).addScaledVector(fw, 0.4), lf); P.fingers("R", 0.9, 0.7); }   // fist round the crank knob
  P.ik("L", bw(BK.hx - 0.66, 1.03, 0.36), V(0, -1, 0).addScaledVector(lf, 0.6)); P.fingers("L", 0.35);
  P.rot("Head", -8 + 10 * k, -12 * k, 6 * k);
  povHS.visible = true; povHS.position.copy(hp);
  povHS.quaternion.setFromUnitVectors(UP, V(0, 0, 1).lerp(fw.clone().multiplyScalar(0.5).add(V(0, 1, 0)).normalize(), k).normalize());
  P.face({ brow: 0.7, squint: 0.35, lips: 0.2, jaw: k > 0.85 ? 0.1 + 0.15 * Math.max(0, Math.sin(t * 11)) : 0.05, sneer: 0, blink: ((t - at("phone")) % 1.3) < 0.07 ? 1 : 0 }); }

// you on the gun (third person): crouched behind it, the butt in the right shoulder, cheek on the stock; right hand round the pistol grip
// (palm on its right side, fingers round the front, index on the trigger), left hand flat on top of the butt pulling it in; elbows down and out
function poseMeGun(t, fire) { const P = me; GUN.updateMatrixWorld(true);
  const q = GUN.getWorldQuaternion(new THREE.Quaternion()), gf = V(1, 0, 0).applyQuaternion(q), gu = V(0, 1, 0).applyQuaternion(q), gl = gu.clone().cross(gf).normalize();
  const hf = gf.clone(); hf.y = 0; hf.normalize(); P.holder.rotation.y = Math.atan2(hf.x, hf.z);
  const sp = GUN.localToWorld(V(-0.66, 0.09, 0.13)); let k = 0.4;   // the shoulder joint: lateral of and above the butt pocket
  for (let it = 0; it < 3; it++) { P.reset(); P.holder.position.set(0, 0, 0); P.holder.updateMatrixWorld(true); crouch(P, k); P.rot("Spine", 16, 0, 0); P.rot("Spine1", 8, 0, 0); P.root.updateMatrixWorld(true);
    const s0 = P.B.RightArm.getWorldPosition(V()); k = clamp(k + (s0.y - (sp.y - bw(0, 0, 0).y)) / 0.62 * 0.9, 0, 1); }
  P.reset(); P.holder.position.set(0, 0, 0); P.holder.updateMatrixWorld(true); crouch(P, k); P.rot("Spine", 16, 0, 0); P.rot("Spine1", 8, 0, 0); P.root.updateMatrixWorld(true);
  const rc = fire ? 0.006 * Math.sin(t * 120) : 0;   // recoil judder through the shoulder
  P.holder.position.copy(sp.clone().sub(P.B.RightArm.getWorldPosition(V())).addScaledVector(gf, -Math.abs(rc))); P.holder.position.y = Math.max(P.holder.position.y, bw(0, 0, 0).y - 0.02); P.root.updateMatrixWorld(true);
  P.holder.position.y += 0; P.rot("Neck", 4, 0, -6); P.rot("Head", 2, -4, -9); P.root.updateMatrixWorld(true);   // head down and over, cheek to the stock
  const grip = GUN.localToWorld(GP.grip.clone()), stock = GUN.localToWorld(GP.stockTop.clone());
  const rx = gf.clone().addScaledVector(gu, -0.3).normalize(), lx = gf.clone().addScaledVector(gl, -0.6).normalize(), dn = gu.clone().negate();
  const rgt = gl.clone().negate();
  P.ik("R", grip.clone().addScaledVector(rx, -0.075).addScaledVector(rgt, 0.04), dn.clone().addScaledVector(rgt, 0.8).addScaledVector(gf, -0.3)); P.aimHand("R", rx, gl);
  P.ik("L", stock.clone().addScaledVector(lx, -0.075).addScaledVector(gu, 0.03), dn.clone().addScaledVector(gl, 0.9).addScaledVector(gf, -0.3)); P.aimHand("L", lx, dn);
  P.fingers("R", 0.85, 0.7); P.rot("RightHandIndex1", 0, 0, (fire ? 0.6 : 0.35) * 57.3); P.rot("RightHandIndex2", 0, 0, 0.5 * 57.3);   // the index finger on the trigger, less curled P.fingers("L", 0.3, 0.3);
  P.face({ brow: 0.8, squint: 0.85, lips: 0.4, jaw: fire ? 0.15 : 0.05, sneer: 0.2, blink: 0 }); }
// over the right shoulder, down the gun and out of the slit (v: 0 tight, 1 wider and higher, 2 lower and closer)
function shoulderCam(f, v) { const P = me; P.root.updateMatrixWorld(true); const q = P.holder.getWorldQuaternion(new THREE.Quaternion()), fw = V(0, 0, 1).applyQuaternion(q), lf = V(1, 0, 0).applyQuaternion(q);
  const hd = P.B.Head.getWorldPosition(V()); if (v === 3) return { p: GUN.localToWorld(V(0.05, 0.32, 0.85)), g: GUN.localToWorld(V(-0.48, 0.12, 0.02)), f };   // 3/4 front, from the right: his face, both hands on the gun
  const o = [[0.22, 0.6, 0.42], [0.28, 0.85, 0.55], [0.2, 0.5, 0.36]][v];
  return { p: hd.clone().addScaledVector(lf, -o[0]).addScaledVector(fw, -o[1]).add(V(0, o[2], 0)), g: GUN.localToWorld(V(5, -0.55, 0.03)), f }; }

// the dive: you let go of the gun, run to the back wall, drop and curl up, hands over the helmet
function poseMeDive(t) { const P = me; const d = t - at("dive"); const k = sm(span(t, at("dive") + 0.05, at("dive") + 0.9)), c = sm(span(t, at("dive") + 0.75, at("dive") + 1.25));
  P.holder.position.copy(bw(lerp(BK.hx - 0.9, -BK.hx + 0.7, k), 0, lerp(0.1, 0.35, k))); P.holder.rotation.y = -Math.PI / 2 + 0.35 * c;
  if (c < 0.02) { const s = Math.sin(d * 13) * Math.min(1, k * 6) * (1 - k * 0.6);   // the run: thighs, knees, arms pumping, leaning in
    P.rot("LeftUpLeg", -10 - 38 * s, 0, 0); P.rot("RightUpLeg", -10 + 38 * s, 0, 0); P.rot("LeftLeg", 25 + 35 * Math.max(0, s), 0, 0); P.rot("RightLeg", 25 + 35 * Math.max(0, -s), 0, 0);
    P.rot("Spine", 18, 0, 0); P.rot("Spine1", 8, 0, 0); P.holder.children[0].position.y = P.y0 - 0.04 * Math.abs(s); P.root.updateMatrixWorld(true);
    const q = P.holder.getWorldQuaternion(new THREE.Quaternion()), fw = V(0, 0, 1).applyQuaternion(q), lf = V(1, 0, 0).applyQuaternion(q), sp = P.B.Spine1.getWorldPosition(V());
    P.ik("L", sp.clone().addScaledVector(lf, 0.24).addScaledVector(fw, 0.12 - 0.2 * s).add(V(0, -0.2, 0)), V(0, -1, 0).sub(fw)); P.ik("R", sp.clone().addScaledVector(lf, -0.24).addScaledVector(fw, 0.12 + 0.2 * s).add(V(0, -0.2, 0)), V(0, -1, 0).sub(fw));
    P.fingers("L", 0.8); P.fingers("R", 0.8); P.rot("Head", -5, 0, 0); }
  else { crouch(P, c); P.rot("Spine", 22 * c + 18 * c, 0, 0); P.rot("Neck", -14 - 16 * c, 0, 0); P.rot("Head", 25 * c, 0, 0); P.root.updateMatrixWorld(true);
    const q = P.holder.getWorldQuaternion(new THREE.Quaternion()), fw = V(0, 0, 1).applyQuaternion(q), lf = V(1, 0, 0).applyQuaternion(q), hd = P.B.Head.getWorldPosition(V());
    P.ik("L", hd.clone().addScaledVector(lf, 0.07).addScaledVector(fw, -0.02).add(V(0, 0.16, 0)), V(0, -0.2, 0).add(fw).addScaledVector(lf, 1)); P.ik("R", hd.clone().addScaledVector(lf, -0.07).addScaledVector(fw, -0.02).add(V(0, 0.16, 0)), V(0, -0.2, 0).add(fw).addScaledVector(lf, -1));
    P.fingers("L", 0.4); P.fingers("R", 0.4); }
  P.face({ brow: 0.9, squint: 0.9 * c + 0.3, lips: 0.5, jaw: 0.35 * (1 - c), sneer: 0, blink: c > 0.9 ? 1 : 0 }); }

// ---------------------------------------------------------------- the POV arms on the gun / the phone / the barrel
function poseArms(shot, t, u) {
  const eye = H.cam.position.clone(); // previous frame's camera; we place the body under the shot's eye instead
  const c = shot.cam(t, u); const fwd = c.g.clone().sub(c.p); fwd.y = 0; fwd.normalize();
  // the arms model is 0.72 of real size (upper arm + forearm 0.41 m): scale it to a real 0.57 m reach, then put its eyes at the camera
  pov.holder.scale.setScalar(1.39); pov.holder.rotation.y = Math.atan2(fwd.x, fwd.z); pov.holder.position.copy(c.p); pov.root.updateMatrixWorld(true);
  { const e = pov.B.Bip01_Head1.getWorldPosition(V()).addScaledVector(fwd, 0.1).add(V(0, 0.08, 0)); pov.holder.position.add(c.p.clone().sub(e)); }
  pov.root.updateMatrixWorld(true);
  if (shot.pov === "gun") {   // seat the gunner on the gun: the butt in the right shoulder pocket (measured: the head-at-eye placement left the shoulder 0.3 m behind the butt)
    GUN.updateMatrixWorld(true); const sp = GUN.localToWorld(V(-0.63, 0.03, 0.075)); pov.holder.position.add(sp.sub(pov.B.Bip01_R_UpperArm.getWorldPosition(V()))); pov.root.updateMatrixWorld(true); }
  const side = V(fwd.z, 0, -fwd.x);   // to the left
  if (shot.pov === "gun") {
    GUN.updateMatrixWorld(true);
    // the MG42 hold: right hand round the pistol grip (palm on its right side, fingers wrapped round the front, index on the trigger, thumb over the top),
    // left hand flat on top of the butt, fingers over its far side, pulling it into the shoulder; elbows out
    const q = GUN.getWorldQuaternion(new THREE.Quaternion()), gf = V(1, 0, 0).applyQuaternion(q), gu = V(0, 1, 0).applyQuaternion(q), gl = gu.clone().cross(gf).normalize();
    const grip = GUN.localToWorld(GP.grip.clone()), stock = GUN.localToWorld(GP.stockTop.clone());
    const rx = gf.clone().addScaledVector(gu, -0.25).normalize(), lx = gf.clone().addScaledVector(gl, -0.55).normalize(), ln = gu.clone().negate();
    pov.ik("R", grip.clone().addScaledVector(rx, -0.07).addScaledVector(gl, -0.035), V(0, -1, 0).addScaledVector(side, -0.9)); pov.aimHand("R", rx, gl);
    pov.ik("L", stock.clone().addScaledVector(lx, -0.07).addScaledVector(ln, -0.03), V(0, -0.6, 0).addScaledVector(side, 1.0)); pov.aimHand("L", lx, ln);
    pov.fingers("R", 1.05, 0.5, fire2(t) ? 0.75 : 0.55); pov.fingers("L", 0.55, 0.25);
  } else if (shot.pov === "swap") {
    const sp = spare.getWorldPosition(V()); pov.ik("R", sp.clone().add(V(0, 0.035, 0)), V(0, -1, 0).addScaledVector(side, -0.6)); pov.fingers("R", 1.0, 0.9);
    pov.ik("L", GUN.localToWorld(GP.stockTop.clone()).add(V(0, 0.03, 0)), V(0, -1, 0).addScaledVector(side, 0.6)); pov.fingers("L", 0.75);
  }
}
const fire2 = (t) => firing(t);

window.SFX_CUES = () => ({ TT, BURSTS, SHELLS: SHELLS.map((s) => [s.t0, s.big]), BOMBS: BOMBS.map((b) => b.t0), duration: H.LINES.duration, cuts: SHOTS.map((s) => s.t),
  L: Object.fromEntries(H.LINES.lines.map((l) => [l.key, [l.at, l.dur]])) });
await H.ready();
