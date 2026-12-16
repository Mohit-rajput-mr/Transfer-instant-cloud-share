// WHY PIPELINES HAVE LOOPS — a desert pipeline crew, one test kilometre of 24-inch steel, and the loops of the real line.
// Our own story (the owner's reference sets only the topic). Real numbers: steel grows 12 µm per metre per °C; night 10 °C → afternoon
// steel 60 °C (ΔT 50 °C) → 0.6 mm per metre, 7 mm per 12 m joint, 60 cm per kilometre. Held between anchors: σ = E·α·ΔT = 200 GPa ·
// 12e-6 · 50 = 120 MPa, × steel area 0.0238 m² = 2.9 MN ≈ 290 tonnes-force. With a U-loop (legs 15 m) every 400 m, each leg takes
// 200 m × 0.6 mm = 12 cm; guided-cantilever force F = 12·E·I·δ/L³ = 12 · 2.13e8 N·m² · 0.12 / 15³ ≈ 91 kN ≈ 9 tonnes (friction ignored).
// Alaska: the Trans-Alaska pipeline zigzags on sliding shoes (USGS); the 2002 M7.9 Denali quake offset the ground ~4.3 m under it; no break.
import { THREE, H } from "./kit/hd.js";
import { RGBELoader } from "./kit/lib/jsm/loaders/RGBELoader.js";
import { Sky } from "./kit/lib/jsm/objects/Sky.js";
import { loadAvatar, HTEXP } from "./kit/humans.js";
import { buildGround, heightAt, fbm, LOOPX, ALASKA } from "./world.js";
import { R, PY, JOINT, pipeMat, steelM, innerM, boreM, cutM, makeTube, supports, anchorBlock, openEnd, concM, galvM, rustM, ptfeM } from "./pipe.js";
const { V, clamp, smooth, prog, at, end, look, hudEl, hudShow } = H;
const scene = H.scene;
window.FADEIN = 0.25; window.FADEOUT = 1.2; window.THREE = THREE; window.NOENDCARD = 1;
H.$("endc").style.display = "none";
const sm = (x) => smooth(clamp(x));
const span = (t, a, b) => sm(prog(t, a, b));
const lerp = (a, b, k) => a + (b - a) * k;
const rnd = (i, k = 0) => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); };
const UP = V(0, 1, 0), TAU = Math.PI * 2;
const ALPHA = 12e-6, DT = 50, E = 200e9, AREA = Math.PI * (0.61 - 0.0127) * 0.0127;
const F_STRAIGHT = E * ALPHA * DT * AREA / 9806.65;               // tonnes-force (≈ 290)
const EI = E * Math.PI / 64 * (0.61 ** 4 - (0.61 - 0.0254) ** 4), LEG = 15, LW = 8, SPAN = 400;
const D_LEG = (SPAN / 2) * ALPHA * DT;                             // 0.12 m per leg
const F_LOOP = 12 * EI * D_LEG / LEG ** 3 / 9806.65;              // ≈ 9 t
console.log("forces", F_STRAIGHT.toFixed(0), F_LOOP.toFixed(1));

// ---------------------------------------------------------------- word times (+ word-timed subtitles)
let WORDS = {}; try { WORDS = await (await fetch("vo/words.json")).json(); } catch (e) {}
const norm = (s) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
const NUMW = { sixty: ["60"], twelve: ["12"], ten: ["10"], three: ["3"], nine: ["9"], seven: ["7"], four: ["4"], "2002": ["2002", "two"] };
function W(key, word, nth = 0) {
  const cand = [word, ...(NUMW[norm(word)] || [])].map(norm);
  const w = WORDS[key]; if (w) { let n = 0; for (const [tx, a] of w) if (cand.some((c) => norm(tx) === c || norm(tx).startsWith(c))) { if (n++ === nth) return at(key) + a; } }
  const L = H.L[key], ws = L.text.split(" "), tot = ws.reduce((s, x) => s + x.length + 2, 0); let acc = 0, n = 0;
  for (const x of ws) { if ((norm(x) === norm(word) || norm(x).startsWith(norm(word))) && n++ === nth) return L.at + (acc / tot) * L.dur; acc += x.length + 2; }
  console.log("W miss", key, word, nth); return L.at;
}
window.SUBSTARTS = {};
for (const ln of H.LINES.lines) { const tw = ln.text.split(" "), ww = WORDS[ln.key]; if (!ww || !ww.length) continue;
  const st = new Array(tw.length).fill(null); let j = 0; const eq = (a, b) => norm(a) === norm(b) || (NUMW[norm(a)] || []).includes(norm(b));
  tw.forEach((x, i) => { for (let k = j; k < Math.min(ww.length, j + 4); k++) if (eq(x, ww[k][0])) { st[i] = ww[k][1]; j = k + 1; break; } });
  const len = (i) => tw[i].length + 2; let i = 0;
  while (i < tw.length) { if (st[i] !== null) { i++; continue; } let e = i; while (e < tw.length && st[e] === null) e++;
    const a0 = i > 0 ? st[i - 1] : 0, a1 = e < tw.length ? st[e] : ln.dur - 0.1; const pre = i > 0 ? len(i - 1) : 0; let tot = pre; for (let q = i; q < e; q++) tot += len(q);
    let acc = pre; for (let q = i; q < e; q++) { st[q] = a0 + (a1 - a0) * (i > 0 ? acc / tot : (acc - pre) / Math.max(1, tot - pre)); acc += len(q); } i = e; }
  for (let q = 1; q < st.length; q++) st[q] = Math.max(st[q], st[q - 1] + 0.02);
  window.SUBSTARTS[ln.key] = st.map((x) => ln.at + x); }

// ---------------------------------------------------------------- light: a real desert photo for reflections (Poly Haven goegap, CC0),
// an analytic sky (Preetham) driven by the sun clock for what we see, the sun as the key light
const HDR = await new RGBELoader().setDataType(THREE.FloatType).loadAsync("ph/goegap/goegap_1k.hdr");
// the photo's own sun is not where our sun is: clip it (and the hot sky round it), or it paints a second, wrong highlight on every glossy surface
{ const d = HDR.image.data; for (let i = 0; i < d.length; i += 4) { const m = Math.max(d[i], d[i + 1], d[i + 2]); if (m > 2.5) { const f = 2.5 / m; d[i] *= f; d[i + 1] *= f; d[i + 2] *= f; } } }
HDR.generateMipmaps = true; HDR.minFilter = THREE.LinearMipmapLinearFilter; HDR.magFilter = THREE.LinearFilter; HDR.needsUpdate = true;
H.eqrTex = HDR;
const sky = new Sky(); sky.scale.setScalar(40000); scene.add(sky); sky.frustumCulled = false; sky.material.depthWrite = false; sky.renderOrder = -10;
// the analytic sky saturates to a pale grey at our exposure: give it more colour, and a deeper blue toward the zenith (a dry desert sky)
sky.material.fragmentShader = sky.material.fragmentShader.replace("gl_FragColor = vec4( retColor, 1.0 );",
  "float sl = dot(retColor, vec3(0.3, 0.59, 0.11)); retColor = mix(vec3(sl), retColor, 1.7) * 0.86; retColor = mix(retColor, retColor * vec3(0.55, 0.72, 1.0), smoothstep(0.02, 0.7, direction.y) * 0.65); gl_FragColor = vec4(max(retColor, 0.0), 1.0);");
const SKU = sky.material.uniforms; SKU.turbidity.value = 2.2; SKU.rayleigh.value = 2.0; SKU.mieCoefficient.value = 0.004; SKU.mieDirectionalG.value = 0.82;
// night: stars on a dome (fade in when the sun is down)
const stars = (() => { const n = 2600, P = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const u = rnd(i, 1), v = rnd(i, 2) * 0.95 + 0.05; const th = u * TAU, ph = Math.acos(v);
  P[i * 3] = Math.sin(ph) * Math.cos(th) * 30000; P[i * 3 + 1] = Math.cos(ph) * 30000; P[i * 3 + 2] = Math.sin(ph) * Math.sin(th) * 30000; }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(P, 3));
  const m = new THREE.PointsMaterial({ color: 0xffffff, size: 2.2, sizeAttenuation: false, transparent: true, opacity: 0, depthWrite: false, fog: false }); const s = new THREE.Points(g, m); s.frustumCulled = false; s.renderOrder = -9; scene.add(s); return s; })();
H.grade.uniforms.uVig.value = 0.16; H.backdrop.visible = false; H.floor.visible = false; H.bloom.strength = 0.18; H.rimA.intensity = 0; H.rimB.intensity = 0;
H.key.shadow.mapSize.set(4096, 4096); H.key.shadow.bias = -0.0002; H.key.shadow.normalBias = 0.03;
scene.fog = new THREE.FogExp2(0xd8c7ad, 0.00011);
// the sun for an hour of the day (h, 0–24): rises in the east (+x), crosses the south (−z), sets in the west
function sunDir(h) { const a = ((h - 6) / 12) * Math.PI; const el = Math.sin(a) * 1.15 - 0.05; return V(Math.cos(a), Math.sin(Math.min(el, 1.2)), -Math.sin(a) * 0.55).normalize(); }
let SUNH = 15;
function setSun(h, focus, ext = 30, snow = false) {
  SUNH = h; const d = sunDir(h); const el = Math.asin(clamp(d.y, -1, 1));
  SKU.sunPosition.value.copy(d).multiplyScalar(1000);
  const day = sm((el + 0.08) / 0.25), low = 1 - sm((el - 0.05) / 0.5);
  H.key.intensity = 3.4 * day; H.key.color.setRGB(1, lerp(0.97, 0.66, low), lerp(0.92, 0.42, low));
  H.key.position.copy(focus).addScaledVector(d.y > 0.02 ? d : V(d.x, 0.02, d.z).normalize(), 120); H.key.target.position.copy(focus); H.key.target.updateMatrixWorld();
  Object.assign(H.key.shadow.camera, { left: -ext, right: ext, top: ext, bottom: -ext, near: 1, far: 300 }); H.key.shadow.camera.updateProjectionMatrix();
  H.hemi.intensity = lerp(0.32, 1.1, day); H.hemi.color.setRGB(lerp(0.32, 0.75, day), lerp(0.38, 0.82, day), lerp(0.6, 1.0, day)); H.hemi.groundColor.set(snow ? 0xb8c0c8 : 0xa8865c);
  H.envK.value = lerp(0.12, 1.0, day);
  stars.material.opacity = 1 - sm((el + 0.12) / 0.1);
  scene.fog.color.setRGB(lerp(0.1, snow ? 0.82 : 0.85, day), lerp(0.12, snow ? 0.86 : 0.78, day), lerp(0.2, snow ? 0.92 : 0.68, day)).lerp(new THREE.Color(0xff9a5a), low * day * 0.35);
  H.r.toneMappingExposure = lerp(0.55, snow ? 0.42 : 0.5, day) * (1 + low * 0.35);
  SKU.rayleigh.value = window.SKYR ?? (lerp(0.6, 3.0, day) + low * 0.6); SKU.turbidity.value = window.SKYT ?? (1.4 + low * 4); SKU.mieCoefficient.value = 0.003;
  NIGHTL.intensity = (1 - day) * 1.7;
}
const NIGHTL = new THREE.DirectionalLight(0x8fa8ff, 0); NIGHTL.position.set(-60, 120, 80); scene.add(NIGHTL);   // moonlight fill at night

// ---------------------------------------------------------------- ground: the desert (fine near the test kilometre and the looped line), the tundra
const TL = new THREE.TextureLoader();
const T = (p, srgb) => { const t = TL.load(p); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };
const sandT = { a: T("ph/aerial_sand/aerial_sand_diff_2k.jpg", true), b: T("ph/coast_sand_04/coast_sand_04_diff_1k.jpg", true), n: T("ph/aerial_sand/aerial_sand_nor_gl_2k.jpg") };
const ground = buildGround(sandT, [300, 300], 20000, 3, 1.018); scene.add(ground);
const tundra = buildGround(sandT, [ALASKA.x, ALASKA.z], 5000, 3, 1.03, true); scene.add(tundra);
// gravel and stones scattered on the corridors (instanced, a few thousand)
const stones = (() => { const n = 5000, g = new THREE.DodecahedronGeometry(0.06, 0); const m = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ color: 0x8a7258, roughness: 0.9 }), n);
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), C = new THREE.Color();
  for (let i = 0; i < n; i++) { const line = i % 3 === 0 ? LOOPX + 12 : 0; const x = line + (rnd(i, 1) - 0.5) * 26, z = i % 3 === 0 ? -200 + rnd(i, 2) * 1600 : -30 + rnd(i, 2) * 1100;
    // keep clear of the pipes: the test kilometre (and where it buckles sideways, x up to 4.2 m) and the looped line
    const onPipe = (x > -0.9 && x < (z > 330 && z < 670 ? 5.6 : 0.9)) || (x > LOOPX - 1 && x < LOOPX + 16.5);
    const s = onPipe ? 0 : 0.4 + Math.pow(rnd(i, 3), 3) * 3; Q.setFromEuler(new THREE.Euler(rnd(i, 4) * 6, rnd(i, 5) * 6, 0)); M.compose(V(x, heightAt(x, z) + 0.01 * s, z), Q, V(s, s * 0.6, s)); m.setMatrixAt(i, M);
    C.setHSL(0.07 + rnd(i, 6) * 0.04, 0.3, 0.28 + rnd(i, 7) * 0.25); m.setColorAt(i, C); }
  m.castShadow = true; m.receiveShadow = true; scene.add(m); return m; })();

// ---------------------------------------------------------------- the test kilometre (x = 0, z 0 → 1000): anchored at z = 0, open end on rollers at z = 1000
const KM = 1000, NK = 1001;                                       // a centreline point every metre (the buckle needs them)
const kmPipe = makeTube(NK, 28); scene.add(kmPipe);
const kmPts = Array.from({ length: NK }, (_, i) => V(0, PY, i));
const NSUP = Math.floor(KM / JOINT); const kmSup = supports(NSUP); scene.add(kmSup);
const A1 = anchorBlock("A-1  KP 0+000"); A1.position.set(0, 0, -1.3); scene.add(A1);
const A2 = anchorBlock("A-2  KP 1+000"); A2.position.set(0, 0, KM + 1.3); scene.add(A2);
const END = openEnd(); END.position.set(0, 0, KM); scene.add(END); scene.add(END.userData.cap);
// the pipe state: growth g (m at the open end, ∝ z), lateral bow b(z) (m), drop where it has left its pedestals
let KMS = { grow: 0, bowA: 0, bowZ: 500, crack: 0, anchored: false };
function bowShape(z) { const u = (z - KMS.bowZ) / 95; return Math.cos(u * Math.PI) * Math.exp(-u * u * 0.9); }   // a lateral buckle: one big lobe, two small opposite ones
function kmUpdate() {
  const k = KMS.anchored ? 0 : KMS.grow / KM;
  for (let i = 0; i < NK; i++) { const z = i * (1 + k), bx = KMS.bowA * bowShape(i), off = Math.abs(bx); const drop = sm((off - 0.35) / 0.6);
    kmPts[i].set(bx, lerp(PY, R + 0.01 + heightAt(bx, z), drop), z); }
  kmPipe.userData.set(kmPts);
  for (let s = 0; s < NSUP; s++) { const z0 = JOINT / 2 + s * JOINT; const i = Math.round(z0); const p = kmPts[Math.min(NK - 1, i)];
    kmSup.userData.place(s, 0, 0, z0, 0, p.x, p.z - z0, p.y - PY); }
  kmSup.userData.done();
  const e = kmPts[NK - 1]; END.userData.cap.position.set(e.x, e.y, e.z); A2.visible = KMS.anchored; END.children.forEach((c) => (c.visible = !KMS.anchored)); END.userData.cap.visible = !KMS.anchored;
}
kmUpdate();

// ---------------------------------------------------------------- the real line (x = LOOPX): straight runs, a U-loop every 400 m (legs 15 m to +x, 8 m across), anchors halfway between
const LOOPS = []; for (let k = -6; k <= 16; k++) LOOPS.push(200 + k * SPAN);
const RB = 1.4;                                                    // bend radius (long-radius elbows)
// centreline of one loop module: from the anchor before it (z = zc − 200) to the anchor after it (zc + 200); dL / dR = how far each leg root has moved toward the loop (m)
function loopPath(zc, dL = 0, dR = 0, ex = 1, step = 1) {
  const P = [], x0 = LOOPX, za = zc - LW / 2, zb = zc + LW / 2;
  const legBend = (s, d) => d * (1 - 3 * (s / LEG) ** 2 + 2 * (s / LEG) ** 3);   // fixed-guided leg: the root moves d, the top corner doesn't
  const run = (zs, ze, d0, d1) => { const n = Math.max(2, Math.round(Math.abs(ze - zs) / step)); for (let i = 0; i < n; i++) { const f = i / n; P.push(V(x0, PY, lerp(zs, ze, f) + lerp(d0, d1, f) * ex)); } };
  const arc = (cx, cz, a0, a1, rr, dz) => { for (let i = 0; i <= 8; i++) { const a = lerp(a0, a1, i / 8); P.push(V(cx + Math.cos(a) * rr, PY, cz + Math.sin(a) * rr + dz)); } };
  run(zc - SPAN / 2, za - RB, 0, dL);                                // straight run from the anchor, sliding toward the loop
  arc(x0 + RB, za - RB + dL * ex, Math.PI, Math.PI / 2, RB, 0);       // elbow into the leg
  for (let s = RB; s <= LEG - RB; s += 0.5) P.push(V(x0 + s, PY, za + legBend(s, dL) * ex));
  arc(x0 + LEG - RB, za + RB, -Math.PI / 2, 0, RB, 0);                // elbow to the top
  for (let z = za + RB + 0.5; z < zb - RB; z += 0.5) P.push(V(x0 + LEG, PY, z));
  arc(x0 + LEG - RB, zb - RB, 0, Math.PI / 2, RB, 0);
  for (let s = LEG - RB; s >= RB; s -= 0.5) P.push(V(x0 + s, PY, zb - legBend(s, dR) * ex));
  arc(x0 + RB, zb + RB - dR * ex, -Math.PI / 2, -Math.PI, RB, 0);
  run(zb + RB, zc + SPAN / 2, -dR, 0);
  return P;
}
const loopTubes = LOOPS.map((zc) => { const pts = loopPath(zc, 0, 0, 1, 4); const t = makeTube(pts.length, 20); t.userData.set(pts); t.userData.zc = zc; scene.add(t); return t; });
const HERO = 3;                                                     // the loop we film (zc = 200 + (3−6)·400 = −1000)
const heroZ = LOOPS[HERO]; const heroPts0 = loopPath(heroZ, 0, 0, 1, 1); const heroTube = makeTube(heroPts0.length, 28); heroTube.userData.set(heroPts0); scene.add(heroTube); loopTubes[HERO].visible = false;
// supports along the real line: every 12 m on the straight runs, 3 per leg, 1 on the top
const lineSupPos = []; for (const zc of LOOPS) { for (let z = zc - SPAN / 2 + 6; z < zc - LW / 2 - 3; z += 12) lineSupPos.push([LOOPX, z, 0, zc, "run"]); for (let z = zc + LW / 2 + 9; z < zc + SPAN / 2; z += 12) lineSupPos.push([LOOPX, z, 0, zc, "run"]);
  for (const s of [4, 9, 13]) { lineSupPos.push([LOOPX + s, zc - LW / 2, Math.PI / 2, zc, "legL"]); lineSupPos.push([LOOPX + s, zc + LW / 2, Math.PI / 2, zc, "legR"]); } lineSupPos.push([LOOPX + LEG, zc, 0, zc, "top"]); }
const lineSup = supports(lineSupPos.length); scene.add(lineSup);
lineSupPos.forEach(([x, z, yaw], i) => lineSup.userData.place(i, x, heightAt(x, z) * 0, z, yaw)); lineSup.userData.done();
const lineAnchors = LOOPS.map((zc) => { const a = anchorBlock("KP " + ((zc + SPAN / 2 + 2600) / 1000).toFixed(1).replace(".", "+") + "00"); a.position.set(LOOPX, 0, zc + SPAN / 2); scene.add(a); return a; });

// ---------------------------------------------------------------- Alaska: a 48-inch insulated line (galvanised jacket) zigzagging on H-shaped supports with heat-pipe radiators
const AK = new THREE.Group(); AK.position.set(ALASKA.x, 0, ALASKA.z); scene.add(AK);
const AKR = 0.66, AKY = 2.6;                                       // 1.22 m pipe + ~5 cm insulation; centre 2.6 m above the ground
const jacketM = new THREE.MeshPhysicalMaterial({ color: 0xb4babf, metalness: 0.55, roughness: 0.45 });   // galvanised sheet jacket over the insulation
// zigzag: straight runs of ~110 m, each turned ±6° from the line (the line runs along z)
const akPts = []; { let x = 0, z = -900, hd = 0.1; for (let k = 0; k < 18; k++) { const L = 100 + 20 * rnd(k, 3); hd = (k % 2 ? 1 : -1) * (0.09 + 0.03 * rnd(k, 4)); for (let s = 0; s < L; s += 2) { akPts.push(V(x, AKY, z)); x += Math.sin(hd) * 2; z += Math.cos(hd) * 2; } } }
const FAULTZ = 120;                                                // the fault crosses the line at local z = 120 (runs along x)
const akTube = makeTube(akPts.length, 28, AKR, jacketM); AK.add(akTube);
const akBase = akPts.map((p) => p.clone());
// H supports (VSM pairs + crossbeam) every 18 m; at the fault crossing, long horizontal beams on a gravel berm
const VSMG = new THREE.CylinderGeometry(0.23, 0.23, AKY + 1.6, 14), BEAMG = new THREE.BoxGeometry(3.6, 0.36, 0.4), FINS = new THREE.BoxGeometry(0.5, 1.6, 0.04), HP = new THREE.CylinderGeometry(0.04, 0.04, 2.6, 8);
const finM = new THREE.MeshStandardMaterial({ color: 0x9aa0a4, metalness: 0.8, roughness: 0.35 });
const akSup = []; { let acc = 0; for (let i = 1; i < akPts.length - 1; i++) { acc += akPts[i].distanceTo(akPts[i - 1]); if (acc < 18) continue; acc = 0;
  const p = akPts[i], d = akPts[i + 1].clone().sub(akPts[i - 1]).normalize(), yaw = Math.atan2(d.x, d.z); const g = new THREE.Group(); g.position.set(p.x, 0, p.z); g.rotation.y = yaw; AK.add(g);
  const fault = Math.abs(p.z - FAULTZ) < 70; g.userData = { i, fault, p0: g.position.clone(), yaw };
  for (const s of [-1, 1]) { const v = new THREE.Mesh(VSMG, galvM); v.position.set(s * 1.6, (AKY + 1.6) / 2 - 1.2, 0); g.add(v);
    const hp = new THREE.Mesh(HP, galvM); hp.position.set(s * 1.6, AKY + 1.2, 0); g.add(hp);
    for (const r of [0, 1]) { const f = new THREE.Mesh(FINS, finM); f.position.set(s * 1.6, AKY + 1.6, 0); f.rotation.y = r * Math.PI / 2; g.add(f); } }
  const beam = new THREE.Mesh(fault ? new THREE.BoxGeometry(14, 0.4, 0.5) : BEAMG, rustM); beam.position.y = AKY - AKR - 0.2; g.add(beam);
  if (fault) { const berm = new THREE.Mesh(new THREE.BoxGeometry(16, 1.2, 3), new THREE.MeshStandardMaterial({ color: 0x8b8d8f, roughness: 1 })); berm.position.y = 0.3; g.add(berm);
    for (const s of [-1, 1]) { const leg = new THREE.Mesh(new THREE.BoxGeometry(0.4, AKY - AKR - 0.4, 0.4), rustM); leg.position.set(s * 6.5, (AKY - AKR - 0.4) / 2, 0); g.add(leg); } }
  const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.22, 0.9), rustM); shoe.position.y = AKY - AKR - 0.02 + 0.09; g.add(shoe); g.userData.shoe = shoe;
  g.traverse((o) => { if (o.isMesh) o.castShadow = o.receiveShadow = true; }); akSup.push(g); } }
// distant mountains: noisy ridged cones, dark rock below and on the steep flanks, snow above (vertex colours)
{ const mm = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, flatShading: true }); const snowC = new THREE.Color(0xe9eef4), rockC = new THREE.Color(0x4e535a), C = new THREE.Color();
  for (let i = 0; i < 26; i++) { const a = (i / 26) * TAU + rnd(i, 1) * 0.2, r = 2600 + rnd(i, 2) * 1500, h = 500 + rnd(i, 3) * 900;
    const g = new THREE.ConeGeometry(h * 1.6, h, 48, 18).toNonIndexed(); const P = g.attributes.position, col = new Float32Array(P.count * 3);
    for (let j = 0; j < P.count; j++) { const x = P.getX(j), y = P.getY(j), z = P.getZ(j), u = (y + h / 2) / h, an = Math.atan2(z, x);
      const n = fbm(Math.cos(an) * 3 + i * 7, Math.sin(an) * 3 + u * 2.5, 4), k = 0.62 + 0.75 * n * (1 - u * 0.5); P.setXYZ(j, x * k, y + (n - 0.5) * h * 0.18 * (1 - u), z * k); }
    g.computeVertexNormals();
    for (let j = 0; j < P.count; j++) { const u = (P.getY(j) + h / 2) / h, ny = g.attributes.normal.getY(j); const snow = sm((u - 0.38 + (rnd(j, 5) - 0.5) * 0.12) / 0.1) * sm((ny - 0.35) / 0.2);
      C.copy(rockC).lerp(snowC, snow); col[j * 3] = C.r; col[j * 3 + 1] = C.g; col[j * 3 + 2] = C.b; }
    g.setAttribute("color", new THREE.BufferAttribute(col, 3)); const c = new THREE.Mesh(g, mm);
    c.position.set(Math.cos(a) * r, h / 2 - 30, Math.sin(a) * r); c.rotation.y = rnd(i, 4) * 6; AK.add(c); } }
// the quake: a gravel road crosses the fault (its far half moves with the ground), and the fault trace opens in the snow
const roadM = new THREE.MeshStandardMaterial({ color: 0x8b8478, roughness: 1 });
const mkRoad = (z0, z1) => { const g = new THREE.PlaneGeometry(6, z1 - z0, 6, 60).rotateX(-Math.PI / 2); const m = new THREE.Mesh(g, roadM); m.position.set(12, 0, (z0 + z1) / 2); m.receiveShadow = true;
  const P = g.attributes.position; for (let j = 0; j < P.count; j++) P.setY(j, heightAt(ALASKA.x + 12 + P.getX(j), ALASKA.z + (z0 + z1) / 2 + P.getZ(j)) + 0.06); g.computeVertexNormals(); AK.add(m); return m; };
const roadN = mkRoad(FAULTZ - 160, FAULTZ), roadF = mkRoad(FAULTZ, FAULTZ + 160);
const faultM = new THREE.MeshBasicMaterial({ color: 0x2e2924, transparent: true, opacity: 0 }); const faultTr = new THREE.Mesh(new THREE.PlaneGeometry(500, 0.7).rotateX(-Math.PI / 2), faultM); faultTr.position.set(0, 0.12, FAULTZ); AK.add(faultTr);
// spruce: dark cones dotted over the tundra
{ const sg = new THREE.ConeGeometry(1.1, 6, 7); sg.translate(0, 3, 0); const n = 900; const sp = new THREE.InstancedMesh(sg, new THREE.MeshStandardMaterial({ color: 0x23332a, roughness: 0.9 }), n); const M = new THREE.Matrix4();
  for (let i = 0; i < n; i++) { let x = (rnd(i, 1) - 0.5) * 1800, z = (rnd(i, 2) - 0.5) * 1800; if (Math.abs(x) < 40) x += Math.sign(x || 1) * 60; const s = 0.6 + rnd(i, 3) * 1.1; M.compose(V(x, 0, z), new THREE.Quaternion(), V(s, s, s)); sp.setMatrixAt(i, M); }
  sp.castShadow = true; AK.add(sp); }


// ---------------------------------------------------------------- the weld being made at dawn (z = 12): bare steel band, the glowing root bead; a contact thermometer on the pipe
const WZ = 12;
const bareBand = new THREE.Mesh(new THREE.CylinderGeometry(R + 0.0025, R + 0.0025, 0.3, 48, 1, true).rotateX(Math.PI / 2), new THREE.MeshPhysicalMaterial({ color: 0x9a9ea3, metalness: 1, roughness: 0.3 }));
bareBand.position.set(0, PY, WZ); scene.add(bareBand);
const beadM = new THREE.MeshStandardMaterial({ color: 0x6a6460, metalness: 0.8, roughness: 0.45, emissive: 0xff6a10, emissiveIntensity: 0 });
const bead = new THREE.Mesh(new THREE.TorusGeometry(R + 0.004, 0.006, 8, 96), beadM); bead.position.set(0, PY, WZ); scene.add(bead);
// the surface thermometer: a magnetic dial (Ø 60 mm) on the pipe's sunny flank, 0–80 °C
const thermo = (() => { const G = new THREE.Group(); const c = document.createElement("canvas"); c.width = c.height = 256; const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const draw = (T) => { const g = c.getContext("2d"); g.fillStyle = "#f7f5ef"; g.fillRect(0, 0, 256, 256); g.strokeStyle = "#222"; g.fillStyle = "#222"; g.lineWidth = 3; g.textAlign = "center"; g.font = "bold 22px Arial";
    for (let k = 0; k <= 80; k += 5) { const a = Math.PI * 0.75 + (k / 80) * Math.PI * 1.5, r0 = k % 10 ? 96 : 86; g.beginPath(); g.moveTo(128 + Math.cos(a) * r0, 128 + Math.sin(a) * r0); g.lineTo(128 + Math.cos(a) * 108, 128 + Math.sin(a) * 108); g.stroke();
      if (k % 20 === 0) g.fillText(String(k), 128 + Math.cos(a) * 68, 136 + Math.sin(a) * 68); }
    g.fillStyle = "#c81e1e"; g.beginPath(); g.arc(128, 128, 104, Math.PI * 0.75 + (60 / 80) * Math.PI * 1.5, Math.PI * 2.25); g.arc(128, 128, 94, Math.PI * 2.25, Math.PI * 0.75 + (60 / 80) * Math.PI * 1.5, true); g.fill();
    g.fillStyle = "#333"; g.font = "bold 20px Arial"; g.fillText("°C", 128, 196); const a = Math.PI * 0.75 + (clamp(T, 0, 80) / 80) * Math.PI * 1.5;
    g.strokeStyle = "#111"; g.lineWidth = 5; g.beginPath(); g.moveTo(128, 128); g.lineTo(128 + Math.cos(a) * 92, 128 + Math.sin(a) * 92); g.stroke(); g.fillStyle = "#111"; g.beginPath(); g.arc(128, 128, 9, 0, TAU); g.fill(); tex.needsUpdate = true; };
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.034, 0.022, 40), new THREE.MeshPhysicalMaterial({ color: 0xc9ccd0, metalness: 1, roughness: 0.25 })); body.rotation.x = Math.PI / 2; G.add(body);
  const face = new THREE.Mesh(new THREE.CircleGeometry(0.03, 40), new THREE.MeshPhysicalMaterial({ map: tex, roughness: 0.35, clearcoat: 0.5, clearcoatRoughness: 0.25 })); face.position.z = 0.0115; G.add(face);
  G.userData.draw = draw; draw(10); G.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  const n = V(0.75, 0.66, 0).normalize(); G.position.set(n.x * (R + 0.011), PY + n.y * (R + 0.011), 8.6); G.lookAt(G.position.clone().add(n)); scene.add(G); return G; })();

// ---------------------------------------------------------------- the crew truck: a white pickup, orange stripe, the OrbiTransfer mark on the doors (brand moment)
const MARK = await new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = "assets/mark_dark.png"; });
function truck() {
  const G = new THREE.Group(), body = new THREE.MeshPhysicalMaterial({ color: 0xf2f2ef, roughness: 0.32, clearcoat: 0.8, clearcoatRoughness: 0.2 }), dark = new THREE.MeshStandardMaterial({ color: 0x1b1d20, roughness: 0.6 }),
    glass = new THREE.MeshPhysicalMaterial({ color: 0x1d2a33, roughness: 0.05, metalness: 0.2, clearcoat: 1 }), chrome = new THREE.MeshPhysicalMaterial({ color: 0xdfe3e6, metalness: 1, roughness: 0.15 });
  const RBG = (w, h, d, r) => new THREE.BoxGeometry(w, h, d, 2, 2, 2);
  const add = (g, m, x, y, z) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; G.add(o); return o; };
  // dimensions of a full-size crew-cab pickup: 5.9 m long, 2.0 m wide, 1.95 m tall
  add(RBG(2.0, 0.75, 5.7), body, 0, 0.95, 0);                         // lower body
  add(RBG(1.96, 0.72, 2.7), body, 0, 1.68, 0.25);                     // cab
  add(RBG(1.9, 0.12, 0.05), glass, 0, 1.72, 1.61).rotation.x = -0.5;  // windscreen (approx.)
  const ws = add(new THREE.PlaneGeometry(1.8, 0.62), glass, 0, 1.73, 1.63); ws.rotation.x = -0.55;
  for (const s of [-1, 1]) { const sw = add(new THREE.PlaneGeometry(2.4, 0.5), glass, s * 0.985, 1.76, 0.25); sw.rotation.y = s * Math.PI / 2; }
  add(RBG(1.92, 0.08, 2.3), dark, 0, 1.36, -1.75);                    // bed floor
  for (const s of [-1, 1]) add(RBG(0.06, 0.5, 2.3), body, s * 0.97, 1.55, -1.75);
  add(RBG(1.9, 0.5, 0.06), body, 0, 1.55, -2.88);
  add(RBG(2.02, 0.3, 0.2), chrome, 0, 0.75, 2.88); add(RBG(2.02, 0.25, 0.18), dark, 0, 0.62, -2.9);
  add(RBG(1.4, 0.45, 0.05), dark, 0, 1.12, 2.86);                     // grille
  for (const s of [-1, 1]) { const l = add(RBG(0.32, 0.16, 0.04), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff3d6, emissiveIntensity: 0.6 }), s * 0.75, 1.2, 2.87); }
  const tyre = new THREE.CylinderGeometry(0.42, 0.42, 0.3, 28).rotateZ(Math.PI / 2), rim = new THREE.CylinderGeometry(0.25, 0.25, 0.31, 20).rotateZ(Math.PI / 2);
  for (const [x, z] of [[-0.88, 1.85], [0.88, 1.85], [-0.88, -1.75], [0.88, -1.75]]) { add(tyre, dark, x, 0.42, z); add(rim, chrome, x, 0.42, z); }
  // livery: an orange stripe and the mark + name on each front door
  const c = document.createElement("canvas"); c.width = 1024; c.height = 512; const g = c.getContext("2d"); g.clearRect(0, 0, 1024, 512);
  g.fillStyle = "#ff7a1a"; g.fillRect(0, 380, 1024, 46); if (MARK) g.drawImage(MARK, 70, 60, 230, 230);
  g.fillStyle = "#1a1d22"; g.font = "800 92px Arial"; g.fillText("OrbiTransfer", 320, 170); g.font = "600 52px Arial"; g.fillStyle = "#59606a"; g.fillText("Pipeline crew 4", 324, 250);
  const lt = new THREE.CanvasTexture(c); lt.colorSpace = THREE.SRGBColorSpace; lt.anisotropy = 8;
  for (const s of [-1, 1]) { const d = add(new THREE.PlaneGeometry(2.6, 1.3), new THREE.MeshStandardMaterial({ map: lt, transparent: true, roughness: 0.4, polygonOffset: true, polygonOffsetFactor: -2 }), s * 1.006, 1.12, 0.3); d.rotation.y = s * Math.PI / 2; d.scale.x = s; }
  return G;
}
const TRUCK = truck(); TRUCK.position.set(7.5, 0, 17); TRUCK.rotation.y = 2.7; scene.add(TRUCK);
const TRUCK2 = truck(); TRUCK2.position.set(LOOPX - 9, 0, heroZ + 14); TRUCK2.rotation.y = -0.4; scene.add(TRUCK2);

// pipeline marker posts (real lines carry them so nobody digs into the pipe): an orange post, a warning sign with the operator's name (brand moment)
function markerPost() { const G = new THREE.Group(); const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.7, 16), new THREE.MeshStandardMaterial({ color: 0xff7a1a, roughness: 0.55 })); post.position.y = 0.85; G.add(post);
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.05, 16), new THREE.MeshStandardMaterial({ color: 0x1b1d20, roughness: 0.5 })); cap.position.y = 1.72; G.add(cap);
  const c = document.createElement("canvas"); c.width = 400; c.height = 520; const g = c.getContext("2d"); g.fillStyle = "#ffd21a"; g.fillRect(0, 0, 400, 520); g.fillStyle = "#111"; g.fillRect(10, 10, 380, 110);
  g.fillStyle = "#ffd21a"; g.font = "900 62px Arial"; g.textAlign = "center"; g.fillText("WARNING", 200, 88); g.fillStyle = "#111"; g.font = "800 40px Arial"; g.fillText("OIL PIPELINE", 200, 175); g.font = "600 30px Arial"; g.fillText("Do not dig", 200, 218);
  if (MARK) g.drawImage(MARK, 135, 245, 130, 130); g.font = "800 36px Arial"; g.fillText("OrbiTransfer", 200, 420); g.font = "600 26px Arial"; g.fillText("Pipeline crew 4", 200, 462);
  const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 8;
  const sign = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.52, 0.012), [0, 1, 2, 3].map(() => new THREE.MeshStandardMaterial({ color: 0xd9d9d9, roughness: 0.5 })).concat([new THREE.MeshStandardMaterial({ map: tx, roughness: 0.45 }), new THREE.MeshStandardMaterial({ map: tx, roughness: 0.45 })]));
  sign.position.set(0, 1.42, 0.06); G.add(sign); G.traverse((o) => { if (o.isMesh) o.castShadow = o.receiveShadow = true; }); return G; }
for (const [x, z, ry] of [[2.3, 994, 1.25], [2.6, 7.2, 1.1], [LOOPX - 2.4, heroZ - 9, -0.6], [LOOPX - 2.2, heroZ - SPAN / 2 + 5, 0.4]]) { const m = markerPost(); m.position.set(x, heightAt(x, z), z); m.rotation.y = ry; scene.add(m); }
// ---------------------------------------------------------------- the crew: one Rocketbox worker (hard hat, hi-vis), the OrbiTransfer mark on the hat
const P = await loadAvatar("rb-worker"); scene.add(P.root);
await Promise.all(HTEXP);
if (MARK) { const img = P.mats.helmet.map.image; const cv = document.createElement("canvas"); cv.width = img.width; cv.height = img.height; const g = cv.getContext("2d"); g.drawImage(img, 0, 0);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.flipY = P.mats.helmet.map.flipY; P.mats.helmet.map = t; P.mats.helmet.needsUpdate = true; P.helmetCanvas = { cv, g, t }; }
const RQ = (n) => P.restQ[n];
// hand frames measured on the rig: fingers (hand → middle knuckle), palm normal (out of the palm), in the hand bone's own frame
const HF = {}; { P.root.updateMatrixWorld(true);
  for (const sd of ["L", "R"]) { const h = P.bones[`Bip01 ${sd} Hand`], f2 = P.wpos(`Bip01 ${sd} Finger2`), f1 = P.wpos(`Bip01 ${sd} Finger1`), f4 = P.wpos(`Bip01 ${sd} Finger4`), hp = P.wpos(`Bip01 ${sd} Hand`);
    const F = f2.clone().sub(hp).normalize(), lat = f1.clone().sub(f4).normalize(); let N = F.clone().cross(lat).normalize(); if (sd === "R") N.negate();
    const qi = h.getWorldQuaternion(new THREE.Quaternion()).invert(); HF[sd] = { f: F.applyQuaternion(qi), n: N.applyQuaternion(qi), len: f2.distanceTo(hp) }; } }
function setWorldQ(b, wq) { const pq = b.parent.getWorldQuaternion(new THREE.Quaternion()); b.quaternion.copy(pq.invert().multiply(wq)); b.updateMatrixWorld(true); }
// orient a hand: fingers along F, palm facing N (world). For a palm on a surface with outward normal n, pass N = −n.
function aimHand(sd, F, N) { const h = HF[sd]; const f = h.f, n = h.n.clone().addScaledVector(h.f, -h.n.dot(h.f)).normalize();
  const Ml = new THREE.Matrix4().makeBasis(f, n, f.clone().cross(n)), Fw = F.clone().normalize(), Nw = N.clone().addScaledVector(Fw, -N.dot(Fw)).normalize();
  const Mw = new THREE.Matrix4().makeBasis(Fw, Nw, Fw.clone().cross(Nw)); const Rm = Mw.multiply(Ml.transpose()); setWorldQ(P.bones[`Bip01 ${sd} Hand`], new THREE.Quaternion().setFromRotationMatrix(Rm)); }
// curl the fingers of one hand (k 0…1, one chain; k = 1 is a closed power grip, ~0.25 a relaxed hand). MEASURED on the rig (2026-12-16): +z on a finger bone
// bends it toward the palm (−z bent the fingers backward: the "open stop-sign hands" the owner saw). Thumb base: +z swings it across the palm,
// −y (R) / +y (L) brings it toward the palm; its two outer joints flex about +z.
function curl(sd, k, thumb = 0.3) { for (let f = 1; f <= 4; f++) { const parts = [`Bip01 ${sd} Finger${f}`, `Bip01 ${sd} Finger${f}1`, `Bip01 ${sd} Finger${f}2`]; const amt = [1.25, 1.6, 0.9];   // rad at k = 1: a full power grip (MCP ~72°, PIP ~92°, DIP ~52°)
    const spread = (f - 2.5) * 0.04 * (1 - k);   // relaxed fingers fan a little; a fist closes them together
    parts.forEach((n, i) => { const b = P.bones[n]; if (b) b.quaternion.copy(RQ(n)).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0, i === 0 ? spread : 0, k * amt[i]))); }); }
  const s0 = sd === "R" ? -1 : 1, b0 = P.bones[`Bip01 ${sd} Finger0`]; if (b0) b0.quaternion.copy(RQ(`Bip01 ${sd} Finger0`)).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0, s0 * 0.55 * thumb, 0.45 * Math.max(0, thumb))));   // thumb < 0: swung back off the palm
  for (const n of [`Bip01 ${sd} Finger01`, `Bip01 ${sd} Finger02`]) { const b = P.bones[n]; if (b) b.quaternion.copy(RQ(n)).multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), Math.max(0, thumb) * 0.55 + (window.TFLEX ?? 0) * 0)); } }
// one finger only (f 1…4), same chain as curl()
function curlF(sd, f, k) { const amt = [1.25, 1.6, 0.9]; [`Bip01 ${sd} Finger${f}`, `Bip01 ${sd} Finger${f}1`, `Bip01 ${sd} Finger${f}2`].forEach((n, i) => { const b = P.bones[n]; if (b) b.quaternion.copy(RQ(n)).multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), k * amt[i])); }); }
// one finger by joint: m = MCP (knuckle), q = PIP; the DIP follows the PIP at 2/3 (the two outer joints share a tendon)
function curlJ(sd, f, m, q) { [m, q, q * 0.67].forEach((a, i) => { const n = `Bip01 ${sd} Finger${f}${["", "1", "2"][i]}`, b = P.bones[n]; if (b) b.quaternion.copy(RQ(n)).multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), a)); }); }
// bend a spine / neck / head bone: fwd = bow forward (rad), turn = twist about the spine, side = lean sideways.
// Biped spine bones: local x runs along the bone (twist), local z bows forward (measured: +0.5 rad on Spine moves the head 27 cm forward).
const rotB = (n, fwd, turn = 0, side = 0) => { const b = P.bones[n]; if (b) b.quaternion.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(turn, side, fwd))); };
// the stinger (electrode holder): an insulated handle (along local +z, centre at the origin), a copper jaw at its front, the electrode clamped in the
// jaw and bent ~57° from the handle (real holders grip the rod at an angle); the welding cable leaves the back of the handle (rebuilt per frame in world)
const ST = { half: 0.085, r: 0.017, jaw: 0.14, rod: 0.25, bend: 1.0 };   // rod part-burnt (a fresh 3.2-mm rod is 35 cm), clamped ~57° off the handle
const stinger = new THREE.Group(); { const blk = new THREE.MeshStandardMaterial({ color: 0x1c1c1c, roughness: 0.55 }), cu = new THREE.MeshStandardMaterial({ color: 0xb87333, metalness: 0.9, roughness: 0.35 });
  const hd = new THREE.Mesh(new THREE.CylinderGeometry(ST.r, ST.r * 1.12, ST.half * 2, 16).rotateX(Math.PI / 2), blk); stinger.add(hd);
  for (const z of [-0.05, -0.01, 0.03]) { const rg = new THREE.Mesh(new THREE.TorusGeometry(ST.r * 1.05, 0.0025, 6, 16), blk); rg.position.z = z; stinger.add(rg); }   // grip ribs
  const guard = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.008, 18).rotateX(Math.PI / 2), blk); guard.position.z = ST.half + 0.004; stinger.add(guard);
  const jaw = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.03, 0.05), cu); jaw.position.z = ST.half + 0.033; stinger.add(jaw);
  const rd = V(0, -Math.sin(ST.bend), Math.cos(ST.bend)); const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.0016, 0.0016, 1, 6).translate(0, 0.5, 0), new THREE.MeshStandardMaterial({ color: 0x7d6a55, roughness: 0.6 }));
  rod.quaternion.setFromUnitVectors(V(0, 1, 0), rd); rod.position.set(0, 0, ST.jaw); rod.scale.y = ST.rod; stinger.add(rod); stinger.userData.rod = rod;
  stinger.traverse((o) => { if (o.isMesh) o.castShadow = true; }); scene.add(stinger); }
const cableM = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshStandardMaterial({ color: 0x151515, roughness: 0.7 })); cableM.castShadow = true; scene.add(cableM);
// place the stinger from the arc: rod tip on the arc point, rod along dirS; the handle lifts 57° above the rod in the vertical plane through it
function placeStinger(tip, dirS) { const up = V(0, 1, 0).addScaledVector(dirS, -dirS.y).normalize(), b = ST.bend;
  const A = dirS.clone().multiplyScalar(Math.cos(b)).addScaledVector(up, Math.sin(b)).normalize(), Y = dirS.clone().multiplyScalar(-Math.sin(b)).addScaledVector(up, Math.cos(b)).normalize();
  const X = Y.clone().cross(A).normalize(); stinger.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, A));
  const C = tip.clone().addScaledVector(dirS, -ST.rod).addScaledVector(A, -ST.jaw); stinger.position.copy(C); stinger.visible = true; stinger.updateMatrixWorld(true); return { C, A }; }
function drawCable(from, back) { const g = (x) => Math.max(0.02, heightAt(x.x, x.z) + 0.015);   // from the handle's back end, a sagging loop down to the ground and away
  const p1 = from.clone().addScaledVector(back, 0.12).add(V(0, -0.1, 0)), p2 = from.clone().addScaledVector(back, 0.2).add(V(0.12, 0, 0)); p2.y = Math.max(g(p2) + 0.25, from.y - 0.5);
  const p3 = from.clone().addScaledVector(back, 0.35).add(V(0.35, 0, 0)); p3.y = g(p3); const p4 = p3.clone().add(V(0.9, 0, -0.6)); p4.y = g(p4); const p5 = p4.clone().add(V(1.6, 0, -1.1)); p5.y = g(p5);
  cableM.geometry.dispose(); cableM.geometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([from, p1, p2, p3, p4, p5]), 60, 0.011, 8); cableM.visible = true; }
// a welding helmet (flip-down shell with its dark lens), fixed to the head bone: calibrated once on the rest pose from the head mesh's own bounds
const shield = new THREE.Group(); { const m = new THREE.MeshPhysicalMaterial({ color: 0x1d2420, roughness: 0.5, clearcoat: 0.35, side: THREE.DoubleSide });
  shield.userData.mat = m; scene.add(shield); shield.matrixAutoUpdate = false; }
let SHIELD_OFF = null;
function buildShield() { // head-skinned vertices at rest (facing +z) → face front, width, eye height; a curved shell 3 cm clear of the nose, chin to brow
  placeP(0, 0, 0); P.root.position.y = 0; P.root.updateMatrixWorld(true); const hb = P.bones["Bip01 Head"], bx = new THREE.Box3(), v = V(), FV = [];
  for (const m of P.meshes) { if (!m.isSkinnedMesh || m.material === P.mats.helmet) continue; const si = m.geometry.attributes.skinIndex, sw = m.geometry.attributes.skinWeight;   // the face, not the hard hat
    const hat = new Set(); if (Array.isArray(m.material) && m.geometry.index) for (const gr of m.geometry.groups) if (m.material[gr.materialIndex] === P.mats.helmet) for (let q = gr.start; q < gr.start + gr.count; q++) hat.add(m.geometry.index.getX(q));
    for (let i = 0; i < si.count; i++) { let bi = -1, bw = 0; for (let c = 0; c < 4; c++) { const w = sw.getComponent(i, c); if (w > bw) { bw = w; bi = si.getComponent(i, c); } }
      if (m.skeleton.bones[bi] === hb && bw > 0.6 && !hat.has(i)) { m.getVertexPosition(i, v); v.applyMatrix4(m.matrixWorld); bx.expandByPoint(v); FV.push(v.clone()); } } }
  // measured on rb-worker (2 cm bands): chin ~min+0.03, nose tip z 0.153 at min+0.08, eyes ~min+0.12, the hat brim from min+0.14 (z 0.177) — so the face band stops below the brim
  const mn = bx.min.y, band = FV.filter((q) => q.y > mn + 0.02 && q.y < mn + 0.13); const fz = Math.max(...band.map((q) => q.z)), half = Math.max(...band.map((q) => Math.abs(q.x)));
  const cz = 0.0, rr = fz - cz + 0.045, sx = (half + 0.032) / rr, eyeY = mn + 0.12, top = mn + 0.15, bot = mn - 0.01, H = top - bot, th = 2.6;
  window.SHIELDDBG = { mn, fz, half, rr, sx, eyeY, H };
  const shell = new THREE.Mesh(new THREE.CylinderGeometry(rr, rr * 0.94, H, 40, 1, true, -th / 2, th), shield.userData.mat); shell.position.set(0, (top + bot) / 2, cz); shell.scale.x = sx;
  const lens = new THREE.Mesh(new THREE.PlaneGeometry(0.1, 0.045), new THREE.MeshPhysicalMaterial({ color: 0x0b2416, roughness: 0.04, clearcoat: 1, metalness: 0.3 })); lens.position.set(0, eyeY, cz + rr + 0.003);
  const frame = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.062, 0.006), new THREE.MeshStandardMaterial({ color: 0x0d0f0e, roughness: 0.6 })); frame.position.set(0, eyeY, cz + rr);
  const G = new THREE.Group(); G.add(shell, frame, lens);
  for (const s of [-1, 1]) { const k = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.012, 16).rotateZ(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x2a2d2b, roughness: 0.5 })); k.position.set(s * (rr * sx + 0.004), eyeY + 0.02, cz + 0.01); G.add(k); }   // pivot bosses (hard-hat adapter)
  G.traverse((o) => { if (o.isMesh) o.castShadow = true; }); shield.add(G); G.updateMatrixWorld(true);
  SHIELD_OFF = hb.matrixWorld.clone().invert(); }   // shield world (rest) = identity in avatar space → per frame: head.matrixWorld × SHIELD_OFF
function shieldFollow() { shield.matrix.multiplyMatrices(P.bones["Bip01 Head"].matrixWorld, SHIELD_OFF); shield.matrixWorldNeedsUpdate = true; shield.updateMatrixWorld(true); shield.visible = true; }
window.DBGX = { P, shield, stinger, A2, A1 };

// hand contact solver: the skinned hand's real vertices are measured against the surface (signed distance sdf), and the wrist target is moved
// along the surface normal until the lowest vertex sits 1 mm off it (no fingers inside the steel, no floating palm)
const _hv = {}, _v = V();
function handV(sd) { if (_hv[sd]) return _hv[sd]; const L = [], re = new RegExp(`^Bip01 ${sd} (Hand|Finger)`);
  for (const m of P.meshes) { if (!m.isSkinnedMesh) continue; const si = m.geometry.attributes.skinIndex, sw = m.geometry.attributes.skinWeight;
    for (let i = 0; i < si.count; i++) { let bi = -1, bw = 0; for (let c = 0; c < 4; c++) { const w = sw.getComponent(i, c); if (w > bw) { bw = w; bi = si.getComponent(i, c); } }
      const b = m.skeleton.bones[bi]; if (b && re.test(b.name.replace(/_/g, " ").replace(/^Bip0\d/, "Bip01"))) L.push([m, i]); } }
  return (_hv[sd] = L); }
function handGap(sd, sdf) { let lo = Infinity; for (const [m, i] of handV(sd)) { m.getVertexPosition(i, _v); _v.applyMatrix4(m.matrixWorld); lo = Math.min(lo, sdf(_v)); } return lo; }
// the same, split: thumb vertices vs the rest of the hand (a grip places the palm + fingers first, then wraps the thumb)
const _hvT = {}; function handVT(sd) { if (_hvT[sd]) return _hvT[sd]; const T = [], O = [];
  for (const [m, i] of handV(sd)) { const si = m.geometry.attributes.skinIndex, sw = m.geometry.attributes.skinWeight; let bi = -1, bw = 0; for (let c = 0; c < 4; c++) { const w = sw.getComponent(i, c); if (w > bw) { bw = w; bi = si.getComponent(i, c); } }
    (/Finger0/.test(m.skeleton.bones[bi].name) ? T : O).push([m, i]); } return (_hvT[sd] = { T, O }); }
const _hvF = {}; function handVF(sd, f) { const key = sd + f; if (_hvF[key]) return _hvF[key]; const L = [], re = new RegExp(`Finger${f}\\d?$`);
  for (const [m, i] of handV(sd)) { const si = m.geometry.attributes.skinIndex, sw = m.geometry.attributes.skinWeight; let bi = -1, bw = 0; for (let c = 0; c < 4; c++) { const w = sw.getComponent(i, c); if (w > bw) { bw = w; bi = si.getComponent(i, c); } }
    if (re.test(m.skeleton.bones[bi].name)) L.push([m, i]); } return (_hvF[key] = L); }
const _hvS = {}; function handVS(sd, f, j) { const key = sd + f + j; if (_hvS[key]) return _hvS[key]; const re = new RegExp(`Finger${f}${["", "1", "2"][j]}$`), L = [];
  for (const [m, i] of handV(sd)) { const si = m.geometry.attributes.skinIndex, sw = m.geometry.attributes.skinWeight; let bi = -1, bw = 0; for (let c = 0; c < 4; c++) { const w = sw.getComponent(i, c); if (w > bw) { bw = w; bi = si.getComponent(i, c); } }
    if (re.test(m.skeleton.bones[bi].name)) L.push([m, i]); } return (_hvS[key] = L); }
function gapOf(list, sdf) { let lo = Infinity; for (const [m, i] of list) { m.getVertexPosition(i, _v); _v.applyMatrix4(m.matrixWorld); lo = Math.min(lo, sdf(_v)); } return lo; }
function settleHand(sd, w, pole, F, Nsurf, sdf, c, th, gap = 0.001) { let d = 0;
  for (let it = 0; it < 5; it++) { P.ik(sd, "arm", w, pole); aimHand(sd, F, Nsurf.clone().negate()); curl(sd, c, th); P.root.updateMatrixWorld(true); d = handGap(sd, sdf); if (Math.abs(d - gap) < 0.0007) break; w.addScaledVector(Nsurf, -(d - gap)); }
  window.HANDQC = Math.min(window.HANDQC ?? Infinity, d); return d; }
// hammer grip on a cylinder handle (centre C, axis A toward the index side; tilt: the handle crosses the palm diagonally, index knuckle → heel of the hand): orient the hand (metacarpals ⟂ A, palm facing the handle), move the
// wrist so the fist's hole sits on the handle, then close the fingers by bisection until the skin stops 1 mm off the handle (sdf). QC → window.HANDQC.
function gripHandle(sd, C, A, Fhint, sdf, tilt = 0, R0 = ST.r, poleIn = null) { let w = C.clone(), F = Fhint.clone().addScaledVector(A, -Fhint.dot(A)).normalize(), N = A.clone().cross(F).normalize(); F.applyAxisAngle(N, tilt); const pole = poleIn || V(0.6, -1, -0.2).normalize();
  for (let it = 0; it < 4; it++) {
    P.ik(sd, "arm", w, pole); aimHand(sd, F, N); P.root.updateMatrixWorld(true);
    const idx = P.wpos(`Bip01 ${sd} Finger1`).sub(P.wpos(`Bip01 ${sd} Finger4`)); if (idx.dot(A) < 0) { N.negate(); aimHand(sd, F, N); P.root.updateMatrixWorld(true); }
    const k2 = P.wpos(`Bip01 ${sd} Finger2`); const hole = k2.clone().addScaledVector(F, window.GF ?? -0.015).addScaledVector(N, R0 + 0.022);   // the handle lies in the hollow under the knuckles: a bent-90° base phalanx meets its far side
    w.add(C.clone().sub(hole)); }
  // close the hand to a working fist, then slide the whole hand along the palm normal until the nearest skin is 1 mm off the handle
  // (rule: if a finger would go in, lift the hand, never fold the joints harder); then close the fingers as far as they go without touching
  for (let it = 0; it < 5; it++) { P.ik(sd, "arm", w, pole); aimHand(sd, F, N); curl(sd, 0, -1); P.root.updateMatrixWorld(true); const g = gapOf(handVT(sd).O, sdf); if (Math.abs(g - 0.001) < 0.0005) break; w.addScaledVector(N, -(0.001 - g)); }
  // each finger wraps like a real one closing on a bar. For each knuckle (MCP) angle the middle joint (PIP, tip joint at 2/3) closes until the outer
  // phalanges meet the handle (bisection, 0.5 mm clear; the palm skin next to the knuckles must stay clear too); of those, take the pose whose three
  // phalanges lie closest to the handle (least summed gap) — the finger conforms to it like skin pressed round a bar. (A finger turned about its
  // knuckle alone met the handle with its middle and stopped short: "the hand beside the handle"; maximal closing alone gave a hook with a gap.)
  curl(sd, 0, -1); P.root.updateMatrixWorld(true); const KF = [], PV = handVT(sd).O.filter(([m, i]) => { const si = m.geometry.attributes.skinIndex, sw = m.geometry.attributes.skinWeight; let bi = -1, bw = 0; for (let c = 0; c < 4; c++) { const w = sw.getComponent(i, c); if (w > bw) { bw = w; bi = si.getComponent(i, c); } } return /Hand$/.test(m.skeleton.bones[bi].name); });
  for (let f = 1; f <= 4; f++) { const L = handVF(sd, f), S3 = [0, 1, 2].map((j) => handVS(sd, f, j)), rb = P.bones[`Bip01 ${sd} Finger${f}`];
    const set = (m, q) => { curlJ(sd, f, m, q); rb.updateMatrixWorld(true); }, ok = (m, q) => { set(m, q); return gapOf(L, sdf) > 0.0005 && gapOf(PV, sdf) > 0.0005; };
    let best = [0, 0], bs = Infinity;
    for (let m = 0; m <= 1.6001; m += 0.08) { let lo = 0, hi = 1.85; if (ok(m, hi)) lo = hi; else if (ok(m, 0)) { for (let i = 0; i < 7; i++) { const q = (lo + hi) / 2; if (ok(m, q)) lo = q; else hi = q; } } else continue;
      set(m, lo); const sc = S3.reduce((x, Lj) => x + Math.min(0.03, gapOf(Lj, sdf)), 0); if (sc < bs) { bs = sc; best = [m, lo]; } }
    set(best[0], best[1]); KF.push(best); }
  P.root.updateMatrixWorld(true); const lo = KF.reduce((x, y) => x + y[0] + y[1], 0) / 8; window["GRIPKF_" + sd] = KF.map((k) => k.map((x) => +x.toFixed(2)));
  // the thumb wraps the other way round the handle: base swung toward the palm (y) and across it (z), its two joints flexed (IP at 0.8 of MCP);
  // the same rule — every pose clear of the handle by 0.5 mm, of those the one lying closest along all three segments
  const s0 = sd === "R" ? -1 : 1, TB = [`Bip01 ${sd} Finger0`, `Bip01 ${sd} Finger01`, `Bip01 ${sd} Finger02`], T3 = [0, 1, 2].map((j) => handVS(sd, 0, j)), TL = handVT(sd).T, tb = P.bones[TB[0]];
  const setTh = (y, z, q) => { tb.quaternion.copy(RQ(TB[0])).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0, s0 * y, z))); [q, q * 0.8].forEach((a, i) => P.bones[TB[i + 1]].quaternion.copy(RQ(TB[i + 1])).multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), a))); tb.updateMatrixWorld(true); };
  const okT = (y, z, q) => { setTh(y, z, q); return gapOf(TL, sdf) > 0.0005 && gapOf(PV, sdf) > 0.0005; };
  let TT = [-0.55, 0, 0], ts = Infinity;
  for (let y = -0.6; y <= 0.9001; y += 0.15) for (let z = 0; z <= 1.0001; z += 0.1) { let lo = 0, hi = 1.3; if (okT(y, z, hi)) lo = hi; else if (okT(y, z, 0)) { for (let i = 0; i < 6; i++) { const q = (lo + hi) / 2; if (okT(y, z, q)) lo = q; else hi = q; } } else continue;
    setTh(y, z, lo); const sc = T3.reduce((x, Lj) => x + Math.min(0.03, gapOf(Lj, sdf)), 0); if (sc < ts) { ts = sc; TT = [y, z, lo]; } }
  setTh(...TT); window.GRIPT = TT.map((x) => +x.toFixed(2));
  P.root.updateMatrixWorld(true); let d = handGap(sd, sdf);
  // (no lift afterwards: with the fingers wrapped round, moving the hand off the handle pushes them into its far side; d < 0 is a QC failure)
  if (window.GAPDBG) { const by = {}; const re = new RegExp(`^Bip01 ${sd} (Hand|Finger)`);
    for (const m of P.meshes) { if (!m.isSkinnedMesh) continue; const si = m.geometry.attributes.skinIndex, sw = m.geometry.attributes.skinWeight;
      for (const [mm, i] of handV(sd)) { if (mm !== m) continue; let bi = -1, bw = 0; for (let c = 0; c < 4; c++) { const ww = sw.getComponent(i, c); if (ww > bw) { bw = ww; bi = si.getComponent(i, c); } }
        m.getVertexPosition(i, _v); _v.applyMatrix4(m.matrixWorld); const g = sdf(_v), n = m.skeleton.bones[bi].name; by[n] = Math.min(by[n] ?? 9, +g.toFixed(4)); } } window["GAPBY_" + sd] = by; }
  { const h = P.wpos(`Bip01 ${sd} Hand`), k2 = P.wpos(`Bip01 ${sd} Finger2`); window["GRIPDBG_" + sd] = window.GRIPDBG = { hole: k2.clone().addScaledVector(F, -0.012).addScaledVector(N, ST.r + 0.013).toArray().map((x) => +x.toFixed(3)), C: C.toArray().map((x) => +x.toFixed(3)), w: w.toArray().map((x) => +x.toFixed(3)), h: h.toArray().map((x) => +x.toFixed(3)), N: N.toArray().map((x) => +x.toFixed(2)), F: F.toArray().map((x) => +x.toFixed(2)), A: A.toArray().map((x) => +x.toFixed(2)) }; } window.HANDQC = Math.min(window.HANDQC ?? Infinity, d); window.GRIPK = lo; return d; }
// pose the worker. kinds: "weld" (kneeling at the dawn weld), "touch" (k: 0 reach … 1 hand on … 2 pulled back), "stand" (hand on a pipe at hp, optional), "look"
function placeP(x, z, yaw) { for (const [n, b] of Object.entries(P.bones)) { b.quaternion.copy(P.restQ[n]); b.position.copy(P.restP[n]); } P.root.position.set(x, heightAt(x, z), z); P.root.rotation.y = yaw; P.root.updateMatrixWorld(true); }
const fwOf = (yaw) => V(Math.sin(yaw), 0, Math.cos(yaw)), lfOf = (yaw) => V(Math.cos(yaw), 0, -Math.sin(yaw));
function shiftPelvis(dv) { const pel = P.bones["Bip01 Pelvis"]; const wp = pel.getWorldPosition(V()).add(dv); pel.parent.updateMatrixWorld(true); pel.position.copy(pel.parent.worldToLocal(wp)); P.root.updateMatrixWorld(true); }
function breathe(t, k = 1) { rotB("Bip01 Spine1", 0.012 * k * Math.sin(t * 1.6), 0, 0); rotB("Bip01 Spine2", 0.012 * k * Math.sin(t * 1.6 + 0.4), 0, 0); }
const palmOn = (sd, surf, F, N, lift = 0.012) => { // put the palm centre on a surface point: wrist = surf + N·lift − F·(palm offset)
  const h = HF[sd]; const w = surf.clone().addScaledVector(N, lift + 0.018).addScaledVector(F, -h.len * 0.62); return w; };
function poseWorker(kind, t, o = {}) {
  if (kind === "weld") { const x = 1.07, z = WZ + 0.1, yaw = -Math.PI / 2; placeP(x, z, yaw); const fw = fwOf(yaw), lf = lfOf(yaw), base = V(x, 0, z);
    // kneeling on the right knee, left foot planted forward, torso bowed toward the joint
    shiftPelvis(V(0, -0.44, 0).addScaledVector(fw, -0.1)); rotB("Bip01 Spine", 0.2, 0, 0); rotB("Bip01 Spine1", 0.12, 0, 0.04); breathe(t);
    P.ik("L", "leg", base.clone().addScaledVector(fw, 0.36).addScaledVector(lf, 0.17).setY(0.09), fw.clone());
    P.ik("R", "leg", base.clone().addScaledVector(fw, -0.52).addScaledVector(lf, -0.15).setY(0.12), fw.clone().add(V(0, -0.6, 0)));
    rotB("Bip01 Neck", 0.12, 0, 0); rotB("Bip01 Head", 0.3, -0.1, 0); P.root.updateMatrixWorld(true);
    const ang = 0.42 + 0.05 * Math.sin(t * 0.9);                            // the arc point on the joint's near flank (rad above the side), creeping round
    const tip = V(Math.cos(ang) * (R + 0.004), PY + Math.sin(ang) * (R + 0.004), WZ);
    const dirS = V(-0.85, -0.2, -0.3).normalize();                          // the electrode: into the joint, dragged back a little (his right is −z)
    const { C, A } = placeStinger(tip, dirS);
    // the right hand closes round the handle: hammer grip, index at the jaw end; metacarpals follow the forearm (neutral wrist)
    const sdfH = (v) => { const d = v.clone().sub(C), u = THREE.MathUtils.clamp(d.dot(A), -ST.half, ST.half); return d.addScaledVector(A, -u).length() - ST.r * 1.05; };
    gripHandle("R", C, A, V(0.1, -1, -0.6).normalize(), sdfH, window.GTILT ?? 0);
    // the left hand steadies the right forearm from below, just behind the wrist (the usual two-handed hold): the same grip solver round the sleeve
    { const wr = P.wpos("Bip01 R Hand"), fa = P.wpos("Bip01 R Forearm"), Af = wr.clone().sub(fa).normalize(), Cf = fa.clone().lerp(wr, 0.85), rS = 0.034;
      const sdfF = (v) => { const d = v.clone().sub(fa), L = wr.distanceTo(fa), u = THREE.MathUtils.clamp(d.dot(Af), 0, L); return d.addScaledVector(Af, -u).length() - rS; };
      gripHandle("L", Cf, Af, lf.clone().negate(), sdfF, 0, rS, V(0.2, -1, 0.7).normalize()); }
    P.root.updateMatrixWorld(true); shieldFollow();
    drawCable(C.clone().addScaledVector(A, -ST.half), A.clone().negate());
    return { tip, dirS }; }
  cableM.visible = false;
  stinger.visible = false;
  if (kind === "touch") { const k = o.k, ty = k > 1.25 ? (o.ty || 0) : 0;
    // a reach, the palm laid flat on the hot steel, then the withdrawal reflex: the hand jerks up and back to the chest within ~0.2 s (elbow bends,
    // shoulder lifts, torso flinches back), shakes loose, and once it settles he turns the palm up to look at it, the left hand cradling the wrist
    const yank = k > 1.25 ? sm(ty / 0.22) : 0, look = k > 1.25 ? sm((ty - 0.5) / 0.5) : 0, hold = k > 1.25 ? sm((ty - 0.62) / 0.4) : 0, shake = yank * Math.exp(-Math.max(0, ty - 0.12) * 3.2) * (1 - look);
    const x = 0.62, z = 8.25, yaw = -Math.PI / 2; placeP(x, z, yaw); P.ground((a, b) => heightAt(a, b), { plant: true }); breathe(t);
    const fw = fwOf(yaw), lf = lfOf(yaw), reach = sm(Math.min(k, 1));
    const lean = reach * 0.1 * (1 - yank) - 0.07 * yank * (1 - look) + 0.04 * look; rotB("Bip01 Spine", lean, -0.06 * yank * (1 - look), 0); rotB("Bip01 Spine1", lean * 0.5, 0, 0); P.root.updateMatrixWorld(true);
    const th = 0.25, surf = V(Math.sin(th) * R, PY + Math.cos(th) * R, 8.06), N = V(Math.sin(th), Math.cos(th), 0), F = V(-Math.cos(th), Math.sin(th), 0).multiplyScalar(0.55).add(V(0, 0, 0.2)).normalize();   // on the crown, just on his side of it (the camera sees over the pipe), fingers pointing across
    const on = palmOn("R", surf, F, N), sh = P.wpos("Bip01 R UpperArm"), rest = sh.clone().add(V(-0.03, -0.52, -0.05));   // he faces −x, his right is −z
    const jerk = sh.clone().addScaledVector(fw, 0.16).add(V(0, -0.03, 0)).addScaledVector(lf, -0.04);   // snapped up and back to the shoulder, elbow bent hard
    const view = P.wpos("Bip01 Neck").addScaledVector(fw, 0.26).add(V(0, -0.2, 0)).addScaledVector(lf, -0.05);   // in front of the chest, where he can see the palm
    const pin = N.clone().negate(); let w, aF = F, aN = pin, c = 0.12, pole = V(0.4, -0.9, -0.3).normalize();
    if (k < 1) { const e = sm(k); w = rest.clone().lerp(on.clone().add(V(0.03, 0.06, 0).multiplyScalar(1 - e)), e); aF = V(-0.3, -1, 0).lerp(F, e).normalize(); aN = V(0, 0, 1).lerp(pin, e).normalize(); }
    else if (k < 1.25) { w = on; }
    else { const f = 7.5;   // the shake: a loose flap of the wrist at ~7 Hz, dying away
      w = on.clone().lerp(jerk, yank).lerp(view, look).add(V(0.012 * Math.sin(t * f * 6.28), 0.03 * Math.sin(t * f * 6.28 + 1), 0.012 * Math.cos(t * f * 6.28)).multiplyScalar(shake));
      const aFj = fw.clone().add(V(0, 0.35, 0)).addScaledVector(lf, 0.3).normalize(), aNj = V(0, -1, 0).addScaledVector(fw, 0.35).normalize();   // jerked back to the chest: fingers forward, palm down, half closed
      aF = F.clone().lerp(aFj, yank).lerp(fw.clone().addScaledVector(lf, 0.2).add(V(0, 0.15, 0)), look).normalize();
      aN = pin.clone().lerp(aNj, yank).lerp(V(0.55, 1, 0), look).applyAxisAngle(lf, 0.6 * shake * Math.sin(t * f * 6.28 + 2)).normalize(); c = 0.12 + 0.35 * yank - 0.12 * look; pole = V(0.3, -1, -0.45).normalize(); }
    if (k >= 0.97 && k < 1.25) settleHand("R", w.clone(), pole, F, N, (v) => Math.hypot(v.x, v.y - PY) - R, c, 0.2);
    else { P.ik("R", "arm", w, pole); aimHand("R", aF, aN); curl("R", c, 0.2); }
    // the left hand hangs relaxed, then comes up under the right wrist, palm up, and cradles it
    P.root.updateMatrixWorld(true); const lRest = P.wpos("Bip01 L UpperArm").add(V(-0.03, -0.52, 0.05)), lHold = P.wpos("Bip01 R Hand").add(V(0.07, -0.07, 0)).addScaledVector(lf, 0.02);
    P.ik("L", "arm", lRest.lerp(lHold, hold), V(0.3, -1, 0.5).normalize()); if (hold > 0) aimHand("L", V(0, -0.5, 1).lerp(lf.clone().negate().addScaledVector(fw, 0.4), hold).normalize(), V(0, 0, -1).lerp(V(0, 1, 0), hold).normalize()); curl("L", 0.25 + 0.3 * hold, 0.2);
    // head: eyes on the hand as it reaches; jerks up and back at the burn; then bows to look at the palm
    rotB("Bip01 Neck", 0.06 + 0.04 * reach - 0.12 * yank * (1 - look) + 0.05 * look, 0, 0); rotB("Bip01 Head", 0.08 + 0.1 * reach - 0.22 * yank * (1 - look) + 0.1 * look, 0.12 * yank * (1 - look), 0);
    P.root.updateMatrixWorld(true); return { surf }; }
  if (kind === "stand") { placeP(o.x, o.z, o.yaw); P.ground((a, b) => heightAt(a, b), { plant: true }); breathe(t); const fw = fwOf(o.yaw), lf = lfOf(o.yaw);
    P.ik("L", "arm", P.wpos("Bip01 L UpperArm").add(V(0, -0.55, 0)).addScaledVector(lf, 0.08), fw.clone().negate()); curl("L", 0.35);
    if (o.hand) { if (o.sdf) settleHand("R", palmOn("R", o.hand, o.F, o.N), o.pole || V(0.3, -1, 0.3).normalize(), o.F, o.N, o.sdf, 0.18, 0.2);
      else { P.ik("R", "arm", palmOn("R", o.hand, o.F, o.N), o.pole || V(0.3, -1, 0.3).normalize()); aimHand("R", o.F, o.N.clone().negate()); curl("R", 0.18, 0.2); } }
    else { P.ik("R", "arm", P.wpos("Bip01 R UpperArm").add(V(0, -0.55, 0)).addScaledVector(lf, -0.08), fw.clone().negate()); curl("R", 0.35); }
    rotB("Bip01 Head", o.head || 0, o.turn || 0, 0); P.root.updateMatrixWorld(true); }
}

buildShield();

// ---------------------------------------------------------------- effects: arc light + sparks, dust puffs, the oil jet, the crack
const radTex = (stops) => { const c = document.createElement("canvas"); c.width = c.height = 128; const g = c.getContext("2d"); const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); stops.forEach(([o, col]) => gr.addColorStop(o, col)); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
const arcTex = radTex([[0, "rgba(255,255,255,1)"], [0.12, "rgba(220,235,255,0.95)"], [0.35, "rgba(140,180,255,0.35)"], [1, "rgba(80,120,255,0)"]]);
const arcSpr = new THREE.Sprite(new THREE.SpriteMaterial({ map: arcTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false })); arcSpr.scale.setScalar(0.12); scene.add(arcSpr);
const arcL = new THREE.PointLight(0xcfe0ff, 0, 9, 1.6); scene.add(arcL);
const sparkG = new THREE.CylinderGeometry(0.0012, 0.0012, 1, 4).translate(0, 0.5, 0); const NSP = 90;
const sparks = new THREE.InstancedMesh(sparkG, new THREE.MeshBasicMaterial({ color: new THREE.Color(1.0, 0.62, 0.22).multiplyScalar(3), toneMapped: false }), NSP); sparks.frustumCulled = false; scene.add(sparks);
function drawSparks(t, tip) { const M = new THREE.Matrix4(), Q = new THREE.Quaternion(); let n = 0;
  for (let i = 0; i < NSP; i++) { const life = 0.35 + rnd(i, 1) * 0.5, t0 = Math.floor((t - rnd(i, 2) * life) / life) * life + rnd(i, 2) * life, a = t - t0; const seed = Math.floor((t - rnd(i, 2) * life) / life) * 13 + i;
    const v = V((rnd(seed, 3) - 0.2) * 2.2, rnd(seed, 4) * 1.8 - 0.2, (rnd(seed, 5) - 0.5) * 2.4); const p = tip.clone().addScaledVector(v, a).add(V(0, -4.9 * a * a, 0)); if (p.y < 0.02) continue;
    const vel = v.clone().add(V(0, -9.8 * a, 0)); const len = Math.min(0.06, vel.length() * 0.018); Q.setFromUnitVectors(V(0, 1, 0), vel.clone().normalize()); M.compose(p, Q, V(1, len, 1)); sparks.setMatrixAt(n++, M); }
  sparks.count = n; sparks.instanceMatrix.needsUpdate = true; }
const puffTex = radTex([[0, "rgba(235,220,195,0.55)"], [0.5, "rgba(225,205,175,0.25)"], [1, "rgba(220,200,170,0)"]]);
const NPF = 160, puffs = Array.from({ length: NPF }, () => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffTex, transparent: true, depthWrite: false, opacity: 0 })); s.visible = false; scene.add(s); return s; });
let puffI = 0; function puff(p, size, op, col = 0xffffff) { if (puffI >= NPF) return; const s = puffs[puffI++]; s.position.copy(p); s.scale.setScalar(size); s.material.opacity = op; s.material.color.set(col); s.visible = true; }
// dust burst: n puffs that spread and fade over 2.5 s from time t0 at point p
function dust(t, t0, p, n = 12, R0 = 1.2, col = 0xffffff, dur = 2.6) { const a = t - t0; if (a < 0 || a > dur) return; for (let i = 0; i < n; i++) { const ang = rnd(i, 7) * TAU, r = R0 * (0.3 + a * 0.9) * (0.5 + rnd(i, 8));
  puff(p.clone().add(V(Math.cos(ang) * r, 0.2 + a * (0.3 + rnd(i, 9) * 0.6), Math.sin(ang) * r)), 1.2 + a * 1.6 * (0.6 + rnd(i, 10)), 0.5 * (1 - a / dur), col); } }
// oil: glossy droplets on a jet arc + a mist; the pool spreads on the sand (ground shader stain)
const oilM = new THREE.MeshPhysicalMaterial({ color: 0x1a1006, roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.05 }); const NOIL = 2600;
const oil = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 6), oilM, NOIL); oil.frustumCulled = false; oil.castShadow = true; scene.add(oil);
function drawOil(t, t0, p0, dir, k = 1) { const M = new THREE.Matrix4(), Q = new THREE.Quaternion(); let n = 0; const a0 = t - t0; if (a0 < 0) { oil.count = 0; return; }
  for (let i = 0; i < NOIL; i++) { const life = 1.6 + rnd(i, 1) * 0.6, ph = rnd(i, 2) * life; const a = ((a0 + ph) % life); const born = a0 - a; if (born < 0) continue;
    const sp = (3.2 + rnd(i, 3) * 2.6) * k * Math.min(1, a0 / 0.4), d = dir.clone().add(V((rnd(i, 4) - 0.5) * 0.22, (rnd(i, 5) - 0.5) * 0.18, (rnd(i, 6) - 0.5) * 0.3)).normalize();
    const p = p0.clone().addScaledVector(d, sp * a).add(V(0, -4.9 * a * a, 0)); if (p.y < heightAt(p.x, p.z)) continue;
    const s = 0.0018 + Math.pow(rnd(i, 7), 2) * 0.0045; const vel = d.clone().multiplyScalar(sp).add(V(0, -9.8 * a, 0)); Q.setFromUnitVectors(V(0, 1, 0), vel.normalize()); M.compose(p, Q, V(s, s * 2.6 + 0.012 * sp * 0.08, s)); oil.setMatrixAt(n++, M); }   // streaks: stretched along the flight (motion blur of a fast jet)
  oil.count = n; oil.instanceMatrix.needsUpdate = true; }
// the jet itself: a fan-shaped sheet of oil (ballistic arcs across the fan), streaky and flowing (a scrolling alpha texture), breaking up at the edges
const jetAlpha = (() => { const c = document.createElement("canvas"); c.width = 128; c.height = 256; const g = c.getContext("2d"); g.fillStyle = "#000"; g.fillRect(0, 0, 128, 256);
  for (let i = 0; i < 150; i++) { const x = rnd(i, 1) * 128, w = 2 + rnd(i, 2) * 6, y0 = rnd(i, 3) * 256, L = 60 + rnd(i, 4) * 200, a = 0.35 + rnd(i, 5) * 0.65;
    const gr = g.createLinearGradient(0, y0, 0, y0 + L); gr.addColorStop(0, "rgba(255,255,255,0)"); gr.addColorStop(0.3, `rgba(255,255,255,${a})`); gr.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = gr; g.fillRect(x, y0, w, L); g.fillRect(x, y0 - 256, w, L); }
  const im = g.getImageData(0, 0, 128, 256), d = im.data; for (let y = 0; y < 256; y++) for (let x = 0; x < 128; x++) { const e = Math.sin((x / 127) * Math.PI); const k = (y * 128 + x) * 4; d[k] = d[k + 1] = d[k + 2] = d[k] * Math.pow(e, 0.6); } g.putImageData(im, 0, 0);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; })();
const jetM = new THREE.MeshStandardMaterial({ color: 0x1e1309, roughness: 0.2, metalness: 0.1, transparent: true, alphaMap: jetAlpha, side: THREE.DoubleSide, depthWrite: false });
const JNI = 28, JNJ = 12, jetG = new THREE.BufferGeometry(); { const pos = new Float32Array(JNI * JNJ * 3), uv = new Float32Array(JNI * JNJ * 2), idx = [];
  for (let i = 0; i < JNI; i++) for (let j = 0; j < JNJ; j++) { uv[(i * JNJ + j) * 2] = j / (JNJ - 1); uv[(i * JNJ + j) * 2 + 1] = i / (JNI - 1) * 1.5; if (i < JNI - 1 && j < JNJ - 1) { const a = i * JNJ + j; idx.push(a, a + 1, a + JNJ, a + 1, a + JNJ + 1, a + JNJ); } }
  jetG.setAttribute("position", new THREE.BufferAttribute(pos, 3)); jetG.setAttribute("uv", new THREE.BufferAttribute(uv, 2)); jetG.setIndex(idx); }
const JET = new THREE.Mesh(jetG, jetM); JET.frustumCulled = false; JET.visible = false; JET.renderOrder = 3; scene.add(JET); const JETS = [JET];
function drawJet(t, t0, p0, dir) { const a0 = t - t0; JET.visible = a0 > 0; if (!JET.visible) return; const P = jetG.attributes.position, grow = Math.min(1, a0 / 0.35);
  for (let j = 0; j < JNJ; j++) { const f = j / (JNJ - 1) - 0.5; const d = dir.clone().add(V(0.04 * Math.sin(t * 7 + j), 0.12 * f * f + 0.04 * Math.sin(t * 5 + j * 0.7), f * 0.75)).normalize(), sp = (4.1 - Math.abs(f) * 1.6 + 0.25 * Math.sin(t * 6 + j)) * grow;
    for (let i = 0; i < JNI; i++) { const tt = (i / (JNI - 1)) * 0.95; const q = p0.clone().addScaledVector(d, sp * tt).add(V(0, -4.9 * tt * tt, 0)); const gy = heightAt(q.x, q.z) + 0.01; if (q.y < gy) q.y = gy; P.setXYZ(i * JNJ + j, q.x, q.y, q.z); } }
  P.needsUpdate = true; jetG.computeVertexNormals(); jetAlpha.offset.y = -t * 2.6; }
const crackM = new THREE.MeshBasicMaterial({ color: 0x050302 }); const crackMesh = new THREE.Mesh(new THREE.TorusGeometry(R + 0.006, 0.006, 6, 64, 1), crackM); scene.add(crackMesh);

// ---------------------------------------------------------------- inside the steel: the cut wall (12.7 mm), its etched grains, a block of iron atoms (magnified ~1,000,000×)
const SECZ = 9.0, SECP = new THREE.Plane(V(0, 0, -1), SECZ);
const etchTex = (() => { const c = document.createElement("canvas"); c.width = c.height = 512; const g = c.getContext("2d"); const N = 90, pts = Array.from({ length: N }, (_, i) => [rnd(i, 1) * 512, rnd(i, 2) * 512, 150 + rnd(i, 3) * 70]);
  const im = g.createImageData(512, 512); for (let y = 0; y < 512; y++) for (let x = 0; x < 512; x++) { let b = 1e9, b2 = 1e9, bi = 0; for (let i = 0; i < N; i++) { let dx = Math.abs(x - pts[i][0]), dy = Math.abs(y - pts[i][1]); dx = Math.min(dx, 512 - dx); dy = Math.min(dy, 512 - dy); const d = dx * dx + dy * dy; if (d < b) { b2 = b; b = d; bi = i; } else if (d < b2) b2 = d; }
    const edge = Math.sqrt(b2) - Math.sqrt(b); const v = edge < 2.2 ? 60 : pts[bi][2] + (rnd(x + y * 512, 9) - 0.5) * 12; const k = (y * 512 + x) * 4; im.data[k] = v; im.data[k + 1] = v * 1.01; im.data[k + 2] = v * 1.04; im.data[k + 3] = 255; }
  g.putImageData(im, 0, 0); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t; })();
const SEC = new THREE.Group(); SEC.visible = false; scene.add(SEC);
{ const ring = new THREE.Mesh(new THREE.RingGeometry(R - 0.0127, R, 160, 1), new THREE.MeshPhysicalMaterial({ color: 0xb8bcc2, metalness: 1, roughness: 0.28 })); ring.position.set(0, PY, SECZ); SEC.add(ring);
  const inner = new THREE.Mesh(new THREE.CylinderGeometry(R - 0.0127, R - 0.0127, SECZ, 64, 1, true).rotateX(Math.PI / 2), innerM); inner.position.set(0, PY, SECZ / 2); SEC.add(inner);
  // the etched patch on the wall face: grains ~30 µm (the patch is 3 mm across)
  const patch = new THREE.Mesh(new THREE.CircleGeometry(0.0055, 64), new THREE.MeshStandardMaterial({ map: etchTex, roughness: 0.45, metalness: 0.6, transparent: true, opacity: 1 })); patch.position.set(0, PY + R - 0.0064, SECZ + 0.00005); SEC.add(patch); SEC.userData.patch = patch;
  etchTex.repeat.set(1.4, 1.4); }
const LATN = [7, 7, 4], LAT0 = 0.00042, LATC = V(0, PY + R - 0.0064, SECZ + 0.0012);
const atomM = new THREE.MeshPhysicalMaterial({ color: 0x9fb4cc, metalness: 0.55, roughness: 0.28, clearcoat: 0.6, emissive: 0x1a2a44, emissiveIntensity: 0.4, transparent: true, opacity: 1 });
const ATOMS = []; for (let i = 0; i < LATN[0]; i++) for (let j = 0; j < LATN[1]; j++) for (let k = 0; k < LATN[2]; k++) { ATOMS.push([i, j, k]); if (i < LATN[0] - 1 && j < LATN[1] - 1 && k < LATN[2] - 1) ATOMS.push([i + 0.5, j + 0.5, k + 0.5]); }
const atoms = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 16, 12), atomM, ATOMS.length); atoms.frustumCulled = false; atoms.visible = false; scene.add(atoms);
const ATOMD = V(0.0036, 0.0046, 0.0074);   // the camera's offset from the block when it holds on the atoms (the whole block in frame)
// the bonds between neighbouring corner atoms: they stretch as the block heats; the cold block's outline stays behind (white box)
const bondIx = []; ATOMS.forEach(([i, j, k], n) => { if (i % 1) return; for (const [di, dj, dk] of [[1, 0, 0], [0, 1, 0], [0, 0, 1]]) { const m = ATOMS.findIndex(([a, b, c]) => a === i + di && b === j + dj && c === k + dk); if (m >= 0) bondIx.push(n, m); } });
const bondG = new THREE.BufferGeometry(); bondG.setAttribute("position", new THREE.BufferAttribute(new Float32Array(bondIx.length * 3), 3));
const bondM = new THREE.LineBasicMaterial({ color: 0x9fc4ff, transparent: true, opacity: 0.6, fog: false }); const bonds = new THREE.LineSegments(bondG, bondM); bonds.frustumCulled = false; bonds.visible = false; scene.add(bonds);
const coldBox = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1)), new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, depthTest: false, fog: false })); coldBox.renderOrder = 7; coldBox.visible = false; scene.add(coldBox);
{ const r = LAT0 * 0.3; coldBox.scale.set((LATN[0] - 1) * LAT0 + 2 * r, (LATN[1] - 1) * LAT0 + 2 * r, (LATN[2] - 1) * LAT0 * 0.7 + 2 * r); coldBox.position.copy(LATC); }
const APOS = ATOMS.map(() => V());
function drawAtoms(heat, spread, t, show) { const M = new THREE.Matrix4(), Q = new THREE.Quaternion(); const sp = LAT0 * (1 + 0.32 * spread), amp = LAT0 * (0.03 + 0.17 * heat), r = LAT0 * 0.3 * show;
  ATOMS.forEach(([i, j, k], n) => { const w = 34 + rnd(n, 1) * 12, ph = rnd(n, 2) * TAU;
    const p = APOS[n].set((i - (LATN[0] - 1) / 2) * sp, (j - (LATN[1] - 1) / 2) * sp, (k - (LATN[2] - 1) / 2) * sp * 0.7).add(LATC)
      .add(V(Math.sin(t * w + ph), Math.sin(t * w * 1.13 + ph * 2), Math.sin(t * w * 0.91 + ph * 3)).multiplyScalar(amp));
    M.compose(p, Q, V(r, r, r)); atoms.setMatrixAt(n, M); }); atoms.instanceMatrix.needsUpdate = true; atomM.emissive.setRGB(0.1 + heat * 0.5, 0.12 + heat * 0.15, 0.25 - heat * 0.15);
  const B = bondG.attributes.position; bondIx.forEach((n, q) => B.setXYZ(q, APOS[n].x, APOS[n].y, APOS[n].z)); B.needsUpdate = true; bonds.visible = show > 0.5;
  bondM.color.setRGB(0.62 + 0.38 * heat, 0.77 - 0.25 * heat, 1 - 0.7 * heat); bondM.opacity = 0.65 * show; }

// ---------------------------------------------------------------- the 1-metre tape on the pipe top (grow), the 12-m joint bracket (joint)
const tapeTex = (() => { const c = document.createElement("canvas"); c.width = 2048; c.height = 64; const g = c.getContext("2d"); g.fillStyle = "#f4c21a"; g.fillRect(0, 0, 2048, 64); g.fillStyle = "#111";
  for (let mm = 0; mm <= 1000; mm += 10) { const x = mm * 2.0; g.fillRect(x, 0, 2, mm % 100 === 0 ? 34 : mm % 50 === 0 ? 24 : 14); if (mm % 100 === 0 && mm < 1000) { g.font = "bold 24px Arial"; g.fillText(String(mm / 10), x + 4, 58); } }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; })();
const TAPE = new THREE.Mesh(new THREE.PlaneGeometry(1.024, 0.032), new THREE.MeshStandardMaterial({ map: tapeTex, roughness: 0.4, metalness: 0.3, polygonOffset: true, polygonOffsetFactor: -2 })); TAPE.rotation.x = -Math.PI / 2; TAPE.rotation.z = -Math.PI / 2; TAPE.visible = false; scene.add(TAPE);
const bracketM = new THREE.MeshBasicMaterial({ color: 0xffd23f, transparent: true, opacity: 0.95, depthTest: false, fog: false });
const BRK = new THREE.Group(); BRK.visible = false; scene.add(BRK); { for (const z of [0, 12]) { const r = new THREE.Mesh(new THREE.TorusGeometry(R + 0.03, 0.012, 8, 64), bracketM); r.position.z = z; BRK.add(r); } const ln = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 12, 8).rotateX(Math.PI / 2), bracketM); ln.position.set(0, R + 0.12, 6); BRK.add(ln);
  { const sl = new THREE.Mesh(new THREE.CylinderGeometry(R * 1.05, R * 1.05, 12, 48, 1, true).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffd23f, transparent: true, opacity: 0.32, depthWrite: false, fog: false, side: THREE.DoubleSide }));
    sl.position.z = 6; sl.renderOrder = 4; BRK.add(sl); BRK.userData.sleeve = sl; }   // the one joint, lit up weld to weld
  for (const z of [0, 12]) { const tk = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.12, 8), bracketM); tk.position.set(0, R + 0.06, z); BRK.add(tk); } BRK.children.forEach((c) => (c.renderOrder = 5)); }

// ---------------------------------------------------------------- x-ray views: the open end where it sat at dawn (open), one metre of pipe growing (grow)
const xrayM = (col, o) => new THREE.ShaderMaterial({ uniforms: { c: { value: new THREE.Color(col) }, o: { value: o } }, transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  vertexShader: "varying vec3 vN; varying vec3 vV; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }",
  fragmentShader: "uniform vec3 c; uniform float o; varying vec3 vN; varying vec3 vV; void main(){ float f = 1.0 - abs(dot(normalize(vN), normalize(vV))); gl_FragColor = vec4(c * (0.03 + 1.4 * pow(f, 3.0)) * o, 1.0); }" });
const lineM = (col) => new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 1, depthTest: false, depthWrite: false, fog: false });
// open: a see-through ghost of the end as it sat at dawn (z = 1000), and the new steel since dawn lit yellow
const DAWN = new THREE.Group(); DAWN.visible = false; scene.add(DAWN);
{ const capG = new THREE.SphereGeometry(R, 32, 12, 0, TAU, 0, Math.PI / 2).scale(1, 0.45, 1).rotateX(Math.PI / 2); const gm = xrayM(0xbfe4ff, 1); const cap = new THREE.Mesh(capG, gm); cap.position.set(0, PY, KM); DAWN.add(cap);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(R + 0.012, 0.009, 8, 64), lineM(0xffffff)); ring.position.set(0, PY, KM); DAWN.add(ring);
  const sl = new THREE.Mesh(new THREE.CylinderGeometry(R * 1.035, R * 1.035, 1, 48, 1, true).rotateX(Math.PI / 2).translate(0, 0, 0.5), new THREE.MeshBasicMaterial({ color: 0xffd23f, transparent: true, opacity: 0.5, depthWrite: false, fog: false, side: THREE.DoubleSide }));
  sl.position.set(0, PY, KM); DAWN.add(sl); DAWN.userData = { cap, ring, sl, gm }; DAWN.traverse((o) => (o.renderOrder = 6)); sl.renderOrder = 4; }
// grow: one metre of the pipe (the tape's 0 → 100 cm) in x-ray: the cold metre stays outlined white, the hot metre (cyan) pushes past it (growth shown × 100)
const XR = new THREE.Group(); XR.visible = false; scene.add(XR); const XZ0 = 8.15 - 0.512, XEX = 100;
{ const body = new THREE.Mesh(new THREE.CylinderGeometry(R + 0.003, R + 0.003, 1, 64, 1, true).rotateX(Math.PI / 2).translate(0, 0, 0.5), xrayM(0x5fd0ff, 0.9));
  const bore = new THREE.Mesh(new THREE.CylinderGeometry(R - 0.0127, R - 0.0127, 1, 64, 1, true).rotateX(Math.PI / 2).translate(0, 0, 0.5), xrayM(0x5fd0ff, 0.55));
  const mk = (col, rr) => { const m = new THREE.Mesh(new THREE.TorusGeometry(R + 0.012, rr, 8, 72), lineM(col)); XR.add(m); return m; };
  const c0 = mk(0xffffff, 0.006), c1 = mk(0xffffff, 0.006), h1 = mk(0xffd23f, 0.011); c0.position.set(0, PY, XZ0); c1.position.set(0, PY, XZ0 + 1);
  body.position.set(0, PY, XZ0); bore.position.set(0, PY, XZ0); XR.add(body, bore); XR.userData = { body, bore, h1, c1 }; XR.traverse((o) => (o.renderOrder = 6)); }
function xrDraw(g, show) { const L = 1 + 0.0006 * XEX * g; const u = XR.userData; u.body.scale.z = u.bore.scale.z = L; u.h1.position.set(0, PY, XZ0 + L);
  u.body.material.uniforms.o.value = 0.9 * show; u.bore.material.uniforms.o.value = 0.55 * show; XR.children.forEach((m) => m.material.opacity !== undefined && !m.material.uniforms && (m.material.opacity = show)); }

// ---------------------------------------------------------------- HUD: clock + steel temperature, the big number, captions, 3D-anchored tags, the force gauge, the paperclip, compare bars
const TXT = "font-family:D,sans-serif;color:#fff;-webkit-text-stroke:4px #000;paint-order:stroke fill;text-shadow:0 6px 18px rgba(0,0,0,.7)";
hudEl("clock", `<div style="display:flex;gap:16px;align-items:center;background:rgba(10,12,16,.62);border:2px solid rgba(255,255,255,.25);border-radius:18px;padding:14px 22px">
  <svg width="74" height="74" viewBox="0 0 74 74"><circle cx="37" cy="37" r="33" fill="#f6f2ea" stroke="#111" stroke-width="4"/><line id="cH" x1="37" y1="37" x2="37" y2="18" stroke="#111" stroke-width="6" stroke-linecap="round"/><line id="cM" x1="37" y1="37" x2="37" y2="10" stroke="#c81e1e" stroke-width="3.5" stroke-linecap="round"/></svg>
  <div><div id="cT" style="font:900 58px/1 D,sans-serif;color:#fff">06:00</div><div style="font:800 30px/1.2 D,sans-serif;color:#cfd6de">STEEL <span id="cC" style="color:#ffd23f">10 °C</span></div></div></div>`, { left: "48px", top: "180px" });
hudEl("big", `<div style="text-align:center"><div id="bigN" style="font:900 176px/1 D,sans-serif;color:#ffd23f;-webkit-text-stroke:8px #000;paint-order:stroke fill;text-shadow:0 10px 30px rgba(0,0,0,.75)"></div><div id="bigS" style="font:900 60px/1.1 D,sans-serif;${TXT};letter-spacing:2px"></div></div>`, { left: "0", right: "0", top: "330px" });
const CAPS = []; const capAt = (t, text, col = "#fff", dur = 1.6, y = 760) => CAPS.push({ t, text, col, dur, y });
hudEl("cap", `<div id="capT" style="display:inline-block;font:900 96px/1.05 D,sans-serif;-webkit-text-stroke:5px #000;paint-order:stroke fill;text-shadow:0 8px 26px rgba(0,0,0,.7);max-width:1000px"></div>`, { left: "0", right: "0", textAlign: "center" });
const TAGS = {}; const tag = (id, text, col = "#ffd23f") => { TAGS[id] = hudEl("tag_" + id, `<div style="transform:translate(-50%,-100%);text-align:center"><div style="font:900 44px/1.05 D,sans-serif;color:${col};-webkit-text-stroke:3px #000;paint-order:stroke fill;text-shadow:0 4px 14px rgba(0,0,0,.8);white-space:nowrap">${text}</div><div style="width:4px;height:46px;background:${col};margin:6px auto 0;box-shadow:0 0 0 2px #000"></div></div>`, { left: "0", top: "0" }); };
const placeTag = (id, wp, k) => { if (k <= 0) return; const q = wp.clone().project(H.cam); if (q.z > 1) return; TAGS[id].style.left = `${((q.x + 1) / 2 * 1080).toFixed(0)}px`; TAGS[id].style.top = `${((1 - q.y) / 2 * 1920).toFixed(0)}px`; hudShow("tag_" + id, k); };
tag("anchor", "ANCHOR", "#ffd23f"); tag("anchor2", "ANCHOR", "#ffd23f"); tag("shoe", "SLIDING SHOE", "#7dff8a"); tag("weld", "WELD", "#ff8a7a"); tag("free", "FREE END", "#7dd3ff");
tag("leg", "LOOP ARM", "#7dff8a"); tag("dawn", "END AT DAWN", "#ffffff"); tag("cold", "COLD SIZE", "#ffffff"); tag("xcold", "COLD 1 m", "#ffffff"); tag("thermo", "STEEL TEMP", "#ffd23f"); tag("ak", "ALASKA", "#ffffff"); tag("fault", "FAULT LINE", "#ff8a7a");
// the force gauge: a big tonnage, 200 car icons filling a grid (one car ≈ 1.45 t)
const carSvg = (i) => `<svg x="${(i % 20) * 46}" y="${Math.floor(i / 20) * 30}" width="42" height="24" viewBox="0 0 42 24"><path id="car${i}" d="M3 17 L6 9 Q8 5 13 5 L27 5 Q31 5 34 9 L39 12 Q41 13 41 16 L41 18 L1 18 L1 17 Z" fill="#ffffff" opacity="0.18"/><circle cx="11" cy="19" r="4" fill="#ffffff" opacity="0.18" id="cw${i}a"/><circle cx="31" cy="19" r="4" fill="#ffffff" opacity="0.18" id="cw${i}b"/></svg>`;
hudEl("cars", `<div style="text-align:center"><svg width="920" height="300" viewBox="0 0 920 300">${Array.from({ length: 200 }, (_, i) => carSvg(i)).join("")}</svg><div style="font:900 54px D,sans-serif;${TXT}">= THE WEIGHT OF <span style="color:#ffd23f">200 CARS</span></div></div>`, { left: "80px", top: "1350px" });
function carsFill(n) { for (let i = 0; i < 200; i++) { const on = i < n; for (const id of [`car${i}`, `cw${i}a`, `cw${i}b`]) { const e = H.$(id); e.setAttribute("opacity", on ? "1" : "0.18"); e.setAttribute("fill", on ? "#ff5a3c" : "#ffffff"); } } }
// the paperclip: bent back and forth (one bend per day), the bend whitens; on the last day it snaps
hudEl("clip", `<div style="background:rgba(10,12,16,.6);border-radius:24px;padding:18px 26px;text-align:center"><svg width="300" height="300" viewBox="-150 -150 300 300"><g id="clipG"><path id="clipP" d="" fill="none" stroke="#c9ced6" stroke-width="10" stroke-linecap="round"/></g><circle id="clipS" cx="0" cy="0" r="16" fill="#ff5a3c" opacity="0"/></svg>
  <div style="font:900 44px D,sans-serif;${TXT}">DAY <span id="dayN" style="color:#ffd23f">1</span></div></div>`, { left: "690px", top: "200px" });
function clipDraw(bend, snap) { const a = bend; const L = 110; // two legs of a wire bent at the centre
  const p1 = [-Math.cos(a / 2) * L, Math.sin(a / 2) * L], p2 = [Math.cos(a / 2) * L, Math.sin(a / 2) * L]; const gap = snap ? 10 : 0;
  H.$("clipP").setAttribute("d", `M${p1[0] - gap},${p1[1]} L${-gap},0 M${gap},${0} L${p2[0] + gap},${p2[1]}`); H.$("clipS").setAttribute("opacity", snap ? "0.9" : (Math.abs(a) * 0.5).toFixed(2)); }
// compare bars: straight vs loop (anchor force)
hudEl("bars", `<div style="background:rgba(10,12,16,.66);border:2px solid rgba(255,255,255,.2);border-radius:22px;padding:24px 30px;width:860px">
  <div style="font:800 34px D,sans-serif;color:#cfd6de;letter-spacing:2px;margin-bottom:14px">PUSH ON EACH ANCHOR</div>
  <div style="display:flex;align-items:center;gap:18px;margin:8px 0"><div style="width:220px;font:900 40px D,sans-serif;color:#fff">STRAIGHT</div><div style="flex:1;height:46px;background:rgba(255,255,255,.08);border-radius:10px"><div id="barA" style="height:100%;width:0;background:#ff4a3a;border-radius:10px"></div></div><div id="barAn" style="width:150px;text-align:right;font:900 48px D,sans-serif;color:#ff6a5a">0 t</div></div>
  <div style="display:flex;align-items:center;gap:18px;margin:8px 0"><div style="width:220px;font:900 40px D,sans-serif;color:#fff">WITH LOOP</div><div style="flex:1;height:46px;background:rgba(255,255,255,.08);border-radius:10px"><div id="barB" style="height:100%;width:0;background:#46e05a;border-radius:10px"></div></div><div id="barBn" style="width:150px;text-align:right;font:900 48px D,sans-serif;color:#7dff8a">0 t</div></div></div>`, { left: "60px", top: "1300px" });
hudEl("ex", `<div style="font:800 34px D,sans-serif;color:#fff;background:rgba(0,0,0,.5);padding:8px 18px;border-radius:10px;letter-spacing:1px" id="exT">MOVEMENT × 20</div>`, { left: "60px", top: "330px" });
hudEl("mag", `<div style="font:800 32px D,sans-serif;color:#fff;background:rgba(0,0,0,.5);padding:8px 18px;border-radius:10px;letter-spacing:1px" id="magT">MAGNIFIED</div>`, { right: "60px", top: "200px" });
hudEl("akp", `<div style="background:rgba(10,12,16,.62);border:2px solid rgba(255,255,255,.25);border-radius:18px;padding:16px 24px;font:900 46px/1.2 D,sans-serif;color:#fff" id="akT">TRANS-ALASKA PIPELINE<br><span style="font:800 32px D,sans-serif;color:#cfd6de">1,287 km · since 1977</span></div>`, { left: "48px", top: "190px" });
function hhmm(h) { h = ((h % 24) + 24) % 24; const H2 = Math.floor(h), M = Math.floor((h - H2) * 60); return `${String(H2).padStart(2, "0")}:${String(M).padStart(2, "0")}`; }
const tempAt = (h) => { const x = ((h % 24) + 24) % 24; return x <= 15 ? (x < 6 ? 10 : 10 + 50 * sm((x - 6) / 9)) : 10 + 50 * (1 - sm((x - 15) / 9)); };
function clockShow(h, k, T = tempAt(h)) { if (k <= 0) return; H.$("cT").textContent = hhmm(h); H.$("cC").textContent = `${Math.round(T)} °C`; H.$("cC").style.color = T > 45 ? "#ff7a5a" : T > 25 ? "#ffd23f" : "#9fd3ff";
  const a = ((h % 12) / 12) * TAU, m = (h % 1) * TAU; H.$("cH").setAttribute("x2", (37 + Math.sin(a) * 19).toFixed(1)); H.$("cH").setAttribute("y2", (37 - Math.cos(a) * 19).toFixed(1)); H.$("cM").setAttribute("x2", (37 + Math.sin(m) * 27).toFixed(1)); H.$("cM").setAttribute("y2", (37 - Math.cos(m) * 27).toFixed(1)); hudShow("clock", k); }
function bigShow(n, s, k, col = "#ffd23f") { if (k <= 0) return; H.$("bigN").textContent = n; H.$("bigN").style.color = col; H.$("bigS").textContent = s; hudShow("big", k); }

// ---------------------------------------------------------------- the clock of each shot (hour of the day) and the camera
const LV = (a, b, k) => a.clone().lerp(b, k);
const ease = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
// log-distance dolly: keeps the target fixed and shrinks the distance geometrically (the unbroken zoom into the steel)
const logDolly = (g, d0, d1, k) => d0.clone().normalize().lerp(d1.clone().normalize(), k).normalize().multiplyScalar(Math.exp(lerp(Math.log(d0.length()), Math.log(d1.length()), k))).add(g);
const hero = (x, y, z) => V(LOOPX + x, y, heroZ + z);
const AKP = (x, y, z) => V(ALASKA.x + x, y, ALASKA.z + z);
let EXL = 1;                                                          // exaggeration of the loop's movement in the current shot
const SH = {};                                                        // per-shot state
const SHOTS = [
  // 0 open: the open end of the test kilometre, a day in fast motion: it creeps 60 cm along the scale post
  { key: "open", h: (t, k) => lerp(6.0, 15.0, sm(prog(k, 0.05, 0.92))), cam: (t, k) => { const e = ease(k); const z = 1000;
      return { p: LV(V(9, 5.5, z - 26), V(2.7, 3.0, z - 0.15), e), g: LV(V(0, 0.9, z - 6), V(0.05, 0.98, z + 0.3), e), f: lerp(40, 44, e) }; } },
  // 1 q: over the real line: a loop, and more loops to the horizon
  { key: "q", h: () => 16.2, cam: (t, k) => { const e = ease(k); return { p: LV(hero(70, 95, -170), hero(46, 60, -90), e), g: LV(hero(8, 0, 30), hero(8, 0, 40), e), f: 42 }; } },
  // 2 dawn: the welder on the last joint
  { key: "dawn", h: (t, k) => 6.1 + 0.15 * k, cam: (t, k) => { const e = ease(k); return { p: LV(V(2.5, 1.35, 15.6), V(1.85, 1.15, 14.3), e), g: LV(V(0.5, 0.9, 12.1), V(0.45, 0.95, 12.05), e), f: 38 }; } },
  // 3 sun: the day in fast motion; the contact thermometer on the pipe climbs to 60
  { key: "sun", h: (t, k) => lerp(9.0, 15.0, sm(prog(k, 0.0, 0.85))), cam: (t, k) => { const e = ease(k); const th = thermo.position;
      const e2 = ease(clamp(k / 0.7)); return { p: logDolly(th, V(1.05, 0.5, -0.95), V(0.2, 0.09, -0.12), e2), g: th.clone().add(V(0, -0.02, 0).multiplyScalar(1 - e2)), f: lerp(40, 32, e2) }; } },
  // 4 touch: his hand on the hot pipe, pulled straight back
  { key: "touch", h: () => 15.0, cam: (t, k) => { const e = ease(k); return { p: LV(V(-1.45, 2.1, 6.8), V(-1.25, 1.95, 7.1), e), g: LV(V(0.35, 1.2, 8.1), V(0.45, 1.3, 8.15), e), f: 36 }; } },
  // 5 atoms: one unbroken zoom: pipe → the cut wall (12.7 mm) → its grains → a block of iron atoms
  { key: "atoms", h: () => 15.0, near: (k) => (k > 0.45 ? 0.00008 : k > 0.27 ? 0.001 : 0.01), cam: (t, k) => {
      const g0 = V(0, PY + R - 0.006, SECZ), g1 = LATC.clone();
      if (k < 0.45) { const e = ease(k / 0.45); return { p: logDolly(LV(g0, g0, e), V(0.55, 0.35, 0.75), V(0.004, 0.008, 0.03), e), g: g0, f: 38 }; }
      const e = ease(clamp((k - 0.45) / 0.3)); const g = LV(g0, g1, e); return { p: logDolly(g, V(0.004, 0.008, 0.03), ATOMD, e), g, f: 38 }; } },
  // 6 grow: back out of the steel to a 1-metre tape on the pipe
  { key: "grow", h: () => 15.0, near: (k) => (k < 0.3 ? 0.0005 : 0.02), cam: (t, k) => { const e = ease(k); const g1 = V(0, PY + R, 8.15);
      const OUT = ATOMD.clone().normalize().multiplyScalar(0.45);
      if (k < 0.24) { const e2 = ease(k / 0.24); return { p: logDolly(LATC, ATOMD, OUT, e2), g: LATC.clone(), f: 38 }; }
      if (k < 0.45) { const e2 = ease((k - 0.24) / 0.21); const g = LV(LATC, g1, e2); return { p: LV(LATC.clone().add(OUT), g1.clone().add(V(0.5, 0.42, -0.65)), e2), g, f: 38 }; }
      const e3 = ease(clamp((k - 0.47) / 0.2)), e4 = ease(clamp((k - 0.8) / 0.2)), g2 = V(0, PY + 0.32, XZ0 + 0.55), g3 = V(0, PY + R + 0.08, XZ0 + 1.03);
      const p2 = LV(g2.clone().add(V(2.7, 1.5, -0.9)), g3.clone().add(V(0.95, 0.55, -0.25)), e4); return { p: LV(g1.clone().add(V(0.5, 0.42, -0.65)), p2, e3), g: LV(g1, LV(g2, g3, e4), e3), f: lerp(38, 44, e3) }; } },
  // 7 joint: along one 12-m joint (weld to weld), then up and away down the kilometre to the open end
  { key: "joint", h: () => 15.0, cam: (t, k) => { const tk = (W("joint", "kilometre") - at("joint")) / H.L.joint.dur;
      if (k < tk) { const e = ease(k / tk); return { p: LV(V(3.4, 4.3, 18.5), V(3.0, 3.7, 21), e), g: LV(V(0, 0.9, 31), V(0, 0.9, 31.5), e), f: 46 }; }
      const e = ease((k - tk) / (1 - tk)); const a = V(3.0, 3.7, 21), b = V(2.1, 1.35, 999.2); const p = LV(a, b, e); p.y += Math.sin(e * Math.PI) * 60; p.x += Math.sin(e * Math.PI) * 25;
      return { p, g: LV(V(0, 0.9, 31.5), V(0.4, 1.0, 1000.4), Math.pow(e, 0.6)), f: lerp(46, 32, e), blur: Math.sin(e * Math.PI) }; } },
  // 8 anchor: a second anchor block drops onto the open end; then look back down the kilometre to the first one
  { key: "anchor", h: () => 15.0, cam: (t, k) => { const e = ease(k); return { p: LV(V(9, 3.4, 1012), V(2.2, 3.4, 1012), e), g: LV(V(0, 1.2, 1001), V(0, 0.8, 975), e), f: 42 }; } },
  // 9 push: at the anchor, the steel shoving it
  { key: "push", h: () => 15.0, cam: (t, k) => { const e = ease(k); return { p: LV(V(-5.5, 2.4, 993.5), V(-4.4, 1.9, 995.5), e), g: V(0, 1.0, 999.5), f: 40 }; } },
  // 10 buckle: mid-span from above: it bows out sideways off its pedestals
  { key: "buckle", h: () => 15.2, cam: (t, k) => { const e = ease(k); return { p: LV(V(24, 15, 436), V(19, 12.5, 450), e), g: LV(V(2, 0.4, 496), V(3, 0.5, 501), e), f: 44 }; } },
  // 11 fatigue: days and nights in fast motion: it bends and straightens
  { key: "fatigue", h: (t, k) => 15.2 + k * 24 * 4.6, cam: (t, k) => ({ p: V(19, 12.5, 450).add(V(-1.5 * k, 1.2 * k, 2 * k)), g: V(3, 0.5, 501), f: 44 }) },
  // 12 crack: at the weld on the crest of the bend
  { key: "crack", h: () => 16.0, cam: (t, k) => { const b = SH.crestX || 4, e = ease(clamp((t - W("crack", "oil") + 0.2) / 1.3));   // close on the weld, then back out sideways to see the jet's whole arc
      return { p: LV(V(b + 1.1, 1.05, 501.6), V(b + 1.5, 0.42, 497.6), e), g: LV(V(b, 0.45, 504.1), V(b + 1.5, 0.95, 504.3), e), f: 40 }; } },
  // 13 loop: up and over the dunes to the real line, down onto a loop (a whip: cubic in-out, the blurred middle of the 600-m hop lasts ~0.7 s)
  { key: "loop", h: () => 16.4, cam: (t, k) => { const e = k < 0.5 ? 4 * k ** 3 : 1 - 4 * (1 - k) ** 3; const a = V((SH.crestX || 4) + 3.6, 1.6, 499), b = hero(40, 30, -40); const p = LV(a, b, e); p.y += Math.sin(e * Math.PI) * 140;
      return { p, g: LV(V(SH.crestX || 4, 0.8, 506), hero(8, 0, 6), e * e * (3 - 2 * e)), f: 42, blur: Math.sin(e * Math.PI) }; } },
  // 14 slide: a sliding shoe on its pedestal, near the loop, the day in fast motion
  { key: "slide", h: (t, k) => lerp(8, 15, sm(k)), cam: (t, k) => { const z = SH.shoeZ; return { p: V(LOOPX + 2.2 - 0.2 * k, 1.45, z - 1.5), g: V(LOOPX, 0.62, z - 0.1), f: 36 }; } },
  // 15 legs: straight down on the loop: both runs push in, the arms bend (movement × 20)
  { key: "legs", h: (t, k) => lerp(7, 15, sm(prog(k, 0.1, 0.9))), up: V(0, 0, 1), cam: (t, k) => ({ p: hero(7.6, 52 - 3 * k, 0.01), g: hero(7.6, 0, 0), f: 40 }) },
  // 16 force: low orbit round the loop; the bars
  { key: "force", h: () => 15.0, cam: (t, k) => { const a = -0.9 + 0.5 * k; return { p: hero(8 + Math.cos(a) * 26, 12, Math.sin(a) * 26), g: hero(8, 0.5, 0), f: 44 }; } },
  // 17 breathe: dusk, the crewman with his hand on the loop's arm; crane up, then days and nights in fast motion
  { key: "breathe", h: (t, k) => (k < 0.38 ? 17.2 + k : 17.58 + (k - 0.38) * 24 * 3.2), cam: (t, k) => { const e = ease(Math.min(1, k / 0.45));
      return { p: LV(hero(3.6, 1.65, -1.0), hero(9, 30, -26), e), g: LV(hero(4.3, 1.35, -LW / 2 - 0.6), hero(8, 0, 0), e), f: lerp(30, 42, e) }; } },
  // 18 alaska: winter, the zigzag line on its H-shaped supports with heat-pipe radiators
  { key: "alaska", h: () => 12.0, alaska: true, cam: (t, k) => { const e = ease(k); return { p: LV(AKP(70, 34, -260), AKP(40, 18, -120), e), g: LV(AKP(0, 2, 60), AKP(0, 2, 140), e), f: 42 }; } },
  // 19 quake: the fault crossing: the ground on the far side jumps 4.3 m sideways; the pipe slides across its long beams
  { key: "quake", h: () => 12.0, alaska: true, cam: (t, k) => { const e = ease(k); return { p: LV(AKP(26, 12, FAULTZ - 40), AKP(22, 15, FAULTZ - 48), e), g: AKP(-6, 1.5, FAULTZ + 4), f: 44 }; } },
  // 20 end: golden hour, the looped line to the horizon
  { key: "end", h: (t, k) => 17.6 + 0.3 * k, cam: (t, k) => { const e = ease(k); return { p: LV(hero(-26, 6, -60), hero(-70, 70, -230), e), g: LV(hero(6, 1, 10), hero(10, 0, 420), e), f: 44 }; } },
];
SHOTS.forEach((s) => (s.t = at(s.key)));
SHOTS[0].t = 0;
const sEnd = (i) => (i + 1 < SHOTS.length ? SHOTS[i + 1].t : H.LINES.duration);
// the support nearest the loop on the run before it (the shoe shot)
{ const zc = heroZ; let best = null; for (const [x, z, yaw, c, kind] of lineSupPos) if (c === zc && kind === "run" && z < zc && (!best || z > best)) best = z; SH.shoeZ = best; }

// the slide shot: a red paint line on the bearing plate (top at y 0.44: the mark sits 3 mm above it, not inside the steel) where the shoe's edge sat at dawn (the shoe's travel reads against it)
// (the mark sits at the shoe's trailing edge: a gap opens as the shoe slides toward the loop)
const slideMark = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.004, 0.014), new THREE.MeshStandardMaterial({ color: 0xd8261c, roughness: 0.6 })); slideMark.visible = false; scene.add(slideMark);
// ---------------------------------------------------------------- 3D arrows (force, growth)
const arrowM = new THREE.MeshBasicMaterial({ color: 0xff4a3a, transparent: true, opacity: 0.95, depthTest: false, fog: false });
const arrowG = new THREE.MeshBasicMaterial({ color: 0x46e05a, transparent: true, opacity: 0.95, depthTest: false, fog: false });
function mkArrow(m) { const G = new THREE.Group(); const sh = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1, 12).translate(0, 0.5, 0), m); const hd = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.36, 16).translate(0, 0.18, 0), m); G.add(sh, hd); G.renderOrder = 6; G.children.forEach((c) => (c.renderOrder = 6)); G.visible = false; scene.add(G);
  G.userData.set = (from, dir, len, w = 1) => { const d = dir.clone().normalize(); G.position.copy(from); G.quaternion.setFromUnitVectors(V(0, 1, 0), d); sh.scale.set(w, Math.max(0.01 * w, len - 0.36 * w), w); hd.scale.setScalar(w); hd.position.y = Math.max(0.01 * w, len - 0.36 * w); G.visible = true; }; return G; }
const ARR = Array.from({ length: 6 }, (_, i) => mkArrow(i < 3 ? arrowM : arrowG));
const arrowY = new THREE.MeshBasicMaterial({ color: 0xffd23f, transparent: true, opacity: 0.95, depthTest: false, fog: false }); const AARR = Array.from({ length: 5 }, () => mkArrow(arrowY));   // atoms pushing out (4), the hot metre pushing on (1)
// the undeformed outline of the hero loop (a ghost), for the × 20 view
const ghost = makeTube(heroPts0.length, 12, R * 1.02, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.28, depthWrite: false })); ghost.userData.set(heroPts0); ghost.visible = false; ghost.castShadow = false; scene.add(ghost);
const heroSupIdx = lineSupPos.map((s, i) => (s[3] === heroZ ? i : -1)).filter((i) => i >= 0);
function heroLoop(dl, ex) {   // dl: each leg root's movement (m, real); ex: shown × ex
  const pts = loopPath(heroZ, dl, dl, ex, 1); heroTube.userData.set(pts);
  for (const i of heroSupIdx) { const [x, z, yaw, zc, kind] = lineSupPos[i]; let sx = 0, sz = 0;
    if (kind === "run") { const f = z < zc ? (z - (zc - SPAN / 2)) / (SPAN / 2 - LW / 2) : ((zc + SPAN / 2) - z) / (SPAN / 2 - LW / 2); sz = (z < zc ? 1 : -1) * dl * ex * clamp(f); }
    if (kind === "legL" || kind === "legR") { const s = x - LOOPX, xi = s / LEG; sz = (kind === "legL" ? 1 : -1) * dl * ex * (1 - 3 * xi * xi + 2 * xi * xi * xi); }
    lineSup.userData.place(i, x, 0, z, yaw, sx, sz); }
  lineSup.userData.done(); return pts; }

// ---------------------------------------------------------------- per frame
H.frame("", async (t) => {
  puffI = 0; puffs.forEach((s) => (s.visible = false)); sparks.count = 0; oil.count = 0; ARR.forEach((a) => (a.visible = false)); AARR.forEach((a) => (a.visible = false));
  if (window.DBG) for (const c of window.DBG) eval(c);
  let si = 0; while (si < SHOTS.length - 1 && t >= SHOTS[si + 1].t) si++;
  const S = SHOTS[si], u = t - S.t, D = sEnd(si) - S.t, k = clamp(u / D);
  const h = S.h(t, k); const T = tempAt(h);
  // defaults
  arcSpr.visible = false; arcL.intensity = 0; beadM.emissiveIntensity = 0; SEC.visible = false; atoms.visible = false; pipeMat.clippingPlanes = boreM.clippingPlanes = cutM.clippingPlanes = []; TAPE.visible = false; BRK.visible = false; ghost.visible = false; DAWN.visible = false; XR.visible = false; coldBox.visible = false; bonds.visible = false;
  slideMark.visible = false; JETS.forEach((m) => (m.visible = false)); stinger.visible = false; shield.visible = false; cableM.visible = false; P.root.visible = false; crackMesh.visible = false; bareBand.visible = false; bead.visible = false; ground.material.userData.U.uStain.value.w = 0;
  KMS = { grow: 0.6 * (T - 10) / 50, bowA: 0, bowZ: 500, anchored: false }; EXL = 1;
  thermo.userData.draw(T);
  const ak = !!S.alaska; tundra.visible = ak; AK.visible = ak; ground.visible = !ak;

  // --- the test kilometre
  if (si === 2) { bareBand.visible = true; bead.visible = true; }
  if (si >= 8 && si <= 13) { KMS.anchored = true; KMS.grow = 0; }   // 13 (loop) leaves from the broken, leaking line: no jump back to an intact pipe
  if (si === 8) { // the second anchor drops onto the open end
    const td = W("anchor", "anchors") - 0.3, f = clamp((t - td) / 0.45); A2.position.y = 22 * (1 - f * f); A2.visible = true; dust(t, td + 0.45, V(0, 0, 1001.3), 16, 2.2); }
  else A2.position.y = 0;
  if (si === 10) KMS.bowA = 4.2 * sm(prog(t, W("buckle", "bows") - 0.2, end("buckle") - 0.3));
  if (si === 11) { const day = T - 10; KMS.bowA = 1.3 + 2.9 * day / 50; }
  if (si === 12 || si === 13) KMS.bowA = 4.2;
  kmUpdate(); if (si === 8) { A2.visible = true; END.children.forEach((c) => (c.visible = false)); END.userData.cap.visible = false; }
  SH.crestX = kmPts[504].x;
  // dust where the pipe slams onto the sand (buckle)
  if (si === 10) for (let j = 0; j < 7; j++) { const z = 440 + j * 20, ts = W("buckle", "bows") + 0.25 + Math.abs(z - 500) / 120; dust(t, ts, V(4.2 * bowShape(z), 0, z), 4, 1.0); }

  // --- the welder at dawn: arc, sparks, the glowing bead behind the arc
  if (si === 2) { P.root.visible = true; const r = poseWorker("weld", t); 
    const fl = 0.75 + 0.25 * Math.sin(t * 91) * Math.sin(t * 37 + 1); arcSpr.visible = true; arcSpr.position.copy(r.tip); arcSpr.scale.setScalar(0.07 + 0.05 * fl); arcL.position.copy(r.tip).add(V(0.05, 0.05, 0)); arcL.intensity = 14 * fl; drawSparks(t, r.tip);
    beadM.emissiveIntensity = 2.2; for (let i = 0; i < 4; i++) puff(r.tip.clone().add(V(0.02 * i, 0.1 + ((t * 0.5 + i * 0.25) % 1) * 0.6, 0)), 0.12 + ((t * 0.5 + i * 0.25) % 1) * 0.35, 0.18 * (1 - ((t * 0.5 + i * 0.25) % 1)), 0x9a9a9a); }
  if (si === 4) { P.root.visible = true; const t0 = at("touch"), tOn = W("touch", "it") + 0.1, tOff = W("touch", "pull") - 0.05;
    const kk = t < tOn ? clamp((t - t0 + 0.4) / (tOn - t0 + 0.4)) : t < tOff ? 1 + 0.25 * clamp((t - tOn) / Math.max(0.05, tOff - tOn)) : 1.25 + clamp((t - tOff) / 0.5) * 0.75; poseWorker("touch", t, { k: kk, ty: t - tOff }); }

  // --- inside the steel
  if (si === 5 || (si === 6 && k < 0.5)) { SEC.visible = true; pipeMat.clippingPlanes = boreM.clippingPlanes = cutM.clippingPlanes = [SECP];
    const show = si === 5 ? span(k, 0.47, 0.66) : 1 - span(k, 0.0, 0.3); const heat = si === 5 ? span(k, 0.5, 0.72) : 1, spread = si === 5 ? span(k, 0.7, 0.94) : 1;
    SEC.userData.patch.material.opacity = 1 - show * 0.85; atoms.visible = show > 0.01; drawAtoms(heat, spread, t, show);
    const cb = si === 5 ? span(k, 0.6, 0.7) : 1 - span(k, 0.0, 0.12); coldBox.visible = cb > 0.01; coldBox.material.opacity = 0.9 * cb;
    if (si === 5 && spread > 0.02) { const hx = 3 * LAT0 * (1 + 0.32 * spread) + LAT0 * 0.45, L = 0.0004 + 0.0006 * spread;
      [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([a, b], i) => AARR[i].userData.set(LATC.clone().add(V(a * hx, b * hx, 0)), V(a, b, 0), L, 0.0008)); } }
  if (si === 6) { TAPE.visible = true; TAPE.position.set(0, PY + R + 0.002, 8.15); const xs = span(k, 0.47, 0.6), xg = span(k, 0.58, 0.84); XR.visible = xs > 0.01; xrDraw(xg, xs);
    if (xg > 0.02) AARR[4].userData.set(V(0, PY + R + 0.09, XZ0 + 1 + 0.06 * xg - 0.02), V(0, 0, 1), 0.16 + 0.1 * xg, 0.22); }
  if (si === 0) { const gr = KMS.grow, ds = span(k, 0.35, 0.5); DAWN.visible = gr > 0.01 && ds > 0; const u = DAWN.userData; u.sl.scale.z = Math.max(0.001, gr); u.gm.uniforms.o.value = ds; u.ring.material.opacity = ds; u.sl.material.opacity = 0.5 * ds; }
  if (si === 7) { BRK.visible = k < 0.55; BRK.position.set(0, PY, 24); }

  // --- the crack + the leak (crack): a dark line round the weld at the crest, then the jet and the pool
  if (si === 12 || si === 13) { const p = kmPts[504]; crackMesh.visible = true; crackMesh.position.copy(p); crackMesh.lookAt(kmPts[505]); const tc = W("crack", "cracks"); const cg = sm((t - tc + 0.4) / 0.6);
    crackMesh.geometry.dispose(); crackMesh.geometry = new THREE.TorusGeometry(R + 0.004, 0.004 + 0.003 * cg, 6, 48, Math.max(0.01, cg * 2.4)); crackMesh.rotation.z = 0.6;
    const to = W("crack", "oil") - 0.15; if (t > to) { const dir = V(1, 0.55, 0.15).normalize(), p0 = p.clone().add(V(R * 0.8, R * 0.55, 0)); drawOil(t, to, p0, dir, 1); drawJet(t, to, p0, dir);
      for (let j = 0; j < 14; j++) { const f = ((t * 1.3 + j / 14) % 1), d = f * 2.2; const q = p0.clone().addScaledVector(dir, d).add(V(0, -2.2 * f * f, 0)); if (q.y > 0.05) puff(q, 0.3 + f * 1.6, 0.55 * (1 - f) * sm((t - to) / 0.3), 0x2a1a0c); } }
    ground.material.userData.U.uStain.value.set(p.x + 1.6, 504.4, 0.5 + 3.5 * sm((t - to) / 3), t > to ? 1 : 0); }

  // --- the real line: the hero loop moves with the day (legs / breathe / slide)
  let dl = 0, ex = 1;
  if (si === 14) dl = D_LEG * (T - 10) / 50;
  if (si === 15) { dl = D_LEG * (T - 10) / 50; ex = 20; ghost.visible = true; }
  if (si === 16) { dl = D_LEG; ex = 1; }
  if (si === 17) { dl = D_LEG * (T - 10) / 50; }
  if (si === 20) dl = D_LEG * (T - 10) / 50;
  const hp = heroLoop(dl, ex); EXL = ex;
  if (si === 15) { const g = (T - 10) / 50; for (const [i, s] of [[0, -1], [1, 1]]) { const z = heroZ + s * (LW / 2 + 9); ARR[3 + i].userData.set(V(LOOPX, PY + 0.8, z - s * 6), V(0, 0, -s), 1.2 + 3.5 * g, 2.2); } }
  if (si === 17 && k < 0.4) { P.root.visible = true; const zL = heroZ - LW / 2 + dl * (1 - 3 * (4 / LEG) ** 2 + 2 * (4 / LEG) ** 3);
    poseWorker("stand", t, { x: LOOPX + 4.3, z: zL - 0.62, yaw: 0, hand: V(LOOPX + 4.0, PY + R, zL), sdf: (v) => Math.hypot(v.y - PY, v.z - zL) - R, F: V(1, 0, 0), N: V(0, 1, 0), pole: V(0.2, -1, -0.6).normalize(), head: 0.25 }); }

  // --- Alaska: the zigzag; the quake shifts the far side 4.3 m (+x); the pipe slides over its beams at the crossing
  if (ak) { const tq = W("quake", "shoved"), qk = si === 19 ? sm((t - tq) / 1.6) : 0, off = 4.3 * qk;
    for (let i = 0; i < akPts.length; i++) { const b = akBase[i]; const f = sm((b.z - (FAULTZ - 60)) / 120); akPts[i].set(b.x + off * f, b.y, b.z); }
    akTube.userData.set(akPts);
    roadF.position.x = 12 + off; faultM.opacity = 0.85 * sm(qk * 3); faultTr.scale.z = 0.4 + 1.6 * qk;
    for (const g of akSup) { const far = g.userData.p0.z > FAULTZ; g.position.x = g.userData.p0.x + (far ? off : 0); if (g.userData.fault) { const f = sm((g.userData.p0.z - (FAULTZ - 60)) / 120); g.userData.shoe.position.x = (off * f - (far ? off : 0)) * Math.cos(g.userData.yaw); } }
    if (si === 19 && t > tq - 0.1 && t < tq + 2.4) for (let j = 0; j < 8; j++) dust(t, tq + j * 0.12, AKP(-40 + j * 12, 0, FAULTZ), 3, 2.0, 0xdfe6ee); }

  // --- sun, camera
  const c = window.CC ? { p: V(...window.CC.p), g: V(...window.CC.g), f: window.CC.f || 40 } : S.cam(t, k);
  if (si === 19) { const tq = W("quake", "shoved"); const q = Math.max(0, 1 - Math.abs(t - tq - 0.8) / 1.4); c.p.add(V(Math.sin(t * 41) * 0.12, Math.sin(t * 53) * 0.08, Math.sin(t * 37) * 0.1).multiplyScalar(q)); }
  setSun(ak ? 12 : h, c.g.clone().setY(0), si === 1 || si === 13 || si === 20 || ak ? 160 : si === 10 || si === 11 ? 90 : 30, ak);
  if (ak) { const d = V(0.5, 0.22, -0.84).normalize(); H.key.position.copy(c.g).setY(0).addScaledVector(d, 120); SKU.sunPosition.value.copy(d).multiplyScalar(1000); }   // a low winter sun
  H.cam.near = S.near ? S.near(k) : (si === 1 || si === 13 || si === 20 || si === 18 ? 0.5 : 0.03); H.cam.far = 40000; H.cam.updateProjectionMatrix();
  H.cam.up.copy(S.up || UP); look(c.p, c.g, c.f);
  sky.position.copy(H.cam.position); stars.position.copy(H.cam.position);   // the sky box (±20 km) travels with the camera: Alaska is 30 km away
  if (window.DBGPOSE) window.DBGPOSE(t);
  H.trail.enabled = false; if (c.blur > 0.2) { H.trail.enabled = true; H.trail.uniforms.damp.value = 0.55 + 0.3 * c.blur; }

  // --- HUD
  const clockK = [0, 2, 3, 11, 14, 15, 17].includes(si) ? 1 : 0; clockShow(h, clockK, T);
  if (si === 0) { const cm = 60 * (T - 10) / 50; bigShow(`+${cm.toFixed(0)} cm`, "LONGER", span(k, 0.55, 0.65)); placeTag("free", V(0, PY + R + 0.1, 1000 + KMS.grow), win2(k, 0.05, 0.5)); placeTag("dawn", V(0, PY + R + 0.03, 1000), span(k, 0.45, 0.55)); }
  if (si === 1) capAt(at("q") + 0.2, "WHY THE LOOPS?", "#ffd23f", D - 0.3, 520);
  if (si === 3) placeTag("thermo", thermo.position.clone().add(V(0, 0.07, 0)), win2(k, 0.55, 1));
  if (si === 5) { H.$("magT").textContent = k < 0.3 ? "PIPE WALL · 12.7 mm" : k < 0.6 ? "STEEL GRAINS · × 500" : "IRON ATOMS · × 1,000,000"; hudShow("mag", span(k, 0.15, 0.25)); placeTag("cold", LATC.clone().add(V(-3.3 * LAT0, 3.3 * LAT0, 0)), span(k, 0.62, 0.7)); clockShow(15, span(k, 0.55, 0.65), lerp(10, 60, span(k, 0.6, 0.98))); }
  if (si === 6) { bigShow("+0.6 mm", "EVERY METRE", span(k, 0.45, 0.55)); const xs = span(k, 0.5, 0.6); H.$("h_ex").style.top = "600px"; if (xs > 0) { H.$("exT").textContent = "X-RAY · GROWTH × 100"; hudShow("ex", xs); placeTag("xcold", V(0, PY + R + 0.03, XZ0 + 1), xs); } }
  if (si === 7) { const tk = W("joint", "kilometre"); if (t < tk) bigShow("+7 mm", "ONE 12-m PIPE", span(t, at("joint") + 0.6, at("joint") + 0.9)); else bigShow("+60 cm", "ONE KILOMETRE", span(t, end("joint") - 0.9, end("joint") - 0.6)); placeTag("weld", V(0, PY + R + 0.05, 24), k < 0.4 ? win2(k, 0.05, 0.4) : 0); }
  if (si === 8) { placeTag("anchor2", V(0, 2.4 + A2.position.y, 1001.3), span(k, 0.3, 0.45)); placeTag("anchor", V(0, 2.4, -1.3), span(k, 0.7, 0.85)); }
  if (si === 9) { const n = Math.round(200 * span(t, W("push", "shoves") - 0.2, end("push") - 0.2)); carsFill(n); hudShow("cars", span(k, 0.15, 0.25)); bigShow(`${Math.round(F_STRAIGHT * n / 200)} t`, "PUSH ON THE ANCHOR", span(k, 0.15, 0.25), "#ff6a5a");
    for (let i = 0; i < 3; i++) ARR[i].userData.set(V((i - 1) * 0.7, PY + 0.9 + (i === 1 ? 0.3 : 0), 994.5 + 0.6 * Math.sin(t * 6 + i) * 0.1), V(0, 0, 1), 3.2, 1.4); }
  if (si === 11) { const day = Math.floor((h - 15.2) / 24) + 1, bend = (T - 10) / 50; clipDraw(0.25 + 1.2 * bend * (day % 2 ? 1 : -1), false); H.$("dayN").textContent = String(day); hudShow("clip", span(k, 0.05, 0.15)); clockShow(h, 1, T); }
  if (si === 12) { clipDraw(0.6, t > W("crack", "cracks")); hudShow("clip", 1 - span(k, 0.1, 0.25)); placeTag("weld", kmPts[504].clone().add(V(0, R + 0.1, 0)), win2(k, 0.05, 0.45)); }
  if (si === 13) capAt(W("loop", "loop") - 0.1, "A LOOP", "#7dff8a", 1.4, 600);
  if (si === 14) { const z0 = SH.shoeZ + D_LEG * (-2 / 50) * 0.95 - 0.237; slideMark.visible = true; slideMark.position.set(LOOPX, 0.443, z0); placeTag("shoe", V(LOOPX, 0.62, SH.shoeZ + dl * 0.95), win2(k, 0.1, 0.95)); ARR[3].userData.set(V(LOOPX + 0.33, 0.5, z0 - 0.02), V(0, 0, 1), 0.3 + (SH.shoeZ + dl * 0.95 - 0.23 - z0), 0.14); }
  if (si === 15) { H.$("h_ex").style.top = "330px"; H.$("exT").textContent = "MOVEMENT × 20"; hudShow("ex", 1); placeTag("leg", hero(9, 1.2, -LW / 2), win2(k, 0.55, 1)); }
  if (si === 16) { const a = span(t, at("force") + 0.2, W("force", "drops")), b = span(t, W("force", "nine") - 0.6, W("force", "nine") + 0.1); H.$("barA").style.width = `${100 * a}%`; H.$("barAn").textContent = `${Math.round(F_STRAIGHT * a)} t`; H.$("barB").style.width = `${100 * b * F_LOOP / F_STRAIGHT}%`; H.$("barBn").textContent = `${Math.round(F_LOOP * b)} t`; hudShow("bars", span(k, 0.05, 0.15)); }
  if (si === 17 && k > 0.45) { const gap = 2 * D_LEG * (T - 10) / 50 * 100, hd = ((h % 24) + 24) % 24, warming = hd >= 6 && hd < 15, open = gap < 1;
    bigShow(open ? "OPEN" : `−${gap.toFixed(0)} cm`, open ? "LOOP AT FULL WIDTH" : warming ? "LOOP CLOSING" : "LOOP OPENING", span(k, 0.5, 0.55), open ? "#7dd3ff" : warming ? "#ff8a5a" : "#ffd23f"); }
  if (si === 18) { hudShow("akp", span(k, 0.1, 0.2)); placeTag("ak", AKP(0, AKY + 3.5, 60), 0); }
  if (si === 19) { const tq = W("quake", "shoved"); hudShow("akp", 1); H.$("akT").innerHTML = `ALASKA · 3 NOV 2002<br><span style="font:800 32px D,sans-serif;color:#ff8a7a">MAGNITUDE 7.9</span>`; bigShow("4.3 m", "GROUND SHIFT", span(t, tq + 1.4, tq + 1.7)); placeTag("fault", AKP(-14, 0.4, FAULTZ), win2(k, 0.05, 0.4)); }
  for (const c2 of CAPS) { const kk = Math.min(clamp((t - c2.t) / 0.25), clamp((c2.t + c2.dur - t) / 0.25)); if (kk > 0) { H.$("capT").textContent = c2.text; H.$("capT").style.color = c2.col; hudShow("cap", kk, { top: c2.y + "px" }); } }
  CAPS.length = 0;
});
function win2(k, a, b) { return Math.min(clamp((k - a) / 0.08), clamp((b - k) / 0.08)); }

window.SFX_CUES = () => ({ duration: H.LINES.duration, cuts: SHOTS.map((s) => s.t), L: Object.fromEntries(H.LINES.lines.map((l) => [l.key, [l.at, l.dur]])),
  // the same moments the picture uses (sfx.py lines its sounds up on them)
  ev: { touchOn: W("touch", "it") + 0.1, touchOff: W("touch", "pull") - 0.05, drop: W("anchor", "anchors") - 0.3 + 0.45, shoves: W("push", "shoves"), bows: W("buckle", "bows"),
    cracks: W("crack", "cracks"), oil: W("crack", "oil") - 0.15, loop: W("loop", "loop"), shoved: W("quake", "shoved"), slid: W("quake", "slid"),
    fatigueDays: 4.6, breatheFast: at("breathe") + 0.38 * (sEnd(17) - at("breathe")) } });
await H.ready();
