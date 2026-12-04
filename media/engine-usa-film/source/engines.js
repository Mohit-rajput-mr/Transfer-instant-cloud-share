// ENGINE LAB — a generator for piston engines of any layout, with exact kinematics.
// Each engine: cranks (axes along x), cylinders { x, crank, bank (deg: direction of the bore from the crank axis, in the
// y-z plane, 0 = straight up), fire (deg in the cycle: 720 for 4-stroke, 360 for 2-stroke) }.
// Geometry rule that keeps everything consistent: a cylinder's crankpin angle p = bank − fire (mod 360), so its piston is at
// top dead centre exactly when the crank angle θ = fire (mod 360) — the spark, the sound pulse and the picture share one clock.
// Slider-crank: piston distance from the crank axis s(α) = r cos α + √(l² − r² sin² α), α = θ + p − bank.
import { THREE, H } from "./kit/hd.js";
const { V } = H;
const D2R = Math.PI / 180;

// ---------------------------------------------------------------- materials
const M = {};
function mats() {
  if (M.chrome) return M;
  M.chrome = new THREE.MeshPhysicalMaterial({ color: 0xc9ced4, metalness: 1, roughness: 0.22, clearcoat: 0.3 });
  M.steel = new THREE.MeshPhysicalMaterial({ color: 0xa9afb6, metalness: 1, roughness: 0.32 });
  M.dark = new THREE.MeshPhysicalMaterial({ color: 0x3a3f46, metalness: 0.9, roughness: 0.4 });
  M.brass = new THREE.MeshPhysicalMaterial({ color: 0xd2a656, metalness: 1, roughness: 0.25 });
  M.copper = new THREE.MeshPhysicalMaterial({ color: 0xb06a3e, metalness: 1, roughness: 0.3, emissive: new THREE.Color(0xff4a10), emissiveIntensity: 0 });
  M.ceramic = new THREE.MeshPhysicalMaterial({ color: 0xf3f1ea, roughness: 0.25, clearcoat: 0.8 });
  M.spring = new THREE.MeshPhysicalMaterial({ color: 0xc8ccd2, metalness: 1, roughness: 0.25 });
  // glass liners: fresnel edges, clear centre, slight blue tint (cheap on the CPU renderer: no transmission pass)
  M.glass = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { tint: { value: new THREE.Color(0xbfe6ff) } },
    vertexShader: `varying vec3 vN, vV; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vN = normalize(mat3(modelMatrix) * normal); vV = normalize(cameraPosition - w.xyz); gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `uniform vec3 tint; varying vec3 vN, vV; void main(){ float f = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 2.5); gl_FragColor = vec4(tint * (0.25 + 1.2 * f), 0.05 + 0.45 * f); }` });
  M.ghostSolid = new THREE.MeshStandardMaterial({ color: 0xd8dde3, metalness: 0.95, roughness: 0.25, transparent: true, opacity: 0.45, depthWrite: false });
  M.ghost = new THREE.MeshStandardMaterial({ color: 0xd8dde3, metalness: 0.9, roughness: 0.3, transparent: true, opacity: 0.16, depthWrite: false });
  M.flash = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xd6eeff).multiplyScalar(4), toneMapped: false, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
  M.burn = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xff8a2a).multiplyScalar(1.4), toneMapped: false, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
  return M;
}

// ---------------------------------------------------------------- parts (real proportions for a ~86 mm bore)
function pistonGeo(R) { const p = [[0, 0], [R * 0.97, 0], [R, 0.02 * R], [R, R * 1.25], [R * 0.985, R * 1.27], [R * 0.985, R * 1.32], [R, R * 1.34], [R, R * 1.42], [R * 0.985, R * 1.44], [R * 0.985, R * 1.49], [R, R * 1.51], [R, R * 1.62], [R * 0.93, R * 1.66], [0, R * 1.68]];
  return new THREE.LatheGeometry(p.map(([r, y]) => new THREE.Vector2(r, y - R * 1.0)), 40); }   // crown at +0.68R, skirt at −R
// a crank web: a boss round the pin, a neck, and a big half-moon counterweight opposite the pin (extruded along x)
function webGeo(R, r) { const sh = new THREE.Shape(); const cwR = r * 1.55, pinR = R * 0.48;
  sh.absarc(0, 0, cwR, Math.PI * 1.15, Math.PI * 1.85, false); sh.absarc(0, r, pinR, -Math.PI * 0.12, Math.PI * 1.12, false); sh.closePath();
  const g = new THREE.ExtrudeGeometry(sh, { depth: R * 0.22, bevelEnabled: true, bevelSize: R * 0.03, bevelThickness: R * 0.03, bevelSegments: 2, curveSegments: 24 });
  g.translate(0, 0, -R * 0.11); g.rotateY(Math.PI / 2); return g; }
// ---------------------------------------------------------------- the rest of a real engine, built from the cylinder layout:
// per bank (cylinders sharing a crank and a bank angle): a cylinder head, two overhead camshafts (half crank speed) with cam
// gears and a timing belt to the crank, a glass valve cover, ignition coils, an intake plenum with runners, injectors and a
// throttle body, an exhaust collector (+ a turbo on turbo engines); one glass crankcase, an alternator with its belt.
function addDetail(g, def, cyls, crankObjs, { R, r, l, S, deck, xmin, xmax }) {
  const m = mats(), spin = [];
  if (!m.alu) { m.alu = new THREE.MeshPhysicalMaterial({ color: 0xb8bec6, metalness: 0.85, roughness: 0.38, transparent: true, opacity: 0.55, depthWrite: false });
    m.cover = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { tint: { value: new THREE.Color(0xff5a3a) } }, vertexShader: m.glass.vertexShader, fragmentShader: m.glass.fragmentShader });
    m.turbo = new THREE.MeshPhysicalMaterial({ color: 0x8a8f96, metalness: 1, roughness: 0.4, emissive: new THREE.Color(0), emissiveIntensity: 1 });
    m.black = new THREE.MeshPhysicalMaterial({ color: 0x15171a, roughness: 0.45, clearcoat: 0.5 }); m.red = new THREE.MeshPhysicalMaterial({ color: 0xc0281e, roughness: 0.35, clearcoat: 0.6 });
    m.belt = new THREE.MeshStandardMaterial({ color: 0x1b1b1d, roughness: 0.85 }); m.case = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { tint: { value: new THREE.Color(0x9ccfff) } }, vertexShader: m.glass.vertexShader, fragmentShader: m.glass.fragmentShader }); }
  const tube = (pts, rad, mat, segs = 24) => new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), segs, rad, 10), mat);
  const rodX = (x0, x1, rad, mat, seg = 16) => { const c = new THREE.Mesh(new THREE.CylinderGeometry(rad, rad, x1 - x0, seg), mat); c.rotation.z = Math.PI / 2; c.position.x = (x0 + x1) / 2; return c; };
  // crankcase: a glass tube round each crank
  for (const co of crankObjs) { const cc = rodX(xmin - R * 0.1, xmax + R * 0.1, r + R * 0.75, m.case, 40); cc.position.y = co.ck.y; cc.position.z = co.ck.z; cc.renderOrder = 2; g.add(cc); }
  if (def.opposed) return spin;   // opposed pistons (Deltic): no cylinder heads — the two crowns meet in the middle of the liner
  const groups = {}; for (const cy of cyls) { if (cy.c.shared) continue; const key = `${cy.c.crank ?? 0}|${cy.c.bank}`; (groups[key] ||= []).push(cy); }
  const four = !def.twoStroke && !def.aircooled;
  for (const [key, list] of Object.entries(groups)) {
    const cy0 = list[0], ck = cy0.ck.ck, side = cy0.c.exSide ?? 1;
    const bank = new THREE.Group(); bank.position.set(0, ck.y, ck.z); bank.quaternion.copy(cy0.bore.quaternion); g.add(bank);
    const bx = list.map((c) => c.c.x), x0 = Math.min(...bx) - R * 1.15, x1 = Math.max(...bx) + R * 1.15, single = list.length === 1;
    if (def.aircooled) {   // finned barrels and heads, pushrods in tubes up the side to rocker boxes, a carburettor on the intake side
      for (const c of list) { const x = c.c.x;
        for (let k = 0; k < 11; k++) { const y = deck - S * 0.95 + k * (S * 0.95 + R * 0.4) / 10; const fin = new THREE.Mesh(new THREE.RingGeometry(R * 1.1, R * (k > 8 ? 1.75 : 1.55), 40), m.alu); fin.rotation.x = -Math.PI / 2; fin.position.set(x, y, 0); fin.renderOrder = 3; bank.add(fin); }
        for (let k = 0; k < 6; k++) { const hf = new THREE.Mesh(new THREE.BoxGeometry(R * 2.6, R * 0.04, R * 2.4), m.alu); hf.position.set(x, deck + R * 0.15 + k * R * 0.17, 0); hf.renderOrder = 3; bank.add(hf); }
        if (!def.twoStroke) for (const dz of [-R * 0.25, R * 0.25]) { const pr = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.07, R * 0.07, deck + R * 0.6, 8), m.chrome); pr.position.set(x - R * 1.35, (deck + R * 0.6) / 2, dz); bank.add(pr); }
        const rb = new THREE.Mesh(new THREE.BoxGeometry(R * 1.4, R * 0.5, R * 1.3), m.chrome); rb.position.set(x - R * 0.3, deck + R * 1.35, 0); if (!def.twoStroke) bank.add(rb);
        if (!def.twoStroke) for (const dz of [-R * 0.45, R * 0.45]) { const arm = new THREE.Mesh(new THREE.BoxGeometry(R * 1.2, R * 0.08, R * 0.12), m.steel); arm.position.set(x - R * 0.55, deck + R * 1.62, dz); arm.rotation.z = 0.12; bank.add(arm); }
        const carb = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.32, R * 0.32, R * 0.7, 20), m.alu); carb.rotation.x = Math.PI / 2; carb.position.set(x, deck + R * 0.3, -side * R * 1.9); bank.add(carb);
        const bell = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.55, R * 0.34, R * 0.3, 24, 1, true), m.chrome); bell.rotation.x = Math.PI / 2; bell.position.set(x, deck + R * 0.3, -side * R * 2.4); bank.add(bell); }
    }
    // cylinder head (aluminium, see-through) + head gasket line
    const head = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, R * 0.42, R * 2.7), m.alu); head.position.set((x0 + x1) / 2, deck + R * 0.12, 0); head.renderOrder = 3; if (!def.aircooled) bank.add(head);
    const gasket = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, R * 0.04, R * 2.75), m.dark); gasket.position.set((x0 + x1) / 2, deck - R * 0.1, 0); bank.add(gasket);
    if (four) {
      // two camshafts with a lobe per valve, turning at half crank speed (dir of this crank)
      const dir = cy0.ck.ck.dir ?? 1;
      for (const z of [-R * 0.45, R * 0.45]) { const cam = new THREE.Group(); cam.position.set(0, deck + R * 1.78, z); bank.add(cam);
        cam.add(rodX(x0 - R * 0.6, x1, R * 0.1, m.chrome));
        for (const c of list) { const isEx = z > 0; const lobe = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.2, R * 0.2, R * 0.16, 16), m.chrome); lobe.rotation.z = Math.PI / 2; lobe.scale.set(1, 1, 1);
          const holder = new THREE.Group(); holder.position.x = c.c.x; holder.rotation.x = ((isEx ? 180 : 0) + (c.c.fire) / 2) * D2R; const lb = lobe; lb.position.y = R * 0.08; holder.add(lb); cam.add(holder); }
        const gear = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.55, R * 0.55, R * 0.12, 32), m.brass); gear.rotation.z = Math.PI / 2; gear.position.x = x0 - R * 0.55; cam.add(gear);
        for (let k = 0; k < 6; k++) { const sp2 = new THREE.Mesh(new THREE.BoxGeometry(R * 0.13, R * 0.9, R * 0.06), m.dark); sp2.position.x = x0 - R * 0.55; sp2.rotation.x = k * Math.PI / 6; cam.add(sp2); }
        spin.push({ o: cam, axis: "x", sign: -dir, ratio: 0.5 }); }
      // glass valve cover with a red tint + coil packs on top
      const cover = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0 + R * 0.2, R * 1.75, R * 2.4), m.cover); cover.position.set((x0 + x1) / 2, deck + R * 1.2, 0); cover.renderOrder = 5; bank.add(cover);
      if (!def.diesel) for (const c of list) { const coil = new THREE.Mesh(new THREE.BoxGeometry(R * 0.32, R * 0.42, R * 0.5), m.black); coil.position.set(c.c.x, deck + R * 2.3, 0); bank.add(coil); const cap = new THREE.Mesh(new THREE.BoxGeometry(R * 0.34, R * 0.06, R * 0.52), m.red); cap.position.set(c.c.x, deck + R * 2.54, 0); bank.add(cap); }
      if (!def.diesel) bank.add(tube([V(x0, deck + R * 2.62, R * 0.32), V(x1, deck + R * 2.62, R * 0.32)], R * 0.05, m.black, 4));   // coil harness
      // timing: crank pulley → cam gears (two straight belt runs at the front)
      const crankFront = V(x0 - R * 0.55, 0, 0), camA = V(x0 - R * 0.55, deck + R * 1.78, -R * 0.45), camB = V(x0 - R * 0.55, deck + R * 1.78, R * 0.45);
      bank.add(tube([crankFront.clone().add(V(0, 0, -R * 0.9)), camA.clone().add(V(0, 0, -R * 0.55))], R * 0.06, m.belt, 4));
      bank.add(tube([crankFront.clone().add(V(0, 0, R * 0.9)), camB.clone().add(V(0, 0, R * 0.55))], R * 0.06, m.belt, 4));
      bank.add(tube([camA.clone().add(V(0, R * 0.55, 0)), camB.clone().add(V(0, R * 0.55, 0))], R * 0.06, m.belt, 4));
      // intake: plenum on the side away from the exhaust, a curved runner + injector to each port, throttle body at the end
      const pz = -side * R * 2.9, py = deck + R * 1.0;
      const plenum = rodX(x0 - R * 0.2, x1 + R * 0.6, R * 0.5, m.alu, 24); plenum.position.set(0, py, pz); bank.add(plenum);
      for (const c of list) { bank.add(tube([V(c.c.x, deck + R * 0.2, -side * R * 0.95), V(c.c.x, deck + R * 0.55, -side * R * 1.7), V(c.c.x, py, pz + side * R * 0.35)], R * 0.17, m.chrome, 16));
        const inj = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.05, R * 0.07, R * 0.4, 8), m.black); inj.position.set(c.c.x, deck + R * 0.62, -side * R * 1.45); inj.rotation.x = side * 0.6; bank.add(inj); }
      if (!single) { const tb = rodX(x1 + R * 0.6, x1 + R * 1.1, R * 0.36, m.black, 24); tb.position.set(0, py, pz); bank.add(tb); const bf = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.3, R * 0.3, R * 0.02, 20), m.brass); bf.position.set(x1 + R * 0.85, py, pz); bf.rotation.x = 0.7; bank.add(bf); }
    }
    // exhaust collector: the headers end at (x + 1.6R, −1.4R, side·3.05R) in the head frame → a pipe along the bank and a down-pipe
    const ey = deck - R * 1.4, ez = side * R * 3.05;
    if (!single) { const col = rodX(Math.min(...bx) + R * 1.6, Math.max(...bx) + R * 2.4, R * 0.26, m.copper, 20); col.position.y = ey; col.position.z = ez; bank.add(col); }
    const outEnd = V(Math.max(...bx) + R * 2.4, ey, ez);
    if (def.turbo || /W16|X24|OPPOSED|INLINE 6/.test(def.name)) { const tg = new THREE.Group(); tg.position.copy(outEnd).add(V(R * 0.6, 0, 0)); bank.add(tg);
      const snail = new THREE.Mesh(new THREE.TorusGeometry(R * 0.55, R * 0.28, 12, 32), m.turbo); tg.add(snail); const core = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.32, R * 0.32, R * 0.6, 20), m.dark); core.rotation.x = Math.PI / 2; tg.add(core);
      const wheel = new THREE.Group(); for (let k = 0; k < 10; k++) { const bl = new THREE.Mesh(new THREE.BoxGeometry(R * 0.05, R * 0.42, R * 0.12), m.chrome); bl.rotation.z = k * Math.PI / 5; wheel.add(bl); } wheel.position.z = R * 0.32; tg.add(wheel);
      spin.push({ o: wheel, axis: "z", sign: 1, ratio: 3.0 });
      tg.add(tube([V(0, -R * 0.4, 0), V(R * 0.2, -R * 1.6, 0), V(R * 0.9, -R * 2.6, R * 0.4)], R * 0.25, m.copper, 12)); }
    else bank.add(tube([outEnd, outEnd.clone().add(V(R * 0.9, -R * 0.6, 0)), outEnd.clone().add(V(R * 2.2, -R * 1.0, 0))], R * 0.26, m.copper, 12));
    if (!def.prop) { if (def.turbo || /W16|X24|OPPOSED|INLINE 6/.test(def.name)) { const tg = bank.children[bank.children.length - 1]; addFlame(tg, V(R * 0.9, -R * 2.6, R * 0.4), V(R * 0.7, -R * 1.0, R * 0.4), R * 1.3); }
      else addFlame(bank, outEnd.clone().add(V(R * 2.2, -R * 1.0, 0)), V(R * 1.3, -R * 0.4, 0), R * 1.3); }
  }
  // alternator + accessory belt at the front of the first crank
  const ck0 = crankObjs[0].ck; const alt = new THREE.Group(); alt.position.set(xmin - R * 0.9, ck0.y + r + R * 2.2, ck0.z + R * 2.6); g.add(alt);
  alt.add(Object.assign(rodX(-R * 0.1, R * 1.1, R * 0.62, m.alu, 28), {})); const pul = rodX(-R * 0.35, -R * 0.1, R * 0.28, m.dark, 20); alt.add(pul);
  const fins = new THREE.Group(); for (let k = 0; k < 8; k++) { const f = new THREE.Mesh(new THREE.BoxGeometry(R * 0.08, R * 1.1, R * 0.1), m.steel); f.rotation.x = k * Math.PI / 8; fins.add(f); } fins.position.x = -R * 0.2; alt.add(fins);
  spin.push({ o: fins, axis: "x", sign: -1, ratio: 2.8 });
  g.add(tube([V(xmin - R * 1.15, ck0.y + R * 0.95, ck0.z), alt.position.clone().add(V(-R * 0.25, R * 0.28, 0))], R * 0.06, m.belt, 4));
  g.add(tube([V(xmin - R * 1.15, ck0.y - R * 0.95, ck0.z), alt.position.clone().add(V(-R * 0.25, -R * 0.28, 0))], R * 0.06, m.belt, 4));
  const cp = rodX(xmin - R * 1.25, xmin - R * 1.0, R * 0.95, m.dark, 32); cp.position.set(0, ck0.y, ck0.z); g.add(cp);   // crank pulley
  return spin;
}

function springGeo(r, h, turns = 6) { const pts = []; for (let i = 0; i <= turns * 24; i++) { const a = i / 24 * Math.PI * 2; pts.push(V(Math.cos(a) * r, (i / (turns * 24)) * h, Math.sin(a) * r)); } return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), turns * 24, r * 0.12, 6, false); }

// EXHAUST FLAME (owner 2026-12-04: "ta-ta-ta exhaust blasts with fire flashing from the outlet"): two additive plumes
// (orange shell, white-yellow core) leaving the pipe end along the pipe; g.setFlame(v) lights them for each pop
// spark-plug spark (owner 2026-12-04: "show the spark plug flash of each"): a blue-white 4-point star at the plug's electrode,
// drawn over everything so it is never hidden by the head; lit on the frame the cylinder fires (= the frame its bang is heard)
let SPARKTEX = null;
function sparkTex() { if (SPARKTEX) return SPARKTEX; const c = document.createElement("canvas"); c.width = c.height = 128; const g = c.getContext("2d");
  const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, "rgba(255,255,255,1)"); r.addColorStop(0.12, "rgba(200,230,255,0.95)"); r.addColorStop(0.35, "rgba(90,150,255,0.35)"); r.addColorStop(1, "rgba(40,80,255,0)");
  g.fillStyle = r; g.fillRect(0, 0, 128, 128); g.globalCompositeOperation = "lighter";
  for (const [w, h] of [[128, 5], [5, 128], [70, 3], [3, 70]]) { const l = g.createLinearGradient(64 - w / 2, 64 - h / 2, 64 + w / 2, 64 + h / 2); g.fillStyle = "rgba(220,240,255,0.9)"; g.save(); g.translate(64, 64); if (w === 70 || h === 70) g.rotate(Math.PI / 4); g.fillRect(-w / 2, -h / 2, w, h); g.restore(); }
  SPARKTEX = new THREE.CanvasTexture(c); return SPARKTEX; }
let FLAMES = null;
// flame shader: soft volumetric look on a stretched sphere: bright where you look through the most gas (fresnel), white-yellow
// at the pipe, orange → dull red → nothing at the tip, a few licks of turbulence; additive so it lights what is behind it
const FLAME_VS = `varying float vS; varying vec3 vN, vV, vP; void main(){ vS = position.x * 0.5 + 0.5; vP = position; vec4 mv = modelViewMatrix * vec4(position,1.0);
  vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`;
const FLAME_FS = `uniform float uI, uSeed, uHot; varying float vS; varying vec3 vN, vV, vP;
  void main(){ float f = pow(abs(dot(vN, vV)), 1.8); float s = clamp(vS, 0.0, 1.0);
    float lick = 0.75 + 0.25 * sin(vP.x * 9.0 + uSeed * 7.0 + vP.y * 13.0) * sin(vP.z * 11.0 - uSeed * 5.0);
    float a = f * pow(1.0 - s, 1.4) * smoothstep(0.0, 0.10, s) * lick * uI;
    vec3 core = vec3(1.0, 0.93, 0.72), mid = vec3(1.0, 0.45, 0.08), tip = vec3(0.55, 0.06, 0.02);
    vec3 c = mix(core, mid, smoothstep(0.05, 0.45 + 0.3 * uHot, s)); c = mix(c, tip, smoothstep(0.5, 1.0, s));
    gl_FragColor = vec4(c * a * 3.4, a); }`;
function addFlame(parent, pos, dir, size) { if (!FLAMES) return;
  const f = new THREE.Group(); f.position.copy(pos); f.quaternion.setFromUnitVectors(V(1, 0, 0), dir.clone().normalize()); parent.add(f);
  const plume = (len, rad, hot) => { const mat = new THREE.ShaderMaterial({ vertexShader: FLAME_VS, fragmentShader: FLAME_FS, uniforms: { uI: { value: 0 }, uSeed: { value: 0 }, uHot: { value: hot } },
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
    const p = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 16), mat); p.scale.set(len, rad, rad); p.position.x = len * 0.92; p.renderOrder = 6; f.add(p); return p; };
  const parts = [plume(size * 1.7, size * 0.36, 0.0), plume(size * 0.85, size * 0.17, 1.0)];
  f.visible = false; FLAMES.push({ f, parts, size });
}

/** build an engine; returns { group, update(theta, rpmNorm, dt) } */
const GH = 7;
// incandescence of steel (blackbody): dull red ≈ 600 °C → cherry → orange ≈ 900 °C → yellow-white ≈ 1100 °C
const BB = [[0.0, [0, 0, 0]], [0.35, [0.35, 0.02, 0.0]], [0.6, [0.9, 0.12, 0.02]], [0.8, [1.0, 0.38, 0.06]], [1.0, [1.0, 0.72, 0.35]]];
function bb(h) { for (let i = 1; i < BB.length; i++) if (h <= BB[i][0]) { const [a, ca] = BB[i - 1], [b, cb] = BB[i], k = (h - a) / (b - a); return ca.map((v, j) => v + (cb[j] - v) * k); } return BB[BB.length - 1][1]; }
function glowHeat(h) { const m = mats(); const c = bb(h);
  m.copper.emissive.setRGB(c[0], c[1], c[2]); m.copper.emissiveIntensity = 1.6 + h * 2.2;
  if (m.turbo) { const c2 = bb(Math.min(1, h * 1.15)); m.turbo.emissive.setRGB(c2[0], c2[1], c2[2]); m.turbo.emissiveIntensity = 2 + h * 2; }
  if (m.alu) { const c3 = bb(h * 0.4); m.alu.emissive = m.alu.emissive || new THREE.Color(); m.alu.emissive.setRGB(c3[0], c3[1], c3[2]); m.alu.emissiveIntensity = 0.7; }
  m.glass.uniforms.tint.value.setRGB(0.75 + 0.25 * h, 0.9 - 0.45 * h, 1.0 - 0.7 * h);
  m.chrome.emissive = m.chrome.emissive || new THREE.Color(); const c4 = bb(h * 0.42); m.chrome.emissive.setRGB(c4[0], c4[1], c4[2]); }

// ---------------------------------------------------------------- WANKEL ROTARY (owner 2026-12-04, audience request: "you missed the rotary")
// Real kinematics: housing bore = epitrochoid x = e·cos3t + Rg·cos t, y = e·sin3t + Rg·sin t (Mazda 13B: Rg 105 mm, e 15 mm).
// The triangular rotor turns at 1/3 of the eccentric shaft; its centre orbits the shaft at e: rotor angle φ = (θ + 270°)/3,
// centre = e·(cos(θ+270°), sin(θ+270°)). Its flanks are the inner envelope of the housing (computed below, not drawn by eye).
// Each rotor fires once per shaft turn, when a face is squeezed against the spark-plug side (−y): θ = fire (mod 360).
function buildRotary(def) {
  const m = mats(), g = new THREE.Group(); FLAMES = []; const flames = FLAMES;
  const Rg = 0.105, e = 0.015, W = 0.08, gapZ = 0.1, n = def.cyl.length;
  const rg = new THREE.Group(); rg.rotation.y = Math.PI / 2; g.add(rg);          // rotor plane = world y-z, shaft along world x (like the cranks)
  const housing = []; for (let i = 0; i < 360; i++) { const t = i / 360 * Math.PI * 2; housing.push([e * Math.cos(3 * t) + Rg * Math.cos(t), e * Math.sin(3 * t) + Rg * Math.sin(t)]); }
  // rotor flank = inner envelope: for every rotor position, housing points in the rotor frame; keep the nearest per direction
  const NB = 360, env = new Array(NB).fill(1e9);
  for (let q = 0; q < 240; q++) { const th = q / 240 * Math.PI * 2 * 3, phi = (th + 1.5 * Math.PI) / 3, cx = e * Math.cos(th + 1.5 * Math.PI), cy = e * Math.sin(th + 1.5 * Math.PI);
    const c = Math.cos(-phi), sn = Math.sin(-phi);
    for (const [x, y] of housing) { const dx = x - cx, dy = y - cy, u = dx * c - dy * sn, v = dx * sn + dy * c; const a = (Math.atan2(v, u) + Math.PI * 2) % (Math.PI * 2), b = Math.floor(a / (Math.PI * 2) * NB) % NB, r = Math.hypot(u, v); if (r < env[b]) env[b] = r; } }
  const rotorSh = new THREE.Shape(); for (let b = 0; b < NB; b++) { const a = (b + 0.5) / NB * Math.PI * 2, r = Math.min(env[b], Rg) * 0.985; b === 0 ? rotorSh.moveTo(r * Math.cos(a), r * Math.sin(a)) : rotorSh.lineTo(r * Math.cos(a), r * Math.sin(a)); }
  rotorSh.closePath(); const hole = new THREE.Path(); hole.absarc(0, 0, Rg * 0.36, 0, Math.PI * 2, true); rotorSh.holes.push(hole);
  const rotorGeo = new THREE.ExtrudeGeometry(rotorSh, { depth: W * 0.92, bevelEnabled: true, bevelSize: 0.002, bevelThickness: 0.002, bevelSegments: 2, curveSegments: 4 }); rotorGeo.translate(0, 0, -W * 0.46);
  // housing: glass block with the epitrochoid bore (so the rotor is visible), steel side plates as thin rings
  const outer = new THREE.Shape(); { const w = Rg * 1.55, h = Rg * 1.3, rr = 0.03; outer.moveTo(-w + rr, -h); outer.lineTo(w - rr, -h); outer.quadraticCurveTo(w, -h, w, -h + rr); outer.lineTo(w, h - rr); outer.quadraticCurveTo(w, h, w - rr, h); outer.lineTo(-w + rr, h); outer.quadraticCurveTo(-w, h, -w, h - rr); outer.lineTo(-w, -h + rr); outer.quadraticCurveTo(-w, -h, -w + rr, -h); }
  const bore = new THREE.Path(); housing.slice().reverse().forEach(([x, y], i) => (i ? bore.lineTo(x, y) : bore.moveTo(x, y))); bore.closePath(); outer.holes.push(bore);
  const housingGeo = new THREE.ExtrudeGeometry(outer, { depth: W, bevelEnabled: false, curveSegments: 6 }); housingGeo.translate(0, 0, -W / 2);
  const zs = def.cyl.map((_, i) => (i - (n - 1) / 2) * gapZ);
  const shaftLen = (n - 1) * gapZ + W * 3.2;
  const shaft = new THREE.Group(); rg.add(shaft);
  { const sh = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, shaftLen, 32), m.steel); sh.rotation.x = Math.PI / 2; shaft.add(sh);
    const fw = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.016, 64), m.steel); fw.rotation.x = Math.PI / 2; fw.position.z = -shaftLen / 2 + 0.01; shaft.add(fw);
    for (let k = 0; k < 40; k++) { const tooth = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.006, 0.016), m.brass); const a = k / 40 * Math.PI * 2; tooth.position.set(Math.cos(a) * 0.078, Math.sin(a) * 0.078, -shaftLen / 2 + 0.01); tooth.rotation.z = a; shaft.add(tooth); } }
  const rotors = def.cyl.map((c, i) => { const z = zs[i];
    const hs = new THREE.Mesh(housingGeo, m.glass); hs.position.z = z; rg.add(hs);
    for (const dz of [-W / 2 - 0.004, W / 2 + 0.004]) { const plate = new THREE.Mesh(new THREE.RingGeometry(Rg * 1.02, Rg * 1.2, 64), m.ghost); plate.position.z = z + dz; rg.add(plate); }
    const edge = new THREE.LineSegments(new THREE.EdgesGeometry(housingGeo, 30), new THREE.LineBasicMaterial({ color: 0x9fd8ff, transparent: true, opacity: 0.35 })); edge.position.z = z; rg.add(edge);
    const lobe = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.034, W * 0.9, 40), m.chrome); lobe.rotation.x = Math.PI / 2; lobe.position.z = z; shaft.add(lobe);   // eccentric journal (orbits with the shaft)
    const statGear = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, W * 0.2, 36), m.brass); statGear.rotation.x = Math.PI / 2; statGear.position.z = z - W * 0.55; rg.add(statGear);
    const rotor = new THREE.Group(); rotor.position.z = z; rg.add(rotor);
    const body = new THREE.Mesh(rotorGeo, m.chrome); rotor.add(body);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(Rg * 0.38, 0.004, 8, 48), m.brass); ring.position.z = -W * 0.47; rotor.add(ring);   // internal gear
    for (let k = 0; k < 3; k++) { const a = k * Math.PI * 2 / 3; const seal = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.004, W * 0.95), m.dark); seal.position.set(Math.cos(a) * (env[Math.floor(k * NB / 3)] * 0.985 - 0.002), Math.sin(a) * (env[Math.floor(k * NB / 3)] * 0.985 - 0.002), 0); rotor.add(seal);   // apex seals
      const pocket = new THREE.Mesh(new THREE.PlaneGeometry(0.05, W * 0.6), m.dark); const am = a + Math.PI / 3; pocket.position.set(Math.cos(am) * Rg * 0.47, Math.sin(am) * Rg * 0.47, 0); pocket.rotation.set(0, Math.PI / 2, am); rotor.add(pocket); }
    // two spark plugs (leading + trailing) on the plug side of the housing, a spark star on each
    const sparks = []; for (const px of [-0.022, 0.03]) { const plug = new THREE.Group(); plug.position.set(px, -Rg * 1.3, z); rg.add(plug);
      const ce = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.008, 0.04, 12), m.ceramic); ce.position.y = -0.02; plug.add(ce);
      const hx = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.01, 6), m.steel); hx.position.y = 0.002; plug.add(hx);
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: sparkTex(), color: new THREE.Color(0xffffff).multiplyScalar(3), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthTest: false, depthWrite: false, toneMapped: false }));
      sp.position.y = Rg * 1.3 - (Rg - e) + 0.004; sp.renderOrder = 9; sp.visible = false; plug.add(sp); sparks.push(sp); }
    // combustion: a flash where the squeezed face meets the plugs, then a glow that rides the face round as it expands
    const flash = new THREE.Mesh(new THREE.SphereGeometry(0.03, 20, 12), m.flash.clone()); flash.scale.set(1.6, 0.4, W / 0.06 * 0.9); flash.position.set(0, -(Rg - e) + 0.01, z); rg.add(flash);
    const burn = new THREE.Mesh(new THREE.SphereGeometry(0.03, 20, 12), m.burn.clone()); burn.position.z = z; rg.add(burn);
    // exhaust port → copper pipe out of the side (glows with heat), flame at its end; intake port opposite
    const ex = new THREE.CatmullRomCurve3([V(Rg * 0.85, -Rg * 0.55, z), V(Rg * 1.35, -Rg * 0.75, z), V(Rg * 1.75, -Rg * 1.15, z + 0.02), V(Rg * 2.1, -Rg * 1.45, z + 0.04)]);
    rg.add(new THREE.Mesh(new THREE.TubeGeometry(ex, 32, 0.012, 12), m.copper)); addFlame(rg, V(Rg * 2.1, -Rg * 1.45, z + 0.04), V(0.6, -0.5, 0.15), 0.03);
    const inl = new THREE.CatmullRomCurve3([V(-Rg * 0.9, -Rg * 0.5, z), V(-Rg * 1.4, -Rg * 0.4, z), V(-Rg * 1.8, -Rg * 0.1, z)]);
    rg.add(new THREE.Mesh(new THREE.TubeGeometry(inl, 24, 0.014, 12), m.steel));
    return { c, rotor, lobe, sparks, flash, burn, z }; });
  FLAMES = null;
  g.setFlame = (v, k = 0) => { flames.forEach((fl, j) => { const on = v > 0.02; fl.f.visible = on; if (!on) return; const w = 0.7 + 0.6 * Math.abs(Math.sin(k * 12.9898 + j * 78.233));
    const len = (0.45 + 0.75 * v) * w; fl.f.scale.set(len, 0.75 + 0.35 * v, 0.75 + 0.35 * v); fl.parts[0].material.uniforms.uI.value = 0.9 * v; fl.parts[1].material.uniforms.uI.value = Math.min(1, 1.3 * v);
    for (const p of fl.parts) p.material.uniforms.uSeed.value = k * 3.1 + j; }); };
  g.update = (theta, load = 0.5, heat = 0, thetaPrev = theta - 1, fireOn = true) => { const dTh = Math.max(1e-3, theta - thetaPrev); let minPp = 1e9;
    shaft.rotation.z = theta * D2R;
    rotors.forEach((ro) => { const th = (theta - ro.c.fire) * D2R, a = th + 1.5 * Math.PI;
      const cx = e * Math.cos(a), cy = e * Math.sin(a); ro.rotor.position.set(cx, cy, ro.z); ro.rotor.rotation.z = a / 3;
      // the eccentric journal sits under the rotor centre: in the (spinning) shaft frame that is a fixed offset
      const ls = a - theta * D2R; ro.lobe.position.set(e * Math.cos(ls), e * Math.sin(ls), ro.z);
      const pp = ((theta - ro.c.fire) % 360 + 360) % 360; minPp = Math.min(minPp, pp);
      const f = !fireOn ? 0 : pp < dTh ? 1 : pp < 2 * dTh ? 0.3 : 0;
      ro.sparks.forEach((sp, j) => { sp.visible = f >= 1; sp.material.opacity = 1; sp.material.rotation = theta * 0.37 + j; sp.scale.setScalar(0.03 + 0.03 * f); });
      ro.flash.material.opacity = f;
      const bw = Math.max(120, 2.5 * dTh), bn = fireOn && pp < bw ? Math.pow(1 - pp / bw, 1.5) * (0.35 + 0.65 * load) : 0;
      const phi = a / 3, fa = phi + Math.PI / 3 + (2 * Math.PI / 3) * Math.round((-Math.PI / 2 - phi - Math.PI / 3) / (2 * Math.PI / 3));   // the face nearest the plug side
      ro.burn.position.set(cx + Math.cos(fa) * Rg * 0.62, cy + Math.sin(fa) * Rg * 0.62, ro.z); ro.burn.scale.set(1.7, 0.5, W / 0.06 * 0.8); ro.burn.rotation.z = fa + Math.PI / 2; ro.burn.material.opacity = bn * 0.6; });
    glowHeat(heat);
    return minPp / dTh / H.fps; };
  g.userData = { rotary: true };
  return g;
}

// ---------------------------------------------------------------- AXIAL "DUKE" ENGINE (owner 2026-12-04, audience request)
// Five cylinders parallel to the output shaft on a circle; the whole cylinder block turns with the shaft. The pistons' rods bear
// on a tilted, non-turning reciprocator plate, so a cylinder's piston rises as the block carries it to the top (ang = 0) and
// falls on the way round: crown x = head − gap − A·(1 − cos ang). The spark plug and the ports sit in a fixed head plate: a
// cylinder fires each second time it passes the plug (4-stroke). Firing every 144° of shaft: TDC of cylinder k at θ = fire_k.
function buildAxial(def) {
  const m = mats(), g = new THREE.Group(); FLAMES = []; const flames = FLAMES;
  const n = def.cyl.length, Rb = 0.1, R = 0.034, A = 0.032, Hx = 0.12, gap = 0.006, Lc = 0.2, rodL = 0.11;
  const crownTDC = Hx - gap;
  const blk = new THREE.Group(); g.add(blk);                        // turns with the shaft (rotation.x = θ)
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.62, 32), m.steel); shaft.rotation.z = Math.PI / 2; shaft.position.x = -0.05; blk.add(shaft);
  const fw = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.018, 64), m.steel); fw.rotation.z = Math.PI / 2; fw.position.x = -0.34; blk.add(fw);
  for (let k = 0; k < 48; k++) { const t = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.008, 0.008), m.brass); const a = k / 48 * Math.PI * 2; t.position.set(-0.34, Math.cos(a) * 0.164, Math.sin(a) * 0.164); blk.add(t); }
  for (const x of [Hx - Lc + 0.01, Hx - 0.012]) { const plate = new THREE.Mesh(new THREE.CylinderGeometry(Rb + R * 1.5, Rb + R * 1.5, 0.012, 64), m.ghost); plate.rotation.z = Math.PI / 2; plate.position.x = x; blk.add(plate); }
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, Lc, 32), m.alu ?? m.steel); hub.rotation.z = Math.PI / 2; hub.position.x = Hx - Lc / 2; blk.add(hub);
  const cyls = def.cyl.map((c) => { const beta = (((-c.fire) % 360) + 360) % 360 * D2R;   // angular slot in the block: at the top when θ = fire
    const cg = new THREE.Group(); cg.rotation.x = beta; blk.add(cg);                          // cylinder sits at local +y·Rb
    const liner = new THREE.Mesh(new THREE.CylinderGeometry(R * 1.06, R * 1.06, Lc, 40, 1, true), m.glass); liner.rotation.z = Math.PI / 2; liner.position.set(Hx - Lc / 2, Rb, 0); liner.renderOrder = 3; cg.add(liner);
    const piston = new THREE.Mesh(pistonGeo(R), m.chrome); piston.rotation.z = -Math.PI / 2; cg.add(piston);   // crown towards +x
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.22, R * 0.22, rodL, 12), m.steel); rod.rotation.z = Math.PI / 2; cg.add(rod);
    const shoe = new THREE.Mesh(new THREE.SphereGeometry(R * 0.4, 16, 10), m.brass); cg.add(shoe);
    const flash = new THREE.Mesh(new THREE.SphereGeometry(R * 0.9, 20, 12), m.flash.clone()); flash.scale.set(0.35, 1, 1); flash.position.set(Hx - gap - R * 0.1, Rb, 0); cg.add(flash);
    const burn = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.98, R * 0.98, 1, 24, 1, true), m.burn.clone()); burn.rotation.z = Math.PI / 2; cg.add(burn);
    return { c, cg, piston, rod, shoe, flash, burn }; });
  // fixed parts: reciprocator plate (tilted so it follows every rod end), head plate with plug, exhaust and intake ports
  const tilt = Math.atan2(A, Rb);
  const rec = new THREE.Mesh(new THREE.CylinderGeometry(Rb + R * 1.2, Rb + R * 1.2, 0.014, 64), m.brass); rec.rotation.z = Math.PI / 2;
  const recG = new THREE.Group(); recG.position.x = crownTDC - A - R * 0.68 - rodL - R * 1.0; recG.rotation.z = tilt; recG.add(rec); g.add(recG);
  const headPlate = new THREE.Mesh(new THREE.CylinderGeometry(Rb + R * 1.6, Rb + R * 1.6, 0.016, 64), m.ghostSolid); headPlate.rotation.z = Math.PI / 2; headPlate.position.x = Hx + 0.008; g.add(headPlate);
  const plug = new THREE.Group(); plug.position.set(Hx + 0.016, Rb, 0); plug.rotation.z = -Math.PI / 2; g.add(plug);
  { const ce = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.12, R * 0.16, R * 0.9, 12), m.ceramic); ce.position.y = R * 0.6; plug.add(ce); const hx = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.22, R * 0.22, R * 0.22, 6), m.steel); hx.position.y = R * 0.12; plug.add(hx); }
  const spark = new THREE.Sprite(new THREE.SpriteMaterial({ map: sparkTex(), color: new THREE.Color(0xffffff).multiplyScalar(3), transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthTest: false, depthWrite: false, toneMapped: false }));
  spark.position.set(Hx - 0.002, Rb, 0); spark.renderOrder = 9; spark.visible = false; g.add(spark);
  const port = (angDeg, mat, out) => { const a = angDeg * D2R, y = Math.cos(a) * Rb, z = Math.sin(a) * Rb;
    const pts = [V(Hx + 0.01, y, z), V(Hx + 0.06, y * 1.1, z * 1.1), V(Hx + 0.1, y * 1.5 + out.y, z * 1.5 + out.z), V(Hx + 0.12, y * 1.9 + out.y * 2, z * 1.9 + out.z * 2)];
    g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, R * 0.45, 12), mat)); return pts[3]; };
  const exEnd = port(150, m.copper, V(0, -0.02, 0.02)); addFlame(g, exEnd, V(0.5, -0.6, 0.4), 0.045);
  port(-120, m.steel, V(0, 0, -0.02));
  const orbit = new THREE.Mesh(new THREE.TorusGeometry(Rb, R * 1.05, 10, 64), m.ghost); orbit.rotation.y = Math.PI / 2; orbit.position.x = crownTDC - A; orbit.renderOrder = 4; g.add(orbit);
  FLAMES = null;
  g.setFlame = (v, k = 0) => { flames.forEach((fl, j) => { const on = v > 0.02; fl.f.visible = on; if (!on) return; const w = 0.7 + 0.6 * Math.abs(Math.sin(k * 12.9898 + j * 78.233));
    const len = (0.45 + 0.75 * v) * w; fl.f.scale.set(len, 0.75 + 0.35 * v, 0.75 + 0.35 * v); fl.parts[0].material.uniforms.uI.value = 0.9 * v; fl.parts[1].material.uniforms.uI.value = Math.min(1, 1.3 * v);
    for (const p of fl.parts) p.material.uniforms.uSeed.value = k * 3.1 + j; }); };
  g.update = (theta, load = 0.5, heat = 0, thetaPrev = theta - 1, fireOn = true) => { const dTh = Math.max(1e-3, theta - thetaPrev); let minPp = 1e9, fired = 0;
    blk.rotation.x = theta * D2R;
    const blur = Math.min(1, dTh * 0.5 / 120); orbit.visible = dTh * 0.5 > 60; orbit.material.opacity = 0.14 * blur;
    for (const cy of cyls) { const ang = (theta - cy.c.fire) * D2R;   // 0 = at the top, under the plug
      const crown = crownTDC - A * (1 - Math.cos(ang)), base = crown - R * 0.68;
      cy.piston.position.set(base, Rb, 0); cy.piston.material = blur > 0.6 ? M.ghostSolid : M.chrome;
      cy.rod.position.set(base - R - rodL / 2 + R * 0.4, Rb, 0); cy.shoe.position.set(base - R - rodL + R * 0.4, Rb, 0);
      const pp = (((theta - cy.c.fire) % 720) + 720) % 720; minPp = Math.min(minPp, pp);
      const f = !fireOn ? 0 : pp < dTh ? 1 : pp < 2 * dTh ? 0.3 : 0; if (f >= 1) fired = 1;
      cy.flash.material.opacity = f;
      const bw = Math.max(140, 2.5 * dTh), bn = fireOn && pp < bw ? Math.pow(1 - pp / bw, 1.5) * (0.35 + 0.65 * load) : 0;
      const len = Math.max(0.001, Hx - gap - crown); cy.burn.scale.y = len; cy.burn.position.set(crown + len / 2, Rb, 0); cy.burn.material.opacity = bn * 0.5; }
    spark.visible = fired > 0; spark.material.rotation = theta * 0.37; spark.scale.setScalar(R * 3.2);
    glowHeat(heat);
    return minPp / dTh / H.fps; };
  g.userData = { axial: true };
  return g;
}

export function buildEngine(def) {
  if (def.rotary) return buildRotary(def);
  if (def.axial) return buildAxial(def);
  const m = mats(), g = new THREE.Group(); FLAMES = []; const flames = FLAMES;
  const S = def.stroke ?? 0.086, R = (def.bore ?? 0.086) / 2, r = S / 2, l = def.rod ?? S * 1.65, cyc = def.cycle ?? 720;
  const deck = r + l + R * 0.7;                                    // crank axis → top of the bore
  const cranks = def.cranks ?? [{ y: 0, z: 0 }];
  const xs = def.cyl.map((c) => c.x); const xmin = Math.min(...xs) - R * 1.6, xmax = Math.max(...xs) + R * 1.6;
  // crankshafts: main journals, a throw per cylinder (two webs with counterweights + pin), a timing gear and a flywheel
  const crankObjs = cranks.map((ck, ci) => { const cg = new THREE.Group(); cg.position.set(0, ck.y, ck.z); g.add(cg); const spin = new THREE.Group(); cg.add(spin);
    const main = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.32, R * 0.32, xmax - xmin, 24), m.steel); main.rotation.z = Math.PI / 2; main.position.x = (xmin + xmax) / 2; spin.add(main);
    const gear = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.9, R * 0.9, R * 0.25, 48), m.brass); gear.rotation.z = Math.PI / 2; gear.position.x = xmin - R * 0.2; spin.add(gear);
    for (let k = 0; k < 24; k++) { const tooth = new THREE.Mesh(new THREE.BoxGeometry(R * 0.25, R * 0.16, R * 0.12), m.brass); const a = k / 24 * Math.PI * 2; tooth.position.set(xmin - R * 0.2, Math.cos(a) * R * 0.95, Math.sin(a) * R * 0.95); tooth.rotation.x = -a; spin.add(tooth); }
    const fw = new THREE.Mesh(new THREE.CylinderGeometry(R * 1.25, R * 1.25, R * 0.25, 64), m.steel); fw.rotation.z = Math.PI / 2; fw.position.x = xmax + R * 0.3; if (ci === 0 && def.flywheel !== false) spin.add(fw);
    return { cg, spin, ck }; });
  const cyls = def.cyl.map((c, i) => {
    const ck = crankObjs[c.crank ?? 0]; const b = c.bank * D2R; const p = ((c.bank - c.fire) % 360 + 360) % 360 * D2R;
    const axis = V(0, Math.cos(b), Math.sin(b));                                  // bore direction (y-z plane)
    // throw on this crank (rotates with it)
    const thr = new THREE.Group(); thr.position.x = c.x; ck.spin.add(thr); thr.rotation.x = -p;   // pin direction = local +y rotated by p
    for (const dx of [-R * 0.62, R * 0.62]) { const wm = new THREE.Mesh(webGeo(R, r), m.steel); wm.position.set(dx, 0, 0); thr.add(wm); }
    const pin = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.3, R * 0.3, R * 1.4, 20), m.chrome); pin.rotation.z = Math.PI / 2; pin.position.y = r; thr.add(pin);
    // the bore frame: origin at the crank axis, +y along the bore
    const bore = new THREE.Group(); bore.position.set(c.x, ck.ck.y, ck.ck.z); bore.quaternion.setFromUnitVectors(V(0, 1, 0), axis); g.add(bore);
    const opp = c.shared;                                                            // opposed pistons share one liner: draw it once
    if (!opp) { const liner = new THREE.Mesh(new THREE.CylinderGeometry(R * 1.06, R * 1.06, (def.linerLen ?? (S + R * 1.6)), 40, 1, true), m.glass); liner.position.y = def.linerMid ?? deck - (def.linerLen ?? (S + R * 1.6)) / 2; bore.add(liner); liner.renderOrder = 3;
      const ring = new THREE.Mesh(new THREE.TorusGeometry(R * 1.08, R * 0.05, 8, 40), m.steel); ring.rotation.x = Math.PI / 2; ring.position.y = (def.linerMid ?? deck - (def.linerLen ?? (S + R * 1.6)) / 2) - (def.linerLen ?? (S + R * 1.6)) / 2; bore.add(ring);
      if (def.linerMid) { const r2 = ring.clone(); r2.position.y += def.linerLen; bore.add(r2); } }
    const piston = new THREE.Mesh(pistonGeo(R), m.chrome); bore.add(piston);
    // motion blur: GH ghost copies of the piston and rod spread over the shutter (half a frame), each faint → a real smear at speed
    const ghosts = []; for (let k = 0; k < GH; k++) { const gp = new THREE.Mesh(piston.geometry, m.ghost); gp.renderOrder = 4; bore.add(gp); const gr = new THREE.Mesh(new THREE.BoxGeometry(R * 0.28, l, R * 0.16), m.ghost); gr.geometry.translate(0, l / 2, 0); gr.renderOrder = 4; bore.add(gr); ghosts.push([gp, gr]); }
    // the crankpin's circle, glowing faintly when it spins too fast to see
    const orbit = new THREE.Mesh(new THREE.TorusGeometry(r, R * 0.3, 8, 48), m.ghost); orbit.rotation.y = Math.PI / 2; bore.add(orbit); orbit.renderOrder = 4;
    const rod = new THREE.Group(); bore.add(rod);
    const beam = new THREE.Mesh(new THREE.BoxGeometry(R * 0.28, l, R * 0.16), m.steel); beam.position.y = l / 2; rod.add(beam);
    const bigEnd = new THREE.Mesh(new THREE.TorusGeometry(R * 0.38, R * 0.11, 10, 24), m.steel); bigEnd.rotation.y = Math.PI / 2; rod.add(bigEnd);
    const small = new THREE.Mesh(new THREE.TorusGeometry(R * 0.2, R * 0.07, 8, 20), m.steel); small.rotation.y = Math.PI / 2; small.position.y = l; rod.add(small);
    // head: spark plug, 2 valves with springs (4-stroke), combustion flash + burn glow
    const head = new THREE.Group(); head.position.y = deck; bore.add(head); const valves = [];
    if (!def.twoStroke) { for (const [dz, kind] of [[-R * 0.45, "in"], [R * 0.45, "ex"]]) { const v = new THREE.Group(); const stem = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.05, R * 0.05, R * 1.6, 8), m.steel); stem.position.y = R * 0.8; v.add(stem);
        const disc = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.32, R * 0.12, R * 0.08, 20), m.steel); v.add(disc); const sp = new THREE.Mesh(springGeo(R * 0.16, R * 0.7), m.spring); sp.position.y = R * 0.75; v.add(sp); sp.userData.spring = true;
        v.position.set(0, R * 0.05, dz); head.add(v); valves.push({ v, kind, sp }); } }
    const plug = new THREE.Group(); { const ce = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.09, R * 0.12, R * 0.7, 12), m.ceramic); ce.position.y = R * 0.55; plug.add(ce); const hx = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.17, R * 0.17, R * 0.18, 6), m.steel); hx.position.y = R * 0.12; plug.add(hx); const tip = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.04, R * 0.04, R * 0.2, 8), m.steel); tip.position.y = R * 0.95; plug.add(tip); }
    if (!def.diesel) head.add(plug);
    let spark = null; if (!def.diesel) { spark = new THREE.Sprite(new THREE.SpriteMaterial({ map: sparkTex(), color: new THREE.Color(0xffffff).multiplyScalar(3), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthTest: false, depthWrite: false, toneMapped: false }));
      spark.position.y = R * 0.18; spark.scale.setScalar(R * 2.6); spark.renderOrder = 9; spark.visible = false; plug.add(spark); }
    const flash = new THREE.Mesh(new THREE.SphereGeometry(R * 0.9, 20, 12), m.flash.clone()); flash.scale.y = 0.35; flash.position.y = -R * 0.15; head.add(flash);
    const burn = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.98, R * 0.98, 1, 24, 1, true), m.burn.clone()); head.add(burn);
    // exhaust header: copper pipe from the port, sweeping out and down to a collector line
    const side = c.exSide ?? 1; const hp = [V(0, R * 0.15, side * R * 0.8), V(0, R * 0.35, side * R * 1.7), V(0, R * 0.05, side * R * 2.6), V(R * 0.6, -R * 0.9, side * R * 3.0), V(R * 1.6, -R * 1.4, side * R * 3.05)];
    const pipe = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(hp), 32, R * 0.16, 12), m.copper); if (!opp) head.add(pipe);
    if (c.flame) addFlame(head, hp[4], V(0.6, -0.4, side * 0.5), R * 1.8);
    if (def.prop) addFlame(head, hp[4], V(0.35, 0.25, side), R * 2.6);   // aircraft: short stacks, a flame from every one, blown out sideways where the camera sees it
    return { c, b, p, axis, bore, piston, rod, valves, flash, burn, pipe, ck, ghosts, orbit, spark };
  });
  // camshafts per bank row (a rod with lobes above the valves), drawn simply as a chrome bar per cylinder group
  const spinners = addDetail(g, def, cyls, crankObjs, { R, r, l, S, deck, xmin, xmax });
  // aircraft engines: a see-through "blueprint" propeller on the crank nose (spins with the crank; ghost blades = motion blur)
  let prop = null;
  if (def.prop) { const bp = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
      vertexShader: m.glass.vertexShader, fragmentShader: m.glass.fragmentShader.replace("vec4(tint * (0.25 + 1.2 * f), 0.05 + 0.45 * f)", "vec4(tint * (0.35 + 1.3 * f), 0.10 + 0.5 * f)"), uniforms: { tint: { value: new THREE.Color(0x58c8ff) } } });
    const edgeM = new THREE.LineBasicMaterial({ color: 0x9fe4ff, transparent: true, opacity: 0.85, depthWrite: false });
    const L = deck * 1.45, nb = def.blades ?? 3;
    const bladeGeo = (() => { const sh = new THREE.Shape(); sh.moveTo(0, -L * 0.03); sh.bezierCurveTo(L * 0.3, -L * 0.075, L * 0.75, -L * 0.065, L, -L * 0.025); sh.quadraticCurveTo(L * 1.02, 0, L, L * 0.02); sh.bezierCurveTo(L * 0.7, L * 0.05, L * 0.3, L * 0.055, 0, L * 0.03); sh.closePath();
      const g2 = new THREE.ExtrudeGeometry(sh, { depth: L * 0.008, bevelEnabled: false, curveSegments: 24 }); const pos = g2.attributes.position;
      for (let i = 0; i < pos.count; i++) { const x = pos.getX(i), tw = (1 - x / L) * 0.55 + 0.12; const y = pos.getY(i), z = pos.getZ(i); pos.setXYZ(i, x, y * Math.cos(tw) - z * Math.sin(tw), y * Math.sin(tw) + z * Math.cos(tw)); } g2.computeVertexNormals(); return g2; })();
    const makeProp = (op) => { const pg = new THREE.Group(); for (let k = 0; k < nb; k++) { const b = new THREE.Mesh(bladeGeo, bp); b.rotation.x = k * Math.PI * 2 / nb; b.rotation.order = "XYZ"; const holder = new THREE.Group(); holder.rotation.x = k * Math.PI * 2 / nb; const bb = new THREE.Mesh(bladeGeo, bp); bb.rotation.y = Math.PI / 2; holder.add(bb);
        const ed = new THREE.LineSegments(new THREE.EdgesGeometry(bladeGeo, 25), edgeM); ed.rotation.y = Math.PI / 2; holder.add(ed); pg.add(holder); } pg.userData.op = op; return pg; };
    prop = new THREE.Group(); prop.position.set(xmin - R * 2.6, 0, 0); crankObjs[0].spin.add(prop);
    const main = makeProp(1); prop.add(main);
    const spinner = new THREE.Mesh(new THREE.ConeGeometry(R * 0.9, R * 2.2, 32), bp); spinner.rotation.z = Math.PI / 2; spinner.position.x = -R * 1.0; prop.add(spinner);
    prop.add(new THREE.LineSegments(new THREE.EdgesGeometry(spinner.geometry, 20), edgeM).translateX(-R * 1.0).rotateZ(Math.PI / 2));
    const ghosts = []; for (let k = 0; k < 6; k++) { const gp = makeProp(0.4); gp.traverse((o) => { if (o.isLineSegments) o.visible = false; }); prop.add(gp); ghosts.push(gp); }
    const disc = new THREE.Mesh(new THREE.RingGeometry(R * 0.8, L, 64), new THREE.MeshBasicMaterial({ color: 0x58c8ff, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending })); disc.rotation.y = Math.PI / 2; prop.add(disc);
    prop.userData = { ghosts, disc }; }
  g.userData = { cyls, crankObjs, R, r, l, S, deck, cyc, spinners };
  /** θ: crank angle (deg, can grow without bound); load 0..1 (throttle); heat 0..1 (exhaust glow) */
  FLAMES = null;
  /** v 0..1: exhaust flame strength (a pop), k: a per-pop seed so every pop looks different */
  g.setFlame = (v, k = 0) => { flames.forEach((fl, j) => { const on = v > 0.02; fl.f.visible = on; if (!on) return; const w = 0.7 + 0.6 * Math.abs(Math.sin(k * 12.9898 + j * 78.233));
    const len = (0.45 + 0.75 * v) * w; fl.f.scale.set(len, 0.75 + 0.35 * v, 0.75 + 0.35 * v); fl.parts[0].material.uniforms.uI.value = 0.9 * v; fl.parts[1].material.uniforms.uI.value = Math.min(1, 1.3 * v);
    for (const p of fl.parts) p.material.uniforms.uSeed.value = k * 3.1 + j; }); };
  g.update = (theta, load = 0.5, heat = 0, thetaPrev = theta - 1, fireOn = true) => { const dTh = Math.max(1e-3, theta - thetaPrev); let minPp = 1e9;
    for (const co of crankObjs) co.spin.rotation.x = -(co.ck.dir ?? 1) * theta * D2R;
    if (prop && def.propRatio) prop.rotation.x = (1 - def.propRatio) * theta * D2R;   // reduction gear: the prop turns slower than the crank
    for (const sp of spinners) sp.o.rotation[sp.axis] = sp.sign * theta * sp.ratio * D2R + (sp.extra ? sp.extra(heat) : 0);
    if (prop) { const sweep = Math.min(360, (theta - thetaPrev) * 0.5 * (def.propRatio ?? 1)); prop.userData.ghosts.forEach((gp, k) => { gp.visible = sweep > 10; gp.rotation.x = (k + 1) / 7 * sweep * D2R; });   // trailing copies over the shutter
      prop.userData.disc.material.opacity = Math.min(0.12, sweep / 360 * 0.12); }
    for (const cy of cyls) { const dir = cy.ck.ck.dir ?? 1; const a = ((dir * theta + (cy.p - cy.b) / D2R) % 360) * D2R;   // α = θ + p − bank
      const s = r * Math.cos(a) + Math.sqrt(l * l - (r * Math.sin(a)) ** 2);
      // blur: spread GH samples over half the angle turned in this frame (capped at one turn); the solid piston fades as the smear grows
      const sweep = Math.min(360, dTh * 0.5), blur = Math.min(1, sweep / 120);
      cy.ghosts.forEach(([gp, gr], k) => { const vis = sweep > 25; gp.visible = gr.visible = vis; if (!vis) return; const ak = a - (k + 1) / GH * sweep * D2R;
        const sk = r * Math.cos(ak) + Math.sqrt(l * l - (r * Math.sin(ak)) ** 2); gp.position.y = sk; const px = r * Math.sin(ak), py = r * Math.cos(ak); gr.position.set(0, py, -px); gr.rotation.x = Math.atan2(px, sk - py); });
      cy.orbit.visible = sweep > 60; cy.orbit.material.opacity = 0.12 * blur;
      cy.piston.material = blur > 0.6 ? M.ghostSolid : M.chrome;
      cy.piston.position.y = s; const pinX = r * Math.sin(a), pinY = r * Math.cos(a);   // pin in the bore frame (x: across the bore)
      cy.rod.position.set(0, pinY, pinX * 0); cy.rod.position.set(0, pinY, -pinX); cy.rod.rotation.x = Math.atan2(-pinX, s - pinY) * -1; cy.rod.rotation.x = Math.atan2(pinX, s - pinY);
      // cycle phase since this cylinder's firing TDC
      const ph = ((dir * theta - cy.c.fire) % cy.ck.cyc + (cy.ck.cyc ?? 720)) % (cy.ck.cyc ?? 720);
      const cycL = def.cycle ?? 720; const pp = (((dir * theta - cy.c.fire) % cycL) + cycL) % cycL;
      // the spark: full on the frame in which this cylinder fired (θ crossed its firing angle since the last frame), a faint afterglow on the next
      minPp = Math.min(minPp, pp); const f = !fireOn ? 0 : pp < dTh ? 1 : pp < 2 * dTh ? 0.3 : 0; cy.flash.material.opacity = f * (def.diesel ? 0.55 : 1); cy.flash.scale.setScalar(0.8 + f * 0.35); cy.flash.scale.y = 0.5; if (cy.spark) { const on = f >= 1; cy.spark.visible = on; cy.spark.material.opacity = 1; cy.spark.material.rotation = theta * 0.37 + cy.c.fire; cy.spark.scale.setScalar(R * 3.0 * (def.cyl.length > 6 ? 0.7 : 1)); }
      const bw = Math.max(140, 2.5 * dTh); const bn = fireOn && pp < bw ? Math.pow(1 - pp / bw, 1.5) * (0.35 + 0.65 * load) : 0; cy.burn.material.opacity = bn * 0.5; const gap = Math.max(0.001, (S + R * 0.7) - (s - (r + l - R * 0.0)) ); cy.burn.scale.y = Math.max(0.001, deck - s - R * 0.68); cy.burn.position.y = -(deck - s - R * 0.68) / 2;
      for (const vv of cy.valves) { const open = vv.kind === "ex" ? [140, 380] : [340, 580]; const q = (pp - open[0]) / (open[1] - open[0]); const lift = q > 0 && q < 1 ? Math.sin(q * Math.PI) ** 1.5 : 0; vv.v.position.y = R * 0.05 - lift * R * 0.28; vv.sp.scale.y = 1 - lift * 0.35; }
      }
    glowHeat(heat);
    return minPp / dTh / H.fps;   // seconds since the last bang (any cylinder)
  };
  return g;
}

// ---------------------------------------------------------------- layouts (real firing orders and intervals)
const inline = (n, order, sp = 0.105) => order.map((cylNo, k) => ({ x: ((cylNo - 1) - (n - 1) / 2) * sp, bank: 0, fire: k * 720 / n }));
// V engine: cylinders 1..n/2 on the left bank, the rest on the right; fire = position in the firing order × interval
const vee = (n, ang, order, sp = 0.1, cycle = 720, ivals = null) => { const half = n / 2; let acc = 0;
  return order.map((cn, k) => { const L = cn <= half, idx = (cn - 1) % half; const f = ivals ? acc : k * cycle / n; if (ivals) acc += ivals[k % ivals.length];
    return { x: (idx - (half - 1) / 2) * sp + (L ? -0.022 : 0.022), bank: L ? -ang / 2 : ang / 2, fire: f, exSide: L ? -1 : 1 }; }); };
// multi-row radial: cylinder c (0-based) sits at angle c·360/n, in row c mod rows; rows fire in turn, each row skips every other cylinder
const radial = (rows, per, rowGap = 0.1) => { const n = rows * per, seq = [...Array(per).keys()].filter((q) => q % 2 === 0).concat([...Array(per).keys()].filter((q) => q % 2 === 1));
  const out = []; for (let k = 0; k < n; k++) { const row = k % rows, j = seq[Math.floor(k / rows)], c = j * rows + row; out[c] = { x: (row - (rows - 1) / 2) * rowGap, bank: c * 360 / n, fire: k * 720 / n }; } return out; };
// Napier Deltic: three crankshafts at the corners of a point-down triangle, a bank of 6 liners along each side, two opposed
// pistons per liner (one from each corner crank) meeting in the middle; 2-stroke diesel, 18 firings per turn (every 20°)
const deltic = () => { const D2R = Math.PI / 180, D = 0.36, Rt = D / Math.sqrt(3), phi = [180, 60, -60].map((a) => a * D2R), P = phi.map((a) => [Rt * Math.cos(a), Rt * Math.sin(a)]), perm = [0, 3, 1, 4, 2, 5], out = [];
  for (let j = 0; j < 3; j++) { const [ay, az] = P[j], [by, bz] = P[(j + 1) % 3], b = Math.atan2(bz - az, by - ay) / D2R, my = (ay + by) / 2, mz = (az + bz) / 2;
    const exSide = Math.sign(my * -Math.sin(b * D2R) + mz * Math.cos(b * D2R)) || 1;
    for (let k = 0; k < 6; k++) { const x = (k - 2.5) * 0.085 + (j - 1) * 0.018, fire = (perm[k] * 3 + j) * 20;
      out.push({ x, crank: j, bank: b, fire, exSide, flame: k === 5 }, { x, crank: (j + 1) % 3, bank: b + 180, fire, shared: true }); } }
  return { cyl: out, cranks: P.map(([y, z]) => ({ y, z })) }; };
export const ENGINES = {
  rotary: { rotary: true, name: "ROTARY · 2 ROTORS", spec: "WANKEL · 1.3 L · NO PISTONS", line: "Mazda RX-7: the engine with no pistons.", cyl: [{ x: 0, bank: 0, fire: 0 }, { x: 0, bank: 0, fire: 180 }], cycle: 360, redline: 8000, idle: 800 },
  flat4: { aircooled: true, name: "FLAT 4 · AIR-COOLED", spec: "4 CYLINDERS · 5.2 L · LYCOMING O-320", line: "Robinson R22: one flat-4 lifts a helicopter.", cyl: [{ x: -0.09, bank: 90, fire: 0, exSide: -1 }, { x: -0.03, bank: -90, fire: 540, exSide: 1 }, { x: 0.03, bank: 90, fire: 180, exSide: -1 }, { x: 0.09, bank: -90, fire: 360, exSide: 1 }], bore: 0.1, stroke: 0.075, redline: 2700, idle: 1200 },
  radial36: { prop: true, blades: 4, name: "RADIAL 36 · 4 ROWS", spec: "36 CYLINDERS · 4 ROWS OF 9 · 127 L · 5,000 HP", line: "Lycoming XR-7755: 5,000 hp. It never flew.", cyl: radial(4, 9, 0.1), stroke: 0.1, bore: 0.09, rod: 0.2, redline: 2600, idle: 600, flywheel: false },
  single: { aircooled: true, name: "SINGLE", spec: "1 CYLINDER · 492 cc · AIR-COOLED", line: "Buell Blast: a Harley-built single.", cyl: [{ x: 0, bank: 0, fire: 0 }], bore: 0.08, stroke: 0.072, redline: 6500, idle: 1100 },
  vtwin: { aircooled: true, name: "45° V-TWIN", spec: "2 CYLINDERS · 1 SHARED CRANKPIN · 315°/405°", line: "Harley-Davidson Sportster: potato-potato.", cyl: [{ x: -0.025, bank: -22.5, fire: 0 }, { x: 0.025, bank: 22.5, fire: 315 }], bore: 0.089, stroke: 0.096, redline: 6000, idle: 900 },
  i6d: { name: "INLINE 6 · TURBO DIESEL", spec: "6 CYLINDERS · 5.9 L · FIRING 1-5-3-6-2-4", line: "The Cummins in a Ram 3500.", diesel: true, turbo: true, cyl: inline(6, [1, 5, 3, 6, 2, 4], 0.1), bore: 0.102, stroke: 0.12, redline: 3000, idle: 750 },
  radial7: { aircooled: true, prop: true, blades: 2, name: "RADIAL 7", spec: "7 CYLINDERS · 11 L · 220 HP", line: "The Stearman biplane that trained WWII pilots.", cyl: radial(1, 7), stroke: 0.1, bore: 0.09, rod: 0.2, redline: 2100, idle: 550, flywheel: false },
  vette: { name: "V8 · SMALL-BLOCK", spec: "8 CYLINDERS · 90° V · 5.7 L · 1-8-7-2-6-5-4-3", line: "Chevrolet Corvette C5.", cyl: [1, 8, 7, 2, 6, 5, 4, 3].map((n, k) => ({ x: (Math.floor((n - 1) / 2) - 1.5) * 0.11 + (n % 2 ? -0.025 : 0.025), bank: n % 2 ? -45 : 45, fire: k * 90, exSide: n % 2 ? -1 : 1 })), redline: 6000, idle: 650 },
  gt500: { name: "V8 · SUPERCHARGED", spec: "8 CYLINDERS · 90° V · 1-5-4-2-6-3-7-8", line: "Shelby Mustang GT500.", turbo: true, cyl: [1, 5, 4, 2, 6, 3, 7, 8].map((n, k) => ({ x: (((n - 1) % 4) - 1.5) * 0.11 + (n > 4 ? 0.025 : -0.025), bank: n > 4 ? 45 : -45, fire: k * 90, exSide: n > 4 ? 1 : -1 })), redline: 6250, idle: 700 },
  radial9: { aircooled: true, prop: true, blades: 3, turbo: true, name: "RADIAL 9", spec: "9 CYLINDERS · 29.9 L · TURBOCHARGED", line: "Four of these fly every B-17.", cyl: radial(1, 9), stroke: 0.1, bore: 0.09, rod: 0.2, redline: 2500, idle: 600, flywheel: false },
  v12: { prop: true, blades: 4, turbo: true, name: "V12 · SUPERCHARGED", spec: "12 CYLINDERS · 60° V · 27 L", line: "The Merlin in a P-51 Mustang.", cyl: [1, 7, 5, 11, 3, 9, 6, 12, 2, 8, 4, 10].map((n, k) => ({ x: (((n - 1) % 6) - 2.5) * 0.095 + (n > 6 ? 0.02 : -0.02), bank: n > 6 ? 30 : -30, fire: k * 60, exSide: n > 6 ? 1 : -1 })), redline: 3000, idle: 650 },
  v16: { name: "V16 · 2-STROKE DIESEL", spec: "16 CYLINDERS · 45° V · 4,000 HP", line: "An EMD freight locomotive at full load.", twoStroke: true, cycle: 360, diesel: true, turbo: true, cyl: vee(16, 45, [1, 8, 9, 16, 3, 6, 11, 14, 4, 5, 12, 13, 2, 7, 10, 15], 0.08, 360), redline: 950, idle: 200 },
  radial18: { aircooled: true, prop: true, blades: 4, name: "RADIAL 18 · TWIN ROW", spec: "18 CYLINDERS · 2 ROWS OF 9 · 46 L", line: "The P-47 Thunderbolt's Double Wasp.", cyl: radial(2, 9, 0.11), stroke: 0.1, bore: 0.09, rod: 0.2, redline: 2700, idle: 600, flywheel: false },
  jawa: { aircooled: true, twoStroke: true, cycle: 360, name: "SINGLE · 2-STROKE", spec: "1 CYLINDER · 248 cc · AIR-COOLED", line: "Jawa 250: the Czech classic, kick-started.", cyl: [{ x: 0, bank: 0, fire: 0 }], bore: 0.065, stroke: 0.075, redline: 5500, idle: 1300 },
  rotax: { aircooled: true, prop: true, blades: 3, propRatio: 1 / 2.43, name: "FLAT 4 · GEARED PROP", spec: "4 CYLINDERS · 1.35 L · PROP GEARED 2.43 : 1", line: "Rotax 912: the light-aircraft favourite.", cyl: [{ x: -0.09, bank: 90, fire: 0, exSide: -1 }, { x: -0.03, bank: -90, fire: 540, exSide: 1 }, { x: 0.03, bank: 90, fire: 180, exSide: -1 }, { x: 0.09, bank: -90, fire: 360, exSide: 1 }], bore: 0.084, stroke: 0.061, redline: 5800, idle: 1400 },
  duke: { axial: true, name: "AXIAL · 5 CYLINDERS", spec: "CYLINDERS PARALLEL TO THE SHAFT · NO VALVES", line: "Duke engine: the cylinders spin round the shaft.", cyl: [0, 1, 2, 3, 4].map((k) => ({ x: 0, bank: 0, fire: k * 144 })), redline: 4500, idle: 900 },
  deltic: { opposed: true, twoStroke: true, cycle: 360, diesel: true, name: "DELTIC · TRIANGLE", spec: "18 CYLINDERS · 36 PISTONS · 3 CRANKSHAFTS", line: "Napier Deltic: two pistons in every cylinder.", ...deltic(), bore: 0.07, stroke: 0.07, linerMid: 0.18, linerLen: 0.22, redline: 1500, idle: 600 },
};
export const ORDER = ["single", "jawa", "vtwin", "rotary", "flat4", "rotax", "duke", "i6d", "radial7", "vette", "gt500", "radial9", "v12", "v16", "deltic", "radial18", "radial36"];
