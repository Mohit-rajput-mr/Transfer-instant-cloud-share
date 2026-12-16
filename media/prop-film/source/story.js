// THE GUN THAT FIRES THROUGH ITS OWN PROPELLER — 1915, the Western Front. Our own story (the owner's reference sets only the topic):
// the problem (the gun points at your own propeller), the top-wing fix and Louis Strange's fall, Garros's steel wedges, the capture,
// the steel-jacket bullets, and Fokker's cam-and-rod synchroniser that lets the propeller fire the gun.
// Real sizes (m), real speeds: rotary engines 1,200 rpm (20 rev/s), 2 blades → 40 gaps/s; Hotchkiss ~450 rds/min, bullet ~700 m/s;
// Morane G ~120 km/h, Fokker E.III ~140 km/h, Avro 504 ~130 km/h, Albatros B.II ~105 km/h. Slow-motion shots run a sim clock (labelled).
// Models: the owner's (CC BY 4.0 / CC0, see README); the procedural rotary, propeller with wedges, cam/rod and Hotchkiss are ours.
import { THREE, H } from "./kit/hd.js";
import { RGBELoader } from "./kit/lib/jsm/loaders/RGBELoader.js";
import { GLTFLoader } from "./kit/lib/jsm/loaders/GLTFLoader.js";
import { buildTerrain, heightAt, trees, PL } from "./world.js";
import { PLANES, splitPlane } from "./models.js";
import { loadPilot } from "./pilot.js";
import { buildRotary, buildProp, buildHotchkiss, MAT } from "./planes.js";
const { V, clamp, smooth, prog, at, end, look, hudEl, hudShow } = H;
const scene = H.scene;
window.FADEIN = 0.25; window.FADEOUT = 1.2; window.THREE = THREE; window.NOENDCARD = 1;
H.$("endc").style.display = "none";
const sm = (x) => smooth(clamp(x));
const span = (t, a, b) => sm(prog(t, a, b));
const lerp = (a, b, k) => a + (b - a) * k;
const rnd = (i, k) => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); };
const UP = V(0, 1, 0), TAU = Math.PI * 2;

// ---------------------------------------------------------------- word times (+ word-timed subtitles)
let WORDS = {}; try { WORDS = await (await fetch("vo/words.json")).json(); } catch (e) {}
const norm = (s) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
function W(key, word, nth = 0) {
  const AL = { eighteen: ["18"], twenty: ["20"], forty: ["40"], fokker: ["focco", "fucker"] }, cand = [word, ...(AL[norm(word)] || [])].map(norm);
  const w = WORDS[key]; if (w) { let n = 0; for (const [tx, a] of w) if (cand.some((c) => norm(tx) === c || norm(tx).startsWith(c))) { if (n++ === nth) return at(key) + a; } }
  const L = H.L[key], ws = L.text.split(" "), tot = ws.reduce((s, x) => s + x.length + 2, 0); let acc = 0, n = 0;
  for (const x of ws) { if ((norm(x) === norm(word) || norm(x).startsWith(norm(word))) && n++ === nth) return L.at + (acc / tot) * L.dur; acc += x.length + 2; }
  console.log("W miss", key, word, nth); return L.at;
}
window.SUBSTARTS = {};
for (const ln of H.LINES.lines) { const tw = ln.text.split(" "), ww = WORDS[ln.key]; if (!ww || !ww.length) continue;
  const st = new Array(tw.length).fill(null); let j = 0; const eq = (a, b) => norm(a) === norm(b) || (norm(a) === "fokker" && /^f[ou]c/.test(norm(b))) || (norm(a) === "eighteen" && norm(b) === "18") || (norm(a) === "twenty" && norm(b) === "20") || (norm(a) === "forty" && norm(b) === "40");
  tw.forEach((x, i) => { for (let k = j; k < Math.min(ww.length, j + 4); k++) if (eq(x, ww[k][0])) { st[i] = ww[k][1]; j = k + 1; break; } });
  const len = (i) => tw[i].length + 2; let i = 0;
  while (i < tw.length) { if (st[i] !== null) { i++; continue; } let e = i; while (e < tw.length && st[e] === null) e++;
    const a0 = i > 0 ? st[i - 1] : 0, a1 = e < tw.length ? st[e] : ln.dur - 0.1; const pre = i > 0 ? len(i - 1) : 0; let tot = pre; for (let q = i; q < e; q++) tot += len(q);
    let acc = pre; for (let q = i; q < e; q++) { st[q] = a0 + (a1 - a0) * (i > 0 ? acc / tot : (acc - pre) / Math.max(1, tot - pre)); acc += len(q); } i = e; }
  for (let q = 1; q < st.length; q++) st[q] = Math.max(st[q], st[q - 1] + 0.02);
  window.SUBSTARTS[ln.key] = st.map((x) => ln.at + x); }

// ---------------------------------------------------------------- sky: a partly cloudy summer sky (Poly Haven kloofendal_48d_partly_cloudy_puresky, CC0)
const HDR = await new RGBELoader().loadAsync("ph/kloofendal_48d_partly_cloudy_puresky/kloofendal_48d_partly_cloudy_puresky_2k.hdr");
HDR.generateMipmaps = true; HDR.minFilter = THREE.LinearMipmapLinearFilter; HDR.magFilter = THREE.LinearFilter; HDR.needsUpdate = true;
H.eqrTex = HDR; H.eqrU.uEqrRot.value = 0;
const SKYU = { uSky: { value: HDR }, uInt: { value: 0.85 }, uHaze: { value: new THREE.Color(0xb9c6d2) } };
// the panorama is sky only (its lower half is empty): below the horizon we never see it (the ground covers it); near the horizon it fades into haze
const sky = new THREE.Mesh(new THREE.SphereGeometry(30000, 48, 24), new THREE.ShaderMaterial({ uniforms: SKYU, side: THREE.BackSide, depthWrite: false, fog: false,
  vertexShader: `varying vec3 vD; void main(){ vD = normalize((modelMatrix * vec4(position, 1.0)).xyz - cameraPosition); gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.0); gl_Position.z = gl_Position.w; }`,
  fragmentShader: `uniform sampler2D uSky; uniform float uInt; uniform vec3 uHaze; varying vec3 vD;
    void main(){ vec3 d = normalize(vD); float e = asin(clamp(d.y, -1.0, 1.0)); float e2 = max(e, 0.004);
      vec2 uv = vec2(atan(d.z, d.x) * 0.1591549 + 0.5, e2 * 0.3183099 + 0.5); vec3 c = texture2D(uSky, uv).rgb * uInt;
      c = mix(uHaze * uInt * 1.15, c, smoothstep(-0.02, 0.09, e)); gl_FragColor = vec4(c, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` }));
sky.renderOrder = -10; sky.frustumCulled = false; scene.add(sky); scene.background = null;
H.backdrop.visible = false; H.floor.visible = false; H.bloom.enabled = false; H.bloom.strength = 0;
H.key.color.set(0xfff4e6); H.rimA.intensity = 0; H.rimB.intensity = 0; H.key.shadow.mapSize.set(4096, 4096);
const SUN = V(-0.45, 0.62, 0.64).normalize();   // a high summer sun
scene.fog = new THREE.FogExp2(0xb9c6d2, 0.00009);

// ---------------------------------------------------------------- textures, terrain, trees
const TL = new THREE.TextureLoader();
const T = (p, srgb) => { const t = TL.load(p); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };
const ph = (n, k, s) => T(`ph/${n}/${n}_${k}_1k.jpg`, s);
const terrain = buildTerrain({ grass: ph("aerial_grass_rock", "diff", 1), mud: ph("brown_mud_02", "diff", 1) }, [600, -300], 18000, 5, 1.011); scene.add(terrain);
for (const [k, R, n] of [["airfield", 900, 260], ["landing", 600, 220], ["range", 500, 120], ["shop", 400, 90]]) scene.add(trees(PL[k], R, n, k.length * 7));
// clouds: soft cumulus billboards at 1,100–1,800 m, a few lower wisps near the flight level
const cloudTex = (() => { const c = document.createElement("canvas"); c.width = c.height = 256; const g = c.getContext("2d");
  for (let k = 0; k < 40; k++) { const a = Math.random() * 6.28, r = Math.random() * 70, x = 128 + Math.cos(a) * r * 1.3, y = 140 + Math.sin(a) * r * 0.55 - Math.random() * 30, s = 26 + Math.random() * 46;
    const gr = g.createRadialGradient(x, y - s * 0.3, 0, x, y, s); gr.addColorStop(0, "rgba(255,255,255,0.55)"); gr.addColorStop(0.6, "rgba(245,247,250,0.3)"); gr.addColorStop(1, "rgba(235,240,245,0)"); g.fillStyle = gr; g.fillRect(0, 0, 256, 256); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
const clouds = []; for (let i = 0; i < 70; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: cloudTex, transparent: true, depthWrite: false, opacity: 0.85, fog: true }));
  const low = i < 18; s.position.set(-4000 + rnd(i, 1) * 9000, low ? 760 + rnd(i, 2) * 300 : 1150 + rnd(i, 2) * 650, -4000 + rnd(i, 3) * 8000); const w = (low ? 140 : 380) + rnd(i, 4) * (low ? 180 : 600); s.scale.set(w, w * 0.45, 1); s.renderOrder = 2; scene.add(s); clouds.push(s); }

// ---------------------------------------------------------------- the planes (owner's models), propellers split out to spin
const GL = new GLTFLoader(); const gl = (f) => GL.loadAsync("assets/" + f);
const discTex = (() => { const c = document.createElement("canvas"); c.width = c.height = 512; const g = c.getContext("2d"); const gr = g.createRadialGradient(256, 256, 16, 256, 256, 256);
  // a spinning wooden propeller filmed at 1/70 s: a brown haze, denser toward the hub, the brass-sheathed tips as a bright ring, and two faint blade smears
  gr.addColorStop(0, "rgba(60,40,24,0.0)"); gr.addColorStop(0.12, "rgba(60,40,24,0.8)"); gr.addColorStop(0.5, "rgba(72,48,30,0.62)"); gr.addColorStop(0.84, "rgba(70,46,28,0.62)"); gr.addColorStop(0.88, "rgba(196,158,86,0.48)"); gr.addColorStop(0.93, "rgba(150,112,62,0.34)"); gr.addColorStop(0.97, "rgba(90,60,38,0.2)"); gr.addColorStop(1, "rgba(90,60,38,0)");
  g.fillStyle = gr; g.fillRect(0, 0, 512, 512);
  g.translate(256, 256); for (const a0 of [0.3, 0.3 + Math.PI]) { for (let k = 0; k < 24; k++) { const a = a0 + k * 0.02; g.fillStyle = `rgba(55,36,22,${0.05 * (1 - k / 24)})`; g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, 240, a, a + 0.12); g.fill(); } }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
async function makePlane(key) {
  const s = PLANES[key]; const g = await gl(s.file); g.scene.rotation.y = s.yaw; const o = splitPlane(g.scene, s);
  const root = new THREE.Group(); root.name = key; const pivot = new THREE.Group(); root.add(pivot); pivot.add(o.body);
  const spin = new THREE.Group(); spin.add(o.prop); pivot.add(spin); const eng = new THREE.Group(); eng.add(o.eng); pivot.add(eng);
  const zp = (s.prop[0] + s.prop[1]) / 2; const disc = new THREE.Mesh(new THREE.CircleGeometry(s.prop[2] * 0.93, 64), new THREE.MeshBasicMaterial({ map: discTex, transparent: true, depthWrite: false, side: THREE.DoubleSide, opacity: 0 }));
  disc.position.z = zp + 0.02; pivot.add(disc);
  const propMats = []; o.prop.traverse((m) => { if (m.isMesh) { m.material = m.material.clone(); m.material.transparent = true; propMats.push(m.material); } });
  root.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
  let cx = 0, cy = 0; o.prop.traverse((m) => { if (!m.isMesh) return; const A = m.geometry.attributes.position; for (let i = 0; i < A.count; i++) { const x = A.getX(i), y = A.getY(i), r = Math.hypot(x, y); if (r < s.prop[2] * 0.4) continue; const a = 2 * Math.atan2(y, x); cx += Math.cos(a) * r; cy += Math.sin(a) * r; } });
  const a0 = Math.atan2(cy, cx) / 2;   // the blade line's angle (mod π) at spin 0
  let backZ = 1e9; o.prop.traverse((m) => { if (!m.isMesh) return; const A = m.geometry.attributes.position; for (let i = 0; i < A.count; i++) { const r = Math.hypot(A.getX(i), A.getY(i)); if (r > 0.5 && r < 0.8) backZ = Math.min(backZ, A.getZ(i)); } });   // the blades' back face where the bullets cross
  return { key, s, root, pivot, body: o.body, spin, eng, disc, zp, propMats, ang: 0, a0, backZ };
}
const MS = await makePlane("msg"), FK = await makePlane("fokker"), AV = await makePlane("avro"), AL = await makePlane("albatros"), AL2 = await makePlane("albatros"), AV2 = await makePlane("avro");
H.r.localClippingEnabled = true; const CUT = new THREE.Plane(V(-1, 0, 0), 1e5);   // the cutaway: removes the Fokker's left skin (x > cutX in its frame)
const FK_TANK = FK.body.getObjectByName("Object_9");   // the fuel-tank box between the engine and the cockpit (measured: x ±0.31, y -0.36..0.51, z 1.37..2.50)
FK.body.traverse((m) => { if (m.isMesh) { m.material = m.material.clone(); m.material.clippingPlanes = [CUT]; m.material.clipShadows = true; } });
FK.eng.traverse((m) => { if (m.isMesh) { m.material = m.material.clone(); m.material.clippingPlanes = [CUT]; } });
const ALLP = [MS, FK, AV, AL, AL2, AV2]; window.PL4 = { MS, FK, AV, AL }; ALLP.forEach((P) => scene.add(P.root));
/** propeller state: angle (rad) and how it should look. rps = turns per second of the sim clock; slow: true when the sim clock is slowed (blades sharp) */
function propSet(P, ang, rps, slowK = 1) {
  P.spin.rotation.z = ang; P.eng.rotation.z = ang;   // a rotary: the whole engine turns with the propeller
  const apparent = Math.abs(rps) * slowK;   // turns per real second
  const blur = clamp((apparent - 1.5) / 4);   // fast → a disc with faint blades
  P.disc.material.opacity = blur * 0.9; P.disc.rotation.z = ang - P.a0; P.propMats.forEach((m) => { m.opacity = 1 - blur * 0.78; m.depthWrite = blur < 0.5; });
}
/** place a plane: position, heading (rad, 0 = +z), pitch (+ nose up), bank (+ right wing down) */
function place(P, p, yaw, pitch = 0, bank = 0) { P.root.position.copy(p); P.root.rotation.set(-pitch, yaw, -bank, "YXZ"); P.root.updateMatrixWorld(true); }
const fwdOf = (P) => V(0, 0, 1).applyQuaternion(P.root.quaternion), upOf = (P) => V(0, 1, 0).applyQuaternion(P.root.quaternion), leftOf = (P) => V(1, 0, 0).applyQuaternion(P.root.quaternion);
const LP = (P, x, y, z) => P.root.localToWorld(V(x, y, z));   // a point in the plane's frame (hub axis = z)

// ---------------------------------------------------------------- guns: Garros's Hotchkiss (ours) on the Morane; the owner's Lewis on the Avro's top wing; the owner's LMG 08 "Spandau" on the Fokker
const HOT = buildHotchkiss(); MS.pivot.add(HOT); HOT.position.set(0, 0.64, 0.34);   // on brackets on top of the cowl (its top is at y 0.50, measured): muzzle at z 1.12, 0.25 m behind the propeller (z 1.375)
for (const z of [-0.12, 0.3]) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.12, 0.03), MAT.steel); b.position.set(0, -0.09, z); HOT.add(b); }
// the Morane model's cowl is painted black: Garros's was bare aluminium, engine-turned
{ const al = MAT.aluSwirl.clone(); al.roughness = 0.62; al.metalness = 0.55; al.color.set(0xa8acb0); al.envMapIntensity = 0.5; MS.body.traverse((m) => { if (m.isMesh && /^kapot/.test(m.name)) m.material = al; }); }
const metalTri = (tint, rough = 0.42) => { const m = new THREE.MeshStandardMaterial({ color: tint, metalness: 0.85, roughness: rough, map: ph("metal_plate", "diff", 1), normalMap: ph("metal_plate", "nor_gl"), normalScale: new THREE.Vector2(0.4, 0.4) });
  m.onBeforeCompile = (sh) => { sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vOP; varying vec3 vON;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvOP = position; vON = normal;");
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vOP; varying vec3 vON;").replace("#include <map_fragment>", `{ vec3 w = pow(abs(normalize(vON)), vec3(4.0)); w /= w.x + w.y + w.z; vec3 p = vOP * 0.004;
      vec3 c = texture2D(map, p.zy).rgb * w.x + texture2D(map, p.xz).rgb * w.y + texture2D(map, p.xy).rgb * w.z; diffuseColor.rgb *= 0.55 + 0.9 * dot(c, vec3(0.333)); }`)
      .replace("#include <normal_fragment_maps>", ""); }; m.customProgramCacheKey = () => "metaltri"; return m; };
const SPA = new THREE.Group(); { const g = (await gl("spandau.glb")).scene; const mat = metalTri(0x34363a, 0.5); g.traverse((m) => { if (m.isMesh) { m.material = mat; m.castShadow = true; } });
  g.scale.setScalar(0.001); g.rotation.y = Math.PI; g.position.set(0.0, -0.077, 0.0); SPA.add(g); }   // mm → m; the model's muzzle is at −z (measured): turned to +z, the bore on the group's axis, the breech at z ≈ 0
FK.pivot.add(SPA); SPA.position.set(-0.05, 0.62, 2.12);   // where the Fokker model's own gun sat (cut out): on the decking, breech before the pilot, muzzle at z ≈ 3.26 just behind the propeller (z 3.52)
// the gun's line of fire drawn in 3D (red while a blade covers it, green in the gap), with a ring where it crosses the propeller's plane (SPA local: muzzle z 1.15, propeller 1.40)
const lineM = new THREE.MeshBasicMaterial({ color: 0xff3b2f, transparent: true, opacity: 0.85, depthWrite: false, fog: false });
const FIRE_LINE = new THREE.Group(); SPA.add(FIRE_LINE); FIRE_LINE.visible = false;
{ const ln = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 2.4, 8).rotateX(Math.PI / 2), lineM); ln.position.z = 1.15 + 1.2; FIRE_LINE.add(ln);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.012, 8, 40), lineM.clone()); FIRE_LINE.ringM = ring.material; ring.position.z = 1.40; FIRE_LINE.add(ring); FIRE_LINE.material = lineM; }
const LEW = new THREE.Group(); { const g = (await gl("lewis.glb")).scene; g.traverse((m) => { if (m.isMesh) { m.castShadow = true; } }); g.scale.setScalar(0.0048); g.rotation.y = -Math.PI / 2; LEW.add(g); }   // cm → m, muzzle +x → +z
AV.pivot.add(LEW); LEW.position.set(-0.065, 1.42, 1.85);   // on two posts on the top wing's centre section (measured at x≈0: chord z 2.0–2.9, top skin y ≈ 0.95); the model is 6.5 cm off its own centreline; its drum is at local (0.065, 0.08, −0.2)
{ for (const z of [0.22, 0.5]) { const post = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.024, 0.44, 10), MAT.steel); post.position.set(0.065, -0.26, z); post.castShadow = true; LEW.add(post); } }
const LEW2 = LEW.clone(); AV2.pivot.add(LEW2); window.PL4.LEW = LEW;

// ---------------------------------------------------------------- pilots (the owner's pilot, our skeleton): Morane, Avro (Strange), Fokker, Albatros (2), Avro 2
const pilotG = await gl("pilot.glb");
const PIL = { ms: await loadPilot(pilotG), av: await loadPilot(await gl("pilot.glb")), fk: await loadPilot(await gl("pilot.glb")), al: await loadPilot(await gl("pilot.glb")), al2: await loadPilot(await gl("pilot.glb")), av2: await loadPilot(await gl("pilot.glb")) };
// hips joint position in each plane's frame (measured from the cockpits)
const SEAT = { ms: [MS, V(0, -0.1, -0.44)], av: [AV, V(0, -0.32, 1.0)], fk: [FK, V(0, -0.2, 1.62)], al: [AL, V(0, -0.08, 0.45)], al2: [AL2, V(0, -0.08, 0.45)], av2: [AV2, V(0, -0.32, 1.0)] };
for (const k in PIL) SEAT[k][0].pivot.add(PIL[k].root);
/** seated: back against the seat, thighs forward, knees up a little, feet on the rudder bar; right hand on the stick, left on the throttle / gun */
function poseSeated(P, t, { look = 0, stick = V(0, 0.0, 0.42), left = null } = {}) { P.reset(); P.root.quaternion.identity();
  P.root.position.set(0, 0, 0); P.rot("spine", -6, 0, 0); P.rot("chest", 4, 0, 0); P.rot("neck", 4, look * 0.4, 0); P.rot("head", -2, look * 0.6, 0);
  const H0 = P.X.hips.clone();
  P.ik("LUp", H0.clone().add(V(0.13, -0.32, 0.62)), V(0, 1, 0.4)); P.ik("RUp", H0.clone().add(V(-0.13, -0.32, 0.62)), V(0, 1, 0.4));
  P.aim("LFoot", V(0.05, -0.3, 1), V(1, 0, 0), P.s0("LFoot")); P.aim("RFoot", V(-0.05, -0.3, 1), V(1, 0, 0), P.s0("RFoot"));
  const st = H0.clone().add(stick).add(V(0, 0.1, 0)); P.ik("RArm", st.clone().add(V(-0.03, -0.02, -0.07)), V(-0.5, -1, -0.4)); P.hand("R", V(0.15, 0.25, 1).normalize(), V(0.95, -0.1, 0).normalize()); P.grip("R", 0.95);
  const lt = left || H0.clone().add(V(0.24, 0.22, 0.3)); P.ik("LArm", lt, V(0.6, -1, -0.3)); P.hand("L", V(-0.1, 0, 1).normalize(), V(-0.4, -0.9, 0).normalize()); P.grip("L", 0.7);
  P.root.position.copy(H0.clone().negate()); }
const seatAt = (k) => { const [, s] = SEAT[k]; PIL[k].root.position.add(s); };

// ---------------------------------------------------------------- close-up hardware: the cutaway engine, the synchroniser, the test-stand propeller
const ROT = buildRotary(); FK.pivot.add(ROT); const ROTM = []; ROT.traverse((m) => { if (m.isMesh) { m.material = (Array.isArray(m.material) ? m.material[0] : m.material).clone(); ROTM.push(m.material); } });   // own materials: the sync explainer ghosts the engine
const ghostRot = (op) => ROTM.forEach((m) => { m.transparent = op < 1; m.opacity = op; m.depthWrite = op >= 1; }); ROT.position.set(0, 0, 3.12); ROT.scale.setScalar(0.85); ROT.visible = false;   // drawn in the cutaway in place of the model's engine (Oberursel U.0, ~0.95 m across)
// Fokker's synchroniser (Stangensteuerung), plane frame: a cam disc on the back of the engine turns with it (two bumps, one per blade); a roller follower rides
// on top of it; each bump lifts the follower, which shoves a pushrod up and back to the gun's trigger. Bumps phased to arrive just AFTER a blade has passed the barrel.
const BLOCK = 0.4;     // a blade covers the barrel while the blade line is within ±0.4 rad (23°) of it (blade width + the gun 5 cm off the centreline)
const FIRE_PH = 0.6;   // the gun fires when the blade line is 0.6 rad (34°) past the barrel: the gap is wide open
const SY = { z: 2.84, r: 0.085, bump: 0.032, delta: FIRE_PH };
const FSY = new THREE.Group(); FK.pivot.add(FSY); FSY.visible = false;
const brassM = new THREE.MeshStandardMaterial({ color: 0xc89a48, metalness: 0.9, roughness: 0.3, emissive: 0x000000 });
const CAM = (() => { const lam = FK.a0 - SY.delta;   // a bump's angle on the disc (see camLift)
  const sh = new THREE.Shape(); const N = 128; for (let i = 0; i <= N; i++) { const a = i / N * TAU; let r = SY.r; for (const l of [lam, lam + Math.PI]) { const d = Math.atan2(Math.sin(a - l), Math.cos(a - l)); r += SY.bump * Math.exp(-(d * d) / 0.04); } const x = Math.cos(a) * r, y = Math.sin(a) * r; i ? sh.lineTo(x, y) : sh.moveTo(x, y); }
  const hole = new THREE.Path(); hole.absarc(0, 0, 0.025, 0, TAU, true); sh.holes.push(hole);
  const m = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.025, bevelEnabled: true, bevelThickness: 0.003, bevelSize: 0.003, bevelSegments: 1, curveSegments: 64 }).translate(0, 0, -0.0125), brassM.clone()); m.position.z = SY.z; m.castShadow = true; FSY.add(m);
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.34, 16).rotateX(Math.PI / 2), MAT.steel); shaft.position.z = SY.z + 0.12; FSY.add(shaft); return m; })();
const camLiftA = (a) => { let L = 0; for (const l of [FK.a0 - SY.delta, FK.a0 - SY.delta + Math.PI]) { const d = Math.atan2(Math.sin(Math.PI / 2 - a - l), Math.cos(Math.PI / 2 - a - l)); L = Math.max(L, Math.exp(-(d * d) / 0.04)); } return L; };   // 0..1 under the follower (at the top)
const FOLR = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.03, 16).rotateX(Math.PI / 2), MAT.steel); FSY.add(FOLR);
const FOLA = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.016, 0.16), MAT.steel); FSY.add(FOLA);   // the follower arm, pivoted behind
const TRIG_P = V(-0.05, 0.535, 2.2);   // the trigger lever under the gun's breech
const ROD = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 1, 10), brassM); FSY.add(ROD);
const TRIG = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.07, 0.025), MAT.steel); TRIG.geometry.translate(0, -0.035, 0); FSY.add(TRIG); TRIG.position.copy(TRIG_P).add(V(0, 0.03, 0));
const ROD_GUIDE = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.06, 10), MAT.dark); FSY.add(ROD_GUIDE);
function syncPose(a) { const L = camLiftA(a), lift = SY.bump * L;
  const fr = V(0, SY.r + 0.016 + lift, SY.z); FOLR.position.copy(fr); FOLA.position.set(0, fr.y, SY.z - 0.08); FOLA.rotation.x = Math.atan2(lift, 0.16) * 0.5;
  const a0 = fr.clone().add(V(0, 0.016, 0)), b0 = TRIG_P.clone().add(V(0, -0.02, 0)); const dir = b0.clone().sub(a0); const len = dir.length(); dir.normalize();
  ROD.position.copy(a0).addScaledVector(dir, len / 2); ROD.quaternion.setFromUnitVectors(V(0, 1, 0), dir); ROD.scale.set(1, len, 1);
  ROD_GUIDE.position.copy(a0).addScaledVector(dir, len * 0.55); ROD_GUIDE.quaternion.copy(ROD.quaternion);
  TRIG.rotation.x = -0.5 * L; brassM.emissive.setRGB(0.55 * L, 0.36 * L, 0.05 * L); CAM.material.emissive.setRGB(0.3 * L, 0.2 * L, 0); return L; }
// the German test stand: a hub on a trestle, a propeller with Garros's wedges, a Parabellum-type MG behind it on a sandbagged bench
const STAND = new THREE.Group(); scene.add(STAND); { const p = PL.range, y = heightAt(p[0], p[1]); STAND.position.set(p[0], y, p[1]); }
const SP = buildProp(2.5, true); STAND.add(SP); SP.position.set(0, 2.0, 0);
{ const wood = new THREE.MeshStandardMaterial({ color: 0x6b5236, roughness: 0.9, map: ph("rough_wood", "diff", 1) });
  for (const s of [-1, 1]) { const leg = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.3, 0.14), wood); leg.position.set(s * 0.45, 1.05, -0.35); leg.rotation.z = s * 0.2; leg.castShadow = true; STAND.add(leg); }
  const beam = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.16, 0.16), wood); beam.position.set(0, 1.95, -0.35); STAND.add(beam);
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.5, 16).rotateX(Math.PI / 2), MAT.steel); shaft.position.set(0, 2.0, -0.25); STAND.add(shaft);
  const motor = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.45, 24).rotateX(Math.PI / 2), MAT.dark); motor.position.set(0, 2.0, -0.6); STAND.add(motor);
  const bench = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.8, 1.6), wood); bench.position.set(1.4, 0.4, -3.2); bench.castShadow = true; STAND.add(bench);
  const bags = new THREE.Mesh(new THREE.BoxGeometry(5, 1.2, 1.2), new THREE.MeshStandardMaterial({ color: 0x8a7a5c, roughness: 1, map: ph("brown_mud_02", "diff", 1) })); bags.position.set(0, 0.6, 9); STAND.add(bags);   // the butt behind the propeller
}
for (const [x, z] of [[-0.35, -3.0], [0.35, -3.0], [0, -2.0]]) { const a = V(x, 0, z), b = V(0, 2.3, -2.3); const d = b.clone().sub(a); const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, d.length(), 8), MAT.dark); leg.position.copy(a).add(b).multiplyScalar(0.5); leg.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize()); leg.castShadow = true; STAND.add(leg); }
const SPA2 = SPA.clone(); STAND.add(SPA2); SPA2.position.set(0, 2.42, -2.6);   // the bore on the line of the wedges (r 0.42) SPA2.rotation.set(0, 0, 0);   // the test gun, its bore 0.45 m above the shaft line
// a hangar for the Fokker works: timber walls, a truss roof, a concrete floor, big windows; trestles under the Fokker
const SHOP = new THREE.Group(); scene.add(SHOP); { const p = PL.shop, y = heightAt(p[0], p[1]); SHOP.position.set(p[0], y, p[1]); }
{ const wood = new THREE.MeshStandardMaterial({ color: 0x8a6e4e, roughness: 0.9, map: ph("rough_wood", "diff", 1), side: THREE.DoubleSide }); wood.map.repeat.set(6, 2);
  const floorM = new THREE.MeshStandardMaterial({ color: 0xb0aaa0, roughness: 0.95, map: ph("concrete_floor_damaged_01", "diff", 1) }); floorM.map.repeat.set(5, 5);
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(20, 24).rotateX(-Math.PI / 2), floorM); fl.position.y = 0.02; fl.receiveShadow = true; SHOP.add(fl);
  for (const [w, h, x, z, ry] of [[20, 7, 0, -12, 0], [24, 7, -10, 0, Math.PI / 2], [24, 7, 10, 0, Math.PI / 2]]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), wood); m.position.set(x, h / 2, z); m.rotation.y = ry; m.receiveShadow = true; SHOP.add(m); }
  const roof = new THREE.Mesh(new THREE.PlaneGeometry(20, 24).rotateX(Math.PI / 2), wood); roof.position.y = 7; SHOP.add(roof);
  for (let i = 0; i < 6; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(20, 0.25, 0.2), wood); b.position.set(0, 6.6, -10 + i * 4); SHOP.add(b); }
  for (let i = 0; i < 4; i++) { const win = new THREE.Mesh(new THREE.PlaneGeometry(3, 2.2), new THREE.MeshBasicMaterial({ color: 0xf2f6fa })); win.position.set(-9.95, 4.2, -8 + i * 5); win.rotation.y = Math.PI / 2; SHOP.add(win); }
  const wl = new THREE.RectAreaLight ? null : null;
  const bench2 = new THREE.Mesh(new THREE.BoxGeometry(3, 0.9, 0.8), wood); bench2.position.set(7.5, 0.45, -6); SHOP.add(bench2);
  for (const z of [-2.2, 1.2]) { const tr = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.9, 0.3), wood); tr.position.set(0, 0.45, z); SHOP.add(tr); } }
{ const canvas = new THREE.MeshStandardMaterial({ color: 0xc9bc9a, roughness: 0.95, side: THREE.DoubleSide }); const p = PL.airfield;
  for (let i = 0; i < 3; i++) { const x = p[0] - 120 + i * 28, z = p[1] - 160, y = heightAt(x, z); const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = 0.15; scene.add(g);
    const roof = new THREE.Mesh(new THREE.CylinderGeometry(10, 10, 24, 24, 1, true, -Math.PI / 2, Math.PI).rotateZ(Math.PI / 2).rotateY(Math.PI / 2), canvas); roof.scale.set(1, 0.42, 1); roof.position.y = 4.5; g.add(roof);
    for (const s of [-1, 1]) { const w = new THREE.Mesh(new THREE.PlaneGeometry(24, 4.5), canvas); w.position.set(s * 10, 2.25, 0); w.rotation.y = Math.PI / 2; g.add(w); }
    const back = new THREE.Mesh(new THREE.PlaneGeometry(20, 8.7), canvas); back.position.set(0, 4.3, -12); g.add(back); g.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } }); } }
const shopL = new THREE.PointLight(0xfff0dc, 0, 30, 1.2); SHOP.add(shopL); shopL.position.set(-6, 5, 0);
const shopL2 = new THREE.PointLight(0xfff0dc, 0, 30, 1.2); SHOP.add(shopL2); shopL2.position.set(4, 5.5, 4);

// ---------------------------------------------------------------- effects: puffs (smoke, dust, splinters), bullets, sparks, muzzle flash
const puffTex = (() => { const c = document.createElement("canvas"); c.width = c.height = 128; const g = c.getContext("2d");
  for (let k = 0; k < 14; k++) { const x = 30 + Math.random() * 68, y = 30 + Math.random() * 68, r = 18 + Math.random() * 30; const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, "rgba(255,255,255,0.5)"); gr.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
const PUFFN = 1600, puffs = []; for (let i = 0; i < PUFFN; i++) { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: puffTex, transparent: true, depthWrite: false, opacity: 0, fog: true })); m.visible = false; m.renderOrder = 5; scene.add(m); puffs.push(m); }
let puffI = 0;
function runEmit(t, t0, t1, n, pos, { vel = V(0, 1, 0), spread = 1, size = [1, 4], life = 2, col = 0xffffff, op = 0.6, add = false, seed = 0 } = {}) {
  for (let i = 0; i < n; i++) { const ts = t0 + ((t1 - t0) * i) / n, age = t - ts; if (age < 0 || age > life || puffI >= PUFFN) continue;
    const m = puffs[puffI++], u = age / life, j = i + seed * 1000; const p = pos(ts, i).add(vel.clone().multiplyScalar(age * (0.6 + 0.8 * rnd(j, 6)))).add(V(rnd(j, 1) - 0.5, rnd(j, 2) * 0.5, rnd(j, 3) - 0.5).multiplyScalar(spread * (0.3 + u)));
    m.position.copy(p); m.quaternion.copy(H.cam.quaternion); m.rotateZ(rnd(j, 5) * 6.28 + age * 0.2); m.scale.setScalar(lerp(size[0], size[1], Math.sqrt(u)) * (0.8 + 0.4 * rnd(j, 4)));
    m.material.color.set(col); m.material.blending = add ? THREE.AdditiveBlending : THREE.NormalBlending; m.material.opacity = op * (1 - u) * Math.min(1, age * 6); m.visible = true; } }
const flashTex = (() => { const c = document.createElement("canvas"); c.width = c.height = 256; const g = c.getContext("2d");
  const gr = g.createRadialGradient(128, 128, 0, 128, 128, 128); gr.addColorStop(0, "rgba(255,250,220,1)"); gr.addColorStop(0.25, "rgba(255,200,90,0.9)"); gr.addColorStop(0.6, "rgba(255,120,30,0.35)"); gr.addColorStop(1, "rgba(255,80,0,0)");
  g.fillStyle = gr; g.fillRect(0, 0, 256, 256); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
const FLN = 6, flashes = []; for (let i = 0; i < FLN; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: flashTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0 })); s.visible = false; scene.add(s); flashes.push(s); }
// a close-up tracer round (the gap explainer): a hot core + an additive glow, drawn where the round is
const TRACER = new THREE.Group(); scene.add(TRACER); TRACER.visible = false;
{ const core = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.3, 10).rotateX(Math.PI / 2).translate(0, 0, -0.15), new THREE.MeshBasicMaterial({ color: 0xffe9a0, fog: false }));
  const glow = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.006, 0.8, 12, 1, true).rotateX(Math.PI / 2).translate(0, 0, -0.4), new THREE.MeshBasicMaterial({ color: 0xff4a10, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
  const tip = new THREE.Sprite(new THREE.SpriteMaterial({ map: flashTex, color: 0xffc060, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.9 })); tip.scale.setScalar(0.12); tip.material.color.set(0xff7a20); TRACER.add(core, glow, tip); }
function drawTracer(p, dir) { TRACER.position.copy(p); TRACER.quaternion.setFromUnitVectors(V(0, 0, 1), dir); TRACER.visible = true; }
let flI = 0; const flash = (p, size, op = 1) => { if (flI >= FLN) return; const s = flashes[flI++]; s.position.copy(p); s.scale.setScalar(size); s.material.opacity = op; s.material.rotation = rnd(flI, p.x) * 6; s.visible = true; };
// bullets: a copper-jacketed 8 mm round (sharp in slow motion), with a streak the length of its path during the shutter
const BN = 40; const bulletG = new THREE.CylinderGeometry(0.0041, 0.0041, 0.03, 10).rotateX(Math.PI / 2); { const P = bulletG.attributes.position; for (let i = 0; i < P.count; i++) { const z = P.getZ(i); if (z > 0.004) { const k = 1 - Math.pow((z - 0.004) / 0.011, 1.6) * 0.9; P.setX(i, P.getX(i) * k); P.setY(i, P.getY(i) * k); } } bulletG.computeVertexNormals(); }
const bullets = [], streaks = []; for (let i = 0; i < BN; i++) { const b = new THREE.Mesh(bulletG, new THREE.MeshStandardMaterial({ color: 0xc07a48, metalness: 0.95, roughness: 0.25 })); b.visible = false; scene.add(b); bullets.push(b);
  const s = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 1, 6).rotateX(Math.PI / 2).translate(0, 0, -0.5), new THREE.MeshBasicMaterial({ color: 0xffc27a, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false })); s.visible = false; scene.add(s); streaks.push(s); }
let bI = 0; function drawBullet(p, dir, len, scale = 1, glow = 0.8) { if (bI >= BN) return; const b = bullets[bI], s = streaks[bI]; bI++; const q = new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), dir);
  b.position.copy(p); b.quaternion.copy(q); b.scale.setScalar(scale); b.visible = true; s.position.copy(p); s.quaternion.copy(q); s.scale.set(scale * 1.6, scale * 1.6, Math.max(0.02, len)); s.material.opacity = glow; s.visible = len > 0.05; }
// splinters / steel fragments: small instanced shards
const SHN = 160; const shards = new THREE.InstancedMesh(new THREE.TetrahedronGeometry(1), new THREE.MeshStandardMaterial({ color: 0x9a6a3c, roughness: 0.6 }), SHN); shards.count = 0; shards.frustumCulled = false; scene.add(shards);
const steelSh = new THREE.InstancedMesh(new THREE.TetrahedronGeometry(1), new THREE.MeshStandardMaterial({ color: 0x9aa0a6, metalness: 0.9, roughness: 0.3 }), 60); steelSh.count = 0; steelSh.frustumCulled = false; scene.add(steelSh);
function debris(IM, t, t0, p, dir, n, seed, sz = 0.01, spd = 3, g = 9.8) { const d = t - t0; if (d < 0 || d > 3) return; const M = new THREE.Matrix4(), Q = new THREE.Quaternion();
  for (let i = 0; i < n && IM.count < IM.instanceMatrix.count; i++) { const v = dir.clone().multiplyScalar(spd * (0.4 + rnd(i, seed))).add(V(rnd(i, seed + 1) - 0.5, rnd(i, seed + 2) - 0.3, rnd(i, seed + 3) - 0.5).multiplyScalar(spd * 0.9));
    const q = p.clone().addScaledVector(v, d).add(V(0, -0.5 * g * d * d, 0)); Q.setFromEuler(new THREE.Euler(d * 20 * rnd(i, seed + 4), d * 17, rnd(i, seed + 5) * 6)); M.compose(q, Q, V(sz * (0.5 + rnd(i, seed + 6)), sz * 0.3, sz * (1 + 2 * rnd(i, seed + 7)))); IM.setMatrixAt(IM.count++, M); }
  IM.instanceMatrix.needsUpdate = true; }

// ---------------------------------------------------------------- HUD: captions, tags, big numbers, slow-motion badge, the gap counter
const CAPS = []; const cap = (t, text, col = "#fff", dur = 1.5) => CAPS.push({ t, text, col, dur });
hudEl("cap", `<div id="capT" style="display:inline-block;font:900 104px/1.05 D, sans-serif;letter-spacing:-1px;-webkit-text-stroke:5px #000;paint-order:stroke fill;text-shadow:0 8px 26px rgba(0,0,0,0.7);max-width:1000px"></div>`,
  { left: "0", right: "0", top: "720px", textAlign: "center" });
hudEl("big", `<div style="display:inline-block;text-align:center"><div id="bigN" style="font:900 170px/1 D, sans-serif;color:#ffd23f;-webkit-text-stroke:7px #000;paint-order:stroke fill;text-shadow:0 10px 30px rgba(0,0,0,0.75)"></div><div id="bigS" style="font:900 62px/1.1 D, sans-serif;color:#fff;-webkit-text-stroke:4px #000;paint-order:stroke fill;letter-spacing:4px"></div></div>`,
  { left: "0", right: "0", top: "300px", textAlign: "center" });
hudEl("slow", `<div style="font:800 40px D, sans-serif;color:#fff;letter-spacing:3px;background:rgba(0,0,0,0.45);padding:8px 20px;border-radius:10px"><span style="color:#ff4545">●</span> <span id="slowT">SLOW MOTION</span></div>`, { left: "60px", top: "250px" });
hudEl("meter", `<div style="font:800 46px/1.35 D, sans-serif;color:#fff;-webkit-text-stroke:3px #000;paint-order:stroke fill;text-shadow:0 4px 14px rgba(0,0,0,.8)"><div>PROPELLER <span id="mRev" style="color:#ffd23f">0</span> TURNS</div><div>GAPS <span id="mGap" style="color:#7dff8a">0</span></div></div>`, { left: "70px", top: "330px" });
// the timing dial (for non-technical viewers): the propeller seen head-on, its two blades turning exactly with the real one; the gun at 12 o'clock behind it;
// a red zone where a blade covers the gun. Blade in the red zone → WAIT. Blade just past → the gap is open → FIRE! (a round flies out toward you)
{ const R = 150, c = 170, z = BLOCK, pt = (a, r) => `${(c + r * Math.cos(a)).toFixed(1)},${(c - r * Math.sin(a)).toFixed(1)}`;
  hudEl("dial", `<div style="display:flex;align-items:center;gap:28px"><svg width="340" height="340" viewBox="0 0 340 340" style="filter:drop-shadow(0 6px 18px rgba(0,0,0,.65))">
    <circle cx="170" cy="170" r="${R}" fill="rgba(12,16,22,.6)" stroke="#fff" stroke-width="5"/>
    <path id="dZone" stroke="#ff8a7a" stroke-width="3" d="M170,170 L${pt(Math.PI / 2 - z, R)} A${R},${R} 0 0 0 ${pt(Math.PI / 2 + z, R)} Z" fill="rgba(255,59,47,.45)"/>
    <rect x="156" y="${c - 0.5 * R - 22}" width="28" height="44" rx="5" fill="#2b2e33" stroke="#fff" stroke-width="3"/>
    <circle id="dBul" cx="170" cy="${c - 0.5 * R}" r="12" fill="#ffd23f" opacity="0"/>
    <g id="dBl"><line x1="${c - R + 10}" y1="170" x2="${c + R - 10}" y2="170" stroke="#b97a40" stroke-width="24" stroke-linecap="round"/><circle cx="170" cy="170" r="20" fill="#3a3d42" stroke="#fff" stroke-width="4"/></g>
    <text x="170" y="${c - 0.5 * R - 30}" text-anchor="middle" font-family="D, sans-serif" font-weight="800" font-size="26" fill="#fff" stroke="#000" stroke-width="5" paint-order="stroke">GUN</text>
  </svg><div id="dTxt" style="font:900 100px D, sans-serif;-webkit-text-stroke:5px #000;paint-order:stroke fill;text-shadow:0 6px 18px rgba(0,0,0,.8);color:#ff4a3a">WAIT</div></div>`, { left: "44px", top: "1400px" }); }
function dialSet(phi, fireAge) {   // phi: blade-line angle in the plane frame (0 = pilot's left, π/2 = up, where the gun is); fireAge: film seconds since the last round, or -1
  const d = Math.atan2(Math.sin(2 * (phi - Math.PI / 2)), Math.cos(2 * (phi - Math.PI / 2))) / 2, blocked = Math.abs(d) < BLOCK;
  H.$("dBl").setAttribute("transform", `rotate(${(-phi * 180 / Math.PI).toFixed(2)} 170 170)`);
  H.$("dZone").setAttribute("fill", blocked ? "rgba(255,40,30,.95)" : "rgba(255,59,47,.5)");
  const firing = fireAge >= 0 && fireAge < 0.3, T = H.$("dTxt");
  T.textContent = blocked ? "WAIT" : firing ? "FIRE!" : "CLEAR"; T.style.color = blocked ? "#ff4a3a" : firing ? "#ffd23f" : "#7dff8a";
  const b = H.$("dBul"); b.setAttribute("opacity", firing ? (1 - fireAge / 0.3).toFixed(2) : "0"); b.setAttribute("r", firing ? (12 + 100 * fireAge).toFixed(1) : "12");
  const col = blocked ? 0xff3b2f : firing ? 0xffd23f : 0x46e05a; FIRE_LINE.material.color.set(col); FIRE_LINE.ringM.color.set(col);
  FIRE_LINE.material.opacity = fireAge >= 0 && fireAge < 1.0 ? 0.35 : 0.85; return blocked; }   // the guide line dims while a round flies along it, so the tracer reads
let GATE = null;   // {phi, fireAge} set by the Fokker sections each frame
const TAGS = {}; const tag = (id, text, col = "#ffd23f") => { TAGS[id] = hudEl("tag_" + id, `<div style="font:800 46px D, sans-serif;color:${col};-webkit-text-stroke:3px #000;paint-order:stroke fill;text-shadow:0 4px 14px rgba(0,0,0,.8);white-space:nowrap;transform:translate(-50%,-100%)">${text}<div style="width:4px;height:50px;background:${col};margin:6px auto 0;border:2px solid #000"></div></div>`, { left: "0", top: "0" }); };
tag("gun", "MACHINE GUN"); tag("prop", "PROPELLER", "#ff6a3d"); tag("lewis", "LEWIS GUN"); tag("wedge", "STEEL WEDGE", "#9fd4ff"); tag("cam", "CAM", "#ffd23f"); tag("bump", "BUMP", "#ffd23f"); tag("blade", "BLADE", "#ff6a3d"); tag("rod", "ROD", "#ffd23f"); tag("trig", "TRIGGER", "#ff6a3d"); tag("drum", "AMMO DRUM");
function placeTag(id, wp, on) { const s = wp.clone().project(H.cam); const el = TAGS[id]; el.style.left = `${((s.x + 1) / 2 * 1080).toFixed(0)}px`; el.style.top = `${((1 - s.y) / 2 * 1920 - 10).toFixed(0)}px`; hudShow("tag_" + id, on && s.z < 1 && Math.abs(s.x) < 0.95 && Math.abs(s.y) < 0.95 ? 1 : 0); }
hudEl("aimline", `<svg width="1080" height="1920" viewBox="0 0 1080 1920"><path id="aimP" d="" fill="none" stroke="#ffd23f" stroke-width="7" stroke-dasharray="26 18" stroke-linecap="round" style="filter:drop-shadow(0 0 6px rgba(0,0,0,.8))"/></svg>`, { left: "0", top: "0" });
const C = { red: "#ff4545", yel: "#ffd23f", wht: "#ffffff", blu: "#9fd4ff" };

// ---------------------------------------------------------------- the flights (world time τ = t except in slow motion, where τ runs slowly from the cut)
// Morane (Garros): from the Allied side over the lines toward the German side (−z) at 33 m/s, 700 m up; the engine dies at "engine"
const MS_V = 33, AL_V = 29, AV_V = 36, FK_V = 39;
const TE = W("engine", "failed");   // the engine stops
function msPos(tau) { const g = Math.max(0, tau - TE); return V(30 * Math.sin(tau * 0.05), 700 - 3.8 * g - 0.4 * g * g, 1250 - MS_V * tau); }
function msState(tau) { const p = msPos(tau), p2 = msPos(tau + 0.1); const d = p2.clone().sub(p).normalize();
  const bank = 0.12 * Math.sin(tau * 0.4) + (tau > at("aim") && tau < at("through") ? 0.35 * Math.sin((tau - at("aim")) * 1.4) * (1 - span(tau, at("aim") + 2.6, at("through"))) : 0);
  return { p, yaw: Math.atan2(d.x, d.z), pitch: Math.asin(clamp(d.y, -1, 1)), bank }; }
// Avro (Strange): over the Allied side, heading +x; at "flipped" it rolls inverted; at "kicked" it rolls back
const TFLIP = W("strange", "flipped"), TBACK = W("hang", "kicked");
function avState(tau) { const p = V(1500 + AV_V * (tau - at("wing")), 950, 900 + 20 * Math.sin(tau * 0.1));
  const roll = Math.PI * (sm((tau - TFLIP) / 1.1) - sm((tau - TBACK - 0.3) / 1.4)); return { p, yaw: Math.PI / 2, pitch: 0.02, bank: roll + 0.05 * Math.sin(tau * 0.6) }; }
// Fokker hunting an Avro (fodder / end)
function fkState(tau) { const u = tau - at("fodder"); const p = V(-800 + FK_V * u, 820 - 12 * Math.max(0, 1.4 - u) * 0, -400 + 6 * Math.sin(u * 0.5)); return { p, yaw: Math.PI / 2, pitch: -0.03, bank: 0.08 * Math.sin(u * 0.7) }; }

// slow motion: shots with a sim clock (one second of film = k seconds of the event)
const SLOW = [];   // [t0, t1, k, τ0]
const simT = (t) => { for (const [a, b, k, t0] of SLOW) if (t >= a && t < b) return t0 + (t - a) * k; return t; };
const slowK = (t) => { for (const [a, b, k] of SLOW) if (t >= a && t < b) return k; return 1; };

// ---------------------------------------------------------------- shots
const TT = { pts: W("open", "points") - 0.08, steel: W("garros", "steel") - 0.1, smash: W("copy", "smashed"), cam: at("cam"), rodT: W("rod", "bump"), gap40: W("gap", "forty") };
// gun-and-propeller geometry on the Morane (plane frame): gun line y = 0.48 above the hub, x = 0
const MS_GUN = V(0, 0.65, 1.12), MS_PZ = MS.zp;
const SHOTS = [
  // open: over Garros's shoulder in the Morane, the gun on the cowl in front pointing into the propeller; the front line far below
  { t: 0, cam: (t, u) => ({ p: LP(MS, 0.0, 0.86 - u * 0.02, -0.55 + u * 0.1), g: LP(MS, 0, 0.6, 3.0), f: 50 }) },
  // …points straight at your own propeller: low beside the cowl, the muzzle and the blades sweeping in front of it
  { t: TT.pts, cam: (t, u) => ({ p: LP(MS, 1.5, 0.95, MS_PZ + 0.75 - u * 0.08), g: LP(MS, 0, 0.62, MS_PZ - 0.35), f: 50 }) },
  // aim: behind and above the Morane, the Albatros ahead; the whole plane swings onto it
  { t: at("aim"), cam: (t, u) => ({ p: LP(MS, 0.5, 2.7, -12), g: LP(MS, 0, 0.8, 40), f: 48 }) },
  // through: slow motion, side-on at the propeller: bullets through the turning blades — and one into a blade
  { t: at("through"), slow: 1 / 400, cross: 2.15, cam: (t, u) => ({ p: LP(MS, 2.3, 0.95, MS_PZ - 0.55), g: LP(MS, 0, 0.5, MS_PZ - 0.25), f: 34 }) },
  // wing: the Avro, from ahead and below-left: the Lewis on the top wing, firing over the propeller
  { t: at("wing"), cam: (t, u) => ({ p: LP(AV, -4.5 + u * 0.6, 0.6, 9 - u * 0.4), g: LP(AV, 0, 0.9, 0.6), f: 50 }) },
  // strange: chase from behind-left: he stands up to the drum… the plane rolls over
  { t: at("strange"), cam: (t, u) => { const s = avState(t); const c = s.p.clone().add(V(-9, 2.2, -4.5)); return { p: c, g: s.p.clone().add(V(0, 0.6, 0)), f: 46 }; } },
  // hang: close, beside the inverted Avro: hanging from the gun, kicking back in
  { t: at("hang"), cam: (t, u) => { const g = LEW.getWorldPosition(V()).add(V(0, -0.8 + u * 0.4, 0)); return { p: g.clone().add(V(-4.4 + u * 0.4, 0.7 - u * 0.2, -2.0 - u * 0.5)), g, f: 40 }; } },   // framed on the gun he hangs from
  { t: W("hang", "back") - 0.15, cam: (t, u) => ({ p: LP(AV, 1.6, 1.3, -1.8), g: LP(AV, 0, 0.5, 0.2), f: 50 }) },
  // garros: the Morane on the airfield, then close on a blade: the steel wedge bolted on its back
  { t: at("garros"), cam: (t, u) => ({ p: LP(MS, 4.5 - u * 0.3, 1.0, 6.5 - u * 0.5), g: LP(MS, 0, 0.1, 0.3), f: 48 }) },
  { t: TT.steel, cam: (t, u) => { const k = span(t, TT.steel, TT.steel + 2.2), L = (x, y, z) => MS_WEDGES.localToWorld(V(x, y, MS.backZ + z));
    return { p: L(0.9, 0.2, -1.6).lerp(L(0.25, 0.95, -0.8), k), g: L(0, 0.6, 0).lerp(L(0, 0.62, 0), k), f: lerp(34, 40, k) }; } },
  // bounce: slow motion in flight: through the gaps… one hits the wedge and bounces away
  { t: at("bounce"), slow: 1 / 400, cross: W("bounce", "hit") - at("bounce") + 0.25, cam: (t, u) => ({ p: LP(MS, 1.25, 1.1, MS_PZ - 1.05), g: LP(MS, 0, 0.48, MS_PZ - 0.05), f: 36 }) },
  // kills: behind the Morane, the Albatros ahead gets hit and goes down smoking
  { t: at("kills"), cam: (t, u) => ({ p: LP(MS, -0.9, 3.0, -7.5), g: LP(MS, 0, -4 - 6 * span(t, W("kills", "shot"), end("kills")), 42), f: 44 }) },
  // engine: wide, from the side: the propeller stops; he glides down over the trenches
  { t: at("engine"), cam: (t, u) => { const p = msPos(t); return { p: p.clone().add(V(-22 + u * 2, 5, -10)), g: p.clone().add(V(0, 4.5, -2)), f: 46 }; } },
  // caught: in a German meadow, the Morane on its wheels; soldiers' view from the hedge, pushing in on the propeller
  { t: at("caught"), cam: (t, u) => ({ p: LP(MS, -7 + u * 1.2, 1.2, 9 - u * 1.4), g: LP(MS, 0, 0.2, 0.8), f: 44 }) },
  // copy: the German test stand: steel-jacketed bullets against the wedges (slow motion from "smashed")
  { t: at("copy"), cam: (t, u) => ({ p: STAND.localToWorld(V(-5.5 + u * 0.5, 2.6, -6.5)), g: STAND.localToWorld(V(0, 1.7, -0.6)), f: 44 }) },
  { t: TT.smash - 0.9, slow: 1 / 750, cam: (t, u) => ({ p: STAND.localToWorld(V(-1.1, 2.75, -0.85)), g: STAND.localToWorld(V(0, 2.38, -0.2)), f: 40 }) },
  // fokker → cam → rod: one unbroken move in the works: along the Fokker on its trestles, in through the cowl (x-ray) to the cam, back along the rod to the trigger
  { t: at("fokker"), xray: 1, cam: (t, u) => zoomCam(t) },
  // gap: in flight, ahead of the nose and above it: the propeller, the Spandau above the cowl, the pilot; rounds leave between the blades; the gaps counted
  { t: at("gap"), slow: 1 / 50, cam: (t, u) => ({ p: LP(FK, 0.5 + u * 0.15, 1.0, 6.5 - u * 0.3), g: LP(FK, 0, 0.55, 3.3), f: 40 }) },   // nearly head-on: the blade visibly sweeps across the barrel's ring
  // fodder: the Fokker diving onto an Avro, firing through its propeller
  // 18 sync: back in the works, slowed right down, the engine ghosted: one blade passes the barrel (no bump, no shot), then the bump lifts the rod and one round goes through the gap
  { t: at("sync"), slow: 1 / 50, xray: 1, cam: (t, u) => ({ p: LP(FK, 1.6 - u * 0.03, 1.1, 1.3 + u * 0.04), g: LP(FK, 0, 0.26, 3.0), f: 46 }) },   // from behind-right over the cutaway: cam, rod, trigger, gun, and the blade crossing the muzzle beyond
  { t: at("fodder"), cam: (t, u) => ({ p: LP(FK, 2.6, 3.4, -7.5), g: LP(FK, 0, -4.5, 30), f: 46 }) },
  // end: close beside the Fokker's nose, the gun firing through the disc, pulling back
  { t: at("end"), cam: (t, u) => ({ p: LP(FK, 2.0 + u * 1.6, 1.2 + u * 0.6, 5.2 + u * 2.4), g: LP(FK, 0, 0.4, 2.4), f: 46 }) },
];
for (let i = 1; i < SHOTS.length; i++) if (SHOTS[i].t <= SHOTS[i - 1].t + 0.4) { console.log("shot", i, "too short"); SHOTS[i].t = SHOTS[i - 1].t + 0.4; }
SHOTS.forEach((s, i) => { if (s.slow) { const t1 = i + 1 < SHOTS.length ? SHOTS[i + 1].t : H.LINES.duration; SLOW.push([s.t, t1, s.slow, s.t]); } });

// captions (one word or number per beat)
cap(at("open") + 0.1, "1915", C.yel, 1.3);
cap(W("aim", "turret") - 0.05, "NO TURRET", C.wht, 1.3);
cap(W("through", "through") - 0.1, "THROUGH THE BLADES", C.wht, 1.6);
cap(W("wing", "top") - 0.1, "THE TOP WING", C.yel, 1.6);
cap(W("strange", "flipped") - 0.05, "UPSIDE DOWN", C.red, 1.6);
cap(W("hang", "hung") - 0.05, "HANGING ON", C.wht, 1.6);
cap(W("bounce", "bounced") - 0.1, "BOUNCE!", C.blu, 1.2);
cap(W("engine", "failed") - 0.1, "ENGINE OUT", C.red, 1.6);
cap(W("caught", "secret") - 0.1, "THEIR SECRET", C.yel, 1.0);
cap(W("copy", "steel") - 0.1, "STEEL JACKETS", C.blu, 1.4);
cap(TT.smash - 0.05, "SMASHED", C.red, 1.2);
cap(W("sync", "shot") - 0.05, "NO SHOT", C.red, 1.1); cap(W("sync", "bang") - 0.05, "BANG!", C.yel, 1.2);
cap(W("fodder", "fokker") - 0.6, "FOKKER FODDER", C.red, 1.8);
const BIG = [[W("kills", "eighteen") - 0.1, end("kills") + 0.05, "3 IN 18", "DAYS"], [TT.gap40 - 0.1, end("gap") + 0.05, "40", "GAPS A SECOND"]];

// the Garros wedge in world space (on the stopped propeller, upper blade, at the gun line)
let WEDGE_A = 0; window.WW = () => ({ MS_WEDGES, wedgeW, MS, fwdOf });
const wedgeW = () => MS_WEDGES.localToWorld(V(0, 0.65, MS.backZ - 0.03));
// wedges on the Morane's own propeller (the model's): steel V-plates on the back face of each blade at r 0.36–0.6
const MS_WEDGES = new THREE.Group(); MS.spin.add(MS_WEDGES); MS_WEDGES.rotation.z = MS.a0 - Math.PI / 2;   // along the model's blade line
{ const shape = new THREE.Shape(); shape.moveTo(-0.06, 0); shape.lineTo(0, 0.06); shape.lineTo(0.06, 0); shape.lineTo(-0.06, 0);   // a V whose point faces the gun (−z)
  const wm = new THREE.MeshStandardMaterial({ color: 0x7a8088, metalness: 0.9, roughness: 0.36 });
  for (const s of [1, -1]) { const m = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: 0.27, bevelEnabled: true, bevelThickness: 0.003, bevelSize: 0.003, bevelSegments: 1 }).rotateX(-Math.PI / 2).translate(0, 0.52, MS.backZ + 0.01), wm);
    m.scale.set(1, s, 1); m.castShadow = true; MS_WEDGES.add(m);
    for (const r of [0.56, 0.74]) { const st = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.006, 6, 18, Math.PI), MAT.steel); st.position.set(0, s * r, MS.backZ + 0.02); st.rotation.y = Math.PI / 2; st.rotation.z = s > 0 ? 0 : Math.PI; MS_WEDGES.add(st); } } }

// ---------------------------------------------------------------- the unbroken zoom in the works: Fokker → cowl → cam → rod → trigger
// the sync explainer's clock (shot 18): the blade line sits on the barrel at the word "front"; the cam lifts the follower past 0.6 (the trigger trips) at "bang"
// keys: before the barrel at the cut, on it at "front", past the blocked zone (BLOCK) at "clear", then crawling while the bump lifts the follower; the trigger trips at "bang"
// (a monotone cubic through the keys: the blade never stops or turns back)
const mono = (K, x) => { const n = K.length, d = [], m = []; for (let i = 0; i < n - 1; i++) d[i] = (K[i + 1][1] - K[i][1]) / (K[i + 1][0] - K[i][0]);
  m[0] = d[0]; m[n - 1] = d[n - 2]; for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2;
  for (let i = 0; i < n - 1; i++) { const a = m[i] / d[i], b = m[i + 1] / d[i], q = a * a + b * b; if (q > 9) { const k = 3 / Math.sqrt(q); m[i] = k * a * d[i]; m[i + 1] = k * b * d[i]; } }
  if (x <= K[0][0]) return K[0][1] + m[0] * (x - K[0][0]); if (x >= K[n - 1][0]) return K[n - 1][1] + m[n - 1] * (x - K[n - 1][0]);
  let i = 0; while (x > K[i + 1][0]) i++; const h = K[i + 1][0] - K[i][0], u = (x - K[i][0]) / h, u2 = u * u, u3 = u2 * u;
  return (2 * u3 - 3 * u2 + 1) * K[i][1] + (u3 - 2 * u2 + u) * h * m[i] + (-2 * u3 + 3 * u2) * K[i + 1][1] + (u3 - u2) * h * m[i + 1]; };
const SYNC = () => { const fi = SY.delta - Math.sqrt(-0.04 * Math.log(0.6)), tFire = W("sync", "bang");   // fi: the blade line where the cam lift reaches 0.6 (trigger trips)
  const K = [[at("sync") - 0.05, -0.32], [W("sync", "front"), 0], [W("sync", "clear"), BLOCK + 0.015], [tFire, fi], [end("sync") + 0.3, fi + 0.09]];
  return { tFire, ph: (t) => mono(K, t) }; };
function zoomCam(t) { const a = at("fokker"), b = at("cam"), c = W("rod", "bump");
  const k1 = span(t, a, b - 0.2), k2 = span(t, b - 0.5, b + 1.2), k3 = span(t, c - 1.2, c - 0.1);
  // 1: a wide three-quarter view of the Fokker on its trestles, pushing in to the nose as the skin peels away;
  // 2: in over the cockpit coaming, looking forward and down at the back of the engine: the cam disc's face, its bumps and the follower on top;
  // 3: back and up a little, so cam + follower + rod + trigger + gun read as one chain. World up throughout.
  const P1 = [LP(FK, 3.6, 1.6, 8.2), LP(FK, 2.4, 0.9, 4.2)], G1 = [LP(FK, 0, 0.3, 0.6), LP(FK, 0, 0.25, 2.6)];
  const P2 = LP(FK, 0.42, 0.42, 2.38), G2 = LP(FK, 0, 0.1, SY.z);
  const P3 = LP(FK, 1.55, 0.75, 2.02), G3 = LP(FK, 0, 0.32, 2.45);
  let p = P1[0].clone().lerp(P1[1], k1), g = G1[0].clone().lerp(G1[1], k1);
  p.lerp(P2, k2); g.lerp(G2, k2); p.lerp(P3, k3); g.lerp(G3, k3);
  return { p, g, f: lerp(lerp(lerp(44, 40, k1), 38, k2), 54, k3) }; }

// ---------------------------------------------------------------- propeller angles (rad) per plane on the sim clock
const RPS = 20;
const msRps = (tau) => tau < TE ? RPS : RPS * Math.max(0, 1 - (tau - TE) / 1.6);   // the engine dies: the prop runs down and stops
const msAng = (tau) => { if (tau < TE) return TAU * RPS * tau; const d = Math.min(tau - TE, 1.6); return TAU * RPS * (TE + d - d * d / 3.2); };
// bullets from the Morane's gun: crossing the propeller plane. The Hotchkiss fires every 1/7.5 s; in slow motion the cadence is shown 6× denser (stylised).
const BULLET_V = 700;
/** in a slow-motion shot: the propeller turns at k × 20 rev/s, phased so a blade crosses the gun line (straight up) at the shot's "cross" time */
function msSlowAng(si, t) { const S = SHOTS[si]; return Math.PI / 2 - MS.a0 + TAU * RPS * S.slow * (t - S.t - S.cross); }

// ---------------------------------------------------------------- per frame
H.frame("", async (t) => {
  puffI = 0; puffs.forEach((m) => (m.visible = false)); flI = 0; flashes.forEach((f) => (f.visible = false)); bI = 0; bullets.forEach((b) => (b.visible = false)); streaks.forEach((s) => (s.visible = false)); shards.count = 0; steelSh.count = 0;
  if (window.DBG) for (const c of window.DBG) eval(c);
  let si = 0; while (si < SHOTS.length - 1 && t >= SHOTS[si + 1].t) si++;
  const shot = SHOTS[si], u = t - shot.t; const tau = simT(t), kk = slowK(t);
  ALLP.forEach((P) => (P.root.visible = false)); for (const k in PIL) PIL[k].root.visible = true;
  STAND.visible = false; SHOP.visible = false; ROT.visible = false; FSY.visible = false; ghostRot(1); CUT.constant = 1e5; FK.eng.visible = true; FK_TANK.visible = true; MS_WEDGES.visible = false; shopL.intensity = 0; shopL2.intensity = 0;
  const inShop = shot.xray; const ground = si >= 8 && si <= 9 || si === 13;

  // --- the Morane: flying (open … engine), parked on the airfield (garros), landed in a German meadow (caught)
  if (si <= 3 || si === 10 || si === 11 || si === 12) { const s = msState(tau); place(MS, s.p, s.yaw, s.pitch, s.bank); MS.root.visible = true; MS_WEDGES.visible = si >= 10;
    propSet(MS, (si === 3 || si === 10) ? msSlowAng(si, t) : msAng(tau), msRps(tau), kk); }
  if (si === 8 || si === 9) { const p = PL.airfield; const x = p[0] + 40, z = p[1] - 30; place(MS, V(x, heightAt(x, z) + 1.4, z), 2.3, 0.185, 0); MS.root.visible = true; MS_WEDGES.visible = true; WEDGE_A = 0.4; propSet(MS, WEDGE_A, 0, 1); }
  if (si === 13) { const p = PL.landing; place(MS, V(p[0], heightAt(p[0], p[1]) + 1.4, p[1]), -0.6, 0.185, 0.0); MS.root.visible = true; MS_WEDGES.visible = true; propSet(MS, 1.1, 0, 1); }
  // Garros's pilot in the front seat
  { const P = PIL.ms; poseSeated(P, t, { look: si === 2 ? -10 : 0, left: P.X.hips.clone().add(V(0.22, 0.14, 0.26)) }); seatAt("ms"); P.root.visible = MS.root.visible && si !== 13 && si !== 8 && si !== 9; }

  // --- the Albatros targets (aim, kills): ahead of the Morane, a little lower; in "kills" it is hit and goes down
  if (si === 2 || si === 11) { const s = msState(tau); const f = fwdOf(MS);
    const tk = W("kills", "shot"); const fall = si === 11 ? Math.max(0, tau - tk) : 0;
    const p = s.p.clone().add(V(Math.sin(s.yaw), 0, Math.cos(s.yaw)).multiplyScalar(si === 2 ? 75 - (tau - at("aim")) * 3 : 42)).add(V(si === 2 ? 14 * (1 - span(tau, at("aim") + 0.5, at("aim") + 3.2)) : 0, -6 - fall * fall * 2.5, 0));
    place(AL, p, s.yaw + 0.2 * Math.sin(tau * 0.5) + fall * 0.8, -0.05 - fall * 0.35, 0.1 * Math.sin(tau * 0.7) + fall * 2.2); AL.root.visible = true; propSet(AL, TAU * 22 * tau, 22, kk);
    poseSeated(PIL.al, t); seatAt("al"); PIL.al.root.visible = true;
    if (si === 11) { const tf = W("kills", "shot"); for (let k = 0; k < 4; k++) { const tb = tf - 0.9 + k * 0.13; const d = t - tb; if (d > 0 && d < 0.25) { const m0 = MS.root.localToWorld(MS_GUN.clone()); drawBullet(m0.clone().addScaledVector(f, 8 + d * BULLET_V * 0.3), f, 6, 6, 0.9); } }
      flash(MS.root.localToWorld(MS_GUN.clone().add(V(0, 0, 0.1))), 0.35, firingMS(t) ? 0.9 : 0);
      if (t > tf + 0.1) runEmit(t, tf + 0.1, t, 40, (ts) => { const s2 = msState(ts), fl = Math.max(0, ts - tk); return s2.p.clone().add(V(Math.sin(s2.yaw), 0, Math.cos(s2.yaw)).multiplyScalar(42)).add(V(0, -6 - fl * fl * 2.5 + 0.5, 0)); }, { vel: V(0, 1.5, 3), spread: 1.0, size: [0.5, 3.5], life: 3.5, col: 0x3a3836, op: 0.6, seed: 51 });
      if (t > tf && t < tf + 0.6) flash(AL.root.localToWorld(V(0, 0.2, 2.6)), 2.2, 0.8 * (1 - (t - tf) / 0.6)); } }

  // --- the Avro (Strange) and the hang
  if (si >= 4 && si <= 7) { const s = avState(tau); place(AV, s.p, s.yaw, s.pitch, s.bank); AV.root.visible = true; propSet(AV, TAU * RPS * tau, RPS, kk);
    poseStrange(t); }
  // --- the test stand
  if (si === 14 || si === 15) STAND.visible = true;
  // --- the Fokker: in the works (fokker … rod), flying (gap, fodder, end)
  if (si === 16) { SHOP.visible = true; shopL.intensity = 260; shopL2.intensity = 200; const p = SHOP.localToWorld(V(0, 1.45, 0)); place(FK, p, 0, 0.18, 0); FK.root.visible = true;
    // the cutaway: as the camera reaches the nose, the left skin peels away (a clipping plane slides in) and our engine, cam, rod and trigger are seen
    const xk = span(t, at("cam") - 0.8, at("cam") + 0.1); ROT.visible = FSY.visible = xk > 0.01; FK.eng.visible = xk < 0.02; FK_TANK.visible = xk < 0.5;   // the tank box under the gun would hide the rod
    CUT.setFromNormalAndCoplanarPoint(V(-1, 0, 0).applyQuaternion(FK.root.quaternion), LP(FK, lerp(6.0, 0.1, xk), 0, 0));
    // the engine turned slowly by hand in the works, then (cam / rod) running in slow motion: a blade passes the barrel every 1.4 s
    const tS = at("cam") - 0.4; const ang = t < tS ? 0.5 * (t - at("fokker")) : 0.5 * (tS - at("fokker")) + (Math.PI / 1.4) * (t - tS);
    propSet(FK, ang, 0, 1); ROT.rotation.z = ang; CAM.rotation.z = ang; const L = syncPose(ang);
    // firing on the trigger (from "rod"): flash + a round through the gap
    if (t > at("rod") - 0.3) GATE = { phi: FK.a0 + ang, fireAge: L > 0.55 ? 0.1 : -1 };
    if (t > W("rod", "pulls") - 0.3) { const m0 = SPA.localToWorld(V(0, 0, 1.15)), f = fwdOf(FK); if (L > 0.6) { flash(m0, 0.22, 1); drawBullet(m0.clone().addScaledVector(f, 0.15 + (1 - L) * 2), f, 0.5, 1.4, 0.8); } } }
  if (si === 18) { SHOP.visible = true; shopL.intensity = 260; shopL2.intensity = 200; const p = SHOP.localToWorld(V(0, 1.45, 0)); place(FK, p, 0, 0.18, 0); FK.root.visible = true;
    ROT.visible = FSY.visible = true; FK.eng.visible = false; FK_TANK.visible = false; ghostRot(0.14);   // the engine ghosted: the cam behind it shows
    CUT.setFromNormalAndCoplanarPoint(V(-1, 0, 0).applyQuaternion(FK.root.quaternion), LP(FK, 0.1, 0, 0));
    // one blade passage, slowed so it can be followed: φ = blade line past the barrel; in front of it (φ ≈ 0) at "front", the bump under the follower (rod up, trigger tripped) at "bang"
    const S = SYNC(), ph = S.ph(t), ang = Math.PI / 2 - FK.a0 + ph; propSet(FK, ang, 0, 1); ROT.rotation.z = ang; CAM.rotation.z = ang; syncPose(ang);
    const age = t - S.tFire; GATE = { phi: FK.a0 + ang, fireAge: age >= 0 ? age * 0.35 : -1 };   // the dial's FIRE held ~0.9 s at this speed
    if (age >= 0 && age < 3) { const m0 = SPA.localToWorld(V(0, 0, 1.15)), f = fwdOf(FK); if (age < 0.25) flash(m0.clone().addScaledVector(f, 0.05), 0.32 * (1 - age / 0.25), 1);
      drawBullet(m0.clone().addScaledVector(f, 0.1 + age * 1.3), f, Math.min(0.45, 0.04 + age * 1.3), 1.4, 0.9); } }   // the round, slowed with the film: out through the open gap
  if (si >= 17 && si !== 18) { const s = fkState(tau); place(FK, s.p, s.yaw, s.pitch, s.bank); FK.root.visible = true; propSet(FK, TAU * RPS * tau, RPS, kk); fkGun(t, tau, kk, si); }
  { const P = PIL.fk; poseSeated(P, t, { left: P.X.hips.clone().add(V(0.15, 0.35, 0.5)) }); seatAt("fk"); P.root.visible = FK.root.visible && si !== 16 && si !== 18; }
  // the victim Avro (fodder): ahead and below, hit; smoke
  if (si === 19 || si === 20) { const s = fkState(tau); const p = s.p.clone().add(V(42 - (tau - at("fodder")) * 2, -12 - Math.max(0, tau - W("fodder", "fokker")) ** 2 * 1.2, 4)); const hitT = W("fodder", "themselves");
    const fall = Math.max(0, tau - hitT); place(AV2, p, Math.PI / 2 + fall * 0.4, -fall * 0.3, fall * 1.6); AV2.root.visible = si === 19; propSet(AV2, TAU * RPS * tau, RPS, kk); poseSeated(PIL.av2, t); seatAt("av2");
    if (si === 19 && t > hitT) runEmit(t, hitT, t, 40, (ts) => { const s2 = fkState(ts), fl = Math.max(0, ts - hitT); return s2.p.clone().add(V(42 - (ts - at("fodder")) * 2, -12 - Math.max(0, ts - W("fodder", "fokker")) ** 2 * 1.2, 4)); }, { vel: V(-2, 1.2, 0), spread: 1.5, size: [1, 5], life: 3, col: 0x2a2826, op: 0.8, seed: 61 }); }
  PIL.av2.root.visible = AV2.root.visible; PIL.al.root.visible = AL.root.visible;
  PIL.av.root.visible = AV.root.visible; PIL.al2.root.visible = false;

  // --- the Morane's gun: firing, bullets through the blades (open, through, bounce, kills)
  if (MS.root.visible && (si <= 3 || si === 10 || si === 11)) msGun(t, tau, kk, si);

  // --- the test stand: slow motion, the steel-jacketed bullet smashes the wedge
  if (si === 14 || si === 15) standShots(t, tau, kk, si);

  // --- camera
  scene.updateMatrixWorld();
  const c = window.CC ? { p: V(...window.CC.p), g: V(...window.CC.g), f: window.CC.f || 26, up: window.CC.up && V(...window.CC.up) } : shot.cam(t, u);
  const camUp = (si >= 1 && si <= 3) || si === 10 || si === 11 || (si >= 17 && si !== 18) ? upOf(si >= 17 ? FK : MS).lerp(UP, 0.6).normalize() : UP;   // ride with the plane's bank
  H.cam.up.copy(c.up || camUp); look(c.p, c.g, c.f);
  H.cam.near = 0.02; H.cam.far = 40000; H.cam.updateProjectionMatrix();
  if (window.DBGPOSE) window.DBGPOSE(shot, t);
  const d = c.p.distanceTo(c.g); const ss = inShop ? 14 : clamp(d * 1.2 + 6, 8, 300);
  H.key.position.copy(c.g).addScaledVector(SUN, 800); H.key.target.position.copy(c.g); H.key.target.updateMatrixWorld();
  const sc = H.key.shadow.camera; Object.assign(sc, { left: -ss, right: ss, top: ss, bottom: -ss, near: 10, far: 1600 }); sc.updateProjectionMatrix();
  H.key.shadow.normalBias = 0.02; H.key.shadow.bias = -0.0003;
  H.key.intensity = inShop ? 0.25 : 2.4; H.envK.value = inShop ? 0.35 : 0.9; H.hemi.intensity = inShop ? 0.3 : 0.25;
  H.r.toneMappingExposure = inShop ? 1.4 : 1.12;
  scene.fog.density = inShop ? 0.00001 : 0.00009; sky.position.copy(H.cam.position);
  clouds.forEach((s) => (s.visible = !inShop));

  // --- HUD
  hudShow("slow", kk < 1 ? 1 : 0);
  const cc = CAPS.filter((k) => t >= k.t && t < k.t + k.dur && k.text).pop();
  if (cc) { const a = t - cc.t, s = a < 0.1 ? 0.55 + 0.6 * (a / 0.1) : a < 0.2 ? 1.15 - 1.5 * (a - 0.1) : 1; H.$("capT").textContent = cc.text; H.$("capT").style.color = cc.col; H.$("capT").style.transform = `scale(${s.toFixed(3)})`; }
  hudShow("cap", cc ? Math.min(1, (cc.t + cc.dur - t) / 0.15) : 0);
  const bg = BIG.find(([a, b]) => t >= a && t < b);
  if (bg) { H.$("bigN").textContent = bg[2]; H.$("bigS").textContent = bg[3]; }
  hudShow("big", bg ? 1 : 0);
  placeTag("gun", MS.root.localToWorld(V(0, 0.55, 0.55)), si === 0 && t > W("open", "machine") - 0.1);
  placeTag("prop", MS.root.localToWorld(V(-0.7, 0.9, MS_PZ)), si === 1);
  placeTag("lewis", AV.root.localToWorld(V(0, 1.35, 1.2)), si === 4 && t > W("wing", "gun") - 0.1);
  placeTag("wedge", wedgeW(), si === 9 && t > TT.steel + 0.3);
  placeTag("cam", LP(FK, 0.0, -0.06, SY.z - 0.02), si === 16 && t > W("cam", "bump") - 0.1 && t < end("cam") + 0.3);
  placeTag("rod", ROD.getWorldPosition(V()), si === 16 && t > W("rod", "rod") - 0.1 && t < W("rod", "pulls"));
  placeTag("trig", LP(FK, TRIG_P.x, TRIG_P.y - 0.06, TRIG_P.z), (si === 16 && t > W("rod", "pulls") - 0.1) || (si === 18 && t > W("sync", "bang") - 0.35));
  if (si === 18) { const S = SYNC(), phi = Math.PI / 2 + S.ph(t);   // the tags ride the parts they name
    placeTag("blade", LP(FK, Math.cos(phi) * 1.0, Math.sin(phi) * 1.0, 3.55), t < W("sync", "clear") + 0.4);
    placeTag("bump", LP(FK, 0.0, SY.r + SY.bump * 0.5, SY.z), t > W("sync", "bump", 1) - 0.3);
    placeTag("rod", ROD.getWorldPosition(V()), t > W("sync", "rod") - 0.15); }
  // the aim line: from the Morane's gun straight ahead along its nose
  if (si === 2) { const m0 = MS.root.localToWorld(MS_GUN.clone()), f = fwdOf(MS); const pts = []; for (let k = 0; k <= 12; k++) { const q = m0.clone().addScaledVector(f, 2 + k * 9).project(H.cam); if (q.z < 1) pts.push(q); }
    H.$("aimP").setAttribute("d", pts.length > 1 ? "M" + pts.map((s) => `${((s.x + 1) / 2 * 1080).toFixed(0)} ${((1 - s.y) / 2 * 1920).toFixed(0)}`).join(" L") : ""); }
  hudShow("aimline", si === 2 && t > W("aim", "point") - 0.1 ? 1 : 0);
  // the gap counter: turns of the propeller and gaps past the barrel (sim clock)
  if (si === 17) { const turns = (tau - at("gap")) * RPS, w = TAU * RPS, g0 = Math.PI / 2 + BLOCK - FK.a0; H.$("mRev").textContent = turns.toFixed(2); H.$("mGap").textContent = Math.floor((w * tau - g0) / Math.PI) - Math.floor((w * at("gap") - g0) / Math.PI); }   // gaps = blades that have cleared the barrel
  hudShow("meter", si === 17 && t < TT.gap40 - 0.15 ? 1 : 0);
  FIRE_LINE.visible = !!GATE; if (si !== 17) TRACER.visible = false; if (GATE) dialSet(GATE.phi, GATE.fireAge); hudShow("dial", GATE ? 1 : 0); GATE = null;
  
});

// ---------------------------------------------------------------- the Morane's Hotchkiss: when it fires, where the rounds go
function firingMS(t) { if (t >= at("open") + 3.0 && t < at("open") + 5.0) return true; if (t >= W("kills", "shot") - 1.0 && t < W("kills", "shot") - 0.4) return true; return false; }
function msGun(t, tau, kk, si) {
  const m0 = MS.root.localToWorld(MS_GUN.clone()), f = fwdOf(MS); const slow = kk < 1;
  // slow motion: a round leaves the muzzle every 0.09 s of sim time (stylised cadence), flies at 700 m/s; at the propeller plane
  // (0.41 m ahead) it either finds a gap or meets a blade: splinters (no wedges) or a ricochet off the steel (wedges)
  if (slow && (si === 3 || si === 10)) {
    const S = SHOTS[si], vf = BULLET_V * S.slow, dp = MS_PZ - MS_GUN.z, wedges = si === 10, up = upOf(MS), lf = leftOf(MS);
    for (let j = 0; j < 12; j++) { const tb = S.t + 0.12 + j * 0.42, age = t - tb; if (age < 0) break; const tc = tb + dp / vf;
      const phi = MS.a0 + msSlowAng(si, tc); const dd = Math.abs((((phi - Math.PI / 2) % Math.PI) + Math.PI * 1.5) % Math.PI - Math.PI / 2); const hit = dd < 0.2;
      if (age < 0.05) flash(m0.clone().addScaledVector(f, 0.04), 0.16 * (1 - age / 0.05), 1);
      const dist = age * vf;
      if (!hit || dist < dp - 0.03) { if (dist < 3.5) drawBullet(m0.clone().addScaledVector(f, dist), f, Math.min(dist, 0.35), 1.5, 0.55); continue; }
      const hp = m0.clone().addScaledVector(f, dp - 0.05), dt = t - tc;
      if (wedges) { const rd = f.clone().multiplyScalar(-0.35).addScaledVector(lf, 0.8).addScaledVector(up, 0.45).normalize();   // the steel turns it away
        if (dt < 1.6) drawBullet(hp.clone().addScaledVector(rd, dt * vf * 0.7), rd, Math.min(dt * vf * 0.7, 0.3), 1.5, 0.6); if (dt < 0.12) flash(hp, 0.2 * (1 - dt / 0.12), 1);
        debris(steelSh, t, tc, hp, rd, 12, 70 + j, 0.004, 0.5, 0); }
      else { debris(shards, t, tc, hp, f.clone().addScaledVector(up, 0.3), 36, 80 + j, 0.01, 0.45, 0.4);   // it punches through the wood: splinters out of the front face
        if (dt < 2.5) drawBullet(hp.clone().addScaledVector(f, 0.05 + dt * vf * 0.6), f, 0.2, 1.5, 0.5);
        runEmit(t, tc, tc + 0.15, 10, () => hp.clone().addScaledVector(f, 0.05), { vel: f.clone().multiplyScalar(0.12), spread: 0.08, size: [0.02, 0.12], life: 2.0, col: 0xb89a70, op: 0.6, seed: 90 + j }); } }
    return; }
  if (firingMS(t)) { const n = Math.floor(t * 7.5); flash(m0.clone().addScaledVector(f, 0.05), 0.22 + 0.1 * rnd(n, 1), (t * 7.5) % 1 < 0.4 ? 1 : 0);
    for (let k = 0; k < 3; k++) { const tf = (n - k) / 7.5, age = t - tf; if (age < 0) continue; const d = 1 + age * BULLET_V * 0.15; drawBullet(m0.clone().addScaledVector(f, d), f, Math.min(8, d - 0.1), 4, 0.9); } }   // the streak trails the round but never reaches back past the muzzle
}

// ---------------------------------------------------------------- the Fokker's gun (gap / fodder / end): fires only when the cam opens the way
function fkGun(t, tau, kk, si) { const m0 = SPA.localToWorld(V(0, 0, 1.15)), f = fwdOf(FK);   // the muzzle (SPA local z 1.15)
  if (si === 17) { // slow ×50, the explainer: every time a blade has just cleared the barrel (blade line FIRE_PH past it), the gear lets one round go through the gap
    // (simplified for clarity: the real LMG 08 fired ~8 times a second, so it used about one gap in five; the gear allowed a round in any gap)
    const w = TAU * RPS, base = Math.PI / 2 + FIRE_PH - FK.a0, n0 = Math.floor((w * tau - base) / Math.PI); let last = -1; TRACER.visible = false;
    for (let n = n0 - 2; n <= n0; n++) { const age = (tau - (base + n * Math.PI) / w) / kk; if (age < 0) continue; if (last < 0 || age < last) last = age;
      const dist = 0.05 + age * 3.2; if (dist < 6) drawTracer(m0.clone().addScaledVector(f, dist), f); if (age < 0.16) flash(m0.clone().addScaledVector(f, 0.06), 0.5 * (1 - age / 0.16), 1); }   // the round drawn at 3.2 m/s of film so the eye can follow it through the gap (stylised)
    GATE = { phi: FK.a0 + w * tau, fireAge: last }; return; }
  const on = (si === 19 && t > W("fodder", "pilots") && t < W("fodder", "themselves") + 0.3) || (si === 20 && t > at("end") + 0.6);
  if (on) { const n = Math.floor(t * 8.3); flash(m0.clone().addScaledVector(f, 0.06), 0.22 + 0.1 * rnd(n, 1), (t * 8.3) % 1 < 0.4 ? 1 : 0);
    for (let k = 0; k < 4; k++) { const tf = (n - k) / 8.3, age = t - tf; if (age < 0) continue; const d = 1 + age * 900 * 0.12; drawBullet(m0.clone().addScaledVector(f, d), f, Math.min(8, d - 0.1), 4, 0.9); } } }   // streak clamped to the path flown (it ran 7 m back through the cockpit; owner 2026-12-16)

// ---------------------------------------------------------------- the synchroniser pose for an engine angle: follower rides the cam, the rod slides, the trigger is pulled

// ---------------------------------------------------------------- the test stand shots
function standShots(t, tau, kk, si) { const bore = STAND.localToWorld(V(0, 2.42, -1.46)), f = STAND.localToWorld(V(0, 0, 1)).sub(STAND.localToWorld(V(0, 0, 0))).normalize();
  const tHit = TT.smash; const spinA = si === 15 ? 0.0 : TAU * 4 * t; SP.rotation.z = si === 15 ? 0.05 : spinA;
  const wedges = SP.getObjectByName("wedges");
  if (si === 14) { // real time: the stand runs, the gun fires bursts
    const n = Math.floor(t * 8); flash(bore.clone().addScaledVector(f, 0.05), 0.3, (t * 8) % 1 < 0.4 && t > W("copy", "bullets") ? 1 : 0); wedges.visible = true; return; }
  // slow (×~750): one round arrives at the wedge at "smashed": its hardened steel jacket breaks the wedge; fragments and splinters fly, the round goes on
  const vf = 1.2, d = t - tHit, wp = SP.localToWorld(V(0, 0.42, -0.06));
  if (d < 0) { drawBullet(wp.clone().addScaledVector(f, d * vf), f, Math.min(0.3, -d * vf), 1.6, 0.6); wedges.children.forEach((w) => (w.visible = true)); }
  else { wedges.children.forEach((w, i) => { w.visible = i > 2; });
    debris(steelSh, t, tHit, wp, f.clone().add(V(0, 0.5, 0)).normalize(), 22, 30, 0.014, 0.35, 0.15); debris(shards, t, tHit, wp, f.clone().add(V(0.3, 0.3, 0)).normalize(), 50, 40, 0.012, 0.3, 0.12);
    if (d < 0.15) flash(wp, 0.3 * (1 - d / 0.15), 1); drawBullet(wp.clone().addScaledVector(f, 0.03 + d * vf * 0.8), f, 0.25, 1.6, 0.6);
    runEmit(t, tHit, tHit + 0.2, 12, () => wp.clone(), { vel: f.clone().multiplyScalar(0.1).add(V(0, 0.05, 0)), spread: 0.1, size: [0.02, 0.16], life: 2.5, col: 0xb8a888, op: 0.55, seed: 120 }); } }

function poseStrange(t) { const P = PIL.av; poseSeated(P, t); seatAt("av"); P.root.visible = true;
  const st = span(t, W("strange", "stood") - 0.1, W("strange", "change") + 0.2);
  if (t < TFLIP - 0.1 && st > 0) { // standing in the cockpit: legs straight, reaching up to the drum on the gun above the top wing
    P.reset(); P.root.position.set(0, 0, 0); const H0 = P.X.hips.clone();
    // he stands up ON the seat (the drum sits 0.6 m above and ahead of the cockpit): hips rise ~0.7 m, the feet step from the floor onto the cushion, he leans forward
    const up = lerp(-0.35, 0.7, st), fw = span(st, 0.3, 0.8), lean = 0.25 * st;
    const feetW = lerp(-0.62, -0.04, fw), fy = feetW - (up + 0.12);
    P.ik("LUp", H0.clone().add(V(0.12, fy, 0.12 * (1 - st) - lean * 0.6)), V(0, 0.2, 1)); P.ik("RUp", H0.clone().add(V(-0.12, fy, 0.1 * (1 - st) - lean * 0.6)), V(0, 0.2, 1));
    P.rot("spine", 10 * st, 0, 0); P.rot("chest", 8 * st, 0, 0);
    const drum = P.toBody(LEW.localToWorld(V(0, 0.12, -0.05)).clone()); const hp = P.root.position.clone();
    P.root.position.set(0, 0, 0); P.root.updateMatrixWorld(true);
    P.root.position.copy(H0.clone().negate()).add(V(0, up + 0.12, lean)); seatAt("av"); P.root.updateMatrixWorld(true);
    const dW = LEW.localToWorld(V(0.065, 0.06, -0.2)); const dB = P.toBody(dW);   // the drum (measured)
    P.ik("LArm", dB.clone().add(V(0.09, -0.06, -0.04)), V(0.5, -0.5, -1)); P.hand("L", V(-0.3, 1, 0.2).normalize(), V(-0.6, 0, 0.8).normalize()); P.grip("L", 0.7);
    P.ik("RArm", dB.clone().add(V(-0.09, -0.06, -0.04)), V(-0.5, -0.5, -1)); P.hand("R", V(0.3, 1, 0.2).normalize(), V(0.6, 0, 0.8).normalize()); P.grip("R", 0.7);
    P.rot("neck", -18, 0, 0); P.rot("head", -14, 0, 0); return; }
  if (t >= TFLIP - 0.1 && t < W("hang", "back") - 0.15) { // hanging from the gun: the body hangs along world down from both hands; legs kick
    P.reset(); P.root.position.set(0, 0, 0);
    const gW = LEW.localToWorld(V(0.065, -0.02, 0.05)); const down = V(0, -1, 0); const kick = Math.sin(t * 9) * span(t, TFLIP + 1.2, TBACK);
    const swing = span(t, TBACK - 0.1, W("hang", "back")) * 1.4;   // legs swing up toward the cockpit
    // body frame: put the shoulders 0.55 m below the grip (arms straight up), the body hanging down in the world
    const q = AV.pivot.getWorldQuaternion(new THREE.Quaternion()); const qi = q.clone().invert(); const dl = down.clone().applyQuaternion(qi);   // world down in the plane frame
    const bodyQ = new THREE.Quaternion().setFromUnitVectors(V(0, -1, 0), dl); const tilt = new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), -swing + 0.08 * Math.sin(t * 2.2));
    P.root.quaternion.copy(bodyQ.multiply(tilt)); const gL = AV.pivot.worldToLocal(gW.clone());
    P.root.position.set(0, 0, 0); P.root.updateMatrixWorld(true); const sh = P.X.chest.clone().add(V(0, 0.15, 0)); const shW = V(0, 0.5, 0).add(sh).applyQuaternion(P.root.quaternion);
    P.root.position.copy(gL.clone().sub(V(0, 0.5, 0).add(sh).applyQuaternion(P.root.quaternion)).add(V(0, 0.0, 0)).addScaledVector(dl, -0.62 + 0.62));
    P.root.position.copy(gL).sub(sh.clone().add(V(0, 0.62, 0)).applyQuaternion(P.root.quaternion)); P.root.updateMatrixWorld(true);
    const gB = P.toBody(gW);
    P.ik("LArm", gB.clone().add(V(0.12, -0.09, -0.03)), V(0.3, 0, -1)); P.hand("L", V(0, 1, 0.35).normalize(), V(0, -0.2, 1).normalize()); P.grip("L", 0.85);
    P.ik("RArm", gB.clone().add(V(-0.12, -0.09, -0.03)), V(-0.3, 0, -1)); P.hand("R", V(0, 1, 0.35).normalize(), V(0, -0.2, 1).normalize()); P.grip("R", 0.85);
    const H0 = P.X.hips.clone(); // legs dangle nearly straight; each kick swings a knee up IN FRONT (hip flexion) — the feet never go behind the hips (that read as legs on backwards)
    const kL = Math.max(0, kick), kR = Math.max(0, -kick);
    // dead weight: knees a little bent (feet 0.795 m below the hips (leg 0.81), knees forward), feet relaxed (toes ~25° down), a slight pendulum lag between the legs
    const lag = 0.015 * Math.sin(t * 2.2 - 0.6);
    P.ik("LUp", H0.clone().add(V(0.1, -0.795 + 0.3 * kL, 0.06 + lag + 0.32 * kL + 0.5 * swing)), V(0, 0.2, 1)); P.ik("RUp", H0.clone().add(V(-0.1, -0.795 + 0.3 * kR, 0.06 - lag + 0.32 * kR + 0.5 * swing)), V(0, 0.2, 1));
    P.rot("LFoot", 25, 0, 0); P.rot("RFoot", 25, 0, 0);
    P.rot("spine", -3, 0, 0); P.rot("neck", -10, 0, 0); P.rot("head", -20, 0, 0); return; }
  // back in the seat
}

window.SFX_CUES = () => { const D = H.LINES.duration, cuts = SHOTS.map((s) => s.t), sEnd = (i) => (i + 1 < SHOTS.length ? SHOTS[i + 1].t : D);
  // the Morane's real-time shots (open, kills), the slow-motion rounds (through: wood splinters; bounce: ricochets), the test stand, the Fokker
  const MSF = []; for (let t = 0; t < D; t += 1 / 7.5) if (firingMS(t)) MSF.push(t);
  { const tf = W("kills", "shot"); for (let k = 0; k < 4; k++) MSF.push(tf - 0.9 + k * 0.13); }
  const SLO = []; for (const si of [3, 10]) { const S = SHOTS[si], vf = BULLET_V * S.slow, dp = MS_PZ - MS_GUN.z;
    for (let j = 0; j < 12; j++) { const tb = S.t + 0.12 + j * 0.42; if (tb >= sEnd(si)) break; const tc = tb + dp / vf; const phi = MS.a0 + msSlowAng(si, tc);
      const dd = Math.abs((((phi - Math.PI / 2) % Math.PI) + Math.PI * 1.5) % Math.PI - Math.PI / 2); SLO.push([tb, tc, dd < 0.2 ? (si === 10 ? 2 : 1) : 0]); } }
  const STD = []; for (let t = Math.max(SHOTS[14].t, W("copy", "bullets")); t < SHOTS[15].t; t += 1 / 8) STD.push(t);
  const FKF = []; for (let t = 0; t < D; t += 1 / 8.3) if ((t > W("fodder", "pilots") && t < W("fodder", "themselves") + 0.3) || (t > at("end") + 0.6)) FKF.push(t);
  const GAP = []; { const S = SHOTS[17], w = TAU * RPS, base = Math.PI / 2 + FIRE_PH - FK.a0; const tau0 = simT(S.t), tau1 = simT(sEnd(17) - 1e-3);
    for (let n = Math.ceil((w * tau0 - base) / Math.PI); (base + n * Math.PI) / w < tau1; n++) GAP.push([S.t + ((base + n * Math.PI) / w - tau0) / S.slow, n]); }
  const RODP = []; { for (let t = W("rod", "pulls") - 0.3; t < sEnd(16); t += 1 / 60) { const tS = at("cam") - 0.4, ang = 0.5 * (tS - at("fokker")) + (Math.PI / 1.4) * (t - tS); if (camLiftA(ang) > 0.6 && (!RODP.length || t - RODP[RODP.length - 1] > 0.5)) RODP.push(t); } }
  RODP.push(SYNC().tFire);   // the sync explainer's round
  return { duration: D, cuts, TE, TFLIP, TBACK, smash: TT.smash, slow: SLOW, MSF, SLO, STD, FKF, GAP: GAP.map((g) => g[0]), RODP, killHit: W("kills", "shot"), avHit: W("fodder", "themselves"),
    L: Object.fromEntries(H.LINES.lines.map((l) => [l.key, [l.at, l.dur]])) }; };
await H.ready();
