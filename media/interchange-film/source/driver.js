// The hero car: an SUV body (the same model as the traffic) with a real cabin inside — headliner and door trim (the body seen
// from inside), A/B pillars, a dashboard with an instrument hood and a centre screen, a three-spoke steering wheel —
// and the driver: a Microsoft Rocketbox avatar (MIT) seated at the wheel, both hands gripping the rim.
// Hand contact (FILM_PROMPT): each hand is placed by two-bone IK, then measured against the wheel's own shape (a torus):
// the wrist moves out along the rim's radius until the palm rests on it, and each finger wraps joint by joint (base, middle,
// tip), every joint bisected until the rest of the finger just touches the rim — skin on leather, never through it.
import { THREE, H } from "./kit/hd.js";
import { loadAvatar } from "./kit/humans.js";
import { TYPES, CARMATS } from "./cars.js";
const { V, clamp } = H;
const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _m = new THREE.Matrix4(), _v = new THREE.Vector3(), _inv = new THREE.Matrix4();

export const rootQ = (P) => P.root.getWorldQuaternion(new THREE.Quaternion());
function setWorldQ(b, wq) { const pq = b.parent.getWorldQuaternion(_q).invert(); b.quaternion.copy(pq.multiply(wq)); b.updateMatrixWorld(true); }
/** rotate a bone by Euler (x pitch, y yaw, z roll) in the BODY frame */
function rot(P, n, x = 0, y = 0, z = 0) { const b = P.bones[n]; if (!b) return; const rq = rootQ(P);
  const q = rq.clone().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z, "YXZ"))).multiply(rq.clone().invert());
  const pq = b.parent.getWorldQuaternion(_q).invert(); b.quaternion.copy(pq.multiply(q.multiply(b.getWorldQuaternion(_q2)))); b.updateMatrixWorld(true); }
function orientHand(P, sd, fingers, palm) {
  const x = fingers.clone().normalize(), y = palm.clone().addScaledVector(x, -palm.dot(x)).normalize(), z = x.clone().cross(y);
  _m.makeBasis(x, y, z); setWorldQ(P.bones[`Bip01 ${sd} Hand`], new THREE.Quaternion().setFromRotationMatrix(_m)); }

// ---------------------------------------------------------------- cabin (car frame: nose +x, y up, +z = right; driver on the left)
export const SEAT = { x: -0.4, y: 0.7, z: -0.4 };
export const WHEEL = { x: 0.02, y: 0.98, z: -0.4, R: 0.185, r: 0.0165, tilt: 0.42 };   // tilt: rim plane leans back from vertical (rad)
// fine grain for leather and soft-touch plastic (bump only: it catches the light like the real surface)
const grain = (n, k) => { const c = document.createElement("canvas"); c.width = c.height = n; const g = c.getContext("2d"), im = g.createImageData(n, n);
  for (let i = 0; i < n * n; i++) { const x = i % n, y = (i / n) | 0; const v = 128 + (Math.random() - 0.5) * k + 18 * Math.sin(x * 0.9 + Math.sin(y * 0.7) * 2) * Math.sin(y * 0.8 + Math.sin(x * 0.6) * 2) * (k / 90);
    im.data[i * 4] = im.data[i * 4 + 1] = im.data[i * 4 + 2] = v; im.data[i * 4 + 3] = 255; }
  g.putImageData(im, 0, 0); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };
const plasticG = grain(256, 60); plasticG.repeat.set(10, 10);
const plastic = new THREE.MeshStandardMaterial({ color: 0x18191c, roughness: 0.86, bumpMap: plasticG, bumpScale: 0.35 });
const soft = new THREE.MeshStandardMaterial({ color: 0x3a3a3c, roughness: 0.9, side: THREE.BackSide });
const leatherG = grain(256, 90); leatherG.repeat.set(24, 2);
const leather = new THREE.MeshStandardMaterial({ color: 0x19191b, roughness: 0.62, bumpMap: leatherG, bumpScale: 0.6 });
const satin = new THREE.MeshStandardMaterial({ color: 0x9aa0a6, roughness: 0.35, metalness: 0.8 });

const trimLike = () => new THREE.MeshStandardMaterial({ color: 0x7d8288, roughness: 0.32, metalness: 0.75 });
export function heroCar(scene, screenTex) {
  const T = TYPES.suv, G = new THREE.Group(); G.name = "hero";
  const paint = CARMATS.paintM.clone(); paint.color.set(0x2b4a7a);
  const BODY = hollow(T.body);
  for (const [g, m] of [[BODY, paint], [T.glass, CARMATS.glassM], [T.ty, CARMATS.tyreM], [T.rm, CARMATS.rimM], [T.hf, CARMATS.headM], [T.hr, CARMATS.tailM], [T.trim, CARMATS.trimM]]) { const o = new THREE.Mesh(g, m); o.castShadow = true; G.add(o); }
  // inside: the body's inner faces as door trim + headliner, the glass seen from inside lightly tinted
  const inner = new THREE.Mesh(BODY, soft); inner.scale.set(0.985, 0.99, 0.97); G.add(inner);
  const gin = new THREE.Mesh(T.glass, new THREE.MeshStandardMaterial({ color: 0x1a2a30, transparent: true, opacity: 0.12, roughness: 0.05, side: THREE.BackSide, depthWrite: false })); G.add(gin);
  // pillars: A along the windscreen edges, B behind the front doors
  const bar = (a, b, w, d) => { const m = new THREE.Mesh(new THREE.BoxGeometry(a.distanceTo(b), w, d), plastic); m.position.copy(a).add(b).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(V(1, 0, 0), b.clone().sub(a).normalize()); G.add(m); return m; };
  for (const s of [-1, 1]) { bar(V(1.0, 1.1, s * 0.84), V(0.28, 1.66, s * 0.8), 0.07, 0.1); bar(V(-0.62, 1.1, s * 0.87), V(-0.62, 1.68, s * 0.83), 0.12, 0.06); }
  bar(V(0.3, 1.64, -0.8), V(0.3, 1.64, 0.8), 0.06, 0.12);   // windscreen header
  for (const s of [-1, 1]) { bar(V(0.95, 1.09, s * 0.86), V(-1.9, 1.13, s * 0.86), 0.06, 0.12);   // door tops (window ledge)
    const card = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.62, 0.03), soft.clone()); card.material.side = THREE.FrontSide; card.material.color.set(0x2c2c2e); card.position.set(-0.45, 0.78, s * 0.84); G.add(card); }
  const floor = new THREE.Mesh(new THREE.BoxGeometry(2.9, 0.04, 1.7), new THREE.MeshStandardMaterial({ color: 0x1b1b1d, roughness: 1 })); floor.position.set(-0.45, 0.4, 0); G.add(floor);
  // dashboard: a swept profile across the cabin, instrument hood in front of the driver
  const sh = new THREE.Shape(); [[1.02, 1.08], [0.7, 1.16], [0.38, 1.14], [0.3, 1.0], [0.36, 0.72], [0.9, 0.62]].forEach(([x, y], i) => (i ? sh.lineTo(x, y) : sh.moveTo(x, y))); sh.closePath();
  const dash = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: 1.62, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 3 }), plastic); dash.position.z = -0.81; dash.receiveShadow = true; G.add(dash);
  const hood = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.36, 16, 1, true, 0, Math.PI), plastic); hood.rotation.set(Math.PI / 2, 0, Math.PI / 2 + 0.25); hood.position.set(0.4, 1.12, WHEEL.z); hood.material = hood.material.clone(); hood.material.side = THREE.DoubleSide; G.add(hood);
  const cluster = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.11), new THREE.MeshBasicMaterial({ map: clusterTex(), toneMapped: false })); cluster.position.set(0.37, 1.1, WHEEL.z); cluster.rotation.y = -Math.PI / 2; cluster.rotateX(-0.25); G.add(cluster);
  // stitched seam along the dash top edge, and two air vents beside the screen
  const st = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.003, 1.5), new THREE.MeshStandardMaterial({ color: 0x5a5a5e, roughness: 0.7 })); st.position.set(0.69, 1.172, 0); G.add(st);
  for (const z of [-0.26, 0.3]) { const v = new THREE.Group(); const fr = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.07, 0.16), trimLike()); v.add(fr);
    for (let k = 0; k < 4; k++) { const sl = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.006, 0.15), new THREE.MeshStandardMaterial({ color: 0x0b0b0c, roughness: 0.6 })); sl.position.set(-0.004, -0.024 + k * 0.016, 0); v.add(sl); }
    v.position.set(0.41, 1.09, z); v.rotation.z = -0.28; G.add(v); }
  // centre screen
  const scr = new THREE.Group(); const bez = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.19, 0.3), plastic); scr.add(bez);
  const face = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 0.17), new THREE.MeshBasicMaterial({ map: screenTex, toneMapped: false })); face.position.x = -0.011; face.rotation.y = -Math.PI / 2; scr.add(face);
  scr.position.set(0.44, 1.2, 0.02); scr.rotation.z = -0.28; G.add(scr);
  // steering wheel: rim (leather), three spokes, hub, column into the dash
  const W = new THREE.Group(); W.position.set(WHEEL.x, WHEEL.y, WHEEL.z); W.rotation.set(0, -Math.PI / 2, 0); W.rotateX(-WHEEL.tilt); G.add(W);   // W local: z axis = toward the driver
  const rim = new THREE.Mesh(new THREE.TorusGeometry(WHEEL.R, WHEEL.r, 24, 128), leather); W.add(rim);
  // the stitched seam on the inside of the rim
  const seam = new THREE.Mesh(new THREE.TorusGeometry(WHEEL.R - WHEEL.r * 0.97, 0.0012, 4, 128), new THREE.MeshStandardMaterial({ color: 0x6a6a6e, roughness: 0.7 })); W.add(seam);
  // spokes: dark, softly rounded, a satin trim strip and two thumb-button pads on each side spoke
  const trimM = satin.clone(); trimM.roughness = 0.3;
  for (const a of [0, Math.PI, -Math.PI / 2]) {
    const sg = new THREE.Group(); sg.rotation.z = a; W.add(sg);
    const len = WHEEL.R - 0.07, body = new THREE.Mesh(new THREE.CapsuleGeometry(0.016, len, 6, 12), plastic); body.rotation.z = Math.PI / 2; body.scale.set(1, 1, 0.55); body.position.set(0.07 + len / 2, 0, -0.012); sg.add(body);
    const strip = new THREE.Mesh(new THREE.BoxGeometry(len * 0.8, 0.003, 0.004), trimM); strip.position.set(0.07 + len / 2, 0.0, -0.002); sg.add(strip);
    if (a !== -Math.PI / 2) for (const k of [0, 1]) { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.0075, 0.0075, 0.004, 16), new THREE.MeshStandardMaterial({ color: 0x2a2b2e, roughness: 0.4 })); b.rotation.x = Math.PI / 2; b.position.set(0.085 + k * 0.022, 0.012 * (a ? -1 : 1), 0.0); sg.add(b); } }
  // the airbag cover: a domed, padded hub
  const dome = new THREE.LatheGeometry([[0.0001, 0.032], [0.03, 0.031], [0.055, 0.026], [0.072, 0.016], [0.08, 0.0], [0.078, -0.03]].map(([x, y]) => new THREE.Vector2(x, y)), 48);
  const hub = new THREE.Mesh(dome, leather.clone()); hub.material.roughness = 0.55; hub.material.bumpScale = 0.2; hub.material.side = THREE.DoubleSide; hub.rotation.x = Math.PI / 2; hub.position.z = -0.02; W.add(hub);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.079, 0.002, 6, 64), trimM); ring.position.z = -0.02; W.add(ring);
  const col = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.05, 0.36, 12), plastic); col.rotation.x = Math.PI / 2; col.position.z = -0.2; W.add(col);
  // seat
  const seatM = new THREE.MeshStandardMaterial({ color: 0x2a2826, roughness: 0.85 });
  const cush = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.13, 0.52), seatM); cush.position.set(SEAT.x + 0.02, SEAT.y - 0.08, SEAT.z); G.add(cush);
  const back = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.66, 0.52), seatM); back.position.set(SEAT.x - 0.3, SEAT.y + 0.28, SEAT.z); back.rotation.z = 0.2; G.add(back);
  G.traverse((o) => { if (o.isMesh) o.receiveShadow = true; });
  scene.add(G); return { G, W, rim };
}
/** the traffic body is a solid block (its top face runs across the cabin at the beltline): drop the long top strips between
 *  the dashboard and the boot so the cabin is open inside; the door skins (the profile caps) stay */
function hollow(g0) {
  const p = g0.attributes.position, idx = g0.index.array, keep = [];
  for (let i = 0; i < idx.length; i += 3) { const v = [idx[i], idx[i + 1], idx[i + 2]];
    const xs = v.map((k) => p.getX(k)), ys = v.map((k) => p.getY(k)), zs = v.map((k) => p.getZ(k));
    const inCab = Math.min(...xs) > -1.95 && Math.max(...xs) < 1.0 && Math.min(...ys) > 0.75 && Math.max(...ys) < 1.3, wide = Math.max(...zs) - Math.min(...zs) > 0.5;
    if (!(inCab && wide)) keep.push(...v); }
  const g = g0.clone(); g.setIndex(keep); return g;
}
function clusterTex() {
  return H.canvasTex(512, 188, (g, w, h) => { g.fillStyle = "#07090b"; g.fillRect(0, 0, w, h);
    for (const [cx, lbl] of [[120, "km/h"], [392, "rpm"]]) { g.strokeStyle = "rgba(160,200,230,0.55)"; g.lineWidth = 3; g.beginPath(); g.arc(cx, 105, 70, Math.PI * 0.8, Math.PI * 2.2); g.stroke();
      for (let k = 0; k <= 10; k++) { const a = Math.PI * 0.8 + (k / 10) * Math.PI * 1.4; g.beginPath(); g.moveTo(cx + Math.cos(a) * 62, 105 + Math.sin(a) * 62); g.lineTo(cx + Math.cos(a) * 70, 105 + Math.sin(a) * 70); g.stroke(); }
      g.fillStyle = "rgba(200,225,240,0.8)"; g.font = "18px sans-serif"; g.textAlign = "center"; g.fillText(lbl, cx, 150); }
    g.fillStyle = "#e8f2f8"; g.font = "bold 44px sans-serif"; g.textAlign = "center"; g.fillText("88", 120, 118); g.strokeStyle = "#ff7a3c"; g.lineWidth = 4; g.beginPath(); g.moveTo(392, 105); g.lineTo(392 - 50, 105 - 30); g.stroke(); });
}

// ---------------------------------------------------------------- the driver
export async function loadDriver(car) {
  const P = await loadAvatar("rocketbox-male16", { name: "driver" }); car.G.add(P.root);
  P.root.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; } });
  return P;
}
/** seated in the driver's seat, facing the nose (+x) */
export function seatDriver(P, { steer = 0, t = 0 } = {}) {
  for (const [n, b] of Object.entries(P.bones)) { b.quaternion.copy(P.restQ[n]); b.position.copy(P.restP[n]); }
  const S = window.DSEAT || { dy: 0.86, th: -1.2, ca: 1.25, sp: 0.12, nk: 0.05, hd: 0.1, dx: 0.06 };   // dx: seat forward → elbows ≈100°
  P.root.position.set(SEAT.x + (S.dx || 0), SEAT.y - S.dy, SEAT.z); P.root.rotation.set(0, Math.PI / 2, 0); P.root.updateMatrixWorld(true);   // avatar faces +z → car +x
  for (const sd of ["L", "R"]) { rot(P, `Bip01 ${sd} Thigh`, S.th, sd === "L" ? 0.1 : -0.1, 0); rot(P, `Bip01 ${sd} Calf`, S.ca, 0, 0); }
  // alive, not frozen: slow breathing, the body leans a touch against the turn, the eyes lead into the curve
  const br = 0.012 * Math.sin(t * 1.7), lean = -0.05 * steer, look = 0.22 * steer + 0.03 * Math.sin(t * 0.37);
  rot(P, "Bip01 Spine", -S.sp * 0.5, 0, lean * 0.5); rot(P, "Bip01 Spine1", -S.sp * 0.3 + br, 0, lean * 0.5); rot(P, "Bip01 Neck", S.nk, look * 0.4, -lean * 0.6); rot(P, "Bip01 Head", S.hd, look * 0.6, -lean * 0.4);
  P.root.updateMatrixWorld(true);
}

// ---------------------------------------------------------------- contact
const CONTACT = 0.0005;
function handVerts(P) {
  if (P._hv) return P._hv; const G = {};
  for (const m of P.meshes) { if (!m.isSkinnedMesh) continue; const si = m.geometry.attributes.skinIndex, sw = m.geometry.attributes.skinWeight;
    for (let i = 0; i < si.count; i++) { let bi = -1, bw = 0; for (let c = 0; c < 4; c++) { const w = sw.getComponent(i, c); if (w > bw) { bw = w; bi = si.getComponent(i, c); } }
      const b = m.skeleton.bones[bi]; if (!b) continue; const n = b.name.replace(/_/g, " ").replace(/^Bip0\d/, "Bip01");
      if (/^Bip01 [LR] (Hand|Finger)/.test(n)) (G[n] ||= []).push([m, i]); } }
  for (const n in G) { const a = G[n], step = Math.max(1, Math.floor(a.length / 90)); G[n] = a.filter((_, k) => k % step === 0); }
  return (P._hv = G);
}
/** signed distance (m) to the rim torus, in the wheel frame (rim in the xy plane, centred) */
const rimSD = (x, y, z) => Math.hypot(Math.hypot(x, y) - WHEEL.R, z) - WHEEL.r;
function clearance(P, W, names) { let lo = Infinity; _inv.copy(W.matrixWorld).invert();
  for (const n of names) for (const [m, i] of P._hv[n] || []) { m.getVertexPosition(i, _v); _v.applyMatrix4(m.matrixWorld).applyMatrix4(_inv); lo = Math.min(lo, rimSD(_v.x, _v.y, _v.z)); }
  return lo; }
const FING = (sd) => [0, 1, 2, 3, 4].map((f) => ["", "1", "2"].map((j) => `Bip01 ${sd} Finger${f}${j}`));

/** both hands on the rim. grip: { L: angle on the rim (rad, 0 = 3 o'clock, + counter-clockwise seen by the driver), R: … }
 *  steer: wheel rotation (rad, + = left turn); the hands ride with the rim */
export function handsOnWheel(P, car, { L = (165 * Math.PI) / 180, R = (15 * Math.PI) / 180, steer = 0 } = {}) {
  if (steer !== 0 && !(P._grip && P._grip.L && P._grip.R) && !window.NOGRIPCACHE) handsOnWheel(P, car, { L, R, steer: 0 });   // solve the grip once, wheel straight
  const W = car.W; W.rotation.set(0, -Math.PI / 2, 0); W.rotateX(-WHEEL.tilt); W.rotateZ(steer); W.updateMatrixWorld(true);
  handVerts(P); const out = {};
  for (const [sd, ang] of [["L", L], ["R", R]]) {
    const Lw = (x, y, z) => W.localToWorld(V(x, y, z)), Dw = (x, y, z) => V(x, y, z).transformDirection(W.matrixWorld);
    const c = Math.cos(ang), s = Math.sin(ang);
    const radial = Dw(c, s, 0), tang = Dw(-s, c, 0), toward = Dw(0, 0, 1);   // toward = from the rim toward the driver
    const G = window.GRIPW || { back: 0.075, out: 0.03, fz: -0.3, fr: -0.15, tg: 0.0 };
    // fingers point away from the driver and inward over the rim; the palm faces the rim (inward + forward)
    const fdir = toward.clone().multiplyScalar(-1).addScaledVector(radial, G.fr).addScaledVector(tang, (sd === "L" ? -1 : 1) * G.fz).normalize();
    const pdir = radial.clone().multiplyScalar(-1).addScaledVector(toward, -0.35).normalize();
    const wrist = Lw(c * WHEEL.R, s * WHEEL.R, 0).addScaledVector(radial, G.out).addScaledVector(toward, G.back).addScaledVector(tang, (sd === "L" ? 1 : -1) * G.tg);
    // elbow hint: a DIRECTION (P.ik / twoBone), in the car frame: elbows hang down, a little back and out — never a world point
    const PO = window.POLE || [-0.3, -1, 0.3]; const pole = V(PO[0], PO[1], sd === "L" ? -PO[2] : PO[2]).transformDirection(car.G.matrixWorld);
    const names = FING(sd), palm = [`Bip01 ${sd} Hand`];
    const C = (P._grip ||= {})[sd];
    const bendF = (fb) => { for (let f = 0; f < 5; f++) { const ch = names[f]; if (!fb[f]) continue; ch.forEach((nm, j) => { const b = P.bones[nm]; if (b) { b.rotateZ((window.CURLSGN ? window.CURLSGN[sd] : 1) * fb[f][j]); } }); } P.bones[`Bip01 ${sd} Hand`].updateMatrixWorld(true); };
    if (C) {   // solved once: the hand rides the rim exactly as gripped (no per-frame re-solve → no flicker)
      P.ik(sd, "arm", W.localToWorld(C.wl.clone()), pole); orientHand(P, sd, C.fd.clone().transformDirection(W.matrixWorld), C.pd.clone().transformDirection(W.matrixWorld));
      for (const ch of names) for (const nm of ch) { const b = P.bones[nm]; if (b) b.quaternion.copy(P.restQ[nm]); } bendF(C.fb);
      out[sd] = { cached: true, min: (Math.min(...names.map((ch) => clearance(P, W, ch)), clearance(P, W, palm)) * 1000).toFixed(2) }; continue; }
    const pose = (w) => { P.ik(sd, "arm", w, pole); orientHand(P, sd, fdir, pdir);
      for (const ch of names) for (const n of ch) { const b = P.bones[n]; if (b) b.quaternion.copy(P.restQ[n]); } P.bones[`Bip01 ${sd} Hand`].updateMatrixWorld(true); };
    const sgn = window.CURLSGN ? window.CURLSGN[sd] : 1;
    const angs = {}, FB = [];
    // 2. each finger wraps: base joint, then middle, then tip, each bisected to touch with the rest of the finger;
    //    a joint may open (negative) when the straight finger already touches; if even that can't clear, the hand moves out
    const wrap = () => { let worst = Infinity;
      for (let f = 0; f < 5; f++) { const ch = names[f]; const bones = ch.map((n) => P.bones[n]); if (!bones[0]) continue; const q0 = bones.map((b) => b.quaternion.clone()); const bendj = [0, 0, 0];
        const set = () => { for (let j = 0; j < 3; j++) { bones[j].quaternion.copy(q0[j]); bones[j].rotateZ(sgn * bendj[j]); bones[j].updateMatrixWorld(true); } };
        const max = f === 0 ? [0.9, 0.9, 0.9] : [1.5, 1.7, 1.2], min = f === 0 ? [-0.7, -0.4, -0.3] : [-0.35, -0.1, -0.1];
        for (let j = 0; j < 3; j++) { const rest = ch.slice(j);
          const F = (x) => { bendj[j] = x; set(); return clearance(P, W, rest); };
          if (F(max[j]) > CONTACT) { bendj[j] = max[j] * (j ? 0.55 : 0.6); set(); continue; }   // nothing to touch: a relaxed bend
          let a0 = min[j], a1 = max[j]; if (F(a0) < CONTACT) { bendj[j] = a0; set(); worst = Math.min(worst, F(a0)); continue; }
          for (let k = 0; k < 14; k++) { const m = (a0 + a1) / 2; if (F(m) > CONTACT) a0 = m; else a1 = m; } bendj[j] = a0; set(); }
        angs[f] = bendj.map((x) => x.toFixed(2)).join("/"); FB[f] = bendj.slice(); }
      return worst; };
    // 1. the palm rests on the rim: slide the wrist along the radius
    const seatPalm = () => { for (let it = 0; it < 8; it++) { pose(wrist); const cl = clearance(P, W, palm); if (Math.abs(cl - CONTACT) < 0.0002) break; wrist.addScaledVector(radial, CONTACT - cl); } pose(wrist); };
    seatPalm();
    for (let it = 0; it < 5; it++) { const w = wrap(); if (w >= CONTACT - 0.0001) break; wrist.addScaledVector(radial, CONTACT - w + 0.0004); pose(wrist); }
    if (steer === 0 && !window.NOGRIPCACHE) { _inv.copy(W.matrixWorld).invert(); const iq = (v) => v.clone().transformDirection(_inv);
      P._grip[sd] = { wl: wrist.clone().applyMatrix4(_inv), fd: iq(fdir), pd: iq(pdir), fb: FB }; }
    out[sd] = { ang: angs, min: (Math.min(...names.map((ch) => clearance(P, W, ch)), clearance(P, W, palm)) * 1000).toFixed(2), palm: (clearance(P, W, palm) * 1000).toFixed(2) };
  }
  P.root.updateMatrixWorld(true);
  if (window.HANDDBG) window.DBGOUT = JSON.stringify(out);
  return out;
}
