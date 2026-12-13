// HOW A MICROSD CARD HOLDS 2 TB — one unbroken camera from a card on a fingertip down to one memory cell and back.
// Real sizes throughout (metres): the card 15 × 11 × 1 mm; eight memory dies 40 µm thick in a staircase stack, wire-bonded
// with gold; a block of the 3-D NAND array (232 layers of tungsten word line + oxide, 55 nm per pair) lifted out of the top
// die and cut through a row of channel holes; one cell (≈100 nm) with its charge-trap ring; electrons pushed in to write,
// eight charge levels for three bits, a read current up the string. Brand inside the world: the house mark on the card
// label, the wafer-map print on the die lid, the scale ruler.
// Facts used (public): a 2 TB microSDXC uses stacked NAND dies (up to 8 or 16 per package), each ground to ~40 µm;
// 3-D NAND has 200+ word-line layers (e.g. 232), vertical channel holes ~100 nm wide, a silicon-nitride charge trap between
// tunnel and blocking oxide; programming uses ~15–20 V to tunnel electrons in; TLC = 8 threshold levels = 3 bits, QLC = 16
// levels = 4 bits; reads apply reference voltages to the word line and sense whether the string conducts; retention ~10 years.
import { THREE, H } from "./kit/hd.js";
import { HTEXP } from "./kit/humans.js";
import { buildCard, xray, explodeCard, CARD, DIE, dieX, dieY, MM, UM, NM } from "./card.js";
import { buildTower, buildXr, NA, HERO, STACK_H, heroLocal } from "./array.js";
import { loadHand, holdCard } from "./hand.js";
import { RGBELoader } from "./kit/lib/jsm/loaders/RGBELoader.js";
const { V, clamp, ease, smooth, out, lerp, win, prog, at, end, look, callout, callouts, hudEl, hudShow } = H;
const scene = H.scene;
window.FADEIN = 0.4; window.FADEOUT = 0.9; window.THREE = THREE; window.NOENDCARD = 1;
H.$("endc").style.display = "none";
const sm = (x) => smooth(clamp(x));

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

const img = (s) => new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = s; });
const [MARKW] = await Promise.all([img("assets/mark_white.png")]);

// ---------------------------------------------------------------- light: a real room (Poly Haven "Hotel Room", CC0) lights every
// material and is the soft background; a warm key stands in for its window so the parts cast real shadows
const HDR = await new RGBELoader().loadAsync("assets/hotel_room.hdr");
HDR.generateMipmaps = true; HDR.minFilter = THREE.LinearMipmapLinearFilter; HDR.magFilter = THREE.LinearFilter; HDR.needsUpdate = true;
H.eqrTex = HDR; H.eqrU.uEqrRot.value = window.EQROT ?? 0;
const BG = HDR.clone(); BG.mapping = THREE.EquirectangularReflectionMapping; BG.needsUpdate = true;
scene.background = BG; scene.backgroundBlurriness = 0; scene.backgroundRotation = new THREE.Euler(0, window.BGROT ?? 0, 0);
H.backdrop.visible = false; H.floor.visible = false;
H.key.intensity = 1.6; H.key.color.set(0xffe6c8); H.hemi.intensity = 0.15; H.envK.value = window.ENVK ?? 0.6;
H.rimA.intensity = 0.5; H.rimB.intensity = 0.6; H.bloom.strength = 0.22; H.bloom.threshold = 0.9;
H.cam.setViewOffset(H.W, H.HH, 0, 200, H.W, H.HH);   // subject sits a little above the subtitles
const KEYDIR = V(...(window.KEYD || [0.35, 0.8, -0.6])).normalize(), RIMA = V(-0.8, 0.35, 0.6).normalize(), RIMB = V(0.9, 0.25, 0.5).normalize();

// ---------------------------------------------------------------- the card, the array block inside its top die, the hand
const card = buildCard(MARKW); scene.add(card); card.rotation.y = Math.PI / 2;   // insertion end away from the camera: the card reads upright
const CU = card.userData, TOP = CU.dies[DIE.n - 1];
// the block of the array sits under the top die's surface at die-local (TX, ·, TZ); the hero cell is at world (0,0,0)
const TX = 1.6 * MM, TZ = 0.9 * MM;
const tower = buildTower(); TOP.add(tower);
const TU = tower.userData; TU.back.castShadow = TU.front.castShadow = false; const XRP = buildXr(tower);
const towerHome = V(TX, DIE.t - STACK_H * NM, TZ); tower.position.copy(towerHome); tower.visible = false;
{ card.updateMatrixWorld(true); const hw = tower.localToWorld(heroLocal(1)); card.position.sub(hw); card.updateMatrixWorld(true); }
// the pit the block leaves (dark, on the surface) + the cut line that traces round it before it lifts
const pitM = new THREE.MeshBasicMaterial({ color: 0x050608, transparent: true, opacity: 0, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
const pit = new THREE.Mesh(new THREE.PlaneGeometry(NA.W * NM, 2 * NA.D * NM), pitM); pit.rotation.x = -Math.PI / 2; pit.position.set(TX, DIE.t + 0.2 * NM, TZ); TOP.add(pit);
const cutM = new THREE.MeshBasicMaterial({ color: new THREE.Color(0x7fd0ff).multiplyScalar(4), toneMapped: false, transparent: true, opacity: 0 });
const cutLine = new THREE.Group(); TOP.add(cutLine); cutLine.position.set(TX, DIE.t + 0.4 * NM, TZ);
{ const w = NA.W * NM, d = 2 * NA.D * NM, th = 90 * NM; for (const [sx, sz, px, pz] of [[w, th, 0, -d / 2], [w, th, 0, d / 2], [th, d, -w / 2, 0], [th, d, w / 2, 0]]) { const b = new THREE.Mesh(new THREE.PlaneGeometry(sx, sz), cutM); b.rotation.x = -Math.PI / 2; b.position.set(px, 0, pz); cutLine.add(b); } }

const P = await loadHand();
await Promise.all(HTEXP);
const HANDM = P.meshes;

// ---------------------------------------------------------------- electrons (write / read) in the block frame (nm → m)
const eM = new THREE.MeshBasicMaterial({ color: new THREE.Color(0x9fd8ff).multiplyScalar(3.2), toneMapped: false, transparent: true, opacity: 1 });
const eGeo = new THREE.SphereGeometry(2.6 * NM, 12, 8);
const ELEC = []; for (let i = 0; i < 70; i++) { const e = new THREE.Mesh(eGeo, eM); e.visible = false; tower.add(e); ELEC.push(e); }
const hsh = (i, s = 1) => { const x = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return x - Math.floor(x); };
const yHero = HERO * NA.pair + NA.metal / 2;   // nm, middle of the hero word line
/** electron i at time u (s since the write began): rises in the channel, then tunnels into the trap ring and stays */
function writeElectron(e, i, u, nStore) {
  const side = i % 2 ? 1 : -1, t0 = i * 0.11, k = u - t0; if (k < 0 || i >= nStore) { e.visible = false; return; }
  const rCh = lerp(NA.rCore + 2, NA.rCh - 2, hsh(i, 2)), yStart = yHero - 900 - 300 * hsh(i, 3);
  const rise = clamp(k / 0.9), y = lerp(yStart, yHero + (hsh(i, 4) - 0.5) * (NA.metal - 8), ease(rise));
  const hop = clamp((k - 0.9) / 0.35), r = lerp(rCh, lerp(NA.rTun + 1.5, NA.rTrap - 1.5, hsh(i, 5)), ease(hop));
  e.position.set(side * r * NM, y * NM, (1.5 + 2 * hsh(i, 6)) * NM); e.visible = true;
}
function readElectron(e, i, t) {
  const side = i % 2 ? 1 : -1, sp = 650, span = 2600, y = ((t * sp + hsh(i, 7) * span) % span) + yHero - span / 2;
  e.position.set(side * lerp(NA.rCore + 2, NA.rCh - 2, hsh(i, 8)) * NM, y * NM, 2 * NM); e.visible = true;
}
// a few marked word lines (the ones the voice counts) + the gate voltage glow is in the array shader (uGlow)

// ---------------------------------------------------------------- HUD
const C = { blue: "#5ab0ff", green: "#3dff8c", amber: "#ffb347", red: "#ff5a5a", dim: "#8a96a3" };
callouts({ board: ["Circuit board", C.green], ctl: ["Controller", C.amber, "runs the card"], dies: ["8 memory chips", C.blue, "stacked like stairs"],
  hair: ["Human hair", C.dim, "≈ 70 µm"], die40: ["One chip", C.blue, "40 µm thin"], wl: ["Word line", "#c9d2dc", "tungsten"], ox: ["Insulator", "#9fc4ff", "glass"],
  ch: ["Channel", C.amber, "current flows here"], trap: ["Charge trap", C.green, "holds the electrons"] });
hudEl("scale", `<div id="scB" style="height:6px;background:#e8eef4;border-radius:3px;margin:0 auto 10px"></div><div id="scT" style="text-align:center"></div>`,
  { left: "0", right: "0", bottom: "120px", font: "700 34px M, monospace", color: "#e8eef4", letterSpacing: "2px", textShadow: "0 2px 8px #000" });
hudEl("photos", `<div style="font:800 96px D, sans-serif;color:#fff" id="phN">0</div><div style="font:700 34px M, monospace;color:#9aa7b4;letter-spacing:3px">PHOTOS</div>`,
  { left: "0", right: "0", top: "170px", textAlign: "center", textShadow: "0 4px 18px #000" });
hudEl("layers", `<div style="font:800 110px D, sans-serif;color:#fff" id="lyN">0</div><div style="font:700 34px M, monospace;color:#9aa7b4;letter-spacing:3px">LAYERS</div>`,
  { left: "70px", top: "260px", textShadow: "0 4px 18px #000" });
hudEl("holes", `<div style="font:800 80px D, sans-serif;color:#fff">1,000,000,000+</div><div style="font:700 34px M, monospace;color:#9aa7b4;letter-spacing:3px">HOLES PER CHIP</div>`,
  { right: "70px", top: "300px", textAlign: "right", textShadow: "0 4px 18px #000" });
const LV = 8, BITS = ["111", "110", "100", "000", "010", "011", "001", "101"];
hudEl("levels", `<div style="font:700 30px M, monospace;color:#9aa7b4;letter-spacing:3px;margin-bottom:14px">CHARGE → BITS</div>` +
  Array.from({ length: LV }, (_, i) => `<div style="display:flex;align-items:center;gap:18px;margin:6px 0"><div id="lvB${i}" style="width:${120 + i * 34}px;height:30px;border-radius:6px;background:#26313d"></div><div id="lvT${i}" style="font:700 40px M, monospace;color:#6b7785">${BITS[i]}</div></div>`).reverse().join(""),
  { left: "70px", top: "250px", textShadow: "0 2px 10px #000" });
hudEl("read", `<div style="font:700 30px M, monospace;color:#9aa7b4;letter-spacing:3px">TEST VOLTAGE</div><div id="rdV" style="font:800 74px D, sans-serif;color:#fff">—</div>
  <div style="font:700 30px M, monospace;color:#9aa7b4;letter-spacing:3px;margin-top:16px">CURRENT</div><div id="rdI" style="font:800 74px D, sans-serif">—</div>
  <div style="font:700 30px M, monospace;color:#9aa7b4;letter-spacing:3px;margin-top:16px">CELL READS</div><div id="rdB" style="font:800 84px M, monospace;color:${C.green}">···</div>`,
  { right: "70px", top: "250px", textAlign: "right", textShadow: "0 2px 10px #000" });
const fmtLen = (m) => m >= 0.01 ? `${(m * 100).toFixed(m >= 0.1 ? 0 : 1)} cm` : m >= 0.001 ? `${(m * 1000).toFixed(1)} mm` : m >= 1e-6 ? `${Math.round(m * 1e6)} µm` : `${Math.round(m * 1e9)} nm`;
function scaleBar(d, k) {   // a ruler of a round length, sized to the current view: the zoom is always readable
  const viewW = 2 * d * Math.tan((H.cam.fov * Math.PI) / 360) * H.cam.aspect, per = H.W / viewW;
  const nice = [1, 2, 5]; let L = 1e-9; outer: for (let e = -9; e < 1; e++) for (const n of nice) { const v = n * Math.pow(10, e); if (v * per > 160) { L = v; break outer; } }
  H.$("scB").style.width = `${Math.round(L * per)}px`; H.$("scT").textContent = fmtLen(L); hudShow("scale", k);
}

// ---------------------------------------------------------------- one camera, log-distance (no cuts from 20 cm to 200 nm)
const ORIGIN = V(0, 0, 0);
const CW = (x, y, z) => card.localToWorld(V(x, y, z));             // card frame → world
const TW = (x, y, z) => tower.localToWorld(V(x * NM, y * NM, z * NM));   // block frame (nm) → world
const dirs = (az, el) => (az += Math.PI, V(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)));
// keys: [time, target(fn), distance, azimuth, elevation, fov]
function camAt(t, keys) {
  let i = 0; while (i < keys.length - 2 && t > keys[i + 1][0]) i++;
  const A = keys[i], B = keys[i + 1]; const k = t <= A[0] ? 0 : t >= B[0] ? 1 : ease(prog(t, A[0], B[0]));
  const ga = A[1](), gb = B[1](), da = A[2], db = B[2];
  const d = Math.exp(lerp(Math.log(da), Math.log(db), k));
  const kg = Math.abs(Math.log(da / db)) < 1e-6 ? k : clamp((Math.log(da) - Math.log(d)) / (Math.log(da) - Math.log(db)));
  const g = ga.clone().lerp(gb, kg);
  const dir = dirs(lerp(A[3], B[3], k), lerp(A[4], B[4], k));
  const p = g.clone().addScaledVector(dir, d);
  const sway = V(Math.sin(t * 0.61) * 0.010, Math.sin(t * 0.47 + 1) * 0.007, Math.sin(t * 0.37 + 2) * 0.006).multiplyScalar(d);
  p.add(sway);
  look(p, g, lerp(A[5], B[5], k));
  H.cam.near = d * 0.01; H.cam.far = Math.max(d * 400, d < 0.05 ? 0 : 60); H.cam.updateProjectionMatrix();
  // studio scaled to the shot: backdrop round the camera, key + rims aimed at the target, shadow box fitted to the view
  scene.backgroundIntensity = lerp(0.06, 1, clamp((Math.log(d) - Math.log(0.002)) / (Math.log(0.05) - Math.log(0.002))));
  const fitL = (L, dirv) => { L.position.copy(g).addScaledVector(dirv, d * 6); L.target.position.copy(g); L.target.updateMatrixWorld(); };
  fitL(H.key, KEYDIR); fitL(H.rimA, RIMA); fitL(H.rimB, RIMB);
  const sc = H.key.shadow.camera, s = d * 1.4; Object.assign(sc, { left: -s, right: s, top: s, bottom: -s, near: d * 1.5, far: d * 12 }); sc.updateProjectionMatrix();
  H.key.shadow.normalBias = d * (window.NB ?? 0.008); H.key.shadow.bias = -0.0015;
  return { d, g };
}

// ---------------------------------------------------------------- per-frame story
let lastHand = -1;
H.frame("", async (t) => {
  if (window.DBG) for (const c of window.DBG) eval(c);
  const hook = at("hook"), inside = at("inside"), stack = at("stack"), towerT = at("tower"), cell = at("cell"), write = at("write"), levels = at("levels"), read = at("read"), endT = at("end");
  // --- states
  const xr = sm(prog(t, inside - 0.2, inside + 1.6)) * (1 - sm(prog(t, endT + 2.4, endT + 4.0)));
  // opens split apart in mid-air (every layer), assembles onto the fingertip, splits again for the tour, the chips close up for "stack"
  const apart = Math.max(1 - sm(prog(t, 0.9, W("hook", "terabytes") + 0.2)), sm(prog(t, W("hook", "where") - 0.5, W("hook", "where") + 1.3)));
  const explode = apart * (1 - sm(prog(t, W("stack", "ground") - 0.3, W("stack", "fits") + 0.2)));
  const capK = apart * (1 - sm(prog(t, endT + 3.6, end("end") + 0.6)));
  const dieK = Math.max(explode, sm(prog(t, endT + 3.0, endT + 3.8)) * (1 - sm(prog(t, endT + 4.2, end("end") + 0.4))));
  explodeCard(card, dieK, 1);
  CU.body.position.y = capK * 12.5 * MM; CU.lab.position.y = CU.lab.userData.y0 + capK * 14.5 * MM; CU.pads.position.y = -capK * 2.4 * MM;
  CU.cuBot.position.y = CU.cuBot.userData.y0 - capK * 1.3 * MM; CU.cuTop.position.y = CU.cuTop.userData.y0 + Math.max(capK * 0.6, dieK) * 1.2 * MM;
  xray(card, 0); const shellGone = t > stack + 1.0 && t < endT + 3.0; CU.body.visible = !shellGone; CU.lab.visible = !shellGone;
  const cutK = sm(prog(t, W("tower", "Cut") - 0.4, W("tower", "Cut") + 0.6)), lift = sm(prog(t, W("tower", "Cut") + 0.3, W("tower", "open") + 1.2)) * (1 - sm(prog(t, endT + 0.6, endT + 2.4)));
  const slice = sm(prog(t, W("tower", "more") - 0.2, W("tower", "more") + 1.4)) * (1 - sm(prog(t, endT + 0.2, endT + 1.4)));
  // the block: hidden until it is cut, lifts out, then the front half slides away along +z (the slice)
  tower.visible = cutK > 0.98 && lift > 0.0005 || slice > 0;
  tower.position.copy(towerHome); tower.position.y += lift * (STACK_H + 2600) * NM * 1.15;
  TU.front.position.z = slice * NA.D * 1.6 * NM; TU.front.position.y = slice * 600 * NM; TU.front.visible = slice < 0.995;
  pitM.opacity = lift > 0.0005 ? 0.95 : 0; cutM.opacity = cutK * (1 - lift) * (0.6 + 0.4 * Math.sin(t * 14));
  // the cell: write (charge rises), levels (charge steps through 8), read (current flows when the test voltage is above it)
  const U = TU.U; U.uTime.value = t;
  const wA = W("write", "high") - 0.2, wB = W("write", "trap") + 1.2;
  const lvA = at("levels") + 0.4, lvB = end("levels");
  let charge = clamp((t - wA) / (wB - wA)) * 0.72;
  let lev = -1; if (t > lvA && t < lvB + 3) { const k = clamp((t - lvA) / (lvB - lvA)); lev = Math.min(LV - 1, Math.floor(k * LV)); if (t > lvB) lev = 5; charge = 0.1 + 0.9 * (lev / (LV - 1)); }
  if (t > lvB) { lev = 5; charge = 0.1 + 0.9 * (5 / 7); }
  U.uCharge.value = t < wA ? 0 : charge; U.uWrite.value = win(t, wA, wB, 0.3, 0.4);
  U.uGlow.value = Math.max(win(t, wA - 0.3, wB, 0.3, 0.5), win(t, W("read", "voltage") - 0.3, end("read") + 0.3, 0.3, 0.4) * 0.6, win(t, cell + 0.2, end("cell"), 0.4, 0.4) * 0.5);
  const rdA = W("read", "voltage") - 0.2, flows = t > W("read", "current") - 0.3;
  U.uCur.value = win(t, W("read", "current") - 0.3, end("read") + 0.6, 0.4, 0.5);
  // the x-ray window: the solid block opens round the hero cell and the real parts show (plates, glass, pillars)
  const winK = sm(prog(t, cell - 0.4, cell + 1.4)) * (1 - sm(prog(t, endT + 0.1, endT + 1.0)));
  U.uWin.value = winK; XRP.G.visible = winK > 0.002 && tower.visible;
  for (const k of ["uCharge", "uCur", "uTime", "uGlow", "uWrite"]) { XRP.capU[k].value = U[k].value; XRP.cavU[k].value = 0; }
  XRP.heroM.emissiveIntensity = U.uGlow.value * 1.6 + U.uWrite.value * 0.8; XRP.chHeroM.emissiveIntensity = U.uCur.value * (1.2 + 0.6 * Math.sin(t * 9));
  const nStore = Math.round(16 + 26 * clamp(charge));
  ELEC.forEach((e, i) => {
    if (t > wA && t < lvA) writeElectron(e, i, t - wA, nStore);
    else if (t >= lvA && t < rdA) { if (i < nStore) { writeElectron(e, i, 99, 99); } else e.visible = false; }
    else if (t >= rdA && t < endT + 1.5) { if (i < nStore && i < 40) writeElectron(e, i, 99, 99); else if (flows && i >= 40) readElectron(e, i, t); else e.visible = false; }
    else e.visible = false;
  });
  eM.opacity = 1;
  // --- the hand: solve once per new frame time (still card; a slow breathing sway is in the camera)
  if (t !== lastHand) { holdCard(P, card, { at: V(1.2 * MM, 0, 0.2 * MM), t }); lastHand = t; if (window.HANDDBG) window.DBGOUT = `hand clear ${(P._clear * 1000).toFixed(2)} mm wrist ${P._wrist} pad ${P._pad} goal ${P._goal} sh ${P._sh} nv ${P._nv}`; }
  HANDM.forEach((m) => (m.visible = true));
  // --- camera keys (time, target, distance, azimuth, elevation, fov)
  const CC = () => CW(0, CARD.T / 2, 0), HERO_W = () => ORIGIN.clone(), STK = () => CW(dieX(4) - DIE.L / 2, dieY(4) + explode * 5.4 * MM, 0.3 * MM);
  const TOPS = () => TW(0, STACK_H + 2600 * 0, 0), BLK = () => TW(0, STACK_H * 0.55, -NA.D * 0.1), CELL = () => TW(0, yHero, 0), STR = () => TW(0, yHero + 200, 0);
  const keys = [
    [0, () => CW(0, 6 * MM, 0), 0.062, -0.6, 0.22, 30],
    [W("hook", "terabytes") + 0.2, CC, 0.1, 0.25, 0.34, 30],
    [W("hook", "photos") + 0.3, CC, 0.075, 0.1, 0.42, 30],
    [W("hook", "where") + 1.3, () => CW(0, 6 * MM, 0), 0.062, -0.3, 0.24, 30],
    [inside + 0.4, () => CW(0, 4.5 * MM, 0), 0.05, -0.55, 0.3, 30],
    [W("inside", "stack") + 0.4, () => CW(0, 6.5 * MM, 0.3 * MM), 0.042, -0.2, 0.34, 30],
    [stack + 0.8, () => CW(0, 3 * MM, 0.3 * MM), 0.032, 0.6, 0.22, 30],
    [W("stack", "fits") - 0.2, STK, 0.0042, 2.75, 0.12, 30],
    [end("stack") + 0.2, STK, 0.0036, 2.6, 0.16, 30],
    [towerT + 1.0, TOPS, 0.0009, 5.062, 0.95, 32],
    [W("tower", "Cut") + 0.2, TOPS, 0.00006, 4.962, 1.05, 32],
    [W("tower", "open") + 1.0, BLK, 0.000042, 5.162, 0.55, 32],
    [W("tower", "layers") + 0.4, BLK, 0.000032, 4.892, 0.28, 32],
    [end("tower") + 0.2, BLK, 0.000026, 4.792, 0.2, 32],
    [cell + 1.2, CELL, 0.0000026, 5.3, 0.6, 30],
    [end("cell") + 0.4, CELL, 0.0000016, 5.35, 0.5, 30],
    [W("write", "trap"), CELL, 0.0000008, 5.2, 0.4, 30],
    [end("write"), CELL, 0.00000075, 5.1, 0.36, 30],
    [end("levels"), CELL, 0.00000085, 5.05, 0.38, 30],
    [W("read", "current"), STR, 0.0000021, 4.3, 0.45, 30],
    [end("read") + 0.3, STR, 0.0000024, 4.2, 0.5, 30],
    [endT + 2.8, () => CW(0, 1.2 * MM, 0.3 * MM), 0.0028, 6.783, 0.5, 30],
    [end("end") + 0.3, CC, 0.07, 6.733, 0.48, 30],
    [end("end") + 3, CC, 0.21, 6.833, 0.38, 30],
  ];
  const { d } = camAt(t, window.CC ? [[0, () => V(...window.CC.g), window.CC.d, window.CC.az, window.CC.el, window.CC.f || 30], [1, () => V(...window.CC.g), window.CC.d, window.CC.az, window.CC.el, window.CC.f || 30]] : keys);
  // depth of field (a macro lens): focus on the card at the hand scale; off once we are inside
  if (d > 0.03) { H.bokeh.enabled = true; const u = H.bokeh.uniforms; u.focus.value = d; u.aperture.value = (window.APER ?? 0.03) / d; u.maxblur.value = 0.012; }
  scaleBar(d, win(t, W("hook", "where") - 0.3, endT + 3.4, 0.6, 0.6));
  // --- HUD + callouts
  const ph = Math.round(400000 * ease(clamp((t - W("hook", "four") + 0.3) / 1.6))); H.$("phN").textContent = ph.toLocaleString("en-US");
  hudShow("photos", win(t, W("hook", "four") - 0.4, W("hook", "where") + 0.4, 0.3, 0.4));
  callout("board", t, W("inside", "circuit") - 0.2, W("inside", "controller") + 1.0, CW(4.5 * MM, SUB_TOP, -4.0 * MM), 760, 520);
  callout("ctl", t, W("inside", "controller") - 0.2, W("inside", "stack") + 0.4, CU.ctl.getWorldPosition(V()).add(V(0, 0.05 * MM, 0)), 300, 560);
  callout("dies", t, W("inside", "stack") + 0.4, end("inside") + 0.6, CU.dies[7].localToWorld(V(2 * MM, DIE.t, 3.3 * MM)), 760, 480);
  callout("die40", t, W("stack", "slice") - 0.1, W("stack", "stack") + 0.2, CW(dieX(7) - DIE.L / 2, dieY(7) + DIE.t / 2, -0.5 * MM), 300, 560);
  callout("hair", t, W("stack", "ground") - 0.1, end("stack") + 0.3, HAIRP(), 760, 640);
  const lyK = win(t, W("tower", "two") - 0.4, W("tower", "pierced") + 0.6, 0.3, 0.4); H.$("lyN").textContent = Math.round(232 * ease(clamp((t - W("tower", "two") + 0.3) / 1.4)));
  hudShow("layers", lyK); hudShow("holes", win(t, W("tower", "billion") - 0.3, end("tower") + 0.4, 0.3, 0.4));
  callout("wl", t, cell + 0.8, end("cell") + 0.4, TW(-120, yHero, 0), 280, 520);
  callout("ox", t, cell + 1.2, end("cell") + 0.4, TW(-120, yHero + NA.metal + 12, 0), 280, 760);
  callout("ch", t, W("cell", "memory") - 0.2, end("cell") + 0.4, TW(NA.rCh - 5, yHero - 40, 0), 800, 600);
  callout("trap", t, W("write", "trap") - 0.3, end("write") + 0.2, TW(-(NA.rTun + NA.rTrap) / 2, yHero, 0), 300, 560);
  for (let i = 0; i < LV; i++) { const on = i === lev; H.$("lvB" + i).style.background = on ? C.green : i < lev ? "#3b4f63" : "#26313d"; H.$("lvT" + i).style.color = on ? "#fff" : "#6b7785"; }
  hudShow("levels", win(t, lvA - 0.3, end("levels") + 0.5, 0.3, 0.4));
  H.$("rdV").textContent = t > rdA ? "4.2 V" : "—"; H.$("rdI").textContent = !flows ? "—" : "FLOWS"; H.$("rdI").style.color = C.amber; H.$("rdB").textContent = flows ? BITS[5] : "···";
  hudShow("read", win(t, rdA, end("read") + 0.4, 0.3, 0.4));
  // the hair beside the stack (stack line)
  hair.visible = win(t, stack - 0.4, end("stack") + 1.0) > 0; hairM.opacity = win(t, stack + 0.2, end("stack") + 0.8, 0.6, 0.6);
});
// a human hair laid beside the die stack, at real size (≈70 µm across), with its overlapping cuticle scales
const SUB_TOP = 0.2 * MM;
const hairM = new THREE.MeshPhysicalMaterial({ color: 0x3a2418, roughness: 0.38, sheen: 0.5, sheenColor: new THREE.Color(0x8a6040), transparent: true, opacity: 0,
  map: H.canvasTex(512, 64, (g, w, h) => { g.fillStyle = "#4a2f20"; g.fillRect(0, 0, w, h); for (let x = 0; x < w; x += 9) { g.fillStyle = `rgba(20,10,5,${0.35 + 0.2 * Math.random()})`; g.fillRect(x + Math.random() * 3, 0, 2, h); } }) });
const hair = new THREE.Mesh(new THREE.CylinderGeometry(35 * UM, 35 * UM, 7 * MM, 32), hairM); hair.rotation.x = Math.PI / 2;
card.add(hair); hair.position.set(dieX(7) - DIE.L / 2 - 0.35 * MM, SUB_TOP + 0.04 * MM, 0.3 * MM);
const HAIRP = () => hair.getWorldPosition(V()).add(V(0, 0, 2 * MM));
await H.ready();
