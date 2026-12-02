// THE CUTAWAY (r8, a4, r9): the tower and the ground sliced through the middle row of columns, like the reference's
// cross-section — loose SAND on top, hard CLAY below, a flood flowing left → right over it. Scour digs bowls around the
// columns (their shallow footings tilt and sink); then long piles are driven through the sand into the clay and hold.
// It stands far from the beach (SEC) so the beach set never shows in these shots. Not to scale where noted on screen.
import { THREE, H } from "./kit/hd.js";
import { U, NOISE, tex, hash } from "./world.js";
import { CONC, SLABM, DARKC, LV } from "./tower.js";
const { V, clamp, lerp } = H;
export const SEC = V(400, 0, 0);
export const SG = new THREE.Group(); SG.position.copy(SEC); H.scene.add(SG); SG.visible = false;
export const SU = { uScour: { value: 0 }, uWaterH: { value: 3.0 }, uTime: U.uTime, uFlow: { value: 1 }, uPileK: { value: 0 } };
// the concrete cut by the section plane is painted INTO the soil face (the face and the cut piles/footings share the plane z = 0)
const CU = { uPL: { value: [0, 1, 2].map(() => new THREE.Vector4()) }, uFT: { value: [0, 1, 2].map(() => new THREE.Vector4()) } };
const XC = [-4.2, 0, 4.2], CLAYY = -6.5, X0 = -14, X1 = 14, ZB = -7;
const GL = `uniform float uScour, uWaterH, uTime, uFlow, uPileK; ${NOISE}
  float surf(vec2 p){ float s = 0.0; ${XC.map((x) => `s -= uScour * 1.9 * exp(-(pow(p.x - (${x.toFixed(1)}), 2.0) + p.y * p.y * 0.8) / 4.2);`).join(" ")}
    return s + 0.06 * sin(p.x * 2.1 + p.y * 1.3) * (1.0 - uScour * 0.5); }
  float clayTop(float x){ return ${CLAYY.toFixed(1)} + 0.35 * sin(x * 0.45 + 1.0) + 0.2 * sin(x * 1.3); }`;
export const surfJS = (x, z = 0) => { let s = 0; for (const c of XC) s -= SU.uScour.value * 1.9 * Math.exp(-((x - c) ** 2 + z * z * 0.8) / 4.2); return s + 0.06 * Math.sin(x * 2.1 + z * 1.3) * (1 - SU.uScour.value * 0.5); };
const sand = tex("kit/ph/aerial_sand/aerial_sand_diff_2k.jpg", true, 1);
// ---------- the cut face (z = 0): layered soil, grains, the clay boundary; nothing above the surface ----------
{ const g = new THREE.PlaneGeometry(X1 - X0, 18, 280, 1); g.translate((X0 + X1) / 2, -9 + 0.0, 0);
  const m = new THREE.ShaderMaterial({ uniforms: { ...SU, ...CU, uSand: { value: sand } }, vertexShader: `varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `${GL} uniform sampler2D uSand; uniform vec4 uPL[3], uFT[3]; varying vec3 vP; vec3 lin(vec3 c){ return pow(c, vec3(2.2)); }
    void main(){ float s = surf(vec2(vP.x, 0.0)); if (vP.y > s) discard; float ct = clayTop(vP.x);
      for (int i = 0; i < 3; i++) {   // cut concrete: piles (x, top, bottom, on) and footings (x, top, bottom, on)
        float dp = 0.32 - abs(vP.x - uPL[i].x), df = 0.8 - abs(vP.x - uFT[i].x);
        bool inP = uPL[i].w > 0.5 && dp > 0.0 && vP.y < uPL[i].y && vP.y > uPL[i].z, inF = uFT[i].w > 0.5 && df > 0.0 && vP.y < uFT[i].y && vP.y > uFT[i].z;
        if (inP || inF) { float e = inP ? min(dp, min(uPL[i].y - vP.y, vP.y - uPL[i].z)) : min(df, min(uFT[i].y - vP.y, vP.y - uFT[i].z));
          vec3 cc = lin(vec3(inP ? 0.5 : 0.56)) * (0.85 + 0.25 * fbm(vec3(vP.xy * 6.0, 4.0))) * (0.6 + 0.4 * smoothstep(0.0, 0.05, e));
          gl_FragColor = vec4(cc, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          return; } }
      vec3 sandC = texture2D(uSand, vP.xy * 0.25).rgb * 1.1 * (0.9 + 0.2 * fbm(vec3(vP.xy * 3.0, 1.0)));
      sandC *= 1.0 - 0.25 * smoothstep(-0.3, -2.5, vP.y - s);                                   // damp, darker with depth
      sandC = mix(sandC, sandC * 0.82, smoothstep(0.55, 0.6, fbm(vec3(vP.x * 0.5, vP.y * 6.0, 2.0))));   // bedding lines
      vec3 clay = lin(vec3(0.42, 0.33, 0.27)) * (0.85 + 0.3 * fbm(vec3(vP.xy * 1.5, 5.0))); clay = mix(clay, clay * 0.75, smoothstep(0.5, 0.56, fbm(vec3(vP.x * 0.3, vP.y * 3.0, 9.0))));
      vec3 c = mix(clay, sandC, smoothstep(ct - 0.08, ct + 0.08, vP.y));
      c *= 1.0 - 0.6 * smoothstep(0.02, 0.0, abs(vP.y - ct)) * 0.4;
      c *= 0.75 + 0.25 * smoothstep(-0.35, 0.0, vP.y - s);                                        // a darker damp rim under the surface line
      gl_FragColor = vec4(c, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` });
  SG.add(new THREE.Mesh(g, m)); }
// ---------- the ground's top surface (behind the cut) ----------
{ const g = new THREE.PlaneGeometry(X1 - X0, -ZB, 280, 60); g.rotateX(-Math.PI / 2); g.translate((X0 + X1) / 2, 0, ZB / 2);
  const m = new THREE.MeshStandardMaterial({ map: tex("kit/ph/aerial_sand/aerial_sand_diff_2k.jpg", true, 4, 1), color: 0xc9b89a, roughness: 0.6 });
  m.onBeforeCompile = (sh) => { Object.assign(sh.uniforms, SU); sh.vertexShader = sh.vertexShader.replace("#include <common>", `#include <common>\n${GL}`)
    .replace("#include <beginnormal_vertex>", `float e = 0.05; vec3 objectNormal = normalize(vec3(-(surf(position.xz + vec2(e, 0.0)) - surf(position.xz - vec2(e, 0.0))) / (2.0 * e), 1.0, -(surf(position.xz + vec2(0.0, e)) - surf(position.xz - vec2(0.0, e))) / (2.0 * e)));`)
    .replace("#include <begin_vertex>", "vec3 transformed = vec3(position.x, surf(position.xz), position.z);"); };
  const top = new THREE.Mesh(g, m); top.receiveShadow = true; SG.add(top); }
// ---------- the half tower: columns, footings, slabs cut at z = 0 ----------
const CUT = new THREE.Plane(V(0, 0, -1), 0);   // keeps z ≤ 0 (in SG space; updated to world below)
const cutM = (m) => { const c = m.clone(); c.clippingPlanes = [CUT]; c.clipShadows = true; c.side = THREE.DoubleSide; c.onBeforeCompile = m.onBeforeCompile; return c; };
const cC = cutM(CONC), cS = cutM(SLABM), cD = cutM(DARKC);
export const SCOLS = XC.map((x) => { const g = new THREE.Group(); g.position.set(x, 0, 0); SG.add(g);
  const col = new THREE.Mesh(new THREE.BoxGeometry(0.55, LV.l1 + 0.4, 0.55), cC); col.position.y = (LV.l1 + 0.4) / 2 - 0.5; g.add(col);
  const rd = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, LV.l1 + 0.4, 32), cC); rd.position.copy(col.position); rd.visible = false; g.add(rd);
  const foot = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.5, 1.6), cD); foot.position.y = -0.75; g.add(foot);
  const pile = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 13, 20), cD); pile.position.y = -0.5 - 6.5; g.add(pile);
  const cap = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.25, 0.75), new THREE.MeshStandardMaterial({ color: 0x3a3d42, metalness: 0.7, roughness: 0.4 })); g.add(cap);   // the driving cap
  return { g, col, rd, foot, pile, cap, x }; });
export const SDECK = new THREE.Group(); SG.add(SDECK);
for (const y of [LV.l1, LV.l2, LV.roof]) { const s = new THREE.Mesh(new THREE.BoxGeometry(11.2, 0.4, 11.2), cS); s.position.y = y - 0.2; SDECK.add(s); }
for (const x of XC) for (const [y0, y1] of [[LV.l1, LV.l2], [LV.l2, LV.roof]]) { const c = new THREE.Mesh(new THREE.BoxGeometry(0.55, y1 - y0, 0.55), cC); c.position.set(x, (y0 + y1) / 2, 0); SDECK.add(c); }
SG.traverse((o) => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; o.frustumCulled = false; } });
// ---------- the flood over it: a cut block of moving water ----------
export const SWATER = new THREE.Mesh(new THREE.BoxGeometry(X1 - X0, 1, -ZB, 140, 1, 40), new THREE.ShaderMaterial({ uniforms: SU, transparent: true, depthWrite: false, side: THREE.DoubleSide,
  vertexShader: `${GL} varying vec3 vP; varying float vTop; void main(){ vec3 p = position; float y01 = p.y + 0.5; vec2 xz = vec2(p.x + ${((X0 + X1) / 2).toFixed(1)}, p.z + ${(ZB / 2).toFixed(1)});
    float top = uWaterH + 0.25 * sin(xz.x * 0.8 - uTime * 3.0 * uFlow) + 0.15 * sin(xz.x * 2.1 + xz.y - uTime * 4.0 * uFlow); float bot = surf(xz);
    vec3 w = vec3(xz.x, mix(bot, top, y01), xz.y); vP = w; vTop = y01; gl_Position = projectionMatrix * modelViewMatrix * vec4(w, 1.0); }`,
  fragmentShader: `${GL} varying vec3 vP; varying float vTop; vec3 lin(vec3 c){ return pow(c, vec3(2.2)); }
    void main(){ if (uWaterH < -0.5) discard; float f = fbm(vec3(vP.x * 0.6 - uTime * 2.2 * uFlow, vP.y * 2.0, vP.z * 0.6));
      float streak = smoothstep(0.55, 0.75, fbm(vec3(vP.x * 0.35 - uTime * 3.0 * uFlow, vP.y * 5.0, 3.0)));
      vec3 c = mix(lin(vec3(0.16, 0.42, 0.55)), lin(vec3(0.35, 0.62, 0.7)), f); c = mix(c, vec3(0.9), streak * 0.35 + smoothstep(0.92, 1.0, vTop) * 0.5 * f);
      float a = 0.42 + 0.2 * f + streak * 0.2;
      gl_FragColor = vec4(c, a);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` }));
SWATER.position.set((X0 + X1) / 2, 0.5, ZB / 2); SWATER.renderOrder = 5; SG.add(SWATER);
// sand grains being lifted out of the scour bowls and carried away (points)
const GN = 1400; const gp = new Float32Array(GN * 3); const GG = new THREE.BufferGeometry(); GG.setAttribute("position", new THREE.BufferAttribute(gp, 3));
export const GRAINS = new THREE.Points(GG, new THREE.PointsMaterial({ color: 0xd8c39a, size: 0.07, transparent: true, opacity: 0.9, depthWrite: false })); GRAINS.frustumCulled = false; SG.add(GRAINS);
/** state: scour 0..1 (bowls dug), sink 0..1 (shallow footings tilt/sink), piles 0..1 (driven), round 0..1, water height, grains on/off */
export function sectionState(t, { scour = 0, sink = 0, piles = 0, round = 0, water = 3.0, grains = 0, flow = 1 } = {}) {
  SU.uScour.value = scour; SU.uWaterH.value = water; SU.uFlow.value = flow;
  CUT.set(V(0, 0, -1), SEC.z + 0.0); // world-space plane z ≤ SEC.z
  SCOLS.forEach((c, i) => { const tilt = sink * (i === 0 ? -0.09 : i === 2 ? 0.07 : 0.03), dn = sink * (0.9 + 0.3 * i);
    c.g.rotation.z = tilt; c.g.position.y = -dn; c.pile.visible = piles > 0.001; const pk = clamp(piles * 1.25 - i * 0.12);
    // the pile is driven from above in blows: it goes down in steps (each blow a jolt), the cap rides on its top
    const blows = 7, ph = pk * blows, step = Math.floor(ph) + H.out(clamp((ph % 1) * 3)); const depth = lerp(-0.5 + 9, -0.5 - 6.5, step / blows);
    c.pile.position.y = depth; c.cap.position.y = depth + 6.6;
    CU.uPL.value[i].set(c.x, depth + 6.5 - dn, depth - 6.5 - dn, piles > 0.001 ? 1 : 0); CU.uFT.value[i].set(c.x, -0.5 - dn, -1.0 - dn, 1); c.cap.visible = pk > 0 && pk < 1; c.col.visible = round < 0.5; c.rd.visible = round >= 0.5; c.rd.scale.x = c.rd.scale.z = lerp(0.5, 1, H.back(clamp((round - 0.5) * 2))); });
  SDECK.position.y = -sink * 0.9; SDECK.rotation.z = sink * 0.02;
  // grains: spiral out of each bowl, then downstream
  for (let i = 0; i < GN; i++) { const c = XC[i % 3], r = hash(i * 1.7), r2 = hash(i * 3.3), ph = (t * (0.6 + r) * 0.5 + r2) % 1;
    const a = ph * 9 + r * 6.28, rad = 0.5 + ph * 1.6; const x = c + Math.cos(a) * rad + ph * ph * 6 * flow, z = -0.4 - r2 * 2.5 + Math.sin(a) * rad * 0.5;
    const y = surfJS(x, z) + 0.1 + ph * 1.6 * (0.5 + r); const on = grains * (r < scour * 1.1 ? 1 : 0); gp.set(on ? [x, Math.min(y, water - 0.2), z] : [0, -99, 0], i * 3); }
  GG.attributes.position.needsUpdate = true;
}
export const SEC_LABELS = { sand: V(-9.5, -3, 0.2), clay: V(-9.5, -10, 0.2), scour: V(0, -1.2, 0.2), pile: V(4.2, -8, 0.2), water: V(-9.5, 1.6, 0.2) };
