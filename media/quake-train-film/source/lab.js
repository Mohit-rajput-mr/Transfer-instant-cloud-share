import { THREE, H } from "./kit/hd.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
const { V } = H;
import { makeTrain } from "./train.js";
const g = makeTrain(3); H.scene.add(g);
g.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(g); console.log("box", JSON.stringify(b.min), JSON.stringify(b.max));
const c = b.getCenter(new THREE.Vector3()), s = b.getSize(new THREE.Vector3());
window.B = { c, s };
H.floor.visible = true; H.key.intensity = 1.2; H.rimA.intensity = 0.5; H.rimB.intensity = 0.4; H.envK.value = 0.6;
H.frame("", async (t) => {
  const i = Math.floor(t);
  const n = V(6, 1.8, 0);
  const P = [[V(8, 2.2, 34), V(8, 1.6, 0), 40], [V(34, 1.4, 0.0), V(10, 1.4, 0), 30], [V(28, 5, 9), V(10, 1.2, 0), 45], [V(24, 1.0, 6), V(10, 1.3, 0), 50], [V(30, 8, -14), V(6, 0.5, 0), 45], [V(16, 0.8, 4.5), V(6, 1.8, 0), 60]][i % 6];
  H.look(P[0], P[1], P[2]); H.cam.far = 1000; H.cam.updateProjectionMatrix();
});
await H.ready();
