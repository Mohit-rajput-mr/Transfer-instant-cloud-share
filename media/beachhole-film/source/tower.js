// THE TOWER, in every version the story needs: a solid poured box (rises as it is poured, cracks and bursts), then the
// tsunami tower — open ground floor on columns (square → thick round), slabs, roof with parapet, the wrap-around ramp.
// Concrete = Poly Haven concrete_wall_008 / concrete_floor_worn_001 (CC0), mapped in world space (no stretching).
import { THREE, H } from "./kit/hd.js";
import { U, TOWER, tex, NOISE, hash } from "./world.js";
const { V, clamp, smooth, lerp } = H;
const scene = H.scene;
export const G0 = 0.035 * TOWER.z;                 // ground level at the tower pad
export const LV = { l1: 4.0, l2: 7.8, roof: 11.7 }, HALF = 5.0, COLX = [-4.2, 0, 4.2];
export const TW = { build: 1, crack: 0, burst: 0, open: 0, round: 0, chip: 0, ramp: 0, wallsOn: 0, piles: 0, sink: 0 };
export const TG = new THREE.Group(); TG.position.set(TOWER.x, G0, TOWER.z); scene.add(TG);

// ---------- concrete: world-space (triplanar) texture, formwork rhythm, wet darkening below the flood line, fresh grey when poured ----------
const CU = { uBuild: { value: 99 }, uWetLine: { value: -9 }, uFresh: { value: 0 }, uCrack: { value: 0 } };
function concrete(kind = "wall", color = 0xd9d4cb) {
  const base = kind === "wall" ? "kit/ph/concrete_wall_008/concrete_wall_008" : "kit/ph/concrete_floor_worn_001/concrete_floor_worn_001";
  const m = new THREE.MeshStandardMaterial({ color, roughness: 0.92, map: tex(base + "_diff_1k.jpg", true) });
  m.onBeforeCompile = (sh) => { Object.assign(sh.uniforms, CU, { uTime: U.uTime });
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vWp; varying vec3 vWn;").replace("#include <worldpos_vertex>", "#include <worldpos_vertex>\nvWp = (modelMatrix * vec4(transformed, 1.0)).xyz; vWn = normalize(mat3(modelMatrix) * objectNormal);");
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", `#include <common>\nvarying vec3 vWp; varying vec3 vWn; uniform float uBuild, uWetLine, uFresh, uTime;\n${NOISE}
      vec4 tri(sampler2D s, vec3 p, vec3 n, float k){ vec3 w = pow(abs(n), vec3(4.0)); w /= dot(w, vec3(1.0)); return texture2D(s, p.zy * k) * w.x + texture2D(s, p.xz * k) * w.y + texture2D(s, p.xy * k) * w.z; }`)
      .replace("#include <map_fragment>", `if (vWp.y > uBuild + 0.02) discard;
        vec4 tc = tri(map, vWp, vWn, 0.33); tc.rgb = mix(vec3(dot(tc.rgb, vec3(0.3, 0.5, 0.2))), tc.rgb, 0.25) * 1.25; diffuseColor *= tc;
        diffuseColor.rgb *= 0.94 + 0.08 * step(0.5, fract(vWp.y / 1.2)) * (1.0 - abs(vWn.y));                // formwork lifts
        diffuseColor.rgb *= 0.9 + 0.18 * fbm(vWp * 0.6);
        float wet = smoothstep(0.05, -0.15, vWp.y - uWetLine); diffuseColor.rgb *= 1.0 - 0.38 * wet;
        float fresh = uFresh * smoothstep(-1.2, 0.0, vWp.y - uBuild); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.36, 0.37, 0.38), fresh * 0.8);`)
      .replace("#include <roughnessmap_fragment>", `#include <roughnessmap_fragment>
        roughnessFactor = mix(roughnessFactor, 0.3, smoothstep(0.05, -0.15, vWp.y - uWetLine) + uFresh * smoothstep(-1.2, 0.0, vWp.y - uBuild));`);
  };
  return m;
}
export const CONC = concrete("wall", 0xe4e2de), SLABM = concrete("floor", 0xdcdad5), DARKC = concrete("wall", 0x8f8c87);
export const CONCU = CU;
const sh = (m) => { m.castShadow = m.receiveShadow = true; return m; };

// ================= 1. THE SOLID TOWER (r5, r6): four walls + roof; the sea-facing wall is pre-fractured =================
export const SOLID = new THREE.Group(); TG.add(SOLID);
const WT = 0.35, HS = LV.roof + 0.4;
for (const [x, z, w, d] of [[0, HALF - WT / 2, 2 * HALF, WT], [-HALF + WT / 2, 0, WT, 2 * HALF], [HALF - WT / 2, 0, WT, 2 * HALF]]) {
  const m = sh(new THREE.Mesh(new THREE.BoxGeometry(w, HS, d), CONC)); m.position.set(x, HS / 2, z); SOLID.add(m); }
const roofS = sh(new THREE.Mesh(new THREE.BoxGeometry(2 * HALF, 0.35, 2 * HALF), SLABM)); roofS.position.y = HS - 0.17; SOLID.add(roofS);
// fractured front wall (z = −HALF): Voronoi cells over the wall, seeded denser around the impact point
const IMP = new THREE.Vector2(0.6, 2.4); const seeds = [];
for (let i = 0; i < 34; i++) { const r = Math.pow(hash(i * 3.7), 1.6) * 6.5, a = hash(i * 9.1) * Math.PI * 2; seeds.push(new THREE.Vector2(clamp(IMP.x + Math.cos(a) * r * 1.2, -HALF + 0.05, HALF - 0.05), clamp(IMP.y + Math.sin(a) * r * 1.3, 0.05, HS - 0.05))); }
for (let i = 0; i < 10; i++) seeds.push(new THREE.Vector2(lerp(-HALF, HALF, hash(i + 100)), lerp(5, HS, hash(i + 200))));
function clipPoly(poly, n, c) { const out = []; for (let i = 0; i < poly.length; i++) { const a = poly[i], b = poly[(i + 1) % poly.length]; const da = a.dot(n) - c, db = b.dot(n) - c;
  if (da <= 0) out.push(a); if (da * db < 0) out.push(a.clone().lerp(b, da / (da - db))); } return out; }
export const SHARDS = [];
seeds.forEach((s, i) => {
  let poly = [new THREE.Vector2(-HALF, 0), new THREE.Vector2(HALF, 0), new THREE.Vector2(HALF, HS), new THREE.Vector2(-HALF, HS)];
  seeds.forEach((o, j) => { if (i === j) return; const n = o.clone().sub(s); const c = n.dot(s.clone().add(o).multiplyScalar(0.5)); poly = clipPoly(poly, n, c); });
  if (poly.length < 3) return;
  const cen = poly.reduce((a, p) => a.add(p), new THREE.Vector2()).multiplyScalar(1 / poly.length);
  const shape = new THREE.Shape(poly.map((p) => p.clone().sub(cen)));
  const g = new THREE.ExtrudeGeometry(shape, { depth: WT, bevelEnabled: false }); g.translate(0, 0, -WT / 2);
  const m = sh(new THREE.Mesh(g, CONC)); m.position.set(cen.x, cen.y, -HALF + WT / 2); SOLID.add(m);
  const d = cen.distanceTo(IMP); SHARDS.push({ m, cen, d, r: hash(i * 5.3), area: Math.abs(THREE.ShapeUtils.area(poly)) });
});
/** crack 0..1: cracks open as thin gaps; burst 0..1: the pieces near the impact are punched inward and fall */
export function solidState(t, { crack = 0, burst = 0 } = {}) {
  for (const s of SHARDS) { const near = clamp(1 - s.d / 7); const gap = crack * (0.92 + 0.08 * (1 - near)); s.m.scale.set(lerp(1, 0.93, crack * near), lerp(1, 0.93, crack * near), 1);
    const go = clamp((burst - (1 - near) * 0.5) / 0.5); const fly = go * (0.6 + s.r);
    s.m.position.set(s.cen.x + (s.cen.x - IMP.x) * 0.15 * fly, s.cen.y - 4.9 * fly * fly * 0.9 + 0.8 * fly, -HALF + WT / 2 + fly * (5 + 4 * s.r));
    s.m.position.y = Math.max(s.m.position.y, 0.2 + s.r * 0.3); s.m.rotation.set(fly * (1.5 + s.r * 2), fly * (s.r - 0.5) * 2, fly * (s.r - 0.5) * 3); s.m.visible = near > 0 || burst < 0.9 || true; }
}

// ================= 2. THE TSUNAMI TOWER: columns, slabs, parapets, piles =================
export const OPEN = new THREE.Group(); TG.add(OPEN);
const colSq = [], colRd = [], piles = [];
const sqG = new THREE.BoxGeometry(0.55, 1, 0.55), rdG = new THREE.CylinderGeometry(0.62, 0.62, 1, 40), pileG = new THREE.CylinderGeometry(0.32, 0.32, 1, 20);
for (const x of COLX) for (const z of COLX) {
  const a = sh(new THREE.Mesh(sqG, CONC)); a.scale.y = LV.roof; a.position.set(x, LV.roof / 2, z); OPEN.add(a); colSq.push(a);
  const b = sh(new THREE.Mesh(rdG, CONC)); b.scale.y = LV.roof; b.position.set(x, LV.roof / 2, z); OPEN.add(b); colRd.push(b);
  const p = sh(new THREE.Mesh(pileG, DARKC)); p.scale.y = 14; p.position.set(x, -7, z); OPEN.add(p); piles.push(p);
}
for (const y of [LV.l1, LV.l2, LV.roof]) { const s = sh(new THREE.Mesh(new THREE.BoxGeometry(2 * HALF + 0.6, 0.4, 2 * HALF + 0.6), SLABM)); s.position.y = y - 0.2; OPEN.add(s);
  // parapet walls on the upper floors and the roof (a refuge, open to the air)
  for (const [x, z, w, d] of [y === LV.roof ? [-1.35, HALF + 0.15, 7.9, 0.2] : [0, HALF + 0.15, 2 * HALF + 0.6, 0.2], [0, -HALF - 0.15, 2 * HALF + 0.6, 0.2], [HALF + 0.15, 0, 0.2, 2 * HALF + 0.6], [-HALF - 0.15, 0, 0.2, 2 * HALF + 0.6]]) {
    const p = sh(new THREE.Mesh(new THREE.BoxGeometry(w, 1.1, d), CONC)); p.position.set(x, y + 0.55, z); OPEN.add(p); } }
// a footing under each column (shallow pad), seen in the section
export const FOOT = []; for (const x of COLX) for (const z of COLX) { const f = sh(new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.5, 1.6), DARKC)); f.position.set(x, -0.25, z); OPEN.add(f); FOOT.push(f); }
export const COLS = { sq: colSq, rd: colRd, piles };
export function columnWorld() { return COLX.flatMap((x) => COLX.map((z) => V(TOWER.x + x, G0, TOWER.z + z))); }
export function openState({ round = 0, piles: pk = 0, colH = 1 } = {}) {
  colSq.forEach((c) => (c.visible = round < 0.5)); colRd.forEach((c) => { c.visible = round >= 0.5; const k = clamp((round - 0.5) * 2); c.scale.x = c.scale.z = lerp(0.5, 1, H.back(k)); });
  piles.forEach((p, i) => { p.visible = pk > 0; p.position.y = lerp(10, -7.2, H.out(clamp(pk * 1.15 - i * 0.02))); });
}

// ================= 3. THE RAMP: wraps the tower twice from the sand to the roof =================
const RC = HALF + 1.75, CR = 2.0, RW = 2.3;       // centre-line half size, corner radius, ramp width
const SIDE = 2 * (RC - CR), PER = 4 * SIDE + 2 * Math.PI * CR, TURNS = 2, RLEN = PER * TURNS, RISE = LV.roof;
/** point on the centre line at arc length s (0 = start on the sea side, going round counter-clockwise seen from above) */
export function rampP(s, off = 0) {
  const u = (((s + PER / 2) % PER) + PER) % PER;   // starts on the land side; off = offset across the ramp (+ = outward)
  let x, z, tx, tz;
  const seg = [SIDE, Math.PI * CR / 2]; let k = u, side = 0;
  for (side = 0; side < 4; side++) { if (k < SIDE) break; k -= SIDE; if (k < Math.PI * CR / 2) { const a = k / CR; const ang = -Math.PI / 2 + side * Math.PI / 2 + a; // corner arc
      const cxz = [[RC - CR, -(RC - CR)], [RC - CR, RC - CR], [-(RC - CR), RC - CR], [-(RC - CR), -(RC - CR)]][side];
      x = cxz[0] + Math.cos(ang) * (CR + off); z = cxz[1] + Math.sin(ang) * (CR + off); tx = -Math.sin(ang); tz = Math.cos(ang); return { p: V(x, (s / RLEN) * RISE, z), t: V(tx, RISE / RLEN, tz).normalize(), out: V(Math.cos(ang), 0, Math.sin(ang)) }; }
    k -= Math.PI * CR / 2; }
  // straight sides: side 0 runs +x along z = −RC, side 1 runs +z along x = +RC, side 2 runs −x along z = +RC, side 3 runs −z along x = −RC
  const L = -(RC - CR) + k; const D = [[V(L, 0, -RC - off), V(1, 0, 0), V(0, 0, -1)], [V(RC + off, 0, L), V(0, 0, 1), V(1, 0, 0)], [V(-L, 0, RC + off), V(-1, 0, 0), V(0, 0, 1)], [V(-RC - off, 0, -L), V(0, 0, -1), V(-1, 0, 0)]][side % 4];
  const p = D[0].clone(); p.y = (s / RLEN) * RISE; return { p, t: D[1].clone().setY(RISE / RLEN).normalize(), out: D[2] };
}
export const RAMP = new THREE.Group(); TG.add(RAMP); export const RAMPLEN = RLEN;
{ const N = 900, pos = [], idx = [], nrm = [];
  for (let i = 0; i <= N; i++) { const s = (i / N) * RLEN; for (const o of [-RW / 2, RW / 2]) { const q = rampP(s, o); pos.push(q.p.x, q.p.y + 0.12, q.p.z); nrm.push(0, 1, 0); } }
  for (let i = 0; i < N; i++) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(nrm, 3)); g.setIndex(idx); g.computeVertexNormals();
  const deck = sh(new THREE.Mesh(g, SLABM)); RAMP.add(deck);
  // deck edge (thickness) and the outer railing: posts + rail; supports under the deck
  const posts = new THREE.InstancedMesh(new THREE.BoxGeometry(0.08, 1.05, 0.08), new THREE.MeshStandardMaterial({ color: 0x6d737a, metalness: 0.6, roughness: 0.45 }), 260); posts.castShadow = true; let pi = 0;
  const sup = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.22, 0.22, 1, 14), CONC, 60); sup.castShadow = true; let si = 0; const mm = new THREE.Matrix4();
  for (let s = 0; s < RLEN; s += 1.6) { const q = rampP(s, RW / 2 - 0.05); mm.makeTranslation(q.p.x, q.p.y + 0.12 + 0.52, q.p.z); if (pi < 260) posts.setMatrixAt(pi++, mm); }
  for (let s = 3; s < RLEN; s += 5.5) { const q = rampP(s, RW / 2 - 0.3); const h = q.p.y; if (h < 0.6) continue; mm.compose(V(q.p.x, h / 2, q.p.z), new THREE.Quaternion(), V(1, h, 1)); if (si < 60) sup.setMatrixAt(si++, mm); }
  posts.count = pi; sup.count = si; RAMP.add(posts, sup); RAMP.userData = { deck, posts, sup, pi, si, N };
  const railPts = []; for (let s = 0; s <= RLEN; s += 0.5) { const q = rampP(s, RW / 2 - 0.05); railPts.push(V(q.p.x, q.p.y + 1.17, q.p.z)); }
  const rail = sh(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(railPts), 900, 0.04, 6), posts.material)); RAMP.add(rail); RAMP.userData.rail = rail;
  const edge = []; for (let s = 0; s <= RLEN; s += 0.5) { const q = rampP(s, RW / 2); edge.push(V(q.p.x, q.p.y, q.p.z)); }
  const ed = sh(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(edge), 900, 0.13, 4), SLABM)); RAMP.add(ed); RAMP.userData.edge = ed;
}
/** the ramp grows from the sand up and around (k 0..1 of its length) */
export function rampReveal(k) { const u = RAMP.userData; k = clamp(k);
  u.deck.geometry.setDrawRange(0, Math.floor(u.N * k) * 6); u.posts.count = Math.floor(u.pi * k); u.sup.count = Math.floor(u.si * k);
  for (const m of [u.rail, u.edge]) m.geometry.setDrawRange(0, Math.floor(900 * k) * (m === u.rail ? 6 : 4) * 6); }
// ================= a plain steel ladder (r12): leaned on the first floor slab =================
export const LADDER = new THREE.Group(); TG.add(LADDER); LADDER.visible = false;
{ const m = new THREE.MeshStandardMaterial({ color: 0x9aa1a8, metalness: 0.8, roughness: 0.35 }); const L = 4.6;
  for (const x of [-0.24, 0.24]) { const r = new THREE.Mesh(new THREE.BoxGeometry(0.05, L, 0.07), m); r.position.set(x, L / 2, 0); LADDER.add(r); }
  for (let i = 1; i < 15; i++) { const r = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.48, 8), m); r.rotation.z = Math.PI / 2; r.position.set(0, i * 0.3, 0); LADDER.add(r); }
  LADDER.traverse((o) => { if (o.isMesh) o.castShadow = true; }); LADDER.position.set(-2, 0, HALF + 1.45); LADDER.rotation.x = -0.32; }   // lean matched to the hands-to-feet line of the CMU ladder take
/** world point + facing on the ramp at arc length s, lane offset (−1 inner … +1 outer) */
export function onRamp(s, lane = 0) { const q = rampP(clamp(s, 0, RLEN), lane * (RW / 2 - 0.45)); return { p: q.p.clone().add(TG.position).add(V(0, 0.12, 0)), t: q.t, out: q.out, slope: RISE / RLEN }; }
export const RAMP_SLOPE = RISE / RLEN;

// ================= 4. THE THREE-STORY HOUSE (for scale, r14) =================
export const HOUSE = new THREE.Group(); scene.add(HOUSE); HOUSE.visible = false;
{ const wall = new THREE.MeshStandardMaterial({ color: 0xe9dcc6, roughness: 0.85 }), roofM = new THREE.MeshStandardMaterial({ map: tex("kit/ph/clay_roof_tiles/clay_roof_tiles_diff_1k.jpg", true, 2, 2), color: 0xb36a4a, roughness: 0.8 }),
    win = new THREE.MeshStandardMaterial({ color: 0x2b3a46, roughness: 0.15, metalness: 0.3 }), frame = new THREE.MeshStandardMaterial({ color: 0xf6f3ee, roughness: 0.6 });
  const b = sh(new THREE.Mesh(new THREE.BoxGeometry(7, 9, 6), wall)); b.position.y = 4.5; HOUSE.add(b);
  const rg = new THREE.CylinderGeometry(0.01, 5.2, 2.6, 4, 1); rg.rotateY(Math.PI / 4); const r = sh(new THREE.Mesh(rg, roofM)); r.scale.set(1.0, 1, 0.86); r.position.y = 10.3; HOUSE.add(r);
  for (let f = 0; f < 3; f++) for (let i = 0; i < 3; i++) { const w = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.4, 0.1), win); w.position.set(-2.2 + i * 2.2, 1.6 + f * 3, -3.02); HOUSE.add(w);
    const fr = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.6, 0.06), frame); fr.position.copy(w.position).add(V(0, 0, 0.03)); HOUSE.add(fr); }
}
