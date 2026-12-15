// The owner's models, normalised to one frame: nose +z, up +y, the propeller axis on the z axis through the origin (the hub at 0,0,zp).
// Their propellers (and the rotary engines, which turn with the propeller) are fused into the airframe meshes: split them out by
// geometry (triangles in the propeller's slab ahead of the cowl → prop; inside the cowl → engine) so they can spin.
import * as THREE from "three";
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

// measured per model (see FLEET_SYNC defect log / README): yaw that turns the nose to +z, the hub after that turn, the prop slab, the engine drum
export const PLANES = {
  fokker:   { file: "fokker.glb",   yaw: Math.PI / 2, hub: [0, 0.28], prop: [3.42, 3.62, 1.3], eng: [3.0, 3.40, 0.42], scale: 1, cut: [[-0.14, 0.53, 2.12, 0.04, 0.73, 3.32]] },   // its own gun: replaced by the owner's LMG 08
  albatros: { file: "albatros.glb", yaw: Math.PI / 2, hub: [0, 0.20], prop: [3.66, 3.86, 1.4], eng: null, scale: 1 },
  avro:     { file: "avro.glb",     yaw: 0,           hub: [0, 2.0],  prop: [3.74, 4.10, 1.5], eng: [3.45, 3.76, 0.40], ymin: -1.42, scale: 1, cut: [[-0.16, 0.97, 1.7, 0.16, 1.32, 3.0]] },   // its top-wing gun: replaced by the owner's Lewis
  msg:      { file: "msg.glb",      yaw: 1.042,       hub: [-1.15, 0.03], prop: [1.25, 1.50, 1.3], eng: [0.80, 1.22, 0.38], drop: /^(cmj|Sphere0)/, scale: 1 },
};

/** split one loaded scene (already turned) into { body, prop, eng } groups by triangle position (world frame of the turned scene) */
export function splitPlane(scene, spec) {
  scene.updateMatrixWorld(true); const [hx, hy] = spec.hub; const out = { body: new THREE.Group(), prop: new THREE.Group(), eng: new THREE.Group() };
  const meshes = []; scene.traverse((m) => { if (m.isMesh) meshes.push(m); });
  for (const m of meshes) { if (spec.drop && spec.drop.test(m.name)) continue;
    const g0 = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone(); g0.applyMatrix4(m.matrixWorld);
    const P = g0.attributes.position, n = P.count / 3, cls = new Uint8Array(n); const a = V(), b = V(), c = V();
    for (let i = 0; i < n; i++) { a.fromBufferAttribute(P, i * 3); b.fromBufferAttribute(P, i * 3 + 1); c.fromBufferAttribute(P, i * 3 + 2);
      const z = (a.z + b.z + c.z) / 3, x = (a.x + b.x + c.x) / 3 - hx, y = (a.y + b.y + c.y) / 3 - hy, r = Math.hypot(x, y);
      if (spec.cut && spec.cut.some((c) => x > c[0] && y > c[1] && z > c[2] && x < c[3] && y < c[4] && z < c[5])) cls[i] = 3;
      else if (z > spec.prop[0] && z < spec.prop[1] && r < spec.prop[2] && (spec.ymin === undefined || y > spec.ymin) && Math.min(a.z, b.z, c.z) > spec.prop[0] - 0.03) cls[i] = 1;
      else if (spec.eng && z > spec.eng[0] && z < spec.eng[1] && r < spec.eng[2] && Math.max(Math.hypot(a.x - hx, a.y - hy), Math.hypot(b.x - hx, b.y - hy), Math.hypot(c.x - hx, c.y - hy)) < spec.eng[2] + 0.03) cls[i] = 2; }
    for (let k = 0; k < 3; k++) { const sel = []; for (let i = 0; i < n; i++) if (cls[i] === k) sel.push(i); if (!sel.length) continue;
      const g = new THREE.BufferGeometry(); for (const name in g0.attributes) { const A = g0.attributes[name], s = A.itemSize, arr = new A.array.constructor(sel.length * 3 * s);
        sel.forEach((t, j) => { for (let q = 0; q < 3 * s; q++) arr[j * 3 * s + q] = A.array[t * 3 * s + q]; }); g.setAttribute(name, new THREE.BufferAttribute(arr, s, A.normalized)); }
      g.translate(-hx, -hy, 0); const mm = new THREE.Mesh(g, m.material); mm.name = m.name + ["", ":prop", ":eng"][k]; mm.castShadow = true; mm.receiveShadow = true;
      out[["body", "prop", "eng"][k]].add(mm); } }
  return out;
}
