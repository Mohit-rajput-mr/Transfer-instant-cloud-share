// INFINITE CHOCOLATE — the reference Short ("Infinite Chocolate Trick Explained", Hindi) retold in English, line by line
// (media/REFERENCE_FILM_RULES.md). The trick is done for real, with the true geometry: a 4 × 6 bar (2.5 cm squares)
// is cut along a diagonal that drops one square over the width, the top part is cut once more one column from the
// right, the two top pieces swap places, and one whole square is left over — while every column gets a quarter of a
// square shorter. Repeat it and the "free" squares pile up while the bar shrinks. Units: metres.
import { THREE, H, RoundedBoxGeometry } from "./kit/hd.js";
import { makePerson } from "./person.js";
const { V, clamp, ease, smooth, out, lerp, win, prog, at, end, fr, move, look, hudEl, hudShow, flash, metal, paint, glow } = H;
const scene = H.scene, TAU = Math.PI * 2;
const texL = new THREE.TextureLoader();
const tex = (u, srgb = false, rx = 1, ry = rx) => { const t = texL.load(u); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
function camRange(n, f) { if (H.cam.near !== n || H.cam.far !== f) { H.cam.near = n; H.cam.far = f; H.cam.updateProjectionMatrix(); } }
H.floor.visible = false; H.backdrop.visible = false;

// =====================================================================================================================
// KITCHEN — marble counter, a wooden cutting board, a warm wall with soft window light
// =====================================================================================================================
const TOP = 0.9;                                                            // counter height
const marble = new THREE.MeshPhysicalMaterial({ map: tex("kit/ph/marble_01/marble_01_diff_1k.jpg", true, 2, 1.2), roughnessMap: tex("kit/ph/marble_01/marble_01_rough_1k.jpg", false, 2, 1.2), roughness: 1, clearcoat: 0.4, clearcoatRoughness: 0.2 });
const counter = new THREE.Mesh(new RoundedBoxGeometry(2.4, 0.06, 1.0, 3, 0.01), marble); counter.position.set(0, TOP - 0.03, -0.1); counter.receiveShadow = true; scene.add(counter);
const cab = new THREE.Mesh(new THREE.BoxGeometry(2.4, TOP - 0.06, 0.95), new THREE.MeshStandardMaterial({ color: 0x2c3a35, roughness: 0.6 })); cab.position.set(0, (TOP - 0.06) / 2, -0.1); scene.add(cab);
const wt = (n, srgb) => tex(`kit/ph/wood_table_001/wood_table_001_${n}_1k.jpg`, srgb, 0.9, 0.65);
const BOARD_T = 0.018;
const board = new THREE.Mesh(new RoundedBoxGeometry(0.42, BOARD_T, 0.3, 4, 0.008), new THREE.MeshPhysicalMaterial({ map: wt("diff", true), normalMap: wt("nor_gl"), roughnessMap: wt("rough"), roughness: 1, clearcoat: 0.1, color: 0xf2d6b0 }));
board.position.set(0, TOP + BOARD_T / 2, 0); board.castShadow = board.receiveShadow = true; scene.add(board);
const SURF = TOP + BOARD_T;                                                 // board top
const wall = new THREE.Mesh(new THREE.PlaneGeometry(8, 4), new THREE.MeshStandardMaterial({ color: 0x8a6a52, roughness: 0.95, map: tex("kit/ph/rough_block_wall/rough_block_wall_diff_1k.jpg", true, 6, 3) }));
wall.position.set(0, 1.6, -1.1); wall.receiveShadow = true; scene.add(wall);
const fill = new THREE.PointLight(0xffd9b0, 1.6, 4, 1.6); fill.position.set(-0.8, 1.6, 0.8); scene.add(fill);

// =====================================================================================================================
// CHOCOLATE — pieces are convex polygons in the bar's own "material" coordinates (squares), extruded, with moulded
// segments drawn by the shader from those coordinates, so cut pieces keep their own grooves when they move.
// =====================================================================================================================
const S = 0.025, NX = 4, NY = 6, THICK = 0.0075;                          // 2.5 cm squares, 10 × 15 cm bar
const chocU = { uHi: { value: 0 } };
function chocMat(hi = false) {
  const m = new THREE.MeshPhysicalMaterial({ color: 0x3d2216, roughness: 0.34, metalness: 0, clearcoat: 0.35, clearcoatRoughness: 0.35, sheen: 0.4, sheenColor: new THREE.Color(0x7a4a32) });
  m.onBeforeCompile = (s) => { s.uniforms.uHi = { value: hi ? 1 : 0 }; m.userData.u = s.uniforms;
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vL; varying vec3 vNL; varying vec3 vTX, vTY, vTZ;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvL = position; vNL = normal; vTX = normalize(normalMatrix * vec3(1.0, 0.0, 0.0)); vTY = normalize(normalMatrix * vec3(0.0, 1.0, 0.0)); vTZ = normalize(normalMatrix * vec3(0.0, 0.0, 1.0));");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>
      varying vec3 vL; varying vec3 vNL; varying vec3 vTX, vTY, vTZ; uniform float uHi;
      float hh(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float nz(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hh(i), hh(i + vec2(1, 0)), f.x), mix(hh(i + vec2(0, 1)), hh(i + vec2(1, 1)), f.x), f.y); }`)
      .replace("#include <color_fragment>", `#include <color_fragment>
        { vec2 q = vL.xy / ${S.toFixed(4)}; vec2 f = fract(q); float d = min(min(f.x, 1.0 - f.x), min(f.y, 1.0 - f.y));
          if (vNL.z > 0.5) { diffuseColor.rgb *= mix(0.55, 1.0, smoothstep(0.0, 0.06, d)); float rim = smoothstep(0.012, 0.0, abs(d - 0.26)); diffuseColor.rgb *= 1.0 - 0.18 * rim; }
          else if (abs(vNL.z) < 0.5) { diffuseColor.rgb = mix(diffuseColor.rgb * 1.18, vec3(0.32, 0.19, 0.12), 0.35) * (0.85 + 0.3 * nz(vL.xz * 900.0 + vL.yz * 700.0)); }
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.5, 0.25, 0.05), uHi * 0.8); }`)
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
        if (vNL.z > 0.5) { vec2 q = vL.xy / ${S.toFixed(4)}; vec2 f = fract(q); vec2 e = vec2(f.x < 0.5 ? -1.0 : 1.0, f.y < 0.5 ? -1.0 : 1.0);
          float dx = min(f.x, 1.0 - f.x), dy = min(f.y, 1.0 - f.y); vec3 nl = vec3(0.0, 0.0, 1.0);
          if (dx < 0.12 && dx <= dy) nl = normalize(vec3(e.x * 0.9, 0.0, 1.0)); else if (dy < 0.12) nl = normalize(vec3(0.0, e.y * 0.9, 1.0));
          float r = abs(min(dx, dy) - 0.26); if (r < 0.015) nl = normalize(nl + vec3((dx < dy ? e.x : 0.0), (dx < dy ? 0.0 : e.y), 0.0) * 0.6);
          nl.xy += (vec2(nz(vL.xy * 3000.0), nz(vL.xy * 3000.0 + 7.0)) - 0.5) * 0.04;
          normal = normalize(vTX * nl.x + vTY * nl.y + vTZ * nl.z); }`)
      .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\n totalEmissiveRadiance += vec3(0.6, 0.28, 0.03) * uHi * 0.12;"); };
  m.customProgramCacheKey = () => "choc" + hi;
  return m;
}
const CHOC = chocMat(false), CHOC_HI = chocMat(true);
// --- convex polygon clipping (material coords, in squares)
const side = (p, a, b) => (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);
function clip(poly, a, b, keepLeft) { const out = []; for (let i = 0; i < poly.length; i++) { const p = poly[i], q = poly[(i + 1) % poly.length];
    const sp = side(p, a, b) * (keepLeft ? 1 : -1), sq = side(q, a, b) * (keepLeft ? 1 : -1);
    if (sp >= 0) out.push(p); if ((sp >= 0) !== (sq >= 0)) { const t = sp / (sp - sq); out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); } }
  return out.length >= 3 && Math.abs(area(out)) > 1e-6 ? out : null; }
const area = (p) => p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0) / 2;
/** a piece: polygon in material coords + its offset on the board (squares) */
const piece = (poly, off = [0, 0]) => ({ poly, off: off.slice() });
function cutAll(pieces, a, b) { const L = [], R = []; for (const p of pieces) { const A = [a[0] - p.off[0], a[1] - p.off[1]], B = [b[0] - p.off[0], b[1] - p.off[1]];
    const l = clip(p.poly, A, B, true), r = clip(p.poly, A, B, false); if (l) L.push(piece(l, p.off)); if (r) R.push(piece(r, p.off)); } return [L, R]; }
/** one trick on a bar whose top edge is at y = T: returns the stage { before, moves, extra, T2 } */
function trick(pieces, T) {
  const a = [-0.5, T - 1 + 0.125], b = [4.5, T - 2 - 0.125];                 // the diagonal: drops 1 square over the 4-square width
  const [above, below] = cutAll(pieces, a, b);
  const [aLeft, aRight] = cutAll(above, [3, -50], [3, 50]).reverse();       // left of x = 3 / right of x = 3
  const movL = aLeft.map((p) => ({ p, d: [1, -0.25] })), movR = aRight.map((p) => ({ p, d: [-3, 0.75] }));
  // after moving, the right strip pokes above the new top edge (T - 0.25) by exactly one square: that is the extra block
  const T2 = T - 0.25; const stripMoved = movR.map(({ p }) => piece(p.poly, [p.off[0] - 3, p.off[1] + 0.75]));
  const [ex, keep] = cutAll(stripMoved, [5, T2], [-5, T2]);
  return { below, movL, movR, extra: ex, keep, T2 };
}
const BAR0 = [piece([[0, 0], [4, 0], [4, 6], [0, 6]])];
const STAGES = []; { let pcs = BAR0, T = 6; for (let i = 0; i < 6; i++) { const st = trick(pcs, T); STAGES.push(st); pcs = [...st.below, ...st.movL.map(({ p, d }) => piece(p.poly, [p.off[0] + d[0], p.off[1] + d[1]])), ...st.keep]; st.after = pcs; T = st.T2; } }
// --- meshes
const BAR = new THREE.Group(); BAR.rotation.x = -Math.PI / 2; BAR.position.set(-2 * S, SURF, 3 * S); scene.add(BAR);   // bar coords: x right, y away (−z world)
const extrude = (poly) => { const sh = new THREE.Shape(poly.map(([x, y]) => new THREE.Vector2(x * S, y * S))); const g = new THREE.ExtrudeGeometry(sh, { depth: THICK, bevelEnabled: true, bevelThickness: 0.0006, bevelSize: 0.0004, bevelSegments: 2, curveSegments: 1 }); g.translate(0, 0, 0.0006); return g; };
const meshOf = (p, mat = CHOC) => { const m = new THREE.Mesh(extrude(p.poly), mat); m.castShadow = m.receiveShadow = true; m.userData.p = p; BAR.add(m); m.visible = false; return m; };
const STG = STAGES.map((st) => ({ st, below: st.below.map((p) => meshOf(p)), L: st.movL.map(({ p }) => meshOf(p)), R: st.movR.map(({ p }) => meshOf(p)), keep: st.keep.map((p) => meshOf(p)), ex: st.extra.map((p) => meshOf(p, CHOC_HI)), after: st.after.map((p) => meshOf(p)) }));
const WHOLE = meshOf(BAR0[0]);
const setOff = (m, x, y, lift = 0) => { m.visible = true; m.position.set(x * S, y * S, lift); };
// the pile of "free" squares beside the bar
const SQ = { poly: [[0, 0], [1, 0], [1, 1], [0, 1]] };
const PILE = Array.from({ length: 6 }, () => { const m = new THREE.Mesh(extrude(SQ.poly), CHOC); m.castShadow = m.receiveShadow = true; scene.add(m); m.visible = false; return m; });
const pileAt = (i) => V(0.105 + (i % 2) * 0.03, SURF + Math.floor(i / 2) * (THICK + 0.0016), 0.02 - (i % 2) * 0.006);
// the ghost of the original bar (outline) for the reveal
const ghost = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(4 * S, 6 * S, THICK)), new THREE.LineBasicMaterial({ color: 0xffd166, transparent: true, opacity: 0.9 }));
ghost.position.set(2 * S, 3 * S, THICK / 2 + 0.0006); BAR.add(ghost); ghost.visible = false;
// the shaved strips (reveal): one quarter-square strip off the top of each column → stacked into one square
const STRIPS = [0, 1, 2, 3].map((i) => { const m = new THREE.Mesh(extrude([[0, 0], [1, 0], [1, 0.25], [0, 0.25]]), CHOC_HI); m.castShadow = true; BAR.add(m); m.visible = false; return m; });

// =====================================================================================================================
// THE KNIFE — "Chef Knife" by aviola7x7 (Printables #299172, CC0): steel blade, dark handle, rivets
// =====================================================================================================================
const buf = async (u, T) => new T(await (await fetch(u)).arrayBuffer());
const part = async (n) => { const [P, N, I] = await Promise.all([buf(`kit/models/chef-knife/${n}_pos.bin`, Float32Array), buf(`kit/models/chef-knife/${n}_nor.bin`, Float32Array), buf(`kit/models/chef-knife/${n}_idx.bin`, Uint32Array)]);
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(P, 3)); g.setAttribute("normal", new THREE.BufferAttribute(N, 3)); g.setIndex(new THREE.BufferAttribute(I, 1)); return g; };
const KNIFE = new THREE.Group(); scene.add(KNIFE);
{ const blade = new THREE.Mesh(await part("blade"), metal(0xd4d8dc, 0.18)); const handle = new THREE.Mesh(await part("handle"), new THREE.MeshPhysicalMaterial({ color: 0x1b1b1d, roughness: 0.45, clearcoat: 0.6 }));
  const rivet = new THREE.Mesh(await part("rivet"), metal(0xb8bcc2, 0.25)); [blade, handle, rivet].forEach((m) => { m.castShadow = true; KNIFE.add(m); }); }
KNIFE.scale.setScalar(1.25);
/** place the knife: blade along the cut (bar coords a→b at fraction u), edge down, depth 0 = just touching the surface */
function knifeAt(a, b, u, depth, tilt = 0) { const pa = BAR.localToWorld(V(a[0] * S, a[1] * S, 0)), pb = BAR.localToWorld(V(b[0] * S, b[1] * S, 0)); const dir = pb.clone().sub(pa).setY(0).normalize();
  const p = pa.clone().lerp(pb, u); KNIFE.visible = true; KNIFE.position.copy(p).add(V(0, THICK + 0.0255 * 1.25 - depth, 0)).addScaledVector(dir, -0.12);
  KNIFE.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(dir, V(0, 1, 0), dir.clone().cross(V(0, 1, 0)).negate())); KNIFE.rotateZ(tilt); }

// =====================================================================================================================
// HER — the expressive character (kit/models/vrm-sample), with a square of chocolate in her hand
// =====================================================================================================================
const GIRL = makePerson({ shirt: 0xc93a4a, pants: 0x2b3446, helmet: false, stripes: false, hair: 0x3a2618 }); scene.add(GIRL.root); GIRL.root.visible = false;
const BITE = new THREE.Mesh(extrude(SQ.poly), CHOC); BITE.castShadow = true;
const lv = (a, b, k) => a.map((v, i) => lerp(v, b[i], k));
const blinkAt = (t) => ((t % 3.3) < 0.12 ? 1 : 0);

// =====================================================================================================================
// HUD
// =====================================================================================================================
const BIG = (id, top) => hudEl(id, `<div style="width:${H.W}px;text-align:center"><div id="${id}n" style="font:900 170px/0.85 D;font-stretch:112%;color:#fff;text-shadow:0 10px 40px rgba(0,0,0,.6)"></div><div id="${id}s" style="font:800 40px D;color:#ffd166;letter-spacing:.12em;margin-top:10px;text-shadow:0 4px 20px rgba(0,0,0,.7)"></div></div>`, { left: "0px", top: `${top}px` });
BIG("big", 230); BIG("big2", 1430);
const bigShow = (id, t, a, b, n, s, col = "#fff") => { hudShow(id, win(t, a, b, 0.25, 0.3), { transform: `scale(${lerp(1.25, 1, out(prog(t, a, a + 0.35)))})` }); H.$(id + "n").textContent = n; H.$(id + "s").textContent = s; H.$(id + "n").style.color = col; };

// =====================================================================================================================
// helpers
// =====================================================================================================================
const BC = (x, y, h = 0) => BAR.localToWorld(V(x * S, y * S, h));          // a point on the bar (squares), world
function hideAll() { BAR.children.forEach((m) => { if (m.isMesh) m.visible = false; }); KNIFE.visible = false; ghost.visible = false; PILE.forEach((m) => (m.visible = false)); GIRL.root.visible = false; }
function showPile(n) { for (let i = 0; i < 6; i++) { PILE[i].visible = i < n; if (i < n) { PILE[i].position.copy(pileAt(i)); PILE[i].rotation.set(-Math.PI / 2, 0, 0.08 * Math.sin(i * 2.1)); } } }
/** play trick i between ta and tb: knife diagonal, knife vertical, the swap, the extra square lifts out and goes to the pile */
function playTrick(i, t, ta, tb, fast = false) {
  const G = STG[i], st = G.st, T = i === 0 ? 6 : STAGES[i - 1].T2, a = [-0.5, T - 1 + 0.125], b = [4.5, T - 2 - 0.125];
  const k = prog(t, ta, tb), c1 = 0.24, c2 = 0.42, sw = 0.72, ex = 0.86;
  // knife
  if (k < c1) { const u = prog(k, 0.02, c1); knifeAt(a, b, smooth(u), lerp(-0.02, THICK + 0.002, Math.sin(Math.min(1, u * 1.25) * Math.PI / 2)), 0.06 * Math.sin(u * 12)); }
  else if (k < c2) { const u = prog(k, c1 + 0.02, c2); knifeAt([3, T + 1], [3, T - 3], 0.35 + 0.3 * smooth(u), lerp(-0.02, THICK + 0.002, Math.sin(Math.min(1, u * 1.3) * Math.PI / 2))); }
  else KNIFE.visible = false;
  // pieces: below stays; the top-left part slides right/down; the strip arcs across to the left
  const gap = k > c1 ? 0.06 * win(k, c1, sw, 0.05, 0.08) : 0;              // a hair of separation along the cuts while they move
  G.below.forEach((m) => setOff(m, m.userData.p.off[0], m.userData.p.off[1] - gap));
  const s = smooth(prog(k, c2 + 0.02, sw));
  G.L.forEach((m) => { const o = m.userData.p.off; setOff(m, o[0] + 1 * s, o[1] - 0.25 * s + gap, Math.sin(s * Math.PI) * 0.006); });
  const sR = smooth(prog(k, c2 + 0.04, sw));
  if (k < ex) G.R.forEach((m) => { const o = m.userData.p.off; setOff(m, o[0] - 3 * sR, o[1] + 0.75 * sR + gap, Math.sin(sR * Math.PI) * 0.03); });
  else { G.R.forEach((m) => (m.visible = false)); G.keep.forEach((m) => setOff(m, m.userData.p.off[0], m.userData.p.off[1]));
    // the extra square snaps off, lifts and flies to the pile
    const e = prog(k, ex, 1); G.ex.forEach((m) => { const o = m.userData.p.off, poly = m.userData.p.poly; const mn = [Math.min(...poly.map((q) => q[0])), Math.min(...poly.map((q) => q[1]))];
      const start = V(o[0] * S, o[1] * S, 0), target = BAR.worldToLocal(pileAt(i).clone()).sub(V(mn[0] * S, mn[1] * S, 0)); const sE = smooth(prog(e, 0.35, 1));
      m.visible = true; m.position.copy(start.lerp(target, sE)).add(V(0, 0, Math.sin(Math.min(1, e * 1.3) * Math.PI) * 0.05)); }); }
  return { k, extraUp: k > ex };
}
function showAfter(i) { STG[i].after.forEach((m) => setOff(m, m.userData.p.off[0], m.userData.p.off[1])); }

// =====================================================================================================================
// SHOTS
// =====================================================================================================================
H.frame("", async (t) => {
  hideAll(); WHOLE.scale.set(1, 1, 1); camRange(0.01, 50); H.bloom.strength = 0.18; H.zoom = 1;
  H.key.color.set(0xfff0dc); H.key.intensity = 2.8; H.key.castShadow = true; H.key.position.set(-0.9, TOP + 1.6, 0.9); H.key.target.position.set(0, TOP, 0);
  { const sc = H.key.shadow.camera; Object.assign(sc, { left: -0.4, right: 0.4, top: 0.4, bottom: -0.4, near: 0.3, far: 4 }); sc.updateProjectionMatrix(); H.key.shadow.mapSize.set(2048, 2048); H.key.shadow.bias = -0.0002; H.key.shadow.normalBias = 0.002; }
  H.hemi.intensity = 0.55; H.hemi.color.set(0xfff1e2); H.hemi.groundColor.set(0x4a3a30); H.envK.value = 0.7; scene.background = new THREE.Color(0x2a1f19);
  const C0 = BC(2, 3), top = (h, back, fov = 40) => [C0.clone().add(V(0, h, back + 0.07)), C0.clone(), fov];

  // ---- 1: the trick once — cut, cut, swap: one whole square left over
  if (t < at("l2")) {
    const ta = 0.4, tb = end("l1") + 1.6;
    if (t < ta) { WHOLE.visible = true; setOff(WHOLE, 0, 0); }
    else { const r = playTrick(0, t, ta, tb); showPile(0); if (r.extraUp) bigShow("big", t, lerp(ta, tb, 0.88), at("l2"), "+1", "FREE BLOCK?", "#ffd166"); }
    move(t, 0, at("l2"), [C0.clone().add(V(0.06, 0.32, 0.2)), C0.clone().add(V(0, 0, -0.01)), 40], [C0.clone().add(V(0.02, 0.27, 0.14)), C0.clone().add(V(0, 0, -0.01)), 40]);
  }
  // ---- 2: once more — another extra square
  else if (t < at("l3")) {
    showPile(1); const ta = at("l2") + 0.1, tb = end("l2") + 1.2; const r = playTrick(1, t, ta, tb);
    if (r.extraUp) bigShow("big", t, lerp(ta, tb, 0.88), at("l3"), "+2", "AND ANOTHER", "#ffd166");
    move(t, at("l2"), at("l3"), [C0.clone().add(V(-0.08, 0.28, 0.16)), C0.clone().add(V(0.01, 0, 0)), 42], [C0.clone().add(V(-0.05, 0.26, 0.12)), C0.clone().add(V(0.02, 0, 0)), 42]);
  }
  // ---- 3: "never runs out" — the trick on fast-forward (4 more times) while she happily eats the free squares
  else if (t < at("l4")) {
    const t1 = fr("l3", 0.55);
    if (t < t1) { const n = 4, d = (t1 - at("l3")) / n; const i = Math.min(n - 1, Math.floor((t - at("l3")) / d)); showPile(2 + i); playTrick(2 + i, t, at("l3") + i * d, at("l3") + (i + 1) * d - 0.05, true);
      bigShow("big", t, at("l3"), t1, `+${Math.min(6, 2 + i + (prog(t, at("l3") + i * d, at("l3") + (i + 1) * d) > 0.86 ? 1 : 0))}`, "FREE CHOCOLATE", "#ffd166");
      move(t, at("l3"), t1, top(0.33, 0.02, 40), top(0.31, 0.02, 40)); }
    else { showAfter(5); showPile(5); GIRL.root.visible = true; GIRL.root.position.set(0.03, 0, -0.42); GIRL.root.rotation.set(0, 0, 0);
      const chew = Math.sin(t * 9) * 0.5 + 0.5, k = prog(t, t1, t1 + 0.6);
      GIRL.base().pose({ Spine: [6, 0, 0], Head: [lerp(0, 8, k), 0, 4] }).aim({ RightArm: lv([-0.2, -1, 0.1], [-0.3, -0.7, 0.65], k), RightForeArm: lv([0, -1, 0.2], [0.5, 0.75, 0.45], k), LeftArm: [0.12, -1, 0.15], LeftForeArm: [0.05, -1, 0.35] });
      GIRL.hold(BITE, { grip: -0.02 }); BITE.scale.setScalar(1 / 1.12); GIRL.face({ happy: 1, aa: chew * 0.6 * k, blink: blinkAt(t) });
      const F = GIRL.at("Head", [0, 6, 0]); move(t, t1, at("l4"), [F.clone().add(V(0.2, -0.05, 1.5)), F.clone().add(V(0, -0.22, 0)), 34], [F.clone().add(V(0.14, -0.06, 1.25)), F.clone().add(V(0, -0.2, 0)), 32]);
      bigShow("big", t, t1, at("l4"), "∞", "CHOCOLATE THAT NEVER ENDS?", "#ffd166"); }
  }
  // ---- 4: but the bar is shrinking — the ghost of the original bar, a ruler, her face drops
  else if (t < at("l5")) {
    const t1 = fr("l4", 0.55); showAfter(5); showPile(6);
    if (t < t1) { ghost.visible = true; ghost.material.opacity = win(t, at("l4") + 0.3, t1, 0.4, 0.2) * 0.95;
      move(t, at("l4"), t1, top(0.42, 0.02, 40), top(0.4, 0.02, 40));
      bigShow("big", t, at("l4") + 0.4, t1, "15.0 → 11.3 cm", "THE BAR IS SHRINKING", "#ff6a4a"); }
    else { GIRL.root.visible = true; GIRL.root.position.set(0.03, 0, -0.42); GIRL.root.rotation.set(0, 0, 0); const k = prog(t, t1, t1 + 0.4);
      GIRL.base().pose({ Spine: [lerp(6, -4, k), 0, 0], Head: [lerp(8, 18, k), 0, 0] }).aim({ RightArm: [-0.25, -0.75, 0.55], RightForeArm: [0.4, 0.75, 0.5], LeftArm: [0.25, -0.75, 0.55], LeftForeArm: [-0.4, 0.75, 0.5] });
      GIRL.hold(BITE, { grip: -0.02 }); GIRL.face({ surprised: k, oh: 0.8 * k, sad: 0.4 * k });
      const F = GIRL.at("Head", [0, 6, 0]); move(t, t1, at("l5"), [F.clone().add(V(-0.1, -0.04, 1.55)), F.clone().add(V(0, -0.18, 0)), 34], [F.clone().add(V(-0.07, -0.05, 1.3)), F.clone().add(V(0, -0.16, 0)), 32]); }
  }
  // ---- 5: where the free square really comes from: a quarter-square shaved off every column, stacked into one square
  else {
    const ta = at("l5"), t1 = fr("l5", 0.25), t2 = fr("l5", 0.85);
    WHOLE.visible = true; setOff(WHOLE, 0, 0); ghost.visible = false;
    const k = ease(prog(t, t1, t2));
    // the bar shortens by a quarter square while the four strips lift off its top and stack into one square beside it
    WHOLE.scale.set(1, lerp(1, 5.75 / 6, ease(prog(t, ta + 0.3, t1))), 1);
    STRIPS.forEach((m, i) => { const st = prog(t, t1 + i * 0.15, t2 + i * 0.08 - 0.3), e = ease(st); m.visible = t > ta + 0.3;
      const from = V(i * S, 5.75 * S, 0), to = V(1.5 * S, (6.25 + i * 0.25) * S, 0); m.position.copy(from.clone().lerp(to, e)).add(V(0, 0, Math.sin(e * Math.PI) * 0.03)); });
    { const c = BC(2, 4.2); move(t, ta, at("end"), [c.clone().add(V(0, 0.36, 0.09)), c, 44], [c.clone().add(V(0, 0.33, 0.09)), c, 44]); }
    bigShow("big2", t, t1 + 0.3, at("end"), "4 × ¼ = 1", "THE \"FREE\" BLOCK", "#ffd166");
  }
});
await H.ready();
