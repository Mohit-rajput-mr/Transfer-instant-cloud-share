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
const BG = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: false, uniforms: { uK: { value: 1 }, uSpace: { value: 0 } },
  vertexShader: `varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0); gl_Position = p.xyww; }`,
  fragmentShader: `uniform float uK, uSpace; varying vec3 vD; ${NOISE} void main(){ vec3 d = normalize(vD); float y = d.y;
    vec3 c = mix(vec3(0.16, 0.42, 0.72), vec3(0.32, 0.66, 0.92), smoothstep(-0.6, 0.5, y)); c *= 0.85 + 0.25 * smoothstep(-0.2, 0.9, dot(d, normalize(vec3(-0.3, 0.4, 0.8))));
    if (uSpace > 0.0) { float n = fbm(d * 2.6 + 4.0), m = fbm(d * 7.0 + 9.0);                       // the inside shots: a deep-blue starry nebula
      vec3 sp = vec3(0.01, 0.035, 0.11) + vec3(0.04, 0.22, 0.48) * pow(n, 2.2) * 2.2 + vec3(0.1, 0.35, 0.6) * pow(m, 4.0) * 1.4;
      vec3 q = d * 170.0, i = floor(q), f = fract(q); float h = hh(i); vec3 o = vec3(hh(i + 3.1), hh(i + 7.7), hh(i + 11.3)) * 0.6 + 0.2;
      sp += vec3(0.85, 0.92, 1.0) * step(0.975, h) * smoothstep(0.16, 0.0, length(f - o)) * (0.6 + 1.4 * hh(i + 5.0));
      c = mix(c, sp, uSpace); }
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
function spikeGeo(L = 1, R = 0.05) { const g = new THREE.CylinderGeometry(1, 1, 1, 22, 90, false); const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const y = p.getY(i) + 0.5, a = Math.atan2(p.getZ(i), p.getX(i)), rim = Math.hypot(p.getX(i), p.getZ(i)) > 0.5;
    const taper = Math.pow(clamp(y * 1.02), 0.85) * (1 - 0.06 * Math.sin(y * 9.0 + 1.3)) * (1 - 0.4 * smooth(clamp((y - 0.82) / 0.18)));   // needle point at the bottom, a splintered narrower top                       // needle point at the bottom
    const groove = 1 + 0.1 * Math.sin(a * 9 + y * 2.0 + hash(Math.round(a * 3)) * 2) + 0.05 * Math.sin(a * 23 + y * 6) + 0.05 * (hash(i * 7) - 0.5);
    let r = R * Math.max(0.012, taper) * groove * (rim ? 1 : 0); let yy = y;
    if (y > 0.98 && !rim) yy = 1 + 0.03 * (hash(Math.round(a * 4) * 13) - 0.5);                                  // a torn, uneven top end
    else if (y > 0.98) yy = 1 + 0.04 * Math.sin(a * 5) * (hash(Math.round(a * 6)) - 0.3);
    p.setXYZ(i, Math.cos(a) * r * 1.15, (yy - 0.5) * L, Math.sin(a) * r * 0.9); } g.computeVertexNormals(); return g; }
const spikeMat = new THREE.MeshStandardMaterial({ map: tex("kit/ph/weathered_planks/weathered_planks_diff_2k.jpg", true, 0.25, 3.0), color: 0xb4a08e, roughness: 0.85,
  normalMap: tex("kit/ph/weathered_planks/weathered_planks_nor_gl_2k.jpg", false, 0.25, 3.0), normalScale: new THREE.Vector2(2.2, 2.2) });
const woodMat = new THREE.MeshStandardMaterial({ map: tex("kit/ph/weathered_planks/weathered_planks_diff_2k.jpg", true, 0.12, 1.6), color: 0xffd6a4, roughness: 0.75, normalMap: tex("kit/ph/weathered_planks/weathered_planks_nor_gl_2k.jpg", false, 0.12, 1.6) });
const SPL = new THREE.Mesh(spikeGeo(0.007, 0.0004), spikeMat); SPL.castShadow = true; scene.add(SPL);   // 6 mm shard at metre scale (in the finger)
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
