// SETS for "The hamster in the wall".
//  OUTSIDE (real metres, origin = floor under the outlet, wall plane z = 0, the living room is z > 0): painted plaster wall,
//    oak plank floor, skirting board, a NEMA 5-15R duplex receptacle built to the standard's dimensions (plate 2.75 × 4.5 in,
//    slots 0.25 × 0.075 in / neutral 0.31 in, round-D ground, centre screw), a USB-C wall charger with NEMA 1-15P prongs, cable.
//  ROOM (behind the wall; its own place, RO): the hamster's power room — Poly Haven CC0 props (armchair, alarm clock, caged
//    sconces, pendant lamp, fuse box, toolbox, crate, multimeter), PBR tile floor and plaster walls, a steel running wheel,
//    a belt-driven dynamo (with an x-ray mode: magnet rotor turning in copper windings), copper conduit to the plug contacts.
import { THREE, H, RoundedBoxGeometry } from "./kit/hd.js";
import { GLTFLoader } from "./kit/lib/jsm/loaders/GLTFLoader.js";
const { V } = H;
const TL = new THREE.TextureLoader();
export const TEXP = [];
function tex(u, srgb, rep = 1) { let ok; TEXP.push(new Promise((r) => (ok = r))); const t = TL.load(u, ok, undefined, ok); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep, rep); t.anisotropy = 8; return t; }
/** Poly Haven PBR material */
export function phMat(name, { rep = 1, res = "1k", repY, color = 0xffffff, ns = 1, rough = 1 } = {}) {
  const b = `kit/ph/${name}/${name}_`; const m = new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0,
    map: tex(b + `diff_${res}.jpg`, true, rep), normalMap: tex(b + `nor_gl_${res}.jpg`, false, rep), roughnessMap: tex(b + `rough_${res}.jpg`, false, rep), aoMap: tex(b + `ao_${res}.jpg`, false, rep) });
  if (repY) for (const t of [m.map, m.normalMap, m.roughnessMap, m.aoMap]) t.repeat.set(rep, repY);
  m.normalScale.set(ns, ns); return m;
}
const gltfCache = {};
export async function phModel(name, size) {
  const g = await (gltfCache[name] ||= new GLTFLoader().loadAsync(`kit/ph/${name}/${name}_1k.gltf`));
  const o = g.scene.clone(true); o.traverse((m) => { if (m.isMesh) { m.castShadow = m.receiveShadow = true; } });
  if (size) { const b = new THREE.Box3().setFromObject(o); o.scale.setScalar(size / Math.max(...b.getSize(V()).toArray())); }
  return o;
}
export async function glb(file) { const g = await new GLTFLoader().loadAsync(file); g.scene.traverse((m) => { if (m.isMesh) m.castShadow = m.receiveShadow = true; }); return g.scene; }
const sh = (m, c = true, r = true) => { m.castShadow = c; m.receiveShadow = r; return m; };
const INCH = 0.0254;

// ======================================================================= OUTSIDE
export const OUT = new THREE.Group(); H.scene.add(OUT);
const OUTLET_Y = 0.32;
export const OUTLET = V(0, OUTLET_Y, 0);   // centre of the plate; upper receptacle 19.4 mm above, lower 19.4 mm below
{
  const floorM = phMat("wood_floor", { rep: 3, res: "2k" }); floorM.roughness = 0.9;
  const fl = sh(new THREE.Mesh(new THREE.PlaneGeometry(8, 8), floorM), false, true); fl.rotation.x = -Math.PI / 2; fl.position.set(0, 0, 4); OUT.add(fl);
  const wallM = phMat("painted_plaster_wall", { rep: 3, ns: 0.5 }); wallM.color.set(0x9db8d0);
  const wall = sh(new THREE.Mesh(new THREE.PlaneGeometry(8, 3), wallM), false, true); wall.position.set(0, 1.5, 0); OUT.add(wall); OUT.userData.wall = wall;
  const sideW = sh(new THREE.Mesh(new THREE.PlaneGeometry(8, 3), wallM), false, true); sideW.position.set(-1.6, 1.5, 4); sideW.rotation.y = Math.PI / 2; OUT.add(sideW);
  const sideE = sh(new THREE.Mesh(new THREE.PlaneGeometry(8, 3), wallM), false, true); sideE.position.set(2.2, 1.5, 2); sideE.rotation.y = -Math.PI / 2; OUT.add(sideE);   // the room is closed on every side
  const backW = sh(new THREE.Mesh(new THREE.PlaneGeometry(8, 3), wallM), false, true); backW.position.set(0, 1.5, 4.5); backW.rotation.y = Math.PI; OUT.add(backW);
  // skirting board: 12 cm, ogee top (lathe profile extruded)
  const prof = new THREE.Shape(); prof.moveTo(0, 0); prof.lineTo(0.016, 0); prof.lineTo(0.016, 0.1); prof.bezierCurveTo(0.016, 0.115, 0.006, 0.11, 0.006, 0.12); prof.lineTo(0, 0.12); prof.lineTo(0, 0);
  const skM = new THREE.MeshPhysicalMaterial({ color: 0xf2f0ea, roughness: 0.35, clearcoat: 0.4 });
  const sk = sh(new THREE.Mesh(new THREE.ExtrudeGeometry(prof, { depth: 8, bevelEnabled: false }), skM)); sk.rotation.y = Math.PI / 2; sk.position.set(-4, 0, 0.0); OUT.add(sk); OUT.userData.sk = sk;
  // NEMA 5-15R duplex: plate 69.85 × 114.3 mm, 6 mm proud, bevelled; two receptacle faces (the "D" shape), slots cut through
  const plate = new THREE.Shape(); { const w = 2.75 * INCH / 2, h = 4.5 * INCH / 2, r = 0.004; plate.moveTo(-w + r, -h); plate.lineTo(w - r, -h); plate.quadraticCurveTo(w, -h, w, -h + r); plate.lineTo(w, h - r); plate.quadraticCurveTo(w, h, w - r, h); plate.lineTo(-w + r, h); plate.quadraticCurveTo(-w, h, -w, h - r); plate.lineTo(-w, -h + r); plate.quadraticCurveTo(-w, -h, -w + r, -h); }
  const faceShape = (cy) => { const s = new THREE.Path(); const w = 0.0175, h = 0.0165; s.moveTo(-w, cy - h); s.lineTo(w, cy - h); s.lineTo(w, cy + h * 0.55); s.absarc(0, cy + h * 0.55, w, 0, Math.PI, false); s.lineTo(-w, cy - h); return s; };
  plate.holes.push(faceShape(0.0194), faceShape(-0.0194));
  const ivory = new THREE.MeshPhysicalMaterial({ color: 0xf4f1e8, roughness: 0.32, clearcoat: 0.5, clearcoatRoughness: 0.2 });
  const plateM = sh(new THREE.Mesh(new THREE.ExtrudeGeometry(plate, { depth: 0.004, bevelEnabled: true, bevelThickness: 0.002, bevelSize: 0.0025, bevelSegments: 4, curveSegments: 24 }), ivory)); plateM.position.set(0, OUTLET_Y, 0.0); OUT.add(plateM);
  // receptacle faces with the slots (hot 6.35 × 1.9 mm right, neutral 7.9 × 1.9 mm left, ground D below), 12.7 mm apart
  for (const cy of [0.0194, -0.0194]) {
    const f = new THREE.Shape(); { const w = 0.0172, h = 0.0162; f.moveTo(-w, cy - h); f.lineTo(w, cy - h); f.lineTo(w, cy + h * 0.55); f.absarc(0, cy + h * 0.55, w, 0, Math.PI, false); f.lineTo(-w, cy - h); }
    const slot = (x, len) => { const p = new THREE.Path(); const hw = 0.00095; p.moveTo(x - hw, cy + 0.002 - len / 2 + 0.004); p.lineTo(x + hw, cy + 0.002 - len / 2 + 0.004); p.lineTo(x + hw, cy + 0.002 + len / 2 + 0.004); p.lineTo(x - hw, cy + 0.002 + len / 2 + 0.004); p.lineTo(x - hw, cy + 0.002 - len / 2 + 0.004); return p; };
    f.holes.push(slot(0.00635, 0.00635), slot(-0.00635, 0.0079));
    const g = new THREE.Path(); g.moveTo(-0.0024, cy - 0.0095); g.lineTo(0.0024, cy - 0.0095); g.lineTo(0.0024, cy - 0.0075); g.absarc(0, cy - 0.0075, 0.0024, 0, Math.PI, false); g.lineTo(-0.0024, cy - 0.0095); f.holes.push(g);
    const m = sh(new THREE.Mesh(new THREE.ExtrudeGeometry(f, { depth: 0.006, bevelEnabled: true, bevelThickness: 0.0008, bevelSize: 0.0008, bevelSegments: 3, curveSegments: 24 }), ivory)); m.position.set(0, OUTLET_Y, 0.0); OUT.add(m);
    // the dark box behind the slots + brass contact leaves inside each slot
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.026, 0.02), new THREE.MeshStandardMaterial({ color: 0x0b0b0c, roughness: 0.9 })); box.position.set(0, OUTLET_Y + cy, -0.006); OUT.add(box);
    for (const [x, len] of [[0.00635, 0.0064], [-0.00635, 0.008]]) for (const s of [-1, 1]) {
      const leaf = new THREE.Mesh(new THREE.BoxGeometry(0.0004, len * 1.1, 0.012), H.metal(0xc8a052, 0.3)); leaf.position.set(x + s * 0.0007, OUTLET_Y + cy + 0.006, -0.002); OUT.add(leaf); }
  }
  // centre screw, slotted, nickel
  const scr = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.0034, 0.0036, 0.0016, 32), H.metal(0xd9dcdf, 0.25))); scr.rotation.x = Math.PI / 2; scr.position.set(0, OUTLET_Y, 0.0066); OUT.add(scr);
  const sl = new THREE.Mesh(new THREE.BoxGeometry(0.0058, 0.0007, 0.001), new THREE.MeshStandardMaterial({ color: 0x222222 })); sl.position.set(0, OUTLET_Y, 0.0075); sl.rotation.z = 0.5; OUT.add(sl);
}
// USB-C wall charger (generic 20 W brick, 40 × 40 × 30 mm, NEMA 1-15P blades 6.35 mm long … 15.9 mm, 12.7 mm apart) + cable
export const CHG = new THREE.Group(); OUT.add(CHG);
{
  const white = new THREE.MeshPhysicalMaterial({ color: 0xf6f6f4, roughness: 0.42, clearcoat: 0.25, clearcoatRoughness: 0.4 });
  const body = sh(new THREE.Mesh(new RoundedBoxGeometry(0.04, 0.04, 0.03, 6, 0.006), white)); body.position.z = 0.015 + 0.0159; CHG.add(body);
  for (const [x, w] of [[0.00635, 0.0063], [-0.00635, 0.0079]]) { const bl = sh(new THREE.Mesh(new THREE.BoxGeometry(0.0015, w, 0.0159), H.metal(0xd8d4cc, 0.28))); bl.position.set(x, 0, 0.0159 / 2); CHG.add(bl); }
  const port = new THREE.Mesh(new RoundedBoxGeometry(0.0089, 0.0032, 0.004, 3, 0.0015), new THREE.MeshStandardMaterial({ color: 0x111111 })); port.position.set(0, -0.006, 0.0461); CHG.add(port);
  CHG.position.set(0, OUTLET_Y + 0.0194 + 0.006, 0.2); // animated
}
export const CABLE = { pts: [], mesh: null };
{ // USB-C cable: plug at the charger, drapes to the floor, runs off toward the man's hand (rebuilt each frame from a curve)
  const m = new THREE.MeshPhysicalMaterial({ color: 0xf3f3f1, roughness: 0.5, sheen: 0.3 });
  CABLE.mat = m;
}
export function cableTo(p0, p1, sag = 0.25, glowAt = -1) {
  const mid = p0.clone().lerp(p1, 0.5); const pts = [p0, p0.clone().add(V(0, -0.01, 0.06)), V(mid.x, Math.max(0.0035, Math.min(p0.y, p1.y) - sag), mid.z), p1.clone().add(V(0, -0.04, 0)), p1];
  // the cable lies on the floor where the curve dips below it
  const c = new THREE.CatmullRomCurve3(pts); const g = new THREE.TubeGeometry(c, 120, 0.0018, 8, false);
  const P = g.attributes.position; for (let i = 0; i < P.count; i++) if (P.getY(i) < 0.0002) P.setY(i, 0.0002);
  if (CABLE.mesh) { CABLE.mesh.geometry.dispose(); CABLE.mesh.geometry = g; } else { CABLE.mesh = sh(new THREE.Mesh(g, CABLE.mat)); OUT.add(CABLE.mesh); }
  CABLE.curve = c; return c;
}

// ======================================================================= ROOM
export const RO = V(0, 0, -40);
export const ROOM = new THREE.Group(); ROOM.position.copy(RO); H.scene.add(ROOM);
export const RW = 2.6, RD0 = -2.2, RD1 = 2.2, RH = 3.0;   // half width, back wall z, front (open) z, height
export const PRONG = V(-RW, 1.75, -0.55);                 // where the plug's blades come through the LEFT wall (the outlet side, as the reference) (room-local)
export const R = {};                                       // room parts the story animates

// ======================================================================= THE CUTAWAY (reference 0.4–2.7 s)
// The outside wall is cut open just right of the socket: its section shows plaster skin, a timber beam, rubble stone and brick,
// and in it the tiny room, scale 1:k, its LEFT wall right behind the socket (so the plug's blades are the blades we see inside).
// The room itself lives at RO at full size; story.js renders it through CUT.win (a portal) with a camera mapped by k.
export const CUT = { k: 40 };
{
  const k = CUT.k, c = V(0, OUTLET_Y + 0.0194, -0.008).sub(V(PRONG.z - RD1, PRONG.y - RH / 2, -PRONG.x).divideScalar(k)); CUT.c = c;
  const X0 = -0.7, X1 = c.x, Z1 = -1.6, wz0 = c.z + RW / k, wz1 = c.z - RW / k, wy0 = c.y - RH / 2 / k, wy1 = c.y + RH / 2 / k;
  Object.assign(CUT, { wz0, wz1, wy0, wy1 });
  // the wall and skirting stop at the cut
  // after the opening the wall is whole again (the cut is the opening's device; later outside shots see an ordinary room)
  const wallFull = OUT.userData.wall.clone(), skFull = OUT.userData.sk.clone(); wallFull.visible = skFull.visible = false; OUT.add(wallFull, skFull);
  CUT.parts = []; CUT.setOpen = (o) => { for (const p of CUT.parts) p.visible = o; OUT.userData.wall.visible = OUT.userData.sk.visible = o; wallFull.visible = skFull.visible = !o; };
  const wall = OUT.userData.wall, L = 4 + X1; wall.geometry = new THREE.PlaneGeometry(L, 3); const uv = wall.geometry.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * L / 8);
  wall.position.x = (X1 - 4) / 2; OUT.userData.sk.scale.z = L / 8;
  const band = (name, y0, y1, z0, z1, tile, col = 0xffffff, ns = 1) => { if (y1 - y0 < 1e-4 || z0 - z1 < 1e-4) return;
    const m = phMat(name, { rep: (z0 - z1) / tile, repY: (y1 - y0) / tile, ns }); m.color.set(col);
    const b = sh(new THREE.Mesh(new THREE.BoxGeometry(X1 - X0, y1 - y0, z0 - z1), m)); b.position.set((X0 + X1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); OUT.add(b); CUT.parts.push(b); return b; };
  // plaster skin (the painted wall seen in section) the full height, then the layers
  band("painted_plaster_wall", 0, 3, 0, wz0, 0.05, 0x9db8d0, 0.5);
  const up = [["wood_table_001", 0.022, 0.12, 0xffffff], ["rough_block_wall", 0.016, 0.06, 0x9a9aa0], ["red_brick_03", 0.05, 0.09, 0xffffff], ["rough_block_wall", 0.012, 0.06, 0x9a9aa0], ["wood_table_001", 0.03, 0.12, 0xffffff]];
  let y = wy1; for (const [n, h, tl, col] of up) { band(n, y, y + h, wz0, Z1, tl, col); y += h; } band("red_brick_03", y, 3, wz0, Z1, 0.09);
  const dn = [["wood_table_001", 0.026, 0.12, 0xffffff], ["rough_block_wall", 0.016, 0.06, 0x9a9aa0], ["red_brick_03", 0.05, 0.09, 0xffffff], ["rough_block_wall", 0.012, 0.06, 0x9a9aa0]];
  y = wy0; for (const [n, h, tl, col] of dn) { band(n, y - h, y, wz0, Z1, tl, col); y -= h; } band("red_brick_03", 0, y, wz0, Z1, 0.09);
  band("wood_table_001", wy0, wy1, wz1 - 0.012, Z1, 0.12);   // a timber post beyond the room
  band("rough_block_wall", wy0, wy1, wz1, wz1 - 0.012, 0.06, 0x9a9aa0);
  // the window into the room (its material is the portal, set by story.js)
  const win = new THREE.Mesh(new THREE.PlaneGeometry(wz0 - wz1, wy1 - wy0), new THREE.MeshBasicMaterial({ color: 0x000000 })); win.rotation.y = Math.PI / 2; win.position.set(X1 + 0.0002, c.y, c.z); OUT.add(win); CUT.win = win; CUT.parts.push(win);
  // a soft lamp from the camera side so the section reads (the sun-key comes from his left, behind the cut)
  const sp = new THREE.SpotLight(0xfff0dc, 2.2, 0, 0.55, 0.8, 2); sp.position.set(1.1, 0.95, 0.7); sp.target.position.set(0.0, 0.32, -0.03); sp.castShadow = true; sp.shadow.mapSize.set(1024, 1024); sp.shadow.bias = -0.0004; sp.shadow.camera.near = 0.3; sp.shadow.camera.far = 4;
  OUT.add(sp, sp.target); CUT.lamp = sp;
}
{
  const tiles = phMat("blue_floor_tiles_01", { rep: 3.2 }); tiles.roughness = 1;
  const fl = sh(new THREE.Mesh(new THREE.PlaneGeometry(2 * RW, RD1 - RD0), tiles), false, true); fl.rotation.x = -Math.PI / 2; fl.position.set(0, 0, (RD0 + RD1) / 2); ROOM.add(fl);
  fl.geometry.setAttribute("uv2", fl.geometry.attributes.uv);
  const plas = phMat("blue_plaster_weathered", { rep: 2 }); plas.color.set(0x9fc4d6);
  const back = sh(new THREE.Mesh(new THREE.PlaneGeometry(2 * RW, RH), plas), false, true); back.position.set(0, RH / 2, RD0); ROOM.add(back);
  const plasS = phMat("blue_plaster_weathered", { rep: 1.6 }); plasS.color.set(0x9fc4d6);
  for (const s of [-1, 1]) { const w = sh(new THREE.Mesh(new THREE.PlaneGeometry(RD1 - RD0, RH), plasS), false, true); w.rotation.y = -s * Math.PI / 2; w.position.set(s * RW, RH / 2, (RD0 + RD1) / 2); ROOM.add(w); }
  const ceil = sh(new THREE.Mesh(new THREE.PlaneGeometry(2 * RW, RD1 - RD0), new THREE.MeshStandardMaterial({ color: 0x8aa3ad, roughness: 0.9 })), false, true); ceil.rotation.x = Math.PI / 2; ceil.position.set(0, RH, (RD0 + RD1) / 2); ROOM.add(ceil);
  // wainscot rail + skirting (painted wood) on all three walls; cornice
  const woodP = new THREE.MeshPhysicalMaterial({ color: 0x2f5560, roughness: 0.45, clearcoat: 0.3 });
  const rail = (y, h, d) => { const b = sh(new THREE.Mesh(new THREE.BoxGeometry(2 * RW, h, d), woodP)); b.position.set(0, y, RD0 + d / 2); ROOM.add(b);
    for (const s of [-1, 1]) { const c = sh(new THREE.Mesh(new THREE.BoxGeometry(d, h, RD1 - RD0), woodP)); c.position.set(s * (RW - d / 2), y, (RD0 + RD1) / 2); ROOM.add(c); } };
  rail(0.07, 0.14, 0.025); rail(0.95, 0.05, 0.03); rail(RH - 0.06, 0.12, 0.05);
  // the open front: a section through the wall (what a cutaway shows): plaster, studs, insulation, brick — edge of the diorama
  const edgeM = new THREE.MeshStandardMaterial({ color: 0x3a2a20, roughness: 0.9 });
  const lip = sh(new THREE.Mesh(new THREE.BoxGeometry(2 * RW + 0.5, 0.35, 0.3), phMat("red_brick_03", { rep: 1.5 }))); lip.position.set(0, -0.175, RD1 + 0.15); ROOM.add(lip);
  const lipTop = sh(new THREE.Mesh(new THREE.BoxGeometry(2 * RW + 0.5, 0.02, 0.32), edgeM)); lipTop.position.set(0, 0.005, RD1 + 0.15); ROOM.add(lipTop);
}
// props (Poly Haven CC0)
export async function loadRoomProps() {
  const chair = await phModel("ArmChair_01"); chair.scale.setScalar(1.25); chair.position.set(-1.25, 0, -1.25); chair.rotation.y = 0.45; ROOM.add(chair); R.chair = chair;
  const crate = await phModel("wooden_crate_01", 0.6); crate.position.set(-2.1, 0, -1.55); crate.rotation.y = 0.2; ROOM.add(crate); R.crate = crate;
  const cb = new THREE.Box3().setFromObject(crate);
  const clock = await phModel("alarm_clock_01", 0.24); clock.position.set(-2.1, cb.max.y - RO.y, -1.45 - RO.z + RO.z); clock.position.y = cb.max.y; clock.rotation.y = 0.5; ROOM.add(clock); R.clock = clock;
  const mm = await phModel("retro_multimeter", 0.3); mm.position.set(-1.95, cb.max.y, -1.75); mm.rotation.y = 0.9; ROOM.add(mm);
  const tb = await phModel("metal_toolbox", 0.55); tb.position.set(-2.15, 0, -0.5); tb.rotation.y = 1.3; ROOM.add(tb);
  const fb = await phModel("power_box_01", 0.62); fb.position.set(0.45, 1.25, RD0 + 0.02); ROOM.add(fb); R.fusebox = fb;
  const lamp2 = await phModel("hanging_industrial_lamp", 0.7); lamp2.position.set(-2.1, RH - 0.7 + 0.02, 0.9); ROOM.add(lamp2);
  const lamp = await phModel("hanging_industrial_lamp", 0.85); lamp.position.set(1.05, RH - 0.85 + 0.02, 0.95); ROOM.add(lamp); R.lamp = lamp;
  // the sconce model is a kit of parts; keep it (its parts stay where the artist put them, centred by size)
  for (const o of [chair, crate, clock, mm, tb, fb, lamp, lamp2]) o.traverse((m) => { if (m.isMesh && m.material) { m.material.side = THREE.FrontSide; } });
}
// lights of the room: warm bulbs (sconces + pendant), cool fill from the open front
export const RL = {};
{
  const add = (l, p) => { l.position.copy(p).add(RO); H.scene.add(l); return l; };
  RL.pend = add(new THREE.PointLight(0xffc58a, 9, 9, 1.6), V(1.05, RH - 0.7, 0.95)); RL.pend.castShadow = true; RL.pend.shadow.mapSize.set(1024, 1024); RL.pend.shadow.bias = -0.002; RL.pend.shadow.radius = 4;
  RL.sB = add(new THREE.PointLight(0xffc080, 4, 6, 1.7), V(-2.1, RH - 0.6, 0.9));
  RL.fill = add(new THREE.SpotLight(0x9fc8ff, 14, 14, 0.75, 0.8, 1.2), V(0.6, 2.6, 5.5)); RL.fill.target.position.copy(RO).add(V(0, 0.6, -1)); H.scene.add(RL.fill.target);
  RL.gen = add(new THREE.PointLight(0x58c8ff, 0, 3.5, 1.6), V(2.1, 0.7, -1.2));   // the dynamo's glow (by rpm)
}

// ----- running wheel: Ø 2.0 m steel, 0.5 m wide, 64 rungs, spoked back, hub on a stand; turns about z -----
export const WHEEL = { c: V(1.25, 1.18, -1.05), r: 1.0, w: 0.5, ang: 0 };
{
  const g = new THREE.Group(); g.position.copy(WHEEL.c); ROOM.add(g); WHEEL.stand = g;
  const steel = H.metal(0xb9c0c6, 0.28), dark = H.metal(0x4a4f55, 0.45);
  const rot = new THREE.Group(); g.add(rot); WHEEL.rot = rot;
  for (const z of [-WHEEL.w / 2, WHEEL.w / 2]) { const t = sh(new THREE.Mesh(new THREE.TorusGeometry(WHEEL.r, 0.022, 12, 160), steel)); t.position.z = z; rot.add(t);
    const t2 = sh(new THREE.Mesh(new THREE.TorusGeometry(WHEEL.r - 0.05, 0.012, 8, 160), steel)); t2.position.z = z; rot.add(t2); }
  const rung = new THREE.CylinderGeometry(0.009, 0.009, WHEEL.w, 8); rung.rotateX(Math.PI / 2);
  const rungs = new THREE.InstancedMesh(rung, steel, 72); const m4 = new THREE.Matrix4();
  for (let i = 0; i < 72; i++) { const a = (i / 72) * Math.PI * 2; m4.makeTranslation(Math.cos(a) * (WHEEL.r - 0.012), Math.sin(a) * (WHEEL.r - 0.012), 0); rungs.setMatrixAt(i, m4); }
  rungs.castShadow = rungs.receiveShadow = true; rot.add(rungs);
  // back: 8 curved spokes (the reference wheel's sunburst, in pressed steel) + hub
  for (let i = 0; i < 8; i++) { const a0 = (i / 8) * Math.PI * 2; const pts = []; for (let k = 0; k <= 12; k++) { const u = k / 12, a = a0 + u * 0.7, rr = 0.1 + u * (WHEEL.r - 0.14); pts.push(V(Math.cos(a) * rr, Math.sin(a) * rr, -WHEEL.w / 2 - 0.01)); }
    const s = sh(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 30, 0.016, 8), steel)); rot.add(s); }
  const hub = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.08, 40), dark)); hub.rotation.x = Math.PI / 2; hub.position.z = -WHEEL.w / 2 - 0.03; rot.add(hub);
  const pul = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.05, 48), H.metal(0x8a6a3a, 0.35))); pul.rotation.x = Math.PI / 2; pul.position.z = -WHEEL.w / 2 - 0.3; rot.add(pul); WHEEL.pulley = V(0, 0, -WHEEL.w / 2 - 0.3);
  // bolt heads on the pulley so its turning reads
  for (let i = 0; i < 6; i++) { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.012, 6), dark); b.rotation.x = Math.PI / 2; const a = i / 6 * Math.PI * 2; b.position.set(Math.cos(a) * 0.08, Math.sin(a) * 0.08, -WHEEL.w / 2 - 0.27); rot.add(b); }
  const axle = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.5, 16), steel)); axle.rotation.x = Math.PI / 2; axle.position.z = -WHEEL.w / 2 - 0.2; g.add(axle);
  // A-frame stand behind the wheel, feet bolted to the floor
  for (const s of [-1, 1]) { const leg = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.035, 1.35, 16), dark)); leg.position.set(s * 0.32, -0.6, -WHEEL.w / 2 - 0.42); leg.rotation.z = s * 0.27; g.add(leg);
    const ft = sh(new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.02, 0.14), dark)); ft.position.set(s * 0.5, -WHEEL.c.y + 0.01, -WHEEL.w / 2 - 0.42); g.add(ft); }
  const brg = sh(new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.1, 0.1), dark)); brg.position.set(0, 0, -WHEEL.w / 2 - 0.42); g.add(brg);
}
// ----- dynamo: belt from the wheel's pulley; cast housing with cooling fins; x-ray: rotor magnets inside copper coils -----
export const GEN = { c: V(2.05, 0.42, -1.85), rpm: 0, xray: { value: 0 } };
{
  const g = new THREE.Group(); g.position.copy(GEN.c); ROOM.add(g); GEN.g = g;
  const cast = new THREE.MeshPhysicalMaterial({ color: 0xc46a1e, roughness: 0.42, metalness: 0.2, clearcoat: 0.5, clearcoatRoughness: 0.35, transparent: true });
  // x-ray: the housing turns to blue glass (fresnel rim), the inside lights up
  cast.onBeforeCompile = (s) => { s.uniforms.uX = GEN.xray; s.fragmentShader = "uniform float uX;\n" + s.fragmentShader.replace("#include <dithering_fragment>", `#include <dithering_fragment>
    { float f = pow(1.0 - abs(dot(normalize(normal), normalize(vViewPosition))), 2.0); vec3 xr = mix(vec3(0.05, 0.25, 0.5), vec3(0.5, 0.9, 1.4), f);
      gl_FragColor.rgb = mix(gl_FragColor.rgb, xr, uX); gl_FragColor.a = mix(1.0, 0.12 + 0.7 * f, uX); }`); };
  cast.customProgramCacheKey = () => "gencast";
  GEN.castM = cast;
  const len = 0.5, rad = 0.26;
  const shell = sh(new THREE.Mesh(new THREE.CylinderGeometry(rad, rad, len, 64, 1, true), cast)); shell.rotation.x = Math.PI / 2; g.add(shell);
  const finG = new THREE.BoxGeometry(0.03, 0.012, len * 0.9);
  for (let i = 0; i < 28; i++) { const a = (i / 28) * Math.PI * 2; const f = sh(new THREE.Mesh(finG, cast)); f.position.set(Math.cos(a) * (rad + 0.012), Math.sin(a) * (rad + 0.012), 0); f.rotation.z = a; g.add(f); }
  for (const s of [-1, 1]) { const bell = sh(new THREE.Mesh(new THREE.SphereGeometry(rad, 48, 12, 0, Math.PI * 2, 0, 0.55), cast)); bell.scale.set(1, 0.45, 1); bell.rotation.x = s * Math.PI / 2; bell.position.z = s * len / 2; g.add(bell); }
  for (const s of [-1, 1]) { const foot = sh(new THREE.Mesh(new THREE.BoxGeometry(0.1, GEN.c.y - rad + 0.04, len * 0.7), cast)); foot.position.set(s * 0.17, -(GEN.c.y + rad - 0.04) / 2 + 0.0, 0); foot.position.y = -GEN.c.y / 2 - rad / 2 + 0.02; g.add(foot); }
  const tbox = sh(new THREE.Mesh(new RoundedBoxGeometry(0.16, 0.1, 0.18, 4, 0.015), cast)); tbox.position.set(0, rad + 0.05, 0.05); g.add(tbox); GEN.terminal = V(0, rad + 0.1, 0.05);
  // nameplate
  const plateT = H.canvasTex(512, 256, (c, w, h) => { c.fillStyle = "#cfd3d6"; c.fillRect(0, 0, w, h); c.strokeStyle = "#333"; c.lineWidth = 8; c.strokeRect(10, 10, w - 20, h - 20);
    c.fillStyle = "#1b1b1b"; c.font = "bold 64px Arial"; c.textAlign = "center"; c.fillText("DYNAMO", w / 2, 92); c.font = "bold 34px Arial"; c.fillText("TYPE H-1   5 V  ⎓  3 A", w / 2, 150); c.fillText("RPM 1800   №  0042", w / 2, 200); });
  const np = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.08), new THREE.MeshStandardMaterial({ map: plateT, metalness: 0.6, roughness: 0.35 })); np.position.set(0, 0.03, rad + 0.026); np.rotation.set(0, 0, 0);
  np.position.set(-rad - 0.03, 0, 0); np.rotation.y = -Math.PI / 2; g.add(np);
  // shaft + pulley on the front (toward the wheel), belt to the wheel's pulley
  const shaft = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.35, 16), H.metal(0xc0c4c8, 0.25))); shaft.rotation.x = Math.PI / 2; shaft.position.z = len / 2 + 0.1; g.add(shaft);
  const rotP = new THREE.Group(); g.add(rotP); GEN.rotP = rotP;
  const gp = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.05, 40), H.metal(0x8a6a3a, 0.35))); gp.rotation.x = Math.PI / 2; gp.position.z = 0; rotP.add(gp);
  for (let i = 0; i < 4; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.012, 0.012), H.metal(0x3a3a3a, 0.5)); b.rotation.z = i * Math.PI / 4; b.position.z = 0.03; rotP.add(b); }
  // rotor (inside): shaft, 4 magnet poles (red N / blue S), laminated core; stator: 6 copper coils
  const rotor = new THREE.Group(); g.add(rotor); GEN.rotor = rotor;
  const core = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, len * 0.8, 32), H.metal(0x707780, 0.35)); core.rotation.x = Math.PI / 2; rotor.add(core);
  for (let i = 0; i < 4; i++) { const a = i / 4 * Math.PI * 2; const mg = new THREE.Mesh(new RoundedBoxGeometry(0.08, 0.07, len * 0.75, 3, 0.01), new THREE.MeshPhysicalMaterial({ color: i % 2 ? 0x2a5cff : 0xff3328, roughness: 0.3, clearcoat: 1, emissive: i % 2 ? 0x0a1a66 : 0x661008 }));
    mg.position.set(Math.cos(a) * 0.11, Math.sin(a) * 0.11, 0); mg.rotation.z = a; rotor.add(mg); }
  const copper = new THREE.MeshPhysicalMaterial({ color: 0xd27a3c, metalness: 1, roughness: 0.28, emissive: 0x000000 }); GEN.copper = copper;
  GEN.inner = [rotor]; rotor.visible = false;
  for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2 + 0.26;
    const holder = new THREE.Group(); holder.position.set(Math.cos(a) * 0.19, Math.sin(a) * 0.19, 0); holder.rotation.z = a; g.add(holder);
    const coil = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.02, 10, 32), copper); coil.scale.set(1, 3.0, 1); coil.rotation.y = Math.PI / 2; holder.add(coil);
    holder.visible = false; GEN.inner.push(holder); }
}
// belt: wheel pulley (r 0.13) → dynamo pulley (r 0.07), both at the same z, rebuilt once (moving texture shows it run)
export const BELT = {};
{
  const z = WHEEL.c.z + WHEEL.pulley.z;   // world-local z of the wheel pulley
  GEN.rotP.position.z = z - GEN.c.z;       // dynamo pulley in the same plane
  const A = V(WHEEL.c.x, WHEEL.c.y, z), B = V(GEN.c.x, GEN.c.y, z);
  const d = B.clone().sub(A), L = d.length(), ang = Math.atan2(d.y, d.x), r1 = 0.135, r2 = 0.075, beta = Math.asin((r1 - r2) / L);
  // order: around the big pulley (far side), straight to the small pulley, around it, straight back
  const big = [], small = [];
  for (let k = 0; k <= 48; k++) { const a = ang + Math.PI / 2 + beta + (k / 48) * (Math.PI - 2 * beta); big.push(V(A.x + Math.cos(a) * r1, A.y + Math.sin(a) * r1, z)); }
  for (let k = 0; k <= 32; k++) { const a = ang - Math.PI / 2 - beta + (k / 32) * (Math.PI + 2 * beta); small.push(V(B.x + Math.cos(a) * r2, B.y + Math.sin(a) * r2, z)); }
  const loop = [...big, ...small];
  const curve = new THREE.CatmullRomCurve3(loop, true);
  const bt = H.canvasTex(256, 16, (c, w, h) => { c.fillStyle = "#1d1a18"; c.fillRect(0, 0, w, h); c.fillStyle = "#3b332c"; for (let x = 0; x < w; x += 16) c.fillRect(x, 0, 6, h); });
  bt.wrapS = THREE.RepeatWrapping; bt.repeat.set(30, 1);
  const g = new THREE.TubeGeometry(curve, 300, 0.012, 6, true); const m = sh(new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: bt, roughness: 0.7 }))); m.scale.set(1, 1, 1); ROOM.add(m); BELT.mesh = m; BELT.tex = bt;
  BELT.r1 = r1; BELT.r2 = r2;
}
// copper conduit: dynamo terminal → up the back-right corner → along under the ceiling → down the right wall to the plug contacts
export const PIPE = {};
{
  const t = GEN.c.clone().add(GEN.terminal);
  // a pipefitter's path: straight runs joined by bends of radius 0.12 m
  const pts = [t, V(t.x, 1.0, t.z), V(t.x, 1.0, RD0 + 0.12), V(t.x, 2.6, RD0 + 0.12), V(-RW + 0.12, 2.6, RD0 + 0.12), V(-RW + 0.12, 2.6, PRONG.z), V(-RW + 0.12, PRONG.y, PRONG.z), V(-RW + 0.06, PRONG.y, PRONG.z)].filter((p, i, a) => i === 0 || p.distanceTo(a[i - 1]) > 1e-3);
  const curve = new THREE.CurvePath(); let cur = pts[0].clone();
  for (let i = 1; i < pts.length; i++) { const p = pts[i]; if (i < pts.length - 1) { const din = p.clone().sub(pts[i - 1]).normalize(), dout = pts[i + 1].clone().sub(p).normalize(); const r = Math.min(0.12, p.distanceTo(pts[i - 1]) / 2, pts[i + 1].distanceTo(p) / 2);
      const a1 = p.clone().addScaledVector(din, -r), a2 = p.clone().addScaledVector(dout, r); if (cur.distanceTo(a1) > 1e-4) curve.add(new THREE.LineCurve3(cur.clone(), a1)); curve.add(new THREE.QuadraticBezierCurve3(a1, p.clone(), a2)); cur = a2; }
    else curve.add(new THREE.LineCurve3(cur.clone(), p.clone())); }
  const copper = new THREE.MeshPhysicalMaterial({ color: 0xd8875a, metalness: 1, roughness: 0.3, clearcoat: 0.3 });
  const m = sh(new THREE.Mesh(new THREE.TubeGeometry(curve, 400, 0.028, 14), copper)); ROOM.add(m); PIPE.curve = curve; PIPE.mesh = m; PIPE.len = curve.getLength();
  // pipe clamps every ~0.5 m
  for (let u = 0.08; u < 0.95; u += 0.5 / PIPE.len) { const p = curve.getPointAt(u), tg = curve.getTangentAt(u); const c = sh(new THREE.Mesh(new THREE.TorusGeometry(0.034, 0.008, 8, 20), H.metal(0x6b6f74, 0.4))); c.position.copy(p); c.lookAt(p.clone().add(tg)); ROOM.add(c); }
  // pulse layer: a glowing sleeve with bands travelling along u (the "current")
  PIPE.k = { value: 0 }; PIPE.t = { value: 0 }; PIPE.speed = { value: 1 };
  const pm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uK: PIPE.k, uT: PIPE.t, uS: PIPE.speed },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform float uK, uT, uS; varying vec2 vUv; void main(){ float u = vUv.x * ${(PIPE.len / 0.35).toFixed(2)} - uT * uS * 6.0;
      float band = pow(0.5 + 0.5 * sin(u * 6.2831), 6.0); float flick = 0.75 + 0.25 * sin(uT * 91.0 + vUv.x * 40.0);
      float head = smoothstep(uK * 1.25 - 0.08, uK * 1.25 - 0.25, vUv.x);   // the current front advances with uK
      gl_FragColor = vec4(vec3(0.3, 0.75, 1.5) * (0.08 + 0.75 * band) * flick, 1.0) * head * step(0.001, uK); }` });
  const glow = new THREE.Mesh(new THREE.TubeGeometry(curve, 400, 0.033, 10), pm); glow.renderOrder = 5; ROOM.add(glow); PIPE.glow = glow;
}
// the plug's blades coming through the left wall (they ARE the charger's prongs, seen from inside), with brass contacts
export const BLADES = new THREE.Group(); ROOM.add(BLADES);
{
  BLADES.position.copy(PRONG); BLADES.rotation.y = Math.PI;   // they point +x, out of the left wall
  const m = H.metal(0xd8d4cc, 0.25);
  for (const z of [-0.09, 0.09]) { const b = sh(new THREE.Mesh(new RoundedBoxGeometry(0.75, 0.32, 0.05, 3, 0.012), m)); b.position.set(-0.375, 0, z); b.rotation.x = Math.PI / 2; BLADES.add(b);
    const hole = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.06, 24), new THREE.MeshStandardMaterial({ color: 0x111111 })); hole.position.set(-0.55, 0, z); hole.rotation.x = Math.PI / 2; BLADES.add(hole); }
  // brass contact block on the wall that the blades slide into
  const brass = H.metal(0xc9a24e, 0.3);
  const blk = sh(new THREE.Mesh(new RoundedBoxGeometry(0.12, 0.55, 0.42, 4, 0.02), brass)); blk.position.set(-0.06, 0, 0); BLADES.add(blk); BLADES.block = blk;
  // a broken-plaster ring where the blades punched through
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.28, 0.42, 40), new THREE.MeshStandardMaterial({ color: 0x6e7f86, roughness: 1, side: THREE.DoubleSide })); ring.rotation.y = -Math.PI / 2; ring.position.set(-0.005, 0, 0); BLADES.add(ring);
}
// rug (woven, round) where the hamster naps
export const RUG = { c: V(0.15, 0, 0.55), r: 0.95 };
{
  const t = H.canvasTex(1024, 1024, (c, w, h) => { const cx = w / 2; c.fillStyle = "#1c5a5a"; c.fillRect(0, 0, w, h);
    for (let r = cx; r > 0; r -= 6) { const k = Math.floor(r / 60) % 3; c.strokeStyle = ["#2a7c78", "#1f5f5c", "#9fc7b8"][k]; c.globalAlpha = 0.55 + 0.45 * Math.random(); c.lineWidth = 5; c.beginPath(); c.arc(cx, cx, r, 0, Math.PI * 2); c.stroke(); }
    c.globalAlpha = 0.25; for (let i = 0; i < 9000; i++) { c.fillStyle = Math.random() < 0.5 ? "#0c3030" : "#cfe8dc"; c.fillRect(Math.random() * w, Math.random() * h, 2, 1); } c.globalAlpha = 1; });
  const bump = H.canvasTex(512, 512, (c, w, h) => { c.fillStyle = "#808080"; c.fillRect(0, 0, w, h); for (let r = w / 2; r > 0; r -= 3) { c.strokeStyle = r % 6 ? "#a0a0a0" : "#5a5a5a"; c.lineWidth = 2; c.beginPath(); c.arc(w / 2, w / 2, r, 0, Math.PI * 2); c.stroke(); } });
  bump.colorSpace = THREE.NoColorSpace;
  const g = new THREE.CylinderGeometry(RUG.r, RUG.r, 0.018, 96, 1);
  const m = sh(new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: t, bumpMap: bump, bumpScale: 2, roughness: 1, sheen: 1 })), false, true); m.position.copy(RUG.c).add(V(0, 0.009, 0)); ROOM.add(m); RUG.mesh = m;
}
