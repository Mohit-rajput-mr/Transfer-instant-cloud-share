// HOW AN AIRCRAFT CARRIER LAUNCHES AND CATCHES JETS — one unbroken camera (work in progress: the world)
import { THREE, H } from "./kit/hd.js";
import { RGBELoader } from "./kit/lib/jsm/loaders/RGBELoader.js";
import { buildOcean } from "./ocean.js";
import { loadCarrier, loadJet, loadBoat, loadDestroyer, CV } from "./world.js";
import { nonSkid, buildCatapult, buildArrest, buildInside, buildCableMacro, CAT, LAND0, LDIR, LSIDE, WIRES } from "./detail.js";
const { V, clamp, ease, smooth, lerp, win, prog, at, end, look } = H;
const scene = H.scene;
window.FADEIN = 0.4; window.FADEOUT = 0.9; window.THREE = THREE; window.NOENDCARD = 1;
H.$("endc").style.display = "none";

// ---------------------------------------------------------------- the real sky (Poly Haven "Kloofendal 48d partly cloudy (pure sky)", CC0)
const HDR = await new RGBELoader().loadAsync("assets/sky.hdr");
HDR.generateMipmaps = true; HDR.minFilter = THREE.LinearMipmapLinearFilter; HDR.magFilter = THREE.LinearFilter; HDR.needsUpdate = true;
H.eqrTex = HDR; H.eqrU.uEqrRot.value = window.EQROT ?? 0;
const BG = HDR.clone(); BG.mapping = THREE.EquirectangularReflectionMapping; BG.needsUpdate = true;
scene.background = BG; scene.backgroundRotation = new THREE.Euler(0, window.BGROT ?? 0, 0);
H.backdrop.visible = false; H.floor.visible = false;
H.bloom.enabled = false; H.bloom.strength = 0;   // owner rule: no bloom, no glow halos
H.key.intensity = 2.6; H.key.color.set(0xfff0dc); H.hemi.intensity = 0.2; H.envK.value = 0.9;
H.rimA.intensity = 0; H.rimB.intensity = 0;
const SUN = V(0.45, 0.62, -0.64).normalize();

const ocean = buildOcean(HDR), OU = ocean.userData.U; scene.add(ocean);
OU.uSun.value.copy(SUN);
const carrier = await loadCarrier(); scene.add(carrier);
const CU = carrier.userData; window.DBGOUT = `deck ${CU.deckY.toFixed(2)} box ${CU.box.min.toArray().map((v) => v.toFixed(1))} ${CU.box.max.toArray().map((v) => v.toFixed(1))}`;
nonSkid(carrier); const D = CU.deckY;
const CP = buildCatapult(D); scene.add(CP.group); CP.jbd(1);
const AR = buildArrest(D); scene.add(AR.group);
const IN = buildInside(D, CU.box); scene.add(IN.group);
const CM = buildCableMacro(); scene.add(CM.group); CM.group.position.set(30, D + 0.5, -60);
const jet = await loadJet(); scene.add(jet); jet.position.set(CAT.x, D, CAT.z0 + 6);
const boat = await loadBoat(); scene.add(boat); boat.position.set(-260, -0.35, 520);
const dd = await loadDestroyer(); scene.add(dd); dd.position.set(420, 0, -300);
const SHIPV = 15;   // 30 knots
OU.uFlow.value.set(0, SHIPV);
OU.uShip.value.copy(carrier.matrixWorld).invert(); OU.uShipDim.value.set(CV.beam / 2, CU.box.min.z + 6, CU.box.max.z - 6);

H.frame("", async (t) => {
  if (window.DBG) for (const c of window.DBG) eval(c);
  OU.uTime.value = t;
  boat.updateMatrixWorld(true); OU.uBoat.value.copy(boat.matrixWorld).invert();
  const c = window.CC || { g: [0, 20, 0], d: 520, az: 0.7, el: 0.35, f: 32 };
  const dir = V(Math.sin(c.az) * Math.cos(c.el), Math.sin(c.el), Math.cos(c.az) * Math.cos(c.el));
  const g = V(...c.g); look(g.clone().addScaledVector(dir, c.d), g, c.f || 32);
  H.cam.near = Math.max(0.05, c.d * 0.01); H.cam.far = 40000; H.cam.updateProjectionMatrix();
  ocean.userData.follow(H.cam);
  const kd = SUN, d = c.d; H.key.position.copy(g).addScaledVector(kd, d * 3 + 50); H.key.target.position.copy(g); H.key.target.updateMatrixWorld();
  const sc = H.key.shadow.camera, s = Math.min(220, d * 0.9 + 10); Object.assign(sc, { left: -s, right: s, top: s, bottom: -s, near: 1, far: d * 6 + 400 }); sc.updateProjectionMatrix();
});
await H.ready();
