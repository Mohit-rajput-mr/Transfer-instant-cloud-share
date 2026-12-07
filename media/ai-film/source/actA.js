// ACT A — sand → melt → crystal → wafer → light → die (lines a1–a6).
// Units: scene A1 is a macro set (1 unit ≈ 0.4 mm, the hero grain); A2–A3 a Czochralski furnace (1 unit ≈ 10 cm);
// A4 a multi-wire saw; A5 an EUV scanner; A6 dicing + package. Each set lives far from the others; one is visible at a time.
import { THREE, H } from "./kit/hd.js";
import { G, R, tex, grainGeo, noise3, siliconMat, irisMat, meltMat, skyDome, DIE } from "./common.js";
const { V, clamp, ease, smooth, out, back, lerp, win, prog, at, end, look, move } = H;
const TAU = Math.PI * 2;

// ================================================================ A1 — BLACK VOLCANIC SAND at sunrise (macro), one frosted quartz grain as the hero
// owner 2026-12-07: not the same sand as the sand-chip film, and real sand (not glass) → basalt beach sand, cyan glow inside (AI colour)
const A1 = G("A1"); A1.position.set(0, 0, 0);
const sky = skyDome(260, "qwantani_sunrise_puresky"); A1.add(sky);
// sand bed: the photo-scanned sand texture for the far bed, thousands of real 3D grains near the hero
const bedT = ["diff", "nor_gl", "rough"].map((k, i) => tex(`kit/ph/coast_sand_05/coast_sand_05_${k}_1k.jpg`, i === 0, 26));
const bed = new THREE.Mesh(new THREE.PlaneGeometry(400, 400, 1, 1), new THREE.MeshStandardMaterial({ map: bedT[0], normalMap: bedT[1], roughnessMap: bedT[2], color: 0x3c3d42, roughness: 0.85, normalScale: new THREE.Vector2(1.4, 1.4) }));
bed.rotation.x = -Math.PI / 2; bed.receiveShadow = true; A1.add(bed);
// far dunes: wind ridges (sharp crest, gentle windward slope), sand texture, fading into haze
const duneG = new THREE.PlaneGeometry(900, 260, 360, 90); { const p = duneG.attributes.position, n = noise3(5);
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); const ph = (x * 0.012 + n(x * 0.004, y * 0.01, 0) * 1.3) % 1;
    const ridge = Math.pow(Math.abs(Math.sin((x * 0.011 + y * 0.004 + n(x * 0.003, y * 0.006, 2) * 1.6) * Math.PI)), 1.6);
    p.setZ(i, (ridge * 26 + n.fbm(x * 0.008, y * 0.008, 1, 4) * 14) * clamp((y + 130) / 120) + ph * 0); } duneG.computeVertexNormals(); }
const dunes = new THREE.Mesh(duneG, new THREE.MeshStandardMaterial({ map: tex("kit/ph/aerial_sand/aerial_sand_diff_2k.jpg", true, 18), normalMap: tex("kit/ph/aerial_sand/aerial_sand_nor_gl_2k.jpg", false, 18), color: 0x4a4c54, roughness: 0.95 }));
dunes.rotation.x = -Math.PI / 2; dunes.position.set(0, -14, -260); A1.add(dunes);
// the grains
// pitting: real basalt grains are vesicular and chipped, never smooth → high-frequency dents along the surface normal
const pit = (g, seed, amt) => { const p = g.attributes.position, n = noise3(seed), v = new THREE.Vector3(); g.computeVertexNormals(); const N = g.attributes.normal;
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const d = n(v.x * 7, v.y * 7, v.z * 7) * 0.6 + n(v.x * 17, v.y * 17, v.z * 17) * 0.4, hole = Math.min(0, n(v.x * 11 + 5, v.y * 11, v.z * 11) + 0.35) * 2.2;
    p.setXYZ(i, v.x + N.getX(i) * (d + hole) * amt, v.y + N.getY(i) * (d + hole) * amt, v.z + N.getZ(i) * (d + hole) * amt); } g.computeVertexNormals(); return g; };
const GR = { shapes: [0, 1, 2, 3].map((s) => pit(grainGeo(11 + s, 4, 0.24, 4), 70 + s, 0.05)), mats: null };   // worn, sub-rounded basalt grains
const grainMat = new THREE.MeshPhysicalMaterial({ roughness: 0.62, metalness: 0, clearcoat: 0.35, clearcoatRoughness: 0.35, sheen: 0.3, sheenColor: new THREE.Color(0x8a8f98) });   // matte basalt, a faint glassy sheen
const PAL = [0x2a2b2e, 0x1f2023, 0x34353a, 0x26272b, 0x3d3b39, 0x18191b, 0x2e2f33, 0x4a4844, 0x23252a, 0x5d6448, 0x30302f, 0xb9b3a8, 0x2b2c30, 0x1c1d20];   // basalt black/grey, a few olivine-green and pale quartz grains
const grains = []; { const r = R(31), M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), c = new THREE.Color();
  for (let s = 0; s < 4; s++) { const N = 1100, im = new THREE.InstancedMesh(GR.shapes[s], grainMat, N); im.castShadow = im.receiveShadow = true;
    let k = 0; while (k < N) { const x = (r() - 0.5) * 40, z = -r() * 50 + 3.5; const d = Math.hypot(x, z); if (d < 1.9 || r() > 1.3 - d / 45) continue;
      const sc = (0.18 + r() * 0.34) * (1 + d * 0.01); e.set(r() * TAU, r() * TAU, r() * TAU); q.setFromEuler(e);
      M.compose(V(x, sc * (0.1 + r() * 0.35), z), q, V(sc, sc, sc)); /* partly buried, like a real bed */ im.setMatrixAt(k, M); im.setColorAt(k, c.set(PAL[Math.floor(r() * PAL.length)]).multiplyScalar(0.8 + r() * 0.35)); k++; }
    A1.add(im); grains.push(im); } }
// the hero: a translucent, frosted, iron-stained quartz grain
const hero = new THREE.Mesh(pit(grainGeo(7, 6, 0.2, 5), 77, 0.025), new THREE.MeshPhysicalMaterial({ color: 0xf4efe6, roughness: 0.55, transmission: 0.6, thickness: 1.2, ior: 1.544,
  attenuationColor: new THREE.Color(0xa8e4ff), attenuationDistance: 4.5, clearcoat: 1, clearcoatRoughness: 0.05, sheen: 0.3, sheenColor: new THREE.Color(0xe8f6ff), emissive: new THREE.Color(0x3fb8ff), emissiveIntensity: 0.05 }));
hero.scale.set(1.0, 1.0, 1.0); hero.position.set(0, 0.62, 0); hero.rotation.set(0.3, 0.8, 0.1); hero.castShadow = true; A1.add(hero);
// a tiny circuit glowing inside the grain at the very end (k4): drawn on a card that only shows through the glass
const innerT = H.canvasTex(512, 512, (g, w, h) => { g.fillStyle = "#000"; g.fillRect(0, 0, w, h); const r = R(5); g.strokeStyle = "#6fe3ff"; g.lineCap = "round";
  for (let i = 0; i < 70; i++) { let x = w / 2 + (r() - 0.5) * 60, y = h / 2 + (r() - 0.5) * 60; g.lineWidth = 2 + r() * 3; g.beginPath(); g.moveTo(x, y);
    for (let k = 0; k < 5; k++) { if (r() < 0.5) x += (r() - 0.5) * 120; else y += (r() - 0.5) * 120; g.lineTo(x, y); } g.stroke(); g.fillStyle = "#e8fbff"; g.beginPath(); g.arc(x, y, 4, 0, TAU); g.fill(); } });
const inner = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1.7), new THREE.MeshBasicMaterial({ map: innerT, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false, opacity: 0 }));
inner.position.copy(hero.position); A1.add(inner);
// saltating grains: wind lifts them, gravity brings them down in parabolas (hop length ≈ 12–16 × height, like real saltation)
const SALT = []; { const r = R(44); for (let i = 0; i < 40; i++) SALT.push({ x0: r() * 90, z: -3 - r() * 30, h: 0.4 + r() * 1.6, f: 0.9 + r() * 0.8, ph: r(), s: 0.12 + r() * 0.12 }); }
const saltIM = new THREE.InstancedMesh(GR.shapes[1], grainMat, SALT.length); saltIM.castShadow = true; A1.add(saltIM);
{ const c = new THREE.Color(); SALT.forEach((s, i) => saltIM.setColorAt(i, c.set(PAL[i % PAL.length]))); }
// fine dust in the low sun
const dust = new THREE.Points(new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(Array.from({ length: 900 * 3 }, (_, i) => { const r = R(i + 3)(); return i % 3 === 0 ? (r - 0.5) * 80 : i % 3 === 1 ? r * 9 : -r * 60; }), 3)),
  new THREE.PointsMaterial({ color: 0xcfeaff, size: 0.08, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending }));
A1.add(dust);
// glints: sun catching quartz facets — star sprites that twinkle (two sets, out of phase)
const starT = H.canvasTex(64, 64, (g, w, h) => { const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(0.15, "rgba(255,246,230,.8)"); gr.addColorStop(1, "rgba(255,240,220,0)");
  g.fillStyle = gr; g.fillRect(0, 0, w, h); g.strokeStyle = "rgba(255,255,255,.9)"; g.lineWidth = 1.5; g.beginPath(); g.moveTo(32, 2); g.lineTo(32, 62); g.moveTo(2, 32); g.lineTo(62, 32); g.stroke(); });
const glints = [0, 1].map((j) => { const r = R(60 + j), P = [];
  for (let i = 0; i < 120; i++) { const x = (r() - 0.5) * 22, z = -r() * 26 + 3; if (Math.hypot(x, z) < 1.6) continue; P.push(x, 0.15 + r() * 0.35, z); }
  const pts = new THREE.Points(new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(P, 3)),
    new THREE.PointsMaterial({ map: starT, color: 0xfff2e0, size: 0.1, transparent: true, opacity: 0.7, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })); A1.add(pts); return pts; });
const sunGlow = new THREE.Mesh(new THREE.SphereGeometry(6, 24, 12), H.glow(0xffc890, 5)); sunGlow.position.set(-40, 6, -250); A1.add(sunGlow);

function a1(t, ta, tb, finale = false) {
  A1.visible = true; H.backdrop.visible = H.floor.visible = false;
  H.scene.fog = new THREE.FogExp2(0x8a9cba, 0.0022);
  H.key.color.set(0xffc49a); H.key.intensity = 3.6; H.key.position.set(-24, 7, -30); H.key.target.position.set(0, 0, 0);
  Object.assign(H.key.shadow.camera, { left: -16, right: 16, top: 16, bottom: -16, near: 1, far: 90 }); H.key.shadow.camera.updateProjectionMatrix();
  H.rimA.color.set(0xcfe4ff); H.rimA.intensity = 1.0; H.rimA.position.set(10, 14, 14); H.rimB.intensity = 0.5; H.rimB.color.set(0x9fe8ff); H.rimB.position.set(14, 4, -8);
  H.hemi.color.set(0xcfdcff); H.hemi.groundColor.set(0x3a3c42); H.hemi.intensity = 0.8; H.envK.value = 0.35;
  // wind: saltating grains
  const M = new THREE.Matrix4(), q = new THREE.Quaternion();
  SALT.forEach((s, i) => { const ph = (t * s.f + s.ph) % 1, hop = Math.floor(t * s.f + s.ph); const L = s.h * 13;
    const x = 45 - ((s.x0 + (hop + ph) * L) % 90), y = 4 * s.h * ph * (1 - ph) + s.s * 0.4;
    q.setFromEuler(new THREE.Euler(t * 9 + i, t * 7, 0)); M.compose(V(x, y, s.z), q, V(s.s, s.s, s.s)); saltIM.setMatrixAt(i, M); });
  saltIM.instanceMatrix.needsUpdate = true;
  dust.position.x = -(t * 1.6) % 40;
  glints.forEach((g, j) => (g.material.opacity = 0.25 + 0.75 * Math.pow(0.5 + 0.5 * Math.sin(t * 2.3 + j * Math.PI), 3)));
  hero.rotation.y = 0.8 + (finale ? (t - ta) * 0.05 : 0);
  // camera: low, macro, slow push-in; the sun behind the grain makes it glow at its edges
  const k = prog(t, ta, tb);
  if (!finale) move(t, ta, tb, [V(1.6, 2.3, 12.0), V(0, 1.6, 0), 24], [V(1.0, 1.7, 8.0), V(0, 1.2, 0), 24], 0.2);
  else move(t, ta, tb, [V(1.4, 2.0, 10.0), V(0, 1.4, 0), 24], [V(0.5, 1.4, 6.0), V(0, 0.9, 0), 24], 0.2);
  H.bokeh.enabled = true; H.bokeh.uniforms.focus.value = H.cam.position.distanceTo(hero.position); H.bokeh.uniforms.aperture.value = 0.0045; H.bokeh.uniforms.maxblur.value = 0.012;
  return k;
}

// ================================================================ A2/A3 — the Czochralski furnace (melt, then grow a crystal)
const A2 = G("A2"); A2.position.set(1000, 0, 0);
const CR = 1.0, CH = 0.9;                                                // crucible radius / height (×10 cm)
const lathe = (pts, seg = 96) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), seg);
// graphite susceptor (dark, matte) holding a translucent fused-quartz crucible
const susc = new THREE.Mesh(lathe([[0, -0.08], [1.12, -0.08], [1.18, 0.0], [1.18, 0.86], [1.1, 0.86], [1.1, 0.02], [0, 0.02]]), new THREE.MeshStandardMaterial({ color: 0x1b1b1d, roughness: 0.85, map: H.castTex(4) }));
const quartz = new THREE.Mesh(lathe([[0, 0], [0.82, 0.02], [0.98, 0.12], [1.02, 0.3], [1.02, 0.9], [0.985, 0.9], [0.985, 0.31], [0.95, 0.15], [0.8, 0.055], [0, 0.04]]),
  new THREE.MeshPhysicalMaterial({ color: 0xf4efe8, roughness: 0.3, transmission: 0.55, thickness: 0.05, emissive: new THREE.Color(0xff6a1a), emissiveIntensity: 0.0, side: THREE.DoubleSide }));
A2.add(susc, quartz);
// the furnace around it: water-cooled steel chamber (cut away toward the camera), heater rings glowing through slots
const chamber = new THREE.Mesh(lathe([[1.5, -0.4], [1.6, -0.4], [1.6, 1.6], [1.25, 2.1], [0.38, 2.1], [0.38, 2.15], [0.36, 2.15], [0.36, 2.06], [1.22, 2.06], [1.56, 1.6], [1.56, -0.36], [1.5, -0.36]], 96),
  new THREE.MeshPhysicalMaterial({ color: 0x3a3e44, metalness: 0.9, roughness: 0.45, side: THREE.DoubleSide, clippingPlanes: [new THREE.Plane(V(0, 0, -1), 0)] }));
chamber.material.userData.studio = true; A2.add(chamber);   /* no studio soft-box reflections inside a furnace */
const heaters = new THREE.Group(); for (let i = 0; i < 9; i++) { const ring = new THREE.Mesh(new THREE.TorusGeometry(1.3, 0.025, 8, 64, Math.PI), H.glow(0xff5a12, 1.6)); ring.rotation.x = -Math.PI / 2; ring.position.y = -0.25 + i * 0.13; heaters.add(ring); } A2.add(heaters);
const heatLight = new THREE.PointLight(0xff7a2a, 6, 6, 1.6); heatLight.position.set(0, 0.9, 0); A2.add(heatLight);
// melt surface (rises as the sand melts)
const melt = new THREE.Mesh(new THREE.CircleGeometry(0.975, 96), meltMat()); melt.rotation.x = -Math.PI / 2; A2.add(melt);
// sand pouring in: real falling grains (gravity), piling, glowing as they heat, then slumping into the melt
const FALL = []; { const r = R(9); for (let i = 0; i < 900; i++) FALL.push({ x: (r() - 0.5) * 0.25, z: (r() - 0.5) * 0.25, t0: r() * 0.55, vx: (r() - 0.5) * 0.5, vz: (r() - 0.5) * 0.5, s: 0.02 + r() * 0.025, rx: r() * 6, px: (r() - 0.5) * 1.5, pz: (r() - 0.5) * 1.5 }); }
const fallMat = new THREE.MeshStandardMaterial({ roughness: 0.6, emissive: 0xff6a10, emissiveIntensity: 0 });
const fallIM = new THREE.InstancedMesh(grainGeo(3, 1, 0.25, 2), fallMat, FALL.length); fallIM.frustumCulled = false; A2.add(fallIM);
{ const c = new THREE.Color(); FALL.forEach((f, i) => fallIM.setColorAt(i, c.set(PAL[i % PAL.length]))); }
const fallHeat = new Float32Array(FALL.length); fallIM.geometry.setAttribute("heat", new THREE.InstancedBufferAttribute(fallHeat, 1));
fallMat.onBeforeCompile = (sh) => { sh.vertexShader = "attribute float heat; varying float vHeat;\n" + sh.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\nvHeat = heat;");
  sh.fragmentShader = "varying float vHeat;\n" + sh.fragmentShader.replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\n totalEmissiveRadiance = mix(vec3(0.0), mix(vec3(0.8,0.08,0.0), vec3(3.0,1.6,0.6), vHeat*vHeat), smoothstep(0.0,0.3,vHeat)) ;"); };
fallMat.customProgramCacheKey = () => "fallheat";
// the crystal: seed on a pull cable, thin neck (Dash necking kills dislocations), conical shoulder, cylindrical body.
// Real 300 mm ingots are ~2 m long; the body here is drawn to that ratio. Bottom glows red where it leaves the melt.
const IR = 0.82, NECK = 0.035;
function ingotProfile(L) {                     // L = grown length (from the seed down), returns lathe points from bottom (y=0) up
  const pts = [], nL = 0.22, sL = 0.55; const tot = L;
  const rAt = (s) => s < nL ? NECK : s < nL + sL ? lerp(NECK, IR, smooth((s - nL) / sL)) : IR;   // s = distance from the seed
  const n = 64; pts.push([0, 0]);
  for (let i = 0; i <= n; i++) { const s = tot * (1 - i / n); pts.push([rAt(s) * (i === 0 ? 0.92 : 1), tot * (i / n)]); }
  pts.push([0.0, tot]); return pts;
}
const ingotMat = siliconMat({ emissive: new THREE.Color(0xff3a08), emissiveIntensity: 1 });
ingotMat.onBeforeCompile = (sh) => { sh.uniforms.uMeltY = { value: 0 }; ingotMat.userData.sh = sh;
  sh.vertexShader = "varying vec3 vWp;\n" + sh.vertexShader.replace("#include <worldpos_vertex>", "#include <worldpos_vertex>\n vWp = (modelMatrix * vec4(transformed,1.0)).xyz;");
  sh.fragmentShader = "uniform float uMeltY; varying vec3 vWp;\n" + sh.fragmentShader.replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\n { float hgt = vWp.y - uMeltY; totalEmissiveRadiance = mix(vec3(2.6,0.9,0.2), vec3(0.6,0.05,0.0), smoothstep(0.0,0.5,hgt)) * (1.0 - smoothstep(0.3, 1.1, hgt)); }"); };
ingotMat.customProgramCacheKey = () => "ingotglow";
let ingot = new THREE.Mesh(lathe(ingotProfile(0.3), 96), ingotMat); ingot.castShadow = true; A2.add(ingot);
const seedChuck = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.12, 24), H.metal(0x6a7078, 0.3)); A2.add(seedChuck);
const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 6, 8), H.metal(0x9aa0a8, 0.3)); A2.add(cable);
const meniscus = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.018, 12, 96), H.glow(0xffd8a0, 5)); meniscus.rotation.x = Math.PI / 2; A2.add(meniscus);
// heat shimmer / glow above the melt
const haze = new THREE.Mesh(new THREE.CylinderGeometry(0.98, 0.98, 0.5, 64, 1, true), new THREE.MeshBasicMaterial({ color: 0xff7a2a, transparent: true, opacity: 0.04, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })); A2.add(haze);

function furnaceLights() {
  H.backdrop.visible = true; H.floor.visible = false; H.backdrop.material.uniforms.top.value.set(0x0b0c10); H.backdrop.material.uniforms.bot.value.set(0x020203); H.backdrop.material.uniforms.hl.value.set(0x1a0d06);
  H.key.color.set(0xffe2c4); H.key.intensity = 1.2; H.key.position.set(1004, 6, 5); H.key.target.position.set(1000, 0.5, 0);
  H.rimA.intensity = 0.8; H.rimA.color.set(0x6fa0ff); H.rimA.position.set(996, 3, -4); H.rimB.intensity = 1.4; H.rimB.color.set(0xff8a3a); H.rimB.position.set(1004, 1, -3);
  H.hemi.intensity = 0.25; H.envK.value = 0.6; H.scene.fog = null;
}
function a2(t, ta, tb) {      // "Melt it," — grains rain into the hot crucible, glow, slump, and become a liquid mirror of fire
  A2.visible = true; furnaceLights();
  const T = (t - ta) / (tb - ta);                      // 0..1 over the shot
  const lvl = lerp(0.05, 0.55, smooth(prog(T, 0.15, 0.95)));
  melt.position.y = lvl; melt.material.uniforms.uT.value = t; melt.material.uniforms.uK.value = lerp(0.25, 1, prog(T, 0.05, 0.6));
  quartz.material.emissiveIntensity = 0.35 * prog(T, 0, 0.5); heatLight.intensity = lerp(2, 7, prog(T, 0, 0.6));
  ingot.visible = seedChuck.visible = cable.visible = meniscus.visible = false; haze.position.y = lvl + 0.25; haze.material.opacity = 0.035 * prog(T, 0.3, 1);
  const M = new THREE.Matrix4(), q = new THREE.Quaternion(), s = (tb - ta);
  FALL.forEach((f, i) => { const tt = (T - f.t0 * 0.7) * s; let p, sc = f.s, hot = 0;
    if (tt < 0) { M.makeScale(0, 0, 0); fallIM.setMatrixAt(i, M); return; }
    const y0 = 2.6, g = 9.81 / 10;                     // units are 10 cm, so g = 0.981 units/s²
    const yFree = y0 - 0.5 * g * 2.6 * tt * tt;       // drawn a little faster than real to fit the line
    const land = lvl + 0.02 + 0.25 * Math.max(0, 1 - Math.hypot(f.px, f.pz) / 1.2) * (1 - prog(T, 0.4, 0.95));
    if (yFree > land) p = V(f.x + f.vx * tt * 0.4, yFree, f.z + f.vz * tt * 0.4);
    else { const tl = Math.sqrt((y0 - land) / (0.5 * g * 2.6)); const since = tt - tl; const spread = out(clamp(since / 0.35));
      p = V(lerp(f.x + f.vx * tl * 0.4, f.px * 0.62, spread), land, lerp(f.z + f.vz * tl * 0.4, f.pz * 0.62, spread)); hot = clamp(since / 0.9); sc *= 1 - smooth(clamp((since - 0.6) / 0.6)); }
    fallHeat[i] = hot; q.setFromEuler(new THREE.Euler(f.rx + tt * 4, tt * 3, 0)); M.compose(p, q, V(sc, sc, sc)); fallIM.setMatrixAt(i, M); });
  fallIM.instanceMatrix.needsUpdate = true; fallIM.geometry.attributes.heat.needsUpdate = true; fallIM.visible = true;
  move(t, ta, tb, [V(1000.9, 3.6, 3.3), V(1000, 0.3, 0), 34], [V(1000.6, 3.0, 2.6), V(1000, 0.35, 0), 34], 0.3);
  H.bloom.strength = 0.6;
}
function a3(t, ta, tb) {      // "grow it into a crystal," — seed dips, neck, shoulder, body; the boule rises out, turning
  A2.visible = true; furnaceLights();
  const T = prog(t, ta, tb), lvl = lerp(0.55, 0.32, T);                   // the melt goes down as the crystal takes it
  melt.position.y = lvl; melt.material.uniforms.uT.value = t; melt.material.uniforms.uK.value = 1; quartz.material.emissiveIntensity = 0.35; heatLight.intensity = 7;
  fallIM.visible = false; haze.position.y = lvl + 0.25; haze.material.opacity = 0.035;
  const dip = prog(T, 0, 0.12);                                            // seed comes down and touches the melt
  const L = T < 0.12 ? 0.02 : lerp(0.02, 3.2, Math.pow(prog(T, 0.12, 1), 1.25)); // grown length (time-lapse)
  ingot.geometry.dispose(); ingot.geometry = lathe(ingotProfile(L), 96);
  const bottom = T < 0.12 ? lerp(lvl + 1.6, lvl, smooth(dip)) : lvl;
  ingot.position.set(0, bottom, 0); ingot.rotation.y = t * 1.2; ingot.visible = true;
  if (ingotMat.userData.sh) ingotMat.userData.sh.uniforms.uMeltY.value = lvl;
  seedChuck.visible = cable.visible = true; seedChuck.position.set(0, bottom + L + 0.06, 0); cable.position.set(0, bottom + L + 3.1, 0);
  const rNow = L < 0.22 ? NECK : L < 0.77 ? lerp(NECK, IR, smooth((L - 0.22) / 0.55)) : IR;
  meniscus.visible = T > 0.1; meniscus.scale.setScalar(rNow / 0.4 + 0.04); meniscus.position.y = lvl + 0.01;
  melt.rotation.z = -t * 0.4;                                              // crucible counter-rotates
  // camera: start on the meniscus, then tilt up with the rising boule and back off to see the whole silver crystal
  const camY = lerp(1.2, 2.6, smooth(prog(T, 0.35, 1))), tgtY = lerp(lvl + 0.1, lvl + L * 0.55, smooth(prog(T, 0.3, 1)));
  look(V(1000 + lerp(1.4, 2.4, smooth(T)), camY, lerp(2.0, 4.6, smooth(T))), V(1000, tgtY, 0), lerp(38, 42, T));
  H.bloom.strength = 0.6;
}

// ================================================================ A4 — multi-wire saw: slice it thin
const A4 = G("A4"); A4.position.set(2000, 0, 0);
const NW = 46, PITCH = 0.06;                                              // wires / wafer pitch (≈ 0.78 mm wafer + kerf, scaled)
const SL = NW * PITCH, SR = 0.82;
const slab = new THREE.Mesh(new THREE.CylinderGeometry(SR, SR, SL, 96, 1), siliconMat({ roughness: 0.32 })); slab.rotation.z = Math.PI / 2; slab.castShadow = true;
slab.material.onBeforeCompile = (sh) => { sh.uniforms.uCut = { value: 0 }; slab.material.userData.sh = sh;
  sh.vertexShader = "varying vec3 vL;\n" + sh.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n vL = position;");
  sh.fragmentShader = "uniform float uCut; varying vec3 vL;\n" + sh.fragmentShader.replace("#include <dithering_fragment>", `#include <dithering_fragment>
    { float s = vL.y / ${PITCH.toFixed(3)}; float groove = 1.0 - smoothstep(0.0, 0.12, abs(fract(s) - 0.5) - 0.38);
      float cutTo = ${SR.toFixed(2)} - uCut * ${(2 * SR).toFixed(2)};                 // local x (after rotation) = height
      float inCut = step(cutTo, vL.x); gl_FragColor.rgb *= 1.0 - 0.85 * groove * inCut; }`); };
slab.material.customProgramCacheKey = () => "wiresaw";
A4.add(slab);
// beam the ingot is glued to (real saws glue it to a glass/epoxy beam), feed table
const beam = new THREE.Mesh(new THREE.BoxGeometry(SL + 0.2, 0.12, 0.4), new THREE.MeshPhysicalMaterial({ color: 0x8fb7c9, roughness: 0.15, transmission: 0.5, thickness: 0.1 })); A4.add(beam);
// the wire web: wires wound over two grooved guide rollers, running fast (moving texture of tiny strands)
const rollers = [-1, 1].map((sx) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, SL + 0.5, 64), new THREE.MeshStandardMaterial({ color: 0xd8d0b0, roughness: 0.5, map: H.canvasTex(64, 1024, (g, w, h) => { g.fillStyle = "#cfc6a4"; g.fillRect(0, 0, w, h); g.fillStyle = "#7c7460"; for (let y = 0; y < h; y += h / NW) g.fillRect(0, y, w, 3); }) })); m.rotation.z = Math.PI / 2; m.position.set(0, 0, sx * 1.6); A4.add(m); return m; });
const wireMat = new THREE.MeshStandardMaterial({ color: 0xe8e4dc, metalness: 1, roughness: 0.25 });
const wires = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.0045, 0.0045, 3.2, 6), wireMat, NW); A4.add(wires);
// slurry / coolant spray where the wires enter the cut
const SPR = []; { const r = R(21); for (let i = 0; i < 700; i++) SPR.push({ w: Math.floor(r() * NW), ph: r(), v: 0.6 + r() * 1.2, a: (r() - 0.5) * 1.4, s: 0.004 + r() * 0.008 }); }
const spray = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 6, 4), new THREE.MeshPhysicalMaterial({ color: 0xcfe6ff, roughness: 0.05, transmission: 0.6, thickness: 0.01 }), SPR.length); spray.frustumCulled = false; A4.add(spray);
// separate wafers for the "fan out" after the cut
const waferGeo = new THREE.CylinderGeometry(SR, SR, PITCH * 0.72, 96);
const wafers = Array.from({ length: NW }, (_, i) => { const m = new THREE.Mesh(waferGeo, siliconMat({ roughness: 0.06 })); m.castShadow = true; m.visible = false; A4.add(m); return m; });
const tray = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.06, 2.4), new THREE.MeshStandardMaterial({ color: 0x1c2026, roughness: 0.6 })); tray.position.set(0, -SR - 0.06, 0); A4.add(tray);

function a4(t, ta, tb) {
  A4.visible = true; H.backdrop.visible = true; H.floor.visible = false; H.scene.fog = null;
  H.backdrop.material.uniforms.top.value.set(0x141a22); H.backdrop.material.uniforms.bot.value.set(0x05070a); H.backdrop.material.uniforms.hl.value.set(0x24303c);
  H.key.color.set(0xfff4e8); H.key.intensity = 2.6; H.key.position.set(2003, 7, 5); H.key.target.position.set(2000, 0, 0);
  Object.assign(H.key.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5, near: 1, far: 30 }); H.key.shadow.camera.updateProjectionMatrix();
  H.rimA.intensity = 1.4; H.rimA.color.set(0x7fb0ff); H.rimA.position.set(1995, 3, -5); H.rimB.intensity = 1.0; H.rimB.color.set(0xffc080); H.rimB.position.set(2006, 2, -3); H.hemi.intensity = 0.35; H.envK.value = 1.0;
  const T = prog(t, ta, tb), cut = smooth(prog(T, 0.0, 0.55)), fan = prog(T, 0.55, 1);
  // the ingot is pushed down through the web (here: the web is fixed at y = top, the ingot rises into it)
  const lift = cut * 2 * SR; slab.position.set(0, -lift + 0, 0); beam.position.set(0, -lift - SR - 0.06, 0);
  if (slab.material.userData.sh) slab.material.userData.sh.uniforms.uCut.value = cut;
  const webY = SR; const M = new THREE.Matrix4(), q = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2, 0, 0));
  for (let i = 0; i < NW; i++) { M.compose(V(-SL / 2 + (i + 0.5) * PITCH, webY - 0.0 + (fan > 0 ? 3 * fan : 0), 0), q, V(1, 1, 1)); wires.setMatrixAt(i, M); } wires.instanceMatrix.needsUpdate = true;
  rollers.forEach((m) => { m.rotation.x = t * 6; m.position.y = webY + 0.42 + (fan > 0 ? 3 * fan : 0); });
  SPR.forEach((s, i) => { const ph = (t * s.v * 2 + s.ph) % 1; const x = -SL / 2 + (s.w + 0.5) * PITCH; const show = cut > 0.02 && cut < 0.99;
    const p = V(x + s.a * 0.05 * ph, webY - 0.02 + 0.25 * ph - 0.6 * ph * ph, (s.a > 0 ? 1 : -1) * (0.15 + ph * 0.6) * Math.sqrt(Math.max(0, 1 - Math.pow(1 - cut * 2, 2))) * SR);
    M.compose(p, q.identity(), V(1, 1, 1).multiplyScalar(show ? s.s * (1 - ph) : 0)); spray.setMatrixAt(i, M); }); spray.instanceMatrix.needsUpdate = true;
  // after the cut: the ingot becomes 46 separate wafers that topple forward one after another like dominoes
  const whole = fan <= 0; slab.visible = whole; beam.visible = whole;
  wafers.forEach((w, i) => { w.visible = !whole; if (whole) return; const d = clamp((fan * 1.6 - i / NW * 0.9) / 0.35); const a = smooth(d) * 1.35;
    // hinge on the bottom edge: rotate about z-axis line at y = -SR
    w.position.set(-SL / 2 + (i + 0.5) * PITCH + Math.sin(a) * SR * 0.02, -SR + Math.cos(a) * SR, 0); w.rotation.set(0, 0, Math.PI / 2 - a * 0.0); w.rotation.z = Math.PI / 2; w.rotation.x = 0;
    w.position.set(-SL / 2 + (i + 0.5) * PITCH + Math.sin(a) * SR, -SR + Math.cos(a) * SR, 0); w.rotation.z = Math.PI / 2 - a; });
  // camera: three-quarter close on the wires biting in, then pull back to watch the wafers fall
  if (T < 0.55) move(t, ta, ta + (tb - ta) * 0.55, [V(2002.6, 2.2, 4.6), V(2000, 0.3, 0), 34], [V(2003.0, 2.4, 5.4), V(2000, 0.0, 0), 34], 0.2);
  else move(t, ta + (tb - ta) * 0.55, tb, [V(2003.0, 2.4, 5.4), V(2000, -0.2, 0), 34], [V(2003.2, 2.6, 5.8), V(2000.3, -0.5, 0), 34], 0.2);
  H.bloom.strength = 0.32;
}

// ================================================================ A5 — EUV scanner: carve it with light
const A5 = G("A5"); A5.position.set(3000, 0, 0);
const WR = 1.5;                                                       // wafer radius (300 mm wafer → 1.5 units)
const NX = 13, FW = 2 * WR / NX * 0.98;                                 // exposure fields (one die each)
const fields = []; for (let j = 0; j < NX; j++) for (let i = 0; i < NX; i++) { const cx = -WR + (i + 0.5) * 2 * WR / NX, cz = -WR + (j + 0.5) * 2 * WR / NX; if (Math.hypot(Math.abs(cx) + FW / 2, Math.abs(cz) + FW / 2) < WR * 0.97) fields.push({ i, j, cx, cz }); }
fields.sort((a, b) => a.j - b.j || (a.j % 2 ? b.i - a.i : a.i - b.i));    // serpentine scan order, like a real step-and-scan
export const WAFER = { fields, WR, NX };
const waferCanvasT = H.canvasTex(4096, 4096, (g, w, h) => {
  const die = DIE.tex.userData.c; g.fillStyle = "#2a2f38"; g.fillRect(0, 0, w, h);
  for (const f of fields) { const x = (f.cx + WR) / (2 * WR) * w, y = (f.cz + WR) / (2 * WR) * h, s = FW / (2 * WR) * w; g.drawImage(die, x - s / 2, y - s / 2, s, s); }
});
const waferMat = irisMat(waferCanvasT, { roughness: 0.18 });
waferMat.onBeforeCompile = (sh) => { sh.uniforms.uN = { value: 0 }; waferMat.userData.sh = sh;
  const ord = new Float32Array(NX * NX).fill(999); fields.forEach((f, k) => (ord[f.j * NX + f.i] = k));
  const ordT = new THREE.DataTexture(ord, NX, NX, THREE.RedFormat, THREE.FloatType); ordT.needsUpdate = true; sh.uniforms.uOrd = { value: ordT };
  sh.fragmentShader = "uniform float uN; uniform sampler2D uOrd;\n" + sh.fragmentShader.replace("#include <map_fragment>", `#include <map_fragment>
    { vec2 c = floor(vMapUv * ${NX}.0); float k = texture2D(uOrd, (c + 0.5) / ${NX}.0).r; float e = clamp(uN - k, 0.0, 1.0);
      vec3 resist = vec3(0.42, 0.2, 0.08);       // un-exposed photoresist: amber-brown film
      diffuseColor.rgb = mix(resist, diffuseColor.rgb, e); }`); };
waferMat.customProgramCacheKey = () => "waferExpose";
const waferTop = new THREE.Mesh(new THREE.CircleGeometry(WR, 128), waferMat); waferTop.rotation.x = -Math.PI / 2;
const waferEdge = new THREE.Mesh(new THREE.CylinderGeometry(WR, WR, 0.02, 128, 1, true), siliconMat()); waferEdge.position.y = -0.01;
const wafer = new THREE.Group(); wafer.add(waferTop, waferEdge); A5.add(wafer);
const chuck = new THREE.Mesh(new THREE.CylinderGeometry(WR * 1.02, WR * 1.05, 0.12, 96), new THREE.MeshStandardMaterial({ color: 0x2b2f36, roughness: 0.35, metalness: 0.6 })); chuck.position.y = -0.08; wafer.add(chuck);
const stage = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.35, 4.6), new THREE.MeshStandardMaterial({ color: 0xd9dde2, roughness: 0.3, metalness: 0.3 })); stage.position.y = -0.32; wafer.add(stage);
// the projection optics (a huge lens column ending just above the wafer) and the exposure slit of light
const lens = new THREE.Mesh(lathe([[0, 3.0], [1.25, 3.0], [1.25, 1.2], [0.75, 0.75], [0.42, 0.42], [0.0, 0.42]], 96), new THREE.MeshPhysicalMaterial({ color: 0x2c3038, metalness: 0.9, roughness: 0.3 })); A5.add(lens);
const lensGlass = new THREE.Mesh(new THREE.CircleGeometry(0.4, 64), new THREE.MeshPhysicalMaterial({ color: 0x8aa0ff, metalness: 0, roughness: 0, transmission: 0.2, emissive: 0x4a3aff, emissiveIntensity: 0.6 })); lensGlass.rotation.x = Math.PI / 2; lensGlass.position.y = 0.42; A5.add(lensGlass);
const beamMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0x8f6bff).multiplyScalar(2.2), transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, side: THREE.DoubleSide });
const beamM = new THREE.Mesh(new THREE.CylinderGeometry(0.06, FW * 0.62, 0.42, 4, 1, true), beamMat); beamM.rotation.y = Math.PI / 4; beamM.position.y = 0.21; A5.add(beamM);
const fieldGlow = new THREE.Mesh(new THREE.PlaneGeometry(FW, FW), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xb39bff).multiplyScalar(2.5), transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })); fieldGlow.rotation.x = -Math.PI / 2; fieldGlow.position.y = 0.004; A5.add(fieldGlow);

function a5(t, ta, tb) {
  A5.visible = true; H.backdrop.visible = true; H.floor.visible = false; H.scene.fog = null;
  H.backdrop.material.uniforms.top.value.set(0x0f1018); H.backdrop.material.uniforms.bot.value.set(0x030306); H.backdrop.material.uniforms.hl.value.set(0x1c1a30);
  H.key.color.set(0xfff0d8); H.key.intensity = 2.2; H.key.position.set(3004, 8, 4); H.key.target.position.set(3000, 0, 0);
  H.rimA.intensity = 1.6; H.rimA.color.set(0x8a7aff); H.rimA.position.set(2996, 4, -5); H.rimB.intensity = 1.0; H.rimB.color.set(0xffb070); H.rimB.position.set(3006, 2, -3); H.hemi.intensity = 0.3; H.envK.value = 1.1;
  const T = prog(t, ta, tb), n = fields.length;
  // the stage steps under the fixed lens: fast at first, then the whole wafer completes (time-lapse), a flash per field
  const N = lerp(0, n + 1, Math.pow(prog(T, 0.05, 0.72), 1.5));
  if (waferMat.userData.sh) waferMat.userData.sh.uniforms.uN.value = N;
  const cur = fields[Math.min(n - 1, Math.floor(N))], nxt = fields[Math.min(n - 1, Math.floor(N) + 1)], f = N % 1, sm = smooth(clamp(f * 1.6));
  const cx = lerp(cur.cx, nxt.cx, sm), cz = lerp(cur.cz, nxt.cz, sm);
  const lensOut = smooth(prog(T, 0.72, 0.9));
  wafer.position.set(-cx, 0, -cz).lerp(V(0, 0, 0), lensOut);
  lens.position.y = lensGlass.position.y = 0; lens.position.y = lensOut * 4; lensGlass.position.y = 0.42 + lensOut * 4; beamM.visible = fieldGlow.visible = lensOut < 0.5;
  const pulse = 0.55 + 0.45 * Math.sin(f * Math.PI); beamMat.opacity = 0.3 * pulse; fieldGlow.material.opacity = 0.7 * pulse * (1 - sm);
  // camera: low beside the lens (light hitting the resist), then up and over the finished rainbow wafer
  const k = smooth(prog(T, 0.68, 1));
  look(V(3000 + lerp(1.7, 0.0, k), lerp(0.9, 4.2, k), lerp(2.3, 1.6, k)), V(3000, lerp(0.15, 0, k), lerp(0, -0.1, k)), lerp(38, 46, k));
  wafer.rotation.y = k * 0.5;
  H.bloom.strength = 0.5;
}

// ================================================================ A6 — dice, package, power up: "it gained the ability to think"
const A6 = G("A6"); A6.position.set(4000, 0, 0);
const DS = 1.0;                                                         // die size here
const dieMat = irisMat(DIE.tex, { roughness: 0.25, metalness: 0.55, emissive: new THREE.Color(0xffa040), emissiveMap: DIE.tex, emissiveIntensity: 0 });
const die = new THREE.Group();
const dieTop = new THREE.Mesh(new THREE.PlaneGeometry(DS, DS), dieMat); dieTop.rotation.x = -Math.PI / 2; dieTop.position.y = 0.0251;
const dieBody = new THREE.Mesh(new THREE.BoxGeometry(DS, 0.05, DS), siliconMat({ roughness: 0.3 })); die.add(dieBody, dieTop); A6.add(die);
// neighbours left on the diced wafer (cut streets between them)
const neigh = new THREE.InstancedMesh(new THREE.BoxGeometry(DS, 0.05, DS), dieMat, 48); { const M = new THREE.Matrix4(); let k = 0; for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) if (i || j) { M.makeTranslation(i * (DS + 0.06), 0, j * (DS + 0.06)); neigh.setMatrixAt(k++, M); } neigh.count = k; } A6.add(neigh);
// package substrate + PCB with traces, capacitors and a RAM chip
const subs = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.08, 1.6), new THREE.MeshStandardMaterial({ color: 0x1d4a3a, roughness: 0.5, map: H.canvasTex(512, 512, (g, w, h) => { g.fillStyle = "#1e4a3a"; g.fillRect(0, 0, w, h); g.fillStyle = "#d4b060"; for (let i = 0; i < 40; i++) { g.fillRect(8 + i * 12.4, 6, 6, 10); g.fillRect(8 + i * 12.4, h - 16, 6, 10); g.fillRect(6, 8 + i * 12.4, 10, 6); g.fillRect(w - 16, 8 + i * 12.4, 10, 6); } }) }));
const boardT = H.canvasTex(2048, 2048, (g, w, h) => { const r = R(8); g.fillStyle = "#0c1410"; g.fillRect(0, 0, w, h);
  g.lineCap = "round"; for (let i = 0; i < 260; i++) { const a = r() * TAU, x0 = w / 2 + Math.cos(a) * 230, y0 = h / 2 + Math.sin(a) * 230; let x = x0, y = y0; g.strokeStyle = `rgba(${150 + r() * 60},${120 + r() * 40},60,0.55)`; g.lineWidth = 2 + r() * 3; g.beginPath(); g.moveTo(x, y);
    for (let k = 0; k < 4; k++) { const L = 80 + r() * 260; if (Math.abs(Math.cos(a)) > Math.abs(Math.sin(a))) { x += Math.sign(Math.cos(a)) * L; } else { y += Math.sign(Math.sin(a)) * L; } g.lineTo(x, y); if (r() < 0.5) { x += Math.sign(Math.cos(a)) * 40; y += Math.sign(Math.sin(a)) * 40; g.lineTo(x, y); } } g.stroke(); } });
const board = new THREE.Mesh(new THREE.BoxGeometry(9, 0.12, 9), new THREE.MeshStandardMaterial({ map: boardT, roughness: 0.55, metalness: 0.1 })); board.position.y = -0.2; A6.add(board);
const parts = new THREE.Group(); { const r = R(3); for (let i = 0; i < 70; i++) { const a = r() * TAU, d = 1.3 + r() * 3; const big = r() < 0.08;
  const m = new THREE.Mesh(new THREE.BoxGeometry(big ? 1.1 : 0.12 + r() * 0.1, big ? 0.12 : 0.06, big ? 0.8 : 0.06 + r() * 0.05), big ? new THREE.MeshStandardMaterial({ color: 0x15171a, roughness: 0.4 }) : new THREE.MeshStandardMaterial({ color: [0x7a5a3a, 0x2a2a2e, 0xb8a080][i % 3], roughness: 0.5 }));
  m.position.set(Math.cos(a) * d, -0.12, Math.sin(a) * d); m.rotation.y = r() < 0.5 ? 0 : Math.PI / 2; m.castShadow = true; parts.add(m); } } A6.add(parts);
// pulses of current running along the board traces once the chip powers up
const PULSE = new THREE.InstancedMesh(new THREE.SphereGeometry(0.03, 8, 6), H.glow(0xffc46a, 5), 120); PULSE.frustumCulled = false; A6.add(PULSE);
const PP = []; { const r = R(12); for (let i = 0; i < 120; i++) { const a = Math.floor(r() * 8) * Math.PI / 4 + (r() - 0.5) * 0.3; PP.push({ a, v: 1.5 + r() * 2, ph: r(), L: 2 + r() * 2.5 }); } }
function a6(t, ta, tb) {
  A6.visible = true; H.backdrop.visible = true; H.floor.visible = false; H.scene.fog = null;
  H.backdrop.material.uniforms.top.value.set(0x0b0e14); H.backdrop.material.uniforms.bot.value.set(0x020304); H.backdrop.material.uniforms.hl.value.set(0x1a2230);
  H.key.color.set(0xfff4e8); H.key.intensity = 2.4; H.key.position.set(4003, 8, 4); H.key.target.position.set(4000, 0, 0);
  Object.assign(H.key.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6, near: 1, far: 30 }); H.key.shadow.camera.updateProjectionMatrix();
  H.rimA.intensity = 1.4; H.rimA.color.set(0x6fa8ff); H.rimA.position.set(3995, 4, -5); H.rimB.intensity = 1.2; H.rimB.color.set(0xffb070); H.rimB.position.set(4006, 3, -3); H.hemi.intensity = 0.3; H.envK.value = 1.0;
  const T = prog(t, ta, tb);
  // 0–0.3: the die lifts out of the diced wafer; 0.3–0.6: flips and drops onto its package on the board; 0.6–1: power → pulses
  const lift = smooth(prog(T, 0.0, 0.3)), drop = smooth(prog(T, 0.3, 0.6)), on = prog(T, 0.6, 0.85);
  neigh.visible = drop < 0.4; board.visible = parts.visible = subs.visible = drop > 0.05;
  const wy = lerp(0, -3, drop); neigh.position.y = wy;
  die.position.set(0, lerp(lerp(0, 1.4, lift), 0.09, drop), 0); die.rotation.set(0, lerp(0, Math.PI, drop) + lift * 0.4, 0);
  subs.position.y = -0.04 - (1 - drop) * 0.6; board.position.y = -0.14 - (1 - drop) * 0.6; parts.position.y = -(1 - drop) * 0.6;
  dieMat.emissiveIntensity = on * 0.35;
  const M = new THREE.Matrix4();
  PP.forEach((p, i) => { const s = ((t - ta - (tb - ta) * 0.6) * p.v / p.L + p.ph) % 1; const vis = on > 0 && s > 0; const d = 0.85 + s * p.L;
    M.compose(V(Math.cos(p.a) * d, -0.07, Math.sin(p.a) * d), new THREE.Quaternion(), V(1, 1, 1).multiplyScalar(vis ? 1 - s * 0.6 : 0)); PULSE.setMatrixAt(i, M); }); PULSE.instanceMatrix.needsUpdate = true;
  look(V(4000 + lerp(1.8, 2.2, T), lerp(2.2, 3.4, smooth(T)), lerp(2.6, 3.6, smooth(T))), V(4000, lerp(0.4, 0, drop), 0), 36);
  H.bloom.strength = 0.6;
}

export const ACT_A = { groups: [A1, A2, A4, A5, A6], a1, a2, a3, a4, a5, a6, hero, inner, A1 };
