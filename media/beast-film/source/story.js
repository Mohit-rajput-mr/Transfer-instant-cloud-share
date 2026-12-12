// "How a normal car becomes the President's car" — escalation science film on the kit (owner reference 2026-12-12).
// Every threat gets a fix, every fix brings the next problem. Facts (as publicly reported; the Secret Service confirms few
// details): windows ~5 in of layered glass + polycarbonate (glass flattens, plastic catches); doors ~8 in of armour
// (steel, aluminium, titanium, ceramic), each about as heavy as a Boeing 757 cabin door; steel rims inside the tyres keep it
// driving when flat; armour plate under the floor against road bombs; sealed cabin with its own oxygen supply; only the
// driver's window opens, about 3 in; ~9 t total (a normal sedan is under 2 t) → built on a medium-duty truck chassis
// (GMC TopKick), so it sits high; identical limousines travel together as decoys; night-vision cameras, tear-gas launchers,
// and bags of the president's blood type on board. Nickname: "The Beast".
// Orbi facts (playbook): locked on the sender's phone before it leaves, the code never leaves, 12 wrong tries lock it, 30-min burn.
import { THREE, K } from "./kit/engine.js";
const { V, clamp, ease, out, back, lerp, lerpV, rnd, canvasTex, sh, flat, lowGround, pick, tree, cloud, makePhone, person, posePerson, people,
  screen, addWorld, world, look, lookV, orbit, project, at, fr, prog, tag, tags, big, counter, flash, timer, frame, ready, scene } = K;
const TAU = Math.PI * 2, D = Math.PI / 180;
const glow = (col, op = 1) => new THREE.MeshBasicMaterial({ color: col, transparent: op < 1, opacity: op, toneMapped: false, depthWrite: op >= 1 });
const win = (t, a, b, f = 0.3) => clamp((t - a) / f) * clamp((b - t) / f);

// ---------- studio reflection for paint, glass and metal ----------
const ENV = (() => {
  const pm = new THREE.PMREMGenerator(K.r), s = new THREE.Scene();
  s.add(new THREE.Mesh(new THREE.BoxGeometry(30, 30, 30), new THREE.MeshBasicMaterial({ color: 0x5d6570, side: THREE.BackSide })));
  const panel = (x, y, z, w, h, c) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c, c, c), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
  panel(0, 12, 0, 18, 8, 5); panel(-12, 3, 4, 6, 10, 2.4); panel(12, 2, -3, 5, 10, 1.8); panel(0, 1, 13, 24, 2.5, 1.6); panel(0, -6, 0, 30, 30, 0.25);
  return pm.fromScene(s, 0.03).texture;
})();
const M = {
  paint: new THREE.MeshPhysicalMaterial({ color: 0x1d58c9, metalness: 0.55, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.06, envMap: ENV, envMapIntensity: 1.1, side: THREE.DoubleSide }),
  paint2: new THREE.MeshPhysicalMaterial({ color: 0x0c0d10, metalness: 0.55, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.06, envMap: ENV, envMapIntensity: 1.2 }),
  blue: new THREE.MeshPhysicalMaterial({ color: 0x1d58c9, metalness: 0.55, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.06, envMap: ENV }),
  cabin: new THREE.MeshPhysicalMaterial({ color: 0x0f1822, metalness: 0.2, roughness: 0.08, envMap: ENV, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false }),
  pane: new THREE.MeshPhysicalMaterial({ color: 0x9fc4d8, metalness: 0.1, roughness: 0.04, envMap: ENV, envMapIntensity: 1.4, transparent: true, opacity: 0.32, side: THREE.DoubleSide, depthWrite: false }),
  trim: new THREE.MeshStandardMaterial({ color: 0x14161a, roughness: 0.5, metalness: 0.3, envMap: ENV }),
  chrome: new THREE.MeshStandardMaterial({ color: 0xdfe4ea, metalness: 1, roughness: 0.15, envMap: ENV }),
  rubber: new THREE.MeshStandardMaterial({ color: 0x1a1b1f, roughness: 0.9 }),
  cut: new THREE.MeshStandardMaterial({ color: 0x3a3d44, roughness: 0.95, side: THREE.DoubleSide }),
  steel: new THREE.MeshStandardMaterial({ color: 0xa9b0b9, metalness: 0.9, roughness: 0.3, envMap: ENV, side: THREE.DoubleSide }),
  dsteel: new THREE.MeshStandardMaterial({ color: 0x5b6169, metalness: 0.85, roughness: 0.4, envMap: ENV, side: THREE.DoubleSide }),
  ti: new THREE.MeshStandardMaterial({ color: 0x8fa3c0, metalness: 0.9, roughness: 0.28, envMap: ENV }),
  ceramic: new THREE.MeshStandardMaterial({ color: 0xf1ede4, roughness: 0.55 }),
  glassL: new THREE.MeshPhysicalMaterial({ color: 0x8fe3e8, roughness: 0.05, metalness: 0.0, envMap: ENV, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false }),
  polyL: new THREE.MeshPhysicalMaterial({ color: 0xffd27a, roughness: 0.2, envMap: ENV, transparent: true, opacity: 0.6, side: THREE.DoubleSide, depthWrite: false }),
  head: new THREE.MeshStandardMaterial({ color: 0xfff4d0, emissive: 0xfff1c0, emissiveIntensity: 0.6 }),
  tail: new THREE.MeshStandardMaterial({ color: 0xb3121c, emissive: 0xff2030, emissiveIntensity: 0.5 }),
  brass: new THREE.MeshStandardMaterial({ color: 0xd8a94a, metalness: 0.9, roughness: 0.28, envMap: ENV }),
  frame: new THREE.MeshStandardMaterial({ color: 0x2b2e33, metalness: 0.7, roughness: 0.45, envMap: ENV }),
  red: new THREE.MeshStandardMaterial({ color: 0xff5a3a, emissive: 0xff2a10, emissiveIntensity: 0.4 }),
};

// ---------- a car built from extruded side profiles ----------
function bodyShape() {
  const s = new THREE.Shape(); s.moveTo(-2.5, 0.48);
  s.lineTo(-2.05, 0.42); s.absarc(-1.5, 0.42, 0.52, Math.PI, 0, true); s.lineTo(1.0, 0.42); s.absarc(1.55, 0.42, 0.52, Math.PI, 0, true);
  s.lineTo(2.42, 0.42); s.quadraticCurveTo(2.58, 0.46, 2.58, 0.68); s.lineTo(2.54, 0.86); s.quadraticCurveTo(2.42, 0.98, 2.05, 1.0);
  s.lineTo(0.9, 1.05); s.lineTo(-1.8, 1.08); s.lineTo(-2.42, 1.04); s.quadraticCurveTo(-2.58, 0.96, -2.58, 0.74); s.lineTo(-2.5, 0.48);
  return s;
}
function cabinShape() { const s = new THREE.Shape(); s.moveTo(-1.95, 1.02); s.lineTo(0.98, 1.02); s.lineTo(0.18, 1.5); s.lineTo(-1.08, 1.53); s.quadraticCurveTo(-1.55, 1.5, -1.98, 1.08); s.lineTo(-1.95, 1.02); return s; }
const BODY_GEO = (() => { const g = new THREE.ExtrudeGeometry(bodyShape(), { depth: 1.84, bevelEnabled: true, bevelThickness: 0.07, bevelSize: 0.05, bevelSegments: 3, curveSegments: 18 }); g.translate(0, 0, -0.92); return g; })();
const CAB_GEO = (() => { const g = new THREE.ExtrudeGeometry(cabinShape(), { depth: 1.5, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.03, bevelSegments: 2, curveSegments: 8 }); g.translate(0, 0, -0.75); return g; })();
const PANE_F = (() => { const s = new THREE.Shape(); s.moveTo(-0.42, 1.06); s.lineTo(0.86, 1.06); s.lineTo(0.2, 1.46); s.lineTo(-0.42, 1.49); s.lineTo(-0.42, 1.06); return new THREE.ShapeGeometry(s); })();
const PANE_R = (() => { const s = new THREE.Shape(); s.moveTo(-1.85, 1.08); s.lineTo(-0.52, 1.06); s.lineTo(-0.52, 1.5); s.lineTo(-1.08, 1.51); s.quadraticCurveTo(-1.5, 1.48, -1.85, 1.1); return new THREE.ShapeGeometry(s); })();
const P2 = (r, y) => new THREE.Vector2(r, y);
const TYRE_PROF = (R, w) => [P2(R * 0.66, -w / 2), P2(R * 0.9, -w / 2 - 0.01), P2(R * 0.98, -w / 2 + 0.04), P2(R, 0), P2(R * 0.98, w / 2 - 0.04), P2(R * 0.9, w / 2 + 0.01), P2(R * 0.66, w / 2)];
function makeWheel(parent, R = 0.42, w = 0.3, truck = false) {
  const G = new THREE.Group(); parent.add(G); const S = new THREE.Group(); G.add(S);
  const ty = sh(new THREE.Mesh(new THREE.LatheGeometry(TYRE_PROF(R, w), 32), M.rubber)); ty.rotation.x = Math.PI / 2; S.add(ty);
  const rim = sh(new THREE.Mesh(new THREE.CylinderGeometry(R * 0.66, R * 0.66, w * 0.86, 28), truck ? M.dsteel : M.chrome)); rim.rotation.x = Math.PI / 2; S.add(rim);
  const face = new THREE.Mesh(new THREE.CircleGeometry(R * 0.6, 28), M.trim); face.position.z = w * 0.44; S.add(face);
  const n = truck ? 8 : 5;
  for (let i = 0; i < n; i++) { const sp = sh(new THREE.Mesh(new THREE.BoxGeometry(truck ? R * 0.1 : R * 0.16, R * 0.52, 0.05), truck ? M.steel : M.chrome)); const a = (i / n) * TAU; sp.position.set(Math.sin(a) * R * 0.3, Math.cos(a) * R * 0.3, w * 0.46); sp.rotation.z = -a; S.add(sp); }
  const hub = sh(new THREE.Mesh(new THREE.CylinderGeometry(R * 0.14, R * 0.14, 0.06, 12), M.chrome)); hub.rotation.x = Math.PI / 2; hub.position.z = w * 0.48; S.add(hub);
  if (truck) for (let i = 0; i < 28; i++) { const lug = sh(new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.06, w * 0.9), M.rubber)); const a = (i / 28) * TAU; lug.position.set(Math.sin(a) * R, Math.cos(a) * R, 0); lug.rotation.z = -a; S.add(lug); }
  return { G, S, R };
}
function makeCar(parent, o = {}) {
  const C = { G: new THREE.Group(), B: new THREE.Group() }; parent.add(C.G); C.G.add(C.B);
  const paint = o.paint || M.paint;
  C.body = sh(new THREE.Mesh(BODY_GEO, paint)); C.B.add(C.body);
  C.cab = new THREE.Mesh(CAB_GEO, M.cabin); C.B.add(C.cab);
  const roof = sh(new THREE.Mesh(new THREE.BoxGeometry(1.34, 0.06, 1.56), paint)); roof.position.set(-0.45, 1.545, 0); C.B.add(roof);
  for (const z of [-0.77, 0.77]) {
    const bp = sh(new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.5, 0.04), M.trim)); bp.position.set(-0.47, 1.28, z); C.B.add(bp);
    const ap = sh(new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.6, 0.05), paint)); ap.position.set(0.58, 1.27, z); ap.rotation.z = 1.03; C.B.add(ap);
    const cp = sh(new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.62, 0.05), paint)); cp.position.set(-1.6, 1.3, z); cp.rotation.z = -0.95; C.B.add(cp);
    const strip = new THREE.Mesh(new THREE.BoxGeometry(2.9, 0.03, 0.03), M.chrome); strip.position.set(-0.45, 1.06, z * 1.01); C.B.add(strip);
  }
  // side panes (index 0 = driver front, at -z), door seams, handles
  C.panes = [];
  for (const [geo, z, nm] of [[PANE_F, -0.775, "df"], [PANE_R, -0.775, "dr"], [PANE_F, 0.775, "pf"], [PANE_R, 0.775, "pr"]]) { const m = new THREE.Mesh(geo, M.pane); m.position.z = z; m.renderOrder = 3; const g = new THREE.Group(); g.add(m); C.B.add(g); C.panes.push(g); g.name = nm; }
  for (const z of [-0.975, 0.975]) {
    for (const x of [-0.5, 0.93]) { const seam = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.56, 0.01), M.trim); seam.position.set(x, 0.76, z); seam.rotation.z = x > 0 ? -0.08 : 0; C.B.add(seam); }
    for (const x of [0.62, -0.85]) { const h = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.04, 0.03), M.chrome); h.position.set(x, 0.9, z); C.B.add(h); }
    const mir = sh(new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.12, 0.2), paint)); mir.position.set(0.78, 1.12, z * 1.02); C.B.add(mir);
  }
  for (const z of [-0.62, 0.62]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.1, 0.42), M.head); hl.position.set(2.58, 0.8, z); C.B.add(hl);
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.1, 0.44), M.tail); tl.position.set(-2.6, 0.86, z); C.B.add(tl);
  }
  const grille = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.2, 0.7), M.trim); grille.position.set(2.6, 0.62, 0); C.B.add(grille);
  const plate = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.13, 0.38), new THREE.MeshStandardMaterial({ color: 0xf2f2ea })); plate.position.set(2.62, 0.5, 0); C.B.add(plate);
  // wheels: car wheels (normal) and truck wheels (after "truck")
  C.wheels = [[-1.5, -0.82], [1.55, -0.82], [-1.5, 0.82], [1.55, 0.82]].map(([x, z]) => { const w = makeWheel(C.G); w.G.position.set(x, 0.42, z); if (z < 0) w.G.rotation.y = Math.PI; return w; });
  if (o.truck) {
    C.chassis = new THREE.Group(); C.G.add(C.chassis);
    for (const z of [-0.5, 0.5]) { const rail = sh(new THREE.Mesh(new THREE.BoxGeometry(4.9, 0.22, 0.12), M.frame)); rail.position.set(0, 0.78, z); C.chassis.add(rail); }
    for (const x of [-2.2, -1.0, 0.3, 1.4, 2.3]) { const cm = sh(new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.16, 1.0), M.frame)); cm.position.set(x, 0.78, 0); C.chassis.add(cm); }
    C.engine = new THREE.Group(); C.chassis.add(C.engine); C.engine.position.set(1.55, 1.08, 0);
    const blk = sh(new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.5, 0.62), M.dsteel)); C.engine.add(blk);
    for (let i = 0; i < 6; i++) { const cyl = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.16, 10), M.steel)); cyl.position.set(-0.35 + i * 0.14, 0.32, 0); C.engine.add(cyl); }
    const turbo = sh(new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.05, 8, 16), M.brass)); turbo.position.set(0.1, 0.1, 0.38); C.engine.add(turbo);
    for (const x of [-1.5, 1.55]) { const ax = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 1.9, 10), M.frame)); ax.rotation.x = Math.PI / 2; ax.position.set(x, 0.55, 0); C.chassis.add(ax);
      const spring = sh(new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.07, 0.14), M.steel)); for (const z of [-0.5, 0.5]) { const s2 = spring.clone(); s2.position.set(x, 0.66, z); C.chassis.add(s2); } }
    C.twheels = [[-1.5, -0.86], [1.55, -0.86], [-1.5, 0.86], [1.55, 0.86]].map(([x, z]) => { const w = makeWheel(C.chassis, 0.55, 0.42, true); w.G.position.set(x, 0.55, z); if (z < 0) w.G.rotation.y = Math.PI; return w; });
    // armour bits shown in X-ray: oxygen tanks, the blood fridge, under-floor plate, tear-gas tubes
    C.plate = sh(new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.12, 1.86), M.dsteel)); C.plate.position.set(0, 0.36, 0); C.B.add(C.plate);
    C.tanks = new THREE.Group(); C.B.add(C.tanks); C.tanks.position.set(-2.05, 0.78, 0);
    const o2tex = canvasTex(256, 128, (g) => { g.fillStyle = "#2fd16b"; g.fillRect(0, 0, 256, 128); g.fillStyle = "#fff"; g.font = "800 64px D"; g.textAlign = "center"; g.fillText("O₂", 128, 86); });
    for (const z of [-0.36, 0.0, 0.36]) { const tk = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.75, 16), new THREE.MeshStandardMaterial({ map: o2tex, roughness: 0.35, metalness: 0.2 }))); tk.rotation.z = Math.PI / 2; tk.rotation.x = Math.PI / 2; tk.position.set(0, 0, z); tk.rotation.set(0, 0, Math.PI / 2); C.tanks.add(tk); const cap = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 8), M.steel); cap.position.set(0.38, 0, z); C.tanks.add(cap); }
    C.fridge = new THREE.Group(); C.B.add(C.fridge); C.fridge.position.set(-1.45, 0.78, 0.4);
    const fb = sh(new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.42, 0.5), new THREE.MeshStandardMaterial({ color: 0xeef3f6, roughness: 0.3, transparent: true, opacity: 0.55 }))); C.fridge.add(fb);
    for (let i = 0; i < 6; i++) { const bag = sh(new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.24, 0.04), new THREE.MeshStandardMaterial({ color: 0xc0101c, roughness: 0.3, emissive: 0x500000 }))); bag.position.set(-0.15 + (i % 3) * 0.15, 0, i < 3 ? -0.1 : 0.1); C.fridge.add(bag); }
    C.launchers = [];
    for (const z of [-0.75, 0.75]) for (const dy of [0, 0.1]) { const tb = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.16, 8), M.dsteel)); tb.rotation.z = -1.2; tb.position.set(2.5, 0.5 + dy, z); C.B.add(tb); C.launchers.push(tb); }
    C.flags = [];
    for (const z of [-0.72, 0.72]) { const g = new THREE.Group(); g.position.set(2.2, 1.0, z); C.B.add(g); const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.5, 6), M.chrome); pole.position.y = 0.25; g.add(pole);
      const ft = canvasTex(128, 80, (gg, w, h) => { if (z < 0) { for (let i = 0; i < 7; i++) { gg.fillStyle = i % 2 ? "#fff" : "#c8202f"; gg.fillRect(0, (i * h) / 7, w, h / 7 + 1); } gg.fillStyle = "#1f3a7a"; gg.fillRect(0, 0, w * 0.45, h * 0.57); } else { gg.fillStyle = "#1f3a7a"; gg.fillRect(0, 0, w, h); gg.strokeStyle = "#e8c45a"; gg.lineWidth = 6; gg.beginPath(); gg.arc(w / 2, h / 2, 22, 0, 6.3); gg.stroke(); } });
      const fl = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.21, 6, 1), new THREE.MeshStandardMaterial({ map: ft, side: THREE.DoubleSide, roughness: 0.8 })); fl.position.set(-0.17, 0.4, 0); g.add(fl); C.flags.push([g, fl]); }
    C.seal = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 20), new THREE.MeshBasicMaterial({ color: 0x3dff8c, transparent: true, opacity: 0, depthWrite: false, toneMapped: false })); C.seal.scale.set(3.1, 1.05, 1.35); C.seal.position.y = 0.85; C.B.add(C.seal);
  }
  if (o.driver) {
    const p = person(0, 0, 0, o.driver, { parent: C.B, phone: false }); p.mode = "watch"; p.o.position.set(-0.05, -0.38, -0.4); p.o.rotation.y = Math.PI / 2; p.o.scale.setScalar(0.96);
    C.p = p;
  }
  return C;
}
const roll = (C, dist, truck = false) => { for (const w of C.wheels) w.S.rotation.z = -dist / w.R; if (C.twheels) for (const w of C.twheels) w.S.rotation.z = -dist / w.R; };

// ---------- bullets, cracks, holes ----------
const crackTex = canvasTex(256, 256, (g) => { g.strokeStyle = "rgba(255,255,255,0.95)"; g.lineWidth = 3; K.reseed(21);
  for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU + rnd() * 0.3; g.beginPath(); g.moveTo(128, 128); let x = 128, y = 128; for (let j = 0; j < 5; j++) { x += Math.cos(a + (rnd() - 0.5) * 0.5) * 24; y += Math.sin(a + (rnd() - 0.5) * 0.5) * 24; g.lineTo(x, y); } g.stroke(); }
  for (const rr of [22, 46, 74]) { g.beginPath(); for (let i = 0; i <= 18; i++) { const a = (i / 18) * TAU, q = rr + (rnd() - 0.5) * 8; g.lineTo(128 + Math.cos(a) * q, 128 + Math.sin(a) * q); } g.stroke(); }
  g.fillStyle = "rgba(20,20,20,0.9)"; g.beginPath(); g.arc(128, 128, 7, 0, TAU); g.fill(); });
const crackMat = new THREE.MeshBasicMaterial({ map: crackTex, transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide });
const holeTex = canvasTex(128, 128, (g) => { const gr = g.createRadialGradient(64, 64, 4, 64, 64, 40); gr.addColorStop(0, "rgba(0,0,0,1)"); gr.addColorStop(0.4, "rgba(20,20,20,0.95)"); gr.addColorStop(0.55, "rgba(200,205,212,0.9)"); gr.addColorStop(1, "rgba(200,205,212,0)"); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); });
const holeMat = new THREE.MeshBasicMaterial({ map: holeTex, transparent: true, depthWrite: false, side: THREE.DoubleSide });
function decal(parent, mat, s) { const m = new THREE.Mesh(new THREE.PlaneGeometry(s, s), mat); m.renderOrder = 5; m.visible = false; parent.add(m); return m; }
function makeTracer(parent) { const g = new THREE.Group(); const c = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.4, 6), glow(0xffe27a, 0.9)); c.rotation.z = Math.PI / 2; c.position.x = -0.7; const hd = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), glow(0xfff6c8)); g.add(c, hd); g.visible = false; parent.add(g); return g; }
function shoot(tr, from, to, k) { tr.visible = k > 0 && k < 1; if (!tr.visible) return; tr.position.copy(lerpV(from, to, k)); const d = to.clone().sub(from); tr.rotation.set(0, Math.atan2(-d.z, d.x), Math.atan2(d.y, Math.hypot(d.x, d.z))); }
// a bullet (ogive) for the cutaway shots
function makeBullet(parent, s = 1) { const pts = [P2(0, -0.5), P2(0.16, -0.5), P2(0.17, -0.1), P2(0.15, 0.15), P2(0.09, 0.38), P2(0, 0.5)]; const m = sh(new THREE.Mesh(new THREE.LatheGeometry(pts, 20), M.brass)); m.scale.setScalar(s); const g = new THREE.Group(); g.add(m); parent.add(g); g.userData.m = m; return g; }
// sparks / blast / gas / confetti particles
const dotTex = canvasTex(64, 64, (g) => { const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(0.45, "rgba(255,255,255,0.8)"); gr.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); });
function particles(parent, n, size, col, op = 1) { const geo = new THREE.BufferGeometry(); const pos = new Float32Array(n * 3); geo.setAttribute("position", new THREE.BufferAttribute(pos, 3)); const m = new THREE.Points(geo, new THREE.PointsMaterial({ color: col, size, map: dotTex, transparent: true, opacity: op, depthWrite: false, toneMapped: false, vertexColors: false })); m.frustumCulled = false; parent.add(m); K.reseed(n); m.userData.seed = [...Array(n)].map(() => [rnd(), rnd(), rnd(), rnd()]); return m; }
const setP = (P, fn) => { const pos = P.geometry.attributes.position; P.userData.seed.forEach((s, i) => { const v = fn(s, i); if (v) pos.setXYZ(i, v.x, v.y, v.z); else pos.setXYZ(i, 0, -999, 0); }); pos.needsUpdate = true; };

// ---------- callouts: a dot on the part, a line, a label ----------
document.body.insertAdjacentHTML("beforeend", `<svg class="ov" id="coL" width="1080" height="1920" style="left:0;top:0;z-index:30"></svg>` +
  [...Array(6)].map((_, i) => `<div class="ov" id="co${i}" style="z-index:31;padding:14px 24px;border-radius:14px;background:rgba(255,255,255,.96);color:#111;font:800 40px/1 D;white-space:nowrap;box-shadow:0 10px 30px rgba(0,0,0,.3);opacity:0;transform:translate(-50%,-50%)"></div>`).join("") +
  `<svg class="ov" id="ret" width="1080" height="1920" style="left:0;top:0;z-index:29;opacity:0"></svg>` +
  `<div class="ov" id="dim" style="z-index:31;font:900 76px/1 D;color:#fff;-webkit-text-stroke:4px #000;paint-order:stroke fill;opacity:0;transform:translate(-50%,-50%)"></div>`);
let COS = [];
const callout = (t, a, b, v3, lx, ly, text, col = "#ff9a2a") => { const k = win(t, a, b); if (k > 0) COS.push({ k, v3: v3.clone(), lx, ly, text, col, a, t }); };
let DIMS = null;
/** a dimension bar between two 3D points with a big label */
const dimBar = (t, a, b, p1, p2, text, col = "#3dff8c") => { const k = win(t, a, b); if (k > 0) DIMS = { k, p1: p1.clone(), p2: p2.clone(), text, col, g: out(clamp((t - a) / 0.5)) }; };
let RET = null;
const reticle = (t, a, b, v3, label = "") => { const k = win(t, a, b, 0.2); if (k > 0) RET = { k, v3: v3.clone(), label }; };
function drawOverlays() {
  scene.updateMatrixWorld(true);
  let svg = "";
  COS.slice(0, 6).forEach((c, i) => { const [x, y] = project(c.v3), el = document.getElementById("co" + i), grow = out(clamp((c.t - c.a) / 0.45));
    el.innerHTML = `<span style="display:inline-block;width:22px;height:22px;border-radius:50%;background:${c.col};margin-right:14px;vertical-align:-2px"></span>${c.text}`;
    Object.assign(el.style, { left: c.lx + "px", top: c.ly + "px", opacity: c.k });
    const ex = lerp(c.lx, x, grow), ey = lerp(c.ly, y, grow);
    svg += `<line x1="${c.lx}" y1="${c.ly}" x2="${ex}" y2="${ey}" stroke="#fff" stroke-width="6" opacity="${c.k}"/><line x1="${c.lx}" y1="${c.ly}" x2="${ex}" y2="${ey}" stroke="${c.col}" stroke-width="3" opacity="${c.k}"/>` +
      (grow > 0.95 ? `<circle cx="${x}" cy="${y}" r="13" fill="${c.col}" stroke="#fff" stroke-width="5" opacity="${c.k}"/>` : ""); });
  for (let i = COS.length; i < 6; i++) document.getElementById("co" + i).style.opacity = 0;
  if (DIMS) { const [x1, y1] = project(DIMS.p1), [x2b, y2b] = project(DIMS.p2), x2 = lerp(x1, x2b, DIMS.g), y2 = lerp(y1, y2b, DIMS.g), nx = -(y2b - y1), ny = x2b - x1, L = Math.hypot(nx, ny) || 1, ux = (nx / L) * 26, uy = (ny / L) * 26;
    svg += `<g opacity="${DIMS.k}" stroke-linecap="round"><line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#000" stroke-width="12"/><line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${DIMS.col}" stroke-width="6"/>` +
      `<line x1="${x1 - ux}" y1="${y1 - uy}" x2="${x1 + ux}" y2="${y1 + uy}" stroke="${DIMS.col}" stroke-width="7"/><line x1="${x2 - ux}" y1="${y2 - uy}" x2="${x2 + ux}" y2="${y2 + uy}" stroke="${DIMS.col}" stroke-width="7"/></g>`;
    Object.assign(document.getElementById("dim").style, { left: (x1 + x2b) / 2 + ux * 3.2 + "px", top: (y1 + y2b) / 2 + uy * 3.2 + "px", opacity: DIMS.k * DIMS.g, color: DIMS.col }); document.getElementById("dim").textContent = DIMS.text; }
  else document.getElementById("dim").style.opacity = 0;
  document.getElementById("coL").innerHTML = svg; COS = []; DIMS = null;
  const R = document.getElementById("ret");
  if (RET) { const [x, y] = project(RET.v3); R.style.opacity = RET.k; R.innerHTML = `<g stroke="#ff3b3b" stroke-width="7" fill="none"><circle cx="${x}" cy="${y}" r="120"/><circle cx="${x}" cy="${y}" r="8" fill="#ff3b3b"/><line x1="${x - 170}" y1="${y}" x2="${x - 60}" y2="${y}"/><line x1="${x + 60}" y1="${y}" x2="${x + 170}" y2="${y}"/><line x1="${x}" y1="${y - 170}" x2="${x}" y2="${y - 60}"/><line x1="${x}" y1="${y + 60}" x2="${x}" y2="${y + 170}"/></g>` + (RET.label ? `<text x="${x}" y="${y - 190}" text-anchor="middle" font-family="D" font-weight="900" font-size="120" fill="#fff" stroke="#000" stroke-width="5" paint-order="stroke">${RET.label}</text>` : ""); RET = null; }
  else R.style.opacity = 0;
}

// ---------- world: the street (props scroll, the car stays near the origin) ----------
const street = addWorld("street", { bg: 0xa8d8ff, fog: [26, 70], hemi: 1.0, sun: 2.4 });
street.add(lowGround(140, 70, 50, (x, y, z) => (Math.abs(z) < 4 ? pick([0x4d525c, 0x484c55, 0x52575f], x * 3, z) : Math.abs(z) < 6.2 ? pick([0xcfc6b6, 0xc6bdac, 0xd6cdbd], x * 2, z) : pick([0x7fbf5f, 0x6fb257, 0x8cc865], x, z)), () => 0));
const curbs = [-4.1, 4.1].map((z) => { const m = sh(new THREE.Mesh(new THREE.BoxGeometry(140, 0.16, 0.3), flat(0xe6e0d4))); m.position.set(0, 0.08, z); street.add(m); return m; });
const SCROLL = []; // [obj, baseX, period]
const addS = (obj, x, period = 112) => { street.add(obj); SCROLL.push([obj, x, period]); return obj; };
for (let i = 0; i < 28; i++) { const m = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.02, 0.16), flat(0xf3ede0)); m.position.set(0, 0.015, 0); addS(m, i * 4); }
const winTex = (wall, frameC, glassC) => canvasTex(256, 512, (g, w, h) => { g.fillStyle = wall; g.fillRect(0, 0, w, h); for (let r = 0; r < 8; r++) for (let c = 0; c < 4; c++) { g.fillStyle = frameC; g.fillRect(18 + c * 60, 20 + r * 62, 44, 46); g.fillStyle = glassC; g.fillRect(22 + c * 60, 24 + r * 62, 36, 38); } });
const WALLS = [["#f1e3c8", "#fbf6ee", "#6f93ad"], ["#e8c8b0", "#fff6ea", "#5c7f99"], ["#f6f0e2", "#d9cdb5", "#7b9cb5"], ["#d9e2e6", "#ffffff", "#5f87a3"], ["#f0d7c4", "#fff", "#6a8aa3"]];
K.reseed(4);
for (let i = 0; i < 16; i++) for (const side of [1]) {
  const wv = WALLS[(i + (side > 0 ? 0 : 2)) % WALLS.length], h = 7 + ((i * 7 + (side > 0 ? 3 : 0)) % 5) * 1.6, w = 6.4;
  const tex = winTex(...wv); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(w / 4, h / 7);
  const b = sh(new THREE.Mesh(new THREE.BoxGeometry(w, h, 6), [flat(wv[0]), flat(wv[0]), flat(wv[0]), flat(wv[0]), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.8 }), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.8 })]));
  b.position.set(0, h / 2, side * 10); const cor = sh(new THREE.Mesh(new THREE.BoxGeometry(w + 0.2, 0.35, 6.3), flat(0xfaf6ee))); cor.position.set(0, h, side * 10);
  const g = new THREE.Group(); g.add(b, cor); addS(g, i * 7);
}
for (let i = 0; i < 16; i++) for (const side of [1]) { const g = new THREE.Group(); tree(g, 0, 0, 2.2 + (i % 3) * 0.4); g.position.z = side * 5.4; addS(g, i * 7 + 3.5);
  const lamp = new THREE.Group(); const pole = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 4.2, 6), flat(0x2a2d33))); pole.position.y = 2.1; const hd = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.14, 0.22), flat(0x2a2d33)); hd.position.set(0, 4.2, -side * 0.2); lamp.add(pole, hd); lamp.position.z = side * 4.6; addS(lamp, i * 7); }
K.reseed(8); for (let i = 0; i < 7; i++) cloud(street, -30 + i * 10, 16 + (i % 2) * 3, 30, 3);
// the drive-through booth
const booth = new THREE.Group(); street.add(booth); booth.position.set(0.6, 0, -3.4);
{ const b = sh(new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.6, 1.6), flat(0xf3c13a))); b.position.y = 1.3; const roofB = sh(new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.25, 2.2), flat(0xd6402e))); roofB.position.y = 2.7; const hole = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.7, 0.05), flat(0x2a2d33)); hole.position.set(0, 1.45, 0.81);
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 0.6), new THREE.MeshBasicMaterial({ map: canvasTex(512, 128, (g, w, h) => { g.fillStyle = "#d6402e"; g.fillRect(0, 0, w, h); g.fillStyle = "#fff"; g.font = "900 78px D"; g.textAlign = "center"; g.fillText("DRIVE-THRU", w / 2, 92); }) })); sign.position.set(0, 3.3, 0.6);
  const tray = sh(new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.05, 0.4), flat(0xd8dde3))); tray.position.set(0, 1.1, 1.0);
  const bag = sh(new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.28, 0.16), flat(0xb98a55))); bag.position.set(0, 1.27, 1.0); booth.userData.bag = bag;
  booth.add(b, roofB, hole, sign, tray, bag); }
// the bystanders for "spot"
const crowd = []; K.reseed(31);
for (let i = 0; i < 9; i++) { const p = person(-6 + i * 1.5 + rnd() * 0.4, 5.2 + rnd() * 0.6, Math.PI, [0xf08a5d, 0xc9b8e8, 0xf2d06b, 0x9fd3c7, 0xe8a0b4][i % 5], { sex: i % 2 ? "f" : "m", parent: street, phone: i % 3 === 0 }); p.mode = i % 3 === 0 ? "film" : "watch"; crowd.push(p); }

// the hero car (it evolves) + its twin + a normal car for scale
const car = makeCar(scene, { driver: 0x4fc3bd, truck: true });
const twin = makeCar(scene, { truck: true, paint: M.paint2 });
const normal = makeCar(scene, { paint: M.blue });
for (const w of twin.wheels) w.G.visible = false;
const tracers = [...Array(8)].map(() => makeTracer(scene));
const paneCrack = decal(car.panes[0], crackMat, 0.42); paneCrack.position.set(0.3, 1.27, -0.79); paneCrack.rotation.y = Math.PI;
const doorHoles = [...Array(5)].map((_, i) => { const h = decal(car.B, holeMat, 0.14); h.position.set(-0.25 + i * 0.22, 0.72 + (i % 2) * 0.06, -0.99); h.rotation.y = Math.PI; return h; });
const sparks = particles(scene, 160, 0.09, 0xffc84a);
const blast = particles(scene, 600, 0.45, 0xffa03a);
const smoke = particles(scene, 300, 0.45, 0x5a5a5a, 0.6);
const gas = particles(scene, 700, 0.55, 0x8cff3a, 0.35);
const confetti = particles(scene, 500, 0.14, 0xffffff);
{ const cols = []; K.reseed(9); for (let i = 0; i < 500; i++) { const c = new THREE.Color([0xff4a5a, 0x3dff8c, 0x4fc3ff, 0xffd24a, 0xffffff][i % 5]); cols.push(c.r, c.g, c.b); } confetti.geometry.setAttribute("color", new THREE.Float32BufferAttribute(cols, 3)); confetti.material.vertexColors = true; confetti.material.color.setHex(0xffffff); }
const bombDisc = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 0.12, 16), new THREE.MeshStandardMaterial({ color: 0x2b2e33, roughness: 0.6 })); street.add(bombDisc);
const bombLed = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), glow(0xff2020)); street.add(bombLed);
const canisters = [...Array(4)].map(() => { const m = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.16, 8), M.dsteel)); scene.add(m); return m; });

// ---------- studios ----------
const studio = (name, bg) => { const w = addWorld(name, { bg, hemi: 0.95, sun: 2.3, sky: 0xffffff });
  const fl = new THREE.Mesh(new THREE.CircleGeometry(60, 64), new THREE.MeshStandardMaterial({ color: new THREE.Color(bg).multiplyScalar(0.9), roughness: 0.95 })); fl.rotation.x = -Math.PI / 2; fl.receiveShadow = true; w.add(fl);
  const fill = new THREE.DirectionalLight(0xdfe9ff, 0.9); fill.position.set(-6, 4, 6); w.add(fill); return w; };
// --- the window slab: glass + polycarbonate layers (bullet flies along -z into it) ---
const SW = studio("win", 0xe6e9ee);
const LAYERS = []; const NL = 9, TH = 0.11;
for (let i = 0; i < NL; i++) { const glassL = i % 2 === 0 && i < 6; const m = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.8, TH * 0.92), glassL ? M.glassL : M.polyL); m.position.set(0, 1.6, 0.5 - i * TH); m.renderOrder = 4; const e = new THREE.LineSegments(new THREE.EdgesGeometry(m.geometry), new THREE.LineBasicMaterial({ color: glassL ? 0x2aa6b8 : 0xc88a1a, transparent: true, opacity: 0.8 })); m.add(e); SW.add(m); LAYERS.push({ m, glassL, y0: 1.6 }); }
const thin = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.8, 0.03), M.glassL); thin.position.set(0, 1.6, 0); SW.add(thin);
const slabCracks = [0, 2, 4].map((i) => { const c = decal(SW, crackMat, 0.9); c.position.set(0, 1.6, 0.5 - i * TH + TH * 0.47); return c; });
const bulletW = makeBullet(SW, 0.5);
const stand = sh(new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.7, 1.4), flat(0x3a3f47))); stand.position.set(0, 0.35, 0.05); SW.add(stand);
const shardsW = particles(SW, 140, 0.05, 0xbff4ff);
// --- the door cutaway: outer skin, inner skin, empty air → armour layers ---
const SD = studio("door", 0xe9e4dc);
const DOOR = new THREE.Group(); SD.add(DOOR); DOOR.position.set(0, 1.4, 0);
const skinO = sh(new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.6, 0.03), M.blue)); skinO.position.z = 0.35; const skinI = sh(new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.6, 0.03), new THREE.MeshStandardMaterial({ color: 0x3b3f46, roughness: 0.8 }))); skinI.position.z = -0.35;
DOOR.add(skinO, skinI);
const ARM = [["steel", M.dsteel, 0.2], ["ti", M.ti, 0.16], ["ceramic", M.ceramic, 0.16], ["steel2", M.steel, 0.16]].map(([n, mat, th], i, arr) => { const z0 = 0.33 - arr.slice(0, i).reduce((s, a) => s + a[2], 0) - th / 2; let m;
  if (n === "ceramic") { m = new THREE.Group(); for (let a = 0; a < 6; a++) for (let b = 0; b < 4; b++) { const tile = sh(new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.37, th * 0.95), mat)); tile.position.set(-1.05 + a * 0.42, -0.6 + b * 0.39, 0); m.add(tile); } }
  else m = sh(new THREE.Mesh(new THREE.BoxGeometry(2.5, 1.55, th * 0.95), mat));
  m.position.z = z0; DOOR.add(m); return { n, m, z0 }; });
const airD = particles(SD, 120, 0.05, 0x8fd3ff, 0.8);
const doorHolesC = [0, 1, 2].map((i) => { const a = decal(DOOR, holeMat, 0.16); a.position.set(-0.6 + i * 0.6, 0.1 * (i - 1), 0.37); const b = decal(DOOR, holeMat, 0.16); b.position.set(-0.6 + i * 0.6, 0.1 * (i - 1), -0.37); return [a, b]; });
const bulletD = makeBullet(SD, 0.32);
// --- the balance: one armoured door vs a jet's door ---
const SJ = studio("jet", 0xdfe8ef);
const beamG = new THREE.Group(); SJ.add(beamG); beamG.position.set(0, 2.0, 0);
{ const ped = sh(new THREE.Mesh(new THREE.ConeGeometry(0.7, 2.0, 4), flat(0x40454d))); ped.position.set(0, 1.0, 0); ped.rotation.y = Math.PI / 4; SJ.add(ped);
  const beam = sh(new THREE.Mesh(new THREE.BoxGeometry(5.0, 0.18, 0.5), flat(0x2e3238))); beamG.add(beam);
  for (const x of [-2.1, 2.1]) { const pan = sh(new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.1, 1.4), flat(0x8a929c))); pan.position.set(x, 0.14, 0); beamG.add(pan); } }
const jetDoor = new THREE.Group(); SJ.add(jetDoor);
{ const sh2 = new THREE.Shape(); const w = 1.0, h = 1.9, r = 0.35; sh2.moveTo(-w / 2 + r, -h / 2); sh2.lineTo(w / 2 - r, -h / 2); sh2.quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + r); sh2.lineTo(w / 2, h / 2 - r); sh2.quadraticCurveTo(w / 2, h / 2, w / 2 - r, h / 2); sh2.lineTo(-w / 2 + r, h / 2); sh2.quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - r); sh2.lineTo(-w / 2, -h / 2 + r); sh2.quadraticCurveTo(-w / 2, -h / 2, -w / 2 + r, -h / 2);
  const d = sh(new THREE.Mesh(new THREE.ExtrudeGeometry(sh2, { depth: 0.22, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 2 }), new THREE.MeshStandardMaterial({ color: 0xeef1f4, roughness: 0.4, metalness: 0.2, envMap: ENV }))); d.position.z = -0.11; jetDoor.add(d);
  const wnd = new THREE.Mesh(new THREE.CircleGeometry(0.17, 20), new THREE.MeshStandardMaterial({ color: 0x223040, roughness: 0.1, metalness: 0.5, envMap: ENV })); wnd.position.set(0, 0.45, 0.15); wnd.scale.y = 1.3; jetDoor.add(wnd);
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.12, 0.25), flat(0x1d58c9)); stripe.position.y = -0.1; jetDoor.add(stripe);
  const hnd = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.06, 0.06), M.chrome); hnd.position.set(0.2, -0.25, 0.16); jetDoor.add(hnd); }
const carDoor = new THREE.Group(); SJ.add(carDoor);
{ const outer = sh(new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.9, 0.2), M.blue)); carDoor.add(outer); const glassD = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.6, 0.12), M.glassL); glassD.position.set(-0.05, 0.75, 0); carDoor.add(glassD); const fr2 = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.06, 0.16), M.trim); fr2.position.y = 1.07; carDoor.add(fr2); const h2 = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.04, 0.04), M.chrome); h2.position.set(0.3, 0.2, 0.12); carDoor.add(h2); }
// a plane body behind the jet door
const fus = sh(new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.6, 26, 28, 1, true, Math.PI * 0.62, Math.PI * 0.76), new THREE.MeshStandardMaterial({ color: 0xf6f7f9, roughness: 0.5, metalness: 0.15, envMap: ENV, side: THREE.DoubleSide }))); fus.rotation.z = Math.PI / 2; fus.position.set(-3, 4.6, -8); SJ.add(fus);
for (let i = 0; i < 12; i++) { const w2 = new THREE.Mesh(new THREE.CircleGeometry(0.16, 14), flat(0x223040)); w2.scale.y = 1.3; w2.position.set(-12 + i * 1.3, 5.0, -5.42); SJ.add(w2); }
const fstripe = new THREE.Mesh(new THREE.BoxGeometry(26, 0.22, 0.05), flat(0x1d58c9)); fstripe.position.set(-3, 4.5, -5.4); SJ.add(fstripe);
// --- the run-flat wheel cutaway (big) ---
const ST = studio("tyre", 0xe4e8e3);
const TW = new THREE.Group(); ST.add(TW); const TR = 1.3;
const tyreCut = (() => { const g = new THREE.Group(); const ph0 = 1.25 * Math.PI, len = TAU - 0.5 * Math.PI;
  const prof = [P2(0.86, -0.42), P2(1.16, -0.44), P2(1.27, -0.33), P2(1.3, 0), P2(1.27, 0.33), P2(1.16, 0.44), P2(0.86, 0.42)];
  const inner = [P2(0.88, 0.32), P2(1.12, 0.34), P2(1.18, 0.24), P2(1.2, 0), P2(1.18, -0.24), P2(1.12, -0.34), P2(0.88, -0.32)];
  const tyre = sh(new THREE.Mesh(new THREE.LatheGeometry([...prof, ...inner, prof[0]], 72, ph0, len), M.rubber)); g.add(tyre);
  const shp = new THREE.Shape([...prof, ...inner]);
  for (const ph of [ph0, ph0 + len]) { const f = new THREE.Mesh(new THREE.ShapeGeometry(shp), M.cut); f.rotation.y = ph - Math.PI / 2; g.add(f); }
  const rimP = [P2(0.9, -0.44), P2(0.82, -0.4), P2(0.8, 0), P2(0.82, 0.4), P2(0.9, 0.44), P2(0.84, 0.44), P2(0.74, 0.38), P2(0.72, 0), P2(0.74, -0.38), P2(0.84, -0.44)];
  const rim = sh(new THREE.Mesh(new THREE.LatheGeometry([...rimP, rimP[0]], 72, ph0, len), M.chrome)); g.add(rim);
  // the hidden steel run-flat ring on the rim
  const ringP = [P2(0.8, -0.2), P2(0.98, -0.2), P2(1.0, -0.15), P2(1.0, 0.15), P2(0.98, 0.2), P2(0.8, 0.2)];
  const ring = sh(new THREE.Mesh(new THREE.LatheGeometry([...ringP, ringP[0]], 72, 0, TAU), M.steel)); g.add(ring); g.userData.ring = ring;
  const ringMat = ring.material = M.steel.clone(); ringMat.emissive = new THREE.Color(0x3dff8c); ringMat.emissiveIntensity = 0;
  for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; const sp = sh(new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.1, 0.56), M.chrome)); sp.position.set(Math.sin(a) * 0.46, 0.3, Math.cos(a) * 0.46); sp.rotation.y = a; g.add(sp); }
  const hub = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.7, 16), M.chrome)); g.add(hub);
  g.userData.tyre = tyre; return g; })();
tyreCut.rotation.x = Math.PI / 2; TW.add(tyreCut); TW.position.set(0, TR, 0);
const tyreStripes = [...Array(10)].map(() => { const m = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.012, 0.18), flat(0xffffff)); ST.add(m); return m; });
const airT = particles(ST, 260, 0.06, 0xd8f1ff);
// --- the scale: weighbridge + five normal cars ---
const SS = studio("scale", 0xe8e6ef);
const bridge = sh(new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.22, 3.0), flat(0x5a616b))); bridge.position.set(0, 0.11, 0); SS.add(bridge);
const minis = [...Array(5)].map((_, i) => { const c = makeCar(SS, { paint: M.blue }); c.G.scale.setScalar(0.32); c.G.position.set(-12, 0, 4.2 - i * 1.0); return c; });
// --- orbi ---
const orb = addWorld("orbi", { bg: 0x07090f, fog: [10, 30], hemi: 0.8, sun: 1.4, sky: 0x9fb8ff });
orb.add(new THREE.GridHelper(40, 40, 0x173a2a, 0x10241a));
const PH = { phone: makePhone() }; PH.phone.g.scale.setScalar(22); PH.phone.g.position.set(0, 2.2, 0); orb.add(PH.phone.g);
const shells = [0, 1, 2].map((i) => { const m = new THREE.Mesh(new THREE.SphereGeometry(2.3 + i * 0.35, 28, 18), new THREE.MeshBasicMaterial({ color: [0x3dff8c, 0x4fc3ff, 0xffd24a][i], wireframe: true, transparent: true, opacity: 0, toneMapped: false, depthWrite: false })); m.position.set(0, 2.2, 0); orb.add(m); return m; });
const keyG = new THREE.Group(); orb.add(keyG); { const r1 = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.07, 10, 24), glow(0xffd24a)); const st2 = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.1, 0.1), glow(0xffd24a)); st2.position.x = 0.5; const t1 = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.18, 0.1), glow(0xffd24a)); t1.position.set(0.7, -0.1, 0); keyG.add(r1, st2, t1); }
const thief = new THREE.Group(); orb.add(thief); const guesses = [...Array(12)].map((_, i) => { const m = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), glow(0xff4a4a)); thief.add(m); return m; });
K.reseed(3); const EN = 220, emberGeo = new THREE.BufferGeometry(), emberPos = new Float32Array(EN * 3), emberDir = [...Array(EN)].map(() => [(rnd() - 0.5) * 3.4, rnd() * 3 + 0.5, (rnd() - 0.5) * 2.4]);
emberGeo.setAttribute("position", new THREE.BufferAttribute(emberPos, 3));
const embers = new THREE.Points(emberGeo, new THREE.PointsMaterial({ color: 0xffa04a, size: 0.09, transparent: true, opacity: 0, toneMapped: false })); orb.add(embers);
tags({ tL: "Locked <b>on your phone</b>", tC: "The code <b>never leaves</b>", tN: "Night <b>vision</b>" });
const glS = document.getElementById("gl").style;

// ---------- the film ----------
frame("Try it on two phones", async (t) => {
  const k = (a, b) => prog(t, a, b);
  const A = at, F = fr;
  glS.filter = "none";
  for (const tr of tracers) tr.visible = false;
  const hideP = (...ps) => ps.forEach((p) => setP(p, () => null));
  hideP(sparks, blast, smoke, gas, confetti, shardsW, airD, airT);
  canisters.forEach((c) => (c.visible = false));
  bombDisc.visible = bombLed.visible = false; booth.visible = t >= A("window") && t < A("weight"); paneCrack.visible = false; doorHoles.forEach((h) => (h.visible = false));

  // ===== the hero car's state along the story =====
  const dist = t * 6;
  let speed = 1; // how fast the street scrolls past (the car stays near x = 0)
  // thick windows once fixed; the cabin glass tints teal at the edges
  const armoured = t >= A("glass");
  const sunk = t >= F("sink", 0.15) && t < F("truck", 0.1);
  const truckOn = t >= F("truck", 0.15);
  let bodyY = 0, bodyX = 0;
  if (t >= A("sink")) bodyY = -0.34 * ease(k(F("sink", 0.15), F("sink", 0.6)));
  let chassisY = -2;
  if (t >= A("truck")) {
    const up = ease(k(A("truck"), F("truck", 0.18))), down = ease(k(F("truck", 0.72), F("truck", 0.92)));
    bodyY = lerp(-0.3, 1.9, up) + (0.35 - 1.9) * down; chassisY = lerp(-1.6, 0, ease(k(F("truck", 0.15), F("truck", 0.35))));
  }
  car.B.position.set(bodyX, bodyY, 0);
  car.chassis.visible = t >= A("truck"); car.chassis.position.y = chassisY;
  for (const w of car.wheels) { w.G.visible = !truckOn; const sq = sunk || (t >= A("sink") && t < A("truck")) ? 1 - 0.28 * ease(k(F("sink", 0.15), F("sink", 0.5))) : 1; w.S.scale.set(1, sq, 1); w.G.position.y = 0.42 * sq; }
  // the paint turns black as it becomes the Beast
  const blackK = ease(k(F("high", 0.0), F("high", 0.45)));
  M.paint.color.setHex(0x1d58c9).lerp(new THREE.Color(0x0c0d10), blackK);
  M.pane.color.setHex(armoured ? 0x7fd6d0 : 0x9fc4d8); M.pane.opacity = armoured ? 0.42 : 0.32;
  // X-ray: see the plate, the tanks and the fridge through the body
  let xray = 0; car.plate.visible = t >= F("plate", 0.1); car.tanks.visible = t >= F("seal", 0.4); car.fridge.visible = t >= F("extras", 0.6);
  car.launchers.forEach((l) => (l.visible = t >= A("extras"))); car.flags.forEach(([g, fl]) => { g.visible = t >= A("beast") || (t >= A("high") && t < A("orbi")); const pos = fl.geometry.attributes.position; for (let i = 0; i < pos.count; i++) { const x = pos.getX(i); pos.setZ(i, Math.sin(x * 14 - t * 9) * 0.03 * (x + 0.17) * 3); } pos.needsUpdate = true; });
  car.seal.material.opacity = 0; car.plate.position.set(0, 0.36, 0);
  // the driver window: down → up (hook), locked, then a 3-inch gap (window)
  let paneDrop = 0;
  if (t < F("hook", 0.4)) paneDrop = 0.42 * (1 - ease(k(F("hook", 0.26), F("hook", 0.4))));
  if (t >= A("window") && t < A("weight")) paneDrop = 0.076 * ease(k(F("window", 0.32), F("window", 0.45)));
  car.panes[0].position.y = -paneDrop;
  car.G.position.set(0, 0, 0); car.G.rotation.set(0, 0, 0); car.G.visible = true;
  twin.G.visible = false; normal.G.visible = false;
  if (car.p) { posePerson(car.p, t); for (const k2 of ["thighL", "thighR", "shinL", "shinR"]) car.p.P[k2].visible = false; car.p.lf.visible = car.p.rf.visible = false; for (const k2 of ["hipL", "hipR", "knL", "knR"]) car.p.J[k2].visible = false; }
  for (const p of crowd) posePerson(p, t);
  // twin + normal car match the beast
  for (const c of [twin]) { c.B.position.y = 0.35; c.chassis.position.y = 0; c.chassis.visible = true; c.plate.visible = c.tanks.visible = c.fridge.visible = false; c.flags.forEach(([g]) => (g.visible = true)); c.launchers.forEach((l) => (l.visible = false)); }

  const street_ = () => { world("street"); const d = dist * speed; for (const [o, x, P] of SCROLL) o.position.x = ((((x - d) % P) + P) % P) - P / 2; roll(car, d); roll(twin, d); };
  // ================= shots =================
  const C0 = V(0, 0.9, 0);
  const cB = (x, y, z) => car.B.localToWorld(V(x, y, z));
  if (t < A("glass")) {
    // HOOK: a normal day → the window goes up → bullet straight through
    street_(); const h = (a) => F("hook", a);
    if (t < h(0.24)) { const q = k(0, h(0.24)); look(lerp(-3, -1, q), 1.6, lerp(-9.5, -8.5, q), 0.4, 1.1, 0, 40);
      [0, 1, 2].forEach((i) => { const a = h(0.12 + i * 0.03); shoot(tracers[i], V(-14, 1.2 + i * 0.2, -10), V(-2 + i, 0.2, -3.5), k(a, a + 0.12)); }); }
    else if (t < h(0.44)) { const q = k(h(0.24), h(0.44)); lookV(cB(0.3, 1.4, -2.5 + q * 0.3), cB(0.2, 1.25, 0), 40); }
    else if (t < h(0.66)) { const q = k(h(0.44), h(0.66)); lookV(cB(1.6 - q * 0.4, 1.3, -2.9), cB(0.1, 1.2, 0), 38); big(t, h(0.47), h(0.56), "SAFE?", 360); big(t, h(0.57), h(0.66), "NOPE.", 360); }
    else { const q = k(h(0.66), A("glass")); speed = 0.25; lookV(cB(-1.2 + q * 0.3, 1.45, -3.2), cB(0.3, 1.2, -0.6), 36);
      const hit = h(0.78); shoot(tracers[0], cB(1.5, 1.3, -6), cB(0.3, 1.27, -0.78), k(h(0.68), hit)); shoot(tracers[1], cB(0.3, 1.27, -0.78), cB(-0.8, 1.2, 3), k(hit, hit + 0.5));
      paneCrack.visible = t > hit; paneCrack.scale.setScalar(out(k(hit, hit + 0.08))); flash(t, hit, 0.5, 5);
      setP(shardsW, () => null); setP(sparks, (s) => { const q2 = k(hit, hit + 0.6); if (q2 <= 0 || q2 >= 1) return null; return cB(0.3, 1.27, -0.78).add(V((s[0] - 0.5) * 2 * q2, (s[1] - 0.6) * 1.5 * q2, (0.2 + s[2]) * 1.8 * q2)); });
      callout(t, h(0.82), A("glass"), cB(0.3, 1.27, -0.78), 760, 300, "NORMAL GLASS: 4 MM", "#4fc3ff"); }
  } else if (t < A("door")) {
    // GLASS + CATCH: the slab is built up, then the bullet is flattened and caught
    world("win"); car.G.visible = false;
    const built = ease(k(F("glass", 0.1), F("glass", 0.85))) * NL; thin.visible = t < F("glass", 0.15);
    LAYERS.forEach((L, i) => { const kk = clamp(built - i); L.m.visible = kk > 0; L.m.position.y = L.y0 + (1 - out(kk)) * 3.5; });
    slabCracks.forEach((c) => (c.visible = false)); bulletW.visible = false;
    if (t < A("catch")) { const q = k(A("glass"), A("catch")); orbit(V(0, 1.6, 0.1), lerp(-0.95, -1.15, q), lerp(6.8, 6.0, q), 0.9, 40);
      callout(t, F("glass", 0.2), A("catch"), V(0, 2.3, 0.5), 300, 300, "GLASS", "#2aa6b8"); callout(t, F("glass", 0.38), A("catch"), V(0, 2.3, 0.5 - TH), 780, 420, "CLEAR PLASTIC", "#e0a030");
      dimBar(t, F("glass", 0.6), A("catch"), V(1.25, 0.65, 0.55), V(1.25, 0.65, 0.55 - NL * TH), "5 IN", "#3dff8c"); }
    else { const q = k(A("catch"), A("door")); const z0 = 3.5, stop = 0.5 - 5 * TH; const fly = k(F("catch", 0.02), F("catch", 0.22)), dig = ease(k(F("catch", 0.22), F("catch", 0.5)));
      bulletW.visible = true; bulletW.rotation.x = -Math.PI / 2; const z = fly < 1 ? lerp(z0, 0.55, fly) : lerp(0.55, stop, dig); bulletW.position.set(0, 1.6, z);
      const mush = ease(k(F("catch", 0.24), F("catch", 0.45))); bulletW.userData.m.scale.set(0.5 * (1 + mush * 1.2), 0.5 * (1 - mush * 0.55), 0.5 * (1 + mush * 1.2));
      slabCracks.forEach((c, i) => { const a = F("catch", 0.22 + i * 0.07); c.visible = t > a; c.scale.setScalar(out(k(a, a + 0.1)) * (1 - i * 0.2)); });
      setP(shardsW, (s) => { const q2 = k(F("catch", 0.22), F("catch", 0.5)); if (q2 <= 0 || q2 >= 1) return null; return V((s[0] - 0.5) * 1.6 * q2, 1.6 + (s[1] - 0.5) * 1.2 * q2 - q2 * q2 * 0.6, 0.6 + s[2] * 1.2 * q2); });
      if (q < 0.25) look(3.8, 1.9, 3.8, 0, 1.6, 0.6, 40); else orbit(V(0, 1.6, 0.0), lerp(1.45, 1.6, q), lerp(3.6, 3.0, q), 0.5, 38);
      callout(t, F("catch", 0.3), F("catch", 0.6), V(0, 1.6, 0.5), 300, 330, "GLASS FLATTENS IT", "#2aa6b8");
      callout(t, F("catch", 0.6), A("door"), bulletW.position.clone(), 760, 360, "PLASTIC CATCHES IT", "#e0a030");
      big(t, F("catch", 0.8), A("door"), "STOPPED.", 1480); }
  } else if (t < A("jet")) {
    // DOOR + ARMOR
    const inDoor = t >= F("door", 0.35);
    if (!inDoor) { street_(); speed = 0.4; const q = k(A("door"), F("door", 0.35)); lookV(cB(-0.2, 0.9, -4.2 + q * 0.5), cB(0.1, 0.8, 0), 38);
      [0, 1, 2, 3, 4].forEach((i) => { const a = F("door", 0.06 + i * 0.045); shoot(tracers[i], cB(-1.5 + i * 0.6, 1.0, -7), cB(-0.25 + i * 0.22, 0.75, -0.99), k(a, a + 0.06)); doorHoles[i].visible = t > a + 0.06; }); }
    else {
      world("door"); car.G.visible = false;
      const armK = t < A("armor") ? 0 : 1;
      ARM.forEach((a, i) => { const s = F("armor", 0.2 + i * 0.13); const kk = armK ? ease(k(s, s + 0.12)) : 0; a.m.visible = kk > 0; a.m.position.y = (1 - kk) * 2.6; });
      doorHolesC.forEach(([a, b], i) => { const s = F("door", 0.55 + i * 0.08); a.visible = b.visible = t > s + 0.05 && t < A("armor"); });
      if (t < A("armor")) { const q = k(F("door", 0.35), A("armor")); orbit(V(0, 1.4, 0), lerp(-1.25, -1.1, q), lerp(5.0, 4.5, q), 2.3, 40);
        setP(airD, (s) => V((s[0] - 0.5) * 2.4, 1.4 + (s[1] - 0.5) * 1.4 + Math.sin(t * 2 + s[3] * 9) * 0.03, (s[2] - 0.5) * 0.55));
        bulletD.visible = false; doorHolesC.forEach(([], i) => { const s = F("door", 0.55 + i * 0.08); const q2 = k(s, s + 0.12); if (q2 > 0 && q2 < 1) shoot(tracers[i], V(-0.6 + i * 0.6, 1.4 + 0.1 * (i - 1), 3), V(-0.6 + i * 0.6, 1.4 + 0.1 * (i - 1), -3), q2); });
        callout(t, F("door", 0.42), A("armor"), V(0.9, 1.9, 0.36), 800, 300, "THIN METAL", "#4fc3ff"); callout(t, F("door", 0.5), A("armor"), V(-0.3, 1.2, 0), 280, 1000, "EMPTY AIR", "#8fd3ff"); }
      else { const q = k(A("armor"), A("jet")); orbit(V(0, 1.4, 0), lerp(-1.3, -1.12, q), lerp(5.2, 4.6, q), 2.4, 40); bulletD.visible = false;
        callout(t, F("armor", 0.22), A("jet"), V(1.0, 2.0, ARM[0].z0), 800, 260, "STEEL", "#9aa3ad"); callout(t, F("armor", 0.36), A("jet"), V(1.0, 2.0, ARM[1].z0), 820, 380, "TITANIUM", "#8fa3c0");
        callout(t, F("armor", 0.5), A("jet"), V(0.8, 1.9, ARM[2].z0), 300, 300, "CERAMIC", "#e8dfcc");
        dimBar(t, F("armor", 0.72), A("jet"), V(-1.4, 0.55, 0.37), V(-1.4, 0.55, -0.37), "8 IN", "#3dff8c"); }
    }
  } else if (t < A("tyres")) {
    // JET: the balance
    world("jet"); car.G.visible = false; const q = k(A("jet"), A("tyres"));
    const dropC = ease(k(F("jet", 0.0), F("jet", 0.25))), dropJ = ease(k(F("jet", 0.35), F("jet", 0.6)));
    const tilt = dropC * (1 - dropJ) * -0.16; beamG.rotation.z = tilt + Math.sin(t * 6) * 0.01 * (1 - dropJ);
    carDoor.position.copy(beamG.localToWorld(V(2.1, 0.62 + (1 - dropC) * 3, 0))); carDoor.rotation.z = tilt;
    jetDoor.position.copy(beamG.localToWorld(V(-2.1, 1.15 + (1 - dropJ) * 4, 0))); jetDoor.rotation.z = tilt;
    look(lerp(0.6, 0.2, q), 3.2, lerp(15.5, 14.5, q), 0, 2.9, 0, 42);
    callout(t, F("jet", 0.08), A("tyres"), carDoor.position.clone().add(V(0, 0.2, 0)), 790, 560, "ONE CAR DOOR", "#1d58c9");
    callout(t, F("jet", 0.45), A("tyres"), jetDoor.position.clone().add(V(0, 0.4, 0)), 290, 440, "PASSENGER JET DOOR", "#9aa3ad");
    big(t, F("jet", 0.7), A("tyres"), "=", 1450);
  } else if (t < A("bomb")) {
    // TYRES + RUN-FLAT
    if (t < A("runflat")) { street_(); speed = 0.4; const q = k(A("tyres"), A("runflat")); const wp = car.wheels[1].G.position; lookV(V(wp.x + 1.6 - q * 0.3, 0.6, -3.2), V(wp.x, 0.42, -0.8), 40);
      const a = F("tyres", 0.2); shoot(tracers[0], V(wp.x + 3, 0.5, -7), V(wp.x, 0.42, -0.98), k(a, a + 0.15));
      const fl = ease(k(a + 0.15, A("runflat"))); car.wheels[1].S.scale.set(1, 1 - 0.25 * fl, 1); car.wheels[1].G.position.y = 0.42 * (1 - 0.25 * fl);
      setP(sparks, (s) => { const q2 = k(a + 0.15, a + 0.6); if (q2 <= 0 || q2 >= 1) return null; return V(wp.x + (s[0] - 0.5) * 1.2 * q2, 0.42 + (s[1] - 0.3) * q2, -1.0 - s[2] * q2); });
      big(t, F("tyres", 0.6), A("runflat"), "PSSSHHH", 400); }
    else { world("tyre"); car.G.visible = false; const q = k(A("runflat"), A("bomb"));
      const flatK = ease(k(F("runflat", 0.45), F("runflat", 0.62))); const ty = tyreCut.userData.tyre;
      const cy = lerp(TR, 1.0, flatK); TW.position.y = cy; ty.scale.set(1, 1, 1); tyreCut.scale.set(1, 1, 1);
      // squash the rubber: scale the tyre in the vertical direction about its centre
      ty.scale.set(1 + flatK * 0.06, 1, 1 - flatK * 0.18); ty.position.z = 0;
      tyreCut.userData.ring.material.emissiveIntensity = t > F("runflat", 0.1) && t < F("runflat", 0.45) ? 0.4 + 0.3 * Math.sin(t * 9) : t > F("runflat", 0.62) ? 0.35 : 0;
      const rollD = t > F("runflat", 0.65) ? (t - F("runflat", 0.65)) * 3 : 0;
      tyreStripes.forEach((m, i) => m.position.set(((((i * 1.6 - rollD) % 16) + 16) % 16) - 8, 0.01, 0.9));
      setP(airT, (s) => { if (flatK > 0.95) return null; const r = lerp(1.05, 1.2, s[0]) * (1 - flatK * 0.15), a = s[1] * TAU, y = (s[2] - 0.5) * 0.5; if (a > 0.25 * Math.PI * 0 && (a % TAU) < 0.5 * Math.PI && false) return null; const v = V(Math.cos(a) * r, Math.sin(a) * r, y); return s[3] < 1 - flatK ? TW.localToWorld(v) : null; });
      if (q < 0.45) orbit(V(0, 1.2, 0), lerp(0.75, 0.55, q / 0.45), lerp(6.4, 5.6, q / 0.45), 0.9, 40); else orbit(V(0, 0.9, 0), lerp(0.55, 0.3, (q - 0.45) / 0.55), 6.2, 0.6, 40);
      callout(t, F("runflat", 0.1), F("runflat", 0.45), TW.localToWorld(V(0.0, 0.92, 0.0)), 800, 360, "STEEL RING", "#3dff8c");
      callout(t, F("runflat", 0.48), F("runflat", 0.72), TW.localToWorld(V(0.6, -0.95, 0.42)), 800, 360, "RUBBER: FLAT", "#ff9a2a");
      callout(t, F("runflat", 0.72), A("bomb"), V(0, 0.02, 0.2), 300, 1020, "ROLLS ON STEEL", "#3dff8c"); }
  } else if (t < A("gas")) {
    // BOMB + PLATE (low under the car)
    street_(); speed = t < A("plate") ? 0.3 : 0; bombDisc.visible = true; bombDisc.position.set(0.2, 0.06, 0); bombLed.visible = Math.sin(t * 14) > 0; bombLed.position.set(0.2, 0.14, 0);
    if (t < A("plate")) { const q = k(A("bomb"), A("plate")); look(lerp(-1.2, -0.6, q), 0.45, -5.6, 0.2, 0.3, 0, 38); big(t, F("bomb", 0.5), A("plate"), "BEEP.", 400); }
    else { const q = k(A("plate"), A("gas")); const slide = ease(k(F("plate", 0.05), F("plate", 0.3))); car.plate.position.set(0, 0.36, (1 - slide) * -3.0); car.plate.visible = true;
      const boom = F("plate", 0.5), bq = k(boom, boom + 0.9);
      setP(blast, (s) => { if (bq <= 0 || bq >= 1) return null; const a = s[0] * TAU, up = Math.min(0.3, bq * 3) * (0.7 + s[1] * 0.3); const r = bq > 0.1 ? (bq - 0.1) * (3 + s[2] * 4) : 0; return V(0.2 + Math.cos(a) * r, 0.1 + up + s[3] * 0.1, Math.sin(a) * r * 0.8); });
      setP(smoke, (s) => { const q2 = k(boom + 0.1, boom + 2); if (q2 <= 0 || q2 >= 1) return null; const a = s[0] * TAU, r = q2 * (2 + s[1] * 3); return V(0.2 + Math.cos(a) * r, 0.2 + s[2] * 0.6 + q2 * 0.8, Math.sin(a) * r); });
      bombDisc.visible = t < boom; bombLed.visible = t < boom && bombLed.visible; flash(t, boom, 0.9, 3);
      const shake = t > boom && t < boom + 0.5 ? Math.sin(t * 70) * 0.03 * (1 - k(boom, boom + 0.5)) : 0; car.G.position.y = shake;
      if (q < 0.45) look(lerp(-1.0, -0.4, q / 0.45), 0.4, -5.4, 0.0, 0.35, 0, 38); else look(lerp(1.5, 2.2, q), 1.0, -6.5, 0.2, 0.5, 0, 42);
      callout(t, F("plate", 0.12), F("plate", 0.5), cB(1.2, 0.36, -0.9), 760, 360, "STEEL PLATE", "#9aa3ad");
      callout(t, F("plate", 0.68), A("gas"), cB(-1.6, 0.2, -1.1), 300, 360, "BLAST PUSHED SIDEWAYS", "#ff8a2a"); }
  } else if (t < A("window")) {
    // GAS + SEAL (+ oxygen tanks in X-ray)
    street_(); speed = 0.2;
    const gq = k(A("gas"), A("window")), sealK = ease(k(F("seal", 0.05), F("seal", 0.3)));
    car.seal.material.opacity = 0.18 * sealK * (0.8 + 0.2 * Math.sin(t * 5));
    setP(gas, (s) => { const life = (t * 0.25 + s[0]) % 1, x = lerp(-9, 9, life), z = (s[1] - 0.5) * 4.5, y = 0.3 + s[2] * 2.2; let v = V(x, y, z);
      if (t >= A("seal")) { const e = (x / 3.2) ** 2 + ((y - 0.6) / 1.6) ** 2 + (z / 1.4) ** 2; if (e < 1) { const f = 1 / Math.sqrt(Math.max(0.05, e)); v = V(x, 0.6 + (y - 0.6) * f, z * f); } }
      return gq > 0 ? v : null; });
    if (t < A("seal")) { const q = k(A("gas"), A("seal")); look(lerp(-7, -6, q), 2.2, -6.5, 0, 1.0, 0, 40); big(t, F("gas", 0.4), A("seal"), "GAS!", 380); }
    else { const q = k(A("seal"), A("window"));
      if (q < 0.4) { look(lerp(-5, -4.4, q), 2.6, -6.8, 0, 1.0, 0, 40); callout(t, F("seal", 0.12), F("seal", 0.4), cB(-0.4, 1.55, -0.6), 760, 330, "AIRTIGHT", "#3dff8c"); }
      else { xray = 1; look(-5.0, 2.6, -2.8, -2.0, 0.9, 0, 40); callout(t, F("seal", 0.45), A("window"), cB(-2.05, 0.8, -0.36), 300, 330, "OXYGEN TANKS", "#2fd16b"); } }
  } else if (t < A("weight")) {
    // WINDOW: locked; the driver's opens 3 inches; drive-through says no
    street_(); speed = t < F("window", 0.6) ? 0.15 : 0;
    const q = k(A("window"), A("weight"));
    if (q < 0.28) { look(lerp(-4.6, -4.2, q / 0.28), 1.9, -4.4, -0.4, 1.25, -0.5, 40); callout(t, F("window", 0.04), F("window", 0.28), cB(-1.2, 1.3, -0.78), 290, 320, "SEALED SHUT", "#ff4a4a"); }
    else if (q < 0.62) { lookV(cB(0.3, 1.5, -2.9), cB(0.25, 1.33, -0.78), 38); dimBar(t, F("window", 0.42), F("window", 0.62), cB(0.55, 1.48, -0.82), cB(0.55, 1.48 - 0.076, -0.82), "3 IN", "#3dff8c"); }
    else { look(lerp(-3.8, -3.3, q), 2.3, -6.8, 0.6, 1.3, -2.2, 40); big(t, F("window", 0.78), A("weight"), "NO FRIES.", 360); }
  } else if (t < A("sink")) {
    // WEIGHT: scale; five normal cars appear
    world("scale"); const q = k(A("weight"), A("sink"));
    car.G.position.set(0, 0.22, 0); roll(car, 0);
    minis.forEach((c, i) => { const s = F("weight", 0.55 + i * 0.07); const kk = back(k(s, s + 0.15)); c.G.visible = t > s; c.G.scale.setScalar(0.32 * kk); c.G.position.set(1.9 - i * 0.95, 0.0, -2.9); c.G.rotation.y = 0; });
    const tons = t < F("weight", 0.4) ? 1.8 : lerp(1.8, 9, ease(k(F("weight", 0.4), F("weight", 0.95))));
    look(lerp(-2.0, -1.5, q), 3.0, lerp(-10.5, -9.5, q), 0, 1.0, 1.2, 42); counter(t, F("weight", 0.05), A("sink"), `${tons.toFixed(1)} TONNES`);
    if (q < 0.4) callout(t, F("weight", 0.1), F("weight", 0.4), cB(0.0, 1.0, -1), 300, 560, "A NORMAL CAR: UNDER 2 T", "#4fc3ff");
    callout(t, F("weight", 0.6), A("sink"), V(0, 0.45, -2.9), 760, 1480, "≈ 5 CARS", "#ff9a2a"); bridge.visible = true;
    // weighbridge sags
    bridge.position.y = 0.11 - 0.04 * ease(k(F("weight", 0.4), F("weight", 0.95)));
  } else if (t < A("truck")) {
    // SINK
    street_(); speed = 0; const q = k(A("sink"), A("truck"));
    look(lerp(2.6, 2.0, q), 0.7, -6.2, 0, 0.6, 0, 40);
    const touch = F("sink", 0.6); flash(t, touch, 0.3, 5); setP(smoke, (s) => { const q2 = k(touch, touch + 1.2); if (q2 <= 0 || q2 >= 1) return null; const a = s[0] * TAU; return V(Math.cos(a) * (2.5 + q2 * 2) * (0.7 + s[1] * 0.5), 0.1 + q2 * 0.5 * s[2], Math.sin(a) * (1.2 + q2 * 1.5)); });
    setP(sparks, (s) => { const q2 = k(touch, touch + 0.5); if (q2 <= 0 || q2 >= 1) return null; return V((s[0] - 0.5) * 5, 0.1 + s[1] * q2 * 0.6, -1 - s[2] * q2); });
    big(t, F("sink", 0.62), A("truck"), "CLUNK.", 380);
  } else if (t < A("high")) {
    // TRUCK: the body floats up, a truck frame rises underneath, the body lands on it
    world("scale"); bridge.visible = false; minis.forEach((c) => (c.G.visible = false)); car.G.position.set(0, 0, 0); roll(car, 0);
    const q = k(A("truck"), A("high"));
    orbit(V(0, 1.4, 0), lerp(-2.2, -2.75, q), lerp(9.5, 8.5, q), lerp(2.4, 1.6, q), 42);
    car.engine.children[0].material.emissive?.setHex(0);
    callout(t, F("truck", 0.36), F("truck", 0.75), car.chassis.localToWorld(V(-1.0, 0.85, -0.5)), 300, 1020, "TRUCK FRAME", "#ff9a2a");
    callout(t, F("truck", 0.46), F("truck", 0.75), car.engine.localToWorld(V(0, 0.3, 0)), 790, 420, "TRUCK ENGINE", "#ffd24a");
    callout(t, F("truck", 0.56), F("truck", 0.8), car.twheels[0].G.getWorldPosition(V()), 300, 1450, "TRUCK WHEELS", "#9aa3ad");
  } else if (t < A("spot")) {
    // HIGH: next to a normal car; paint goes black
    street_(); speed = 0; normal.G.visible = true; normal.G.position.set(0, 0, -1.35); roll(normal, 0);
    car.G.position.set(0, 0, 1.35);
    const q = k(A("high"), A("spot")); look(lerp(11.5, 10.5, q), 0.9, lerp(-1.5, -0.8, q), 0, 1.1, 0, 42);
    callout(t, F("high", 0.1), F("high", 0.5), normal.B.localToWorld(V(-0.4, 1.56, 0)), 300, 560, "NORMAL CAR", "#4fc3ff"); callout(t, F("high", 0.15), F("high", 0.5), car.B.localToWorld(V(-0.4, 1.56, 0)), 780, 480, "THE BEAST", "#3dff8c");
    big(t, F("high", 0.55), A("spot"), "A TRUCK IN A SUIT", 330);
  } else if (t < A("extras")) {
    // SPOT + TWIN: everyone knows → a twin → which one?
    street_(); speed = 1;
    if (t < A("twin")) { const q = k(A("spot"), A("twin")); if (q < 0.5) look(lerp(-3, -1, q), 1.6, -9.5, 0, 1.4, 3, 40); else look(0, 26, -0.01, 0, 0, 0, 40);
      reticle(t, F("spot", 0.5), A("twin"), V(0, 1, 0)); }
    else { const q = k(A("twin"), A("extras")); twin.G.visible = true; const side = ease(k(F("twin", 0.05), F("twin", 0.35)));
      twin.G.position.set(lerp(-8, -6.5, side), 0, lerp(-2, 1.6, side)); car.G.position.set(0, 0, -1.6 + side * 3.2 * 0 + 0); car.G.position.z = lerp(0, -1.6, side);
      look(lerp(-3.2, -3.4, q), 28, -0.01, -3.2, 0, 0, 40);
      const pickA = Math.floor((t - F("twin", 0.5)) * 2.2) % 2 === 0; const target = t > F("twin", 0.5) ? (pickA ? car.G.position.clone() : twin.G.position.clone()) : car.G.position.clone();
      reticle(t, F("twin", 0.4), A("extras"), target.add(V(0, 1, 0)), t > F("twin", 0.6) ? "?" : ""); }
  } else if (t < A("beast")) {
    // EXTRAS: night vision · tear gas · blood fridge
    street_(); const q = k(A("extras"), A("beast"));
    if (q < 0.34) { speed = 0.6; glS.filter = "grayscale(1) sepia(1) hue-rotate(60deg) saturate(4) brightness(0.8) contrast(1.3)"; lookV(cB(2.7, 1.0, 0), cB(14, 0.9, 1), 46); tag("tN", t, F("extras", 0.03), F("extras", 0.32), 540, 330); }
    else if (q < 0.67) { speed = 0.2; look(6.5, 1.4, -3.5, 2.3, 0.7, 0, 40); car.launchers.forEach((l) => (l.visible = true));
      canisters.forEach((c, i) => { const s = F("extras", 0.38 + i * 0.05), q2 = k(s, s + 0.4); c.visible = q2 > 0 && q2 < 1; const z = i % 2 ? 0.75 : -0.75; c.position.set(2.5 + q2 * 4, 0.55 + q2 * 2.2 - q2 * q2 * 2.4, z * (1 + q2 * 2)); });
      setP(smoke, (s, i) => { const c = canisters[i % 4]; if (!c.visible) return null; return c.position.clone().add(V(-s[0] * 1.2, s[1] * 0.4, (s[2] - 0.5) * 0.4)); });
      callout(t, F("extras", 0.38), F("extras", 0.67), cB(2.5, 0.55, -0.75), 300, 380, "TEAR GAS", "#9aa3ad"); }
    else { speed = 0; xray = 1; look(-4.4, 2.4, 2.8, -1.4, 0.8, 0.3, 40); callout(t, F("extras", 0.7), A("beast"), cB(-1.45, 0.85, 0.4), 760, 360, "YOUR BLOOD TYPE", "#ff4a5a"); }
  } else if (t < A("orbi")) {
    // BEAST: hero shot + confetti
    street_(); speed = 0.35; const q = k(A("beast"), A("orbi"));
    orbit(V(0.5, 1.0, 0), lerp(2.0, 2.5, q), lerp(8.5, 7.2, q), lerp(0.1, 0.6, q), 42);
    setP(confetti, (s) => { const q2 = k(A("beast"), A("orbi")); return V((s[0] - 0.5) * 10, 7 - ((q2 * 6 + s[1] * 7) % 7), (s[2] - 0.5) * 8 + Math.sin(t * 3 + s[3] * 9) * 0.3); });
    big(t, F("beast", 0.62), A("orbi"), "THE BEAST", 330);
  } else {
    // ORBI
    world("orbi"); car.G.visible = false; const O = A("orbi"), O2 = A("orbi2");
    screen(PH, { layers: [["one", 1]], lock: ease(k(F("orbi", 0.45), F("orbi", 0.6))) });
    shells.forEach((m, i) => { const s = F("orbi", 0.1 + i * 0.1); m.material.opacity = 0.35 * ease(k(s, s + 0.2)) * (t < A("end") ? 1 : 0); m.rotation.y = t * (0.2 + i * 0.1) * (i % 2 ? -1 : 1); });
    keyG.visible = t > F("orbi", 0.7) && t < O2; keyG.position.set(0.0, 1.6 + Math.sin(t * 3) * 0.05, 1.0); keyG.rotation.z = Math.sin(t * 2) * 0.2;
    const burn = k(F("orbi2", 0.55), F("orbi2", 0.95));
    thief.visible = t > O2 && t < F("orbi2", 0.5);
    guesses.forEach((g, i) => { const s = F("orbi2", 0.02 + i * 0.025), q2 = k(s, s + 0.12); g.visible = q2 > 0 && q2 < 1; g.position.copy(lerpV(V(4.5, 3.2 - (i % 4) * 0.3, 2), V(0, 2.2, 0.6), out(q2))); });
    if (t >= O2) flash(t, F("orbi2", 0.33), 0.25, 4);
    PH.phone.g.scale.setScalar(22 * (1 - burn * 0.95)); PH.phone.g.visible = burn < 1;
    for (let i = 0; i < EN; i++) { const d = emberDir[i]; emberPos.set([d[0] * out(burn), 2.2 + d[1] * out(burn) - burn * burn, d[2] * out(burn)], i * 3); }
    emberGeo.attributes.position.needsUpdate = true; embers.material.opacity = burn > 0 && burn < 1 ? 1 - burn * 0.6 : 0;
    if (t < O2) { const q = k(O, O2); look(lerp(1.8, 0.5, q), lerp(2.8, 2.4, q), lerp(9.5, 7.2, q), 0, 2.2, 0, 44); flash(t, O, 0.7, 3);
      tag("tL", t, F("orbi", 0.45), F("orbi", 0.68), 540, 190); tag("tC", t, F("orbi", 0.7), O2, 540, 190); }
    else { const q = k(O2, A("end")); orbit(V(0, 2.0, 0), lerp(0.35, -0.2, q), lerp(9, 7.8, q), 1.6, 44);
      counter(t, F("orbi2", 0.02), F("orbi2", 0.5), `WRONG CODE ${Math.min(12, Math.max(1, Math.floor(k(F("orbi2", 0.02), F("orbi2", 0.32)) * 12) + 1))}/12`);
      if (t > F("orbi2", 0.33)) big(t, F("orbi2", 0.33), F("orbi2", 0.52), "LOCKED.", 330);
      timer(t, F("orbi2", 0.55), F("orbi2", 0.95)); }
  }
  // X-ray body (see the armour bits inside)
  for (const m of [M.paint]) { m.transparent = xray > 0; m.opacity = xray ? 0.22 : 1; m.depthWrite = !xray; }
  M.cabin.opacity = xray ? 0.15 : 0.55;
  drawOverlays();
});
await ready();
