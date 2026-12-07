// Shared look for "How does sand think?": textures (die shot, wafer), materials (silicon, iridescent wafer, hot melt),
// sunset sky, and small helpers. Every act builds into its own group; story.js shows one group at a time.
import { THREE, H } from "./kit/hd.js";
import { mergeVertices } from "./kit/lib/jsm/utils/BufferGeometryUtils.js";
const { V, lerp, clamp } = H;
export const texL = new THREE.TextureLoader();
export const tex = (u, srgb = false, rep = 1) => { const t = texL.load(u); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep, rep); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
export const G = (name) => { const g = new THREE.Group(); g.name = name; g.visible = false; H.scene.add(g); return g; };
export const C = { amber: "#ffb347", gold: 0xffb347, blue: 0x5aa9ff, cyan: 0x6fe3ff, ink: "#eaf2ff" };

// seeded random for textures (independent of the per-frame H.rnd)
export function R(seed = 1) { let s = seed >>> 0 || 1; return () => ((s = (s * 16807) % 2147483647) / 2147483647); }

// ---------------------------------------------------------------- the die (a believable phone SoC floorplan)
// 2 performance cores, 4 efficiency cores, big shared cache (SRAM), GPU of repeated tiles, neural engine, I/O ring with
// bond pads, seal ring. Painted like a real die photo: logic = fine coloured speckle, SRAM = orderly grids, routing = lines.
export const DIE = (() => {
  const S = 4096, rnd = R(77);
  const blocks = [];       // {name, x, y, w, h, kind} in 0..1 die units — used for the zoom targets and the cycle path
  const add = (name, x, y, w, h, kind) => { const b = { name, x, y, w, h, kind }; blocks.push(b); return b; };
  add("P-core 1", 0.08, 0.08, 0.27, 0.22, "logic"); add("P-core 2", 0.08, 0.32, 0.27, 0.22, "logic");
  add("L2 cache", 0.36, 0.08, 0.2, 0.46, "sram");
  for (let i = 0; i < 4; i++) add("E-core " + (i + 1), 0.58 + (i % 2) * 0.105, 0.08 + Math.floor(i / 2) * 0.115, 0.1, 0.11, "logic");
  add("E cache", 0.58, 0.315, 0.205, 0.08, "sram");
  add("GPU", 0.08, 0.57, 0.48, 0.25, "gpu");
  add("Neural engine", 0.58, 0.42, 0.205, 0.2, "npu");
  add("System cache", 0.8, 0.08, 0.12, 0.54, "sram");
  add("Memory controller", 0.58, 0.64, 0.34, 0.08, "io");
  add("Media / ISP", 0.58, 0.74, 0.34, 0.08, "logic");
  add("Display", 0.08, 0.84, 0.84, 0.08, "io");
  const tx = H.canvasTex(S, S, (g, w, h) => {
    g.fillStyle = "#0c1a24"; g.fillRect(0, 0, w, h);
    // background routing: dense faint horizontal/vertical metal lines everywhere
    for (let i = 0; i < 9000; i++) { const hz = rnd() < 0.5; g.strokeStyle = `rgba(${90 + rnd() * 60},${120 + rnd() * 60},${150 + rnd() * 60},${0.04 + rnd() * 0.07})`; g.lineWidth = 1 + rnd() * 1.5; const x = rnd() * w, y = rnd() * h, l = 20 + rnd() * 220; g.beginPath(); g.moveTo(x, y); g.lineTo(hz ? x + l : x, hz ? y : y + l); g.stroke(); }
    const px = (b) => [b.x * w, b.y * h, b.w * w, b.h * h];
    for (const b of blocks) {
      const [x, y, bw, bh] = px(b);
      if (b.kind === "sram") {         // banks of bit-cell arrays with a spine of decoders: very regular
        g.fillStyle = "#132a3a"; g.fillRect(x, y, bw, bh);
        const nb = Math.max(2, Math.round(bh / 120)), na = Math.max(1, Math.round(bw / 160));
        for (let i = 0; i < na; i++) for (let j = 0; j < nb; j++) {
          const ax = x + 6 + i * (bw - 12) / na, ay = y + 6 + j * (bh - 12) / nb, aw = (bw - 12) / na - 10, ah = (bh - 12) / nb - 10;
          const gr = g.createLinearGradient(ax, ay, ax + aw, ay + ah); gr.addColorStop(0, "#c09a4a"); gr.addColorStop(0.5, "#e2c070"); gr.addColorStop(1, "#a8823a");
          g.fillStyle = gr; g.fillRect(ax, ay, aw, ah);
          g.fillStyle = "rgba(40,30,10,0.35)"; for (let k = 0; k < ah; k += 4) g.fillRect(ax, ay + k, aw, 1.5);
          g.fillStyle = "rgba(255,240,200,0.18)"; for (let k = 0; k < aw; k += 6) g.fillRect(ax + k, ay, 1, ah);
          g.fillStyle = "#3a5a74"; g.fillRect(ax + aw / 2 - 3, ay, 6, ah);
        }
      } else if (b.kind === "gpu") {   // repeated shader cores
        g.fillStyle = "#1c1630"; g.fillRect(x, y, bw, bh);
        const nx = 8, ny = 3;
        for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
          const cx = x + 8 + i * (bw - 16) / nx, cy = y + 8 + j * (bh - 16) / ny, cw = (bw - 16) / nx - 8, ch = (bh - 16) / ny - 8;
          speckle(g, cx, cy, cw, ch, rnd, [[120, 80, 200], [70, 150, 160], [170, 110, 220]], 0.9);
          g.fillStyle = "rgba(220,190,110,0.85)"; g.fillRect(cx + cw * 0.08, cy + ch * 0.6, cw * 0.84, ch * 0.3);
          g.fillStyle = "rgba(60,40,10,0.35)"; for (let k = 0; k < ch * 0.3; k += 4) g.fillRect(cx + cw * 0.08, cy + ch * 0.6 + k, cw * 0.84, 1.5);
        }
      } else if (b.kind === "npu") {   // a grid of MAC arrays
        g.fillStyle = "#14262a"; g.fillRect(x, y, bw, bh);
        for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) speckle(g, x + 6 + i * bw / 4, y + 6 + j * bh / 4, bw / 4 - 12, bh / 4 - 12, rnd, [[60, 170, 140], [90, 200, 120], [40, 120, 150]], 1);
      } else if (b.kind === "io") {
        g.fillStyle = "#1a2433"; g.fillRect(x, y, bw, bh);
        for (let k = 0; k < bw; k += 26) { g.fillStyle = `rgba(200,170,100,${0.4 + rnd() * 0.4})`; g.fillRect(x + k, y + 6, 14, bh - 12); }
      } else {                         // logic: standard-cell sea, coloured speckle, with clusters and a few hard macros
        speckle(g, x, y, bw, bh, rnd, [[110, 70, 170], [60, 140, 120], [150, 100, 190], [80, 120, 170]], 1);
        for (let k = 0; k < 5; k++) { const mx = x + rnd() * bw * 0.8, my = y + rnd() * bh * 0.8, mw = bw * (0.08 + rnd() * 0.12), mh = bh * (0.08 + rnd() * 0.12);
          g.fillStyle = "#c8a458"; g.fillRect(mx, my, mw, mh); g.fillStyle = "rgba(50,35,10,0.4)"; for (let q = 0; q < mh; q += 4) g.fillRect(mx, my + q, mw, 1.5); }
      }
      g.strokeStyle = "rgba(160,200,230,0.35)"; g.lineWidth = 3; g.strokeRect(x, y, bw, bh);
    }
    // I/O ring: bond pads all round, then the seal ring
    for (let k = 0.04; k < 0.96; k += 0.012) for (const [ax, ay] of [[k, 0.02], [k, 0.965], [0.02, k], [0.965, k]]) { g.fillStyle = "#d9c08a"; g.fillRect(ax * w, ay * h, 0.008 * w, 0.012 * h); }
    g.strokeStyle = "#7d8fa0"; g.lineWidth = 10; g.strokeRect(14, 14, w - 28, h - 28); g.strokeStyle = "#3d4c5a"; g.lineWidth = 4; g.strokeRect(34, 34, w - 68, h - 68);
  });
  return { tex: tx, blocks, get: (n) => blocks.find((b) => b.name === n) };
})();
function speckle(g, x, y, w, h, rnd, pal, a) {
  // standard-cell logic as it looks in a die photo: fine horizontal rows of cells (1.5 px rows), lengths and tints varying,
  // denser/lighter in clusters (placement density), so it stays structured instead of turning into TV noise when magnified
  const n2 = noise3(Math.floor(rnd() * 1000));
  const base = pal[0]; g.fillStyle = `rgb(${base[0] * 0.35 | 0},${base[1] * 0.35 | 0},${base[2] * 0.45 | 0})`; g.fillRect(x, y, w, h);
  for (let yy = y; yy < y + h; yy += 2.2) {
    let xx = x + rnd() * 4;
    while (xx < x + w) {
      const L = 2 + rnd() * 14, d = 0.5 + 0.5 * n2((xx - x) / 120, (yy - y) / 120, 0.3) + (rnd() - 0.5) * 0.25;
      const c = pal[Math.floor(rnd() * pal.length)], l = 0.45 + d * 0.75;
      if (rnd() < 0.15 + d * 0.8) { g.fillStyle = `rgba(${Math.min(255, c[0] * l) | 0},${Math.min(255, c[1] * l) | 0},${Math.min(255, c[2] * l) | 0},${a})`; g.fillRect(xx, yy, L, 1.6); }
      xx += L + 0.6;
    }
  }
  // vertical routing channels and a few power straps
  for (let k = 0; k < 6; k++) { const cx = x + rnd() * w; g.fillStyle = "rgba(10,14,22,0.55)"; g.fillRect(cx, y, 3 + rnd() * 5, h); }
  for (let k = 0; k < 4; k++) { const cy = y + rnd() * h; g.fillStyle = "rgba(200,170,110,0.35)"; g.fillRect(x, cy, w, 2); }
}

// ---------------------------------------------------------------- materials
/** polished silicon: a bright, slightly blue-grey mirror */
export const siliconMat = (o = {}) => new THREE.MeshPhysicalMaterial({ color: 0x9aa3ad, metalness: 1, roughness: 0.12, clearcoat: 0.4, clearcoatRoughness: 0.08, ...o });
/** patterned wafer / die: the pattern texture, a mirror base and thin-film interference that shifts colour with the view
 * angle (real wafers flash rainbow because each layer is a fraction of a wavelength thick) */
export function irisMat(map, o = {}) {
  const m = new THREE.MeshPhysicalMaterial({ map, metalness: 0.65, roughness: 0.22, iridescence: 1, iridescenceIOR: 1.8, iridescenceThicknessRange: [180, 820], clearcoat: 0.6, clearcoatRoughness: 0.1, ...o });
  return m;
}
/** molten silicon: white-orange, slow convection cells (voronoi drift), brighter at the centre, a crust-free mirror skin */
export function meltMat() {
  return new THREE.ShaderMaterial({ uniforms: { uT: { value: 0 }, uK: { value: 1 } }, toneMapped: false,
    vertexShader: `varying vec2 vU; varying vec3 vW; void main(){ vU = uv; vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `uniform float uT, uK; varying vec2 vU; varying vec3 vW;
      float hs(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
      float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(hs(i), hs(i+vec2(1,0)), f.x), mix(hs(i+vec2(0,1)), hs(i+vec2(1,1)), f.x), f.y); }
      float fbm(vec2 p){ float s = 0.0, a = 0.5; for (int i = 0; i < 5; i++){ s += a * vn(p); p = p * 2.03 + 1.7; a *= 0.5; } return s; }
      void main(){ vec2 p = vU - 0.5; float r = length(p) * 2.0;
        // slow Marangoni / buoyant convection: domain-warped noise drifting outward from the hot wall toward the centre
        vec2 q = p * 5.0; vec2 w = vec2(fbm(q + uT * 0.12), fbm(q - uT * 0.1 + 3.1));
        float f = fbm(q * 1.4 + w * 1.6 + vec2(0.0, uT * 0.06));
        float streak = smoothstep(0.35, 0.75, fbm(q * 3.0 + w * 2.5 - uT * 0.15));
        vec3 hot = vec3(1.0, 0.6, 0.22) * 1.45, warm = vec3(0.85, 0.2, 0.02) * 0.85;
        vec3 col = mix(warm, hot, smoothstep(0.25, 0.75, f)) + vec3(1.0, 0.75, 0.45) * streak * 0.3;
        col *= 1.0 - 0.18 * r;
        col = mix(col, vec3(1.0,0.6,0.2) * 1.3, smoothstep(0.9, 1.0, r));     // brighter rim where melt meets the hot quartz
        gl_FragColor = vec4(col * uK, 1.0); }` });
}

// ---------------------------------------------------------------- sunset sky (photo sky, CC0 Poly Haven) as a big dome
export function skyDome(r = 300, sky = "belfast_sunset_puresky") {
  const t = texL.load(`kit/ph/${sky}/sky_4k.jpg`); t.colorSpace = THREE.SRGBColorSpace; t.mapping = THREE.EquirectangularReflectionMapping;
  const m = new THREE.MeshBasicMaterial({ map: t, side: THREE.BackSide, fog: false, depthWrite: false, toneMapped: true });
  const s = new THREE.Mesh(new THREE.SphereGeometry(r, 64, 32), m); s.userData.noStudio = true; return s;
}

// number formatting for counters
export const fmt = (n) => Math.round(n).toLocaleString("en-US");
// a smooth "count-up" that slows into its target (looks like an odometer settling)
export const countUp = (t, a, b, to) => to * (1 - Math.pow(1 - clamp((t - a) / (b - a)), 3));

// ---------------------------------------------------------------- 3D value noise (for rocks, grains, terrain)
export function noise3(seed = 3) {
  const P = new Uint8Array(512), r = R(seed); for (let i = 0; i < 256; i++) P[i] = i;
  for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [P[i], P[j]] = [P[j], P[i]]; } for (let i = 0; i < 256; i++) P[i + 256] = P[i];
  const f = (x) => x * x * x * (x * (x * 6 - 15) + 10), h = (i, j, k) => P[P[P[i & 255] + (j & 255)] + (k & 255)] / 255;
  const n = (x, y, z) => { const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), u = f(x - X), v = f(y - Y), w = f(z - Z);
    const l = (a, b, k) => a + (b - a) * k;
    return l(l(l(h(X, Y, Z), h(X + 1, Y, Z), u), l(h(X, Y + 1, Z), h(X + 1, Y + 1, Z), u), v), l(l(h(X, Y, Z + 1), h(X + 1, Y, Z + 1), u), l(h(X, Y + 1, Z + 1), h(X + 1, Y + 1, Z + 1), u), v), w) * 2 - 1; };
  n.fbm = (x, y, z, o = 4) => { let s = 0, a = 0.5, k = 1; for (let i = 0; i < o; i++) { s += a * n(x * k, y * k, z * k); a *= 0.5; k *= 2.03; } return s; };
  return n;
}
/** a sand grain / pebble: an icosphere pushed out by noise, squashed, with a few flat fracture facets (sub-angular quartz) */
export function grainGeo(seed, detail = 5, rough = 0.22, cuts = 3) {
  let g = new THREE.IcosahedronGeometry(1, detail); g.deleteAttribute("normal"); g.deleteAttribute("uv"); g = mergeVertices(g);   // indexed → smooth normals
  const p = g.attributes.position, n = noise3(seed), r = R(seed + 9);
  const sq = V(1 + (r() - 0.5) * 0.5, 0.75 + r() * 0.2, 1 + (r() - 0.5) * 0.4);
  const planes = Array.from({ length: cuts }, () => { const d = V(r() - 0.5, r() - 0.5, r() - 0.5).normalize(); return [d, 0.72 + r() * 0.18]; });
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i); const d = v.clone().normalize();
    let s = 1 + rough * n.fbm(d.x * 1.6, d.y * 1.6, d.z * 1.6, 3) + 0.035 * n(d.x * 9, d.y * 9, d.z * 9);
    v.copy(d).multiplyScalar(s).multiply(sq);
    for (const [pd, k] of planes) { const e = v.dot(pd) - k; if (e > 0) v.addScaledVector(pd, -e * 0.92); }
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals(); return g;
}
