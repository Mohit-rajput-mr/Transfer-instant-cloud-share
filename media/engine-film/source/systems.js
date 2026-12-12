// The systems around the engine, built from engineering geometry with real-ish sizes (laid out closer together than in a
// car: the film says "not to scale" when they share a frame): radiator + fan + hoses, fuel tank with its pump, fuel line,
// ECU, accelerator pedal, catalytic converter, muffler, battery + cables, oil pump + gallery, a sectioned ignition coil.
import { THREE, H, RoundedBoxGeometry } from "./kit/hd.js";
import { M, CLIP, CLIP2, XC, XF, XB, DECK, HW, BW, R, tube, exX, D2R, TAU } from "./engine4.js";
const { V } = H;
const mesh = (g, m, cast = true) => { const o = new THREE.Mesh(g, m); o.castShadow = cast; o.receiveShadow = true; return o; };
const CL = [CLIP, CLIP2];
const cutMat = (m, col) => { H.cutaway(m, col); m.clippingPlanes = CL; return m; };
const curve = (pts) => new THREE.CatmullRomCurve3(pts, false, "centripetal");

/** a stream of particles riding a curve: points shader, soft round sprites. size = particle diameter in metres:
 *  the point size in pixels is size × (render height / (2·tan(fov/2))) / depth, kept in step with the camera by PSCALE */
export const PSCALE = { value: 1000 };
export function stream(scene, n, size, blending = THREE.NormalBlending) {
  const g = new THREE.BufferGeometry(); const pos = new Float32Array(n * 3), col = new Float32Array(n * 3), sz = new Float32Array(n);
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("color", new THREE.BufferAttribute(col, 3)); g.setAttribute("sz", new THREE.BufferAttribute(sz, 1));
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending, toneMapped: false, vertexColors: true, uniforms: { uS: { value: size }, uA: { value: 1 }, uP: PSCALE },
    vertexShader: `attribute float sz; uniform float uS, uP; varying vec3 vC; varying float vA; void main(){ vC = color; vA = step(0.001, sz); vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_PointSize = max(1.5, uS * uP * sz / -mv.z); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform float uA; varying vec3 vC; varying float vA; void main(){ vec2 d = gl_PointCoord - 0.5; float r = length(d); if (r > 0.5) discard; float a = smoothstep(0.5, 0.15, r) * vA * uA; gl_FragColor = vec4(vC * (0.9 + 0.4 * smoothstep(0.3, 0.0, r)), a); }` });
  const p = new THREE.Points(g, m); p.frustumCulled = false; p.renderOrder = 8; scene.add(p);
  const seeds = Array.from({ length: n }, (_, i) => { const h = (k) => { const x = Math.sin((i + 1) * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); }; return [h(1), h(2), h(3), h(4), h(5)]; });
  return { p, m, n, seeds, set(i, x, y, z, c, s = 1) { pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z; col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; sz[i] = s; },
    hide(i) { sz[i] = 0; }, commit() { g.attributes.position.needsUpdate = g.attributes.color.needsUpdate = g.attributes.sz.needsUpdate = true; },
    /** particles spread along a curve: u = frac(seed + flow), offset sideways by rad */
    along(cv, flow, rad, colorFn, count = n, sizeFn = null) { const P = V(0, 0, 0), T = V(0, 0, 0), N1 = V(0, 0, 0), N2 = V(0, 0, 0);
      for (let i = 0; i < n; i++) { if (i >= count) { sz[i] = 0; continue; } const s = seeds[i]; const u = ((s[0] + flow) % 1 + 1) % 1; cv.getPointAt(u, P); cv.getTangentAt(u, T);
        N1.set(0, 1, 0).cross(T); if (N1.lengthSq() < 1e-4) N1.set(1, 0, 0).cross(T); N1.normalize(); N2.copy(T).cross(N1).normalize();
        const a = s[1] * TAU, rr = Math.sqrt(s[2]) * rad; P.addScaledVector(N1, Math.cos(a) * rr).addScaledVector(N2, Math.sin(a) * rr);
        const c = colorFn(u, s); this.set(i, P.x, P.y, P.z, c, sizeFn ? sizeFn(u, s) : 0.7 + 0.6 * s[3]); } this.commit(); } };
}

export function buildSystems(scene, eng) {
  const S = {};
  const mat = {
    rad: new THREE.MeshPhysicalMaterial({ color: 0x8d9298, metalness: 0.9, roughness: 0.45 }),
    tank: new THREE.MeshPhysicalMaterial({ color: 0x2a2c30, metalness: 0.2, roughness: 0.55 }),
    hose: new THREE.MeshPhysicalMaterial({ color: 0x151618, roughness: 0.6, clearcoat: 0.2 }),
    fuelLine: new THREE.MeshPhysicalMaterial({ color: 0xb7bcc2, metalness: 1, roughness: 0.25 }),
    fan: new THREE.MeshPhysicalMaterial({ color: 0x1b1c1f, roughness: 0.45, clearcoat: 0.3 }),
    fuel: new THREE.MeshPhysicalMaterial({ color: 0xd8a426, roughness: 0.05, transparent: true, opacity: 0.6, depthWrite: false, emissive: new THREE.Color(0x4a3000), emissiveIntensity: 0.6 }),
    cat: cutMat(new THREE.MeshPhysicalMaterial({ color: 0xa7acb2, metalness: 1, roughness: 0.35, emissive: new THREE.Color(0), emissiveIntensity: 1 }), 0x9b3a2a),
    muff: cutMat(new THREE.MeshPhysicalMaterial({ color: 0x8e9399, metalness: 1, roughness: 0.42 }), 0x9b3a2a),
    pipe: new THREE.MeshPhysicalMaterial({ color: 0x9a9089, metalness: 1, roughness: 0.5, emissive: new THREE.Color(0), emissiveIntensity: 1 }),
    tankIn: new THREE.MeshPhysicalMaterial({ color: 0x3a3d42, metalness: 0.5, roughness: 0.45, side: THREE.BackSide }),
    tankCut: cutMat(new THREE.MeshPhysicalMaterial({ color: 0x2b2d31, metalness: 0.3, roughness: 0.5 }), 0x9b3a2a),
    batt: new THREE.MeshPhysicalMaterial({ color: 0x232427, roughness: 0.4, clearcoat: 0.4 }),
    red: new THREE.MeshPhysicalMaterial({ color: 0xb3261e, roughness: 0.4, clearcoat: 0.5 }),
    lead: new THREE.MeshPhysicalMaterial({ color: 0x8f9296, metalness: 1, roughness: 0.4 }),
    ecu: new THREE.MeshPhysicalMaterial({ color: 0x9aa0a6, metalness: 0.9, roughness: 0.4 }),
    pedal: new THREE.MeshPhysicalMaterial({ color: 0x2a2b2e, metalness: 0.4, roughness: 0.55 }),
    rubber: new THREE.MeshStandardMaterial({ color: 0x18181a, roughness: 0.9 }),
    copper: new THREE.MeshPhysicalMaterial({ color: 0xc27a43, metalness: 1, roughness: 0.28 }),
    coilCase: cutMat(new THREE.MeshPhysicalMaterial({ color: 0x17181b, roughness: 0.45, clearcoat: 0.4 }), 0x9b3a2a),
    core: new THREE.MeshPhysicalMaterial({ color: 0x4b4f55, metalness: 1, roughness: 0.4 }),
  };
  S.mat = mat;
  // ---------- radiator (front): aluminium core of tubes + fins, plastic end tanks, cap; electric fan behind it
  { const g = new THREE.Group(); g.position.set(-0.64, 0.13, 0); scene.add(g); S.radiator = g;
    const W = 0.62, Hh = 0.4, T = 0.032;
    const finTex = H.canvasTex(256, 256, (c, w, h) => { c.fillStyle = "#6f757c"; c.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 16) { c.fillStyle = "#b9bfc6"; c.fillRect(0, y, w, 6); } for (let x = 0; x < w; x += 4) { c.fillStyle = "rgba(30,32,36,0.55)"; c.fillRect(x, 0, 1.5, h); } });
    finTex.wrapS = finTex.wrapT = THREE.RepeatWrapping; finTex.repeat.set(8, 5);
    const coreM = new THREE.MeshPhysicalMaterial({ map: finTex, metalness: 0.7, roughness: 0.5, bumpMap: finTex, bumpScale: 2, emissive: new THREE.Color(0), emissiveIntensity: 1 }); S.radCore = coreM;
    const core = mesh(new THREE.BoxGeometry(T, Hh, W), coreM); g.add(core);
    for (const sy of [-1, 1]) { const tk = mesh(new RoundedBoxGeometry(T * 1.6, 0.045, W + 0.02, 3, 0.008), mat.fan); tk.position.y = sy * (Hh / 2 + 0.022); g.add(tk); }
    for (const sz of [-1, 1]) { const sd = mesh(new THREE.BoxGeometry(T * 1.2, Hh, 0.012), mat.rad); sd.position.z = sz * (W / 2 + 0.006); g.add(sd); }
    const cap = mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.012, 24), mat.lead); cap.position.set(0, Hh / 2 + 0.05, 0.18); g.add(cap);
    // fan + shroud behind the core (between radiator and engine)
    const fan = new THREE.Group(); fan.position.set(0.05, 0, 0); g.add(fan); S.fan = fan;
    const shroud = mesh(new THREE.TorusGeometry(0.175, 0.012, 10, 64), mat.fan); shroud.rotation.y = Math.PI / 2; shroud.position.x = 0.04; g.add(shroud);
    const hubM = mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.05, 32), mat.fan); hubM.rotation.z = Math.PI / 2; hubM.position.x = 0.07; g.add(hubM);
    const blades = new THREE.Group(); blades.position.x = 0.045; g.add(blades); S.blades = blades;
    for (let k = 0; k < 7; k++) { const bs = new THREE.Shape(); bs.moveTo(0.03, -0.018); bs.quadraticCurveTo(0.12, -0.045, 0.165, -0.02); bs.quadraticCurveTo(0.17, 0.02, 0.15, 0.035); bs.quadraticCurveTo(0.09, 0.03, 0.03, 0.018); bs.closePath();
      const bg = new THREE.ExtrudeGeometry(bs, { depth: 0.003, bevelEnabled: false, curveSegments: 10 }); const b = mesh(bg, mat.fan); const hb = new THREE.Group(); hb.rotation.x = (k / 7) * TAU; b.rotation.y = Math.PI / 2; b.rotation.x = 0.35; hb.add(b); blades.add(hb); }
  }
  // hoses: upper from the thermostat housing (front of the head) to the radiator top tank; lower from the bottom tank to the pump
  const thermo = mesh(new THREE.CylinderGeometry(0.022, 0.026, 0.04, 24), M.alu); thermo.rotation.z = Math.PI / 2; thermo.position.set(XF - 0.02, DECK + 0.03, -0.035); scene.add(thermo); S.thermo = thermo;
  S.hoseUp = curve([V(XF - 0.04, DECK + 0.03, -0.035), V(XF - 0.14, DECK + 0.04, -0.05), V(-0.5, 0.36, -0.12), V(-0.615, 0.36, -0.18)]);
  S.hoseLo = curve([V(-0.615, -0.1, 0.18), V(-0.5, -0.12, 0.16), V(XF - 0.12, 0.0, 0.05), V(XF - 0.07, 0.115, -0.03)]);
  S.hoses = [tube(S.hoseUp.getPoints(24), 0.017, mat.hose, 48, 16), tube(S.hoseLo.getPoints(24), 0.017, mat.hose, 48, 16)]; S.hoses.forEach((h) => scene.add(h));
  // ---------- fuel tank (in front of the intake side, low: "not to scale") cut open: a hollow shell with fuel, in-tank pump module; steel line to the rail
  { const g = new THREE.Group(); g.position.set(0.12, -0.255, -0.86); g.scale.setScalar(0.85); scene.add(g); S.tank = g;
    const body = mesh(new RoundedBoxGeometry(0.62, 0.22, 0.46, 4, 0.04), mat.tankCut); g.add(body); S.tankBody = body;
    // the shell is 3 mm steel: an inner skin seen from inside, so the cut shows a hatched rim round a hollow, not a solid block
    const inner = mesh(new RoundedBoxGeometry(0.6, 0.2, 0.44, 4, 0.032), mat.tankIn); g.add(inner);
    const fuel = mesh(new THREE.BoxGeometry(0.58, 0.11, 0.42), mat.fuel, false); fuel.position.y = -0.045; fuel.material.clippingPlanes = CL; g.add(fuel); S.tankFuel = fuel;
    const pm = new THREE.Group(); pm.position.set(-0.12, 0, 0); g.add(pm); S.pumpModule = pm;
    const can = mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.17, 28), mat.ecu); can.position.y = -0.01; pm.add(can);
    const motor = mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.07, 24), mat.copper); motor.position.set(0, -0.03, 0.0); pm.add(motor); S.pumpMotor = motor;
    const flange = mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.012, 32), mat.fan); flange.position.y = 0.115; pm.add(flange); }
  S.fuelPath = curve([V(0.018, -0.16, -0.86), V(0.018, -0.07, -0.86), V(0.12, -0.04, -0.62), V(XB + 0.1, 0.02, -0.3), V(XB + 0.04, DECK + 0.095, -HW - 0.045), V(XB + 0.01, DECK + 0.095, -HW - 0.045)]);
  S.fuelLine = tube(S.fuelPath.getPoints(40), 0.0045, mat.fuelLine, 96, 10); scene.add(S.fuelLine);
  // ---------- ECU (an aluminium box with fins and a connector) on the intake side
  { const g = new THREE.Group(); g.position.set(-0.36, 0.02, -0.6); g.rotation.y = -0.35; scene.add(g); S.ecu = g;
    g.add(mesh(new RoundedBoxGeometry(0.16, 0.035, 0.12, 3, 0.006), mat.ecu));
    for (let k = 0; k < 9; k++) { const f = mesh(new THREE.BoxGeometry(0.15, 0.012, 0.003), mat.ecu); f.position.set(0, 0.022, -0.05 + k * 0.0125); g.add(f); }
    const con = mesh(new THREE.BoxGeometry(0.03, 0.025, 0.09), mat.fan); con.position.set(-0.092, 0, 0); g.add(con); }
  S.ecuWire = curve([V(-0.31, 0.03, -0.53), V(-0.26, 0.16, -0.4), V(XF - 0.02, DECK + 0.12, -HW - 0.08), V(XF, DECK + 0.11, -HW - 0.06)]);
  S.ecuWireM = tube(S.ecuWire.getPoints(30), 0.005, mat.fan, 64, 8); scene.add(S.ecuWireM);
  // ---------- accelerator pedal (hinged arm, pad), electric throttle wire to the ECU
  { const g = new THREE.Group(); g.position.set(0.42, -0.14, -0.78); g.rotation.y = Math.PI; scene.add(g); S.pedal = g;
    const base = mesh(new THREE.BoxGeometry(0.07, 0.05, 0.06), mat.pedal); base.position.y = 0.2; g.add(base);
    const arm = new THREE.Group(); arm.position.y = 0.2; g.add(arm); S.pedalArm = arm;
    const a = tube([V(0, 0, 0), V(0, -0.08, 0.03), V(0, -0.2, 0.06)], 0.007, mat.pedal, 24, 10); arm.add(a);
    const pad = mesh(new RoundedBoxGeometry(0.05, 0.11, 0.012, 3, 0.004), mat.rubber); pad.position.set(0, -0.23, 0.065); pad.rotation.x = 0.25; arm.add(pad);
    for (let k = 0; k < 6; k++) { const rib = mesh(new THREE.BoxGeometry(0.044, 0.004, 0.003), mat.pedal); rib.position.set(0, -0.27 + k * 0.016, 0.072); rib.rotation.x = 0.25; arm.add(rib); } }
  S.pedalWire = curve([V(0.42, 0.085, -0.78), V(0.3, 0.16, -0.76), V(-0.1, 0.08, -0.7), V(-0.4, 0.025, -0.68)]);
  S.pedalWireM = tube(S.pedalWire.getPoints(30), 0.004, mat.fan, 64, 8); scene.add(S.pedalWireM);
  S.tbWire = curve([V(-0.3, 0.03, -0.52), V(-0.1, -0.02, -0.42), V(XB + 0.02, 0.02, -0.3), V(XB + 0.075, DECK - 0.09, -HW - 0.11 + 0.07)]);
  S.tbWireM = tube(S.tbWire.getPoints(30), 0.004, mat.fan, 64, 8); scene.add(S.tbWireM);
  // ---------- exhaust after the down pipe: pipe → catalytic converter (honeycomb) → pipe → muffler (chambers, perforated tubes) → tail
  const d0 = eng.E.userData.downEnd.clone();
  S.exPath = curve([d0, V(d0.x + 0.12, d0.y - 0.01, d0.z), V(0.62, -0.25, 0.26), V(0.66, -0.25, 0.26)]);
  S.exPipe1 = tube(S.exPath.getPoints(20), 0.025, mat.pipe, 40, 18); scene.add(S.exPipe1);
  { const g = new THREE.Group(); g.position.set(0.82, -0.25, 0.26); scene.add(g); S.cat = g;
    const sh = new THREE.Shape(); sh.absarc(0, 0, 0.065, 0, TAU, false); sh.holes.push(new THREE.Path().absarc(0, 0, 0.061, 0, TAU, true));
    g.add(mesh(exX(sh, -0.15, 0.15), mat.cat));
    for (const sx of [-1, 1]) { const cone = mesh(new THREE.CylinderGeometry(sx < 0 ? 0.026 : 0.065, sx < 0 ? 0.065 : 0.026, 0.06, 40, 1, true), mat.cat); cone.rotation.z = Math.PI / 2 * -sx; cone.position.x = sx * 0.18; cone.material = mat.cat; g.add(cone);
      cone.rotation.z = sx < 0 ? Math.PI / 2 : -Math.PI / 2; }
    const hc = H.canvasTex(512, 512, (c, w, h) => { c.fillStyle = "#e8dccb"; c.fillRect(0, 0, w, h); c.strokeStyle = "#8a7a66"; c.lineWidth = 2; for (let k = 0; k <= w; k += 9) { c.beginPath(); c.moveTo(k, 0); c.lineTo(k, h); c.stroke(); c.beginPath(); c.moveTo(0, k); c.lineTo(w, k); c.stroke(); } });
    const brick = mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.26, 48), new THREE.MeshPhysicalMaterial({ map: hc, roughness: 0.85, emissive: new THREE.Color(0), emissiveIntensity: 1 })); brick.rotation.z = Math.PI / 2; brick.material.clippingPlanes = CL; g.add(brick); S.brick = brick;
    const chan = H.canvasTex(512, 64, (c, w, h) => { c.fillStyle = "#d9ccb8"; c.fillRect(0, 0, w, h); c.fillStyle = "#6e5f4d"; for (let y = 0; y < h; y += 4) c.fillRect(0, y, w, 1); }); chan.wrapS = chan.wrapT = THREE.RepeatWrapping;
    brick.material.map = chan; chan.repeat.set(1, 10);
    for (const sx of [-1, 1]) { const face = mesh(new THREE.CircleGeometry(0.06, 48), new THREE.MeshPhysicalMaterial({ map: hc, roughness: 0.9 })); face.rotation.y = sx * Math.PI / 2; face.position.x = sx * 0.1305; g.add(face); } }
  S.exPath2 = curve([V(1.02, -0.25, 0.26), V(1.12, -0.25, 0.26), V(1.2, -0.25, 0.26)]);
  S.exPipe2 = tube([V(0.99, -0.25, 0.26), V(1.22, -0.25, 0.26)], 0.024, mat.pipe, 8, 18); scene.add(S.exPipe2);
  { const g = new THREE.Group(); g.position.set(1.45, -0.25, 0.26); scene.add(g); S.muffler = g;
    const sh = new THREE.Shape(); sh.absellipse(0, 0, 0.1, 0.065, 0, TAU, false); sh.holes.push(new THREE.Path().absellipse(0, 0, 0.096, 0.061, 0, TAU, true));
    g.add(mesh(exX(sh, -0.22, 0.22), mat.muff));
    for (const xe of [-0.222, 0.218]) { const cap = new THREE.Shape(); cap.absellipse(0, 0, 0.1, 0.065, 0, TAU, false); g.add(mesh(exX(cap, xe, xe + 0.004, 0), mat.muff)); }
    for (const xb of [-0.07, 0.08]) { const cap = new THREE.Shape(); cap.absellipse(0, 0, 0.096, 0.061, 0, TAU, false); cap.holes.push(new THREE.Path().absarc(0.035, 0, 0.022, 0, TAU, true)); cap.holes.push(new THREE.Path().absarc(-0.035, 0, 0.022, 0, TAU, true)); g.add(mesh(exX(cap, xb, xb + 0.003, 0), mat.muff)); }
    const perf = H.canvasTex(256, 64, (c, w, h) => { c.fillStyle = "#a4a9ae"; c.fillRect(0, 0, w, h); c.fillStyle = "#1a1b1e"; for (let x = 4; x < w; x += 10) for (let y = 4; y < h; y += 10) { c.beginPath(); c.arc(x + ((y / 10) % 2) * 5, y, 2.4, 0, TAU); c.fill(); } }); perf.wrapS = perf.wrapT = THREE.RepeatWrapping; perf.repeat.set(3, 2);
    const pm = new THREE.MeshPhysicalMaterial({ map: perf, metalness: 0.9, roughness: 0.4, alphaMap: null });
    const t1 = mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.3, 24, 1, true), pm); t1.rotation.z = Math.PI / 2; t1.position.set(-0.07, 0.035, 0); g.add(t1);
    const t2 = mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.3, 24, 1, true), pm); t2.rotation.z = Math.PI / 2; t2.position.set(0.07, -0.035, 0); g.add(t2); }
  S.tail = tube([V(1.67, -0.25 - 0.035, 0.26), V(1.8, -0.29, 0.26), V(1.9, -0.31, 0.26)], 0.022, mat.pipe, 12, 18); scene.add(S.tail);
  S.muffPath = curve([V(1.22, -0.25, 0.26), V(1.26, -0.22, 0.26), V(1.38, -0.215, 0.26), V(1.48, -0.25, 0.26), V(1.53, -0.285, 0.26), V(1.66, -0.285, 0.26), V(1.8, -0.29, 0.26), V(1.95, -0.31, 0.26)]);
  // ---------- battery + cables (red to the starter, black to ground); alternator charge wire
  { const g = new THREE.Group(); g.position.set(-0.5, -0.02, 0.48); scene.add(g); S.battery = g;
    g.add(mesh(new RoundedBoxGeometry(0.24, 0.18, 0.17, 3, 0.008), mat.batt)); const lid = mesh(new RoundedBoxGeometry(0.245, 0.02, 0.175, 3, 0.006), mat.batt); lid.position.y = 0.095; g.add(lid);
    for (const [x, m] of [[-0.08, mat.red], [0.08, mat.fan]]) { const p = mesh(new THREE.CylinderGeometry(0.01, 0.011, 0.02, 20), mat.lead); p.position.set(x, 0.115, 0.05); g.add(p); const c2 = mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.008, 20), m); c2.position.set(x, 0.11, 0.05); g.add(c2); } }
  S.cableStart = curve([V(-0.58, 0.1, 0.53), V(-0.5, 0.25, 0.4), V(0.0, -0.3, 0.15), V(0.35, -0.25, -0.05), V(XB + 0.12, -0.06, -0.125)]);
  S.cableStartM = tube(S.cableStart.getPoints(40), 0.007, mat.red, 96, 10); scene.add(S.cableStartM);
  S.cableAlt = curve([V(XF + 0.08, 0.2, 0.19), V(-0.1, 0.32, 0.35), V(-0.4, 0.25, 0.5), V(-0.58, 0.12, 0.53)]);
  S.cableAltM = tube(S.cableAlt.getPoints(40), 0.004, mat.red, 96, 8); scene.add(S.cableAltM);
  // ---------- oil: pump (two gears in a housing at the front of the crankcase), pickup into the sump, gallery to the mains
  { const g = new THREE.Group(); g.position.set(XF + 0.03, -0.1, 0.0); scene.add(g); S.oilPump = g; eng.E.add(g);
    const hs = new THREE.Shape(); hs.absellipse(0, 0, 0.05, 0.034, 0, TAU, false); g.add(mesh(exX(hs, -0.012, 0.0, 0.001), M.alu));
    const gA = new THREE.Group(); gA.position.set(0.004, 0, -0.016); g.add(gA); const gB = new THREE.Group(); gB.position.set(0.004, 0, 0.016); g.add(gB); S.oilGears = [gA, gB];
    for (const [gr, n] of [[gA, 9], [gB, 9]]) { const tg = new THREE.Shape(); for (let k = 0; k <= n * 2; k++) { const a = (k / (n * 2)) * TAU, rr = k % 2 ? 0.0135 : 0.0175; k ? tg.lineTo(Math.cos(a) * rr, Math.sin(a) * rr) : tg.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); }
      const ge = mesh(exX(tg, -0.004, 0.004, 0.0004), M.steel); ge.rotation.x = 0; const hold = new THREE.Group(); hold.add(ge); gr.add(hold); gr.userData.h = hold; } }
  S.oilPath = curve([V(XC[0] - 0.02, -0.15, 0.0), V(XF + 0.03, -0.14, 0.0), V(XF + 0.03, -0.1, 0.0), V(XF + 0.02, -0.06, -0.06), V(XC[0], -0.03, -0.068), V(XC[3], -0.03, -0.068)]);
  S.galleryM = tube([V(XF + 0.02, -0.06, -0.06), V(XC[0], -0.03, -0.068), V(XC[3] + 0.05, -0.03, -0.068)], 0.004, M.copper, 48, 8); eng.E.add(S.galleryM);
  S.pickupM = tube([V(XC[0] - 0.02, -0.15, 0.0), V(XF + 0.03, -0.14, 0.0), V(XF + 0.03, -0.11, 0.0)], 0.006, M.steel, 24, 10); eng.E.add(S.pickupM);
  S.feeds = []; for (let i = 0; i <= 4; i++) { const xm = i < 4 ? XC[i] - 0.048 : XC[3] + 0.048; S.feeds.push(curve([V(xm, -0.03, -0.068), V(xm, -0.02, -0.04), V(xm, -0.005, -0.02), V(xm, 0, 0)])); }
  // ---------- a sectioned ignition coil (coil-on-plug) for the spark close-up: case, laminated iron core, primary, secondary
  { const g = new THREE.Group(); scene.add(g); S.coilD = g;
    const cs = mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.07, 40), mat.coilCase); g.add(cs);
    const head = mesh(new RoundedBoxGeometry(0.034, 0.03, 0.05, 3, 0.005), mat.coilCase); head.position.y = 0.05; g.add(head);
    const core = mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.075, 16), mat.core); g.add(core);
    const pts = []; for (let i = 0; i <= 900; i++) { const a = (i / 30) * TAU; pts.push(V(Math.cos(a) * 0.0058, -0.03 + (i / 900) * 0.06, Math.sin(a) * 0.0058)); }
    g.add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 1800, 0.0009, 5), mat.copper));
    const sec = H.canvasTex(64, 512, (c, w, h) => { c.fillStyle = "#b06a35"; c.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 2) { c.fillStyle = y % 4 ? "#d99a5f" : "#8a4f26"; c.fillRect(0, y, w, 1); } }); sec.wrapS = sec.wrapT = THREE.RepeatWrapping; sec.repeat.set(1, 6);
    const secM = new THREE.MeshPhysicalMaterial({ map: sec, metalness: 0.9, roughness: 0.35, emissive: new THREE.Color(0), emissiveIntensity: 1 }); S.secM = secM; secM.clippingPlanes = CL;
    const secW = mesh(new THREE.CylinderGeometry(0.0115, 0.0115, 0.056, 48, 1, true), secM); g.add(secW); secW.material.side = THREE.DoubleSide;
    const spring = mesh(new THREE.CylinderGeometry(0.003, 0.003, 0.03, 10), M.steel); spring.position.y = -0.05; g.add(spring);
    g.visible = false; }
  return S;
}
