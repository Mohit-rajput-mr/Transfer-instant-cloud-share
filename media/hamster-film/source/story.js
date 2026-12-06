// THE HAMSTER IN THE WALL — story. Times come from the voice (vo/lines.json) and the physics (the whip's cracks).
import { THREE, H, RoundedBoxGeometry } from "./kit/hd.js";
import { loadAvatar } from "./kit/humans.js";
import { OUT, OUTLET, CHG, cableTo, CABLE, RO, ROOM, R, RL, WHEEL, GEN, BELT, PIPE, BLADES, PRONG, RUG, RW, RD1, RH, CUT, loadRoomProps, TEXP } from "./set.js";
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
// body bob from the footfalls: trot = two dips per stride (each diagonal pair's mid-stance), bound = one lift per stride (flight
// after the hind push-off, until the fronts land)
function gaitHop(a, b, D) { const tr = 0.5 + 0.5 * Math.cos(4 * Math.PI * (a - D / 2) + Math.PI), bd = 0.5 + 0.5 * Math.cos(2 * Math.PI * (a - (D + 0.5) / 2)); return lerp(tr * 0.012, bd * 0.032, b); }
function hamsterAt(t) {
  const U = HAM.U, g = HAM.group; U.uT.value = t; U.uBreath.value = t * (t < K.crack1 ? 0.9 : 2.2);
  let p = RUGP.clone(), q = qYaw(NOSE0), hop = 0;
  U.uRun.value = 0; U.uBound.value = 0; U.uDuty.value = 0.6; U.uRear.value = 0; U.uCrouch.value = 0; U.uYaw.value = 0; U.uPitch.value = 0; U.uLid.value = 0; U.uLag.value.set(0, 0, 0);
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
    U.uRun.value = smooth(clamp((t - K.run0) / 0.15)); U.uBound.value = 0.8; U.uDuty.value = 0.45; hop = gaitHop(gaitPhase(t), 0.8, 0.45) * 1.1; U.uLag.value.set(-0.02, 0.006, 0);
  } else if (t < K.jump1) { // leap over the rim into the wheel
    const k = clamp((t - K.jump0) / (K.jump1 - K.jump0)); const iw = inWheel(0.18);
    p = FRONT.clone().lerp(iw.p, smooth(k)); p.y += Math.sin(k * Math.PI) * 0.42; q = qYaw(Math.atan2(-(FRONT.z - RUGP.z), FRONT.x - RUGP.x)).slerp(iw.q, smooth(k));
    U.uRun.value = 0.4; U.uRear.value = 0.35 * Math.sin(k * Math.PI);
  } else { // running in the wheel
    const om = wheelOmega(t), phi = 0.1 + 0.11 * clamp(om / 1.7) + 0.1 * clamp((om - 1.7) / 1.9); const iw = inWheel(phi); p = iw.p; q = iw.q;
    U.uRun.value = clamp(om / 0.8); const gb = clamp((om - 1.4) / 1.8); U.uBound.value = gb; U.uDuty.value = lerp(0.6, 0.4, gb); hop = gaitHop(gaitPhase(t), gb, U.uDuty.value) * U.uRun.value;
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
  const pk = clamp((t - K.plug) / 0.07); BLADES.visible = t > K.plug - 0.02; BLADES.position.copy(PRONG).add(V(-0.38 * (1 - pk), 0, 0));   // in with the plug (as the reference)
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
function debris(t) { const a = t - K.plug; CHUNKS.visible = a > 0 && a < 3; if (!CHUNKS.visible) return; const m4 = new THREE.Matrix4(), q = new THREE.Quaternion();
  for (let i = 0; i < 40; i++) { const v = V((1.2 + rr(i) * 2.2), 0.4 + rr(i + 9) * 1.8, (rr(i + 3) - 0.5) * 2.2), s = 0.5 + rr(i + 5) * 1.4;
    const p0 = W(-RW + 0.02, PRONG.y + (rr(i + 7) - 0.5) * 0.3, PRONG.z + (rr(i + 8) - 0.5) * 0.3); let tt = a, p = p0.clone().addScaledVector(v, tt); p.y -= 4.9 * tt * tt;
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
const MANP = V(0.36, 0, 0.62), MANYAW = -1.75;   // on the camera side, off frame left: the side camera sees only his arm (as the reference)
const chgAt = (t) => { const k = smooth(clamp((t - 0.2) / (K.plug - 0.2))); const p0 = V(0.025, OUTLET.y - 0.004, 0.07), p1 = V(0, OUTLET.y + 0.0194 + 0.006, -0.009);
  const p = p0.clone().lerp(p1, k); p.z = lerp(p0.z, p1.z, smooth(clamp((t - 0.2) / (K.plug - 0.2)))) ; if (t > K.plug) p.copy(p1).add(V(0, 0, -0.0005 * Math.exp(-(t - K.plug) * 30))); return p; };
let PHONE = { p: V(), q: new THREE.Quaternion(), eye: V() };
const phoneAt = () => PHONE;
const dbgN2 = (k, d) => { const e = window.DBG?.find((x) => x.startsWith(k + ",")); return e ? +e.slice(k.length + 1) : d; };
// hand measurements (world): finger line, palm normal (the side the fingers curl to), fingertips, pinch point
const tipOf = (P, sd, f) => { const a = P.wpos(`Bip01 ${sd} Finger${f}1`), b = P.wpos(`Bip01 ${sd} Finger${f}2`); return b.clone().addScaledVector(b.clone().sub(a), 0.9); };
// true fingertip: run along the DISTAL bone's own axis (tipOf extends the middle segment, which overshoots a curled finger)
const tipTrue = (P, sd, f) => { const a = P.wpos(`Bip01 ${sd} Finger${f}1`), b = P.wpos(`Bip01 ${sd} Finger${f}2`), L = b.distanceTo(a);
  const ax = V(1, 0, 0).applyQuaternion(P.bones[`Bip01 ${sd} Finger${f}2`].getWorldQuaternion(new THREE.Quaternion())); if (ax.dot(b.clone().sub(a)) < 0) ax.negate(); return b.clone().addScaledVector(ax, L * 0.85); };
const fingerTips = (P) => ({ i: tipOf(P, "R", 1), m: tipOf(P, "R", 2), th: tipOf(P, "R", 0) });
const pinchPoint = (P) => { const f = fingerTips(P); return f.i.clone().add(f.m).multiplyScalar(0.5).lerp(f.th, 0.5); };
let PALMSIGN = 0;
function handFrame(P) {
  const h = P.wpos("Bip01 R Hand"), F = P.wpos("Bip01 R Finger2").sub(h).normalize(), L = P.wpos("Bip01 R Finger1").sub(P.wpos("Bip01 R Finger4")).normalize();
  const N = F.clone().cross(L).normalize();
  if (!PALMSIGN) { const t0 = tipOf(P, "R", 2); grip(P, "R", 0.8); const t1 = tipOf(P, "R", 2); grip(P, "R", -0.8); PALMSIGN = Math.sign(t1.sub(t0).dot(N)) || 1; }
  N.multiplyScalar(PALMSIGN); N.addScaledVector(F, -N.dot(F)).normalize(); return { F, N };
}
// THE GRASP (owner: "hand on the charger looks wrong"). Grasp research (Cutkosky / Feix taxonomies) and the reference agree:
// plugging in a small charger is a PALMAR PINCH — thumb pad flat on the top face, index pad under the bottom face, middle,
// ring and little fingers tucked progressively tighter under it, wrist straight behind the charger in the push direction.
// Every finger joint is posed on its own (MCP / PIP / DIP and the thumb's CMC opposition), solved against the charger's real
// faces from measured bone positions: pads ON the faces, no joint inside the body (4 × 4 × 3 cm + 7 mm of finger flesh).
const FBONES = []; for (let f = 0; f < 5; f++) for (const j of ["", "1", "2"]) FBONES.push(`Bip01 R Finger${f}${j}`);
let GRIP = {"fx":0.98,"fy":-2.406,"nx":0.525,"ny":-0.879,"nz":0.886,"ki":0.63,"km":0.828,"kr":0.759,"t0x":0.372,"t0y":0.493,"t0z":-0.671,"t1":0.245};   // optimiseGrip (DBG=opt): palmar pinch, thumb on top, index under
function setFingers(P, g, open = 0) {
  const k = 1 - open, rY = (b, a) => { const x = P.bones[b]; if (x) x.rotateY(a); };
  [[1, g.ki], [2, g.km], [3, g.kr], [4, g.kr * 1.08]].forEach(([f, c]) => { rY(`Bip01 R Finger${f}`, -c * 0.9 * k); rY(`Bip01 R Finger${f}1`, -c * 1.15 * k); rY(`Bip01 R Finger${f}2`, -c * 0.75 * k); });
  const t0 = P.bones["Bip01 R Finger0"]; if (t0) { t0.rotateX(g.t0x * k); t0.rotateY(g.t0y * k); t0.rotateZ(g.t0z * k); }
  rY("Bip01 R Finger01", -g.t1 * k); rY("Bip01 R Finger02", -g.t1 * 0.8 * k);
  P.root.updateMatrixWorld(true);
}
function poseHand(P, c, body, g, rel = 0) {
  const base = FBONES.map((n) => P.bones[n]?.quaternion.clone());
  const reset = () => FBONES.forEach((n, i) => base[i] && P.bones[n].quaternion.copy(base[i]));
  const pinchAt = body.clone().add(V(0, 0, 0.004));
  const Fd = V(g.fx, g.fy, -1).normalize(), Nd = V(g.nx, g.ny, g.nz); Nd.addScaledVector(Fd, -Nd.dot(Fd)).normalize();
  let hT = pinchAt.clone().addScaledVector(Fd, -0.09), pin;
  for (let it = 0; it < 4; it++) {
    reset(); P.ik("R", "arm", hT.clone().lerp(c.clone().add(V(0.3, 0.12, 0.38)), rel), V(1, -0.3, 0.5));
    const hb = P.bones["Bip01 R Hand"]; P.root.updateMatrixWorld(true);
    const fr = handFrame(P), wq = hb.getWorldQuaternion(new THREE.Quaternion());
    const Ld = Nd.clone().cross(Fd).normalize(), Mcur = new THREE.Matrix4().makeBasis(fr.F, fr.N.clone().cross(fr.F).normalize(), fr.N), Mdes = new THREE.Matrix4().makeBasis(Fd, Ld, Nd);
    const rq = new THREE.Quaternion().setFromRotationMatrix(Mdes.multiply(Mcur.transpose()));
    const nq = new THREE.Quaternion().slerpQuaternions(wq, rq.multiply(wq), 1 - rel), pq = hb.parent.getWorldQuaternion(new THREE.Quaternion()); hb.quaternion.copy(pq.invert().multiply(nq)); P.root.updateMatrixWorld(true);
    setFingers(P, g, 0.6 * rel); pin = pinchPoint(P);
    if (rel > 0 || it === 3) break;
    hT.add(pinchAt.clone().sub(pin));
  }
  return pin;
}
const SNAP = [];
function graspCost(P, c, body, g) {
  for (const [b, q] of SNAP) b.quaternion.copy(q); P.root.updateMatrixWorld(true);
  poseHand(P, c, body, g); const rel = (p) => p.clone().sub(body), f = fingerTips(P);
  const i = rel(f.i), m = rel(f.m), th = rel(f.th), r = rel(tipOf(P, "R", 3));
  const thDir = P.wpos("Bip01 R Finger02").sub(P.wpos("Bip01 R Finger01")).normalize();
  let e = 0;
  e += (th.y - 0.023) ** 2 * 6 + (th.x) ** 2 + (th.z + 0.002) ** 2;          // thumb pad ON the top face, mid-length
  { const j = rel(P.wpos("Bip01 R Finger02")); e += 2 * (j.y - 0.026) ** 2; }   // the thumb lies flat along the top (its last joint low too)
  e += (i.y + 0.023) ** 2 * 6 + (i.x) ** 2 + (i.z - 0.0) ** 2;               // index pad under the bottom face
  e += 0.5 * ((m.y + 0.034) ** 2 + (m.z - 0.012) ** 2 + (m.x + 0.0) ** 2);   // middle tucked under, just behind
  e += 0.3 * ((r.y + 0.04) ** 2 + (r.z - 0.03) ** 2);                        // ring further back
  e += 0.0004 * (1 + thDir.z) ** 2;                                         // thumb lies along the top, pointing at the wall
  for (const n of FBONES.concat(["Bip01 R Hand"])) { if (!P.bones[n]) continue; const p = rel(P.wpos(n));
    const d = Math.min(0.027 - Math.abs(p.x), 0.027 - Math.abs(p.y), 0.022 - Math.abs(p.z)); if (d > 0) e += 6 * d * d; }
  for (const n of [1, 2, 0]) { const p = rel(tipOf(P, "R", n)); const d = Math.min(0.026 - Math.abs(p.x), 0.026 - Math.abs(p.y), 0.021 - Math.abs(p.z)); if (d > 0) e += 6 * d * d; }
  // natural limits: no finger hyper-extension
  for (const k of ["ki", "km", "kr"]) if (g[k] < 0) e += g[k] ** 2 * 0.01;
  if (g.log) console.log("COST", JSON.stringify({ th: th.toArray().map((v) => +v.toFixed(3)), i: i.toArray().map((v) => +v.toFixed(3)), m: m.toArray().map((v) => +v.toFixed(3)), r: r.toArray().map((v) => +v.toFixed(3)), thDirZ: +thDir.z.toFixed(2), e }));
  return e;
}
function optimiseGrip(P, c, body) {
  const keys = Object.keys(GRIP), rng = { fx: [-0.8, 0.8], fy: [-0.8, 0.6], nx: [-1, 1], ny: [-1, 1], nz: [-1, 1], ki: [0, 1.2], km: [0, 1.4], kr: [0.3, 1.6], t0x: [-1.6, 1.6], t0y: [-1.6, 1.6], t0z: [-1.6, 1.6], t1: [-0.8, 1.2] };
  SNAP.length = 0; for (const b of Object.values(P.bones)) SNAP.push([b, b.quaternion.clone()]);
  let seed = 3; const R = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  let best = { ...GRIP }, bc = graspCost(P, c, body, best);
  for (let n = 0; n < 4000; n++) { const g = Object.fromEntries(keys.map((k) => [k, rng[k][0] + R() * (rng[k][1] - rng[k][0])])); const e = graspCost(P, c, body, g); if (e < bc) { bc = e; best = g; } }
  for (let s = 0.25; s > 0.004; s *= 0.75) for (let r = 0; r < 3; r++) for (const k of keys) for (const d of [-s, s]) { const g = { ...best, [k]: best[k] + d }; const e = graspCost(P, c, body, g); if (e < bc) { bc = e; best = g; } }
  graspCost(P, c, body, { ...best, log: 1 });
  for (const [b, q] of SNAP) b.quaternion.copy(q); P.root.updateMatrixWorld(true);
  GRIP = best; console.log("OPTGRIP", JSON.stringify(Object.fromEntries(Object.entries(best).map(([k, v]) => [k, +v.toFixed(3)]))), "cost", bc.toExponential(2));
}
// THE PHONE HOLD (owner: "phone grabbing hand looks glitchy"). Phone-grip studies (Le et al. 2016/2018 finger placement on
// the back of the device; Xiao & Liu grip-posture clusters; Hoober's "cradle") agree on the common one-handed hold: the phone
// lies across the fingers with the palm behind its lower half, the thumb along the near (left) edge, index on the back, middle
// and ring tips curling round the far (right) edge, little finger under the lower corner. Solved like the charger pinch,
// in the phone's own frame (so it holds wherever the phone goes): wrist offset, hand frame, every finger joint, thumb CMC.
const LBONES = []; for (let f = 0; f < 5; f++) for (const j of ["", "1", "2"]) LBONES.push(`Bip01 L Finger${f}${j}`);
let PALML = 0;
function handFrameL(P) {
  const h = P.wpos("Bip01 L Hand"), F = P.wpos("Bip01 L Finger2").sub(h).normalize(), L = P.wpos("Bip01 L Finger1").sub(P.wpos("Bip01 L Finger4")).normalize();
  const N = F.clone().cross(L).normalize();
  if (!PALML) { const t0 = tipOf(P, "L", 2); grip(P, "L", 0.8); const t1 = tipOf(P, "L", 2); grip(P, "L", -0.8); PALML = Math.sign(t1.sub(t0).dot(N)) || 1; }
  N.multiplyScalar(PALML); N.addScaledVector(F, -N.dot(F)).normalize(); return { F, N };
}
let PGRIP = {"hx":-0.061,"hy":-0.081,"hz":-0.033,"fx":0.29,"fy":0.634,"fz":0.065,"nx":0.313,"ny":0.954,"nz":-0.655,"ki":0.621,"km":0.759,"kr":0.73,"kp":1.048,"t0x":-1.163,"t0y":0.781,"t0z":0.979,"t1":1.23};
function poseHandPhone(P, ph, g) {
  const L = (x, y, z) => V(x, y, z).applyQuaternion(ph.q), base = LBONES.map((n) => P.bones[n]?.quaternion.clone());
  LBONES.forEach((n, i) => base[i] && P.bones[n].quaternion.copy(base[i]));
  P.ik("L", "arm", ph.p.clone().add(L(g.hx, g.hy, g.hz)), V(1, -0.6, -0.2));
  const hb = P.bones["Bip01 L Hand"]; P.root.updateMatrixWorld(true);
  const Fd = L(g.fx, g.fy, g.fz).normalize(), Nd = L(g.nx, g.ny, g.nz); Nd.addScaledVector(Fd, -Nd.dot(Fd)).normalize();
  const fr = handFrameL(P), wq = hb.getWorldQuaternion(new THREE.Quaternion()), Ld = Nd.clone().cross(Fd).normalize();
  const Mcur = new THREE.Matrix4().makeBasis(fr.F, fr.N.clone().cross(fr.F).normalize(), fr.N), Mdes = new THREE.Matrix4().makeBasis(Fd, Ld, Nd);
  const nq = new THREE.Quaternion().setFromRotationMatrix(Mdes.multiply(Mcur.transpose())).multiply(wq), pq = hb.parent.getWorldQuaternion(new THREE.Quaternion());
  hb.quaternion.copy(pq.invert().multiply(nq)); P.root.updateMatrixWorld(true);
  const rY = (b, a) => { const x = P.bones[b]; if (x) x.rotateY(a); };
  [[1, g.ki], [2, g.km], [3, g.kr], [4, g.kp]].forEach(([f, c]) => { rY(`Bip01 L Finger${f}`, -c * 0.9); rY(`Bip01 L Finger${f}1`, -c * 1.15); rY(`Bip01 L Finger${f}2`, -c * 0.75); });
  const t0 = P.bones["Bip01 L Finger0"]; if (t0) { t0.rotateX(g.t0x); t0.rotateY(g.t0y); t0.rotateZ(g.t0z); }
  rY("Bip01 L Finger01", -g.t1); rY("Bip01 L Finger02", -g.t1 * 0.8); P.root.updateMatrixWorld(true);
}
const PHW = 0.0358, PHH = 0.0738, PHT = 0.0039, FL = 0.0075;   // phone half-sizes; finger flesh radius
function phoneCost(P, ph, g, log) {
  for (const [b, q] of SNAP) b.quaternion.copy(q); P.root.updateMatrixWorld(true);
  poseHandPhone(P, ph, g); const qi = ph.q.clone().invert(), loc = (p) => p.clone().sub(ph.p).applyQuaternion(qi);
  const T = (f) => loc(tipTrue(P, "L", f)), th = T(0), i = T(1), m = T(2), r = T(3), l = T(4);
  let e = 0;
  e += 3 * ((th.x + PHW + FL) ** 2 + (th.y + 0.005) ** 2 * 0.3 + (th.z - 0.002) ** 2);     // thumb pad on the near edge
  e += 3 * ((i.z + PHT + FL) ** 2 + (i.x - 0.005) ** 2 * 0.3 + (i.y - 0.005) ** 2 * 0.3);   // index on the back
  e += 3 * ((m.x - PHW - FL) ** 2 + (m.z + 0.001) ** 2 + (m.y + 0.015) ** 2 * 0.3);         // middle round the far edge
  e += 3 * ((r.x - PHW - FL) ** 2 + (r.z + 0.001) ** 2 + (r.y + 0.035) ** 2 * 0.3);         // ring round the far edge, lower
  e += 2 * ((l.x - PHW + 0.006) ** 2 + (l.z + PHT + FL) ** 2 + (l.y + 0.058) ** 2 * 0.5);   // little finger behind the lower corner
  const pts = LBONES.concat(["Bip01 L Hand"]).filter((n) => P.bones[n]).map((n) => loc(P.wpos(n))).concat([th, i, m, r, l]);
  for (const p of pts) { const d = Math.min(PHW + FL - Math.abs(p.x), PHH + FL - Math.abs(p.y), PHT + FL - Math.abs(p.z)); if (d > 0) e += 10 * d * d; }
  const hnd = loc(P.wpos("Bip01 L Hand")); if (hnd.z > -0.01) e += 2 * (hnd.z + 0.01) ** 2;   // palm stays behind the phone
  if (hnd.y > -0.03) e += 2 * (hnd.y + 0.03) ** 2;                                            // …and low (it holds the lower half)
  // the phone RESTS in the hand: knuckles (finger roots) and the first finger segments against its back, left half
  for (const f of [1, 2, 3, 4]) { const k = loc(P.wpos(`Bip01 L Finger${f}`)), p = loc(P.wpos(`Bip01 L Finger${f}1`));
    e += 2 * (k.z + PHT + 0.013) ** 2 + 0.5 * Math.max(0, k.x + 0.012) ** 2 + 2 * (p.z + PHT + FL) ** 2; }
  for (const k of ["ki", "km", "kr", "kp"]) if (g[k] < 0) e += 0.01 * g[k] ** 2;
  if (log) console.log("PCOST", JSON.stringify({ th, i, m, r, l, hnd }, (k, v) => (typeof v === "number" ? +v.toFixed(3) : v)), e);
  return e;
}
function optimisePhone(P, ph) {
  const keys = Object.keys(PGRIP), rng = { hx: [-0.12, 0.03], hy: [-0.16, 0.0], hz: [-0.1, 0.0], fx: [-1, 1], fy: [-1, 1], fz: [-1, 1], nx: [-1, 1], ny: [-1, 1], nz: [-1, 1],
    ki: [0, 1.4], km: [0, 1.4], kr: [0, 1.5], kp: [0, 1.6], t0x: [-1.6, 1.6], t0y: [-1.6, 1.6], t0z: [-1.6, 1.6], t1: [-0.8, 1.2] };
  SNAP.length = 0; for (const b of Object.values(P.bones)) SNAP.push([b, b.quaternion.clone()]);
  let seed = 5; const R = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  let best = { ...PGRIP }, bc = phoneCost(P, ph, best);
  for (let n = 0; n < 15000; n++) { const g = Object.fromEntries(keys.map((k) => [k, rng[k][0] + R() * (rng[k][1] - rng[k][0])])); const e = phoneCost(P, ph, g); if (e < bc) { bc = e; best = g; } }
  for (let s = 0.2; s > 0.002; s *= 0.75) for (let r = 0; r < 3; r++) for (const k of keys) for (const d of [-s, s]) { const sc = /^h/.test(k) ? 0.15 : 1; const g = { ...best, [k]: best[k] + d * sc }; const e = phoneCost(P, ph, g); if (e < bc) { bc = e; best = g; } }
  phoneCost(P, ph, best, 1); for (const [b, q] of SNAP) b.quaternion.copy(q); P.root.updateMatrixWorld(true);
  PGRIP = best; console.log("OPTPHONE", JSON.stringify(Object.fromEntries(Object.entries(best).map(([k, v]) => [k, +v.toFixed(3)]))), "cost", bc.toExponential(2));
}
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
  // right hand on the charger: a fingertip pinch at its back half (index + middle on top, thumb under), as the reference.
  // The hand is posed from MEASURED bone positions (finger line, palm normal, real fingertip pinch point), not guessed axes,
  // so the fingers close on the charger's faces instead of passing through it.
  const rel = smooth(clamp((t - (K.plug + 0.04)) / 0.24));   // once it clicks in, the hand lets go and drops back
  const body = c.clone().add(V(0, 0, 0.031));
  P.gripAxis = "y"; P.gripSign = 1;   // this rig curls its fingers about local Y
  if (window.DBG?.includes("opt") && !window.__opt) { window.__opt = 1; optimiseGrip(P, c, body); }
  poseHand(P, c, body, GRIP, rel);
  if (window.DBG) { const f = fingerTips(P); console.log("GRIP", t.toFixed(2), "idx-thumb", f.i.distanceTo(f.th).toFixed(4), "idxTip-body", f.i.clone().sub(body).toArray().map((v) => v.toFixed(3)), "thTip-body", f.th.clone().sub(body).toArray().map((v) => v.toFixed(3))); }
  CHG.position.copy(c);   // the hand reaches the charger's path exactly (pinch solved), so the charger keeps its path
  // the phone in his left hand: in front of his chest, screen up toward his eyes; raised for the POV shots
  P.root.updateMatrixWorld(true); const head = P.wpos("Bip01 Head"), rq = P.root.getWorldQuaternion(new THREE.Quaternion());
  const raise = smooth(clamp((t - (K.phone0 - 0.5)) / 0.5)) * (1 - 0) ;
  const loc = V(0.1, lerp(-0.5, -0.28, raise), lerp(0.26, 0.3, raise)).applyQuaternion(rq);
  const pp = head.clone().add(loc), eye = head.clone().add(V(0.02, 0.06, 0.1).applyQuaternion(rq));
  // lookAt points the phone's −z at the eye: flip so the screen (+z) faces him; keep the long side upright on screen
  PHONE = { p: pp, q: new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(eye, pp, V(0, 1, 0).applyQuaternion(rq))), eye };
  if (window.DBG) console.log("PHONE", t.toFixed(2), pp.toArray().map((v) => v.toFixed(2)), "head", head.toArray().map((v) => v.toFixed(2)));
  const ph = PHONE; PH.position.copy(ph.p); PH.quaternion.copy(ph.q);
  P.gripAxis = "y"; P.gripSign = 1;
  if (window.DBG?.includes("optphone") && !window.__optp) { window.__optp = 1; optimisePhone(P, ph); }
  poseHandPhone(P, ph, PGRIP);   // the researched one-handed hold, solved against the phone's faces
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

// ---------------------------------------------------------------- the cutaway opening (reference 0.2–2.7 s)
// The hand pushes the plug in from screen-left; the wall is cut open right of the socket and the tiny room sleeps in its section.
// The room is rendered through CUT.win with a camera mapped by the cut's scale k (same view, k× the distance), so the portal is
// exact; once the window fills the frame the camera simply IS that room camera and flies on into the room — one continuous shot.
const PK = CUT.k, RC = W(0, RH / 2, RD1), QROT = new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), -Math.PI / 2);
const o2r = (p) => { const d = p.clone().sub(CUT.c); return RC.clone().add(V(-d.z, d.y, d.x).multiplyScalar(PK)); };   // outside → room (world)
const r2o = (p) => { const d = p.clone().sub(RC).divideScalar(PK); return CUT.c.clone().add(V(d.z, d.y, -d.x)); };
const PRT = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 }); { const v = H.r.getDrawingBufferSize(new THREE.Vector2()); PRT.setSize(v.x, v.y); }
CUT.win.material = new THREE.ShaderMaterial({ uniforms: { tMap: { value: PRT.texture }, uRes: { value: new THREE.Vector2(PRT.width, PRT.height) } },
  vertexShader: `void main(){ gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: `uniform sampler2D tMap; uniform vec2 uRes; void main(){ gl_FragColor = texture2D(tMap, gl_FragCoord.xy / uRes); }` });
const PCAM = new THREE.PerspectiveCamera(40, 1, 0.05, 400), CLIP = [new THREE.Plane(V(0, 0, -1), RO.z + RD1 + 0.002)];   // nothing in front of the opening
const fwC = V(Math.sin(0.45), 0, Math.cos(0.45)), CHAIRP = W(-1.25, 0, -1.25);
const S4P0 = CHAIRP.clone().addScaledVector(fwC, 3.15).add(V(0.05, 1.5, 0)), S4T0 = CHAIRP.clone().addScaledVector(fwC, 0.25).add(V(0, 0.78, 0));
K.dive0 = K.plug + 0.55; K.open1 = K.punch + 0.15;
const FACE1 = 0.85;   // the face shot, then the side plug shot
const OPA = [V(0.44, 0.352, 0.13), V(0.0, 0.335, 0.07), 40], OPB = [V(0.42, 0.345, 0.075), V(0.0, 0.335, 0.035), 40], OPB2 = [V(0.40, 0.343, 0.07), V(0.0, 0.335, 0.03), 40];
const OPC = [V(0.4, 0.336, -0.035), V(0.0, 0.333, -0.075), 40];
const pose = (A, B, k) => [A[0].clone().lerp(B[0], k), A[1].clone().lerp(B[1], k), lerp(A[2], B[2], k)];
/** the opening camera at t: { p, tg, fov, room } — room: p/tg are in the room (world) and the window fills the frame */
function openCam(t) {
  if (t < K.dive0) { const P = t < FACE1 + 0.5 ? pose(OPA, OPB, smooth(clamp((t - FACE1) / 0.5))) : t < K.plug + 0.1 ? pose(OPB, OPB2, prog(t, FACE1 + 0.5, K.plug + 0.1)) : pose(OPB2, OPC, smooth(prog(t, K.plug + 0.1, K.dive0)));
    return { p: P[0], tg: P[1], fov: P[2], room: false }; }
  const u = prog(t, K.dive0, K.open1), e = u * u * (3 - 2 * u) * 0.35 + u * 0.65, a = 5.5, f = (Math.exp(-a * e) - Math.exp(-a)) / (1 - Math.exp(-a));   // distance shrinks exponentially: a steady push in
  const S = o2r(OPC[0]), St = o2r(OPC[1]); const p = S4P0.clone().lerp(S, f), tg = S4T0.clone().lerp(St, 1 - smooth(u)), fov = lerp(40, 46, smooth(u));
  // does the window fill the frame? (all four frustum corners land inside the room's open front)
  PCAM.position.copy(p); PCAM.lookAt(tg); PCAM.fov = fov; PCAM.aspect = H.cam.aspect; PCAM.updateProjectionMatrix(); PCAM.updateMatrixWorld(true);
  let inside = p.z - RO.z < RD1;
  if (!inside) { inside = true; for (const [x, y] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const d = V(x, y, 0.5).unproject(PCAM).sub(p); const s = (RO.z + RD1 - p.z) / d.z; const q = p.clone().addScaledVector(d, s);
    if (!(s > 0 && Math.abs(q.x - RO.x) < RW && q.y - RO.y > 0 && q.y - RO.y < RH)) inside = false; } }
  return inside ? { p, tg, fov, room: true } : { p: r2o(p), tg: r2o(tg), fov, room: false };
}
for (let tt = K.dive0; tt < K.open1; tt += 0.005) if (openCam(tt).room) { K.dive1 = tt; break; }
/** draw the room into the portal (the room at story time st, its lights), seen from the outside camera mapped into the room */
function portal(st) {
  const vis = [OUT.visible, MAN.root.visible, PH.visible]; OUT.visible = MAN.root.visible = PH.visible = false; ROOM.visible = CB.root.visible = HAM.group.visible = CB.hat.visible = true;
  roomAt(st);
  H.cam.updateMatrixWorld(true); PCAM.position.copy(o2r(H.cam.position)); PCAM.quaternion.copy(QROT).multiply(H.cam.quaternion); PCAM.fov = H.cam.fov; PCAM.aspect = H.cam.aspect; PCAM.updateProjectionMatrix();
  H.r.clippingPlanes = CLIP; H.r.setRenderTarget(PRT); H.r.clear(); H.r.render(H.scene, PCAM); H.r.setRenderTarget(null); H.r.clippingPlanes = [];
  [OUT.visible, MAN.root.visible, PH.visible] = vis; ROOM.visible = CB.root.visible = HAM.group.visible = CB.hat.visible = false; WHIP.mesh.visible = WHIP.handle.visible = false;
  for (const s of PUFFS) s.visible = false; CHUNKS.visible = false; lightOutside();
}
function roomAt(st) {
  lightRoom(); const heel = cowboyAt(st); WHIP.update(st, () => heel); hamsterAt(st); machinesAt(st); debris(st);
  puff(st, K.plug, W(-RW + 0.05, PRONG.y, PRONG.z), 10, 0.5, 0.35, 0, 0xc4d4da, 1.6, V(1, 0, 0));
  if (st > K.crack1 - 0.01 && st < K.crack1 + 1.2) puff(st, K.crack1, CR1.p, 4, 0.1, 0.12, 10, 0xffffff, 0.6);
  if (st > K.crack2 - 0.01 && st < K.crack2 + 1.2) puff(st, K.crack2, CR2.p, 4, 0.1, 0.12, 14, 0xffffff, 0.6);
}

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
  const st = storyT(t); H.r.clippingPlanes = [];
  const inRoom = (t >= K.dive1 && t < K.out0 + 0.25) || (t >= K.faster - 0.08 && t < K.ping - 0.05);
  MAN.root.visible = OUT.visible = PH.visible = !inRoom; ROOM.visible = CB.root.visible = HAM.group.visible = inRoom; CB.hat.visible = inRoom;
  for (const s of PUFFS) s.visible = false; ARCS.forEach((a) => (a.visible = false));
  if (inRoom) roomAt(st);
  else { lightOutside(); WHIP.mesh.visible = WHIP.handle.visible = false; manAt(t); }
  CUT.setOpen(t < K.open1); CUT.lamp.visible = t < K.open1;
  GEN.xray.value = 0; GEN.inner.forEach((o) => (o.visible = false)); GEN.castM.depthWrite = true;
  CG.k.value = 0; CG.t.value = t;

  // Cameras follow the reference film's framing (owner, v2): one dollhouse view into the open-fronted room, full-body cowboy at a
  // constant ~3.3 m, the hamster followed low from behind, the wheel and dynamo in medium shots, the phone held in hand. No face close-ups.
  // ======== S1–S3 one shot (as the reference): the hand pushes the plug in from the left, the cut wall with the sleeping room on
  // the right; the blades click through its left wall; the camera pans to the room and flies in to the cowboy
  if (t < K.open1) {
    const o = openCam(t); H.look(o.p, o.tg, o.fov);
    if (t < FACE1) {   // owner v2e: open on HIS face first — crouched at the socket, the charger in hand (medium close-up, slow push)
      const hd = MAN.wpos("Bip01 Head"), fw = V(Math.sin(MANYAW), 0, Math.cos(MANYAW)), sd = V(-fw.z, 0, fw.x), k = smooth(clamp(t / FACE1));
      const cp = hd.clone().addScaledVector(fw, lerp(dbgN2("fd", 0.62), dbgN2("fd", 0.62) - 0.08, k)).addScaledVector(sd, dbgN2("fs", 0.18)).add(V(0, dbgN2("fy", -0.06), 0));
      H.look(cp, hd.clone().add(V(0, dbgN2("ty", -0.05), 0)).addScaledVector(sd, dbgN2("ts", -0.05)), 38); dof(camFocus(hd), 0.0006, 0.006);
    }
    // (no global clip plane once the camera is inside: it would also clip the post-processing quads → black frames)
    const cu = window.DBG?.find((d) => d.startsWith("cu,")); if (cu) { const az = +cu.slice(3), b = CHG.position.clone().add(V(0, 0, 0.05)); H.look(b.clone().add(V(Math.sin(az) * 0.22, 0.04, Math.cos(az) * 0.22)), b, 40); }   // debug: grasp close-up from azimuth az
    if (!o.room) { portal(st); if (t < K.dive0) dof(camFocus(V(0.0, 0.335, lerp(0.04, -0.06, prog(t, K.plug, K.dive0)))), 0.0008, 0.006); }
  }
  // ======== S4 the cowboy wakes and stands: front, full body, ~3.3 m (as the reference)
  else if (t < K.crack1 - 1.05) {
    const c = CHAIRP, up = smooth(clamp((t - T.standA) / (T.standB - T.standA)));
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
    const cp = W(lerp(-RW + 1.75, -RW + 1.5, smooth(k)), lerp(1.3, 1.55, smooth(k)), lerp(0.5, 0.3, smooth(k))); H.look(cp, p.clone().lerp(W(PRONG.x, PRONG.y, PRONG.z), 0.35), 48); dof(camFocus(p), 0.0007, 0.008);
    if (k > 0.75) arc(2, W(-RW + 0.08, PRONG.y + 0.05, PRONG.z - 0.12), W(-RW + 0.3, PRONG.y, PRONG.z - 0.09), t, 0.05, 0.004);
  }
  // ======== S12 into the blades: the camera corkscrews through the wall
  else if (t < K.out0 + 0.25) {
    const k = prog(t, K.out0, K.out0 + 0.25); const p = W(-RW + 0.6 - k * 0.5, PRONG.y, PRONG.z + 0.09);
    H.look(p, W(-RW - 1, PRONG.y, PRONG.z + 0.09), 70); H.cam.rotateZ(k * Math.PI); H.flash(t, K.out0 + 0.25, 1, 8, "#fff"); H.trail.enabled = true; H.trailSteps = 3;
  }
  // ======== S13 outside again: low on the floor, the pulse runs out of the charger and along the cable toward the kneeling man
  else if (t < K.phone0) {
    const k = prog(t, K.out0 + 0.25, K.phone0); CG.k.value = 0.02 + smooth(k) * 1.0;
    const cp = CABLE.curve ? CABLE.curve.getPointAt(clamp(CG.k.value, 0, 1)) : OUTLET.clone();
    const roll = Math.PI * (1 - smooth(clamp(k / 0.35)));
    H.look(V(-0.62, 0.48, 0.8).lerp(V(-0.52, 0.56, 0.92), smooth(k)), cp.clone().lerp(V(0.15, 0.42, 0.35), 0.5), 42);   // from in front of him: socket, cable, the kneeling man H.cam.rotateZ(roll); H.flash(t, K.out0 + 0.25, 1, 6, "#fff");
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
  { const cu = window.DBG?.find((d) => d.startsWith("hcu,")); if (cu) { const [az, rr] = cu.slice(4).split(",").map(Number), b = HAM.group.position.clone(), d = V(Math.sin(az), 0, Math.cos(az)).applyQuaternion(HAM.group.quaternion); H.look(b.clone().addScaledVector(d, rr || 0.9).add(V(0, 0.05, 0)), b, 40); H.bokeh.enabled = false; } }   // debug: hamster gait close-up
  { const cu = window.DBG?.find((d) => d.startsWith("cuph,")); if (cu) { const az = +cu.slice(5), b = PH.position.clone(); MAN.root.visible = OUT.visible = PH.visible = true; H.look(b.clone().add(V(Math.sin(az) * 0.32, 0.05, Math.cos(az) * 0.32)), b, 40); H.bokeh.enabled = false; } }   // debug: phone-hold close-up
  if (window.DBG) for (const d of window.DBG) { const [k, ...a] = d.split(","); const n = a.map(Number);
    if (k === "cam") { H.look(V(n[0], n[1], n[2]), V(n[3], n[4], n[5]), n[6] || 40); H.bokeh.enabled = false; }
    if (k === "rcam") { H.look(W(n[0], n[1], n[2]), W(n[3], n[4], n[5]), n[6] || 40); H.bokeh.enabled = false; }
    if (k === "hroll") HROLL = n[0];
    if (k === "jaw") { const j = CB.bones["Bip01 MJaw"]; console.log("JAW", j && j.rotation.toArray().map(x=>+x.toFixed?.(3)||x)); j.rotateZ(-n[0]); CB.root.updateMatrixWorld(true); }
    if (k === "face") { const hd = CB.wpos("Bip01 Head"); const fw = V(Math.sin(0.45), 0, Math.cos(0.45)); H.look(hd.clone().addScaledVector(fw, 0.7).add(V(0, 0.05, 0)), hd.clone().add(V(0, 0.08, 0)), 30); H.bokeh.enabled = false; } }
});
