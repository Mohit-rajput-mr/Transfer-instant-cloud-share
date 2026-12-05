// Procedural airliner / tanker (metres, nose toward +x, up +y, wings along z). Lofted fuselage + wings, PBR paint, real proportions.
import { THREE, V, pbr, paint, metal, sh, canvasTex, clamp, sm, lerp } from "./engine.js";

function grid(nu, nv, f, flip = false) { // f(i,j)->[x,y,z,u,v]; indexed BufferGeometry
  const pos = [], uv = [], idx = [];
  for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const q = f(i / nu, j / nv); pos.push(q[0], q[1], q[2]); uv.push(q[3], q[4]); }
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = i * (nv + 1) + j, b = a + 1, c = a + nv + 1, d = c + 1; if (flip) idx.push(a, b, c, b, d, c); else idx.push(a, c, b, b, c, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
// NACA-ish symmetric section thickness (t = thickness ratio)
const foil = (x, t) => 5 * t * (0.2969 * Math.sqrt(x) - 0.126 * x - 0.3516 * x * x + 0.2843 * x * x * x - 0.1015 * x ** 4);

export function fuselageGeo(L, R, o = {}) {
  const hump = o.hump || 0, tailLift = o.tailLift ?? 0.1 * L;
  const rad = (x) => { // x in metres from nose tip
    const nose = o.nose ?? 0.2 * L, tail0 = o.tail0 ?? 0.62 * L;
    if (x < nose) { const k = x / nose; return R * Math.pow(1 - Math.pow(1 - k, 2.3), 0.5); }
    if (x < tail0) return R;
    const k = (x - tail0) / (L - tail0); return R * (1 - (1 - (o.tailR ?? 0.1)) * Math.pow(sm(k), 1.15));
  };
  const cl = (x) => { const k = clamp((x - (o.tail0 ?? 0.62 * L)) / (L - (o.tail0 ?? 0.62 * L))); return -R * 0.35 * (1 - clamp(x / (0.18 * L))) + tailLift * k * k; };
  return grid(220, 72, (u, v) => {
    const x = u * L, th = v * Math.PI * 2, r = rad(x); let y = r * Math.cos(th), z = r * Math.sin(th) * (o.wide || 1);
    if (hump && y > 0) { const h = hump * Math.sin(Math.PI * clamp((x - 0.06 * L) / (0.42 * L))) ** 1.4; y += h * Math.pow(y / R, 2.5) * (1 - Math.abs(z) / (R * 1.4)); }
    return [L - x, y + cl(x), z, v, 1 - u];
  }, true);
}
function wingGeo(side, a) { // a: {root,tip,span,x0,sweepDeg,dihedralDeg,tr,tt,y0,twist}
  const tan = Math.tan((a.sweepDeg * Math.PI) / 180), td = Math.tan((a.dihedralDeg * Math.PI) / 180);
  return grid(26, 40, (u, v) => {
    const s = u, zz = a.z0 + s * a.span, c = lerp(a.root, a.tip, Math.pow(s, 0.9)), le = a.x0 - tan * s * a.span;
    const th = lerp(a.tr, a.tt, s), ang = v * Math.PI * 2, cx = 0.5 * (1 + Math.cos(ang)), upper = v < 0.5 ? 1 : -1;
    const yy = upper * foil(clamp(cx), th) * c, xx = le - cx * c;
    return [xx, a.y0 + td * s * a.span + yy - cx * c * Math.tan(0.03), side * zz, v, u];
  }, side < 0);
}
function nacelle(len, D, fanC) {
  const g = new THREE.Group();
  const pr = [[0, 0.0], [0.03, 0.46], [0.1, 0.52], [0.35, 0.5], [0.7, 0.44], [0.9, 0.3], [1, 0.16]].map(([a, b]) => new THREE.Vector2(b * D, a * len));
  const body = sh(new THREE.Mesh(new THREE.LatheGeometry(pr, 40), metal(0xd9dde2, 0.28, { clearcoat: 0.6 }))); body.rotation.z = Math.PI / 2; body.position.x = len * 0.5; body.scale.set(1, 1, 1); g.add(body);
  const fan = new THREE.Mesh(new THREE.CircleGeometry(D * 0.46, 48), new THREE.MeshStandardMaterial({ map: fanC, roughness: 0.4, metalness: 0.8 })); fan.rotation.y = Math.PI / 2; fan.position.x = len * 0.5 - len * 0.045; g.add(fan);
  const cone = sh(new THREE.Mesh(new THREE.ConeGeometry(D * 0.13, D * 0.22, 24), metal(0xcfd3d8, 0.3))); cone.rotation.z = -Math.PI / 2; cone.position.x = len * 0.5 - len * 0.045 + D * 0.08; g.add(cone);
  g.userData.fan = fan; return g;
}
const fanTex = () => canvasTex(256, 256, (c) => { c.fillStyle = "#15171a"; c.fillRect(0, 0, 256, 256); c.translate(128, 128); for (let i = 0; i < 26; i++) { c.rotate((Math.PI * 2) / 26); c.fillStyle = i % 2 ? "#8b9097" : "#6b7077"; c.beginPath(); c.moveTo(14, 0); c.lineTo(122, -14); c.lineTo(122, 18); c.closePath(); c.fill(); } });
function livery(kind) {
  return canvasTex(2048, 1024, (c, w, h) => { // u(across)=around, v(down)=along fuselage; side faces at u=.25 and .75 (th=pi/2 -> v coordinate = th/2pi = .25)
    // texture x = v(around), texture y = u(along). Our geometry uv=(v,u): x=around, y=along -> flipY handled by CanvasTexture, so y=0 at nose.
    c.fillStyle = "#f4f6f8"; c.fillRect(0, 0, w, h);
    const base = kind === "af1" ? "#5aa6dc" : "#aab2ba"; const stripe = "#0f2f7a", gold = "#c8a02a";
    const rows = (x0, x1, y0, y1, col) => { c.fillStyle = col; c.fillRect(x0, y0, x1 - x0, y1 - y0); };
    if (kind === "af1") {
      // lower fuselage light blue below ~ the cheat line, both sides (around 0.25 +- 0.18 and 0.75 +- 0.18 are sides; bottom is around 0.5)
      for (const cx of [0.25, 0.75]) { const x = cx * w; rows(x - 0.24 * w, x + 0.24 * w, 0, h, "#f4f6f8"); }
      c.fillStyle = base; c.fillRect(0.38 * w, 0, 0.24 * w, h); // belly
      for (const [a, b] of [[0.30, 0.38], [0.62, 0.70]]) { const g = c.createLinearGradient(a * w, 0, b * w, 0); g.addColorStop(0, a < 0.5 ? "#f4f6f8" : base); g.addColorStop(1, a < 0.5 ? base : "#f4f6f8"); c.fillStyle = g; c.fillRect(a * w, 0, (b - a) * w, h); }
      // cheat line: deep blue stripe with gold pinstripe, around +-0.12 of the side
      for (const cx of [0.25, 0.75]) { const x = cx * w; c.fillStyle = stripe; c.fillRect(x + 0.085 * w, 0.015 * h, 0.05 * w, h); c.fillStyle = gold; c.fillRect(x + 0.07 * w, 0.015 * h, 0.012 * w, h); }
      // nose cap blue, tail blue
      const ng = c.createLinearGradient(0, 0, 0, 0.19 * h); ng.addColorStop(0, stripe); ng.addColorStop(0.7, stripe); ng.addColorStop(1, "rgba(15,47,122,0)"); c.fillStyle = ng; c.fillRect(0, 0, w, 0.19 * h);
      c.fillStyle = gold; c.fillRect(0, 0.18 * h, w, 3);
      // windows (passenger) both sides
      c.fillStyle = "#0b1118"; for (const cx of [0.25, 0.75]) for (let i = 0; i < 38; i++) { const x = cx * w - 0.03 * w, y = (0.27 + i * 0.0138) * h; c.beginPath(); c.roundRect(x, y, 15, 20, 7); c.fill(); }
      // cockpit windows
      c.fillStyle = "#0b1118"; for (const cx of [0.25, 0.75]) for (let k = 0; k < 6; k++) { c.beginPath(); c.roundRect(cx * w - 0.02 * w + (cx > 0.5 ? -k : k) * 16 - 25, (0.075 + k * 0.004) * h, 15, 30, 4); c.fill(); }
      // titles
      c.save(); c.fillStyle = "#1a2a52"; c.font = "700 36px Georgia, serif"; for (const cx of [0.25, 0.75]) { c.save(); c.translate(cx * w - 0.145 * w, 0.43 * h); c.rotate(cx < 0.5 ? Math.PI / 2 : Math.PI / 2); c.fillText("UNITED STATES OF AMERICA", 0, 0); c.restore(); } c.restore();
    } else {
      c.fillStyle = "#cfd5db"; c.fillRect(0, 0, w, h);
      for (const cx of [0.25, 0.75]) { const x = cx * w; c.fillStyle = "#223a66"; c.fillRect(x + 0.06 * w, 0.02 * h, 0.035 * w, h); c.fillStyle = "#e4e8ec"; c.fillRect(x - 0.2 * w, 0, 0.26 * w, 0.995 * h); }
      c.fillStyle = "#0b1118"; for (const cx of [0.25, 0.75]) for (let i = 0; i < 28; i++) { c.beginPath(); c.roundRect(cx * w - 0.02 * w, (0.27 + i * 0.018) * h, 11, 15, 6); c.fill(); }
      c.fillStyle = "#223a66"; c.font = "700 30px Arial"; for (const cx of [0.25, 0.75]) { c.save(); c.translate(cx * w - 0.12 * w, 0.5 * h); c.rotate(Math.PI / 2); c.fillText("UNITED STATES AIR FORCE", 0, 0); c.restore(); }
    }
  });
}
// kind: "af1" (VC-25A: 747-200B, 70.6 m, span 59.6 m) or "kc135" (3.8 m fuselage, 41.5 m, span 39.9 m)
export function airliner(kind = "af1") {
  const af = kind === "af1", g = new THREE.Group();
  const L = af ? 70.6 : 41.5, R = af ? 3.25 : 1.95;
  const fm = paint(0xffffff, { map: livery(kind), roughness: 0.35, clearcoat: 0.8 });
  const fus = sh(new THREE.Mesh(fuselageGeo(L, R, af ? { hump: 2.2, wide: 1 } : { hump: 0, tailLift: 4 }), fm)); fus.position.x = -L * 0.45; g.add(fus);
  g.userData.fus = fus;
  const wing = af ? { root: 17, tip: 4.1, span: 29.8, x0: 0.17 * L, sweepDeg: 37.5, dihedralDeg: 6.5, tr: 0.12, tt: 0.085, y0: -R * 0.55, z0: R * 0.8 }
    : { root: 10.5, tip: 2.4, span: 19.9, x0: 0.17 * L, sweepDeg: 35, dihedralDeg: 7, tr: 0.12, tt: 0.08, y0: -R * 0.3, z0: R * 0.7 };
  const wm = paint(af ? 0xe6eaee : 0xcfd5db, { roughness: 0.4 });
  for (const s of [1, -1]) { const w = sh(new THREE.Mesh(wingGeo(s, wing), wm)); w.material.side = THREE.DoubleSide; g.add(w); }
  // engines
  const eng = af ? [[8, 12], [-0.5, 24]] : [[6, 7.2], [2.2, 14.2]];
  const ft = fanTex(); g.userData.fans = [];
  for (const s of [1, -1]) for (const [ex, ez] of eng) {
    const hasTilt = s; const n = nacelle(af ? 5.6 : 4.2, af ? 2.7 : 1.9, ft); const lex = wing.x0 - (Math.abs(ez) - wing.z0) * Math.tan((wing.sweepDeg * Math.PI) / 180);
    n.position.set(lex + (af ? 4.2 : 3.2), wing.y0 + (ez - wing.z0) * Math.tan((wing.dihedralDeg * Math.PI) / 180) - (af ? 2.3 : 1.8), s * ez); g.add(n); g.userData.fans.push(n.userData.fan);
    const py = sh(new THREE.Mesh(new THREE.BoxGeometry(af ? 6.2 : 4.6, af ? 1.7 : 1.3, 0.35), wm)); py.position.set(n.position.x + 1, n.position.y + (af ? 1.5 : 1.1), n.position.z); g.add(py);
  }
  // tail fin + stabilisers
  const fin = sh(new THREE.Mesh(grid(18, 30, (u, v) => { const ang = v * Math.PI * 2, cx = 0.5 * (1 + Math.cos(ang)), up = v < 0.5 ? 1 : -1, h = u * (af ? 11.5 : 7.4), c = lerp(af ? 14 : 8.5, af ? 5.5 : 3.6, u), le = (af ? 11 : 6.5) - Math.tan(0.62) * h; return [le - cx * c, h, up * foil(cx, 0.09) * c, v, u]; }), af ? paint(0x153a80, { roughness: 0.4 }) : paint(0xdde2e8, { roughness: 0.4 })));
  fin.material.side = THREE.DoubleSide; fin.position.set(-0.23 * L - (af ? 11 : 6.5), R * 0.7, 0); g.add(fin);
  const stabW = { root: af ? 9 : 5.6, tip: af ? 3.2 : 2.2, span: af ? 11.2 : 7.2, x0: -0.25 * L, sweepDeg: 35, dihedralDeg: 6, tr: 0.09, tt: 0.07, y0: R * 0.9 + (af ? 1.6 : 1.4), z0: 0.6 };
  for (const s of [1, -1]) { const w = sh(new THREE.Mesh(wingGeo(s, stabW), wm)); w.material.side = THREE.DoubleSide; g.add(w); }
  g.userData.L = L; g.userData.R = R; g.userData.wing = wing; g.userData.noseX = L * 0.45; // nose tip in group space
  return g;
}
// height of the fuselage top (y) at group-space x, for placing things on the skin
export const topY2 = 0;
export const topY = (kind, gx) => { const af = kind === "af1"; const L = af ? 70.6 : 41.5, R = af ? 3.25 : 1.95, x = gx + L * 0.45; const nose = 0.2 * L; const r = x < nose ? R * Math.pow(1 - Math.pow(1 - x / nose, 2.3), 0.5) : R; const cl = -R * 0.35 * (1 - clamp(x / (0.18 * L))); let h = 0; if (af) h = 2.2 * Math.pow(Math.sin(Math.PI * clamp((x - 0.06 * L) / (0.42 * L))), 1.4); return r + cl + h; };

// ---- refuelling receptacle on top of the nose: hinged door + funnel + latch ring (group-space) ----
export function receptacle(plane) {
  const g = new THREE.Group(); const gx = 28.6, y = topY("af1", gx);
  g.position.set(gx, y - 0.05, 0); g.rotation.z = -0.09; // follows the nose-top slope
  const hole = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.5, 32, 1, true), new THREE.MeshStandardMaterial({ color: 0x15181c, roughness: 0.7, side: THREE.BackSide })); hole.position.y = -0.2; g.add(hole);
  const funnel = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.12, 0.5, 32, 1, true), metal(0xb0b6bd, 0.3, { side: THREE.DoubleSide }))); funnel.position.y = -0.2; g.add(funnel);
  const ring = sh(new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.025, 12, 40), metal(0xdfe3e8, 0.2))); ring.rotation.x = Math.PI / 2; ring.position.y = 0.01; g.add(ring);
  const lights = []; for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; const l = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), new THREE.MeshBasicMaterial({ color: 0x3dff8c })); l.position.set(Math.cos(a) * 0.4, 0.02, Math.sin(a) * 0.4); l.visible = false; g.add(l); lights.push(l); }
  // door: a rounded panel hinged at the front edge, pivot on +x side of the opening
  const pivot = new THREE.Group(); pivot.position.set(0.78, 0.0, 0); g.add(pivot);
  const door = sh(new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.07, 1.0), paint(0xf4f6f8, { roughness: 0.4 }))); door.position.set(-0.75, 0.01, 0); pivot.add(door);
  const rim = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.012, 1.06), new THREE.MeshStandardMaterial({ color: 0x20262e, roughness: 0.8 })); rim.position.set(0, -0.012, 0); g.add(rim);
  const dogs = [0, 1, 2].map((i) => { const a = (i / 3) * Math.PI * 2 + 0.5; const d = sh(new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.07, 0.14), metal(0xe0b030, 0.3))); d.userData.a = a; g.add(d); return d; });
  plane.add(g);
  return { g, pivot, lights, door, dogs, open(a) { pivot.rotation.z = a * 1.25; }, latch(k) { dogs.forEach((d) => { const rr = lerp(0.36, 0.2, k); d.position.set(Math.cos(d.userData.a) * rr, -0.12, Math.sin(d.userData.a) * rr); d.rotation.y = -d.userData.a; d.visible = k > 0.001 || false; }); }, world() { return g.localToWorld(V(0, 0.05, 0)); } };
}
// ---- tanker boom: pivot under the tail, arm local +x = along the boom; telescoping tube + V "ruddevators" ----
export function boom(tanker) {
  const L = tanker.userData.L, pv = new THREE.Group(); pv.position.set(-0.45 * L + 4.8, -1.55, 0); tanker.add(pv);
  const arm = new THREE.Group(); pv.add(arm);
  const mat = paint(0xdfe3e8, { roughness: 0.4 }), band = new THREE.MeshStandardMaterial({ color: 0xd8a21d, roughness: 0.6 });
  const cyl = (r0, r1, len, m, x) => { const c = sh(new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, len, 24), m)); c.rotation.z = Math.PI / 2; c.position.x = x; return c; };
  arm.add(cyl(0.24, 0.2, 9, mat, 4.5));
  for (const x of [1.6, 6.8]) arm.add(cyl(0.245, 0.245, 0.16, band, x));
  const inner = new THREE.Group(); inner.position.x = 6; arm.add(inner); inner.add(cyl(0.125, 0.125, 6.4, metal(0xcfd4da, 0.25), 3.2));
  const nz = sh(new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.4, 16), metal(0xb7bdc4, 0.2))); nz.rotation.z = -Math.PI / 2; nz.position.x = 6.6; inner.add(nz);
  const rud = []; const wingGeo = new THREE.BoxGeometry(1.05, 0.04, 1.8);
  for (const s of [1, -1]) { const p = new THREE.Group(); p.position.set(8.3, 0, 0); const w = sh(new THREE.Mesh(wingGeo, mat)); w.position.set(0, 0, s * 0.9); p.add(w); arm.add(p); rud.push(p); }
  const stripe = canvasTex(128, 16, (c, w, h) => { c.fillStyle = "#3a2a00"; c.fillRect(0, 0, w, h); for (let i = 0; i < 8; i++) { c.fillStyle = "#ffcf40"; c.fillRect(i * 16, 0, 9, h); } }); stripe.wrapS = THREE.RepeatWrapping; stripe.repeat.set(10, 1);
  const flow = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 12.6, 16, 1, true), new THREE.MeshBasicMaterial({ map: stripe, transparent: true, opacity: 0.95, toneMapped: false, blending: THREE.AdditiveBlending, depthWrite: false })); flow.rotation.z = Math.PI / 2; flow.position.x = 6.6; flow.visible = false; arm.add(flow);
  const api = { pv, arm, inner, flow, stripe,
    set(down, ext, rudAng = 0) { arm.rotation.z = Math.PI + down; inner.position.x = 6 + ext * 4.2 - 4.2 * 0; rud.forEach((p, i) => { p.rotation.x = (i ? -1 : 1) * (0.72 + rudAng); }); },
    tipWorld() { return inner.localToWorld(V(6.8, 0, 0)); } };
  api.set(0.6, 0); return api;
}
