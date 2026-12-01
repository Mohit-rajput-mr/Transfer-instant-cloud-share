// HOW SPLINTERS GET UNSTUCK — the owner's reference (30 s, 5 lines), same lines and order, plus our own line in every gap
// (stitches-v2 quality bar, media/REFERENCE_FILM_RULES.md §7). Owner brief ../OWNER_BRIEF.md · plan ../PLAN.md.
// REAL MODELS: the hand = BodyParts3D whole-body skin (CC BY 4.0, DBCLS), right hand cut at the wrist, smoothed and subdivided;
// the tweezers = "Easy printable tweezers" by osamutake (Printables #1357756, CC BY); weathered wood = Poly Haven (CC0).
// The splinter, the skin block and the cells are generic diagram geometry. Units: metres (hand, wall), millimetres (skin set).
import { THREE, H, RoundedBoxGeometry } from "./kit/hd.js";
const { V, clamp, ease, smooth, out, back, lerp, win, prog, at, end, fr, move, look, callout, title, hudEl, hudShow, flash, glow, sh } = H;
const scene = H.scene, TAU = Math.PI * 2;
const texL = new THREE.TextureLoader();
const tex = (u, srgb = false, rx = 1, ry = rx) => { const t = texL.load(u); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
const hash = (s) => { const x = Math.sin(s * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
function camRange(n, f) { if (H.cam.near !== n || H.cam.far !== f) { H.cam.near = n; H.cam.far = f; H.cam.updateProjectionMatrix(); } }
H.floor.visible = false; H.backdrop.visible = false;
const NOISE = `float hh(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
float nz(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
  return mix(mix(mix(hh(i), hh(i + vec3(1,0,0)), f.x), mix(hh(i + vec3(0,1,0)), hh(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(hh(i + vec3(0,0,1)), hh(i + vec3(1,0,1)), f.x), mix(hh(i + vec3(0,1,1)), hh(i + vec3(1,1,1)), f.x), f.y), f.z); }
float fbm(vec3 p){ float a = 0.5, s = 0.0; for (int i = 0; i < 5; i++) { s += a * nz(p); p = p * 2.03 + 3.1; a *= 0.5; } return s; }
float vor(vec3 p){ vec3 i = floor(p), f = fract(p); float d = 9.0; for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) for (int z = -1; z <= 1; z++) {
  vec3 g = vec3(float(x), float(y), float(z)); vec3 o = vec3(hh(i + g), hh(i + g + 17.0), hh(i + g + 41.0)); d = min(d, length(g + o - f)); } return d; }`;

// =====================================================================================================================
// STUDIO BACKGROUND: a clean blue gradient (like the reference) with a soft light falloff
// =====================================================================================================================
const BG = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: false, uniforms: { uK: { value: 1 } },
  vertexShader: `varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0); gl_Position = p.xyww; }`,
  fragmentShader: `uniform float uK; varying vec3 vD; void main(){ vec3 d = normalize(vD); float y = d.y;
    vec3 c = mix(vec3(0.16, 0.42, 0.72), vec3(0.32, 0.66, 0.92), smoothstep(-0.6, 0.5, y)); c *= 0.85 + 0.25 * smoothstep(-0.2, 0.9, dot(d, normalize(vec3(-0.3, 0.4, 0.8))));
    gl_FragColor = vec4(c * uK, 1.0);
    #include <colorspace_fragment>
  }` }));
BG.renderOrder = -10; BG.frustumCulled = false; scene.add(BG);

// =====================================================================================================================
// THE HAND (BodyParts3D, real scan): rotated so the fingers point up, the index fingertip pad at the origin, facing +z
// =====================================================================================================================
const PADJ = await (await fetch("ref/pad.json")).json();
const PAD0 = V(-0.3102, 0.746, 0.0985);                     // index-finger pad on the scan (rest)
const HAND = new THREE.Group(); scene.add(HAND);
const HANDIN = new THREE.Group(); HAND.add(HANDIN); HANDIN.rotation.z = Math.PI; HANDIN.position.copy(PAD0.clone().applyAxisAngle(V(0, 0, 1), Math.PI).negate());
const SKU = { uPad: { value: PAD0.clone() } };
function skinMat() { const m = new THREE.MeshPhysicalMaterial({ color: 0xd99a7e, roughness: 0.5, sheen: 0.4, sheenColor: new THREE.Color(0xff9a82), sheenRoughness: 0.55, clearcoat: 0.12, clearcoatRoughness: 0.45 });
  m.onBeforeCompile = (s) => { Object.assign(s.uniforms, SKU);
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vRest; varying vec3 vRN;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvRest = position; vRN = normal;");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>\n${NOISE}\nvarying vec3 vRest; varying vec3 vRN; uniform vec3 uPad;
      float ridge(vec3 p, vec3 n){ // fingerprint ridges on the palm side: a whorl on the index pad, arches elsewhere
        float palm = smoothstep(0.15, 0.5, n.z); vec3 q = p - uPad; float r = length(q.xy * vec2(1.0, 0.8)); float w = sin(r * 6283.0 / 0.48 + fbm(p * 900.0) * 2.5);
        float arch = sin((p.y + 0.004 * sin(p.x * 300.0)) * 6283.0 / 0.5 + fbm(p * 700.0) * 3.0); float k = smoothstep(0.012, 0.006, length(q));
        return mix(arch, w, k) * palm * smoothstep(0.86, 0.80, p.y); }`)
      .replace("#include <color_fragment>", `#include <color_fragment>
        { float n = fbm(vRest * 80.0), f = fbm(vRest * 600.0); vec3 c = diffuseColor.rgb * (0.88 + 0.2 * n);
          c = mix(c, c * vec3(1.06, 0.84, 0.8), smoothstep(0.5, 0.8, fbm(vRest * 30.0)) * 0.4);
          float rg = ridge(vRest, vRN); c *= 0.98 + 0.03 * rg; c *= 1.0 - 0.25 * smoothstep(0.82, 0.9, fbm(vRest * 2200.0)) * smoothstep(0.2, 0.5, vRN.z);   // sweat pores
          diffuseColor.rgb = c; }`)
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
        { float e = 0.00008; vec3 gx = vec3(e, 0, 0), gy = vec3(0, e, 0); float r0 = ridge(vRest, vRN); vec3 g = vec3(ridge(vRest + gx, vRN) - r0, ridge(vRest + gy, vRN) - r0, 0.0) / e;
          float c0 = fbm(vRest * 1800.0); g += vec3(fbm(vRest * 1800.0 + vec3(0.18, 0, 0)) - c0, fbm(vRest * 1800.0 + vec3(0, 0.18, 0)) - c0, fbm(vRest * 1800.0 + vec3(0, 0, 0.18)) - c0) / 0.0001 * 0.02;
          normal = normalize(normal - 0.000022 * (mat3(viewMatrix) * g)); }`); };
  m.customProgramCacheKey = () => "handskin"; return m; }
{ const pos = new Float32Array(await (await fetch("ref/hand_pos.bin")).arrayBuffer()), idx = new Uint32Array(await (await fetch("ref/hand_idx.bin")).arrayBuffer());
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setIndex(new THREE.BufferAttribute(idx, 1)); g.computeVertexNormals();
  const m = new THREE.Mesh(g, skinMat()); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; HANDIN.add(m);
  // the fingernail of the index finger: a thin glossy shell on the back of the tip
  const nail = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16, 0, Math.PI * 2, 0, Math.PI * 0.32), new THREE.MeshPhysicalMaterial({ color: 0xf0c8c0, roughness: 0.18, clearcoat: 1, transparent: true, opacity: 0.85 }));
  nail.scale.set(0.0062, 0.003, 0.009); nail.position.set(-0.3105, 0.741, 0.0805); nail.rotation.set(-Math.PI / 2 - 0.25, 0, 0); HANDIN.add(nail); window.NAIL = nail; }
const padW = () => HAND.localToWorld(V(0, 0, 0));          // the pad centre in the world

// =====================================================================================================================
// THE WOODEN WALL (Poly Haven weathered planks, CC0) — where the splinter comes from
// =====================================================================================================================
const WALL = (() => { const ph = (k, s) => tex(`kit/ph/weathered_planks/weathered_planks_${k}_2k.jpg`, s, 1.2, 1.2);
  const g = new THREE.BoxGeometry(0.6, 0.9, 0.04, 200, 300, 2); const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) if (p.getZ(i) > 0.019) p.setZ(i, p.getZ(i) + (hash(Math.floor(p.getX(i) * 200) * 7 + Math.floor(p.getY(i) * 40)) - 0.5) * 0.0015); g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: ph("diff", true), normalMap: ph("nor_gl"), roughnessMap: ph("rough"), aoMap: ph("ao"), color: 0xd8d4cc, normalScale: new THREE.Vector2(1.6, 1.6) }));
  m.receiveShadow = true; scene.add(m); return m; })();

// =====================================================================================================================
// THE SPLINTER: a torn shard of wood (fibres, a split end), wood texture; one geometry used at metre scale and mm scale
// =====================================================================================================================
function splinterGeo(L = 1, w = 0.07) { const g = new THREE.CylinderGeometry(1, 1, 1, 7, 40, false); const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const y = p.getY(i) + 0.5, a = Math.atan2(p.getZ(i), p.getX(i)); const taper = Math.pow(Math.sin(Math.PI * Math.min(1, y * 1.05 + 0.02)), 0.45) * (y > 0.85 ? 1 - (y - 0.85) * 3.5 : 1);
    const rough = 1 + 0.25 * Math.sin(a * 3 + y * 20) + 0.15 * (hash(i * 3) - 0.5); const r = w * Math.max(0.05, taper) * rough;
    p.setXYZ(i, Math.cos(a) * r * 1.4, (y - 0.5) * L, Math.sin(a) * r * 0.8); } g.computeVertexNormals(); return g; }
const woodMat = new THREE.MeshStandardMaterial({ map: tex("kit/ph/weathered_planks/weathered_planks_diff_2k.jpg", true, 0.12, 1.6), color: 0xffd6a4, roughness: 0.75, normalMap: tex("kit/ph/weathered_planks/weathered_planks_nor_gl_2k.jpg", false, 0.12, 1.6) });
const SPL = new THREE.Mesh(splinterGeo(0.007, 0.00042), woodMat); SPL.castShadow = true; scene.add(SPL);   // 6 mm shard at metre scale (in the finger)
const STUB = new THREE.Mesh(splinterGeo(0.0018, 0.00045), woodMat); STUB.castShadow = true; STUB.visible = false; scene.add(STUB);   // what stays on the plank when the sliver snaps off

// =====================================================================================================================
// TWEEZERS (Printables #1357756, CC BY): the two arms bend together at the tips (a warp of the real mesh)
// =====================================================================================================================
const TWZ = await (async () => { const pos = new Float32Array(await (await fetch("ref/tweezers_pos.bin")).arrayBuffer()), idx = new Uint32Array(await (await fetch("ref/tweezers_idx.bin")).arrayBuffer());
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setIndex(new THREE.BufferAttribute(idx, 1)); g.computeBoundingBox();
  // put the tips at the origin, the tool along +y (handle up)
  g.translate(-g.boundingBox.max.x, 0, -0.003); g.rotateZ(-Math.PI / 2); g.computeVertexNormals();
  const rest = g.attributes.position.array.slice(); const m = new THREE.Mesh(g, new THREE.MeshPhysicalMaterial({ color: 0xc9cfd6, metalness: 1, roughness: 0.2, clearcoat: 0.4 }));
  m.castShadow = true; m.frustumCulled = false; const grp = new THREE.Group(); grp.add(m); scene.add(grp); grp.userData = { m, rest, key: -1 }; grp.visible = false; return grp; })();
function tweezers(close, pos, q, scale = 1) { const U = TWZ.userData; TWZ.visible = true; TWZ.position.copy(pos); TWZ.quaternion.copy(q); TWZ.scale.setScalar(scale);
  const k = Math.round(close * 100) / 100; if (U.key === k) return; U.key = k; const p = U.m.geometry.attributes.position.array;
  for (let i = 0; i < p.length; i += 3) { const y = U.rest[i + 1], x = U.rest[i]; const along = clamp(1 - y / 0.12); p[i] = x * (1 - k * 0.92 * Math.pow(along, 1.3)); p[i + 1] = y; p[i + 2] = U.rest[i + 2]; }
  U.m.geometry.attributes.position.needsUpdate = true; U.m.geometry.computeVertexNormals(); }

// =====================================================================================================================
// THE SKIN SET (millimetres, far from the hand): one block of fingertip skin. Its TOP is the skin surface (fingerprint
// ridges, sweat pores); in the inside shots the front half is cut away at z = 0 and the SECTION shows the layers:
// stratum corneum, living epidermis on dermal papillae, spiral sweat ducts, dermis, fat lobules, the bone of the fingertip.
// Everything follows the same height field, so a swelling lifts the surface AND bends every layer below it.
// =====================================================================================================================
const SET = new THREE.Group(); scene.add(SET); SET.position.set(5, 0, 0); SET.visible = false;
const SX = 22, SZ = 15, BOT = -11;                                            // half size (mm), bottom depth
const SS = { dome: 0, domeR: 4.6, red: 0, white: 0, open: 0, cut: 0, pocket: 0, wall: 0, press: 0, bact: 0, wbc: 0, spl: 0, splA: 0.55, splX: -3.2, splD: 1.6, shallow: 0, fade: 0 };
const domeH = (x, z) => SS.dome * Math.exp(-(x * x + z * z) / (SS.domeR * SS.domeR));
// the top surface: high-res grid, displaced on the CPU (material coordinates: ridges/pores stretch with the dome)
const TOPU = { uRed: { value: 0 }, uWhite: { value: 0 }, uOpen: { value: 0 }, uOpenP: { value: new THREE.Vector2(0, 0) }, uCut: { value: 0 }, uShadow: { value: 0 }, uSpl0: { value: new THREE.Vector2(0, 0) }, uSpl1: { value: new THREE.Vector2(0, 0) } };
const TOP = (() => { const N = 420, M = 300, g = new THREE.PlaneGeometry(2 * SX, 2 * SZ, N, M); g.rotateX(-Math.PI / 2);
  const rest = g.attributes.position.array.slice(); g.setAttribute("rest", new THREE.BufferAttribute(rest.slice(), 3));
  const m = new THREE.MeshPhysicalMaterial({ color: 0xe0a184, roughness: 0.48, sheen: 0.5, sheenColor: new THREE.Color(0xff9c86), sheenRoughness: 0.5, clearcoat: 0.15, clearcoatRoughness: 0.4, side: THREE.DoubleSide });
  m.onBeforeCompile = (s) => { Object.assign(s.uniforms, TOPU);
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nattribute vec3 rest; varying vec3 vR;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvR = rest;");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>\n${NOISE}\nvarying vec3 vR; uniform float uRed, uWhite, uOpen, uCut, uShadow; uniform vec2 uOpenP, uSpl0, uSpl1;
      float ridge(vec2 p){ float r = length(p * vec2(1.0, 1.25) + vec2(1.5, -2.0)); return sin(r * 6.2832 / 0.46 + fbm(vec3(p * 0.9, 1.0)) * 2.8); }
      float segD(vec2 p, vec2 a, vec2 b){ vec2 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0); return length(pa - ba * h); }`)
      .replace("#include <clipping_planes_fragment>", "#include <clipping_planes_fragment>\nif (uCut > 0.5 && vR.z > 0.0) discard;")
      .replace("#include <color_fragment>", `#include <color_fragment>
        { vec2 p = vR.xz; float n = fbm(vec3(p * 0.6, 2.0)), f = fbm(vec3(p * 6.0, 3.0)); vec3 c = diffuseColor.rgb * (0.9 + 0.18 * n);
          float rg = ridge(p); c *= 0.9 + 0.12 * smoothstep(-0.2, 0.8, rg);                       // ridge crests a touch lighter
          float pore = smoothstep(0.86, 0.93, fbm(vec3(p * 11.0, 5.0))) * smoothstep(0.3, 0.9, rg); c = mix(c, c * 0.45, pore);   // sweat pores sit on the crests
          float r2 = dot(p, p); c = mix(c, vec3(0.86, 0.2, 0.18) * (0.85 + 0.2 * f), clamp(uRed * exp(-r2 / 30.0), 0.0, 0.9));       // inflamed, red
          c = mix(c, vec3(0.97, 0.9, 0.62), uWhite * exp(-r2 / 2.2) * (0.75 + 0.25 * f));                                          // the pus showing through (whitehead)
          float sd = segD(p, uSpl0, uSpl1); c = mix(c, c * vec3(0.55, 0.48, 0.45), uShadow * smoothstep(0.55, 0.15, sd));            // the splinter's dark shadow under the skin
          float od = length(p - uOpenP); c = mix(c, vec3(0.42, 0.06, 0.06), uOpen * smoothstep(0.55, 0.2, od)); c = mix(c, vec3(0.98, 0.92, 0.7), uOpen * smoothstep(0.32, 0.05, od) * 0.8);
          diffuseColor.rgb = c; }`)
      .replace("#include <roughnessmap_fragment>", `#include <roughnessmap_fragment>
        { vec2 p = vR.xz; roughnessFactor = mix(roughnessFactor, 0.18, clamp(uRed * exp(-dot(p, p) / 14.0) * 1.1, 0.0, 0.8)); }`)     // stretched skin goes shiny
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
        { vec2 p = vR.xz; float e = 0.01; float r0 = ridge(p); vec2 g = vec2(ridge(p + vec2(e, 0.0)) - r0, ridge(p + vec2(0.0, e)) - r0) / e;
          float k0 = fbm(vec3(p * 4.0, 7.0)); g += vec2(fbm(vec3((p + vec2(e, 0.0)) * 4.0, 7.0)) - k0, fbm(vec3((p + vec2(0.0, e)) * 4.0, 7.0)) - k0) / e * 0.6;
          float flatK = 1.0 - 0.6 * clamp(uRed * exp(-dot(p, p) / 14.0), 0.0, 1.0);                                            // a tight dome smooths the ridges
          normal = normalize(normal - 0.035 * flatK * (mat3(viewMatrix) * vec3(g.x, 0.0, g.y))); }`); };
  m.customProgramCacheKey = () => "topskin";
  const mesh = new THREE.Mesh(g, m); mesh.receiveShadow = mesh.castShadow = true; mesh.frustumCulled = false; SET.add(mesh); mesh.userData = { rest, key: "" }; return mesh; })();
function updateTop() { const key = [SS.dome, SS.domeR].join(); const U = TOP.userData; if (U.key === key) return; U.key = key; const p = TOP.geometry.attributes.position.array, r = U.rest;
  for (let i = 0; i < p.length; i += 3) { const x = r[i], z = r[i + 2], d = Math.hypot(x, z) || 1e-6, h = domeH(x, z); const st = SS.dome * 0.12 * (d / SS.domeR) * Math.exp(-(d * d) / (SS.domeR * SS.domeR));   // the skin is stretched outward over the dome
    p[i] = x + x / d * st; p[i + 1] = h; p[i + 2] = z + z / d * st; }
  TOP.geometry.attributes.position.needsUpdate = true; TOP.geometry.computeVertexNormals(); }
// the section (z = 0) and the outer sides: a grid whose top follows the surface; coloured by depth below the surface
const SECU = { uDome: { value: 0 }, uR: { value: 4.6 }, uInfl: { value: 0 }, uPocket: { value: 0 } };
const secMat = new THREE.ShaderMaterial({ uniforms: SECU, side: THREE.DoubleSide,
  vertexShader: `uniform float uDome, uR; varying vec3 vP; varying float vTop; varying vec3 vN;
    float dh(vec2 p){ return uDome * exp(-dot(p, p) / (uR * uR)); }
    void main(){ vec3 p = position; float top = dh(p.xz); float k = clamp((p.y - ${BOT.toFixed(1)}) / (0.0 - ${BOT.toFixed(1)}), 0.0, 1.0); p.y += top * pow(k, 1.6);   // layers bend with the dome, less deep down
      vTop = top; vP = vec3(position.x, position.y, position.z); vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }`,
  fragmentShader: `uniform float uInfl, uPocket; varying vec3 vP; varying float vTop; varying vec3 vN; ${NOISE}
    void main(){ float x = vP.x, z = vP.z, d = -vP.y;                     // depth below the (rest) surface, mm
      float pap = 0.14 * sin(x * 6.2832 / 0.46) + 0.05 * sin(x * 2.1);       // dermal papillae under each ridge
      float epi = 0.75 + pap; vec3 c;
      if (d < 0.18) c = mix(vec3(0.96, 0.86, 0.66), vec3(0.9, 0.76, 0.58), fbm(vec3(x * 4.0, d * 30.0, 1.0)));                 // stratum corneum
      else if (d < epi) { float cells = smoothstep(0.04, 0.11, vor(vec3(x * 9.0, d * 9.0, 2.0))); c = mix(vec3(0.94, 0.68, 0.62), vec3(0.8, 0.5, 0.5), smoothstep(0.2, epi, d)) * (0.82 + 0.22 * cells);
        c = mix(c, vec3(0.55, 0.32, 0.4), smoothstep(epi - 0.07, epi, d)); }                                                   // the basal layer: darker
      else if (d < 3.2) { float w = sin(x * 3.0 + fbm(vec3(x, d, 3.0)) * 6.0 + d * 1.4) * 0.5 + 0.5; c = mix(vec3(0.85, 0.48, 0.52), vec3(0.98, 0.78, 0.76), smoothstep(0.5, 0.95, w * (0.7 + 0.5 * fbm(vec3(x * 3.0, d * 3.0, 1.0))))); }
      else if (d < 8.0) { float v = vor(vec3(x * 0.9, d * 0.9, 4.0)); c = mix(vec3(0.99, 0.82, 0.32), vec3(1.0, 0.92, 0.6), smoothstep(0.2, 0.7, v)); c = mix(vec3(0.86, 0.52, 0.5), c, smoothstep(0.03, 0.09, v)); }
      else { c = mix(vec3(0.93, 0.89, 0.8), vec3(0.85, 0.8, 0.7), fbm(vec3(x * 2.0, d * 2.0, 9.0))); c *= 0.9 + 0.1 * sin(d * 9.0 + fbm(vec3(x, d, 2.0)) * 4.0); }   // bone of the fingertip
      // spiral sweat ducts: from the glands deep in the dermis up through the epidermis to a pore on a ridge
      for (int i = 0; i < 9; i++) { float xi = -16.0 + float(i) * 4.1 + sin(float(i) * 7.0) * 0.6; float dx = x - xi;
        if (d < 3.4) { float sp = d < epi ? 0.09 * sin(d * 28.0) : 0.05 * sin(d * 10.0); c = mix(c, vec3(0.62, 0.36, 0.52), smoothstep(0.06, 0.02, abs(dx - sp)) * 0.8); }
        float gd = length(vec2(dx, d - 3.5)); c = mix(c, vec3(0.7, 0.42, 0.6) * (0.8 + 0.4 * sin(gd * 30.0)), smoothstep(0.4, 0.3, gd) * 0.85); }
      // inflammation: the dermis around the splinter goes red
      float r = length(vec2(x + 1.0, d - 2.2)); c = mix(c, vec3(0.8, 0.14, 0.16), uInfl * smoothstep(6.0, 1.5, r) * step(0.18, d) * step(d, 8.0) * 0.65);
      float l = max(dot(normalize(vN), normalize(vec3(0.4, 0.7, 0.6))), 0.0); gl_FragColor = vec4(c * (0.5 + 0.65 * l), 1.0);
      #include <colorspace_fragment>
    }` });
const SECTION = (() => { const g = new THREE.PlaneGeometry(2 * SX, -BOT, 440, 160); g.translate(0, BOT / 2, 0); const m = new THREE.Mesh(g, secMat); m.receiveShadow = true; SET.add(m); return m; })();
const SIDES = (() => { const grp = new THREE.Group(); SET.add(grp);
  for (const [w, x, z, ry] of [[2 * SX, 0, -SZ, 0], [2 * SZ, -SX, 0, Math.PI / 2], [2 * SZ, SX, 0, Math.PI / 2]]) { const g = new THREE.PlaneGeometry(w, -BOT, 80, 40); g.translate(0, BOT / 2, 0); const m = new THREE.Mesh(g, secMat); m.position.set(x, 0, z); m.rotation.y = ry; grp.add(m); }
  return grp; })();
// the splinter in the skin (mm): a 9 mm shard, angled down into the dermis; SS.spl = how far it has been pushed back out
const SPLM = new THREE.Mesh(splinterGeo(9, 0.36), woodMat); SPLM.castShadow = true; SET.add(SPLM);
function placeSplinter() { const a = SS.splA, L = 9, dir = V(Math.cos(a), -Math.sin(a), 0).normalize(); const deep = lerp(SS.splD, -L * Math.sin(a) * 0.55, SS.spl);   // depth of the upper end
  const lift = (p) => { const k = clamp((p.y - BOT) / -BOT); p.y += domeH(p.x, 0) * Math.pow(k, 1.6); return p; };
  const top0 = V(SS.splX + SS.spl * -1.2, -deep, 0.05), bot0 = top0.clone().addScaledVector(dir, L); const top = lift(top0.clone()), bot = lift(bot0.clone());
  const d2 = bot.clone().sub(top), c = top.clone().lerp(bot, 0.5); SPLM.position.copy(c); SPLM.quaternion.setFromUnitVectors(V(0, 1, 0), d2.clone().normalize().negate()); SPLM.scale.set(1, d2.length() / L, 1); TOPU.uSpl0.value.set(top.x, 0); TOPU.uSpl1.value.set(bot.x, 0); return { top, bot, dir }; }
// bacteria (green rods), white blood cells (translucent, lobed nucleus), the pus pocket, its wall, pressure arrows
const BAC = new THREE.InstancedMesh(new THREE.CapsuleGeometry(0.035, 0.09, 4, 8), new THREE.MeshStandardMaterial({ color: 0x6fd23c, emissive: new THREE.Color(0x163a08), roughness: 0.5 }), 260); BAC.frustumCulled = false; SET.add(BAC);
const WBC = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.22, 3), new THREE.MeshPhysicalMaterial({ color: 0xfff6dc, emissive: new THREE.Color(0x2a2410), roughness: 0.25, clearcoat: 0.8, sheen: 0.8, sheenColor: new THREE.Color(0xfff0b0), transparent: true, opacity: 0.55, depthWrite: false }), 110); WBC.renderOrder = 6; WBC.frustumCulled = false; SET.add(WBC);
const NUC = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.085, 2), new THREE.MeshStandardMaterial({ color: 0x6a3aa8, emissive: new THREE.Color(0x1a0830), roughness: 0.4 }), 330); NUC.frustumCulled = false; SET.add(NUC);
const POCKET = (() => { const g = new THREE.IcosahedronGeometry(1, 5); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const v = V(p.getX(i), p.getY(i), p.getZ(i)); const k = 1 + 0.12 * Math.sin(v.x * 5 + v.y * 3) + 0.08 * Math.sin(v.z * 7 + v.x * 2); p.setXYZ(i, v.x * k, v.y * k, v.z * k); } g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshPhysicalMaterial({ color: 0xf6e08a, emissive: new THREE.Color(0x5a4410), roughness: 0.15, clearcoat: 1, transparent: true, opacity: 0.55, depthWrite: false })); m.renderOrder = 5; SET.add(m); return m; })();
const WALLC = new THREE.Mesh(new THREE.TorusGeometry(1, 0.08, 12, 64), new THREE.MeshPhysicalMaterial({ color: 0xd98ca0, roughness: 0.5, transparent: true, opacity: 0.8 })); SET.add(WALLC);
const ARROWS = (() => { const g = new THREE.Group(); SET.add(g); const shape = new THREE.Shape(); shape.moveTo(0, 0.5); shape.lineTo(0.42, -0.1); shape.lineTo(0.16, -0.1); shape.lineTo(0.16, -0.55); shape.lineTo(-0.16, -0.55); shape.lineTo(-0.16, -0.1); shape.lineTo(-0.42, -0.1); shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.12, bevelEnabled: false }); const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xbfe4ff).multiplyScalar(2.2), transparent: true, toneMapped: false, depthTest: false });
  for (let i = 0; i < 8; i++) { const m = new THREE.Mesh(geo, mat); m.renderOrder = 9; g.add(m); } g.userData.mat = mat; return g; })();
function updateInside(t, sp) { const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s = V(1, 1, 1), e = new THREE.Euler(); const mid = sp.top.clone().lerp(sp.bot, 0.55);
  // bacteria spread out from the wood
  for (let i = 0; i < BAC.count; i++) { const k = clamp(SS.bact * 1.4 - hash(i * 1.7) * 0.4) * (1 - clamp(SS.wbc * 1.3 - hash(i * 3.3) * 0.3)); const u = hash(i * 2.1), side = hash(i * 4.3) - 0.5;
    const base = sp.top.clone().lerp(sp.bot, u), off = V((hash(i * 5.5) - 0.5) * 2.6, side * 2.4, (hash(i * 6.6) - 0.5) * 0.4 + 0.25).multiplyScalar(0.3 + 0.7 * k);
    q.setFromEuler(e.set(t * 0.5 + i, i, i * 2)); s.setScalar(k > 0.02 ? 1 : 0.0001); m4.compose(base.add(off), q, s); BAC.setMatrixAt(i, m4); } BAC.instanceMatrix.needsUpdate = true;
  // white blood cells arrive from below and pack around the splinter
  for (let i = 0; i < WBC.count; i++) { const k = smooth(clamp(SS.wbc * 1.5 - hash(i * 2.3) * 0.5)); const ang = hash(i * 1.1) * TAU, rad = 0.6 + Math.sqrt(hash(i * 3.9)) * (1.2 + SS.pocket * 1.6);
    const target = mid.clone().add(V(Math.cos(ang) * rad * 1.6, Math.sin(ang) * rad * 0.9, 0.2 + hash(i * 7.1) * 0.3)); const from = V(target.x + (hash(i * 8.2) - 0.5) * 6, -7.5, 0.3);
    const p = from.lerp(target, k).add(V(Math.sin(t * 2 + i) * 0.05, Math.cos(t * 1.7 + i) * 0.05, 0)); const wob = 1 + 0.1 * Math.sin(t * 3 + i); q.setFromEuler(e.set(i, t * 0.3 + i, 0));
    s.set(wob, 1 / wob, 1).multiplyScalar(k > 0.01 ? 1 : 0.0001); m4.compose(p, q, s); WBC.setMatrixAt(i, m4);
    for (let j = 0; j < 3; j++) { const o = V(Math.cos(j * 2.1 + i) * 0.07, Math.sin(j * 2.1) * 0.05, 0.0); m4.compose(p.clone().add(o), q, s); NUC.setMatrixAt(i * 3 + j, m4); } }
  WBC.instanceMatrix.needsUpdate = NUC.instanceMatrix.needsUpdate = true;
  // the pocket of pus around the splinter, the wall the body builds around it, the pressure arrows
  POCKET.visible = SS.pocket > 0.01; POCKET.position.copy(mid).add(V(0, 0.2, -0.2)); POCKET.scale.set(2.6 * SS.pocket + 0.01, 1.5 * SS.pocket + 0.01, 1.2 * SS.pocket + 0.01); POCKET.quaternion.setFromAxisAngle(V(0, 0, 1), -SS.splA);
  WALLC.visible = SS.wall > 0.01; WALLC.position.copy(POCKET.position).add(V(0, 0, 0.15)); WALLC.scale.set(2.9 * SS.pocket * SS.wall + 0.01, 1.75 * SS.pocket * SS.wall + 0.01, 1); WALLC.rotation.set(0, 0, -SS.splA);
  ARROWS.visible = SS.press > 0.01; ARROWS.userData.mat.opacity = SS.press * (0.7 + 0.3 * Math.sin(t * 6));
  ARROWS.children.forEach((a, i) => { const ang = -Math.PI / 2 + (i - 3.5) * 0.36; const r = 3.4 + 0.35 * Math.sin(t * 6 + i); const p = POCKET.position.clone().add(V(Math.cos(ang) * r * 1.25, Math.sin(ang) * r * 0.75, 0.6));
    a.position.copy(p); a.quaternion.setFromUnitVectors(V(0, 1, 0), POCKET.position.clone().add(V(0, 1.5, 0)).sub(p).normalize()); a.scale.setScalar(0.9); }); }
const SW = (x, y, z) => SET.localToWorld(V(x, y, z));

// =====================================================================================================================
// OVERLAYS
// =====================================================================================================================
H.callouts({ cSpl: ["Splinter", "#e0b07a", "a shard of wood"], cEpi: ["Epidermis", "#f2c9a8", "outer skin"], cDer: ["Dermis", "#f4a6b0", ""], cDuct: ["Sweat duct", "#c98ed0", ""], cBone: ["Bone", "#efe6d2", "fingertip"],
  cDeep: ["Too deep to grab", "#ff8a7a", ""], cBac: ["Germs", "#8fe36a", "from the wood"], cWbc: ["White blood cells", "#fff2c8", "fight the germs"], cPus: ["Pus", "#f6e08a", "cells + fluid"],
  cWall: ["Walled off", "#e59bb0", ""], cPress: ["Pressure", "#bfe4ff", "pushes it up"], cTw: ["Tweezers", "#dfe6ee", ""] });
const pill = (s) => `<div style="padding:12px 22px;border-radius:30px;background:rgba(8,10,16,.72);border:1.5px solid rgba(255,255,255,.25);font:700 26px M;letter-spacing:.14em;color:#e8edf2">${s}</div>`;
const center = (h) => `<div style="width:1080px;text-align:center">${h}</div>`;
const card = (a, b, c = "#fff", id = "") => `<div style="width:1080px;text-align:center"><div style="display:inline-block;padding:18px 28px;border-radius:22px;background:rgba(8,10,16,.78);border:1.5px solid rgba(255,255,255,.2)"><div style="font:700 24px M;letter-spacing:.16em;color:#aab3bd">${a}</div><div ${id ? `id="${id}"` : ""} style="font:900 60px D;font-stretch:112%;color:${c};margin-top:6px">${b}</div></div></div>`;
hudEl("inside", center(pill("INSIDE THE FINGERTIP · NOT TO SCALE")), { left: "0px", top: "1120px" });
hudEl("st1", card("STEP 1", "INFECTION", "#8fe36a"), { left: "0px", top: "170px" });
hudEl("st2", card("STEP 2", "PUS", "#f6e08a"), { left: "0px", top: "170px" });
hudEl("st3", card("STEP 3", "PRESSURE", "#bfe4ff"), { left: "0px", top: "170px" });
hudEl("healed", card("WEEKS LATER", "HEALED", "#a8f0c6"), { left: "0px", top: "170px" });
hudEl("day", card("DAYS LATER", "DAY 2", "#fff", "dayN"), { left: "0px", top: "170px" });

// =====================================================================================================================
// THE FILM
// =====================================================================================================================
const A = at, E = end; window.ENDIN = 1.1; window.FADEOUT = 1.8;   // a soft ending: the end card eases in, the picture fades out slowly
function sets(s) { SPL.scale.set(1, 1, 1); STUB.visible = false; NAIL.visible = true; const hand = s === "hand"; HAND.visible = hand; SPL.visible = hand; WALL.visible = s === "wall"; if (s === "wall") HAND.visible = SPL.visible = true;
  SET.visible = s === "top" || s === "cut"; TWZ.visible = false; TOPU.uCut.value = s === "cut" ? 1 : 0; SECTION.visible = SIDES.visible = s === "cut";
  for (const o of [BAC, WBC, NUC]) o.visible = s === "cut"; if (s !== "cut") for (const o of [POCKET, WALLC, ARROWS]) o.visible = false;
  scene.background = null; BG.visible = true; if (SET.visible) camRange(0.05, 400); else camRange(0.002, 20); }
function lightHand() { H.key.color.set(0xfff1e2); H.key.intensity = 3.2; H.key.position.set(0.25, 0.3, 0.35); H.key.target.position.set(0, 0, 0); H.key.castShadow = true;
  const s = H.key.shadow.camera; Object.assign(s, { left: -0.08, right: 0.08, top: 0.08, bottom: -0.08, near: 0.05, far: 2 }); s.updateProjectionMatrix();
  H.hemi.color.set(0xa8cfff); H.hemi.groundColor.set(0x6a4a3a); H.hemi.intensity = 0.6; H.envK.value = 0.6; H.rimA.intensity = 1.0; H.rimB.intensity = 0.6; }
function lightSet() { H.key.color.set(0xfff2e6); H.key.intensity = 3.0; H.key.position.copy(SW(14, 26, 20)); H.key.target.position.copy(SW(0, -2, 0)); H.key.castShadow = true;
  const s = H.key.shadow.camera; Object.assign(s, { left: -25, right: 25, top: 25, bottom: -25, near: 1, far: 120 }); s.updateProjectionMatrix();
  H.hemi.color.set(0xb0d0ff); H.hemi.groundColor.set(0x5a3030); H.hemi.intensity = 0.55; H.envK.value = 0.7; H.rimA.intensity = 0.9; H.rimB.intensity = 0.6; }
const qTw = (tilt = 0.25, yaw = 0) => new THREE.Quaternion().setFromEuler(new THREE.Euler(tilt, yaw, 0));

const SL = { x: 0.0045, tipZ: 0.0085, ent: 0.68, a1: 0.8 };   // the plank sliver: side offset, where its tip ends under the pad, entry point along it, angle once in the skin
H.frame("", async (t) => {
  H.cam.up.set(0, 1, 0); H.zoom = 1; H.bloom.strength = 0.22; H.grade.uniforms.uVig.value = 0.3;
  // ---------- one timeline for every state (the sound script copies these times) ----------
  const T = { catchA: 1.15, awayA: 1.7, upA: 2.3, twIn: 2.6, twGrab: 3.35, twOut: 4.6, shalA: A("a1"), shalGrab: A("a1") + 2.6, shalOut: A("a1") + 4.6, deepA: A("l2"), tryA: A("l2") + 2.6, tryGrab: A("l2") + 3.6,
    bactA: A("a2"), swellA: A("l3"), pusA: A("l3") + 3.0, cellsA: A("a3"), pressA: A("l4"), wallA: A("a4"), breakA: A("a4") + 3.6, outA: A("l5"), pluck: A("l5") + 3.4, healA: A("l5") + 4.6, handA: A("a5"), clA: A("cl"), clB: A("cl") + 3.7 };
  SS.shallow = t < T.deepA ? 1 : 0;
  SS.splD = SS.shallow ? -1.2 : lerp(-1.2, 1.6, smooth(prog(t, T.deepA + 0.2, T.deepA + 2.2)));
  SS.splA = SS.shallow ? 0.28 : lerp(0.28, 0.55, smooth(prog(t, T.deepA + 0.2, T.deepA + 2.2)));
  SS.bact = prog(t, T.bactA + 0.5, T.swellA + 1); SS.wbc = prog(t, T.pusA, T.cellsA + 6); SS.pocket = smooth(prog(t, T.cellsA + 1, T.pressA + 3)) * (1 - smooth(prog(t, T.outA + 1, T.healA)));
  SS.press = win(t, T.pressA + 0.3, T.breakA, 0.5, 0.5); SS.wall = smooth(prog(t, T.wallA + 0.3, T.wallA + 2.5)) * (1 - smooth(prog(t, T.outA, T.healA)));
  SS.spl = smooth(prog(t, T.pressA + 1, T.breakA + 1.0)) * 0.6 + smooth(prog(t, T.outA, T.pluck)) * 0.28;
  SS.dome = (smooth(prog(t, T.swellA - 0.2, T.swellA + 2.6)) * 1.2 + smooth(prog(t, T.cellsA, T.pressA + 2)) * 0.8 + smooth(prog(t, T.pressA, T.breakA)) * 0.35) * (1 - 0.88 * smooth(prog(t, T.pluck, T.healA + 2.5)));
  TOPU.uRed.value = smooth(prog(t, T.swellA, T.swellA + 2.5)) * (1 - 0.85 * smooth(prog(t, T.pluck, T.healA + 2.5))); TOPU.uWhite.value = smooth(prog(t, T.wallA + 2, T.breakA + 1)) * (1 - smooth(prog(t, T.pluck - 1, T.pluck + 0.5)));
  TOPU.uShadow.value = (t > T.deepA ? 1 : 0) * (1 - smooth(prog(t, T.swellA + 1, T.swellA + 3)));
  SECU.uDome.value = SS.dome; SECU.uInfl.value = smooth(prog(t, T.bactA + 2, T.swellA + 2)) * (1 - 0.8 * smooth(prog(t, T.pluck, T.healA + 2)));
  const sp = placeSplinter(); let exitP = sp.top.clone(), out0 = false; for (let i = 0; i <= 60; i++) { const q = sp.top.clone().lerp(sp.bot, i / 60); if (q.y <= domeH(q.x, 0)) { exitP = q; out0 = i > 0; break; } }
  TOPU.uOpenP.value.set(exitP.x, 0);
  TOPU.uOpen.value = (out0 ? smooth(prog(t, T.breakA - 1, T.breakA + 0.4)) : 0) * (1 - smooth(prog(t, T.pluck + 0.5, T.healA + 2)));
  SPLM.visible = t < T.pluck + 1.5;
  // ---------- shots ----------
  const inCut = (t > T.shalA && t < T.tryA) || (t > T.bactA && t < T.swellA) || (t > T.pusA && t < T.breakA);
  if (t < T.upA) { // the wall: the finger slides up the weathered wood; a splinter catches in the pad
    sets("wall"); lightHand(); H.key.position.set(0.2, 0.35, -0.15); H.rimA.intensity = 0.7;
    // a horizontal weathered plank; the finger (pad down) drags along it, a sliver catches, the finger lifts
    WALL.rotation.set(-Math.PI / 2, 0, 0); WALL.position.set(0, -0.0203, 0.1);
    // physics of a splinter: a raised sliver points AGAINST the drag; the finger is pulled back (toward -z) onto its free tip,
    // the tip spears into the pad pointing backwards, the sliver snaps at its root (a stub stays on the plank) and rides out in the skin
    const s0 = 0.024, ease = (u) => lerp(s0, 0.0, smooth(prog(u, 0, T.catchA + 0.1)));
    const slide = ease(t), sC = ease(T.catchA), lift = smooth(prog(t, T.awayA, T.upA)) * 0.012;
    HAND.rotation.set(Math.PI / 2, 0, 0); HAND.position.set(0, lift + 0.0001, slide); HAND.updateMatrixWorld(true);
    const L = 0.009, a0 = 0.3, dd = (a) => V(0, Math.sin(a), Math.cos(a)); const B = V(SL.x, 0.0001, SL.tipZ - L * Math.cos(a0));   // root on the plank, free tip toward the finger
    const kk = smooth(prog(t, T.catchA, T.catchA + 0.35)), a = lerp(a0, SL.a1, kk);
    let C; if (t < T.catchA) C = B.clone().addScaledVector(dd(a0), L / 2);
    else { const Ent = B.clone().addScaledVector(dd(a0), SL.ent * L).add(V(0, lift, slide - sC)); C = Ent.addScaledVector(dd(a), (0.5 - SL.ent) * L); }
    SPL.visible = true; SPL.scale.set(1.35, 9 / 7, 1.35); SPL.position.copy(C); SPL.quaternion.setFromUnitVectors(V(0, 1, 0), dd(a));
    STUB.visible = t >= T.catchA; STUB.position.copy(B.clone().addScaledVector(dd(a0), 0.0007)); STUB.quaternion.setFromUnitVectors(V(0, 1, 0), dd(a0 + 0.15));
    const sh = t > T.catchA && t < T.catchA + 0.25 ? 0.0004 * Math.sin((t - T.catchA) * 90) : 0; const cz = 0.25 * slide + 0.002; NAIL.visible = false;
    const pk = smooth(prog(t, T.catchA + 0.3, T.upA)); look(V(0.085 + sh, 0.011 + lift * 0.15, cz - 0.003), V(0.0, 0.002 + lift * 0.7, cz - 0.001).lerp(C, pk * 0.8), lerp(38, 33, smooth(prog(t, 0, T.catchA))) - pk * 9); flash(t, T.catchA, 0.12, 6);
  } else if (t < T.shalA) { // the fingertip, splinter sticking out; tweezers come in, grab, pull it out
    sets("hand"); lightHand(); HAND.position.set(0, 0, 0); HAND.rotation.set(0, 0, 0); HAND.updateMatrixWorld(true); WALL.visible = false;
    const pull = smooth(prog(t, T.twGrab + 0.15, T.twOut)); const dir = V(0.75, 0.45, 0.5).normalize(); SPL.position.copy(V(0.0005, 0.001, 0.0016).addScaledVector(dir, pull * 0.009)); SPL.quaternion.setFromUnitVectors(V(0, 1, 0), dir); SPL.visible = t < T.shalA - 0.3;
    const tip = SPL.position.clone().addScaledVector(dir, 0.0026); const inK = smooth(prog(t, T.twIn, T.twGrab)); const twPos = tip.clone().add(V(0.0, 0.04 * (1 - inK), 0.03 * (1 - inK))).addScaledVector(dir, pull * 0.0);
    tweezers(t < T.twGrab ? 0.15 : 0.92, twPos, new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), V(0, 0.8, 0.6).normalize()), 1);
    move(t, T.upA, T.shalA, [V(0.006, 0.006, 0.07), V(0, 0.004, 0.002), 30], [V(0.012, 0.009, 0.05), V(0.0005, 0.004, 0.003), 30], 0);
    callout("cSpl", t, T.upA + 0.2, T.twIn + 0.3, SPL.position.clone().addScaledVector(dir, 0.002), 760, 1000); callout("cTw", t, T.twIn + 0.3, T.twGrab + 0.6, twPos.clone().add(V(0, 0.01, 0.008)), 300, 760);
  } else if (inCut) { // inside the fingertip
    sets("cut"); lightSet(); updateTop(); updateInside(t, sp); hudShow("inside", 1);
    const a0 = t < T.tryA ? T.shalA : t < T.swellA ? T.bactA : T.pusA, b0 = t < T.tryA ? T.tryA : t < T.swellA ? T.swellA : T.breakA, k = prog(t, a0, b0);
    const yaw = lerp(-0.25, 0.25, k); move(t, a0, b0, [SW(Math.sin(yaw) * 34 + 1.5, 4, Math.cos(yaw) * 34), SW(1.5, -3.6, 0), 34], [SW(Math.sin(yaw + 0.08) * 27 + 1.8, 2.6, Math.cos(yaw + 0.08) * 27), SW(1.8, -3.0, 0), 34], 0);
    if (t < T.deepA) { // the shallow one: tweezers reach in and slide it out
      const g = smooth(prog(t, T.shalGrab + 0.2, T.shalOut)); SS.splX = -3.2 - g * 6; const twK = smooth(prog(t, T.shalA + 1, T.shalGrab)); const tipW = SW(sp.top.x - 0.1, sp.top.y + 0.1, 0.4);
      tweezers(t < T.shalGrab ? 0.1 : 0.95, tipW.clone().add(V(0, (1 - twK) * 50, 0)), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, 0.75)), 1000);
      callout("cEpi", t, T.shalA + 0.3, T.shalA + 3.5, SW(8, -0.3, 0), 760, 760); callout("cSpl", t, T.shalA + 0.6, T.shalGrab, SW(sp.top.x + 2, sp.top.y - 0.4, 0.3), 300, 1000); callout("cDuct", t, T.shalA + 1.5, T.shalOut, SW(-11.6, -1.5, 0), 300, 1390); }
    else if (t < T.tryA) { SS.splX = -0.6; callout("cDeep", t, T.deepA + 1.2, T.tryA, SW(sp.top.x + 3, sp.top.y - 1.5, 0.3), 760, 1000); callout("cDer", t, T.deepA + 0.4, T.tryA, SW(9, -2.2, 0), 760, 760); callout("cBone", t, T.deepA + 0.8, T.tryA, SW(9, -9.5, 0), 760, 1390); }
    else if (t < T.swellA) { SS.splX = -0.6; callout("cBac", t, T.bactA + 1.2, T.swellA, SW(sp.top.x + 3.5, sp.top.y - 1.2, 0.5), 760, 1000); hudShow("st1", win(t, T.bactA + 0.3, T.swellA)); }
    else { SS.splX = -0.6; callout("cWbc", t, T.cellsA - 0.5, T.cellsA + 4, SW(sp.top.x + 4.2, sp.top.y - 2.2, 0.5), 760, 1000); callout("cPus", t, T.cellsA + 3.5, T.pressA, POCKET.position.clone().add(SET.position).add(V(1.5, 0.5, 0.5)), 300, 760);
      callout("cPress", t, T.pressA + 1, T.wallA, SW(sp.top.x + 3, sp.top.y - 4.5, 0.6), 760, 1390); callout("cWall", t, T.wallA + 1, T.breakA, WALLC.position.clone().add(SET.position).add(V(2.5, 0, 0.2)), 300, 1390);
      hudShow("st2", win(t, T.pusA, T.pressA)); hudShow("st3", win(t, T.pressA, T.breakA)); }
  } else if (t < T.handA) { // ON THE SKIN (macro): failed grab, swelling, whitehead, the splinter coming out, plucked, healing
    sets("top"); lightSet(); updateTop(); SS.splX = -0.6; SECTION.visible = false;
    const shot = t < T.bactA ? 0 : t < T.pusA ? 1 : 2;
    if (shot === 0) { // tweezers try and slip on the skin
      move(t, T.tryA, T.bactA, [SW(0.5, 4.8, 17), SW(-1.5, 0.2, 0), 32], [SW(0.2, 4.0, 14), SW(-1.6, 0.1, 0), 32], 0); const k = prog(t, T.tryA, T.bactA);
      const slip = t > T.tryGrab ? smooth(prog(t, T.tryGrab, T.tryGrab + 0.35)) : 0; tweezers(t < T.tryGrab ? 0.1 : 0.98, SW(-1.8, 0.2 + (1 - smooth(prog(t, T.tryA, T.tryGrab))) * 40 + slip * 3, 0.2), new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.5, 0, 0.1)), 1000);
      callout("cDeep", t, T.tryA + 0.4, T.bactA, SW(-2, 0, 0), 760, 1000); }
    else if (shot === 1) move(t, T.swellA, T.pusA, [SW(0.5, 2.6, 15), SW(0, 0.6, 0), 30], [SW(-0.5, 2.4, 11.5), SW(0, 1.0, 0), 30], 0);
    else { const a0 = t < T.outA ? T.breakA : T.outA, b0 = t < T.outA ? T.outA : T.handA; move(t, a0, b0, t < T.outA ? [SW(2.5, 9.5, 11), SW(-1.4, 2.0, 0), 30] : [SW(2.0, 9.0, 10.5), SW(-1.4, 2.0, 0), 30], t < T.outA ? [SW(1.6, 8.0, 8.5), SW(-1.5, 2.1, 0), 30] : [SW(0.6, 9.0, 16), SW(-0.8, 0.6, 0), 30], 0);
      if (t > T.outA) { hudShow("day", win(t, T.outA + 0.3, T.handA)); H.$("dayN").textContent = `DAY ${Math.round(lerp(2, 9, smooth(prog(t, T.outA, T.healA + 1))))}`; }
      if (t > T.pluck - 1.2 && t < T.pluck + 1.6) { const k = smooth(prog(t, T.pluck - 1.2, T.pluck)), up = smooth(prog(t, T.pluck, T.pluck + 1.4)); const tipW = SW(sp.top.x, sp.top.y, 0.2);
        tweezers(t < T.pluck ? 0.1 : 0.95, tipW.clone().add(V(0, (1 - k) * 40 + up * 30, 0)), new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.4, 0, 0.15)), 1000);
        if (t > T.pluck) { SPLM.position.add(V(0, up * 30, 0)); } } }
  } else { // the healthy fingertip
    if (t < T.clA) { sets("hand"); lightHand(); HAND.position.set(0, 0, 0); HAND.rotation.set(0, 0, 0); SPL.visible = false; WALL.visible = false; const k = prog(t, T.handA, T.clA);
      look(V(0.03 * Math.sin(k * 1.2 - 0.3), 0.004 + k * 0.01, 0.06 + k * 0.03), V(0, 0.002, 0), 30); }
    else if (t < T.clB) { // CONCLUSION 1: inside the healed fingertip, every layer intact again, no germs, no pus; the camera drifts back
      sets("cut"); lightSet(); H.key.color.set(0xffe2c4); Object.assign(SS, { dome: 0, bact: 0, wbc: 0, pocket: 0, wall: 0, press: 0 }); SECU.uDome.value = 0; SECU.uInfl.value = 0;
      TOPU.uRed.value = 0; TOPU.uWhite.value = 0; TOPU.uOpen.value = 0; TOPU.uShadow.value = 0; updateTop(); updateInside(t, sp); SPLM.visible = false; for (const o of [BAC, WBC, NUC, POCKET, WALLC, ARROWS]) o.visible = false;
      hudShow("healed", win(t, T.clA + 0.4, T.clB, 0.5, 0.5));
      move(t, T.clA, T.clB, [SW(-4, 2.5, 26), SW(0.5, -3.4, 0), 34], [SW(5, 4.0, 29), SW(1.8, -3.4, 0), 34], 0); }
    else { // CONCLUSION 2: the finger rests on the same plank, nothing in it; the camera rises away, warm light, the picture settles
      sets("wall"); lightHand(); H.key.color.set(0xffd2a6); H.key.position.set(0.2, 0.3, -0.12); H.rimA.intensity = 0.8; SPL.visible = false; NAIL.visible = false;
      WALL.rotation.set(-Math.PI / 2, 0, 0); WALL.position.set(0, -0.0203, 0.1); HAND.rotation.set(Math.PI / 2, 0, 0); HAND.position.set(0, 0.0001, 0.004); HAND.updateMatrixWorld(true);
      const k = smooth(prog(t, T.clB, E("end") + 1)); look(V(lerp(0.07, 0.13, k), lerp(0.01, 0.06, k), lerp(0.006, 0.035, k)), V(0, lerp(0.003, 0.012, k), lerp(0.002, -0.006, k)), 34); }
  }
  if (window.DBG && window.DBG[0]) { const d = window.DBG[0].split(",").map(Number); look(V(d[0], d[1], d[2]), V(d[3], d[4], d[5]), d[6]); }
});
await H.ready();
