// HOW STITCHES WORK — the owner's reference (31 s, 5 lines) told again, same lines, same order, same picture logic,
// with more detail: a real leg, a real needle pass, a snip, the healing seen on the skin AND inside it, and the walk-off.
// Owner brief: ../OWNER_BRIEF.md · plan: ../PLAN.md · reference audio map: ../reference/AUDIO_MAP.md
// REAL MODELS: the legs are the BodyParts3D whole-body skin (CC BY 4.0, DBCLS; adult male), cut at the hip, smoothed and
// subdivided; the sneakers: "Sneaker 3D Model" by Borninpla (Printables #1333479, CC BY); the scissors: "Paper scissors" by
// 3D Prof (Printables #88179, CC BY); fabrics: Poly Haven (CC0). Units: metres.
import { THREE, H, RoundedBoxGeometry } from "./kit/hd.js";
const { V, clamp, ease, smooth, out, back, lerp, win, prog, at, end, fr, move, look, callout, title, hudEl, hudShow, flash, glow, sh } = H;
const scene = H.scene, TAU = Math.PI * 2;
const texL = new THREE.TextureLoader();
const tex = (u, srgb = false, rx = 1, ry = rx) => { const t = texL.load(u); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
const hash = (s) => { const x = Math.sin(s * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
function camRange(n, f) { if (H.cam.near !== n || H.cam.far !== f) { H.cam.near = n; H.cam.far = f; H.cam.updateProjectionMatrix(); } }
H.floor.visible = false; H.backdrop.visible = false;
const NOISE = `float hh(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
float nz(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
  return mix(mix(mix(hh(i), hh(i + vec3(1,0,0)), f.x), mix(hh(i + vec3(0,1,0)), hh(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(hh(i + vec3(0,0,1)), hh(i + vec3(1,0,1)), f.x), mix(hh(i + vec3(0,1,1)), hh(i + vec3(1,1,1)), f.x), f.y), f.z); }
float fbm(vec3 p){ float a = 0.5, s = 0.0; for (int i = 0; i < 5; i++) { s += a * nz(p); p = p * 2.03 + 3.1; a *= 0.5; } return s; }
float vor(vec3 p){ vec3 i = floor(p), f = fract(p); float d = 9.0; for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) for (int z = -1; z <= 1; z++) {
  vec3 g = vec3(float(x), float(y), float(z)); vec3 o = vec3(hh(i + g), hh(i + g + 17.0), hh(i + g + 41.0)); d = min(d, length(g + o - f)); } return d; }`;

// =====================================================================================================================
// SKY (Poly Haven, CC0) + sun
// =====================================================================================================================
const SUN = V(-0.62, 0.58, -0.52).normalize();
const SKY = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 32), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: false, uniforms: { uSun: { value: SUN }, uK: { value: 1 } },
  vertexShader: `varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0); gl_Position = p.xyww; }`,
  fragmentShader: `uniform vec3 uSun; uniform float uK; varying vec3 vD; void main(){ vec3 d = normalize(vD); float y = d.y;
    vec3 c = mix(vec3(0.55, 0.78, 0.98), vec3(0.08, 0.36, 0.86), smoothstep(-0.1, 0.7, y)); c = mix(c, vec3(0.75, 0.88, 1.0), exp(-abs(y - 0.02) * 9.0) * 0.5);
    float s = max(dot(d, uSun), 0.0); c += vec3(1.0, 0.92, 0.8) * (pow(s, 12.0) * 0.35 + pow(s, 400.0) * 4.0); gl_FragColor = vec4(c * uK, 1.0);
    #include <colorspace_fragment>
  }` }));
SKY.renderOrder = -10; SKY.frustumCulled = false; scene.add(SKY);

// =====================================================================================================================
// THE LEGS: BodyParts3D skin (real adult male), rigged here: hip → knee → ankle per leg (angle-blended weights)
// =====================================================================================================================
const J = await (await fetch("ref/joints.json")).json();
const legPos = new Float32Array(await (await fetch("ref/legs_pos.bin")).arrayBuffer()), legIdx = new Uint32Array(await (await fetch("ref/legs_idx.bin")).arrayBuffer());
const JOINT = { R: { hip: V(-0.092, 0.86, 0.0), knee: V(...J.R_knee), ankle: V(...J.R_ankle) }, L: { hip: V(0.092, 0.86, 0.0), knee: V(...J.L_knee), ankle: V(...J.L_ankle) } };
const POSE = { R: { h: 0, k: 0, a: 0 }, L: { h: 0, k: 0, a: 0 } };     // hip flex (+ forward), knee flex (+ heel back), ankle (+ toes up)
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
// the same deformation for every rigged thing (skin, shorts, hair, shoes): weights from the REST position
function rigW(x, y) { const side = x < 0 ? "R" : "L", ws = sstep(0.012, 0.03, Math.abs(x));   // fade near the crotch (hidden by the shorts)
  return { side, wh: sstep(0.9, 0.78, y) * ws, wk: sstep(JOINT[side].knee.y + 0.035, JOINT[side].knee.y - 0.035, y), wa: sstep(JOINT[side].ankle.y + 0.03, JOINT[side].ankle.y - 0.015, y) }; }
const _q = new THREE.Quaternion(), _v = V(0, 0, 0), XA = V(1, 0, 0);
function rotAbout(p, piv, ang) { if (Math.abs(ang) < 1e-6) return; _q.setFromAxisAngle(XA, ang); p.sub(piv).applyQuaternion(_q).add(piv); }
function rotDir(d, ang) { if (Math.abs(ang) < 1e-6) return; _q.setFromAxisAngle(XA, ang); d.applyQuaternion(_q); }
function deform(p, w, n) { const P = POSE[w.side], J0 = JOINT[w.side];
  rotAbout(p, J0.ankle, -P.a * w.wa); rotAbout(p, J0.knee, P.k * w.wk); rotAbout(p, J0.hip, -P.h * w.wh);
  if (n) { rotDir(n, -P.a * w.wa); rotDir(n, P.k * w.wk); rotDir(n, -P.h * w.wh); } }
const BODY = new THREE.Group(); scene.add(BODY);              // moves forward while walking
function rigged(geo) { const p = geo.attributes.position, n = geo.attributes.normal; const rest = p.array.slice(), restN = n.array.slice(), W = [];
  for (let i = 0; i < p.count; i++) W.push(rigW(rest[i * 3], rest[i * 3 + 1])); geo.userData.rig = { rest, restN, W, key: "" }; return geo; }
function applyRig(geo) { const R = geo.userData.rig, key = JSON.stringify(POSE); if (R.key === key) return; R.key = key; const p = geo.attributes.position.array, n = geo.attributes.normal.array, a = V(0, 0, 0), b = V(0, 0, 0);
  for (let i = 0; i < R.W.length; i++) { a.set(R.rest[i * 3], R.rest[i * 3 + 1], R.rest[i * 3 + 2]); b.set(R.restN[i * 3], R.restN[i * 3 + 1], R.restN[i * 3 + 2]); deform(a, R.W[i], b);
    p[i * 3] = a.x; p[i * 3 + 1] = a.y; p[i * 3 + 2] = a.z; n[i * 3] = b.x; n[i * 3 + 1] = b.y; n[i * 3 + 2] = b.z; }
  geo.attributes.position.needsUpdate = true; geo.attributes.normal.needsUpdate = true; geo.computeBoundingSphere(); }

// skin: physical material + per-pixel detail (pores, fine lines, freckles, redness, a sock below the ankle)
const SKU = { uPatch: { value: 1 }, uO: { value: V(0, 0, 0) }, uD: { value: V(0, 0, 1) }, uU: { value: V(0, 1, 0) }, uW: { value: V(1, 0, 0) }, uEl: { value: new THREE.Vector2(0.094, 0.05) } };
function skinMat() { const m = new THREE.MeshPhysicalMaterial({ color: 0xc9906d, roughness: 0.52, sheen: 0.35, sheenColor: new THREE.Color(0xff9a80), sheenRoughness: 0.6, clearcoat: 0.08, clearcoatRoughness: 0.5 });
  m.onBeforeCompile = (s) => { Object.assign(s.uniforms, SKU);
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nattribute vec3 rest; varying vec3 vRest;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvRest = rest;");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>\n${NOISE}\nvarying vec3 vRest; uniform float uPatch; uniform vec3 uO, uD, uU, uW; uniform vec2 uEl;`)
      .replace("#include <clipping_planes_fragment>", `#include <clipping_planes_fragment>
        if (vRest.y < 0.06) discard;   // the foot is inside the shoe (stops it poking through)
        { vec3 r = vRest - uO; float u = dot(r, uU), v = dot(r, uW); if (uPatch > 0.5 && vRest.x < 0.0 && dot(r, uD) > -0.3 && (u * u) / (uEl.x * uEl.x) + (v * v) / (uEl.y * uEl.y) < 1.0) discard; }`)
      .replace("#include <color_fragment>", `#include <color_fragment>
        { vec3 P = vRest * 60.0; float n = fbm(P), f = fbm(vRest * 400.0);
          vec3 c = diffuseColor.rgb * (0.86 + 0.24 * n); c = mix(c, c * vec3(1.08, 0.86, 0.8), smoothstep(0.55, 0.8, fbm(vRest * 25.0 + 3.0)) * 0.5);
          c *= 1.0 - 0.18 * smoothstep(0.62, 0.7, fbm(vRest * 900.0));               // freckles / pigment specks
          float sock = smoothstep(0.125, 0.118, vRest.y); c = mix(c, vec3(0.42, 0.47, 0.62) * (0.85 + 0.2 * f), sock);
          diffuseColor.rgb = c; }`)
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
        { float e = 0.00035; vec3 P = vRest * 2600.0; float h0 = vor(P), hx = vor(P + vec3(e * 2600.0, 0, 0)), hy = vor(P + vec3(0, e * 2600.0, 0)), hz = vor(P + vec3(0, 0, e * 2600.0));
          vec3 g = vec3(hx - h0, hy - h0, hz - h0) / e; float ln = fbm(vRest * 900.0); g += vec3(0.0, sin(vRest.y * 2200.0 + ln * 6.0), 0.0) * 6.0;
          normal = normalize(normal - 0.00022 * (mat3(viewMatrix) * g)); }`); };
  m.customProgramCacheKey = () => "skin2"; return m; }
const LEGG = (() => { const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(legPos.slice(), 3)); g.setIndex(new THREE.BufferAttribute(legIdx, 1)); g.computeVertexNormals();
  g.setAttribute("rest", new THREE.BufferAttribute(legPos.slice(), 3)); return rigged(g); })();
const LEGS = new THREE.Mesh(LEGG, skinMat()); LEGS.castShadow = LEGS.receiveShadow = true; LEGS.frustumCulled = false; BODY.add(LEGS);

// shorts: a cotton shell offset from the thighs, loose at the hem, with folds; rigged like the skin
const SHORTS = (() => { const P = legPos, I = legIdx, nrm = LEGG.attributes.normal.array, keep = [], map = new Map(), pos = [], rest = [], uv = [];
  for (let t = 0; t < I.length; t += 3) { const ys = [P[I[t] * 3 + 1], P[I[t + 1] * 3 + 1], P[I[t + 2] * 3 + 1]]; if (Math.max(...ys) > 0.5) keep.push(I[t], I[t + 1], I[t + 2]); }
  const idx = keep.map((i) => { if (!map.has(i)) { const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2], nx = nrm[i * 3], ny = nrm[i * 3 + 1], nz = nrm[i * 3 + 2];
      const loose = 0.016 + 0.03 * sstep(0.64, 0.5, y) + 0.004 * Math.sin(y * 60 + Math.atan2(z, x - Math.sign(x) * 0.09) * 5) * sstep(0.7, 0.52, y) + 0.0015 * Math.sin(Math.atan2(z, x - Math.sign(x) * 0.09) * 9 + y * 40);
      const q = [x + nx * loose, Math.max(y + ny * loose * 0.3, 0.5), z + nz * loose]; pos.push(...q); rest.push(...q); uv.push(Math.atan2(z, x - Math.sign(x) * 0.09) / TAU * 2.2, y * 3.2); map.set(i, map.size); } return map.get(i); });
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  g.setAttribute("rest", new THREE.Float32BufferAttribute(rest, 3)); rigged(g);
  const ph = (k, s) => tex(`kit/ph/cotton_jersey/cotton_jersey_${k}_1k.jpg`, s, 3, 3);
  const m = new THREE.MeshStandardMaterial({ map: ph("diff", true), normalMap: ph("nor_gl"), roughnessMap: ph("rough"), color: 0xb9bcc6, side: THREE.DoubleSide, roughness: 0.95 });
  m.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nattribute vec3 rest; varying float vY;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvY = rest.y;");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying float vY;").replace("#include <clipping_planes_fragment>", "#include <clipping_planes_fragment>\nif (vY < 0.515) discard;"); };
  const mesh = new THREE.Mesh(g, m); mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; BODY.add(mesh); return mesh; })();

// hair: ~30k short tapered strands on the lower legs, lying down along the skin (rigged per strand root)
const HAIR = (() => { const N = 14000, P = legPos, I = legIdx, nrm = LEGG.attributes.normal.array, roots = [], dirs = [], norms = [];
  const tri = []; let area = 0; for (let t = 0; t < I.length; t += 3) { const a = V(P[I[t] * 3], P[I[t] * 3 + 1], P[I[t] * 3 + 2]), b = V(P[I[t + 1] * 3], P[I[t + 1] * 3 + 1], P[I[t + 1] * 3 + 2]), c = V(P[I[t + 2] * 3], P[I[t + 2] * 3 + 1], P[I[t + 2] * 3 + 2]);
    if (a.y < 0.15 || a.y > 0.56) continue; const ar = b.clone().sub(a).cross(c.clone().sub(a)).length() / 2; area += ar; tri.push([t, a, b, c, area]); }
  H.reseed(11); for (let i = 0; i < N; i++) { const r = H.rnd() * area; let lo = 0, hi = tri.length - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (tri[m][4] < r) lo = m + 1; else hi = m; }
    const [t, a, b, c] = tri[lo]; let u = H.rnd(), v = H.rnd(); if (u + v > 1) { u = 1 - u; v = 1 - v; } const p = a.clone().multiplyScalar(1 - u - v).addScaledVector(b, u).addScaledVector(c, v);
    const n = V(0, 0, 0); for (const k of [0, 1, 2]) n.add(V(nrm[I[t + k] * 3], nrm[I[t + k] * 3 + 1], nrm[I[t + k] * 3 + 2])); n.normalize();
    const d = V(0, -1, 0).addScaledVector(n, 0.55).add(V((H.rnd() - 0.5) * 0.8, 0, (H.rnd() - 0.5) * 0.8)); d.sub(n.clone().multiplyScalar(d.dot(n) * 0.75)).normalize();
    roots.push(p); dirs.push(d); norms.push(n); }
  const g = new THREE.BufferGeometry(); const L = 8, pos = [], idx = [], ts = [];   // one strand: a thin ribbon, root → tip
  for (let k = 0; k <= L; k++) { const s = k / L; pos.push(-1, s, 0, 1, s, 0); ts.push(s, s); if (k < L) { const a = k * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("ts", new THREE.Float32BufferAttribute(ts, 1)); g.setIndex(idx);
  const m = new THREE.ShaderMaterial({ side: THREE.DoubleSide, transparent: true, depthWrite: false, uniforms: { uSun: { value: SUN }, uA: { value: 1 } },
    vertexShader: `attribute float ts; attribute vec3 iRoot, iDir, iNrm; attribute float iLen; varying float vT; varying vec3 vT3; varying vec3 vW;
      void main(){ vT = ts; float L = iLen; vec3 side = normalize(cross(iDir, iNrm)); vec3 p = iRoot + iNrm * 0.00015 + iDir * L * ts + iNrm * L * 0.18 * ts * ts * 0.0 - iNrm * L * 0.12 * ts * ts;
        float w = 0.000022 * (1.0 - ts * 0.8); p += side * position.x * w; vec4 wp = modelMatrix * vec4(p, 1.0); vW = wp.xyz; vT3 = normalize(mat3(modelMatrix) * iDir); gl_Position = projectionMatrix * viewMatrix * wp; }`,
    fragmentShader: `uniform vec3 uSun; uniform float uA; varying float vT; varying vec3 vT3; varying vec3 vW; void main(){ vec3 v = normalize(cameraPosition - vW); vec3 h = normalize(uSun + v);
      float th = dot(vT3, h); float spec = pow(sqrt(max(0.0, 1.0 - th * th)), 60.0); vec3 c = vec3(0.13, 0.085, 0.055) * (0.55 + 0.6 * max(dot(vT3, uSun), 0.0) * 0.0 + 0.6) + vec3(0.6, 0.5, 0.4) * spec * 0.5;
      gl_FragColor = vec4(c * 0.7, (1.0 - vT * 0.7) * 0.75 * uA); }` });
  const ig = new THREE.InstancedBufferGeometry().copy(g); ig.instanceCount = N;
  const R = new Float32Array(N * 3), D = new Float32Array(N * 3), NN = new Float32Array(N * 3), Ln = new Float32Array(N);
  roots.forEach((p, i) => { R.set([p.x, p.y, p.z], i * 3); D.set([dirs[i].x, dirs[i].y, dirs[i].z], i * 3); NN.set([norms[i].x, norms[i].y, norms[i].z], i * 3); Ln[i] = 0.005 + hash(i) * 0.007; });
  ig.setAttribute("iRoot", new THREE.InstancedBufferAttribute(R, 3)); ig.setAttribute("iDir", new THREE.InstancedBufferAttribute(D, 3)); ig.setAttribute("iNrm", new THREE.InstancedBufferAttribute(NN, 3)); ig.setAttribute("iLen", new THREE.InstancedBufferAttribute(Ln, 1));
  const mesh = new THREE.Mesh(ig, m); mesh.frustumCulled = false; mesh.renderOrder = 3; BODY.add(mesh);
  mesh.userData = { rest: R.slice(), restD: D.slice(), restN: NN.slice(), W: roots.map((p) => rigW(p.x, p.y)), key: "" }; return mesh; })();
function rigHair() { const U = HAIR.userData, key = JSON.stringify(POSE); if (U.key === key) return; U.key = key; const g = HAIR.geometry, R = g.attributes.iRoot.array, D = g.attributes.iDir.array, NN = g.attributes.iNrm.array, a = V(0, 0, 0), d = V(0, 0, 0), n = V(0, 0, 0);
  for (let i = 0; i < U.W.length; i++) { a.fromArray(U.rest, i * 3); d.fromArray(U.restD, i * 3); n.fromArray(U.restN, i * 3); const w = U.W[i], P = POSE[w.side], J0 = JOINT[w.side];
    deform(a, w, n); rotDir(d, -P.a * w.wa); rotDir(d, P.k * w.wk); rotDir(d, -P.h * w.wh); a.toArray(R, i * 3); d.toArray(D, i * 3); n.toArray(NN, i * 3); }
  g.attributes.iRoot.needsUpdate = g.attributes.iDir.needsUpdate = g.attributes.iNrm.needsUpdate = true; }

// sneakers (Printables #1333479): scaled to the foot, coloured by height (gum outsole, white midsole, white leather upper)
const SHOE = await (async () => { const pos = new Float32Array(await (await fetch("ref/sneaker_pos.bin")).arrayBuffer()), idx = new Uint32Array(await (await fetch("ref/sneaker_idx.bin")).arrayBuffer());
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setIndex(new THREE.BufferAttribute(idx, 1));
  g.rotateX(-Math.PI / 2); g.rotateY(Math.PI); g.computeBoundingBox(); const bb = g.boundingBox, c = V(0, 0, 0); bb.getCenter(c); g.translate(-c.x, -bb.min.y, -c.z); g.scale(0.0178, 0.0178, 0.0178); g.computeVertexNormals(); g.computeBoundingBox();
  const ph = (k, s) => tex(`kit/ph/leather_white/leather_white_${k}_1k.jpg`, s, 4, 4);
  const m = new THREE.MeshStandardMaterial({ map: ph("diff", true), normalMap: ph("nor_gl"), roughnessMap: ph("rough"), color: 0xf2f0ea, roughness: 0.6 });
  const top = g.boundingBox.max.y; m.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vL;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvL = position;");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vL;").replace("#include <color_fragment>", `#include <color_fragment>
      if (vL.y < 0.008) diffuseColor.rgb = vec3(0.62, 0.45, 0.28); else if (vL.y < 0.03) diffuseColor.rgb = vec3(0.95, 0.94, 0.92);`); };
  return { g, m }; })();
const SHOES = {}; for (const s of ["R", "L"]) { const m = new THREE.Mesh(SHOE.g, SHOE.m); m.castShadow = true; BODY.add(m); SHOES[s] = m; }
const SHOEFIT = {}; for (const sd of ["R", "L"]) { const pts = []; for (let i = 0; i < legPos.length; i += 3) if (legPos[i + 1] < 0.05 && (sd === "R" ? legPos[i] < 0 : legPos[i] > 0)) pts.push([legPos[i], legPos[i + 2]]);
  const mx = pts.reduce((s, p) => s + p[0], 0) / pts.length, mz = pts.reduce((s, p) => s + p[1], 0) / pts.length; let sxx = 0, sxz = 0, szz = 0; for (const [x, z] of pts) { sxx += (x - mx) ** 2; sxz += (x - mx) * (z - mz); szz += (z - mz) ** 2; }
  let yaw = 0.5 * Math.atan2(2 * sxz, szz - sxx); SHOEFIT[sd] = { p: V(mx, -0.016, mz - 0.03), yaw }; }
function placeShoes() { for (const s of ["R", "L"]) { const P = POSE[s], m = SHOES[s], F0 = SHOEFIT[s], w = { side: s, wh: 1, wk: 1, wa: 1 }; const p = F0.p.clone(); deform(p, w);
    m.position.copy(p); m.quaternion.setFromAxisAngle(XA, -P.h + P.k - P.a).multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), F0.yaw)); } }

// walking: hip / knee / ankle angles of a relaxed gait; BODY moves forward
function gait(t, speed = 1, amp = 1) { const ph = t * TAU * 0.95 * speed;
  for (const [s, o] of [["R", 0], ["L", Math.PI]]) { const p = ph + o, P = POSE[s]; P.h = 0.3 * Math.sin(p) * amp; const sw = Math.atan2(Math.sin(p + 0.6), Math.cos(p + 0.6));
    P.k = (0.06 + 0.55 * Math.exp(-(sw * sw) / 0.4)) * amp; P.a = (0.15 * Math.sin(p - 0.4)) * amp; } }
function stand() { for (const s of ["R", "L"]) Object.assign(POSE[s], { h: 0, k: 0, a: 0 }); }
function updateBody() { applyRig(LEGG); applyRig(SHORTS.geometry); rigHair(); placeShoes(); }

// =====================================================================================================================
// THE WOUND PATCH: a fine grid laid exactly on the real calf (ref/patch_depth.bin, sampled from the same mesh), where the
// cut, the swelling, the new tissue, the vessels and the scar are modelled. The leg skips this ellipse; the patch fills it.
// =====================================================================================================================
const PJ = await (await fetch("ref/patch.json")).json(), PD = new Float32Array(await (await fetch("ref/patch_depth.bin")).arrayBuffer());
const PO = V(...PJ.O), PDIR = V(...PJ.D), PU = V(...PJ.U), PW = V(...PJ.W), EL = { u: 0.094, v: 0.05 };
Object.assign(SKU, {}); SKU.uO.value.copy(PO); SKU.uD.value.copy(PDIR); SKU.uU.value.copy(PU); SKU.uW.value.copy(PW); SKU.uEl.value.set(EL.u, EL.v);
const d0 = (u, v) => { const x = clamp((u + PJ.HU) / (2 * PJ.HU)) * (PJ.NU - 1), y = clamp((v + PJ.HV) / (2 * PJ.HV)) * (PJ.NV - 1), i = Math.min(Math.floor(x), PJ.NU - 2), j = Math.min(Math.floor(y), PJ.NV - 2), fx = x - i, fy = y - j;
  const g = (a, b) => PD[(j + b) * PJ.NU + i + a]; return lerp(lerp(g(0, 0), g(1, 0), fx), lerp(g(0, 1), g(1, 1), fx), fy); };
const baseP = (u, v) => PO.clone().addScaledVector(PU, u).addScaledVector(PW, v).addScaledVector(PDIR, -d0(u, v));
// the wound, in patch coordinates (u along it, v across, metres)
const WL = 0.058;                                                             // half length (≈ 11.6 cm cut)
const WS = { gap: 0.0032, sw: 0, fill: 0, yel: 0, ves: 0, blood: 1, scar: 0, heal: 0, red: 0 };   // state, set by the timeline
const vc = (u) => 0.0032 * Math.sin(u * 38 + 0.4) + 0.0013 * Math.sin(u * 95 + 1.3);
const tau = (u) => Math.sqrt(Math.max(0, 1 - (u / WL) ** 2));
// stitch geometry in MATERIAL coordinates (where the skin was before it was pulled)
const NST = 10, U0 = -0.052, DU = 0.0115, BITE = 0.0034;
const ST = { done: 0, pass: 0, loose: 1, removed: new Array(NST + 1).fill(0), tail: 1, tailCut: 0, tailFall: 0, needle: 0 };
// current half-gap: each bite already sewn snugs its part of the cut (half closed); the final pull closes it all
const sewnAt = (u) => sstep(U0 + ST.done * DU + 0.006, U0 + ST.done * DU - 0.006, u);
const gapAt = (u) => WS.gap * Math.pow(tau(u), 0.8) * (1 - 0.656 * Math.max(0.5 * sewnAt(u), 1 - ST.loose));
const G0at = (u) => 0.0032 * Math.pow(tau(u), 0.8);                          // the cut's half-width as made (material)
const B0 = (u) => G0at(u) + BITE;
// tension of each bite: pulled tight → 1 (until that stitch is cut out)
const bTen = (k) => clamp((ST.done - k + 0.6) * 1.6) * (0.55 + 0.45 * (1 - ST.loose)) * (1 - clamp(ST.removed[Math.max(0, k - 1)] * 1.5)) * (1 - 0.4 * WS.heal);
// THE STRETCH MAP: a skin point at material offset dv from the cut line now sits at dv' (edges pulled together; skin up to
// ~1.5 cm away is dragged along, less the further it is; extra pull right at each bite)
function mapDv(u, dv) { const G = G0at(u), g = gapAt(u), a = Math.abs(dv), sg = Math.sign(dv) || 1; let out;
  if (G < 1e-6) return dv; if (a < G) out = dv * (g / G); else { const c = G - g; out = sg * (a - c * Math.exp(-(a - G) / 0.011)); }
  // bites: tissue pulled toward the thread line
  const uu = (u - U0) / DU, k = Math.round(uu); if (k >= 0 && k <= NST) { const du = (uu - k) * DU, d = Math.hypot(du, a - B0(u)); out -= sg * bTen(k) * 0.0011 * Math.exp(-((d / 0.0034) ** 2)); }
  return out; }
function hAt(u, v) { const dv = v - vc(u), a = Math.abs(dv), t = tau(u), G = G0at(u), g = gapAt(u), close = G > 1e-6 ? g / G : 0;
  let h = WS.sw * (0.0034 * Math.pow(t, 0.7) * Math.exp(-(((a - G - 0.0032) / 0.0048) ** 2)) + 0.0012 * t * Math.exp(-((dv / 0.015) ** 2)));
  const tight = 1 - ST.loose; h += tight * (1 - WS.heal) * 0.0007 * t * Math.exp(-(((a - G) / 0.0016) ** 2));          // the edges roll up (everted) when pulled together
  if (G > 1e-5) { const depth = -0.0038 * Math.pow(t, 0.6) * (1 - WS.fill) * Math.pow(close, 0.55); const k = sstep(G - 0.00045, G + 0.0006, a);
    const inside = depth * Math.sqrt(Math.max(0, 1 - (a / G) ** 2)) + (1 - close) * 0.0004 * t; h = lerp(inside + WS.fill * WS.sw * 0.0012 * t, h, k); }
  // dimples where the thread bites in, with fine tension wrinkles around them
  const uu = (u - U0) / DU; for (let k = Math.max(0, Math.floor(uu) - 1); k <= Math.min(NST, Math.ceil(uu) + 1); k++) { const tk = bTen(k); if (tk <= 0) continue; const du = (uu - k) * DU;
    for (const sg of [-1, 1]) { if (sg * dv < 0) continue; const d = Math.hypot(du, a - B0(U0 + k * DU)); h -= tk * 0.0011 * Math.exp(-((d / 0.0014) ** 2)); h += tk * 0.0002 * Math.sin(d * TAU / 0.0017) * Math.exp(-d / 0.0035) * sstep(0.0008, 0.002, d); } }
  return h; }
const PAT = (() => { const NU = 340, NV = 230, pos = new Float32Array(NU * NV * 3), rest = new Float32Array(NU * NV * 3), wuv = new Float32Array(NU * NV * 2), idx = [];
  const U2 = [], V2 = []; for (let i = 0; i < NU; i++) { const s = i / (NU - 1) * 2 - 1; U2.push(s * EL.u * 1.02); } for (let j = 0; j < NV; j++) { const s = j / (NV - 1) * 2 - 1; V2.push(Math.sign(s) * Math.pow(Math.abs(s), 1.9) * EL.v * 1.02); }
  for (let j = 0; j < NV; j++) for (let i = 0; i < NU; i++) { const k = j * NU + i, b = baseP(U2[i], V2[j]); rest.set([b.x, b.y, b.z], k * 3); pos.set([b.x, b.y, b.z], k * 3); wuv.set([U2[i], V2[j]], k * 2);
    if (i < NU - 1 && j < NV - 1) idx.push(k, k + NU, k + 1, k + 1, k + NU, k + NU + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("rest", new THREE.BufferAttribute(rest, 3)); g.setAttribute("wuv", new THREE.BufferAttribute(wuv, 2)); g.setIndex(idx); g.computeVertexNormals();
  const m = skinMat(); const prev = m.onBeforeCompile; m.polygonOffset = true; m.polygonOffsetFactor = -1; m.polygonOffsetUnits = -2;
  const WU = { uGap: { value: 0 }, uSw: { value: 0 }, uFill: { value: 0 }, uYel: { value: 0 }, uVes: { value: 0 }, uBlood: { value: 0 }, uScar: { value: 0 }, uHeal: { value: 0 }, uRed: { value: 0 }, uWL: { value: WL }, uTen: { value: 0 } };
  m.onBeforeCompile = (s, r) => { prev(s, r); Object.assign(s.uniforms, WU); s.uniforms.uPatch = { value: 0 };
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nattribute vec2 wuv; varying vec2 vW;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvW = wuv;");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>
        varying vec2 vW; uniform float uGap, uSw, uFill, uYel, uVes, uBlood, uScar, uHeal, uRed, uWL, uTen;
        float vcf(float u){ return 0.0032 * sin(u * 38.0 + 0.4) + 0.0013 * sin(u * 95.0 + 1.3); }`)
      .replace("#include <clipping_planes_fragment>", `#include <clipping_planes_fragment>
        if ((vW.x * vW.x) / (${(EL.u * EL.u).toFixed(6)}) + (vW.y * vW.y) / (${(EL.v * EL.v).toFixed(6)}) >= 1.0) discard;`)
      .replace("diffuseColor.rgb = c; }", `
          float u = vW.x, dv = vW.y - vcf(u), a = abs(dv), t = sqrt(max(0.0, 1.0 - (u / uWL) * (u / uWL))); float g = 0.0032 * pow(t, 0.8);
          // skin pales where the stitches pull it (blanching), strongest near each bite
          { float uu = (u + 0.052) / 0.0115; float du = (uu - floor(uu + 0.5)) * 0.0115; float d = length(vec2(du, a - g - 0.0034)); c = mix(c, c * 1.15 + vec3(0.04, 0.03, 0.03), uTen * exp(-d * d / 0.0000081) * 0.7 * step(0.0, 10.4 - uu)); }
          // redness around the cut: inflammation spreading out, then fading
          float red = (uSw * 0.85 + uRed) * t * exp(-pow(dv / (0.006 + 0.008 * uSw), 2.0)); c = mix(c, vec3(0.78, 0.22, 0.24) * (0.8 + 0.3 * fbm(vec3(vW * 300.0, 2.0))), clamp(red, 0.0, 0.85));
          // fresh blood at the edges
          c = mix(c, vec3(0.42, 0.02, 0.03), uBlood * t * smoothstep(0.004, 0.0, a - g) * smoothstep(0.35, 0.6, fbm(vec3(vW * 420.0, 5.0))) * 0.9);
          // inside the gap: wet flesh → yellow connective tissue/collagen → red vessels → pink new tissue
          float inG = smoothstep(g + 0.0002, g - 0.00015, a) * step(0.00003, g) * step(0.00002, uGap);
          float rim = smoothstep(g + 0.0005, g + 0.0001, a) * (1.0 - inG) * step(0.00002, uGap) * (1.0 - uHeal);   // the cut edge: pale epidermis layer
          float fl = fbm(vec3(vW * 900.0, 1.0)); vec3 flesh = mix(vec3(0.30, 0.02, 0.03), vec3(0.62, 0.08, 0.08), fl); flesh = mix(flesh, vec3(0.85, 0.72, 0.35), smoothstep(0.62, 0.72, fbm(vec3(vW * 1400.0, 3.0))) * smoothstep(0.6, 0.0, a / max(g, 1e-5)) * 0.7);   // fat globules deep in the cut
          vec3 yel = mix(vec3(0.86, 0.72, 0.28), vec3(0.98, 0.9, 0.55), smoothstep(0.3, 0.7, fbm(vec3(vW.x * 2500.0, vW.y * 300.0, 3.0)))) * (0.75 + 0.35 * sin(vW.x * 3000.0 + fbm(vec3(vW * 800.0, 4.0)) * 6.0));
          float vn = fbm(vec3(vW * vec2(420.0, 900.0), 9.0)); float vn2 = fbm(vec3(vW * vec2(900.0, 1900.0), 13.0)); float vein = max(smoothstep(0.05, 0.0, abs(vn - 0.5)), smoothstep(0.035, 0.0, abs(vn2 - 0.5)) * 0.8) * smoothstep(1.0 - uVes, 1.08 - uVes, fbm(vec3(vW * 120.0, 7.0)) + 0.25);
          vec3 inner = mix(flesh, yel, uYel); inner *= mix(0.45 + 0.55 * smoothstep(0.0, 1.0, a / max(g, 1e-5)), 1.0, uFill); inner = mix(inner, vec3(0.85, 0.06, 0.05), vein * uVes); inner = mix(inner, c * vec3(1.04, 0.74, 0.72), uHeal);
          c = mix(c, inner, inG); c = mix(c, vec3(0.93, 0.8, 0.72), rim * 0.55);
          // the scar line once closed
          c = mix(c, c * vec3(1.05, 0.72, 0.72), uScar * t * exp(-pow(dv / 0.0013, 2.0)) * 0.9);
          diffuseColor.rgb = c; }`)
      .replace("#include <roughnessmap_fragment>", `#include <roughnessmap_fragment>
          { float u = vW.x, dv = vW.y - vcf(u), t = sqrt(max(0.0, 1.0 - (u / uWL) * (u / uWL))); float wet0 = 0.0; float wet = smoothstep(0.0032 * pow(t, 0.8) + 0.0012, 0.0032 * pow(t, 0.8) - 0.0003, abs(dv)) * step(0.00003, uGap) * (1.0 - uHeal);
            roughnessFactor = mix(roughnessFactor, 0.12, wet); }`); };
  m.customProgramCacheKey = () => "patch4"; m.userData.WU = WU;
  const mesh = new THREE.Mesh(g, m); mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; mesh.userData = { NU, NV, U2, V2, key: "" }; return mesh; })();
const WOUND = new THREE.Group(); BODY.add(WOUND); WOUND.add(PAT); WOUND.matrixAutoUpdate = false;
function updatePatch() { const key = JSON.stringify([WS, ST.loose, ST.done, ST.removed]); const U = PAT.userData; const WU = PAT.material.userData.WU;
  WU.uGap.value = WS.gap; WU.uSw.value = WS.sw; WU.uFill.value = WS.fill; WU.uYel.value = WS.yel; WU.uVes.value = WS.ves; WU.uBlood.value = WS.blood; WU.uScar.value = WS.scar; WU.uHeal.value = WS.heal; WU.uRed.value = WS.red; WU.uTen.value = Math.max(0.55 * clamp(ST.done / NST * 3), 1 - ST.loose) * (1 - WS.heal) * (ST.done > 0.3 ? 1 : 0);
  if (U.key === key) return; U.key = key; const p = PAT.geometry.attributes.position.array, r = PAT.geometry.attributes.rest.array;
  for (let j = 0; j < U.NV; j++) for (let i = 0; i < U.NU; i++) { const k = j * U.NU + i, u = U.U2[i], v = U.V2[j], q = SPm(u, v); p[k * 3] = q.x; p[k * 3 + 1] = q.y; p[k * 3 + 2] = q.z; }
  PAT.geometry.attributes.position.needsUpdate = true; PAT.geometry.computeVertexNormals(); }
// a point on the (displaced) skin, lifted along the outward direction
// a skin point given in MATERIAL coordinates → where it is now (stretched), lifted along the outward direction
const SPm = (u, v, lift = 0) => baseP(u, vc(u) + mapDv(u, v - vc(u))).addScaledVector(PDIR, hAt(u, v) + lift);
const SP = SPm;
// the shin carries the wound rigidly while walking
const _m1 = new THREE.Matrix4(), _m2 = new THREE.Matrix4(), _t = new THREE.Matrix4();
function shinMatrix() { const P = POSE.R, J0 = JOINT.R; const rot = (piv, ang) => new THREE.Matrix4().makeTranslation(piv.x, piv.y, piv.z).multiply(new THREE.Matrix4().makeRotationX(ang)).multiply(new THREE.Matrix4().makeTranslation(-piv.x, -piv.y, -piv.z));
  return rot(J0.hip, -P.h).multiply(rot(J0.knee, P.k)); }

// =====================================================================================================================
// THE STITCHES: one continuous running suture (blue nylon), over the top diagonally, under the skin straight across.
// The curved needle passes through each bite; then the thread is pulled tight and the gap closes.
// =====================================================================================================================
const Lp = (k, lift = 0) => { const u = U0 + k * DU; return SPm(u, vc(u) - B0(u), lift); };
const Rp = (k, lift = 0) => { const u = U0 + k * DU; return SPm(u, vc(u) + B0(u), lift); };
function overArc(k, loose, pts, n = 14) { const a = Lp(k), b = Rp(k + 1); for (let i = 0; i <= n; i++) { const s = i / n, u = lerp(U0 + k * DU, U0 + (k + 1) * DU, s), v = lerp(vc(U0 + k * DU) - B0(U0 + k * DU), vc(U0 + (k + 1) * DU) + B0(U0 + (k + 1) * DU), s);
    const lk = loose * (1 - 0.6 * clamp((ST.done - k - 1.2) * 1.2)); const lift = -0.0004 + Math.sin(Math.PI * s) * (0.0009 + 0.0042 * lk) + (s < 0.1 || s > 0.9 ? -0.0004 : 0); pts.push(SP(u, v, lift)); } }
function underArc(k, pts, n = 8) { const a = Rp(k), b = Lp(k); for (let i = 1; i < n; i++) { const s = i / n, p = a.clone().lerp(b, s).addScaledVector(PDIR, -0.0028 * Math.sin(Math.PI * s) - 0.0006); pts.push(p); } }
// the curved needle (3/8 circle, Ø ≈ 19 mm, tapered, swaged end) — generic surgical needle
const NEEDLE = (() => { const g = new THREE.Group(); const r = 0.0095, pts = []; for (let i = 0; i <= 40; i++) { const a = -Math.PI * 0.375 * 2 * (i / 40); pts.push(V(Math.cos(a) * r, Math.sin(a) * r, 0)); }
  const geo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 60, 0.00042, 10, false); const p = geo.attributes.position, n = geo.parameters.tubularSegments;
  for (let i = 0; i < p.count; i++) { const seg = Math.floor(i / 11) / n; const c = pts[Math.round(seg * 40)]; const k = seg > 0.85 ? 1 - (seg - 0.85) / 0.15 : 1; p.setXYZ(i, c.x + (p.getX(i) - c.x) * k, c.y + (p.getY(i) - c.y) * k, p.getZ(i) * k); }
  geo.computeVertexNormals(); const m = new THREE.Mesh(geo, new THREE.MeshPhysicalMaterial({ color: 0xd8dde3, metalness: 1, roughness: 0.22 })); m.castShadow = true; g.add(m);
  g.userData = { r, eye: pts[0].clone(), tip: pts[40].clone() }; WOUND.add(g); g.visible = false; return g; })();
// needle pose for pass k at s∈[0,1]: rotates about an axis along the wound through a centre above the skin, tip enters right, exits left
function needlePose(k, s) { const u = U0 + k * DU, R0 = Rp(k), L0 = Lp(k), mid = R0.clone().lerp(L0, 0.5), half = R0.distanceTo(L0) / 2, r = NEEDLE.userData.r, up = Math.sqrt(Math.max(r * r - half * half, 0));
  const C = mid.clone().addScaledVector(PDIR, up); const across = L0.clone().sub(R0).normalize(); const nrm = PDIR.clone();
  // in the plane (across, nrm): angle of R0 and L0 seen from C
  const ang = (p) => { const d = p.clone().sub(C); return Math.atan2(d.dot(nrm), d.dot(across)); }; const aR = ang(R0), aL = ang(L0) + TAU * (ang(L0) < aR ? 1 : 0);
  const tipA = lerp(aR - 0.35, aL + 1.9, s); // tip sweeps from above R, through the skin, out past L
  const M = new THREE.Matrix4().makeBasis(across, nrm, across.clone().cross(nrm)); NEEDLE.position.copy(C); NEEDLE.quaternion.setFromRotationMatrix(M);
  // local needle points lie on angles 0 (eye) … −3π/4 (tip): rotate so the tip sits at tipA
  NEEDLE.rotateZ(tipA + Math.PI * 0.75); NEEDLE.updateMatrix(); return NEEDLE.userData.eye.clone().applyMatrix4(NEEDLE.matrix); }
const THREAD = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshPhysicalMaterial({ color: 0x1b3f9e, roughness: 0.25, clearcoat: 0.8, clearcoatRoughness: 0.2, sheen: 0.4, sheenColor: new THREE.Color(0x6b8cff) }));
THREAD.castShadow = true; THREAD.frustumCulled = false; WOUND.add(THREAD);
// a light glint that runs along the thread as it is pulled tight (uv.x = along the thread)
const GL = { uG: { value: -1 }, uGA: { value: 0 } };
THREAD.material.onBeforeCompile = (sh0) => { Object.assign(sh0.uniforms, GL); sh0.vertexShader = sh0.vertexShader.replace("#include <common>", "#include <common>\nvarying float vAlong;").replace("#include <uv_vertex>", "#include <uv_vertex>\nvAlong = uv.x;");
  sh0.fragmentShader = sh0.fragmentShader.replace("#include <common>", "#include <common>\nvarying float vAlong; uniform float uG, uGA;").replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance += vec3(0.55, 0.75, 1.0) * uGA * exp(-pow((vAlong - uG) / 0.035, 2.0));"); };
THREAD.material.customProgramCacheKey = () => "thread-glint";
// blood beads at each puncture (appear as the needle comes through, wiped away later)
const BEADS = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 16, 12), new THREE.MeshPhysicalMaterial({ color: 0x7a0508, roughness: 0.06, clearcoat: 1, clearcoatRoughness: 0.03, sheen: 0.3, sheenColor: new THREE.Color(0xff3030) }), 2 * (NST + 1));
BEADS.castShadow = true; BEADS.frustumCulled = false; WOUND.add(BEADS);
function updateBeads(clean) { const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = V(1, 1, 1);
  for (let k = 0; k <= NST; k++) for (const [j, sg] of [[0, -1], [1, 1]]) { const u = U0 + k * DU, born = sg > 0 ? k - 0.45 : k + 0.0; const grow = clamp((ST.done - born) * 2.5) * (1 - clean);
      const r = (0.00035 + 0.00025 * hash(k * 7 + j)) * grow; const p = SPm(u + (hash(k * 3 + j) - 0.5) * 0.0012, vc(u) + sg * (B0(u) + 0.0007), r * 0.55); q.identity(); sc.set(r, r * 0.6, r); m4.compose(p, q, sc); BEADS.setMatrixAt(k * 2 + j, m4); }
  BEADS.instanceMatrix.needsUpdate = true; }
// knots: a few tight throws at the first bite and at the last
const KNOTS = (() => { const g = new THREE.Group(); WOUND.add(g); for (let n = 0; n < 2; n++) { const k = new THREE.Group(); for (let i = 0; i < 3; i++) { const m = new THREE.Mesh(new THREE.TorusGeometry(0.00062, 0.00031, 10, 24), THREAD.material);
      m.rotation.set(hash(n * 9 + i) * 3, hash(n * 5 + i) * 3, i * 1.1); m.position.set((i - 1) * 0.0005, 0, 0); m.castShadow = true; k.add(m); } g.add(k); } return g; })();
function updateKnots() { const [a, b] = KNOTS.children; a.position.copy(Lp(0, 0.0006)); a.visible = THREAD.visible && ST.removed[0] < 0.5;
  b.position.copy(Lp(NST, 0.0006)); b.visible = ST.done >= NST && ST.loose < 0.5 && ST.removed[NST - 1] < 0.5; for (const k of [a, b]) k.quaternion.setFromUnitVectors(V(0, 0, 1), PDIR); }
const PIECES = new THREE.Group(); WOUND.add(PIECES);           // cut stitches flying off at removal
const TAILG = new THREE.Mesh(new THREE.BufferGeometry(), THREAD.material); TAILG.castShadow = true; TAILG.frustumCulled = false; WOUND.add(TAILG);
function threadPath() { const pts = [Lp(0, 0.0004).addScaledVector(PU, -0.0015)]; pts.push(Lp(0, -0.0003));   // knot end at the top
  const full = Math.floor(ST.done); for (let k = 0; k < Math.min(full, NST); k++) { if (ST.removed[k] > 0) { pts.push(Rp(k + 1, -0.002)); continue; } overArc(k, ST.loose, pts); underArc(k + 1, pts); }
  return pts; }
function updateThread() { const key = JSON.stringify([ST, WS.gap, WS.sw]); if (THREAD.userData.key === key) return; THREAD.userData.key = key;
  const pts = threadPath(); let eye = null;
  if (ST.done < NST && ST.needle > 0) { const k = Math.floor(ST.done); const s = ST.done - k;   // s: 0–0.55 over the top toward the next bite, 0.55–1 the needle pass
    if (s < 0.55) { const a = k === 0 ? Lp(0) : Lp(k), b = Rp(k + 1), q = s / 0.55; const tmp = []; overArc(k, 1, tmp); const n = Math.max(2, Math.round(q * (tmp.length - 1))); pts.push(...tmp.slice(0, n)); eye = tmp[n - 1].clone().addScaledVector(PDIR, 0.001 + 0.006 * Math.sin(Math.PI * q));
      NEEDLE.visible = true; const e0 = needlePose(k + 1, 0); NEEDLE.position.add(eye.clone().sub(e0)); NEEDLE.updateMatrix(); }
    else { const q = (s - 0.55) / 0.45; const tmp = []; overArc(k, 1, tmp); pts.push(...tmp); eye = needlePose(k + 1, q); NEEDLE.visible = true; } pts.push(eye); }
  else NEEDLE.visible = false;
  // the free end: from the last bite out to the right (to the needle, off-screen) until it is snipped
  if (ST.done >= NST && ST.tail > 0 && !ST.tailCut) { const last = pts[pts.length - 1]; const far = last.clone().addScaledVector(PW, 0.08).addScaledVector(PU, -0.03).addScaledVector(PDIR, 0.02 * ST.tail); pts.push(last.clone().lerp(far, 0.3).addScaledVector(PDIR, 0.004), far); }
  if (pts.length < 2) { THREAD.visible = false; return; } THREAD.visible = true;
  const segs = Math.min(1600, pts.length * 4); THREAD.geometry.dispose(); THREAD.geometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, "centripetal"), segs, 0.00033, 8, false);
  // the snipped tail, falling away
  if (ST.tailCut) { const last = pts[pts.length - 1], f = ST.tailFall; const t0 = []; for (let i = 0; i <= 12; i++) { const s = i / 12; t0.push(last.clone().addScaledVector(PW, 0.004 + 0.07 * s).addScaledVector(PU, -0.025 * s - 0.06 * f * f).addScaledVector(PDIR, 0.006 * Math.sin(s * 3) + 0.02 * f)); }
    TAILG.visible = f < 1; TAILG.geometry.dispose(); TAILG.geometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(t0), 40, 0.00033, 8, false); } else TAILG.visible = false; }
// removal: each over-the-top stitch is snipped and lifted away
function updateRemoval() { while (PIECES.children.length) { const c = PIECES.children.pop(); c.geometry.dispose(); }
  for (let k = 0; k < NST; k++) { const r = ST.removed[k]; if (r <= 0) continue; if (r >= 1) continue; const tmp = []; overArc(k, 0, tmp, 10); const lift = PDIR.clone().multiplyScalar(0.03 * r * r).addScaledVector(PW, 0.02 * r);
    const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(tmp.map((p) => p.clone().add(lift))), 24, 0.00033, 6, false); const m = new THREE.Mesh(g, THREAD.material); PIECES.add(m); } }

// the scissors (Printables #88179, CC BY): two blades turning about the pivot (found at x = 13 mm, y = −1 mm)
const SCI = await (async () => { const d = await (await fetch("ref/scissors.json")).json(); const mk = (o) => { const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(o.v, 3)); g.setIndex(o.f); g.translate(-0.013, 0.001, 0); g.computeVertexNormals(); return g; };
  const steel = new THREE.MeshPhysicalMaterial({ color: 0xcfd5dc, metalness: 1, roughness: 0.18, clearcoat: 0.3 }); const grp = new THREE.Group(); const bg = mk(d.blade);
  const a = new THREE.Mesh(bg, steel), b = new THREE.Mesh(bg, steel); bg.rotateZ(Math.PI); b.scale.set(1, -1, -1); a.position.z = 0.0019; b.position.z = -0.0019; a.castShadow = b.castShadow = true;
  const pin = new THREE.Mesh(mk(d.pin), steel); grp.add(a, b, pin); grp.scale.setScalar(0.72); grp.userData = { a, b }; WOUND.add(grp); grp.visible = false; return grp; })();
function scissors(open, pos, q) { SCI.visible = true; SCI.position.copy(pos); SCI.quaternion.copy(q); SCI.userData.a.rotation.z = open * 0.32; SCI.userData.b.rotation.z = -open * 0.32; }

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
