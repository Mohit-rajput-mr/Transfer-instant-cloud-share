// HOW LONG ARE YOUR BLOOD VESSELS? — the reference Short (Zack D. Films style, 39.5 s) retold line by line, with real data:
//  · people + vessels: BodyParts3D 4.0 adult male (CC BY 4.0) — 639 arteries + 404 veins (~640k triangles), skinned
//  · maps: Sentinel-2 cloudless 2016 by EOX IT Services (s2maps.eu, CC BY 4.0, modified Copernicus Sentinel data 2016);
//    elevation: AWS Terrain Tiles (Mapzen terrarium: SRTM, USGS NED, ETOPO1) — fetched by fetch_geo.py into geo/
//  · sky: Poly Haven (CC0). Football field: regulation size (120 × 53⅓ yd), generic markings, no branding.
// Facts: an adult's vessels add up to roughly 100,000 km (estimates 100,000–160,000 km) = 2½–4 × Earth's 40,075 km;
// capillaries are 5–10 µm wide (a hair ≈ 70 µm) and are most of that length; red cells (7.5 µm) pass one at a time.
import { THREE, H } from "./kit/hd.js";
import { loadAnatomy } from "./kit/anatomy.js";
import { loadRocketbox } from "./kit/rocketbox.js";
const { V, clamp, ease, smooth, out, back, lerp, win, prog, at, end, fr, move, look, hudEl, hudShow, flash } = H;
const scene = H.scene, D2R = Math.PI / 180;
const texL = new THREE.TextureLoader();
const tex = (u, srgb = false, rep = 1) => { const t = texL.load(u); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep, rep); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
function camRange(n, f) { if (H.cam.near !== n || H.cam.far !== f) { H.cam.near = n; H.cam.far = f; H.cam.updateProjectionMatrix(); } }
H.floor.visible = false;
const YD = 0.9144;                                                       // one yard in metres

// =====================================================================================================================
// SET 1 — a football stadium field at noon
// =====================================================================================================================
const FIELD = new THREE.Group(); scene.add(FIELD);
const skyMat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false,
  uniforms: { map: { value: tex("kit/ph/qwantani_noon_puresky/sky_4k.jpg", true) }, k: { value: 1 } },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: `uniform sampler2D map; uniform float k; varying vec2 vUv; void main(){ gl_FragColor = vec4(texture2D(map, vec2(1.0 - vUv.x, vUv.y)).rgb * k, 1.0); }` });
const studioBack = H.backdrop.material;
// the field: 120 × 53⅓ yards (incl. end zones), mowing stripes every 5 yards, white lines, yard numbers, hash marks
const FL = 120 * YD, FW = 160 / 3 * YD;
const fieldTex = H.canvasTex(4096, 8192, (g, w, h) => {                  // x across (width), y along (length) — portrait
  const py = h / 130, px = w / (FW / YD + 10);                            // 5 yd of grass round the field
  g.fillStyle = "#2f6b2a"; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 26; i++) { g.fillStyle = i % 2 ? "rgba(255,255,255,0.045)" : "rgba(0,0,0,0.05)"; g.fillRect(0, i * 5 * py, w, 5 * py); }
  const x0 = 5 * px, x1 = w - 5 * px, y0 = 5 * py;
  g.fillStyle = "#1f5b8f"; g.fillRect(x0, y0, x1 - x0, 10 * py); g.fillRect(x0, y0 + 110 * py, x1 - x0, 10 * py);   // painted end zones
  g.fillStyle = "rgba(255,255,255,0.93)";
  const ln = (y, lw = 4) => g.fillRect(x0, y0 + y * py - lw / 2, x1 - x0, lw);
  for (let yd = 10; yd <= 110; yd += 5) ln(yd, yd === 10 || yd === 110 ? 14 : 8);
  g.fillRect(x0, y0, 14, 120 * py); g.fillRect(x1 - 14, y0, 14, 120 * py); ln(0, 14); ln(120, 14);
  for (let yd = 11; yd < 110; yd++) if (yd % 5) for (const hx of [0.5, 23.583 / 53.333, 29.75 / 53.333, 0.995]) { const xx = x0 + (x1 - x0) * (hx === 0.5 ? 0.012 : hx === 0.995 ? 0.988 : hx); g.fillRect(xx - 3, y0 + yd * py - 3, 6 + (hx > 0.4 && hx < 0.6 ? 0 : 0), 24); }
  g.font = "900 150px Arial"; g.textAlign = "center"; g.textBaseline = "middle";
  for (let yd = 20; yd <= 100; yd += 10) { const n = yd <= 60 ? yd - 10 : 110 - yd; for (const [xx, rot] of [[x0 + 12 * px, -Math.PI / 2], [x1 - 12 * px, Math.PI / 2]]) { g.save(); g.translate(xx, y0 + yd * py); g.rotate(rot); g.fillText(String(n), 0, 0); g.restore(); } }
  for (let k = 0; k < 60000; k++) { g.fillStyle = `rgba(${Math.random() < 0.5 ? "20,60,15" : "120,170,90"},${0.05 + Math.random() * 0.08})`; g.fillRect(Math.random() * w, Math.random() * h, 2 + Math.random() * 4, 6 + Math.random() * 14); }
});
const grassN = tex("kit/ph/grass_ground/grass_ground_nor_gl_1k.jpg", false, 200);
const fieldMat = new THREE.MeshStandardMaterial({ map: fieldTex, normalMap: grassN, normalScale: new THREE.Vector2(0.6, 0.6), roughness: 0.92 });
const field = new THREE.Mesh(new THREE.PlaneGeometry(FW + 10 * YD, 130 * YD), fieldMat); field.rotation.x = -Math.PI / 2; field.receiveShadow = true; FIELD.add(field);
// field coordinates: along the field = world −z (goal line at yard 0 → z = +50 yd), across = x
const FZ = (yd) => (60 - (yd + 10)) * YD;                                 // yd: 0 = left goal line, 100 = right goal line
const surround = new THREE.Mesh(new THREE.RingGeometry(80, 400, 64), new THREE.MeshStandardMaterial({ color: 0x3a5a2c, roughness: 1 })); surround.rotation.x = -Math.PI / 2; surround.position.y = -0.02; FIELD.add(surround);
// goal posts (yellow, regulation 18 ft 6 in wide, 10 ft crossbar)
const postMat = new THREE.MeshStandardMaterial({ color: 0xf4c430, roughness: 0.4, metalness: 0.2 });
for (const z of [FZ(-10), FZ(110)]) { const gp = new THREE.Group(); const r = 0.09;
  const pipe = (a, b) => { const d = b.clone().sub(a); const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, d.length(), 16), postMat); m.position.copy(a).lerp(b, 0.5); m.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize()); m.castShadow = true; gp.add(m); };
  pipe(V(0, 0, 0), V(0, 3.05, 0)); pipe(V(-2.82, 3.05, 0), V(2.82, 3.05, 0)); pipe(V(-2.82, 3.05, 0), V(-2.82, 12, 0)); pipe(V(2.82, 3.05, 0), V(2.82, 12, 0));
  gp.position.z = z; FIELD.add(gp); }
// stands: tiered concrete bowl with seats (dark), so the field reads as a stadium
{ const tiers = new THREE.Group(); const seatTex = H.canvasTex(1024, 256, (g, w, h) => { g.fillStyle = "#565c66"; g.fillRect(0, 0, w, h); for (let r = 0; r < 8; r++) for (let c = 0; c < 64; c++) { const q = Math.random(); g.fillStyle = q < 0.55 ? "#6e2a2e" : q < 0.7 ? "#2b3550" : q < 0.82 ? "#8a8f98" : q < 0.9 ? "#c9a27c" : "#3d3a36"; g.fillRect(c * 16 + 2, r * 32 + 6, 12, 18); } }); seatTex.wrapS = THREE.RepeatWrapping; seatTex.repeat.set(30, 1);
  for (let k = 0; k < 4; k++) { const R = 78 + k * 9, h0 = 1 + k * 6; const m = new THREE.Mesh(new THREE.CylinderGeometry(R + 9, R, 6, 96, 1, true), new THREE.MeshStandardMaterial({ map: seatTex, roughness: 0.85, side: THREE.DoubleSide })); m.scale.set(0.62, 1, 1); m.position.y = h0 + 3; tiers.add(m); }
  FIELD.add(tiers); }

// sunlight
function fieldLight() {
  H.backdrop.material = skyMat; H.backdrop.scale.setScalar(2.2); scene.fog = null;
  H.key.color.set(0xfff3e2); H.key.intensity = 3.0; H.key.position.set(14, 30, 18); H.key.target.position.set(0, 0, 0);
  Object.assign(H.key.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6, near: 1, far: 80 }); H.key.shadow.camera.updateProjectionMatrix(); H.key.shadow.bias = -0.0004; H.key.shadow.normalBias = 0.02;
  H.hemi.intensity = 0.8; H.hemi.color.set(0xcfe3ff); H.hemi.groundColor.set(0x3a4a28); H.envK.value = 0.5; H.rimA.intensity = 0.6; H.rimB.intensity = 0.5; scene.fog = new THREE.FogExp2(0xc8d8e8, 0.0065);
}

// =====================================================================================================================
// THE PEOPLE — the same real anatomy twice: the man (skin, clothes) and his vessels (arteries + veins only)
// =====================================================================================================================
// the man: a real rigged avatar (Microsoft Rocketbox, MIT) — authored skin weights, so nothing stretches
const MAN = await loadRocketbox("rocketbox-male16", "m019"); scene.add(MAN.root);
const ARMS = { "Bip01 L UpperArm": [0, 58, -20], "Bip01 R UpperArm": [0, -58, 20] };   // relaxed, from the pose lab (lab.js)
MAN.setPose = (p) => MAN.pose({ ...ARMS, ...(p.head ? { "Bip01 Head": p.head } : {}) });
// only the layers this film shows (arteries, veins, heart) — building every layer twice ran the farm machines out of memory
const VES = await loadAnatomy(); scene.add(VES.root);
VES.layer("heart", (p) => p.system === "cardiac" && /wall|valve|leaflet|cusp/i.test(p.name), VES.mat.heart);
VES.layer("arteries", (p) => p.system === "arterial", VES.mat.artery); VES.layer("veins", (p) => p.system === "venous", VES.mat.vein);
const RELAX = { shL: [0, 0, -12], shR: [0, 0, 12], elL: [0, 0, 0], elR: [0, 0, 0] };
VES.setPose(RELAX);
const VS = MAN.height / 1.72;                                              // his vessels at his size
// CAPILLARY BEDS — modelled on real vascular corrosion casts (plastinated body exhibits; owner's reference photos):
// the whole body volume is filled with a dense, CURLY mesh, densest just under the skin, so fingertips, toes, lips and nose
// read as solid red velvet; mid-size vessels thread through it. The anatomy model stops at ~1 mm vessels, so:
//  · seeds on the real skin surface (area-weighted + vertex-weighted, so detailed hands and face get denser, like the casts),
//    pushed 1–9 mm inside; plus seeds on the real arteries and veins (deep tissue);
//  · each seed grows a tortuous tree (4 generations, each link bent once, 0.75 × shorter per split) mostly along the surface.
// Ordered by generation, so it can be revealed coarse → fine.
const CAPS = (() => { H.reseed(91); const NG = 4, gens = [[], [], [], []], vgens = [[], [], [], []];
  const sk = VES.layer("skinsrc", (p) => p.name === "Skin", VES.mat.artery); const sp = sk.geometry.attributes.position, sn = sk.geometry.attributes.normal, si = sk.geometry.index.array;
  const tri = []; let tot = 0; const A = V(0, 0, 0), B = V(0, 0, 0), C = V(0, 0, 0);
  for (let k = 0; k < si.length; k += 3) { A.fromBufferAttribute(sp, si[k]); B.fromBufferAttribute(sp, si[k + 1]); C.fromBufferAttribute(sp, si[k + 2]); tot += B.clone().sub(A).cross(C.clone().sub(A)).length() / 2; tri.push(tot); }
  const pickTri = () => { const r = H.rnd() * tot; let lo = 0, hi = tri.length - 1; while (lo < hi) { const mid = (lo + hi) >> 1; if (tri[mid] < r) lo = mid + 1; else hi = mid; } return lo * 3; };
  function grow(out, p, d, nrm, len, g) { if (g >= NG) return;
    const mid = p.clone().addScaledVector(d, len * 0.5).add(V(H.rnd() - 0.5, H.rnd() - 0.5, H.rnd() - 0.5).multiplyScalar(len * 0.7)), q = p.clone().addScaledVector(d, len);
    out[g].push(p.x, p.y, p.z, mid.x, mid.y, mid.z, mid.x, mid.y, mid.z, q.x, q.y, q.z);
    for (let k = 0; k < 2; k++) { let nd = d.clone().add(V(H.rnd() - 0.5, H.rnd() - 0.5, H.rnd() - 0.5).multiplyScalar(1.6)); if (nrm) nd.addScaledVector(nrm, -nd.dot(nrm) * 0.8); nd.normalize(); grow(out, q, nd, nrm, len * 0.75, g + 1); } }
  const tmp = V(0, 0, 0), nrm = V(0, 0, 0);
  for (let i = 0; i < 26000; i++) {                                            // under the skin
    let idx; if (H.rnd() < 0.65) { const t0 = pickTri(), a = H.rnd(), b = H.rnd() * (1 - a); idx = [si[t0], si[t0 + 1], si[t0 + 2]]; A.fromBufferAttribute(sp, idx[0]); B.fromBufferAttribute(sp, idx[1]); C.fromBufferAttribute(sp, idx[2]); tmp.copy(A).multiplyScalar(1 - a - b).addScaledVector(B, a).addScaledVector(C, b); nrm.fromBufferAttribute(sn, idx[0]); }
    else { const k = Math.floor(H.rnd() * sp.count); tmp.fromBufferAttribute(sp, k); nrm.fromBufferAttribute(sn, k); }
    const rest = tmp.clone().addScaledVector(nrm, -(0.001 + H.rnd() * 0.008)); const p = VES.at(rest), n2 = VES.at(rest.clone().add(nrm.clone().multiplyScalar(0.01))).sub(p).normalize();
    const t = V(H.rnd() - 0.5, H.rnd() - 0.5, H.rnd() - 0.5); t.addScaledVector(n2, -t.dot(n2)).normalize();
    grow(H.rnd() < 0.72 ? gens : vgens, p, t, n2, 0.004 + H.rnd() * 0.004, 0); }
  for (let i = 0, c = 0; i < 400000 && c < 12000; i++) { const k = Math.floor(H.rnd() * sp.count); tmp.fromBufferAttribute(sp, k);
    const ax = Math.abs(tmp.x); if (!(tmp.y > 1.47 && tmp.z > -0.02) && !(ax > 0.2 && tmp.y < 0.92) && !(tmp.y < 0.11)) continue; if (tmp.y > 1.57 && tmp.y < 1.63 && ax > 0.015 && ax < 0.055 && tmp.z > 0.04) continue; c++;     // face (not the eyelids), hands, feet
    nrm.fromBufferAttribute(sn, k); const rest = tmp.clone().addScaledVector(nrm, -(0.0008 + H.rnd() * 0.004)); const p = VES.at(rest), n2 = VES.at(rest.clone().add(nrm.clone().multiplyScalar(0.01))).sub(p).normalize();
    const t = V(H.rnd() - 0.5, H.rnd() - 0.5, H.rnd() - 0.5); t.addScaledVector(n2, -t.dot(n2)).normalize(); grow(gens, p, t, n2, 0.0025 + H.rnd() * 0.0025, 0); }
  for (const [pos, out, n] of [[VES.layers.arteries.geometry.attributes.position, gens, 7000], [VES.layers.veins.geometry.attributes.position, vgens, 3500]])   // deep tissue
    for (let i = 0; i < n; i++) { tmp.fromBufferAttribute(pos, Math.floor(H.rnd() * pos.count)); if (tmp.y > 1.45 && H.rnd() < 0.8) continue; grow(out, VES.at(tmp.clone()), V(H.rnd() - 0.5, H.rnd() - 0.5, H.rnd() - 0.5).normalize(), null, 0.004 + H.rnd() * 0.003, 0); }
  VES.root.remove(sk); sk.geometry.dispose(); delete VES.layers.skinsrc;
  const mk = (gg, col, op) => { const P = new Float32Array(gg.flat()), g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(P, 3));
    const m = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: col, transparent: true, opacity: op, depthWrite: false })); m.frustumCulled = false; m.userData.count = P.length / 3; VES.root.add(m); return m; };
  const art = mk(gens, 0xe0301e, 0.5), ven = mk(vgens, 0x3a7f88, 0.35);
  const grp = { opacity(o) { art.material.opacity = o; ven.material.opacity = o * 0.7; }, reveal(k) { for (const m of [art, ven]) { m.visible = k > 0.001; m.geometry.setDrawRange(0, Math.floor(clamp(k) * m.userData.count / 2) * 2); } } };
  return grp; })();
// vessel material: wet, a little translucent, arteries brighter red than veins (real colour: oxygenated vs not)
VES.mat.artery.color.set(0xd2231a); VES.mat.vein.color.set(0x2c6470);   // cast colours: arteries red, veins blue-green (owner ref photo)


// =====================================================================================================================
// THE STRAND — all the vessels tied into one: a wet red tube that grows along a path (draw range)
// =====================================================================================================================
const vesselMat = (k = 1) => { const m = new THREE.MeshPhysicalMaterial({ color: 0xb3111b, roughness: 0.32, clearcoat: 0.8, clearcoatRoughness: 0.18, sheen: 0.4, sheenColor: new THREE.Color(0xff6a6a), emissive: new THREE.Color(0x3a0002).multiplyScalar(k) });
  m.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace("#include <color_fragment>", `#include <color_fragment>
    { float v = sin(vUv.x * 900.0 + sin(vUv.y * 6.283) * 3.0) * 0.5 + 0.5; diffuseColor.rgb *= 0.86 + 0.14 * v; }`).replace("void main() {", "varying vec2 vUv2;\nvoid main() {"); };
  m.defines = { USE_UV: "" }; return m; };
function strand(pts, radius, segs, radial = 10, closed = false, mat = vesselMat()) {
  const curve = new THREE.CatmullRomCurve3(pts, closed, "centripetal");
  const g = new THREE.TubeGeometry(curve, segs, radius, radial, closed); const m = new THREE.Mesh(g, mat); m.castShadow = true; m.frustumCulled = false;
  m.userData = { segs, radial, curve }; m.grow = (k) => { m.visible = k > 0.001; g.setDrawRange(0, Math.floor(clamp(k) * segs) * radial * 6); }; return m; }

// the tied vessels: one hair-thin vessel wound into a loose ball, like a ball of red thread (radius 2 mm)
const COILC = V(0.55, 0, FZ(50));
const coilPts = []; H.reseed(11);
for (let w = 0; w < 46; w++) { const ax = V(H.rnd() - 0.5, H.rnd() - 0.5, H.rnd() - 0.5).normalize(), u = V(0, 1, 0).cross(ax).normalize(), v2 = ax.clone().cross(u); const R = 0.085 + H.rnd() * 0.03, ph = H.rnd() * 6.28;
  for (let k = 0; k < 22; k++) { const a = ph + k / 22 * 6.283; const p = u.clone().multiplyScalar(Math.cos(a) * R).addScaledVector(v2, Math.sin(a) * R); coilPts.push(V(COILC.x + p.x, 0.075 + p.y * 0.75, COILC.z + p.z)); } }
const COIL = strand(coilPts, 0.0018, 9000, 5); scene.add(COIL);
const KNOTS = new THREE.Group();
// the lead: from the coil to the goal line, then the whole field (yard 0 → yard 100); thick enough to read from the sky
const leadPts = [COILC.clone().setY(0.012), V(0.6, 0.004, FZ(48)), V(0.5, 0.004, FZ(0))]; const LEAD = strand(leadPts, 0.0018, 300, 5); scene.add(LEAD);
const fieldPts = []; for (let i = 0; i <= 50; i++) fieldPts.push(V(0.5 + 0.25 * Math.sin(i * 0.9), 0.06, FZ(i * 2)));
const FSTR = strand(fieldPts, 0.05, 900, 6, false, vesselMat(5)); scene.add(FSTR);
const skyPts = []; for (let i = 0; i <= 120; i++) { const k = i / 120, a = 1.2 + k * 11; const r = lerp(2.4, 0.62, Math.pow(k, 0.7)); skyPts.push(V(-0.45 + Math.cos(a) * r, lerp(8, 0.9, Math.pow(k, 0.85)), FZ(50) + Math.sin(a) * r)); }
const SKYSTR = strand(skyPts, 0.012, 1200, 6, false, vesselMat(3)); scene.add(SKYSTR);

// =====================================================================================================================
// SET 2 — the capillary (scale: 1 µm = 1 mm), far from the field
// =====================================================================================================================
const MICRO = new THREE.Group(); MICRO.position.set(0, -500, 0); scene.add(MICRO);
const UM = 0.001;
// capillary: inner Ø 8 µm, wall of thin endothelial cells (outlines + nuclei), seen through
const capMat = new THREE.MeshPhysicalMaterial({ color: 0xf2b8a8, roughness: 0.35, transmission: 0.0, transparent: true, opacity: 0.38, clearcoat: 0.6, side: THREE.DoubleSide, depthWrite: false });
capMat.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace("#include <color_fragment>", `#include <color_fragment>
  { vec2 q = vUv * vec2(26.0, 3.0); vec2 i = floor(q), f = fract(q); float md = 9.0, md2 = 9.0; vec2 cn;
    for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 g = vec2(float(x), float(y)); vec2 o = fract(sin(vec2(dot(i + g, vec2(127.1, 311.7)), dot(i + g, vec2(269.5, 183.3)))) * 43758.5); vec2 r = g + o - f; float d = dot(r, r); if (d < md) { md2 = md; md = d; cn = r; } else if (d < md2) md2 = d; }
    float edge = 1.0 - smoothstep(0.0, 0.06, md2 - md); float nuc = 1.0 - smoothstep(0.02, 0.045, length(cn * vec2(1.0, 2.2)));
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.75, 0.32, 0.34), edge * 0.8); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.45, 0.22, 0.42), nuc * 0.85); diffuseColor.a = clamp(diffuseColor.a + edge * 0.35 + nuc * 0.45, 0.0, 1.0); }`); };
capMat.defines = { USE_UV: "" };
const CAPLEN = 120;
const cap = new THREE.Mesh(new THREE.CylinderGeometry(4.6 * UM, 4.6 * UM, CAPLEN * UM, 48, 40, true), capMat); cap.rotation.z = Math.PI / 2; MICRO.add(cap);
// red blood cells: the real biconcave disc (Evans & Fung 1972: R 3.91 µm, h = √(1−ρ²)(0.81 + 7.83ρ² − 4.39ρ⁴)/2),
// squeezed to ~6.5 µm and cupped like a parachute, the way they really pass a capillary
const rbcPts = []; for (let i = 0; i <= 40; i++) { const rho = Math.sin(i / 40 * Math.PI / 2); const h = Math.sqrt(Math.max(0, 1 - rho * rho)) * (0.81 + 7.83 * rho * rho - 4.39 * rho ** 4) / 2 * 0.5; rbcPts.push(new THREE.Vector2(rho * 3.91 * UM, h * UM)); }
const rbcProfile = [...rbcPts.slice().reverse().map((v) => new THREE.Vector2(v.x, -v.y)), ...rbcPts.slice(1)];
const rbcGeo = new THREE.LatheGeometry(rbcProfile.map((v) => new THREE.Vector2(Math.max(v.x, 1e-6), v.y)), 48);
{ const pos = rbcGeo.attributes.position; for (let i = 0; i < pos.count; i++) { const x = pos.getX(i), z = pos.getZ(i), r2 = (x * x + z * z) / (3.91 * UM) ** 2; pos.setXYZ(i, x * 0.85, pos.getY(i) - r2 * 1.3 * UM, z * 0.85); } rbcGeo.computeVertexNormals(); }
const rbcMat = new THREE.MeshPhysicalMaterial({ color: 0xb4121a, roughness: 0.45, clearcoat: 0.4, sheen: 0.6, sheenColor: new THREE.Color(0xff5a4a), emissive: new THREE.Color(0x200000) });
const NRBC = 14, RBC = [];
for (let i = 0; i < NRBC; i++) { const m = new THREE.Mesh(rbcGeo, rbcMat); m.rotation.z = -Math.PI / 2; MICRO.add(m); RBC.push(m); }
// plasma glints + a few platelets
// the hair, for scale: Ø 70 µm, cuticle scales; lies just behind the capillary
const hairMat = new THREE.MeshPhysicalMaterial({ color: 0x3a2618, roughness: 0.38, clearcoat: 0.7, clearcoatRoughness: 0.25 });
hairMat.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace("#include <color_fragment>", `#include <color_fragment>
  { float y = vUv.y * 140.0 + sin(vUv.x * 6.283 * 3.0) * 0.4; float sc = fract(y); diffuseColor.rgb *= 0.75 + 0.35 * smoothstep(0.0, 0.85, sc) - 0.25 * smoothstep(0.92, 1.0, sc); }`); };
hairMat.defines = { USE_UV: "" };
const hair = new THREE.Mesh(new THREE.CylinderGeometry(35 * UM, 35 * UM, CAPLEN * UM * 1.4, 96, 1, true), hairMat); hair.rotation.z = Math.PI / 2; hair.position.set(0, -60 * UM, -30 * UM); MICRO.add(hair);
// tissue around: soft pink cells out of focus
const tissue = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1, 1, 10, 1), new THREE.MeshStandardMaterial({ color: 0xd9a49a, roughness: 0.5, transparent: true, opacity: 0.35, depthWrite: false }), 90);
{ const m4 = new THREE.Matrix4(); H.reseed(4); for (let i = 0; i < 90; i++) { const a = H.rnd() * 6.283, r = (16 + H.rnd() * 80) * UM; const p = V((H.rnd() - 0.5) * 200 * UM, Math.sin(a) * r, Math.cos(a) * r - 40 * UM); p.z = -90 * UM - H.rnd() * 160 * UM; const sc = (1.2 + H.rnd() * 2.5) * UM; m4.compose(p, new THREE.Quaternion().setFromEuler(new THREE.Euler(H.rnd() * 3, H.rnd() * 3, H.rnd() * 3)), V(sc, (150 + H.rnd() * 200) * UM, sc)); tissue.setMatrixAt(i, m4); } } MICRO.add(tissue);
const microLight = new THREE.PointLight(0xffe6dc, 0.0, 0, 2); MICRO.add(microLight); tissue.visible = false;
// THE ZOOM: a small artery (Ø 120 µm) that splits again and again (each child ~0.79 × the radius, Murray's law) down to a
// capillary (Ø 8 µm) that becomes the hero capillary. The camera rides down the main path; side branches split too.
const ZPATH = []; const ZOOM = new THREE.Group(); MICRO.add(ZOOM);
{ H.reseed(57); const zMat = new THREE.MeshPhysicalMaterial({ color: 0xc8202a, roughness: 0.35, clearcoat: 0.6, sheen: 0.4, sheenColor: new THREE.Color(0xff8070), emissive: new THREE.Color(0x220003) });
  const CAMDIR = V(0.25, 0.35, 1).normalize();                              // the zoom camera's side: branches never grow toward it
  const JOINT = new THREE.SphereGeometry(1, 12, 8);   // rounded joints where a vessel splits
  const tubeTo = (a, b, r0, r1) => { const mid = a.clone().lerp(b, 0.5).add(V(H.rnd() - 0.5, H.rnd() - 0.5, H.rnd() - 0.5).multiplyScalar(a.distanceTo(b) * 0.16)); const c = new THREE.CatmullRomCurve3([a, mid, b]);
    const g = new THREE.TubeGeometry(c, 10, 1, 8); const pos = g.attributes.position, nor = g.attributes.normal; const pts = c.getSpacedPoints(10);
    for (let i = 0; i < pos.count; i++) { const seg = Math.floor(i / 9), q = pts[Math.min(10, seg)], r = lerp(r0, r1, seg / 10); pos.setXYZ(i, q.x + nor.getX(i) * r, q.y + nor.getY(i) * r, q.z + nor.getZ(i) * r); }
    g.computeVertexNormals(); const m = new THREE.Mesh(g, zMat); ZOOM.add(m); for (const [pp, rr] of [[a, r0], [b, r1]]) { const sp = new THREE.Mesh(JOINT, zMat); sp.position.copy(pp); sp.scale.setScalar(rr * 1.02); ZOOM.add(sp); } return c; };
  const away = (d) => { const k = d.dot(CAMDIR); if (k > 0) d.addScaledVector(CAMDIR, -k * 1.3); return d.normalize(); };
  // a vessel of radius r is ~20 r long, then splits in two (Murray's law: children ≈ 0.79 r); stop at capillary size
  const side = (p, d, r, lvl) => { if (lvl <= 0 || r < 3 * UM) return; const q = p.clone().addScaledVector(d, r * (18 + H.rnd() * 8)); tubeTo(p, q, r, r * 0.9);
    for (let k = 0; k < 2; k++) side(q, away(d.clone().add(V(H.rnd() - 0.5, H.rnd() - 0.5, H.rnd() - 0.5).multiplyScalar(1.5))), r * 0.79, lvl - 1); };
  // the main path: from a Ø 120 µm artery, each split the camera follows the branch that leads to the hero capillary
  // radii 60 → 4.6 µm (11 splits); each segment's length ∝ its radius, scaled so the path ends exactly at the hero capillary
  const start = V(-2200, 1300, -700).multiplyScalar(UM), end = V(-60, 0, 0).multiplyScalar(UM), RS = []; for (let r = 60 * UM; r > 4.4 * UM; r *= 0.79) RS.push(Math.max(4.6 * UM, r));
  const tot = RS.reduce((a, b) => a + b, 0), D = end.clone().sub(start); let p = start.clone(); ZPATH.push([p.clone(), RS[0]]); let acc = 0;
  RS.forEach((r, n) => { acc += r; const last = n === RS.length - 1; const q = last ? end.clone() : start.clone().addScaledVector(D, acc / tot).add(V(H.rnd() - 0.5, H.rnd() - 0.5, H.rnd() - 0.5).multiplyScalar(r * 6));
    const r1 = RS[Math.min(RS.length - 1, n + 1)]; tubeTo(p, q, r, r1);
    if (!last) for (let k = 0; k < (n < 6 ? 2 : 1); k++) side(q, away(D.clone().normalize().add(V(H.rnd() - 0.5, H.rnd() - 0.5, H.rnd() - 0.5).multiplyScalar(2.4))), r1 * 0.95, 7);
    p = q; ZPATH.push([p.clone(), r1]); }); }
const ZCURVE = new THREE.CatmullRomCurve3(ZPATH.map((z) => z[0])); const zRad = (u) => { const f = u * (ZPATH.length - 1), i = Math.min(ZPATH.length - 2, Math.floor(f)); return lerp(ZPATH[i][1], ZPATH[i + 1][1], f - i); };
const SCALEBAR = hudEl("scalebar", `<div style="display:flex;flex-direction:column;align-items:center;gap:10px"><div id="sbBar" style="height:8px;background:#fff;border-radius:4px;box-shadow:0 2px 10px rgba(0,0,0,.6)"></div><div id="sbTxt" style="font:800 40px M;color:#fff;letter-spacing:.08em;text-shadow:0 3px 12px rgba(0,0,0,.8)"></div></div>`, { left: "0px", width: H.W + "px", top: "1560px" });
function scaleBar(t, a, b, worldPerPx) {            // a "nice" length (1 mm, 500 µm, 100 µm …) drawn ~250 px wide
  const k = win(t, a, b, 0.25, 0.25); if (k <= 0) return; const um = worldPerPx * 250 / UM; const nice = [2000, 1000, 500, 200, 100, 50, 20, 10, 5].find((v) => v <= um) || 5;
  hudShow("scalebar", k); H.$("sbBar").style.width = `${Math.round(nice / um * 250)}px`; H.$("sbTxt").textContent = nice >= 1000 ? `${nice / 1000} mm` : `${nice} µm`; }
// the capillary bed behind (from corrosion-cast / intravital studies: capillaries Ø 5–8 µm form a tight MESH, ~15–50 µm
// apart, fed by an arteriole and drained by a venule): a jittered lattice, mostly parallel (like along muscle fibres) with
// cross-links, between an arteriole (Ø 22 µm, bright red) and a venule (Ø 30 µm, dark red). Out of focus behind the hero.
{ H.reseed(33); const Z = -150 * UM, NX = 26, NY = 15, SX = 28 * UM, SY = 24 * UM, X0 = -NX / 2 * SX, Y0 = -NY / 2 * SY;
  const node = []; for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) node.push(V(X0 + (i + (H.rnd() - 0.5) * 0.6) * SX, Y0 + (j + (H.rnd() - 0.5) * 0.5) * SY, Z + (H.rnd() - 0.5) * 30 * UM));
  const N = (i, j) => node[j * NX + i], edges = [];
  for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { if (i < NX - 1) edges.push([N(i, j), N(i + 1, j), 3.2]); if (j < NY - 1 && H.rnd() < 0.45) edges.push([N(i, j), N(i + (H.rnd() < 0.5 ? 0 : 1) * (i < NX - 1 ? 1 : 0), j + 1), 2.8]); }
  const art = [], ven = []; for (let i = 0; i <= NX; i++) { art.push(V(X0 + (i - 0.5) * SX, Y0 + NY * SY + 8 * UM * Math.sin(i * 0.7), Z)); ven.push(V(X0 + (i - 0.5) * SX, Y0 - SY + 10 * UM * Math.sin(i * 0.5 + 1), Z)); }
  for (let i = 0; i < NX; i += 3) { edges.push([art[i], N(i, NY - 1), 4.5]); edges.push([ven[i + 1], N(Math.min(NX - 1, i + 1), 0), 5]); }
  // organic: each link bends (2 jittered midpoints), joints rounded with spheres
  const segs = [], joints = []; for (const [a, b, r] of edges) { const m1 = a.clone().lerp(b, 0.33).add(V((H.rnd() - 0.5) * 6, (H.rnd() - 0.5) * 6, (H.rnd() - 0.5) * 6).multiplyScalar(UM)), m2 = a.clone().lerp(b, 0.66).add(V((H.rnd() - 0.5) * 6, (H.rnd() - 0.5) * 6, (H.rnd() - 0.5) * 6).multiplyScalar(UM));
    for (const [p0, p1] of [[a, m1], [m1, m2], [m2, b]]) segs.push([p0, p1, r]); joints.push([m1, r], [m2, r], [a, r], [b, r]); }
  edges.length = 0; edges.push(...segs);
  const cyl = new THREE.CylinderGeometry(1, 1, 1, 10, 1, true); cyl.translate(0, 0.5, 0);
  const capM = new THREE.MeshPhysicalMaterial({ color: 0xb02a30, roughness: 0.4, clearcoat: 0.5, emissive: new THREE.Color(0x200003) });
  const inst = new THREE.InstancedMesh(cyl, capM, edges.length); const m4 = new THREE.Matrix4(), q = new THREE.Quaternion();
  edges.forEach(([a, b, r], k) => { const d = b.clone().sub(a); q.setFromUnitVectors(V(0, 1, 0), d.clone().normalize()); m4.compose(a, q, V(r * UM, d.length(), r * UM)); inst.setMatrixAt(k, m4); }); MICRO.add(inst);
  const js = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 8), capM, joints.length); joints.forEach(([p, r], k) => { m4.compose(p, q.identity(), V(r * UM, r * UM, r * UM)); js.setMatrixAt(k, m4); }); MICRO.add(js);
  const tube = (pts, r, col) => MICRO.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 120, r * UM, 16), new THREE.MeshPhysicalMaterial({ color: col, roughness: 0.35, clearcoat: 0.6, emissive: new THREE.Color(col).multiplyScalar(0.12) })));
  tube(art, 11, 0xc0141c); tube(ven, 15, 0x5a1020); }

// =====================================================================================================================
// SET 3 — the real places: New York and the Grand Canyon (satellite imagery on real elevation). Units: km.
// =====================================================================================================================
async function demHeights(url, n) {
  const im = await new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.src = url; });
  const c = document.createElement("canvas"); c.width = n; c.height = n; const g = c.getContext("2d"); g.drawImage(im, 0, 0, n, n);
  const d = g.getImageData(0, 0, n, n).data, hgt = new Float32Array(n * n);
  for (let i = 0; i < n * n; i++) hgt[i] = (d[i * 4] * 256 + d[i * 4 + 1] + d[i * 4 + 2] / 256 - 32768) / 1000; return hgt;
}
async function place3d(name, exag, seg) {
  const [w, e, s, n] = (await (await fetch(`geo/${name}.txt`)).text()).trim().split(/\s+/).map(Number);
  const lat0 = (s + n) / 2, kx = 111.32 * Math.cos(lat0 * D2R), ky = 110.57, Wk = (e - w) * kx, Hk = (n - s) * ky;
  const hg = await demHeights(`geo/${name}_dem.png`, seg + 1);
  const g = new THREE.PlaneGeometry(Wk, Hk, seg, seg); g.rotateX(-Math.PI / 2);
  const pos = g.attributes.position; let mn = 1e9; for (let i = 0; i < hg.length; i++) mn = Math.min(mn, hg[i]);
  for (let i = 0; i < pos.count; i++) pos.setY(i, Math.max(0, hg[i] - Math.max(0, mn)) * exag);
  g.computeVertexNormals();
  const map = tex(`geo/${name}_img.jpg`, true); map.wrapS = map.wrapT = THREE.ClampToEdgeWrapping;
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map, roughness: 0.95, metalness: 0 })); m.receiveShadow = true; m.castShadow = true;
  const grp = new THREE.Group(); grp.add(m); grp.visible = false; scene.add(grp);
  // lon/lat → local km (x east, z south), height sampled from the DEM
  const hAt = (x, z) => { const u = clamp((x / Wk) + 0.5), v = clamp((z / Hk) + 0.5); const i = Math.round(v * seg) * (seg + 1) + Math.round(u * seg); return Math.max(0, hg[i] - Math.max(0, mn)) * exag; };
  const ll = (lon, lat) => { const x = (lon - (w + e) / 2) * kx, z = -(lat - lat0) * ky; return V(x, hAt(x, z), z); };
  return { grp, Wk, Hk, ll, hAt };
}
const NYC = await place3d("nyc", 1.0, 256); NYC.grp.position.set(0, -2000, 0);
const GC = await place3d("gc", 1.25, 512); GC.grp.position.set(0, -3000, 0);
const hazeMat = new THREE.MeshBasicMaterial({ color: 0xbcd3ea, transparent: true, opacity: 0.0, depthWrite: false, fog: false });
// the strand over New York: rises from Midtown, heads west across the Hudson
const NYP = NYC.ll(-73.985, 40.758), nyPts = [NYP.clone().setY(0.0), NYP.clone().add(V(0, 0.35, 0)), NYP.clone().add(V(-2, 0.6, 0.3)), NYP.clone().add(V(-9, 0.9, 1.2)), NYP.clone().add(V(-30, 1.4, 3))];
const NYSTR = strand(nyPts, 0.03, 300, 10, false, vesselMat(3)); NYC.grp.add(NYSTR);
const NYPIN = new THREE.Mesh(new THREE.SphereGeometry(0.06, 24, 16), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xff2a2a).multiplyScalar(3), toneMapped: false })); NYPIN.position.copy(NYP); NYC.grp.add(NYPIN);
// across the Grand Canyon: from the east, over the South Rim / river / North Rim, on to the west — hung 250 m above the rims
const gcPts = []; for (let i = 0; i <= 40; i++) { const lon = -111.86 - i / 40 * 0.58, lat = 36.02 + 0.1 * Math.sin(i / 40 * Math.PI) + 0.02 * Math.sin(i * 0.7); const p = GC.ll(lon, lat); gcPts.push(p.setY(Math.max(p.y, 2.25 * 1.25) + 0.25 + 0.06 * Math.sin(i * 0.9))); }
const GCSTR = strand(gcPts, 0.045, 600, 10, false, vesselMat(3)); GC.grp.add(GCSTR);

// =====================================================================================================================
// SET 4 — the Earth (real Sentinel-2 mosaic), the strand wrapped round it
// =====================================================================================================================
const EARTH = new THREE.Group(); EARTH.position.set(0, 3000, 0); scene.add(EARTH);
const ER = 1;                                                             // Earth radius = 1 unit (6,371 km)
const earthMat = new THREE.MeshStandardMaterial({ map: tex("geo/earth_s2_8k.jpg", true), normalMap: tex("kit/models/planets/earth_normal_2048.jpg"), normalScale: new THREE.Vector2(0.9, 0.9), roughnessMap: tex("kit/models/planets/earth_specular_2048.jpg"), roughness: 1, metalness: 0 });
earthMat.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace("#include <roughnessmap_fragment>", `float roughnessFactor = roughness; { vec4 tr = texture2D(roughnessMap, vRoughnessMapUv); roughnessFactor = mix(0.95, 0.55, tr.r); }`).replace("#include <map_fragment>", `#include <map_fragment>
 { float w = texture2D(roughnessMap, vRoughnessMapUv).r; diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.25, 1.55, 2.1) + vec3(0.0, 0.015, 0.04), w); }`); };
{ const mp = earthMat.map; mp.wrapS = THREE.RepeatWrapping; mp.wrapT = THREE.ClampToEdgeWrapping; }
const earth = new THREE.Mesh(new THREE.SphereGeometry(ER, 160, 100), earthMat); EARTH.add(earth);
const cloudMat = new THREE.MeshStandardMaterial({ color: 0xffffff, alphaMap: tex("geo/clouds.jpg"), transparent: true, opacity: 0.55, depthWrite: false, roughness: 1 });
const clouds = new THREE.Mesh(new THREE.SphereGeometry(ER * 1.006, 128, 80), cloudMat); EARTH.add(clouds);
const atmo = new THREE.Mesh(new THREE.SphereGeometry(ER * 1.035, 96, 64), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.BackSide, blending: THREE.AdditiveBlending, uniforms: { sun: { value: V(1, 0.3, 1).normalize() } },
  vertexShader: `varying vec3 vN, vW; void main(){ vN = normalize(mat3(modelMatrix) * normal); vW = (modelMatrix * vec4(position,1.0)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0); }`,
  fragmentShader: `uniform vec3 sun; varying vec3 vN, vW; void main(){ vec3 v = normalize(cameraPosition - vW); float f = pow(1.0 - abs(dot(-vN, v)), 3.5); float d = 0.35 + 0.65 * smoothstep(-0.3, 0.4, dot(-vN, sun)); gl_FragColor = vec4(vec3(0.35, 0.6, 1.0) * f * 1.6 * d, f); }` }));
EARTH.add(atmo);
// stars
const starTex = H.canvasTex(4096, 2048, (g, w, h) => { g.fillStyle = "#000"; g.fillRect(0, 0, w, h); for (let i = 0; i < 9000; i++) { const b = Math.pow(Math.random(), 6); g.fillStyle = `rgba(${200 + b * 55},${210 + b * 45},255,${0.25 + b * 0.75})`; const r = 0.5 + b * 1.6; g.beginPath(); g.arc(Math.random() * w, Math.random() * h, r, 0, 6.283); g.fill(); } });
const spaceMat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { map: { value: starTex } },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: `uniform sampler2D map; varying vec2 vUv; void main(){ gl_FragColor = vec4(texture2D(map, vUv * vec2(2.0, 1.0)).rgb * 0.9, 1.0); }` });
// lon/lat → point on the globe (three.js sphere UVs: u = 0 at lon −180, the texture is equirectangular)
const LL = (lat, lon, alt = 0) => { const p = (90 - lat) * D2R, l = (lon + 180) * D2R, r = ER * (1 + alt); return V(-r * Math.sin(p) * Math.cos(l), r * Math.cos(p), r * Math.sin(p) * Math.sin(l)); };
// the route (as the reference): New York → Grand Canyon → across the Pacific → Japan → Asia → Europe → the Atlantic → New York
const WP = [["New York", 40.71, -74.0], ["Grand Canyon", 36.1, -112.1], ["", 34.0, -118.3], ["Pacific", 33, -160], ["", 34, 170], ["Japan", 35.7, 139.7], ["", 39.9, 116.4], ["Asia", 45, 85], ["", 50, 55], ["", 55.75, 37.6], ["Europe", 50.1, 14.4], ["", 48.85, 2.35], ["", 47, -30], ["New York", 40.71, -74.0]];
function routePts(alt, latOff = 0, n = 12) { const pts = [], marks = {};
  for (let i = 0; i < WP.length - 1; i++) { const a = LL(WP[i][1] + latOff, WP[i][2]).normalize(), b = LL(WP[i + 1][1] + latOff, WP[i + 1][2]).normalize(); if (WP[i][0]) marks[WP[i][0]] = pts.length;
    const ang = a.angleTo(b), m = Math.max(2, Math.ceil(ang / 0.035));
    for (let k = 0; k < m; k++) { const q = new THREE.Quaternion().setFromUnitVectors(a, b); const qq = new THREE.Quaternion().slerp(q, k / m); pts.push(a.clone().applyQuaternion(qq).multiplyScalar(ER * (1 + alt))); } }
  pts.push(LL(WP[0][1] + latOff, WP[0][2], alt)); return { pts, marks }; }
const LOOPS = [];
{ const r = routePts(0.005, 0); const m = strand(r.pts, 0.0016, 2400, 6, false, vesselMat(6)); EARTH.add(m); m.userData.marks = Object.fromEntries(Object.entries(r.marks).map(([k, v]) => [k, v / (r.pts.length - 1)])); LOOPS.push(m); }
for (let i = 0; i < 3; i++) { const pts = []; for (let k = 0; k <= 360; k += 2) { const lon = -30 + k; pts.push(LL(1.4 * (i - 1) * Math.sin((k + i * 40) * D2R * 2) + 0.6 * (i - 1), lon, 0.004 + 0.0025 * i)); }
  const m = strand(pts, 0.0026, 2400, 6, false, vesselMat(9)); EARTH.add(m); LOOPS.push(m); }
const loopHead = (i, k) => LOOPS[i].userData.curve.getPointAt(clamp(k, 0, 1));
const HEAD = new THREE.Mesh(new THREE.SphereGeometry(0.0055, 16, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xff3a2a).multiplyScalar(2.2), toneMapped: false })); EARTH.add(HEAD);
const NYMARK = new THREE.Mesh(new THREE.SphereGeometry(0.005, 16, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffe0d0).multiplyScalar(2), toneMapped: false })); NYMARK.position.copy(LL(40.71, -74.0, 0.002)); EARTH.add(NYMARK);
const toWorld = (v) => EARTH.localToWorld(v.clone());
/** a camera that looks at a point on the globe from a height (in Earth radii) and a tilt */
function globeCam(lat, lon, h, tilt = 0, fov = 40, side = 0) { const p = LL(lat, lon, 0), up = p.clone().normalize(); const north = V(0, 1, 0).sub(up.clone().multiplyScalar(up.y)).normalize(); const east = north.clone().cross(up).normalize();
  const eye = p.clone().addScaledVector(up, h).addScaledVector(north, -h * tilt).addScaledVector(east, h * side); return [toWorld(eye), toWorld(p), fov]; }
function setUp(v) { H.cam.up.copy(v); }

// =====================================================================================================================
// HUD
// =====================================================================================================================
const BIG = (id, top) => hudEl(id, `<div style="width:${H.W}px;text-align:center"><div id="${id}n" style="font:900 150px/0.9 D;font-stretch:112%;color:#fff;text-shadow:0 8px 30px rgba(0,0,40,.55)"></div><div id="${id}s" style="font:800 38px D;color:#ffe08a;letter-spacing:.1em;margin-top:10px;text-shadow:0 4px 18px rgba(0,0,40,.7)"></div></div>`, { left: "0px", top: `${top}px` });
BIG("big", 180);
const bigShow = (id, t, a, b, n, s, col = "#fff") => { const k = win(t, a, b, 0.25, 0.3); if (k <= 0) return; hudShow(id, k, { transform: `scale(${lerp(1.2, 1, out(prog(t, a, a + 0.35)))})` }); H.$(id + "n").textContent = n; H.$(id + "s").textContent = s; H.$(id + "n").style.color = col; H.$(id + "n").style.fontSize = n.length > 9 ? "96px" : n.length > 6 ? "120px" : "150px"; };
H.callouts({ cap: ["Capillary", "#ff5a5a", "5–10 µm wide"], hair: ["A human hair", "#e8c27a", "≈ 70 µm wide"], rbc: ["Red blood cell", "#ff8a7a", "7.5 µm, one at a time"] });
const PLACE = hudEl("place", `<div id="placeT" style="font:900 74px/1 D;color:#fff;letter-spacing:.06em;text-transform:uppercase;text-shadow:0 6px 24px rgba(0,0,0,.7)"></div><div id="placeS" style="font:700 30px M;color:#ffb3a8;letter-spacing:.2em;margin-top:8px;text-transform:uppercase"></div>`, { left: "0px", width: H.W + "px", textAlign: "center", top: "300px" });
const placeShow = (t, a, b, txt, sub = "") => { const k = win(t, a, b, 0.25, 0.25); if (k <= 0) return; hudShow("place", k, { transform: `translateY(${(1 - out(prog(t, a, a + 0.4))) * 20}px)` }); H.$("placeT").textContent = txt; H.$("placeS").textContent = sub; };

// =====================================================================================================================
// SHOTS
// =====================================================================================================================
const show = (which) => { FIELD.visible = which === "field"; MICRO.visible = which === "micro"; NYC.grp.visible = which === "nyc"; GC.grp.visible = which === "gc"; EARTH.visible = which === "earth";
  const people = which === "field" || which === "body"; MAN.root.visible = people && which === "field"; VES.root.visible = people;
  COIL.visible = KNOTS.visible = LEAD.visible = FSTR.visible = which === "field"; SKYSTR.visible = false; };
function spaceLight() { H.backdrop.material = spaceMat; H.backdrop.scale.setScalar(4); scene.fog = null; H.key.color.set(0xfff6ec); H.key.intensity = 3.2; H.hemi.intensity = 0.06; H.envK.value = 0.12; H.rimA.intensity = 0; H.rimB.intensity = 0; }
function studioDark() { const bu = studioBack.uniforms; bu.top.value.set(0x1a1f27); bu.bot.value.set(0x07080a); bu.hl.value.set(0x2a3442); H.backdrop.material = studioBack; H.backdrop.scale.setScalar(1); scene.fog = null; H.key.color.set(0xfff1e2); H.key.intensity = 2.4; H.key.position.set(3, 6, 5); H.key.target.position.set(0, 1, 0); H.hemi.intensity = 0.3; H.envK.value = 0.25; H.rimA.intensity = 0.7; H.rimB.intensity = 0.9; }
function mapLight(grp) { H.backdrop.material = skyMat; H.backdrop.scale.setScalar(30); H.key.color.set(0xfff0dc); H.key.intensity = 3.2; H.key.position.copy(grp.position).add(V(-30, 40, 20)); H.key.target.position.copy(grp.position); H.hemi.intensity = 0.7; H.hemi.color.set(0xcfe1ff); H.hemi.groundColor.set(0x6b5a48); H.envK.value = 0.05; H.rimA.intensity = 0; H.rimB.intensity = 0;
  Object.assign(H.key.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, near: 1, far: 140 }); H.key.shadow.camera.updateProjectionMatrix(); H.key.shadow.normalBias = 0.05;
  scene.fog = new THREE.FogExp2(0xb9cde3, 0.012); }
const tEnd = () => at("end");

H.frame("", async (t) => {
  camRange(0.05, 900); setUp(V(0, 1, 0)); skyMat.uniforms.k.value = 1; H.grade.uniforms.uVig.value = 0.32;
  VES.extra.uBeat.value = Math.pow(Math.max(0, Math.sin(t * 7.3)), 6); VES.pulse(0, 0, 0); MAN.xray(0);
  CAPS.reveal(1); CAPS.opacity(0.5); VES.root.scale.setScalar(VS); VES.root.rotation.set(0, 0, 0); MAN.root.rotation.set(0, 0, 0); MAN.setPose({}); VES.setPose(RELAX);   // pose reset EVERY frame (shards render out of order)
  COIL.grow(0); LEAD.grow(0); FSTR.grow(0); SKYSTR.grow(0); LOOPS.forEach((m) => m.grow(0)); EARTH.rotation.set(0, 0, 0); KNOTS.visible = false; HEAD.visible = false;
  const c = V(0, 1.0, FZ(50)), M0 = V(-0.45, 0, FZ(50));

  // ---- l1: his blood vessels step out of him, fall into a heap and are tied into one strand
  if (t < at("l2")) { show("field"); fieldLight(); MAN.root.position.copy(M0); CAPS.opacity(0.13);
    const out1 = smooth(prog(t, fr("l1", 0.15), fr("l1", 0.5)));
    MAN.xray(0.62 * win(t, 0.2, fr("l1", 0.55), 0.5, 0.4));
    VES.root.position.set(lerp(M0.x, COILC.x, out1), 0, FZ(50) + 0.03 * Math.sin(out1 * Math.PI));
    const fall = smooth(prog(t, fr("l1", 0.7), at("l2") - 0.1)); VES.root.scale.setScalar(VS * Math.max(0.02, 1 - fall)); VES.root.position.y = 0.07 * fall; VES.root.rotation.y = fall * 5; VES.root.visible = fall < 0.97;   // the vessels wind down into the ball of thread
    COIL.grow(smooth(prog(t, fr("l1", 0.72), at("l2") + 0.2))); KNOTS.visible = t > fr("l1", 0.9);
    MAN.setPose({ ...RELAX, head: [0, -18 * out1 * (1 - fall * 0.3), 0] });
    move(t, 0, fr("l1", 0.45), [c.clone().add(V(-0.3, 0.1, 3.6)), c.clone().add(V(-0.3, 0, 0)), 38], [c.clone().add(V(0.05, 0.0, 4.9)), c.clone().add(V(0.05, -0.15, 0)), 40], 0.6);
    if (t > fr("l1", 0.45)) move(t, fr("l1", 0.45), at("l2"), [c.clone().add(V(0.05, 0.0, 4.9)), c.clone().add(V(0.05, -0.15, 0)), 40], [c.clone().add(V(0.25, -0.1, 4.3)), c.clone().add(V(0.15, -0.3, 0)), 40], 0.6);
    H.bokeh.enabled = true; H.bokeh.uniforms.focus.value = 3.6; H.bokeh.uniforms.aperture.value = 0.004; H.bokeh.uniforms.maxblur.value = 0.012; }
  // ---- l2: "about this long" — the strand runs goal line to goal line; the camera climbs to see the whole field
  else if (t < at("l3")) { show("field"); fieldLight(); MAN.root.position.copy(M0); VES.root.visible = false; COIL.grow(1); KNOTS.visible = true;
    LEAD.grow(prog(t, at("l2"), at("l2") + 1.2)); FSTR.grow(ease(prog(t, at("l2") + 0.5, fr("l2", 0.75))));
    MAN.setPose({ ...RELAX, head: [-10, 25 * smooth(prog(t, at("l2"), at("l2") + 1)), 0] });
    const k = ease(prog(t, at("l2") + 0.2, fr("l2", 0.85)));
    const p = c.clone().add(V(0.4, 0.2, 3.0)).lerp(V(0.5, 128, FZ(50) + 6), k), tg = c.clone().lerp(V(0.5, 0, FZ(50)), Math.min(1, k * 1.6));
    look(p, tg, lerp(36, 44, k)); scene.fog.density = 0.0065 * clamp(1 - p.y / 25);
    bigShow("big", t, fr("l2", 0.55), at("l3"), "≈ 100 m", "A FOOTBALL FIELD", "#ffffff"); }
  // ---- l3: billions of tiny vessels through every part: the vessel body on its own, beating; push in to the hand
  else if (t < at("l4")) { show("body"); studioDark(); VES.root.position.set(0, 0, 0); VES.root.visible = true;
    VES.root.rotation.y = lerp(-0.5, 0.35, prog(t, at("l3"), at("l4")));
    VES.pulse(lerp(-0.2, 1.9, (t * 0.45) % 1), 0.1, 0.12);
    const k = ease(prog(t, at("l3"), at("l4") - 0.2));
    VES.root.updateMatrixWorld(true); const face = VES.at(V(0, 1.585, 0.06));   // ends on the face, like the cast-face photo (the capillary layer is baked in this pose: never re-pose)
    const A = [V(0, 1.0, 3.6), V(0, 0.95, 0), 36], B = [face.clone().add(V(0.12, 0.0, 0.62)), face.clone().add(V(0, -0.01, 0)), 30];   // ends on the hand and fingers, like the cast photos
    move(t, at("l3"), at("l4"), A, B, 0.3);
    CAPS.reveal(ease(prog(t, at("l3") + 0.2, fr("l3", 0.85))));
    bigShow("big", t, fr("l3", 0.3), at("l4"), "BILLIONS", "≈ 10 BILLION CAPILLARIES", "#ff6a5a"); }
  // ---- l4: the smallest ones: a capillary next to a hair; red cells pass one at a time
  else if (t < at("l5")) { show("micro"); studioDark(); H.backdrop.material = studioBack; scene.fog = null; camRange(0.0005, 50);
    H.key.position.set(0.3, -499.4, 0.4); H.key.target.position.set(0, -500, 0); H.key.intensity = 2.2; H.envK.value = 0.4; H.hemi.intensity = 0.5;
    const MC = MICRO.position;
    RBC.forEach((m, i) => { const x = ((i * 9.5 + (t - at("l4")) * 14) % (NRBC * 9.5)) - NRBC * 9.5 / 2; m.position.set(x * UM, 0, 0); m.rotation.x = i * 0.7 + t * 0.4; });
    H.key.position.set(-0.2, -499.6, 0.5); H.hemi.intensity = 0.9; H.hemi.color.set(0xffd6cc); H.hemi.groundColor.set(0x401014);
    // A: the microscope zoom down the splitting vessel (to fr .32); B: pull back, the hair (to .58); C: close on the cells
    const tz = fr("l4", 0.32), th = fr("l4", 0.58); let d = 40; const zoomNow = t < tz;
    if (t < tz) { // "powers of ten": the camera's distance shrinks exponentially (3 mm → 40 µm) while its target slides down the
      // main path to the capillary, so at every moment a vessel is seen splitting into smaller ones
      const k = ease(prog(t, at("l4") - 0.2, tz)), u = Math.pow(k, 0.55), pos = ZCURVE.getPointAt(Math.min(1, u)), dist = Math.exp(lerp(Math.log(3200), Math.log(40), k)) * UM;
      const off = V(0.25, 0.35, 1).normalize().multiplyScalar(dist); look(MC.clone().add(pos).add(off), MC.clone().add(pos), 42); d = dist / UM;
      scaleBar(t, at("l4") - 0.2, tz, 2 * Math.tan(21 * D2R) * off.length() / H.HH); }
    else if (t < th) { const k = ease(prog(t, tz, th)); d = lerp(40, 190, k); look(MC.clone().add(V(-10 * UM, lerp(3, -35, k) * UM, d * UM)), MC.clone().add(V(0, lerp(0, -38, k) * UM, 0)), 40); }
    else { const k = ease(prog(t, th, at("l5"))); d = lerp(190, 34, k); look(MC.clone().add(V(lerp(-10, -14, k) * UM, lerp(-35, 8, k) * UM, d * UM)), MC.clone().add(V(lerp(0, 4, k) * UM, lerp(-38, 0, k) * UM, 0)), 40); }
    H.bokeh.enabled = !zoomNow; H.bokeh.uniforms.focus.value = d * UM; H.bokeh.uniforms.aperture.value = 4.0; H.bokeh.uniforms.maxblur.value = 0.01;
    microLight.intensity = 0.0; const bu = studioBack.uniforms; bu.top.value.set(0x3a0c10); bu.bot.value.set(0x0a0204); bu.hl.value.set(0x6a1a1c);
    H.callout("hair", t, tz + 0.4, th, MC.clone().add(V(10 * UM, -60 * UM + 30 * UM, 0)), 760, 1560);
    H.callout("cap", t, tz - 0.2, at("l5"), MC.clone().add(V(-10 * UM, 4.6 * UM, 0)), 300, 520);
    H.callout("rbc", t, fr("l4", 0.6), at("l5"), RBC[5].position.clone().add(MC), 760, 560); }
  // ---- l5: all of them combined … New York: the vessels wind into a ball; then New York from the air, the strand rises
  else if (t < at("l6")) { const tb = fr("l5", 0.4);
    if (t < tb) { show("body"); studioDark(); VES.root.position.set(0, 0, 0); const k = smooth(prog(t, at("l5"), tb)); VES.root.scale.setScalar(VS * lerp(1, 0.15, k)); VES.root.position.y = 0.9 * k; VES.root.rotation.y = k * 6;
      look(V(0, 1.0, 3.4), V(0, 0.95, 0), 36); flash(t, tb, 0.9, 6); }
    else { show("nyc"); mapLight(NYC.grp); const g = NYC.grp.position; NYSTR.grow(ease(prog(t, tb + 0.3, at("l6") + 0.3)));
      const k = ease(prog(t, tb, at("l6") + 0.2)); NYPIN.scale.setScalar(1 + 0.4 * Math.sin(t * 8));
      look(g.clone().add(NYP).add(V(lerp(2, 3.5, k), lerp(6, 3.2, k), lerp(5, 7.5, k))), g.clone().add(NYP).add(V(lerp(0, -1.5, k), 0, 0)), 40);
      placeShow(t, tb + 0.2, at("l6"), "New York", "Start"); } }
  // ---- l6: … all the way to the Grand Canyon: over the USA on the globe, then the strand across the real canyon
  else if (t < at("l7")) { const tb = fr("l6", 0.45);
    if (t < tb) { show("earth"); spaceLight(); H.key.position.set(5, 3002, 6); H.key.target.position.copy(EARTH.position);
      const k = prog(t, at("l6"), tb); LOOPS[0].grow(lerp(0, LOOPS[0].userData.marks["Grand Canyon"], ease(k))); HEAD.visible = true; HEAD.position.copy(loopHead(0, lerp(0, LOOPS[0].userData.marks["Grand Canyon"], ease(k))));
      move(t, at("l6"), tb, globeCam(38, -82, 0.55, 0.6, 40), globeCam(36, -100, 0.6, 0.5, 40), 0); }
    else { show("gc"); mapLight(GC.grp); scene.fog = new THREE.FogExp2(0xc9d6e4, 0.010); const g = GC.grp.position; GCSTR.grow(ease(prog(t, tb, at("l7") + 0.2)));
      const k = ease(prog(t, tb, at("l7") + 0.3)); const f = gcPts[Math.min(40, Math.floor(lerp(4, 30, k)))];
      look(g.clone().add(f).add(V(lerp(6, 1.5, k), 3.2, lerp(9, 7, k))), g.clone().add(f).add(V(-2, -1.2, 0)), 44);
      placeShow(t, tb + 0.2, at("l7"), "Grand Canyon", "≈ 3,500 km"); } }
  // ---- l7: across the Pacific, over Japan, Asia and Europe — the camera chases the strand round the globe
  else if (t < at("l8")) { show("earth"); spaceLight(); const L0 = LOOPS[0], mk = L0.userData.marks;
    const k = lerp(mk["Grand Canyon"], mk["Europe"] + 0.03, prog(t, at("l7"), at("l8") - 0.1)); L0.grow(k); HEAD.visible = true; const hp = loopHead(0, k); HEAD.position.copy(hp);
    const ll = hp.clone().normalize(); const lat = Math.asin(ll.y) / D2R, lon = Math.atan2(ll.z, -ll.x) / D2R - 180;
    const cp = globeCam(lat - 6, lon - 14, 1.25, 0.35, 42); look(cp[0], toWorld(V(0, 0, 0)).lerp(cp[1], 0.85), 42);
    H.key.position.copy(cp[0]).add(V(2, 1, 0)); H.key.target.position.copy(EARTH.position);
    const tx = (m) => lerp(at("l7"), at("l8") - 0.1, (mk[m] - mk["Grand Canyon"]) / (mk["Europe"] + 0.03 - mk["Grand Canyon"]));
    if (t < tx("Japan") - 0.2) placeShow(t, at("l7") + 0.2, tx("Japan") - 0.2, "Pacific Ocean"); else if (t < tx("Asia") - 0.1) placeShow(t, tx("Japan") - 0.2, tx("Asia") - 0.1, "Japan"); else if (t < tx("Europe") - 0.1) placeShow(t, tx("Asia") - 0.1, tx("Europe") - 0.1, "Asia"); else placeShow(t, tx("Europe") - 0.1, at("l8") + 0.1, "Europe"); }
  // ---- l8: … all the way back to the start: the loop closes at New York
  else if (t < at("l9") && t > fr("l8", 0.5)) { show("field"); fieldLight(); MAN.root.position.copy(M0); VES.root.visible = false; COIL.visible = KNOTS.visible = LEAD.visible = FSTR.visible = false;
    SKYSTR.grow(Math.pow(prog(t, fr("l8", 0.5) - 0.2, at("l9") - 0.15), 0.8));
    const k = ease(prog(t, fr("l8", 0.5), at("l9"))); look(c.clone().add(V(lerp(3.0, 2.4, k), 0.6, lerp(7.5, 6.2, k))), c.clone().add(V(-0.4, lerp(3.0, 1.8, k), 0)), 50); flash(t, at("l9") - 0.05, 0.6, 8); }
  else if (t < at("l9")) { show("earth"); spaceLight(); const L0 = LOOPS[0], mk = L0.userData.marks; const k = lerp(mk["Europe"] + 0.03, 1, ease(prog(t, at("l8"), fr("l8", 0.5)))); L0.grow(k); HEAD.visible = k < 1; HEAD.position.copy(loopHead(0, k));
    const cpA = globeCam(42, -20, 1.0, 0.5, 42), cpB = globeCam(38, -62, 1.3, 0.45, 42); move(t, at("l8"), at("l9"), cpA, [cpB[0], toWorld(V(0, 0, 0)).lerp(cpB[1], 0.6), 42], 0);
    H.key.position.copy(H.cam.position).add(V(1.5, 1, 0)); H.key.target.position.copy(EARTH.position); NYMARK.scale.setScalar(1 + 2 * win(t, fr("l8", 0.45), at("l9") + 0.4, 0.1, 0.4));
    if (t > fr("l8", 0.42)) bigShow("big", t, fr("l8", 0.42), fr("l8", 0.5), "1 ×", "AROUND THE WORLD", "#ff6a5a"); }
  // ---- l9: two to four times over: more loops, the camera pulls back into space
  else if (t < at("l10")) { show("earth"); spaceLight(); LOOPS[0].grow(1);
    const kk = prog(t, at("l9") + 0.2, end("l9") + 0.6) * 3; for (let i = 1; i < 4; i++) LOOPS[i].grow(ease(clamp(kk - (i - 1))));
    const n = 1 + Math.min(3, Math.floor(kk + 0.05)); const cA = globeCam(38, -62, 1.3, 0.45, 42); const cB = globeCam(2, -35, 5.6, 0, 34);
    EARTH.rotation.y = 0; move(t, at("l9"), at("l10") + 0.5, [cA[0], toWorld(V(0, 0, 0)).lerp(cA[1], 0.6), 42], [cB[0], toWorld(V(0, 0, 0)), 34], 0);
    H.key.position.copy(H.cam.position).add(V(3, 2, 0)); H.key.target.position.copy(EARTH.position);
    bigShow("big", t, at("l9") + 0.2, at("l10"), n === 4 ? "2–4 ×" : `${n} ×`, "AROUND THE WORLD", "#ff6a5a"); }
  // ---- l10: ≈ 100,000 km — the globe with its loops turns slowly
  else if (t < at("l11")) { show("earth"); spaceLight(); LOOPS.forEach((m) => m.grow(1)); const cB = globeCam(2, -35, 5.6, 0, 34); EARTH.rotation.y = (t - at("l10")) * 0.08;
    look(cB[0], toWorld(V(0, 0, 0)), 34);   // the whole Earth in frame, the wraps round the equator
    H.key.position.copy(H.cam.position).add(V(3, 2, 0)); H.key.target.position.copy(EARTH.position);
    bigShow("big", t, at("l10") + 0.2, at("l11"), "≈ 100,000 km", "EARTH IS 40,075 km AROUND", "#ffffff"); }
  // ---- l11 (soft ending): back on the field, late light; his heart beats, a pulse runs through the vessels inside him; slow rise
  else { show("field"); fieldLight(); H.key.color.set(0xffd7a8); H.key.intensity = 2.6; H.key.position.set(-20, 12, 14); skyMat.uniforms.k.value = 0.92;
    COIL.visible = KNOTS.visible = LEAD.visible = FSTR.visible = false; VES.root.visible = true; MAN.root.position.copy(M0); VES.root.position.copy(M0); CAPS.opacity(lerp(0.2, 0.08, prog(t, at("l11"), at("end"))));
    const xk = 0.6 * win(t, at("l11") + 0.6, 999, 1.2, 0.1); MAN.xray(xk); VES.root.visible = xk > 0.02;
    const beat = Math.pow(Math.max(0, Math.sin((t - at("l11")) * 6.6)), 8); VES.extra.uBeat.value = beat; VES.pulse(lerp(1.35, -0.1, ((t - at("l11")) * 0.55) % 1), 0.1, 0.18 * xk); VES.pulse(lerp(1.35, 1.9, ((t - at("l11")) * 0.55) % 1), 0.08, 0.12 * xk, 1, 2);
    const k = ease(prog(t, at("l11"), at("end") + 1.6));
    look(c.clone().add(V(lerp(-0.2, -0.45, k), lerp(0.3, 2.6, k), lerp(2.6, 7.5, k))), c.clone().add(V(-0.45, lerp(0.25, -0.2, k), 0)), lerp(34, 40, k));
    H.bokeh.enabled = true; H.bokeh.uniforms.focus.value = lerp(2.6, 7.6, k); H.bokeh.uniforms.aperture.value = 0.004; H.bokeh.uniforms.maxblur.value = 0.01;
    H.grade.uniforms.uVig.value = lerp(0.32, 0.5, k);
    bigShow("big", t, at("l11") + 0.4, fr("l11", 0.55), "♥", "EVERY BEAT", "#ff6a5a"); }
});
await H.ready();
