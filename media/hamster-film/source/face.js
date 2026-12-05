// FACES: expressions on the Rocketbox facial rig (_facial.fbx: jaw, lips, mouth corners, cheeks, lids, brows, eyes).
// Each control moves real face bones (skinned by Rocketbox) in the HEAD's own frame (x = his left, y = up, z = forward), metres.
import { THREE } from "./kit/hd.js";
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _s = V();
export function faceRig(P) {
  P.root.updateMatrixWorld(true);
  const head = P.bones["Bip01 Head"]; const rq = P.root.getWorldQuaternion(new THREE.Quaternion()).invert();
  P._hq0 = rq.multiply(head.getWorldQuaternion(new THREE.Quaternion())).invert();   // rest head frame (in avatar frame) → used to map offsets
  P._s0 = {}; for (const [n, b] of Object.entries(P.bones)) P._s0[n] = b.scale.clone();
}
// COMEDY CARICATURE (owner 2026-12-05: "make their faces look like comedy, funny facial structure on all of them"):
// P.cari = { head, eye, nose, jaw, cheek, brow } — bone scales on the real skinned face (1 = as built); eye scales the eyeball
// AND its lids (so the lids still close over it). P.cari.k = expression gain (mouth, brows, cheeks; lids stay ×1).
function caricature(P) { const c = P.cari; if (!c) return;
  const sc = (n, k) => { const b = P.bones["Bip01 " + n]; if (b && k) b.scale.copy(P._s0["Bip01 " + n]).multiplyScalar(k); };
  sc("Head", c.head); sc("MNose", c.nose); sc("MJaw", c.jaw);
  for (const s of ["L", "R"]) { sc(s + "Eye", c.eye); sc(s + "EyeBlinkTop", c.eye); sc(s + "EyeBlinkBottom", c.eye); sc(s + "Cheek", c.cheek);
    sc(s + "InnerEyebrow", c.brow); sc(s + "OuterEyebrow", c.brow); } }
function nudge(P, n, x, y, z) { const b = P.bones["Bip01 " + n]; if (!b) return;
  const head = P.bones["Bip01 Head"]; const w = V(x, y, z).applyQuaternion(P._hq0).applyQuaternion(head.getWorldQuaternion(_q));  // head frame → world
  b.parent.getWorldQuaternion(_q2).invert(); b.parent.getWorldScale(_s); b.position.add(w.applyQuaternion(_q2).divide(_s)); }
const LR = (P, n, x, y, z) => { nudge(P, "L" + n, x, y, z); nudge(P, "R" + n, -x, y, z); };
/** f: { jaw 0..1, smile -1..1 (neg = frown), brows -1..1, browIn 0..1 (worried), browL/browR extra, squint 0..1, blink 0..1,
 *       pucker 0..1 (whisper / "oo"), wide 0..1 (eyes wide), sneer 0..1, lookX/lookY (eyes, -1..1), cheek 0..1 } */
export function face(P, f = {}) {
  if (!P._hq0) faceRig(P);
  caricature(P); P.root.updateMatrixWorld(true);
  const ck = P.cari?.k || 1, hk = P.cari?.head || 1;
  const g = (k) => f[k] || 0, mm = 0.001 * hk, M = 0.0025 * ck * hk, B = 0.0016 * ck * hk;   // gains measured on the rig: mouth ×2.5, brows ×1.6, lids ×1
  const smile = g("smile"), pk = g("pucker"), jaw = g("jaw"), jl = jaw * (P.lipGain || 1);   // lipGain: rigs whose lips barely follow the jaw bone
  // mouth corners: smile = out + up + back, frown = down, pucker = in + forward
  LR(P, "MouthCorner", (smile > 0 ? 3.5 * smile : 0.8 * smile) * M - pk * 6 * M, (smile > 0 ? 4.5 : 4) * smile * M, (-1.5 * Math.max(0, smile) + 4 * pk) * M);
  LR(P, "Upperlip", -pk * 3 * M, (1.5 * smile + 1.5 * g("sneer")) * M, pk * 4 * M);
  nudge(P, "MUpperLip", 0, (g("sneer") * 1.5 + pk * 0.5) * M, pk * 5 * M);
  nudge(P, "MBottomLip", 0, -pk * 0.5 * M - jl * 11 * mm, pk * 5 * M - jl * 2 * mm);
  LR(P, "MouthBottom", -pk * 3 * M, -jl * 9 * mm, pk * 3.5 * M - jl * 2 * mm);
  LR(P, "MouthCorner", 0, -jl * 3 * mm, 0); nudge(P, "MUpperLip", 0, jl * 1.5 * mm, 0);
  LR(P, "Cheek", 0, (3 * Math.max(0, smile) + 2.5 * g("cheek") + 2 * g("squint")) * M, (1.5 * Math.max(0, smile)) * M);
  // brows: up/down, inner up = worry
  const br = g("brows");
  for (const [s, sg] of [["L", 1], ["R", -1]]) { const ex = s === "L" ? g("browL") : g("browR");
    nudge(P, s + "InnerEyebrow", -sg * g("browIn") * 0.5 * B, (br * 5 + g("browIn") * 5 + ex * 5) * B, 0);
    nudge(P, s + "OuterEyebrow", 0, (br * 4.5 - g("browIn") * 1.5 + ex * 5) * B, 0); }
  nudge(P, "MMiddleEyebrow", 0, (br * 3 + g("browIn") * 3) * B, 0);
  // lids: blink closes both, squint raises lower lid / lowers upper; wide opens
  const top = -g("blink") * 9 - g("squint") * 3 + g("wide") * 2.5, bot = g("blink") * 2 + g("squint") * 2.5 - g("wide") * 1.5;
  LR(P, "EyeBlinkTop", 0, top * mm, 0); LR(P, "EyeBlinkBottom", 0, bot * mm, 0);
  // jaw (rotation), eyes (rotation)
  const j = P.bones["Bip01 MJaw"]; if (j && jaw) j.rotateZ(-jaw * 0.3 * (P.jawSign ?? 1));
  for (const s of ["L", "R"]) { const e = P.bones[`Bip01 ${s}Eye`]; if (e) { e.rotateY(g("lookX") * 0.35); e.rotateZ(g("lookY") * 0.25); } }
  P.root.updateMatrixWorld(true);
}
export const EXPR = {
  neutral: {}, smile: { smile: 1, cheek: 0.4, squint: 0.3 }, grin: { smile: 1, jaw: 0.25, cheek: 0.6, squint: 0.4, brows: 0.3 },
  shock: { jaw: 0.8, brows: 1, wide: 1, smile: -0.3 }, worry: { browIn: 1, smile: -0.6, wide: 0.3 }, whisper: { pucker: 0.9, jaw: 0.08, squint: 0.5, browL: 0.8, browR: -0.4 },
  sly: { smile: 0.5, squint: 0.8, browL: -0.4, browR: 0.6, lookX: 0.6 }, proud: { smile: 0.8, brows: 0.5, squint: 0.2 }, blank: { wide: 0.6, brows: 0.25, jaw: 0.05 },
  stern: { brows: -0.8, smile: -0.5, squint: 0.4, sneer: 0.3 },
};
export const mix = (a, b, k) => { const o = {}; for (const key of new Set([...Object.keys(a), ...Object.keys(b)])) o[key] = (a[key] || 0) * (1 - k) + (b[key] || 0) * k; return o; };
