// PROPS + INDOOR SETS: the electric hair clipper, hair clippings, the trout (Printables "Bull Trout Replica",
// DragonArtist15, CC BY-SA), the horse (Printables "Horse", Tycho, CC BY), the head mirror, the steel instrument tray with
// the TASK #1 paper, the teal photo studio and the teal dental surgery (Poly Haven CC0 chair, lamp, plant, textures).
import { THREE, H, RoundedBoxGeometry } from "./kit/hd.js";
import { GLTFLoader } from "./kit/lib/jsm/loaders/GLTFLoader.js";
import { pbr, tex, hash, ph, scene, TAU } from "./world.js";
const { V, clamp, lerp } = H;
const sh = (m) => { m.castShadow = m.receiveShadow = true; return m; };
const mesh = (g, m, p, parent) => { const o = sh(new THREE.Mesh(g, m)); if (p) o.position.copy(p); if (parent) parent.add(o); return o; };
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const gltfL = new GLTFLoader(); const glb = (u) => new Promise((ok, no) => gltfL.load(u, ok, undefined, no));
const steel = new THREE.MeshPhysicalMaterial({ color: 0xd4d8dc, metalness: 1, roughness: 0.22, clearcoat: 0.3 });
const chrome = new THREE.MeshStandardMaterial({ color: 0xeef1f4, metalness: 1, roughness: 0.08 });
const NOISE = `float hh(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
float vn(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hh(i), hh(i + vec3(1,0,0)), f.x), mix(hh(i + vec3(0,1,0)), hh(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(hh(i + vec3(0,0,1)), hh(i + vec3(1,0,1)), f.x), mix(hh(i + vec3(0,1,1)), hh(i + vec3(1,1,1)), f.x), f.y), f.z); }`;

// ---------- electric hair clipper (≈ 16 cm): rounded body, steel blade with teeth, black guard, LED ----------
export const CLIPPER = (() => {
  const g = new THREE.Group(); scene.add(g); g.visible = false;
  const prof = []; for (let i = 0; i <= 24; i++) { const k = i / 24, y = k * 0.15; const r = 0.019 + 0.008 * Math.sin(Math.PI * Math.min(1, k * 1.25)) - 0.004 * Math.pow(k, 4); prof.push(new THREE.Vector2(i === 0 || i === 24 ? 0.001 : r, y)); }
  prof[0].set(0.001, 0); prof.splice(1, 0, new THREE.Vector2(0.016, 0.001));
  const bodyM = new THREE.MeshPhysicalMaterial({ color: 0x1c1d20, roughness: 0.35, clearcoat: 0.9, clearcoatRoughness: 0.15 });
  const body = mesh(new THREE.LatheGeometry(prof, 40), bodyM, V(0, 0, 0), g); body.scale.set(1.25, 1, 0.8);
  const grip = new THREE.MeshStandardMaterial({ color: 0x3a3c40, roughness: 0.85 });
  mesh(new THREE.CylinderGeometry(0.0255, 0.0245, 0.05, 40), grip, V(0, 0.045, 0), g).scale.set(1.25, 1, 0.82);
  mesh(new THREE.CylinderGeometry(0.0255, 0.0255, 0.006, 40), chrome, V(0, 0.1, 0), g).scale.set(1.25, 1, 0.82);
  // blade head at the top (y = 0.15 … 0.17): flat steel comb with 26 teeth
  mesh(box(0.05, 0.012, 0.012), steel, V(0, 0.155, 0.004), g);
  const teeth = new THREE.InstancedMesh(box(0.0011, 0.009, 0.004), steel, 26); teeth.castShadow = true;
  for (let i = 0; i < 26; i++) teeth.setMatrixAt(i, new THREE.Matrix4().makeTranslation(-0.024 + i * 0.00192, 0.165, 0.008)); g.add(teeth);
  mesh(box(0.048, 0.006, 0.01), new THREE.MeshStandardMaterial({ color: 0xc0c4c8, metalness: 1, roughness: 0.35 }), V(0, 0.162, -0.002), g);
  // power switch + LED
  mesh(box(0.01, 0.02, 0.006), chrome, V(0, 0.115, 0.02), g);
  const led = mesh(new THREE.SphereGeometry(0.0025, 10, 8), new THREE.MeshStandardMaterial({ color: 0x55ff88, emissive: 0x33ff77, emissiveIntensity: 3 }), V(0, 0.13, 0.019), g);
  // cord stub
  mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.04, 10), grip, V(0, -0.015, 0), g);
  return { g, tip: V(0, 0.17, 0.008) };
})();

// ---------- hair clippings: short blond tufts, thrown off the blade, tumble and fall ----------
const tuftG = (() => { const g = new THREE.BufferGeometry(); const P = [], N = 9; for (let i = 0; i < N; i++) { const a = (i / N) * TAU, x = Math.cos(a) * 0.002, z = Math.sin(a) * 0.002, L = 0.006 + 0.005 * hash(i);
    const dx = (hash(i * 3) - 0.5) * 0.004; P.push(x - 0.0004, 0, z, x + 0.0004, 0, z, x + dx, L, z * 2); } g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.computeVertexNormals(); return g; })();
export const HAIR = new THREE.InstancedMesh(tuftG, new THREE.MeshStandardMaterial({ color: 0xb8925a, roughness: 0.8, side: THREE.DoubleSide }), 260); HAIR.frustumCulled = false; HAIR.castShadow = true; scene.add(HAIR);
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler();
/** clippings at time t: emits[i] = { t0, p (world), v (world) } computed by the story; gravity, drag, spin */
export function hairAt(t, emits) { let n = 0;
  for (let i = 0; i < emits.length && n < 260; i++) { const e = emits[i]; const a = t - e.t0; if (a < 0 || a > 2.2) continue;
    const p = e.p.clone().addScaledVector(e.v, a * 0.9).add(V(0, -4.9 * a * a * 0.8, 0)); if (p.y < e.floor) p.y = e.floor;
    _m.compose(p, _q.setFromEuler(_e.set(e.r * 9 + a * 11 * e.r, a * 7, e.r * 5)), V(1.6, 1.6, 1.6)); HAIR.setMatrixAt(n++, _m); }
  HAIR.count = n; HAIR.instanceMatrix.needsUpdate = true; }

// ---------- the head mirror (ENT / dentist's classic): steel band round the head, a concave round mirror with a hole ----------
export const MIRROR = (() => {
  const g = new THREE.Group(); scene.add(g); g.visible = false;
  const band = mesh(new THREE.TorusGeometry(0.1, 0.008, 10, 64), new THREE.MeshStandardMaterial({ color: 0x2a2c30, roughness: 0.6 }), V(0, 0, 0), g); band.rotation.x = Math.PI / 2; band.scale.set(0.84, 1.03, 1);
  const holder = new THREE.Group(); holder.position.set(0, 0.0, 0.104); g.add(holder);
  mesh(new THREE.SphereGeometry(0.012, 16, 12), chrome, V(0, 0, 0), holder);
  const disc = new THREE.Group(); disc.position.set(0, 0.035, 0.02); disc.rotation.x = -0.55; holder.add(disc);
  const ring = new THREE.LatheGeometry([[0.006, 0.0], [0.046, 0.006], [0.048, 0.0], [0.047, -0.004], [0.006, -0.002]].map(([r, y]) => new THREE.Vector2(r, y)), 64).rotateX(Math.PI / 2);
  mesh(ring, chrome, V(0, 0, 0), disc);
  mesh(new THREE.TorusGeometry(0.048, 0.003, 8, 64), steel, V(0, 0, 0.0), disc);
  mesh(new THREE.CylinderGeometry(0.003, 0.003, 0.035, 8), steel, V(0, 0.017, 0.01), holder).rotation.x = -0.4;
  return { g, disc };
})();

// ---------- trout: the Printables replica, painted like a live trout (olive back, pale spots, silver-pink belly) ----------
export async function loadTrout() {
  const s = (await glb("kit/models/trout/trout.glb")).scene;
  const m = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.35, clearcoat: 0.6, clearcoatRoughness: 0.2, sheen: 0.3, sheenColor: new THREE.Color(0xc8d8e0) });
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vO;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvO = position;");
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vO;\n" + NOISE).replace("#include <color_fragment>", `#include <color_fragment>
      float up = smoothstep(0.07, 0.15, vO.y);              // back
      vec3 belly = vec3(0.92, 0.9, 0.86), flank = vec3(0.72, 0.74, 0.66), back = vec3(0.28, 0.33, 0.16);
      vec3 c = mix(belly, flank, smoothstep(0.04, 0.09, vO.y)); c = mix(c, back, up);
      c = mix(c, vec3(0.86, 0.42, 0.42), 0.6 * smoothstep(0.05, 0.08, vO.y) * (1.0 - smoothstep(0.08, 0.11, vO.y)));   // pink lateral band
      float sp = smoothstep(0.62, 0.7, vn(vO * vec3(160.0, 160.0, 120.0))); c = mix(c, vec3(0.08, 0.08, 0.06), sp * smoothstep(0.06, 0.12, vO.y) * 0.85);   // black spots
      float dk = smoothstep(0.66, 0.74, vn(vO * 220.0 + 7.0)); c = mix(c, back * 0.5, dk * up * 0.6);
      diffuseColor.rgb = c;`);
  };
  s.traverse((o) => { if (o.isMesh) { o.material = m; o.castShadow = o.receiveShadow = true; } });
  const g = new THREE.Group(); g.add(s); s.position.y = -0.11; scene.add(g); g.visible = false;
  return { g, s, mat: m };
}

// ---------- horse: bay coat (red-brown body, black legs / mane / tail), head turns on its neck (vertex shader) ----------
export async function loadHorse() {
  const s = (await glb("kit/models/horse/horse.glb")).scene;
  const turn = { value: 0 }, nod = { value: 0 }, chew = { value: 0 };
  const m = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.55, sheen: 0.6, sheenRoughness: 0.4, sheenColor: new THREE.Color(0x8a4a2a) });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uTurn = turn; sh.uniforms.uNod = nod;
    const head = `
      float wN = smoothstep(0.55, 1.0, position.z) * smoothstep(1.2, 1.6, position.y);   // neck + head move, body stays
      vec3 piv = vec3(0.0, 1.45, 0.62);
      vec3 q = position - piv;
      float a = uTurn * wN, b = uNod * wN;
      q = vec3(q.x * cos(a) + q.z * sin(a), q.y, -q.x * sin(a) + q.z * cos(a));
      q = vec3(q.x, q.y * cos(b) - q.z * sin(b), q.y * sin(b) + q.z * cos(b));
      vec3 pos2 = piv + q;`;
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nuniform float uTurn, uNod; varying vec3 vO;")
      .replace("#include <beginnormal_vertex>", `#include <beginnormal_vertex>
      { float wN = smoothstep(0.55, 1.0, position.z) * smoothstep(1.2, 1.6, position.y); float a = uTurn * wN, b = uNod * wN;
        objectNormal = vec3(objectNormal.x * cos(a) + objectNormal.z * sin(a), objectNormal.y, -objectNormal.x * sin(a) + objectNormal.z * cos(a));
        objectNormal = vec3(objectNormal.x, objectNormal.y * cos(b) - objectNormal.z * sin(b), objectNormal.y * sin(b) + objectNormal.z * cos(b)); }`)
      .replace("#include <begin_vertex>", `#include <begin_vertex>
      vO = position; ${head} transformed = pos2;`);
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vO;\n" + NOISE).replace("#include <color_fragment>", `#include <color_fragment>
      vec3 bay = vec3(0.27, 0.105, 0.045) * (0.85 + 0.3 * vn(vO * 9.0)) * (0.9 + 0.1 * vn(vO * 60.0));
      vec3 black = vec3(0.035, 0.03, 0.028);
      float legs = 1.0 - smoothstep(0.5, 0.72, vO.y);                                   // black points
      float mane = smoothstep(0.05, 0.02, abs(vO.x)) * smoothstep(1.35, 1.6, vO.y) * smoothstep(0.35, 0.65, vO.z) * (1.0 - smoothstep(1.05, 1.2, vO.z));
      float tail = smoothstep(-1.05, -1.2, vO.z);
      float muzzle = smoothstep(1.05, 1.22, vO.z) * (1.0 - smoothstep(1.5, 1.7, vO.y));
      float blaze = smoothstep(0.025, 0.01, abs(vO.x)) * smoothstep(0.95, 1.05, vO.z) * smoothstep(1.55, 1.7, vO.y) * (1.0 - smoothstep(1.95, 2.05, vO.y));
      vec3 c = mix(bay, black, max(max(legs, mane), tail)); c = mix(c, vec3(0.08, 0.05, 0.04), muzzle * 0.8); c = mix(c, vec3(0.92, 0.9, 0.86), blaze);
      diffuseColor.rgb = c;`)
      .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor = mix(0.5, 0.75, smoothstep(0.5, 0.72, vO.y) * 0.0 + step(vO.z, -1.05));");
  };
  m.customProgramCacheKey = () => "horse";
  s.traverse((o) => { if (o.isMesh) { o.material = m; o.castShadow = o.receiveShadow = true; o.frustumCulled = false; } });
  const g = new THREE.Group(); g.add(s); scene.add(g);
  return { g, s, turn, nod };
}

// ---------- teal photo studio (curved cyclorama) with a potted plant ----------
export const STUDIO = (() => {
  const g = new THREE.Group(); g.position.set(-300, 0, 0); scene.add(g);
  const M = new THREE.MeshStandardMaterial({ color: 0x3fa7a0, roughness: 0.92 });
  const pts = []; const R = 1.6; for (let i = 0; i <= 24; i++) { const a = (i / 24) * Math.PI / 2; pts.push([-Math.cos(a) * R + R, Math.sin(a) * 0 + (1 - Math.cos(a)) * 0]); }
  // floor + cove + wall as one swept surface along x
  const prof = []; for (let i = 0; i <= 20; i++) prof.push(V(0, 0, 6 - i * 0.3)); for (let i = 1; i <= 16; i++) { const a = (i / 16) * Math.PI / 2; prof.push(V(0, (1 - Math.cos(a)) * R, -Math.sin(a) * R)); } for (let i = 1; i <= 10; i++) prof.push(V(0, R + i * 0.6, -R));
  const geo = new THREE.BufferGeometry(); const P = [], I = []; const xs = [-8, 8];
  prof.forEach((p) => { for (const x of xs) P.push(x, p.y, p.z); }); for (let i = 0; i < prof.length - 1; i++) { const a = i * 2; I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  geo.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); geo.setIndex(I); geo.computeVertexNormals();
  const cyc = mesh(geo, M, V(0, 0.006, 0), g); cyc.material.side = THREE.DoubleSide;
  return { g, M };
})();

// ---------- the dental surgery: teal walls, white tile floor, ceiling light, chair, lamp, cabinet, sink, poster ----------
export const CLINIC = (() => {
  const g = new THREE.Group(); g.position.set(300, 0, 0); scene.add(g);
  const W = 6, D = 5.5, Hh = 2.8;
  const wall = pbr("painted_plaster_wall", 2, 1, { color: 0x58c2b7 });
  const floor = pbr("granite_tile", 3, 3, { color: 0xf0eeea, roughness: 0.4 });
  mesh(new THREE.PlaneGeometry(W, D).rotateX(-Math.PI / 2), floor, V(0, 0.006, 0), g);
  const ceil = mesh(new THREE.PlaneGeometry(W, D).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xf4f4f2, roughness: 0.9 }), V(0, Hh, 0), g);
  for (const [x, z, ry, w] of [[0, -D / 2, 0, W], [-W / 2, 0, Math.PI / 2, D], [W / 2, 0, -Math.PI / 2, D], [0, D / 2, Math.PI, W]]) { const p = mesh(new THREE.PlaneGeometry(w, Hh), wall, V(x, Hh / 2, z), g); p.rotation.y = ry; }
  // skirting + dado rail (white)
  const white = new THREE.MeshStandardMaterial({ color: 0xf7f7f4, roughness: 0.4 });
  mesh(box(W, 0.12, 0.02), white, V(0, 0.06, -D / 2 + 0.01), g); mesh(box(W, 0.05, 0.03), white, V(0, 1.0, -D / 2 + 0.015), g);
  // ceiling light: a recessed LED panel + its glow
  const lamp = mesh(box(1.2, 0.03, 0.6), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff6ea, emissiveIntensity: 2.2 }), V(0, Hh - 0.015, 0.2), g);
  const L1 = new THREE.RectAreaLight ? null : null;
  const pl = new THREE.PointLight(0xfff3e4, 9, 9, 1.6); pl.position.set(0, Hh - 0.3, 0.4); pl.castShadow = true; pl.shadow.mapSize.set(1024, 1024); pl.shadow.bias = -0.002; g.add(pl);
  // poster: a tooth diagram, framed
  const poster = H.canvasTex(512, 720, (c, w, h) => { c.fillStyle = "#fbfaf6"; c.fillRect(0, 0, w, h); c.fillStyle = "#1f6f6b"; c.font = "800 52px D"; c.textAlign = "center"; c.fillText("HEALTHY TEETH", w / 2, 80);
    c.font = "600 26px M"; c.fillStyle = "#335"; c.fillText("brush twice a day", w / 2, 680);
    const tooth = (x, y, s) => { c.save(); c.translate(x, y); c.scale(s, s); c.beginPath(); c.moveTo(-40, -45); c.bezierCurveTo(-60, -45, -62, -10, -50, 10); c.bezierCurveTo(-42, 30, -38, 55, -26, 58); c.bezierCurveTo(-14, 60, -12, 22, 0, 20);
      c.bezierCurveTo(12, 22, 14, 60, 26, 58); c.bezierCurveTo(38, 55, 42, 30, 50, 10); c.bezierCurveTo(62, -10, 60, -45, 40, -45); c.bezierCurveTo(22, -45, 14, -36, 0, -36); c.bezierCurveTo(-14, -36, -22, -45, -40, -45);
      c.fillStyle = "#ffffff"; c.fill(); c.lineWidth = 4; c.strokeStyle = "#6aa"; c.stroke(); c.restore(); };
    tooth(w / 2, 300, 2.6); for (let i = 0; i < 6; i++) tooth(70 + i * 75, 560, 0.55); });
  const fr = mesh(box(0.66, 0.9, 0.03), new THREE.MeshStandardMaterial({ color: 0xf2f2f2, roughness: 0.4 }), V(-1.6, 1.65, -D / 2 + 0.02), g);
  mesh(new THREE.PlaneGeometry(0.6, 0.84), new THREE.MeshStandardMaterial({ map: poster, roughness: 0.6 }), V(-1.6, 1.65, -D / 2 + 0.037), g);
  // cabinet run with drawers + worktop + sink
  const cab = new THREE.MeshPhysicalMaterial({ color: 0xf4f6f5, roughness: 0.3, clearcoat: 0.6 });
  const top = new THREE.MeshPhysicalMaterial({ color: 0xdfe3e2, roughness: 0.25, clearcoat: 0.5 });
  mesh(box(2.6, 0.86, 0.6), cab, V(1.5, 0.43, -D / 2 + 0.3), g); mesh(box(2.7, 0.04, 0.64), top, V(1.5, 0.88, -D / 2 + 0.32), g);
  for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) { mesh(box(0.6, 0.25, 0.01), cab, V(0.48 + i * 0.66, 0.15 + j * 0.27, -D / 2 + 0.605), g); mesh(box(0.14, 0.012, 0.02), chrome, V(0.48 + i * 0.66, 0.22 + j * 0.27, -D / 2 + 0.62), g); }
  mesh(new THREE.CylinderGeometry(0.2, 0.17, 0.12, 32, 1, true), steel, V(2.3, 0.84, -D / 2 + 0.32), g).material.side = THREE.DoubleSide;
  mesh(new THREE.TorusGeometry(0.07, 0.012, 8, 24, Math.PI), chrome, V(2.3, 1.02, -D / 2 + 0.12), g);
  // upper cabinets
  mesh(box(2.6, 0.7, 0.35), cab, V(1.5, 2.0, -D / 2 + 0.18), g);
  // window with blinds (right wall)
  const blinds = H.canvasTex(64, 512, (c, w, h) => { for (let i = 0; i < 32; i++) { c.fillStyle = i % 2 ? "#e8eef0" : "#c9d3d6"; c.fillRect(0, i * h / 32, w, h / 32); } });
  const win = mesh(new THREE.PlaneGeometry(1.4, 1.3), new THREE.MeshStandardMaterial({ map: blinds, emissive: 0xffffff, emissiveMap: blinds, emissiveIntensity: 0.7, roughness: 0.6 }), V(W / 2 - 0.01, 1.6, 0.6), g); win.rotation.y = -Math.PI / 2;
  mesh(box(0.06, 1.42, 1.52), white, V(W / 2 - 0.02, 1.6, 0.6), g).scale.set(1, 1, 1);
  return { g, W, D, Hh, pl, lamp };
})();

// ---------- the steel instrument tray: mirror, probe, tweezers, pills, a molar, and the TASK #1 paper ----------
export const TRAY = (() => {
  const g = new THREE.Group(); scene.add(g); g.visible = false;
  const s = new THREE.Shape(); const w = 0.36, d = 0.26, r = 0.02; s.moveTo(-w / 2 + r, -d / 2); s.lineTo(w / 2 - r, -d / 2); s.quadraticCurveTo(w / 2, -d / 2, w / 2, -d / 2 + r); s.lineTo(w / 2, d / 2 - r); s.quadraticCurveTo(w / 2, d / 2, w / 2 - r, d / 2); s.lineTo(-w / 2 + r, d / 2); s.quadraticCurveTo(-w / 2, d / 2, -w / 2, d / 2 - r); s.lineTo(-w / 2, -d / 2 + r); s.quadraticCurveTo(-w / 2, -d / 2, -w / 2 + r, -d / 2);
  const brushed = new THREE.MeshPhysicalMaterial({ color: 0xcfd4d8, metalness: 1, roughness: 0.32, normalMap: tex("kit/ph/metal_plate/metal_plate_nor_gl_1k.jpg", false, 2, 2), normalScale: new THREE.Vector2(0.15, 0.15) });
  const base = mesh(new THREE.ExtrudeGeometry(s, { depth: 0.004, bevelEnabled: true, bevelSize: 0.003, bevelThickness: 0.003, bevelSegments: 3 }), brushed, V(0, 0, 0), g); base.rotation.x = -Math.PI / 2;
  // rim
  const rim = new THREE.Shape(); rim.copy ? null : null; const rimPts = s.getPoints(64);
  const tube = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rimPts.map((p) => V(p.x, 0.012, -p.y)), true), 128, 0.006, 8, true); mesh(tube, brushed, V(0, 0, 0), g);
  for (const p of rimPts.filter((_, i) => i % 1 === 0).slice(0, 0)) ;
  const wallG = new THREE.ExtrudeGeometry(s, { depth: 0.012, bevelEnabled: false }); // inner side walls (open box look)
  // instruments
  const handle = new THREE.MeshStandardMaterial({ color: 0xb9bec4, metalness: 1, roughness: 0.4 });
  const inst = (x, z, ry, tipFn) => { const i = new THREE.Group(); i.position.set(x, 0.012, z); i.rotation.y = ry; g.add(i); const h = mesh(new THREE.CylinderGeometry(0.0035, 0.0035, 0.12, 12).rotateZ(Math.PI / 2), handle, V(0, 0.004, 0), i);
    for (let k = 0; k < 6; k++) mesh(new THREE.TorusGeometry(0.0036, 0.0006, 4, 12).rotateY(Math.PI / 2), handle, V(-0.04 + k * 0.006, 0.004, 0), i); tipFn(i); return i; };
  inst(0.035, 0.0, Math.PI / 2 + 0.05, (i) => { mesh(new THREE.CylinderGeometry(0.0012, 0.0012, 0.04, 8).rotateZ(Math.PI / 2), steel, V(0.08, 0.004, 0), i); const m = mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.002, 32), chrome, V(0.106, 0.006, 0), i); m.rotation.z = 0.4; });
  inst(0.06, 0.005, Math.PI / 2 - 0.04, (i) => { const c = new THREE.CatmullRomCurve3([V(0.06, 0.004, 0), V(0.085, 0.004, 0), V(0.098, 0.006, 0.004), V(0.1, 0.01, 0.0)]); mesh(new THREE.TubeGeometry(c, 20, 0.0008, 6), steel, V(0, 0, 0), i); });
  inst(0.085, -0.005, Math.PI / 2 + 0.03, (i) => { const c = new THREE.CatmullRomCurve3([V(0.06, 0.004, 0), V(0.09, 0.004, 0.0), V(0.1, 0.004, -0.006)]); mesh(new THREE.TubeGeometry(c, 20, 0.0012, 6), steel, V(0, 0, 0), i); });
  // pills: white tablets + two-tone capsules
  const capM = [new THREE.MeshPhysicalMaterial({ color: 0xd8342a, roughness: 0.2, clearcoat: 1 }), new THREE.MeshPhysicalMaterial({ color: 0xf6f3ea, roughness: 0.25, clearcoat: 1 })];
  for (let k = 0; k < 4; k++) { const c = new THREE.Group(); c.position.set(0.14 + (hash(k) - 0.5) * 0.04, 0.0125, -0.07 + (hash(k * 3) - 0.5) * 0.05); c.rotation.set(0, hash(k * 5) * TAU, Math.PI / 2); g.add(c);
    mesh(new THREE.CapsuleGeometry(0.0045, 0.007, 6, 12), capM[0], V(0, 0.0035, 0), c).scale.set(1, 1, 1); mesh(new THREE.CapsuleGeometry(0.00455, 0.007, 6, 12), capM[1], V(0, -0.0035, 0), c); }
  const tabM = new THREE.MeshStandardMaterial({ color: 0xf5f5f0, roughness: 0.6 });
  for (let k = 0; k < 5; k++) { const p = mesh(new THREE.CylinderGeometry(0.0055, 0.0055, 0.0035, 24), tabM, V(0.145 + (hash(k + 9) - 0.5) * 0.03, 0.014, -0.0 + (hash(k * 7) - 0.5) * 0.04), g); p.scale.set(1, 1, 1); }
  // a molar: crown with four cusps + two roots (lathe + bumps), enamel material
  const enamel = new THREE.MeshPhysicalMaterial({ color: 0xf3eee2, roughness: 0.25, clearcoat: 0.8, transmission: 0.05, thickness: 0.01 });
  const tooth = new THREE.Group(); tooth.position.set(0.14, 0.015, 0.08); tooth.rotation.set(Math.PI / 2 - 0.2, 0, 0.6); g.add(tooth);
  const cr = new THREE.LatheGeometry([[0.0005, 0.0115], [0.004, 0.012], [0.0085, 0.0095], [0.0095, 0.006], [0.0088, 0.002], [0.0072, 0.0]].map(([r, y]) => new THREE.Vector2(r, y)), 32);
  const cp = cr.attributes.position; for (let i = 0; i < cp.count; i++) { const x = cp.getX(i), y = cp.getY(i), z = cp.getZ(i); const a = Math.atan2(z, x); if (y > 0.009) cp.setY(i, y + 0.0018 * Math.pow(Math.abs(Math.cos(2 * a)), 2)); } cr.computeVertexNormals();
  mesh(cr, enamel, V(0, 0, 0), tooth);
  for (const s2 of [-1, 1]) { const rt = mesh(new THREE.LatheGeometry([[0.0045, 0], [0.004, -0.006], [0.0028, -0.012], [0.001, -0.016], [0.0002, -0.0165]].map(([r, y]) => new THREE.Vector2(r, y)), 16), enamel, V(s2 * 0.0035, 0.0005, 0), tooth); rt.rotation.z = s2 * 0.15; }
  // the paper: slightly curled A5 sheet with the task, typed
  const paperT = H.canvasTex(1024, 1448, (c, w, h) => { c.fillStyle = "#ece8de"; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 2000; i++) { c.fillStyle = `rgba(120,110,90,${0.025 * hash(i)})`; c.fillRect(hash(i * 3) * w, hash(i * 5) * h, 2, 2); }
    c.fillStyle = "#1a8f8a"; c.fillRect(0, 0, w, 120); c.fillStyle = "#fff"; c.font = "800 54px D"; c.textAlign = "left"; c.fillText("DENTAL PRACTICE", 60, 82);
    c.fillStyle = "#151515"; c.font = "900 150px D"; c.fillText("TASK #1", 60, 360);
    c.font = "700 70px M"; const lines = ["Find out why a", "horse is standing", "on your neighbor's", "house."]; lines.forEach((l, i) => c.fillText(l, 60, 560 + i * 100));
    c.strokeStyle = "#999"; c.lineWidth = 3; for (let i = 0; i < 4; i++) { c.beginPath(); c.moveTo(60, 1060 + i * 80); c.lineTo(w - 60, 1060 + i * 80); c.stroke(); }
    c.font = "italic 600 44px M"; c.fillStyle = "#2a3b8f"; c.fillText("— Dr. You", 600, 1360); });
  const pg = new THREE.PlaneGeometry(0.148, 0.21, 12, 16).rotateX(-Math.PI / 2); const pp = pg.attributes.position; for (let i = 0; i < pp.count; i++) { const x = pp.getX(i), z = pp.getZ(i); pp.setY(i, 0.004 * Math.pow(Math.abs(x) / 0.074, 2) + 0.003 * Math.pow(Math.max(0, z) / 0.105, 3)); } pg.computeVertexNormals();
  const paper = mesh(pg, new THREE.MeshStandardMaterial({ map: paperT, color: 0xc9c5bd, roughness: 0.9, side: THREE.DoubleSide }), V(-0.085, 0.016, 0.0), g); paper.rotation.y = 0.08;
  // stand: a mobile tray table under it
  const stand = new THREE.Group(); g.add(stand);
  mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.85, 16), steel, V(-0.14, -0.43, 0), stand); mesh(box(0.06, 0.02, 0.06), steel, V(-0.14, -0.01, 0), stand);
  return { g, paper, paperMat: paper.material, stand };
})();

// ---------- head mirror light glint + sparkle sprites ----------
export const GLINT = (() => { const t = H.canvasTex(128, 128, (c, w, h) => { const g = c.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, "rgba(255,255,255,1)"); g.addColorStop(0.15, "rgba(255,250,235,0.7)"); g.addColorStop(1, "rgba(255,255,255,0)"); c.fillStyle = g; c.fillRect(0, 0, w, h);
    c.fillStyle = "rgba(255,255,255,0.9)"; c.fillRect(62, 0, 4, 128); c.fillRect(0, 62, 128, 4); });
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); s.visible = false; scene.add(s); return s; })();
export const SPARK = (() => { const n = 60; const m = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.012, 0), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff2c0, emissiveIntensity: 3 }), n); m.frustumCulled = false; m.count = 0; scene.add(m); return m; })();
export function sparkAt(t, t0, c, R = 0.5) { const a = t - t0; if (a < 0 || a > 1.2) { SPARK.count = 0; return; } let n = 0;
  for (let i = 0; i < 60; i++) { const th = hash(i * 1.3) * TAU, ph = Math.acos(2 * hash(i * 2.1) - 1); const r = R * (0.3 + 0.7 * hash(i * 3.7)) * (0.4 + a);
    const p = V(c.x + Math.sin(ph) * Math.cos(th) * r, c.y + Math.cos(ph) * r * 0.8 + a * 0.2, c.z + Math.sin(ph) * Math.sin(th) * r); const s = Math.max(0, Math.sin(Math.PI * Math.min(1, a / 1.2)) * (0.5 + hash(i)));
    _m.compose(p, _q.setFromEuler(_e.set(a * 6 + i, a * 4, 0)), V(s, s, s)); SPARK.setMatrixAt(n++, _m); }
  SPARK.count = n; SPARK.instanceMatrix.needsUpdate = true; }

// ---------- dental chair (built to a real unit's sizes): pedestal + lift column, upholstered seat, reclined back, headrest,
// leg rest, armrest, the operating light on its arm and the instrument bracket ----------
export function dentalChair() {
  const g = new THREE.Group();
  const uph = new THREE.MeshPhysicalMaterial({ color: 0x2aa39a, roughness: 0.42, clearcoat: 0.5, clearcoatRoughness: 0.35, sheen: 0.3 });
  const shell = new THREE.MeshPhysicalMaterial({ color: 0xf3f4f2, roughness: 0.28, clearcoat: 0.8 });
  const rbox = (w, h, d, r) => new RoundedBoxGeometry(w, h, d, 4, r);
  mesh(rbox(0.75, 0.08, 0.55, 0.03), shell, V(0, 0.04, 0), g);                       // floor plate
  mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.36, 32), shell, V(0, 0.25, 0.05), g); // lift column
  const seat = new THREE.Group(); seat.position.set(0, 0.5, 0.05); g.add(seat);
  mesh(rbox(0.56, 0.1, 0.62, 0.045), shell, V(0, -0.04, 0), seat); mesh(rbox(0.54, 0.1, 0.58, 0.045), uph, V(0, 0.04, 0), seat);
  const back = new THREE.Group(); back.position.set(0, 0.05, -0.3); back.rotation.x = -1.05; seat.add(back);
  mesh(rbox(0.52, 0.08, 0.72, 0.04), uph, V(0, 0.02, -0.36), back); mesh(rbox(0.54, 0.06, 0.74, 0.03), shell, V(0, -0.045, -0.36), back);
  mesh(rbox(0.3, 0.08, 0.22, 0.04), uph, V(0, 0.03, -0.86), back);
  const leg = new THREE.Group(); leg.position.set(0, 0.05, 0.31); leg.rotation.x = 0.35; seat.add(leg);
  mesh(rbox(0.48, 0.08, 0.62, 0.04), uph, V(0, 0.0, 0.3), leg); mesh(rbox(0.5, 0.05, 0.64, 0.025), shell, V(0, -0.05, 0.3), leg);
  for (const s2 of [-1, 1]) mesh(rbox(0.07, 0.06, 0.4, 0.025), shell, V(s2 * 0.31, 0.22, -0.05), seat);
  // operating light: post on the chair back, arm, head with a lens
  const post = mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.5, 16), shell, V(-0.45, 1.25, -0.6), g);
  const arm = mesh(rbox(0.05, 0.05, 0.75, 0.02), shell, V(-0.45, 1.98, -0.25), g);
  const head = mesh(rbox(0.32, 0.09, 0.18, 0.04), shell, V(-0.3, 1.88, 0.15), g); head.rotation.set(0.5, 0.6, 0);
  mesh(new THREE.PlaneGeometry(0.26, 0.1), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff8ea, emissiveIntensity: 1.5 }), V(-0.3, 1.84, 0.18), g).rotation.set(Math.PI / 2 + 0.5, 0, 0);
  // instrument bracket on a swing arm
  mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.5, 12).rotateZ(Math.PI / 2), shell, V(0.48, 0.85, 0.15), g);
  mesh(rbox(0.32, 0.04, 0.24, 0.015), shell, V(0.78, 0.86, 0.15), g);
  for (let k = 0; k < 4; k++) mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.16, 10), new THREE.MeshStandardMaterial({ color: 0xd8dce0, metalness: 0.8, roughness: 0.3 }), V(0.68 + k * 0.06, 0.93, 0.2), g).rotation.x = 0.4;
  g.traverse((o) => { if (o.isMesh) o.castShadow = o.receiveShadow = true; });
  g.userData.seat = seat; return g;
}

export async function loadSetProps(PROPS) {
  // studio plant, clinic chair, plant and lamp
  const plant = PROPS.plant.clone(true); plant.position.set(-301.3, 0, -0.6); plant.scale.setScalar(1.6); scene.add(plant);
  const chair = dentalChair(); chair.position.set(300.5, 0.006, -0.5); chair.rotation.y = -0.6; scene.add(chair);
  const p2 = PROPS.plant.clone(true); p2.position.set(302.6, 0, -2.2); p2.scale.setScalar(1.3); scene.add(p2);
  const vase = PROPS.vase.clone(true); vase.position.set(301.0, 0.9, -2.45); vase.scale.setScalar(0.8); scene.add(vase);
  return { chair };
}
