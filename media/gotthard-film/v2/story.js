// GOTTHARD v2 — the reference's 18 lines, each acted out in CGI (owner brief: ../OWNER_BRIEF.md, plan: ../FIX_BRIEF.md).
// Not an ad (owner 2026-11-30): no product lines, only the end card. Units: metres. Three sets:
//   VALLEY: the REAL Reuss valley + Gotthard massif from elevation data (ref/dem, 52.5 m/px) with a finer 10 m mesh around
//           Erstfeld, real track (rails, sleepers, ballast, catenary), the SBB ICN train (Printables #1351631, CC BY,
//           Alex_Repairs), a steep ramp and zigzag switchbacks, the mountain cut open along the tunnel line.
//   TUNNEL: a 9.5 m bore at y = -6000: rock → shotcrete → membrane → lining, the TBM (cutterhead, 62 disc cutters, shield,
//           grippers, gantries, conveyor), ducts, water, drains, the breakthrough. Workers: BodyParts3D (CC BY 4.0).
//   X-RAY:  both tubes, cross passages, headings and shafts drawn inside the real terrain.
import { THREE, H, RoundedBoxGeometry } from "./kit/hd.js";
import { loadAnatomy, standardLayers, shell } from "./kit/anatomy.js";
import { GLTFLoader } from "./kit/lib/jsm/loaders/GLTFLoader.js";
import { makePerson } from "./person.js";
const { V, clamp, ease, smooth, out, lerp, win, prog, at, end, fr, move, look, callout, hudEl, hudShow, flash, metal, paint, glow } = H;
const scene = H.scene, TAU = Math.PI * 2, LAND = H.land;
const texL = new THREE.TextureLoader();
const tex = (u, srgb = false, rx = 1, ry = rx) => { const t = texL.load(u); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
const pbr = (name, rx, ry = rx, o = {}) => new THREE.MeshStandardMaterial({ map: tex(`kit/ph/${name}/${name}_diff_1k.jpg`, true, rx, ry), normalMap: tex(`kit/ph/${name}/${name}_nor_gl_1k.jpg`, false, rx, ry), roughnessMap: tex(`kit/ph/${name}/${name}_rough_1k.jpg`, false, rx, ry), roughness: 1, ...o });
function camRange(n, f) { if (H.cam.near !== n || H.cam.far !== f) { H.cam.near = n; H.cam.far = f; H.cam.updateProjectionMatrix(); } }
H.floor.visible = false; H.backdrop.visible = false;
const PX = (x, y) => (LAND ? [H.W / 2 + (x - 540) * 1.25, 110 + (y / 1920) * 860] : [x, y]);
const cl = (id, t, a, b, anchor, x, y) => { const [px, py] = PX(x, y); callout(id, t, a, b, anchor, px, py); };
const NOISE = `float hh(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
float nz(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
  return mix(mix(mix(hh(i), hh(i + vec3(1,0,0)), f.x), mix(hh(i + vec3(0,1,0)), hh(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(hh(i + vec3(0,0,1)), hh(i + vec3(1,0,1)), f.x), mix(hh(i + vec3(0,1,1)), hh(i + vec3(1,1,1)), f.x), f.y), f.z); }
float fbm(vec3 p){ float a = 0.5, s = 0.0; for (int i = 0; i < 5; i++) { s += a * nz(p); p = p * 2.03 + 3.1; a *= 0.5; } return s; }`;
// JS value noise (for the terrain mesh)
const jh = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
const jn = (x, y) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g); return lerp(lerp(jh(i, j), jh(i + 1, j), u), lerp(jh(i, j + 1), jh(i + 1, j + 1), u), v); };
const jfbm = (x, y) => { let a = 0.5, s = 0; for (let k = 0; k < 5; k++) { s += a * jn(x, y); x = x * 2.03 + 3.1; y = y * 2.03 + 1.7; a *= 0.5; } return s; };

// =====================================================================================================================
// SKY + SUN (north = −z, east = +x; afternoon sun from the south-west)
// =====================================================================================================================
const SUN = V(-0.5, 0.6, 0.62).normalize();
const skyTex = tex("kit/ph/kloofendal_48d_partly_cloudy_puresky/sky_4k.jpg", true);
const SKYU = { uSky: { value: skyTex }, uSun: { value: SUN }, uK: { value: 1 } };
const sky = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 32), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false, uniforms: Object.assign(SKYU, { uDark: { value: 0 } }),
  vertexShader: `varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0); gl_Position = p.xyww; }`,
  fragmentShader: `uniform sampler2D uSky; uniform vec3 uSun; uniform float uK, uDark; varying vec3 vD; void main(){ vec3 d = normalize(vD);
    vec3 c = texture2D(uSky, vec2(atan(d.z, d.x) / 6.2831853 + 0.5, asin(clamp(d.y, -1.0, 1.0)) / 3.14159265 + 0.5)).rgb;
    float sd = max(dot(d, uSun), 0.0); c += vec3(1.0, 0.85, 0.6) * pow(sd, 18.0) * 0.3 + vec3(1.3, 1.15, 0.9) * pow(sd, 900.0) * 6.0;
    c = mix(c, vec3(0.66, 0.74, 0.84), smoothstep(0.12, -0.02, d.y)); c = mix(c, mix(vec3(0.015, 0.025, 0.05), vec3(0.06, 0.09, 0.15), smoothstep(-0.3, 0.6, d.y)), uDark); gl_FragColor = vec4(c * uK, 1.0); }` }));
sky.renderOrder = -10; sky.frustumCulled = false; scene.add(sky);

// =====================================================================================================================
// TERRAIN — real DEM (1024×1792 px, 52.52 m, north up). World origin = Erstfeld, its valley floor = y 0.
// =====================================================================================================================
const PXM = 52.52, DW = 1024, DH = 1792, S = 2;
const DEM = new Uint16Array(await (await fetch("ref/dem/h11.bin")).arrayBuffer());
const PLACES = await (await fetch("ref/dem/places.json")).json();
const hPx = (px, py) => { const x = clamp(px, 0, DW - 1.001), y = clamp(py, 0, DH - 1.001), x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0;
  const g = (i, j) => DEM[(y0 + j) * DW + x0 + i]; return lerp(lerp(g(0, 0), g(1, 0), fx), lerp(g(0, 1), g(1, 1), fx), fy); };
const E0 = PLACES.Erstfeld, H0 = hPx(E0[0], E0[1]);
const toW = (px, py, hm) => V((px - E0[0]) * PXM, hm - H0, (py - E0[1]) * PXM);
const hW = (x, z) => hPx(E0[0] + x / PXM, E0[1] + z / PXM) - H0;
// the coarse mesh's own surface (same triangles), so the fine mesh meets it without a seam
const hCoarse = (x, z) => { const px = E0[0] + x / PXM - 0.5, py = E0[1] + z / PXM - 0.5, i = Math.floor(px / S), j = Math.floor(py / S), fx = px / S - i, fy = py / S - j;
  const g = (a, b) => hPx((i + a) * S + 0.5, (j + b) * S + 0.5) - H0; const A = g(0, 0), B = g(1, 0), C = g(0, 1), D = g(1, 1);
  return fx + fy < 1 ? A + fx * (B - A) + fy * (C - A) : D + (1 - fx) * (C - D) + (1 - fy) * (B - D); };
const PW = (name, dh = 0) => { const p = PLACES[name]; return toW(p[0], p[1], hPx(p[0], p[1]) + dh); };
const PORT_N = PW("Erstfeld").add(V(0, 0, 900)), PORT_S = PW("Bodio");
const TDIR = PORT_S.clone().sub(PORT_N).setY(0).normalize(), TLEN = PORT_S.clone().sub(PORT_N).setY(0).length();
const TSIDE = V(-TDIR.z, 0, TDIR.x);
const tunnelY = (s) => lerp(PORT_N.y + 10, PORT_S.y - H0 + H0 + 10, clamp(s)) + 120 * Math.sin(Math.PI * clamp(s));
const DET = { x0: -1900, x1: 2700, z0: -4700, z1: 1900, step: 10 };          // the fine-mesh rectangle
const LANDU = { uSun: { value: SUN }, uHM: { value: null }, uDim: { value: new THREE.Vector2(DW, DH) }, uOff: { value: H0 }, uX: { value: 0 }, uCut: { value: 0 },
  uC0: { value: PORT_N.clone() }, uCN: { value: TSIDE.clone().negate() }, uFog: { value: 30000 }, uHaze: { value: new THREE.Color(0.6, 0.7, 0.84) },
  tGrass: { value: tex("kit/ph/grass_ground/grass_ground_diff_1k.jpg", true) }, tAer: { value: tex("kit/ph/aerial_grass_rock/aerial_grass_rock_diff_2k.jpg", true) },
  tRock: { value: tex("kit/ph/rock_face/rock_face_diff_1k.jpg", true) }, tTrail: { value: tex("kit/ph/rocky_trail/rocky_trail_diff_1k.jpg", true) },
  uDet: { value: new THREE.Vector4(DET.x0 + 40, DET.x1 - 40, DET.z0 + 40, DET.z1 - 40) }, uDetOn: { value: 1 } };
{ const hf = new Float32Array(DW * DH); for (let i = 0; i < hf.length; i++) hf[i] = DEM[i];
  const ht = new THREE.DataTexture(hf, DW, DH, THREE.RedFormat, THREE.FloatType); ht.magFilter = ht.minFilter = THREE.LinearFilter; ht.needsUpdate = true; LANDU.uHM.value = ht; }
const LAND_GLSL = `uniform vec3 uSun; uniform sampler2D uHM, tGrass, tAer, tRock, tTrail; uniform vec2 uDim; uniform float uOff, uX, uCut, uFog; uniform vec3 uC0, uCN, uHaze;
  ${NOISE}
  float lum(vec3 c){ return dot(c, vec3(0.299, 0.587, 0.114)); }
  vec3 tri(sampler2D t, vec3 p, vec3 n, float s){ vec3 b = pow(abs(n), vec3(4.0)); b /= b.x + b.y + b.z; return texture2D(t, p.zy * s).rgb * b.x + texture2D(t, p.xz * s).rgb * b.y + texture2D(t, p.xy * s).rgb * b.z; }
  float demShadow(vec3 w){ vec2 g = vec2(w.x / 52.52, w.z / 52.52) + vec2(${E0[0].toFixed(3)}, ${E0[1].toFixed(3)});
    vec3 p = vec3(g.x, w.y + uOff + 2.0, g.y), d = vec3(uSun.x / 52.52, uSun.y, uSun.z / 52.52); float st = 0.7;
    for (int i = 0; i < 44; i++) { p += d * st; st *= 1.1; if (p.x < 0.0 || p.z < 0.0 || p.x > uDim.x || p.z > uDim.y || p.y > 4800.0) break; if (texture2D(uHM, vec2(p.x, p.z) / uDim).r > p.y) return 0.0; }
    return 1.0; }
  vec3 landColor(vec3 w, vec3 n, float dist){
    float hm = w.y + uOff, slope = 1.0 - n.y, nn = fbm(w * 0.0021), mid = fbm(w * 0.011), fine = fbm(w * 0.09);
    // texture detail as luminance (so the colours stay alpine, not the photo's own tint)
    float aer = lum(texture2D(tAer, w.xz / 420.0).rgb) * 0.6 + lum(texture2D(tAer, w.xz / 95.0).rgb) * 0.4;
    float grs = mix(lum(texture2D(tGrass, w.xz / 5.0).rgb), lum(texture2D(tGrass, w.xz / 37.0).rgb), clamp(dist / 900.0, 0.0, 1.0));
    float rk = lum(tri(tRock, w, n, 1.0 / 28.0)) * 0.65 + lum(tri(tRock, w, n, 1.0 / 190.0)) * 0.35;
    vec3 meadow = mix(vec3(0.20, 0.30, 0.09), vec3(0.36, 0.42, 0.16), smoothstep(0.35, 0.7, nn + aer * 0.4)) * (0.55 + 1.3 * mix(grs, aer, 0.5));
    vec3 forest = mix(vec3(0.035, 0.07, 0.035), vec3(0.07, 0.11, 0.05), mid) * (0.6 + 0.9 * fine) * (0.7 + 0.7 * aer);
    vec3 alpine = mix(vec3(0.30, 0.32, 0.19), vec3(0.42, 0.40, 0.30), mid) * (0.6 + 1.0 * aer);
    vec3 rock = mix(vec3(0.30, 0.30, 0.29), vec3(0.48, 0.47, 0.45), mid) * (0.45 + 1.1 * rk);
    float forestK = smoothstep(0.13, 0.22, slope + (nn - 0.5) * 0.25) * (1.0 - smoothstep(1700.0, 1950.0, hm + nn * 260.0)) * smoothstep(0.32, 0.5, mid + 0.1);
    vec3 c = mix(meadow, forest, forestK);
    c = mix(c, alpine, smoothstep(1900.0, 2250.0, hm + nn * 300.0) * (1.0 - forestK));
    c = mix(c, rock, smoothstep(0.42, 0.62, slope + (mid - 0.5) * 0.35) * (0.4 + 0.6 * smoothstep(900.0, 1900.0, hm)));
    c = mix(c, rock, smoothstep(2500.0, 2800.0, hm + nn * 300.0) * 0.6);
    float snow = smoothstep(2550.0, 2850.0, hm + (nn - 0.5) * 600.0) * (1.0 - smoothstep(0.55, 0.75, slope + (fine - 0.5) * 0.3));
    c = mix(c, vec3(0.86, 0.89, 0.95) * (0.85 + 0.2 * fine), snow);
    return c; }
  vec3 hazeIt(vec3 col, vec3 w){ float dist = length(w - cameraPosition); vec3 v = normalize(w - cameraPosition);
    vec3 haze = uHaze * (0.85 + 0.6 * pow(max(dot(v, uSun), 0.0), 5.0)); return mix(col, haze, (1.0 - exp(-dist / uFog)) * 0.92); }`;
const VALLEY = new THREE.Group(); scene.add(VALLEY);
// coarse mesh: the whole massif (2 px = 105 m grid)
const terrain = (() => {
  const nx = DW / S, ny = DH / S, pos = new Float32Array(nx * ny * 3), uv = new Float32Array(nx * ny * 2);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const px = i * S + 0.5, py = j * S + 0.5, k = j * nx + i, w = toW(px, py, hPx(px, py)); pos.set([w.x, w.y, w.z], k * 3); uv.set([px / DW, py / DH], k * 2); }
  const idx = new Uint32Array((nx - 1) * (ny - 1) * 6); let n = 0;
  for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) { const a = j * nx + i, b = a + 1, c = a + nx, d = c + 1; idx.set([a, c, b, b, c, d], n); n += 6; }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.BufferAttribute(uv, 2)); g.setIndex(new THREE.BufferAttribute(idx, 1));
  const m = new THREE.ShaderMaterial({ uniforms: LANDU, transparent: true, side: THREE.DoubleSide,
    vertexShader: `varying vec2 vUv; varying vec3 vW; void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `${LAND_GLSL} uniform vec4 uDet; uniform float uDetOn; varying vec2 vUv; varying vec3 vW;
      void main(){
        if (uDetOn > 0.5 && vW.x > uDet.x && vW.x < uDet.y && vW.z > uDet.z && vW.z < uDet.w) discard;
        if (uCut > 0.5 && dot(vW - uC0, uCN) > 0.0) discard;
        vec2 e = 1.0 / uDim; float hL = texture2D(uHM, vUv - vec2(e.x, 0.0)).r, hR = texture2D(uHM, vUv + vec2(e.x, 0.0)).r, hD = texture2D(uHM, vUv - vec2(0.0, e.y)).r, hU = texture2D(uHM, vUv + vec2(0.0, e.y)).r;
        vec3 n = normalize(vec3(hL - hR, 2.0 * 52.52, hD - hU));
        float dist = length(vW - cameraPosition);
        vec3 c = landColor(vW, n, dist);
        float l = max(dot(n, uSun), 0.0) * mix(0.12, 1.0, demShadow(vW));
        vec3 col = c * (vec3(1.0, 0.92, 0.8) * 2.4 * l + vec3(0.42, 0.55, 0.78) * 0.42 * (0.55 + 0.45 * n.y));
        col = hazeIt(col, vW);
        float a = 1.0; if (uX > 0.0) { float f = pow(1.0 - abs(dot(n, normalize(cameraPosition - vW))), 2.0); col = mix(col, vec3(0.5, 0.68, 0.95) * (0.3 + 0.9 * f), uX * 0.8); a = mix(1.0, 0.12 + 0.45 * f, uX); }
        gl_FragColor = vec4(col, a); }` });
  const mesh = new THREE.Mesh(g, m); mesh.renderOrder = 1; mesh.frustumCulled = false; VALLEY.add(mesh); return mesh;
})();

// =====================================================================================================================
// ROUTES — the valley floor line (computed from the DEM), a steep ramp and the zigzag on the east flank
// =====================================================================================================================
const VPATH = (() => { const raw = []; let cx = E0[0] - 28;
  for (let py = E0[1] - 88; py <= E0[1] + 14; py += 1) { let best = 1e9, bx = cx; for (let x = cx - 3; x <= cx + 3; x += 0.25) { const h = hPx(x, py); if (h < best) { best = h; bx = x; } } cx = bx; raw.push([bx, py]); }
  const sm = raw.map((_, i) => { let s = 0, n = 0; for (let k = -10; k <= 10; k++) { const r = raw[clamp(i + k, 0, raw.length - 1)]; s += r[0]; n++; } return [s / n, raw[i][1]]; });
  const pts = []; for (let i = 0; i < sm.length; i += 3) { const w = toW(sm[i][0], sm[i][1], hPx(sm[i][0], sm[i][1])); pts.push(w); }
  let lo = -1e9; pts.forEach((p) => { p.y = Math.max(p.y, lo); lo = p.y; });            // a railway never dips: gentle rising grade
  for (let it = 0; it < 6; it++) for (let i = 1; i < pts.length - 1; i++) pts[i].y = (pts[i - 1].y + pts[i].y * 2 + pts[i + 1].y) / 4;
  pts.forEach((p) => (p.y += 1.5)); return pts; })();
const LINE = new THREE.CatmullRomCurve3(VPATH);
// east flank: steepest ascent from a valley point just south of Erstfeld
const RB0 = LINE.getPointAt(0.93);
const UPD = (() => { let best = -1, dir = V(1, 0, 0); for (let a = -1.2; a <= 1.2; a += 0.05) { const d = V(Math.cos(a), 0, Math.sin(a)); const g = hW(RB0.x + d.x * 450, RB0.z + d.z * 450); if (g > best) { best = g; dir = d; } } return dir; })();
const ACROSS = V(-UPD.z, 0, UPD.x);
// slope base: the first point up the flank where the next 100 m climb more than 25 m
const SB = (() => { for (let u = 0; u < 2000; u += 10) { const p = RB0.clone().addScaledVector(UPD, u), q = p.clone().addScaledVector(UPD, 100); if (hW(q.x, q.z) - hW(p.x, p.z) > 25) { p.y = hW(p.x, p.z); return p; } } return RB0.clone(); })();
const STEEP = (() => { let best = 0, bu = 0; for (let u = 0; u < 2200; u += 10) { const p = RB0.clone().addScaledVector(UPD, u), q = p.clone().addScaledVector(UPD, 250); const g = hW(q.x, q.z) - hW(p.x, p.z); if (g > best) { best = g; bu = u; } } return { u: bu, grade: best / 250 }; })();
const RAMP = (() => { const raw = []; for (let i = 0; i <= 40; i++) { const u = STEEP.u - 160 + i * 11; const p = RB0.clone().addScaledVector(UPD, u); p.y = hW(p.x, p.z) + 0.8; raw.push(p); }
  const sm = raw.map((p, i) => { let y = 0, n = 0; for (let k = -2; k <= 2; k++) { const q = raw[clamp(i + k, 0, raw.length - 1)]; y += q.y; n++; } return p.clone().setY(y / n); }); return new THREE.CatmullRomCurve3(sm); })();
// zigzag: 7 legs along the contour, each one bench higher (~4 % grade), hairpins between them
const ZLEGS = (() => { const legs = [], L = 560, rise = 22; let side = 1, y = SB.y + 2;
  for (let k = 0; k < 7; k++) { let u = -40; while (u < 1500) { const c = SB.clone().addScaledVector(UPD, u); if (hW(c.x, c.z) >= y + rise / 2) break; u += 2; }
    const c = SB.clone().addScaledVector(UPD, u), a = c.clone().addScaledVector(ACROSS, -side * L / 2), b = c.clone().addScaledVector(ACROSS, side * L / 2); const pts = [];
    for (let i = 0; i <= 28; i++) { const s = i / 28; const p = a.clone().lerp(b, s); p.y = lerp(y, y + rise, s) + 0.8; pts.push(p); }
    legs.push({ pts, side }); y += rise; side = -side; }
  return legs; })();
const ZIG = (() => { const all = []; ZLEGS.forEach((l, k) => { all.push(...(k ? l.pts.slice(1) : l.pts)); if (k < ZLEGS.length - 1) { const n = ZLEGS[k + 1].pts[0], e = l.pts[l.pts.length - 1]; const c = e.clone().lerp(n, 0.5), r = Math.max(8, e.clone().setY(0).distanceTo(n.clone().setY(0)) / 2);
    for (let i = 1; i < 10; i++) { const s = i / 10, ang = Math.PI * s; const p = c.clone().addScaledVector(UPD, -Math.cos(ang) * r).addScaledVector(ACROSS, l.side * Math.sin(ang) * 35); p.y = lerp(e.y, n.y, s); all.push(p); } } });
  return new THREE.CatmullRomCurve3(all, false, "centripetal", 0.4); })();

// =====================================================================================================================
// FINE TERRAIN (10 m grid) around the line: seamless with the coarse mesh at its edge, benches cut for every track
// =====================================================================================================================
const BEDS = []; const addBed = (curve, len, width = 5) => { const n = Math.ceil(len / 4); for (let i = 0; i <= n; i++) { const p = curve.getPointAt(i / n); BEDS.push([p.x, p.y - 0.75, p.z, width]); } };
addBed(LINE, LINE.getLength()); addBed(RAMP, RAMP.getLength()); addBed(ZIG, ZIG.getLength(), 3.8);
const BGRID = new Map(); const bk = (x, z) => `${Math.floor(x / 40)},${Math.floor(z / 40)}`;
BEDS.forEach((b) => { const k = bk(b[0], b[2]); if (!BGRID.has(k)) BGRID.set(k, []); BGRID.get(k).push(b); });
function bedAt(x, z) { let best = null, bd = 1e9; const i = Math.floor(x / 40), j = Math.floor(z / 40);
  for (let a = -1; a <= 1; a++) for (let c = -1; c <= 1; c++) { const L = BGRID.get(`${i + a},${j + c}`); if (L) for (const b of L) { const d = Math.hypot(b[0] - x, b[2] - z); if (d < bd) { bd = d; best = b; } } } return [best, bd]; }
const FINE = (() => {
  const nx = Math.round((DET.x1 - DET.x0) / DET.step) + 1, nz = Math.round((DET.z1 - DET.z0) / DET.step) + 1;
  const pos = new Float32Array(nx * nz * 3), idx = new Uint32Array((nx - 1) * (nz - 1) * 6);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const x = DET.x0 + i * DET.step, z = DET.z0 + j * DET.step, k = j * nx + i;
    const edge = Math.min(x - DET.x0, DET.x1 - x, z - DET.z0, DET.z1 - z), w = smooth(clamp(edge / 220));
    let y = lerp(hCoarse(x, z), hW(x, z) + (jfbm(x / 160, z / 160) - 0.5) * 14 + (jfbm(x / 22, z / 22) - 0.5) * 2.2, w);
    const [b, d] = bedAt(x, z); if (b) { const f = 1 - smooth(clamp((d - b[3]) / (b[3] < 4 ? 9 : 26))); y = lerp(y, b[1], f * w); }
    pos.set([x, y, z], k * 3); }
  let n = 0; for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) { const a = j * nx + i, b = a + 1, c = a + nx, d = c + 1; idx.set([a, c, b, b, c, d], n); n += 6; }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setIndex(new THREE.BufferAttribute(idx, 1)); g.computeVertexNormals();
  const m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0, normalMap: tex("kit/ph/grass_ground/grass_ground_nor_gl_1k.jpg", false, 1, 1) });
  m.onBeforeCompile = (s) => { Object.assign(s.uniforms, LANDU);
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vW;").replace("#include <worldpos_vertex>", "#include <worldpos_vertex>\nvW = (modelMatrix * vec4(transformed, 1.0)).xyz;");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vW;\n" + LAND_GLSL)
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
        { vec3 nW = normalize(inverseTransformDirection(normal, viewMatrix)); diffuseColor.rgb = landColor(vW, nW, length(vW - cameraPosition)); }`)
      .replace("#include <lights_fragment_end>", `#include <lights_fragment_end>
        { float ds = mix(0.12, 1.0, demShadow(vW)); reflectedLight.directDiffuse *= ds; reflectedLight.directSpecular *= ds; }`)
      .replace("#include <dithering_fragment>", `#include <dithering_fragment>
        gl_FragColor.rgb = hazeIt(gl_FragColor.rgb, vW);`); };
  m.customProgramCacheKey = () => "fineland";
  const mesh = new THREE.Mesh(g, m); mesh.receiveShadow = true; mesh.renderOrder = 1; mesh.frustumCulled = false; VALLEY.add(mesh); return mesh;
})();
/** the fine terrain's own height (what you actually see) at world x, z */
const fineH = (x, z) => { const nx = Math.round((DET.x1 - DET.x0) / DET.step) + 1, P = FINE.geometry.attributes.position; const fx = (x - DET.x0) / DET.step, fz = (z - DET.z0) / DET.step;
  if (fx < 0 || fz < 0 || fx >= nx - 1 || fz >= Math.round((DET.z1 - DET.z0) / DET.step)) return hW(x, z); const i = Math.floor(fx), j = Math.floor(fz), a = fx - i, b = fz - j, g = (ii, jj) => P.getY((j + jj) * nx + i + ii);
  return lerp(lerp(g(0, 0), g(1, 0), a), lerp(g(0, 1), g(1, 1), a), b); };
// the normal map's uv: world-planar
{ const g = FINE.geometry, p = g.attributes.position, uv = new Float32Array(p.count * 2); for (let i = 0; i < p.count; i++) { uv[i * 2] = p.getX(i) / 6; uv[i * 2 + 1] = p.getZ(i) / 6; } g.setAttribute("uv", new THREE.BufferAttribute(uv, 2)); }
// the cut face along the tunnel line (the "cross-section"): layered gneiss, drawn when the near half of the massif is removed
const CUT = (() => {
  const N = 700, pos = [], idx = [];
  for (let i = 0; i <= N; i++) { const s = i / N, p = PORT_N.clone().addScaledVector(TDIR, s * TLEN); pos.push(p.x, hW(p.x, p.z), p.z, p.x, -2200, p.z); if (i < N) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
  const m = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { uSun: LANDU.uSun, uFog: LANDU.uFog, uHaze: LANDU.uHaze },
    vertexShader: `varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `uniform vec3 uSun, uHaze; uniform float uFog; varying vec3 vW; ${NOISE} void main(){
      float y = vW.y + fbm(vW * 0.0011) * 420.0; float band = 0.5 + 0.5 * sin(y * 0.021 + fbm(vW * 0.004) * 5.0);
      vec3 c = mix(vec3(0.20, 0.19, 0.18), vec3(0.38, 0.36, 0.33), band) * (0.7 + 0.5 * fbm(vW * 0.03));
      c = mix(c, vec3(0.30, 0.22, 0.17), smoothstep(-200.0, -1400.0, y) * 0.5);                // deeper: darker, warmer rock
      c *= 1.6; float dist = length(vW - cameraPosition); c = mix(c, uHaze, (1.0 - exp(-dist / uFog)) * 0.8);
      gl_FragColor = vec4(c, 1.0); }` });
  const mesh = new THREE.Mesh(g, m); mesh.renderOrder = 2; mesh.frustumCulled = false; VALLEY.add(mesh); mesh.visible = false; return mesh;
})();

// =====================================================================================================================
// TRACK — UIC-60 rail profile (1,435 mm gauge), concrete sleepers every 0.6 m, ballast; catenary on the valley line
// =====================================================================================================================
const railM = new THREE.MeshPhysicalMaterial({ color: 0x8c8782, metalness: 0.95, roughness: 0.32 });
const sleeperM = new THREE.MeshStandardMaterial({ color: 0xa7a39a, roughness: 0.9, map: tex("kit/ph/concrete_floor_worn_001/concrete_floor_worn_001_diff_1k.jpg", true, 0.25, 0.25) });
const ballastM = new THREE.MeshStandardMaterial({ map: tex("kit/ph/gravel_floor/gravel_floor_diff_1k.jpg", true), normalMap: tex("kit/ph/gravel_floor/gravel_floor_nor_gl_1k.jpg"), roughness: 1, color: 0xb0a89c });
function track(curve, len, { sleepers = true } = {}) {
  const G = new THREE.Group(); const N = Math.max(2, Math.ceil(len / 2));
  const fr0 = (u) => { const p = curve.getPointAt(u), t = curve.getTangentAt(u).normalize(), s = V(-t.z, 0, t.x).normalize(); return { p, t, s }; };
  const prof = new THREE.Shape(); [[-0.075, 0], [0.075, 0], [0.075, 0.012], [0.008, 0.03], [0.008, 0.13], [0.036, 0.142], [0.036, 0.172], [-0.036, 0.172], [-0.036, 0.142], [-0.008, 0.13], [-0.008, 0.03], [-0.075, 0.012]].forEach(([x, y], i) => (i ? prof.lineTo(x, y) : prof.moveTo(x, y)));
  const rails = [];
  for (const side of [-0.7175, 0.7175]) { const pts = []; for (let i = 0; i <= N; i++) { const f = fr0(i / N); pts.push(f.p.clone().addScaledVector(f.s, side).add(V(0, 0.33, 0))); }
    // ExtrudeGeometry frames: x = path normal, y = binormal; keep the profile upright by extruding along a path whose frames we fix
    const path = new THREE.CatmullRomCurve3(pts); const g = new THREE.BufferGeometry(); const P = [], I = [], NN = [];
    const ring = prof.getPoints(1); const M = ring.length;
    for (let i = 0; i <= N; i++) { const u = i / N, p = path.getPointAt(u), t = path.getTangentAt(u).normalize(), s = V(-t.z, 0, t.x).normalize(), up = s.clone().cross(t).normalize().multiplyScalar(-1);
      for (const q of ring) { const v = p.clone().addScaledVector(s, q.x).addScaledVector(up, q.y); P.push(v.x, v.y, v.z); } }
    for (let i = 0; i < N; i++) for (let k = 0; k < M; k++) { const a = i * M + k, b = i * M + ((k + 1) % M), c = a + M, d = b + M; I.push(a, c, b, b, c, d); }
    g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals();
    const r = new THREE.Mesh(g, railM); r.castShadow = true; r.receiveShadow = true; G.add(r); rails.push(r); }
  { const pos = [], uv = [], idx = []; const W = [-2.1, -1.45, 1.45, 2.1], Y = [-0.15, 0.3, 0.3, -0.15];
    for (let i = 0; i <= N; i++) { const f = fr0(i / N); W.forEach((w, k) => { const q = f.p.clone().addScaledVector(f.s, w).add(V(0, Y[k], 0)); pos.push(q.x, q.y, q.z); uv.push(w / 1.2, i / N * len / 1.2); }); if (i < N) for (let k = 0; k < 3; k++) { const a = i * 4 + k; idx.push(a, a + 4, a + 1, a + 1, a + 4, a + 5); } }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
    const b = new THREE.Mesh(g, ballastM); b.receiveShadow = true; G.add(b); }
  if (sleepers) { const n = Math.floor(len / 0.6), sg = new RoundedBoxGeometry(2.6, 0.18, 0.28, 1, 0.03), im = new THREE.InstancedMesh(sg, sleeperM, n); const m4 = new THREE.Matrix4(), q = new THREE.Quaternion();
    for (let i = 0; i < n; i++) { const u = i / n, p = curve.getPointAt(u), t = curve.getTangentAt(u); q.setFromUnitVectors(V(0, 0, 1), V(t.x, 0, t.z).normalize()); m4.compose(p.clone().add(V(0, 0.24, 0)), q, V(1, 1, 1)); im.setMatrixAt(i, m4); }
    im.receiveShadow = true; im.castShadow = true; G.add(im); }
  return G;
}
const sub = (c, a, b, n = 40) => new THREE.CatmullRomCurve3(Array.from({ length: n }, (_, i) => c.getPointAt(lerp(a, b, i / (n - 1)))));
const LD0 = 0.47, LD1 = 0.72, NLD = 12;                                     // this stretch is "laid" in sections in shot 1
const LINEG = new THREE.Group(); VALLEY.add(LINEG);
{ const a = sub(LINE, 0, LD0, 120), b = sub(LINE, LD1, 1, 120); LINEG.add(track(a, a.getLength()), track(b, b.getLength())); }
const LPARTS = Array.from({ length: NLD }, (_, k) => { const c = sub(LINE, lerp(LD0, LD1, k / NLD), lerp(LD0, LD1, (k + 1) / NLD), 12); const g = track(c, c.getLength()); LINEG.add(g); return g; });
const RAMPG = track(RAMP, RAMP.getLength()); VALLEY.add(RAMPG);
const ZIGG = new THREE.Group(); VALLEY.add(ZIGG);
const ZPARTS = (() => { const L = ZIG.getLength(), parts = [], n = 10; for (let k = 0; k < n; k++) { const a = k / n, b = (k + 1) / n;
  const c = new THREE.CatmullRomCurve3(Array.from({ length: 30 }, (_, i) => ZIG.getPointAt(lerp(a, b, i / 29)))); const g = track(c, c.getLength()); ZIGG.add(g); parts.push(g); } return parts; })();
// catenary: steel masts every 55 m beside the valley line, cantilever, messenger + contact wire
const CAT = new THREE.Group(); VALLEY.add(CAT);
{ const mastM = metal(0x7d8186, 0.45), L = LINE.getLength(), n = Math.floor(L / 55); const wires = [[], []];
  const mastG = new THREE.BoxGeometry(0.26, 8.2, 0.26), armG = new THREE.CylinderGeometry(0.04, 0.04, 3.4, 8), insG = new THREE.CylinderGeometry(0.09, 0.09, 0.5, 10);
  const mi = new THREE.InstancedMesh(mastG, mastM, n), ai = new THREE.InstancedMesh(armG, mastM, n * 2), ii = new THREE.InstancedMesh(insG, new THREE.MeshPhysicalMaterial({ color: 0x8a4a2a, roughness: 0.25, clearcoat: 1 }), n);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  for (let i = 0; i < n; i++) { const u = (i + 0.5) / n, p = LINE.getPointAt(u), t = LINE.getTangentAt(u), s = V(-t.z, 0, t.x).normalize(), yaw = Math.atan2(t.x, t.z);
    const base = p.clone().addScaledVector(s, 3.3); m4.compose(base.clone().add(V(0, 4.1, 0)), q.setFromEuler(e.set(0, yaw, 0)), V(1, 1, 1)); mi.setMatrixAt(i, m4);
    const arm1 = p.clone().addScaledVector(s, 1.6).add(V(0, 7.6, 0)); m4.compose(arm1, q.setFromEuler(e.set(0, yaw, Math.PI / 2), "YXZ"), V(1, 1, 1));
    const qa = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), s.clone()); m4.compose(arm1, qa, V(1, 1, 1)); ai.setMatrixAt(i * 2, m4);
    const arm2 = p.clone().addScaledVector(s, 1.6).add(V(0, 6.2, 0)); m4.compose(arm2, qa, V(1, 1, 1)); ai.setMatrixAt(i * 2 + 1, m4);
    m4.compose(base.clone().add(V(-s.x * 0.3, 7.6, -s.z * 0.3)), qa, V(1, 1, 1)); ii.setMatrixAt(i, m4);
    const zig = (i % 2 ? 0.2 : -0.2); wires[0].push(p.clone().addScaledVector(s, zig).add(V(0, 7.55, 0))); wires[1].push(p.clone().addScaledVector(s, zig).add(V(0, 5.95, 0))); }
  mi.castShadow = ai.castShadow = true; CAT.add(mi, ai, ii);
  const wm = new THREE.MeshStandardMaterial({ color: 0x5d4a3a, metalness: 0.8, roughness: 0.4 });
  for (const w of wires) { const pts = []; for (let i = 0; i < w.length - 1; i++) for (let k = 0; k < 6; k++) { const s = k / 6; const p = w[i].clone().lerp(w[i + 1], s); if (w === wires[0]) p.y -= Math.sin(s * Math.PI) * 0.9; pts.push(p); }
    CAT.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), pts.length * 2, 0.012, 5), wm)); }
}

// a mountain-thick wall of rock that erupts from the valley floor (shot 4) and the TBM that drops in and drills it (5–6)
const WU = 0.6, WFWD = V(-SUN.x, 0, -SUN.z).normalize(), WSIDE = V(-WFWD.z, 0, WFWD.x);           // its face looks into the sun
const WP = LINE.getPointAt(WU).addScaledVector(LINE.getTangentAt(WU).setY(0).normalize().cross(V(0, 1, 0)), 160); WP.y = fineH(WP.x, WP.z) - 2;
const WALL = (() => { const g = new THREE.BoxGeometry(300, 210, 120, 90, 60, 36); const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); const n = (jfbm(x / 18 + z / 23, y / 18) - 0.5) * 9 + (jfbm(x / 4 + 7, y / 4 + z / 5) - 0.5) * 2.2; const k = 1 + n / 110;
    p.setXYZ(i, x * (Math.abs(x) > 140 ? k : 1) + (Math.abs(x) <= 140 ? n * 0.2 : 0), y + (y > 100 ? n * 2.2 : 0), z + (Math.abs(z) > 55 ? Math.sign(z) * n : 0)); }
  g.computeVertexNormals(); const m = pbr("rock_face", 9, 7, { color: 0xa39b92, normalScale: new THREE.Vector2(2.2, 2.2) }); const mesh = new THREE.Mesh(g, m); mesh.castShadow = mesh.receiveShadow = true;
  const G = new THREE.Group(); G.add(mesh); mesh.position.set(0, 105, 60); G.position.copy(WP); G.rotation.y = Math.atan2(WFWD.x, WFWD.z); VALLEY.add(G); G.visible = false; return G; })();
const toWall = (fw, sd, up) => WP.clone().addScaledVector(WFWD, fw).addScaledVector(WSIDE, sd).add(V(0, up, 0));

// =====================================================================================================================
// THE TRAIN — SBB ICN (Printables #1351631, CC BY, Alex_Repairs): two cars, SBB livery, bogies, pantograph, lights
// =====================================================================================================================
const buf = async (u, T) => new T(await (await fetch(u)).arrayBuffer());
const ICN = await (async () => { const [P, N, I] = await Promise.all([buf("kit/models/train-icn/pos.bin", Float32Array), buf("kit/models/train-icn/nor.bin", Float32Array), buf("kit/models/train-icn/idx.bin", Uint32Array)]);
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(P, 3)); g.setAttribute("normal", new THREE.BufferAttribute(N, 3)); g.setIndex(new THREE.BufferAttribute(I, 1));
  g.translate(0, 6, 38.5); g.scale(0.285, 0.347, 0.347); return g; })();       // 26 m long, 2.85 m wide, base at y 0, centred, nose → −z
function makeLivery(cab) {
const m = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.32, metalness: 0.15, clearcoat: 0.9, clearcoatRoughness: 0.1 });
m.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vOP;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvOP = position;");
  s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vOP;").replace("#include <color_fragment>", `#include <color_fragment>
    { float y = vOP.y, z = vOP.z; vec3 c = vec3(0.80, 0.81, 0.81) * (0.78 + 0.22 * smoothstep(0.7, 2.3, y)) * (1.0 - 0.18 * smoothstep(3.4, 3.9, y));
      float win = smoothstep(2.08, 2.12, y) * (1.0 - smoothstep(3.0, 3.04, y)) * step(abs(z), 11.6);
      float post = step(0.82, fract(z / 2.6 + 0.3)) * win;                                        // window pillars
      float cab = ${cab ? 1 : 0}.0 * smoothstep(11.6, 11.9, abs(z)) * smoothstep(1.9, 2.0, y) * (1.0 - smoothstep(3.25, 3.3, y)); // the cab's wraparound windscreen
      float red = smoothstep(0.66, 0.7, y) * (1.0 - smoothstep(1.02, 1.06, y));
      float door = step(abs(abs(z) - 9.2), 0.62) * step(0.55, y) * (1.0 - step(3.05, y));
      c = mix(c, vec3(0.70, 0.05, 0.06), red);
      c = mix(c, vec3(0.03, 0.04, 0.05), max(win * (1.0 - post), cab));
      c = mix(c, vec3(0.5, 0.52, 0.55), door * 0.35 * (1.0 - win));
      c = mix(c, vec3(0.28, 0.29, 0.31), smoothstep(3.78, 3.86, y));
      if (y < 0.55) c = vec3(0.12, 0.12, 0.13);
      diffuseColor.rgb = c; }`).replace("#include <roughnessmap_fragment>", `#include <roughnessmap_fragment>
    { float g = smoothstep(2.08, 2.12, vOP.y) * (1.0 - smoothstep(3.0, 3.04, vOP.y)) + ${cab ? 1 : 0}.0 * smoothstep(11.6, 11.9, abs(vOP.z)) * smoothstep(1.9, 2.0, vOP.y) * (1.0 - smoothstep(3.25, 3.3, vOP.y)); roughnessFactor = mix(roughnessFactor, 0.04, clamp(g, 0.0, 1.0)); }`); };
m.customProgramCacheKey = () => "sbb3" + cab; return m; }
const liveryM = makeLivery(true), liveryMid = makeLivery(false);
// a middle coach: the end car's plain rear half (no cab) + its mirror image, so both ends are coupling ends
const ICNMID = (() => { const P = ICN.attributes.position, N = ICN.attributes.normal, I = ICN.index.array; const pos = [], nor = [];
  // keep the half z ≥ 0 (clipping triangles that cross z = 0: the roof and floor are long faces), then add its mirror image
  const vtx = (k) => ({ p: V(P.getX(k), P.getY(k), P.getZ(k)), n: V(N.getX(k), N.getY(k), N.getZ(k)) });
  const cut = (a, b) => { const t = a.p.z / (a.p.z - b.p.z); return { p: a.p.clone().lerp(b.p, t), n: a.n.clone().lerp(b.n, t).normalize() }; };
  const emit = (tri) => { for (const sg of [1, -1]) { const order = sg > 0 ? [0, 1, 2] : [0, 2, 1]; for (const o of order) { const v = tri[o]; pos.push(v.p.x, v.p.y, v.p.z * sg); nor.push(v.n.x, v.n.y, v.n.z * sg); } } };
  for (let t = 0; t < I.length; t += 3) { const vs = [vtx(I[t]), vtx(I[t + 1]), vtx(I[t + 2])];
    if (vs.every((v) => v.p.y > 3.85 && v.p.z > 11)) continue;   // only the small roof bump at the end, not the long roof faces
    const poly = []; for (let k = 0; k < 3; k++) { const a = vs[k], b = vs[(k + 1) % 3]; const ai = a.p.z >= 0, bi = b.p.z >= 0; if (ai) poly.push(a); if (ai !== bi) poly.push(cut(a, b)); }
    for (let k = 1; k + 1 < poly.length; k++) emit([poly[0], poly[k], poly[k + 1]]); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3)); return g; })();
const winGlowM = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 1.4, 1.05), toneMapped: false, transparent: true, opacity: 0 });
const seatM = new THREE.MeshStandardMaterial({ color: 0x2f3c55, roughness: 0.9, map: tex("kit/ph/denim_fabric/denim_fabric_diff_1k.jpg", true, 2, 2) });
const wallM = new THREE.MeshStandardMaterial({ color: 0xe9e6df, roughness: 0.6 }), floorM = new THREE.MeshStandardMaterial({ color: 0x55585e, roughness: 0.8, map: tex("kit/ph/rubber_tiles/rubber_tiles_diff_1k.jpg", true, 3, 20) });
const intLightM = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 2.1, 1.9), toneMapped: false });
function makeInterior() { const G = new THREE.Group(); G.name = "interior"; const FY = 1.62;
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(2.66, 22), floorM); fl.rotation.x = -Math.PI / 2; fl.position.y = FY; G.add(fl);
  const ce = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 22), wallM); ce.rotation.x = Math.PI / 2; ce.position.y = 4.05; G.add(ce);
  for (const s of [-1, 1]) { const strip = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 21), intLightM); strip.rotation.x = Math.PI / 2; strip.position.set(s * 0.55, 4.04, 0); G.add(strip);
    // side wall with window openings (the ICN's band of windows, 2.6 m pitch)
    const sh = new THREE.Shape(); sh.moveTo(-11, FY); sh.lineTo(11, FY); sh.lineTo(11, 4.05); sh.lineTo(-11, 4.05); sh.closePath();
    for (let z = -9.1; z < 10; z += 2.6) { const h = new THREE.Path(); const x0 = z - 1.1, x1 = z + 1.1, y0 = 2.72, y1 = 3.56, r = 0.12; h.moveTo(x0 + r, y0); h.lineTo(x1 - r, y0); h.quadraticCurveTo(x1, y0, x1, y0 + r); h.lineTo(x1, y1 - r); h.quadraticCurveTo(x1, y1, x1 - r, y1); h.lineTo(x0 + r, y1); h.quadraticCurveTo(x0, y1, x0, y1 - r); h.lineTo(x0, y0 + r); h.quadraticCurveTo(x0, y0, x0 + r, y0); sh.holes.push(h); }
    const w = new THREE.Mesh(new THREE.ShapeGeometry(sh), wallM); w.rotation.y = s * Math.PI / 2 * -1; w.position.x = s * 1.33; G.add(w);
    const sill = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.04, 21), new THREE.MeshStandardMaterial({ color: 0x9a9da3, roughness: 0.4, metalness: 0.5 })); sill.position.set(s * 1.27, 2.7, 0); G.add(sill);
    for (let z = -8.4; z < 10; z += 1.9) { const seat = new THREE.Group(); seat.position.set(s * 0.72, FY, z); G.add(seat);
      const base = new THREE.Mesh(new RoundedBoxGeometry(0.98, 0.16, 0.5, 2, 0.05), seatM); base.position.y = 0.46; seat.add(base);
      const back = new THREE.Mesh(new RoundedBoxGeometry(0.98, 0.78, 0.14, 2, 0.06), seatM); back.position.set(0, 0.88, 0.27); back.rotation.x = 0.12; seat.add(back);
      const head = new THREE.Mesh(new RoundedBoxGeometry(0.98, 0.12, 0.15, 2, 0.05), new THREE.MeshStandardMaterial({ color: 0xd8d4cc, roughness: 0.8 })); head.position.set(0, 1.3, 0.3); seat.add(head);
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.4, 0.3), metal(0x8a8d92, 0.4)); leg.position.set(-s * 0.3, 0.2, 0); seat.add(leg); } }
  const il = new THREE.PointLight(0xfff2e0, 0, 9, 1.5); il.position.set(0, 3.7, -3); G.add(il); G.userData.light = il;
  return G; }
function makeTrain(cars = 2) {
  const T = new THREE.Group(); const wheelG = new THREE.CylinderGeometry(0.46, 0.46, 0.13, 28); wheelG.rotateZ(Math.PI / 2); const dark = metal(0x26272a, 0.55), wheelM = metal(0x77746f, 0.3);
  T.userData.wheels = [];
  for (let c = 0; c < cars; c++) { const car = new THREE.Group(); const mid = c > 0 && c < cars - 1; const body = new THREE.Mesh(mid ? ICNMID : ICN, mid ? liveryMid : liveryM); body.castShadow = true; body.receiveShadow = true; body.position.y = 0.55; car.add(body);
    if (c === cars - 1 && c > 0) car.rotation.y = Math.PI;
    for (const bz of [-8.6, 8.6]) { const bog = new THREE.Group(); bog.position.set(0, 0.46, bz); car.add(bog);
      const frm = new THREE.Mesh(new RoundedBoxGeometry(2.3, 0.42, 3.6, 2, 0.06), dark); frm.position.y = 0.2; frm.castShadow = true; bog.add(frm);
      for (const sx of [-1.2, 1.2]) { const spr = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.35, 14), metal(0x3a3c3f, 0.4)); spr.position.set(sx, 0.38, 0); bog.add(spr); }
      for (const wz of [-1.3, 1.3]) { const ax = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 1.6, 10), dark); ax.rotation.z = Math.PI / 2; ax.position.z = wz; bog.add(ax);
        for (const wx of [-0.72, 0.72]) { const w = new THREE.Mesh(wheelG, wheelM); w.position.set(wx, 0, wz); bog.add(w); T.userData.wheels.push(w); } } }
    // window glow (for the tunnel / dark scenes)
    for (const s of [-1, 1]) { const gl2 = new THREE.Mesh(new THREE.PlaneGeometry(22.6, 0.86), winGlowM); gl2.position.set(s * 1.44, 0.55 + 2.56, 0); gl2.rotation.y = s * Math.PI / 2; car.add(gl2); }
    // underfloor equipment between the bogies, gangway bellows at coupled ends, roof air-con units on the coaches
    { const eq = metal(0x2f3134, 0.6), blk = new THREE.MeshStandardMaterial({ color: 0x101112, roughness: 0.9 });
      for (const [z, l, x] of [[-4.2, 2.6, 0.55], [-0.6, 3.4, -0.5], [3.4, 2.2, 0.6], [5.6, 1.4, -0.7]]) { const b = new THREE.Mesh(new RoundedBoxGeometry(1.1, 0.5, l, 2, 0.05), eq); b.position.set(x, 0.72, z); b.castShadow = true; car.add(b); }
      const skirt = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.12, 13.5), blk); skirt.position.set(0, 0.98, 0); car.add(skirt);
      const ends = mid ? [-13.3, 13.3] : (c === 0 || c === cars - 1) && cars > 1 ? [13.3] : [];
      for (const z of ends) { const bel = new THREE.Mesh(new RoundedBoxGeometry(2.5, 3.0, 0.9, 3, 0.18), blk); bel.position.set(0, 2.45, z); car.add(bel);
        for (let r = 0; r < 4; r++) { const rib = new THREE.Mesh(new THREE.BoxGeometry(2.56, 3.06, 0.05), metal(0x1c1d1f, 0.7)); rib.position.set(0, 2.45, z - 0.33 + r * 0.22); car.add(rib); } }
      if (mid) for (const z of [-6, 6]) { const ac = new THREE.Mesh(new RoundedBoxGeometry(1.7, 0.32, 3.2, 3, 0.1), metal(0x8e9196, 0.45)); ac.position.set(0, 4.42, z); ac.castShadow = true; car.add(ac);
        const gr = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 2.6), new THREE.MeshStandardMaterial({ color: 0x2a2c2e, roughness: 0.8 })); gr.rotation.x = -Math.PI / 2; gr.position.set(0, 4.585, z); car.add(gr); } }
    if (c === 0) car.add(makeInterior());
    if (c === 0) { const pg = new THREE.Group(); pg.position.set(0, 4.72, 5); car.add(pg);
      const l1 = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.9, 8), dark); l1.position.set(0, 0.55, 0.45); l1.rotation.x = -1.1; pg.add(l1);
      const l2 = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.7, 8), dark); l2.position.set(0, 1.15, -0.25); l2.rotation.x = 0.85; pg.add(l2);
      const bow = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.05, 0.1), metal(0x9a9a9a, 0.3)); bow.position.set(0, 1.5, 0.35); pg.add(bow);
      for (const sx of [-0.5, 0.5]) { const ins = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.3, 10), new THREE.MeshPhysicalMaterial({ color: 0x8a4a2a, roughness: 0.25 })); ins.position.set(sx, 0.15, 0.6); pg.add(ins); } }
    car.position.z = c * 26.5; car.userData.isCar = true; T.add(car); }
  T.userData.ncars = cars;
  // headlights (two lamps + a red tail on the far end)
  const hm = new THREE.MeshBasicMaterial({ color: new THREE.Color(4, 3.8, 3.2), toneMapped: false }); for (const x of [-0.85, 0.85]) { const h = new THREE.Mesh(new THREE.CircleGeometry(0.13, 16), hm); h.position.set(x, 1.55, -13.05); h.rotation.y = Math.PI; T.add(h); }
  const tl = new THREE.SpotLight(0xfff4dd, 0, 260, 0.38, 0.6, 1.2); tl.position.set(0, 1.6, -13.4); tl.target.position.set(0, 0, -90); T.add(tl, tl.target); T.userData.hl = tl;
  return T;
}
const TRAIN = makeTrain(7); scene.add(TRAIN);
function trainOn(curve, u, T = TRAIN, back = false) { const Lc = curve.getLength(), u0 = clamp(u, 0, 1);
  const at = (sd) => { const k = clamp(sd / Lc, 0, 1); const p = curve.getPointAt(k), d = curve.getTangentAt(k).normalize(); if (back) d.negate(); return { p, d }; };
  const { p, d } = at(u0 * Lc); T.position.copy(p).add(V(0, 0.33, 0)); T.rotation.order = "YXZ"; T.rotation.set(Math.asin(clamp(d.y, -1, 1)), Math.atan2(-d.x, -d.z), 0); T.updateMatrixWorld(true);
  const tq = T.quaternion.clone().invert(); let c = 0;
  for (const car of T.children) { if (!car.isGroup || car.userData.isCar !== true) continue; if (c > 0) { const q = at(u0 * Lc + (back ? 1 : -1) * c * 26.5), rev = c === T.userData.ncars - 1;
      const e = new THREE.Euler(rev ? -Math.asin(clamp(q.d.y, -1, 1)) : Math.asin(clamp(q.d.y, -1, 1)), Math.atan2(-q.d.x, -q.d.z) + (rev ? Math.PI : 0), 0, "YXZ");
      car.position.copy(T.worldToLocal(q.p.clone().add(V(0, 0.33, 0)))); car.quaternion.copy(tq.clone().multiply(new THREE.Quaternion().setFromEuler(e))); }
    c++; } }
const spin = (T, dist) => T.userData.wheels.forEach((w) => (w.rotation.x = -dist / 0.46));
// sparks at the slipping wheels
const NSP = 160, SPK = new THREE.InstancedMesh(new THREE.BoxGeometry(0.02, 0.02, 0.25), new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 2.6, 0.8), toneMapped: false }), NSP); SPK.frustumCulled = false; scene.add(SPK); SPK.visible = false;
H.reseed(91); const SPP = Array.from({ length: NSP }, () => ({ w: Math.floor(H.rnd() * 8), u: H.rnd(), v: V(H.rnd() - 0.5, 0.4 + H.rnd(), 0.6 + H.rnd()) }));

// =====================================================================================================================
// TUNNEL SET — Ø 9.5 m bore along −z, at y = −6000 (own lights). Cutaway plane (x > CUTX removed) for the side views.
// =====================================================================================================================
const TUN = new THREE.Group(); TUN.position.set(0, -6000, 0); scene.add(TUN); TUN.visible = false;
const CLIP = new THREE.Plane(V(-1, 0, 0), 1e6);                              // keeps x < constant (world x == tunnel x)
const RB = 4.75, TL = 420, FLOOR_Y = -3.2;
const clipMat = (m) => { m.clippingPlanes = [CLIP]; m.clipShadows = true; return m; };
const rockFaceM = clipMat(pbr("rock_face", 5, 26, { color: 0x8f8c88, side: THREE.BackSide })); rockFaceM.emissive = new THREE.Color(1.0, 0.32, 0.08); rockFaceM.emissiveMap = rockFaceM.map; rockFaceM.emissiveIntensity = 0;
const shotM = clipMat(pbr("concrete_wall_008", 7, 36, { color: 0xbab5ab, side: THREE.BackSide }));
const liningM = clipMat(new THREE.MeshStandardMaterial({ color: 0xcbc7bf, roughness: 0.85, side: THREE.BackSide, map: tex("kit/ph/concrete_floor_worn_001/concrete_floor_worn_001_diff_1k.jpg", true, 6, 40) }));
liningM.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vOP;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvOP = position;");
  s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vOP;").replace("#include <color_fragment>", "#include <color_fragment>\n diffuseColor.rgb *= 1.0 - 0.4 * (1.0 - smoothstep(0.0, 0.04, abs(fract(vOP.y / 10.0) - 0.5)));"); };
const tubeGeo = (r, segZ = 1, rough = 0) => { const g = new THREE.CylinderGeometry(r, r, TL, 120, segZ, true); g.rotateX(Math.PI / 2); g.translate(0, 0, -TL / 2);
  if (rough) { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(y, x); const n = (jfbm(a * 3 + 10, z * 0.35) - 0.5) * rough + (jfbm(a * 14, z * 1.7) - 0.5) * rough * 0.35; const k = (r + n) / r; p.setXYZ(i, x * k, y * k, z); } g.computeVertexNormals(); }
  return g; };
const TUBE = { rock: new THREE.Mesh(tubeGeo(RB + 0.1, 160, 0.5), rockFaceM), shot: new THREE.Mesh(tubeGeo(RB - 0.2), shotM), lining: new THREE.Mesh(tubeGeo(RB - 0.45), liningM) };
TUN.add(TUBE.rock, TUBE.shot, TUBE.lining); for (const k in TUBE) TUBE[k].receiveShadow = true;
// the rock mass in section (seen in the cutaway views): two slabs above/below the bore + solid rock ahead of the face
const SECT = new THREE.Group(); TUN.add(SECT);
const sectM = new THREE.MeshStandardMaterial({ map: tex("kit/ph/rock_face/rock_face_diff_1k.jpg", true, 1 / 7, 1 / 7), normalMap: tex("kit/ph/rock_face/rock_face_nor_gl_1k.jpg", false, 1 / 7, 1 / 7), color: 0xa8a29a, roughness: 1, side: THREE.DoubleSide });
function setSection(faceZ, x = 0.25) { SECT.clear(); const hw = Math.sqrt(RB * RB - x * x);
  const sh = new THREE.Shape(); sh.moveTo(-600, -40); sh.lineTo(40, -40); sh.lineTo(40, 40); sh.lineTo(-600, 40); sh.closePath();
  const hole = new THREE.Path(); hole.moveTo(-590, -hw); hole.lineTo(faceZ, -hw); hole.lineTo(faceZ, hw); hole.lineTo(-590, hw); hole.closePath(); sh.holes.push(hole);
  const g = new THREE.ShapeGeometry(sh); g.rotateY(Math.PI / 2); const m = new THREE.Mesh(g, sectM); m.position.x = x; m.scale.z = 1; SECT.add(m); m.receiveShadow = true; }
// invert, track, walkways, cable trays, lamps
const invert = new THREE.Mesh(new THREE.BoxGeometry(7.8, 0.6, TL), clipMat(new THREE.MeshStandardMaterial({ color: 0x8c877e, roughness: 0.95, map: tex("kit/ph/concrete_floor_worn_001/concrete_floor_worn_001_diff_1k.jpg", true, 3, 120) })));
invert.position.set(0, FLOOR_Y - 0.3, -TL / 2); invert.receiveShadow = true; TUN.add(invert);
const TTRACK = new THREE.CatmullRomCurve3([V(0, FLOOR_Y - 0.28, 30), V(0, FLOOR_Y - 0.28, -TL)]); const ttr = track(TTRACK, TL + 30); ttr.position.y = -6000; scene.remove(ttr); TUN.add(ttr); ttr.position.y = 0;
const LAMPS = new THREE.Group(); TUN.add(LAMPS); const WALK = new THREE.Group(); TUN.add(WALK);
for (const s of [-1, 1]) { const w = new THREE.Mesh(new RoundedBoxGeometry(1.0, 0.7, TL, 1, 0.05), clipMat(new THREE.MeshStandardMaterial({ color: 0xb8b2a8, roughness: 0.9 }))); w.position.set(s * 3.55, FLOOR_Y + 0.35, -TL / 2); WALK.add(w);
  const tray = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.12, TL), clipMat(metal(0x7a7d80, 0.45))); tray.position.set(s * 4.1, 0.9, -TL / 2); WALK.add(tray);
  for (let z = -4; z > -TL; z -= 12.5) { const l = new THREE.Mesh(new RoundedBoxGeometry(0.16, 0.1, 1.25, 1, 0.03), glow(0xfff2d8, 3.5)); l.position.set(s * 4.0, 1.8, z); l.rotation.z = s * 0.5; LAMPS.add(l); } }
const tunLights = []; for (let z = -3; z > -TL; z -= 26) { const pl = new THREE.PointLight(0xffe9c8, 30, 40, 1.6); pl.position.set(0, 2.6, z); TUN.add(pl); tunLights.push(pl); }
const setTunLights = (k, col = [1, 0.92, 0.8]) => tunLights.forEach((l) => { l.intensity = 30 * k; l.color.setRGB(...col); });
// ventilation duct (yellow, Ø 2.2 m) under the crown, unrolling along −z (uLen) + a big fan unit at the mouth
const ductU = { uLen: { value: 0 } };
const ductM = new THREE.MeshPhysicalMaterial({ color: 0xe2b21c, roughness: 0.55, sheen: 0.5, sheenColor: new THREE.Color(0xffffff), side: THREE.DoubleSide });
ductM.onBeforeCompile = (s) => { s.uniforms.uLen = ductU.uLen; s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vOP;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvOP = position;");
  s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vOP; uniform float uLen;").replace("#include <color_fragment>", "#include <color_fragment>\n if (-vOP.z > uLen) discard; diffuseColor.rgb *= 0.82 + 0.22 * smoothstep(0.0, 0.06, abs(fract(vOP.z / 1.5) - 0.5));"); };
const ductG = new THREE.CylinderGeometry(1.1, 1.1, TL, 48, 200, true); ductG.rotateX(Math.PI / 2); ductG.translate(0, 0, -TL / 2);
{ const p = ductG.attributes.position; for (let i = 0; i < p.count; i++) { const z = p.getZ(i), k = 1 + 0.035 * Math.cos(z / 1.5 * TAU); p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, z); } ductG.computeVertexNormals(); }
const DUCT = new THREE.Mesh(ductG, ductM); DUCT.position.set(1.9, 2.55, 0); TUN.add(DUCT);
const FAN = new THREE.Group(); FAN.position.set(1.9, 2.55, -0.2); TUN.add(FAN);
{ const hous = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.2, 1.6, 48, 1, true), new THREE.MeshPhysicalMaterial({ color: 0x3c5f8a, roughness: 0.4, side: THREE.DoubleSide, metalness: 0.4 })); hous.rotation.x = Math.PI / 2; hous.position.z = 0.8; FAN.add(hous);
  const rot = new THREE.Group(); rot.position.z = 0.3; FAN.add(rot); FAN.userData.rot = rot;
  for (let i = 0; i < 9; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.28, 1.0, 0.03), metal(0xb9bcc0, 0.3)); b.position.set(Math.cos(i / 9 * TAU) * 0.55, Math.sin(i / 9 * TAU) * 0.55, 0); b.rotation.set(0, 0.5, i / 9 * TAU - Math.PI / 2); rot.add(b); }
  const hubM = new THREE.Mesh(new THREE.SphereGeometry(0.22, 20, 12), metal(0x55585c, 0.3)); rot.add(hubM); }
const NAIR = 900, AIR = new THREE.InstancedMesh(new THREE.BoxGeometry(0.025, 0.025, 1), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.75, 1.3, 2.2), transparent: true, opacity: 0.6, depthWrite: false, toneMapped: false }), NAIR);
AIR.frustumCulled = false; scene.add(AIR); H.reseed(12); const AP = Array.from({ length: NAIR }, () => ({ u: H.rnd(), a: H.rnd() * TAU, r: Math.sqrt(H.rnd()), v: 0.7 + H.rnd() * 0.6 }));
// water: jets from cracks, spray, a rising sheet on the floor
const CRACKS = [V(-4.2, 1.2, -16), V(4.25, 0.4, -21), V(-3.7, 2.7, -27), V(3.4, 3.0, -33), V(-4.45, -0.6, -39), V(4.1, 1.8, -12), V(-3.0, 3.6, -45)];
const crackM = new THREE.MeshBasicMaterial({ color: 0x050505 });
const CRACKG = new THREE.Group(); TUN.add(CRACKG);
CRACKS.forEach((c) => { const a0 = Math.atan2(c.y, c.x); const pts = []; H.reseed(Math.round(c.z * 7)); let a = a0 - 0.12, z = c.z - 1.2;
  for (let i = 0; i < 12; i++) { const r = RB - 0.5; pts.push(V(Math.cos(a) * r, Math.sin(a) * r, z)); a += 0.02 + (H.rnd() - 0.5) * 0.05; z += 0.2 + (H.rnd() - 0.3) * 0.15; }
  CRACKG.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 0.06, 5), crackM)); c.multiplyScalar(1).setX(Math.cos(a0) * (RB - 0.5)).setY(Math.sin(a0) * (RB - 0.5)); });
const NW = 2200, WJ = new THREE.InstancedMesh(new THREE.CapsuleGeometry(0.03, 0.18, 2, 6), new THREE.MeshStandardMaterial({ color: 0xe6f4fb, roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.42, emissive: new THREE.Color(0.3, 0.38, 0.45) }), NW);
WJ.frustumCulled = false; scene.add(WJ); H.reseed(19); const WATP = Array.from({ length: NW }, (_, i) => ({ c: i % CRACKS.length, u: H.rnd(), s: H.rnd(), j: V(H.rnd() - 0.5, H.rnd() - 0.5, H.rnd() - 0.5) }));
const WFLOOR = new THREE.Mesh(new THREE.PlaneGeometry(7.4, 80, 60, 400), new THREE.MeshPhysicalMaterial({ color: 0x546a70, roughness: 0.05, metalness: 0.2, transparent: true, opacity: 0.82, clearcoat: 1, normalMap: tex("kit/ph/gravel_floor/gravel_floor_nor_gl_1k.jpg", false, 4, 40), normalScale: new THREE.Vector2(0.15, 0.15) }));
WFLOOR.rotation.x = -Math.PI / 2; WFLOOR.position.set(0, FLOOR_Y, -30); TUN.add(WFLOOR);
// waterproof membrane (yellow-green PVC sheet) — revealed as it is laid over the shotcrete — + drains under the track (cutaway)
const membU = { uK: { value: 0 } };
const MEMB = new THREE.Mesh(tubeGeo(RB - 0.33), clipMat(new THREE.MeshPhysicalMaterial({ color: 0xbfd043, roughness: 0.35, sheen: 1, sheenColor: new THREE.Color(0xffffcc), side: THREE.BackSide, transparent: true })));
MEMB.material.onBeforeCompile = (s) => { s.uniforms.uK = membU.uK; s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vOP;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvOP = position;");
  s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vOP; uniform float uK;").replace("#include <color_fragment>", "#include <color_fragment>\n { float a = atan(vOP.y, vOP.x) / 6.2831853 + 0.5; if (abs(a - 0.25) > uK * 0.42) discard; diffuseColor.rgb *= 0.9 + 0.1 * smoothstep(0.0, 0.03, abs(fract(vOP.z / 2.0) - 0.5)); }"); };
TUN.add(MEMB);
const DRAIN = new THREE.Group(); TUN.add(DRAIN);
for (const x of [-2.7, 0, 2.7]) { const r = x ? 0.16 : 0.3; const pipe = new THREE.Mesh(new THREE.CylinderGeometry(r, r, TL, 28, 1, true), clipMat(new THREE.MeshPhysicalMaterial({ color: x ? 0x2f8d4a : 0x2a64b0, roughness: 0.35, side: THREE.DoubleSide, clearcoat: 0.6 }))); pipe.rotation.x = Math.PI / 2; pipe.position.set(x, FLOOR_Y - (x ? 0.4 : 0.95), -TL / 2); DRAIN.add(pipe);
  for (let z = -2; z > -120; z -= 6) if (x) { const slot = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.06, 0.4), new THREE.MeshBasicMaterial({ color: 0x0c2410 })); slot.position.set(x + Math.sign(x) * -0.15, FLOOR_Y - 0.33, z); DRAIN.add(slot); } }
const NDF = 420, DFLOW = new THREE.InstancedMesh(new THREE.SphereGeometry(0.05, 6, 4), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.5, 1.1, 2.0), toneMapped: false }), NDF); DFLOW.frustumCulled = false; DRAIN.add(DFLOW);

// ---------- the TBM (Herrenknecht gripper TBM type S-210, Ø 9.43 m): engineering geometry from real dimensions ----------
const yelM = clipMat(H.cutaway(paint(0xdca516, 0.5, { metalness: 0.25 }), 0x8c3a2c)), steelM = clipMat(H.cutaway(metal(0x7b7f84, 0.42), 0x7e3428)), dkM = clipMat(H.cutaway(metal(0x34373a, 0.5), 0x6e2e24)), chromeM = clipMat(metal(0xdcdfe2, 0.12));
function makeTBM() {
  const T = new THREE.Group(), CH = new THREE.Group(); T.add(CH); T.userData.ch = CH;
  // cutterhead: a dished steel disc, 6 spokes, gauge ring, 62 disc cutters on spiral tracks, 12 muck buckets, centre cutters
  const prof = [V(0.0, 0, -0.75), V(1.2, 0, -0.72), V(3.2, 0, -0.62), V(4.35, 0, -0.42), V(4.62, 0, -0.1), V(4.66, 0, 0.5), V(4.4, 0, 0.55), V(0.0, 0, 0.55)].map((p) => new THREE.Vector2(p.x, p.z));
  const head = new THREE.Mesh(new THREE.LatheGeometry(prof, 96), steelM); head.rotation.x = -Math.PI / 2; head.castShadow = true; CH.add(head);
  const faceM = clipMat(new THREE.MeshStandardMaterial({ color: 0x55575a, roughness: 0.55, metalness: 0.7, map: tex("kit/ph/metal_plate/metal_plate_diff_1k.jpg", true, 3, 3) }));
  const plate = new THREE.Mesh(new THREE.CircleGeometry(4.3, 96), faceM); plate.position.z = -0.73; plate.rotation.y = Math.PI; CH.add(plate);
  for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; const sp = new THREE.Mesh(new RoundedBoxGeometry(0.75, 4.2, 0.35, 2, 0.06), yelM); sp.position.set(Math.cos(a) * 2.3, Math.sin(a) * 2.3, -0.88); sp.rotation.z = a - Math.PI / 2; CH.add(sp); }
  const discG = new THREE.CylinderGeometry(0.216, 0.216, 0.05, 32); discG.rotateZ(Math.PI / 2); const rimG = new THREE.TorusGeometry(0.216, 0.012, 6, 32); rimG.rotateY(Math.PI / 2);
  const housG = new RoundedBoxGeometry(0.34, 0.6, 0.22, 2, 0.04);
  for (let i = 0; i < 62; i++) { const r = 0.45 + Math.pow(i / 61, 0.9) * 4.0, a = i * 2.39996; const g = new THREE.Group(); g.position.set(Math.cos(a) * r, Math.sin(a) * r, -0.9); g.rotation.z = a + Math.PI / 2;
    const h = new THREE.Mesh(housG, dkM); g.add(h); const d = new THREE.Mesh(discG, chromeM); d.position.z = -0.14; g.add(d); const rm = new THREE.Mesh(rimG, chromeM); rm.position.z = -0.14; g.add(rm);
    if (r > 4.1) { g.rotation.x = 0.35; } CH.add(g); }
  for (let i = 0; i < 12; i++) { const a = (i + 0.5) / 12 * TAU; const b = new THREE.Mesh(new RoundedBoxGeometry(0.55, 1.0, 0.45, 2, 0.06), dkM); b.position.set(Math.cos(a) * 4.25, Math.sin(a) * 4.25, -0.55); b.rotation.z = a; CH.add(b);
    const lip = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.08, 0.5), steelM); lip.position.set(Math.cos(a) * 4.55, Math.sin(a) * 4.55, -0.55); lip.rotation.z = a + Math.PI / 2; CH.add(lip); }
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.75, 0.4, 32), dkM); hub.rotation.x = Math.PI / 2; hub.position.z = -0.95; CH.add(hub);
  // shield, roof support, grippers, main beam, thrust cylinders, conveyor, back-up gantries
  const shield = new THREE.Mesh(new THREE.CylinderGeometry(RB - 0.12, RB - 0.18, 4.5, 72, 1, true, Math.PI * 0.2, Math.PI * 1.6), steelM); shield.rotation.set(Math.PI / 2, 0, Math.PI); shield.position.z = 2.8; shield.material.side = THREE.DoubleSide; T.add(shield);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(RB - 0.3, 0.2, 12, 72), yelM); ring.position.z = 0.75; T.add(ring);
  const drive = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.2, 2.4, 48), yelM); drive.rotation.x = Math.PI / 2; drive.position.z = 2.0; T.add(drive);
  for (let i = 0; i < 10; i++) { const a = i / 10 * TAU; const mot = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 1.5, 20), dkM); mot.rotation.x = Math.PI / 2; mot.position.set(Math.cos(a) * 1.7, Math.sin(a) * 1.7, 3.8); T.add(mot); }
  for (const s of [-1, 1]) { const shoe = new THREE.Mesh(new THREE.CylinderGeometry(RB - 0.15, RB - 0.15, 3.4, 24, 1, true, s > 0 ? -0.45 : Math.PI - 0.45, 0.9), yelM); shoe.material.side = THREE.DoubleSide; shoe.rotation.x = Math.PI / 2; shoe.position.z = 11; T.add(shoe);
    const ram = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, RB - 1.6, 16), chromeM); ram.rotation.z = Math.PI / 2; ram.position.set(s * (RB - 1.6) / 2 + s * 0.5, 0, 11); T.add(ram); }
  const beam = new THREE.Mesh(new RoundedBoxGeometry(1.8, 1.8, 15, 2, 0.12), yelM); beam.position.set(0, -0.3, 10.5); beam.castShadow = true; T.add(beam);
  for (const s of [-1, 1]) for (const y of [-0.8, 0.8]) { const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 5.5, 14), chromeM); cyl.rotation.x = Math.PI / 2; cyl.position.set(s * 1.4, y, 7.5); T.add(cyl);
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 2.8, 14), yelM); bar.rotation.x = Math.PI / 2; bar.position.set(s * 1.4, y, 10.5); T.add(bar); }
  const convM = clipMat(new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.85 }));
  const conv = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.12, 170), convM); conv.position.set(0, 1.9, 88); T.add(conv);
  for (let i = 0; i < 17; i++) { const z = 21 + i * 9.5, fr = new THREE.Group(); fr.position.z = z; T.add(fr);
    for (const s of [-1, 1]) { const col = new THREE.Mesh(new THREE.BoxGeometry(0.3, 5.8, 0.3), yelM); col.position.set(s * 3.0, -0.2, 0); fr.add(col); const col2 = col.clone(); col2.position.z = 9; fr.add(col2); }
    const top = new THREE.Mesh(new THREE.BoxGeometry(6.3, 0.3, 0.3), yelM); top.position.y = 2.7; fr.add(top);
    const deck = new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.1, 9.3), clipMat(new THREE.MeshStandardMaterial({ color: 0x575a5e, roughness: 0.7, metalness: 0.5, map: tex("kit/ph/metal_plate_02/metal_plate_02_diff_1k.jpg", true, 3, 4) }))); deck.position.set(0, 0.4, 4.6); fr.add(deck);
    for (const s of [-1, 1]) { const rail = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 9.3), yelM); rail.position.set(s * 2.9, 1.45, 4.6); fr.add(rail); }
    const box = new THREE.Mesh(new RoundedBoxGeometry(1.5, 1.5, 3.4, 2, 0.06), clipMat(paint(i % 3 ? 0x2a5aa5 : 0x9aa0a6, 0.5))); box.position.set((i % 2 ? -1 : 1) * 2.0, 1.25, 4.5); fr.add(box);
    const lt = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.1, 0.3), glow(0xfff0d0, 3)); lt.position.set(0, 2.5, 0.4); fr.add(lt);
    const hose = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.06, 8, 24), dkM); hose.position.set((i % 2 ? 1 : -1) * 2.4, 2.1, 6); hose.rotation.y = Math.PI / 2; fr.add(hose); }
  T.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return T;
}
const TBM = makeTBM(); TUN.add(TBM); const CH = TBM.userData.ch;
const tbmL = new THREE.PointLight(0xfff0d8, 25, 26, 1.5); tbmL.position.set(0, 3, 16); TBM.add(tbmL);
// the rock face ahead of the cutterhead: concentric kerf grooves cut by the discs
const faceU = { uK: { value: 1 } };
const FACE = new THREE.Mesh(new THREE.CircleGeometry(RB + 0.2, 128), clipMat(pbr("rock_face", 1.4, 1.4, { color: 0x8a8580 })));
FACE.material.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vOP;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvOP = position;");
  s.uniforms.uK = faceU.uK; s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vOP; uniform float uK;").replace("#include <color_fragment>", `#include <color_fragment>
    { float r = length(vOP.xy); float kerf = abs(fract(r / 0.085) - 0.5); diffuseColor.rgb *= mix(1.0, 0.7 + 0.35 * smoothstep(0.0, 0.2, kerf), uK); }`); };
TUN.add(FACE);
const NDB = 600, DEB = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(0.035, 0), new THREE.MeshStandardMaterial({ color: 0x5e5851, roughness: 0.95 }), NDB); DEB.frustumCulled = false; scene.add(DEB);
H.reseed(33); const DP = Array.from({ length: NDB }, () => ({ a: H.rnd() * TAU, r: 0.5 + Math.sqrt(H.rnd()) * (RB - 0.6), u: H.rnd(), s: 0.4 + H.rnd() * 1.8, v: V(H.rnd() - 0.5, H.rnd(), H.rnd()) }));
const puffTex = H.canvasTex(128, 128, (g) => { const gr = g.createRadialGradient(64, 64, 4, 64, 64, 62); gr.addColorStop(0, "rgba(255,255,255,0.8)"); gr.addColorStop(0.5, "rgba(230,225,215,0.3)"); gr.addColorStop(1, "rgba(220,215,205,0)"); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); });
const DUST = []; H.reseed(44); for (let i = 0; i < 70; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffTex, color: 0xcbc3b6, transparent: true, depthWrite: false, opacity: 0 })); s.userData = { a: H.rnd() * TAU, r: H.rnd(), u: H.rnd() }; scene.add(s); DUST.push(s); }
const TBM2 = makeTBM(); TBM2.rotation.y = Math.PI; TUN.add(TBM2); TBM2.visible = false;
const TBMO = makeTBM(); scene.add(TBMO); TBMO.visible = false; TBMO.rotation.y = Math.atan2(-WFWD.x, -WFWD.z);
const BREAK = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.22, 0), new THREE.MeshStandardMaterial({ flatShading: true, color: 0x9a9187, roughness: 0.95, map: tex("kit/ph/rock_face/rock_face_diff_1k.jpg", true, 0.3, 0.3) }), 380);
BREAK.frustumCulled = false; BREAK.castShadow = true; scene.add(BREAK); H.reseed(55); const BP = Array.from({ length: 380 }, () => ({ a: H.rnd() * TAU, r: Math.sqrt(H.rnd()) * RB * 0.92, v: V(H.rnd() - 0.5, H.rnd() * 0.6, 0.4 + H.rnd()), s: 0.35 + H.rnd() * 1.5, w: V(H.rnd(), H.rnd(), H.rnd()) }));
const breakL = new THREE.PointLight(0xfff1dc, 0, 40, 1.2); TUN.add(breakL);
const TTRAIN = makeTrain(6); TUN.add(TTRAIN); TTRAIN.visible = false;
const TTRAIN2 = makeTrain(6); TUN.add(TTRAIN2); TTRAIN2.visible = false;
const interiorOf = (T) => T.children[0].getObjectByName("interior");

// ---------- workers: BodyParts3D man (CC BY 4.0) in work trousers, hi-vis shirt, hard hat, with a pickaxe (Poly Haven CC0) ----------
const A = standardLayers(await loadAnatomy(), { inside: false });
A.mat.shirt.color.set(0xff6a10); A.mat.shorts.color.set(0x2b3446); A.mat.shoes.color.set(0x2e261e);
A.layer("pants", (p) => p.name === "Skin", A.mat.shorts, (g) => shell(g, (v) => v.y > 0.09 && v.y < 0.66 && Math.abs(v.x) < 0.2, (v) => 0.014));
// a hi-vis vest instead of a sleeved shirt: sleeves tear at the armpits when the arms move (the sleeve stays with the torso)
A.root.remove(A.layers.shirt); A.layers.shirt.visible = false;
A.layer("vest", (p) => p.name === "Skin", A.mat.shirt, (g) => shell(g, (v) => v.y > 0.985 && v.y < 1.44 && Math.abs(v.x) < 0.145 && !(v.y > 1.2 && Math.abs(v.x) > 0.095), (v) => 0.013 + 0.006 * Math.max(0, 1.2 - v.y) * 4));
A.root.visible = false; scene.add(A.root);
const HELMET = new THREE.Group(); A.root.add(HELMET);
{ const hm = paint(0xf2c413, 0.3); const dome = new THREE.Mesh(new THREE.SphereGeometry(0.09, 32, 16, 0, TAU, 0, Math.PI / 2), hm); dome.scale.set(1, 1.0, 1.2); HELMET.add(dome);
  const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.108, 0.11, 0.01, 32), hm); brim.scale.set(1, 1, 1.22); brim.position.set(0, 0.004, 0.02); HELMET.add(brim);
  const lampH = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 0.04, 16), metal(0x333333, 0.4)); lampH.rotation.x = Math.PI / 2; lampH.position.set(0, 0.055, 0.108); HELMET.add(lampH);
  const lampG = new THREE.Mesh(new THREE.CircleGeometry(0.022, 16), glow(0xfff6e0, 4)); lampG.position.set(0, 0.055, 0.129); HELMET.add(lampG); }

HELMET.name = "helmet";
const PICK = await new Promise((ok) => new GLTFLoader().load("kit/ph/picke_dirty_01/picke_dirty_01_1k.gltf", (g) => ok(g.scene)));
PICK.traverse((o) => { if (o.isMesh) { o.castShadow = true; } }); scene.add(PICK); PICK.visible = false;
const CREW = [0, 1, 2].map(() => { const c = A.root.clone(); scene.add(c); c.visible = false; const pk = PICK.clone(); scene.add(pk); pk.visible = false; return { c, pk }; });
function crewCopy(offs) { CREW.forEach(({ c, pk }, i) => { const o = offs[i]; if (!o) { c.visible = pk.visible = false; return; } c.visible = pk.visible = true; c.position.copy(A.root.position).add(o); c.quaternion.copy(A.root.quaternion);
  const h = c.getObjectByName("helmet"); h.position.copy(HELMET.position); h.quaternion.copy(HELMET.quaternion); pk.position.copy(PICK.position).add(o); pk.quaternion.copy(PICK.quaternion); pk.scale.copy(PICK.scale); }); }
const PWK = makePerson({ shirt: 0xff6a10 }); scene.add(PWK.root); PWK.root.visible = false;
const PP = makePerson({ shirt: 0x3d6e8f, pants: 0x2c2f38, helmet: false, stripes: false, hair: 0x3a2618 }); scene.add(PP.root); PP.root.visible = false;
const PICKW = PICK.clone(); PICKW.visible = true;
const SWEAT = new THREE.InstancedMesh(new THREE.SphereGeometry(0.006, 8, 6), new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.02, transmission: 0, transparent: true, opacity: 0.85, clearcoat: 1 }), 40); SWEAT.frustumCulled = false; scene.add(SWEAT); SWEAT.visible = false;
// rigged people (person.js): a worker, three more for the wall gag, a passenger
const CREWX = [0, 1, 2].map(() => { const P = makePerson({ shirt: 0xff6a10 }); scene.add(P.root); P.root.visible = false; P.pick = PICK.clone(); return P; });
PWK.pick = PICKW;
const lv = (a, b, k) => a.map((v, i) => lerp(v, b[i], k));
/** the pickaxe swing at phase u (0..1): slow wind-up overhead, fast strike, recover */
function swing(P, u) { const up = u < 0.6 ? smooth(u / 0.6) : 1 - smooth(clamp((u - 0.6) / 0.15));
  P.base().pose({ Spine: [lerp(36, -10, up), 0, 0], Head: [lerp(-8, -14, up), 0, 0], LeftUpLeg: [-22, 0, 0], LeftLeg: [24, 0, 0], RightLeg: [lerp(14, 4, up), 0, 0] })
    .aim({ LeftArm: lv([0.15, -0.6, 1], [0.25, 0.9, 0.35], up), LeftForeArm: lv([-0.15, -0.9, 0.6], [-0.1, 0.6, -0.8], up), RightArm: lv([-0.15, -0.6, 1], [-0.25, 0.9, 0.35], up), RightForeArm: lv([0.15, -0.9, 0.6], [0.1, 0.6, -0.8], up) });
  P.hold(P.pick, { grip: 0.1 }); P.face({ angry: lerp(0.9, 0.35, up), aa: u > 0.62 && u < 0.85 ? 0.7 : 0 }); }
function place(P, p, ry) { P.root.visible = true; P.root.position.copy(p); P.root.rotation.set(0, ry, 0); P.root.updateMatrixWorld(true); }
/** a passenger in seat (side, z) of car 0 of train T; returns the head position */
function seat(P, T, side, z, eul, aim) { const car = T.children[0]; T.updateMatrixWorld(true); P.root.visible = true;
  const q = car.getWorldQuaternion(new THREE.Quaternion()).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0, Math.PI, 0))); P.root.quaternion.copy(q);
  P.root.position.copy(car.localToWorld(V(side * 0.72, 1.62, z + 0.08))); P.root.updateMatrixWorld(true);
  P.base().pose({ LeftUpLeg: [-86, 0, -4], RightUpLeg: [-86, 0, 4], LeftLeg: [86, 0, 0], RightLeg: [86, 0, 0], ...eul }).aim(aim);
  const hips = P.bones.Hips.getWorldPosition(V()), want = car.localToWorld(V(side * 0.72, 1.62 + 0.62, z + 0.12)); P.root.position.add(want.sub(hips)); P.root.updateMatrixWorld(true);
  return P.at("Head", [0, 8, 0]); }
const blinkAt = (t, s = 0) => (((t + s) % 3.1) < 0.12 ? 1 : 0);

// =====================================================================================================================
// X-RAY (mountain scale): both tubes, cross passages, headings, shafts, trains as light capsules
// =====================================================================================================================
const XR = new THREE.Group(); scene.add(XR); XR.visible = false;
const XTR = 120, XOFF = 420;                                                  // drawn wider + further apart than real (labelled)
const tubeCurve = (off) => new THREE.CatmullRomCurve3(Array.from({ length: 41 }, (_, i) => { const s = i / 40; const p = PORT_N.clone().addScaledVector(TDIR, s * TLEN).addScaledVector(TSIDE, off); p.y = tunnelY(s); return p; }));
const TUBEA = tubeCurve(-XOFF), TUBEB = tubeCurve(XOFF);
const xm = (c, o = 1) => new THREE.MeshBasicMaterial({ color: new THREE.Color(...c), transparent: true, opacity: o, toneMapped: false, depthWrite: false });
const XSEG = 400, XRAD = 12;
const mkTube = (curve) => new THREE.Mesh(new THREE.TubeGeometry(curve, XSEG, XTR, XRAD), xm([0.9, 1.6, 2.8]));
const XA = mkTube(TUBEA), XB = mkTube(TUBEB); XR.add(XA, XB);
const xsetTube = (mesh, a, b) => { a = clamp(a); b = clamp(b); mesh.geometry.setDrawRange(Math.floor(a * XSEG) * XRAD * 6, Math.max(0, Math.floor((b - a) * XSEG)) * XRAD * 6); };
const NR = Math.floor(TLEN / 325);                                            // a cross passage every ~325 m (true spacing)
const XRUNGS = new THREE.InstancedMesh(new THREE.CylinderGeometry(XTR * 0.35, XTR * 0.35, XOFF * 2, 8), xm([0.4, 1.8, 0.8]), NR); XR.add(XRUNGS); XRUNGS.frustumCulled = false;
const XCAPA = new THREE.Mesh(new THREE.CapsuleGeometry(XTR * 0.7, 900, 6, 12), xm([2.0, 1.6, 0.6])), XCAPB = new THREE.Mesh(XCAPA.geometry, xm([2.2, 0.5, 0.4])); XR.add(XCAPA, XCAPB);
const XHEAD = []; for (let i = 0; i < 6; i++) { const h = new THREE.Mesh(new THREE.SphereGeometry(XTR * 2.2, 24, 12), xm([2.6, 1.4, 0.3])); XR.add(h); XHEAD.push(h); }
const XPARTS = [0, 1, 2, 3].map(() => { const m = new THREE.Mesh(XA.geometry.clone(), XA.material); XR.add(m); return m; });
const XSHAFT = [0.27, 0.48].map((k) => { const p = PORT_N.clone().addScaledVector(TDIR, k * TLEN).addScaledVector(TSIDE, -XOFF); const top = hW(p.x, p.z) + 30, bot = tunnelY(k);
  const s = new THREE.Mesh(new THREE.CylinderGeometry(XTR * 0.8, XTR * 0.8, 1, 16), xm([2.2, 1.6, 0.5])); s.userData = { top, bot, p }; XR.add(s); return s; });
const DEPTH = new THREE.Group(); XR.add(DEPTH);                                // depth gauge: from a train up to the surface
const depthLine = new THREE.Mesh(new THREE.CylinderGeometry(18, 18, 1, 8), xm([2.4, 0.6, 0.45])); DEPTH.add(depthLine);
const DEEP = (() => { let b = 0.4, bd = 0; for (let s = 0.05; s < 0.95; s += 0.005) { const p = TUBEA.getPointAt(s), d = hW(p.x, p.z) - p.y; if (d > bd) { bd = d; b = s; } } return b; })();

// =====================================================================================================================
// HUD
// =====================================================================================================================
H.callouts({
  rail: ["Railway", "#ffd166"], steep: ["Too steep", "#ff5a4a", "the wheels slip on the rails"], zig: ["Zigzag", "#ffd166", "a gentle climb, leg by leg"],
  line: ["Straight through the rock", "#7fd0ff"], disc: ["Disc cutters", "#ffd166", "steel rings crush the rock"], tbm: ["Tunnel boring machine", "#ffd166", "Ø 9.4 m · ~440 m long"],
  duct: ["Ventilation pipe", "#ffd166", "cool, fresh air"], memb: ["Waterproof lining", "#c8d24a"], drain: ["Drainage pipes", "#7fd0ff", "under the tracks"],
  two: ["Second tunnel", "#7fd0ff", "one direction each"], pass: ["Emergency passages", "#5dff9e", "every few hundred yards"], fronts: ["Several fronts", "#ffb347", "both ends + shafts"],
});
const BIG = (id, top) => hudEl(id, `<div style="width:${H.W}px;text-align:center"><div id="${id}n" style="font:900 ${LAND ? 140 : 180}px/0.85 D;font-stretch:112%;color:#fff;text-shadow:0 10px 40px rgba(0,0,0,.65)"></div><div id="${id}s" style="font:800 ${LAND ? 32 : 40}px D;color:#ffd166;letter-spacing:.12em;margin-top:10px;text-shadow:0 4px 20px rgba(0,0,0,.7)"></div></div>`, { left: "0px", top: `${top}px` });
BIG("big", LAND ? 70 : 220); BIG("big2", LAND ? 520 : 1470);
hudEl("tag", `<div style="width:${H.W}px;text-align:center"><span id="tagt" style="display:inline-block;padding:10px 20px;border-radius:30px;background:rgba(8,10,16,.66);border:1.5px solid rgba(255,255,255,.22);font:700 ${LAND ? 20 : 22}px M;letter-spacing:.14em;color:#e8edf2"></span></div>`, { left: "0px", top: `${LAND ? 990 : 1740}px` });
const bigShow = (id, t, a, b, n, s, col = "#fff") => { hudShow(id, win(t, a, b, 0.3, 0.3), { transform: `scale(${lerp(1.15, 1, out(prog(t, a, a + 0.4)))})` }); H.$(id + "n").textContent = n; H.$(id + "s").textContent = s; H.$(id + "n").style.color = col; };
const tag = (t, a, b, s) => { hudShow("tag", win(t, a, b, 0.3, 0.3)); H.$("tagt").textContent = s; };

// =====================================================================================================================
// helpers
// =====================================================================================================================
function valleyLight() { H.key.color.set(0xffeedd); H.key.intensity = 3.6; H.hemi.intensity = 0.55; H.hemi.color.set(0xbfd8ff); H.hemi.groundColor.set(0x4a5634); H.envK.value = 0.55; H.rimA.intensity = 0; H.rimB.intensity = 0; scene.background = null; sky.visible = true; }
function keyAt(c, r) { H.key.castShadow = true; H.key.target.position.copy(c); H.key.position.copy(c.clone().add(SUN.clone().multiplyScalar(r * 3))); const s = H.key.shadow.camera; Object.assign(s, { left: -r, right: r, top: r, bottom: -r, near: 1, far: r * 7 }); s.updateProjectionMatrix(); H.key.shadow.mapSize.set(2048, 2048); H.key.shadow.bias = -0.0003; H.key.shadow.normalBias = r * 0.0015; }
function tunnelLight() { H.key.intensity = 0; H.hemi.intensity = 0.1; H.hemi.color.set(0xffe2c0); H.hemi.groundColor.set(0x222222); H.envK.value = 0.3; H.rimA.intensity = 0; H.rimB.intensity = 0; scene.background = new THREE.Color(0x020202); sky.visible = false; }
const TW = (x, y, z) => V(x, y - 6000, z);
const STD_POSE = {};
function worker(p, ry, pose, pick = null) { A.mat.shirt.color.set(0xff6a10); HELMET.visible = true; A.root.visible = true; A.root.quaternion.identity(); A.root.position.copy(p); A.root.rotation.set(0, ry, 0); A.setPose(pose); A.root.updateMatrixWorld(true);
  // helmet follows the head bone
  const top = A.at(V(0, 1.625, -0.01)), nk = A.at(V(0, 1.46, -0.035)); HELMET.position.copy(A.root.worldToLocal(top.clone())); const up = top.clone().sub(nk).normalize();
  const qW = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), up); const qR = A.root.getWorldQuaternion(new THREE.Quaternion()).invert(); HELMET.quaternion.copy(qR.multiply(qW));
  if (pick !== null) { PICK.visible = true; const wR = A.at(V(-0.255, 0.875, 0.0)), wL = A.at(V(0.255, 0.875, 0.0)), eR = A.at(V(-0.235, 1.11, -0.022)); const grip = wR.clone().lerp(wL, 0.5);
    const dir = grip.clone().sub(eR.clone().lerp(A.at(V(0.235, 1.11, -0.022)), 0.5)).normalize(); PICK.position.copy(grip).addScaledVector(dir, -0.15); PICK.quaternion.setFromUnitVectors(V(0, 1, 0), dir); PICK.rotateY(pick); PICK.scale.setScalar(1.15); } }
const setX = (k) => { LANDU.uX.value = k; };
/** the passenger in seat (side, row) of car 0 of train T, posed; returns his head position */
function passenger(T, side, z, pose, ry = 0) { const car = T.children[0]; T.updateMatrixWorld(true); const p = car.localToWorld(V(side * 0.72, 1.62 + 0.5, z - 0.05));
  A.root.visible = true; A.root.position.copy(p).add(V(0, -0.93 + 0.0, 0)); const q = car.getWorldQuaternion(new THREE.Quaternion()); A.root.quaternion.copy(q).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0, Math.PI + ry, 0)));
  A.mat.shirt.color.set(0x3d6e8f); HELMET.visible = false; A.setPose({ hipL: [-88, 0, 4], hipR: [-88, 0, -4], knL: [88, 0, 0], knR: [88, 0, 0], ...pose }); A.root.updateMatrixWorld(true); return A.at(V(0, 1.6, 0.05)); }
function allOff() { SKYU.uDark.value = 0; LANDU.uHaze.value.setRGB(0.6, 0.7, 0.84);
  VALLEY.visible = true; TUN.visible = false; XR.visible = false; TRAIN.visible = true; TRAIN.userData.hl.intensity = 0; winGlowM.opacity = 0; SPK.visible = false;
  setX(0); LANDU.uCut.value = 0; LANDU.uFog.value = 30000; LANDU.uDetOn.value = 1; FINE.visible = true; CUT.visible = false; ZIGG.visible = false; ZPARTS.forEach((p) => { p.visible = true; p.position.y = 0; }); RAMPG.visible = false; LINEG.visible = true; CAT.visible = true;
  A.root.visible = false; PICK.visible = false; SWEAT.visible = false; PWK.root.visible = false; PP.root.visible = false; CREWX.forEach((P) => (P.root.visible = false)); PWK.wet(0); crewCopy([]); WALL.visible = false; TBMO.visible = false; rockFaceM.emissiveIntensity = 0; LPARTS.forEach((g) => { g.visible = true; g.position.y = 0; }); TBM.visible = true; TBM2.visible = false; TTRAIN.visible = false; TTRAIN2.visible = false; [TTRAIN, TTRAIN2].forEach((T) => { T.children[0].rotation.x = 0; T.children[0].position.y = 0; }); [TRAIN, TTRAIN].forEach((T) => (interiorOf(T).userData.light.intensity = 0)); BREAK.visible = false; DEB.visible = false; DUST.forEach((d) => { d.visible = false; d.material.color.set(0xcbc3b6); }); AIR.visible = false; WJ.visible = false; WFLOOR.visible = false; MEMB.visible = false; DRAIN.visible = false; CRACKG.visible = false;
  TUBE.rock.visible = true; TUBE.shot.visible = false; TUBE.lining.visible = false; DUCT.visible = false; FAN.visible = false; FACE.visible = true; SECT.visible = false; CLIP.constant = 1e6; invert.visible = true; ttr.visible = true; LAMPS.visible = true; WALK.visible = true; breakL.intensity = 0;
  XA.visible = XB.visible = true; XRUNGS.visible = false; XCAPA.visible = XCAPB.visible = false; XHEAD.forEach((h) => (h.visible = false)); XSHAFT.forEach((s) => (s.visible = false)); XPARTS.forEach((m) => (m.visible = false)); DEPTH.visible = false;
  H.zoom = 1; H.bloom.strength = 0.22; H.grade.uniforms.uLift.value = 0; valleyLight(); camRange(0.3, 160000);
}
function cutLight(c) { H.key.intensity = 2.6; H.key.color.set(0xfff1e0); H.key.castShadow = true; H.key.target.position.copy(c); H.key.position.copy(c.clone().add(V(60, 50, 30))); const sc = H.key.shadow.camera; Object.assign(sc, { left: -90, right: 90, top: 90, bottom: -90, near: 1, far: 400 }); sc.updateProjectionMatrix(); H.hemi.intensity = 0.5; H.hemi.color.set(0xdfe8ff); H.envK.value = 0.5; scene.background = new THREE.Color(0x07090c); }
function tunnelSet(far = 3000) { VALLEY.visible = false; TRAIN.visible = false; TUN.visible = true; tunnelLight(); camRange(0.05, far); setTunLights(1); }
function xraySet(x = 1) { SKYU.uDark.value = 1; LANDU.uHaze.value.setRGB(0.1, 0.14, 0.22); XR.visible = true; setX(x); FINE.visible = false; LANDU.uDetOn.value = 0; TRAIN.visible = false; LINEG.visible = false; CAT.visible = false; LANDU.uFog.value = 140000; H.key.castShadow = false; }
// the along-the-line camera for the mountain-scale views (portrait: the line runs up the frame; landscape: from the side)
const along = (s, back, up, side = 0) => PORT_N.clone().addScaledVector(TDIR, s * TLEN - back).addScaledVector(TSIDE, side).add(V(0, up, 0));
const onLine = (s, dy = 0) => { const p = PORT_N.clone().addScaledVector(TDIR, s * TLEN); p.y = tunnelY(s) + dy; return p; };

// =====================================================================================================================
// SHOTS
// =====================================================================================================================
H.frame("", async (t) => {
  allOff();
  if (window.POSES && t >= 1 && t < 1 + window.POSES.length * 0.1 - 0.01) { // pose lab (only when poses.js is loaded): t = 1 + 0.1 i → pose i
    tunnelSet(); TBM.visible = false; FACE.visible = false; const P = window.POSES[Math.round((t - 1) * 10)];
    if (P.x) { PWK.root.visible = true; PWK.root.position.copy(TW(0, FLOOR_Y, -10)); PWK.root.rotation.set(0, P.ry ?? 0, 0); PWK.base(P.clip || null, P.at || 0).pose(P.x); if (P.a) PWK.aim(P.a); if (P.pick) PWK.hold(PICKW, P.pick); }
    else worker(TW(0, FLOOR_Y, -10), P.ry ?? Math.PI / 2, P.pose, P.pick ?? null);
    look(TW(0.9, -1.9, -7.6), TW(0, -1.9, -10), 40); return; }
  const L0 = LINE.getLength();
  // ---- 1: the rails slam down section by section toward the mountains; then the train blasts past and heads for the massif
  if (t < at("l2")) {
    const tA = 1.85, t1 = fr("l1", 0.62);
    LPARTS.forEach((g, k) => { const a = 0.6 + k * 0.09, q = prog(t, a, a + 0.36); g.visible = q > 0; g.position.y = q < 1 ? (1 - q) * (1 - q) * 30 : 0; });
    DUST.forEach((d, i) => { const k = i % NLD, a = 0.6 + k * 0.09 + 0.36, age = t - a; d.visible = age > 0 && age < 1.2 && i < NLD * 4; if (!d.visible) return; const p = LINE.getPointAt(lerp(LD0, LD1, (k + 0.5) / NLD)); const sd = LINE.getTangentAt(LD0).setY(0).normalize(); d.position.copy(p).add(V(-sd.z * ((i >> 4) - 1.5) * 2.5, 0.6 + age * 1.5, sd.x * ((i >> 4) - 1.5) * 2.5)); d.scale.setScalar(2 + age * 5); d.material.color.set(0x9c9384); d.material.opacity = 0.32 * (1 - age / 1.2); });
    CAT.visible = t > tA - 0.2;
    const u = t < tA ? 0.4635 : 0.4635 + (t - tA) * 0.0125; trainOn(LINE, u); TRAIN.visible = t > tA - 0.3; const tp = TRAIN.position.clone(); spin(TRAIN, u * L0); keyAt(t < t1 ? LINE.getPointAt(LD0 + 0.02) : tp, 160);
    const fwd = LINE.getTangentAt(LD0).setY(0).normalize(), side = V(-fwd.z, 0, fwd.x), C1 = LINE.getPointAt(LD0 - 0.002);
    if (t < tA) move(t, 0, tA, [C1.clone().addScaledVector(side, -5).add(V(0, 16, 0)), LINE.getPointAt(LD0 + 0.016), 50], [C1.clone().addScaledVector(side, -6).add(V(0, 11, 0)), LINE.getPointAt(LD0 + 0.03), 50]);
    else if (t < t1) move(t, tA, t1, [C1.clone().addScaledVector(side, -6).add(V(0, 11, 0)), LINE.getPointAt(LD0 + 0.03), 50], [C1.clone().addScaledVector(side, -9).add(V(0, 3.5, 0)), tp.clone().add(V(0, 2, 0)), 50]);
    else { const f2 = LINE.getTangentAt(u).setY(0).normalize(), s2 = V(-f2.z, 0, f2.x);
      move(t, t1, at("l2"), [tp.clone().addScaledVector(f2, -60).addScaledVector(s2, -6).add(V(0, 20, 0)), tp.clone().addScaledVector(f2, 90).add(V(0, 6, 0)), 48], [tp.clone().addScaledVector(f2, -48).addScaledVector(s2, -5).add(V(0, 26, 0)), tp.clone().addScaledVector(f2, 260).add(V(0, 60, 0)), 48]); }
    cl("rail", t, fr("l1", 0.5), end("l1") + 0.3, tp.clone().add(V(0, 5, 0)), 790, 820);
  }
  // ---- 2: up the steep slope: it slows, slips (sparks), slides back → the tracks zigzag up; it climbs leg by leg
  else if (t < at("l3")) {
    const t1 = lerp(at("l2"), at("l3"), 0.55); const Lr = RAMP.getLength();
    if (t < t1) { RAMPG.visible = true;
      // charges up full of confidence → slows → wheels spin like mad (sparks, judder) → gives up and rolls back down, further than it started
      const k = prog(t, at("l2"), t1); const up = k < 0.45 ? out(k / 0.45) : 1, back = smooth(clamp((k - 0.72) / 0.28));
      const s = 0.46 + 0.26 * up - 0.3 * back * back + (k > 0.45 && k < 0.72 ? Math.sin(t * 38) * 0.0012 : 0);
      trainOn(RAMP, Math.max(0.0, s)); spin(TRAIN, k < 0.45 ? s * Lr : k < 0.72 ? s * Lr + (t - lerp(at("l2"), t1, 0.45)) * 90 : s * Lr); const tp = TRAIN.position.clone(); keyAt(tp, 140);
      const slip = win(t, lerp(at("l2"), t1, 0.42), lerp(at("l2"), t1, 0.74), 0.08, 0.15); SPK.visible = slip > 0.01;
      { const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(); TRAIN.updateMatrixWorld(true); const ws = TRAIN.userData.wheels; SPP.forEach((p, i) => { const w = ws[p.w % ws.length].getWorldPosition(V(0, 0, 0)); const u = (p.u + t * 3) % 1; const v = p.v.clone().applyQuaternion(TRAIN.quaternion); const pos = w.clone().add(V(0, -0.35, 0)).addScaledVector(v, u * 1.6).add(V(0, -2 * u * u, 0)); q.setFromUnitVectors(V(0, 0, 1), v.normalize()); m4.compose(pos, q, V(1.5, 1.5, slip * (1 - u) * 1.5)); SPK.setMatrixAt(i, m4); }); SPK.instanceMatrix.needsUpdate = true; }
      DUST.forEach((d) => (d.visible = false));
      const upD = RAMP.getTangentAt(0.5).setY(0).normalize(), sd0 = V(-upD.z, 0, upD.x).normalize(), sd = sd0.dot(SUN) > 0 ? sd0.negate() : sd0, mid = RAMP.getPointAt(0.42);   // camera on the side the sun rakes across, not straight into
      const shake = slip * 0.25 + back * (1 - back) * 1.2;
      const C0 = RAMP.getPointAt(0.45).addScaledVector(sd, 58).addScaledVector(upD, -16); C0.y = fineH(C0.x, C0.z) + 16; const F0 = tp.clone().lerp(RAMP.getPointAt(0.5), 0.5).add(V(0, 1, 0)); move(t, at("l2"), t1, [C0.clone().add(V(Math.sin(t * 31) * shake, Math.cos(t * 27) * shake, 0)), F0, 50], [C0.clone().addScaledVector(upD, 6).add(V(Math.sin(t * 31) * shake, 2, 0)), F0, 48]);
      bigShow("big", t, lerp(at("l2"), t1, 0.5), lerp(at("l2"), t1, 0.9), "!", "", "#ff5a4a");
      cl("steep", t, lerp(at("l2"), t1, 0.35), t1, tp.clone().add(V(0, 5, 0)), 300, 560);
    } else { ZIGG.visible = true; RAMPG.visible = true;
      ZPARTS.forEach((p, i) => { const a = t1 + 0.1 + i * 0.16, k = out(prog(t, a, a + 0.4)); p.visible = k > 0.001; p.position.y = (1 - k) * 25; });
      const u = 0.06 + 0.12 * smooth(prog(t, t1 + 1.7, at("l3") + 3)); trainOn(ZIG, u); spin(TRAIN, u * 4000);
      const c = ZLEGS.reduce((a, l) => a.add(l.pts[14]), V()).multiplyScalar(1 / ZLEGS.length); keyAt(c, 900);
      const tz = ZIG.getPointAt(clamp(0.06 + 0.12 * smooth(prog(t, t1 + 1.7, at("l3") + 3)))).lerp(c, 0.55); move(t, t1, at("l3"), [c.clone().addScaledVector(UPD, -340).addScaledVector(ACROSS, 60).add(V(0, 400, 0)), tz, 44], [c.clone().addScaledVector(UPD, -260).addScaledVector(ACROSS, 40).add(V(0, 300, 0)), tz, 42]);
      cl("zig", t, t1 + 1.0, end("l2") + 0.5, ZIG.getPointAt(0.62).add(V(0, 15, 0)), 790, 560); }
  }
  // ---- 3: hours on the zigzag (the clock runs) → the mountain cut open: one straight line through it
  else if (t < at("l4")) {
    const t1 = fr("l3", 0.42);
    if (t < t1) { ZIGG.visible = true; RAMPG.visible = true; const u = 0.17 + 0.03 * prog(t, at("l3"), t1); trainOn(ZIG, u); spin(TRAIN, u * 4000); keyAt(TRAIN.position, 160);
      // inside: a passenger slumps against the window, sighs, checks his watch; the slope crawls past outside
      const car = TRAIN.children[0]; interiorOf(TRAIN).userData.light.intensity = 6; LINEG.visible = false; const k = prog(t, at("l3"), t1);
      const watch = win(t, lerp(at("l3"), t1, 0.55), t1 + 0.5, 0.25, 0.2), sigh = Math.sin(t * 1.6) * 0.5 + 0.5;
      PP.face({}); const head = seat(PP, TRAIN, 1, -2.7, { Spine: [lerp(16 + sigh * 4, -12, watch), 0, 0], Head: [lerp(24, -28, watch), 0, lerp(14, 0, watch)] },
        { LeftArm: lv([0.15, -0.85, 0.45], [0.35, 1, 0.05], watch), LeftForeArm: lv([-1, 0.2, 0.35], [-0.25, 1, -0.15], watch), RightArm: lv([-0.15, -0.85, 0.45], [-0.35, 1, 0.05], watch), RightForeArm: lv([1, 0.28, 0.3], [0.25, 1, -0.15], watch) });
      PP.face({ relaxed: 1 - watch, sad: 0.5 * (1 - watch), aa: watch, blink: Math.max(watch * 0.9, blinkAt(t)) });
      move(t, at("l3"), t1, [car.localToWorld(V(-0.95, 2.75, -4.0)), head.clone().add(V(0, -0.2, 0)), 50], [car.localToWorld(V(-0.85, 2.7, -3.7)), head.clone().add(V(0, -0.15, 0)), 46]);
      const mins = Math.floor(lerp(35, 290, ease(k))); bigShow("big", t, at("l3") + 0.1, t1, `${Math.floor(mins / 60)}h ${String(mins % 60).padStart(2, "0")}`, "AND STILL CLIMBING", "#fff");
    } else { xraySet(0); LANDU.uCut.value = 1; CUT.visible = true; XB.visible = false; const dk = ease(prog(t, t1 + 0.5, end("l3") + 0.4)); xsetTube(XA, 0, dk); XA.scale.setScalar(1); XHEAD[0].visible = dk > 0 && dk < 1; XHEAD[0].scale.setScalar(1.3); XHEAD[0].position.copy(TUBEA.getPointAt(Math.max(0.001, dk)));
      const k = ease(prog(t, t1, at("l4") + 1)); keyAt(onLine(0.5), 40000);
      if (LAND) move(t, t1, at("l4"), [onLine(0.5).addScaledVector(TSIDE, -52000).add(V(0, 9000, 0)), onLine(0.5, 300), 40], [onLine(0.5).addScaledVector(TSIDE, -47000).add(V(0, 7000, 0)), onLine(0.5, 300), 40]);
      else move(t, t1, at("l4"), [along(0, 9000, 7000, -9000), onLine(0.42, 600), 52], [along(0, 5200, 4600, -5600), onLine(0.38, 500), 48]);
      cl("line", t, t1 + 1.0, end("l3") + 0.6, onLine(0.25, 400), 540, LAND ? 1250 : 1150); }
  }
  // ---- 4: "so thick": a mountain-thick wall of rock erupts out of the valley; four tiny workers chip at its foot; then the close-up
  else if (t < at("l5")) {
    const t4a = fr("l4", 0.5);
    const cyc0 = ((t - at("l4")) * 0.9) % 1, up0 = cyc0 < 0.6 ? smooth(cyc0 / 0.6) : 1 - smooth(clamp((cyc0 - 0.6) / 0.15));
    const pose0 = { shR: [lerp(-40, -128, up0), 0, -8], shL: [lerp(-46, -124, up0), 0, 8], elR: [lerp(-4, -60, up0), 0, 0], elL: [lerp(-8, -60, up0), 0, 0], chest: [lerp(38, -14, up0), 0, 0], head: [lerp(18, -8, up0), 0, 0], hipR: [lerp(-28, -4, up0), 0, 0], knR: [lerp(32, 6, up0), 0, 0] };
    if (t < t4a) { TRAIN.visible = false; WALL.visible = true; const r = prog(t, at("l4") - 0.1, at("l4") + 1.1); const rise = r < 1 ? 1 - Math.pow(1 - r, 3) * Math.cos(r * 9) : 1;
      WALL.position.copy(WP).add(V(0, (rise - 1) * 215, 0)); const shake = (r > 0 && r < 1) ? (1 - r) * 0.6 : 0; keyAt(toWall(-20, 0, 40), 260);
      [PWK, ...CREWX].forEach((P, i) => { const b = toWall(-2.4 - (i % 2) * 0.5, -6 + i * 3.3, 0); b.y = fineH(b.x, b.z); place(P, b, Math.atan2(WFWD.x, WFWD.z)); swing(P, (((t - at("l4")) * 0.9 + i * 0.27) % 1)); });
      DUST.forEach((d, k) => { d.visible = r > 0 && r < 1.6; const u = (d.userData.u + t * 0.3) % 1; d.position.copy(toWall(-8 - u * 30, (d.userData.a / TAU - 0.5) * 300, 4 + u * 30)); d.scale.setScalar(14 + u * 40); d.material.color.set(0x9c8a74); d.material.opacity = 0.28 * (1 - u) * clamp((1.25 - r) * 3); });
      const C = toWall(-28, -1, 0); C.y = fineH(C.x, C.z) + 1.7; move(t, at("l4"), t4a, [C.clone().add(V(Math.sin(t * 40) * shake, Math.cos(t * 33) * shake, 0)), toWall(0, -1, 12), 72], [C.clone().add(V(0, 0.3, 0)), toWall(0, -1, 15), 72]);
      return; }
    tunnelSet(); TBM.visible = false; WALK.visible = false; ttr.visible = false; LAMPS.visible = false; FACE.position.set(0, 0, -3); faceU.uK.value = 0; FACE.visible = true; setTunLights(0.55, [1, 0.85, 0.65]);
    // a full pickaxe swing every 1.1 s: slow wind-up overhead, fast strike, recover
    const cyc = ((t - at("l4")) * 0.9) % 1, up = cyc < 0.6 ? smooth(cyc / 0.6) : 1 - smooth(clamp((cyc - 0.6) / 0.15)), hit = Math.max(0, 1 - Math.abs(cyc - 0.76) / 0.08);
    const pose = { shR: [lerp(-40, -128, up), 0, -8], shL: [lerp(-46, -124, up), 0, 8], elR: [lerp(-4, -60, up), 0, 0], elL: [lerp(-8, -60, up), 0, 0], chest: [lerp(38, -14, up), 0, 0], head: [lerp(18, -8, up), 0, 0],
      hipR: [lerp(-28, -4, up), 0, 0], knR: [lerp(32, 6, up), 0, 0], hipL: [lerp(-8, 2, up), 0, 0], knL: [lerp(14, 4, up), 0, 0] };
    place(PWK, TW(0.5, FLOOR_Y, -1.0), Math.PI); swing(PWK, cyc);
    DUST.forEach((s, i) => { s.visible = i < 14; const u = ((s.userData.u + t * 0.35) % 1); s.position.copy(TW(0.4 + Math.cos(s.userData.a) * 0.6, -0.2 + u * 1.5, -2.7 + u * 1.5)); s.scale.setScalar(0.4 + u * 1.6); s.material.opacity = 0.35 * (1 - u); });
    DEB.visible = true; { const m4 = new THREE.Matrix4(); const age = (((((t - at("l4")) * 0.9 - 0.76) % 1) + 1) % 1) / 0.9; DP.forEach((d, i) => { const vis = i < 36 ? 1 : 0; const tt = Math.min(age, 0.75); const v = V((d.v.x - 0.5) * 2.2, 1.2 + d.v.y * 1.8, 1.0 + d.v.z * 1.6); const p = TW(0.4, FLOOR_Y + 1.1, -2.85).add(v.multiplyScalar(tt)).add(V(0, -4.9 * tt * tt, 0)); p.y = Math.max(p.y, FLOOR_Y - 6000 + 0.04); const s = vis * d.s * 0.55; m4.makeScale(s, s, s).setPosition(p); DEB.setMatrixAt(i, m4); }); DEB.instanceMatrix.needsUpdate = true; }
    const W0 = TW(0.5, -2.0, -1.8); breakL.position.set(-2.2, 0.5, 0.5); breakL.intensity = 22;
    move(t, t4a, at("l5"), [W0.clone().add(V(-4.2, 0.9, 3.2)), TW(0.3, -2.1, -1.4), 44], [W0.clone().add(V(-3.6, 0.6, 2.5)), TW(0.3, -2.0, -1.5), 42]);
    const yrs = Math.round(lerp(1, 300, ease(prog(t, fr("l4", 0.4), end("l4"))))); bigShow("big", t, fr("l4", 0.4), at("l5"), `${yrs}`, "YEARS OF DIGGING · BY HAND");
  }
  // ---- 5: the TBM's cutterhead spins up and chews through the rock (front, then the side cutaway)
  // ---- 6: "This is a tunnel boring machine": pull back along the whole machine (cutaway)
  else if (t < at("l7")) {
    const tO = lerp(at("l5"), at("l6"), 0.42), t6 = at("l6");
    if (t < tO || t >= t6) { // outdoors at the wall
      WALL.visible = true; WALL.position.copy(WP); TRAIN.visible = false; TBMO.visible = true; keyAt(toWall(-60, 0, 10), 220);
      const TL5 = at("l5") + 1.5, drop = prog(t, at("l5") - 0.2, TL5), land = drop < 1 ? 1 - drop * drop : 0, bounce = t >= TL5 ? Math.abs(Math.sin(prog(t, TL5, TL5 + 0.5) * Math.PI)) * 2.5 * (1 - prog(t, TL5, TL5 + 0.5)) : 0;
      const drive = t < t6 ? 8 * ease(prog(t, TL5 + 0.6, tO)) : 8 + 14 * ease(prog(t, t6, at("l7")));
      TBMO.position.copy(toWall(-1.2 + drive, 0, 0)); TBMO.position.y = fineH(TBMO.position.x, TBMO.position.z) + 4.75 + 0.3 + land * 160 + bounce;
      const spn = clamp((t - at("l5") - 1.3) * 1.2); TBMO.userData.ch.rotation.z = -(t - at("l5")) * 1.8 * spn;
      const impact = clamp(1 - Math.abs(t - TL5) * 3), grind = t > TL5 + 0.6 ? 1 : 0;
      DUST.forEach((d) => { d.visible = true; const u = (d.userData.u + t * 0.4) % 1, a = d.userData.a; d.position.copy(grind ? toWall(-1 - u * 8, Math.cos(a) * (5 + u * 10), 4.8 + Math.sin(a) * (4 + u * 6)) : toWall(-20 + Math.cos(a) * u * 50, Math.sin(a) * u * 50, 1 + u * 6)); d.scale.setScalar(grind ? 3 + u * 8 : 8 + u * 30); d.material.color.set(0xa39684); d.material.opacity = (grind ? 0.22 : 0.45 * impact) * (1 - u); });
      const shake = impact * 0.8;
      if (t < t6) { const fol = TBMO.position.clone().add(V(0, -4, 0)).lerp(toWall(-30, 0, 6), 0.35); move(t, at("l5"), tO, [toWall(-80, -62, 14).add(V(Math.sin(t * 37) * shake, Math.cos(t * 29) * shake, 0)), fol, 58], [toWall(-46, -40, 9).add(V(Math.sin(t * 37) * shake, 0, 0)), toWall(-12, 0, 5), 50]); }
      else { move(t, t6, at("l7"), [toWall(-30, -16, 7), toWall(-12, 0, 4.5), 50], [toWall(-75, -62, 26), toWall(-70, 0, 4), 54]); cl("tbm", t, t6 + 0.1, at("l7") - 0.2, TBMO.position.clone().add(V(0, 6, 0)), 540, 420); }
      return; }
    tunnelSet(); const t5b = lerp(tO, t6, 0.55); const sp = 1;
    TBM.position.set(0, 0, -1.0); CH.rotation.z = -(t - at("l5")) * 1.6 * sp - 0.3; FACE.position.set(0, 0, -2.05); faceU.uK.value = 1;
    DEB.visible = true; { const m4 = new THREE.Matrix4(); DP.forEach((d, i) => { const u = (d.u + t * 0.8) % 1; const a = d.a - t * 1.6 * sp; const p = TW(Math.cos(a) * d.r, Math.sin(a) * d.r - u * u * 2.4, -1.85 + u * 0.4); const s = sp * (u < 0.9 ? 1 : 0) * d.s * 0.7; m4.makeScale(s, s, s).setPosition(p); DEB.setMatrixAt(i, m4); }); DEB.instanceMatrix.needsUpdate = true; }
    DUST.forEach((s) => { s.visible = true; const u = (s.userData.u + t * 0.22) % 1; s.position.copy(TW(Math.cos(s.userData.a) * s.userData.r * 4.2, Math.sin(s.userData.a) * s.userData.r * 3.6, -1.8 + u * 5)); s.scale.setScalar(1 + u * 4); s.material.opacity = sp * 0.22 * (1 - u); });
    if (t < t5b) { // from inside the rock, looking at the cutterhead face (the rock face peeled away)
      FACE.visible = false; DUST.forEach((s) => (s.material.opacity *= 0.5));
      const C = TW(0, 0, -1.9); move(t, tO, t5b, [C.clone().add(V(0.6, 0.4, -10.5)), C.clone().add(V(0, 0, 0)), 52], [C.clone().add(V(-1.2, -0.3, -8.2)), C.clone().add(V(0, 0, 0)), 54]);
      cl("disc", t, tO + 0.2, t5b - 0.1, TW(2.6, 1.8, -2.0), 790, 520);
    } else if (t < t6) { FACE.visible = false; move(t, t5b, t6, [TW(2.6, 3.4, -5.2), TW(1.6, 1.8, -1.9), 44], [TW(1.4, 3.0, -4.6), TW(1.2, 1.6, -1.9), 40]);
      cl("disc", t, t5b, t6, TW(1.9, 2.2, -2.0), 790, 520);
    } else { CLIP.constant = 0.25; SECT.visible = true; setSection(2.05); setTunLights(1.1); cutLight(TW(0, 0, 20));
      move(t, t6, at("l7"), [TW(48, 11, 14), TW(0, 0, 14), 42], [TW(120, 32, 78), TW(0, -1, 72), 40]);
      cl("tbm", t, t6 + 0.1, at("l7") - 0.2, TW(0, 4.6, 8), 540, 420); }
  }
  // ---- 7: the deeper, the hotter: the rock heats up, a worker struggles to breathe
  else if (t < at("l8")) {
    tunnelSet(); TBM.position.set(0, 0, -1); FACE.position.set(0, 0, -2.05); faceU.uK.value = 1; const heat = ease(prog(t, at("l7"), end("l7")));
    setTunLights(0.9, [1, lerp(0.9, 0.62, heat), lerp(0.78, 0.42, heat)]); rockFaceM.emissiveIntensity = 0.9 * heat * heat; H.bloom.strength = 0.22 + 0.4 * heat;
    const br = Math.sin(t * 5.5); place(PWK, TW(-2.2, FLOOR_Y + 0.7, 30), 0.35); PWK.hold(null);
    PWK.base().pose({ Spine: [28 + br * 4, 0, 0], Spine1: [16, 0, 0], Neck: [-18, 0, 0], Head: [-26 + br * 5, 0, 0], LeftUpLeg: [-34, 0, 0], RightUpLeg: [-34, 0, 0], LeftLeg: [42, 0, 0], RightLeg: [42, 0, 0] })
      .aim({ LeftArm: [0.25, -1, 0.75], LeftForeArm: [0.05, -1, 0.3], RightArm: [-0.25, -1, 0.75], RightForeArm: [-0.05, -1, 0.3] }).face({ sad: 0.8, aa: 0.45 + 0.35 * br, blink: blinkAt(t) });
    SWEAT.visible = true; { const m4 = new THREE.Matrix4(); for (let i = 0; i < 40; i++) { const u = ((i * 0.137 + t * 0.6) % 1); const src = PWK.at("Head", [(i % 5 - 2) * 2.2, 4 - (i % 3) * 3, 9]); const s = i < 12 && u < 0.5 ? 1 : 0; m4.makeScale(s, s * 1.6, s).setPosition(src.add(V(0, -u * u * 0.6, 0.02 * u))); SWEAT.setMatrixAt(i, m4); } SWEAT.instanceMatrix.needsUpdate = true; }
    const F = PWK.at("Head", [0, 0, 6]);
    move(t, at("l7"), at("l8"), [F.clone().add(V(2.0, -0.1, 1.6)), F.clone().add(V(0, -0.15, 0)), 36], [F.clone().add(V(1.4, -0.15, 1.1)), F.clone().add(V(0, -0.1, 0)), 32]);
    H.grade.uniforms.uLift.value = 0.03 * heat;
    const deg = Math.round(lerp(28, 45, heat)); bigShow("big", t, at("l7") + 0.2, at("l8") + 0.3, `${deg}°C`, "IN THE ROCK", deg > 38 ? "#ff6a3d" : "#ffd166");
  }
  // ---- 8: ventilation: the yellow duct unrolls along the tunnel, the fan spins, cool air streams, the temperature drops
  else if (t < at("l9")) {
    tunnelSet(); TBM.visible = false; FACE.visible = false; TUBE.shot.visible = true;
    DUCT.visible = true; FAN.visible = true; const grow = ease(prog(t, at("l8"), fr("l8", 0.6))); ductU.uLen.value = 2 + grow * 200; FAN.userData.rot.rotation.z = (t - at("l8")) * 14 * clamp(prog(t, at("l8"), at("l8") + 0.8));
    AIR.visible = true; { const m4 = new THREE.Matrix4(); AP.forEach((a, i) => { const u = (a.u + t * 0.6 * a.v) % 1; const z = 1 - u * 120; const inside = -z < ductU.uLen.value; const p = TW(1.9 + Math.cos(a.a) * a.r * 0.85, 2.55 + Math.sin(a.a) * a.r * 0.85, z); const s = inside ? 1 : 0; m4.makeScale(s, s, s * (2 + a.v * 2)).setPosition(p); AIR.setMatrixAt(i, m4); }); AIR.instanceMatrix.needsUpdate = true; }
    const cool = ease(prog(t, fr("l8", 0.35), end("l8") + 0.5)); rockFaceM.emissiveIntensity = 0.9 * (1 - cool); setTunLights(1, [lerp(1, 0.86, cool), lerp(0.66, 0.93, cool), lerp(0.45, 1.0, cool)]);
    move(t, at("l8"), at("l9"), [TW(-2.4, -1.0, 6), TW(1.9, 2.4, -30), 50], [TW(-1.6, 0.2, -10), TW(1.9, 2.6, -60), 48]);
    cl("duct", t, fr("l8", 0.25), end("l8") + 0.5, TW(1.9, 3.8, -18), 790, 640);
    const deg = Math.round(lerp(45, 24, cool)); bigShow("big", t, at("l8") + 0.1, at("l9"), `${deg}°C`, "AIR AT THE FACE", deg > 34 ? "#ff6a3d" : "#7fd0ff");
  }
  // ---- 9: water bursts through cracks in the rock, the floor floods
  else if (t < at("l10")) {
    tunnelSet(); TBM.visible = false; FACE.visible = false; CRACKG.visible = true; WJ.visible = true; const k = prog(t, at("l9"), end("l9") + 1);
    { const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(); WATP.forEach((w, i) => { const c = CRACKS[w.c]; const on = clamp((t - at("l9") - w.c * 0.18) * 2.5); const u = (w.u + t * 1.5) % 1; const n = V(-c.x, -c.y, 0).normalize();
      const v0 = n.clone().multiplyScalar(2.2 + w.s * 1.8).add(V(w.j.x * 0.6, 0.5 + w.j.y * 0.6, w.j.z * 0.8)); const tt = u * 0.9; const p = c.clone().addScaledVector(v0, tt).add(V(0, -4.9 * tt * tt, 0)); const vis = on * (p.y > FLOOR_Y + WFLOOR.position.y * 0 ? 1 : 0);
      q.setFromUnitVectors(V(0, 1, 0), v0.clone().add(V(0, -9.8 * tt, 0)).normalize()); m4.compose(TUN.localToWorld(p.clone()), q, V(vis * (0.35 + w.s * 0.3), vis * (2.2 + w.s * 2), vis * (0.35 + w.s * 0.3))); WJ.setMatrixAt(i, m4); }); WJ.instanceMatrix.needsUpdate = true; }
    WFLOOR.visible = true; WFLOOR.position.y = FLOOR_Y + 0.05 + 0.45 * ease(k); WFLOOR.material.normalMap.offset.set(0, t * 0.05);
    const soak = clamp((t - at("l9") - 0.3) * 2); place(PWK, TW(-1.9, FLOOR_Y, -14.6), lerp(-0.6, 1.9, soak)); PWK.hold(null); PWK.wet(soak * 0.8);
    PWK.base().pose({ Spine: [lerp(0, 12, soak), lerp(0, 25, soak), 0], Head: [lerp(0, 22, soak), 0, 0], RightUpLeg: [lerp(0, 18, soak), 0, 0], RightLeg: [lerp(0, 20, soak), 0, 0] })
      .aim({ LeftArm: lv([0.2, -1, 0.05], [0.45, 0.25, 1], soak), LeftForeArm: lv([0.1, -1, 0.1], [-0.8, 0.5, 0.3], soak), RightArm: lv([-0.2, -1, 0.05], [-0.45, 0.25, 1], soak), RightForeArm: lv([-0.1, -1, 0.1], [0.8, 0.5, 0.3], soak) }).face({ surprised: soak, oh: soak * 0.8 });
    move(t, at("l9"), at("l10"), [TW(0.6, -1.0, -9.6), TW(-2.4, -1.2, -15.2), 50], [TW(0.2, -1.3, -11.2), TW(-2.3, -1.3, -15.4), 46]);
  }
  // ---- 10: waterproof lining + drains: the membrane wraps the rock, the lining closes, cutaway to the pipes under the track
  else if (t < at("l11")) {
    tunnelSet(); TBM.visible = false; FACE.visible = false; const t1 = fr("l10", 0.5); TUBE.shot.visible = true; TUBE.rock.visible = false;
    MEMB.visible = true; membU.uK.value = ease(prog(t, at("l10"), t1 - 0.4)) * 1.2;
    TUBE.lining.visible = t > t1 - 0.4; TUBE.lining.material.opacity = 1;
    if (t < t1) move(t, at("l10"), t1, [TW(0, -0.6, 3), TW(0, 1.0, -40), 52], [TW(-1.4, -0.2, -8), TW(-2.5, 1.4, -38), 46]);
    else { DRAIN.visible = true; CLIP.constant = 0.0; SECT.visible = false; invert.visible = true; cutLight(TW(0, -3, -24));
      const m4 = new THREE.Matrix4(); for (let i = 0; i < NDF; i++) { const x = [-2.7, 0, 2.7][i % 3]; const u = ((i / NDF) * 3 + t * 0.12) % 1; m4.makeTranslation(x, FLOOR_Y - (x ? 0.4 : 0.95), -u * 120); DFLOW.setMatrixAt(i, m4); } DFLOW.instanceMatrix.needsUpdate = true;
      move(t, t1, at("l11"), [TW(8.5, FLOOR_Y + 2.6, -9), TW(-0.5, FLOOR_Y - 0.6, -19), 44], [TW(7.2, FLOOR_Y + 1.6, -15), TW(-0.5, FLOOR_Y - 0.7, -25), 42]);
      cl("drain", t, t1 + 0.3, at("l11"), TW(0, FLOOR_Y - 0.95, -24), 300, 1120); }
    cl("memb", t, at("l10") + 0.5, t1, TW(-3.5, 2.4, -22), 300, 420);
  }
  // ---- 11: two trains on the one track, headlights blazing, rushing at each other — freeze a breath before impact
  else if (t < at("l12")) {
    tunnelSet(); TBM.visible = false; FACE.visible = false; TUBE.rock.visible = false; TUBE.lining.visible = true;
    const tf = lerp(at("l11"), end("l11"), 0.92), tt = Math.min(t, tf) - at("l11"), slow = t < tf ? 1 : 0;
    const gap = Math.max(0, 140 - (Math.min(t, tf) - at("l11")) * 38 * 1.03); const imp = ease(prog(t, tf, tf + 0.45)); TTRAIN.visible = TTRAIN2.visible = true;
    TTRAIN.position.set(0, FLOOR_Y + 0.05, -60 + gap / 2 + 13.2); TTRAIN.rotation.set(0, 0, 0); TTRAIN2.position.set(0, FLOOR_Y + 0.05, -60 - gap / 2 - 13.2); TTRAIN2.rotation.set(0, Math.PI, 0);
    [TTRAIN, TTRAIN2].forEach((T) => { T.userData.hl.intensity = 120 * (1 - imp * 0.8); winGlowM.opacity = 1; spin(T, tt * 38); const c0 = T.children[0]; c0.rotation.x = 0.32 * imp; c0.position.y = 1.6 * imp; }); TUN.updateMatrixWorld(true);
    DUST.forEach((d) => { d.visible = imp > 0; const u = (d.userData.u + (t - tf) * 0.5) % 1, a = d.userData.a; d.position.copy(TW(Math.cos(a) * u * 4, -1 + Math.abs(Math.sin(a)) * u * 4, -60 + Math.sin(a * 3) * u * 6)); d.scale.setScalar(1.5 + u * 4); d.material.opacity = 0.16 * (1 - u) * imp; });
    setTunLights(0.6); const C = TW(0, 0, -60);
    const ta = lerp(at("l11"), tf, 0.38), tb2 = lerp(at("l11"), tf, 0.72);
    if (t < ta) move(t, at("l11"), ta, [TW(1.2, 0.6, -60 + 1), TW(0, -0.5, -60 - gap / 2 - 20), 40], [TW(1.1, 0.4, -60 + 2), TW(0, -0.6, -60 - gap / 2 - 10), 40]);
    else if (t < tb2) move(t, ta, tb2, [TW(-1.2, 0.6, -60 - 1), TW(0, -0.5, -60 + gap / 2 + 20), 40], [TW(-1.1, 0.4, -60 - 2), TW(0, -0.6, -60 + gap / 2 + 10), 40]);
    else if (t < tf) move(t, tb2, tf, [TW(3.3, -1.5, -60 + 9), C.clone().add(V(0, -0.5, 0)), 56], [TW(3.3, -1.7, -60 + 6), C.clone().add(V(0, -0.4, 0)), 56], slow);
    else { const sh = (1 - imp) * 0.25 + 0.05 * Math.max(0, 1 - (t - tf)); look(TW(3.3 + Math.sin(t * 45) * sh, -1.7 + Math.cos(t * 39) * sh, -60 + 6), C.clone().add(V(0, -0.4, 0)), 56); }
    flash(t, tf, 0.25, 3, "#ff3a2a"); bigShow("big", t, tf, at("l12") + 0.1, "CRASH", "SAME TRACK · OPPOSITE WAYS", "#ff5a4a");
  }
  // ---- 12: a second tube bores in beside the first; each direction gets its own track
  else if (t < at("l13")) {
    xraySet(1); xsetTube(XA, 0, 1); const g = ease(prog(t, at("l12"), fr("l12", 0.55))); xsetTube(XB, 0, g); XHEAD[0].visible = g < 1; XHEAD[0].position.copy(TUBEB.getPointAt(g)); XHEAD[0].scale.setScalar(0.7);
    const k = prog(t, fr("l12", 0.5), at("l13") + 1.5); XCAPA.visible = XCAPB.visible = k > 0; XCAPA.material.color.setRGB(2.0, 1.6, 0.6); XCAPB.material.color.setRGB(2.0, 1.6, 0.6);
    XCAPA.position.copy(TUBEA.getPointAt(lerp(0.2, 0.8, k))); XCAPB.position.copy(TUBEB.getPointAt(lerp(0.8, 0.2, k))); XCAPA.quaternion.setFromUnitVectors(V(0, 1, 0), TDIR); XCAPB.quaternion.copy(XCAPA.quaternion);
    const mid = onLine(0.5);
    if (LAND) move(t, at("l12"), at("l13"), [mid.clone().addScaledVector(TSIDE, -12000).add(V(0, 40000, 0)), mid, 40], [mid.clone().addScaledVector(TSIDE, -9000).add(V(0, 34000, 0)), mid, 40]);
    else move(t, at("l12"), at("l13"), [along(0.5, 9000, 42000, 0), onLine(0.55), 44], [along(0.5, 6000, 36000, 0), onLine(0.55), 42]);
    cl("two", t, fr("l12", 0.3), end("l12") + 0.5, TUBEB.getPointAt(0.42), 790, 560);
  }
  // ---- 13: a train breaks down deep inside: emergency light → pull up through the mountain: how deep they are
  else if (t < at("l14")) {
    const t1 = fr("l13", 0.5);
    if (t < t1) { tunnelSet(); TBM.visible = false; FACE.visible = false; TUBE.rock.visible = false; TUBE.lining.visible = true; LAMPS.visible = false;
      TTRAIN.visible = true; TTRAIN.position.set(0, FLOOR_Y + 0.05, -70); TTRAIN.rotation.set(0, 0, 0); winGlowM.opacity = lerp(1, 0.25, clamp((t - at("l13") - 0.5) * 3));
      const fl = (Math.sin(t * 7) > 0.2 ? 1 : 0.45); setTunLights(0.5 * fl, [1, 0.12, 0.08]);
      const t0 = lerp(at("l13"), t1, 0.4);
      if (t < t0) move(t, at("l13"), t0, [TW(2.7, -1.6, -48), TW(0, 0.6, -66), 46], [TW(2.4, -1.8, -54), TW(0, 0.8, -68), 42]);
      else { const il = interiorOf(TTRAIN).userData.light; il.intensity = 5 * fl; il.color.setRGB(1, 0.15, 0.1); const car = TTRAIN.children[0]; const w = Math.sin(t * 3) * 0.5 + 0.5;
        const head = seat(PP, TTRAIN, 1, -2.7, { Spine: [18, lerp(-12, 12, w), 0], Head: [-6, lerp(-38, 38, w), 0] }, { LeftArm: [0.25, -0.75, 0.75], LeftForeArm: [0.05, -0.35, 1], RightArm: [-0.25, -0.75, 0.75], RightForeArm: [-0.05, -0.35, 1] }); PP.face({ surprised: 0.7, sad: 0.6, oh: 0.3 });
        move(t, t0, t1, [car.localToWorld(V(-0.95, 2.75, -4.0)), head.clone().add(V(0, -0.2, 0)), 50], [car.localToWorld(V(-0.85, 2.7, -3.6)), head.clone().add(V(0, -0.15, 0)), 46]); }
    } else { xraySet(0.8); xsetTube(XA, 0, 1); xsetTube(XB, 0, 1); XCAPA.visible = true; XCAPA.material.color.setRGB(2.4, 0.3, 0.25); const s0 = DEEP; const p = TUBEA.getPointAt(s0); XCAPA.position.copy(p); XCAPA.quaternion.setFromUnitVectors(V(0, 1, 0), TDIR);
      DEPTH.visible = true; const top = hW(p.x, p.z), gk = ease(prog(t, t1 + 0.3, t1 + 1.6)); depthLine.scale.y = Math.max(0.01, (top - p.y) * gk); depthLine.position.set(p.x, p.y + (top - p.y) * gk / 2, p.z);
      const k = ease(prog(t, t1, at("l14"))); move(t, t1, at("l14"), [p.clone().addScaledVector(TSIDE, -1600).add(V(0, 600, -900)), p, 44], [p.clone().addScaledVector(TSIDE, -9000).add(V(0, 4500, -6000)), p.clone().add(V(0, 900, 0)), 44]);
      H.cam.rotateZ(Math.PI * ease(prog(t, t1 + 0.4, t1 + 1.8))); bigShow("big2", t, t1 + 0.5, at("l14"), `${((top - p.y) / 1609).toFixed(1)} MILES`, "OF ROCK OVERHEAD", "#ff8f7a"); }
  }
  // ---- 14: emergency passages join the tubes every few hundred yards (they appear like rungs)
  else if (t < at("l15")) {
    xraySet(1); xsetTube(XA, 0, 1); xsetTube(XB, 0, 1); XCAPA.visible = true; XCAPA.material.color.setRGB(2.4, 0.3, 0.25); XCAPA.position.copy(TUBEA.getPointAt(DEEP)); XCAPA.quaternion.setFromUnitVectors(V(0, 1, 0), TDIR);
    XRUNGS.visible = true; const sweep = ease(prog(t, at("l14"), fr("l14", 0.75))); const m4 = new THREE.Matrix4(), q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), TSIDE);
    for (let i = 0; i < NR; i++) { const u = (i + 0.5) / NR; const p = TUBEA.getPointAt(u).lerp(TUBEB.getPointAt(u), 0.5); const d = Math.abs(u - DEEP); const s = d < sweep * 0.6 ? 1 : 0; m4.compose(p, q, V(s, s, s)); XRUNGS.setMatrixAt(i, m4); } XRUNGS.instanceMatrix.needsUpdate = true;
    const p = TUBEA.getPointAt(DEEP).lerp(TUBEB.getPointAt(DEEP), 0.5);
    move(t, at("l14"), at("l15"), [p.clone().add(V(0, 5200, 0)).addScaledVector(TDIR, -2600), p, 44], [p.clone().add(V(0, 11000, 0)).addScaledVector(TDIR, -5000), p, 44]);
    cl("pass", t, fr("l14", 0.3), end("l14") + 0.6, TUBEA.getPointAt(0.44).lerp(TUBEB.getPointAt(0.44), 0.5), 790, 1120);
  }
  // ---- 15: from one side only: a single heading crawls → decades
  else if (t < at("l16")) {
    xraySet(0); LANDU.uCut.value = 1; CUT.visible = true; XB.visible = false; const k = 0.03 + 0.1 * prog(t, at("l15"), at("l16")); xsetTube(XA, 0, k); XHEAD[0].visible = true; XHEAD[0].scale.setScalar(1); XHEAD[0].position.copy(TUBEA.getPointAt(k));
    if (LAND) move(t, at("l15"), at("l16"), [onLine(0.5).addScaledVector(TSIDE, -50000).add(V(0, 8000, 0)), onLine(0.5, 300), 40], [onLine(0.5).addScaledVector(TSIDE, -48000).add(V(0, 7600, 0)), onLine(0.5, 300), 40]);
    else move(t, at("l15"), at("l16"), [along(0, 7000, 6000, -7500), onLine(0.42, 600), 50], [along(0, 6500, 5600, -7000), onLine(0.42, 600), 50]);
    const yrs = Math.round(lerp(1, 25, prog(t, at("l15"), at("l16")))); bigShow("big", t, at("l15") + 0.2, at("l16"), `${yrs}`, "YEARS · FROM ONE SIDE");
  }
  // ---- 16: from both ends and from shafts sunk in between: several headings at once
  else if (t < at("l17")) {
    xraySet(0); LANDU.uCut.value = 1; CUT.visible = true; XA.visible = false; XB.visible = false;
    const k = ease(prog(t, at("l16") + 0.8, at("l17") + 1.5)); const seg = [[0, 0.13 + 0.12 * k], [0.27 - 0.11 * k, 0.27 + 0.1 * k], [0.48 - 0.1 * k, 0.48 + 0.12 * k], [1 - 0.22 * k, 1]];
    const gs = ease(prog(t, at("l16"), at("l16") + 1.0)); XSHAFT.forEach((s) => { const { top, bot, p } = s.userData; s.visible = true; const h = (top - bot) * gs; s.scale.y = Math.max(1, h); s.position.set(p.x, top - h / 2, p.z); });
    XPARTS.forEach((m, i) => { m.visible = true; xsetTube(m, seg[i][0], seg[i][1]); });
    [seg[0][1], seg[1][0], seg[1][1], seg[2][0], seg[2][1], seg[3][0]].forEach((u, i) => { XHEAD[i].visible = k > 0.01 || i === 0 || i === 5; XHEAD[i].scale.setScalar(1); XHEAD[i].position.copy(TUBEA.getPointAt(clamp(u))); });
    if (LAND) move(t, at("l16"), at("l17"), [onLine(0.5).addScaledVector(TSIDE, -48000).add(V(0, 7600, 0)), onLine(0.5, 300), 40], [onLine(0.5).addScaledVector(TSIDE, -44000).add(V(0, 7000, 0)), onLine(0.5, 300), 40]);
    else move(t, at("l16"), at("l17"), [along(0, 6500, 5600, -7000), onLine(0.42, 600), 50], [along(0, 8000, 9000, -9000), onLine(0.5, 600), 50]);
    cl("fronts", t, fr("l16", 0.4), at("l17"), XSHAFT[0].userData.p.clone().add(V(0, 1200, 0)), 790, 520);
  }
  // ---- 17: the machines meet: the last rock bursts, light + dust pour in, the cutterhead appears — off by 8 cm
  else if (t < at("l18")) {
    tunnelSet(); TBM.visible = false; TUBE.rock.visible = true; const tb = fr("l17", 0.35); const burst = prog(t, tb, tb + 1.4);
    TBM2.visible = true; TBM2.position.set(0, 0, -26 + 4.5 * ease(burst)); TBM2.userData.ch.rotation.z = t * 1.6;
    FACE.visible = burst <= 0; FACE.position.set(0, 0, -22.5); FACE.rotation.y = 0; faceU.uK.value = 0;
    const shake = burst <= 0 ? Math.sin(t * 40) * 0.01 * prog(t, at("l17"), tb) : 0;
    BREAK.visible = burst > 0; { const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(); BP.forEach((b) => {}); BP.forEach((b, i) => { const u = burst; const tt = u * 1.4; const p = V(Math.cos(b.a) * b.r, Math.sin(b.a) * b.r, -22.4).add(b.v.clone().multiplyScalar(tt * 6)).add(V(0, -4.9 * tt * tt, 0)); p.y = Math.max(p.y, FLOOR_Y + 0.2 * b.s); q.setFromEuler(new THREE.Euler(b.w.x * tt * 6, b.w.y * tt * 6, 0)); m4.compose(TUN.localToWorld(p), q, V(b.s * (0.7 + b.w.x * 0.8), b.s * (0.5 + b.w.y * 0.6), b.s * (0.7 + b.w.z * 0.7))); BREAK.setMatrixAt(i, m4); }); BREAK.instanceMatrix.needsUpdate = true; }
    breakL.position.set(0.5, 1.8, burst > 0 ? -13 : -15); breakL.intensity = burst > 0 ? 60 : 14;
    DUST.forEach((s) => { s.visible = burst > 0; const u = (s.userData.u + t * 0.18) % 1; s.position.copy(TW(Math.cos(s.userData.a) * s.userData.r * 4, Math.sin(s.userData.a) * s.userData.r * 3.4, -22 + u * 16)); s.scale.setScalar(1.0 + u * 2.5); s.material.opacity = 0.14 * (1 - burst * 0.6) * (1 - u); });
    move(t, at("l17"), at("l18"), [TW(1.4 + shake, -0.9, -6), TW(0, 0, -23), 44], [TW(0.9, -1.1, -10), TW(0, 0, -23), 40]);
    flash(t, tb, 0.35, 3, "#fff3dc");
    bigShow("big", t, tb + 1.2, at("l18") + 0.2, "8 cm", "OFF, AFTER 57 KM OF DIGGING");
  }
  // ---- 18 + end: the Alps from the air; the mountain turns to glass: both tubes, 35 miles long, more than a mile of rock above
  else {
    xraySet(0); xsetTube(XA, 0, 1); xsetTube(XB, 0, 1); XRUNGS.visible = true; { const m4 = new THREE.Matrix4(), q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), TSIDE); for (let i = 0; i < NR; i++) { const u = (i + 0.5) / NR; m4.compose(TUBEA.getPointAt(u).lerp(TUBEB.getPointAt(u), 0.5), q, V(1, 1, 1)); XRUNGS.setMatrixAt(i, m4); } XRUNGS.instanceMatrix.needsUpdate = true; }
    setX(ease(prog(t, at("l18") + 0.4, fr("l18", 0.45))) * 0.9); LANDU.uFog.value = 90000;
    const mid = onLine(0.5);
    if (LAND) move(t, at("l18"), at("end") + 3, [mid.clone().addScaledVector(TSIDE, -60000).add(V(0, 26000, -14000)), mid, 40], [mid.clone().addScaledVector(TSIDE, -52000).add(V(0, 34000, -6000)), mid.clone().add(V(0, -1500, 0)), 40]);
    else move(t, at("l18"), at("end") + 3, [along(0, 20000, 15000, -14000), onLine(0.45), 50], [along(0, 16000, 26000, -12000), onLine(0.5, -1500), 50]);
    bigShow("big", t, fr("l18", 0.2), at("end"), "35 MILES", "UNDER THE SWISS ALPS", "#ffd166"); bigShow("big2", t, fr("l18", 0.62), at("end"), "1+ MILE", "OF SOLID MOUNTAIN OVERHEAD", "#fff");
  }
  if ((t > at("l12") && t < at("l13")) || (t > fr("l13", 0.5) && t < at("l16")) || (t > at("l16") && t < at("l17")) || (t > fr("l3", 0.42) && t < at("l4")) || (t > at("l18") && t < at("end")))
    tag(t, -1, 999, "X-RAY VIEW · TUNNELS DRAWN WIDER THAN REAL");
});
await H.ready();
