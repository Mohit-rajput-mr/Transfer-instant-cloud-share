// Gotthard Base Tunnel: straight through the Alps. The owner's reference film ("Nothing to the great Alps tunnel"), its story
// told again with verified facts and real data.
// REAL DATA: the terrain is the real Gotthard massif from open elevation data (AWS Terrain Tiles, "terrarium" zoom 11, ~52 m a
// pixel; SRTM and other public sources), true scale, no vertical exaggeration. Routes are drawn approximately.
// Facts (AlpTransit Gotthard / Swiss government fact sheet, Herrenknecht, TunnelTalk, Britannica): 57 km long; highest point
// 549 m (north portal Erstfeld ~460 m, south portal Bodio ~312 m); the old line's summit tunnel reaches ~1,150 m and the line
// climbs through loop/spiral tunnels (Wassen); max. overburden ~2,300 m; rock up to ~45 °C; fans and cooling units fed the
// workings; waterproofing + drainage under the tracks; two single-track tubes linked by cross passages every ~325 m; five
// sections (Erstfeld, Amsteg, Sedrun, Faido, Bodio), Sedrun reached through two ~800 m vertical shafts; on 15 Oct 2010 the
// TBM "Sissi" (Herrenknecht Gripper S-210, Ø 9.43 m) broke through from Faido into the Sedrun drill-and-blast heading,
// off by 8 cm horizontally and 1 cm vertically.
import { THREE, H, RoundedBoxGeometry } from "./kit/hd.js";
import { makePhone, screen, green, rr, img } from "./kit/orbiset.js";
const { V, clamp, ease, smooth, out, back, lerp, win, prog, at, end, fr, move, look, callout, title, hudEl, hudShow, flash, metal, paint, matte, glow, sh } = H;
const scene = H.scene, TAU = Math.PI * 2;
const texL = new THREE.TextureLoader();
const tex = (u, srgb = false, rx = 1, ry = rx) => { const t = texL.load(u); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
const hash = (s) => { const x = Math.sin(s * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
H.floor.visible = false; H.backdrop.visible = false;
function camRange(near, far) { if (H.cam.near !== near || H.cam.far !== far) { H.cam.near = near; H.cam.far = far; H.cam.updateProjectionMatrix(); } }
const NOISE = `
float hh(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float nz(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hh(i), hh(i + vec3(1,0,0)), f.x), mix(hh(i + vec3(0,1,0)), hh(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(hh(i + vec3(0,0,1)), hh(i + vec3(1,0,1)), f.x), mix(hh(i + vec3(0,1,1)), hh(i + vec3(1,1,1)), f.x), f.y), f.z); }
float fbm(vec3 p){ float a = 0.5, s = 0.0; for (int i = 0; i < 5; i++) { s += a * nz(p); p = p * 2.03 + 3.1; a *= 0.5; } return s; }`;

// =====================================================================================================================
// THE REAL TERRAIN. 1 unit = 10 m. DEM 1024×1792 px at 52.52 m; meshed at half resolution (105 m), shaded per pixel from the
// full-resolution heightmap (normals + sun shadows ray-marched through it).
// =====================================================================================================================
const PXM = 52.52, U = 10, DW = 1024, DH = 1792, K = PXM / U;               // K: units per DEM pixel
const DEM = new Uint16Array(await (await fetch("ref/dem/h11.bin")).arrayBuffer());
const PLACES = await (await fetch("ref/dem/places.json")).json();
const hAt = (px, py) => { const x = clamp(px, 0, DW - 1.001), y = clamp(py, 0, DH - 1.001), x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0;
  const g = (i, j) => DEM[(y0 + j) * DW + x0 + i]; return lerp(lerp(g(0, 0), g(1, 0), fx), lerp(g(0, 1), g(1, 1), fx), fy); };   // metres
const W2 = (px, py, hm) => V((px - DW / 2) * K, hm / U, (py - DH / 2) * K);   // DEM pixel + metres → world
const PW = (name, dh = 0) => { const p = PLACES[name]; return W2(p[0], p[1], hAt(p[0], p[1]) + dh); };
const SUN = V(-0.55, 0.42, -0.72).normalize();      // low morning sun from the south-east (north is −z)
const HAZE = new THREE.Color(0.5, 0.62, 0.8);
const TU = { uSun: { value: SUN }, uX: { value: 0 }, uHM: { value: null }, uK: { value: K }, uDim: { value: new THREE.Vector2(DW, DH) }, uHaze: { value: HAZE }, uFog: { value: 1 } };
{ const hf = new Float32Array(DW * DH); for (let i = 0; i < hf.length; i++) hf[i] = DEM[i] / U;
  const ht = new THREE.DataTexture(hf, DW, DH, THREE.RedFormat, THREE.FloatType); ht.magFilter = ht.minFilter = THREE.LinearFilter; ht.needsUpdate = true; TU.uHM.value = ht; }
const TERR = new THREE.Group(); scene.add(TERR);
{ const S = 2, nx = DW / S, ny = DH / S, pos = new Float32Array(nx * ny * 3), uv = new Float32Array(nx * ny * 2);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const px = i * S + 0.5, py = j * S + 0.5, k = j * nx + i, w = W2(px, py, hAt(px, py)); pos.set([w.x, w.y, w.z], k * 3); uv.set([px / DW, py / DH], k * 2); }
  const idx = new Uint32Array((nx - 1) * (ny - 1) * 6); let n = 0;
  for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) { const a = j * nx + i, b = a + 1, c = a + nx, d = c + 1; idx.set([a, c, b, b, c, d], n); n += 6; }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.BufferAttribute(uv, 2)); g.setIndex(new THREE.BufferAttribute(idx, 1));
  const m = new THREE.ShaderMaterial({ uniforms: TU, transparent: true,
    vertexShader: `varying vec2 vUv; varying vec3 vW; void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `uniform vec3 uSun; uniform float uX; uniform sampler2D uHM; uniform float uK; uniform vec2 uDim; uniform vec3 uHaze; uniform float uFog; varying vec2 vUv; varying vec3 vW; ${NOISE}
      float H(vec2 uv){ return texture2D(uHM, uv).r; }
      void main(){
        vec2 e = 1.0 / uDim; float hL = H(vUv - vec2(e.x, 0.0)), hR = H(vUv + vec2(e.x, 0.0)), hD = H(vUv - vec2(0.0, e.y)), hU = H(vUv + vec2(0.0, e.y));
        vec3 n = normalize(vec3(hL - hR, 2.0 * uK, hD - hU));
        float hm = vW.y * 10.0, slope = 1.0 - n.y, nn = fbm(vW * 0.05), fine = fbm(vW * 0.6);
        // ground cover by altitude and slope (illustrative colours on the real shape)
        vec3 meadow = mix(vec3(0.20, 0.30, 0.10), vec3(0.34, 0.40, 0.16), nn);
        vec3 forest = mix(vec3(0.07, 0.13, 0.07), vec3(0.12, 0.18, 0.09), fine);
        vec3 rock = mix(vec3(0.24, 0.23, 0.22), vec3(0.40, 0.38, 0.35), fine) * (0.8 + 0.35 * nn);
        vec3 c = meadow;
        c = mix(c, forest, smoothstep(0.18, 0.3, slope + nn * 0.15) * (1.0 - smoothstep(1700.0, 2000.0, hm + nn * 300.0)));
        c = mix(c, mix(vec3(0.36, 0.38, 0.22), rock, 0.5), smoothstep(1900.0, 2300.0, hm + nn * 250.0));
        c = mix(c, rock, smoothstep(0.42, 0.6, slope + fine * 0.2));
        float snow = smoothstep(2650.0, 2950.0, hm + nn * 450.0) * (1.0 - smoothstep(0.55, 0.75, slope + fine * 0.15));
        c = mix(c, vec3(0.93, 0.95, 1.0), snow);
        // sun shadow: march the real heightmap toward the sun
        float sh = 1.0; vec3 p = vec3(vUv.x * uDim.x, vW.y, vUv.y * uDim.y); vec3 d = vec3(uSun.x / uK, uSun.y, uSun.z / uK);
        float step = 1.5 + 1.5 * fract(sin(dot(vUv, vec2(12.9898, 78.233))) * 43758.5453); for (int i = 0; i < 48; i++) { p += d * step; step *= 1.09; if (p.x < 0.0 || p.z < 0.0 || p.x > uDim.x || p.z > uDim.y) break;
          float h = H(vec2(p.x, p.z) / uDim); if (h > p.y) { sh = 0.0; break; } }
        float l = max(dot(n, uSun), 0.0) * mix(0.12, 1.0, sh);
        vec3 col = c * (vec3(1.0, 0.88, 0.72) * 2.0 * l + vec3(0.42, 0.55, 0.75) * 0.2 * (0.5 + 0.5 * n.y));
        // aerial perspective: distance haze, brighter toward the sun
        float dist = length(vW - cameraPosition) * 10.0; vec3 v = normalize(vW - cameraPosition);
        vec3 hz = uHaze * (0.7 + 0.5 * pow(max(dot(v, uSun), 0.0), 6.0));
        col = mix(col, hz, (1.0 - exp(-dist / 220000.0)) * uFog * 0.8);
        // X-ray: glassy rock with 100 m contour lines
        float ct = abs(fract(hm / 200.0 + 0.5) - 0.5) / fwidth(hm / 200.0); float line = 1.0 - smoothstep(0.0, 1.2, ct);
        float fr = pow(1.0 - abs(dot(n, -v)), 2.0);
        vec3 xc = vec3(0.3, 0.6, 1.0) * (0.15 + 1.1 * fr) + vec3(0.55, 0.8, 1.0) * line * 0.45;
        gl_FragColor = vec4(mix(col, xc, uX), mix(1.0, 0.05 + 0.3 * fr + 0.28 * line, uX));
      }`, extensions: { derivatives: true } });
  const t = new THREE.Mesh(g, m); t.frustumCulled = false; t.renderOrder = 1; TERR.add(t); TERR.userData.mesh = t; }
// SKY: gradient + sun, and soft high cloud bands
const SKY = new THREE.Mesh(new THREE.SphereGeometry(40000, 48, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { uSun: TU.uSun },
  vertexShader: `varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: `uniform vec3 uSun; varying vec3 vD; ${NOISE} void main(){ float y = vD.y; float s = max(dot(vD, uSun), 0.0);
    vec3 c = mix(vec3(0.55, 0.66, 0.82), vec3(0.10, 0.25, 0.55), smoothstep(-0.02, 0.45, y));
    c += vec3(1.0, 0.8, 0.55) * (pow(s, 8.0) * 0.5 + pow(s, 900.0) * 30.0);
    float cl = smoothstep(0.55, 0.85, fbm(vec3(vD.xz / max(y, 0.05) * 1.6, 1.0))) * smoothstep(0.02, 0.2, y);
    c = mix(c, vec3(1.0, 0.96, 0.92) * (0.9 + 0.4 * pow(s, 3.0)), cl * 0.7);
    gl_FragColor = vec4(c, 1.0); }` }));
SKY.renderOrder = -10; SKY.frustumCulled = false; scene.add(SKY);

// ---------- routes ----------
// snap a path to the valley floor: lowest point within r pixels
function valley(px, py, r = 5) { let bx = px, by = py, bh = 1e9; for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { const h = hAt(px + i, py + j); if (h < bh) { bh = h; bx = px + i; by = py + j; } } return [bx, by, bh]; }
function samplePath(names, step = 3) { const pts = []; for (let k = 0; k < names.length - 1; k++) { const a = PLACES[names[k]], b = PLACES[names[k + 1]], n = Math.max(2, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / step));
    for (let i = 0; i < n; i++) pts.push([lerp(a[0], b[0], i / n), lerp(a[1], b[1], i / n)]); } const l = PLACES[names.at(-1)]; pts.push([l[0], l[1]]); return pts; }
function smoothArr(a, k = 3) { return a.map((_, i) => { let s = 0, n = 0; for (let j = -k; j <= k; j++) { const v = a[clamp(i + j, 0, a.length - 1)]; s += v; n++; } return s / n; }); }
// THE OLD LINE (approx.): Erstfeld → Göschenen up the Reuss valley, the summit tunnel (~1,150 m), Airolo → Biasca down the Leventina
const OLD = (() => { const north = samplePath(["Erstfeld", "Amsteg", "Gurtnellen", "Wassen", "Goeschenen"]).map(([x, y]) => valley(x, y, 4));
  const south = samplePath(["Airolo", "Rodi", "Faido", "Lavorgo", "Bodio", "Biasca"]).map(([x, y]) => valley(x, y, 4));
  const tun = samplePath(["Goeschenen", "Airolo"], 4).map(([x, y], i, a) => [x, y, i / (a.length - 1) < 0.5 ? lerp(1106, 1150, i / (a.length - 1) * 2) : lerp(1150, 1142, i / (a.length - 1) * 2 - 1)]);
  let all = [...north, ...tun.slice(1, -1), ...south]; const xs = smoothArr(all.map((p) => p[0]), 2), ys = smoothArr(all.map((p) => p[1]), 2), hs = smoothArr(all.map((p) => p[2]), 3);
  // the line can't go downhill on the way up: running max to the summit, then running min down the south side
  const iTop = north.length + Math.floor(tun.length / 2); for (let i = 1; i <= iTop; i++) hs[i] = Math.max(hs[i], hs[i - 1]); for (let i = iTop + 1; i < hs.length; i++) hs[i] = Math.min(hs[i], hs[i - 1]);
  return all.map((_, i) => ({ w: W2(xs[i], ys[i], hs[i] + 18), h: hs[i], tunnel: i > north.length && i < north.length + tun.length - 1 })); })();
// THE BASE TUNNEL (approx. route): Erstfeld portal → under Sedrun → Faido → Bodio portal; 460 m → 549 m apex → 312 m
const BASE = (() => { const c = new THREE.CatmullRomCurve3(["Erstfeld", "Sedrun", "Faido", "Bodio"].map((n) => { const p = PLACES[n]; return V(p[0], 0, p[1]); }), false, "centripetal");
  const pts = c.getSpacedPoints(400); let len = 0; for (let i = 1; i < pts.length; i++) len += pts[i].distanceTo(pts[i - 1]);
  return pts.map((p, i) => { const s = i / (pts.length - 1), hm = s < 0.52 ? lerp(460, 549, smooth(s / 0.52)) : lerp(549, 312, smooth((s - 0.52) / 0.48)); return { px: p.x, py: p.z, s, hm, w: W2(p.x, p.z, hm), top: hAt(p.x, p.z) }; }); })();
const BASE_KM = (() => { let l = 0; for (let i = 1; i < BASE.length; i++) l += Math.hypot(BASE[i].px - BASE[i - 1].px, BASE[i].py - BASE[i - 1].py); return l * PXM / 1000; })();
function tubeLine(pts, r, col, k = 3) { const c = new THREE.CatmullRomCurve3(pts); const g = new THREE.TubeGeometry(c, pts.length * 2, r, 6, false);
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: new THREE.Color(col).multiplyScalar(k), toneMapped: false, transparent: true, depthWrite: false })); m.renderOrder = 5; m.userData.n = g.index.count; m.frustumCulled = false; return m; }
function drawTo(m, k) { m.geometry.setDrawRange(0, Math.floor(m.userData.n * clamp(k) / 6) * 6); m.visible = k > 0.001; }
const OLDL = tubeLine(OLD.map((p) => p.w), 3.0, 0xffb340); scene.add(OLDL);
const OLDT = tubeLine(OLD.filter((p) => p.tunnel).map((p) => p.w), 3.2, 0xff6b3d, 2); OLDT.material.depthTest = false; OLDT.material.opacity = 0.6; scene.add(OLDT);
const BASEL = tubeLine(BASE.map((p) => p.w), 4.0, 0x58d6ff, 3); BASEL.material.depthTest = false; scene.add(BASEL);
const TRAIN = new THREE.Mesh(new THREE.SphereGeometry(9, 16, 12), glow(0xffe6a0, 6)); TRAIN.renderOrder = 6; scene.add(TRAIN);
const along = (arr, k) => { const f = clamp(k) * (arr.length - 1), i = Math.min(Math.floor(f), arr.length - 2), u = f - i; return { w: arr[i].w.clone().lerp(arr[i + 1].w, u), h: lerp(arr[i].h ?? arr[i].hm, arr[i + 1].h ?? arr[i + 1].hm, u), i }; };

// ---------- the section: a curtain of rock under the base-tunnel route (its real profile), geology bands illustrative ----------
const SECT = (() => { const n = BASE.length, pos = new Float32Array(n * 2 * 3), uv = new Float32Array(n * 2 * 2), idx = [];
  BASE.forEach((b, i) => { const lo = W2(b.px, b.py, 0), hi = W2(b.px, b.py, b.top); pos.set([lo.x, lo.y, lo.z, hi.x, hi.y, hi.z], i * 6); uv.set([b.s, b.top, b.s, b.top], i * 4); if (i < n - 1) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } });
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.BufferAttribute(uv, 2)); g.setIndex(idx);
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ side: THREE.DoubleSide, transparent: true, uniforms: { uA: { value: 0 }, uT: { value: 0 } },
    vertexShader: `varying vec2 vUv; varying vec3 vW; void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `uniform float uA; varying vec2 vUv; varying vec3 vW; ${NOISE} void main(){ float hm = vW.y * 10.0, s = vUv.x; float w = fbm(vec3(s * 40.0, hm * 0.004, 0.0));
      float band = sin(hm * 0.012 + s * 30.0 + w * 5.0); vec3 a = vec3(0.30, 0.27, 0.25), b = vec3(0.42, 0.38, 0.34), c2 = vec3(0.24, 0.26, 0.29);
      vec3 c = mix(mix(a, b, smoothstep(-0.4, 0.4, band)), c2, smoothstep(0.3, 0.7, fbm(vec3(s * 12.0, hm * 0.002, 3.0))));
      c *= 0.75 + 0.35 * fbm(vec3(s * 300.0, hm * 0.05, 1.0)); float top = smoothstep(vUv.y - 30.0, vUv.y, hm); c = mix(c, vec3(0.55, 0.6, 0.45), top * 0.0);
      float rim = smoothstep(vUv.y - 6.0, vUv.y, hm); c = mix(c * 0.8, vec3(0.6, 0.85, 1.0) * 1.4, rim); gl_FragColor = vec4(c, uA); }` }));
  m.renderOrder = 2; m.frustumCulled = false; scene.add(m); return m; })();
// twin tubes + cross passages (close-up near Sedrun): 40 m apart ≈ 4 units, passages every ~325 m
const TWIN = new THREE.Group(); scene.add(TWIN); TWIN.visible = false;
const TWI = { a: [], b: [], rungs: [] };
{ const i0 = 140, i1 = 200; const seg = BASE.slice(i0, i1 + 1);
  const off = (p, q, d) => { const dir = q.w.clone().sub(p.w).setY(0).normalize(); return V(-dir.z, 0, dir.x).multiplyScalar(d); };
  seg.forEach((p, i) => { const q = seg[Math.min(i + 1, seg.length - 1)], pp = i === seg.length - 1 ? seg[i - 1] : p; const o = off(pp, i === seg.length - 1 ? p : q, 2.0); TWI.a.push(p.w.clone().add(o)); TWI.b.push(p.w.clone().sub(o)); });
  const mk = (pts, col) => { const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 200, 0.47, 10, false), new THREE.MeshBasicMaterial({ color: new THREE.Color(col).multiplyScalar(2.2), toneMapped: false, transparent: true, depthTest: false })); m.renderOrder = 7; TWIN.add(m); return m; };
  TWI.ma = mk(TWI.a, 0x58d6ff); TWI.mb = mk(TWI.b, 0x58d6ff);
  const ca = new THREE.CatmullRomCurve3(TWI.a), cb = new THREE.CatmullRomCurve3(TWI.b); TWI.ca = ca; TWI.cb = cb; let len = 0; for (let i = 1; i < TWI.a.length; i++) len += TWI.a[i].distanceTo(TWI.a[i - 1]); TWI.len = len;
  const nR = Math.floor(len / 32.5); for (let k = 0; k <= nR; k++) { const u = k / nR, a = ca.getPointAt(u), b = cb.getPointAt(u); const m = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, a.distanceTo(b), 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(0x3dff8c).multiplyScalar(2.5), toneMapped: false, transparent: true, depthTest: false }));
    m.position.copy(a).lerp(b, 0.5); m.quaternion.setFromUnitVectors(V(0, 1, 0), b.clone().sub(a).normalize()); m.renderOrder = 8; TWIN.add(m); TWI.rungs.push(m); }
  TWI.ta = new THREE.Mesh(new THREE.SphereGeometry(0.9, 12, 8), glow(0xfff2c0, 8)); TWI.tb = TWI.ta.clone(); TWI.ta.renderOrder = TWI.tb.renderOrder = 9; TWI.ta.material.depthTest = false; TWIN.add(TWI.ta, TWI.tb); }
// five work sites: portals, access tunnels (Amsteg, Faido) and the Sedrun shafts (~800 m)
const SITES = (() => { const g = new THREE.Group(); scene.add(g); g.visible = false; const out = {};
  const near = (name) => { const p = PLACES[name]; let bi = 0, bd = 1e9; BASE.forEach((b, i) => { const d = Math.hypot(b.px - p[0], b.py - p[1]); if (d < bd) { bd = d; bi = i; } }); return bi; };
  for (const [name, kind] of [["Erstfeld", "portal"], ["Amsteg", "access"], ["Sedrun", "shaft"], ["Faido", "access"], ["Bodio", "portal"]]) {
    const i = near(name), b = BASE[i]; let top = b.w.clone();
    if (kind === "shaft") top = W2(b.px, b.py, b.hm + 800); else if (kind === "access") { const p = PLACES[name]; top = W2(p[0], p[1], hAt(p[0], p[1])); }
    const m = tubeLine([top, top.clone().lerp(b.w, 0.5), b.w], kind === "shaft" ? 3.5 : 2.5, 0xffd166, 3); m.material.depthTest = false; g.add(m);
    out[name] = { i, top, at: b.w, m }; }
  out.g = g; return out; })();
// the faces advancing: each stretch between two sites is dug from both of its ends toward the middle
const FACES = (() => { const names = ["Erstfeld", "Amsteg", "Sedrun", "Faido", "Bodio"], out = [];
  for (let k = 0; k < names.length - 1; k++) { const a = SITES[names[k]].i, b = SITES[names[k + 1]].i, mid = Math.round((a + b) / 2);
    const f = tubeLine(BASE.slice(a, mid + 1).map((p) => p.w), 4.6, 0xffd166, 4), r = tubeLine(BASE.slice(mid, b + 1).reverse().map((p) => p.w), 4.6, 0xffd166, 4);
    for (const m of [f, r]) { m.material.depthTest = false; m.visible = false; scene.add(m); out.push(m); } }
  return out; })();

// =====================================================================================================================
// REAL PHOTOS (Wikimedia Commons): the Gotthard cutterhead (Roy Egloff, CC BY-SA 4.0), a cross passage (80686, CC BY-SA 3.0),
// the finished tunnel at Sedrun (Zacharie Grossen, CC BY-SA 4.0). Shown as billboards in front of the camera.
// =====================================================================================================================
const DOT = (() => { const c = document.createElement("canvas"); c.width = c.height = 64; const g = c.getContext("2d"); const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(0.4, "rgba(255,255,255,0.6)"); gr.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); const t = new THREE.CanvasTexture(c); return t; })();
const PHOTO = {};
for (const [k, f] of [["head", "ref/cutterhead_erstfeld.jpg"], ["cross", "ref/gbt_cross_passage.jpg"], ["tube", "ref/gbt_sedrun_mfs.jpg"]]) {
  const im = await img(f); if (!im) continue; const t = tex(f, true); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: t, toneMapped: false, depthWrite: false, depthTest: false, transparent: true }));
  m.renderOrder = 20; m.visible = false; scene.add(m); PHOTO[k] = { m, ar: im.width / im.height }; }
// fill the 9:16 frame with a photo (cover), push in by z (1 → 1.15), pan by px (−1…1 of the overflow)
function photo(k, z = 1, px = 0, py = 0, a = 1) { const P = PHOTO[k]; if (!P) return false; const d = 10, fov = H.cam.fov * Math.PI / 180, hh = 2 * d * Math.tan(fov / 2), ww = hh * H.cam.aspect;
  let h = hh, w = h * P.ar; if (w < ww) { w = ww; h = w / P.ar; } h *= z; w *= z;
  const c = H.cam; c.updateMatrixWorld(); const pos = V(px * (w - ww) / 2, py * (h - hh) / 2, -d).applyMatrix4(c.matrixWorld);
  P.m.position.copy(pos); P.m.quaternion.copy(c.quaternion); P.m.scale.set(w, h, 1); P.m.material.opacity = a; P.m.visible = true; return true; }
const hidePhotos = () => { for (const k in PHOTO) PHOTO[k].m.visible = false; };

// =====================================================================================================================
// DIAGRAM 1 · A SPIRAL TUNNEL: the line loops inside the hill to gain height (glass hill, glowing helix, a train's light)
// =====================================================================================================================
const SPI = new THREE.Group(); scene.add(SPI); SPI.position.set(30000, 0, 0); SPI.visible = false;
const SPU = { uT: { value: 0 } };
{ const g = new THREE.CylinderGeometry(9, 26, 18, 96, 24); const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const v = V(p.getX(i), p.getY(i), p.getZ(i)), r = Math.hypot(v.x, v.z), a = Math.atan2(v.z, v.x); const k = (v.y + 9) / 18;
    const n = Math.sin(a * 3 + 1) * 1.6 + Math.sin(a * 7) * 0.6 + Math.sin(v.y * 0.5 + a * 2) * 0.8; if (r > 0.1) { const s = (r + n * (1 - k * 0.3)) / r; p.setX(i, v.x * s); p.setZ(i, v.z * s); } if (k > 0.99) p.setY(i, v.y + 2.5 * Math.cos(a * 2)); }
  g.computeVertexNormals(); const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: SPU,
    vertexShader: `varying vec3 vN; varying vec3 vW; void main(){ vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `varying vec3 vN; varying vec3 vW; void main(){ vec3 v = normalize(cameraPosition - vW); float fr = pow(1.0 - abs(dot(normalize(vN), v)), 2.5);
      float ct = abs(fract(vW.y / 1.5) - 0.5) / fwidth(vW.y / 1.5); float line = 1.0 - smoothstep(0.0, 1.2, ct);
      gl_FragColor = vec4(vec3(0.45, 0.7, 1.0) * (0.3 + 1.4 * fr) + vec3(0.5, 0.8, 1.0) * line * 0.5, 0.06 + 0.4 * fr + 0.25 * line); }`, extensions: { derivatives: true } }));
  m.renderOrder = 3; m.position.y = 9; SPI.add(m);
  const fl = new THREE.Mesh(new THREE.CircleGeometry(200, 64), new THREE.MeshStandardMaterial({ color: 0x0a0d12, roughness: 0.8 })); fl.rotation.x = -Math.PI / 2; fl.position.y = -0.05; fl.receiveShadow = true; SPI.add(fl);
  // the track: in from the left, one loop inside the hill climbing ~4 units, out to the right higher up
  const pts = []; for (let i = 0; i <= 160; i++) { const u = i / 160; let p;
    if (u < 0.25) { const k = u / 0.25; p = V(lerp(-60, -6, k), 1 + k * 1, lerp(14, 9, k)); }
    else if (u < 0.75) { const k = (u - 0.25) / 0.5, a = Math.PI * 0.5 + k * TAU + Math.PI; p = V(Math.cos(a) * 9, 2 + k * 4.5, -Math.sin(a) * 9); }
    else { const k = (u - 0.75) / 0.25; p = V(lerp(-6, 60, k) * 1, 6.5 + k * 1.5, lerp(-9, -14, k)); } pts.push(p); }
  const c = new THREE.CatmullRomCurve3(pts); SPI.userData.c = c;
  const tl = new THREE.Mesh(new THREE.TubeGeometry(c, 400, 0.35, 8, false), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffb340).multiplyScalar(3), toneMapped: false, depthTest: false, transparent: true })); tl.renderOrder = 6; SPI.add(tl); SPI.userData.tl = tl; tl.userData.n = tl.geometry.index.count;
  const tr = new THREE.Mesh(new THREE.SphereGeometry(0.8, 12, 8), glow(0xfff2c0, 8)); tr.material.depthTest = false; tr.renderOrder = 7; SPI.add(tr); SPI.userData.tr = tr; }
const SW = (x, y, z) => SPI.localToWorld(V(x, y, z));

// =====================================================================================================================
// DIAGRAM 2 · DISC CUTTERS (macro): steel discs roll over the rock face under huge pressure and chip it off
// =====================================================================================================================
const DSC = new THREE.Group(); scene.add(DSC); DSC.position.set(0, 0, 30000); DSC.visible = false;
const DU = { uT: { value: 0 }, uX: { value: -3 } };
const KERF = [-1.0, 0.0, 1.0];          // three disc paths (≈ 9 cm apart on a real head, scaled up here)
{ // a block of rock, cut open: the top is the tunnel face, the front is the cross-section where the cracks show
  const g = new THREE.BoxGeometry(8, 3, 3.2, 320, 120, 128); g.translate(0, -1.5, 0);
  const m = sh(new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: DU,
    vertexShader: `uniform float uX; varying vec3 vP; varying vec3 vN; void main(){ vec3 p = position; vN = normal;
      if (p.y > -0.01) { float g = 0.0; for (int i = 0; i < 3; i++) { float z = float(i) - 1.0; g = max(g, (1.0 - smoothstep(0.0, 0.09, abs(p.z - z))) * step(p.x, uX)); } p.y -= g * 0.07; }
      vP = p; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }`,
    fragmentShader: `uniform float uX; uniform float uT; varying vec3 vP; varying vec3 vN; ${NOISE}
      float crack(vec2 p, float seed){ float w = fbm(vec3(p * 3.0, seed)) - 0.5; return abs(p.y + w * 0.5); }
      void main(){ vec3 n = normalize(vN); float f = fbm(vP * 6.0), g = fbm(vP * 1.3 + 4.0);
        vec3 c = mix(vec3(0.17, 0.16, 0.16), vec3(0.36, 0.34, 0.32), g) * (0.65 + 0.55 * f);
        c = mix(c, vec3(0.62, 0.6, 0.57), smoothstep(0.72, 0.76, fbm(vP * 26.0 + 2.0)) * 0.5);          // feldspar specks
        float L = 0.05;
        if (n.y > 0.5) { // the face: grooves (kerfs) behind the discs, crushed rock powder in them
          float k = 0.0; for (int i = 0; i < 3; i++) k = max(k, 1.0 - smoothstep(0.03, 0.1, abs(vP.z - (float(i) - 1.0)))); k *= step(vP.x, uX);
          c = mix(c, vec3(0.75, 0.73, 0.7), k * 0.7); L = 0.25 + 1.6 * max(dot(n, normalize(vec3(0.6, 0.6, 0.5))), 0.0); }
        else if (n.x > 0.5) { // the cross-section (end face): under each kerf a crushed zone, a crack down, and side cracks that meet the next kerf's
          float open = smoothstep(1.2, 3.2, uX); float z = vP.z, y = vP.y; float ink = 0.0;
          for (int i = 0; i < 3; i++) { float zk = float(i) - 1.0, dx = abs(z - zk);
            float crush = 1.0 - smoothstep(0.0, 1.0, length(vec2(dx / 0.16, (y + 0.08) / 0.16))); c = mix(c, vec3(0.8, 0.78, 0.74), crush * open);
            float med = (1.0 - smoothstep(0.012, 0.03, abs(dx + 0.03 * (fbm(vec3(y * 12.0, zk, 1.0)) - 0.5)))) * step(-0.2 - 1.3 * open, y) * step(y, -0.08); ink = max(ink, med);
            if (dx < 0.5 && dx > 0.06) { float depth = -0.12 - 0.55 * sin(3.14159 * dx) + 0.04 * (fbm(vec3(z * 9.0, float(i), 2.0)) - 0.5); float reach = step(dx, 0.06 + 0.44 * open);
              ink = max(ink, (1.0 - smoothstep(0.012, 0.03, abs(y - depth))) * reach); } }
          c = mix(c, vec3(0.01), ink); c += vec3(1.0, 0.55, 0.15) * ink * 0.9 * open;
          L = 0.4 + 1.1 * max(dot(n, normalize(vec3(0.8, 0.4, 0.3))), 0.0); }
        else L = 0.2 + 0.8 * max(dot(n, normalize(vec3(0.6, 0.6, 0.5))), 0.0);
        gl_FragColor = vec4(c * L * vec3(1.0, 0.9, 0.78), 1.0); }` })));
  DSC.add(m);
  const steel = new THREE.MeshStandardMaterial({ color: 0xb4bac2, metalness: 0.35, roughness: 0.3 }), dark = new THREE.MeshStandardMaterial({ color: 0x55585e, metalness: 0.3, roughness: 0.5 });
  // a disc cutter: a hardened ring with a narrow rim (lathe profile), hub and bearing housing
  const prof = [[0.0, -0.11], [0.62, -0.11], [0.7, -0.05], [0.74, -0.012], [0.745, 0.012], [0.7, 0.05], [0.62, 0.11], [0.0, 0.11]].map(([x, y]) => new THREE.Vector2(x, y));
  DSC.userData.discs = KERF.map((z, i) => { const d = new THREE.Group(); const ring = sh(new THREE.Mesh(new THREE.LatheGeometry(prof, 96), steel)); ring.rotation.x = Math.PI / 2;
    const hub = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.5, 32), dark)); hub.rotation.x = Math.PI / 2;
    const bolts = new THREE.Group(); for (let k = 0; k < 6; k++) { const b = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.24, 8), dark)); b.rotation.x = Math.PI / 2; b.position.set(Math.cos(k * TAU / 6) * 0.45, Math.sin(k * TAU / 6) * 0.45, 0); bolts.add(b); }
    const spin = new THREE.Group(); spin.add(ring, bolts); d.add(spin, hub); d.position.set(0, 0.745 - 0.07, z); DSC.add(d); return { d, spin, z, lag: i * 0.35 }; });
  const N = 240, chips = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(0.05, 0), new THREE.MeshStandardMaterial({ color: 0x77716a, roughness: 0.95 }), N); chips.castShadow = true; DSC.add(chips); DSC.userData.chips = chips;
  const dp = new Float32Array(1200 * 3), dg = new THREE.BufferGeometry(); dg.setAttribute("position", new THREE.BufferAttribute(dp, 3));
  const dust = new THREE.Points(dg, new THREE.PointsMaterial({ map: DOT, color: 0xd8cfc0, size: 0.025, transparent: true, opacity: 0.5, depthWrite: false })); DSC.add(dust); DSC.userData.dust = dust; }
const DW_ = (x, y, z) => DSC.localToWorld(V(x, y, z));
function discs(t, k) { const D = DSC.userData, X = lerp(-3.2, 3.0, k); DU.uX.value = X;
  for (const c of D.discs) { c.d.position.x = X - c.lag * 0.4 + 0.4; c.spin.rotation.z = -(c.d.position.x + 4) / 0.745; }
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s = V(1, 1, 1);
  for (let i = 0; i < D.chips.count; i++) { const lane = i % 2, z = -0.5 + lane, x0 = -3.2 + hash(i) * 6.2, born = (x0 + 3.2) / 6.2; const age = Math.max(0, (k - born) * 6.0 - 0.15);
    let p = V(x0, -0.03, z + (hash(i * 3) - 0.5) * 0.7); if (age > 0) { const v = V((hash(i * 5) - 0.5) * 0.6, 0.9 + hash(i * 7) * 1.2, (hash(i * 9) - 0.5) * 0.8); p.add(v.multiplyScalar(age)).add(V(0, -4.9 * age * age, 0)); }
    if (age <= 0 || p.y < -3.5) { s.setScalar(0.0001); } else s.setScalar(0.6 + hash(i * 11) * 1.4); q.setFromEuler(new THREE.Euler(age * 7 + i, age * 5, i)); m4.compose(p, q, s); D.chips.setMatrixAt(i, m4); }
  D.chips.instanceMatrix.needsUpdate = true;
  const dp = D.dust.geometry.attributes.position; for (let i = 0; i < dp.count; i++) { const z = KERF[i % 3], a = ((t * 0.7 + hash(i)) % 1); dp.setXYZ(i, X - 0.2 - a * 1.2 + (hash(i * 3) - 0.5) * 0.4, a * 0.8 * hash(i * 5) + 0.02, z + (hash(i * 7) - 0.5) * 0.5 * (0.3 + a)); } dp.needsUpdate = true; }

// =====================================================================================================================
// DIAGRAM 3 · INSIDE THE TUNNEL (a bored tube, Ø ~9.4 m): heat, cooled air, water, the lining layers, the breakthrough
// =====================================================================================================================
const TUN = new THREE.Group(); scene.add(TUN); TUN.position.set(-30000, 0, 0); TUN.visible = false;
const TUU = { uT: { value: 0 }, uTh: { value: 0 }, uCool: { value: 0 }, uWet: { value: 0 } };
const R = 4.7, TL = 200;                    // radius, length (the tube runs along −z from z = 0)
{ const g = new THREE.CylinderGeometry(R, R, TL, 128, 280, true); g.rotateX(Math.PI / 2); g.translate(0, R - 1.2, -TL / 2);
  const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i) - (R - 1.2), z = p.getZ(i), a = Math.atan2(y, x);
    const d = 0.05 * Math.sin(z * 2.2 + a * 3) + 0.04 * Math.sin(a * 40 + z * 0.7) + (hash(Math.floor(a * 60) * 131 + Math.floor(z * 6)) - 0.5) * 0.04; const k = (R + d) / R; p.setX(i, x * k); p.setY(i, y * k + (R - 1.2)); }
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: TUU, side: THREE.BackSide,
    vertexShader: `varying vec3 vN; varying vec3 vL; void main(){ vL = position; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform float uT; uniform float uTh; uniform float uCool; uniform float uWet; varying vec3 vN; varying vec3 vL; ${NOISE}
      vec3 iron(float x){ vec3 a = vec3(0.02, 0.0, 0.08), b = vec3(0.35, 0.0, 0.55), c = vec3(0.85, 0.1, 0.25), d = vec3(1.0, 0.5, 0.0), e = vec3(1.0, 0.9, 0.3);
        return x < 0.25 ? mix(a, b, x / 0.25) : x < 0.5 ? mix(b, c, (x - 0.25) / 0.25) : x < 0.75 ? mix(c, d, (x - 0.5) / 0.25) : mix(d, e, (x - 0.75) / 0.25); }
      void main(){ float a = atan(vL.y - ${(R - 1.2).toFixed(2)}, vL.x), z = vL.z; float n = fbm(vec3(a * 3.0, z * 0.3, 0.0)), f = fbm(vec3(a * 30.0, z * 3.0, 1.0));
        vec3 c = mix(vec3(0.20, 0.19, 0.18), vec3(0.36, 0.34, 0.31), n) * (0.7 + 0.45 * f);
        c *= 0.94 + 0.06 * sin(z * 6.283 / 1.8 + a * 0.2);   // the cutting rings every ~1.8 m
        float floorK = smoothstep(-0.2, -0.75, sin(a)); c = mix(c, vec3(0.16, 0.15, 0.14), floorK);
        // lamps on the right wall every 10 m (point lights, inverse square) + a faint fill
        vec3 nn = -normalize(vN); vec3 lit = c * 0.015;
        float zc = floor(z / 10.0) * 10.0 + 5.0;
        for (int i = -1; i <= 2; i++) { vec3 lp = vec3(3.9, 4.6, zc - float(i) * 10.0 - 5.0); vec3 L = lp - vL; float d2 = dot(L, L); lit += c * vec3(1.0, 0.82, 0.6) * 14.0 * max(dot(nn, normalize(L)), 0.0) / d2; }
        float wetM = uWet * smoothstep(0.55, 0.75, fbm(vec3(a * 6.0, z * 0.5, 7.0))); lit *= 1.0 - 0.45 * wetM; lit += wetM * pow(f, 6.0) * 0.6 * vec3(0.8, 0.85, 0.9);
        float temp = clamp(0.74 + 0.25 * (n - 0.5) - 0.12 * floorK - 0.55 * uCool * smoothstep(-6.0, 0.0, -abs(a - 1.57) * 4.0 + 2.0) - 0.35 * uCool, 0.0, 1.0);
        vec3 th = iron(temp) * (0.6 + 0.4 * f);
        gl_FragColor = vec4(mix(lit, th * 0.55, uTh), 1.0); }` }));
  TUN.add(m); TUN.userData.rock = m;
  // rails of the construction train + a ventilation duct along the crown + a conveyor on the left
  const railM = new THREE.MeshStandardMaterial({ color: 0x9aa1a8, metalness: 0.9, roughness: 0.35 });
  for (const x of [-0.72, 0.72]) { const r = sh(new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.14, TL), railM)); r.position.set(x - 1.2, -0.62, -TL / 2); TUN.add(r); }
  for (let z = 0; z > -TL; z -= 0.7) { const s = sh(new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.12, 0.22), new THREE.MeshStandardMaterial({ color: 0x3a3632, roughness: 0.9 }))); s.position.set(-1.2, -0.75, z); TUN.add(s); }
  const duct = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.8, TL, 48, 1, true), new THREE.MeshLambertMaterial({ color: 0x6f6a60, side: THREE.DoubleSide })); duct.rotation.x = Math.PI / 2; duct.position.set(2.6, 6.9, -TL / 2 - 6); TUN.add(duct); TUN.userData.duct = duct;
  for (let z = -6; z > -TL; z -= 2.2) { const ring = new THREE.Mesh(new THREE.TorusGeometry(0.82, 0.025, 6, 40), new THREE.MeshLambertMaterial({ color: 0x5a554c })); ring.position.set(2.6, 6.9, z); TUN.add(ring); }
  for (let z = 0; z > -TL; z -= 10) { const L = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.3, 0.8), glow(0xffd9a0, 5)); L.position.set(3.9, 4.6, z - 5); TUN.add(L); }
  // cooled air leaving the duct (particles, blue)
  const N = 1400, ap = new Float32Array(N * 3), ag = new THREE.BufferGeometry(); ag.setAttribute("position", new THREE.BufferAttribute(ap, 3));
  const air = new THREE.Points(ag, new THREE.PointsMaterial({ map: DOT, color: new THREE.Color(0x7fd0ff).multiplyScalar(2), size: 0.09, transparent: true, opacity: 0.0, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })); TUN.add(air); TUN.userData.air = air;
  // water jets from cracks (particles) + the cracks themselves (emissive lines)
  const J = 2400, jp = new Float32Array(J * 3), jg = new THREE.BufferGeometry(); jg.setAttribute("position", new THREE.BufferAttribute(jp, 3));
  const water = new THREE.Points(jg, new THREE.PointsMaterial({ map: DOT, color: new THREE.Color(0xcfe8ff).multiplyScalar(1.6), size: 0.13, transparent: true, opacity: 0.0, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })); TUN.add(water); TUN.userData.water = water;
  TUN.userData.cracks = [[-3.9, 4.2, -9], [-2.4, 6.9, -14], [3.6, 5.6, -19], [-4.4, 2.0, -23], [2.0, 7.6, -27]]; }
const TW = (x, y, z) => TUN.localToWorld(V(x, y, z));
function airflow(t, k) { const a = TUN.userData.air, p = a.geometry.attributes.position; a.material.opacity = 0.75 * k;
  for (let i = 0; i < p.count; i++) { const u = ((t * 0.35 + hash(i)) % 1), ang = hash(i * 7) * TAU, rad = Math.sqrt(hash(i * 3)) * (0.9 + u * 3.2);
    p.setXYZ(i, 2.6 + Math.cos(ang) * rad * 0.9, 6.9 - u * 2.2 + Math.sin(ang) * rad * 0.6, -6 + u * 14 - hash(i * 11) * 2); } p.needsUpdate = true; }
function jets(t, k) { const w = TUN.userData.water, p = w.geometry.attributes.position, C = TUN.userData.cracks; w.material.opacity = 0.85 * k;
  for (let i = 0; i < p.count; i++) { const c = C[i % C.length], u = ((t * 0.9 + hash(i)) % 1) * 1.4, inw = V(-c[0], (R - 1.2) - c[1], 0).normalize();
    const v = inw.multiplyScalar(2.4 + hash(i * 5) * 1.6).add(V((hash(i * 9) - 0.5) * 0.8, 0, (hash(i * 13) - 0.5) * 0.8)); let x = c[0] + v.x * u, y = c[1] + v.y * u - 4.9 * u * u, z = c[2] + v.z * u;
    if (y < -0.7) y = -0.7 + Math.abs(Math.sin(u * 40 + i)) * 0.05; p.setXYZ(i, x, y, z); } p.needsUpdate = true; }
// the lining, exploded: rock → shotcrete → waterproof membrane → concrete lining; a drain pipe under the slab
const LIN = new THREE.Group(); scene.add(LIN); LIN.position.set(-30000, 0, -400); LIN.visible = false;
{ const mk = (r0, r1, mat, len = 3) => { const s = new THREE.Shape(); s.absarc(0, 0, r1, -0.25, Math.PI + 0.25, false); s.absarc(0, 0, r0, Math.PI + 0.25, -0.25, true);
    const g = new THREE.ExtrudeGeometry(s, { depth: len, bevelEnabled: false, curveSegments: 96 }); g.translate(0, 0, -len / 2); const m = sh(new THREE.Mesh(g, mat)); LIN.add(m); return m; };
  const rockM = new THREE.MeshStandardMaterial({ color: 0x5a544e, roughness: 0.95 }), shot = new THREE.MeshStandardMaterial({ color: 0x8d8a85, roughness: 0.9 });
  const memb = new THREE.MeshPhysicalMaterial({ color: 0xd8e6c8, roughness: 0.35, transmission: 0.0, transparent: true, opacity: 0.85, clearcoat: 0.6 }), conc = new THREE.MeshStandardMaterial({ color: 0xc9c6bf, roughness: 0.55 });
  LIN.userData.layers = [mk(4.75, 5.6, rockM, 3.2), mk(4.55, 4.75, shot, 3.0), mk(4.5, 4.55, memb, 2.8), mk(4.05, 4.5, conc, 2.6)];
  const slab = sh(new THREE.Mesh(new THREE.BoxGeometry(8.2, 0.5, 2.6), conc)); slab.position.y = -1.6; LIN.add(slab); LIN.userData.slab = slab;
  const pipe = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 3.4, 32, 1, true), new THREE.MeshPhysicalMaterial({ color: 0x3d7bb5, roughness: 0.4, clearcoat: 0.5, side: THREE.DoubleSide }))); pipe.rotation.x = Math.PI / 2; pipe.position.set(0, -2.35, 0); LIN.add(pipe); LIN.userData.pipe = pipe;
  for (const x of [-0.72, 0.72]) { const r = sh(new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.14, 2.6), new THREE.MeshStandardMaterial({ color: 0x9aa1a8, metalness: 0.9, roughness: 0.35 }))); r.position.set(x, -1.28, 0); LIN.add(r); }
  const fl = new THREE.Mesh(new THREE.CircleGeometry(60, 64), new THREE.MeshStandardMaterial({ color: 0x07090c, roughness: 0.8 })); fl.rotation.x = -Math.PI / 2; fl.position.y = -6; fl.receiveShadow = true; LIN.add(fl);
  // drops running down the membrane into the pipe
  const N = 300, dp = new Float32Array(N * 3), dg = new THREE.BufferGeometry(); dg.setAttribute("position", new THREE.BufferAttribute(dp, 3));
  const drops = new THREE.Points(dg, new THREE.PointsMaterial({ map: DOT, color: new THREE.Color(0x8fd3ff).multiplyScalar(1.8), size: 0.08, transparent: true, opacity: 0, depthWrite: false, toneMapped: false })); LIN.add(drops); LIN.userData.drops = drops; }
const LW = (x, y, z) => LIN.localToWorld(V(x, y, z));
function lining(t, k) { const L = LIN.userData.layers; L.forEach((m, i) => { const e = 1 - smooth(clamp(k * 4 - i * 0.7)); m.position.set(0, 0, 0); m.position.z = -e * (2.5 + i * 2.6); m.visible = k * 4 - i * 0.7 > -0.05; });
  LIN.userData.pipe.position.z = -(1 - smooth(clamp(k * 4 - 3.0))) * 12; const d = LIN.userData.drops, p = d.geometry.attributes.position; d.material.opacity = smooth(clamp(k * 4 - 3.2)) * 0.9;
  for (let i = 0; i < p.count; i++) { const u = (t * 0.25 + hash(i)) % 1, a0 = 0.3 + hash(i * 3) * (Math.PI - 0.6), side = Math.cos(a0) > 0 ? 1 : -1, a = lerp(a0, side > 0 ? -0.2 : Math.PI + 0.2, u);
    let x = Math.cos(a) * 4.62, y = Math.sin(a) * 4.62; if (u > 0.85) { const w = (u - 0.85) / 0.15; x = lerp(x, 0, w); y = lerp(y, -2.35, w); } p.setXYZ(i, x, y, (hash(i * 7) - 0.5) * 2.4); } p.needsUpdate = true; }

// THE BREAKTHROUGH (diagram): the last rock between the two headings cracks and bursts; light from the other side
const BRK = new THREE.Group(); scene.add(BRK); BRK.position.set(-30000, 0, -138); BRK.visible = false;
{ const pieces = []; const rockM = new THREE.MeshStandardMaterial({ color: 0x5c5650, roughness: 0.95, flatShading: true });
  // the last rock: a disc that fills the bore, broken into fitted pieces (rings × sectors with jagged edges)
  const rings = [0, 1.3, 2.6, 3.7, 4.75]; let id = 0;
  for (let ri = 0; ri < rings.length - 1; ri++) { const n = [5, 9, 13, 17][ri], r0 = rings[ri], r1 = rings[ri + 1];
    for (let k = 0; k < n; k++) { const a0 = (k + hash(ri * 31 + k) * 0.3) / n * TAU, a1 = (k + 1 + hash(ri * 31 + k + 1) * 0.3) / n * TAU; const sh2 = new THREE.Shape(), st = 6;
      for (let i = 0; i <= st; i++) { const a = lerp(a0, a1, i / st), j = (hash(id * 7 + i) - 0.5) * 0.18; i === 0 ? sh2.moveTo(Math.cos(a) * (r1 + j), Math.sin(a) * (r1 + j)) : sh2.lineTo(Math.cos(a) * (r1 + j), Math.sin(a) * (r1 + j)); }
      for (let i = st; i >= 0; i--) { const a = lerp(a0, a1, i / st), j = (hash(id * 11 + i) - 0.5) * 0.18; sh2.lineTo(Math.cos(a) * Math.max(r0 + j, 0), Math.sin(a) * Math.max(r0 + j, 0)); }
      const g = new THREE.ExtrudeGeometry(sh2, { depth: 1.4 + hash(id) * 0.6, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.04, bevelSegments: 1 }); const c = new THREE.Vector3(); g.computeBoundingBox(); g.boundingBox.getCenter(c); g.translate(-c.x, -c.y, -c.z);
      const p = g.attributes.position; for (let j = 0; j < p.count; j++) if (p.getZ(j) > 0.3) p.setZ(j, p.getZ(j) + (hash(id * 13 + j) - 0.5) * 0.25); g.computeVertexNormals();
      const m = sh(new THREE.Mesh(g, rockM)); const home = V(c.x, c.y + (R - 1.2), 0); m.position.copy(home); BRK.add(m);
      const out = V(c.x, c.y, 0).normalize(); pieces.push({ m, home, v: V(out.x * 0.9 + (hash(id * 17) - 0.5) * 0.6, 0.4 + hash(id * 19) * 0.9, 1.0 + hash(id * 23) * 1.6 + (4.75 - r1) * 0.35), w: V(hash(id * 29) - 0.5, hash(id * 31) - 0.5, hash(id * 37) - 0.5).multiplyScalar(5) }); id++; } }
  BRK.userData.pieces = pieces;
  const beam = new THREE.Mesh(new THREE.ConeGeometry(4.2, 40, 48, 1, true), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { uA: { value: 0 } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform float uA; varying vec2 vUv; void main(){ float k = pow(vUv.y, 1.6) * (0.5 + 0.5 * sin(vUv.x * 60.0) * 0.2); gl_FragColor = vec4(vec3(1.0, 0.92, 0.75) * k * uA, 1.0); }` }));
  beam.rotation.x = -Math.PI / 2; beam.position.set(0, R - 1.2, 20); BRK.add(beam); BRK.userData.beam = beam;
  const back = new THREE.Mesh(new THREE.CircleGeometry(4.6, 64), glow(0xfff0d0, 0)); back.position.set(0, R - 1.2, -40); BRK.add(back); BRK.userData.back = back;
  const N = 1500, dp = new Float32Array(N * 3), dg = new THREE.BufferGeometry(); dg.setAttribute("position", new THREE.BufferAttribute(dp, 3));
  const dust = new THREE.Points(dg, new THREE.PointsMaterial({ map: DOT, color: 0xffe8c8, size: 0.08, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending })); BRK.add(dust); BRK.userData.dust = dust; }
function breakthrough(t, k) { const B = BRK.userData; B.pieces.forEach((p, i) => { const u = Math.max(0, k - 0.15 * (1 - p.home.clone().setY(p.home.y - (R - 1.2)).length() / 4.75) * 0 - 0.04 * hash(i * 37)); p.m.position.copy(p.home).add(p.v.clone().multiplyScalar(u)).add(V(0, -4.9 * u * u * 0.9, 0)); if (k <= 0) { const sh3 = Math.sin(i * 13.1 + k * 0) * 0; }
    if (p.m.position.y < -0.4) p.m.position.y = -0.4; p.m.rotation.set(p.w.x * u, p.w.y * u, p.w.z * u); });
  B.beam.material.uniforms.uA.value = smooth(clamp(k * 1.5)) * 0.05; B.back.material.color.setRGB(1, 0.85, 0.65).multiplyScalar(smooth(clamp(k * 2)) * 0.9);
  const d = B.dust, p = d.geometry.attributes.position; d.material.opacity = 0.45 * smooth(clamp(k * 3)) * (1 - clamp(k - 1.2));
  for (let i = 0; i < p.count; i++) { const a = hash(i) * TAU, r = Math.sqrt(hash(i * 3)) * 4.5, sp = 1 + hash(i * 5) * 3;
    p.setXYZ(i, Math.cos(a) * r * (1 + k * 0.3), Math.sin(a) * r + (R - 1.2) + Math.sin(i + k) * 0.3 * k, k * sp + hash(i * 7) * 0.4); } p.needsUpdate = true; }

// =====================================================================================================================
// DIAGRAM 4 · TWO TUBES (metres): two single-track tubes ~40 m apart inside the rock, cross passages every ~325 m
// =====================================================================================================================
const TT = new THREE.Group(); scene.add(TT); TT.position.set(60000, 0, 0); TT.visible = false;
const TTL = 3000, GAP = 40;
{ const blk = new THREE.Mesh(new THREE.BoxGeometry(160, 90, TTL, 1, 1, 1), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: `varying vec3 vW; varying vec3 vN; void main(){ vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `varying vec3 vW; varying vec3 vN; ${NOISE} void main(){ vec3 v = normalize(cameraPosition - vW); float fr = pow(1.0 - abs(dot(normalize(vN), v)), 2.0);
      float y = vW.y + 6.0 * fbm(vW * 0.01); float st = abs(fract(y / 9.0) - 0.5) / fwidth(y / 9.0); float line = 1.0 - smoothstep(0.0, 1.3, st);
      gl_FragColor = vec4(vec3(0.35, 0.55, 0.85) * (0.15 + 0.9 * fr) + vec3(0.5, 0.75, 1.0) * line * 0.35, 0.05 + 0.25 * fr + 0.2 * line); }`, extensions: { derivatives: true } }));
  blk.position.set(0, 0, -TTL / 2); blk.renderOrder = 3; TT.add(blk);
  const tubeM = (c) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c), transparent: true, opacity: 0.55, depthWrite: false, toneMapped: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending });
  TT.userData.tubes = [-GAP / 2, GAP / 2].map((x) => { const g = new THREE.CylinderGeometry(4.7, 4.7, TTL, 48, 1, true); g.rotateX(Math.PI / 2); const m = new THREE.Mesh(g, tubeM(0x1f6f9a)); m.position.set(x, 0, -TTL / 2); m.renderOrder = 4; TT.add(m);
    for (let z = 0; z > -TTL; z -= 12) { const r = new THREE.Mesh(new THREE.TorusGeometry(4.7, 0.12, 6, 48), tubeM(0x58d6ff)); r.position.set(x, 0, z); r.renderOrder = 5; TT.add(r); } return m; });
  TT.userData.pass = []; for (let z = -120; z > -TTL; z -= 325) { const g = new THREE.CylinderGeometry(1.8, 1.8, GAP - 9.4, 24, 1, true); g.rotateZ(Math.PI / 2);
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: new THREE.Color(0x3dff8c).multiplyScalar(2.5), transparent: true, opacity: 0, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending })); m.position.set(0, -1.5, z); m.renderOrder = 6; TT.add(m); TT.userData.pass.push(m); }
  TT.userData.trains = [-GAP / 2, GAP / 2].map((x) => { const g = new THREE.Group(); for (let i = 0; i < 8; i++) { const car = new THREE.Mesh(new RoundedBoxGeometry(2.9, 3.6, 25, 2, 0.6), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xfff0cc).multiplyScalar(1.6), toneMapped: false })); car.position.z = -i * 26.5; g.add(car); }
    const hl = new THREE.Mesh(new THREE.SphereGeometry(1.4, 12, 8), glow(0xffffff, 10)); hl.position.z = 13; g.add(hl); g.position.set(x, -1.2, 0); TT.add(g); return g; }); }
const TTW = (x, y, z) => TT.localToWorld(V(x, y, z));
function twin(t, kTrain, kPass) { const [a, b] = TT.userData.trains; a.position.z = lerp(-150, -900, kTrain); a.rotation.y = Math.PI; b.position.z = lerp(-1250, -400, kTrain);
  TT.userData.pass.forEach((m, i) => { m.material.opacity = clamp(kPass * TT.userData.pass.length - i) * 0.9; }); }

// =====================================================================================================================
// ORBI: the task board on a phone; a task is picked up, the targets rise ("Throw into …" / "New private space"), it flies in
// (TaskThrow.tsx; the toast text is Void.tsx's: "Task 3 is in Tunnel crew now · open Spaces to see it there")
// =====================================================================================================================
const ORS = new THREE.Group(); scene.add(ORS); ORS.position.set(0, 0, -30000); ORS.visible = false;
const PH = makePhone(); ORS.add(PH.g); PH.g.position.set(0, 1.25, 0); PH.g.scale.setScalar(1.25);
{ const fl = new THREE.Mesh(new THREE.CircleGeometry(30, 64), new THREE.MeshStandardMaterial({ color: 0x0f1013, roughness: 0.6, metalness: 0.3 })); fl.rotation.x = -Math.PI / 2; fl.receiveShadow = true; ORS.add(fl);
  const ped = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.85, 0.12, 64), new THREE.MeshPhysicalMaterial({ color: 0x1a1d22, roughness: 0.3, metalness: 0.6, clearcoat: 0.5 }))); ped.position.y = 0.06; ORS.add(ped); }
const IMG = { ph: await img("shots_live/phone.png") };
const TASKS = [[1, "Survey the north portal"], [2, "Order disc cutters"], [3, "Check the Sedrun shaft lift"], [4, "Water report, km 14"]];
function drawPh(g, st) { if (IMG.ph) { g.drawImage(IMG.ph, 0, 0, 780, 1688); g.fillStyle = "rgba(4,5,8,.6)"; g.fillRect(0, 0, 780, 1688); } else { g.fillStyle = "#0b0d10"; g.fillRect(0, 0, 780, 1688); }
  g.fillStyle = "#fff"; g.font = "900 44px D"; g.fillText("Tasks", 50, 330);
  TASKS.forEach(([n, txt], i) => { if (st.gone && n === 3) return; const y = 380 + i * 160; const picked = st.grab && n === 3; g.globalAlpha = picked ? 0.25 : 1;
    g.fillStyle = "rgba(255,255,255,.06)"; rr(g, 50, y, 680, 136, 24); g.fill(); g.fillStyle = "#9aa3ad"; g.font = "700 24px M"; g.fillText(`Task ${n}`, 80, y + 46); g.fillStyle = "#e8ecf0"; g.font = "700 32px M"; g.fillText(txt, 80, y + 98); g.globalAlpha = 1; });
  if (st.grab) { const k = st.rise; const gr = g.createRadialGradient(390, 1688, 50, 390, 1688, 1300); gr.addColorStop(0, `rgba(0,0,0,${0.75 * k})`); gr.addColorStop(0.6, `rgba(0,0,0,${0.25 * k})`); gr.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = gr; g.fillRect(0, 0, 780, 1688);
    const zones = [["THROW INTO TUNNEL CREW", "only its members see it", true], ["NEW PRIVATE SPACE", "take it private with your team", false]];
    zones.forEach(([b, s, orbit], i) => { const w = 330, h = 280, x = 45 + i * (w + 30), y0 = 1300 + (1 - k) * 120; const hot = st.hot === i, eat = st.eat && hot, sc = (hot ? 1.08 : 1) * (eat ? 1 + 0.14 * Math.sin(Math.PI * st.eat) : 1);
      g.save(); g.translate(x + w / 2, y0 + h / 2); g.scale(sc, sc); g.globalAlpha = k; g.fillStyle = hot ? "rgba(10,40,24,.92)" : "rgba(20,22,26,.88)"; rr(g, -w / 2, -h / 2, w, h, 52); g.fill();
      g.setLineDash(hot ? [] : [14, 10]); g.lineWidth = 3; g.strokeStyle = hot ? green : "rgba(255,255,255,.35)"; g.stroke(); g.setLineDash([]);
      if (hot) { g.strokeStyle = "rgba(61,255,140,.14)"; g.lineWidth = 12; rr(g, -w / 2 - 8, -h / 2 - 8, w + 16, h + 16, 58); g.stroke(); }
      const gr2 = g.createRadialGradient(0, -60, 0, 0, -60, 56); gr2.addColorStop(0, "rgba(61,255,140,.22)"); gr2.addColorStop(1, "rgba(61,255,140,.04)"); g.fillStyle = gr2; g.beginPath(); g.arc(0, -60, 56, 0, TAU); g.fill();
      g.strokeStyle = green; g.lineWidth = 5; if (orbit) { g.save(); g.translate(0, -60); g.rotate(hot ? st.spin : 0); g.beginPath(); g.ellipse(0, 0, 30, 12, 0.5, 0, TAU); g.stroke(); g.beginPath(); g.arc(0, 0, 8, 0, TAU); g.fillStyle = green; g.fill(); g.restore(); }
      else { rr(g, -18, -60, 36, 28, 6); g.stroke(); g.beginPath(); g.arc(0, -62, 12, Math.PI, 0); g.stroke(); }
      g.fillStyle = "#fff"; g.font = "900 26px D"; g.textAlign = "center"; const words = b.split(" "), l1 = words.slice(0, 2).join(" "), l2 = words.slice(2).join(" "); g.fillText(l1, 0, 28); g.fillText(l2, 0, 60);
      g.fillStyle = "#9a9a9a"; g.font = "600 19px M"; g.fillText(s, 0, 100); g.textAlign = "left"; g.restore(); }); }
  if (st.grab && !st.gone) { const s = st.fly ? 1 - 0.88 * st.fly : 1, rot = (st.fly || 0) * 540 * Math.PI / 180; g.save(); g.translate(st.cx, st.cy); g.rotate(rot); g.scale(s, s); g.globalAlpha = 1 - (st.fly || 0);
    g.fillStyle = "rgba(24,26,30,.96)"; rr(g, -230, -62, 460, 124, 30); g.fill(); g.strokeStyle = "rgba(255,255,255,.25)"; g.lineWidth = 2; g.stroke();
    g.fillStyle = "#aaa"; g.font = "700 20px M"; g.fillText("Task 3", -200, -14); g.fillStyle = "#fff"; g.font = "700 28px M"; g.fillText("Check the Sedrun shaft lift", -200, 28); g.restore(); }
  if (st.toast) { g.globalAlpha = st.toast; g.fillStyle = "rgba(14,16,20,.94)"; rr(g, 40, 1150, 700, 104, 26); g.fill(); g.strokeStyle = "rgba(61,255,140,.5)"; g.lineWidth = 2; g.stroke();
    g.fillStyle = "#fff"; g.font = "700 26px M"; g.fillText("Task 3 is in Tunnel crew now", 70, 1196); g.fillStyle = "#9aa3ad"; g.font = "600 21px M"; g.fillText("open Spaces to see it there", 70, 1232); g.globalAlpha = 1; } }

// =====================================================================================================================
// OVERLAYS
// =====================================================================================================================
H.callouts({ erst: ["Erstfeld", "#ffd166", "north portal"], bod: ["Bodio", "#ffd166", "south portal"], gosch: ["Göschenen", "#ffb340", ""], airo: ["Airolo", "#ffb340", ""],
  spiral: ["Spiral tunnel", "#ffb340", "the track loops to climb"], disc: ["Disc cutter", "#cfd6dd", "steel, pressed into the rock"], crk: ["Cracks meet", "#ffd166", "chips break off"], duct: ["Air duct", "#7fd0ff", "cooled air in"],
  l0: ["Rock", "#b8aea4", ""], l1: ["Shotcrete", "#cfcac2", ""], l2: ["Waterproof layer", "#d8e6c8", ""], l3: ["Concrete lining", "#ffffff", ""], pipe: ["Drain pipe", "#8fd3ff", "under the tracks"],
  sAm: ["Amsteg", "#ffd166", "access tunnel"], sSe: ["Sedrun", "#ffd166", "2 shafts ~800 m"], sFa: ["Faido", "#ffd166", "access tunnel"], tA: ["Tube 1", "#58d6ff", "north → south"], tB: ["Tube 2", "#58d6ff", "south → north"], xp: ["Cross passage", "#3dff8c", "every ~325 m"] });
const card = (a, b, c = "#fff") => `<div style="padding:20px 26px;border-radius:22px;background:rgba(8,10,16,.8);border:1.5px solid rgba(255,255,255,.2);text-align:center"><div style="font:700 24px M;letter-spacing:.14em;color:#aab3bd">${a}</div><div style="font:900 56px D;font-stretch:112%;color:${c};margin-top:6px">${b}</div></div>`;
const pill = (s) => `<div style="padding:12px 22px;border-radius:30px;background:rgba(8,10,16,.75);border:1.5px solid rgba(255,255,255,.25);font:700 26px M;letter-spacing:.14em;color:#cfd6dd">${s}</div>`;
const big = (id, n, sub, c = "#fff", sc = "#ffd166") => `<div style="width:1080px;text-align:center"><div id="${id}" style="font:900 150px/0.9 D;font-stretch:112%;color:${c};text-shadow:0 12px 50px rgba(0,0,0,.6)">${n}</div><div style="font:800 36px D;letter-spacing:.12em;color:${sc};margin-top:8px;text-shadow:0 4px 20px rgba(0,0,0,.7)">${sub}</div></div>`;
const row = (...c) => `<div style="width:1080px;display:flex;justify-content:center;gap:18px">${c.join("")}</div>`;
const center = (h) => `<div style="width:1080px;text-align:center">${h}</div>`;
hudEl("elev", big("eN", "470 m", "ABOVE SEA LEVEL", "#fff", "#ffb340"), { left: "0px", top: "190px" });
hudEl("flatc", row(card("HIGHEST POINT", "549 m", "#58d6ff"), card("LENGTH", "57 km", "#58d6ff")), { left: "0px", top: "1440px" });
hudEl("temp", big("tN", "20 °C", "ROCK TEMPERATURE", "#fff", "#ff6b3d"), { left: "0px", top: "190px" });
hudEl("deep", row(card("ROCK OVERHEAD", "UP TO 2.3 KM", "#ffd166")), { left: "0px", top: "1440px" });
hudEl("xpc", row(card("ESCAPE PASSAGES", "EVERY ~325 m", green)), { left: "0px", top: "1440px" });
hudEl("five", row(card("DUG FROM", "5 PLACES AT ONCE", "#ffd166")), { left: "0px", top: "1440px" });
hudEl("date", row(card("BREAKTHROUGH", "15 OCT 2010", "#ffd166")), { left: "0px", top: "1440px" });
hudEl("off", `<div style="width:1080px;text-align:center"><div style="font:900 190px/0.9 D;font-stretch:112%;color:#fff;text-shadow:0 12px 50px rgba(0,0,0,.7)">8 cm</div><div style="font:800 36px D;letter-spacing:.12em;color:#ffd166;margin-top:10px">OFF, AFTER YEARS OF DIGGING</div><div style="margin:26px auto 0;width:520px;height:26px;position:relative"><div style="position:absolute;left:0;right:0;top:11px;height:4px;background:#fff"></div>${Array.from({ length: 9 }, (_, i) => `<div style="position:absolute;left:${i * 65}px;top:${i % 4 === 0 ? 0 : 6}px;width:3px;height:${i % 4 === 0 ? 26 : 14}px;background:#fff"></div>`).join("")}</div></div>`, { left: "0px", top: "190px" });
hudEl("realHead", center(pill("REAL GOTTHARD CUTTERHEAD · ERSTFELD")), { left: "0px", top: "1120px" });
hudEl("realCross", center(pill("REAL CROSS PASSAGE · GOTTHARD BASE TUNNEL")), { left: "0px", top: "1120px" });
hudEl("realTube", center(pill("THE REAL TUNNEL TODAY · SEDRUN")), { left: "0px", top: "1120px" });
hudEl("terrain", center(pill("REAL TERRAIN DATA · ROUTES APPROX.")), { left: "0px", top: "1120px" });
hudEl("diag", center(pill("DIAGRAM")), { left: "0px", top: "1120px" });
hudEl("thermal", center(pill("THERMAL VIEW · DIAGRAM")), { left: "0px", top: "1120px" });
hudEl("chips", `<div style="width:1080px;display:flex;justify-content:center;gap:16px">${["PICK UP A TASK", "THROW IT", "IT'S THEIRS"].map((s) => `<div style="padding:18px 24px;border-radius:20px;background:rgba(8,10,16,.82);border:1.5px solid ${green};font:800 32px D;color:#fff">${s}</div>`).join("")}</div>`, { left: "0px", top: "1440px" });

// =====================================================================================================================
// THE FILM
// =====================================================================================================================
function sets(s) { const terr = s === "terr" || s === "xray"; TERR.visible = terr; SKY.visible = s === "terr"; SPI.visible = s === "spi"; DSC.visible = s === "dsc"; TUN.visible = s === "tun" || s === "brk"; TT.visible = s === "tt";
  BRK.visible = s === "brk"; LIN.visible = s === "lin"; ORS.visible = s === "orbi"; TWIN.visible = false; SITES.g.visible = false; for (const f of FACES) f.visible = false;
  OLDL.visible = OLDT.visible = BASEL.visible = TRAIN.visible = false; SECT.visible = false; hidePhotos();
  scene.fog = null; scene.background = s === "terr" ? null : s === "xray" ? new THREE.Color(0x03060c) : s === "orbi" ? new THREE.Color(0x07080a) : s === "photo" ? new THREE.Color(0x000000) : new THREE.Color(0x030405);
  if (terr) camRange(2, 60000); else camRange(0.05, 3000); TU.uX.value = 0; TERR.userData.mesh.material.depthWrite = s === "terr"; }
function lightAt(c, hemi = 0.4) { H.key.color.set(0xfff1e0); H.key.intensity = 2.4; H.key.position.copy(c).add(V(3, 6, 5)); H.key.target.position.copy(c);
  const s = H.key.shadow.camera; Object.assign(s, { left: -8, right: 8, top: 8, bottom: -8, near: 1, far: 40 }); s.updateProjectionMatrix(); H.key.castShadow = true;
  H.hemi.color.set(0x6f86a8); H.hemi.groundColor.set(0x101418); H.hemi.intensity = hemi; H.envK.value = 0.45; H.rimA.intensity = 0.9; H.rimB.intensity = 0.6; }
const OW = (x, y, z) => ORS.localToWorld(V(x, y, z));
const ERST = PW("Erstfeld"), BOD = PW("Bodio"), GOS = PW("Goeschenen"), AIR = PW("Airolo"), SED = PW("Sedrun");
const dof = (focus, ap = 0.00025, mb = 0.006) => { H.bokeh.enabled = true; H.bokeh.uniforms.focus.value = focus; H.bokeh.uniforms.aperture.value = ap; H.bokeh.uniforms.maxblur.value = mb; };

H.frame("Get the job to the right team.", async (t) => {
  H.cam.up.set(0, 1, 0); H.zoom = 1; H.bloom.strength = 0.3; H.grade.uniforms.uVig.value = 0.3; SPU.uT.value = t; DU.uT.value = t; TUU.uT.value = t;

  if (t < at("climb")) { // HOOK: the real Alps; the old line over them, the new one straight through
    sets("terr"); move(t, 0, at("climb"), [V(-1500, 520, -3500), V(-300, 150, -800), 40], [V(-1150, 430, -2900), V(-150, 130, -300), 40], 0.01);
    drawTo(OLDL, prog(t, 0.3, fr("hook", 0.5))); OLDT.visible = OLDL.visible; drawTo(OLDT, prog(t, 0.3, fr("hook", 0.5)) > 0.45 ? 1 : 0);
    drawTo(BASEL, prog(t, fr("hook", 0.55), end("hook"))); BASEL.material.opacity = 1;
    title(t, fr("hook", 0.02), fr("hook", 0.9), "Gotthard Base Tunnel", "Straight through the Alps", 150); hudShow("terrain", win(t, 0.2, at("climb")));
  } else if (t < at("flat")) { // CLIMB: a train's light runs up the old line, the height counts up; then a spiral tunnel (diagram)
    if (t < fr("climb", 0.6)) { sets("terr"); OLDL.visible = true; drawTo(OLDL, 1); OLDT.visible = true; drawTo(OLDT, 1);
      const k = smooth(prog(t, at("climb"), fr("climb", 0.6))) * 0.53, p = along(OLD, k); TRAIN.visible = true; TRAIN.position.copy(p.w); TRAIN.scale.setScalar(1.4);
      let hmax = 0; for (let i = 0; i <= p.i; i++) hmax = Math.max(hmax, OLD[i].h); H.$("eN").textContent = `${Math.round(Math.min(1150, Math.max(470, hmax)) / 10) * 10} m`; hudShow("elev", 1);
      const tg = p.w.clone(); move(t, at("climb"), fr("climb", 0.6), [ERST.clone().add(V(1300, 1000, -900)), ERST.clone().lerp(GOS, 0.3), 40], [GOS.clone().add(V(1200, 800, -500)), GOS.clone().lerp(AIR, 0.4), 40], 0.0);
      callout("gosch", t, fr("climb", 0.4), fr("climb", 0.6), GOS, 300, 1390); hudShow("terrain", 1);
    } else { sets("spi"); SPI.updateMatrixWorld(true); lightAt(SPI.position, 0.35); const k = prog(t, fr("climb", 0.6), at("flat")), c = SPI.userData.c;
      drawTo(SPI.userData.tl, 1); SPI.userData.tr.position.copy(c.getPointAt(clamp(0.1 + k * 0.85))); const a = 0.6 + k * 0.9;
      move(t, fr("climb", 0.6), at("flat"), [SW(Math.cos(a) * 95, 30, Math.sin(a) * 95), SW(0, 6, 0), 34], [SW(Math.cos(a + 0.25) * 82, 24, Math.sin(a + 0.25) * 82), SW(0, 6, 0), 34], 0);
      callout("spiral", t, fr("climb", 0.68), at("flat"), SW(-9, 4.5, 0), 760, 1000); hudShow("diag", 1); hudShow("elev", win(t, fr("climb", 0.6), at("flat"))); H.$("eN").textContent = "1150 m"; }
  } else if (t < at("machine")) { // FLAT: the mountain turns to glass; the real profile under the route; the new line at the bottom
    sets("xray"); const k = smooth(prog(t, at("flat"), fr("flat", 0.3))); TU.uX.value = k * 0.9; SECT.visible = true; SECT.material.uniforms.uA.value = k;
    BASEL.visible = true; drawTo(BASEL, prog(t, fr("flat", 0.2), fr("flat", 0.6))); OLDL.visible = true; drawTo(OLDL, 1); OLDL.material.opacity = 1 - k * 0.6;
    move(t, at("flat"), at("machine"), [V(1300, 520, -2900), V(-150, 40, 300), 40], [V(1050, 400, -2450), V(-50, 30, 650), 40], 0.0);
    callout("erst", t, fr("flat", 0.3), fr("flat", 0.6), ERST, 300, 1000); callout("bod", t, fr("flat", 0.45), at("machine"), BOD, 760, 1000);
    hudShow("flatc", win(t, fr("flat", 0.5), at("machine"))); hudShow("terrain", 1);
  } else if (t < at("hot")) { // MACHINE: the real cutterhead, then the disc cutters at work (diagram, macro)
    if (t < fr("machine", 0.45)) { sets("photo"); look(V(0, 0, 0), V(0, 0, -1), 40); photo("head", lerp(1.0, 1.18, prog(t, at("machine"), fr("machine", 0.45))), -0.15, 0); hudShow("realHead", 1); }
    else { sets("dsc"); DSC.updateMatrixWorld(true); lightAt(DSC.position, 0.25); H.key.position.copy(DSC.position).add(V(5, 7, 6)); discs(t, prog(t, fr("machine", 0.45), at("hot")));
      move(t, fr("machine", 0.45), at("hot"), [DW_(9.6, 1.5, 1.2), DW_(4.0, -0.2, 0.0), 58], [DW_(8.9, 1.1, 0.7), DW_(4.0, -0.25, 0.0), 58], 0.0);
      dof(5.2, 0.00006, 0.003); callout("disc", t, fr("machine", 0.55), at("hot"), DW_(DSC.userData.discs[2].d.position.x, 1.3, 1.0), 760, 1000); callout("crk", t, fr("machine", 0.8), at("hot"), DW_(4.0, -0.6, 0.5), 300, 1390); hudShow("diag", 1); }
  } else if (t < at("water")) { // HOT: inside, thermal view; rock ~45 °C; then cooled air pours from the duct
    sets("tun"); TUN.updateMatrixWorld(true); lightAt(TW(0, 4, -10), 0.3); H.key.intensity = 0.8; TUU.uWet.value = 0; const th = smooth(prog(t, fr("hot", 0.18), fr("hot", 0.32))); TUU.uTh.value = th; const cool = smooth(prog(t, fr("hot", 0.7), at("water"))); TUU.uCool.value = cool;
    airflow(t, cool); H.bloom.strength = 0.45;
    move(t, at("hot"), at("water"), [TW(-1.4, 2.0, -2), TW(-0.9, 2.5, -40), 44], [TW(-1.2, 2.1, -12), TW(-0.6, 2.6, -50), 44], 0.0);
    H.$("tN").textContent = `${Math.round(lerp(20, 45, smooth(prog(t, fr("hot", 0.25), fr("hot", 0.6)))))} °C`; hudShow("temp", win(t, fr("hot", 0.2), at("water")));
    hudShow("deep", win(t, at("hot"), fr("hot", 0.5))); hudShow("thermal", th); callout("duct", t, fr("hot", 0.72), at("water"), TW(1.7, 5.6, -10), 760, 1000);
  } else if (t < at("twin")) { // WATER: jets from cracks; then the lining, exploded, and the drain
    if (t < fr("water", 0.45)) { sets("tun"); TUN.updateMatrixWorld(true); lightAt(TW(0, 4, -10), 0.3); H.key.intensity = 0.8; TUU.uTh.value = 0; TUU.uCool.value = 0; TUU.uWet.value = smooth(prog(t, at("water"), fr("water", 0.2)));
      jets(t, smooth(prog(t, at("water") + 0.1, fr("water", 0.12)))); move(t, at("water"), fr("water", 0.45), [TW(0.8, 1.6, 0), TW(-1.4, 3.8, -18), 44], [TW(0.5, 1.8, -5), TW(-1.8, 4.0, -22), 44], 0.0); hudShow("diag", 1); }
    else { sets("lin"); LIN.updateMatrixWorld(true); lightAt(LIN.position, 0.45); H.key.position.copy(LIN.position).add(V(6, 9, 10)); const k = prog(t, fr("water", 0.45), fr("water", 0.95)); lining(t, k);
      const a = 0.5 + k * 0.25; move(t, fr("water", 0.45), at("twin"), [LW(Math.sin(a) * 22, 4.5, Math.cos(a) * 22), LW(0, 0, -2), 38], [LW(Math.sin(a) * 19, 3.5, Math.cos(a) * 19), LW(0, -0.3, -1), 38], 0.0);
      const L = LIN.userData.layers, ids = ["l0", "l1", "l2", "l3"]; ids.forEach((id, i) => callout(id, t, fr("water", 0.45 + 0.1 * i), at("twin"), LW(Math.cos(2.2) * (5.2 - i * 0.35), Math.sin(2.2) * (5.2 - i * 0.35), L[i].position.z + 1), 300, 560 + i * 120));
      callout("pipe", t, fr("water", 0.85), at("twin"), LW(0, -2.35, 1.4), 760, 1000); hudShow("diag", 1); }
  } else if (t < at("split")) { // TWIN + ESCAPE: the real tube today; then two tubes inside the glass mountain, and the passages between
    if (t < fr("twin", 0.32)) { sets("photo"); look(V(0, 0, 0), V(0, 0, -1), 40); photo("tube", lerp(1.0, 1.15, prog(t, at("twin"), fr("twin", 0.32))), 0.1, 0); hudShow("realTube", 1); }
    else if (t < fr("escape", 0.62)) { sets("tt"); TT.updateMatrixWorld(true); H.bloom.strength = 0.5;
      const kT = prog(t, fr("twin", 0.32), fr("escape", 0.62)), kP = t < at("escape") ? 0 : prog(t, fr("escape", 0.05), fr("escape", 0.5)); twin(t, kT, kP);
      move(t, fr("twin", 0.32), fr("escape", 0.62), [TTW(70, 55, 60), TTW(0, -6, -260), 40], [TTW(55, 38, -120), TTW(0, -6, -520), 40], 0);
      callout("tA", t, fr("twin", 0.42), at("escape"), TTW(-GAP / 2, 4.7, -220), 300, 1000); callout("tB", t, fr("twin", 0.52), at("escape"), TTW(GAP / 2, 4.7, -300), 760, 1390);
      callout("xp", t, fr("escape", 0.3), fr("escape", 0.62), TTW(0, -1.5, -445), 760, 1000); hudShow("xpc", win(t, fr("escape", 0.2), fr("escape", 0.62))); hudShow("diag", 1); }
    else { sets("photo"); look(V(0, 0, 0), V(0, 0, -1), 40); photo("cross", lerp(1.0, 1.16, prog(t, fr("escape", 0.62), at("split"))), 0, 0); hudShow("realCross", 1); }
  } else if (t < at("meet")) { // SPLIT: five sites; shafts and access tunnels; the faces advance toward each other
    sets("xray"); TU.uX.value = 0.9; SECT.visible = true; SECT.material.uniforms.uA.value = 1; SITES.g.visible = true;
    const ks = prog(t, fr("split", 0.3), fr("split", 0.55)); for (const n of ["Amsteg", "Sedrun", "Faido"]) drawTo(SITES[n].m, ks); for (const n of ["Erstfeld", "Bodio"]) SITES[n].m.visible = false;
    const kf = smooth(prog(t, fr("split", 0.5), fr("split", 0.98))); FACES.forEach((m) => drawTo(m, kf));
    move(t, at("split"), at("meet"), [V(2600, 1500, -2600), V(-100, 40, 500), 40], [V(2200, 1100, -2200), V(0, 30, 700), 40], 0);
    callout("sAm", t, fr("split", 0.35), at("meet"), SITES.Amsteg.top, 300, 760); callout("sSe", t, fr("split", 0.4), at("meet"), SITES.Sedrun.top, 760, 1000); callout("sFa", t, fr("split", 0.45), at("meet"), SITES.Faido.top, 300, 1390);
    hudShow("five", win(t, fr("split", 0.5), at("meet"))); hudShow("terrain", 1);
  } else if (t < at("orbi")) { // MEET: slow motion, the last rock gives way; light from the other side; 8 cm
    sets("brk"); TUN.updateMatrixWorld(true); BRK.updateMatrixWorld(true); lightAt(TW(0, 3, -128), 0.25); H.key.position.copy(TW(2.5, 6, -120)); H.key.intensity = 1.0; TUU.uTh.value = 0; TUU.uCool.value = 0; TUU.uWet.value = 0.3;
    const k = prog(t, fr("meet", 0.3), fr("meet", 0.3) + 4.5) * 1.6; breakthrough(t, k); H.bloom.strength = 0.3;
    move(t, at("meet"), at("orbi"), [TW(0.6, 2.6, -110), TW(0, 3.4, -140), 42], [TW(0.2, 3.0, -121), TW(0, 3.5, -142), 42], 0); flash(t, fr("meet", 0.3) + 0.1, 0.25, 4, "#fff3dc");
    hudShow("date", win(t, at("meet"), fr("meet", 0.42))); hudShow("off", win(t, fr("meet", 0.62), at("orbi") + 0.2)); hudShow("diag", win(t, at("meet"), fr("meet", 0.6)));
  } else { // ORBI: pick up a task and throw it into a space
    sets("orbi"); ORS.updateMatrixWorld(true); lightAt(ORS.position, 0.45); H.key.position.copy(ORS.position).add(V(3, 6, 5));
    const g0 = fr("orbi", 0.55); const grab = t > g0 ? 1 : 0, rise = smooth(prog(t, g0, g0 + 0.5));
    const mv = smooth(prog(t, fr("orbi2", 0.0), fr("orbi2", 0.42))), fly = prog(t, fr("orbi2", 0.48), fr("orbi2", 0.72)), gone = t > fr("orbi2", 0.72);
    const cx = lerp(390, 210, mv) + Math.sin(t * 3) * 6 * (1 - mv), cy = lerp(768 - 30 * rise, 1440, mv), hot = mv > 0.7 ? 0 : -1, eat = gone ? clamp((t - fr("orbi2", 0.72)) / 0.65) : 0;
    const toast = t > fr("orbi2", 0.8) ? smooth(prog(t, fr("orbi2", 0.8), fr("orbi2", 0.9))) : 0;
    screen(PH, { grab: grab && !(gone && eat >= 1) ? 1 : grab && t < fr("orbi2", 0.95) ? 1 : 0, rise: Math.round(rise * 20) / 20, cx: Math.round(cx), cy: Math.round(cy), hot, fly: Math.round(fly * 30) / 30, gone, eat: Math.round(eat * 20) / 20, spin: Math.round(t * 4 * 10) / 10, toast: Math.round(toast * 10) / 10 }, drawPh);
    if (t < at("orbi2")) move(t, at("orbi"), at("orbi2"), [OW(0.9, 1.6, 4.6), OW(0, 1.3, 0), 36], [OW(0.25, 1.4, 3.0), OW(0, 1.28, 0), 36], 0.02);
    else move(t, at("orbi2"), end("end") + 1.5, [OW(0.25, 1.4, 3.0), OW(0, 1.28, 0), 36], [OW(-0.15, 1.35, 3.4), OW(0, 1.25, 0), 36], 0.02);
    PH.g.rotation.y = 0.1 * Math.sin(t * 0.4); hudShow("chips", win(t, at("orbi3"), at("end") + 0.2));
  }
  if (window.DBG && window.DBG[0]) { const d = window.DBG[0].split(",").map(Number); look(V(d[0], d[1], d[2]), V(d[3], d[4], d[5]), d[6]); if (window.DBG[1] === "clean") { for (const id of ["hud", "lines", "title", "sub"]) { const e = H.$(id); if (e) e.style.visibility = "hidden"; } } }
});
await H.ready();
