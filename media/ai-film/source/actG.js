// ACT G — the chips. A generic AI accelerator module (no brand): big GPU die on a silicon interposer, six HBM memory stacks
// beside it (each 8 DRAM dies + base die, joined by through-silicon vias), on a substrate on a board, under a cold plate.
// Facts used: top AI chips ≈ 80 billion transistors (H100), 16,896 small cores (H100 SXM5) vs a CPU's handful of big cores;
// a tensor core multiplies whole small matrices in one step. Plus a data hall, and the phone's neural engine (g6, actB zoom).
import { THREE, H, RoundedBoxGeometry } from "./kit/hd.js";
import { G, R, irisMat } from "./common.js";
import { studioAt, label3d, face, fmt } from "./ui.js";
const { V, clamp, ease, smooth, out, lerp, win, prog, look, hudEl, hudShow, callouts, callout } = H;
const O = V(800, 0, 0); const GG = G("G"); GG.position.copy(O); const W = (v) => v.clone().add(O);
// ---------------------------------------------------------------- textures
const NSM = 132;   // streaming multiprocessors on the die (as on H100 SXM5)
const gpuTex = H.canvasTex(2048, 2048, (g, w, h) => { const r = R(41);
  g.fillStyle = "#101722"; g.fillRect(0, 0, w, h);
  // HBM PHY strips on left/right edges, L2 cache spine in the middle, SM tiles in 2 halves (8 GPC blocks each side)
  for (const x of [0.02, 0.93]) { g.fillStyle = "#2a3346"; g.fillRect(x * w, 0.04 * h, 0.05 * w, 0.92 * h); for (let y = 0.05; y < 0.95; y += 0.012) { g.fillStyle = `rgba(210,180,110,${0.5 + r() * 0.3})`; g.fillRect((x + 0.006) * w, y * h, 0.038 * w, 0.006 * h); } }
  g.fillStyle = "#b8924a"; g.fillRect(0.08 * w, 0.47 * h, 0.84 * w, 0.06 * h); for (let x = 0.08; x < 0.92; x += 0.006) { g.fillStyle = "rgba(60,40,10,0.35)"; g.fillRect(x * w, 0.47 * h, 2, 0.06 * h); }
  const cols = 11, rows = 6; let n = 0;
  for (const half of [0, 1]) for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) { if (n >= NSM) break; n++;
    const x = 0.085 + i * 0.0763, y = (half ? 0.545 : 0.045) + j * 0.0705, cw = 0.07, ch = 0.064;
    g.fillStyle = "#1d1838"; g.fillRect(x * w, y * h, cw * w, ch * h);
    for (let q = 0; q < 4; q++) { g.fillStyle = `rgb(${90 + r() * 50 | 0},${70 + r() * 40 | 0},${170 + r() * 50 | 0})`; g.fillRect((x + 0.004 + (q % 2) * 0.032) * w, (y + 0.004 + Math.floor(q / 2) * 0.022) * h, 0.03 * w, 0.019 * h); }
    g.fillStyle = "#c9a95c"; g.fillRect((x + 0.004) * w, (y + 0.048) * h, 0.062 * w, 0.012 * h);   // shared memory / L1
    g.fillStyle = "#3fae8a"; g.fillRect((x + 0.004) * w, (y + 0.042) * h, 0.062 * w, 0.005 * h); }
  g.strokeStyle = "#7d8fa0"; g.lineWidth = 8; g.strokeRect(6, 6, w - 12, h - 12); });
const cpuTex = H.canvasTex(1024, 1024, (g, w, h) => { const r = R(5); g.fillStyle = "#121a24"; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 8; i++) { const x = 0.06 + (i % 4) * 0.225, y = i < 4 ? 0.06 : 0.62; g.fillStyle = "#2b2140"; g.fillRect(x * w, y * h, 0.2 * w, 0.32 * h);
    for (let k = 0; k < 40; k++) { g.fillStyle = `rgba(${120 + r() * 80},${80 + r() * 60},${180 + r() * 60},0.8)`; g.fillRect((x + 0.01 + r() * 0.17) * w, (y + 0.01 + r() * 0.29) * h, (0.01 + r() * 0.04) * w, 0.006 * h); }
    g.fillStyle = "#c09a4a"; g.fillRect((x + 0.01) * w, (y + 0.22) * h, 0.18 * w, 0.08 * h); }
  g.fillStyle = "#b8924a"; g.fillRect(0.06 * w, 0.41 * h, 0.88 * w, 0.18 * h); for (let x = 0.06; x < 0.94; x += 0.01) { g.fillStyle = "rgba(60,40,10,0.35)"; g.fillRect(x * w, 0.41 * h, 2, 0.18 * h); } });
const pcbTex = H.canvasTex(2048, 1024, (g, w, h) => { const r = R(17); g.fillStyle = "#0d1a14"; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 1400; i++) { g.strokeStyle = `rgba(${150 + r() * 60},${120 + r() * 50},60,${0.18 + r() * 0.25})`; g.lineWidth = 1 + r() * 2; g.beginPath(); let x = r() * w, y = r() * h; g.moveTo(x, y); for (let k = 0; k < 3; k++) { if (r() < 0.5) x += (r() - 0.5) * 300; else y += (r() - 0.5) * 300; g.lineTo(x, y); } g.stroke(); }
  for (let i = 0; i < 3000; i++) { g.fillStyle = `rgba(200,170,90,${0.3 + r() * 0.4})`; g.beginPath(); g.arc(r() * w, r() * h, 2 + r() * 2, 0, 7); g.fill(); }
  g.fillStyle = "#d9b35c"; for (let x = 40; x < w - 40; x += 14) g.fillRect(x, h - 46, 9, 40); });
// ---------------------------------------------------------------- the module
const MOD = new THREE.Group(); GG.add(MOD);
const pcb = new THREE.Mesh(new RoundedBoxGeometry(3.2, 0.05, 2.0, 3, 0.02), [0, 0, new THREE.MeshPhysicalMaterial({ map: pcbTex, roughness: 0.45, clearcoat: 0.8, clearcoatRoughness: 0.2 }), 0, 0, 0].map((m) => m || new THREE.MeshStandardMaterial({ color: 0x0d1a14, roughness: 0.5 }))); MOD.add(pcb);
const subs = new THREE.Mesh(new RoundedBoxGeometry(1.55, 0.05, 1.25, 2, 0.01), new THREE.MeshPhysicalMaterial({ color: 0x2c3a2a, roughness: 0.55, clearcoat: 0.5 })); subs.position.y = 0.05; MOD.add(subs);
const inter = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.02, 0.86), irisMat(null, { color: 0x8a92a0 })); inter.position.y = 0.085; MOD.add(inter);
const dieMat = new THREE.MeshPhysicalMaterial({ map: gpuTex, metalness: 0.55, roughness: 0.22, iridescence: 0.8, iridescenceIOR: 1.8, iridescenceThicknessRange: [180, 820], clearcoat: 0.7, emissiveMap: gpuTex, emissive: 0x000000 });
const die = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.03, 0.66), [0, 0, dieMat, 0, 0, 0].map((m) => m || siliconSide())); die.position.y = 0.11; MOD.add(die);
function siliconSide() { return new THREE.MeshPhysicalMaterial({ color: 0x5c6470, metalness: 0.8, roughness: 0.3 }); }
const dm = new THREE.Object3D(); const HBM = []; const hbmMat = new THREE.MeshPhysicalMaterial({ color: 0x9aa3ad, metalness: 1, roughness: 0.18, clearcoat: 0.5 }); const dramMat = new THREE.MeshPhysicalMaterial({ color: 0x3a4250, metalness: 0.7, roughness: 0.3, iridescence: 0.5, iridescenceThicknessRange: [200, 600] });
const tsvMat = new THREE.MeshPhysicalMaterial({ color: 0xc98a52, metalness: 1, roughness: 0.25, emissive: 0x3a1a05 });
for (let s = 0; s < 6; s++) { const st = new THREE.Group(); st.position.set(s < 3 ? -0.47 : 0.47, 0.1, (s % 3 - 1) * 0.27); MOD.add(st);
  const layers = []; for (let l = 0; l < 9; l++) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.0085, 0.24), l === 8 ? hbmMat : dramMat); m.position.y = l * 0.0095; st.add(m); layers.push(m); }
  const tsv = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.0022, 0.0022, 1, 6), tsvMat, 24); const r = R(s + 3); for (let i = 0; i < 24; i++) { dm.position.set((r() - 0.5) * 0.12, 0.04, (r() - 0.5) * 0.18); dm.scale.set(1, 0.085, 1); dm.updateMatrix(); tsv.setMatrixAt(i, dm.matrix); } st.add(tsv);
  HBM.push({ st, layers, tsv }); }

const caps = new THREE.InstancedMesh(new THREE.BoxGeometry(0.03, 0.02, 0.016), new THREE.MeshStandardMaterial({ color: 0x8a6a40, roughness: 0.5, metalness: 0.4 }), 420);
{ const r = R(2), d = new THREE.Object3D(); for (let i = 0; i < 420; i++) { let x, z; do { x = (r() - 0.5) * 3.0; z = (r() - 0.5) * 1.8; } while (Math.abs(x) < 0.85 && Math.abs(z) < 0.7); d.position.set(x, 0.035, z); d.rotation.y = r() < 0.5 ? 0 : Math.PI / 2; d.updateMatrix(); caps.setMatrixAt(i, d.matrix); } MOD.add(caps); }
const vrms = new THREE.InstancedMesh(new RoundedBoxGeometry(0.16, 0.08, 0.16, 2, 0.01), new THREE.MeshPhysicalMaterial({ color: 0x2a2d33, roughness: 0.4, metalness: 0.5 }), 16);
{ const d = new THREE.Object3D(); for (let i = 0; i < 16; i++) { d.position.set(-1.35 + (i % 8) * 0.38, 0.065, i < 8 ? -0.82 : 0.82); d.updateMatrix(); vrms.setMatrixAt(i, d.matrix); } MOD.add(vrms); }
// the cold plate (copper with nickel finish, machined fins on top), lifts off in g1
const lid = new THREE.Group(); MOD.add(lid);
{ const plate = new THREE.Mesh(new RoundedBoxGeometry(1.7, 0.1, 1.38, 3, 0.02), H.metal(0xc8ccd2, 0.22)); lid.add(plate);
  for (let i = 0; i < 24; i++) { const f = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.22, 1.3), H.metal(0xd6dadf, 0.3)); f.position.set(-0.8 + i * 0.07, 0.16, 0); lid.add(f); }
  const cu = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.03, 0.75), H.metal(0xc77a4a, 0.25)); cu.position.y = -0.065; lid.add(cu); }
// ---------------------------------------------------------------- CPU vs GPU (g2)
const CMP = new THREE.Group(); GG.add(CMP); CMP.position.set(0, 0, 20);
const cpuDie = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.04, 1.3), [0, 0, new THREE.MeshPhysicalMaterial({ map: cpuTex, metalness: 0.5, roughness: 0.25, iridescence: 0.6, iridescenceThicknessRange: [200, 700], emissive: 0xffffff, emissiveMap: cpuTex, emissiveIntensity: 0.05 }), 0, 0, 0].map((m) => m || siliconSide())); cpuDie.position.set(-0.85, 0, 0); CMP.add(cpuDie);
const cpuGlow = Array.from({ length: 8 }, (_, i) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.4), new THREE.MeshBasicMaterial({ color: 0xffb347, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })); m.rotation.x = -Math.PI / 2;
  m.position.set(-0.85 + (-0.65 + (0.06 + (i % 4) * 0.225 + 0.1) * 1.3), 0.025, -0.65 + ((i < 4 ? 0.06 : 0.62) + 0.16) * 1.3); CMP.add(m); return m; });
const NCORE = 16896, coreG = new THREE.PlaneGeometry(0.0068, 0.0068); coreG.rotateX(-Math.PI / 2);
const gCores = new THREE.InstancedMesh(coreG, new THREE.MeshBasicMaterial({ toneMapped: false, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }), NCORE); gCores.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(NCORE * 3), 3); CMP.add(gCores);
{ const d = new THREE.Object3D(); const cols = 132, per = 128; let n = 0; for (let s = 0; s < 132; s++) { const sx = s % 12, sy = Math.floor(s / 12); for (let c = 0; c < per; c++, n++) { const cx = c % 16, cy = Math.floor(c / 16);
  d.position.set(0.85 - 0.62 + sx * 0.104 + cx * 0.0058, 0.026, -0.62 + sy * 0.111 + cy * 0.0105); d.updateMatrix(); gCores.setMatrixAt(n, d.matrix); } } }
const gpuDie2 = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.04, 1.3), siliconSide()); gpuDie2.position.set(0.85, 0, 0); CMP.add(gpuDie2);
const cpuL = label3d("CPU", 0.2, { font: "D", weight: 800, color: "#ffb347" }), gpuL = label3d("AI CHIP", 0.2, { font: "D", weight: 800, color: "#6fe3ff" });
const cpuN = label3d("8 big cores", 0.12, { color: "#dfe8f2" }), gpuN = label3d("16,896 small cores", 0.12, { color: "#dfe8f2" }); CMP.add(cpuL, gpuL, cpuN, gpuN);
// ---------------------------------------------------------------- tensor core (g3): 4×4 · 4×4 in one step
const TC = new THREE.Group(); GG.add(TC); TC.position.set(0, 0, 40);
const cube = (c, s = 0.2) => new THREE.Mesh(new RoundedBoxGeometry(s, s, s, 2, 0.03), new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.25, metalness: 0.1, clearcoat: 1, emissive: c, emissiveIntensity: 0.25, transparent: true }));
const A = [], B = [], Cc = [], Dd = [];
for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const a = cube(0x3b82ff); a.position.set(-0.7, (1.5 - i) * 0.26, (j - 1.5) * 0.26); TC.add(a); A.push(a);
  const b = cube(0xff9f40); b.position.set((j - 1.5) * 0.26, 0.75 + 0.0, (i - 1.5) * 0.26); TC.add(b); B.push(b);
  const d = cube(0x30e090, 0.22); d.position.set((j - 1.5) * 0.26, (1.5 - i) * 0.26, 0.75); TC.add(d); Dd.push(d); }
const mac = new THREE.InstancedMesh(new THREE.SphereGeometry(0.035, 12, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xfff2c0).multiplyScalar(1.6), toneMapped: false, transparent: true }), 64); TC.add(mac);
const tcL = label3d("64 multiply-adds · 1 step", 0.13, { color: "#fff2c0", bg: "rgba(10,14,22,0.6)" }); TC.add(tcL);
// ---------------------------------------------------------------- the data hall (g5)
const HALL = new THREE.Group(); GG.add(HALL); HALL.position.set(0, 0, 80);
const rackTex = H.canvasTex(256, 768, (g, w, h) => { g.fillStyle = "#0c0e12"; g.fillRect(0, 0, w, h); const r = R(7);
  for (let y = 10; y < h - 10; y += 46) { g.fillStyle = "#1b1f26"; g.fillRect(8, y, w - 16, 40); g.fillStyle = "#2a2f38"; for (let x = 14; x < w - 40; x += 8) g.fillRect(x, y + 6, 4, 28); g.fillStyle = "#3a404a"; g.fillRect(w - 34, y + 8, 20, 24); } });
const rackMat = new THREE.MeshStandardMaterial({ map: rackTex, roughness: 0.5, metalness: 0.5, emissive: 0xffffff, emissiveMap: rackTex, emissiveIntensity: 0.25 });
const NR = 2 * 2 * 22; const racks = new THREE.InstancedMesh(new THREE.BoxGeometry(0.6, 2.0, 1.0), [new THREE.MeshStandardMaterial({ color: 0x15181d, metalness: 0.6, roughness: 0.4 }), new THREE.MeshStandardMaterial({ color: 0x15181d, metalness: 0.6, roughness: 0.4 }), new THREE.MeshStandardMaterial({ color: 0x15181d }), new THREE.MeshStandardMaterial({ color: 0x15181d }), rackMat, rackMat], NR); HALL.add(racks);
const NLED = NR * 40; const ledP = new Float32Array(NLED * 3), ledC = new Float32Array(NLED * 3); const rackPos = [];
{ const d = new THREE.Object3D(); let n = 0; for (let row = 0; row < 4; row++) for (let i = 0; i < 22; i++) { const x = [-2.2, -0.9, 0.9, 2.2][row], z = -i * 0.62, face_ = row % 2 ? -1 : 1; d.position.set(x, 1.0, z); d.rotation.y = row === 1 || row === 3 ? Math.PI / 2 * (row === 1 ? 1 : 1) : 0; d.rotation.y = (row === 0 || row === 2) ? Math.PI / 2 : -Math.PI / 2; d.updateMatrix(); racks.setMatrixAt(n++, d.matrix); rackPos.push([x, z, row]); } }
{ const r = R(13); let n = 0; for (const [x, z, row] of rackPos) for (let k = 0; k < 40; k++, n++) { const side = x < 0 ? 1 : -1; ledP.set([x + side * 0.505, 0.15 + Math.floor(k / 2) * 0.09, z - 0.22 + (k % 2) * 0.12 + r() * 0.05], n * 3); const c = r() < 0.7 ? [0.2, 1.0, 0.5] : r() < 0.5 ? [0.3, 0.6, 1.0] : [1.0, 0.7, 0.2]; ledC.set(c, n * 3); } }
const leds = new THREE.Points(new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(ledP, 3)).setAttribute("color", new THREE.BufferAttribute(ledC.slice(), 3)), new THREE.PointsMaterial({ size: 0.045, vertexColors: true, toneMapped: false, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); HALL.add(leds);
const tileTex = H.canvasTex(512, 512, (g, w, h) => { g.fillStyle = "#9aa0a8"; g.fillRect(0, 0, w, h); g.fillStyle = "#6a7078"; for (let y = 16; y < h; y += 22) for (let x = 16; x < w; x += 22) { g.beginPath(); g.arc(x, y, 6, 0, 7); g.fill(); } g.strokeStyle = "#50555c"; g.lineWidth = 6; g.strokeRect(0, 0, w, h); });
tileTex.wrapS = tileTex.wrapT = THREE.RepeatWrapping; tileTex.repeat.set(10, 30);
const hfloor = new THREE.Mesh(new THREE.PlaneGeometry(6, 18), new THREE.MeshStandardMaterial({ map: tileTex, roughness: 0.6, metalness: 0.3 })); hfloor.rotation.x = -Math.PI / 2; hfloor.position.set(0, 0, -7); HALL.add(hfloor);
for (const x of [-1.55, 1.55]) { const tray = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.08, 18), new THREE.MeshStandardMaterial({ color: 0xe8b818, roughness: 0.5 })); tray.position.set(x, 2.55, -7); HALL.add(tray); }
for (const x of [-1.55, 0, 1.55]) { const lt = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.03, 18), H.glow(0xeaf2ff, 2.2)); lt.position.set(x, 3.0, -7); HALL.add(lt); }
const ceil = new THREE.Mesh(new THREE.PlaneGeometry(6, 18), new THREE.MeshStandardMaterial({ color: 0x1a1d22, roughness: 0.9 })); ceil.rotation.x = Math.PI / 2; ceil.position.set(0, 3.05, -7); HALL.add(ceil);
// ---------------------------------------------------------------- HUD + callouts
callouts({ gne: ["Neural engine", "#6fffb0", "the phone's AI part"], gdie: ["GPU die", "#6fe3ff", "thousands of cores"], ghbm: ["HBM memory", "#ffb347", "8 chips stacked"], gint: ["Silicon interposer", "#c49bff", "wires between them"] });
hudEl("tr", `<div style="text-align:center"><div id="trN" style="font:800 96px/1 D;color:#fff;text-shadow:0 6px 30px rgba(0,0,0,.6)">0</div><div style="font:700 30px/1.4 M;color:#6fe3ff;letter-spacing:.2em;margin-top:8px">TRANSISTORS</div></div>`, { left: "0px", right: "0px", top: "1440px" });
hudEl("ne", `<div style="text-align:center"><div style="font:800 80px/1 D;color:#fff;text-shadow:0 6px 30px rgba(0,0,0,.6)">TRILLIONS</div><div style="font:700 30px/1.4 M;color:#6fffb0;letter-spacing:.2em;margin-top:8px">OF OPERATIONS / SECOND</div></div>`, { left: "0px", right: "0px", top: "1440px" });
function base(o) { GG.visible = true; studioAt(O, o); for (const c of GG.children) c.visible = false; }
const T0 = new THREE.Vector3();
/** g1: hero reveal of the module; the cold plate lifts off, the die glows awake */
function module(t, ta, tb) {
  base({ key: 2.6, bloom: 0.5, shadow: 3 }); MOD.visible = true; const k = prog(t, ta, tb);
  const up = ease(prog(t, ta + 0.6, ta + 2.2)); lid.position.set(up * 0.4, 0.24 + up * 1.6, -up * 0.6); lid.rotation.set(-up * 0.5, up * 0.4, 0); lid.visible = up < 0.99;
  HBM.forEach((h) => h.layers.forEach((l, i) => (l.position.y = i * 0.0095)));
  dieMat.emissive.setRGB(0.3, 0.45, 0.8).multiplyScalar(smooth(prog(t, ta + 1.6, ta + 2.6)) * (0.6 + 0.2 * Math.sin(t * 6)));
  const a = lerp(0.9, 0.2, ease(k)), r = lerp(4.4, 3.1, ease(k)); look(W(V(Math.sin(a) * r, lerp(2.6, 2.0, k), Math.cos(a) * r)), W(V(0, 0.1, 0)), 36);
}
/** g2: CPU — 8 cores light one after another; AI chip — 16,896 cores all flash at once */
function cpuGpu(t, ta, tb) {
  base({ key: 1.4, bloom: 0.7 }); CMP.visible = true; const k = prog(t, ta, tb);
  cpuGlow.forEach((m, i) => { const ph = ((t - ta) * 3 - i) % 8; m.opacity = 0; m.material.opacity = ph >= 0 && ph < 1 ? 0.55 * (1 - ph) : 0; });
  const g = prog(t, ta + 0.4 * (tb - ta), ta + 0.4 * (tb - ta) + 0.3);
  const c = new THREE.Color(); for (let i = 0; i < NCORE; i++) { const h = Math.sin(i * 12.9898 + Math.floor(t * 12) * 7.1) * 43758.5; const f = h - Math.floor(h); c.setRGB(0.25, 0.7, 1.0).multiplyScalar(0.12 + g * (0.35 + f * 0.9)); gCores.setColorAt(i, c); }
  gCores.instanceColor.needsUpdate = true;
  cpuL.position.set(-0.85, 0.05, -0.95); gpuL.position.set(0.85, 0.05, -0.95); cpuN.position.set(-0.85, 0.05, 0.92); gpuN.position.set(0.85, 0.05, 0.92);
  [cpuL, gpuL, cpuN, gpuN].forEach((l) => { l.rotation.set(-Math.PI / 2 + 0.6, 0, 0); });
  look(W(V(0, lerp(8.6, 7.8, k), 20 + lerp(3.6, 3.2, k))), W(V(0, 0, 20.1)), 38);
}
/** g3: the tensor core: A (blue) × B (orange) → 64 products in a single flash → result (green) */
function tensor(t, ta, tb) {
  base({ key: 2.2, bloom: 0.45 }); TC.visible = true; const k = prog(t, ta, tb);
  const fl = prog(t, ta + 1.4, ta + 1.9), res = smooth(prog(t, ta + 1.9, ta + 2.6));
  const d = new THREE.Object3D(); let n = 0; for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) for (let q = 0; q < 4; q++, n++) { d.position.set((j - 1.5) * 0.26, (1.5 - i) * 0.26, (q - 1.5) * 0.26); d.scale.setScalar(fl > 0 && fl < 1 ? 0.6 + Math.sin(fl * Math.PI) * 0.6 : 0.001); d.updateMatrix(); mac.setMatrixAt(n, d.matrix); }
  mac.instanceMatrix.needsUpdate = true;
  A.forEach((a) => { a.material.emissiveIntensity = 0.25 + Math.sin(Math.PI * fl) * 0.5; a.position.x = lerp(-1.4, -0.7, ease(prog(t, ta, ta + 1.2))); a.material.opacity = 1; });
  B.forEach((b) => { b.material.emissiveIntensity = 0.25 + Math.sin(Math.PI * fl) * 0.5; b.position.y = lerp(1.5, 0.75, ease(prog(t, ta + 0.2, ta + 1.3))); });
  Dd.forEach((dd, i) => { dd.visible = res > 0; dd.position.z = lerp(0.0, 0.95, res); dd.scale.setScalar(Math.max(0.001, res)); dd.material.emissiveIntensity = 0.4 + (1 - res) * 2; });
  tcL.visible = t > ta + 1.9; tcL.position.set(0, -0.85, 0.6); tcL.material.opacity = smooth(prog(t, ta + 1.9, ta + 2.3)); face(tcL);
  const a = lerp(0.62, 0.38, k); look(W(V(Math.sin(a) * 6.4, 2.4, 40 + Math.cos(a) * 6.4)), W(V(-0.15, 0.2, 40.3)), 38);
}
/** g4: 80 billion transistors; the HBM stacks lift apart to show 8 dies + base and their copper vias */
function memory(t, ta, tb) {
  base({ key: 2.6, bloom: 0.5 }); MOD.visible = true; lid.visible = false; const k = prog(t, ta, tb);
  dieMat.emissive.setRGB(0.3, 0.45, 0.8).multiplyScalar(0.6);
  const ex = ease(prog(t, ta + 1.2, ta + 2.6));
  HBM.forEach((h) => { h.layers.forEach((l, i) => (l.position.y = i * lerp(0.0095, 0.03, ex))); h.tsv.visible = false; });
  const a = lerp(-0.6, -0.95, k), r = lerp(2.6, 1.9, ease(k)); look(W(V(Math.sin(a) * r, lerp(1.4, 0.8, k), Math.cos(a) * r)), W(V(-0.3, 0.15, 0)), 36);
  hudShow("tr", win(t, ta + 0.2, tb, 0.3, 0.3)); H.$("trN").textContent = fmt(Math.pow(prog(t, ta + 0.2, ta + 2.4), 0.4) * 80e9);
  callout("gdie", t, ta + 0.6, tb, W(V(0.05, 0.13, 0.05)), 760, 520); callout("ghbm", t, ta + 1.6, tb, W(V(-0.47, 0.2 + ex * 0.2, 0.27)), 300, 780);
}
/** g5: the data hall: fly down the cold aisle, then rise over the rows */
function hall(t, ta, tb) {
  base({ key: 1.4, bloom: 0.8, top: 0x0a0d12, bot: 0x050608 }); HALL.visible = true; H.key.position.copy(W(V(0, 2.9, 75))); H.key.target.position.copy(W(V(0, 0, 70))); H.rimA.position.copy(W(V(-3, 2.5, 70))); H.rimB.position.copy(W(V(3, 2.5, 70))); const k = prog(t, ta, tb);
  const lc = leds.geometry.attributes.color; for (let i = 0; i < NLED; i++) { const h = Math.sin(i * 91.7 + Math.floor(t * 8 + i % 7) * 3.3) * 43758.5; const f = h - Math.floor(h); const b = f < 0.25 ? 0.15 : 1.0; lc.setXYZ(i, ledC[i * 3] * b * 2, ledC[i * 3 + 1] * b * 2, ledC[i * 3 + 2] * b * 2); } lc.needsUpdate = true;
  H.scene.fog = new THREE.FogExp2(0x07090c, 0.06); H.hemi.intensity = 1.4;
  const z = lerp(2.5, -6.0, ease(k)), y = lerp(1.4, 2.6, smooth(prog(k, 0.55, 1)));
  look(W(V(0, y, 80 + z)), W(V(0, lerp(1.2, 1.0, k), 80 + z - 4)), 44);
}
function neural(t, ta, tb) { hudShow("ne", win(t, ta + 0.8, tb, 0.3, 0.3)); }
export const ACT_G = { groups: [GG], module, cpuGpu, tensor, memory, hall, neural };
