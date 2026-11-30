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
