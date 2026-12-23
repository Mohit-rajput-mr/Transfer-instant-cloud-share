import { THREE, H } from "./kit/hd.js"; import * as S from "./set.js"; import * as CK from "./cook.js"; import { HTEXP } from "./kit/humans.js";
const { V } = H, { OZ, CT } = S, C = CK.C; const m = S.makeMagnet(), st = S.makeStand(0.21); st.position.set(0, CT, OZ);
const G = new THREE.Group(); S.K.add(G); const D = S.model("Drill_01", V(0, 0, 0)); S.K.remove(D); G.add(D); D.rotation.y = Math.PI / 2; D.position.set(0, -0.1, -0.01);
H.key.position.set(2.2, 3.6, 2.6); H.key.target.position.set(0, 1, 0); Object.assign(H.key.shadow.camera, { left: -1.6, right: 1.6, top: 1.6, bottom: -1.6, near: 0.5, far: 9 }); H.key.shadow.camera.updateProjectionMatrix(); H.key.shadow.normalBias = 0.004; H.hemi.intensity = 0.7;
const err = (b, w) => console.warn("err", b, CK.P.wpos(b).distanceTo(w).toFixed(3));
H.frame("", async (t) => { const n = Math.floor(t), f = t - n; S.HOB.visible = S.COIL.visible = false; st.visible = n > 0; S.plate.visible = n === 0; G.visible = n === 2; S.POT.visible = n > 0; S.boil(t, 0); S.steam(t, 0); S.POT.position.set(0, CT + 0.21, OZ); S.charges(0, 0); S.field(0, 0, 0);
 const c0 = V(0, 1.05, OZ);
 if (n === 0) { CK.stand(t, { lean: 0.36 }); CK.face(V(0, 1.0, OZ), 0.55); m.position.set(-0.05, CT + 0.12, OZ + 0.03); m.rotation.set(0, 0, 0); CK.fist("R", m.position.clone().add(V(0, 0.034, 0)), V(1, 0, 0), V(0, -1, 0), V(-0.9, -0.5, -0.4)); CK.rest("L"); }
 if (n === 1) { CK.stand(t, { lean: 0.3, twist: 0.1 }); CK.face(V(0, 1.0, OZ), 0.55); m.position.set(-0.05, CT + 0.11, OZ); m.rotation.set(0, 0, Math.PI / 2); CK.fist("R", m.position.clone().add(V(-0.034, 0, 0)), V(0, 1, 0), V(0, 0, -1), V(-1, -0.4, 0.1)); CK.rest("L"); }
 if (n === 2) { CK.stand(t, { lean: 0.3, twist: 0.1 }); CK.face(V(0, 1.0, OZ), 0.55); G.position.set(-0.3, CT + 0.06, OZ); G.rotation.set(0, Math.PI / 2, 0); G.updateMatrixWorld(true); m.position.set(-0.02, CT + 0.12, OZ); m.rotation.set(0, 0, Math.PI / 2); C.rightOnGrip(CK.P, G, { trig: 1 }); CK.rest("L"); }
 { const w = CK.P.wpos("Bip01 R Hand"), s = CK.P.wpos("Bip01 R UpperArm"), f3 = CK.P.wpos("Bip01 R Finger2"); if (f < 0.2) console.warn("probe", n, "hand", w.toArray().map((x) => x.toFixed(3)).join(), "shoulder", s.toArray().map((x) => x.toFixed(3)).join(), "knuckle", f3.toArray().map((x) => x.toFixed(3)).join(), "want", JSON.stringify(CK.dbg)); }
 if (f < 0.25) H.look(V(0.45, 1.6, 1.25), V(0, 1.15, -0.2), 40); else if (f < 0.5) H.look(m.position.clone().add(V(0.12, 0.1, 0.42)), m.position.clone().add(V(-0.05, 0, 0)), 38); else if (f < 0.75) H.look(m.position.clone().add(V(-0.5, 0.12, 0.12)), m.position, 38); else H.look(m.position.clone().add(V(-0.1, 0.3, 0.3)), m.position, 38);
});
await Promise.all([...S.WAIT, ...HTEXP]); await H.ready();
