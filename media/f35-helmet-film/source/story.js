// HOW AN F-35 PILOT SEES THROUGH HIS JET (reference remake, 2026-12-04). Facts: USAF/Lockheed Martin F-35A fact sheets;
// AN/AAQ-37 Distributed Aperture System (Northrop Grumman): six IR sensors (2 above, 2 below, 1 each side of the forward
// fuselage) stitched into a spherical picture; Gen III Helmet Mounted Display System (Collins/Elbit): binocular display,
// 40° × 30° field of view projected onto the visor, night-vision camera on the helmet, head tracking (magnetic transmitter
// behind the pilot + helmet sensors; Gen III added inertial sensing to cut latency/jitter), each helmet fitted from a 3D scan
// of the pilot's head, ~US$400,000 each; the F-35 has no head-up display; 388th Fighter Wing, Hill AFB, Utah (F-35A);
// Utah Test and Training Range. Not to scale where marked.
import { THREE, H, RoundedBoxGeometry } from "./kit/hd.js";
import { makeWorld, SUN, NOISE, TEXP, tex } from "./world.js";
import { makeJet, makeCockpit, drawPCD, WIN, dissolvable } from "./jet.js";
import { makePilot, makeHelmet } from "./pilot.js";
const { V, clamp, ease, smooth, out, lerp, win, prog, at, fr, move, look, callout, callouts, title, hudEl, hudShow, flash } = H;
const scene = H.scene, TAU = Math.PI * 2, D = Math.PI / 180;
H.floor.visible = false; H.backdrop.visible = false;
const camRange = (n, f) => { if (H.cam.near !== n || H.cam.far !== f) { H.cam.near = n; H.cam.far = f; H.cam.updateProjectionMatrix(); } };
const SPD = 230;                                    // m/s: a low-level run over the range (~450 knots)

// ---------------------------------------------------------------------------------------------------------------- sets
const WORLD = makeWorld(scene); const ENV = await WORLD.env.ready();
const { JET, parts, DAS, noz } = await makeJet(ENV); scene.add(JET); WIN.cut.value = 1;
const CK = makeCockpit(ENV); JET.add(CK.C);
const PIL = await makePilot(ENV); CK.C.add(PIL.WR);
PIL.WR.position.set(0, 0.03, -1.95); PIL.WR.rotation.x = 0.3;
const HIP = V(0, 0.03, -1.95);
const CW = (x, y, z) => CK.C.localToWorld(V(x, y, z));                  // cockpit/jet metres → world
const STICK = V(0.44, 0.17, -2.31), THR = V(-0.44, 0.17, -2.22), PED = [V(-0.16, -0.36, -2.64), V(0.16, -0.36, -2.64)];
function seat(o = {}) { JET.updateMatrixWorld(true); PIL.sit({ stick: CW(...STICK.toArray()), thr: CW(...THR.toArray()), pedL: CW(...PED[0].toArray()), pedR: CW(...PED[1].toArray()), ...o }); PIL.WR.updateMatrixWorld(true); CK.harness(PIL.P); }
const helmetW = () => PIL.HELM.HM.getWorldPosition(V());
const eyeW = () => PIL.HELM.HM.localToWorld(V(0, -0.035, 0.07));         // between the eyes (helmet frame: +z = face)
const gazeW = (d = 10) => PIL.HELM.HM.localToWorld(V(0, -0.035, 0.07 + d));

// key light = the sun, sky fill
H.key.color.set(0xfff0dc); H.key.intensity = 3.2; H.key.castShadow = true; H.key.shadow.mapSize.set(2048, 2048); H.hemi.color.set(0xa8c0e0); H.hemi.groundColor.set(0x9a7a5a); H.hemi.intensity = 0.6;
function sunLight(c = V(0, 0, -2), r = 9) { H.key.position.copy(c).addScaledVector(SUN, 60); H.key.target.position.copy(c); const s = H.key.shadow.camera; Object.assign(s, { left: -r, right: r, top: r, bottom: -r, near: 1, far: 140 }); s.updateProjectionMatrix(); H.key.visible = true; }
H.rimA.intensity = 0; H.rimB.intensity = 0; H.envK.value = 0.5;

// ------------------------------------------------------------------- HOLO SPACE: dark polar grid + x-ray hologram jet
const HOLO = new THREE.Group(); scene.add(HOLO);
const HB = { uT: { value: 0 }, uK: { value: 1 } };
const holoBg = new THREE.Mesh(new THREE.SphereGeometry(400, 48, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: HB,
  vertexShader: `varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: `varying vec3 vD; uniform float uT; ${NOISE} void main(){ float h = vD.y; vec3 c = mix(vec3(0.004, 0.012, 0.026), vec3(0.012, 0.035, 0.07), smoothstep(-0.4, 0.6, h));
    c += vec3(0.02, 0.06, 0.1) * fbm(vD * 3.0 + uT * 0.02) * 0.6; float st = step(0.985, hh(floor(vD * 420.0))); c += vec3(0.5, 0.7, 1.0) * st * 0.35;
    gl_FragColor = vec4(c, 1.0); }` })); HOLO.add(holoBg);
const grid = new THREE.Mesh(new THREE.CircleGeometry(60, 128), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: HB, side: THREE.DoubleSide,
  vertexShader: `varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: `varying vec2 vP; uniform float uT, uK; void main(){ float r = length(vP), a = atan(vP.y, vP.x);
    float ring = 1.0 - smoothstep(0.0, 0.035, abs(fract(r / 2.0) - 0.5) * 2.0 * 1.0 - 0.94); ring = smoothstep(0.92, 1.0, 1.0 - abs(fract(r / 2.0 + 0.5) - 0.5) * 2.0);
    float rad = smoothstep(0.97, 1.0, 1.0 - abs(fract(a / 6.2831853 * 24.0 + 0.5) - 0.5) * 2.0) * smoothstep(1.0, 4.0, r);
    float pulse = exp(-abs(r - mod(uT * 9.0, 70.0)) * 0.6) * 0.6;
    float k = (ring * 0.55 + rad * 0.3 + pulse * ring) * exp(-r / 30.0) * uK;
    gl_FragColor = vec4(vec3(0.25, 0.75, 1.0) * k * 1.6, k); }` })); grid.rotation.x = -Math.PI / 2; grid.position.y = -5; HOLO.add(grid);
// x-ray hologram material: fresnel rim + scan lines + faint fill (additive)
const XR = { uT: { value: 0 }, uK: { value: 1 }, uCol: { value: new THREE.Color(0.35, 0.8, 1.2) } };
const xrayMat = new THREE.ShaderMaterial({ uniforms: XR, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  vertexShader: `varying vec3 vN; varying vec3 vV; varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); vV = normalize(cameraPosition - w.xyz); gl_Position = projectionMatrix * viewMatrix * w; }`,
  fragmentShader: `uniform float uT, uK; uniform vec3 uCol; varying vec3 vN; varying vec3 vV; varying vec3 vW; void main(){ float f = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 2.2);
    float scan = 0.75 + 0.25 * sin(vW.y * 40.0 - uT * 6.0); float sweep = exp(-abs(fract(vW.z * 0.05 - uT * 0.35) - 0.5) * 30.0) * 0.6;
    gl_FragColor = vec4(uCol * (0.05 + f * 0.9 + sweep * 0.3) * scan * uK, 1.0); }` });
const XJET = new THREE.Group(); HOLO.add(XJET);
for (const n of ["nose", "body", "fins"]) { const m = new THREE.Mesh(parts[n].geometry, xrayMat); XJET.add(m); }
// GHOST: what the helmet shows when the jet "vanishes" — the airframe + cockpit as faint x-ray edges over the world
// (each part gets an additive fresnel twin; the real part burns away with the dissolve ring, the twin stays)
const GH = { uK: { value: 0 }, uCol: { value: new THREE.Color(0.55, 1.0, 0.72) }, uT: XR.uT };
const ghostMat = new THREE.ShaderMaterial({ uniforms: GH, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false,
  vertexShader: `varying vec3 vN; varying vec3 vV; varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); vV = normalize(cameraPosition - w.xyz); gl_Position = projectionMatrix * viewMatrix * w; }`,
  fragmentShader: `uniform float uK, uT; uniform vec3 uCol; varying vec3 vN; varying vec3 vV; varying vec3 vW; void main(){ float f = 1.0 - abs(dot(normalize(vN), normalize(vV)));
    float rim = pow(f, 9.0) * 0.55;                                           // silhouettes of round parts (canopy, helmet, intakes)
    float crease = clamp(length(fwidth(normalize(vN))) * 4.0 - 0.2, 0.0, 1.0) * 0.45;   // hard edges = clean wireframe-like lines
    float e = max(rim, crease) + 0.003; e *= smoothstep(0.2, 0.9, length(cameraPosition - vW)); float scan = 0.85 + 0.15 * sin(vW.y * 90.0 - uT * 4.0);
    gl_FragColor = vec4(uCol * e * scan * uK, 1.0); }` });
const GHOSTS = [];
{ const src = []; JET.traverse((o) => { if (o.isMesh && !o.isInstancedMesh && o.name !== "canopy" && !(o.material && o.material.isShaderMaterial) && o.geometry.attributes.normal) { for (let p = o; p; p = p.parent) if (p === PIL.WR) return; src.push(o); } });
  for (const o of src) { const g = new THREE.Mesh(o.geometry, ghostMat); g.renderOrder = 6; g.visible = false; g.frustumCulled = o.frustumCulled; o.add(g); GHOSTS.push(g); } }
dissolvable(JET, [PIL.WR]);
// dissolve + ghost + IR in one call: r = ring radius (m) from c, g = ghost strength, ir = infrared amount (world + sky)
function vanish(c, r, g, ir = 0) { WIN.disC.value.copy(c); WIN.dis.value = r; GH.uK.value = g; GHOSTS.forEach((m) => (m.visible = g > 0.001));
  if (ir > 0) { WORLD.GU.uIR.value = 1; WORLD.GU.uIRall.value = ir; WORLD.SKY.uIR.value = ir; H.grade.uniforms.uVig.value = 0.3 + 0.12 * ir; hudShow("irview", ir); }
  PIL.P.mats.body.emissive.setRGB(0.3, 0.62, 0.4).multiplyScalar(ir * 0.14); }   // white-hot: the pilot's body glows in the thermal picture
// the six DAS camera cones (2 up, 2 down, 2 sides) — light cones with a soft gradient
DAS.forEach((d) => { d.glow = new THREE.Mesh(new THREE.RingGeometry(0.155, 0.19, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.35, 1.6, 0.7), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
  d.glow.position.z = 0.02; d.glow.visible = false; d.mesh.add(d.glow); });
const coneMat = (col) => new THREE.ShaderMaterial({ uniforms: { uK: { value: 0 }, uT: XR.uT, uCol: { value: new THREE.Color(col) } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  vertexShader: `varying vec2 vU; varying vec3 vN; varying vec3 vV; void main(){ vU = uv; vec4 w = modelMatrix * vec4(position, 1.0); vN = normalize(mat3(modelMatrix) * normal); vV = normalize(cameraPosition - w.xyz); gl_Position = projectionMatrix * viewMatrix * w; }`,
  fragmentShader: `uniform float uK, uT; uniform vec3 uCol; varying vec2 vU; varying vec3 vN; varying vec3 vV; void main(){ float along = 1.0 - vU.y; float f = 0.35 + 0.65 * pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 1.5);
    float rings = 0.8 + 0.2 * sin(along * 40.0 - uT * 8.0); gl_FragColor = vec4(uCol * f * rings * (1.0 - along) * uK * 0.17, 1.0); }` });
const CONES = DAS.map((d, i) => { const len = 7, ang = 0.95; const g = new THREE.ConeGeometry(Math.tan(ang) * len, len, 48, 1, true); g.translate(0, -len / 2, 0);   // apex at origin, opens toward -y
  const m = new THREE.Mesh(g, coneMat(i < 2 ? 0x57c7ff : i < 4 ? 0x3dff8c : 0xffd166)); m.position.copy(d.p); m.quaternion.setFromUnitVectors(V(0, -1, 0), d.n); m.renderOrder = 4; XJET.add(m); return m; });
// the stitched sphere of video: lat/long wires + the IR world painted inside (ground below the horizon, cool sky above)
const SPH = { uK: { value: 0 }, uW: { value: 0 }, uT: { value: 0 }, uDist: { value: 0 }, uRock: { value: WORLD.GU.uRock.value }, uSand: { value: WORLD.GU.uSand.value }, uPick: { value: 0 }, uDir: { value: V(0, -0.6, -0.8).normalize() } };
const sphMat = new THREE.ShaderMaterial({ uniforms: SPH, transparent: true, depthWrite: false, side: THREE.DoubleSide,
  vertexShader: `varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: `uniform float uK, uW, uT, uDist, uPick; uniform vec3 uDir; uniform sampler2D uRock, uSand; varying vec3 vD; ${NOISE}
    void main(){ vec3 d = normalize(vD); float lat = asin(d.y), lon = atan(d.z, d.x);
      float wire = max(smoothstep(0.96, 1.0, 1.0 - abs(fract(lat / 0.2618 + 0.5) - 0.5) * 2.0), smoothstep(0.96, 1.0, 1.0 - abs(fract(lon / 0.2618 + 0.5) - 0.5) * 2.0));
      vec3 c = vec3(0.3, 0.8, 1.0) * wire * uW;
      vec3 ir; if (d.y < -0.02) { vec2 q = d.xz * (160.0 / -d.y); q.y -= uDist; float th = dot(texture2D(uRock, q / 38.0).rgb * 0.6 + texture2D(uSand, q / 190.0).rgb * 0.5, vec3(0.4)); th *= 0.7 + 0.6 * fbm(vec3(q / 400.0, 2.0)); ir = vec3(0.03, 0.08, 0.04) + vec3(0.45, 1.2, 0.6) * pow(th, 0.9) * (1.0 - smoothstep(-0.05, -0.0, d.y) * 0.6); }
      else { ir = vec3(0.01, 0.05, 0.03) + vec3(0.05, 0.2, 0.1) * (1.0 - d.y); }
      // the 40° × 30° piece the helmet picks (around uDir)
      vec3 f = normalize(uDir), r = normalize(cross(f, vec3(0.0, 1.0, 0.0))), u = cross(r, f); float ax = atan(dot(d, r), dot(d, f)), ay = atan(dot(d, u), dot(d, f));
      float inPick = (dot(d, f) > 0.0 && abs(ax) < 0.349 && abs(ay) < 0.262) ? 1.0 : 0.0; float edge = inPick * (1.0 - smoothstep(0.0, 0.02, min(0.349 - abs(ax), 0.262 - abs(ay))));
      vec3 col = c + ir * uK * mix(1.0, 0.35 + 0.65 * inPick, uPick) + vec3(1.0, 0.9, 0.4) * edge * uPick * 2.0;
      gl_FragColor = vec4(col, clamp(uW * wire + uK * 0.92, 0.0, 1.0)); }` });
const SPHERE = new THREE.Mesh(new THREE.SphereGeometry(8, 96, 48), sphMat); SPHERE.renderOrder = 6; HOLO.add(SPHERE);
// magnetic field lines from the transmitter (dipole: r = L·sin²θ), pulses running along them
const FL = { uT: { value: 0 }, uK: { value: 0 } };
const fieldMat = new THREE.ShaderMaterial({ uniforms: FL, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  vertexShader: `varying float vS; attribute float s; void main(){ vS = s; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: `uniform float uT, uK; varying float vS; void main(){ float p = 0.35 + 0.65 * pow(0.5 + 0.5 * sin(vS * 40.0 - uT * 7.0), 4.0); gl_FragColor = vec4(vec3(1.0, 0.45, 0.85) * p * uK, 1.0); }` });
const FIELD = new THREE.Group(); { const pos = [], ss = [];
  for (const L of [0.22, 0.34, 0.5, 0.72]) for (let k = 0; k < 10; k++) { const ph = (k / 10) * TAU; let prev = null;
    for (let i = 0; i <= 90; i++) { const th = 0.08 + (i / 90) * (Math.PI - 0.16); const r = L * Math.sin(th) ** 2; const p = V(r * Math.sin(th) * Math.cos(ph), r * Math.cos(th), r * Math.sin(th) * Math.sin(ph));
      if (prev) { pos.push(...prev.toArray(), ...p.toArray()); ss.push((i - 1) / 90 * L * 3, i / 90 * L * 3); } prev = p; } }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("s", new THREE.Float32BufferAttribute(ss, 1));
  FIELD.add(new THREE.LineSegments(g, fieldMat)); FIELD.renderOrder = 8; }
CK.SEAT.add(FIELD); FIELD.position.copy(CK.XMIT.position);

// ------------------------------------------------------------------------- STUDIO: helmet on a pedestal / head scan
const STU = new THREE.Group(); scene.add(STU); STU.position.set(0, -2000, 0);
const stuFloor = new THREE.Mesh(new THREE.CircleGeometry(12, 64), new THREE.MeshPhysicalMaterial({ color: 0x0b0d10, roughness: 0.35, clearcoat: 0.6, envMap: ENV, envMapIntensity: 0.15 })); stuFloor.rotation.x = -Math.PI / 2; stuFloor.receiveShadow = true; STU.add(stuFloor);
const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 1.05, 64), new THREE.MeshPhysicalMaterial({ color: 0x15181c, roughness: 0.3, metalness: 0.6, clearcoat: 0.8, envMap: ENV, envMapIntensity: 0.5 })); ped.position.y = 0.525; ped.castShadow = ped.receiveShadow = true; STU.add(ped);
const pedRing = new THREE.Mesh(new THREE.TorusGeometry(0.325, 0.006, 8, 96), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.4, 1.4, 0.7), toneMapped: false })); pedRing.rotation.x = Math.PI / 2; pedRing.position.y = 1.052; STU.add(pedRing);
const SH2 = await makeHelmet(null); /* no envMap → hd.js studio reflections, not the desert */ STU.add(SH2.HM); SH2.HM.position.set(0, 1.21, 0); SH2.MK.visible = false;
const spot = new THREE.SpotLight(0xfff2e6, 40, 8, 0.45, 0.6, 1.5); spot.position.set(1.2, 3.2, 1.4); spot.target = SH2.HM; spot.castShadow = true; STU.add(spot);
// head-scan rig: laser rings + the scanned mesh (wireframe clone of the head clipped at the ring)
const ringMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.3, 1.6, 0.6), toneMapped: false, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
const RINGS = [0, 1].map(() => { const r = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.0025, 8, 128), ringMat); r.rotation.x = Math.PI / 2; return r; });
const scanPlane = new THREE.Plane(V(0, -1, 0), 0), wireMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.25, 1.3, 0.55), wireframe: true, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, clippingPlanes: [scanPlane] });
const WIRES = []; PIL.P.meshes.forEach((m) => { if (!m.isSkinnedMesh) return; const w = new THREE.SkinnedMesh(m.geometry, wireMat); w.bind(m.skeleton, m.bindMatrix); w.frustumCulled = false; w.visible = false; m.parent.add(w); w.position.copy(m.position); w.quaternion.copy(m.quaternion); w.scale.copy(m.scale); WIRES.push(w); });
RINGS.forEach((r) => scene.add(r));

// ------------------------------------------------------------------------------------------ HUD / labels / overlays
callouts({ das: ["DAS aperture", "#ffd166", "an infrared camera in the skin"], nohud: ["No head-up display", "#ff8a3d", "nothing on the glare shield"], xmit: ["Transmitter", "#ff7ad9", "magnetic field source"],
  sens: ["Helmet sensors", "#ff7ad9", "read the field"], proj: ["Projector", "#3dff8c", "one per eye"], cam: ["Night camera", "#57c7ff", "on the helmet"], imu: ["Motion sensor", "#ffd166", "predicts the next move"],
  wing: ["388th Fighter Wing", "#3dff8c", "Hill AFB, Utah"] });
const card = (a, b, c = "#fff") => `<div style="padding:18px 26px;border-radius:22px;background:rgba(8,10,16,.8);border:1.5px solid rgba(255,255,255,.2);text-align:center"><div style="font:700 24px M;letter-spacing:.14em;color:#aab3bd">${a}</div><div style="font:900 58px D;font-stretch:112%;color:${c};margin-top:6px" id="cv_${a.replace(/\W/g, "")}">${b}</div></div>`;
hudEl("count", `<div style="width:1080px;display:flex;justify-content:center">${card("DAS CAMERAS", "0 / 6", "#57c7ff")}</div>`, { left: "0px", top: "1450px" });
hudEl("angle", `<div style="width:1080px;display:flex;justify-content:center">${card("HEAD ANGLE", "0°", "#ff7ad9")}</div>`, { left: "0px", top: "1450px" });
hudEl("fov", `<div style="width:1080px;display:flex;justify-content:center;gap:18px">${card("WIDE", "40°", "#3dff8c")}${card("TALL", "30°", "#3dff8c")}</div>`, { left: "0px", top: "1450px" });
hudEl("price", `<div style="width:1080px;display:flex;justify-content:center">${card("PER HELMET", "$0", "#ffd166")}</div>`, { left: "0px", top: "1450px" });
hudEl("lagtag", `<div style="padding:12px 22px;border-radius:30px;background:rgba(40,8,8,.8);border:1.5px solid #ff5a4a;font:800 30px M;letter-spacing:.12em;color:#ffb0a0">EARLY HELMETS · PICTURE LAGS</div>`, { left: "200px", top: "300px" });
hudEl("newtag", `<div style="padding:12px 22px;border-radius:30px;background:rgba(8,30,14,.8);border:1.5px solid #3dff8c;font:800 30px M;letter-spacing:.12em;color:#b8ffd0">NEWER HELMETS · PREDICTED</div>`, { left: "215px", top: "300px" });
hudEl("slow", `<div style="padding:10px 20px;border-radius:30px;background:rgba(8,10,16,.75);border:1.5px solid rgba(255,255,255,.25);font:700 24px M;letter-spacing:.14em;color:#cfd6dd">SLOWED DOWN TO BE SEEN</div>`, { left: "330px", top: "380px" });
hudEl("notscale", `<div style="padding:10px 20px;border-radius:30px;background:rgba(8,10,16,.75);border:1.5px solid rgba(255,255,255,.25);font:700 24px M;letter-spacing:.14em;color:#cfd6dd">NOT TO SCALE</div>`, { left: "410px", top: "1340px" });
// the visor symbology (screen space, green): pitch ladder, speed + altitude boxes, heading tape, a target box
hudEl("sym", `<svg width="1080" height="1920" viewBox="0 0 1080 1920" style="position:absolute;left:0;top:0"><g id="symG" fill="none" stroke="#5dff9c" stroke-width="4" font-family="M" font-weight="700" font-size="38" style="filter:drop-shadow(0 0 6px rgba(61,255,140,.8))">
  <rect x="120" y="880" width="170" height="64" rx="6"/><text id="symSpd" x="205" y="926" text-anchor="middle" fill="#5dff9c" stroke="none">450</text><text x="205" y="980" text-anchor="middle" fill="#5dff9c" stroke="none" font-size="26">KTS</text>
  <rect x="790" y="880" width="170" height="64" rx="6"/><text id="symAlt" x="875" y="926" text-anchor="middle" fill="#5dff9c" stroke="none">500</text><text x="875" y="980" text-anchor="middle" fill="#5dff9c" stroke="none" font-size="26">FT AGL</text>
  <g id="symHdg"></g><path d="M500 912 h30 l10 18 l10 -18 h30" /><circle cx="540" cy="912" r="10"/>
  <g id="symLad"></g><g id="symTgt"><rect x="-46" y="-46" width="92" height="92"/><path d="M-60 0 h-30 M60 0 h30 M0 -60 v-30 M0 60 v30"/><text x="0" y="-104" text-anchor="middle" fill="#ffd166" stroke="none" font-size="30">TGT 4.2 NM</text></g></g></svg>`, { left: "0px", top: "0px" });
hudEl("winframe", `<svg width="1080" height="1920" viewBox="0 0 1080 1920" style="position:absolute;left:0;top:0"><rect id="wfR" fill="none" stroke="#5dff9c" stroke-width="3" stroke-dasharray="18 10" style="filter:drop-shadow(0 0 8px rgba(61,255,140,.9))"/><text id="wfT" fill="#5dff9c" font-family="M" font-weight="700" font-size="30" letter-spacing="3">VISOR WINDOW · INFRARED</text></svg>`, { left: "0px", top: "0px" });

hudEl("irview", `<svg width="1080" height="1920" viewBox="0 0 1080 1920" style="position:absolute;left:0;top:0"><g fill="none" stroke="#5dff9c" stroke-width="4" opacity=".85" style="filter:drop-shadow(0 0 8px rgba(61,255,140,.9))">
  <path d="M90 420 v-70 h70 M990 420 v-70 h-70 M90 1500 v70 h70 M990 1500 v70 h-70"/><path d="M520 960 h40 M540 940 v40" stroke-width="3"/></g>
  <text x="540" y="320" text-anchor="middle" fill="#5dff9c" font-family="M" font-weight="700" font-size="30" letter-spacing="4" style="filter:drop-shadow(0 0 6px rgba(0,0,0,.9))">HELMET VIEW · DAS INFRARED</text></svg>`, { left: "0px", top: "0px" });
// screen-space window helper (pixels from the top-left like CSS; the shaders want GL pixels from the bottom-left × RS)
const RS = H.r.getSize(new THREE.Vector2()).x / H.W;
function setWin(x0, y0, x1, y1, k) {
  WIN.k.value = k; WORLD.GU.uWinK.value = k; WORLD.GU.uIR.value = 1;
  WIN.r.set(x0 * RS, (H.HH - y1) * RS, x1 * RS, (H.HH - y0) * RS); WORLD.GU.uWin.value.copy(WIN.r);
  if (k > 0) { const e = H.$("wfR"); e.setAttribute("x", x0); e.setAttribute("y", y0); e.setAttribute("width", x1 - x0); e.setAttribute("height", y1 - y0); const tt = H.$("wfT"); tt.setAttribute("x", x0 + 8); tt.setAttribute("y", y0 - 14); }
}
function symbology(t, k, yaw = 0, pitch = 0, tgt = null) {
  if (k <= 0) return; hudShow("sym", k);
  H.$("symSpd").textContent = Math.round(450 + Math.sin(t * 0.7) * 3); H.$("symAlt").textContent = Math.round(500 + Math.sin(t * 0.5) * 20);
  let hd = ""; const h0 = 357 + yaw; for (let i = -4; i <= 4; i++) { const hv = Math.round(h0 / 10) * 10 + i * 10; const x = 540 + (hv - h0) * 9; if (x < 300 || x > 780) continue; hd += `<path d="M${x} 640 v${hv % 30 === 0 ? 26 : 14}"/>` + (hv % 30 === 0 ? `<text x="${x}" y="620" text-anchor="middle" fill="#5dff9c" stroke="none" font-size="30">${String(((hv % 360) + 360) % 360 / 10).padStart(2, "0")}</text>` : ""); }
  H.$("symHdg").innerHTML = hd + `<path d="M540 680 l-12 -18 h24 z" fill="#5dff9c"/>`;
  let ld = ""; for (const p of [-10, -5, 5, 10]) { const y = 912 - (p - pitch) * 22; ld += `<path d="M380 ${y} h90 ${p < 0 ? 'm20 0 h20 m20 0 h20' : ''} M610 ${y} h90" ${p < 0 ? 'stroke-dasharray="20 12"' : ""}/><text x="350" y="${y + 12}" text-anchor="end" fill="#5dff9c" stroke="none" font-size="26">${p}</text>`; } H.$("symLad").innerHTML = ld;
  if (tgt) { const [x, y, z] = H.project(tgt); H.$("symTgt").setAttribute("transform", `translate(${x},${y})`); H.$("symTgt").style.opacity = z < 1 && x > 60 && x < 1020 && y > 200 && y < 1700 ? 1 : 0; } else H.$("symTgt").style.opacity = 0;
}
const visorPic = (c, w, h, k) => { c.globalAlpha = k; c.strokeStyle = "#5dff9c"; c.lineWidth = 3; c.fillStyle = "#5dff9c"; c.font = "bold 22px M";
  c.strokeRect(150, 80, 50, 22); c.fillText("450", 155, 98); c.strokeRect(312, 80, 50, 22); c.fillText("500", 317, 98); for (let i = 0; i < 5; i++) { c.beginPath(); c.moveTo(200 + i * 25, 60); c.lineTo(200 + i * 25, 52); c.stroke(); }
  c.beginPath(); c.arc(256, 128, 8, 0, TAU); c.stroke(); c.strokeRect(286, 140, 26, 26); for (let i = -1; i <= 1; i += 2) { c.beginPath(); c.moveTo(200, 128 + i * 30); c.lineTo(230, 128 + i * 30); c.moveTo(282, 128 + i * 30); c.lineTo(312, 128 + i * 30); c.stroke(); } c.globalAlpha = 1; };

// ---------------------------------------------------------------------------------------------------------- helpers
const show = (s) => { JET.visible = s.jet !== false; WORLD.W.visible = s.world !== false; HOLO.visible = !!s.holo; STU.visible = !!s.stu; RINGS.forEach((r) => (r.visible = false)); WIRES.forEach((w) => (w.visible = false));
  PIL.WR.visible = s.pilot !== false; XJET.visible = !!s.holo; SPHERE.visible = false; FIELD.visible = false; CONES.forEach((c) => (c.material.uniforms.uK.value = 0)); parts.canopy.visible = s.canopy !== false; DAS.forEach((d) => { d.mesh.visible = true; d.glow.visible = false; });
  for (const n of ["nose", "body", "fins"]) parts[n].visible = s.skin !== false; CK.C.visible = s.cockpit !== false; scene.background = null; };
const shake = (t, a) => { H.cam.position.x += Math.sin(t * 61) * a + Math.sin(t * 37) * a * 0.6; H.cam.position.y += Math.sin(t * 53 + 1) * a; };
const J = (x, y, z) => JET.localToWorld(V(x, y, z));
function terrainFollow(t, spd = SPD) { WORLD.GU.uDist.value = t * spd; WORLD.GU.uT.value = t; const c = H.cam.position; WORLD.GU.uC.value.set(Math.round(c.x / 20) * 20, Math.round(c.z / 20) * 20); SPH.uDist.value = t * spd; }
// the pilot's head turn (deg) as a smooth function of time — used by picture, IR window and sound
const headYaw = (t) => { if (t >= at("tail") && t < at("nohud")) return 125 * smooth(prog(t, fr("tail", 0.1), fr("tail", 0.45))) * (1 - smooth(prog(t, fr("tail", 0.92), at("nohud") + 0.1)));
  if (t >= at("sensors") && t < at("proj")) return -38 * smooth(prog(t, fr("sensors", 0.25), fr("sensors", 0.7)));
  if (t >= at("symb") && t < at("why")) return 30 * Math.sin((t - at("symb")) * 1.1);
  if (t >= at("keep") && t < at("scan")) { const u = t - at("keep"); return 55 * Math.sin(u * 1.6); }
  return 0; };
const headPitch = (t) => { if ((t >= fr("hook", 0.4) && t < at("tail")) || (t >= at("down") && t < at("symb")) || t >= at("loop")) return 52; if (t >= at("sensors") && t < at("proj")) return 8 * smooth(prog(t, fr("sensors", 0.25), fr("sensors", 0.7))); return 0; };
window.HEAD = { headYaw, headPitch };

// ========================================================================================================== THE FILM
H.frame("", async (t) => {
  H.zoom = 1; H.bloom.strength = 0.35; H.grade.uniforms.uVig.value = 0.3; camRange(0.03, 40000); H.renderer = H.r;
  XR.uT.value = t; HB.uT.value = t; FL.uT.value = t; SPH.uT.value = t; WIN.k.value = 0; WORLD.GU.uWinK.value = 0; WORLD.GU.uIRall.value = 0; WORLD.GU.uIR.value = 0; WORLD.GU.uHot.value = 0; WORLD.SKY.uIR.value = 0; vanish(V(), 0, 0);
  JET.position.set(0, 0, 0); JET.rotation.set(0, 0, Math.sin(t * 0.6) * 0.03); PIL.HELM.innerM.opacity = 0; PIL.HELM.HM.visible = true; PIL.P.mats.head.visible = true; PIL.HELM.MK.visible = true; H.key.intensity = 3.2; H.hemi.intensity = 0.6; H.envK.value = 0.5;
  noz.visible = true; drawPCD(CK.PCD, t, 1); sunLight(); PANEL.visible = false; BEAMS.forEach((b) => (b.visible = false)); PIL.HELM.visorM.opacity = 0.9; spot.intensity = 0;
  if (PIL.WR.parent !== CK.C) CK.C.add(PIL.WR); PIL.WR.position.copy(HIP); PIL.WR.rotation.set(0.3, 0, 0);
  const yaw = headYaw(t), pitch = headPitch(t);
  seat({ yaw, pitch });
  show({});

  if (t < at("tail")) { // HOOK: over his shoulder down the length of the jet; then the whole jet burns away around him
    // (a ring growing from his seat) and he sits in the open over the desert — only a ghost of the airframe is left
    if (t < fr("hook", 0.3)) { seat({ yaw: 0, pitch: 0 }); move(t, 0, fr("hook", 0.3), [J(0.35, 1.55, 0.4), J(0, 0.7, -16), 52], [J(0.3, 1.6, 0.1), J(0, 0.5, -16), 50], 0.05); shake(t, 0.004); }
    else { seat({ yaw: 0, pitch: Math.min(pitch, 0) });
      move(t, fr("hook", 0.3), at("tail"), [J(0.3, 1.62, 0.1), J(0, 0.2, -5.5), 50], [J(0.55, 2.3, 0.9), J(0, -0.4, -3.2), 54], 0.03);
      const k = ease(prog(t, fr("hook", 0.4), fr("hook", 0.92))); vanish(CW(...HIP.toArray()), k * 24, smooth(prog(t, fr("hook", 0.45), fr("hook", 0.8))) * 0.75); }
    terrainFollow(t);
  } else if (t < at("nohud")) { // TAIL: he turns to look over his shoulder… then HIS view: full-frame infrared, the jet a ghost
    const pov = fr("tail", 0.34);
    if (t < pov) { move(t, at("tail"), pov, [J(-0.45, 1.25, -2.55), J(0.6, 0.6, 6), 58], [J(-0.4, 1.2, -2.7), J(0.7, 0.5, 6), 58], 0.03); }
    else { const e = eyeW(); PIL.WR.visible = false; const u = prog(t, pov, at("nohud"));
      look(e, gazeW(10).lerp(J(1.6, 1.3, 7.5), 0.7), 74 - 6 * u); camRange(0.02, 40000);
      const k = ease(prog(t, pov, pov + 0.55)); vanish(e, k * 30, 0.65 * smooth(prog(t, pov, pov + 0.4)), smooth(prog(t, pov, pov + 0.25)) * (1 - smooth(prog(t, fr("tail", 0.96), at("nohud"))))); }
    terrainFollow(t);
  } else if (t < at("helmet")) { // NO HUD: the bare glare shield (under the gold canopy)
    move(t, at("nohud"), at("helmet"), [J(0.18, 0.86, -1.85), J(0, 0.25, -3.2), 46], [J(0.12, 0.8, -2.15), J(0, 0.22, -3.2), 44], 0.02);
    callout("nohud", t, fr("nohud", 0.25), at("helmet"), J(0, 0.36, -3.05), 540, 520); terrainFollow(t);
  } else if (t < at("jet")) { // ALL THREE COME FROM HIS HELMET: push in on the visor, symbology glowing inside it
    show({}); const k = smooth(prog(t, at("helmet"), fr("helmet", 0.6)));
    PIL.HELM.innerM.opacity = k; PIL.HELM.draw((c, w, h) => visorPic(c, w, h, 1));
    const hp = helmetW(); move(t, at("helmet"), at("jet"), [J(0.5, 0.9, -3.0), hp, 32], [J(0.2, 0.78, -2.65), hp, 26], 0.02); terrainFollow(t);
  } else if (t < at("six")) { // THE JET: a flyby over the Utah range
    const u = t - at("jet"); JET.rotation.z = -0.25 + Math.sin(u * 0.5) * 0.05; JET.updateMatrixWorld(true);
    const cz = lerp(-70, 45, ease(prog(t, at("jet"), at("six") + 0.3)));
    look(V(16, -4.5, cz), V(0, 0, cz * 0.15), 34);
    title(t, fr("jet", 0.05), fr("jet", 0.6), "U.S. Air Force stealth fighter", "F-35A<br>Lightning II", 150);
    callout("wing", t, fr("jet", 0.55), at("six"), J(0, 1.1, -1), 760, 1180); terrainFollow(t); sunLight(V(0, 0, 0), 12);
  } else if (t < at("updown")) { // SIX INFRARED CAMERAS in the skin: macro on the side window → the others light up
    const d = DAS[5]; const p = d.p.clone(); JET.rotation.z = 0; JET.updateMatrixWorld(true);
    if (t < at("das")) move(t, at("six"), at("das"), [J(p.x + 1.6, p.y + 0.5, p.z - 1.6), J(p.x, p.y, p.z), 30], [J(p.x + 1.1, p.y + 0.32, p.z - 0.9), J(p.x, p.y, p.z), 28], 0.02);
    else move(t, at("das"), at("updown"), [J(5.5, 3.6, -17), J(0, 0.2, -1.5), 40], [J(7.5, 3.0, -15.5), J(0, 0.2, -0.5), 40], 0.02);
    callout("das", t, fr("six", 0.3), at("das") + 0.3, J(p.x, p.y, p.z), 300, 1180);
    if (t > at("das")) { title(t, fr("das", 0.1), at("updown"), "AN/AAQ-37", "Distributed<br>Aperture System", 150); }
    DAS.forEach((d, i) => { const k = t < at("das") ? (i === 5 ? smooth(prog(t, fr("six", 0.35), fr("six", 0.6))) : 0) : smooth(prog(t, fr("das", 0.05 + i * 0.1), fr("das", 0.15 + i * 0.1)));
      d.glow.visible = k > 0.01; d.glow.material.opacity = k * (0.75 + 0.25 * Math.sin(t * 6 + i)); });
    terrainFollow(t); sunLight(V(0, 0, -3), 8);
  } else if (t < at("seat")) { // DIMENSION SHIFT: x-ray jet in holo space → 6 cones → sphere → the 40° × 30° piece
    show({ world: false, holo: true, skin: false, cockpit: false, pilot: false, canopy: false }); DAS.forEach((d) => (d.mesh.visible = false)); noz.visible = false;
    camRange(0.05, 2000); H.key.intensity = 0; H.hemi.intensity = 0.15; JET.rotation.set(0, 0, 0); XJET.rotation.set(0, 0, 0);
    const a = 0.75 + (t - at("updown")) * 0.07; const R = t < at("sphere") ? 24 : lerp(24, 44, smooth(prog(t, at("sphere"), fr("sphere", 0.5))));
    look(V(Math.sin(a) * R, 7 + (t > at("sphere") ? 4 : 0), Math.cos(a) * R), V(0, 0, 0.5), 36);
    const kc = (i) => { const s = i < 2 ? fr("updown", 0.1 + i * 0.25) : i < 4 ? fr("updown", 0.45 + (i - 2) * 0.25) : fr("sides", 0.15 + (i - 4) * 0.3); return smooth(prog(t, s, s + 0.5)); };
    let n = 0; CONES.forEach((c, i) => { const k = kc(i); n += k > 0.5 ? 1 : 0; const grow = t > at("every") ? lerp(1, 1.5, smooth(prog(t, at("every"), fr("every", 0.7)))) : 1;
      c.material.uniforms.uK.value = k * (t > at("sphere") ? 1 - smooth(prog(t, at("sphere"), fr("sphere", 0.5))) : 1); c.scale.set(grow, k, grow); });
    H.$("cv_DASCAMERAS").textContent = `${n} / 6`; hudShow("count", win(t, fr("updown", 0.05), at("sphere"))); hudShow("notscale", win(t, at("updown"), at("sphere")));
    if (t > at("sphere") - 0.3) { SPHERE.visible = true; const k = smooth(prog(t, at("sphere") - 0.3, fr("sphere", 0.4))); SPH.uW.value = k; SPH.uK.value = smooth(prog(t, fr("sphere", 0.35), fr("sphere", 0.9)));
      SPH.uPick.value = smooth(prog(t, fr("pick", 0.15), fr("pick", 0.5))); SPHERE.scale.setScalar(lerp(0.4, 1, out(k))); XR.uK.value = lerp(1, 0.5, k); }
    else { XR.uK.value = 1; }
    if (t > at("pick")) { hudShow("fov", win(t, fr("pick", 0.4), at("seat"))); }
    terrainFollow(t);
  } else if (t < at("proj")) { // HEAD TRACKING: x-ray cockpit, field from the seat, sensors on the helmet, head angle
    show({}); WIN.cut.value = 1; FIELD.visible = true; FL.uK.value = smooth(prog(t, fr("seat", 0.2), fr("seat", 0.6)));
    for (const n of ["nose", "body", "fins"]) parts[n].visible = false; XJET.visible = true; HOLO.visible = true; holoBg.visible = false; grid.visible = false; XR.uK.value = 0.35;
    const hp = helmetW();
    if (t < at("sensors")) move(t, at("seat"), at("sensors"), [J(1.6, 1.3, -0.9), J(0, 0.45, -1.8), 40], [J(1.3, 1.15, -1.25), J(0, 0.5, -1.85), 40], 0.02);
    else move(t, at("sensors"), at("proj"), [J(1.25, 1.1, -1.9), J(0, 0.55, -2.0), 40], [J(1.15, 1.0, -2.3), J(0, 0.6, -2.05), 38], 0.02);
    callout("xmit", t, fr("seat", 0.3), at("sensors"), CK.SEAT.localToWorld(CK.XMIT.position.clone()), 300, 1200);
    callout("sens", t, fr("sensors", 0.1), fr("sensors", 0.55), PIL.HELM.SENS.getWorldPosition(V()), 760, 520);
    H.$("cv_HEADANGLE").textContent = `${Math.round(-yaw)}°`; hudShow("angle", win(t, fr("sensors", 0.2), at("proj")));
    terrainFollow(t); H.key.intensity = 1.2;
  } else if (t < at("down")) { // PROJECTORS → visor; 40° × 30°
    show({ canopy: false, world: true }); for (const n of ["nose", "body", "fins"]) parts[n].visible = false; scene.attach(PIL.WR); CK.C.visible = false;
    H.key.intensity = 2.2; H.hemi.intensity = 0.5; H.envK.value = 0.9; sunLight(helmetW(), 2); scene.background = new THREE.Color(0x0d1418); WORLD.W.visible = false;
    const k = smooth(prog(t, fr("proj", 0.25), fr("proj", 0.6))); PIL.HELM.innerM.opacity = k; PIL.HELM.draw((c, w, h) => { c.fillStyle = "rgba(20,90,45,0.55)"; c.fillRect(120, 40, 272, 176); visorPic(c, w, h, 1); });
    PIL.HELM.visorM.opacity = lerp(0.9, 0.45, k);
    const hp = helmetW(); const side = PIL.HELM.HM.localToWorld(V(0.75, 0.14, 0.62));
    if (t < at("fov")) move(t, at("proj"), at("fov"), [side, hp, 30], [PIL.HELM.HM.localToWorld(V(0.6, 0.1, 0.72)), hp, 30], 0.01);
    else move(t, at("fov"), at("down"), [PIL.HELM.HM.localToWorld(V(0.0, 0.05, 0.75)), hp, 28], [PIL.HELM.HM.localToWorld(V(0.0, 0.04, 0.62)), hp, 28], 0.01);
    beams(t, k); callout("proj", t, fr("proj", 0.2), at("fov"), PIL.HELM.PROJ[1].getWorldPosition(V()), 760, 560); callout("cam", t, fr("proj", 0.55), at("fov"), PIL.HELM.camH.getWorldPosition(V()), 300, 560);
    hudShow("fov", win(t, fr("fov", 0.05), at("down")));
  } else if (t < at("symb")) { // LOOKING DOWN: the floor burns away from his boots — full-frame infrared desert under him
    const e = eyeW(); const k = ease(prog(t, fr("down", 0.3), fr("down", 0.85))), ir = smooth(prog(t, fr("down", 0.28), fr("down", 0.5)));
    if (t < at("desert")) { PIL.HELM.HM.visible = false; PIL.P.mats.head.visible = false; look(e, PIL.HELM.HM.localToWorld(V(0, -0.035, 0.07)).add(CW(0, -0.55, -2.55).sub(e).normalize()), 70); camRange(0.02, 40000);
      vanish(CW(0, -0.42, -2.6), k * 26, 0.65 * smooth(prog(t, fr("down", 0.32), fr("down", 0.6))), ir); }
    else { // third person: the pilot sits in the open over the IR desert, the jet a ghost around him
      move(t, at("desert"), at("symb"), [J(1.5, 1.9, -0.6), J(0, -0.4, -2.4), 48], [J(1.2, 1.7, -1.4), J(0, -0.45, -2.5), 46], 0.03);
      vanish(CW(...HIP.toArray()), 40, 0.6, 1); }
    terrainFollow(t);
  } else if (t < at("keep")) { // SYMBOLOGY wherever he looks; then the flyby: no HUD needed
    if (t < at("why")) { const e = eyeW(); PIL.HELM.HM.visible = false; PIL.P.mats.head.visible = false; look(e, gazeW(10), 62); camRange(0.02, 40000); setWin(0, 0, 1080, 1920, 0);
      symbology(t, win(t, fr("symb", 0.05), at("why")), yaw, -headPitch(t), V(-80, -140, -1500 + SPD * (t - at("symb"))));
      terrainFollow(t); }
    else { const u = t - at("why"); JET.rotation.z = 0.35 * Math.sin(u * 0.7) + 0.15; JET.updateMatrixWorld(true); look(V(-9 + u * 1.2, 3.2, -26 + u * 4), V(0, 0, -1.5), 34); terrainFollow(t); sunLight(V(0, 0, 0), 12); }
  } else if (t < at("scan")) { // LAG: the picture must keep up with the head (slowed down to be seen)
    show({}); const hp = helmetW(); H.key.intensity = 2.6;
    move(t, at("keep"), at("scan"), [J(0.42, 1.5, -1.05), J(0, 0.55, -2.9), 66], [J(0.38, 1.46, -1.2), J(0, 0.55, -2.95), 66], 0.01);
    lagPanel(t); terrainFollow(t);
    hudShow("lagtag", win(t, fr("lag", 0.05), at("predict"))); hudShow("newtag", win(t, fr("predict", 0.05), at("scan"))); hudShow("slow", win(t, at("lag"), at("scan")));
    if (t > at("predict")) callout("imu", t, fr("predict", 0.2), at("scan"), PIL.HELM.SENS.getWorldPosition(V()), 760, 1220);
  } else if (t < at("loop")) { // HEAD SCAN → the helmet on a pedestal, $400,000
    show({ world: false, jet: false, stu: true, pilot: false }); scene.background = new THREE.Color(0x06080b); H.key.intensity = 0.3; H.hemi.intensity = 0.2;
    if (t < at("cost")) { // reuse the pilot head: put the wrapper in the studio, helmet off, laser rings sweep
      scanHead(t);
    } else { SH2.HM.rotation.y = (t - at("cost")) * 0.35 - 0.6; SH2.innerM.opacity = 0.6; SH2.draw((c, w, h) => visorPic(c, w, h, 0.7));
      const a = 0.4 + (t - at("cost")) * 0.08; look(V(Math.sin(a) * 1.25, 1.42, Math.cos(a) * 1.25).add(STU.position), V(0, 1.18, 0).add(STU.position), 30);
      const v = Math.round(400000 * ease(prog(t, fr("cost", 0.1), fr("cost", 0.75))) / 1000) * 1000; H.$("cv_PERHELMET").textContent = "$" + v.toLocaleString("en-US");
      hudShow("price", win(t, fr("cost", 0.05), at("loop") + 0.2)); }
  } else { // LOOP: looking down again — the floor disappears → end card
    const e = eyeW(); const k = smooth(prog(t, fr("loop", 0.3), fr("loop", 0.8)));
    PIL.HELM.HM.visible = false; PIL.P.mats.head.visible = false; look(e, e.clone().add(CW(0, -0.55, -2.55).sub(e).normalize()), 70); camRange(0.02, 40000);
    vanish(CW(0, -0.42, -2.6), ease(k) * 26, 0.65 * k, smooth(prog(t, fr("loop", 0.28), fr("loop", 0.5)))); terrainFollow(t);
  }
  if (window.DBG && window.DBG[0]) { const d = window.DBG[0].split(",").map(Number); const jl = window.DBG[1] && window.DBG[1].includes("jet");
    look(jl ? J(d[0], d[1], d[2]) : V(d[0], d[1], d[2]), jl ? J(d[3], d[4], d[5]) : V(d[3], d[4], d[5]), d[6]);
    if (window.DBG[1] && window.DBG[1].includes("noskin")) { for (const n of ["nose", "body", "fins"]) parts[n].visible = false; parts.canopy.visible = false; }
    if (window.DBG[1] && window.DBG[1].includes("clean")) { for (const id of ["hud", "lines", "title", "sub"]) { const e = H.$(id); if (e) e.style.visibility = "hidden"; } } }
});

// --------------------------------------------------------------------------------------- shot helpers (defined late)
const beamMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.3, 1.5, 0.6), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
const BEAMS = [-1, 1].map(() => { const m = new THREE.Mesh(new THREE.ConeGeometry(0.014, 1, 24, 1, true), beamMat); m.renderOrder = 9; scene.add(m); return m; });
function beams(t, k) { beamMat.opacity = 0.22 * k; BEAMS.forEach((b, i) => { const s = i ? 1 : -1; const a = PIL.HELM.HM.localToWorld(V(s * 0.142, 0.012, 0.1)), z = PIL.HELM.HM.localToWorld(V(s * 0.035, -0.02, 0.17));
  const d = z.clone().sub(a); b.position.copy(a).addScaledVector(d, 0.5); b.scale.set(1, d.length(), 1); b.quaternion.setFromUnitVectors(V(0, -1, 0), d.normalize()); b.visible = k > 0; }); }
// the helmet picture = a LIVE render: a camera at his eyes looking where the picture is drawn (40° × 30°), the real desert in IR
const IRRT = new THREE.WebGLRenderTarget(640, 480, { type: THREE.HalfFloatType }); const IRCAM = new THREE.PerspectiveCamera(30, 4 / 3, 0.5, 40000);
const PANEL = new THREE.Mesh(new THREE.PlaneGeometry(0.64, 0.48), new THREE.ShaderMaterial({ uniforms: { uT: { value: 0 }, uK: { value: 0 }, uSm: { value: 0 }, uRock: { value: IRRT.texture }, uOff: { value: 0 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide,
  vertexShader: `varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: `uniform float uT, uK, uSm, uOff; uniform sampler2D uRock; varying vec2 vU; void main(){ vec3 acc = vec3(0.0);
    for (int i = 0; i < 6; i++) { float o = float(i) * uSm * 0.03; acc += texture2D(uRock, vec2(clamp(vU.x + o, 0.0, 1.0), vU.y)).rgb; } acc /= 6.0;   // smear = the lag
    float scan = 0.94 + 0.06 * sin(vU.y * 480.0); vec3 c = acc * scan * 1.15; float e = step(0.02, vU.x) * step(vU.x, 0.98) * step(0.03, vU.y) * step(vU.y, 0.97);
    c = mix(vec3(0.4, 1.4, 0.7), c, e); gl_FragColor = vec4(c, uK * 0.92); }` }));
PANEL.renderOrder = 9; scene.add(PANEL); PANEL.visible = false;
let lagState = { a: 0, t: -1 };
function lagPanel(t) { // the picture panel follows the head direction: lagged (early) vs predicted (newer); computed from headYaw
  PANEL.visible = true; const u = PANEL.material.uniforms; u.uT.value = t; u.uK.value = win(t, fr("keep", 0.1), at("scan"));
  const early = t < at("predict"); const lag = early && t > at("lag") ? 0.32 : early ? 0.0 : -0.06;   // seconds behind (or ahead = prediction)
  const yl = headYaw(t - lag), pl = 0; u.uSm.value = early && t > at("lag") ? Math.abs(headYaw(t) - headYaw(t - 0.1)) * 0.08 : 0; u.uOff.value = -yl * 0.01;
  const hp = helmetW(); const q = JET.getWorldQuaternion(new THREE.Quaternion());
  const dir = V(0, 0, -1).applyAxisAngle(V(0, 1, 0), yl * D).applyQuaternion(q); PANEL.position.copy(hp).addScaledVector(dir, 0.62).add(V(0, -0.02, 0)); PANEL.lookAt(hp);
  // render what the DAS sees in that direction (10° below the horizon line), in infrared, into the picture
  const e = eyeW(); IRCAM.position.copy(e); IRCAM.lookAt(e.clone().add(dir.clone().applyAxisAngle(V(1, 0, 0).applyQuaternion(q), -10 * D).multiplyScalar(100)));
  const vis = [JET.visible, PANEL.visible, HOLO.visible, STU.visible]; JET.visible = PANEL.visible = HOLO.visible = STU.visible = false;
  const G = WORLD.GU, ir = [G.uIR.value, G.uIRall.value, WORLD.SKY.uIR.value]; G.uIR.value = 1; G.uIRall.value = 1; WORLD.SKY.uIR.value = 1;
  H.r.setRenderTarget(IRRT); H.r.render(scene, IRCAM); H.r.setRenderTarget(null);
  [JET.visible, PANEL.visible, HOLO.visible, STU.visible] = vis; [G.uIR.value, G.uIRall.value, WORLD.SKY.uIR.value] = ir;
}
function scanHead(t) { // the pilot (helmet off) in the studio; two laser rings sweep up and down; the scanned mesh is left behind
  PIL.WR.visible = true; PIL.HELM.HM.visible = false; const W = PIL.WR;   STU.add(W); W.position.set(0, 0.85, 0); W.rotation.set(0, 0, 0); PIL.sit({ yaw: Math.sin(t * 0.4) * 6, pitch: 0 }); W.updateMatrixWorld(true);
  const head = PIL.P.wpos("Bip01 Head"); const top = head.y + 0.2, bot = head.y - 0.12; const u = (t - at("scan")) / (at("cost") - at("scan"));
  const ry = lerp(top, bot, 0.5 - 0.5 * Math.cos(u * TAU * 1.5)); RINGS.forEach((r, i) => { r.visible = true; r.position.set(head.x, ry + (i ? 0.004 : 0), head.z - 0.02); r.scale.setScalar(1 + 0.15 * Math.sin((ry - bot) / (top - bot) * Math.PI)); });
  const lowest = Math.min(ry, lerp(top, bot, clamp(u * 3))); scanPlane.constant = -lowest; scanPlane.normal.set(0, 1, 0); scanPlane.constant = -lowest;   // keep wires above the lowest point the ring reached
  WIRES.forEach((w) => (w.visible = true));
  const a = 2.6 + u * 0.8; look(V(head.x + Math.sin(a) * 0.75, head.y + 0.08, head.z + Math.cos(a) * 0.75), V(head.x, head.y + 0.02, head.z), 30);
  H.key.intensity = 0; spot.intensity = 30;
}
await Promise.all(TEXP);
await H.ready();
