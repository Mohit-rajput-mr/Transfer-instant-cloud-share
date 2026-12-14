// HOW AN AIRCRAFT CARRIER LAUNCHES AND CATCHES JETS — one unbroken camera over a real-size world (metres):
// a fishing boat that sinks under a parked jet → up and over to a 333 m carrier at sea → the flight deck (three football
// pitches) → the bow catapult (shuttle, x-ray of the launch cylinders and pistons, 0 → 260 km/h in 94 m) → a jet on approach,
// hook down → down onto one arresting cable and into it (6 strands × 19 wires) → the trap: the cable pays out to the
// hydraulic engine below deck (x-ray) and stops the jet in ≈ 100 m → full power at touchdown; a missed hook flies off →
// the angled deck from above → the deck-edge lift down to the hangar → the reactors, shafts and propellers deep below →
// 5,000 people → back up and out: the carrier and its escorts.
// Models: CC BY 4.0 carrier, destroyer and fishing boat; CC BY-NC-SA 4.0 jet (this film is for personal, non-commercial use).
import { THREE, H } from "./kit/hd.js";
import { RGBELoader } from "./kit/lib/jsm/loaders/RGBELoader.js";
import { buildOcean } from "./ocean.js";
import { loadCarrier, loadJet, loadBoat, loadDestroyer, CV } from "./world.js";
import { nonSkid, buildCatapult, buildArrest, buildInside, buildCableMacro, CAT, LAND0, LDIR, LSIDE, WIRES, ANG, CAB_R } from "./detail.js";
import { loadAvatar, HTEXP } from "./kit/humans.js";
const { V, clamp, ease, smooth, win, prog, at, end, look, callout, callouts, hudEl, hudShow } = H;
const scene = H.scene;
window.FADEIN = 0.5; window.FADEOUT = 1.0; window.THREE = THREE; window.NOENDCARD = 1;
H.$("endc").style.display = "none";
const sm = (x) => smooth(clamp(x));
const span = (t, a, b) => sm(prog(t, a, b));

// ---------------------------------------------------------------- word times (+ word-timed subtitles)
let WORDS = {}; try { WORDS = await (await fetch("vo/words.json")).json(); } catch (e) {}
const norm = (s) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
function W(key, word, nth = 0) {
  const w = WORDS[key]; if (w) { let n = 0; for (const [tx, a] of w) if (norm(tx) === norm(word) || norm(tx).startsWith(norm(word))) { if (n++ === nth) return at(key) + a; } }
  const L = H.L[key], ws = L.text.split(" "), tot = ws.reduce((s, x) => s + x.length + 2, 0); let acc = 0, n = 0;
  for (const x of ws) { if ((norm(x) === norm(word) || norm(x).startsWith(norm(word))) && n++ === nth) return L.at + (acc / tot) * L.dur; acc += x.length + 2; }
  return L.at;
}
window.SUBSTARTS = {};
for (const ln of H.LINES.lines) { const tw = ln.text.split(" "), ww = WORDS[ln.key]; if (!ww || !ww.length) continue;
  const st = new Array(tw.length).fill(null); let j = 0;
  tw.forEach((x, i) => { for (let k = j; k < Math.min(ww.length, j + 4); k++) if (norm(ww[k][0]) === norm(x)) { st[i] = ww[k][1]; j = k + 1; break; } });
  const len = (i) => tw[i].length + 2; let i = 0;
  while (i < tw.length) { if (st[i] !== null) { i++; continue; } let e = i; while (e < tw.length && st[e] === null) e++;
    const a0 = i > 0 ? st[i - 1] : 0, a1 = e < tw.length ? st[e] : ln.dur - 0.1; const pre = i > 0 ? len(i - 1) : 0; let tot = pre; for (let q = i; q < e; q++) tot += len(q);
    let acc = pre; for (let q = i; q < e; q++) { st[q] = a0 + (a1 - a0) * (i > 0 ? acc / tot : (acc - pre) / Math.max(1, tot - pre)); acc += len(q); } i = e; }
  for (let q = 1; q < st.length; q++) st[q] = Math.max(st[q], st[q - 1] + 0.02);
  window.SUBSTARTS[ln.key] = st.map((x) => ln.at + x); }

// ---------------------------------------------------------------- the real sky (Poly Haven, CC0) and the sun
const HDR = await new RGBELoader().loadAsync("assets/sky.hdr");
HDR.generateMipmaps = true; HDR.minFilter = THREE.LinearMipmapLinearFilter; HDR.magFilter = THREE.LinearFilter; HDR.needsUpdate = true;
// reflections and ambient light come from the sky photo with its sun clipped (the key light is the sun): a rough deck reflecting
// the raw sun through a coarse mip showed as a big square glow
const ENV = HDR.clone(); { const src = HDR.image.data, half = src instanceof Uint16Array, d = half ? new Uint16Array(src.length) : new Float32Array(src.length), MX = 3.0;
  for (let i = 0; i < src.length; i++) { const v = half ? THREE.DataUtils.fromHalfFloat(src[i]) : src[i]; const c = Math.min(v, MX); d[i] = half ? THREE.DataUtils.toHalfFloat(c) : c; }
  ENV.image = { data: d, width: HDR.image.width, height: HDR.image.height }; ENV.needsUpdate = true; }
H.eqrTex = ENV; H.eqrU.uEqrRot.value = 0;
const BG = HDR.clone(); BG.mapping = THREE.EquirectangularReflectionMapping; BG.needsUpdate = true;
scene.background = BG;
H.backdrop.visible = false; H.floor.visible = false;
H.bloom.enabled = false; H.bloom.strength = 0;   // owner rule: no bloom, no glow halos
H.key.intensity = 2.6; H.key.color.set(0xfff0dc); H.hemi.intensity = 0.2; H.envK.value = 0.9;
H.rimA.intensity = 0; H.rimB.intensity = 0;
H.key.shadow.mapSize.set(4096, 4096);
const SUN = V(0.45, 0.62, -0.64).normalize();

// ---------------------------------------------------------------- the world
const ocean = buildOcean(HDR), OU = ocean.userData.U; scene.add(ocean); OU.uSun.value.copy(SUN);
const carrier = await loadCarrier(); scene.add(carrier); const CU = carrier.userData, D = CU.deckY;
const DECK = nonSkid(carrier);
const CP = buildCatapult(D); scene.add(CP.group);
const AR = buildArrest(D); scene.add(AR.group);
const IN = buildInside(D, CU.box); scene.add(IN.group);
const SHIPV = 15;   // 30 knots: the sea flows past the ship
OU.uFlow.value.set(0, SHIPV); carrier.updateMatrixWorld(true);
OU.uShip.value.copy(carrier.matrixWorld).invert(); OU.uShipDim.value.set(CV.beam / 2, CU.box.min.z + 6, CU.box.max.z - 6);
// the cutaway: a box cut out of the carrier's own model (three.js intersection clipping: only what lies inside all six planes is cut)
H.r.localClippingEnabled = true;
const CUT = [V(-1, 0, 0), V(1, 0, 0), V(0, -1, 0), V(0, 1, 0), V(0, 0, -1), V(0, 0, 1)].map((n) => new THREE.Plane(n, 0));
const CMATS = []; carrier.traverse((o) => { if (o.isMesh) for (const m of [o.material].flat()) if (!CMATS.includes(m)) CMATS.push(m); });
// the cut faces: the hull's inner side shows as plain grey steel (back faces), as in a cutaway drawing
const backGrey = (src) => src.replace("#include <map_fragment>", "#include <map_fragment>\n if (!gl_FrontFacing) diffuseColor.rgb = vec3(0.30, 0.32, 0.35);");
for (const m of CMATS) { m.clippingPlanes = CUT; m.clipIntersection = true; m.clipShadows = true; if (m === DECK) { m.needsUpdate = true; continue; }   // (the deck has a coplanar, downward-facing twin: it must stay one-sided)
  m.side = THREE.DoubleSide;
  const prev = m.onBeforeCompile; m.onBeforeCompile = (sh, r) => { if (prev) prev.call(m, sh, r); sh.fragmentShader = backGrey(sh.fragmentShader); };
  m.customProgramCacheKey = () => "cut" + (m.name || ""); m.needsUpdate = true; }
/** cut the box [a, b] out of the hull (k = 0..1 grows it from the top face down); none = nothing cut */
function cutBox(a, b, k = 1) { if (!a || k <= 0) { CUT.forEach((p) => p.constant = -1e6); CUT[0].constant = 1e6; CUT[0].normal.set(1, 0, 0); return; }
  CUT[0].normal.set(-1, 0, 0); const lo = V(a.x, b.y - (b.y - a.y) * k, a.z);
  CUT[0].constant = lo.x; CUT[1].constant = -b.x; CUT[2].constant = lo.y; CUT[3].constant = -b.y; CUT[4].constant = lo.z; CUT[5].constant = -b.z; }

// the jets: the model (19.4 m) plus a tail hook and a nose-gear launch bar, cloned for every jet on board
const J0 = await loadJet(); J0.userData = {};   // (Object3D.clone JSON-copies userData: its mesh refs would serialise the whole model per clone)
const gearBox = new THREE.Box3(); J0.updateMatrixWorld(true);
J0.traverse((m) => { if (m.isMesh && /landingon/i.test((m.parent?.name || "") + m.name)) gearBox.expandByObject(m); });
const NOSEZ = gearBox.isEmpty() ? 4.6 : gearBox.max.z - 0.35;   // nose gear, in the jet's frame (nose +z, wheels at y = 0)
J0.traverse((m) => { if (m.isMesh && /landingoff/i.test((m.parent?.name || "") + m.name)) m.visible = false; });
const hookM = new THREE.MeshStandardMaterial({ color: 0x45484c, metalness: 0.8, roughness: 0.4 });
function addHook(j) {
  const piv = new THREE.Group(); piv.position.set(0, 1.15, -6.4); j.add(piv);
  const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 2.6, 12), hookM); arm.rotation.x = Math.PI / 2; arm.position.z = -1.3; piv.add(arm);
  const tip = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.14, 0.3), new THREE.MeshStandardMaterial({ color: 0xd8d0c0, metalness: 0.6, roughness: 0.4 })); tip.position.set(0, -0.06, -2.65); piv.add(tip);
  const bar = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.08, 1.4), hookM); bar.position.set(0, 0.32, NOSEZ + 0.55); bar.rotation.x = 0.38; j.add(bar);
  j.userData.hook = piv; j.userData.bar = bar; piv.rotation.x = -0.05; return j; }
const mkJet = () => addHook(J0.clone(true));
const jetCat = mkJet(), jetLand = mkJet(), jetBolt = mkJet(), jetBoat = mkJet(), jetLift = mkJet();
for (const j of [jetCat, jetLand, jetBolt, jetBoat, jetLift]) scene.add(j);
// parked jets: bow starboard row, aft starboard row, port forward, abreast the island
const PARK = [];
for (let z = 70; z < 160; z += 11.5) PARK.push([-27, z, -0.62]);
for (let z = 85; z < 160; z += 11.5) PARK.push([24, z, 0.75]);
for (let z = -160; z < -100; z += 12.5) PARK.push([-28, z, 0.7]);
for (let z = -40; z < -2; z += 12) PARK.push([-25, z, -0.9]);
// each parked jet must stand wholly on the flight deck (raycast at nose, tail and both wing tips) and clear of the landing strip and catapults
const RC = new THREE.Raycaster(); carrier.updateMatrixWorld(true);
const deckAt = (x, z) => { RC.set(V(x, D + 30, z), V(0, -1, 0)); const h = RC.intersectObject(carrier, true)[0]; return h && Math.abs(h.point.y - D) < 0.4; };
const clearOf = (x, z) => { const q = V(x, 0, z).sub(LAND0); const sL = q.dot(LDIR), oL = q.dot(LSIDE); if (sL > -15 && sL < 200 && Math.abs(oL) < 15) return false;
  for (const cx of [CAT.x, -CAT.x + 1.5]) if (z > CAT.z0 - 16 && Math.abs(x - cx) < 6) return false; if (x < -24 && z > -2 && z < 31) return false; return true; };
const jetFits = (x, z, r) => { const f = V(Math.sin(r), 0, Math.cos(r)), sd = V(Math.cos(r), 0, -Math.sin(r));
  return [[9.6, 0], [-9.6, 0], [0, 6.6], [0, -6.6], [-4, 6.4], [-4, -6.4]].every(([a, b]) => { const p = V(x, 0, z).addScaledVector(f, a).addScaledVector(sd, b); return deckAt(p.x, p.z) && clearOf(p.x, p.z); }); };
const placed = []; const tP = performance.now();
for (const [x0, z, r] of PARK) { let ok = null; for (let k = 0; k < 40 && !ok; k++) { const x = x0 + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.75; if (jetFits(x, z, r) && placed.every((p) => Math.hypot(p[0] - x, p[1] - z) > 11)) ok = [x, z, r]; } if (ok) placed.push(ok); }
console.log(`parked ${placed.length}/${PARK.length} in ${Math.round(performance.now() - tP)} ms`);
const parked = placed.map(([x, z, r]) => { const j = mkJet(); j.position.set(x, D, z); j.rotation.y = r; j.userData.bar.visible = false; scene.add(j); return j; });
// the hangar: jets nose to tail
const HJ = []; for (let i = 0; i < 12; i++) { const j = mkJet(); j.position.set(-6 + (i % 2 ? 8 : -8), IN.HF, -100 + Math.floor(i / 2) * 17 + (i % 2) * 6); j.rotation.y = (i % 2 ? -1 : 1) * 0.35; scene.add(j); HJ.push(j); }

// the fishing boat (9 m) at sea ahead of the carrier, and the escorts
const boat = await loadBoat(); scene.add(boat); const BOATP = V(-190, 0, 760);
const esc = [await loadDestroyer(), await loadDestroyer()]; esc[0].position.set(-560, 0, -260); esc[1].position.set(380, 0, 200); esc.forEach((e) => scene.add(e));

// deck crew: Rocketbox (MIT) worker; the float vest recoloured to the deck jersey colours
const crew = [];
async function crewman(col) {
  const P = await loadAvatar("rb-worker"); scene.add(P.root);
  const img = await new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.src = "kit/models/rb-worker/m107_body_color.jpg"; });
  const cv = document.createElement("canvas"); cv.width = img.width; cv.height = img.height; const c = cv.getContext("2d"); c.drawImage(img, 0, 0);
  const id = c.getImageData(0, 0, cv.width, cv.height), d = id.data, tc = new THREE.Color(col);
  for (let i = 0; i < d.length; i += 4) { const r = d[i] / 255, g = d[i + 1] / 255, b = d[i + 2] / 255; const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
    if (r > 0.45 && r > g * 1.35 && g > b * 1.2 && mx - mn > 0.25) { const l = (r + g + b) / 3 / 0.55; d[i] = Math.min(255, tc.r * 255 * l); d[i + 1] = Math.min(255, tc.g * 255 * l); d[i + 2] = Math.min(255, tc.b * 255 * l); } }
  c.putImageData(id, 0, 0); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
  const old = P.mats.body.map; if (old) t.flipY = old.flipY; P.mats.body.map = t; P.mats.body.needsUpdate = true;
  crew.push(P); return P;
}
const shooter = await crewman(0xffd21a);          // yellow: the catapult officer
const crewG = await crewman(0x2fb34a), crewB = await crewman(0x2d6cd6), crewR = await crewman(0xd23b2b), crewW = await crewman(0xf2f2f2);
await Promise.all(HTEXP);
/** a crew pose at (x, z) facing yaw: arms down by IK; "kneel": the shooter kneels, touches the deck, points to the bow; "wave": right arm up */
function pose(P, x, z, yaw, kind, k = 1) {
  for (const [n, b] of Object.entries(P.bones)) { b.quaternion.copy(P.restQ[n]); b.position.copy(P.restP[n]); }
  P.root.position.set(x, D, z); P.root.rotation.y = yaw; P.root.updateMatrixWorld(true);
  const fw = V(Math.sin(yaw), 0, Math.cos(yaw)), lf = V(Math.cos(yaw), 0, -Math.sin(yaw));
  const sh = (s) => P.wpos(`Bip01 ${s} UpperArm`);
  if (kind === "kneel") {
    const pel = P.bones["Bip01 Pelvis"]; const wp = pel.getWorldPosition(V()); wp.y -= 0.42; wp.addScaledVector(fw, -0.12); pel.parent.updateMatrixWorld(true); pel.position.copy(pel.parent.worldToLocal(wp)); P.root.updateMatrixWorld(true);
    const base = V(x, D, z);
    P.ik("L", "leg", base.clone().addScaledVector(fw, 0.42).addScaledVector(lf, 0.16).setY(D + 0.09), fw.clone());
    P.ik("R", "leg", base.clone().addScaledVector(fw, -0.55).addScaledVector(lf, -0.16).setY(D + 0.12), fw.clone().add(V(0, -0.6, 0)));
    P.root.updateMatrixWorld(true);
    // right arm points along the deck to the bow (k: 0 = raised up, 1 = thrown forward: the launch signal)
    P.ik("R", "arm", sh("R").add(V(0, 0.62 * (1 - k) + 0.12 * k, 0)).addScaledVector(fw, 0.55 * k + 0.1).addScaledVector(lf, -0.15), V(0, -1, 0).addScaledVector(lf, -0.4));
    P.ik("L", "arm", base.clone().addScaledVector(fw, 0.62).addScaledVector(lf, 0.35).setY(D + 0.06), V(0, -0.2, 0).addScaledVector(lf, 1));
  } else {
    P.ik("L", "arm", sh("L").add(V(0, -0.56, 0)).addScaledVector(lf, 0.12).addScaledVector(fw, 0.06), fw.clone().negate());
    P.ik("R", "arm", sh("R").add(V(0, -0.56, 0)).addScaledVector(lf, -0.12).addScaledVector(fw, 0.06), fw.clone().negate());
    if (kind === "wave") { P.root.updateMatrixWorld(true); P.ik("R", "arm", sh("R").add(V(0, 0.42, 0)).addScaledVector(lf, -0.3), V(0, -1, 0).addScaledVector(lf, -1)); }
  }
  P.root.updateMatrixWorld(true);
}

// the cable close-up: a 30 cm piece of wire 3 with its cut end, laid exactly where the deck cable runs
const CM = buildCableMacro(0.30); scene.add(CM.group);
const W3 = AR.wires[2];
const CLEN = W3.curve.getLength(), CU0 = 0.30, CU1 = CU0 + 0.30 / CLEN;
{ const p = W3.curve.getPointAt(CU0), q = W3.curve.getPointAt(CU1); const dd = q.clone().sub(p).normalize(); CM.group.position.copy(p); CM.group.quaternion.setFromUnitVectors(V(0, 0, 1), dd); }
// during the close-up the deck cable is drawn from the far end of the 30 cm piece on (the near side is cut away: we look at its cut end)
class SubCurve extends THREE.Curve { constructor(c, a, b) { super(); this.c = c; this.a = a; this.b = b; } getPoint(u) { return this.c.getPointAt(this.a + (this.b - this.a) * u); } }
const W3cut = new THREE.TubeGeometry(new SubCurve(W3.curve, CU1, 1), 160, CAB_R, 12), W3full = W3.tube.geometry;
CM.group.visible = false;

// football pitches (105 × 68 m) drawn on the deck for scale, and the "on land" take-off roll vs the catapult stroke
function pitchTex() { const cv = document.createElement("canvas"); cv.width = 680; cv.height = 1050; const c = cv.getContext("2d"); c.strokeStyle = "#fff"; c.lineWidth = 6;
  c.strokeRect(3, 3, 674, 1044); c.beginPath(); c.moveTo(0, 525); c.lineTo(680, 525); c.stroke(); c.beginPath(); c.arc(340, 525, 91.5, 0, Math.PI * 2); c.stroke();
  for (const s of [0, 1]) { c.strokeRect(340 - 201.5, s ? 1050 - 165 : 0, 403, 165); c.strokeRect(340 - 91.5, s ? 1050 - 55 : 0, 183, 55); }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t; }
const pitchM = new THREE.MeshBasicMaterial({ map: pitchTex(), transparent: true, opacity: 0, depthWrite: false, color: 0xe8fff0 });
const pitches = [-110, -2, 106].map((z) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(68, 105), pitchM); m.rotation.x = -Math.PI / 2; m.position.set(0, D + 0.05, z); scene.add(m); return m; });
const rollM = new THREE.MeshBasicMaterial({ color: 0xffb347, transparent: true, opacity: 0, depthWrite: false });
const roll = new THREE.Mesh(new THREE.PlaneGeometry(6, 650), rollM); roll.rotation.x = -Math.PI / 2; roll.position.set(CAT.x, D + 0.08, CAT.z0 + 325); scene.add(roll);
const strokeM = new THREE.MeshBasicMaterial({ color: 0x3dff8c, transparent: true, opacity: 0, depthWrite: false });
const strokeP = new THREE.Mesh(new THREE.PlaneGeometry(4, CAT.stroke), strokeM); strokeP.rotation.x = -Math.PI / 2; strokeP.position.set(CAT.x, D + 0.1, CAT.z0 + CAT.stroke / 2); scene.add(strokeP);
// the angled landing area and the parking area, highlighted from above
const angM = new THREE.MeshBasicMaterial({ color: 0x5ab0ff, transparent: true, opacity: 0, depthWrite: false });
const angP = new THREE.Mesh(new THREE.PlaneGeometry(25, 200), angM); angP.rotation.set(-Math.PI / 2, 0, ANG); angP.position.copy(LAND0.clone().addScaledVector(LDIR, 100)).setY(D + 0.12); scene.add(angP);
const parkM = new THREE.MeshBasicMaterial({ color: 0xff5a5a, transparent: true, opacity: 0, depthWrite: false });
const parkP = new THREE.Mesh(new THREE.PlaneGeometry(22, 95), parkM); parkP.rotation.x = -Math.PI / 2; parkP.position.set(-24, D + 0.12, 106); scene.add(parkP);

// ---------------------------------------------------------------- HUD
const C = { blue: "#5ab0ff", green: "#3dff8c", amber: "#ffb347", red: "#ff5a5a", dim: "#a9b4bf", white: "#ffffff" };
callouts({ deck: ["Flight deck", C.white, "steel · non-skid coat"], shuttle: ["Shuttle", C.amber, "grabs the nose wheel"], pistons: ["Pistons", C.green, "under the deck"],
  jbd: ["Blast deflector", C.dim, "shields the deck"], hook: ["Tail hook", C.amber, "hangs under the tail"], wire: ["Arresting cable", C.green, "35 mm steel"],
  strand: ["One strand", C.blue, "19 wires"], onewire: ["One wire", C.white, "≈ 2 mm"], engine: ["Arresting engine", C.red, "oil + valve"], lift: ["Lift", C.amber, "≈ 25 × 16 m"],
  hangar: ["Hangar", C.blue, "under the flight deck"], reactor: ["Nuclear reactors", C.green, "×2"], prop: ["Propellers", C.amber, "×4"], parkedL: ["Parked jets", C.red, "out of the way"] });
const lab = (t) => `<div style="font:700 32px M, monospace;color:#9aa7b4;letter-spacing:3px">${t}</div>`;
const SH = { textShadow: "0 3px 14px #000" }, CEN = { left: "0", right: "0", top: "190px", textAlign: "center", ...SH };
hudEl("weigh", `<div style="display:flex;justify-content:space-between;gap:30px">` +
  `<div>${lab("FIGHTER JET")}<div style="font:800 80px D, sans-serif;color:#fff">≈ 30 t</div><div style="font:700 34px M, monospace;color:${C.amber}">loaded</div></div>` +
  `<div style="text-align:right">${lab("FISHING BOAT")}<div style="font:800 80px D, sans-serif;color:#fff">≈ 8 t</div><div style="font:700 34px M, monospace;color:${C.dim}">9 m long</div></div></div>`,
  { left: "80px", right: "80px", top: "200px", ...SH });
hudEl("len", lab("LENGTH") + `<div id="lenN" style="font:800 110px D, sans-serif;color:#fff">—</div><div style="font:700 36px M, monospace;color:${C.green}" id="lenS"></div>`, CEN);
hudEl("spd", lab("SPEED") + `<div style="display:flex;align-items:baseline;justify-content:center;gap:12px"><div id="spN" style="font:800 130px D, sans-serif;color:#fff">0</div><span style="font:800 50px D, sans-serif;color:#9aa7b4">km/h</span></div>` +
  `<div style="font:700 38px M, monospace;color:${C.amber}" id="spT"></div>`, { ...CEN, top: "180px" });
hudEl("rollL", `<div style="font:800 50px D, sans-serif;color:${C.amber}">On land</div><div style="font:700 34px M, monospace;color:#fff">hundreds of metres</div>`, { left: "70px", top: "300px", ...SH });
hudEl("rollC", `<div style="font:800 50px D, sans-serif;color:${C.green}">Catapult</div><div style="font:700 34px M, monospace;color:#fff">94 m</div>`, { right: "70px", top: "430px", textAlign: "right", ...SH });
hudEl("full", `<div style="font:800 90px D, sans-serif;color:${C.amber}">FULL POWER</div><div style="font:700 36px M, monospace;color:#fff">at touchdown</div>`, { ...CEN, top: "210px" });
hudEl("miss", `<div style="font:800 90px D, sans-serif;color:${C.red}">MISSED</div><div style="font:700 36px M, monospace;color:#fff">so it just flies off</div>`, { ...CEN, top: "210px" });
hudEl("ang", `<div style="font:800 110px D, sans-serif;color:${C.blue}">9°</div><div style="font:700 34px M, monospace;color:#fff">landing strip, angled to the side</div>`, CEN);
hudEl("years", lab("NEW FUEL AFTER") + `<div style="font:800 110px D, sans-serif;color:${C.green}">20+ years</div>`, CEN);
hudEl("ppl", lab("ON BOARD") + `<div style="font:800 110px D, sans-serif;color:#fff">≈ 5,000</div><div style="font:700 36px M, monospace;color:${C.amber}">people</div>`, CEN);
hudEl("jets", lab("JETS ON BOARD") + `<div style="font:800 110px D, sans-serif;color:#fff">≈ 60</div>`, CEN);
const fmtLen = (m) => m >= 1 ? `${m >= 10 ? Math.round(m) : m.toFixed(1)} m` : m >= 0.01 ? `${Math.round(m * 100)} cm` : `${Math.round(m * 1000)} mm`;
hudEl("scale", `<div id="scB" style="height:6px;background:#e8eef4;border-radius:3px;margin:0 auto 10px"></div><div id="scT" style="text-align:center"></div>`,
  { left: "0", right: "0", bottom: "120px", font: "700 34px M, monospace", color: "#e8eef4", letterSpacing: "2px", textShadow: "0 2px 8px #000" });
function scaleBar(d, k) { if (k <= 0) return; const viewW = 2 * d * Math.tan((H.cam.fov * Math.PI) / 360) * H.cam.aspect, per = H.W / viewW;
  let L = 0.001; outer: for (let e = -3; e < 4; e++) for (const n of [1, 2, 5]) { const v = n * Math.pow(10, e); if (v * per > 160) { L = v; break outer; } }
  H.$("scB").style.width = `${Math.round(L * per)}px`; H.$("scT").textContent = fmtLen(L); hudShow("scale", k); }

// ---------------------------------------------------------------- the timeline (from the voice's word times)
const T = {
  sink: [W("hook", "boat") + 0.3, W("hook", "under") + 1.6],
  pitch: [W("deck", "three") - 0.3, W("deck", "flat") + 0.4],
  roll: [W("short", "land") - 0.2, end("short") + 0.8],
  xcat: [W("cat", "pistons") - 0.6, W("cat", "throw") + 0.6],
  launch: W("cat", "throw") + 0.1,
  catJBD: [at("cat") - 1.5, at("cat") - 0.3],
  macro: [W("wire", "each") - 0.6, end("wire") + 0.6],
  trap: W("engine", "one") + 0.5,
  xeng: [W("engine", "machine") - 0.5, end("engine") + 0.3],
  bolt: W("throttle", "touch"),
  ang: [at("angle") - 0.2, end("angle") + 0.5],
  lift: [W("hangar", "lift") - 0.5, end("hangar") + 0.6],
  xin: [W("hangar", "lift") - 0.6, end("power") + 0.6],
};
// the catapult launch: 0 → 72.2 m/s (260 km/h) over the 94 m power stroke at constant acceleration (≈ 2.6 s, ≈ 2.8 g)
const VL = 260 / 3.6, AL = (VL * VL) / (2 * CAT.stroke), TL = VL / AL;
const catS = (t) => { const u = t - T.launch; if (u <= 0) return 0; if (u < TL) return 0.5 * AL * u * u; return CAT.stroke + VL * (u - TL) + 4 * (u - TL) * (u - TL); };
// the trap: 240 km/h (66.7 m/s) at the deck; the hook catches wire 3 and stops the jet in 100 m (≈ 3 s, ≈ 2.3 g)
const VT = 240 / 3.6, STOP = 100, AT = (VT * VT) / (2 * STOP), TT = VT / AT, SCATCH = WIRES[2] + 1.0, GS = Math.tan((3.5 * Math.PI) / 180);
function landS(t) { const u = t - T.trap; if (u <= 0) return SCATCH + VT * u; if (u < TT) return SCATCH + VT * u - 0.5 * AT * u * u; return SCATCH + STOP; }
// the bolter: the same approach, the hook skips the cables, full power and off the end of the angled deck
const boltS = (t) => { const u = t - T.bolt; return u <= 0 ? SCATCH - 6 + VT * u : SCATCH - 6 + VT * u + 3.0 * u * u; };
const JB = () => jetBolt.position.clone().add(V(0, 1.2, 0));
window.SFX_CUES = () => ({ T, launch: T.launch, TL, trap: T.trap, TT, bolt: T.bolt, duration: H.LINES.duration });

// ---------------------------------------------------------------- one camera, log-distance, on a monotone (Fritsch–Carlson) path
function fc(xs, ys) {
  const n = xs.length, d = [], m = new Array(n).fill(0);
  for (let i = 0; i < n - 1; i++) d.push((ys[i + 1] - ys[i]) / (xs[i + 1] - xs[i]));
  for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2;
  for (let i = 0; i < n - 1; i++) { if (d[i] === 0) { m[i] = m[i + 1] = 0; continue; } const a = m[i] / d[i], b = m[i + 1] / d[i], s = a * a + b * b; if (s > 9) { const k = 3 / Math.sqrt(s); m[i] = k * a * d[i]; m[i + 1] = k * b * d[i]; } }
  return (x) => { if (x <= xs[0]) return ys[0]; if (x >= xs[n - 1]) return ys[n - 1]; let i = 0; while (x > xs[i + 1]) i++;
    const h = xs[i + 1] - xs[i], u = (x - xs[i]) / h, u2 = u * u, u3 = u2 * u;
    return (2 * u3 - 3 * u2 + 1) * ys[i] + (u3 - 2 * u2 + u) * h * m[i] + (-2 * u3 + 3 * u2) * ys[i + 1] + (u3 - u2) * h * m[i + 1]; };
}
const LP = (s, o = 0, y = 0) => LAND0.clone().addScaledVector(LDIR, s).addScaledVector(LSIDE, o).setY(D + y);
const HOOKP = () => jetLand.userData.hook.localToWorld(V(0, -0.1, -2.6));
const CMEND = () => CM.group.localToWorld(V(0, 0, 0));
const BOATT = () => boat.position.clone().add(V(0, 1.5, 0));
const JC = () => jetCat.position.clone().add(V(0, 1.2, 0)), JL = () => jetLand.position.clone().add(V(0, 1.2, 0));
// keys: [time, target(), distance (m), azimuth (0 = camera on +z of the target), elevation, fov]
const K = [
  [0, BOATT, 32, 2.6, 0.16, 34],
  [W("hook", "boat"), BOATT, 30, 2.4, 0.18, 34],
  [T.sink[1] - 0.4, BOATT, 36, 2.2, 0.26, 34],
  [W("hook", "carry") + 0.2, () => V(-60, 20, 300), 420, 2.6, 0.32, 34],
  [end("hook"), () => V(0, 20, 40), 380, 2.4, 0.40, 34],
  [W("deck", "flat"), () => V(0, 18, 0), 430, 2.0, 0.66, 34],
  [W("deck", "coated") - 0.2, () => V(-2, D + 1, 28), 22, 2.5, 0.42, 34],
  [end("deck") + 0.3, () => V(-1.5, D + 0.5, 30), 9, 2.7, 0.30, 34],
  [W("short", "rolls"), () => V(CAT.x, D + 2, CAT.z0 + 40), 90, 2.75, 0.5, 34],
  [end("short") + 0.4, () => V(CAT.x, D + 2, CAT.z0 + 90), 160, 2.9, 0.62, 34],
  [W("cat", "shuttle") - 0.2, () => V(CAT.x, D + 0.4, CAT.z0 + 2), 9, 2.3, 0.32, 34],
  [W("cat", "nose") + 0.2, () => V(CAT.x, D + 0.3, CAT.z0 + 1.5), 6.5, 1.9, 0.30, 34],
  [W("cat", "pistons"), () => V(CAT.x, D - 1.3, CAT.z0 + 13), 12, 0.35, 0.55, 34],
  [T.launch - 0.1, () => V(CAT.x, D + 0.5, CAT.z0 + 6), 26, 1.25, 0.32, 34],
  [T.launch + TL * 0.6, JC, 36, 1.0, 0.25, 34],
  [T.launch + TL + 0.8, JC, 60, 0.7, 0.18, 34],
  [at("land") + 0.2, JL, 34, 2.65, 0.12, 34],
  [W("land", "hook"), () => jetLand.position.clone().add(V(0, 1.0, -6)), 16, 2.9, 0.05, 34],
  [end("land") + 0.2, () => LP(WIRES[2], -4), 18, -2.5, 0.35, 34],
  [W("wire", "thicker"), CMEND, 0.30, -2.1, 0.32, 34],
  [W("wire", "hundreds"), CMEND, 0.085, -1.75, 0.22, 34],
  [end("wire") + 0.2, CMEND, 0.07, -1.6, 0.25, 34],
  [W("engine", "one") + 0.1, () => LP(WIRES[2] - 6, 0, 1.5), 30, -2.2, 0.22, 34],
  [W("engine", "one") + 1.6, JL, 26, -2.0, 0.30, 34],
  [W("engine", "machine"), () => V(-3, D - 5, -90), 42, 0.9, 0.75, 34],
  [end("engine") + 0.3, () => V(-4, D - 5, -92), 48, 0.6, 0.8, 34],
  [T.bolt - 1.2, JB, 45, -2.75, 0.10, 34],
  [W("throttle", "misses"), JB, 70, -2.35, 0.14, 34],
  [end("throttle") - 0.4, JB, 95, -2.2, 0.2, 34],
  [at("angle") + 0.6, () => V(5, D, 40), 260, -2.6, 0.9, 34],
  [W("angle", "angled"), () => V(5, D, -20), 520, -3.0, 1.45, 34],
  [end("angle") + 0.3, () => V(5, D, -10), 500, -3.1, 1.40, 34],
  [W("hangar", "lift"), () => V(-28, D - 4, 16), 70, -1.35, 0.32, 34],
  [end("hangar") + 0.3, () => V(-12, IN.HF + 3, -10), 95, -1.2, 0.22, 34],
  [W("power", "reactors"), () => V(0, -6, -12), 75, -1.2, 0.22, 34],
  [end("power") + 0.3, () => V(0, -6, -70), 110, -1.0, 0.2, 34],
  [W("people", "five"), () => V(-14, D + 1.2, 41), 11, -0.5, 0.18, 34],
  [end("people") + 0.3, () => V(-12, D + 1, 38), 40, -0.2, 0.3, 34],
  [W("end", "wire"), () => V(0, 10, 0), 600, 0.9, 0.30, 34],
  [end("end") + 1.5, () => V(0, 10, -40), 1150, 1.2, 0.34, 34],
];
const KT = K.map((k) => k[0]);
for (let i = 1; i < KT.length; i++) if (KT[i] <= KT[i - 1]) { console.log("camera keys out of order at", i, KT[i - 1], KT[i]); KT[i] = KT[i - 1] + 0.05; K[i][0] = KT[i]; }
const unwrap = (a) => { const o = [a[0]]; for (let i = 1; i < a.length; i++) { let v = a[i]; while (v - o[i - 1] > Math.PI) v -= 2 * Math.PI; while (v - o[i - 1] < -Math.PI) v += 2 * Math.PI; o.push(v); } return o; };
const fLd = fc(KT, K.map((k) => Math.log(k[2]))), fAz = fc(KT, unwrap(K.map((k) => k[3]))), fEl = fc(KT, K.map((k) => k[4])), fFov = fc(KT, K.map((k) => k[5]));
const dirs = (az, el) => V(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el));
function camAt(t) {
  let i = 0; while (i < K.length - 2 && t > K[i + 1][0]) i++;
  const A = K[i], B = K[i + 1], ld = fLd(t), la = Math.log(A[2]), lb = Math.log(B[2]);
  const kg = Math.abs(la - lb) > 0.25 ? clamp((ld - la) / (lb - la)) : sm(prog(t, A[0], B[0]));
  const g = A[1]().lerp(B[1](), kg), d = Math.exp(ld);
  const p = g.clone().addScaledVector(dirs(fAz(t), fEl(t)), d);
  p.add(V(Math.sin(t * 0.61) * 0.006, Math.sin(t * 0.47 + 1) * 0.005, Math.sin(t * 0.37 + 2) * 0.004).multiplyScalar(d));   // a hand-held breath
  if (p.y < 1.5 && Math.abs(p.x) > 45) p.y = 1.5;   // never under the sea (inside the hull is fine: the x-ray)
  look(p, g, fFov(t));
  return { d, g };
}

// ---------------------------------------------------------------- per frame
H.frame("", async (t) => {
  if (window.DBG) for (const c of window.DBG) eval(c);
  OU.uTime.value = t;
  // --- the boat and the jet parked on it: it settles, the deck floods, both go under
  const sk = span(t, ...T.sink), sea = ocean.userData.height(BOATP.x, BOATP.z);
  boat.position.set(BOATP.x, -0.35 + sea * 0.8 - sk * sk * 6, BOATP.z); boat.rotation.set(0.04 * Math.sin(t * 0.9) + sk * 0.22, 0.6, 0.05 * Math.sin(t * 0.7 + 1) - sk * 0.12);
  boat.updateMatrixWorld(true); OU.uBoat.value.copy(boat.matrixWorld).invert(); OU.uBoatSink.value = sk;
  jetBoat.position.copy(boat.localToWorld(V(0, 1.45, 0.4))); jetBoat.quaternion.copy(boat.quaternion).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 1.25, 0)));
  jetBoat.userData.bar.visible = false; jetBoat.visible = boat.visible = t < T.sink[1] + 4;
  // --- the catapult: shuttle + pistons ride with the nose gear; deflector up behind the jet
  const s = catS(t); CP.setShuttle(Math.min(CAT.z1, CAT.z0 + 1.0 + s)); CP.jbd(span(t, ...T.catJBD) * (1 - span(t, T.launch + 4, T.launch + 6)));
  const sOff = Math.max(0, s - CAT.stroke), climb = sOff > 12 ? (sOff - 12) * 0.12 + 0.004 * (sOff - 12) * (sOff - 12) : 0;
  jetCat.position.set(CAT.x, D + climb, CAT.z0 + 1.0 - NOSEZ + s); jetCat.rotation.set(-Math.min(0.16, Math.max(0, sOff - 8) * 0.004), 0, 0);
  jetCat.userData.bar.visible = s < CAT.stroke; jetCat.visible = t > at("short") - 1 && t < T.launch + 12;
  // --- the landing jet: approach on a 3.5° glide slope, hook down, caught by wire 3
  const ls = landS(t), lp = LP(ls, 0, Math.max(0, SCATCH - 4 - ls) * GS);
  jetLand.position.copy(lp); jetLand.rotation.set(-0.06 * (ls < SCATCH - 4 ? 1 : clamp(1 - (ls - SCATCH + 4) / 6)), ANG, 0);
  jetLand.userData.hook.rotation.x = -0.05 + 0.62 * span(t, at("land") + 0.5, W("land", "hook") + 0.5);
  jetLand.userData.bar.visible = false; jetLand.visible = t > at("land") - 0.5 && t < T.ang[1];
  // the caught cable is pulled into a V behind the hook, paying out to the engine
  const pay = clamp((ls - SCATCH) / STOP);
  { const caught = ls > SCATCH - 0.5 && t > T.trap - 0.1 && t < T.ang[1];
    if (caught) { if (W3.tube.geometry !== W3full && W3.tube.geometry !== W3cut) W3.tube.geometry.dispose(); const hp = HOOKP(); const pts = [W3.a.clone().setY(D - 0.15), W3.a.clone().setY(D + 0.02), hp.clone().setY(Math.max(D + 0.05, hp.y)), W3.b.clone().setY(D + 0.02), W3.b.clone().setY(D - 0.15)];
      W3.tube.geometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, "catmullrom", 0.1), 80, CAB_R, 10); W3.caught = true; }
    else if (W3.caught) { W3.tube.geometry.dispose(); W3.tube.geometry = W3full; W3.caught = false; } }
  AR.engines.forEach((e, i) => AR.setEngine(i, i === 2 ? pay : 0));
  // --- the bolter: the hook skips, off the end of the angled deck and away
  const bs = boltS(t); jetBolt.position.copy(LP(bs, 1.5, Math.max(0, SCATCH - 10 - bs) * GS + Math.max(0, bs - 175) * 0.12)); jetBolt.rotation.set(-0.05 - (bs > 150 ? 0.08 : 0), ANG, 0);
  jetBolt.userData.hook.rotation.x = 0.55; jetBolt.userData.bar.visible = false; jetBolt.visible = t > T.bolt - 4 && t < T.bolt + 8;
  // --- the lift: a jet goes down to the hangar
  const lk = span(t, W("hangar", "carries") - 0.2, end("hangar") + 0.4); IN.elev.position.y = -lk * (D - IN.HF);
  jetLift.position.set(-31.5, D - lk * (D - IN.HF), 16); jetLift.rotation.y = Math.PI; jetLift.visible = t > T.lift[0] - 2 && t < T.xin[1]; jetLift.userData.bar.visible = false;
  // --- x-rays: the deck (catapult), the deck (arresting engine), the hull (hangar, reactors)
  const kC = win(t, ...T.xcat, 0.6, 0.6), kE = win(t, ...T.xeng, 0.6, 0.6), kI = win(t, ...T.xin, 0.9, 0.9);
  if (kC > 0) cutBox(V(CAT.x - 1.0, D - 2.6, CAT.z0 - 3), V(CAT.x + 1.0, D + 0.3, CAT.z1 + 8), sm(kC));
  else if (kE > 0) cutBox(V(-17, D - 7.5, WIRES[0] * LDIR.z + LAND0.z - 10), V(9, D + 0.3, WIRES[3] * LDIR.z + LAND0.z + 6), sm(kE));
  else if (kI > 0) cutBox(V(-60, -14, -175), V(-1, D - 0.7, 175), sm(kI));
  else cutBox(null);
  OU.uSee.value = sm(win(t, W("power", "Deep") - 0.8, end("power") + 0.4, 0.8, 0.8));
  CP.under.visible = kC > 0; AR.under.visible = kE > 0;
  IN.hang.visible = IN.mach.visible = kI > 0; HJ.forEach((j) => (j.visible = kI > 0));
  IN.shafts.forEach((q, i) => (q.prop.rotation.z = t * 3.2 * (i % 2 ? 1 : -1)));
  // --- the deck crew
  if (t < at("land")) { pose(shooter, CAT.x + 6.0, CAT.z0 + 2, 0, "kneel", span(t, W("cat", "throw") - 1.0, W("cat", "throw") - 0.1)); pose(crewG, CAT.x - 5, CAT.z0 - 3, 0.6, "stand"); pose(crewW, 12, -95, -1.2, "stand"); }
  else { pose(shooter, -9.5, 45.5, -2.3, "stand"); pose(crewG, -17.5, 37.5, 0.9, "stand"); pose(crewW, -11, 36, -0.4, "stand"); }   // the people beat: a group by the island
  pose(crewB, -16, 41, -0.3 + 0.15 * Math.sin(t * 0.5), "stand"); pose(crewR, -12.5, 42.5, 2.6, (Math.sin(t * 2.1) > -0.3 && t > at("people")) ? "wave" : "stand");
  // --- overlays
  pitchM.opacity = win(t, ...T.pitch, 0.4, 0.5) * 0.85; rollM.opacity = win(t, ...T.roll, 0.4, 0.5) * 0.45; strokeM.opacity = win(t, ...T.roll, 0.4, 0.5) * 0.6;
  angM.opacity = win(t, ...T.ang, 0.4, 0.5) * 0.45; parkM.opacity = win(t, W("angle", "parked") - 0.4, T.ang[1], 0.4, 0.5) * 0.5;
  CM.group.visible = t > T.macro[0] && t < T.macro[1]; if (!W3.caught) W3.tube.geometry = CM.group.visible ? W3cut : W3full;
  // --- camera
  let { d, g } = camAt(t);
  if (window.CC) { const c = window.CC; d = c.d; g = V(...c.g); look(g.clone().addScaledVector(dirs(c.az, c.el), c.d), g, c.f || 34); }
  H.cam.near = Math.max(0.003, d * 0.01); H.cam.far = 60000; H.cam.updateProjectionMatrix();
  ocean.userData.follow(H.cam);
  H.key.position.copy(g).addScaledVector(SUN, d * 3 + 60); H.key.target.position.copy(g); H.key.target.updateMatrixWorld();
  const sc = H.key.shadow.camera, ss = Math.min(260, d * 0.9 + 0.2); Object.assign(sc, { left: -ss, right: ss, top: ss, bottom: -ss, near: 0.5, far: d * 6 + 500 }); sc.updateProjectionMatrix();
  H.key.shadow.normalBias = Math.max(0.0005, d * 0.002); H.key.shadow.bias = -0.0004;
  // --- HUD
  hudShow("weigh", win(t, W("hook", "loaded") - 0.2, W("hook", "under") + 0.6, 0.3, 0.4));
  H.$("lenN").textContent = `${Math.round(333 * ease(clamp((t - W("deck", "build") + 0.2) / 1.2)))} m`; H.$("lenS").textContent = t > W("deck", "three") - 0.2 ? "≈ 3 football pitches" : "";
  hudShow("len", win(t, W("deck", "build") - 0.2, W("deck", "flat") + 0.4, 0.3, 0.4));
  callout("deck", t, W("deck", "steel") - 0.2, W("deck", "slip") + 0.4, V(-3, D, 33), 760, 1150);
  hudShow("rollL", win(t, W("short", "land") - 0.2, end("short") + 0.6, 0.3, 0.4)); hudShow("rollC", win(t, W("short", "here") - 0.2, end("short") + 0.6, 0.3, 0.4));
  callout("shuttle", t, W("cat", "shuttle") - 0.1, W("cat", "pistons") - 0.2, V(CAT.x, D + 0.15, CAT.z0 + 1.2), 300, 1180);
  callout("pistons", t, W("cat", "pistons") - 0.1, T.launch - 0.1, V(CAT.x + 0.42, CP.yC, CAT.z0 - 0.5), 760, 1250);
  callout("jbd", t, W("cat", "nose") - 0.3, W("cat", "pistons") - 0.3, V(CAT.x - 4, D + 3.5, CAT.z0 - 12.3), 300, 900);
  let spK = 0;
  if (t < at("land") - 1) { const vC = t < T.launch ? 0 : t < T.launch + TL ? AL * (t - T.launch) : VL + 8 * (t - T.launch - TL);
    H.$("spN").textContent = String(Math.round(vC * 3.6)); H.$("spT").textContent = t < T.launch ? "" : `${Math.min(TL, t - T.launch).toFixed(1)} s · ${Math.round(Math.min(s, CAT.stroke))} m`;
    spK = win(t, T.launch - 0.6, T.launch + TL + 1.4, 0.3, 0.5); }
  else { const vT = t < T.trap ? VT : t < T.trap + TT ? VT - AT * (t - T.trap) : 0;
    H.$("spN").textContent = String(Math.round(vT * 3.6)); H.$("spT").textContent = t < T.trap ? "approach" : `stopped in ${Math.round(Math.min(STOP, ls - SCATCH))} m`;
    spK = Math.max(win(t, T.trap - 0.8, T.trap + TT + 1.2, 0.3, 0.5), win(t, at("land") + 0.3, end("land"), 0.3, 0.3)); }
  hudShow("spd", spK);
  callout("hook", t, W("land", "hook") - 0.2, end("land") + 0.3, HOOKP(), 760, 1220);
  callout("wire", t, end("land") - 0.3, W("wire", "twisted"), LP(WIRES[2], -3, 0.05), 300, 1180);
  callout("strand", t, W("wire", "twisted") - 0.1, end("wire") + 0.4, CM.group.localToWorld(V(0.0117, 0, 0.0005)), 760, 1180);
  callout("onewire", t, W("wire", "wires") - 0.3, end("wire") + 0.4, CM.group.localToWorld(V(0.0159, 0, 0.0005)), 300, 1290);
  callout("engine", t, W("engine", "machine") - 0.1, end("engine") + 0.3, AR.engines[2].eg.localToWorld(V(-2, 0.6, 0)), 760, 1250);
  hudShow("full", win(t, W("throttle", "full") - 0.3, W("throttle", "misses") - 0.3, 0.3, 0.3));
  hudShow("miss", win(t, W("throttle", "misses") - 0.2, end("throttle") + 0.3, 0.3, 0.4));
  hudShow("ang", win(t, W("angle", "angled") - 0.3, end("angle") + 0.4, 0.3, 0.4));
  callout("parkedL", t, W("angle", "parked") - 0.3, end("angle") + 0.4, V(-26, D, 110), 760, 1250);
  hudShow("jets", win(t, at("hangar") - 0.2, W("hangar", "lift") - 0.2, 0.3, 0.4));
  callout("lift", t, W("hangar", "lift") - 0.1, end("hangar") + 0.2, IN.plat.getWorldPosition(V()).add(V(-6, 0.3, 0)), 300, 1180);
  callout("hangar", t, W("hangar", "hangar") - 0.2, at("power") + 0.4, V(-6, IN.HF + 4, -40), 760, 1250);
  callout("reactor", t, W("power", "reactors") - 0.2, end("power") + 0.2, IN.reactors[0].getWorldPosition(V()).add(V(0, 2.5, 0)), 300, 1180);
  callout("prop", t, W("power", "propellers") - 0.2, end("power") + 0.2, IN.shafts[1].prop.getWorldPosition(V()), 760, 1300);
  hudShow("years", win(t, W("power", "run") - 0.3, end("power") + 0.4, 0.3, 0.4));
  hudShow("ppl", win(t, W("people", "five") - 0.3, end("people") + 0.4, 0.3, 0.4));
  scaleBar(d, win(t, W("wire", "thicker") - 0.3, end("wire") + 0.3, 0.4, 0.4));
});
await H.ready();
