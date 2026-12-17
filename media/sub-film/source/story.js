// HIDE UNDER THE SEA — how a submarine dives, survives the pressure, makes power and air, stays silent, listens and looks.
// One patrol, one unbroken camera. Facts used (all true, general to modern nuclear attack submarines):
//  · main ballast tanks sit outside the pressure hull, open (flood holes) at the bottom; opening the vents on top lets the air out and the sea in;
//    high-pressure air (stored at ~200–300 bar) blows them empty; small internal trim tanks fine-tune the weight (neutral buoyancy)
//  · seawater adds ~1 atmosphere every 10 m: at 300 m the water presses ~1025 kg/m³ × 300 m ≈ 307 t on every square metre
//  · the crew lives in a thick steel pressure hull stiffened by ring frames
//  · a reactor heats water → steam → turbines → reduction gear → shaft → propeller; no air needed; newest US boats carry a life-of-the-ship core
//  · oxygen from electrolysis of distilled seawater (2 H₂ : 1 O₂ by volume), hydrogen discharged overboard, CO₂ removed by scrubbers; food ~90 days
//  · sound in seawater ≈ 1,500 m/s vs 343 m/s in air (4.4×); cavitation = vapour bubbles collapsing on fast blades; large skewed many-bladed props
//    turn slowly; machinery on resilient (rubber) mounts; rubber anechoic tiles on the hull
//  · passive sonar: a bow array of hydrophones (hundreds+) and a towed array; a photonics mast (cameras) replaced the optical periscope on new boats
// Our submarine is a made-up design (100 m), not a copy of a real boat.
window.NOENDCARD = true;
import { THREE, H } from "./kit/hd.js";
import * as W from "./world.js";
import { loadAvatar, HTEXP } from "./kit/humans.js";
const { V, clamp, lerp, out, ease, win, prog, at, end, fr } = H;
const PI = Math.PI, smooth = (x) => x * x * (3 - 2 * x);
const EVENTS = (window.EVENTS = []); const ev = (k, t, v = 1) => EVENTS.push({ k, t: +t.toFixed(3), v });
H.bloom.strength = 0.45; H.grade.uniforms.uVig.value = 0.3; H.grade.uniforms.uSat.value = 1.12; H.grade.uniforms.uCon.value = 1.05;
const DBG = () => window.DBG || [];

// ================= cues =================
const T = (window.TCUES = {});
window.LAT = Object.fromEntries(Object.keys(H.L).map((k) => [k, +at(k).toFixed(2)]));
T.dive = fr("s2", 0.12); T.sunk = end("s2") + 0.3; T.blow = fr("s3", 0.2); T.risen = end("s3");
T.down0 = at("s5") - 0.2; T.down1 = end("s6") - 0.3;
T.cut = fr("s7", 0.05); T.cutOff = fr("s19", 0.55);
T.fast = fr("s17", 0.05); T.slow = at("s18") + 0.05;
T.dark = at("s20"); T.up0 = fr("s21", 0.98); T.up1 = fr("s22", 0.3); T.mast = fr("s22", 0.25); T.mastDn = at("s23") + 0.2;
T.pass = fr("s23", 0.6);

// ================= the submarine's path (world y of its centre, pitch in rad) =================
const KY = [[0, -3.0], [T.dive, -3.0], [T.sunk, -24], [T.blow + 0.4, -24], [T.risen, -15], [end("s4"), -18], [T.down0, -18], [T.down1, -300], [T.up0, -300], [T.up1, -16], [T.mastDn + 0.4, -16], [T.mastDn + 4.5, -62], [99, -62]];
const keyed = (K, t) => { if (t <= K[0][0]) return K[0][1]; for (let i = 1; i < K.length; i++) if (t <= K[i][0]) { const k = smooth(clamp((t - K[i - 1][0]) / (K[i][0] - K[i - 1][0]))); return lerp(K[i - 1][1], K[i][1], k); } return K[K.length - 1][1]; };
const subY = (t) => keyed(KY, t);
const subPitch = (t) => { const d = (subY(t + 0.4) - subY(t - 0.4)) / 0.8; return clamp(d * 0.012, -0.16, 0.16); };
const SPEED = (t) => (t < T.dive ? 2.0 : t > T.dark && t < T.up0 ? 3.0 : 6.0);   // m/s through the water (marine snow flow)
const flowX = (() => { const acc = []; let x = 0; for (let i = 0; i <= 2400; i++) { acc.push(x); x += SPEED(i / 10) / 10; } return (t) => acc[Math.max(0, Math.min(2400, Math.floor(t * 10)))] + SPEED(t) * ((t * 10) % 1) / 10; })();

// ================= camera: one unbroken move, keys in the sub's frame (f = 1 rides with the sub's depth, 0 = fixed in the world) =================
// [t, pos, target, fov, f]
const K = [];
const k = (t, p, g, fov = 40, f = 1) => K.push([t, V(...p), V(...g), fov, f]);
const ko = (t, g, az, el, d, fov = 42, f = 1) => { const A = az * PI / 180, E = el * PI / 180; k(t, [g[0] + Math.sin(A) * Math.cos(E) * d, g[1] + Math.sin(E) * d, g[2] + Math.cos(A) * Math.cos(E) * d], g, fov, f); };
ko(0, [0, -2, 0], 55, 28, 230, 40, 0);
ko(fr("h0", 0.7), [5, 0, 0], 62, 16, 120, 40, 0);
ko(at("s1") - 0.3, [4, -3, 0], 66, 4, 120, 42, 0);
ko(at("s1") + 0.5, [4, -3.5, 0], 64, -5, 125, 43, 0);
ko(fr("s1", 0.5), [4, -4, 0], 62, -9, 135, 44, 0);
ko(T.dive + 0.6, [10, -6, 0], 74, -14, 90, 44, 0);
ko(T.sunk, [0, -22, 0], 60, -8, 95, 44, 0);
ko(T.blow + 0.5, [30, -1, 0], 48, 6, 55, 42, 1);
ko(T.risen, [20, 0, 0], 55, 8, 80, 44, 1);
ko(end("s4"), [-18, -2, 0], 20, 20, 45, 42, 1);
ko(T.down0 + 0.5, [0, 0, 0], 35, -8, 105, 44, 1);
ko(fr("s5", 0.9), [0, 0, 0], 60, 15, 100, 44, 1);
ko(fr("s6", 0.55), [8, 3, 3.6], 10, 25, 22, 42, 1);
ko(T.down1 + 0.4, [8, 0, 0], 15, 10, 30, 42, 1);
ko(fr("s7", 0.6), [8, 0, -1], 8, 12, 24, 46, 1);
ko(end("s7"), [16, 0, -1], 15, 10, 22, 44, 1);
ko(fr("s8", 0.6), [34, -1, -1], 28, 22, 42, 44, 1);
ko(end("s8"), [24, 0, -1], 20, 16, 40, 44, 1);
ko(fr("s9", 0.8), [-4, 0, -1], 10, 12, 22, 42, 1);
ko(fr("s10", 0.6), [-5.5, -0.6, -0.4], 5, 8, 11, 40, 1);
ko(fr("s11", 0.45), [-12, 0.6, -0.6], 15, 15, 13, 42, 1);
ko(end("s11"), [-26, 0, 0], 10, 8, 15, 42, 1);
ko(fr("s12", 0.5), [-40, 0, 0], 40, 15, 26, 42, 1);
ko(end("s12") + 0.2, [0, 0, -1], 30, 25, 70, 46, 1);
k(fr("s13", 0.45), [6.2, 0.4, 5.0], [4.0, -0.35, -1.3], 42, 1);
k(end("s13"), [5.4, 0.3, 4.7], [4.0, -0.3, -1.3], 38, 1);
k(fr("s14", 0.6), [3.0, 1.2, 5.6], [4.2, 0.4, -1.6], 48, 1);
k(fr("s15", 0.35), [11.6, 0.3, 4.8], [12.9, -0.7, -1.2], 44, 1);
k(end("s15"), [13.4, 0.4, 4.9], [12.8, -0.6, -1.2], 44, 1);
ko(fr("s16", 0.5), [0, 0, 0], 30, 25, 170, 48, 1);
ko(end("s16"), [-46, 0, 0], -20, 10, 30, 44, 1);
ko(fr("s17", 0.6), [-49, 0, 0], -35, 8, 13, 42, 1);
ko(end("s18"), [-48, 0, 0], -50, 12, 14, 42, 1);
k(fr("s19", 0.3), [-14.0, 1.4, 6.5], [-17.6, -1.0, -0.6], 46, 1);
ko(end("s19"), [8, 3.6, 2], 35, 45, 10, 42, 1);
ko(fr("s20", 0.6), [10, 0, 0], 50, 20, 90, 46, 1);
ko(fr("s21", 0.45), [42, 0, 0], 60, 15, 40, 44, 1);
k(fr("s21", 0.8), [29.6, 2.7, -0.6], [27.0, 2.35, -1.75], 38, 1);
k(T.up0, [29.4, 2.68, -0.7], [27.0, 2.38, -1.75], 36, 1);
ko(fr("s22", 0.12), [20, 4, 0], 40, 15, 50, 46, 1);
ko(fr("s22", 0.45), [22.8, 14, 0], 30, 5, 25, 46, 1);
k(fr("s22", 0.75), [23.4, 22.4, 1.0], [400, 18.6, -260], 40, 1);
k(end("s22"), [23.4, 22.4, 1.0], [400, 18.6, -260], 40, 1);
k(T.mastDn + 1.6, [40, -40, 50], [0, -18, -4], 52, 0);
k(fr("s23", 0.85), [25, -96, 48], [0, -28, -4], 56, 0);
ko(at("end") + 0.5, [0, 0, 0], 110, -6, 70, 46, 1);
ko(window.DURATION, [-10, 0, 0], 130, -4, 120, 46, 1);
// monotone cubic (Fritsch–Carlson) per component, in time: smooth velocity through every key, never overshoots between keys
function mono(ts, ys, t) {
  const n = ts.length; if (t <= ts[0]) return ys[0]; if (t >= ts[n - 1]) return ys[n - 1];
  let i = 0; while (t > ts[i + 1]) i++;
  const d = (j) => (ys[j + 1] - ys[j]) / Math.max(1e-6, ts[j + 1] - ts[j]);
  const m = (j) => { if (j <= 0) return 0; if (j >= n - 1) return 0; const a = d(j - 1), b = d(j); if (a * b <= 0) return 0; const w1 = 2 * (ts[j + 1] - ts[j]) + (ts[j] - ts[j - 1]), w2 = (ts[j + 1] - ts[j]) + 2 * (ts[j] - ts[j - 1]); return (w1 + w2) / (w1 / a + w2 / b); };
  const h = ts[i + 1] - ts[i], s = (t - ts[i]) / h, s2 = s * s, s3 = s2 * s;
  return (2 * s3 - 3 * s2 + 1) * ys[i] + (s3 - 2 * s2 + s) * h * m(i) + (-2 * s3 + 3 * s2) * ys[i + 1] + (s3 - s2) * h * m(i + 1);
}
K.sort((a, b) => a[0] - b[0]); const KT = K.map((q) => q[0]);
function camAt(t) {
  const sy = subY(t), ch = (f) => mono(KT, K.map(f), t);
  const P = V(ch((q) => q[1].x), ch((q) => q[1].y + sy * q[4]), ch((q) => q[1].z));
  const G = V(ch((q) => q[2].x), ch((q) => q[2].y + sy * q[4]), ch((q) => q[2].z));
  return [P, G, ch((q) => q[3])];
}

// ================= the crew =================
const SUBL = (p) => W.SUB.localToWorld(p.clone());
async function crew(dir, clip, pos, yaw, name) { const P = await loadAvatar(dir, { name }); W.SUB.add(P.root); const c = await P.clip("rocketbox/" + clip); P.root.position.set(...pos); P.root.rotation.y = yaw; P.play([[c, 0, 1]]); P.c = c; return P; }
const CREW = {
  son: await crew("rb-jay", "m_sit_chair_idle_neutral_01", [27.2, 0.96, -2.3 + 0.86], PI, "sonar"),
  o2: await crew("rb-worker", "m_idle_look_around_01", [2.35, -1.52, -0.55], PI - 0.6, "o2"),
  mess: await crew("rb-leo", "m_idle_breathe_01", [11.5, -1.52, -1.55], 0.5, "mess"),
  ctl: await crew("rb-brock", "m_idle_neutral_01", [18.6, 1.18, -1.6], PI * 0.92, "ctl"),
};
await Promise.all(HTEXP);
const HEADSET = new THREE.Group(); W.SUB.add(HEADSET);
{ const HSM = new THREE.MeshStandardMaterial({ color: 0x6a7480, roughness: 0.4, metalness: 0.6 }); const band = new THREE.Mesh(new THREE.TorusGeometry(0.095, 0.012, 8, 24, PI), HSM); band.rotation.y = PI / 2; HEADSET.add(band);
  for (const s of [-1, 1]) { const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.04, 18), HSM); cup.rotation.x = PI / 2; cup.position.set(0, -0.01, s * 0.095); HEADSET.add(cup); } }

// ================= overlays =================
H.callouts({
  mbt: ["Main ballast tanks", "#5fd0ff", "full of air → she floats"],
  vent: ["Vents open", "#5fd0ff", "air out, sea in"],
  hole: ["Flood holes", "#5fd0ff", "open to the sea"],
  hp: ["High-pressure air", "#3dff8c", "stored at ~200× normal"],
  trim: ["Trim tanks", "#9fe8ff", "a few tonnes, fore ↔ aft"],
  patch: ["1 square metre", "#ffd23a", "307 tonnes pressing"],
  ph: ["Pressure hull", "#ffb35a", "thick steel, crew inside"],
  ring: ["Ring frames", "#ffb35a", "every 1.6 m"],
  out: ["Ballast tanks", "#5fd0ff", "outside the pressure hull"],
  rx: ["Reactor", "#4fb6ff", "splitting uranium → heat"],
  sg: ["Steam generator", "#ff7a5a", "heat boils water"],
  tb: ["Turbines", "#cfd6dc", "steam spins them"],
  shaft: ["Shaft → propeller", "#cfd6dc", "no air needed"],
  cell: ["Electrolysis", "#3dff8c", "water → H₂ + O₂"],
  h2: ["Hydrogen", "#9fb4c2", "2 parts · over the side"],
  o2: ["Oxygen", "#3dff8c", "1 part · into the air"],
  scrub: ["CO₂ scrubber", "#cfd6dc", "pulls out carbon dioxide"],
  food: ["Food stores", "#e0b23a", "the real limit"],
  cav: ["Cavitation", "#ff5a3c", "bubbles burst · loud"],
  sev: ["7 curved blades", "#e0b23a", "big · slow · quiet"],
  mount: ["Rubber mounts", "#cfd6dc", "machines don't shake the hull"],
  tile: ["Rubber tiles", "#cfd6dc", "soak up sound"],
  sph: ["Bow sonar sphere", "#3dff8c", "hundreds of hydrophones"],
  tow: ["Towed array", "#3dff8c", "a listening cable"],
  son: ["Sonar operator", "#3dff8c", "just listening"],
  mast: ["Camera mast", "#cfd6dc", "no mirrors, just cameras"],
  ship: ["Warship", "#ff5a3c", "listening hard…"],
});
H.hudEl("depth", `<div style="font:700 26px/1 M;letter-spacing:.2em;color:#8fd8ff">DEPTH</div><div id="dv" style="font:900 96px/1 D;font-stretch:112%;color:#fff;margin-top:6px"></div><div id="pv" style="font:700 30px/1.3 M;color:#ffd23a;margin-top:10px"></div>`,
  { right: "60px", top: "120px", textAlign: "right", padding: "22px 28px", borderRadius: "18px", background: "rgba(6,14,22,0.62)", border: "1.5px solid rgba(143,216,255,0.35)" });
H.hudEl("chap", `<div id="chk" style="font:700 30px/1 M;letter-spacing:.32em;color:#3dff8c"></div><div id="cht" style="font:900 82px/0.95 D;font-stretch:112%;color:#fff;text-transform:uppercase;margin-top:12px;text-shadow:0 8px 30px rgba(0,0,0,.55)"></div>`,
  { left: "64px", top: "120px" });
H.hudEl("big", `<div id="bgk" style="font:700 28px/1 M;letter-spacing:.24em;color:#8fd8ff;text-transform:uppercase"></div><div id="bgv" style="font:900 120px/1 D;font-stretch:112%;color:#fff;margin-top:8px"></div><div id="bgs" style="font:700 30px/1.25 M;color:#cfe3f0;margin-top:8px"></div>`,
  { left: "0", right: "0", top: "380px", textAlign: "center" });
H.hudEl("snd", `<div style="display:flex;flex-direction:column;gap:22px;font:700 30px/1 M;color:#fff">
  <div>AIR<div style="margin-top:10px;height:26px;width:var(--a);background:#cfd6dc;border-radius:13px"></div><div style="font-size:24px;color:#9aa6b2;margin-top:8px">343 m/s</div></div>
  <div>WATER<div style="margin-top:10px;height:26px;width:var(--w);background:#ffd23a;border-radius:13px"></div><div style="font-size:24px;color:#9aa6b2;margin-top:8px">≈ 1,500 m/s · 4.4×</div></div></div>`,
  { left: "70px", top: "420px", width: "940px", padding: "30px", borderRadius: "18px", background: "rgba(6,14,22,0.62)" });
H.hudEl("cam", `<div style="position:absolute;inset:0;border:3px solid rgba(255,255,255,.55);border-radius:22px"></div><div style="position:absolute;left:50%;top:50%;width:90px;height:90px;margin:-45px;border:2px solid rgba(255,255,255,.7);border-radius:50%"></div>
  <div style="position:absolute;left:28px;top:24px;font:700 26px M;letter-spacing:.16em;color:#fff">MAST CAMERA · ×4</div><div id="camb" style="position:absolute;right:28px;top:24px;font:700 26px M;color:#ff5a3c">● REC</div>`, { left: "60px", right: "60px", top: "330px", height: "820px" });
const $ = H.$;
function chapter(t, a, b, n, txt) { const kk = win(t, a, b, 0.3, 0.35); if (kk <= 0) return; $("chk").textContent = n; $("cht").innerHTML = txt; H.hudShow("chap", kk, { transform: `translateY(${(1 - out(clamp((t - a) / 0.4))) * -20}px)` }); }
function big(t, a, b, kick, val, small) { const kk = win(t, a, b, 0.3, 0.3); if (kk <= 0) return; $("bgk").textContent = kick; $("bgv").innerHTML = val; $("bgs").innerHTML = small || ""; H.hudShow("big", kk, { transform: `scale(${lerp(1.1, 1, out(clamp((t - a) / 0.4)))})` }); }
const fmt = (n) => Math.round(n).toLocaleString("en-US");

// ================= per frame =================
const FLOW = new THREE.Vector3();
H.frame("", async (t) => {
  const sy = subY(t), pitch = subPitch(t);
  W.SUB.position.set(0, sy, 0); W.SUB.rotation.set(0, 0, pitch); W.SUB.updateMatrixWorld(true);
  let [cp, cg, fov] = camAt(t);
  const ov = DBG().find((x) => x.startsWith("cam=")); if (ov) { const v = ov.slice(4).split(",").map(Number); cp = SUBL(V(v[0], v[1], v[2])); cg = SUBL(V(v[3], v[4], v[5])); fov = v[6]; }
  H.look(cp, cg, fov);
  // handheld drift (tiny)
  if (!ov) H.cam.position.x += Math.sin(t * 0.7) * 0.05; H.cam.position.y += Math.sin(t * 0.53 + 1) * 0.04;
  const wh = W.waveH(H.cam.position.x, H.cam.position.z, t);
  if (Math.abs(H.cam.position.y - wh) < 0.35) H.cam.position.y = wh + (H.cam.position.y < wh ? -0.35 : 0.35);   // never sit in the surface itself
  H.cam.updateMatrixWorld(true);
  const dark = clamp((t - T.dark) / 1.2) * (1 - clamp((t - T.up0) / 1.5));
  const L = W.seaLight(H.cam.position.y - wh, sy, { key: 0.9 * (1 - dark), hemi: 0.35 * (1 - dark * 0.8), rim: 1.4 * (1 - dark * 0.7), env: 0.15 });
  W.SURF.position.set(Math.round(H.cam.position.x / 10) * 10, 0, Math.round(H.cam.position.z / 10) * 10); W.SURF.material.uniforms.uT.value = t; W.SURF.material.uniforms.uCam.value.copy(H.cam.position);
  W.DOME.position.copy(H.cam.position);
  W.snow(H.cam.position, flowX(t), L.under ? 1 : 0);
  W.BUB.reset();

  // ---- x-ray / cutaway state
  const xr = Math.max(win(t, at("s1") + 0.2, end("s4") + 0.4, 0.8, 0.8), win(t, fr("s6", 0.4), T.up0 + 0.3, 0.6, 0.6), win(t, fr("s20", 0.4), end("s21"), 0.6, 0.6)) * (1 - win(t, fr("s16", 0.0), fr("s17", 0.02), 0.5, 0.5) * 0.85) * (1 - win(t, fr("s19", 0.55), fr("s20", 0.4), 0.4, 0.5));
  const cut = t > T.cut && t < T.cutOff && !(t > at("s16") - 0.3 && t < at("s19") - 0.2) ? 1 : (t > fr("s21", 0.6) && t < T.up0 + 0.1 ? 1 : 0);
  const cutK = cut ? clamp(Math.min((t - T.cut) / 1.2, 1)) : 0;
  W.CUT.constant = cut ? lerp(12, 0, smooth(cutK)) : 1e4;
  W.MAT.hull.opacity = lerp(1, cut ? 0.0 : 0.1, xr); W.MAT.hull.depthWrite = xr < 0.5; W.hull.visible = W.MAT.hull.opacity > 0.01; W.sail.visible = true;
  W.hullGhost.material.uniforms.uK.value = xr * 0.55; W.hullGhost.visible = xr > 0.01; W.sailGhost.material.uniforms.uK.value = xr * 0.7; W.sailGhost.visible = xr > 0.01;
  W.IN.visible = xr > 0.02; W.phGhost.visible = xr > 0.02 && !cut; W.phGhost.material.uniforms.uK.value = xr * (t > at("s7") && t < end("s8") ? 1.2 : 0.5);
  for (const f of W.fins) f.visible = true;
  // ---- tanks: levels through the dive, the blow, the refill
  const lvl = t < T.dive ? 0 : t < T.sunk - 0.4 ? smooth(clamp((t - T.dive) / (T.sunk - 0.4 - T.dive))) : t < T.blow ? 1 : t < T.risen ? 1 - 0.85 * smooth(clamp((t - T.blow) / (T.risen - T.blow))) : 0.15 + 0.85 * smooth(clamp((t - T.risen - 0.3) / 2.5));
  const lvlF = t > T.up0 && t < T.mastDn ? 1 : lvl;
  W.tankLevel(W.MBT_F, lvlF); W.tankLevel(W.MBT_A, lvlF);
  for (const T_ of W.TANKS) { T_.water.visible = T_.water.visible && xr > 0.02; T_.air.visible = T_.air.visible && xr > 0.02; T_.edge.visible = xr > 0.02; T_.edge.material.uniforms.uK.value = 0.55 * (t < end("s4") || (t > at("s8") && t < end("s8")) ? 1.4 : 0.6); }
  // vents: air leaves as the sea comes in (a spray above the surface, then a bubble column)
  if (t > T.dive - 0.1 && t < T.sunk + 1.2) { const kk = win(t, T.dive, T.sunk + 1.2, 0.2, 0.8);
    for (const T_ of W.TANKS) for (const v of T_.vents) { const wv = W.SUB.localToWorld(v.clone()); for (let i = 0; i < 70 * kk; i++) { const ph = (i * 0.137 + t * 1.6) % 1, h = ph * 9; W.BUB.add(V(wv.x + Math.sin(i * 12.9) * 0.3 * (1 + h * 0.15), wv.y + h, wv.z + Math.cos(i * 7.7) * 0.3 * (1 + h * 0.15)), 0.12 + 0.12 * ((i * 0.37) % 1)); } } }
  // the blow: air streams from the flasks into the tanks; water (and some air) leaves through the flood holes
  W.FLASKS.children.forEach((m) => { if (m.material === W.MAT.green) m.material.emissive = new THREE.Color(0x3dff8c).multiplyScalar(0.6 * win(t, T.blow - 0.6, T.risen, 0.3, 0.6)); });
  if (t > T.blow && t < T.risen + 0.6) { const kk = win(t, T.blow, T.risen + 0.6, 0.2, 0.6);
    for (const T_ of W.TANKS) for (const h of T_.holes) { if (Math.sin(h.position.x * 31) > 0.4) continue; const wp = W.SUB.localToWorld(h.position.clone()); for (let i = 0; i < 12 * kk; i++) { const ph = (i * 0.21 + t * 1.3) % 1; W.BUB.add(V(wp.x + Math.sin(i * 3.1) * 0.4, wp.y - 0.4 + ph * 3.5 * (ph > 0.3 ? 1 : 0) - (ph < 0.3 ? ph * 2 : 0), wp.z + (wp.z > 0 ? 1 : -1) * ph * 1.6), 0.14); } } }
  // trim tanks: water moves aft → fore and back while she settles
  const tr = 0.5 + 0.28 * Math.sin(clamp((t - at("s4")) / H.L.s4.dur) * PI * 2) * win(t, at("s4"), end("s4") + 0.6, 0.3, 0.5);
  W.trimLevel(0, tr); W.trimLevel(1, 1 - tr); for (const q of W.TRIM) q.g.visible = xr > 0.02 && (t > at("s4") - 0.4 && t < end("s4") + 0.8 || cut);

  // ---- pressure: arrows squeeze in with depth, a 1 m² patch
  const dep = Math.max(0, -sy - 0);
  const sq = win(t, at("s5"), end("s6") + 0.3, 0.4, 0.5);
  W.ARROWS.visible = sq > 0.01; W.ARROWS.userData.mat.opacity = sq; W.ARROWS.children.forEach((m) => { const r = m.userData.r + 0.3 + 1.2 * (1 - clamp(dep / 300)) + 0.12 * Math.sin(t * 6 + m.position.x); const s = (0.5 + 0.6 * clamp(dep / 300)) * clamp(H.cam.position.distanceTo(SUBL(m.position)) / 40, 0.25, 1); m.position.y = Math.cos(m.userData.a) * r; m.position.z = Math.sin(m.userData.a) * r; m.scale.setScalar(s); });
  W.PATCH.visible = t > fr("s6", 0.2) && t < end("s6") + 0.4; W.PATCH.material.opacity = 0.55 + 0.2 * Math.sin(t * 8);
  H.callout("patch", t, fr("s6", 0.35), end("s6") + 0.3, SUBL(V(8, 3.4, 3.7)), 700, 760);

  // ---- the plant: reactor glow, steam particles, turbines, shaft, propeller
  const plant = win(t, at("s9"), end("s12") + 0.5, 0.5, 0.5);
  W.RX.core.material.color.setRGB(0.12 * (0.6 + 0.4 * plant), 0.55 * (0.6 + 0.4 * plant), 2.4 * (0.6 + 0.4 * plant));
  const shaftA = t * (t > T.fast && t < T.slow ? 0 : 3.2);
  for (const tb of W.ENG.turbines) tb.rotor.rotation.x = t * 40; W.ENG.shaft.rotation.x = shaftA;
  W.PROP.rotation.x = shaftA; W.FASTPROP.rotation.x = t * 22;
  if (t > fr("s11", 0.05) && t < end("s12")) for (const c of W.STEAM_PATH) for (let i = 0; i < 46; i++) { const u = (i / 46 + t * 0.35) % 1; W.BUB.add(W.SUB.localToWorld(c.getPointAt(u)), 0.09); }
  // ---- oxygen: 2 hydrogen bubbles for every oxygen one; hydrogen goes up the pipe and over the side
  if (t > at("s13") - 0.5 && t < end("s15")) { const g = W.O2.g;
    for (let i = 0; i < 80; i++) { const ph = (i * 0.0123 + t * 0.55) % 1, side = i % 3 === 2 ? 1 : -1; const p = V(side * 0.45 + side * -0.06 + Math.sin(i * 7.1) * 0.03, 0.75 + ph * 0.85, 0.45 + Math.sin(i * 3.3) * 0.14); W.BUB.add(g.localToWorld(p), side < 0 ? 0.03 : 0.045); }
    if (t > at("s14") - 0.3) { const c = new THREE.CatmullRomCurve3([V(-0.45, 1.95, 0.45), V(-0.45, 2.6, 0.3), V(-1.2, 3.6, 0.0), V(-2.0, 5.0, -0.6), V(-2.4, 5.5, -0.9)]);
      for (let i = 0; i < 30; i++) W.BUB.add(g.localToWorld(c.getPointAt((i / 30 + t * 0.4) % 1)), 0.05);
      const ex = g.localToWorld(V(-2.4, 5.6, -0.9)); for (let i = 0; i < 60; i++) { const ph = (i * 0.0171 + t * 0.5) % 1; W.BUB.add(V(ex.x - ph * 4 + Math.sin(i * 5) * 0.3, ex.y + ph * 7, ex.z + Math.cos(i * 3) * 0.3), 0.1 + 0.08 * ph); } } }
  // ---- sound
  for (const r of W.RINGS) r.visible = false; let ri = 0;
  const ring = (c, r0, k, col) => { if (ri >= W.RINGS.length || k <= 0.01) return; const m = W.RINGS[ri++]; m.visible = true; m.position.copy(c); m.scale.setScalar(Math.max(0.1, r0)); m.material.uniforms.uK.value = k; m.material.uniforms.uC.value.set(col); };
  if (t > at("s16") && t < fr("s17", 0.1)) for (let i = 0; i < 5; i++) { const u = ((t - at("s16")) * 0.45 + i / 5) % 1; ring(SUBL(V(-46, 0, 0)), 6 + u * 120, (1 - u) * 0.9 * win(t, at("s16"), fr("s17", 0.1), 0.4, 0.4), "#ffd23a"); }
  W.FASTPROP.visible = t > T.fast - 0.1 && t < T.slow; W.PROP.visible = !W.FASTPROP.visible;
  if (W.FASTPROP.visible) { for (let i = 0; i < 700; i++) { const b = i % 3, a = t * 22 + (b / 3) * 2 * PI + 0.25 - (i / 900) * 1.2, rr = 1.55 + Math.sin(i * 1.7) * 0.12, back = ((i * 0.0371) % 1) * 4.5;
      W.BUB.add(SUBL(V(-48.8 - back, Math.cos(a + back * 0.9) * rr, Math.sin(a + back * 0.9) * rr)), 0.02 + 0.035 * ((i * 0.13) % 1) * (1 - back / 6)); }
    for (let i = 0; i < 4; i++) { const u = ((t - T.fast) * 1.6 + i / 4) % 1; ring(SUBL(V(-50, 0, 0)), 2 + u * 14, (1 - u) * 0.8, "#ff5a3c"); }
    if (Math.floor(t * 35) !== Math.floor((t - 1 / 35) * 35)) ev("crackle", t); }
  if (t > at("s19") && t < end("s19")) { const c = SUBL(V(-18.6, -1, 0)); for (let i = 0; i < 3; i++) { const u = ((t - at("s19")) * 0.7 + i / 3) % 1; ring(c, 0.5 + u * 5.3, (1 - u) * 1.2 * (u < 0.75 ? 1 : 0.15), "#ffd23a"); } }
  // ---- listening: a ship far off, its propeller sound reaches the bow sphere and the towed array
  const far = SUBL(V(500, 0, -320)); far.y = -6;
  const hear = win(t, fr("s21", 0.0), T.up0, 0.5, 0.4);
  if (t > at("s21") - 0.3 && t < fr("s21", 0.7)) for (let i = 0; i < 4; i++) { const u = ((t - at("s21")) * 0.18 + i / 4) % 1; ring(far, 40 + u * 640, (1 - u) * 1.3 * win(t, at("s21") - 0.3, fr("s21", 0.7), 0.4, 0.4), "#ffd23a"); }
  W.sphereHear(W.SUB.worldToLocal(far.clone()).sub(W.SPH.g.position), hear, t);
  W.SPH.shell.material.uniforms.uK.value = 0.2 + 0.6 * hear; W.SPH.g.visible = xr > 0.02;
  W.towOut(clamp((t - at("s20")) / 6) * (1 - clamp((t - T.up0) / 1.5)), t);
  W.drawSonar(t, 330, hear);
  // ---- mast up, the warship
  W.mastUp(win(t, T.mast - 0.2, T.mastDn + 0.6, 1.4, 1.0));
  W.SHIP.visible = t > fr("s22", 0.3); { const dir = V(400, 0, -260).normalize(), dist = keyed([[fr("s22", 0.3), 430], [end("s22"), 360], [at("s23") + 0.5, 90], [T.pass, 0], [window.DURATION + 1, -140]], t);
    W.SHIP.position.copy(dir.clone().multiplyScalar(dist)).add(V(0, 0, -4)); W.SHIP.position.y = W.waveH(W.SHIP.position.x, W.SHIP.position.z, t) * 0.25; W.SHIP.rotation.y = Math.atan2(dir.z, -dir.x); }
  for (const p of W.SHIP.userData.props) p.rotation.x = t * 14;
  if (W.SHIP.visible && t > at("s23")) { const sp = W.SHIP.localToWorld(V(-58, -6.8, 0)); for (let i = 0; i < 5; i++) { const u = ((t - at("s23")) * 0.6 + i / 5) % 1; ring(sp, 2 + u * 70, (1 - u) * 0.9, "#ff5a3c"); } for (let i = 0; i < 400; i++) { const ph = (i * 0.0173 + t * 0.4) % 1; const q = W.SHIP.localToWorld(V(-58 - ph * 50, -6.5 + ph * 5, Math.sin(i * 3.7) * (2 + ph * 6))); W.BUB.add(q, 0.12 + ph * 0.2); } }
  W.BUB.done();

  for (const l of W.ROOMLIGHT) l.intensity = cut ? 6 : 0;
  // ---- crew + headset
  for (const P of Object.values(CREW)) { P.root.visible = cut > 0; P.play([[P.c, (t * 1.0) % P.c.dur, 1]]); }
  { const hd = CREW.son.bones["Bip01 Head"]; const hp = W.SUB.worldToLocal(hd.getWorldPosition(V())); HEADSET.position.copy(hp).add(V(0, 0.09, 0)); HEADSET.rotation.set(0, CREW.son.root.rotation.y, 0); HEADSET.visible = cut > 0; }

  if (DBG().includes("son")) { const P = CREW.son; for (const b of ["Bip01 Pelvis", "Bip01 L Foot", "Bip01 R Foot", "Bip01 Head", "Bip01 L Thigh", "Bip01 L Calf"]) console.log("bone", b, JSON.stringify(W.SUB.worldToLocal(P.bones[b].getWorldPosition(V())).toArray().map((v) => +v.toFixed(3)))); console.log("root", JSON.stringify(P.root.position.toArray())); }
  if (DBG().includes("ray")) { const rc = new THREE.Raycaster(); for (const [x, y] of [[0, 0], [0, 0.5], [0, -0.5]]) { rc.setFromCamera(new THREE.Vector2(x, y), H.cam); const hit = rc.intersectObjects(H.scene.children, true).filter((h) => h.object.visible && h.object.type === "Mesh")[0]; console.log("ray", t.toFixed(2), x, y, hit ? `${hit.object.geometry.type} ${hit.distance.toFixed(2)} ${hit.object.parent?.name || ""} ${JSON.stringify(W.SUB.worldToLocal(hit.point.clone()).toArray().map((v) => +v.toFixed(2)))}` : "none", JSON.stringify(W.SUB.worldToLocal(H.cam.position.clone()).toArray().map((v) => +v.toFixed(2)))); } }
  // ================= overlays =================
  H.title(t, fr("h0", 0.15), end("h0") - 0.1, "one submarine · one patrol", "Hide<br>under<br>the sea", 300);
  chapter(t, at("s1") + 0.1, at("s1") + 2.4, "1 · DIVE", "Sink on<br>purpose");
  chapter(t, at("s5"), at("s5") + 2.2, "2 · DEPTH", "Survive<br>the squeeze");
  chapter(t, at("s9"), at("s9") + 2.2, "3 · POWER", "No air,<br>no problem");
  chapter(t, at("s13") - 0.3, at("s13") + 1.9, "4 · AIR", "Breathe<br>for months");
  chapter(t, at("s16"), at("s16") + 2.2, "5 · SILENCE", "Don't be<br>heard");
  chapter(t, at("s20"), at("s20") + 2.2, "6 · SENSES", "Listen,<br>then look");
  // depth gauge (from the dive to the end)
  const dShow = win(t, T.dive, window.DURATION + 1, 0.4, 0.4) * (1 - win(t, fr("s22", 0.6), end("s22") + 0.1, 0.3, 0.3)) * (1 - win(t, at("s13") - 0.2, end("s15") + 0.2, 0.4, 0.4)) * (1 - win(t, at("s9"), at("s9") + 2.3, 0.3, 0.3)) * (1 - win(t, at("s16"), at("s16") + 2.3, 0.3, 0.3)) * (1 - win(t, at("s20"), at("s20") + 2.3, 0.3, 0.3)) * (1 - win(t, at("s5"), at("s5") + 2.3, 0.3, 0.3)) * (1 - win(t, at("s1"), at("s1") + 2.5, 0.3, 0.3));
  if (dShow > 0) { const d = Math.max(0, -(sy + 3)); $("dv").textContent = `${fmt(d)} m`; $("pv").innerHTML = `${(1 + d / 10.08).toFixed(1)} atm<br>${fmt(1.025 * d)} t / m²`; H.hudShow("depth", dShow); }
  // callouts
  const sp = (p) => SUBL(V(...p));
  H.callout("mbt", t, fr("s1", 0.35), end("s1") + 0.2, sp([36, 1.5, 2]), 640, 1500);
  H.callout("vent", t, T.dive - 0.1, fr("s2", 0.6), sp([36, 4.9, 0]), 700, 600);
  H.callout("hole", t, fr("s2", 0.55), end("s2") + 0.3, sp([33, -4.6, 1.6]), 640, 1520);
  H.callout("hp", t, fr("s3", 0.1), end("s3"), sp([35.6, -2.6, 1.3]), 620, 1520);
  H.callout("trim", t, fr("s4", 0.15), end("s4"), sp([-22.6, -2.4, 1.6]), 380, 1500);
  H.callout("ph", t, fr("s7", 0.25), end("s7"), sp([10, 4.1, -0.5]), 640, 560);
  H.callout("ring", t, fr("s7", 0.55), end("s7"), sp([14.2, -3.7, -0.4]), 400, 1520);
  H.callout("out", t, fr("s8", 0.2), end("s8"), sp([36, -1, 0.5]), 640, 1520);
  H.callout("rx", t, fr("s10", 0.1), end("s10") + 0.2, sp([-5.7, -1, -0.2]), 380, 1520);
  H.callout("sg", t, fr("s11", 0.0), fr("s11", 0.45), sp([-2.5, 0.8, -1.6]), 700, 600);
  H.callout("tb", t, fr("s11", 0.4), end("s11"), sp([-15.4, 0.1, 1.3]), 380, 600);
  H.callout("shaft", t, fr("s11", 0.75), fr("s12", 0.5), sp([-33, 0, 0]), 640, 1500);
  H.callout("cell", t, fr("s13", 0.3), end("s13"), sp([4.2, -0.3, -1.15]), 330, 560);
  H.callout("h2", t, fr("s13", 0.55), end("s14"), sp([3.75, -0.0, -1.15]), 330, 1520);
  H.callout("o2", t, fr("s13", 0.62), fr("s14", 0.4), sp([4.65, 0.0, -1.15]), 760, 1520);
  H.callout("scrub", t, fr("s14", 0.55), end("s14"), sp([6.8, -0.2, -1.4]), 760, 560);
  H.callout("food", t, fr("s15", 0.2), end("s15"), sp([13.9, -0.6, -1.8]), 760, 1520);
  H.callout("cav", t, T.fast + 0.4, end("s17"), sp([-49.5, 1.6, 0.2]), 380, 600);
  H.callout("sev", t, T.slow + 0.3, end("s18"), sp([-48.8, 2.4, 0.5]), 380, 600);
  H.callout("mount", t, fr("s19", 0.05), fr("s19", 0.5), sp([-18.6, -1.6, 1.9]), 640, 1520);
  H.callout("tile", t, fr("s19", 0.6), end("s19"), sp([8, 4.6, 1.2]), 640, 560);
  H.callout("sph", t, fr("s21", 0.12), fr("s21", 0.55), sp([45.2, 2.2, 1]), 640, 560);
  H.callout("tow", t, fr("s21", 0.3), fr("s21", 0.6), sp([-150, -2, 0]), 420, 1500);
  H.callout("son", t, fr("s21", 0.75), T.up0, sp([27.2, 2.5, -1.4]), 700, 560);
  H.callout("mast", t, fr("s22", 0.3), fr("s22", 0.62), sp([22.8 + 0.34, 9.4 + W.MAST.position.y - 4.4, 0]), 380, 560);
  H.callout("ship", t, at("s23") + 0.4, fr("s23", 0.7), W.SHIP.localToWorld(V(0, -8, 0)), 360, 1500);
  big(t, fr("s12", 0.35), end("s12") + 0.2, "one load of fuel", "30+ yrs", "the boat's whole life");
  big(t, fr("s15", 0.55), end("s15") + 0.3, "the real limit", "≈ 90 days", "of food on board");
  big(t, fr("s23", 0.72), end("s23") + 0.3, "the warship hears", "nothing", "");
  if (t > fr("s16", 0.3) && t < end("s16")) { const kk = win(t, fr("s16", 0.3), end("s16"), 0.3, 0.3), g = out(clamp((t - fr("s16", 0.35)) / 1.2)); H.hudShow("snd", kk); HUDEL.snd.style.setProperty("--a", `${180 * g}px`); HUDEL.snd.style.setProperty("--w", `${790 * g}px`); }
  if (t > fr("s22", 0.62) && t < end("s22")) H.hudShow("cam", win(t, fr("s22", 0.62), end("s22"), 0.25, 0.25));
  // sounds the score needs
  if (Math.abs(t - T.dive) < 0.5 / H.fps) ev("vent", T.dive);
  if (Math.abs(t - T.blow) < 0.5 / H.fps) ev("blow", T.blow);
});
const HUDEL = { snd: document.getElementById("h_snd") };
// cues for the score (sound design reads these)
window.CUES = { ...T, dur: window.DURATION };
await H.ready();
