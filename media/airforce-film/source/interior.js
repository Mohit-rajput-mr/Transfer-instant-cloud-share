// Interior cut-away of the aircraft: command / comms room, medical suite (fold-out operating table), galley (2,000 meals).
import { THREE, V, pbr, paint, metal, sh, canvasTex, clamp, sm, lerp, rnd } from "./engine.js";
import { human } from "./stages.js";
const carpet = pbr({ color: 0x1a2f5a, roughness: 0.95 }), wall = pbr({ color: 0xe9e4d8, roughness: 0.8 }), wood = pbr({ color: 0x6b4a30, roughness: 0.5 }), steel = metal(0xc3c8ce, 0.35);
const box = (w, h, d, m, x, y, z, p) => { const b = sh(new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m)); b.position.set(x, y, z); (p || null)?.add(b); return b; };
export function interior() {
  const g = new THREE.Group(); const FL = -0.9;
  box(24, 0.12, 6.2, carpet, 0, FL, 0, g);
  box(24, 3.4, 0.12, wall, 0, FL + 1.7, -3.05, g); for (const z of [3.05]) box(24, 0.6, 0.12, wall, 0, FL + 0.3, z, g);
  box(0.12, 3.4, 6.2, wall, -12, FL + 1.7, 0, g);
  // partitions with door gaps
  for (const x of [-5.2, 0.0]) { box(0.14, 2.2, 2.0, wall, x, FL + 1.1, -2.1, g); box(0.14, 2.2, 2.0, wall, x, FL + 1.1, 2.1, g); box(0.14, 0.45, 2.2, wall, x, FL + 1.97, 0, g); }
  // ---- command / comms room: x -11..-5.2 ----
  const screens = [];
  for (let i = 0; i < 4; i++) { const z = -2.3 + i * 1.5, x = -9.3; box(1.1, 0.78, 1.2, pbr({ color: 0x2a2f38, roughness: 0.5 }), x, FL + 0.45, z, g);
    const tex = canvasTex(256, 160, (c, w, h) => { c.fillStyle = "#061018"; c.fillRect(0, 0, w, h); c.strokeStyle = "#39ff88"; c.lineWidth = 2; c.beginPath(); for (let k = 0; k < w; k += 3) { const y = h / 2 + Math.sin(k * 0.12 + i) * 22 * Math.sin(k * 0.03 + i * 2); k ? c.lineTo(k, y) : c.moveTo(k, y); } c.stroke(); c.fillStyle = "#7fd0ff"; c.font = "bold 16px monospace"; c.fillText(["SATCOM", "HF/UHF", "SECURE VOICE", "NAV COMMS"][i], 8, 20); });
    const sc = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.56), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false })); sc.position.set(x + 0.2, FL + 1.1, z); sc.rotation.y = Math.PI / 2 - 0.12; sc.rotation.order = "YXZ"; sc.rotation.x = -0.15; g.add(sc); screens.push(sc);
    box(0.6, 0.08, 0.6, pbr({ color: 0x20242b, roughness: 0.7 }), x - 0.95, FL + 0.55, z, g); box(0.1, 0.5, 0.1, steel, x - 0.95, FL + 0.28, z, g);
    const h = human([0x1d2c4a, 0x1d2c4a, 0x14161b, 0x2a2d35][i], { shirt: 0xe9edf2, hair: [0x2a1d14, 0x111, 0x7a5a2c, 0x201810][i], skin: [0xc89a7c, 0x8a5a3c, 0xe0b99a, 0xb88866][i] });
    h.position.set(x - 0.95, FL + 0.08, z); h.rotation.y = 0; h.userData.hip.position.y = 0.6; h.userData.legs.forEach((l) => { l.a.rotation.z = 1.5; l.b.rotation.z = -1.5; }); h.userData.arms.forEach((a) => { a.a.rotation.z = 0.9; a.b.rotation.z = 0.5; }); h.scale.setScalar(1); g.add(h);
    const hs = box(0.05, 0.05, 0.22, pbr({ color: 0x111 }), x - 0.9, FL + 1.55, z, g); }
  // ---- medical suite: x -5.2..0 : wall hung fold-out table, lamp, doctor ----
  const hinge = new THREE.Group(); hinge.position.set(-2.6, FL + 0.55, -2.85); g.add(hinge);
  const top = box(2.0, 0.09, 0.82, steel, 0, 0.045, 0.41, hinge); top.position.set(0, 0.045, 0.41);
  const pad = box(1.9, 0.07, 0.72, pbr({ color: 0x3aa3a0, roughness: 0.6 }), 0, 0.11, 0.41, hinge); const legs = [-0.8, 0.8].map((x) => { const l = box(0.06, 0.55, 0.06, steel, x, -0.28, 0.75, hinge); return l; });
  const panel = { hinge, legs };
  box(0.1, 1.6, 0.1, steel, -3.6, FL + 0.9, 0.8, g); const lamp = new THREE.Mesh(new THREE.ConeGeometry(0.4, 0.3, 24, 1, true), pbr({ color: 0xf2f4f6, roughness: 0.3, side: THREE.DoubleSide })); lamp.position.set(-2.6, FL + 2.0, -1.9); lamp.rotation.x = Math.PI; g.add(lamp); const lt = new THREE.SpotLight(0xfff6e0, 60, 8, 0.7, 0.5); lt.position.set(-2.6, FL + 2.0, -1.9); lt.target.position.set(-2.6, FL, -2.2); g.add(lt, lt.target);
  const doc = human(0xf4f6f8, { shirt: 0xf4f6f8, hair: 0x201810 }); doc.position.set(-3.7, FL + 0.08, -1.0); doc.rotation.y = -0.6; doc.userData.stand(); g.add(doc);
  box(0.9, 0.9, 0.5, steel, -4.7, FL + 0.5, -2.7, g); box(0.5, 0.35, 0.4, pbr({ color: 0xdfe5ea }), -4.7, FL + 1.1, -2.7, g);
  // ---- galley: x 0..7: racks of meal boxes, instanced (2,000) ----
  const rackM = steel; for (let r = 0; r < 4; r++) { const x = 1.8 + r * 1.5; for (const z of [-2.6, 2.6]) { box(1.3, 2.2, 0.5, pbr({ color: 0x9aa2ab, roughness: 0.5, metalness: 0.8 }), x, FL + 1.1, z, g); } }
  const meals = new THREE.InstancedMesh(new THREE.BoxGeometry(0.34, 0.12, 0.26), pbr({ color: 0xf6f3ea, roughness: 0.6 }), 2000); meals.castShadow = true; meals.frustumCulled = false;
  const m4 = new THREE.Matrix4(); let n = 0; const slots = [];
  for (let r = 0; r < 4; r++) for (const z of [-2.62, 2.62]) for (let row = 0; row < 14; row++) for (let cx = 0; cx < 3; cx++) for (let dz = 0; dz < 6; dz++) { if (slots.length >= 2000) break; slots.push([1.8 + r * 1.5 - 0.45 + cx * 0.4, FL + 0.18 + row * 0.15, z + (z < 0 ? 0.16 : -0.16) + (dz % 2 ? 0 : 0)]); }
  while (slots.length < 2000) slots.push([3 + rnd() * 5, FL + 0.1, (rnd() - 0.5) * 4]);
  const place = (cnt) => { for (let i = 0; i < 2000; i++) { const s = slots[i]; m4.makeScale(i < cnt ? 1 : 0.0001, i < cnt ? 1 : 0.0001, i < cnt ? 1 : 0.0001).setPosition(s[0], s[1], s[2]); meals.setMatrixAt(i, m4); } meals.instanceMatrix.needsUpdate = true; };
  place(0); g.add(meals);
  const cook = human(0xf1f1f1, { shirt: 0xf1f1f1, hair: 0x2a1d14 }); cook.position.set(2.2, FL + 0.08, 0.4); cook.rotation.y = 2.4; cook.userData.stand(); g.add(cook);
  const warm = new THREE.PointLight(0xffe6c0, 28, 14); warm.position.set(-6, 1.4, 0); g.add(warm); const warm2 = warm.clone(); warm2.position.set(2, 1.4, 0); g.add(warm2); const warm3 = warm.clone(); warm3.position.set(-2.6, 1.6, -1); g.add(warm3);
  return { g, screens, panel, meals, place, doc, cook, fold(a) { hinge.rotation.x = (1 - a) * (Math.PI / 2) * 0 - (1 - a) * 1.55; legs.forEach((l) => (l.scale.y = clamp(a * 3 - 1.2))); } };
}
