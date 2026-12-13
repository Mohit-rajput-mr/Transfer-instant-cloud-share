// 3-D NAND as real geometry (no flat diagram): every level is pulled out of the one before it.
//  • CHUNK — a 13-word-line piece of the array round the hero cell, cut through a row of channel holes: tungsten word-line
//    plates (bevelled, with real round holes), silicon-oxide glass between them, and the vertical channel pillars standing
//    in the holes (blocking oxide, charge-trap nitride, tunnel oxide, polysilicon channel, oxide core). The cut row shows
//    each pillar halved: its rings read as coloured bands with real relief.
//  • CELL — the hero cell (one word line round one pillar) lifted out of the chunk: a 270° cutaway of nested tubes with the
//    gate plate round them; it can explode ring by ring and carries the stored electrons.
// Units: nanometres inside the groups (group.scale = 1e-9), block frame of array.js (x across, y up, z: cut plane z = 0).
import { THREE, H } from "./kit/hd.js";
import { NA, HERO } from "./array.js";
const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const CH = { x: 560, rows: 4, L0: HERO - 6, L1: HERO + 6 };
export const yOfL = (L) => L * NA.pair;                       // bottom of word line L (nm)
export const Y_HERO = yOfL(HERO) + NA.metal / 2;

// ---------------------------------------------------------------- materials (PBR; a little noise so nothing is flat paint)
function noiseTex(seed = 1, n = 256, amp = 18) {
  return H.canvasTex(n, n, (g, w, h) => { const im = g.createImageData(w, h); let s = seed;
    for (let i = 0; i < w * h; i++) { s = (s * 16807) % 2147483647; const v = 128 + ((s / 2147483647) - 0.5) * amp * 2; im.data[i * 4] = im.data[i * 4 + 1] = im.data[i * 4 + 2] = v; im.data[i * 4 + 3] = 255; }
    g.putImageData(im, 0, 0); });
}
const NZ = noiseTex(3); NZ.wrapS = NZ.wrapT = THREE.RepeatWrapping; NZ.colorSpace = THREE.NoColorSpace; NZ.repeat.set(0.02, 0.02);
const P = (o) => new THREE.MeshPhysicalMaterial({ bumpMap: NZ, bumpScale: 0.22, ...o });
export const NM_ = {
  w: P({ color: 0x8f949c, metalness: 1, roughness: 0.3 }),                                   // tungsten word line
  wHero: P({ color: 0x9aa2ae, metalness: 1, roughness: 0.28, emissive: new THREE.Color(0x2f8cff), emissiveIntensity: 0 }),
  ox: P({ color: 0xcfe1f7, roughness: 0.14, metalness: 0, transparent: true, opacity: 0.42, clearcoat: 1, clearcoatRoughness: 0.1 }),
  core: P({ color: 0xdfe3ea, roughness: 0.55 }),
  ch: P({ color: 0xd9963a, roughness: 0.4, emissive: new THREE.Color(0xffa040), emissiveIntensity: 0 }),
  tun: P({ color: 0xeef5ff, roughness: 0.25, clearcoat: 0.6 }),
  trap: P({ color: 0x33a879, roughness: 0.35, clearcoat: 0.4 }),
  trapHero: P({ color: 0x33a879, roughness: 0.3, clearcoat: 0.4, emissive: new THREE.Color(0x3d8bff), emissiveIntensity: 0 }),
  blk: P({ color: 0x7ea3d6, roughness: 0.3, clearcoat: 0.5 }),
};
const RINGS = [[0, NA.rCore, "core"], [NA.rCore, NA.rCh, "ch"], [NA.rCh, NA.rTun, "tun"], [NA.rTun, NA.rTrap, "trap"], [NA.rTrap, NA.rBlk, "blk"]];

// pillar centres in the chunk: rows r = 0 (cut, z = 0), −1 … −(rows−1)
export function pillars() {
  const out = [];
  for (let r = 0; r > -CH.rows; r--) { const off = Math.abs(r) % 2 ? NA.pitch / 2 : 0, z = r * NA.row;
    for (let k = -5; k <= 5; k++) { const x = k * NA.pitch + off; if (Math.abs(x) + NA.rBlk + 8 > CH.x) continue; out.push({ x, z, cut: r === 0 }); } }
  return out;
}
const ZBACK = -(CH.rows - 1) * NA.row - NA.rBlk - 26;

/** plate outline in the xz plane with round holes; the cut edge (z = 0) runs round half-holes. Shape coords (x, −z). */
function plateShape(hr) {
  const s = new THREE.Shape(), cut = pillars().filter((p) => p.cut).sort((a, b) => b.x - a.x);
  s.moveTo(-CH.x, -ZBACK); s.lineTo(CH.x, -ZBACK); s.lineTo(CH.x, 0);
  for (const p of cut) { s.lineTo(p.x + hr, 0); s.absarc(p.x, 0, hr, 0, -Math.PI, true); }   // notch dips into the plate (shape y = −z > 0)
  s.lineTo(-CH.x, 0); s.closePath();
  // (absarc from angle 0 to −π clockwise in shape space goes through y < 0; we need y > 0 → flip: use the mirrored arc)
  s.curves.forEach((c) => { if (c.isEllipseCurve) { c.aStartAngle = 0; c.aEndAngle = Math.PI; c.aClockwise = false; } });
  for (const p of pillars()) if (!p.cut) { const h = new THREE.Path(); h.absarc(p.x, -p.z, hr, 0, Math.PI * 2, true); s.holes.push(h); }
  return s;
}
function slab(y0, y1, hr, mat, bevel) {
  const g = new THREE.ExtrudeGeometry(plateShape(hr), { depth: y1 - y0 - (bevel ? 2 * bevel : 0), bevelEnabled: !!bevel, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2, curveSegments: 28 });
  g.rotateX(-Math.PI / 2); g.translate(0, y0 + (bevel || 0), 0);    // shape y (= −z) → world −z after the rotation: matches
  return new THREE.Mesh(g, mat);
}
/** a 2-D annular sector extruded along y: real tube wall with bevels (a0..a1 = angles in the xz plane, from +x towards −z) */
function tube(r0, r1, y0, y1, a0, a1, mat, bevel = 0.6) {
  const s = new THREE.Shape(); s.absarc(0, 0, r1, a0, a1, false); if (r0 > 0.01) s.absarc(0, 0, r0, a1, a0, true); else s.lineTo(0, 0); s.closePath();
  const b = Math.min(bevel, (r1 - r0) * 0.2, (y1 - y0) * 0.2);
  const g = new THREE.ExtrudeGeometry(s, { depth: y1 - y0 - 2 * b, bevelEnabled: b > 0.05, bevelThickness: b, bevelSize: b, bevelSegments: 2, curveSegments: 48 });
  g.rotateX(-Math.PI / 2); g.translate(0, y0 + b, 0); return new THREE.Mesh(g, mat);
}

/** the chunk (added to the tower; group units nm). Returns parts to animate. */
export function buildChunk(tower) {
  const G = new THREE.Group(); G.name = "chunk"; G.scale.setScalar(1e-9); tower.add(G);
  const yb = yOfL(CH.L0) - NA.pair + NA.metal, yt = yOfL(CH.L1) + NA.pair;   // from the oxide under L0 to the oxide over L1
  let heroPlate = null;
  for (let L = CH.L0; L <= CH.L1; L++) { const y = yOfL(L);
    const pl = slab(y, y + NA.metal, NA.rBlk, L === HERO ? NM_.wHero : NM_.w, 1.2); pl.castShadow = pl.receiveShadow = true; G.add(pl); if (L === HERO) heroPlate = pl;
    const ox = slab(y + NA.metal + 0.3, y + NA.pair - 0.3, NA.rBlk + 0.5, NM_.ox, 0); ox.position.z = -2.5; ox.renderOrder = 2; G.add(ox); }
  { const ox = slab(yb, yOfL(CH.L0) - 0.3, NA.rBlk + 0.5, NM_.ox, 0); ox.position.z = -2.5; G.add(ox); }
  // pillars: full rings (back rows) / halved (cut row: the back half, rings as bands with a little relief)
  const top = yt + 14, bot = yb - 30, heroTrap = [];
  for (const p of pillars()) {
    const a0 = 0, a1 = p.cut ? Math.PI : 2 * Math.PI;   // cut row: only the half at z < 0 (shape angles 0..π → world −z)
    RINGS.forEach(([r0, r1, k], i) => { const relief = p.cut ? [-5, 0.8, 0, 1.4, 0][i] : 0;
      const m = tube(r0, r1, bot, top - (k === "core" ? 3 : 0), a0, a1, NM_[k]); m.position.set(p.x, 0, p.z + relief); m.castShadow = m.receiveShadow = true; G.add(m);
      if (p.cut && p.x === 0 && k === "trap") { // the hero cell's piece of the trap ring: its own mesh so it can take charge
        const hm = tube(r0 + 0.2, r1 + 0.2, yOfL(HERO) + 0.4, yOfL(HERO) + NA.metal - 0.4, a0, a1, NM_.trapHero, 0.3); hm.position.set(p.x, 0, p.z + relief + 0.5); G.add(hm); heroTrap.push(hm); } });
  }
  G.userData = { heroPlate, heroTrap, yb, yt };
  return G;
}

/** the hero cell on its own (group units nm, origin = cell centre): gate plate + 270° cutaway rings; explode(k) slides the
 *  rings apart along y (outermost first) so each layer can be named */
export function buildCell(tower) {
  const G = new THREE.Group(); G.name = "cell"; G.scale.setScalar(1e-9); tower.add(G);
  const h = NA.metal, y0 = -h / 2, y1 = h / 2, A0 = -Math.PI * 0.25, A1 = Math.PI * 1.25;   // open quarter faces the viewer (+z, +x)
  const parts = [];
  // the gate: a square of the word line round the pillar (its share of the plate), bevelled, with the hole
  const gs = new THREE.Shape(); const S = 80; gs.moveTo(-S, -S); gs.lineTo(S, -S); gs.lineTo(S, S); gs.lineTo(-S, S); gs.closePath();
  const hp = new THREE.Path(); hp.absarc(0, 0, NA.rBlk + 0.2, 0, Math.PI * 2, true); gs.holes.push(hp);
  // cut the front quarter out of the gate too (so the rings show): build it as 3 pieces via a sector mask — simpler: a 270° sector plate
  const gate = new THREE.Group();
  const sector = new THREE.Shape(); sector.moveTo(0, 0); for (let i = 0; i <= 48; i++) { const a = A0 + (A1 - A0) * (i / 48), r = S / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a))); sector.lineTo(r * Math.cos(a), r * Math.sin(a)); } sector.closePath();
  const sp = new THREE.Path(); sp.absarc(0, 0, NA.rBlk + 0.2, A1, A0, true); sector.holes = [];
  const gsh = new THREE.Shape(); { const n = 64; const pts = []; for (let i = 0; i <= n; i++) { const a = A0 + (A1 - A0) * (i / n), r = S / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a))); pts.push([r * Math.cos(a), r * Math.sin(a)]); }
    gsh.moveTo(...pts[0]); pts.forEach((p) => gsh.lineTo(...p)); for (let i = n; i >= 0; i--) { const a = A0 + (A1 - A0) * (i / n); gsh.lineTo((NA.rBlk + 0.2) * Math.cos(a), (NA.rBlk + 0.2) * Math.sin(a)); } gsh.closePath(); }
  const gg = new THREE.ExtrudeGeometry(gsh, { depth: h - 2.4, bevelEnabled: true, bevelThickness: 1.2, bevelSize: 1.2, bevelSegments: 2, curveSegments: 48 }); gg.rotateX(-Math.PI / 2); gg.translate(0, y0 + 1.2, 0);
  const gm = new THREE.Mesh(gg, NM_.wHero); gm.castShadow = gm.receiveShadow = true; gate.add(gm); G.add(gate); parts.push({ o: gate, k: "gate", dy: -1 });
  RINGS.slice().reverse().forEach(([r0, r1, k], i) => { const m = tube(r0, r1, y0 - 6, y1 + 6, A0, A1, k === "trap" ? NM_.trapHero : NM_[k], 0.5); m.castShadow = m.receiveShadow = true; G.add(m); parts.push({ o: m, k, dy: i + 1 }); });
  const explode = (k) => { for (const p of parts) p.o.position.y = p.dy * 24 * k; };
  G.userData = { parts, explode, A0, A1 };
  return G;
}
