// ENGINE LAB · USA — 18 engines from 1 to 36 cylinders (American cars, trucks, planes, a locomotive, a tank), each from idle
// to redline, no voice. The picture and the sound share one clock:
// rpm(t) per engine → the true crank angle drives the synthesised exhaust pulses (sfx), a slowed copy of it drives the
// pistons (a 9,000 rpm crank turns 150×/s; at 30 fps it is shown at 1/22 speed with motion-blur sub-frames).
// Vehicle photos: Wikimedia Commons (cars/CREDITS.md), shown small with a credit. Not affiliated with any maker.
import { THREE, H } from "./kit/hd.js";
import { buildEngine, ENGINES, ORDER } from "./engines.js";
const { V, clamp, ease, smooth, out, back, lerp, win, prog, at, move, look, hudEl, hudShow } = H;
const scene = H.scene;
const CRED = await (await fetch("cars/credits.json")).json();
const SND = await (await fetch("sounds/hud.json")).json();   // real recording of this vehicle (sounds/CREDITS.md)

// ---------------------------------------------------------------- timeline: REAL recordings (realsound.py → sync.json + score.wav)
// owner 2026-12-04: "the exact sound of each vehicle" + "sync each fire beat with each piston". Every section is a real
// recording of that vehicle; realsound.py found every combustion bang in it. Bang k of a section = the k-th firing event of the
// engine (firing angles in order), so the crank angle is pinned to θ_k at the instant of bang k and moves linearly between
// bangs: cylinder k lights on the first frame after its bang is heard. Before the first bang (starter) and after the last
// one (lift-off) nothing fires; the pops at the end ("ta-ta-ta") light the exhaust flames.
window.FADEIN = 0;
const SY = await (await fetch("sync.json")).json();
export const INTRO = 2.6, N = ORDER.length, TF = SY.TF, FIN = SY.FIN;
const bsearch = (B, u) => { let lo = 0, hi = B.length - 1; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (B[m] <= u) lo = m; else hi = m - 1; } return lo; };
const SG = SY.segs.map((s, i) => { const d = ENGINES[ORDER[i]], C = d.cycle ?? 720, F = d.cyl.filter((c) => !c.shared).map((c) => c.fire).sort((a, b) => a - b), n = F.length, B = s.bangs;
  const TH = B.map((_, k) => Math.floor(k / n) * C + F[k % n] + 0.01), perRev = n / (C / 360), K = B.length;
  const raw = []; for (let q = 0; q <= Math.ceil(s.len * 100); q++) { const u = q / 100; let r;
    if (u < B[0]) r = s.fire[0] > 0.3 ? 180 : null; else if (u > B[K - 1]) r = null;
    else { const k = bsearch(B, u), k0 = Math.max(0, k - n), k1 = Math.min(K - 1, k + n); r = (k1 - k0) / (B[k1] - B[k0]) / perRev * 60; }
    raw.push(r); }
  for (let q = 0; q < raw.length; q++) if (raw[q] === null) raw[q] = q > 0 && raw[q - 1] !== null ? raw[q - 1] * Math.exp(-0.01 / 1.1) : null;   // coast down after the last bang
  const first = raw.find((r) => r !== null) ?? d.idle; for (let q = 0; q < raw.length; q++) if (raw[q] === null) raw[q] = first;
  const rpm = raw.map((_, q) => { let sum = 0, c = 0; for (let j = Math.max(0, q - 8); j <= Math.min(raw.length - 1, q + 8); j++) { sum += raw[j]; c++; } return sum / c; });
  // heat (exhaust glow) and turntable angle, integrated once at 100 Hz
  const heat = [], turn = []; let h = 0, tr = 0; for (let q = 0; q < rpm.length; q++) { const rn = clamp((rpm[q] - d.idle) / (d.redline - d.idle)); h += (0.55 * (rn > 0.3 ? 1 : 0.15) * rn * rn - 0.28 * h) * 0.01; tr += (0.10 + 0.55 * rn) * 0.01; heat.push(clamp(h * 1.6)); turn.push(tr); }
  return { ...s, d, C, n, TH, K, rpm, heat, turn }; });
const at100 = (arr, u) => { const q = clamp(u * 100, 0, arr.length - 1), i0 = Math.floor(q), i1 = Math.min(arr.length - 1, i0 + 1); return arr[i0] + (arr[i1] - arr[i0]) * (q - i0); };
export function rpmAt(S, u) { return at100(S.rpm, u); }
// crank angle (deg) at u seconds into section S: pinned to the bangs
function thetaAt(S, u) { const B = S.bangs, TH = S.TH, K = S.K, n = Math.min(K - 1, S.n);
  if (u <= B[0]) { const r = S.fire[0] > 0.3 ? 1080 : (TH[n] - TH[0]) / (B[n] - B[0]); return TH[0] - 0.02 - (B[0] - u) * r; }   // starter: 180 rpm, no sparks
  if (u >= B[K - 1]) { const k0 = Math.max(0, K - 1 - S.n), r = (TH[K - 1] - TH[k0]) / (B[K - 1] - B[k0]), tau = 1.1; return TH[K - 1] + r * tau * (1 - Math.exp(-(u - B[K - 1]) / tau)); }
  const k = bsearch(B, u); return TH[k] + (TH[k + 1] - TH[k]) * (u - B[k]) / (B[k + 1] - B[k]); }
const firing = (S, u) => u >= S.bangs[0] - 1e-3 && u <= S.bangs[S.K - 1] + 0.02;
// exhaust flame: every pop flares in 1 frame and dies in ~70 ms
function flameAt(S, u) { let v = 0, k = 0; for (const p of S.pops) if (u >= p - 0.004) { const x = Math.exp(-(u - p) / 0.07); if (x > v) { v = x; k = p; } } return [v < 0.03 ? 0 : v, k]; }

// ---------------------------------------------------------------- set: a dark blue lab, glossy floor with a fine grid
H.floor.visible = false; H.backdrop.material.uniforms.top.value.set(0x121318); H.backdrop.material.uniforms.bot.value.set(0x030304); H.backdrop.material.uniforms.hl.value.set(0x1d1a22);   /* USA edition: graphite, not blue */   // darker: the engine is the only bright thing
// USA edition (owner 2026-12-04: "slightly new background, less raster"): no grid — polished black steel with a soft spot pool
// and thin turntable rings, so the new film reads as new at a glance
const floorTex = H.canvasTex(1024, 1024, (g, w, h) => { const r0 = g.createRadialGradient(512, 512, 0, 512, 512, 512); r0.addColorStop(0, "#2a2a31"); r0.addColorStop(0.45, "#141418"); r0.addColorStop(1, "#08080a"); g.fillStyle = r0; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 2600; i++) { const a = Math.random() * Math.PI * 2, rr = Math.random() * 512, l = 6 + Math.random() * 30; g.strokeStyle = `rgba(255,255,255,${0.012 + Math.random() * 0.02})`; g.lineWidth = 1; g.beginPath(); g.arc(512, 512, rr, a, a + l / Math.max(rr, 40)); g.stroke(); }   /* brushed, turned metal */
  for (const [rr, c] of [[150, "rgba(255,70,60,.35)"], [156, "rgba(255,255,255,.10)"], [300, "rgba(80,140,255,.22)"], [306, "rgba(255,255,255,.06)"]]) { g.strokeStyle = c; g.lineWidth = 2; g.beginPath(); g.arc(512, 512, rr, 0, Math.PI * 2); g.stroke(); } });
/* one turntable texture, not tiled */
const floor = new THREE.Mesh(new THREE.CircleGeometry(2.4, 96), new THREE.MeshPhysicalMaterial({ map: floorTex, roughness: 0.22, metalness: 0.2, clearcoat: 1, clearcoatRoughness: 0.08 })); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
floor.material.userData.studio = true;   // keep the studio soft-box reflections OFF the floor: from the front angles they lit the whole lower frame white
scene.fog = new THREE.FogExp2(0x060607, 0.16);
H.key.color.set(0xf2f6ff); H.key.intensity = 3.0; H.key.position.set(1.5, 3.5, 2.2); H.key.target.position.set(0, 0.5, 0);
Object.assign(H.key.shadow.camera, { left: -1.5, right: 1.5, top: 1.5, bottom: -1.5, near: 0.5, far: 8 }); H.key.shadow.camera.updateProjectionMatrix(); H.key.shadow.bias = -0.0005; H.key.shadow.normalBias = 0.01;
H.rimA.color.set(0x4d8dff); H.rimA.intensity = 1.25; H.rimA.position.set(-3, 2, -2); H.rimB.color.set(0xff4a3c); H.rimB.intensity = 1.1; H.rimB.position.set(3, 1.2, -2.5);
H.hemi.intensity = 0.35; H.envK.value = 0.4; H.bloom.strength = 0.18; H.bloom.threshold = 0.95;
// a soft blue "hot zone" under the engine
const glow = new THREE.Mesh(new THREE.CircleGeometry(0.9, 48), new THREE.MeshBasicMaterial({ map: H.canvasTex(256, 256, (g, w, h) => { const r = g.createRadialGradient(128, 128, 0, 128, 128, 128); r.addColorStop(0, "rgba(255,190,140,0.14)"); r.addColorStop(1, "rgba(255,190,140,0)"); g.fillStyle = r; g.fillRect(0, 0, w, h); }), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); glow.rotation.x = -Math.PI / 2; glow.position.y = 0.002; scene.add(glow);

// ---------------------------------------------------------------- engines, centred and scaled to a common size
const ENG = ORDER.map((k) => { const d = ENGINES[k]; const e = buildEngine(d); const holder = new THREE.Group(); holder.add(e); scene.add(holder); holder.visible = false;
  e.update(0, 0, 0); e.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(e), s = b.getSize(V(0, 0, 0)), c = b.getCenter(V(0, 0, 0));
  const k2 = 0.56 / Math.max(s.x, s.y * 1.1, s.z); e.scale.setScalar(k2); e.position.set(-c.x * k2, -c.y * k2, -c.z * k2);   // centred on its own bounding box: the holder sits at the frame centre
  holder.userData = { key: k, def: d, e, size: s.clone().multiplyScalar(k2) }; return holder; });

// ---------------------------------------------------------------- HUD
const C = { ink: "#f2f2f4", dim: "#9a9aa6", amber: "#ffb347", red: "#ff4a3a", blue: "#5b9bff" };
hudEl("top", `<div style="width:${H.W - 120}px;display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid rgba(220,220,235,.18);padding-bottom:18px">
  <div style="font:800 30px M;letter-spacing:.14em;color:${C.ink}"><span style="display:inline-block;width:6px;height:30px;background:${C.amber};vertical-align:-5px;margin-right:16px"></span>ENGINE LAB <span style="color:#ff4a3a">USA</span></div>
  <div id="cnt" style="font:600 28px M;letter-spacing:.12em;color:${C.dim}"></div></div>`, { left: "60px", top: "70px" });
hudEl("name", `<div style="width:${H.W}px;text-align:center"><div style="font:600 26px M;letter-spacing:.3em;color:${C.dim}">1 → 18 CYLINDERS · REAL RECORDINGS</div>
  <div id="nm" style="font:900 104px/1.05 D;white-space:nowrap;letter-spacing:.02em;color:${C.ink};margin-top:16px;text-shadow:0 6px 30px rgba(0,0,0,.6)"></div>
  <div id="sp" style="font:700 26px M;letter-spacing:.16em;color:${C.dim};margin-top:12px"></div>
  <div id="ln" style="font:500 34px M;color:${C.ink};margin-top:12px"></div></div>`, { left: "0px", top: "150px" });
hudEl("rev", `<div style="width:${H.W - 220}px"><div style="display:flex;justify-content:space-between;font:700 24px M;letter-spacing:.16em;color:${C.dim}"><span>REAL SPEED · EVERY FLASH = A BANG</span><span id="rpm" style="color:${C.ink};font:800 34px M"></span></div>
  <div id="bar" style="display:flex;gap:6px;margin-top:12px">${Array.from({ length: 36 }, () => '<i style="flex:1;height:16px;border-radius:3px;background:#2a2a33"></i>').join("")}</div>
  <div style="display:flex;justify-content:space-between;font:600 20px M;color:${C.dim};margin-top:8px"><span>IDLE</span><span id="red">REDLINE</span></div></div>`, { left: "110px", top: "520px" });
hudEl("car", `<div style="display:flex;gap:22px;align-items:flex-end"><div style="width:380px;height:250px;border-radius:18px;overflow:hidden;border:2px solid rgba(220,220,235,.35);box-shadow:0 10px 40px rgba(0,0,0,.6);background:#000"><img id="carimg" style="width:100%;height:100%;object-fit:cover"/></div>
  <div style="padding-bottom:6px"><div style="font:600 20px M;letter-spacing:.2em;color:${C.dim}">FOUND IN</div><div id="carname" style="font:800 34px M;color:${C.ink};margin-top:8px;max-width:520px"></div><div id="credit" style="font:500 15px M;color:${C.dim};margin-top:12px;max-width:520px;opacity:.8"></div></div></div>`, { left: "60px", top: "1430px" });
hudEl("fire", `<div style="text-align:right"><div style="font:600 20px M;letter-spacing:.2em;color:${C.dim}">FIRING</div><div id="dots" style="display:flex;flex-wrap:wrap;gap:8px;justify-content:flex-end;max-width:300px;margin-top:10px"></div></div>`, { left: `${H.W - 360}px`, top: "1300px" });
hudEl("prog", `<div style="width:${H.W - 120}px;display:flex;gap:8px">${Array.from({ length: N }, (_, i) => `<i id="pg${i}" style="flex:1;height:5px;border-radius:3px;background:#2a2a33"></i>`).join("")}</div>
  <div style="width:${H.W - 120}px;display:flex;justify-content:space-between;margin-top:22px;font:700 26px M;letter-spacing:.1em"><span style="color:${C.ink}">@orbitransfer</span><span style="color:${C.dim}">NOT AFFILIATED WITH ANY MAKER</span></div>`, { left: "60px", top: "1760px" });
const imgs = {}; for (const k of ORDER) { const im = new Image(); im.src = CRED[k].file; imgs[k] = im; }
await Promise.all(Object.values(imgs).map((im) => (im.complete ? 0 : new Promise((r) => { im.onload = im.onerror = r; }))));
H.$("sub").style.display = "none";
function carCard(e, k, dx) { hudShow("car", k, { transform: `translateX(${dx}px)` }); const cr = CRED[e.key]; const im = H.$("carimg"); if (im.getAttribute("src") !== cr.file) im.setAttribute("src", cr.file);
  H.$("carname").textContent = cr.car; H.$("credit").textContent = `Photo: ${cr.author || "public domain"} · ${cr.license} · Wikimedia Commons · Sound: ${SND[e.key]} · Freesound`; }
function hud(t, i, e, rpm, u) { const d = e.def, S = SG[i]; const k = win(t, Math.max(S.start + 0.15, i === 0 ? INTRO : 0), S.start + S.len - 0.1, 0.35, 0.3);
  hudShow("top", 1); H.$("cnt").textContent = `${String(i + 1).padStart(2, "0")} / ${N}`;
  hudShow("name", k, { transform: `translateY(${(1 - out(prog(u, 0.15, 0.6))) * 18}px)` }); H.$("nm").textContent = d.name; H.$("nm").style.fontSize = Math.min(104, Math.floor(1300 / d.name.length)) + "px"; H.$("sp").textContent = d.spec; H.$("ln").textContent = d.line;
  hudShow("rev", k); const f = clamp((rpm - d.idle * 0.9) / (d.redline - d.idle * 0.9)); const n = Math.round(f * 36);
  [...H.$("bar").children].forEach((el, j) => { el.style.background = j < n ? (j > 31 ? C.red : j > 24 ? C.amber : C.blue) : "#2a2a33"; el.style.boxShadow = j < n ? `0 0 12px ${j > 31 ? C.red : j > 24 ? C.amber : C.blue}` : "none"; });
  H.$("rpm").textContent = `${Math.round(rpm / 10) * 10} RPM`; H.$("red").textContent = `${(d.redline / 1000).toFixed(1)}K`;
  // the first engine's photo is on screen from the first frame (owner 2026-12-03); later ones slide in with their section
  carCard(e, i === 0 ? win(t, 0, S.start + S.len - 0.1, 0.01, 0.3) : k, i === 0 ? 0 : (1 - out(prog(u, 0.3, 0.9))) * -40);
  hudShow("prog", 1); for (let j = 0; j < N; j++) H.$("pg" + j).style.background = j < i ? "#8a8a98" : j === i ? C.amber : "#2a2a33"; }
function dots(e, th, on = true) { const d = e.def, cyc = d.cycle ?? 720, el = H.$("dots"); if (el.childElementCount !== d.cyl.length) el.innerHTML = d.cyl.map(() => `<i style="width:${d.cyl.length > 20 ? 12 : 18}px;height:${d.cyl.length > 20 ? 12 : 18}px;border-radius:50%;background:#2a2a33;display:inline-block"></i>`).join("");
  d.cyl.forEach((c, j) => { const dir = (d.cranks?.[c.crank ?? 0]?.dir) ?? 1; const pp = (((dir * th - c.fire) % cyc) + cyc) % cyc; const lit = on && pp < 70; el.children[j].style.background = lit ? C.amber : "#2a2a33"; el.children[j].style.boxShadow = lit ? `0 0 14px ${C.amber}` : "none"; }); }

// ---------------------------------------------------------------- shots
H.frame("", async (t) => {
  ENG.forEach((h) => (h.visible = false)); H.cam.near = 0.02; H.cam.far = 60; H.cam.updateProjectionMatrix(); H.bokeh.enabled = false;
  for (const id of ["name", "rev", "car", "fire", "prog", "top"]) H.$("h_" + id).style.opacity = 0;
  if (t >= TF) { // finale: every engine at once, each replaying the loudest stretch of its own recording (its bangs still in sync)
    const k = prog(t, TF, TF + FIN); ENG.forEach((h, j) => { h.visible = true; const row = Math.floor(j / 3), col = j % 3; h.position.set((col - 1) * 0.7, 0.3, (row - 1.5) * 0.66); h.rotation.y = -0.6; h.scale.setScalar(0.95);
      const S = SG[j], u = SY.finale[S.key] + (t - TF); const th = thetaAt(S, u), thp = thetaAt(S, u - 1 / H.fps); h.userData.e.setFlame(0); h.userData.e.update(th, 1, at100(S.heat, u), thp, firing(S, u)); });
    look(V(Math.sin(-0.15 + k * 0.3) * 4.2, lerp(3.4, 4.0, k), Math.cos(-0.15 + k * 0.3) * 4.2), V(0, 0.1, -0.1), 44); glow.scale.setScalar(3);
    hudShow("top", 1); H.$("cnt").textContent = `${N} / ${N}`; hudShow("name", win(t, TF + 0.3, TF + FIN, 0.4, 0.5)); H.$("nm").textContent = `ALL ${N}`; H.$("nm").style.fontSize = "104px"; H.$("sp").textContent = "REAL RECORDINGS · EVERY FLASH = A REAL BANG"; H.$("ln").textContent = "Which one would you build?";
    hudShow("prog", 1); for (let j = 0; j < N; j++) H.$("pg" + j).style.background = "#8a8a98";
    return; }
  glow.scale.setScalar(1);
  let i = 0; while (i < N - 1 && t >= SG[i + 1].start) i++;
  const S = SG[i], u = t - S.start, L = S.len;
  const h = ENG[i], e = h.userData, d = e.def; h.visible = true; h.position.set(0, 0, 0); h.scale.setScalar(1);
  // in/out: the engine pops up at the start of its section and shrinks away at the end
  const inK = i === 0 ? out(prog(t, 0.0, 0.6)) : out(clamp(u / 0.6)); const outK = clamp((u - (L - 0.4)) / 0.4);
  h.position.y = 0.42; h.scale.setScalar(Math.max(0.001, back(Math.min(1, inK)) * (1 - ease(outK))));
  h.rotation.y = -0.9 + at100(S.turn, u);
  const rpm = rpmAt(S, u), heat = at100(S.heat, u), load = clamp((rpm - d.idle) / (d.redline - d.idle) * 1.4 + 0.2);
  const th = thetaAt(S, u), thPrev = thetaAt(S, u - 1 / H.fps);
  const [fv, fk] = flameAt(S, u); e.e.setFlame(fv, fk);
  const since = e.e.update(th, load, heat, thPrev, firing(S, u));
  // every bang kicks the engine on its mounts (torque reaction); every pop too
  { const kick = (firing(S, u) ? Math.exp(-since / 0.035) * lerp(1, 0.35, heat) : 0) + fv * 0.8; h.position.y += kick * 0.006; h.rotation.z = kick * 0.012 * (Math.sin(th * 0.01) > 0 ? 1 : -1); }
  // camera: a slow 3/4 orbit; radials get a more frontal view (their layout is round)
  const front = /radial/.test(e.key); const a = front ? 1.2 : 0.35, R = 1.62 - heat * 0.08;
  const shake = heat > 0.85 ? (Math.sin(t * 91) + Math.sin(t * 57)) * 0.0025 : 0;
  look(V(Math.sin(a) * R + shake, 0.78 + shake, Math.cos(a) * R), V(0, 0.47, 0), 42);
  if (t >= INTRO || i > 0) { hud(t, i, e, rpm, u); hudShow("fire", win(u, 0.4, L - 0.2, 0.3, 0.3)); dots(e, th, firing(S, u)); }
  else { carCard(e, 1, 0); hudShow("top", prog(t, 0.2, 1.2)); H.$("cnt").textContent = ""; hudShow("name", win(t, 0.3, INTRO - 0.1, 0.4, 0.3)); H.$("nm").textContent = `1 → ${ENGINES[ORDER[N - 1]].cyl.length} CYLINDERS`; H.$("nm").style.fontSize = "84px"; H.$("sp").textContent = `${N} AMERICAN ENGINES · REAL RECORDINGS`; H.$("ln").textContent = "Turn the sound up."; }
  H.grade.uniforms.uVig.value = 0.38;
});
await H.ready();
