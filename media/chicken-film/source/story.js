// 300 HENS — the reference Short ("If you put a few chickens in your garden…", 143 s) retold line by line, made real:
// realistic hens (Remix 3D hen, CC0) with a measured gait, real terrain wear, wind in the grass, physics dirt and dust, real
// dimensions (Certified Humane pasture: 108 ft²/hen; 2 ft²/hen indoors; 8 in of roost per hen; 1 nest per 6 hens).
import { THREE, H } from "./kit/hd.js";
import { loadHen, forage } from "./kit/hen.js";
import { makeGround, makeGrass, makeSky, setTime, makeParticles, setWear, clearWear, makeNetting, tex, pbr } from "./world.js";
import { makeShed, makeRoosts, makeNests, makeFeeder, makeWaterer, makeFeedBag, makeDish, loadModels, eggGeo, mats, FT, IN } from "./props.js";
const { V, clamp, ease, smooth, out, back, lerp, win, prog, at, end, fr, move, look, hudEl, hudShow, flash } = H;
const scene = H.scene;
function camRange(n, f) { if (H.cam.near !== n || H.cam.far !== f) { H.cam.near = n; H.cam.far = f; H.cam.updateProjectionMatrix(); } }
H.floor.visible = false; H.backdrop.visible = true;
const R1 = (k) => { const x = Math.sin(k * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

// =====================================================================================================================
// WORLD
// =====================================================================================================================
const ground = makeGround(); scene.add(ground); const SNOW = { value: 0 };
{ const prev = ground.material.onBeforeCompile; ground.material.onBeforeCompile = (sh) => { prev(sh); sh.uniforms.uSnow = SNOW; sh.fragmentShader = 'uniform float uSnow;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n { float sn = uSnow * smoothstep(0.25, 0.6, wn(vWP.xz * 1.7) * 0.5 + 0.5 * uSnow); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.93, 0.95, 0.98), sn); }'); }; ground.material.customProgramCacheKey = () => 'farmground-snow'; } const grass = makeGrass(); scene.add(grass); const sky = makeSky();
const PS = makeParticles(5000); scene.add(PS.clods, PS.dust);
const HEN = await loadHen();
const FLOCK = HEN.makeFlock(300, 2); scene.add(FLOCK);            // the 300 (LOD 2.3k tris each)
const HERO = HEN.makeFlock(14, 0); scene.add(HERO);               // close-ups (full 57k tris)
const MID = HEN.makeFlock(60, 1); scene.add(MID);                 // mid shots (8.5k)
const MD = await loadModels(); const m = mats();

// ---- the pasture: 15 × 20 cells of 108 ft² (3.17 m) = 300 cells = 3,013 m² ≈ 0.74 acre. Centre (0,0); the shed north of it.
const CELL = Math.sqrt(108) * FT, PW = 15 * CELL, PD = 20 * CELL;        // 47.6 × 63.4 m
const PA = { cx: 0, cz: 0, w: PW - 2, d: PD - 2 };
const PADS = [[-PW / 2, -PD / 2, 0, 0], [0, -PD / 2, PW / 2, 0], [-PW / 2, 0, 0, PD / 2], [0, 0, PW / 2, PD / 2]];
const perim = makeNetting([V(-PW / 2, 0, -PD / 2), V(PW / 2, 0, -PD / 2), V(PW / 2, 0, PD / 2), V(-PW / 2, 0, PD / 2), V(-PW / 2, 0, -PD / 2)]); scene.add(perim);
const split = makeNetting([V(0, 0, -PD / 2), V(0, 0, PD / 2)]); scene.add(split); const split2 = makeNetting([V(-PW / 2, 0, 0), V(PW / 2, 0, 0)]); scene.add(split2);
// grid of 108 ft² cells (painted lines on the ground, shown for the maths)
const gridMat = new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85, depthTest: false });
const gridPts = []; for (let i = 0; i <= 15; i++) { const x = -PW / 2 + i * CELL; gridPts.push(x, 0.05, -PD / 2, x, 0.05, PD / 2); } for (let j = 0; j <= 20; j++) { const z = -PD / 2 + j * CELL; gridPts.push(-PW / 2, 0.05, z, PW / 2, 0.05, z); }
const GRID = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(gridPts, 3)), gridMat); GRID.renderOrder = 5; scene.add(GRID);
const one = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints([V(0, 0.06, 0), V(CELL, 0.06, 0), V(CELL, 0.06, CELL), V(0, 0.06, CELL)]), new THREE.LineBasicMaterial({ color: 0xffe14a, depthTest: false })); one.renderOrder = 6; scene.add(one);
const oneFill = new THREE.Mesh(new THREE.PlaneGeometry(CELL, CELL), new THREE.MeshBasicMaterial({ color: 0xffe14a, transparent: true, opacity: 0.18, depthWrite: false })); oneFill.rotation.x = -Math.PI / 2; oneFill.position.set(CELL / 2, 0.04, CELL / 2); scene.add(oneFill);

// ---- the shed, 16 × 30 ft, north of the pasture; door faces east
const SHED = makeShed(); SHED.position.set(0, 0, -PD / 2 - 9); scene.add(SHED); const SU = SHED.userData;
const ROOST = makeRoosts(4.2, 5); ROOST.position.set(-SU.L / 2 + 2.6, 0, -SU.W / 2 + 1.9); SHED.add(ROOST);
const NESTS = makeNests(10, 5); NESTS.position.set(2.2, 0, -SU.W / 2 + 0.35); SHED.add(NESTS);
const FEED = [], WATER = [];
for (let i = 0; i < 12; i++) { const f = makeFeeder(); f.position.set(-3.6 + (i % 6) * 1.3, 0.04, i < 6 ? -0.5 : 0.7); SHED.add(f); FEED.push(f); }
for (let i = 0; i < 5; i++) { const w = makeWaterer(); w.position.set(-3.0 + i * 1.6, 0.04, 0.1); SHED.add(w); WATER.push(w); }
const BATH = new THREE.Group(); { const frame = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.18, 1.4), m.wood); frame.position.y = 0.09; BATH.add(frame); const soil = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.02, 1.32), pbr("dirt", 0.5)); soil.material.color.set(0xd9c7a8); soil.position.y = 0.18; BATH.add(soil);
  const roofB = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.03, 1.8), m.roof); roofB.position.y = 1.5; BATH.add(roofB); for (const [x, z] of [[-0.85, -0.85], [0.85, -0.85], [-0.85, 0.85], [0.85, 0.85]]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.07, 1.5, 0.07), m.wood); p.position.set(x, 0.75, z); BATH.add(p); }
  BATH.traverse((o) => { if (o.isMesh) o.castShadow = o.receiveShadow = true; }); }
BATH.position.set(SU.L / 2 + 2.2, 0, SHED.position.z + 2.6); scene.add(BATH);
const BAG = makeFeedBag(); scene.add(BAG); const DISH = makeDish(); scene.add(DISH);
const EGGG = eggGeo(); const EGGS = new THREE.InstancedMesh(EGGG, m.egg, 60); EGGS.castShadow = true; EGGS.frustumCulled = false; scene.add(EGGS);
const FAKE = new THREE.Mesh(EGGG, m.eggW); FAKE.castShadow = true; scene.add(FAKE);

// ---- cutaway of the soil beside the shed wall (l11): the hardware-cloth apron 1 ft down stops the fox's tunnel
const CUT = new THREE.Group(); { const soil = pbr("farm_soil", 0.6); soil.color.set(0x8a6a4a); soil.transparent = true; soil.opacity = 0.42; soil.depthWrite = false; const blk = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.8, 2.4), soil); blk.position.set(0, -0.4, 1.2); CUT.add(blk);
  const top = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 2.4), pbr("leafy_grass", 0.8)); top.rotation.x = -Math.PI / 2; top.position.set(0, 0.002, 1.2); CUT.add(top);
  const tun = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.16, 1.2, 16), new THREE.MeshStandardMaterial({ color: 0x2a1c10, roughness: 1 })); tun.rotation.x = Math.PI / 2 - 0.45; tun.position.set(0.6, -0.15, 0.75); CUT.add(tun);
  CUT.traverse((o) => { if (o.isMesh) o.receiveShadow = o.castShadow = true; }); }
scene.add(CUT);
const BEAM = new THREE.Group(); { const cone = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.05, 1.2, 32, 1, true), new THREE.MeshBasicMaterial({ color: 0xfff1c0, transparent: true, opacity: 0.08, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); cone.position.y = 0.6; BEAM.add(cone);
  const glow = new THREE.Mesh(new THREE.SphereGeometry(0.005, 16, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffc060).multiplyScalar(4), toneMapped: false })); BEAM.add(glow); BEAM.userData.glow = glow; } scene.add(BEAM);
// x-ray for the calcium: leg bones + the egg in the shell gland, calcium flowing bone → shell
const XR = new THREE.Group(); { const bm = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xf2ead8).multiplyScalar(0.9), toneMapped: false, transparent: true, opacity: 0.55 });
  for (const s2 of [-1, 1]) { const f = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.005, 0.1, 10), bm); f.position.set(s2 * 0.035, 0.12, 0); XR.add(f); const tb = new THREE.Mesh(new THREE.CylinderGeometry(0.0035, 0.0045, 0.1, 10), bm); tb.position.set(s2 * 0.035, 0.06, 0.01); XR.add(tb); }
  const eg = new THREE.Mesh(eggGeo(0.055, 0.042), new THREE.MeshPhysicalMaterial({ color: 0xf0d8b8, roughness: 0.4, transparent: true, opacity: 0.85 })); eg.position.set(0, 0.2, -0.06); eg.rotation.x = Math.PI / 2; XR.add(eg); XR.userData.egg = eg;
  const pts = new THREE.InstancedMesh(new THREE.SphereGeometry(0.0035, 8, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xfff6d8).multiplyScalar(3), toneMapped: false }), 80); XR.add(pts); XR.userData.pts = pts; } scene.add(XR);
// a plug-in mechanical timer on the shed wall
const TIMER = new THREE.Group(); { const bx = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.12, 0.05), new THREE.MeshStandardMaterial({ color: 0xeeeeea, roughness: 0.5 })); TIMER.add(bx);
  const dial = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.012, 32), new THREE.MeshStandardMaterial({ map: H.canvasTex(256, 256, (g, w, h) => { g.fillStyle = "#f4f2ea"; g.beginPath(); g.arc(128, 128, 126, 0, 6.283); g.fill(); for (let i = 0; i < 24; i++) { const a = i / 24 * 6.283; g.save(); g.translate(128, 128); g.rotate(a); g.fillStyle = i >= 4 && i < 18 ? "#f2a400" : "#3a3a3a"; g.fillRect(-6, -124, 12, 30); g.restore(); } g.fillStyle = "#222"; g.font = "700 26px Arial"; g.textAlign = "center"; g.fillText("24h", 128, 138); }), roughness: 0.5 })); dial.rotation.x = Math.PI / 2; dial.position.z = 0.03; TIMER.add(dial); TIMER.userData.dial = dial; }
scene.add(TIMER);
// ---- the backyard (l1–l3), far from the farm
const YARD = new THREE.Group(); YARD.position.set(220, 0, 160); scene.add(YARD);
const picket = []; { const pm = new THREE.MeshStandardMaterial({ color: 0xf6f4ee, roughness: 0.6 }); const pg = new THREE.BoxGeometry(0.09, 0.95, 0.022); const tipG = new THREE.ConeGeometry(0.064, 0.08, 4);
  const edges = [[V(-5, 0, -4), V(5, 0, -4)], [V(5, 0, -4), V(5, 0, 4)], [V(-5, 0, 4), V(5, 0, 4)], [V(-5, 0, -4), V(-5, 0, 4)]];
  for (const [a, b] of edges) { const n = Math.round(a.distanceTo(b) / 0.16); const dir = b.clone().sub(a).normalize(); for (let k = 0; k <= n; k++) { const p = new THREE.Group(); const s = new THREE.Mesh(pg, pm); s.position.y = 0.475; s.castShadow = true; p.add(s); const tp = new THREE.Mesh(tipG, pm); tp.position.y = 0.99; tp.rotation.y = Math.PI / 4; p.add(tp);
      p.position.copy(a).lerp(b, k / n); p.rotation.y = Math.atan2(dir.x, dir.z) + Math.PI / 2; p.userData = { base: p.position.clone(), out: V(-dir.z, 0, dir.x).multiplyScalar(Math.sign(-(a.x + b.x) * dir.z + (a.z + b.z) * dir.x) || 1), seed: R1(picket.length) }; YARD.add(p); picket.push(p); } }
  for (const [a, b] of edges) for (const y of [0.25, 0.72]) { const r = new THREE.Mesh(new THREE.BoxGeometry(a.distanceTo(b), 0.07, 0.025), pm); r.position.copy(a).lerp(b, 0.5).setY(y); r.rotation.y = -Math.atan2(b.z - a.z, b.x - a.x); r.position.add(V(0, 0, 0)); YARD.add(r); r.userData.rail = true; } }
const COOP = MD.barn; COOP.position.set(3.2, 0, -2.4); COOP.rotation.y = -0.4; YARD.add(COOP);
const TABLE = new THREE.Group(); { const top = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.035, 40), m.wood); top.position.y = 0.74; TABLE.add(top); const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.72, 16), m.wood); leg.position.y = 0.36; TABLE.add(leg); const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.28, 0.03, 32), m.wood); foot.position.y = 0.015; TABLE.add(foot);
  const pan = new THREE.Mesh(new THREE.LatheGeometry([[0.001, 0], [0.12, 0], [0.135, 0.04], [0.14, 0.045]].map(([r, y]) => new THREE.Vector2(r, y)), 40), new THREE.MeshStandardMaterial({ color: 0x1b1b1d, metalness: 0.6, roughness: 0.35 })); pan.position.y = 0.76; TABLE.add(pan);
  const handle = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.02, 0.03), new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.6 })); handle.position.set(0.23, 0.79, 0); TABLE.add(handle);
  const white = new THREE.MeshPhysicalMaterial({ color: 0xfbf8f2, roughness: 0.35, clearcoat: 0.6 }), yolk = new THREE.MeshPhysicalMaterial({ color: 0xf2a30c, roughness: 0.15, clearcoat: 1, emissive: new THREE.Color(0x3a1a00) });
  for (const [x, z] of [[-0.04, -0.03], [0.05, 0.035]]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.06, 0.008, 24), white); w.scale.set(1, 1, 0.85 + R1(x) * 0.2); w.position.set(x, 0.768, z); TABLE.add(w); const y = new THREE.Mesh(new THREE.SphereGeometry(0.021, 24, 12, 0, 6.283, 0, Math.PI / 2), yolk); y.scale.y = 0.6; y.position.set(x + 0.006, 0.772, z); TABLE.add(y); }
  TABLE.traverse((o) => { if (o.isMesh) o.castShadow = o.receiveShadow = true; }); }
TABLE.position.set(-1.8, 0, 1.6); YARD.add(TABLE);
const GTREE = new THREE.Group(); { const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.16, 2.2, 12), pbr("brown_planks_05", 0.3)); tr.position.y = 1.1; GTREE.add(tr); const lm = new THREE.MeshStandardMaterial({ color: 0x3d6a2a, roughness: 0.85 }); H.reseed(4); for (let i = 0; i < 26; i++) { const b = new THREE.Mesh(new THREE.IcosahedronGeometry(0.45 + H.rnd() * 0.35, 1), lm); b.position.set((H.rnd() - 0.5) * 1.6, 2.4 + H.rnd() * 1.4, (H.rnd() - 0.5) * 1.6); GTREE.add(b); } GTREE.traverse((o) => { if (o.isMesh) o.castShadow = o.receiveShadow = true; }); }
GTREE.position.set(-4, 0, -3); YARD.add(GTREE);

// ---- the egg stand (l31–l32) by the road
const STAND = new THREE.Group(); { const sm = pbr("brown_planks_05", 0.6); const counter = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.95, 0.8), sm); counter.position.y = 0.475; STAND.add(counter);
  for (const x of [-1.05, 1.05]) for (const z of [-0.35, 0.35]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.3, 0.08), sm); p.position.set(x, 1.15, z); STAND.add(p); }
  const roofS = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.06, 1.3), new THREE.MeshStandardMaterial({ color: 0xc63b2e, roughness: 0.6 })); roofS.position.y = 2.32; roofS.rotation.x = 0.15; STAND.add(roofS);
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 0.75), new THREE.MeshStandardMaterial({ map: H.canvasTex(1024, 400, (g, w, h) => { g.fillStyle = "#f7f3ea"; g.fillRect(0, 0, w, h); g.strokeStyle = "#c63b2e"; g.lineWidth = 14; g.strokeRect(10, 10, w - 20, h - 20); g.fillStyle = "#c63b2e"; g.font = "900 120px Arial"; g.textAlign = "center"; g.fillText("FARM FRESH", w / 2, 160); g.fillStyle = "#2f6b2a"; g.font = "900 150px Arial"; g.fillText("EGGS", w / 2, 320); }), roughness: 0.7 })); sign.position.set(0, 1.6, 0.42); STAND.add(sign);
  const cm = new THREE.MeshStandardMaterial({ color: 0xc9c2b0, roughness: 0.95 }); for (let i = 0; i < 8; i++) { const c = new THREE.Group(); const base = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.07, 0.12), cm); c.add(base); for (let k = 0; k < 6; k++) { const e = new THREE.Mesh(EGGG, m.egg); e.scale.setScalar(0.9); e.position.set(-0.11 + (k % 6) * 0.044, 0.06, 0); c.add(e); } c.position.set(-0.8 + (i % 4) * 0.4, 0.99, -0.12 + Math.floor(i / 4) * 0.2); STAND.add(c); }
  STAND.traverse((o) => { if (o.isMesh) o.castShadow = o.receiveShadow = true; }); }
STAND.position.set(PW / 2 + 14, 0, PD / 2 + 6); STAND.rotation.y = -0.5; scene.add(STAND);
const ROAD = new THREE.Mesh(new THREE.PlaneGeometry(7, 600), pbr("dirt", 40)); ROAD.material.color.set(0xb8a88e); ROAD.material.map.repeat.set(2, 120); ROAD.material.normalMap.repeat.set(2, 120); ROAD.rotation.x = -Math.PI / 2; ROAD.position.set(PW / 2 + 20, 0.012, 0); ROAD.receiveShadow = true; scene.add(ROAD);
const TRUCK = MD.truck; scene.add(TRUCK); const HAWK = MD.hawk; scene.add(HAWK); HAWK.traverse((o) => (o.frustumCulled = false)); TRUCK.traverse((o) => (o.frustumCulled = false)); const HAY = MD.hay; HAY.position.set(-PW / 2 - 6, 0, -PD / 2 + 3); scene.add(HAY);
const FOX = MD.fox.scene; FOX.scale.setScalar(0.0085); scene.add(FOX); const foxMix = new THREE.AnimationMixer(FOX); const foxWalk = foxMix.clipAction(MD.fox.animations.find((a) => a.name === "Walk")); foxWalk.play();
FOX.traverse((o) => { if (o.isMesh) { o.castShadow = true; } });
const foxEyes = new THREE.Group(); for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.014, 10, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(0x9dff9a).multiplyScalar(3), toneMapped: false })); e.position.set(s * 0.04, 0, 0); foxEyes.add(e); } scene.add(foxEyes);
// distant tree line all round (dark silhouettes in haze, so the field has a horizon)
{ const tl = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshStandardMaterial({ color: 0x2f4a26, roughness: 1 }), 700); const m4 = new THREE.Matrix4(); H.reseed(19);
  for (let i = 0; i < 700; i++) { const a = H.rnd() * 6.283, r = 150 + H.rnd() * 60, s = 5 + H.rnd() * 7; m4.compose(V(Math.cos(a) * r, s * 0.8, Math.sin(a) * r), new THREE.Quaternion(), V(s * 0.9, s * 1.1, s * 0.9)); tl.setMatrixAt(i, m4); } scene.add(tl); }

// =====================================================================================================================
// HUD — big word on top like the reference, plus a counter
// =====================================================================================================================
const BIG = (id, top) => hudEl(id, `<div style="width:${H.W}px;text-align:center"><div id="${id}n" style="font:900 96px/0.95 D;font-stretch:108%;color:#fff;text-shadow:0 6px 26px rgba(0,0,0,.55)"></div><div id="${id}s" style="font:800 36px D;color:#ffe08a;letter-spacing:.08em;margin-top:12px;text-shadow:0 4px 16px rgba(0,0,0,.7)"></div></div>`, { left: "0px", top: `${top}px` });
BIG("big", 190);
const label = (t, a, b, n, s = "", col = "#fff") => { const k = win(t, a, b, 0.22, 0.25); if (k <= 0) return; hudShow("big", k, { transform: `scale(${lerp(1.15, 1, out(prog(t, a, a + 0.3)))})` }); H.$("bign").textContent = n; H.$("bigs").textContent = s; H.$("bign").style.color = col; H.$("bign").style.fontSize = n.length > 14 ? "70px" : n.length > 9 ? "84px" : "96px"; };

// =====================================================================================================================
// helpers
// =====================================================================================================================
const cut = (on) => { SU.roof.visible = !on; SU.wallS.visible = !on; SU.walls.children.forEach((ch) => { if (ch.userData.south) ch.visible = !on; }); };
const hideAll = () => { cut(false); CUT.visible = false; ground.visible = true; ground.material.transparent = false; ground.material.opacity = 1; ground.material.depthWrite = true; SU.apron.visible = false; SNOW.value = 0; BEAM.visible = false; XR.visible = false; HEN.material.opacity = 1; HEN.material.transparent = false; FEED.forEach((f) => (f.visible = false)); WATER.forEach((w) => (w.visible = false)); YARD.visible = false; SHED.visible = true; FLOCK.visible = HERO.visible = MID.visible = false; GRID.visible = one.visible = oneFill.visible = false; perim.rise(1); split.rise(0); split2.rise(0);
  HAWK.visible = FOX.visible = foxEyes.visible = false; EGGS.count = 0; FAKE.visible = false; BAG.visible = DISH.visible = false; TRUCK.visible = false; PS.clear(); clearWear(); SU.bulbM.emissiveIntensity = 0; SU.bulbL.intensity = 0; SU.roof.visible = true; SU.walls.visible = true; SU.roof.position.y = 0; SU.doorP.rotation.y = 0; grass.visible = true; grass.userData.uni.uH.value = 1; };
/** place the 300: foraging in an area; `use` how many */
function flock(F, t, area, n, seed = 1, o = {}) { F.visible = true; F.hens.forEach((h, i) => { h.visible = i < n; if (i >= n) return; forage(h, t, seed + i * 1.7, area, o); h.scratch = 0; h.crouch = 0; h.scale = 0.92 + 0.16 * R1(i + seed); }); }
const ground0 = (c) => { grass.follow(0, c); };
let T = 0;

// =====================================================================================================================
// SHOTS
// =====================================================================================================================
H.frame("", async (t) => {
  T = t; hideAll(); camRange(0.03, 1200); H.grade.uniforms.uVig.value = 0.3;
  const S = SHED.position, Dr = V(S.x + SU.L / 2 + 0.03, 0, S.z);     // shed origin, door
  let c = V(0, 0, 0), tod = 0;
  setWear(5, S.x - SU.L / 2 - 0.4, S.z - SU.W / 2 - 0.3, S.x + SU.L / 2 + 2.5, S.z + SU.W / 2 + 0.4, 1);   // inside + the worn patch at the door: no grass

  // ---- l1 the garden: breakfast
  if (t < at("l2")) { YARD.visible = true; c = YARD.position.clone(); tod = 0.15;
    flock(HERO, t, { cx: c.x + 0.5, cz: c.z + 0.6, w: 4, d: 3 }, 3, 3); const tp = TABLE.position.clone().add(YARD.position).add(V(0, 0.77, 0));
    move(t, 0, at("l2") + 0.2, [tp.clone().add(V(0.15, 0.25, 0.42)), tp.clone(), 34], [c.clone().add(V(-3.2, 1.7, 6.2)), c.clone().add(V(0.2, 0.4, 0)), 40], 0.4);
    H.bokeh.enabled = t < fr("l1", 0.45); H.bokeh.uniforms.focus.value = 0.5; H.bokeh.uniforms.aperture.value = 0.006; H.bokeh.uniforms.maxblur.value = 0.01;
    label(t, fr("l1", 0.6), at("l2"), "breakfast", "3 HENS"); }
  // ---- l2 300 hens: they pour out of the coop and fill the garden
  else if (t < at("l3")) { YARD.visible = true; c = YARD.position.clone(); tod = 0.15; const k = prog(t, at("l2"), end("l2"));
    const n = Math.floor(lerp(3, 300, ease(k))); flock(FLOCK, t, { cx: c.x, cz: c.z + 0.5, w: 9, d: 7 }, n, 5, { walkShare: 0.7 });
    FLOCK.hens.forEach((h, i) => { if (i < 3 || i >= n) return; const born = lerp(at("l2"), end("l2"), Math.pow(i / 300, 1 / 1.6)); const age = t - born; if (age < 1.2) { const door = COOP.position.clone().add(YARD.position).add(V(-0.4, 0, 0.7)); h.pos.lerpVectors(door, h.pos, ease(clamp(age / 1.2))); h.speed = 0.3; } });
    move(t, at("l2"), at("l3"), [c.clone().add(V(-3.2, 1.7, 6.2)), c.clone().add(V(0.2, 0.4, 0)), 40], [c.clone().add(V(-4, 9, 11)), c.clone(), 44], 0.4);
    label(t, fr("l2", 0.5), at("l3"), "300", "= A BUSINESS"); }
  // ---- l3 300 ≠ 3: the fence gives way
  else if (t < at("l4")) { YARD.visible = true; c = YARD.position.clone(); tod = 0.15; flock(FLOCK, t, { cx: c.x, cz: c.z + 0.5, w: 10.5, d: 8.5 }, 300, 5, { walkShare: 0.8 });
    const tb = fr("l3", 0.45); picket.forEach((p) => { const tt = t - tb - p.userData.seed * 0.6; if (tt <= 0) { p.rotation.x = 0; p.rotation.z = 0; p.position.copy(p.userData.base); return; }
      // a falling board: θ'' = (3g / 2L) sin θ (rod pivoting on its base), integrated in closed steps; lands flat at 90°
      let th = 0.05, w = 0; for (let s = 0; s < tt && th < Math.PI / 2; s += 0.01) { w += (3 * 9.81 / (2 * 0.95)) * Math.sin(th) * 0.01; th += w * 0.01; } th = Math.min(th, Math.PI / 2);
      const o = p.userData.out; p.position.copy(p.userData.base); p.rotation.set(0, p.rotation.y, 0); p.rotateOnWorldAxis(V(o.z, 0, -o.x).normalize(), th); });
    YARD.children.forEach((ch) => { if (ch.userData.rail) ch.visible = t < tb + 0.4; });
    move(t, at("l3"), at("l4"), [c.clone().add(V(-4, 9, 11)), c.clone(), 44], [c.clone().add(V(2, 3.5, 9)), c.clone().add(V(0, 0.3, 2)), 44], 0.4);
    label(t, fr("l3", 0.3), at("l4"), "300 ≠ 3", "", "#ff5a4a"); }
  // ---- l4 the grass: the big pasture
  else if (t < at("l5")) { c = V(0, 0, 0); flock(FLOCK, t, PA, 300, 11); const k = prog(t, at("l4"), at("l5"));
    look(V(lerp(-40, -30, k), lerp(26, 20, k), lerp(52, 44, k)), V(0, 0, lerp(-4, 0, k)), 44); label(t, at("l4") + 0.1, at("l5"), "the grass", ""); }
  // ---- l5 108 ft² per hen: one hen in her square, then the grid
  else if (t < at("l6")) { c = V(CELL / 2, 0, CELL / 2); flock(MID, t, { cx: CELL / 2, cz: CELL / 2, w: CELL * 0.6, d: CELL * 0.6 }, 1, 21); one.visible = oneFill.visible = true;
    flock(FLOCK, t, PA, 300, 11); FLOCK.hens.forEach((h, i) => { if (Math.abs(h.pos.x - CELL / 2) < CELL && Math.abs(h.pos.z - CELL / 2) < CELL) h.visible = false; });
    const k = ease(prog(t, at("l5"), at("l6"))); look(V(CELL / 2 + 0.01, lerp(5.5, 9, k), CELL / 2 + lerp(3.5, 4, k)), V(CELL / 2, 0, CELL / 2), 44);
    GRID.visible = t > fr("l5", 0.7); gridMat.opacity = 0.85 * prog(t, fr("l5", 0.7), fr("l5", 0.85));
    label(t, fr("l5", 0.55), at("l6"), "108 ft²", "PER HEN  (10 m²)"); }
  // ---- l6 ¾ acre: rise to see all 300 cells
  else if (t < at("l7")) { c = V(0, 0, 0); flock(FLOCK, t, PA, 300, 11); GRID.visible = true; gridMat.opacity = 0.85;
    const k = ease(prog(t, at("l6"), at("l7") - 0.3)); look(V(lerp(CELL / 2, 0, k), lerp(9, 95, k), lerp(CELL / 2 + 4, 20, k)), V(lerp(CELL / 2, 0, k), 0, lerp(CELL / 2, 0, k)), 44);
    label(t, fr("l6", 0.45), at("l7"), "≈ ¾ acre", "300 × 108 ft² = 32,400 ft²"); }
  // ---- l7 scratch & eat down to bare dirt: close scratching with real dirt physics, then the time-lapse
  else if (t < at("l8")) { const tb = fr("l7", 0.5);
    if (t < tb) { c = V(2, 0, 6); flock(HERO, t, { cx: 2, cz: 6, w: 2.5, d: 2 }, 6, 31); const h0 = HERO.hens[0]; h0.pos.set(2, 0, 6); h0.heading = 0.4; h0.speed = 0; h0.scratch = 1; h0.peck = 0; h0.phase = t * 1.0;
      setWear(0, 1.4, 5.5, 2.6, 6.4, 0.7);
      // each rake throws a spray of clods and grit backwards and a puff of dust (deterministic bursts every 0.4 s)
      for (let r = 0; r < 12; r++) { const tr = at("l7") + r * 0.4, side = r % 2 ? 1 : -1; const foot = V(2 + side * 0.035, 0.01, 6 - 0.02); const back = V(-Math.sin(0.4), 0, -Math.cos(0.4));
        PS.burst("clod", 14, tr, 0.004, (i) => foot.clone().add(V(R1(i + r) * 0.02, 0, R1(i * 3 + r) * 0.02)), (i) => back.clone().multiplyScalar(0.9 + R1(i + r * 7) * 0.9).add(V((R1(i * 5 + r) - 0.5) * 0.6, 0.8 + R1(i * 2 + r) * 0.9, 0)));
        PS.burst("grit", 18, tr, 0.003, () => foot.clone(), (i) => back.clone().multiplyScalar(0.6 + R1(i + r * 3) * 1.2).add(V((R1(i * 7 + r) - 0.5) * 0.8, 0.6 + R1(i * 9 + r) * 1.1, 0)));
        PS.burst("dust", 3, tr + 0.05, 0.05, () => foot.clone().add(V(0, 0.03, 0)), (i) => back.clone().multiplyScalar(0.4).add(V(0, 0.25, 0)), V(0.25, 0, 0.1)); }
      look(V(2.75, 0.22, 6.65), V(2, 0.14, 6), 38); H.bokeh.enabled = true; H.bokeh.uniforms.focus.value = 1.0; H.bokeh.uniforms.aperture.value = 0.004; H.bokeh.uniforms.maxblur.value = 0.012; }
    else { c = V(0, 0, 0); flock(FLOCK, t, PA, 300, 11, { walkShare: 0.3 }); const k = prog(t, tb, at("l8")); setWear(0, -PW / 2, -PD / 2, PW / 2, PD / 2, ease(k)); look(V(-34, 30, 48), V(0, 0, 0), 42); }
    label(t, fr("l7", 0.45), at("l8"), "bare dirt", "", "#ff5a4a"); }
  // ---- l8 split + rotate: the netting rises, the flock moves on, the rested paddock grows back
  else if (t < at("l9")) { c = V(0, 0, 0); const k1 = ease(prog(t, at("l8"), fr("l8", 0.3))), k2 = ease(prog(t, fr("l8", 0.3), fr("l8", 0.65))), k3 = ease(prog(t, fr("l8", 0.6), at("l9")));
    split.rise(k1); split2.rise(k1);
    // paddock A (−x,−z) is the worked one; the flock walks to B; A rests and regrows (wear 1 → 0)
    setWear(0, -PW / 2, -PD / 2, PW / 2, PD / 2, 1 - k1 * 0); setWear(0, ...PADS[0], 1 - k3); setWear(1, ...PADS[1], 0.15 * k3); setWear(2, ...PADS[2], 0.75); setWear(3, ...PADS[3], 0.55);
    const A = { cx: -PW / 4, cz: -PD / 4, w: PW / 2 - 2, d: PD / 2 - 2 }, B = { cx: PW / 4, cz: -PD / 4, w: PW / 2 - 2, d: PD / 2 - 2 };
    flock(FLOCK, t, A, 300, 11); const mv = FLOCK.hens.map((h) => h.pos.clone()); flock(FLOCK, t, B, 300, 11); FLOCK.hens.forEach((h, i) => { const kk = clamp((k2 - R1(i) * 0.3) / 0.7); h.pos.lerpVectors(mv[i], h.pos, ease(kk)); if (kk > 0 && kk < 1) { h.speed = 0.25; h.heading = Math.PI / 2; } });
    look(V(-30, 44, 40), V(0, 0, -4), 42);
    if (t < fr("l8", 0.55)) label(t, at("l8") + 0.3, fr("l8", 0.55), "rotate", "4 SECTIONS"); else label(t, fr("l8", 0.55), at("l9"), "rest & regrow", "", "#7dff8a"); }
  // ---- l9 that's the pasture
  else if (t < at("l10")) { c = V(0, 0, 0); split.rise(1); split2.rise(1); setWear(0, ...PADS[0], 0); setWear(1, ...PADS[1], 0.25); setWear(2, ...PADS[2], 0.6); setWear(3, ...PADS[3], 0.4);
    flock(FLOCK, t, { cx: PW / 4, cz: -PD / 4, w: PW / 2 - 2, d: PD / 2 - 2 }, 300, 11); const k = prog(t, at("l9"), at("l10"));
    look(V(lerp(-30, -50, k), lerp(44, 60, k), lerp(40, 60, k)), V(0, 0, -4), 42); label(t, at("l9") + 0.1, at("l10"), "the pasture", "", "#7dff8a"); }
  // ---- l10 no walls: the hawk overhead, then night: a fox at the fence
  else if (t < at("l11")) { const tn = fr("l10", 0.5); split.rise(1); split2.rise(1); setWear(1, ...PADS[1], 0.3);
    if (t < tn) { c = V(PW / 4, 0, -PD / 4); flock(FLOCK, t, { cx: PW / 4, cz: -PD / 4, w: 18, d: 22 }, 300, 11); HAWK.visible = true; const a = (t - at("l10")) * 0.5;
      const dive = smooth(prog(t, fr("l10", 0.3), tn)); HAWK.position.set(c.x + Math.cos(a) * lerp(9, 3, dive), lerp(11, 2.5, dive), c.z + 3 + Math.sin(a) * lerp(9, 3, dive)); HAWK.rotation.set(0, -a + Math.PI, lerp(0.3, 0, dive));
      // hens freeze and run for cover when the shadow passes (anti-predator: the alarm call, then a dash)
      if (dive > 0.2) FLOCK.hens.forEach((h, i) => { if (!h.visible) return; const d = h.pos.clone().sub(HAWK.position).setY(0); h.heading = Math.atan2(d.x, d.z); h.speed = 0.8; h.pos.addScaledVector(d.normalize(), (dive - 0.2) * 3 * (0.6 + R1(i) * 0.4)); h.phase = t * 4 + i; });
      look(c.clone().add(V(-2, 0.35, 9)), c.clone().add(V(0, 0.3, 0)).lerp(HAWK.position, 0.82), 58); label(t, fr("l10", 0.22), tn, "hawks", "FROM ABOVE"); tod = 0.1; }
    else { c = V(-PW / 2, 0, PD / 4); tod = 2; flock(FLOCK, t, { cx: -PW / 4, cz: PD / 4, w: 20, d: 20 }, 120, 11, { walkShare: 0.05 }); FLOCK.hens.forEach((h) => { h.crouch = 0.6; h.speed = 0; h.peck = 0; });
      FOX.visible = foxEyes.visible = true; const k = prog(t, tn, at("l11")); FOX.position.set(-PW / 2 - 6 + k * 4, 0, PD / 4 + 2); FOX.rotation.y = Math.PI / 2; foxMix.setTime((t - tn) * 1.0);
      foxEyes.position.copy(FOX.position).add(V(0.55, 0.42, 0)); foxEyes.rotation.y = Math.PI / 2;
      look(V(-PW / 2 + 2.2, 0.55, PD / 4 + 5.2), V(-PW / 2 - 2.5, 0.35, PD / 4 + 2), 38); label(t, tn + 0.2, at("l11"), "at night", "RACCOONS & FOXES", "#ff5a4a"); } }
  // ---- l11 the shed: it rises; hardware cloth; double latch; the buried apron stops the fox digging
  else if (t < at("l12")) { tod = 1.45; const ta = fr("l11", 0.2), tbb = fr("l11", 0.45), tc = fr("l11", 0.65); c = S.clone();
    const rise = back(clamp(prog(t, at("l11"), ta))); SU.walls.scale.y = Math.max(0.01, rise); SU.roof.position.y = (1 - clamp(prog(t, at("l11"), ta))) * 4;
    SU.wins.forEach((w) => (w.userData.cloth.visible = t > ta + 0.3)); SU.bolt.position.z = t > tbb + 0.3 ? 1.02 : 0.9; SU.hook.rotation.z = t > tbb + 0.6 ? 0 : 1;
    if (t < ta + 0.3) look(c.clone().add(V(14, 6, 12)), c.clone().add(V(0, 1.4, 0)), 44);
    else if (t < tbb) look(c.clone().add(V(-SU.L / 4 + 0.4, 1.7, SU.W / 2 + 1.6)), c.clone().add(V(-SU.L / 4, 1.6, SU.W / 2)), 40);
    else if (t < tc) look(Dr.clone().add(V(1.1, 1.25, 0.9)), Dr.clone().add(V(0, 0.95, 0.35)), 38);
    else { // cutaway: the ground slice next to the wall; the fox digs; dirt flies; the mesh stops it
      SU.apron.visible = true; ground.material.transparent = true; ground.material.opacity = 0.38; ground.material.depthWrite = false; grass.visible = false; grass.visible = false; tod = 0.35;
      FOX.visible = true; FOX.position.set(S.x - 2.6, 0, S.z + SU.W / 2 + 1.25); FOX.rotation.y = Math.PI; foxMix.setTime(0.3 + Math.sin(t * 9) * 0.05);
      for (let r = 0; r < 10; r++) PS.burst("clod", 10, tc + r * 0.25, 0.01, () => V(S.x - 2.6, 0.05, S.z + SU.W / 2 + 0.7), (i) => V((R1(i + r) - 0.5) * 0.8, 1.2 + R1(i * 3 + r) * 0.8, 0.8 + R1(i * 2 + r) * 0.8));
      look(V(S.x - 1.6, 0.9, S.z + SU.W / 2 + 2.2), V(S.x - 2.6, -0.2, S.z + SU.W / 2 + 0.2), 46); }
    if (t > ta && t < tbb) label(t, ta, tbb, "hardware cloth", "½-INCH STEEL MESH"); else if (t > tbb && t < tc) label(t, tbb, tc, "double latch", ""); else if (t > tc) label(t, tc, at("l12"), "buried 1 ft", "NOTHING DIGS IN"); else label(t, at("l11"), ta, "a shed", ""); }
  // ---- l12 that's the shed
  else if (t < at("l13")) { tod = 1.55; c = S.clone(); const k = prog(t, at("l12"), at("l13")); look(c.clone().add(V(lerp(16, 20, k), lerp(5, 7, k), lerp(13, 16, k))), c.clone().add(V(0, 1.4, 0)), 42); label(t, at("l12") + 0.1, at("l13"), "the shed", ""); SU.bulbM.emissiveIntensity = 0.6; }
  // ---- l13 inside: only sleep and lay (outside all day); 2 ft² per hen; 16 × 30 ft
  else if (t < at("l14")) { tod = 0.2; c = S.clone(); cut(t > fr("l13", 0.2)); const k = prog(t, at("l13"), at("l14"));
    const inside = { cx: S.x, cz: S.z, w: SU.L - 1.5, d: SU.W - 1.2 }; flock(MID, t, inside, 30, 41, { walkShare: 0.4 });
    flock(FLOCK, t, { cx: S.x + 12, cz: S.z + 12, w: 22, d: 16 }, 200, 51);
    look(c.clone().add(V(lerp(10, 2, k), lerp(9, 13, k), lerp(10, 6, k))), c.clone(), 44);
    if (t < fr("l13", 0.4)) label(t, at("l13"), fr("l13", 0.4), "outside all day", ""); else if (t < fr("l13", 0.7)) label(t, fr("l13", 0.4), fr("l13", 0.7), "2 ft² per hen", "INSIDE"); else label(t, fr("l13", 0.7), at("l14"), "16 × 30 ft", "= 480 ft² FOR 240+ HENS ON THE FLOOR AT ONCE"); }
  // ---- l14 roosts (8 in of bar per hen), higher than the nests — or they sleep in the nests
  else if (t < at("l15")) { tod = 1.3; c = S.clone(); cut(true); SU.bulbM.emissiveIntensity = 0.5; SU.bulbL.intensity = 1.5;
    MID.visible = true; MID.hens.forEach((h, i) => { h.visible = i < 40; if (i >= 40) return; const bar = i % 5, x = -3 + Math.floor(i / 5) * (8 * IN * 1.8) + (R1(i) - 0.5) * 0.12; const jump = clamp((t - at("l14") - i * 0.05) / 0.5);
      const top = ROOST.localToWorld(V(x + 1.2, 0.75 + bar * 0.32 + 0.02, -bar * 0.36)); const floor = top.clone().setY(0).add(V(0, 0, 0.6)); h.pos.lerpVectors(floor, top, ease(jump)); h.pos.y += Math.sin(jump * Math.PI) * 0.35; h.heading = Math.PI / 2 + (R1(i + 3) - 0.5) * 0.7 + (R1(i + 7) < 0.2 ? Math.PI : 0); h.scale = 0.9 + R1(i + 11) * 0.18; h.speed = 0; h.crouch = jump >= 1 ? 0.5 : 0; h.peck = 0; h.phase = 0; });
    const k = prog(t, at("l14"), at("l15")); const rp = ROOST.getWorldPosition(V(0, 0, 0)); look(rp.clone().add(V(lerp(1.2, 0.4, k), 1.9, 3.4)), rp.clone().add(V(0, 1.15, -0.7)), 44);
    if (t < fr("l14", 0.35)) label(t, at("l14") + 0.2, fr("l14", 0.35), "roosts", "HENS SLEEP UP HIGH"); else if (t < fr("l14", 0.6)) label(t, fr("l14", 0.35), fr("l14", 0.6), "8 in per hen", "300 × 8 in = 200 ft OF BAR"); else label(t, fr("l14", 0.6), at("l15"), "higher than nests", "OR THEY SLEEP IN THEM… AND MAKE A MESS", "#ffe08a"); }
  // ---- l15 that's the roost
  else if (t < at("l16")) { tod = 1.5; c = S.clone(); cut(true); SU.bulbM.emissiveIntensity = 0.5; SU.bulbL.intensity = 1.5; { const rp = ROOST.getWorldPosition(V(0, 0, 0)); look(rp.clone().add(V(1.4, 2.6, 4.6)), rp.clone().add(V(0.6, 1.0, -0.5)), 46); } MID.visible = true; MID.hens.forEach((h, i) => { h.visible = i < 40; if (i >= 40) return; const bar = i % 5, x = -3 + Math.floor(i / 5) * (8 * IN * 1.8) + R1(i) * 0.05; h.pos.copy(ROOST.localToWorld(V(x + 1.2, 0.75 + bar * 0.32 + 0.02, -bar * 0.36))); h.heading = Math.PI / 2; h.crouch = 0.5; h.speed = 0; h.peck = 0; });
    label(t, at("l15") + 0.1, at("l16"), "the roost", ""); }
  // ---- l16 nests: 50 boxes, dark & quiet — or she lays in the grass
  else if (t < at("l17")) { tod = 0.2; c = S.clone(); cut(true); const tg = fr("l16", 0.6);
    if (t < tg) { const nb = NESTS.localToWorld(V(0, 1.1, 0)); look(nb.clone().add(V(0.3, 0.4, 2.6)), nb, 46); label(t, fr("l16", 0.1), fr("l16", 0.35), "50 nests", "1 PER 6 HENS"); if (t > fr("l16", 0.35)) label(t, fr("l16", 0.35), tg, "dark & quiet", ""); }
    else { c = V(-PW / 2 + 4, 0, 10); grass.userData.uni.uH.value = 2.6; flock(HERO, t, { cx: c.x, cz: c.z, w: 0.3, d: 0.3 }, 1, 61); const h = HERO.hens[0]; h.pos.copy(c); h.crouch = 0.6; h.speed = 0; h.heading = 0.8;
      EGGS.count = 3; const m4 = new THREE.Matrix4(); for (let i = 0; i < 3; i++) { m4.compose(c.clone().add(V(-0.05 + i * 0.05, 0.022, -0.12)), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, i, Math.PI / 2)), V(1, 1, 1)); EGGS.setMatrixAt(i, m4); } EGGS.instanceMatrix.needsUpdate = true;
      look(c.clone().add(V(0.9, 0.35, 0.9)), c.clone().add(V(0, 0.15, 0)), 40); label(t, tg, at("l17"), "eggs in the grass", "", "#ff5a4a"); } }
  // ---- l17 hunting for eggs like it's Easter; a fake egg shows them where to lay
  else if (t < at("l18")) { tod = 0.2; const tf = fr("l17", 0.45);
    if (t < tf) { c = V(-PW / 2 + 4, 0, 10); grass.userData.uni.uH.value = 2.6; EGGS.count = 9; const m4 = new THREE.Matrix4(); for (let i = 0; i < 9; i++) { m4.compose(c.clone().add(V((R1(i) - 0.5) * 6, 0.022, (R1(i + 9) - 0.5) * 6)), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, i, Math.PI / 2)), V(1, 1, 1)); EGGS.setMatrixAt(i, m4); } EGGS.instanceMatrix.needsUpdate = true;
      const k = prog(t, at("l17"), tf); look(c.clone().add(V(lerp(-4, 4, k), 1.4, 4.5)), c.clone(), 44); label(t, at("l17") + 0.2, tf, "like Easter", ""); }
    else { c = S.clone(); cut(true); const cell = NESTS.userData.cells[22]; const p = NESTS.localToWorld(V(cell.x, cell.y + 0.04, 0)); FAKE.visible = true; FAKE.position.copy(p).add(V(0.04, 0.02, 0)); FAKE.rotation.set(0, 0, Math.PI / 2);
      flock(HERO, t, { cx: p.x, cz: p.z, w: 0.1, d: 0.1 }, 1, 71); const h = HERO.hens[0]; h.pos.copy(p).add(V(-0.05, -0.02, 0)); h.heading = 0; h.crouch = 0.55; h.speed = 0; h.scale = 0.8;
      look(p.clone().add(V(0.12, 0.06, 0.62)), p.clone().add(V(0, 0.04, 0)), 38); label(t, tf + 0.1, at("l18"), "a fake egg", "SHOWS HER WHERE TO LAY"); } }
  // ---- l18 that's the nest
  else if (t < at("l19")) { tod = 0.2; c = S.clone(); cut(true); const nb = NESTS.localToWorld(V(0, 1.1, 0)); look(nb.clone().add(V(0.6, 0.7, 3.4)), nb, 46); label(t, at("l18") + 0.1, at("l19"), "the nest", ""); }
  // ---- l19 the light: winter — not the cold, the short days
  else if (t < at("l20")) { c = S.clone().add(V(8, 0, 8)); tod = lerp(0.3, 1.1, (Math.sin((t - at("l19")) * 3) + 1) / 2); SNOW.value = 0.9; grass.visible = false;
    flock(FLOCK, t, { cx: S.x + 8, cz: S.z + 10, w: 14, d: 10 }, 120, 81);
    look(c.clone().add(V(-6, 4, 14)), c.clone().add(V(0, 1, 0)), 46);
    if (t < fr("l19", 0.35)) label(t, at("l19") + 0.1, fr("l19", 0.35), "winter", "NO EGGS", "#9fd0ff"); else if (t < fr("l19", 0.7)) label(t, fr("l19", 0.35), fr("l19", 0.7), "not the cold", ""); else label(t, fr("l19", 0.7), at("l20"), "short days", "", "#ff5a4a"); }
  // ---- l20 14 h of light; she senses it through her skull
  else if (t < at("l21")) { c = V(-6, 0, 10); tod = 0.25; flock(HERO, t, { cx: c.x, cz: c.z, w: 0.1, d: 0.1 }, 1, 91); const h = HERO.hens[0]; h.pos.copy(c); h.heading = -0.4; h.speed = 0; h.peck = 0; h.turn = 0.2;
    const head = c.clone().add(V(0.0, 0.36, 0.09)); look(head.clone().add(V(-0.35, 0.05, 0.42)), head, 34);
    if (t > fr("l20", 0.45)) { BEAM.visible = true; BEAM.position.copy(c).add(V(0, 0.335, 0.095).applyAxisAngle(V(0, 1, 0), h.heading)); BEAM.userData.glow.scale.setScalar(1 + 0.5 * Math.sin(t * 8)); BEAM.children[0].material.opacity = 0.08 * prog(t, fr("l20", 0.45), fr("l20", 0.6)); HEN.material.transparent = true; HEN.material.opacity = lerp(1, 0.55, prog(t, fr("l20", 0.45), fr("l20", 0.6))); }
    if (t < fr("l20", 0.4)) label(t, at("l20") + 0.1, fr("l20", 0.4), "14 h of light", ""); else if (t < fr("l20", 0.65)) label(t, fr("l20", 0.4), fr("l20", 0.65), "not her eyes", ""); else label(t, fr("l20", 0.65), at("l21"), "through her skull", "TO LIGHT SENSORS DEEP IN HER BRAIN"); }
  // ---- l21 a dim bulb on a timer, in the morning — that's the light
  else if (t < at("l22")) { c = S.clone(); tod = 1.6; cut(true); const on = t > fr("l21", 0.3); SU.bulbM.emissiveIntensity = on ? 2.5 : 0; SU.bulbL.intensity = on ? 3 : 0;
    flock(MID, t, { cx: S.x, cz: S.z, w: SU.L - 2, d: SU.W - 2 }, 30, 101, { walkShare: 0.2 }); TIMER.position.copy(S).add(V(SU.L / 2 - 0.09, 1.3, -SU.W / 2 + 1.1)); TIMER.rotation.y = -Math.PI / 2; TIMER.userData.dial.rotation.y = (t - at("l21")) * 0.8;
    if (t < fr("l21", 0.35)) { SU.bulbL.intensity = 2.2; SU.bulbM.emissiveIntensity = 1.5; look(TIMER.position.clone().add(V(-0.42, 0.04, 0.05)), TIMER.position, 34); } else look(c.clone().add(V(4, 4.5, 5)), c.clone().add(V(0, 1, 0)), 46);
    if (t < fr("l21", 0.6)) label(t, at("l21") + 0.1, fr("l21", 0.6), "dim bulb", "ON A TIMER, 4 AM"); else label(t, fr("l21", 0.6), at("l22"), "the light", ""); }
  if (t > at("l22")) { FEED.forEach((f) => (f.visible = true)); WATER.forEach((w) => (w.visible = true)); }
  // ---- l22 food: 12 feeders, 5 waterers; the pecking order
  if (t < at("l22")) {} else if (t < at("l23")) { c = S.clone(); tod = 0.2; cut(true); const k = prog(t, at("l22"), fr("l22", 0.4));
    FEED.forEach((f, i) => { const kk = clamp((k * 12 - i) / 1.5); f.scale.setScalar(Math.max(0.001, back(kk))); }); WATER.forEach((w, i) => { const kk = clamp((k * 5 - i) / 1.2); w.scale.setScalar(Math.max(0.001, back(kk))); });
    flock(MID, t, { cx: S.x, cz: S.z, w: SU.L - 2, d: SU.W - 2 }, 40, 111);
    if (t < fr("l22", 0.55)) { look(c.clone().add(V(2, 7, 6)), c.clone(), 46); label(t, at("l22") + 0.2, fr("l22", 0.55), "12 feeders", "5 WATERERS"); }
    else { const f0 = FEED[2].getWorldPosition(V(0, 0, 0)); flock(HERO, t, { cx: f0.x, cz: f0.z, w: 0.6, d: 0.6 }, 3, 121); const boss = HERO.hens[0], low = HERO.hens[1]; boss.pos.copy(f0).add(V(-0.3, 0, 0.1)); boss.heading = Math.PI / 2; const ch = prog(t, fr("l22", 0.6), fr("l22", 0.85));
      low.pos.copy(f0).add(V(0.25 + ch * 1.4, 0, -0.15 + ch * 0.2)); low.heading = Math.PI / 2; low.speed = ch > 0 && ch < 1 ? 0.6 : 0; boss.peck = ch > 0 && ch < 0.3 ? 1 : 0; boss.pos.x += ch * 0.3;
      look(f0.clone().add(V(-0.4, 0.55, 1.6)), f0.clone().add(V(0.2, 0.2, 0)), 42); label(t, fr("l22", 0.55), at("l23"), "pecking order", "THE BOSSY ONES GUARD THE FOOD", "#ffe08a"); } }
  // ---- l23 layer feed at 18 weeks (pellets pour — granular physics); oyster shell in its own dish
  else if (t < at("l24")) { c = S.clone(); tod = 0.2; cut(true); const f0 = FEED[4].getWorldPosition(V(0, 0, 0)); BAG.visible = DISH.visible = true;
    const tilt = ease(prog(t, at("l23") + 0.3, at("l23") + 1.2)); BAG.position.copy(f0).add(V(0.35, 0.55, 0)); BAG.rotation.set(0, 0, tilt * 2.1);
    const mouth = f0.clone().add(V(0.05, 0.62, 0)); PS.burst("pellet", 260, at("l23") + 1.0, 0.008, (i) => mouth.clone().add(V((R1(i) - 0.5) * 0.06, 0, (R1(i + 3) - 0.5) * 0.08)), (i) => V(-0.3 - R1(i * 2) * 0.2, -0.2, (R1(i * 5) - 0.5) * 0.15));
    DISH.position.copy(f0).add(V(-0.6, 0, 0.5));
    flock(HERO, t, { cx: f0.x, cz: f0.z, w: 1, d: 1 }, 2, 131); HERO.hens[0].pos.copy(f0).add(V(-0.35, 0, -0.25)); HERO.hens[1].pos.copy(DISH.position).add(V(-0.25, 0, 0)); HERO.hens[1].heading = Math.PI / 2; HERO.hens[1].peck = Math.pow(Math.max(0, Math.sin(t * 7)), 4);
    look(f0.clone().add(V(-0.3, 0.9, 1.9)), f0.clone().add(V(-0.2, 0.3, 0.1)), 42);
    if (t < fr("l23", 0.55)) label(t, at("l23") + 0.2, fr("l23", 0.55), "layer feed", "AFTER 18 WEEKS"); else label(t, fr("l23", 0.55), at("l24"), "oyster shell", "IN ITS OWN DISH"); }
  // ---- l24 calcium: each shell takes ~2 g; short of it, she draws on her own bones
  else if (t < at("l25")) { c = V(-6, 0, 10); tod = 0.2; flock(HERO, t, { cx: c.x, cz: c.z, w: 0.1, d: 0.1 }, 1, 141); const h = HERO.hens[0]; h.pos.copy(c); h.heading = Math.PI / 2; h.speed = 0;
    look(c.clone().add(V(0.95, 0.32, 0.1)), c.clone().add(V(0, 0.2, 0)), 36);
    const xr = prog(t, at("l24") + 0.4, at("l24") + 1.0); if (xr > 0) { HEN.material.transparent = true; HEN.material.opacity = lerp(1, 0.28, xr); XR.visible = true; XR.position.copy(c); XR.rotation.y = h.heading;
      const P = XR.userData.pts, m4 = new THREE.Matrix4(); for (let i = 0; i < 80; i++) { const u = ((t * 0.6 + i / 80) % 1), s2 = i % 2 ? 1 : -1; const from = V(s2 * 0.035, 0.08 + R1(i) * 0.06, 0), to = V(0, 0.2, -0.06); const p = from.lerp(to, u); p.x += Math.sin(u * 9 + i) * 0.006; m4.makeTranslation(p.x, p.y, p.z); P.setMatrixAt(i, m4); } P.instanceMatrix.needsUpdate = true; P.visible = t > fr("l24", 0.5); }
    if (t < fr("l24", 0.5)) label(t, at("l24") + 0.1, fr("l24", 0.5), "calcium", "≈ 2 g IN EVERY SHELL"); else label(t, fr("l24", 0.5), at("l25"), "from her bones", "", "#ff5a4a"); }
  // ---- l25 that's the feed
  else if (t < at("l26")) { c = S.clone(); tod = 0.2; cut(true); flock(MID, t, { cx: S.x, cz: S.z, w: SU.L - 2, d: SU.W - 2 }, 45, 151); look(c.clone().add(V(3, 6.5, 7)), c.clone(), 46); label(t, at("l25") + 0.1, at("l26"), "the feed", ""); }
  // ---- l26 the dust bath: a real dust plume (high drag, slow settling); mites dry out
  else if (t < at("l27")) { tod = 0.3; const b = BATH.position.clone(); c = b.clone(); flock(HERO, t, { cx: b.x, cz: b.z, w: 0.6, d: 0.6 }, 2, 161);
    const h = HERO.hens[0]; h.pos.copy(b).add(V(0, 0.16, 0)); h.crouch = 0.85; h.speed = 0; h.heading = 0.6 + Math.sin(t * 1.3) * 0.4; h.scratch = 0.6; h.phase = t * 1.8; HERO.hens[1].pos.copy(b).add(V(0.4, 0.16, -0.3)); HERO.hens[1].crouch = 0.8; HERO.hens[1].scratch = 0.5;
    for (let r = 0; r < 14; r++) { const tr = at("l26") + r * 0.35; PS.burst("dust", 8, tr, 0.03, (i) => b.clone().add(V((R1(i + r) - 0.5) * 0.3, 0.25, (R1(i * 3 + r) - 0.5) * 0.3)), (i) => V((R1(i * 5 + r) - 0.5) * 0.9, 0.5 + R1(i * 7 + r) * 0.8, (R1(i * 9 + r) - 0.5) * 0.9), V(0.25, 0, 0.05));
      PS.burst("grit", 16, tr, 0.004, () => b.clone().add(V(0, 0.2, 0)), (i) => V((R1(i + r * 3) - 0.5) * 1.6, 0.8 + R1(i * 2 + r) * 1.0, (R1(i * 4 + r) - 0.5) * 1.6)); }
    look(b.clone().add(V(-1.3, 0.75, 1.9)), b.clone().add(V(0, 0.3, 0)), 40);
    if (t < fr("l26", 0.3)) label(t, at("l26") + 0.1, fr("l26", 0.3), "dry dirt", ""); else if (t < fr("l26", 0.7)) label(t, fr("l26", 0.3), fr("l26", 0.7), "dust bath", ""); else label(t, fr("l26", 0.7), at("l27"), "mites: dried out", "", "#ff5a4a"); }
  // ---- l27 shampoo
  else if (t < at("l28")) { tod = 0.3; const b = BATH.position.clone(); c = b.clone(); flock(HERO, t, { cx: b.x, cz: b.z, w: 0.6, d: 0.6 }, 1, 171); const h = HERO.hens[0]; h.pos.copy(b).add(V(0.2, 0.16, 0.6)); h.crouch = 0; h.speed = 0.3; h.heading = 0.4;
    PS.burst("dust", 20, at("l27") - 0.3, 0.05, (i) => b.clone().add(V(0.2, 0.3, 0.5)), (i) => V((R1(i) - 0.5) * 0.5, 0.4, (R1(i * 2) - 0.5) * 0.5), V(0.2, 0, 0));
    look(b.clone().add(V(-1.4, 0.8, 2.4)), b.clone().add(V(0.1, 0.35, 0.3)), 40); label(t, at("l27") + 0.1, at("l28"), "their shampoo", ""); }
  // ---- l28 every evening: they walk in on their own
  else if (t < at("l29")) { tod = lerp(0.8, 1.15, prog(t, at("l28"), at("l29"))); c = Dr.clone(); const k = prog(t, fr("l28", 0.4), at("l29") + 4);
    FLOCK.visible = true; FLOCK.hens.forEach((h, i) => { h.visible = true; forage(h, t, 11 + i * 1.7, { cx: S.x + 14, cz: S.z + 12, w: 20, d: 14 }); const start = h.pos.clone(); const kk = clamp((k * 1.6 - R1(i) * 0.7)); const path = start.clone().lerp(Dr.clone().add(V(0.6, 0, 0.5)), ease(kk)); h.pos.copy(path); if (kk > 0 && kk < 1) { const d = Dr.clone().sub(start); h.heading = Math.atan2(d.x, d.z); h.speed = 0.3; h.peck = 0; } if (kk >= 1) h.visible = false; });
    SU.doorP.rotation.y = -1.6; look(Dr.clone().add(V(9, 2.2, 7)), Dr.clone().add(V(1, 0.5, 0)), 44);
    if (t < fr("l28", 0.45)) label(t, at("l28") + 0.1, fr("l28", 0.45), "every evening", ""); else if (t < fr("l28", 0.75)) label(t, fr("l28", 0.45), fr("l28", 0.75), "bad night vision", ""); else label(t, fr("l28", 0.75), at("l29"), "they walk in", "ON THEIR OWN"); }
  // ---- l29 dark: shut the door, count heads — the routine
  else if (t < at("l30")) { tod = 1.9; c = Dr.clone(); const sh = ease(prog(t, fr("l29", 0.35), fr("l29", 0.5))); SU.doorP.rotation.y = lerp(-1.6, 0, sh); SU.bolt.position.z = sh >= 1 ? 1.02 : 0.9;
    flock(FLOCK, t, { cx: Dr.x + 2, cz: Dr.z + 2, w: 2, d: 2 }, t < fr("l29", 0.3) ? 3 : 0, 191); FLOCK.hens.forEach((h) => { const d = Dr.clone().sub(h.pos); h.heading = Math.atan2(d.x, d.z); h.speed = 0.3; h.pos.lerp(Dr, prog(t, at("l29"), fr("l29", 0.3))); });
    SU.bulbM.emissiveIntensity = 0.4; look(Dr.clone().add(V(3.6, 1.4, -2.4)), Dr.clone().add(V(0, 1, 0.3)), 42);
    const n = Math.floor(lerp(0, 300, ease(prog(t, fr("l29", 0.55), fr("l29", 0.8))))); if (t < fr("l29", 0.82)) label(t, fr("l29", 0.5), fr("l29", 0.82), `${n} / 300`, "COUNT HEADS"); else label(t, fr("l29", 0.82), at("l30"), "the routine", "", "#7dff8a"); }
  // ---- l30 recap: the whole farm from above, each part named in turn
  else if (t < at("l31")) { c = V(0, 0, -10); split.rise(1); split2.rise(1); setWear(1, ...PADS[1], 0.3); setWear(2, ...PADS[2], 0.6);
    flock(FLOCK, t, { cx: PW / 4, cz: -PD / 4, w: PW / 2 - 2, d: PD / 2 - 2 }, 300, 11); const k = prog(t, at("l30"), at("l31")); look(V(lerp(-40, -26, k), lerp(52, 40, k), lerp(40, 30, k)), V(0, 0, lerp(-6, -14, k)), 44);
    const items = ["108 ft² of grass", "a shed", "roosts", "nests", "light", "food", "a dust bath"]; const i = Math.min(items.length - 1, Math.floor(k * items.length)); label(t, at("l30") + i * (at("l31") - at("l30")) / items.length, at("l30") + (i + 1) * (at("l31") - at("l30")) / items.length, items[i], ""); }
  // ---- l31 not a gold mine — a side hustle with feathers
  else if (t < at("l32")) { c = STAND.position.clone(); tod = 0.3; flock(MID, t, { cx: c.x - 6, cz: c.z - 8, w: 8, d: 5 }, 12, 201); look(c.clone().add(V(-2.6, 1.7, 4.2)), c.clone().add(V(0, 1.2, 0)), 40);
    if (t < fr("l31", 0.4)) label(t, at("l31") + 0.1, fr("l31", 0.4), "not a gold mine", "", "#ff5a4a"); else label(t, fr("l31", 0.4), at("l32"), "a side hustle", "WITH FEATHERS"); }
  // ---- l32 the real business: who you sell the eggs to
  else { c = STAND.position.clone(); tod = 0.45; TRUCK.visible = true; const k = prog(t, at("l32"), at("end")); TRUCK.position.set(PW / 2 + 20 - 1.6, 0, lerp(PD / 2 - 14, PD / 2 + 40, k)); TRUCK.rotation.y = 0;
    flock(MID, t, { cx: c.x - 6, cz: c.z - 8, w: 8, d: 5 }, 12, 201); look(V(PW / 2 + 17.5, 1.5, PD / 2 + 14), V(PW / 2 + 19.5, 0.9, PD / 2 - 6), 44);
    if (t < fr("l32", 0.45)) label(t, at("l32") + 0.1, fr("l32", 0.45), "not the chickens", ""); else label(t, fr("l32", 0.45), at("end"), "who buys the eggs?", "", "#ffe08a"); }

  setTime(sky, tod, c, 26);
  FLOCK.update(); HERO.update(); MID.update(); grass.follow(t, H.cam.position.clone().lerp(c, 0.6)); PS.update(t, H.cam);
});
await H.ready();
