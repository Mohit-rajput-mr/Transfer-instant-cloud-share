// MECH: the hardware close-ups, all built to real proportions from real parts (metres):
//  SENSOR  — a coastal broadband seismometer on its concrete pier (body cut away: boom, brass mass, leaf spring, coil in a
//            magnet pot), and the recorder screen drawing the trace, the P pick, the one-second window and the first estimate.
//  SUBST   — a traction substation at dusk: lattice gantries (angle iron), porcelain post insulators, a vertical-break
//            disconnect switch whose blade swings open with an arc, a transformer with radiator fins, yard lights.
//  BOGIE   — UIC60 rail on slab track, a Shinkansen wheelset (real wheel profile, wheel-mounted brake discs + calipers),
//            axle boxes on coil springs, side frames, air springs, and JR East's L-shaped car guide under the axle box.
//  PANTO   — the roof: single-arm pantograph on insulators under the contact wire.
//  RELAY   — the undervoltage relay: coil, yoke, armature and contacts.
import { THREE, H, RoundedBoxGeometry } from "./kit/hd.js";
import { NOISE, phMat, skyDome, texL, gltf, V } from "./common.js";
const steel = H.metal(0x9aa0a8, 0.38), dark = H.metal(0x2c2f34, 0.45), galv = H.metal(0xb4b8bc, 0.55), brass = H.metal(0xc9a24a, 0.3);
const copper = H.metal(0xc06a3c, 0.32), porcelain = H.paint(0x6b3420, 0.22), rubber = H.matte(0x18191b, 0.7), grey = H.paint(0x8d949b, 0.5);
const PI = Math.PI;
const at = (m, x, y, z) => { m.position.set(x, y, z); return m; };
/** a lathe around Y from [r, y] pairs */
const lathe = (pts, seg = 64) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg);
/** porcelain post insulator: core + alternating big / small sheds (real creepage profile) */
function insulatorGeo(h, r = 0.06, n = 10) {
  const p = [[0.001, 0], [r * 1.5, 0], [r * 1.5, 0.05], [r, 0.07]];
  const step = (h - 0.16) / n;
  for (let i = 0; i < n; i++) { const y = 0.08 + i * step, R = i % 2 ? r * 2.0 : r * 2.6;
    p.push([r, y], [R, y + step * 0.32], [R * 0.97, y + step * 0.4], [r * 1.05, y + step * 0.55]); }
  p.push([r, h - 0.07], [r * 1.5, h - 0.05], [r * 1.5, h], [0.001, h]);
  return lathe(p, 40);
}
/** instanced straight members (angle iron, tubes) between point pairs */
const ANGLE = (() => { const s = new THREE.Shape(), a = 0.08, t = 0.008; s.moveTo(0, 0); s.lineTo(a, 0); s.lineTo(a, t); s.lineTo(t, t); s.lineTo(t, a); s.lineTo(0, a); s.lineTo(0, 0);
  const g = new THREE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false }); g.translate(-a / 3, -a / 3, 0); return g; })();
function members(list, geo, mat, parent, w = 1) {
  const m = new THREE.InstancedMesh(geo, mat, list.length), o = new THREE.Object3D();
  list.forEach(([a, b], i) => { o.position.copy(a); o.lookAt(b); o.scale.set(w, w, a.distanceTo(b)); o.updateMatrix(); m.setMatrixAt(i, o.matrix); });
  m.castShadow = m.receiveShadow = true; parent.add(m); return m;
}
const tubeBetween = (a, b, r, mat, seg = 12) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, a.distanceTo(b), seg), mat); m.position.copy(a).add(b).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(V(0, 1, 0), b.clone().sub(a).normalize()); m.castShadow = m.receiveShadow = true; return m; };
const glowTex = (() => { const c = document.createElement("canvas"); c.width = c.height = 128; const g = c.getContext("2d"); const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  r.addColorStop(0, "rgba(255,255,255,1)"); r.addColorStop(0.2, "rgba(255,255,255,0.8)"); r.addColorStop(0.5, "rgba(255,255,255,0.18)"); r.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = r; g.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c); })();
export const sprite = (color, s) => { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: new THREE.Color(color), toneMapped: false, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); m.scale.set(s, s, 1); return m; };
/** a spark shower: n additive streaks from a point, deterministic in time */
export function sparks(n, color = 0xffb050) {
  const g = new THREE.BufferGeometry(); const pos = new Float32Array(n * 6); g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  const m = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: new THREE.Color(color).multiplyScalar(4), toneMapped: false, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  m.frustumCulled = false;
  /** emit from p0, base velocity v0 (m/s), spread, at time t since start; life ~0.5 s */
  m.userData.update = (t, p0, v0, spread = 2.5, life = 0.45, gy = -9.8) => {
    for (let i = 0; i < n; i++) {
      const h = (k) => { const x = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return x - Math.floor(x); };
      const born = h(1) * 4.0; let age = ((t - born) % 4.0 + 4.0) % 4.0; age = (age % life);   // rolling emission
      const v = V(v0.x + (h(2) - 0.5) * spread, v0.y + h(3) * spread * 0.8, v0.z + (h(4) - 0.5) * spread);
      const a = V(p0.x + v.x * age, p0.y + v.y * age + 0.5 * gy * age * age, p0.z + v.z * age);
      const tail = 0.012 + age * 0.02; const b = a.clone().sub(v.clone().add(V(0, gy * age, 0)).multiplyScalar(tail));
      const alive = age < life * (0.5 + h(5) * 0.5) ? 1 : 0;
      if (!alive) { a.set(1e4, 1e4, 1e4); b.copy(a); }
      pos.set([a.x, a.y, a.z, b.x, b.y, b.z], i * 6);
    }
    g.attributes.position.needsUpdate = true;
  };
  return m;
}

// =====================================================================================================  SENSOR
export const SENSOR = new THREE.Group(); SENSOR.visible = false; H.scene.add(SENSOR);
export const sensU = { boom: 0 };
{
  // concrete pier poured on bedrock
  const pier = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.5, 1.0), phMat("concrete_floor_worn_001", [1.4, 1])); pier.position.y = 0.25; pier.castShadow = pier.receiveShadow = true; SENSOR.add(pier);
  // the cut: a quarter of the body removed so the mechanism shows
  const planes = [new THREE.Plane(V(-1, 0, 0), 0), new THREE.Plane(V(0, 0, -1), 0)];
  const cut = (m) => { m = H.cutaway(m, 0x6c7178); m.clippingPlanes = planes; m.clipIntersection = true; return m; };
  const S0 = new THREE.Group(); S0.position.set(0, 0.5, 0); SENSOR.add(S0);
  // base plate with three levelling feet (knurled screws) and a bubble level
  const plate = new THREE.Mesh(lathe([[0.001, 0.03], [0.2, 0.03], [0.205, 0.035], [0.205, 0.05], [0.2, 0.055], [0.001, 0.055]]), cut(H.metal(0x3a3d42, 0.4))); S0.add(plate);
  for (let i = 0; i < 3; i++) { const a = i * 2 * PI / 3 + 0.4; const f = new THREE.Group(); f.position.set(Math.cos(a) * 0.17, 0, Math.sin(a) * 0.17); S0.add(f);
    f.add(new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.04, 16).translate(0, 0.02, 0), steel));
    const k = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.018, 24).translate(0, 0.012, 0), dark); f.add(k);
    f.add(new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.024, 0.008, 24), steel)); }
  // the pressure housing: cylinder + dome, a carry handle, the connector
  const body = new THREE.Mesh(lathe([[0.001, 0.055], [0.175, 0.055], [0.175, 0.07], [0.168, 0.075], [0.168, 0.26], [0.172, 0.265], [0.172, 0.28], [0.16, 0.3], [0.12, 0.34], [0.06, 0.358], [0.001, 0.362]], 96), cut(H.metal(0x4a4e55, 0.42, { clearcoat: 0.4 })));
  body.castShadow = true; S0.add(body);
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.008, 12, 32, PI), steel); handle.position.y = 0.36; S0.add(handle);
  const conn = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.05, 24), steel); conn.rotation.z = PI / 2; conn.position.set(0.19, 0.12, 0); S0.add(conn);
  const cable = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(0.21, 0.12, 0), V(0.32, 0.1, 0.02), V(0.45, 0.02, 0.1), V(0.7, 0.005, 0.3)]), 40, 0.011, 10), rubber); S0.add(cable);
  // inside: frame post, the boom on a flexure hinge, the brass mass, the leaf spring, coil in a magnet pot
  const frame = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.17, 0.08), H.metal(0x8c9096, 0.35)); frame.position.set(-0.1, 0.145, 0); S0.add(frame);
  const BOOM = new THREE.Group(); BOOM.position.set(-0.085, 0.15, 0); S0.add(BOOM); sensU.BOOM = BOOM;
  BOOM.add(new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.012, 0.05).translate(0.085, 0, 0), H.metal(0xb7bcc2, 0.3)));
  const mass = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.05, 40), brass); mass.rotation.x = PI / 2; mass.position.set(0.13, 0, 0); BOOM.add(mass);
  const coil = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.03, 32), copper); coil.position.set(0.175, -0.025, 0); BOOM.add(coil);
  const pot = new THREE.Mesh(lathe([[0.001, 0.0], [0.03, 0.0], [0.03, 0.04], [0.025, 0.04], [0.025, 0.006], [0.001, 0.006]]), dark); pot.position.set(0.09, 0.07, 0); S0.add(pot);
  // the leaf spring: a thin curved strip from the frame top to the boom
  const spr = new THREE.Mesh(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(V(-0.1, 0.235, 0), V(0.02, 0.3, 0), V(0.035, 0.165, 0)), 40, 0.0025, 6), H.metal(0xd8dde2, 0.2)); S0.add(spr);
  sensU.spring = spr;
  // a brass plate on the pier
  const tag = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 0.09), new THREE.MeshStandardMaterial({ map: H.canvasTex(512, 144, (g, w, h) => { g.fillStyle = "#b08d3c"; g.fillRect(0, 0, w, h); g.fillStyle = "#3a2a0c"; g.font = "700 46px M"; g.fillText("COAST SEISMOMETER", 26, 62); g.font = "600 34px M"; g.fillText("OSHIKA  38.30°N 141.50°E", 26, 116); }), metalness: 0.6, roughness: 0.35 }));
  tag.position.set(0, 0.3, 0.502); SENSOR.add(tag);
}
// the recorder screen (a monitor in the vault hut): trace, P pick, 1 s window, estimate
export const SCREEN = new THREE.Group(); SCREEN.visible = false; H.scene.add(SCREEN);
const scrTex = H.canvasTex(1280, 800, () => {});
export const seis = (s) => {   // ground velocity at s seconds after the P arrival (arbitrary units)
  const n = Math.sin(s * 37.1) * 0.5 + Math.sin(s * 53.7 + 1) * 0.3 + Math.sin(s * 91.3 + 2) * 0.2;
  if (s < 0) return n * 0.04;
  const env = (1 - Math.exp(-s * 4)) * (0.45 + 0.25 * Math.sin(s * 3.1));
  return n * 0.04 + env * (Math.sin(s * 28 + Math.sin(s * 7) * 2) * 0.7 + Math.sin(s * 47 + 1.3) * 0.3);
};
/** draw the screen: now = seconds since P arrival; pick = 0..1 how far the pick / window / estimate are revealed */
export function drawScreen(now, pick, est) {
  const { g } = scrTex.userData, w = 1280, h = 800;
  g.fillStyle = "#06090d"; g.fillRect(0, 0, w, h);
  g.strokeStyle = "rgba(120,170,220,0.12)"; g.lineWidth = 2; for (let x = 0; x <= w; x += 80) { g.beginPath(); g.moveTo(x, 90); g.lineTo(x, h - 60); g.stroke(); } for (let y = 90; y <= h - 60; y += 80) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
  g.fillStyle = "#7fd8ff"; g.font = "700 34px M"; g.fillText("OSHIKA · UD · VEL", 30, 56); g.fillStyle = "#9aa6b2"; g.font = "600 28px M"; g.fillText("14:46:" + String(Math.max(0, Math.floor(now + 22))).padStart(2, "0") + " JST", w - 290, 56);
  // the trace scrolls: the right edge is 'now', 4 s on screen
  const span = 4, x0 = 40, x1 = w - 40, cy = 450, amp = 260;
  const sx = (s) => x0 + (x1 - x0) * (s - (now - span)) / span;
  g.strokeStyle = "#7dffb0"; g.lineWidth = 3; g.shadowColor = "#3dff8c"; g.shadowBlur = 12; g.beginPath();
  for (let i = 0; i <= 900; i++) { const s = now - span + (span * i) / 900; const y = cy - seis(s) * amp; i ? g.lineTo(sx(s), y) : g.moveTo(sx(s), y); } g.stroke(); g.shadowBlur = 0;
  if (pick > 0 && now > 0) {   // P pick line, the one-second window, the estimate
    const px = sx(0); g.globalAlpha = Math.min(1, pick * 3);
    g.strokeStyle = "#ff4a3a"; g.lineWidth = 4; g.beginPath(); g.moveTo(px, 110); g.lineTo(px, h - 70); g.stroke();
    g.fillStyle = "#ff4a3a"; g.font = "800 40px M"; g.fillText("P", px + 12, 140);
    const k = Math.min(1, Math.max(0, pick * 2 - 0.4)), qx = sx(Math.min(1, now) * k);
    g.fillStyle = "rgba(255,210,74,0.14)"; g.fillRect(px, 160, qx - px, h - 240);
    g.strokeStyle = "#ffd24a"; g.lineWidth = 3; g.beginPath(); g.moveTo(px, 180); g.lineTo(qx, 180); g.stroke();
    if (k > 0.95) { g.fillStyle = "#ffd24a"; g.font = "800 36px M"; g.fillText("1.0 s", (px + qx) / 2 - 46, 222); }
    g.globalAlpha = 1;
  }
  if (est > 0) {
    g.globalAlpha = Math.min(1, est * 2); g.fillStyle = "rgba(10,14,20,0.9)"; g.fillRect(w - 470, 640, 430, 130); g.strokeStyle = "#ffd24a"; g.lineWidth = 3; g.strokeRect(w - 470, 640, 430, 130);
    g.fillStyle = "#9aa6b2"; g.font = "700 28px M"; g.fillText("FIRST ESTIMATE", w - 445, 682);
    g.fillStyle = "#ffffff"; g.font = "900 64px M"; g.fillText("M 7.2", w - 445, 752);
    if (est > 0.6) { g.fillStyle = "#ff4a3a"; g.font = "800 30px M"; g.fillText("→ CUT POWER", w - 250, 752); }
    g.globalAlpha = 1;
  }
  scrTex.needsUpdate = true;
}
{
  const bez = new THREE.Mesh(new RoundedBoxGeometry(1.36, 0.88, 0.06, 3, 0.02), H.matte(0x15171a, 0.5)); SCREEN.add(bez);
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(1.28, 0.8), new THREE.MeshBasicMaterial({ map: scrTex, toneMapped: false })); scr.position.z = 0.031; SCREEN.add(scr);
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(1.28, 0.8), new THREE.MeshPhysicalMaterial({ color: 0x000000, roughness: 0.05, transparent: true, opacity: 0.18, clearcoat: 1 })); glass.position.z = 0.033; SCREEN.add(glass);
  SCREEN.position.y = 1.2;
}

// =====================================================================================================  SUBSTATION
export const SUBST = new THREE.Group(); SUBST.visible = false; H.scene.add(SUBST);
export const subU = { open: 0, live: 1, arc: 0, t: 0 };
{
  const gravel = phMat("gravel_floor", [80, 80], { color: 0xb8b4ac }); const gr = new THREE.Mesh(new THREE.PlaneGeometry(240, 240), gravel); gr.rotation.x = -PI / 2; gr.receiveShadow = true; SUBST.add(gr);
  const sky = skyDome(900, "belfast_sunset_puresky", 0.9); sky.rotation.y = 1.0; SUBST.add(sky);
  // concrete plinths + lattice gantries across the yard (x), every 14 m along z
  const conc = phMat("concrete_floor_worn_001", [1, 1], { color: 0xbdbab4 });
  const list = [];
  const column = (x, z, hgt) => { const s = 0.3, C = [[-s, -s], [s, -s], [s, s], [-s, s]];
    C.forEach(([a, b]) => list.push([V(x + a, 0.3, z + b), V(x + a * 0.6, hgt, z + b * 0.6)]));
    for (let y = 0.3, i = 0; y < hgt - 0.5; y += 0.9, i++) { const k = 1 - (y / hgt) * 0.4, k2 = 1 - ((y + 0.9) / hgt) * 0.4;
      for (let j = 0; j < 4; j++) { const [a, b] = C[j], [c, d] = C[(j + 1) % 4];
        list.push([V(x + a * k, y, z + b * k), V(x + c * k, y, z + d * k)]);
        list.push([V(x + (i % 2 ? a : c) * k, y, z + (i % 2 ? b : d) * k), V(x + (i % 2 ? c : a) * k2, y + 0.9, z + (i % 2 ? d : b) * k2)]); } } };
  const beam = (xa, xb, y, z) => { const s = 0.3; for (const [a, b] of [[-s, -s], [s, -s], [s, s], [-s, s]]) list.push([V(xa, y + a, z + b), V(xb, y + a, z + b)]);
    for (let x = xa, i = 0; x < xb - 0.1; x += 0.8, i++) { list.push([V(x, y - s, z - s), V(x + 0.8, y + s, z - s)]); list.push([V(x, y - s, z + s), V(x + 0.8, y + s, z + s)]); list.push([V(x, i % 2 ? y - s : y + s, z - s), V(x, i % 2 ? y - s : y + s, z + s)]); } };
  for (const z of [-26, -12, 2]) { column(-9, z, 10); column(9, z, 10); beam(-9, 9, 9.7, z);
    for (const x of [-9, 9]) { const p = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.3, 1.2), conc); p.position.set(x, 0.15, z); p.receiveShadow = true; SUBST.add(p); } }
  members(list, ANGLE, galv, SUBST);
  // hanging insulator strings + the busbars / feeders between gantries (live: a faint corona glow)
  const busM = new THREE.MeshStandardMaterial({ color: 0x8f8a82, metalness: 0.8, roughness: 0.4 });
  const liveM = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.5, 0.75, 1.0), toneMapped: false, transparent: true, opacity: 0.0, blending: THREE.AdditiveBlending, depthWrite: false });
  subU.liveM = liveM;
  for (const x of [-4, 0, 4]) {
    const pts = []; for (let z = -26; z <= 2; z += 0.5) { const local = ((z + 26) % 14) / 14; pts.push(V(x, 8.2 - Math.sin(local * PI) * 0.45, z)); }
    const c = new THREE.CatmullRomCurve3(pts); SUBST.add(new THREE.Mesh(new THREE.TubeGeometry(c, 160, 0.025, 8), busM));
    SUBST.add(new THREE.Mesh(new THREE.TubeGeometry(c, 160, 0.09, 8), liveM));
    for (const z of [-26, -12, 2]) { const ins = new THREE.Mesh(insulatorGeo(1.2, 0.04, 8), porcelain); ins.rotation.x = PI; ins.position.set(x, 9.4, z); SUBST.add(ins); }
  }
  // the transformer: tank, radiator banks, three bushings, conservator
  const TX = new THREE.Group(); TX.position.set(-5.5, 0, -9); SUBST.add(TX);
  const txM = H.paint(0x7f878d, 0.55);
  const pad = new THREE.Mesh(new THREE.BoxGeometry(6, 0.4, 4.4), conc); pad.position.y = 0.2; pad.receiveShadow = true; TX.add(pad);
  const tank = new THREE.Mesh(new RoundedBoxGeometry(3.4, 2.8, 2.2, 3, 0.08), txM); tank.position.y = 1.8; tank.castShadow = tank.receiveShadow = true; TX.add(tank);
  const fin = new THREE.BoxGeometry(0.03, 2.2, 0.5); const fins = new THREE.InstancedMesh(fin, txM, 48); const o = new THREE.Object3D(); let k = 0;
  for (const s of [-1, 1]) for (let i = 0; i < 24; i++) { o.position.set(-1.45 + i * 0.125, 1.75, s * 1.38); o.updateMatrix(); fins.setMatrixAt(k++, o.matrix); }
  fins.castShadow = true; TX.add(fins);
  for (let i = 0; i < 3; i++) { const b = new THREE.Mesh(insulatorGeo(1.3, 0.07, 9), porcelain); b.position.set(-1 + i, 3.2, 0.3); TX.add(b); }
  const cons = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 2.6, 32), txM); cons.rotation.z = PI / 2; cons.position.set(0, 3.9, -0.8); TX.add(cons);
  TX.add(tubeBetween(V(-1.2, 3.6, -0.8), V(-1.2, 3.2, -0.8), 0.05, txM), tubeBetween(V(1.2, 3.6, -0.8), V(1.2, 3.2, -0.8), 0.05, txM));
  // the disconnect switch (vertical break): steel stand, two post insulators 2.4 m apart, the copper blade hinged at A
  const DS = new THREE.Group(); DS.position.set(2.5, 0, -4); SUBST.add(DS); subU.DS = DS;
  const st = []; for (const x of [-1.6, 1.6]) for (const z of [-0.3, 0.3]) st.push([V(x, 0.3, z), V(x, 3.0, z)]);
  st.push([V(-1.6, 3.0, -0.3), V(1.6, 3.0, -0.3)], [V(-1.6, 3.0, 0.3), V(1.6, 3.0, 0.3)], [V(-1.6, 1.6, -0.3), V(1.6, 1.6, -0.3)], [V(-1.6, 1.6, 0.3), V(1.6, 1.6, 0.3)]);
  for (const x of [-1.6, 1.6]) st.push([V(x, 0.3, -0.3), V(x, 1.6, 0.3)], [V(x, 1.6, -0.3), V(x, 3.0, 0.3)]);
  members(st, ANGLE, galv, DS, 1.2);
  for (const x of [-1.6, 1.6]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.3, 1.0), conc); p.position.set(x, 0.15, 0); DS.add(p); }
  const ch = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.16, 0.3), galv); ch.position.y = 3.08; DS.add(ch);
  for (const x of [-1.2, 1.2]) { const ins = new THREE.Mesh(insulatorGeo(1.6, 0.075, 11), porcelain); ins.position.set(x, 3.16, 0); ins.castShadow = true; DS.add(ins);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.12, 0.22), H.metal(0x9c9a94, 0.35)); cap.position.set(x, 4.82, 0); DS.add(cap); }
  // fixed jaw contact at B
  const jaw = new THREE.Group(); jaw.position.set(1.2, 4.95, 0); DS.add(jaw);
  for (const z of [-0.06, 0.06]) { const f = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.16, 0.02), copper); f.position.set(-0.05, 0.05, z); jaw.add(f); }
  // the blade
  const blade = new THREE.Group(); blade.position.set(-1.2, 4.98, 0); DS.add(blade); subU.blade = blade;
  blade.add(tubeBetween(V(0, 0, 0), V(2.3, 0, 0), 0.04, copper, 20));
  const hinge = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.2, 24), H.metal(0x9c9a94, 0.35)); hinge.rotation.x = PI / 2; DS.add(hinge); hinge.position.set(-1.2, 4.98, 0);
  const tip = new THREE.Mesh(new THREE.SphereGeometry(0.06, 20, 14), copper); tip.position.x = 2.32; blade.add(tip);
  // operating rod down to the motor box
  DS.add(tubeBetween(V(-1.45, 0.9, 0.4), V(-1.45, 3.0, 0.4), 0.03, galv));
  const mb = new THREE.Mesh(new RoundedBoxGeometry(0.5, 0.7, 0.35, 2, 0.03), grey); mb.position.set(-1.45, 0.9, 0.55); DS.add(mb);
  // the arc between the blade tip and the jaw (a jagged glowing path) + its light
  const arcM = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.75, 0.85, 1).multiplyScalar(5), toneMapped: false, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
  const arc = new THREE.Mesh(new THREE.BufferGeometry(), arcM); DS.add(arc); subU.arcMesh = arc;
  const arcGlow = sprite(0x9fc4ff, 2.2); DS.add(arcGlow); subU.arcGlow = arcGlow;
  const arcLight = new THREE.PointLight(0x9fc4ff, 0, 30, 2); DS.add(arcLight); subU.arcLight = arcLight;
  subU.arcAt = (t, on) => {   // rebuild the arc path from the tip to the jaw
    const tipW = V(2.32, 0, 0).applyEuler(blade.rotation).add(blade.position), j = V(1.2, 4.98, 0);
    const pts = []; for (let i = 0; i <= 12; i++) { const k = i / 12, p = tipW.clone().lerp(j, k); const w = Math.sin(k * PI) * 0.12;
      p.x += Math.sin(i * 7.7 + t * 90) * w; p.y += Math.sin(i * 3.1 + t * 130) * w; p.z += Math.sin(i * 5.3 + t * 70) * w; pts.push(p); }
    arc.geometry.dispose(); arc.geometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 0.018, 6);
    arc.visible = on > 0; arcM.opacity = on; arcGlow.position.copy(tipW.clone().lerp(j, 0.5)); arcGlow.material.opacity = on; arcGlow.scale.setScalar(1.5 + on * 1.5 + Math.sin(t * 60) * 0.3);
    arcLight.position.copy(arcGlow.position); arcLight.intensity = on * 120 * (0.7 + 0.3 * Math.sin(t * 80));
  };
  // yard lights (lamp posts) that go dark with the power
  subU.lamps = [];
  const lamp = await gltf("street_lamp_01");
  for (const [x, z] of [[-11.5, -5], [11.5, -19], [-11.5, -21], [11.5, -2]]) { const l = lamp.clone(); l.position.set(x, 0, z); l.rotation.y = x < 0 ? PI / 2 : -PI / 2; SUBST.add(l);
    const box = new THREE.Box3().setFromObject(l); const head = V((box.min.x + box.max.x) / 2 + (x < 0 ? 0.8 : -0.8), box.max.y - 0.25, z);
    const s = sprite(0xffd9a0, 1.6); s.position.copy(head); SUBST.add(s);
    const pl = new THREE.PointLight(0xffc98a, 30, 22, 2); pl.position.copy(head); SUBST.add(pl); subU.lamps.push([s, pl]); }
  // a chain-link fence around the yard
  const fenceT = H.canvasTex(256, 256, (g, w, h) => { g.clearRect(0, 0, w, h); g.strokeStyle = "rgba(190,195,200,0.9)"; g.lineWidth = 6; for (let i = -w; i < w * 2; i += 64) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + h, h); g.stroke(); g.beginPath(); g.moveTo(i + h, 0); g.lineTo(i, h); g.stroke(); } });
  fenceT.wrapS = fenceT.wrapT = THREE.RepeatWrapping; fenceT.repeat.set(30, 1.2);
  const fence = new THREE.Mesh(new THREE.PlaneGeometry(60, 2.4), new THREE.MeshStandardMaterial({ map: fenceT, transparent: true, alphaTest: 0.3, side: THREE.DoubleSide, metalness: 0.6, roughness: 0.5 }));
  fence.position.set(0, 1.2, -34); SUBST.add(fence);
  subU.update = (t) => {
    blade.rotation.z = subU.open * PI * 0.47;
    subU.arcAt(t, subU.arc);
    liveM.opacity = 0.12 * subU.live * (0.85 + 0.15 * Math.sin(t * 40));
    for (const [s, pl] of subU.lamps) { s.material.opacity = subU.live; pl.intensity = 30 * subU.live; }
  };
}

// =====================================================================================================  BOGIE
export const BOGIE = new THREE.Group(); BOGIE.visible = false; H.scene.add(BOGIE);
export const bogU = { hot: 0, lift: 0, shift: 0, roll: 0, x: 0 };
export const GAUGE = 1.435, WR = 0.43, RAIL_TOP = 0.36;
{
  // slab track: precast slabs 4.95 m long with a 0.05 m gap, on a concrete roadbed; rails on fastenings every 0.625 m
  const slabM = phMat("concrete_floor_worn_001", [2, 1], { color: 0xc9c6c0 });
  const bed = new THREE.Mesh(new THREE.BoxGeometry(80, 0.3, 3.4), phMat("concrete_floor_worn_001", [30, 1], { color: 0xa8a59f })); bed.position.y = -0.15; bed.receiveShadow = true; BOGIE.add(bed);
  for (let i = -8; i <= 8; i++) { const s = new THREE.Mesh(new THREE.BoxGeometry(4.95, 0.19, 2.34), slabM); s.position.set(i * 5, 0.095, 0); s.castShadow = s.receiveShadow = true; BOGIE.add(s); }
  // UIC60 rail profile (172 mm tall, 72 mm head, 150 mm foot)
  const rs = new THREE.Shape(); const P = [[-0.075, 0], [0.075, 0], [0.075, 0.011], [0.01, 0.03], [0.0083, 0.04], [0.0083, 0.13], [0.036, 0.142], [0.036, 0.165], [0.03, 0.172], [-0.03, 0.172], [-0.036, 0.165], [-0.036, 0.142], [-0.0083, 0.13], [-0.0083, 0.04], [-0.01, 0.03], [-0.075, 0.011]];
  rs.moveTo(P[0][0], P[0][1]); P.slice(1).forEach(([x, y]) => rs.lineTo(x, y)); rs.lineTo(P[0][0], P[0][1]);
  const railG = new THREE.ExtrudeGeometry(rs, { depth: 80, bevelEnabled: false }); railG.translate(0, 0, -40); railG.rotateY(PI / 2);
  const railM = H.metal(0x8b8c8e, 0.42, { map: H.castTex(40) });
  const headM = H.metal(0xd8dadc, 0.18);
  const BASE = 0.19 + 0.0;   // rail seat on the slab (pad)
  for (const s of [-1, 1]) { const r = new THREE.Mesh(railG, railM); r.position.set(0, BASE, s * GAUGE / 2); r.castShadow = r.receiveShadow = true; BOGIE.add(r);
    const hd = new THREE.Mesh(new THREE.BoxGeometry(80, 0.002, 0.05), headM); hd.position.set(0, BASE + 0.1725, s * GAUGE / 2); BOGIE.add(hd); }
  // fastenings: base plate, two clips, bolts (instanced)
  const N = 128, bp = new THREE.InstancedMesh(new THREE.BoxGeometry(0.18, 0.02, 0.36), dark, N * 2), clip = new THREE.InstancedMesh(new THREE.TorusGeometry(0.03, 0.008, 8, 16, PI), H.metal(0x3d4a3a, 0.5), N * 4), bolt = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.018, 0.018, 0.04, 6), steel, N * 4);
  const o = new THREE.Object3D(); let a = 0, b = 0, c = 0;
  for (let i = 0; i < N; i++) { const x = -40 + i * 0.625; for (const s of [-1, 1]) { const z = s * GAUGE / 2;
    o.position.set(x, BASE - 0.005, z); o.rotation.set(0, 0, 0); o.scale.set(1, 1, 1); o.updateMatrix(); bp.setMatrixAt(a++, o.matrix);
    for (const d of [-1, 1]) { o.position.set(x, BASE + 0.03, z + d * 0.095); o.rotation.set(0, d > 0 ? 0 : PI, 0); o.rotation.x = 0; o.updateMatrix(); clip.setMatrixAt(b++, o.matrix);
      o.position.set(x, BASE + 0.02, z + d * 0.15); o.rotation.set(0, 0, 0); o.updateMatrix(); bolt.setMatrixAt(c++, o.matrix); } } }
  for (const m of [bp, clip, bolt]) { m.castShadow = m.receiveShadow = true; BOGIE.add(m); }
  bogU.railTopY = BASE + 0.172;
}
// the bogie itself (moves along x with bogU.x)
export const BG = new THREE.Group(); BOGIE.add(BG);
export const WHEELS = [];
{
  const railTop = 0.19 + 0.172;
  // real wheel profile (radius 0.43 m, 135 mm rim width, flange 30 mm high, 1:40 tread cone), around the axle (z)
  const prof = [[0.08, 0.0], [0.27, 0.0], [0.33, 0.012], [0.40, 0.012], [0.4, -0.005], [WR + 0.03, -0.003], [WR + 0.032, 0.012], [WR + 0.02, 0.03], [WR + 0.002, 0.04], [WR, 0.06], [WR - 0.0034, 0.135], [WR - 0.012, 0.14], [0.4, 0.14], [0.36, 0.08], [0.2, 0.07], [0.12, 0.09], [0.1, 0.11], [0.08, 0.11]];
  const wheelG = lathe(prof, 96); wheelG.rotateX(PI / 2);
  const wheelM = H.metal(0x8f9399, 0.35), treadM = H.metal(0xe0e2e4, 0.16);
  const discG = lathe([[0.2, 0], [0.37, 0], [0.37, 0.028], [0.2, 0.028]], 96); discG.rotateX(PI / 2);
  const discM = new THREE.MeshPhysicalMaterial({ color: 0x6d7076, metalness: 1, roughness: 0.38, emissive: 0xff5a10, emissiveIntensity: 0 });
  // the rubbing band (where the pads bite) glows most: an emissive map
  discM.emissiveMap = H.canvasTex(256, 256, (g, w) => { const r = g.createRadialGradient(128, 128, 60, 128, 128, 128); r.addColorStop(0, "#000"); r.addColorStop(0.55, "#fff"); r.addColorStop(0.9, "#ffd"); r.addColorStop(1, "#555"); g.fillStyle = r; g.fillRect(0, 0, w, w); });
  bogU.discM = discM;
  const boltG = new THREE.CylinderGeometry(0.014, 0.014, 0.02, 6); boltG.rotateX(PI / 2);
  const caliperG = new RoundedBoxGeometry(0.22, 0.2, 0.17, 3, 0.03);
  for (const ax of [-1.25, 1.25]) {    // two wheelsets, 2.5 m wheelbase
    const WS = new THREE.Group(); WS.position.set(ax, railTop + WR - 0.0, 0); BG.add(WS); WHEELS.push(WS);
    const axle = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, 2.1, 40), H.metal(0x7c8086, 0.3)); axle.rotation.x = PI / 2; WS.add(axle);
    const spin = new THREE.Group(); WS.add(spin); WS.userData.spin = spin;
    for (const s of [-1, 1]) {
      const w = new THREE.Mesh(wheelG, wheelM); w.scale.z = s; w.position.z = s * (GAUGE / 2 - 0.07 + 0.0 + 0.0) + s * -0.0; w.position.z = s * 0.7175 - s * 0.075; w.castShadow = true; spin.add(w);
      // a bright worn band on the tread
      const tr = new THREE.Mesh(new THREE.CylinderGeometry(WR + 0.0005, WR + 0.0005, 0.06, 96, 1, true), treadM); tr.rotation.x = PI / 2; tr.position.z = s * 0.7175 + s * 0.0; spin.add(tr);
      // wheel-mounted discs both faces of the web, with their bolt ring
      for (const f of [-1, 1]) { const d = new THREE.Mesh(discG, discM); d.position.z = s * 0.7175 + f * 0.045 - 0.014; spin.add(d); }
      const bolts = new THREE.InstancedMesh(boltG, steel, 24); const o = new THREE.Object3D();
      for (let i = 0; i < 24; i++) { const a = (i / 24) * PI * 2; o.position.set(Math.cos(a) * 0.235, Math.sin(a) * 0.235, s * 0.7175 + s * 0.08); o.updateMatrix(); bolts.setMatrixAt(i, o.matrix); } spin.add(bolts);
      // caliper hugging the disc (behind the wheel, at 9 o'clock), its pads
      const cal = new THREE.Mesh(caliperG, H.paint(0x3a3d42, 0.5)); cal.position.set(-0.3, 0.05, s * 0.7175); cal.rotation.z = 0.2; WS.add(cal);
      // axle box outboard, with its end cap
      const box = new THREE.Mesh(new RoundedBoxGeometry(0.34, 0.3, 0.26, 3, 0.04), H.paint(0x2e3136, 0.5)); box.position.z = s * 1.0; box.castShadow = true; WS.add(box);
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.04, 32), steel); cap.rotation.x = PI / 2; cap.position.z = s * 1.14; WS.add(cap);
      // the L-shaped car guide under the axle box: a horizontal arm, then a leg down past the rail head, outside the rail
      const Ls = new THREE.Shape(); Ls.moveTo(0, 0); Ls.lineTo(0.2, 0); Ls.lineTo(0.2, -0.04); Ls.lineTo(0.045, -0.04); Ls.lineTo(0.045, -0.33); Ls.lineTo(0, -0.33); Ls.lineTo(0, 0);
      const Lg = new THREE.ExtrudeGeometry(Ls, { depth: 0.2, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.006, bevelSegments: 2 }); Lg.translate(0, 0, -0.1); Lg.rotateY(PI / 2);
      const L = new THREE.Mesh(Lg, H.paint(0xf2c230, 0.45)); L.scale.z = -s; L.position.set(0, -0.15, s * 0.84); L.castShadow = true; WS.add(L);
      WS.userData["L" + s] = L;
    }
  }
  // side frames (welded box beams with a dropped middle), transoms, coil springs, air springs, yaw dampers
  const sfS = new THREE.Shape(); sfS.moveTo(-1.65, 0.1); sfS.lineTo(-0.9, 0.1); sfS.quadraticCurveTo(-0.6, 0.1, -0.5, -0.12); sfS.lineTo(0.5, -0.12); sfS.quadraticCurveTo(0.6, 0.1, 0.9, 0.1); sfS.lineTo(1.65, 0.1); sfS.lineTo(1.65, 0.32); sfS.lineTo(0.9, 0.32); sfS.quadraticCurveTo(0.6, 0.32, 0.5, 0.12); sfS.lineTo(-0.5, 0.12); sfS.quadraticCurveTo(-0.6, 0.32, -0.9, 0.32); sfS.lineTo(-1.65, 0.32); sfS.lineTo(-1.65, 0.1);
  const sfG = new THREE.ExtrudeGeometry(sfS, { depth: 0.2, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 3, curveSegments: 16 }); sfG.translate(0, 0, -0.1);
  const frM = H.paint(0x24272b, 0.55);
  const top = railTop + WR;
  for (const s of [-1, 1]) { const f = new THREE.Mesh(sfG, frM); f.position.set(0, top + 0.18, s * 1.0); f.castShadow = f.receiveShadow = true; BG.add(f);
    // coil springs (two per axle box), real helices
    for (const ax of [-1.25, 1.25]) for (const dx of [-0.11, 0.11]) {
      const pts = []; for (let i = 0; i <= 240; i++) { const a = (i / 240) * PI * 2 * 5.5; pts.push(V(Math.cos(a) * 0.055, (i / 240) * 0.2, Math.sin(a) * 0.055)); }
      const sp = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 400, 0.011, 8), H.metal(0x2f5a8a, 0.4)); sp.position.set(ax + dx, top + 0.13, s * 1.0); BG.add(sp); }
    // air spring (rubber bellows) on the middle of the frame
    const as = new THREE.Mesh(lathe([[0.001, 0], [0.24, 0], [0.3, 0.06], [0.32, 0.12], [0.3, 0.18], [0.24, 0.22], [0.001, 0.22]], 48), rubber); as.position.set(0, top + 0.31, s * 1.0); BG.add(as);
    // yaw damper along the frame side
    BG.add(tubeBetween(V(-1.0, top + 0.42, s * 1.25), V(0.2, top + 0.42, s * 1.25), 0.045, H.metal(0x4a4e55, 0.4)), tubeBetween(V(0.2, top + 0.42, s * 1.25), V(0.9, top + 0.42, s * 1.25), 0.02, steel));
  }
  for (const x of [-0.3, 0.3]) { const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 2.0, 32), frM); tr.rotation.x = PI / 2; tr.position.set(x, top + 0.15, 0); tr.castShadow = true; BG.add(tr); }
  // traction motor (hung from the transom), gearbox on the axle
  const mot = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.6, 40), H.paint(0x3b3f45, 0.5)); mot.rotation.x = PI / 2; mot.position.set(-0.75, top - 0.05, 0.15); BG.add(mot);
  // the car body floor above (underframe + skirt edge), seen at the top of the close-ups
  const floor = new THREE.Mesh(new THREE.BoxGeometry(6, 0.18, 3.35), H.paint(0x3a3e44, 0.6)); floor.position.set(0, top + 1.0, 0); BG.add(floor);
  bogU.spark = [sparks(160, 0xffb048), sparks(160, 0xffc870)]; for (const s of bogU.spark) BOGIE.add(s);
  bogU.glow = [sprite(0xff8a30, 0.5), sprite(0xff8a30, 0.5)]; for (const s of bogU.glow) BOGIE.add(s);
  bogU.update = (t, speed) => {   // speed m/s; spins the wheels, places the bogie, lifts / shifts it for the derail beat
    BG.position.set(bogU.x, bogU.lift, bogU.shift); BG.rotation.x = bogU.roll;
    for (const W of WHEELS) W.userData.spin.rotation.z = -(t * speed) / WR;
    discM.emissiveIntensity = bogU.hot * 2.2; discM.emissive.setRGB(1, 0.25 + bogU.hot * 0.2, 0.05);
  };
}

// =====================================================================================================  PANTOGRAPH (roof)
export const PANTO = new THREE.Group(); PANTO.visible = false; H.scene.add(PANTO);
export const panU = { live: 1, up: 1, t: 0 };
{
  // roof: the car's upper body section (white roof, green band below), 20 m long
  const sec = new THREE.Shape(); sec.moveTo(-1.68, 0); sec.lineTo(-1.68, 0.5); sec.quadraticCurveTo(-1.6, 1.05, -0.9, 1.2); sec.quadraticCurveTo(0, 1.28, 0.9, 1.2); sec.quadraticCurveTo(1.6, 1.05, 1.68, 0.5); sec.lineTo(1.68, 0); sec.lineTo(-1.68, 0);
  const rg = new THREE.ExtrudeGeometry(sec, { depth: 20, bevelEnabled: false, curveSegments: 24 }); rg.translate(0, 0, -10); rg.rotateY(PI / 2);
  const roofM = new THREE.MeshPhysicalMaterial({ color: 0xeef0ee, roughness: 0.35, clearcoat: 0.8, clearcoatRoughness: 0.15 });
  roofM.onBeforeCompile = (sh) => { sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying float vY;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvY = position.y;");
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying float vY;").replace("#include <color_fragment>", "#include <color_fragment>\n diffuseColor.rgb = vY < 0.55 ? vec3(0.0,0.2,0.15) : (vY < 0.6 ? vec3(0.85,0.25,0.45) : diffuseColor.rgb);"); };
  const roof = new THREE.Mesh(rg, roofM); roof.receiveShadow = true; roof.visible = false; PANTO.add(roof); roof.position.y = 2.6;
  const RT = 2.6 + 1.27;
  // the pantograph: base frame on four post insulators, lower arm, upper arm (knee), pan head with carbon strip + horns
  const P0 = new THREE.Group(); P0.position.set(0, RT, 0); PANTO.add(P0);
  for (const [x, z] of [[-0.5, -0.4], [0.5, -0.4], [-0.5, 0.4], [0.5, 0.4]]) { const i = new THREE.Mesh(insulatorGeo(0.3, 0.035, 4), porcelain); i.position.set(x, 0, z); P0.add(i); }
  const base = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.06, 0.95), steel); base.position.y = 0.33; P0.add(base);
  const arm = new THREE.Group(); P0.add(arm); panU.arm = arm;
  panU.build = (up) => {   // geometry of the arms for a raise fraction
    arm.clear();
    const hingeA = V(-0.45, 0.4, 0), knee = V(0.9, 0.4 + 0.75 * up + 0.15, 0), headP = V(0.05, 0.4 + 1.6 * up + 0.2, 0);
    for (const z of [-0.12, 0.12]) arm.add(tubeBetween(hingeA.clone().setZ(z), knee.clone().setZ(z * 0.6), 0.03, galv));
    arm.add(tubeBetween(knee, headP, 0.025, galv), tubeBetween(knee.clone().setZ(0.05), headP.clone().setZ(0.15), 0.012, galv));
    const damp = tubeBetween(V(-0.2, 0.4, 0.2), knee.clone().lerp(hingeA, 0.5).setZ(0.2), 0.02, dark); arm.add(damp);
    const head = new THREE.Group(); head.position.copy(headP); arm.add(head);
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.05, 1.6), H.metal(0x6c7076, 0.35)); head.add(bar);
    const carbon = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.025, 1.2), H.matte(0x1d1d1f, 0.6)); carbon.position.y = 0.035; head.add(carbon);
    for (const s of [-1, 1]) { const horn = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.018, 10, 20, PI / 2), galv); horn.position.set(0, -0.08, s * 0.8); horn.rotation.y = PI / 2; horn.rotation.z = s > 0 ? 0 : PI / 2; head.add(horn); }
    panU.headY = RT + headP.y + 0.05;
  };
  panU.build(1);
  // the contact wire (stagger zig-zag) and messenger with droppers, every 50 m a mast is out of frame; wire slides across
  const wireM = H.metal(0xb87a4c, 0.35);
  panU.wireY = RT + 0.4 + 1.6 + 0.2 + 0.05 + 0.012;
  const wire = new THREE.Mesh(new THREE.CylinderGeometry(0.0075, 0.0075, 200, 12), wireM); wire.rotation.z = PI / 2; wire.position.y = panU.wireY; PANTO.add(wire); panU.wire = wire;
  const mess = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 200, 8), wireM); mess.rotation.z = PI / 2; mess.position.y = panU.wireY + 1.2; PANTO.add(mess);
  const drop = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.003, 0.003, 1.2, 6), wireM, 40); { const o = new THREE.Object3D(); for (let i = 0; i < 40; i++) { o.position.set(-100 + i * 5, panU.wireY + 0.6, 0); o.updateMatrix(); drop.setMatrixAt(i, o.matrix); } } PANTO.add(drop); panU.drop = drop;
  const liveM = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.55, 0.75, 1.0), toneMapped: false, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
  const live = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 200, 10), liveM); live.rotation.z = PI / 2; live.position.y = panU.wireY; PANTO.add(live); panU.liveM = liveM;
  panU.contact = sprite(0xbfd8ff, 0.35); PANTO.add(panU.contact);
  
  panU.update = (t, speed) => {
    const off = (t * speed) % 5; drop.position.x = -off; mess.position.x = 0;
    const st = Math.sin((t * speed) / 50 * PI) * 0.3; wire.position.z = st; live.position.z = st; mess.position.z = st * 0.5; drop.position.z = st * 0.9;
    liveM.opacity = 0.16 * panU.live * (0.8 + 0.2 * Math.sin(t * 50));
    panU.contact.position.set(0.05, panU.wireY, st); panU.contact.material.opacity = panU.live * (0.6 + 0.4 * Math.abs(Math.sin(t * 37))); panU.contact.scale.setScalar(0.25 + panU.live * 0.2);
  };
}

// =====================================================================================================  RELAY
export const RELAY = new THREE.Group(); RELAY.visible = false; H.scene.add(RELAY);
export const relU = { drop: 0, live: 1 };
{
  const back = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.36, 0.01), H.paint(0xd9d6cc, 0.5)); back.position.set(0, 0.18, -0.03); RELAY.add(back);
  // DIN rail + neighbouring relays for context
  const din = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.035, 0.008), galv); din.position.set(0, 0.06, -0.02); RELAY.add(din);
  // the yoke (L-shaped iron), the core with its wound coil, the armature hinged on the yoke edge, a return spring, contacts
  const ironM = H.metal(0x6e7177, 0.45);
  const yoke = new THREE.Group(); RELAY.add(yoke);
  yoke.add(at(new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.11, 0.05), ironM), -0.055, 0.135, 0.03));
  yoke.add(at(new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.012, 0.05), ironM), -0.016, 0.086, 0.03));
  const coil = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.075, 48), copper); coil.position.set(-0.005, 0.135, 0.03); yoke.add(coil);
  // the winding texture
  copper.map = H.canvasTex(64, 256, (g, w, h) => { for (let y = 0; y < h; y += 4) { g.fillStyle = y % 8 ? "#d48a5a" : "#8a4a26"; g.fillRect(0, y, w, 4); } }); copper.map.wrapS = copper.map.wrapT = THREE.RepeatWrapping; copper.map.repeat.set(1, 3);
  const flange = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.005, 48), H.matte(0x222222, 0.5)); flange.position.set(-0.005, 0.1, 0.03); yoke.add(flange);
  const fl2 = flange.clone(); fl2.position.y = 0.172; yoke.add(fl2);
  const core = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.012, 32), ironM); core.position.set(-0.005, 0.18, 0.03); yoke.add(core);
  const ARM = new THREE.Group(); ARM.position.set(-0.055, 0.19, 0.03); RELAY.add(ARM); relU.ARM = ARM;
  ARM.add(at(new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.006, 0.045), ironM), 0.05, 0.0, 0));
  const finger = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.003, 0.012), H.metal(0xd8b36a, 0.25)); finger.position.set(0.11, 0.0, 0); ARM.add(finger);
  const cont = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.003, 16), H.metal(0xe8e8ea, 0.15)); cont.position.set(0.125, -0.003, 0); ARM.add(cont);
  const fixed = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.003, 0.012), H.metal(0xd8b36a, 0.25)); fixed.position.set(0.085, 0.183, 0.03); RELAY.add(fixed);
  const fc = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.003, 16), H.metal(0xe8e8ea, 0.15)); fc.position.set(0.07, 0.186, 0.03); RELAY.add(fc);
  const post = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.1, 0.02), H.matte(0x2b2b2d, 0.5)); post.position.set(0.1, 0.14, 0.03); RELAY.add(post);
  // return spring from the armature to the base
  const spr = new THREE.Group(); RELAY.add(spr); relU.spr = spr;
  relU.update = () => {
    ARM.rotation.z = -relU.drop * 0.22;
    spr.clear(); const a = V(0.01, 0, 0).applyEuler(ARM.rotation).add(ARM.position), b = V(-0.045, 0.235, 0.03);
    const pts = []; for (let i = 0; i <= 160; i++) { const k = i / 160, p = a.clone().lerp(b, k); const ang = k * PI * 2 * 12; pts.push(p.add(V(Math.cos(ang) * 0.004, 0, Math.sin(ang) * 0.004))); }
    spr.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 200, 0.0012, 5), H.metal(0xc8ccd0, 0.25)));
  };
  relU.update();
  // a label
  const lab = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.04), new THREE.MeshStandardMaterial({ map: H.canvasTex(512, 128, (g, w, h) => { g.fillStyle = "#1a1c20"; g.fillRect(0, 0, w, h); g.fillStyle = "#f2f2f2"; g.font = "800 54px M"; g.fillText("UV RELAY  25 kV", 22, 82); }), roughness: 0.6 }));
  lab.position.set(-0.13, 0.3, -0.02); RELAY.add(lab);
  relU.glow = sprite(0xffa040, 0.04); relU.glow.position.set(0.07, 0.186, 0.035); RELAY.add(relU.glow);
}
