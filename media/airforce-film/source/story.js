import { SUN as SUNDIR, THREE, V, r, cam, scene, $, W, H, makeEnv, skyMat, sunLight, shadowBox, rig, subtitles, terrain, fbm, ridged, clamp, sm, lerp, win, clearHud, label, stat, at, rnd, pbr, paint, metal, sh } from "./engine.js";
import { airliner, topY, receptacle, boom } from "./planes.js";
import { makeEarth, stars, ll, R } from "./earth.js";
import { human, apron, gear, airstair } from "./stages.js";
import { labFloor, avionics, cableCurve, wireTube, braidTex, tank } from "./lab.js";
import { interior } from "./interior.js";

// ---------------- scene groups ----------------
const SP = new THREE.Group(), AIR = new THREE.Group(); scene.add(SP, AIR);
const earth = await makeEarth(); SP.add(earth); const starsPts = stars(); SP.add(starsPts);
const U = earth.userData.U;
const spaceEnv = makeEnv(0x04060c, 0x0a1020);
const airEnv = makeEnv(0x4f86d0, 0xe3eef8);
const sky = new THREE.Mesh(new THREE.SphereGeometry(55000, 32, 16), skyMat(0x2f68b8, 0xd6e6f4)); AIR.add(sky);
const hFn = (x, z) => { const d = Math.hypot(x + 6000, z - 4000) / 9000; const mt = Math.max(0, 1 - d) ** 1.5 * 4200; return fbm(x / 6000, z / 6000, 5) * 900 + ridged(x / 3000, z / 3000, 5) * 700 * (0.4 + mt / 4200) + mt - 200; };
const ter = terrain(120000, 420, hFn, (c, x, y, z, ny) => { const snow = clamp((y - 2300) / 500), rock = clamp((1 - ny) * 3.5); c.setRGB(0.1 + fbm(x / 80, z / 80, 2) * 0.06, 0.22 + fbm(x / 60, z / 60, 2) * 0.1, 0.1); c.lerp(new THREE.Color(0.4, 0.36, 0.32), rock); c.lerp(new THREE.Color(0.95, 0.97, 1), snow * clamp(ny * 1.4)); });
AIR.add(ter);
const plane = airliner("af1"); AIR.add(plane); const rec = receptacle(plane);
const ground = apron(); AIR.add(ground); ground.visible = false; const lg = gear(plane); lg.visible = false; const stair = airstair(plane);
const crew = [0x14161b, 0x1b2230, 0x14161b, 0x22252b, 0x14161b, 0x2a2d35].map((c, i) => { const h = human(c, { h: 1.7 + (i % 3) * 0.05, hair: [0x2a1d14, 0x111, 0x6b4a2c][i % 3], skin: [0xc89a7c, 0x8a5a3c, 0xe0b99a][i % 3] }); AIR.add(h); h.visible = false; return h; });
const tanker = airliner("kc135"); AIR.add(tanker); const bm = boom(tanker);
const tanker2 = airliner("kc135"); AIR.add(tanker2); const bm2 = boom(tanker2);
// soft cumulus puffs (sprites) far below / beside
const puff = (() => { const c = document.createElement("canvas"); c.width = c.height = 256; const g = c.getContext("2d"); for (let i = 0; i < 40; i++) { const x = 128 + (Math.random() - 0.5) * 120, y = 128 + (Math.random() - 0.5) * 70, rr = 30 + Math.random() * 50; const gr = g.createRadialGradient(x, y, 0, x, y, rr); gr.addColorStop(0, "rgba(255,255,255,0.5)"); gr.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = gr; g.fillRect(0, 0, 256, 256); } return new THREE.CanvasTexture(c); })();
const clouds = new THREE.Group(); AIR.add(clouds);
for (let i = 0; i < 60; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: puff, transparent: true, depthWrite: false, opacity: 0.9, fog: true })); const sc = 600 + rnd() * 900; s.scale.set(sc * 1.6, sc * 0.7, 1); s.position.set((rnd() - 0.5) * 16000, 2300 + rnd() * 500, (rnd() - 0.5) * 16000); clouds.add(s); }

// ---------------- space helpers ----------------
const trailMat = new THREE.LineBasicMaterial({ color: 0xffd9a0, transparent: true, opacity: 0.95, fog: false });
function missile(from, to, apogeeKm) { // great-circle arc with a ballistic altitude profile; returns object that grows with s in [0,1]
  const a = ll(from[0], from[1]).normalize(), b = ll(to[0], to[1]).normalize(), om = Math.acos(a.dot(b)), N = 160;
  const pts = []; for (let i = 0; i <= N; i++) { const s = i / N, k = Math.sin(om); const p = a.clone().multiplyScalar(Math.sin((1 - s) * om) / k).add(b.clone().multiplyScalar(Math.sin(s * om) / k)); p.multiplyScalar(R + (apogeeKm / 100) * 4 * s * (1 - s)); pts.push(p); }
  const geo = new THREE.BufferGeometry().setFromPoints(pts); const line = new THREE.Line(geo, trailMat); line.frustumCulled = false; geo.setDrawRange(0, 0);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 6), new THREE.MeshBasicMaterial({ color: 0xfff1c8, fog: false })); SP.add(line, head);
  return { set(s) { const n = Math.floor(clamp(s) * N); geo.setDrawRange(0, n + 1); head.visible = s > 0 && s < 1; head.position.copy(pts[Math.min(N, n)]); line.visible = s > 0; } };
}
const miss = [missile([62, 70], [39, -100], 1200), missile([58, 100], [35, -118], 1200), missile([55, 45], [41, -76], 1100), missile([68, 130], [30, -95], 1300), missile([60, 20], [38, -84], 1000)];
const glow = (col, size) => { const c = document.createElement("canvas"); c.width = c.height = 128; const g = c.getContext("2d"); const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(0.25, col); gr.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); const t = new THREE.CanvasTexture(c); const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false })); s.scale.setScalar(size); return s; };
const flash = glow("rgba(255,170,80,0.7)", 8); SP.add(flash); flash.visible = false;
const flashes = miss.map(() => { const f = glow("rgba(255,170,80,0.7)", 3); f.visible = false; SP.add(f); return f; });
// EMP shell: spherical wavefront centred on the burst, expanding at c (time compressed so it can be seen)
const shell = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 32), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { a: { value: 0 } },
  vertexShader: "varying vec3 n; varying vec3 v; void main(){ n=normalize(normalMatrix*normal); v=normalize((modelViewMatrix*vec4(position,1.)).xyz); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }",
  fragmentShader: "uniform float a; varying vec3 n; varying vec3 v; void main(){ float f=pow(1.-abs(dot(n,-v)),2.2); gl_FragColor=vec4(.4,.75,1.,1.)*f*a; }" })); shell.visible = false; SP.add(shell);
const lines = new THREE.Group(); SP.add(lines);
const dot = (col, s) => { const m = new THREE.Mesh(new THREE.SphereGeometry(s, 12, 8), new THREE.MeshBasicMaterial({ color: col, fog: false })); SP.add(m); return m; };
// EMP waveform (IEC 61000-2-9 E1 double exponential): E(t) = E0 k (e^{-a t} - e^{-b t}), a=4e7/s, b=6e8/s, k=1.3 -> peak 50 kV/m at t=4.84 ns
export const E1 = (tns) => 50000 * 1.3 * (Math.exp(-4e7 * tns * 1e-9) - Math.exp(-6e8 * tns * 1e-9));
const wave = document.createElement("canvas"); wave.width = 560; wave.height = 250; wave.style.cssText = "position:absolute;left:80px;top:150px;width:560px;height:250px;opacity:0;z-index:25"; $("hud").appendChild(wave);
function drawWave(a, prog) {
  const g = wave.getContext("2d"); g.clearRect(0, 0, 560, 250); g.fillStyle = "rgba(6,10,16,.86)"; g.fillRect(0, 0, 560, 250); g.strokeStyle = "rgba(255,255,255,.25)"; g.strokeRect(0.5, 0.5, 559, 249);
  const x0 = 46, y0 = 205, w = 490, h = 150, tmax = 100; g.strokeStyle = "rgba(255,255,255,.4)"; g.beginPath(); g.moveTo(x0, 40); g.lineTo(x0, y0); g.lineTo(x0 + w, y0); g.stroke();
  g.fillStyle = "#9fb0c0"; g.font = "600 15px M, monospace"; g.fillText("E-field (kV/m)", x0 + 6, 30); for (const k of [0, 25, 50]) { const y = y0 - (k / 50) * h; g.fillText(String(k), 8, y + 5); g.strokeStyle = "rgba(255,255,255,.12)"; g.beginPath(); g.moveTo(x0, y); g.lineTo(x0 + w, y); g.stroke(); }
  for (const t of [0, 25, 50, 75, 100]) g.fillText(t + " ns", x0 + (t / tmax) * w - 14, 232);
  g.strokeStyle = "#7fd0ff"; g.lineWidth = 3; g.beginPath(); const n = Math.floor(240 * prog); for (let i = 0; i <= n; i++) { const t = (i / 240) * tmax, x = x0 + (t / tmax) * w, y = y0 - (E1(t) / 50000) * h; i ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke(); g.lineWidth = 1;
  if (prog > 0.06) { const tp = 4.84, x = x0 + (tp / tmax) * w, y = y0 - h; g.fillStyle = "#fff"; g.beginPath(); g.arc(x, y, 5, 0, 7); g.fill(); g.fillText("peak 50 kV/m · 4.8 ns", x + 12, y + 4); }
  wave.style.opacity = a;
}

// ---------------- shots ----------------
const SHOTS = [];
const shot = (a, b, f) => SHOTS.push({ a, b, f });
const lonlat = (lat, lon, d) => ll(lat, lon, d);
let spaceView = function (on) { SP.visible = on; AIR.visible = !on; scene.environment = on ? spaceEnv : airEnv; scene.background = on ? new THREE.Color(0x000000) : null; scene.fog = on ? null : new THREE.Fog(0xcfe0ef, 4000, 34000); }
function look(p, l, f) { cam.position.copy(p); cam.lookAt(l); cam.fov = f; cam.updateProjectionMatrix(); }

// S3  8.8 - 11.7: missiles rising (America under attack), real ballistic arcs
shot(8.7, 11.8, (t, k) => {
  spaceView(true); U.sun.value.copy(ll(25, -50).normalize()); U.ring.value = 0; U.dark.value.set(0, 0, 0, 0); U.lights.value = 1;
  cam.position.copy(ll(28, -62 - 14 * k).normalize().multiplyScalar(R + 150 - 30 * k)); cam.lookAt(ll(42, -96).multiplyScalar(0.97)); cam.fov = 40; cam.updateProjectionMatrix();
  miss.forEach((m, i) => { const s = clamp((t - 8.9 - i * 0.18) / 2.6); m.set(s); flashes[i].visible = s >= 1; if (s >= 1) { flashes[i].position.copy(ll([39, 35, 41, 30, 38][i], [-100, -118, -76, -95, -84][i])); flashes[i].material.opacity = clamp(1 - (t - 8.9 - i * 0.18 - 2.6) * 1.2); } });
  shell.visible = false; flash.visible = false;
});
// S8  25.0 - 28.9: a blast high above the Earth, the pulse leaves it
const BURST = ll(38, -98, 400);
shot(24.9, 28.95, (t, k) => {
  spaceView(true); U.sun.value.copy(ll(22, -60).normalize()); U.lights.value = 0.6; U.dark.value.set(0, 0, 0, 0);
  miss.forEach((m) => m.set(0)); flashes.forEach((f) => (f.visible = false));
  const lc = ll(38, -98).normalize(); const side = V(0, 1, 0).cross(lc).normalize();
  cam.position.copy(lc.clone().multiplyScalar(R + 4).add(side.clone().multiplyScalar(-26 + k * 5)).add(V(0, 3.5, 0))); cam.lookAt(BURST.clone().add(V(0, -1, 0))); cam.fov = 48; cam.updateProjectionMatrix();
  const tb = 25.55; const e = t - tb; // burst time
  flash.visible = e > 0 && e < 1.4; flash.position.copy(BURST); flash.scale.setScalar(6 + 20 * Math.exp(-e * 2.5)); flash.material.opacity = e > 0 ? Math.exp(-e * 1.6) : 0;
  // pulse: sphere radius grows at "c"; the ground footprint is the line-of-sight circle (radius = R acos(R/(R+h)) = 2,200 km for h = 400 km)
  const rad = Math.max(0, e) * 14; shell.visible = e > 0.35; shell.position.copy(BURST); shell.scale.setScalar(Math.max(0.01, rad)); shell.material.uniforms.a.value = clamp(1 - rad / 40) * clamp(e - 0.35) * 1.5;
  U.burst.value.copy(ll(38, -98)); U.rad.value = Math.max(0, e - 0.8) * 7.5; U.ring.value = clamp((e - 0.8) * 2) * clamp(1 - Math.max(0, e - 3) * 0.6); U.tm.value = t;
  // HUD: the real waveform draws while "electromagnetic pulse" is said
  const wa = win(t, 27.4, 29.3, 0.3, 0.4); drawWave(wa, clamp((t - 27.7) / 0.9)); stat("EMP E1 · 50,000 V/m<small>peak in 5 billionths of a second</small>", win(t, 27.7, 29.0, 0.3, 0.3));
  label("burst", "Burst · 400 km up<small>line of sight to ground: 2,200 km radius</small>", BURST, win(t, 25.6, 28.0, 0.3, 0.3), { dy: -26 });
});
// S9  28.9 - 34.6: 1962, Honolulu 1,445 km from the burst
const JOHNSTON = ll(16.7, -169.5), HON = ll(21.3, -157.9), BURST62 = ll(16.7, -169.5, 400);
shot(28.9, 34.7, (t, k) => {
  spaceView(true); U.sun.value.copy(ll(10, 20).normalize()); U.lights.value = 1;
  const mid = JOHNSTON.clone().add(HON).multiplyScalar(0.5).normalize();
  cam.position.copy(mid.clone().multiplyScalar(R + 34 - 8 * k)).add(V(0, 0, 0)); cam.position.add(V(0, 0, 0)); cam.lookAt(mid.clone().multiplyScalar(R)); cam.fov = 44; cam.updateProjectionMatrix();
  const e = t - 30.0;
  const rad = Math.max(0, e) * 7; U.burst.value.copy(JOHNSTON); U.rad.value = rad; U.ring.value = clamp(e * 3) * clamp(1 - Math.max(0, e - 3.2) * 0.8); U.tm.value = t;
  U.dark.value.set(JOHNSTON.x, JOHNSTON.y, JOHNSTON.z, e > 0 ? rad : 0);
  flash.visible = e > -0.1 && e < 1.2; flash.position.copy(BURST62); flash.scale.setScalar(3 + 9 * Math.exp(-Math.max(0, e) * 3)); flash.material.opacity = Math.exp(-Math.max(0, e) * 1.5) * (e > -0.1 ? 1 : 0);
  shell.visible = false; miss.forEach((m) => m.set(0));
  const d = HON.distanceTo(JOHNSTON) * 100; // km (chord ~ arc here)
  const dd = (R * Math.acos(JOHNSTON.clone().normalize().dot(HON.clone().normalize()))) * 100;
  label("j", "Johnston Island<small>burst 400 km above, 9 Jul 1962</small>", JOHNSTON, win(t, 29.3, 34.4, 0.3, 0.3), { dy: -10 });
  label("h", "Honolulu<small>" + dd.toFixed(0).replace(/\B(?=(\d{3})+$)/g, ",") + " km · " + Math.round(dd * 0.621371) + " mi</small>", HON, win(t, 31.0, 34.4, 0.3, 0.3), { dy: -10 });
  const sl = win(t, 31.6, 34.5, 0.3, 0.3); stat("Streetlights out<small>more than 800 miles away</small>", sl);
});

// ---------------- air shots ----------------
const FLY = { x: 0 }; // world slides back at cruise speed
let GOLD = false;
function airView(clearT, sunDir) { spaceView(false); if (!GOLD) setSky(0x2f68b8, 0xd6e6f4, SUNDIR, 0xfff0dc, 3.2); airOn(); stair.set(0, 0); ter.position.x = -clearT * 240; clouds.position.x = -clearT * 240; U.dark.value.set(0, 0, 0, 0); }
const setPlane = (p, y = 4300, bank = 0, pitch = 0) => { plane.position.set(...[p[0], y, p[1]]); plane.rotation.set(bank, 0, pitch); };
// S1 0 - 4.8: the door on the nose
shot(0, 4.85, (t, k) => {
  airView(t); setPlane([0, 0], 4300, 0.04 * Math.sin(t * 0.8), 0.015); tanker.visible = tanker2.visible = false; bm.arm.visible = false; shadowBox(plane.position, 70, 400);
  rec.open(win(t, 2.6, 4.9, 0.9, 5)); rec.lights.forEach((l) => (l.visible = false));
  const wn = plane.localToWorld(V(36, 0, 0)); const rp = rec.world();
  const a = lerp(0, 1, sm(k * 1.6));
  const cp = V(lerp(70, 40, sm(k)), lerp(4318, 4306, sm(k)), lerp(40, 7, sm(k))); cam.position.copy(cp); cam.lookAt(V(lerp(0, 30, sm(k)), lerp(4304, 4304.5, sm(k)), 0)); cam.fov = lerp(34, 26, sm(k)); cam.updateProjectionMatrix();
  label("door", t < 3.1 ? "<b>Refuelling door</b>" : "<b>Refuelling door</b><small>no airliner has one</small>", rp, win(t, 0.9, 4.9, 0.3, 0.3), { dy: -30 });
});
// S2 4.85 - 8.85: a single day, a day that has never come
shot(4.85, 8.85, (t, k) => {
  airView(t); setPlane([0, 0], 4300, -0.06 * Math.sin(t * 0.6), 0.01); tanker.visible = tanker2.visible = false; bm.arm.visible = false; shadowBox(plane.position, 70, 400); rec.open(0);
  cam.position.set(lerp(-20, -120, sm(k)), lerp(4330, 4390, sm(k)), lerp(95, 150, sm(k))); cam.lookAt(plane.position); cam.fov = 30; cam.updateProjectionMatrix();
});
// S7 22.8 - 25.0: in the air, a bigger problem
shot(22.8, 25.0, (t, k) => {
  airView(t); setPlane([0, 0], 4300, 0.03, 0.01); tanker.visible = tanker2.visible = false; shadowBox(plane.position, 70, 400); rec.open(0);
  cam.position.set(lerp(-60, -30, sm(k)), lerp(4296, 4300, sm(k)), lerp(-70, -48, sm(k))); cam.lookAt(plane.position.clone().add(V(8, 1, 0))); cam.fov = 40; cam.updateProjectionMatrix();
});

// ---------------- sky presets ----------------
const skyU = sky.material.uniforms;
function setSky(top, hor, sunDir, sunCol, sunI, env) { skyU.top.value.set(top); skyU.hor.value.set(hor); skyU.sun.value.copy(sunDir); sunLight.color.set(sunCol); sunLight.intensity = sunI; if (env) airEnv.mapping = airEnv.mapping; }
// ---------------- tank + interior + range ----------------
const INT = new THREE.Group(); scene.add(INT); INT.visible = false; const room = interior(); INT.add(room.g);
const TK = new THREE.Group(); scene.add(TK); TK.visible = false; const tk = tank(); TK.add(tk.g); TK.add(labFloor());
const tkL = new THREE.PointLight(0xffd9a0, 40, 30); tkL.position.set(3, 4, 4); TK.add(tkL); const tkD = new THREE.DirectionalLight(0xdbe8ff, 1.8); tkD.position.set(-4, 8, 6); TK.add(tkD);
function intView() { SP.visible = false; AIR.visible = false; LAB.visible = false; TK.visible = false; INT.visible = true; scene.environment = labEnv; scene.background = new THREE.Color(0x0a0d12); scene.fog = null; sunLight.intensity = 0; }
function tkView() { SP.visible = false; AIR.visible = false; LAB.visible = false; INT.visible = false; TK.visible = true; scene.environment = labEnv; scene.background = new THREE.Color(0x070b10); scene.fog = new THREE.Fog(0x070b10, 14, 40); sunLight.intensity = 0; }
const _sv2 = spaceView; spaceView = function (on) { INT.visible = false; TK.visible = false; _sv2(on); };
// S13 49.5 - 53.1: radios alive
shot(49.5, 53.15, (t, k) => {
  intView(); room.fold(0); room.place(0);
  cam.position.set(lerp(-3.5, -7.5, sm(k)), lerp(3.4, 2.6, sm(k)), lerp(1.2, 3.0, sm(k))); cam.lookAt(V(-9.4, 0.2, -0.3)); cam.fov = 44; cam.updateProjectionMatrix();
  label("rd", "<b>Radios alive</b><small>satcom · HF · secure voice</small>", V(-9, 1.0, -0.8), win(t, 49.7, 52.3, 0.3, 0.4), { dy: -20 });
});
// S14: fuel tank draining (real slosh), range arc on the globe in between
const fuelLevel = (t) => (t < 56.05 ? 1 - 0.55 * sm((t - 54.0) / 2.0) : t < 58.35 ? 0.45 : 0.45 * (1 - sm((t - 58.35) / 0.9)));
const route = (() => { const a = ll(38.9, -77.0).normalize(); const th = (75 * Math.PI) / 180, d = 12550 / 6371, la = (38.9 * Math.PI) / 180, lo = (-77 * Math.PI) / 180; const la2 = Math.asin(Math.sin(la) * Math.cos(d) + Math.cos(la) * Math.sin(d) * Math.cos(th)); const lo2 = lo + Math.atan2(Math.sin(th) * Math.sin(d) * Math.cos(la), Math.cos(d) - Math.sin(la) * Math.sin(la2)); return missileLike([38.9, -77.0], [(la2 * 180) / Math.PI, (lo2 * 180) / Math.PI], 12); })();
function missileLike(from, to, apogeeKm) { const a = ll(from[0], from[1]).normalize(), b = ll(to[0], to[1]).normalize(), om = Math.acos(a.dot(b)), N = 240, pts = []; for (let i = 0; i <= N; i++) { const s = i / N, k = Math.sin(om); const p = a.clone().multiplyScalar(Math.sin((1 - s) * om) / k).add(b.clone().multiplyScalar(Math.sin(s * om) / k)); p.multiplyScalar(R + 1.2 + (apogeeKm / 100) * 4 * s * (1 - s)); pts.push(p); } const geo = new THREE.BufferGeometry().setFromPoints(pts); const line = new THREE.Line(geo, new THREE.LineBasicMaterial({ color: 0x3dff8c, toneMapped: false })); line.frustumCulled = false; geo.setDrawRange(0, 0); const head = new THREE.Mesh(new THREE.SphereGeometry(0.35, 12, 8), new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false })); SP.add(line, head); return { pts, N, set(s) { const n = Math.floor(clamp(s) * N); geo.setDrawRange(0, n + 1); head.position.copy(pts[n]); line.visible = head.visible = s > 0; }, end: pts[N] }; }
shot(53.15, 56.05, (t, k) => {
  tkView(); tk.update(t, fuelLevel(t), 0.0); label("g", "<b>Air Force One tanks</b><small>about 53,600 US gal</small>", V(0, 2.1, 0), win(t, 53.4, 55.9, 0.3, 0.3), { dy: -4 });
  cam.position.set(lerp(-6.5, -3.5, sm(k)), lerp(2.8, 2.4, sm(k)), lerp(6.8, 6.0, sm(k))); cam.lookAt(V(0, 0.8, 0)); cam.fov = 40; cam.updateProjectionMatrix();
  stat(Math.round(53600 * fuelLevel(t)).toLocaleString("en-US") + " gal<small>fuel left</small>", 1);
});
shot(56.05, 58.35, (t, k) => {
  spaceView(true); U.sun.value.copy(ll(25, -30).normalize()); U.lights.value = 1; U.dark.value.set(0, 0, 0, 0); U.ring.value = 0; miss.forEach((m) => m.set(0)); flashes.forEach((f) => (f.visible = false)); flash.visible = false; shell.visible = false;
  const s = sm(clamp((t - 56.2) / 1.9)); route.set(s); const mid = ll(45, -10).normalize();
  cam.position.copy(ll(52, -8).normalize().multiplyScalar(R + 215 - 20 * k)); cam.lookAt(ll(40, -8).multiplyScalar(0.8)); cam.fov = 38; cam.updateProjectionMatrix();
  stat("7,800 mi<small>12,550 km without refuelling</small>", win(t, 56.1, 58.3, 0.3, 0.3));
});
shot(58.35, 59.75, (t, k) => {
  tkView(); tk.update(t, Math.max(0.02, fuelLevel(t)), 0); route.set(0);
  cam.position.set(-3.2, 2.3, 6.0); cam.lookAt(V(0, 0.5, 0)); cam.fov = 40; cam.updateProjectionMatrix(); { const gl = Math.round(53600 * fuelLevel(t)); stat(gl > 0 ? gl.toLocaleString("en-US") + " gal<small>fuel left</small>" : "0 gal<small>tanks dry</small>", 1); }
  label("dry", "<b style='color:#ff5a5a'>EMPTY</b>", V(0, 1.3, 0), win(t, 58.7, 59.7, 0.2, 0.2), { dy: 0 });
});
// ---------------- air: door, tanker, boom, contact ----------------
const DOWN = 0.52;
function dockPos(ext) { // plane position (world) so the receptacle sits on the boom tip; tanker at (0,4300,0)
  tanker.position.set(0, 4300, 0); tanker.rotation.set(0, 0, 0); bm.set(DOWN, ext, 0); plane.position.set(0, 0, 0); plane.rotation.set(0, 0, 0); plane.updateMatrixWorld(true); tanker.updateMatrixWorld(true);
  const off = rec.world().sub(plane.position); return bm.tipWorld().sub(off);
}
const P_DOCK = dockPos(0.55);
function formation(t, p, o = {}) {
  airView(t); tanker.visible = true; tanker.position.set(0, 4300, 0); tanker.rotation.set(0, 0, 0); bm.arm.visible = true; bm.set(o.down ?? DOWN, o.ext ?? 0.55, o.rud ?? 0);
  const wob = (a, f) => a * Math.sin(t * f); plane.position.set(p.x + wob(0.18, 0.9), p.y + wob(0.1, 1.3), p.z + wob(0.12, 0.7)); plane.rotation.set(wob(0.008, 0.8), 0, wob(0.003, 1.1));
  tanker2.visible = !!o.t2; shadowBox(tanker.position.clone().add(V(-25, 0, 0)), 100, 400); bm.flow.visible = !!o.flow; rec.latch(o.latch || 0);
}
const hold = () => P_DOCK;
shot(59.75, 62.05, (t, k) => {
  airView(t); setPlane([0, 0], 4300, 0, 0.01); tanker.visible = tanker2.visible = false; shadowBox(plane.position, 70, 400); rec.open(sm((t - 61.3) / 0.7) * 0.2); rec.latch(0);
  const rp = rec.world(); cam.position.copy(rp.clone().add(V(lerp(12, 5, sm(k)), lerp(5, 2.2, sm(k)), lerp(6, 2.5, sm(k))))); cam.lookAt(rp); cam.fov = 34; cam.updateProjectionMatrix();
  label("door2", "<b>Receptacle</b><small>fuel goes in here</small>", rp, win(t, 60.7, 62.0, 0.3, 0.3), { dy: -34 });
});
shot(62.05, 65.15, (t, k) => {
  const e = sm((t - 62.05) / 3.0); const d = hold(); formation(t, V(lerp(d.x - 55, d.x - 6, e), lerp(d.y - 3, d.y, e), lerp(d.z + 8, d.z, e)), { down: lerp(0.15, DOWN, sm((t - 63.5) / 1.5)) }); rec.open(sm((t - 62.3) / 0.9));
  cam.position.set(lerp(-40, -62, sm(k)), lerp(4322, 4312, sm(k)), lerp(38, 34, sm(k))); cam.lookAt(V(lerp(-30, -45, sm(k)), 4296, 0)); cam.fov = 38; cam.updateProjectionMatrix();
  label("tn", "<b>Tanker</b>", tanker.position.clone().add(V(8, 3, 0)), win(t, 63.9, 65.1, 0.2, 0.2), { dy: -14 });
});
shot(65.15, 68.05, (t, k) => {
  const d = hold(); formation(t, V(d.x - 6, d.y, d.z), { down: DOWN, ext: lerp(0.0, 0.55, sm((t - 66.0) / 1.5)) }); rec.open(1);
  const tp = bm.tipWorld(); cam.position.set(tp.x + lerp(-9, -5, sm(k)), tp.y + lerp(6, 3.4, sm(k)), tp.z + lerp(11, 7, sm(k))); cam.lookAt(tp.clone().add(V(4, 1.2, 0))); cam.fov = 34; cam.updateProjectionMatrix();
  label("rv", "<b>Ruddevators</b><small>two small wings steer the boom</small>", bm.arm.localToWorld(V(8.3, 0.0, 0.6)), win(t, 66.4, 68.0, 0.3, 0.3), { dy: -14 });
});
shot(68.05, 71.6, (t, k) => {
  const e = sm((t - 68.9) / 2.3); const d = hold(); formation(t, V(lerp(d.x - 4.5, d.x, e), lerp(d.y + 0.3, d.y, e), lerp(d.z + 0.3, d.z, e)), { ext: 0.55 }); rec.open(1);
  const tp = bm.tipWorld(); cam.position.set(tp.x + lerp(-16, -9, sm(k)), tp.y + lerp(-4, 3.5, sm(k)), tp.z + lerp(9, 8, sm(k))); cam.lookAt(tp.clone().add(V(2, 1, 0))); cam.fov = 34; cam.updateProjectionMatrix();
  label("op", "<b>Boom operator</b><small>lying in the tail, flying the pipe</small>", tanker.localToWorld(V(-0.45 * 41.5 + 6, -1.6, 0)), win(t, 68.1, 70.5, 0.3, 0.3), { dy: -14 });
});
shot(71.6, 75.75, (t, k) => {
  const d = hold(); formation(t, d, { latch: sm((t - 71.7) / 0.5), flow: t > 72.6 }); rec.open(1);
  bm.stripe.offset.x -= 0.03; const rp = rec.world(); cam.position.set(rp.x + lerp(-6, -3.5, sm(k)), rp.y + lerp(3.5, 1.8, sm(k)), rp.z + lerp(6, 4, sm(k))); cam.lookAt(rp.clone().add(V(-1.2, 0.6, 0))); cam.fov = 32; cam.updateProjectionMatrix();
  label("lt", "<b>Latches grab</b>", rp, win(t, 71.7, 72.9, 0.2, 0.3), { dy: -30 });
  const gal = Math.max(0, t - 72.7) * 15; stat("900 gal/min<small>" + Math.round(gal) + " gallons passed · 15 every second</small>", win(t, 72.6, 75.7, 0.3, 0.3));
});
// S20 75.75 - 82.0: tank volumes, then a second tanker takes its place
const bars = document.createElement("div"); bars.style.cssText = "position:absolute;left:60px;right:60px;top:150px;opacity:0;font:700 20px M,monospace;color:#eaf0f5"; bars.innerHTML = '<div style="margin-bottom:6px">Air Force One tanks · ≈ 53,600 gal</div><div style="height:22px;background:#1b2a3c;border-radius:6px"><div id="b1" style="height:22px;border-radius:6px;background:#3dff8c"></div></div><div style="margin:12px 0 6px">One tanker can give · up to ≈ 30,000 gal</div><div style="height:22px;background:#1b2a3c;border-radius:6px"><div id="b2" style="height:22px;border-radius:6px;background:#f0b13d"></div></div>'; $("hud").appendChild(bars);
shot(75.75, 82.05, (t, k) => {
  const sw = sm((t - 80.5) / 1.5), d = hold(); formation(t, d, { latch: 1, flow: t < 80.5, t2: true }); rec.open(1);
  tanker.position.set(lerp(0, 80, sw), 4300 + lerp(0, 25, sw), lerp(0, -45, sw)); bm.set(lerp(DOWN, 0.15, sw), lerp(0.55, 0, sw), 0);
  tanker2.position.set(lerp(-150, 0, sw) * 1, 4300 + lerp(-10, 0, sw), lerp(70, 0, sw)); tanker2.rotation.set(0, 0, 0); bm2.set(DOWN, 0.55, 0); bm2.flow.visible = false;
  if (sw > 0.97) { tanker2.position.set(0, 4300, 0); } bm.stripe.offset.x -= 0.03; bm2.arm.visible = true;
  const wide = sm(k * 1.3); cam.position.set(lerp(-60, -30, wide) , lerp(4320, 4318, wide), lerp(70, 62, wide)); cam.lookAt(V(-45, 4300, 0)); cam.fov = 40; cam.updateProjectionMatrix();
  bars.style.opacity = win(t, 77.6, 80.4, 0.4, 0.4); $("b1").style.width = (100 * sm((t - 77.8) / 1.0)).toFixed(1) + "%"; $("b2").style.width = (56 * sm((t - 78.6) / 1.0)).toFixed(1) + "%";
});
// S21 82.05 - 89.8: what no tanker can bring: meals, a doctor, the operating table
shot(82.05, 89.85, (t, k) => {
  intView(); const meals = Math.round(2000 * sm((t - 82.3) / 3.3)); room.place(meals); const a = sm((t - 88.2) / 1.1); room.fold(a);
  const seg = t < 85.2 ? 0 : t < 87.2 ? 1 : 2;
  if (seg === 0) { cam.position.set(lerp(1.0, 5.5, sm((t - 82.05) / 3.2)), 2.4, 4.6); cam.lookAt(V(lerp(3, 5.5, sm((t - 82.05) / 3.2)), -0.2, -0.8)); }
  else if (seg === 1) { cam.position.set(lerp(1.0, -2.6, sm((t - 85.2) / 2.0)), 3.6, 4.2); cam.lookAt(V(lerp(3.5, -3, sm((t - 85.2) / 2.0)), 0, -1.2)); }
  else { cam.position.set(lerp(-5.5, -1.2, sm((t - 87.2) / 2.6)), lerp(2.4, 3.0, sm((t - 87.2) / 2.6)), lerp(3.2, 2.4, sm((t - 87.2) / 2.6))); cam.lookAt(V(-2.6, -0.3, -2.1)); }
  cam.fov = 44; cam.updateProjectionMatrix();
  stat(meals.toLocaleString("en-US") + " meals", win(t, 83.2, 86.9, 0.3, 0.4));
  label("dr", "<b>Doctor</b><small>medical suite on board</small>", room.doc.localToWorld(V(0, 2.0, 0)), win(t, 86.6, 88.0, 0.3, 0.3), { dy: -4 });
  label("ot", "<b>Operating table</b><small>folds out of the wall</small>", V(-2.6, 0.6, -1.9), win(t, 87.9, 89.8, 0.3, 0.3), { dy: -20 });
});
// S22 89.85 - 97.2: it never has to land; golden hour
shot(89.85, 97.25, (t, k) => {
  const d = hold(); const sd = V(-0.7, 0.18, 0.5).normalize(); GOLD = true; setSky(0x2a4f9a, 0xf5b878, sd, 0xffd2a0, 3.0);
  formation(t, d, { latch: 1, flow: true }); rec.open(1); tanker2.visible = false; ter.position.x = -t * 240; clouds.position.x = -t * 240; bm.stripe.offset.x -= 0.03;
  sunLight.position.copy(tanker.position).addScaledVector(sd, 300); sunLight.target.position.copy(tanker.position);
  const an = lerp(0.2, 2.0, sm(k)); const c = V(-25, 4300, 0); cam.position.set(c.x + Math.cos(an) * 120, 4290 + lerp(6, 40, sm(k)), c.z + Math.sin(an) * 120 + 20); cam.lookAt(c); cam.fov = 32; cam.updateProjectionMatrix();
  label("yr", "<b>In service since 1990</b><small>two VC-25A aircraft</small>", V(-25, 4306, 0), win(t, 93.1, 95.2, 0.3, 0.3), { dy: -90 });
});
// S23 97.25 - 99.0: but just in case...
shot(97.25, 99.2, (t, k) => {
  setSky(0x2f68b8, 0xd6e6f4, SUNDIR, 0xfff0dc, 3.2); airView(t); setPlane([0, 0], 4300, 0, 0.01); tanker.visible = tanker2.visible = false; shadowBox(plane.position, 70, 400); rec.open(sm((t - 97.9) / 1.0) * 0.8); rec.latch(0);
  const rp = rec.world(); cam.position.copy(rp.clone().add(V(lerp(8, 4.5, sm(k)), lerp(3.6, 1.8, sm(k)), lerp(5, 2.4, sm(k))))); cam.lookAt(rp); cam.fov = 30; cam.updateProjectionMatrix();
});
window.__form = formation;

// ---------------- ground shots: the apron, people hurrying, the airstair ----------------
function groundView(t) {
  spaceView(false); ter.visible = false; clouds.visible = false; ground.visible = true; lg.visible = true; tanker.visible = tanker2.visible = false; rec.open(0);
  plane.position.set(0, 5.9, 0); plane.rotation.set(0, 0, 0); shadowBox(V(-10, 0, 0), 60, 300); scene.fog = new THREE.Fog(0xd9d2c4, 250, 1400);
  crew.forEach((c) => (c.visible = true));
}
function airOn() { ter.visible = true; clouds.visible = true; ground.visible = false; lg.visible = false; crew.forEach((c) => (c.visible = false)); stair.set(0, 0); }
const origAirView = airView;
window.__airOn = airOn;
const FOOT = () => { plane.updateMatrixWorld(true); return stair.footPoint(1); };
function crewAt(t) {
  plane.updateMatrixWorld(true); const foot = stair.footPoint(1), top = stair.footPoint(0);
  crew.forEach((c, i) => {
    const row = i % 3, col = Math.floor(i / 3), lane = (row - 1) * 0.38; const sx = -24 - col * 2.2 + row * 0.6, sz = 15 + col * 1.6 - row * 0.7;
    const walkEnd = 20.3 + i * 0.12, speed = 2.35; const d0 = Math.hypot(foot.x + 2 - sx, foot.z + lane - sz);
    const tw = clamp((t - 11.7) / (walkEnd - 11.7 - 0.0)); const k = sm(tw * 0 + tw);
    const pos = V(lerp(sx, foot.x, tw), 0, lerp(sz, foot.z + lane, tw)); const dir = V(foot.x - sx, 0, foot.z + lane - sz).normalize();
    let y = 0, ry = Math.atan2(-dir.z, dir.x), moving = tw < 1, dist = tw * d0;
    if (t > walkEnd) { // climb: along the stair incline toward the belly door (faces +x)
      const f = 1 - clamp((t - walkEnd) / 3.0 + 0) * 1; const u = clamp((t - walkEnd) / 3.4); const p = stair.footPoint(1 - u * 1.0); pos.set(p.x, p.y, p.z + lane); y = 0; ry = 0; moving = u < 1; dist = (t - walkEnd) * 1.2;
    }
    c.position.set(pos.x, pos.y, pos.z); c.rotation.y = ry; c.userData.walk(dist, 1); if (!moving) c.userData.stand(); c.visible = !(t > walkEnd + 3.2 && i % 2 === 0);
  });
}
shot(11.7, 15.15, (t, k) => {
  groundView(t); stair.set(0, 0); crewAt(t);
  cam.position.set(lerp(-60, -46, sm(k)), 1.7, lerp(33, 24, sm(k))); cam.lookAt(V(lerp(-24, -26, k), 2.4, lerp(10, 4, k))); cam.fov = 40; cam.updateProjectionMatrix();
  stat("minutes", 0);
});
shot(15.15, 20.25, (t, k) => {
  groundView(t); const o = sm((t - 17.6) / 0.9), e = sm((t - 18.4) / 1.5); stair.set(o, e); crewAt(t);
  cam.position.set(lerp(-44, -36, sm(k)), lerp(1.3, 2.0, sm(k)), lerp(22, 15, sm(k))); cam.lookAt(V(-17, lerp(1.6, 2.4, sm(k)), 0)); cam.fov = lerp(34, 40, sm(k)); cam.updateProjectionMatrix();
  label("stair", "<b>Built-in airstair</b><small>no truck, no gate</small>", stair.g.localToWorld(V(-3, 0.5, 0)), win(t, 18.1, 20.2, 0.3, 0.3), { dy: -22 });
});
shot(20.25, 22.95, (t, k) => {
  groundView(t); stair.set(1, 1); crewAt(t);
  cam.position.set(lerp(-27, -22, sm(k)), 1.6, 12); cam.lookAt(V(-18, 2.0, 0)); cam.fov = 40; cam.updateProjectionMatrix();
});

// ---------------- lab scenes ----------------
const LAB = new THREE.Group(); scene.add(LAB); LAB.visible = false;
const labEnv = makeEnv(0x35557a, 0x101a26);
LAB.add(labFloor()); const G10 = new THREE.Group(), G12 = new THREE.Group(); LAB.add(G10, G12);
const lampA = new THREE.DirectionalLight(0xbfd8ff, 2.2); lampA.position.set(-6, 9, 7); LAB.add(lampA); const lampB = new THREE.PointLight(0x3a9cff, 60, 30); lampB.position.set(4, 3, -5); LAB.add(lampB);
function labView(bg = 0x070b10) { SP.visible = false; AIR.visible = false; LAB.visible = true; scene.environment = labEnv; scene.background = new THREE.Color(bg); scene.fog = new THREE.Fog(bg, 18, 60); sunLight.intensity = 0; }
const _airView = spaceView; // restore sun when leaving the lab
function leaveLab() { LAB.visible = false; sunLight.intensity = 3.2; }
const _sv = spaceView; spaceView = function (on) { leaveLab(); _sv(on); };
const av = avionics(); av.g.position.set(3.2, 0, 0); G10.add(av.g);
const wcur = cableCurve([[-9, 0.05, 2.6], [-6, 0.05, 1.0], [-3, 0.06, -0.8], [-0.5, 0.2, 0.9], [1.6, 0.33, 0.3], [2.2, 0.33, 0.3]]);
const wcopper = wireTube(wcur, 0.045, 0xb86f3a, 0.28, 0.9); G10.add(wcopper);
const wins = wireTube(wcur, 0.075, 0x2a63c7, 0.5, 0); wins.material.transparent = true; wins.material.opacity = 0.9; G10.add(wins);
const spark = new THREE.InstancedMesh(new THREE.SphereGeometry(0.09, 10, 8), new THREE.MeshBasicMaterial({ color: 0x9fe8ff, toneMapped: false }), 60); spark.frustumCulled = false; G10.add(spark);
const _m4 = new THREE.Matrix4();
const fieldArrows = new THREE.Group(); G10.add(fieldArrows);
for (let i = 0; i < 26; i++) { const a = new THREE.Group(); const sh1 = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.6, 6), new THREE.MeshBasicMaterial({ color: 0x7fd0ff, transparent: true, opacity: 0.8, toneMapped: false })); const hd = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.2, 8), sh1.material); hd.position.y = 0.9; a.add(sh1, hd); a.position.set(0, 1.7, (i - 13) * 0.9); a.userData.z = (i - 13) * 0.9; fieldArrows.add(a); }
const smoke = new THREE.Group(); G10.add(smoke); const smokeP = []; for (let i = 0; i < 40; i++) { const m = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 6), new THREE.MeshBasicMaterial({ color: 0x555a60, transparent: true, opacity: 0.0, depthWrite: false })); smoke.add(m); smokeP.push({ m, o: rnd() * 2 }); }
const E_START = 35.35, BURN = 37.45;
shot(34.65, 39.1, (t, k) => {
  labView(); G10.visible = true; G12.visible = false; XR.visible = false; av.g.visible = true; wcopper.visible = wins.visible = spark.visible = true; smoke.visible = true; const e = t - E_START;
  const wf = clamp(e / 1.9); // pulse front crosses the room along +x
  fieldArrows.visible = e > -0.2 && e < 3.0; const front = lerp(-12, 12, wf);
  fieldArrows.children.forEach((a) => { a.position.x = front + Math.sin(a.userData.z * 3 + t * 5) * 0.2; const m = a.children[0].material; m.opacity = 0.85 * clamp(1 - Math.abs(e - 1.0) / 1.7); a.scale.y = 0.7 + 0.5 * Math.abs(Math.sin(a.userData.z + t * 14)); });
  const cur = wf > 0 ? clamp((e - 0.2) / 1.6) : 0; for (let i = 0; i < 60; i++) { const u = clamp(((i / 60) + cur * 1.4 - 0.4 + (e > 0 ? 0 : 99))); const on = e > 0.15 && u > 0 && u < 1 && (i % 2 === 0 || cur > 0.4); const p = wcur.getPoint(clamp(u)); _m4.makeScale(on ? 1 : 0.001, on ? 1 : 0.001, on ? 1 : 0.001).setPosition(p.x, p.y + 0.02, p.z); spark.setMatrixAt(i, _m4); } spark.instanceMatrix.needsUpdate = true;
  const heat = sm((t - 36.6) / 0.9); const burst = t > BURN; wcopper.material.emissive = new THREE.Color(0xff6a00); wcopper.material.emissiveIntensity = clamp(e / 1.6) * 1.4 * (cur > 0 ? 1 : 0);
  av.chipM.emissiveIntensity = heat * 6 * (burst ? 1 : 1); av.chip.scale.y = burst ? 0.6 : 1; av.leds.forEach((l, i) => (l.material.color.set(burst ? 0x400000 : t > 36.7 && (Math.floor(t * 14 + i) % 2) ? 0xff3030 : 0x3dff8c)));
  smokeP.forEach((s, i) => { const a2 = clamp((t - BURN - s.o * 0.2) / 2.2); s.m.position.set(3.3 + Math.sin(i * 1.7 + t) * 0.25 * a2, 0.7 + a2 * 2.6 + (i % 5) * 0.02, Math.cos(i * 2.1) * 0.25 * a2); s.m.scale.setScalar(1 + a2 * 3.5); s.m.material.opacity = burst ? 0.5 * (1 - a2) * (a2 > 0 ? 1 : 0) : 0; });
  cam.position.set(lerp(-3.5, 0.8, sm(k)), lerp(3.2, 1.9, sm(k)), lerp(7, 4.4, sm(k))); cam.lookAt(V(lerp(-1.5, 3.1, sm(k)), 0.3, 0)); cam.fov = 40; cam.updateProjectionMatrix();
  label("w", "<b>Wire = antenna</b><small>up to 50 kV per metre (ideal)</small>", V(-5.5, 0.4, 1.7), win(t, 35.0, 37.0, 0.3, 0.4), { dy: -24 });
  label("c", "<b>Avionics unit</b><small>the pulse arrives down the wire</small>", V(3.2, 1.0, 0), win(t, 36.2, 38.9, 0.3, 0.4), { dy: -34 });
});
// S11 39.0 - 42.8: 238 miles of wire (x-ray of the airframe + glowing runs)
const XR = new THREE.Group(); LAB.add(XR); XR.visible = false;
const xmat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, vertexShader: "varying vec3 n; varying vec3 v; void main(){ n=normalize(normalMatrix*normal); v=normalize((modelViewMatrix*vec4(position,1.)).xyz); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }", fragmentShader: "varying vec3 n; varying vec3 v; void main(){ float f=pow(1.-abs(dot(n,-v)),1.7); gl_FragColor=vec4(.15,.55,1.,1.)*(f*1.6+0.06); }" });
const xplane = airliner("af1"); xplane.traverse((o) => { if (o.isMesh) { o.material = xmat; o.castShadow = false; } }); XR.add(xplane);
const wiresX = []; for (let i = 0; i < 44; i++) { const a2 = (i / 44) * Math.PI * 2, yy = Math.cos(a2) * 2.6, zz = Math.sin(a2) * 2.6; const pts = [[-30, yy * 0.8, zz * 0.8], [-10, yy, zz], [8 + rnd() * 6, yy * 0.9, zz * 0.9], [30, yy * 0.4, zz * 0.4]]; if (i % 3 === 0) { const s2 = zz > 0 ? 1 : -1; pts.splice(2, 0, [4, -1.5, s2 * 8], [-2, -1.8, s2 * 20]); } const c = new THREE.CatmullRomCurve3(pts.map((p) => V(...p))); const m = new THREE.Mesh(new THREE.TubeGeometry(c, 120, 0.28, 5, false), new THREE.MeshBasicMaterial({ color: 0x45ffd0, toneMapped: false })); XR.add(m); wiresX.push(m); }
shot(39.1, 42.9, (t, k) => {
  labView(0x04070c); XR.visible = true; G10.visible = false; G12.visible = false;
  xplane.rotation.y = lerp(-0.5, 0.25, sm(k)); XR.rotation.y = 0; const g0 = clamp((t - 39.4) / 3.0);
  wiresX.forEach((m, i) => { m.geometry.setDrawRange(0, Math.floor(clamp(g0 * 1.6 - (i % 11) * 0.03) * 720)); });
  cam.position.set(lerp(-40, -25, sm(k)), lerp(28, 20, sm(k)), lerp(205, 170, sm(k))); cam.lookAt(V(0, 2, 0)); cam.fov = 34; cam.updateProjectionMatrix();
  const mi = Math.round(238 * sm(clamp((t - 39.3) / 1.0))); stat(mi + " mi <small>" + Math.round(mi * 1.609344) + " km of wire · about twice a normal 747</small>", win(t, 39.5, 42.8, 0.3, 0.3));
});
// S12 42.9 - 49.4: the metal jacket; the pulse runs on the braid, into the airframe, never reaching the copper
const cabCurve = cableCurve([[-8, 0.8, 0], [-3, 0.85, 0.3], [2, 0.8, -0.2], [7, 0.8, 0]]);
const braid = new THREE.Mesh(new THREE.TubeGeometry(cabCurve, 200, 0.34, 24, false), pbr({ map: braidTex(), roughness: 0.35, metalness: 1, side: THREE.DoubleSide }));
const jacket = new THREE.Mesh(new THREE.TubeGeometry(cabCurve, 200, 0.42, 24, false), pbr({ color: 0x1b1f27, roughness: 0.55, metalness: 0, transparent: true, opacity: 0.88, side: THREE.DoubleSide }));
const cWires = [0xd23b3b, 0x2e6fd1, 0xe6c21f].map((c, i) => { const a2 = (i / 3) * Math.PI * 2; const cc = cableCurve([[-8, 0.8 + Math.cos(a2) * 0.13, Math.sin(a2) * 0.13], [-3, 0.85 + Math.cos(a2) * 0.13, 0.3 + Math.sin(a2) * 0.13], [2, 0.8 + Math.cos(a2) * 0.13, -0.2 + Math.sin(a2) * 0.13], [7, 0.8 + Math.cos(a2) * 0.13, Math.sin(a2) * 0.13]]); const m = wireTube(cc, 0.075, c, 0.4, 0); G12.add(m); const core = wireTube(cc, 0.04, 0xb86f3a, 0.3, 1); G12.add(core); return m; });
const wallGround = sh(new THREE.Mesh(new THREE.BoxGeometry(0.5, 4.4, 5), pbr({ color: 0x8d949c, roughness: 0.45, metalness: 0.8 }))); wallGround.position.set(8.1, 2.2, 0); G12.add(wallGround);
const bolt = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.5, 24), metal(0xc9a24a, 0.35))); bolt.rotation.z = Math.PI / 2; bolt.position.set(7.4, 0.8, 0); G12.add(bolt);
const clipPl = new THREE.Plane(new THREE.Vector3(0, 0, -1), 0.0); r.localClippingEnabled = true; braid.material.clippingPlanes = [clipPl]; jacket.material.clippingPlanes = [clipPl];
G12.add(braid, jacket);
const rings = []; for (let i = 0; i < 18; i++) { const m = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.035, 8, 40), new THREE.MeshBasicMaterial({ color: 0x8fe0ff, toneMapped: false, transparent: true })); G12.add(m); rings.push(m); }
const intoWall = []; for (let i = 0; i < 14; i++) { const m = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), new THREE.MeshBasicMaterial({ color: 0x8fe0ff, toneMapped: false })); G12.add(m); intoWall.push(m); }
shot(42.9, 49.5, (t, k) => {
  labView(0x070b12); XR.visible = false; G10.visible = false; G12.visible = true;
  jacket.material.opacity = lerp(0.0, 0.9, sm((t - 43.0) / 0.8)) * (t > 44.4 ? 0.35 : 1); braid.material.opacity = 1; braid.visible = t > 43.8; jacket.visible = t > 43.0;
  const pe = (t - 45.4) / 3.4; // pulse runs along the braid toward the airframe
  rings.forEach((m, i) => { const u = clamp(pe * 1.3 - i * 0.045); const on = pe > 0 && u > 0 && u < 1; const p = cabCurve.getPoint(u), tg = cabCurve.getTangent(u); m.position.copy(p); m.quaternion.setFromUnitVectors(V(0, 0, 1), tg); m.visible = on; m.material.opacity = 0.9 * (1 - i / 18); });
  intoWall.forEach((m, i) => { const u = clamp((pe - 0.62) * 2.2 - i * 0.04); const on = pe > 0.62 && u > 0 && u < 1; m.visible = on; m.position.set(7.6 + u * 0.4, 0.8 + (i % 7 - 3) * 0.62 * u + Math.sin(i * 3) * 0.2, (i % 5 - 2) * 0.7 * u); });
  bolt.material.emissive = new THREE.Color(0x66ddff); bolt.material.emissiveIntensity = clamp((pe - 0.55) * 2) * 1.2;
  braid.material.emissive = new THREE.Color(0x3bb7ff); braid.material.emissiveIntensity = pe > 0 && pe < 1.4 ? 0.7 : 0;
  cam.position.set(lerp(-5.5, 3.5, sm(k)), lerp(2.6, 2.0, sm(k)), lerp(4.8, 4.6, sm(k))); cam.lookAt(V(lerp(-2, 5.8, sm(k)), 0.8, 0)); cam.fov = 40; cam.updateProjectionMatrix();
  label("j", "<b>Metal jacket</b><small>braided shield around the wires</small>", V(-3, 1.45, 0.4), win(t, 44.1, 45.4, 0.3, 0.3), { dy: -10 });
  label("cu", "<b>Copper</b><small>untouched · pulse never reaches it</small>", V(3.0, 0.8, 0), win(t, 47.9, 49.4, 0.3, 0.3), { dy: -34 });
  label("af", "<b>Airframe</b><small>pulse is led into the metal skin</small>", V(8.1, 3.5, 0), win(t, 46.6, 48.4, 0.3, 0.3), { dy: -10 });
});
window.DURATION = 102; window.ready = true;
window.render = (t) => {
  subtitles(t); clearHud(); wave.style.opacity = 0; bars.style.opacity = 0; GOLD = false;
  const s = SHOTS.find((s) => t >= s.a && t < s.b) || SHOTS[SHOTS.length - 1];
  s.f(Math.min(t, 99.19), (t - s.a) / (s.b - s.a)); if (!window.__META) r.render(scene, cam); // Blender frames (Lane A) bring their own picture: only the HUD is drawn
  const fadeIn = clamp(1 - t / 0.4), fadeOut = clamp((t - 98.45) / 0.55); const end = clamp((t - 99.1) / 0.6);
  $("fade").style.opacity = String(Math.max(fadeIn, end > 0 ? 1 : fadeOut)); $("endc").style.opacity = String(end); if (end > 0) $("sub").textContent = ""; else if (t > 98.5) $("sub").textContent = "";
};
