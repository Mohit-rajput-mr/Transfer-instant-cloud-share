// THE F-35A: Printables 1351212 "F-35 Lightning II" by leon legeeker (public domain), assembled in kit/models/f35/build_f35.py
// (metres; x = right wing, y = up, z = aft; nose at z ≈ -5.7). The canopy is not a cut in the mesh: a smooth per-pixel mask
// (the sill line from the model's engraved canopy outline) draws it as gold-tinted glass and lets us remove it for the
// cockpit shots. Every skin material can also be "opened" inside the visor window (uWin, pixels) — the DAS see-through.
// Real details (Lockheed Martin / USAF fact sheets): length 15.67 m, span 10.7 m; AN/AAQ-37 DAS = 6 IR apertures (2 above,
// 2 below, 1 each side of the forward fuselage); no HUD — a 20 × 8 inch panoramic touchscreen; Martin-Baker US16E seat;
// right-hand side-stick, left-hand throttle.
import { THREE, H, RoundedBoxGeometry } from "./kit/hd.js";
import { GLTFLoader } from "./kit/lib/jsm/loaders/GLTFLoader.js";
import { NOISE, tex } from "./world.js";
const { V } = H;
export const WIN = { r: new THREE.Vector4(0, 0, 0, 0), k: { value: 0 }, cut: { value: 0 }, xr: { value: 0 }, dis: { value: 0 }, disC: { value: new THREE.Vector3() } };
// DISSOLVE: the jet melts away in a ring growing from the pilot (dis = ring radius, m; disC = its world centre), green burning edge
const uWin = { value: WIN.r };
// shared shader hook: local position/normal varyings, canopy zone, window discard + a green "dimension edge" glow.
// The skin is double-sided: from inside, the hull is a dark lining (no see-through gaps); above the sill, ahead of the
// canopy rear, the inside is the windscreen/canopy, so it is open.
function hook(mat, { canopy = false, glass = false, tub = false, grit = null, panels = false } = {}) {
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { uWin, uWinK: WIN.k, uCut: WIN.cut, uDis: WIN.dis, uDisC: WIN.disC });
    sh.vertexShader = "varying vec3 vLoc; varying vec3 vNo; varying vec3 vWp;\n" + sh.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n vLoc = position; vNo = normal;\n#ifdef USE_INSTANCING\n vWp = (modelMatrix * instanceMatrix * vec4(position, 1.0)).xyz;\n#else\n vWp = (modelMatrix * vec4(position, 1.0)).xyz;\n#endif");
    sh.fragmentShader = `uniform vec4 uWin; uniform float uWinK, uCut, uDis; uniform vec3 uDisC; varying vec3 vLoc; varying vec3 vNo; varying vec3 vWp; ${NOISE}
      float canopyZone(vec3 p){ vec3 m = p / 0.062; float rear = -12.5 - 2.5 * min(abs(m.x), 6.0) / 6.0;
        return (m.z > -67.0 && m.z < rear && m.y > 3.0) ? 1.0 : 0.0; }
      float canopySkin(vec3 p, vec3 n){ vec3 m = p / 0.062; float sill = 6.0 + 4.0 * clamp((m.z + 66.0) / 20.0, 0.0, 1.0);
        return canopyZone(p) * step(sill, m.y) * step(0.05, normalize(n).y); }
      float winEdge(){ vec2 f = gl_FragCoord.xy; vec2 d = max(vec2(uWin.x - f.x, uWin.y - f.y), vec2(f.x - uWin.z, f.y - uWin.w)); return max(d.x, d.y); }
      ` + sh.fragmentShader.replace("#include <clipping_planes_fragment>", `#include <clipping_planes_fragment>
      ${canopy ? `{ float cz = canopyZone(vLoc), cs = canopySkin(vLoc, vNo);
          ${glass ? "if (cs < 0.5) discard;" : "if (cs > 0.5 || (cz > 0.5 && abs(vLoc.x / 0.062) < 9.6)) { if (uCut > 0.5 || cs > 0.5) discard; }"}
          ${glass ? "" : "{ vec3 m = vLoc / 0.062; float rear = -12.5 - 2.5 * min(abs(m.x), 6.0) / 6.0; if (!gl_FrontFacing && m.y > -2.0 && m.z < rear) discard; }"} }` : ""}
      float we = 1e5; if (uWinK > 0.0) { we = winEdge(); ${tub ? "" : ""} if (we < 0.0) discard; }
      float de = 1e5; if (uDis > 0.0) { de = length(vWp - uDisC) + (nz(vWp * 2.2) + 0.5 * nz(vWp * 7.0) - 0.75) * 1.1 - uDis; if (de < 0.0) discard; }`)
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
      ${grit ? `{ vec3 q = vLoc * ${grit[1].toFixed(1)}; normal = normalize(normal + ${grit[0].toFixed(3)} * (vec3(nz(q), nz(q + 17.3), nz(q + 31.7)) - 0.5)); }` : ""}`)
      .replace("#include <roughnessmap_fragment>", `#include <roughnessmap_fragment>
      ${panels ? "if (gl_FrontFacing) roughnessFactor = clamp(roughnessFactor + 0.25 * pl + 0.08 * pf, 0.0, 1.0);" : ""}
      ${glass ? "roughnessFactor = clamp(roughnessFactor + 0.05 * smoothstep(0.82, 1.0, nz(vec3(vLoc.x * 900.0, vLoc.y * 4.0, vLoc.z * 900.0 + vLoc.x * 300.0))) + 0.04 * nz(vLoc * 40.0), 0.0, 1.0);" : ""}
      ${grit ? `roughnessFactor = clamp(roughnessFactor * (0.8 + 0.45 * nz(vLoc * ${(grit[1] * 0.05).toFixed(1)})), 0.05, 1.0);` : ""}`)
      .replace("#include <color_fragment>", `#include <color_fragment>
      ${glass ? "if (!gl_FrontFacing) diffuseColor.rgb = vec3(0.42, 0.33, 0.16);" : "if (!gl_FrontFacing) diffuseColor.rgb = vec3(0.075, 0.08, 0.085);"}
      ${panels ? `float pl = 0.0, pf = 0.0; if (gl_FrontFacing) { vec3 an = abs(normalize(vNo)); vec2 q = an.y > max(an.x, an.z) * 0.8 ? vLoc.xz : vec2(vLoc.y * sign(vLoc.x + 1e-4) + 4.0, vLoc.z);
        float row = floor(q.x / 0.72); float zz = q.y + hh(vec3(row, 3.1, 7.7)) * 0.9; float col = floor(zz / 1.05);
        vec2 f = vec2(fract(q.x / 0.72) * 0.72, fract(zz / 1.05) * 1.05); vec2 dd = min(f, vec2(0.72, 1.05) - f);
        float dl = min(dd.x, dd.y); pl = 1.0 - smoothstep(0.0025, 0.0055, dl);
        float alongX = dd.x < dd.y ? f.y : f.x; pf = (1.0 - smoothstep(0.0035, 0.0065, length(vec2(dl - 0.016, (fract(alongX / 0.045) - 0.5) * 0.045)))) * step(dl, 0.03);
        float tone = hh(vec3(row, col, 1.3)); diffuseColor.rgb *= 0.95 + 0.09 * tone;                  // RAM panels never quite match
        diffuseColor.rgb *= 1.0 - 0.38 * pl; diffuseColor.rgb *= 1.0 - 0.18 * pf; }` : ""}`)
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
      if (uWinK > 0.0) totalEmissiveRadiance += vec3(0.25, 1.0, 0.45) * 3.0 * uWinK * (1.0 - smoothstep(0.0, 7.0, we));
      ${glass ? "" : ""}
      if (uDis > 0.0) totalEmissiveRadiance += vec3(0.3, 1.0, 0.5) * 2.2 * (1.0 - smoothstep(0.0, 0.18, de)) + vec3(1.0, 0.9, 0.6) * 1.6 * (1.0 - smoothstep(0.0, 0.04, de));`);
  };
  if (glass) { const pc = mat.onBeforeCompile; mat.onBeforeCompile = (sh, r) => { pc(sh, r);
    sh.fragmentShader = sh.fragmentShader.replace("#include <opaque_fragment>", `{ float fv = pow(1.0 - abs(dot(normalize(normal), normalize(vViewPosition))), 3.0);
      diffuseColor.a = gl_FrontFacing ? mix(0.38, 0.9, fv) : mix(0.16, 0.7, fv); }
      #include <opaque_fragment>`); }; }
  mat.customProgramCacheKey = () => `f35|${canopy}|${glass}|${tub}|${grit}|${panels}`; mat.userData.hk = true;
  return mat;
}
// the dissolve alone, for every other material under root (cockpit labels, screens, lamps, fabric…); skip = subtrees left alone
export function dissolvable(root, skip = []) {
  const seen = new Set();
  root.traverse((o) => { if (skip.some((k) => k === o || (o.parent && isUnder(o, k)))) return; if (!o.isMesh) return;
    for (const mat of [].concat(o.material)) { if (!mat || seen.has(mat) || mat.userData.hk || mat.isShaderMaterial) continue; seen.add(mat); mat.userData.hk = true;
      const prev = mat.onBeforeCompile.bind(mat), key = mat.customProgramCacheKey.bind(mat);
      mat.onBeforeCompile = (sh, r) => { prev(sh, r); Object.assign(sh.uniforms, { uDis: WIN.dis, uDisC: WIN.disC });
        sh.vertexShader = "varying vec3 vWp;\n" + sh.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n#ifdef USE_INSTANCING\n vWp = (modelMatrix * instanceMatrix * vec4(position, 1.0)).xyz;\n#else\n vWp = (modelMatrix * vec4(position, 1.0)).xyz;\n#endif");
        sh.fragmentShader = `uniform float uDis; uniform vec3 uDisC; varying vec3 vWp; ${NOISE}\n` + sh.fragmentShader.replace("#include <clipping_planes_fragment>", `#include <clipping_planes_fragment>
          if (uDis > 0.0 && length(vWp - uDisC) + (nz(vWp * 2.2) + 0.5 * nz(vWp * 7.0) - 0.75) * 1.1 - uDis < 0.0) discard;`); };
      mat.customProgramCacheKey = () => key() + "|dis"; mat.needsUpdate = true; } });
}
function isUnder(o, k) { for (let p = o; p; p = p.parent) if (p === k) return true; return false; }
export const skinMat = (envMap, { hook: hk = {}, ...o } = {}) => hook(new THREE.MeshPhysicalMaterial({ color: 0x5d6368, roughness: 0.46, metalness: 0.22, clearcoat: 0.35, clearcoatRoughness: 0.4, envMap, envMapIntensity: 0.9, side: THREE.DoubleSide, ...o }), hk);

export async function makeJet(env) {
  const JET = new THREE.Group();
  const g = await new GLTFLoader().loadAsync("kit/models/f35/f35a.glb");
  const skin = skinMat(env, { hook: { panels: true } }), nose = skinMat(env, { hook: { canopy: true, panels: true } });
  const glass = hook(new THREE.MeshPhysicalMaterial({ color: 0x4a3410, roughness: 0.04, metalness: 0.35, envMap: env, envMapIntensity: 1.6, transparent: true, opacity: 1, clearcoat: 1, clearcoatRoughness: 0.03, depthWrite: false, side: THREE.DoubleSide }), { canopy: true, glass: true });
  const parts = {};
  g.scene.traverse((o) => { if (!o.isMesh) return; parts[o.name] = o; o.castShadow = o.receiveShadow = true;
    o.material = o.name === "nose" ? nose : skin;
    if (o.name === "nose") { const gm = new THREE.Mesh(o.geometry, glass); gm.renderOrder = 5; gm.name = "canopy"; JET.add(gm); parts.canopy = gm; } });
  JET.add(g.scene);
  // ---- the six DAS apertures: flush faceted windows (dark gold glass in a sawtooth frame) ----
  const dasGlass = new THREE.MeshPhysicalMaterial({ color: 0x0a0806, roughness: 0.02, metalness: 0.6, envMap: env, envMapIntensity: 2, clearcoat: 1 });
  const dasFrame = new THREE.MeshPhysicalMaterial({ color: 0x40454a, roughness: 0.5, metalness: 0.3, envMap: env });
  // [position, outward normal] in jet metres — 2 up (in front of the canopy, behind it), 2 down (chin, aft belly), 2 sides (nose)
  const DAS = [[V(0, 0.62, -4.55), V(0, 1, -0.25)], [V(0, 1.06, -0.45), V(0, 1, 0.1)], [V(0, -0.86, -3.4), V(0, -1, -0.1)], [V(0, -0.9, 1.6), V(0, -1, 0.05)],
    [V(-0.86, 0.1, -3.7), V(-1, 0.05, -0.1)], [V(0.86, 0.1, -3.7), V(1, 0.05, -0.1)]].map(([p, n]) => ({ p, n: n.normalize() }));
  const rc = new THREE.Raycaster(); g.scene.updateMatrixWorld(true);
  for (const d of DAS) {   // snap each window onto the real skin
    rc.set(d.p.clone().addScaledVector(d.n, 2), d.n.clone().negate()); const hit = rc.intersectObjects(Object.values(parts).filter((m) => m.name !== "canopy"))[0];
    if (hit) { d.p.copy(hit.point); d.n.copy(hit.face.normal).normalize(); }
    const w = new THREE.Group(); w.position.copy(d.p).addScaledVector(d.n, 0.004); w.quaternion.setFromUnitVectors(V(0, 0, 1), d.n);
    const fr = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.15, 0.012, 6), dasFrame); fr.rotation.x = Math.PI / 2; w.add(fr);
    const gl = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.105, 0.014, 6), dasGlass); gl.rotation.x = Math.PI / 2; gl.position.z = 0.002; w.add(gl);
    w.scale.set(1, 0.75, 1); d.mesh = w; JET.add(w); }
  // ---- engine: the nozzle glow (cruise, no afterburner) ----
  const noz = new THREE.Mesh(new THREE.CircleGeometry(0.42, 32), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.0, 0.35, 0.12).multiplyScalar(1.4), toneMapped: false }));
  noz.position.set(0, 0.14, 8.9); noz.rotation.y = 0; JET.add(noz);
  return { JET, parts, DAS, skin, nose, glass, noz };
}

// =====================================================================================================================
// COCKPIT (jet metres): tub, consoles, the panoramic display, glare shield, side-stick, throttle, US16E-style seat
// =====================================================================================================================
const canvasTex = (w, h, draw) => { const c = document.createElement("canvas"); c.width = w; c.height = h; const g = c.getContext("2d"); draw(g, w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.userData = { c, g, draw }; return t; };
export function makeCockpit(env) {
  // v3: a detailed F-35A cockpit (real layout: 20 × 8 in panoramic touchscreen under a bare glare shield, no HUD; right
  // side-stick on an arm-rest console, left throttle; Martin-Baker US16E seat with headbox, harness and yellow-black
  // firing handle; ribbed, riveted tub walls with cable runs; anti-slip floor). Every surface has micro-detail (grit
  // bump + roughness variation in local space) so nothing reads as a flat polygon; every part is "opened" by the visor window.
  const C = new THREE.Group();
  const M = (o, g = null) => hook(new THREE.MeshPhysicalMaterial({ envMap: env, ...o }), { tub: true, grit: g });
  const paint = M({ color: 0x2c3036, roughness: 0.62, metalness: 0.15, envMapIntensity: 0.55 }, [0.06, 900]);
  const dark = M({ color: 0x1e2125, roughness: 0.7, metalness: 0.1, envMapIntensity: 0.45 }, [0.08, 700]);
  const grey = M({ color: 0x40464d, roughness: 0.55, metalness: 0.2, envMapIntensity: 0.6 }, [0.05, 900]);
  const black = M({ color: 0x0c0d0f, roughness: 0.42, metalness: 0.2, envMapIntensity: 0.7 }, [0.04, 1200]);
  const rubber = M({ color: 0x141516, roughness: 0.92, metalness: 0.0, envMapIntensity: 0.3 }, [0.35, 260]);
  const metal = M({ color: 0x9aa1a8, roughness: 0.28, metalness: 0.9, envMapIntensity: 1.1 }, [0.03, 1500]);
  const leather = M({ color: 0x18191a, roughness: 0.6, metalness: 0.0, sheen: 0.4, sheenColor: new THREE.Color(0x303234), envMapIntensity: 0.5 }, [0.18, 500]);
  const fabN = tex("kit/ph/denim_fabric/denim_fabric_nor_gl_1k.jpg"); fabN.repeat.set(3, 3);
  const fabric = hook(new THREE.MeshPhysicalMaterial({ color: 0x4a5340, roughness: 0.92, sheen: 0.6, sheenColor: new THREE.Color(0x6d7860), normalMap: fabN, normalScale: new THREE.Vector2(0.8, 0.8), envMap: env, envMapIntensity: 0.25 }), { tub: true });
  const webN = tex("kit/ph/denim_fabric/denim_fabric_nor_gl_1k.jpg"); webN.repeat.set(1, 18);
  const web = hook(new THREE.MeshPhysicalMaterial({ color: 0x3d4434, roughness: 0.85, sheen: 0.5, sheenColor: new THREE.Color(0x5a6450), normalMap: webN, envMap: env, envMapIntensity: 0.25, side: THREE.DoubleSide }), { tub: true });
  const stripes = canvasTex(256, 32, (g, w, h) => { g.fillStyle = "#e9c21c"; g.fillRect(0, 0, w, h); g.fillStyle = "#111"; for (let x = -h; x < w; x += 28) { g.beginPath(); g.moveTo(x, h); g.lineTo(x + 14, h); g.lineTo(x + 14 + h, 0); g.lineTo(x + h, 0); g.fill(); } });
  stripes.wrapS = THREE.RepeatWrapping; stripes.repeat.set(3, 1);
  const yb = hook(new THREE.MeshPhysicalMaterial({ map: stripes, roughness: 0.45, clearcoat: 0.6, envMap: env, envMapIntensity: 0.6 }), { tub: true });
  const lamp = (c) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c), toneMapped: false });
  const box = (w, h, d, m, x, y, z, r = 0.006, P = C) => { const b = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.1, h / 2.1, d / 2.1)), m); b.position.set(x, y, z); b.castShadow = b.receiveShadow = true; P.add(b); return b; };
  const cyl = (r0, r1, h, m, x, y, z, seg = 24, P = C) => { const c = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, h, seg), m); c.position.set(x, y, z); c.castShadow = true; P.add(c); return c; };

  // ---- tub: floor + anti-slip mats, front footwell bulkhead + kick panel, rear bulkhead
  box(1.18, 0.04, 2.3, paint, 0, -0.56, -2.0, 0.01);
  for (const s of [-1, 1]) box(0.36, 0.012, 0.9, rubber, s * 0.19, -0.535, -2.35, 0.004);
  box(1.18, 0.62, 0.05, paint, 0, -0.27, -3.17, 0.01);
  const kick = box(1.1, 0.05, 0.5, dark, 0, -0.33, -2.95, 0.01); kick.rotation.x = 0.55;
  box(1.18, 1.2, 0.05, paint, 0, 0.05, -0.9, 0.01);
  for (let i = 0; i < 3; i++) box(0.9 - i * 0.12, 0.06, 0.02, dark, 0, -0.35 + i * 0.32, -0.93, 0.008);          // bulkhead stiffeners
  // ---- side walls: skin, vertical frames, two stringers, rivet lines, cable runs with clamps, sill rails + canopy hooks
  const RIV = []; const riv = (x, y, z) => RIV.push(new THREE.Vector3(x, y, z));
  for (const s of [-1, 1]) {
    box(0.04, 1.12, 2.3, paint, s * 0.6, 0.0, -2.0, 0.01);
    for (const z of [-3.0, -2.55, -2.1, -1.65, -1.2]) { box(0.035, 1.08, 0.028, grey, s * 0.57, 0.0, z, 0.006); for (let y = -0.5; y < 0.55; y += 0.06) riv(s * 0.552, y, z); }
    for (const y of [-0.22, 0.3]) { box(0.03, 0.03, 2.25, grey, s * 0.572, y, -2.0, 0.006); for (let z = -3.1; z < -0.95; z += 0.07) riv(s * 0.556, y + 0.016, z); }
    box(0.11, 0.05, 2.35, metal, s * 0.63, 0.6, -2.0, 0.012);                                        // sill rail
    for (let z = -2.9; z < -1.0; z += 0.42) { const h = box(0.03, 0.035, 0.05, metal, s * 0.6, 0.64, z, 0.006); }   // canopy hooks
    for (const y of [-0.36, 0.44]) { const pts = []; for (let i = 0; i <= 12; i++) { const z = -3.1 + i * 0.18; pts.push(new THREE.Vector3(s * 0.56, y + Math.sin(i * 1.3) * 0.008, z)); }
      const cb = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 80, 0.012, 10), black); cb.castShadow = true; C.add(cb);
      const cb2 = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => p.clone().add(new THREE.Vector3(-s * 0.004, 0.02, 0)))), 80, 0.007, 8), dark); C.add(cb2);
      for (let z = -3.0; z < -1.0; z += 0.3) { const cl = new THREE.Mesh(new THREE.TorusGeometry(0.02, 0.004, 6, 16), metal); cl.position.set(s * 0.56, y + 0.008, z); cl.rotation.y = Math.PI / 2; C.add(cl); } }
  }
  const rivM = new THREE.InstancedMesh(new THREE.SphereGeometry(0.0035, 8, 6), metal, RIV.length); RIV.forEach((p, i) => rivM.setMatrixAt(i, new THREE.Matrix4().makeTranslation(p.x, p.y, p.z))); C.add(rivM);

  // ---- side consoles: solid to the floor (no gaps), dzus-fastened panels with knobs, guarded toggles, lit legends
  const CONS = [];
  for (const s of [-1, 1]) {
    box(0.2, 0.5, 1.5, dark, s * 0.49, -0.19, -2.2, 0.01);                                             // console body (fills to the floor)
    box(0.2, 0.012, 1.5, black, s * 0.49, 0.062, -2.2, 0.004);                                          // top deck
    for (let i = 0; i < 6; i++) { const z = -2.86 + i * 0.25, P = new THREE.Group(); P.position.set(s * 0.49, 0.07, z); C.add(P); CONS.push(P);
      box(0.17, 0.008, 0.21, black, 0, 0, 0, 0.003, P);
      for (const [dx, dz] of [[-0.075, -0.095], [0.075, -0.095], [-0.075, 0.095], [0.075, 0.095]]) cyl(0.004, 0.004, 0.004, metal, dx, 0.005, dz, 10, P);   // dzus fasteners
      if ((i + (s > 0 ? 1 : 0)) % 2 === 0) { for (let k = 0; k < 3; k++) { const kn = cyl(0.011, 0.012, 0.016, black, -0.045 + k * 0.045, 0.012, -0.03, 20, P); cyl(0.0015, 0.0015, 0.018, lamp(0xdddddd), -0.045 + k * 0.045, 0.013, -0.037, 6, P).rotation.x = Math.PI / 2; }
        for (let k = 0; k < 4; k++) box(0.03, 0.002, 0.008, lamp(k % 2 ? 0x9ef7b4 : 0xe8e0c8), -0.05 + k * 0.034, 0.006, 0.06, 0.001, P); }
      else { for (let k = 0; k < 4; k++) { const x = -0.06 + k * 0.04; cyl(0.006, 0.007, 0.006, metal, x, 0.006, 0.0, 12, P); const lv = cyl(0.0018, 0.0025, 0.022, metal, x, 0.018, -0.004, 8, P); lv.rotation.x = -0.35;
          if (k % 2 === 0) { const gd = box(0.022, 0.016, 0.03, M({ color: 0x9a2020, roughness: 0.5 }), x, 0.014, 0.0, 0.003, P); gd.material.transparent = false; } }
        box(0.14, 0.002, 0.012, lamp(0xe8e0c8), 0, 0.006, 0.05, 0.001, P); }
    }
  }
  // right arm-rest behind the stick (padded), left throttle quadrant slot
  box(0.14, 0.05, 0.36, leather, 0.48, 0.1, -1.98, 0.02); box(0.03, 0.01, 0.3, black, -0.44, 0.068, -2.22, 0.004);

  // ---- instrument panel: housing, the 20 × 8 in panoramic display (bezel, keys, glass), standby display, gear handle
  const panel = box(1.12, 0.42, 0.08, black, 0, 0.02, -3.06, 0.02); panel.rotation.x = -0.28;
  const PG = new THREE.Group(); PG.position.set(0, 0.05, -3.012); PG.rotation.x = -0.28; C.add(PG);
  box(0.56, 0.25, 0.016, grey, 0, 0, -0.006, 0.012, PG);                                                // bezel
  for (let i = 0; i < 14; i++) box(0.026, 0.012, 0.008, black, -0.247 + i * 0.038, -0.113, 0.004, 0.003, PG);   // bezel keys
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) box(0.01, 0.022, 0.008, black, s * 0.272, -0.06 + i * 0.04, 0.004, 0.003, PG);
  const PCD = canvasTex(1024, 410, () => {}); const pcd = new THREE.Mesh(new THREE.PlaneGeometry(0.508, 0.203), new THREE.MeshBasicMaterial({ map: PCD, toneMapped: false }));
  pcd.position.set(0, 0.012, 0.0035); PG.add(pcd);   // in front of the bezel face
  const gl = new THREE.Mesh(new THREE.PlaneGeometry(0.508, 0.203), new THREE.MeshPhysicalMaterial({ color: 0x000000, roughness: 0.05, metalness: 0, clearcoat: 1, transparent: true, opacity: 0.18, envMap: env, envMapIntensity: 1.2, depthWrite: false }));
  gl.position.set(0, 0.0003, 0.0012); pcd.add(gl);                                                       // the touchscreen glass: real reflections
  const ISFD = canvasTex(256, 256, (g, w, h) => { g.fillStyle = "#1b4f8c"; g.fillRect(0, 0, w, h / 2); g.fillStyle = "#6b4a2a"; g.fillRect(0, h / 2, w, h / 2); g.strokeStyle = "#fff"; g.lineWidth = 4; g.beginPath(); g.moveTo(40, h / 2); g.lineTo(w - 40, h / 2); g.stroke(); g.fillStyle = "#ffd400"; g.fillRect(w / 2 - 40, h / 2 - 3, 80, 6); });
  const isfd = new THREE.Mesh(new THREE.PlaneGeometry(0.075, 0.075), new THREE.MeshBasicMaterial({ map: ISFD, toneMapped: false })); isfd.position.set(0, -0.14, -2.995); isfd.rotation.x = -0.28; C.add(isfd);
  { const g = new THREE.Group(); g.position.set(-0.4, -0.12, -2.99); g.rotation.x = -0.28; C.add(g); box(0.07, 0.1, 0.012, grey, 0, 0, 0, 0.004, g);   // landing-gear handle (wheel knob)
    const st = cyl(0.006, 0.006, 0.06, metal, 0, 0.0, 0.03, 10, g); st.rotation.x = Math.PI / 2; const wh = new THREE.Mesh(new THREE.TorusGeometry(0.016, 0.006, 10, 24), M({ color: 0xd8d8d0, roughness: 0.4 })); wh.position.set(0, 0, 0.062); g.add(wh);
    box(0.036, 0.006, 0.006, lamp(0x31d36a), -0.0, 0.04, 0.008, 0.002, g); }
  // ---- glare shield (no HUD!): leather-covered cowl with a stitched trim
  const gs = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.6, 64, 1, false, -Math.PI / 2 - 0.8, 1.6), leather); gs.rotation.x = Math.PI / 2; gs.scale.set(1, 1, 0.4); gs.position.set(0, 0.2, -3.25); C.add(gs);
  const trim = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.008, 8, 80, 1.6), black); trim.rotation.set(Math.PI / 2, 0, -Math.PI / 2 - 0.8 + Math.PI); trim.scale.set(1, 1, 0.4); trim.position.set(0, 0.2, -2.95); C.add(trim);

  // ---- side-stick (right) on its console: boot, sculpted grip (lathe), hat switches, trigger, pinky switch
  const stick = new THREE.Group(); stick.position.set(0.44, 0.06, -2.3); C.add(stick);
  { const boot = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.034, 0.05, 20, 6), rubber); boot.position.y = 0.025; stick.add(boot);
    const prof = []; for (let i = 0; i <= 20; i++) { const u = i / 20; prof.push(new THREE.Vector2(0.018 + 0.012 * Math.sin(Math.PI * u) - 0.006 * u + (u > 0.85 ? -0.02 * (u - 0.85) / 0.15 : 0), 0.04 + 0.13 * u)); }
    const gr = new THREE.Mesh(new THREE.LatheGeometry(prof, 40), black); gr.scale.set(1.0, 1, 1.25); gr.rotation.x = -0.12; stick.add(gr);
    for (const [x, y, z, r] of [[0, 0.172, -0.01, 0.006], [0.012, 0.16, 0.012, 0.005], [-0.014, 0.165, 0.006, 0.004]]) cyl(r, r, 0.008, grey, x, y, z, 12, stick);
    const trg = box(0.012, 0.03, 0.012, grey, 0, 0.13, -0.035, 0.004, stick); trg.rotation.x = 0.4; box(0.01, 0.012, 0.01, grey, 0.02, 0.07, -0.02, 0.003, stick); }
  // ---- throttle (left): quadrant, sculpted grip with switches
  const thr = new THREE.Group(); thr.position.set(-0.44, 0.06, -2.22); C.add(thr);
  { box(0.05, 0.1, 0.07, black, 0, 0.05, 0, 0.012, thr); const h = box(0.07, 0.06, 0.12, black, 0.01, 0.12, -0.02, 0.025, thr);
    for (const [x, y, z] of [[0.04, 0.14, -0.05], [0.04, 0.125, -0.02], [0.03, 0.155, -0.075], [-0.015, 0.155, -0.04]]) cyl(0.005, 0.005, 0.008, grey, x, y, z, 10, thr).rotation.z = Math.PI / 2;
    box(0.014, 0.012, 0.03, grey, 0.01, 0.155, 0.02, 0.004, thr); }
  // ---- rudder pedals: ridged plates on arms
  for (const s of [-1, 1]) { const pg = new THREE.Group(); pg.position.set(s * 0.16, -0.42, -2.7); pg.rotation.x = -0.35; C.add(pg);
    box(0.1, 0.16, 0.022, grey, 0, 0, 0, 0.01, pg); for (let i = 0; i < 6; i++) box(0.09, 0.006, 0.006, rubber, 0, -0.065 + i * 0.026, 0.013, 0.002, pg);
    const arm = cyl(0.008, 0.008, 0.22, metal, 0, -0.05, -0.1, 10, pg); arm.rotation.x = 1.1; }

  // ---- the ejection seat (US16E): bucket + side panels, survival kit, quilted cushions, headbox (parachute pack,
  //      canopy breakers, drogue gun), guide rails with rollers, firing handle, oxygen/comm block, harness anchors
  const SEAT = new THREE.Group(); SEAT.position.set(0, 0, -1.72); SEAT.rotation.x = 0.3; C.add(SEAT);
  const sb = (w, h, d, m, x, y, z, r = 0.02) => box(w, h, d, m, x, y, z, r, SEAT);
  sb(0.5, 0.75, 0.08, black, 0, 0.32, 0.04);                                                            // back structure
  for (let i = 0; i < 4; i++) sb(0.44, 0.145, 0.06, fabric, 0, 0.06 + i * 0.152, -0.03, 0.03);           // quilted back cushion
  sb(0.3, 0.12, 0.05, fabric, 0, 0.1, -0.07, 0.03);                                                     // lumbar pad
  sb(0.5, 0.12, 0.5, black, 0, -0.09, -0.24);                                                           // seat pan / survival kit
  for (let i = 0; i < 3; i++) sb(0.44, 0.06, 0.142, fabric, 0, -0.01, -0.1 - i * 0.145, 0.025);           // quilted seat cushion
  for (const s of [-1, 1]) { sb(0.025, 0.2, 0.52, grey, s * 0.262, -0.02, -0.24, 0.008);                   // bucket sides
    const rl = sb(0.04, 1.2, 0.07, metal, s * 0.27, 0.42, 0.08, 0.008); for (let i = 0; i < 4; i++) { const ro = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.02, 20), black); ro.rotation.z = Math.PI / 2; ro.position.set(s * 0.295, 0.0 + i * 0.3, 0.1); SEAT.add(ro); }
    sb(0.03, 0.1, 0.03, black, s * 0.08, 1.08, -0.02, 0.006); }                                          // canopy breakers
  sb(0.42, 0.36, 0.22, fabric, 0, 0.88, 0.02, 0.05); sb(0.44, 0.06, 0.24, grey, 0, 1.06, 0.02, 0.02);   // headbox (parachute) + cap
  const dg = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.32, 20), metal); dg.position.set(0.24, 0.85, 0.06); SEAT.add(dg);   // drogue gun
  const warn = canvasTex(128, 112, (g) => { g.fillStyle = "#e9c21c"; g.beginPath(); g.moveTo(64, 4); g.lineTo(124, 108); g.lineTo(4, 108); g.fill(); g.fillStyle = "#111"; g.font = "bold 18px sans-serif"; g.textAlign = "center"; g.fillText("DANGER", 64, 90); });
  for (const s of [-1, 1]) { const w = new THREE.Mesh(new THREE.PlaneGeometry(0.05, 0.044), new THREE.MeshBasicMaterial({ map: warn, transparent: true })); w.position.set(s * 0.12, 0.98, -0.092); w.rotation.y = Math.PI; SEAT.add(w); }
  const hd = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.012, 12, 32, Math.PI), yb); hd.position.set(0, 0.02, -0.5); hd.rotation.x = -1.2; SEAT.add(hd);
  sb(0.08, 0.05, 0.1, black, -0.27, 0.05, -0.2, 0.01); const oxy = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.03, 16), lamp(0x3dbb5a)); oxy.position.set(-0.27, 0.085, -0.2); SEAT.add(oxy);
  // magnetic transmitter (the head tracker source) under the headbox
  const XMIT = new THREE.Mesh(new RoundedBoxGeometry(0.08, 0.06, 0.08, 2, 0.01), new THREE.MeshStandardMaterial({ color: 0x8a8f95, metalness: 0.6, roughness: 0.4 })); XMIT.position.set(0, 0.7, 0.1); SEAT.add(XMIT);
  // ---- harness: shoulder straps headbox → over the shoulders → buckle, lap belt; rebuilt each pose from the pilot's bones
  const STRAPS = []; for (let i = 0; i < 4; i++) { const m = new THREE.Mesh(new THREE.BufferGeometry(), web); m.castShadow = true; SEAT.add(m); STRAPS.push(m); }
  const buckle = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.012, 32), metal); SEAT.add(buckle);
  const ribbon = (pts, w, up) => { const cur = new THREE.CatmullRomCurve3(pts), n = 40, P = [], I = [];
    for (let i = 0; i <= n; i++) { const p = cur.getPointAt(i / n), tg = cur.getTangentAt(i / n), sd = new THREE.Vector3().crossVectors(tg, up).normalize().multiplyScalar(w / 2);
      P.push(p.x - sd.x, p.y - sd.y, p.z - sd.z, p.x + sd.x, p.y + sd.y, p.z + sd.z); if (i < n) { const a = i * 2; I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(P.map((_, k) => (k % 3 === 0 ? (Math.floor(k / 3) % 2) : 0)).slice(0, (P.length / 3) * 2), 2)); g.setIndex(I); g.computeVertexNormals(); return g; };
  function harness(P) {   // P = the pilot (world bone positions) → straps in SEAT space
    SEAT.updateMatrixWorld(true); const L = (n) => SEAT.worldToLocal(P.wpos(n)); const fwd = new THREE.Vector3(0, 0, -1);
    const lc = L("Bip01 L Clavicle"), rc = L("Bip01 R Clavicle"), ch = L("Bip01 Spine2"), pel = L("Bip01 Pelvis"), lt = L("Bip01 L Thigh"), rt = L("Bip01 R Thigh");
    const bk = pel.clone().add(new THREE.Vector3(0, 0.02, -0.16)); buckle.position.copy(bk); buckle.rotation.x = Math.PI / 2 - 0.3;
    [lc, rc].forEach((c, i) => { const s = i ? 1 : -1; const top = new THREE.Vector3(s * 0.07, 0.72, 0.0), over = c.clone().add(new THREE.Vector3(s * 0.02, 0.09, -0.02)), front = c.clone().add(new THREE.Vector3(s * 0.01, -0.02, -0.12));
      const mid = ch.clone().add(new THREE.Vector3(s * 0.07, -0.08, -0.15)); STRAPS[i].geometry.dispose(); STRAPS[i].geometry = ribbon([top, over, front, mid, bk.clone().add(new THREE.Vector3(s * 0.02, 0.03, 0))], 0.045, new THREE.Vector3(0, 0, 1)); });
    [lt, rt].forEach((th, i) => { const s = i ? 1 : -1; const a = new THREE.Vector3(s * 0.25, -0.02, -0.12), b = th.clone().add(new THREE.Vector3(s * 0.05, 0.05, -0.12));
      STRAPS[2 + i].geometry.dispose(); STRAPS[2 + i].geometry = ribbon([a, a.clone().lerp(b, 0.5).add(new THREE.Vector3(0, 0.03, -0.03)), b, bk.clone().add(new THREE.Vector3(s * 0.03, -0.01, 0))], 0.05, new THREE.Vector3(0, 1, 0)); }); }
  return { C, PCD, pcd, stick, thr, SEAT, XMIT, harness, mats: { dark, grey, black, paint, metal } };
}

// the panoramic display: a moving map (left), the jet's systems + a radar picture (right)
export function drawPCD(tex, t, k = 1) {
  const { g, c } = tex.userData; const w = c.width, h = c.height;
  g.fillStyle = "#020305"; g.fillRect(0, 0, w, h); if (k <= 0) { tex.needsUpdate = true; return; }
  g.globalAlpha = k;
  // map
  const mg = g.createLinearGradient(0, 0, 0, h); mg.addColorStop(0, "#3a3020"); mg.addColorStop(1, "#4b3e28"); g.fillStyle = mg; g.fillRect(8, 8, w / 2 - 12, h - 16);
  g.strokeStyle = "rgba(200,170,120,.35)"; g.lineWidth = 2; for (let i = 0; i < 9; i++) { g.beginPath(); for (let x = 8; x < w / 2 - 4; x += 8) g.lineTo(x, 40 + i * 45 + Math.sin(x * 0.02 + i + t * 0.3) * 14 + ((t * 25) % 45)); g.stroke(); }
  g.fillStyle = "#3dff8c"; g.beginPath(); g.moveTo(w / 4, h / 2 - 14); g.lineTo(w / 4 - 10, h / 2 + 12); g.lineTo(w / 4 + 10, h / 2 + 12); g.fill();
  g.fillStyle = "#e8e8e8"; g.font = "bold 22px M"; g.fillText("TSD 1", 20, 34); g.fillText("40 NM", w / 2 - 100, h - 22);
  // right: systems + radar
  g.fillStyle = "#06090c"; g.fillRect(w / 2 + 4, 8, w / 2 - 12, h - 16);
  g.strokeStyle = "#3dff8c"; g.lineWidth = 3; g.beginPath(); g.arc(w * 0.62, h * 0.62, 120, Math.PI * 1.15, Math.PI * 1.85); g.stroke();
  g.fillStyle = "#3dff8c"; g.fillRect(w * 0.6 + Math.sin(t) * 40, h * 0.4, 12, 12); g.fillStyle = "#ffd166"; g.fillRect(w * 0.66, h * 0.33 + Math.cos(t * 0.7) * 20, 10, 10);
  g.fillStyle = "#cfd6dd"; g.font = "bold 20px M"; g.fillText("FCS", w * 0.86, 40); g.fillText("FUEL 13.2", w * 0.83, 80); g.fillText("ENG 96%", w * 0.84, 120);
  for (let i = 0; i < 6; i++) { g.fillStyle = "#3dff8c"; g.fillRect(w * 0.84, 150 + i * 36, 120 * (0.5 + 0.5 * Math.sin(i + t * 0.2)), 14); }
  g.globalAlpha = 1; tex.needsUpdate = true;
}
