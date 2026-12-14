// HOW A BOAT BECOMES AN AIRCRAFT CARRIER — v2, built shot for shot on the owner's reference: a chain of
// "problem → fix → this is a ___", a CARRIER KIT checklist that fills up, a big keyword caption on each beat, one shot per line.
// Real-size world in metres (carrier 333 m, bow +z, deck at D). Models: CC BY carrier, destroyer, fishing boat; CC BY-NC-SA jet
// (this film is for personal, non-commercial use), Rocketbox crew (MIT), Poly Haven sky + textures (CC0).
import { THREE, H } from "./kit/hd.js";
import { RGBELoader } from "./kit/lib/jsm/loaders/RGBELoader.js";
import { RoundedBoxGeometry } from "./kit/lib/jsm/geometries/RoundedBoxGeometry.js";
import * as SkeletonUtils from "./kit/lib/jsm/utils/SkeletonUtils.js";
import { buildOcean } from "./ocean.js";
import { loadCarrier, loadJet, loadBoat, loadDestroyer, CV } from "./world.js";
import { nonSkid, buildCatapult, buildArrest, buildInside, CAT, LAND0, LDIR, LSIDE, WIRES, ANG, CAB_R } from "./detail.js";
import { loadAvatar, HTEXP } from "./kit/humans.js";
const { V, clamp, smooth, prog, at, end, look, hudEl, hudShow } = H;
const scene = H.scene;
window.FADEIN = 0.3; window.FADEOUT = 1.0; window.THREE = THREE; window.NOENDCARD = 1;
H.$("endc").style.display = "none";
const sm = (x) => smooth(clamp(x));
const span = (t, a, b) => sm(prog(t, a, b));
const lerp = (a, b, k) => a + (b - a) * k;

// ---------------------------------------------------------------- word times (+ word-timed subtitles)
let WORDS = {}; try { WORDS = await (await fetch("vo/words.json")).json(); } catch (e) {}
const norm = (s) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
function W(key, word, nth = 0) {
  const AL = { sixty: ["60"], five: ["5000"], barbershop: ["barber"], hangar: ["hanger"], twenty: ["20"], zero: ["0"] }, cand = [word, ...(AL[norm(word)] || [])].map(norm);   // (whisper writes numbers as digits)
  const w = WORDS[key]; if (w) { let n = 0; for (const [tx, a] of w) if (cand.some((c) => norm(tx) === c || norm(tx).startsWith(c))) { if (n++ === nth) return at(key) + a; } }
  const L = H.L[key], ws = L.text.split(" "), tot = ws.reduce((s, x) => s + x.length + 2, 0); let acc = 0, n = 0;
  for (const x of ws) { if ((norm(x) === norm(word) || norm(x).startsWith(norm(word))) && n++ === nth) return L.at + (acc / tot) * L.dur; acc += x.length + 2; }
  console.log("W miss", key, word, nth); return L.at;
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
// reflections + ambient from the sky photo with its sun clipped (the key light is the sun; the raw sun through a coarse mip = a square glow)
const ENV = HDR.clone(); { const src = HDR.image.data, half = src instanceof Uint16Array, d = half ? new Uint16Array(src.length) : new Float32Array(src.length);
  for (let i = 0; i < src.length; i++) { const v = half ? THREE.DataUtils.fromHalfFloat(src[i]) : src[i]; const c = Math.min(v, 3.0); d[i] = half ? THREE.DataUtils.toHalfFloat(c) : c; }
  ENV.image = { data: d, width: HDR.image.width, height: HDR.image.height }; ENV.needsUpdate = true; }
H.eqrTex = ENV; H.eqrU.uEqrRot.value = 0;
const BG = HDR.clone(); BG.mapping = THREE.EquirectangularReflectionMapping; BG.needsUpdate = true; scene.background = BG;
H.backdrop.visible = false; H.floor.visible = false;
H.bloom.enabled = false; H.bloom.strength = 0;   // owner rule: no bloom
H.key.intensity = 2.6; H.key.color.set(0xfff0dc); H.hemi.intensity = 0.2; H.envK.value = 0.9; H.rimA.intensity = 0; H.rimB.intensity = 0;
H.key.shadow.mapSize.set(4096, 4096);
const SUN = V(0.45, 0.62, -0.64).normalize();

// ---------------------------------------------------------------- the world
const ocean = buildOcean(HDR), OU = ocean.userData.U; scene.add(ocean); OU.uSun.value.copy(SUN);
const carrier = await loadCarrier(); scene.add(carrier); const CU = carrier.userData, D = CU.deckY;
nonSkid(carrier);
const CP = buildCatapult(D); scene.add(CP.group); CP.under.visible = false;
const AR = buildArrest(D); scene.add(AR.group); AR.under.visible = false;
const IN = buildInside(D, CU.box); scene.add(IN.group); IN.mach.visible = false;
carrier.updateMatrixWorld(true);
const SHIPINV = carrier.matrixWorld.clone().invert(), OFFSHIP = new THREE.Matrix4().makeTranslation(0, 0, -1e6);
OU.uShip.value.copy(SHIPINV); OU.uShipDim.value.set(CV.beam / 2, CU.box.min.z + 6, CU.box.max.z - 6);
// the cutaway box (hangar shot) and the x-ray (reactor shot) on the carrier's own model
H.r.localClippingEnabled = true;
const CUT = [V(-1, 0, 0), V(1, 0, 0), V(0, -1, 0), V(0, 1, 0), V(0, 0, -1), V(0, 0, 1)].map((n) => new THREE.Plane(n, 0));
const CMATS = []; carrier.traverse((o) => { if (o.isMesh) for (const m of [o.material].flat()) if (!CMATS.includes(m)) CMATS.push(m); });
// the cut faces: the hull's inner side shows as plain grey steel (back faces), as in a cutaway drawing (the deck, with its
// coplanar downward-facing twin, stays one-sided)
const backGrey = (src) => src.replace("#include <map_fragment>", "#include <map_fragment>\n if (!gl_FrontFacing) diffuseColor.rgb = vec3(0.30, 0.32, 0.35);");
for (const m of CMATS) { m.clippingPlanes = CUT; m.clipIntersection = true; m.clipShadows = true; m.needsUpdate = true;
  if (m.side !== THREE.DoubleSide) continue;
  const prev = m.onBeforeCompile; m.onBeforeCompile = (sh, r) => { if (prev) prev.call(m, sh, r); sh.fragmentShader = backGrey(sh.fragmentShader); };
  m.customProgramCacheKey = () => "cut" + (m.name || "") + m.uuid; }
function cutBox(a, b) { if (!a) { CUT.forEach((p) => { p.normal.set(0, 1, 0); p.constant = 1e6; }); return; }   // (intersection of "everything" = nothing clipped)
  [[-1, 0, 0, a.x], [1, 0, 0, -b.x], [0, -1, 0, a.y], [0, 1, 0, -b.y], [0, 0, -1, a.z], [0, 0, 1, -b.z]].forEach(([x, y, z, c], i) => { CUT[i].normal.set(x, y, z); CUT[i].constant = c; }); }
cutBox(null);
let ghostK = -1; const ghost = (k) => { if (k === ghostK) return; ghostK = k; for (const m of CMATS) { const g = k > 0.002; if (m.transparent !== g) { m.transparent = g; m.needsUpdate = true; } m.opacity = 1 - k; m.depthWrite = k < 0.5; } };

// ---------------------------------------------------------------- jets: the model (nose +z) + tail hook, launch bar, afterburner flames
let WH_R = [0.43, 0.43, 0.3]; const J0 = await loadJet(); J0.userData = {};   // (Object3D.clone JSON-copies userData)
const gearBox = new THREE.Box3(); J0.updateMatrixWorld(true);
J0.traverse((m) => { if (m.isMesh && /landingon/i.test((m.parent?.name || "") + m.name)) gearBox.expandByObject(m); });
const JB0 = new THREE.Box3().setFromObject(J0);
const NOSEZ = gearBox.isEmpty() ? 4.6 : gearBox.max.z - 0.35, TAILZ = JB0.min.z;
J0.traverse((m) => { if (m.isMesh && /landingoff/i.test((m.parent?.name || "") + m.name)) m.visible = false; });
{ // the gear is one merged mesh: cut each wheel's triangles out into its own spinning part (pivot at the axle)
  let gear; J0.traverse((m) => { if (m.isMesh && /landingon_/i.test(m.parent?.name || "") && m.geometry.index) gear = m; });
  const G = gear.geometry, P = G.attributes.position, Wp = []; const v = V();
  for (let i = 0; i < P.count; i++) Wp.push(v.fromBufferAttribute(P, i).applyMatrix4(gear.matrixWorld).clone());
  const wheelAt = (sel) => { const pts = Wp.filter(sel); const ymin = Math.min(...pts.map((q) => q.y)); const low = pts.filter((q) => q.y < ymin + 0.03);
    const cx = low.reduce((a, q) => a + q.x, 0) / low.length, cz = low.reduce((a, q) => a + q.z, 0) / low.length; let r = 0;
    for (let y0 = ymin; y0 < ymin + 1.0; y0 += 0.05) { const b = pts.filter((q) => q.y >= y0 && q.y < y0 + 0.05 && Math.abs(q.z - cz) < 0.7); if (b.length) r = Math.max(r, (Math.max(...b.map((q) => q.z)) - Math.min(...b.map((q) => q.z))) / 2); }
    const xs = pts.filter((q) => Math.hypot(q.y - (ymin + r), q.z - cz) < r * 1.02).map((q) => q.x); return { c: V(cx, ymin + r, cz), r, x0: Math.min(...xs), x1: Math.max(...xs) }; };
  const WH = [wheelAt((q) => q.x < -0.6 && q.z < 0), wheelAt((q) => q.x > 0.6 && q.z < 0), wheelAt((q) => Math.abs(q.x) < 0.4 && q.z > 2)];
  const idx = Array.from(G.index.array), keep = [], parts = WH.map(() => []);
  for (let t = 0; t < idx.length; t += 3) { const tri = [idx[t], idx[t + 1], idx[t + 2]]; let w = -1;
    WH.forEach((h, k) => { if (tri.every((n) => { const q = Wp[n]; return q.x >= h.x0 - 0.01 && q.x <= h.x1 + 0.01 && Math.hypot(q.y - h.c.y, q.z - h.c.z) < h.r * 1.03; })) w = k; });
    (w < 0 ? keep : parts[w]).push(...tri); }
  G.setIndex(keep); const inv = gear.matrixWorld.clone().invert(); WH_R = WH.map((h) => h.r);
  WH.forEach((h, k) => { const g2 = new THREE.BufferGeometry(); for (const [nm, at] of Object.entries(G.attributes)) g2.setAttribute(nm, at.clone()); g2.setIndex(parts[k]);   // (own copy: translating a shared attribute moved the whole gear)
    const cL = h.c.clone().applyMatrix4(inv), axL = h.c.clone().add(V(1, 0, 0)).applyMatrix4(inv).sub(cL).normalize();
    g2.translate(-cL.x, -cL.y, -cL.z); const piv = new THREE.Group(); piv.name = "wheel" + k; piv.position.copy(cL); piv.userData.ax = axL.toArray();
    const wm = new THREE.Mesh(g2, gear.material); wm.castShadow = wm.receiveShadow = true; piv.add(wm); gear.add(piv); });
  console.log("wheels", JSON.stringify(WH.map((h) => [h.c.toArray().map((x) => +x.toFixed(2)), +h.r.toFixed(2), parts[WH.indexOf(h)].length / 3]))); }
const hookM = new THREE.MeshStandardMaterial({ color: 0x45484c, metalness: 0.8, roughness: 0.4 });
const flameTex = (() => { const c = document.createElement("canvas"); c.width = 128; c.height = 512; const g = c.getContext("2d");
  for (let y = 0; y < 512; y++) { const u = y / 512, w = 60 * (1 - u) ** 0.7 + 2, a = (1 - u) ** 1.4; const gr = g.createLinearGradient(64 - w, 0, 64 + w, 0);
    const core = u < 0.25 ? `rgba(255,${200 + 40 * (1 - u * 4)},${150 + 80 * (1 - u * 4)},${a})` : `rgba(255,${150 - u * 80},${60 - u * 40},${a * 0.9})`;
    gr.addColorStop(0, "rgba(255,120,40,0)"); gr.addColorStop(0.5, core); gr.addColorStop(1, "rgba(255,120,40,0)"); g.fillStyle = gr; g.fillRect(0, y, 128, 1);
    if (u > 0.12 && u < 0.7 && Math.floor(u * 14) % 2 === 0) { g.fillStyle = `rgba(255,240,210,${0.25 * a})`; g.fillRect(64 - w * 0.35, y, w * 0.7, 1); } }   // shock diamonds
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
const glowTex = (() => { const c = document.createElement("canvas"); c.width = c.height = 128; const g = c.getContext("2d"); const gr = g.createRadialGradient(64, 64, 2, 64, 64, 62);
  gr.addColorStop(0, "rgba(255,240,210,1)"); gr.addColorStop(0.35, "rgba(255,150,60,0.7)"); gr.addColorStop(1, "rgba(255,90,30,0)"); g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
// the hook arm points aft (-z): a NEGATIVE x rotation swings its tip DOWN to the deck (positive lifted it, upside down)
const HOOK = { y: 1.15, z: -5.6, L: 3.2 };
const HOOKUP = 0.05, HOOKDN = -Math.asin((HOOK.y - 0.05 - 0.3) / HOOK.L);   // down: the claw's lowest point just touches the deck (jet on its wheels)
const stripeTex = (() => { const c = document.createElement("canvas"); c.width = 16; c.height = 128; const g = c.getContext("2d");
  for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? "#1b1b1b" : "#e8e4da"; g.fillRect(0, i * 16, 16, 16); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
const hookShankM = new THREE.MeshStandardMaterial({ map: stripeTex, metalness: 0.3, roughness: 0.45 }), hookPtM = new THREE.MeshStandardMaterial({ color: 0x9a9da2, metalness: 0.9, roughness: 0.3 });
function addParts(j) {
  // tailhook, as on real carrier jets: a striped steel shank hinged under the rear fuselage between the engines; lowered it trails
  // aft and down so its hook point rides the deck behind the main wheels and scoops up a cable lying across the deck
  const piv = new THREE.Group(); piv.position.set(0, HOOK.y, HOOK.z); j.add(piv);
  const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.075, HOOK.L, 16), hookShankM); arm.rotation.x = Math.PI / 2; arm.position.z = -HOOK.L / 2; piv.add(arm);
  const heel = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.16, 16), hookM); heel.rotation.z = Math.PI / 2; piv.add(heel);
  const pt = new THREE.Group(); pt.position.z = -HOOK.L; piv.add(pt);
  // the hook point, modelled on real carrier tailhooks (F/A-18, F-14): a chunky forged steel head, wider than the shank, with a flat
  // shoe that skids on the deck and a toe curling forward under a deep throat that opens toward the nose, so the cable lying across
  // the deck slides into the throat as the jet rolls over it. Side profile (z forward, y up), extruded sideways, kept level to the
  // deck when the shank is lowered
  const sh = new THREE.Shape(); const P = [[0.16, 0.06], [-0.08, 0.065], [-0.19, 0.01], [-0.26, -0.09], [-0.26, -0.19], [-0.17, -0.27], [0.04, -0.295], [0.19, -0.27],
    [0.3, -0.2], [0.27, -0.165], [0.17, -0.175]];
  for (let k = 0; k <= 12; k++) { const an = -1.05 - (k / 12) * (2 * Math.PI - 2.1); P.push([0.03 + 0.062 * Math.cos(an), -0.11 + 0.062 * Math.sin(an)]); }   // the throat: a round notch that fits the cable
  P.push([0.16, -0.035]);
  sh.moveTo(P[0][0], P[0][1]); for (let i = 1; i < P.length; i++) sh.lineTo(P[i][0], P[i][1]);
  const hg = new THREE.ExtrudeGeometry(sh, { depth: 0.14, bevelEnabled: true, bevelThickness: 0.025, bevelSize: 0.02, bevelSegments: 3, curveSegments: 4 });
  hg.translate(0, 0, -0.07); hg.rotateY(-Math.PI / 2); hg.computeVertexNormals();   // shape x -> jet z (forward), extrude -> jet x (sideways)
  const clawM = new THREE.Mesh(hg, hookPtM); clawM.rotation.x = -HOOKDN; pt.add(clawM);
  const bar = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.08, 1.4), hookM.clone()); bar.position.set(0, 0.32, NOSEZ + 0.55); bar.rotation.x = 0.38; j.add(bar);
  const fl = []; for (const s of [-1, 1]) { const m = new THREE.Group(); m.position.set(s * 0.9, 1.8, -9.27); m.visible = false; j.add(m); fl.push(m);   // (measured nozzle centres)
    const fm = () => new THREE.MeshBasicMaterial({ map: flameTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    for (const r of [0, Math.PI / 3, -Math.PI / 3]) { const pl = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 4.2), fm()); pl.rotation.set(Math.PI / 2, 0, 0); pl.rotateY(r); pl.position.z = -2.1; m.add(pl); }
    const gw = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.5), new THREE.MeshBasicMaterial({ map: glowTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); gw.position.z = -0.15; m.add(gw); }
  j.userData.hook = piv; j.userData.bar = bar; piv.rotation.x = HOOKUP;
  j.userData.ab = (k) => fl.forEach((m) => { m.visible = k > 0.02; m.scale.set(0.8 + 0.2 * k, 0.8 + 0.2 * k, 0.5 + 0.5 * k); m.children.forEach((c) => (c.material.opacity = 0.8 * k)); });
  return j; }
const mkJet = () => { const j = addParts(J0.clone(true)); const ws = []; j.traverse((o) => { if (/^wheel\d$/.test(o.name)) ws.push(o); });
  j.userData.roll = (dist) => ws.forEach((w) => w.quaternion.setFromAxisAngle(V(...w.userData.ax), dist / WH_R[+w.name.slice(5)])); return j; };
const jFly = mkJet(), jCat = mkJet(), jLand = mkJet(), jMiss = mkJet(), jC = mkJet(), jBolt = mkJet(), jLift = mkJet(), jEnd = mkJet();
[jFly, jCat, jLand, jMiss, jC, jBolt, jLift, jEnd].forEach((j) => scene.add(j));

// jets parked on deck: each wholly on the deck (raycast at nose, tail, wing tips)
const RC = new THREE.Raycaster(); carrier.updateMatrixWorld(true);
const deckAt = (x, z) => { RC.set(V(x, D + 40, z), V(0, -1, 0)); const h = RC.intersectObject(carrier, true)[0]; return h && Math.abs(h.point.y - D) < 0.4; };
const onDeck = (x, z, r) => { const f = V(Math.sin(r), 0, Math.cos(r)), sd = V(Math.cos(r), 0, -Math.sin(r));
  return [[9.6, 0], [-9.6, 0], [0, 6.6], [0, -6.6], [-4, 6.4], [-4, -6.4]].every(([a, b]) => { const p = V(x, 0, z).addScaledVector(f, a).addScaledVector(sd, b); return deckAt(p.x, p.z); }); };
const placeSet = (cands, gap) => { const out = []; for (const [x, z, r] of cands) if (onDeck(x, z, r) && out.every((p) => Math.hypot(p[0] - x, p[1] - z) > gap)) out.push([x, z, r]); return out; };
const mkSet = (list) => list.map(([x, z, r]) => { const j = mkJet(); j.position.set(x, D, z); j.rotation.y = r; j.userData.bar.visible = false; scene.add(j); return j; });
const few = mkSet(placeSet([[-26, -32, -0.9], [-26, -20, -0.9], [-26, -8, -0.9], [-27, -150, 0.7], [-27, -137, 0.7]], 10));
const packC = []; for (let z = -158; z <= 162; z += 9) for (let x = -32; x <= 34; x += 9.5) packC.push([x + (Math.round(z / 9) % 2) * 2, z, ((Math.round(z / 9) + Math.round(x / 9.5)) % 2 ? 1 : -1) * 0.6 + Math.PI]);
const nearLift = ([x, z]) => Math.abs(x + 12) < 15 && Math.abs(z - 16) < 20;
const packAll = placeSet(packC.filter((c) => !nearLift(c)), 8.6), packed = mkSet(packAll.filter((_, i) => Math.floor((i * 64) / packAll.length) !== Math.floor(((i - 1) * 64) / packAll.length)));   // ≈ 64 jets: a full air wing
const bowRows = mkSet(placeSet(packC.filter(([x, z]) => z > 75), 8.6));   // the rows the missed jet flies at
console.log("parked", few.length, packed.length, bowRows.length);
const HJ = []; for (let i = 0; i < 16; i++) { const j = mkJet(); j.position.set(-6 + (i % 2 ? 7.5 : -7.5), IN.HF, -105 + Math.floor(i / 2) * 24 + (i % 2) * 10); j.rotation.y = (i % 2 ? -1 : 1) * 0.4; j.userData.bar.visible = false; scene.add(j); HJ.push(j); }

// the fishing boat far out at sea; the giant plain ship that is flattened into the carrier; escorts; submarines
const boat = await loadBoat(); scene.add(boat); const BOATP = V(-1600, 0, 2600);
const bigShip = await loadDestroyer(); scene.add(bigShip); const BIGS = 333 / 128.5;
const esc = [await loadDestroyer(), await loadDestroyer(), await loadDestroyer()]; const ESCP = [V(-250, 0, 520), V(290, 0, 170), V(-210, 0, -560)]; esc.forEach((e, i) => { e.position.copy(ESCP[i]); scene.add(e); });
function submarine() { const g = new THREE.Group(), m = new THREE.MeshStandardMaterial({ color: 0x17191c, metalness: 0.25, roughness: 0.5 });
  const hull = new THREE.Mesh(new THREE.CapsuleGeometry(5.1, 100, 8, 32), m); hull.rotation.x = Math.PI / 2; g.add(hull);
  const sail = new THREE.Mesh(new RoundedBoxGeometry(2.6, 8.5, 9, 3, 0.6), m); sail.position.set(0, 7.2, 22); g.add(sail);
  for (const s of [-1, 1]) { const pl = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.35, 2.2), m); pl.position.set(s * 3.2, 8.5, 22.5); g.add(pl); }
  const fin = new THREE.Mesh(new THREE.BoxGeometry(0.4, 6, 4), m); fin.position.set(0, 3.5, -52); g.add(fin);
  g.traverse((o) => { if (o.isMesh) o.castShadow = o.receiveShadow = true; }); return g; }
const subs = [submarine(), submarine()]; const SUBP = [V(190, 0, -420), V(-330, 0, -60)]; subs.forEach((s, i) => { s.position.copy(SUBP[i]); scene.add(s); });

// a glowing yellow highlight on each arresting cable (the "steel cables" and "arresting wire" shots: which cable we mean)
const CABHI = AR.wires.map((w) => { const m = new THREE.Mesh(new THREE.TubeGeometry(w.curve, 160, 0.11, 10), new THREE.MeshBasicMaterial({ color: 0xffd23f, transparent: true, opacity: 0, depthWrite: false }));
  m.position.y = 0.04; m.renderOrder = 6; m.visible = false; scene.add(m); return m; });
// the slingshot explained: the shuttle lit, an arrow down the track, labels that point at the parts
const shGlow = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.24, 1.25), new THREE.MeshBasicMaterial({ color: 0xffd23f, transparent: true, opacity: 0, depthWrite: false })); shGlow.position.y = 0.1; CP.shuttle.add(shGlow);
const arrowTex = (() => { const c = document.createElement("canvas"); c.width = 64; c.height = 1024; const g = c.getContext("2d"); g.fillStyle = "#ffd23f";
  g.fillRect(22, 120, 20, 900); g.beginPath(); g.moveTo(32, 0); g.lineTo(62, 130); g.lineTo(2, 130); g.fill(); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
const arrow = new THREE.Mesh(new THREE.PlaneGeometry(3, CAT.stroke - 6), new THREE.MeshBasicMaterial({ map: arrowTex, transparent: true, opacity: 0, depthWrite: false }));
arrow.rotation.x = -Math.PI / 2; arrow.rotation.z = Math.PI; arrow.position.set(CAT.x + 3.2, D + 0.08, CAT.z0 + 3 + (CAT.stroke - 6) / 2); arrow.renderOrder = 6; scene.add(arrow);
const TAGS = {}; const tag = (id, text) => { TAGS[id] = hudEl("tag_" + id, `<div style="font:800 40px D, sans-serif;color:#ffd23f;-webkit-text-stroke:3px #000;paint-order:stroke fill;text-shadow:0 4px 14px rgba(0,0,0,.8);white-space:nowrap">${text}</div><div style="width:4px;height:70px;background:#ffd23f;margin:4px auto 0;box-shadow:0 0 0 2px #000"></div>`, { left: "0", top: "0", transform: "translate(-50%,-100%)" }); };
tag("bar", "LAUNCH BAR"); tag("shut", "SHUTTLE"); tag("pist", "STEAM PISTON"); tag("hold", "HOLDBACK"); tag("free", "BAR SLIPS OFF"); tag("stop", "SHUTTLE STOPS");
// how the jet is tied to the slingshot (US Navy CVN catapults): the launch bar on the nose gear drops into the shuttle's spreader; a
// holdback bar from the nose gear to the deck keeps the jet still at full power; the shuttle sticks up through the slot from two
// steam pistons in slotted cylinders under the deck. Steam slams the pistons forward, the holdback lets go, the shuttle drags the jet
// down the track; at the end a water brake stops the shuttle and the launch bar simply slides out of it — the jet flies free.
const SECP = new THREE.Plane(V(1, 0, 0), 1e6);   // section: the near half of the cylinders cut away
CP.under.traverse((o) => { if (o.isMesh && (o.geometry.type === "TorusGeometry" || (o.geometry.type === "CylinderGeometry" && o.geometry.parameters.openEnded))) { o.material = o.material.clone(); o.material.clippingPlanes = [SECP]; o.material.side = THREE.DoubleSide; } });
const steamM = new THREE.MeshBasicMaterial({ color: 0xcfe6ff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
const steam = [-1, 1].map((sd) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 1, 20), steamM); m.rotation.x = Math.PI / 2; m.position.x = CAT.x + sd * 0.42; m.position.y = CP.yC; scene.add(m); return m; });
const holdM = new THREE.MeshStandardMaterial({ color: 0xffd23f, emissive: 0x4a3800, metalness: 0.5, roughness: 0.4 });
const holdG = new THREE.Group(); scene.add(holdG);   // the holdback: pivots on its deck fitting, its top end clipped to the nose gear
const holdBar = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 1.9, 12), holdM); holdBar.position.y = 0.95; holdG.add(holdBar);
const holdFit = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.12, 0.3), new THREE.MeshStandardMaterial({ color: 0x3a3d41, metalness: 0.7, roughness: 0.4 })); scene.add(holdFit);
const secBack = new THREE.Mesh(new THREE.PlaneGeometry(CAT.z1 - CAT.z0 + 16, 3.4), new THREE.MeshStandardMaterial({ color: 0x2b2f34, metalness: 0.3, roughness: 0.8 }));
secBack.rotation.y = -Math.PI / 2; secBack.position.set(CAT.x + 1.1, D - 1.75, (CAT.z0 + CAT.z1) / 2); secBack.visible = false; scene.add(secBack);
const BARTIP = 0.55 + 0.7 * Math.cos(0.38);   // launch bar tip ahead of NOSEZ when lowered
const placeTag = (id, wp, k) => { if (k <= 0) return; const q = wp.clone().project(H.cam); TAGS[id].style.left = `${((q.x + 1) / 2 * 1080).toFixed(0)}px`; TAGS[id].style.top = `${((1 - q.y) / 2 * 1920).toFixed(0)}px`; hudShow("tag_" + id, k); };
// the landing strip overlay for the "angle it" shot (straight → angled to port)
const strip = new THREE.Group(); strip.position.set(LAND0.x - 2.5, D + 0.12, LAND0.z); scene.add(strip);
{ const fill = new THREE.Mesh(new THREE.PlaneGeometry(24, 230), new THREE.MeshBasicMaterial({ color: 0xffd23f, transparent: true, opacity: 0.28, depthWrite: false })); fill.rotation.x = -Math.PI / 2; fill.position.z = 115; strip.add(fill);
  for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 230), new THREE.MeshBasicMaterial({ color: 0xffd23f, transparent: true, opacity: 0.95, depthWrite: false })); e.rotation.x = -Math.PI / 2; e.position.set(s * 12, 0.01, 115); strip.add(e); } }

// ---------------------------------------------------------------- the deck crew (Rocketbox worker, float vest recoloured)
async function crewman(col) {
  const P = await loadAvatar("rb-worker"); scene.add(P.root);
  const img = await new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.src = "kit/models/rb-worker/m107_body_color.jpg"; });
  const cv = document.createElement("canvas"); cv.width = img.width; cv.height = img.height; const c = cv.getContext("2d"); c.drawImage(img, 0, 0);
  const id = c.getImageData(0, 0, cv.width, cv.height), d = id.data, tc = new THREE.Color(col);
  for (let i = 0; i < d.length; i += 4) { const r = d[i] / 255, g = d[i + 1] / 255, b = d[i + 2] / 255; const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
    if (r > 0.45 && r > g * 1.35 && g > b * 1.2 && mx - mn > 0.25) { const l = (r + g + b) / 3 / 0.55; d[i] = Math.min(255, tc.r * 255 * l); d[i + 1] = Math.min(255, tc.g * 255 * l); d[i + 2] = Math.min(255, tc.b * 255 * l); } }
  c.putImageData(id, 0, 0); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
  const old = P.mats.body.map; if (old) t.flipY = old.flipY; P.mats.body.map = t; P.mats.body.needsUpdate = true; return P;
}
const CREWC = [0xffd21a, 0x2fb34a, 0x2d6cd6, 0xd23b2b, 0xf2f2f2, 0x8a4fd0];
const crew = []; for (const c of CREWC) crew.push(await crewman(c));
await Promise.all(HTEXP);
function pose(P, x, z, yaw, kind, k = 1) {
  for (const [n, b] of Object.entries(P.bones)) { b.quaternion.copy(P.restQ[n]); b.position.copy(P.restP[n]); }
  P.root.position.set(x, D, z); P.root.rotation.y = yaw; P.root.updateMatrixWorld(true);
  const fw = V(Math.sin(yaw), 0, Math.cos(yaw)), lf = V(Math.cos(yaw), 0, -Math.sin(yaw)), sh = (s) => P.wpos(`Bip01 ${s} UpperArm`);
  if (kind === "kneel") {
    const pel = P.bones["Bip01 Pelvis"]; const wp = pel.getWorldPosition(V()); wp.y -= 0.42; wp.addScaledVector(fw, -0.12); pel.parent.updateMatrixWorld(true); pel.position.copy(pel.parent.worldToLocal(wp)); P.root.updateMatrixWorld(true);
    const base = V(x, D, z);
    P.ik("L", "leg", base.clone().addScaledVector(fw, 0.42).addScaledVector(lf, 0.16).setY(D + 0.09), fw.clone());
    P.ik("R", "leg", base.clone().addScaledVector(fw, -0.55).addScaledVector(lf, -0.16).setY(D + 0.12), fw.clone().add(V(0, -0.6, 0)));
    P.root.updateMatrixWorld(true);
    P.ik("R", "arm", sh("R").add(V(0, 0.62 * (1 - k) + 0.12 * k, 0)).addScaledVector(fw, 0.55 * k + 0.1).addScaledVector(lf, -0.15), V(0, -1, 0).addScaledVector(lf, -0.4));
    P.ik("L", "arm", base.clone().addScaledVector(fw, 0.62).addScaledVector(lf, 0.35).setY(D + 0.06), V(0, -0.2, 0).addScaledVector(lf, 1));
  } else {
    P.ik("L", "arm", sh("L").add(V(0, -0.56, 0)).addScaledVector(lf, 0.12).addScaledVector(fw, 0.06), fw.clone().negate());
    P.ik("R", "arm", sh("R").add(V(0, -0.56, 0)).addScaledVector(lf, -0.12).addScaledVector(fw, 0.06), fw.clone().negate());
    if (kind === "wave") { P.root.updateMatrixWorld(true); P.ik("R", "arm", sh("R").add(V(0, 0.42, 0)).addScaledVector(lf, -0.3), V(0, -1, 0).addScaledVector(lf, -1)); }
  }
  P.root.updateMatrixWorld(true);
}
// "five thousand sailors": rows of sailors on deck (clones of the six, standing)
crew.forEach((P) => pose(P, 0, 0, 0, "stand"));
const SAILORS = []; for (let r = 0; r < 6; r++) for (let c = 0; c < 10; c++) { const o = SkeletonUtils.clone(crew[(r * 10 + c + r) % crew.length].root);
  o.position.set(-4 + c * 1.9 + (r % 2) * 0.6, D, 26 + r * 2.2); o.rotation.y = -Math.PI / 2 + 0.08 * Math.sin(r * 7 + c * 3); o.visible = false; scene.add(o); SAILORS.push(o); }

// ---------------------------------------------------------------- on board: the barbershop and the soft-serve ice cream machine (a room far from the sea)
const ROOM = V(4000, 40, 4000), room = new THREE.Group(); room.position.copy(ROOM); scene.add(room);
{ const wallM = new THREE.MeshStandardMaterial({ color: 0xc4c9cd, roughness: 0.7, side: THREE.BackSide });
  const box = new THREE.Mesh(new THREE.BoxGeometry(12, 3.2, 14), wallM); box.position.y = 1.6; room.add(box);
  const tile = document.createElement("canvas"); tile.width = tile.height = 256; const tg = tile.getContext("2d"); for (let i = 0; i < 8; i++) for (let k = 0; k < 8; k++) { tg.fillStyle = (i + k) % 2 ? "#202226" : "#ebe8e1"; tg.fillRect(i * 32, k * 32, 32, 32); }
  const tt = new THREE.CanvasTexture(tile); tt.colorSpace = THREE.SRGBColorSpace; tt.wrapS = tt.wrapT = THREE.RepeatWrapping; tt.repeat.set(6, 7); tt.anisotropy = 8;
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(12, 14), new THREE.MeshStandardMaterial({ map: tt, roughness: 0.3 })); floor.rotation.x = -Math.PI / 2; floor.position.y = 0.02; room.add(floor);
  for (const z of [-4, 0, 4]) for (const x of [-3, 3]) { const lt = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.05, 2.4), new THREE.MeshBasicMaterial({ color: 0xfff6e8 })); lt.position.set(x, 3.17, z); room.add(lt); }
  // barber chair: chrome base and post, red leather seat, back, headrest, arms, foot rest; a mirror and a counter behind it
  const chrome = new THREE.MeshStandardMaterial({ color: 0xe8eaed, metalness: 1, roughness: 0.12 }), leather = new THREE.MeshPhysicalMaterial({ color: 0x8a1414, roughness: 0.42, clearcoat: 0.5, clearcoatRoughness: 0.4 });
  const ch = new THREE.Group(); ch.position.set(-2.5, 0, -3.6); ch.rotation.y = 0.35; room.add(ch);
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.38, 0.06, 40), chrome); base.position.y = 0.03; ch.add(base);
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.42, 24), chrome); post.position.y = 0.27; ch.add(post);
  const seat = new THREE.Mesh(new RoundedBoxGeometry(0.62, 0.16, 0.6, 4, 0.06), leather); seat.position.y = 0.55; ch.add(seat);
  const back = new THREE.Mesh(new RoundedBoxGeometry(0.6, 0.72, 0.13, 4, 0.06), leather); back.position.set(0, 0.95, -0.3); back.rotation.x = -0.18; ch.add(back);
  const head = new THREE.Mesh(new RoundedBoxGeometry(0.3, 0.15, 0.12, 4, 0.05), leather); head.position.set(0, 1.42, -0.4); ch.add(head);
  for (const s of [-1, 1]) { const arm = new THREE.Mesh(new RoundedBoxGeometry(0.1, 0.06, 0.5, 3, 0.025), chrome); arm.position.set(s * 0.36, 0.78, -0.02); ch.add(arm);
    const st = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.2, 12), chrome); st.position.set(s * 0.36, 0.66, 0.15); ch.add(st); }
  const foot = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.03, 0.22), chrome); foot.position.set(0, 0.22, 0.5); foot.rotation.x = 0.4; ch.add(foot);
  const mirror = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.2), new THREE.MeshStandardMaterial({ color: 0xdfe6ea, metalness: 0.9, roughness: 0.08 })); mirror.position.set(-2.5, 1.7, -6.95); room.add(mirror);
  const counter = new THREE.Mesh(new THREE.BoxGeometry(3, 0.9, 0.55), new THREE.MeshStandardMaterial({ color: 0x3b2a1e, roughness: 0.6 })); counter.position.set(-2.5, 0.45, -6.7); room.add(counter);
  const pole = new THREE.Group(); pole.position.set(-0.6, 1.6, -6.9); room.add(pole);   // the barber's pole
  { const c2 = document.createElement("canvas"); c2.width = 64; c2.height = 256; const g2 = c2.getContext("2d"); g2.fillStyle = "#fff"; g2.fillRect(0, 0, 64, 256);
    for (let k = -4; k < 12; k++) { g2.fillStyle = k % 2 ? "#c8202a" : "#1f4fb0"; g2.beginPath(); g2.moveTo(0, k * 32); g2.lineTo(64, k * 32 + 40); g2.lineTo(64, k * 32 + 52); g2.lineTo(0, k * 32 + 12); g2.fill(); }
    const pt = new THREE.CanvasTexture(c2); pt.colorSpace = THREE.SRGBColorSpace; pt.wrapT = THREE.RepeatWrapping;
    const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.7, 32), new THREE.MeshStandardMaterial({ map: pt, roughness: 0.3 })); pole.add(cyl); room.userData.pole = pt;
    for (const y of [-0.38, 0.38]) { const cp = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.06, 32), chrome); cp.position.y = y; pole.add(cp); } }
  // the soft-serve machine: stainless cabinet, hopper lids, three taps with levers, drip tray, a cone with a swirl
  const steelM = new THREE.MeshStandardMaterial({ color: 0xc9cdd2, metalness: 1, roughness: 0.28 });
  const mc = new THREE.Group(); mc.position.set(3, 0, -5.6); room.add(mc);
  const cab = new THREE.Mesh(new RoundedBoxGeometry(0.75, 1.25, 0.8, 4, 0.03), steelM); cab.position.y = 0.625; mc.add(cab);
  const top = new THREE.Mesh(new RoundedBoxGeometry(0.75, 0.55, 0.8, 4, 0.03), steelM); top.position.y = 1.55; mc.add(top);
  for (const s of [-1, 1]) { const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.04, 24), steelM); lid.position.set(s * 0.18, 1.84, 0); mc.add(lid); }
  const head2 = new THREE.Mesh(new RoundedBoxGeometry(0.62, 0.16, 0.14, 3, 0.03), steelM); head2.position.set(0, 1.38, 0.46); mc.add(head2);
  for (let i = 0; i < 3; i++) { const sp = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.05, 0.12, 16), steelM); sp.position.set(-0.2 + i * 0.2, 1.25, 0.48); mc.add(sp);
    const lv = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.2, 0.03), new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.5 })); lv.position.set(-0.2 + i * 0.2, 1.5, 0.55); lv.rotation.x = -0.4; mc.add(lv); }
  const panel = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.12), new THREE.MeshBasicMaterial({ color: 0x2bd1ff })); panel.position.set(0, 1.68, 0.405); mc.add(panel);
  const tray = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.03, 0.2), steelM); tray.position.set(0, 0.92, 0.45); mc.add(tray);
  const cone = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.12, 20), new THREE.MeshStandardMaterial({ color: 0xc8924c, roughness: 0.8 })); cone.rotation.x = Math.PI; cone.position.set(0, 1.0, 0.48); mc.add(cone);
  const pts = []; for (let i = 0; i <= 24; i++) { const u = i / 24; pts.push(new THREE.Vector2(0.05 * (1 - u) * (1 + 0.25 * Math.sin(u * 18)) + 0.002, 0.11 * u)); }
  const swirl = new THREE.Mesh(new THREE.LatheGeometry(pts, 32), new THREE.MeshPhysicalMaterial({ color: 0xfaf3e6, roughness: 0.5, sheen: 0.3 })); swirl.position.set(0, 1.06, 0.48); mc.add(swirl); room.userData.swirl = swirl;
  room.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } }); box.castShadow = false;
}
const roomLights = [V(-2.5, 2.7, -2), V(3, 2.7, -3.5), V(0, 2.7, 2)].map((p) => { const l = new THREE.PointLight(0xfff1e0, 0, 16, 1.2); l.position.copy(p).add(ROOM); scene.add(l); return l; });
// the lift well: four steel walls from the deck down to the hangar ceiling, edge lights; the hangar ceiling gets a matching hole
const well = new THREE.Group(); scene.add(well); well.visible = false;
{ const wm = new THREE.MeshStandardMaterial({ color: 0x5c6167, roughness: 0.7, metalness: 0.3, side: THREE.DoubleSide }), hh = D - (IN.HF + 7.9);
  for (const [w, d, x, z] of [[16.2, 0.2, -12, 3.4], [16.2, 0.2, -12, 28.6], [0.2, 25.2, -20.1, 16], [0.2, 25.2, -3.9, 16]]) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, hh, d), wm); m.position.set(x, IN.HF + 7.9 + hh / 2, z); m.receiveShadow = true; well.add(m); }
  for (const [w, d, x, z] of [[16.2, 0.25, -12, 3.3], [16.2, 0.25, -12, 28.7], [0.25, 25.4, -20.2, 16], [0.25, 25.4, -3.8, 16]]) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.06, d), new THREE.MeshStandardMaterial({ color: 0xffd23f, roughness: 0.6 })); m.position.set(x, D + 0.03, z); well.add(m); } }
{ let ceil; IN.hang.traverse((o) => { if (o.isMesh && o.geometry.parameters && o.geometry.parameters.width === 33 && o.position.y > IN.HF + 7) ceil = o; });
  if (ceil) { IN.hang.remove(ceil); const y = ceil.position.y; for (const [x0, x1, z0, z1] of [[-22.5, 10.5, -115, 3.4], [-22.5, 10.5, 28.6, 95], [-22.5, -20.1, 3.4, 28.6], [-3.9, 10.5, 3.4, 28.6]]) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, 0.3, z1 - z0), ceil.material); m.position.set((x0 + x1) / 2, y, (z0 + z1) / 2); IN.hang.add(m); } } }
// hangar walls and lights (the hull's own model is cut away inside the hangar volume for that shot)
const HW = new THREE.Group(); IN.hang.add(HW);
{ const wm = new THREE.MeshStandardMaterial({ color: 0x8a9096, roughness: 0.75 });
  for (const s of [-1, 1]) { const w = new THREE.Mesh(new THREE.BoxGeometry(0.3, 8, 212), wm); w.position.set(-6 + s * 16.6, IN.HF + 4, -10); HW.add(w); }
  for (const z of [-115.5, 95.5]) { const w = new THREE.Mesh(new THREE.BoxGeometry(33.5, 8, 0.3), wm); w.position.set(-6, IN.HF + 4, z); HW.add(w); }
  for (let z = -110; z < 95; z += 8) for (const x of [-14, -6, 2]) { const lt = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.06, 4), new THREE.MeshBasicMaterial({ color: 0xf4f8ff })); lt.position.set(x, IN.HF + 7.6, z); HW.add(lt); } }
const hangLights = [-95, -60, -25, 10, 45, 80].map((z) => { const l = new THREE.PointLight(0xeef4ff, 0, 50, 1.2); l.position.set(-6, IN.HF + 6.8, z); scene.add(l); return l; });
// the reactors glow in the x-ray
IN.reactors.forEach((r) => { r.material = r.material.clone(); r.material.emissive = new THREE.Color(0x40e0ff); r.material.emissiveIntensity = 0; r.material.depthTest = false; r.renderOrder = 10; });

// ---------------------------------------------------------------- smoke, steam, sparks, splash: deterministic puffs (each frame from t alone)
const puffTex = (() => { const c = document.createElement("canvas"); c.width = c.height = 128; const g = c.getContext("2d"); const gr = g.createRadialGradient(64, 64, 4, 64, 64, 62);
  gr.addColorStop(0, "rgba(255,255,255,0.9)"); gr.addColorStop(0.5, "rgba(255,255,255,0.35)"); gr.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
const PUFFN = 300, puffs = []; for (let i = 0; i < PUFFN; i++) { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: puffTex, transparent: true, depthWrite: false, opacity: 0 })); m.visible = false; m.renderOrder = 5; scene.add(m); puffs.push(m); }
const rnd = (i, k) => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); };
let puffI = 0, EM = [];
/** an emitter: n puffs spawned evenly over [t0, t1] at pos(ts); each drifts by vel·age (+ spread), grows, fades over life */
const emit = (...a) => EM.push(a);
function runEmit(t, t0, t1, n, pos, { vel = V(0, 1, 0), spread = 1, size = [1, 4], life = 2, col = 0xffffff, op = 0.6, add = false } = {}) {
  for (let i = 0; i < n; i++) { const ts = t0 + ((t1 - t0) * i) / n, age = t - ts; if (age < 0 || age > life || puffI >= PUFFN) continue;
    const m = puffs[puffI++], u = age / life; const p = pos(ts, i).add(vel.clone().multiplyScalar(age)).add(V(rnd(i, 1) - 0.5, rnd(i, 2) * 0.5, rnd(i, 3) - 0.5).multiplyScalar(spread * (0.3 + u)));
    m.position.copy(p); m.quaternion.copy(H.cam.quaternion); m.scale.setScalar(lerp(size[0], size[1], Math.sqrt(u)) * (0.8 + 0.4 * rnd(i, 4)));
    m.material.color.set(col); m.material.blending = add ? THREE.AdditiveBlending : THREE.NormalBlending; m.material.opacity = op * (1 - u) * Math.min(1, age * 8); m.visible = true; } }

// ---------------------------------------------------------------- HUD: the CARRIER KIT checklist, big keyword captions, MPH counter, target rings
hudEl("kit", `<div style="font:800 30px D, sans-serif;color:#ffd23f;letter-spacing:2px;margin-bottom:8px">CARRIER KIT</div><div id="kitL"></div>`,
  { left: "30px", top: "110px", padding: "16px 20px 14px", background: "rgba(8,12,16,0.66)", border: "2px solid rgba(255,255,255,0.16)", borderRadius: "14px", minWidth: "300px" });
const KIT = [];
const CAPS = []; const cap = (t, text, col, dur = 1.6) => CAPS.push({ t, text, col, dur });
hudEl("cap", `<div id="capT" style="display:inline-block;font:900 112px/1.05 D, sans-serif;letter-spacing:-1px;-webkit-text-stroke:5px #000;paint-order:stroke fill;text-shadow:0 8px 26px rgba(0,0,0,0.7);max-width:1000px"></div>`,
  { left: "0", right: "0", top: "780px", textAlign: "center" });
hudEl("mph", `<div style="display:inline-block;font:900 150px/1 D, sans-serif;color:#ffd23f;-webkit-text-stroke:6px #000;paint-order:stroke fill;text-shadow:0 8px 26px rgba(0,0,0,0.7)"><span id="mphN">0</span> MPH</div>`,
  { left: "0", right: "0", top: "250px", textAlign: "center" });
hudEl("tgt", `<svg width="1080" height="1920" viewBox="0 0 1080 1920"><g id="tgtG" fill="none" stroke="#ff3b3b" stroke-width="7">
  <circle r="330" stroke-dasharray="44 22"/><circle r="225" stroke-width="5"/><circle r="120" stroke-dasharray="18 14"/>
  <line x1="-420" y1="0" x2="-250" y2="0"/><line x1="250" y1="0" x2="420" y2="0"/><line x1="0" y1="-420" x2="0" y2="-250"/><line x1="0" y1="250" x2="0" y2="420"/></g></svg>`, { left: "0", top: "0" });
const C = { red: "#ff4545", yel: "#ffd23f", grn: "#3dff6e", wht: "#ffffff" };

// ---------------------------------------------------------------- the timeline (each beat keyed to the voice's words)
const T = {};
T.land = W("park", "boat") + 0.1;                         // the jet sets down on the boat
T.sink = [W("sink", "and") - 0.1, end("sink") + 0.4];    // the boat floods and goes under
T.flat = [W("build", "flatten") - 0.05, W("build", "flatten") + 1.1];   // the plain ship is flattened into the carrier
T.launch = W("sling", "zero") - 0.1; T.sec = W("sling", "slingshot") + 0.6; T.free = T.launch + 2.0 - 0.06; T.slow = 1.2;   // the release in slow motion: 0.18 s of motion over 1.2 s                      // the catapult: 0 → 165 mph (73.8 m/s) in 2.0 s
const VL = 165 * 0.44704, TL = 2.0, AL = VL / TL, STROKE = 0.5 * AL * TL * TL;
T.trap = at("wire") + 0.35;                                // the first trap (wire 3)
T.mtd = W("miss", "misses") - 0.3;                         // the missed hook touches down
T.ctd = W("crazy", "touch") + 0.05;                        // "the moment the wheels touch"
T.btd = W("holds", "misses") - 0.25;                       // the bolter touches down
T.ang = [W("angle", "angle") - 0.1, end("angle") - 0.1];
T.lift = [W("lift", "downstairs") - 0.7, end("lift") + 0.5];
T.subs = W("escort", "submarines") - 0.7;
const VT = 67, STOP = 95, AT = (VT * VT) / (2 * STOP), TT = VT / AT, SC3 = WIRES[2] + 1.0, GS = Math.tan((3.5 * Math.PI) / 180);
const LP = (s, o = 0, y = 0) => LAND0.clone().addScaledVector(LDIR, s).addScaledVector(LSIDE, o).setY(D + y);
/** a trap: at tTrap the hook takes wire 3 (s = SC3) and the jet stops in STOP m; before, it flies the 3.5° glide slope */
const trapS = (t, tTrap) => { const u = t - tTrap; if (u <= 0) return SC3 + VT * u; if (u < TT) return SC3 + VT * u - 0.5 * AT * u * u; return SC3 + STOP; };
const glide = (s, sTd) => Math.max(0, sTd - s) * GS + 0.1 * Math.max(0, sTd - 250 - s);   // (steeper far out: the jet shows above the ship)
cap(W("sink", "room"), "NO ROOM", C.red, 1.3); cap(W("sink", "sinking") - 0.1, "SINKING", C.red, 1.5);
cap(W("build", "giant") - 0.1, "GIANT SHIP", C.yel, 1.2); cap(W("build", "flatten") - 0.1, "FLATTEN", C.yel); cap(W("deck", "flight") - 0.15, "FLIGHT DECK", C.grn);
cap(W("short", "longer") - 0.2, "TOO SHORT", C.red, 2.0); cap(W("sling", "slingshot") - 0.2, "SLINGSHOT", C.yel, 1.4);
cap(W("cat", "catapult") - 0.2, "CATAPULT", C.grn); cap(W("land", "brakes") - 0.2, "NO BRAKES", C.red, 1.8);
cap(W("hook", "hook") - 0.1, "HOOK", C.yel, 1.2); cap(W("hook", "steel") - 0.15, "STEEL CABLES", C.yel, 2.0);
cap(W("wire", "arresting") - 0.2, "ARRESTING WIRE", C.grn); cap(W("miss", "misses") - 0.2, "HOOK MISSES", C.red, 1.6);
cap(W("miss", "every") - 0.15, "EVERY PLANE", C.red, 1.8); cap(W("angle", "angle") - 0.15, "ANGLE IT", C.yel, 2.0);
cap(W("crazy", "crazy") - 0.15, "THE CRAZY PART", C.yel, 1.2); cap(W("crazy", "full") - 0.15, "FULL POWER", C.yel, 1.3); cap(W("crazy", "purpose") - 0.15, "ON PURPOSE", C.yel, 1.3);
cap(W("holds", "holds") - 0.2, "WIRE HOLDS", C.grn, 1.5); cap(W("holds", "flies") - 0.2, "FLIES AWAY", C.grn, 1.6);
cap(W("angled", "angled") - 0.2, "ANGLED DECK", C.grn); cap(W("park60", "sixty") - 0.15, "60 PLANES", C.yel, 1.3); cap(W("park60", "nowhere") - 0.15, "NOWHERE TO PARK", C.red, 1.6);
cap(W("lift", "pack") - 0.15, "PACK THEM IN", C.yel, 1.4); cap(W("lift", "giant") - 0.15, "GIANT ELEVATOR", C.yel, 1.6);
cap(W("hangar", "hangar") - 0.2, "HANGAR", C.grn); cap(W("fuel", "fuel") - 0.25, "OUT OF FUEL", C.red, 1.6);
cap(W("nuke", "nuclear") - 0.15, "NUCLEAR REACTORS", C.grn, 2.0); cap(W("nuke", "twenty") - 0.2, "20+ YEARS", C.yel, 2.2);
cap(W("target", "biggest") - 0.15, "BIGGEST TARGET", C.red, 2.0); cap(W("escort", "destroyers") - 0.15, "DESTROYERS", C.yel, 1.3); cap(W("escort", "submarines") - 0.15, "SUBMARINES", C.yel, 1.4);
cap(W("group", "strike") - 0.2, "STRIKE GROUP", C.grn); cap(W("crew", "five") - 0.15, "5,000 SAILORS", C.yel, 1.5);
cap(W("crew", "barbershop") - 0.15, "BARBERSHOP", C.yel, 1.3); cap(W("crew", "ice") - 0.15, "ICE CREAM", C.yel, 1.6); cap(W("end", "congratulations") - 0.1, "CONGRATULATIONS", C.wht, 2.2);
[["FIGHTER JET", W("park", "jet")], ["BOAT", W("park", "boat")], ["FLIGHT DECK", W("deck", "flight")], ["CATAPULT", W("cat", "catapult")], ["ARRESTING WIRE", W("wire", "arresting")],
 ["ANGLED DECK", W("angled", "angled")], ["HANGAR", W("hangar", "hangar")], ["NUCLEAR REACTORS", W("nuke", "reactors")], ["STRIKE GROUP", W("group", "strike")],
 ["5,000 SAILORS", W("crew", "sailors")], ["BARBERSHOP", W("crew", "barbershop")], ["ICE CREAM", W("crew", "ice")]].forEach(([name, t]) => KIT.push({ name, t }));

// ---------------------------------------------------------------- the shots (cuts, one or more per line, like the reference)
const jp = (j, x = 0, y = 1.2, z = 0) => j.localToWorld(V(x, y, z));
const tw = (t) => t < T.free ? t : t < T.free + T.slow ? T.free + 0.15 * (t - T.free) : t - 0.85 * T.slow;   // the catapult clock
const cs3z = (t) => { const c = t - T.launch; return c <= 0 ? 0 : c < TL ? 0.5 * AL * c * c : STROKE; };   // the shuttle's run
const SHOTS = [
  // if you park a fighter jet on a boat: the jet comes in low over the sea and sets down on the little boat
  { t: 0, cam: (t, u) => ({ p: BOATP.clone().add(V(-30 + u * 1.5, 4.5, 26 - u)), g: jp(jFly).lerp(BOATP.clone().add(V(0, 2, 0)), 0.3), f: 36 }) },
  { t: T.land + 0.25, cam: (t, u) => ({ p: BOATP.clone().add(V(-20 - u, 5.5, 14 + u * 0.8)), g: BOATP.clone().add(V(0, 2.4, 0)), f: 32 }) },
  // no room to take off: from ahead of the boat, the jet's nose hanging over the bow
  { t: at("sink"), cam: (t, u) => ({ p: BOATP.clone().add(V(3.5, 2.6, 21 - u * 1.2)), g: BOATP.clone().add(V(0, 2.6, 0)), f: 34 }) },
  // the boat is sinking
  { t: W("sink", "boat") - 0.25, cam: (t, u) => ({ p: BOATP.clone().add(V(-34, 3.2 + u * 0.3, 16)), g: BOATP.clone().add(V(0, 0.6 - u * 0.4, 0)), f: 32 }) },
  // so you build a giant ship and flatten the whole top
  { t: at("build"), cam: (t, u) => ({ p: V(-700 + u * 20, 40, 260 - u * 10), g: V(0, 22, 0), f: 30 }) },
  // this is a flight deck: high off the quarter, the wake behind
  { t: at("deck"), cam: (t, u) => ({ p: V(170 - u * 10, 200 - u * 6, -400 + u * 18), g: V(0, 10, 30), f: 34 }) },
  // a loaded jet needs a runway: low behind the jet on the catapult, then the deck from above: TOO SHORT
  { t: at("short"), cam: (t, u) => ({ p: V(CAT.x - 8, D + 5, CAT.z0 - NOSEZ - 24 + u * 1.2), g: V(CAT.x, D + 1.8, CAT.z0 + 12), f: 34 }) },
  { t: W("short", "runway") - 0.1, cam: (t, u) => ({ p: V(150 - u * 8, 240, 230 - u * 10), g: V(0, D, 60), f: 34 }) },
  // the slingshot: close beside the nose gear, the launch bar on the shuttle
  // "hook it to a giant slingshot": wide side view: the launch bar on the nose gear drops into the shuttle in the deck slot (both lit, labelled)
  { t: at("sling"), cam: (t, u) => ({ p: V(CAT.x - 5.6 + u * 0.3, D + 1.5, CAT.z0 + 6.4), g: V(CAT.x, D + 0.9, CAT.z0 + 0.8), f: 44 }) },
  // ... the slingshot itself: the deck cut open along the track: the shuttle is tied to two steam pistons that run the whole stroke
  // ... the slingshot itself, through the launch: the deck cut open along the track, the shuttle tied to two steam pistons; the camera
  // runs alongside as the pistons fling shuttle and jet down the 74 m stroke (0 → 165 mph in 2 s)
  // section through the side of the ship: jet on deck above, shuttle through the slot, steam piston in its cylinder below
  { t: T.sec, cam: (t, u) => { const z = CAT.z0 + 1.2 + Math.min(STROKE, Math.max(0, cs3z(t))); return { p: V(CAT.x - 15, D - 0.3, z - 0.8), g: V(CAT.x, D - 0.5, z - 0.8), f: 40 }; } },
  // end of the stroke: the water brake stops the shuttle dead, the launch bar slides out, the jet is free
  { t: T.free, cam: (t, u) => { const e = CAT.z0 + 0.5 + BARTIP + STROKE; return { p: V(CAT.x - 22, D + 2.2, e + 1.5), g: V(CAT.x, D + 0.8, e + 2.0), f: 46 }; } },
  // 0 → 165 mph: low beside the track, the jet rips past

  // ... and away: from the bow, the jet climbing out ahead
  // ... and away: side on, it flies forward off the bow and climbs gently
  { t: T.free + T.slow, cam: (t, u) => ({ p: V(CAT.x - 150, D + 10, CAT.z1 + 150 + u * 40), g: jp(jCat), f: 34 }) },
  // now it has to land: from ahead of the bow, the carrier coming at us, the jet small in the sky behind it
  { t: at("land"), cam: (t, u) => ({ p: V(-60 + u * 3, 12 + u, 380 - u * 8), g: V(0, 26 + u * 2, -60), f: 30 }) },
  // a hook on the jet: under and behind the jet on approach, the hook swinging down
  { t: at("hook"), cam: (t, u) => ({ p: jLand.localToWorld(V(-26, -1.0, -9)), g: jLand.localToWorld(V(0, 0.4, -8)), f: 40 }) },
  // steel cables across the deck, the island beyond
  // the hook's point of view: riding just behind the lowered hook as the jet comes in, the deck and the four lit cables slide
  // underneath until the hook point snags one
  { t: W("hook", "stretch") - 0.15, cam: (t, u) => ({ p: jLand.localToWorld(V(0.5, 1.0, HOOK.z - HOOK.L * Math.cos(HOOKDN) - 4.2)), g: jLand.localToWorld(V(0, -3.5, 16)), f: 58 }) },
  // this is an arresting wire: the trap
  { t: T.trap + 0.45, cam: (t, u) => ({ p: LP(SC3 + 70, 26, 17), g: LP(SC3 + 30, 0, 0), f: 40 }) },
  // sometimes the hook misses: low behind the jet, the hook skipping off the deck in sparks
  { t: at("miss"), cam: (t, u) => ({ p: jMiss.localToWorld(V(10, 3.2, -34)), g: jMiss.localToWorld(V(0, 0.6, -4)), f: 40 }) },
  // ... flying straight at every plane you own: among the parked jets at the bow, looking aft
  { t: W("miss", "and") - 0.1, cam: (t, u) => ({ p: V(-3, D + 10, 178), g: V(0, D + 2, 10), f: 34 }) },
  // so you angle the runway off to the side: straight down from above
  { t: at("angle"), cam: (t, u) => ({ p: V(4, 620 - u * 15, -4), g: V(4, D, -5), f: 34, up: V(0, 0, 1) }) },
  // the crazy part: low on deck, the jet coming in
  { t: at("crazy"), cam: (t, u) => ({ p: LP(SC3 + 55, -24, 3.5), g: jp(jC), f: 36 }) },
  // the wheels touch: close on the main gear
  { t: W("crazy", "moment") - 0.1, cam: (t, u) => ({ p: jC.localToWorld(V(-11, 1.3, -2.5)), g: jC.localToWorld(V(-1.0, 0.6, -3.2)), f: 40 }) },
  // full power, on purpose: behind the jet, the flames
  { t: W("crazy", "pilot") - 0.1, cam: (t, u) => ({ p: jC.localToWorld(V(-15, 4.5, -32)), g: jC.localToWorld(V(0, 1.4, -3)), f: 40 }) },
  // the hook catches, the wire holds
  { t: at("holds"), cam: (t, u) => ({ p: jC.localToWorld(V(13, 3.5, -30)), g: jC.localToWorld(V(0, 0.3, -8)), f: 40 }) },
  // if it misses, the jet just flies away: off the end of the angled deck
  { t: W("holds", "if", 1) - 0.1, cam: (t, u) => ({ p: LP(270, 70, 22), g: jp(jBolt).lerp(LP(220, 0, 5), 0.3), f: 30 }) },
  // this is an angled deck
  // "and then it tries again": ahead and to the side of the climbing jet, the carrier behind it, as it banks round
  { t: at("again"), cam: (t, u) => { const j = jp(jBolt); return { p: j.clone().addScaledVector(LDIR, 55).addScaledVector(LSIDE, 30).setY(j.y + 3), g: j.clone().addScaledVector(LDIR, -6).addScaledVector(LSIDE, 3).setY(j.y - 1), f: 40 }; } },
  { t: at("angled"), cam: (t, u) => ({ p: V(320 - u * 10, 300, -320 + u * 20), g: V(5, D, 10), f: 34 }) },
  // sixty planes and nowhere to park
  { t: at("park60"), cam: (t, u) => ({ p: V(-130 + u * 12, 360, -220 + u * 18), g: V(0, D, 10), f: 34 }) },
  // pack them in tight: low along the packed jets
  { t: at("lift"), cam: (t, u) => ({ p: V(38, D + 3.2, 40 + u * 4), g: V(0, D + 1.2, 62 + u * 4), f: 34 }) },
  // downstairs on a giant elevator
  { t: W("lift", "take") - 0.1, cam: (t, u) => ({ p: V(-36, D + 24, 52), g: IN.plat.getWorldPosition(V()).add(V(0, 1.5, 0)), f: 34 }) },
  // this is a hangar (inside)
  { t: at("hangar"), cam: (t, u) => ({ p: V(-6, IN.HF + 3.4, -111 + u * 5), g: V(-6, IN.HF + 2.6, -40), f: 44 }) },
  // a ship this big runs out of fuel: low beside the ship
  { t: at("fuel"), cam: (t, u) => ({ p: V(300, 9, 170 - u * 15), g: V(0, 18, 0), f: 34 }) },
  // two nuclear reactors inside (x-ray)
  { t: at("nuke"), cam: (t, u) => ({ p: V(170, 75, 70 - u * 6), g: V(0, -3, -25), f: 34 }) },
  // the biggest target in the ocean: from straight above, the target rings
  { t: at("target"), cam: (t, u) => ({ p: V(0, 1300 - u * 60, 20), g: V(0, 0, 20), f: 34, up: V(0, 0, 1) }) },
  // surround yourself with destroyers and your own submarines → this is a strike group
  { t: at("escort"), cam: (t, u) => ({ p: V(-120 + u * 10, 820 + u * 30, -1350 - u * 30), g: V(0, 0, 0), f: 40 }) },
  // five thousand sailors
  { t: at("crew"), cam: (t, u) => ({ p: V(26 - u * 2, D + 2.2, 22 + u * 1.2), g: V(6, D + 1.3, 31), f: 38 }) },
  { t: W("crew", "barbershop") - 0.2, cam: (t, u) => ({ p: ROOM.clone().add(V(-1.1 + u * 0.2, 1.55, -0.9)), g: ROOM.clone().add(V(-2.5, 0.9, -3.6)), f: 42 }) },
  { t: W("crew", "ice") - 0.2, cam: (t, u) => ({ p: ROOM.clone().add(V(1.7 + u * 0.1, 1.45, -2.5)), g: ROOM.clone().add(V(3, 1.1, -5.4)), f: 34 }) },
  // congratulations: the whole thing
  { t: at("end"), cam: (t, u) => ({ p: V(-250 - u * 30, 120 + u * 30, -330 - u * 35), g: V(0, 15, 40), f: 34 }) },
];
for (let i = 1; i < SHOTS.length; i++) if (SHOTS[i].t <= SHOTS[i - 1].t + 0.4) { console.log("shot", i, "too short"); SHOTS[i].t = SHOTS[i - 1].t + 0.4; }
window.SFX_CUES = () => ({ T, TL, TT, STROKE, duration: H.LINES.duration, cuts: SHOTS.map((s) => s.t), kit: [], w: { flat: T.flat, lift: T.lift, subs: T.subs, room: W("crew", "barbershop") - 0.2, ice: W("crew", "ice") - 0.2, end: at("end"), nuke: at("nuke"), target: at("target") } });

// ---------------------------------------------------------------- per frame (everything from t alone: frames render in shards)
const LIFTX = 19.5, UP = V(0, 1, 0), HEAD = Math.atan2(LDIR.x, LDIR.z);
H.frame("", async (t) => {
  puffI = 0; EM = []; puffs.forEach((m) => (m.visible = false));
  if (window.DBG) for (const c of window.DBG) eval(c);
  OU.uTime.value = t;
  let si = 0; while (si < SHOTS.length - 1 && t >= SHOTS[si + 1].t) si++;
  const shot = SHOTS[si], u = t - shot.t;
  const inRoom = t >= W("crew", "barbershop") - 0.2 && t < at("end"), inHang = t >= at("hangar") && t < at("fuel");

  // --- the sea, the boat, the plain ship, the carrier, the escorts
  const boatOn = t < at("build"), deckOn = t >= T.flat[1] - 0.05;
  OU.uFlow.value.set(0, boatOn ? 0.6 : 15); OU.uSea.value = boatOn ? 0.3 : 0.7;   // calm water round the little boat          // the carrier makes 30 knots; the boat drifts
  boat.visible = boatOn; jFly.visible = boatOn;
  const fk = span(t, ...T.flat);
  bigShip.visible = t >= at("build") && t < T.flat[1]; bigShip.scale.set(BIGS, BIGS * (1 - 0.75 * fk), BIGS);
  carrier.visible = t >= T.flat[0]; carrier.scale.set(1, Math.max(0.02, fk), 1);
  CP.group.visible = AR.group.visible = IN.group.visible = deckOn;
  OU.uShip.value.copy(boatOn ? OFFSHIP : SHIPINV);
  const escOn = t >= at("escort") - 0.01 && t < at("crew"); esc.forEach((e) => (e.visible = escOn || t >= at("end")));
  const subK = span(t, T.subs, T.subs + 2.4); subs.forEach((s) => { s.visible = (escOn && t > T.subs - 0.1) || t >= at("end"); s.position.y = t >= at("end") ? 0 : -12 + 12 * subK; });
  for (let i = 0; i < 4; i++) { const e = i < 3 ? esc[i] : subs[0]; const on = e.visible && (i < 3 || subK > 0.3 || t >= at("end"));
    if (on) { e.updateMatrixWorld(true); OU.uEsc.value[i].copy(e.matrixWorld).invert(); OU.uEscDim.value[i].set(i < 3 ? 8 : 5.5, i < 3 ? -60 : -52, i < 3 ? 62 : 52); } else OU.uEscDim.value[i].set(0, 0, 0); }
  // the boat: the jet comes in and sets down on it, the boat settles, then floods and goes under
  const sk = span(t, ...T.sink), seaB = ocean.userData.height(BOATP.x, BOATP.z), load = span(t, T.land, T.land + 0.6);
  boat.position.set(BOATP.x, seaB - 0.95 - 0.45 * load - sk * sk * 7, BOATP.z);
  boat.rotation.set(0.03 * Math.sin(t * 0.9) + 0.06 * load * Math.sin(t * 2.2) * (1 - sk) + sk * 0.32, 0, 0.04 * Math.sin(t * 0.7 + 1) - sk * 0.18); boat.updateMatrixWorld(true);
  OU.uBoat.value.copy(boat.matrixWorld).invert(); OU.uBoatSink.value = boatOn ? Math.max(sk, 0.3 * load) : 0;
  if (t < T.land) { const u0 = clamp(t / T.land), e = 1 - (1 - u0) * (1 - u0); const a = BOATP.clone().add(V(-26, 26, -200)), b = boat.localToWorld(V(0, 2.05, -0.6));
    jFly.position.copy(a.lerp(b, e)); jFly.rotation.set(-0.06 * (1 - e), 0.13 * (1 - e), 0.05 * (1 - e)); jFly.userData.hook.rotation.x = HOOKUP; }
  else { jFly.position.copy(boat.localToWorld(V(0, 2.05, -0.6))); jFly.quaternion.copy(boat.quaternion); }
  jFly.userData.bar.visible = false; jFly.userData.ab(0);
  emit(t, T.sink[0], T.sink[1], 46, (ts, i) => boat.position.clone().add(V((rnd(i, 5) - 0.5) * 9, 0.3, (rnd(i, 6) - 0.5) * 5)).setY(0.2), { vel: V(0, 0.8, 0), spread: 3, size: [1.2, 3.5], life: 1.8, op: 0.35 });
  emit(t, T.land - 0.05, T.land + 0.4, 18, () => boat.position.clone().setY(0.3), { vel: V(0, 2.0, 0), spread: 8, size: [1.5, 5], life: 1.2, op: 0.4 });
  // the plain ship flattening: spray off the sides
  emit(t, T.flat[0], T.flat[1], 30, (ts, i) => V((rnd(i, 7) - 0.5) * 50, 24 * (1 - span(ts, ...T.flat)) + 18, (rnd(i, 8) - 0.5) * 320), { vel: V(0, 2, 0), spread: 12, size: [8, 26], life: 1.4, op: 0.5 });

  // the catapult jet: launch bar on the shuttle; 0 → 165 mph in 2 s; climbing away nose first
  const cu = tw(t) - T.launch, cs = cu <= 0 ? 0 : cu < TL ? 0.5 * AL * cu * cu : STROKE + VL * (cu - TL) + 4 * (cu - TL) * (cu - TL);
  const cOff = Math.max(0, cs - STROKE), climb = cOff > 10 ? 0.05 * (cOff - 10) + 0.0003 * (cOff - 10) * (cOff - 10) : 0;   // a shallow climb-out: forward first
  jCat.position.set(CAT.x, D + climb, CAT.z0 + 1.0 - NOSEZ + cs); jCat.rotation.set(-Math.min(0.12, Math.max(0, cOff - 8) * 0.002), 0, 0);
  jCat.userData.bar.visible = cs < STROKE + 1; jCat.userData.roll(Math.min(cs, STROKE + 12)); jCat.userData.ab(t > T.launch - 1.3 && t < T.launch + 9 ? 1 : 0);
  jCat.visible = t >= at("short") - 0.05 && t < at("land");
  { const s1 = T.sec, hookK = span(t, at("sling") + 0.3, at("sling") + 1.3);   // the launch bar swings down into the shuttle
    jCat.userData.bar.rotation.x = lerp(-0.35, 0.38, hookK) - 0.73 * span(tw(t), T.launch + TL + 0.01, T.launch + TL + 0.12);   // ... and lifts off it at the end of the stroke jCat.userData.bar.material.color.set(t >= at("sling") && t < T.launch ? 0xffd23f : 0x45484c);
    jCat.userData.bar.material.emissive.set(t >= at("sling") && t < T.launch ? 0x6a5000 : 0x000000);
    shGlow.material.opacity = t >= at("sling") && t < T.launch ? 0.3 + 0.12 * Math.sin(t * 8) : 0;
    const cutK = t >= s1 && t < T.free; CP.under.visible = cutK; window.__catCut = cutK; SECP.constant = cutK ? -(CAT.x - 0.42) : 1e6; secBack.visible = cutK;
    const sz = Math.min(cs, STROKE); const s0 = CAT.z0 - 2, e0 = CAT.z0 + 1.0 + BARTIP - 0.5 + sz - 2.2; for (const m of steam) { m.scale.y = Math.max(0.01, e0 - s0); m.position.z = (s0 + e0) / 2; }
    steamM.opacity = cutK && t > T.launch - 0.15 ? 0.55 * span(t, T.launch - 0.15, T.launch + 0.1) : 0;
    { const gz = CAT.z0 + 1.0 - 0.15, rel = span(t, T.launch + 0.02, T.launch + 0.45);   // holdback: deck fitting 1.7 m aft of the nose gear
      holdG.visible = holdFit.visible = t > at("short") - 0.05 && t < at("land"); holdFit.position.set(CAT.x, D + 0.06, gz - 1.7); holdG.position.set(CAT.x, D + 0.08, gz - 1.7);
      holdG.rotation.x = Math.atan2(1.7, 0.42) * (1 - rel) + (Math.PI / 2 - 0.05) * rel; }
    arrow.material.opacity = 0 && cutK ? span(t, s1 + 0.4, s1 + 1.0) * 0.9 : 0; arrow.scale.y = cutK ? 0.2 + 0.8 * span(t, s1 + 0.4, s1 + 1.4) : 1; arrow.position.z = CAT.z0 + 3 + (CAT.stroke - 6) / 2 * arrow.scale.y; }
  CP.setShuttle(CAT.z0 + 1.0 + BARTIP - 0.5 + Math.min(cs, STROKE)); CP.jbd(t > at("sling") - 0.1 && t < T.launch + 6 ? 1 : 0);
  emit(t, T.launch - 0.1, T.launch + TL + 0.8, 80, (ts) => V(CAT.x + (rnd(ts * 3, 9) - 0.5) * 0.6, D + 0.15, CAT.z0 + Math.min(STROKE, 0.5 * AL * Math.pow(clamp(ts - T.launch, 0, TL), 2)) - 3), { vel: V(0, 1.6, -3), spread: 2.4, size: [1.2, 5], life: 2.4, op: 0.7 });
  emit(t, at("sling"), T.launch, 26, (ts, i) => V(CAT.x + (rnd(i, 10) - 0.5) * 0.4, D + 0.1, CAT.z0 - 2 + rnd(i, 11) * 60), { vel: V(0, 0.5, -0.5), spread: 0.8, size: [0.4, 1.6], life: 1.6, op: 0.4 });
  // the first trap (wire beat): glide slope, hook down, caught by wire 3
  const ls = trapS(t, T.trap); jLand.position.copy(LP(ls, 0, glide(ls, SC3 - 4))); jLand.rotation.set(ls < SC3 - 4 ? -0.07 : 0, HEAD, 0);
  jLand.userData.roll(Math.max(0, ls - (SC3 - 4))); jLand.userData.hook.rotation.x = HOOKUP + (HOOKDN - HOOKUP) * span(t, at("hook") + 0.2, at("hook") + 1.4); jLand.userData.bar.visible = false;
  jLand.visible = t >= at("land") - 0.1 && t < at("miss"); jLand.userData.ab(t > T.trap - 0.1 && t < T.trap + TT ? 0.9 : 0);
  // the missed hook (straight deck): touches down on the centre line, the hook skips (sparks), full power, over the bow rows
  const mu = t - T.mtd, ms = 40 + VT * mu + (mu > 0 ? 3.5 * mu * mu : 0); const mAlt = mu < 0 ? -mu * VT * GS : Math.max(0, ms - 215) * 0.22;
  jMiss.position.set(0, D + mAlt, -150 + ms); jMiss.rotation.set(mu < 0 ? -0.07 : ms > 215 ? -0.16 : 0, 0, 0); jMiss.userData.hook.rotation.x = HOOKDN; jMiss.userData.roll(Math.max(0, ms - 40)); jMiss.userData.bar.visible = false;
  jMiss.visible = t >= at("miss") - 0.1 && t < at("angle"); jMiss.userData.ab(mu > 0.1 ? 1 : 0);
  emit(t, T.mtd, T.mtd + 0.8, 40, (ts, i) => V((rnd(i, 12) - 0.5) * 0.3, D + 0.08, -150 + 40 + VT * (ts - T.mtd) + TAILZ + 0.8), { vel: V(0, 1.2, -3), spread: 1.2, size: [0.15, 0.05], life: 0.4, col: 0xffa040, op: 1, add: true });
  // the crazy-part jet (angled deck): touchdown, full power, caught by wire 3
  const cs3 = trapS(t, T.ctd + 0.2); jC.position.copy(LP(cs3, 0, glide(cs3, SC3 - 13))); jC.rotation.set(cs3 < SC3 - 13 ? -0.07 : 0, HEAD, 0);
  jC.userData.hook.rotation.x = HOOKDN; jC.userData.roll(Math.max(0, cs3 - (SC3 - 13))); jC.userData.bar.visible = false; jC.visible = t >= at("crazy") - 0.1 && t < W("holds", "if", 1) - 0.1;
  jC.userData.ab(t > W("crazy", "slams") - 0.1 ? 1 : 0);
  emit(t, T.ctd - 0.05, T.ctd + 0.5, 20, (ts, i) => LP(trapS(ts, T.ctd + 0.2), (i % 2 ? 1 : -1) * 1.45, 0.3).addScaledVector(LDIR, -1.5), { vel: V(0, 0.8, 0), spread: 1.0, size: [0.5, 3.5], life: 1.8, col: 0xdadada, op: 0.55 });
  // the bolter: touches down, misses, full power, off the end of the angled deck and away
  const bu = t - T.btd, bs = SC3 - 8 + VT * bu + (bu > 0 ? 3.5 * bu * bu : 0); jBolt.position.copy(LP(bs, 1.5, bu < 0 ? -bu * VT * GS : Math.max(0, bs - 180) * 0.15));
  jBolt.rotation.set(bu < 0 ? -0.07 : bs > 175 ? -0.12 : 0, HEAD, 0); jBolt.userData.hook.rotation.x = HOOKDN; jBolt.userData.roll(Math.max(0, bs - (SC3 - 8))); jBolt.userData.bar.visible = false; jBolt.userData.ab(bu > 0 ? 1 : 0);
  { const ga = span(t, at("again") - 0.6, at("angled"));   // "and then it tries again": it banks round to come back for another pass
    if (ga > 0) { jBolt.position.addScaledVector(LSIDE, -26 * ga * ga); jBolt.rotation.set(-0.12, HEAD - 0.55 * ga * ga, 0, "YXZ"); jBolt.rotateZ(-0.75 * Math.min(1, ga * 2.2)); } }
  jBolt.visible = t >= W("holds", "if", 1) - 0.2 && t < at("angled");
  emit(t, T.btd, T.btd + 0.6, 24, (ts, i) => LP(SC3 - 8 + VT * (ts - T.btd), 1.5 + (rnd(i, 13) - 0.5) * 0.3, 0.08).addScaledVector(LDIR, TAILZ + 0.8), { vel: V(0, 1.2, 0), spread: 1.2, size: [0.15, 0.05], life: 0.4, col: 0xffa040, op: 1, add: true });
  // wire 3 pulled into a V behind the hook of whichever jet it holds
  const W3 = AR.wires[2]; const holder = t > T.trap - 0.02 && t < at("miss") ? jLand : t > T.ctd + 0.15 && t < W("holds", "if", 1) ? jC : null;
  const hs = holder === jLand ? ls : holder === jC ? cs3 : 0;
  if (holder && hs > SC3 - 0.4) { holder.updateMatrixWorld(true); const hp = holder.userData.hook.localToWorld(V(0, -0.11 * Math.cos(HOOKDN) + 0.03 * Math.sin(HOOKDN), -HOOK.L - 0.11 * Math.sin(-HOOKDN) + 0.03 * Math.cos(HOOKDN))); const pts = [W3.a.clone().setY(D - 0.15), W3.a.clone().setY(D + 0.02), hp.setY(Math.max(D + 0.05, hp.y)), W3.b.clone().setY(D + 0.02), W3.b.clone().setY(D - 0.15)];
    if (W3.caught) W3.tube.geometry.dispose(); W3.tube.geometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, "catmullrom", 0.1), 80, CAB_R, 10); W3.caught = true;
    AR.setEngine(2, clamp((hs - SC3) / STOP)); }
  else if (W3.caught) { W3.tube.geometry.dispose(); W3.tube.geometry = new THREE.TubeGeometry(W3.curve, 160, CAB_R, 12); W3.caught = false; AR.setEngine(2, 0); }
  { const t0 = W("hook", "steel") - 0.15, onC = t >= t0 && t < at("wire") - 0.2, onW = t >= W("wire", "arresting") - 0.3 && t < end("wire") + 0.3;
    CABHI.forEach((m, i) => { const k = onC ? clamp((t - t0 - i * 0.25) / 0.25) : onW && i === 2 ? 1 : 0; m.visible = k > 0;
      m.material.opacity = k * (0.55 + 0.3 * Math.sin(t * 7 + i)); }); }
  // the landing strip overlay (angle shot): straight → angled
  strip.visible = t >= at("angle") && t < at("crazy"); strip.rotation.y = HEAD * span(t, ...T.ang);
  // parked jets: a few by the island for flight ops; the bow rows for the missed jet; the packed deck from "sixty planes"
  const packOn = (t >= at("park60") && t < at("nuke")) || (t >= at("target") && t < at("crew")) || t >= at("end"); packed.forEach((j) => (j.visible = packOn));
  bowRows.forEach((j) => (j.visible = t >= at("miss") && t < at("angle")));
  few.forEach((j) => (j.visible = deckOn && !packOn && !(t >= at("nuke") && t < at("target")) && !(t >= at("miss") && t < at("angle"))));
  // the elevator takes a jet down to the hangar
  const lk = span(t, ...T.lift); IN.elev.position.set(LIFTX, -lk * (D - IN.HF), 0);   // (an inboard lift: a well through the deck into the hangar)
  jLift.position.set(-31.5 + LIFTX, D - lk * (D - IN.HF), 16); jLift.rotation.y = 0; jLift.userData.bar.visible = false; jLift.visible = t >= at("lift") && t < at("fuel");
  // hangar (cut out of the hull, lit), reactors (x-ray, glowing)
  IN.hang.visible = t >= at("lift") && t < at("fuel"); HJ.forEach((j) => (j.visible = inHang));
  hangLights.forEach((l) => (l.intensity = inHang ? 22 : 0));
  const xr = t >= at("nuke") && t < at("target") ? span(t, at("nuke") - 0.05, W("nuke", "nuclear")) : 0;
  const liftCut = t >= at("lift") && t < at("hangar"); well.visible = liftCut || inHang;
  if (window.__catCut) cutBox(V(CAT.x - 60, D - 3.4, CAT.z0 - 6), V(CAT.x - 0.02, D - 0.04, CAT.z1 + 10)); else if (liftCut) cutBox(V(-20.05, IN.HF - 0.5, 3.45), V(-3.95, D + 0.6, 28.55)); else if (inHang) cutBox(V(-23, IN.HF - 0.3, -116), V(11, IN.HF + 8.3, 96)); else if (xr > 0) cutBox(V(lerp(60, 0.5, xr), -14, -175), V(80, D + 60, 175)); else cutBox(null);   // the x-ray: the port half of the hull cut away
  ghost(0); OU.uSee.value = xr; IN.mach.visible = xr > 0;
  IN.reactors.forEach((r) => (r.material.emissiveIntensity = 2.4 * xr * (0.85 + 0.15 * Math.sin(t * 5))));
  IN.shafts.forEach((q, i) => (q.prop.rotation.z = t * 3.2 * (i % 2 ? 1 : -1)));
  // crew: deck crew around the catapult and the island; the rows of sailors
  pose(crew[0], CAT.x + 6.0, CAT.z0 + 2, 0, "kneel", span(t, T.launch - 1.0, T.launch - 0.1)); pose(crew[1], CAT.x - 5.5, CAT.z0 - 3, 0.6, "stand");
  pose(crew[2], -18, 36, -0.3, "stand"); pose(crew[3], -14.5, 39, 2.6, "wave"); pose(crew[4], 12, -95, -1.2, "stand"); pose(crew[5], -16, -60, 0.8, "stand");
  crew.forEach((P) => (P.root.visible = deckOn && t < at("park60")));
  SAILORS.forEach((o) => (o.visible = t >= at("crew") - 0.05 && t < W("crew", "barbershop") - 0.2));
  roomLights.forEach((l) => (l.intensity = inRoom ? 30 : 0)); room.visible = inRoom;
  room.userData.pole.offset.y = -t * 0.5; room.userData.swirl.rotation.y = t * 0.6;
  jEnd.visible = t >= at("end"); { const eu = t - at("end"); jEnd.position.set(-90 + eu * 2, 95 + eu * 3, -420 + eu * 110); jEnd.rotation.set(-0.06, 0, 0.15); jEnd.userData.ab(1); }

  // --- camera (a cut at every shot, like the reference)
  scene.updateMatrixWorld();
  const c = window.CC ? { p: V(...window.CC.p), g: V(...window.CC.g), f: window.CC.f || 34, up: window.CC.up && V(...window.CC.up) } : shot.cam(t, u);
  H.cam.up.copy(c.up || UP); look(c.p, c.g, c.f);
  const d = c.p.distanceTo(c.g);
  H.cam.near = inRoom ? 0.05 : Math.max(0.08, Math.min(1, d * 0.01)); H.cam.far = 60000; H.cam.updateProjectionMatrix();
  ocean.userData.follow(H.cam); ocean.visible = !inRoom && !inHang;
  H.key.position.copy(c.g).addScaledVector(SUN, d * 3 + 80); H.key.target.position.copy(c.g); H.key.target.updateMatrixWorld();
  const sc = H.key.shadow.camera, ss = Math.min(450, d * 0.9 + 15); Object.assign(sc, { left: -ss, right: ss, top: ss, bottom: -ss, near: 0.5, far: d * 6 + 900 }); sc.updateProjectionMatrix();
  H.key.shadow.normalBias = Math.max(0.0005, d * 0.0015); H.key.shadow.bias = -0.0004;
  H.key.intensity = inRoom || inHang ? 0 : 2.6; H.envK.value = inRoom ? 0.35 : inHang ? 0.08 : 0.9; H.hemi.intensity = inRoom || inHang ? 0.05 : 0.2;
  scene.background = inRoom || inHang ? null : BG;
  for (const a of EM) runEmit(...a);

  // --- HUD
  if (0) H.$("kitL").innerHTML = KIT.map((k) => { const on = t >= k.t, fresh = on && t - k.t < 1.3;
    return `<div style="font:700 25px M, monospace;line-height:1.35;color:${on ? (fresh ? "#fff" : "#d6dde3") : "rgba(255,255,255,0.38)"};padding:1px 6px;border-radius:6px;${fresh ? "background:rgba(61,255,110,0.28);" : ""}"><span style="display:inline-block;width:30px;color:${on ? "#3dff6e" : "rgba(255,255,255,0.35)"}">${on ? "✓" : "□"}</span>${k.name}</div>`; }).join("");
  // (owner 2026-12-14: no CARRIER KIT panel: it covered a third of the picture)
  const cc = CAPS.filter((k) => t >= k.t && t < k.t + k.dur).pop();
  if (cc) { const a = t - cc.t, s = a < 0.1 ? 0.55 + 0.6 * (a / 0.1) : a < 0.2 ? 1.15 - 1.5 * (a - 0.1) : 1; H.$("capT").textContent = cc.text; H.$("capT").style.fontSize = `${Math.min(112, Math.floor(1350 / Math.max(...cc.text.split(" ").map((w) => w.length))))}px`; H.$("capT").style.color = cc.col; H.$("capT").style.transform = `scale(${s.toFixed(3)})`; }
  hudShow("cap", cc ? Math.min(1, (cc.t + cc.dur - t) / 0.15) : 0);
  { const a = at("sling") + 0.5, b = T.sec; jCat.updateMatrixWorld(true); const sz = CAT.z0 + 1.0 + BARTIP - 0.5 + Math.min(cs, STROKE);
    placeTag("bar", jCat.userData.bar.localToWorld(V(0, 0.06, -0.2)), t > a && t < b ? 1 : 0);
    placeTag("shut", V(CAT.x, D + 0.2, sz + 0.5), (t > a + 0.5 && t < b) || (t > b + 0.3 && t < T.free) ? 1 : 0);
    placeTag("hold", V(CAT.x, D + 0.5, CAT.z0 + 1.0 - 0.15 - 1.2), t > a + 1.0 && t < b ? 1 : 0);
    placeTag("pist", V(CAT.x, CP.yC - 0.1, sz - 0.6), t > b + 0.3 && t < T.free ? 1 : 0);
    placeTag("free", jCat.userData.bar.localToWorld(V(0, 0.2, 0.3)), t > T.free + 0.45 && t < T.free + 0.85 ? 1 : 0); placeTag("stop", V(CAT.x, D + 0.25, CAT.z0 + 0.5 + BARTIP + STROKE), t > T.free + 0.1 && t < T.free + 0.42 ? 1 : 0); }
  const v = cu <= 0 ? 0 : cu < TL ? AL * cu : VL; H.$("mphN").textContent = String(Math.round(v / 0.44704));
  hudShow("mph", t > T.launch - 0.3 && t < T.launch + TL + 1.0 ? 1 : 0);
  const tk = t >= at("target") && t < at("escort") ? 1 : 0;
  if (tk) { const sp = V(0, 0, 20).project(H.cam); H.$("tgtG").setAttribute("transform", `translate(${((sp.x + 1) / 2 * 1080).toFixed(0)} ${((1 - sp.y) / 2 * 1920).toFixed(0)}) rotate(${(t * 25).toFixed(1)}) scale(${(1 + 0.05 * Math.sin(t * 6)).toFixed(3)})`); }
  hudShow("tgt", tk);
});
await H.ready();
