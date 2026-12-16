// NAPIER DELTIC (British Rail Class 55) — Engine Lab look, the same structure as our V12 / Hellcat / Mustang films, everything
// from THIS engine and our own research (owner 2026-12-16): the 18-cylinder, 36-piston Deltic at full power → ONE liner, its
// two opposed pistons in slow motion (exhaust ports uncover first, the blower's air sweeps the liner end to end, the ports close,
// the air is squeezed between the two crowns, diesel is sprayed in, it lights by itself, both pistons are driven apart) → the
// other 17 added in the firing order (the triangle of three crankshafts forms; the bottom one turns the other way) → it starts
// (black smoke), races, settles to its rattling idle → the driver opens the controller step by step: 1,500 rpm, the train
// moves off. Picture and sound share ONE clock (napier_sound.py → sync.json): θ(t) is the true crank angle at every speed; the
// layout (pin phases, firing angles) is solved once in napier_sound.py and drawn here from the same numbers. The speed is the
// TRAIN's (diesel-electric: the engine drives a generator, not the wheels). Not affiliated with any maker.
import { THREE, H } from "./kit/hd.js";
import { buildNapier, HU } from "./napier.js";
// HALF-FLOAT GUARD (found on the Mustang film): the frame is drawn into a half-float buffer (largest value 65,504); a specular
// hot spot can pass it → Inf → the bloom turns it into NaN, kept by the motion-blur average. Cap every surface's output.
{ const k = "opaque_fragment", a = "gl_FragColor = vec4( outgoingLight, diffuseColor.a );", s0 = THREE.ShaderChunk[k], s1 = s0.split(a).join("gl_FragColor = vec4( min( outgoingLight, vec3( 1.0e4 ) ), diffuseColor.a );");
  if (s1 === s0) throw new Error("three.js opaque_fragment changed: half-float guard not applied"); THREE.ShaderChunk[k] = s1; }
const { V, clamp, ease, smooth, out, back, lerp, win, prog, look, hudEl, hudShow } = H;
const scene = H.scene;
window.FADEIN = 0; window.NOSUB = true; window.NOENDCARD = true;
const T = await (await fetch("timeline.json")).json();
const SY = await (await fetch("sync.json")).json();
const CRED = await (await fetch("cars/credits.json")).json();
const D2R = Math.PI / 180;
const atR = (arr, u, hz) => { const q = clamp(u * hz, 0, arr.length - 1), i0 = Math.floor(q), i1 = Math.min(arr.length - 1, i0 + 1); return arr[i0] + (arr[i1] - arr[i0]) * (q - i0); };
const thAt = (t) => atR(SY.phi, t, SY.FS), rpmAt = (t) => atR(SY.rpm, t, 50), loadAt = (t) => atR(SY.load, t, 50), kmhAt = (t) => atR(SY.kmh, t, 50);
const TOPR = 1600, CYC = 360;
const S0 = T.slow[0], S1 = T.slow[1], EV = SY.ev, BASE = SY.base, PE = T.ports, ORDER = T.order;
const ADDS = T.adds.map(([no, a]) => ({ no, a })), NADD = ADDS.length;
// HEAT (owner 2026-12-16: "as the engine spins faster, parts become hotter, slightly red"): builds with the revs and the load
// over a few seconds (time constant ~2.5 s), falls back slower; drives the exhaust, the liners, the blocks and the pistons' base glow
const HEAT = []; { let h = 0.75; for (let q = 0; q < SY.rpm.length; q++) { const rn = clamp((SY.rpm[q] - 450) / 1050) ** 1.3 * (0.55 + 0.45 * SY.load[Math.min(q, SY.load.length - 1)]); h += (rn - h) * (rn > h ? 0.008 : 0.005); HEAT.push(clamp(h)); } }
const LT0 = new THREE.Color(0xbfe6ff), LT1 = new THREE.Color(0xff7a4a);
const heatAt = (t) => atR(HEAT, t, 50);

// ---------------------------------------------------------------- set: the Engine Lab (graphite, polished black turntable)
const img = (src) => new Promise((r) => { const im = new Image(); im.onload = () => r(im); im.onerror = () => r(null); im.src = src; });
const [WORD, MARK] = window.THUMB ? [null, null] : await Promise.all([img("kit/logo.svg"), img("assets/mark_white.png")]);
H.floor.visible = false; H.backdrop.material.uniforms.top.value.set(0x121318); H.backdrop.material.uniforms.bot.value.set(0x030304); H.backdrop.material.uniforms.hl.value.set(0x1d1a22);
const floorTex = H.canvasTex(1024, 1024, (g, w, h) => { const r0 = g.createRadialGradient(512, 512, 0, 512, 512, 512); r0.addColorStop(0, "#2a2a31"); r0.addColorStop(0.45, "#141418"); r0.addColorStop(1, "#08080a"); g.fillStyle = r0; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 2600; i++) { const a = Math.random() * Math.PI * 2, rr = Math.random() * 512, l = 6 + Math.random() * 30; g.strokeStyle = `rgba(255,255,255,${0.012 + Math.random() * 0.02})`; g.lineWidth = 1; g.beginPath(); g.arc(512, 512, rr, a, a + l / Math.max(rr, 40)); g.stroke(); }
  for (const [rr, c] of [[150, "rgba(255,70,60,.35)"], [156, "rgba(255,255,255,.10)"], [300, "rgba(80,140,255,.22)"], [306, "rgba(255,255,255,.06)"]]) { g.strokeStyle = c; g.lineWidth = 2; g.beginPath(); g.arc(512, 512, rr, 0, Math.PI * 2); g.stroke(); }
  if (WORD) for (let k = 0; k < 4; k++) { g.save(); g.translate(512, 512); g.rotate(k * Math.PI / 2 + Math.PI / 4); g.translate(0, 228); g.globalAlpha = 0.32; const ww = 150, hh = ww * 290 / 2172; g.drawImage(WORD, -ww / 2, -hh / 2, ww, hh); g.restore(); } });
const floor = new THREE.Mesh(new THREE.CircleGeometry(2.4, 96), new THREE.MeshPhysicalMaterial({ map: floorTex, roughness: 0.22, metalness: 0.2, clearcoat: 1, clearcoatRoughness: 0.08 })); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
floor.material.userData.studio = true;
scene.fog = new THREE.FogExp2(0x060607, 0.16);
H.key.color.set(0xf2f6ff); H.key.intensity = 3.0; H.key.position.set(-2.4, 4.6, -1.4); H.key.target.position.set(0, 0.45, 0);
Object.assign(H.key.shadow.camera, { left: -1.2, right: 1.2, top: 1.2, bottom: -1.2, near: 0.5, far: 8 }); H.key.shadow.camera.updateProjectionMatrix(); H.key.shadow.bias = -0.0005; H.key.shadow.normalBias = 0.01;
H.rimA.color.set(0x4d8dff); H.rimA.intensity = 1.25; H.rimA.position.set(2.0, 6.6, 0.3); H.rimB.color.set(0xff4a3c); H.rimB.intensity = 1.1; H.rimB.position.set(0.4, 6.2, 2.0);
H.hemi.intensity = 0.42; H.envK.value = 0.55; H.bloom.strength = 0.18; H.bloom.threshold = 0.95;
const glow = new THREE.Mesh(new THREE.CircleGeometry(0.9, 48), new THREE.MeshBasicMaterial({ map: H.canvasTex(256, 256, (g) => { const r = g.createRadialGradient(128, 128, 0, 128, 128, 128); r.addColorStop(0, "rgba(255,190,140,0.14)"); r.addColorStop(1, "rgba(255,190,140,0)"); g.fillStyle = r; g.fillRect(0, 0, 256, 256); }), transparent: true, depthWrite: false }));
glow.rotation.x = -Math.PI / 2; glow.position.y = 0.002; scene.add(glow);

// ---------------------------------------------------------------- the engine, ~0.66 m long on screen
const E = buildNapier(SY.layout); const holder = new THREE.Group(); holder.add(E); scene.add(holder);
const U = E.userData, CY = U.cyls, R = U.R;
E.update(0); E.updateMatrixWorld(true);
let K2; { const b = new THREE.Box3().setFromObject(E), s = b.getSize(V(0, 0, 0)); K2 = 0.66 / Math.max(s.x, s.y * 1.25, s.z); E.scale.setScalar(K2); E.position.set(-((U.xmin + U.xmax) / 2) * K2, 0, 0); }
holder.position.y = 0.44;
const byNo = {}; for (const cy of CY) byNo[cy.name] = cy;
const FEAT = byNo[ORDER[0]];                                   // C1: the first in the firing order, at the blower end
const wpos = (o) => o.getWorldPosition(V(0, 0, 0));
const lin = (cy, y, x = 0, z = 0) => cy.frame.localToWorld(V(x, y, z));   // a point in a liner's frame (+y: toward its inlet end)
const cylC = (cy) => lin(cy, 0);
for (const cy of CY) { cy.flash.renderOrder = 10; cy.flash.material.depthTest = false; }
// brand in the world: the OrbiTransfer mark on the output gear's face (turns with it)
if (MARK) { const og = U.og; const disc = new THREE.Mesh(new THREE.CircleGeometry(0.11, 48), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture((() => { const c = document.createElement("canvas"); c.width = c.height = 256; const g = c.getContext("2d"); g.fillStyle = "#15171a"; g.beginPath(); g.arc(128, 128, 128, 0, Math.PI * 2); g.fill(); g.drawImage(MARK, 48, 48, 160, 160); return c; })()), transparent: true }));
  disc.material.map.colorSpace = THREE.SRGBColorSpace; disc.rotation.y = Math.PI / 2; disc.position.set(0.03, 0, 0); og.add(disc); }

// ---------------------------------------------------------------- slow-motion effects inside C1 (soft particles, size in metres)
const spriteTex = H.canvasTex(128, 128, (g) => { const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, "rgba(255,255,255,1)"); r.addColorStop(0.35, "rgba(255,255,255,.55)"); r.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = r; g.fillRect(0, 0, 128, 128); });
function pts(n, blend = THREE.AdditiveBlending, onTop = false) {
  const g = new THREE.BufferGeometry(); for (const [k, d] of [["position", 3], ["col", 3], ["a", 1], ["sz", 1]]) g.setAttribute(k, new THREE.Float32BufferAttribute(new Float32Array(n * d), d));
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: !onTop, blending: blend, uniforms: { map: { value: spriteTex }, px: { value: 1000 } },
    vertexShader: `attribute vec3 col; attribute float a, sz; uniform float px; varying vec3 vC; varying float vA; void main(){ vC = col; vA = a; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = sz * px * projectionMatrix[1][1] * 0.5 / max(0.05, -mv.z); }`,
    fragmentShader: `uniform sampler2D map; varying vec3 vC; varying float vA; void main(){ vec4 t = texture2D(map, gl_PointCoord); gl_FragColor = vec4(vC, t.a * vA); }` });
  const p = new THREE.Points(g, m); p.frustumCulled = false; p.renderOrder = 8; scene.add(p);
  p.set = (i, pos, c, a, s) => { const A = g.attributes; A.position.setXYZ(i, pos.x, pos.y, pos.z); A.col.setXYZ(i, c.r, c.g, c.b); A.a.setX(i, a); A.sz.setX(i, s); };
  p.clear = () => { g.attributes.a.array.fill(0); };
  p.commit = () => { for (const k of ["position", "col", "a", "sz"]) g.attributes[k].needsUpdate = true; m.uniforms.px.value = H.r.domElement.height; };
  return p; }
const AIR = pts(420), CHG = pts(380), EXH = pts(420), FUEL = pts(160, THREE.AdditiveBlending, true),   // the spray sits in a ~1 cm gap between the crowns: drawn on top so the opaque pistons do not hide it
      SPK = pts(120), SMOKE = pts(260, THREE.NormalBlending);
const hsh = (i, s = 0) => { const x = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return x - Math.floor(x); };
const cAir = new THREE.Color(0x63c0ff), cFuel = new THREE.Color(0xd8f6ff), cHot = new THREE.Color(0xff7a22), cFlame = new THREE.Color(0xfff0c0), cGrey = new THREE.Color(0x8b8580), cSmoke = new THREE.Color(0x1a1a1c);
const core = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xfff2d0).multiplyScalar(3), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })); FEAT.frame.add(core);
const shock = new THREE.Mesh(new THREE.TorusGeometry(1, 0.06, 8, 64), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffe2a8).multiplyScalar(2), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })); FEAT.frame.add(shock);
const P0 = 0.152, P1 = 0.2;
const INJ = Math.sign(FEAT.injDirs[0].z) || 1;   // which side of C1's liner frame (local z) its injector is on                                   // port band (m from the liner middle) — the same numbers as napier_sound.py
const sc = () => K2;                                          // metres → screen
function slowFX(t, k) {
  const pp = thAt(t) - BASE, p = ((pp % CYC) + CYC) % CYC;   // C1's cycle position (deg after its firing) in the sound's clock
  const gE = FEAT.sEx, gI = FEAT.sIn;                          // crown distances from the middle (m): exhaust side (−y), inlet side (+y)
  const exOpen = p >= PE.eo && p < PE.ec, inOpen = p >= PE.io && p < PE.ic, eK = exOpen ? Math.sin(Math.PI * (p - PE.eo) / (PE.ec - PE.eo)) : 0, iK = inOpen ? Math.sin(Math.PI * (p - PE.io) / (PE.ic - PE.io)) : 0;
  // exhaust: the burnt gas rushes out through the exhaust ports (−y end) into the stub and the manifold
  EXH.clear(); if (k > 0 && (exOpen || (p > 60 && p < PE.eo + 2))) { const blow = clamp(1 - (p - PE.eo) / 90) * 0.6 + 0.4;
    for (let i = 0; i < 420; i++) { const age = (t * 0.7 + hsh(i, 13)) % 1, a0 = hsh(i, 17) * 6.283;
      let q; if (age < 0.45) { const u = age / 0.45, y = lerp(lerp(-gE, gI, hsh(i, 18)), -(P0 + P1) / 2, u), rad = R * (0.85 * Math.sqrt(hsh(i, 19))) * (1 - u) + R * 1.05 * u; q = lin(FEAT, y, Math.sin(a0) * rad, Math.cos(a0) * rad); }
      else { const u = (age - 0.45) / 0.55, rad = R * (1.05 + 1.6 * u); q = lin(FEAT, -(P0 + P1) / 2 - u * 0.02, Math.sin(a0) * rad, Math.cos(a0) * rad); }
      EXH.set(i, q, cHot.clone().lerp(cGrey, clamp(age - 0.4) * 0.9), k * eK * blow * 0.6, R * sc() * (0.16 + 0.08 * age)); } }
  EXH.commit();
  // air: the blower pushes fresh air in through the inlet ports (+y end); it swirls and sweeps the liner toward the exhaust end
  AIR.clear(); if (k > 0 && inOpen) for (let i = 0; i < 420; i++) { const age = (t * 0.55 + hsh(i)) % 1, a0 = hsh(i, 4) * 6.283 + age * 5;
    let q; if (age < 0.25) { const u = age / 0.25, rad = R * (2.4 - 1.5 * u); q = lin(FEAT, (P0 + P1) / 2, Math.sin(a0) * rad, Math.cos(a0) * rad); }
    else { const u = (age - 0.25) / 0.75, y = lerp(gI - 0.01, exOpen ? -(P0 + P1) / 2 : -gE + 0.01, u), rad = R * (0.25 + 0.6 * hsh(i, 5)); q = lin(FEAT, y, Math.sin(a0) * rad, Math.cos(a0) * rad); }
    AIR.set(i, q, cAir, k * iK * 0.65 * Math.sin(Math.PI * Math.min(1, age * 1.1)), R * sc() * (0.15 + 0.08 * hsh(i, 8))); }
  AIR.commit();
  // the trapped air: from the moment the last ports close it is squeezed between the crowns and heats up (blue → hot amber)
  CHG.clear(); const trapped = p >= PE.ec - 20 && pp < 360 && p > 150, sq = clamp((p - PE.ic) / (355 - PE.ic));
  if (k > 0 && trapped) for (let i = 0; i < 380; i++) { const a0 = hsh(i, 10) * 6.283 + t * (1 + 3 * sq), rad = R * 0.9 * Math.sqrt(hsh(i, 11)), y = lerp(-gE, gI, 0.04 + 0.92 * hsh(i, 12));
    CHG.set(i, lin(FEAT, y, Math.cos(a0) * rad, Math.sin(a0) * rad), cAir.clone().lerp(new THREE.Color(0xffc070), sq * sq), k * (0.35 + 0.5 * sq), R * sc() * (0.22 - 0.06 * sq)); }
  CHG.commit();
  // injection (from ~10° before the bang): diesel sprays from the injector in the liner wall into the hot air
  FUEL.clear(); const fi = pp >= 348 && pp < 366;
  if (k > 0 && fi) for (let i = 0; i < 160; i++) { const u = ((t * 1.6 + hsh(i, 30)) % 1), ang = (hsh(i, 31) - 0.5) * 0.6, d = FEAT.injDirs[i % 2];   // the cylinder's two injectors
    const side = V(d.z, 0, -d.x), q = d.clone().multiplyScalar(R * (1.0 - 1.5 * u)).addScaledVector(side, Math.sin(ang) * R * 0.45 * u);
    FUEL.set(i, lin(FEAT, (hsh(i, 32) - 0.5) * 0.02 * (0.3 + u), q.x, q.z), cFuel, k * 0.95 * (1 - u * 0.5) * clamp((pp - 348) / 2), R * sc() * (0.12 + 0.14 * u)); }
  FUEL.commit();
  // THE BANG: it lights by itself in the squeezed hot air (no spark) — white core, a burning gas that drives both crowns apart
  const bt = t - EV.bang, fl = bt >= 0 ? Math.exp(-bt / 0.35) : 0, burning = pp >= 359.5 && pp < 360 + PE.eo + 60;
  const bm = FEAT.burn.material; bm.opacity = 0;
  if (k > 0 && trapped) { bm.color.copy(cAir).lerp(new THREE.Color(0xffc890), sq * sq).multiplyScalar(0.9); bm.opacity = k * (0.06 + 0.3 * sq * sq); }
  if (k > 0 && burning) { const cool = clamp((pp - 360) / 160); bm.color.copy(cFlame).lerp(cHot, clamp(bt * 1.6)).lerp(new THREE.Color(0x8a3a10), cool * 0.6).multiplyScalar(1.4); bm.opacity = k * (0.65 * fl + 0.4 * (1 - cool)); }
  FEAT.flash.material.opacity = k * 0.4 * fl;
  FEAT.hot.value = k * clamp((trapped ? 0.25 * sq * sq : 0) + (burning ? 0.9 * fl + 0.45 * (1 - clamp((pp - 360) / 200)) : 0));   // the crowns heat with the squeeze, glow after the bang FEAT.flash.scale.set(0.8 + fl * 0.5, 0.5 + fl * 0.3, 0.8 + fl * 0.5);
  const cyY = (gI - gE) / 2;
  core.material.opacity = 0.85 * k * fl; core.scale.setScalar(R * (0.2 + 0.6 * clamp(bt / 0.15)) * (bt >= 0 ? 1 : 0) + 1e-4); core.position.set(0, cyY, 0);
  shock.material.opacity = bt >= 0 && bt < 0.8 ? k * (1 - bt / 0.8) : 0; shock.scale.setScalar(lerp(R * 0.05, R * 0.98, out(clamp(bt / 0.25)))); shock.position.set(0, cyY, 0); shock.rotation.x = Math.PI / 2;
  SPK.clear(); if (k > 0 && bt > 0 && bt < 1.2) for (let i = 0; i < 120; i++) { const a = hsh(i, 19) * 6.283, d = R * 0.95 * clamp(bt * (0.5 + hsh(i, 20)) * 3), y = lerp(-gE, gI, hsh(i, 21));
    SPK.set(i, lin(FEAT, y, Math.cos(a) * d, Math.sin(a) * d), cFlame.clone().lerp(cHot, clamp(bt * 1.5)), k * clamp(1 - bt / 1.2) * 0.9, R * sc() * 0.13); }
  SPK.commit();
  return { fl, p, pp }; }
// the start (owner: true to the engine): it catches with a cloud of black smoke from the exhaust (oil burnt from the manifolds)
function smokeFX(t) { SMOKE.clear(); const st = t - T.smoke; if (st > -0.05 && st < 4.5) { const outs = ["A", "B", "C"].map((b) => E.localToWorld(U.banks[b + "out"].clone()));
    for (let i = 0; i < 260; i++) { const b = outs[i % 3], age = st - hsh(i, 40) * 0.9; if (age < 0) continue; const u = age / 3.4; if (u > 1) continue;
      const q = b.clone().add(V((hsh(i, 41) - 0.5) * 0.08 * (1 + 4 * u) - 0.05 * u, 0.02 + 0.55 * Math.pow(u, 0.7), (hsh(i, 42) - 0.5) * 0.08 * (1 + 4 * u)));
      SMOKE.set(i, q, cSmoke.clone().lerp(cGrey, u * 0.6), 0.75 * (1 - u) * Math.min(1, age * 6), 0.025 + 0.12 * u); } }
  SMOKE.commit(); }

// ---------------------------------------------------------------- visibility: the same list the sound used
const VIS = {}; for (const [no, iv] of SY.vis) VIS[no] = iv;
const popK = (t, a) => { const k = clamp((t - a) / 0.45); return k <= 0 ? 0 : back(k); };
function visK(no, t) { let s = 0; for (const [a, b] of VIS[no]) { const i = a < 0 ? 1 : popK(t, a), o = t < b ? 1 : 1 - ease(clamp((t - b) / 0.35)); s = Math.max(s, i * o); } return s; }
const heard = (no, t) => VIS[no].some(([a, e]) => t >= a + 0.1 && t < e + 0.1);
const fireLoad = (t, p, rpm) => 0.4 + 0.6 * loadAt(t - p / Math.max(1, rpm * 6));
function setCyl(cy, s) { const on = s > 0.002; cy.frame.visible = on; cy.rEx.visible = cy.rIn.visible = s > 0.3; cy.exStub.visible = false; for (const o of cy.dress) o.visible = false; if (on) cy.frame.scale.setScalar(Math.max(0.002, s)); }
function setCranks(t) { const use = [new Set(), new Set(), new Set()]; for (const cy of CY) if (cy.frame.visible) { use[cy.c.ex].add(cy.k); use[cy.c.inl].add(cy.k); }
  for (const ck of U.cranks) { const any = use[ck.j].size > 0, all = use[ck.j].size === 6; ck.spin.visible = any; for (const [k, thr] of Object.entries(ck.throws)) thr.visible = use[ck.j].has(+k);
    ck.journals.forEach((jn, q) => { jn.visible = all || use[ck.j].has(q) || use[ck.j].has(q + 1); }); } }
function setExtras(s) { for (const o of U.extras) { o.visible = s > 0.002; if (o.visible && o.userData.s0 === undefined) o.userData.s0 = o.scale.clone(); if (o.visible) o.scale.copy(o.userData.s0).multiplyScalar(Math.max(0.002, s)); }
  for (const cy of CY) { const v = s > 0.5 && cy.frame.visible; cy.exStub.visible = v; for (const o of cy.dress) o.visible = v; } }
// the exhaust manifolds glow with the heat; the blower and gears are always turning with the cranks

// ---------------------------------------------------------------- HUD (Engine Lab style): state · rpm | km/h, rev bar, 18 firing dots
const C = { ink: "#f2f6ff", dim: "#9fb8d4", amber: "#ffb347", red: "#ff4a3a", blue: "#7cc4ff", off: "rgba(160,205,255,.16)" };
const crd = CRED.class55;
hudEl("rev", `<div style="width:${H.W - 220}px"><div style="display:flex;justify-content:flex-end;font:700 22px M;letter-spacing:.16em;color:${C.dim}"><span style="white-space:nowrap"><span id="gear" style="color:${C.amber};font:800 32px M;margin-right:24px"></span><span id="rpm" style="color:${C.ink};font:800 32px M"></span><span id="kmh" style="display:none;color:${C.blue};font:800 32px M;margin-left:26px;padding-left:26px;border-left:3px solid rgba(255,255,255,.35)"></span></span></div>
  <div id="bar" style="display:flex;gap:6px;margin-top:10px">${Array.from({ length: 36 }, () => '<i style="flex:1;height:14px;border-radius:3px;background:${C.off}"></i>').join("")}</div></div>`, { left: "110px", top: "345px" });
hudEl("fire", `<div style="display:grid;grid-template-columns:22px repeat(6,16px);gap:8px;align-items:center;font:700 16px M;color:${C.dim}">${["A", "B", "C"].map((b) => `<span>${b}</span>` + [1, 2, 3, 4, 5, 6].map((k) => `<i id="d${b}${k}" style="width:16px;height:16px;border-radius:50%;background:${C.off};display:inline-block"></i>`).join("")).join("")}</div>`, { left: `${H.W - 300}px`, top: "1370px" });
hudEl("car", `<div style="display:flex;gap:24px;align-items:flex-end"><div style="width:380px;height:236px;border-radius:18px;overflow:hidden;border:2px solid rgba(220,220,235,.35);box-shadow:0 10px 40px rgba(0,0,0,.6);background:#000"><img id="carimg" src="${crd.file}" style="width:100%;height:100%;object-fit:cover"/></div>
  <div style="padding-bottom:4px"><div style="font:800 32px M;color:${C.ink};margin-top:8px;max-width:560px">${crd.car}</div><div style="font:600 20px M;color:${C.dim};margin-top:8px;max-width:560px">${crd.sub}</div>
  ${crd.credit === false ? "" : `<div style="font:500 15px M;color:${C.dim};margin-top:10px;max-width:560px;opacity:.8">Photo: ${crd.author} · ${crd.license} · Wikimedia Commons</div>`}</div></div>`, { left: "60px", top: "1530px" });
hudEl("foot", `<div style="width:${H.W - 120}px;display:flex;justify-content:space-between;font:700 24px M;letter-spacing:.1em"><span style="color:${C.ink}">@orbitransfer</span><span style="color:${C.dim}">NOT AFFILIATED WITH ANY MAKER</span></div>`, { left: "60px", top: "1820px" });
await new Promise((r) => { const im = H.$("carimg"); if (im.complete) r(); else im.onload = im.onerror = r; });
// labels: in slow motion the two ends of C1 (air in, burnt gas out); once, the bottom crankshaft turning the other way
H.callouts({ inl: ["AIR IN", "#5bc0ff", "pushed in by the blower"], exh: ["BURNT GAS OUT", "#ff8a3a", "out through the exhaust ports"], rev: ["TURNS THE OTHER WAY", "#e8e8ee", "the bottom crankshaft"] });
const scr = (v) => { const p = v.clone().project(H.cam); return [((p.x + 1) / 2) * H.W, ((1 - p.y) / 2) * H.HH]; };
function labels(t) { if (window.THUMB) return;
  const a = S0 + 0.3, b = S1 - 0.1;
  if (t > a - 0.1 && t < b + 0.4) { const ai = lin(FEAT, (P0 + P1) / 2, 0, INJ * R * 1.1), ae = lin(FEAT, -(P0 + P1) / 2, 0, INJ * R * 1.1); const [ix, iy] = scr(ai), [ex, ey] = scr(ae);
    // each label beside its own end of the liner, on the outer side (ends apart on screen → labels apart)
    H.callout("inl", t, a, b, ai, clamp(Math.max(ix, ex) + 330, 300, H.W - 300), clamp(iy, 520, H.HH - 640)); H.callout("exh", t, a + 0.25, b, ae, clamp(Math.max(ix, ex) + 330, 300, H.W - 300), clamp(ey, 520, H.HH - 640)); }
  const ra = T.revLabel[0], rb = T.revLabel[1]; if (t > ra - 0.1 && t < rb + 0.4) { const p = E.localToWorld(V(U.xmin - 0.02, U.C[2].x, U.C[2].y)); const [x, y] = scr(p); H.callout("rev", t, ra, rb, p, clamp(x + 160, 240, H.W - 240), clamp(y + 200, 470, H.HH - 600)); } }
const sm_vis = (k) => 1 - clamp(k * 2);
function stats(t, th, slowK) {
  const rpm = rpmAt(t), sm_ = slowK > 0.5; { let g = ""; for (const [a, n] of T.stateLog) if (t >= a) g = n; H.$("gear").textContent = g; }
  hudShow("rev", sm_vis(slowK)); H.$("rpm").textContent = sm_ ? "" : `${(Math.round(rpm / 10) * 10).toLocaleString("en-US")} RPM`;
  // the TRAIN's speed (diesel-electric): from the same run — the controller's power, the 222 kN pull limit, ~450 t
  { const kv = !sm_ && t >= T.idle - 0.6, ke = H.$("kmh"); ke.style.display = kv ? "inline-block" : "none"; ke.textContent = kv ? `${Math.round(kmhAt(t))} KM/H` : ""; }
  const f = clamp(rpm / TOPR), n = Math.round(f * 36); [...H.$("bar").children].forEach((el, j) => { const c = j > 33 ? C.red : j > 26 ? C.amber : C.blue; el.style.background = j < n ? c : C.off; el.style.boxShadow = j < n ? `0 0 12px ${c}` : "none"; });
  hudShow("fire", sm_ ? 0 : clamp((t - 0.3) / 0.4));
  for (const cy of CY) { const ph = (((th - cy.fire) % CYC) + CYC) % CYC, on = heard(cy.name, t), lit = on && ph < 30 ? (1 - ph / 30) * fireLoad(t, ph, rpm) : 0; const el = H.$("d" + cy.name);
    el.style.background = lit ? C.amber : on ? "rgba(190,225,255,.45)" : C.off; el.style.boxShadow = lit ? `0 0 14px ${C.amber}` : "none"; } }

// ---------------------------------------------------------------- camera (front = −x = the blower end; +z = the C bank's side)
const ENGC = V(0, 0.44, 0);
const orbit = (az, el, dist, tg = ENGC) => ({ p: tg.clone().add(V(-Math.cos(el) * Math.cos(az), Math.sin(el), -Math.cos(el) * Math.sin(az)).multiplyScalar(dist)), t: tg.clone() });
const toP = (q) => orbit(q.az, q.el, q.d, q.tg);
const mixP = (a, b, k) => ({ az: lerp(a.az, b.az, k), el: lerp(a.el, b.el, k), d: lerp(a.d, b.d, k), tg: a.tg.clone().lerp(b.tg, k) });
const HERO = () => ({ az: 0.72, el: 0.42, d: 1.72, tg: ENGC.clone() });
const CLOSE = (k) => ({ az: -1.2 + 0.08 * k, el: 0.14, d: lerp(0.5, 0.44, k), tg: cylC(FEAT).add(V(0, 0.005, 0)) });   // C1 from outside its bank
const END = () => ({ az: 0.12, el: 0.16, d: 1.2, tg: ENGC.clone().add(V(0, -0.02, 0)) });                                    // the triangle, end-on
function addCam(t) { const u = ease(prog(t, T.revLabel[1], T.all + 0.5)); return mixP(END(), { az: 0.55, el: 0.36, d: 1.62, tg: ENGC.clone() }, u); }

// motion blur: the afterimage pass becomes a running average of the sub-frames
H.trail.compFsMaterial.fragmentShader = `uniform float damp; uniform sampler2D tOld; uniform sampler2D tNew; varying vec2 vUv; void main(){ gl_FragColor = mix(texture2D(tOld, vUv), texture2D(tNew, vUv), damp); }`;
H.trail.compFsMaterial.needsUpdate = true;
const FR = { t: 0, n: 0, dt: 1 };
const SPIN0 = T.full + 1.0, SPIN1 = T.off - 0.3;              // one full 360° turn of the turntable at full power
H.frame("", async (ts) => {
  if (H.trailSteps === 0) { FR.t = ts; const sweep = 0.5 * Math.abs(thAt(ts) - thAt(ts - 1 / H.fps)); FR.n = window.THUMB ? 0 : Math.min(8, Math.round(sweep / 30)); FR.dt = 0.5 / H.fps / Math.max(1, FR.n);
    H.trail.enabled = FR.n > 0; H.trailSteps = FR.n; H.trailDt = FR.dt; H.trail.uniforms.damp.value = 1; H.bloom.enabled = true;
  } else { const i = Math.round((FR.t - ts) / FR.dt); H.trail.uniforms.damp.value = 1 / (FR.n - i + 1); H.bloom.enabled = i === 0; }
  const t = ts, tF = FR.t;
  const th = thAt(t), rpm = rpmAt(t), heat = heatAt(t), thF = thAt(tF), thpF = thAt(tF - 1 / H.fps), rpmF = rpmAt(tF);
  const slowK = win(t, S0 - 0.5, S1 + 0.5, 0.45, 0.5);
  for (const cy of CY) setCyl(cy, clamp(visK(cy.name, t), 0, 1.2));
  const dress = t < T.iso + 0.2 ? 1 - ease(clamp((t - T.iso + 0.25) / 0.45)) : popK(t, T.all - 0.2); setExtras(clamp(dress, 0, 1.2));
  E.update(th); setCranks(t); E.updateMatrixWorld(true);
  HU.heat.value = 0.9 * heat * (1 - slowK * 0.8); { const hv = HU.heat.value; U.M.exh.emissiveIntensity = 1.6 * hv; U.M.liner.uniforms.tint.value.copy(LT0).lerp(LT1, 0.85 * hv);
    U.M.block.emissive.setRGB(1, 0.24, 0.06).multiplyScalar(0.5 * hv); U.M.jacket.emissive.setRGB(1, 0.2, 0.05).multiplyScalar(0.7 * hv); U.M.case.emissive.setRGB(1, 0.3, 0.1).multiplyScalar(0.12 * hv); } HU.px.value = H.r.domElement.height / 1920;
  // every visible cylinder's firing: a hot flash between its crowns on its own angle (many per frame at speed → fainter)
  for (const cy of CY) { cy.burn.material.opacity = 0; cy.flash.material.opacity = 0; cy.hot.value = rpm > 400 ? 0.95 * HU.heat.value : 0; }
  const bpf = Math.abs(thF - thpF) / (CYC / CY.length), qf = 1 / (1 + Math.max(0, bpf - 1) / 1.6);
  if (slowK < 1) { const dF = Math.abs(thF - thpF), D = Math.max(10, 0.2 * dF); for (const cy of CY) { if (!heard(cy.name, tF) || (slowK > 0 && cy === FEAT)) continue; const p = (((thF - cy.fire) % CYC) + CYC) % CYC, f = p < dF + 3 * D ? (p < dF ? 1 : Math.exp(-(p - dF) / D)) * fireLoad(tF, p, rpmF) : 0;
    if (f <= 0.01) continue;
    cy.burn.material.color.copy(cFlame).lerp(cHot, clamp(p / (2 * D))).multiplyScalar(1.5); cy.burn.material.opacity = Math.min(1, 1.0 * f * Math.sqrt(qf)); cy.flash.material.opacity = 1.1 * f * qf;
    cy.hot.value = Math.max(cy.hot.value, Math.min(1, f * (0.6 + 0.4 * Math.sqrt(qf)))); const s2 = 0.6 + 0.4 * qf; cy.flash.scale.set((1 + 0.4 * f) * s2, (0.5 + 0.3 * f) * s2, (1 + 0.4 * f) * s2); } }
  for (const q of ADDS) { const cy = byNo[q.no], nw = t > q.a ? Math.exp(-(t - q.a) / 0.4) : 0; if (nw > 0.02) cy.burn.material.opacity = Math.max(cy.burn.material.opacity, 0.35 * nw); }
  let fx = { fl: 0 };
  if (slowK > 0) fx = slowFX(t, slowK); else { for (const p of [AIR, CHG, EXH, FUEL, SPK]) { p.clear(); p.commit(); } core.material.opacity = 0; shock.material.opacity = 0; }
  smokeFX(t);
  // the engine kicks on its mounts with the firings at low speed; turntable: one turn at full power
  { const kick = slowK > 0.5 ? fx.fl * 0.6 : (rpm < 400 ? 0.4 : 0.12) * Math.abs(Math.sin(th * D2R * 9)); holder.position.y = 0.44 + kick * 0.003; holder.rotation.z = kick * 0.004;
    const spin = window.THUMB ? 0 : 2 * Math.PI * smooth(prog(t, SPIN0, SPIN1)); holder.rotation.y = spin; floor.rotation.z = spin; holder.updateMatrixWorld(true); }
  // ---- camera
  let P, fov = 40;
  if (t < T.iso) { const k = ease(prog(t, 0, T.iso)); P = toP({ az: lerp(0.62, 0.8, k), el: 0.38, d: lerp(1.75, 1.6, k), tg: ENGC.clone() }); }
  else if (t < S1 + 0.6) { const k0 = ease(prog(t, T.iso, T.one[0] + 0.8)), k1 = ease(prog(t, T.one[0] + 0.4, S0)); P = toP(mixP(mixP({ az: 0.8, el: 0.38, d: 1.6, tg: ENGC.clone() }, END(), k0), CLOSE(ease(prog(t, S0, S1))), k1));
    if (t > EV.bang - 0.02 && t < EV.bang + 1.5) { const bt = t - EV.bang, sh = Math.exp(-bt / 0.25) * 0.005; P.p.add(V(Math.sin(t * 93) * sh, Math.sin(t * 71) * sh, Math.sin(t * 57) * sh)); } }
  else if (t < T.all + 0.5) { const k = ease(prog(t, S1 + 0.6, S1 + 2.2)); P = toP(mixP(CLOSE(1), addCam(t), k)); }
  else { const k = ease(prog(t, T.all + 0.5, T.all + 2.6)); let q = mixP(addCam(T.all + 0.5), HERO(), k);
    // idle: lean in over the drive end — the phasing gears that rattle at idle
    const zk = win(t, T.idle - 0.8, T.power + 0.6, 1.2, 1.4); if (zk > 0) q = mixP(q, { az: 2.45, el: 0.4, d: 1.38, tg: ENGC.clone().add(V(0.18, 0.02, 0)) }, ease(zk));
    q.az += 0.12 * smooth(prog(t, T.power, T.dur)); P = toP(q);
    const sh = clamp((rpm - 1200) / 300) * 0.002; P.p.add(V(Math.sin(t * 61) * sh, Math.sin(t * 47) * sh, 0)); }
  if (window.THUMB && window.DBG) { const c = JSON.parse(window.DBG[0]); P = orbit(c[0], c[1], c[2], c[5] === "c1" ? cylC(FEAT).add(V(0, c[3] || 0, 0)) : ENGC.clone().add(V(0, c[3] || 0, 0))); fov = c[4] || fov; }
  H.cam.up.set(0, 1, 0); H.cam.near = 0.01; H.cam.far = 60; look(P.p, P.t, fov); H.cam.setViewOffset(H.W, H.HH, 0, H.HH * 0.1, H.W, H.HH);
  glow.material.opacity = 0.6 + 0.6 * heat;
  H.bloom.strength = 0.18 + fx.fl * 0.3 + heat * 0.06; H.grade.uniforms.uCA.value = 0.0012 + fx.fl * 0.003; H.grade.uniforms.uVig.value = 0.38;
  stats(tF, thF, slowK); labels(t);
  hudShow("car", 1); hudShow("foot", 1);
});
await H.ready();
