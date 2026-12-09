import { THREE, H } from "./kit/hd.js";
import { GLTFLoader } from "./kit/lib/jsm/loaders/GLTFLoader.js";
const C = ["14116da0", "1cd8895e", "ab944e1b", "0563c6e7", "803583f7"];
const gl = new GLTFLoader(); const G = [];
for (const c of C) { const o = (await gl.loadAsync(`cand/${c}.glb`)).scene; const b = new THREE.Box3().setFromObject(o), s = b.getSize(new THREE.Vector3());
  const L = Math.max(s.x, s.z); o.scale.multiplyScalar(5.3 / L); const b2 = new THREE.Box3().setFromObject(o), c2 = b2.getCenter(new THREE.Vector3()); o.position.sub(c2); o.position.y -= b2.min.y - c2.y; o.position.y += 0;
  const w = new THREE.Group(); w.add(o); w.updateMatrixWorld(true); const b3 = new THREE.Box3().setFromObject(w); w.position.y -= b3.min.y; H.scene.add(w); G.push(w); console.log(c, s.x.toFixed(2), s.y.toFixed(2), s.z.toFixed(2)); }
window.NOSUB = true;
H.frame("", async (t) => { const i = Math.floor(t / 1.0) % C.length, v = Math.floor(t / 5.0); G.forEach((g, j) => (g.visible = j === i));
  const a = v === 0 ? 0.8 : 2.6; H.look(new THREE.Vector3(Math.sin(a) * 8.5, 2.2, Math.cos(a) * 8.5), new THREE.Vector3(0, 0.9, 0), 36); });
await H.ready();
