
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
