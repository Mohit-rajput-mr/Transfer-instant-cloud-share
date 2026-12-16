// NAPIER DELTIC — our own 3D model, built from the layout that napier_sound.py SOLVES from the triangle (sync.json "layout"),
// so the picture and the sound share every number: three crankshafts at the corners of a point-down triangle (the bottom one
// turns the other way), a bank of six liners along each side, two opposed pistons per liner meeting in the middle, one pin per
// crank and position carrying an exhaust piston of one bank and the inlet piston of the next (forked + blade rods), ports in the
// liner walls (exhaust ports at one end, inlet ports at the other), an exhaust manifold and an air chest along each bank, the
// engine-driven scavenge blower at the free end, the phasing gears (with idlers) and the output at the drive end.
// Angles: a direction a in the y-z plane is (y = cos a, z = sin a); crank j's pins sit at ψ0 + σ_j·θ.
import { THREE, H } from "./kit/hd.js";
const { V } = H;
const D2R = Math.PI / 180;

export function buildNapier(L) {
  const g = new THREE.Group();
  const R = L.bore / 2, r = L.stroke / 2, l = L.rod, CRN = L.crown, HALF = L.half, PITCH = L.pitch;
  const X = (k) => (k - 3.5) * PITCH, xmin = X(1) - PITCH * 0.7, xmax = X(6) + PITCH * 0.7;
  const C = L.cranks.map((c) => new THREE.Vector2(c.y, c.z));
  const yz = (v2, x = 0) => V(x, v2.x, v2.y);
  const dirA = (a) => new THREE.Vector2(Math.cos(a * D2R), Math.sin(a * D2R));
  // ---- materials (the Engine Lab look: chrome moving parts, glass liners, copper exhaust, blue air)
  const M = {
    chrome: new THREE.MeshPhysicalMaterial({ color: 0xc9ced4, metalness: 1, roughness: 0.22, clearcoat: 0.3 }),
    steel: new THREE.MeshPhysicalMaterial({ color: 0xa9afb6, metalness: 1, roughness: 0.32 }),
    dark: new THREE.MeshPhysicalMaterial({ color: 0x3a3f46, metalness: 0.9, roughness: 0.4 }),
    brass: new THREE.MeshPhysicalMaterial({ color: 0xd2a656, metalness: 1, roughness: 0.25 }),
    copper: new THREE.MeshPhysicalMaterial({ color: 0xb06a3e, metalness: 1, roughness: 0.3, emissive: new THREE.Color(0xff4a10), emissiveIntensity: 0 }),
    black: new THREE.MeshPhysicalMaterial({ color: 0x15171a, roughness: 0.45, clearcoat: 0.5 }),
    ghost: new THREE.MeshStandardMaterial({ color: 0xd8dde3, metalness: 0.95, roughness: 0.25, transparent: true, opacity: 0.45, depthWrite: false }),
  };
  const glass = (tint, a0 = 0.05, a1 = 0.45) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { tint: { value: new THREE.Color(tint) } },
    vertexShader: `varying vec3 vN, vV; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vN = normalize(mat3(modelMatrix) * normal); vV = normalize(cameraPosition - w.xyz); gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `uniform vec3 tint; varying vec3 vN, vV; void main(){ float f = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 2.5); gl_FragColor = vec4(tint * (0.25 + 1.2 * f), ${a0.toFixed(3)} + ${a1.toFixed(3)} * f); }` });
  M.glass = glass(0xbfe6ff); M.case = glass(0x9ccfff, 0.02, 0.3); M.air = glass(0x5bb8ff, 0.06, 0.5); M.gcase = glass(0xffc070, 0.02, 0.32);
  const rodX = (x0, x1, rad, mat, seg = 20) => { const c = new THREE.Mesh(new THREE.CylinderGeometry(rad, rad, x1 - x0, seg), mat); c.rotation.z = Math.PI / 2; c.position.x = (x0 + x1) / 2; return c; };
  const tube = (pts, rad, mat, segs = 32) => new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), segs, rad, 12), mat);
  const along = (obj, from, to) => { const d = to.clone().sub(from); obj.position.copy(from).add(to).multiplyScalar(0.5); obj.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize()); return obj; };
  const gearGeo = (rad, w, teeth) => { const sh = new THREE.Shape(), n = teeth * 2; for (let i = 0; i <= n * 4; i++) { const a = i / (n * 4) * Math.PI * 2, tooth = Math.floor(i / 4) % 2 === 0 ? 1 : 0.9;
      const p = [Math.cos(a) * rad * tooth, Math.sin(a) * rad * tooth]; i ? sh.lineTo(...p) : sh.moveTo(...p); }
    const hole = new THREE.Path(); hole.absarc(0, 0, rad * 0.35, 0, Math.PI * 2, true); sh.holes.push(hole);
    const geo = new THREE.ExtrudeGeometry(sh, { depth: w, bevelEnabled: false, curveSegments: 4 }); geo.translate(0, 0, -w / 2); geo.rotateY(Math.PI / 2); return geo; };   // face in the y-z plane, thickness along x
  // ---- cranks: a main shaft, a throw (two webs + pin) per position, a crankcase tube; each spins about x with its own sense
  const cranks = L.cranks.map((ck, j) => { const cg = new THREE.Group(); cg.position.set(0, ck.y, ck.z); g.add(cg); const spin = new THREE.Group(); cg.add(spin);
    spin.add(rodX(xmin, xmax + PITCH * 0.6, R * 0.34, M.steel));
    const cc = new THREE.Mesh(new THREE.CylinderGeometry(r + R * 0.85, r + R * 0.85, xmax - xmin + R * 0.4, 40, 1, true), M.case); cc.rotation.z = Math.PI / 2; cc.position.x = (xmin + xmax) / 2; cc.renderOrder = 2; cg.add(cc);
    return { cg, spin, sig: ck.sig, j, throws: {}, cc }; });
  for (const pn of L.pins) { const ck = cranks[pn.crank], thr = new THREE.Group(); thr.position.x = X(pn.k); thr.rotation.x = pn.psi0 * D2R; ck.spin.add(thr);
    for (const dx of [-R * 0.95, R * 0.95]) { const w = new THREE.Group(); w.position.x = dx; thr.add(w);
      const plate = new THREE.Mesh(new THREE.BoxGeometry(R * 0.26, r + R * 0.9, R * 1.0), M.steel); plate.position.y = (r - R * 0.45) / 2 + R * 0.0; w.add(plate);
      const cw = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.25, r * 1.25, R * 0.26, 28, 1, false, -Math.PI * 0.75, Math.PI * 0.5), M.steel); cw.rotation.z = Math.PI / 2; w.add(cw); }
    const pin = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.32, R * 0.32, R * 2.2, 20), M.chrome); pin.rotation.z = Math.PI / 2; pin.position.y = r; thr.add(pin);
    ck.throws[pn.k] = thr; }
  // ---- liners, pistons, rods, ports, burn glow and flash per cylinder
  const cyls = L.cyl.map((c) => {
    const E = C[c.ex], I = C[c.inl], mid = E.clone().add(I).multiplyScalar(0.5), u = I.clone().sub(E).normalize(), n = mid.clone().normalize(), x = X(c.k);
    const grp = new THREE.Group(); g.add(grp);
    const frame = new THREE.Group(); frame.position.copy(yz(mid, x)); frame.quaternion.setFromUnitVectors(V(0, 1, 0), V(0, u.x, u.y)); grp.add(frame);   // liner frame: +y = toward the inlet end
    const LL = 0.47; const liner = new THREE.Mesh(new THREE.CylinderGeometry(R * 1.06, R * 1.06, LL, 40, 1, true), M.glass); liner.renderOrder = 3; frame.add(liner);
    for (const yy of [-LL / 2, LL / 2]) { const ring = new THREE.Mesh(new THREE.TorusGeometry(R * 1.08, R * 0.05, 8, 40), M.steel); ring.rotation.x = Math.PI / 2; ring.position.y = yy; frame.add(ring); }
    // ports: a ring of slots in the wall near each end (exhaust: toward the exhaust crank, −y; inlet: +y)
    const P0 = 0.152, P1 = 0.2, ports = {};
    for (const [kind, sg, col] of [["ex", -1, 0xff8a3a], ["in", 1, 0x5bc0ff]]) { const pg = new THREE.Group(); frame.add(pg); ports[kind] = pg;
      const mat = new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.55, depthWrite: false });
      for (let q = 0; q < 12; q++) { const a = q / 12 * Math.PI * 2; const s = new THREE.Mesh(new THREE.BoxGeometry(R * 0.32, (P1 - P0) * 0.85, R * 0.06), mat); s.position.set(Math.sin(a) * R * 1.07, sg * (P0 + P1) / 2, Math.cos(a) * R * 1.07); s.rotation.y = a; pg.add(s); } }
    // the two pistons (exhaust piston from the exhaust crank, inlet piston from the inlet crank), crowns facing the middle
    // sg = −1: the exhaust piston (its crown faces +y, its body runs back toward −y); sg = +1: the inlet piston
    const pist = (sg) => { const p = new THREE.Group(); frame.add(p); const body = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.98, R * 0.98, 0.12, 36), M.chrome); body.position.y = sg * 0.06; p.add(body);
      const crown = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.98, R * 0.98, 0.006, 36), M.steel); p.add(crown); for (const yy of [0.018, 0.03]) { const rg = new THREE.Mesh(new THREE.TorusGeometry(R * 0.985, R * 0.02, 6, 36), M.dark); rg.rotation.x = Math.PI / 2; rg.position.y = sg * yy; p.add(rg); } return p; };
    const pEx = pist(-1), pIn = pist(1);
    const burn = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.97, R * 0.97, 1, 28, 1, true), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xff8a2a).multiplyScalar(1.4), toneMapped: false, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false })); frame.add(burn);
    const flash = new THREE.Mesh(new THREE.SphereGeometry(R * 0.9, 20, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffb060).multiplyScalar(3), toneMapped: false, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false })); flash.scale.y = 0.6; frame.add(flash);
    // an injector in the liner wall at the middle, on the outside of the bank
    const nl = V(0, n.x, n.y); const inj = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.08, R * 0.11, R * 0.7, 10), M.black); along(inj, yz(mid, x).add(nl.clone().multiplyScalar(R * 1.05)), yz(mid, x).add(nl.clone().multiplyScalar(R * 1.75))); grp.add(inj);
    // rods: a forked rod (exhaust piston) and a blade rod (inlet piston) share each pin, side by side along x
    const rodM = (dx) => { const m = new THREE.Group(); const beam = new THREE.Mesh(new THREE.BoxGeometry(R * 0.3, l, R * 0.18), M.steel); beam.position.y = l / 2; m.add(beam);
      const big = new THREE.Mesh(new THREE.TorusGeometry(R * 0.4, R * 0.1, 10, 24), M.steel); big.rotation.y = Math.PI / 2; m.add(big); m.userData.dx = dx; g.add(m); return m; };
    const rEx = rodM(-R * 0.35), rIn = rodM(R * 0.35);
    return { c, name: c.name, k: c.k, fire: c.fire, E, I, mid, u, n, x, grp, frame, liner, ports, pEx, pIn, rEx, rIn, burn, flash, inj, sEx: 0, sIn: 0 };
  });
  // ---- per bank: exhaust manifold (copper) near the exhaust end, air chest (blue glass) near the inlet end, on the outside
  const extras = [], banks = {};
  for (const L0 of ["A", "B", "C"]) { const list = cyls.filter((c) => c.c.bank === L0), c0 = list[0];
    const exP = c0.mid.clone().addScaledVector(c0.u, -0.17).addScaledVector(c0.n, R * 1.9), inP = c0.mid.clone().addScaledVector(c0.u, 0.17).addScaledVector(c0.n, R * 1.9);
    const man = rodX(xmin - PITCH * 0.4, xmax, R * 0.42, M.copper, 24); man.position.y = exP.x; man.position.z = exP.y; g.add(man); extras.push(man);
    const chest = new THREE.Mesh(new THREE.BoxGeometry(xmax - xmin, R * 1.0, R * 1.0), M.air); chest.position.set((xmin + xmax) / 2, inP.x, inP.y); chest.quaternion.setFromUnitVectors(V(0, 1, 0), V(0, c0.n.x, c0.n.y)); chest.renderOrder = 4; g.add(chest); extras.push(chest);
    for (const cy of list) { const a = cy.mid.clone().addScaledVector(cy.u, -0.176).addScaledVector(cy.n, R * 1.05); const st = tube([yz(a, cy.x), yz(a.clone().addScaledVector(cy.n, R * 0.4), cy.x), yz(exP, cy.x)], R * 0.2, M.copper, 12); g.add(st); extras.push(st); cy.exStub = st; }
    // the exhaust leaves the free end and turns up to the roof
    const up = exP.clone().addScaledVector(c0.n, 0.16); const out = tube([V(xmin - PITCH * 0.4, exP.x, exP.y), V(xmin - PITCH * 0.62, exP.x, exP.y), V(xmin - PITCH * 0.7, up.x, up.y)], R * 0.4, M.copper, 20); g.add(out); extras.push(out); banks[L0 + 'out'] = V(xmin - PITCH * 0.7, up.x, up.y);
    banks[L0] = { exP, inP, list }; }
  // ---- the scavenge blower at the free end: a scroll housing round an impeller on the centre line; ducts to the three air chests
  const xb = xmin - PITCH * 1.15, blower = new THREE.Group(); blower.position.x = xb; g.add(blower); extras.push(blower);
  const housing = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.085, 16, 48), M.case); housing.rotation.y = Math.PI / 2; housing.renderOrder = 4; blower.add(housing);
  const eye = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.15, 0.05, 32, 1, true), M.case); eye.rotation.z = Math.PI / 2; eye.position.x = -0.07; blower.add(eye);
  const imp = new THREE.Group(); blower.add(imp);
  for (let q = 0; q < 15; q++) { const v = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.13, 0.006), M.chrome); const a = q / 15 * Math.PI * 2; v.position.set(0, Math.cos(a) * 0.1, Math.sin(a) * 0.1); v.rotation.x = a + 0.35; imp.add(v); }
  imp.add(new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.06, 20), M.chrome).rotateZ(Math.PI / 2));
  const shaftB = rodX(xb, xmax + PITCH * 0.6, R * 0.22, M.chrome); g.add(shaftB); extras.push(shaftB);
  for (const L0 of ["A", "B", "C"]) { const p = banks[L0].inP, d = tube([V(xb, p.x * 0.35, p.y * 0.35), V(xb + 0.02, p.x * 0.85, p.y * 0.85), V(xmin + 0.05, p.x, p.y)], R * 0.36, M.air, 20); d.renderOrder = 4; g.add(d); extras.push(d); }
  // ---- the phasing gears at the drive end: a gear on each crank, the output gear in the middle, one idler to each top crank
  // (they turn the same way as the output), two idlers to the bottom crank (it turns the other way)
  const xg = xmax + PITCH * 0.45, rg = 0.17, ro = 0.2, ri = 0.09, tm = 0.019, gears = [];
  const gearAt = (pos, rad, sign, ratio) => { const m = new THREE.Mesh(gearGeo(rad, 0.05, Math.round(rad / tm)), M.brass); m.position.set(xg, pos.x, pos.y); g.add(m); gears.push({ m, sign, ratio }); extras.push(m); return m; };
  gearAt(new THREE.Vector2(0, 0), ro, 1, rg / ro);                                       // output: turns with the top cranks, slower (ratio rg/ro)
  C.forEach((cp, j) => gearAt(cp, rg, L.cranks[j].sig, 1));
  const rit = (C[0].length() - rg - ro) / 2; for (const j of [0, 1]) gearAt(C[j].clone().multiplyScalar((ro + rit) / C[j].length()), rit, -1, rg / rit);   // in line: touches both
  const bot = C[2], A_ = new THREE.Vector2(-0.26283, -0.12256), B_ = new THREE.Vector2(-0.34008, 0.04002);   // two idlers (solved so each touches its neighbours)
  gearAt(A_, ri, -1, rg / ri); gearAt(B_, ri, 1, rg / ri); void bot;
  const gsh = new THREE.Shape(); C.forEach((cp, j) => { const q = cp.clone().multiplyScalar(1.42); j ? gsh.lineTo(q.x, q.y) : gsh.moveTo(q.x, q.y); }); gsh.closePath();
  const gcg = new THREE.ExtrudeGeometry(gsh, { depth: 0.11, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.02, bevelSegments: 4 }); { const P = gcg.attributes.position; for (let i = 0; i < P.count; i++) { const a = P.getX(i), b = P.getY(i), c = P.getZ(i); P.setXYZ(i, c - 0.055, a, b); } gcg.computeVertexNormals(); }   // shape (y, z), depth along x
  const gc = new THREE.Mesh(gcg, M.gcase); gc.position.x = xg; gc.renderOrder = 4; g.add(gc); extras.push(gc);
  const outS = rodX(xg, xg + 0.25, R * 0.4, M.chrome); g.add(outS); extras.push(outS);
  const gen = rodX(xg + 0.25, xg + 0.55, 0.22, M.black, 40); g.add(gen); extras.push(gen);   // to the main generator
  // ---- update: θ (deg, the forward cranks), load 0..1, heat 0..1
  const pinAngle = (ck, k, th) => (L.pins.find((p) => p.crank === ck && p.k === k).psi0 + L.cranks[ck].sig * th);
  const PINS = {}; for (const p of L.pins) PINS[`${p.crank}|${p.k}`] = p.psi0;
  const sOf = (alpha) => { const a = alpha * D2R; return r * Math.cos(a) + Math.sqrt(l * l - (r * Math.sin(a)) ** 2); };
  for (const ck of cranks) extras.push(ck.cc);
  g.userData = { cyls, cranks, gears, imp, extras, R, r, l, HALF, xmin, xmax, xb, xg, banks, X, C, sOf, pinAngle };
  g.update = (th) => {
    for (const ck of cranks) ck.spin.rotation.x = ck.sig * th * D2R;
    for (const gr of gears) gr.m.rotation.x = gr.sign * gr.ratio * th * D2R;
    imp.rotation.x = 5.4 * th * D2R;
    for (const cy of cyls) {
      for (const [kind, crank, beta, p, rod] of [["ex", cy.c.ex, cy.c.bex, cy.pEx, cy.rEx], ["in", cy.c.inl, cy.c.bin, cy.pIn, cy.rIn]]) {
        const psi = PINS[`${crank}|${cy.k}`] + L.cranks[crank].sig * th, s = sOf(psi - beta), Cc = C[crank];
        const gap = HALF - CRN - s; p.position.y = kind === "ex" ? -gap : gap;               // crown distance from the liner middle
        const pin = Cc.clone().add(dirA(psi).multiplyScalar(r)), pp = Cc.clone().add(dirA(beta).multiplyScalar(s - CRN * 0.0));
        rod.position.set(cy.x + rod.userData.dx, pin.x, pin.y); rod.quaternion.setFromUnitVectors(V(0, 1, 0), V(0, pp.x - pin.x, pp.y - pin.y).normalize());
        if (kind === "ex") cy.sEx = gap; else cy.sIn = gap; }
      const gEx = cy.sEx, gIn = cy.sIn; cy.burn.scale.y = Math.max(0.001, gEx + gIn); cy.burn.position.y = (gIn - gEx) / 2; }
  };
  return g;
}
