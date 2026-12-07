// Head graft + body shaping for Rocketbox avatars (rest pose == bind pose on these rigs).
//   graftHead(P, url, opts): puts a scanned/sculpted head (glb, metres, +y up, +z face, origin under the chin) on P,
//     skins it to P's own facial rig (weights copied from the nearest original head vertex, eye/blink bones dropped)
//     so face() expressions (jaw, brows, smile, cheeks) still move it; hides the original head by shrinking it inside.
//   shapeBody(P, opts): belly / chest volume (a heavier build) pushed out in rest pose on torso-weighted vertices.
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
function matIndexOf(g) { const n = g.attributes.position.count, mi = new Uint8Array(n); const idx = g.index;
  for (const gr of g.groups) for (let i = gr.start; i < gr.start + gr.count; i++) mi[idx ? idx.array[i] : i] = gr.materialIndex; return mi; }

export async function graftHead(P, url, { y = 1.558, z = 0.025, s = 1, hideAbove = 1.585, front = [1.545, 0.06], shrinkTo = V(0, 1.64, 0.0), shrink = 0.7, eyes = null, neck = 0, neckTint = null, mat = {} } = {}) {
  const src = (await new GLTFLoader().loadAsync(url)).scene; let hm = null; src.traverse((o) => { if (o.isMesh && !hm) hm = o; });
  const m = P.meshes.find((o) => o.isSkinnedMesh && o.userData.matNames?.some((n) => /head/i.test(n))) || P.meshes[0];
  P.root.updateMatrixWorld(true);
  const g = m.geometry.clone(); m.geometry = g; const mi = matIndexOf(g), names = m.userData.matNames.map((n) => n.toLowerCase());
  const isHead = (i) => /head|opacity/.test(names[mi[i]] || "");
  const pos = g.attributes.position, si = g.attributes.skinIndex, sw = g.attributes.skinWeight, inv = m.matrixWorld.clone().invert(), v = V();
  // original head vertices (world, rest) into a grid for nearest lookups
  const H = [], cell = 0.02, grid = new Map(), key = (x, y, z) => `${Math.floor(x / cell)},${Math.floor(y / cell)},${Math.floor(z / cell)}`;
  for (let i = 0; i < pos.count; i++) if (isHead(i) && /head/.test(names[mi[i]])) { m.getVertexPosition(i, v); v.applyMatrix4(m.matrixWorld); H.push([v.x, v.y, v.z, i]); const k = key(v.x, v.y, v.z); (grid.get(k) || grid.set(k, []).get(k)).push(H.length - 1); }
  const nearest = (p) => { let best = -1, bd = 1e9; for (let r = 1; r <= 6 && best < 0; r++) { const cx = Math.floor(p.x / cell), cy = Math.floor(p.y / cell), cz = Math.floor(p.z / cell);
      for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) for (let c = -r; c <= r; c++) { const L = grid.get(`${cx + a},${cy + b},${cz + c}`); if (L) for (const j of L) { const h = H[j], d = (h[0] - p.x) ** 2 + (h[1] - p.y) ** 2 + (h[2] - p.z) ** 2; if (d < bd) { bd = d; best = h[3]; } } } }
    return best; };
  const bones = m.skeleton.bones, bi = (n) => bones.findIndex((b) => b.name.replace(/_/g, " ").replace(/^Bip0\d/, "Bip01") === n);
  const headI = bi("Bip01 Head"), drop = new Set(bones.map((b, i) => (/Eye(?!brow)|Blink|Lip|Mouth|Cheek|Caninus|Masseter|Nose|Tongue/i.test(b.name) ? i : -1)).filter((i) => i >= 0));   // a sculpt has no lips/lids of its own: keep head, neck, jaw and brows
  // the new head: world rest positions -> the skinned mesh's local (bind) space; weights from the nearest original vertex
  const hg = hm.geometry, hp = hg.attributes.position, n = hp.count, P3 = new Float32Array(n * 3), SI = new Uint16Array(n * 4), SW = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) { v.set(hp.getX(i) * s, hp.getY(i) * s + y, hp.getZ(i) * s + z); const j = nearest(v); const w = v.clone().applyMatrix4(inv); P3.set([w.x, w.y, w.z], i * 3);
    let rest = 0; for (let k = 0; k < 4; k++) { const b = si.getComponent(j, k), ww = sw.getComponent(j, k); if (drop.has(b)) rest += ww; else { SI[i * 4 + k] = b; SW[i * 4 + k] = ww; } }
    if (rest > 0) { let put = false; for (let k = 0; k < 4; k++) if (SI[i * 4 + k] === headI && SW[i * 4 + k] > 0) { SW[i * 4 + k] += rest; put = true; break; }
      if (!put) for (let k = 0; k < 4; k++) if (SW[i * 4 + k] === 0) { SI[i * 4 + k] = headI; SW[i * 4 + k] = rest; break; } } }
  const ng = new THREE.BufferGeometry(); ng.setAttribute("position", new THREE.BufferAttribute(P3, 3)); ng.setIndex(hg.index); if (hg.attributes.color) ng.setAttribute("color", hg.attributes.color);
  ng.setAttribute("skinIndex", new THREE.BufferAttribute(SI, 4)); ng.setAttribute("skinWeight", new THREE.BufferAttribute(SW, 4)); ng.computeVertexNormals();
  const M = new THREE.MeshPhysicalMaterial({ vertexColors: !!hg.attributes.color, color: 0xffffff, roughness: 0.58, sheen: 0.35, sheenRoughness: 0.6, sheenColor: new THREE.Color(0xffc0a0), ...mat });
  const sk = new THREE.SkinnedMesh(ng, M); sk.castShadow = sk.receiveShadow = true; sk.frustumCulled = false; m.parent.add(sk); sk.position.copy(m.position); sk.quaternion.copy(m.quaternion); sk.scale.copy(m.scale);
  sk.bind(m.skeleton, m.bindMatrix); P.meshes.push(sk); P.graft = sk;
  // tuck the original face/hair inside the new head (vertices above the collar line)
  const c = shrinkTo.clone(); for (let i = 0; i < pos.count; i++) if (isHead(i)) { m.getVertexPosition(i, v); v.applyMatrix4(m.matrixWorld);
    const fr = v.y > front[0] && v.z > front[1];
    if (v.y < hideAbove && !fr) { if (neck && v.y > 1.44) { const k = Math.min(1, (v.y - 1.44) / 0.06), r = Math.hypot(v.x, v.z + 0.012) || 1; v.x += (v.x / r) * neck * k; v.z += ((v.z + 0.012) / r) * neck * k; v.applyMatrix4(inv); pos.setXYZ(i, v.x, v.y, v.z); } continue; }
    const k = fr ? 1 : Math.min(1, (v.y - hideAbove) / 0.02); v.sub(c).multiplyScalar(1 - (1 - shrink) * k).add(c).applyMatrix4(inv); pos.setXYZ(i, v.x, v.y, v.z); }
  pos.needsUpdate = true; g.computeBoundingSphere(); if (neckTint && P.mats.head) P.mats.head.color.set(neckTint);
  // eyeballs: wet spheres (sclera, iris, pupil) sitting in the sculpt's sockets; the lids of the sculpt frame them
  if (eyes) { const hb = bones[headI]; for (const sx of [-1, 1]) { const e = new THREE.Mesh(eyeGeo(eyes.r), eyeMat(eyes.iris)); e.position.set(sx * eyes.x, eyes.y, Array.isArray(eyes.z) ? eyes.z[sx < 0 ? 0 : 1] : eyes.z);
    e.castShadow = false; e.receiveShadow = true; P.root.add(e); P.root.updateMatrixWorld(true); hb.attach(e); } }
  return sk;
}
let _eg, _em; const eyeGeo = (r) => _eg || (_eg = new THREE.SphereGeometry(r, 40, 28).rotateX(Math.PI / 2));
function eyeMat(iris = "#5f7588") { if (_em) return _em; const C = document.createElement("canvas"); C.width = 512; C.height = 256; const x = C.getContext("2d");
  const sg = x.createLinearGradient(0, 0, 0, 256); sg.addColorStop(0, "#efe9e4"); sg.addColorStop(0.55, "#e6d6cf"); sg.addColorStop(1, "#b89088"); x.fillStyle = sg; x.fillRect(0, 0, 512, 256);
  x.strokeStyle = "rgba(170,60,60,0.25)"; x.lineWidth = 1; for (let i = 0; i < 40; i++) { let px = Math.random() * 512, py = 120 + Math.random() * 100; x.beginPath(); x.moveTo(px, py); for (let k = 0; k < 6; k++) { px += (Math.random() - 0.5) * 30; py -= Math.random() * 14; x.lineTo(px, py); } x.stroke(); }
  const ir = 42, pu = 15; const ig = x.createLinearGradient(0, 0, 0, ir); ig.addColorStop(0, "#2a3440"); ig.addColorStop(0.3, iris); ig.addColorStop(0.8, iris); ig.addColorStop(1, "#1d2228"); x.fillStyle = ig; x.fillRect(0, 0, 512, ir);
  for (let i = 0; i < 260; i++) { const u = Math.random() * 512; x.strokeStyle = `rgba(${Math.random() < 0.5 ? "230,230,220" : "30,40,50"},0.18)`; x.beginPath(); x.moveTo(u, pu); x.lineTo(u + (Math.random() - 0.5) * 6, ir - 3); x.stroke(); }
  x.fillStyle = "#050505"; x.fillRect(0, 0, 512, pu); const lg = x.createLinearGradient(0, ir - 4, 0, ir + 6); lg.addColorStop(0, "rgba(20,25,30,0.9)"); lg.addColorStop(1, "rgba(20,25,30,0)"); x.fillStyle = lg; x.fillRect(0, ir - 4, 512, 10);
  const t = new THREE.CanvasTexture(C); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return (_em = new THREE.MeshPhysicalMaterial({ map: t, roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.03, ior: 1.376 })); }

// belly: gaussian bulge on the torso (front > sides > back); chest: a little fuller. Distances in metres, rest pose.
export function shapeBody(P, { belly = 0.05, bellyY = 1.04, bellyS = 0.15, chest = 0.012, side = 0.5, back = 0.15, waist = 0.02 } = {}) {
  const m = P.meshes.find((o) => o.isSkinnedMesh) ; const g = m.geometry.attributes ? m.geometry : null; if (!g) return;
  const mi = matIndexOf(g), names = m.userData.matNames.map((x) => x.toLowerCase()), pos = g.attributes.position, si = g.attributes.skinIndex, sw = g.attributes.skinWeight;
  const bones = m.skeleton.bones, torso = new Set(bones.map((b, i) => (/Spine|Pelvis/.test(b.name) ? i : -1)).filter((i) => i >= 0));
  const inv = m.matrixWorld.clone().invert(), v = V();
  for (let i = 0; i < pos.count; i++) { if (!/body/.test(names[mi[i]] || "")) continue; let wt = 0; for (let k = 0; k < 4; k++) if (torso.has(si.getComponent(i, k))) wt += sw.getComponent(i, k);
    if (wt < 0.05) continue; m.getVertexPosition(i, v); v.applyMatrix4(m.matrixWorld);
    const dx = v.x, dz = v.z + 0.01, r = Math.hypot(dx, dz) || 1, fr = dz / r;   // fr: +1 front, -1 back
    const dir = fr > 0 ? lerp(side, 1, fr) : lerp(side, back, -fr);
    const amt = (belly * Math.exp(-(((v.y - bellyY) / bellyS) ** 2)) * dir + chest * Math.exp(-(((v.y - 1.33) / 0.09) ** 2)) * Math.max(0, fr) + waist * Math.exp(-(((v.y - 0.98) / 0.1) ** 2))) * Math.min(1, wt * 1.4);
    v.x += (dx / r) * amt; v.z += (dz / r) * amt; v.applyMatrix4(inv); pos.setXYZ(i, v.x, v.y, v.z); }
  pos.needsUpdate = true;   // normals kept: the mesh is unindexed, a recompute would facet it
}
const lerp = (a, b, k) => a + (b - a) * k;
