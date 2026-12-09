// ROCK: a cutaway block of the Earth (units = km). Two uses, one shader:
//  mode 0 — the Japan Trench: the Pacific plate (sediment, basalt crust, mantle) dives under Tōhoku at ~12°; the locked
//           patch glows, then slips (uSnap): the overriding wedge springs up and seaward, the sea floor lifts, a rupture
//           flash and the first wave fronts leave the hypocentre.
//  mode 1 — the two waves: flat strata, a P wave (push–pull along the path, fast, small) and an S wave (side-to-side,
//           slower, big, red) travelling from the source on the left to a house and a railway on the right.
import { THREE, H } from "./kit/hd.js";
import { NOISE, V } from "./common.js";
export const ROCK = new THREE.Group(); ROCK.visible = false; H.scene.add(ROCK);
export const X0 = -40, X1 = 40, YB = -32, ZW = 14;
export const TRENCH = -26, COAST = 22, HYPO = V(-6, -24, ZW / 2);
export const rockU = { uMode: { value: 0 }, uSnap: { value: 0 }, uLock: { value: 0 }, uT: { value: 0 }, uP: { value: -10 }, uS: { value: -10 }, uSrc: { value: new THREE.Vector2(HYPO.x, HYPO.y) }, uKP: { value: 0.35 }, uKS: { value: 1.2 }, uRing: { value: 0 } };
const TOP = `
float topY(float x, float mode){ if (mode > 0.5) return 0.0;
  float sea = mix(-7.2, -0.2, smoothstep(${TRENCH}.0, ${COAST}.0, x)); sea += -1.6 * exp(-pow((x - ${TRENCH}.0) / 3.0, 2.0));
  return x > ${COAST}.0 ? 0.25 + 0.9 * smoothstep(${COAST}.0, 40.0, x) : sea; }
float faultY(float x){ return -7.0 - max(x - ${TRENCH}.0, 0.0) * 0.21 - max(x - 5.0, 0.0) * 0.12; }`;
const DISP = `
uniform float uMode, uSnap, uT, uP, uS, uKP, uKS; uniform vec2 uSrc;
vec3 disp(vec3 p){ vec3 d = vec3(0.0);
  if (uMode < 0.5) {   // elastic rebound: the wedge above the fault springs seaward and up near the trench
    float above = smoothstep(-0.3, 0.3, p.y - faultY(p.x));
    float zone = smoothstep(${TRENCH}.0 - 4.0, ${TRENCH}.0 + 6.0, p.x) * (1.0 - smoothstep(0.0, 30.0, p.x));
    float lift = zone * smoothstep(-28.0, 0.0, p.y);
    d += above * vec3(-1.6, 1.2 * lift, 0.0) * uSnap;
    d += (1.0 - above) * vec3(0.7, -0.15, 0.0) * uSnap * smoothstep(-30.0, -10.0, p.y);
  }
  vec2 r = p.xy - uSrc; float dist = length(r); vec2 dir = r / max(dist, 0.001); vec2 perp = vec2(-dir.y, dir.x);
  float pk = exp(-pow((dist - uP) / 1.6, 2.0)) * sin((dist - uP) * 2.4);   // P: a short push–pull packet along the path
  float sk = exp(-pow((dist - uS) / 3.0, 2.0)) * sin((dist - uS) * 1.15);  // S: a longer side-to-side packet
  d.xy += dir * pk * uKP + perp * sk * uKS;
  return d; }`;
export { TOP };
// block geometry: a subdivided box whose top follows the sea floor / land
const geo = new THREE.BoxGeometry(X1 - X0, 1, ZW, 220, 90, 30);
{ const p = geo.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i) + (X0 + X1) / 2, k = p.getY(i) + 0.5;
    const top = x > COAST ? 0.25 + 0.9 * THREE.MathUtils.smoothstep(x, COAST, 40) : THREE.MathUtils.lerp(-7.2, -0.2, THREE.MathUtils.smoothstep(x, TRENCH, COAST)) - 1.6 * Math.exp(-(((x - TRENCH) / 3) ** 2));
    p.setXYZ(i, x, YB + (top - YB) * k, p.getZ(i) + ZW / 2); } geo.computeVertexNormals(); }
export const rockMat = new THREE.ShaderMaterial({ uniforms: rockU,
  vertexShader: `${TOP} ${DISP} varying vec3 vP, vW, vN; uniform float uMode2;
    void main(){ vP = position; vec3 p = position + disp(position) * (uMode > 0.5 ? 1.0 : 1.0); vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(p, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
  fragmentShader: `${TOP} uniform float uMode, uSnap, uLock, uT, uP, uS, uRing; uniform vec2 uSrc; varying vec3 vP, vW, vN; ${NOISE}
    vec3 strata(vec2 q){   // layered rock with noise-warped bedding and grain
      float w = fbm(q * vec2(0.08, 0.3)) * 3.0; float y = q.y + w;
      float b = fract(y / 2.3); float id = floor(y / 2.3);
      vec3 a = mix(vec3(0.55,0.42,0.3), vec3(0.36,0.3,0.25), hs(vec2(id, 3.0)));
      a = mix(a, vec3(0.62,0.5,0.34), step(0.72, hs(vec2(id, 9.0))) * 0.7);
      a = mix(a, vec3(0.3,0.31,0.3), step(0.85, hs(vec2(id, 5.0))) * 0.8);
      a *= 0.82 + 0.18 * smoothstep(0.0, 0.1, b) + 0.16 * (fbm(q * 0.7) - 0.5);
      return a; }
    void main(){ vec3 n = normalize(cross(dFdx(vW), dFdy(vW)));
      vec2 q = vP.xy; vec3 c;
      float topv = topY(q.x, uMode); float isTop = step(topv - 0.35, q.y) * step(0.6, n.y);
      if (uMode < 0.5) {
        float f = faultY(q.x); float below = step(q.y, f);
        float ocean = below * step(${TRENCH}.0 - 14.0, q.x);
        vec3 crust = mix(vec3(0.12,0.13,0.14), vec3(0.2,0.21,0.21), fbm(q * 0.6));
        vec3 sed = vec3(0.52,0.46,0.36) * (0.9 + 0.2 * fbm(q * 3.0));
        vec3 mantle = mix(vec3(0.33,0.17,0.11), vec3(0.45,0.24,0.14), fbm(q * 0.6 + 4.0));
        float dd = f - q.y;                                   // depth below the top of the diving plate
        vec3 oc = dd < 0.6 ? sed : (dd < 7.0 ? crust : mantle);
        c = below > 0.5 ? oc : strata(q + vec2(0.0, 40.0));
        if (q.x < ${TRENCH}.0 && below < 0.5) c = q.y > topv - 0.6 ? sed : (q.y > topv - 7.0 ? crust : mantle);
        // the locked patch on the fault: glows before, flashes on the slip
        float onF = exp(-pow((q.y - f) / 0.35, 2.0)) * step(${TRENCH}.0, q.x) * (1.0 - smoothstep(10.0, 18.0, q.x));
        c = mix(c, vec3(1.0,0.35,0.12), onF * clamp(uLock * 0.8 + uSnap * (1.0 - uSnap) * 3.0, 0.0, 1.0));
        c += vec3(1.0,0.5,0.2) * onF * uSnap * exp(-uT * 0.0) * 0.0;
      } else {
        c = strata(q + vec2(0.0, 40.0));
        c = mix(c, vec3(0.36,0.42,0.22) * (0.8 + 0.4 * fbm(q * 4.0)), isTop);   // grass on top
      }
      if (isTop > 0.5 && uMode < 0.5 && q.x < ${COAST}.0) c = vec3(0.36,0.33,0.28) * (0.8 + 0.4 * fbm(q * 2.0));   // muddy sea floor
      if (isTop > 0.5 && uMode < 0.5 && q.x >= ${COAST}.0) c = vec3(0.3,0.4,0.2) * (0.8 + 0.4 * fbm(q * 3.0));
      // wave fronts drawn on the cut: P = thin light ring, S = thick red ring
      float dist = length(vP.xy - uSrc);
      float pk = exp(-pow((dist - uP) / 1.6, 2.0)) * sin((dist - uP) * 2.4), sk = exp(-pow((dist - uS) / 3.0, 2.0));
      c *= 1.0 + pk * 0.55;                                                   // P: squeezed rock lighter, stretched darker
      c = mix(c, vec3(0.7,0.12,0.06), clamp(sk, 0.0, 1.0) * 0.4 * smoothstep(1.0, 4.0, uS));            // S: the strong shaking, red
      c = mix(c, vec3(0.85,0.82,0.78), smoothstep(0.12, 0.04, abs(dist - uP)) * step(0.5, uP) * 0.6);   // a thin crisp line on the P front (no glow)
      c += vec3(1.0,0.4,0.15) * exp(-dist * dist * 0.08) * uRing * 0.0;   // no glow blob (owner: cartoonish)
      float l = 0.5 + 0.55 * max(dot(n, normalize(vec3(-0.4, 0.8, 0.6))), 0.0);
      gl_FragColor = vec4(pow(c, vec3(1.25)) * l * 1.1, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` });
export const BLOCK = new THREE.Mesh(geo, rockMat); ROCK.add(BLOCK);
// sea over the trench: a glassy layer from the sea floor up to sea level
export const SEA = new THREE.Mesh(new THREE.BoxGeometry(COAST - X0, 9, ZW), new THREE.MeshPhysicalMaterial({ color: 0x1c6ea4, transparent: true, opacity: 0.42, roughness: 0.08, metalness: 0, depthWrite: false }));
SEA.position.set((X0 + COAST) / 2, -4.5, ZW / 2); SEA.renderOrder = 2; ROCK.add(SEA);
const seaTop = new THREE.Mesh(new THREE.PlaneGeometry(COAST - X0, ZW, 80, 20), new THREE.MeshPhysicalMaterial({ color: 0x2a86c0, transparent: true, opacity: 0.55, roughness: 0.1, depthWrite: false }));
seaTop.rotation.x = -Math.PI / 2; seaTop.position.set((X0 + COAST) / 2, 0.01, ZW / 2); seaTop.renderOrder = 3; ROCK.add(seaTop);
export const seaTopMesh = seaTop;
// mode 1 props: a house and a short viaduct with a train on the right edge (km scale is exaggerated ×200 so they read)
export const TOWN = new THREE.Group(); ROCK.add(TOWN);
{ const k = 1.0; const wall = new THREE.MeshStandardMaterial({ color: 0xe8e2d4, roughness: 0.8 }), roof = new THREE.MeshStandardMaterial({ color: 0x3c4a58, roughness: 0.5 });
  const h = new THREE.Mesh(new THREE.BoxGeometry(2.2 * k, 1.5 * k, 1.8 * k), wall); h.position.set(30, 0.75 * k, ZW / 2 - 2); TOWN.add(h);
  const r = new THREE.Mesh(new THREE.CylinderGeometry(1.3 * k, 1.3 * k, 2.4 * k, 3), roof); r.rotation.z = Math.PI / 2; r.rotation.x = Math.PI / 2; r.scale.set(1, 1, 0.55); r.position.set(30, 1.5 * k + 0.35, ZW / 2 - 2); TOWN.add(r);
  const deck = new THREE.Mesh(new THREE.BoxGeometry(22, 0.35, 1.2), new THREE.MeshStandardMaterial({ color: 0xcfcfcb, roughness: 0.8 })); deck.position.set(29, 1.6, ZW / 2 + 3); TOWN.add(deck);
  for (let i = 0; i < 8; i++) { const pr = new THREE.Mesh(new THREE.BoxGeometry(0.35, 1.5, 0.5), deck.material); pr.position.set(19 + i * 2.9, 0.75, ZW / 2 + 3); TOWN.add(pr); }
  const tr = new THREE.Mesh(new THREE.BoxGeometry(12, 0.55, 0.6), new THREE.MeshStandardMaterial({ color: 0x0e8a76, roughness: 0.4 })); tr.position.set(27, 2.05, ZW / 2 + 3); TOWN.add(tr); }
// mode 1 block: flat-topped
const geo2 = new THREE.BoxGeometry(X1 - X0, -YB, ZW, 240, 90, 30); geo2.translate((X0 + X1) / 2, YB / 2, ZW / 2);
export const BLOCK2 = new THREE.Mesh(geo2, rockMat); BLOCK2.visible = false; ROCK.add(BLOCK2);
/** JS copy of the wave displacement (to move the house and train with the ground) */
export function dispJS(x, y) { const r = [x - rockU.uSrc.value.x, y - rockU.uSrc.value.y], dist = Math.hypot(r[0], r[1]) || 1e-3, dir = [r[0] / dist, r[1] / dist], perp = [-dir[1], dir[0]];
  const P = rockU.uP.value, S = rockU.uS.value; const pk = Math.exp(-(((dist - P) / 1.6) ** 2)) * Math.sin((dist - P) * 2.4), sk = Math.exp(-(((dist - S) / 3.0) ** 2)) * Math.sin((dist - S) * 1.15);
  return [dir[0] * pk * rockU.uKP.value + perp[0] * sk * rockU.uKS.value, dir[1] * pk * rockU.uKP.value + perp[1] * sk * rockU.uKS.value]; }
