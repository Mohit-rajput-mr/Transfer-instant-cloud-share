// INFINITE CHOCOLATE v2 — the reference Short ("Infinite Chocolate Trick Explained", Hindi) retold in English with the
// exact cuts of the reference, then the maths (owner 2026-12-01: "use your brain, research, it's a science, ~1 min").
//
// THE TRICK (a dissection paradox, like the "missing square" puzzle). A 4 × 6 bar (2.5 cm squares, 10 × 15 cm).
//   1. Diagonal cut from the left edge at y = 3 to the right edge at y = 2: it drops exactly ONE square over the
//      4-square width (slope −¼).
//   2. Cut the top part at x = 3: the right-hand strip (one column wide) comes off.
//   3. Slide the top-left part one column right ALONG the cut: it drops ¼ of a square (slope −¼ × 1).
//      Move the strip to the left side: three columns back along the cut it RISES ¾ — so it pokes up a whole square
//      (¾ + the ¼ everyone else dropped) above the new top edge. Snap that square off: the "free" block.
//   4. Every column is now ¼ square shorter (6 → 5¾): 4 columns × ¼ = 1 square. Area never changed (24 = 23 + 1).
//   5. The cut is a straight line and the pieces slide along it, so the trick repeats with just step 2–3: one more
//      vertical cut, another "free" block, the bar ¼ shorter again.
// Units: metres. Bar coordinates: x right, y away from the camera, in squares.
import { THREE, H, RoundedBoxGeometry } from "./kit/hd.js";
const { V, clamp, ease, smooth, out, lerp, win, prog, at, end, fr, move, look, hudEl, hudShow, flash, metal } = H;
const scene = H.scene;
function camRange(n, f) { if (H.cam.near !== n || H.cam.far !== f) { H.cam.near = n; H.cam.far = f; H.cam.updateProjectionMatrix(); } }
H.floor.visible = false; H.backdrop.visible = false;
const S = 0.025, SLAB = 0.0042, PIL = 0.0032;                              // square 2.5 cm, slab 4.2 mm + pillow 3.2 mm

// =====================================================================================================================
// SET — a white table, a blue self-healing cutting mat with a 1 cm grid (like the reference), a steel ruler
// =====================================================================================================================
const TOP = 0.75;
const table = new THREE.Mesh(new THREE.BoxGeometry(3, 0.04, 2), new THREE.MeshStandardMaterial({ color: 0xf2f1ee, roughness: 0.6 })); table.position.set(0, TOP - 0.02, 0); table.receiveShadow = true; scene.add(table);
const matTex = H.canvasTex(4096, 3072, (g, w, h) => {                       // 60 × 45 cm mat: 1 cm grid, 5 cm bold, numbered edges
  g.fillStyle = "#2d6fd0"; g.fillRect(0, 0, w, h);
  const px = w / 60; for (let i = 0; i <= 60; i++) { g.strokeStyle = i % 5 ? "rgba(255,255,255,0.32)" : "rgba(255,255,255,0.62)"; g.lineWidth = i % 5 ? 2 : 4; g.beginPath(); g.moveTo(i * px, 0); g.lineTo(i * px, h); g.stroke(); }
  for (let j = 0; j <= 45; j++) { g.strokeStyle = j % 5 ? "rgba(255,255,255,0.32)" : "rgba(255,255,255,0.62)"; g.lineWidth = j % 5 ? 2 : 4; g.beginPath(); g.moveTo(0, j * px); g.lineTo(w, j * px); g.stroke(); }
  g.fillStyle = "rgba(255,255,255,0.75)"; g.font = "bold 30px Arial"; for (let i = 5; i < 60; i += 5) { g.fillText(String(i), i * px + 6, 34); g.fillText(String(i), i * px + 6, h - 12); }
  const im = g.getImageData(0, 0, w, h); for (let k = 0; k < im.data.length; k += 4) { const n = (Math.random() - 0.5) * 10; im.data[k] += n; im.data[k + 1] += n; im.data[k + 2] += n; } g.putImageData(im, 0, 0); });
const MAT = new THREE.Mesh(new RoundedBoxGeometry(0.6, 0.003, 0.45, 2, 0.001), [new THREE.MeshStandardMaterial({ color: 0x1f56a8, roughness: 0.7 }), new THREE.MeshStandardMaterial({ color: 0x1f56a8, roughness: 0.7 }),
  new THREE.MeshStandardMaterial({ map: matTex, roughness: 0.72 }), new THREE.MeshStandardMaterial({ color: 0x1f56a8 }), new THREE.MeshStandardMaterial({ color: 0x1f56a8 }), new THREE.MeshStandardMaterial({ color: 0x1f56a8 })]);
MAT.position.set(0.0, TOP + 0.0015, -0.02); MAT.receiveShadow = true; scene.add(MAT);
const SURF = TOP + 0.003;
const BAR = new THREE.Group(); BAR.rotation.x = -Math.PI / 2; BAR.position.set(-2 * S, SURF, 3 * S); scene.add(BAR);
const BC = (x, y, h = 0) => BAR.localToWorld(V(x * S, y * S, h));
// steel ruler on the left of the bar, 0 at the bar's near edge (cm ticks, mm ticks, numbers)
const rulerTex = H.canvasTex(256, 4096, (g, w, h) => { g.fillStyle = "#c9ced3"; g.fillRect(0, 0, w, h); const pmm = h / 300;
  for (let mm = 0; mm <= 300; mm++) { const y = h - mm * pmm; const L = mm % 10 === 0 ? 90 : mm % 5 === 0 ? 60 : 36; g.fillStyle = "#1a1c1f"; g.fillRect(w - L, y - 1.5, L, 3);
    if (mm % 10 === 0 && mm > 0) { g.save(); g.translate(w - 110, y); g.rotate(-Math.PI / 2); g.font = "bold 44px Arial"; g.textAlign = "center"; g.fillText(String(mm / 10), 0, 0); g.restore(); } }
  const im = g.getImageData(0, 0, w, h); for (let k = 0; k < im.data.length; k += 4) { const n = (Math.random() - 0.5) * 16; im.data[k] += n; im.data[k + 1] += n; im.data[k + 2] += n; } g.putImageData(im, 0, 0); });
const RULER = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.3, 0.0012), [metal(0xb8bdc2, 0.3), metal(0xb8bdc2, 0.3), metal(0xb8bdc2, 0.3), metal(0xb8bdc2, 0.3), new THREE.MeshPhysicalMaterial({ map: rulerTex, metalness: 0.85, roughness: 0.32 }), metal(0xb8bdc2, 0.3)]);
RULER.position.set(-1.0 * S, 0.15 - 0.0, 0.0006); RULER.castShadow = RULER.receiveShadow = true; BAR.add(RULER);
// a red marker line at the bar's top edge (reads on the ruler), a gold ghost line at the original top (6 squares = 15 cm)
const lineMesh = (col, w = 0.0008) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, w), new THREE.MeshBasicMaterial({ color: col, toneMapped: false, transparent: true })); BAR.add(m); m.visible = false; return m; };
const TOPLINE = lineMesh(new THREE.Color(2.2, 0.35, 0.25), 0.0011), ORIGLINE = lineMesh(new THREE.Color(2.2, 1.6, 0.4), 0.0011);
const setLine = (m, y, x0 = -1.6, x1 = 4.2, z = 0.012) => { m.visible = true; m.scale.x = (x1 - x0) * S; m.position.set((x0 + x1) / 2 * S, y * S, z); };
const GHOST = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.PlaneGeometry(4 * S, 6 * S)), new THREE.LineDashedMaterial({ color: 0xffd166, dashSize: 0.003, gapSize: 0.002 }));
GHOST.computeLineDistances(); GHOST.position.set(2 * S, 3 * S, SLAB + PIL + 0.001); BAR.add(GHOST); GHOST.visible = false;

// =====================================================================================================================
// CHOCOLATE — real moulded geometry: a slab + one raised, bevelled pillow per square, clipped to every cut piece.
// Pieces are convex polygons in the bar's own (material) coordinates + an offset on the mat.
// =====================================================================================================================
const NZ = `float hh(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float nz(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hh(i), hh(i + vec2(1, 0)), f.x), mix(hh(i + vec2(0, 1)), hh(i + vec2(1, 1)), f.x), f.y); }`;
function chocMat(kind, hi) {                                               // kind: "gloss" (moulded faces) | "cut" (snapped faces)
  const m = new THREE.MeshPhysicalMaterial(kind === "gloss"
    ? { color: 0x3a1a0c, roughness: 0.2, metalness: 0, clearcoat: 0.55, clearcoatRoughness: 0.1, sheen: 0.0 }
    : { color: 0x34200f, roughness: 0.92, metalness: 0 });
  m.onBeforeCompile = (s) => { s.uniforms.uHi = hi;
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vP;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvP = position;");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vP; uniform float uHi;\n" + NZ)
      .replace("#include <color_fragment>", `#include <color_fragment>
        ${kind === "cut" ? "diffuseColor.rgb *= 0.78 + 0.45 * nz(vP.xy * 2600.0 + vP.z * 3100.0) * nz(vP.yx * 900.0);" : "diffuseColor.rgb *= 0.92 + 0.12 * nz(vP.xy * 380.0);"}
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.5, 0.24, 0.0), uHi * 0.8);`)
      .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\n totalEmissiveRadiance += vec3(0.42, 0.18, 0.0) * uHi * 0.12;")
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
        ${kind === "cut" ? "normal = normalize(normal + (vec3(nz(vP.xy * 4000.0), nz(vP.yz * 4000.0), nz(vP.zx * 4000.0)) - 0.5) * 0.9);" : "normal = normalize(normal + (vec3(nz(vP.xy * 1800.0), nz(vP.yx * 1800.0 + 3.0), 0.0) - 0.5) * 0.05);"}`); };
  m.customProgramCacheKey = () => "choc2" + kind;
  return m;
}
const side = (p, a, b) => (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);
function clip(poly, a, b, keepLeft = true) { const out = []; for (let i = 0; i < poly.length; i++) { const p = poly[i], q = poly[(i + 1) % poly.length];
    const sp = side(p, a, b) * (keepLeft ? 1 : -1), sq = side(q, a, b) * (keepLeft ? 1 : -1);
    if (sp >= 0) out.push(p); if ((sp >= 0) !== (sq >= 0)) { const t = sp / (sp - sq); out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); } }
  return out.length >= 3 && Math.abs(area(out)) > 1e-5 ? out : null; }
const area = (p) => p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0) / 2;
const centroid = (p) => p.reduce((c, q) => [c[0] + q[0] / p.length, c[1] + q[1] / p.length], [0, 0]);
const intersect = (poly, conv) => { let r = poly; for (let i = 0; i < conv.length && r; i++) r = clip(r, conv[i], conv[(i + 1) % conv.length], true); return r; };   // both CCW
const piece = (poly, off = [0, 0]) => ({ poly, off: off.slice() });
const shifted = (p, d) => piece(p.poly, [p.off[0] + d[0], p.off[1] + d[1]]);
/** cut every piece by the line a→b (board coords): [left side, right side] */
function cutAll(pieces, a, b) { const L = [], R = []; for (const p of pieces) { const A = [a[0] - p.off[0], a[1] - p.off[1]], B = [b[0] - p.off[0], b[1] - p.off[1]];
    const l = clip(p.poly, A, B, true), r = clip(p.poly, A, B, false); if (l) L.push(piece(l, p.off)); if (r) R.push(piece(r, p.off)); } return [L, R]; }
const DIAG = [[-1, 3.25], [5, 1.75]];                                       // y = 3 − x/4: left of this direction = ABOVE the cut
const aboveCut = (p) => { const c = centroid(p.poly); const x = c[0] + p.off[0], y = c[1] + p.off[1]; return y > 3 - x / 4; };
// ---- all six tricks, computed exactly
const STAGES = []; { let pcs = [piece([[0, 0], [4, 0], [4, 6], [0, 6]])];
  for (let n = 1; n <= 6; n++) { let top, below;
    if (n === 1) [top, below] = cutAll(pcs, DIAG[0], DIAG[1]); else { top = pcs.filter(aboveCut); below = pcs.filter((p) => !aboveCut(p)); }
    const [tL, tR] = cutAll(top, [3, -50], [3, 50]);                         // left of an upward line = x < 3
    const T = 6 - 0.25 * n;
    const [ex, keep] = cutAll(tR.map((p) => shifted(p, [-3, 0.75])), [-50, T], [50, T]);   // left of a rightward line = ABOVE T: the free block
    const after = [...below, ...tL.map((p) => shifted(p, [1, -0.25])), ...keep];
    STAGES.push({ n, before: pcs, top, below, tL, tR, ex, keep, after, T, diag: n === 1 }); pcs = after; } }
console.log("CHOC", STAGES.map((s) => `${s.n}: T=${s.T} extra=${s.ex.map((p) => area(p.poly).toFixed(3))} total=${(s.after.reduce((a, p) => a + area(p.poly), 0) + s.n).toFixed(3)}`).join(" | "));
// ---- meshes
const exOpts = (depth, bev) => ({ depth, bevelEnabled: bev > 0, bevelThickness: bev, bevelSize: bev, bevelOffset: -bev, bevelSegments: 3, curveSegments: 1 });
const shapeOf = (poly) => new THREE.Shape(poly.map(([x, y]) => new THREE.Vector2(x * S, y * S)));
const G_IN = 0.085;                                                         // groove half-width (in squares)
function chocMesh(p) { const hi = { value: 0 }; const gloss = chocMat("gloss", hi), cut = chocMat("cut", hi);
  const G = new THREE.Group(); G.userData = { p, hi };
  const slab = new THREE.Mesh(new THREE.ExtrudeGeometry(shapeOf(p.poly), exOpts(SLAB, 0)), [gloss, cut]); slab.castShadow = slab.receiveShadow = true; G.add(slab);
  const xs = p.poly.map((q) => q[0]), ys = p.poly.map((q) => q[1]);
  for (let i = Math.floor(Math.min(...xs)); i < Math.ceil(Math.max(...xs)); i++) for (let j = Math.floor(Math.min(...ys)); j < Math.ceil(Math.max(...ys)); j++) {
    const cell = [[i + G_IN, j + G_IN], [i + 1 - G_IN, j + G_IN], [i + 1 - G_IN, j + 1 - G_IN], [i + G_IN, j + 1 - G_IN]]; const c = intersect(cell, p.poly.slice()) ;
    if (!c || area(c) < 0.004) continue; const full = area(c) > (1 - 2 * G_IN) ** 2 - 1e-4;
    const pil = new THREE.Mesh(new THREE.ExtrudeGeometry(shapeOf(c), exOpts(full ? 0.0008 : 0.0016, full ? 0.0012 : 0.0008)), [gloss, full ? gloss : cut]);
    pil.position.z = SLAB + (full ? 0.0012 : 0.0008); pil.castShadow = pil.receiveShadow = true; G.add(pil); }
  G.visible = false; BAR.add(G); return G; }
const ensureCCW = (p) => { if (area(p.poly) < 0) p.poly = p.poly.slice().reverse(); return p; };
const mk = (list) => list.map((p) => chocMesh(ensureCCW(p)));
const WHOLE = chocMesh(STAGES[0].before[0]);
const MS = STAGES.map((st) => ({ st, top: mk(st.top), below: mk(st.below), tL: mk(st.tL), tR: mk(st.tR), ex: mk(st.ex), keep: mk(st.keep), after: mk(st.after) }));
const place = (m, x, y, lift = 0, rz = 0) => { m.visible = true; m.position.set(x * S, y * S, lift); m.rotation.set(0, 0, rz); };
const atOff = (m, d = [0, 0], lift = 0) => place(m, m.userData.p.off[0] + d[0], m.userData.p.off[1] + d[1], lift);
const hi = (list, k) => list.forEach((m) => (m.userData.hi.value = k));
// the pile of "free" blocks, right of the bar
const SQ = piece([[0, 0], [1, 0], [1, 1], [0, 1]]);
const PILE = Array.from({ length: 6 }, () => chocMesh(SQ));
const pileXY = (i) => [4.9, 4.9 - i * 1.15];
const showPile = (n) => PILE.forEach((m, i) => { if (i < n) place(m, ...pileXY(i)); });
// gold "quarter" slivers for the explanation
const SLIV = [0, 1, 2, 3].map(() => { const m = chocMesh(piece([[0, 0], [1, 0], [1, 0.25], [0, 0.25]])); m.userData.hi.value = 1; return m; });
// crumbs along a fresh cut
const CRUMB = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.0006, 0), chocMat("cut", { value: 0 }), 160); CRUMB.castShadow = true; CRUMB.frustumCulled = false; BAR.add(CRUMB);
H.reseed(7); const CR = Array.from({ length: 160 }, () => ({ u: H.rnd(), side: H.rnd() > 0.5 ? 1 : -1, d: H.rnd(), s: 0.5 + H.rnd() * 1.6, r: H.rnd() * 6 }));
function crumbs(a, b, k) { const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), dir = V(b[0] - a[0], b[1] - a[1], 0).normalize(), nrm = V(-dir.y, dir.x, 0);
  CR.forEach((c, i) => { const p = V(lerp(a[0], b[0], c.u) * S, lerp(a[1], b[1], c.u) * S, 0); const ok = k > c.u * 0.9 ? 1 : 0; const e = clamp((k - c.u * 0.9) * 3);
    p.addScaledVector(nrm, c.side * (0.0005 + c.d * 0.004 * e)); p.z = lerp(SLAB + PIL, 0.0004, Math.min(1, e * 1.5));
    q.setFromEuler(new THREE.Euler(c.r, c.r * 1.3, c.r * 0.7)); m4.compose(p, q, V(1, 1, 1).multiplyScalar(c.s * ok)); CRUMB.setMatrixAt(i, m4); });
  CRUMB.instanceMatrix.needsUpdate = true; CRUMB.visible = k > 0; }

// =====================================================================================================================
// THE KNIFE — "Chef Knife" by aviola7x7 (Printables #299172, CC0): steel blade, black handle, rivet
// =====================================================================================================================
const buf = async (u, T) => new T(await (await fetch(u)).arrayBuffer());
const part = async (n) => { const [P, N, I] = await Promise.all([buf(`kit/models/chef-knife/${n}_pos.bin`, Float32Array), buf(`kit/models/chef-knife/${n}_nor.bin`, Float32Array), buf(`kit/models/chef-knife/${n}_idx.bin`, Uint32Array)]);
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(P, 3)); g.setAttribute("normal", new THREE.BufferAttribute(N, 3)); g.setIndex(new THREE.BufferAttribute(I, 1)); return g; };
const KNIFE = new THREE.Group(); scene.add(KNIFE);
{ const blade = new THREE.Mesh(await part("blade"), new THREE.MeshPhysicalMaterial({ color: 0xe2e6ea, metalness: 0.45, roughness: 0.3, clearcoat: 0.6, clearcoatRoughness: 0.1 })); const handle = new THREE.Mesh(await part("handle"), new THREE.MeshPhysicalMaterial({ color: 0x18191b, roughness: 0.42, clearcoat: 0.6 }));
  const rivet = new THREE.Mesh(await part("rivet"), metal(0xc0c4c8, 0.2)); [blade, handle, rivet].forEach((m) => { m.castShadow = true; KNIFE.add(m); }); }
const KS = 1.4; KNIFE.scale.setScalar(KS);                                 // blade 28 cm: longer than the bar's diagonal
const EDGE = 0.0205 * KS;                                                  // the edge is 2 cm below the knife's origin
/** the blade lies along the cut a→b (board coords, squares), edge `depth` metres below the chocolate's top; `slide` moves it along the cut (rocking) */
function knife(a, b, depth, slide = 0, tilt = 0) { const pa = BC(a[0], a[1]), pb = BC(b[0], b[1]); const dir = pb.clone().sub(pa).setY(0).normalize(); const mid = pa.clone().lerp(pb, 0.5);
  KNIFE.visible = true; const yTop = SURF + SLAB + PIL; KNIFE.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(dir, V(0, 1, 0), dir.clone().cross(V(0, 1, 0)).negate())); KNIFE.rotateX(tilt);
  KNIFE.position.copy(mid).addScaledVector(dir, -0.11 * KS + slide).setY(yTop + EDGE - depth); }
const DEPTH_THROUGH = SLAB + PIL + 0.0012;                                 // edge just into the mat
/** a knife stroke over [ta, tb] along a→b: comes down, rocks through, lifts away */
function stroke(t, ta, tb, a, b) { const k = prog(t, ta, tb); if (k <= 0 || k >= 1) return 0;
  const down = smooth(clamp(k / 0.45)), up = smooth(clamp((k - 0.75) / 0.25)); const d = lerp(-0.03, DEPTH_THROUGH, down) - up * 0.04;
  knife(a, b, d, lerp(0.015, -0.015, smooth(k)), 0.0); return down; }

// =====================================================================================================================
// HUD + labels
// =====================================================================================================================
const BIG = (id, top) => hudEl(id, `<div style="width:${H.W}px;text-align:center"><div id="${id}n" style="font:900 150px/0.9 D;font-stretch:112%;color:#fff;text-shadow:0 8px 30px rgba(0,0,40,.55)"></div><div id="${id}s" style="font:800 38px D;color:#ffe08a;letter-spacing:.1em;margin-top:10px;text-shadow:0 4px 18px rgba(0,0,40,.7)"></div></div>`, { left: "0px", top: `${top}px` });
BIG("big", 180); BIG("big2", 1420);
const bigShow = (id, t, a, b, n, s, col = "#fff") => { hudShow(id, win(t, a, b, 0.25, 0.3), { transform: `scale(${lerp(1.2, 1, out(prog(t, a, a + 0.35)))})` }); H.$(id + "n").textContent = n; H.$(id + "s").textContent = s; H.$(id + "n").style.color = col; H.$(id + "n").style.fontSize = n.length > 9 ? "96px" : n.length > 6 ? "120px" : "150px"; };
const labTex = (txt, col = "#ffd166") => H.canvasTex(256, 128, (g, w, h) => { g.fillStyle = "rgba(10,14,30,0.78)"; g.beginPath(); g.roundRect(4, 14, w - 8, h - 28, 30); g.fill(); g.fillStyle = col; g.font = "900 76px Arial"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(txt, w / 2, h / 2 + 4); });
const LAB1 = labTex("1"), QTEX = labTex("¼");
const QLAB = [0, 1, 2, 3].map(() => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: labTex("¼"), depthTest: false, transparent: true })); s.scale.set(0.016, 0.008, 1); s.renderOrder = 9; scene.add(s); s.visible = false; return s; });
const ARROW = new THREE.Group(); scene.add(ARROW); ARROW.visible = false;
{ const am = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 1.7, 0.35), toneMapped: false, depthTest: false }); const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.0006, 0.0006, 1, 8), am); shaft.renderOrder = 9; ARROW.add(shaft); ARROW.userData.shaft = shaft;
  const head = new THREE.Mesh(new THREE.ConeGeometry(0.0022, 0.005, 12), am); head.renderOrder = 9; ARROW.add(head); ARROW.userData.head = head; }
const ARROW2 = ARROW.clone(true); scene.add(ARROW2); ARROW2.userData = { shaft: ARROW2.children[0], head: ARROW2.children[1] };
function arrow(from, to, A = ARROW) { const ARROW_ = A; ARROW_.visible = true; const d = to.clone().sub(from), L = d.length(); const q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.clone().normalize());
  A.userData.shaft.scale.y = Math.max(0.0001, L - 0.004); A.userData.shaft.position.copy(from).addScaledVector(d, (L - 0.004) / 2 / L); A.userData.shaft.quaternion.copy(q);
  A.userData.head.position.copy(from).addScaledVector(d, (L - 0.0025) / L); A.userData.head.quaternion.copy(q); }

// =====================================================================================================================
// ONE TRICK, animated exactly as the reference: [diagonal cut] → vertical cut → strip to the left, block slides right
// and down the slope → the poking square is cut off and goes to the pile
// =====================================================================================================================
const K = { d0: 0.02, d1: 0.24, v0: 0.27, v1: 0.43, m0: 0.46, m1: 0.72, s0: 0.75, s1: 0.86, p1: 1.0 };
function trick(i, t, ta, tb, { pile = true } = {}) {
  const M = MS[i], st = M.st, T0 = 6 - 0.25 * i, k = prog(t, ta, tb), at_ = (u) => lerp(ta, tb, u);
  let phase = 0;
  // 1) the diagonal cut (first time only)
  if (st.diag && k < K.d1 + 0.02) { if (k < (K.d0 + K.d1) / 2 + 0.05) { WHOLE.visible = true; place(WHOLE, 0, 0); } else { M.top.forEach((m) => atOff(m, [0, 0.03])); M.below.forEach((m) => atOff(m)); hi(M.below, win(k, 0.18, 0.3, 0.03, 0.04)); }
    stroke(t, at_(K.d0), at_(K.d1), [-1.2, 3.3], [5.2, 1.7]); crumbs([0, 3], [4, 2], prog(k, 0.12, K.d1 + 0.05)); return; }
  hi(M.below, 0);
  // 2) the vertical cut on the top part at x = 3
  if (k < K.m0) { M.below.forEach((m) => atOff(m)); const cut = k > (K.v0 + K.v1) / 2;
    if (!cut) M.top.forEach((m) => atOff(m, [0, st.diag ? 0.03 : 0])); else { M.tL.forEach((m) => atOff(m, [0, st.diag ? 0.03 : 0])); M.tR.forEach((m) => atOff(m, [0.06, st.diag ? 0.03 : 0])); hi(M.tR, win(k, (K.v0 + K.v1) / 2, K.m0 + 0.2, 0.03, 0.06)); }
    stroke(t, at_(K.v0), at_(K.v1), [3, 7.5], [3, 1.2]); crumbs([3, 2.25], [3, T0], prog(k, K.v0 + 0.06, K.v1 + 0.03)); return; }
  // 3) the moves: strip lifts, turns, flies to the left; the block slides one column right, down the slope
  M.below.forEach((m) => atOff(m));
  const s = smooth(prog(k, K.m0, K.m1)), sR = smooth(prog(k, K.m0, K.m1 - 0.04));
  M.tL.forEach((m) => atOff(m, [1 * s, -0.25 * s], 0.0015 * Math.sin(s * Math.PI)));
  if (k < K.s0) { M.tR.forEach((m) => { const p = m.userData.p; place(m, p.off[0] + 0.06 * (1 - sR) - 3 * sR, p.off[1] + 0.75 * sR, 0.045 * Math.sin(sR * Math.PI), 0); m.rotation.y = 0.9 * Math.sin(sR * Math.PI) * 0; m.rotation.x = 0; }); hi(M.tR, (1 - sR) * 0.8); return; }
  // 4) the square that pokes up is cut off → "free" block → the pile
  M.keep.forEach((m) => atOff(m)); hi(M.ex, win(k, K.s0, 1.0, 0.03, 0.05));
  const sn = prog(k, K.s1, K.p1); M.ex.forEach((m) => { const p = m.userData.p; const mn = [Math.min(...p.poly.map((q) => q[0])), Math.min(...p.poly.map((q) => q[1]))];
    const tgt = pileXY(i); const e = smooth(sn); place(m, lerp(p.off[0], tgt[0] - mn[0], e), lerp(p.off[1] + 0.04 * clamp(sn * 8), tgt[1] - mn[1], e), 0.05 * Math.sin(e * Math.PI)); });
  stroke(t, at_(K.s0), at_(K.s1), [-0.8, T0 - 0.25], [1.8, T0 - 0.25]);
  if (pile) showPile(i);
}
const showAfter = (i) => MS[i].after.forEach((m) => atOff(m));

// =====================================================================================================================
// SHOTS
// =====================================================================================================================
H.frame("", async (t) => {
  BAR.children.forEach((c) => { if (c.isGroup) c.visible = false; }); KNIFE.visible = false; CRUMB.visible = false; GHOST.visible = false; TOPLINE.visible = false; ORIGLINE.visible = false;
  QLAB.forEach((q) => (q.visible = false)); ARROW.visible = false; ARROW2.visible = false; SLIV.forEach((m) => (m.visible = false));
  camRange(0.005, 20); H.bloom.strength = 0.15; H.zoom = 1; scene.background = new THREE.Color(0xe8ecf2);
  H.key.color.set(0xfff6ea); H.key.intensity = 2.8; H.key.castShadow = true; H.key.position.set(-0.35, TOP + 1.1, 0.45); H.key.target.position.set(0, TOP, 0);
  { const sc = H.key.shadow.camera; Object.assign(sc, { left: -0.25, right: 0.25, top: 0.25, bottom: -0.25, near: 0.3, far: 3 }); sc.updateProjectionMatrix(); H.key.shadow.mapSize.set(4096, 4096); H.key.shadow.bias = -0.00015; H.key.shadow.normalBias = 0.0006; H.key.shadow.radius = 4; }
  H.hemi.intensity = 0.55; H.hemi.color.set(0xffffff); H.hemi.groundColor.set(0x8796b0); H.envK.value = 0.32;
  const C = BC(2, 3), view = (dx, h, back, fov, tgt = C) => [tgt.clone().add(V(dx, h, back)), tgt.clone(), fov];

  // ---- 1: the first trick, step by step, the way the reference does it
  if (t < at("l2")) {
    const ta = 0.5, tb = end("l1") + 2.8; trick(0, t, ta, tb);
    const k = prog(t, ta, tb);
    if (k < K.m0) move(t, 0, lerp(ta, tb, K.m0), view(0.0, 0.33, 0.13, 40), view(0.0, 0.3, 0.1, 40));
    else move(t, lerp(ta, tb, K.m0), at("l2"), view(0.0, 0.3, 0.1, 40), view(0.0, 0.33, 0.1, 44, BC(3, 3.2)));
    if (k > K.s1) bigShow("big", t, lerp(ta, tb, K.s1), at("l2"), "+1", "FREE BLOCK?", "#ffe08a");
  }
  // ---- 2: one more vertical cut → another block
  else if (t < at("l3")) {
    const ta = at("l2") + 0.1, tb = end("l2") + 2.2; showPile(1); trick(1, t, ta, tb); const k = prog(t, ta, tb);
    move(t, at("l2"), at("l3"), view(0.0, 0.33, 0.1, 44, BC(3, 3.2)), view(0.0, 0.31, 0.09, 44, BC(3, 3.2)));
    if (k > K.s1) bigShow("big", t, lerp(ta, tb, K.s1), at("l3"), "+2", "AND ANOTHER", "#ffe08a");
  }
  // ---- 3: "never runs out": two more, quicker
  else if (t < at("l4")) {
    const ta = at("l3"), tm = (ta + at("l4")) / 2; showPile(2);
    if (t < tm) trick(2, t, ta, tm - 0.05); else { showPile(3); trick(3, t, tm, at("l4") - 0.05); }
    move(t, at("l3"), at("l4"), view(0.0, 0.34, 0.1, 44, BC(3, 3.2)), view(0.0, 0.36, 0.1, 44, BC(3, 3.2)));
    bigShow("big", t, at("l3") + 0.3, at("l4"), t < tm + (at("l4") - tm) * 0.86 ? "+3" : "+4", "CHOCOLATE THAT NEVER ENDS?", "#ffe08a");
  }
  // ---- 4: but the bar is shrinking: the outline of the original bar, the ruler: 15.0 → 14.0 cm
  else if (t < at("l5")) {
    showAfter(3); showPile(4); GHOST.visible = t > at("l4") + 0.3; const T = 5;
    setLine(ORIGLINE, 6, -1.6, 4.2); setLine(TOPLINE, lerp(6, T, ease(prog(t, at("l4") + 0.6, at("l4") + 2.0))), -1.6, 4.2);
    move(t, at("l4"), at("l5"), view(0.0, 0.36, 0.08, 42, BC(1.6, 3.4)), view(0.0, 0.34, 0.07, 42, BC(1.4, 3.6)));
    bigShow("big", t, at("l4") + 0.5, at("l5"), "15.0 → 12.5 cm", "4 BLOCKS \"FREE\" · BAR 2.5 CM SHORTER", "#ff6a4a");
  }
  // ---- 5–8: the maths, on one trick: the slope drops ¼ per column → every column ¼ shorter → 4 × ¼ = 1
  else if (t < at("l9")) {
    const st = MS[0];
    if (t < at("l6")) { // slow replay of the slide: one column across the cut = a quarter block down
      st.below.forEach((m) => atOff(m)); st.keep.forEach((m) => atOff(m)); const s = smooth(prog(t, at("l5") + 0.8, at("l5") + 3.2));
      st.tL.forEach((m) => atOff(m, [1 * s, -0.25 * s])); hi(st.tL, 0.18 * win(t, at("l5") + 0.5, at("l6"), 0.3, 0.3)); st.keep.forEach((m) => atOff(m));
      const zz = SLAB + PIL + 0.004, sa = smooth(prog(t, at("l5") + 0.8, at("l5") + 2.0)), sb = smooth(prog(t, at("l5") + 2.0, at("l5") + 3.2));
      if (sa > 0.02) arrow(BC(0, 3, zz), BC(sa, 3, zz)); if (sb > 0.02) arrow(BC(1, 3, zz), BC(1, 3 - 0.25 * sb, zz), ARROW2);
      QLAB[0].visible = sa > 0.6; QLAB[0].material.map = LAB1; QLAB[0].position.copy(BC(0.5, 3.35, zz + 0.004)); QLAB[1].visible = sb > 0.6; QLAB[1].position.copy(BC(1.45, 2.85, zz + 0.004));
      move(t, at("l5"), at("l6"), view(0.0, 0.19, 0.06, 38, BC(1.3, 3.0)), view(0.0, 0.17, 0.05, 36, BC(1.2, 2.9)));
      bigShow("big", t, at("l5") + 1.0, at("l6"), "1 → , ¼ ↓", "ONE BLOCK ACROSS = ¼ BLOCK DOWN", "#ffe08a"); H.$("bign").textContent = "→1  ↓¼";
    } else if (t < at("l7")) { // every column is a quarter shorter: the gap under the original outline
      showAfter(0); GHOST.visible = true; setLine(ORIGLINE, 6, -1.6, 4.2); setLine(TOPLINE, 5.75, -1.6, 4.2);
      SLIV.forEach((m, i) => { place(m, i, 5.75); m.userData.hi.value = 1; const e = win(t, at("l6") + 0.4 + i * 0.25, 99, 0.3, 0.1); m.visible = e > 0.01; m.scale.set(1, 1, e); });
      QLAB.forEach((q, i) => { q.visible = t > at("l6") + 0.6 + i * 0.25; q.material.map = QTEX; q.scale.set(0.014, 0.007, 1); q.position.copy(BC(i + 0.5, 6.55, SLAB + PIL + 0.01)); });
      move(t, at("l6"), at("l7"), view(0.0, 0.33, 0.08, 42, BC(1.9, 4.2)), view(0.0, 0.31, 0.08, 42, BC(1.9, 4.3)));
      bigShow("big", t, at("l6") + 0.5, at("l7"), "−¼", "EVERY COLUMN", "#ff6a4a");
    } else if (t < at("l8")) { // stack the four quarters: exactly one block — the same size as the "free" one
      showAfter(0); GHOST.visible = true; setLine(ORIGLINE, 6, -1.6, 4.2);
      SLIV.forEach((m, i) => { const e = ease(prog(t, at("l7") + 0.3 + i * 0.35, at("l7") + 1.5 + i * 0.35)); const to = [4.9, 6.2 + i * 0.25];
        place(m, lerp(i, to[0], e), lerp(5.75, to[1], e), 0.03 * Math.sin(e * Math.PI)); m.scale.set(1, 1, 1); });
      const fb = PILE[0]; place(fb, 4.9, 4.85); fb.userData.hi.value = win(t, fr("l7", 0.7), at("l8"), 0.2, 0.2) * 0.5;
      move(t, at("l7"), at("l8"), view(0.0, 0.34, 0.08, 44, BC(3.6, 4.6)), view(0.0, 0.33, 0.08, 44, BC(3.8, 4.8)));
      bigShow("big", t, fr("l7", 0.45), at("l8"), "4 × ¼ = 1", "THE \"FREE\" BLOCK", "#ffe08a");
    } else { // the free block was shaved off the bar: area 24 = 23 + 1
      showAfter(0); GHOST.visible = true; setLine(ORIGLINE, 6, -1.6, 4.2); setLine(TOPLINE, 5.75, -1.6, 4.2); place(PILE[0], 4.9, 4.85); PILE[0].userData.hi.value = 0;
      SLIV.forEach((m, i) => { place(m, 4.9, 6.2 + i * 0.25, 0.0002); m.visible = t < at("l8") + 0.6; });
      move(t, at("l8"), at("l9"), view(0.0, 0.37, 0.08, 44, BC(2.6, 3.8)), view(0.0, 0.36, 0.08, 44, BC(2.6, 3.8)));
      bigShow("big", t, at("l8") + 0.2, at("l9"), "24 = 23 + 1", "NOTHING IS FREE", "#ffe08a"); bigShow("big2", t, at("l8") + 0.8, at("l9"), "−6 mm", "15.0 → 14.4 CM", "#ff6a4a");
    }
  }
  // ---- 9: keep going: the bar keeps shrinking (tricks 2–6, fast), the red line slides down the ruler
  else {
    const ta = at("l9"), tb = at("end") - 0.2, n = 5, d = (tb - ta) / n;
    const i = Math.min(n - 1, Math.floor((t - ta) / d)); showPile(1 + i);
    if (t < tb) trick(1 + i, t, ta + i * d, ta + (i + 1) * d - 0.02); else { showAfter(5); showPile(6); }
    GHOST.visible = true; setLine(ORIGLINE, 6, -1.6, 4.2); setLine(TOPLINE, 6 - 0.25 * (t < tb ? 1 + i + (prog(t, ta + i * d, ta + (i + 1) * d) > K.m1 ? 1 : 0) : 6), -1.6, 4.2);
    move(t, ta, at("end") + 2, view(0.0, 0.37, 0.1, 44, BC(2.6, 3.2)), view(0.0, 0.4, 0.1, 46, BC(2.6, 3.2)));
    const cm = (15 - 0.625 * (t < tb ? 1 + i : 6)).toFixed(1); bigShow("big", t, ta + 0.2, at("end"), `${cm} cm`, "AND STILL SHRINKING", "#ff6a4a");
  }
});
await H.ready();
