// HOW A HOLE ON A BEACH BECOMES A TSUNAMI TOWER — the owner's reference (63.6 s, 19 lines) word for word and in order, plus our
// own true lines in between (REFERENCE_FILM_RULES §7). Owner brief ../OWNER_BRIEF.md · plan ../PLAN.md.
// PEOPLE MOVE BY MOTION CAPTURE ONLY (owner: "hand motion, running and the rest as close to real human body physics"):
//   Rocketbox avatars (MIT) · Rocketbox mocap (MIT) · CMU Graphics Lab mocap (retargeted) · feet planted by two-bone IK on the
//   real ground (pit, hill, slopes, ramp) · run cycles played at the speed their feet really travel (no sliding).
import { THREE, H } from "./kit/hd.js";
import { HTEXP } from "./kit/humans.js";
import { U, PIT, HILL, TOWER, sandH, waterH, sunFocus, parts, puff, hash, SAND, WATER, TEXP } from "./world.js";
import { TG, G0, LV, HALF, SOLID, OPEN, RAMP, HOUSE, LADDER, solidState, openState, rampReveal, onRamp, RAMP_SLOPE, CONCU, columnWorld } from "./tower.js";
import { WORKER, DAD, MOM, KID, PEOPLE, C, pose, face, yawTo, along, SPADE, BUCKET, RADIO, BOATS, CARS, JUNK, CRAB, crabPose, FISH, fishAt, BLANKET, holdSpade, holdBucket } from "./cast.js";
import { SG, SEC, sectionState, SEC_LABELS } from "./section.js";
const { V, clamp, lerp, smooth, out, win, prog, at, end, fr, move, look, callout, callouts, title, hudEl, hudShow, flash } = H;
const scene = H.scene;
await Promise.all([...TEXP, ...HTEXP]);

// =====================================================================================================================
// TIMING — every shot hangs on the voice lines (vo/lines.json)
// =====================================================================================================================
const A = (k) => at(k);
const T = {
  tub: A("r1") + 2.7, pour: A("r2"), scramble: A("r2") + 1.1, out: A("r2") + 2.9,
  sea: A("a1"), up: A("r3"), heap: fr("r3", 0.4), climb: fr("r3", 0.74), see: A("r4"), flee: A("r4") + 1.5, race: A("a2"), melt: fr("a2", 0.55),
  build: A("r5"), hit: A("r6"), crack: A("r6") + 1.8, burst: A("r6") + 2.9, cube: A("a3"), open: A("r7"), tower: A("r8"), scour: fr("r8", 0.4), scour2: A("a4"),
  piles: A("r9"), junk: A("r10"), round: A("r11"), warn: A("r12"), ladder: fr("r12", 0.4), ramp: A("r13"), runUp: fr("r13", 0.33), house: A("r14"), plus: A("r15"),
  drain: A("r16"), runNow: fr("r16", 0.58), coming: A("a7"), through: A("r17"), roof: A("r18"), congr: A("r19"), end: A("end"),
};
window.T = T;

// =====================================================================================================================
// MOTION DATA measured from the mocap itself
// =====================================================================================================================
const DIG = C.W.dig, D0 = 0.8, D1 = DIG.dur - 0.5, DL = D1 - D0;
const digLoop = (x) => D0 + (((x - D0) % DL) + DL) % DL;              // the clean part of the take, looped
// when does the spade come up (right hand at its highest above the pelvis)? that is when the sand leaves the blade
const THROWS = [];
{ const ys = []; for (let tc = D0; tc < D1; tc += 1 / 30) { WORKER.root.position.set(0, 0, 0); WORKER.root.rotation.set(0, 0, 0); WORKER.root.updateMatrixWorld(true);
    WORKER.play([[DIG, tc, 1]]); ys.push([tc, WORKER.wpos("Bip01 R Hand").y]); }
  for (let i = 2; i < ys.length - 2; i++) if (ys[i][1] > 1.15 && ys[i][1] >= ys[i - 1][1] && ys[i][1] >= ys[i + 1][1] && ys[i][1] > ys[i - 2][1] && ys[i][1] > ys[i + 2][1] && (!THROWS.length || ys[i][0] - THROWS.at(-1) > 0.6)) THROWS.push(ys[i][0]); }
window.THROWS = THROWS;
// run cycles: the speed (m/s) at which each clip's feet travel, so the body moves at exactly that speed
const PK = { W: WORKER, D: DAD, M: MOM, K: KID };
for (const k in PK) for (const c of ["run", "runN", "walk"]) if (C[k][c]) PK[k].cycleSpeed(C[k][c]);
window.SPEEDS = Object.fromEntries(Object.keys(PK).map((k) => [k, ["run", "runN", "walk"].map((c) => +C[k][c].speed.toFixed(2))]));
/** move a person along a path at speed v (m/s), stride matched: clip time = distance ÷ the clip's own foot speed */
function runAlong(P, clip, path, t, t0, v, opt = {}) { const a = along(path, t, t0, v); const s = Math.max(0, (t - t0) * v);
  pose(P, V(a.p.x, sandH(a.p.x, a.p.z), a.p.z), opt.yaw ?? a.yaw, [[clip, (opt.phase || 0) + s / clip.speed, 1]], { ground: opt.ground || sandH }); return a; }
/** the wall-clock times at which a looped dig (clip time = digLoop(t·rate + off)) throws sand */
function throwTimes(rate, off, t0, t1) { const out = []; for (const th of THROWS) for (let r = -2; r < 12; r++) { const x = th + DL * r; const tt = (x - off) / rate; if (tt >= t0 && tt < t1) out.push(tt); } return out; }



// =====================================================================================================================
// OVERLAYS
// =====================================================================================================================
callouts({ cTub: ["A bathtub", "#7fd6ff", "you're in the hole"], cYou: ["You", "#ffd36a", ""], cWater: ["The water", "#7fd6ff", "faster"], cSand: ["Loose sand", "#f1d9a6", ""],
  cClay: ["Hard clay", "#c99a7a", ""], cScour: ["Scour", "#ff9a7a", "sand dug out"], cPile: ["Long pile", "#d9dde2", "down into the clay"], cHouse: ["3-story house", "#f4e3c4", "about 10 m"],
  cEmpty: ["Empty on purpose", "#9fe8c0", ""], cBlank: ["Blanket", "#ff8f7a", ""], cRadio: ["Radio", "#cfd8e0", ""], cCrab: ["Crab", "#ff9a6a", "climbed up too"],
  cFloor: ["Open ground floor", "#9fe8c0", ""], cRamp: ["Wide ramp", "#ffd36a", ""], cMelt: ["Loose sand", "#f1d9a6", "melts into the water"] });
const pill = (s) => `<div style="display:inline-block;padding:12px 22px;border-radius:30px;background:rgba(8,10,16,.72);border:1.5px solid rgba(255,255,255,.25);font:700 26px M;letter-spacing:.14em;color:#e8edf2">${s}</div>`;
const center = (h) => `<div style="width:1080px;text-align:center">${h}</div>`;
const card = (a, b, c = "#fff", id = "") => `<div style="width:1080px;text-align:center"><div style="display:inline-block;padding:18px 30px;border-radius:22px;background:rgba(8,10,16,.78);border:1.5px solid rgba(255,255,255,.2)"><div style="font:700 24px M;letter-spacing:.16em;color:#aab3bd">${a}</div><div ${id ? `id="${id}"` : ""} style="font:900 64px D;font-stretch:112%;color:${c};margin-top:6px">${b}</div></div></div>`;
hudEl("minutes", card("THE SEA KEEPS COMING IN", "0 MIN", "#7fd6ff", "minN"), { left: "0px", top: "170px" });
hudEl("down", card("HIDE DOWN", "✗", "#ff7a6a"), { left: "0px", top: "170px" });
hudEl("upc", card("GO UP", "↑ ✓", "#8fe36a"), { left: "0px", top: "170px" });
hudEl("tonne", card("1 m³ OF SEAWATER", "≈ 1 TONNE", "#7fd6ff"), { left: "0px", top: "170px" });
hudEl("cut", center(pill("CUTAWAY")), { left: "0px", top: "1500px" });
hudEl("warn", card("TSUNAMI WARNING · TIME LEFT", "15:00", "#ff8a6a", "warnN"), { left: "0px", top: "170px" });
hudEl("plus", card("ROOF ABOVE THE BIGGEST PREDICTED WAVE", "+30%", "#ffd36a"), { left: "0px", top: "170px" });
hudEl("drain", card("THE SEA PULLED BACK", "RUN UP!", "#ff8a6a"), { left: "0px", top: "170px" });

// dashed height lines for r15 (3D, beside the tower)
function dashLine(color) { const m = new THREE.ShaderMaterial({ transparent: true, depthTest: false, uniforms: { uC: { value: new THREE.Color(color) }, uK: { value: 1 } },
  vertexShader: "varying float vX; void main(){ vX = position.x; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
  fragmentShader: "uniform vec3 uC; uniform float uK; varying float vX; void main(){ if (fract(vX * 1.2) > 0.6) discard; gl_FragColor = vec4(uC, uK); }" });
  const l = new THREE.Mesh(new THREE.BoxGeometry(22, 0.12, 0.12, 200, 1, 1), m); l.renderOrder = 30; l.visible = false; scene.add(l); return l; }
const LINE9 = dashLine(0x7fd6ff), LINE12 = dashLine(0xffd36a);
H.callouts({ cBig: ["Biggest predicted wave", "#7fd6ff", ""], cRoof: ["Roof", "#ffd36a", "30% higher"] });
// a 1 m cube of seawater (a3)
const CUBE = new THREE.Group(); scene.add(CUBE); CUBE.visible = false;
{ const m = new THREE.MeshPhysicalMaterial({ color: 0x4fb0c8, transparent: true, opacity: 0.55, roughness: 0.05, clearcoat: 1, metalness: 0, depthWrite: false });
  const b = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), m); b.position.y = 0.5; CUBE.add(b); b.renderOrder = 4;
  const e = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1)), new THREE.LineBasicMaterial({ color: 0xe8fbff })); e.position.y = 0.5; CUBE.add(e); }

// =====================================================================================================================
// HELPERS
// =====================================================================================================================
const COLW = columnWorld();
const tw = (x, y, z) => V(TOWER.x + x, G0 + y, TOWER.z + z);           // tower-relative point (y from the pad)
function setU(o) { for (const k in o) U[k].value = o[k]; }
function reset() {
  setU({ uPit: 0, uPitRim: 0, uPitFill: -9, uPitW: -9, uHill: 0, uWash: 0, uFront: -900, uSurge: 0, uFrontW: 3, uDraw: 0, uFlow: 0, uSeaAmp: 1, uWet: 0, uDark: 0, uTowerOn: 0 });
  for (const c of U.uCols.value) c.w = 0;
  for (const P of PEOPLE) P.root.visible = false;
  for (const o of [SPADE, BUCKET, RADIO, CRAB, FISH, BLANKET, CUBE, HOUSE, LADDER, LINE9, LINE12, ...BOATS, ...CARS, ...JUNK.map((j) => j.o)]) o.visible = false;
  TG.visible = false; SOLID.visible = false; OPEN.visible = false; RAMP.visible = false; SG.visible = false; SAND.visible = true; WATER.visible = true;
  CONCU.uBuild.value = 99; CONCU.uWetLine.value = -9; CONCU.uFresh.value = 0; rampReveal(1); openState({ round: 0, piles: 0 }); solidState(0, {});
}
const floodAt = (d) => G0 + d;                                          // absolute water level for a flood d metres deep at the tower
function wakes(on, r = 0.35) { COLW.forEach((c, i) => U.uCols.value[i].set(c.x, c.z, r, on ? 1 : 0)); }
function tower(round = 1) { U.uTowerOn.value = 1; TG.visible = true; OPEN.visible = true; openState({ round }); }
// debris carried by the flood (r10, r11, r17): boats, cars and junk on lanes; square columns stop what hits them, round ones shed it
const ITEMS = [...BOATS.map((o, i) => ({ o, w: 1.0, lane: [-4.1, 3.9, 6.8][i], d: 1.6 + i * 3.5, kind: "boat" })), ...CARS.map((o, i) => ({ o, w: 0.9, lane: [0.25, -6.6][i], d: 0.2 + i * 4.5, kind: "car" })),
  ...JUNK.slice(0, 16).map((j, i) => ({ o: j.o, w: 0.3, lane: (hash(i * 3.1) - 0.5) * 15, d: hash(i * 5.7) * 14, kind: j.k }))];
// cues for the sound design (beach_sfx.py): shot times, the dig take's throws, the moments boats/cars hit square columns
window.CUES = () => { const hits = new Set(); for (const it of ITEMS) it.hitT = 0;
  for (let t = T.junk; t < T.round; t += 1 / 30) for (const [it] of debris(t, T.junk + 0.3, { v: 4.6, round: 0 })) if (it.w > 0.5) hits.add(+it.hitT.toFixed(2));
  return { T, dig1: throwTimes(1.0, 1.4, 0, T.tub), dig2: throwTimes(2.4, 1.0 - T.heap * 2.4, T.heap, T.climb), hits: [...hits].sort((a, b) => a - b) }; };
window.ITEMS = ITEMS; window.CAST = { WORKER, DAD, MOM, KID, C };
function debris(t, t0, { v = 4.5, round = 0, z0 = -7, n = 1 } = {}) {
  const hits = [];
  ITEMS.forEach((it, idx) => { if (it.w < 0.5 && idx % Math.max(1, Math.round(1 / n)) !== 0) return;
    let z = TOWER.z + z0 - it.d + (t - t0) * v, x = TOWER.x + it.lane; const o = it.o; o.visible = true;
    let rotY = it.kind === "boat" ? 0 : it.kind === "car" ? Math.PI / 2 * 0 : hash(it.d) * 6, tilt = 0;
    for (const c of COLW) { const dx = x - c.x, dz = c.z - z, reach = 0.55 + it.w * 0.75; if (Math.abs(dx) < reach && dz < 1.8 + it.w && dz > -0.6) {
        if (round < 0.5) { const zs = c.z - 1.15 - it.w * 0.9; if (z > zs) { if (!it.hitT) it.hitT = t0 + (zs - (TOWER.z + z0 - it.d)) / v; z = zs; rotY += (dx > 0 ? 1 : -1) * 0.3 * clamp(t - it.hitT); tilt = 0.12; hits.push([it, c]); } }
        else { const push = (reach - Math.abs(dx)) * clamp((1.8 + it.w - dz) / 1.4); x += Math.sign(dx || 0.01) * push; rotY += Math.sign(dx || 1) * 0.25 * clamp(1 - Math.abs(dz)); } } }
    const y = Math.max(waterH(x, z, t), sandH(x, z)) + (it.kind === "car" ? -0.6 : it.kind === "boat" ? -0.3 : -0.12) + Math.sin(t * 2 + it.d) * 0.05;
    o.position.set(x, y, z); o.rotation.set(tilt + Math.sin(t * 1.3 + it.d) * 0.05, rotY, Math.sin(t * 1.1 + it.d) * 0.07); });
  return hits;
}
/** swept along by the flood: a real ducking take, body low in the water, head above the surface, splashing */
function swept(P, p, t, k) { p.y = Math.max(waterH(p.x, p.z, t) - 1.25, sandH(p.x, p.z)); pose(P, p, Math.PI * 0.55 + Math.sin(k * 1.3) * 0.5, [[C.W.duck, 1.0 + k * 0.8, 1]]); face(P, { jaw: 0.6 });
  puff(t, t - 0.35, V(p.x, waterH(p.x, p.z, t) + 0.1, p.z), V(0, 1, 0.3), 16, { speed: 2.2, spread: 1.5, size: 0.08, col: [0.93, 0.95, 0.97], seed: Math.floor(t * 8), life: 0.6, g: 6 }); }
/** chips knocked off a square column when something slams in, plus a splash */
function chips(t, t0, p, seed) { puff(t, t0, p, V(0, 0.5, -1), 26, { spread: 1.2, speed: 4.5, size: 0.07, col: [0.75, 0.74, 0.72], seed, life: 1.1 }); puff(t, t0, p, V(0, 1, -0.6), 40, { spread: 1.6, speed: 3.5, size: 0.12, col: [0.95, 0.97, 0.98], seed: seed + 50, life: 0.9, g: 6 }); }

// =====================================================================================================================
// THE FILM
// =====================================================================================================================
H.frame("", async (t) => {
  reset(); U.uTime.value = t; parts.begin(); let focus = V(0, 0, 8), fsize = 14;

  if (t < T.pour) { // ---------------- r1: digging a hole to hide; out at sea the tsunami is coming ----------------
    const k = prog(t, 0, T.tub);
    setU({ uPit: lerp(0.4, 1.1, smooth(k)) + (t > T.tub ? 0.15 : 0), uPitRim: lerp(0.35, 1, smooth(k)), uFront: -175 + t * 5, uSurge: 9.5, uFrontW: 8, uDark: 0.12 });
    const wp = V(PIT.x, 0, PIT.z + 0.1); wp.y = sandH(wp.x, wp.z);
    if (t < T.tub) { const rate = 1.0, off = 1.4;
      pose(WORKER, wp, Math.PI + 0.35, [[DIG, digLoop(t * rate + off), 1]], { ground: sandH, plant: true }); holdSpade(WORKER);
      const fwd = V(Math.sin(Math.PI + 0.35), 0, Math.cos(Math.PI + 0.35)), side = V(fwd.z, 0, -fwd.x);
      for (const tt of throwTimes(rate, off, -2, T.tub)) puff(t, tt, wp.clone().add(V(0, 1.0, 0)).addScaledVector(side, -0.3), side.clone().multiplyScalar(-0.8).add(V(0, 1.0, 0)).addScaledVector(fwd, -0.5), 45, { speed: 3.0, spread: 0.45, size: 0.05, col: [0.82, 0.72, 0.55], seed: Math.round(tt * 10), life: 1.0 });
      move(t, 0, T.tub, [V(PIT.x + 1.0, 2.7, PIT.z + 4.4), V(PIT.x - 0.2, 0.0, PIT.z - 1.6), 46], [V(PIT.x + 0.7, 2.3, PIT.z + 3.7), V(PIT.x - 0.2, 0.2, PIT.z - 2.0), 44], 1);
    } else {
      pose(WORKER, wp, Math.PI * 0.85, [[C.W.crouch, t, 1]], { ground: sandH, plant: true }); face(WORKER, { jaw: 0.2 });
      SPADE.visible = true; SPADE.position.set(PIT.x + 1.5, sandH(PIT.x + 1.5, PIT.z + 0.3) + 0.05, PIT.z + 0.3); SPADE.rotation.set(Math.PI / 2, 0, 0.4);
      move(t, T.tub, T.pour, [V(PIT.x + 0.4, 3.4, PIT.z + 4.6), V(PIT.x, 0, PIT.z - 0.2), 40], [V(PIT.x + 0.2, 2.8, PIT.z + 3.8), V(PIT.x, -0.2, PIT.z), 38], 0.5);
      callout("cTub", t, T.tub + 0.2, T.pour + 0.2, V(PIT.x + 0.9, sandH(PIT.x + 0.9, PIT.z) + 0.1, PIT.z), 720, 520);
    }
    focus = V(PIT.x, 0, PIT.z); fsize = 6;
  } else if (t < T.sea) { // ---------------- r2: the first wave pours in, fills it to the top, he barely scrambles out ----------------
    const fz = lerp(-14, 30, prog(t, T.pour, T.pour + 4.4)); const fill = smooth(prog(t, T.pour + 0.9, T.out - 0.2));
    setU({ uPit: 1.25, uPitRim: 1, uFront: fz, uSurge: 0.95, uFrontW: 2.5, uFlow: 1.2, uPitW: lerp(-1.1, 0.55, fill), uWet: 1, uDark: 0.1 });
    const floor = sandH(PIT.x, PIT.z + 0.1), rim = V(PIT.x, 0, PIT.z + 1.9); rim.y = sandH(rim.x, rim.z);
    if (t < T.scramble) { pose(WORKER, V(PIT.x, floor, PIT.z + 0.1), Math.PI * 0.9, [[C.W.scared, 1.0 + (t - T.pour) * 1.2, 1]], { ground: sandH, plant: true }); face(WORKER, { jaw: 0.7 }); }
    else if (t < T.out) { const k = smooth(prog(t, T.scramble, T.out)); const p = V(PIT.x, lerp(floor - 0.2, rim.y - 0.1, k), lerp(PIT.z + 0.4, rim.z - 0.2, k));
      pose(WORKER, p, 0, [[C.W.ladder, 1.2 + (t - T.scramble) * 1.8, 1]]); face(WORKER, { jaw: 0.5 }); }
    else { const p = V(rim.x, rim.y, rim.z + 0.6 + (t - T.out) * 0.3); pose(WORKER, p, 0.3, [[C.W.nerv, t - T.out + 0.5, 1]], { ground: sandH, plant: true }); }
    puff(t, T.pour + 1.0, V(PIT.x, 0.5, PIT.z - 1.2), V(0, 1, 0.8), 70, { speed: 3.5, spread: 1.4, size: 0.09, col: [0.92, 0.95, 0.96], seed: 3, g: 6, life: 1.2 });
    if (t < T.out) move(t, T.pour, T.out, [V(PIT.x + 3.4, 3.2, PIT.z + 3.4), V(PIT.x, -0.4, PIT.z - 0.4), 44], [V(PIT.x + 3.6, 2.8, PIT.z + 4.0), V(PIT.x, -0.1, PIT.z + 0.8), 44], 1.4);
    else move(t, T.out, T.sea, [V(PIT.x + 1.8, 1.7, PIT.z + 8.6), V(PIT.x, 0.5, PIT.z + 1.2), 42], [V(PIT.x + 2.4, 1.8, PIT.z + 9.0), V(PIT.x, 0.6, PIT.z + 1.6), 42], 0.5);
    focus = V(PIT.x, 0, PIT.z + 1); fsize = 7;
  } else if (t < T.up) { // ---------------- a1: not one wave — the whole sea rises and keeps pouring in for minutes ----------------
    const k = prog(t, T.sea, T.up);
    setU({ uFront: lerp(14, 70, k), uSurge: lerp(1.0, 2.2, smooth(k)), uFrontW: 6, uFlow: 1.0, uWet: 1, uPit: 1.25, uPitRim: 1, uPitW: 0.6, uDark: 0.12 });
    runAlong(WORKER, C.W.run, [V(PIT.x + 0.5, 0, PIT.z + 3), V(PIT.x + 3, 0, PIT.z + 80)], t, T.sea, C.W.run.speed * 1.3);
    move(t, T.sea, T.up, [V(9, 4.5, 4), V(0, 0, 18), 45], [V(30, 36, -18), V(0, 0, 26), 42], 0.4);
    hudShow("minutes", win(t, T.sea + 0.5, T.up, 0.4, 0.3)); H.$("minN").textContent = `${Math.round(lerp(0, 15, smooth(k)))} MIN`;
    focus = V(0, 0, 20); fsize = 30;
  } else if (t < T.see) { // ---------------- r3: you have to go up — shovel a tall hill and climb on top ----------------
    const hk = smooth(prog(t, T.heap, T.climb)); setU({ uHill: t < T.heap ? 0.0 : lerp(0.15, 3.3, hk) });
    if (t < T.heap) { // the flooded hole: no way down there; go up
      setU({ uPit: 1.25, uPitRim: 1, uPitW: 0.5, uWet: 1 }); const p = V(PIT.x + 1.0, 0, PIT.z + 2.4); p.y = sandH(p.x, p.z);
      pose(WORKER, p, Math.PI * 0.85, [[C.W.look, t - T.up + 1, 1]], { ground: sandH, plant: true });
      const k = smooth(prog(t, T.up + 1.3, T.heap)); look(V(PIT.x + 3.0, lerp(2.2, 1.2, k), PIT.z + 5.5), V(PIT.x + 0.4, lerp(-0.1, 4.5, k), PIT.z + lerp(0.6, 0, k)), 44);
      hudShow("down", win(t, T.up + 0.2, T.up + 1.5, 0.3, 0.3)); hudShow("upc", win(t, T.up + 1.6, T.heap, 0.3, 0.3));
      focus = V(PIT.x, 0, PIT.z); fsize = 7;
    } else if (t < T.climb) { // time-lapse: shovelling sand into a hill
      const wp = V(HILL.x - 3.1 - hk * 0.7, 0, HILL.z + 0.5); wp.y = sandH(wp.x, wp.z); const yaw = yawTo(wp, HILL) - 0.5; const rate = 2.4, off = 1.0 - T.heap * 2.4;
      pose(WORKER, wp, yaw, [[DIG, digLoop(t * rate + off), 1]], { ground: sandH, plant: true }); holdSpade(WORKER);
      const fwd = V(Math.sin(yaw), 0, Math.cos(yaw)), side = V(fwd.z, 0, -fwd.x);
      for (const tt of throwTimes(rate, off, T.heap - 1, T.climb)) puff(t, tt, wp.clone().add(V(0, 1.0, 0)).addScaledVector(side, -0.3), V(HILL.x - wp.x, 1.6, HILL.z - wp.z).normalize(), 40, { speed: 3.4, spread: 0.4, size: 0.05, col: [0.82, 0.72, 0.55], seed: Math.round(tt * 10), life: 0.8 });
      move(t, T.heap, T.climb, [V(HILL.x - 7.5, 2.4, HILL.z + 13), V(HILL.x - 2.0, 1.0, HILL.z + 0.3), 46], [V(HILL.x - 8.0, 3.0, HILL.z + 14), V(HILL.x - 1.8, 1.5, HILL.z + 0.3), 46], 1);
      focus = V(HILL.x, 1, HILL.z); fsize = 8;
    } else { // climbing to the top (walking mocap, feet planted on the slope by IK), then arms up
      SPADE.visible = true; SPADE.position.set(HILL.x - 3.6, sandH(HILL.x - 3.6, HILL.z + 0.6) + 0.05, HILL.z + 0.6); SPADE.rotation.set(Math.PI / 2, 0, 1.3);
      const start = V(HILL.x - 3.4, 0, HILL.z + 0.7), top = V(HILL.x, 0, HILL.z); top.y = sandH(top.x, top.z); const tUp = T.see - 1.1;
      if (t < tUp) { const v = Math.min(C.W.walk.speed, start.distanceTo(top) / (tUp - T.climb)); runAlong(WORKER, C.W.walk, [start, V(HILL.x, 0, HILL.z)], t, T.climb, v); }
      else pose(WORKER, top, Math.PI * 0.75, [[C.W.cheer, t - tUp + 0.2, 1]], { ground: sandH, plant: true });
      move(t, T.climb, T.see, [V(HILL.x - 2.6, 2.2, HILL.z + 10.5), V(HILL.x - 1.9, 1.6, HILL.z + 0.4), 46], [V(HILL.x - 0.8, 3.0, HILL.z + 11), V(HILL.x - 0.3, 3.2, HILL.z), 46], 1);
      focus = V(HILL.x, 2, HILL.z); fsize = 8;
    }
  } else if (t < T.race) { // ---------------- r4: the wave comes faster than you can run, and washes the hill away ----------------
    const fzV = 11, fz0 = -20, fz = fz0 + (t - T.see) * fzV; const wash = smooth(prog(fz, HILL.z - 3, HILL.z + 7));
    setU({ uHill: 3.3, uWash: wash, uFront: fz, uSurge: 3.6, uFrontW: 4, uFlow: 1.6, uWet: 1, uDark: 0.25 });
    const top = V(HILL.x, 0, HILL.z); top.y = sandH(top.x, top.z); const runV = C.W.run.speed * 1.3, path = [top, V(HILL.x + 0.6, 0, HILL.z + 40)];
    const tCatch = (top.z - runV * T.flee - fz0 + fzV * T.see) / (fzV - runV);   // the front (11 m/s) reaches the runner (~5 m/s)
    let pz = top.z;
    if (t < T.flee) { pose(WORKER, top, Math.PI, [[C.W.scared, 0.6 + (t - T.see), 1]], { ground: sandH, plant: true }); face(WORKER, { jaw: 0.9 }); }
    else if (t < tCatch) { const a = runAlong(WORKER, C.W.run, path, t, T.flee, runV); pz = a.p.z; face(WORKER, { jaw: 0.5 }); }
    else { const a = along(path, tCatch, T.flee, runV), k = t - tCatch; pz = a.p.z + k * 5.5 - k * k * 0.4; swept(WORKER, V(a.p.x, 0, pz), t, k); }
    puff(t, T.see + (HILL.z - 3 - fz0) / fzV, V(HILL.x, 2.5, HILL.z - 1.5), V(0, 1.2, 1), 90, { speed: 5, spread: 1.6, size: 0.12, col: [0.93, 0.95, 0.97], seed: 9, g: 7, life: 1.4 });
    if (t < T.flee) move(t, T.see, T.flee, [V(HILL.x + 1.4, 4.6, HILL.z + 3.8), V(HILL.x - 1, 3.6, HILL.z - 10), 46], [V(HILL.x + 1.0, 4.7, HILL.z + 3.4), V(HILL.x - 0.5, 3.6, HILL.z - 14), 44], 1.5);
    else look(V(HILL.x + 7, 4.5, pz - 3), V(HILL.x + 0.3, 1.0, pz + 0.3), 48);
    focus = V(HILL.x, 1, pz); fsize = 12;
  } else if (t < T.build) { // ---------------- a2: on land the water outruns most people; loose sand melts into it ----------------
    if (t < T.melt) { const v = C.W.run.speed * 1.4, fV = v + 2.6, tr = t - T.race, fz = -4.5 + tr * fV, tC = T.race + 6.5 / 2.6;
      setU({ uFront: fz, uSurge: 1.7, uFrontW: 3, uFlow: 1.6, uWet: 1, uDark: 0.15 }); const path = [V(-12, 0, 2), V(-12, 0, 90)]; let wz;
      if (t < tC) { const a = runAlong(WORKER, C.W.run, path, t, T.race, v); wz = a.p.z; face(WORKER, { jaw: 0.5 }); }
      else { const a = along(path, tC, T.race, v), k = t - tC; wz = a.p.z + k * (v + 0.5); swept(WORKER, V(-12, 0, wz), t, k); }
      const cz = (wz + Math.min(fz, wz + 3)) / 2 - 0.5; look(V(-0.5, 2.6, cz - 1.5), V(-12, 0.9, cz), 50);
      callout("cYou", t, T.race + 0.3, T.melt, V(-12, sandH(-12, wz) + 2.0, wz), 300, 420); callout("cWater", t, T.race + 0.6, tC + 0.3, V(-12.5, 1.6, fz - 1.5), 760, 600);
      focus = V(-12, 0, wz); fsize = 10;
    } else { const k = prog(t, T.melt, T.build); setU({ uHill: 3.3, uWash: lerp(0.1, 0.85, smooth(k)), uFront: 60, uSurge: 1.15, uFrontW: 4, uFlow: 1.3, uWet: 1, uDark: 0.1 });
      for (let i = 0; i < 10; i++) { const a = i * 2.1; puff(t, T.melt + i * 0.25, V(HILL.x + Math.sin(a) * 2.2, 1.7, HILL.z + Math.cos(a) * 2.2), V(Math.sin(a), 0.3, Math.cos(a)), 30, { speed: 0.8, spread: 0.8, size: 0.1, col: [0.66, 0.6, 0.48], seed: 70 + i, g: 0.3, life: 1.6 }); }
      move(t, T.melt, T.build, [V(HILL.x + 6, 3.2, HILL.z + 5), V(HILL.x, 1.4, HILL.z), 40], [V(HILL.x + 5, 2.6, HILL.z + 4), V(HILL.x, 1.0, HILL.z), 40], 0.5);
      callout("cMelt", t, T.melt + 0.3, T.build, V(HILL.x, Math.max(1.9, sandH(HILL.x, HILL.z)), HILL.z), 760, 560); focus = V(HILL.x, 1, HILL.z); fsize = 8; }
  } else if (t < T.cube) { // ---------------- r5 + r6: pour a solid tower; the wall catches the full push and cracks open ----------------
    U.uTowerOn.value = 1; TG.visible = true; SOLID.visible = true;
    if (t < T.hit) { const k = prog(t, T.build + 0.2, T.hit - 0.6), h = lerp(0.4, LV.roof, smooth(k)); CONCU.uBuild.value = G0 + h; CONCU.uFresh.value = 1;
      const wp = tw(-HALF + 0.2, h, -1.2); pose(WORKER, wp, Math.PI / 2, [[C.W.work, t * 0.9, 1]]); BUCKET.visible = true;
      const m = holdBucket(WORKER, 0.75); for (let i = 0; i < 40; i++) { const r = (t * 2.5 + i / 40) % 1; parts.add(V(m.x + 0.3 + r * 0.25, m.y - 0.2 - r * 1.1, m.z + Math.sin(i * 7) * 0.05), 0.09, [0.45, 0.45, 0.44]); }
      move(t, T.build, T.hit, [V(-17, 2.0, TOWER.z - 15), V(0, G0 + 3, TOWER.z), 44], [V(-21, 9, TOWER.z - 18), V(0, G0 + 8, TOWER.z), 44], 0.6);
      focus = tw(0, 4, 0); fsize = 14;
    } else { // the hit
      const fzV = (TOWER.z + 42) / 3.6, fz = -12 + (t - T.hit) * fzV; const hitT = T.hit + (TOWER.z - HALF + 12) / fzV, depth = lerp(4.6, 1.0, smooth(prog(t, hitT + 0.8, T.crack)));
      setU({ uFront: Math.min(fz, TOWER.z - HALF - 0.3), uSurge: floodAt(depth), uFrontW: 5, uFlow: 1.5, uWet: 1, uDark: 0.25 });
      const crack = smooth(prog(t, T.crack - 0.4, T.burst - 0.1)), burst = prog(t, T.burst, T.burst + 1.6); solidState(t, { crack, burst });
      CONCU.uWetLine.value = floodAt(4.6);
      for (let i = 0; i < 4; i++) puff(t, hitT + i * 0.35, tw(lerp(-4, 4, hash(i)), 3, -HALF - 0.6), V(0, 1, -0.3), 110, { speed: 9, spread: 0.9, size: 0.2, col: [0.95, 0.97, 0.98], seed: 120 + i, g: 6, life: 1.8 });
      if (burst > 0) puff(t, T.burst, tw(0.6, 2.4, -HALF), V(0, 0.3, 1), 80, { speed: 6, spread: 1.4, size: 0.1, col: [0.72, 0.7, 0.66], seed: 140, life: 1.3 });
      pose(WORKER, tw(-1.5, LV.roof, 1), Math.PI, [[C.W.scared, 0.5 + (t - T.hit) * 1.1, 1]]); face(WORKER, { jaw: 0.8 });
      if (t < T.crack) move(t, T.hit, T.crack, [V(-32, 9, TOWER.z - 30), V(0, G0 + 4, TOWER.z - 3), 44], [V(-30, 8, TOWER.z - 27), V(0, G0 + 4, TOWER.z - 3), 44], 1.5);
      else move(t, T.crack, T.cube, [V(-7, G0 + 6.5, TOWER.z - 19), V(0.3, G0 + 3.0, TOWER.z - HALF), 42], [V(-5.5, G0 + 6.0, TOWER.z - 16), V(0.4, G0 + 2.8, TOWER.z - HALF), 40], 2.5);
      flash(t, T.burst, 0.35, 4);
      focus = tw(0, 4, -4); fsize = 16;
    }
  } else if (t < T.open) { // ---------------- a3: every cubic metre of seawater weighs about a tonne ----------------
    U.uTowerOn.value = 1; TG.visible = true; SOLID.visible = true; solidState(t, { crack: 1, burst: 1 });
    setU({ uFront: TOWER.z + 60, uSurge: floodAt(0.15), uFlow: 0.4, uWet: 1 }); CONCU.uWetLine.value = floodAt(4.6);
    const k = prog(t, T.cube, T.open); CUBE.visible = true; const cp = tw(-2.6, 0.05, -HALF - 3.6); CUBE.position.copy(cp); CUBE.rotation.y = 0.3 + k * 0.25;
    pose(WORKER, tw(-4.1, 0, -HALF - 3.2), Math.PI / 2 + 0.2, [[C.W.look, t - T.cube, 1]], { ground: sandH, plant: true });
    move(t, T.cube, T.open, [V(TOWER.x - 1.4, G0 + 1.3, TOWER.z - HALF - 7.8), V(TOWER.x - 3.3, G0 + 0.8, TOWER.z - HALF - 3.4), 40], [V(TOWER.x - 1.0, G0 + 1.5, TOWER.z - HALF - 7.2), V(TOWER.x - 3.3, G0 + 0.9, TOWER.z - HALF - 3.4), 38], 0.4);
    hudShow("tonne", win(t, T.cube + 0.3, T.open, 0.3, 0.3)); focus = tw(-3.2, 1, -HALF - 3.4); fsize = 6;
  } else if (t < T.scour) { // ---------------- r7 + r8a: leave the ground floor open — the water flows right through ----------------
    tower(0);
    if (t < T.tower) { const k = prog(t, T.open, T.tower); setU({ uFront: lerp(TOWER.z - 12, TOWER.z + 40, k), uSurge: floodAt(2.7), uFrontW: 4, uFlow: 1.8, uWet: 1, uDark: 0.15 }); wakes(true, 0.35);
      CONCU.uWetLine.value = floodAt(2.7);
      pose(WORKER, tw(-2.0, LV.l1, 1.0), Math.PI * 0.95, [[C.W.cheer, t - T.open, 1]]);
      move(t, T.open, T.tower, [V(TOWER.x + 19, G0 + 8.5, TOWER.z - 17), tw(0, 2.4, 0), 44], [V(TOWER.x + 16, G0 + 7.0, TOWER.z - 12), tw(-0.5, 2.6, 0), 44], 1.2);
      callout("cFloor", t, T.open + 0.6, T.tower, tw(0, 1.8, -HALF), 300, 560); focus = tw(0, 3, 0); fsize = 14;
    } else { // r8a: THIS IS A TSUNAMI TOWER (dry, sunny, hero)
      const k = prog(t, T.tower, T.scour); look(V(TOWER.x + Math.sin(-2.5 + k * 0.45) * 32, G0 + 3 + k * 2, TOWER.z + Math.cos(-2.5 + k * 0.45) * 32), tw(0, 6.5, 0), 40);
      title(t, T.tower + 0.15, T.scour + 0.2, "THIS IS A", "TSUNAMI TOWER"); focus = tw(0, 5, 0); fsize = 16;
    }
  } else if (t < T.junk) { // ---------------- r8b, a4, r9: the cutaway — scour, then long piles into the clay ----------------
    SG.visible = true; SAND.visible = false; WATER.visible = false; hudShow("cut", win(t, T.scour + 0.2, T.junk, 0.3, 0.3));
    const SP = (x, y, z) => V(SEC.x + x, SEC.y + y, SEC.z + z), L = (v) => SP(v.x, v.y, v.z);
    if (t < T.piles) { const scour = t < T.scour2 ? 0.75 * smooth(prog(t, T.scour + 0.5, T.scour2)) : lerp(0.75, 1, prog(t, T.scour2, T.piles)), sink = smooth(prog(t, T.scour + 1.5, T.piles - 0.5)) * 0.8;
      sectionState(t, { scour, sink, piles: 0, water: 3.0, grains: 1 });
      if (t < T.scour2) { look(SP(0.5, 1.5, 27), SP(0, -1.5, 0), 40); callout("cSand", t, T.scour + 0.5, T.scour2, L(SEC_LABELS.sand), 260, 1000); callout("cClay", t, T.scour + 0.9, T.scour2, L(SEC_LABELS.clay), 300, 1450); }
      else { move(t, T.scour2, T.piles, [V(SEC.x + 1.5, 0.6, 12), SP(0, -1.2, 0), 38], [V(SEC.x + 0.6, 0.2, 10), SP(0, -1.3, 0), 36], 0.4); callout("cScour", t, T.scour2 + 0.4, T.piles, L(SEC_LABELS.scour), 760, 1450); }
    } else { const pk = prog(t, T.piles + 0.2, T.piles + 3.3), sc = smooth(prog(t, T.piles + 3.2, T.junk)) * 0.8;
      sectionState(t, { scour: sc, sink: 0, piles: pk, water: 3.0, grains: sc > 0.05 ? 1 : 0 });
      move(t, T.piles, T.junk, [V(SEC.x + 1, -2.5, 33), SP(0, -5.0, 0), 44], [V(SEC.x + 1, -3.0, 34), SP(0, -5.5, 0), 44], 0.4);
      callout("cPile", t, T.piles + 1.2, T.junk, L(SEC_LABELS.pile), 820, 1450); callout("cClay", t, T.piles + 1.8, T.junk, L(SEC_LABELS.clay), 260, 1530);
      for (let b = 0; b < 7; b++) { const tb = T.piles + 0.2 + (b + 0.3) * 3.1 / 7; puff(t, tb, SP(-4.2, 0.2, 0.3), V(0, 0.5, 0.4), 16, { speed: 1.6, spread: 2, size: 0.12, col: [0.85, 0.8, 0.7], seed: 300 + b, life: 0.7, g: 1 }); }
    }
    focus = SP(0, -2, 0); fsize = 16;
  } else if (t < T.warn) { // ---------------- r10 + r11: boats and cars smash in; thick round columns let them slide past ----------------
    const round = t < T.round ? 0 : smooth(prog(t, T.round, T.round + 0.9)); tower(round);
    setU({ uFront: TOWER.z + 60, uSurge: floodAt(1.7), uFlow: 1.6, uWet: 1, uDark: 0.15 }); wakes(true, round > 0.5 ? 0.7 : 0.35); CONCU.uWetLine.value = floodAt(1.7);
    const t0 = t < T.round ? T.junk + 0.3 : T.round - 1.2; for (const it of ITEMS) it.hitT = 0;
    const hits = debris(t, t0, { v: 4.6, round });
    for (const [it, c] of hits) if (it.w > 0.5) chips(t, it.hitT, V(c.x, G0 + 1.6, c.z - 0.45), 500 + Math.round(it.d * 10));
    if (t < T.round) move(t, T.junk, T.round, [V(TOWER.x + 11, G0 + 2.7, TOWER.z - 13), tw(-0.5, 2.3, -4.4), 40], [V(TOWER.x + 10, G0 + 2.7, TOWER.z - 12), tw(-0.5, 2.3, -4.4), 40], 1.5);
    else move(t, T.round, T.warn, [V(TOWER.x - 11, G0 + 2.7, TOWER.z - 13), tw(0.5, 2.3, -4.4), 40], [V(TOWER.x - 12, G0 + 2.7, TOWER.z - 11.5), tw(0.5, 2.3, -3.5), 40], 1);
    focus = tw(0, 2, -2); fsize = 16;
  } else if (t < T.house) { // ---------------- r12 + r13: only minutes of warning — a slow ladder; a wide ramp and everyone runs up ----------------
    tower(1); setU({ uDark: 0.05 });
    hudShow("warn", win(t, T.warn + 0.2, T.runUp, 0.3, 0.3)); const sec = Math.max(0, 900 - (t - T.warn) * 60); H.$("warnN").textContent = `${String(Math.floor(sec / 60)).padStart(2, "0")}:${String(Math.floor(sec % 60)).padStart(2, "0")}`;
    if (t < T.ladder) { // the family runs to the tower (three people, three real running takes)
      const tgt = tw(-2, 0, HALF + 3); const go = (P, cl, dx, dz, ph) => runAlong(P, cl, [V(tgt.x + dx, 0, tgt.z + dz), V(tgt.x + dx * 0.3, 0, tgt.z + 0.5)], t, T.warn, cl.speed * 1.15, { phase: ph });
      go(DAD, C.D.run, -1.2, 20, 0); go(MOM, C.M.run, 0.9, 21.5, 0.2); go(KID, C.K.run, -0.1, 22.4, 0.4);
      move(t, T.warn, T.ladder, [V(TOWER.x + 6, G0 + 1.6, TOWER.z + HALF + 10), V(TOWER.x - 2, G0 + 1.0, TOWER.z + HALF + 20), 42], [V(TOWER.x + 5, G0 + 1.5, TOWER.z + HALF + 7), V(TOWER.x - 2, G0 + 1.0, TOWER.z + HALF + 14), 42], 1);
      focus = tw(-2, 1, HALF + 12); fsize = 12;
    } else if (t < T.ramp) { // a ladder: one at a time, slowly
      LADDER.visible = true; const tc = 1.6 + (t - T.ladder) * 1.3;   // CMU 13_33: a real ladder climb, rung by rung (the take carries its own rise)
      pose(DAD, tw(-2, 0, HALF + 1.40), 0, [[C.D.ladder, tc, 1]]);
      pose(MOM, tw(-0.4, 0, HALF + 3.7), Math.PI * 1.15, [[C.M.nerv, t, 1]], { ground: sandH, plant: true }); pose(KID, tw(-1.1, 0, HALF + 4.0), Math.PI * 1.1, [[C.K.nerv, t + 1, 1]], { ground: sandH, plant: true });
      pose(WORKER, tw(3.4, 0, HALF + 2.0), Math.PI * 1.4, [[C.W.wave, t, 1]], { ground: sandH, plant: true });
      move(t, T.ladder, T.ramp, [tw(5.0, 1.6, HALF + 6.0), tw(-1.8, 1.5, HALF + 1.6), 44], [tw(4.4, 1.9, HALF + 5.2), tw(-1.8, 1.8, HALF + 1.4), 44], 1);
      focus = tw(-1.5, 1.5, HALF + 2); fsize = 8;
    } else { // the ramp wraps around the tower; then all four run up it
      RAMP.visible = true; rampReveal(t < T.runUp ? smooth(prog(t, T.ramp, T.runUp)) : 1);
      if (t < T.runUp) { move(t, T.ramp, T.runUp, [V(TOWER.x + 26, G0 + 9, TOWER.z + 22), tw(0, 5, 0), 42], [V(TOWER.x + 24, G0 + 11, TOWER.z + 20), tw(0, 6, 0), 42], 0.5);
        for (const [P, cl, x] of [[DAD, C.D.idle, -1.5], [MOM, C.M.nerv, 0], [KID, C.K.nerv, -0.7], [WORKER, C.W.wave, 1.3]]) pose(P, tw(x, 0, HALF + 3.2), Math.PI, [[cl, t + x, 1]], { ground: sandH, plant: true }); }
      else { const runners = [[WORKER, C.W.runN, 0, -0.3], [DAD, C.D.runN, 1.8, 0.35], [MOM, C.M.runN, 3.6, -0.35], [KID, C.K.runN, 2.7, 0.1]]; let lead = null;
        for (const [P, cl, gap, lane] of runners) { const v = cl.speed * 1.1, s = Math.max(0, (t - T.runUp) * v - gap), q = onRamp(s, lane), hz = Math.hypot(q.t.x, q.t.z);
          const hR = (x, z) => q.p.y + RAMP_SLOPE * ((x - q.p.x) * q.t.x + (z - q.p.z) * q.t.z) / hz;
          pose(P, q.p, Math.atan2(q.t.x, q.t.z), [[cl, (s + gap) / cl.speed, 1]], { ground: hR }); if (!lead) lead = q; }
        const o = V(lead.out.x, 0, lead.out.z).normalize(); look(lead.p.clone().addScaledVector(o, 6.5).add(V(0, 2.6, 0)).addScaledVector(V(lead.t.x, 0, lead.t.z).normalize(), 3.5), lead.p.clone().add(V(0, 0.9, 0)), 46);
        callout("cRamp", t, T.runUp + 0.3, T.house, lead.p.clone().addScaledVector(o, 0.6), 760, 1460); }
      focus = tw(0, 5, 0); fsize = 16;
    }
  } else if (t < T.drain) { // ---------------- r14 + r15: taller than a 3-story house; roof 30 % above the biggest predicted wave ----------------
    if (t < T.plus) { HOUSE.visible = true; HOUSE.position.set(-16, sandH(-16, 4), 4); const fz = lerp(-40, -1, prog(t, T.house, T.plus + 0.3));
      setU({ uFront: fz, uSurge: 11.5, uFrontW: 9, uDark: 0.3, uFlow: 1 });
      move(t, T.house, T.plus, [V(14, 2.0, 22), V(-14, 6.5, -2), 46], [V(13, 1.8, 20), V(-14, 7.5, -4), 46], 1);
      callout("cHouse", t, T.house + 0.4, T.plus, V(-14, 6.5, 4), 300, 1100); focus = V(-16, 4, 8); fsize = 22;
    } else { tower(1); RAMP.visible = true;
      LINE9.visible = LINE12.visible = true; LINE9.position.copy(tw(0, 9.0, 0)); LINE12.position.copy(tw(0, LV.roof, 0)); LINE9.rotation.y = LINE12.rotation.y = Math.PI / 2;
      const lk = clamp((t - T.plus - 1.0) / 0.4); LINE12.material.uniforms.uK.value = lk; LINE12.position.y = G0 + lerp(9.0, LV.roof, out(clamp((t - T.plus - 1.0) / 0.9)));
      for (const [P, cl, x, z, ph] of [[DAD, C.D.idle, -1, 2, 0], [MOM, C.M.idle, 0.5, 2.5, 0.3], [KID, C.K.idle, -0.2, 3.2, 0.6]]) pose(P, tw(x, LV.roof, z), -Math.PI * 0.5, [[cl, t + ph, 1]]);
      move(t, T.plus, T.drain, [V(TOWER.x - 26, G0 + 7, TOWER.z), tw(0, 7.5, 0), 44], [V(TOWER.x - 28, G0 + 8, TOWER.z + 3), tw(0, 8, 0), 44], 0.4);
      callout("cBig", t, T.plus + 0.3, T.drain, tw(0, 9.0, -11), 300, 900); if (lk > 0) callout("cRoof", t, T.plus + 1.3, T.drain, tw(0, LV.roof, 11), 760, 700);
      hudShow("plus", win(t, T.plus + 1.2, T.drain, 0.3, 0.3)); focus = tw(0, 6, 0); fsize = 16;
    }
  } else if (t < T.through) { // ---------------- r16 + a7: the sea pulls back — don't look, run up! the wave is already coming ----------------
    tower(1); RAMP.visible = true;
    if (t < T.coming) { const dk = smooth(prog(t, T.drain - 0.5, T.drain + 2.5)); setU({ uDraw: -3.2 * dk, uSeaAmp: 1 - dk * 0.7 });
      if (dk > 0.6) fishAt(t, Array.from({ length: 14 }, (_, i) => V(-6 + hash(i) * 12, 0, -3 - hash(i + 3) * 14)));
      BOATS[0].visible = true; BOATS[0].position.set(4, sandH(4, -9) + 0.15, -9); BOATS[0].rotation.set(0.05, 0.6, 0.22 * dk);
      const fam = [[DAD, C.D, -1, 4, 0, 0.25], [MOM, C.M, 0.5, 4.6, 0.4, 0.15], [KID, C.K, -0.3, 3.2, 0.8, 0]];
      if (t < T.runNow) { // the family walks out onto the empty sea floor to look
        for (const [P, c, x, z, ph] of fam) runAlong(P, c.walk, [V(x, 0, z), V(x, 0, z - 12)], t, T.drain, c.walk.speed * 0.85, { phase: ph });
        move(t, T.drain, T.runNow, [V(4.5, 3.4, 12), V(-0.5, 0.0, -4), 46], [V(3.5, 3.0, 9), V(-0.5, -0.2, -7), 46], 0.8);
      } else { // "don't look! run up!": they turn and run for the tower
        for (const [P, c, x, z, ph, d] of fam) { const a = along([V(x, 0, z), V(x, 0, z - 12)], T.runNow, T.drain, c.walk.speed * 0.85);
          runAlong(P, c.run, [a.p, V(x * 0.5, 0, TOWER.z - 2)], t, T.runNow + d, c.run.speed * 1.2, { phase: ph }); }
        const tt = t - T.runNow; pose(WORKER, V(2.4, sandH(2.4, 9), 9), Math.PI * 0.9, [[C.W.wave, tt * 1.3, 1]], { ground: sandH, plant: true }); face(WORKER, { jaw: 0.9 * (0.6 + 0.4 * Math.sin(tt * 12)) });
        hudShow("drain", win(t, T.runNow + 0.1, T.coming, 0.2, 0.3));
        move(t, T.runNow, T.coming, [V(-3.5, 1.8, -4), V(0, 1.0, 6), 46], [V(-3, 2.2, -2), V(0, 1.0, 10), 46], 1.5);
      }
      focus = V(0, 0, 2); fsize = 14;
    } else { // a7: from the roof — on the horizon the wall of water is already coming
      const k = prog(t, T.coming, T.through); setU({ uDraw: -3.2, uSeaAmp: 0.3, uFront: lerp(-260, -200, k), uSurge: 9.5, uFrontW: 8, uDark: 0.3 });
      for (const [P, cl, x, z, ph] of [[DAD, C.D.nerv, -3.4, -3.4, 0], [MOM, C.M.nerv, -2.4, -3.9, 0.4], [KID, C.K.nerv, -2.9, -3.0, 0.8]]) pose(P, tw(x, LV.roof, z), Math.PI, [[cl, t + ph, 1]]);
      move(t, T.coming, T.through, [tw(1.2, LV.roof + 2.6, 2.0), V(-30, 0, -150), 40], [tw(0.8, LV.roof + 2.5, 1.2), V(-30, 2, -160), 36], 0.6);
      focus = tw(0, LV.roof, 0); fsize = 10;
    }
  } else if (t < T.end) { // ---------------- r17, r18, r19: the wave goes through the empty floor; blanket, radio, crab; congratulations ----------------
    tower(1); RAMP.visible = true;
    const surge = floodAt(t < T.roof ? lerp(3.0, 3.4, prog(t, T.through, T.roof)) : 3.2);
    setU({ uFront: t < T.roof ? lerp(TOWER.z - 30, TOWER.z + 60, prog(t, T.through, T.roof)) : TOWER.z + 80, uSurge: surge, uFrontW: 5, uFlow: 1.8, uWet: 1, uDark: t < T.roof ? 0.2 : 0.05 }); wakes(true, 0.7);
    CONCU.uWetLine.value = surge;
    if (t < T.roof) { for (const [P, c, x, z] of [[DAD, C.D, -1.6, 1.5], [MOM, C.M, 0.2, 1.9], [KID, C.K, -0.6, 2.8], [WORKER, C.W, 1.6, 1.2]]) pose(P, tw(x, LV.roof, z), Math.PI, [[c.nerv, t + x, 1]]);
      debris(t, T.through - 2, { v: 4.8, round: 1, n: 0.5 });
      move(t, T.through, T.roof, [V(TOWER.x + 26, G0 + 6.5, TOWER.z - 8), tw(0, 4.5, 0), 44], [V(TOWER.x + 25, G0 + 9.5, TOWER.z - 2), tw(0, 6.5, 0), 44], 1.2);
      callout("cEmpty", t, T.through + 0.8, T.roof, tw(0, 2.0, 0), 300, 1450); focus = tw(0, 5, 0); fsize = 18;
    } else if (t < T.congr) { // the roof: a blanket, a radio, a crab
      BLANKET.visible = true; BLANKET.position.copy(tw(-2.2, LV.roof + lerp(1.2, 0, out(clamp((t - T.roof) / 0.7))), 1.8)); BLANKET.rotation.y = 0.2;
      RADIO.visible = t > T.roof + 0.9; RADIO.position.copy(tw(2.4, LV.roof + 1.1, 4.95)); RADIO.rotation.y = Math.PI * 1.1;
      for (const [P, c, x, z, cl] of [[DAD, C.D, -3.0, 1.4, "crouch"], [MOM, C.M, -1.7, 2.1, "crouch"], [KID, C.K, -2.3, 2.9, "clap"], [WORKER, C.W, -3.8, 3.4, "idle"]]) pose(P, tw(x, LV.roof, z), Math.PI * 0.8, [[c[cl] || c.idle, t + x, 1]]);
      CRAB.visible = t > T.roof + 1.9; const ck = clamp((t - T.roof - 1.9) / 1.2); CRAB.position.copy(tw(0.9 + ck * 0.5, LV.roof + 1.12, 5.15)); CRAB.rotation.set(0, Math.PI, 0); CRAB.scale.setScalar(1.2); crabPose(t, ck < 1 ? 1 : 0, ck >= 1 ? 1 : 0);
      if (t < T.roof + 1.9) move(t, T.roof, T.roof + 1.9, [tw(2.6, LV.roof + 2.4, -2.0), tw(-2.0, LV.roof + 0.4, 2.2), 46], [tw(2.3, LV.roof + 2.2, -1.4), tw(-1.6, LV.roof + 0.5, 2.6), 44], 0.4);
      else move(t, T.roof + 1.9, T.congr, [tw(1.8, LV.roof + 3.0, -0.6), tw(1.8, LV.roof + 1.0, 5.1), 40], [tw(1.8, LV.roof + 2.8, 0.0), tw(1.8, LV.roof + 1.05, 5.1), 38], 0.3);
      callout("cBlank", t, T.roof + 0.4, T.roof + 1.9, tw(-2.0, LV.roof + 0.05, 1.2), 280, 1000); callout("cRadio", t, T.roof + 1.9, T.congr, tw(2.4, LV.roof + 1.25, 4.95), 280, 640);
      callout("cCrab", t, T.roof + 2.2, T.congr, tw(1.4, LV.roof + 1.25, 5.15), 780, 560); focus = tw(0, LV.roof, 2); fsize = 6;
    } else { // congratulations: aerial orbit; everybody cheering
      BLANKET.visible = true; BLANKET.position.copy(tw(-2.2, LV.roof, 1.8)); BLANKET.rotation.y = 0.2; RADIO.visible = true; RADIO.position.copy(tw(2.4, LV.roof + 1.1, 4.95)); RADIO.rotation.y = Math.PI * 1.1;
      CRAB.visible = true; CRAB.position.copy(tw(1.4, LV.roof + 1.12, 5.15)); CRAB.rotation.set(0, Math.PI, 0); CRAB.scale.setScalar(1.2); crabPose(t, 0, 1);
      for (const [P, c, x, z] of [[DAD, C.D, -3.0, 1.4], [MOM, C.M, -1.7, 2.1], [KID, C.K, -2.3, 2.9], [WORKER, C.W, -0.4, 2.8]]) pose(P, tw(x, LV.roof, z), Math.PI * 0.8, [[c.cheer, t + x * 0.3, 1]]);
      const k = prog(t, T.congr, T.end + 1); look(V(TOWER.x + Math.sin(2.3 + k * 1.2) * 34, G0 + 18 + k * 8, TOWER.z + Math.cos(2.3 + k * 1.2) * 34), tw(0, 6, 0), 40);
      title(t, T.congr + 0.1, T.end, "CONGRATULATIONS! YOU BUILT A", "TSUNAMI TOWER"); focus = tw(0, 6, 0); fsize = 20;
    }
  } else { // end card: the tower at rest over the calm sea
    tower(1); RAMP.visible = true;
    BLANKET.visible = true; BLANKET.position.copy(tw(-2.2, LV.roof, 1.8)); BLANKET.rotation.y = 0.2; RADIO.visible = true; RADIO.position.copy(tw(2.4, LV.roof + 1.1, 4.95)); RADIO.rotation.y = Math.PI * 1.1;
    look(V(TOWER.x + 30, G0 + 22, TOWER.z - 25), tw(0, 5, 0), 40); focus = tw(0, 5, 0); fsize = 20;
  }
  if (window.DBG) { if (window.DBG[0]) { const d = window.DBG[0].split(",").map(Number); look(V(d[0], d[1], d[2]), V(d[3], d[4], d[5]), d[6]); }
    if (window.DBG[1]) for (const kv of window.DBG[1].split(",")) { const [k, v] = kv.split("="); if (k in U) U[k].value = +v; } }
  sunFocus(focus, fsize); parts.end();
});
await H.ready();
