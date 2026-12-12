
// =====================================================================================================================
// INSIDE THE SKIN (cutaway, units = millimetres, its own set far away): epidermis / dermis / fat / muscle, cut by the
// wound; a stitch holding the edges; the clot; white blood cells; fibroblasts spinning collagen; new capillaries.
// Proportions exaggerated for clarity (labelled DIAGRAM? no: labelled "INSIDE THE SKIN · NOT TO SCALE").
// =====================================================================================================================
const CUT = new THREE.Group(); scene.add(CUT); CUT.position.set(2000, 0, 0); CUT.visible = false;
const CX = 15, CZ = 12, Y_EP = -0.5, Y_DE = -3.6, Y_FA = -8.6, Y_MU = -11.5, NDEP = 4.4;   // half-length (x), half-width (z), layer bottoms, notch depth
const CS = { w: 3.0, fill: 0, coll: 0, cap: 0, wbc: 0, fib: 0, clot: 0, dil: 0, close: 0 };
const notchW = (y) => (y >= 0 ? CS.w : y <= -NDEP ? 0 : CS.w * Math.pow(1 - y / -NDEP, 0.75));
const LAYU = { uT: { value: 0 }, uKey: { value: V(0.45, 0.8, 0.4).normalize() } };
const layerMat = (kind) => new THREE.ShaderMaterial({ uniforms: Object.assign({ uKind: { value: kind } }, LAYU),
  vertexShader: `varying vec3 vL; varying vec3 vN; void main(){ vL = position; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: `uniform float uKind, uT; uniform vec3 uKey; varying vec3 vL; varying vec3 vN; ${NOISE}
    void main(){ vec3 p = vec3(vL.x, vL.y, vL.z); vec3 n = normalize(vN); vec3 c;
      if (uKind < 0.5) { // epidermis: corneum on top, living layers below with cells
        float d = -p.y; float cells = smoothstep(0.05, 0.12, vor(p * 9.0)); c = mix(vec3(0.93, 0.8, 0.66), vec3(0.83, 0.55, 0.5), smoothstep(0.08, 0.4, d)) * (0.8 + 0.25 * cells);
        if (n.y > 0.5) { c = vec3(0.8, 0.58, 0.45) * (0.85 + 0.2 * fbm(p * 3.0)); c *= 0.9 + 0.12 * smoothstep(0.02, 0.1, vor(p * 2.0)); } }
      else if (uKind < 1.5) { // dermis: pink, wavy collagen bundles
        float w = sin(p.x * 3.5 + fbm(p * 1.3) * 7.0 + p.y * 1.5) * 0.5 + 0.5; float w2 = sin(p.z * 4.0 + fbm(p * 1.7 + 3.0) * 6.0) * 0.5 + 0.5;
        c = mix(vec3(0.82, 0.47, 0.5), vec3(0.97, 0.78, 0.76), smoothstep(0.55, 0.95, max(w, w2) * (0.7 + 0.5 * fbm(p * 4.0)))); }
      else if (uKind < 2.5) { // fat: yellow lobules with pink septa
        float v = vor(p * 1.15); c = mix(vec3(0.98, 0.84, 0.36), vec3(1.0, 0.93, 0.62), smoothstep(0.2, 0.7, v)); c = mix(vec3(0.85, 0.55, 0.5), c, smoothstep(0.03, 0.09, v)); }
      else { // muscle: deep red, striated along x
        c = vec3(0.5, 0.11, 0.13) * (0.85 + 0.15 * sin(p.z * 14.0 + fbm(p * 2.0) * 5.0)) * (0.8 + 0.3 * fbm(p * vec3(0.3, 3.0, 3.0))); }
      float l = max(dot(n, uKey), 0.0); vec3 col = c * (0.38 + 0.85 * l) + c * 0.1 * max(n.y, 0.0);
      gl_FragColor = vec4(col, 1.0);
      #include <colorspace_fragment>
    }` });
const LAYERS = [[0, Y_EP, 0], [Y_EP, Y_DE, 1], [Y_DE, Y_FA, 2], [Y_FA, Y_MU, 3]].map(([yt, yb, kind]) => { const m = new THREE.Mesh(new THREE.BufferGeometry(), layerMat(kind)); m.receiveShadow = true; CUT.add(m); return { yt, yb, m, key: "" }; });
function layerShapes(yt, yb) { const n = 24, shapes = [], wt = notchW(yt), wb = notchW(yb);
  if (wt <= 0.001) { const s = new THREE.Shape(); s.moveTo(-CZ, yb); s.lineTo(CZ, yb); s.lineTo(CZ, yt); s.lineTo(-CZ, yt); s.closePath(); return [s]; }
  if (wb > 0.001) { for (const sg of [1, -1]) { const s = new THREE.Shape(), pts = []; pts.push([sg * CZ, yb], [sg * CZ, yt]); for (let i = 0; i <= n; i++) { const y = lerp(yt, yb, i / n); pts.push([sg * notchW(y), y]); }
      if (sg < 0) pts.reverse(); s.moveTo(pts[0][0], pts[0][1]); for (const p of pts.slice(1)) s.lineTo(p[0], p[1]); s.closePath(); shapes.push(s); } return shapes; }
  const s = new THREE.Shape(); s.moveTo(-CZ, yb); s.lineTo(CZ, yb); s.lineTo(CZ, yt); const ym = Math.max(yb, -NDEP);
  for (let i = 0; i <= n; i++) { const y = lerp(yt, ym, i / n); s.lineTo(notchW(y), y); } for (let i = n; i >= 0; i--) { const y = lerp(yt, ym, i / n); s.lineTo(-notchW(y), y); } s.lineTo(-CZ, yt); s.closePath(); return [s]; }
function updateLayers() { for (const L of LAYERS) { const key = CS.w.toFixed(3); if (L.key === key) continue; L.key = key; L.m.geometry.dispose();
    const g = new THREE.ExtrudeGeometry(layerShapes(L.yt, L.yb), { depth: 2 * CX, bevelEnabled: false, curveSegments: 4 }); g.translate(0, 0, -CX); g.rotateY(Math.PI / 2); L.m.geometry = g; } }
// cells and structures
const STD = (c, r = 0.5, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: r, ...o });
const CELLS = new THREE.Group(); CUT.add(CELLS);
const inNotch = (r1, r2, r3, yMin = -NDEP * 0.95, yMax = -0.1) => { const y = lerp(yMin, yMax, r2); const w = Math.max(notchW(y) - 0.15, 0.05); return V(lerp(-CX * 0.95, CX * 0.95, r1), y, (r3 * 2 - 1) * w); };
// red blood cells (biconcave discs) — the clot, and the flow in new capillaries
const RBCG = (() => { const pr = []; for (let i = 0; i <= 12; i++) { const s = i / 12, r = 0.38 * s; const t = 0.12 * (0.55 + 0.45 * Math.cos(Math.PI * (1 - s))) * (1 - Math.pow(s, 8)) + 0.02; pr.push(new THREE.Vector2(r, t)); }
  for (let i = 12; i >= 0; i--) pr.push(new THREE.Vector2(pr[i].x, -pr[i].y)); return new THREE.LatheGeometry(pr, 28); })();
const RBC = new THREE.InstancedMesh(RBCG, STD(0xb3121a, 0.35, { emissive: new THREE.Color(0x2a0003) }), 420); RBC.castShadow = true; CELLS.add(RBC);
const FIBRIN = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.018, 0.018, 1, 5), STD(0xf2e6c8, 0.6), 260); CELLS.add(FIBRIN);
const WBC = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.34, 3), new THREE.MeshPhysicalMaterial({ color: 0xeef3ff, roughness: 0.35, transmission: 0.0, clearcoat: 0.6, sheen: 0.5, sheenColor: new THREE.Color(0x9fb7ff) }), 48); WBC.castShadow = true; CELLS.add(WBC);
const NUC = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.14, 2), STD(0x5a3a9a, 0.4), 48 * 3); CELLS.add(NUC);
const FIB = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 3), STD(0xc77fb0, 0.45, { emissive: new THREE.Color(0x200818) }), 30); FIB.castShadow = true; CELLS.add(FIB);
const COLL = (() => { const g = new THREE.Group(); CELLS.add(g); const m = new THREE.MeshPhysicalMaterial({ color: 0xf6e7b8, roughness: 0.3, clearcoat: 0.6, sheen: 0.6, sheenColor: new THREE.Color(0xfff6d8) });
  for (let i = 0; i < 150; i++) { const y = lerp(-NDEP * 0.92, -0.25, hash(i * 3.1)), x = lerp(-CX * 0.92, CX * 0.92, hash(i * 5.7)), w = notchW(1e-3) * 0 + 1; const pts = [];
    for (let k = 0; k <= 10; k++) { const s = k / 10; pts.push(V(x + Math.sin(s * 6 + i) * 0.35 + (hash(i * 9) - 0.5) * 2 * s, y + Math.sin(s * 9 + i * 2) * 0.12, lerp(-1, 1, s))); }
    const mesh = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 30, 0.06 + hash(i) * 0.05, 6, false), m); mesh.userData = { i, y, n: mesh.geometry.index.count, born: hash(i * 13) }; mesh.castShadow = true; g.add(mesh); }
  return g; })();
// the granulation fill rising in the gap
const FILL = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshStandardMaterial({ color: 0xd9706e, roughness: 0.55, emissive: new THREE.Color(0x2a0606) })); CUT.add(FILL); FILL.receiveShadow = true;
function updateFill() { const top = lerp(-NDEP, -0.02, CS.fill); FILL.visible = CS.fill > 0.01; if (!FILL.visible) return; const key = [CS.w, CS.fill].join(); if (FILL.userData.key === key) return; FILL.userData.key = key;
  const s = new THREE.Shape(), n = 20; s.moveTo(0, -NDEP); for (let i = 0; i <= n; i++) { const y = lerp(-NDEP, top, i / n); s.lineTo(notchW(y) * 0.995, y); } for (let i = n; i >= 0; i--) { const y = lerp(-NDEP, top, i / n); s.lineTo(-notchW(y) * 0.995, y); }
  const g = new THREE.ExtrudeGeometry(s, { depth: 2 * CX * 0.999, bevelEnabled: false }); g.translate(0, 0, -CX * 0.999); g.rotateY(Math.PI / 2); FILL.geometry.dispose(); FILL.geometry = g; }
// vessels: a superficial and a deep network running across; dilate during inflammation; new capillaries sprout into the gap
const VES = new THREE.Group(); CUT.add(VES); const vesM = STD(0xa1121b, 0.3, { emissive: new THREE.Color(0x300004) });
for (const [y, r, n] of [[-1.2, 0.16, 5], [-3.2, 0.3, 3], [-6.5, 0.45, 2]]) for (let k = 0; k < n; k++) { const x = lerp(-CX * 0.85, CX * 0.85, (k + 0.5) / n);
  for (const sg of [1, -1]) { const pts = []; for (let i = 0; i <= 12; i++) { const s = i / 12, z = sg * lerp(CZ, 0.2, s); pts.push(V(x + Math.sin(s * 5 + k) * 0.6, y + Math.sin(s * 7 + k * 2) * 0.15, z)); }
    const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, r, 10, false), vesM); m.userData = { r }; m.castShadow = true; VES.add(m); } }
const CAPS = (() => { const g = new THREE.Group(); CUT.add(g); const list = [];
  const grow = (p, dir, len, r, depth) => { const pts = [p.clone()]; let q = p.clone(), d = dir.clone(); for (let i = 0; i < 8; i++) { d.add(V((hash(list.length * 7 + i) - 0.5) * 0.5, (hash(list.length * 11 + i) - 0.3) * 0.25, (hash(list.length * 13 + i) - 0.5) * 0.5)).normalize(); q = q.clone().addScaledVector(d, len / 8); pts.push(q); }
    const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 30, r, 8, false), vesM); m.userData = { n: m.geometry.index.count, depth, curve: new THREE.CatmullRomCurve3(pts) }; g.add(m); list.push(m);
    if (depth < 2) for (let b = 0; b < 2; b++) grow(pts[4 + b * 2], V((hash(list.length) - 0.5) * 2, 0.8, (hash(list.length * 3) - 0.5) * 2).normalize(), len * 0.6, r * 0.75, depth + 1); };
  for (let k = 0; k < 12; k++) grow(V(lerp(CX * 0.1, CX * 0.97, k / 11), -NDEP * 0.95, (hash(k) - 0.5) * 0.8), V(0, 1, 0), 3.6, 0.17, 0);
  g.userData.list = list; return g; })();
const FLOW = new THREE.InstancedMesh(RBCG, STD(0xc41820, 0.35), 160); CELLS.add(FLOW);
// the stitch through the block: in on one side, under the cut, out the other side, over the top
const CTH = (() => { const m = new THREE.MeshPhysicalMaterial({ color: 0x1b3f9e, roughness: 0.25, clearcoat: 0.8 }); const g = new THREE.Group(); CUT.add(g);
  for (const x of [CX + 0.06, -6]) { const mesh = new THREE.Mesh(new THREE.BufferGeometry(), m); mesh.castShadow = true; mesh.userData.x = x; g.add(mesh); } return g; })();
function updateStitchCut() { const key = CS.w.toFixed(3); if (CTH.userData.key === key) return; CTH.userData.key = key;
  for (const mesh of CTH.children) { const x = mesh.userData.x, b = CS.w + 2.6, pts = [V(x - 3, 0.45, -b - 0.5), V(x - 1.5, 0.3, -b), V(x, -0.2, -b), V(x, -2.6, -b * 0.55), V(x, -3.3, 0), V(x, -2.6, b * 0.55), V(x, -0.2, b), V(x + 1.5, 0.3, b), V(x + 3, 0.5, b + 0.4)];
    mesh.geometry.dispose(); mesh.geometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 80, 0.2, 10, false); } }
function updateCells(t) { const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s = V(1, 1, 1), e = new THREE.Euler();
  // clot: red cells + fibrin in the gap (cleared by the white cells as inflammation goes on)
  let n = 0; for (let i = 0; i < RBC.count; i++) { const a = hash(i * 1.3), b = hash(i * 2.7), c = hash(i * 4.1); const vis = CS.clot > hash(i * 5.3) * 0.98 + 0.01;
    const p = inNotch(a, b, c, -NDEP * 0.9, -0.15); e.set(a * 9 + t * 0.05, b * 9, c * 9); q.setFromEuler(e); s.setScalar(vis ? 1 : 0.0001); m4.compose(p, q, s); RBC.setMatrixAt(i, m4); }
  RBC.instanceMatrix.needsUpdate = true;
  for (let i = 0; i < FIBRIN.count; i++) { const p = inNotch(hash(i * 3.3), hash(i * 6.1), 0.5), d = V(hash(i * 7.7) - 0.5, hash(i * 8.9) - 0.5, hash(i * 9.9) - 0.5).normalize(); q.setFromUnitVectors(V(0, 1, 0), d);
    const len = Math.max(notchW(p.y) * 2, 0.2) * (0.8 + hash(i) * 0.6); s.set(1, (CS.clot > hash(i * 2.2) ? 1 : 0.0001) * len, 1); m4.compose(p, q, s); FIBRIN.setMatrixAt(i, m4); } FIBRIN.instanceMatrix.needsUpdate = true;
  // white blood cells: squeeze out of the vessels and crawl into the gap
  for (let i = 0; i < WBC.count; i++) { const k = clamp(CS.wbc * 1.6 - hash(i * 3.7) * 0.6); const sg = i % 2 ? 1 : -1; const from = V(lerp(-CX * 0.85, CX * 0.85, hash(i * 1.9)), i % 3 ? -1.2 : -3.2, sg * lerp(2.5, 7, hash(i * 4.4)));
    const to = inNotch(hash(i * 1.9) * 0.9 + 0.05, hash(i * 6.6) * 0.8 + 0.1, hash(i * 7.3)); const p = from.clone().lerp(to, smooth(k)).add(V(0, Math.sin(k * Math.PI) * 0.5, 0)); const wob = 1 + 0.12 * Math.sin(t * 3 + i);
    e.set(t * 0.4 + i, i, 0); q.setFromEuler(e); s.set(wob, 1 / wob, 1).multiplyScalar(CS.wbc > 0.001 && k > 0 ? 1 : 0.0001); m4.compose(p, q, s); WBC.setMatrixAt(i, m4);
    for (let j = 0; j < 3; j++) { const o = V(Math.cos(j * 2.1 + i) * 0.12, Math.sin(j * 2.1) * 0.08, Math.sin(j * 2.1 + i) * 0.12); const s2 = s.clone().multiplyScalar(0.9); m4.compose(p.clone().add(o), q, s2); NUC.setMatrixAt(i * 3 + j, m4); } }
  WBC.instanceMatrix.needsUpdate = NUC.instanceMatrix.needsUpdate = true;
  // fibroblasts: long spindle cells that settle across the gap
  for (let i = 0; i < FIB.count; i++) { const k = clamp(CS.fib * 1.5 - hash(i * 2.9) * 0.5); const sg = i % 2 ? 1 : -1; const to = inNotch(hash(i * 3.1) * 0.9 + 0.05, hash(i * 5.2) * 0.8 + 0.1, 0.5);
    const from = V(to.x, to.y - 0.5, sg * 6); const p = from.clone().lerp(to, smooth(k)); q.setFromEuler(e.set(0, Math.PI / 2 + (hash(i) - 0.5) * 0.8, (hash(i * 7) - 0.5) * 0.4)); s.set(1.3, 0.2, 0.25).multiplyScalar(k > 0 ? 1 : 0.0001); m4.compose(p, q, s); FIB.setMatrixAt(i, m4); }
  FIB.instanceMatrix.needsUpdate = true;
  // collagen fibres appear one by one, spanning the gap
  for (const f of COLL.children) { const k = clamp(CS.coll * 1.4 - f.userData.born * 0.5); f.visible = k > 0; f.geometry.setDrawRange(0, Math.floor(f.userData.n * k / 6) * 6); const w = notchW(f.userData.y); f.scale.set(1, 1, Math.max(w, 0.1) * 1.08); }
  // vessels dilate; capillaries sprout and blood flows through them
  for (const m of VES.children) m.scale.set(1, 1 + CS.dil * 0.35, 1);
  CAPS.userData.list.forEach((m) => { const k = clamp(CS.cap * 3 - m.userData.depth); m.visible = k > 0; m.geometry.setDrawRange(0, Math.floor(m.userData.n * k / 6) * 6); });
  let f = 0; for (let i = 0; i < FLOW.count; i++) { const L = CAPS.userData.list, m = L[i % L.length], k = clamp(CS.cap * 3 - m.userData.depth); const u = ((t * 0.35 + hash(i)) % 1) * k;
    const p = m.userData.curve.getPointAt(u); q.setFromEuler(e.set(t + i, i, 0)); s.setScalar(CS.cap > 0.3 && k > 0.2 ? 0.45 : 0.0001); m4.compose(p, q, s); FLOW.setMatrixAt(i, m4); } FLOW.instanceMatrix.needsUpdate = true; }
const CW = (x, y, z) => CUT.localToWorld(V(x, y, z));

// =====================================================================================================================
// OVERLAYS
// =====================================================================================================================
H.callouts({ cEp: ["Epidermis", "#f2c9a8", "outer skin"], cDe: ["Dermis", "#f4a6b0", ""], cFa: ["Fat", "#ffd166", ""], cSt: ["Stitch", "#7fa2ff", "holds the edges"], cClot: ["Clot", "#ff5a5f", "seals the gap"],
  cWbc: ["White blood cells", "#e8f0ff", "clean the wound"], cFib: ["Fibroblasts", "#e59bd0", "new repair cells"], cCol: ["Collagen", "#ffe7a6", "new connective tissue"], cCap: ["New capillaries", "#ff6b6b", "bring blood"],
  sNeedle: ["Curved needle", "#dfe6ee", ""], sThread: ["Nylon suture", "#7fa2ff", ""] });
const pill = (s) => `<div style="padding:12px 22px;border-radius:30px;background:rgba(8,10,16,.72);border:1.5px solid rgba(255,255,255,.25);font:700 26px M;letter-spacing:.14em;color:#e8edf2">${s}</div>`;
const center = (h) => `<div style="width:1080px;text-align:center">${h}</div>`;
const card = (a, b, c = "#fff") => `<div style="width:1080px;text-align:center"><div style="display:inline-block;padding:18px 28px;border-radius:22px;background:rgba(8,10,16,.78);border:1.5px solid rgba(255,255,255,.2)"><div style="font:700 24px M;letter-spacing:.16em;color:#aab3bd">${a}</div><div style="font:900 58px D;font-stretch:112%;color:${c};margin-top:6px" id="cv">${b}</div></div></div>`;
hudEl("inside", center(pill("INSIDE THE SKIN · NOT TO SCALE")), { left: "0px", top: "1120px" });
hudEl("ph1", card("STAGE 1", "INFLAMMATION", "#ff7a7a"), { left: "0px", top: "170px" });
hudEl("ph2", card("STAGE 2", "NEW TISSUE", "#ffd166"), { left: "0px", top: "170px" });
hudEl("ph3", card("STAGE 3", "NEW VESSELS", "#ff6b6b"), { left: "0px", top: "170px" });
hudEl("day", `<div style="width:1080px;text-align:center"><div style="display:inline-block;padding:18px 30px;border-radius:22px;background:rgba(8,10,16,.78);border:1.5px solid rgba(255,255,255,.2)"><div style="font:700 24px M;letter-spacing:.16em;color:#aab3bd">HEALING</div><div id="dayN" style="font:900 70px D;font-stretch:112%;color:#fff">DAY 1</div></div></div>`, { left: "0px", top: "170px" });

// =====================================================================================================================
// THE FILM
// =====================================================================================================================
const WC = baseP(0.0, vc(0.0));                                              // wound centre (rest)
const wv = (pu, pv, out, tu = 0, tv = 0, fov = 30) => [WC.clone().addScaledVector(PU, pu).addScaledVector(PW, pv).addScaledVector(PDIR, out), WC.clone().addScaledVector(PU, tu).addScaledVector(PW, tv), fov];
function sets(s) { const legs = s === "legs"; BODY.visible = SKY.visible = legs; CUT.visible = s === "cut"; SCI.visible = false; NEEDLE.visible = NEEDLE.visible && legs;
  scene.background = s === "cut" ? new THREE.Color(0x0b0d12) : null; if (legs) camRange(0.004, 60); else camRange(0.2, 400); }
function lightLegs() { H.key.color.set(0xfff0dc); H.key.intensity = 3.4; H.key.position.copy(SUN).multiplyScalar(4).add(V(-0.1, 0.4, 0)); H.key.target.position.set(-0.08, 0.36, 0); H.key.castShadow = true;
  const s = H.key.shadow.camera; Object.assign(s, { left: -0.5, right: 0.5, top: 0.6, bottom: -0.6, near: 1, far: 8 }); s.updateProjectionMatrix();
  H.hemi.color.set(0x8fb8ff); H.hemi.groundColor.set(0x9b7a60); H.hemi.intensity = 0.55; H.envK.value = 0.55; H.rimA.intensity = 0.8; H.rimB.intensity = 0.5; }
function lightCut() { H.key.color.set(0xfff4ea); H.key.intensity = 2.6; H.key.position.copy(CUT.position).add(V(18, 30, 22)); H.key.target.position.copy(CUT.position).add(V(0, -4, 0)); H.key.castShadow = true;
  const s = H.key.shadow.camera; Object.assign(s, { left: -30, right: 30, top: 30, bottom: -30, near: 1, far: 120 }); s.updateProjectionMatrix(); H.hemi.color.set(0xb8c8ff); H.hemi.groundColor.set(0x301818); H.hemi.intensity = 0.5; H.envK.value = 0.6; }
const A = at, E = end;   // shorthands
H.frame("", async (t) => {
  H.cam.up.set(0, 1, 0); H.zoom = 1; H.bloom.strength = 0.18; H.grade.uniforms.uVig.value = 0.28; LAYU.uT.value = t;
  // ---------- wound state over the whole film (one place; the sound script copies these times) ----------
  const T = { sewA: 1.6, sewB: 5.2, tightA: 5.25, tightB: 6.35, sciIn: 6.4, snip: 7.15, cutA: A("a1") - 0.1, inflA: A("l2"), cellsA: A("a2") - 0.3, collA: A("l3"), yelA: A("l3"), coll2A: A("a3") - 0.3, vesA: A("l4"), capA: A("a4") - 0.3, healA: A("l5"), remA: A("l5") + 2.4, outA: A("a5") - 0.2 };
  ST.needle = t > T.sewA && t < T.sewB + 0.2 ? 1 : 0; ST.done = NST * clamp((t - T.sewA) / (T.sewB - T.sewA)); ST.loose = 1 - smooth(prog(t, T.tightA, T.tightB));
  ST.tail = t > T.sewB ? 1 : 0; ST.tailCut = t > T.snip ? 1 : 0; ST.tailFall = prog(t, T.snip, T.snip + 0.9);
  const heal = prog(t, T.healA, T.outA);
  WS.gap = 0.0032 * (1 - smooth(prog(t, T.healA, T.healA + 3.5)));
  WS.blood = lerp(1, 0.35, smooth(prog(t, T.tightA, T.inflA))) * (1 - prog(t, T.collA, T.yelA + 2));
  WS.sw = smooth(prog(t, T.inflA, T.inflA + 3.6)) * (1 - 0.85 * smooth(heal)); WS.red = 0.15 * smooth(prog(t, T.tightA, T.inflA));
  WS.fill = Math.max(smooth(prog(t, T.yelA, T.yelA + 4)) * 0.6, smooth(prog(t, T.vesA, T.capA + 4)) * 0.95); WS.yel = smooth(prog(t, T.yelA, T.yelA + 2.2)) * (1 - smooth(prog(t, T.vesA + 2.5, T.capA + 2)) * 0.6);
  WS.ves = smooth(prog(t, T.vesA, T.vesA + 3.2)) * (1 - smooth(heal * 1.6)); WS.heal = smooth(prog(t, T.healA, T.healA + 3)); WS.scar = smooth(prog(t, T.healA + 1, T.healA + 3)) * (1 - 0.7 * smooth(prog(t, T.outA + 2.5, E("end"))));
  for (let k = 0; k < NST; k++) ST.removed[k] = prog(t, T.remA + k * 0.2, T.remA + k * 0.2 + 0.9);
  CS.w = lerp(3.0, 1.45, smooth(prog(t, T.tightA, T.tightB))); CS.clot = smooth(prog(t, T.cutA + 1, T.cutA + 3.5)) * (1 - smooth(prog(t, T.cellsA + 3, T.collA + 2)));
  CS.dil = smooth(prog(t, T.inflA, T.inflA + 3)) * (1 - smooth(prog(t, T.capA, T.healA))); CS.wbc = prog(t, T.cellsA, T.cellsA + 5) * (1 - smooth(prog(t, T.coll2A, T.coll2A + 3)));
  CS.fib = prog(t, T.cellsA + 3, T.collA); CS.coll = prog(t, T.coll2A - 1, T.vesA - 0.3); CS.fill = Math.max(smooth(prog(t, T.coll2A + 2, T.vesA)) * 0.45, smooth(prog(t, T.capA, T.healA)) * 0.92); CS.cap = prog(t, T.capA, T.healA - 0.5);

  const cutShot = (t > T.cutA && t < T.inflA) || (t > T.cellsA && t < T.collA) || (t > T.coll2A && t < T.vesA) || (t > T.capA && t < T.healA);
  if (!cutShot) { // ---------- ON THE LEG ----------
    sets("legs"); lightLegs();
    stand();   // owner 2026-12-01: no skin-stretching walk — the legs keep their real scanned pose; the camera moves instead
    updateBody(); WOUND.matrix.copy(shinMatrix()); WOUND.matrixWorldNeedsUpdate = true; updatePatch(); updateThread(); updateRemoval(); updateBeads(smooth(prog(t, T.inflA - 0.5, T.inflA + 1.5))); updateKnots();
    GL.uG.value = lerp(-0.1, 1.1, prog(t, T.tightA - 0.1, T.tightB + 0.4)); GL.uGA.value = 2.2 * win(t, T.tightA - 0.1, T.tightB + 0.4, 0.2, 0.3) + 0.6 * win(t, T.snip - 0.3, T.snip + 0.4, 0.1, 0.2);
    if (t > T.sewA - 0.5 && t < T.cutA) H.bloom.strength = 0.26;
    if (t < T.sewA) { const k = ease(prog(t, 0, T.sewA)); const a = [V(-1.05, 0.1, -1.35), V(-0.04, 0.3, 0), 29], b = wv(0.01, 0.0, 0.24, 0, 0, 30); look(a[0].clone().lerp(b[0], k), a[1].clone().lerp(b[1], k), lerp(a[2], b[2], k)); }
    else if (t < T.sciIn) move(t, T.sewA, T.sciIn, wv(0.012, -0.004, 0.2, 0, 0, 30), wv(0.0, -0.006, 0.165, 0, -0.002, 30), 0);
    else if (t < T.cutA) { move(t, T.sciIn, T.cutA, wv(0.0, 0.006, 0.19, -0.008, 0.012, 30), wv(-0.004, 0.012, 0.15, -0.01, 0.014, 30), 0);
      const sOpen = t < T.snip - 0.18 ? 1 : t < T.snip ? 1 - prog(t, T.snip - 0.18, T.snip) : prog(t, T.snip + 0.1, T.snip + 0.5) * 0.6; const inK = smooth(prog(t, T.sciIn, T.snip - 0.3)), outK = smooth(prog(t, T.snip + 0.3, T.cutA));
      const last = Rp(NST, 0.004); const sp = last.clone().addScaledVector(PW, lerp(0.16, 0.042, inK) + outK * 0.12).addScaledVector(PU, -0.012 + outK * 0.05).addScaledVector(PDIR, 0.006 + outK * 0.03);
      const qq = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(PW.clone().negate(), PDIR.clone().cross(PW).negate(), PDIR)); scissors(sOpen, sp, qq.multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), 0.5))); flash(t, T.snip, 0.12, 6); }
    else if (t < T.cellsA) { move(t, T.inflA, T.cellsA, wv(0.0, 0.0, 0.18, 0, 0, 30), wv(0.0, 0.0, 0.11, 0, 0, 30), 0); hudShow("ph1", win(t, T.inflA + 0.4, T.cellsA)); }
    else if (t < T.vesA) { move(t, T.yelA, T.vesA, wv(0.02, 0.0, 0.1, 0.008, 0, 30), wv(-0.005, 0.0, 0.085, -0.004, 0, 30), 0); hudShow("ph2", win(t, T.yelA, T.vesA)); }
    else if (t < T.healA) { move(t, T.vesA, T.capA, wv(-0.01, 0.0, 0.085, -0.005, 0, 30), wv(0.01, 0.0, 0.075, 0.006, 0, 30), 0); hudShow("ph3", win(t, T.vesA + 0.3, T.capA)); }
    else if (t < T.outA) { move(t, T.healA, T.outA, wv(0.0, 0.0, 0.13, 0, 0, 30), wv(0.0, 0.0, 0.2, 0, 0, 30), 0); hudShow("day", win(t, T.healA + 0.2, T.outA)); H.$("dayN").textContent = `DAY ${Math.max(1, Math.round(lerp(4, 14, smooth(prog(t, T.healA, T.remA)))))}`;
      if (t > T.remA - 0.4 && t < T.remA + 3) { const k = Math.min(NST - 1, Math.floor((t - T.remA) / 0.2)); const pp = Lp(Math.max(k, 0), 0.006).lerp(Rp(Math.max(k, 0) + 1, 0.006), 0.5).addScaledVector(PW, 0.04); const qq = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(PW.clone().negate(), PDIR.clone().cross(PW).negate(), PDIR)).multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), 0.5)); scissors(0.5 + 0.5 * Math.sin((t - T.remA) / 0.2 * TAU), pp, qq); } }
    else { const k = ease(prog(t, T.outA, T.outA + 3)); const o = 0.25 * prog(t, T.outA, E("end") + 2); const a = wv(0.0, 0.0, 0.3, 0, 0, 30), b = [V(-1.6 * Math.sin(0.55 + o), 0.12, -1.6 * Math.cos(0.55 + o)), V(0, 0.3, 0), 29]; look(a[0].clone().lerp(b[0], k), a[1].clone().lerp(b[1], k), lerp(a[2], b[2], k)); }
    if (t > T.sewA + 0.2 && t < T.sewB) { callout("sNeedle", t, T.sewA + 0.3, T.sewB, NEEDLE.position.clone().applyMatrix4(WOUND.matrix).add(BODY.position), 760, 1000); }
  } else { // ---------- INSIDE THE SKIN ----------
    sets("cut"); lightCut(); updateLayers(); updateFill(); updateStitchCut(); updateCells(t); hudShow("inside", 1);
    const a0 = t < T.inflA ? T.cutA : t < T.collA ? T.cellsA : t < T.vesA ? T.coll2A : T.capA, b0 = t < T.inflA ? T.inflA : t < T.collA ? T.collA : t < T.vesA ? T.vesA : T.healA, k = prog(t, a0, b0), ang = lerp(0.55, 0.85, k);
    const ang2 = lerp(0.18, 0.42, k); move(t, a0, b0, [CW(CX + Math.cos(ang2) * 34, 7, Math.sin(ang2) * 34), CW(CX * 0.6, -4.2, 0), 34], [CW(CX + Math.cos(ang2) * 25, 4.5, Math.sin(ang2) * 25), CW(CX * 0.6, -3.4, 0), 34], 0);
    flash(t, a0, 0.5, 3, "#ffffff");
    if (t < T.inflA) { callout("cSt", t, T.cutA + 0.5, T.inflA, CW(CX, -2.6, -2.4), 760, 1000); callout("cClot", t, T.cutA + 2, T.inflA, CW(CX, -1.6, 0), 300, 1390); callout("cEp", t, T.cutA + 0.8, T.cutA + 3.4, CW(CX, -0.2, -8), 300, 760); callout("cFa", t, T.cutA + 1.4, T.cutA + 3.8, CW(CX, -6, 8), 760, 760); }
    else if (t < T.collA) { callout("cWbc", t, T.cellsA + 1.2, T.collA, CW(CX - 0.4, -1.5, 0), 760, 1000); callout("cFib", t, T.cellsA + 4.5, T.collA, CW(CX - 0.4, -2.5, 0.3), 300, 1390); hudShow("ph1", win(t, T.cellsA, T.collA)); }
    else if (t < T.vesA) { callout("cFib", t, T.coll2A + 0.4, T.vesA, CW(CX - 0.4, -2.5, 0.3), 300, 1390); callout("cCol", t, T.coll2A + 1.2, T.vesA, CW(CX - 0.3, -1.9, 0), 760, 760); hudShow("ph2", win(t, T.coll2A, T.vesA)); }
    else { callout("cCap", t, T.capA + 0.8, T.healA, CW(CX - 0.4, -3.2, 0), 760, 1000); hudShow("ph3", win(t, T.capA, T.healA)); }
  }
  if (window.DBG && window.DBG[0]) { const d = window.DBG[0].split(",").map(Number); look(V(d[0], d[1], d[2]), V(d[3], d[4], d[5]), d[6]); }
});
await H.ready();
