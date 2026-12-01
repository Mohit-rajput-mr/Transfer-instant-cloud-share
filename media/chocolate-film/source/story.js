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
  g.fillStyle = "#1f6b45"; g.fillRect(0, 0, w, h);
  for (let k = 0; k < 900; k++) { g.strokeStyle = `rgba(${Math.random() < 0.5 ? "255,255,255" : "0,30,15"},${0.04 + Math.random() * 0.06})`; g.lineWidth = 1 + Math.random() * 1.5; const x = Math.random() * w, y = Math.random() * h, a = Math.random() * Math.PI, L = 20 + Math.random() * 260; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * L, y + Math.sin(a) * L); g.stroke(); }
  const px = w / 60; for (let i = 0; i <= 60; i++) { g.strokeStyle = i % 5 ? "rgba(235,245,225,0.30)" : "rgba(255,236,150,0.62)"; g.lineWidth = i % 5 ? 2 : 4; g.beginPath(); g.moveTo(i * px, 0); g.lineTo(i * px, h); g.stroke(); }
  for (let j = 0; j <= 45; j++) { g.strokeStyle = j % 5 ? "rgba(235,245,225,0.30)" : "rgba(255,236,150,0.62)"; g.lineWidth = j % 5 ? 2 : 4; g.beginPath(); g.moveTo(0, j * px); g.lineTo(w, j * px); g.stroke(); }
  g.fillStyle = "rgba(255,255,255,0.75)"; g.font = "bold 30px Arial"; for (let i = 5; i < 60; i += 5) { g.fillText(String(i), i * px + 6, 34); g.fillText(String(i), i * px + 6, h - 12); }
  const im = g.getImageData(0, 0, w, h); for (let k = 0; k < im.data.length; k += 4) { const n = (Math.random() - 0.5) * 10; im.data[k] += n; im.data[k + 1] += n; im.data[k + 2] += n; } g.putImageData(im, 0, 0); });
const MAT = new THREE.Mesh(new RoundedBoxGeometry(0.6, 0.003, 0.45, 2, 0.001), [new THREE.MeshStandardMaterial({ color: 0x17553a, roughness: 0.7 }), new THREE.MeshStandardMaterial({ color: 0x17553a, roughness: 0.7 }),
  new THREE.MeshPhysicalMaterial({ map: matTex, roughness: 0.62, sheen: 0.3, sheenColor: new THREE.Color(0x9fd8b0) }), new THREE.MeshStandardMaterial({ color: 0x17553a }), new THREE.MeshStandardMaterial({ color: 0x17553a }), new THREE.MeshStandardMaterial({ color: 0x17553a })]);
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
    ? { color: 0x3a1a0c, roughness: 0.24, metalness: 0, clearcoat: 0.85, clearcoatRoughness: 0.14, sheen: 0.0 }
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
{ const blade = new THREE.Mesh(await part("blade"), new THREE.MeshPhysicalMaterial({ color: 0xe8ecf0, metalness: 0.6, roughness: 0.26, clearcoat: 0.6, clearcoatRoughness: 0.1 })); const handle = new THREE.Mesh(await part("handle"), new THREE.MeshPhysicalMaterial({ color: 0x18191b, roughness: 0.42, clearcoat: 0.6 }));
  const rivet = new THREE.Mesh(await part("rivet"), metal(0xc0c4c8, 0.2)); [blade, handle, rivet].forEach((m) => { m.castShadow = true; KNIFE.add(m); }); }
const KS = 1.4; KNIFE.scale.setScalar(KS);                                 // blade 28 cm: longer than the bar's diagonal
const EDGE = 0.0205 * KS;                                                  // the edge is 2 cm below the knife's origin
/** the blade lies along the cut a→b (board coords, squares), edge `depth` metres below the chocolate's top; `slide` moves it along the cut (rocking) */
function knife(a, b, depth, slide = 0, tilt = 0) { const pa = BC(a[0], a[1]), pb = BC(b[0], b[1]); const dir = pb.clone().sub(pa).setY(0).normalize(); const mid = pa.clone().lerp(pb, 0.5);
  KNIFE.visible = true; const yTop = SURF + SLAB + PIL; KNIFE.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(dir, V(0, 1, 0), dir.clone().cross(V(0, 1, 0)))); KNIFE.rotateZ(tilt);
  KNIFE.position.copy(mid).addScaledVector(dir, -0.11 * KS + slide).setY(yTop + EDGE - depth); }
const DEPTH_THROUGH = SLAB + PIL + 0.0012;                                 // edge just into the mat
/** a knife stroke over [ta, tb] along a→b: comes down, rocks through, lifts away */
const blur = (n = 4) => { H.trail.enabled = true; H.trailSteps = n; };
function stroke(t, ta, tb, a, b) { const k = prog(t, ta, tb); if (k <= 0 || k >= 1) return 0; blur(3);
  const down = smooth(clamp(k / 0.45)), up = smooth(clamp((k - 0.75) / 0.25)); const d = lerp(-0.03, DEPTH_THROUGH, down) - up * 0.04;
  knife(a, b, d, lerp(0.02, -0.02, smooth(k)), 0.06 * Math.sin(k * Math.PI * 2.2) * (1 - up)); return down; }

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
const Kt = (ta, tb) => Object.fromEntries(Object.entries(K).map(([k, v]) => [k, lerp(ta, tb, v)]));
/** trick i at time t; P = absolute phase times {d0,d1 (diagonal), v0,v1 (vertical cut), m0,m1 (moves), s0,s1 (snap), p1 (to the pile)} */
function trick(i, t, P, { pile = true } = {}) {
  const M = MS[i], st = M.st, T0 = 6 - 0.25 * i;
  if (st.diag && t < P.d1 + 0.05) { if (t < (P.d0 + P.d1) / 2 + 0.1) { place(WHOLE, 0, 0); } else { M.top.forEach((m) => atOff(m, [0, 0.03])); M.below.forEach((m) => atOff(m)); hi(M.below, win(t, (P.d0 + P.d1) / 2 + 0.1, P.d1 + 0.6, 0.15, 0.3)); }
    stroke(t, P.d0, P.d1, [-1.2, 3.3], [5.2, 1.7]); crumbs([0, 3], [4, 2], prog(t, P.d0 + (P.d1 - P.d0) * 0.4, P.d1)); return "diag"; }
  hi(M.below, st.diag ? win(t, P.d1, P.v0 + 0.3, 0.05, 0.3) : 0);
  if (t < P.m0) { M.below.forEach((m) => atOff(m)); const cut = t > (P.v0 + P.v1) / 2;
    if (!cut) M.top.forEach((m) => atOff(m, [0, st.diag ? 0.03 : 0])); else { M.tL.forEach((m) => atOff(m, [0, st.diag ? 0.03 : 0])); M.tR.forEach((m) => atOff(m, [0.07, st.diag ? 0.03 : 0])); hi(M.tR, win(t, (P.v0 + P.v1) / 2, P.m0 + 0.6, 0.15, 0.3)); }
    stroke(t, P.v0, P.v1, [3, 7.5], [3, 1.2]); crumbs([3, 2.25], [3, T0], prog(t, P.v0 + (P.v1 - P.v0) * 0.4, P.v1)); return "vert"; }
  M.below.forEach((m) => atOff(m));
  const s = smooth(prog(t, P.m0, P.m1)), sR = smooth(prog(t, P.m0, P.m1 - (P.m1 - P.m0) * 0.12));
  if (t > P.m0 && t < P.m1) blur(4);
  M.tL.forEach((m) => atOff(m, [1 * s, -0.25 * s], 0.0015 * Math.sin(s * Math.PI)));
  if (t < P.s0) { M.tR.forEach((m) => { const p = m.userData.p; place(m, p.off[0] + 0.07 * (1 - sR) - 3 * sR, p.off[1] + 0.75 * sR, 0.045 * Math.sin(sR * Math.PI), 0); }); hi(M.tR, (1 - sR) * 0.8); return "move"; }
  M.keep.forEach((m) => atOff(m)); hi(M.ex, win(t, P.s0, P.p1 + 0.6, 0.12, 0.4));
  const sn = prog(t, P.s1, P.p1); if (sn > 0 && sn < 1) blur(4); M.ex.forEach((m) => { const p = m.userData.p; const mn = [Math.min(...p.poly.map((q) => q[0])), Math.min(...p.poly.map((q) => q[1]))];
    const tgt = pileXY(i); const e = smooth(sn); place(m, lerp(p.off[0], tgt[0] - mn[0], e), lerp(p.off[1] + 0.04 * clamp(sn * 8), tgt[1] - mn[1], e), 0.05 * Math.sin(e * Math.PI)); });
  stroke(t, P.s0, P.s1, [-0.8, T0 - 0.25], [1.8, T0 - 0.25]);
  if (pile) showPile(i); return "snap";
}
const showAfter = (i) => MS[i].after.forEach((m) => atOff(m));
const NUMT = Array.from({ length: 10 }, (_, i) => labTex(String(i + 1), "#ffffff"));
const NUMS = Array.from({ length: 10 }, () => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: NUMT[0], depthTest: false, transparent: true })); s.scale.set(0.012, 0.006, 1); s.renderOrder = 9; scene.add(s); s.visible = false; return s; });
function dof(focusPoint, ap = 0.00045) { H.bokeh.enabled = true; const d = H.cam.position.distanceTo(focusPoint); H.bokeh.uniforms.focus.value = d; H.bokeh.uniforms.aperture.value = ap; H.bokeh.uniforms.maxblur.value = 0.006; }

// =====================================================================================================================
// SHOTS
// =====================================================================================================================
H.frame("", async (t) => {
  BAR.children.forEach((c) => { if (c.isGroup) c.visible = false; }); KNIFE.visible = false; CRUMB.visible = false; GHOST.visible = false; TOPLINE.visible = false; ORIGLINE.visible = false;
  QLAB.forEach((q) => (q.visible = false)); ARROW.visible = false; ARROW2.visible = false; SLIV.forEach((m) => (m.visible = false));
  camRange(0.005, 20); H.bloom.strength = 0.15; H.zoom = 1; scene.background = new THREE.Color(0xe8ecf2);
  H.key.color.set(0xfff6ea); H.key.intensity = 2.8; H.key.castShadow = true; H.key.position.set(-0.35, TOP + 1.1, 0.45); H.key.target.position.set(0, TOP, 0);
  { const sc = H.key.shadow.camera; Object.assign(sc, { left: -0.25, right: 0.25, top: 0.25, bottom: -0.25, near: 0.3, far: 3 }); sc.updateProjectionMatrix(); H.key.shadow.mapSize.set(4096, 4096); H.key.shadow.bias = -0.00015; H.key.shadow.normalBias = 0.0006; H.key.shadow.radius = 4; }
  H.hemi.intensity = 0.55; H.hemi.color.set(0xffffff); H.hemi.groundColor.set(0x8796b0); H.envK.value = 0.32; H.trail.uniforms.damp.value = 0.55;
  const C = BC(2, 3), view = (dx, h, back, fov, tgt = C) => [tgt.clone().add(V(dx, h, back)), tgt.clone(), fov];

  NUMS.forEach((n) => (n.visible = false)); const zz = SLAB + PIL + 0.004;
  const T1 = { d0: at("l2") + 0.5, d1: at("l2") + 2.4, v0: at("l3") + 0.3, v1: at("l3") + 1.9, m0: at("l4") + 0.1, m1: at("l4") + 2.0, s0: at("l4") + 2.2, s1: at("l4") + 3.0, p1: at("l4") + 3.8 };
  const top = (h = 0.34, tgt = C, fov = 40) => [tgt.clone().add(V(0, h, 0.11)), tgt.clone(), fov];   // near top-down: the knife reads along the cut
  // ---- 1: the bar — count it: 4 × 6 = 24
  if (t < at("l2")) { place(WHOLE, 0, 0);
    for (let c = 0; c < 4; c++) { const n = NUMS[c]; n.visible = t > at("l1") + 0.4 + c * 0.18; n.material.map = NUMT[c]; n.position.copy(BC(c + 0.5, 6.45, zz)); }
    for (let r = 0; r < 6; r++) { const n = NUMS[4 + r]; n.visible = t > fr("l1", 0.45) + r * 0.14; n.material.map = NUMT[r]; n.position.copy(BC(4.5, 5.5 - r, zz)); }
    move(t, 0, at("l2"), [C.clone().add(V(0.05, 0.22, 0.2)), C.clone(), 40], top(0.36), 0.25); if (t < fr("l1", 0.5)) dof(C, 0.0005);
    bigShow("big", t, fr("l1", 0.6), at("l2"), "4 × 6 = 24", "BLOCKS", "#ffffff"); }
  // ---- 2–4: the first trick, one step per line (as the reference)
  else if (t < at("l5")) { const ph = trick(0, t, T1);
    if (t < at("l3")) { move(t, at("l2"), at("l3"), top(0.36), top(0.33, BC(2, 2.8)), 0.25);
      if (t > T1.d1 + 0.2) { arrow(BC(4.25, 3, zz), BC(4.25, 2, zz)); NUMS[0].visible = true; NUMS[0].material.map = NUMT[0]; NUMS[0].position.copy(BC(4.75, 2.5, zz)); }
      bigShow("big", t, T1.d1 + 0.1, at("l3"), "↘ 1 block", "THE CUT DROPS ONE BLOCK", "#ffe08a"); }
    else if (t < at("l4")) move(t, at("l3"), at("l4"), top(0.33, BC(2, 2.8)), top(0.32, BC(2.4, 3.6)), 0.25);
    else { move(t, at("l4"), at("l5"), top(0.32, BC(2.4, 3.6)), top(0.36, BC(2.8, 3.4)), 0.25);
      if (t > T1.s1) bigShow("big", t, T1.s1, at("l5"), "+1", "FREE BLOCK?", "#ffe08a"); } }
  // ---- 5: again → +2
  else if (t < at("l6")) { showPile(1); const P = Kt(at("l5") - 0.2, at("l6") - 0.3); trick(1, t, P);
    move(t, at("l5"), at("l6"), top(0.36, BC(2.8, 3.4)), top(0.35, BC(2.8, 3.4)), 0.25);
    if (t > P.s1) bigShow("big", t, P.s1, at("l6"), "+2", "ANOTHER ONE", "#ffe08a"); }
  // ---- 6: "never runs out": two more
  else if (t < at("l7")) { const tm = (at("l6") + at("l7")) / 2; showPile(2);
    const P = t < tm ? Kt(at("l6"), tm - 0.05) : Kt(tm, at("l7") - 0.05); if (t >= tm) showPile(3); trick(t < tm ? 2 : 3, t, P);
    move(t, at("l6"), at("l7"), top(0.36, BC(2.8, 3.4)), top(0.38, BC(2.8, 3.4)), 0.25);
    bigShow("big", t, at("l6") + 0.2, at("l7"), t < tm || t < P.s1 ? (t < tm ? "+3" : "+3") : "+4", "NEVER RUNS OUT?", "#ffe08a"); }
  // ---- 7: the ruler: 15.0 → 12.5 cm
  else if (t < at("l8")) { showAfter(3); showPile(4); GHOST.visible = t > at("l7") + 0.3;
    setLine(ORIGLINE, 6, -1.6, 4.2); setLine(TOPLINE, lerp(6, 5, ease(prog(t, at("l7") + 0.6, at("l7") + 2.0))), -1.6, 4.2);
    move(t, at("l7"), at("l8"), [BC(1.2, 3.6).add(V(0, 0.33, 0.07)), BC(1.2, 3.6), 42], [BC(0.6, 4.4).add(V(0, 0.2, 0.05)), BC(0.6, 4.6), 40], 0.25); dof(BC(-1, 5.4), 0.0003);
    bigShow("big", t, at("l7") + 0.5, at("l8"), "15.0 → 12.5 cm", "THE BAR IS SHRINKING", "#ff6a4a"); }
  // ---- 8: why — the slope: one block across = a quarter block down (slow replay with the slope triangle)
  else if (t < at("l9")) { const st = MS[0];
    st.below.forEach((m) => atOff(m)); st.keep.forEach((m) => atOff(m)); const s = smooth(prog(t, fr("l8", 0.35), fr("l8", 0.95)));
    st.tL.forEach((m) => atOff(m, [1 * s, -0.25 * s])); hi(st.tL, 0.18 * win(t, at("l8") + 0.5, at("l9"), 0.3, 0.3));
    const sa = smooth(prog(t, fr("l8", 0.35), fr("l8", 0.65))), sb = smooth(prog(t, fr("l8", 0.65), fr("l8", 0.95)));
    if (sa > 0.02) arrow(BC(0, 3, zz), BC(sa, 3, zz)); if (sb > 0.02) arrow(BC(1, 3, zz), BC(1, 3 - 0.25 * sb, zz), ARROW2);
    QLAB[0].visible = sa > 0.6; QLAB[0].material.map = LAB1; QLAB[0].scale.set(0.016, 0.008, 1); QLAB[0].position.copy(BC(0.5, 3.35, zz + 0.004)); QLAB[1].visible = sb > 0.6; QLAB[1].material.map = QTEX; QLAB[1].scale.set(0.016, 0.008, 1); QLAB[1].position.copy(BC(1.45, 2.85, zz + 0.004));
    move(t, at("l8"), at("l9"), [BC(1.3, 3.0).add(V(0, 0.19, 0.06)), BC(1.3, 3.0), 38], [BC(1.2, 2.9).add(V(0, 0.17, 0.05)), BC(1.2, 2.9), 36], 0.25); dof(BC(1, 3, zz), 0.0004);
    bigShow("big", t, fr("l8", 0.35), at("l9"), "→1  ↓¼", "ONE ACROSS = ¼ DOWN", "#ffe08a"); }
  // ---- 9: every column a quarter shorter
  else if (t < at("l10")) { showAfter(0); GHOST.visible = true; setLine(ORIGLINE, 6, -1.6, 4.2); setLine(TOPLINE, 5.75, -1.6, 4.2);
    SLIV.forEach((m, i) => { place(m, i, 5.75); m.userData.hi.value = 1; const e = win(t, at("l9") + 0.4 + i * 0.3, 99, 0.3, 0.1); m.visible = e > 0.01; m.scale.set(1, 1, Math.max(0.001, e)); });
    QLAB.forEach((q, i) => { q.visible = t > at("l9") + 0.6 + i * 0.3; q.material.map = QTEX; q.scale.set(0.014, 0.007, 1); q.position.copy(BC(i + 0.5, 6.55, zz)); });
    move(t, at("l9"), at("l10"), [BC(1.9, 4.2).add(V(0, 0.33, 0.08)), BC(1.9, 4.2), 42], [BC(1.9, 4.3).add(V(0, 0.31, 0.08)), BC(1.9, 4.3), 42], 0.25);
    bigShow("big", t, at("l9") + 0.5, at("l10"), "−¼", "EVERY COLUMN", "#ff6a4a"); }
  // ---- 10: four quarters → one block = the free block
  else if (t < at("l11")) { showAfter(0); GHOST.visible = true; setLine(ORIGLINE, 6, -1.6, 4.2);
    SLIV.forEach((m, i) => { const e = ease(prog(t, at("l10") + 0.3 + i * 0.35, at("l10") + 1.5 + i * 0.35)); const to = [4.9, 6.2 + i * 0.25]; place(m, lerp(i, to[0], e), lerp(5.75, to[1], e), 0.03 * Math.sin(e * Math.PI)); m.scale.set(1, 1, 1); });
    const fb = PILE[0]; place(fb, 4.9, 4.85); fb.userData.hi.value = win(t, fr("l10", 0.65), at("l11"), 0.2, 0.2) * 0.5;
    move(t, at("l10"), at("l11"), [BC(2.9, 4.4).add(V(0, 0.36, 0.1)), BC(2.9, 4.4), 44], [BC(3.1, 4.6).add(V(0, 0.33, 0.1)), BC(3.2, 4.7), 44], 0.25);
    bigShow("big", t, fr("l10", 0.4), at("l11"), "4 × ¼ = 1", "THE \"FREE\" BLOCK", "#ffe08a"); }
  // ---- 11: nothing was free — keep going, the bar keeps shrinking
  else { const ta = at("l11") + 1.4, tb = at("end") - 0.2, n = 5, d = (tb - ta) / n;
    if (t < ta) { showAfter(0); showPile(1); GHOST.visible = true; setLine(ORIGLINE, 6, -1.6, 4.2); setLine(TOPLINE, 5.75, -1.6, 4.2); bigShow("big", t, at("l11"), ta + 0.2, "24 = 23 + 1", "NOTHING WAS FREE", "#ffe08a"); }
    else { const i = Math.min(n - 1, Math.floor((t - ta) / d)); showPile(1 + i); const P = Kt(ta + i * d, ta + (i + 1) * d - 0.02);
      if (t < tb) trick(1 + i, t, P); else { showAfter(5); showPile(6); }
      GHOST.visible = true; setLine(ORIGLINE, 6, -1.6, 4.2); setLine(TOPLINE, 6 - 0.25 * (t < tb ? 1 + i + (t > P.m1 ? 1 : 0) : 6), -1.6, 4.2);
      const cm = (15 - 0.625 * (t < tb ? 1 + i + (t > P.m1 ? 1 : 0) : 6)).toFixed(1); bigShow("big", t, ta, at("end"), `${cm} cm`, "AND STILL SHRINKING", "#ff6a4a"); }
    move(t, at("l11"), at("end") + 2, top(0.38, BC(2.6, 3.4), 44), top(0.41, BC(2.6, 3.2), 46), 0.25); }
});
await H.ready();
