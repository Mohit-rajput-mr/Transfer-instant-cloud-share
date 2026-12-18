// RAM 1500 TRX — Engine Lab look, same structure as the Hellcat film (same supercharged 6.2 L HEMI family), but THIS truck's own
// run (owner 2026-12-18): full power → ONE cylinder, its four strokes in slow motion → the other 7 added → all 8 → lumpy idle →
// launch on dirt (full-time 4WD) → 1st, 2nd → in 3rd the truck leaves a crest: the unloaded wheels let the revs flare, Jump
// Detection trims the torque (flashes go soft, the revs are held), it lands in gear and the torque comes back → 4th → lift-off.
// Picture and sound share ONE clock (trx_sound.py → sync.json); the supercharger's rotors turn from the same θ, so the whine you
// hear is the rotors you see. km/h = the truck's speed from the same clock (3.55 axle, 35-inch tyres; held while airborne).
// Not affiliated with any maker.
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
const thAt = (t) => atR(SY.phi, t, SY.FS), thTrue = thAt, rpmAt = (t) => atR(SY.rpm, t, 50), loadAt = (t) => atR(SY.load, t, 50);
const TOPR = 6200, SG = -1;   // the hero side: the driver's bank (+z), where cylinder 1 is
const S0 = T.slow[0], S1 = T.slow[1], EV = SY.ev, BASE = SY.base;
const ADDS = T.adds.map(([no, a]) => ({ no, a })), A0 = ADDS[0].a, NADD = ADDS.length;
// heat (header glow, the red-hot look) follows the rpm with a lag, integrated once at 50 Hz
const HEAT = []; { let h = 0.9; for (let q = 0; q < SY.rpm.length; q++) { const rn = clamp((SY.rpm[q] - 700) / 5500); h += (rn * rn * 1.1 - h) * 0.02 * (rn * rn > h ? 1.2 : 0.35); HEAT.push(0.8 * clamp(h)); } }   // a 15 s pull: the cast manifolds reach a dull orange, not white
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
const DEF = ENGINES.hellcat;   // the same supercharged 6.2 L HEMI as the Hellcat (engines.js from the Mustang film: rodX position fixes)
const E = buildEngine(DEF); const holder = new THREE.Group(); holder.add(E); scene.add(holder);
const U = E.userData, CY = U.cyls, R = U.R, rr = U.r, ll = U.l, DECK = U.deck;
E.update(0, 0, 0); E.updateMatrixWorld(true);
let K2; { const b = new THREE.Box3().setFromObject(E), s = b.getSize(V(0, 0, 0)), c = b.getCenter(V(0, 0, 0)); const pv = U.pivot(); const P = pv.reduce((q, v) => q.add(v), V(0, 0, 0)).multiplyScalar(1 / pv.length);
  K2 = 0.62 / Math.max(s.x, s.y * 1.1, s.z); E.scale.setScalar(K2); E.position.set(-P.x * K2, -c.y * K2, -P.z * K2); }
holder.position.y = 0.42;
const NO = (cy) => cy.c.no;                       // the cylinder's number on the engine (odd: driver's bank, even: passenger's, front to back)
const byNo = {}; for (const cy of CY) byNo[NO(cy)] = cy;
const FEAT = byNo[1];
// every bang: a hot amber flash in its combustion chamber, drawn over the covers so each bang can be followed in turn (owner: no bang may look skipped)
for (const cy of CY) { const m = cy.flash.material; m.color.setRGB(1.0, 0.62, 0.22).multiplyScalar(3.2); m.depthTest = false; cy.flash.renderOrder = 10; }
// brand in the world 2: the OrbiTransfer mark on the face of the front timing gear (turns with the crank)
if (MARK) { const xs = CY.map((c) => c.c.x), xmin = Math.min(...xs) - R * 1.6; const disc = new THREE.Mesh(new THREE.CircleGeometry(R * 0.78, 48), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture((() => { const c = document.createElement("canvas"); c.width = c.height = 256; const g = c.getContext("2d"); g.fillStyle = "#16171b"; g.beginPath(); g.arc(128, 128, 128, 0, 7); g.fill(); g.drawImage(MARK, 40, 40, 176, 176); return c; })()), transparent: true }));
  disc.material.map.colorSpace = THREE.SRGBColorSpace; disc.rotation.y = -Math.PI / 2; disc.position.set(xmin - R * 0.34, 0, 0); U.crankObjs[0].spin.add(disc); }
const wpos = (o) => o.getWorldPosition(V(0, 0, 0));
const GHOST_ROTOR = new THREE.MeshStandardMaterial({ color: 0xd8dde3, metalness: 0.95, roughness: 0.25, transparent: true, opacity: 0.5, depthWrite: false });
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
// no bang point light (Mustang film root cause: its specular hot spot overflowed the half-float target → NaN frames); kept unadded
const bangL = new THREE.PointLight(0xffa850, 0, 0.3, 2);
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
// slow motion labels (owner 2026-12-14): which pipe brings the fresh air + fuel in, which takes the burnt gas out
H.callouts({ inl: ["AIR + FUEL IN", "#5bc0ff", "pushed in by the supercharger"], exh: ["BURNT GAS OUT", "#ff8a3a", "hot exhaust, out to the pipe"], sc: ["SUPERCHARGER", "#e8e8ee", "the whine you hear"] });
const scr = (v) => { const p = v.clone().project(H.cam); return [((p.x + 1) / 2) * H.W, ((1 - p.y) / 2) * H.HH]; };
function labels(t) { if (window.THUMB) return;
  const a = S0 + 0.3, b = S1 - 0.1; if (t < a - 0.1 || t > b + 0.4) return;
  const ai = local(FEAT, ...inPath.getPoint(0.12).toArray()), ae = local(FEAT, ...exPath.getPoint(0.5).toArray());
  const [ix, iy] = scr(ai), [ex, ey] = scr(ae);
  H.callout("inl", t, a, b, ai, clamp(ix - 60, 240, H.W - 240), clamp(iy - 230, 330, H.HH - 600));
  H.callout("exh", t, a + 0.25, b, ae, clamp(ex + 40, 240, H.W - 240), clamp(ey + 260, 330, H.HH - 600)); }
const ROT = U.blowerRotors ?? E.userData.blowerRotors;
function scLabel(t) { if (window.THUMB) return; const a = T.launch[0] - 0.6, b = T.go - 0.2; if (t < a - 0.1 || t > b + 0.4 || !ROT) return; const p = wpos(ROT[0]); const [x, y] = scr(p);
  H.callout("sc", t, a, b, p, clamp(x + 120, 240, H.W - 240), clamp(y - 260, 470, H.HH - 600)); }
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
  const sk = t >= EV.spark - 0.02 && t < EV.bang + 0.25; for (const sp of [FEAT.spark, FEAT.spark2]) if (sp) { sp.visible = sk && k > 0; sp.material.opacity = 0.75 + 0.25 * Math.sin(t * 173); sp.scale.setScalar(R * (0.9 + 0.5 * Math.abs(Math.sin(t * 97)))); }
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
// gear changes: the engine keeps firing while the rpm falls, at part load (== v12_sound.py shift_load: the bangs are softer, the
// flashes dimmer), and the exhaust pops (flames at the tail pipes)
// the throttle load of each firing (the SAME curve the sound used: sync.json load): flashes are as bright as the bangs are loud
const fireLoad = (t, p, rpm) => 0.35 + 0.65 * loadAt(t - p / Math.max(1, rpm * 6));
const popAt = (t) => { let v = 0; for (const [q, g] of T.pops) if (t >= q) v = Math.max(v, g * Math.exp(-(t - q) / 0.045)); return v; };
function setCyl(cy, s) { const on = s > 0.002; for (const o of [cy.bore, cy.thr]) { o.visible = on; if (on) o.scale.setScalar(Math.max(0.002, s)); } }
function setExtras(s) { for (const o of U.extras) { o.visible = s > 0.002; if (o.visible) o.scale.setScalar(Math.max(0.002, s)); } }

// ---------------------------------------------------------------- HUD (Engine Lab style)
const C = { ink: "#f2f2f4", dim: "#9a9aa6", amber: "#ffb347", red: "#ff4a3a", blue: "#5b9bff" };
const crd = CRED.trx;
hudEl("rev", `<div style="width:${H.W - 220}px"><div style="display:flex;justify-content:space-between;font:700 22px M;letter-spacing:.16em;color:${C.dim}"><span style="white-space:nowrap"></span><span style="white-space:nowrap"><span id="gear" style="color:${C.amber};font:800 32px M;margin-right:24px"></span><span id="rpm" style="color:${C.ink};font:800 32px M"></span><span id="kmh" style="display:none;color:${C.blue};font:800 32px M;margin-left:26px;padding-left:26px;border-left:3px solid rgba(255,255,255,.35)"></span></span></div>
  <div id="bar" style="display:flex;gap:6px;margin-top:10px">${Array.from({ length: 36 }, () => '<i style="flex:1;height:14px;border-radius:3px;background:#2a2a33"></i>').join("")}</div>
  <span id="bps" style="display:none"></span><div id="note" style="margin-top:14px;font:800 26px M;letter-spacing:.14em;height:32px;text-shadow:0 0 10px #000,0 2px 6px #000"></div></div>`, { left: "110px", top: "345px" });
hudEl("fire", `<div style="text-align:right"><div style="display:grid;grid-template-columns:repeat(4,18px);gap:9px;justify-content:end;margin-top:10px">${[1, 3, 5, 7, 2, 4, 6, 8].map((n) => `<i id="d${n}" style="width:18px;height:18px;border-radius:50%;background:#2a2a33;display:inline-block"></i>`).join("")}</div></div>`, { left: `${H.W - 260}px`, top: "1380px" });
hudEl("car", `<div style="display:flex;gap:24px;align-items:flex-end"><div style="width:500px;height:300px;border-radius:18px;overflow:hidden;border:2px solid rgba(220,220,235,.35);box-shadow:0 10px 40px rgba(0,0,0,.6);background:#000"><canvas id="carcv" width="1000" height="600" style="width:100%;height:100%"></canvas></div>
  <div style="padding-bottom:4px"><div style="font:800 34px M;color:${C.ink};margin-top:8px;max-width:420px">${crd.car}</div>
  ${crd.credit === false ? "" : `<div style="font:500 15px M;color:${C.dim};margin-top:10px;max-width:540px;opacity:.8">Photo: ${crd.author} · ${crd.license} · Wikimedia Commons</div>`}</div></div>`, { left: "60px", top: "1480px" });
hudEl("foot", `<div style="width:${H.W - 120}px;display:flex;justify-content:space-between;font:700 24px M;letter-spacing:.1em"><span style="color:${C.ink}">@orbitransfer</span><span style="color:${C.dim}">NOT AFFILIATED WITH ANY MAKER</span></div>`, { left: "60px", top: "1820px" });
// ---------------------------------------------------------------- the truck card: our own side-view drawing, run by the same clock
// real proportions (m): 5.92 long, 3.69 wheelbase, 2.06 high, 35-inch (0.889 m) tyres. Distance = ∫ km/h; the crest and the flight
// are placed so the truck leaves the lip at T.air[0] and lands at T.air[1] (ballistic: lip 1.0 m, up 4.8 m/s → ~2.2 m high).
const TRK = (() => { const n = SY.kmh.length, d = new Float32Array(n); for (let i = 1; i < n; i++) d[i] = d[i - 1] + SY.kmh[i] / 3.6 / 50; return d; })();
const dAt = (t) => atR(TRK, t, 50), XL = dAt(T.air[0]), XE = dAt(T.air[1]), FL = T.air[1] - T.air[0], LIP = 1.0, VY = (0.5 * 9.81 * FL * FL - LIP) / FL;
const ground = (x) => { const u = x - XL; if (u < -9 || u > XE - XL + 6) return 0; if (u <= 0) { const q = (u + 9) / 9; return LIP * q * q; } const q = Math.min(1, u / (XE - XL)); return LIP * (1 - q) * (1 - q) * 0.0; };
const truckY = (t) => { if (t >= T.air[0] && t < T.air[1]) { const u = t - T.air[0]; return LIP + VY * u - 4.905 * u * u; } return ground(dAt(t)); };
// wheel angle, integrated once at 50 Hz (deterministic for chunked renders): rolling = distance / radius; airborne = the engine's
// speed through the gear and axle (the free wheels spin up, then Jump Detection pulls them back)
const WHA = (() => { const n = SY.kmh.length, w = new Float32Array(n); for (let i = 1; i < n; i++) { const t = i / 50; let gn = 1; for (const [a, k] of T.gears) if (t >= a) gn = k;
  const air = t >= T.air[0] && t < T.air[1], v = air ? SY.rpm[i] / ([4.71, 3.14, 2.10, 1.67][gn - 1] * 3.55) / 60 * 2 * Math.PI : SY.kmh[i] / 3.6 / 0.4445; w[i] = w[i - 1] + v / 50; } return w; })();
function drawTruck(t) {
  const cv = H.$("carcv"), g = cv.getContext("2d"), W = cv.width, Hh = cv.height, px = 92, x0 = dAt(t), yT = truckY(t);
  const kmh = atR(SY.kmh, t, 50), rpm = rpmAt(t); let gn = 0; for (const [a, n] of T.gears) if (t >= a) gn = n;
  const air = t >= T.air[0] && t < T.air[1], WH = atR(WHA, t, 50); void kmh; void rpm; void gn;
  const camY = 0.3 * yT, X = (x) => W * 0.5 + (x - x0 + 1.85) * px, Y = (y) => Hh * 0.74 - (y - camY) * px;
  const sky = g.createLinearGradient(0, 0, 0, Hh); sky.addColorStop(0, "#1b2330"); sky.addColorStop(1, "#3a3128"); g.fillStyle = sky; g.fillRect(0, 0, W, Hh);
  // far hills (parallax) and the dirt track
  g.fillStyle = "#2a2a2e"; g.beginPath(); g.moveTo(0, Hh); for (let i = 0; i <= 40; i++) { const xx = i / 40 * W, w = (xx / px + x0 * 0.15); g.lineTo(xx, Hh * 0.52 - 30 * Math.sin(w * 0.11) - 16 * Math.sin(w * 0.37)); } g.lineTo(W, Hh); g.fill();
  g.fillStyle = "#6b5640"; g.beginPath(); g.moveTo(0, Hh); for (let i = 0; i <= 120; i++) { const xx = i / 120 * W, wx = x0 + (xx - W * 0.42) / px; g.lineTo(xx, Y(ground(wx))); } g.lineTo(W, Hh); g.fill();
  g.fillStyle = "rgba(0,0,0,.25)"; for (let k = Math.floor(x0 - 12); k < x0 + 14; k++) { const r = Math.sin(k * 12.9898) * 43758.5; if (r - Math.floor(r) < 0.55) continue; g.fillRect(X(k), Y(ground(k)) + 6 + (r * 7 % 14), 6, 3); }   // stones, moving with the road
  // dust: thrown by the tyres at the launch and the landing
  // puffs spawned every 1/30 s while the tyres dig (a pure function of t: the same picture on every render machine)
  const kickAt = (q) => (q >= T.go && q < T.go + 1.6) ? 1 - (q - T.go) / 1.6 : (q >= T.air[1] && q < T.air[1] + 1.0) ? 1 - (q - T.air[1]) : 0;
  for (let j = Math.floor((t - 1.4) * 30); j <= Math.floor(t * 30); j++) { const q = j / 30, kq = kickAt(q), a = t - q; if (kq <= 0 || a < 0) continue;
    for (let i = 0; i < 3; i++) { const h1 = hsh(j * 3 + i, 31), h2 = hsh(j * 3 + i, 32), xs = dAt(q) - (i % 2 ? 0.4 : 4.1);
      g.fillStyle = `rgba(170,140,105,${0.5 * kq * (1 - a / 1.4)})`; g.beginPath(); g.arc(X(xs + (-2 - 6 * h1) * a), Y(ground(xs) + (1 + 3 * h2 * kq) * a - 2 * a * a), 6 + 26 * a, 0, 7); g.fill(); } }
  // shadow on the ground under a flying truck
  if (yT > ground(x0) + 0.05) { const gy = Y(ground(x0 - 1.8)); g.fillStyle = `rgba(0,0,0,${0.35 / (1 + yT)})`; g.beginPath(); g.ellipse(X(x0 - 1.8), gy + 2, 3.2 * px, 8, 0, 0, 7); g.fill(); }
  // the truck (rear axle at x0 − 3.69, front at x0); pitch: nose up off the lip, level, a dip on landing
  const pit = air ? 0.09 * (1 - 2 * (t - T.air[0]) / FL) : (t >= T.air[1] && t < T.air[1] + 0.6 ? -0.05 * Math.exp(-(t - T.air[1]) / 0.12) * Math.cos((t - T.air[1]) * 16) : (t >= T.go && t < T.go + 1 ? 0.025 * Math.sin(Math.PI * (t - T.go)) : 0));
  const sq = t >= T.air[1] && t < T.air[1] + 0.5 ? 0.12 * Math.exp(-(t - T.air[1]) / 0.1) : 0, ext = air ? 0.1 : 0;   // suspension: compresses on landing, droops in the air
  g.save(); g.translate(X(x0 - 1.85), Y(yT + 0.4445)); g.rotate(-pit); g.scale(px, -px);
  const P = (pts, col) => { g.fillStyle = col; g.beginPath(); pts.forEach(([a, b], i) => (i ? g.lineTo(a, b) : g.moveTo(a, b))); g.closePath(); g.fill(); };
  const by = 0.22 - sq + ext * 0.4;   // body height above the axles
  g.save(); g.translate(0, by);
  P([[-3.15, 0.15], [-3.2, 0.95], [-1.0, 0.98], [-0.95, 1.62], [-0.55, 1.62], [0.6, 1.62], [1.15, 1.02], [2.55, 0.92], [2.85, 0.75], [2.9, 0.15]], "#3a3d42");   // bed, cab, hood
  P([[-3.25, 0.95], [-0.98, 0.98], [-0.98, 1.0], [-3.25, 0.98]], "#222");
  P([[1.25, 1.05], [2.3, 0.96], [2.3, 1.0], [1.3, 1.1]], "#1b1c1f");                        // hood scoop
  P([[-0.82, 1.0], [-0.72, 1.52], [0.05, 1.52], [0.05, 1.0]], "#9db6c9"); P([[0.15, 1.0], [0.15, 1.52], [0.52, 1.52], [1.0, 1.02]], "#9db6c9");   // windows
  P([[2.78, 0.35], [2.92, 0.35], [2.92, 0.7], [2.78, 0.74]], "#111"); P([[2.8, 0.72], [2.92, 0.72], [2.9, 0.8], [2.72, 0.83]], "#f0e6c8");          // grille + lamp
  P([[-3.2, 0.5], [-3.1, 0.5], [-3.1, 0.75], [-3.2, 0.75]], "#c0302a");                       // tail lamp
  g.fillStyle = "#111"; for (const ax of [-1.85, 1.84]) { g.beginPath(); g.arc(ax, -by + 0.05, 0.6, 0, Math.PI); g.fill(); }   // black fender flares
  g.fillStyle = "#555a60"; g.fillRect(-3.25, 0.12, 6.2, 0.06);
  g.restore();
  for (const ax of [-1.85, 1.84]) { g.save(); g.translate(ax, -ext * 0.6 - (ground(x0 - 1.85 + ax) - ground(x0 - 1.85)) * 0); g.fillStyle = "#121214"; g.beginPath(); g.arc(0, 0, 0.4445, 0, 7); g.fill();
    g.fillStyle = "#2b2c30"; for (let k = 0; k < 14; k++) { const a = -WH + k * Math.PI / 7; g.fillRect(Math.cos(a) * 0.4 - 0.03, Math.sin(a) * 0.4 - 0.03, 0.06, 0.06); }   // tread blocks: you can see them spin
    g.fillStyle = "#6e7176"; g.beginPath(); g.arc(0, 0, 0.24, 0, 7); g.fill(); g.strokeStyle = "#2a2b2e"; g.lineWidth = 0.04; for (let k = 0; k < 5; k++) { const a = -WH + k * 1.2566; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a) * 0.23, Math.sin(a) * 0.23); g.stroke(); } g.restore(); }
  g.restore(); }

const sm_vis = (k) => 1 - clamp(k * 2);   // the rev bar steps aside in slow motion
// gear readout: after lift-off the box is in neutral (GEAR N): the revs fall to idle while the car coasts on
function stats(t, th, thp, slowK) {
  const rpm = rpmAt(t); let nv = 0; { let g = 0; for (const [a, n] of T.gears) if (t >= a) g = n; H.$("gear").textContent = g && t < T.lift ? `GEAR ${g}` : t >= T.lift + 0.25 && t < T.dur ? "GEAR N" : ""; } for (let n = 1; n <= 8; n++) nv += heard(n, t) ? 1 : 0; const sm_ = slowK > 0.5;
  hudShow("rev", sm_vis(slowK)); H.$("rpm").textContent = sm_ ? "" : `${(Math.round(rpm / 10) * 10).toLocaleString("en-US")} RPM`;
  // road speed (owner 2026-12-15): from the same clock — rpm ÷ (gear × final drive) × tyre, 0 until the brake is released
  { const kv = !sm_ && t >= T.lope[0] - 0.6, ke = H.$("kmh"); ke.style.display = kv ? "inline-block" : "none"; ke.textContent = kv ? `${Math.round(atR(SY.kmh, t, 50))} KM/H` : ""; }
  const bps = rpm * nv / 120; H.$("bps").textContent = "" &&  `${bps < 10 ? bps.toFixed(1) : Math.round(bps)} BANGS / SECOND`;
  const f = clamp(rpm / TOPR), n = Math.round(f * 36); [...H.$("bar").children].forEach((el, j) => { const c = j > 31 ? C.red : j > 24 ? C.amber : C.blue; el.style.background = j < n ? c : "#2a2a33"; el.style.boxShadow = j < n ? `0 0 12px ${c}` : "none"; });
  const wReal = rpm * 6, wPic = Math.abs(th - thp) * H.fps, slowBy = wReal / Math.max(1e-3, wPic);
  // the jump (Jump Detection): a state tag on the rev bar while the truck flies, then "LANDED"
  const na = H.$("note"); void slowBy;
  if (t >= T.air[0] && t < T.air[1]) { na.textContent = "AIRBORNE · TORQUE TRIMMED"; na.style.color = C.amber; }
  else if (t >= T.air[1] && t < T.air[1] + 1.2) { na.textContent = "LANDED · IN GEAR"; na.style.color = C.ink; }
  else if (t >= T.go - 0.1 && t < T.go + 1.6) { na.textContent = "4WD LAUNCH · ALL FOUR TYRES"; na.style.color = C.dim; }
  else na.textContent = "";
  hudShow("fire", sm_ ? 0 : clamp((t - 0.3) / 0.4));
  for (let no = 1; no <= 8; no++) { const cy = byNo[no], ph = (((th - cy.c.fire) % 720) + 720) % 720, on = heard(no, t), lit = on && ph < 50 ? (1 - ph / 50) * fireLoad(t, ph, rpm) : 0; const el = H.$("d" + no);
    el.style.background = lit ? C.amber : on ? "#4a4a56" : "#1c1c22"; el.style.boxShadow = lit ? `0 0 14px ${C.amber}` : "none"; } }
// ---------------------------------------------------------------- camera: world-space framing round the engine (front = −x, left bank = −z)
const ENGC = V(0, 0.45, 0);
const orbit = (az, el, dist, tg = ENGC) => ({ p: tg.clone().add(V(-Math.cos(el) * Math.cos(az), Math.sin(el), -Math.cos(el) * Math.sin(az)).multiplyScalar(dist)), t: tg.clone() });
function blend(a, b, k, arc = 0) { const t = a.t.clone().lerp(b.t, k), p = a.p.clone().lerp(b.p, k); if (arc) p.add(p.clone().sub(t).normalize().multiplyScalar(arc * Math.sin(Math.PI * k))); return { p, t }; }
// adds: the camera glides to each slot just before its cylinder pops in — down the left bank from the front-left, then over the
// front to the right bank (seen from the front-right), so every new piston comes into view on its own side and fires
const sideAz = (no) => (no % 2 ? -1.0 : 1.0);   // odd: driver's bank (+z) seen from that side
// camera moves blend the ORBIT parameters (azimuth, elevation, distance, target), never the positions: a swing round the
// engine then stays at its distance instead of cutting through it
const toP = (q) => orbit(q.az, q.el, q.d, q.tg);
const mixP = (a, b, k) => ({ az: lerp(a.az, b.az, k), el: lerp(a.el, b.el, k), d: lerp(a.d, b.d, k), tg: a.tg.clone().lerp(b.tg, k) });
function addCam(t) { let tg = cylC(FEAT), az = SG * 0.24; for (const q of ADDS) { const k = ease(clamp((t - (q.a - 0.5)) / 0.8)); if (k <= 0) break; tg = tg.clone().lerp(cylC(byNo[q.no]), k); az = lerp(az, sideAz(q.no), k); }
  const u = ease(prog(t, S1 + 0.6, ADDS[NADD - 1].a + 0.8)); return { az, el: lerp(0.34, 0.5, u), d: lerp(0.6, 0.98, Math.pow(u, 0.8)), tg: tg.lerp(ENGC, 0.25 + 0.45 * u) }; }

// motion blur: the afterimage pass becomes a running average of the sub-frames (old·(1−w) + new·w, w = 1/(k+1))
H.trail.compFsMaterial.fragmentShader = `uniform float damp; uniform sampler2D tOld; uniform sampler2D tNew; varying vec2 vUv; void main(){ gl_FragColor = mix(texture2D(tOld, vUv), texture2D(tNew, vUv), damp); }`;
H.trail.compFsMaterial.needsUpdate = true;
const FR = { t: 0, n: 0, dt: 1 };
// the jump: the engine rides with the truck — up off the crest (nose a little high), down, then the landing compresses its mounts
const [JA, JB] = T.air, JL = JB - JA;
const jumpY = (t) => { if (t >= JA && t < JB) { const u = (t - JA) / JL; return 0.05 * 4 * u * (1 - u); } if (t >= JB && t < JB + 0.8) { const x = t - JB; return -0.016 * Math.exp(-x / 0.12) * Math.cos(x * 22); } return 0; };
const jumpP = (t) => { if (t >= JA && t < JB) { const u = (t - JA) / JL; return 0.05 * (1 - 2 * u) * Math.sin(Math.PI * Math.min(1, u * 3)); } if (t >= JB && t < JB + 0.8) { const x = t - JB; return 0.03 * Math.exp(-x / 0.15) * Math.sin(x * 18); } return 0; };
const SPIN0 = T.go, SPIN1 = T.lift + 1.5;   // the turntable turns the engine one full 360° from the launch through the gears
H.frame("", async (ts) => {
  if (H.trailSteps === 0) {   // the frame's first call: how many sub-frames the crank's sweep over a 180° shutter needs (one per ~45°, at most 8)
    FR.t = ts; const sweep = 0.5 * Math.abs(thAt(ts) - thAt(ts - 1 / H.fps)); FR.n = window.THUMB ? 0 : Math.min(8, Math.round(sweep / 45)); FR.dt = 0.5 / H.fps / Math.max(1, FR.n);
    H.trail.enabled = FR.n > 0; H.trailSteps = FR.n; H.trailDt = FR.dt; H.trail.uniforms.damp.value = 1; H.bloom.enabled = true;
  } else { const i = Math.round((FR.t - ts) / FR.dt); H.trail.uniforms.damp.value = 1 / (FR.n - i + 1); H.bloom.enabled = i === 0; }   // bloom only on the frame's last pass (the earlier ones are only averaged)
  const t = ts, tF = FR.t;   // t: this sub-frame (moving parts, camera); tF: the frame (bang flashes, HUD)
  const th = thAt(t), thp = thAt(t - 1 / H.fps), rpm = rpmAt(t), heat = heatAt(t), thF = thAt(tF), thpF = thAt(tF - 1 / H.fps), rpmF = rpmAt(tF);
  const slowK = win(t, S0 - 0.5, S1 + 0.5, 0.45, 0.5);
  // who is on screen (pop in with a little overshoot); the dressing (heads, covers, cams, intake, collectors) returns with all 12
  for (const cy of CY) setCyl(cy, clamp(visK(NO(cy), t), 0, 1.2));
  const dress = t < T.iso + 0.2 ? 1 - ease(clamp((t - T.iso + 0.25) / 0.45)) : popK(t, T.all - 0.2); setExtras(clamp(dress, 0, 1.2));
  { const rk = t < S0 ? popK(t, T.one[0] - 0.6) : 1 - ease(clamp((t - S1 - 0.4) / 0.4)); RUN.visible = rk > 0.002; if (RUN.visible) RUN.scale.setScalar(clamp(rk, 0.002, 1.2)); }
  const since = E.update(th, clamp(rpm / TOPR), 0.85 * heat * (1 - slowK * 0.85), thp, true); { const pv = popAt(tF); E.setFlame(pv, Math.floor(tF * 50)); }
  if (U.blowerShells) { const w = Math.abs(th - thp) * 2.36 * 5 / 360;   // rotor lobes passing per frame
    const b = clamp((w - 1.5) / 4); U.blowerShells.forEach((sh) => (sh.material.opacity = 0.22 * b)); U.blowerRotors.forEach((ro) => { ro.material = b > 0.6 ? GHOST_ROTOR : ro.userData.m0 ?? (ro.userData.m0 = ro.material); }); }
  E.updateMatrixWorld(true);
  // at speed many bangs land in one frame (17 at 8,500 rpm): each flash is then fainter and smaller, so the blurred pistons stay visible
  const bpf = Math.abs(thF - thpF) / (720 / CY.length), qf = 1 / (1 + Math.max(0, bpf - 1) / 1.6);   // V8: a bang every 90°
  if (slowK < 1) { const dF = Math.abs(thF - thpF), D = Math.max(12, 0.2 * dF); for (const cy of CY) { if (!heard(NO(cy), tF) || (slowK > 0 && cy === FEAT)) continue; const p = (((thF - cy.c.fire) % 720) + 720) % 720, f = p < dF + 3 * D ? (p < dF ? 1 : Math.exp(-(p - dF) / D)) * fireLoad(tF, p, rpmF) : 0; if (f <= 0.01) continue;   // full on the frame it fired, then gone within ~a frame
    cy.burn.material.color.copy(cFlame).lerp(cHot, clamp(p / (2 * D))).multiplyScalar(1.5); cy.burn.material.opacity = Math.max(cy.burn.material.opacity, 0.85 * f * Math.sqrt(qf)); cy.flash.material.opacity = Math.max(cy.flash.material.opacity, 0.95 * f * qf); const sc = 0.6 + 0.4 * qf; cy.flash.scale.set((1 + 0.5 * f) * sc, (0.45 + 0.4 * f) * sc, (1 + 0.5 * f) * sc); } }
  // each new cylinder glows as it arrives
  for (const q of ADDS) { const cy = byNo[q.no], nw = t > q.a ? Math.exp(-(t - q.a) / 0.4) : 0; if (nw > 0.02) cy.burn.material.opacity = Math.max(cy.burn.material.opacity, 0.35 * nw); }
  pipeSee(slowK); let fx = { fl: 0, p: 0 };
  if (slowK > 0) fx = slowFX(t, th, slowK); else { for (const p of [AIR, CHG, EXH, SPK]) { p.clear(); p.commit(); } core.material.opacity = 0; shock.material.opacity = 0; fill.intensity = 0; }
  // every bang kicks the engine on its mounts; the last cylinder to fire lights its corner of the lab (slow phases)
  { const kick = slowK > 0.5 ? fx.fl * 0.6 : Math.exp(-since / 0.035) * (rpm < 2000 ? 1 : 0.25); holder.position.y = 0.42 + kick * 0.004 + jumpY(t); holder.rotation.z = kick * 0.008 + jumpP(t);
    const spin = window.THUMB ? 0 : 2 * Math.PI * smooth(prog(t, SPIN0, SPIN1)); holder.rotation.y = spin; floor.rotation.z = spin; holder.updateMatrixWorld(true); }
  let bp = 1e9, bc = null; if (slowK <= 0) for (const cy of CY) { if (!heard(NO(cy), tF)) continue; const p = (((thF - cy.c.fire) % 720) + 720) % 720; if (p < bp) { bp = p; bc = cy; } }
  if (bc) { bangL.position.copy(cylC(bc)); bangL.intensity = (rpmF < 2000 ? 2.6 : 1.8) * Math.exp(-bp / Math.max(30, 1.15 * Math.abs(thF - thpF))); } else bangL.intensity = 0;
  // ---- camera
  const fc = cylC(FEAT);
  const A = orbit(SG * (0.62 + 0.18 * Math.sin(t * 0.21)), 0.5, 1.45);              // the 3/4 hero view: front-left, above
  const close = (k) => orbit(SG * (0.14 + 0.1 * k), 0.16, lerp(0.62, 0.54, k), fc.clone().add(V(0, 0.02, 0))); // cylinder 1 from the FRONT (Deltic): the V's cross-section, runner inside, header outside
  let P, fov = 40;
  if (t < T.iso) { const k = ease(prog(t, 0, T.iso)); P = orbit(SG * (0.62 + 0.2 * k), 0.4, lerp(1.32, 1.18, k)); }
  else if (t < S1 + 0.6) { const k0 = ease(prog(t, T.iso, T.one[0] + 0.6)), c = close(ease(prog(t, T.one[0], S1))); P = blend(orbit(SG * 0.82, 0.4, 1.18), c, k0, 0.2);
    if (t > EV.bang - 0.02 && t < EV.bang + 1.5) { const bt = t - EV.bang, sh = Math.exp(-bt / 0.25) * 0.006; P.p.add(V(Math.sin(t * 93) * sh, Math.sin(t * 71) * sh, Math.sin(t * 57) * sh)); } }
  else if (t < T.all) { // follow each new cylinder in turn
    const Q = toP(addCam(t)); P = t < S1 + 1.8 ? blend(close(1), Q, ease(prog(t, S1 + 0.6, S1 + 1.8)), 0.15) : Q; }
  else { const k = ease(prog(t, T.all, T.all + 2.2)); const orb = 0.15 * smooth(prog(t, T.power[0], T.dur)); P = toP(mixP(addCam(T.all), { az: SG * (0.62 + orb), el: lerp(0.46, 0.38, smooth(prog(t, T.pay, T.dur))), d: lerp(1.18, 1.04, smooth(prog(t, T.power[0], T.dur))), tg: ENGC }, k));
    // idle + launch hold: lean in over the blower — the lumpy idle shakes the engine, the rotors turn with the crank
    const zk = win(t, T.lope[0] - 0.6, T.go + 0.3, 1.2, 1.0); if (zk > 0 && ROT) { const bp = wpos(ROT[0]).lerp(ENGC, 0.35); P = toP(mixP(mixP(addCam(T.all), { az: SG * 0.62, el: 0.46, d: 1.18, tg: ENGC }, k), { az: SG * 0.95, el: 0.55, d: 1.0, tg: bp }, ease(zk))); }
    const sh = clamp((rpm - 4500) / 1700) * 0.0035 + (t >= JB && t < JB + 0.8 ? 0.012 * Math.exp(-(t - JB) / 0.15) : 0); P.p.add(V(Math.sin(t * 61) * sh, Math.sin(t * 47) * sh, 0)); }
  if (t < T.iso) { const sh = 0.003; P.p.add(V(Math.sin(t * 61) * sh, Math.sin(t * 47) * sh, 0)); }
  if (window.THUMB && window.DBG) { const c = JSON.parse(window.DBG[0]); P = orbit(c[0], c[1], c[2], c[5] === "sc" && ROT ? wpos(ROT[0]).add(V(0, c[3] || 0, 0)) : c[3] ? fc.clone().add(V(0, c[3], 0)) : ENGC); fov = c[4] || fov; }   // thumbnails: a closer hero camera
  H.cam.up.set(0, 1, 0); H.cam.near = 0.01; H.cam.far = 60; look(P.p, P.t, fov); H.cam.setViewOffset(H.W, H.HH, 0, H.HH * 0.1, H.W, H.HH);
  glow.material.opacity = 0.6 + 0.8 * heat;
  H.bloom.strength = 0.18 + fx.fl * 0.3 + heat * 0.08; H.grade.uniforms.uCA.value = 0.0012 + fx.fl * 0.003; H.grade.uniforms.uVig.value = 0.38;
  // ---- HUD
  stats(tF, thF, thpF, slowK); labels(t); scLabel(t);   // owner 2026-12-14: no captions, labels or gas panel — the picture tells it
  hudShow("car", 1); hudShow("foot", 1); drawTruck(tF);
});
await H.ready();
