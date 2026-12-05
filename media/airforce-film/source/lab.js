// Lab stages (dark studio with blue grid): avionics box + cable under EMP, airframe wiring x-ray, shielded cable cutaway, fuel tank with slosh.
import { THREE, V, pbr, paint, metal, sh, canvasTex, clamp, sm, lerp, rnd } from "./engine.js";
import { fuselageGeo } from "./planes.js";

export function labFloor() {
  const g = new THREE.Group();
  const tex = canvasTex(512, 512, (c, w, h) => { c.fillStyle = "#0b1119"; c.fillRect(0, 0, w, h); c.strokeStyle = "#1f6fb5"; c.lineWidth = 3; c.strokeRect(0, 0, w, h); c.strokeStyle = "rgba(60,150,230,.35)"; c.lineWidth = 1.5; for (let i = 1; i < 4; i++) { c.beginPath(); c.moveTo(i * w / 4, 0); c.lineTo(i * w / 4, h); c.moveTo(0, i * h / 4); c.lineTo(w, i * h / 4); c.stroke(); } });
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(30, 30);
  const f = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), pbr({ map: tex, roughness: 0.35, metalness: 0.4 })); f.rotation.x = -Math.PI / 2; f.receiveShadow = true; g.add(f); return g;
}
// ---- avionics unit: ribbed case, open lid showing a PCB with a chip that can overheat ----
export function avionics() {
  const g = new THREE.Group(); const alu = metal(0x9ea5ad, 0.38);
  const body = sh(new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.55, 1.1), alu)); body.position.y = 0.28; g.add(body);
  for (let i = 0; i < 14; i++) { const fin = sh(new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.3, 1.12), alu)); fin.position.set(-0.78 + i * 0.12, 0.2, 0); g.add(fin); }
  const pcbTex = canvasTex(512, 512, (c, w, h) => { c.fillStyle = "#0e5a34"; c.fillRect(0, 0, w, h); c.strokeStyle = "#c9a54a"; c.lineWidth = 2; for (let i = 0; i < 60; i++) { c.beginPath(); let x = rnd() * w, y = rnd() * h; c.moveTo(x, y); for (let j = 0; j < 4; j++) { if (j % 2) y += (rnd() - 0.5) * 120; else x += (rnd() - 0.5) * 120; c.lineTo(x, y); } c.stroke(); } c.fillStyle = "#c9a54a"; for (let i = 0; i < 70; i++) c.fillRect(rnd() * w, rnd() * h, 6, 6); });
  const pcb = sh(new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.03, 0.9), pbr({ map: pcbTex, roughness: 0.5, metalness: 0.2 }))); pcb.position.y = 0.58; g.add(pcb);
  const chipM = pbr({ color: 0x111418, roughness: 0.4, metalness: 0.3, emissive: 0xff4a10, emissiveIntensity: 0 });
  const chip = sh(new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.05, 0.3), chipM)); chip.position.set(0.1, 0.63, 0); g.add(chip);
  const caps = []; for (let i = 0; i < 9; i++) { const c = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.12, 12), metal(0xc8cdd2, 0.4))); c.position.set(-0.55 + (i % 3) * 0.12, 0.65, -0.28 + Math.floor(i / 3) * 0.11); g.add(c); }
  const lid = sh(new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.04, 1.1), alu)); lid.position.set(-0.4, 1.25, -0.9); lid.rotation.x = 1.25; g.add(lid);
  const conn = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.3, 24), metal(0x6f7a52, 0.45))); conn.rotation.z = Math.PI / 2; conn.position.set(-1.0, 0.33, 0.3); g.add(conn);
  const leds = [0, 1, 2].map((i) => { const l = new THREE.Mesh(new THREE.SphereGeometry(0.025, 8, 6), new THREE.MeshBasicMaterial({ color: 0x3dff8c })); l.position.set(-0.3 + i * 0.12, 0.56, 0.56); g.add(l); return l; });
  return { g, chipM, chip, leds, conn };
}
// ---- cable: tube along a curve; unshielded (colour insulation) or shielded (outer braid + jacket cut away) ----
export function cableCurve(pts) { return new THREE.CatmullRomCurve3(pts.map((p) => V(...p))); }
export function wireTube(curve, r, color, rough = 0.5, metalness = 0) { return sh(new THREE.Mesh(new THREE.TubeGeometry(curve, 160, r, 10, false), pbr({ color, roughness: rough, metalness }))); }
export function braidTex() { const t = canvasTex(256, 256, (c, w, h) => { c.fillStyle = "#6f757c"; c.fillRect(0, 0, w, h); for (let i = -h; i < w + h; i += 12) { c.strokeStyle = "#d4d9df"; c.lineWidth = 3; c.beginPath(); c.moveTo(i, 0); c.lineTo(i + h, h); c.stroke(); c.strokeStyle = "#454a50"; c.beginPath(); c.moveTo(i + 6, 0); c.lineTo(i + 6 - h, h); c.stroke(); } }); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(60, 3); return t; }
// ---- fuel tank: wing-box cut, fuel with a real shallow-water slosh (1-D wave equation, damped), level falls as fuel burns ----
export function tank() {
  const g = new THREE.Group(); const glass = pbr({ color: 0x9fb8d0, roughness: 0.05, metalness: 0, transparent: true, opacity: 0.16, transmission: 0, depthWrite: false });
  const box = sh(new THREE.Mesh(new THREE.BoxGeometry(6, 1.6, 2.4), glass), false, false); box.position.y = 0.8; g.add(box);
  const frame = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(6, 1.6, 2.4)), new THREE.LineBasicMaterial({ color: 0x8fc7ff })); frame.position.y = 0.8; g.add(frame);
  for (const x of [-1.5, 0, 1.5]) { const rib = sh(new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.6, 2.4), pbr({ color: 0xb8bec6, roughness: 0.5, metalness: 0.6, transparent: true, opacity: 0.35 })), false, false); rib.position.set(x, 0.8, 0); g.add(rib); }
  const N = 48; const geo = new THREE.PlaneGeometry(5.9, 2.35, N, 8); geo.rotateX(-Math.PI / 2);
  const fm = pbr({ color: 0xd9a21a, roughness: 0.18, metalness: 0, transmission: 0, clearcoat: 1, transparent: true, opacity: 0.88 });
  const surf = new THREE.Mesh(geo, fm); g.add(surf);
  const body = new THREE.Mesh(new THREE.BoxGeometry(5.9, 1, 2.35), pbr({ color: 0xd9a21a, roughness: 0.3, transparent: true, opacity: 0.55 })); g.add(body);
  const h = new Float32Array(N + 1), v = new Float32Array(N + 1); let last = 0;
  return { g, surf, body, N, update(t, level, shake) { // level 0..1 of tank height; wave eq: h'' = c^2 h_xx - damping
      const dt = 1 / 30, steps = Math.max(1, Math.round((t - last) / dt)); last = t;
      for (let s = 0; s < Math.min(steps, 4); s++) { for (let i = 0; i <= N; i++) { const l = h[Math.max(0, i - 1)], r2 = h[Math.min(N, i + 1)]; v[i] += (l + r2 - 2 * h[i]) * 14 * dt - v[i] * 0.9 * dt; } v[Math.floor(N / 2)] += shake * 0.8 * Math.sin(t * 9); for (let i = 0; i <= N; i++) h[i] += v[i] * dt; h[0] = h[1]; h[N] = h[N - 1]; }
      const p = geo.attributes.position; for (let j = 0; j <= 8; j++) for (let i = 0; i <= N; i++) { const idx = j * (N + 1) + i; p.setY(idx, level * 1.5 + h[i] * 0.12); } p.needsUpdate = true; geo.computeVertexNormals();
      body.scale.y = Math.max(0.001, level * 1.5); body.position.y = (level * 1.5) / 2; body.scale.y = Math.max(0.001, level * 1.5 / 1); } };
}
