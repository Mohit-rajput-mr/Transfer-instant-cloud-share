import { THREE, H } from "./kit/hd.js";
import { buildEngine, pose, CLIP, XC, DECK } from "./engine4.js";
const { V } = H;
const eng = buildEngine(); H.scene.add(eng.E);
H.floor.position.y = -0.2;
Object.assign(H.key.shadow.camera, { left: -0.6, right: 0.6, top: 0.6, bottom: -0.6, near: 0.5, far: 8 }); H.key.shadow.camera.updateProjectionMatrix(); H.key.position.set(1.2, 2.5, 1.6); H.key.target.position.set(0, 0.1, 0);
H.rimA.position.set(-2, 1.5, -1.5); H.rimB.position.set(2, 1, -2);
window.FADEIN = 0;
const shots = [
  [V(0.9, 0.7, 1.5), V(0, 0.12, 0), 30, 10],
  [V(0.25, 0.3, 1.9), V(0, 0.12, 0), 30, 0],
  [V(-1.3, 0.25, 0.25), V(XC[0], 0.15, 0), 28, "x0"],
  [V(-0.75, 0.3, 0.35), V(XC[0], 0.25, 0), 26, "x0"],
  [V(-1.2, 0.4, 1.0), V(0, 0.1, 0), 30, 10],
  [V(1.2, 0.3, -1.0), V(0, 0.1, 0), 30, 10],
  [V(-0.9, DECK + 0.05, 0.0), V(XC[0], DECK + 0.05, 0), 16, "x0", true],
  [V(-0.9, DECK + 0.05, 0.4), V(XC[0], DECK + 0.05, 0), 16, "x0", true],
  [V(-0.6, DECK - 0.1, 0.0), V(XC[0], DECK - 0.1, 0), 30, "x0", true],
];
H.cam.near = 0.02; H.cam.far = 30; H.cam.updateProjectionMatrix();
H.frame("", async (t) => {
  const i = Math.min(shots.length - 1, Math.floor(t)); const [p, tg, fov, cut, bare] = shots[i];
  for (const k of ["piston", "rod", "charge", "crank", "plug", "coils"]) (eng.parts[k] || []).forEach((o) => (o.visible = !bare));
  if (cut === "x0") { CLIP.normal.set(1, 0, 0); CLIP.constant = -XC[0]; } else { CLIP.normal.set(0, 0, -1); CLIP.constant = cut; }
  for (const k of ["belt", "front", "alt", "wpump", "serp"]) (eng.parts[k] || []).forEach((o) => (o.visible = cut !== "x0"));
  pose(eng, 380 + (t % 1) * 720 * 0 + i * 37, t);
  H.look(p, tg, fov);
});
window.ENG = eng; window.THREE = THREE;
await H.ready();
