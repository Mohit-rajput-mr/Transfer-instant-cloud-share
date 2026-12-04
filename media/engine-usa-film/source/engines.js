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
        for (const dz of [-R * 0.25, R * 0.25]) { const pr = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.07, R * 0.07, deck + R * 0.6, 8), m.chrome); pr.position.set(x - R * 1.35, (deck + R * 0.6) / 2, dz); bank.add(pr); }
        const rb = new THREE.Mesh(new THREE.BoxGeometry(R * 1.4, R * 0.5, R * 1.3), m.chrome); rb.position.set(x - R * 0.3, deck + R * 1.35, 0); bank.add(rb);
        for (const dz of [-R * 0.45, R * 0.45]) { const arm = new THREE.Mesh(new THREE.BoxGeometry(R * 1.2, R * 0.08, R * 0.12), m.steel); arm.position.set(x - R * 0.55, deck + R * 1.62, dz); arm.rotation.z = 0.12; bank.add(arm); }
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
export function buildEngine(def) {
  const m = mats(), g = new THREE.Group();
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
    if (!opp) { const liner = new THREE.Mesh(new THREE.CylinderGeometry(R * 1.06, R * 1.06, (def.linerLen ?? (S + R * 1.6)), 40, 1, true), m.glass); liner.position.y = deck - (def.linerLen ?? (S + R * 1.6)) / 2; bore.add(liner); liner.renderOrder = 3;
      const ring = new THREE.Mesh(new THREE.TorusGeometry(R * 1.08, R * 0.05, 8, 40), m.steel); ring.rotation.x = Math.PI / 2; ring.position.y = deck - (def.linerLen ?? (S + R * 1.6)); bore.add(ring); }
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
    const flash = new THREE.Mesh(new THREE.SphereGeometry(R * 0.9, 20, 12), m.flash.clone()); flash.scale.y = 0.35; flash.position.y = -R * 0.15; head.add(flash);
    const burn = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.98, R * 0.98, 1, 24, 1, true), m.burn.clone()); head.add(burn);
    // exhaust header: copper pipe from the port, sweeping out and down to a collector line
    const side = c.exSide ?? 1; const hp = [V(0, R * 0.15, side * R * 0.8), V(0, R * 0.35, side * R * 1.7), V(0, R * 0.05, side * R * 2.6), V(R * 0.6, -R * 0.9, side * R * 3.0), V(R * 1.6, -R * 1.4, side * R * 3.05)];
    const pipe = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(hp), 32, R * 0.16, 12), m.copper); head.add(pipe);
    return { c, b, p, axis, bore, piston, rod, valves, flash, burn, pipe, ck, ghosts, orbit };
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
  g.update = (theta, load = 0.5, heat = 0, thetaPrev = theta - 1) => { const dTh = Math.max(1e-3, theta - thetaPrev); let minPp = 1e9;
    for (const co of crankObjs) co.spin.rotation.x = -(co.ck.dir ?? 1) * theta * D2R;
    for (const sp of spinners) sp.o.rotation[sp.axis] = sp.sign * theta * sp.ratio * D2R + (sp.extra ? sp.extra(heat) : 0);
    if (prop) { const sweep = Math.min(360, (theta - thetaPrev) * 0.5); prop.userData.ghosts.forEach((gp, k) => { gp.visible = sweep > 10; gp.rotation.x = (k + 1) / 7 * sweep * D2R; });   // trailing copies over the shutter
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
      minPp = Math.min(minPp, pp); const f = pp < dTh ? 1 : pp < 2 * dTh ? 0.3 : 0; cy.flash.material.opacity = f * (def.diesel ? 0.55 : 1); cy.flash.scale.setScalar(0.8 + f * 0.35); cy.flash.scale.y = 0.5;
      const bw = Math.max(140, 2.5 * dTh); const bn = pp < bw ? Math.pow(1 - pp / bw, 1.5) * (0.35 + 0.65 * load) : 0; cy.burn.material.opacity = bn * 0.5; const gap = Math.max(0.001, (S + R * 0.7) - (s - (r + l - R * 0.0)) ); cy.burn.scale.y = Math.max(0.001, deck - s - R * 0.68); cy.burn.position.y = -(deck - s - R * 0.68) / 2;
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
export const ENGINES = {
  single: { aircooled: true, name: "SINGLE", spec: "1 CYLINDER · 450 cc · 4-STROKE", line: "One piston. The dirt-bike bark.", cyl: [{ x: 0, bank: 0, fire: 0 }], bore: 0.096, stroke: 0.062, redline: 11000, idle: 1700, sound: "single" },
  vtwin: { aircooled: true, name: "45° V-TWIN", spec: "2 CYLINDERS · 1,868 cc · 1 SHARED CRANKPIN", line: "Uneven firing: the Harley potato-potato.", cyl: [{ x: -0.025, bank: -22.5, fire: 0 }, { x: 0.025, bank: 22.5, fire: 315 }], bore: 0.102, stroke: 0.114, redline: 5500, idle: 850, sound: "vtwin" },
  i3: { name: "INLINE 3 · TURBO", spec: "3 CYLINDERS · 1.5 L · FIRING 1-2-3", line: "Three pistons, one turbo, a raspy thrum.", cyl: inline(3, [1, 2, 3]), turbo: true, redline: 6500, idle: 800, sound: "i3" },
  i4: { name: "INLINE 4 · TURBO", spec: "4 CYLINDERS · 2.3 L · FIRING 1-3-4-2", line: "Four in a row, boosted hard.", cyl: inline(4, [1, 3, 4, 2]), turbo: true, redline: 6500, idle: 750, sound: "i4" },
  i6d: { name: "INLINE 6 · TURBO DIESEL", spec: "6 CYLINDERS · 6.7 L · FIRING 1-5-3-6-2-4", line: "The truck engine America swears by.", diesel: true, turbo: true, cyl: inline(6, [1, 5, 3, 6, 2, 4], 0.1), bore: 0.107, stroke: 0.124, redline: 3200, idle: 700, sound: "i6d" },
  v6: { name: "V6 · TWIN-TURBO", spec: "6 CYLINDERS · 60° V · 3.5 L", line: "It won its class at Le Mans in 2016.", turbo: true, cyl: vee(6, 60, [1, 4, 2, 5, 3, 6], 0.11), redline: 7000, idle: 850, sound: "v6" },
  v8: { name: "V8 CROSS-PLANE", spec: "8 CYLINDERS · 90° V · 7.0 L (427)", line: "The burble that built muscle cars.", cyl: [1, 8, 4, 3, 6, 5, 7, 2].map((n, k) => ({ x: (Math.floor((n - 1) % 4) - 1.5) * 0.11 + (n > 4 ? 0.025 : -0.025), bank: n > 4 ? 45 : -45, fire: k * 90, exSide: n > 4 ? 1 : -1 })), redline: 6500, idle: 700, sound: "v8" },
  v8f: { name: "V8 FLAT-PLANE", spec: "8 CYLINDERS · 180° CRANK · 5.2 L", line: "Same 8 pistons, a flat crank: it screams.", cyl: vee(8, 90, [1, 5, 4, 8, 3, 7, 2, 6], 0.11), redline: 8250, idle: 750, sound: "v8f" },
  radial9: { aircooled: true, prop: true, blades: 3, turbo: true, name: "RADIAL 9", spec: "9 CYLINDERS · 29.9 L · TURBOCHARGED", line: "Four of these flew every B-17.", cyl: radial(1, 9), stroke: 0.1, bore: 0.09, rod: 0.2, redline: 2500, idle: 600, flywheel: false, sound: "radial9" },
  v10: { name: "V10 · UNEVEN FIRING", spec: "10 CYLINDERS · 90° V · 8.4 L", line: "The Viper's angry, lumpy growl.", cyl: vee(10, 90, [1, 10, 9, 4, 3, 6, 5, 8, 7, 2], 0.1, 720, [90, 54]), redline: 6200, idle: 750, sound: "v10" },
  v12: { prop: true, blades: 4, turbo: true, name: "V12 · SUPERCHARGED", spec: "12 CYLINDERS · 60° V · 27 L", line: "The sound of the P-51 Mustang.", cyl: [1, 7, 5, 11, 3, 9, 6, 12, 2, 8, 4, 10].map((n, k) => ({ x: (((n - 1) % 6) - 2.5) * 0.095 + (n > 6 ? 0.02 : -0.02), bank: n > 6 ? 30 : -30, fire: k * 60, exSide: n > 6 ? 1 : -1 })), redline: 3000, idle: 650, sound: "v12" },
  v16: { name: "V16", spec: "16 CYLINDERS · 45° V · 7.4 L", line: "1930: Cadillac's sixteen-cylinder luxury car.", cyl: vee(16, 45, [1, 4, 9, 12, 3, 16, 11, 8, 15, 14, 7, 6, 13, 10, 5, 2], 0.085), redline: 3400, idle: 500, sound: "v16" },
  radial18: { aircooled: true, prop: true, blades: 3, name: "RADIAL 18 · TWIN ROW", spec: "18 CYLINDERS · 2 ROWS OF 9 · 46 L", line: "Two rows of nine: the F4U Corsair.", cyl: radial(2, 9, 0.11), stroke: 0.1, bore: 0.09, rod: 0.2, redline: 2700, idle: 600, flywheel: false, sound: "radial18" },
  v20: { name: "V20 · 2-STROKE DIESEL", spec: "20 CYLINDERS · 45° V · 3,600 HP", line: "One engine pulls a freight train.", twoStroke: true, cycle: 360, diesel: true, turbo: true, cyl: vee(20, 45, [1, 19, 8, 13, 3, 16, 6, 11, 2, 18, 9, 14, 4, 17, 7, 12, 5, 20, 10, 15], 0.075, 360), redline: 900, idle: 315, sound: "v20" },
  v24: { name: "V24 DIESEL", spec: "24 CYLINDERS · 60° V · 117 L", line: "It hauls 360 tons of rock a load.", diesel: true, turbo: true, cyl: vee(24, 60, [1, 12, 9, 4, 5, 8, 11, 2, 3, 10, 7, 6, 13, 24, 21, 16, 17, 20, 23, 14, 15, 22, 19, 18], 0.065), redline: 1750, idle: 700, sound: "v24" },
  radial28: { aircooled: true, prop: true, blades: 3, turbo: true, name: "RADIAL 28 · 4 ROWS", spec: "28 CYLINDERS · 4 ROWS OF 7 · 71.5 L", line: "Six of them pushed the B-36.", cyl: radial(4, 7, 0.1), stroke: 0.1, bore: 0.09, rod: 0.2, redline: 2700, idle: 600, flywheel: false, sound: "radial28" },
  multibank: { name: "MULTIBANK 30", spec: "30 CYLINDERS · 5 INLINE-6 BANKS · 20.5 L", line: "Five car engines geared together for a tank.",
    cranks: [0, 1, 2, 3, 4].map((b) => ({ y: Math.cos(b * 72 * Math.PI / 180) * 0.15, z: Math.sin(b * 72 * Math.PI / 180) * 0.15 })),
    cyl: [0, 1, 2, 3, 4].flatMap((b) => [1, 5, 3, 6, 2, 4].map((cn, k) => ({ x: (cn - 3.5) * 0.08, crank: b, bank: b * 72, fire: (k * 120 + b * 24) % 720 }))), redline: 2850, idle: 500, sound: "multibank" },
  radial36: { prop: true, blades: 3, name: "RADIAL 36 · 4 ROWS", spec: "36 CYLINDERS · 4 ROWS OF 9 · 127 L", line: "The largest piston aircraft engine ever built.", cyl: radial(4, 9, 0.1), stroke: 0.1, bore: 0.09, rod: 0.2, redline: 2600, idle: 600, flywheel: false, sound: "radial36" },
};
export const ORDER = ["single", "vtwin", "i3", "i4", "i6d", "v6", "v8", "v8f", "radial9", "v10", "v12", "v16", "radial18", "v20", "v24", "radial28", "multibank", "radial36"];
