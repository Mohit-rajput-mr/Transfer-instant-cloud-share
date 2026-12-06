// NAPIER DELTIC — one engine, start to full power, with a slow-motion look inside one cylinder (owner 2026-12-06, reference
// study: ../REFERENCE_STUDY.md). Captions only (no voice), the Class 55 photo below as in every engine film.
// Picture and sound share one clock (deltic_sound.py → sync.json): φ(t) is the featured cylinder's phase; the whole engine is
// driven by θ = φ + its firing angle, so every part (36 pistons, 3 cranks, gears, blower) stays exactly in phase.
// The slow-motion effects (ports, air, heat, spray, the bang) are driven by the same φ the sound used to place its effects.
import { THREE, H } from "./kit/hd.js";
import { buildDeltic, FIRE, DIRS, G, phase, portOpen } from "./deltic.js";
const { V, clamp, ease, smooth, out, back, lerp, win, prog, look, hudEl, hudShow } = H;
const scene = H.scene;
window.FADEIN = 0; window.NOSUB = true;
const T = await (await fetch("timeline.json")).json();
const SY = await (await fetch("sync.json")).json();
const CRED = await (await fetch("cars/credits.json")).json();
const atR = (arr, u, hz) => { const q = clamp(u * hz, 0, arr.length - 1), i0 = Math.floor(q), i1 = Math.min(arr.length - 1, i0 + 1); return arr[i0] + (arr[i1] - arr[i0]) * (q - i0); };
const phiAt = (t) => atR(SY.phi, t, SY.FS), rpmAt = (t) => atR(SY.rpm, t, 50);
const FB = 0, FK = 5;                       // featured cylinder: top bank, the station at the blower end (nearest the camera)
const thAt = (t) => phiAt(t) + FIRE[FB][FK];
const S0 = T.slow[0], S1 = T.slow[1], EV = SY.ev, TH0 = thAt(0);

// ---------------------------------------------------------------- set: deep navy, no floor (the engine floats, as in the reference)
H.floor.visible = false;
H.backdrop.material.uniforms.top.value.set(0x13233f); H.backdrop.material.uniforms.bot.value.set(0x03060d); H.backdrop.material.uniforms.hl.value.set(0x1b3358);
H.key.color.set(0xfff4e8); H.key.intensity = 2.6; H.key.position.set(-2, 6, 4); H.key.target.position.set(0, 0, 0); H.key.castShadow = false;
H.rimA.color.set(0x5b9bff); H.rimA.intensity = 1.6; H.rimA.position.set(3, 2, -4); H.rimB.color.set(0xffa860); H.rimB.intensity = 1.0; H.rimB.position.set(-4, -1, -3);
H.hemi.intensity = 0.45; H.envK.value = 0.55; H.bloom.strength = 0.22; H.bloom.threshold = 0.9;
const fill = new THREE.PointLight(0xffffff, 0, 3, 2); scene.add(fill);
const bangL = new THREE.PointLight(0xffa850, 0, 1.6, 2); scene.add(bangL);      // each bang lights its own cylinder            // the bang lights the cylinder from inside
const E = buildDeltic(); scene.add(E); const PT = E.userData.parts, CYL = PT.cyl, ST = E.userData.ST;
const feat = CYL.find((c) => c.b === FB && c.k === FK);
const wpos = (o) => o.getWorldPosition(V(0, 0, 0));
const featC = () => wpos(feat.g);

// ---------------------------------------------------------------- particles (soft sprites, size in metres)
const spriteTex = H.canvasTex(128, 128, (g, w, h) => { const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, "rgba(255,255,255,1)"); r.addColorStop(0.35, "rgba(255,255,255,.55)"); r.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = r; g.fillRect(0, 0, w, h); });
const smokeTex = H.canvasTex(256, 256, (g, w, h) => { for (let i = 0; i < 40; i++) { const x = 128 + (Math.random() - 0.5) * 120, y = 128 + (Math.random() - 0.5) * 120, rr = 30 + Math.random() * 60; const r = g.createRadialGradient(x, y, 0, x, y, rr); r.addColorStop(0, "rgba(255,255,255,.18)"); r.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = r; g.fillRect(0, 0, w, h); } });
function pts(n, tex, add = true) {
  const g = new THREE.BufferGeometry(); for (const [k, d] of [["position", 3], ["col", 3], ["a", 1], ["sz", 1]]) g.setAttribute(k, new THREE.Float32BufferAttribute(new Float32Array(n * d), d));
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending, uniforms: { map: { value: tex }, px: { value: 1000 } },
    vertexShader: `attribute vec3 col; attribute float a, sz; uniform float px; varying vec3 vC; varying float vA; void main(){ vC = col; vA = a; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = sz * px * projectionMatrix[1][1] * 0.5 / max(0.05, -mv.z); }`,
    fragmentShader: `uniform sampler2D map; varying vec3 vC; varying float vA; void main(){ vec4 t = texture2D(map, gl_PointCoord); gl_FragColor = vec4(vC, t.a * vA); }` });
  const p = new THREE.Points(g, m); p.frustumCulled = false; p.renderOrder = 8; scene.add(p);
  p.set = (i, pos, c, a, s) => { const A = g.attributes; A.position.setXYZ(i, pos.x, pos.y, pos.z); A.col.setXYZ(i, c.r, c.g, c.b); A.a.setX(i, a); A.sz.setX(i, s); };
  p.clear = () => { g.attributes.a.array.fill(0); };
  p.commit = () => { for (const k of ["position", "col", "a", "sz"]) g.attributes[k].needsUpdate = true; m.uniforms.px.value = H.r.domElement.height; };
  return p; }
const AIR = pts(520, spriteTex), EXH = pts(360, spriteTex), SPRAY = pts(240, spriteTex), SMOKE = pts(220, smokeTex, false), SPARK = pts(160, spriteTex);
const hsh = (i, s = 0) => { const x = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return x - Math.floor(x); };
const cAir = new THREE.Color(0x6fc3ff), cHot = new THREE.Color(0xff8a2a), cFlame = new THREE.Color(0xfff0c0), cSmoke = new THREE.Color(0x2b2a29), cGrey = new THREE.Color(0x8b8580);
// shockwave ring inside the featured cylinder at the bang
const shock = new THREE.Mesh(new THREE.TorusGeometry(1, 0.06, 8, 64), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffe2a8).multiplyScalar(2), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })); feat.g.add(shock);
const core = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xfff2d0).multiplyScalar(3), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })); feat.g.add(core);
// crank direction arrows (end view): an arc + a head round each crank, amber = same way, cyan = the bottom one, backwards
const ARW = [0, 1, 2].map((c) => { const g = new THREE.Group(); const col = c === 2 ? 0x46d4ff : 0xffb347; const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(col).multiplyScalar(1.6), transparent: true, opacity: 0, depthWrite: false, toneMapped: false });
  const arc = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.014, 8, 48, Math.PI * 1.35), mat); g.add(arc); const head = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.09, 16), mat); head.position.set(0.2 * Math.cos(Math.PI * 1.35), 0.2 * Math.sin(Math.PI * 1.35), 0); head.rotation.z = Math.PI * 1.35; g.add(head);
  g.rotation.y = -Math.PI / 2; g.scale.x = DIRS[c] > 0 ? 1 : -1; g.position.set(ST[5] + 0.3, E.userData.P[c][1], E.userData.P[c][0]); E.add(g); g.userData.mat = mat; return g; });

// ---------------------------------------------------------------- HUD
const C = { ink: "#f2f4f8", dim: "#93a0b8", amber: "#ffb347", red: "#ff5a3a", blue: "#5bb8ff" };
hudEl("tag", `<div style="font:700 26px M;letter-spacing:.2em;color:${C.dim}"><span style="display:inline-block;width:6px;height:26px;background:${C.amber};vertical-align:-4px;margin-right:14px"></span>ENGINE LAB <span style="color:${C.ink}">· NAPIER DELTIC</span> <span id="sect" style="color:${C.amber}"></span></div>`, { left: "60px", top: "78px" });
hudEl("cap", `<div style="width:${H.W - 120}px"><div id="c1" style="font:900 66px/1.06 D;color:${C.ink};text-shadow:0 6px 28px rgba(0,0,0,.7)"></div><div id="c2" style="font:900 66px/1.06 D;color:${C.amber};text-shadow:0 6px 28px rgba(0,0,0,.7);margin-top:4px"></div></div>`, { left: "60px", top: "138px" });
hudEl("stats", `<div style="width:${H.W - 120}px;padding:22px 28px;border-radius:20px;background:rgba(6,12,24,.62);border:1.5px solid rgba(150,180,230,.22);box-sizing:border-box">
  <div style="display:flex;justify-content:space-between;align-items:flex-end">
   <div><div style="font:700 20px M;letter-spacing:.2em;color:${C.dim}">SHAFT SPEED</div><div style="font:800 56px M;color:${C.ink};margin-top:6px"><span id="rpm">0</span><span style="font:700 26px M;color:${C.dim}"> RPM</span></div></div>
   <div style="text-align:right"><div style="font:700 20px M;letter-spacing:.2em;color:${C.dim}">BANGS / SECOND</div><div style="font:800 56px M;color:${C.amber};margin-top:6px" id="fps_">0</div></div></div>
  <div style="height:8px;border-radius:4px;background:#1c2638;margin-top:16px;overflow:hidden"><div id="bar" style="height:100%;width:0;background:linear-gradient(90deg,${C.blue},${C.amber},${C.red});box-shadow:0 0 16px ${C.amber}"></div></div>
  <div style="display:flex;justify-content:space-between;margin-top:14px;font:600 19px M;letter-spacing:.12em;color:${C.dim}"><span id="slow"></span><span id="dotsL">FIRING</span></div>
  <div id="dots" style="display:grid;grid-template-columns:repeat(18,1fr);gap:7px;margin-top:10px">${Array.from({ length: 18 }, () => '<i style="height:14px;border-radius:7px;background:#243048"></i>').join("")}</div></div>`, { left: "60px", top: "1218px" });
hudEl("temp", `<div style="text-align:right;padding:16px 22px;border-radius:16px;background:rgba(6,12,24,.62);border:1.5px solid rgba(150,180,230,.22)"><div style="font:700 19px M;letter-spacing:.2em;color:${C.dim}">GAS IN THE CYLINDER</div><div id="tmp" style="font:800 52px M;margin-top:6px"></div><div id="tmpL" style="font:600 19px M;letter-spacing:.12em;color:${C.dim};margin-top:4px"></div></div>`, { left: `${H.W - 430}px`, top: "1010px" });
hudEl("car", `<div style="display:flex;gap:24px;align-items:flex-end"><div style="width:400px;height:250px;border-radius:18px;overflow:hidden;border:2px solid rgba(200,215,240,.35);box-shadow:0 10px 40px rgba(0,0,0,.6);background:#000"><img id="carimg" src="${CRED.deltic.file}" style="width:100%;height:100%;object-fit:cover"/></div>
  <div style="padding-bottom:4px"><div style="font:600 20px M;letter-spacing:.2em;color:${C.dim}">FOUND IN</div><div style="font:800 34px M;color:${C.ink};margin-top:8px;max-width:520px">${CRED.deltic.car}</div>
  <div id="carx" style="font:700 24px M;color:${C.amber};margin-top:10px;max-width:520px"></div><div style="font:500 15px M;color:${C.dim};margin-top:10px;max-width:520px;opacity:.8">${CRED.deltic.credit}</div></div></div>`, { left: "60px", top: "1500px" });
hudEl("foot", `<div style="width:${H.W - 120}px;display:flex;justify-content:space-between;font:700 24px M;letter-spacing:.1em"><span style="color:${C.ink}">@orbitransfer</span><span style="color:${C.dim}">NOT AFFILIATED WITH ANY MAKER</span></div>`, { left: "60px", top: "1800px" });
await new Promise((r) => { const im = H.$("carimg"); if (im.complete) r(); else im.onload = im.onerror = r; });

// captions: [from, to, white, amber, section] — v3 (owner): one cylinder, then add them one by one, then speed it up
const ADDS = T.adds.map(([b, k, a]) => ({ b, k, a })), A0 = ADDS[0].a, NADD = ADDS.length;
const CAP = [
  [0.25, T.iso, "The Napier Deltic.", "18 cylinders. 36 pistons.", ""],
  [T.iso, S0 - 0.2, "Start with ONE cylinder.", "Two pistons. One bang.", "· ONE CYLINDER"],
  [S0 - 0.2, EV.io, "Slow motion:", "the exhaust ports open first.", "· SLOW MOTION"],
  [EV.io, EV.ic, "Then the inlet ports.", "Fresh air blows the burnt gas out.", "· SLOW MOTION"],
  [EV.ic, EV.inj - 0.1, "Ports shut.", "Both pistons squeeze the air.", "· SLOW MOTION"],
  [EV.inj - 0.1, EV.bang, "Hot enough to light diesel.", "Fuel sprays in…", "· SLOW MOTION"],
  [EV.bang, EV.bang + 2.0, "BANG.", "Both pistons are pushed apart.", "· SLOW MOTION"],
  [EV.bang + 2.0, S1 + 0.2, "No spark plug.", "No valves. No cylinder head.", "· SLOW MOTION"],
  [S1 + 0.2, A0, "That's one cylinder.", "Now add the next one…", "· ONE CYLINDER"],
  [A0, ADDS[1].a, "Cylinder 2.", "Listen: two bangs now.", "· CYLINDER 2"],
  [ADDS[1].a, T.lower, "Cylinder 3.", "Three crankshafts, a triangle.", "· CYLINDER 3"],
  [T.lower, T.track, "The bottom shaft", "turns the other way.", "· END VIEW"],
  [T.track, ADDS[NADD - 1].a + 0.9, "@ADD", "Its own bang.", "· ADDING"],
  [ADDS[NADD - 1].a + 0.9, T.power[0], "18 cylinders.", "36 pistons.", "· ALL 18"],
  [T.power[0], T.power[0] + 4.0, "Now speed it up.", "A bang every 20° of the crank.", "· RUN-UP"],
  [T.power[0] + 4.0, T.pay, "Faster…", "every bang is still there.", "· RUN-UP"],
  [T.pay, T.pay + 5, "Full power: 1,500 rpm.", "1,650 horsepower.", "· FULL POWER"],
  [T.pay + 5, T.pay + 10, "450 bangs every second.", "That's the Deltic sound.", "· FULL POWER"],
  [T.pay + 10, T.pay + 15.5, "Every bang, one cylinder.", "18 of them, one shaft-turn.", "· FULL POWER"],
  [T.pay + 15.5, T.end, "Two of these engines", "in every Class 55 locomotive.", "· FULL POWER"],
];
function captions(t) {
  hudShow("tag", clamp(t / 0.4)); let c = null; for (const q of CAP) if (t >= q[0] && t < q[1]) c = q;
  if (!c) { H.$("sect").textContent = ""; return; }
  const k = win(t, c[0], c[1], 0.18, 0.15); hudShow("cap", k, { transform: `translateY(${(1 - out(clamp((t - c[0]) / 0.3))) * -14}px)` });
  let nAdd = 1; for (const q of ADDS) if (t >= q.a) nAdd++;
  H.$("c1").textContent = c[2] === "@ADD" ? `Cylinder ${nAdd}.` : c[2]; H.$("c2").textContent = c[3]; H.$("sect").textContent = c[4];
  const big = c[2] === "BANG."; H.$("c1").style.fontSize = big ? `${lerp(150, 110, out(clamp((t - c[0]) / 0.5)))}px` : "66px"; H.$("c1").style.color = big ? C.amber : C.ink; }
const SHOWK = (r) => 1 + 1.5 * clamp((r - 60) / 540);          // owner v7: shown rpm 60 → 60, 600 → 1,500 (sound slowed ×2.5 at the top)
function stats(t, th, thp, showFire = true) {
  const rpm = rpmAt(t) * SHOWK(rpmAt(t)); hudShow("stats", clamp((t - 0.3) / 0.4));
  H.$("rpm").textContent = Math.round(rpm / 5) * 5; let nv = 0; for (const cy of CYL) nv += heard(cy.b, cy.k, t) ? 1 : 0; H.$("fps_").textContent = (rpm * nv / 60) < 10 ? (rpm * nv / 60).toFixed(1) : Math.round(rpm * nv / 60); H.$("bar").style.width = `${clamp(rpm / 1500) * 100}%`;
  const wReal = rpm * 6, wPic = Math.abs(th - thp) * H.fps; const f = wReal / Math.max(1e-3, wPic);
  const sm_ = t >= S0 - 0.3 && t < S1 + 0.3; if (sm_) { H.$("rpm").textContent = "—"; H.$("fps_").textContent = "—"; }
  H.$("slow").textContent = sm_ ? "SLOW MOTION · ONE CYLINDER, ONE BANG" : rpm < 2 ? "ENGINE STOPPED" : rpm > 400 ? "SOUND SLOWED · HEAR EVERY BANG" : "EVERY BANG YOU SEE, YOU HEAR";
  H.$("dotsL").textContent = `CYLINDERS ${nv}/18`; void f;
  const el = H.$("dots").children; let j = 0;
  for (let b = 0; b < 3; b++) for (let k = 0; k < 6; k++, j++) { const ph = ((th - FIRE[b][k]) % 360 + 360) % 360, lit = showFire && heard(b, k, t) && ph < 40 ? 1 - ph / 40 : 0;
    el[j].style.background = lit ? C.amber : "#243048"; el[j].style.opacity = lit ? 0.4 + 0.6 * lit : 1; el[j].style.boxShadow = lit ? `0 0 12px ${C.amber}` : "none"; } }

// ---------------------------------------------------------------- visibility helpers (staggered pop in / out)
function popK(t, a, b, lag) { const k = clamp((t - a - lag) / 0.45); return k <= 0 ? 0 : back(k); }
const VIS = {}; for (const [b, k, iv] of SY.vis) VIS[b * 6 + k] = iv;
function visK(cy, t) { let s = 0; for (const [a, b] of VIS[cy.b * 6 + cy.k]) { const i = a < 0 ? 1 : popK(t, a, 0, 0), o = t < b ? 1 : 1 - popK(t, b, 0, 0); s = Math.max(s, i * o); } return s; }
const heard = (b, k, t) => VIS[b * 6 + k].some(([a, e]) => t >= a + 0.12 && t < e + 0.12);
function setCyl(cy, s) { const on = s > 0.002; for (const o of [cy.g, cy.pe.pg, cy.pe.rod, cy.pi.pg, cy.pi.rod]) { o.visible = on; if (on) o.scale.setScalar(Math.max(0.002, s)); } }
function setThrow(c, k, s) { const o = PT.crank[c].st[k]; o.visible = s > 0.002; o.scale.setScalar(Math.max(0.002, s)); }
const extras = (s) => { for (const o of PT.extras) { o.visible = s > 0.002; o.scale.setScalar(1); } for (const m of [PT.extras]) void m; };
const gears = (s) => { for (const g of PT.gears) g.h.visible = s > 0.5; };
const lagOf = (cy) => (cy.k * 3 + cy.b) * 0.055;

// ---------------------------------------------------------------- the featured cylinder in slow motion
const _v = V(0, 0, 0), _q = new THREE.Quaternion();
function local(cy, x, y, z) { return _v.set(x, y, z).applyMatrix4(cy.g.matrixWorld).clone(); }
function gasTemp(t, ph) {   // °C, from the real cycle: blown air ~50 °C, adiabatic compression (γ 1.36) to ≈600 °C, flame ≈2,000 °C, exhaust ≈500 °C
  const st = feat.state, V0 = 0.33, Vn = Math.max(0.02, st.e + st.i); const p = ((ph % 360) + 360) % 360;
  if (p > 248) return Math.min(640, (50 + 273) * Math.pow(V0 / Vn, 0.36) - 273);
  if (p < 112) return lerp(600, 2000, clamp(p / 4)) * (p < 4 ? 1 : 1) - (p >= 4 ? (2000 - 500) * (1 - Math.exp(-(p - 4) / 30)) : 0);
  return lerp(500, 50, clamp((p - 112) / 120)); }
function slowFX(t, th, k) {
  const cy = feat, st = cy.state, ph = phase(cy.b, cy.k, th), p = ((ph % 360) + 360) % 360, gm = cy.gasMat.uniforms;
  // gas colour: burnt gas (orange) is pushed out toward the exhaust end as blue air fills from the inlet end (uniflow)
  const scav = clamp((p - 132) / (228 - 132)), heat = clamp((gasTemp(t, ph) - 50) / 600);
  const burn = p < 60 ? Math.exp(-p / 14) : 0, burnt = p < 132 || p > 359.5;
  gm.cA.value.copy(cAir).lerp(cHot, heat * 0.85); gm.cB.value.copy(burnt ? cHot : cAir.clone().lerp(cHot, heat));
  gm.mixK.value = burnt ? 1 : clamp(1 - scav * 1.6); gm.amt.value = k * (0.55 + 0.7 * burn + 0.25 * heat); gm.burn.value = burn; gm.swirl.value = 1; gm.t.value = t * 0.7 + p * 0.02;
  // inlet air: streaks spiral in through the angled inlet ports, then swirl along the liner toward the exhaust end
  AIR.clear(); const io = st.io, eo = st.eo, R = G.R;
  if (k > 0) for (let i = 0; i < 520; i++) { const life = 1.6, age = ((t * 0.9 + hsh(i) * life) % life) / life, a0 = hsh(i, 1) * Math.PI * 2;
    const yIn = -(G.portA + 0.02), yOut = st.e - 0.01, rad = age < 0.25 ? lerp(R * 1.9, R * 0.75, age / 0.25) : R * (0.75 - 0.35 * hsh(i, 2));
    const y = age < 0.25 ? yIn + (hsh(i, 3) - 0.5) * 0.03 : lerp(yIn, Math.max(yIn + 0.05, yOut), (age - 0.25) / 0.75), ang = a0 + age * 7.5;
    const vis = io * k * Math.sin(Math.PI * age) * (y < st.e - 0.004 ? 1 : 0); if (vis <= 0.01) continue;
    AIR.set(i, local(cy, Math.cos(ang) * rad, y, Math.sin(ang) * rad), cAir, vis * 0.55, 0.012 + 0.008 * hsh(i, 4)); }
  AIR.commit();
  // exhaust: hot gas bursts out radially through the exhaust ports when they uncover (blow-down), then trickles out
  EXH.clear(); const blow = clamp(1 - (t - EV.eo) / 2.2) * (t > EV.eo ? 1 : 0);
  if (k > 0) for (let i = 0; i < 360; i++) { const life = 1.2, age = ((t * 0.8 + hsh(i, 5) * life) % life) / life, a0 = hsh(i, 6) * Math.PI * 2, y = G.portA + (G.bdc - G.portA) * hsh(i, 7) + 0.01;
    const rad = lerp(R * 0.6, R * 3.2, age), ang = a0 + age * 0.6; const vis = eo * k * (0.35 + 0.65 * blow) * (1 - age); if (vis <= 0.01) continue;
    EXH.set(i, local(cy, Math.cos(ang) * rad, y + age * 0.04, Math.sin(ang) * rad), cHot.clone().lerp(cGrey, age * 0.8), vis * 0.5, 0.02 + 0.03 * age); }
  EXH.commit();
  // injection: two fine fuel jets from the injectors toward the middle, 20° before the bang
  SPRAY.clear(); const inj = p > 343 && p < 359.8 ? 1 : 0;
  if (k > 0 && inj) for (let i = 0; i < 240; i++) { const s = i < 120 ? 1 : -1, dir = cy.injs[i < 120 ? 0 : 1].dir; const age = ((t * 2.2 + hsh(i, 8)) % 1), rr = lerp(R * 1.0, R * 0.05, age), spread = (hsh(i, 9) - 0.5) * 0.5 * age;
    const pos = dir.clone().multiplyScalar(rr); const tang = V(-dir.z, 0, dir.x); pos.addScaledVector(tang, spread * R); pos.y += (hsh(i, 10) - 0.5) * 0.012 * age;
    SPRAY.set(i, local(cy, pos.x, pos.y, pos.z), new THREE.Color(0xfff4d8), k * (1 - age) * 0.8, 0.006 + 0.006 * age); void s; }
  SPRAY.commit();
  // the bang: a white core, a shock ring racing out along the gap, sparks, and the cylinder lights up
  const bt = t - EV.bang; const fl = bt >= 0 ? Math.exp(-bt / 0.35) : 0;
  core.material.opacity = 0.8 * k * fl; core.scale.setScalar(0.008 + 0.02 * clamp(bt / 0.15) + 0.012 * fl); core.position.y = (st.e - st.i) / 2;
  shock.material.opacity = bt >= 0 && bt < 0.9 ? k * (1 - bt / 0.9) : 0; shock.scale.setScalar(lerp(0.01, R * 0.98, out(clamp(bt / 0.25)))); shock.position.y = (st.e - st.i) / 2; shock.rotation.x = Math.PI / 2;
  SPARK.clear(); if (bt > 0 && bt < 1.4) for (let i = 0; i < 160; i++) { const a = hsh(i, 11) * Math.PI * 2, sp = 0.5 + hsh(i, 12), d = R * 0.95 * clamp(bt * sp * 3), y = (st.e - st.i) / 2 + (hsh(i, 13) - 0.5) * (st.e + st.i);
    SPARK.set(i, local(cy, Math.cos(a) * d, y, Math.sin(a) * d), cFlame.clone().lerp(cHot, clamp(bt * 1.5)), k * clamp(1 - bt / 1.4) * 0.9, 0.006); }
  SPARK.commit();
  fill.position.copy(local(cy, 0, (st.e - st.i) / 2, 0)); fill.color.set(0xffb060); fill.intensity = k * (fl * 2.0 + heat * 0.4 + burn * 0.8);
  return fl; }

// ---------------------------------------------------------------- the film
const CAM_A = { p: V(4.6, 2.75, 3.1), t: V(-0.05, -0.05, 0) };           // reference: 3/4 from above, fairly along the crank axis
const cylPos = (b, k) => wpos(CYL.find((c) => c.b === b && c.k === k).g);
const CEN = V(0, 0, 0);
const addAt = {}; for (const q of ADDS) addAt[q.b * 6 + q.k] = q.a;
// the camera follows each new cylinder (from T.track): target eases to the newest one in 0.5 s; a pure function of t (shards)
function trackTarget(t) { let tg = cylPos(ADDS[1].b, ADDS[1].k);
  for (let i = 2; i < NADD; i++) { const q = ADDS[i]; if (t < q.a) break; tg = tg.clone().lerp(cylPos(q.b, q.k), ease(clamp((t - q.a) / 0.5))); } return tg; }
H.frame("", async (t) => {
  const th = thAt(t), thp = thAt(t - 1 / H.fps);
  E.update(th); E.updateMatrixWorld(true);
  const iso = T.iso, full = A0 + 2.6;            // full: every crank throw and the gears back (the triangle is complete)
  // ---- who is on screen: the same list the sound used — you hear exactly the cylinders you see
  const vk = {}; for (const cy of CYL) { const v = clamp(visK(cy, t), 0, 1.2); vk[cy.b * 6 + cy.k] = v; setCyl(cy, v); }
  for (let c = 0; c < 3; c++) for (let k = 0; k < 6; k++) { let s = Math.max(vk[c * 6 + k], vk[((c + 2) % 3) * 6 + k]);   // a throw shows with a cylinder it drives
    if (t >= full) s = Math.max(s, popK(t, full, 0, (5 - k) * 0.06)); setThrow(c, k, clamp(s, 0, 1.2)); }
  const wk = t < iso + 0.3 ? 1 : popK(t, T.all, 0, 0); extras(wk > 0.5 ? 1 : 0); gears(t < iso + 0.3 || (t >= full && t < T.track) || t >= T.all ? 1 : 0);
  PT.impeller.parent.visible = false;   // owner v5: no blower housing (the round "donut" at the end)
  // ---- gas glow: every cylinder flashes on its own bang (picture θ); a new cylinder glows as it arrives; the featured one gets the full slow-mo
  const slowK = win(t, S0 - 0.4, S1 + 0.5, 0.4, 0.5); let bp = 1e9, bc = null;
  for (const cy of CYL) { if (cy === feat && slowK > 0) continue; const p = ((phase(cy.b, cy.k, th) % 360) + 360) % 360, gm = cy.gasMat.uniforms;
    const f = heard(cy.b, cy.k, t) && th - p > TH0 + 0.01 ? Math.exp(-p / (rpmAt(t) < 200 ? 30 : 16)) : 0, aa = addAt[cy.b * 6 + cy.k], nw = aa && t > aa ? Math.exp(-(t - aa) / 0.45) : 0;
    if (f > 0 && p < bp) { bp = p; bc = cy; }
    gm.cA.value.copy(cHot); gm.cB.value.copy(cFlame); gm.mixK.value = 0.3; gm.amt.value = f * 1.3 + 0.5 * nw + 0.05 * (th > TH0 + 20 ? 1 : 0); gm.burn.value = Math.max(f, nw * 0.6); gm.swirl.value = 1; gm.t.value = t; }
  if (bc && slowK <= 0) { bangL.position.copy(wpos(bc.g)); bangL.intensity = (rpmAt(t) < 400 ? 3.5 : 1.2) * Math.exp(-bp / 28); } else bangL.intensity = 0;
  const fl = slowK > 0 ? slowFX(t, th, slowK) : 0;
  if (slowK <= 0) { for (const p of [AIR, EXH, SPRAY, SPARK]) { p.clear(); p.commit(); } core.material.opacity = 0; shock.material.opacity = 0; fill.intensity = 0; }
  SMOKE.clear(); SMOKE.commit();
  // ---- arrows on the cranks in the end view
  const arK = win(t, T.lower - 0.2, T.track + 0.3, 0.4, 0.4); ARW.forEach((g) => { g.userData.mat.opacity = arK; g.visible = arK > 0; });
  // ---- camera
  const fc = featC();
  const camCyl = (dist, roll, side = 0) => { const pos = fc.clone().add(V(0.42 + side, 1.0, 0.22).normalize().multiplyScalar(dist)); return { p: pos, t: fc.clone(), up: V(Math.cos(roll), 0, Math.sin(roll)) }; };
  const endV = { p: V(5.6, -0.05, 0.0), t: V(0, 0.02, 0), up: V(0, 1, 0) };
  let P, U = V(0, 1, 0), fov = 38;
  const A = { p: CAM_A.p.clone().applyAxisAngle(V(0, 1, 0), -0.06 * Math.sin(t * 0.18)), t: CAM_A.t, up: V(0, 1, 0) };
  const c0 = camCyl(3.25, 0.95), c1 = camCyl(2.75, 0.95, 0.1), C1 = { p: c0.p.clone().lerp(c1.p, ease(prog(t, iso + 1.2, S1))), t: fc, up: c0.up };
  if (t < iso) { const k = ease(prog(t, 0, iso)); P = { p: A.p.clone().multiplyScalar(lerp(1.0, 0.95, k)), t: A.t, up: U }; }
  else if (t < T.tri) {
    P = t < iso + 1.2 ? blend(A, C1, ease(prog(t, iso, iso + 1.2)), 0.4) : C1;
    if (t > EV.bang - 0.02) { const bt = t - EV.bang, sh = Math.exp(-bt / 0.25) * 0.02; P.p = P.p.clone().add(V(Math.sin(t * 93) * sh, Math.sin(t * 71) * sh, Math.sin(t * 57) * sh)); P.p.lerp(fc, 0.06 * Math.exp(-bt / 0.4) * clamp(bt / 0.06)); }
  }
  else if (t < T.track) { P = blend({ p: C1.p, t: fc, up: C1.up }, endV, ease(prog(t, T.tri, T.tri + 2.6)), 2.2); }
  else if (t < T.all) {
    // follow each new cylinder: from the end view, swing round toward the 3/4 view and pull back as the engine fills up
    const u = ease(prog(t, T.track, T.track + 3.2)), w = ease(prog(t, ADDS[NADD - 1].a + 0.6, T.all));
    const dir = V(1, 0.02, 0).lerp(CAM_A.p.clone().normalize(), u).normalize(), dist = lerp(lerp(5.6, lerp(3.4, 4.3, prog(t, T.track, ADDS[NADD - 1].a)), u), CAM_A.p.length(), w);
    const tg = trackTarget(t).lerp(CAM_A.t, w); P = { p: tg.clone().addScaledVector(dir, dist), t: tg, up: U };
    if (t < T.track + 0.8) P = blend(endV, P, ease(prog(t, T.track, T.track + 0.8)));
  }
  else { const pw = ease(prog(t, T.pay, T.end)), orb = -0.75 * smooth(prog(t, T.pay, T.end));    // full-power hold: a slow orbit round the howling engine
    P = { p: A.p.clone().applyAxisAngle(V(0, 1, 0), orb).multiplyScalar(lerp(1, 0.9, pw)), t: A.t, up: U };
    if (t > T.power[0] + 3) { const sh = clamp((rpmAt(t) - 1100) / 400) * 0.006; P.p = P.p.clone().add(V(Math.sin(t * 61) * sh, Math.sin(t * 47) * sh, 0)); } }
  H.cam.up.copy(P.up); H.cam.near = 0.02; H.cam.far = 60; look(P.p, P.t, fov); H.cam.setViewOffset(H.W, H.HH, 0, H.HH * 0.13, H.W, H.HH);   // the picture centre sits at 37 % height, clear of the HUD below
  // motion blur: short and light — the reference shows every frame sharp at speed
  const dth = Math.abs(th - thp), n = dth > 25 ? 3 : 0; H.trail.enabled = n > 0; H.trailSteps = n; H.trailDt = 0.15 / H.fps / Math.max(1, n);   // a short shutter: sharp frames read FAST (reference) H.trail.uniforms.damp.value = Math.pow(0.45, 1 / Math.max(1, n));
  H.bloom.strength = 0.22 + fl * 0.3; H.grade.uniforms.uCA.value = 0.0012 + fl * 0.003; H.grade.uniforms.uVig.value = 0.36;
  // ---- HUD
  captions(t); stats(t, th, thp, slowK <= 0.5);
  const tK = slowK > 0.5 ? win(t, S0, S1 + 0.3, 0.4, 0.4) : 0; hudShow("temp", tK);
  if (tK > 0) { const g = gasTemp(t, phase(feat.b, feat.k, th)); const el = H.$("tmp"); el.textContent = `≈ ${Math.round(g / 10) * 10} °C`; el.style.color = g > 1000 ? "#fff0c0" : g > 300 ? C.amber : C.blue;
    const p = ((phase(feat.b, feat.k, th) % 360) + 360) % 360; H.$("tmpL").textContent = p <= 0.5 || p > 359.5 ? "BANG · IGNITION" : p < 112 ? "BURNING · EXPANDING" : p < 132 ? "EXHAUST PORTS OPEN" : p < 228 ? "SCAVENGING · AIR IN" : p < 248 ? "INLET CLOSING" : p < 343 ? "COMPRESSING" : "FUEL INJECTED"; }
  hudShow("car", 1); H.$("carx").textContent = t >= T.pay ? "TWO of these engines · 3,300 hp · 100 mph" : "2 × Deltic · 3,300 hp · 100 mph";
  H.$("carx").style.fontSize = t >= T.pay ? `${lerp(30, 24, out(clamp((t - T.pay) / 0.5)))}px` : "24px";
  hudShow("foot", 1);
});
function blend(a, b, k, arc = 0) { const t = a.t.clone().lerp(b.t, k), p = a.p.clone().lerp(b.p, k);
  if (arc) p.add(p.clone().sub(t).normalize().multiplyScalar(arc * Math.sin(Math.PI * k)));   // swing wide round the engine, never through it
  return { p, t, up: a.up.clone().lerp(b.up, k).normalize() }; }
await H.ready();
