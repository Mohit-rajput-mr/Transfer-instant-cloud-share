// Shared circuit toolkit for acts D–H: light-line tubes that "draw" and carry current, copper traces, switch
// (transistor) models, lamps, text sprites, gate-symbol outlines and the dark etched-silicon floor.
import { THREE, H, RoundedBoxGeometry } from "./kit/hd.js";
const { V, clamp, lerp } = H;

// ---------------------------------------------------------------- light line: a tube whose uv.x runs 0→1 along its length
// uP = how far it is drawn, uA = fade, uDash = dash count (flowing current), uT = time
export function flowMat(color, k = 3, dash = 0) {
  return new THREE.ShaderMaterial({
    uniforms: { uP: { value: 0 }, uT: { value: 0 }, uA: { value: 1 }, uDash: { value: dash }, uC: { value: new THREE.Color(color).multiplyScalar(k) } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform float uP, uT, uA, uDash; uniform vec3 uC; varying vec2 vUv;
      void main(){ float x = vUv.x; if (x > uP || uA < 0.003) discard;
        float head = smoothstep(uP - 0.05, uP, x) * step(uP, 0.999) * 2.2;
        float d = uDash > 0.0 ? 0.35 + 0.65 * pow(1.0 - abs(fract(x * uDash - uT * 1.6) - 0.5) * 2.0, 3.0) : 1.0;
        gl_FragColor = vec4(uC * (d + head) * uA, 1.0); }`,
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
  });
}
export function pathOf(pts) { const cp = new THREE.CurvePath(); for (let i = 0; i < pts.length - 1; i++) cp.add(new THREE.LineCurve3(pts[i], pts[i + 1])); return cp; }
export function tubeGeo(pts, r, seg) { const p = pathOf(pts); return new THREE.TubeGeometry(p, seg || Math.max(64, Math.round(p.getLength() * 6)), r, 10, false); }
/** a wire: copper trace + a light tube around it. Returns {m, set(p, a, t)} */
export function wire(parent, pts, { r = 0.3, color = 0xffb347, k = 1.25, copper, dash } = {}) {
  const len = pathOf(pts).getLength();
  const cu = new THREE.Mesh(tubeGeo(pts, r), copper || CU); cu.castShadow = cu.receiveShadow = true; parent.add(cu);
  const mat = flowMat(color, k, dash ?? len / 3.2); const lt = new THREE.Mesh(tubeGeo(pts, r * 1.1), mat); lt.renderOrder = 2; parent.add(lt);
  return { cu, lt, mat, len, set(p, a = 1, t = 0) { mat.uniforms.uP.value = p; mat.uniforms.uA.value = a; mat.uniforms.uT.value = t; } };
}
/** a pure light line (symbol outline) */
export function lightLine(parent, pts, { r = 0.12, color = 0xffd08a, k = 1.8 } = {}) {
  const mat = flowMat(color, k, 0); const m = new THREE.Mesh(tubeGeo(pts, r), mat); m.renderOrder = 3; parent.add(m);
  return { m, mat, set(p, a = 1) { mat.uniforms.uP.value = p; mat.uniforms.uA.value = a; } };
}
export const CU = new THREE.MeshPhysicalMaterial({ color: 0xc9824e, metalness: 1, roughness: 0.3, clearcoat: 0.2 });
export const PAD = new THREE.MeshPhysicalMaterial({ color: 0xd2d7de, metalness: 1, roughness: 0.22 });

/** current timing: windows [[on, off], …] → {p, a} for a segment that takes `dur` to fill once powered at `on` */
export function flow(t, wins, dur = 0.45) {
  for (const [on, off] of wins) if (t >= on && t < (off ?? 1e9) + 0.25) return { p: clamp((t - on) / dur), a: off != null && t > off ? 1 - clamp((t - off) / 0.25) : 1 };
  return { p: 0, a: 0 };
}
/** is t inside any window, counting a delay before it arrives */
export const live = (t, wins, d = 0) => wins.some(([on, off]) => t >= on + d && t < (off ?? 1e9));

// ---------------------------------------------------------------- floor: dark etched silicon with a faint routing grid
export function floorTex(seed = 1) {
  return H.canvasTex(2048, 2048, (g, w, h) => {
    g.fillStyle = "#0a1220"; g.fillRect(0, 0, w, h);
    let s = seed; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 2600; i++) { const x = r() * w, y = r() * h, hor = r() < 0.5, L = 20 + r() * 220; g.fillStyle = `rgba(${90 + r() * 40},${120 + r() * 40},${170 + r() * 40},${0.05 + r() * 0.08})`; hor ? g.fillRect(x, y, L, 2 + r() * 3) : g.fillRect(x, y, 2 + r() * 3, L); }
    g.strokeStyle = "rgba(120,160,220,0.10)"; g.lineWidth = 2; for (let i = 0; i <= w; i += 64) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, h); g.stroke(); g.beginPath(); g.moveTo(0, i); g.lineTo(w, i); g.stroke(); }
    for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(170,190,220,${0.05 + r() * 0.1})`; g.fillRect(Math.floor(r() * 32) * 64 - 3, Math.floor(r() * 32) * 64 - 3, 6, 6); }
  });
}
export function floor(parent, size = 260, rep = 3, seed = 1) {
  const t = floorTex(seed); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep, rep);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.MeshPhysicalMaterial({ map: t, color: 0xb8c6dc, roughness: 0.42, metalness: 0.35, clearcoat: 0.5, clearcoatRoughness: 0.25 }));
  m.rotation.x = -Math.PI / 2; m.receiveShadow = true; parent.add(m); return m;
}

// ---------------------------------------------------------------- a switch (transistor seen as a switch): a gap in the trace
// bridged by a silicon channel; the gate hovers over it and drops + glows amber when ON, the channel lights up
const mSi = new THREE.MeshPhysicalMaterial({ color: 0x8ea3bd, roughness: 0.3, metalness: 0.25, clearcoat: 0.4 });
export function switchModel(parent, pos, dir = "z", gap = 3.2) {
  const g = new THREE.Group(); g.position.copy(pos); if (dir === "x") g.rotation.y = Math.PI / 2; parent.add(g);
  const ch = new THREE.Mesh(new RoundedBoxGeometry(1.6, 0.6, gap + 1.4, 2, 0.15), mSi); ch.position.y = 0.3; ch.castShadow = ch.receiveShadow = true; g.add(ch);
  for (const s of [-1, 1]) { const p = new THREE.Mesh(new RoundedBoxGeometry(2.0, 0.9, 1.0, 2, 0.15), PAD); p.position.set(0, 0.45, s * (gap / 2 + 0.3)); p.castShadow = true; g.add(p); }
  const glowM = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffb347).multiplyScalar(1.6), toneMapped: false, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
  const chG = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.25, gap), glowM); chG.position.y = 0.68; g.add(chG);
  const gm = new THREE.MeshPhysicalMaterial({ color: 0xd9a441, metalness: 1, roughness: 0.25, emissive: new THREE.Color(0xff9a2a), emissiveIntensity: 0 });
  const gate = new THREE.Mesh(new RoundedBoxGeometry(3.2, 1.0, gap - 0.6, 3, 0.25), gm); gate.castShadow = true; g.add(gate);
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 2.4, 12), PAD); g.add(stem);
  return { g, set(on) { gate.position.y = lerp(2.6, 1.25, on); stem.position.y = gate.position.y + 1.6; gm.emissiveIntensity = on * 0.8; glowM.opacity = on; } };
}
// ---------------------------------------------------------------- lamp: glass dome with a filament core
export function lamp(parent, pos) {
  const g = new THREE.Group(); g.position.copy(pos); parent.add(g);
  const base = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.5, 0.8, 40), PAD); base.position.y = 0.4; base.castShadow = true; g.add(base);
  const core = new THREE.Mesh(new THREE.SphereGeometry(1.1, 32, 16), new THREE.MeshBasicMaterial({ color: 0x333333, toneMapped: false })); core.position.y = 1.9; g.add(core);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1.9, 48, 24, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.05, transmission: 0.92, thickness: 0.4, transparent: true, opacity: 0.6 }));
  dome.position.y = 0.8; dome.scale.y = 1.4; g.add(dome);
  const L = new THREE.PointLight(0xffb060, 0, 30, 1.6); L.position.y = 2.2; g.add(L);
  return { g, set(k) { core.material.color.setRGB(0.2 + 3 * k, 0.2 + 2.1 * k, 0.2 + 0.9 * k); L.intensity = 14 * k; } };
}
// ---------------------------------------------------------------- text sprite (redraws only when the text changes)
export function label(parent, pos, { w = 512, h = 160, size = 9, font = "700 110px D", color = "#ffffff", bg = null } = {}) {
  let last = null;
  const tex = H.canvasTex(w, h, () => {});
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false }));
  sp.scale.set(size, (size * h) / w, 1); sp.position.copy(pos); sp.renderOrder = 5; parent.add(sp);
  return { sp, set(text, col = color, op = 1) { sp.material.opacity = op; const key = text + col; if (key === last) return; last = key; const g = tex.userData.g; g.clearRect(0, 0, w, h);
    if (bg) { g.fillStyle = bg; g.beginPath(); g.roundRect(6, 6, w - 12, h - 12, 26); g.fill(); }
    g.font = font; g.textAlign = "center"; g.textBaseline = "middle"; g.shadowColor = "rgba(0,0,0,.6)"; g.shadowBlur = 18; g.fillStyle = col; g.fillText(text, w / 2, h / 2 + 4); tex.needsUpdate = true; if (!document.fonts.check(font)) { last = null; document.fonts.load(font); } } };
}
// ---------------------------------------------------------------- gate symbols as point lists in the XZ plane
// input side at +z, output at -z, centred on (0,0); s = height of the body
export function symbolPts(kind, s = 8, y = 0.25) {
  const P = [], w = s * 0.9, hh = s / 2;
  const add = (x, z) => P.push(V(x, y, z));
  if (kind === "and") { add(-w / 2, hh); add(w / 2, hh); add(w / 2, 0); for (let i = 0; i <= 24; i++) { const a = (i / 24) * Math.PI; add(Math.cos(a) * w / 2, -Math.sin(a) * w / 2 * 1.0); } add(-w / 2, 0); add(-w / 2, hh); }
  else if (kind === "or") { for (let i = 0; i <= 16; i++) { const u = i / 16; add(lerp(-w / 2, w / 2, u), hh - Math.sin(u * Math.PI) * s * 0.18); }
    const q = (ax, az, cx, cz, bx, bz) => { for (let i = 1; i <= 22; i++) { const u = i / 22, v = 1 - u; add(v * v * ax + 2 * v * u * cx + u * u * bx, v * v * az + 2 * v * u * cz + u * u * bz); } };
    q(w / 2, hh, w / 2, -hh * 0.25, 0, -hh * 1.15); q(0, -hh * 1.15, -w / 2, -hh * 0.25, -w / 2, hh); }
  else if (kind === "not") { add(-w / 2, hh); add(w / 2, hh); add(0, -hh * 0.9); add(-w / 2, hh);
    const c = -hh * 0.9 - s * 0.14; for (let i = 0; i <= 28; i++) { const a = (i / 28) * Math.PI * 2 + Math.PI / 2; add(Math.cos(a) * s * 0.14, c + Math.sin(a) * s * 0.14); } }
  return P;
}
/** flat extruded plate of a gate symbol (for fields of gates); lies in XZ, input +z */
export function symbolGeo(kind, s = 4, depth = 0.6) {
  const pts = symbolPts(kind, s, 0); const sh = new THREE.Shape(); sh.moveTo(pts[0].x, -pts[0].z);
  const n = kind === "not" ? 4 : pts.length; for (let i = 1; i < n; i++) sh.lineTo(pts[i].x, -pts[i].z);
  const g = new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: true, bevelThickness: 0.12, bevelSize: 0.1, bevelSegments: 2, curveSegments: 6 });
  g.rotateX(-Math.PI / 2); g.computeVertexNormals(); return g;
}
/** set studio lights for a dark circuit set centred on o */
export function circuitLights(o, R = 60) {
  H.backdrop.visible = true; H.floor.visible = false; H.scene.fog = null;
  H.backdrop.material.uniforms.top.value.set(0x0c1524); H.backdrop.material.uniforms.bot.value.set(0x03060c); H.backdrop.material.uniforms.hl.value.set(0x15233a);
  H.key.color.set(0xdfe9ff); H.key.intensity = 1.6; H.key.position.copy(o).add(V(R * 0.5, R, R * 0.7)); H.key.target.position.copy(o);
  Object.assign(H.key.shadow.camera, { left: -R, right: R, top: R, bottom: -R, near: 1, far: R * 4 }); H.key.shadow.camera.updateProjectionMatrix();
  H.rimA.intensity = 1.4; H.rimA.color.set(0x5aa9ff); H.rimA.position.copy(o).add(V(-R, R * 0.4, -R)); H.rimB.intensity = 1.0; H.rimB.color.set(0xffa860); H.rimB.position.copy(o).add(V(R, R * 0.3, -R));
  H.hemi.intensity = 0.3; H.envK.value = 0.8; H.cam.near = 0.1; H.cam.far = 3000; H.cam.updateProjectionMatrix();
}
