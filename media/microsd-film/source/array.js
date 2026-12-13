// 3-D NAND at real size: a block of the memory array cut out of the top die. 232 layers (55 nm per pair: 30 nm tungsten
// word line + 25 nm silicon oxide) pierced by vertical channel holes ~100 nm across on a 160 nm staggered grid. Inside
// each hole, from the centre out: oxide core, polysilicon channel (where current flows), tunnel oxide, silicon-nitride
// charge trap (where the electrons are kept), blocking oxide. Every face is drawn by one shader from those dimensions, so
// any zoom — the whole block or one cell — is exact and sharp (no textures).
// Block frame (nm): x across (−W/2..W/2), y up (0 = bottom of the stack), z: the cut plane is z = 0 through a row of hole
// centres; the back half is z < 0, the front half (lifted away) z > 0. The hero cell: the hole at x = 0, layer HERO.
import { THREE, H } from "./kit/hd.js";
export const NA = { layers: 232, pair: 55, metal: 30, pitch: 160, row: 138.564, rCore: 25, rCh: 35, rTun: 40, rTrap: 46, rBlk: 52, W: 8000, D: 4000 };
export const HERO = 116;   // hero word line (layer index)
export const STACK_H = NA.layers * NA.pair;
// the window the chunk (nand3d.js) is pulled out of: its exact extents, so the solid block and the real parts never overlap
export const XR = { x: 560, y0: (HERO - 6) * NA.pair - NA.pair + NA.metal, y1: (HERO + 7) * NA.pair, z: 3 * NA.row + NA.rBlk + 26 };

const VS = /* glsl */ `varying vec3 vNM; varying vec3 vNO;`;
const FS = /* glsl */ `
varying vec3 vNM; varying vec3 vNO;
uniform float uCharge, uCur, uTime, uHero, uGlow, uWrite, uWin;
// distance (nm) to the nearest hole centre on the staggered grid, in the xz plane
float holeD(vec2 p, out vec2 c) {
  float best = 1e9; c = vec2(0.0);
  float r0 = floor(p.y / ${NA.row.toFixed(3)} + 0.5);
  for (int k = -1; k <= 1; k++) { float r = r0 + float(k); float off = mod(r, 2.0) == 0.0 ? 0.0 : ${NA.pitch / 2}.0;
    float cx = floor((p.x - off) / ${NA.pitch}.0 + 0.5) * ${NA.pitch}.0 + off; vec2 q = vec2(cx, r * ${NA.row.toFixed(3)});
    float d = length(p - q); if (d < best) { best = d; c = q; } }
  return best;
}
// region id: 0 metal, 1 oxide, 2 core, 3 channel, 4 tunnel, 5 trap, 6 blocking
float region(vec3 p, out float d, out vec2 c, out float lay) {
  d = holeD(p.xz, c); lay = floor(p.y / ${NA.pair}.0);
  if (p.y > ${STACK_H}.0 - 2.0) { if (d < ${NA.rBlk}.0) { /* the hole seen from the top */ } else return 1.0; }
  if (d < ${NA.rCore}.0) return 2.0; if (d < ${NA.rCh}.0) return 3.0; if (d < ${NA.rTun}.0) return 4.0; if (d < ${NA.rTrap}.0) return 5.0; if (d < ${NA.rBlk}.0) return 6.0;
  return mod(p.y, ${NA.pair}.0) < ${NA.metal}.0 ? 0.0 : 1.0;
}`;
/** the array material: physically based, its albedo / metalness / roughness / glow per region, from the nm position */
export function arrayMaterial() {
  const U = { uWin: { value: 0 }, uCharge: { value: 0 }, uCur: { value: 0 }, uTime: { value: 0 }, uHero: { value: HERO }, uGlow: { value: 0 }, uWrite: { value: 0 } };
  const m = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.4, metalness: 0, clearcoat: 0.2, side: THREE.DoubleSide });
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = VS + "\n" + sh.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n vNM = position * 1e9; vNO = normal;");
    sh.fragmentShader = FS + "\n" + sh.fragmentShader
      .replace("#include <color_fragment>", `#include <color_fragment>
        // the x-ray window round the hero cell: the solid block is cut away there and the real 3-D parts show
        if (uWin > 0.0 && abs(vNM.x) < ${XR.x.toFixed(2)} * uWin && vNM.y > ${XR.y0.toFixed(2)} && vNM.y < ${XR.y1.toFixed(2)} && vNM.z > -${(XR.z + 1).toFixed(2)} && vNM.z < 0.5) discard;
        float hd; vec2 hc; float lay; float rg = region(vNM, hd, hc, lay);
        vec3 col = rg < 0.5 ? vec3(0.50, 0.52, 0.56) : rg < 1.5 ? vec3(0.56, 0.60, 0.66) : rg < 2.5 ? vec3(0.70, 0.76, 0.86) : rg < 3.5 ? vec3(0.86, 0.50, 0.22) : rg < 4.5 ? vec3(0.55, 0.85, 0.95) : rg < 5.5 ? vec3(0.30, 0.78, 0.42) : vec3(0.45, 0.62, 0.95);
        // fine grain so big faces are not flat paint
        float gn = fract(sin(dot(floor(vNM.xy * 0.5), vec2(12.9898, 78.233))) * 43758.5453); col *= 0.94 + 0.08 * gn;
        // layer edges read as fine lines from afar
        float fe = mod(vNM.y, ${NA.pair}.0); col *= rg < 1.5 ? (0.9 + 0.1 * smoothstep(0.0, 3.0, min(fe, ${NA.pair}.0 - fe))) : 1.0;
        bool heroCell = abs(lay - uHero) < 0.5 && length(hc) < 1.0;
        if (heroCell && rg > 4.5 && rg < 5.5) col = mix(col, vec3(0.25, 0.55, 1.0), clamp(uCharge, 0.0, 1.0) * 0.8);
        // far away the 55 nm layers and 160 nm holes are smaller than a pixel: fade to their area-average (no moiré)
        float fw = length(fwidth(vNM));
        vec3 layAvg = mix(vec3(0.50, 0.52, 0.56), vec3(0.56, 0.60, 0.66), 25.0 / 55.0);
        vec3 hole = vec3(0.70, 0.45, 0.22);
        vec3 avg = abs(vNO.y) > 0.5 ? mix(vec3(0.56, 0.60, 0.66), hole, 0.38) : mix(layAvg, hole, 0.25 * smoothstep(0.5, 1.0, abs(vNO.z)));
        // the 160 nm hole grid goes first (it beats with the pixel grid), the 55 nm layers stay until they are sub-pixel too
        vec3 lc = mod(vNM.y, ${NA.pair}.0) < ${NA.metal}.0 ? vec3(0.50, 0.52, 0.56) : vec3(0.56, 0.60, 0.66);
        lc = abs(vNO.y) > 0.5 ? mix(vec3(0.56, 0.60, 0.66), hole, 0.38) : mix(lc, hole, 0.25 * smoothstep(0.5, 1.0, abs(vNO.z)));
        col = mix(col, lc * (0.97 + 0.05 * gn), smoothstep(1.2, 4.0, fw));
        col = mix(col, avg * (0.97 + 0.05 * gn), smoothstep(9.0, 22.0, fw));
        diffuseColor.rgb = col;`)
      .replace("#include <roughnessmap_fragment>", `#include <roughnessmap_fragment>
        roughnessFactor = rg < 0.5 ? 0.32 : rg < 1.5 ? 0.18 : rg < 3.5 ? 0.45 : 0.25;`)
      .replace("#include <metalnessmap_fragment>", `#include <metalnessmap_fragment>
        metalnessFactor = rg < 0.5 ? 0.85 : 0.0;`)
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
        // read current: bright pulses running up every channel of the hero string
        if (rg > 2.5 && rg < 3.5 && length(hc) < 1.0) totalEmissiveRadiance += vec3(1.0, 0.55, 0.2) * uCur * (0.35 + 0.65 * pow(0.5 + 0.5 * sin(vNM.y * 0.02 - uTime * 9.0), 6.0));
        // the hero cell's outline (its word line around the hole) glows when it is the one we talk about
        if (abs(lay - uHero) < 0.5 && length(hc) < 1.0 && rg < 0.5) totalEmissiveRadiance += vec3(0.3, 0.7, 1.0) * uGlow * 0.6;
        if (heroCell && rg > 4.5 && rg < 5.5) totalEmissiveRadiance += vec3(0.2, 0.5, 1.0) * (uCharge * 0.5 + uWrite * 0.8);`);
  };
  m.customProgramCacheKey = () => "nand-array";
  m.userData.U = U;
  return m;
}
/** the block, as two halves split on the cut plane z = 0 (sizes in metres, geometry in the block frame) */
export function buildTower() {
  const nm = 1e-9, mat = arrayMaterial();
  const box = (z0, z1) => { const g = new THREE.BoxGeometry(NA.W * nm, STACK_H * nm, (z1 - z0) * nm, 1, 1, 1); g.translate(0, (STACK_H / 2) * nm, ((z0 + z1) / 2) * nm); return new THREE.Mesh(g, mat); };
  const G = new THREE.Group(); G.name = "tower";
  const back = box(-NA.D, 0), front = box(0, NA.D); G.add(back, front);
  // the silicon below the stack (the rest of the die's thickness under the block), dark and plain
  const si = new THREE.Mesh(new THREE.BoxGeometry(NA.W * nm, 2400 * nm, NA.D * 2 * nm), new THREE.MeshStandardMaterial({ color: 0x2a2c33, roughness: 0.5, metalness: 0.3 })); si.position.y = -1200 * nm; G.add(si);
  G.userData = { back, front, mat, U: mat.userData.U, si };
  return G;
}
/** world-space centre of the hero cell's charge trap on the cut face, in the block frame (metres) */
export const heroLocal = (side = 1) => new THREE.Vector3(side * ((NA.rTun + NA.rTrap) / 2) * 1e-9, (HERO * NA.pair + NA.metal / 2) * 1e-9, 0);

/** the x-ray window's real parts (block frame, nm): tungsten word-line plates with real holes, faint glass between them, the
 *  channel pillars as cylinders (blocking oxide shell + polysilicon channel), the cut row halved with its rings on the cut,
 *  and the cavity walls. Shown when the window opens (uWin). */
export function buildXr(tower) {
  const nm = 1e-9, G = new THREE.Group(); G.name = "xr"; tower.add(G);
  const holeMat = (base) => { base.onBeforeCompile = (sh) => {
      sh.vertexShader = "varying vec3 vNM;\n" + sh.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n vNM = position * 1e9;");
      sh.fragmentShader = FS.replace("varying vec3 vNO;", "").replace("uniform float uCharge, uCur, uTime, uHero, uGlow, uWrite, uWin;", "") + "\n" + sh.fragmentShader.replace("void main() {", `void main() { vec2 hc_; if (holeD(vNM.xz, hc_) < ${NA.rBlk}.0) discard;`);
    }; base.customProgramCacheKey = () => "nand-hole-" + base.uuid; return base; };
  const plateM = holeMat(new THREE.MeshPhysicalMaterial({ color: 0xa7acb4, metalness: 1, roughness: 0.3 }));
  const heroM = holeMat(new THREE.MeshPhysicalMaterial({ color: 0xb4bac4, metalness: 1, roughness: 0.28, emissive: new THREE.Color(0x3aa8ff), emissiveIntensity: 0 }));
  const oxM = holeMat(new THREE.MeshPhysicalMaterial({ color: 0xcfe6ff, roughness: 0.08, metalness: 0, transparent: true, opacity: 0.07, depthWrite: false }));
  const box = (x0, x1, y0, y1, z0, z1, m) => { const g = new THREE.BoxGeometry((x1 - x0) * nm, (y1 - y0) * nm, (z1 - z0) * nm); g.translate(((x0 + x1) / 2) * nm, ((y0 + y1) / 2) * nm, ((z0 + z1) / 2) * nm); const o = new THREE.Mesh(g, m); G.add(o); return o; };
  let heroPlate = null;
  for (let L = HERO - 14; L <= HERO + 14; L++) { const y = L * NA.pair; const pl = box(-XR.x, XR.x, y, y + NA.metal, -XR.z, -0.4, L === HERO ? heroM : plateM); if (L === HERO) heroPlate = pl;
    box(-XR.x, XR.x, y + NA.metal + 0.6, y + NA.pair - 0.6, -XR.z, -0.4, oxM); }
  // pillars: rows r = 0 (the cut row, halved), −1 … −4
  const shellM = new THREE.MeshPhysicalMaterial({ color: 0x9cc0e8, roughness: 0.2, transparent: true, opacity: 0.32, side: THREE.DoubleSide, depthWrite: false });
  const trapM = new THREE.MeshPhysicalMaterial({ color: 0x4fb86a, roughness: 0.4, side: THREE.DoubleSide }), coreM = new THREE.MeshPhysicalMaterial({ color: 0xc9d3e0, roughness: 0.3, side: THREE.DoubleSide });
  const chM = new THREE.MeshPhysicalMaterial({ color: 0xd8822f, roughness: 0.45, emissive: new THREE.Color(0xff8a2a), emissiveIntensity: 0 });
  const chHeroM = chM.clone();
  const H0 = XR.y0 - 20, H1 = XR.y1 + 20, Hh = H1 - H0;
  const cyl = (r, cx, cz, m, half) => { const g = new THREE.CylinderGeometry(r * nm, r * nm, Hh * nm, 40, 1, true, half ? Math.PI / 2 : 0, half ? Math.PI : Math.PI * 2); g.translate(cx * nm, ((H0 + H1) / 2) * nm, cz * nm); const o = new THREE.Mesh(g, m); G.add(o); return o; };
  const caps = []; const capM = arrayMaterial(); capM.side = THREE.FrontSide;
  for (let r = 0; r >= -4; r--) { const off = Math.abs(r) % 2 ? NA.pitch / 2 : 0, cz = r * NA.row;
    for (let cx = -XR.x + 40; cx <= XR.x - 40; cx += 10) { const c = Math.round((cx - off) / NA.pitch) * NA.pitch + off; if (Math.abs(c - cx) > 1) continue;
      const half = r === 0; cyl(NA.rBlk, c, cz, shellM, half); cyl(NA.rCh, c, cz, c === 0 && half ? chHeroM : chM, half);
      if (half) { cyl(NA.rTrap, c, cz, trapM, true); cyl(NA.rCore, c, cz, coreM, true); }
      if (half && c === 0) { const g = new THREE.PlaneGeometry(2 * NA.rBlk * nm, 7 * NA.pair * nm); g.translate(c * nm, (HERO * NA.pair + NA.metal / 2) * nm, 0.3 * nm); const cp = new THREE.Mesh(g, capM); G.add(cp); caps.push(cp); } } }
  // the cavity: back wall, ceiling, floor, side walls (inside faces of a box, drawn with the array shading)
  const cavM = arrayMaterial(); cavM.side = THREE.BackSide;
  box(-XR.x, XR.x, XR.y0, XR.y1, -XR.z - 0.5, 0.6, cavM);
  G.visible = false;
  return { G, heroPlate, heroM, chHeroM, capU: capM.userData.U, cavU: cavM.userData.U };
}

/** the hollow the chunk leaves: the inside faces of its box, drawn with the array shading (layers and holes continue) */
export function buildCavity(tower) {
  const nm = 1e-9, m = arrayMaterial(); m.side = THREE.BackSide;
  const g = new THREE.BoxGeometry(2 * XR.x * nm, (XR.y1 - XR.y0) * nm, XR.z * nm); g.translate(0, ((XR.y0 + XR.y1) / 2) * nm, (-XR.z / 2 + 0.3) * nm);
  const o = new THREE.Mesh(g, m); o.receiveShadow = true; tower.add(o); o.visible = false; return o;
}
