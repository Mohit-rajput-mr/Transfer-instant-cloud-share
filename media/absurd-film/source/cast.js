// THE CAST: three real rigged people (Microsoft Rocketbox, MIT) with their facial rigs — our hero (Male_Adult_16, blue tee
// and jeans), the neighbour (Male_Adult_12, denim jacket) and the dentist (Medical_Male_01, all white) — moved by Rocketbox
// motion capture, hands placed by two-bone IK, faces by face.js. Two shaders on the hero: the SHAVE (scalp revealed where the
// clipper has passed) and the DENTIST SWEEP (his tee and jeans turn clinic-white from the head down).
import { THREE, H } from "./kit/hd.js";
import { loadAvatar, HTEXP } from "./kit/humans.js";
import { face, faceRig, EXPR, mix } from "./face.js";
export { face, EXPR, mix, HTEXP };
const { V, clamp } = H;
const scene = H.scene;

export const HERO = await loadAvatar("rocketbox-male16", { name: "hero" });
export const NB = await loadAvatar("rb-neighbor", { name: "neighbor" });
export const DOC = await loadAvatar("rb-dentist", { name: "dentist" });
export const PEOPLE = [HERO, NB, DOC];
// comedy faces: each one its own caricature (big head on a real body, the way funny 3D shorts do it)
HERO.cari = { head: 1.24, eye: 1.2, nose: 1.3, jaw: 1.0, cheek: 1.15, brow: 1.2, k: 1.6 };   // wide-eyed innocent goof
NB.cari = { head: 1.2, eye: 1.1, nose: 1.85, jaw: 1.3, cheek: 1.3, brow: 1.4, k: 1.7 };       // big nose, lantern chin, bushy brows
DOC.cari = { head: 1.2, eye: 1.15, nose: 1.4, jaw: 1.15, cheek: 1.2, brow: 1.3, k: 1.6 };      // bug-eyed mad dentist
for (const P of PEOPLE) { scene.add(P.root); P.root.visible = false; faceRig(P); }
const RB = (P, n, o) => P.clip("rocketbox/" + n, o);
export const C = {
  H: { idle: await RB(HERO, "m_idle_breathe_01"), walk: await RB(HERO, "m_walk_neutral"), look: await RB(HERO, "m_idle_look_around_01"), nerv: await RB(HERO, "m_idle_nervous_01"), cheer: await RB(HERO, "m_cheer_01") },
  N: { idle: await RB(NB, "m_idle_breathe_01"), wave: await RB(NB, "m_wave_01"), cheer: await RB(NB, "m_cheer_01") },
  D: { idle: await RB(DOC, "m_idle_breathe_01"), nerv: await RB(DOC, "m_idle_nervous_01"), crouch: await RB(DOC, "m_crouch_idle") },
};

// ---------- the hero's shaders ----------
export const SHAVE = { value: 0 };   // 0 … 3: three clipper passes (middle, left, right), each front → back
export const SWEEP = { value: 3 };   // world height of the white line; clothes above it are white (3 = none, -0.2 = all)
export const SWEEPK = { value: 0 };  // glow on the line
{
  const m = HERO.mats.head; const prev = m.onBeforeCompile;
  m.onBeforeCompile = (sh, r) => { prev(sh, r); sh.uniforms.uShave = SHAVE;
    // the hair on this head is modelled as volume (a raised cap): once a strip is shaved, its vertices are pulled onto a smooth
    // skull ellipsoid so the bald head is round and clean, not a skin-coloured haircut
    const SK = `uniform float uShave;
      float hairM(vec3 b, float soft) { float back = smoothstep(0.0, -0.035, b.z); float hl = mix(1.725, 1.555, back);
        float side = smoothstep(0.058, 0.072, abs(b.x)) * (1.0 - back); hl = mix(hl, 1.64, side);
        float ear = smoothstep(0.079, 0.083, abs(b.x)) * step(b.y, 1.69);
        return smoothstep(hl - soft, hl + soft, b.y) * (1.0 - ear); }
      float shaved(vec3 b) { float u = clamp((0.95 - atan((b.z - 0.02) / 0.10, (b.y - 1.66) / 0.15)) / 2.6, 0.0, 1.0);
        float strip = abs(b.x) < 0.028 ? 0.0 : (b.x > 0.0 ? 1.0 : 2.0); return smoothstep(u - 0.04, u + 0.04, uShave - strip); }
      const vec3 SKC = vec3(0.0, 1.66, 0.02); const vec3 SKR = vec3(0.089, 0.128, 0.097);
      vec3 skullP(vec3 b) { vec3 d = (b - SKC) / SKR; return SKC + SKR * d / max(length(d), 1e-4); }
      vec3 skullN(vec3 b) { vec3 d = (b - SKC) / SKR; return normalize(d / SKR); }`;
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vB;\n" + SK)
      .replace("#include <beginnormal_vertex>", `#include <beginnormal_vertex>
        { vec3 b0 = vec3(position.x, position.z, -position.y) * 0.01; float m = hairM(b0, 0.04) * shaved(b0) * smoothstep(SKC.y - 0.07, SKC.y, b0.y);
          vec3 nB = skullN(b0); objectNormal = normalize(mix(objectNormal, vec3(nB.x, -nB.z, nB.y), m)); }`)
      .replace("#include <begin_vertex>", `#include <begin_vertex>
        vB = vec3(position.x, position.z, -position.y) * 0.01;
        { float m = hairM(vB, 0.04) * shaved(vB) * smoothstep(SKC.y - 0.07, SKC.y, vB.y); vec3 sp = mix(vB, skullP(vB), m); transformed = vec3(sp.x, -sp.z, sp.y) * 100.0; }`);
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vB; uniform float uShave;").replace("#include <dithering_fragment>", `#include <dithering_fragment>
      // scalp: everything above the hairline (lower at the back, at the temples), not the ears
      float back = smoothstep(0.0, -0.035, vB.z); float hl = mix(1.725, 1.555, back);
      float side = smoothstep(0.058, 0.072, abs(vB.x)) * (1.0 - back); hl = mix(hl, 1.64, side);
      float ear = smoothstep(0.079, 0.083, abs(vB.x)) * step(vB.y, 1.69);
      float hair = smoothstep(hl - 0.03, hl + 0.012, vB.y) * (1.0 - ear);
      // clipper passes: pass 0 = middle strip, 1 = left (+x), 2 = right; each runs front (u = 0) to back (u = 1)
      float u = clamp((0.95 - atan((vB.z - 0.02) / 0.10, (vB.y - 1.66) / 0.15)) / 2.6, 0.0, 1.0);
      float strip = abs(vB.x) < 0.028 ? 0.0 : (vB.x > 0.0 ? 1.0 : 2.0);
      float done = smoothstep(u - 0.04, u + 0.04, uShave - strip);
      float m = hair * done;
      vec3 skin = vec3(0.55, 0.33, 0.245) * (0.85 + 0.3 * dot(diffuseColor.rgb, vec3(0.3, 0.5, 0.2)));
      float st = fract(sin(dot(floor(vB * 2600.0), vec3(12.9898, 78.233, 37.719))) * 43758.5453);
      vec3 bald = skin * (1.0 - 0.16 * step(0.82, st));
      gl_FragColor.rgb = mix(gl_FragColor.rgb, gl_FragColor.rgb / max(diffuseColor.rgb, vec3(0.02)) * bald * 1.04, m);`); };
  m.customProgramCacheKey = () => "hero-head"; m.needsUpdate = true;
  const b = HERO.mats.body; const prevB = b.onBeforeCompile;
  b.onBeforeCompile = (sh, r) => { prevB(sh, r); sh.uniforms.uSweep = SWEEP; sh.uniforms.uSweepK = SWEEPK;
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying float vWy;").replace("#include <project_vertex>", "#include <project_vertex>\nvWy = (modelMatrix * vec4(transformed, 1.0)).y;");
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying float vWy; uniform float uSweep, uSweepK;").replace("#include <color_fragment>", `#include <color_fragment>
      { vec3 c = diffuseColor.rgb; float skin = smoothstep(0.02, 0.08, c.r - c.b) * smoothstep(0.0, 0.03, c.r - c.g);   // arms, hands
        float cloth = (1.0 - skin) * smoothstep(0.1, 0.16, vWy);                          // tee + jeans (skin and shoes stay)
        float lum = dot(c, vec3(0.3, 0.55, 0.15));
        float on = smoothstep(uSweep - 0.02, uSweep + 0.02, vWy) * cloth;
        diffuseColor.rgb = mix(c, vec3(0.84, 0.86, 0.87) * (0.72 + 1.6 * lum), on); }`).replace("#include <dithering_fragment>", `#include <dithering_fragment>
      gl_FragColor.rgb += vec3(0.6, 0.95, 1.0) * uSweepK * (1.0 - smoothstep(0.0, 0.05, abs(vWy - uSweep)));`); };
  b.customProgramCacheKey = () => "hero-body"; b.needsUpdate = true;
}

/** place a person: root at p facing yaw (0 = +z), posed by clip layers, face expression f */
export function pose(P, p, yaw, layers, f = {}, { travel = false } = {}) {
  P.root.visible = true; P.root.position.copy(p); P.root.rotation.set(0, yaw, 0); P.root.updateMatrixWorld(true);
  P.play(layers, { keepTravel: travel });
  face(P, f);
}
export const yawTo = (a, b) => Math.atan2(b.x - a.x, b.z - a.z);
/** a point in the person's own frame (x = his left, y = up, z = forward) → world */
export const local = (P, x, y, z) => P.root.localToWorld(V(x, y, z));
/** a direction in the person's own frame → world (IK pole: the way the elbow / knee should point) */
export const dir = (P, x, y, z) => V(x, y, z).applyQuaternion(P.root.getWorldQuaternion(new THREE.Quaternion()));
/** rotate a bone about the person's own axes (x = his left, y = up, z = forward), radians, on top of the pose */
export function rot(P, n, x = 0, y = 0, z = 0) { const b = P.bones[n]; const rq = P.root.getWorldQuaternion(new THREE.Quaternion());
  const q = rq.clone().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z, "YXZ"))).multiply(rq.clone().invert());
  const pq = b.parent.getWorldQuaternion(new THREE.Quaternion()); b.quaternion.copy(pq.invert().multiply(q.multiply(b.getWorldQuaternion(new THREE.Quaternion())))); b.updateMatrixWorld(true); }
/** seat a person: pelvis onto a seat point, feet onto foot points (IK, knees up), back reclined by lean (rad) */
export function sit(P, hip, feetL, feetR, lean = 0) { P.root.updateMatrixWorld(true);
  const pel = P.bones["Bip01 Pelvis"]; const wp = pel.getWorldPosition(V(0, 0, 0)); const d = hip.clone().sub(wp); P.root.position.add(d); P.root.updateMatrixWorld(true);
  const up = dir(P, 0, 0.6, 0.8); P.ik("L", "leg", feetL, up); P.ik("R", "leg", feetR, up);
  if (lean) { rot(P, "Bip01 Spine", -lean * 0.5); rot(P, "Bip01 Spine1", -lean * 0.3); rot(P, "Bip01 Head", lean * 0.4); } }
/** curl all fingers of a hand (0 open … 1 fist), thumb a bit less */
export function grip(P, sd, k) { for (let f = 0; f < 5; f++) for (const j of ["", "1", "2"]) { const b = P.bones[`Bip01 ${sd} Finger${f}${j}`]; if (!b) continue; b.rotateZ((f === 0 ? -0.5 : -1.25) * k * (j === "" ? 0.8 : 1)); } P.root.updateMatrixWorld(true); }
/** turn the head (yaw, pitch in radians, on top of the clip) */
export function headTurn(P, yaw = 0, pitch = 0, roll = 0) { const h = P.bones["Bip01 Head"], n = P.bones["Bip01 Neck"];
  for (const [b, k] of [[n, 0.4], [h, 0.6]]) { const pq = b.parent.getWorldQuaternion(new THREE.Quaternion()); const rq = P.root.getWorldQuaternion(new THREE.Quaternion());
    const want = rq.clone().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(pitch * k, yaw * k, roll * k, "YXZ"))).multiply(rq.clone().invert()).multiply(b.getWorldQuaternion(new THREE.Quaternion()));
    b.quaternion.copy(pq.invert().multiply(want)); b.updateMatrixWorld(true); } }
/** keep a prop on the head: o follows the Head bone with an offset given in the head's rest frame (avatar axes) */
export function onHead(P, o, off = V(0, 0, 0), rot = new THREE.Euler()) {
  const h = P.bones["Bip01 Head"]; const hq = h.getWorldQuaternion(new THREE.Quaternion()).multiply(P._hq0);   // head rest frame → now
  o.position.copy(h.getWorldPosition(V(0, 0, 0)).add(off.clone().multiplyScalar(P.cari?.head || 1).applyQuaternion(hq))); o.quaternion.copy(hq).multiply(new THREE.Quaternion().setFromEuler(rot)); }
/** a hand holding an object: o placed at the hand (palm) with an offset in the hand bone's frame */
export function inHand(P, sd, o, off = V(0, 0, 0), rot = new THREE.Euler()) { const h = P.bones[`Bip01 ${sd} Hand`]; h.updateMatrixWorld(true);
  const q = h.getWorldQuaternion(new THREE.Quaternion()); o.position.copy(h.getWorldPosition(V(0, 0, 0)).add(off.clone().applyQuaternion(q))); o.quaternion.copy(q).multiply(new THREE.Quaternion().setFromEuler(rot)); }
