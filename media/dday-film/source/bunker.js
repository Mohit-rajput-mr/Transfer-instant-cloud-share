// The casemate (a flanking MG position like the Normandy "Widerstandsnest" bunkers): reinforced concrete 1.5 m thick,
// a stepped embrasure that fires ALONG the beach (+x), the sea side closed by a thick wing wall, a back door to a corridor,
// a supply room, a ceiling lamp, painted range marks over the slit (200 / 400 / 600 / 800 m), cable runs, rust streaks.
// Built in its own frame: interior floor at y = 0, interior x ∈ [-2.4, 2.4], z ∈ [-2, 2], height 2.3. Placed by the story.
import { THREE, H } from "./kit/hd.js";

export const BK = { hx: 2.4, hz: 2.0, h: 2.3, t: 1.5 };   // interior half sizes, height, wall thickness
export const EMB = { z0: -0.55, z1: 0.55, y0: 1.05, y1: 1.5 };   // the inner slit opening (MG muzzle sits in it)

export function buildBunker(tx) {
  const g = new THREE.Group(); g.name = "bunker";
  const rep = (t, rx, ry) => { const c = t.clone(); c.wrapS = c.wrapT = THREE.RepeatWrapping; c.repeat.set(rx, ry); c.needsUpdate = true; return c; };
  // concrete: Poly Haven concrete_wall_008 (board-formed look), uv in metres (1 tile = 2 m)
  const conc = new THREE.MeshStandardMaterial({ map: tx.concD, normalMap: tx.concN, roughnessMap: tx.concR, roughness: 1, color: 0xb4b6b6, normalScale: new THREE.Vector2(1.2, 1.2) });
  const floorM = new THREE.MeshStandardMaterial({ map: tx.floorD, normalMap: tx.floorN, roughnessMap: tx.floorR, roughness: 1, color: 0x9a968e });
  // world-space uv so every slab tiles at the same scale (box uv per face would stretch)
  for (const m of [conc, floorM]) m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vOP; varying vec3 vON;").replace("#include <uv_vertex>", "#include <uv_vertex>\nvOP = (modelMatrix * vec4(position,1.0)).xyz; vON = normalize(mat3(modelMatrix) * normal);");
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vOP; varying vec3 vON;\nvec2 tuv(){ vec3 n = abs(vON); return (n.x > n.y && n.x > n.z ? vOP.zy : n.y > n.z ? vOP.xz : vOP.xy) * 0.5; }")
      .replace("#include <map_fragment>", "vec4 sampledDiffuseColor = texture2D(map, tuv()); { float gl = dot(sampledDiffuseColor.rgb, vec3(0.299, 0.587, 0.114)); sampledDiffuseColor.rgb = mix(vec3(gl), sampledDiffuseColor.rgb, 0.35); } diffuseColor *= sampledDiffuseColor;\n  { float st = smoothstep(0.55, 1.0, fract(vOP.x * 0.37 + sin(vOP.z * 1.3) * 0.2)) * smoothstep(1.4, 0.2, mod(vOP.y, 2.3)); diffuseColor.rgb *= 1.0 - 0.18 * st * vec3(0.6, 0.8, 1.0); }")
      .replace("#include <normal_fragment_maps>", "vec3 mapN = texture2D(normalMap, tuv()).xyz * 2.0 - 1.0; mapN.xy *= normalScale; normal = normalize(tbn * mapN);".replace("tbn", "mat3(normalize(cross(normal, vec3(0.0,1.0,0.001))), normalize(cross(normal, normalize(cross(normal, vec3(0.0,1.0,0.001))))), normal)"))
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor = roughness * texture2D(roughnessMap, tuv()).g;");
  };
  conc.customProgramCacheKey = () => "bk-conc"; floorM.customProgramCacheKey = () => "bk-floor";
  const box = (x0, x1, y0, y1, z0, z1, m = conc) => { const b = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), m); b.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); b.castShadow = b.receiveShadow = true; g.add(b); return b; };
  const { hx, hz, h, t } = BK, X1 = hx + t, Z1 = hz + t, RT = h + 1.6;
  // floor, roof (1.6 m), sea-side wall (+z), bluff-side wall (−z) with the door, back wall (−x)
  box(-hx - t, X1, -0.4, 0, -hz - t, Z1, floorM);
  box(-hx - t, X1, h, RT, -hz - t, Z1 + 2.5);
  box(-hx - t, X1, 0, h, hz, Z1);
  box(-hx - t, -hx, 0, h, -hz, hz);
  const DX0 = -2.0, DX1 = -1.1, DH = 1.95;   // the back door (−z wall)
  box(-hx - t, DX0, 0, h, -hz - t, -hz); box(DX1, X1, 0, h, -hz - t, -hz); box(DX0, DX1, DH, h, -hz - t, -hz);
  // the front (+x) wall: a stepped embrasure, each step wider and taller toward the outside (deflects bullets out)
  const steps = 3, sd = t / steps;
  for (let k = 0; k < steps; k++) { const x0 = hx + k * sd, x1 = x0 + sd, w0 = EMB.z0 - 0.35 * k, w1 = EMB.z1 + 0.55 * k, y0 = EMB.y0 - 0.07 * k, y1 = EMB.y1 + 0.1 * k;
    box(x0, x1, 0, y0, -hz - t, Z1); box(x0, x1, y1, h, -hz - t, Z1); box(x0, x1, y0, y1, -hz - t, w0); box(x0, x1, y0, y1, w1, Z1); }
  // the sea-side wing wall: shields the slit from the sea (the gun can only see down the beach)
  box(hx, hx + 3.6, 0, h + 0.8, Z1 - 0.2, Z1 + 2.2);
  box(hx, hx + 3.6, h + 0.8, h + 1.3, Z1 + 0.2, Z1 + 1.8);
  // the MG table: a concrete shelf under the slit with a wooden top
  const wood = new THREE.MeshStandardMaterial({ map: tx.woodD, normalMap: tx.woodN, roughness: 0.85, color: 0x8a7a66 });
  box(hx - 0.85, hx, 0, 0.92, -0.9, 0.9);
  box(hx - 0.9, hx + 0.02, 0.92, 0.98, -0.95, 0.95, wood);
  // ceiling: steel I-beams across (the shuttering left visible), a conduit, the lamp
  const steel = new THREE.MeshStandardMaterial({ color: 0x3b3a37, metalness: 0.6, roughness: 0.6 });
  for (const x of [-1.6, -0.2, 1.2]) box(x - 0.08, x + 0.08, h - 0.22, h, -hz, hz, steel);
  const cond = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 2 * hz, 8), steel); cond.rotation.x = Math.PI / 2; cond.position.set(-0.9, h - 0.05, 0); g.add(cond);
  const lampG = new THREE.Group(); lampG.position.set(-0.9, h - 0.06, 0.2); g.add(lampG);
  { const cage = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.16, 12, 1, true), new THREE.MeshStandardMaterial({ color: 0x2a2926, metalness: 0.7, roughness: 0.5, wireframe: false, side: THREE.DoubleSide })); cage.position.y = -0.1; lampG.add(cage);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.055, 16, 12), new THREE.MeshBasicMaterial({ color: 0xffe0a8 })); bulb.position.y = -0.14; lampG.add(bulb); lampG.userData.bulb = bulb; }
  const lamp = new THREE.PointLight(0xffe0b8, 4.0, 10, 1.4);
  const slitL = new THREE.PointLight(0xc4d2e0, 3.0, 7, 1.5); slitL.position.set(hx - 0.5, 1.55, 0.1); g.add(slitL); lamp.position.set(-0.9, h - 0.25, 0.2); g.add(lamp);
  // the range marks: a board above the slit, painted white: distance ticks along the beach as seen from the gun
  const rc = document.createElement("canvas"); rc.width = 1024; rc.height = 128; const c2 = rc.getContext("2d");
  c2.fillStyle = "#6f6a60"; c2.fillRect(0, 0, 1024, 128); c2.strokeStyle = "#ece6d6"; c2.fillStyle = "#ece6d6"; c2.lineWidth = 5; c2.font = "bold 44px serif";
  c2.beginPath(); c2.moveTo(30, 96); for (let x = 30; x <= 994; x += 12) c2.lineTo(x, 96 - Math.sin(x * 0.05) * 3 - (x > 500 ? (x - 500) * 0.03 : 0)); c2.stroke();
  for (const [x, r] of [[160, "800"], [400, "600"], [650, "400"], [890, "200"]]) { c2.beginPath(); c2.moveTo(x, 96); c2.lineTo(x, 60); c2.stroke(); c2.fillText(r, x - 36, 48); }
  const rTex = new THREE.CanvasTexture(rc); rTex.colorSpace = THREE.SRGBColorSpace; rTex.anisotropy = 8;
  const board = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 0.25), new THREE.MeshStandardMaterial({ map: rTex, roughness: 0.9 })); board.rotation.y = -Math.PI / 2; board.position.set(hx - 0.02, EMB.y1 + 0.32, 0); g.add(board);
  // a stencil on the wall, a hook with a helmet, a rifle rack, a bench, ammo boxes: filled by the story with the kit props
  const sign = document.createElement("canvas"); sign.width = 512; sign.height = 160; const s2 = sign.getContext("2d"); s2.fillStyle = "rgba(0,0,0,0)"; s2.fillRect(0, 0, 512, 160);
  s2.fillStyle = "#d9d2c0"; s2.font = "bold 64px serif"; s2.fillText("Stand 3", 40, 90); s2.font = "bold 34px serif"; s2.fillText("Rauchen verboten!", 40, 140);
  const sTex = new THREE.CanvasTexture(sign); sTex.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.34), new THREE.MeshStandardMaterial({ map: sTex, transparent: true, roughness: 1 })); sp.rotation.y = Math.PI / 2; sp.position.set(-hx + 0.01, 1.6, 0.6); g.add(sp);
  // the corridor behind the door (−z) to a T: left the supply room, right the trench stairs
  const cz0 = -hz - t, cz1 = cz0 - 5.0;
  box(DX0 - 0.35, DX0, 0, DH + 0.2, cz1, cz0); box(DX1, DX1 + 0.35, 0, DH + 0.2, cz1 + 1.2, cz0);
  box(DX0 - 0.35, DX1 + 0.35, DH + 0.2, DH + 0.6, cz1 - 1.2, cz0); box(DX0 - 0.35, DX1 + 0.35, -0.4, 0, cz1 - 1.2, cz0, floorM);
  box(DX0 - 4.0, DX1 + 2.5, 0, DH + 0.6, cz1 - 1.6, cz1 - 1.2);   // end wall of the T
  const cl = new THREE.PointLight(0xffd9a8, 1.6, 6, 1.6); cl.position.set((DX0 + DX1) / 2, DH, cz0 - 2.8); g.add(cl);
  { const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.04, 12, 8), new THREE.MeshBasicMaterial({ color: 0xffe2b0 })); bulb.position.set((DX0 + DX1) / 2, DH + 0.15, cz0 - 2.8); g.add(bulb); }
  // supply room (−x of the T): 3 × 2.6 m
  const sx1 = DX0 - 0.35, sx0 = sx1 - 3.0;
  box(sx0, sx1, -0.4, 0, cz1 - 1.2, cz1 + 1.6, floorM); box(sx0, sx1, DH + 0.2, DH + 0.6, cz1 - 1.2, cz1 + 1.6); box(sx0 - 0.3, sx0, 0, DH + 0.6, cz1 - 1.2, cz1 + 1.6); box(sx0, sx1, 0, DH + 0.6, cz1 + 1.6, cz1 + 1.9);
  const sl = new THREE.PointLight(0xffc98a, 1.2, 6, 1.6); sl.position.set((sx0 + sx1) / 2, DH, cz1 + 0.2); g.add(sl);
  box(DX1 + 0.35, DX1 + 2.5, -0.4, 0, cz1 - 1.2, cz1 + 1.2, floorM); box(DX1 + 0.35, DX1 + 2.5, DH + 0.2, DH + 0.6, cz1 - 1.2, cz1 + 1.2); box(DX1 + 2.5, DX1 + 2.8, 0, DH + 0.6, cz1 - 1.2, cz1 + 1.2); box(DX1 + 0.35, DX1 + 2.5, 0, DH + 0.6, cz1 + 1.2, cz1 + 1.5);
  // exterior shell: earth-covered roof mound and camouflage (seen from outside in the wide shots)
  const shell = new THREE.Mesh(new THREE.BoxGeometry(2 * X1 + 0.4, 0.6, 2 * Z1 + 3.0), conc); shell.position.set(0, RT + 0.3, 1.2); g.add(shell);
  g.userData = { slitL, lamp, lampG, sl, door: { x0: DX0, x1: DX1, h: DH, z: -hz }, corr: { z0: cz0, z1: cz1 }, supply: { x0: sx0, x1: sx1, z0: cz1 - 1.2, z1: cz1 + 1.6 }, wood, conc, steel };
  return g;
}
