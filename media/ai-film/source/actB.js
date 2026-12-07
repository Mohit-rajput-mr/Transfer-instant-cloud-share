// ACT B — the phone playing this video, x-ray into its chip, and one continuous zoom: phone → die → CPU core → standard
// cells (lines b1–b5). Lives near the origin (y = -50) so the deep zoom keeps float precision (camera near plane follows
// the distance). Units: 1 unit = 10 cm at the phone (phone 0.15 m = 1.5), so the die (≈10 mm) is 0.1 and a cell row 0.0003.
import { THREE, H, RoundedBoxGeometry } from "./kit/hd.js";
import { G, R, DIE, irisMat, siliconMat, fmt, countUp } from "./common.js";
const { V, clamp, ease, smooth, out, lerp, win, prog, at, end, look, hudEl, hudShow } = H;
const TAU = Math.PI * 2;
const B = G("B"); B.position.set(0, -50, 0);
const O = V(0, -50, 0);                                                        // world origin of this set

// ---------------------------------------------------------------- the phone (generic, no brand)
const PW = 0.72, PH = 1.5, PD = 0.08;
const phone = new THREE.Group(); B.add(phone);
const frameMat = new THREE.MeshPhysicalMaterial({ color: 0x8d9299, metalness: 1, roughness: 0.22, clearcoat: 0.3 });
const backMat = new THREE.MeshPhysicalMaterial({ color: 0x1c2230, metalness: 0.2, roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.08, transparent: true });
const rr = (w, h, r) => { const s = new THREE.Shape(), x = -w / 2, y = -h / 2; s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h); s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r); s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y); return s; };
const ringShape = rr(PW, PH, 0.075); ringShape.holes.push(rr(PW - 0.024, PH - 0.024, 0.064));
const body = new THREE.Mesh(new THREE.ExtrudeGeometry(ringShape, { depth: PD - 0.01, bevelEnabled: true, bevelThickness: 0.005, bevelSize: 0.004, bevelSegments: 4, curveSegments: 24 }), frameMat); body.position.z = -PD / 2 + 0.005; phone.add(body);
const btn = new THREE.Mesh(new RoundedBoxGeometry(0.012, 0.16, 0.03, 2, 0.005), frameMat); btn.position.set(PW / 2 + 0.004, 0.28, 0); phone.add(btn);
const back = new THREE.Mesh(new RoundedBoxGeometry(PW - 0.012, PH - 0.012, 0.006, 4, 0.07), backMat); back.position.z = -PD / 2 - 0.001; phone.add(back);
// camera bump: three lenses with sapphire covers and metal rings, flash, mic hole
const bump = new THREE.Mesh(new RoundedBoxGeometry(0.3, 0.3, 0.02, 4, 0.06), new THREE.MeshPhysicalMaterial({ color: 0x232a36, metalness: 0.3, roughness: 0.2, clearcoat: 1 })); bump.position.set(-PW / 2 + 0.2, PH / 2 - 0.2, -PD / 2 - 0.012); phone.add(bump);
for (const [x, y] of [[-0.065, 0.065], [-0.065, -0.065], [0.065, 0]]) {
  const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.054, 0.024, 48), frameMat); ring.rotation.x = Math.PI / 2; ring.position.set(bump.position.x + x, bump.position.y + y, -PD / 2 - 0.028); phone.add(ring);
  const glass = new THREE.Mesh(new THREE.CircleGeometry(0.044, 48), new THREE.MeshPhysicalMaterial({ color: 0x05070c, metalness: 0.2, roughness: 0.02, clearcoat: 1, iridescence: 0.6, iridescenceThicknessRange: [200, 500] })); glass.rotation.y = Math.PI; glass.position.set(ring.position.x, ring.position.y, -PD / 2 - 0.0405); phone.add(glass);
}
// screen: a frame of this film, rendered live from the sand set (A1) into a texture
export const screenRT = new THREE.WebGLRenderTarget(540, 1124, { samples: 2 });
screenRT.texture.colorSpace = THREE.SRGBColorSpace;
export const screenMat = new THREE.MeshBasicMaterial({ map: screenRT.texture, toneMapped: false });
const screen = new THREE.Mesh(new THREE.PlaneGeometry(PW - 0.05, PH - 0.05), screenMat); screen.position.z = PD / 2 + 0.0015; phone.add(screen);
const glassFront = new THREE.Mesh(new RoundedBoxGeometry(PW - 0.008, PH - 0.008, 0.004, 4, 0.07), new THREE.MeshPhysicalMaterial({ color: 0x000000, roughness: 0.02, metalness: 0, transparent: true, opacity: 0.18, clearcoat: 1 })); glassFront.position.z = PD / 2 + 0.003; phone.add(glassFront);
const island = new THREE.Mesh(new RoundedBoxGeometry(0.17, 0.045, 0.002, 4, 0.022), new THREE.MeshBasicMaterial({ color: 0x000000 })); island.position.set(0, PH / 2 - 0.07, PD / 2 + 0.0035); phone.add(island);
// insides (shown in x-ray): logic board stack, battery pouch, SoC package with its die
const inside = new THREE.Group(); phone.add(inside);
const boardIn = new THREE.Mesh(new THREE.BoxGeometry(PW * 0.62, PH * 0.36, 0.012), new THREE.MeshStandardMaterial({ color: 0x0f3a2a, roughness: 0.5, metalness: 0.2 })); boardIn.position.set(-0.06, PH * 0.27, 0); inside.add(boardIn);
const batt = new THREE.Mesh(new RoundedBoxGeometry(PW * 0.78, PH * 0.5, 0.04, 3, 0.02), new THREE.MeshStandardMaterial({ color: 0x2a2c30, roughness: 0.6 })); batt.position.set(0, -PH * 0.2, 0); inside.add(batt);
const pkg = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.15, 0.012), new THREE.MeshStandardMaterial({ color: 0x15171b, roughness: 0.35, metalness: 0.4 })); pkg.position.set(0.02, PH * 0.26, -0.012); inside.add(pkg);
const lid = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.13, 0.004), H.metal(0xaab0b8, 0.35)); lid.position.set(0.02, PH * 0.26, -0.02); inside.add(lid);
const comps = new THREE.Group(); { const r = R(4); for (let i = 0; i < 40; i++) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.01 + r() * 0.04, 0.01 + r() * 0.05, 0.006 + r() * 0.006), new THREE.MeshStandardMaterial({ color: [0x1a1a1e, 0x7a5a3a, 0xb0b4b8][i % 3], roughness: 0.5, metalness: 0.3 })); m.position.set(-0.06 + (r() - 0.5) * PW * 0.58, PH * 0.27 + (r() - 0.5) * PH * 0.33, -0.01); if (Math.abs(m.position.x - 0.02) < 0.1 && Math.abs(m.position.y - PH * 0.26) < 0.1) continue; comps.add(m); } } inside.add(comps);
// the die itself, sitting where the SoC is: 0.1 × 0.1 (10 mm), its floorplan from common.js
const DS = 0.1, DIEP = V(0.02, PH * 0.26, -0.0185);
// ONE procedural die shader for the whole zoom: the floorplan texture far away, then finer and finer structure appears as
// the camera closes in (each layer fades in when its features are a few pixels wide, measured with fwidth): sub-blocks →
// standard-cell rows between power rails with poly gate fingers, diffusion and contacts (logic) / bit-cell grids (SRAM).
// A real 3 nm-class die has ~50 000 cell rows across 10 mm; we draw that many.
export const dieShader = (map, rows = 50000) => new THREE.ShaderMaterial({ uniforms: { map: { value: map }, uT: { value: 0 }, uGlow: { value: 0 }, uK: { value: 1 } }, transparent: true,
  vertexShader: `varying vec2 vU; varying vec3 vN, vV; void main(){ vU = uv; vec4 w = modelMatrix * vec4(position,1.0); vN = normalize(mat3(modelMatrix) * normal); vV = normalize(cameraPosition - w.xyz); gl_Position = projectionMatrix * viewMatrix * w; }`,
  fragmentShader: `uniform sampler2D map; uniform float uT, uGlow, uK; varying vec2 vU; varying vec3 vN, vV;
    float h1(float x){ return fract(sin(x * 91.7) * 43758.5); } float h2(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233))) * 43758.5); }
    void main(){
      vec3 base = texture2D(map, vU).rgb; float fw = max(fwidth(vU.x), fwidth(vU.y));
      bool sram = base.r > 0.25 && base.r > base.b * 1.8;
      // layer 1: sub-blocks (≈ 1/40 of the rows)
      float N1 = ${(rows / 40).toFixed(1)}; vec2 q1 = vU * N1; float k1 = smoothstep(2.0, 7.0, 1.0 / (N1 * fw));
      // up close the painted speckle would just blur into big squares: replace it by its local average + real structure —
      // placement bands of rows (each band a different cell density), vertical routing channels, then the row lines
      vec3 mean = texture2D(map, vU, 5.0).rgb; vec3 c = mix(base, mean, k1);
      float band = floor(q1.y), dens = h2(vec2(band, floor(q1.x * 0.25)));
      float chan = step(0.93, fract(q1.x * 0.5 + h1(band) ));
      vec3 bandC = mean * (0.75 + 0.6 * dens) * (1.0 - chan * 0.6);
      // individual rows of cells once a row is ≥ 1 px: each row broken into cell-length segments of different tone
      vec2 rq = vec2(vU.x * ${rows.toFixed(1)} / 7.0, vU.y * ${rows.toFixed(1)}); float seg = h2(floor(rq) + floor(rq.y) * 0.37);
      float gap = step(0.12, fract(rq.x + h1(floor(rq.y)))) * step(0.15, fract(rq.y)) * step(fract(rq.y), 0.85);
      float krow = smoothstep(0.9, 2.2, 1.0 / (${rows.toFixed(1)} * fw));
      vec3 rowC = bandC * (0.55 + 0.9 * seg) * (0.35 + 0.65 * gap);
      c = mix(c, mix(bandC, rowC, krow), k1 * (sram ? 0.3 : 0.9));
      // layer 2: cell rows
      float N = ${rows.toFixed(1)}; vec2 p = vU * N; float k2 = smoothstep(7.0, 16.0, 1.0 / (N * fw));   /* full cells only when a row is ≥ 7 px (no moiré) */
      float row = floor(p.y), fy = fract(p.y);
      vec3 cell;
      if (!sram) {
        float x = p.x * 6.0 + h1(row) * 50.0; float g = x / 6.5 + h1(row * 3.1) * 3.0; float cid = floor(g), fx = fract(g);
        float w = 0.5 + h1(cid + row * 17.0) * 0.5; float inCell = step(0.04, fx) * step(fx, 0.96 * w + 0.04);
        float rail = step(fy, 0.08) + step(0.92, fy);
        float dN = step(0.18, fy) * step(fy, 0.42), dP = step(0.58, fy) * step(fy, 0.82);
        float poly = step(abs(fract(x) - 0.5), 0.09) * step(0.12, fy) * step(fy, 0.88);
        cell = vec3(0.05, 0.06, 0.1);
        cell = mix(cell, vec3(0.36, 0.16, 0.55), dN * inCell); cell = mix(cell, vec3(0.12, 0.42, 0.34), dP * inCell);
        cell = mix(cell, vec3(0.9, 0.3, 0.25), poly * inCell * 0.85);
        float ct = step(length(vec2(fract(x) - 0.5, (fract(fy * 4.0) - 0.5) * 0.5)), 0.12) * (dN + dP) * inCell * step(0.5, h2(vec2(floor(x), row)));
        cell = mix(cell, vec3(1.0, 0.88, 0.55), ct);
        float m1 = step(abs(fract(fy * 7.0) - 0.5), 0.1) * step(0.6, h2(vec2(floor(x / 3.0), floor(fy * 7.0) + row * 9.0))) * step(0.15, fy) * step(fy, 0.85);
        cell = mix(cell, vec3(0.8, 0.55, 0.28), m1 * 0.9); cell = mix(cell, vec3(0.7, 0.72, 0.8), rail);
        float act = step(0.86, h2(vec2(cid, row) + floor(uT * 7.0))) * inCell * (dN + dP);   // cells switching right now
        cell += vec3(1.0, 0.65, 0.2) * act * uGlow * 1.6;
      } else {                                                                               // 6T SRAM bit-cell grid
        vec2 b = vec2(p.x * 2.4, p.y); vec2 fb = fract(b);
        cell = vec3(0.5, 0.38, 0.16);
        cell = mix(cell, vec3(0.85, 0.7, 0.35), step(0.15, fb.x) * step(fb.x, 0.45) * step(0.2, fb.y) * step(fb.y, 0.8));
        cell = mix(cell, vec3(0.28, 0.2, 0.08), step(abs(fb.y - 0.5), 0.05) + step(fb.x, 0.05));
        cell += vec3(1.0, 0.75, 0.3) * step(0.9, h2(floor(b) + floor(uT * 5.0))) * uGlow * 0.8;
      }
      c = mix(c, cell, k2);
      // thin-film colour that shifts with the viewing angle, plus a soft sheen
      float ndv = clamp(abs(dot(normalize(vN), normalize(vV))), 0.0, 1.0);
      vec3 film = 0.5 + 0.5 * cos(6.2831 * (vec3(0.0, 0.33, 0.67) + ndv * 1.6 + vU.x * 0.6));
      c = mix(c, c * film * 1.7, 0.22 * (1.0 - k2 * 0.7));
      c *= 0.75 + 0.5 * pow(1.0 - ndv, 2.0);
      gl_FragColor = vec4(c * 1.15, uK); }` });
const dieMat = dieShader(DIE.tex);
const dieM = new THREE.Mesh(new THREE.PlaneGeometry(DS, DS), dieMat); dieM.position.copy(DIEP); dieM.rotation.y = Math.PI; inside.add(dieM);
const core = DIE.get("P-core 1");
const coreC = V(DIEP.x - (core.x + core.w / 2 - 0.5) * DS, DIEP.y - (core.y + core.h / 2 - 0.5) * DS, DIEP.z);
const cellP = coreC.clone().add(V(-0.0021, -0.0013, 0));                      // where the deepest zoom lands (inside the core)

// ---------------------------------------------------------------- HUD: calculations counter + scale bar
hudEl("calc", `<div style="font:800 92px/1 D;color:#fff;text-align:center;letter-spacing:.01em;text-shadow:0 6px 30px rgba(0,0,0,.6)" id="calcN">0</div><div style="font:600 30px/1.4 M;color:#ffb347;text-align:center;letter-spacing:.2em;margin-top:10px">CALCULATIONS · ONE BLINK (0.3 s)</div>`, { left: "0px", right: "0px", top: "150px" });
hudEl("scale", `<div style="display:flex;align-items:center;gap:18px"><div id="sbar" style="height:8px;background:#fff;border-radius:4px;box-shadow:0 0 12px rgba(255,255,255,.5)"></div><div id="sTxt" style="font:700 40px/1 M;color:#fff"></div></div>`, { left: "70px", top: "1640px" });
function scaleBar(worldPerPx, metres) { // draws a bar of a round length that fits ~200–420 px at the current zoom
  const nice = [1e-8, 2e-8, 5e-8, 1e-7, 2e-7, 5e-7, 1e-6, 2e-6, 5e-6, 1e-5, 2e-5, 5e-5, 1e-4, 2e-4, 5e-4, 1e-3, 2e-3, 5e-3, 1e-2, 2e-2, 5e-2];
  const mPerPx = worldPerPx * metres; let best = nice[0]; for (const n of nice) if (n / mPerPx <= 420) best = n;
  H.$("sbar").style.width = (best / mPerPx).toFixed(0) + "px";
  H.$("sTxt").textContent = best >= 1e-3 ? `${best * 1e3} mm` : best >= 1e-6 ? `${Math.round(best * 1e6)} µm` : `${Math.round(best * 1e9)} nm`;
}

// ---------------------------------------------------------------- shots
function lights() {
  H.backdrop.visible = true; H.floor.visible = false; H.scene.fog = null;
  H.backdrop.material.uniforms.top.value.set(0x0d1220); H.backdrop.material.uniforms.bot.value.set(0x020306); H.backdrop.material.uniforms.hl.value.set(0x1a2438);
  H.key.color.set(0xfff4e8); H.key.intensity = 2.0; H.key.position.copy(O).add(V(3, 5, 6)); H.key.target.position.copy(O);
  Object.assign(H.key.shadow.camera, { left: -2, right: 2, top: 2, bottom: -2, near: 0.5, far: 20 }); H.key.shadow.camera.updateProjectionMatrix();
  H.rimA.intensity = 1.6; H.rimA.color.set(0x6fa8ff); H.rimA.position.copy(O).add(V(-4, 3, -3)); H.rimB.intensity = 1.2; H.rimB.color.set(0xffb070); H.rimB.position.copy(O).add(V(4, 2, -3));
  H.hemi.intensity = 0.3; H.envK.value = 1.0;
}
const W = (v) => v.clone().add(O);
/** b1: the phone plays this video; we pass through its back into the chip ("made billions of calculations") */
function b1(t, ta, tb, renderScreen) {
  if (renderScreen) renderScreen();                                         // the sand shot, into the phone's screen texture
  B.visible = true; lights(); const T = prog(t, ta, tb);
  phone.rotation.set(lerp(-0.25, 0.0, smooth(T)), lerp(0.55, Math.PI, smooth(prog(T, 0.35, 0.8))), lerp(0.08, 0, T));
  const xr = smooth(prog(T, 0.45, 0.8));                                    // x-ray: shell goes see-through, insides appear
  back.visible = body.visible = btn.visible = bump.visible = true; backMat.opacity = 1 - xr * 0.92;
  const lo = smooth(prog(T, 0.78, 1)); lid.visible = lo < 0.99; lid.position.set(0.02 + lo * 0.25, PH * 0.26 + lo * 0.1, -0.02 - lo * 0.5); lid.rotation.set(lo * 0.8, lo * 1.2, 0); frameMat.transparent = false; frameMat.opacity = 1; inside.visible = T > 0.4;
  screen.visible = glassFront.visible = island.visible = T < 0.75;
  dieMat.uniforms.uGlow.value = xr; dieMat.uniforms.uT.value = t;
  const p0 = V(0.35, 0.05, 3.6), p1 = V(-0.02 + 0.07, 0.39 + 0.17, 0.58);
  const k = smooth(prog(T, 0.3, 1)); const cp = W(p0.clone().lerp(p1, k)); const tg = W(V(lerp(0, -0.02, k), lerp(0, 0.39, k), 0));
  look(cp, tg, 34); H.cam.near = 0.01; H.cam.updateProjectionMatrix();
  // counter: a phone CPU does ~10^10 simple operations per second; a blink (0.3 s) → billions
  hudShow("calc", win(t, ta + 0.6, tb - 0.1, 0.3, 0.3)); H.$("calcN").textContent = fmt(countUp(t, ta + 0.6, tb - 0.6, 3_000_000_000));
  H.bloom.strength = 0.4;
}
/** b2–b5: the zoom. Camera height above the die falls exponentially: 0.6 → 0.00045 (≈1300×). */
function zoom(t, ta, tb, z0, z1, block = "P-core 1") {
  const bk = DIE.get(block); const coreC = V(DIEP.x - (bk.x + bk.w / 2 - 0.5) * DS, DIEP.y - (bk.y + bk.h / 2 - 0.5) * DS, DIEP.z), cellP = coreC.clone().add(V(-0.0021, -0.0013, 0));
  B.visible = true; lights(); phone.rotation.set(0, Math.PI, 0); inside.visible = true;
  back.visible = false; body.visible = btn.visible = true; bump.visible = false; frameMat.transparent = false; frameMat.opacity = 1; screen.visible = glassFront.visible = island.visible = false;
  const T = ease(prog(t, ta, tb)); const z = Math.exp(lerp(Math.log(z0), Math.log(z1), T));
  // die faces -z after the 180° turn; look at it from behind the phone (world -z side)
  phone.updateMatrixWorld(); const dieW = phone.localToWorld(DIEP.clone()), coreW = phone.localToWorld(coreC.clone()), cellW = phone.localToWorld(cellP.clone());
  const tgt = z > 0.03 ? dieW.clone().lerp(coreW, smooth(prog(0.08 - z, 0, 0.06))) : coreW.clone().lerp(cellW, smooth(prog(0.012 - z, 0, 0.011)));
  const cp = tgt.clone().add(V(z * 0.12, z * 0.3, z));
  look(cp, tgt, 34); H.cam.near = Math.max(1e-6, z * 0.05); H.cam.far = 200; H.cam.updateProjectionMatrix();
  lid.visible = false; dieMat.uniforms.uGlow.value = 1; dieMat.uniforms.uT.value = t;
  // scale bar: world units per screen pixel at the target distance
  const d = cp.distanceTo(tgt), wpp = 2 * d * Math.tan(34 * Math.PI / 360) / 1920;
  hudShow("scale", 1); scaleBar(wpp, 0.1);                                    // 1 unit = 0.1 m
  H.bloom.strength = 0.35;
}
/** j2: the phone you are watching this on — front view, screen playing the film */
function phoneShot(t, ta, tb, renderScreen, low = 0) {   // low: 0..1 drops the phone in frame (room for the guide headline)
  if (renderScreen) renderScreen();
  B.visible = true; lights(); const T = prog(t, ta, tb);
  phone.rotation.set(-0.1, lerp(-0.42, 0.22, smooth(T)), 0.03);
  back.visible = body.visible = btn.visible = bump.visible = true; backMat.opacity = 1; frameMat.transparent = false; frameMat.opacity = 1;
  inside.visible = false; lid.visible = false; screen.visible = glassFront.visible = island.visible = true;
  look(W(V(lerp(0.5, 0.2, T), 0.12 + 0.16 * low, lerp(3.6, 3.0, T) * (1 + 0.1 * low))), W(V(0, 0.02 + 0.16 * low, 0)), 34); H.cam.near = 0.01; H.cam.updateProjectionMatrix();
}
const blockWorld = (name) => { const bk = DIE.get(name); phone.updateMatrixWorld(); return phone.localToWorld(V(DIEP.x - (bk.x + bk.w / 2 - 0.5) * DS, DIEP.y - (bk.y + bk.h / 2 - 0.5) * DS, DIEP.z)); };
export const ACT_B = { groups: [B], b1, zoom, blockWorld, phone, screenRT, screenMat, phoneShot, dieMat, DIEP, DS, inside, O };
