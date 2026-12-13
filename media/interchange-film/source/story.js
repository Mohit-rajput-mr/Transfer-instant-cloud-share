// HOW A CROSSROADS BECOMES A STACK — one crossroads at real size through five eras, one unbroken camera:
// a driver's hands on the wheel high on a five-level stack → pull out to the whole interchange → time runs back to the
// village crossroads with four stop signs → it grows (queues, signals, a highway and a diamond, a cloverleaf, the stack) →
// exploded levels → a column and box girder in x-ray next to a 10-storey building → back into the car.
// Traffic is simulated (traffic.js: car-following, all-way stop, signal phases), so queues and the "one car every two
// seconds" on green come out of the model. Brand inside the world (no end card): the box-truck livery, a highway
// billboard, and a file received on the car's screen.
// Facts used: all-way stop = every car stops, first to stop goes first, a few seconds each; saturation headway on green
// ≈ 2 s/car/lane; a freeway lane carries ≈ 2,000 cars/h; diamond ramps end at signals; cloverleaf loops = 270° right turns
// with weaving between loops; a stack gives every left turn its own flyover (Dallas High Five: 5 levels, top ≈ 37 m);
// concrete columns carry hollow post-tensioned box girders reinforced with steel bars; a storey ≈ 3.3 m.
import { THREE, H } from "./kit/hd.js";
import { HTEXP } from "./kit/humans.js";
import { sky, ground, trees, buildings, scatter } from "./world.js";
import { crossroads, diamond, clover, stack, LV, AUX, chain } from "./layouts.js";
import { Fleet, setBrand } from "./cars.js";
import { streets, flow, light } from "./traffic.js";
import { heroCar, loadDriver, seatDriver, handsOnWheel } from "./driver.js";
import { MAT, Path, prof } from "./roads.js";
const { V, clamp, smooth, lerp, win, at, end, look, callout, hudEl, hudShow } = H;
const scene = H.scene;
window.FADEIN = 0.4; window.FADEOUT = 0.9; window.THREE = THREE; window.NOENDCARD = 1;
H.$("endc").style.display = "none";
const sm = (x) => smooth(clamp(x));

// ---------------------------------------------------------------- word times (+ word-timed subtitles)
let WORDS = {}; try { WORDS = await (await fetch("vo/words.json")).json(); } catch (e) {}
const norm = (s) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
function W(key, word, nth = 0) {
  const w = WORDS[key]; if (w) { let n = 0; for (const [tx, a] of w) if (norm(tx) === norm(word) || norm(tx).startsWith(norm(word))) { if (n++ === nth) return at(key) + a; } }
  return at(key);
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

// ---------------------------------------------------------------- brand prints (house mark + wordmark, our own words)
const img = (s) => new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = s; });
const [MARKW, MARKD, WORD] = await Promise.all([img("assets/mark_white.png"), img("assets/mark_dark.png"), img("kit/logo.svg")]);
const tint = (im, col, w, h) => { const c = document.createElement("canvas"); c.width = w; c.height = h; const g = c.getContext("2d"); g.drawImage(im, 0, 0, w, h); g.globalCompositeOperation = "source-in"; g.fillStyle = col; g.fillRect(0, 0, w, h); return c; };
const brandBlock = (g, x, y, s, dark) => { const mk = dark ? MARKD : MARKW; if (mk) g.drawImage(mk, x, y, s, s); if (WORD) { const ww = s * 3.4, wh = (ww * 290) / 2172; g.drawImage(dark ? tint(WORD, "#14202c", 2172, 290) : WORD, x + s * 1.12, y + s / 2 - wh / 2, ww, wh); } };
// box-truck livery (both sides): white panel, mark + name, a line in our words
setBrand(H.canvasTex(1024, 512, (g, w, h) => { g.fillStyle = "#f4f5f2"; g.fillRect(0, 0, w, h); const gr = g.createLinearGradient(0, h * 0.72, 0, h); gr.addColorStop(0, "#1f6fe0"); gr.addColorStop(1, "#0e3f8f"); g.fillStyle = gr; g.fillRect(0, h * 0.74, w, h * 0.26);
  brandBlock(g, 90, 120, 150, true); g.fillStyle = "#3a4654"; g.font = "600 44px sans-serif"; g.fillText("Send any file. Instantly.", 96, 340);
  g.fillStyle = "rgba(0,0,0,0.06)"; for (let x = 0; x < w; x += 64) g.fillRect(x, 0, 2, h); }));
// the car's centre screen: a trip file just received
const SCREEN = H.canvasTex(512, 312, (g, w, h) => { g.fillStyle = "#0b1016"; g.fillRect(0, 0, w, h);
  g.fillStyle = "#121a23"; g.fillRect(0, 0, w, 54); brandBlock(g, 16, 9, 36, false);
  g.fillStyle = "#1a2531"; g.beginPath(); g.roundRect(22, 74, w - 44, 120, 16); g.fill();
  g.fillStyle = "#3dff8c"; g.beginPath(); g.arc(62, 134, 20, 0, 7); g.fill(); g.strokeStyle = "#0b1016"; g.lineWidth = 5; g.beginPath(); g.moveTo(52, 134); g.lineTo(60, 142); g.lineTo(74, 126); g.stroke();
  g.fillStyle = "#e8eef4"; g.font = "600 24px sans-serif"; g.fillText("Trip plan received", 98, 124); g.fillStyle = "#9aa7b4"; g.font = "20px sans-serif"; g.fillText("route-north.pdf · 2.4 MB", 98, 156);
  // a tiny map of the stack ahead
  g.strokeStyle = "#5ab0ff"; g.lineWidth = 6; g.beginPath(); g.moveTo(40, 290); g.quadraticCurveTo(190, 280, 230, 216); g.stroke();
  g.strokeStyle = "#3a4654"; g.lineWidth = 4; for (const [a, b, c, d] of [[20, 250, 490, 250], [256, 210, 256, 312], [120, 312, 400, 210]]) { g.beginPath(); g.moveTo(a, b); g.lineTo(c, d); g.stroke(); }
  g.fillStyle = "#e8eef4"; g.font = "600 22px sans-serif"; g.fillText("1.2 km · no stops", 300, 290); });
const BOARD = H.canvasTex(1024, 384, (g, w, h) => { const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, "#0e2a52"); gr.addColorStop(1, "#1f6fe0"); g.fillStyle = gr; g.fillRect(0, 0, w, h);
  brandBlock(g, 70, 70, 130, false); g.fillStyle = "#ffffff"; g.font = "700 58px sans-serif"; g.fillText("Big files? No waiting.", 72, 300); });

// ---------------------------------------------------------------- world
H.floor.visible = false; H.backdrop.visible = false; sky(scene); ground(scene);
H.key.position.set(-400, 600, 500); H.key.target.position.set(0, 0, 0); H.key.intensity = 3.0;
Object.assign(H.key.shadow.camera, { left: -320, right: 320, top: 320, bottom: -320, near: 10, far: 2000 }); H.key.shadow.camera.updateProjectionMatrix(); H.key.shadow.bias = -0.0005; H.key.shadow.normalBias = 0.5;
H.hemi.color.set(0xcfe2ff); H.hemi.groundColor.set(0x9a927a); H.hemi.intensity = 1.3;
const bounce = new THREE.DirectionalLight(0xc8bfa2, 0.7); bounce.position.set(0.3, -1, 0.2); scene.add(bounce);
H.rimA.intensity = 0; H.rimB.intensity = 0; H.envK.value = 0.25;
H.cam.far = 8000; H.cam.near = 0.03; H.cam.updateProjectionMatrix();
H.r.localClippingEnabled = true;

const ERA = [crossroads(), crossroads({ lanesEach: 2, signals: true }), diamond(), clover(), stack()];
ERA.forEach((g) => scene.add(g));
const S4 = ERA[4].userData;
// each era gets its own materials, clipped by its own plane (the construction sweep between eras)
const PL = ERA.map(() => new THREE.Plane(V(0, 1, 0), 1e6));
const XRAYM = [];
ERA.forEach((g, k) => { const cache = new Map();
  g.traverse((o) => { if (!o.isMesh) return; const m0 = o.material; if (!cache.has(m0)) { const m = m0.clone(); m.clippingPlanes = [PL[k]]; m.clipShadows = true; cache.set(m0, m); if (k === 4 && m0 === MAT.concrete) XRAYM.push(m); } o.material = cache.get(m0); }); });

// right-turn connector levels (for the exploded view)
S4.rts.forEach((p, k) => { const r = S4.routes.find((q) => q.path === p); if (r) r.level = k % 2 ? 2 : 1; });

// town: houses and towers on free land (never on any era's roads), trees
const ROADPTS = []; for (const g of ERA) for (const r of g.userData.routes) { const p = r.path; for (let s = 0; s < p.len; s += 6) { const q = p.at(s); if (Math.abs(q.x) < 1000 && Math.abs(q.z) < 1000) ROADPTS.push([q.x, q.z]); } }
const GRID = new Map(), CELL = 32, gk = (i, j) => i * 100003 + j;
for (const q of ROADPTS) { const k = gk(Math.floor(q[0] / CELL), Math.floor(q[1] / CELL)); if (!GRID.has(k)) GRID.set(k, []); GRID.get(k).push(q); }
const nearRoad = (x, z, d) => { const r = Math.ceil(d / CELL), i0 = Math.floor(x / CELL), j0 = Math.floor(z / CELL);
  for (let i = i0 - r; i <= i0 + r; i++) for (let j = j0 - r; j <= j0 + r; j++) { const c = GRID.get(gk(i, j)); if (c) for (const [a, b] of c) if ((a - x) * (a - x) + (b - z) * (b - z) < d * d) return true; }
  return false; };
let lotN = 0;
const lots = [
  ...scatter(70, 45, 420, (x, z) => nearRoad(x, z, 30), (x, z) => ({ x, z, r: Math.atan2(-z, x) + Math.PI / 2, kind: "house", born: -10, gap: 22, n: lotN++ })),
  ...scatter(220, 120, 900, (x, z) => nearRoad(x, z, 32), (x, z, r) => ({ x, z, r: Math.atan2(-z, x) + Math.PI / 2, kind: "house", born: 18.6 + (r / 900) * 5 + ((lotN * 0.37) % 1) * 1.2, gap: 22, n: lotN++ })),
  ...scatter(26, 480, 1100, (x, z) => nearRoad(x, z, 60), (x, z) => ({ x, z, r: Math.round((Math.atan2(-z, x) / Math.PI) * 2) * (Math.PI / 2), kind: "tower", v: lotN % 4, w: 22 + (lotN % 3) * 6, d: 22 + (lotN % 2) * 8, born: 38.5 + ((lotN * 0.61) % 1) * 18, gap: 60, n: lotN++ })),
];
const TOWN = buildings(scene, lots);
const treeSpots = scatter(700, 30, 1000, (x, z) => nearRoad(x, z, 16) || lots.some((l) => Math.hypot(l.x - x, l.z - z) < (l.kind === "tower" ? 30 : 12)), (x, z) => ({ x, z, s: 0.8 + ((x * 13.7 + z * 7.1) % 1 + 1) % 1 * 0.7, r: x * 0.1 }));
const TREES = trees(scene, treeSpots);
// a highway billboard (from the highway era on) on free land beside highway B
const BB = new THREE.Group(); { const bx = (() => { for (let z = -230; z > -420; z -= 10) for (const x of [52, 60, 70]) if (!nearRoad(x, z, 26)) return [x, z]; return [60, -300]; })();
  for (const s of [-1, 1]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 9, 10), MAT.steel); p.position.set(s * 4, 4.5, 0); BB.add(p); }
  const bd = new THREE.Mesh(new THREE.BoxGeometry(14, 5.2, 0.4), [MAT.steel, MAT.steel, MAT.steel, MAT.steel, new THREE.MeshStandardMaterial({ map: BOARD, roughness: 0.6, emissive: 0xffffff, emissiveMap: BOARD, emissiveIntensity: 0.15 }), MAT.steel]); bd.position.y = 11; BB.add(bd);
  BB.position.set(bx[0], 0, bx[1]); BB.rotation.y = -0.5; BB.traverse((o) => { if (o.isMesh) o.castShadow = true; }); scene.add(BB); }

// ---------------------------------------------------------------- traffic per era
const R0 = ERA[0].userData.routes, R1 = ERA[1].userData.routes;
const TR = [];
TR[0] = streets(R0, { control: "stop", t0: 5, t1: 27, warm: 50, v0: 12.5, seed: 3, rate: (t) => 0.05 + 0.13 * sm((t - 18.5) / 3.5) });
TR[1] = streets(R1, { control: "signal", t0: 22, t1: 44, warm: 45, v0: 14, seed: 5, rate: () => 0.21 });
{ const d = ERA[2].userData;
  // each off-ramp continues past its signal: a right turn onto road A and away (so no car ends at the stop line)
  const Ah = (x) => { const u = (x + 1200) / 2400, f = (a) => (a + 1200) / 2400; return prof([0, 0], [f(-200), 0], [f(-60), 7.5], [f(60), 7.5], [f(200), 0], [1, 0])(u); };
  const contW = new Path([-45, -13], Math.PI / 2, [{ arc: 7.5, turn: -Math.PI / 2 }, { line: 400 }], (u) => Ah(-45 - Math.max(0, u * 411.8 - 11.8)));
  const conts = [contW, contW.rotated(Math.PI, (u) => Ah(-45 - Math.max(0, u * 411.8 - 11.8)))];
  const offR = d.routes.filter((r) => r.ramp).map((r, i) => ({ path: chain(r.path, conts[i]), sStop: r.path.len - 1, app: 1, turn: "S", lane: "ramp" + i }));
  const fl = flow([...d.routes.filter((r) => r.flow), { path: d.ramps[1], off: 0, ramp: true }, { path: d.ramps[3], off: 0, ramp: true }], { v: 29, headway: 2.0, seed: 11 });
  const rp = streets(offR, { control: "signal", t0: 34, t1: 58, warm: 45, v0: 16, seed: 9, rate: () => 0.14, sigOff: 6 });
  TR[2] = { each: (t, f) => { fl.each(t, f); rp.each(t, f); } }; }
TR[3] = flow(ERA[3].userData.routes, { v: 29, headway: 2.1, seed: 13 });
const HERO = { route: S4.routes.find((r) => r.path === S4.flys[1]) };
TR[4] = flow(S4.routes, { v: 29, headway: 2.6, seed: 17 });
const heroS = (t) => (t < 50 ? 310 + 22 * t : 198 + 21 * (t - 92));

// ---------------------------------------------------------------- hero car + driver
const CAR = heroCar(scene, SCREEN); window.CAR = CAR;
const P = await loadDriver(CAR); window.P = P;
await Promise.all(HTEXP);
const FLEET = new Fleet(scene, { sedan: 420, suv: 320, hatch: 240, pickup: 150, truck: 70 });
const truck = (() => { const m = new THREE.Group(); return m; })(); void truck;

// ---------------------------------------------------------------- overlays: arrows on the road, HUD, callouts
const C = { ink: "#f2f4f7", dim: "#9aa4ae", red: "#ff5a3c", blue: "#5ab0ff", green: "#3dff8c", amber: "#ffb347" };
const box = (inner, w = 940) => `<div style="width:1080px;display:flex;justify-content:center"><div style="width:${w}px;padding:26px 34px;border-radius:26px;background:rgba(8,10,14,.8);border:1.5px solid rgba(255,255,255,.16)">${inner}</div></div>`;
const pill = (txt, col = C.dim) => `<div style="width:1080px;text-align:center"><span style="display:inline-block;padding:14px 28px;border-radius:999px;background:rgba(8,10,14,.74);border:1.5px solid rgba(255,255,255,.18);font:800 30px M;letter-spacing:.12em;color:${col}">${txt}</span></div>`;
const lab = (t, c = C.dim) => `<div style="font:600 24px M;letter-spacing:.14em;color:${c}">${t}</div>`;
const big = (id, c = C.ink) => `<div id="${id}" style="font:800 64px M;color:${c}">0</div>`;
hudEl("five", pill("5 LEVELS · 0 TRAFFIC LIGHTS ON THE HIGHWAYS", C.ink), { left: "0px", top: "1500px" });
hudEl("turns", box(`<div style="display:flex;justify-content:space-between;align-items:center"><div>${lab("ALL-WAY STOP")}<div style="font:800 40px M;color:${C.ink};margin-top:6px">ONE CAR AT A TIME</div></div><div style="text-align:right">${lab("EACH")}<div style="font:800 56px M;color:${C.amber}">≈ 4 s</div></div></div>`), { left: "0px", top: "1440px" });
hudEl("wait", box(`<div style="display:flex;justify-content:space-between;align-items:center">${lab("CARS WAITING")}${big("wN", C.red)}</div>`), { left: "0px", top: "1440px" });
hudEl("green", box(`<div style="display:flex;justify-content:space-between;align-items:center"><div>${lab("ON GREEN, PER LANE")}<div style="font:800 44px M;color:${C.green};margin-top:6px">1 CAR / ≈ 2 s</div></div><div style="text-align:right">${lab("THROUGH")}${big("gN", C.ink)}</div></div>`), { left: "0px", top: "1440px" });
hudEl("cap", box(`<div style="display:flex;justify-content:space-between;align-items:center"><div>${lab("ONE HIGHWAY LANE")}<div style="font:800 44px M;color:${C.ink};margin-top:6px">≈ 2,000 CARS / HOUR</div></div><div style="text-align:right">${lab("RED LIGHTS")}<div style="font:800 56px M;color:${C.green}">0</div></div></div>`), { left: "0px", top: "1440px" });
hudEl("cross", pill("NO TWO PATHS CROSS ON ONE LEVEL", C.green), { left: "0px", top: "1520px" });
hudEl("lvl", box(`<div style="display:flex;justify-content:space-between;align-items:center">${lab("LEVELS")}${big("lN", C.ink)}</div>`), { left: "0px", top: "1460px" });
hudEl("h", box(`<div style="display:flex;justify-content:space-between;align-items:center"><div>${lab("TOP RAMP DECK")}<div id="hN" style="font:800 64px M;color:${C.ink}">0 m</div></div><div style="text-align:right">${lab("10 STOREYS")}<div style="font:800 56px M;color:${C.amber}">≈ 33 m</div></div></div>`), { left: "0px", top: "1440px" });
H.callouts({ stop: ["STOP sign", C.red], lt: ["Green arrow", C.green, "left turns go alone"], red: ["Red", C.red, "this road waits"], rsig: ["Lights at the ramp end", C.amber], loop: ["270° loop", C.green, "a left turn, made by turning right"],
  weave: ["Same short lane", C.red, "leaving ⇄ joining"], L0: ["1 · Local streets", C.ink], L1: ["2 · Highway", C.blue], L2: ["3 · Highway", C.blue], L3: ["4 · Left-turn flyovers", C.amber], L4: ["5 · Left-turn flyovers", C.amber],
  bld: ["10-storey building", C.amber, "≈ 33 m"], rebar: ["Steel bars", C.red, "inside the concrete"], box: ["Hollow box beam", C.blue], col: ["Concrete column", C.ink] });

/** a glowing arrow ribbon laid on a path from s0 to s1 (drawn progressively), with a head */
function arrow(path, s0, s1, col, w = 2.2, lift = 0.6) {
  const n = Math.max(4, Math.round((s1 - s0) / 1.5)), pos = [], idx = [];
  for (let i = 0; i <= n; i++) { const s = lerp(s0, s1, i / n); for (const o of [-w / 2, w / 2]) { const p = path.at(s, o, lift); pos.push(p.x, p.y, p.z); } }
  for (let i = 0; i < n; i++) { const q = i * 2; idx.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); }
  const g = new THREE.BufferGeometry(); g.setIndex(idx); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  const m = new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false, toneMapped: false });
  const body = new THREE.Mesh(g, m); body.renderOrder = 5; scene.add(body);
  const head = new THREE.Mesh(new THREE.ConeGeometry(w * 0.9, w * 1.8, 3), m); head.renderOrder = 5; scene.add(head);
  return (k, show) => { m.opacity = 0.85 * show; body.visible = head.visible = show > 0; if (!show) return;
    const cnt = Math.max(1, Math.floor(n * clamp(k))) * 6; g.setDrawRange(0, cnt);
    const se = lerp(s0, s1, clamp(k)), p = path.at(se, 0, lift + 0.05), d = path.tan(se); head.position.copy(p); head.quaternion.setFromUnitVectors(V(0, 1, 0), d); head.rotateY(Math.PI / 6); };
}
const D3 = ERA[3].userData;
const loopA = arrow(D3.loops[0], 0, D3.loops[0].len - 2, 0x3dff8c);
// the weave: the loop whose end is nearest another loop's start
const weave = (() => { let best = null; D3.loops.forEach((a, j) => D3.loops.forEach((b, k) => { if (j === k) return; const d = a.at(a.len).distanceTo(b.at(0)); if (!best || d < best.d) best = { d, a, b }; })); return best; })();
const joinA = arrow(weave.a, weave.a.len - 42, weave.a.len - 1, 0x5ab0ff, 1.6), leaveA = arrow(weave.b, 1, 42, 0xff5a3c, 1.6);
const weaveMid = weave.a.at(weave.a.len - 4).add(weave.b.at(4)).multiplyScalar(0.5);
const FLYCOL = [0xff5a3c, 0x3dff8c, 0x5ab0ff, 0xffb347];
const flyA = S4.flys.map((p, k) => arrow(p, 2, p.len - 2, FLYCOL[k], 2.0, 0.9));

// ---------------------------------------------------------------- the x-ray column + box girder at the top flyover
const FLYR = S4.levels[4][0];   // road group of flys[1]
const PIER = (() => { let best = null; FLYR.traverse((o) => { if (o.userData && o.userData.s !== undefined && o.userData.h) { const d = Math.abs(o.userData.s - S4.flys[1].len * 0.5); if (!best || d < best.d) best = { d, o }; } }); return best.o; })();
const PS = PIER.userData.s, PH = PIER.userData.h, BENT = !!PIER.userData.bent;
const PP = BENT ? PIER.children[0].position.clone().setY(PH) : S4.flys[1].at(PS);   // the x-rayed column (a bent's first leg)
const XR = new THREE.Group(); scene.add(XR);
{ const rebar = new THREE.MeshStandardMaterial({ color: 0xc0623a, roughness: 0.55, metalness: 0.6, emissive: 0x5a1a08, emissiveIntensity: 0.6 });
  const colR = Math.min(2.6, 1.4 + PH * 0.03) * 0.62, ez = BENT ? 1 : 1.25;
  const cage = new THREE.Group(); cage.position.set(PP.x, 0, PP.z); cage.rotation.y = BENT ? 0 : PIER.rotation.y; XR.add(cage);
  for (let i = 0; i < 28; i++) { const a = (i / 28) * Math.PI * 2; const b = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, PH - 0.6, 6), rebar); b.position.set(Math.cos(a) * (colR - 0.1), (PH - 0.6) / 2, Math.sin(a) * (colR - 0.1) * ez); cage.add(b); }
  for (let y = 0.4; y < PH - 1.8; y += 0.3) { const h = new THREE.Mesh(new THREE.TorusGeometry(colR - 0.1, 0.018, 5, 28), rebar); h.rotation.x = Math.PI / 2; h.scale.set(1, ez, 1); h.position.y = y; cage.add(h); }
  // the box girder: inner hollow cells and its reinforcement, along 30 m of the deck around the pier
  const path = S4.flys[1], hw = (1 * 3.65 + 2 * 2.4) / 2, dep = 2.0;
  const cellM = new THREE.MeshStandardMaterial({ color: 0x5a6a78, roughness: 0.8, side: THREE.DoubleSide, transparent: true, opacity: 0.55, depthWrite: false });
  const sweep = (prof2, s0, s1, mat) => { const n = Math.round((s1 - s0) / 1), m = prof2.length, pos = [], idx = [];
    for (let i = 0; i <= n; i++) { const s = s0 + ((s1 - s0) * i) / n; for (const [o, u] of prof2) { const p = path.at(s, o, u); pos.push(p.x, p.y, p.z); } }
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = i * m + j, b = i * m + ((j + 1) % m), c = a + m, d = b + m; idx.push(a, c, b, b, c, d); }
    const g = new THREE.BufferGeometry(); g.setIndex(idx); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); const o = new THREE.Mesh(g, mat); XR.add(o); return o; };
  for (const c of [-1, 1]) sweep([[c * 0.25, -0.3], [c * hw * 0.55, -0.3], [c * hw * 0.5, -dep + 0.3], [c * 0.25, -dep + 0.3]], PS - 15, PS + 15, cellM);   // two hollow cells
  for (const [o, u] of [[-hw * 0.8, -0.12], [-hw * 0.4, -0.12], [0, -0.12], [hw * 0.4, -0.12], [hw * 0.8, -0.12], [-hw * 0.55, -dep + 0.12], [-hw * 0.2, -dep + 0.12], [hw * 0.2, -dep + 0.12], [hw * 0.55, -dep + 0.12]])
    sweep([[o - 0.03, u - 0.03], [o + 0.03, u - 0.03], [o + 0.03, u + 0.03], [o - 0.03, u + 0.03]], PS - 15, PS + 15, rebar);
  for (let s = PS - 15; s <= PS + 15; s += 0.6) { const pts = [[-hw * 0.88, -0.1], [hw * 0.88, -0.1], [hw * 0.58, -dep + 0.1], [-hw * 0.58, -dep + 0.1], [-hw * 0.88, -0.1]].map(([o, u]) => path.at(s, o, u));
    const l = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, "catmullrom", 0), 12, 0.018, 4), rebar); XR.add(l); }
  XR.visible = false; }
// the 10-storey building beside the column (rises when the line says so)
const TEN = new THREE.Group(); { const tex = H.canvasTex(256, 512, (g, w, h) => { g.fillStyle = "#c9c2b4"; g.fillRect(0, 0, w, h); const fh = h / 10;
    for (let f = 0; f < 10; f++) { g.fillStyle = "#9a9284"; g.fillRect(0, f * fh, w, 3); for (let c = 0; c < 5; c++) { const gr = g.createLinearGradient(0, f * fh, 0, f * fh + fh); gr.addColorStop(0, "#7b93ab"); gr.addColorStop(1, "#2e3e50"); g.fillStyle = gr; g.fillRect(c * (w / 5) + 6, f * fh + fh * 0.22, w / 5 - 12, fh * 0.62); } } });
  const b = new THREE.Mesh(new THREE.BoxGeometry(18, 33, 16), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.7 })); b.position.y = 16.5; b.castShadow = b.receiveShadow = true; TEN.add(b);
  const side = path0 => path0; void side;
  const off = S4.flys[1].tan(PS); const r = V(-off.z, 0, off.x);
  TEN.position.copy(PP).addScaledVector(r, 30); TEN.position.y = 0; TEN.rotation.y = Math.atan2(-off.z, off.x); scene.add(TEN); TEN.visible = false; }
// a height rule from the ground to the top deck
const RULE = new THREE.Group(); { const m = new THREE.MeshBasicMaterial({ color: 0xffb347, toneMapped: false });
  const bar = new THREE.Mesh(new THREE.BoxGeometry(0.25, 1, 0.25), m); bar.position.y = 0.5; RULE.add(bar); RULE.userData.bar = bar;
  for (let y = 0; y <= 32; y += 4) { const t = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.18, 0.18), m); t.position.y = y; RULE.add(t); }
  const off = S4.flys[1].tan(PS); const r = V(-off.z, 0, off.x); RULE.position.copy(PP).addScaledVector(r, 9); RULE.position.y = 0; scene.add(RULE); RULE.visible = false; }

// ---------------------------------------------------------------- eras over time: which era stands, and the build sweeps
const T = { rew: [7.0, 9.4], e01: [at("queue") + 6.6, at("lights") - 0.05], e12: [W("highway", "highway") - 0.4, W("highway", "single") + 0.4], e23: [end("diamond") + 0.15, at("clover") - 0.05], e34: [end("clover") + 0.05, at("stack") - 0.05] };
const SW = [[4, 0, T.rew, V(-0.8, 0.5, -0.5)], [0, 1, T.e01, V(1, 0.45, 0.35)], [1, 2, T.e12, V(0.25, 0.4, 1)], [2, 3, T.e23, V(1, 0.5, 0.15)], [3, 4, T.e34, V(-0.3, 0.55, 1)]];
for (const s of SW) s[3].normalize();
/** era state at t → [{k, plane: null | {n, c, keepAbove}}] */
function eras(t) {
  let cur = 4;
  for (const [a, b, [t0, t1], n] of SW) {
    if (t < t0) break;
    if (t < t1) { const u = sm((t - t0) / (t1 - t0)), c = lerp(-950, 950, u); return [{ k: a, n, c, keep: +1 }, { k: b, n, c, keep: -1 }]; }
    cur = b; }
  return [{ k: cur }];
}
const visAt = (st, p) => !st.n || st.keep * (st.n.dot(p) - st.c) >= 0;

// ---------------------------------------------------------------- camera: one continuous path (Hermite through timed keys)
const K = [];   // [t, pos, target, fov]
const key = (t, p, g, f = 40) => K.push([t, p, g, f]);
const XW = (x, y, z) => V(x, y, z);
key(6.2, XW(-215, 128, 248), XW(0, 14, 0), 42);
key(7.0, XW(-200, 120, 232), XW(0, 12, 0), 42);
key(9.6, XW(-44, 17, 46), XW(0, 1, 0), 40);
key(W("stop", "every") + 0.2, XW(-34, 9, 30), XW(-4, 1, 2), 40);
key(W("stop", "turns") + 0.3, XW(-24, 4.2, 15), XW(-6, 1.2, 2.5), 42);
key(end("stop") + 0.3, XW(-30, 12, 36), XW(-2, 0, 0), 40);
key(W("queue", "town") + 0.2, XW(-70, 34, 66), XW(-20, 0, 4), 42);
key(end("queue"), XW(-170, 74, 92), XW(-80, 0, 4), 42);
key(at("lights") + 0.4, XW(-120, 40, 64), XW(-40, 0, 4), 42);
key(W("lights", "two") + 0.2, XW(-64, 8, 20), XW(-14, 2.5, 4), 42);
key(W("lights", "arrow") + 0.4, XW(-40, 16, 34), XW(0, 2, 0), 42);
key(W("lights", "while") + 0.3, XW(-58, 40, 62), XW(0, 0, 0), 42);
key(end("lights") + 0.5, XW(-76, 52, 80), XW(0, 0, 0), 42);
key(W("highway", "single"), XW(-190, 120, 190), XW(0, 0, 0), 42);
key(W("highway", "none") - 0.1, XW(-34, 7, 140), XW(-12, 3, 30), 42);
key(W("highway", "light") + 0.2, XW(-30, 6, 100), XW(-10, 3, 0), 42);
key(end("highway"), XW(-70, 20, 70), XW(0, 7, 0), 42);
key(W("diamond", "ramps", 1), XW(-100, 26, -46), XW(-42, 7, -12), 42);
key(end("diamond") + 0.2, XW(-104, 30, -40), XW(-42, 7, -10), 42);
key(at("clover") + 0.3, XW(-230, 180, 230), XW(0, 0, 0), 42);
key(W("clover", "loop") - 0.2, XW(-140, 92, 150), XW(-50, 4, 55), 42);
key(W("clover", "right") + 0.2, XW(-130, 82, 150), XW(-50, 4, 55), 42);
key(W("clover", "cars") , XW(weaveMid.x - 44, 48, weaveMid.z - 58), XW(weaveMid.x, 2, weaveMid.z), 42);
key(end("clover"), XW(weaveMid.x - 38, 42, weaveMid.z - 50), XW(weaveMid.x, 2, weaveMid.z), 42);
key(at("stack") + 0.2, XW(-250, 190, 290), XW(0, 14, 0), 42);
key(end("stack") - 0.2, XW(-205, 130, 255), XW(0, 16, 0), 42);
key(at("levels") + 0.8, XW(-330, 110, 250), XW(0, 46, 0), 40);
key(end("levels") - 0.2, XW(-310, 100, 240), XW(0, 44, 0), 40);
const PR = V(PP.x, 0, PP.z), OUTW = S4.flys[1].tan(PS), RT = V(-OUTW.z, 0, OUTW.x);
const pc = (a, b, y) => PR.clone().addScaledVector(RT, a).addScaledVector(OUTW, b).setY(y);
key(at("build") + 0.6, pc(-70, -30, 9), pc(8, 0, 15), 44);
key(W("build", "as"), pc(-64, -34, 12), pc(16, 0, 17), 46);
key(W("build", "building") + 0.4, pc(-68, -26, 14), pc(16, 0, 17), 46);
key(W("build", "concrete"), pc(-46, -34, PH + 5), pc(0, 0, PH - 8), 44);
key(end("build") + 0.2, pc(-36, -26, PH + 9), pc(0, 0, PH - 3), 46);
key(W("end", "any") , XW(-150, 90, 170), XW(0, 20, 0), 42);
const hermite = (t) => {
  if (t <= K[0][0]) return K[0]; if (t >= K[K.length - 1][0]) return K[K.length - 1];
  let i = 0; while (K[i + 1][0] <= t) i++;
  const [t0, p0, g0, f0] = K[i], [t1, p1, g1, f1] = K[i + 1], dt = t1 - t0, u = (t - t0) / dt;
  const tg = (j, f) => { const a = K[Math.max(0, j - 1)], b = K[Math.min(K.length - 1, j + 1)]; if (j === 0 || j === K.length - 1) return f(a, b).multiplyScalar(0); return f(a, b).multiplyScalar(1 / (b[0] - a[0])); };
  const h00 = 2 * u ** 3 - 3 * u ** 2 + 1, h10 = u ** 3 - 2 * u ** 2 + u, h01 = -2 * u ** 3 + 3 * u ** 2, h11 = u ** 3 - u ** 2;
  const mix = (a0, a1, m0, m1) => a0.clone().multiplyScalar(h00).addScaledVector(m0, h10 * dt).addScaledVector(a1, h01).addScaledVector(m1, h11 * dt);
  const pos = mix(p0, p1, tg(i, (a, b) => b[1].clone().sub(a[1])), tg(i + 1, (a, b) => b[1].clone().sub(a[1])));
  const tgt = mix(g0, g1, tg(i, (a, b) => b[2].clone().sub(a[2])), tg(i + 1, (a, b) => b[2].clone().sub(a[2])));
  return [t, pos, tgt, lerp(f0, f1, smooth(u))];
};
// the in-car shots (car frame) and the blend into / out of the world path
const IN = { p: V(-0.95, 1.56, 0.08), g: V(1.6, 0.98, -0.36), f: 58 }; window.IN = IN;
function carPose(t) {
  const sH = heroS(t), path = S4.flys[1], p = path.at(sH, 0), d = path.tan(sH);
  CAR.G.position.copy(p); CAR.G.rotation.set(0, Math.atan2(-d.z, d.x), Math.asin(clamp(d.y, -1, 1)), "YZX"); CAR.G.updateMatrixWorld(true);
  // steering wheel angle = atan(wheelbase · curvature) × ratio 15 (bicycle model), averaged over the road just behind and
  // ahead (a driver turns in a little before the bend and unwinds after it) — smooth, never twitchy
  let k = 0, n = 0; for (let ds = -8; ds <= 22; ds += 3) { const a = path.tan(sH + ds), b = path.tan(sH + ds + 3); k += -(a.x * b.z - a.z * b.x) / 3; n++; }
  return Math.atan(2.8 * (k / n)) * 15;
}
function camera(t) {
  const inA = 1 - sm((t - 2.4) / 3.6), inB = sm((t - (at("end") + 3.6)) / 3.4), inCar = t < 30 ? inA : inB;
  const w = hermite(t);
  const nr = inCar > 0.02 ? 0.03 : 0.8; if (H.cam.near !== nr) { H.cam.near = nr; H.cam.updateProjectionMatrix(); }
  if (window.CC) { const [cp, cg, cf] = window.CC; look(V(...cp), V(...cg), cf); return 0; }   // thumbnails: a fixed camera
  if (inCar <= 0) { look(w[1], w[2], w[3]); return 0; }
  // leaving: rise back out over the roof; returning: the reverse
  const u = 1 - inCar, lp = IN.p.clone().add(V(-7 * u, 5.5 * u, 1.2 * u)), lg = IN.g.clone().add(V(10 * u, -1 * u, 0));
  const cp = CAR.G.localToWorld(lp), cg = CAR.G.localToWorld(lg);
  const k = sm(u * 1.15);   // car frame → world path
  look(cp.lerp(w[1], k), cg.lerp(w[2], k), lerp(IN.f, w[3], k));
  return inCar;
}

// ---------------------------------------------------------------- sound cues from the picture (dump_cues.cjs → sfx.py)
// amb: every 0.25 s, how many cars are near the camera and how high it is (the road roar), and whether we are in the car;
// pass: each car that passes close to the camera, at its nearest moment, with its speed and side; sweep: the build sweeps.
window.SFX_CUES = () => {
  const out = [], near = new Map(), cp = V(), right = V();
  for (const [a, b, [t0, t1]] of SW) out.push({ k: a > b ? "rewind" : "sweep", t: t0, dur: t1 - t0 });
  for (let i = 0; i / 10 < window.DURATION; i++) { const t = i / 10;
    carPose(t); const ic = camera(t); cp.copy(H.cam.position); right.set(1, 0, 0).applyQuaternion(H.cam.quaternion);
    const st = eras(t); let n = 0;
    for (const s of st) TR[s.k].each(t, (kind, p, d, paint, c) => { if (!visAt(s, p)) return; const dd = p.distanceTo(cp); if (dd < 90) n += 1 - dd / 90;
      if (dd < 22) { const o = near.get(c) || { d: 1e9 }; if (dd < o.d) near.set(c, { d: dd, t, pan: clamp(p.clone().sub(cp).dot(right) / 12, -0.9, 0.9), truck: kind === "truck" }); }
      else { const o = near.get(c); if (o && o.d < 22) { out.push({ k: "pass", t: o.t, d: +o.d.toFixed(1), pan: +o.pan.toFixed(2), truck: o.truck }); near.delete(c); } } });
    if (i % 2 === 0) out.push({ k: "amb", t: +t.toFixed(2), n: +n.toFixed(2), h: +Math.max(0, cp.y).toFixed(1), car: +ic.toFixed(2) }); }
  return out;
};
// ---------------------------------------------------------------- per frame
const tmp = V();
let lastKey = "";
await H.ready();
H.frame("", async (t) => {
  // eras + sweeps
  const st = eras(t); const on = new Set(st.map((s) => s.k));
  ERA.forEach((g, k) => { g.visible = on.has(k); });
  for (const s of st) { const p = PL[s.k]; if (!s.n) p.set(V(0, 1, 0), 1e6); else p.set(s.n.clone().multiplyScalar(s.keep), -s.keep * s.c); }
  H.grade.uniforms.uSepia.value = 0.55 * win(t, T.rew[0] - 0.3, T.rew[1] + 0.2, 0.5, 0.6);
  // exploded levels
  const ex = win(t, at("levels") - 0.3, end("levels") + 0.6, 1.1, 1.0) * 16;
  S4.levels.forEach((objs, lv) => objs.forEach((o) => { o.position.y = lv * ex + (o.userData.baseY ??= o.position.y); }));
  // town grows (and runs backwards in the rewind)
  const rewK = t < T.rew[0] ? 1 : t < T.rew[1] ? 1 - sm((t - T.rew[0]) / (T.rew[1] - T.rew[0])) : 0;
  TOWN.update((l) => (l.born < 0 ? 1 : Math.max(rewK, sm((t - l.born) / 1.6))));
  BB.visible = t < T.rew[1] || t > T.e12[0] + 1; BB.position.y = 0;
  // hero car, driver hands
  const steer = carPose(t); const inCar = camera(t);
  const hp = S4.flys[1].at(heroS(t)); const heroOn = (t < T.rew[1] && st.some((q) => q.k === 4 && visAt(q, hp))) || t > at("end") - 1;
  CAR.G.visible = heroOn;
  if (heroOn && (inCar > 0 || t < 12)) { const sw = clamp(steer, -0.9, 0.9); window.STEER = sw; seatDriver(P, { steer: sw, t }); handsOnWheel(P, CAR, { steer: sw }); }
  // traffic: every era on screen, each car only where its era stands
  FLEET.begin();
  const camP = H.cam.position;
  for (const s of st) { const tr = TR[s.k]; const lift4 = s.k === 4;
    tr.each(t, (kind, p, d, paint, c) => {
      if (p.distanceToSquared(camP) > 1100 * 1100) return;
      if (!visAt(s, p)) return;
      if (lift4) { const r = c.r; if (r === HERO.route && heroOn) { const ds = ((c.s0 + c.v * t) % r.path.len) - heroS(t); if (Math.abs(ds) < 45) return; }
        if (r.level !== undefined) p.y += r.level * ex; }
      FLEET.put(kind, p, d, paint); }); }
  // the branded truck just ahead of the hero car
  if (heroOn) { const s = heroS(t) + 34, p = S4.flys[1].at(s, 0, 0, tmp).clone(); FLEET.put("truck", p, S4.flys[1].tan(s), 0); }
  FLEET.end();
  // signals (E1 crossroads, E2 ramp ends): heads follow the same phases the cars obey
  ERA[1].userData.signals.forEach((sg, a) => sg.userData.set([light(t, a, "S"), light(t, a, "S"), light(t, a, "L")]));
  ERA[2].userData.signals.forEach((sg) => sg.userData.set([light(t, 1, "S", 6)]));
  // arrows
  loopA(sm((t - W("clover", "loop")) / 2.4), win(t, W("clover", "loop") - 0.3, W("clover", "cars") - 0.2, 0.3, 0.4));
  const wv = win(t, W("clover", "cars") - 0.3, end("clover") + 0.6, 0.3, 0.4); joinA(sm((t - W("clover", "joining")) / 1.4), wv); leaveA(sm((t - W("clover", "leaving")) / 1.4), wv);
  flyA.forEach((f, k) => f(sm((t - W("stack", "every") - k * 0.35) / 1.6), win(t, W("stack", "every") - 0.2, end("stack") + 0.4, 0.3, 0.5)));
  // the column, the building, the rule, the x-ray
  const xr = win(t, W("build", "concrete") - 0.3, end("build") + 1.2, 0.8, 0.8);
  XR.visible = xr > 0.02; for (const m of XRAYM) { m.transparent = xr > 0; m.opacity = 1 - 0.78 * xr; m.depthWrite = xr < 0.5; }
  PIER.visible = true;
  const tb = win(t, W("build", "as") - 0.3, W("build", "concrete") + 1.2, 0.3, 0.6); TEN.visible = tb > 0; TEN.scale.set(1, Math.max(0.001, sm((t - W("build", "as") + 0.2) / 1.3) * (1 - sm((t - W("build", "concrete") + 0.1) / 1.0))), 1);
  const rk = win(t, W("build", "top") - 0.2, end("build") + 1, 0.3, 0.6); RULE.visible = rk > 0; const rh = 32 * sm((t - W("build", "top")) / 1.8); RULE.userData.bar.scale.y = Math.max(0.01, rh); RULE.children.forEach((c, i) => { if (i) c.visible = c.position.y <= rh + 0.01; });
  // trees: fixed
  // ---------------- overlays
  hudShow("five", win(t, W("hook", "five"), T.rew[0] - 0.1, 0.3, 0.3));
  callout("stop", t, W("stop", "every") - 0.2, W("stop", "turns") + 0.8, ERA[0].userData.signals[0].localToWorld(V(0, 2.4, 0)), 760, 600);
  hudShow("turns", win(t, W("stop", "turns") - 0.4, end("stop") + 0.4, 0.3, 0.3));
  if (t > W("queue", "rush") - 0.5 && t < T.e01[0] + 0.4) { let n = 0; for (const c of TR[0].cars) { const i = Math.round((t - (5 - 50)) / (1 / 35)); const s = c.S[i]; if (s > 0 && s < c.r.sStop && !c.go && c.r.sStop - s < 340) n++; } H.$("wN").textContent = n; hudShow("wait", win(t, W("queue", "rush") - 0.3, T.e01[0] + 0.3, 0.3, 0.3)); }
  if (t > at("lights") && t < end("lights") + 0.6) { let n = 0; const i = Math.round((t - (22 - 45)) / (1 / 35)); for (const c of TR[1].cars) if (c.r.app === 0 && c.S[i] > c.r.sStop + 1) n++; H.$("gN").textContent = n;
    hudShow("green", win(t, W("lights", "about") - 0.3, W("lights", "and") + 0.2, 0.3, 0.3)); }
  callout("lt", t, W("lights", "green") - 0.2, W("lights", "but") - 0.1, ERA[1].userData.signals[0].localToWorld(V(0, 6.4, 0)), 760, 520);
  callout("red", t, W("lights", "while") - 0.1, end("lights") + 0.4, ERA[1].userData.signals[1].localToWorld(V(0, 6.4, 0)), 300, 560);
  hudShow("cap", win(t, W("highway", "single") - 0.2, end("highway") - 1.5, 0.3, 0.3));
  callout("rsig", t, W("diamond", "end") - 0.4, end("diamond") + 0.3, ERA[2].userData.signals[0].localToWorld(V(0, 6.0, 0)), 760, 560);
  callout("loop", t, W("clover", "loop") + 0.2, W("clover", "cars") - 0.3, D3.loops[0].at(D3.loops[0].len * 0.55, 0, 1), 760, 520);
  callout("weave", t, W("clover", "fight") - 0.3, end("clover") + 0.4, weaveMid.clone().setY(1), 760, 520);
  hudShow("cross", win(t, W("stack", "no") - 0.2, end("stack") + 0.4, 0.3, 0.3));
  if (t > at("levels") - 0.5 && t < end("levels") + 0.8) {
    const LT = [W("levels", "local"), W("levels", "two"), W("levels", "two") + 0.5, W("levels", "layers"), W("levels", "layers") + 0.5];
    const anc = [V(-150, 0.5, 46), V(-9.9, 8 + ex, -150), V(-150, 16 + 2 * ex, 9.9), S4.flys[0].at(S4.flys[0].len * 0.5, 0, 3 * ex + 1), S4.flys[1].at(S4.flys[1].len * 0.5, 0, 4 * ex + 1)];
    const LX = [[300, 1180], [780, 980], [300, 820], [780, 640], [300, 470]];
    LT.forEach((a, i) => callout("L" + i, t, a, end("levels") + 0.4, anc[i], LX[i][0], LX[i][1]));
    let n = 0; LT.forEach((a) => { if (t >= a) n++; }); H.$("lN").textContent = n; hudShow("lvl", win(t, W("levels", "local") - 0.2, end("levels") + 0.4, 0.3, 0.3)); }
  if (rk > 0) { H.$("hN").textContent = Math.round(rh) + " m"; hudShow("h", win(t, W("build", "top") - 0.1, W("build", "concrete") - 0.3, 0.3, 0.3)); }
  callout("bld", t, W("build", "building") - 0.2, W("build", "concrete") - 0.2, TEN.localToWorld(V(0, 33, 0)), 760, 420);
  callout("col", t, W("build", "concrete"), end("build") + 0.5, V(PP.x, PH * 0.45, PP.z), 300, 1100);
  callout("box", t, W("build", "box") - 0.2, end("build") + 0.5, S4.flys[1].at(PS + 6, 0, -1.0), 760, 620);
  callout("rebar", t, W("build", "steel") - 0.3, end("build") + 0.5, S4.flys[1].at(PS - 5, 2.1, -0.4), 780, 900);
  if (window.DBG) for (const c of window.DBG) (0, eval)(c);
  lastKey = st.map((s) => s.k).join(","); void lastKey;
});
