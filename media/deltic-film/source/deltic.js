// NAPIER DELTIC 18 — built from the real layout, every part driven by one engine angle θ (deg).
// Three crankshafts at the corners of a point-down triangle (engine axis = x), a bank of 6 liners along each side, two opposed
// pistons per liner. Each crankpin carries TWO rods (fork + blade): the exhaust piston of one bank and the inlet piston of the
// next. That shared pin fixes the phasing: with the exhaust piston leading by 20°, the firings come out every 20° (18 per turn)
// only if two cranks turn one way and the third (bottom) the other — solved below from the geometry, not asserted.
// Real proportions: bore 130 mm (5.125 in), stroke 184 mm (7.25 in) per piston, rod 400 mm.
import { THREE, H } from "./kit/hd.js";
const { V, clamp } = H;
const D2R = Math.PI / 180;
export const G = { r: 0.092, l: 0.40, hC: 0.075, gap: 0.010, R: 0.065, pitch: 0.225, lead: 20 };
G.half = G.r + G.l + G.hC + G.gap;              // crank axis → liner mid
G.D = 2 * G.half;                                 // crank-to-crank distance
G.Rt = G.D / Math.sqrt(3);                        // crank axis → triangle centre
G.bdc = G.gap + 2 * G.r;                          // crown distance from liner mid at outer dead centre
G.portA = G.bdc - 0.040;                          // ports start to uncover here
G.linerHalf = 0.30;
export const NST = 6, NB = 3;
const ST = [...Array(NST).keys()].map((k) => (k - 2.5) * G.pitch);
// crank axes in the (z, y) end view: 0 top-left, 1 top-right, 2 bottom
const P = [[-G.D / 2, G.Rt / 2], [G.D / 2, G.Rt / 2], [0, -G.Rt]];
const ang2 = (v) => Math.atan2(v[1], v[0]);
const sub2 = (a, b) => [a[0] - b[0], a[1] - b[1]], nrm2 = (v) => { const l = Math.hypot(v[0], v[1]); return [v[0] / l, v[1] / l]; };
const wrap = (a) => ((a % 360) + 540) % 360 - 180;
// firing angle of bank b, station k (θ, deg): bank 0 stations spaced 60°, banks 1 / 2 at −40° / +40° (from the shared-pin solve)
const PERM = [0, 4, 2, 5, 1, 3];
export const FIRE = [0, 1, 2].map((b) => PERM.map((p) => ((p * 60 + [0, -40, 40][b]) % 360 + 360) % 360));
// per crank c: u_e → its bank c (exhaust end), u_i → bank c−1 (inlet end)
const CR = [0, 1, 2].map((c) => { const ue = nrm2(sub2(P[(c + 1) % 3], P[c])), ui = nrm2(sub2(P[(c + 2) % 3], P[c]));
  const sgn = wrap((ang2(ui) - ang2(ue)) / D2R); return { c, p: P[c], ue, ui, sgn }; });
for (const cr of CR) { const dTh = wrap(FIRE[(cr.c + 2) % 3][0] + G.lead / 2 - (FIRE[cr.c][0] - G.lead / 2)); cr.dir = Math.sign(cr.sgn) * Math.sign(dTh);
  for (let k = 0; k < NST; k++) { const d2 = wrap(FIRE[(cr.c + 2) % 3][k] + G.lead / 2 - (FIRE[cr.c][k] - G.lead / 2)); if (Math.abs(wrap(cr.dir * d2 - cr.sgn)) > 1e-6) throw new Error("Deltic phasing inconsistent"); } }
export const DIRS = CR.map((c) => c.dir);
// pin angle (rad, end-view angle from +z toward +y) of crank c, station k at engine angle θ
const pinAng = (c, k, th) => ang2(CR[c].ue) + CR[c].dir * (th - (FIRE[c][k] - G.lead / 2)) * D2R;
// slider-crank: wrist-pin distance from the crank axis along u
function slide(psi, u) { const px = G.r * Math.cos(psi), py = G.r * Math.sin(psi); const a = px * u[0] + py * u[1], b = -px * u[1] + py * u[0];
  return { s: a + Math.sqrt(G.l * G.l - b * b), pin: [px, py] }; }
/** crown distances from the liner middle for bank b, station k: e = exhaust piston (toward crank b), i = inlet (toward crank b+1) */
export function crowns(b, k, th) { const ce = CR[b], ci = CR[(b + 1) % 3];
  const e = G.half - (slide(pinAng(b, k, th), ce.ue).s + G.hC), i = G.half - (slide(pinAng((b + 1) % 3, k, th), ci.ui).s + G.hC); return { e, i }; }
export const phase = (b, k, th) => wrap(th - FIRE[b][k]);
export const portOpen = (x) => clamp((x - G.portA) / (G.bdc - G.portA));
const v3 = (zy, x = 0) => V(x, zy[1], zy[0]);

// ---------------------------------------------------------------- materials
const M = {};
function mats() {
  if (M.crank) return M;
  const phys = (o) => new THREE.MeshPhysicalMaterial(o);
  M.crank = phys({ color: 0xe8ebef, metalness: 0.88, roughness: 0.2, clearcoat: 0.3 });
  M.forged = phys({ color: 0x9da4ad, metalness: 1, roughness: 0.34 });
  M.piston = phys({ color: 0xc3c8cd, metalness: 0.85, roughness: 0.3 });
  M.crown = phys({ color: 0x8b847c, metalness: 0.7, roughness: 0.55 });
  M.ring = phys({ color: 0x2c2f34, metalness: 0.9, roughness: 0.4 });
  M.gear = phys({ color: 0x8e9299, metalness: 0.95, roughness: 0.3 });
  M.brass = phys({ color: 0xd4a85a, metalness: 1, roughness: 0.25 });
  M.bolt = phys({ color: 0x55595f, metalness: 1, roughness: 0.35 });
  M.exh = phys({ color: 0x6a5a4c, metalness: 0.9, roughness: 0.42, emissive: new THREE.Color(0xff3c0a), emissiveIntensity: 0 });
  M.inlet = phys({ color: 0x5d7088, metalness: 0.75, roughness: 0.35 });
  M.case = phys({ color: 0x7e868f, metalness: 0.9, roughness: 0.4, transparent: true, opacity: 0.32, depthWrite: false });
  M.collar = { e: phys({ color: 0x8a5a38, metalness: 1, roughness: 0.3 }), i: phys({ color: 0x4f7fb8, metalness: 0.9, roughness: 0.3 }) };
  M.glass = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { tint: { value: new THREE.Color(0xbfe6ff) }, k: { value: 1 } },
    vertexShader: `varying vec3 vN, vV; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vN = normalize(mat3(modelMatrix) * normal); vV = normalize(cameraPosition - w.xyz); gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `uniform vec3 tint; uniform float k; varying vec3 vN, vV; void main(){ float f = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 2.2); gl_FragColor = vec4(tint * (0.22 + 1.3 * f), (0.035 + 0.5 * f) * k); }` });
  return M;
}
// ported belt: a sleeve with real port windows (alpha-tested slots) — exhaust ports angled, inlet ports tangential
function portTex(angled) { return H.canvasTex(512, 64, (g, w, h) => { g.clearRect(0, 0, w, h); g.fillStyle = "#fff"; g.fillRect(0, 0, w, h);
  g.globalCompositeOperation = "destination-out"; const n = 16; for (let q = 0; q < n; q++) { const x = (q + 0.5) * w / n; g.save(); g.translate(x, h / 2); g.transform(1, 0, angled ? 0 : 0.45, 1, 0, 0);
    g.beginPath(); g.roundRect(-w / n * 0.3, -h * 0.36, w / n * 0.6, h * 0.72, 6); g.fill(); g.restore(); } }); }

// ---------------------------------------------------------------- geometry builders (all in metres)
function pistonGeo() { const R = G.R * 0.985; // crown (dished bowl) at +hC, skirt to −(0.16 − hC)
  const pts = [[0, G.hC - 0.012], [R * 0.55, G.hC - 0.004], [R * 0.82, G.hC + 0.001], [R, G.hC - 0.002], [R, G.hC - 0.008], [R * 0.985, G.hC - 0.010], [R * 0.985, G.hC - 0.016], [R, G.hC - 0.018],
    [R, G.hC - 0.024], [R * 0.985, G.hC - 0.026], [R * 0.985, G.hC - 0.032], [R, G.hC - 0.034], [R, G.hC - 0.040], [R * 0.985, G.hC - 0.042], [R * 0.985, G.hC - 0.048], [R, G.hC - 0.050],
    [R, -(0.165 - G.hC) + 0.008], [R * 0.985, -(0.165 - G.hC) + 0.004], [R * 0.985, -(0.165 - G.hC)], [R * 0.9, -(0.165 - G.hC)]];
  return new THREE.LatheGeometry(pts.reverse().map(([x, y]) => new THREE.Vector2(x, y)), 48); }
function ringsGeo() { const gs = []; for (const y of [G.hC - 0.013, G.hC - 0.029, G.hC - 0.045]) { const t = new THREE.TorusGeometry(G.R * 0.99, 0.0026, 6, 48); t.rotateX(Math.PI / 2); t.translate(0, y, 0); gs.push(t); }
  return merge(gs); }
function merge(gs) { const out = new THREE.BufferGeometry(); let n = 0; const pos = [], nor = [], idx = [];
  for (const g0 of gs) { const g = g0.index ? g0 : g0; const p = g.attributes.position.array, q = g.attributes.normal.array; for (let i = 0; i < p.length; i++) { pos.push(p[i]); nor.push(q[i]); }
    if (g.index) for (const i of g.index.array) idx.push(i + n); else for (let i = 0; i < p.length / 3; i++) idx.push(i + n); n += p.length / 3; }
  out.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); out.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3)); out.setIndex(idx); return out; }
// connecting rod along +y from big end (0) to small end (l): I-beam shank, bolted cap, eyes; fork = two prongs at ±off
function rodGeo(fork) { const gs = [], L = G.l, W = fork ? 0.016 : 0.030;
  const shank = new THREE.Shape(); shank.moveTo(-0.034, 0.05); shank.lineTo(-0.019, L - 0.03); shank.lineTo(0.019, L - 0.03); shank.lineTo(0.034, 0.05); shank.closePath();
  const sg = new THREE.ExtrudeGeometry(shank, { depth: W, bevelEnabled: true, bevelSize: 0.003, bevelThickness: 0.003, bevelSegments: 2 }); sg.translate(0, 0, -W / 2); sg.rotateY(Math.PI / 2);
  const web = new THREE.BoxGeometry(W + 0.004, L - 0.12, 0.022); web.translate(0, L / 2, 0);   // I-beam channel (darker inset reads as the beam)
  const big = new THREE.CylinderGeometry(0.066, 0.066, W, 32, 1, false); big.rotateZ(Math.PI / 2);
  const cap = new THREE.BoxGeometry(W, 0.03, 0.15); cap.translate(0, -0.06, 0);
  const small = new THREE.CylinderGeometry(0.036, 0.036, W, 24); small.rotateZ(Math.PI / 2); small.translate(0, L, 0);
  const one = [sg, big, cap, small];
  if (!fork) return { body: merge(one), web: web };
  const off = 0.026, a = merge(one.map((g) => g.clone().translate(-off, 0, 0))), b = merge(one.map((g) => g.clone().translate(off, 0, 0)));
  return { body: merge([a, b]), web: merge([web.clone().translate(-off, 0, 0), web.clone().translate(off, 0, 0)]) }; }
function boltsGeo(W) { const gs = []; for (const z of [-0.055, 0.055]) { const b = new THREE.CylinderGeometry(0.007, 0.007, 0.07, 8); b.translate(0, -0.05, z); gs.push(b); const h = new THREE.CylinderGeometry(0.011, 0.011, 0.01, 6); h.translate(0, -0.085, z); gs.push(h); } return merge(gs); }
// crank web: boss round the journal, arm to the pin, half-moon counterweight opposite (in the end-view plane, pin along +y)
function webGeo() { const sh = new THREE.Shape(); sh.absarc(0, 0, 0.13, Math.PI * 1.12, Math.PI * 1.88, false); sh.absarc(0, G.r, 0.058, -Math.PI * 0.1, Math.PI * 1.1, false); sh.closePath();
  const g = new THREE.ExtrudeGeometry(sh, { depth: 0.026, bevelEnabled: true, bevelSize: 0.004, bevelThickness: 0.004, bevelSegments: 2, curveSegments: 28 }); g.translate(0, 0, -0.013); g.rotateY(Math.PI / 2); return g; }
function gearGeo(R, teeth, w) { const sh = new THREE.Shape(), m = (2 * Math.PI * R) / teeth, a = m * 0.42;
  for (let i = 0; i < teeth; i++) { const t0 = (i / teeth) * Math.PI * 2, dt = Math.PI * 2 / teeth;
    const pts = [[R - a, t0], [R + a * 0.95, t0 + dt * 0.18], [R + a * 0.95, t0 + dt * 0.42], [R - a, t0 + dt * 0.6]];
    pts.forEach(([rr, tt], j) => { const x = rr * Math.cos(tt), y = rr * Math.sin(tt); if (i === 0 && j === 0) sh.moveTo(x, y); else sh.lineTo(x, y); }); }
  sh.closePath(); const hole = new THREE.Path(); hole.absarc(0, 0, Math.min(0.06, R * 0.3), 0, Math.PI * 2, true); sh.holes.push(hole);
  for (let q = 0; q < 6 && R > 0.18; q++) { const lh = new THREE.Path(), aa = q * Math.PI / 3; lh.absarc(Math.cos(aa) * R * 0.55, Math.sin(aa) * R * 0.55, R * 0.16, 0, Math.PI * 2, true); sh.holes.push(lh); }
  const g = new THREE.ExtrudeGeometry(sh, { depth: w, bevelEnabled: true, bevelSize: 0.003, bevelThickness: 0.003, bevelSegments: 1, curveSegments: 6 }); g.translate(0, 0, -w / 2); g.rotateY(Math.PI / 2); return g; }

// ---------------------------------------------------------------- the engine
export function buildDeltic() {
  const m = mats(), root = new THREE.Group(), add = (o, p = root) => (p.add(o), o);
  const parts = { cyl: [], crank: [[], [], []], extras: [], gears: [], flames: [] };
  const pistonG = pistonGeo(), ringsG = ringsGeo(), rodB = rodGeo(false), rodF = rodGeo(true), boltG = boltsGeo();
  const webG = webGeo(), jour = new THREE.CylinderGeometry(0.058, 0.058, 1, 32); jour.rotateZ(Math.PI / 2);
  const pinG = new THREE.CylinderGeometry(0.046, 0.046, 0.094, 28); pinG.rotateZ(Math.PI / 2);
  const linerG = new THREE.CylinderGeometry(G.R * 1.05, G.R * 1.05, 2 * G.linerHalf, 48, 1, true);
  const exTex = portTex(true), inTex = portTex(false);
  const beltG = new THREE.CylinderGeometry(G.R * 1.075, G.R * 1.075, G.bdc - G.portA + 0.012, 48, 1, true);
  const collarG = new THREE.TorusGeometry(G.R * 1.1, 0.008, 8, 48); collarG.rotateX(Math.PI / 2);
  const injG = new THREE.CylinderGeometry(0.008, 0.012, 0.07, 12), injCap = new THREE.CylinderGeometry(0.014, 0.014, 0.022, 6);
  const gasG = new THREE.CylinderGeometry(G.R * 0.96, G.R * 0.96, 1, 40, 1, true), gasCap = new THREE.CircleGeometry(G.R * 0.96, 40);
  // ---- cylinders (liner + belts + injectors + gas) and their two pistons + rods
  for (let b = 0; b < NB; b++) {
    const A = P[b], B = P[(b + 1) % 3], mid = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2], u = nrm2(sub2(B, A));   // +liner axis: exhaust end (A) → inlet end (B)
    const out2 = nrm2(mid);   // away from the triangle centre
    for (let k = 0; k < NST; k++) {
      const cg = new THREE.Group(); cg.position.copy(v3(mid, ST[k])); add(cg);
      // liner axis frame: local +y = from mid toward the EXHAUST crank (A)
      const ax = V(0, -u[1], -u[0]); cg.quaternion.setFromUnitVectors(V(0, 1, 0), ax);
      const liner = add(new THREE.Mesh(linerG, m.glass), cg); liner.renderOrder = 4;
      for (const [sg, tex, col] of [[1, exTex, m.collar.e], [-1, inTex, m.collar.i]]) {
        const yb = sg * (G.portA + (G.bdc - G.portA) / 2 + 0.003);
        const belt = add(new THREE.Mesh(beltG, new THREE.MeshPhysicalMaterial({ color: col.color, metalness: 0.9, roughness: 0.32, alphaMap: tex, alphaTest: 0.5, side: THREE.DoubleSide })), cg); belt.position.y = yb;
        for (const dy of [-1, 1]) { const c = add(new THREE.Mesh(collarG, col), cg); c.position.y = yb + dy * ((G.bdc - G.portA) / 2 + 0.012); }
      }
      for (const dy of [-1, 1]) { const c = add(new THREE.Mesh(collarG, m.forged), cg); c.position.y = dy * (G.linerHalf - 0.004); }
      // two injectors in the middle of the liner, opposite each other, square to the outside of the engine
      const injs = []; const outLocal = v3(out2).applyQuaternion(cg.quaternion.clone().invert()).setY(0).normalize();
      for (const s of [1, -1]) { const ij = new THREE.Group(); const d = outLocal.clone().multiplyScalar(s); ij.position.copy(d.clone().multiplyScalar(G.R * 1.1 + 0.03)); ij.quaternion.setFromUnitVectors(V(0, 1, 0), d); add(ij, cg);
        add(new THREE.Mesh(injG, m.brass), ij); const cap = add(new THREE.Mesh(injCap, m.bolt), ij); cap.position.y = 0.04; injs.push({ dir: d }); }
      // the gas between the crowns: a shader volume (temperature colour, burn, swirl)
      const gasMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
        uniforms: { cA: { value: new THREE.Color(0x3aa0ff) }, cB: { value: new THREE.Color(0xff7a1a) }, mixK: { value: 0 }, amt: { value: 0 }, burn: { value: 0 }, swirl: { value: 0 }, t: { value: 0 } },
        vertexShader: `varying vec2 vU; varying vec3 vN, vV; void main(){ vU = uv; vec4 w = modelMatrix * vec4(position,1.0); vN = normalize(mat3(modelMatrix)*normal); vV = normalize(cameraPosition - w.xyz); gl_Position = projectionMatrix * viewMatrix * w; }`,
        fragmentShader: `uniform vec3 cA, cB; uniform float mixK, amt, burn, swirl, t; varying vec2 vU; varying vec3 vN, vV;
          float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
          float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); }
          void main(){ float f = 1.0 - abs(dot(normalize(vN), normalize(vV)));
            vec2 q = vec2(vU.x * 6.2832 * 1.0 + vU.y * 9.0 * swirl - t * 2.0, vU.y * 4.0);
            float n = n2(q * 1.3) * 0.6 + n2(q * 3.1 + 7.0) * 0.4;
            vec3 c = mix(cA, cB, mixK); c = mix(c, vec3(1.0, 0.92, 0.75) * 2.2, burn * smoothstep(0.35, 0.9, n));
            float a = amt * (0.25 + 0.75 * n) * (0.35 + 0.65 * f);
            gl_FragColor = vec4(c * a, a); }` });
      const gas = add(new THREE.Mesh(gasG, gasMat), cg); gas.renderOrder = 5;
      const capE = add(new THREE.Mesh(gasCap, gasMat), cg), capI = add(new THREE.Mesh(gasCap, gasMat), cg); capE.rotation.x = -Math.PI / 2; capI.rotation.x = Math.PI / 2; capE.renderOrder = capI.renderOrder = 5;
      // pistons: exhaust (from crank A, crown toward mid = −y) and inlet (from crank B, crown toward mid = +y)
      const mk = (fork) => { const pg = new THREE.Group(); add(pg);
        add(new THREE.Mesh(pistonG, m.piston), pg); add(new THREE.Mesh(ringsG, m.ring), pg);
        const cr = add(new THREE.Mesh(new THREE.CircleGeometry(G.R * 0.8, 40), m.crown), pg); cr.rotation.x = -Math.PI / 2; cr.position.y = G.hC - 0.0115;
        const wp = add(new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, G.R * 1.7, 16), m.crank), pg); wp.rotation.z = Math.PI / 2;
        const rod = new THREE.Group(); add(rod); const rb = fork ? rodF : rodB; add(new THREE.Mesh(rb.body, m.forged), rod); add(new THREE.Mesh(rb.web, m.ring), rod); add(new THREE.Mesh(boltG, m.bolt), rod);
        return { pg, rod }; };
      const pe = mk(false), pi = mk(true);
      parts.cyl.push({ b, k, g: cg, A, B, mid, u, out: out2, pe, pi, gas, capE, capI, gasMat, injs, liner });
    }
  }
  // ---- crankshafts: per station a throw (two webs + pin) and a main journal between stations; counterweights opposite the pin
  for (let c = 0; c < 3; c++) {
    const crk = new THREE.Group(); crk.position.copy(v3(P[c])); add(crk); parts.crank[c] = { g: crk, st: [] };
    for (let k = 0; k < NST; k++) { const th = new THREE.Group(); th.position.x = ST[k]; add(th, crk);
      const a0 = pinAng(c, k, 0), py = new THREE.Group(); py.rotation.x = -(a0 - Math.PI / 2); add(py, th);   // local +y = pin direction at θ = 0
      for (const dx of [-0.062, 0.062]) { const w = add(new THREE.Mesh(webG, m.crank), py); w.position.x = dx; }
      const pin = add(new THREE.Mesh(pinG, m.crank), py); pin.position.y = G.r;
      const j = add(new THREE.Mesh(jour, m.crank), th); j.scale.x = G.pitch - 0.15; j.position.x = G.pitch / 2;   // journal to the next station
      if (k === 0) { const j0 = add(new THREE.Mesh(jour, m.crank), th); j0.scale.x = c === 2 ? 0.42 : 0.32; j0.position.x = c === 2 ? -0.26 : -0.21; }
      parts.crank[c].st.push(th); }
  }
  // ---- phasing gears at the front: cranks 0 and 1 mesh the output gear directly; crank 2 through an idler, so it turns the other way
  const xG = ST[0] - 0.30, rg = 0.26, Rc = G.Rt - rg, teethPerM = 120;
  const gear = (R, x, zy, w = 0.05) => { const g = new THREE.Mesh(gearGeo(R, Math.round(R * teethPerM), w), m.gear); const h = new THREE.Group(); h.position.copy(v3(zy, x)); h.add(g); add(h); return h; };
  const gA = [0, 1].map((c) => ({ h: gear(rg, xG, P[c]), ratio: 1, dir: DIRS[c] }));
  const out = gear(Rc, xG, [0, 0]); const outB = gear(0.17, xG - 0.07, [0, 0]); out.add(outB); outB.position.set(-0.07, 0, 0);
  const rg2 = 0.17 * Rc / rg, ri = 0.14; const d1 = 0.17 + ri, d2 = rg2 + ri, L = Math.hypot(P[2][0], P[2][1]);   // idler between the output's small gear and crank 2's gear
  const ax_ = (d1 * d1 - d2 * d2 + L * L) / (2 * L), hy = Math.sqrt(Math.max(0, d1 * d1 - ax_ * ax_)); const dirC = nrm2(P[2]), perp = [-dirC[1], dirC[0]];
  const IP = [dirC[0] * ax_ + perp[0] * hy, dirC[1] * ax_ + perp[1] * hy];
  const g2 = gear(rg2, xG - 0.07, P[2]), gi = gear(ri, xG - 0.07, IP);
  parts.gears = [...gA.map((g, c) => ({ h: g.h, w: DIRS[c] })), { h: out, w: -DIRS[0] * rg / Rc }, { h: gi, w: DIRS[0] * rg / Rc * 0.17 / ri }, { h: g2, w: DIRS[2] }];
  const shaft = new THREE.Mesh(jour, m.crank); shaft.scale.x = 0.35; shaft.position.x = xG - 0.25; out.add(shaft); shaft.position.set(-0.25, 0, 0);
  const flange = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.04, 40), m.forged); flange.rotation.z = Math.PI / 2; flange.position.set(-0.42, 0, 0); out.add(flange);
  // ---- gear case ghost + end plates (the triangular crankcase ends), ghosted so the moving parts stay visible
  const tri = new THREE.Shape(); const Rp = G.Rt + 0.2; for (let q = 0; q < 3; q++) { const a = Math.PI / 2 + Math.PI + q * 2 * Math.PI / 3 + Math.PI; const x = Rp * Math.cos(a), y = Rp * Math.sin(a); if (!q) tri.moveTo(x, y); else tri.lineTo(x, y); } tri.closePath();
  for (const x of [ST[0] - 0.19, ST[NST - 1] + 0.19]) { const plate = new THREE.Mesh(new THREE.ExtrudeGeometry(tri, { depth: 0.03, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.01, bevelSegments: 3 }), m.case);
    plate.geometry.rotateY(Math.PI / 2); plate.position.x = x; plate.rotation.x = Math.PI; plate.renderOrder = 6; add(plate); parts.extras.push(plate); }
  // ---- manifolds: exhaust (heat-blued steel, glows when hot) along the outside of each bank's exhaust end, inlet (blower air) at the inlet end
  const tube = (pts, rad, mat) => new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, rad, 14), mat);
  for (let b = 0; b < NB; b++) { const A = P[b], B = P[(b + 1) % 3], mid = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2], u = nrm2(sub2(B, A)), o = nrm2(mid);
    const at = (x, s, off) => v3([mid[0] - u[0] * s + o[0] * off, mid[1] - u[1] * s + o[1] * off], x);   // s along the liner toward the exhaust end
    const sE = G.portA + 0.02, sI = -(G.portA + 0.02);
    const eMain = tube([at(ST[0] - 0.15, sE, 0.21), at(ST[NST - 1] + 0.2, sE, 0.21), at(ST[NST - 1] + 0.36, sE, 0.32)], 0.05, m.exh); add(eMain); parts.extras.push(eMain);
    const iMain = tube([at(ST[0] - 0.1, sI, 0.2), at(ST[NST - 1] + 0.1, sI, 0.2)], 0.055, m.inlet); add(iMain); parts.extras.push(iMain);
    for (let k = 0; k < NST; k++) { const be = tube([at(ST[k], sE, G.R * 1.1), at(ST[k] + 0.03, sE, 0.13), at(ST[k] + 0.06, sE, 0.21)], 0.026, m.exh); add(be); parts.extras.push(be);
      const bi = tube([at(ST[k], sI, G.R * 1.1), at(ST[k], sI, 0.2)], 0.03, m.inlet); add(bi); parts.extras.push(bi); }
    parts.flames.push({ p: at(ST[NST - 1] + 0.36, sE, 0.32), d: v3(o).normalize() });
  }
  // ---- scavenge blower at the free end: volute + spinning impeller, ducts to the three inlet manifolds
  const bl = new THREE.Group(); bl.position.set(ST[NST - 1] + 0.42, 0, 0); add(bl); parts.extras.push(bl);
  const vol = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.1, 18, 48), m.inlet); vol.rotation.y = Math.PI / 2; bl.add(vol);
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.1, 48, 1, true), m.case); disc.rotation.z = Math.PI / 2; bl.add(disc);
  const imp = new THREE.Group(); bl.add(imp); for (let q = 0; q < 12; q++) { const bld = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.2, 0.012), m.crank); const a = q * Math.PI / 6; bld.position.set(0, Math.cos(a) * 0.12, Math.sin(a) * 0.12); bld.rotation.x = -a + 0.35; imp.add(bld); }
  const hub = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.12, 24), m.crank); hub.rotation.z = Math.PI / 2; hub.position.x = 0.06; imp.add(hub);
  const eye = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.02, 10, 40), m.forged); eye.rotation.y = Math.PI / 2; eye.position.x = 0.09; bl.add(eye);
  parts.impeller = imp;
  // ---- update: θ (deg) → every part
  const _q = new THREE.Quaternion();
  root.update = (th, o = {}) => {
    for (let c = 0; c < 3; c++) parts.crank[c].g.rotation.x = -DIRS[c] * th * D2R;
    for (const gg of parts.gears) gg.h.rotation.x = -gg.w * th * D2R;
    parts.impeller.rotation.x = -th * D2R * 6.1;
    for (const cy of parts.cyl) { const { b, k } = cy;
      for (const [pp, c, uu, sgn] of [[cy.pe, b, CR[b].ue, 1], [cy.pi, (b + 1) % 3, CR[(b + 1) % 3].ui, -1]]) {
        const psi = pinAng(c, k, th), { s, pin } = slide(psi, uu); const crank = P[c];
        const wpin = v3([crank[0] + uu[0] * s, crank[1] + uu[1] * s], ST[k]), ppin = v3([crank[0] + pin[0], crank[1] + pin[1]], ST[k]);
        pp.pg.position.copy(wpin); pp.pg.quaternion.setFromUnitVectors(V(0, 1, 0), v3(uu).normalize());
        pp.rod.position.copy(ppin); pp.rod.quaternion.setFromUnitVectors(V(0, 1, 0), wpin.clone().sub(ppin).normalize()); }
      const { e, i } = crowns(b, k, th);
      cy.gas.scale.set(1, Math.max(0.002, e + i), 1); cy.gas.position.y = (e - i) / 2; cy.capE.position.y = e - 0.001; cy.capI.position.y = -i + 0.001;
      cy.state = { e, i, ph: phase(b, k, th), eo: portOpen(e), io: portOpen(i) };
    }
  };
  root.userData = { parts, G, P, ST, CR };
  return root;
}
