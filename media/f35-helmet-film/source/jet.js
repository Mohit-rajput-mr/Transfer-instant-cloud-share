// THE F-35A: Printables 1351212 "F-35 Lightning II" by leon legeeker (public domain), assembled in kit/models/f35/build_f35.py
// (metres; x = right wing, y = up, z = aft; nose at z ≈ -5.7). The canopy is not a cut in the mesh: a smooth per-pixel mask
// (the sill line from the model's engraved canopy outline) draws it as gold-tinted glass and lets us remove it for the
// cockpit shots. Every skin material can also be "opened" inside the visor window (uWin, pixels) — the DAS see-through.
// Real details (Lockheed Martin / USAF fact sheets): length 15.67 m, span 10.7 m; AN/AAQ-37 DAS = 6 IR apertures (2 above,
// 2 below, 1 each side of the forward fuselage); no HUD — a 20 × 8 inch panoramic touchscreen; Martin-Baker US16E seat;
// right-hand side-stick, left-hand throttle.
import { THREE, H, RoundedBoxGeometry } from "./kit/hd.js";
import { GLTFLoader } from "./kit/lib/jsm/loaders/GLTFLoader.js";
import { NOISE } from "./world.js";
const { V } = H;
export const WIN = { r: new THREE.Vector4(0, 0, 0, 0), k: { value: 0 }, cut: { value: 0 }, xr: { value: 0 } };
const uWin = { value: WIN.r };
// shared shader hook: local position/normal varyings, canopy zone, window discard + a green "dimension edge" glow.
// The skin is double-sided: from inside, the hull is a dark lining (no see-through gaps); above the sill, ahead of the
// canopy rear, the inside is the windscreen/canopy, so it is open.
function hook(mat, { canopy = false, glass = false, tub = false } = {}) {
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { uWin, uWinK: WIN.k, uCut: WIN.cut });
    sh.vertexShader = "varying vec3 vLoc; varying vec3 vNo;\n" + sh.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n vLoc = position; vNo = normal;");
    sh.fragmentShader = `uniform vec4 uWin; uniform float uWinK, uCut; varying vec3 vLoc; varying vec3 vNo; ${NOISE}
      float canopyZone(vec3 p){ vec3 m = p / 0.062; float rear = -12.5 - 2.5 * min(abs(m.x), 6.0) / 6.0;
        return (m.z > -67.0 && m.z < rear && m.y > 3.0) ? 1.0 : 0.0; }
      float canopySkin(vec3 p, vec3 n){ vec3 m = p / 0.062; float sill = 6.0 + 4.0 * clamp((m.z + 66.0) / 20.0, 0.0, 1.0);
        return canopyZone(p) * step(sill, m.y) * step(0.05, normalize(n).y); }
      float winEdge(){ vec2 f = gl_FragCoord.xy; vec2 d = max(vec2(uWin.x - f.x, uWin.y - f.y), vec2(f.x - uWin.z, f.y - uWin.w)); return max(d.x, d.y); }
      ` + sh.fragmentShader.replace("#include <clipping_planes_fragment>", `#include <clipping_planes_fragment>
      ${canopy ? `{ float cz = canopyZone(vLoc), cs = canopySkin(vLoc, vNo);
          ${glass ? "if (cs < 0.5) discard;" : "if (cs > 0.5 || (cz > 0.5 && abs(vLoc.x / 0.062) < 9.6)) { if (uCut > 0.5 || cs > 0.5) discard; }"}
          ${glass ? "" : "{ vec3 m = vLoc / 0.062; float rear = -12.5 - 2.5 * min(abs(m.x), 6.0) / 6.0; if (!gl_FrontFacing && m.y > -2.0 && m.z < rear) discard; }"} }` : ""}
      float we = 1e5; if (uWinK > 0.0) { we = winEdge(); ${tub ? "" : ""} if (we < 0.0) discard; }`)
      .replace("#include <color_fragment>", `#include <color_fragment>
      if (!gl_FrontFacing) diffuseColor.rgb = vec3(0.075, 0.08, 0.085);`)
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
      if (uWinK > 0.0) totalEmissiveRadiance += vec3(0.25, 1.0, 0.45) * 3.0 * uWinK * (1.0 - smoothstep(0.0, 7.0, we));`);
  };
  mat.customProgramCacheKey = () => `f35|${canopy}|${glass}|${tub}`;
  return mat;
}
export const skinMat = (envMap, { hook: hk = {}, ...o } = {}) => hook(new THREE.MeshPhysicalMaterial({ color: 0x5d6368, roughness: 0.46, metalness: 0.22, clearcoat: 0.35, clearcoatRoughness: 0.4, envMap, envMapIntensity: 0.9, side: THREE.DoubleSide, ...o }), hk);

export async function makeJet(env) {
  const JET = new THREE.Group();
  const g = await new GLTFLoader().loadAsync("kit/models/f35/f35a.glb");
  const skin = skinMat(env), nose = skinMat(env, { hook: { canopy: true } });
  const glass = hook(new THREE.MeshPhysicalMaterial({ color: 0x4a3410, roughness: 0.04, metalness: 0.35, envMap: env, envMapIntensity: 1.6, transparent: true, opacity: 0.62, clearcoat: 1, clearcoatRoughness: 0.03, depthWrite: false }), { canopy: true, glass: true });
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
  const C = new THREE.Group();
  const dark = hook(new THREE.MeshPhysicalMaterial({ color: 0x24282c, roughness: 0.75, metalness: 0.1, envMap: env, envMapIntensity: 0.4 }), { tub: true });
  const grey = hook(new THREE.MeshPhysicalMaterial({ color: 0x3c4248, roughness: 0.6, metalness: 0.15, envMap: env, envMapIntensity: 0.5 }), { tub: true });
  const black = hook(new THREE.MeshPhysicalMaterial({ color: 0x0b0c0d, roughness: 0.4, metalness: 0.2, envMap: env, envMapIntensity: 0.6 }), { tub: true });
  const box = (w, h, d, m, x, y, z, r = 0.015) => { const b = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 3, r), m); b.position.set(x, y, z); b.castShadow = b.receiveShadow = true; C.add(b); return b; };
  // tub: floor, side walls up to the sill, rear bulkhead, sill rails
  box(1.18, 0.04, 2.3, dark, 0, -0.56, -2.0, 0.01);
  for (const s of [-1, 1]) { box(0.04, 1.12, 2.3, dark, s * 0.6, 0.0, -2.0, 0.01); box(0.1, 0.05, 2.35, black, s * 0.63, 0.6, -2.0, 0.02);
    // side consoles with switch rows
    const con = box(0.17, 0.08, 1.5, grey, s * 0.5, 0.02, -2.2, 0.02);
    for (let i = 0; i < 9; i++) box(0.12, 0.012, 0.09, black, s * 0.5, 0.068, -2.85 + i * 0.15, 0.004);
  }
  box(1.18, 1.2, 0.05, dark, 0, 0.05, -0.9, 0.01);
  box(1.18, 0.62, 0.05, dark, 0, -0.27, -3.17, 0.01);                                      // footwell bulkhead under the panel
  const kick = box(1.1, 0.05, 0.5, dark, 0, -0.33, -2.95, 0.01); kick.rotation.x = 0.55;   // sloped kick panel / rudder-pedal well
  for (const s of [-1, 1]) { const ch = box(0.05, 0.5, 0.42, grey, s * 0.575, 0.0, -2.98, 0.01); ch.rotation.x = -0.28; }  // panel side cheeks
  // instrument panel + the panoramic cockpit display (two 10 × 8 in halves = one 20 × 8 in touchscreen)
  const panel = box(1.12, 0.42, 0.08, black, 0, 0.02, -3.06, 0.02); panel.rotation.x = -0.28;
  const PCD = canvasTex(1024, 410, () => {}); const pcd = new THREE.Mesh(new THREE.PlaneGeometry(0.508, 0.203), new THREE.MeshBasicMaterial({ map: PCD, toneMapped: false }));
  pcd.position.set(0, 0.05, -3.012); pcd.rotation.x = -0.28; C.add(pcd);
  // glare shield (no HUD glass on it!)
  const gs = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.34, 32, 1, false, -Math.PI / 2 - 0.8, 1.6), black); gs.rotation.x = Math.PI / 2; gs.scale.set(1, 1, 0.32); gs.position.set(0, 0.18, -3.12); C.add(gs);
  // side-stick (right), throttle (left)
  const stick = new THREE.Group(); stick.position.set(0.44, 0.06, -2.3); C.add(stick);
  { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.024, 0.11, 16), black); b.position.y = 0.055; stick.add(b);
    const gr = new THREE.Mesh(new THREE.CapsuleGeometry(0.03, 0.08, 8, 16), black); gr.position.set(0, 0.14, 0); gr.rotation.x = -0.15; stick.add(gr);
    const tr = new THREE.Mesh(new THREE.SphereGeometry(0.012, 12, 8), new THREE.MeshStandardMaterial({ color: 0xb02020 })); tr.position.set(0, 0.2, -0.02); stick.add(tr); }
  const thr = new THREE.Group(); thr.position.set(-0.44, 0.06, -2.22); C.add(thr);
  { const b = new THREE.Mesh(new RoundedBoxGeometry(0.05, 0.1, 0.07, 3, 0.012), black); b.position.y = 0.05; thr.add(b); const h = new THREE.Mesh(new RoundedBoxGeometry(0.07, 0.06, 0.12, 3, 0.02), black); h.position.set(0.01, 0.12, -0.02); thr.add(h); }
  // rudder pedals
  for (const s of [-1, 1]) { const p = box(0.1, 0.16, 0.025, grey, s * 0.16, -0.42, -2.7, 0.01); p.rotation.x = -0.35; }
  // the ejection seat: bucket, cushions, headbox with the canopy breakers, side rails, yellow-black firing handle
  const SEAT = new THREE.Group(); SEAT.position.set(0, 0, -1.72); SEAT.rotation.x = 0.3; C.add(SEAT);   // ~17° recline (top toward the tail)
  const sb = (w, h, d, m, x, y, z, r = 0.02) => { const b = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 3, r), m); b.position.set(x, y, z); b.castShadow = b.receiveShadow = true; SEAT.add(b); return b; };
  const cush = new THREE.MeshPhysicalMaterial({ color: 0x3e4636, roughness: 0.9, sheen: 0.5, sheenColor: new THREE.Color(0x667055), envMap: env, envMapIntensity: 0.3 });
  sb(0.5, 0.75, 0.08, black, 0, 0.32, 0.04); sb(0.44, 0.62, 0.06, cush, 0, 0.3, -0.03, 0.03);            // back + cushion
  sb(0.5, 0.1, 0.5, black, 0, -0.08, -0.24); sb(0.44, 0.06, 0.44, cush, 0, -0.01, -0.26, 0.03);           // pan + cushion
  sb(0.4, 0.34, 0.2, grey, 0, 0.88, 0.02, 0.04);                                                          // headbox
  for (const s of [-1, 1]) { sb(0.04, 1.2, 0.08, grey, s * 0.27, 0.42, 0.06); sb(0.03, 0.1, 0.03, black, s * 0.08, 1.08, -0.02); }     // rails + canopy breakers
  const yb = new THREE.MeshStandardMaterial({ color: 0xe7c21a, roughness: 0.5 }); const hd = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.012, 8, 24, Math.PI), yb); hd.position.set(0, 0.02, -0.5); hd.rotation.x = -1.2; SEAT.add(hd);
  // magnetic transmitter (the head tracker source) under the headbox
  const XMIT = new THREE.Mesh(new RoundedBoxGeometry(0.08, 0.06, 0.08, 2, 0.01), new THREE.MeshStandardMaterial({ color: 0x8a8f95, metalness: 0.6, roughness: 0.4 })); XMIT.position.set(0, 0.7, 0.1); SEAT.add(XMIT);
  return { C, PCD, pcd, stick, thr, SEAT, XMIT, mats: { dark, grey, black } };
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
