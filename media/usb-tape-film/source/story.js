// USB TAPE TRICK — juice jacking explained. Our own words (script.json), our own sets: a real-scale USB-A plug on a desk
// mat (USB 2.0 Standard-A geometry), an airport gate at dusk with a free charging kiosk, an x-ray of the kiosk's hidden
// chip, then a cutaway of the plug: power on the outer pins, data on the inner pins, the tape cuts only the data.
import { THREE, H } from "./kit/hd.js";
import { DESK, AIR, PLUG, CABLE, TAPE, TWEEZ, SURF, TOP, contactsMat, KIOSK, kioskSkin, INSIDE, CHIP, LED, ledLight, PHONE, drawPhone, KPLUG, kioskCable, kCable, PORTS, SHOP } from "./set.js";
const { V, clamp, ease, smooth, out, lerp, win, prog, at, end, fr, move, look, hudEl, hudShow, flash, callouts, callout, title, glow, canvasTex } = H;
const scene = H.scene, mm = 0.001;
function camRange(n, f) { if (H.cam.near !== n || H.cam.far !== f) { H.cam.near = n; H.cam.far = f; H.cam.updateProjectionMatrix(); } }
H.floor.visible = false; H.backdrop.visible = false;
const dof = (p, ap) => { H.bokeh.enabled = true; H.bokeh.uniforms.focus.value = H.cam.position.distanceTo(p); H.bokeh.uniforms.aperture.value = ap; H.bokeh.uniforms.maxblur.value = 0.008; };
const blur = (n = 4) => { H.trail.enabled = true; H.trailSteps = n; };

// ---------- plug geometry in world space ----------
const PP = PLUG.position, XS = PLUG.userData.xs, CY = PLUG.userData.contactY;
const pin = (i, z, dy = 0) => V(PP.x + XS[i], PP.y + CY + 0.06 * mm + dy, PP.z + z);
const SHELL_TOP = PLUG.userData.shell.children[0], TABS = PLUG.userData.shell.children.slice(4, 6);
const TAPE_Y = PP.y + CY + 0.06 * mm + 0.03 * mm, TAPE_Z = 6.9 * mm, TAPE_BACK = TAPE_Z - 4.3 * mm;
const [bladeLo, bladeHi] = TWEEZ.children;
/** tape k: 0 = held outside the mouth, 1 = laid on pins 2–3; grip: tweezers hold it; away: tweezers pulled back */
function tapeAt(k, away = 0) { const e = ease(k);
  const z = lerp(TAPE_Z + 22 * mm, TAPE_Z, e), y = TAPE_Y + 1.2 * mm * (1 - smooth(clamp(e * 1.6))) ;
  TAPE.visible = true; TAPE.position.set(PP.x, y, PP.z + z); TAPE.rotation.set(0, 0, 0);
  TWEEZ.visible = away < 1; const a = smooth(away);
  bladeHi.position.y = lerp(0.78, 1.6, a) * mm; bladeLo.position.y = lerp(-0.18, -1.0, a) * mm; bladeHi.rotation.z = 0.012; bladeLo.rotation.z = -0.012;
  TWEEZ.position.set(PP.x + 0.4 * mm, y + a * 6 * mm, PP.z + z + 4.1 * mm + a * 22 * mm); TWEEZ.rotation.set(0, -Math.PI / 2 + 0.85, 0.12); }

// ---------- glowing particles (power) and data icons ----------
const POW = Array.from({ length: 36 }, () => { const m = new THREE.Mesh(new THREE.SphereGeometry(0.16 * mm, 10, 8), glow(0x3dff8c, 4)); m.visible = false; DESK.add(m); return m; });
const icon = (kind) => canvasTex(256, 256, (g, w, h) => {
  if (kind === "bug") {   // malware: a hazard badge — red glow, black spiked disc, white skull
    const rg = g.createRadialGradient(128, 128, 40, 128, 128, 128); rg.addColorStop(0, "rgba(255,40,20,0.9)"); rg.addColorStop(1, "rgba(255,0,0,0)"); g.fillStyle = rg; g.fillRect(0, 0, w, h);
    g.fillStyle = "#ff2a14"; g.beginPath(); for (let i = 0; i < 28; i++) { const a = i / 28 * Math.PI * 2, r = i % 2 ? 84 : 108; g.lineTo(128 + Math.cos(a) * r, 128 + Math.sin(a) * r); } g.closePath(); g.fill();
    g.fillStyle = "#14080a"; g.beginPath(); g.arc(128, 128, 74, 0, 7); g.fill();
    g.fillStyle = "#fff"; g.beginPath(); g.arc(128, 116, 40, 0, 7); g.fill(); g.fillRect(104, 140, 48, 26);
    g.fillStyle = "#14080a"; g.beginPath(); g.arc(112, 114, 11, 0, 7); g.arc(144, 114, 11, 0, 7); g.fill(); g.beginPath(); g.moveTo(128, 126); g.lineTo(121, 140); g.lineTo(135, 140); g.fill();
    for (const x of [114, 128, 142]) g.fillRect(x - 2, 146, 4, 20);
    return; }
  const gr = g.createLinearGradient(0, 14, 0, 242); gr.addColorStop(0, "#9fd0ff"); gr.addColorStop(1, "#5c9fe8");   // your own data: soft, friendly tiles
  g.fillStyle = gr; g.beginPath(); g.roundRect(22, 22, 212, 212, 70); g.fill(); g.strokeStyle = "rgba(255,255,255,0.95)"; g.lineWidth = 8; g.stroke();
  g.fillStyle = "#fff"; g.strokeStyle = "#fff"; g.lineWidth = 16; g.lineCap = "round";
  if (kind === "photo") { g.strokeRect(58, 72, 140, 112); g.beginPath(); g.moveTo(66, 176); g.lineTo(112, 118); g.lineTo(140, 150); g.lineTo(158, 132); g.lineTo(192, 176); g.closePath(); g.fill(); g.beginPath(); g.arc(166, 100, 13, 0, 7); g.fill(); }
  if (kind === "key") { g.beginPath(); g.arc(88, 128, 34, 0, 7); g.stroke(); g.beginPath(); g.moveTo(122, 128); g.lineTo(206, 128); g.moveTo(182, 128); g.lineTo(182, 160); g.moveTo(204, 128); g.lineTo(204, 152); g.stroke(); }
  if (kind === "pass") { g.font = "bold 120px Arial"; g.textAlign = "center"; g.fillText("***", 128, 200); }
  if (kind === "bug") { g.beginPath(); g.ellipse(128, 140, 40, 56, 0, 0, 7); g.fill(); g.beginPath(); g.arc(128, 74, 24, 0, 7); g.fill(); for (const s of [-1, 1]) for (const y of [112, 144, 176]) { g.beginPath(); g.moveTo(128 + s * 36, y); g.lineTo(128 + s * 80, y + (y - 144) * 0.6 - 8); g.stroke(); } } });
const ICONS = { photo: icon("photo"), key: icon("key"), pass: icon("pass"), bug: icon("bug") };
const KINDS = ["photo", "pass", "bug", "key", "photo", "bug", "pass", "photo"];
const GH = Array.from({ length: 72 }, () => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthTest: false })); s.renderOrder = 9; s.visible = false; scene.add(s); return s; });
const DATA = Array.from({ length: 24 }, (_, i) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: ICONS[KINDS[i % KINDS.length]], transparent: true, depthTest: false })); s.renderOrder = 10; s.visible = false; scene.add(s); s.userData.kind = KINDS[i % KINDS.length]; return s; });
const hideFx = () => { GH.forEach((g) => (g.visible = false)); DATA.forEach((d) => (d.userData.g = null)); BLK.forEach((b) => (b.visible = false)); DTAG.forEach((s) => (s.visible = false)); PTAG.forEach((s) => (s.visible = false)); POW.forEach((m) => (m.visible = false)); DATA.forEach((s) => (s.visible = false)); };
/** power: dots run along the outer pins (1, 4) out of the mouth into the phone side */
function power(t, k = 1, speed = 9 * mm) { if (k <= 0) return; POW.forEach((m, n) => { const i = n % 2 ? 3 : 0, ph = ((t * speed + (n >> 1) * 1.15 * mm) % (20 * mm)); const z = 16.6 * mm - ph; /* kiosk (mouth) → phone (cable) */
  m.visible = true; m.position.copy(pin(i, z, 0.18 * mm)); m.scale.setScalar(k * (0.8 + 0.4 * Math.sin(n * 3.1 + t * 9)) * clamp((16.6 * mm - z) / (3 * mm))); }); }
/** data: icons ride the inner pins (2, 3) both ways; blocked = they bump into the tape's back edge and pile up */
/** data: stolen files (photos, passwords, keys) ride the inner pins from the phone side (cable) to the kiosk (mouth); malware (bugs) rides
 * the other way, kiosk → phone. blocked: each meets the tape — stolen data piles at its back edge, bugs at its front edge */
const DIR = DATA.slice(0, 12).map((s) => (s.userData.kind === "bug" ? -1 : 1));
const SLOT = DIR.map((d, n) => DIR.slice(0, n).filter((x) => x === d).length);
function data(t, k = 1, blocked = 0, t0 = 0) { DATA.slice(0, 12).forEach((s, n) => { const i = n % 2 ? 2 : 1, sz = 1.05 * mm, d = DIR[n]; s.visible = k > 0; if (!s.visible) return;
  const ph = (t * 6 * mm + n * 2.2 * mm) % (24 * mm); let z = d > 0 ? -6 * mm + ph : 18 * mm - ph, y = 0.9 * mm, x = 0, piled = false;
  if (blocked > 0) { const tt = t - t0 - n * 0.16, run = Math.max(0, tt) * 7 * mm, slot = SLOT[n];
    const stopZ = d > 0 ? TAPE_BACK - sz * 0.55 - (slot % 3) * 0.2 * mm : TAPE_Z + 4.3 * mm + sz * 0.55 + (slot % 2) * 0.2 * mm;
    const zz = d > 0 ? -8 * mm + run : 22 * mm - run; z = d > 0 ? Math.min(zz, stopZ) : Math.max(zz, stopZ);
    if (d > 0 ? zz >= stopZ : zz <= stopZ) { piled = true; const since = Math.abs(zz - stopZ) / (7 * mm); y += (slot % 3) * 1.1 * mm + Math.max(0, 0.6 * mm * Math.sin(Math.min(since * 14, Math.PI)) * Math.exp(-since * 3)); x = Math.sin(t * 30 + n) * 0.08 * mm * Math.exp(-since * 2); s.material.rotation = Math.sin(t * 7 + n) * 0.15; } }
  else s.material.rotation = 0;
  s.position.copy(pin(i, z, y)).add(V(x, 0, 0)); s.scale.setScalar(sz * k); s.userData.g = piled ? null : [1, 2, 3].map((j) => pin(i, z - d * j * 0.8 * mm, y)); s.material.opacity = clamp((z + 6 * mm) / (2 * mm)) * clamp((18 * mm - z) / (3 * mm)); }); }
// which way is which: ↑ PHONE (cable end, top of frame) / ↓ KIOSK (the mouth, bottom of frame)
const dirT = (txt) => canvasTex(512, 128, (g, w, h) => { g.fillStyle = "rgba(10,14,24,0.8)"; g.beginPath(); g.roundRect(6, 12, w - 12, h - 24, 30); g.fill(); g.fillStyle = "#fff"; g.font = "900 58px Arial"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(txt, w / 2, h / 2 + 3); });
const DTAG = ["↑ TO PHONE", "↓ TO KIOSK"].map((txt) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: dirT(txt), transparent: true, depthTest: false })); s.renderOrder = 11; s.visible = false; scene.add(s); return s; });
function dirTags(t, a) { const e = out(prog(t, a, a + 0.4)); if (e <= 0) return; DTAG.forEach((s, j) => { s.visible = true; s.material.opacity = e; s.position.copy(pin(0, j ? 15.5 * mm : -3.2 * mm, 1.0 * mm)).setX(PP.x); s.scale.set(5.2 * mm, 1.3 * mm, 1); }); }
/** after the shots: motion trails behind every moving icon (shows which way it goes) and a menacing pulse on malware */
function fxPass(t) { let gi = 0; DATA.forEach((s, n) => { if (!s.visible) return; const bug = s.userData.kind === "bug", base = s.scale.x;
    if (bug) { s.scale.setScalar(base * 1.45 * (1 + 0.1 * Math.sin(t * 13 + n))); s.material.rotation += Math.sin(t * 23 + n * 2) * 0.12; }
    (s.userData.g || []).forEach((p, j) => { const g = GH[gi++]; if (!g) return; g.visible = true; g.material.map = s.material.map; g.position.copy(p);
      g.material.opacity = s.material.opacity * [0.45, 0.25, 0.12][j]; g.material.color.set(bug ? 0xff5040 : 0xbfe0ff); g.scale.setScalar(base * (bug ? 1.3 : 0.9) * (1 - 0.12 * (j + 1))); }); }); }
const blkT = canvasTex(512, 160, (g, w, h) => { g.fillStyle = "rgba(200,20,20,0.92)"; g.beginPath(); g.roundRect(8, 14, w - 16, h - 28, 34); g.fill(); g.strokeStyle = "#fff"; g.lineWidth = 6; g.stroke(); g.fillStyle = "#fff"; g.font = "900 72px Arial"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("✕ BLOCKED", w / 2, h / 2 + 4); });
const BLK = [0, 1].map(() => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: blkT, transparent: true, depthTest: false })); s.renderOrder = 12; s.visible = false; scene.add(s); return s; });
/** "BLOCKED" stamps on both edges of the tape: your data can't get out, malware can't get in */
function blockedStamps(t, a) { BLK.forEach((s, j) => { const e = out(prog(t, a + j * 0.35, a + j * 0.35 + 0.3)); if (e <= 0) return; s.visible = true; s.material.opacity = e;
  s.position.copy(pin(0, j ? TAPE_Z + 4.3 * mm + 3.6 * mm : TAPE_BACK - 1.0 * mm, 4.2 * mm)).setX(PP.x); const k = lerp(1.6, 1, e); s.scale.set(4.6 * mm * k, 1.44 * mm * k, 1); }); }
const pinGlow = (pw, dt) => contactsMat.forEach((m, i) => { const outer = i === 0 || i === 3; m.emissive.setRGB(outer ? 0.05 * pw : 0.02 * dt, outer ? 0.6 * pw : 0.25 * dt, outer ? 0.25 * pw : 0.9 * dt); });

// ---------- HUD ----------
const BIG = (id, top) => hudEl(id, `<div style="width:${H.W}px;text-align:center"><div id="${id}n" style="font:900 150px/0.9 D;font-stretch:112%;color:#fff;text-shadow:0 8px 30px rgba(0,0,40,.6)"></div><div id="${id}s" style="font:800 40px D;color:#ffe08a;letter-spacing:.1em;margin-top:12px;text-shadow:0 4px 18px rgba(0,0,40,.8)"></div></div>`, { left: "0px", top: `${top}px` });
BIG("big", 190);
const bigShow = (id, t, a, b, n, s, col = "#fff") => { if (win(t, a, b, 0.25, 0.3) <= 0) return; hudShow(id, win(t, a, b, 0.25, 0.3), { transform: `scale(${lerp(1.2, 1, out(prog(t, a, a + 0.35)))})` }); H.$(id + "n").textContent = n; H.$(id + "s").textContent = s; H.$(id + "n").style.color = col; H.$(id + "n").style.fontSize = n.length > 10 ? "92px" : n.length > 6 ? "118px" : "150px"; };
hudEl("fbi", `<div style="display:flex;gap:16px;align-items:center;padding:18px 30px;border-radius:18px;background:rgba(14,18,28,.82);border:2px solid rgba(255,255,255,.25);font:800 36px M;letter-spacing:.08em;color:#fff"><span style="width:18px;height:18px;border-radius:50%;background:#ff3b30;box-shadow:0 0 18px #ff3b30"></span>PUBLIC WARNING · 2023<small style="font:600 26px M;color:#9fb0c4;letter-spacing:.04em">"avoid free charging stations"</small></div>`, { left: "50%", top: "560px", transform: "translateX(-50%)" });
callouts({ tape: ["Kapton tape", "#ffb74d", "covers pins 2 + 3"], chip: ["Hidden chip", "#ff5252", "talks over the data pins"] });

// pin tags: little 3D labels behind the back end of each pin
const tagT = (txt, col) => canvasTex(256, 128, (g, w, h) => { g.fillStyle = "rgba(10,14,24,0.85)"; g.beginPath(); g.roundRect(6, 10, w - 12, h - 20, 26); g.fill(); g.strokeStyle = col; g.lineWidth = 6; g.stroke(); g.fillStyle = col; g.font = "900 62px Arial"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(txt, w / 2, h / 2 + 3); });
const PTAG = [["+5 V", "#3ddc84"], ["D−", "#4aa3ff"], ["D+", "#4aa3ff"], ["GND", "#3ddc84"]].map(([txt, col]) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tagT(txt, col), transparent: true, depthTest: false })); s.renderOrder = 11; s.visible = false; scene.add(s); return s; });
function pinTags(t, a, which = [0, 1, 2, 3], k = 1) { which.forEach((i, n) => { const s = PTAG[i], e = out(prog(t, a + n * 0.22, a + n * 0.22 + 0.35)); if (e <= 0) return; s.visible = true; s.material.opacity = e * k;
  s.position.copy(pin(i, 0.2 * mm, (1.2 + (i % 2) * 0.0) * mm)); s.scale.set(2.3 * mm * lerp(0.6, 1, e), 1.15 * mm * lerp(0.6, 1, e), 1); }); }

// ---------- lighting rigs ----------
function deskLight() { DESK.visible = true; AIR.visible = false; scene.background = new THREE.Color(0x15171c); camRange(0.002, 20);
  H.key.color.set(0xfff0dc); H.key.intensity = 2.1; H.key.castShadow = true; H.key.position.set(-0.3, TOP + 0.7, 0.35); H.key.target.position.set(0, TOP, 0);
  const sc = H.key.shadow.camera; Object.assign(sc, { left: -0.06, right: 0.06, top: 0.06, bottom: -0.06, near: 0.3, far: 2 }); sc.updateProjectionMatrix(); H.key.shadow.mapSize.set(4096, 4096); H.key.shadow.bias = -0.00005; H.key.shadow.normalBias = 0.0001;
  H.rimA.intensity = 2.2; H.rimA.position.set(0.4, TOP + 0.3, -0.5); H.rimB.intensity = 1.0; H.rimB.position.set(-0.5, TOP + 0.2, -0.3);
  H.hemi.intensity = 0.5; H.hemi.color.set(0xdfe8ff); H.hemi.groundColor.set(0x3a3020); H.envK.value = 0.6; H.bloom.strength = 0.22; }
function airLight() { DESK.visible = false; AIR.visible = true; scene.background = new THREE.Color(0x0b0e18); camRange(0.01, 300);
  H.key.color.set(0xffe9cc); H.key.intensity = 2.0; H.key.castShadow = true; H.key.position.set(40 + 1.5, 4.0, 2.0); H.key.target.position.set(40, 0.6, 0);
  const sc = H.key.shadow.camera; Object.assign(sc, { left: -4, right: 4, top: 4, bottom: -4, near: 0.5, far: 12 }); sc.updateProjectionMatrix(); H.key.shadow.mapSize.set(4096, 4096); H.key.shadow.bias = -0.0002; H.key.shadow.normalBias = 0.005;
  H.rimA.intensity = 1.6; H.rimA.position.set(40 - 6, 3, -8); H.rimB.intensity = 1.4; H.rimB.position.set(40 + 6, 2, -8);
  H.hemi.intensity = 0.95; H.hemi.color.set(0xfff2e0); H.hemi.groundColor.set(0x40384a); H.envK.value = 0.45; H.bloom.strength = 0.45; }
const KW = (x, y, z) => KIOSK.localToWorld(V(x, y, z));

// data packets inside the kiosk: chip → port → cable → phone
let kPath = null;
function kioskData(t, k, sz = 0.009) { if (k <= 0) return; if (!kPath) { const pts = [V(0.02, 0.925, 0.074), V(0.01, 1.03, 0.12), PORTS[1].position.clone()]; for (let i = 0; i <= 12; i++) pts.push(kCable.curve.getPoint(i / 12)); kPath = new THREE.CatmullRomCurve3(pts); }
  DATA.slice(12).forEach((s, n) => { const f = (t * 0.22 + n / 12) % 1, u = s.userData.kind === "bug" ? f : 1 - f; /* stolen files phone → chip, malware chip → phone */ s.visible = true; s.position.copy(KIOSK.localToWorld(kPath.getPoint(u))); s.userData.g = [1, 2, 3].map((j) => KIOSK.localToWorld(kPath.getPoint(clamp(u + (s.userData.kind === "bug" ? -1 : 1) * 0.022 * j)))); s.scale.setScalar(sz * k); s.material.opacity = clamp(u * 10) * clamp((1 - u) * 10) * k; s.material.rotation = 0; }); }

// =====================================================================================================================
H.frame("", async (t) => {
  hideFx(); CABLE.visible = true; TAPE.visible = false; TWEEZ.visible = false; SHELL_TOP.visible = true; TABS.forEach((b) => { b.visible = true; b.position.y = 2.3 * mm; }); SHOP.visible = false; pinGlow(0, 0);
  H.trail.uniforms.damp.value = 0.5; H.zoom = 1; PLUG.visible = true;
  const M = pin(0, 0).setX(PP.x).setZ(PP.z + 7 * mm);                  // the plug's contact field centre

  // ---- l1: hook — the 2¢ fix goes in: tweezers slide a strip of amber tape through the mouth onto the middle pins
  if (t < at("l2")) { deskLight(); const k = prog(t, fr("l1", 0.15), fr("l1", 0.62)), aw = prog(t, fr("l1", 0.66), fr("l1", 0.9)); tapeAt(k, aw); if (k > 0 && k < 1) blur(3);
    move(t, 0, at("l2"), [PP.clone().add(V(0.045, 0.03, 0.075)), PP.clone().add(V(0, 0, 0.006)), 34], [PP.clone().add(V(0.012, 0.022, 0.05)), PP.clone().add(V(0, 0, 0.009)), 30], 0.12); dof(PP.clone().add(V(0, 0, 0.01)), 0.00008);
    title(t, 0.3, fr("l1", 0.55), "a 2¢ phone hack", "THE USB<br>TAPE TRICK", 170); }
  // ---- l2: close look into the mouth: the tape lies only on the two centre contacts
  else if (t < at("l3")) { deskLight(); tapeAt(1, 1); TAPE.material.emissive.setRGB(0.25 * win(t, fr("l2", 0.45), end("l2"), 0.3, 0.3) + 0.06, 0.1, 0);
    move(t, at("l2"), at("l3"), [PP.clone().add(V(-0.006, 0.016, 0.036)), PP.clone().add(V(0, 0, 0.01)), 30], [PP.clone().add(V(0.002, 0.013, 0.029)), PP.clone().add(V(0, 0, 0.009)), 28], 0.1); dof(PP.clone().add(V(0, 0, 0.011)), 0.00005);
    bigShow("big", t, at("l2") + 0.2, fr("l2", 0.42), "NOT A REPAIR", "", "#fff"); bigShow("big", t, fr("l2", 0.45), at("l3"), "2 MIDDLE PINS", "TAPE ON TOP", "#ffb74d");
    callout("tape", t, fr("l2", 0.55), at("l3"), V(PP.x, TAPE_Y, PP.z + 11 * mm), 560, 1580); }
  // ---- l3: an airport gate at dusk — walk up to the FREE CHARGING kiosk, plug in
  else if (t < at("l4")) { airLight(); const ins = smooth(prog(t, fr("l3", 0.62), fr("l3", 0.86))); kioskCable(ins); INSIDE.visible = false; kioskSkin.opacity = 1; kioskSkin.depthWrite = true;
    drawPhone(lerp(12, 14, prog(t, fr("l3", 0.86), at("l4"))), ins >= 1 ? "fast" : "fast");
    const w = (x, y, z) => KW(x, y, z);
    move(t, at("l3"), at("l4"), [w(1.6, 1.55, 3.4), w(0, 1.0, 0), 42], [w(0.32, 1.28, 0.78), w(0.01, 1.06, 0.19), 34], 0.3); if (t > fr("l3", 0.55)) dof(w(0, 1.08, 0.18), 0.002);
    bigShow("big", t, fr("l3", 0.3), fr("l3", 0.75), "FREE?", "PUBLIC USB CHARGING", "#3ddc84"); }
  // ---- l4: the battery climbs... x-ray: a hidden chip inside starts talking to the phone
  else if (t < at("l5")) { airLight(); kioskCable(1); const xr = smooth(prog(t, fr("l4", 0.3), fr("l4", 0.5)));
    kioskSkin.opacity = lerp(1, 0.13, xr); kioskSkin.depthWrite = xr < 0.5; INSIDE.visible = xr > 0.02;
    const blink = xr > 0.5 && (t * 3) % 1 < 0.5; LED.visible = blink; ledLight.intensity = blink ? 0.6 : 0;
    drawPhone(lerp(14, 31, prog(t, at("l4"), fr("l4", 0.45))), t > fr("l4", 0.72) ? "data" : "fast"); kioskData(t, smooth(prog(t, fr("l4", 0.6), fr("l4", 0.72))));
    if (t < fr("l4", 0.3)) move(t, at("l4"), fr("l4", 0.3), [KW(0.0, 1.2, 0.42), KW(0.04, 1.0, 0.28), 36], [KW(-0.03, 1.22, 0.4), KW(0.04, 0.998, 0.29), 34], 0.2);
    else move(t, fr("l4", 0.3), at("l5"), [KW(0.42, 1.18, 0.75), KW(0.02, 0.98, 0.12), 40], [KW(0.3, 1.12, 0.6), KW(0.03, 0.98, 0.14), 38], 0.25);
    bigShow("big", t, at("l4") + 0.1, fr("l4", 0.3), "⚡ CHARGING", "", "#3ddc84");
    callout("chip", t, fr("l4", 0.55), at("l5"), KW(0.02, 0.925, 0.078), 300, 520); }
  // ---- l5: JUICE JACKING — the chip close-up, data streaming out of the phone
  else if (t < at("l6")) { airLight(); kioskCable(1); kioskSkin.opacity = 0.13; kioskSkin.depthWrite = false; INSIDE.visible = true; const blink = (t * 4) % 1 < 0.5; LED.visible = blink; ledLight.intensity = blink ? 0.8 : 0;
    drawPhone(lerp(31, 40, prog(t, at("l5"), at("l6"))), "data"); kioskData(t, 1);
    move(t, at("l5"), at("l6"), [KW(0.2, 1.16, 0.62), KW(0.01, 0.97, 0.1), 36], [KW(0.14, 1.1, 0.5), KW(0.015, 0.95, 0.08), 32], 0.2); dof(KW(0.02, 0.925, 0.075), 0.0016);
    title(t, at("l5") + 0.05, fr("l5", 0.32), "the attack", "JUICE<br>JACKING", 170); hudShow("fbi", win(t, fr("l5", 0.36), at("l6"), 0.3, 0.3)); }
  // ---- l6: inside the plug — the shell lifts away: four pins
  else if (t < at("l7")) { deskLight(); const up = smooth(prog(t, at("l6"), fr("l6", 0.35))); SHELL_TOP.visible = up < 0.98; SHELL_TOP.position.y = 2.1 * mm + up * 9 * mm; TABS.forEach((b) => { b.visible = up < 0.98; b.position.y = 2.3 * mm + up * 9 * mm; }); if (up > 0 && up < 1) blur(3);
    move(t, at("l6"), at("l7"), [PP.clone().add(V(0.0, 0.02, 0.045)), M, 30], [PP.clone().add(V(0.0, 0.028, 0.03)), M, 30], 0.1); dof(M, 0.00004);
    pinGlow(0, 0); pinTags(t, fr("l6", 0.45));
    bigShow("big", t, fr("l6", 0.45), at("l7"), "4 PINS", "", "#fff"); }
  // ---- l7: outer pins = power (green dots run along 1 and 4)
  else if (t < at("l8")) { deskLight(); SHELL_TOP.visible = false; TABS.forEach((b) => (b.visible = false)); const k = smooth(prog(t, at("l7") + 0.2, at("l7") + 0.8)); pinGlow(k, 0); power(t, k);
    move(t, at("l7"), at("l8"), [PP.clone().add(V(0.0, 0.028, 0.03)), M, 30], [PP.clone().add(V(-0.006, 0.026, 0.028)), M, 30], 0.1); dof(M, 0.00004);
    pinTags(t, -9, [0, 3]); pinTags(t, -9, [1, 2], 0.35); dirTags(t, at("l7") + 0.3);
    bigShow("big", t, fr("l7", 0.3), at("l8"), "POWER", "+5 V  ·  GROUND", "#3ddc84"); }
  // ---- l8: inner pins = data (photos, passwords... and a bug sneaking in)
  else if (t < at("l9")) { deskLight(); SHELL_TOP.visible = false; TABS.forEach((b) => (b.visible = false)); const k = smooth(prog(t, at("l8") + 0.1, at("l8") + 0.7)); pinGlow(0.4, k); power(t, 0.6); data(t, k);
    move(t, at("l8"), at("l9"), [PP.clone().add(V(-0.006, 0.026, 0.028)), M, 30], [PP.clone().add(V(0.005, 0.024, 0.027)), M, 31], 0.1); dof(M, 0.00004);
    dirTags(t, -9);
    bigShow("big", t, fr("l8", 0.2), at("l9"), "DATA", "YOUR PHOTOS OUT · MALWARE IN", "#4aa3ff"); }
  // ---- l9: tape slides over 2 + 3 — data bumps into it and piles up, power keeps flowing
  else if (t < at("l10")) { deskLight(); SHELL_TOP.visible = false; TABS.forEach((b) => (b.visible = false)); const tk = prog(t, at("l9"), fr("l9", 0.32)); tapeAt(tk, prog(t, fr("l9", 0.34), fr("l9", 0.55))); if (tk > 0 && tk < 1) blur(3);
    const blocked = t > fr("l9", 0.3); pinGlow(1, blocked ? 0.15 : 1); power(t, 1); data(t, 1, blocked ? 1 : 0, fr("l9", 0.3) - 0.6);
    move(t, at("l9"), at("l10"), [PP.clone().add(V(0.004, 0.027, 0.033)), M, 31], [PP.clone().add(V(0.002, 0.034, 0.03)), M.clone().add(V(0, 0, 0.5 * mm)), 33], 0.1); dof(M, 0.00004);
    dirTags(t, -9);
    blockedStamps(t, fr("l9", 0.42)); bigShow("big", t, fr("l9", 0.36), at("l10"), "DATA CUT", "BLOCKED BOTH WAYS · POWER ON", "#ffb74d"); }
  // ---- l10: the catch — many phones fall back to slow charging without the data pins
  else if (t < at("l11")) { airLight(); kioskCable(1); kioskSkin.opacity = 1; kioskSkin.depthWrite = true; INSIDE.visible = false;
    drawPhone(lerp(40, 42, prog(t, at("l10"), at("l11"))), "slow");
    move(t, at("l10"), at("l11"), [KW(0.07, 1.3, 0.42), KW(0.05, 0.996, 0.28), 32], [KW(0.065, 1.27, 0.4), KW(0.05, 0.996, 0.28), 30], 0.15);
    bigShow("big", t, fr("l10", 0.3), at("l11"), "SLOWER", "MOST PHONES DROP TO A SAFE TRICKLE", "#ffb020"); }
  // ---- l11: $15 data blocker vs 2¢ of tape — then the end card
  else { deskLight(); SHOP.visible = true; PLUG.visible = false; CABLE.visible = false; const C = V(0, SURF, -0.03);
    move(t, at("l11"), end("l11") + 1, [C.clone().add(V(0.0, 0.34, 0.14)), C.clone().add(V(0, 0, -0.012)), 38], [C.clone().add(V(0.0, 0.31, 0.12)), C.clone().add(V(0, 0, -0.012)), 38], 0.15); dof(C, 0.0003);
    bigShow("big", t, fr("l11", 0.1), fr("l11", 0.55), "$15", "USB DATA BLOCKER", "#ff6a5a"); bigShow("big", t, fr("l11", 0.6), end("l11") + 0.4, "2¢", "A STRIP OF TAPE", "#3ddc84"); }
  fxPass(t);
});
await H.ready();
