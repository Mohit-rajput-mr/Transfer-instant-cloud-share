// NAPIER DELTIC — our own 3D model, built from the layout that napier_sound.py SOLVES from the triangle (sync.json "layout"),
// so the picture and the sound share every number. v2 (owner 2026-12-16): much more detail, close to the real engine; v3: back to
// the Engine Lab look of the Lamborghini / Mustang films (steel, glass liners, see-through castings), with real injectors and
// bolted flanges. Construction (own research): three monobloc cylinder blocks form the sides of a point-down triangle, a
// crankcase at each corner, held together by steel tie-rods; wet liners (O-rings) with exhaust ports at one end and inlet ports at
// the other; two opposed pistons per liner; one crankpin per crank and position carries an exhaust rod of one bank and an inlet
// rod of the next; the bottom crank turns the other way; on the outer side of each bank a camshaft housing (camshaft driven from a
// crank) with six fuel-injection pumps and high-pressure pipes to TWO injectors per cylinder; a water-cooled exhaust manifold along
// each bank; an air chest fed by the engine-driven centrifugal scavenge blower at the free end (driven from the two upper cranks);
// the phasing gears (with idlers) and the output to the generator at the drive end.
// Angles: a direction a in the y-z plane is (y = cos a, z = sin a); crank j's pins sit at ψ0 + σ_j·θ.
import { THREE, H } from "./kit/hd.js";
const { V } = H;
const D2R = Math.PI / 180;
export const HU = { px: { value: 1 }, heat: { value: 0 } };    // shared uniforms: pixel scale for the hatching, exhaust heat 0..1

export function buildNapier(L) {
  const g = new THREE.Group();
  const R = L.bore / 2, r = L.stroke / 2, l = L.rod, CRN = L.crown, HALF = L.half, PITCH = L.pitch;
  const X = (k) => (k - 3.5) * PITCH, xmin = X(1) - PITCH * 0.7, xmax = X(6) + PITCH * 0.7;
  const C = L.cranks.map((c) => new THREE.Vector2(c.y, c.z));
  const yz = (v2, x = 0) => V(x, v2.x, v2.y);
  const dirA = (a) => new THREE.Vector2(Math.cos(a * D2R), Math.sin(a * D2R));
  // ---------------------------------------------------------------- materials: the ENGINE LAB look (owner 2026-12-16 v3: "the same
  // visual as the Lamborghini / Mustang films, with more real detail"): polished steel moving parts, glass liners with fresnel
  // edges, see-through metal castings, brass gears, a copper exhaust that glows with heat
  const VS = `varying vec3 vN, vV; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vN = normalize(mat3(modelMatrix) * normal); vV = normalize(cameraPosition - w.xyz); gl_Position = projectionMatrix * viewMatrix * w; }`;
  const phys = (o) => new THREE.MeshPhysicalMaterial(o);
  const glass = (tint, a0 = 0.05, a1 = 0.45) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { tint: { value: new THREE.Color(tint) } },
    vertexShader: VS, fragmentShader: `uniform vec3 tint; varying vec3 vN, vV; void main(){ float f = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 2.5); gl_FragColor = vec4(tint * (0.25 + 1.2 * f), ${a0.toFixed(3)} + ${a1.toFixed(3)} * f); }` });
  const ghost = (c, o) => phys({ color: c, metalness: 0.9, roughness: 0.3, transparent: true, opacity: o, depthWrite: false, side: THREE.DoubleSide });
  const M = {
    mov: phys({ color: 0xb4bac2, metalness: 0.8, roughness: 0.34 }), mov2: phys({ color: 0xc9ced4, metalness: 1, roughness: 0.22, clearcoat: 0.3 }),
    dark: phys({ color: 0x5a6068, metalness: 0.8, roughness: 0.4 }), gear: phys({ color: 0xd2a656, metalness: 1, roughness: 0.25 }),
    exh: phys({ color: 0xb06a3e, metalness: 1, roughness: 0.3, emissive: new THREE.Color(0xff4a10), emissiveIntensity: 0 }),
    pump: phys({ color: 0x6a7079, metalness: 0.75, roughness: 0.4 }), black: phys({ color: 0x15171a, roughness: 0.45, clearcoat: 0.5 }),
    block: ghost(0xd8dde3, 0.13), case: ghost(0xd8dde3, 0.11), liner: glass(0xbfe6ff), jacket: ghost(0xc88a5a, 0.14), gen: glass(0xc8d2dc, 0.07, 0.5), air: glass(0x9ccfff, 0.04, 0.4), gcase: ghost(0xd2c08a, 0.1),
  };
  M.exh.userData.heat = true;
  const lineM = (c, o) => new THREE.LineBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false });
  const LN = { mov: lineM(0, 0), pist: lineM(0x24282d, 0.9), cas: lineM(0xb9c4d0, 0.22), liner: lineM(0xcfeaff, 0.3), exh: lineM(0, 0), air: lineM(0x9fd8ff, 0.3), gear: lineM(0, 0), fine: lineM(0xcfeaff, 0.12),
    ctr: new THREE.LineDashedMaterial({ color: 0x9fd2ff, transparent: true, opacity: 0, dashSize: 0.03, gapSize: 0.012, depthWrite: false }) };
  const part = (geo, mat, line, thr = 30) => { const m = new THREE.Mesh(geo, mat); m.castShadow = !mat.transparent; if (line && line.opacity > 0) m.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo, thr), line)); if (mat.transparent) m.renderOrder = 3; return m; };
  const ring = (rad, y, line, seg = 48) => { if (!(line.opacity > 0)) return new THREE.Object3D(); const p = []; for (let i = 0; i <= seg; i++) { const a = i / seg * Math.PI * 2; p.push(V(Math.cos(a) * rad, y, Math.sin(a) * rad)); } return new THREE.Line(new THREE.BufferGeometry().setFromPoints(p), line); };   // a circle about local y
  const cylX = (x0, x1, rad, mat, line, seg = 28, thr = 30) => { const c = part(new THREE.CylinderGeometry(rad, rad, x1 - x0, seg), mat, line, thr); c.rotation.z = Math.PI / 2; c.position.x = (x0 + x1) / 2; return c; };
  const tube = (pts, rad, mat, line, segs = 32, rs = 12) => part(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), segs, rad, rs), mat, line, 40);
  const along = (obj, from, to) => { const d = to.clone().sub(from); obj.position.copy(from).add(to).multiplyScalar(0.5); obj.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize()); return obj; };
  const hex = (s, h, mat = M.dark) => part(new THREE.CylinderGeometry(s, s, h, 6), mat, mat.transparent ? LN.cas : null);
  const stick = (rad0, rad1, from, to, mat, line, seg = 14) => along(part(new THREE.CylinderGeometry(rad1, rad0, from.distanceTo(to), seg), mat, line), from, to);
  // a prism: a 2-D outline in the (y, z) plane (with optional holes) extruded along x from x0 to x1
  const prismYZ = (pts, x0, x1, mat, line, holes = [], thr = 30) => { const sh = new THREE.Shape(pts); for (const hp of holes) sh.holes.push(new THREE.Path(hp));
    const geo = new THREE.ExtrudeGeometry(sh, { depth: x1 - x0, bevelEnabled: false, curveSegments: 24 }); const P = geo.attributes.position;
    for (let i = 0; i < P.count; i++) { const a = P.getX(i), b = P.getY(i), c = P.getZ(i); P.setXYZ(i, c + x0, a, b); } geo.computeVertexNormals(); return part(geo, mat, line, thr); };
  const circ = (cx, cy, rad, n = 32) => Array.from({ length: n }, (_, i) => new THREE.Vector2(cx + Math.cos(i / n * Math.PI * 2) * rad, cy + Math.sin(i / n * Math.PI * 2) * rad));
  const hull = (pts) => { const p = pts.slice().sort((a, b) => a.x - b.x || a.y - b.y), cr = (o, a, b) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x), lo = [], up = [];
    for (const q of p) { while (lo.length > 1 && cr(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop(); lo.push(q); }
    for (const q of p.slice().reverse()) { while (up.length > 1 && cr(up[up.length - 2], up[up.length - 1], q) <= 0) up.pop(); up.push(q); } return lo.slice(0, -1).concat(up.slice(0, -1)); };
  const centre = (a, b) => { if (!(LN.ctr.opacity > 0)) return new THREE.Object3D(); const ln = new THREE.Line(new THREE.BufferGeometry().setFromPoints([a, b]), LN.ctr); ln.computeLineDistances(); return ln; };   // dash centre line
  // spur gear outline: trapezoid teeth on one circular pitch (so meshing gears look right), hub bore, lightening holes on big gears
  const gearGeo = (rad, w) => { const N = Math.max(12, Math.round(2 * Math.PI * rad / 0.028)), s = 2 * Math.PI / N, rr = rad - 0.007, rt = rad + 0.0055, P2 = [];
    for (let i = 0; i < N; i++) { const a = i * s; for (const [rq, f] of [[rr, -0.27], [rt, -0.12], [rt, 0.12], [rr, 0.27]]) P2.push(new THREE.Vector2(Math.cos(a + f * s) * rq, Math.sin(a + f * s) * rq)); }
    const sh = new THREE.Shape(P2); sh.holes.push(new THREE.Path(circ(0, 0, Math.min(0.03, rad * 0.25), 24).reverse()));
    if (rad > 0.12) for (let q = 0; q < 6; q++) { const a = q / 6 * Math.PI * 2; sh.holes.push(new THREE.Path(circ(Math.cos(a) * rad * 0.58, Math.sin(a) * rad * 0.58, rad * 0.17, 20).reverse())); }
    const geo = new THREE.ExtrudeGeometry(sh, { depth: w, bevelEnabled: false, curveSegments: 6 }); geo.translate(0, 0, -w / 2); geo.rotateY(Math.PI / 2); return geo; };   // face in the y-z plane
  // the pistons: the brightest parts on screen (owner: "piston and its hotness should be visible better than the rest") —
  // a light matte fill, white edges, and a heat glow strongest at the crown, driven per cylinder (hot 0..1) by the story
  const pistonMat = (hot) => { const m = phys({ color: 0xc9ced4, metalness: 1, roughness: 0.22, clearcoat: 0.3, emissive: new THREE.Color(0xff5a14), emissiveIntensity: 1 });
    m.onBeforeCompile = (sh) => { sh.uniforms.hot = hot;
      sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying float vC;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvC = 1.0 - clamp(abs(position.y) / 0.12, 0.0, 1.0);");
      sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying float vC; uniform float hot;").replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance *= hot * (0.15 + 1.6 * vC * vC);"); };
    m.customProgramCacheKey = () => "deltic-piston"; return m; };
  const extras = [];
  const ex = (o) => { extras.push(o); g.add(o); return o; };
  // ---------------------------------------------------------------- the three crankshafts: journals, shaped webs with counterweights, pins
  const WEB = R * 0.95, WT = 0.028, rp = R * 0.55, rm = R * 0.6, rc = r * 1.12;
  const webShape = () => { const a0 = 215 * D2R, a1 = 325 * D2R, sh = new THREE.Shape(); sh.moveTo(rp, r); sh.absarc(0, r, rp, 0, Math.PI, false); sh.lineTo(Math.cos(a0) * rc, Math.sin(a0) * rc); sh.absarc(0, 0, rc, a0, a1, false); sh.lineTo(rp, r); return sh; };
  const webGeo = new THREE.ExtrudeGeometry(webShape(), { depth: WT, bevelEnabled: false, curveSegments: 18 }); webGeo.translate(0, 0, -WT / 2); webGeo.rotateY(Math.PI / 2);
  const cranks = L.cranks.map((ck, j) => { const cg = new THREE.Group(); cg.position.set(0, ck.y, ck.z); g.add(cg); const spin = new THREE.Group(); cg.add(spin);
    const ends = [xmin - 0.06]; for (let k = 1; k <= 6; k++) ends.push(X(k) - WEB - WT / 2, X(k) + WEB + WT / 2); ends.push(xmax + PITCH * 0.62);
    const journals = []; for (let q = 0; q < ends.length; q += 2) { const jn = cylX(ends[q], ends[q + 1], rm, M.mov, LN.mov, 24); spin.add(jn); journals.push(jn); }   // main journals: journals[q] sits between throws q and q+1
    const cl = centre(V(xmin - 0.25, ck.y, ck.z), V(xmax + 0.5, ck.y, ck.z)); g.add(cl);
    return { cg, spin, sig: ck.sig, j, throws: {}, cl, journals }; });
  for (const pn of L.pins) { const ck = cranks[pn.crank], thr = new THREE.Group(); thr.position.x = X(pn.k); thr.rotation.x = pn.psi0 * D2R; ck.spin.add(thr);
    for (const dx of [-WEB, WEB]) { const w = part(webGeo, M.mov, LN.mov, 25); w.position.x = dx; thr.add(w); }
    const pin = cylX(-WEB, WEB, R * 0.32, M.mov2, LN.mov, 20); pin.position.y = r; thr.add(pin);
    ck.throws[pn.k] = thr; }
  // ---------------------------------------------------------------- per cylinder: wet liner, ports, two pistons, two rods, two injectors
  const LL = 0.54, P0 = 0.152, P1 = 0.2;
  const pistGeo = (sg) => new THREE.LatheGeometry([[0, 0.014], [R * 0.3, 0.012], [R * 0.55, 0.004], [R * 0.62, 0], [R * 0.95, 0], [R * 0.98, 0.004], [R * 0.98, 0.12], [R * 0.88, 0.12], [R * 0.88, 0.03], [0, 0.03]].map(([a, b]) => new THREE.Vector2(a, sg * b)), 40);
  const PG = { "-1": pistGeo(-1), "1": pistGeo(1) };
  const rodGeo = (() => { const sh = new THREE.CylinderGeometry(R * 0.2, R * 0.3, l - R * 0.85, 4, 1); sh.rotateY(Math.PI / 4); sh.scale(0.55, 1, 1); sh.translate(0, R * 0.5 + (l - R * 0.85) / 2, 0); return sh; })();
  const annX = (ro, ri, w) => { const sh = new THREE.Shape(circ(0, 0, ro, 28)); sh.holes.push(new THREE.Path(circ(0, 0, ri, 20).reverse())); const geo = new THREE.ExtrudeGeometry(sh, { depth: w, bevelEnabled: false, curveSegments: 12 }); geo.translate(0, 0, -w / 2); geo.rotateY(Math.PI / 2); return geo; };
  const bigEnd = annX(R * 0.52, R * 0.33, R * 0.42), smallEnd = annX(R * 0.3, R * 0.2, R * 0.42);
  const cyls = L.cyl.map((c) => {
    const E = C[c.ex], I = C[c.inl], mid = E.clone().add(I).multiplyScalar(0.5), u = I.clone().sub(E).normalize(), n = mid.clone().normalize(), x = X(c.k);
    const grp = new THREE.Group(); g.add(grp);
    const frame = new THREE.Group(); frame.position.copy(yz(mid, x)); frame.quaternion.setFromUnitVectors(V(0, 1, 0), V(0, u.x, u.y)); grp.add(frame);   // liner frame: +y = toward the inlet end, x = engine x
    const liner = part(new THREE.CylinderGeometry(R * 1.06, R * 1.06, LL, 48, 1, true), M.liner, LN.liner); liner.renderOrder = 3; frame.add(liner);
    for (const yy of [-LL / 2, LL / 2]) { frame.add(ring(R * 1.06, yy, LN.liner)); frame.add(ring(R * 1.22, yy * 0.985, LN.liner)); frame.add(ring(R * 1.22, yy * 0.95, LN.liner)); }   // flanges
    for (const yy of [-0.24, -0.215, -0.12, -0.1, 0.1, 0.12, 0.215, 0.24]) frame.add(ring(R * 1.1, yy, LN.fine));                                                                  // O-ring grooves
    // ports: a ring of slots near each end (exhaust −y, straight; inlet +y, cut at an angle so the air swirls)
    const ports = {};
    for (const [kind, sg, col] of [["ex", -1, 0xff8a3a], ["in", 1, 0x6fd6ff]]) { const pg = new THREE.Group(); frame.add(pg); ports[kind] = pg;
      const mat = new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.6, depthWrite: false, side: THREE.DoubleSide }), lm = lineM(col, 0.95);
      for (let q = 0; q < 14; q++) { const a = q / 14 * Math.PI * 2, s = part(new THREE.PlaneGeometry(R * 0.3, (P1 - P0) * 0.9), mat, lm); s.renderOrder = 4;
        s.position.set(Math.sin(a) * R * 1.065, sg * (P0 + P1) / 2, Math.cos(a) * R * 1.065); s.rotation.set(0, a, kind === "in" ? 0.42 : 0); pg.add(s); } }
    // the pistons: crown with a combustion bowl, ring lands, skirt, gudgeon pin (crowns face the middle)
    const hot = { value: 0 }, pm = pistonMat(hot);
    const pist = (sg) => { const p = new THREE.Group(); frame.add(p); p.add(part(PG[sg], pm, LN.pist, 40));
      for (const yy of [0.01, 0.019, 0.028, 0.037, 0.105]) p.add(ring(R * 0.99, sg * yy, LN.pist, 40));
      const gp = cylX(-R * 0.85, R * 0.85, R * 0.2, M.mov2, LN.mov, 16); gp.position.y = sg * CRN; p.add(gp); return p; };
    const pEx = pist(-1), pIn = pist(1);
    const burn = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.97, R * 0.97, 1, 28, 1, true), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xff8a2a).multiplyScalar(1.4), toneMapped: false, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false })); frame.add(burn);
    const flash = new THREE.Mesh(new THREE.SphereGeometry(R * 0.9, 20, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffb060).multiplyScalar(3), toneMapped: false, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false })); flash.scale.y = 0.6; frame.add(flash);
    // two injectors at the middle of the liner, on the outer side, ±35° about the liner axis (frame z toward the bank's outside)
    const nl = V(0, n.x, n.y), zs = Math.sign(V(0, 0, 1).applyQuaternion(frame.quaternion).dot(nl)) || 1, inj = new THREE.Group(); frame.add(inj); const injDirs = [];
    for (const s of [-1, 1]) { const a = s * 35 * D2R, d = V(Math.sin(a), 0, zs * Math.cos(a)); injDirs.push(d);
      // a real injector, outside in: nozzle tip, nozzle cap nut, body held by a clamp on two studs, leak-off banjo, union nut for the pipe
      const pd = (k, up = 0) => d.clone().multiplyScalar(R * k).add(V(0, up, 0));
      inj.add(stick(R * 0.03, R * 0.065, pd(0.98), pd(1.12), M.mov2, null, 10));
      const nn = hex(R * 0.125, R * 0.15, M.mov2); along(nn, pd(1.1), pd(1.25)); inj.add(nn);
      inj.add(stick(R * 0.1, R * 0.11, pd(1.25), pd(1.8), M.pump, null, 18));
      const cl = part(new THREE.BoxGeometry(R * 0.2, R * 0.07, R * 0.62), M.dark, null); cl.position.copy(pd(1.42)); cl.quaternion.setFromUnitVectors(V(0, 1, 0), d); inj.add(cl);
      for (const sy of [-1, 1]) { inj.add(stick(R * 0.026, R * 0.026, pd(1.18, sy * R * 0.24), pd(1.52, sy * R * 0.24), M.mov2, null, 8)); const sn = hex(R * 0.05, R * 0.05, M.mov2); along(sn, pd(1.46, sy * R * 0.24), pd(1.51, sy * R * 0.24)); inj.add(sn); }
      const bj = part(new THREE.TorusGeometry(R * 0.11, R * 0.035, 8, 20), M.mov2, null); bj.position.copy(pd(1.66)); bj.quaternion.setFromUnitVectors(V(0, 0, 1), d); inj.add(bj);
      const un = hex(R * 0.095, R * 0.13, M.mov2); along(un, pd(1.8), pd(1.93)); inj.add(un);
      inj.add(stick(R * 0.05, R * 0.06, pd(1.93), pd(2.06), M.mov2, null, 10)); }
    // rods: I-section shank, split big end with two cap bolts, small-end eye; the exhaust rod and the inlet rod share the pin side by side
    const rodM = (dx) => { const m = new THREE.Group(); m.add(part(rodGeo, M.mov, LN.mov, 20)); m.add(part(bigEnd, M.mov, LN.mov, 30)); const se = part(smallEnd, M.mov, LN.mov, 30); se.position.y = l; m.add(se);
      for (const zz of [-R * 0.62, R * 0.62]) { const b = part(new THREE.CylinderGeometry(R * 0.07, R * 0.07, R * 1.0, 8), M.mov2, LN.mov); b.position.set(0, 0, zz); m.add(b); }
      m.add(new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(R * 0.44, R * 0.02, R * 1.4)), LN.mov));   // cap joint
      m.userData.dx = dx; g.add(m); return m; };
    const rEx = rodM(-R * 0.35), rIn = rodM(R * 0.35);
    return { c, name: c.name, k: c.k, fire: c.fire, E, I, mid, u, n, x, grp, frame, liner, ports, pEx, pIn, rEx, rIn, burn, flash, inj, injDirs, hot, dress: [], sEx: 0, sIn: 0 };
  });
  // ---------------------------------------------------------------- per bank: block, tie-rods, camshaft housing + pumps + pipes, exhaust, air chest
  const BU = 0.25, BN = R * 1.45, banks = {}, cams = [];
  for (const L0 of ["A", "B", "C"]) { const list = cyls.filter((c) => c.c.bank === L0), c0 = list[0], u = c0.u, n = c0.n, mid = c0.mid, outN = V(0, n.x, n.y);
    const at = (uu, nn) => mid.clone().addScaledVector(u, uu).addScaledVector(n, nn), P = (uu, nn, x) => yz(at(uu, nn), x);
    ex(prismYZ([at(-BU, -BN), at(BU, -BN), at(BU, BN), at(-BU, BN)], xmin, xmax, M.block, LN.cas));                                         // the monobloc
    for (let k = 0; k <= 6; k++) { const xx = k === 0 ? xmin + 0.01 : k === 6 ? xmax - 0.01 : (X(k) + X(k + 1)) / 2;
      if (k > 0 && k < 6) ex(prismYZ([at(-BU * 0.92, BN), at(BU * 0.92, BN), at(BU * 0.92, BN + R * 0.22), at(-BU * 0.92, BN + R * 0.22)], xx - 0.006, xx + 0.006, M.block, LN.cas));   // ribs
      for (const nn of [-BN * 0.86, BN * 0.86]) { ex(stick(R * 0.07, R * 0.07, P(-0.36, nn, xx), P(0.36, nn, xx), M.dark, LN.fine, 8));                          // steel tie-rods through blocks and crankcases
        for (const uu of [-0.36, 0.36]) { const nut = hex(R * 0.16, R * 0.14); along(nut, P(uu * 0.985, nn, xx), P(uu * 1.02, nn, xx)); ex(nut); } } }
    // camshaft housing on the outer side, camshaft with six lobes, six injection pumps, the fuel rack, high-pressure pipes
    const cu = 0.035, cn = BN + R * 0.62, hc = at(cu, cn);
    ex(prismYZ(circ(hc.x, hc.y, R * 0.55, 28), xmin + 0.02, xmax - 0.02, M.case, LN.cas, [], 25));
    const cam = new THREE.Group(); cam.position.copy(yz(hc, 0)); cam.add(cylX(xmin + 0.03, xmax + 0.05, R * 0.16, M.mov, LN.mov, 12));
    for (const cy of list) { const lobe = prismYZ(circ(0, 0, R * 0.3, 24).map((q, i) => q.multiplyScalar(1 + 0.4 * Math.max(0, Math.cos(i / 24 * Math.PI * 2)) ** 3)), cy.x - 0.012, cy.x + 0.012, M.mov, LN.mov, [], 25);
      lobe.rotation.x = cy.fire * D2R; cam.add(lobe); }
    ex(cam); cams.push({ cam, crank: c0.c.ex });
    for (const cy of list) { const base = yz(at(cu, cn + R * 0.5), cy.x), top = base.clone().addScaledVector(outN, R * 1.1);
      ex(stick(R * 0.28, R * 0.24, base, top, M.pump, LN.mov, 14));
      const dv = hex(R * 0.14, R * 0.3, M.pump); along(dv, top, top.clone().addScaledVector(outN, R * 0.3)); ex(dv);
      const fl = part(new THREE.BoxGeometry(R * 0.75, R * 0.08, R * 0.75), M.pump, LN.mov); fl.position.copy(base); fl.quaternion.setFromUnitVectors(V(0, 1, 0), outN); ex(fl);
      // high-pressure pipes to the cylinder's two injectors
      const pt = top.clone().addScaledVector(outN, R * 0.3);
      for (const d of cy.injDirs) { const q = d.clone().multiplyScalar(R * 2.06).applyQuaternion(cy.frame.quaternion).add(cy.frame.position), mid2 = pt.clone().lerp(q, 0.5).addScaledVector(outN, R * 0.5);
        const hp = tube([pt, mid2, q], R * 0.04, M.pump, null, 16, 6); hp.add(new THREE.LineSegments(new THREE.EdgesGeometry(hp.geometry, 60), LN.fine)); g.add(hp); cy.dress.push(hp); } }
    { const rk = yz(at(cu + R * 0.42, cn + R * 1.0), 0), rack = cylX(xmin + 0.05, xmax - 0.05, R * 0.05, M.dark, LN.fine, 8); rack.position.y = rk.y; rack.position.z = rk.z; ex(rack); }
    // water-cooled exhaust manifold near the exhaust end: hot inner pipe inside a see-through water jacket, a branch from each cylinder
    const exP = at(-0.17, BN + R * 0.75);
    for (const [rad, mat, seg] of [[R * 0.36, M.exh, 24], [R * 0.52, M.jacket, 28]]) { const p = cylX(xmin + 0.03, xmax - 0.03, rad, mat, LN.exh, seg); p.position.y = exP.x; p.position.z = exP.y; ex(p); }
    for (const xx of [xmin + 0.03, xmax - 0.03]) { const f = cylX(xx - 0.008, xx + 0.008, R * 0.62, M.exh, LN.exh, 24); f.position.y = exP.x; f.position.z = exP.y; ex(f); }
    for (const cy of list) { const a = at(-0.176, R * 1.1), b = at(-0.176, BN); const st = tube([yz(a, cy.x), yz(b, cy.x), yz(exP, cy.x)], R * 0.2, M.exh, LN.exh, 10, 10); g.add(st); cy.exStub = st;
      const fl = part(new THREE.CylinderGeometry(R * 0.34, R * 0.34, 0.008, 16), M.exh, LN.exh); fl.position.copy(yz(b, cy.x)); fl.quaternion.setFromUnitVectors(V(0, 1, 0), outN); g.add(fl); cy.dress.push(fl);
      const e1 = V(1, 0, 0), e2 = outN.clone().cross(e1).normalize();   // four flange bolts round each exhaust branch
      for (let q = 0; q < 4; q++) { const aq = (q + 0.5) * Math.PI / 2, bp = yz(b, cy.x).addScaledVector(e1, Math.cos(aq) * R * 0.27).addScaledVector(e2, Math.sin(aq) * R * 0.27), bh = hex(R * 0.05, R * 0.045, M.mov2); along(bh, bp, bp.clone().addScaledVector(outN, R * 0.06)); g.add(bh); cy.dress.push(bh); } }
    // the outlet: from the middle of the manifold, out through the side of the engine
    const o0 = yz(exP, 0), o1 = o0.clone().addScaledVector(outN, 0.16);
    ex(stick(R * 0.4, R * 0.34, o0, o1, M.exh, LN.exh, 24));
    const lip = part(new THREE.TorusGeometry(R * 0.42, R * 0.05, 8, 28), M.exh, LN.exh); lip.position.copy(o1); lip.quaternion.setFromUnitVectors(V(0, 0, 1), outN); ex(lip);
    banks[L0 + "out"] = o1.clone();
    // the air chest along the inlet end, fed from the blower
    const inP = at(0.17, BN + R * 0.55);
    ex(prismYZ([at(0.1, BN), at(0.24, BN), at(0.24, BN + R * 0.95), at(0.1, BN + R * 0.95)], xmin - 0.01, xmax, M.air, LN.air));
    banks[L0] = { exP, inP, list, u, n, mid }; }
  // ---------------------------------------------------------------- crankcases at the corners (they hold the cranks and close the triangle)
  for (const ck of cranks) { const Cc = C[ck.j], pts = circ(Cc.x, Cc.y, r + R * 0.95, 40);
    for (const L0 of ["A", "B", "C"]) { const bk = banks[L0], c0 = bk.list[0], end = c0.c.ex === ck.j ? -1 : c0.c.inl === ck.j ? 1 : 0; if (!end) continue;
      for (const nn of [-BN, BN]) pts.push(bk.mid.clone().addScaledVector(bk.u, end * (BU - 0.01)).addScaledVector(bk.n, nn)); }
    const cc = prismYZ(hull(pts), xmin - 0.05, xmax + 0.05, M.case, LN.cas, [], 20); ex(cc); ck.cc = cc;
    for (let k = 0; k <= 6; k++) { const xx = k === 0 ? xmin - 0.035 : k === 6 ? xmax + 0.035 : (X(k) + X(k + 1)) / 2;                     // main bearing bulkheads + caps
      ex(prismYZ(circ(Cc.x, Cc.y, r + R * 0.75, 36), xx - 0.008, xx + 0.008, M.case, LN.fine, [circ(Cc.x, Cc.y, rm * 1.05, 20).reverse()], 20));
      const cap = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(0.018, rm * 2.6, rm * 2.6)), LN.fine); cap.position.set(xx, Cc.x, Cc.y); ex(cap); } }
  // ---------------------------------------------------------------- free end: blower drive (gears from the two upper cranks), centrifugal blower, air ducts
  const gears = [];
  const gearAt = (x, pos, rad, sign, ratio, w = 0.05) => { const m = part(gearGeo(rad, w), M.gear, LN.gear, 20); m.position.set(x, pos.x, pos.y); ex(m); gears.push({ m, sign, ratio }); return m; };
  const BC = C[0].clone().add(C[1]).multiplyScalar(0.5), xbg = xmin - 0.12, rbg = 0.2, rbc = BC.distanceTo(C[0]) - rbg;
  gearAt(xbg, C[0], rbg, L.cranks[0].sig, 1, 0.04); gearAt(xbg, C[1], rbg, L.cranks[1].sig, 1, 0.04); gearAt(xbg, BC, rbc, -1, rbg / rbc, 0.04);
  ex(prismYZ(hull([...circ(C[0].x, C[0].y, rbg + 0.04, 24), ...circ(C[1].x, C[1].y, rbg + 0.04, 24), ...circ(BC.x, BC.y, rbc + 0.04, 32)]), xbg - 0.05, xbg + 0.05, M.gcase, LN.cas, [], 20));
  const xb = xbg - 0.2, blower = new THREE.Group(); blower.position.set(xb, BC.x, BC.y); ex(blower);
  { const sp = []; for (let i = 0; i <= 64; i++) { const a = i / 64 * Math.PI * 2 * 0.92, rv = 0.15 + 0.06 * i / 64; sp.push(V(0, Math.cos(a) * rv, Math.sin(a) * rv)); }   // the volute (scroll)
    blower.add(tube(sp, 0.045, M.case, LN.cas, 64, 14));
    for (const y of [-0.03, 0.03]) { const rg = ring(0.215, y, LN.cas, 64); rg.rotation.z = Math.PI / 2; blower.add(rg); }
    const bell = part(new THREE.LatheGeometry([[0.12, -0.16], [0.085, -0.1], [0.075, -0.04], [0.08, 0]].map(([a, b]) => new THREE.Vector2(a, b)), 40), M.case, LN.cas, 20); bell.rotation.z = -Math.PI / 2; blower.add(bell); }
  const imp = new THREE.Group(); blower.add(imp);
  imp.add(part(new THREE.CylinderGeometry(0.14, 0.14, 0.006, 40), M.mov2, LN.mov).rotateZ(Math.PI / 2).translateY(0.022));
  imp.add(part(new THREE.CylinderGeometry(0.035, 0.035, 0.06, 20), M.mov, LN.mov).rotateZ(Math.PI / 2));
  for (let q = 0; q < 15; q++) { const v = part(new THREE.BoxGeometry(0.04, 0.09, 0.004), M.mov, LN.mov); const a = q / 15 * Math.PI * 2; v.position.set(0, Math.cos(a) * 0.085, Math.sin(a) * 0.085); v.rotation.x = -a + 0.5; imp.add(v); }
  ex(stick(R * 0.22, R * 0.22, V(xb, BC.x, BC.y), V(xbg, BC.x, BC.y), M.mov, LN.mov, 12));
  // the blower's outlet drops to a distribution box on the centre line; a duct to each bank's air chest
  const dbx = V(xb + 0.06, 0, 0);
  ex(tube([V(xb, BC.x - 0.21, BC.y), V(xb + 0.02, BC.x * 0.45, 0), dbx], R * 0.45, M.air, LN.air, 24, 14));
  ex(part(new THREE.BoxGeometry(0.09, 0.12, 0.12), M.air, LN.air)).position.copy(dbx);
  for (const L0 of ["A", "B", "C"]) { const bk = banks[L0], p = bk.mid.clone().addScaledVector(bk.u, 0.17).addScaledVector(bk.n, BN + R * 0.5);
    ex(tube([dbx, V(xb + 0.08, p.x * 0.55, p.y * 0.55), V(xmin - 0.07, p.x, p.y), V(xmin + 0.01, p.x, p.y)], R * 0.3, M.air, LN.air, 24, 12)); }
  // ---------------------------------------------------------------- drive end: phasing gears (output in the middle, idlers), gear case, output to the generator
  const xg = xmax + PITCH * 0.45, rg = 0.17, ro = 0.2, ri = 0.09;
  const og = gearAt(xg, new THREE.Vector2(0, 0), ro, 1, rg / ro);                       // output: turns with the top cranks, slower (ratio rg/ro)
  C.forEach((cp, j) => gearAt(xg, cp, rg, L.cranks[j].sig, 1));
  const rit = (C[0].length() - rg - ro) / 2; for (const j of [0, 1]) gearAt(xg, C[j].clone().multiplyScalar((ro + rit) / C[j].length()), rit, -1, rg / rit);   // in line: touches both
  const A_ = new THREE.Vector2(-0.26283, -0.12256), B_ = new THREE.Vector2(-0.34008, 0.04002);   // two idlers to the bottom crank (solved so each touches its neighbours)
  gearAt(xg, A_, ri, -1, rg / ri); gearAt(xg, B_, ri, 1, rg / ri);
  { const pts = []; C.forEach((cp) => pts.push(...circ(cp.x, cp.y, rg + 0.05, 24))); ex(prismYZ(hull(pts), xg - 0.055, xg + 0.055, M.gcase, LN.cas, [], 20)); }
  ex(cylX(xg, xg + 0.22, R * 0.4, M.mov, LN.mov, 20));
  ex(cylX(xg + 0.2, xg + 0.23, 0.1, M.mov2, LN.mov, 32));                                // coupling flange
  for (let q = 0; q < 8; q++) { const a = q / 8 * Math.PI * 2, b = hex(0.009, 0.04); b.rotation.z = Math.PI / 2; b.position.set(xg + 0.215, Math.cos(a) * 0.08, Math.sin(a) * 0.08); ex(b); }
  ex(cylX(xg + 0.25, xg + 0.6, 0.24, M.gen, LN.cas, 36, 8));                             // the main generator (outline)
  ex(cylX(xg + 0.25, xg + 0.6, 0.2, M.dark, LN.fine, 24));
  for (const ck of cranks) extras.push(ck.cl);
  // ---------------------------------------------------------------- update: θ (deg, the forward cranks)
  const pinAngle = (ck, k, th) => (L.pins.find((p) => p.crank === ck && p.k === k).psi0 + L.cranks[ck].sig * th);
  const PINS = {}; for (const p of L.pins) PINS[`${p.crank}|${p.k}`] = p.psi0;
  const sOf = (alpha) => { const a = alpha * D2R; return r * Math.cos(a) + Math.sqrt(l * l - (r * Math.sin(a)) ** 2); };
  g.userData = { M, cyls, cranks, gears, og, imp, extras, R, r, l, HALF, xmin, xmax, xb, xg, banks, X, C, sOf, pinAngle };
  g.update = (th) => {
    for (const ck of cranks) ck.spin.rotation.x = ck.sig * th * D2R;
    for (const gr of gears) gr.m.rotation.x = gr.sign * gr.ratio * th * D2R;
    for (const cm of cams) cm.cam.rotation.x = L.cranks[cm.crank].sig * th * D2R;
    imp.rotation.x = 5.4 * th * D2R;
    for (const cy of cyls) {
      for (const [kind, crank, beta, p, rod] of [["ex", cy.c.ex, cy.c.bex, cy.pEx, cy.rEx], ["in", cy.c.inl, cy.c.bin, cy.pIn, cy.rIn]]) {
        const psi = PINS[`${crank}|${cy.k}`] + L.cranks[crank].sig * th, s = sOf(psi - beta), Cc = C[crank];
        const gap = HALF - CRN - s; p.position.y = kind === "ex" ? -gap : gap;               // crown distance from the liner middle
        const pin = Cc.clone().add(dirA(psi).multiplyScalar(r)), pp = Cc.clone().add(dirA(beta).multiplyScalar(s));
        rod.position.set(cy.x + rod.userData.dx, pin.x, pin.y); rod.quaternion.setFromUnitVectors(V(0, 1, 0), V(0, pp.x - pin.x, pp.y - pin.y).normalize());
        if (kind === "ex") cy.sEx = gap; else cy.sIn = gap; }
      const gEx = cy.sEx, gIn = cy.sIn; cy.burn.scale.y = Math.max(0.001, gEx + gIn); cy.burn.position.y = (gIn - gEx) / 2; }
  };
  return g;
}
