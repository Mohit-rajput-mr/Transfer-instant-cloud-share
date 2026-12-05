// THE HAMSTER IN THE WALL — story. Times come from the voice (vo/lines.json) and the physics (the whip's cracks).
import { THREE, H, RoundedBoxGeometry } from "./kit/hd.js";
import { loadAvatar } from "./kit/humans.js";
import { OUT, OUTLET, CHG, cableTo, CABLE, RO, ROOM, R, RL, WHEEL, GEN, BELT, PIPE, BLADES, PRONG, RUG, RW, loadRoomProps, TEXP } from "./set.js";
import { grip } from "./cowboy.js";
import { CB, T, setTimes, setLineTimes, placeInChair, cowboyAt, buildWhip, HTEXP } from "./cowboy.js";
import { loadHamster } from "./hamster.js";
const { V, clamp, smooth, ease, lerp, win, prog } = H;
const at = H.at, end = H.end, fr = H.fr;
window.NOSUB = true;   // owner v2: no voice, no subtitles
H.floor.visible = false; H.backdrop.visible = false;
await loadRoomProps();
const HAM = await loadHamster({ shells: 18 }); H.scene.add(HAM.group); const HS = 0.64; HAM.group.scale.setScalar(HS);
const MAN = await loadAvatar("rocketbox-male16", { name: "man" }); H.scene.add(MAN.root);
const CROUCH = await MAN.clip("rocketbox/m_crouch_idle");

await Promise.all([...TEXP, ...HTEXP]);
setTimes(at); setLineTimes(at("wheel"), at("faster")); placeInChair(R.chair);
const WHIP = buildWhip(0);
const W = (x, y, z) => V(x, y, z).add(RO);            // room-local → world
const CR1 = WHIP.cracks.reduce((b, c) => (Math.abs(c.t - T.crack1) < Math.abs(b.t - T.crack1) ? c : b)), CR2 = WHIP.cracks.reduce((b, c) => (Math.abs(c.t - T.crack2) < Math.abs(b.t - T.crack2) ? c : b));
console.log("EVENTS", JSON.stringify({ crack1: +CR1.t.toFixed(3), crack2: +CR2.t.toFixed(3) }));

// ---------------------------------------------------------------- key times (the story)
const K = {
  plug: 1.78,                       // blades click into the outlet (on "plug" in the hook)
  dive0: 2.05, dive1: 2.95,         // camera into the outlet → black → the room
  punch: T.punch,                   // the blades punch through the room's wall
  crack1: CR1.t, crack2: CR2.t,
  turn: at("wheel") + 1.95, run0: at("wheel") + 2.15, jump0: 0, jump1: 0,
  wheelOn: 0, gen0: 0, pipe0: 0, out0: 0, cable0: 0, phone0: 0,
};
K.jump0 = K.run0 + 1.25; K.jump1 = K.jump0 + 0.32; K.wheelOn = K.jump1;
K.gen0 = K.wheelOn + 2.0; K.pipe0 = K.gen0 + 2.0; K.out0 = K.pipe0 + 1.7; K.cable0 = K.out0 + 0.75; K.phone0 = K.cable0 + 1.6;
K.faster = at("faster"); K.ping = at("faster") + 1.75;
const SLOWK = 0.28;                                   // slow motion on the first crack: story crack−0.10 … crack+0.06 shown at 0.28×
K.slow0 = CR1.t - 0.1; K.slow1 = K.slow0 + 0.16 / SLOWK; K.crack1Screen = K.slow0 + 0.1 / SLOWK;
console.log("EVENTS2", JSON.stringify({ crack1Screen: +K.crack1Screen.toFixed(3) }), JSON.stringify(Object.fromEntries(Object.entries(K).map(([k, v]) => [k, +(+v).toFixed(3)]))));

// ---------------------------------------------------------------- screen time → story time (slow motion on the crack)
// inside the window the story runs at SLOWK; at its end the picture cuts and the story time jumps back to screen time (the VO and
// lip-sync never drift)
function storyT(t) { return t >= K.slow0 && t < K.slow1 ? K.slow0 + (t - K.slow0) * SLOWK : t; }

// ---------------------------------------------------------------- hamster performance
const NOSE0 = -1.26;                                 // asleep on the rug, nose toward the open front (the camera)
const RUGP = V(RUG.c.x, 0, RUG.c.z), FRONT = V(WHEEL.c.x - 0.05, 0, WHEEL.c.z + 0.62);
const wheelOmega = (t) => (t < K.wheelOn ? 0 : 1.7 * smooth(clamp((t - K.wheelOn) / 0.8))) + 1.9 * smooth(clamp((t - (K.crack2 + 0.05)) / 0.5)) - 3.2 * smooth(clamp((t - (K.ping + 0.3)) / 1.2)) * 0;
let _wa = { t: 0, a: 0 };
function wheelAngle(t) { // ∫ω dt (deterministic: integrate from the start each call, cached for increasing t)
  if (t < _wa.t) _wa = { t: 0, a: 0 };
  for (let s = _wa.t; s < t; s += 1 / 240) { _wa.a += wheelOmega(s) / 240; _wa.t = s + 1 / 240; } return _wa.a;
}
const strideHz = (t) => (t < K.run0 ? 0 : t < K.wheelOn ? 3.6 : wheelOmega(t) * WHEEL.r / 0.42);
let _ph = { t: 0, a: 0 };
function gaitPhase(t) { if (t < _ph.t) _ph = { t: 0, a: 0 }; for (let s = _ph.t; s < t; s += 1 / 240) { _ph.a += strideHz(s) / 240; _ph.t = s + 1 / 240; } return _ph.a; }
const qBasis = (fwd, up) => { const z = fwd.clone().cross(up).normalize(), y = z.clone().cross(fwd).normalize(); return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(fwd.clone().normalize(), y, z)); };
const qYaw = (a) => qBasis(V(Math.cos(a), 0, -Math.sin(a)), V(0, 1, 0));
function inWheel(phi) { // hamster on the rungs, phi = angle up the left side; facing −x (uphill)
  const up = V(Math.sin(phi), Math.cos(phi), 0), fwd = V(-Math.cos(phi), Math.sin(phi), 0);
  const foot = V(WHEEL.c.x - Math.sin(phi) * (WHEEL.r - 0.02), WHEEL.c.y - Math.cos(phi) * (WHEEL.r - 0.02), WHEEL.c.z);
  return { p: foot.addScaledVector(up, 0.306 * HS), q: qBasis(fwd, up) };
}
function hamsterAt(t) {
  const U = HAM.U, g = HAM.group; U.uT.value = t; U.uBreath.value = t * (t < K.crack1 ? 0.9 : 2.2);
  let p = RUGP.clone(), q = qYaw(NOSE0), hop = 0;
  U.uRun.value = 0; U.uRear.value = 0; U.uCrouch.value = 0; U.uYaw.value = 0; U.uPitch.value = 0; U.uLid.value = 0; U.uLag.value.set(0, 0, 0);
  if (t < K.crack1) { U.uCrouch.value = 1; U.uLid.value = 1; U.uPitch.value = -0.22; U.uYaw.value = 0.15 * Math.sin(t * 0.7);
    if (t > K.punch + 0.1) { U.uLid.value = 1 - 0.45 * win(t, K.punch + 0.15, K.punch + 0.9, 0.08, 0.2); U.uYaw.value = 0.3 * win(t, K.punch + 0.2, K.punch + 1.0, 0.15, 0.3); } }   // stirs at the bang, dozes off again
  else if (t < K.run0) { // STARTLE: eyes pop, rears up and jumps (a startled rodent leaps ~body height), then freezes, trembling
    const s = t - K.crack1; hop = Math.max(0, 0.16 * Math.sin(Math.min(Math.PI, s / 0.32 * Math.PI)));
    U.uRear.value = 0.85 * smooth(clamp(s / 0.06)) * (1 - 0.85 * smooth(clamp((s - 0.35) / 0.3)));
    U.uYaw.value = -0.55 * smooth(clamp(s / 0.12)) + 0.04 * Math.sin(t * 60); U.uPitch.value = 0.15;   // head snaps toward the crack / the cowboy
    if (t > K.turn) { const k = smooth(clamp((t - K.turn) / 0.25)); q = qYaw(lerp(NOSE0, Math.atan2(-(FRONT.z - RUGP.z), FRONT.x - RUGP.x), k)); U.uRear.value *= 1 - k; U.uCrouch.value = 0.8 * win(t, K.turn, K.run0 + 0.05, 0.1, 0.05); }
  } else if (t < K.jump0) { // the dash to the wheel: accelerating gallop
    const k = clamp((t - K.run0) / (K.jump0 - K.run0)), e = k * k * (2 - k);
    p = RUGP.clone().lerp(FRONT, e); q = qYaw(Math.atan2(-(FRONT.z - RUGP.z), FRONT.x - RUGP.x) + Math.sin(k * 7) * 0.06);
    U.uRun.value = smooth(clamp((t - K.run0) / 0.15)); hop = Math.abs(Math.sin(Math.PI * gaitPhase(t))) * 0.035; U.uLag.value.set(-0.02, 0.006, 0);
  } else if (t < K.jump1) { // leap over the rim into the wheel
    const k = clamp((t - K.jump0) / (K.jump1 - K.jump0)); const iw = inWheel(0.18);
    p = FRONT.clone().lerp(iw.p, smooth(k)); p.y += Math.sin(k * Math.PI) * 0.42; q = qYaw(Math.atan2(-(FRONT.z - RUGP.z), FRONT.x - RUGP.x)).slerp(iw.q, smooth(k));
    U.uRun.value = 0.4; U.uRear.value = 0.35 * Math.sin(k * Math.PI);
  } else { // running in the wheel
    const om = wheelOmega(t), phi = 0.1 + 0.11 * clamp(om / 1.7) + 0.1 * clamp((om - 1.7) / 1.9); const iw = inWheel(phi); p = iw.p; q = iw.q;
    U.uRun.value = clamp(om / 0.8); hop = Math.abs(Math.sin(Math.PI * gaitPhase(t))) * 0.025 * U.uRun.value;
    U.uLag.value.set(-0.025 * clamp(om / 2), 0.01, 0); U.uPitch.value = 0.08 * Math.sin(t * 2);
  }
  U.uPh.value = gaitPhase(t);
  const up = V(0, 1, 0).applyQuaternion(q);
  g.position.copy(p).add(RO).addScaledVector(up, hop); if (t < K.jump0) g.position.y += 0.306 * HS; g.quaternion.copy(q);
}

// ---------------------------------------------------------------- room machinery per time
const BELTLEN = 2 * Math.PI * 0.1 + 2 * WHEEL.c.distanceTo(GEN.c);
function machinesAt(t) {
  const a = wheelAngle(t); WHEEL.rot.rotation.z = a;
  const ga = a * BELT.r1 / BELT.r2; GEN.rotP.rotation.z = ga; GEN.rotor.rotation.z = ga;
  BELT.tex.offset.x = (a * BELT.r1) / BELTLEN * 30;
  const om = wheelOmega(t); RL.gen.intensity = 2.5 * clamp(om / 1.7) * (0.85 + 0.15 * Math.sin(t * 47));
  GEN.copper.emissive.setRGB(0.25, 0.5, 1.0).multiplyScalar(0.6 * clamp(om / 1.7) * GEN.xray.value);
  PIPE.t.value = t; PIPE.speed.value = 0.6 + om * 0.5;
  PIPE.k.value = smooth(clamp((t - K.pipe0) / 1.4)) + (t > K.out0 ? 1 : 0) * 0;
  // the blades (inside the room) appear with the punch; plaster debris flies
  const pk = clamp((t - K.punch) / 0.07); BLADES.visible = t > K.punch - 0.02; BLADES.position.copy(PRONG).add(V(0.38 * (1 - pk), 0, 0));
  // alarm clock rings (the shake of a bell clock's hammer, ≈ 18 Hz)
  if (R.clock) { const ring = win(t, K.punch + 0.04, K.punch + 0.95, 0.02, 0.15); R.clock.rotation.set(Math.sin(t * 113) * 0.06 * ring, 0.5 + Math.sin(t * 71) * 0.08 * ring, Math.sin(t * 97) * 0.05 * ring); R.clock.position.y = R.clockY + Math.abs(Math.sin(t * 113)) * 0.012 * ring; }
}
R.clockY = R.clock ? R.clock.position.y : 0;

// ---------------------------------------------------------------- FX: debris, puffs, shock ring, arcs, sparks
const puffTex = H.canvasTex(128, 128, (c, w, h) => { const g = c.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2); g.addColorStop(0, "rgba(255,255,255,0.9)"); g.addColorStop(0.4, "rgba(230,230,230,0.45)"); g.addColorStop(1, "rgba(200,200,200,0)"); c.fillStyle = g; c.fillRect(0, 0, w, h); });
const PUFFS = Array.from({ length: 30 }, () => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffTex, transparent: true, depthWrite: false, color: 0xd8dcd8 })); s.visible = false; H.scene.add(s); return s; });
const rr = (k) => { const x = Math.sin(k * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
function puff(t, t0, origin, n, spread, size, i0, tint = 0xd8dcd8, life = 1.4, dir = V(0, 0, 0)) {
  for (let i = 0; i < n; i++) { const s = PUFFS[i0 + i]; const a = t - t0 - rr(i0 + i) * 0.05; if (a < 0 || a > life) continue; s.visible = true;
    const d = V(rr(i + 1.3 + i0) - 0.5, rr(i + 2.7 + i0) * 0.8, rr(i + 4.1 + i0) - 0.5).normalize().add(dir); const k = 1 - Math.exp(-a * 4);
    s.position.copy(origin).addScaledVector(d, spread * k); s.position.y += a * 0.08; s.scale.setScalar(size * (0.4 + k)); s.material.opacity = 0.55 * (1 - a / life); s.material.color.set(tint); }
}
const chunkG = new THREE.DodecahedronGeometry(0.02, 0); const CHUNKS = new THREE.InstancedMesh(chunkG, new THREE.MeshStandardMaterial({ color: 0xb8cdd6, roughness: 1 }), 40); CHUNKS.castShadow = true; H.scene.add(CHUNKS); CHUNKS.visible = false;
function debris(t) { const a = t - K.punch; CHUNKS.visible = a > 0 && a < 3; if (!CHUNKS.visible) return; const m4 = new THREE.Matrix4(), q = new THREE.Quaternion();
  for (let i = 0; i < 40; i++) { const v = V(-(1.2 + rr(i) * 2.2), 0.4 + rr(i + 9) * 1.8, (rr(i + 3) - 0.5) * 2.2), s = 0.5 + rr(i + 5) * 1.4;
    const p0 = W(RW - 0.02, PRONG.y + (rr(i + 7) - 0.5) * 0.3, PRONG.z + (rr(i + 8) - 0.5) * 0.3); let tt = a, p = p0.clone().addScaledVector(v, tt); p.y -= 4.9 * tt * tt;
    if (p.y < 0.02 * s) { const tl = (v.y + Math.sqrt(v.y * v.y + 2 * 9.8 * (p0.y - 0.02 * s))) / 9.8; p = p0.clone().addScaledVector(v, tl); p.y = 0.02 * s; const slide = Math.min(a - tl, 0.25); p.x += v.x * slide * 0.3; p.z += v.z * slide * 0.3; }
    q.setFromEuler(new THREE.Euler(a * 9 * rr(i + 1), a * 7 * rr(i + 2), 0)); m4.compose(p, q, V(s, s * 0.6, s)); CHUNKS.setMatrixAt(i, m4); }
  CHUNKS.instanceMatrix.needsUpdate = true; }
const RING = new THREE.Mesh(new THREE.TorusGeometry(1, 0.012, 8, 64), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false })); H.scene.add(RING); RING.visible = false;
const SPARK = new THREE.Mesh(new THREE.SphereGeometry(0.02, 12, 8), H.glow(0xfff2d0, 6)); H.scene.add(SPARK); SPARK.visible = false;
function crackFX(st, cr, camPos) { const a = st - cr.t; RING.visible = SPARK.visible = false; if (a < 0 || a > 0.35) return;
  RING.visible = true; RING.position.copy(cr.p); RING.lookAt(camPos); RING.scale.setScalar(0.03 + a * 2.2); RING.material.opacity = 0.7 * (1 - a / 0.35);
  SPARK.visible = a < 0.05; SPARK.position.copy(cr.p); SPARK.scale.setScalar(1 + a * 30); }
// electric arcs: jagged polylines as thin glowing tubes, re-seeded 30×/s
const arcM = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.5, 0.85, 1.6).multiplyScalar(2.2), toneMapped: false, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
const ARCS = Array.from({ length: 4 }, () => { const m = new THREE.Mesh(new THREE.BufferGeometry(), arcM); m.visible = false; m.frustumCulled = false; H.scene.add(m); return m; });
function arc(i, a, b, t, amp = 0.05, r = 0.004) { const m = ARCS[i]; m.visible = true; const sd = Math.floor(t * 30) + i * 17, pts = [];
  for (let k = 0; k <= 14; k++) { const u = k / 14, p = a.clone().lerp(b, u); const j = Math.sin(Math.PI * u) * amp; p.add(V(rr(sd + k) - 0.5, rr(sd + k + 40) - 0.5, rr(sd + k + 80) - 0.5).multiplyScalar(j * 2)); pts.push(p); }
  m.geometry.dispose(); m.geometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, r, 5); }

// ---------------------------------------------------------------- the phone (generic: 71 × 147 × 8 mm, glass front, aluminium frame)
const PH = new THREE.Group(); H.scene.add(PH);
const SCR = H.canvasTex(540, 1170, () => {});
function drawScreen(pct, glowK, tt) { const { c: cv, g } = SCR.userData; const w = cv.width, h = cv.height;
  const bg = g.createLinearGradient(0, 0, w, h); bg.addColorStop(0, "#0b1a2c"); bg.addColorStop(1, "#1d0f2a"); g.fillStyle = bg; g.fillRect(0, 0, w, h);
  g.fillStyle = "rgba(255,255,255,0.92)"; g.textAlign = "center"; g.font = "600 30px Arial"; g.fillText("Tuesday 7 May", w / 2, 150); g.font = "200 150px Arial"; g.fillText("9:41", w / 2, 300);
  const cx = w / 2, cy = 640, r = 150; g.lineWidth = 22; g.strokeStyle = "rgba(255,255,255,0.12)"; g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.stroke();
  const col = glowK > 0 ? `rgb(${Math.round(80 + 70 * glowK)},255,${Math.round(120 - 40 * glowK)})` : "#5dff8a";
  g.strokeStyle = col; g.lineCap = "round"; g.shadowColor = col; g.shadowBlur = 25 + 40 * glowK; g.beginPath(); g.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + (pct / 100) * Math.PI * 2); g.stroke(); g.shadowBlur = 0;
  g.fillStyle = "#fff"; g.font = `700 ${Math.round(92 + 24 * glowK)}px Arial`; g.fillText(Math.floor(pct) + "%", cx, cy + 32);
  g.font = "600 34px Arial"; g.fillStyle = "rgba(255,255,255,0.8)"; g.fillText("⚡ Charging", cx, cy + r + 80);
  g.fillStyle = "rgba(255,255,255,0.5)"; g.fillRect(w / 2 - 70, h - 40, 140, 8); SCR.needsUpdate = true; }
{
  const frame = new THREE.Mesh(new RoundedBoxGeometry(0.0715, 0.1475, 0.0078, 8, 0.0085), H.metal(0x8c8f94, 0.25)); frame.castShadow = true; PH.add(frame);
  const glass = new THREE.Mesh(new RoundedBoxGeometry(0.0705, 0.1465, 0.001, 8, 0.0082), new THREE.MeshPhysicalMaterial({ color: 0x050608, roughness: 0.05, clearcoat: 1, clearcoatRoughness: 0.02, emissive: 0xffffff, emissiveMap: SCR, emissiveIntensity: 0.9, map: SCR }));
  glass.position.z = 0.0036; PH.add(glass);
  const back = new THREE.Mesh(new RoundedBoxGeometry(0.0705, 0.1465, 0.001, 8, 0.0082), new THREE.MeshPhysicalMaterial({ color: 0x2d3340, roughness: 0.35, clearcoat: 0.8 })); back.position.z = -0.0036; PH.add(back);
  const bump = new THREE.Mesh(new RoundedBoxGeometry(0.03, 0.03, 0.003, 4, 0.006), new THREE.MeshPhysicalMaterial({ color: 0x23272f, roughness: 0.3, clearcoat: 1 })); bump.position.set(-0.016, 0.052, -0.0052); PH.add(bump);
  const port = new THREE.Mesh(new RoundedBoxGeometry(0.009, 0.003, 0.003, 3, 0.0013), new THREE.MeshStandardMaterial({ color: 0x0a0a0a })); port.position.set(0, -0.0738, 0); PH.add(port);
  drawScreen(25, 0, 0);
}
// cable glow (a pulse running along the USB-C cable once it is plugged in)
const CG = { k: { value: 0 }, t: { value: 0 } };
const cableGlowM = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uK: CG.k, uT: CG.t },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: `uniform float uK, uT; varying vec2 vUv; void main(){ float d = vUv.x - uK; float head = exp(-d * d * 900.0) * 2.5 + smoothstep(0.0, -0.3, d) * 0.35 * (0.6 + 0.4 * sin(vUv.x * 300.0 - uT * 40.0));
    gl_FragColor = vec4(vec3(0.35, 0.8, 1.6) * head, 1.0) * step(0.001, uK); }` });
let CGLOW = null;

// ---------------------------------------------------------------- the man outside (Rocketbox Male_Adult_16, crouch idle mocap)
const MANP = V(0.2, 0, 0.5), MANYAW = -2.62;
const chgAt = (t) => { const k = smooth(clamp((t - 0.2) / (K.plug - 0.2))); const p0 = V(0.05, OUTLET.y - 0.012, 0.13), p1 = V(0, OUTLET.y + 0.0194 + 0.006, -0.009);
  const p = p0.clone().lerp(p1, k); p.z = lerp(p0.z, p1.z, smooth(clamp((t - 0.2) / (K.plug - 0.2)))) ; if (t > K.plug) p.copy(p1).add(V(0, 0, -0.0005 * Math.exp(-(t - K.plug) * 30))); return p; };
let PHONE = { p: V(), q: new THREE.Quaternion(), eye: V() };
const phoneAt = () => PHONE;
const dbgN2 = (k, d) => { const e = window.DBG?.find((x) => x.startsWith(k + ",")); return e ? +e.slice(k.length + 1) : d; };
function manAt(t) {
  const P = MAN; P.root.visible = true; P.root.position.copy(MANP); P.root.rotation.set(0, MANYAW, 0); P.play([[CROUCH, t, 1]]);
  // the crouch clip keeps the standing pelvis height: drop the whole body until the lowest foot touches the floor
  P.root.updateMatrixWorld(true); const fy = Math.min(...["L Toe0", "R Toe0", "L Foot", "R Foot"].map((b) => P.wpos("Bip01 " + b).y));
  if (window.DBG) console.log("MAN feet", fy.toFixed(3)); P.root.position.y -= fy - 0.025; P.root.updateMatrixWorld(true);
  // lean in toward the socket: bend the spine forward (Rocketbox spine bones bend forward on +Z)
  const settle = smooth(clamp((t - (K.plug + 0.15)) / 0.6));   // after the click he straightens and sits back on his heels
  P.root.position.addScaledVector(V(Math.sin(MANYAW), 0, Math.cos(MANYAW)), -0.3 * settle);
  for (const [b, a] of [["Bip01 Spine1", 0.32], ["Bip01 Spine2", 0.22], ["Bip01 Neck", -0.25]]) P.bones[b].rotateZ(a * (1 - 0.85 * settle));
  P.root.updateMatrixWorld(true);
  const c = chgAt(t); CHG.position.copy(c);
  // right hand on the charger (fingers around its back), elbow out
  const rel = smooth(clamp((t - (K.plug + 0.04)) / 0.24));   // once it clicks in, the hand lets go and drops back
  const FDX = window.DBG?.find((x) => x.startsWith("hfd,")); const FD = FDX ? V(...FDX.slice(4).split(":").map(Number)).normalize() : V(-0.3, -0.15, -0.94).normalize();   // fingers toward the wall, wrapped round the charger from his side, pushing it in   // along the wall while far, into it as it seats   // fingers into the wall from his side: thumb and fingers pinch the charger's flanks
  const dbgN = (k, d) => { const e = window.DBG?.find((x) => x.startsWith(k + ",")); return e ? +e.slice(k.length + 1) : d; }, HOFF = dbgN("hoff", 0.1), HGRIP = dbgN("hgrip", 0.7); P.gripAxis = "y"; P.gripSign = 1;   // this rig curls its fingers about local Y { const g = window.DBG?.find((x) => x.startsWith("gax,")); if (g) { const [ax, sg] = g.slice(4).split(":"); P.gripAxis = ax; P.gripSign = +sg; } }
  const hT = c.clone().addScaledVector(FD, -HOFF).add(V(0.008, -0.005, 0)).lerp(c.clone().add(V(0.3, 0.12, 0.38)), rel);   // lets go straight back, then away
  P.ik("R", "arm", hT, V(1, -0.3, 0.5));
  { const hb = P.bones["Bip01 R Hand"]; P.root.updateMatrixWorld(true); const wq = hb.getWorldQuaternion(new THREE.Quaternion());
    const cur = V(1, 0, 0).applyQuaternion(wq), want = cur.clone().lerp(FD, 1 - rel).normalize();
    const nq = new THREE.Quaternion().setFromAxisAngle(want, (window.DBG?.find((d) => d.startsWith("hroll,")) ? +window.DBG.find((d) => d.startsWith("hroll,")).slice(6) : HROLL) * (1 - rel)).multiply(new THREE.Quaternion().setFromUnitVectors(cur, want)).multiply(wq);
    const pq = hb.parent.getWorldQuaternion(new THREE.Quaternion()); hb.quaternion.copy(pq.invert().multiply(nq)); P.root.updateMatrixWorld(true);
    grip(P, "R", HGRIP * (1 - rel));
    // while it travels the charger rides in his fingers (if the arm can't quite reach, the charger follows the hand, not the path)
    const inHand = P.wpos("Bip01 R Hand").addScaledVector(FD, HOFF).sub(V(0.008, -0.005, 0));
    c.lerp(inHand, t < K.plug ? 1 : 0); CHG.position.copy(c); }   // rides in his fingers until it clicks in, then stays in the socket
  if (window.DBG) { const sh = P.wpos("Bip01 R UpperArm"); console.log("HAND miss", t.toFixed(2), P.wpos("Bip01 R Hand").distanceTo(hT).toFixed(3), "sh", sh.toArray().map((v) => v.toFixed(2)), "d", sh.distanceTo(hT).toFixed(2), "arm", (P.wpos("Bip01 R Forearm").distanceTo(sh) + P.wpos("Bip01 R Forearm").distanceTo(P.wpos("Bip01 R Hand"))).toFixed(2)); }
  // the phone in his left hand: in front of his chest, screen up toward his eyes; raised for the POV shots
  P.root.updateMatrixWorld(true); const head = P.wpos("Bip01 Head"), rq = P.root.getWorldQuaternion(new THREE.Quaternion());
  const raise = smooth(clamp((t - (K.phone0 - 0.5)) / 0.5)) * (1 - 0) ;
  const loc = V(0.1, lerp(-0.5, -0.28, raise), lerp(0.26, 0.3, raise)).applyQuaternion(rq);
  const pp = head.clone().add(loc), eye = head.clone().add(V(0.02, 0.06, 0.1).applyQuaternion(rq));
  // lookAt points the phone's −z at the eye: flip so the screen (+z) faces him; keep the long side upright on screen
  PHONE = { p: pp, q: new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(eye, pp, V(0, 1, 0).applyQuaternion(rq))), eye };
  if (window.DBG) console.log("PHONE", t.toFixed(2), pp.toArray().map((v) => v.toFixed(2)), "head", head.toArray().map((v) => v.toFixed(2)));
  const ph = PHONE; PH.position.copy(ph.p); PH.quaternion.copy(ph.q);
  P.ik("L", "arm", ph.p.clone().add(V(dbgN2("phx", -0.045), dbgN2("phy", -0.045), -0.025).applyQuaternion(ph.q)), V(1, -0.6, -0.2));   // held round its lower half: palm behind, fingers and thumb on the edges
  { const sv = [P.gripAxis, P.gripSign]; P.gripAxis = "y"; P.gripSign = 1; grip(P, "L", 0.55); [P.gripAxis, P.gripSign] = sv; }
  const port = V(0, -0.0738, 0).applyQuaternion(ph.q).add(ph.p);
  if (t < K.plug + 0.1 || !CABLE.mesh) cableTo(c.clone().add(V(0, -0.006, 0.046)), port, 0.55);
  else { cableTo(c.clone().add(V(0, -0.006, 0.046)), port, 0.55); const g = new THREE.TubeGeometry(CABLE.curve, 160, 0.0034, 8, false);
    if (!CGLOW) { CGLOW = new THREE.Mesh(g, cableGlowM); CGLOW.frustumCulled = false; OUT.add(CGLOW); } else { CGLOW.geometry.dispose(); CGLOW.geometry = g; } }
}

const S1END = V(-0.2, 0.38, 0.34), S1B = V(-0.17, 0.32 + 0.05, 0.24);   // S1B: the plug close-up's end (camera, socket height)
let HROLL = -1.57;   // hand roll about the finger line, so the curled fingers wrap the charger
// ---------------------------------------------------------------- lighting presets
function lightOutside() { H.key.intensity = 3.4; H.key.position.set(-3.0, 4.2, 2.6);   // from his left: his shadow falls away from the socket H.key.target.position.set(0, 0.3, 0); Object.assign(H.key.shadow.camera, { left: -1.5, right: 1.5, top: 1.5, bottom: -1.5, near: 0.5, far: 12 }); H.key.shadow.camera.updateProjectionMatrix();
  H.hemi.intensity = 1.2; H.rimA.intensity = 0.5; H.rimB.intensity = 0.4; H.envK.value = 0.8; for (const l of Object.values(RL)) l.visible = false; }
function lightRoom() { H.key.intensity = 0.35; H.key.position.copy(RO).add(V(2, 6, 5)); H.key.target.position.copy(RO); Object.assign(H.key.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: 1, far: 15 }); H.key.shadow.camera.updateProjectionMatrix();
  H.hemi.intensity = 0.22; H.rimA.intensity = 0.25; H.rimB.intensity = 0.2; H.envK.value = 0.55; for (const l of Object.values(RL)) l.visible = true; }

// ---------------------------------------------------------------- callouts
H.callouts({ gen: ["Dynamo", "#ffb347", "magnets spin inside copper coils"], cur: ["Current", "#5fd3ff", "≈ 5 V to your phone"] });
const dof = (focus, ap = 0.0009, mx = 0.012) => { H.bokeh.enabled = true; H.bokeh.uniforms.focus.value = focus; H.bokeh.uniforms.aperture.value = ap; H.bokeh.uniforms.maxblur.value = mx; };
const camFocus = (p) => H.cam.position.distanceTo(p);

await H.ready();
window.FADEIN = 0.25;
// sound cue sheet: every time the picture uses, exported for hamster_sfx.py (screen time; inside the slow-mo window story time ≠ screen time)
{ const steps = []; let last = 0; for (let t = K.run0; t < 29; t += 1 / 480) { const g = Math.floor(gaitPhase(t) * 2); if (g > last) { last = g; steps.push(+t.toFixed(3)); } }
  const om = []; for (let t = 0; t < 29.4; t += 0.05) om.push(+wheelOmega(t).toFixed(3));
  console.log("SFXT", JSON.stringify({ K, T, SLOWK, cracks: WHIP.cracks.map((c) => +c.t.toFixed(3)), steps, om, omDt: 0.05, wheelR: WHEEL.r, beltR: [BELT.r1, BELT.r2] })); }
H.frame("Now you know", async (t) => {
  const st = storyT(t);
  const inRoom = (t >= K.dive1 && t < K.out0 + 0.25) || (t >= K.faster - 0.08 && t < K.ping - 0.05);
  MAN.root.visible = OUT.visible = PH.visible = !inRoom; ROOM.visible = CB.root.visible = HAM.group.visible = inRoom; CB.hat.visible = inRoom;
  for (const s of PUFFS) s.visible = false; ARCS.forEach((a) => (a.visible = false));
  if (inRoom) {
    lightRoom(); const heel = cowboyAt(st); WHIP.update(st, () => heel); hamsterAt(st); machinesAt(st); debris(st);
    puff(st, K.punch, W(RW - 0.05, PRONG.y, PRONG.z), 10, 0.5, 0.35, 0, 0xc4d4da, 1.6, V(-1, 0, 0));
    if (st > K.crack1 - 0.01 && st < K.crack1 + 1.2) puff(st, K.crack1, CR1.p, 4, 0.1, 0.12, 10, 0xffffff, 0.6);
    if (st > K.crack2 - 0.01 && st < K.crack2 + 1.2) puff(st, K.crack2, CR2.p, 4, 0.1, 0.12, 14, 0xffffff, 0.6);
  } else { lightOutside(); WHIP.mesh.visible = WHIP.handle.visible = false; manAt(t); }
  GEN.xray.value = 0; GEN.inner.forEach((o) => (o.visible = false)); GEN.castM.depthWrite = true;
  CG.k.value = 0; CG.t.value = t;

  // Cameras follow the reference film's framing (owner, v2): one dollhouse view into the open-fronted room, full-body cowboy at a
  // constant ~3.3 m, the hamster followed low from behind, the wheel and dynamo in medium shots, the phone held in hand. No face close-ups.
  const fwC = V(Math.sin(0.45), 0, Math.cos(0.45));
  // ======== S1 outside: close on the hand pushing the charger into the socket (side-front, socket height)
  if (t < K.dive0) {
    { const k = smooth(clamp(t / K.plug)); H.look(V(-0.2, OUTLET.y + 0.07, 0.3).lerp(S1B, k), CHG.position.clone().lerp(V(0.02, OUTLET.y + 0.012, 0.02), 0.35 + 0.65 * k), lerp(42, 40, k)); }   // the charger is in frame from the first frame   // from his left: the hand is behind the charger, fingers on its flanks
    if (t > K.plug) H.look(S1B, V(0.02, OUTLET.y + 0.012, 0.02), 40);
    dof(camFocus(OUTLET), 0.0009, 0.008);
  }
  // ======== S2 the dive: straight at the charger, into the gap between it and the plate → black
  else if (t < K.dive1) {
    const k = prog(t, K.dive0, K.dive1), e = k * k * k;
    const tgt = V(0.026, OUTLET.y + 0.0194, 0.002);
    const p = S1B.clone().lerp(tgt.clone().add(V(0.004, 0.0, 0.006)), e);
    H.look(p, tgt.clone().add(V(-0.01, 0, -0.05)).lerp(tgt, 1 - e), lerp(40, 70, e)); H.cam.rotateZ(e * 1.2);
    H.trail.enabled = true; H.trailSteps = 3; H.flash(t, K.dive1, 1.0, 9, "#000"); MAN.root.visible = false;   // his arm would cross the lens
  }
  // ======== S3 reveal: from outside the cut-open wall into the room (brick edge below), the blades punch in at the right
  else if (t < K.punch + 0.15) {
    H.move(t, K.dive1, K.punch + 0.15, [W(1.25, 2.0, 4.6), W(1.7, 1.25, -0.7), 50], [W(0.95, 1.75, 3.4), W(1.8, 1.35, -0.6), 50]);
    H.flash(t, K.dive1, 1.0, 6, "#000");
  }
  // ======== S4 the cowboy wakes and stands: front, full body, ~3.3 m (as the reference)
  else if (t < K.crack1 - 1.05) {
    const c = W(-1.25, 0, -1.25), up = smooth(clamp((t - T.standA) / (T.standB - T.standA)));
    const p0 = c.clone().addScaledVector(fwC, 3.15).add(V(0.05, 1.5, 0)), p1 = c.clone().addScaledVector(fwC, 3.35).add(V(0.1, 1.6, 0));
    H.look(p0.lerp(p1, up), c.clone().addScaledVector(fwC, 0.25).add(V(0, lerp(0.78, 1.0, up), 0)), 46); dof(camFocus(c), 0.0005, 0.006);
  }
  // ======== S5–S6 the whip: wide from behind the sleeping hamster, cowboy full body, the loop and the crack in frame (slow motion)
  else if (t < K.slow1) {
    H.move(t, K.crack1 - 1.05, K.slow1, [W(1.0, 1.3, 3.25), W(-0.5, 1.25, -0.4), 60], [W(0.88, 1.25, 3.0), W(-0.5, 1.22, -0.45), 59]);
    if (t >= K.slow0) { crackFX(st, CR1, H.cam.position); H.flash(t, K.crack1Screen, 0.45, 10); }
    dof(camFocus(W(-0.6, 1, -0.6)), 0.0005, 0.006);
  }
  // ======== S7 the shout, the hamster jumps awake in the foreground
  else if (t < K.turn + 0.12) {
    H.move(t, K.slow1, K.turn + 0.12, [W(0.88, 1.25, 3.0), W(-0.45, 1.15, -0.45), 58], [W(0.8, 1.05, 2.75), W(-0.3, 0.95, -0.3), 55]);
    dof(camFocus(HAM.group.position), 0.0006, 0.006);
  }
  // ======== S8 the dash + leap into the wheel: low, behind the hamster, the wheel face-on ahead
  else if (t < K.jump0 + 0.12) {
    const d = FRONT.clone().sub(RUGP).setY(0).normalize(), hp = HAM.group.position.clone(), wc = W(WHEEL.c.x, WHEEL.c.y, WHEEL.c.z);
    const k = smooth(clamp((t - K.run0) / (K.jump0 + 0.12 - K.run0)));
    H.look(hp.clone().addScaledVector(d, -lerp(1.3, 1.45, k)).addScaledVector(V(-d.z, 0, d.x), 1.1).add(V(0, lerp(0.7, 0.75, k), 0)), hp.clone().addScaledVector(d, 0.35).add(V(0, 0.1, 0)).lerp(wc.clone().add(V(0, -0.6, 0)), 0.15 + 0.3 * k), 52);
    dof(camFocus(hp), 0.0006, 0.007);
  }
  // ======== S9 running in the wheel: front three-quarter medium, then back to the side view with the rug in the foreground
  else if (t < K.gen0) {
    const wc = W(WHEEL.c.x, WHEEL.c.y, WHEEL.c.z), hp = HAM.group.position.clone(), k = prog(t, K.jump0 + 0.12, K.gen0);
    if (k < 0.45) H.move(t, K.jump0 + 0.12, lerp(K.jump0 + 0.12, K.gen0, 0.45), [wc.clone().add(V(-0.75, -0.35, 2.0)), hp.clone().add(V(0.1, 0.05, 0)), 44], [wc.clone().add(V(-0.65, -0.4, 1.8)), hp.clone().add(V(0.1, 0.05, 0)), 42]);
    else H.move(t, lerp(K.jump0 + 0.12, K.gen0, 0.45), K.gen0, [W(-0.3, 1.15, 2.0), W(1.3, 0.75, -1.0), 46], [W(-0.15, 1.1, 1.85), W(1.45, 0.7, -1.05), 46]);
    dof(camFocus(hp), 0.0005, 0.006);
  }
  // ======== S10 along the belt to the dynamo → x-ray: the rotor's magnets spinning inside copper coils
  else if (t < K.pipe0) {
    const g = GEN.g.getWorldPosition(V()), k = prog(t, K.gen0, K.pipe0);
    H.move(t, K.gen0, K.pipe0, [W(0.85, 0.95, 0.9), W(1.6, 0.75, -1.2), 46], [W(1.15, 0.85, -0.15), g.clone().add(V(0, 0.08, 0)), 44]);
    const xk = smooth(clamp((k - 0.35) / 0.25)); GEN.xray.value = xk; GEN.inner.forEach((o) => (o.visible = xk > 0.02)); GEN.castM.depthWrite = xk < 0.5;
    if (xk > 0.5) { const tm = g.clone().add(V(0, 0.36, 0.05)); arc(0, g.clone().add(V(0.1, 0.18, 0.1)), tm, t, 0.04, 0.003); arc(1, g.clone().add(V(-0.1, 0.15, -0.1)), tm, t + 0.5, 0.04, 0.003); }
    dof(camFocus(g), 0.0005, 0.006);
  }
  // ======== S11 the current races up the copper pipe to the blades
  else if (t < K.out0) {
    const k = prog(t, K.pipe0, K.out0), u = 0.22 + 0.78 * clamp(smooth(k) * 1.15, 0, 1); const p = PIPE.curve.getPointAt(u).add(RO);
    const cp = W(lerp(RW - 1.75, RW - 1.5, smooth(k)), lerp(1.3, 1.55, smooth(k)), lerp(0.5, 0.3, smooth(k))); H.look(cp, p.clone().lerp(W(PRONG.x, PRONG.y, PRONG.z), 0.35), 48); dof(camFocus(p), 0.0007, 0.008);
    if (k > 0.75) arc(2, W(RW - 0.08, PRONG.y + 0.05, PRONG.z - 0.12), W(RW - 0.3, PRONG.y, PRONG.z - 0.09), t, 0.05, 0.004);
  }
  // ======== S12 into the blades: the camera corkscrews through the wall
  else if (t < K.out0 + 0.25) {
    const k = prog(t, K.out0, K.out0 + 0.25); const p = W(RW - 0.6 + k * 0.5, PRONG.y, PRONG.z + 0.09);
    H.look(p, W(RW + 1, PRONG.y, PRONG.z + 0.09), 70); H.cam.rotateZ(k * Math.PI); H.flash(t, K.out0 + 0.25, 1, 8, "#fff"); H.trail.enabled = true; H.trailSteps = 3;
  }
  // ======== S13 outside again: low on the floor, the pulse runs out of the charger and along the cable toward the kneeling man
  else if (t < K.phone0) {
    const k = prog(t, K.out0 + 0.25, K.phone0); CG.k.value = 0.02 + smooth(k) * 1.0;
    const cp = CABLE.curve ? CABLE.curve.getPointAt(clamp(CG.k.value, 0, 1)) : OUTLET.clone();
    const roll = Math.PI * (1 - smooth(clamp(k / 0.35)));
    H.look(V(-0.5, 0.46, 0.62).lerp(V(-0.42, 0.55, 0.75), smooth(k)), cp.clone().lerp(V(0.05, 0.4, 0.2), 0.5), 44); H.cam.rotateZ(roll); H.flash(t, K.out0 + 0.25, 1, 6, "#fff");
    dof(camFocus(cp), 0.0012, 0.012);
  }
  // ======== S14 the phone held in his hand, front on (hand and fingers in frame): 25 % … still 25 %
  else if (t < K.faster - 0.08) {
    CG.k.value = 1; const ph = phoneAt(t); const dir = ph.eye.clone().sub(ph.p).normalize();
    H.move(t, K.phone0, K.faster, [ph.p.clone().addScaledVector(dir, 0.27).add(V(0, 0.01, 0)), ph.p.clone().add(V(0, -0.035, 0)), 50], [ph.p.clone().addScaledVector(dir, 0.24).add(V(0, 0.01, 0)), ph.p.clone().add(V(0, -0.035, 0)), 50]);   // his view: phone and the hand holding it
    drawScreen(25, 0, t); dof(camFocus(ph.p), 0.0009, 0.01);
  }
  // ======== S15 crack 2 (wide, as S5), then the hamster sprints in the wheel (medium), sparks at the dynamo
  else if (t < K.ping - 0.05) {
    if (t < K.crack2 + 0.45) { H.move(t, K.faster - 0.08, K.crack2 + 0.45, [W(1.0, 1.3, 3.25), W(-0.5, 1.25, -0.4), 60], [W(0.9, 1.28, 3.1), W(-0.5, 1.22, -0.45), 59]); crackFX(st, CR2, H.cam.position); }
    else { const hp = HAM.group.position.clone(), wc = W(WHEEL.c.x, WHEEL.c.y, WHEEL.c.z); H.move(t, K.crack2 + 0.45, K.ping, [wc.clone().add(V(-0.7, -0.38, 1.95)), hp.clone().add(V(0.1, 0.05, 0)), 44], [wc.clone().add(V(-0.6, -0.42, 1.75)), hp.clone().add(V(0.1, 0.05, 0)), 42]); dof(camFocus(hp), 0.0005, 0.006);
      const g = GEN.g.getWorldPosition(V()); arc(0, g.clone().add(V(0, 0.3, 0.2)), g.clone().add(V(0.2, 0.55, 0.3)), t, 0.06); arc(1, g.clone().add(V(-0.1, 0.28, 0.25)), g.clone().add(V(-0.3, 0.5, 0.35)), t + 0.3, 0.06); }
  }
  // ======== S16 the payoff: 26 % (ping), phone in hand
  else {
    CG.k.value = 1; const ph = phoneAt(t); const dir = ph.eye.clone().sub(ph.p).normalize();
    H.look(ph.p.clone().addScaledVector(dir, 0.24).add(V(0, 0.01, 0)), ph.p.clone().add(V(0, -0.035, 0)), 50); const g = smooth(clamp((t - K.ping) / 0.15)) * (1 - smooth(clamp((t - K.ping - 0.6) / 0.6)));
    drawScreen(t < K.ping ? 25 : 26, g, t); dof(camFocus(ph.p), 0.0009, 0.01);
  }
  if (window.DBG) for (const d of window.DBG) { const [k, ...a] = d.split(","); const n = a.map(Number);
    if (k === "cam") { H.look(V(n[0], n[1], n[2]), V(n[3], n[4], n[5]), n[6] || 40); H.bokeh.enabled = false; }
    if (k === "rcam") { H.look(W(n[0], n[1], n[2]), W(n[3], n[4], n[5]), n[6] || 40); H.bokeh.enabled = false; }
    if (k === "hroll") HROLL = n[0];
    if (k === "jaw") { const j = CB.bones["Bip01 MJaw"]; console.log("JAW", j && j.rotation.toArray().map(x=>+x.toFixed?.(3)||x)); j.rotateZ(-n[0]); CB.root.updateMatrixWorld(true); }
    if (k === "face") { const hd = CB.wpos("Bip01 Head"); const fw = V(Math.sin(0.45), 0, Math.cos(0.45)); H.look(hd.clone().addScaledVector(fw, 0.7).add(V(0, 0.05, 0)), hd.clone().add(V(0, 0.08, 0)), 30); H.bokeh.enabled = false; } }
});
