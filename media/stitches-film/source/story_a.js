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
