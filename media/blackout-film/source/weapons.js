// THE HARDWARE, to real dimensions:
//  · CBU-94/B = SUU-66/B tactical munitions dispenser (2.34 m long, 406 mm across): fuze nose, three skin panels held by
//    straps (cut open by a linear charge), four spring-out tail fins canted to spin it, two lugs 14 in apart, stencils.
//  · BLU-114/B submunition (17 cm, ~1 kg): aluminium can, a small cloth parachute, an end cap that pops, 147 reels of fibre.
//  · F-117A Nighthawk: "Lockheed Skunkworks F-117 (Nighthawk)" by Jamie Claye (Printables 90000, CC BY), faceted RAM finish,
//    two weapon-bay doors added on the belly (hinged at their outer edges).
import { THREE, H } from "./kit/hd.js";
import { GLTFLoader } from "./kit/lib/jsm/loaders/GLTFLoader.js";
const { V, clamp, lerp } = H;
const scene = H.scene;
const TAU = Math.PI * 2;

// ---------- canvas skin for the dispenser: olive drab, panel seams, straps, yellow band, stencils ----------
function bombSkin() {
  const c = document.createElement("canvas"); c.width = 2048; c.height = 1024; const x = c.getContext("2d");
  // u (x) = around the body (0..1 = 0..360°), v (y) = along it (0 = tail, 1 = nose; canvas y is flipped: top = nose)
  x.fillStyle = "#4c5338"; x.fillRect(0, 0, 2048, 1024);
  for (let i = 0; i < 9000; i++) { x.fillStyle = `rgba(${Math.random() < 0.5 ? "20,22,14" : "120,125,95"},${Math.random() * 0.05})`; x.fillRect(Math.random() * 2048, Math.random() * 1024, 2 + Math.random() * 30, 1 + Math.random() * 3); }
  const Y = (v) => (1 - v) * 1024;
  // three skin panels: seams at 0°, 120°, 240° (u = 0, 1/3, 2/3) between the strap rings
  x.strokeStyle = "rgba(18,20,12,0.9)"; x.lineWidth = 3;
  for (const u of [0.002, 1 / 3, 2 / 3, 0.998]) { x.beginPath(); x.moveTo(u * 2048, Y(0.2)); x.lineTo(u * 2048, Y(0.78)); x.stroke(); }
  // strap rings + rivets
  for (const v of [0.24, 0.42, 0.6, 0.76]) { x.fillStyle = "#3c4230"; x.fillRect(0, Y(v) - 10, 2048, 20); x.fillStyle = "rgba(10,12,8,0.8)"; x.fillRect(0, Y(v) - 11, 2048, 2); x.fillRect(0, Y(v) + 9, 2048, 2);
    for (let i = 0; i < 64; i++) { x.fillStyle = "rgba(160,165,130,0.5)"; x.beginPath(); x.arc(i * 32 + 16, Y(v), 2.5, 0, TAU); x.fill(); } }
  // yellow band (live munition) behind the nose
  x.fillStyle = "#d6a91a"; x.fillRect(0, Y(0.83), 2048, 26);
  // stencils (along the body, on the side facing +x: u ≈ 0.25)
  x.save(); x.translate(0.27 * 2048, Y(0.5)); x.rotate(-Math.PI / 2); x.fillStyle = "rgba(235,232,210,0.92)"; x.textAlign = "center";
  x.font = "bold 46px monospace"; x.fillText("CBU-94/B", 0, -8); x.font = "bold 26px monospace"; x.fillText("SUU-66/B  TMD", 0, 30); x.fillText("BLU-114/B (202)", 0, 62); x.restore();
  x.save(); x.translate(0.77 * 2048, Y(0.5)); x.rotate(-Math.PI / 2); x.fillStyle = "rgba(235,232,210,0.9)"; x.textAlign = "center"; x.font = "bold 46px monospace"; x.fillText("CBU-94/B", 0, 0); x.restore();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
const OD = new THREE.MeshPhysicalMaterial({ map: bombSkin(), roughness: 0.62, metalness: 0.15, clearcoat: 0.25, clearcoatRoughness: 0.5 });
const ODp = OD.clone(); ODp.side = THREE.DoubleSide;
const STEEL = new THREE.MeshPhysicalMaterial({ color: 0x8a8f94, roughness: 0.35, metalness: 0.9 });
const DARK = new THREE.MeshStandardMaterial({ color: 0x1b1d1f, roughness: 0.5, metalness: 0.4 });
const INNER = new THREE.MeshStandardMaterial({ color: 0x6e7276, roughness: 0.55, metalness: 0.6, side: THREE.DoubleSide });

// profile (r, z) tail → nose, metres; z = 0 at mid-length
const L2 = 1.17, R0 = 0.203;
const PROF = [[0.0, -L2], [0.095, -L2], [0.11, -1.12], [0.16, -0.95], [0.195, -0.78], [R0, -0.7], [R0, 0.75], [0.2, 0.84], [0.188, 0.94], [0.165, 1.02], [0.135, 1.09], [0.1, 1.13], [0.085, 1.145], [0.0, L2]];
const lathe = (pts, seg = 64, a0 = 0, da = TAU) => new THREE.LatheGeometry(pts.map(([r, z]) => new THREE.Vector2(r, z)), seg, a0, da);
/** UVs for the skin: u = angle, v = position along the body */
function skinUV(g) { const p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); let a = Math.atan2(x, z) / TAU; if (a < 0) a += 1; uv.setXY(i, a, (y + L2) / (2 * L2)); } uv.needsUpdate = true; return g; }

export function makeBomb() {
  const g = new THREE.Group(); const body = new THREE.Group(); g.add(body);   // lathe is built along +y → rotate so the nose points +z
  body.rotation.x = Math.PI / 2;
  const tail = new THREE.Mesh(skinUV(lathe(PROF.filter(([, z]) => z <= -0.69))), OD); body.add(tail);
  const nose = new THREE.Mesh(skinUV(lathe(PROF.filter(([, z]) => z >= 0.74))), OD); body.add(nose);
  // fuze: proximity sensor window ring + tip
  const fz = new THREE.Mesh(lathe([[0, 1.14], [0.086, 1.14], [0.088, 1.16], [0.06, 1.185], [0, 1.19]], 48), STEEL); body.add(fz);
  // the three skin panels (cylinder), each its own mesh so it can peel away; inner face shows the bay
  const panels = [];
  for (let i = 0; i < 3; i++) { const a0 = (i / 3) * TAU; const pg = new THREE.Group(); body.add(pg);
    const geo = skinUV(lathe([[R0, -0.7], [R0, 0.75]], 32, a0, TAU / 3)); const m = new THREE.Mesh(geo, ODp); pg.add(m);
    const ig = lathe([[R0 - 0.006, -0.7], [R0 - 0.006, 0.75]], 32, a0, TAU / 3); const im = new THREE.Mesh(ig, INNER); pg.add(im);
    pg.userData.mid = a0 + TAU / 6; panels.push(pg); }
  // lugs (14 in = 0.356 m apart) on top (+x of the lathe = up after rotation? we place them at angle u = 0.5 → -z of the lathe)
  for (const z of [-0.178, 0.178]) { const lug = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.009, 8, 16, Math.PI), STEEL); lug.position.set(0, z, -R0 - 0.005); lug.rotation.set(Math.PI / 2, Math.PI / 2, 0); body.add(lug); }
  // tail fins: four, root along the tail cone, spring out to ~0.33 m span each, canted 4° → spin
  const fins = [];
  const fs = new THREE.Shape(); fs.moveTo(0, 0); fs.lineTo(0.0, 0.42); fs.lineTo(0.2, 0.32); fs.lineTo(0.22, 0.04); fs.lineTo(0, 0);
  const fg = new THREE.ExtrudeGeometry(fs, { depth: 0.008, bevelEnabled: true, bevelSize: 0.002, bevelThickness: 0.002, bevelSegments: 1 }); fg.translate(0, 0, -0.004);
  for (let i = 0; i < 4; i++) { const hinge = new THREE.Group(); hinge.rotation.y = (i / 4) * TAU + Math.PI / 4; body.add(hinge);
    const arm = new THREE.Group(); arm.position.set(0.1, -1.165, 0); hinge.add(arm);
    const f = new THREE.Mesh(fg, OD); f.rotation.set(0, 0, 0); arm.add(f); fins.push(arm); }
  g.traverse((o) => { if (o.isMesh) o.castShadow = o.receiveShadow = true; });
  scene.add(g); g.visible = false;
  return { g, body, panels, fins,
    /** fins: 0 folded … 1 deployed; cant (rad) for spin; open 0..1 panels peeled away */
    set(fin = 1, open = 0, spin = 0) { body.rotation.y = spin;
      // folded fins lie flat around the tail cone; deployed they stand out radially, canted 4° (that cant spins the bomb)
      for (const a of fins) { const f = a.children[0]; f.rotation.set(0.07 * fin, lerp(Math.PI / 2 * 0.97, 0, fin), 0); }
      // skin panels: hinge out at the tail end, then fly free, tumbling (open = metres travelled)
      for (const p of panels) { const a = p.userData.mid, k = open; const hinge = Math.min(1, k * 2.5);
        p.position.set(Math.sin(a) * k, k * 0.25 + 0.3 * hinge, Math.cos(a) * k); p.rotation.set(Math.cos(a) * (hinge * 0.9 + k * 0.6), k * 0.4, -Math.sin(a) * (hinge * 0.9 + k * 0.6)); p.visible = k < 25; }
    } };
}

// ---------- BLU-114/B submunition ----------
const ALU = new THREE.MeshPhysicalMaterial({ color: 0xc8cdd2, roughness: 0.38, metalness: 0.55, clearcoat: 0.3 });
const CLOTH = new THREE.MeshPhysicalMaterial({ color: 0xf6f6f2, roughness: 0.85, sheen: 0.6, sheenColor: new THREE.Color(0xffffff), side: THREE.DoubleSide });
const FIBRE = new THREE.MeshStandardMaterial({ color: 0x2c2e33, roughness: 0.4, metalness: 0.6 });
export function makeBomblet() {
  const g = new THREE.Group();
  const can = new THREE.Mesh(lathe([[0, -0.085], [0.03, -0.085], [0.033, -0.08], [0.033, 0.075], [0.03, 0.08], [0.0, 0.08]].map(([r, z]) => [r, z]), 32), ALU); g.add(can);
  // painted band + stencil ring
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.0335, 0.0335, 0.012, 32, 1, true), new THREE.MeshStandardMaterial({ color: 0xd6a91a, roughness: 0.6 })); band.position.y = 0.05; g.add(band);
  const cap = new THREE.Mesh(lathe([[0, 0.0], [0.031, 0.0], [0.032, 0.006], [0.0, 0.01]], 32), ALU); cap.position.y = 0.08; g.add(cap);
  // parachute: 8-gore canopy (domed, scalloped hem) on 8 lines to the bottom of the can
  const chute = new THREE.Group(); g.add(chute);
  const cg = new THREE.SphereGeometry(0.18, 96, 22, 0, TAU, 0.09, 1.06); { const p = cg.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); const a = Math.atan2(z, x); const g = Math.abs(Math.sin(a * 4)); const h = Math.sqrt(x * x + z * z) / 0.165;
    // each gore billows out between two suspension lines; the hem is pulled in a little at every line
    const k = 1 + 0.055 * Math.pow(g, 0.7) * Math.min(1, h * 1.4); p.setXYZ(i, x * k, y + 0.012 * g * h * h, z * k); } cg.computeVertexNormals(); }
  const canopy = new THREE.Mesh(cg, CLOTH); canopy.position.y = 0.32; chute.add(canopy);
  const lines = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: 0xdedad0, transparent: true, opacity: 0.8 })); chute.add(lines);
  { const pts = []; for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; pts.push(0, 0.08, 0, Math.cos(a) * 0.165, 0.32 + 0.0735, Math.sin(a) * 0.165); } lines.geometry.setAttribute("position", new THREE.Float32BufferAttribute(pts, 3)); }
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return { g, can, cap, chute, canopy };
}
/** one fibre reel: a tiny spool wound with dark carbon filament */
export function reelGeo() { // a flanged bobbin: two thin rims and the wound filament between them
  return lathe([[0.003, -0.014], [0.011, -0.014], [0.011, -0.0125], [0.0098, -0.0118], [0.0098, 0.0118], [0.011, 0.0125], [0.011, 0.014], [0.003, 0.014], [0.003, -0.014]], 24); }
export const REELM = new THREE.MeshStandardMaterial({ color: 0x80878f, roughness: 0.55, metalness: 0.3 });

// ---------- F-117A ----------
const RAM = new THREE.MeshPhysicalMaterial({ color: 0x2b2d31, roughness: 0.5, metalness: 0.25, clearcoat: 0.35, clearcoatRoughness: 0.4, flatShading: true });
export async function loadF117() {
  const gl = await new GLTFLoader().loadAsync("kit/models/f117/f117.glb");
  const src = gl.scene.children[0] || gl.scene; let mesh; gl.scene.traverse((o) => { if (o.isMesh) mesh = o; });
  mesh.material = RAM; mesh.castShadow = mesh.receiveShadow = true;
  // real height 3.78 m incl. the V tails; the print model is flatter → stretch y a little
  mesh.scale.set(1, 1.25, 1);
  // belly height under the fuselage (for the bay doors)
  const P = mesh.geometry.attributes.position; let by = 1e9; for (let i = 0; i < P.count; i++) { const x = P.getX(i), z = P.getZ(i); if (Math.abs(x) < 0.9 && z > -3 && z < 2) by = Math.min(by, P.getY(i) * 1.25); }
  const proto = new THREE.Group(); proto.add(mesh);
  proto.userData.belly = by;
  return {
    proto,
    make() { const g = new THREE.Group(); g.add(mesh.clone());
      const doors = []; for (const s of [-1, 1]) { const h = new THREE.Group(); h.position.set(s * 0.95, by - 0.01, -0.4); g.add(h);
        const d = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.03, 4.6), RAM); d.position.set(-s * 0.425, 0, 0); h.add(d); h.userData.s = s; doors.push(h); }
      const bay = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.5, 4.6), new THREE.MeshStandardMaterial({ color: 0x101113, roughness: 0.9 })); bay.position.set(0, by + 0.24, -0.4); g.add(bay);
      g.userData.doors = doors; g.userData.belly = by;
      g.openBay = (k) => { for (const h of doors) h.rotation.z = h.userData.s * -1.45 * k; };
      scene.add(g); return g; },
  };
}
