// The models (CC BY: see ../README.md), scaled to real size (metres) and put in one world:
// the ship's centre line on x = 0, bow toward +z, waterline at y = 0; a jet 19.4 m long; a 9 m fishing boat; a 128 m destroyer.
import { THREE } from "./kit/hd.js";
import { GLTFLoader } from "./kit/lib/jsm/loaders/GLTFLoader.js";
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const gl = new GLTFLoader();
async function load(url) { const g = await gl.loadAsync(url); const s = g.scene; s.updateMatrixWorld(true); return s; }
function boxOf(o, f) { const b = new THREE.Box3(); o.updateMatrixWorld(true); o.traverse((m) => { if (m.isMesh && (!f || f(m))) b.expandByObject(m); }); return b; }
const matName = (m) => (Array.isArray(m.material) ? m.material[0] : m.material)?.name || "";

/** wrap a loaded scene: scale it, then shift it so `anchor(box)` lands on the origin */
function wrap(s, scale, rotY = 0) { const g = new THREE.Group(), inner = new THREE.Group(); inner.add(s); inner.scale.setScalar(scale); inner.rotation.y = rotY; g.add(inner); g.updateMatrixWorld(true); return { g, inner }; }

export const CV = { L: 333, beam: 41, draft: 11.3 };   // Nimitz class: 333 m long, 40.8 m waterline beam, 11.3 m draft

export async function loadCarrier() {
  const s = await load("assets/carrier.glb");
  const b0 = boxOf(s); const len = b0.max.z - b0.min.z, sc = CV.L / len;
  const { g, inner } = wrap(s, sc);
  const deckB = boxOf(g, (m) => matName(m) === "paint_bump"), all = boxOf(g);
  const keel = boxOf(g, (m) => matName(m) === "hull_texture").min.y;
  const cx = (deckB.min.x + deckB.max.x) / 2, cz = (all.min.z + all.max.z) / 2;
  inner.position.set(-cx, -(keel + CV.draft), -cz); g.updateMatrixWorld(true);
  const deckY = boxOf(g, (m) => matName(m) === "paint_bump").max.y, B = boxOf(g);
  const meshes = []; g.traverse((m) => { if (m.isMesh) { m.castShadow = m.receiveShadow = true; meshes.push(m); } });
  g.userData = { deckY, box: B, meshes, deckBox: boxOf(g, (m) => matName(m) === "paint_bump") };
  return g;
}

export async function loadJet() {
  const s = await load("assets/jet.glb");
  const b0 = boxOf(s), sz = b0.getSize(V());
  // its long axis is x; the canopy marks the nose
  const cb = boxOf(s, (m) => /glass/i.test(matName(m))); const noseX = Math.sign((cb.min.x + cb.max.x) / 2 - (b0.min.x + b0.max.x) / 2) || 1;
  const sc = 19.43 / sz.x;
  const { g, inner } = wrap(s, sc, noseX > 0 ? -Math.PI / 2 : Math.PI / 2);   // nose → +z
  const B = boxOf(g); inner.position.set(-(B.min.x + B.max.x) / 2, -B.min.y, -(B.min.z + B.max.z) / 2); g.updateMatrixWorld(true);
  const parts = {}; g.traverse((m) => { if (m.isMesh) { m.castShadow = m.receiveShadow = true; } if (m.name) parts[m.name] = m; });
  g.userData = { box: boxOf(g), parts };
  return g;
}

export async function loadBoat() {
  const s = await load("assets/boat.glb");
  const b0 = boxOf(s), sz = b0.getSize(V()); const sc = 9.0 / Math.max(sz.x, sz.z);
  const { g, inner } = wrap(s, sc, sz.x > sz.z ? Math.PI / 2 : 0);
  const B = boxOf(g); inner.position.set(-(B.min.x + B.max.x) / 2, -B.min.y - 0.85, -(B.min.z + B.max.z) / 2); g.updateMatrixWorld(true);   // 0.85 m draft
  g.traverse((m) => { if (m.isMesh) m.castShadow = m.receiveShadow = true; });
  g.userData = { box: boxOf(g) };
  return g;
}

export async function loadDestroyer() {
  const s = await load("assets/destroyer.glb");
  const b0 = boxOf(s), sz = b0.getSize(V()); const sc = 128.5 / Math.max(sz.x, sz.z);
  const { g, inner } = wrap(s, sc, sz.x > sz.z ? Math.PI / 2 : 0);
  const B = boxOf(g); inner.position.set(-(B.min.x + B.max.x) / 2, -B.min.y - 4.3, -(B.min.z + B.max.z) / 2); g.updateMatrixWorld(true);   // 4.3 m draft
  g.traverse((m) => { if (m.isMesh) m.castShadow = m.receiveShadow = true; });
  return g;
}
