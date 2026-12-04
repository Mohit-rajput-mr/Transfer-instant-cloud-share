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

// ---------------------------------------------------------------- timeline (shared with engine_sfx.py: keep in sync)
// first frame is already the full scene with the Royal Enfield photo: no fade from black (owner 2026-12-03)
window.FADEIN = 0;
export const T0 = 2.6, SEG = 7.64, N = ORDER.length, TF = T0 + N * SEG, FIN = 7.0;      // intro, per engine, finale (18 engines → 2:30)
export const Q = SEG / 8.6;   // the rev curve was drawn for an 8.6 s segment: every time in it scales by Q
// rpm over one segment (u = seconds into it): idle, a blip, the full pull to the limiter, lift-off back to idle
export function rpmAt(e, u) { const I = e.idle, Rl = e.redline; u /= Q;
  if (u < 2.2) return I * (1 + 0.03 * Math.sin(u * 7));
  if (u < 2.75) { const k = (u - 2.2) / 0.55; return I + (Rl * 0.55 - I) * Math.sin(Math.PI * Math.min(1, k)) ** 0.7; }
  if (u < 6.75) { const k = (u - 2.75) / 4.0; return I + (Rl - I) * (1 - Math.pow(1 - k, 1.8)) * (0.9 + 0.1 * k); }
  if (u < 7.3) return Rl * (0.985 + 0.015 * Math.sin(u * 60));                       // on the limiter
  const k = (u - 7.3) / 1.3; return I + (Rl - I) * Math.exp(-k * 3.2); }
// ONE CLOCK for picture and sound (owner: "every spark = one tap, synced"). The engines run in slow motion: film rpm goes from
// FILM_IDLE to FILM_RED (2-strokes fire every turn: half the crank speed), the same shape as the real curve. At FILM_RED each
// cylinder fires ~10×/s (one spark every 3 frames), so every spark is seen and heard. engine_sfx.py uses the SAME functions.
// REAL SPEED (owner 2026-12-02: "don't slow the sound, make the pistons fast"): the picture's crank turns at the real rpm.
export function filmRpm(e, u) { return rpmAt(e, u); }
// visual crank angle: integrate rpm (deg) from the segment start (deterministic: any frame on its own)
// θ(u) in degrees: rectangle rule at 1 ms — engine_sfx.py integrates exactly the same way
function thetaVis(e, u) { if (u < 0) return filmRpm(e, 0) * 6 * u;   // the intro is the first engine idling BEFORE its section: same clock, no restart
  let th = 0; const dt = 0.001, n = Math.floor(u / dt); for (let i = 0; i < n; i++) th += filmRpm(e, i * dt) * 6 * dt; return th + filmRpm(e, n * dt) * 6 * (u - n * dt); }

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
hudEl("name", `<div style="width:${H.W}px;text-align:center"><div style="font:600 26px M;letter-spacing:.3em;color:${C.dim}">1 → 36 CYLINDERS · IDLE → REDLINE</div>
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
  H.$("carname").textContent = cr.car; H.$("credit").textContent = `Photo: ${cr.author || "public domain"} · ${cr.license} · Wikimedia Commons`; }
function hud(t, i, e, rpm, u) { const d = e.def; const k = win(t, T0 + i * SEG + 0.15, T0 + (i + 1) * SEG - 0.1, 0.35, 0.3);
  hudShow("top", 1); H.$("cnt").textContent = `${String(i + 1).padStart(2, "0")} / ${N}`;
  hudShow("name", k, { transform: `translateY(${(1 - out(prog(u, 0.15, 0.6))) * 18}px)` }); H.$("nm").textContent = d.name; H.$("nm").style.fontSize = Math.min(104, Math.floor(1300 / d.name.length)) + "px"; H.$("sp").textContent = d.spec; H.$("ln").textContent = d.line;
  hudShow("rev", k); const f = clamp((rpm - d.idle * 0.9) / (d.redline - d.idle * 0.9)); const n = Math.round(f * 36);
  [...H.$("bar").children].forEach((el, j) => { el.style.background = j < n ? (j > 31 ? C.red : j > 24 ? C.amber : C.blue) : "#2a2a33"; el.style.boxShadow = j < n ? `0 0 12px ${j > 31 ? C.red : j > 24 ? C.amber : C.blue}` : "none"; });
  H.$("rpm").textContent = `${Math.round(rpm / 10) * 10} RPM`; H.$("red").textContent = `${(d.redline / 1000).toFixed(1)}K`;
  // the first engine's photo is on screen from the first frame (owner 2026-12-03); later ones slide in with their section
  carCard(e, i === 0 ? win(t, 0, T0 + SEG - 0.1, 0.01, 0.3) : k, i === 0 ? 0 : (1 - out(prog(u, 0.3, 0.9))) * -40);
  hudShow("prog", 1); for (let j = 0; j < N; j++) H.$("pg" + j).style.background = j < i ? "#8a8a98" : j === i ? C.amber : "#2a2a33"; }
function dots(e, th) { const d = e.def, cyc = d.cycle ?? 720, el = H.$("dots"); if (el.childElementCount !== d.cyl.length) el.innerHTML = d.cyl.map(() => `<i style="width:${d.cyl.length > 20 ? 12 : 18}px;height:${d.cyl.length > 20 ? 12 : 18}px;border-radius:50%;background:#2a2a33;display:inline-block"></i>`).join("");
  d.cyl.forEach((c, j) => { const dir = (d.cranks?.[c.crank ?? 0]?.dir) ?? 1; const pp = (((dir * th - c.fire) % cyc) + cyc) % cyc; const on = pp < 70; el.children[j].style.background = on ? C.amber : "#2a2a33"; el.children[j].style.boxShadow = on ? `0 0 14px ${C.amber}` : "none"; }); }

// ---------------------------------------------------------------- shots
H.frame("", async (t) => {
  ENG.forEach((h) => (h.visible = false)); H.cam.near = 0.02; H.cam.far = 60; H.cam.updateProjectionMatrix(); H.bokeh.enabled = false;
  for (const id of ["name", "rev", "car", "fire", "prog", "top"]) H.$("h_" + id).style.opacity = 0;
  // intro: the first engine fades up while the title holds
  let i = Math.min(N - 1, Math.max(0, Math.floor((t - T0) / SEG))), u = t - T0 - i * SEG;
  if (t >= TF) { // finale: every engine at once on a ring, all at the limiter
    const k = prog(t, TF, TF + FIN); ENG.forEach((h, j) => { h.visible = true; const a = j / N * Math.PI * 2 + t * 0.15; const row = Math.floor(j / 3), col = j % 3; h.position.set((col - 1) * 0.7, 0.3, (row - 2.5) * 0.66); h.rotation.y = -0.6; h.scale.setScalar(0.95);
      const d = h.userData.def; const fr2 = d.redline; const th = (t - TF) * fr2 * 6 + j * 50; h.userData.e.update(th, 1, k, th - fr2 * 6 / H.fps); });
    look(V(Math.sin(-0.15 + k * 0.3) * 4.6, lerp(3.6, 4.3, k), Math.cos(-0.15 + k * 0.3) * 4.6), V(0, 0.1, -0.1), 44); glow.scale.setScalar(3);
    hudShow("top", 1); H.$("cnt").textContent = `${N} / ${N}`; hudShow("name", win(t, TF + 0.3, TF + FIN, 0.4, 0.5)); H.$("nm").textContent = "ALL 18"; H.$("nm").style.fontSize = "104px"; H.$("sp").textContent = "AT THE LIMITER"; H.$("ln").textContent = "Which one would you build?";
    hudShow("prog", 1); for (let j = 0; j < N; j++) H.$("pg" + j).style.background = "#8a8a98";
    return; }
  glow.scale.setScalar(1);
  const h = ENG[i], e = h.userData, d = e.def; h.visible = true; h.position.set(0, 0, 0); h.scale.setScalar(1);
  // in/out: the engine rises out of the floor on a short spring, and sinks at the end
  const inK = i === 0 ? out(prog(t, 0.2, 1.0)) : out(clamp(u / 0.7)); /* engine 1 pops in once, under the title, and stays */ const outK = clamp((u - (SEG - 0.45)) / 0.45);
  h.position.y = 0.42;   // every engine at the same centred height for its whole segment (it never drops into the photo card)
  h.scale.setScalar(Math.max(0.001, back(Math.min(1, inK)) * (1 - ease(outK))));   // pop in / shrink away in place
  // turntable: turns left → right, faster as it revs (∫ (0.10 + 0.55·rpm/redline) dt)
  { let rot = 0; for (let s2 = 0; s2 < Math.max(0, u); s2 += 0.05) rot += (0.10 + 0.55 * clamp((rpmAt(d, s2) - d.idle) / (d.redline - d.idle))) * Math.min(0.05, u - s2); h.rotation.y = -0.9 + (u < 0 ? 0.10 * u : rot); }
  const rpm = rpmAt(d, Math.max(0, u)); const uu = u; const th = thetaVis(d, uu), thPrev = thetaVis(d, uu - 1 / H.fps); const uQ = u / Q, load = uQ > 2.75 && uQ < 7.3 ? 1 : uQ > 2.2 && uQ < 2.75 ? 0.7 : 0.25;
  // heat: builds while the throttle is open and the revs are high, cools slowly after lift-off (dH/dt = 0.55·load·rev² − 0.28·H)
  let heat = 0; { const tu = Math.max(0, uu); for (let s2 = 0; s2 < tu; s2 += 0.05) { const rn = clamp((rpmAt(d, s2) - d.idle) / (d.redline - d.idle)); const ld = s2 / Q > 2.75 && s2 / Q < 7.3 ? 1 : 0.15; heat += (0.55 * ld * rn * rn - 0.28 * heat) * 0.05; } heat = clamp(heat * 1.25); }
  const since = e.e.update(th, load, heat, thPrev);
  // every bang kicks the engine on its mounts (torque reaction): a visible jolt at idle, a fast shiver at high revs
  { const kick = Math.exp(-since / 0.035) * lerp(1, 0.35, heat); h.position.y += kick * 0.006; h.rotation.z = kick * 0.012 * (Math.sin(th * 0.01) > 0 ? 1 : -1); }
  // camera: a slow 3/4 orbit; radials and X-engines get a more frontal view (their layout is round)
  const front = /radial|multibank/.test(e.key); const a0 = front ? 1.2 : 0.35, a = a0, R = 1.62 - heat * 0.08;
  const shake = heat > 0.85 ? (Math.sin(t * 91) + Math.sin(t * 57)) * 0.0025 : 0;
  look(V(Math.sin(a) * R + shake, 0.78 + shake, Math.cos(a) * R), V(0, 0.47, 0), 42);   // the engine sits in the open middle of the frame
  H.bokeh.enabled = false;   // no lens blur: it smeared the bright parts into a white haze
  // motion blur is geometric (ghost pistons in engines.js), so no frame trail
  if (t >= T0) { hud(t, i, e, rpm, u); hudShow("fire", win(t, T0 + i * SEG + 0.4, T0 + (i + 1) * SEG - 0.2, 0.3, 0.3)); dots(e, th); }
  else { carCard(e, 1, 0); hudShow("top", prog(t, 0.2, 1.2)); H.$("cnt").textContent = ""; hudShow("name", win(t, 0.3, T0 - 0.1, 0.4, 0.3)); H.$("nm").textContent = "1 → 36 CYLINDERS"; H.$("nm").style.fontSize = "84px"; H.$("sp").textContent = "18 AMERICAN ENGINES · EACH ONE TO THE REDLINE"; H.$("ln").textContent = "Turn the sound up."; }
  H.grade.uniforms.uVig.value = 0.38;
});
await H.ready();
