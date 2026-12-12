// HOW A CAR ENGINE WORKS — the reference's beats in our own words, told on one real-proportioned inline-4 (86 × 86 mm,
// DOHC, firing order 1-3-4-2) sectioned like a show engine, plus the systems around it and a real can-and-lid demo.
// Everything moves from ONE crank angle θ(t) (window.TH_TABLE), which also places every engine sound (engine.py).
// Facts used (checked): 4 strokes = 2 crank turns; cams turn at half crank speed; ~10:1 compression; a coil steps 12 V up to
// tens of thousands of volts; stoichiometric petrol ≈ 14.7 g air per g fuel; flame > 2,000 °C, aluminium melts at 660 °C;
// 3,000 rpm = 50 turns/s → each cylinder fires 25×/s, ×4 = 100/s; a petrol car turns under a third of fuel energy into motion.
import { THREE, H, RoundedBoxGeometry } from "./kit/hd.js";
import { buildEngine, pose, cylinders, CLIP, CLIP2, M, XC, XF, XB, DECK, HW, BW, R, SP, KIDX, cyc, mod, D2R, TAU, pinY, crownY, valveLift, tube, sparkTex } from "./engine4.js";
import { buildSystems, stream, PSCALE } from "./systems.js";
const { V, clamp, ease, smooth, out, back, lerp, win, prog, at, end, fr, move, look, callout, title, hudEl, hudShow, flash } = H;
const scene = H.scene;
window.FADEIN = 0.35;

// ---------------------------------------------------------------- word times (Whisper word stamps of our own voice; letters as a fallback)
let WORDS = {}; try { WORDS = await (await fetch("vo/words.json")).json(); } catch (e) {}
const norm = (s) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
function W(key, word, nth = 0, edge = 0) {   // start (edge 0) or end (edge 1) time of the nth occurrence of word in a line
  const w = WORDS[key]; if (w) { let n = 0; for (const [tx, a, b] of w) if (norm(tx) === norm(word) || norm(tx).startsWith(norm(word))) { if (n++ === nth) return at(key) + (edge ? b : a); } }
  const L = H.L[key], ws = L.text.split(" "), tot = ws.reduce((s, x) => s + x.length + 2, 0); let acc = 0, n = 0;
  for (const x of ws) { if (norm(x) === norm(word) && n++ === nth) return L.at + (acc + (edge ? x.length : 0)) / tot * L.dur; acc += x.length + 2; }
  return L.at;
}

// subtitles follow the voice word by word: each script word is matched (in order) to the recogniser's word stamps;
// words it heard differently ("15" for "fifteen") are placed between their matched neighbours by letter count
window.SUBSTARTS = {};
for (const ln of H.LINES.lines) { const tw = ln.text.split(" "), ww = WORDS[ln.key]; if (!ww || !ww.length) continue;
  const st = new Array(tw.length).fill(null); let j = 0;
  tw.forEach((x, i) => { for (let k = j; k < Math.min(ww.length, j + 4); k++) if (norm(ww[k][0]) === norm(x)) { st[i] = ww[k][1]; j = k + 1; break; } });
  const len = (i) => tw[i].length + 2; let i = 0;
  while (i < tw.length) { if (st[i] !== null) { i++; continue; } let e = i; while (e < tw.length && st[e] === null) e++;
    const a0 = i > 0 ? st[i - 1] + 0 : 0, a1 = e < tw.length ? st[e] : ln.dur - 0.1; let pre = i > 0 ? len(i - 1) : 0, tot = pre; for (let q = i; q < e; q++) tot += len(q);
    let acc = pre; for (let q = i; q < e; q++) { st[q] = (i > 0 ? a0 : a0) + (a1 - a0) * (i > 0 ? acc / tot : (acc - pre) / Math.max(1, tot - pre)); acc += len(q); } i = e; }
  for (let q = 1; q < st.length; q++) st[q] = Math.max(st[q], st[q - 1] + 0.02);
  window.SUBSTARTS[ln.key] = st.map((x) => ln.at + x); }

// ---------------------------------------------------------------- the set: dark studio, polished floor, soft key + two rims
H.cam.near = 0.02; H.cam.far = 40; H.cam.updateProjectionMatrix();
// compose every shot a little high: the hero sits between the title band and the subtitles (HUD below)
H.cam.setViewOffset(H.W, H.HH, 0, 190, H.W, H.HH);
const ZOOM = { can: 1.9, piston: 1.9, fuel: 1.0, throttle: 1.0, crank: 1.45, valves: 1.45, cam: 1.4, s1: 1.4, s2: 1.4, s3: 1.4, s4: 1.4, spark: 1.9, heat: 1.35 };
const FLOOR_Y = -0.36;
H.floor.position.y = FLOOR_Y; H.floor.material.color.set(0x0c0d10); H.floor.material.roughness = 0.35; H.floor.material.clearcoat = 0.25; H.floor.material.userData.studio = true;   // no soft-box reflections on the floor: from low angles they washed the lower frame grey
H.backdrop.material.uniforms.top.value.set(0x151a22); H.backdrop.material.uniforms.bot.value.set(0x050608); H.backdrop.material.uniforms.hl.value.set(0x243040);
Object.assign(H.key.shadow.camera, { left: -1.1, right: 1.1, top: 1.1, bottom: -1.1, near: 0.5, far: 9 }); H.key.shadow.camera.updateProjectionMatrix(); H.key.shadow.bias = -0.0004; H.key.shadow.normalBias = 0.004;
H.key.position.set(1.4, 3.2, 2.2); H.key.target.position.set(0.2, 0, 0); H.key.intensity = 2.4; H.key.color.set(0xfff4e8);
H.rimA.position.set(-2.5, 1.6, -2); H.rimA.intensity = 1.4; H.rimB.position.set(2.5, 1.2, -2.5); H.rimB.intensity = 1.0;
H.hemi.intensity = 0.3; H.envK.value = 0.85; H.bloom.strength = 0.28; H.bloom.threshold = 0.9;
scene.fog = new THREE.FogExp2(0x06070a, 0.08);
const fillIn = new THREE.DirectionalLight(0xdfe8ff, 0); fillIn.position.set(0.6, 1.2, -2.0); scene.add(fillIn);   // the intake side faces away from the key: a soft fill for the fuel / throttle shots
scene.onBeforeRender = (r, s, cam) => { PSCALE.value = H.r.domElement.height / (2 * Math.tan((cam.fov * D2R) / 2)); };
const combLight = new THREE.PointLight(0xff9a40, 0, 0.6, 2); scene.add(combLight);
const sparkLight = new THREE.PointLight(0x9cc8ff, 0, 0.3, 2); scene.add(sparkLight);

// ---------------------------------------------------------------- the engine on a display stand
const eng = buildEngine(); scene.add(eng.E);
const stand = new THREE.Group(); scene.add(stand);
{ const sm = new THREE.MeshPhysicalMaterial({ color: 0x2a2d32, metalness: 0.8, roughness: 0.45 });
  const base = new THREE.Mesh(new RoundedBoxGeometry(0.5, 0.025, 0.34, 3, 0.006), sm); base.position.set(0.02, FLOOR_Y + 0.0125, 0); base.castShadow = base.receiveShadow = true; stand.add(base);
  for (const sx of [-0.12, 0.16]) for (const sz of [-1, 1]) { const post = tube([V(sx, FLOOR_Y + 0.02, sz * 0.13), V(sx, -0.1, sz * 0.12), V(sx, -0.04, sz * 0.1)], 0.011, sm, 12, 12); stand.add(post);
    const mnt = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.022, 20), M.rubber); mnt.position.set(sx, -0.035, sz * 0.098); stand.add(mnt); } }
const SYS = buildSystems(scene, eng);

// ---------------------------------------------------------------- the can demo: a 1-litre paint tin (Ø 105 mm × 120 mm), plug lid, a dropper
const CANP = V(3.0, FLOOR_Y, 0);
const tin = new THREE.MeshPhysicalMaterial({ color: 0xc6cbd1, metalness: 1, roughness: 0.2, roughnessMap: H.castTex(14), clearcoat: 0.2 });
const tinCut = new THREE.MeshPhysicalMaterial({ color: 0xc6cbd1, metalness: 1, roughness: 0.2, clearcoat: 0.2 }); H.cutaway(tinCut, 0xc8452f); tinCut.clippingPlanes = [CLIP2];
const CAN = new THREE.Group(); CAN.position.copy(CANP); scene.add(CAN);
const CR = 0.0525, CHt = 0.118;
const canBody = new THREE.Group(); CAN.add(canBody);
{ const prof = [[0.0001, 0.0], [CR - 0.004, 0.0], [CR, 0.003], [CR, 0.01], [CR + 0.0015, 0.012], [CR, 0.014]]; for (let k = 0; k < 4; k++) { const y = 0.03 + k * 0.022; prof.push([CR, y], [CR + 0.0012, y + 0.003], [CR, y + 0.006]); }
  prof.push([CR, CHt - 0.006], [CR + 0.003, CHt - 0.003], [CR + 0.0015, CHt], [CR - 0.004, CHt], [CR - 0.006, CHt - 0.004], [CR - 0.0062, CHt - 0.01]);
  const inner = [[CR - 0.0066, CHt - 0.012], [CR - 0.0006, CHt - 0.016], [CR - 0.0006, 0.004], [0.0001, 0.004]];
  const pts = prof.concat(inner).map(([a, b]) => new THREE.Vector2(a, b));
  const body = new THREE.Mesh(new THREE.LatheGeometry(pts, 72), tinCut); body.castShadow = body.receiveShadow = true; canBody.add(body);
  // a plain printed paper label (no brand)
  const lab = H.canvasTex(1024, 256, (g, w, h) => { g.fillStyle = "#d9d2c3"; g.fillRect(0, 0, w, h); g.fillStyle = "#2a5c9a"; g.fillRect(0, 40, w, 120); g.fillStyle = "#f4efe5"; g.font = "800 64px Arial"; g.fillText("1 L", 60, 125); g.fillText("1 L", 560, 125); g.fillStyle = "#7a7468"; g.font = "28px Arial"; g.fillText("EMPTY · CLEAN", 60, 210); g.fillText("EMPTY · CLEAN", 560, 210); });
  const label = new THREE.Mesh(new THREE.CylinderGeometry(CR + 0.0009, CR + 0.0009, 0.06, 72, 1, true), new THREE.MeshPhysicalMaterial({ map: lab, roughness: 0.6, side: THREE.DoubleSide })); label.material.clippingPlanes = [CLIP2]; label.position.y = 0.06; canBody.add(label);
  const hole = new THREE.Mesh(new THREE.CircleGeometry(0.0035, 20), new THREE.MeshBasicMaterial({ color: 0x050505 })); hole.position.set(0, 0.012, CR + 0.0016); canBody.add(hole); }
const lid = new THREE.Group(); scene.add(lid);
{ const prof = [[0.0001, 0.0], [CR - 0.009, 0.0], [CR - 0.0072, -0.009], [CR - 0.0055, -0.01], [CR - 0.0048, 0.0], [CR - 0.002, 0.0015], [CR + 0.0012, 0.0015], [CR + 0.0018, 0.0], [CR + 0.0012, -0.0012], [CR - 0.002, 0.0002], [CR - 0.0045, -0.0005]];
  const lm = new THREE.Mesh(new THREE.LatheGeometry(prof.map(([a, b]) => new THREE.Vector2(a, b)), 72), tin); lm.material.side = THREE.DoubleSide; lm.castShadow = lm.receiveShadow = true; lid.add(lm);
  const top = new THREE.Mesh(new THREE.CircleGeometry(CR - 0.009, 72), tin); top.rotation.x = -Math.PI / 2; top.position.y = 0.0004; lid.add(top); }
// the piston version of the lid (rings), for the "fit the lid inside" beat
const lidPiston = new THREE.Group(); scene.add(lidPiston);
{ const prof = [[0.0001, 0.02], [CR - 0.0012, 0.02], [CR - 0.0006, 0.018], [CR - 0.0006, -0.02], [0.0001, -0.02]];
  const pm = new THREE.Mesh(new THREE.LatheGeometry(prof.map(([a, b]) => new THREE.Vector2(a, b)), 72), M.piston); pm.castShadow = true; lidPiston.add(pm);
  for (const y of [0.012, 0.004]) { const rg = new THREE.Mesh(new THREE.TorusGeometry(CR - 0.0007, 0.0011, 6, 72), M.ring); rg.rotation.x = Math.PI / 2; rg.position.y = y; lidPiston.add(rg); } }
// dropper: glass tube + rubber bulb
const dropper = new THREE.Group(); scene.add(dropper);
{ const glass = new THREE.MeshPhysicalMaterial({ color: 0xdfefff, roughness: 0.05, transparent: true, opacity: 0.35, depthWrite: false, clearcoat: 1 });
  const tb = new THREE.Mesh(new THREE.CylinderGeometry(0.0045, 0.0018, 0.075, 24), glass); tb.position.y = 0.0375; dropper.add(tb);
  const fuelIn = new THREE.Mesh(new THREE.CylinderGeometry(0.0038, 0.0016, 0.035, 20), SYS.mat.fuel); fuelIn.position.y = 0.018; dropper.add(fuelIn);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.009, 24, 16), M.redcap); bulb.scale.y = 1.6; bulb.position.y = 0.088; dropper.add(bulb); dropper.userData.bulb = bulb; }
const drops = [0, 1, 2].map(() => { const d = new THREE.Mesh(new THREE.SphereGeometry(0.0022, 16, 10), SYS.mat.fuel); d.scale.y = 1.3; scene.add(d); return d; });
// igniter wires into the hole near the base
const igniter = new THREE.Group(); scene.add(igniter);
igniter.add(tube([V(0, 0.012, CR + 0.002), V(0, 0.012, CR + 0.03), V(0.03, 0.004, CR + 0.08), V(0.1, 0.002, CR + 0.12)], 0.0018, SYS.mat.red, 24, 8));
igniter.add(tube([V(0.002, 0.011, CR + 0.002), V(0.004, 0.008, CR + 0.03), V(0.04, 0.002, CR + 0.08), V(0.11, 0.002, CR + 0.115)], 0.0018, SYS.mat.fan, 24, 8));
// fire + smoke: a fireball volume (noise shader) and smoke puffs (soft particles)
const FIRE_FS = `uniform float uI, uT, uCool; varying vec3 vN, vV, vP; float hh(vec3 p){ return fract(sin(dot(p, vec3(127.1,311.7,74.7)))*43758.5453); }
  float nz(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(mix(hh(i),hh(i+vec3(1,0,0)),f.x),mix(hh(i+vec3(0,1,0)),hh(i+vec3(1,1,0)),f.x),f.y),mix(mix(hh(i+vec3(0,0,1)),hh(i+vec3(1,0,1)),f.x),mix(hh(i+vec3(0,1,1)),hh(i+vec3(1,1,1)),f.x),f.y),f.z); }
  void main(){ float f = pow(abs(dot(normalize(vN), normalize(vV))), 1.4); float n = nz(vP * 6.0 + vec3(0.0, -uT * 4.0, 0.0)) * 0.65 + nz(vP * 13.0 - uT * 3.0) * 0.35;
    vec3 hot = mix(vec3(1.0, 0.78, 0.4), vec3(1.0, 0.42, 0.08), uCool); hot = mix(hot, vec3(0.6, 0.12, 0.02), smoothstep(0.55, 1.0, uCool));
    float a = f * smoothstep(0.05, 0.85, n + 0.3 - uCool * 0.5) * uI; gl_FragColor = vec4(hot * (0.45 + 0.75 * n) * a, a); }`;
const FIRE_VS = `varying vec3 vN, vV, vP; void main(){ vP = position; vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalMatrix * normal; vV = -mv.xyz; gl_Position = projectionMatrix * mv; }`;
const fireball = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 24), new THREE.ShaderMaterial({ vertexShader: FIRE_VS, fragmentShader: FIRE_FS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, uniforms: { uI: { value: 0 }, uT: { value: 0 }, uCool: { value: 0 } } }));
fireball.renderOrder = 9; scene.add(fireball);
const smoke = stream(scene, 90, 0.034);
const flame = stream(scene, 1400, 0.03, THREE.AdditiveBlending);   // the vapour flash: a jet of burning gas out of the open top, white-yellow → orange → dull red as it cools
const canSpark = new THREE.Sprite(new THREE.SpriteMaterial({ map: sparkTex(), color: new THREE.Color(0xd6eaff).multiplyScalar(1.5), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })); canSpark.scale.setScalar(0.03); scene.add(canSpark);

// ---------------------------------------------------------------- gas flow through the ports of cylinder 1 (points on curves)
const P_IN = new THREE.CatmullRomCurve3([V(0, DECK + 0.075, -0.17), V(0, DECK + 0.05, -HW), V(0, DECK + 0.03, -0.05), V(0, DECK + 0.012, -0.02)]);
const P_EX = new THREE.CatmullRomCurve3([V(0, DECK + 0.012, 0.02), V(0, DECK + 0.028, 0.05), V(0, DECK + 0.045, HW), V(0, DECK + 0.05, 0.17)]);
const flowIn = stream(scene, 140, 0.0028), flowEx = stream(scene, 140, 0.0034);
const CI = new THREE.Color(0x9fd0ff), CF = new THREE.Color(0xffc040), CE = new THREE.Color(0x8a8078), CE2 = new THREE.Color(0x5c544d);
// integral of valve lift over the cycle (how much gas has moved through the port) — the particles ride it
const LIFTI = { in: new Float32Array(721), ex: new Float32Array(721) }; for (const k of ["in", "ex"]) for (let a = 1; a <= 720; a++) LIFTI[k][a] = LIFTI[k][a - 1] + valveLift(a - 0.5, k) / 0.0095;
const flowPos = (cc, k) => { const c = mod(cc, 720), i = Math.floor(c); return (LIFTI[k][i] + (LIFTI[k][Math.min(720, i + 1)] - LIFTI[k][i]) * (c - i)) / LIFTI[k][720]; };
function portFlow(th, t, on = true, x = XC[0]) {
  const cc = cyc(0, th);
  const li = valveLift(cc, "in"), le = valveLift(cc, "ex");
  flowIn.p.visible = on && li > 0.0004; flowEx.p.visible = on && le > 0.0004;
  flowIn.p.position.x = x + 0.006; flowEx.p.position.x = x + 0.006;
  const edge = (u, s) => smooth(clamp(u / 0.08)) * (1 - smooth(clamp((u - 0.92) / 0.08)));
  if (flowIn.p.visible) flowIn.along(P_IN, flowPos(cc, "in") * 1.6, 0.011, (u, s) => (s[4] < 0.3 ? CF : CI), Math.round(140 * clamp(li / 0.004)), (u, s) => (0.6 + 0.6 * s[3]) * edge(u, s));
  if (flowEx.p.visible) flowEx.along(P_EX, flowPos(cc, "ex") * 1.6, 0.010, (u, s) => (s[4] < 0.5 ? CE : CE2), Math.round(140 * clamp(le / 0.004)), (u, s) => (0.8 + 0.7 * s[3]) * edge(u, s));
}

// ---------------------------------------------------------------- θ(t): one crank angle for the whole film
const KEYS = H.LINES.lines.map((l) => l.key), DUR = window.DURATION, DT = 1 / 200;
const OM = { hook: 720, can: 0, piston: 0, crank: 160, valves: 110, cam: 150, spark: 24, four: 300, fly: 330, fuel: 220, throttle: 220, heat: 260, oil: 240, exhaust: 300, start: 0, count: 1800, waste: 420, end: 300 };
const keyAt = (t) => { let k = KEYS[0]; for (const kk of KEYS) if (t >= at(kk) - 0.001) k = kk; return k; };
const TH = new Float64Array(Math.ceil(DUR / DT) + 4), FIRE = new Uint8Array(TH.length);
const S1 = at("s1"), SE = at("spark");
const T_ONE = W("four", "one", 1), T_THREE = W("four", "three"), T_FOUR = W("four", "four"), T_TWO = W("four", "two");   // the line opens with "One cylinder…", and whisper hears the first "four" as "for"
const T_START = W("start", "starter"), T_RUNS = W("start", "runs");
const T_PEDAL = W("throttle", "swings");
{ let th = 0, TH0 = 0, base = 0, aFour = 0;
  for (let j = 0; j < TH.length; j++) {
    const t = j * DT, k = keyAt(t); let fire = 1;
    if (t >= S1 && t < SE) { const q = ["s1", "s2", "s3", "s4"]; let idx = 0; for (let n = 0; n < 4; n++) if (t >= at(q[n])) idx = n; const a = at(q[idx]), b = idx < 3 ? at(q[idx + 1]) : SE;
      th = TH0 + 180 * idx + 180 * ease(clamp((t - a) / Math.max(0.3, b - a)));   /* each stroke ends exactly as the next line starts: TDC of the power stroke lands on "Spark!" */ TH[j] = th; FIRE[j] = 1; continue; }
    if (k === "four" && t >= at("four")) {
      if (!aFour) { aFour = th; base = Math.ceil((th + 300 * (T_ONE - at("four")) * 0.85 - 360) / 720) * 720 + 360; }
      const Pk = [[at("four"), aFour], [T_ONE, base], [T_THREE, base + 180], [T_FOUR, base + 360], [T_TWO, base + 540], [T_TWO + 0.6, base + 540 + 0.6 * 330]];
      if (t < T_TWO + 0.6) { let i = 0; while (i < Pk.length - 2 && t >= Pk[i + 1][0]) i++; const [ta, va] = Pk[i], [tb, vb] = Pk[i + 1]; th = va + (vb - va) * clamp((t - ta) / (tb - ta)); TH[j] = th; FIRE[j] = 1; continue; } }
    let w = OM[k] ?? 200;
    if (k === "start") { w = t < T_START ? 0 : t < T_RUNS ? 320 * clamp((t - T_START) / 0.35) : lerp(320, 520, clamp((t - T_RUNS) / 0.6)); fire = t >= T_RUNS ? 1 : 0; }
    if (k === "throttle") w = lerp(200, 520, smooth(clamp((t - T_PEDAL) / 1.2)));
    if (k === "count") w = 300 + 1500 * smooth(clamp((t - at("count")) / 1.6));
    if (k === "can" || k === "piston") fire = 0;
    th += w * DT; TH[j] = th; FIRE[j] = fire;
    if (t + DT >= S1 && t < S1) TH0 = Math.ceil(th / 720) * 720;
  }
  // the run-up into s1 lands exactly on the start of cylinder 1's intake stroke
  const j1 = Math.round(S1 / DT), shift = TH0 - TH[Math.max(0, j1 - 1)]; for (let j = 0; j < j1; j++) TH[j] += shift;
}
window.TH_TABLE = { dt: DT, th: Array.from(TH), fire: Array.from(FIRE), kidx: KIDX };
// sound cues, from the same table the picture uses: one bang per cylinder firing (cycle angle crossing 360°), only for the
// cylinders on screen and burning; plus the can, the piston demo, the starter. sfx.py turns these into extra.wav.
window.SFX_CUES = () => { const ev = [], add = (t, k, o = {}) => ev.push({ t: +t.toFixed(4), k, ...o });
  const oneCyl = (t, k) => ["valves", "cam", "s1", "s2", "s3", "s4", "spark"].includes(k) || (k === "heat" && t < W("heat", "coolant")) || (k === "fuel" && t >= W("fuel", "injectors") - 0.15 && t < W("fuel", "computer") - 0.25);
  for (let j = 1; j < TH.length; j++) { const t = j * DT, k = keyAt(t); if (!FIRE[j] || k === "crank" || k === "can" || k === "piston" || t > DUR - 0.5) continue;
    const n = oneCyl(t, k) ? 1 : 4, rate = (TH[j] - TH[j - 1]) / DT;
    for (let i = 0; i < n; i++) { const c0 = mod(TH[j - 1] - 180 * KIDX[i], 720), c1 = mod(TH[j] - 180 * KIDX[i], 720); if (c0 < 360 && c1 >= 360) add(t - DT * (c1 - 360) / Math.max(1e-6, c1 - c0), "fire", { cyl: i, n, key: k, rate: Math.round(rate) }); } }
  add(T_SPARK, "canspark", { until: T_BOOM }); add(T_BOOM, "boom"); add(T_LAND, "clank");
  for (let i = 0; i < 3; i++) add(W("can", "drops") - 0.25 + i * 0.32 + 0.19, "drip");   // each drop hits the bottom as it vanishes (0.2 s fall)
  add(at("piston") + 0.2, "scrape", { dur: 1.4 }); add(at("piston") + 1.7, "slide", { dur: 1.1 });
  for (let k = 0; k < 3; k++) add(W("piston", "shoved") + k * 0.75, "blast");
  add(at("spark"), "arc", { until: end("spark") + 0.2 });
  add(T_START, "starter", { until: T_RUNS + 0.25 });
  add(W("heat", "coolant"), "fan", { until: end("heat") + 0.3 });
  return ev; };
const thetaAt = (t) => { const j = clamp(t / DT, 0, TH.length - 2), j0 = Math.floor(j); return TH[j0] + (TH[j0 + 1] - TH[j0]) * (j - j0); };
const fireAt = (t) => FIRE[clamp(Math.round(t / DT), 0, FIRE.length - 1)] === 1;

// ---------------------------------------------------------------- overlays
const C = { ink: "#f2f4f7", dim: "#9aa4ae", amber: "#ffb347", red: "#ff5a3c", blue: "#5ab0ff", green: "#3dff8c" };
H.callouts({
  piston: ["Piston", C.ink], rod: ["Connecting rod", C.ink], crank: ["Crankshaft", C.amber], vin: ["Intake valve", C.blue], vex: ["Exhaust valve", C.red],
  cam: ["Camshaft", C.amber, "half crank speed"], belt: ["Timing belt", C.ink, "2 : 1"], plug: ["Spark plug", C.blue], coil: ["Ignition coil", C.blue],
  fly: ["Flywheel", C.amber, "heavy steel disc"], pump: ["Fuel pump", C.amber], inj: ["Injector", C.amber, "fuel as mist"], ecu: ["Engine computer", C.green],
  flap: ["Throttle flap", C.blue], pedal: ["Gas pedal", C.ink], cool: ["Coolant", C.blue], rad: ["Radiator", C.blue], fan: ["Fan", C.ink],
  opump: ["Oil pump", C.amber], gal: ["Oil gallery", C.amber], cat: ["Catalytic converter", C.green], muff: ["Muffler", C.ink],
  starter: ["Starter motor", C.red], alt: ["Alternator", C.green], batt: ["Battery", C.ink, "12 V"], can: ["Fuel + air", C.amber],
});
const pill = (txt, col = C.dim) => `<div style="width:1080px;text-align:center"><span style="display:inline-block;padding:12px 24px;border-radius:999px;background:rgba(8,10,14,.72);border:1.5px solid rgba(255,255,255,.18);font:700 24px M;letter-spacing:.16em;color:${col}">${txt}</span></div>`;
hudEl("nts", pill("NOT TO SCALE"), { left: "0px", top: "1760px" });
hudEl("slow", pill("SLOWED DOWN 10×"), { left: "0px", top: "1760px" });
hudEl("slowS", pill("SLOWED DOWN"), { left: "0px", top: "1760px" });
hudEl("slow4", pill("SLOWED DOWN 4×"), { left: "0px", top: "1760px" });
const box = (inner, w = 940) => `<div style="width:1080px;display:flex;justify-content:center"><div style="width:${w}px;padding:26px 34px;border-radius:26px;background:rgba(8,10,14,.8);border:1.5px solid rgba(255,255,255,.16)">${inner}</div></div>`;
hudEl("stroke", box(`<div style="display:flex;gap:10px">${["INTAKE", "SQUEEZE", "POWER", "EXHAUST"].map((s, i) => `<div id="st${i}" style="flex:1;text-align:center;padding:16px 0;border-radius:14px;font:800 30px M;letter-spacing:.06em;background:#1b1f26;color:#7c8794">${s}</div>`).join("")}</div>
  <div style="display:flex;justify-content:space-between;margin-top:16px;font:600 24px M;color:${C.dim}"><span id="stA">CRANK 0°</span><span id="stB">CAM 0°</span></div>`), { left: "0px", top: "1440px" });
hudEl("volts", box(`<div style="display:flex;align-items:center;justify-content:space-between"><div><div style="font:600 24px M;letter-spacing:.16em;color:${C.dim}">BATTERY</div><div style="font:800 64px M;color:${C.ink}">12 V</div></div>
  <div style="font:800 60px D;color:${C.blue}">→</div><div style="text-align:right"><div style="font:600 24px M;letter-spacing:.16em;color:${C.dim}">AT THE PLUG</div><div id="vN" style="font:800 64px M;color:${C.blue}">12 V</div></div></div>`), { left: "0px", top: "1440px" });
hudEl("order", box(`<div style="font:600 24px M;letter-spacing:.16em;color:${C.dim};text-align:center">FIRING ORDER</div><div style="display:flex;gap:14px;margin-top:14px">${[1, 3, 4, 2].map((n) => `<div id="fo${n}" style="flex:1;text-align:center;padding:14px 0;border-radius:14px;font:800 56px M;background:#1b1f26;color:#7c8794">${n}</div>`).join("")}</div>`), { left: "0px", top: "1440px" });
hudEl("ratio", box(`<div style="display:flex;align-items:flex-end;justify-content:center;gap:40px"><div style="text-align:center"><div style="width:180px;height:180px;margin:0 auto;border-radius:50%;background:radial-gradient(circle at 40% 35%,#cfe8ff,#5ab0ff 70%);opacity:.85"></div><div style="font:800 44px M;margin-top:12px">14.7 g AIR</div></div>
  <div style="font:800 64px D;color:${C.dim};padding-bottom:70px">:</div><div style="text-align:center"><div style="width:52px;height:52px;margin:0 auto;border-radius:50%;background:radial-gradient(circle at 40% 35%,#fff0b0,#ffb347 70%)"></div><div style="font:800 44px M;margin-top:12px">1 g FUEL</div></div></div>`), { left: "0px", top: "1420px" });
hudEl("thr", box(`<div style="display:flex;gap:30px">${[["AIR", C.blue, "bA"], ["FUEL", C.amber, "bF"], ["RPM", C.ink, "bR"]].map(([n, c, id]) => `<div style="flex:1"><div style="font:700 24px M;letter-spacing:.14em;color:${C.dim}">${n}</div><div style="height:22px;border-radius:11px;background:#1b1f26;margin-top:10px;overflow:hidden"><div id="${id}" style="height:100%;width:20%;background:${c};box-shadow:0 0 16px ${c}"></div></div></div>`).join("")}</div>`), { left: "0px", top: "1460px" });
hudEl("temp", box(`<div style="display:flex;justify-content:space-between;align-items:center"><div><div style="font:600 24px M;letter-spacing:.14em;color:${C.dim}">BURNING GAS</div><div id="tN" style="font:800 70px M;color:${C.amber}">0 °C</div></div>
  <div style="text-align:right"><div style="font:600 24px M;letter-spacing:.14em;color:${C.dim}">ALUMINIUM MELTS</div><div style="font:800 70px M;color:${C.ink}">660 °C</div></div></div>`), { left: "0px", top: "1440px" });
hudEl("film", `<div style="width:1080px;display:flex;justify-content:center"><div style="position:relative;width:440px;height:440px;border-radius:50%;overflow:hidden;border:4px solid rgba(255,255,255,.75);box-shadow:0 20px 60px rgba(0,0,0,.6);background:#0d0f13">
  <div style="position:absolute;left:0;right:0;top:0;height:180px;background:linear-gradient(#c9a050,#a88238)"></div><div style="position:absolute;left:0;right:0;top:180px;height:22px;background:linear-gradient(#ffcf5a,#e0a020);box-shadow:0 0 30px #ffb020"></div>
  <div style="position:absolute;left:0;right:0;top:202px;bottom:0;background:linear-gradient(#e8ecf0,#8d949c)"></div>
  <div style="position:absolute;left:290px;top:30px;width:64px;height:380px;border-radius:32px;background:linear-gradient(90deg,#3a2a1c,#6b4a30,#3a2a1c);opacity:.9"></div>
  <div style="position:absolute;left:30px;top:96px;font:800 24px M;color:#1a1208">BEARING</div><div style="position:absolute;left:30px;top:150px;font:800 22px M;color:#1a1208">OIL FILM: A FEW µm ↓</div><div style="position:absolute;left:30px;top:300px;font:800 24px M;color:#1a1d22">CRANK JOURNAL</div>
  <div style="position:absolute;left:360px;top:200px;font:800 22px M;color:#fff;text-shadow:0 2px 6px #000">HAIR<br>~70 µm</div></div></div>`, { left: "0px", top: "1330px" });
hudEl("cnt", box(`<div style="display:flex;justify-content:space-between;align-items:flex-end"><div><div style="font:600 24px M;letter-spacing:.14em;color:${C.dim}">ENGINE SPEED</div><div id="cR" style="font:800 60px M;color:${C.ink}">0 RPM</div></div>
  <div style="text-align:center"><div style="font:600 24px M;letter-spacing:.14em;color:${C.dim}">EACH PISTON</div><div id="cP" style="font:800 60px M;color:${C.amber}">0 /s</div></div>
  <div style="text-align:right"><div style="font:600 24px M;letter-spacing:.14em;color:${C.dim}">ALL FOUR</div><div id="cA" style="font:800 60px M;color:${C.red}">0 /s</div></div></div>`), { left: "0px", top: "1440px" });
hudEl("energy", box(`<div style="font:600 24px M;letter-spacing:.14em;color:${C.dim}">WHERE THE FUEL'S ENERGY GOES</div><div style="display:flex;height:56px;border-radius:14px;overflow:hidden;margin-top:16px;background:#1b1f26">
  <div id="eM" style="width:0%;background:${C.green};display:flex;align-items:center;justify-content:center;font:800 22px M;color:#06210f;white-space:nowrap;overflow:hidden">MOVES THE CAR</div><div id="eH" style="width:0%;background:linear-gradient(90deg,#ff7a2a,#c2301c);display:flex;align-items:center;justify-content:center;font:800 24px M;color:#2a0a04;white-space:nowrap;overflow:hidden">HEAT · EXHAUST · FRICTION</div></div>
  <div style="display:flex;justify-content:space-between;margin-top:12px;font:800 40px M"><span style="color:${C.green}">UNDER 1/3</span><span style="color:#ff7a2a">THE REST</span></div>`), { left: "0px", top: "1440px" });
hudEl("flyc", box(`<div style="display:flex;justify-content:space-between;font:600 22px M;letter-spacing:.1em;color:${C.dim}"><span>CRANK SPEED</span><span><b style="color:${C.red}">— light</b> &nbsp; <b style="color:${C.green}">— with flywheel</b></span></div><svg id="flySvg" width="872" height="150" style="margin-top:12px"></svg>`), { left: "0px", top: "1440px" });
hudEl("batt", box(`<div style="display:flex;align-items:center;gap:26px"><div style="font:600 24px M;letter-spacing:.14em;color:${C.dim}">BATTERY</div><div style="flex:1;height:44px;border-radius:10px;border:3px solid #cfd6de;padding:4px"><div id="bL" style="height:100%;width:60%;border-radius:5px;background:${C.green}"></div></div><div id="bT" style="font:800 40px M;color:${C.ink};width:200px;text-align:right">60%</div></div>`), { left: "0px", top: "1460px" });
hudEl("gas", box(`<div style="display:flex;justify-content:space-between;align-items:center"><div><div style="font:600 24px M;letter-spacing:.14em;color:${C.dim}">IN</div><div style="font:800 38px M;color:#ff8a5a">CO · NOₓ · FUEL</div></div><div style="font:800 54px D;color:${C.dim}">→</div><div style="text-align:right"><div style="font:600 24px M;letter-spacing:.14em;color:${C.dim}">OUT</div><div style="font:800 38px M;color:${C.green}">CO₂ · H₂O · N₂</div></div></div>`), { left: "0px", top: "1440px" });
// flywheel chart: crank speed under four torque pulses per 720°, integrated for a light and a heavy rotating mass
{ const n = 360, ws = [], wb = []; let a = 1, b = 1; for (let i = 0; i < n * 2; i++) { const ph = (i % (n / 2)) / (n / 2); const tq = Math.max(0, Math.sin(ph * Math.PI)) ** 3 * 2.36 - 1; a += tq * 0.012; b += tq * 0.0016; ws.push(a); wb.push(b); }
  const m0 = (v) => { const s = v.slice(n), avg = s.reduce((q, x) => q + x, 0) / s.length; return s.map((x) => x - avg); };
  const A = m0(ws), B = m0(wb), sc = 60 / Math.max(...A.map(Math.abs)); const path = (v) => v.map((x, i) => `${i ? "L" : "M"}${(i / n * 872).toFixed(1)},${(75 - x * sc).toFixed(1)}`).join("");
  H.$("flySvg").innerHTML = `<path d="M0,75 L872,75" stroke="#39414c" stroke-width="2" stroke-dasharray="6 8"/><path d="${path(A)}" fill="none" stroke="${C.red}" stroke-width="5"/><path d="${path(B)}" fill="none" stroke="${C.green}" stroke-width="5"/>`; }
// cylinder firing badges (numbers over each cylinder, lit when it fires)
hudEl("badges", [1, 2, 3, 4].map((n) => `<div id="bd${n}" style="position:absolute;width:84px;height:84px;margin:-42px 0 0 -42px;border-radius:50%;display:grid;place-items:center;font:800 44px M;background:#1b1f26;border:3px solid rgba(255,255,255,.3);color:#cfd6de">${n}</div>`).join(""), { left: "0px", top: "0px" });

// ---------------------------------------------------------------- per-frame state helpers
const ALLSYS = ["radiator", "hoses", "thermo", "tank", "fuelLine", "ecu", "ecuWireM", "pedal", "pedalWireM", "tbWireM", "exPipe1", "cat", "exPipe2", "muffler", "tail", "battery", "cableStartM", "cableAltM", "oilPump", "galleryM", "pickupM", "coilD"];
const sysShow = (list) => { for (const k of ALLSYS) { const o = SYS[k]; (Array.isArray(o) ? o : [o]).forEach((q) => (q.visible = list.includes(k))); } };
const partsShow = (k, v) => (eng.parts[k] || []).forEach((o) => (o.visible = v));
const ENGPARTS = Object.keys(eng.parts);
function engineAll() { for (const k of ENGPARTS) partsShow(k, true); cylinders(eng, 4); eng.E.visible = true; stand.visible = true; eng.C.forEach((c) => { c.valves.forEach((q) => (q.vg.visible = true)); c.rod.visible = true; c.spark.scale.setScalar(0.012); }); }
const cutZ = (c = 0) => { CLIP.normal.set(0, 0, -1); CLIP.constant = c; };
const cutX = (x) => { CLIP.normal.set(1, 0, 0); CLIP.constant = -x; };
const noCut = () => { CLIP.normal.set(0, 0, -1); CLIP.constant = 10; };
const single = () => { cylinders(eng, 1); for (const k of ["cover", "coils", "intake", "rail", "injectors", "throttle", "exman", "front", "alt", "wpump", "serp", "starter", "filter", "fly", "belt"]) partsShow(k, false);
  eng.parts.towers.forEach((o, i) => (o.visible = i % 5 < 2)); stand.visible = false; };
function badges(th, k) {
  if (k <= 0) return; hudShow("badges", k);
  for (let i = 0; i < 4; i++) { const el = H.$("bd" + (i + 1));
    const [x, y, z] = H.project(V(XC[i], DECK + 0.25, 0)); const cc = cyc(i, th); const hot = cc >= 355 && cc < 440 ? 1 - (cc - 355) / 85 : 0;
    Object.assign(el.style, { left: x + "px", top: y + "px", opacity: z < 1 ? 1 : 0, background: hot > 0 ? `rgba(255,${120 + 80 * (1 - hot)},40,${0.4 + 0.6 * hot})` : "#1b1f26", transform: `scale(${1 + hot * 0.35})`, boxShadow: hot > 0 ? `0 0 ${40 * hot}px #ff8a30` : "none", color: hot > 0.3 ? "#1a0d02" : "#cfd6de" }); } }
function combustion(th, on = true, n = 4, kk = 1) { let best = 0, bi = -1; for (let i = 0; i < n; i++) { const cc = cyc(i, th); if (cc >= 358 && cc < 470) { const e = 1 - (cc - 358) / 112; if (e > best) { best = e; bi = i; } } }
  if (on && bi >= 0) { combLight.position.set(XC[bi], DECK - 0.02, 0.05); combLight.intensity = best * 0.9 * kk; } else combLight.intensity = 0; return bi; }
const exGlow = (k) => { M.iron.emissive.setRGB(0.55 * k, 0.09 * k, 0.01 * k); SYS.mat.pipe.emissive.setRGB(0.3 * k, 0.05 * k, 0.0); };
const strokeHud = (th, k) => { if (k <= 0) return; hudShow("stroke", k); const cc = cyc(0, th), s = Math.min(3, Math.floor(cc / 180));
  const cols = [C.blue, C.amber, C.red, "#a7a29b"]; for (let i = 0; i < 4; i++) { const el = H.$("st" + i); el.style.background = i === s ? cols[i] : "#1b1f26"; el.style.color = i === s ? "#0b0d10" : "#7c8794"; }
  H.$("stA").textContent = `CRANK ${Math.round(cc)}°`; H.$("stB").textContent = `CAM ${Math.round(cc / 2)}°`; };

// ---------------------------------------------------------------- the can beat (real ballistics for the lid)
const G = 9.81;
const T_BOOM = W("can", "boom"), T_SPARK = W("can", "spark"), T_LIDON = W("can", "and") - 0.1;
const V0 = 4.6;      // lid launch speed (m/s): peak ≈ v²/2g ≈ 1.1 m, flight 2v/g ≈ 0.94 s
const SLOMO = 4;     // the blast is shown 4× slowed (labelled on screen): real ballistics, screen time = real time × 4
const T_LAND = T_BOOM + SLOMO * (2 * V0) / G;
const realU = (t) => (t - T_BOOM) / SLOMO;
function lidY(t) { const u = realU(t); if (u < 0) return CHt + 0.0015; return CHt + V0 * u - 0.5 * G * u * u; }
function canShot(t) {
  eng.E.visible = false; stand.visible = false; sysShow([]); CAN.visible = true; lid.visible = true;
  const tb = T_BOOM, land = T_LAND;
  if (t < T_LIDON) { lid.position.set(CANP.x + 0.12, FLOOR_Y + 0.0015, CANP.z + 0.06); lid.rotation.set(0, 0, 0); }
  else if (t < tb) { const k = ease(prog(t, T_LIDON, T_LIDON + 0.45)); lid.position.set(lerp(CANP.x + 0.12, CANP.x, k), FLOOR_Y + lerp(0.0015, CHt + 0.0015, k) + Math.sin(k * Math.PI) * 0.06, lerp(CANP.z + 0.06, CANP.z, k)); lid.rotation.set(0, 0, 0); }
  else { const u = realU(Math.min(t, land)); lid.position.set(CANP.x + u * 0.12, FLOOR_Y + Math.max(0.002, lidY(Math.min(t, land))), CANP.z + u * 0.05); lid.rotation.set(u * 9.0, u * 2.0, u * 4.5); if (t >= land) { lid.position.y = FLOOR_Y + 0.0025; lid.rotation.set(0, 0, 0); } }
  dropper.visible = t < T_LIDON + 0.1; dropper.position.set(CANP.x - 0.01, FLOOR_Y + CHt + 0.07 - 0.03 * win(t, at("can") + 0.8, T_LIDON - 0.3, 0.4, 0.4), CANP.z); dropper.userData.bulb.scale.set(1, 1.6, 1);
  drops.forEach((d, i) => { const t0 = W("can", "drops") - 0.25 + i * 0.32, u = t - t0; d.visible = u > 0 && u < 0.2; if (d.visible) d.position.set(CANP.x - 0.01, FLOOR_Y + CHt + 0.065 - 0.5 * G * u * u, CANP.z); if (Math.abs(t - t0) < 0.08) dropper.userData.bulb.scale.set(1.15, 1.35, 1.15); });
  igniter.visible = true; igniter.position.copy(CANP);
  const sp = t > T_SPARK && t < tb + 0.04 && Math.sin(t * 90) > -0.2; canSpark.visible = sp; canSpark.position.set(CANP.x, FLOOR_Y + 0.012, CANP.z + CR + 0.004); canSpark.scale.setScalar(0.02 + 0.01 * Math.sin(t * 70));
  sparkLight.intensity = sp ? 0.8 : 0; sparkLight.position.copy(canSpark.position);
  const u = realU(t); fireball.visible = false;
  flame.p.visible = u > 0 && u < 0.6;   // a fuel-vapour flash lasts a few tenths of a second
  if (flame.p.visible) { const my = FLOOR_Y + CHt, c0 = new THREE.Color(1.0, 0.86, 0.55), c1 = new THREE.Color(1.0, 0.45, 0.1), c2 = new THREE.Color(0.45, 0.07, 0.01), col = new THREE.Color();
    for (let i = 0; i < flame.n; i++) { const s = flame.seeds[i], born = s[0] * 0.22, life = 0.1 + 0.16 * s[1], a = u - born; if (a < 0 || a > life) { flame.hide(i); continue; }
      const f = a / life, ang = s[3] * TAU, r0 = CR * 0.75 * Math.sqrt(s[2]), v = 2.2 + 2.2 * s[4] * (1 - born * 2.5), spread = 0.35 + 0.5 * s[2];
      const y = my + v * a - 2.5 * a * a, rr = r0 + spread * a * (1 + s[1]);
      if (f < 0.35) col.copy(c0).lerp(c1, f / 0.35); else col.copy(c1).lerp(c2, (f - 0.35) / 0.65); col.multiplyScalar(0.32 * (1 - f) * (1 - f) + 0.01);
      flame.set(i, CANP.x + Math.cos(ang) * rr, y, CANP.z + Math.sin(ang) * rr, col, (0.7 + 2.6 * f) * (0.7 + 0.6 * s[1])); }
    flame.commit(); }
  hudShow("slow4", win(t, tb + 0.15, land + 0.3, 0.25, 0.3));
  combLight.intensity = u > 0 && u < 0.25 ? 2.0 * (1 - u / 0.25) : 0; combLight.distance = 1.5; combLight.position.set(CANP.x, FLOOR_Y + CHt + 0.15, CANP.z + 0.1);
  smoke.p.visible = u > 0.12; if (smoke.p.visible) { for (let i = 0; i < smoke.n; i++) { const s = smoke.seeds[i], uu = (u - 0.12) * 2.0 - s[0] * 0.6; if (uu < 0) { smoke.hide(i); continue; }
      const a = s[1] * TAU, rr = 0.02 + uu * 0.12 * (0.5 + s[2]); smoke.set(i, CANP.x + Math.cos(a) * rr + uu * 0.05, FLOOR_Y + CHt + 0.05 + uu * (0.25 + 0.2 * s[3]), CANP.z + Math.sin(a) * rr, new THREE.Color(0.32, 0.3, 0.29), (1.2 + uu * 3) * clamp(1.4 - uu * 0.5)); } smoke.commit(); smoke.m.uniforms.uA.value = 0.3; }
  H.flash(t, tb, 0.3, 7, "#ffd9a0");
  // camera: on the can; at the boom it tilts up after the lid (a quarter of its height), then settles back on the can
  const t0 = V(CANP.x, FLOOR_Y + 0.08, CANP.z);
  if (t < tb) move(t, at("can"), T_LIDON, [V(CANP.x + 0.02, FLOOR_Y + 0.25, CANP.z + 0.32), t0, 32], [V(CANP.x + 0.05, FLOOR_Y + 0.16, CANP.z + 0.5), t0, 30], 0.3);
  else if (t < land + 0.25) { const h = Math.max(0, lidY(Math.min(t, land)) - CHt), ty = FLOOR_Y + 0.08 + 0.62 * h, d = 0.5 + 2.0 * h + 0.12 * win(t, tb, land + 0.25, 0.3, 0.5);   // follow the lid up: pull back so can and lid share the frame
    look(V(CANP.x + 0.05 + 0.1 * d, ty + 0.12 * d, CANP.z + d), V(CANP.x + 0.03, ty, CANP.z), 32); }
  else move(t, land + 0.25, end("can") + 0.3, [V(CANP.x + 0.05, FLOOR_Y + 0.14, CANP.z + 0.5), t0, 30], [V(CANP.x + 0.4, FLOOR_Y + 0.12, CANP.z + 0.35), V(CANP.x + 0.06, FLOOR_Y + 0.05, CANP.z), 30], 0.3);
  callout("can", t, W("can", "drops") + 0.2, T_SPARK - 0.2, V(CANP.x, FLOOR_Y + 0.06, CANP.z), 300, 820);
}
function pistonShot(t) {
  eng.E.visible = false; stand.visible = false; sysShow([]); CAN.visible = true;
  // the tin turns over (open end down), the lid becomes a piston inside it; the tin is cut in half so we can see it slide
  const a = at("piston"), b = end("piston"), flip = ease(prog(t, a + 0.2, a + 1.6));
  CAN.rotation.z = flip * Math.PI; CAN.position.set(CANP.x, FLOOR_Y + flip * (CHt + 0.06) + 0.03 * Math.sin(flip * Math.PI), CANP.z);
  CLIP2.normal.set(0, 0, -1); CLIP2.constant = CANP.z + lerp(0.3, 0, ease(prog(t, a + 1.4, a + 2.4)));
  lid.visible = t < a + 1.6; lid.position.set(CANP.x + (2 * V0 / G) * 0.12, FLOOR_Y + 0.0025, CANP.z); lid.rotation.set(0, 0, 0);
  lidPiston.visible = t >= a + 1.6;
  const top = FLOOR_Y + 0.06 + CHt - 0.004;            // inside of the closed end, now on top
  const insert = ease(prog(t, a + 1.7, a + 2.8)); let y = lerp(FLOOR_Y + 0.0, top - 0.045, insert);
  // once it's in, three blasts at the closed end kick it down (and a spring-back so the next one can be seen)
  let fl = 0; for (let k = 0; k < 3; k++) { const tk = W("piston", "shoved") + k * 0.75, u = t - tk; if (u > 0 && u < 0.7) { y -= 0.045 * Math.sin(Math.min(1, u / 0.12) * Math.PI / 2) * (1 - smooth(clamp((u - 0.15) / 0.5))); fl = Math.max(fl, 1 - u / 0.3); } }
  lidPiston.position.set(CANP.x, y, CANP.z);
  fireball.visible = fl > 0; if (fl > 0) { fireball.scale.set(CR * 0.95, 0.02, CR * 0.95); fireball.position.set(CANP.x, top - 0.015, CANP.z); fireball.material.uniforms.uI.value = fl * 1.4; fireball.material.uniforms.uCool.value = 0.2; fireball.material.uniforms.uT.value = t; }
  combLight.intensity = fl * 2; combLight.distance = 1; combLight.position.set(CANP.x, top, CANP.z + 0.1);
  move(t, a, b, [V(CANP.x + 0.4, FLOOR_Y + 0.12, CANP.z + 0.35), V(CANP.x + 0.06, FLOOR_Y + 0.05, CANP.z), 30], [V(CANP.x + 0.08, FLOOR_Y + 0.14, CANP.z + 0.52), V(CANP.x, FLOOR_Y + 0.1, CANP.z), 30], 0.3);
  callout("piston", t, a + 3.2, b - 0.2, V(CANP.x + 0.02, y, CANP.z), 780, 760);
}

// ---------------------------------------------------------------- flows (particles on the real paths)
const fuelS = stream(scene, 160, 0.004), sprayS = stream(scene, 240, 0.0015), airS = stream(scene, 200, 0.005, THREE.AdditiveBlending), coolS = stream(scene, 300, 0.007), oilS = stream(scene, 260, 0.004), exS = stream(scene, 260, 0.007), battS = stream(scene, 40, 0.008, THREE.AdditiveBlending);
const ALLSTREAMS = [fuelS, sprayS, airS, coolS, oilS, exS, battS];
const CFU = new THREE.Color(0xffb02a);
function fuelFlow(t, on) { fuelS.p.visible = on; if (on) fuelS.along(SYS.fuelPath, t * 0.12, 0.003, () => CFU, 160, () => 0.7); }
function injSpray(th, t, k) { // each injector squirts during its cylinder's intake stroke: a cone of droplets into the port
  sprayS.p.visible = true; let i0 = 0; const dir = V(0, -0.62, 0.78).normalize(), col = new THREE.Color(1, 0.85, 0.5);
  for (let i = 0; i < 4; i++) { const cc = cyc(i, th), on = cc > 20 && cc < 20 + 140 * clamp(k, 0.3, 1.5); const base = V(XC[i], DECK + 0.07, -HW - 0.03);
    for (let j = 0; j < 60; j++, i0++) { const s = sprayS.seeds[i0]; if (!on) { sprayS.hide(i0); continue; } const u = ((s[0] + (cc - 20) / 60) % 1); const spread = 0.35 * u;
      const p = base.clone().addScaledVector(dir, u * 0.05); p.x += (s[1] - 0.5) * spread * 0.05; p.y += (s[2] - 0.5) * spread * 0.05; sprayS.set(i0, p.x, p.y, p.z, col, 0.6 * (1 - u)); } }
  sprayS.commit(); }
const AIRC = new THREE.CatmullRomCurve3([V(XB + 0.2, DECK - 0.09, -HW - 0.11), V(XB + 0.11, DECK - 0.09, -HW - 0.11), V(XB - 0.05, DECK - 0.09, -HW - 0.11), V(0.0, DECK - 0.09, -HW - 0.11)]);
function airFlow(t, open) { airS.p.visible = true; airS.m.uniforms.uA.value = 0.5; airS.along(AIRC, t * (0.15 + 0.6 * open), 0.022 * (0.4 + 0.6 * open), () => new THREE.Color(0.4, 0.65, 1.0), Math.round(40 + 160 * open), () => 0.9); }
function coolFlow(t, k) { coolS.p.visible = k > 0; if (!coolS.p.visible) return; const n = coolS.n, cv = [SYS.hoseUp, SYS.hoseLo];
  for (let i = 0; i < n; i++) { const s = coolS.seeds[i]; const which = i % 3; const u = ((s[0] + t * 0.25) % 1); let p;
    if (which < 2) { p = cv[which].getPointAt(u); p.x += (s[1] - 0.5) * 0.02; p.y += (s[2] - 0.5) * 0.02; coolS.set(i, p.x, p.y, p.z, which === 0 ? new THREE.Color(1, 0.45, 0.2) : new THREE.Color(0.3, 0.6, 1), k); }
    else { const x = lerp(XF + 0.01, XB - 0.01, u), y = lerp(0.09, DECK - 0.02, s[1]); coolS.set(i, x, y, -0.056, new THREE.Color().setRGB(lerp(0.3, 1, u), lerp(0.6, 0.45, u), lerp(1, 0.2, u)), k); } }
  coolS.commit(); }
function oilFlow(t, k) { oilS.p.visible = k > 0; if (!oilS.p.visible) return; const n = oilS.n;
  for (let i = 0; i < n; i++) { const s = oilS.seeds[i]; let p; if (i < 120) p = SYS.oilPath.getPointAt((s[0] + t * 0.18) % 1); else { const f = SYS.feeds[i % 5]; p = f.getPointAt((s[0] + t * 0.4) % 1); }
    oilS.set(i, p.x + (s[1] - 0.5) * 0.004, p.y + (s[2] - 0.5) * 0.004, p.z, new THREE.Color(1, 0.72, 0.15), k * 0.9); } oilS.commit(); }
const EXC1 = new THREE.Color(0.42, 0.32, 0.26), EXC2 = new THREE.Color(0.85, 0.88, 0.92);
function exFlow(t) { exS.p.visible = true; const n = exS.n, A = SYS.exPath, B = SYS.muffPath;
  for (let i = 0; i < n; i++) { const s = exS.seeds[i]; const u = (s[0] + t * 0.22) % 1; let p, c;
    if (u < 0.35) { p = A.getPointAt(u / 0.35); c = EXC1; } else if (u < 0.55) { const q = (u - 0.35) / 0.2; p = V(lerp(0.66, 0.99, q), -0.25 + (s[1] - 0.5) * 0.09, 0.26 + (s[2] - 0.5) * 0.09); c = EXC1.clone().lerp(EXC2, q); } else { p = B.getPointAt((u - 0.55) / 0.45); c = EXC2; }
    exS.set(i, p.x + (s[3] - 0.5) * 0.02, p.y + (s[4] - 0.5) * 0.02, p.z, c, u < 0.55 ? 1.1 : 0.8); } exS.commit(); exS.m.uniforms.uA.value = 0.55; }
function battFlow(t, k) { battS.p.visible = true; const cv = k ? SYS.cableAlt : SYS.cableStart; battS.along(cv, k ? t * 0.5 : t * 0.5, 0.0, () => (k ? new THREE.Color(0.3, 1, 0.5) : new THREE.Color(1, 0.35, 0.25)), 40, () => 1.0); }

// ---------------------------------------------------------------- shots
window.SYS = SYS; window.ENG = eng; window.THREE = THREE;
const shot = async (t) => {
  const key = keyAt(t), th = thetaAt(t);
  H.zoom = ZOOM[key] ?? 1.3;
  // defaults
  engineAll(); noCut(); CLIP2.normal.set(0, 0, -1); CLIP2.constant = 10; sysShow([]); exGlow(0);
  CAN.visible = lid.visible = lidPiston.visible = dropper.visible = igniter.visible = fireball.visible = canSpark.visible = false; drops.forEach((d) => (d.visible = false)); smoke.p.visible = flame.p.visible = false;
  CAN.rotation.set(0, 0, 0); CAN.position.copy(CANP);
  for (const s of ALLSTREAMS) s.p.visible = false; flowIn.p.visible = flowEx.p.visible = false; combLight.distance = 0.6; sparkLight.intensity = 0; fillIn.intensity = key === "fuel" || key === "throttle" ? 1.6 : 0;
  H.$("h_badges").style.opacity = 0; for (let i = 1; i <= 4; i++) H.$("bd" + i).style.opacity = 0;
  const o = { fire: fireAt(t) };

  if (key === "hook") {
    // the whole engine running; at "cut one open" the section plane sweeps through and opens it
    const tc = W("hook", "cut"); cutZ(lerp(0.32, 0, ease(prog(t, tc, tc + 1.2))));
    exGlow(0.12 + 0.04 * Math.sin(t * 3));
    const a = lerp(-0.75, -0.25, prog(t, 0, end("hook")));
    move(t, 0, end("hook"), [V(Math.sin(a) * 2.2, 0.75, Math.cos(a) * 2.2), V(0.02, 0.1, 0), 30], [V(Math.sin(a + 0.4) * 1.55, 0.45, Math.cos(a + 0.4) * 1.55), V(0.02, 0.12, 0), 32], 0.5);
    title(t, 0.3, W("hook", "so") - 0.1, "ABOUT 100 EVERY SECOND", "INSIDE<br>AN ENGINE", 150);
    pose(eng, th, t, o); combustion(th, true, 4, 0.8); hudShow("slow", win(t, tc + 0.6, end("hook"), 0.3, 0.2));
    return;
  }
  if (key === "can") { canShot(t); return; }
  if (key === "piston") { pistonShot(t); return; }

  if (["crank", "valves", "cam", "s1", "s2", "s3", "s4", "spark"].includes(key)) {
    single(); cutX(XC[0]);
    const strokes = ["s1", "s2", "s3", "s4", "spark"].includes(key), head = key !== "crank", cams = key === "cam" || strokes;
    partsShow("headcast", head); eng.C[0].valves.forEach((q) => (q.vg.visible = head)); partsShow("plug", head);
    partsShow("cams", cams); eng.parts.towers.forEach((o2, i) => (o2.visible = cams && i % 5 < 2));
    if (key === "crank") { const rv = prog(t, W("crank", "rod") - 0.2, W("crank", "rod") + 0.4), cv = prog(t, W("crank", "bent") - 0.2, W("crank", "bent") + 0.3); eng.C[0].rod.visible = rv > 0; partsShow("crank", cv > 0); partsShow("charge", false); o.fire = false; }
    if (key === "cam") { partsShow("belt", t > W("cam", "belt") - 0.3); }
    pose(eng, th, t, { ...o, valvesShut: key === "crank" });
    combustion(th, o.fire, 1, 1.2);
    portFlow(th, t, key !== "crank");
    if (key === "crank") {
      move(t, at("crank"), end("crank"), [V(XC[0] - 0.75, 0.22, 0.45), V(XC[0] + 0.02, 0.12, 0), 30], [V(XC[0] - 0.85, 0.12, 0.3), V(XC[0] + 0.02, 0.08, 0), 32]);
      callout("piston", t, at("crank") + 0.2, end("crank"), V(XC[0], crownY(mod(cyc(0, th), 360)) - 0.01, 0.02), 820, 560);
      callout("rod", t, W("crank", "rod") + 0.3, end("crank"), V(XC[0], 0.09, 0.0), 820, 820); callout("crank", t, W("crank", "crankshaft") - 0.3, end("crank") + 0.3, V(XC[0], 0, 0), 280, 1040);
    } else if (key === "valves") {
      move(t, at("valves"), end("valves"), [V(XC[0] - 0.85, 0.12, 0.3), V(XC[0] + 0.02, 0.1, 0), 32], [V(XC[0] - 0.55, 0.3, 0.18), V(XC[0] + 0.02, DECK + 0.02, 0), 30]);
      callout("vin", t, W("valves", "one") - 0.2, end("valves"), V(XC[0], DECK + 0.03, -0.03), 250, 420); callout("vex", t, W("valves", "one", 1) - 0.2, end("valves") + 0.3, V(XC[0], DECK + 0.03, 0.03), 830, 420);
    } else if (key === "cam") {
      move(t, at("cam"), end("cam"), [V(XC[0] - 0.55, 0.3, 0.18), V(XC[0] + 0.02, DECK + 0.02, 0), 30], [V(XC[0] - 0.75, 0.42, 0.55), V(XC[0] - 0.02, DECK - 0.02, 0), 34]);
      callout("cam", t, W("cam", "camshaft") - 0.6, end("cam") + 0.2, V(XC[0], DECK + 0.146, -0.054), 280, 330); callout("belt", t, W("cam", "belt"), end("cam") + 0.2, V(XF - 0.03, DECK * 0.6, 0.064), 800, 900);
    } else if (key === "spark") {
      // close on the plug; the coil is shown sectioned above it; the voltage climbs on "tens of thousands"
      SYS.coilD.visible = true; SYS.coilD.position.set(XC[0], DECK + 0.155, 0);
      move(t, at("spark"), end("spark"), [V(XC[0] - 0.26, DECK + 0.03, 0.09), V(XC[0], DECK + 0.02, 0), 26], [V(XC[0] - 0.42, DECK + 0.1, 0.14), V(XC[0], DECK + 0.1, 0), 30]);
      const arc = Math.sin(t * 47) > -0.4; eng.C[0].spark.visible = arc; eng.C[0].spark.scale.setScalar(0.009 + 0.004 * Math.sin(t * 61)); sparkLight.intensity = arc ? 0.5 : 0; sparkLight.position.set(XC[0], DECK + 0.0145, 0.01);
      SYS.secM.emissive.setRGB(0.25, 0.45, 1.0); SYS.secM.emissiveIntensity = prog(t, W("spark", "coil"), W("spark", "coil") + 0.6) * (arc ? 0.6 : 0.25);
      hudShow("volts", win(t, W("spark", "coil") - 0.3, end("spark") + 0.3, 0.3, 0.3)); const v = 12 * Math.pow(40000 / 12, smooth(prog(t, W("spark", "tens") - 0.2, W("spark", "thousands", 0, 1))));
      H.$("vN").textContent = (v < 100 ? v.toFixed(0) : (Math.round(v / 100) * 100).toLocaleString("en-US")) + " V";
      callout("plug", t, at("spark") + 0.3, W("spark", "coil") - 0.2, V(XC[0], DECK + 0.03, 0), 300, 560); callout("coil", t, W("spark", "coil"), end("spark"), V(XC[0], DECK + 0.16, 0.0), 800, 420);
    } else {
      // the four strokes, side on, cylinder 1 alone
      move(t, at("s1"), at("spark"), [V(XC[0] - 0.62, 0.22, 0.22), V(XC[0] + 0.02, 0.15, 0), 30], [V(XC[0] - 0.58, 0.2, -0.16), V(XC[0] + 0.02, 0.15, 0), 30], 0.4);
      strokeHud(th, win(t, at("s1"), at("spark"), 0.3, 0.3));
      if (key === "s3") H.flash(t, W("s3", "spark") + 0.05, 0.25, 8, "#ffd2a0");
    }
    if (["s1", "s2", "s3", "s4", "valves", "cam"].includes(key)) hudShow("slowS", 0.85);
    return;
  }

  if (key === "four") {
    // all four, sectioned along the bores; each lights on its own firing, which lands on "one, three, four, two"
    cutZ(0); partsShow("alt", false); partsShow("serp", false); partsShow("wpump", false);
    pose(eng, th, t, o); combustion(th, true, 4, 1.2);
    move(t, at("four"), end("four"), [V(XC[0] - 0.55, 0.3, 0.6), V(XC[0] + 0.05, 0.15, 0), 32], [V(0.25, 0.32, 1.75), V(0.02, 0.16, 0), 32]);
    badges(th, prog(t, W("four", "four") - 0.4, W("four", "four") + 0.2));
    hudShow("order", win(t, T_ONE - 0.5, end("four") + 0.3, 0.3, 0.3)); const seq = [[T_ONE, 1], [T_THREE, 3], [T_FOUR, 4], [T_TWO, 2]];
    for (const [ts, n] of seq) { const el = H.$("fo" + n); const on = t >= ts - 0.03; const hot = on ? Math.max(0, 1 - (t - ts) / 0.4) : 0; el.style.background = on ? `rgb(255,${140 + 60 * (1 - hot)},60)` : "#1b1f26"; el.style.color = on ? "#1a0d02" : "#7c8794"; el.style.transform = `scale(${1 + hot * 0.15})`; }
    hudShow("slowS", 0.85);
    return;
  }
  if (key === "fly") {
    cutZ(0); partsShow("alt", false); partsShow("serp", false); partsShow("wpump", false);
    pose(eng, th, t, o); combustion(th, true, 4, 1.0);
    move(t, at("fly"), end("fly"), [V(0.25, 0.32, 1.75), V(0.02, 0.16, 0), 32], [V(XB + 0.75, 0.25, 0.75), V(XB - 0.02, 0.05, 0), 30]);
    callout("fly", t, at("fly") + 0.4, end("fly") + 0.2, V(XB + 0.04, 0.1, 0.06), 700, 380);
    hudShow("flyc", win(t, at("fly") + 0.8, end("fly") + 0.3, 0.3, 0.3));
    return;
  }
  if (key === "fuel") {
    // tank (cut open) → pump → steel line → rail → injectors; the computer sets the mix
    sysShow(["tank", "fuelLine", "ecu", "ecuWireM"]); CLIP2.normal.set(0, 0, 1); CLIP2.constant = 0.86;   // keep z ≥ −0.86: opens the tank's near half
    const a = at("fuel"), b = end("fuel"), tI = W("fuel", "injectors") - 0.15, tC = W("fuel", "computer") - 0.25;
    if (t >= tI && t < tC) { // into the port: cylinder 1 cut along its axis, the injector squirting mist at the intake valve
      single(); cutX(XC[0]); for (const k of ["intake", "rail", "injectors"]) partsShow(k, true); partsShow("cams", true);
      move(t, tI, tC, [V(XC[0] - 0.55, DECK + 0.1, -0.22), V(XC[0], DECK + 0.03, -0.08), 30], [V(XC[0] - 0.46, DECK + 0.07, -0.16), V(XC[0], DECK + 0.03, -0.08), 28]);
    } else if (t < tI) move(t, a, tI, [V(0.38, -0.05, -1.6), V(0.1, -0.24, -0.86), 30], [V(0.5, 0.42, -2.0), V(0.08, -0.05, -0.55), 32]);
    else move(t, tC, b + 0.3, [V(-0.75, 0.45, -1.7), V(-0.1, 0.0, -0.45), 32], [V(-0.4, 0.62, -2.1), V(0.0, 0.0, -0.5), 34]);
    pose(eng, th, t, o); combustion(th, true, t >= tI && t < tC ? 1 : 4, 0.6);
    SYS.pumpMotor.rotation.y = t * 40;
    fuelFlow(t, t < tI || t >= tC); injSpray(th, t, 1);
    callout("pump", t, a + 0.3, tI - 0.1, V(0.018, -0.2, -0.86), 760, 760); callout("inj", t, tI + 0.2, tC, V(XC[0], DECK + 0.07, -HW - 0.03), 300, 600); callout("ecu", t, tC + 0.2, b + 0.2, V(-0.36, 0.04, -0.6), 300, 520);
    hudShow("ratio", win(t, W("fuel", "fifteen") - 0.4, b + 0.3, 0.3, 0.3)); hudShow("nts", win(t, a, tI, 0.3, 0.3));
    return;
  }
  if (key === "throttle") {
    sysShow(["pedal", "pedalWireM", "tbWireM", "ecu", "ecuWireM", "fuelLine"]);
    pose(eng, th, t, o); combustion(th, true, 4, 0.6);
    const a = at("throttle"), b = end("throttle"), open = smooth(prog(t, T_PEDAL - 0.1, T_PEDAL + 0.7)), tP = W("throttle", "gas") - 0.3, tS = T_PEDAL - 0.25, tM = W("throttle", "computer") - 0.3;
    SYS.pedalArm.rotation.x = 0.28 * open; eng.tb.userData.flap.rotation.z = -open * 1.2 + 0.08;
    if (t < tP) move(t, a, tP, [V(0.95, 0.4, -1.95), V(0.15, 0.0, -0.6), 32], [V(0.85, 0.28, -1.7), V(0.3, -0.06, -0.7), 30]);
    else if (t < tS) move(t, tP, tS, [V(0.72, 0.05, -1.45), V(0.42, -0.1, -0.78), 30], [V(0.66, 0.03, -1.35), V(0.42, -0.1, -0.78), 28]);
    else if (t < tM) move(t, tS, tM, [V(0.74, 0.17, -0.199), V(0.27, 0.13, -0.199), 26], [V(0.66, 0.165, -0.199), V(0.27, 0.13, -0.199), 26]);
    else move(t, tM, b + 0.3, [V(-0.6, 0.5, -1.9), V(0.0, 0.0, -0.5), 32], [V(-0.25, 0.58, -2.05), V(0.02, 0.0, -0.5), 34]);
    airFlow(t, open); injSpray(th, t, 0.5 + open);
    callout("pedal", t, tP + 0.2, tS, V(0.42, -0.13, -0.84), 300, 760); callout("flap", t, tS + 0.4, tM, V(XB + 0.075, DECK - 0.07, -HW - 0.11), 300, 520);
    hudShow("thr", win(t, W("throttle", "swings") - 0.2, b + 0.3, 0.3, 0.3)); H.$("bA").style.width = `${20 + 70 * open}%`; H.$("bF").style.width = `${20 + 70 * smooth(prog(t, W("throttle", "adds") - 0.3, W("throttle", "match")))}%`; H.$("bR").style.width = `${20 + 50 * smooth(prog(t, W("throttle", "adds"), b))}%`;
    hudShow("nts", win(t, a, tP, 0.3, 0.3));
    return;
  }
  if (key === "heat") {
    const a = at("heat"), b = end("heat"), tC = W("heat", "coolant");
    if (t < tC) { // a blast, close, with the temperatures
      single(); cutX(XC[0]); partsShow("cams", true); pose(eng, th, t, o); combustion(th, true, 1, 1.5); portFlow(th, t, true);
      move(t, a, tC, [V(XC[0] - 0.42, DECK + 0.02, 0.2), V(XC[0], DECK - 0.02, 0), 28], [V(XC[0] - 0.5, DECK - 0.03, 0.26), V(XC[0], DECK - 0.04, 0), 30]);
      hudShow("temp", win(t, a + 0.2, tC + 0.2, 0.3, 0.3)); H.$("tN").textContent = `${(Math.round(2000 * smooth(prog(t, W("heat", "two") - 0.3, W("heat", "degrees", 0, 1))) / 10) * 10).toLocaleString("en-US")} °C`;
      return; }
    // coolant: round the cylinders (jacket, sectioned) → upper hose → radiator → fan → lower hose → pump
    cutZ(0); partsShow("alt", false); partsShow("serp", false); sysShow(["radiator", "hoses", "thermo"]);
    pose(eng, th, t, o); combustion(th, true, 4, 0.6); SYS.blades.rotation.x = t * 14;
    move(t, tC, b, [V(0.3, 0.35, 1.5), V(-0.02, 0.15, 0), 32], [V(-0.35, 0.55, 1.75), V(-0.35, 0.12, 0), 34]);
    coolFlow(t, prog(t, tC, tC + 0.8));
    callout("cool", t, tC + 0.2, W("heat", "radiator") - 0.1, V(XC[1], DECK - 0.07, -0.056), 800, 520); callout("rad", t, W("heat", "radiator") - 0.1, b + 0.2, V(-0.64, 0.25, 0.1), 260, 420); callout("fan", t, W("heat", "fan") - 0.1, b + 0.2, V(-0.6, 0.13, 0.12), 300, 900);
    return;
  }
  if (key === "oil") {
    cutZ(0); partsShow("alt", false); partsShow("serp", false); sysShow(["oilPump", "galleryM", "pickupM"]);
    pose(eng, th, t, o); combustion(th, true, 4, 0.6);
    SYS.oilGears[0].userData.h.rotation.x = -th * D2R; SYS.oilGears[1].userData.h.rotation.x = th * D2R + 0.17;
    const a = at("oil"), b = end("oil"), tf = W("oil", "film");
    if (t < tf - 0.6) move(t, a, tf - 0.6, [V(0.25, 0.3, 1.6), V(0.0, 0.1, 0), 32], [V(XC[0] - 0.25, -0.02, 0.75), V(XC[0] - 0.04, -0.05, 0), 30]);
    else move(t, tf - 0.6, b, [V(XC[0] - 0.25, -0.02, 0.75), V(XC[0] - 0.04, -0.05, 0), 30], [V(XC[1] - 0.05, 0.02, 0.42), V(XC[1] - 0.048, 0.0, 0), 26]);
    oilFlow(t, prog(t, W("oil", "pump") - 0.3, W("oil", "pump") + 0.6));
    callout("opump", t, W("oil", "pump") - 0.2, tf - 0.4, V(XF + 0.03, -0.1, 0.02), 760, 900); callout("gal", t, W("oil", "joint") - 0.4, tf - 0.4, V(XC[1], -0.03, -0.068), 300, 520);
    hudShow("film", win(t, tf - 0.2, b + 0.3, 0.35, 0.3));
    return;
  }
  if (key === "exhaust") {
    sysShow(["exPipe1", "cat", "exPipe2", "muffler", "tail"]); CLIP2.normal.set(0, 0, -1); CLIP2.constant = 0.26;   // the cat and muffler cut along their axis
    pose(eng, th, t, o); combustion(th, true, 4, 0.6); exGlow(0.5);
    const a = at("exhaust"), b = end("exhaust"), tc = W("exhaust", "catalytic"), tm = W("exhaust", "muffler");
    if (t < tc - 0.3) move(t, a, tc - 0.3, [V(0.35, 0.3, 1.45), V(0.3, -0.05, 0.15), 32], [V(0.72, 0.18, 1.4), V(0.58, -0.16, 0.2), 32]);
    else if (t < tm - 0.2) move(t, tc - 0.3, tm - 0.2, [V(0.9, 0.2, 1.45), V(0.82, -0.22, 0.26), 30], [V(0.86, 0.14, 1.32), V(0.82, -0.22, 0.26), 30]);
    else move(t, tm - 0.2, b + 0.3, [V(1.42, 0.25, 1.6), V(1.45, -0.22, 0.26), 30], [V(1.52, 0.18, 1.48), V(1.45, -0.22, 0.26), 30]);
    exFlow(t);
    callout("cat", t, tc - 0.1, tm - 0.1, V(0.82, -0.19, 0.26), 540, 420); callout("muff", t, tm, b + 0.2, V(1.45, -0.19, 0.26), 540, 420);
    hudShow("gas", win(t, tc + 0.4, tm - 0.1, 0.3, 0.3)); hudShow("nts", win(t, tm, b, 0.3, 0.3));
    return;
  }
  if (key === "start") {
    sysShow(["battery", "cableStartM", "cableAltM"]); cutZ(0.0); partsShow("exman", false);
    const a = at("start"), b = end("start"), tA = W("start", "belt") - 0.4;
    const pin = eng.st.userData.pinion; pin.rotation.x = (t < T_RUNS + 0.2 ? th * 118 / 10 : 0) * D2R;
    pin.position.x = lerp(0.006, -0.012, smooth(prog(t, T_START - 0.3, T_START))) + (t > T_RUNS + 0.2 ? lerp(0, 0.018, smooth(prog(t, T_RUNS + 0.2, T_RUNS + 0.5))) : 0);
    pose(eng, th, t, o); combustion(th, o.fire, 4, 0.8);
    if (t < tA) move(t, a, tA, [V(0.9, 0.25, -0.9), V(XB, -0.05, -0.08), 30], [V(XB + 0.45, -0.02, -0.45), V(XB + 0.02, -0.08, -0.1), 28]);
    else move(t, tA, b + 0.3, [V(-0.9, 0.75, 1.6), V(-0.3, 0.05, 0.25), 32], [V(-1.1, 0.6, 1.5), V(-0.3, 0.05, 0.25), 32]);
    callout("starter", t, T_START - 0.3, tA - 0.1, V(XB + 0.06, -0.108, -0.105), 300, 760); callout("alt", t, tA + 0.2, b + 0.2, V(XF + 0.02, 0.17, 0.17), 780, 520); callout("batt", t, tA + 0.6, b + 0.2, V(-0.5, 0.08, 0.48), 300, 900);
    hudShow("batt", win(t, tA + 0.3, b + 0.3, 0.3, 0.3)); const lv = 60 - 8 * smooth(prog(t, T_START, T_RUNS)) + 30 * smooth(prog(t, tA + 0.6, b)); H.$("bL").style.width = lv + "%"; H.$("bT").textContent = Math.round(lv) + "%";
    battFlow(t, t < tA ? 0 : 1);
    return;
  }
  if (key === "count") {
    cutZ(0); partsShow("alt", false); partsShow("serp", false); partsShow("wpump", false);
    pose(eng, th, t, o); combustion(th, true, 4, 1.0); exGlow(0.6);
    move(t, at("count"), end("count"), [V(-0.25, 0.5, 1.6), V(0.0, 0.15, 0), 30], [V(0.35, 0.25, 1.45), V(0.02, 0.14, 0), 32]);
    badges(th, 1);
    const rpm = 3000 * smooth(clamp((t - at("count")) / 1.6)); hudShow("cnt", win(t, at("count") + 0.1, end("count") + 0.2, 0.3, 0.3));
    H.$("cR").textContent = `${(Math.round(rpm / 10) * 10).toLocaleString("en-US")} RPM`; H.$("cP").textContent = `${Math.round(rpm / 120)} /s`; H.$("cA").textContent = `${Math.round(rpm / 30)} /s`;
    hudShow("slow", 0.9);
    return;
  }
  // waste + end card
  noCut(); pose(eng, th, t, o); combustion(th, true, 4, 0.5); exGlow(0.9 + 0.1 * Math.sin(t * 5));
  sysShow(["radiator", "hoses", "thermo", "exPipe1", "cat", "exPipe2", "muffler", "tail"]); SYS.blades.rotation.x = t * 14;
  const a = at("waste"), b = end("waste");
  move(t, a, b + 1, [V(1.4, 0.8, 1.9), V(0.25, 0.0, 0.1), 32], [V(0.9, 1.1, 2.3), V(0.3, -0.05, 0.1), 34]);
  hudShow("energy", win(t, a + 0.3, b + 0.6, 0.3, 0.3)); const k = smooth(prog(t, W("waste", "heat") - 0.5, W("waste", "third"))); H.$("eM").style.width = `${28 * k}%`; H.$("eH").style.width = `${72 * k}%`;
};
H.frame("", async (t) => { await shot(t); if (window.DBG) for (const c of window.DBG) (0, eval)(c); });
await H.ready();
