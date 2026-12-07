// Shared bits for the AI film: dark studio lighting per set, 3D text labels (canvas → plane), glass token tiles.
import { THREE, H, RoundedBoxGeometry } from "./kit/hd.js";
const { V } = H;
export function studioAt(O, o = {}) {
  H.backdrop.visible = true; H.floor.visible = false; H.scene.fog = null;
  H.backdrop.material.uniforms.top.value.set(o.top ?? 0x0b1020); H.backdrop.material.uniforms.bot.value.set(o.bot ?? 0x020306); H.backdrop.material.uniforms.hl.value.set(o.hl ?? 0x142038);
  H.key.color.set(0xfff4e8); H.key.intensity = o.key ?? 2.0; H.key.position.copy(O).add(V(3, 6, 6)); H.key.target.position.copy(O);
  const s = o.shadow ?? 4; Object.assign(H.key.shadow.camera, { left: -s, right: s, top: s, bottom: -s, near: 0.5, far: 40 }); H.key.shadow.camera.updateProjectionMatrix();
  H.rimA.intensity = 1.6; H.rimA.color.set(0x6fa8ff); H.rimA.position.copy(O).add(V(-5, 3, -4)); H.rimB.intensity = 1.2; H.rimB.color.set(0xffb070); H.rimB.position.copy(O).add(V(5, 2, -4));
  H.hemi.intensity = 0.3; H.envK.value = 1.0; H.bloom.strength = o.bloom ?? 0.45;
}
const fontsOk = () => document.fonts.check("800 20px D") && document.fonts.check("700 20px M");
const LBL = [];
/** a flat text label in 3D: height h world units; color; font "D" (display) or "M"; bg pill optional. Redrawn once fonts load. */
export function label3d(text, h = 0.2, o = {}) {
  const font = o.font ?? "M", wgt = o.weight ?? 700, px = 128, pad = o.bg ? 40 : 8;
  const c = document.createElement("canvas"), g = c.getContext("2d");
  const draw = () => { g.font = `${wgt} ${px}px ${font}`; const w = Math.ceil(g.measureText(text).width) + pad * 2; c.width = w; c.height = px * 1.45;
    g.font = `${wgt} ${px}px ${font}`; g.textBaseline = "middle"; g.textAlign = "center";
    if (o.bg) { g.fillStyle = o.bg; const r = c.height / 2; g.beginPath(); g.roundRect(0, 0, w, c.height, r); g.fill(); }
    if (o.stroke) { g.lineWidth = 14; g.strokeStyle = o.stroke; g.strokeText(text, w / 2, c.height / 2); }
    g.fillStyle = o.color ?? "#fff"; g.fillText(text, w / 2, c.height / 2); tx.needsUpdate = true; m.scale.set(h * c.width / c.height, h, 1); };
  const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 8;
  const mat = new THREE.MeshBasicMaterial({ map: tx, transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide, color: new THREE.Color(1, 1, 1).multiplyScalar(o.k ?? 1) });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat); m.renderOrder = o.order ?? 5; draw(); m.userData.redraw = draw; m.userData.ok = fontsOk(); LBL.push(m);
  return m;
}
export function refreshLabels() { if (!fontsOk()) return; for (const m of LBL) if (!m.userData.ok) { m.userData.redraw(); m.userData.ok = true; } }
/** face the camera (billboard) */
const _q = new THREE.Quaternion();
export const face = (m) => { if (m.parent) { m.parent.updateMatrixWorld(); m.parent.getWorldQuaternion(_q); m.quaternion.copy(_q.invert().multiply(H.cam.quaternion)); } else m.quaternion.copy(H.cam.quaternion); };
/** a glass token tile: dark glass slab with the word glowing inside + a lit edge */
const tileGeo = new RoundedBoxGeometry(1, 1, 1, 4, 0.12);
export function tile(word, col = "#7fd3ff") {
  const g = new THREE.Group();
  const glass = new THREE.MeshPhysicalMaterial({ color: 0x0b1424, metalness: 0.1, roughness: 0.08, clearcoat: 1, clearcoatRoughness: 0.05, transparent: true, opacity: 0.82, iridescence: 0.5, iridescenceThicknessRange: [250, 600] });
  const slab = new THREE.Mesh(tileGeo, glass); g.add(slab);
  const txt = label3d(word, 0.42, { font: "D", weight: 800, color: col, k: 1.6 }); txt.position.z = 0.118; g.add(txt);
  const txt2 = label3d(word, 0.42, { font: "D", weight: 800, color: col, k: 1.6 }); txt2.position.z = -0.118; txt2.rotation.y = Math.PI; g.add(txt2);
  const edge = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(1.0, 1.0, 1.0)), new THREE.LineBasicMaterial({ color: new THREE.Color(col).multiplyScalar(1.6), transparent: true, opacity: 0.5, toneMapped: false })); g.add(edge);
  const wpx = Math.max(0.9, txt.scale.x + 0.35); slab.scale.set(wpx, 0.72, 0.22); txt.renderOrder = txt2.renderOrder = 8; edge.scale.copy(slab.scale);
  g.userData = { slab, txt, txt2, edge, glass, w: wpx, setW: () => { const w = Math.max(0.9, txt.scale.x + 0.35); slab.scale.set(w, 0.72, 0.22); edge.scale.copy(slab.scale); g.userData.w = w; } };
  return g;
}
export const fmt = (n) => Math.round(n).toLocaleString("en-US");
