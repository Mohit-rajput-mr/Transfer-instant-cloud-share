import { THREE, H } from "./kit/hd.js";
import { loadRocketbox } from "./kit/rocketbox.js";
const { V } = H; H.floor.visible = true;
const C = [[[0,56,-22],[0,-56,-22]],[[0,56,-22],[0,-56,22]],[[0,56,22],[0,-56,-22]],[[0,56,22],[0,-56,22]],[[0,56,-35],[0,-56,35]],[[0,56,35],[0,-56,-35]]];
const P = [];
for (let i = 0; i < 6; i++) { const m = await loadRocketbox("rocketbox-male16", "m019"); m.root.rotation.y = 0.6; m.root.position.set((i - 2.5) * 0.95, 0, 0); H.scene.add(m.root); m.pose({ "Bip01 L UpperArm": C[i][0], "Bip01 R UpperArm": C[i][1],  }); P.push(m); }
console.log("bones", Object.keys(P[0].bones).join(","));
H.frame("", async (t) => { H.$("sub").style.display="none"; H.look(V(0, 1.1, 13), V(0, 1.1, 0), 40); });
await H.ready();
