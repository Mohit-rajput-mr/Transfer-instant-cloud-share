// Cars at real size, built from code: a side silhouette extruded across the width with deep rounded bevels (the body),
// a tapered glass cabin with a painted roof, tyres with sidewalls and alloy rims, head/tail lamps, mirrors and plates.
// Five types (sedan 4.8 m, SUV 4.7 m, hatchback 4.1 m, pickup 5.6 m, box truck 8.5 m with the OrbiTransfer livery).
// A Fleet draws every car of a type as one instanced mesh per part, so a city of traffic costs a few draw calls.
// Car frame: nose toward +x, y up, centred between the axles at road level.
import { THREE, H } from "./kit/hd.js";
const { V } = H;

const paintM = new THREE.MeshPhysicalMaterial({ color: 0xffffff, metalness: 0.35, roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.08 });
const glassM = new THREE.MeshPhysicalMaterial({ color: 0x0d1418, metalness: 0.2, roughness: 0.05, clearcoat: 1, transparent: true, opacity: 0.88 });
const tyreM = new THREE.MeshStandardMaterial({ color: 0x141414, roughness: 0.92 });
const rimM = new THREE.MeshStandardMaterial({ color: 0xb8bcc0, roughness: 0.28, metalness: 0.9 });
const trimM = new THREE.MeshStandardMaterial({ color: 0x111214, roughness: 0.55 });
const headM = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xfff6e0).multiplyScalar(1.4), toneMapped: false });
const tailM = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xff1a10).multiplyScalar(1.1), toneMapped: false });
export const CARMATS = { paintM, glassM, tyreM, rimM, trimM, headM, tailM };

/** side silhouette from [x, y] points (front at +x), extruded over width w with rounded edges, centred on z */
function body(pts, w, bevel = 0.12) {
  const sh = new THREE.Shape(); pts.forEach(([x, y], i) => (i ? sh.lineTo(x, y) : sh.moveTo(x, y)));
  const g = new THREE.ExtrudeGeometry(sh, { depth: w - 2 * bevel, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel * 0.9, bevelSegments: 4, curveSegments: 8 });
  g.translate(0, 0, -(w - 2 * bevel) / 2); g.computeVertexNormals(); return g;
}
/** the lower body side silhouette with real wheel arches: front x0 → rear x1 (x0 > 0 > x1), sill y, beltline profile top[],
 *  axles at xf, xr with arch radius ra */
function lowerBody(top, x0, x1, sill, xf, xr, ra, nose = 0.22) {
  const pts = curve(top);   // along the top from the front bumper to the rear
  const arch = (xc, from, to) => { const o = []; for (let i = 0; i <= 14; i++) { const a = from + ((to - from) * i) / 14; o.push([xc + Math.cos(a) * ra * 1.08, ra * 0.88 + Math.sin(a) * ra * 1.04]); } return o; };
  const bottom = [[x1, sill + 0.08], ...arch(xr, Math.PI, 0), ...arch(xf, Math.PI, 0), [x0, sill + nose]];
  return pts.concat(bottom.map(([x, y]) => [x, Math.max(sill, y)]));
}
const curve = (pts, n = 6) => { const c = new THREE.SplineCurve(pts.map(([x, y]) => new THREE.Vector2(x, y))); return c.getPoints(pts.length * n).map((p) => [p.x, p.y]); };
function mergeAll(gs) {
  const P = [], N = [], I = []; let o = 0;
  for (const g0 of gs) { const g = g0.index ? g0.toNonIndexed() : g0; const p = g.attributes.position, n = g.attributes.normal;
    for (let i = 0; i < p.count; i++) { P.push(p.getX(i), p.getY(i), p.getZ(i)); N.push(n.getX(i), n.getY(i), n.getZ(i)); I.push(o + i); } o += p.count; }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(N, 3)); g.setIndex(I); return g;
}
function wheels(xs, track, r, wdt) {
  const ty = [], rm = [];
  for (const x of xs) for (const s of [-1, 1]) {
    const t = new THREE.CylinderGeometry(r, r, wdt, 24, 1); t.rotateX(Math.PI / 2); t.translate(x, r, s * track / 2); ty.push(t);
    const side = new THREE.TorusGeometry(r * 0.86, r * 0.13, 8, 28); side.translate(x, r, s * (track / 2 + wdt * 0.45)); ty.push(side);
    const face = s * (track / 2 + wdt / 2);
    const rim = new THREE.CylinderGeometry(r * 0.66, r * 0.66, 0.03, 28, 1); rim.rotateX(Math.PI / 2); rim.translate(x, r, face + s * 0.012); rm.push(rim);
    const lip = new THREE.TorusGeometry(r * 0.66, 0.018, 6, 28); lip.translate(x, r, face + s * 0.03); rm.push(lip);
    const hub = new THREE.CylinderGeometry(r * 0.14, r * 0.14, 0.04, 12); hub.rotateX(Math.PI / 2); hub.translate(x, r, face + s * 0.035); rm.push(hub);
    for (let k = 0; k < 5; k++) { const sp = new THREE.BoxGeometry(r * 0.13, r * 0.56, 0.035); sp.translate(0, r * 0.33, 0); sp.rotateZ((k / 5) * Math.PI * 2); sp.translate(x, r, face + s * 0.032); rm.push(sp); } }
  return [mergeAll(ty), mergeAll(rm)];
}
function lamps(xF, xR, y, w, hF = 0.12, hR = 0.14) {
  const f = [], r = [];
  for (const s of [-1, 1]) { const a = new THREE.BoxGeometry(0.06, hF, 0.42); a.translate(xF, y, s * (w / 2 - 0.3)); f.push(a);
    const b = new THREE.BoxGeometry(0.06, hR, 0.46); b.translate(xR, y + 0.05, s * (w / 2 - 0.28)); r.push(b); }
  const bar = new THREE.BoxGeometry(0.05, 0.05, w - 0.5); bar.translate(xR, y + 0.12, 0); r.push(bar);
  return [mergeAll(f), mergeAll(r)];
}
function trim(len, w, y0, xF, xR, mirrorX, mirrorY) {
  const t = [];
  for (const x of [xF, xR]) { const p = new THREE.BoxGeometry(0.03, 0.13, 0.5); p.translate(x, y0 + 0.35, 0); t.push(p); }   // plates
  const gr = new THREE.BoxGeometry(0.04, 0.22, w * 0.55); gr.translate(xF - 0.01, y0 + 0.42, 0); t.push(gr);   // grille
  for (const s of [-1, 1]) { const m = new THREE.BoxGeometry(0.18, 0.12, 0.2); m.translate(mirrorX, mirrorY, s * (w / 2 + 0.06)); t.push(m); }
  const sk = new THREE.BoxGeometry(len * 0.62, 0.1, w + 0.02); sk.translate(0, y0 + 0.2, 0); t.push(sk);   // dark sills
  return mergeAll(t);
}

function sedan() {
  const L = 4.8, W = 1.84;
  const lower = body(lowerBody([[2.42, 0.42], [2.44, 0.62], [2.25, 0.76], [1.2, 0.84], [-1.4, 0.88], [-2.3, 0.92], [-2.42, 0.78], [-2.4, 0.4]], 2.42, -2.4, 0.22, 1.45, -1.45, 0.38), W, 0.14);
  const cab = body(curve([[1.15, 0.84], [0.3, 1.36], [-0.75, 1.42], [-1.5, 1.3], [-1.98, 0.9]]), W - 0.2, 0.1);
  const roof = body(curve([[0.3, 1.39], [-0.75, 1.455], [-1.45, 1.34]]).concat([[-1.45, 1.3], [0.3, 1.34]]), W - 0.24, 0.05);
  const [ty, rm] = wheels([1.45, -1.45], 1.58, 0.33, 0.24);
  const [hf, hr] = lamps(2.43, -2.42, 0.68, W);
  return { L, W, H: 1.46, body: mergeAll([lower, roof]), glass: cab, ty, rm, hf, hr, trim: trim(L, W, 0.18, 2.47, -2.45, 0.9, 1.02) };
}
function suv() {
  const L = 4.7, W = 1.9;
  const lower = body(lowerBody([[2.33, 0.5], [2.36, 0.85], [2.15, 1.02], [1.0, 1.08], [-2.2, 1.12], [-2.34, 1.0], [-2.32, 0.5]], 2.33, -2.32, 0.3, 1.4, -1.42, 0.44), W, 0.15);
  const cab = body(curve([[1.0, 1.1], [0.3, 1.66], [-1.9, 1.7], [-2.25, 1.15]]), W - 0.16, 0.1);
  const roof = body([[0.25, 1.66], [-1.95, 1.7], [-1.95, 1.76], [0.25, 1.72]], W - 0.22, 0.05);
  const [ty, rm] = wheels([1.4, -1.42], 1.64, 0.38, 0.26);
  const [hf, hr] = lamps(2.35, -2.33, 0.86, W);
  return { L, W, H: 1.76, body: mergeAll([lower, roof]), glass: cab, ty, rm, hf, hr, trim: trim(L, W, 0.25, 2.38, -2.36, 0.85, 1.25) };
}
function hatch() {
  const L = 4.1, W = 1.78;
  const lower = body(lowerBody([[2.03, 0.42], [2.06, 0.64], [1.85, 0.8], [0.9, 0.9], [-1.8, 0.96], [-2.04, 0.84], [-2.03, 0.42]], 2.03, -2.03, 0.22, 1.25, -1.28, 0.36), W, 0.14);
  const cab = body(curve([[0.95, 0.92], [0.2, 1.42], [-1.55, 1.46], [-1.95, 1.0]]), W - 0.16, 0.1);
  const roof = body([[0.15, 1.42], [-1.55, 1.46], [-1.55, 1.51], [0.15, 1.47]], W - 0.22, 0.05);
  const [ty, rm] = wheels([1.25, -1.28], 1.54, 0.31, 0.22);
  const [hf, hr] = lamps(2.05, -2.03, 0.7, W);
  return { L, W, H: 1.5, body: mergeAll([lower, roof]), glass: cab, ty, rm, hf, hr, trim: trim(L, W, 0.18, 2.08, -2.06, 0.78, 1.0) };
}
function pickup() {
  const L = 5.6, W = 1.98;
  const lower = body(lowerBody([[2.8, 0.55], [2.82, 0.95], [2.6, 1.12], [1.4, 1.18], [0.6, 1.2], [-2.8, 1.22], [-2.82, 0.55]], 2.8, -2.82, 0.36, 1.85, -1.75, 0.47), W, 0.12);
  const cab = body(curve([[1.4, 1.18], [0.75, 1.78], [-0.65, 1.8], [-0.7, 1.2]]), W - 0.14, 0.08);
  const bedIn = new THREE.BoxGeometry(3.0, 0.08, W - 0.24); bedIn.translate(-1.5, 1.0, 0);
  const roof = body([[0.7, 1.77], [-0.65, 1.8], [-0.65, 1.85], [0.7, 1.82]], W - 0.2, 0.04);
  const [ty, rm] = wheels([1.85, -1.75], 1.72, 0.4, 0.28);
  const [hf, hr] = lamps(2.83, -2.83, 0.98, W);
  return { L, W, H: 1.86, body: mergeAll([lower, roof]), glass: cab, ty, rm, hf, hr, trim: mergeAll([trim(L, W, 0.3, 2.86, -2.85, 1.0, 1.35), bedIn]) };
}
let BRAND = null;   // the box-truck livery canvas (house mark + wordmark), set by the story
export function setBrand(tex) { BRAND = tex; }
function boxTruck() {
  const L = 8.5, W = 2.45;
  const cabB = body(curve([[4.2, 0.6], [4.25, 1.6], [4.05, 2.6], [2.6, 2.75], [2.4, 0.6]]), W, 0.12);
  const cab = body([[4.08, 1.7], [3.95, 2.5], [3.0, 2.6], [3.0, 1.7]], W - 0.1, 0.06);
  const box = new THREE.BoxGeometry(6.4, 2.9, W); box.translate(-0.9, 2.15, 0);
  const frame = new THREE.BoxGeometry(8.0, 0.25, 1.0); frame.translate(0, 0.62, 0);
  const [ty, rm] = wheels([3.1, -2.4, -3.4], 1.9, 0.5, 0.34);
  const [hf, hr] = lamps(4.26, -4.12, 0.95, W);
  return { L, W, H: 3.6, body: mergeAll([cabB, frame]), glass: cab, ty, rm, hf, hr, trim: trim(L, W, 0.4, 4.27, -4.13, 3.9, 2.0), box };
}
export const TYPES = { sedan: sedan(), suv: suv(), hatch: hatch(), pickup: pickup(), truck: boxTruck() };
const PAINTS = [0xf2f2f0, 0x1b1c1f, 0x8d939a, 0x2b4a7a, 0x7a1d1d, 0xb8bcc2, 0x2e3d33, 0x5a5f66, 0xd9d4c7, 0x9b2a24, 0x1f3550, 0xc9a24a];

/** a fleet: capacity per type; each frame call begin(), put(type, pos, heading vector, paintIdx), end() */
export class Fleet {
  constructor(scene, cap = { sedan: 120, suv: 90, hatch: 70, pickup: 40, truck: 18 }) {
    this.parts = {};
    for (const [k, T] of Object.entries(TYPES)) { const n = cap[k] || 0; if (!n) continue;
      const truckBoxM = k === "truck" ? new THREE.MeshStandardMaterial({ map: BRAND, roughness: 0.5 }) : null;
      const P = [["body", T.body, paintM, true], ["glass", T.glass, glassM, false], ["ty", T.ty, tyreM, false], ["rm", T.rm, rimM, false], ["hf", T.hf, headM, false], ["hr", T.hr, tailM, false], ["trim", T.trim, trimM, false]];
      if (T.box) P.push(["box", T.box, truckBoxM, false]);
      this.parts[k] = { T, n, used: 0, meshes: P.map(([nm, g, m, col]) => { const im = new THREE.InstancedMesh(g, m, n); im.count = 0; im.castShadow = true; im.receiveShadow = nm === "body"; im.frustumCulled = false; im.userData.col = col; scene.add(im); return im; }) };
    }
    this._m = new THREE.Matrix4(); this._q = new THREE.Quaternion(); this._c = new THREE.Color(); this._e = new THREE.Euler();
  }
  begin() { for (const p of Object.values(this.parts)) p.used = 0; }
  put(type, pos, dir, paint = 0, scale = 1) { const p = this.parts[type]; if (!p || p.used >= p.n) return;
    const i = p.used++; const yaw = Math.atan2(-dir.z, dir.x), pitch = Math.asin(Math.max(-1, Math.min(1, dir.y)));
    this._e.set(0, yaw, pitch, "YZX"); this._q.setFromEuler(this._e); this._m.compose(pos, this._q, V(scale, scale, scale));
    for (const im of p.meshes) { im.setMatrixAt(i, this._m); if (im.userData.col) im.setColorAt(i, this._c.set(PAINTS[paint % PAINTS.length])); } }
  end() { for (const p of Object.values(this.parts)) for (const im of p.meshes) { im.count = p.used; im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true; } }
  visible(v) { for (const p of Object.values(this.parts)) for (const im of p.meshes) im.visible = v; }
}
