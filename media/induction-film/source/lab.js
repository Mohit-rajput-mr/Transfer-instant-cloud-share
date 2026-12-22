import { THREE, H } from "./kit/hd.js"; import * as S from "./set.js"; import * as CK from "./cook.js"; import { HTEXP } from "./kit/humans.js";
const { V } = H; const m = S.makeMagnet(), st = S.makeStand(0.21), st2 = S.makeStand(0.045, 0.1); const D = S.model("Drill_01", V(0, 0, 0));
H.key.position.set(2.2, 3.6, 2.6); H.key.target.position.set(0, 1, 0); Object.assign(H.key.shadow.camera, { left: -1.6, right: 1.6, top: 1.6, bottom: -1.6, near: 0.5, far: 9 }); H.key.shadow.camera.updateProjectionMatrix(); H.key.shadow.normalBias = 0.004; H.hemi.intensity = 0.7;
H.frame("", async (t) => { const n = Math.floor(t); S.HOB.visible = n >= 4; S.COIL.visible = n === 3; S.soup.visible = true; st.visible = n === 1 || n === 2; st2.visible = n === 3; S.plate.visible = n === 0; D.visible = n === 5; S.POT.visible = n > 0; S.boil(t, 1); S.steam(t, 0); S.POT.position.set(0, S.CT + [0, 0.21, 0.21, 0.045, 0.05, 0.05][n] , 0);
 S.field(0, 0, 0); S.charges(0, 0); CK.stand(t); m.visible = n < 3;
 if (n === 0) { m.position.set(-0.05, S.CT + 0.12, 0.04); m.rotation.set(0, 0, 0); CK.fist("R", m.position, V(1, 0, 0), V(0, -1, 0), V(-0.9, -0.5, -0.4)); CK.rest("L"); CK.face(V(0, 0.9, 0.1)); H.look(V(0.5, 1.65, 1.35), V(0, 1.15, -0.1), 40); if (t > 0.5) H.look(V(0.25, 1.15, 0.5), V(-0.05, 1.03, 0), 35); }
 if (n === 1 || n === 2) { m.position.set(0, S.CT + 0.075, 0.0); m.rotation.set(0, 0, Math.PI); CK.fist("R", m.position, V(1, 0, 0), V(0, 1, 0), V(-0.9, -0.7, -0.2)); CK.rest("L"); H.look(V(0.5, 1.4, 1.3), V(0, 1.15, -0.1), 40); if (t > 1.5) H.look(V(0.2, 1.1, 0.6), V(0, 1.02, 0), 35); }
 if (n === 3) { S.COIL.position.set(0, S.CT + 0.022, 0); S.charges(t, 1); S.field(1, 1, t); H.look(V(0.3, 1.35, 0.7), V(0, 0.98, 0), 35); S.heatU.value = t > 3.5 ? 1 : 0; }
 if (n === 4) { H.look(V(0.35, 1.45, 0.8), V(0, 1.0, 0), 38); S.steam(t, 1); }
 if (n === 5) { S.POT.visible = false; D.position.set(0, 1.0, 0); H.look(V(0, 1.1, 0.6), V(0, 1.08, 0), 30); if (t > 5.5) { S.SOCK.visible = true; H.look(V(0.2, 1.35, -2.1), S.SOCK.position, 35); } }
});
await Promise.all([...S.WAIT, ...HTEXP]); await H.ready();
