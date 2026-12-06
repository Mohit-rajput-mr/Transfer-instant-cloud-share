// THE JOKE GUNS — real licensed gun models (Objaverse, CC BY) + joke builds made from real-looking machined/welded parts.
// Every gun lives in its own frame: +z = muzzle direction, +y = up, origin = where the shooting hand's palm sits.
//   GUN.grip (origin), GUN.support (left hand, local), GUN.muzzle (local), GUN.trigger (local)
//  · revolver: "modern revolver" by Volodya_all (CC BY) + our stepped-cone giant silencer (anodised aluminium, machined rings)
//  · pump shotgun: "ShotGun" by n-div_normals (CC BY); its fore-end slides in the vertex shader (uPump) — the real pump action
//  · 16-barrel: 4×4 seamless tubes, welded clamp bands, a milled receiver on a hinge pin, 16 triggers in a row, a real wooden
//    stock ("Shotgun" by GMmdoels, CC BY), 16 brass shells with primers
//  · juice box: a 200 ml carton (rounded box, printed sides of our own brand "TONS OF VITAMINS"), striped bendy straw
//  · "Patrick": a turned receiver hub, 5 curved box magazines (ribbed steel), short barrel + brake, the finger hole at the back
import { THREE, H } from "./kit/hd.js";
import { RoundedBoxGeometry } from "./kit/lib/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "./kit/lib/jsm/utils/BufferGeometryUtils.js";
import { glb, SKYTEX } from "./set.js";
const { V } = H;
const _o = new THREE.Object3D();
const merge = (gs) => mergeGeometries(gs.map((g) => { g = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(g.attributes)) if (!["position", "normal", "uv"].includes(k)) g.deleteAttribute(k); if (!g.attributes.uv) g.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2)); return g; }));
const msh = (g, m, parent) => { const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = true; if (parent) parent.add(o); return o; };
/** lathe along +z from a profile [[z, r], …] */
function latheZ(prof, seg = 48) { const g = new THREE.LatheGeometry(prof.map(([z, r]) => new THREE.Vector2(r, z)), seg); g.rotateX(Math.PI / 2); return g; }
function tubeZ(r, R, z0, z1, seg = 24) { return latheZ([[z0, r], [z0, R], [z1, R], [z1, r], [z0 + 0.0001, r]], seg); }
const cylZ = (r, z0, z1, seg = 24) => { const g = new THREE.CylinderGeometry(r, r, z1 - z0, seg); g.rotateX(Math.PI / 2); g.translate(0, 0, (z0 + z1) / 2); return g; };
const boxAt = (w, h, d, x, y, z) => { const g = new THREE.BoxGeometry(w, h, d); g.translate(x, y, z); return g; };

// ---------- materials ----------
const envd = (m, k = 0.9) => { m.envMap = SKYTEX; m.envMapIntensity = k; return m; };
export const GM = {
  blued: envd(new THREE.MeshPhysicalMaterial({ color: 0x1c1e22, metalness: 1, roughness: 0.33, clearcoat: 0.3, clearcoatRoughness: 0.4 })),
  anod: envd(new THREE.MeshPhysicalMaterial({ color: 0x141518, metalness: 0.6, roughness: 0.42, clearcoat: 0.5, clearcoatRoughness: 0.35 }), 0.7),
  steel: envd(new THREE.MeshStandardMaterial({ color: 0x8e9398, metalness: 1, roughness: 0.38 })),
  raw: envd(new THREE.MeshStandardMaterial({ color: 0x5b5d5f, metalness: 0.9, roughness: 0.55 }), 0.6),
  weld: new THREE.MeshStandardMaterial({ color: 0x3a3430, metalness: 0.7, roughness: 0.75 }),
  brass: envd(new THREE.MeshStandardMaterial({ color: 0xc9a24a, metalness: 1, roughness: 0.25 })),
  hull: new THREE.MeshPhysicalMaterial({ color: 0xb2241c, roughness: 0.45, clearcoat: 0.6 }),
  bore: new THREE.MeshStandardMaterial({ color: 0x050505, roughness: 0.9 }),
  rubber: new THREE.MeshStandardMaterial({ color: 0x141414, roughness: 0.9 }),
  webbing: new THREE.MeshStandardMaterial({ color: 0x3d4630, roughness: 0.95 }),
};
// machining marks on big turned surfaces (fine concentric grooves → roughness/normal variation)
const WOODT = new THREE.TextureLoader(); const wt = (u, c) => { const t = WOODT.load(u); t.wrapS = t.wrapT = THREE.RepeatWrapping; if (c) t.colorSpace = THREE.SRGBColorSpace; return t; };
const WOOD = new THREE.MeshPhysicalMaterial({ map: wt("kit/ph/wood_table_001/wood_table_001_diff_1k.jpg", true), normalMap: wt("kit/ph/wood_table_001/wood_table_001_nor_gl_1k.jpg"), color: 0xb07850, roughness: 0.42, clearcoat: 0.7, clearcoatRoughness: 0.25 });
const lathTex = H.canvasTex(16, 512, (g, w, h) => { for (let y = 0; y < h; y++) { const v = 120 + 60 * Math.sin(y * 1.9) + (Math.random() * 30); g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(0, y, w, 1); } });
lathTex.colorSpace = THREE.NoColorSpace; lathTex.wrapS = lathTex.wrapT = THREE.RepeatWrapping;

// ---------- 1. revolver + the giant silencer ----------
export async function makeRevolver() {
  const raw = await glb("assets/revolver_19f1c001.glb");
  raw.traverse((m) => { if (m.isMesh) { const mm = m.material; if (mm.isMeshStandardMaterial) { mm.envMap = SKYTEX; mm.envMapIntensity = 0.9; } } });
  const G = new THREE.Group(); const inner = new THREE.Group(); inner.add(raw); G.add(inner);
  inner.rotation.y = -Math.PI / 2;                                    // the model's barrel runs +x → our +z
  let b = new THREE.Box3().setFromObject(inner), s = b.getSize(V()); inner.scale.setScalar(0.245 / s.z);   // 9.6 in overall (3 in barrel)
  b = new THREE.Box3().setFromObject(inner); s = b.getSize(V());
  // grip (palm) 13 % from the back, 33 % up the frame; muzzle at the front, 87 % up
  const grip = V((b.min.x + b.max.x) / 2, b.min.y + 0.33 * s.y, b.min.z + 0.13 * s.z); inner.position.sub(grip);
  G.userData = { muzzle: V(0, b.min.y + 0.86 * s.y - grip.y, b.max.z - grip.z), trigger: V(0, b.min.y + 0.52 * s.y - grip.y, b.min.z + 0.3 * s.z - grip.z), support: V(-0.03, -0.02, 0.01), size: s };
  return G;
}
/** stepped cone: 7 turned sections, each with a chamfer and a groove; 3.2 m long, Ø 0.66 m at the end; a knurled coupling nut */
export function makeSilencer() {
  const G = new THREE.Group(); const prof = [[0, 0.0], [0, 0.0135], [0.002, 0.021]];
  const steps = [[0.07, 0.021], [0.14, 0.032], [0.3, 0.05], [0.55, 0.08], [0.9, 0.12], [1.4, 0.17], [2.15, 0.24], [3.2, 0.33]];
  let z0 = 0.002, r0 = 0.021;
  for (let i = 1; i < steps.length; i++) { const [z1, r1] = steps[i]; const zA = steps[i - 1][0];
    prof.push([zA + 0.004, r1 - 0.004], [zA + 0.012, r1]);                 // chamfered step face
    const L = z1 - zA; prof.push([zA + L * 0.48, r1], [zA + L * 0.48, r1 - 0.006], [zA + L * 0.5, r1 - 0.006], [zA + L * 0.5, r1]);   // groove
    prof.push([z1 - 0.006, r1], [z1, r1 - 0.006]); r0 = r1; }
  prof.push([3.2, 0.03], [3.12, 0.03], [3.12, 0.0]);                     // end cap with the bore recess
  const body = latheZ(prof, 72); const m = GM.anod.clone(); m.roughnessMap = lathTex; m.roughness = 1; msh(body, m, G);
  const nut = latheZ([[-0.035, 0], [-0.035, 0.024], [0.0, 0.024], [0.0, 0.0]], 18); const nm = GM.steel.clone(); msh(nut, nm, G);   // coupling nut (flats)
  const bore = new THREE.Mesh(new THREE.CircleGeometry(0.03, 32), GM.bore); bore.position.z = 3.121; G.add(bore);
  // vent holes ring near the end
  const vh = []; for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; const g = new THREE.CircleGeometry(0.018, 14); g.translate(0, 0, 0); _o.position.set(Math.cos(a) * 0.236, Math.sin(a) * 0.236, 2.95); _o.lookAt(Math.cos(a) * 2, Math.sin(a) * 2, 2.95); _o.updateMatrix(); g.applyMatrix4(_o.matrix); vh.push(g); }
  msh(merge(vh), GM.bore, G).position.multiplyScalar(1);
  // the rest the helper's shoulders take (where it's 0.33 m wide), measured from the joint
  G.userData = { len: 3.2, endR: 0.33, rAt: (z) => { let r = 0.021; for (const [zz, rr] of steps) if (z >= zz) r = rr; return r; } };
  return G;
}

// ---------- 2. pump shotgun (fore-end slides) ----------
let PUMP_RAW = null;
export async function makePump(name) {
  const raw = await glb("assets/pump_53dbac8a.glb"); PUMP_RAW ||= raw;
  const G = new THREE.Group(); const inner = new THREE.Group(); inner.add(raw); G.add(inner); inner.rotation.y = -Math.PI / 2;
  let b = new THREE.Box3().setFromObject(inner), s = b.getSize(V()); inner.scale.setScalar(1.0 / s.z);
  b = new THREE.Box3().setFromObject(inner); s = b.getSize(V());
  const grip = V((b.min.x + b.max.x) / 2, b.min.y + 0.22 * s.y, b.min.z + 0.29 * s.z); inner.position.sub(grip);
  const U = { uPump: { value: 0 } }; G.userData.U = U;
  // fore-end region in GUN space: 54–82 % of the length, below the barrel line → slides back by uPump (m)
  const zA = b.min.z + 0.535 * s.z - grip.z, zB = b.min.z + 0.83 * s.z - grip.z, yTop = b.min.y + 0.52 * s.y - grip.y;
  G.updateMatrixWorld(true);
  raw.traverse((m) => { if (!m.isMesh) return; const mm = m.material.clone(); m.material = mm; if (mm.isMeshStandardMaterial) { mm.envMap = SKYTEX; mm.envMapIntensity = 0.85; }
    const toGun = new THREE.Matrix4().copy(G.matrixWorld).invert().multiply(m.matrixWorld), toMesh = toGun.clone().invert();
    mm.onBeforeCompile = (sh) => { sh.uniforms.uPump = U.uPump; sh.uniforms.uToGun = { value: toGun }; sh.uniforms.uToMesh = { value: toMesh };
      sh.vertexShader = "uniform float uPump; uniform mat4 uToGun, uToMesh;\n" + sh.vertexShader.replace("#include <begin_vertex>", `#include <begin_vertex>
        { vec4 gp = uToGun * vec4(transformed, 1.0); if (gp.z > ${zA.toFixed(4)} && gp.z < ${zB.toFixed(4)} && gp.y < ${yTop.toFixed(4)}) { gp.z -= uPump; transformed = (uToMesh * gp).xyz; } }`); };
    mm.customProgramCacheKey = () => "pump" + name; });
  G.userData = { ...G.userData, muzzle: V(0, b.min.y + 0.63 * s.y - grip.y, b.max.z - grip.z), support: V(0, b.min.y + 0.36 * s.y - grip.y, (zA + zB) / 2), trigger: V(0, b.min.y + 0.4 * s.y - grip.y, 0.05), size: s, zA, zB };
  return G;
}
/** HOOP / TOWEL / FWD rig (on the pelvis): a bent steel hoop (Ø 0.76 m, 25 mm tube) or a webbing belt, two shotguns clamped on */
export function makeHoop() {
  const G = new THREE.Group();
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.37, 0.0125, 12, 96), GM.raw); ring.rotation.x = Math.PI / 2; ring.castShadow = true; G.add(ring);
  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.05, 48, 1, true), GM.webbing); belt.scale.set(1.0, 1, 0.72); belt.castShadow = true; G.add(belt);
  const clamps = []; for (const a of [0, Math.PI]) for (const dz of [-0.12, 0.12]) { const g = new THREE.TorusGeometry(0.028, 0.008, 8, 20); g.rotateY(Math.PI / 2); g.translate(dz, 0, 0); g.rotateY(a); g.translate(Math.sin(a) * 0.37, 0, Math.cos(a) * 0.37); clamps.push(g); }
  const cl = msh(merge(clamps), GM.steel, G);
  G.userData = { ring, belt, clamps: cl };
  return G;
}
/** drum magazine (two 20-round drums joined, like a twin-drum shotgun mag), clicks under the two side-by-side guns */
export function makeDrum() {
  const G = new THREE.Group(); const prof = [[-0.045, 0], [-0.045, 0.1], [-0.04, 0.105], [0.04, 0.105], [0.045, 0.1], [0.045, 0]];
  for (const x of [-0.06, 0.06]) { const d = latheZ(prof, 40); d.rotateY(Math.PI / 2); d.translate(x, -0.12, 0); msh(d, GM.anod, G);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.012, 28), GM.steel); cap.rotation.z = Math.PI / 2; cap.position.set(x + Math.sign(x) * 0.05, -0.12, 0); G.add(cap); }
  msh(boxAt(0.05, 0.08, 0.06, 0, -0.02, 0), GM.anod, G);
  return G;
}

// ---------- 3. the 16-barrel shotgun ----------
export async function makeSixteen() {
  const G = new THREE.Group();
  const P = 0.05, L = 0.74, R = 0.0215, r = 0.0095;                       // 4×4 at 50 mm pitch; 12 ga tubes (OD 43 mm)
  const blk = new THREE.Group(); G.add(blk);                              // the barrel block: pivots on the hinge pin
  const bar = [], bores = [], bands = [], welds = [];
  const off = (i) => (i - 1.5) * P;
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const x = off(i), y = off(j) + 0.11;
    const t = tubeZ(r, R, 0, L, 20); t.translate(x, y, 0); bar.push(t);
    const crown = latheZ([[L, r], [L + 0.002, R - 0.003]], 20); crown.translate(x, y, 0); bar.push(crown);
    const bo = new THREE.CircleGeometry(r, 16); bo.translate(x, y, L - 0.004); bores.push(bo); }
  for (const z of [0.08, 0.36, 0.66]) { bands.push(boxAt(4 * P + 0.012, 0.006, 0.05, 0, 0.11 + 2 * P + 0.003, z), boxAt(4 * P + 0.012, 0.006, 0.05, 0, 0.11 - 2 * P - 0.003, z), boxAt(0.006, 4 * P + 0.012, 0.05, 2 * P + 0.003, 0.11, z), boxAt(0.006, 4 * P + 0.012, 0.05, -2 * P - 0.003, 0.11, z));
    for (let k = 0; k < 18; k++) { const a = (k / 18) * Math.PI * 2; const w = new THREE.SphereGeometry(0.006, 6, 4); w.scale(1, 1, 1.6); w.translate(2 * P * Math.cos(a) * 1.02, 0.11 + 2 * P * Math.sin(a) * 1.02, z + 0.026); welds.push(w); } }
  const bm = GM.blued.clone();
  msh(merge(bar), bm, blk); msh(merge(bores), GM.bore, blk); msh(merge(bands), GM.raw, blk); msh(merge(welds), GM.weld, blk);
  // breech face plate at the back of the block + the 16 shell heads (brass rim, primer)
  msh(boxAt(4 * P + 0.02, 4 * P + 0.02, 0.012, 0, 0.11, -0.006), GM.raw, blk);
  const rims = [], prim = [], hulls = [];
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const x = off(i), y = off(j) + 0.11;
    const rim = latheZ([[-0.014, 0], [-0.014, 0.0112], [-0.0125, 0.0112], [-0.0125, 0.0102], [0.004, 0.0102], [0.004, 0]], 20); rim.translate(x, y, 0); rims.push(rim);
    const pr = new THREE.CircleGeometry(0.0028, 12); pr.rotateY(Math.PI); pr.translate(x, y, -0.0141); prim.push(pr);
    const hl = cylZ(0.0098, 0.004, 0.06, 16); hl.translate(x, y, 0); hulls.push(hl); }
  const shells = new THREE.Group(); blk.add(shells); msh(merge(rims), GM.brass, shells); msh(merge(prim), GM.steel, shells); msh(merge(hulls), GM.hull, shells);
  // receiver (milled block) behind, hinge knuckle below the block's back; the block pivots about HINGE
  const rec = new THREE.Group(); G.add(rec);
  { const rg = new RoundedBoxGeometry(4 * P + 0.03, 4 * P + 0.03, 0.12, 3, 0.008); rg.translate(0, 0, 0); rg.translate(0, 0.11, -0.072); msh(rg, GM.raw, rec); }
  msh(boxAt(4 * P + 0.034, 0.02, 0.122, 0, 0.11 + 2 * P + 0.024, -0.072), GM.blued, rec);
  const hingeZ = 0.02, hingeY = 0.11 - 2 * P - 0.03;
  const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 4 * P + 0.05, 20), GM.steel); pin.rotation.z = Math.PI / 2; pin.position.set(0, hingeY, hingeZ); rec.add(pin);
  msh(boxAt(4 * P, 0.03, 0.05, 0, hingeY + 0.012, hingeZ - 0.02), GM.raw, rec);
  // the trigger row: a long guard strap and 16 curved trigger blades under the barrels, front to back
  const trg = [], guard = [];
  const tShape = new THREE.Shape(); tShape.moveTo(0, 0); tShape.quadraticCurveTo(0.004, -0.03, -0.012, -0.048); tShape.lineTo(-0.017, -0.046); tShape.quadraticCurveTo(-0.004, -0.03, -0.006, 0); tShape.lineTo(0, 0);
  const z0 = 0.02, z1 = 0.34; const TR = [];   // 16 blades packed just ahead of the grip: the left hand's reach
  for (let k = 0; k < 16; k++) { const z = z1 - (k / 15) * (z1 - z0); const g = new THREE.ExtrudeGeometry(tShape, { depth: 0.006, bevelEnabled: false }); g.rotateY(-Math.PI / 2); g.translate(0.003, 0.11 - 2 * P - 0.02, z); trg.push(g); TR.push(V(0, 0.11 - 2 * P - 0.055, z - 0.008)); }
  guard.push(boxAt(0.012, 0.006, z1 - z0 + 0.1, 0, 0.11 - 2 * P - 0.075, (z0 + z1) / 2 - 0.02), boxAt(0.012, 0.06, 0.006, 0, 0.11 - 2 * P - 0.047, z1 + 0.03), boxAt(0.012, 0.06, 0.006, 0, 0.11 - 2 * P - 0.047, z0 - 0.07));
  msh(merge(trg), GM.steel, blk); msh(merge(guard), GM.raw, blk);
  // walnut stock, shaped like a classic shotgun stock (comb, heel, toe, wrist), rounded edges, rubber recoil pad
  const sp = new THREE.Shape(); sp.moveTo(-0.13, 0.17); sp.lineTo(-0.25, 0.158); sp.quadraticCurveTo(-0.4, 0.165, -0.52, 0.178); sp.lineTo(-0.535, 0.03); sp.lineTo(-0.525, -0.05);
  sp.quadraticCurveTo(-0.38, -0.0, -0.27, 0.035); sp.quadraticCurveTo(-0.2, 0.05, -0.17, 0.02); sp.lineTo(-0.14, 0.0); sp.lineTo(-0.13, 0.04); sp.lineTo(-0.13, 0.17);
  const sg = new THREE.ExtrudeGeometry(sp, { depth: 0.04, bevelEnabled: true, bevelThickness: 0.009, bevelSize: 0.008, bevelSegments: 4, curveSegments: 16 }); sg.translate(0, 0, -0.02); sg.rotateY(-Math.PI / 2);
  { const p = sg.attributes.position, uv = sg.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getZ(i) * 2.2, p.getY(i) * 2.2 + p.getX(i) * 0.6); }
  msh(sg, WOOD, rec);
  const pad = new THREE.ExtrudeGeometry((() => { const q = new THREE.Shape(); q.moveTo(0, 0.178); q.lineTo(-0.022, 0.18); q.lineTo(-0.032, -0.055); q.lineTo(-0.01, -0.052); q.lineTo(0, 0.178); return q; })(), { depth: 0.042, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.007, bevelSegments: 3 });
  pad.translate(-0.525, 0, -0.021); pad.rotateY(-Math.PI / 2); msh(pad, GM.rubber, rec);
  // pistol grip under the receiver (wood, from the stock's wrist): the right hand holds here → origin
  const grip = V(0, 0.085, -0.21);
  for (const c of [blk, rec]) c.position.sub(grip);
  const HINGE = V(0, hingeY, hingeZ).sub(grip);
  blk.position.set(0, 0, 0); // block pivots: we set its matrix each frame from open angle
  const blkBase = V(0, 0, 0).sub(grip);
  G.userData = { blk, rec, shells, HINGE, blkBase, triggers: TR.map((p) => p.clone().sub(grip)), muzzle: V(0, 0.11 - grip.y, L - grip.z), support: V(0, 0.11 - 2 * P - 0.03 - grip.y, 0.42 - grip.z), trigger: TR[15].clone().sub(grip), barrelsC: V(0, 0.11 - grip.y, L - grip.z), P, L };
  G.userData.open = (a) => { blk.position.copy(blkBase); blk.rotation.set(0, 0, 0);   // rotate the block about the hinge pin by a (rad, muzzles down)
    const piv = HINGE; blk.position.sub(piv).applyAxisAngle(V(1, 0, 0), a).add(piv); blk.rotation.x = a; };
  G.userData.open(0);
  return G;
}

// ---------- 4. juice box ----------
export function makeJuice() {
  const W = 0.064, Hh = 0.104, D = 0.04; const G = new THREE.Group();
  const front = H.canvasTex(512, 832, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, "#ffd23a"); gr.addColorStop(1, "#ff8a1c"); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.fillStyle = "#1f8a3a"; g.fillRect(0, 0, w, 70); g.fillStyle = "#fff"; g.font = "900 44px D, sans-serif"; g.textAlign = "center"; g.fillText("100% JUICE", w / 2, 50);
    // the mascot: a smiling orange with a leaf, flexing
    g.save(); g.translate(w / 2, 400); g.fillStyle = "#ff7a00"; g.beginPath(); g.arc(0, 0, 150, 0, 7); g.fill(); g.fillStyle = "rgba(255,255,255,0.25)"; g.beginPath(); g.ellipse(-60, -60, 40, 25, -0.6, 0, 7); g.fill();
    for (let i = 0; i < 60; i++) { g.fillStyle = "rgba(200,80,0,0.35)"; g.beginPath(); g.arc(Math.cos(i * 2.4) * 120 * Math.sqrt((i % 10) / 10), Math.sin(i * 2.4) * 120 * Math.sqrt((i % 10) / 10), 4, 0, 7); g.fill(); }
    g.fillStyle = "#2c9e3c"; g.beginPath(); g.ellipse(30, -160, 55, 22, -0.5, 0, 7); g.fill(); g.fillStyle = "#6b3d14"; g.fillRect(-6, -175, 12, 30);
    g.fillStyle = "#fff"; for (const x of [-50, 50]) { g.beginPath(); g.arc(x, -20, 34, 0, 7); g.fill(); } g.fillStyle = "#222"; for (const x of [-42, 58]) { g.beginPath(); g.arc(x, -14, 16, 0, 7); g.fill(); }
    g.strokeStyle = "#5a1d00"; g.lineWidth = 10; g.lineCap = "round"; g.beginPath(); g.arc(0, 40, 60, 0.2, Math.PI - 0.2); g.stroke();
    g.strokeStyle = "#ff7a00"; g.lineWidth = 26; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(s * 140, 30); g.quadraticCurveTo(s * 230, 30, s * 215, -60); g.stroke(); g.fillStyle = "#ff7a00"; g.beginPath(); g.arc(s * 212, -72, 26, 0, 7); g.fill(); }
    g.restore();
    g.fillStyle = "#c3161c"; g.font = "900 82px D, sans-serif"; g.fillText("TONS OF", w / 2, 640); g.fillStyle = "#fff"; g.strokeStyle = "#c3161c"; g.lineWidth = 12; g.font = "900 92px D, sans-serif"; g.strokeText("VITAMINS", w / 2, 735); g.fillText("VITAMINS", w / 2, 735);
    g.fillStyle = "#1f8a3a"; g.font = "700 34px M, sans-serif"; g.fillText("ORANGE · 200 ml", w / 2, 800); });
  const back = H.canvasTex(512, 832, (g, w, h) => { g.fillStyle = "#ffcf3a"; g.fillRect(0, 0, w, h); g.fillStyle = "#fff"; g.fillRect(40, 300, w - 80, 420); g.fillStyle = "#222"; g.font = "700 30px M, sans-serif";
    ["NUTRITION    per 200 ml", "Energy           92 kcal", "Sugars             19 g", "Vitamin C     100 %", "Fun          ∞"].forEach((s, i) => g.fillText(s, 60, 360 + i * 70)); g.fillStyle = "#c3161c"; g.font = "900 60px D, sans-serif"; g.fillText("SHAKE ME!", 90, 200); });
  const side = H.canvasTex(256, 832, (g, w, h) => { g.fillStyle = "#ff9a1c"; g.fillRect(0, 0, w, h); g.fillStyle = "#1f8a3a"; g.fillRect(0, 0, w, 70); g.fillStyle = "#fff"; g.font = "900 40px D"; g.save(); g.translate(150, 760); g.rotate(-Math.PI / 2); g.fillText("TONS OF VITAMINS", 0, 0); g.restore(); });
  const top = H.canvasTex(256, 256, (g, w, h) => { g.fillStyle = "#f2efe6"; g.fillRect(0, 0, w, h); g.fillStyle = "#c9c3b4"; g.beginPath(); g.arc(70, 128, 22, 0, 7); g.fill(); });
  const card = (t) => new THREE.MeshPhysicalMaterial({ map: t, roughness: 0.38, clearcoat: 0.5, clearcoatRoughness: 0.3 });
  // BoxGeometry material order: +x, −x, +y, −y, +z, −z
  const geo = new RoundedBoxGeometry(W, Hh, D, 3, 0.004);
  const box = new THREE.Mesh(geo, [card(side), card(side), card(top), card(top), card(front), card(back)]); box.position.y = Hh / 2; box.castShadow = box.receiveShadow = true;
  // RoundedBoxGeometry has one group; split faces by normal into 6 groups so each side gets its print
  { const n = geo.attributes.normal, idx = geo.index; const tris = idx ? idx.count / 3 : geo.attributes.position.count / 3; geo.clearGroups(); const order = [];
    const face = (i) => { const a = idx ? idx.getX(i * 3) : i * 3; const x = n.getX(a), y = n.getY(a), z = n.getZ(a); const ax = Math.abs(x), ay = Math.abs(y), az = Math.abs(z); return ax > ay && ax > az ? (x > 0 ? 0 : 1) : ay > az ? (y > 0 ? 2 : 3) : (z > 0 ? 4 : 5); };
    const byF = [[], [], [], [], [], []]; for (let i = 0; i < tris; i++) byF[face(i)].push(i);
    const ni = []; let s = 0; byF.forEach((list, f) => { for (const i of list) for (let k = 0; k < 3; k++) ni.push(idx ? idx.getX(i * 3 + k) : i * 3 + k); geo.addGroup(s, list.length * 3, f); s += list.length * 3; });
    geo.setIndex(ni);
    // planar UVs per face
    const p = geo.attributes.position, uv = geo.attributes.uv; for (let i = 0; i < p.count; i++) { const x = p.getX(i) / W + 0.5, y = p.getY(i) / Hh + 0.5, z = p.getZ(i) / D + 0.5; const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
      if (az >= ax && az >= ay) uv.setXY(i, n.getZ(i) > 0 ? x : 1 - x, y); else if (ax >= ay) uv.setXY(i, n.getX(i) > 0 ? 1 - z : z, y); else uv.setXY(i, x, z); } }
  G.add(box);
  // the straw: white with a red spiral stripe, bendy neck, poked through the foil hole
  const sp = new THREE.CatmullRomCurve3([V(-0.012, Hh - 0.02, 0), V(-0.012, Hh + 0.05, 0), V(-0.01, Hh + 0.062, 0.006), V(-0.004, Hh + 0.07, 0.02), V(0.004, Hh + 0.072, 0.045)]);
  const stripe = H.canvasTex(64, 256, (g, w, h) => { g.fillStyle = "#fbfbf8"; g.fillRect(0, 0, w, h); g.fillStyle = "#e0262a"; for (let i = -4; i < 20; i++) { g.save(); g.translate(0, i * 24); g.transform(1, 0.35, 0, 1, 0, 0); g.fillRect(0, 0, w, 7); g.restore(); } }); stripe.wrapS = stripe.wrapT = THREE.RepeatWrapping; stripe.repeat.set(1, 3);
  const straw = new THREE.Mesh(new THREE.TubeGeometry(sp, 40, 0.0026, 10, false), new THREE.MeshPhysicalMaterial({ map: stripe, roughness: 0.25, clearcoat: 0.6 })); straw.castShadow = true; G.add(straw);
  G.userData = { box, straw, W, H: Hh, D };
  return G;
}

// ---------- 5. "Patrick" ----------
export function makePatrick() {
  const G = new THREE.Group();
  const hub = latheZ([[-0.06, 0], [-0.06, 0.05], [-0.056, 0.062], [0.05, 0.062], [0.055, 0.055], [0.07, 0.03], [0.07, 0]], 48);
  const hm = GM.blued.clone(); hm.roughnessMap = lathTex; hm.roughness = 1; msh(hub, hm, G);
  // finger hole at the back: a dark bore with a glossy sensor ring
  const hole = latheZ([[-0.0601, 0.011], [-0.0601, 0.016], [-0.058, 0.016], [-0.058, 0.011]], 32); msh(hole, GM.steel, G);
  const holeIn = new THREE.Mesh(new THREE.CircleGeometry(0.011, 24), GM.bore); holeIn.position.z = -0.0595; holeIn.rotation.y = Math.PI; G.add(holeIn);
  const led = new THREE.Mesh(new THREE.TorusGeometry(0.0135, 0.0012, 6, 32), new THREE.MeshBasicMaterial({ color: new THREE.Color(0x3dff8c).multiplyScalar(2), toneMapped: false })); led.position.z = -0.0602; G.add(led);
  // barrel + muzzle brake
  msh(cylZ(0.012, 0.07, 0.3, 20), GM.blued, G); msh(latheZ([[0.3, 0.0], [0.3, 0.017], [0.36, 0.017], [0.36, 0.0]], 6), GM.raw, G);
  const brk = []; for (const z of [0.315, 0.335]) for (const s of [-1, 1]) brk.push(boxAt(0.036, 0.006, 0.008, 0, s * 0.006, z)); msh(merge(brk), GM.bore, G);
  // 5 curved box magazines, ribbed, radiating like a star (welded on the hub's rim)
  const mShape = new THREE.Shape(); const ml = 0.19, mw = 0.064, cv = 0.035;
  mShape.moveTo(-mw / 2, 0); mShape.lineTo(mw / 2, 0); mShape.quadraticCurveTo(mw / 2 + cv * 0.6, ml * 0.5, mw / 2 + cv, ml); mShape.lineTo(-mw / 2 + cv - 0.004, ml + 0.004); mShape.quadraticCurveTo(-mw / 2 + cv * 0.5, ml * 0.5, -mw / 2, 0);
  const mg = new THREE.ExtrudeGeometry(mShape, { depth: 0.024, bevelEnabled: true, bevelThickness: 0.002, bevelSize: 0.002, bevelSegments: 2, curveSegments: 12 }); mg.translate(0, 0, -0.012);
  const ribs = []; for (let k = 0; k < 5; k++) { const y = 0.04 + k * 0.03; const rb = boxAt(mw * 0.85, 0.004, 0.027, cv * (y / ml) * 0.9, y, 0); ribs.push(rb); }
  const base = boxAt(mw + 0.012, 0.014, 0.03, cv + 0.002, ml + 0.004, 0); ribs.push(base);
  const magGeo = merge([mg, ...ribs]);
  const mm = new THREE.MeshStandardMaterial({ color: 0x3b3e3a, metalness: 0.75, roughness: 0.48 }); envd(mm, 0.6);
  const MAG = []; for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2 + Math.PI / 2; const m = new THREE.Mesh(magGeo, mm); m.castShadow = true;
    const pv = new THREE.Group(); pv.rotation.z = a - Math.PI / 2; G.add(pv); m.position.y = 0.05; pv.add(m); MAG.push(pv); }
  G.userData = { MAG, muzzle: V(0, 0, 0.36), hole: V(0, 0, -0.06), led };
  return G;
}

// ---------- muzzle flash (a real-looking multi-petal flash: textured crossed cards + a bright core), fades in 2 frames ----------
const flashTex = H.canvasTex(256, 256, (g, w, h) => { const c = w / 2; const r = g.createRadialGradient(c, c, 0, c, c, c); r.addColorStop(0, "rgba(255,255,240,1)"); r.addColorStop(0.15, "rgba(255,220,120,0.95)"); r.addColorStop(0.45, "rgba(255,140,40,0.45)"); r.addColorStop(1, "rgba(255,80,0,0)"); g.fillStyle = r; g.fillRect(0, 0, w, h);
  g.globalCompositeOperation = "lighter"; for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2 + 0.3; g.save(); g.translate(c, c); g.rotate(a); const lg = g.createLinearGradient(0, 0, c, 0); lg.addColorStop(0, "rgba(255,230,160,0.9)"); lg.addColorStop(1, "rgba(255,120,20,0)"); g.fillStyle = lg; g.beginPath(); g.moveTo(0, -6); g.lineTo(c * (0.6 + (i % 3) * 0.15), 0); g.lineTo(0, 6); g.fill(); g.restore(); } });
const sideTex = H.canvasTex(256, 128, (g, w, h) => { const lg = g.createRadialGradient(20, h / 2, 0, 20, h / 2, w); lg.addColorStop(0, "rgba(255,250,220,1)"); lg.addColorStop(0.3, "rgba(255,190,80,0.8)"); lg.addColorStop(1, "rgba(255,90,0,0)"); g.fillStyle = lg; g.beginPath(); g.moveTo(0, h / 2 - 10); g.quadraticCurveTo(w * 0.5, 0, w, h / 2); g.quadraticCurveTo(w * 0.5, h, 0, h / 2 + 10); g.fill(); });
export function makeFlash(size = 1) {
  const G = new THREE.Group(); const add = (m) => { m.material.blending = THREE.AdditiveBlending; m.material.depthWrite = false; m.material.toneMapped = false; G.add(m); return m; };
  const front = add(new THREE.Mesh(new THREE.PlaneGeometry(0.22 * size, 0.22 * size), new THREE.MeshBasicMaterial({ map: flashTex, transparent: true, color: new THREE.Color(1.6, 1.4, 1.1) })));
  for (const a of [0, Math.PI / 2]) { const s = add(new THREE.Mesh(new THREE.PlaneGeometry(0.34 * size, 0.14 * size), new THREE.MeshBasicMaterial({ map: sideTex, transparent: true, color: new THREE.Color(1.6, 1.3, 1.0), side: THREE.DoubleSide }))); s.rotation.set(0, -Math.PI / 2, a); s.rotation.order = "YXZ"; s.position.z = 0.17 * size; s.rotation.set(a, -Math.PI / 2, 0, "XYZ"); }
  const light = new THREE.PointLight(0xffb060, 0, 6, 2); G.add(light); G.userData.light = light; G.visible = false;
  /** show at the muzzle (world matrix of the gun + local muzzle) with strength k 0..1; seed varies the petals */
  G.userData.set = (k, seed = 0) => { G.visible = k > 0.02; G.scale.setScalar(0.7 + 0.6 * k); G.rotation.z = seed * 2.3; light.intensity = 18 * k; for (const c of G.children) if (c.material) c.material.opacity = k; };
  return G;
}
