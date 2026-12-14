// LAMBORGHINI V12 — Engine Lab look (see-through engine, glowing copper headers, graphite lab, black turntable) with the
// Deltic film's structure (owner 2026-12-14): the whole engine at full speed → ONE cylinder, its four strokes in slow motion →
// the other 11 added one by one in firing order, each firing on camera, faster and faster → all 12 → full power, 8,500 rpm.
// Picture and sound share one clock (v12_sound.py → sync.json): θ(t) is the crank angle; cylinder 1 fires at θ ≡ 0 (mod 720),
// every other cylinder at its own firing angle, so you hear exactly the bangs you see. Above ~275 rpm the PICTURE is slowed
// (a crank at 8,500 rpm turns 142 times a second; a 50 fps frame can't show that); the sound always runs at real speed.
// Captions only (no voice). The car photo: Wikimedia Commons (cars/credits.json). Not affiliated with any maker.
import { THREE, H } from "./kit/hd.js";
import { buildEngine, ENGINES } from "./engines.js";
const { V, clamp, ease, smooth, out, back, lerp, win, prog, look, hudEl, hudShow } = H;
const scene = H.scene;
window.FADEIN = 0; window.NOSUB = true; window.NOENDCARD = true;
const T = await (await fetch("timeline.json")).json();
const SY = await (await fetch("sync.json")).json();
const CRED = await (await fetch("cars/credits.json")).json();
const D2R = Math.PI / 180;
const atR = (arr, u, hz) => { const q = clamp(u * hz, 0, arr.length - 1), i0 = Math.floor(q), i1 = Math.min(arr.length - 1, i0 + 1); return arr[i0] + (arr[i1] - arr[i0]) * (q - i0); };
const thAt = (t) => atR(SY.phi, t, SY.FS), thTrue = (t) => atR(SY.phiTrue, t, SY.FS), rpmAt = (t) => atR(SY.rpm, t, 50);
const S0 = T.slow[0], S1 = T.slow[1], EV = SY.ev, BASE = SY.base;
const ADDS = T.adds.map(([no, a]) => ({ no, a })), A0 = ADDS[0].a, NADD = ADDS.length;
// heat (header glow, the red-hot look) follows the rpm with a lag, integrated once at 50 Hz
const HEAT = []; { let h = 0.9; for (let q = 0; q < SY.rpm.length; q++) { const rn = clamp((SY.rpm[q] - 1000) / 7500); h += (rn * rn * 1.1 - h) * 0.02 * (rn * rn > h ? 1.2 : 0.35); HEAT.push(clamp(h)); } }
const heatAt = (t) => atR(HEAT, t, 50);

// ---------------------------------------------------------------- set: the Engine Lab (graphite, polished black turntable)
const img = (src) => new Promise((r) => { const im = new Image(); im.onload = () => r(im); im.onerror = () => r(null); im.src = src; });
const [WORD, MARK] = window.THUMB ? [null, null] : await Promise.all([img("kit/logo.svg"), img("assets/mark_white.png")]);   // thumbnails carry no logo
H.floor.visible = false; H.backdrop.material.uniforms.top.value.set(0x121318); H.backdrop.material.uniforms.bot.value.set(0x030304); H.backdrop.material.uniforms.hl.value.set(0x1d1a22);
const floorTex = H.canvasTex(1024, 1024, (g, w, h) => { const r0 = g.createRadialGradient(512, 512, 0, 512, 512, 512); r0.addColorStop(0, "#2a2a31"); r0.addColorStop(0.45, "#141418"); r0.addColorStop(1, "#08080a"); g.fillStyle = r0; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 2600; i++) { const a = Math.random() * Math.PI * 2, rr = Math.random() * 512, l = 6 + Math.random() * 30; g.strokeStyle = `rgba(255,255,255,${0.012 + Math.random() * 0.02})`; g.lineWidth = 1; g.beginPath(); g.arc(512, 512, rr, a, a + l / Math.max(rr, 40)); g.stroke(); }
  for (const [rr, c] of [[150, "rgba(255,70,60,.35)"], [156, "rgba(255,255,255,.10)"], [300, "rgba(80,140,255,.22)"], [306, "rgba(255,255,255,.06)"]]) { g.strokeStyle = c; g.lineWidth = 2; g.beginPath(); g.arc(512, 512, rr, 0, Math.PI * 2); g.stroke(); }
  // brand in the world: the lab's turntable is printed with the OrbiTransfer wordmark, four times round the ring
  if (WORD) for (let k = 0; k < 4; k++) { g.save(); g.translate(512, 512); g.rotate(k * Math.PI / 2 + Math.PI / 4); g.translate(0, 228); g.globalAlpha = 0.32; const ww = 150, hh = ww * 290 / 2172; g.drawImage(WORD, -ww / 2, -hh / 2, ww, hh); g.restore(); } });
const floor = new THREE.Mesh(new THREE.CircleGeometry(2.4, 96), new THREE.MeshPhysicalMaterial({ map: floorTex, roughness: 0.22, metalness: 0.2, clearcoat: 1, clearcoatRoughness: 0.08 })); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
floor.material.userData.studio = true;
scene.fog = new THREE.FogExp2(0x060607, 0.16);
H.key.color.set(0xf2f6ff); H.key.intensity = 3.0; H.key.position.set(-2.4, 4.6, -1.4); H.key.target.position.set(0, 0.45, 0);
Object.assign(H.key.shadow.camera, { left: -1.2, right: 1.2, top: 1.2, bottom: -1.2, near: 0.5, far: 8 }); H.key.shadow.camera.updateProjectionMatrix(); H.key.shadow.bias = -0.0005; H.key.shadow.normalBias = 0.01;
// rims from behind and HIGH (~60°): their mirror image on the glossy turntable then lands near the camera, out of frame
H.rimA.color.set(0x4d8dff); H.rimA.intensity = 1.25; H.rimA.position.set(2.0, 6.6, 0.3); H.rimB.color.set(0xff4a3c); H.rimB.intensity = 1.1; H.rimB.position.set(0.4, 6.2, 2.0);
H.hemi.intensity = 0.38; H.envK.value = 0.4; H.bloom.strength = 0.18; H.bloom.threshold = 0.95;
const glow = new THREE.Mesh(new THREE.CircleGeometry(0.9, 48), new THREE.MeshBasicMaterial({ map: H.canvasTex(256, 256, (g) => { const r = g.createRadialGradient(128, 128, 0, 128, 128, 128); r.addColorStop(0, "rgba(255,190,140,0.14)"); r.addColorStop(1, "rgba(255,190,140,0)"); g.fillStyle = r; g.fillRect(0, 0, 256, 256); }), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); glow.rotation.x = -Math.PI / 2; glow.position.y = 0.002; scene.add(glow);

// ---------------------------------------------------------------- the engine, centred on its pistons, ~0.6 m long on screen
const DEF = ENGINES.aventador;
const E = buildEngine(DEF); const holder = new THREE.Group(); holder.add(E); scene.add(holder);
const U = E.userData, CY = U.cyls, R = U.R, rr = U.r, ll = U.l, DECK = U.deck;
E.update(0, 0, 0); E.updateMatrixWorld(true);
let K2; { const b = new THREE.Box3().setFromObject(E), s = b.getSize(V(0, 0, 0)), c = b.getCenter(V(0, 0, 0)); const pv = U.pivot(); const P = pv.reduce((q, v) => q.add(v), V(0, 0, 0)).multiplyScalar(1 / pv.length);
  K2 = 0.62 / Math.max(s.x, s.y * 1.1, s.z); E.scale.setScalar(K2); E.position.set(-P.x * K2, -c.y * K2, -P.z * K2); }
holder.position.y = 0.42;
const NO = (cy) => cy.c.no;                       // the cylinder's number on the engine (1–6 left bank, 7–12 right, front to back)
const byNo = {}; for (const cy of CY) byNo[NO(cy)] = cy;
const FEAT = byNo[1];
// every bang: a hot amber flash in its combustion chamber, drawn over the covers so each bang can be followed in turn (owner: no bang may look skipped)
for (const cy of CY) { const m = cy.flash.material; m.color.setRGB(1.0, 0.62, 0.22).multiplyScalar(3.2); m.depthTest = false; cy.flash.renderOrder = 10; }
// brand in the world 2: the OrbiTransfer mark on the face of the front timing gear (turns with the crank)
if (MARK) { const xs = CY.map((c) => c.c.x), xmin = Math.min(...xs) - R * 1.6; const disc = new THREE.Mesh(new THREE.CircleGeometry(R * 0.78, 48), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture((() => { const c = document.createElement("canvas"); c.width = c.height = 256; const g = c.getContext("2d"); g.fillStyle = "#16171b"; g.beginPath(); g.arc(128, 128, 128, 0, 7); g.fill(); g.drawImage(MARK, 40, 40, 176, 176); return c; })()), transparent: true }));
  disc.material.map.colorSpace = THREE.SRGBColorSpace; disc.rotation.y = -Math.PI / 2; disc.position.set(xmin - R * 0.34, 0, 0); U.crankObjs[0].spin.add(disc); }
const wpos = (o) => o.getWorldPosition(V(0, 0, 0));
const local = (cy, x, y, z) => cy.bore.localToWorld(V(x, y, z));
const cylC = (cy) => local(cy, 0, DECK - U.S * 0.45, 0);

// ---------------------------------------------------------------- slow-motion effects for cylinder 1 (soft particles, size in metres)
const spriteTex = H.canvasTex(128, 128, (g) => { const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, "rgba(255,255,255,1)"); r.addColorStop(0.35, "rgba(255,255,255,.55)"); r.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = r; g.fillRect(0, 0, 128, 128); });
function pts(n) {
  const g = new THREE.BufferGeometry(); for (const [k, d] of [["position", 3], ["col", 3], ["a", 1], ["sz", 1]]) g.setAttribute(k, new THREE.Float32BufferAttribute(new Float32Array(n * d), d));
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { map: { value: spriteTex }, px: { value: 1000 } },
    vertexShader: `attribute vec3 col; attribute float a, sz; uniform float px; varying vec3 vC; varying float vA; void main(){ vC = col; vA = a; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = sz * px * projectionMatrix[1][1] * 0.5 / max(0.05, -mv.z); }`,
    fragmentShader: `uniform sampler2D map; varying vec3 vC; varying float vA; void main(){ vec4 t = texture2D(map, gl_PointCoord); gl_FragColor = vec4(vC, t.a * vA); }` });
  const p = new THREE.Points(g, m); p.frustumCulled = false; p.renderOrder = 8; scene.add(p);
  p.set = (i, pos, c, a, s) => { const A = g.attributes; A.position.setXYZ(i, pos.x, pos.y, pos.z); A.col.setXYZ(i, c.r, c.g, c.b); A.a.setX(i, a); A.sz.setX(i, s); };
  p.clear = () => { g.attributes.a.array.fill(0); };
  p.commit = () => { for (const k of ["position", "col", "a", "sz"]) g.attributes[k].needsUpdate = true; m.uniforms.px.value = H.r.domElement.height; };
  return p; }
const AIR = pts(420), CHG = pts(360), EXH = pts(420), SPK = pts(120);

const hsh = (i, s = 0) => { const x = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return x - Math.floor(x); };
const cAir = new THREE.Color(0x63c0ff), cFuel = new THREE.Color(0x9fe8ff), cHot = new THREE.Color(0xff7a22), cFlame = new THREE.Color(0xfff0c0), cGrey = new THREE.Color(0x8b8580);
const core = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xfff2d0).multiplyScalar(3), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })); FEAT.bore.add(core);
const shock = new THREE.Mesh(new THREE.TorusGeometry(1, 0.06, 8, 64), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffe2a8).multiplyScalar(2), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })); FEAT.bore.add(shock);
const fill = new THREE.PointLight(0xffb060, 0, 0.5, 2); scene.add(fill);
const bangL = new THREE.PointLight(0xffa850, 0, 0.3, 2);   // short reach: its mirror image on the glossy turntable stays out of frame scene.add(bangL);
// paths in the featured cylinder's bore frame (origin on the crank axis, +y up the bore); intake on the inside of the V
const VS = FEAT.c.exSide ?? 1;
const inPath = new THREE.CatmullRomCurve3([V(0, DECK + R * 1.05, -VS * R * 2.75), V(0, DECK + R * 0.8, -VS * R * 2.45), V(0, DECK + R * 0.55, -VS * R * 1.7), V(0, DECK + R * 0.2, -VS * R * 0.95), V(0, DECK + R * 0.02, -VS * R * 0.45)]);
const exPath = new THREE.CatmullRomCurve3([V(0, DECK + R * 0.02, VS * R * 0.45), ...[V(0, R * 0.15, VS * R * 0.8), V(0, R * 0.35, VS * R * 1.7), V(0, R * 0.05, VS * R * 2.6), V(R * 0.6, -R * 0.9, VS * R * 3.0), V(R * 1.6, -R * 1.4, VS * R * 3.05)].map((p) => p.add(V(0, DECK, 0)))]);
// cylinder 1's own intake runner (glass, with a bell mouth) for the slow-motion: the bank's plenum is hidden then
const RUN = new THREE.Group(); { const gm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { tint: { value: new THREE.Color(0x9fdcff) } },
    vertexShader: `varying vec3 vN, vV; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vN = normalize(mat3(modelMatrix) * normal); vV = normalize(cameraPosition - w.xyz); gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `uniform vec3 tint; varying vec3 vN, vV; void main(){ float f = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 2.0); gl_FragColor = vec4(tint * (0.3 + 1.3 * f), 0.08 + 0.5 * f); }` });
  const pts0 = [V(0, DECK + R * 0.8, -VS * R * 2.45), V(0, DECK + R * 0.55, -VS * R * 1.7), V(0, DECK + R * 0.2, -VS * R * 0.95)];
  const tb = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts0), 32, R * 0.24, 16, false), gm); tb.renderOrder = 5; RUN.add(tb);
  const bell = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.5, R * 0.26, R * 0.4, 28, 1, true), gm); bell.position.copy(pts0[0]).add(V(0, R * 0.12, -VS * R * 0.16)); bell.rotation.x = VS * 1.0; bell.renderOrder = 5; RUN.add(bell);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(R * 0.5, R * 0.04, 8, 32), new THREE.MeshPhysicalMaterial({ color: 0xc9ced4, metalness: 1, roughness: 0.25 })); ring.position.copy(bell.position).add(V(0, R * 0.2 * Math.cos(1.0), -VS * R * 0.2 * Math.sin(1.0))); ring.rotation.x = Math.PI / 2 + VS * 1.0; RUN.add(ring); }
FEAT.bore.add(RUN);
const PIPE0 = FEAT.pipe.material; FEAT.pipe.material = PIPE0.clone();   // its own copy: see-through in slow motion so the exhaust is seen flowing inside
function pipeSee(k) { const m = FEAT.pipe.material; m.color.copy(PIPE0.color); m.emissive.copy(PIPE0.emissive); m.emissiveIntensity = PIPE0.emissiveIntensity; m.transparent = k > 0.01; m.opacity = 1 - 0.6 * k; m.depthWrite = k < 0.01; }
const pistonS = (th, fire) => { const a = (th - fire) * D2R; return rr * Math.cos(a) + Math.sqrt(ll * ll - (rr * Math.sin(a)) ** 2); };
const lift = (pp, kind) => { const o = kind === "ex" ? [140, 380] : [340, 580]; const q = (((pp % 720) + 720) % 720 - o[0]) / (o[1] - o[0]); return q > 0 && q < 1 ? Math.sin(q * Math.PI) ** 1.5 : 0; };
function slowFX(t, th, k) {
  const pp = thTrue(t) - BASE, p = ((pp % 720) + 720) % 720,   // the cycle position of cylinder 1 in the SOUND's clock (the picture θ differs by whole cycles)
   s = pistonS(th, 0), crown = s + R * 0.68, top = DECK - R * 0.02, gap = Math.max(R * 0.05, top - crown);
  const li = lift(pp, "in"), le = lift(pp, "ex");
  // intake (pp 340–580): air + fuel stream down the runner, past the open valve, and fill the cylinder
  AIR.clear(); if (k > 0 && li > 0.01) for (let i = 0; i < 420; i++) { const age = (t * 0.55 + hsh(i)) % 1; const jit = V((hsh(i, 1) - 0.5) * R * 0.22, (hsh(i, 2) - 0.5) * R * 0.22, (hsh(i, 3) - 0.5) * R * 0.22);
    let q; if (age < 0.6) q = inPath.getPoint(age / 0.6).add(jit);
    else { const u = (age - 0.6) / 0.4, a0 = hsh(i, 4) * 6.283 + u * 4, rad = R * (0.2 + 0.7 * hsh(i, 5)) * Math.min(1, u * 2.5); q = V(Math.sin(a0) * rad * 0.6, lerp(DECK, crown + gap * hsh(i, 6), u), Math.cos(a0) * rad - VS * R * 0.45 * (1 - u)); }
    AIR.set(i, local(FEAT, q.x, q.y, q.z), hsh(i, 7) < 0.25 ? cFuel : cAir, k * li * 0.6 * Math.sin(Math.PI * Math.min(1, age * 1.2)), R * K2 * (0.14 + 0.08 * hsh(i, 8))); }
  AIR.commit();
  // the trapped charge: fills during intake, is squeezed into the shrinking space as the piston rises, burns at the bang
  CHG.clear(); const fillK = clamp((p - 360) / 200), squeeze = clamp((p - 580) / 140), alive = p >= 360 && p < 720 && pp < 719.5;
  if (k > 0 && alive) for (let i = 0; i < 360; i++) { if (hsh(i, 9) > fillK) continue; const a0 = hsh(i, 10) * 6.283 + t * (1.2 + 2.5 * squeeze), rad = R * 0.9 * Math.sqrt(hsh(i, 11));
    const y = crown + gap * (0.08 + 0.84 * hsh(i, 12)); const c = cAir.clone().lerp(new THREE.Color(0xffd9a0), squeeze * squeeze * 0.8);
    CHG.set(i, local(FEAT, Math.cos(a0) * rad, y, Math.sin(a0) * rad), c, k * (0.35 + 0.5 * squeeze), R * K2 * (0.2 + 0.25 * (1 - squeeze * 0.5))); }
  CHG.commit();
  // exhaust (pp 860–1100): hot gas squeezed out past the exhaust valve, down the glowing copper header
  EXH.clear(); if (k > 0 && le > 0.01 && pp > 800) for (let i = 0; i < 420; i++) { const age = (t * 0.6 + hsh(i, 13)) % 1; const jit = V((hsh(i, 14) - 0.5) * R * 0.14, (hsh(i, 15) - 0.5) * R * 0.14, (hsh(i, 16) - 0.5) * R * 0.14);
    let q; if (age < 0.25) { const u = age / 0.25, a0 = hsh(i, 17) * 6.283; q = V(Math.cos(a0) * R * 0.7 * (1 - u), lerp(crown + gap * hsh(i, 18), DECK, u), Math.sin(a0) * R * 0.7 * (1 - u) + VS * R * 0.45 * u); }
    else q = exPath.getPoint((age - 0.25) / 0.75).add(jit);
    const blow = clamp(1 - (pp - 860) / 260) * 0.6 + 0.4;
    EXH.set(i, local(FEAT, q.x, q.y, q.z), cHot.clone().lerp(cGrey, clamp(age - 0.5) * 0.9), k * le * blow * 0.55, R * K2 * (0.12 + 0.06 * age)); }
  EXH.commit();
  // the burning gas fills the space between the crown and the head: blue charge → white flash → orange → fades as it leaves
  const bt = t - EV.bang, fl = bt >= 0 ? Math.exp(-bt / 0.35) : 0, burning = pp >= 719.5 && pp < 1100;
  const bm = FEAT.burn.material; bm.opacity = 0;
  if (k > 0 && pp >= 360 && pp < 719.5) { bm.color.copy(cAir).lerp(new THREE.Color(0xffc890), squeeze * squeeze).multiplyScalar(0.9); bm.opacity = k * (0.08 + 0.18 * fillK + 0.25 * squeeze * squeeze); }
  if (k > 0 && burning) { const cool = clamp((pp - 720) / 300); bm.color.copy(cFlame).lerp(cHot, clamp(bt * 1.6)).lerp(new THREE.Color(0x8a3a10), cool * 0.6).multiplyScalar(1.4); bm.opacity = k * (0.65 * fl + 0.38 * (1 - cool) + 0.22 * le); }
  FEAT.burn.scale.y = gap; FEAT.burn.position.y = -(DECK - crown) / 2 - R * 0.01;
  FEAT.flash.material.opacity = k * 0.35 * fl; FEAT.flash.scale.setScalar(0.8 + fl * 0.5); FEAT.flash.scale.y = 0.5;
  // the spark: a crackling blue-white arc at the plug from 4° before top dead centre until the flame takes over
  const sk = t >= EV.spark - 0.02 && t < EV.bang + 0.25; if (FEAT.spark) { FEAT.spark.visible = sk && k > 0; FEAT.spark.material.opacity = 0.75 + 0.25 * Math.sin(t * 173); FEAT.spark.scale.setScalar(R * (0.9 + 0.5 * Math.abs(Math.sin(t * 97)))); }
  const cy = (crown + top) / 2;
  core.material.opacity = 0.85 * k * fl; core.scale.setScalar(R * (0.2 + 0.6 * clamp(bt / 0.15)) * (bt >= 0 ? 1 : 0) + 1e-4); core.position.set(0, cy, 0);
  shock.material.opacity = bt >= 0 && bt < 0.8 ? k * (1 - bt / 0.8) : 0; shock.scale.setScalar(lerp(R * 0.05, R * 0.98, out(clamp(bt / 0.25)))); shock.position.set(0, cy, 0); shock.rotation.x = Math.PI / 2;
  SPK.clear(); if (k > 0 && bt > 0 && bt < 1.2) for (let i = 0; i < 120; i++) { const a = hsh(i, 19) * 6.283, d = R * 0.95 * clamp(bt * (0.5 + hsh(i, 20)) * 3), y = crown + gap * hsh(i, 21);
    SPK.set(i, local(FEAT, Math.cos(a) * d, y, Math.sin(a) * d), cFlame.clone().lerp(cHot, clamp(bt * 1.5)), k * clamp(1 - bt / 1.2) * 0.9, R * K2 * 0.12); }
  SPK.commit();
  fill.position.copy(local(FEAT, 0, cy, 0)); fill.intensity = k * (fl * 1.6 + (burning ? 0.3 : 0));
  return { fl, p, pp }; }

// ---------------------------------------------------------------- visibility: the same list the sound used
const VIS = {}; for (const [no, iv] of SY.vis) VIS[no] = iv;
const popK = (t, a) => { const k = clamp((t - a) / 0.45); return k <= 0 ? 0 : back(k); };
function visK(no, t) { let s = 0; for (const [a, b] of VIS[no]) { const i = a < 0 ? 1 : popK(t, a), o = t < b ? 1 : 1 - ease(clamp((t - b) / 0.35)); s = Math.max(s, i * o); } return s; }
const heard = (no, t) => VIS[no].some(([a, e]) => t >= a + 0.1 && t < e + 0.1);
function setCyl(cy, s) { const on = s > 0.002; for (const o of [cy.bore, cy.thr]) { o.visible = on; if (on) o.scale.setScalar(Math.max(0.002, s)); } }
function setExtras(s) { for (const o of U.extras) { o.visible = s > 0.002; if (o.visible) o.scale.setScalar(Math.max(0.002, s)); } }

// ---------------------------------------------------------------- HUD (Engine Lab style)
const C = { ink: "#f2f2f4", dim: "#9a9aa6", amber: "#ffb347", red: "#ff4a3a", blue: "#5b9bff" };
const crd = CRED.aventador;
hudEl("tag", `<div style="width:${H.W - 120}px;display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid rgba(220,220,235,.18);padding-bottom:16px">
  <div style="font:800 28px M;letter-spacing:.14em;color:${C.ink}"><span style="display:inline-block;width:6px;height:28px;background:${C.amber};vertical-align:-5px;margin-right:16px"></span>ENGINE LAB <span style="color:${C.red}">V12</span></div>
  <div id="sect" style="font:700 24px M;letter-spacing:.14em;color:${C.amber}"></div></div>`, { left: "60px", top: "70px" });
hudEl("cap", `<div style="width:${H.W - 120}px"><div id="c1" style="font:900 68px/1.06 D;color:${C.ink};text-shadow:0 6px 28px rgba(0,0,0,.7)"></div><div id="c2" style="font:900 58px/1.08 D;color:${C.amber};text-shadow:0 6px 28px rgba(0,0,0,.7);margin-top:6px"></div></div>`, { left: "60px", top: "140px" });
hudEl("rev", `<div style="width:${H.W - 220}px"><div style="display:flex;justify-content:space-between;font:700 22px M;letter-spacing:.16em;color:${C.dim}"><span id="note" style="white-space:nowrap">EVERY FLASH = THE BANG YOU HEAR</span><span style="white-space:nowrap"><span id="rpm" style="color:${C.ink};font:800 32px M"></span></span></div>
  <div id="bar" style="display:flex;gap:6px;margin-top:10px">${Array.from({ length: 36 }, () => '<i style="flex:1;height:14px;border-radius:3px;background:#2a2a33"></i>').join("")}</div>
  <div style="display:flex;justify-content:space-between;font:600 19px M;color:${C.dim};margin-top:8px"><span>IDLE</span><span id="bps" style="color:${C.amber};font:700 20px M;letter-spacing:.08em"></span><span>8.5K</span></div></div>`, { left: "110px", top: "345px" });
hudEl("fire", `<div style="text-align:right"><div style="font:600 20px M;letter-spacing:.2em;color:${C.dim}">FIRING</div><div style="display:grid;grid-template-columns:repeat(6,18px);gap:9px;justify-content:end;margin-top:10px">${[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((n) => `<i id="d${n}" style="width:18px;height:18px;border-radius:50%;background:#2a2a33;display:inline-block"></i>`).join("")}</div></div>`, { left: `${H.W - 260}px`, top: "1380px" });
hudEl("temp", `<div style="text-align:right;padding:16px 22px;border-radius:16px;background:rgba(10,10,14,.62);border:1.5px solid rgba(220,220,235,.18)"><div style="font:700 19px M;letter-spacing:.2em;color:${C.dim}">GAS IN THE CYLINDER</div><div id="tmp" style="font:800 52px M;margin-top:6px"></div><div id="tmpL" style="font:600 19px M;letter-spacing:.12em;color:${C.dim};margin-top:4px"></div></div>`, { left: `${H.W - 450}px`, top: "1300px" });
hudEl("car", `<div style="display:flex;gap:24px;align-items:flex-end"><div style="width:380px;height:236px;border-radius:18px;overflow:hidden;border:2px solid rgba(220,220,235,.35);box-shadow:0 10px 40px rgba(0,0,0,.6);background:#000"><img id="carimg" src="${crd.file}" style="width:100%;height:100%;object-fit:cover"/></div>
  <div style="padding-bottom:4px"><div style="font:600 20px M;letter-spacing:.2em;color:${C.dim}">FOUND IN</div><div style="font:800 34px M;color:${C.ink};margin-top:8px;max-width:540px">${crd.car}</div>
  <div id="carx" style="font:700 24px M;color:${C.amber};margin-top:10px;max-width:540px">6.5 L V12 · 770 PS · NO TURBOS</div><div style="font:500 15px M;color:${C.dim};margin-top:10px;max-width:540px;opacity:.8">Photo: ${crd.author} · ${crd.license} · Wikimedia Commons</div></div></div>`, { left: "60px", top: "1530px" });
hudEl("foot", `<div style="width:${H.W - 120}px;display:flex;justify-content:space-between;font:700 24px M;letter-spacing:.1em"><span style="color:${C.ink}">@orbitransfer</span><span style="color:${C.dim}">NOT AFFILIATED WITH ANY MAKER</span></div>`, { left: "60px", top: "1820px" });
await new Promise((r) => { const im = H.$("carimg"); if (im.complete) r(); else im.onload = im.onerror = r; });

// captions: [from, to, white, amber, section]
const CAP = [
  [0.2, T.iso, "The Lamborghini V12.", "12 cylinders. 8,500 rpm.", "FULL SPEED"],
  [T.iso, T.one[0], "Too fast to see.", "Slow it down. Take it apart.", "SLOWING DOWN"],
  [T.one[0], S0 - 0.2, "Start with ONE cylinder.", "One piston. One bang.", "ONE CYLINDER"],
  [S0 - 0.2, EV.io, "Slow motion.", "4 strokes, every 2 turns.", "SLOW MOTION"],
  [EV.io, EV.ic, "1 · INTAKE", "Air + fuel rush in.", "SLOW MOTION"],
  [EV.ic, EV.spark - 0.05, "2 · SQUEEZE", "Squeezed 11.8 to 1.", "SLOW MOTION"],
  [EV.spark - 0.05, EV.bang, "Spark…", "", "SLOW MOTION"],
  [EV.bang, EV.bang + 1.8, "BANG.", "3 · POWER", "SLOW MOTION"],
  [EV.bang + 1.8, EV.eo, "3 · POWER", "The blast shoves it down.", "SLOW MOTION"],
  [EV.eo, S1 + 0.2, "4 · EXHAUST", "Burnt gas out, into the hot pipe.", "SLOW MOTION"],
  [S1 + 0.2, A0, "That's one cylinder.", "Now add the next one…", "ONE CYLINDER"],
  [A0, ADDS[1].a, "Next: cylinder 12.", "The other side, not cylinder 2.", "2 OF 12"],
  [ADDS[1].a, ADDS[2].a, "Then cylinder 4.", "Left, right: the bangs take turns.", "3 OF 12"],
  [ADDS[2].a, ADDS[NADD - 1].a + 0.9, "@ADD", "Its own bang.", "@N"],
  [ADDS[NADD - 1].a + 0.9, T.power[0], "All 12. A bang every 60°.", "1-12-4-9-2-11-6-7-3-10-5-8", "12 OF 12"],
  [T.power[0], T.power[0] + 4.0, "Now speed it up.", "Every bang is still there.", "RUN-UP"],
  [T.power[0] + 4.0, T.pay, "Faster…", "…and faster.", "RUN-UP"],
  [T.pay, T.pay + 5, "Full power: 8,500 rpm.", "770 PS. No turbos.", "FULL POWER"],
  [T.pay + 5, T.pay + 10, "850 bangs every second.", "That's the V12 scream.", "FULL POWER"],
  [T.pay + 10, T.dur + 1, "Every bang, one cylinder.", "12 of them, every 2 turns.", "FULL POWER"],
];
function nAdded(t) { let n = 1; for (const q of ADDS) if (t >= q.a) n++; return n; }
function lastAdd(t) { let a = null; for (const q of ADDS) if (t >= q.a) a = q; return a; }
function captions(t) {
  hudShow("tag", clamp(t / 0.4)); let c = null; for (const q of CAP) if (t >= q[0] && t < q[1]) c = q;
  if (!c) { H.$("sect").textContent = ""; return; }
  const k = win(t, c[0], c[1], 0.18, 0.15); hudShow("cap", k, { transform: `translateY(${(1 - out(clamp((t - c[0]) / 0.3))) * -14}px)` });
  const la = lastAdd(t); H.$("c1").textContent = c[2] === "@ADD" ? `Cylinder ${la ? la.no : 1}.` : c[2]; H.$("c2").textContent = c[3];
  H.$("sect").textContent = c[4] === "@N" ? `${nAdded(t)} OF 12` : c[4];
  const big = c[2] === "BANG."; H.$("c1").style.fontSize = big ? `${lerp(150, 112, out(clamp((t - c[0]) / 0.5)))}px` : "68px"; H.$("c1").style.color = big ? C.amber : C.ink; }
function stats(t, th, thp, slowK) {
  const rpm = rpmAt(t); let nv = 0; for (let n = 1; n <= 12; n++) nv += heard(n, t) ? 1 : 0; const sm_ = slowK > 0.5;
  hudShow("rev", clamp((t - 0.3) / 0.4)); H.$("rpm").textContent = sm_ ? "SLOW MOTION" : `${(Math.round(rpm / 10) * 10).toLocaleString("en-US")} RPM`;
  const bps = rpm * nv / 120; H.$("bps").textContent = sm_ ? "" : `${bps < 10 ? bps.toFixed(1) : Math.round(bps)} BANGS / SECOND`;
  const f = clamp(rpm / 8500), n = Math.round(f * 36); [...H.$("bar").children].forEach((el, j) => { const c = j > 31 ? C.red : j > 24 ? C.amber : C.blue; el.style.background = j < n ? c : "#2a2a33"; el.style.boxShadow = j < n ? `0 0 12px ${c}` : "none"; });
  const wReal = rpm * 6, wPic = Math.abs(th - thp) * H.fps, slowBy = wReal / Math.max(1e-3, wPic);
  H.$("note").textContent = sm_ ? "ONE CYLINDER · ONE BANG" : slowBy > 1.5 ? `PICTURE SLOWED ${Math.round(slowBy)}× · SOUND REAL` : "EVERY FLASH = THE BANG YOU HEAR";
  hudShow("fire", sm_ ? 0 : clamp((t - 0.3) / 0.4));
  for (let no = 1; no <= 12; no++) { const cy = byNo[no], ph = (((th - cy.c.fire) % 720) + 720) % 720, on = heard(no, t), lit = on && ph < 50 ? 1 - ph / 50 : 0; const el = H.$("d" + no);
    el.style.background = lit ? C.amber : on ? "#4a4a56" : "#1c1c22"; el.style.boxShadow = lit ? `0 0 14px ${C.amber}` : "none"; } }
// the Deltic's gas panel: the temperature of the gas in cylinder 1 through its four strokes (petrol engine, approximate)
function gasTemp(pp) { const p = pp - 720;   // 0 = the bang (top dead centre)
  if (p < -140) return [40, "1 · INTAKE · AIR + FUEL IN"];
  if (p < -4) { const x = (p + 140) / 136; return [313 * Math.pow(1 + 10.8 * Math.pow(x, 1.8), 0.35) - 273, "2 · SQUEEZE · 11.8 : 1"]; }
  if (p < 0) return [470, "SPARK"];
  if (p < 40) return [lerp(470, 2200, out(p / 40)), "3 · BANG · BURNING"];
  if (p < 140) return [lerp(2200, 1000, (p - 40) / 100), "3 · POWER · EXPANDING"];
  return [lerp(1000, 780, clamp((p - 140) / 240)), "4 · EXHAUST · OUT"]; }
function temp(t, k) { hudShow("temp", k); if (k <= 0) return; const [g, l] = gasTemp(thTrue(t) - BASE); const el = H.$("tmp"); el.textContent = `≈ ${Math.round(g / 10) * 10} °C`; el.style.color = g > 1500 ? "#fff0c0" : g > 300 ? C.amber : C.blue; H.$("tmpL").textContent = l; }

// ---------------------------------------------------------------- camera: world-space framing round the engine (front = −x, left bank = −z)
const ENGC = V(0, 0.45, 0);
const orbit = (az, el, dist, tg = ENGC) => ({ p: tg.clone().add(V(-Math.cos(el) * Math.cos(az), Math.sin(el), -Math.cos(el) * Math.sin(az)).multiplyScalar(dist)), t: tg.clone() });
function blend(a, b, k, arc = 0) { const t = a.t.clone().lerp(b.t, k), p = a.p.clone().lerp(b.p, k); if (arc) p.add(p.clone().sub(t).normalize().multiplyScalar(arc * Math.sin(Math.PI * k))); return { p, t }; }
const newestC = (t) => { let tg = cylC(FEAT); for (let i = 0; i < NADD; i++) { const q = ADDS[i]; if (t < q.a) break; tg = tg.clone().lerp(cylC(byNo[q.no]), ease(clamp((t - q.a) / 0.6))); } return tg; };

H.frame("", async (t) => {
  const th = thAt(t), thp = thAt(t - 1 / H.fps), rpm = rpmAt(t), heat = heatAt(t);
  const slowK = win(t, S0 - 0.5, S1 + 0.5, 0.45, 0.5);
  // who is on screen (pop in with a little overshoot); the dressing (heads, covers, cams, intake, collectors) returns with all 12
  for (const cy of CY) setCyl(cy, clamp(visK(NO(cy), t), 0, 1.2));
  const dress = t < T.iso + 0.2 ? 1 - ease(clamp((t - T.iso + 0.25) / 0.45)) : popK(t, T.all - 0.2); setExtras(clamp(dress, 0, 1.2));
  { const rk = t < S0 ? popK(t, T.one[0] - 0.6) : 1 - ease(clamp((t - S1 - 0.4) / 0.4)); RUN.visible = rk > 0.002; if (RUN.visible) RUN.scale.setScalar(clamp(rk, 0.002, 1.2)); }
  const since = E.update(th, clamp(rpm / 8500), 0.85 * heat * (1 - slowK * 0.85), thp, true); E.setFlame(0, 0);
  E.updateMatrixWorld(true);
  if (slowK < 1) { const D = Math.max(20, 1.15 * Math.abs(th - thp)); for (const cy of CY) { if (!heard(NO(cy), t) || (slowK > 0 && cy === FEAT)) continue; const p = (((th - cy.c.fire) % 720) + 720) % 720, f = p < 4 * D ? Math.exp(-p / D) : 0; if (f <= 0.01) continue;
    cy.burn.material.color.copy(cFlame).lerp(cHot, clamp(p / (2 * D))).multiplyScalar(1.5); cy.burn.material.opacity = Math.max(cy.burn.material.opacity, 0.85 * f); cy.flash.material.opacity = Math.max(cy.flash.material.opacity, 0.95 * f); cy.flash.scale.set(1 + 0.5 * f, 0.45 + 0.4 * f, 1 + 0.5 * f); } }
  // each new cylinder glows as it arrives
  for (const q of ADDS) { const cy = byNo[q.no], nw = t > q.a ? Math.exp(-(t - q.a) / 0.4) : 0; if (nw > 0.02) cy.burn.material.opacity = Math.max(cy.burn.material.opacity, 0.35 * nw); }
  pipeSee(slowK); let fx = { fl: 0, p: 0 };
  if (slowK > 0) fx = slowFX(t, th, slowK); else { for (const p of [AIR, CHG, EXH, SPK]) { p.clear(); p.commit(); } core.material.opacity = 0; shock.material.opacity = 0; fill.intensity = 0; }
  // every bang kicks the engine on its mounts; the last cylinder to fire lights its corner of the lab (slow phases)
  { const kick = slowK > 0.5 ? fx.fl * 0.6 : Math.exp(-since / 0.035) * (rpm < 2000 ? 1 : 0.25); holder.position.y = 0.42 + kick * 0.004; holder.rotation.z = kick * 0.008; }
  let bp = 1e9, bc = null; if (slowK <= 0) for (const cy of CY) { if (!heard(NO(cy), t)) continue; const p = (((th - cy.c.fire) % 720) + 720) % 720; if (p < bp) { bp = p; bc = cy; } }
  if (bc) { bangL.position.copy(cylC(bc)); bangL.intensity = (rpm < 2000 ? 2.6 : 1.8) * Math.exp(-bp / Math.max(30, 1.15 * Math.abs(th - thp))); } else bangL.intensity = 0;
  // ---- camera
  const fc = cylC(FEAT);
  const A = orbit(0.62 + 0.18 * Math.sin(t * 0.21), 0.5, 1.45);              // the 3/4 hero view: front-left, above
  const close = (k) => orbit(0.14 + 0.1 * k, 0.16, lerp(0.62, 0.54, k), fc.clone().add(V(0, 0.02, 0))); // cylinder 1 from the FRONT (Deltic): the V's cross-section, runner inside, header outside
  let P, fov = 40;
  if (t < T.iso) { const k = ease(prog(t, 0, T.iso)); P = orbit(0.62 + 0.2 * k, 0.4, lerp(1.32, 1.18, k)); }
  else if (t < S1 + 0.6) { const k0 = ease(prog(t, T.iso, T.one[0] + 0.6)), c = close(ease(prog(t, T.one[0], S1))); P = blend(orbit(0.82, 0.4, 1.18), c, k0, 0.2);
    if (t > EV.bang - 0.02 && t < EV.bang + 1.5) { const bt = t - EV.bang, sh = Math.exp(-bt / 0.25) * 0.006; P.p.add(V(Math.sin(t * 93) * sh, Math.sin(t * 71) * sh, Math.sin(t * 57) * sh)); } }
  else if (t < T.all) { // follow each new cylinder, pulling back as the engine fills up
    const u = ease(prog(t, S1 + 0.6, ADDS[NADD - 1].a + 0.6)), tg = newestC(t).lerp(ENGC, 0.35 + 0.5 * u);
    const Q = orbit(lerp(1.1, 0.7, u), lerp(0.34, 0.46, u), lerp(0.55, 1.18, Math.pow(u, 0.8)), tg); P = t < S1 + 1.8 ? blend(close(1), Q, ease(prog(t, S1 + 0.6, S1 + 1.8)), 0.15) : Q; }
  else { const k = ease(prog(t, T.all, T.all + 2)); const orb = 0.6 * smooth(prog(t, T.power[0], T.dur)); P = blend(orbit(0.7, 0.46, 1.18), orbit(0.62 + orb, lerp(0.46, 0.38, smooth(prog(t, T.pay, T.dur))), lerp(1.18, 1.02, smooth(prog(t, T.power[0], T.dur)))), k);
    const sh = clamp((rpm - 6000) / 2500) * 0.0035; P.p.add(V(Math.sin(t * 61) * sh, Math.sin(t * 47) * sh, 0)); }
  if (t < T.iso) { const sh = 0.003; P.p.add(V(Math.sin(t * 61) * sh, Math.sin(t * 47) * sh, 0)); }
  if (window.THUMB && window.DBG) { const c = JSON.parse(window.DBG[0]); P = orbit(c[0], c[1], c[2], c[3] ? fc.clone().add(V(0, c[3], 0)) : ENGC); fov = c[4] || fov; }   // thumbnails: a closer hero camera
  H.cam.up.set(0, 1, 0); H.cam.near = 0.01; H.cam.far = 60; look(P.p, P.t, fov); H.cam.setViewOffset(H.W, H.HH, 0, H.HH * 0.1, H.W, H.HH);
  glow.material.opacity = 0.6 + 0.8 * heat;
  const dth = Math.abs(th - thp); H.trail.enabled = dth > 25; H.trailSteps = dth > 25 ? 2 : 0; H.trailDt = 0.15 / H.fps / 2;
  H.bloom.strength = 0.18 + fx.fl * 0.3 + heat * 0.08; H.grade.uniforms.uCA.value = 0.0012 + fx.fl * 0.003; H.grade.uniforms.uVig.value = 0.38;
  // ---- HUD
  captions(t); stats(t, th, thp, slowK); temp(t, slowK > 0.5 ? win(t, S0, S1 + 0.3, 0.3, 0.3) : 0);
  hudShow("car", 1); hudShow("foot", 1);
});
await H.ready();
