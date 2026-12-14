// REAL OR FAKE? — how a vending machine tells a real quarter from a fake. Built up one trick and one fix at a time.
// Facts used (all true): a US quarter is 24.26 mm × 1.75 mm and 5.67 g, copper-nickel faces over a pure copper core. A Canadian quarter
// (since 2000) is 23.88 mm, 4.4 g, multi-ply plated steel. Mechanical coin mechs test size (the slot), weight (a counterweighted balance),
// steel (a magnet holds it), metal (eddy-current braking by the same magnet sets the exit speed; only coins inside the accept window land in
// the accept chute), thickness (spring stops), holes (a spring pin), strings (a one-way toothed gate). The coin return lever swings the rails
// back so everything drops out. Electronic validators read a coin with alternating fields from coils (skin depth: higher frequency = shallower).
// Every coin in the mech moves by mech.js (rolling 2/3 g sin θ, eddy drag ∝ σ·t / mass, ballistic flight); numbers on screen come from it.
window.NOENDCARD = true;
import { THREE, H } from "./kit/hd.js";
import * as W from "./world.js";
import * as MC from "./mech.js";
import { loadAvatar } from "./kit/humans.js";
import { grasp, orientHand } from "./grasp.js";
const { V, clamp, lerp, out, ease, win, prog, at, end, fr } = H;
const PI = Math.PI, smooth = (x) => x * x * (3 - 2 * x), mj = (x) => x * x * x * (10 - 15 * x + 6 * x * x);
const EVENTS = (window.EVENTS = []); const ev = (k, t) => EVENTS.push({ k, t });
H.bloom.enabled = false; H.grade.uniforms.uVig.value = 0.22; H.grade.uniforms.uSat.value = 1.22; H.grade.uniforms.uCon.value = 1.06;

// ================= cues (film seconds) =================
const T = (window.TCUES = {});
window.LAT = Object.fromEntries(Object.keys(H.L).map((k) => [k, +at(k).toFixed(2)]));
T.ins = fr("h0", 0.45); T.inEnd = at("s1") - 0.05;
T.cap = fr("s2", 0.18); T.canOut = fr("s2", 0.5);
T.bigIn = fr("s3", 0.35); T.tokIn = fr("s4", 0.35);
T.press = fr("s20", 0.14); T.sweep = fr("s20", 0.36); T.cup = fr("s20", 0.74);
T.val = fr("s22", 0.4); T.sec = fr("s23", 0.55); T.ca = fr("s24", 0.05); T.worn = at("mo") + 0.2;

// ================= the simulation runs (sim seconds) =================
const RUN = { q: MC.run("quarter", { tEnd: 1.4 }), tok: MC.run("token", { tEnd: 1.2 }), wa: MC.run("washer", { tEnd: 1.2 }), lead: MC.run("lead", { tEnd: 1.2 }),
  thin: MC.run("alloyThin", { tEnd: 1.2 }), holed: MC.run("holed", { tEnd: 1.6, magOpen: (s) => s > 1.0 }) };
const ET = (r, k) => MC.evT(r, k);
const QX = ET(RUN.q, "magOut"), QACC = ET(RUN.q, "accept"), LX = ET(RUN.lead, "magOut");
// the quarter queued behind the jammed token (it rests on rail 1a), and what it does when the rails swing back
const r1aY = (x) => MC.P.r1a[0][1] + (x - MC.P.r1a[0][0]) / (MC.P.r1a[1][0] - MC.P.r1a[0][0]) * (MC.P.r1a[1][1] - MC.P.r1a[0][1]);
const QJ = [0.026, r1aY(0.026) + MC.COINS.quarter.r + 0.0012];
RUN.qj = MC.run("quarter", { tEnd: 1.2, p0: QJ.slice(), v0: [0, 0], magOpen: (s) => s > 0.0 });
window.SIM = Object.fromEntries(Object.entries(RUN).map(([k, r]) => [k, r.ev]));

/** film time → sim time: piecewise [[film t, sim s], …] (linear between keys, flat outside) */
const clock = (keys) => (t) => { if (t <= keys[0][0]) return keys[0][1]; for (let i = 1; i < keys.length; i++) if (t <= keys[i][0]) { const [a, sa] = keys[i - 1], [b, sb] = keys[i]; return sa + (sb - sa) * (t - a) / Math.max(1e-6, b - a); } return keys[keys.length - 1][1]; };
const C = {
  q: clock([[fr("s5", 0.3), 0.0], [fr("s5", 0.92), 0.62], [at("s10"), 0.62], [fr("s10", 0.55), QX - 0.03], [fr("s10", 0.95), QX], [at("s11"), QX], [end("s11") - 0.4, QACC + 0.12]]),
  q16: clock([[at("s16"), 0.02], [fr("s16", 0.42), 0.37]]),
  tok: clock([[at("s6"), 0.3], [end("s6") - 0.2, 1.06]]),
  wa: clock([[at("s7") + 0.1, 0.0], [end("s7"), 0.62], [at("s8"), 0.62], [fr("s8", 0.75), 1.0]]),
  lead: clock([[fr("s9", 0.15), 0.0], [end("s9") - 0.1, 0.64], [at("s12"), 0.64], [fr("s12", 0.8), 1.04]]),
  thin: clock([[fr("s13", 0.45), 0.3], [end("s13"), 1.06]]),
  holed: clock([[fr("s16", 0.48), 0.0], [end("s16") - 0.2, 0.36], [T.sweep, 1.0], [T.sweep + 1.1, 1.36]]),
  qj: clock([[T.sweep, 0.0], [T.sweep + 1.1, 0.6]]),
};
/** slow-motion factor shown on screen (sim seconds per film second) */
const slowOf = (ck, t) => { const d = 0.02; return Math.max(1e-4, (ck(t + d) - ck(t - d)) / (2 * d)); };
/** the sounds: every sim event of every coin, mapped back to film time (one source of truth for the score) */
const SND = (window.SND = []);
{ const inv = (ck, s, t0, t1) => { for (let t = t0; t <= t1; t += 1 / 240) if (ck(t) >= s) return t; return null; };
  for (const [nm, r, ck, t0, t1] of [["q", RUN.q, C.q, fr("s5", 0.3), end("s11")], ["q", RUN.q, C.q16, at("s16"), fr("s16", 0.45)], ["tok", RUN.tok, C.tok, at("s6"), end("s6")], ["wa", RUN.wa, C.wa, at("s7"), end("s8")],
    ["lead", RUN.lead, C.lead, at("s9"), end("s12")], ["cu", RUN.thin, C.thin, at("s13"), end("s13")], ["cu", RUN.holed, C.holed, at("s16"), T.sweep + 1.2], ["q", RUN.qj, C.qj, T.sweep, T.sweep + 1.2]])
    for (const e of r.ev) { const ft = inv(ck, e.t, t0, t1); if (ft !== null) SND.push({ k: e.k, coin: nm, t: +ft.toFixed(3), v: +(e.vn || 0).toFixed(3), slow: +slowOf(ck, ft).toFixed(4) }); } }

// ================= the person: one office worker at the machine =================
const P = await loadAvatar("rb-businessmale02", { name: "you" }); W.scene.add(P.root);
P.cl = {}; for (const [k, f] of Object.entries({ idle: "m_idle_neutral_01", crouchIn: "m_crouch_in", crouch: "m_crouch_idle", crouchOut: "m_crouch_out" })) P.cl[k] = await P.clip("rocketbox/" + f);
P.root.position.set(0, 0, 0); P.root.rotation.set(0, 0, 0); P.root.updateMatrixWorld(true); P.play([[P.cl.idle, 0, 1]]);
const FSPL = [0.45, 0.33, 0.27];
function curlF(s, k, c) { for (let j = 0; j < 3; j++) { const n = `Bip01 ${s} Finger${k}${j ? j : ""}`, b = P.bones[n]; if (!b) continue; b.quaternion.copy(P.restQ[n]); b.rotateZ(c * FSPL[j]); } P.bones[`Bip01 ${s} Hand`].updateMatrixWorld(true); }
const tipP = (s, k) => { const a = P.wpos(`Bip01 ${s} Finger${k}1`), b = P.wpos(`Bip01 ${s} Finger${k}2`); return b.clone().addScaledVector(b.clone().sub(a).normalize(), 0.011); };
const PINCH = {}; let PINCH_K = window.PK ?? 1.0, PINCH_D = window.PD ?? 0.003;
/** a coin gripped by its rim between thumb and index pads, its faces along `show`; fingers along `fdir`. Returns the coin centre. */
function pinchPose(s, show, fdir, open = 0, r = 0.0121) {
  for (const k of [2, 3, 4]) curlF(s, k, (1.75 + 0.12 * (k - 2)) * (1 - open) + 0.4 * open);   // middle, ring, little finger curled into the palm, out of the way
  if (!PINCH[s]) { let best = null; for (let i = 0; i <= 12; i++) for (let j = 0; j <= 12; j++) { const c0 = -0.4 + 1.8 * i / 12, c1 = 0.2 + 2.0 * j / 12; curlF(s, 0, c0); curlF(s, 1, c1);
      const e = Math.abs(tipP(s, 0).distanceTo(tipP(s, 1)) - 0.0175) + 0.004 * c1 + 0.002 * Math.abs(c0 - 0.5); if (!best || e < best[0]) best = [e, c0, c1]; } PINCH[s] = best; }
  const [, c0, c1] = PINCH[s]; curlF(s, 0, c0 * (1 - open * 0.7)); curlF(s, 1, c1 * (1 - open * 0.6));
  const fd = fdir.clone().normalize(), b0 = Math.abs(fd.y) < 0.9 ? V(0, 1, 0) : V(1, 0, 0), e1 = b0.clone().addScaledVector(fd, -b0.dot(fd)).normalize(), e2 = fd.clone().cross(e1);
  let best = null; for (let i = 0; i < 24; i++) { const a = (i / 24) * PI * 2, pd = e1.clone().multiplyScalar(Math.cos(a)).addScaledVector(e2, Math.sin(a)); orientHand(P, s, fd, pd); const ax = tipP(s, 1).sub(tipP(s, 0)).normalize(); const sc = Math.abs(ax.dot(show)) - 0.3 * Math.max(0, ax.y); if (!best || sc > best[0]) best = [sc, pd]; }
  orientHand(P, s, fd, best[1]);
  const a = tipP(s, 0), b = tipP(s, 1), m = a.clone().lerp(b, 0.5);
  // the pads hold the coin's back rim: the coin sticks out ahead of the fingertips (its centre ~ one radius past the pad centres)
  return m.addScaledVector(fd, r * PINCH_K + PINCH_D);
}
/** place the pinched coin's centre at `goal`: solve the arm (a few passes of IK, measuring where the coin ends up) */
function pinchAt(s, goal, show, fdir, pole, open = 0, r = 0.0121) { let wr = goal.clone().addScaledVector(fdir.clone().normalize(), -0.09); let c = null;
  for (let i = 0; i < 4; i++) { P.ik(s, "arm", wr, pole); c = pinchPose(s, show, fdir, open, r); wr.add(goal.clone().sub(c)); } return c; }
/** a fingertip press: index straight, the rest folded; the index tip on `goal`, pressing along `dir` */
function pressAt(s, goal, dir, pole, w = 1) { const hb = P.bones[`Bip01 ${s} Hand`]; const q0 = hb.getWorldQuaternion(new THREE.Quaternion()), p0 = hb.getWorldPosition(V());
  let wr = goal.clone().addScaledVector(dir, -0.17); for (let i = 0; i < 4; i++) { P.ik(s, "arm", p0.clone().lerp(wr, w), pole); orientHand(P, s, dir, V(0, -1, 0)); for (const k of [2, 3, 4]) curlF(s, k, 2.4 * w); curlF(s, 0, 1.0 * w); curlF(s, 1, 0.08);
    const tip = tipP(s, 1); wr.add(goal.clone().sub(tip).multiplyScalar(w > 0.99 ? 1 : 0)); } }
const ME = V(0.22, 0, 0.43);   // where the person stands: in front of the control column, facing the machine
function stand(t) { P.root.visible = true; P.root.position.copy(ME); P.root.rotation.set(0, PI, 0); P.root.updateMatrixWorld(true); P.play([[P.cl.idle, t * 0.9, 1]]); P.ground(() => 0, { plant: true, tilt: 0 }); }

// ================= props in the story =================
const qIn = W.coin("quarter"), tokIn = W.coin("token"), bigIn = W.coin("big"); W.scene.add(qIn, tokIn, bigIn);   // in the hand, at the slot (world)
const mc = {}; for (const k of ["q", "q16", "tok", "wa", "lead", "thin", "thick", "holed", "qj", "str"]) { mc[k] = W.coin({ q: "quarter", q16: "quarter", tok: "token", wa: "washer", lead: "lead", thin: "alloyThin", thick: "alloyThick", holed: "holed", qj: "quarter", str: "quarter" }[k]); W.MECH.add(mc[k]); }
const cupC = { tok: W.coin("token"), wa: W.coin("washer"), holed: W.coin("holed"), q: W.coin("quarter"), worn: W.coin("worn") }; for (const c of Object.values(cupC)) W.scene.add(c);
const can = new THREE.Mesh(W.M1.canGeo, W.M1.canMats[0]); can.castShadow = true; W.scene.add(can); can.visible = false;
// string: a thin cord from the coin up through the slot
const strM = new THREE.MeshStandardMaterial({ color: 0xe8dcc0, roughness: 0.9 }); let strMesh = null;
function setString(pts) { if (strMesh) { W.MECH.remove(strMesh); strMesh.geometry.dispose(); } strMesh = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 0.00045, 5), strM); W.MECH.add(strMesh); }
// glowing aids
const trailQ = new THREE.Line(new THREE.BufferGeometry(), new THREE.LineDashedMaterial({ color: 0x7dff9a, dashSize: 0.002, gapSize: 0.0015, transparent: true, opacity: 0.9, depthTest: false })); W.MECH.add(trailQ);
const trailC = new THREE.Line(new THREE.BufferGeometry(), new THREE.LineDashedMaterial({ color: 0xff6a4d, dashSize: 0.002, gapSize: 0.0015, transparent: true, opacity: 0.95, depthTest: false })); W.MECH.add(trailC);
function trail(line, r, s0, s1) { const pts = []; for (const o of r.out) if (o.t >= s0 && o.t <= s1) pts.push(V(o.x, o.y, 0.009)); if (pts.length < 2) { line.visible = false; return; } line.geometry.setFromPoints(pts); line.computeLineDistances(); line.visible = true; }
const eddyA = W.eddyLoop(0.0062, 1, 0xffa640), eddyB = W.eddyLoop(0.0062, -1, 0xffa640); W.MECH.add(eddyA, eddyB);
const dragA = W.arrow(0.03, 0.0009, W.glowLine(0xff4d4d)); W.MECH.add(dragA);
const fieldL = new THREE.Group(); W.MECH.add(fieldL); for (let i = 0; i < 7; i++) for (let j = 0; j < 3; j++) { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.00025, 0.00025, 0.0118, 6), W.glowLine(0x5fb8ff, 0.7)); m.rotation.x = PI / 2; m.position.set(i, j, 0); fieldL.add(m); }
// the validator's alternating field: loops round each coil
const vField = new THREE.Group(); W.VAL.add(vField);
for (const s of [1, -1]) for (let i = 0; i < 6; i++) { const a = i / 6 * PI; const ell = new THREE.Mesh(new THREE.TorusGeometry(1, 0.03, 6, 64), W.glowLine(0x47e0ff, 0.55)); ell.userData = { s, a }; vField.add(ell); }
// a quarter cut in half (the validator scene): faces, core, and the cut showing the layers
const SEC = new THREE.Group(); W.VAL.add(SEC); SEC.visible = false;
{ const r = 0.01213, L = [[0.00029, 0xd6d7d4], [0.00117, 0xc8714a], [0.00029, 0xd6d7d4]]; let z = -0.000875;
  for (const [h, col] of L) { const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 64, 1, false, 0, PI), new THREE.MeshStandardMaterial({ color: col, metalness: 1, roughness: 0.3 })); m.rotation.x = PI / 2; m.position.z = z + h / 2; SEC.add(m);
    const cut = new THREE.Mesh(new THREE.PlaneGeometry(h, 2 * r), new THREE.MeshStandardMaterial({ color: col, metalness: 0.6, roughness: 0.55, side: THREE.DoubleSide })); cut.rotation.y = PI / 2; cut.position.set(0, 0, z + h / 2); SEC.add(cut); z += h; }
  SEC.userData.glow = []; for (const s of [1, -1]) { const g = new THREE.Mesh(new THREE.PlaneGeometry(1, 2 * r), W.glowLine(0x47e0ff, 0.6)); g.material.side = THREE.DoubleSide; g.rotation.y = PI / 2; g.position.x = -0.0002; SEC.add(g); SEC.userData.glow.push([g, s]); } }

// ================= overlays =================
// labels like a diagram: big bold yellow words with a dark outline, no card (reads at phone size)
document.head.insertAdjacentHTML("beforeend", `<style>.cl { background: none !important; border: none !important; backdrop-filter: none !important; padding: 0 !important; font: 900 50px/1 "D" !important; letter-spacing: 0 !important; text-transform: none !important; color: #ffd23f !important;
  -webkit-text-stroke: 9px #15171b; paint-order: stroke fill; text-shadow: 0 5px 14px rgba(0,0,0,.35); } .cl i { display: none !important; }
  .cl small { font: 800 30px/1.15 "D" !important; color: #fff !important; letter-spacing: 0 !important; -webkit-text-stroke: 7px #15171b; paint-order: stroke fill; margin-top: 8px !important; }</style>`);
H.callouts({ slot: ["Slot 27 × 2.6 mm", "#3dff8c", "fits one quarter: 24.26 × 1.75 mm"], box: ["Coin hole", "#ffd27a", "anything fits"], bal: ["Balance arm", "#ffd27a", "tips for 3 g or more"],
  mag: ["Magnet", "#ff5a4d", "steel sticks"], knife: ["Knife edge", "#ffd27a"], far: ["Far edge", "#ff8a2a", "too fast = reject"], acc: ["Accept chute", "#3dff8c", "to the cash box"], rej: ["Reject chute", "#ff8a2a", "to the coin return"],
  stops: ["Thickness stops", "#a78bfa", "gap 2.1 mm"], pin: ["Spring pin", "#22d3ee", "presses on every coin"], pawl: ["One-way gate", "#ffd27a", "teeth snag a string"],
  lever: ["Return lever", "#ffd27a", "sweeps the track"], field: ["Magnetic field", "#5fb8ff"], eddy: ["Eddy currents", "#ffa640", "swirl in the metal"], drag: ["Drag", "#ff5a4d", "pushes back"], coils: ["Two coils", "#47e0ff", "a field on both faces"],
  pcb: ["Circuit board", "#3dff8c", "reads the coils"], cap: ["Copper-nickel skin", "#d6d7d4", "0.29 mm"], core: ["Copper core", "#e0915a", "1.17 mm"], ret: ["Coin return", "#ffd27a"], cup: ["Coin return cup", "#ffd27a"], worn: ["Worn lever", "#ff5a4d", "spring broken: nothing moves"] });
const pill = "font:700 30px/1 M;letter-spacing:.14em;text-transform:uppercase;padding:16px 26px;border-radius:40px;background:rgba(10,12,16,.82);border:1.5px solid rgba(255,255,255,.2);color:#fff;white-space:nowrap";
H.hudEl("tag", `<div id="tagt" style="${pill}"></div>`, { left: "50%", top: "160px", transform: "translateX(-50%)" });
H.hudEl("slow", `<div style="${pill};font-size:26px;color:#ffd27a">◉ Slow motion <span id="slowx"></span></div>`, { right: "40px", top: "250px" });
H.hudEl("watch", `<div style="${pill};font-size:26px">t = <span id="watcht"></span> s</div>`, { left: "40px", top: "250px" });
H.hudEl("weigh", `<div style="font:800 34px/1.2 M;color:#fff;text-align:center;padding:22px 32px;border-radius:24px;background:rgba(10,12,16,.82);border:1.5px solid rgba(255,255,255,.2)"><div id="wname" style="font-size:24px;letter-spacing:.12em;color:#9aa6b2;text-transform:uppercase"></div><div><span id="wg" style="font:900 96px/1 D"></span> g</div><div id="wv" style="font-size:28px;letter-spacing:.1em"></div></div>`, { left: "50%", top: "1380px", transform: "translateX(-50%)" });
H.hudEl("graph", `<svg id="gsvg" width="860" height="330" viewBox="0 0 860 330" style="background:rgba(10,12,16,.82);border-radius:26px;border:1.5px solid rgba(255,255,255,.2)"></svg>`, { left: "110px", top: "1370px" });
H.hudEl("bars", `<div id="barsd" style="width:860px;padding:28px 34px;border-radius:26px;background:rgba(10,12,16,.86);border:1.5px solid rgba(255,255,255,.2);font:700 28px/1 M;color:#fff"></div>`, { left: "110px", top: "1360px" });
H.hudEl("sig", `<svg id="ssvg" width="860" height="430" viewBox="0 0 860 430" style="background:rgba(10,12,16,.86);border-radius:26px;border:1.5px solid rgba(255,255,255,.2)"></svg>`, { left: "110px", top: "1300px" });
H.hudEl("read", `<div id="readd" style="width:860px;padding:26px 34px;border-radius:26px;background:rgba(10,12,16,.86);border:1.5px solid rgba(255,255,255,.2);font:700 32px/1.6 M;color:#fff"></div>`, { left: "110px", top: "1380px" });
H.hudEl("skin", `<div id="skind" style="width:860px;padding:26px 34px;border-radius:26px;background:rgba(10,12,16,.86);border:1.5px solid rgba(255,255,255,.2);font:700 30px/1.5 M;color:#fff"></div>`, { left: "110px", top: "1390px" });
H.hudEl("mark", `<div id="markd" style="font:900 220px/1 D;text-shadow:0 10px 40px rgba(0,0,0,.6)"></div>`, { left: "50%", top: "520px", transform: "translateX(-50%)" });
H.hudEl("sum", `<div id="sumd" style="display:flex;gap:16px"></div>`, { left: "50%", top: "1380px", transform: "translateX(-50%)" });
H.hudEl("cred", `<div style="font:500 22px/1.4 M;color:rgba(255,255,255,.62);text-align:center;text-shadow:0 2px 8px rgba(0,0,0,.8)">Person: Microsoft Rocketbox (MIT) · Textures, light, props: Poly Haven (CC0)<br>Coin designs, drinks and machines: made up for this film</div>`, { left: "50%", top: "1800px", transform: "translateX(-50%)" });
const $ = (id) => document.getElementById(id);
const tag = (t, a, b, s) => { const k = win(t, a, b, 0.3, 0.3); if (k <= 0) return; $("tagt").innerHTML = s; H.hudShow("tag", k); };
const showSlow = (t, a, b, ck, simT) => { const k = win(t, a, b, 0.25, 0.25); if (k <= 0) return; const s = slowOf(ck, t); if (s < 0.98 && s > 0.003) { $("slowx").textContent = "×" + Math.round(1 / s); H.hudShow("slow", k); } else if (s <= 0.003) { $("slowx").textContent = "· paused"; H.hudShow("slow", k); } $("watcht").textContent = simT.toFixed(3); H.hudShow("watch", k); };
function graph(t, k, r, s, label) { if (k <= 0) return; const o = r.out, sMax = 1.0, vMax = 0.8, X = (x) => 90 + x / sMax * 730, Y = (v) => 270 - v / vMax * 220;
  let d = ""; for (const p of o) { if (p.t > s) break; if (p.t > sMax) break; d += (d ? "L" : "M") + X(p.t).toFixed(1) + "," + Y(p.v).toFixed(1); }
  const mi = ET(r, "magIn") || 0, mo = ET(r, "magOut") || mi; const cur = MC.at(r, Math.min(s, sMax));
  $("gsvg").innerHTML = `<rect x="${X(mi)}" y="40" width="${Math.max(0, X(mo) - X(mi))}" height="230" fill="#5fb8ff" opacity=".16"/><text x="${X(mi) + 8}" y="66" fill="#5fb8ff" font-family="M" font-weight="700" font-size="22">MAGNET</text>
   <line x1="90" y1="270" x2="830" y2="270" stroke="#9aa6b2" stroke-width="2"/><line x1="90" y1="40" x2="90" y2="270" stroke="#9aa6b2" stroke-width="2"/>
   <text x="100" y="312" fill="#9aa6b2" font-family="M" font-size="22">time (s) →</text><text x="20" y="34" fill="#9aa6b2" font-family="M" font-size="22">speed (m/s)</text>
   <path d="${d}" fill="none" stroke="#7dff9a" stroke-width="5" stroke-linejoin="round"/><circle cx="${X(Math.min(s, sMax))}" cy="${Y(cur.v)}" r="9" fill="#fff"/>
   <text x="${Math.min(700, X(Math.min(s, sMax)) + 16)}" y="${Y(cur.v) - 14}" fill="#fff" font-family="M" font-weight="800" font-size="30">${cur.v.toFixed(2)} m/s</text><text x="560" y="312" fill="#7dff9a" font-family="M" font-weight="700" font-size="22">${label}</text>`;
  H.hudShow("graph", k); }
function weigh(t, a, b, name, val, unit, ok, txt) { if (t < a || t > b) return; $("wname").textContent = name; $("wg").textContent = val; $("wg").nextSibling.textContent = " " + unit; $("wv").innerHTML = `<span style="color:${ok ? "#3dff8c" : "#ff5a4d"}">${txt} ${ok ? "✓" : "✕"}</span>`; H.hudShow("weigh", win(t, a, b, 0.3, 0.3)); }
function mark(t, a, b, ok) { if (t < a || t > b) return; $("markd").innerHTML = `<span style="color:${ok ? "#3dff8c" : "#ff5a4d"}">${ok ? "✓" : "✕"}</span>`; H.hudShow("mark", win(t, a, b, 0.15, 0.2), { top: "420px" }); }
function bars(t, a, b, rows) { if (t < a || t > b) return;
  const bar = (n, v, c, txt) => `<div style="display:flex;align-items:center;gap:18px;margin:12px 0"><div style="width:250px">${n}</div><div style="flex:1;height:30px;background:#20252c;border-radius:8px;overflow:hidden"><div style="width:${v}%;height:100%;background:${c}"></div></div><div style="width:220px;text-align:right">${txt}</div></div>`;
  $("barsd").innerHTML = `<div style="font-size:24px;color:#9aa6b2;letter-spacing:.1em;margin-bottom:12px">MAGNET BRAKING PER GRAM</div>` + rows.map((r) => bar(...r)).join(""); H.hudShow("bars", win(t, a, b, 0.3, 0.25)); }
const kOf = (k) => MC.Q.kmag * MC.COINS[k].st / MC.COINS[k].m;

// ================= camera =================
const SHOTS = []; const shot = (a, f) => SHOTS.push({ a, f });
const fix = (p0, t0, f0, p1 = p0, t1 = t0, f1 = f0, dof = 0) => (k) => ({ p: p0.clone().lerp(p1, k), tg: t0.clone().lerp(t1, k), fov: lerp(f0, f1, k), dof });
/** a mech view: A/B = [X, Y, d, dx, dy, fov] — the camera d metres out on the +x side of the mech plane, offset (dx, dy), aimed at (X, Y) */
const mv = (A, B = A, dof = true) => (k) => { const L = (i) => lerp(A[i], B[i], k); const p = W.mechW(L(0) + L(3), L(1) + L(4), L(2)), tg = W.mechW(L(0), L(1), 0); return { p, tg, fov: L(5), dof: dof ? p.distanceTo(tg) : 0 }; };
const mvF = (fn) => (k) => { const [X, Y, d, dx, dy, fov] = fn(k); const p = W.mechW(X + dx, Y + dy, d), tg = W.mechW(X, Y, 0); return { p, tg, fov, dof: p.distanceTo(tg) }; };
const coinXY = (r, s) => { const o = MC.at(r, s); return [o.x, o.y]; };
const S2 = (x, y, z) => W.VAL.localToWorld(V(x, y, z));
const vv = (A, B = A) => (k) => { const L = (i) => lerp(A[i], B[i], k); const p = S2(L(0) + L(3), L(1) + L(4), L(2)), tg = S2(L(0), L(1), 0); return { p, tg, fov: L(5), dof: p.distanceTo(tg) }; };
const P_ = MC.P, MX = (P_.mag.x0 + P_.mag.x1) / 2;
const CUPP = () => W.CUP.clone().add(V(0, -0.018, -0.012));
const BOXC = () => W.BOXM.localToWorld(V(0, 0.1, 0));
const BOXF = (d, up) => W.BOXM.localToWorld(V(-0.05, up, d));
const r1bY = W.MP.pinG.userData.r1bY, PINP = [MC.P.pin[0], r1bY(MC.P.pin[0]) + 0.0121];
// --- h0: the break room, a push in to the hand putting a quarter in the slot
shot(0, fix(V(2.1, 1.6, 3.1), V(0.62, 1.3, -0.4), 44, V(0.78, 1.22, 0.34), V(0.3, 1.15, 0.05), 30));
shot(fr("h0", 0.4), (k) => { const a = V(0.78, 1.22, 0.34), b = V(0.46, 1.17, 0.11); const p = a.lerp(b, k); const tg = V(0.3, 1.15, 0.02); return { p, tg, fov: lerp(30, 27, k), dof: p.distanceTo(tg) }; });
// --- s1/s2: the simplest machine: a box of soda with a hole (on the table across the room)
shot(at("s1") - 0.05, (k) => { const p = BOXF(lerp(0.75, 0.55, k), lerp(0.42, 0.34, k)), tg = BOXC(); return { p, tg, fov: 36, dof: p.distanceTo(tg) }; });
// --- s3/s4: the slot: a bigger coin won't go in; a plastic disc the same size does
shot(at("s3") - 0.05, fix(V(0.42, 1.21, 0.26), V(0.3, 1.15, 0.03), 27, V(0.4, 1.2, 0.23), V(0.3, 1.15, 0.02), 25, 0.26));   // front-right: the pinch (thumb + index) and the slot in one view
// --- s5: around the corner of the machine: the side turns see-through, the mech appears; the quarter on the balance
shot(at("s5") - 0.1, (k) => { const a = lerp(0, PI / 2, smooth(k)), r = lerp(0.25, 0.5, smooth(k)); const c = V(0.3, lerp(1.15, 1.09, k), lerp(0.0, -0.08, k)); const p = c.clone().add(V(Math.sin(a) * r, lerp(0.03, 0.02, k), Math.cos(a) * r)); return { p, tg: c, fov: lerp(28, 30, k), dof: p.distanceTo(c) }; });
shot(fr("s5", 0.3), mvF((k) => { const [x, y] = coinXY(RUN.q, C.q(lerp(fr("s5", 0.3), fr("s5", 0.95), k))); return [lerp(0.05, Math.max(0.08, x), 0.7), lerp(-0.04, y, 0.6), 0.22, 0.0, 0.015, 30]; }));
// --- s6: the plastic disc doesn't tip it; s7/s8: the washer tips it; the magnet holds it
shot(at("s6"), mvF((k) => { const [x, y] = coinXY(RUN.tok, C.tok(lerp(at("s6"), end("s6"), k))); return [lerp(0.11, x, 0.55), lerp(-0.07, y, 0.6), 0.28, 0.0, 0.02, 32]; }));
shot(at("s7"), mv([0.09, -0.06, 0.24, 0.0, 0.015, 30], [0.12, -0.075, 0.22, 0.0, 0.01, 30]));
shot(at("s8"), mv([0.16, -0.085, 0.24, 0.0, 0.02, 30], [0.19, -0.098, 0.19, 0.0, 0.01, 26]));
// --- s9: the whole mech, the lead slug rolls in; s10: close on the magnet, eddy currents; s11: the quarter into the accept window; s12: lead flies past it
shot(at("s9"), mv([0.165, -0.13, 0.5, 0.0, 0.02, 36], [0.17, -0.13, 0.47, 0.0, 0.02, 36]));
shot(at("s10"), (k) => { const [x, y] = coinXY(RUN.q, C.q(lerp(at("s10"), end("s10"), k))); const a = lerp(0.12, 0.45, k); const d = lerp(0.13, 0.11, k);
  const p = W.mechW(x + Math.sin(a) * d * 0.2, y + 0.012, Math.cos(a) * d), tg = W.mechW(x, y, 0); return { p, tg, fov: 30, dof: p.distanceTo(tg) }; });
shot(at("s11"), mv([P_.knife[0] - 0.01, -0.19, 0.46, 0.0, 0.03, 34], [P_.knife[0] + 0.0, -0.205, 0.43, 0.0, 0.02, 34]));   // wide: magnet exit, knife edge, both chutes, the cash box
shot(at("s12"), mv([P_.knife[0] - 0.005, -0.185, 0.46, 0.0, 0.03, 34], [P_.knife[0] + 0.01, -0.2, 0.44, 0.0, 0.02, 34]));
// --- s13: the thin alloy on the balance; s14: the thick one sits on the thickness stops
shot(at("s13"), mv([0.1, -0.06, 0.26, 0.0, 0.02, 30], [0.11, -0.07, 0.24, 0.0, 0.015, 30]));
shot(at("s14"), (k) => { const c = W.mechW(P_.stops[0] + 0.004, P_.stops[1] - 0.01, 0); const p = W.mechW(P_.stops[0] + lerp(0.05, 0.04, k), P_.stops[1] + 0.03, lerp(0.17, 0.155, k)); return { p, tg: c, fov: 30, dof: p.distanceTo(c) }; });
// --- s15/s16: the spring pin: a real coin slides past, a holed token is caught
shot(at("s15"), (k) => { const c = W.mechW(PINP[0], PINP[1], 0.002); const p = W.mechW(PINP[0] + lerp(0.05, 0.035, k), PINP[1] + 0.025, lerp(0.075, 0.07, k)); return { p, tg: c, fov: 30, dof: p.distanceTo(c) }; });
shot(at("s16"), (k) => { const c = W.mechW(PINP[0] - 0.008, PINP[1] - 0.004, 0.0); const p = W.mechW(PINP[0] + 0.02, PINP[1] + 0.02, 0.11); return { p, tg: c, fov: 30, dof: p.distanceTo(c) }; });
// --- s17/s18: a coin on a string at the entry
shot(at("s17"), mv([0.022, -0.005, 0.14, 0.01, 0.02, 30], [0.022, 0.0, 0.12, 0.0, 0.015, 28]));
// --- s19: the jam; s20: press coin return (outside), the rails swing back, everything drops to the cup; s21: a worn lever
shot(at("s19"), mv([0.05, -0.03, 0.27, 0.0, 0.02, 32], [0.05, -0.035, 0.25, 0.0, 0.015, 32]));
shot(at("s20") - 0.1, fix(V(0.78, 1.24, 0.3), V(0.37, 1.15, 0.02), 30, V(0.72, 1.22, 0.26), V(0.38, 1.15, 0.02), 28, 0.5));
shot(T.sweep - 0.15, mv([0.1, -0.08, 0.36, 0.0, 0.03, 34], [0.09, -0.12, 0.38, -0.01, 0.01, 36]));
shot(T.cup - 0.15, fix(V(0.33, 1.04, 0.12), CUPP(), 34, V(0.325, 1.02, 0.1), CUPP(), 32, 0.16));
shot(at("s21") - 0.05, mv([0.2, 0.046, 0.13, -0.01, -0.004, 30], [0.205, 0.046, 0.115, -0.01, -0.005, 30]));   // close on the return lever and its broken spring
// --- s22–s24: across the room to the newer machine, through its side, the validator
shot(at("s22") - 0.1, fix(V(0.9, 1.5, 2.6), V(0.6, 1.35, -0.5), 46, V(2.75, 1.5, 1.25), V(2.32, 1.45, 0.0), 38));
shot(T.val, vv([0.07, -0.045, 0.22, 0.0, 0.02, 30], [0.066, -0.045, 0.15, 0.0, 0.01, 28]));
shot(at("s23"), vv([0.066, -0.045, 0.17, 0.03, 0.03, 30], [0.066, -0.045, 0.16, -0.02, 0.02, 30]));
shot(T.sec, (k) => { const c = S2(0.066, -0.043, 0); const p = S2(0.066 - 0.034 + 0.004 * k, -0.043 + 0.004, 0.012 - 0.003 * k); return { p, tg: c, fov: lerp(30, 24, k), dof: p.distanceTo(c) }; });
shot(at("s24"), vv([0.08, -0.05, 0.2, 0.0, 0.02, 30], [0.09, -0.06, 0.2, 0.0, 0.02, 30]));
// --- mo: a real but dirty coin back in the cup; pull out to the room
shot(at("mo") - 0.1, fix(V(0.33, 1.04, 0.12), CUPP(), 34, V(0.36, 1.06, 0.15), CUPP(), 34, 0.18));
shot(fr("mo", 0.42), fix(V(0.55, 1.15, 0.45), V(0.3, 1.0, 0.0), 36, V(1.9, 1.5, 3.0), V(0.68, 1.3, -0.5), 46));
const pickShot = (t) => { let i = 0; for (let j = 0; j < SHOTS.length; j++) if (t >= SHOTS[j].a) i = j; return { ...SHOTS[i], b: SHOTS[i + 1] ? SHOTS[i + 1].a : window.DURATION }; };
function camera(t, s) {
  const k = ease(clamp((t - s.a) / Math.max(0.5, s.b - s.a))); const c = s.f(k);
  const near = c.p.distanceTo(c.tg); const amp = Math.min(1, near / 1.5);
  c.p.x += (Math.sin(t * 0.9) * 0.004 + Math.sin(t * 2.3) * 0.0015) * amp; c.p.y += Math.sin(t * 0.7 + 1) * 0.0035 * amp;   // a hand-held breath (less in macro)
  H.cam.near = Math.max(0.002, Math.min(0.05, near * 0.04)); H.cam.updateProjectionMatrix();
  H.look(c.p, c.tg, c.fov);
  if (window.DBG) { const d = JSON.parse(window.DBG[0]); H.look(V(d[0], d[1], d[2]), V(d[3], d[4], d[5]), d[6]); return; }
  if (c.dof) { H.bokeh.enabled = true; H.bokeh.uniforms.focus.value = c.dof; H.bokeh.uniforms.aperture.value = c.dof < 0.12 ? 0.0006 : c.dof < 0.4 ? 0.0003 : 0.00025; H.bokeh.uniforms.maxblur.value = 0.006; }   // crisp like a diagram: only a touch of depth
}


// ================= light: bright and clear, like a well-lit workbench =================
W.scene.environment = W.ENV.room; W.scene.background = new THREE.Color(0x0d0f12);
const fill = new THREE.PointLight(0xf2f6ff, 0, 1.2, 1.5); W.scene.add(fill);
function light(t, inside) { H.r.toneMappingExposure = inside === 1 ? 0.95 : inside ? 0.9 : 1.0; W.scene.environmentIntensity = inside === 1 ? 0.3 : inside ? 0.5 : 0.55; H.envK.value = 0.16; H.hemi.intensity = inside === 1 ? 0.75 : inside ? 0.5 : 0.45;
  H.key.color.set(0xfff4e8);
  if (inside === 1) {   // inside the old mech: one crisp sun-like key from the upper front-right, tight shadow map: every part casts a sharp shadow on the plate
    H.key.intensity = 2.6; H.key.position.copy(W.mechW(0.62, 0.48, 0.45)); H.key.target.position.copy(W.mechW(0.15, -0.12, 0)); H.key.target.updateMatrixWorld();
    Object.assign(H.key.shadow.camera, { left: -0.34, right: 0.34, top: 0.34, bottom: -0.34, near: 0.35, far: 1.6 }); H.key.shadow.bias = -0.00008; H.key.shadow.normalBias = 0.0004; H.key.shadow.radius = 1.5;
  } else {
    H.key.intensity = 1.9; H.key.position.set(1.6, 2.9, 2.0); H.key.target.position.set(0.3, 1.0, -0.2); H.key.target.updateMatrixWorld();
    Object.assign(H.key.shadow.camera, { left: -2.2, right: 2.2, top: 2.2, bottom: -2.2, near: 0.5, far: 7 }); H.key.shadow.bias = -0.0003; H.key.shadow.normalBias = 0.02; H.key.shadow.radius = 4; }
  H.key.shadow.camera.updateProjectionMatrix();
  fill.intensity = inside === 1 ? 0.35 : inside ? 1.5 : 0; fill.distance = 3; fill.decay = 1; if (inside === 1) fill.position.copy(W.mechW(-0.1, 0.0, 0.6)); else if (inside === 2) fill.position.copy(S2(0.05, 0.08, 0.6)); }

// ================= per frame =================
const rest = (o, X, Y, spin = 0) => { o.visible = true; o.position.set(X, Y, 0); o.rotation.set(0, 0, -spin); };
function place(o, r, s) { const p = MC.at(r, s); o.visible = true; o.position.set(p.x, p.y, 0); o.rotation.set(0, 0, p.a); return p; }
const CUPF = (i) => W.CUP.clone().add(V(-0.019 + (i % 3) * 0.019, -0.0205 + 0.001 * i, -0.026 + (i % 2) * 0.012));   // a coin lying on the cup's floor
function inCup(o, i, t0, t) { if (t < t0) return; o.visible = true; const u = clamp((t - t0) / 0.25); const p = CUPF(i); o.position.copy(p).add(V(0, 0.03 * (1 - u * u), -0.02 * (1 - u))); o.rotation.set(PI / 2 - 0.02 * i, 0, i * 1.3 + u * 2); }
/** a coin held in the right hand and pushed at the slot: in = it goes through; else it stops against the slot */
function insert(t, obj, t0, tIn, goesIn) { const R = "R", f = V(0, 0, -1), pole = V(0.3, -1, 0.2);   // elbow down, out of the camera
  const a = clamp((t - t0) / (tIn - t0)), goalOut = V(0.3, 1.15, 0.09), goalIn = V(0.3, 1.15, goesIn ? -0.004 : 0.03), lift = V(0.32, 1.02, 0.22);
  const pushK = mj(clamp((t - tIn) / 0.9)), bump = goesIn ? 0 : 0.003 * Math.sin(clamp((t - tIn - 0.9) / 0.5) * PI * 2);
  const goal = t < tIn ? lift.clone().lerp(goalOut, mj(a)) : goalOut.clone().lerp(goalIn, pushK).add(V(0, 0, bump));
  const open = goesIn ? smooth(clamp((t - tIn - 0.75) / 0.25)) : 0; const back = goesIn ? smooth(clamp((t - tIn - 0.85) / 0.9)) : 0;   // after the release the hand backs away from the slot
  const cpos = pinchAt(R, goal.clone().add(V(0, -0.03 * back, 0.11 * back)), V(1, 0, 0), f, pole, open * 0.35, obj === bigIn ? 0.0153 : 0.0121);   // released: the hand opens and backs away
  obj.visible = open < 0.9; obj.position.copy(open > 0 ? goalIn.clone().add(V(0, 0, -0.02 * open)) : cpos); obj.rotation.set(0, PI / 2, 0); }
/** the pin: rests in the coin path; a coin face pushes it out; a hole lets it drop in */
const SPR_BAD = new THREE.MeshStandardMaterial({ color: 0xff3b30, emissive: 0x661010, roughness: 0.4 });
function pinFor(o, kind) { if (!o || !o.visible) return null; const C = MC.COINS[kind]; const d = Math.hypot(o.position.x - PINP[0], o.position.y - PINP[1]); if (d > C.r + 0.001) return null;
  const onFace = C.h / 2 + 0.0002; if (C.hole && d < C.hole * 0.8) return -0.0006; return lerp(onFace, -0.0009, clamp((d - C.r + 0.001) / 0.001)); }

H.frame("", async (t) => {
  const sh = pickShot(t);
  // reset
  for (const o of [qIn, tokIn, bigIn, ...Object.values(mc), ...Object.values(cupC), eddyA, eddyB, dragA, fieldL, vField, trailQ, trailC, W.CAP]) o.visible = false;
  if (strMesh) strMesh.visible = false; SEC.visible = false; can.visible = false; P.root.visible = false;
  // x-ray: the M1 side panel and the mech's front gate fade while we look inside
  const inM1 = (t > at("s5") + 0.3 && t < at("s20") - 0.1) || (t > T.sweep - 0.2 && t < T.cup - 0.15) || (t > at("s21") - 0.1 && t < at("s22") - 0.1);
  const xr = t > at("s5") - 0.1 && t < fr("s5", 0.3) ? smooth(clamp((t - at("s5") - 0.1) / 1.4)) : inM1 ? 1 : 0;
  W.M1.side.material.opacity = 1 - xr; W.M1.side.visible = xr < 0.97; W.M1.side.material.depthWrite = xr < 0.5; W.MP.cover.material.opacity = 0.22; W.MP.cover.visible = xr < 0.5;
  const inM2 = t > T.val - 0.05 && t < at("mo") - 0.1; W.M2.side.visible = !inM2; W.M2.cover.visible = !inM2; for (const m of NEARCOIL) { m.opacity = inM2 && t > T.val + 0.3 ? 0.22 : 1; m.depthWrite = m.opacity > 0.9; } const secOn = t > T.sec - 0.05 && t < end("s23"); for (const c of W.M2.coils) c.visible = !secOn; W.M2.pcb.visible = !secOn;
  light(t, inM2 ? 2 : xr > 0.2 ? 1 : 0);
  for (const m of W.MP.magNear) { m.material.opacity = (t > at("s8") && t < end("s12")) ? 0.12 : 1; m.material.depthWrite = m.material.opacity > 0.9; }

  // ----- the person (outside): the quarter in (h0); the bigger coin and the plastic disc at the slot (s3/s4); coin return (s20); the end
  const outside = t < at("s1") || (t > at("s3") - 0.1 && t < at("s5") + 1.0) || (t > at("s20") - 0.2 && t < T.sweep) || t > at("mo") - 0.2;
  if (outside) { stand(t); const R = "R", pole = V(1, -0.6, 0.4);
    if (t < at("s1")) insert(t, qIn, 0.8, T.ins, true);
    else if (t > at("s3") - 0.1 && t < at("s4")) insert(t, bigIn, at("s3") - 0.1, T.bigIn, false);
    else if (t >= at("s4") && t < at("s5") + 1.0) insert(t, tokIn, at("s4"), T.tokIn, true);
    else if (t > at("s20") - 0.2 && t < T.sweep) { const w = smooth(clamp((t - at("s20") + 0.1) / 0.6)) * (1 - smooth(clamp((t - T.press - 0.5) / 0.4)));
      const push = Math.max(0, 1 - Math.abs(t - T.press) / 0.18); pressAt(R, W.RET.clone().add(V(0, 0, 0.012 - 0.004 * push)), V(0, 0, -1), pole, w); W.M1.retCap.position.z = 0.008 - 0.004 * push; } }
  if (Math.abs(t - T.press) < 0.02) ev("click", T.press);
  H.title(t, fr("h0", 0.3), at("s1") - 0.1, "1 second", "Real or fake?", 210);

  // ----- s1/s2: the box with a hole: a bottle cap goes in, a can comes out
  W.props.mug.visible = true;
  if (t > at("s1") - 0.1 && t < at("s3")) { const [bw, bh, bd] = W.BOXM.userData.size;
    if (t > T.cap - 0.5 && t < T.cap + 0.4) { W.CAP.visible = true; const u = t - (T.cap - 0.5); const y = Math.max(bh - 0.01, 0.5 - 0.5 * 9.81 * u * u * 0.6); W.CAP.position.copy(W.BOXM.localToWorld(V(0.04, y, -0.02))); W.CAP.rotation.set(u * 9, 0, u * 4); }
    if (t > T.canOut) { can.visible = true; const u = mj(clamp((t - T.canOut) / 0.8)); can.position.copy(W.BOXM.localToWorld(V(0.0, 0.034, lerp(0.02, bd / 2 + 0.07, u)))); can.rotation.set(0, W.BOXM.rotation.y, PI / 2); can.rotateY(u * 3); }
    H.callout("box", t, fr("s1", 0.5), end("s2"), W.BOXM.localToWorld(V(0.04, bh, 0.02)), 640, 560);
    if (t > T.canOut + 0.3) mark(t, T.canOut + 0.3, end("s2"), false); }
  tag(t, at("s1"), end("s2"), "The simplest machine");

  // ----- s3/s4: test 1, size
  tag(t, at("s3"), end("s4"), "Test 1 · Size");
  H.callout("slot", t, fr("s3", 0.15), end("s4"), W.SLOT.clone().add(V(0, 0.0135, 0.006)), 640, 600);
  mark(t, T.bigIn + 1.0, at("s4"), false); mark(t, T.tokIn + 1.0, end("s4"), true);

  // ----- s5/s6: test 2, weight (the balance arm)
  const cr = (r, s) => MC.at(r, s).cradleA; W.MP.cradle.rotation.z = MC.P.cradle.rest;
  tag(t, at("s5") + 1.2, end("s6"), "Test 2 · Weight");
  if (t > fr("s5", 0.25) && t < end("s5")) { const s = C.q(t); place(mc.q, RUN.q, s); W.MP.cradle.rotation.z = cr(RUN.q, s); showSlow(t, fr("s5", 0.3), end("s5"), C.q, s); weigh(t, fr("s5", 0.6), end("s5"), "US quarter", "5.67", "g", true, "≥ 3 g · tips"); }
  H.callout("bal", t, fr("s5", 0.4), end("s5") - 0.1, W.mechW(MC.P.cradle.piv[0], MC.P.cradle.piv[1], 0.004), 300, 600);
  if (t > at("s6") && t < end("s6")) { const s = C.tok(t); place(mc.tok, RUN.tok, s); W.MP.cradle.rotation.z = cr(RUN.tok, s); showSlow(t, at("s6"), end("s6"), C.tok, s); weigh(t, fr("s6", 0.15), end("s6"), "plastic disc", "1.1", "g", false, "< 3 g · no tip"); }
  H.callout("rej", t, fr("s6", 0.55), end("s6"), W.mechW(0.06, -0.222, 0.005), 640, 1250);

  // ----- s7/s8: test 3, magnet (the washer)
  tag(t, at("s7"), end("s8"), "Test 3 · Magnet");
  if (t > at("s7") && t < end("s8")) { const s = C.wa(t); place(mc.wa, RUN.wa, s); if (s < 0.75) W.MP.cradle.rotation.z = cr(RUN.wa, s); showSlow(t, at("s7"), end("s8"), C.wa, s); weigh(t, fr("s7", 0.3), end("s7"), "steel washer", "5.4", "g", true, "≥ 3 g · tips"); }
  H.callout("mag", t, fr("s8", 0.2), end("s8"), W.mechW(MX, P_.mag.yc + 0.006, 0.012), 620, 560);
  mark(t, fr("s8", 0.7), end("s8"), false);

  // ----- s9–s12: test 4, speed: eddy-current braking, the accept window
  tag(t, at("s9"), end("s12"), t < at("s11") ? "Test 4 · Speed" : "The accept window");
  if (t > fr("s9", 0.1) && t < end("s9")) { const s = C.lead(t); place(mc.lead, RUN.lead, s); W.MP.cradle.rotation.z = cr(RUN.lead, s); showSlow(t, fr("s9", 0.15), end("s9"), C.lead, s); weigh(t, fr("s9", 0.2), fr("s9", 0.7), "lead slug", "9.1", "g", true, "not magnetic"); }
  if (t > at("s10") - 0.1 && t < end("s11")) { const s = C.q(t); place(mc.q, RUN.q, s); showSlow(t, at("s10"), end("s11"), C.q, s);
    if (t < end("s10")) graph(t, win(t, fr("s10", 0.45), end("s10"), 0.3, 0.3), RUN.q, s, "US quarter");
    else { trail(trailQ, RUN.q, QX - 0.05, s); trailQ.material.opacity = 0.95; } }
  if (t > at("s10") - 0.1 && t < end("s10")) { const s = C.q(t), o = MC.at(RUN.q, s); fieldL.visible = true;
    fieldL.children.forEach((m, i) => { const ix = Math.floor(i / 3), iy = i % 3; m.position.set(P_.mag.x0 + (ix + 0.5) / 7 * (P_.mag.x1 - P_.mag.x0), P_.mag.yc - 0.008 + iy * 0.008, 0); m.material.opacity = 0.45 + 0.3 * Math.sin(t * 6 + i); });
    const dir = Math.sign(o.vx) || 1; for (const [e, dx] of [[eddyA, 0.0062], [eddyB, -0.0062]]) { e.visible = true; e.position.set(o.x + dx * dir, o.y + 0.001, 0.0011); e.userData.set(t * 3); }
    dragA.visible = true; dragA.position.set(o.x - dir * 0.006, o.y, 0.003); dragA.rotation.z = Math.atan2(-o.vy, -o.vx); }
  H.callout("field", t, fr("s10", 0.02), fr("s10", 0.4), W.mechW(P_.mag.x0 + 0.004, P_.mag.yc + 0.006, 0.0), 300, 560);
  { const o = MC.at(RUN.q, C.q(t)); H.callout("eddy", t, fr("s10", 0.2), end("s10"), W.mechW(o.x + 0.0062, o.y, 0.002), 720, 470); H.callout("drag", t, fr("s10", 0.45), end("s10"), W.mechW(o.x - 0.02, o.y + 0.006, 0.003), 300, 1260); }
  H.callout("knife", t, at("s11") + 0.2, fr("s11", 0.6), W.mechW(P_.knife[0], P_.knife[1], 0.002), 260, 640);
  H.callout("acc", t, fr("s11", 0.5), end("s11"), W.mechW((P_.knife[0] + P_.far[0]) / 2, -0.25, 0.004), 720, 1240);
  mark(t, fr("s11", 0.8), end("s11"), true);
  if (t > at("s12") && t < end("s12")) { const s = C.lead(t); const p = place(mc.lead, RUN.lead, s); if (p.done) mc.lead.visible = false; trail(trailC, RUN.lead, LX - 0.05, s); trail(trailQ, RUN.q, QX - 0.05, QACC + 0.1); trailQ.material.opacity = 0.5; showSlow(t, at("s12"), end("s12"), C.lead, s);
    bars(t, fr("s12", 0.15), end("s12"), [["Quarter", kOf("quarter") / 12 * 62, "#7dff9a", `${MC.at(RUN.q, QX).v.toFixed(2)} m/s out`], ["Lead slug", kOf("lead") / 12 * 62, "#9aa6b2", `${MC.at(RUN.lead, LX).v.toFixed(2)} m/s out`]]);
    if (s > ET(RUN.lead, "fast") - 0.02) mark(t, at("s12"), end("s12"), false); }
  H.callout("far", t, fr("s12", 0.45), end("s12"), W.mechW(P_.far[0], P_.far[1], 0.002), 820, 640);

  // ----- s13/s14: copper alloy: brakes like a quarter; thin = too light, thick = the thickness stops
  tag(t, at("s13"), end("s14"), t < at("s14") ? "Copper alloy slug" : "Test 5 · Thickness");
  if (t > at("s13") && t < end("s13")) { bars(t, at("s13") + 0.1, fr("s13", 0.45), [["Quarter", kOf("quarter") / 12 * 62, "#7dff9a", "brakes"], ["Copper alloy", kOf("alloyThin") / 12 * 62, "#ff9a5c", "≈ the same"]]);
    if (t > fr("s13", 0.42)) { const s = C.thin(t); place(mc.thin, RUN.thin, s); W.MP.cradle.rotation.z = cr(RUN.thin, s); showSlow(t, fr("s13", 0.45), end("s13"), C.thin, s); weigh(t, fr("s13", 0.5), end("s13"), "thin alloy · 0.6 mm", "2.5", "g", false, "< 3 g · no tip"); } }
  if (t > at("s14") && t < end("s14")) { const u = mj(clamp((t - at("s14") - 0.2) / 0.8)); rest(mc.thick, lerp(-0.02, P_.stops[0], u), P_.stops[1] + 0.0004 * Math.sin(clamp((t - at("s14") - 1.0) / 0.3) * PI));
    weigh(t, fr("s14", 0.35), end("s14"), "thick alloy", "2.4", "mm", false, "> 2.1 mm · blocked"); mark(t, fr("s14", 0.6), end("s14"), false); }
  W.MP.stopJaw.forEach((j, i) => { j.position.x = 0; });
  H.callout("stops", t, fr("s14", 0.25), end("s14"), W.mechW(P_.stops[0], P_.stops[1] - 0.0128, 0.002), 300, 640);

  // ----- s15/s16: the spring pin
  tag(t, at("s15"), end("s16"), "Test 6 · Pin");
  let pinZ = -0.0009;
  if (t > at("s15") && t < fr("s16", 0.45)) { const s = C.q16(Math.max(at("s16"), t)); if (t > fr("s15", 0.5) || t > at("s16")) { const s2 = t < at("s16") ? 0.02 : s; place(mc.q16, RUN.q, s2); const z = pinFor(mc.q16, "quarter"); if (z !== null) pinZ = z; } }
  if (t > fr("s16", 0.45) && t < T.sweep + 1.2) { const s = C.holed(t); const p = place(mc.holed, RUN.holed, s); if (p.done) mc.holed.visible = false; const z = pinFor(mc.holed, "holed"); if (z !== null && s < 1.0) pinZ = z; }
  W.MP.pin.position.z = pinZ + 0.0009;
  H.callout("pin", t, fr("s15", 0.2), end("s16"), W.mechW(PINP[0], PINP[1], 0.009), 760, 560);
  mark(t, fr("s16", 0.3), fr("s16", 0.45), true); mark(t, fr("s16", 0.85), end("s16"), false);

  // ----- s17/s18: a coin on a string: in past the one-way gate; pulled back, the gate's teeth bite the string
  tag(t, at("s17"), end("s18"), "Test 7 · String");
  W.MP.pawl.rotation.z = 0;
  if (t > at("s17") - 0.1 && t < end("s18")) { const u = clamp((t - at("s17")) / (end("s18") - at("s17"))); const din = mj(clamp(u / 0.4)), pull = mj(clamp((u - 0.55) / 0.2));
    const cy = lerp(0.0, -0.022, din) + lerp(0, 0.009, pull), cx = lerp(-0.012, 0.013, clamp(u / 0.2)); rest(mc.str, cx, cy, u * 2);
    W.MP.pawl.rotation.z = u < 0.45 ? 0.55 * Math.sin(clamp(u / 0.3) * PI) : -0.12 * pull;
    const top = V(-0.05, 0.004 + 0.02 * pull, 0), mid = V(0.012, 0.012 - 0.002 * pull, 0), knot = V(cx, cy + 0.0121, 0); setString([top, V(-0.02, 0.003, 0), mid, knot]); strMesh.visible = true;
    if (u > 0.8) mark(t, fr("s18", 0.6), end("s18"), false); }
  H.callout("pawl", t, fr("s17", 0.5), end("s18"), W.mechW(0.019, 0.016, 0.004), 640, 560);

  // ----- s19–s21: the jam, coin return, a worn lever
  tag(t, at("s19"), T.cup + 1.2, "Jammed? Coin return"); tag(t, at("s21"), end("s21"), "Worn lever");
  if (t > at("s19") && t < T.sweep + 1.2) { if (t < T.sweep) { const u = mj(clamp((t - at("s19") - 0.3) / 1.0)); rest(mc.qj, lerp(MC.P.entryX, QJ[0], u), lerp(0, QJ[1], u), u * 4); } else { const p = place(mc.qj, RUN.qj, C.qj(t)); if (p.done) mc.qj.visible = false; } }
  if (t > fr("s19", 0.5) && t < end("s19")) mark(t, fr("s19", 0.5), end("s19"), false);
  const lev = smooth(clamp((t - T.sweep + 0.15) / 0.25)) * (1 - smooth(clamp((t - T.cup) / 0.6)));
  W.MP.lever.position.x = 0.012 * lev; W.MP.mag.position.copy(W.MP.magHome).add(V(-0.004 * lev, 0.018 * lev, 0)); W.MP.mag.rotation.z = 0.35 * lev; W.MP.r2.position.z = -0.0055 * lev;
  for (const o of W.MP.r1 || []) o.userData.z0 ??= o.position.z, o.position.z = o.userData.z0 - 0.0055 * lev; W.MP.cradle.position.z = -0.0055 * lev; W.MP.pinG.position.z = 0.006 * lev; if (lev > 0) W.MP.pawl.rotation.z = 0.25 * lev;
  H.callout("ret", t, at("s20") + 0.3, T.sweep - 0.2, W.RET.clone(), 380, 620);
  H.callout("lever", t, T.sweep, T.cup - 0.2, W.mechW(0.1, 0.05, 0.01), 360, 560);
  if (t > T.cup - 0.15 && t < end("s20") + 0.1) { for (const [o, i, t0] of [[cupC.tok, 0, 0], [cupC.wa, 1, 0], [cupC.holed, 2, T.cup + 0.1], [cupC.q, 3, T.cup + 0.3]]) inCup(o, i, t0, t); H.callout("cup", t, T.cup + 0.1, end("s20"), CUPP(), 640, 640); }
  const wornL = t > at("s21") - 0.1 && t < end("s21"); W.MP.spring.material = wornL ? SPR_BAD : W.MAT.chrome; W.MP.spring.scale.x = wornL ? 0.55 : 1; W.MP.lever.rotation.z = wornL ? -0.05 : 0;
  if (t > at("s21") - 0.1 && t < end("s21")) { rest(mc.holed, PINP[0], PINP[1]); H.callout("worn", t, at("s21") + 0.2, end("s21"), W.mechW(0.205, 0.05, 0.009), 760, 560); mark(t, fr("s21", 0.55), end("s21"), false); }

  // ----- s22–s24: the validator
  W.M2.drawScreen(t, "ad");
  VQ.visible = VCA.visible = false;
  if (t > T.val - 0.1 && t < at("mo")) {
    const isCa = t > T.ca; const coinV = isCa ? VCA : VQ; coinV.visible = true;
    const t0 = isCa ? T.ca : T.val + 0.3, slow = isCa ? 0.06 : 0.24 / Math.max(0.5, at("s23") - T.val - 0.3); let sv = Math.max(0, (t - t0) * slow);
    if (!isCa && t > at("s23")) sv = Math.min(sv, VCOIL_T);
    const p = vPos(sv, isCa); coinV.position.set(p[0], p[1], 0); coinV.rotation.set(0, 0, -p[2]);
    vField.visible = t > T.val + 0.5 && !(t > T.sec && t < end("s23")); const fast = t > T.sec && t < lerp(T.sec, end("s23"), 0.5);
    vField.children.forEach((e) => { const { s, a } = e.userData; const ph = (t * (fast ? 9 : 2.2) + a) % 1; const sc = 0.006 + 0.012 * ph; e.scale.set(sc, sc * 0.6, sc); e.position.set(VP.coil[0], VP.coil[1], s * (0.007 + 0.003 * ph)); e.rotation.set(PI / 2, 0, a, "ZXY"); e.material.opacity = 0.5 * (1 - ph); });
    W.M2.led.material.emissiveIntensity = isCa ? 0 : t > fr("s23", 0.4) ? 2.5 : 0;
    if (t > at("s23") && t < T.sec) { const u = (t - at("s23")) / (T.sec - at("s23")); const row = (n, v, k) => `<div style="opacity:${k > 0 ? 1 : 0.35}">${n.padEnd(11, " ")}<span style="color:#3dff8c">${k > 0 ? v + " ✓" : "…"}</span></div>`;
      $("readd").innerHTML = row("Metal", "Cu / Cu-Ni", u - 0.15) + row("Width", "24.26 mm", u - 0.4) + row("Thickness", "1.75 mm", u - 0.65); H.hudShow("read", win(t, at("s23") + 0.1, T.sec, 0.3, 0.25)); }
    if (t > T.sec && t < end("s23")) { coinV.visible = false; SEC.visible = true; SEC.position.set(VP.coil[0], VP.coil[1], 0); SEC.rotation.set(0, 0, 0);
      const fastK = t < lerp(T.sec, end("s23"), 0.45); const dep = fastK ? 0.0003 : 0.00175 * 0.98;
      for (const [g, s] of SEC.userData.glow) { g.scale.set(dep, 1, 1); g.position.z = s * (0.000875 - dep / 2); g.material.opacity = 0.35 + 0.15 * Math.sin(t * (fastK ? 18 : 5)); }
      $("skind").innerHTML = fastK ? `<span style="color:#47e0ff">Fast field · 1 MHz</span><br>reaches ≈ 0.3 mm: just the nickel skin` : `<span style="color:#47e0ff">Slow field · 20 kHz</span><br>reaches ≈ 2 mm: into the copper core`; H.hudShow("skin", win(t, T.sec + 0.15, end("s23"), 0.3, 0.25)); }
    H.callout("coils", t, T.val + 0.5, fr("s23", 0.15), S2(VP.coil[0], VP.coil[1] + VP.coilR, 0.008), 340, 560);
    H.callout("pcb", t, fr("s23", 0.05), fr("s23", 0.45), S2(0.12, 0.0, -0.009), 760, 520);
    H.callout("cap", t, T.sec + 0.1, end("s23"), S2(VP.coil[0], VP.coil[1] + 0.006, 0.0008), 760, 560); H.callout("core", t, T.sec + 0.3, end("s23"), S2(VP.coil[0], VP.coil[1] - 0.004, 0.0), 300, 1250);
    if (t > at("s24")) { const u = clamp((t - at("s24")) / H.L.s24.dur); const pt = (x, y, c, n, k) => `<circle cx="${x}" cy="${y}" r="14" fill="${c}" opacity="${k}"/><text x="${x + 22}" y="${y + 9}" fill="${c}" font-family="M" font-weight="800" font-size="28" opacity="${k}">${n}</text>`;
      $("ssvg").innerHTML = `<text x="40" y="52" fill="#9aa6b2" font-family="M" font-weight="700" font-size="24" letter-spacing="3">COIL READING · TWO FREQUENCIES</text><line x1="80" y1="380" x2="820" y2="380" stroke="#9aa6b2" stroke-width="2"/><line x1="80" y1="80" x2="80" y2="380" stroke="#9aa6b2" stroke-width="2"/>
        <text x="90" y="418" fill="#9aa6b2" font-family="M" font-size="22">fast-field reading →</text><text x="96" y="100" fill="#9aa6b2" font-family="M" font-size="22">slow ↑</text>
        <rect x="230" y="170" width="150" height="110" rx="16" fill="#3dff8c" opacity=".14" stroke="#3dff8c" stroke-width="3"/><text x="232" y="160" fill="#3dff8c" font-family="M" font-weight="700" font-size="22">accept window</text>
        ${pt(300, 222, "#3dff8c", "US quarter", 1)}${pt(640, 120, "#ff5a4d", "Canadian (steel)", clamp(u / 0.35))}`;
      H.hudShow("sig", win(t, at("s24") + 0.15, end("s24"), 0.3, 0.25)); if (u > 0.6) mark(t, fr("s24", 0.6), end("s24"), false); }
    tag(t, T.val, end("s24"), t < at("s24") ? "Electronic validator" : "Canadian quarter");
  }
  // ----- mo: a real but dirty quarter comes back to the cup; the tests, summed up
  W.M1.setDisp("INSERT COINS", "$1.50", "#7dff9a");
  if (t > at("mo") - 0.1) inCup(cupC.worn, 1, T.worn, t);
  H.callout("cup", t, at("mo") + 0.3, fr("mo", 0.42), CUPP(), 640, 640);
  if (t > fr("mo", 0.45)) { const items = [["Size", 0.0], ["Weight", 0.08], ["Magnet", 0.16], ["Speed", 0.24], ["Coils", 0.32]];
    $("sumd").innerHTML = items.map(([n, a]) => `<div style="${pill};font-size:24px;padding:14px 20px;opacity:${clamp((t - fr("mo", 0.45 + a)) / 0.3)};border-color:#3dff8c">✓ ${n}</div>`).join(""); H.hudShow("sum", win(t, fr("mo", 0.45), window.DURATION, 0.3, 0.5)); H.hudShow("cred", win(t, fr("mo", 0.6), window.DURATION, 0.5, 0.4)); }
  camera(t, sh);
});
// the validator's coin path: roll down its rail; quarter stops being read between the coils; the Canadian goes on to the reject drop
const NEARCOIL = []; W.M2.coils[0].traverse((m) => { if (m.isMesh) { m.material = m.material.clone(); m.material.transparent = true; NEARCOIL.push(m.material); } });
const VP = W.VP, VQ = W.coin("quarter"), VCA = W.coin("canada"); W.VAL.add(VQ, VCA); VQ.visible = VCA.visible = false;
const vth = Math.atan2(VP.rail[0][1] - VP.rail[1][1], VP.rail[1][0] - VP.rail[0][0]), vA = (2 / 3) * 9.81 * Math.sin(vth), vL = Math.hypot(VP.rail[1][0] - VP.rail[0][0], VP.rail[1][1] - VP.rail[0][1]);
const VCOIL_T = Math.sqrt(2 * (VP.coil[0] - VP.rail[0][0]) / Math.cos(vth) / vA);
function vPos(s, isCa) { const R = isCa ? MC.COINS.canada.r : MC.COINS.quarter.r; const d = Math.min(vL, 0.5 * vA * s * s); const ux = Math.cos(vth), uy = -Math.sin(vth);
  let x = VP.rail[0][0] + ux * d + Math.sin(vth) * R, y = VP.rail[0][1] + uy * d + Math.cos(vth) * R; const sEnd = Math.sqrt(2 * vL / vA);
  if (s > sEnd) { const u = s - sEnd, v = vA * sEnd; if (isCa) { x += v * ux * u * 0.3; y += -0.5 * 9.81 * u * u; } else { x += v * ux * u; y += v * uy * u - 0.5 * 9.81 * u * u; } }
  return [x, y, d / R]; }
await H.ready();
