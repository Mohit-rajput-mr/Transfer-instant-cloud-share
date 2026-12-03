// ACT H–I — control unit, the instruction cycle, slow time and the cache (lines h1–i6). Built on act F's floor plan
// (ALU + MEMORY on the die). A control tower with a quartz clock rises; each tick sends a pulse of light: fetch from
// memory → decode in the control → execute in the ALU → write back. It loops faster and faster (3 billion a second).
// Then time slows to one tick per second: a trip to RAM takes six minutes, to storage days — so a cache rises right
// next to the core. Facts: 3 GHz → 1 tick ≈ 0.33 ns; DRAM ≈ 100–120 ns ≈ 6 min; NVMe ≈ 100 µs ≈ 3.5 days; L1 ≈ 4 cycles.
import { THREE, H, RoundedBoxGeometry } from "./kit/hd.js";
import { R, fmt, countUp } from "./common.js";
import { wire, label, pathOf, floorTex } from "./circuit.js";
import { FPX } from "./actF.js";
const { V, clamp, ease, smooth, out, lerp, win, prog, at, end, look, hudEl, hudShow } = H;
const { FP, O } = FPX;
const WF = (x, y, z) => V(1700 + x, y, z).add(O);

// ------------------------------------------------ control unit with a quartz clock
const CU = new THREE.Group(); CU.position.set(-24, 0, -22); FP.add(CU);
const cuBase = new THREE.Mesh(new RoundedBoxGeometry(15, 3.2, 15, 3, 0.8), new THREE.MeshPhysicalMaterial({ color: 0x232c38, metalness: 1, roughness: 0.26, clearcoat: 0.6 })); cuBase.position.y = 3.6; cuBase.castShadow = true; CU.add(cuBase);
const ring0 = new THREE.Mesh(new THREE.TorusGeometry(5.6, 0.35, 12, 64), new THREE.MeshPhysicalMaterial({ color: 0xd9a441, metalness: 1, roughness: 0.25, emissive: 0xff9a2a, emissiveIntensity: 0.3 })); ring0.rotation.x = Math.PI / 2; ring0.position.y = 5.3; CU.add(ring0);
const xtal = new THREE.Mesh(new THREE.CylinderGeometry(2.0, 2.0, 7, 6), new THREE.MeshPhysicalMaterial({ color: 0xeaf2ff, roughness: 0.04, transmission: 0.9, thickness: 3, ior: 1.54, clearcoat: 1 })); xtal.position.y = 8.6; xtal.castShadow = true; CU.add(xtal);
const tip = new THREE.Mesh(new THREE.ConeGeometry(2.0, 2.2, 6), xtal.material); tip.position.y = 13.2; CU.add(tip);
const core = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 6, 12), new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false })); core.position.y = 8.6; CU.add(core);
const tickRings = Array.from({ length: 6 }, () => { const m = new THREE.Mesh(new THREE.RingGeometry(0.975, 1, 128), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffc070).multiplyScalar(2.2), toneMapped: false, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); m.rotation.x = -Math.PI / 2; m.position.y = 2.4; CU.add(m); return m; });
const cuTag = label(CU, V(0, 17.5, 0), { w: 640, size: 9, font: "900 110px D", color: "#ffffff" });
const cuLight = new THREE.PointLight(0xffb060, 0, 60, 1.6); cuLight.position.y = 9; CU.add(cuLight);
// ------------------------------------------------ cache: SRAM right next to the core (rises in i5)
const CA = new THREE.Group(); CA.position.set(-24, 0, -42); FP.add(CA);
const caCells = new THREE.InstancedMesh(new RoundedBoxGeometry(1.4, 1.4, 1.4, 1, 0.15), new THREE.MeshPhysicalMaterial({ color: 0xffb347, metalness: 0.3, roughness: 0.35, emissive: 0xffa040, emissiveIntensity: 0.5 }), 8 * 8 * 2);
{ const M = new THREE.Matrix4(); let n = 0; for (let a = 0; a < 8; a++) for (let b = 0; b < 8; b++) for (let c = 0; c < 2; c++) { M.makeTranslation((a - 3.5) * 1.6, 2.8 + c * 1.6, (b - 3.5) * 1.6); caCells.setMatrixAt(n++, M); } }
caCells.castShadow = true; CA.add(caCells);
const caTag = label(CA, V(0, 8.5, 0), { w: 512, size: 11, font: "900 110px D", color: "#ffb347" });
// ------------------------------------------------ the board: RAM far away, storage much farther
const pcbTex = floorTex(44); pcbTex.wrapS = pcbTex.wrapT = THREE.RepeatWrapping; pcbTex.repeat.set(2, 14);
const board = new THREE.Mesh(new THREE.PlaneGeometry(700, 4600), new THREE.MeshPhysicalMaterial({ map: pcbTex, color: 0x3d7a6a, roughness: 0.5, metalness: 0.2, clearcoat: 0.4 }));
board.rotation.x = -Math.PI / 2; board.position.set(0, 0.06, -2100); board.receiveShadow = true; FP.add(board);
const chipM = new THREE.MeshPhysicalMaterial({ color: 0x15181d, roughness: 0.45, metalness: 0.2, clearcoat: 0.3 });
function module(z, w, l, n, name, size) {
  const g = new THREE.Group(); g.position.set(-24, 0, z); FP.add(g);
  const pcb = new THREE.Mesh(new RoundedBoxGeometry(w, 1.6, l, 2, 0.4), new THREE.MeshPhysicalMaterial({ color: 0x1f5a48, roughness: 0.5, clearcoat: 0.5 })); pcb.position.y = 0.8; pcb.castShadow = pcb.receiveShadow = true; g.add(pcb);
  for (let i = 0; i < n; i++) { const c = new THREE.Mesh(new RoundedBoxGeometry(w * 0.7, 1.4, l / n * 0.72, 2, 0.2), chipM); c.position.set(0, 2.2, -l / 2 + (i + 0.5) * (l / n)); c.castShadow = true; g.add(c); }
  const tag = label(g, V(0, 6 + size * 0.12, 0), { w: 1024, size, font: "900 110px D", color: "#ffffff" }); tag.name = name;
  return { g, tag };
}
const RAM = module(-480, 34, 140, 8, "RAM", 40), SSD = module(-3400, 120, 260, 4, "STORAGE", 150);
// long buses: decorative copper lanes + one live path each
const laneM = new THREE.MeshPhysicalMaterial({ color: 0xc9824e, metalness: 1, roughness: 0.3 });
for (let k = -4; k <= 4; k++) { const a = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.2, 345), laneM); a.position.set(-24 + k * 1.6, 0.2, -66 - 345 / 2 - 20); FP.add(a); }
for (let k = -4; k <= 4; k++) { const a = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.2, 3150), laneM); a.position.set(-70 + k * 2.4, 0.2, -66 - 3150 / 2 - 60); FP.add(a); }
const toRAM = pathOf([V(-24, 3, -22), V(-24, 3, -60), V(-24, 1.2, -68), V(-24, 1.2, -420)]);
const toSSD = pathOf([V(-24, 3, -22), V(-24, 3, -60), V(-70, 1.2, -74), V(-70, 1.4, -3280), V(-24, 6, -3300)]);
// ------------------------------------------------ instruction-cycle paths on the die (fetch → CU → ALU → write back)
const Y = 3.2;
const wFetch = wire(FP, [V(10, Y, -30), V(10, Y, -22), V(-16.5, Y, -22)], { r: 0.55 });
const wExec = wire(FP, [V(-24, Y, -14.5), V(-24, Y, 16)], { r: 0.55 });
const cyc = pathOf([V(10, Y, -30), V(10, Y, -22), V(-24, Y, -22), V(-24, Y, 30), V(-7, Y, 30), V(10, Y, 30), V(10, Y, -30)]);
const fetchP = pathOf([V(10, Y, -30), V(10, Y, -22), V(-24, Y + 4, -22)]), execP = pathOf([V(-24, Y + 4, -22), V(-24, Y, -14), V(-24, Y + 3, 30)]), writeP = pathOf([V(-24, Y + 3, 30), V(-7, Y, 30), V(10, Y, 30), V(10, Y, 8), V(10, Y, -10)]);
const beadM = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffe2b0).multiplyScalar(5), toneMapped: false, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
const NB = 28; const beads = Array.from({ length: NB }, (_, i) => { const b = new THREE.Mesh(new THREE.SphereGeometry(1.1 * (1 - i / (NB + 4)), 16, 8), beadM.clone()); b.material.opacity = (1 - i / NB) ** 1.5; FP.add(b); return b; });
const bLight = new THREE.PointLight(0xffc080, 0, 40, 1.6); FP.add(bLight);
const motes = new THREE.Points(new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(Array.from({ length: 3 * 900 }, (_, i) => { const r = R(5 + i); return i % 3 === 0 ? (r() - 0.5) * 260 : i % 3 === 1 ? 2 + r() * 40 : -r() * 420 + 40; }), 3)),
  new THREE.PointsMaterial({ color: 0xbfd6ff, size: 0.5, transparent: true, opacity: 0.55, depthWrite: false })); FP.add(motes);

hudEl("stage", `<div id="stT" style="font:800 112px/1 D;color:#fff;text-align:center;text-shadow:0 6px 30px rgba(0,0,0,.6)">Fetch</div><div id="stS" style="font:600 34px/1.4 M;color:#ffb347;text-align:center;letter-spacing:.12em;margin-top:14px"></div>`, { left: "0px", right: "0px", top: "140px" });
hudEl("hz", `<div id="hzN" style="font:800 86px/1 D;color:#fff;text-align:center;text-shadow:0 6px 30px rgba(0,0,0,.6)">0</div><div style="font:600 32px/1.4 M;color:#ffb347;text-align:center;letter-spacing:.22em;margin-top:12px">TICKS EVERY SECOND</div>`, { left: "0px", right: "0px", top: "150px" });
hudEl("sw", `<div style="display:flex;align-items:center;justify-content:center;gap:24px"><div style="width:78px;height:78px;border:8px solid #fff;border-radius:50%;position:relative;box-sizing:border-box"><div id="swH" style="position:absolute;left:50%;bottom:50%;width:7px;height:26px;margin-left:-3.5px;background:#ffb347;border-radius:4px;transform-origin:50% 100%"></div></div><div id="swT" style="font:800 112px/1 D;color:#fff;font-variant-numeric:tabular-nums;text-shadow:0 6px 30px rgba(0,0,0,.6)">0:00</div></div><div id="swS" style="font:600 32px/1.4 M;color:#ffb347;text-align:center;letter-spacing:.18em;margin-top:16px">1 TICK = 1 SECOND</div>`, { left: "0px", right: "0px", top: "140px" });
hudEl("cacheT", `<div style="font:800 120px/1 D;color:#fff;text-align:center;text-shadow:0 0 40px rgba(255,180,80,.5)">Cache</div>`, { left: "0px", right: "0px", top: "150px" });
const sw = (txt, sub, ang) => { H.$("swT").textContent = txt; H.$("swS").textContent = sub; H.$("swH").style.transform = `rotate(${ang}deg)`; };

/** draw the bead trail along a path; pos(i) gives the param 0..1 for trail element i (or null to hide) */
function trail(path, pos, light = 1) { beads.forEach((b, i) => { const u = pos(i); if (u == null || u < 0) { b.visible = false; return; } b.visible = true; b.position.copy(path.getPointAt(clamp(u))); });
  bLight.position.copy(beads[0].position); bLight.intensity = beads[0].visible ? 30 * light : 0; }
/** clock: rings expand from the tower on each tick */
function clock(t, period, on = 1) {
  const k = Math.floor(t / period);
  tickRings.forEach((m, j) => { const tk = (k - j) * period, a = t - tk, life = Math.min(1.6, period * tickRings.length); const s = a / life;
    m.visible = on > 0 && s >= 0 && s < 1; m.scale.setScalar(2 + s * 26); m.material.opacity = (1 - s) ** 2 * on; });
  const f = Math.exp(-((t % period) / Math.min(0.15, period * 0.4))); core.material.color.setScalar(0.6 + 3.5 * f * on); cuLight.intensity = 10 + 30 * f * on; ring0.material.emissiveIntensity = 0.3 + 1.5 * f * on;
}
function base(t, cache = 0) {
  FPX.floorPlan(t, 0, 0); FPX.busW.set(0, 0, t); cuTag.set("CONTROL"); RAM.tag.set(RAM.tag.name); SSD.tag.set(SSD.tag.name); caTag.set("CACHE", "#ffb347", 0); CA.scale.set(1, Math.max(0.001, cache), 1); CA.visible = cache > 0.001;
  wFetch.set(0, 0, t); wExec.set(0, 0, t); trail(cyc, () => null); motes.visible = false; CU.visible = true; RAM.g.visible = SSD.g.visible = board.visible = true; H.cam.far = 9000; H.cam.updateProjectionMatrix();
}
/** h1: the control unit rises between ALU and memory; its clock starts ticking */
function control(t, ta, tb) {
  base(t); const r = out(prog(t, ta, ta + 1.2)); CU.position.y = lerp(-16, 0, r); CU.visible = true;
  clock(t, 0.6, smooth(prog(t, ta + 1.0, ta + 1.4)));
  const u = ease(prog(t, ta, tb));
  look(WF(lerp(-60, -52, u), lerp(46, 40, u), lerp(10, 2, u)), WF(-22, lerp(4, 7, u), -20), 44);
}
const STAGES = [["Fetch", "ADD R1, R2"], ["Decode", "→ ALU: ADD"], ["Execute", "5 + 3 = 8"], ["Write back", "8 → 0x2F"]];
/** h2: one full cycle, slowly, each stage named */
function cycle(t, ta, tb) {
  base(t); CU.position.y = 0; clock(t, 0.9);
  const d = H.L.h2.dur, t0 = at("h2"), m = [t0 + d * 0.16, t0 + d * 0.38, t0 + d * 0.52, t0 + d * 0.76, t0 + d * 1.0];
  let k = -1; m.forEach((x, i) => { if (t >= x && i < 4) k = i; });
  const f = (s, e) => clamp((t - s) / (e - s));
  if (k === 0) { wFetch.set(f(m[0], m[0] + 0.7), 1, t); trail(fetchP, (i) => f(m[0], m[0] + 1.1) - i * 0.012); }
  else if (k === 1) { wFetch.set(1, 1 - f(m[1], m[1] + 0.4), t); trail(fetchP, (i) => (i < 6 ? 1 - i * 0.002 : null), 1.2); core.material.color.setScalar(4); }
  else if (k === 2) { wExec.set(f(m[2], m[2] + 0.6), 1, t); trail(execP, (i) => f(m[2], m[2] + 0.9) - i * 0.012); FPX.aluGlowM.emissiveIntensity = 0.6 + 1.6 * f(m[2] + 0.8, m[2] + 1.0) * (1 - f(m[2] + 1.6, m[2] + 2.0)); }
  else if (k === 3) { wExec.set(1, 1 - f(m[3], m[3] + 0.3), t); FPX.busW.set(f(m[3], m[3] + 0.8), 1, t); trail(writeP, (i) => f(m[3], m[3] + 1.4) - i * 0.012); }
  if (k >= 0) { hudShow("stage", 1); H.$("stT").textContent = STAGES[k][0]; H.$("stS").textContent = STAGES[k][1]; }
  const u = ease(prog(t, ta, tb));
  look(WF(lerp(-56, 40, u), lerp(80, 96, u), lerp(70, 86, u)), WF(lerp(-12, -8, u), 0, lerp(-4, 0, u)), 44);
}
/** h3: again and again — faster until it's a ring of light; 3,000,000,000 ticks a second */
const phaseAt = (t, t0) => { const x = Math.max(0, t - t0); return x * 0.7 + Math.expm1(x * 1.35) * 0.35; };
function again(t, ta, tb) {
  base(t); CU.position.y = 0;
  const ph = phaseAt(t, ta), rate = 0.7 + Math.exp((t - ta) * 1.35) * 0.47;
  clock(t, Math.max(0.03, 0.9 / rate)); FPX.aluGlowM.emissiveIntensity = 0.6 + Math.min(1.4, rate * 0.08);
  const spread = Math.min(0.035, 0.006 + rate * 0.0012); trail(cyc, (i) => (ph - i * spread) % 1);
  wFetch.set(1, clamp(rate / 8), t); wExec.set(1, clamp(rate / 8), t); FPX.busW.set(1, clamp(rate / 8), t);
  const k = Math.floor(((ph % 1) + 1) % 1 * 4); hudShow("stage", 1 - smooth(prog(t, at("h3") + H.L.h3.dur * 0.55, at("h3") + H.L.h3.dur * 0.62))); H.$("stT").textContent = STAGES[k][0]; H.$("stS").textContent = "";
  const tc = at("h3") + H.L.h3.dur * 0.6; hudShow("hz", win(t, tc, tb + 0.3, 0.25, 0.2)); H.$("hzN").textContent = fmt(countUp(t, tc, tc + 1.4, 3_000_000_000));
  const u = ease(prog(t, ta, tb));
  look(WF(lerp(40, 10, u), lerp(96, 140, u), lerp(86, 120, u)), WF(-8, 0, 0), 44);
}
/** i1: the core is a blur of light; out on the board everything hangs still */
function blur(t, ta, tb) {
  base(t); CU.position.y = 0; motes.visible = true; clock(t, 0.03);
  trail(cyc, (i) => ((t * 23 - i * 0.035) % 1 + 1) % 1); wFetch.set(1, 1, t); wExec.set(1, 1, t); FPX.busW.set(1, 1, t); FPX.aluGlowM.emissiveIntensity = 2.0;
  const u = ease(prog(t, ta, tb));
  look(WF(lerp(10, 60, u), lerp(140, 70, u), lerp(120, 150, u)), WF(lerp(-8, -20, u), 0, lerp(0, -90, u)), lerp(44, 40, u));
}
/** i2: slow time down until one tick takes one second */
function slow(t, ta, tb) {
  base(t); CU.position.y = 0; motes.visible = true;
  const s = smooth(prog(t, ta, ta + 2.2)), rate = Math.exp(lerp(Math.log(23), Math.log(0.25), s));
  const ph = ta * 23 + (t - ta) * lerp(23, 0.25, s) * 0.5; trail(cyc, (i) => ((ph - i * lerp(0.035, 0.004, s)) % 1 + 1) % 1);
  clock(t, lerp(0.03, 1.0, s)); FPX.aluGlowM.emissiveIntensity = lerp(2, 0.6, s);
  const tsw = ta + 2.0; hudShow("sw", win(t, tsw, tb + 0.4, 0.25, 0.2)); const sec = Math.max(0, Math.floor(t - tsw)); sw(`0:0${Math.min(9, sec)}`, "1 TICK = 1 SECOND", sec * 6);
  const u = ease(prog(t, ta, tb));
  look(WF(lerp(60, -6, u), lerp(70, 64, u), lerp(150, 40, u)), WF(lerp(-20, -24, u), 0, lerp(-90, -30, u)), 42);
}
/** i3: one trip to RAM — the pulse crawls down the bus; the stopwatch runs to six minutes */
function ram(t, ta, tb) {
  base(t); CU.position.y = 0; clock(t, 1.0, 0.6); motes.visible = true;
  const u = prog(t, ta + 0.2, tb - 0.3), e = ease(u);
  const L = toRAM; trail(L, (i) => e - i * 0.0018);
  const secs = Math.round(e * 360); sw(`${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, "0")}`, "GRABBING A NUMBER FROM RAM", secs * 6); hudShow("sw", 1);
  const p = L.getPointAt(clamp(e));
  look(WF(p.x + lerp(40, 70, e), lerp(40, 90, e), p.z + lerp(50, 140, e)), WF(p.x, 0, p.z - lerp(10, 40, e)), 44);
}
/** i4: storage is so far away it takes days */
function storage(t, ta, tb) {
  base(t); CU.position.y = 0; clock(t, 1.0, 0.6);
  const u = prog(t, ta, tb + 0.4), e = ease(u);
  trail(toSSD, (i) => e * 0.97 - i * 0.0008);
  const day = 1 + Math.floor(e * 3.0); sw(`Day ${Math.min(day, 3)}`, "GRABBING ONE FROM STORAGE", e * 360 * 3); H.$("swT").textContent = `Day ${Math.min(day, 3)}`; hudShow("sw", 1);
  const p = toSSD.getPointAt(clamp(e * 0.97));
  look(WF(p.x + lerp(70, 160, e), lerp(110, 520, e), p.z + lerp(160, 520, e)), WF(p.x, 0, p.z - lerp(120, 700, e)), 44);
}
/** i5–i6: the cache rises right next to the core; a round trip takes seconds */
function cache(t, ta, tb, title) {
  const r = title ? 1 : out(prog(t, at("i5") + H.L.i5.dur * 0.3, at("i5") + H.L.i5.dur * 0.42));
  base(t, r); CU.position.y = 0; clock(t, 1.0); FPX.tagMEM.set("MEMORY", "#fff", 0); FPX.tagALU.set("ALU", "#ffb347", 0);
  const hop = pathOf([V(-24, 6, -24), V(-24, 5, -38), V(-24, 7, -42), V(-24, 5, -38), V(-24, 6, -24)]);
  const t0 = at("i5") + H.L.i5.dur * 0.55;
  if (!title && t > t0) { const e = clamp((t - t0) / 4.0); trail(hop, (i) => e - i * 0.006); const s = Math.floor(e * 4); sw(`0:0${s}`, "GRABBING FROM CACHE", s * 6); hudShow("sw", win(t, t0, tb, 0.2, 0.2)); }
  else if (!title) { sw("0:00", "", 0); }
  if (title) { hudShow("cacheT", win(t, ta + 0.1, tb + 0.4, 0.2, 0.2)); caCells.material.emissiveIntensity = 0.5 + 0.8 * smooth(prog(t, ta, ta + 0.4)); } else caCells.material.emissiveIntensity = 0.5;
  const u = ease(prog(t, at("i5") - 0.1, end("i6")));
  look(WF(lerp(-90, -64, u), lerp(60, 44, u), lerp(-10, -60, u)), WF(-24, 3, lerp(-28, -36, u)), 42);
}
export const ACT_H = { groups: [], control, cycle, again, blur, slow, ram, storage, cache: (t, a, b) => cache(t, a, b, false), cacheT: (t, a, b) => cache(t, a, b, true),
  hideCU: () => { CU.visible = false; CA.visible = false; RAM.g.visible = SSD.g.visible = board.visible = false; motes.visible = false; trail(cyc, () => null); } };
