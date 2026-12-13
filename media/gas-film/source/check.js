// test lab: ?show=a,b&cam=x,y,z&tgt=x,y,z&fov=..&r=shadow radius
import { THREE, H } from "./kit/hd.js";
import * as W from "./world.js";
import * as P from "./parts.js";
const q = new URLSearchParams(location.search); const num = (k, d) => (q.get(k) || d).split(",").map(Number);
const { V } = H; const show = (q.get("show") || "").split(",");
const add = (o, x, y, z, ry = 0) => { o.position.set(x, y, z); o.rotation.y = ry; W.scene.add(o); return o; };
if (show.includes("kit")) { const K = await P.stationKit(); add(K.canopy, 0, 0, 0); add(K.shop, -22, 0, 0); add(K.bath, -36, 0, 0); add(K.pump, 14, 0, 6); add(K.sign, 18, 0, 6); }
if (show.includes("cars")) { const C = await P.carKit(); window.INFO = Object.fromEntries(Object.entries(C).map(([k, c]) => [k, c.userData.size.toArray().map((v) => +v.toFixed(2))])); Object.values(C).forEach((c, i) => { add(c, -300, 0, 290 + i * 4, 0); const ar = new THREE.Mesh(new THREE.ConeGeometry(0.4, 1.2, 12), new THREE.MeshBasicMaterial({ color: 0xff0000 })); ar.rotation.z = -Math.PI / 2; ar.position.set(-300 + 3.4, 0.8, 290 + i * 4); W.scene.add(ar); }); const ar = new THREE.ArrowHelper(V(1, 0, 0), V(-30, 2.5, 12), 4, 0xff0000); W.scene.add(ar); }
if (show.includes("big")) { add(P.travelCenter(), 0, 0, -90); add(P.bigCanopy(60), 0, 0, -20); add(P.carWash(), 110, 0, -60); add(P.guideSign([{ t: "NEXT GAS" }, { t: "100 MILES" }]), -20, 0, 34); add(await P.billboard(), 30, 0, 32); add(P.texasFlag(), -70, 0, -30); add(P.footballField(), 0, 9.3, -90); const tk = add(P.tank(), 0, -3, 10); }
const [cx, cy, cz] = num("cam", "30,18,40"), [tx, ty, tz] = num("tgt", "0,2,0");
W.sunAt(V(tx, 0, tz), +(q.get("r") || 40));
await H.ready(); await new Promise((r) => setTimeout(r, +(q.get("wait") || 5000)));
H.look(V(cx, cy, cz), V(tx, ty, tz), +(q.get("fov") || 40));
for (const e of document.querySelectorAll(".ov")) e.style.opacity = 0;
H.comp.render();
window.CHECKED = true;
