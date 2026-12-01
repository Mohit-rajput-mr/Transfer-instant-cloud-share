
// =====================================================================================================================
// THE WOUND PATCH: a fine grid laid exactly on the real calf (ref/patch_depth.bin, sampled from the same mesh), where the
// cut, the swelling, the new tissue, the vessels and the scar are modelled. The leg skips this ellipse; the patch fills it.
// =====================================================================================================================
const PJ = await (await fetch("ref/patch.json")).json(), PD = new Float32Array(await (await fetch("ref/patch_depth.bin")).arrayBuffer());
const PO = V(...PJ.O), PDIR = V(...PJ.D), PU = V(...PJ.U), PW = V(...PJ.W), EL = { u: 0.094, v: 0.05 };
Object.assign(SKU, {}); SKU.uO.value.copy(PO); SKU.uD.value.copy(PDIR); SKU.uU.value.copy(PU); SKU.uW.value.copy(PW); SKU.uEl.value.set(EL.u, EL.v);
const d0 = (u, v) => { const x = clamp((u + PJ.HU) / (2 * PJ.HU)) * (PJ.NU - 1), y = clamp((v + PJ.HV) / (2 * PJ.HV)) * (PJ.NV - 1), i = Math.min(Math.floor(x), PJ.NU - 2), j = Math.min(Math.floor(y), PJ.NV - 2), fx = x - i, fy = y - j;
  const g = (a, b) => PD[(j + b) * PJ.NU + i + a]; return lerp(lerp(g(0, 0), g(1, 0), fx), lerp(g(0, 1), g(1, 1), fx), fy); };
const baseP = (u, v) => PO.clone().addScaledVector(PU, u).addScaledVector(PW, v).addScaledVector(PDIR, -d0(u, v));
// the wound, in patch coordinates (u along it, v across, metres)
const WL = 0.058;                                                             // half length (≈ 11.6 cm cut)
const WS = { gap: 0.0032, sw: 0, fill: 0, yel: 0, ves: 0, blood: 1, scar: 0, heal: 0, red: 0 };   // state, set by the timeline
const vc = (u) => 0.0032 * Math.sin(u * 38 + 0.4) + 0.0013 * Math.sin(u * 95 + 1.3);
const tau = (u) => Math.sqrt(Math.max(0, 1 - (u / WL) ** 2));
const gapAt = (u) => WS.gap * Math.pow(tau(u), 0.8);
function hAt(u, v) { const dv = v - vc(u), g = gapAt(u), a = Math.abs(dv), t = tau(u);
  let h = WS.sw * (0.0034 * Math.pow(t, 0.7) * Math.exp(-(((a - g - 0.0032) / 0.0048) ** 2)) + 0.0012 * t * Math.exp(-((dv / 0.015) ** 2)));
  if (g > 1e-5) { const depth = -0.0036 * Math.pow(t, 0.6) * (1 - WS.fill); const k = sstep(g - 0.0005, g + 0.0007, a); const inside = depth * Math.sqrt(Math.max(0, 1 - (a / Math.max(g, 1e-5)) ** 2));
    h = lerp(inside + WS.fill * WS.sw * 0.0012 * t, h, k); }
  return h; }
const PAT = (() => { const NU = 340, NV = 230, pos = new Float32Array(NU * NV * 3), rest = new Float32Array(NU * NV * 3), wuv = new Float32Array(NU * NV * 2), idx = [];
  const U2 = [], V2 = []; for (let i = 0; i < NU; i++) { const s = i / (NU - 1) * 2 - 1; U2.push(s * EL.u * 1.02); } for (let j = 0; j < NV; j++) { const s = j / (NV - 1) * 2 - 1; V2.push(Math.sign(s) * Math.pow(Math.abs(s), 1.9) * EL.v * 1.02); }
  for (let j = 0; j < NV; j++) for (let i = 0; i < NU; i++) { const k = j * NU + i, b = baseP(U2[i], V2[j]); rest.set([b.x, b.y, b.z], k * 3); pos.set([b.x, b.y, b.z], k * 3); wuv.set([U2[i], V2[j]], k * 2);
    if (i < NU - 1 && j < NV - 1) idx.push(k, k + NU, k + 1, k + 1, k + NU, k + NU + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("rest", new THREE.BufferAttribute(rest, 3)); g.setAttribute("wuv", new THREE.BufferAttribute(wuv, 2)); g.setIndex(idx); g.computeVertexNormals();
  const m = skinMat(); const prev = m.onBeforeCompile; m.polygonOffset = true; m.polygonOffsetFactor = -1; m.polygonOffsetUnits = -2;
  const WU = { uGap: { value: 0 }, uSw: { value: 0 }, uFill: { value: 0 }, uYel: { value: 0 }, uVes: { value: 0 }, uBlood: { value: 0 }, uScar: { value: 0 }, uHeal: { value: 0 }, uRed: { value: 0 }, uWL: { value: WL } };
  m.onBeforeCompile = (s, r) => { prev(s, r); Object.assign(s.uniforms, WU); s.uniforms.uPatch = { value: 0 };
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nattribute vec2 wuv; varying vec2 vW;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvW = wuv;");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>
        varying vec2 vW; uniform float uGap, uSw, uFill, uYel, uVes, uBlood, uScar, uHeal, uRed, uWL;
        float vcf(float u){ return 0.0032 * sin(u * 38.0 + 0.4) + 0.0013 * sin(u * 95.0 + 1.3); }`)
      .replace("#include <clipping_planes_fragment>", `#include <clipping_planes_fragment>
        if ((vW.x * vW.x) / (${(EL.u * EL.u).toFixed(6)}) + (vW.y * vW.y) / (${(EL.v * EL.v).toFixed(6)}) >= 1.0) discard;`)
      .replace("diffuseColor.rgb = c; }", `
          float u = vW.x, dv = vW.y - vcf(u), a = abs(dv), t = sqrt(max(0.0, 1.0 - (u / uWL) * (u / uWL))); float g = uGap * pow(t, 0.8);
          // redness around the cut: inflammation spreading out, then fading
          float red = (uSw * 0.85 + uRed) * t * exp(-pow(dv / (0.006 + 0.008 * uSw), 2.0)); c = mix(c, vec3(0.78, 0.22, 0.24) * (0.8 + 0.3 * fbm(vec3(vW * 300.0, 2.0))), clamp(red, 0.0, 0.85));
          // fresh blood at the edges
          c = mix(c, vec3(0.42, 0.02, 0.03), uBlood * t * smoothstep(0.004, 0.0, a - g) * smoothstep(0.35, 0.6, fbm(vec3(vW * 420.0, 5.0))) * 0.9);
          // inside the gap: wet flesh → yellow connective tissue/collagen → red vessels → pink new tissue
          float inG = smoothstep(g + 0.0003, g - 0.0002, a) * step(0.00003, g);
          vec3 flesh = vec3(0.36, 0.03, 0.04) * (0.7 + 0.5 * fbm(vec3(vW * 900.0, 1.0)));
          vec3 yel = mix(vec3(0.86, 0.72, 0.28), vec3(0.98, 0.9, 0.55), smoothstep(0.3, 0.7, fbm(vec3(vW.x * 2500.0, vW.y * 300.0, 3.0)))) * (0.75 + 0.35 * sin(vW.x * 3000.0 + fbm(vec3(vW * 800.0, 4.0)) * 6.0));
          float vn = fbm(vec3(vW * vec2(420.0, 900.0), 9.0)); float vn2 = fbm(vec3(vW * vec2(900.0, 1900.0), 13.0)); float vein = max(smoothstep(0.05, 0.0, abs(vn - 0.5)), smoothstep(0.035, 0.0, abs(vn2 - 0.5)) * 0.8) * smoothstep(1.0 - uVes, 1.08 - uVes, fbm(vec3(vW * 120.0, 7.0)) + 0.25);
          vec3 inner = mix(flesh, yel, uYel); inner *= mix(0.45 + 0.55 * smoothstep(0.0, 1.0, a / max(g, 1e-5)), 1.0, uFill); inner = mix(inner, vec3(0.85, 0.06, 0.05), vein * uVes); inner = mix(inner, c * vec3(1.04, 0.74, 0.72), uHeal);
          c = mix(c, inner, inG);
          // the scar line once closed
          c = mix(c, c * vec3(1.05, 0.72, 0.72), uScar * t * exp(-pow(dv / 0.0013, 2.0)) * 0.9);
          diffuseColor.rgb = c; }`)
      .replace("#include <roughnessmap_fragment>", `#include <roughnessmap_fragment>
          { float u = vW.x, dv = vW.y - vcf(u), t = sqrt(max(0.0, 1.0 - (u / uWL) * (u / uWL))); float g = uGap * pow(t, 0.8); float wet = smoothstep(g + 0.0012, g - 0.0003, abs(dv)) * step(0.00003, g) * (1.0 - uHeal);
            roughnessFactor = mix(roughnessFactor, 0.12, wet); }`); };
  m.customProgramCacheKey = () => "patch3"; m.userData.WU = WU;
  const mesh = new THREE.Mesh(g, m); mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; mesh.userData = { NU, NV, U2, V2, key: "" }; return mesh; })();
const WOUND = new THREE.Group(); BODY.add(WOUND); WOUND.add(PAT); WOUND.matrixAutoUpdate = false;
function updatePatch() { const key = JSON.stringify(WS); const U = PAT.userData; const WU = PAT.material.userData.WU;
  WU.uGap.value = WS.gap; WU.uSw.value = WS.sw; WU.uFill.value = WS.fill; WU.uYel.value = WS.yel; WU.uVes.value = WS.ves; WU.uBlood.value = WS.blood; WU.uScar.value = WS.scar; WU.uHeal.value = WS.heal; WU.uRed.value = WS.red;
  if (U.key === key) return; U.key = key; const p = PAT.geometry.attributes.position.array, r = PAT.geometry.attributes.rest.array;
  for (let j = 0; j < U.NV; j++) for (let i = 0; i < U.NU; i++) { const k = j * U.NU + i, h = hAt(U.U2[i], U.V2[j]); p[k * 3] = r[k * 3] + PDIR.x * h; p[k * 3 + 1] = r[k * 3 + 1] + PDIR.y * h; p[k * 3 + 2] = r[k * 3 + 2] + PDIR.z * h; }
  PAT.geometry.attributes.position.needsUpdate = true; PAT.geometry.computeVertexNormals(); }
// a point on the (displaced) skin, lifted along the outward direction
const SP = (u, v, lift = 0) => baseP(u, v).addScaledVector(PDIR, hAt(u, v) + lift);
// the shin carries the wound rigidly while walking
const _m1 = new THREE.Matrix4(), _m2 = new THREE.Matrix4(), _t = new THREE.Matrix4();
function shinMatrix() { const P = POSE.R, J0 = JOINT.R; const rot = (piv, ang) => new THREE.Matrix4().makeTranslation(piv.x, piv.y, piv.z).multiply(new THREE.Matrix4().makeRotationX(ang)).multiply(new THREE.Matrix4().makeTranslation(-piv.x, -piv.y, -piv.z));
  return rot(J0.hip, -P.h).multiply(rot(J0.knee, P.k)); }

// =====================================================================================================================
// THE STITCHES: one continuous running suture (blue nylon), over the top diagonally, under the skin straight across.
// The curved needle passes through each bite; then the thread is pulled tight and the gap closes.
// =====================================================================================================================
const NST = 10, U0 = -0.052, DU = 0.0115;
const ST = { done: 0, pass: 0, loose: 1, removed: new Array(NST + 1).fill(0), tail: 1, tailCut: 0, tailFall: 0, needle: 0 };
const bite = (u) => gapAt(u) + 0.0034;
const Lp = (k, lift = 0) => { const u = U0 + k * DU; return SP(u, vc(u) - bite(u), lift); };
const Rp = (k, lift = 0) => { const u = U0 + k * DU; return SP(u, vc(u) + bite(u), lift); };
function overArc(k, loose, pts, n = 14) { const a = Lp(k), b = Rp(k + 1); for (let i = 0; i <= n; i++) { const s = i / n, u = lerp(U0 + k * DU, U0 + (k + 1) * DU, s), v = lerp(vc(U0 + k * DU) - bite(U0 + k * DU), vc(U0 + (k + 1) * DU) + bite(U0 + (k + 1) * DU), s);
    const lift = -0.0004 + Math.sin(Math.PI * s) * (0.0009 + 0.0042 * loose) + (s < 0.1 || s > 0.9 ? -0.0004 : 0); pts.push(SP(u, v, lift)); } }
function underArc(k, pts, n = 8) { const a = Rp(k), b = Lp(k); for (let i = 1; i < n; i++) { const s = i / n, p = a.clone().lerp(b, s).addScaledVector(PDIR, -0.0028 * Math.sin(Math.PI * s) - 0.0006); pts.push(p); } }
// the curved needle (3/8 circle, Ø ≈ 19 mm, tapered, swaged end) — generic surgical needle
const NEEDLE = (() => { const g = new THREE.Group(); const r = 0.0095, pts = []; for (let i = 0; i <= 40; i++) { const a = -Math.PI * 0.375 * 2 * (i / 40); pts.push(V(Math.cos(a) * r, Math.sin(a) * r, 0)); }
  const geo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 60, 0.00042, 10, false); const p = geo.attributes.position, n = geo.parameters.tubularSegments;
  for (let i = 0; i < p.count; i++) { const seg = Math.floor(i / 11) / n; const c = pts[Math.round(seg * 40)]; const k = seg > 0.85 ? 1 - (seg - 0.85) / 0.15 : 1; p.setXYZ(i, c.x + (p.getX(i) - c.x) * k, c.y + (p.getY(i) - c.y) * k, p.getZ(i) * k); }
  geo.computeVertexNormals(); const m = new THREE.Mesh(geo, new THREE.MeshPhysicalMaterial({ color: 0xd8dde3, metalness: 1, roughness: 0.22 })); m.castShadow = true; g.add(m);
  g.userData = { r, eye: pts[0].clone(), tip: pts[40].clone() }; WOUND.add(g); g.visible = false; return g; })();
// needle pose for pass k at s∈[0,1]: rotates about an axis along the wound through a centre above the skin, tip enters right, exits left
function needlePose(k, s) { const u = U0 + k * DU, R0 = Rp(k), L0 = Lp(k), mid = R0.clone().lerp(L0, 0.5), half = R0.distanceTo(L0) / 2, r = NEEDLE.userData.r, up = Math.sqrt(Math.max(r * r - half * half, 0));
  const C = mid.clone().addScaledVector(PDIR, up); const across = L0.clone().sub(R0).normalize(); const nrm = PDIR.clone();
  // in the plane (across, nrm): angle of R0 and L0 seen from C
  const ang = (p) => { const d = p.clone().sub(C); return Math.atan2(d.dot(nrm), d.dot(across)); }; const aR = ang(R0), aL = ang(L0) + TAU * (ang(L0) < aR ? 1 : 0);
  const tipA = lerp(aR - 0.35, aL + 1.9, s); // tip sweeps from above R, through the skin, out past L
  const M = new THREE.Matrix4().makeBasis(across, nrm, across.clone().cross(nrm)); NEEDLE.position.copy(C); NEEDLE.quaternion.setFromRotationMatrix(M);
  // local needle points lie on angles 0 (eye) … −3π/4 (tip): rotate so the tip sits at tipA
  NEEDLE.rotateZ(tipA + Math.PI * 0.75); NEEDLE.updateMatrix(); return NEEDLE.userData.eye.clone().applyMatrix4(NEEDLE.matrix); }
const THREAD = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshPhysicalMaterial({ color: 0x1b3f9e, roughness: 0.25, clearcoat: 0.8, clearcoatRoughness: 0.2, sheen: 0.4, sheenColor: new THREE.Color(0x6b8cff) }));
THREAD.castShadow = true; THREAD.frustumCulled = false; WOUND.add(THREAD);
const PIECES = new THREE.Group(); WOUND.add(PIECES);           // cut stitches flying off at removal
const TAILG = new THREE.Mesh(new THREE.BufferGeometry(), THREAD.material); TAILG.castShadow = true; TAILG.frustumCulled = false; WOUND.add(TAILG);
function threadPath() { const pts = [Lp(0, 0.0004).addScaledVector(PU, -0.0015)]; pts.push(Lp(0, -0.0003));   // knot end at the top
  const full = Math.floor(ST.done); for (let k = 0; k < Math.min(full, NST); k++) { if (ST.removed[k] > 0) { pts.push(Rp(k + 1, -0.002)); continue; } overArc(k, ST.loose, pts); underArc(k + 1, pts); }
  return pts; }
function updateThread() { const key = JSON.stringify([ST, WS.gap, WS.sw]); if (THREAD.userData.key === key) return; THREAD.userData.key = key;
  const pts = threadPath(); let eye = null;
  if (ST.done < NST && ST.needle > 0) { const k = Math.floor(ST.done); const s = ST.done - k;   // s: 0–0.55 over the top toward the next bite, 0.55–1 the needle pass
    if (s < 0.55) { const a = k === 0 ? Lp(0) : Lp(k), b = Rp(k + 1), q = s / 0.55; const tmp = []; overArc(k, 1, tmp); const n = Math.max(2, Math.round(q * (tmp.length - 1))); pts.push(...tmp.slice(0, n)); eye = tmp[n - 1].clone().addScaledVector(PDIR, 0.001 + 0.006 * Math.sin(Math.PI * q));
      NEEDLE.visible = true; const e0 = needlePose(k + 1, 0); NEEDLE.position.add(eye.clone().sub(e0)); NEEDLE.updateMatrix(); }
    else { const q = (s - 0.55) / 0.45; const tmp = []; overArc(k, 1, tmp); pts.push(...tmp); eye = needlePose(k + 1, q); NEEDLE.visible = true; } pts.push(eye); }
  else NEEDLE.visible = false;
  // the free end: from the last bite out to the right (to the needle, off-screen) until it is snipped
  if (ST.done >= NST && ST.tail > 0 && !ST.tailCut) { const last = pts[pts.length - 1]; const far = last.clone().addScaledVector(PW, 0.08).addScaledVector(PU, -0.03).addScaledVector(PDIR, 0.02 * ST.tail); pts.push(last.clone().lerp(far, 0.3).addScaledVector(PDIR, 0.004), far); }
  if (pts.length < 2) { THREAD.visible = false; return; } THREAD.visible = true;
  const segs = Math.min(1600, pts.length * 4); THREAD.geometry.dispose(); THREAD.geometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, "centripetal"), segs, 0.00033, 8, false);
  // the snipped tail, falling away
  if (ST.tailCut) { const last = pts[pts.length - 1], f = ST.tailFall; const t0 = []; for (let i = 0; i <= 12; i++) { const s = i / 12; t0.push(last.clone().addScaledVector(PW, 0.004 + 0.07 * s).addScaledVector(PU, -0.025 * s - 0.06 * f * f).addScaledVector(PDIR, 0.006 * Math.sin(s * 3) + 0.02 * f)); }
    TAILG.visible = f < 1; TAILG.geometry.dispose(); TAILG.geometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(t0), 40, 0.00033, 8, false); } else TAILG.visible = false; }
// removal: each over-the-top stitch is snipped and lifted away
function updateRemoval() { while (PIECES.children.length) { const c = PIECES.children.pop(); c.geometry.dispose(); }
  for (let k = 0; k < NST; k++) { const r = ST.removed[k]; if (r <= 0) continue; if (r >= 1) continue; const tmp = []; overArc(k, 0, tmp, 10); const lift = PDIR.clone().multiplyScalar(0.03 * r * r).addScaledVector(PW, 0.02 * r);
    const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(tmp.map((p) => p.clone().add(lift))), 24, 0.00033, 6, false); const m = new THREE.Mesh(g, THREAD.material); PIECES.add(m); } }

// the scissors (Printables #88179, CC BY): two blades turning about the pivot (found at x = 13 mm, y = −1 mm)
const SCI = await (async () => { const d = await (await fetch("ref/scissors.json")).json(); const mk = (o) => { const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(o.v, 3)); g.setIndex(o.f); g.translate(-0.013, 0.001, 0); g.computeVertexNormals(); return g; };
  const steel = new THREE.MeshPhysicalMaterial({ color: 0xcfd5dc, metalness: 1, roughness: 0.18, clearcoat: 0.3 }); const grp = new THREE.Group(); const bg = mk(d.blade);
  const a = new THREE.Mesh(bg, steel), b = new THREE.Mesh(bg, steel); bg.rotateZ(Math.PI); b.scale.set(1, -1, -1); a.position.z = 0.0019; b.position.z = -0.0019; a.castShadow = b.castShadow = true;
  const pin = new THREE.Mesh(mk(d.pin), steel); grp.add(a, b, pin); grp.scale.setScalar(0.72); grp.userData = { a, b }; WOUND.add(grp); grp.visible = false; return grp; })();
function scissors(open, pos, q) { SCI.visible = true; SCI.position.copy(pos); SCI.quaternion.copy(q); SCI.userData.a.rotation.z = open * 0.32; SCI.userData.b.rotation.z = -open * 0.32; }
