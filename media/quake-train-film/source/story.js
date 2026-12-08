import { THREE, H } from "./kit/hd.js";
import { loaded } from "./common.js";
import { ROCK, rockU, BLOCK, BLOCK2, SEA, seaTopMesh, TOWN, HYPO } from "./rock.js";
const { V } = H;
H.floor.visible = false; H.backdrop.visible = true;
H.frame("", async (t) => {
  ROCK.visible = true; H.cam.near = 0.5; H.cam.far = 600; H.cam.updateProjectionMatrix(); H.envK.value = 0.5;
  rockU.uT.value = t;
  if (t < 5) { rockU.uMode.value = 0; BLOCK.visible = true; BLOCK2.visible = false; SEA.visible = seaTopMesh.visible = true; TOWN.visible = false; rockU.uSnap.value = 0.6; rockU.uLock.value = 1; rockU.uP.value = 8; rockU.uS.value = 4; rockU.uSrc.value.set(HYPO.x, HYPO.y);
    H.look(V(70, 45, 105), V(-6, -12, 7), 30); }
  else { rockU.uMode.value = 1; BLOCK.visible = false; BLOCK2.visible = true; SEA.visible = seaTopMesh.visible = false; TOWN.visible = true; rockU.uSrc.value.set(-38, -28); rockU.uP.value = 40; rockU.uS.value = 22; rockU.uSnap.value = 0;
    H.look(V(70, 40, 108), V(0, -12, 7), 30); }
});
await loaded(); await H.ready();
