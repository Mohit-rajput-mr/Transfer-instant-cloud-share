
// =====================================================================================================================
// THE SKIN SET (millimetres, far from the hand): one block of fingertip skin. Its TOP is the skin surface (fingerprint
// ridges, sweat pores); in the inside shots the front half is cut away at z = 0 and the SECTION shows the layers:
// stratum corneum, living epidermis on dermal papillae, spiral sweat ducts, dermis, fat lobules, the bone of the fingertip.
// Everything follows the same height field, so a swelling lifts the surface AND bends every layer below it.
// =====================================================================================================================
const SET = new THREE.Group(); scene.add(SET); SET.position.set(5, 0, 0); SET.visible = false;
const SX = 22, SZ = 15, BOT = -11;                                            // half size (mm), bottom depth
const SS = { dome: 0, domeR: 4.6, red: 0, white: 0, open: 0, cut: 0, pocket: 0, wall: 0, press: 0, bact: 0, wbc: 0, spl: 0, splA: 0.55, splX: -3.2, splD: 1.6, shallow: 0, fade: 0, dip: 0, dipX: 0 };
const domeH = (x, z) => SS.dome * Math.exp(-(x * x + z * z) / (SS.domeR * SS.domeR));
// the top surface: high-res grid, displaced on the CPU (material coordinates: ridges/pores stretch with the dome)
const TOPU = { uRed: { value: 0 }, uWhite: { value: 0 }, uOpen: { value: 0 }, uOpenP: { value: new THREE.Vector2(0, 0) }, uCut: { value: 0 }, uShadow: { value: 0 }, uSpl0: { value: new THREE.Vector2(0, 0) }, uSpl1: { value: new THREE.Vector2(0, 0) }, uHole: { value: 0 }, uHoleP: { value: new THREE.Vector2(0, 0) } };
const TOP = (() => { const N = 420, M = 300, g = new THREE.PlaneGeometry(2 * SX, 2 * SZ, N, M); g.rotateX(-Math.PI / 2);
  const rest = g.attributes.position.array.slice(); g.setAttribute("rest", new THREE.BufferAttribute(rest.slice(), 3));
  const m = new THREE.MeshPhysicalMaterial({ color: 0xf0b4a2, roughness: 0.55, sheen: 0.5, sheenColor: new THREE.Color(0xff9c86), sheenRoughness: 0.5, clearcoat: 0.15, clearcoatRoughness: 0.4, side: THREE.DoubleSide });
  m.onBeforeCompile = (s) => { Object.assign(s.uniforms, TOPU);
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nattribute vec3 rest; varying vec3 vR;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvR = rest;");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>\n${NOISE}\nvarying vec3 vR; uniform float uRed, uWhite, uOpen, uCut, uShadow, uHole; uniform vec2 uOpenP, uSpl0, uSpl1, uHoleP;
      float vedge(vec2 p){ vec2 i = floor(p), f = fract(p); float d1 = 9.0, d2 = 9.0; for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) { vec2 g = vec2(float(x), float(y));
        vec2 o = vec2(hh(vec3(i + g, 1.0)), hh(vec3(i + g, 7.0))) * 0.85 + 0.075; float d = length(g + o - f); if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d; } return d2 - d1; }
      // skin micro-relief: polygonal plates split by fine creases (two scales), the crackled look of skin up close
      float ridge(vec2 p){ vec2 w = p + 0.25 * vec2(fbm(vec3(p * 1.3, 1.0)), fbm(vec3(p * 1.3, 4.0)));
        float a = smoothstep(0.0, 0.1, vedge(w * 4.8)), b = smoothstep(0.0, 0.08, vedge(w * 12.0 + 3.0)); return (a * (0.55 + 0.45 * b)) * 2.0 - 1.0; }
      float segD(vec2 p, vec2 a, vec2 b){ vec2 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0); return length(pa - ba * h); }`)
      .replace("#include <clipping_planes_fragment>", "#include <clipping_planes_fragment>\nif (uCut > 0.5 && vR.z > 0.0) discard;")
      .replace("#include <color_fragment>", `#include <color_fragment>
        { vec2 p = vR.xz; float n = fbm(vec3(p * 0.6, 2.0)), f = fbm(vec3(p * 6.0, 3.0)); vec3 c = diffuseColor.rgb * (0.9 + 0.18 * n);
          float rg = ridge(p); c = mix(c * vec3(0.93, 0.7, 0.66), c * (1.0 + 0.05 * f), smoothstep(-1.0, 0.0, rg));      // plates pale, creases red-brown
          float hd = length(p - uHoleP); c = mix(c, c * vec3(0.78, 0.5, 0.48), uHole * smoothstep(0.9, 0.3, hd)); c = mix(c, vec3(0.16, 0.07, 0.06), uHole * smoothstep(0.3, 0.16, hd));   // the entry wound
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
          normal = normalize(normal - 0.03 * flatK * (mat3(viewMatrix) * vec3(g.x, 0.0, g.y))); }`); };
  m.customProgramCacheKey = () => "topskin";
  const mesh = new THREE.Mesh(g, m); mesh.receiveShadow = mesh.castShadow = true; mesh.frustumCulled = false; SET.add(mesh); mesh.userData = { rest, key: "" }; return mesh; })();
function updateTop() { const key = [SS.dome, SS.domeR, SS.dip.toFixed(3), SS.dipX.toFixed(2)].join(); bendVessels(); const U = TOP.userData; if (U.key === key) return; U.key = key; const p = TOP.geometry.attributes.position.array, r = U.rest;
  for (let i = 0; i < p.length; i += 3) { const x = r[i], z = r[i + 2], d = Math.hypot(x, z) || 1e-6, h = domeH(x, z) - SS.dip * Math.exp(-((x - SS.dipX) ** 2 + z * z) / 0.6); const st = SS.dome * 0.12 * (d / SS.domeR) * Math.exp(-(d * d) / (SS.domeR * SS.domeR));   // the skin is stretched outward over the dome
    p[i] = x + x / d * st; p[i + 1] = h; p[i + 2] = z + z / d * st; }
  TOP.geometry.attributes.position.needsUpdate = true; TOP.geometry.computeVertexNormals(); }
// the section (z = 0) and the outer sides: a grid whose top follows the surface; coloured by depth below the surface
const SECU = { uDome: { value: 0 }, uR: { value: 4.6 }, uInfl: { value: 0 }, uPocket: { value: 0 }, uDip: { value: 0 }, uDipX: { value: 0 } };
const secMat = new THREE.ShaderMaterial({ uniforms: SECU, side: THREE.DoubleSide,
  vertexShader: `uniform float uDome, uR, uDip, uDipX; varying vec3 vP; varying float vTop; varying vec3 vN;
    float dh(vec2 p){ return uDome * exp(-dot(p, p) / (uR * uR)); }
    void main(){ vec3 p = position; float top = dh(p.xz); float k = clamp((p.y - ${BOT.toFixed(1)}) / (0.0 - ${BOT.toFixed(1)}), 0.0, 1.0); p.y += top * pow(k, 1.6) - uDip * exp(-(pow(p.x - uDipX, 2.0) + p.z * p.z) / 0.6) * pow(k, 6.0);   // layers bend with the dome, less deep down
      vTop = top; vP = vec3(position.x, position.y, position.z); vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }`,
  fragmentShader: `uniform float uInfl, uPocket; varying vec3 vP; varying float vTop; varying vec3 vN; ${NOISE}
    float vedge(vec2 p, out float f1){ vec2 i = floor(p), f = fract(p); float d1 = 9.0, d2 = 9.0; for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) { vec2 g = vec2(float(x), float(y));
      vec2 o = vec2(hh(vec3(i + g, 2.0)), hh(vec3(i + g, 9.0))) * 0.8 + 0.1; float d = length(g + o - f); if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d; } f1 = d1; return d2 - d1; }
    void main(){ float x = vP.x, z = vP.z, d = -vP.y;                     // depth below the (rest) surface, mm
      float epi = 1.45 + 0.12 * sin(x * 1.3) + 0.12 * fbm(vec3(x * 1.5, 0.0, 3.0)); vec3 c; float wet = 0.0;
      if (d < epi) {                                                         // epidermis: thick, tan-brown, layered and fibrous
        float st = fbm(vec3(x * 0.9, d * 9.0 + fbm(vec3(x * 0.5, d, 1.0)) * 3.0, 1.0)), fi = sin(d * 48.0 + fbm(vec3(x * 2.0, d * 4.0, 2.0)) * 7.0) * 0.5 + 0.5;
        c = mix(vec3(0.34, 0.21, 0.13), vec3(0.66, 0.47, 0.32), st) * (0.8 + 0.28 * fi);
        c = mix(c, vec3(0.72, 0.56, 0.42), smoothstep(0.12, 0.0, d) * 0.6);                                                   // the thin bright surface
        c = mix(c, vec3(0.32, 0.2, 0.15), smoothstep(epi - 0.14, epi, d) * 0.7); }                                             // its dark lower edge
      else if (d < 6.2) {                                                    // dermis: glossy pink, a network of magenta cell walls
        float f1; vec2 w = vec2(x, d) * 1.15 + 0.35 * vec2(fbm(vec3(x * 0.7, d * 0.7, 5.0)), fbm(vec3(x * 0.7, d * 0.7, 8.0)));
        float e = vedge(w, f1), e2 = vedge(w * 2.6 + 4.0, f1);
        c = mix(vec3(0.96, 0.42, 0.55), vec3(1.0, 0.66, 0.72), smoothstep(0.1, 0.6, e) * 0.75);                                  // puffy cell centres lighter
        c = mix(c, vec3(0.78, 0.08, 0.38), smoothstep(0.13, 0.0, e) * 0.95); c = mix(c, vec3(0.86, 0.22, 0.5), smoothstep(0.06, 0.0, e2) * 0.5);
        c = mix(c, vec3(0.84, 0.36, 0.45), smoothstep(epi + 0.25, epi, d) * 0.6); wet = smoothstep(0.2, 0.6, e); }
      else if (d < 6.9) { c = mix(vec3(0.84, 0.76, 0.92), vec3(0.93, 0.86, 0.97), fbm(vec3(x * 1.5, d * 6.0, 6.0))); }          // a pale lavender band
      else if (d < 9.4) { c = mix(vec3(0.93, 0.76, 0.84), vec3(0.98, 0.86, 0.9), fbm(vec3(x * 0.8, d * 3.0, 7.0)));            // hypodermis: soft lilac-pink, faint fibres
        c *= 0.92 + 0.08 * sin(x * 2.0 + d * 5.0 + fbm(vec3(x, d, 3.0)) * 5.0); }
      else { float v = vor(vec3(x * 0.95, d * 0.95, 4.0)); c = mix(vec3(0.98, 0.62, 0.2), vec3(1.0, 0.86, 0.32), smoothstep(0.15, 0.75, v)); c = mix(vec3(0.85, 0.45, 0.16), c, smoothstep(0.03, 0.1, v)); }   // fat: yellow lobules
      // inflammation: the dermis around the splinter goes red
      float r = length(vec2(x + 1.0, d - 2.2)); c = mix(c, vec3(0.8, 0.14, 0.16), uInfl * smoothstep(6.0, 1.5, r) * step(0.18, d) * step(d, 8.0) * 0.65);
      c = pow(c, vec3(2.2));                                       // the palette above is written in sRGB
      float l = max(dot(normalize(vN), normalize(vec3(0.4, 0.7, 0.6))), 0.0); c = c * (0.6 + 0.65 * l) + vec3(0.05, 0.03, 0.04) * wet * 0.6; gl_FragColor = vec4(c, 1.0);
      #include <colorspace_fragment>
    }` });
const SECTION = (() => { const g = new THREE.PlaneGeometry(2 * SX, -BOT, 440, 160); g.translate(0, BOT / 2, 0); const m = new THREE.Mesh(g, secMat); m.receiveShadow = true; SET.add(m); return m; })();
const SIDES = (() => { const grp = new THREE.Group(); SET.add(grp);
  for (const [w, x, z, ry] of [[2 * SX, 0, -SZ, 0], [2 * SZ, -SX, 0, Math.PI / 2], [2 * SZ, SX, 0, Math.PI / 2]]) { const g = new THREE.PlaneGeometry(w, -BOT, 80, 40); g.translate(0, BOT / 2, 0); const m = new THREE.Mesh(g, secMat); m.position.set(x, 0, z); m.rotation.y = ry; grp.add(m); }
  return grp; })();
// blood vessels (glossy red arteries, blue veins) lying on the cut face, and fat globules along the bottom: they bend with the dome too
const VESS = (() => { const grp = new THREE.Group(); SET.add(grp); const mk = (c) => new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.12 });
  const red = mk(0xd3161e), blue = mk(0x1d3fd6);
  const path = (y0, amp, ph, z) => new THREE.CatmullRomCurve3(Array.from({ length: 41 }, (_, i) => { const x = -SX + 0.3 + i * (2 * SX - 0.6) / 40; return V(x, y0 + amp * Math.sin(x * 0.33 + ph) + 0.22 * Math.sin(x * 0.85 + ph * 2), z); }));
  const add = (curve, r, mat) => { const g = new THREE.TubeGeometry(curve, 260, r, 14, false); g.userData.rest = g.attributes.position.array.slice(); const m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; grp.add(m); };
  add(path(-7.25, 0.45, 0.0, 0.34), 0.3, red); add(path(-7.75, 0.4, 1.9, 0.62), 0.28, blue); add(path(-8.9, 0.5, 3.3, 0.4), 0.27, red); add(path(-9.35, 0.45, 4.6, 0.66), 0.25, blue);
  for (const [x0, y0, x1, y1, m] of [[2.6, -7.6, 3.4, -10.6, blue], [4.8, -7.2, 5.3, -10.7, red], [-9.5, -7.1, -8.6, -5.4, red], [12.5, -7.7, 13.2, -6.0, blue], [-4.0, -9.2, -3.2, -10.8, red]])
    add(new THREE.CatmullRomCurve3([V(x0, y0, 0.5), V((x0 + x1) / 2 + 0.5, (y0 + y1) / 2, 0.55), V(x1, y1, 0.5)]), 0.17, m);
  const fat = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 3), new THREE.MeshPhysicalMaterial({ color: 0xffc83a, roughness: 0.3, clearcoat: 0.8, emissive: new THREE.Color(0x3a2400) }), 90);
  const m4 = new THREE.Matrix4(); for (let i = 0; i < 90; i++) { const r = 0.35 + hash(i * 3.3) * 0.4; m4.compose(V(-SX + hash(i * 1.7) * 2 * SX, -10.75 + hash(i * 5.1) * 1.1, 0.05 + hash(i * 2.9) * 0.3), new THREE.Quaternion(), V(r, r * 0.9, r)); fat.setMatrixAt(i, m4); }
  fat.castShadow = true; grp.add(fat); return grp; })();
function bendVessels() { for (const m of VESS.children) { if (!m.geometry.userData.rest) continue; const r = m.geometry.userData.rest, p = m.geometry.attributes.position.array;
  for (let i = 0; i < p.length; i += 3) { const k = clamp((r[i + 1] - BOT) / -BOT); p[i + 1] = r[i + 1] + domeH(r[i], 0) * Math.pow(k, 1.6); } m.geometry.attributes.position.needsUpdate = true; } }
// the splinter in the skin (mm): a 9 mm shard, angled down into the dermis; SS.spl = how far it has been pushed back out
const SPLM = new THREE.Mesh(spikeGeo(9, 0.27), spikeMat); SPLM.castShadow = true; SET.add(SPLM);
function placeSplinter() { const a = SS.splA, L = 9, dir = V(Math.cos(a), -Math.sin(a), 0).normalize(); const deep = lerp(SS.splD, -L * Math.sin(a) * 0.3, SS.spl);   // depth of the upper end
  const lift = (p) => { const k = clamp((p.y - BOT) / -BOT); p.y += domeH(p.x, 0) * Math.pow(k, 1.6); return p; };
  const top0 = V(SS.splX + SS.spl * -1.2, -deep, 0.05), bot0 = top0.clone().addScaledVector(dir, L); const top = lift(top0.clone()), bot = lift(bot0.clone());
  const d2 = bot.clone().sub(top), c = top.clone().lerp(bot, 0.5); SPLM.position.copy(c); SPLM.quaternion.setFromUnitVectors(V(0, 1, 0), d2.clone().normalize().negate()); SPLM.scale.set(1, d2.length() / L, 1); TOPU.uSpl0.value.set(top.x, 0); TOPU.uSpl1.value.set(bot.x, 0); return { top, bot, dir }; }
// bacteria (green rods), white blood cells (translucent, lobed nucleus), the pus pocket, its wall, pressure arrows
const BAC = new THREE.InstancedMesh(new THREE.CapsuleGeometry(0.035, 0.09, 4, 8), new THREE.MeshStandardMaterial({ color: 0x6fd23c, emissive: new THREE.Color(0x163a08), roughness: 0.5 }), 260); BAC.frustumCulled = false; SET.add(BAC);
const WBC = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.16, 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.0, 0.82, 0.18).multiplyScalar(2.4), toneMapped: false }), 110); WBC.frustumCulled = false; SET.add(WBC);   // white cells: glowing yellow points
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
    s.setScalar((0.55 + 0.9 * hash(i * 9.3)) * (0.85 + 0.15 * Math.sin(t * 5 + i)) * (k > 0.01 ? 1 : 0.0001)); m4.compose(p, q, s); WBC.setMatrixAt(i, m4);
    for (let j = 0; j < 3; j++) { const o = V(Math.cos(j * 2.1 + i) * 0.07, Math.sin(j * 2.1) * 0.05, 0.0); m4.compose(p.clone().add(o), q, s); NUC.setMatrixAt(i * 3 + j, m4); } }
  WBC.instanceMatrix.needsUpdate = NUC.instanceMatrix.needsUpdate = true;
  // the pocket of pus around the splinter, the wall the body builds around it, the pressure arrows
  POCKET.visible = SS.pocket > 0.01; POCKET.position.copy(mid).add(V(0, 0.2, -0.2)); POCKET.scale.set(2.6 * SS.pocket + 0.01, 1.5 * SS.pocket + 0.01, 1.2 * SS.pocket + 0.01); POCKET.quaternion.setFromAxisAngle(V(0, 0, 1), -SS.splA);
  WALLC.visible = SS.wall > 0.01; WALLC.position.copy(POCKET.position).add(V(0, 0, 0.15)); WALLC.scale.set(2.9 * SS.pocket * SS.wall + 0.01, 1.75 * SS.pocket * SS.wall + 0.01, 1); WALLC.rotation.set(0, 0, -SS.splA);
  ARROWS.visible = SS.press > 0.01; ARROWS.userData.mat.opacity = SS.press * (0.7 + 0.3 * Math.sin(t * 6));
  ARROWS.children.forEach((a, i) => { const ang = -Math.PI / 2 + (i - 3.5) * 0.36; const r = 3.4 + 0.35 * Math.sin(t * 6 + i); const p = POCKET.position.clone().add(V(Math.cos(ang) * r * 1.25, Math.sin(ang) * r * 0.75, 0.6));
    a.position.copy(p); a.quaternion.setFromUnitVectors(V(0, 1, 0), POCKET.position.clone().add(V(0, 1.5, 0)).sub(p).normalize()); a.scale.setScalar(0.9); }); }
const SW = (x, y, z) => SET.localToWorld(V(x, y, z));
