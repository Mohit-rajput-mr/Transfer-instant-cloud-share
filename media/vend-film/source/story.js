// FAKE COIN — how a vending machine tells a real quarter from a fake, in about one second.
// Facts used (all true): a US quarter is 24.26 mm × 1.75 mm and 5.67 g, copper-nickel faces over a pure copper core (the core shows
// as a copper stripe on the edge). A dime is 17.91 mm. A Canadian quarter (since 2000) is 23.88 mm, 4.4 g, multi-ply plated steel.
// Mechanical coin mechs test size (slot + undersize gap), weight (a counterweighted balance), steel (a magnet holds it) and metal
// (eddy-current braking by the same magnet sets the speed; a knife edge sorts by how far the coin flies). A one-way toothed gate
// stops a coin on a string. The coin return lever swings the gates open. Electronic validators measure a coin with alternating
// fields from coils; a higher frequency penetrates less (skin depth ≈ 0.3 mm in copper-nickel at 1 MHz, ≈ 2 mm at 20 kHz).
// Every coin in the mech moves by mech.js (rolling 2/3 g sin θ, eddy drag ∝ conductance/mass, ballistic flight); the numbers on
// screen are read from that simulation.
window.NOENDCARD = true;
import { THREE, H } from "./kit/hd.js";
import * as W from "./world.js";
import * as MC from "./mech.js";
import { loadAvatar } from "./kit/humans.js";
import { grasp, orientHand } from "./grasp.js";
const { V, clamp, lerp, out, ease, win, prog, at, end, fr } = H;
const PI = Math.PI, smooth = (x) => x * x * (3 - 2 * x), mj = (x) => x * x * x * (10 - 15 * x + 6 * x * x);
const EVENTS = (window.EVENTS = []); const ev = (k, t) => EVENTS.push({ k, t });
H.bloom.enabled = false; H.grade.uniforms.uVig.value = 0.36; H.grade.uniforms.uSat.value = 1.38; H.grade.uniforms.uCon.value = 1.16;

// ================= the simulation runs (sim seconds) =================
const RUN = { q: MC.run("quarter", { tEnd: 1.3 }), d: MC.run("dime", { tEnd: 0.6 }), tok: MC.run("token", { tEnd: 1.2 }), cu: MC.run("copper", { tEnd: 1.8 }),
  wa: MC.run("washer", { tEnd: 2.0, magOpen: (s) => s > 1.2 }), worn: null };
const ET = (r, k) => MC.evT(r, k);
const QX = ET(RUN.q, "magOut"), QIN = ET(RUN.q, "magIn"), QACC = ET(RUN.q, "accept");
const vAt = (r, s) => MC.at(r, s).v;
window.SIM = { q: RUN.q.ev, cu: RUN.cu.ev, wa: RUN.wa.ev, tok: RUN.tok.ev, d: RUN.d.ev };

// ================= cues (film seconds) =================
const T = (window.TCUES = {});
T.ins = fr("h0", 0.62); T.inEnd = at("n1") + 0.5;
T.big = at("n3"); T.dime = fr("n3", 0.3); T.qGap = fr("n3", 0.68);
T.press = fr("n13", 0.22); T.swing = fr("n13", 0.34); T.cup = fr("n13", 0.74);
T.val = fr("n14", 0.35); T.ca = fr("n17", 0.05); T.vend = fr("n18", 0.28); T.take = fr("n19", 0.08); T.worn = fr("n19", 0.15);

/** film time → sim time: piecewise [[film t, sim s], …] (linear between keys, flat outside) */
const clock = (keys) => (t) => { if (t <= keys[0][0]) return keys[0][1]; for (let i = 1; i < keys.length; i++) if (t <= keys[i][0]) { const [a, sa] = keys[i - 1], [b, sb] = keys[i]; return sa + (sb - sa) * (t - a) / Math.max(1e-6, b - a); } return keys[keys.length - 1][1]; };
const C = {
  dime: clock([[T.dime, 0], [fr("n3", 0.66), 0.45]]),
  q: clock([[T.qGap, 0.0], [end("n3"), 0.26], [at("n4"), 0.26], [end("n4") - 0.2, 0.62], [at("n7"), 0.62], [fr("n7", 0.95), QX - 0.02], [at("n8"), 0.745], [end("n8"), 0.785], [at("n9"), 0.785], [fr("n9", 0.6), QX + 0.012], [at("n10"), QX + 0.012], [end("n10") - 0.15, QACC + 0.12]]),
  tok: clock([[at("n5") + 0.1, 0.3], [end("n5"), 1.06]]),
  wa: clock([[at("n6") + 0.1, 0.32], [end("n6") - 0.5, 1.0], [T.swing + 0.35, 1.2], [T.cup - 0.1, 2.0]]),
  cu: clock([[at("n11"), 0.6], [end("n11") - 0.1, 1.28]]),
};
/** slow-motion factor shown on screen (sim seconds per film second) */
const slowOf = (ck, t) => { const d = 0.02; return Math.max(1e-4, (ck(t + d) - ck(t - d)) / (2 * d)); };
/** the sounds: every sim event of every coin, mapped back to film time (one source of truth for the score) */
const SND = (window.SND = []);
{ const inv = (ck, s, t0, t1) => { for (let t = t0; t <= t1; t += 1 / 240) if (ck(t) >= s) return t; return null; };
  for (const [nm, r, ck, t0, t1] of [["d", RUN.d, C.dime, T.dime, end("n3")], ["q", RUN.q, C.q, T.qGap, end("n10")], ["tok", RUN.tok, C.tok, at("n5"), end("n5")], ["wa", RUN.wa, C.wa, at("n6"), T.cup + 0.5], ["cu", RUN.cu, C.cu, at("n11"), end("n11")]])
    for (const e of r.ev) { const ft = inv(ck, e.t, t0, t1); if (ft !== null) SND.push({ k: e.k, coin: nm, t: +ft.toFixed(3), v: +(e.vn || 0).toFixed(3), slow: +slowOf(ck, ft).toFixed(4) }); } }

// ================= the person: one office worker at the machine =================
const P = await loadAvatar("rb-businessmale02", { name: "you" }); W.scene.add(P.root);
P.cl = {}; for (const [k, f] of Object.entries({ idle: "m_idle_neutral_01", crouchIn: "m_crouch_in", crouch: "m_crouch_idle", crouchOut: "m_crouch_out" })) P.cl[k] = await P.clip("rocketbox/" + f);
P.root.position.set(0, 0, 0); P.root.rotation.set(0, 0, 0); P.root.updateMatrixWorld(true); P.play([[P.cl.idle, 0, 1]]);
const FSPL = [0.45, 0.33, 0.27];
function curlF(s, k, c) { for (let j = 0; j < 3; j++) { const n = `Bip01 ${s} Finger${k}${j ? j : ""}`, b = P.bones[n]; if (!b) continue; b.quaternion.copy(P.restQ[n]); b.rotateZ(c * FSPL[j]); } P.bones[`Bip01 ${s} Hand`].updateMatrixWorld(true); }
const tipP = (s, k) => { const a = P.wpos(`Bip01 ${s} Finger${k}1`), b = P.wpos(`Bip01 ${s} Finger${k}2`); return b.clone().addScaledVector(b.clone().sub(a).normalize(), 0.011); };
const PINCH = {};
/** a coin gripped by its rim between thumb and index pads, its faces along `show`; fingers along `fdir`. Returns the coin centre. */
function pinchPose(s, show, fdir, open = 0) {
  for (const k of [2, 3, 4]) curlF(s, k, 1.5 * (1 - open) + 0.4 * open);
  if (!PINCH[s]) { let best = null; for (let i = 0; i <= 12; i++) for (let j = 0; j <= 12; j++) { const c0 = -0.4 + 1.8 * i / 12, c1 = 0.2 + 2.0 * j / 12; curlF(s, 0, c0); curlF(s, 1, c1);
      const e = Math.abs(tipP(s, 0).distanceTo(tipP(s, 1)) - 0.0175) + 0.004 * c1 + 0.002 * Math.abs(c0 - 0.5); if (!best || e < best[0]) best = [e, c0, c1]; } PINCH[s] = best; }
  const [, c0, c1] = PINCH[s]; curlF(s, 0, c0 * (1 - open * 0.7)); curlF(s, 1, c1 * (1 - open * 0.6));
  const fd = fdir.clone().normalize(), b0 = Math.abs(fd.y) < 0.9 ? V(0, 1, 0) : V(1, 0, 0), e1 = b0.clone().addScaledVector(fd, -b0.dot(fd)).normalize(), e2 = fd.clone().cross(e1);
  let best = null; for (let i = 0; i < 24; i++) { const a = (i / 24) * PI * 2, pd = e1.clone().multiplyScalar(Math.cos(a)).addScaledVector(e2, Math.sin(a)); orientHand(P, s, fd, pd); const ax = tipP(s, 1).sub(tipP(s, 0)).normalize(); const sc = Math.abs(ax.dot(show)) - 0.3 * Math.max(0, ax.y); if (!best || sc > best[0]) best = [sc, pd]; }
  orientHand(P, s, fd, best[1]);
  const a = tipP(s, 0), b = tipP(s, 1), m = a.clone().lerp(b, 0.5); const w = fd.clone(); return m.addScaledVector(w, 0.0121 * 0.72);
}
/** place the pinched coin's centre at `goal`: solve the arm (a few passes of IK, measuring where the coin ends up) */
function pinchAt(s, goal, show, fdir, pole, open = 0) { let wr = goal.clone().addScaledVector(fdir.clone().normalize(), -0.09); let c = null;
  for (let i = 0; i < 4; i++) { P.ik(s, "arm", wr, pole); c = pinchPose(s, show, fdir, open); wr.add(goal.clone().sub(c)); } return c; }
/** a fingertip press: index straight, the rest folded; the index tip on `goal`, pressing along `dir` */
function pressAt(s, goal, dir, pole, w = 1) { const hb = P.bones[`Bip01 ${s} Hand`]; const q0 = hb.getWorldQuaternion(new THREE.Quaternion()), p0 = hb.getWorldPosition(V());
  let wr = goal.clone().addScaledVector(dir, -0.17); for (let i = 0; i < 4; i++) { P.ik(s, "arm", p0.clone().lerp(wr, w), pole); orientHand(P, s, dir, V(0, -1, 0)); for (const k of [2, 3, 4]) curlF(s, k, 2.4 * w); curlF(s, 0, 1.0 * w); curlF(s, 1, 0.08);
    const tip = tipP(s, 1); wr.add(goal.clone().sub(tip).multiplyScalar(w > 0.99 ? 1 : 0)); } }
const ME = V(0.22, 0, 0.43);   // where the person stands: in front of the control column, facing the machine
function stand(t) { P.root.visible = true; P.root.position.copy(ME); P.root.rotation.set(0, PI, 0); P.root.updateMatrixWorld(true); P.play([[P.cl.idle, t * 0.9, 1]]); P.ground(() => 0, { plant: true, tilt: 0 }); }

// ================= props in the story =================
const qIn = W.coin("quarter"); W.scene.add(qIn);            // your quarter, in the hand and in the slot (world)
const mc = {}; for (const k of ["q", "d", "tok", "wa", "cu", "str", "worn"]) { mc[k] = W.coin({ q: "quarter", d: "dime", tok: "token", wa: "washer", cu: "copper", str: "quarter", worn: "worn" }[k]); W.MECH.add(mc[k]); }
const bigC = W.coin("big"); W.MECH.add(bigC); bigC.traverse((m) => { if (m.isMesh) { m.material = m.material.map ? m.material.map((x) => { const c = x.clone(); c.transparent = true; c.opacity = 0.55; return c; }) : m.material; } });
const ghostQ = W.coin("quarter"); W.MECH.add(ghostQ); ghostQ.traverse((m) => { if (m.isMesh) m.material = new THREE.MeshBasicMaterial({ color: 0x7dff9a, transparent: true, opacity: 0.3, depthWrite: false }); });
const cupC = { d: W.coin("dime"), tok: W.coin("token"), wa: W.coin("washer"), cu: W.coin("copper"), worn: W.coin("worn") }; for (const c of Object.values(cupC)) W.scene.add(c);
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
H.callouts({ mech: ["Coin mech", "#3dff8c", "behind the slot"], slot: ["Slot 27 × 2.6 mm", "#3dff8c", "a quarter: 24.26 × 1.75 mm"], gap: ["Gap 20.5 mm", "#ffd27a", "a dime is 17.91 mm"], bal: ["Balance", "#ffd27a", "tips for 3 g or more"],
  mag: ["Magnet", "#5fb8ff", "steel sticks"], knife: ["Knife edge", "#ffd27a"], acc: ["Accept chute", "#3dff8c", "to the cash tube"], rej: ["Reject", "#ff5a4d", "to the coin return"], pawl: ["One-way gate", "#ffd27a", "teeth point outward"],
  lever: ["Return lever", "#ffd27a"], field: ["Magnetic field", "#5fb8ff"], eddy: ["Eddy currents", "#ffa640", "swirl in the metal"], drag: ["Drag", "#ff5a4d", "pushes back"], coils: ["Two coils", "#47e0ff", "a field on both faces"],
  pcb: ["Circuit board", "#3dff8c", "reads the coils"], cap: ["Copper-nickel skin", "#d6d7d4", "0.29 mm"], core: ["Copper core", "#e0915a", "1.17 mm"], ret: ["Coin return", "#ffd27a"], cup: ["Coin return cup", "#ffd27a"] });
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
// --- h0: the break room, then one unbroken push in to the coin at the slot
shot(0, fix(V(2.1, 1.6, 3.1), V(0.62, 1.3, -0.4), 44, V(0.78, 1.22, 0.34), V(0.3, 1.15, 0.05), 30));
shot(fr("h0", 0.5), (k) => { const a = V(0.78, 1.22, 0.34), b = V(0.44, 1.17, 0.095); const p = a.lerp(b, k); const tg = V(0.3, 1.15, 0.02).lerp(V(0.3, 1.15, 0.012), k); return { p, tg, fov: lerp(30, 26, k), dof: p.distanceTo(tg) }; });
// --- n1: around the corner of the machine: the side panel turns to glass, the mech behind the slot appears
shot(at("n1") - 0.15, (k) => { const a = lerp(0, PI / 2, smooth(k)), r = lerp(0.2, 0.86, smooth(k)); const c = V(0.3, lerp(1.15, 1.07, k), lerp(0.0, -0.16, k)); const p = c.clone().add(V(Math.sin(a) * r, lerp(0.02, 0.0, k), Math.cos(a) * r)); return { p, tg: c, fov: lerp(28, 30, k), dof: p.distanceTo(c) }; });
// --- n2: the slot from inside, three-quarter from above
shot(at("n2"), mv([0.012, 0.0, 0.13, -0.03, 0.05, 26], [0.012, -0.002, 0.11, -0.025, 0.04, 24]));
// --- n3: rail 1 and its gap
shot(at("n3"), mv([0.02, 0.006, 0.2, 0.02, 0.03, 30], [0.03, -0.02, 0.21, 0.01, 0.02, 30]));
shot(T.dime - 0.2, mv([0.045, -0.06, 0.26, 0.0, 0.03, 32], [0.045, -0.07, 0.25, 0.0, 0.02, 32]));
shot(T.qGap - 0.15, mvF((k) => { const s = C.q(lerp(T.qGap, end("n4"), k * 0.5 + 0.0)); const [x, y] = coinXY(RUN.q, s); return [lerp(0.05, x, 0.6), y, 0.2, 0.0, 0.01, 30]; }));
// --- n4/n5/n6: the balance, the token, the washer
shot(at("n4"), mv([0.1, -0.065, 0.2, 0.0, 0.015, 30], [0.12, -0.075, 0.2, 0.0, 0.01, 30]));
shot(at("n5"), mvF((k) => { const [x, y] = coinXY(RUN.tok, C.tok(lerp(at("n5"), end("n5"), k))); return [lerp(0.11, x, 0.55), lerp(-0.07, y, 0.6), 0.27, 0.0, 0.02, 32]; }));
shot(at("n6"), mv([0.15, -0.08, 0.24, 0.0, 0.02, 30], [0.185, -0.095, 0.2, 0.0, 0.01, 26]));
// --- n13: the jam: press coin return (outside), the lever swings the magnet up inside, everything drops to the cup
shot(at("n13") - 0.1, fix(V(0.78, 1.24, 0.3), V(0.37, 1.15, 0.02), 30, V(0.72, 1.22, 0.26), V(0.38, 1.15, 0.02), 28, 0.5));
shot(T.swing - 0.15, mv([0.17, -0.07, 0.3, 0.0, 0.02, 34], [0.17, -0.11, 0.33, -0.02, 0.0, 36]));
shot(T.cup - 0.15, fix(V(0.33, 1.04, 0.12), CUPP(), 34, V(0.325, 1.02, 0.1), CUPP(), 32, 0.16));
function CUPP() { return W.CUP.clone().add(V(0, -0.018, -0.012)); }
// --- n7–n11: the magnet, eddy currents, the knife edge
shot(at("n7"), mv([MX - 0.01, -0.095, 0.24, 0.0, 0.03, 28], [MX, -0.1, 0.2, 0.0, 0.02, 24]));
shot(at("n8"), (k) => { const [x, y] = coinXY(RUN.q, C.q(lerp(at("n8"), end("n8"), k))); const a = lerp(0.15, 0.5, k); const d = lerp(0.12, 0.1, k);
  const p = W.mechW(x + Math.sin(a) * d * 0.2, y + 0.012, Math.cos(a) * d), tg = W.mechW(x, y, 0); return { p, tg, fov: 30, dof: p.distanceTo(tg) }; });
shot(at("n9"), mv([MX + 0.02, -0.105, 0.2, 0.0, 0.02, 30], [MX + 0.03, -0.11, 0.22, 0.0, 0.02, 30]));
shot(at("n10"), mv([P_.knife[0] - 0.02, -0.125, 0.22, 0.0, 0.02, 30], [P_.knife[0] - 0.01, -0.135, 0.2, 0.0, 0.01, 28]));
shot(at("n11"), mv([P_.knife[0] - 0.04, -0.12, 0.3, 0.0, 0.02, 32], [P_.knife[0] - 0.02, -0.135, 0.28, 0.0, 0.01, 30]));
// --- n12: a coin on a string at the entry
shot(at("n12"), mv([0.022, -0.005, 0.13, 0.01, 0.02, 30], [0.022, 0.0, 0.11, 0.0, 0.015, 28]));
// --- n14–n17: across the room to the newer machine, through its side, the validator
shot(at("n14") - 0.1, fix(V(0.9, 1.5, 2.6), V(0.6, 1.35, -0.5), 46, V(2.75, 1.5, 1.25), V(2.32, 1.45, 0.0), 38));
shot(T.val, vv([0.07, -0.045, 0.22, 0.0, 0.02, 30], [0.066, -0.045, 0.15, 0.0, 0.01, 28]));
shot(at("n15"), vv([0.066, -0.045, 0.17, 0.03, 0.03, 30], [0.066, -0.045, 0.16, -0.02, 0.02, 30]));
shot(at("n16"), (k) => { const c = S2(0.066, -0.043, 0); const p = S2(0.066 - 0.034 + 0.004 * k, -0.043 + 0.004, 0.012 - 0.003 * k); return { p, tg: c, fov: lerp(30, 24, k), dof: p.distanceTo(c) }; });
shot(at("n17"), vv([0.08, -0.05, 0.2, 0.0, 0.02, 30], [0.09, -0.06, 0.2, 0.0, 0.02, 30]));
// --- n18: back at the first machine: credit, the spiral turns, the can drops; n19: a worn coin comes back; mo: pull out to the room
shot(at("n18") - 0.1, fix(V(0.8, 1.55, 0.42), V(0.33, 1.55, 0.0), 30, V(0.76, 1.56, 0.38), V(0.33, 1.58, 0.0), 26));
shot(T.vend - 0.35, fix(V(-0.5, 0.6, 0.95), V(-0.12, 0.45, -0.08), 50, V(-0.46, 0.52, 0.88), V(-0.13, 0.38, -0.08), 50, 1.0));
shot(T.take, fix(V(0.33, 1.04, 0.12), CUPP(), 34, V(0.325, 1.02, 0.1), CUPP(), 32, 0.16));
shot(at("mo") - 0.15, fix(V(0.95, 1.1, -0.18), W.mechW(0.15, -0.1, 0), 32, V(1.9, 1.5, 3.0), V(0.68, 1.3, -0.5), 46));
SHOTS.sort((x, y) => x.a - y.a);
const pickShot = (t) => { let i = 0; for (let j = 0; j < SHOTS.length; j++) if (t >= SHOTS[j].a) i = j; return { ...SHOTS[i], b: SHOTS[i + 1] ? SHOTS[i + 1].a : window.DURATION }; };
function camera(t, s) {
  const k = ease(clamp((t - s.a) / Math.max(0.5, s.b - s.a))); const c = s.f(k);
  const near = c.p.distanceTo(c.tg); const amp = Math.min(1, near / 1.5);
  c.p.x += (Math.sin(t * 0.9) * 0.004 + Math.sin(t * 2.3) * 0.0015) * amp; c.p.y += Math.sin(t * 0.7 + 1) * 0.0035 * amp;   // a hand-held breath (less in macro)
  H.cam.near = Math.max(0.002, Math.min(0.05, near * 0.04)); H.cam.updateProjectionMatrix();
  H.look(c.p, c.tg, c.fov);
  if (window.DBG) { const d = JSON.parse(window.DBG[0]); H.look(V(d[0], d[1], d[2]), V(d[3], d[4], d[5]), d[6]); return; }
  if (c.dof) { H.bokeh.enabled = true; H.bokeh.uniforms.focus.value = c.dof; H.bokeh.uniforms.aperture.value = c.dof < 0.12 ? 0.0012 : c.dof < 0.4 ? 0.0006 : 0.00025; H.bokeh.uniforms.maxblur.value = 0.006; }
}

// ================= light =================
W.scene.environment = W.ENV.room; W.scene.background = new THREE.Color(0x0d0f12);
const fill = new THREE.PointLight(0xf2f6ff, 0, 1.2, 1.5); W.scene.add(fill);
function light(t, inside) { H.r.toneMappingExposure = inside ? 0.8 : 0.88; W.scene.environmentIntensity = inside ? 0.3 : 0.45; H.envK.value = 0.14; H.hemi.intensity = 0.3;
  H.key.color.set(0xfff4e8); H.key.intensity = 1.7; H.key.position.set(1.6, 2.9, 2.0); H.key.target.position.set(0.3, 1.0, -0.2);
  Object.assign(H.key.shadow.camera, { left: -2.2, right: 2.2, top: 2.2, bottom: -2.2, near: 0.5, far: 7 }); H.key.shadow.camera.updateProjectionMatrix();
  fill.intensity = inside ? 1.1 : 0; fill.distance = 3; fill.decay = 1; if (inside === 1) fill.position.copy(W.mechW(0.12, 0.1, 0.7)); else if (inside === 2) fill.position.copy(S2(0.05, 0.08, 0.6)); }

// ================= per frame =================
const rest = (o, X, Y, spin = 0) => { o.visible = true; o.position.set(X, Y, 0); o.rotation.set(0, 0, -spin); };
function place(o, r, s) { const p = MC.at(r, s); o.visible = true; o.position.set(p.x, p.y, 0); o.rotation.set(0, 0, p.a); return p; }
const CUPF = (i) => W.CUP.clone().add(V(-0.019 + i * 0.019, -0.0205 + 0.001 * i, -0.026 + (i % 2) * 0.012));   // a coin lying on the cup's floor
function inCup(o, i, t0, t) { if (t < t0) return; o.visible = true; const u = clamp((t - t0) / 0.25); const p = CUPF(i); o.position.copy(p).add(V(0, 0.03 * (1 - u * u), -0.02 * (1 - u))); o.rotation.set(PI / 2 - 0.02 * i, 0, i * 1.3 + u * 2); }

H.frame("", async (t) => {
  const sh = pickShot(t);
  // reset
  for (const o of [qIn, ...Object.values(mc), bigC, ghostQ, ...Object.values(cupC), eddyA, eddyB, dragA, fieldL, vField, trailQ, trailC]) o.visible = false;
  if (strMesh) strMesh.visible = false; SEC.visible = false; can.visible = false; P.root.visible = false;
  // x-ray: the M1 side panel and the mech's front gate fade while we look inside
  const inM1 = (t > at("n1") + 0.5 && t < at("n13") - 0.1) || (t > T.swing - 0.15 && t < T.cup - 0.15) || (t > at("n7") && t < at("n14") - 0.1) || (t > at("mo") - 0.15);
  const xr = t < at("n2") ? smooth(clamp((t - at("n1") - 0.2) / 1.8)) : t > at("mo") ? 1 - smooth(clamp((t - at("mo") - 3.0) / 0.8)) : inM1 ? 1 : 0;
  W.M1.side.material.opacity = 1 - xr; W.M1.side.visible = xr < 0.97; W.M1.side.material.depthWrite = xr < 0.5; W.MP.cover.material.opacity = 0.22; W.MP.cover.visible = xr < 0.5;
  const inM2 = t > T.val - 0.05 && t < at("n18") - 0.1; W.M2.side.visible = !inM2; W.M2.cover.visible = !inM2; for (const m of NEARCOIL) { m.opacity = inM2 && t > T.val + 0.3 ? 0.22 : 1; m.depthWrite = m.opacity > 0.9; } const secOn = t > at("n16") - 0.05 && t < end("n16"); for (const c of W.M2.coils) c.visible = !secOn; W.M2.pcb.visible = !secOn;
  light(t, inM2 ? 2 : xr > 0.2 ? 1 : 0);
  for (const m of W.MP.magNear) m.material.opacity = (t > at("n7") && t < end("n11")) || (t > at("n6") && t < end("n6")) ? 0.1 : 1;
  for (const m of W.MP.magNear) m.material.depthWrite = m.material.opacity > 0.9;

  // ----- the person (visible from outside) -----
  const outside = t < at("n1") + 1.2 || (t > at("n13") - 0.2 && t < T.swing) || (t > at("n14") - 0.2 && t < T.val) || t > at("n18") - 0.2;
  if (outside) { stand(t);
    const R = "R", f = V(0, 0, -1), pole = V(1, -0.6, 0.4);
    if (t < T.inEnd) { // pinch the quarter, bring it to the slot, push it in
      const a = clamp((t - 0.8) / (T.ins - 0.8)), goalOut = V(0.3, 1.15, 0.09), goalIn = V(0.3, 1.15, -0.004);
      const pushK = mj(clamp((t - T.ins) / 0.9)), lift = V(0.32, 1.02, 0.22);
      const goal = t < T.ins ? lift.clone().lerp(goalOut, mj(a)) : goalOut.clone().lerp(goalIn, pushK);
      const open = smooth(clamp((t - T.ins - 0.75) / 0.25));
      const cpos = pinchAt(R, goal, V(1, 0, 0), f, pole, open);
      qIn.visible = true; qIn.position.copy(open < 0.5 ? cpos : goalIn.clone().add(V(0, 0, -0.02 * open))); qIn.rotation.set(0, PI / 2, 0);
      if (open > 0.9) qIn.visible = false;
    } else if (t > at("n13") - 0.2 && t < T.swing) { const w = smooth(clamp((t - at("n13") + 0.1) / 0.6)) * (1 - smooth(clamp((t - T.press - 0.5) / 0.4)));
      const push = Math.max(0, 1 - Math.abs(t - T.press) / 0.18); pressAt(R, W.RET.clone().add(V(0, 0, 0.012 - 0.004 * push)), V(0, 0, -1), pole, w);
      W.M1.retCap.position.z = 0.008 - 0.004 * push; }
  }
  if (Math.abs(t - T.press) < 0.02) ev("click", T.press);

  // ----- your quarter in the mech -----
  if (t > T.inEnd - 0.2 && t < at("n13") - 0.1) { if (t < T.qGap) rest(mc.q, MC.P.entryX, 0); else place(mc.q, RUN.q, C.q(t)); }
  if (t > at("n7") - 0.1 && t < at("n11")) place(mc.q, RUN.q, C.q(t));
  // n2: the slot gauge
  H.callout("slot", t, at("n2") + 0.4, end("n2"), W.mechW(0.006, 0.0135, 0.0), 560, 520);
  tag(t, at("n2"), end("n3") - 0.1, "Test 1 · Size");
  // n3: a bigger coin can't pass the slot; a dime falls through the gap; the quarter bridges it
  if (t > T.big && t < T.dime) { bigC.visible = true; bigC.position.set(-0.004, 0.0, 0); const k = win(t, T.big, T.dime, 0.3, 0.3); $("markd").innerHTML = '<span style="color:#ff5a4d">✕</span>'; H.hudShow("mark", k, { top: "420px" }); }
  if (t > T.dime && t < T.qGap + 0.1) { const s = C.dime(t); const p = place(mc.d, RUN.d, s); if (p.done) mc.d.visible = false; }
  H.callout("gap", t, T.dime + 0.3, end("n3"), W.mechW((MC.P.r1a[1][0] + MC.P.r1b[0][0]) / 2, MC.P.r1a[1][1] - 0.002, 0.005), 640, 1240);
  showSlow(t, T.dime, end("n3"), t < T.qGap ? C.dime : C.q, t < T.qGap ? C.dime(t) : C.q(t));
  // n4: the balance tips under 5.67 g
  tag(t, at("n4"), end("n6"), t < at("n6") ? "Test 2 · Weight" : "Test 3 · Magnet");
  const cr = (r, s) => MC.at(r, s).cradleA;
  W.MP.cradle.rotation.z = MC.P.cradle.rest;
  if (t > at("n4") - 0.2 && t < end("n4")) { W.MP.cradle.rotation.z = cr(RUN.q, C.q(t)); showSlow(t, at("n4"), end("n4"), C.q, C.q(t));
    $("wname").textContent = "US quarter"; $("wg").textContent = "5.67"; $("wv").innerHTML = '<span style="color:#3dff8c">≥ 3 g · tips ✓</span>'; H.hudShow("weigh", win(t, fr("n4", 0.35), end("n4"), 0.3, 0.3)); }
  H.callout("bal", t, fr("n4", 0.1), end("n4") - 0.1, W.mechW(MC.P.cradle.piv[0], MC.P.cradle.piv[1], 0.004), 300, 600);
  // n5: the token is too light: rolls back into the gap, slides down to the coin return
  if (t > at("n5") && t < end("n5")) { const s = C.tok(t); place(mc.tok, RUN.tok, s); W.MP.cradle.rotation.z = cr(RUN.tok, s); showSlow(t, at("n5"), end("n5"), C.tok, s);
    $("wname").textContent = "plastic token"; $("wg").textContent = "1.1"; $("wv").innerHTML = '<span style="color:#ff5a4d">&lt; 3 g · no tip ✕</span>'; H.hudShow("weigh", win(t, fr("n5", 0.2), end("n5"), 0.3, 0.3)); }
  H.callout("rej", t, fr("n5", 0.6), end("n5"), W.mechW(0.06, -0.195, 0.005), 640, 1250);
  // n6: the washer is held by the magnet (and stays there until n13)
  const waS = C.wa(t); if (t > at("n6") && t < T.cup - 0.1) { const p = place(mc.wa, RUN.wa, waS); if (p.done) mc.wa.visible = false; if (t < end("n6")) { W.MP.cradle.rotation.z = cr(RUN.wa, waS); showSlow(t, at("n6"), end("n6"), C.wa, waS); } }
  H.callout("mag", t, fr("n6", 0.45), end("n6"), W.mechW(MX, P_.mag.yc + 0.006, 0.012), 620, 560);
  // n13: the lever slides, the magnet swings up, the washer drops
  const lev = smooth(clamp((t - T.press) / 0.25)) * (1 - smooth(clamp((t - T.cup) / 0.6)));
  W.MP.lever.position.x = 0.012 * lev; W.MP.mag.position.copy(W.MP.magHome).add(V(-0.004 * lev, 0.018 * lev, 0)); W.MP.mag.rotation.z = 0.35 * lev; W.MP.pawl.rotation.z = 0.25 * lev; W.MP.r2.position.z = -0.014 * lev;
  H.callout("ret", t, at("n13") + 0.3, T.swing - 0.2, W.RET.clone(), 380, 620);
  H.callout("lever", t, T.swing, T.cup - 0.2, W.mechW(0.1, 0.05, 0.01), 360, 560);
  tag(t, at("n13"), T.cup + 1.2, "Jammed? Coin return");
  // the cup collects what was rejected: dime (n3), token (n5), washer (n13), later the copper slug (n11) and the worn quarter (n19)
  if (t > T.cup - 0.15 && t < at("n7")) { for (const [o, i, t0] of [[cupC.d, 0, 0], [cupC.tok, 1, 0], [cupC.wa, 2, T.cup + 0.25]]) inCup(o, i, t0, t); H.callout("cup", t, T.cup + 0.1, end("n13"), CUPP(), 640, 640); }
  // n7: braked by the magnet (live speed graph)
  if (t > at("n7") && t < at("n10")) { const s = C.q(t); showSlow(t, at("n7"), end("n9"), C.q, s); graph(t, win(t, at("n7") + 0.3, fr("n9", 0.25), 0.3, 0.3), RUN.q, s, "US quarter"); }
  tag(t, at("n7"), end("n11"), t < at("n10") ? "Test 4 · Speed" : "Over the knife edge?");
  // n8: the field between the poles, the eddy currents in the coin, the drag
  if (t > at("n8") - 0.1 && t < end("n8")) { const s = C.q(t), o = MC.at(RUN.q, s); fieldL.visible = true;
    fieldL.children.forEach((m, i) => { const ix = Math.floor(i / 3), iy = i % 3; m.position.set(P_.mag.x0 + (ix + 0.5) / 7 * (P_.mag.x1 - P_.mag.x0), P_.mag.yc - 0.008 + iy * 0.008, 0); m.material.opacity = 0.45 + 0.3 * Math.sin(t * 6 + i); });
    const dir = Math.sign(o.vx) || 1; for (const [e, dx] of [[eddyA, 0.0062], [eddyB, -0.0062]]) { e.visible = true; e.position.set(o.x + dx * dir, o.y + 0.001, 0.0011); e.userData.set(t * 3); }
    dragA.visible = true; dragA.position.set(o.x - dir * 0.006, o.y - 0.0, 0.003); dragA.rotation.z = Math.atan2(-o.vy, -o.vx); }
  H.callout("field", t, fr("n8", 0.05), fr("n8", 0.55), W.mechW(P_.mag.x0 + 0.004, P_.mag.yc + 0.006, 0.0), 300, 560);
  { const o = MC.at(RUN.q, C.q(t)); H.callout("eddy", t, fr("n8", 0.3), end("n8"), W.mechW(o.x + 0.0062, o.y, 0.002), 720, 470); H.callout("drag", t, fr("n8", 0.6), end("n8"), W.mechW(o.x - 0.02, o.y + 0.006, 0.003), 300, 1260); }
  // n9: braking per gram, from the sim's constants
  if (t > fr("n9", 0.25) && t < end("n9")) { const kq = MC.Q.kmag * MC.COINS.quarter.st / MC.COINS.quarter.m, kc = MC.Q.kmag * MC.COINS.copper.st / MC.COINS.copper.m;
    const bar = (n, v, c, txt) => `<div style="display:flex;align-items:center;gap:18px;margin:12px 0"><div style="width:250px">${n}</div><div style="flex:1;height:30px;background:#20252c;border-radius:8px;overflow:hidden"><div style="width:${v}%;height:100%;background:${c}"></div></div><div style="width:200px;text-align:right">${txt}</div></div>`;
    $("barsd").innerHTML = `<div style="font-size:24px;color:#9aa6b2;letter-spacing:.1em;margin-bottom:12px">MAGNET BRAKING PER GRAM</div>` + bar("Quarter", kq / 12 * 100 * 0.62, "#7dff9a", `${vAt(RUN.q, QX).toFixed(2)} m/s out`) + bar("Copper slug", kc / 12 * 100 * 0.62, "#ff8a5c", `${vAt(RUN.cu, ET(RUN.cu, "magOut")).toFixed(2)} m/s out`) + bar("Steel washer", 100, "#5fb8ff", "held") + bar("Plastic", 1, "#9aa6b2", "none");
    H.hudShow("bars", win(t, fr("n9", 0.25), end("n9"), 0.3, 0.25)); }
  // n10: over the knife edge (trace of its flight)
  if (t > at("n10") - 0.1 && t < end("n11")) { const s = C.q(t); if (t < at("n11")) { place(mc.q, RUN.q, s); showSlow(t, at("n10"), end("n10"), C.q, s); } trail(trailQ, RUN.q, QX - 0.05, t < at("n11") ? s : QACC + 0.1); trailQ.material.opacity = t < at("n11") ? 0.95 : 0.55; }
  H.callout("knife", t, at("n10") + 0.2, end("n10"), W.mechW(P_.knife[0], P_.knife[1], 0.002), 760, 620);
  H.callout("acc", t, fr("n10", 0.55), end("n10"), W.mechW(P_.knife[0] + 0.03, -0.2, 0.004), 720, 1260);
  if (t > fr("n10", 0.75) && t < end("n10")) { $("markd").innerHTML = '<span style="color:#3dff8c">✓</span>'; H.hudShow("mark", win(t, fr("n10", 0.75), end("n10"), 0.15, 0.2), { top: "420px" }); }
  // n11: the copper slug: braked harder, slower out, falls short (the quarter's path stays as a ghost)
  if (t > at("n11") && t < end("n11")) { const s = C.cu(t); const p = place(mc.cu, RUN.cu, s); if (p.done) mc.cu.visible = false; trail(trailC, RUN.cu, ET(RUN.cu, "magOut") - 0.05, s); showSlow(t, at("n11"), end("n11"), C.cu, s);
    if (s > ET(RUN.cu, "reject") - 0.02) { $("markd").innerHTML = '<span style="color:#ff5a4d">✕</span>'; H.hudShow("mark", 1, { top: "420px" }); }
    graph(t, win(t, at("n11") + 0.2, fr("n11", 0.55), 0.3, 0.3), RUN.cu, s, "copper slug"); }
  // n12: a coin on a string: in past the one-way gate; pulled back, the gate's teeth bite the string
  if (t > at("n12") - 0.1 && t < end("n12")) { const u = clamp((t - at("n12")) / H.L.n12.dur); const din = mj(clamp(u / 0.4)), pull = mj(clamp((u - 0.5) / 0.25));
    const cy = lerp(0.0, -0.022, din) + lerp(0, 0.009, pull), cx = lerp(-0.012, 0.013, clamp(u / 0.2)); rest(mc.str, cx, cy, u * 2);
    W.MP.pawl.rotation.z = u < 0.45 ? 0.55 * Math.sin(clamp(u / 0.3) * PI) : -0.12 * pull;
    const top = V(-0.05, 0.004 + 0.02 * pull, 0), mid = V(0.012, 0.012 - 0.002 * pull, 0), knot = V(cx, cy + 0.0121, 0); setString([top, V(-0.02, 0.003, 0), mid, knot]); strMesh.visible = true; }
  H.callout("pawl", t, fr("n12", 0.15), end("n12"), W.mechW(0.019, 0.016, 0.004), 640, 560);
  // ----- n14–n17: the validator -----
  W.M2.drawScreen(t, t > at("n14") - 1 && t < at("n18") ? "ad" : "ad");
  VQ.visible = VCA.visible = false;
  if (t > T.val - 0.1 && t < at("n18")) {
    const isCa = t > T.ca; const coinV = isCa ? VCA : VQ; coinV.visible = true;
    const t0 = isCa ? T.ca : T.val + 0.4, slow = isCa ? 0.06 : 0.24 / Math.max(0.5, at("n15") - T.val - 0.4); let sv = Math.max(0, (t - t0) * slow);
    if (!isCa && t > at("n15")) sv = Math.min(sv, VCOIL_T + 0.002 * Math.sin(0));   // hold the quarter between the coils while we measure it
    const p = vPos(sv, isCa); coinV.position.set(p[0], p[1], 0); coinV.rotation.set(0, 0, -p[2]);
    // the field: loops round each coil, pulsing (fast field: quick pulses; slow field: slow)
    vField.visible = t > T.val + 0.6 && !(t > at("n16") && t < end("n16")); const fast = t > at("n16") && t < fr("n16", 0.5);
    vField.children.forEach((e) => { const { s, a } = e.userData; const ph = (t * (fast ? 9 : 2.2) + a) % 1; const sc = 0.006 + 0.012 * ph; e.scale.set(sc, sc * 0.6, sc); e.position.set(VP.coil[0], VP.coil[1], s * (0.007 + 0.003 * ph)); e.rotation.set(PI / 2, 0, a, "ZXY"); e.material.opacity = 0.5 * (1 - ph); });
    W.M2.led.material.emissiveIntensity = isCa ? 0 : t > fr("n15", 0.6) ? 2.5 : 0; W.M2.gate.rotation.z = !isCa && t > at("n16") ? 0 : 0;
    // read-out: metal, width, thickness (filled as the coin passes the coils)
    if (t > at("n15") && t < end("n15")) { const u = (t - at("n15")) / H.L.n15.dur; const row = (n, v, k) => `<div style="opacity:${k > 0 ? 1 : 0.35}">${n.padEnd(11, " ")}<span style="color:#3dff8c">${k > 0 ? v + " ✓" : "…"}</span></div>`;
      $("readd").innerHTML = row("Metal", "Cu / Cu-Ni", u - 0.2) + row("Width", "24.26 mm", u - 0.45) + row("Thickness", "1.75 mm", u - 0.7); H.hudShow("read", win(t, at("n15") + 0.1, end("n15"), 0.3, 0.25)); }
    if (t > at("n16") && t < end("n16")) { coinV.visible = false; SEC.visible = true; SEC.position.set(VP.coil[0], VP.coil[1], 0); SEC.rotation.set(0, 0, 0);
      const fastK = t < fr("n16", 0.5); const dep = fastK ? 0.0003 : 0.00175 * 0.98;   // 1 MHz: ~0.3 mm; 20 kHz: past the copper core (2 mm in Cu-Ni)
      for (const [g, s] of SEC.userData.glow) { g.scale.set(dep, 1, 1); g.position.z = s * (0.000875 - dep / 2); g.material.opacity = 0.35 + 0.15 * Math.sin(t * (fastK ? 18 : 5)); }
      $("skind").innerHTML = fastK ? `<span style="color:#47e0ff">Fast field · 1 MHz</span><br>reaches ≈ 0.3 mm: just the nickel skin` : `<span style="color:#47e0ff">Slow field · 20 kHz</span><br>reaches ≈ 2 mm: into the copper core`; H.hudShow("skin", win(t, at("n16") + 0.2, end("n16"), 0.3, 0.25)); }
    H.callout("coils", t, T.val + 0.6, fr("n15", 0.2), S2(VP.coil[0], VP.coil[1] + VP.coilR, 0.008), 340, 560);
    H.callout("pcb", t, fr("n15", 0.1), fr("n15", 0.5), S2(0.12, 0.0, -0.009), 760, 520);
    H.callout("cap", t, fr("n16", 0.1), end("n16"), S2(VP.coil[0], VP.coil[1] + 0.006, 0.0008), 760, 560); H.callout("core", t, fr("n16", 0.2), end("n16"), S2(VP.coil[0], VP.coil[1] - 0.004, 0.0), 300, 1250);
    if (t > at("n17")) { // the Canadian quarter: steel inside; its reading lands far outside the window
      const u = clamp((t - at("n17")) / H.L.n17.dur); const pt = (x, y, c, n, k) => `<circle cx="${x}" cy="${y}" r="14" fill="${c}" opacity="${k}"/><text x="${x + 22}" y="${y + 9}" fill="${c}" font-family="M" font-weight="800" font-size="28" opacity="${k}">${n}</text>`;
      $("ssvg").innerHTML = `<text x="40" y="52" fill="#9aa6b2" font-family="M" font-weight="700" font-size="24" letter-spacing="3">COIL READING · TWO FREQUENCIES</text><line x1="80" y1="380" x2="820" y2="380" stroke="#9aa6b2" stroke-width="2"/><line x1="80" y1="80" x2="80" y2="380" stroke="#9aa6b2" stroke-width="2"/>
        <text x="90" y="418" fill="#9aa6b2" font-family="M" font-size="22">fast-field reading →</text><text x="96" y="100" fill="#9aa6b2" font-family="M" font-size="22">slow ↑</text>
        <rect x="230" y="170" width="150" height="110" rx="16" fill="#3dff8c" opacity=".14" stroke="#3dff8c" stroke-width="3"/><text x="232" y="160" fill="#3dff8c" font-family="M" font-weight="700" font-size="22">accept window</text>
        ${pt(300, 222, "#3dff8c", "US quarter", 1)}${pt(640, 120, "#ff5a4d", "Canadian (steel)", clamp(u / 0.35))}`;
      H.hudShow("sig", win(t, at("n17") + 0.15, end("n17"), 0.3, 0.25)); if (u > 0.6) { $("markd").innerHTML = '<span style="color:#ff5a4d">✕</span>'; H.hudShow("mark", win(t, fr("n17", 0.6), end("n17"), 0.15, 0.2), { top: "420px" }); } }
    tag(t, T.val, end("n17"), t < at("n17") ? "Electronic validator" : "Canadian quarter");
  }
  // ----- n18: credit, the spiral turns, the can drops -----
  W.M1.setDisp(t < fr("n18", 0.35) ? "CREDIT" : t < T.vend + 1.2 ? "VEND  B2" : "THANK YOU", t < fr("n18", 0.35) ? "$1.25" : "$1.50", "#7dff9a");
  const B2 = W.M1.canRows.find((r) => r.ri === 1 && r.ci === 1); const spin = mj(clamp((t - T.vend) / 1.2));
  for (const r of W.M1.canRows) { const sp = W.M1.spirals[W.M1.canRows.indexOf(r)]; sp.rotation.z = r === B2 ? -spin * PI * 2 : 0; }
  B2.row.forEach((c, k) => { c.visible = !(k === 0 && t > T.vend + 1.0); c.position.z = -0.12 - W.M1.PITCH * (k + 0.5) + W.M1.PITCH * spin; });
  if (t > T.vend + 1.0 && t < at("mo")) { can.visible = true; const u = t - (T.vend + 1.0), y0 = B2.y + 0.061, yb = 0.13 + 0.035; const fall = Math.min(y0 - yb, 0.5 * 9.81 * u * u);
    can.position.set(B2.x, y0 - fall, -0.075 + Math.min(0.0, -0.0)); can.rotation.set(Math.min(PI / 2, u * 6), 0.3, 0); if (y0 - fall <= yb + 1e-4) { can.rotation.set(PI / 2, 0.3, 0); can.position.y = yb; }
    if (Math.abs(u - Math.sqrt(2 * (y0 - yb) / 9.81)) < 0.02) ev("thud", t); }
  W.M1.flap.rotation.x = 0;
  // ----- n19: a worn, dirty quarter comes back to the cup -----
  if (t > T.worn && t < at("mo")) inCup(cupC.worn, 1, T.worn, t);
  if (t > at("n19") && t < at("mo")) H.callout("cup", t, fr("n19", 0.2), end("n19"), CUPP(), 640, 640);
  if (t > T.worn && t < at("mo")) $("wname").textContent = "";
  // ----- mo: the four tests -----
  if (t > at("mo")) { const items = [["Size", "mo", 0.0], ["Weight", "mo", 0.18], ["Magnet", "mo", 0.36], ["Speed", "mo", 0.54]];
    $("sumd").innerHTML = items.map(([n, k, a]) => `<div style="${pill};opacity:${clamp((t - fr(k, a)) / 0.3)};border-color:#3dff8c">✓ ${n}</div>`).join(""); H.hudShow("sum", win(t, at("mo"), window.DURATION, 0.3, 0.5)); H.hudShow("cred", win(t, fr("mo", 0.5), window.DURATION, 0.5, 0.4)); }
  title(t);
  camera(t, sh);
});
function title(t) { H.title(t, fr("h0", 0.55), at("n1") + 0.2, "1 second", "Real or fake?", 210); }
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
