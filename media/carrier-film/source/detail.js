// Real-size working parts added to the carrier model (metres, ship frame: bow +z, port +x, flight deck at y = D):
//  · the flight deck's non-skid surface;
//  · bow catapult 1: the slot with its shuttle, and below deck the two launch cylinders with their pistons (power stroke
//    94 m, C-13 type), the water brake at the end, the jet-blast deflector behind the start;
//  · the arresting gear: four cross-deck cables (35 mm, ≈12 m apart) on the angled deck, held up by bow springs, each running
//    through deck sheaves to a hydraulic arresting engine below (a ram pushed into a cylinder of oil through a valve);
//  · a deck-edge elevator, the hangar bay under the flight deck, and deep in the hull two reactors, four shafts and propellers.
import { THREE } from "./kit/hd.js";
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const ANG = (9 * Math.PI) / 180;                       // the landing area is angled 9° to port
export const LAND0 = V(2.5, 0, -150);                         // touchdown end of the landing centre line (deck level)
export const LDIR = V(Math.sin(ANG), 0, Math.cos(ANG));       // landing direction (toward the bow, angled to port)
export const LSIDE = V(Math.cos(ANG), 0, -Math.sin(ANG));     // across the landing area (toward port)
export const CAT = { x: -9.5, z0: 56, z1: 150, stroke: 94 };  // bow catapult 1 (starboard)
export const WIRES = [40, 52, 64, 76];                        // cross-deck cables: metres from the touchdown end along the centre line
export const CAB_R = 0.0175;                                  // 35 mm (1 3/8 in) cable

const tl = new THREE.TextureLoader();
const tex = (u, srgb, rep) => { const t = tl.load(u); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (rep) t.repeat.set(rep, rep); return t; };

/** the deck markings, drawn crisp in deck coordinates (x −42..42, z −167..167; 8 cm per pixel) */
export function deckMarks() {
  const W = 1050, Hh = 4175, X0 = -42, Z0 = -167, S = W / 84;   // px per metre
  const cv = document.createElement("canvas"); cv.width = W; cv.height = Hh; const c = cv.getContext("2d");
  const P = (x, z) => [(x - X0) * S, (z - Z0) * S];
  c.fillStyle = "#000"; c.fillRect(0, 0, W, Hh);
  const line = (a, b, w, col, dash) => { c.strokeStyle = col; c.lineWidth = w * S; c.setLineDash(dash ? dash.map((d) => d * S) : []); c.beginPath(); c.moveTo(...P(...a)); c.lineTo(...P(...b)); c.stroke(); };
  const L = (s, o) => [LAND0.x + LDIR.x * s + LSIDE.x * o, LAND0.z + LDIR.z * s + LSIDE.z * o];
  // tyre marks in the touchdown zone (dark rubber, drawn as a negative value: the shader darkens there)
  c.globalCompositeOperation = "source-over";
  // landing area: white edge lines with a dashed inner line, yellow-on-white dashed centre line, red-white foul line
  for (const o of [-12.5, 12.5]) { line(L(-4, o), L(185, o), 0.45, "#fff"); line(L(-4, o + Math.sign(o) * -1.2), L(185, o + Math.sign(o) * -1.2), 0.22, "#fff", [3, 3]); }
  line(L(0, 0), L(185, 0), 0.5, "#ff0", [6, 6]);
  // the stern ramp edge and the drop line
  line([-30, -163.5], [30, -163.5], 0.5, "#fff");
  // catapult 1 and 2 tracks: yellow edge lines either side of each slot, a red-white limit line at the end
  for (const x of [CAT.x, -CAT.x + 1.5]) { for (const o of [-1.6, 1.6]) line([x + o, CAT.z0 - 6], [x + o, CAT.z1 + 2], 0.18, "#ff0"); line([x - 2.6, CAT.z0 - 1], [x + 2.6, CAT.z0 - 1], 0.3, "#fff"); }
  // the starboard elevator outline: yellow and black hazard stripes
  c.save(); const [ex, ez] = P(-39.5, 3.5); c.translate(ex, ez); const ew = 16 * S, eh = 25 * S;
  c.lineWidth = 0.35 * S; for (let i = 0; i < 40; i++) { c.strokeStyle = i % 2 ? "#111" : "#fc0"; } c.strokeStyle = "#fc0"; c.setLineDash([0.7 * S, 0.7 * S]); c.strokeRect(0, 0, ew, eh); c.restore();
  // deck edge line, all round (white, thin)
  // tie-down pad-eyes: a 1.5 m grid of small steel cups (mid grey)
  c.setLineDash([]); c.fillStyle = "rgba(128,128,128,1)";
  for (let z = Z0 + 2; z < -Z0 - 2; z += 1.5) for (let x = X0 + 1; x < -X0 - 1; x += 1.5) { const [px, pz] = P(x, z); c.beginPath(); c.arc(px, pz, 0.12 * S, 0, Math.PI * 2); c.fill(); }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.flipY = false;
  return { tex: t, X0, Z0, W: 84, L: 334 };
}

export function nonSkid(carrier) {
  // the deck: dark grey non-skid grit coat, 2.5 m texture tiles in world space, crisp painted markings on top, tyre marks
  const D = tex("assets/asphalt_02_diff_1k.jpg", true), R = tex("assets/asphalt_02_rough_1k.jpg");
  const MK = deckMarks(); const NM = tex("assets/asphalt_02_nor_gl_1k.jpg");
  const m = new THREE.MeshStandardMaterial({ map: D, roughnessMap: R, color: 0xffffff, roughness: 1 });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uMk = { value: MK.tex }; sh.uniforms.uNm = { value: NM };
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vWp;").replace("#include <worldpos_vertex>", "#include <worldpos_vertex>\nvWp = (modelMatrix * vec4(transformed, 1.0)).xyz;");
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", `#include <common>
      varying vec3 vWp; uniform sampler2D uMk; uniform sampler2D uNm;
      float h21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
      float vn(vec2 p) { vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f); return mix(mix(h21(i), h21(i + vec2(1, 0)), u.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), u.x), u.y); }`)
      .replace("#include <map_fragment>", `vec2 dUv = vWp.xz / 2.5; vec4 dc = texture2D(map, dUv); float wear = vn(vWp.xz / 7.0) * 0.6 + vn(vWp.xz / 31.0) * 0.4;
        float fz = smoothstep(25.0, 90.0, length(vViewPosition)); vec3 base = vec3(0.085, 0.088, 0.094) * mix(mix(vec3(1.0), vec3(dot(dc.rgb, vec3(0.333))) * 1.9, 0.45), vec3(1.0), fz) * (0.85 + 0.3 * wear);
        // tyre marks: dark streaks along the landing direction in the touchdown zone
        vec2 lq = vec2(dot(vWp.xz - vec2(${LAND0.x.toFixed(3)}, ${LAND0.z.toFixed(3)}), vec2(${LSIDE.x.toFixed(4)}, ${LSIDE.z.toFixed(4)})), dot(vWp.xz - vec2(${LAND0.x.toFixed(3)}, ${LAND0.z.toFixed(3)}), vec2(${LDIR.x.toFixed(4)}, ${LDIR.z.toFixed(4)})));
        float tyre = smoothstep(0.55, 0.85, vn(vec2(lq.x * 1.8, lq.y * 0.04))) * smoothstep(9.0, 4.0, abs(lq.x)) * smoothstep(5.0, 25.0, lq.y) * smoothstep(120.0, 70.0, lq.y);
        base *= 1.0 - 0.55 * tyre;
        vec2 mu = vec2((vWp.x - ${MK.X0.toFixed(1)}) / ${MK.W.toFixed(1)}, (vWp.z - ${MK.Z0.toFixed(1)}) / ${MK.L.toFixed(1)});
        vec4 mk = texture2D(uMk, mu); float a = max(mk.r, max(mk.g, mk.b));
        float scuff = smoothstep(0.25, 0.7, vn(vWp.xz * 1.7)) * 0.35 + tyre * 0.4;
        diffuseColor.rgb *= mix(base, mk.rgb * 0.62, a * (1.0 - scuff));`)
      .replace("#include <roughnessmap_fragment>", `float roughnessFactor = mix(clamp(texture2D(roughnessMap, vWp.xz / 2.5).g * 1.1, 0.78, 1.0), 0.88, max(1.0 - smoothstep(0.5, 4.0, length(vViewPosition)), smoothstep(8.0, 30.0, length(vViewPosition))));`)
      .replace("#include <normal_fragment_maps>", `{ vec3 tn = texture2D(uNm, vWp.xz / 2.5).xyz * 2.0 - 1.0; float bk = 0.7 * smoothstep(0.5, 4.0, length(vViewPosition)) * (1.0 - smoothstep(10.0, 40.0, length(vViewPosition)));
        vec3 nw = normalize(vec3(tn.x * bk, 1.0, -tn.y * bk)); normal = normalize((viewMatrix * vec4(nw, 0.0)).xyz); }`);
  };
  carrier.traverse((o) => {
    if (o.isMesh && (o.material?.name === "paint_bump" || o.material?.name === "concrete_baked")) { o.material = m; }
    if (o.isMesh && o.material?.name === "decal_texture") o.visible = false;   // the hull number on the island
  });
  return m;
}

const steel = () => new THREE.MeshStandardMaterial({ color: 0x8a8e93, metalness: 1, roughness: 0.32 });
const darkSteel = () => new THREE.MeshStandardMaterial({ color: 0x3b3e42, metalness: 0.9, roughness: 0.45 });
const greyPaint = () => new THREE.MeshStandardMaterial({ color: 0x8d949b, metalness: 0.1, roughness: 0.6 });
const oil = () => new THREE.MeshPhysicalMaterial({ color: 0xb8860b, metalness: 0, roughness: 0.04, transparent: true, opacity: 0.6, depthWrite: false, clearcoat: 1, side: THREE.DoubleSide });

/** the catapult: on deck (slot, shuttle, JBD) and below deck (cylinders, pistons, water brake). Returns {group, under, setShuttle(z), jbd(k)} */
export function buildCatapult(D) {
  const g = new THREE.Group(), under = new THREE.Group(); g.add(under);
  const L = CAT.z1 - CAT.z0 + 4, zc = (CAT.z0 + CAT.z1) / 2;
  // the slot: two steel lips with a 4 cm dark gap between them
  const lipM = new THREE.MeshStandardMaterial({ color: 0x4a4d52, metalness: 0.7, roughness: 0.6 });
  for (const s of [-1, 1]) { const lip = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.012, L), lipM); lip.position.set(CAT.x + s * 0.1, D + 0.004, zc); lip.receiveShadow = true; g.add(lip); }
  const gap = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.03, L), new THREE.MeshStandardMaterial({ color: 0x050505, roughness: 1 })); gap.position.set(CAT.x, D + 0.002, zc); g.add(gap);
  // the shuttle: a steel block riding in the slot, with the spreader that takes the jet's launch bar
  const sh = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.16, 1.1), darkSteel()); body.position.y = 0.06; sh.add(body);
  const horn = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.08, 0.18), steel()); horn.position.set(0, 0.13, 0.42); sh.add(horn);
  g.add(sh);
  // the jet-blast deflector: a hinged panel behind the start (raised for the launch)
  const jbdG = new THREE.Group(); jbdG.position.set(CAT.x, D, CAT.z0 - 12.5); g.add(jbdG);
  const jbdPanel = new THREE.Mesh(new THREE.BoxGeometry(16, 4.2, 0.35), new THREE.MeshStandardMaterial({ color: 0x5c6066, metalness: 0.4, roughness: 0.55 })); jbdPanel.position.set(0, 2.1, -0.18); jbdPanel.castShadow = true; jbdG.add(jbdPanel);
  // ribs on the panel's front (cooling water pipes)
  for (let i = 0; i < 12; i++) { const r = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 4.0, 10), steel()); r.position.set(-7.5 + i * 1.36, 2.1, 0.02); jbdG.add(r); }
  // below deck: two launch cylinders (≈ 0.53 m bore) side by side, the pistons joined to the shuttle, the water brake at the end
  // the slotted launch cylinders, drawn cut open along the top (cutaway) so the pistons show inside
  const cylM = new THREE.MeshStandardMaterial({ color: 0x40464d, metalness: 0.85, roughness: 0.4, side: THREE.DoubleSide });
  const yC = D - 1.35;
  for (const s of [-1, 1]) {
    const c = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, L, 40, 1, true, Math.PI / 2 + 0.5, Math.PI * 2 - 1.0), cylM); c.rotation.x = Math.PI / 2; c.rotation.y = 0; c.position.set(CAT.x + s * 0.42, yC, zc); under.add(c);
    for (let k = 0; k <= 16; k++) { const f = new THREE.Mesh(new THREE.TorusGeometry(0.31, 0.035, 8, 40, Math.PI * 2 - 1.0), steel()); f.rotation.z = Math.PI / 2 + 0.5; f.position.set(CAT.x + s * 0.42, yC, CAT.z0 - 2 + (k / 16) * L); under.add(f); }
    const wb = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 6, 32), darkSteel()); wb.rotation.x = Math.PI / 2; wb.position.set(CAT.x + s * 0.42, yC, CAT.z1 + 4); under.add(wb);
  }
  const pistons = new THREE.Group(); under.add(pistons);
  for (const s of [-1, 1]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 2.2, 32), new THREE.MeshStandardMaterial({ color: 0xe6e9ec, metalness: 1, roughness: 0.12 })); p.rotation.x = Math.PI / 2; p.position.set(CAT.x + s * 0.42, yC, -1.1); pistons.add(p);
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 3.0, 20), steel()); rod.rotation.x = Math.PI / 2; rod.position.set(CAT.x + s * 0.42, yC, -3.6); pistons.add(rod); }
  const conn = new THREE.Mesh(new THREE.BoxGeometry(1.0, 1.25, 0.5), new THREE.MeshStandardMaterial({ color: 0xd08a1a, metalness: 0.5, roughness: 0.45 })); conn.position.set(CAT.x, yC + 0.6, 0); pistons.add(conn);
  // the trough under the slot that the connector runs in
  const tr = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.06, L), new THREE.MeshStandardMaterial({ color: 0x4a4f55, metalness: 0.6, roughness: 0.5, transparent: true, opacity: 0.6, depthWrite: false })); tr.position.set(CAT.x, yC - 0.4, zc); under.add(tr);
  const setShuttle = (z) => { sh.position.set(CAT.x, D, z); pistons.position.z = z; };
  setShuttle(CAT.z0);
  const jbd = (k) => { jbdG.rotation.x = -(1 - k) * Math.PI / 2 + k * (-0.28); jbdG.visible = k > 0.01; };   // lowered, it is flush with the deck   // 0 = flush with the deck, 1 = raised (≈ 74°)
  jbd(0);
  return { group: g, under, setShuttle, jbd, yC, shuttle: sh };
}

/** a straight cable piece between two points (a 35 mm cylinder) */
function rod(a, b, r, m) { const d = b.clone().sub(a), L = d.length(); const c = new THREE.Mesh(new THREE.CylinderGeometry(r, r, L, 16), m); c.position.copy(a).addScaledVector(d, 0.5); c.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize()); return c; }

/** the arresting gear: 4 cross-deck pendants (deck), their sheaves, and below deck the purchase cables + 4 engines */
export function buildArrest(D) {
  const g = new THREE.Group(), under = new THREE.Group(); g.add(under);
  const cabM = new THREE.MeshStandardMaterial({ color: 0x6f7378, metalness: 0.95, roughness: 0.38 });
  const span = 34, W = [];
  WIRES.forEach((s, i) => {
    const c = LAND0.clone().addScaledVector(LDIR, s); c.y = D;
    const a = c.clone().addScaledVector(LSIDE, -span / 2), b = c.clone().addScaledVector(LSIDE, span / 2);
    // the cable sags between bow springs (raised 10–14 cm) and drops into deck sheaves at both ends
    const pts = [a.clone().setY(D - 0.15), a.clone().setY(D + 0.02)]; const n = 24;
    for (let k = 1; k < n; k++) { const f = k / n; const p = a.clone().lerp(b, f); const sup = [0.12, 0.38, 0.62, 0.88]; const near = Math.min(...sup.map((q) => Math.abs(f - q))); p.y = D + 0.05 + 0.07 * Math.exp(-near * near * 600); pts.push(p); }
    pts.push(b.clone().setY(D + 0.02), b.clone().setY(D - 0.15));
    const curve = new THREE.CatmullRomCurve3(pts); const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 160, CAB_R, 12), cabM); tube.castShadow = true; g.add(tube);
    // bow springs: curved steel leaf supports
    for (const q of [0.12, 0.38, 0.62, 0.88]) { const p = a.clone().lerp(b, q); const sp = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.018, 8, 20, Math.PI), steel()); sp.position.set(p.x, D, p.z); sp.rotation.y = Math.atan2(LDIR.x, LDIR.z); g.add(sp); }
    // the deck sheaves at the two ends
    for (const e of [a, b]) { const sv = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.12, 28), darkSteel()); sv.position.set(e.x, D - 0.02, e.z); g.add(sv); }
    W.push({ a, b, c, tube, curve, s });
  });
  // below deck: each pendant's ends connect to a purchase cable that runs over sheaves down to an arresting engine (a long
  // hydraulic cylinder: the cable pulls a crosshead that drives a ram into the oil, a valve sets the pressure)
  const engines = [];
  W.forEach((w, i) => {
    const y = D - 5.2 - i * 0.0, z0 = w.c.z - 4, x0 = -18 + i * 0.0, eg = new THREE.Group(); eg.position.set(0, y, z0 + i * 2.2); under.add(eg);
    // the cylinder, drawn cut open along its top half (cutaway): dark steel shell, the oil inside, the chromed ram
    const shellM = new THREE.MeshStandardMaterial({ color: 0x3d434a, metalness: 0.85, roughness: 0.4, side: THREE.DoubleSide });
    const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.58, 14, 48, 1, true, Math.PI / 2, Math.PI), shellM); cyl.rotation.z = Math.PI / 2; cyl.position.set(-2, 0, 0); eg.add(cyl);
    for (const xe of [-9, 5]) { const endc = new THREE.Mesh(new THREE.CylinderGeometry(0.66, 0.66, 0.25, 48), shellM); endc.rotation.z = Math.PI / 2; endc.position.set(xe, 0, 0); eg.add(endc); }
    const oilC = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.52, 13.7, 40, 1, false, Math.PI / 2, Math.PI), oil()); oilC.rotation.z = Math.PI / 2; oilC.position.set(-2, 0, 0); eg.add(oilC);
    const ram = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 12, 32), new THREE.MeshStandardMaterial({ color: 0xe6e9ec, metalness: 1, roughness: 0.12 })); ram.rotation.z = Math.PI / 2; eg.add(ram);
    const cross = new THREE.Group(); eg.add(cross);
    for (let k = 0; k < 3; k++) { const sv = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 0.2, 32), darkSteel()); sv.rotation.x = Math.PI / 2; sv.position.set(0, 0, -0.5 + k * 0.5); cross.add(sv); }
    for (let k = 0; k < 3; k++) { const sv = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 0.2, 32), darkSteel()); sv.rotation.x = Math.PI / 2; sv.position.set(-13, 0, -0.5 + k * 0.5); eg.add(sv); }
    const valve = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.4, 1.2), new THREE.MeshStandardMaterial({ color: 0xb03028, metalness: 0.3, roughness: 0.5 })); valve.position.set(-10.5, 1.2, 0); eg.add(valve);
    const base = new THREE.Mesh(new THREE.BoxGeometry(16, 0.25, 2.2), greyPaint()); base.position.set(-4, -0.8, 0); eg.add(base);
    // purchase cable: from the pendant end down through the deck to the engine's sheave pack
    const pc = rod(w.a.clone().setY(D - 0.15), V(eg.position.x + 5, y + 0.7, eg.position.z), 0.019, cabM); under.add(pc);
    engines.push({ eg, ram, cross, oilC, pc, w });
  });
  /** k = 0..1 how far the engine's ram has been driven in (the cable paid out) */
  const setEngine = (i, k) => { const e = engines[i]; e.cross.position.x = 6.5 - k * 9; e.ram.position.x = e.cross.position.x - 6; };
  engines.forEach((e, i) => setEngine(i, 0));
  return { group: g, under, wires: W, engines, setEngine, cabM };
}

/** a deck-edge elevator (starboard, forward of the island), the hangar bay under the flight deck, and the machinery deep below */
export function buildInside(D, box) {
  const g = new THREE.Group();
  const HF = D - 10.6;                                    // hangar deck: ≈ 10.6 m under the flight deck (7.9 m clear height)
  const elev = new THREE.Group(); g.add(elev);
  const plat = new THREE.Mesh(new THREE.BoxGeometry(16, 0.5, 25), new THREE.MeshStandardMaterial({ color: 0x55595f, metalness: 0.3, roughness: 0.8 })); plat.position.set(-31.5, D - 0.25, 16); plat.castShadow = plat.receiveShadow = true; elev.add(plat);
  // the hangar: a long bay, ≈ 210 m × 33 m, 7.9 m tall, with frames along its walls
  const hang = new THREE.Group(); g.add(hang);
  const fl = new THREE.Mesh(new THREE.BoxGeometry(33, 0.3, 210), new THREE.MeshStandardMaterial({ color: 0x4c5056, roughness: 0.85 })); fl.position.set(-6, HF - 0.15, -10); fl.receiveShadow = true; hang.add(fl);
  for (let k = 0; k <= 21; k++) for (const s of [-1, 1]) { const fr = new THREE.Mesh(new THREE.BoxGeometry(0.4, 7.9, 0.6), greyPaint()); fr.position.set(-6 + s * 16.5, HF + 3.95, -115 + k * 10); hang.add(fr); }
  const ceil = new THREE.Mesh(new THREE.BoxGeometry(33, 0.3, 210), greyPaint()); ceil.position.set(-6, HF + 7.9 + 0.15, -10); hang.add(ceil);
  // deep below: two reactor compartments, turbines, four shafts to four propellers
  const mach = new THREE.Group(); g.add(mach);
  const rM = new THREE.MeshStandardMaterial({ color: 0xd8dde2, metalness: 0.7, roughness: 0.3 });
  const reactors = [];
  for (const z of [-28, 6]) { const vsl = new THREE.Mesh(new THREE.CapsuleGeometry(3.0, 5.0, 8, 32), rM); vsl.position.set(0, -6.5, z); mach.add(vsl); reactors.push(vsl);
    const shield = new THREE.Mesh(new THREE.BoxGeometry(14, 12, 16), new THREE.MeshStandardMaterial({ color: 0x6d7a86, metalness: 0.2, roughness: 0.7, transparent: true, opacity: 0.18, depthWrite: false })); shield.position.set(0, -5.5, z); mach.add(shield);
    for (const s of [-1, 1]) { const sg = new THREE.Mesh(new THREE.CapsuleGeometry(1.2, 6, 6, 24), steel()); sg.position.set(s * 4.8, -5.5, z); mach.add(sg); } }
  const shafts = [];
  for (const x of [-12, -4.5, 4.5, 12]) { const turb = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.6, 7, 32), darkSteel()); turb.rotation.x = Math.PI / 2; turb.position.set(x, -6.2, -55); mach.add(turb);
    const zEnd = -150 + Math.abs(x) * 0.4; const sh = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, -58.5 - zEnd, 16), steel()); sh.rotation.x = Math.PI / 2; sh.position.set(x, -6.6 - (Math.abs(x) > 8 ? 0.6 : 0), (-58.5 + zEnd) / 2); mach.add(sh);
    const prop = new THREE.Group(); prop.position.set(x, -7.5, zEnd - 0.5); mach.add(prop);
    for (let b = 0; b < 5; b++) { const bl = new THREE.Mesh(new THREE.BoxGeometry(0.25, 3.1, 1.3), new THREE.MeshStandardMaterial({ color: 0xb08a4a, metalness: 1, roughness: 0.25 })); bl.position.y = 1.7; bl.rotation.y = 0.5; const arm = new THREE.Group(); arm.rotation.z = (b / 5) * Math.PI * 2; arm.add(bl); prop.add(arm); }
    const hub = new THREE.Mesh(new THREE.SphereGeometry(0.75, 20, 14), new THREE.MeshStandardMaterial({ color: 0xb08a4a, metalness: 1, roughness: 0.25 })); prop.add(hub);
    shafts.push({ sh, prop }); }
  return { group: g, elev, plat, hang, HF, mach, reactors, shafts };
}

/** the steel wire rope, for the close-up: 6 strands of 19 wires (1 + 6 + 12) laid round a core, 35 mm, with a cut end */
export function buildCableMacro(len = 0.30) {
  const g = new THREE.Group();
  const wireM = new THREE.MeshStandardMaterial({ color: 0x9a9fa5, metalness: 1, roughness: 0.3 });
  const coreM = new THREE.MeshStandardMaterial({ color: 0x5a4a32, roughness: 0.9 });
  const capM = new THREE.MeshStandardMaterial({ color: 0xc9ccd0, metalness: 1, roughness: 0.18 });   // freshly cut steel
  const R = CAB_R, rs = R / 3.0, layS = 0.22, layW = 0.075;   // strand radius ≈ R/3; strand lay 220 mm, wire lay 75 mm
  const core = new THREE.Mesh(new THREE.CylinderGeometry(rs * 0.95, rs * 0.95, len, 24), coreM); core.rotation.x = Math.PI / 2; core.position.z = len / 2; g.add(core);
  const wires = [];
  for (let s = 0; s < 6; s++) {
    const ph = (s / 6) * Math.PI * 2, rS = 2 * rs * 0.98;
    const lay = [[0, 0, rs / 5], ...Array.from({ length: 6 }, (_, k) => [rs * 0.36, (k / 6) * Math.PI * 2, rs * 0.18]), ...Array.from({ length: 12 }, (_, k) => [rs * 0.72, (k / 12) * Math.PI * 2, rs * 0.16])];
    for (const [rw, pw, wr] of lay) {
      class H extends THREE.Curve { getPoint(u) { const z = u * len; const a = ph + (2 * Math.PI * z) / layS; const cx = Math.cos(a) * rS, cy = Math.sin(a) * rS; const b = pw - (2 * Math.PI * z) / layW; return V(cx + Math.cos(b + a) * rw, cy + Math.sin(b + a) * rw, z); } }
      const hc = new H(), tg = new THREE.TubeGeometry(hc, Math.round(len * 1400), wr, 10); const m = new THREE.Mesh(tg, wireM); m.castShadow = m.receiveShadow = true; g.add(m); wires.push(m);
      const cap = new THREE.Mesh(new THREE.CircleGeometry(wr, 16), capM); cap.position.copy(hc.getPoint(0)); cap.lookAt(cap.position.clone().sub(hc.getTangent(0))); g.add(cap);
    }
  }
  return { group: g, wires, wireM };
}
