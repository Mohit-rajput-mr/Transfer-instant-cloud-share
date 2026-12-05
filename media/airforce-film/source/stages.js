// Stages: apron + landing gear + deployable airstair, people, lab (avionics / cable shield), interior cutaway, fuel tank.
import { THREE, V, pbr, paint, metal, sh, canvasTex, clamp, sm, lerp, rnd, fbm } from "./engine.js";

// ---------- people: capsule limbs, proper proportions (1.75-1.85 m), walk cycle driven by distance ----------
const cap = (r, l, m) => { const g = new THREE.CapsuleGeometry(r, l, 6, 14); const x = sh(new THREE.Mesh(g, m)); return x; };
export function human(suit = 0x14161b, o = {}) {
  const g = new THREE.Group(); const sk = pbr({ color: o.skin || 0xc89a7c, roughness: 0.6 }), su = pbr({ color: suit, roughness: 0.75 }), sh2 = pbr({ color: o.shirt ?? 0xf2f2f2, roughness: 0.7 });
  const H = o.h || 1.8, s = H / 1.8; const hip = new THREE.Group(); hip.position.y = 0.95 * s; g.add(hip);
  const torso = cap(0.17 * s, 0.38 * s, su); torso.position.y = 0.34 * s; hip.add(torso);
  const shirt = cap(0.075 * s, 0.1 * s, sh2); shirt.position.set(0.12 * s, 0.6 * s, 0); shirt.scale.set(0.5, 1, 1); hip.add(shirt);
  const head = sh(new THREE.Mesh(new THREE.SphereGeometry(0.105 * s, 20, 14), sk)); head.scale.set(0.95, 1.12, 1); head.position.y = 0.86 * s; hip.add(head);
  const hair = sh(new THREE.Mesh(new THREE.SphereGeometry(0.108 * s, 20, 14, 0, 6.3, 0, 1.45), pbr({ color: o.hair ?? 0x2a1d14, roughness: 0.8 }))); hair.position.copy(head.position); hair.scale.copy(head.scale); hair.rotation.x = -0.2; hip.add(hair);
  const limb = (up, lo, r, y, x, m1, m2) => { const a = new THREE.Group(); a.position.set(0, y, x); const u = cap(r, up - 2 * r, m1); u.position.y = -up / 2; a.add(u); const b = new THREE.Group(); b.position.y = -up; a.add(b); const l = cap(r * 0.85, lo - 2 * r * 0.85, m2); l.position.y = -lo / 2; b.add(l); return { a, b }; };
  const legs = [limb(0.44 * s, 0.44 * s, 0.075 * s, 0, 0.09 * s, su, su), limb(0.44 * s, 0.44 * s, 0.075 * s, 0, -0.09 * s, su, su)]; legs.forEach((l) => hip.add(l.a));
  const arms = [limb(0.3 * s, 0.28 * s, 0.05 * s, 0.62 * s, 0.22 * s, su, sk), limb(0.3 * s, 0.28 * s, 0.05 * s, 0.62 * s, -0.22 * s, su, sk)]; arms.forEach((a) => hip.add(a.a));
  const shoes = legs.map((l) => { const f = sh(new THREE.Mesh(new THREE.BoxGeometry(0.26 * s, 0.07 * s, 0.1 * s), pbr({ color: 0x0a0a0a, roughness: 0.4 }))); f.position.set(0.06 * s, -0.46 * s, 0); l.b.add(f); return f; });
  g.userData = { hip, legs, arms, walk(d, sp = 1) { const ph = d * 3.1 * sp; legs[0].a.rotation.z = Math.sin(ph) * 0.55; legs[1].a.rotation.z = -Math.sin(ph) * 0.55; legs[0].b.rotation.z = -Math.max(0, -Math.sin(ph)) * 0.9; legs[1].b.rotation.z = -Math.max(0, Math.sin(ph)) * 0.9; arms[0].a.rotation.z = -Math.sin(ph) * 0.45; arms[1].a.rotation.z = Math.sin(ph) * 0.45; arms[0].b.rotation.z = -0.25; arms[1].b.rotation.z = -0.25; hip.position.y = 0.95 * s + Math.abs(Math.cos(ph)) * 0.035 * s; }, stand() { this.walk(0); } };
  g.rotation.order = "YXZ"; return g;
}

// ---------- apron ----------
export function apron() {
  const g = new THREE.Group();
  const tex = canvasTex(1024, 1024, (c, w, h) => { c.fillStyle = "#6e7075"; c.fillRect(0, 0, w, h); for (let i = 0; i < 9000; i++) { const x = rnd() * w, y = rnd() * h, v = 90 + rnd() * 50; c.fillStyle = `rgba(${v},${v},${v + 4},0.25)`; c.fillRect(x, y, 2 + rnd() * 3, 2 + rnd() * 3); } c.strokeStyle = "rgba(20,20,22,0.35)"; c.lineWidth = 2; for (let i = 0; i < 6; i++) { c.beginPath(); c.moveTo(0, i * 200 + 20); c.lineTo(w, i * 200 + 20); c.moveTo(i * 200 + 40, 0); c.lineTo(i * 200 + 40, h); c.stroke(); } });
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(60, 60);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(900, 900), pbr({ map: tex, roughness: 0.92, metalness: 0 })); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; g.add(ground);
  const stripe = new THREE.Mesh(new THREE.PlaneGeometry(900, 0.45), new THREE.MeshStandardMaterial({ color: 0xe0b020, roughness: 0.6 })); stripe.rotation.x = -Math.PI / 2; stripe.position.set(0, 0.02, -26); g.add(stripe);
  const hangar = sh(new THREE.Mesh(new THREE.BoxGeometry(160, 24, 60), pbr({ color: 0xcfd2d6, roughness: 0.7 }))); hangar.position.set(-40, 12, -180); g.add(hangar);
  for (let i = 0; i < 6; i++) { const door = new THREE.Mesh(new THREE.BoxGeometry(22, 18, 0.5), pbr({ color: 0x4d5a6a, roughness: 0.6 })); door.position.set(-100 + i * 24, 9, -149.6); g.add(door); }
  const grass = new THREE.Mesh(new THREE.PlaneGeometry(2000, 600), pbr({ color: 0x4f6b3a, roughness: 1 })); grass.rotation.x = -Math.PI / 2; grass.position.set(0, -0.05, -700); g.add(grass);
  const tw = sh(new THREE.Mesh(new THREE.CylinderGeometry(3, 4, 30, 12), pbr({ color: 0xe8e8e8, roughness: 0.6 }))); tw.position.set(200, 15, -120); g.add(tw);
  const car = (x, z, ry) => { const c = new THREE.Group(); const body = sh(new THREE.Mesh(new THREE.BoxGeometry(5.2, 1.7, 2.1), paint(0x0b0c0f, { roughness: 0.25 }))); body.position.y = 1.25; c.add(body); const top = sh(new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.8, 1.9), paint(0x0b0c0f, { roughness: 0.2 }))); top.position.set(-0.2, 2.2, 0); c.add(top); for (const wx of [-1.7, 1.7]) for (const wz of [-1, 1]) { const w = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.3, 16), pbr({ color: 0x111, roughness: 0.8 }))); w.rotation.x = Math.PI / 2; w.position.set(wx, 0.45, wz * 0.95); c.add(w); } c.position.set(x, 0, z); c.rotation.y = ry; return c; };
  g.add(car(-30, 48, 0.3), car(-42, 55, 0.2), car(46, 52, -0.2));
  return g;
}
// ---------- landing gear: nose + body + wing bogies, tyres 1.2 m ----------
export function gear(plane, gy = -5.9) {
  const g = new THREE.Group(); const dark = pbr({ color: 0x15171a, roughness: 0.9 }), st = metal(0xb4bac1, 0.35);
  const tyre = (x, z) => { const w = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.58, 0.36, 24), dark)); w.rotation.x = Math.PI / 2; w.position.set(x, gy + 0.58, z); g.add(w); const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.38, 16), metal(0xc8ccd2, 0.4)); hub.rotation.x = Math.PI / 2; hub.position.copy(w.position); g.add(hub); };
  const strut = (x, z, top) => { const s = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, top - gy - 1, 12), st)); s.position.set(x, gy + 1 + (top - gy - 1) / 2, z); g.add(s); };
  const nx = 0.55 * 70.6 - 11; strut(nx, 0, -1.9); tyre(nx, -0.28); tyre(nx, 0.28);
  for (const z of [-5.6, 5.6]) { const bx = 0.55 * 70.6 - 0.45 * 70.6 - 0.45 * 70.6 + 14 - 6; strut(bx + 0.0, z, -2.8); for (const dx of [-0.9, 0.9, 2.0, 3.0].map((v) => v - 1.2)) for (const dz of [-0.28, 0.28]) tyre(bx + dx, z + dz); }
  for (const z of [-2.2, 2.2]) { const bx = -18; strut(bx, z, -2.9); for (const dx of [-0.9, 0.9]) for (const dz of [-0.28, 0.28]) tyre(bx + dx, z + dz); }
  plane.add(g); return g;
}
// ---------- aft belly airstair: door swings down, steps slide out along the incline (3 telescoping segments) ----------
export function airstair(plane) {
  const g = new THREE.Group(); const x0 = -16, y0 = -3.0, z0 = 0; g.position.set(x0, y0, z0); plane.add(g);
  const door = sh(new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.08, 1.9), paint(0xf4f6f8, { roughness: 0.45 }))); const hinge = new THREE.Group(); hinge.position.set(0.7, 0.0, 0); g.add(hinge); door.position.set(-0.75, 0, 0); hinge.add(door);
  const stair = new THREE.Group(); g.add(stair);
  const stepM = metal(0xb9bec5, 0.45), rail = metal(0xe3e6ea, 0.3), n = 14, steps = [], rails = [];
  for (let i = 0; i < n; i++) { const s = sh(new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.035, 1.25), stepM)); stair.add(s); steps.push(s); }
  for (const z of [-0.66, 0.66]) { const rl = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 1, 10), rail)); stair.add(rl); rails.push({ m: rl, z }); const ps = []; for (let i = 0; i < 5; i++) { const p = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.85, 8), rail)); stair.add(p); ps.push(p); } rails[rails.length - 1].ps = ps; }
  const RISE = 2.95, RUN = 4.1, api = { g, hinge, stair, steps, rail: rails, n,
    set(open, ext) { // open 0..1 door swings 0 -> ~ -90deg (hangs down); ext 0..1 steps spread along the incline
      hinge.rotation.z = open * 1.3; const stairOn = open > 0.1;
      for (let i = 0; i < n; i++) { const f = i / (n - 1), s = steps[i]; s.position.set(-0.8 - f * ext * RUN, -f * ext * RISE - 0.02, 0); s.visible = stairOn && (ext > 0.001 || i === 0); }
      rails.forEach((r2) => { const dx = -RUN * ext, dy = -RISE * ext, L = Math.hypot(dx, dy) + 0.001, m = r2.m; m.scale.set(1, L, 1); m.position.set(-0.8 + dx / 2, 0.92 + dy / 2, r2.z); m.rotation.z = Math.atan2(dy, dx) - Math.PI / 2; m.visible = stairOn && ext > 0.02; r2.ps.forEach((p, i) => { const f = i / 4; p.position.set(-0.8 + f * dx, 0.5 + f * dy, r2.z); p.visible = stairOn && ext > 0.02; }); });
    }, footPoint(f) { return stair.localToWorld(V(-0.8 - f * RUN, -f * RISE + 0.12, 0)); } };
  api.set(0, 0); return api;
}
