// Pipeline hardware at real size: 24-inch line pipe (OD 610 mm, wall 12.7 mm, 12 m joints), concrete pedestals every 12 m with a
// steel bearing plate, a PTFE slide pad and a welded pipe shoe; concrete anchor blocks; the open end on rollers with a scale post;
// the Alaskan 48-inch insulated line on H-shaped supports with heat-pipe radiators.
// The pipe is a tube rebuilt from a centreline each frame (cheap), so it can grow, bow sideways (buckle) or bend (a loop's legs)
// with correct shading and shadows.
import { THREE, H } from "./kit/hd.js";
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const R = 0.305, PY = 0.95, JOINT = 12;     // pipe radius, centre height above the graded ground, joint length (m)

const TL = new THREE.TextureLoader();
const T = (p, srgb) => { const t = TL.load(p); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };
const rnd = (i, k = 0) => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); };

// ---------------------------------------------------------------- the coating texture of one 12 m joint (v = 0..1 along it, u = around)
// pale grey-cream coating (it keeps the steel cooler), sand dust settled on the lower half, a girth weld at v = 0 under a tan
// heat-shrink joint sleeve, the mill stencil on the top
function jointTex() {
  const Wd = 512, Ht = 4096, c = document.createElement("canvas"); c.width = Wd; c.height = Ht; const g = c.getContext("2d");
  g.fillStyle = "#d9d5cc"; g.fillRect(0, 0, Wd, Ht);
  const im = g.getImageData(0, 0, Wd, Ht), d = im.data;
  for (let y = 0; y < Ht; y++) for (let x = 0; x < Wd; x++) { const i = (y * Wd + x) * 4; const u = x / Wd;
    const down = Math.max(0, Math.cos((u - 0.5) * Math.PI * 2)); const dust = Math.pow(down, 2.2) * (0.55 + 0.45 * rnd(Math.floor(y / 9), Math.floor(x / 7)));
    const n = (rnd(x * 3 + y * 7, 1) - 0.5) * 10 + (rnd(Math.floor(x / 4), Math.floor(y / 16)) - 0.5) * 8;
    d[i] = d[i] + n - dust * 40; d[i + 1] = d[i + 1] + n - dust * 62; d[i + 2] = d[i + 2] + n - dust * 92; }
  g.putImageData(im, 0, 0);
  const pm = Ht / JOINT;                                  // px per metre
  const sleeve = (y0) => { g.fillStyle = "#a9855a"; g.fillRect(0, y0 - 0.23 * pm, Wd, 0.46 * pm); g.fillStyle = "rgba(60,40,20,0.35)"; g.fillRect(0, y0 - 0.23 * pm, Wd, 3); g.fillRect(0, y0 + 0.23 * pm - 3, Wd, 3);
    for (let k = 0; k < 40; k++) { g.fillStyle = `rgba(80,55,30,${0.05 + 0.08 * rnd(k, 3)})`; g.fillRect(0, y0 - 0.2 * pm + rnd(k, 4) * 0.4 * pm, Wd, 1 + rnd(k, 5) * 2); } };
  sleeve(0); sleeve(Ht);
  // mill stencil along the top (u ≈ 0), twice per joint
  g.save(); g.fillStyle = "rgba(40,48,58,0.78)"; g.font = "bold 13px monospace";   // ~5 cm letters (3.75 mm per px round the pipe)
  for (const yy of [0.3, 0.72]) { g.save(); g.translate(Wd * 0.03, Ht * yy); g.rotate(Math.PI / 2); g.fillText("API 5L X52  PSL2  610 x 12.7 mm  HEAT 41207  JOINT 0318", 0, 0); g.restore();
    g.save(); g.translate(Wd * 0.97, Ht * yy + 30); g.rotate(-Math.PI / 2); g.fillText("API 5L X52  610 x 12.7 mm", 0, 0); g.restore(); }
  g.restore();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t;
}
const JT = jointTex();
export const pipeMat = new THREE.MeshPhysicalMaterial({ map: JT, roughness: 0.6, metalness: 0.0, clearcoat: 0.25, clearcoatRoughness: 0.5 });
// the bare steel of a cut face / the inside of the pipe
export const steelM = new THREE.MeshPhysicalMaterial({ color: 0x8c8f93, metalness: 1, roughness: 0.38 });
export const innerM = new THREE.MeshStandardMaterial({ color: 0x3b3a38, metalness: 0.6, roughness: 0.7, side: THREE.BackSide });

// ---------------------------------------------------------------- a tube rebuilt from a centreline (parallel-transport frames, N starts up)
// pts: array of Vector3 (the centreline), refreshed by tube.set(pts); arc length → v (one texture repeat per 12 m joint)
// a steel pipe is hollow: the outer skin, the bore (inner wall, 12.7 mm in) and a bare-steel ring at each open end — a one-skin tube read as
// "invisible" from an open end (owner 2026-12-16: the far side of the bore vanished). wall = 0 for jackets / ghosts (one skin).
export const boreM = new THREE.MeshStandardMaterial({ color: 0x847a6e, metalness: 0.25, roughness: 0.75, side: THREE.DoubleSide });   // mill-scale grey-brown inside
export const cutM = new THREE.MeshStandardMaterial({ color: 0xb4b7ba, metalness: 0.85, roughness: 0.4, side: THREE.DoubleSide });   // the bevelled end, bare steel
export function makeTube(nPts, radial = 28, rad = R, mat = pipeMat, wall = mat === pipeMat ? 0.0127 : 0) {
  const ring = radial + 1, nO = nPts * ring, nI = wall > 0 ? nO : 0, nC = wall > 0 ? 4 * ring : 0, nv = nO + nI + nC;
  const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), uv = new Float32Array(nv * 2), idx = [];
  for (let i = 0; i < nPts - 1; i++) for (let j = 0; j < radial; j++) { const a = i * ring + j, b = a + 1, c = a + ring, d = c + 1; idx.push(a, b, c, b, d, c); }   // counter-clockwise seen from outside (B = T × N runs the ring the other way)
  const nOi = idx.length;
  if (wall > 0) { for (let i = 0; i < nPts - 1; i++) for (let j = 0; j < radial; j++) { const a = nO + i * ring + j, b = a + 1, c = a + ring, d = c + 1; idx.push(a, c, b, b, c, d); }   // the bore: the same rings 12.7 mm in, wound to face inward
    for (let e = 0; e < 2; e++) for (let j = 0; j < radial; j++) { const o = nO + nI + e * 2 * ring + j, i2 = o + ring; idx.push(o, o + 1, i2, o + 1, i2 + 1, i2); } }   // end rings: outer edge → inner edge
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.BufferAttribute(nor, 3)); g.setAttribute("uv", new THREE.BufferAttribute(uv, 2)); g.setIndex(idx);
  let mm = mat; if (wall > 0) { const nIi = (nPts - 1) * radial * 6; g.addGroup(0, nOi, 0); g.addGroup(nOi, nIi, 1); g.addGroup(nOi + nIi, idx.length - nOi - nIi, 2); mm = [mat, boreM, cutM]; }
  const mesh = new THREE.Mesh(g, mm); mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false;
  const Tn = V(), N = V(), B = V(), P = V(), tmp = V();
  const put = (k, P, n, u, v) => { pos[k * 3] = P.x; pos[k * 3 + 1] = P.y; pos[k * 3 + 2] = P.z; nor[k * 3] = n.x; nor[k * 3 + 1] = n.y; nor[k * 3 + 2] = n.z; uv[k * 2] = u; uv[k * 2 + 1] = v; };
  const nIn = V(), T0 = V(), Pi = V();
  mesh.userData.set = (pts, v0 = 0) => {
    let s = v0; N.set(0, 1, 0);
    for (let i = 0; i < nPts; i++) { const p = pts[Math.min(i, pts.length - 1)];
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)]; Tn.copy(b).sub(a).normalize();
      N.addScaledVector(Tn, -N.dot(Tn)).normalize(); B.crossVectors(Tn, N);
      if (i > 0) s += p.distanceTo(pts[i - 1]);
      const end = wall > 0 && (i === 0 || i === nPts - 1) ? (i === 0 ? 0 : 1) : -1; if (end >= 0) T0.copy(Tn).multiplyScalar(end === 0 ? -1 : 1);
      for (let j = 0; j <= radial; j++) { const th = (j / radial) * Math.PI * 2, k = (i * ring + j);
        tmp.copy(N).multiplyScalar(Math.cos(th)).addScaledVector(B, Math.sin(th));
        P.copy(p).addScaledVector(tmp, rad); put(k, P, tmp, 1 - j / radial, s / JOINT);
        if (wall > 0) { nIn.copy(tmp).negate(); Pi.copy(p).addScaledVector(tmp, rad - wall); put(nO + k, Pi, nIn, 1 - j / radial, s / JOINT);
          if (end >= 0) { const o = nO + nI + end * 2 * ring + j; put(o, P, T0, j / radial, 0); put(o + ring, Pi, T0, j / radial, 1); } } } }
    g.attributes.position.needsUpdate = g.attributes.normal.needsUpdate = g.attributes.uv.needsUpdate = true; g.computeBoundingSphere(); };
  return mesh;
}

// ---------------------------------------------------------------- supports: pedestal + bearing plate + PTFE pad (fixed); shoe + saddle (welded to the pipe, moves with it)
const concT = { map: T("ph/concrete_floor_damaged_01/conc_cast_1k.jpg", true), normalMap: T("ph/concrete_floor_damaged_01/concrete_floor_damaged_01_nor_gl_1k.jpg"), roughnessMap: T("ph/concrete_floor_damaged_01/concrete_floor_damaged_01_rough_1k.jpg") };
export const concM = new THREE.MeshStandardMaterial({ ...concT, color: 0xe6e0d6, roughness: 1 });   // conc_cast: the Poly Haven scan lifted to cast-concrete grey (the floor scan is dark, mean 79/255)
export const galvM = new THREE.MeshPhysicalMaterial({ color: 0xa9adb0, metalness: 0.5, roughness: 0.55 });
export const rustM = new THREE.MeshPhysicalMaterial({ color: 0x7d5c44, metalness: 0.35, roughness: 0.7 });   // primed / weathered steel
export const ptfeM = new THREE.MeshStandardMaterial({ color: 0xf2f0ea, roughness: 0.35 });
const PED = { w: 1.0, h: 0.42, d: 0.6 };
export function supports(n) {   // instanced: n supports; place(i, x, z, yaw, shoeDx, shoeDz)
  const geo = {
    ped: new THREE.BoxGeometry(PED.w, PED.h + 0.3, PED.d).translate(0, (PED.h - 0.3) / 2, 0),
    plate: new THREE.BoxGeometry(0.9, 0.02, 0.5).translate(0, PED.h + 0.01, 0),
    pad: new THREE.BoxGeometry(0.42, 0.012, 0.42).translate(0, PED.h + 0.026, 0),
    base: new THREE.BoxGeometry(0.36, 0.02, 0.46).translate(0, PED.h + 0.042, 0),
    web: new THREE.BoxGeometry(0.022, PY - R - (PED.h + 0.05) + 0.06, 0.46).translate(0, (PY - R + PED.h + 0.05) / 2 + 0.01, 0),
    saddle: new THREE.CylinderGeometry(R + 0.012, R + 0.012, 0.46, 24, 1, true, Math.PI * 0.62, Math.PI * 0.76).rotateX(Math.PI / 2).translate(0, PY, 0),
  };
  const mats = { ped: concM, plate: galvM, pad: ptfeM, base: rustM, web: rustM, saddle: rustM };
  const G = new THREE.Group(), IM = {};
  for (const k in geo) { const m = new THREE.InstancedMesh(geo[k], mats[k], n); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; IM[k] = m; G.add(m); }
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S1 = V(1, 1, 1);
  G.userData.place = (i, x, y, z, yaw, sx = 0, sz = 0, sy = 0, roll = 0) => {
    Q.setFromAxisAngle(V(0, 1, 0), yaw); M.compose(V(x, y, z), Q, S1);
    for (const k of ["ped", "plate", "pad"]) IM[k].setMatrixAt(i, M);
    const q2 = Q.clone().multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), roll));
    M.compose(V(x + sx, y + sy, z + sz), q2, S1); for (const k of ["base", "web", "saddle"]) IM[k].setMatrixAt(i, M); };
  G.userData.done = () => { for (const k in IM) IM[k].instanceMatrix.needsUpdate = true; };
  G.userData.IM = IM; return G;
}

// ---------------------------------------------------------------- an anchor block: reinforced concrete cast round the pipe, a steel anchor collar, a stencilled tag
export function anchorBlock(label) {
  const G = new THREE.Group();
  const blk = new THREE.Mesh(new THREE.BoxGeometry(3.2, 2.3, 2.6), concM); blk.position.y = 0.75; blk.castShadow = blk.receiveShadow = true; G.add(blk);
  const cap = new THREE.Mesh(new THREE.BoxGeometry(3.3, 0.08, 2.7), concM); cap.position.y = 1.94; G.add(cap);
  for (const s of [-1, 1]) { const col = new THREE.Mesh(new THREE.CylinderGeometry(R + 0.06, R + 0.06, 0.12, 40).rotateX(Math.PI / 2), rustM); col.position.set(0, PY, s * 1.36); G.add(col);
    for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2; const gs = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.12, 0.22), rustM); gs.position.set(Math.cos(a) * (R + 0.08), PY + Math.sin(a) * (R + 0.08), s * 1.46); gs.rotation.z = a; G.add(gs); } }
  const c = document.createElement("canvas"); c.width = 512; c.height = 256; const g = c.getContext("2d"); g.fillStyle = "rgba(0,0,0,0)"; g.fillRect(0, 0, 512, 256);
  g.fillStyle = "#f2c230"; g.fillRect(20, 30, 472, 196); g.fillStyle = "#1b1b1b"; for (let k = 0; k < 10; k++) { g.beginPath(); g.moveTo(20 + k * 52, 30); g.lineTo(46 + k * 52, 30); g.lineTo(20 + k * 52 + 26 - 52, 56); g.fill(); }
  g.fillRect(20, 30, 472, 26); g.fillStyle = "#f2c230"; for (let k = 0; k < 10; k++) g.fillRect(30 + k * 48, 34, 22, 18);
  g.fillStyle = "#151515"; g.font = "900 92px Arial"; g.textAlign = "center"; g.fillText("ANCHOR", 256, 150); g.font = "700 46px Arial"; g.fillText(label, 256, 208);
  const tt = new THREE.CanvasTexture(c); tt.colorSpace = THREE.SRGBColorSpace;
  for (const s of [-1, 1]) { const tag = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.75), new THREE.MeshStandardMaterial({ map: tt, transparent: true, roughness: 0.8 })); tag.position.set(s * 1.605, 1.15, 0); tag.rotation.y = s * Math.PI / 2; G.add(tag); }
  return G;
}

// ---------------------------------------------------------------- the open end: a welded end cap, two rollers on a stand, a scale post beside it
export function openEnd() {
  const G = new THREE.Group();
  const capG = new THREE.SphereGeometry(R, 32, 12, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.45, 1); capG.rotateX(Math.PI / 2);   // an ellipsoidal head, dome toward +z
  const cap = new THREE.Mesh(capG, pipeMat); cap.castShadow = true; G.userData.cap = cap;   // placed at the pipe end each frame
  // roller stand (fixed): two steel rollers the pipe rests on
  const st = new THREE.Group(); G.add(st);
  const fr = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.5, 0.5), concM); fr.position.y = 0.2; st.add(fr);
  for (const s of [-1, 1]) { const ax = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.26, 0.4), rustM); ax.position.set(s * 0.21, 0.55, 0); st.add(ax);
    const ro = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.36, 24).rotateX(Math.PI / 2), galvM); ro.position.set(s * 0.21, PY - R - 0.05, 0); st.add(ro); }
  st.traverse((o) => { if (o.isMesh) o.castShadow = o.receiveShadow = true; });
  // scale post: a steel post with a painted board, 0–80 cm in cm, zero where the end sits at dawn.
  // Seen from +x the board runs from −z (right) to +z (left), so the zero is drawn at the canvas right end and the numbers grow leftward with the pipe.
  const c = document.createElement("canvas"); c.width = 2048; c.height = 256; const g = c.getContext("2d"); g.fillStyle = "#f5f2ea"; g.fillRect(0, 0, 2048, 256);
  for (let cm = 0; cm <= 80; cm++) { const x = 2048 - 64 - cm * 24; g.fillStyle = cm % 10 === 0 ? "#c8201c" : "#1d1d1d"; const h = cm % 10 === 0 ? 120 : cm % 5 === 0 ? 80 : 50; g.fillRect(x - 2, 256 - h, cm % 10 === 0 ? 6 : 3, h);
    if (cm % 10 === 0) { g.font = "bold 70px Arial"; g.textAlign = "center"; g.fillText(String(cm), x, 92); } }
  g.fillStyle = "#1d1d1d"; g.font = "bold 46px Arial"; g.textAlign = "left"; g.fillText("cm", 24, 92);
  const tt = new THREE.CanvasTexture(c); tt.colorSpace = THREE.SRGBColorSpace; tt.anisotropy = 8;    // box +z face after the +90° turn faces +x; its u runs toward −z, so the glyphs read correctly from outside
  const BL = 2048 / 2400;   // 24 px per cm → the board is 0.853 m long; the zero tick sits 64 px in
  const board = new THREE.Mesh(new THREE.BoxGeometry(BL, 0.24, 0.04), [rustM, rustM, rustM, rustM, new THREE.MeshStandardMaterial({ map: tt, roughness: 0.6 }), rustM]);
  board.rotation.y = Math.PI / 2; board.position.set(0.62, PY + 0.12, BL / 2 - (64 / 2048) * BL); board.castShadow = true; G.userData.board = board; G.add(board);   // along z, facing out (+x) to the camera; zero at z = 0
  for (const z of [-0.06, BL - 0.03]) { const post = new THREE.Mesh(new THREE.BoxGeometry(0.06, PY + 0.4, 0.06), rustM); post.position.set(0.665, (PY + 0.4) / 2, z); post.castShadow = true; G.add(post); }
  return G;
}
