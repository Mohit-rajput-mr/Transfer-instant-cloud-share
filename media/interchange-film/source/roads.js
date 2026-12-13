// Roads at real size (metres, y up; right-hand traffic). A Path is a plan curve (lines + arcs) sampled every 0.5 m with a
// smooth height profile; one builder turns a path into a real road: asphalt deck with painted markings (US style: 3.65 m
// lanes, white edge lines, 3 m dashes / 9 m gaps, double yellow centre on two-way roads), shoulders, concrete jersey barriers,
// and when it is off the ground a hollow concrete box girder on hammerhead piers (column + cap beam). Cars drive on the same
// paths (pos/tan at distance s, lateral lane offset), so the traffic always sits exactly on the asphalt.
import { THREE, H } from "./kit/hd.js";
const { V, clamp, smooth, lerp } = H;
export const LANE = 3.65, SHOULDER = 2.4;
export const right = (d) => V(-d.z, 0, d.x).normalize();   // driver's right-hand side for a heading d (y up)

/** plan path from segments: {line: len} | {arc: radius, turn: angle (+ = left, − = right)}; start p0 (x, z), heading h0 (rad, 0 = +x).
 *  height: f(u) with u = s / length (0..1) → y. */
export class Path {
  constructor(p0, h0, segs, height = () => 0, step = 0.5) {
    const pts = [[p0[0], p0[1], h0]]; let [x, z, h] = pts[0];
    for (const g of segs) {
      if (g.line != null) { const n = Math.max(1, Math.round(g.line / step)); for (let i = 1; i <= n; i++) pts.push([x + Math.cos(h) * (g.line * i) / n, z + Math.sin(h) * (g.line * i) / n, h]); x += Math.cos(h) * g.line; z += Math.sin(h) * g.line; }
      else { const R = g.arc, a = g.turn, n = Math.max(2, Math.round((Math.abs(a) * R) / step));
        // left turn in our frame (x east, z south, heading angle measured x→z) = negative angle change; keep "+ = left" for callers
        const sgn = a > 0 ? -1 : 1; const cx = x - sgn * Math.sin(h) * R, cz = z + sgn * Math.cos(h) * R;
        for (let i = 1; i <= n; i++) { const hh = h + (sgn * Math.abs(a) * i) / n; pts.push([cx + sgn * Math.sin(hh) * R, cz - sgn * Math.cos(hh) * R, hh]); }
        h += sgn * Math.abs(a); x = pts[pts.length - 1][0]; z = pts[pts.length - 1][1]; }
    }
    this.n = pts.length; this.step = step; this.len = (pts.length - 1) * step;
    this.P = pts.map(([px, pz], i) => V(px, height(i / (pts.length - 1)), pz));
    this.T = this.P.map((_, i) => { const a = this.P[Math.max(0, i - 1)], b = this.P[Math.min(this.n - 1, i + 1)]; return b.clone().sub(a).normalize(); });
    this.end = { x, z, h };
  }
  /** a path through plan points [[x, z], …] (centripetal Catmull-Rom), same height profile convention */
  static spline(pts2, height = () => 0, step = 0.5) {
    const c = new THREE.CatmullRomCurve3(pts2.map(([x, z]) => V(x, 0, z)), false, "centripetal"); const L = c.getLength(), n = Math.max(2, Math.round(L / step));
    const p = Object.create(Path.prototype); p.n = n + 1; p.step = L / n; p.len = L;
    p.P = c.getSpacedPoints(n).map((q, i) => V(q.x, height(i / n), q.z));
    p.T = p.P.map((_, i) => { const a = p.P[Math.max(0, i - 1)], b = p.P[Math.min(p.n - 1, i + 1)]; return b.clone().sub(a).normalize(); });
    const e = p.P[n], t = p.T[n]; p.end = { x: e.x, z: e.z, h: Math.atan2(t.z, t.x) }; return p; }
  /** a rotated copy (plan rotation θ about the origin, x→z positive) with a new height profile */
  rotated(th, height) { const p = Object.create(Path.prototype); p.n = this.n; p.step = this.step; p.len = this.len; const c = Math.cos(th), s = Math.sin(th);
    p.P = this.P.map((q, i) => V(q.x * c - q.z * s, height ? height(i / (this.n - 1)) : q.y, q.x * s + q.z * c));
    p.T = p.P.map((_, i) => { const a = p.P[Math.max(0, i - 1)], b = p.P[Math.min(p.n - 1, i + 1)]; return b.clone().sub(a).normalize(); }); return p; }
  /** position at distance s (clamped), plus lateral offset (+ = right of travel) and lift */
  at(s, off = 0, lift = 0, out = V()) { const f = clamp(s / this.step, 0, this.n - 1.001), i = Math.floor(f), k = f - i;
    out.lerpVectors(this.P[i], this.P[i + 1], k); const t = this.tan(s); const r = right(t); out.addScaledVector(r, off); out.y += lift; return out; }
  tan(s, out = V()) { const f = clamp(s / this.step, 0, this.n - 1.001), i = Math.floor(f), k = f - i; return out.lerpVectors(this.T[i], this.T[i + 1], k).normalize(); }
}
/** a smooth height profile: list of [u, y] knots, eased between them (zero slope at knots = no kinks) */
/** a road's height along its length, built like a real one: straight grades between the knots [u, y], joined at each
 *  knot by a parabolic vertical curve (half-length = 45 % of the shorter neighbouring grade) — slope continuous, no waves */
export const prof = (...K) => {
  const n = K.length, g = []; for (let i = 0; i < n - 1; i++) g.push((K[i + 1][1] - K[i][1]) / (K[i + 1][0] - K[i][0]));
  const h = K.map((k, i) => (i === 0 || i === n - 1 ? 0 : 0.45 * Math.min(K[i][0] - K[i - 1][0], K[i + 1][0] - K[i][0])));
  return (u) => { if (u <= K[0][0]) return K[0][1]; if (u >= K[n - 1][0]) return K[n - 1][1];
    let i = 1; while (i < n - 1 && u > K[i][0] + h[i]) i++;
    if (i < n - 1 && u >= K[i][0] - h[i]) { const a = K[i][0] - h[i], y0 = K[i][1] - g[i - 1] * h[i], d = u - a; return y0 + g[i - 1] * d + ((g[i] - g[i - 1]) * d * d) / (4 * h[i]); }
    const j = Math.min(i, n - 1) - 1; return K[j][1] + g[j] * (u - K[j][0]); };
};

// ---------------------------------------------------------------- materials (shared)
const noiseTex = (w, h, base, spread, dots = 0) => H.canvasTex(w, h, (g) => { const im = g.createImageData(w, h);
  for (let i = 0; i < w * h; i++) { const v = base + (Math.random() - 0.5) * spread; im.data[i * 4] = v; im.data[i * 4 + 1] = v; im.data[i * 4 + 2] = v * 1.02; im.data[i * 4 + 3] = 255; }
  g.putImageData(im, 0, 0); for (let i = 0; i < dots; i++) { g.fillStyle = `rgba(${Math.random() < 0.5 ? 20 : 200},${Math.random() < 0.5 ? 20 : 200},${Math.random() < 0.5 ? 20 : 200},0.35)`; g.fillRect(Math.random() * w, Math.random() * h, 1, 1); } });
export const MAT = {
  concrete: new THREE.MeshStandardMaterial({ color: 0xc9c3b6, roughness: 0.88, map: noiseTex(256, 256, 200, 40), side: THREE.DoubleSide }),
  concreteDark: new THREE.MeshStandardMaterial({ color: 0x9d978b, roughness: 0.9, map: noiseTex(256, 256, 190, 50) }),
  barrier: new THREE.MeshStandardMaterial({ color: 0xd8d3c8, roughness: 0.85, side: THREE.DoubleSide }),
  steel: new THREE.MeshStandardMaterial({ color: 0x8a8f94, roughness: 0.45, metalness: 0.8 }),
  rebar: new THREE.MeshStandardMaterial({ color: 0x8a4f2c, roughness: 0.7, metalness: 0.5 }),
  pole: new THREE.MeshStandardMaterial({ color: 0x9ea3a8, roughness: 0.5, metalness: 0.7 }),
  black: new THREE.MeshStandardMaterial({ color: 0x15171a, roughness: 0.6 }),
};
for (const m of [MAT.concrete.map, MAT.concreteDark.map]) { m.wrapS = m.wrapT = THREE.RepeatWrapping; m.repeat.set(3, 3); }

/** asphalt + markings texture, u across the full width (lanes + shoulders), v along 12 m */
const markCache = {};
function markTex(kind, lanes) {
  const key = kind + lanes; if (markCache[key]) return markCache[key];
  const W = 512, Hh = 512, width = lanes * LANE + 2 * SHOULDER, px = W / width;
  const t = H.canvasTex(W, Hh, (g) => {
    const im = g.createImageData(W, Hh);
    for (let i = 0; i < W * Hh; i++) { const v = 62 + Math.random() * 26 + (Math.random() < 0.02 ? 40 : 0); im.data[i * 4] = v; im.data[i * 4 + 1] = v; im.data[i * 4 + 2] = v + 3; im.data[i * 4 + 3] = 255; }
    g.putImageData(im, 0, 0);
    // tyre polish in each wheel path, faint oil stains in the lane centres
    for (let l = 0; l < lanes; l++) { const c = (SHOULDER + (l + 0.5) * LANE) * px;
      for (const w of [-0.8, 0.8]) { g.fillStyle = "rgba(20,20,22,0.18)"; g.fillRect(c + w * px - 0.3 * px, 0, 0.6 * px, Hh); }
      g.fillStyle = "rgba(10,10,10,0.12)"; g.fillRect(c - 0.25 * px, 0, 0.5 * px, Hh); }
    const line = (x, col, dash) => { g.fillStyle = col; const w = 0.15 * px; if (!dash) g.fillRect(x - w / 2, 0, w, Hh); else g.fillRect(x - w / 2, 0, w, Hh * 0.25); };
    line(SHOULDER * px, "#ecebe4", false); line((width - SHOULDER) * px, "#ecebe4", false);
    if (kind === "two") { const c = (SHOULDER + (lanes / 2) * LANE) * px; line(c - 0.12 * px, "#e7b628", false); line(c + 0.12 * px, "#e7b628", false);
      for (let l = 1; l < lanes / 2; l++) { line((SHOULDER + l * LANE) * px, "#ecebe4", true); line((width - SHOULDER - l * LANE) * px, "#ecebe4", true); } }
    else { line(SHOULDER * px, "#e7b628", false); for (let l = 1; l < lanes; l++) line((SHOULDER + l * LANE) * px, "#ecebe4", true); }   // one-way: yellow on the left edge
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 16; return (markCache[key] = t);
}

/** a ribbon along the path between lateral offsets a..b (right-positive), lifted dy; uv u across (0..1), v = s / vLen */
function ribbon(path, a, b, dy, vLen, s0 = 0, s1 = path.len, flip = false) {
  const n = Math.max(2, Math.round((s1 - s0) / 1.0)), pos = [], uv = [], idx = [];
  for (let i = 0; i <= n; i++) { const s = s0 + ((s1 - s0) * i) / n; for (const [o, u] of [[a, 0], [b, 1]]) { const p = path.at(s, o, dy); pos.push(p.x, p.y, p.z); uv.push(u, s / vLen); } }
  for (let i = 0; i < n; i++) { const q = i * 2; if (flip) idx.push(q, q + 2, q + 1, q + 1, q + 2, q + 3); else idx.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); }   // faces up
  const g = new THREE.BufferGeometry(); g.setIndex(idx); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals(); return g;
}
/** a profile (list of [lateral, up]) swept along the path (barriers, girders) */
function sweep(path, prof2, dy = 0, s0 = 0, s1 = path.len, closed = true) {
  const n = Math.max(2, Math.round((s1 - s0) / 1.0)), m = prof2.length, pos = [], idx = [];
  for (let i = 0; i <= n; i++) { const s = s0 + ((s1 - s0) * i) / n; for (const [o, u] of prof2) { const p = path.at(s, o, dy + u); pos.push(p.x, p.y, p.z); } }
  const M = closed ? m : m - 1;
  for (let i = 0; i < n; i++) for (let j = 0; j < M; j++) { const a = i * m + j, b = i * m + ((j + 1) % m), c = a + m, d = b + m; idx.push(a, c, b, b, c, d); }
  const g = new THREE.BufferGeometry(); g.setIndex(idx); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); return g;
}
const JERSEY = (side) => [[0, 0], [0.38 * side, 0], [0.33 * side, 0.08], [0.2 * side, 0.33], [0.12 * side, 0.81], [0, 0.81]].map(([o, u]) => [o, u]);
/** hollow box girder cross-section under a deck of half-width hw (outer skin; the hollow cells show in the cutaway) */
const BOX = (hw, d) => [[-hw, 0], [hw, 0], [hw * 0.92, -0.25], [hw * 0.62, -d], [-hw * 0.62, -d], [-hw * 0.92, -0.25]];

/** build a road. opts: lanes, kind ("two" | "one"), ground (true = on the terrain), barriers, color tint, deck depth.
 *  returns a group with userData { path, width, piers: [{p, h}], level } */
export function road(path, { lanes = 2, kind = "one", barriers = true, depth = 2.2, pierEvery = 32, s0 = 0, s1 = path.len, name = "", noPier = () => false, straddle = false } = {}) {
  const G = new THREE.Group(); G.name = name;
  const width = lanes * LANE + 2 * SHOULDER, hw = width / 2;
  // the path runs along the road centre; lateral offsets measured from it (+ right)
  const deck = new THREE.Mesh(ribbon(path, -hw, hw, 0.03, 12, s0, s1), new THREE.MeshStandardMaterial({ map: markTex(kind, lanes), roughness: 0.92, metalness: 0 }));
  deck.receiveShadow = true; deck.castShadow = true; G.add(deck);
  // deck edge (slab thickness) + underside, and the girder where it is off the ground
  const air = (s) => path.at(s).y > 0.6;
  const spans = []; let st = null; for (let s = s0; s <= s1; s += 1) { const a = air(s); if (a && st === null) st = s; if ((!a || s + 1 > s1) && st !== null) { spans.push([st, s]); st = null; } }
  for (const [a, b] of spans) {
    const gir = new THREE.Mesh(sweep(path, BOX(hw, depth), 0.0, a, b), MAT.concrete); gir.castShadow = gir.receiveShadow = true; gir.userData.girder = true; G.add(gir);
    // hammerhead piers on firm ground
    for (let s = a + pierEvery / 2; s < b - 4; s += pierEvery) { const p = path.at(s); if (p.y < 3) continue;
      if (noPier(p.x, p.z)) { if (straddle && p.y - depth > 19) G.add(bent(path, s, p, depth, width, noPier)); continue; }
      const t = path.tan(s), h = p.y - depth, pier = new THREE.Group(); pier.position.set(p.x, 0, p.z); pier.rotation.y = Math.atan2(-t.z, t.x) + Math.PI / 2;
      const colW = Math.min(2.6, 1.4 + h * 0.03);
      const col = new THREE.Mesh(new THREE.BoxGeometry(colW, h - 1.6, colW * 1.25), MAT.concrete); col.position.y = (h - 1.6) / 2; pier.add(col);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(width * 0.72, 1.6, colW * 1.4), MAT.concrete); cap.position.y = h - 0.8; pier.add(cap);
      // chamfers so it reads as cast concrete, not a box
      col.geometry = new THREE.CylinderGeometry(colW * 0.62, colW * 0.62, h - 1.6, 12); col.scale.z = 1.25;
      pier.traverse((o) => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; o.userData.pier = true; } });
      pier.userData = { s, h, top: p.y - depth }; G.add(pier); }
  }
  if (barriers) for (const sd of [-1, 1]) { const b = new THREE.Mesh(sweep(path, JERSEY(-sd).map(([o, u]) => [sd * hw + o, u]), 0.02, s0, s1), MAT.barrier); b.castShadow = b.receiveShadow = true; G.add(b); }
  G.userData = { path, width, lanes, kind, s0, s1 };
  return G;
}

/** a straddle bent: where the ground under a high deck is taken by lower roads, two columns stand clear on either side
 *  and a cap beam spans across under the deck (how real stacks carry their top ramps over the highways) */
function bent(path, s, p, depth, width, noPier) {
  const t = path.tan(s), r = right(t), top = p.y - depth, G = new THREE.Group();
  const side = (sg) => { for (let o = 6; o < 46; o += 1) { const q = p.clone().addScaledVector(r, sg * o); if (!noPier(q.x, q.z)) return o + 1.5; } return null; };
  const oL = side(-1), oR = side(1); if (oL === null || oR === null) return G;
  const colW = Math.min(2.6, 1.4 + top * 0.03);
  for (const [sg, o] of [[-1, oL], [1, oR]]) { const q = p.clone().addScaledVector(r, sg * o); const c = new THREE.Mesh(new THREE.CylinderGeometry(colW * 0.6, colW * 0.66, top - 1.0, 14), MAT.concrete); c.position.set(q.x, (top - 1.0) / 2, q.z); G.add(c); }
  const span = oL + oR, mid = p.clone().addScaledVector(r, (oR - oL) / 2);
  const cap = new THREE.Mesh(new THREE.BoxGeometry(span + colW, 2.0, colW * 1.1), MAT.concrete); cap.position.set(mid.x, top - 1.0, mid.z); cap.rotation.y = Math.atan2(-r.z, r.x); G.add(cap);
  G.traverse((o) => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; o.userData.pier = true; } });
  G.userData = { s, h: top, top, bent: true }; return G;
}

/** lane centre offset for lane l (0 = rightmost) on a one-way road of n lanes, or on the right half of a two-way road */
export const laneOff = (l, n, kind = "one") => kind === "two" ? (n / 2 - l - 0.5) * LANE : ((n - 1) / 2 - l) * LANE;

// ---------------------------------------------------------------- street furniture
export function stopSign() {
  const g = new THREE.Group();
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 2.2, 8), MAT.pole); post.position.y = 1.1; g.add(post);
  const t = H.canvasTex(256, 256, (c) => { c.fillStyle = "#fff"; c.beginPath(); for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2 + Math.PI / 8; c.lineTo(128 + 126 * Math.cos(a), 128 + 126 * Math.sin(a)); } c.fill();
    c.fillStyle = "#c4161c"; c.beginPath(); for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2 + Math.PI / 8; c.lineTo(128 + 116 * Math.cos(a), 128 + 116 * Math.sin(a)); } c.fill();
    c.fillStyle = "#fff"; c.font = "bold 78px Arial"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText("STOP", 128, 132); });
  const face = new THREE.Mesh(new THREE.CircleGeometry(0.38, 8, Math.PI / 8), new THREE.MeshStandardMaterial({ map: t, roughness: 0.5 })); face.position.set(0, 2.05, 0.03); g.add(face);
  const back = new THREE.Mesh(new THREE.CircleGeometry(0.38, 8, Math.PI / 8), MAT.pole); back.position.set(0, 2.05, 0.02); back.rotation.y = Math.PI; g.add(back);
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; }); return g;
}
/** a mast-arm traffic signal: pole + arm reaching over the lanes, one head per lane (3 lights + left arrow head) */
export function signal(armLen = 9, heads = 2) {
  const g = new THREE.Group(), lamps = [];
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 6.4, 12), MAT.pole); pole.position.y = 3.2; g.add(pole);
  const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.11, armLen, 10), MAT.pole); arm.rotation.z = Math.PI / 2; arm.position.set(-armLen / 2, 6.0, 0); g.add(arm);
  for (let i = 0; i < heads; i++) { const hd = new THREE.Group(); hd.position.set(-armLen + 1.2 + i * 3.4, 5.35, 0.05);
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.42, 1.25, 0.3), new THREE.MeshStandardMaterial({ color: 0x1c1d1a, roughness: 0.6 })); hd.add(box);
    const bp = new THREE.Mesh(new THREE.BoxGeometry(0.62, 1.45, 0.04), MAT.black); bp.position.z = -0.16; hd.add(bp);
    const L = [];
    for (const [j, col] of [[0, 0xff2a1a], [1, 0xffb020], [2, 0x20ff70]]) { const lens = new THREE.Mesh(new THREE.CircleGeometry(0.14, 20), new THREE.MeshBasicMaterial({ color: 0x222222, toneMapped: false })); lens.position.set(0, 0.4 - j * 0.4, 0.152); lens.userData.on = new THREE.Color(col).multiplyScalar(3.2); lens.userData.off = new THREE.Color(col).multiplyScalar(0.07); hd.add(lens); L.push(lens);
      const visor = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.22, 16, 1, true, -Math.PI / 2, Math.PI), new THREE.MeshStandardMaterial({ color: 0x1c1d1a, roughness: 0.6, side: THREE.DoubleSide })); visor.rotation.x = Math.PI / 2; visor.position.set(0, 0.42 - j * 0.4, 0.26); hd.add(visor); }
    g.add(hd); lamps.push(L); }
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  /** state per head: "r" | "y" | "g" */
  g.userData.set = (states) => lamps.forEach((L, i) => { const s = states[i] || states[0]; L.forEach((ln, j) => ln.material.color.copy(("ryg"[j] === s) ? ln.userData.on : ln.userData.off)); });
  g.userData.set(["r"]); return g;
}
