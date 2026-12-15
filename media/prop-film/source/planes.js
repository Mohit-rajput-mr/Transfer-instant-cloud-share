// WWI aircraft parts built from real dimensions (metres). Plane frame: nose toward +z, up +y, the pilot's left is +x.
// The propeller + rotary engine spin about +z. Everything here is procedural (our own geometry); only the guns, the Albatros
// and the pilot come from CC BY models (see README).
import { THREE } from "./kit/hd.js";
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const rnd = (i, k) => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); };

// ---------------------------------------------------------------- materials
function canvasTex(w, h, draw, srgb = true) { const c = document.createElement("canvas"); c.width = w; c.height = h; const g = c.getContext("2d"); draw(g, w, h);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; }
// doped linen: a fine weave, rib tapes every 30 cm with pinked edges and stitching, a little oil and grime toward the back
export function linen(base = "#d9cda9", ribs = true) {
  const map = canvasTex(1024, 1024, (g, w, h) => { g.fillStyle = base; g.fillRect(0, 0, w, h);
    const id = g.getImageData(0, 0, w, h), d = id.data; for (let i = 0; i < d.length; i += 4) { const x = (i / 4) % w, y = Math.floor(i / 4 / w); const n = ((x % 2) ^ (y % 2)) * 5 + rnd(x, y) * 8 - 6; d[i] += n; d[i + 1] += n; d[i + 2] += n * 0.8; } g.putImageData(id, 0, 0);
    if (ribs) for (let k = 0; k < 4; k++) { const x = (k + 0.5) * w / 4; g.fillStyle = "rgba(120,100,60,0.18)"; g.fillRect(x - 10, 0, 20, h); g.strokeStyle = "rgba(70,55,30,0.35)"; g.lineWidth = 1.5; g.setLineDash([4, 6]); g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); g.setLineDash([]); }
    for (let k = 0; k < 40; k++) { g.fillStyle = `rgba(60,45,25,${0.02 + rnd(k, 2) * 0.04})`; g.beginPath(); g.ellipse(rnd(k, 3) * w, rnd(k, 4) * h, 20 + rnd(k, 5) * 90, 8 + rnd(k, 6) * 30, rnd(k, 7) * 3, 0, 7); g.fill(); } });
  const bump = canvasTex(512, 512, (g, w, h) => { g.fillStyle = "#808080"; g.fillRect(0, 0, w, h); if (ribs) for (let k = 0; k < 2; k++) { g.fillStyle = "#b0b0b0"; g.fillRect((k + 0.5) * w / 2 - 6, 0, 12, h); } }, false);
  return new THREE.MeshStandardMaterial({ map, bumpMap: bump, bumpScale: 0.6, roughness: 0.78, metalness: 0, side: THREE.DoubleSide });
}
export const MAT = {
  alu: new THREE.MeshStandardMaterial({ color: 0xc9ccd0, metalness: 0.9, roughness: 0.32 }),
  aluSwirl: null,
  steel: new THREE.MeshStandardMaterial({ color: 0x5b5f63, metalness: 0.85, roughness: 0.4 }),
  dark: new THREE.MeshStandardMaterial({ color: 0x2a2b2c, metalness: 0.7, roughness: 0.5 }),
  brass: new THREE.MeshStandardMaterial({ color: 0xc8a250, metalness: 0.9, roughness: 0.35 }),
  wire: new THREE.MeshStandardMaterial({ color: 0x8a8d90, metalness: 0.9, roughness: 0.35 }),
  wood: new THREE.MeshStandardMaterial({ color: 0x8a5a32, roughness: 0.55 }),
  rubber: new THREE.MeshStandardMaterial({ color: 0x1c1c1c, roughness: 0.9 }),
  leather: new THREE.MeshStandardMaterial({ color: 0x4a2f1c, roughness: 0.7 }),
  black: new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.8 }),
};
// engine-turned aluminium ("jewelled" swirl finish of WWI cowls)
MAT.aluSwirl = new THREE.MeshStandardMaterial({ color: 0xd2d5d8, metalness: 0.9, roughness: 0.3,
  roughnessMap: canvasTex(512, 512, (g, w, h) => { g.fillStyle = "#555"; g.fillRect(0, 0, w, h); for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const cx = (x + (y % 2) * 0.5) * w / 16, cy = y * h / 16; for (let r = 18; r > 0; r -= 3) { g.strokeStyle = `rgb(${80 + r * 6},${80 + r * 6},${80 + r * 6})`; g.beginPath(); g.arc(cx, cy, r, 0, 7); g.stroke(); } } }, false) });
MAT.aluSwirl.roughnessMap.repeat.set(3, 3);

// ---------------------------------------------------------------- the rotary engine (Gnome / Oberursel U.0: 7 cylinders, 80 hp, ~1,200 rpm)
// The whole engine (cylinders + crankcase) spins with the propeller around a fixed crankshaft bolted to the plane.
export function buildRotary() {
  const g = new THREE.Group(); g.name = "rotary";
  const R0 = 0.17, L = 0.33;   // crankcase radius, cylinder length
  const cc = new THREE.Mesh(new THREE.CylinderGeometry(R0, R0, 0.2, 28).rotateX(Math.PI / 2), MAT.steel); g.add(cc);
  const cover = new THREE.Mesh(new THREE.SphereGeometry(0.15, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2), MAT.steel); cover.position.z = 0.1; g.add(cover);
  const fin = new THREE.CylinderGeometry(0.075, 0.075, 0.004, 20); const finIM = new THREE.InstancedMesh(fin, MAT.dark, 7 * 22); let fi = 0; const M = new THREE.Matrix4();
  for (let i = 0; i < 7; i++) { const a = (i / 7) * Math.PI * 2, dir = V(Math.cos(a), Math.sin(a), 0), q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), dir);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.062, L, 18), MAT.steel); barrel.position.copy(dir).multiplyScalar(R0 + L / 2); barrel.quaternion.copy(q); g.add(barrel);
    for (let k = 0; k < 22; k++) { M.compose(dir.clone().multiplyScalar(R0 + 0.04 + k * 0.012), q, V(1, 1, 1)); finIM.setMatrixAt(fi++, M); }
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.062, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), MAT.steel); head.position.copy(dir).multiplyScalar(R0 + L); head.quaternion.copy(q); g.add(head);
    // the exhaust valve box + rocker on the head, the pushrod back down to the case, a brass spark plug and its lead
    const rock = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.05, 0.1), MAT.dark); rock.position.copy(dir).multiplyScalar(R0 + L + 0.05); rock.quaternion.copy(q); g.add(rock);
    const pr = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, L, 6), MAT.steel); pr.position.copy(dir).multiplyScalar(R0 + L / 2).add(V(0, 0, -0.07)); pr.quaternion.copy(q); g.add(pr);
    const plug = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.05, 8), MAT.brass); plug.position.copy(dir).multiplyScalar(R0 + L - 0.03).add(V(0, 0, 0.07)); plug.quaternion.setFromUnitVectors(V(0, 1, 0), V(0, 0, 1)); g.add(plug);
    const lead = new THREE.Mesh(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(dir.clone().multiplyScalar(R0 + L - 0.03).add(V(0, 0, 0.095)), dir.clone().multiplyScalar(R0 + 0.12).add(V(0, 0, 0.16)), V(0, 0, 0.17)), 12, 0.004, 6), MAT.black); g.add(lead); }
  finIM.count = fi; g.add(finIM);
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.12, 20).rotateX(Math.PI / 2), MAT.steel); hub.position.z = 0.2; g.add(hub);
  g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return g;
}

// ---------------------------------------------------------------- the propeller: laminated walnut/mahogany, 2 blades, ~2.6 m (Integral / Chauvière / Garuda types)
// Built in the hub frame: blades along ±y, the shaft along +z (forward). Optional: Garros/Saulnier steel deflector wedges on the back face.
export function buildProp(D = 2.6, wedges = false) {
  const R = D / 2, NR = 40, NC = 16; const g = new THREE.Group(); g.name = "prop";
  const geo = new THREE.BufferGeometry(); const P = [], C = [], I = [];
  const cW = new THREE.Color(0x6b3f22), cM = new THREE.Color(0xa4683a);
  for (const s of [1, -1]) { const base = P.length / 3;
    for (let i = 0; i <= NR; i++) { const r = 0.1 + (R - 0.1) * (i / NR), u = r / R;
      const chord = 0.11 + 0.15 * Math.sin(Math.min(1, u * 1.25) * Math.PI * 0.85) * (u > 0.92 ? (1 - (u - 0.92) / 0.08 * 0.55) : 1);
      const th = (0.075 * (1 - u) + 0.014) * (u < 0.18 ? 1.6 - u * 3.3 : 1), tw = (40 - 28 * u) * Math.PI / 180;
      for (let j = 0; j <= NC; j++) { const a = (j / NC) * Math.PI * 2; const cx = Math.cos(a) * chord / 2; const camber = Math.sin(a) > 0 ? Math.sin(a) * th : Math.sin(a) * th * 0.25;   // flat back (pressure face), cambered front
        const x = cx * Math.cos(tw) - camber * Math.sin(tw), z = cx * Math.sin(tw) + camber * Math.cos(tw);
        P.push(s * x, s * r, z);
        const lam = (camber / (th + 1e-6)) * 3.5 + (cx / chord) * 0.8 + u * 0.4; const k = Math.floor(lam * 2 + 10) % 2; const c = (k ? cW : cM).clone().multiplyScalar(0.85 + rnd(i, j) * 0.12);
        if (u > 0.9) c.set(0x9a8a66);   // the doped fabric tip sheathing
        C.push(c.r, c.g, c.b); } }
    for (let i = 0; i < NR; i++) for (let j = 0; j < NC; j++) { const a = base + i * (NC + 1) + j, b = a + NC + 1; if (s > 0) I.push(a, b, a + 1, a + 1, b, b + 1); else I.push(a, a + 1, b, a + 1, b + 1, b); } }
  geo.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); geo.setAttribute("color", new THREE.Float32BufferAttribute(C, 3)); geo.setIndex(I); geo.computeVertexNormals();
  const blades = new THREE.Mesh(geo, new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.38, clearcoat: 0.8, clearcoatRoughness: 0.25 })); blades.castShadow = true; g.add(blades);
  const boss = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.16, 24).rotateX(Math.PI / 2), new THREE.MeshPhysicalMaterial({ color: 0x7a4a28, roughness: 0.4, clearcoat: 0.8 })); g.add(boss);
  const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.012, 24).rotateX(Math.PI / 2), MAT.steel); plate.position.z = 0.085; g.add(plate);
  for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; const b = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.03, 8).rotateX(Math.PI / 2), MAT.steel); b.position.set(Math.cos(a) * 0.085, Math.sin(a) * 0.085, 0.1); g.add(b); }
  if (wedges) { // Saulnier's deflectors: hardened steel V-plates on the back of each blade where the bullets cross (r ≈ 0.3–0.5 m)
    const w = new THREE.Group(); w.name = "wedges";
    for (const s of [1, -1]) { const shape = new THREE.Shape(); shape.moveTo(-0.075, 0); shape.lineTo(0, -0.07); shape.lineTo(0.075, 0); shape.lineTo(-0.075, 0);
      const m = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: 0.2, bevelEnabled: true, bevelThickness: 0.003, bevelSize: 0.003, bevelSegments: 1 }).rotateX(-Math.PI / 2).translate(0, 0.3, -0.03),
        new THREE.MeshStandardMaterial({ color: 0x8d9296, metalness: 0.92, roughness: 0.28 }));
      m.scale.set(1, s, 1); m.rotation.y = (40 - 28 * 0.31) * Math.PI / 180 * s; m.castShadow = true; w.add(m);
      for (let k = 0; k < 2; k++) { const st = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.006, 6, 18), MAT.steel); st.scale.set(1, 0.35, 1); st.position.set(0, s * (0.33 + k * 0.14), -0.01); st.rotation.x = Math.PI / 2; w.add(st); } }
    g.add(w); }
  return g;
}
// a motion-blurred propeller disc (what the eye sees at speed): a faint, banded transparent disc
export function propDisc(R = 1.3) { const m = new THREE.Mesh(new THREE.CircleGeometry(R, 64), new THREE.MeshBasicMaterial({ color: 0x6a4a30, transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide })); m.name = "disc"; return m; }

// ---------------------------------------------------------------- national markings (canvas decals)
function decal(draw, size, w = 512) { const t = canvasTex(w, w, draw); return new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -2, depthWrite: false, side: THREE.DoubleSide })); }
export const crossPattee = (size) => decal((g, w) => { g.fillStyle = "#fff"; g.fillRect(0, 0, w, w); const c = w / 2, a = w * 0.46, b = w * 0.12, e = w * 0.24;
  g.fillStyle = "#111"; g.beginPath(); for (let k = 0; k < 4; k++) { g.save(); g.translate(c, c); g.rotate(k * Math.PI / 2); g.moveTo(-b, 0); g.lineTo(-e, -a); g.lineTo(e, -a); g.lineTo(b, 0); g.restore(); } g.fill(); g.fillRect(c - b, c - b, 2 * b, 2 * b); }, size);
export const roundelFR = (size) => decal((g, w) => { const c = w / 2; [["#1d3c8f", 0.5], ["#f2f0e8", 0.34], ["#c4202a", 0.17]].forEach(([col, r]) => { g.fillStyle = col; g.beginPath(); g.arc(c, c, w * r, 0, 7); g.fill(); }); }, size);
export const roundelUK = (size) => decal((g, w) => { const c = w / 2; [["#1d3c8f", 0.5], ["#f2f0e8", 0.34], ["#c4202a", 0.17]].forEach(([col, r]) => { g.fillStyle = col; g.beginPath(); g.arc(c, c, w * r, 0, 7); g.fill(); }); }, size);   // 1915 RFC roundel: same colours, red centre

// ---------------------------------------------------------------- shared airframe bits
function tube(a, b, r = 0.012, mat = MAT.steel) { const d = b.clone().sub(a); const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, d.length(), 8), mat); m.position.copy(a).add(b).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize()); m.castShadow = true; return m; }
function wire(a, b) { return tube(a, b, 0.0035, MAT.wire); }
// a fuselage of stations (z, width, height, top camber) lofted into a skin; the box carries the fabric
function fuselage(st, mat) { const geo = new THREE.BufferGeometry(), P = [], UVs = [], I = [], N = 24;
  st.forEach(([z, w, h, y0, top], i) => { for (let j = 0; j <= N; j++) { const a = (j / N) * Math.PI * 2; const cx = Math.cos(a), cy = Math.sin(a);
      const sx = Math.sign(cx) * Math.pow(Math.abs(cx), 0.35), sy = cy > 0 ? Math.sign(cy) * Math.pow(Math.abs(cy), 0.35 + top) : Math.sign(cy) * Math.pow(Math.abs(cy), 0.3);
      P.push(sx * w / 2, y0 + sy * h / 2, z); UVs.push(j / N * 2, z / 3); } });
  for (let i = 0; i < st.length - 1; i++) for (let j = 0; j < N; j++) { const a = i * (N + 1) + j, b = a + N + 1; I.push(a, a + 1, b, a + 1, b + 1, b); }
  geo.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); geo.setAttribute("uv", new THREE.Float32BufferAttribute(UVs, 2)); geo.setIndex(I); geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, mat); m.castShadow = true; m.receiveShadow = true; return m; }
// a wing panel: span along x from x0 to x1, chord along z, a thin cambered section with a rounded leading edge
function wing(x0, x1, chord, mat, thick = 0.07, tipRake = 0.25) { const geo = new THREE.BufferGeometry(), P = [], UVs = [], I = [], NS = 12, NC = 18;
  for (let i = 0; i <= NS; i++) { const u = i / NS, x = x0 + (x1 - x0) * u; const tip = Math.abs(x1) > Math.abs(x0) ? u : 1 - u; const ch = chord * (1 - Math.max(0, tip - 0.85) / 0.15 * tipRake);
    for (let j = 0; j <= NC; j++) { const a = j / NC * Math.PI * 2, cz = Math.cos(a) * ch / 2, cy = Math.sin(a) > 0 ? Math.sin(a) * thick * Math.pow(1 - Math.abs(Math.cos(a)), 0.5) * (Math.cos(a) > 0 ? 1.15 : 0.85) : Math.sin(a) * thick * 0.15;
      P.push(x, cy, cz + (chord - ch) * 0.5); UVs.push(x / 2.4, (cz / ch + 0.5)); } }
  for (let i = 0; i < NS; i++) for (let j = 0; j < NC; j++) { const a = i * (NC + 1) + j, b = a + NC + 1; I.push(a, b, a + 1, a + 1, b, b + 1); }
  geo.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); geo.setAttribute("uv", new THREE.Float32BufferAttribute(UVs, 2)); geo.setIndex(I); geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, mat); m.castShadow = true; m.receiveShadow = true; return m; }
function wheel(r = 0.33, mat) { const g = new THREE.Group(); const tyre = new THREE.Mesh(new THREE.TorusGeometry(r - 0.04, 0.045, 12, 32), MAT.rubber); tyre.rotation.y = Math.PI / 2; g.add(tyre);
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(r - 0.06, r - 0.06, 0.05, 32).rotateZ(Math.PI / 2), mat); g.add(disc); g.traverse((o) => { if (o.isMesh) o.castShadow = true; }); return g; }
// the "comma" rudder of the Morane/Fokker (no fixed fin): an outline shape extruded thin
function commaRudder(mat, h = 1.25, l = 1.0) { const s = new THREE.Shape(); s.moveTo(0, -0.2); s.bezierCurveTo(-l * 0.2, -0.45, -l * 0.95, -0.2, -l, h * 0.35); s.bezierCurveTo(-l * 1.02, h * 0.75, -l * 0.5, h, 0, h * 0.82); s.lineTo(0, -0.2);
  const m = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 0.03, bevelEnabled: true, bevelThickness: 0.01, bevelSize: 0.01, bevelSegments: 2 }).rotateY(Math.PI / 2).translate(-0.015, 0, 0), mat); m.castShadow = true; return m; }
function elevator(mat, span = 3.0, chord = 1.0) { const s = new THREE.Shape(); s.moveTo(0, 0.05); s.bezierCurveTo(span * 0.25, 0.05, span / 2, -0.1, span / 2, -chord * 0.45); s.bezierCurveTo(span / 2, -chord * 0.9, span * 0.2, -chord, 0, -chord * 0.95);
  s.bezierCurveTo(-span * 0.2, -chord, -span / 2, -chord * 0.9, -span / 2, -chord * 0.45); s.bezierCurveTo(-span / 2, -0.1, -span * 0.25, 0.05, 0, 0.05);
  const m = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 0.03, bevelEnabled: true, bevelThickness: 0.01, bevelSize: 0.01, bevelSegments: 2 }).rotateX(Math.PI / 2), mat); m.castShadow = true; return m; }

// ---------------------------------------------------------------- Fokker E.III Eindecker (1915): 7.2 m long, 9.5 m span, shoulder wing, horseshoe cowl, Oberursel rotary,
// one LMG 08 "Spandau" on the deck right of centre, firing through the propeller with the Stangensteuerung (cam → pushrod → trigger)
export function buildFokker({ gun } = {}) {
  const P = { g: new THREE.Group() }; const g = P.g; g.name = "fokker"; const skin = linen("#d6cba3");
  const body = fuselage([[2.55, 0.86, 0.86, 0.0, 0.1], [2.25, 0.86, 0.9, 0.02, 0.1], [1.4, 0.82, 0.92, 0.05, 0.05], [0.2, 0.78, 0.92, 0.08, 0.05], [-0.8, 0.7, 0.82, 0.1, 0.1], [-2.2, 0.4, 0.5, 0.18, 0.15], [-3.6, 0.1, 0.18, 0.28, 0.2], [-3.95, 0.04, 0.12, 0.3, 0.2]], skin); g.add(body);
  // horseshoe cowl (open at the bottom), engine-turned aluminium
  const cowl = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.47, 0.5, 40, 1, true, Math.PI * 0.18, Math.PI * 1.64).rotateX(Math.PI / 2).rotateZ(Math.PI / 2), MAT.aluSwirl); cowl.position.set(0, 0.0, 2.65); cowl.material.side = THREE.DoubleSide; g.add(cowl);
  const fw = new THREE.Mesh(new THREE.CylinderGeometry(0.47, 0.47, 0.02, 40).rotateX(Math.PI / 2), MAT.alu); fw.position.set(0, 0, 2.42); g.add(fw);
  P.engine = buildRotary(); P.engine.position.set(0, 0, 2.62); g.add(P.engine);
  P.prop = buildProp(2.6); P.prop.position.set(0, 0, 3.0); g.add(P.prop); P.disc = propDisc(1.3); P.disc.position.set(0, 0, 3.0); g.add(P.disc);
  // shoulder wing, wing-warping (no ailerons), rib tapes
  const wm = linen("#d2c79f"); P.wingL = wing(0.38, 4.75, 1.88, wm, 0.08); P.wingR = wing(-0.38, -4.75, 1.88, wm, 0.08); [P.wingL, P.wingR].forEach((w) => { w.position.set(0, 0.42, 0.95); g.add(w); });
  // cabane pyramid above the cockpit and the kingpost below, with the warping/flying wires to the wing spars
  const top = V(0, 1.42, 0.55), bot = V(0, -0.95, 0.75);
  [[0.36, 0.42, 1.25], [-0.36, 0.42, 1.25], [0.36, 0.42, 0.1], [-0.36, 0.42, 0.1]].forEach(([x, y, z]) => g.add(tube(V(x, y, z), top, 0.016)));
  for (const s of [1, -1]) for (const x of [1.9, 3.5]) for (const z of [1.45, 0.45]) { g.add(wire(top, V(s * x, 0.46, z))); g.add(wire(bot, V(s * x, 0.4, z))); }
  // undercarriage: steel-tube V struts, axle, wheels with linen covers
  for (const s of [1, -1]) { g.add(tube(V(s * 0.38, -0.42, 1.55), V(s * 0.85, -1.35, 1.35), 0.02)); g.add(tube(V(s * 0.38, -0.42, 0.6), V(s * 0.85, -1.35, 1.35), 0.02)); const wh = wheel(0.34, linen("#cfc39a", false)); wh.position.set(s * 0.95, -1.35, 1.35); g.add(wh); }
  g.add(tube(V(0.95, -1.35, 1.35), V(-0.95, -1.35, 1.35), 0.025));
  const skid = tube(V(0, -0.15, -3.3), V(0, -0.45, -3.55), 0.015, MAT.wood); g.add(skid);
  // comma rudder + all-moving elevators (no fixed fin or stabiliser)
  P.rudder = commaRudder(linen("#e9e4d6", false)); P.rudder.position.set(0, 0.12, -3.85); g.add(P.rudder);
  P.elev = elevator(linen("#d2c79f"), 3.1, 0.95); P.elev.position.set(0, 0.28, -3.0); g.add(P.elev);
  // cockpit: leather-rimmed opening, a seat, the control column with the gun's trigger lever
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.33, 0.035, 10, 28), MAT.leather); rim.scale.set(1, 1.35, 1); rim.rotation.x = Math.PI / 2; rim.position.set(0, 0.52, -0.25); g.add(rim);
  const hole = new THREE.Mesh(new THREE.CircleGeometry(0.33, 28), MAT.black); hole.scale.set(1, 1.35, 1); hole.rotation.x = -Math.PI / 2; hole.position.set(0, 0.515, -0.25); g.add(hole);
  P.seat = V(0, -0.05, -0.35);
  // markings: black Eisernes Kreuz on white, wings top + bottom, fuselage sides, rudder
  for (const s of [1, -1]) { for (const y of [0.53, 0.33]) { const c = crossPattee(1.25); c.rotation.x = -Math.PI / 2 * (y > 0.4 ? 1 : -1); c.position.set(s * 3.7, y, 0.95); g.add(c); }
    const c2 = crossPattee(0.62); c2.rotation.y = s * Math.PI / 2; c2.position.set(s * 0.215, 0.24, -2.4); g.add(c2); }
  for (const s of [1, -1]) { const c3 = crossPattee(0.6); c3.rotation.y = s * Math.PI / 2; c3.position.set(s * 0.04, 0.55, -4.35); g.add(c3); }
  // the gun: on the deck right of centre (pilot's right = −x), muzzle just behind the propeller arc
  P.gunMount = new THREE.Group(); P.gunMount.position.set(-0.17, 0.6, 0.85); g.add(P.gunMount); if (gun) P.gunMount.add(gun);
  // the interrupter linkage (Stangensteuerung): a cam ring on the back of the engine, a follower, a pushrod running back along the
  // right side to the gun's trigger. Built here so the x-ray shots can show it (hidden under the fabric otherwise).
  P.sync = buildSync(); P.sync.position.set(0, 0, 2.38); g.add(P.sync);
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return P;
}
// the synchroniser: a 2-lobe cam disc that turns with the engine (one lobe per blade), a follower arm, a pushrod back to the trigger
export function buildSync() { const g = new THREE.Group(); g.name = "sync";
  const s = new THREE.Shape(); const N = 96; for (let i = 0; i <= N; i++) { const a = i / N * Math.PI * 2; const r = 0.085 + 0.025 * Math.pow(Math.max(0, Math.cos(2 * a)), 8); const x = Math.cos(a) * r, y = Math.sin(a) * r; i ? s.lineTo(x, y) : s.moveTo(x, y); }
  const hole = new THREE.Path(); hole.absarc(0, 0, 0.03, 0, Math.PI * 2, true); s.holes.push(hole);
  const cam = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 0.03, bevelEnabled: true, bevelThickness: 0.003, bevelSize: 0.003, bevelSegments: 1, curveSegments: 64 }).translate(0, 0, -0.015), new THREE.MeshStandardMaterial({ color: 0xb48c4a, metalness: 0.85, roughness: 0.3 })); cam.name = "cam"; g.add(cam);
  const fol = new THREE.Group(); fol.name = "follower"; fol.position.set(-0.13, 0.0, 0); g.add(fol);
  const roller = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.034, 16).rotateX(Math.PI / 2), MAT.steel); roller.position.set(0.0, 0, 0); fol.add(roller);
  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.018, 0.012), MAT.steel); arm.position.set(-0.05, 0, 0); fol.add(arm);
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 1.55, 8).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xd8b050, metalness: 0.85, roughness: 0.3, emissive: 0x000000 })); rod.name = "rod"; rod.position.set(-0.17, 0.5, -0.8); g.add(rod);
  const link = tube(V(-0.13, 0, 0), V(-0.17, 0.5, -0.03), 0.007); g.add(link);
  return g; }
// cam lift for the engine angle (rad, blade along +y at 0): the follower rises when a lobe passes, i.e. when the blades are clear of the gun line
export const camLift = (a) => Math.pow(Math.max(0, Math.cos(2 * (a - Math.PI / 2))), 8);

// ---------------------------------------------------------------- Morane-Saulnier Type L (1914–15): parasol wing, round cowl, Gnome rotary; Garros: a Hotchkiss on the deck + wedges
export function buildMorane({ gun, wedges = true } = {}) {
  const P = { g: new THREE.Group() }; const g = P.g; g.name = "morane"; const skin = linen("#d8cfb2");
  const body = fuselage([[2.3, 0.84, 0.84, 0.0, 0.05], [2.0, 0.84, 0.86, 0.0, 0.05], [0.8, 0.78, 0.86, 0.02, 0.05], [-0.4, 0.72, 0.8, 0.05, 0.05], [-2.0, 0.42, 0.5, 0.12, 0.1], [-3.5, 0.08, 0.16, 0.22, 0.15], [-3.8, 0.04, 0.1, 0.24, 0.15]], skin); g.add(body);
  const cowl = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.47, 0.5, 40, 1, true).rotateX(Math.PI / 2), MAT.aluSwirl); cowl.position.set(0, 0, 2.45); cowl.material.side = THREE.DoubleSide; g.add(cowl);
  const lip = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.025, 10, 40), MAT.alu); lip.position.set(0, 0, 2.7); g.add(lip);
  P.engine = buildRotary(); P.engine.position.set(0, 0, 2.42); g.add(P.engine);
  P.prop = buildProp(2.5, wedges); P.prop.position.set(0, 0, 2.86); g.add(P.prop); P.disc = propDisc(1.25); P.disc.position.set(0, 0, 2.86); g.add(P.disc);
  // the parasol: one wing on struts above the fuselage (11.2 m span)
  const wm = linen("#d6cdb0"); P.wingL = wing(0, 5.6, 1.8, wm, 0.08, 0.15); P.wingR = wing(0, -5.6, 1.8, wm, 0.08, 0.15); [P.wingL, P.wingR].forEach((w) => { w.position.set(0, 1.45, 0.75); g.add(w); });
  for (const s of [1, -1]) { g.add(tube(V(s * 0.36, 0.38, 1.6), V(s * 0.55, 1.42, 1.35), 0.018)); g.add(tube(V(s * 0.36, 0.38, 0.4), V(s * 0.55, 1.42, 0.35), 0.018));
    for (const x of [2.2, 4.0]) for (const z of [1.3, 0.3]) { g.add(wire(V(s * 0.38, -0.4, 0.9), V(s * x, 1.45, z))); g.add(wire(V(0, 2.3, 0.8), V(s * x, 1.5, z))); } }
  g.add(tube(V(0.3, 1.45, 0.8), V(0, 2.3, 0.8), 0.015)); g.add(tube(V(-0.3, 1.45, 0.8), V(0, 2.3, 0.8), 0.015));
  for (const s of [1, -1]) { g.add(tube(V(s * 0.36, -0.4, 1.5), V(s * 0.8, -1.3, 1.25), 0.02)); g.add(tube(V(s * 0.36, -0.4, 0.5), V(s * 0.8, -1.3, 1.25), 0.02)); const wh = wheel(0.33, MAT.steel); wh.position.set(s * 0.9, -1.3, 1.25); g.add(wh); }
  g.add(tube(V(0.9, -1.3, 1.25), V(-0.9, -1.3, 1.25), 0.025));
  P.rudder = commaRudder(linen("#e9e4d6", false), 1.15, 0.95); P.rudder.position.set(0, 0.1, -3.72); g.add(P.rudder);
  // French tricolour rudder (blue at the post)
  const tri = decal((c, w) => { ["#1d3c8f", "#f2f0e8", "#c4202a"].forEach((col, i) => { c.fillStyle = col; c.fillRect(i * w / 3, 0, w / 3 + 1, w); }); }, 1.0);
  for (const s of [1, -1]) { const t2 = tri.clone(); t2.rotation.y = s * Math.PI / 2; t2.position.set(s * 0.035, 0.45, -4.2); t2.scale.set(1, 1.1, 1); g.add(t2); }
  P.elev = elevator(linen("#d6cdb0"), 3.2, 1.0); P.elev.position.set(0, 0.22, -2.9); g.add(P.elev);
  for (const s of [1, -1]) { const r = roundelFR(1.3); r.rotation.x = Math.PI / 2; r.position.set(s * 4.2, 1.39, 0.75); g.add(r); const r2 = roundelFR(1.3); r2.rotation.x = -Math.PI / 2; r2.position.set(s * 4.2, 1.52, 0.75); g.add(r2); }
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.035, 10, 28), MAT.leather); rim.scale.set(1, 1.3, 1); rim.rotation.x = Math.PI / 2; rim.position.set(0, 0.47, -0.35); g.add(rim);
  const hole = new THREE.Mesh(new THREE.CircleGeometry(0.32, 28), MAT.black); hole.scale.set(1, 1.3, 1); hole.rotation.x = -Math.PI / 2; hole.position.set(0, 0.465, -0.35); g.add(hole);
  P.seat = V(0, -0.1, -0.45);
  P.gunMount = new THREE.Group(); P.gunMount.position.set(0, 0.55, 1.0); g.add(P.gunMount); if (gun) P.gunMount.add(gun);
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return P;
}

// ---------------------------------------------------------------- Hotchkiss M1909 (Garros's gun): air-cooled, finned barrel, strip feed — ~1.2 m, procedural
export function buildHotchkiss() { const g = new THREE.Group(); g.name = "hotchkiss";
  const recv = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.09, 0.42), MAT.dark); recv.position.z = -0.05; g.add(recv);
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.62, 12).rotateX(Math.PI / 2), MAT.dark); bar.position.set(0, 0.01, 0.47); g.add(bar);
  for (let i = 0; i < 26; i++) { const f = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.005, 16).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x8a6a3a, metalness: 0.9, roughness: 0.35 })); f.position.set(0, 0.01, 0.19 + i * 0.011); g.add(f); }
  const gas = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.6, 8).rotateX(Math.PI / 2), MAT.steel); gas.position.set(0, -0.025, 0.42); g.add(gas);
  const grip = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.12, 0.05), MAT.wood); grip.position.set(0, -0.09, -0.18); grip.rotation.x = 0.25; g.add(grip);
  const stock = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.09, 0.3), MAT.wood); stock.position.set(0, -0.03, -0.42); g.add(stock);
  const strip = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.004, 0.04), MAT.brass); strip.position.set(0.12, 0.03, -0.02); g.add(strip);
  for (let i = 0; i < 9; i++) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.0055, 0.0055, 0.035, 8).rotateX(Math.PI / 2), MAT.brass); c.position.set(0.04 + i * 0.022, 0.04, -0.02); g.add(c); }
  g.userData.muzzle = V(0, 0.01, 0.78); g.traverse((o) => { if (o.isMesh) o.castShadow = true; }); return g; }
