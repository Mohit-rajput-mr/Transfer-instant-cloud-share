// HOW A MICROSD CARD HOLDS 2 TB — one unbroken camera from a card in a hand down to one memory cell and back.
// Real sizes throughout (metres): the card 15 × 11 × 1 mm; eight memory dies 40 µm thick in a staircase stack, wire-bonded
// with gold; a block of the 3-D NAND array (232 layers of tungsten word line + oxide, 55 nm per pair) lifted out of the top
// die; a chunk of 13 word lines pulled out of its cut face (real plates, glass, pillars); one cell (≈100 nm) pulled out of
// that, opened ring by ring; electrons pushed into its trap; 8 charge levels; a read current up the string; and back out.
// Every level is real 3-D geometry lit by a real room (Poly Haven HDRI, CC0), key + fill + two rims that drift slowly,
// ambient occlusion, depth of field at the hand scale, no bloom.
import { THREE, H } from "./kit/hd.js";
import { HTEXP } from "./kit/humans.js";
import { buildCard, xray, explodeCard, CARD, DIE, SUB, dieX, dieY, MM, UM, NM } from "./card.js";
import { buildTower, buildCavity, NA, HERO, STACK_H, XR } from "./array.js";
import { buildChunk, buildCell, Y_HERO, NM_ } from "./nand3d.js";
import { loadHand, holdCard } from "./hand.js";
import { buildPhone, PH } from "./phone.js";
import { RGBELoader } from "./kit/lib/jsm/loaders/RGBELoader.js";
import { SAOPass } from "./kit/lib/jsm/postprocessing/SAOPass.js";
const { V, clamp, ease, smooth, out, lerp, win, prog, at, end, look, callout, callouts, hudEl, hudShow } = H;
const scene = H.scene;
window.FADEIN = 0.4; window.FADEOUT = 0.9; window.THREE = THREE; window.NOENDCARD = 1;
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

const img = (s) => new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = s; });
const [MARKW, PHOTO] = await Promise.all([img("assets/mark_white.png"), img("assets/phone_photo.jpg")]);
const texL = (s, srgb) => new Promise((ok) => new THREE.TextureLoader().load(s, (t) => { if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; ok(t); }, undefined, () => ok(null)));

// ---------------------------------------------------------------- light: a real room (Poly Haven "Hotel Room", CC0) lights every
// material and is the soft background; a warm key stands in for its window, a cool fill, two rims (cool / warm). They drift.
const HDR = await new RGBELoader().loadAsync("assets/hotel_room.hdr");
HDR.generateMipmaps = true; HDR.minFilter = THREE.LinearMipmapLinearFilter; HDR.magFilter = THREE.LinearFilter; HDR.needsUpdate = true;
H.eqrTex = HDR; H.eqrU.uEqrRot.value = window.EQROT ?? 0;
const BG = HDR.clone(); BG.mapping = THREE.EquirectangularReflectionMapping; BG.needsUpdate = true;
scene.background = BG; scene.backgroundBlurriness = 0; scene.backgroundRotation = new THREE.Euler(0, window.BGROT ?? 0, 0);
H.backdrop.visible = false; H.floor.visible = false;
H.key.intensity = 1.7; H.key.color.set(0xffe2c0); H.hemi.intensity = 0.12; H.envK.value = window.ENVK ?? 0.6;
H.rimA.intensity = 0.55; H.rimA.color.set(0xbcd6ff); H.rimB.intensity = 0.5; H.rimB.color.set(0xffc890);
H.bloom.enabled = false; H.bloom.strength = 0;   // owner rule: no bloom, no glow halos
const fill = new THREE.DirectionalLight(0xd4e2ff, 0.35); scene.add(fill, fill.target);
H.cam.setViewOffset(H.W, H.HH, 0, 200, H.W, H.HH);   // subject sits a little above the subtitles
// ambient occlusion (SAO), scaled to the shot every frame
const sao = new SAOPass(scene, H.cam, new THREE.Vector2(Math.round(H.W * 0.5), Math.round(H.HH * 0.5)));
Object.assign(sao.params, { saoIntensity: 0.012, saoScale: 1, saoKernelRadius: 22, saoBias: 0.5, saoBlur: true, saoBlurRadius: 6, saoBlurStdDev: 3, saoBlurDepthCutoff: 0.02 });
sao.enabled = !window.NOSAO; H.comp.insertPass(sao, 1);
const ldir = (az, el) => V(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el));

// ---------------------------------------------------------------- the desk (walnut veneer, CC0) the card is set down on
const [WD, WR] = await Promise.all([texL("assets/walnut_veneer_02_diff_1k.jpg", true), texL("assets/walnut_veneer_02_rough_1k.jpg")]);
for (const t of [WD, WR]) if (t) t.repeat.set(1, 1);
const deskM = new THREE.MeshPhysicalMaterial({ map: WD, roughnessMap: WR, roughness: 1, color: 0x8a7a6a, clearcoat: 0.35, clearcoatRoughness: 0.35 });
const desk = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.025, 0.56), deskM); desk.receiveShadow = true; scene.add(desk);

// ---------------------------------------------------------------- the card, the array block inside its top die, the hand
const card = buildCard(MARKW); scene.add(card); card.rotation.y = Math.PI / 2;   // insertion end away from the camera: the label reads upright
const CU = card.userData, TOP = CU.dies[DIE.n - 1];
const TX = 1.6 * MM, TZ = 0.9 * MM;                       // where on the top die the block is cut out
const tower = buildTower(); TOP.add(tower);
const TU = tower.userData; TU.back.castShadow = TU.front.castShadow = false; TU.back.receiveShadow = TU.front.receiveShadow = true;
const towerHome = V(TX, DIE.t - STACK_H * NM, TZ); tower.position.copy(towerHome); tower.visible = false;
const cav = buildCavity(tower);
const chunk = buildChunk(tower), CK = chunk.userData; chunk.visible = false;
const cell = buildCell(tower), CE = cell.userData; cell.visible = false; const cellHome = V(0, Y_HERO * NM, 0); cell.position.copy(cellHome);
// rest pose: the hero cell at the world origin (float precision at nm scale) and the desk right under the contacts
let REST; { card.updateMatrixWorld(true); const hw = tower.localToWorld(cellHome.clone()); card.position.sub(hw); REST = card.position.clone(); }
desk.position.set(REST.x - 0.06, REST.y - 0.03 - 0.11 - 0.0125, REST.z - 0.08);   // a desk 11 cm under the hand
// the phone on the desk, in front of the hand: where the photo, the message, the voice memo and the video come back as light
const phone = buildPhone(PHOTO), PU = phone.userData; scene.add(phone);
phone.position.set(REST.x + 0.004, desk.position.y + 0.0125 + PH.T / 2, REST.z - 0.115); phone.rotation.y = 0.06;
// the hero pixel: the most saturated red on the card's label in the photo
let HP_ = [440, 926]; { PU.D.photo(0); const id = PU.ctx.getImageData(300, 780, 300, 300).data; let best = -1;
  for (let y = 0; y < 300; y++) for (let x = 0; x < 300; x++) { const i = (y * 300 + x) * 4, v = id[i] - (id[i + 1] + id[i + 2]) / 2; if (v > best) { best = v; HP_ = [300 + x, 780 + y]; } } }
const HPC = PU.ctx.getImageData(HP_[0], HP_[1], 1, 1).data; const RGB = [HPC[0], HPC[1], HPC[2]];
const PW = (px, py) => phone.localToWorld(PU.pix(px, py));
// the pit the block leaves in the die surface
const pitM = new THREE.MeshStandardMaterial({ color: 0x0b0c10, roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
const pit = new THREE.Mesh(new THREE.PlaneGeometry(NA.W * NM, 2 * NA.D * NM), pitM); pit.rotation.x = -Math.PI / 2; pit.position.set(TX, DIE.t + 0.2 * NM, TZ); pit.visible = false; TOP.add(pit);

// a human hair laid at the foot of the die staircase, at real size (≈70 µm), with its overlapping cuticle scales as geometry
function hairGeo(R, L) {
  const nr = 72, nl = 1100, Ps = [], I = [], UV = [];
  const h = (a, b) => { const x = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return x - Math.floor(x); };
  for (let j = 0; j <= nl; j++) { const s = (j / nl) * L, y = s - L / 2;
    for (let i = 0; i <= nr; i++) { const th = (i / nr) * Math.PI * 2;
      // scale edges: a sawtooth along the shaft (period ≈ 7 µm) whose edge line wanders round the circumference
      const ph = s / (7 * UM) + 0.45 * Math.sin(th * 2 + h(Math.floor(s / (7 * UM)), 1) * 6) + 0.25 * Math.sin(th * 5 + 1.3);
      const f = ph - Math.floor(ph), saw = f < 0.85 ? f / 0.85 : (1 - f) / 0.15;
      const r = R * (1 + 0.018 * saw + 0.012 * Math.sin(th * 3 + s * 400) + 0.006 * (h(i, j) - 0.5));
      Ps.push(Math.cos(th) * r, y, Math.sin(th) * r); UV.push(i / nr, j / nl); } }
  for (let j = 0; j < nl; j++) for (let i = 0; i < nr; i++) { const a = j * (nr + 1) + i, b = a + nr + 1; I.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(Ps, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(UV, 2)); g.setIndex(I); g.computeVertexNormals(); return g;
}
const hairM = new THREE.MeshPhysicalMaterial({ color: 0x5a3a22, roughness: 0.32, sheen: 0.6, sheenColor: new THREE.Color(0x8a6444), sheenRoughness: 0.4, clearcoat: 0.25, clearcoatRoughness: 0.3 });
const HAIR_R = 35 * UM;
const hair = new THREE.Mesh(hairGeo(HAIR_R, 3.2 * MM), hairM); hair.rotation.x = Math.PI / 2; hair.castShadow = hair.receiveShadow = true; card.add(hair);
const HAIR_X = dieX(0) - DIE.L / 2 - 0.62 * MM;
hair.position.set(HAIR_X - 0.25 * MM, SUB.t + HAIR_R, 0.6 * MM); hair.rotation.set(Math.PI / 2, 0, 0.42); hair.visible = false;

const P = await loadHand();
await Promise.all(HTEXP);
const HANDM = P.meshes;
for (const m of HANDM) for (const x of Array.isArray(m.material) ? m.material : [m.material]) if (x.normalScale) x.normalScale.set(0.35, 0.35);
const H0 = 0.03;   // the card rests on the fingertip this far below where it floats apart

// ---------------------------------------------------------------- electrons (in the cell / chunk frames, nm)
const eM = new THREE.MeshBasicMaterial({ color: new THREE.Color(0x3f9dff).multiplyScalar(1.3) });   // self-lit, no halo
const eGeo = new THREE.SphereGeometry(2.2, 20, 14);
const EC = [], ER = []; for (let i = 0; i < 60; i++) { const e = new THREE.Mesh(eGeo, eM); e.visible = false; cell.add(e); EC.push(e); }
for (let i = 0; i < 40; i++) { const e = new THREE.Mesh(eGeo, eM); e.visible = false; chunk.add(e); ER.push(e); }
const hsh = (i, s = 1) => { const x = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return x - Math.floor(x); };
/** electron i, u s after the write began: rises in the channel, then tunnels out through the tunnel oxide into the trap and
 *  stays. The rings are solid, so the electrons are shown where the cell is open: just in front of its two cut faces. */
function writeElectron(e, i, u, nStore) {
  const t0 = i * 0.07, k = u - t0; if (k < 0 || i >= nStore) { e.visible = false; return; }
  const a = i % 2 ? CE.A0 - 0.07 : CE.A1 + 0.07, y = (hsh(i, 4) - 0.5) * (NA.metal - 8);
  const rCh = lerp(NA.rCore + 3, NA.rCh - 3, hsh(i, 2)), rTr = lerp(NA.rTun + 1.4, NA.rTrap - 1.4, hsh(i, 5));
  const drift = clamp(k / 0.6), hop = clamp((k - 0.6) / 0.35);
  const yy = lerp(y - 60 - 40 * hsh(i, 3), y, ease(drift)), r = lerp(rCh, rTr, ease(hop));
  e.position.set(Math.cos(a) * r, yy, -Math.sin(a) * r); e.visible = yy > -21;
}
/** the read current: electrons running up the hero channel, just in front of the cut face of the chunk */
function readElectron(e, i, t) {
  const sp = 420, L = 900, y = ((t * sp + hsh(i, 7) * L) % L) + Y_HERO - L / 2, r = lerp(NA.rCore + 3, NA.rCh - 3, hsh(i, 8));
  e.position.set((i % 2 ? 1 : -1) * r, y, 3); e.visible = true;
}

// ---------------------------------------------------------------- HUD
const C = { blue: "#5ab0ff", green: "#3dff8c", amber: "#ffb347", red: "#ff5a5a", dim: "#a9b4bf", grey: "#c9d2dc" };
callouts({ board: ["Circuit board", C.green, "copper on both sides"], ctl: ["Controller", C.amber, "runs the card"], dies: ["8 memory chips", C.blue, "stacked like stairs"],
  hair: ["Human hair", C.dim, "≈ 70 µm"], die40: ["One chip", C.blue, "40 µm thin"],
  cell100: ["One memory cell", C.green, "≈ 100 nm wide"],
  gate: ["Word line", C.grey, "tungsten gate"], blk: ["Blocking oxide", "#8fb2e8", "insulator"], trap: ["Charge trap", C.green, "silicon nitride"],
  tun: ["Tunnel oxide", "#d9ecff", "insulator"], ch: ["Channel", C.amber, "polysilicon"], core: ["Core", C.dim, "oxide"] });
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
// --- how bits become a photo, a letter, a sound, a video (and back into light)
const b8 = (n, k = 8) => (n >>> 0).toString(2).padStart(k, "0");
const lab = (t) => `<div style="font:700 30px M, monospace;color:#9aa7b4;letter-spacing:3px">${t}</div>`;
const big = (id, c, s = 74) => `<div id="${id}" style="font:800 ${s}px M, monospace;color:${c};letter-spacing:2px">—</div>`;
hudEl("nopow", lab("POWER") + `<div style="font:800 74px D, sans-serif;color:#fff">OFF</div>` + lab("CURRENT") + `<div style="font:800 74px D, sans-serif;color:#fff">NONE</div>` + lab("ELECTRONS") + `<div style="font:800 74px D, sans-serif;color:${C.blue}">STAY</div>`,
  { right: "70px", top: "250px", textAlign: "right", textShadow: "0 2px 10px #000", lineHeight: "1.15" });
const TAGS = 7; for (let i = 0; i < TAGS; i++) hudEl("tag" + i, `<div style="font:800 40px M, monospace;color:#fff;background:rgba(10,14,20,0.72);border:2px solid ${C.green};border-radius:10px;padding:4px 12px">${BITS[(i * 3 + 1) % LV]}</div>`, { left: "0", top: "0" });
hudEl("bitsA", lab("A FILE IS NUMBERS") + `<div id="bnA" style="font:800 64px M, monospace;color:#fff">214 · 150 · 92 · 72</div>` + lab("WRITTEN IN BITS") + `<div id="bnB" style="font:800 46px M, monospace;color:${C.green};line-height:1.25">11010110 10010110<br>01011100 01001000</div>`,
  { left: "0", right: "0", top: "190px", textAlign: "center", textShadow: "0 3px 14px #000", lineHeight: "1.3" });
hudEl("pix", lab("ONE PIXEL = 3 NUMBERS") + ["R", "G", "B"].map((k, i) => `<div style="display:flex;justify-content:space-between;gap:28px;margin-top:10px;font:800 58px M, monospace;color:${["#ff6b6b", "#5dff9a", "#6fb4ff"][i]}"><span id="pxN${i}">${k}</span><span id="pxB${i}" style="color:#fff"></span></div>`).join(""),
  { left: "90px", right: "90px", top: "200px", textShadow: "0 3px 14px #000", background: "rgba(8,10,14,0.55)", borderRadius: "22px", padding: "26px 40px" });
hudEl("txt", `<div style="display:flex;align-items:center;justify-content:center;gap:34px;font:800 120px D, sans-serif;color:#fff"><span>H</span><span style="font-size:70px;color:#9aa7b4">=</span><span id="txN">72</span></div><div id="txB" style="font:800 74px M, monospace;color:${C.green};letter-spacing:6px">01001000</div>`,
  { left: "0", right: "0", top: "190px", textAlign: "center", textShadow: "0 3px 14px #000" });
hudEl("snd", lab("48,000 MEASUREMENTS A SECOND") + `<svg id="sdG" width="900" height="300" viewBox="0 0 900 300" style="display:block;margin:14px auto"></svg>` + `<div id="sdN" style="font:800 58px M, monospace;color:#fff"></div><div id="sdB" style="font:800 44px M, monospace;color:${C.green};letter-spacing:3px"></div>`,
  { left: "0", right: "0", top: "170px", textAlign: "center", textShadow: "0 3px 14px #000" });
hudEl("vid", lab("A VIDEO") + `<div id="vdN" style="font:800 84px D, sans-serif;color:#fff">30 photos / s</div>` + `<div id="vdF" style="font:800 46px M, monospace;color:${C.amber}"></div>` + lab("SAVED: ONLY WHAT CHANGES"),
  { left: "0", right: "0", top: "190px", textAlign: "center", textShadow: "0 3px 14px #000", lineHeight: "1.35" });
const CH4 = ["CHARGE", "BITS", "NUMBERS", "LIGHT"];
hudEl("open", `<div style="display:flex;justify-content:center;align-items:center;gap:14px;flex-wrap:wrap">` + CH4.map((k, i) => `<span id="op${i}" style="font:800 46px M, monospace;padding:8px 16px;border-radius:12px;border:2px solid #3b4f63;color:#6b7785">${k}</span>` + (i < 3 ? `<span style="font:800 46px M;color:#6b7785">→</span>` : "")).join("") + `</div>`,
  { left: "40px", right: "40px", top: "210px", textAlign: "center", textShadow: "0 3px 14px #000" });
callouts({ pixel: ["One pixel", "#ff6b6b", "≈ 61 µm · 3 tiny lights"] });
const fmtLen = (m) => m >= 0.01 ? `${(m * 100).toFixed(m >= 0.1 ? 0 : 1)} cm` : m >= 0.001 ? `${(m * 1000).toFixed(1).replace(/\.0$/, "")} mm` : m >= 1e-6 ? `${Math.round(m * 1e6)} µm` : `${Math.round(m * 1e9)} nm`;
/** a ruler of a round length, sized for the plane in focus (the target, distance d): it always matches what is on screen there */
function scaleBar(d, k) {
  const viewW = 2 * d * Math.tan((H.cam.fov * Math.PI) / 360) * H.cam.aspect, per = H.W / viewW;
  const nice = [1, 2, 5]; let L = 1e-9; outer: for (let e = -9; e < 1; e++) for (const n of nice) { const v = n * Math.pow(10, e); if (v * per > 160) { L = v; break outer; } }
  H.$("scB").style.width = `${Math.round(L * per)}px`; H.$("scT").textContent = fmtLen(L); hudShow("scale", k);
}

// ---------------------------------------------------------------- the timeline (all from the voice's word times)
const T = {
  lower: [W("hook", "where") - 0.2, W("hook", "go") + 1.0],           // the card lifts off the fingertip (it floats apart above it)
  away: [W("hook", "go") + 0.2, at("inside") + 1.2],                // …and the hand drops out of the picture
  xray: [at("inside") - 0.2, W("inside", "plastic") + 0.5],         // the body turns to glass
  apart: [W("inside", "plastic") + 0.4, W("inside", "circuit") + 0.4],
  close: [W("stack", "slice") - 0.3, W("stack", "ground") + 0.2],    // the chips settle back into their stack (shell stays off)
  cut: W("tower", "Cut"), lift: [W("tower", "Cut") + 0.2, W("tower", "open") + 1.0], slice: [W("tower", "It's") - 0.2, W("tower", "tower") + 0.4],
  chunk: [W("cell", "hole") - 0.4, W("cell", "layer") + 0.4], cellOut: [W("cell", "memory") - 0.5, W("cell", "about") + 0.1],
  open: [end("cell") - 1.2, end("cell") + 0.4], shut: [W("write", "pushes") - 0.5, W("write", "electrons") + 0.1],
  write: [W("write", "electrons"), W("write", "Insulation") - 0.3],
  back: [W("read", "read") - 0.4, W("read", "chip") + 0.2],           // the cell slides back into the chunk for the read
};
const eRet = at("bits") - 0.2;
const R = {   // the pull-out at the end, in order: chunk home, front half home, block sinks home, shell back, hand back, lift
  chunk: [eRet + 0.1, eRet + 1.2], front: [eRet + 0.9, eRet + 2.0], sink: [eRet + 1.6, eRet + 2.8], shell: [eRet + 3.6, eRet + 4.8], hand: [eRet + 4.4, eRet + 5.8], lift: [eRet + 5.8, eRet + 7.4] };

// sound cues, straight from the picture's timeline (dump_cues.cjs → sfx_cues.json → sfx.py)
window.SFX_CUES = () => ({ T, R, lvA: at("levels") + 0.4, lvB: end("levels"), flow: [W("read", "current") - 0.3, end("read") + 0.6], duration: H.LINES.duration });
// ---------------------------------------------------------------- one camera, log-distance, on a monotone (Fritsch–Carlson) path
const CW = (x, y, z) => card.localToWorld(V(x, y, z));
const TWn = (x, y, z) => tower.localToWorld(V(x * NM, y * NM, z * NM));
const KW = (x, y, z) => chunk.localToWorld(V(x, y, z));
const LW = (x, y, z) => cell.localToWorld(V(x, y, z));
function fc(xs, ys) {
  const n = xs.length, d = [], m = new Array(n).fill(0);
  for (let i = 0; i < n - 1; i++) d.push((ys[i + 1] - ys[i]) / (xs[i + 1] - xs[i]));
  for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2;
  for (let i = 0; i < n - 1; i++) { if (d[i] === 0) { m[i] = m[i + 1] = 0; continue; } const a = m[i] / d[i], b = m[i + 1] / d[i], s = a * a + b * b; if (s > 9) { const k = 3 / Math.sqrt(s); m[i] = k * a * d[i]; m[i + 1] = k * b * d[i]; } }
  return (x) => { if (x <= xs[0]) return ys[0]; if (x >= xs[n - 1]) return ys[n - 1]; let i = 0; while (x > xs[i + 1]) i++;
    const h = xs[i + 1] - xs[i], u = (x - xs[i]) / h, u2 = u * u, u3 = u2 * u;
    return (2 * u3 - 3 * u2 + 1) * ys[i] + (u3 - 2 * u2 + u) * h * m[i] + (-2 * u3 + 3 * u2) * ys[i + 1] + (u3 - u2) * h * m[i + 1]; };
}
const CC_ = () => CW(0, CARD.T / 2, 0);
const STAIR = () => CW(dieX(0) - DIE.L / 2 - 0.25 * MM, SUB.t + 0.2 * MM, 1.0 * MM);
const TOPS = () => TOP.localToWorld(V(TX, DIE.t, TZ));
const PHC = () => PW(540, 1170), PIX = () => PW(HP_[0] + 0.5, HP_[1] + 0.5), HLET = () => PW(PU.D.hx + 22, PU.D.hy), WAVE = () => PW(540, 1170);
const MID = () => CC_().lerp(PHC(), 0.5);
const BLK = () => TWn(0, STACK_H * 0.55, 0), CHK = () => KW(0, Y_HERO, -150), CEL = () => LW(0, 0, 0), STR = () => KW(0, Y_HERO + 60, -40);
// keys: [time, target(), distance (m), azimuth, elevation, fov]
const K = [
  [0, CC_, 0.15, 0.42, 0.30, 30],
  [W("hook", "terabytes") + 0.3, CC_, 0.105, 0.30, 0.34, 30],
  [W("hook", "photos") + 0.4, CC_, 0.09, 0.18, 0.40, 30],
  [T.lower[1], CC_, 0.085, 0.05, 0.50, 30],
  [T.xray[1], CC_, 0.07, -0.10, 0.48, 30],
  [W("inside", "controller") + 0.3, () => CW(0, 5 * MM, 0), 0.09, -0.45, 0.36, 30],
  [end("inside") + 0.2, () => CW(0, 4 * MM, 0), 0.085, -0.95, 0.30, 30],
  [T.close[0], () => CW(-1.5 * MM, 2.5 * MM, 0.5 * MM), 0.05, -1.5, 0.26, 30],
  [W("stack", "ground") + 0.2, STAIR, 0.0030, -2.62, 0.16, 30],
  [end("stack") + 0.2, STAIR, 0.0024, -2.75, 0.22, 30],
  [at("tower") - 0.4, TOPS, 0.0011, -2.2, 0.85, 32],
  [T.cut + 0.3, TOPS, 0.00007, -1.95, 0.95, 32],
  [T.lift[1], BLK, 0.000040, -1.75, 0.50, 32],
  [W("tower", "layers") + 0.3, BLK, 0.000030, -1.62, 0.30, 32],
  [end("tower") + 0.4, BLK, 0.000024, -1.55, 0.24, 32],
  [T.chunk[1] + 0.2, CHK, 0.0000032, -1.30, 0.40, 30],
  [T.cellOut[1] + 0.2, CEL, 0.00000068, -1.10, 0.42, 30],
  [T.open[1] + 0.4, CEL, 0.00000060, -0.95, 0.30, 30],
  [T.shut[1], CEL, 0.00000034, -1.05, 0.36, 30],
  [end("write"), CEL, 0.00000030, -1.15, 0.40, 30],
  [end("levels"), CEL, 0.00000032, -1.22, 0.36, 30],
  [T.back[1] + 0.3, STR, 0.0000012, -1.45, 0.20, 30],
  [end("read") + 0.3, STR, 0.0000014, -1.52, 0.18, 30],
  [end("nopower") - 0.4, () => KW(0, Y_HERO + 60, -40), 0.0000030, -1.40, 0.24, 30],
  [R.sink[1], () => TWn(0, STACK_H, 0), 0.00012, -1.9, 0.75, 30],
  [R.shell[0], () => CW(0, 1.0 * MM, 0.3 * MM), 0.012, -1.0, 0.6, 30],
  [R.hand[1], CC_, 0.09, 0.0, 0.42, 30],
  [end("bits") + 0.5, PHC, 0.27, 0.0, 1.08, 30],
  [W("photo", "grid"), PHC, 0.24, 0.02, 1.12, 30],
  [W("photo", "pixels") + 0.3, PIX, 0.010, 0.04, 1.18, 30],
  [W("photo", "numbers") + 0.2, PIX, 0.0016, 0.08, 1.24, 30],
  [end("photo") + 0.4, PIX, 0.0013, 0.10, 1.26, 30],
  [W("text", "capital") + 0.1, HLET, 0.016, 0.06, 1.18, 30],
  [end("text") + 0.3, HLET, 0.012, 0.04, 1.20, 30],
  [W("sound", "times"), WAVE, 0.07, 0.0, 1.14, 30],
  [end("sound") + 0.3, WAVE, 0.06, -0.02, 1.16, 30],
  [W("video", "photos"), PHC, 0.24, 0.0, 1.10, 30],
  [end("video") + 0.3, PHC, 0.22, 0.02, 1.08, 30],
  [W("open", "controller"), MID, 0.36, 0.05, 0.62, 30],
  [end("open") + 0.4, MID, 0.33, 0.12, 0.55, 30],
  [W("end", "chips"), CC_, 0.10, 0.12, 0.42, 30],
  [end("end") + 1.8, CC_, 0.15, 0.38, 0.32, 30],
];
const KT = K.map((k) => k[0]);
for (let i = 1; i < KT.length; i++) if (KT[i] <= KT[i - 1]) console.log("camera keys out of order at", i, KT[i - 1], KT[i]);
const fLd = fc(KT, K.map((k) => Math.log(k[2]))), fAz = fc(KT, K.map((k) => k[3])), fEl = fc(KT, K.map((k) => k[4])), fFov = fc(KT, K.map((k) => k[5]));
const dirs = (az, el) => (az += Math.PI, V(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)));
function camAt(t) {
  let i = 0; while (i < K.length - 2 && t > K[i + 1][0]) i++;
  const A = K[i], B = K[i + 1], ld = fLd(t), la = Math.log(A[2]), lb = Math.log(B[2]);
  // the target travels with the zoom (log distance), so a far target never swings through the frame
  const kg = Math.abs(la - lb) > 0.25 ? clamp((ld - la) / (lb - la)) : sm(prog(t, A[0], B[0]));
  const g = A[1]().lerp(B[1](), kg), d = Math.exp(ld);
  const p = g.clone().addScaledVector(dirs(fAz(t), fEl(t)), d);
  p.add(V(Math.sin(t * 0.61) * 0.008, Math.sin(t * 0.47 + 1) * 0.006, Math.sin(t * 0.37 + 2) * 0.005).multiplyScalar(d));   // a hand-held breath
  look(p, g, fFov(t));
  return { d, g };
}
function fitShot(t, d, g) {
  H.cam.near = d * 0.01; H.cam.far = Math.max(d * 400, d < 0.03 ? 0 : 30); H.cam.updateProjectionMatrix();
  scene.backgroundIntensity = lerp(0.05, 1, clamp((Math.log(d) - Math.log(0.002)) / (Math.log(0.05) - Math.log(0.002))));
  // lights fitted to the shot and drifting slowly, so highlights travel across the metal
  const kd = ldir(0.55 + 0.25 * Math.sin(t * 0.09), 0.95 + 0.1 * Math.sin(t * 0.13)), fd = ldir(-1.9 + 0.2 * Math.sin(t * 0.11), 0.4), ra = ldir(2.6 + 0.3 * Math.sin(t * 0.07), 0.35), rb = ldir(-2.4 - 0.3 * Math.sin(t * 0.08), 0.3);
  const fit = (L, v) => { L.position.copy(g).addScaledVector(v, d * 6); L.target.position.copy(g); L.target.updateMatrixWorld(); };
  fit(H.key, kd); fit(fill, fd); fit(H.rimA, ra); fit(H.rimB, rb);
  const sc = H.key.shadow.camera, s = d * 1.4; Object.assign(sc, { left: -s, right: s, top: s, bottom: -s, near: d * 1.5, far: d * 12 }); sc.updateProjectionMatrix();
  H.key.shadow.normalBias = d * (window.NB ?? 0.008); H.key.shadow.bias = -0.0015;
  sao.params.saoScale = (window.SAOS ?? 0.06) / d; sao.params.saoIntensity = window.SAOI ?? 0.012;
  sao.enabled = !window.NOSAO && d > 2e-4;   // below that its depth precision breaks into black blocks; the nm parts carry real shadows
}

// ---------------------------------------------------------------- per-frame story
H.frame("", async (t) => {
  if (window.DBG) for (const c of window.DBG) eval(c);
  // --- the card: held, set down, released; x-ray, apart, back together; shell back at the end, picked up again
  const lowerK = span(t, ...T.lower), liftK = span(t, ...R.lift);
  const xr = span(t, ...T.xray) * (1 - span(t, R.shell[0], R.shell[0] + 0.8));
  const apart = span(t, ...T.apart) * (1 - span(t, ...T.close));
  const shellOff = span(t, ...T.apart) * (1 - span(t, ...R.shell));   // the moulded body + label float off and stay away until the end
  const float = 4 * MM * apart;                                         // the parts float up off the desk while apart
  card.position.copy(REST).add(V(0, -H0 * (1 - lowerK) - H0 * liftK + float, 0));
  explodeCard(card, apart, 1);
  CU.body.position.y = shellOff * 12.5 * MM; CU.lab.position.y = CU.lab.userData.y0 + shellOff * 14.5 * MM;
  const shellGone = shellOff > 0.999 && t > T.close[1]; CU.body.visible = CU.lab.visible = !shellGone;
  xray(card, xr);
  CU.wires.forEach((w) => (w.visible = apart < 0.015));
  // --- the block: cut, lifts out of the die, front half slides off; at the end it all goes home
  const liftB = span(t, ...T.lift) * (1 - span(t, ...R.sink)), sliceK = span(t, ...T.slice) * (1 - span(t, ...R.front));
  tower.visible = t > T.cut - 0.1 && t < R.sink[1] + 0.05;
  tower.position.copy(towerHome); tower.position.y += liftB * (STACK_H + 2400) * NM * 1.12;
  TU.front.position.set(0, sliceK * 900 * NM, sliceK * NA.D * 1.5 * NM); TU.front.visible = sliceK < 0.995;
  pit.visible = tower.visible && liftB > 0.002;
  // --- the chunk out of the cut face, the cell out of the chunk
  const chunkK = span(t, ...T.chunk) * (1 - span(t, ...R.chunk));
  const cellK = span(t, ...T.cellOut) * (1 - span(t, ...T.back));
  chunk.visible = cav.visible = chunkK > 0.001 && tower.visible; TU.U.uWin.value = chunk.visible ? 1 : 0;
  chunk.position.set(0, chunkK * 380 * NM, chunkK * 2200 * NM);
  cell.visible = cellK > 0.001 && chunk.visible;
  cell.position.copy(cellHome).add(V(0, chunkK * 380 * NM + cellK * 120 * NM, (chunkK * 2200 + cellK * 520) * NM));
  const openK = span(t, ...T.open) * (1 - span(t, ...T.shut)); CE.explode(openK);
  // --- write / levels / read
  const wA = T.write[0], wB = T.write[1], lvA = at("levels") + 0.4, lvB = end("levels");
  let charge = clamp((t - wA) / (wB - wA)) * 0.72, lev = -1;
  if (t > lvA) { const k = clamp((t - lvA) / (lvB - lvA)); lev = t > lvB ? 5 : Math.min(LV - 1, Math.floor(k * LV)); charge = 0.1 + 0.9 * (lev / (LV - 1)); }
  const glow = Math.max(win(t, wA - 0.4, wB, 0.3, 0.5), win(t, W("read", "voltage") - 0.3, end("read") + 0.3, 0.3, 0.4) * 0.6);
  NM_.wHero.emissiveIntensity = glow * 0.9; NM_.trapHero.emissiveIntensity = (t > wA ? charge : 0) * 0.9;
  const nStore = Math.round(14 + 30 * clamp(charge));
  EC.forEach((e, i) => { if (!cell.visible || t < wA) e.visible = false; else if (t < lvA) writeElectron(e, i, t - wA, nStore); else if (i < nStore) writeElectron(e, i, 99, 99); else e.visible = false; });
  const flows = t > W("read", "current") - 0.3 && t < end("read") + 0.6;
  ER.forEach((e, i) => { if (flows && chunk.visible) readElectron(e, i, t); else e.visible = false; });
  // --- hair, only while it is in the picture
  hair.visible = t > T.close[0] && t < at("tower") + 1.5;
  // --- the hand: holds, sets down, lets go (out of the picture), comes back at the end and picks the card up
  card.updateMatrixWorld(true);
  const awayK = span(t, ...T.away) * (1 - span(t, ...R.hand));
  if (awayK < 0.999) { HANDM.forEach((m) => (m.visible = true)); holdCard(P, card, { t, away: awayK }); if (window.HANDDBG) window.DBGOUT = `hand clear ${P._clear} roll ${P._roll}`; }
  else HANDM.forEach((m) => (m.visible = false));
  // --- camera
  let { d, g } = camAt(t);
  if (window.CC) { const c = window.CC; d = c.d; g = V(...c.g); look(g.clone().addScaledVector(dirs(c.az, c.el), c.d), g, c.f || 30); }
  fitShot(t, d, g);
  // depth of field (a macro lens) at the hand / card scale; off once we are inside
  if (d > 0.02) { H.bokeh.enabled = true; const u = H.bokeh.uniforms; u.focus.value = d; u.aperture.value = (window.APER ?? 0.022) / d; u.maxblur.value = 0.01; }
  scaleBar(d, Math.max(win(t, T.lower[1], R.hand[0], 0.6, 0.6), win(t, W("photo", "pixels") - 0.5, end("text") + 0.3, 0.5, 0.5)));
  // --- HUD + callouts
  const ph = Math.round(400000 * ease(clamp((t - W("hook", "four") + 0.3) / 1.6))); H.$("phN").textContent = ph.toLocaleString("en-US");
  hudShow("photos", win(t, W("hook", "four") - 0.4, W("hook", "where") + 0.2, 0.3, 0.4));
  callout("board", t, W("inside", "circuit") - 0.1, W("inside", "controller") + 0.9, CW(4.6 * MM, SUB.t, -3.6 * MM), 760, 560);
  callout("ctl", t, W("inside", "controller") - 0.2, W("inside", "stack") + 0.4, CU.ctl.getWorldPosition(V()).add(V(0, 0.05 * MM, 0)), 300, 620);
  callout("dies", t, W("inside", "stack") + 0.2, end("inside") + 0.6, CU.dies[7].localToWorld(V(2 * MM, DIE.t, 2.5 * MM)), 760, 470);
  callout("die40", t, W("stack", "slice") + 0.4, W("stack", "whole") + 0.2, CW(dieX(7) - DIE.L / 2 + 0.15 * MM, dieY(7) + DIE.t / 2, 0.4 * MM), 300, 520);
  callout("hair", t, W("stack", "ground"), end("stack") + 0.4, CW(HAIR_X, SUB.t + 2 * HAIR_R, 0.4 * MM), 780, 700);
  const lyK = win(t, W("tower", "two") - 0.4, W("tower", "pierced") + 0.6, 0.3, 0.4); H.$("lyN").textContent = Math.round(232 * ease(clamp((t - W("tower", "two") + 0.3) / 1.4)));
  hudShow("layers", lyK); hudShow("holes", win(t, W("tower", "billion") - 0.3, end("tower") + 0.4, 0.3, 0.4));
  callout("cell100", t, W("cell", "hundred") - 0.3, T.open[0] + 0.2, LW(-NA.rBlk, 18, 0), 300, 520);
  // the rings, named as they separate (outermost first)
  const ringY = (k) => (CE.parts.find((p) => p.k === k)?.o.position.y || 0);
  const rings = [["gate", 70, 300, 470], ["blk", NA.rBlk - 2, 780, 560], ["trap", (NA.rTun + NA.rTrap) / 2, 300, 650], ["tun", (NA.rCh + NA.rTun) / 2, 780, 740], ["ch", (NA.rCore + NA.rCh) / 2, 300, 830], ["core", NA.rCore * 0.5, 780, 920]];
  rings.forEach(([k, r, x, y], i) => callout(k, t, T.open[0] + 0.5 + i * 0.28, T.shut[0] + (k === "trap" ? 3.2 : 0.2), LW(r * Math.cos(-0.5), ringY(k) + (k === "gate" ? 0 : 16), -r * Math.sin(-0.5)), x, y));
  for (let i = 0; i < LV; i++) { const on = i === lev; H.$("lvB" + i).style.background = on ? C.green : i < lev ? "#3b4f63" : "#26313d"; H.$("lvT" + i).style.color = on ? "#fff" : "#6b7785"; }
  hudShow("levels", win(t, lvA - 0.3, end("levels") + 0.5, 0.3, 0.4));
  const rdA = W("read", "voltage") - 0.2;
  H.$("rdV").textContent = t > rdA ? "4.2 V" : "—"; H.$("rdI").textContent = !flows ? "—" : "FLOWS"; H.$("rdI").style.color = C.amber; H.$("rdB").textContent = flows ? BITS[5] : "···";
  hudShow("read", win(t, rdA, end("read") + 0.4, 0.3, 0.4));
  // --- no power: the bits each cell holds, tagged on the string
  hudShow("nopow", win(t, at("nopower") - 0.1, end("nopower") + 0.3, 0.3, 0.4));
  const tk = win(t, W("nopower", "each") - 0.4, end("nopower") + 0.4, 0.3, 0.4);
  for (let i = 0; i < TAGS; i++) { const L = i - 3, p = KW(-(NA.rBlk + 6), Y_HERO + L * NA.pair, 4).project(H.cam);
    const x = ((p.x + 1) / 2) * H.W, y = ((1 - p.y) / 2) * H.HH; hudShow("tag" + i, chunk.visible ? tk * clamp((t - W("nopower", "each") + 0.4 - i * 0.08) / 0.3) : 0, { left: `${x - 150}px`, top: `${y - 30}px` }); }
  // --- a file is numbers, numbers are bits
  hudShow("bitsA", win(t, W("bits", "numbers") - 0.3, end("bits") + 0.5, 0.3, 0.4)); H.$("bnB").style.opacity = clamp((t - W("bits", "written") + 0.2) / 0.4);
  // --- the phone's screen
  const mode = t < W("text", "number") ? "photo" : t < at("sound") - 0.3 ? "text" : t < at("video") - 0.3 ? "sound" : t < at("open") ? "video" : "photo";
  PU.show(mode, t - at(mode === "photo" ? "photo" : mode));
  PU.cover.visible = d > 0.006;
  const pxA = W("photo", "three") - 0.3;
  callout("pixel", t, W("photo", "pixels") + 0.2, end("photo") + 0.3, PIX(), 760, 1240);
  for (let i = 0; i < 3; i++) { const on = clamp((t - pxA - i * 0.35) / 0.3); H.$("pxN" + i).textContent = `${"RGB"[i]} ${String(RGB[i]).padStart(3, " ")}`; H.$("pxB" + i).textContent = t > W("photo", "eight") - 0.2 ? b8(RGB[i]) : ""; H.$("pxN" + i).style.opacity = on; }
  hudShow("pix", win(t, pxA - 0.2, end("photo") + 0.5, 0.3, 0.4));
  hudShow("txt", win(t, W("text", "capital") - 0.2, end("text") + 0.5, 0.3, 0.4)); H.$("txB").style.opacity = clamp((t - W("text", "72") - 0.1) / 0.3);
  { const k = win(t, W("sound", "measured") - 0.3, end("sound") + 0.4, 0.3, 0.4); hudShow("snd", k);
    if (k > 0) { const ph = t * 1.6; let path = "", dots = ""; const f = (x) => Math.sin(x * 0.045 + ph) * 0.6 + Math.sin(x * 0.11 + ph * 1.7) * 0.3;
      for (let x = 0; x <= 900; x += 6) path += (x ? "L" : "M") + x + "," + (150 - 120 * f(x)).toFixed(1);
      for (let x = 15; x <= 900; x += 30) dots += `<line x1="${x}" y1="150" x2="${x}" y2="${(150 - 120 * f(x)).toFixed(1)}" stroke="#3b4f63" stroke-width="3"/><circle cx="${x}" cy="${(150 - 120 * f(x)).toFixed(1)}" r="${x === 435 ? 12 : 7}" fill="${x === 435 ? "#3dff8c" : "#fff"}"/>`;
      H.$("sdG").innerHTML = `<line x1="0" y1="150" x2="900" y2="150" stroke="#3b4f63" stroke-width="2"/><path d="${path}" fill="none" stroke="#5ab0ff" stroke-width="5"/>` + dots;
      const v = Math.round(f(435) * 32767 * 0.8); H.$("sdN").textContent = (v >= 0 ? "+" : "") + v.toLocaleString("en-US"); H.$("sdB").textContent = b8(v & 0xffff, 16); } }
  hudShow("vid", win(t, W("video", "video") - 0.2, end("video") + 0.4, 0.3, 0.4)); H.$("vdF").textContent = `frame ${Math.floor((t - at("video")) * 30) % 30 + 1} / 30`;
  { hudShow("open", win(t, W("open", "charge") - 0.4, end("open") + 0.6, 0.3, 0.4)); const ws = ["charge", "bits", "numbers", "light"];
    ws.forEach((w, i) => { const on = t > W("open", w) - 0.15; const e = H.$("op" + i); e.style.color = on ? "#fff" : "#6b7785"; e.style.borderColor = on ? [C.blue, C.green, C.amber, "#ffffff"][i] : "#3b4f63"; e.style.background = on ? "rgba(20,30,44,0.7)" : "transparent"; }); }
});
await H.ready();
