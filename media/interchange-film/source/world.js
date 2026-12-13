// The land around the crossroads, at real size: an outdoor sky (sun, haze, clouds), terrain with fields and hedgerows, trees,
// houses that appear as the village becomes a town, and office towers as it becomes a city. Everything that "grows" has an
// era (0 village, 1 town, 2 highway town, 3 suburb, 4 city) and rises out of the ground when its era arrives (the time
// dimension of the story). Clear zones keep every road corridor free of buildings and trees.
import { THREE, H } from "./kit/hd.js";
const { V, clamp, smooth, lerp } = H;
let sd = 11; const R = () => ((sd = (sd * 16807) % 2147483647) / 2147483647);

// ---------------------------------------------------------------- sky + light
export function sky(scene) {
  const SUN = V(-0.45, 0.62, 0.64).normalize();
  const m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false, uniforms: { sun: { value: SUN } },
    vertexShader: `varying vec3 vD; void main(){ vD = normalize(position); vec4 p = projectionMatrix * modelViewMatrix * vec4(position,1.0); gl_Position = p.xyww; }`,
    fragmentShader: `uniform vec3 sun; varying vec3 vD;
      float hs(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
      float ns(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(hs(i), hs(i+vec2(1,0)), f.x), mix(hs(i+vec2(0,1)), hs(i+vec2(1,1)), f.x), f.y); }
      float fbm(vec2 p){ float a = 0.5, s = 0.0; for (int i = 0; i < 5; i++){ s += a * ns(p); p *= 2.03; a *= 0.5; } return s; }
      void main(){ vec3 d = normalize(vD); float y = max(d.y, 0.0);
        vec3 zen = vec3(0.12, 0.3, 0.68), hor = vec3(0.6, 0.74, 0.92);
        vec3 c = mix(hor, zen, pow(y, 0.38));
        float sd = max(dot(d, sun), 0.0); c += vec3(1.0, 0.85, 0.6) * (pow(sd, 900.0) * 30.0 + pow(sd, 12.0) * 0.35);
        if (d.y > 0.0) { vec2 uv = d.xz / (d.y + 0.12) * 1.6; float cl = smoothstep(0.56, 0.8, fbm(uv * 0.7 + 3.0)); c = mix(c, vec3(1.0, 0.99, 0.97) * (0.85 + 0.25 * sd), cl * 0.85 * smoothstep(0.0, 0.25, d.y)); }
        if (d.y < 0.0) c = mix(hor, vec3(0.45, 0.5, 0.45), clamp(-d.y * 4.0, 0.0, 1.0));
        gl_FragColor = vec4(pow(c, vec3(2.2)) * 1.25, 1.0); }` });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(5000, 48, 24), m); dome.frustumCulled = false; dome.renderOrder = -10; scene.add(dome);
  scene.fog = new THREE.FogExp2(0xa9bfd8, 0.00038);
  return { SUN, dome };
}

// ---------------------------------------------------------------- terrain
const tex = (w, h, draw, rep = 1) => { const t = H.canvasTex(w, h, draw); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep, rep); return t; };
export function ground(scene, size = 6000) {
  // macro colour: fields of crops, pasture, ploughed soil, hedgerows (2048 px over 2.4 km ≈ 1.2 m/px), grass near the roads
  const SPAN = 2400;
  const macro = tex(2048, 2048, (g, w, h) => {
    g.fillStyle = "#66733f"; g.fillRect(0, 0, w, h);
    const cols = ["#6b7a40", "#7c8548", "#a0955c", "#86744c", "#5f6f3a", "#b0a466", "#6a5a40", "#738244"];
    for (let i = 0; i < 260; i++) { const x = R() * w, y = R() * h, fw = 60 + R() * 220, fh = 60 + R() * 220; g.fillStyle = cols[Math.floor(R() * cols.length)]; g.fillRect(x, y, fw, fh);
      if (R() < 0.6) { g.strokeStyle = "rgba(60,45,25,0.18)"; g.lineWidth = 1; const vert = R() < 0.5; for (let k = 0; k < (vert ? fw : fh); k += 3) { g.beginPath(); if (vert) { g.moveTo(x + k, y); g.lineTo(x + k, y + fh); } else { g.moveTo(x, y + k); g.lineTo(x + fw, y + k); } g.stroke(); } }
      g.strokeStyle = "rgba(40,60,25,0.8)"; g.lineWidth = 3; g.strokeRect(x, y, fw, fh); }
    // grass verges near the centre (the interchange land)
    const gr = g.createRadialGradient(w / 2, h / 2, 10, w / 2, h / 2, w * 0.16); gr.addColorStop(0, "rgba(98,116,62,1)"); gr.addColorStop(1, "rgba(98,116,62,0)"); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    const im = g.getImageData(0, 0, w, h); for (let i = 0; i < w * h; i++) { const n = (R() - 0.5) * 18; im.data[i * 4] += n; im.data[i * 4 + 1] += n; im.data[i * 4 + 2] += n * 0.6; } g.putImageData(im, 0, 0);
  });
  macro.wrapS = macro.wrapT = THREE.ClampToEdgeWrapping;
  const detail = tex(512, 512, (g, w, h) => { const im = g.createImageData(w, h); for (let i = 0; i < w * h; i++) { const v = 120 + (R() - 0.5) * 160; im.data[i * 4] = im.data[i * 4 + 1] = im.data[i * 4 + 2] = v; im.data[i * 4 + 3] = 255; } g.putImageData(im, 0, 0); });
  detail.colorSpace = THREE.NoColorSpace; detail.repeat.set(SPAN / 3, SPAN / 3);
  const geo = new THREE.PlaneGeometry(SPAN, SPAN, 1, 1); geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshStandardMaterial({ map: macro, bumpMap: detail, bumpScale: 0.6, roughness: 0.97 });
  // near detail in colour: grass tufts, dry blades and soil specks at 0.25 m and 3 m scales, blended by world position
  const blades = tex(512, 512, (g, w, h) => { g.fillStyle = "#808080"; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 26000; i++) { const x = R() * w, y = R() * h, l = 2 + R() * 7, a = -Math.PI / 2 + (R() - 0.5) * 0.9, v = R();
      g.strokeStyle = v < 0.12 ? "rgba(150,135,80,0.8)" : v < 0.2 ? "rgba(70,55,35,0.7)" : `rgba(${60 + R() * 60},${110 + R() * 70},${40 + R() * 30},0.75)`; g.lineWidth = 0.8 + R();
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); } });
  blades.colorSpace = THREE.NoColorSpace;
  mat.onBeforeCompile = (sh) => { sh.uniforms.tBl = { value: blades };
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vWp;").replace("#include <worldpos_vertex>", "#include <worldpos_vertex>\nvWp = (modelMatrix * vec4(transformed, 1.0)).xyz;");
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nuniform sampler2D tBl; varying vec3 vWp;").replace("#include <map_fragment>", `#include <map_fragment>
      vec3 b1 = texture2D(tBl, vWp.xz / 3.0).rgb, b2 = texture2D(tBl, vWp.xz / 37.0).rgb;
      diffuseColor.rgb *= mix(vec3(1.0), b1 * 2.0, 0.85) * mix(vec3(1.0), b2 * 2.0, 0.5) * vec3(0.86, 0.8, 0.66);`); };
  const g = new THREE.Mesh(geo, mat); g.receiveShadow = true; scene.add(g);
  // beyond: plain far land to the horizon (fog does the rest)
  const far = new THREE.Mesh(new THREE.RingGeometry(SPAN * 0.7, size, 64, 1), new THREE.MeshStandardMaterial({ color: 0x5f7a40, roughness: 1 })); far.rotation.x = -Math.PI / 2; far.position.y = -0.05; scene.add(far);
  return g;
}

// ---------------------------------------------------------------- trees (instanced, two species)
function foliage(r, blobs, col) {
  const gs = []; for (let i = 0; i < blobs; i++) { const s = new THREE.IcosahedronGeometry(r * (0.55 + R() * 0.35), 2); const p = s.attributes.position;
    for (let k = 0; k < p.count; k++) { const v = V(p.getX(k), p.getY(k), p.getZ(k)); v.multiplyScalar(1 + (R() - 0.5) * 0.35); p.setXYZ(k, v.x, v.y, v.z); }
    s.translate((R() - 0.5) * r, (R() - 0.3) * r * 0.8, (R() - 0.5) * r); gs.push(s); }
  const g = mergeGeos(gs); const c = []; const p = g.attributes.position; const base = new THREE.Color(col);
  for (let k = 0; k < p.count; k++) { const t = clamp((p.getY(k) + r) / (2 * r)); const cc = base.clone().multiplyScalar(0.55 + 0.6 * t + (R() - 0.5) * 0.15); c.push(cc.r, cc.g, cc.b); }
  g.setAttribute("color", new THREE.Float32BufferAttribute(c, 3)); g.computeVertexNormals(); return g;
}
export function mergeGeos(gs) {
  const pos = [], nor = [], idx = []; let off = 0;
  for (const g0 of gs) { const g = g0.index ? g0 : g0; const p = g.attributes.position, n = g.attributes.normal;
    for (let i = 0; i < p.count; i++) { pos.push(p.getX(i), p.getY(i), p.getZ(i)); if (n) nor.push(n.getX(i), n.getY(i), n.getZ(i)); else nor.push(0, 1, 0); }
    if (g.index) for (let i = 0; i < g.index.count; i++) idx.push(g.index.getX(i) + off); else for (let i = 0; i < p.count; i++) idx.push(i + off);
    off += p.count; }
  const out = new THREE.BufferGeometry(); out.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); out.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3)); out.setIndex(idx); return out;
}
/** spots: [{x, z, s (scale), era}] → instanced trees; returns { update(eraK) } */
export function trees(scene, spots) {
  const kinds = [{ crown: foliage(2.6, 5, 0x4b6b2a), h: 3.2 }, { crown: foliage(2.0, 4, 0x3d5a26), h: 2.4 }, { crown: foliage(3.2, 6, 0x5a7631), h: 4.0 }];
  const trunkG = new THREE.CylinderGeometry(0.16, 0.28, 1, 7); trunkG.translate(0, 0.5, 0);
  const crownM = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }), trunkM = new THREE.MeshStandardMaterial({ color: 0x4a3828, roughness: 0.95 });
  const per = kinds.map(() => []); spots.forEach((s) => per[Math.floor(R() * kinds.length)].push(s));
  const meshes = kinds.map((k, i) => { const n = per[i].length; const cm = new THREE.InstancedMesh(k.crown, crownM, Math.max(1, n)), tm = new THREE.InstancedMesh(trunkG, trunkM, Math.max(1, n));
    cm.castShadow = tm.castShadow = true; cm.receiveShadow = true; cm.count = tm.count = n; scene.add(cm, tm); return { cm, tm, k, list: per[i] }; });
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  const update = (gone = () => 1) => { for (const { cm, tm, k, list } of meshes) { list.forEach((s, i) => { const v = gone(s); const sc = s.s * Math.max(0.0001, v);
      e.set(0, s.r || 0, 0); q.setFromEuler(e); m4.compose(V(s.x, 0, s.z), q, V(sc, sc * k.h, sc)); tm.setMatrixAt(i, m4);
      m4.compose(V(s.x, k.h * sc + 1.2 * sc, s.z), q, V(sc, sc, sc)); cm.setMatrixAt(i, m4); }); cm.instanceMatrix.needsUpdate = tm.instanceMatrix.needsUpdate = true; } };
  update(); return { update };
}

// ---------------------------------------------------------------- houses (gable roof, windows, door, garage), towers
function facadeTex(kind) {
  return H.canvasTex(512, 256, (g, w, h) => {
    const base = kind === "brick" ? "#9a5a44" : kind === "siding" ? "#e8e2d4" : "#d8cbb0"; g.fillStyle = base; g.fillRect(0, 0, w, h);
    if (kind === "brick") for (let y = 0; y < h; y += 6) for (let x = (y / 6) % 2 ? 0 : 8; x < w; x += 16) { g.fillStyle = `rgba(${120 + R() * 50},${60 + R() * 30},${45 + R() * 20},0.7)`; g.fillRect(x, y, 15, 5); }
    if (kind === "siding") for (let y = 0; y < h; y += 7) { g.fillStyle = "rgba(0,0,0,0.08)"; g.fillRect(0, y, w, 1.5); }
    const win = (x, y, ww, hh) => { g.fillStyle = "#f4f2ec"; g.fillRect(x - 4, y - 4, ww + 8, hh + 8); const gr = g.createLinearGradient(x, y, x + ww, y + hh); gr.addColorStop(0, "#5b7894"); gr.addColorStop(1, "#1f2e3d"); g.fillStyle = gr; g.fillRect(x, y, ww, hh);
      g.fillStyle = "#f4f2ec"; g.fillRect(x + ww / 2 - 1.5, y, 3, hh); g.fillRect(x, y + hh / 2 - 1.5, ww, 3); };
    for (const x of [40, 150, 330, 440]) win(x, 50, 48, 58);
    win(40, 160, 48, 58); win(440, 160, 48, 58);
    g.fillStyle = "#5c3a26"; g.fillRect(150, 150, 42, 100);   // door
    g.fillStyle = "#ece9e2"; g.fillRect(250, 160, 150, 96); g.fillStyle = "rgba(0,0,0,0.12)"; for (let y = 170; y < 256; y += 16) g.fillRect(250, y, 150, 2);   // garage
  });
}
const roofTex = H.canvasTex(256, 256, (g, w, h) => { g.fillStyle = "#3d3b3a"; g.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 8) for (let x = (y / 8) % 2 ? 0 : 6; x < w; x += 12) { const v = 45 + R() * 35; g.fillStyle = `rgb(${v},${v * 0.95},${v * 0.92})`; g.fillRect(x, y, 11, 7); } });
function houseGeo(w, d, h, roofH) {
  const body = new THREE.BoxGeometry(w, h, d); body.translate(0, h / 2, 0);
  const sh = new THREE.Shape(); sh.moveTo(-w / 2 - 0.4, 0); sh.lineTo(w / 2 + 0.4, 0); sh.lineTo(0, roofH); sh.closePath();
  const roof = new THREE.ExtrudeGeometry(sh, { depth: d + 0.8, bevelEnabled: false }); roof.translate(0, h, -d / 2 - 0.4);
  const b = body.toNonIndexed(), r = roof.toNonIndexed();
  const g = new THREE.BufferGeometry(); const P = [], N = [], U = [];
  for (const x of [b, r]) { P.push(...x.attributes.position.array); N.push(...x.attributes.normal.array); U.push(...x.attributes.uv.array); }
  g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(N, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(U, 2));
  g.addGroup(0, b.attributes.position.count, 0); g.addGroup(b.attributes.position.count, r.attributes.position.count, 1); return g;
}
function towerTex(floors, cols, tint) {
  return H.canvasTex(256, 512, (g, w, h) => { g.fillStyle = tint; g.fillRect(0, 0, w, h); const fh = h / floors, cw = w / cols;
    for (let f = 0; f < floors; f++) for (let c = 0; c < cols; c++) { const lit = R(); const gr = g.createLinearGradient(0, f * fh, 0, f * fh + fh); gr.addColorStop(0, lit < 0.15 ? "#d9e4ee" : "#6d8aa6"); gr.addColorStop(1, lit < 0.15 ? "#9fb5c8" : "#2c3e52");
      g.fillStyle = gr; g.fillRect(c * cw + 2, f * fh + fh * 0.18, cw - 4, fh * 0.7); }
    g.fillStyle = "rgba(255,255,255,0.08)"; g.fillRect(0, 0, w, h * 0.02); });
}
/** lots: [{x, z, r (yaw), era, kind: "house"|"tower", floors?}] → instanced; update(gone(lot)) raises them */
export function buildings(scene, lots) {
  const houseV = [["siding", 10, 8, 3.0, 2.6], ["brick", 12, 9, 3.0, 2.8], ["stucco", 11, 10, 5.8, 3.0], ["siding", 13, 8, 5.6, 2.6]].map(([k, w, d, h, rh]) => ({
    geo: houseGeo(w, d, h, rh), mats: [new THREE.MeshStandardMaterial({ map: facadeTex(k), roughness: 0.85 }), new THREE.MeshStandardMaterial({ map: roofTex, roughness: 0.9 })] }));
  const towerV = [[10, 4, "#3a4654"], [14, 5, "#4a4f55"], [22, 6, "#2f3a46"], [30, 7, "#505a63"]].map(([fl, cols, tint]) => ({ floors: fl,
    geo: (() => { const g = new THREE.BoxGeometry(1, 1, 1); g.translate(0, 0.5, 0); return g; })(), mats: new THREE.MeshStandardMaterial({ map: towerTex(fl, cols, tint), roughness: 0.25, metalness: 0.3 }) }));
  const groups = [];
  const add = (v, list) => { const im = new THREE.InstancedMesh(v.geo, v.mats, Math.max(1, list.length)); im.count = list.length; im.castShadow = im.receiveShadow = true; scene.add(im); groups.push({ im, list, v }); };
  const hs = houseV.map(() => []), ts = towerV.map(() => []);
  lots.forEach((l) => { if (l.kind === "tower") ts[l.v ?? Math.floor(R() * towerV.length)].push(l); else hs[Math.floor(R() * houseV.length)].push(l); });
  houseV.forEach((v, i) => add(v, hs[i])); towerV.forEach((v, i) => add(v, ts[i]));
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), col = new THREE.Color();
  const update = (gone = () => 1) => { for (const { im, list, v } of groups) { list.forEach((l, i) => { const k = Math.max(0.0001, gone(l)); e.set(0, l.r || 0, 0); q.setFromEuler(e);
      if (v.floors) { const hgt = v.floors * 3.3; m4.compose(V(l.x, 0, l.z), q, V(l.w || 24, hgt * k, l.d || 24)); } else m4.compose(V(l.x, 0, l.z), q, V(1, k, 1));
      im.setMatrixAt(i, m4); if (!l._c) { l._c = true; im.setColorAt(i, col.setHSL(0.08 + R() * 0.06, 0.1 + R() * 0.15, 0.85 + R() * 0.15)); } });
    im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true; } };
  update(); return { update, groups };
}
/** place lots on a grid avoiding clear zones (functions (x, z) → true if blocked) */
export function scatter(n, rMin, rMax, blocked, f) { const out = []; let tries = 0;
  while (out.length < n && tries++ < n * 60) { const a = R() * Math.PI * 2, r = rMin + (rMax - rMin) * Math.sqrt(R()), x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (blocked(x, z)) continue; if (out.some((o) => Math.hypot(o.x - x, o.z - z) < (o.gap || 16))) continue; const o = f(x, z, r); if (o) out.push(o); }
  return out; }
export const rand = R;
