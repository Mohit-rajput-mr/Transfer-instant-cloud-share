// The West Texas around the station: scattered desert shrubs, boulders, dead mesquite logs and grass clumps (Poly Haven,
// CC0, simplified), wooden power poles with sagging lines along the highway, barbed-wire right-of-way fences, oil
// pumpjacks nodding on the plains, flat-topped mesas on the horizon, and the lot's paint stripes and light poles.
// Everything sits at real size; nothing is placed on the highway, the site or the camera's close paths.
import { THREE, H } from "./kit/hd.js";
import * as W from "./world.js";
import { mergeGeometries } from "./kit/lib/jsm/utils/BufferGeometryUtils.js";
const { V } = H;
let s = 12345; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
const PI = Math.PI;

/** keep scatter off the road, the site and the near side of the highway where cars drive in */
const free = (x, z) => !(z > 14 && z < 78) && !(x > -175 && x < 175 && z > -185 && z <= 14);

async function scatter(url, n, area, scale, tint) {
  const g = await W.load(url); g.updateMatrixWorld(true); const ims = [];
  g.traverse((m) => { if (!m.isMesh) return; const mat = m.material.clone(); if (tint) mat.color.multiply(new THREE.Color(tint));
    const im = new THREE.InstancedMesh(m.geometry, mat, n); im.castShadow = true; im.receiveShadow = true; im.frustumCulled = false; im.userData.local = m.matrixWorld.clone(); ims.push(im); W.scene.add(im); });
  const o = new THREE.Object3D(), M = new THREE.Matrix4(); let k = 0, guard = 0;
  while (k < n && guard++ < n * 40) {
    const [x, z] = area(); if (!free(x, z)) continue;
    o.position.set(x, -0.04, z); o.rotation.set(0, rnd() * PI * 2, 0); o.scale.setScalar(scale[0] + rnd() * (scale[1] - scale[0])); o.updateMatrix();
    for (const im of ims) { M.multiplyMatrices(o.matrix, im.userData.local); im.setMatrixAt(k, M); } k++;
  }
  for (const im of ims) { im.count = k; im.instanceMatrix.needsUpdate = true; }
  return ims;
}
// near band (up to ~400 m) dense, far band sparse: polar sampling around the site
const ring = (r0, r1) => () => { const a = rnd() * PI * 2, r = Math.sqrt(r0 * r0 + rnd() * (r1 * r1 - r0 * r0)); return [Math.cos(a) * r, -40 + Math.sin(a) * r]; };
const box = (x0, x1, z0, z1) => () => [x0 + rnd() * (x1 - x0), z0 + rnd() * (z1 - z0)];

export async function build() {
  // shrubs (creosote / mesquite-like) and grass clumps, thick near the road, thinning out
  await scatter("kit/models/gas/didelta_spinosa.glb", 1400, ring(60, 700), [0.7, 1.5], 0xb8b090);
  await scatter("kit/models/gas/didelta_spinosa.glb", 900, ring(700, 2200), [1.0, 1.8], 0xb8b090);
  await scatter("kit/models/gas/grass_medium_01.glb", 2600, box(-420, 420, -420, 220), [0.9, 1.6], 0xd9c08a);
  await scatter("kit/models/gas/namaqualand_boulder_02.glb", 420, ring(50, 1400), [0.3, 1.3], 0xd8b89a);
  await scatter("kit/models/gas/dead_tree_trunk.glb", 90, ring(40, 900), [0.8, 1.4]);

  // wooden power poles + three sagging conductors along the south side of the highway (every 60 m)
  { const wood = new THREE.MeshStandardMaterial({ color: 0x6b5440, roughness: 0.9 }), ins = new THREE.MeshStandardMaterial({ color: 0x9fb7c4, roughness: 0.3, metalness: 0.1 });
    const n = 50, z = 82, step = 60, h = 11;
    const pole = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.13, 0.17, h, 10), wood, n), arm = new THREE.InstancedMesh(new THREE.BoxGeometry(0.12, 0.14, 2.6), wood, n), cap = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.06, 0.08, 0.3, 8), ins, n * 3);
    const o = new THREE.Object3D(), wires = [];
    for (let i = 0; i < n; i++) { const x = -1500 + i * step + (i % 3) * 2;
      o.position.set(x, h / 2, z); o.rotation.set(0, 0, (i % 5 - 2) * 0.004); o.updateMatrix(); pole.setMatrixAt(i, o.matrix);
      o.position.set(x, h - 0.6, z); o.rotation.set(0, 0, 0); o.updateMatrix(); arm.setMatrixAt(i, o.matrix);
      for (let j = 0; j < 3; j++) { o.position.set(x, h - 0.38, z - 1.1 + j * 1.1); o.updateMatrix(); cap.setMatrixAt(i * 3 + j, o.matrix);
        if (i < n - 1) { const a = V(x, h - 0.25, z - 1.1 + j * 1.1), b = V(x + step + ((i + 1) % 3) * 2 - (i % 3) * 2, h - 0.25, a.z), m = a.clone().lerp(b, 0.5); m.y -= 1.1;
          wires.push(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(a, m, b), 12, 0.014, 4)); } } }
    for (const im of [pole, arm, cap]) { im.castShadow = true; im.frustumCulled = false; W.scene.add(im); }
    const wm = new THREE.Mesh(mergeGeometries(wires), new THREE.MeshStandardMaterial({ color: 0x2b2b2b, roughness: 0.6 })); wm.frustumCulled = false; W.scene.add(wm); }

  // barbed-wire right-of-way fences (posts every 4 m, three strands), both sides, open at the driveways
  { const post = new THREE.InstancedMesh(new THREE.BoxGeometry(0.09, 1.3, 0.09), new THREE.MeshStandardMaterial({ color: 0x7a6650, roughness: 0.95 }), 1600); const o = new THREE.Object3D(); let k = 0;
    const strands = [];
    for (const z of [10, 80]) for (let x = -1600; x <= 1600; x += 4) { if (z === 10 && x > -170 && x < 170) continue; o.position.set(x, 0.62, z); o.rotation.set(0, 0, 0); o.updateMatrix(); post.setMatrixAt(k++, o.matrix); }
    post.count = k; post.castShadow = true; post.frustumCulled = false; W.scene.add(post);
    for (const z of [10, 80]) for (const y of [0.55, 0.85, 1.15]) for (const [x0, x1] of z === 10 ? [[-1600, -170], [170, 1600]] : [[-1600, 1600]]) { const g = new THREE.BoxGeometry(x1 - x0, 0.012, 0.012); g.translate((x0 + x1) / 2, y, z); strands.push(g); }
    const st = new THREE.Mesh(mergeGeometries(strands), new THREE.MeshStandardMaterial({ color: 0x5c5c5c, metalness: 0.6, roughness: 0.5 })); st.frustumCulled = false; W.scene.add(st); }

  // oil pumpjacks out on the plains (the Permian Basin look), nodding
  const jacks = [];
  { const steel = new THREE.MeshStandardMaterial({ color: 0x40464c, metalness: 0.5, roughness: 0.55 }), head = new THREE.MeshStandardMaterial({ color: 0xb8862b, metalness: 0.3, roughness: 0.5 });
    for (const [x, z, ry] of [[-420, -260, 0.4], [-640, -520, 1.2], [380, -340, -0.3], [720, -620, 2.1], [-260, 340, 0.9], [520, 300, -1.1], [-900, -150, 0.2], [980, -250, 1.6]]) {
      const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry;
      const skid = new THREE.Mesh(new THREE.BoxGeometry(9, 0.5, 2.2), steel); skid.position.y = 0.25; g.add(skid);
      for (const sz of [-0.7, 0.7]) { const leg = new THREE.Mesh(new THREE.BoxGeometry(0.25, 5.2, 0.25), steel); leg.position.set(0.4, 2.8, sz); leg.rotation.z = 0.12; g.add(leg); const leg2 = leg.clone(); leg2.position.x = -0.6; leg2.rotation.z = -0.12; g.add(leg2); }
      const beam = new THREE.Group(); beam.position.set(0, 5.4, 0); g.add(beam);
      const bm = new THREE.Mesh(new THREE.BoxGeometry(8.5, 0.5, 0.4), steel); beam.add(bm);
      const hd = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.4, 0.5, 20, 1, false, -0.6, 1.2), head); hd.rotation.x = PI / 2; hd.position.set(4.0, -0.6, 0); beam.add(hd);
      const crank = new THREE.Mesh(new THREE.BoxGeometry(1.8, 1.8, 0.4), head); crank.position.set(-3.4, 2.0, 0); g.add(crank);
      const motor = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.2, 1.2), steel); motor.position.set(-4, 1.1, 0); g.add(motor);
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 4.4), steel); rod.position.set(5.2, 2.6, 0); g.add(rod);
      const pad = new THREE.Mesh(new THREE.BoxGeometry(16, 0.1, 9), W.MAT.concrete); pad.position.y = 0.0; g.add(pad);
      g.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
      W.scene.add(g); jacks.push({ beam, crank, ph: x * 0.01 }); } }

  // flat-topped mesas and low ridges on the horizon (2.4 – 3.6 km), hazed by the fog
  { const geo = new THREE.RingGeometry(2300, 3700, 360, 14); geo.rotateX(-PI / 2); const p = geo.attributes.position, col = [];
    const nz = (a, r) => Math.sin(a * 7.1 + 1.3) * 0.5 + Math.sin(a * 17.3 + r * 0.002) * 0.3 + Math.sin(a * 41.0 + 2.1) * 0.2;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), r = Math.hypot(x, z), a = Math.atan2(z, x), e = Math.sin(PI * (r - 2300) / 1400);
      const n = nz(a, r), mesa = THREE.MathUtils.smoothstep(n, 0.25, 0.38) * 130 + Math.max(0, n) * 25; p.setY(i, Math.max(0, mesa * e - 4));
      const c = new THREE.Color(0xb08a62).lerp(new THREE.Color(0xc9a77c), (p.getY(i) / 150)); col.push(c.r, c.g, c.b); }
    geo.setAttribute("color", new THREE.Float32BufferAttribute(col, 3)); geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 })); m.position.set(0, 0, -40); m.frustumCulled = false; W.scene.add(m); }

  return { jacks };
}

/** lot paint (stall stripes) and light poles for the travel center, shown with the store */
export function lot() {
  const g = new THREE.Group(); const paint = new THREE.MeshStandardMaterial({ color: 0xf2f2ea, roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -2 });
  const n = 4 * 38; const st = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.12, 5.2), paint, n); const o = new THREE.Object3D(); let k = 0;
  for (let r = 0; r < 4; r++) for (let i = 0; i <= 37; i++) { o.position.set(-112.8 + i * 5.6, 0.1, -84 - r * 6.5 + (r > 1 ? -3 : 0)); o.rotation.set(-PI / 2, 0, 0); o.updateMatrix(); st.setMatrixAt(k++, o.matrix); }
  st.frustumCulled = false; g.add(st);
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 11, 10), W.MAT.galv), lamp = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.25, 0.5), W.MAT.dark);
  for (let i = 0; i < 8; i++) for (const z of [-93, -80]) { const p = pole.clone(); p.position.set(-110 + i * 28, 5.5, z); g.add(p); const l = lamp.clone(); l.position.set(-110 + i * 28 + 0.5, 10.9, z); g.add(l); }
  g.traverse((m) => { if (m.isMesh) m.castShadow = true; });
  W.scene.add(g); return g;
}
