// The mousepad's cloth at real size, so the camera can zoom from the desk down to single fibres without a cut:
// a woven patch (0.22 mm thread pitch, over-under plain weave) under the sensor spot, each thread a bundle of twisted
// ~24 µm fibres, plus loose fuzz. The same thread geometry gives the height field the sensor "photographs"
// (grazing light from the LED: slopes facing it bright, the far side and the gaps in shadow).
import { THREE, H } from "./kit/hd.js";
const { V } = H;
export const PT = 0.00022, TR = 0.000085, AMP = 0.000028, FR = 0.000012;
const hsh = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };

export function buildFibres(center, top, { half = 0.0022, per = 9 } = {}) {
  const G = new THREE.Group(); G.position.set(center.x, top, center.z);
  const mat = new THREE.MeshPhysicalMaterial({ color: 0x34343a, roughness: 0.42, sheen: 1, sheenRoughness: 0.35, sheenColor: new THREE.Color(0x9a9aa4), clearcoat: 0.2 });
  const n = Math.ceil(half / PT);
  const geos = [];
  const fibre = (fn) => { const pts = []; for (let i = 0; i <= 90; i++) pts.push(fn(i / 90)); return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 90, FR, 5, false); };
  for (let dir = 0; dir < 2; dir++) for (let j = -n; j <= n; j++) {
    const c = j * PT, sgn = dir ? -1 : 1;
    for (let k = 0; k < per; k++) { const ph = (k / per) * Math.PI * 2, rho = k === 0 ? 0 : 0.55 + 0.4 * hsh(j, k), tw = 2400 + 400 * hsh(k, j);
      geos.push(fibre((u) => { const s = -half + 2 * half * u;   // along the thread
        const yc = 0.00009 + sgn * AMP * Math.cos(Math.PI * s / PT + Math.PI * j);
        const a = ph + tw * s, o = TR * rho;
        const across = c + Math.cos(a) * o, up = yc + Math.sin(a) * o * 0.55;
        return dir ? V(across, up, s) : V(s, up, across); })); }
  }
  // fuzz: loose fibre ends standing out of the weave
  for (let k = 0; k < 70; k++) { const x0 = (hsh(k, 1) - 0.5) * 2 * half * 0.9, z0 = (hsh(k, 2) - 0.5) * 2 * half * 0.9, L = 0.0003 + 0.0008 * hsh(k, 3), a = hsh(k, 4) * Math.PI * 2, rise = 0.25 + 0.5 * hsh(k, 5);
    geos.push(fibre((u) => V(x0 + Math.cos(a) * L * u, 0.00016 + L * rise * Math.sin(Math.PI * 0.8 * u) * 0.6, z0 + Math.sin(a) * L * u + 0.00008 * Math.sin(9 * u)))); }
  const merged = mergeGeos(geos); const m = new THREE.Mesh(merged, mat); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; G.add(m);
  const under = new THREE.Mesh(new THREE.PlaneGeometry(2 * half, 2 * half), new THREE.MeshStandardMaterial({ color: 0x0b0b0d, roughness: 1 })); under.rotation.x = -Math.PI / 2; under.position.y = 0.00001; under.receiveShadow = true; G.add(under);
  G.userData.mat = mat; return G;
}
function mergeGeos(gs) { let nv = 0, ni = 0; for (const g of gs) { nv += g.attributes.position.count; ni += g.index.count; }
  const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), idx = new Uint32Array(ni); let ov = 0, oi = 0;
  for (const g of gs) { pos.set(g.attributes.position.array, ov * 3); nor.set(g.attributes.normal.array, ov * 3); const ix = g.index.array; for (let i = 0; i < ix.length; i++) idx[oi + i] = ix[i] + ov; ov += g.attributes.position.count; oi += ix.length; g.dispose(); }
  const m = new THREE.BufferGeometry(); m.setAttribute("position", new THREE.BufferAttribute(pos, 3)); m.setAttribute("normal", new THREE.BufferAttribute(nor, 3)); m.setIndex(new THREE.BufferAttribute(idx, 1)); return m; }

/** height of the weave (m above the pad top) at patch-local (x, z) — the same threads as the geometry */
export function weaveH(x, z) {
  let h = 0;
  const j = Math.round(z / PT), dz = z - j * PT; if (Math.abs(dz) < TR) h = Math.max(h, 0.00009 + AMP * Math.cos(Math.PI * x / PT + Math.PI * j) + TR * 0.55 * Math.sqrt(1 - (dz / TR) ** 2));
  const i = Math.round(x / PT), dx = x - i * PT; if (Math.abs(dx) < TR) h = Math.max(h, 0.00009 - AMP * Math.cos(Math.PI * z / PT + Math.PI * i) + TR * 0.55 * Math.sqrt(1 - (dx / TR) ** 2));
  return h + 0.000006 * (hsh(Math.floor(x * 4e4), Math.floor(z * 4e4)) - 0.5);
}
/** what one photo-site sees at patch-local (x, z): grazing light travelling +z (from the LED behind), with shadows */
export function seen(x, z, glass = false) {
  if (glass) return 0.1 + 0.02 * hsh(Math.floor(x * 3e4), Math.floor(z * 3e4));
  const h = weaveH(x, z), e = 0.000008, sl = (weaveH(x, z - e) - weaveH(x, z + e)) / (2 * e);   // + where the surface faces the light
  let lit = 1; const tanE = Math.tan(0.32);   // the LED's light arrives ~18° above the surface
  for (let s = 1; s <= 10; s++) { const d = s * 0.000025; if (weaveH(x, z - d) > h + d * tanE) { lit = 0.15; break; } }
  return Math.max(0.03, Math.min(1, (0.25 + 1.1 * sl) * lit + h / 0.0003));
}
export function frameImage(cx, cz, glass = false, N = 30, fov = 0.0015) { const a = new Float32Array(N * N);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) a[j * N + i] = seen(cx + ((i - N / 2 + 0.5) / N) * fov, cz + ((j - N / 2 + 0.5) / N) * fov, glass); return a; }
