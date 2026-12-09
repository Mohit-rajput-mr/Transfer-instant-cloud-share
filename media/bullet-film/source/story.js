// THE SLOW BULLET — 9:16 motivation short. Opening beats follow the owner's reference (a man fires into a ring-shaped
// steel pipe; the bullet runs all the way round and comes back at him), in our own room, models, camera, words and sound.
// Then our own content: the bullets that really hurt move an inch a day → the UCL habit study (Lally et al. 2010:
// 96 people, ≈66 days, one missed day didn't break it) → aim your slow bullets at the person you want to be.
//  · man + future self: Microsoft Rocketbox "rb-hoodie" (MIT), mocap idle (Rocketbox, MIT), arm IK onto the gun grip
//  · revolver: "revolver" by Volodya_all (Objaverse, CC BY 4.0)
//  · bullet: .357 jacketed flat-nose, true lathe profile (Ø 9.1 mm × 15.5 mm), 6 engraved rifling lands, right twist
import { THREE, H } from "./kit/hd.js";
import { HTEXP } from "./kit/humans.js";
import { GLTFLoader } from "./kit/lib/jsm/loaders/GLTFLoader.js";
import { person, base, rot, D2W, gunQ, placeGun, gw, gd, rightOnGrip, lookAt, curl } from "./cast.js";
import { burst, updateFX, gunSmoke } from "./fx.js";
const { V, clamp, lerp, smooth, ease, out, win, prog, hudEl, hudShow, flash } = H;
const at = H.at, end = H.end, fr = H.fr, scene = H.scene, PI = Math.PI;
window.NOSUB = false;
H.floor.visible = false;
const texL = new THREE.TextureLoader(); const TEXP = [];
const tex = (u, srgb = false, rep = 1) => { let ok; TEXP.push(new Promise((r) => (ok = r))); const t = texL.load(u, ok, undefined, ok); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep, rep); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
function camRange(n, f) { if (H.cam.near !== n || H.cam.far !== f) { H.cam.near = n; H.cam.far = f; H.cam.updateProjectionMatrix(); } }
const hash = (i, k = 0) => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); };

// =====================================================================================================================
// THE ROOM — a test chamber: glossy blue floor tiles (1 m, white grout), dark walls with a fine cyan grid
// =====================================================================================================================
const ROOM = new THREE.Group(); scene.add(ROOM);
const floorTex = H.canvasTex(2048, 2048, (g, w, h) => { const n = 8, s = w / n;
  g.fillStyle = "#3f78b8"; g.fillRect(0, 0, w, h);
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const v = hash(i, j) * 0.06 - 0.03; g.fillStyle = `rgba(${v > 0 ? 255 : 0},${v > 0 ? 255 : 0},${v > 0 ? 255 : 0},${Math.abs(v)})`; g.fillRect(i * s, j * s, s, s); }
  for (let k = 0; k < 9000; k++) { g.fillStyle = `rgba(255,255,255,${hash(k, 3) * 0.035})`; g.fillRect(hash(k, 1) * w, hash(k, 2) * h, 2, 2); }
  g.fillStyle = "#eef4fb"; for (let i = 0; i <= n; i++) { g.fillRect(i * s - 5, 0, 10, h); g.fillRect(0, i * s - 5, w, 10); } });
floorTex.wrapS = floorTex.wrapT = THREE.RepeatWrapping; floorTex.repeat.set(5, 5); floorTex.anisotropy = 16;
const floorRough = H.canvasTex(1024, 1024, (g, w, h) => { const s = w / 8; g.fillStyle = "#3a3a3a"; g.fillRect(0, 0, w, h);
  for (let k = 0; k < 4000; k++) { g.fillStyle = `rgba(255,255,255,${hash(k, 5) * 0.12})`; g.beginPath(); g.arc(hash(k, 6) * w, hash(k, 7) * h, 1 + hash(k, 8) * 6, 0, 7); g.fill(); }
  g.fillStyle = "#d0d0d0"; for (let i = 0; i <= 8; i++) { g.fillRect(i * s - 3, 0, 6, h); g.fillRect(0, i * s - 3, w, 6); } });
floorRough.wrapS = floorRough.wrapT = THREE.RepeatWrapping; floorRough.repeat.set(5, 5); floorRough.colorSpace = THREE.NoColorSpace;
const floorMat = new THREE.MeshPhysicalMaterial({ map: floorTex, roughnessMap: floorRough, roughness: 0.55, clearcoat: 0.9, clearcoatRoughness: 0.08, envMapIntensity: 0.8 });
const FLOOR = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), floorMat); FLOOR.rotation.x = -PI / 2; FLOOR.receiveShadow = true; ROOM.add(FLOOR);
const wallTex = H.canvasTex(1024, 1024, (g, w, h) => { g.fillStyle = "#03070e"; g.fillRect(0, 0, w, h); const n = 16, s = w / n; g.strokeStyle = "rgba(70,190,255,0.85)"; g.lineWidth = 3;
  for (let i = 0; i <= n; i++) { g.beginPath(); g.moveTo(i * s, 0); g.lineTo(i * s, h); g.stroke(); g.beginPath(); g.moveTo(0, i * s); g.lineTo(w, i * s); g.stroke(); } });
wallTex.wrapS = wallTex.wrapT = THREE.RepeatWrapping; wallTex.repeat.set(2.5, 0.75);
const wallMat = new THREE.MeshStandardMaterial({ color: 0x0a0d12, roughness: 0.6, emissive: 0xffffff, emissiveMap: wallTex, emissiveIntensity: 0.55, side: THREE.BackSide });
const WALLS = new THREE.Mesh(new THREE.BoxGeometry(40, 12, 40), [wallMat, wallMat, new THREE.MeshBasicMaterial({ color: 0x020305, side: THREE.BackSide }), new THREE.MeshBasicMaterial({ visible: false }), wallMat, wallMat]);
WALLS.position.y = 6; ROOM.add(WALLS);

// =====================================================================================================================
// THE RING PIPE — 60 mm stainless tube (wall 6 mm) bent into a 2.8 m ring at hip height, open where he stands;
// black steel stands with base plates and saddle clamps. A heat tint runs behind the bullet (uS = bullet's arc position).
// =====================================================================================================================
const R = 1.4, RY = 1.0, TH0 = 0.27, ROD = 0.03, RID = 0.024;
const O = V(-R + 0.15, RY, 0);                                           // ring centre (he stands at x = 0.15, in the gap)
const ringAt = (th) => O.clone().add(V(R * Math.cos(th), 0, R * Math.sin(th)));
const ringDir = (th) => V(-Math.sin(th), 0, Math.cos(th));              // direction of travel (θ increasing)
const ARC = { s2th: (s) => lerp(TH0, 2 * PI - TH0, s) };
class Arc extends THREE.Curve { getPoint(u, o = V()) { return o.copy(ringAt(ARC.s2th(u))); } }
const brushed = H.canvasTex(512, 64, (g, w, h) => { g.fillStyle = "#888"; g.fillRect(0, 0, w, h); for (let k = 0; k < 1400; k++) { g.fillStyle = `rgba(${hash(k) > 0.5 ? 255 : 0},${hash(k) > 0.5 ? 255 : 0},${hash(k) > 0.5 ? 255 : 0},${0.08 + hash(k, 2) * 0.1})`; g.fillRect(hash(k, 1) * w, hash(k, 3) * h, 30 + hash(k, 4) * 120, 1); } });
brushed.wrapS = brushed.wrapT = THREE.RepeatWrapping; brushed.repeat.set(40, 1); brushed.colorSpace = THREE.NoColorSpace;
const HEAT = { s: { value: -1 }, k: { value: 0 } };
function heatMat(base) { base.onBeforeCompile = (sh) => { sh.uniforms.uS = HEAT.s; sh.uniforms.uK = HEAT.k;
  sh.fragmentShader = "uniform float uS, uK;\n" + sh.fragmentShader.replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
    { float d = (uS - vUv.x) * 8.8;                                       // metres behind the bullet
      float h = d > 0.0 ? exp(-d * 1.35) : exp(d * 60.0);
      vec3 c = mix(vec3(0.55, 0.06, 0.0), vec3(1.0, 0.55, 0.18), h); totalEmissiveRadiance += c * h * h * 2.2 * uK; }`); };
  base.defines = { USE_UV: "" }; return base; }
const pipeMat = heatMat(new THREE.MeshPhysicalMaterial({ color: 0xc9cdd2, metalness: 1, roughness: 0.2, roughnessMap: brushed, clearcoat: 0.2 }));
const boreMat = heatMat(new THREE.MeshStandardMaterial({ color: 0x8d9298, metalness: 1, roughness: 0.42, roughnessMap: brushed, side: THREE.BackSide })); boreMat.userData.studio = true;
const RING = new THREE.Group(); scene.add(RING);
const PIPE = new THREE.Mesh(new THREE.TubeGeometry(new Arc(), 600, ROD, 40), pipeMat); PIPE.castShadow = PIPE.receiveShadow = true; RING.add(PIPE);
const BORE = new THREE.Mesh(new THREE.TubeGeometry(new Arc(), 600, RID, 32), boreMat); RING.add(BORE);
for (const th of [TH0, 2 * PI - TH0]) { const a = new THREE.Mesh(new THREE.RingGeometry(RID, ROD, 48), pipeMat); a.position.copy(ringAt(th)); a.lookAt(ringAt(th).add(ringDir(th).multiplyScalar(th < PI ? -1 : 1))); RING.add(a); }
const standMat = new THREE.MeshStandardMaterial({ color: 0x15171a, metalness: 0.6, roughness: 0.45 });
for (const th of [0.75, 1.75, 2.7, 3.6, 4.55, 5.5]) { const p = ringAt(th);
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, RY - ROD, 16), standMat); rod.position.set(p.x, (RY - ROD) / 2, p.z); rod.castShadow = true; RING.add(rod);
  const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.09, 0.012, 40), standMat); plate.position.set(p.x, 0.006, p.z); plate.castShadow = plate.receiveShadow = true; RING.add(plate);
  const clamp_ = new THREE.Mesh(new THREE.TorusGeometry(ROD + 0.004, 0.006, 10, 40, PI), standMat); clamp_.position.copy(p); clamp_.lookAt(p.clone().add(ringDir(th))); clamp_.rotateZ(PI); RING.add(clamp_); }

// =====================================================================================================================
// THE BULLET — .357 jacketed flat-nose: copper jacket, cannelure, 6 engraved lands (right twist, 1 turn in 47.6 cm)
// =====================================================================================================================
function bulletGeo() {
  const pr = [[0, 0], [0.0039, 0], [0.00445, 0.00035], [0.00455, 0.0008]];
  for (let y = 0.0012; y <= 0.0086; y += 0.0002) { const can = y > 0.0063 && y < 0.0071; pr.push([can ? 0.00436 : 0.00455, y]); }
  for (let i = 1; i <= 26; i++) { const s = i / 26; pr.push([0.00455 * Math.sqrt(1 - Math.pow(s * 0.92, 2)), 0.0086 + s * 0.0069]); }
  pr.push([0.0012, 0.0155], [0, 0.0155]);
  const g = new THREE.LatheGeometry(pr.map(([r, y]) => new THREE.Vector2(r, y)), 180); const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); if (y < 0.0009 || y > 0.0085) continue;
    const phi = Math.atan2(z, x) - (y / 0.476) * 2 * PI; const f = ((phi / (2 * PI)) * 6 % 1 + 1) % 1; if (f < 0.32) { const r = Math.hypot(x, z), k = (r - 0.00007) / r; p.setX(i, x * k); p.setZ(i, z * k); } }
  g.computeVertexNormals(); g.rotateX(PI / 2); return g;                    // nose → +z
}
const BGEO = bulletGeo();
const jacket = new THREE.MeshPhysicalMaterial({ color: 0xd27f52, metalness: 1, roughness: 0.2, clearcoat: 0.35, clearcoatRoughness: 0.2 });
const mkBullet = () => { const m = new THREE.Mesh(BGEO, jacket); m.castShadow = true; return m; };
const BUL = mkBullet(); scene.add(BUL);
const BLIGHT = new THREE.PointLight(0xff9a50, 0, 0.6, 2); scene.add(BLIGHT);           // the hot bullet lights the bore

// =====================================================================================================================
// THE REVOLVER (real licensed model) + muzzle flash
// =====================================================================================================================
const gl = new GLTFLoader();
async function makeRevolver() {
  const raw = (await gl.loadAsync("assets/revolver_19f1c001.glb")).scene; raw.traverse((m) => { if (m.isMesh) m.castShadow = m.receiveShadow = true; });
  const G = new THREE.Group(); const inner = new THREE.Group(); inner.add(raw); G.add(inner); inner.rotation.y = -PI / 2;
  let b = new THREE.Box3().setFromObject(inner), s = b.getSize(V()); inner.scale.setScalar(0.245 / s.z);
  b = new THREE.Box3().setFromObject(inner); s = b.getSize(V());
  const grip = V((b.min.x + b.max.x) / 2, b.min.y + 0.33 * s.y, b.min.z + 0.13 * s.z); inner.position.sub(grip);
  G.userData = { muzzle: V(0, b.min.y + 0.86 * s.y - grip.y, b.max.z - grip.z) }; return G; }
const RV = await makeRevolver(); scene.add(RV);
const flashTex = H.canvasTex(256, 256, (g, w) => { const c = w / 2; const r = g.createRadialGradient(c, c, 0, c, c, c); r.addColorStop(0, "rgba(255,255,240,1)"); r.addColorStop(0.18, "rgba(255,210,120,0.9)"); r.addColorStop(0.5, "rgba(255,130,40,0.35)"); r.addColorStop(1, "rgba(255,80,0,0)"); g.fillStyle = r; g.fillRect(0, 0, w, w); });
const FLASH = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.2), new THREE.MeshBasicMaterial({ map: flashTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })); scene.add(FLASH);
const FLIGHT = new THREE.PointLight(0xffb060, 0, 5, 2); scene.add(FLIGHT);

// =====================================================================================================================
// PEOPLE — he and his future self (same man), real mocap idle
// =====================================================================================================================
const MAN = await person("rb-hoodie", "man"), FUT = await person("rb-hoodie", "future");
const MPOS = V(0.15, 0, 0), FPOS = V(0.15, 0, 5.2);

// =====================================================================================================================
// THE DARK STAGE — the room lights go out; one spotlight (haze shaft + drifting dust), later a warm light on his future self
// =====================================================================================================================
const SPOT = new THREE.SpotLight(0xf2f4ff, 0, 14, 0.36, 0.55, 1.6); SPOT.castShadow = true; SPOT.shadow.mapSize.set(1024, 1024); SPOT.shadow.bias = -0.0004; scene.add(SPOT, SPOT.target);
const SPOT2 = new THREE.SpotLight(0xffc98c, 0, 14, 0.34, 0.6, 1.6); SPOT2.castShadow = true; SPOT2.shadow.mapSize.set(1024, 1024); SPOT2.shadow.bias = -0.0004; scene.add(SPOT2, SPOT2.target);
function shaft(col) { const g = new THREE.CylinderGeometry(0.05, 1.45, 7, 48, 1, true); g.translate(0, -3.5, 0);
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { k: { value: 0 }, c: { value: new THREE.Color(col) } },
    vertexShader: `varying float vY; varying vec3 vN, vV; void main(){ vY = -position.y / 7.0; vec4 mv = modelViewMatrix * vec4(position, 1.0); vV = normalize(-mv.xyz); vN = normalize(normalMatrix * normal); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform float k; uniform vec3 c; varying float vY; varying vec3 vN, vV; void main(){ float e = pow(abs(dot(vN, vV)), 2.0); float a = e * (1.0 - vY * 0.75) * 0.07 * k; gl_FragColor = vec4(c * a, a); }` });
  const s = new THREE.Mesh(g, m); s.renderOrder = 8; scene.add(s); return s; }
const SH1 = shaft(0xdfe6ff), SH2 = shaft(0xffd2a0);
const dustN = 500, dustG = new THREE.BufferGeometry(), dustP = new Float32Array(dustN * 3); dustG.setAttribute("position", new THREE.BufferAttribute(dustP, 3));
const DUST = new THREE.Points(dustG, new THREE.PointsMaterial({ color: 0xffffff, size: 0.006, transparent: true, opacity: 0.5, depthWrite: false })); DUST.frustumCulled = false; scene.add(DUST);
function dustAt(t, c) { for (let i = 0; i < dustN; i++) { const y = ((hash(i, 1) * 3.4 + t * 0.03 * (0.5 + hash(i, 2))) % 3.4); const rr = Math.sqrt(hash(i, 3)) * (0.2 + 0.36 * (3.4 - y));
  const a = hash(i, 4) * 6.28 + t * 0.05 * (hash(i, 5) - 0.5); dustP[i * 3] = c.x + Math.cos(a) * rr; dustP[i * 3 + 1] = y; dustP[i * 3 + 2] = c.z + Math.sin(a) * rr; } dustG.attributes.position.needsUpdate = true; }

// the slow bullets: real-size bullets hanging in the dark, all aimed at him
const NB = 44; const SLOW = []; for (let i = 0; i < NB; i++) { const b = mkBullet(); scene.add(b); SLOW.push(b); }
const chest = () => MPOS.clone().add(V(0, 1.28, 0));
function slowHome(i) { // where bullet i hangs (direction + start distance) — the first three are the tagged ones, in front of him
  if (i === 0) return { d: V(0.05, 0.0, 1).normalize(), r: 1.0, y: 1.32 };
  if (i === 1) return { d: V(0.55, 0.08, 1).normalize(), r: 1.25, y: 1.18 };
  if (i === 2) return { d: V(-0.6, 0.15, 1).normalize(), r: 1.35, y: 1.45 };
  const a = hash(i, 1) * 2 * PI, el = (hash(i, 2) - 0.4) * 0.9; return { d: V(Math.cos(a) * Math.cos(el), Math.sin(el), Math.sin(a) * Math.cos(el)), r: 1.2 + hash(i, 3) * 2.2, y: 0.5 + hash(i, 4) * 1.4 }; }

// =====================================================================================================================
// HUD — kinetic type (white, one red word), the typed black card, day counter, study grid, habit curve
// =====================================================================================================================
const RED = "#ff3341";
hudEl("kin", `<div id="kinT" style="width:${H.W - 120}px;text-align:center;font:900 92px/1.02 D;color:#fff;text-transform:uppercase;letter-spacing:-0.01em;text-shadow:0 6px 26px rgba(0,0,0,.6)"></div>`, { left: "60px", top: "300px" });
function kin(t, a, b, words, top = 300, size = 92) { const k = win(t, a, b, 0.12, 0.2); if (k <= 0) return; hudShow("kin", k, { top: top + "px" });
  H.$("kinT").style.fontSize = size + "px";
  H.$("kinT").innerHTML = words.map((w, i) => { const s = clamp((t - a - i * 0.09) / 0.16); const red = w.startsWith("*"); const tx = red ? w.slice(1) : w;
    return `<span style="display:inline-block;margin:0 0.12em;opacity:${s};transform:translateY(${(1 - out(s)) * 30}px) scale(${lerp(1.25, 1, out(s))});color:${red ? RED : "#fff"}">${tx}</span>`; }).join(" "); }
hudEl("blk", `<div style="position:absolute;inset:0;background:#000"></div><div id="blkT" style="position:absolute;left:70px;top:760px;width:940px;font:800 78px/1.12 D;color:#fff"></div>`, { inset: "0", zIndex: 26 });
function typed(t, a, b, txt) { const k = win(t, a, b, 0.01, 0.15); if (k <= 0) return; hudShow("blk", k); const n = Math.floor(clamp((t - a) / Math.max(0.3, (b - a) * 0.75)) * txt.length);
  H.$("blkT").innerHTML = txt.slice(0, n).replace(/\*(\w+)/g, `<span style="color:${RED}">$1</span>`) + `<span style="opacity:${(t * 2.5) % 1 < 0.5 ? 1 : 0}">|</span>`; }
hudEl("day", `<div style="font:700 30px M;letter-spacing:.3em;color:#9fb0c4;text-align:center">DAY</div><div id="dayN" style="font:900 150px/1 D;color:#fff;text-align:center;font-variant-numeric:tabular-nums"></div>`, { left: "0px", width: H.W + "px", top: "170px" });
const dayShow = (t, a, b, n, col = "#fff") => { const k = win(t, a, b, 0.2, 0.25); if (k <= 0) return; hudShow("day", k); H.$("dayN").textContent = Math.round(n).toLocaleString("en-US"); H.$("dayN").style.color = col; };
// tags pinned to 3D points (a thin line from the object to a label)
const TAGS = ["t0", "t1", "t2"].map((id) => { hudEl(id, `<div id="${id}L" style="padding:12px 20px;border-radius:12px;background:rgba(8,10,14,.82);border:1.5px solid rgba(255,255,255,.25);font:800 34px D;color:#fff;letter-spacing:.04em;text-transform:uppercase;white-space:nowrap"></div>`, {}); return id; });
const tagLine = document.createElementNS("http://www.w3.org/2000/svg", "g"); H.$("lines").appendChild(tagLine);
function tags(t, list) { let svg = ""; list.forEach(([id, a, b, p, txt, x, y, col], i) => { const k = win(t, a, b, 0.2, 0.25); if (k <= 0) return; const [px, py] = H.project(p);
  hudShow(id, k, { left: `${x}px`, top: `${y}px`, transform: `translate(-50%,-50%) scale(${lerp(0.85, 1, out(clamp((t - a) / 0.3)))})` }); H.$(id + "L").textContent = txt; H.$(id + "L").style.borderColor = col || "rgba(255,255,255,.25)";
  svg += `<line x1="${px}" y1="${py}" x2="${x}" y2="${y + (y < py ? 30 : -30)}" stroke="${col || "#fff"}" stroke-width="2.5" opacity="${k * 0.85}"/><circle cx="${px}" cy="${py}" r="6" fill="none" stroke="${col || "#fff"}" stroke-width="2.5" opacity="${k}"/>`; });
  tagLine.innerHTML = svg; }
// the study: 96 people
const PERSON = (x, y, c) => `<g transform="translate(${x},${y})" fill="${c}"><circle cx="0" cy="-26" r="11"/><path d="M-16 18 v-20 a16 16 0 0 1 32 0 v20 z"/></g>`;
hudEl("grid", `<div style="position:absolute;left:-60px;top:-230px;width:1080px;height:1920px;background:rgba(0,0,0,.62)"></div><div style="font:700 30px M;letter-spacing:.28em;color:#9fb0c4;text-align:center">UNIVERSITY COLLEGE LONDON · 2010</div>
  <div style="font:900 96px/1 D;color:#fff;text-align:center;margin-top:16px"><span id="gridN">96</span> <span style="font-size:60px">PEOPLE</span></div>
  <svg id="gridS" width="960" height="760" viewBox="0 0 960 760" style="display:block;margin:40px auto 0"></svg>`, { left: "60px", width: "960px", top: "230px" });
const gridPts = []; for (let r = 0; r < 12; r++) for (let c = 0; c < 8; c++) gridPts.push([60 + c * 120, 50 + r * 60]);
function gridShow(t, a, b, hi = 0) { const k = win(t, a, b, 0.25, 0.3); if (k <= 0) return; hudShow("grid", k);
  const n = Math.round(clamp((t - a) / 1.4) * 96); H.$("gridN").textContent = n;
  H.$("gridS").innerHTML = gridPts.slice(0, n).map(([x, y], i) => PERSON(x, y + 10, i < hi ? RED : "#e9eef5")).join(""); }
// the curve: automaticity rises and levels off; median 66 days to 95 % of the plateau (Lally et al. 2010)
hudEl("curve", `<div style="position:absolute;left:-50px;top:-200px;width:1080px;height:1920px;background:rgba(0,0,0,.62)"></div><div style="font:700 28px M;letter-spacing:.24em;color:#9fb0c4;text-align:center">HOW AUTOMATIC THE HABIT FEELS</div>
  <svg id="curveS" width="980" height="900" viewBox="0 0 980 900" style="display:block;margin:26px auto 0"></svg>
  <div style="font:600 24px M;color:#7f8c9a;text-align:center;margin-top:6px">Lally et al., European Journal of Social Psychology, 2010</div>`, { left: "50px", width: "980px", top: "200px" });
const CX0 = 90, CX1 = 930, CY0 = 780, CY1 = 330, DMAX = 120;
const cx = (d) => CX0 + (d / DMAX) * (CX1 - CX0), cy = (a) => CY0 - a * (CY0 - CY1);
const auto = (d) => 1 - Math.exp(-d * Math.log(20) / 66);                      // reaches 95 % at day 66
function curveShow(t, a, b, { draw = 1, cross21 = 0, big66 = 0, miss = 0 }) { const k = win(t, a, b, 0.25, 0.3); if (k <= 0) return; hudShow("curve", k);
  const dEnd = draw * DMAX; let path = ""; for (let d = 0; d <= dEnd; d += 1) { const dip = miss > 0 && d >= 30 && d < 31.5 ? -0.025 : 0; path += `${d ? "L" : "M"}${cx(d).toFixed(1)},${cy(auto(d) + dip).toFixed(1)} `; }
  let s = `<line x1="${CX0}" y1="${CY0}" x2="${CX1}" y2="${CY0}" stroke="#55606c" stroke-width="3"/><line x1="${CX0}" y1="${CY0}" x2="${CX0}" y2="${CY1 - 20}" stroke="#55606c" stroke-width="3"/>`;
  for (const d of [0, 30, 60, 90, 120]) s += `<text x="${cx(d)}" y="${CY0 + 46}" fill="#8a96a3" font-family="M" font-size="26" text-anchor="middle">${d}</text>`;
  s += `<text x="${(CX0 + CX1) / 2}" y="${CY0 + 96}" fill="#8a96a3" font-family="M" font-size="26" letter-spacing="6" text-anchor="middle">DAYS</text>`;
  s += `<path d="${path}" fill="none" stroke="#ffffff" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>`;
  if (cross21 > 0) { const x = cx(21), y = cy(auto(21)); s += `<line x1="${x}" y1="${CY0}" x2="${x}" y2="${y}" stroke="#8a96a3" stroke-width="3" stroke-dasharray="8 8"/><text x="${x}" y="${y - 40}" fill="#c9d2dc" font-family="D" font-weight="900" font-size="110" text-anchor="middle" opacity="${cross21}">21</text>`;
    const c = clamp((cross21 - 0.5) * 2); s += `<line x1="${x - 70}" y1="${y - 110}" x2="${lerp(x - 70, x + 70, c)}" y2="${lerp(y - 110, y - 40, c)}" stroke="${RED}" stroke-width="12" stroke-linecap="round"/>`; }
  if (big66 > 0) { const x = cx(66), y = cy(auto(66)); s += `<line x1="${x}" y1="${CY0}" x2="${x}" y2="${y}" stroke="${RED}" stroke-width="4" stroke-dasharray="10 8" opacity="${big66}"/><circle cx="${x}" cy="${y}" r="16" fill="${RED}" opacity="${big66}"/>
    <text x="${x}" y="${y - 50}" fill="${RED}" font-family="D" font-weight="900" font-size="${lerp(220, 170, out(big66))}" text-anchor="start" opacity="${big66}" dx="40" dy="40">66</text>`; }
  if (miss > 0) { const x = cx(30.5), y = cy(auto(30) - 0.025); s += `<circle cx="${x}" cy="${y}" r="14" fill="none" stroke="#ffd24a" stroke-width="5" opacity="${miss}"/><text x="${x + 30}" y="${y + 70}" fill="#ffd24a" font-family="M" font-weight="700" font-size="30" opacity="${miss}">MISSED A DAY</text>`; }
  H.$("curveS").innerHTML = s; }

// =====================================================================================================================
// LIGHT STATES
// =====================================================================================================================
function roomLight() { const bu = H.backdrop.material.uniforms; if (bu) { bu.top.value.set(0x03070e); bu.bot.value.set(0x03070e); bu.hl.value.set(0x0a1a2a); }
  H.key.color.set(0xf4f8ff); H.key.intensity = 2.6; H.key.position.set(2.5, 9, 4); H.key.target.position.set(-1, 0, 0); H.key.castShadow = true;
  Object.assign(H.key.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: 1, far: 20 }); H.key.shadow.camera.updateProjectionMatrix(); H.key.shadow.bias = -0.0003; H.key.shadow.normalBias = 0.02;
  H.hemi.color.set(0xd6e8ff); H.hemi.groundColor.set(0x2a4a78); H.hemi.intensity = 1.1; H.envK.value = 0.55; H.rimA.intensity = 0.4; H.rimB.intensity = 0.5;
  wallMat.emissiveIntensity = 0.55; floorMat.color.set(0xffffff); SPOT.intensity = SPOT2.intensity = 0; SH1.material.uniforms.k.value = SH2.material.uniforms.k.value = 0; DUST.visible = false; H.r.toneMappingExposure = 1.0; }
function darkLight(k2 = 0) {   // k2 = warm light on the future self
  H.key.intensity = 0.0; H.hemi.intensity = 0.05; H.envK.value = 0.12; H.rimA.intensity = 0.12; H.rimB.intensity = 0.25; wallMat.emissiveIntensity = 0.06; floorMat.color.set(0x8a96a8);
  SPOT.position.copy(MPOS).add(V(0.6, 6.5, 0.9)); SPOT.target.position.copy(MPOS); SPOT.intensity = 120; SH1.position.copy(MPOS).add(V(0, 7.0, 0)); SH1.material.uniforms.k.value = 1;
  SPOT2.position.copy(FPOS).add(V(-0.6, 6.5, -0.9)); SPOT2.target.position.copy(FPOS); SPOT2.intensity = 140 * k2; SH2.position.copy(FPOS).add(V(0, 7.0, 0)); SH2.material.uniforms.k.value = k2;
  DUST.visible = true; H.r.toneMappingExposure = 1.05; }

// =====================================================================================================================
// THE OPENING — timing of the bullet round the ring (slow motion)
// =====================================================================================================================
// fire at T0 (on "bullet"); the bullet runs the arc from T0 to T1, leaves end B and hits his right hip at T2
const T0 = () => fr("l1", 0.3), T1 = () => fr("l2", 0.75), T2 = () => T1() + 0.12;
const arcS = (t) => clamp(Math.pow(prog(t, T0(), T1()), 1.0));
const endA = ringAt(TH0), endB = ringAt(2 * PI - TH0), dirB = ringDir(2 * PI - TH0);
const HIT = endB.clone().addScaledVector(dirB, 0.3);                      // his right hip, from behind
let smokeSet = false;
function gunPose(t) { // the revolver sits in the ring's mouth, in his right hand
  const d = ringDir(TH0), muz = endA.clone().addScaledVector(d, 0.005); const q = gunQ(d);
  RV.quaternion.copy(q); RV.position.copy(muz).sub(RV.userData.muzzle.clone().applyQuaternion(q));
  const rc = rec(t); RV.position.addScaledVector(d, -0.012 * rc); RV.updateMatrixWorld(true); }
const rec = (t) => { const s = t - T0(); return s < 0 || s > 0.5 ? 0 : Math.exp(-s * 12) * Math.sin(Math.min(PI, s * 30) + 0.3); };
function manPose(P, t, { gun = true, hit = 0, look = null, chin = 0 } = {}) {
  base(P, t, { pos: MPOS, yaw: 0 }); P.root.updateMatrixWorld(true);
  if (gun) { gunPose(t); rightOnGrip(P, RV, { trig: 1, elbowOut: 0.5 }); }
  if (look) lookAt(P, look, 0.8);
  if (chin) rot(P, "Bip01 Head", chin, 0, 0);
  if (hit > 0) { const j = Math.exp(-hit * 3.5) * Math.sin(Math.min(PI, hit * 9)); rot(P, "Bip01 Spine1", 0.22 * j, -0.15 * j, 0.1 * j); rot(P, "Bip01 Head", -0.25 * j, 0.2 * j, 0); rot(P, "Bip01 Pelvis", -0.1 * j, 0, 0);
    if (!gun) { rot(P, "Bip01 L UpperArm", 0, 0, 0.0); } }
}

// =====================================================================================================================
// SHOTS
// =====================================================================================================================
await Promise.all([...TEXP, ...HTEXP]);
gunSmoke(0, V(0, -50, 0), V(0, 1, 0), { n: 1 });   // (warms the sprite system)

H.frame("Now you know", async (t) => {
  camRange(0.02, 120); H.cam.up.set(0, 1, 0); window.NOSUB = t > fr("l3", 0.32) && t < at("l4"); H.grade.uniforms.uVig.value = 0.3;
  for (const b of SLOW) b.visible = false; BUL.visible = false; BLIGHT.intensity = 0; FLASH.visible = false; FLIGHT.intensity = 0; HEAT.k.value = 0; HEAT.s.value = -1;
  MAN.root.visible = FUT.root.visible = false; RV.visible = false; RING.visible = true; tagLine.innerHTML = "";
  if (!smokeSet && at("l1") >= 0) { smokeSet = true; gunSmoke(T0(), endA.clone().addScaledVector(ringDir(TH0), -0.02), ringDir(TH0).negate(), { n: 8, k: 0.6 });
    burst("spark", T2(), 26, (i) => ({ p: HIT.clone(), v: V((hash(i, 1) - 0.5) * 3, hash(i, 2) * 2, -1 - hash(i, 3) * 2), drag: 1, life: 0.25 + hash(i, 4) * 0.3, spin: 0 })); }

  // bullet on the arc (inside the pipe) — heat follows it
  const s = arcS(t), inPipe = t >= T0() && t < T1();
  if (t >= T0() && t < at("l3")) { HEAT.k.value = 1 - clamp((t - T2()) / 1.2); HEAT.s.value = t < T1() ? s : 1 + (t - T1()) * 2; }
  if (inPipe) { const th = ARC.s2th(s); BUL.visible = true; BUL.position.copy(ringAt(th)); BUL.lookAt(ringAt(th).add(ringDir(th))); BUL.rotateZ(t * 40); BLIGHT.position.copy(BUL.position); BLIGHT.intensity = 0.002; }
  else if (t >= T1() && t < T2() + 0.05) { const u = clamp((t - T1()) / (T2() - T1())); BUL.visible = true; BUL.position.copy(endB).lerp(HIT, u); BUL.lookAt(HIT.clone().add(dirB)); }
  // muzzle flash (inside the mouth of the pipe — light spills out of the gap)
  const fk = clamp(1 - (t - T0()) / 0.07); if (t >= T0() && fk > 0) { FLIGHT.position.copy(endA); FLIGHT.intensity = 25 * fk; FLASH.visible = true; FLASH.position.copy(endA); FLASH.lookAt(H.cam.position); FLASH.scale.setScalar(0.6 + fk); FLASH.material.opacity = fk; }

  // ---- l1 a: wide — the man, the ring, the room
  if (t < fr("l1", 0.26)) { roomLight(); manPose(MAN, t, { look: endA.clone().add(V(0, 0, 0.5)) }); RV.visible = true;
    const k = ease(prog(t, 0, fr("l1", 0.26)));
    H.look(V(lerp(1.3, 1.1, k), lerp(1.75, 1.7, k), lerp(4.6, 4.2, k)), V(-0.55, 0.8, 0), 42); }
  // ---- l1 b: macro — the muzzle in the pipe's mouth, the shot
  else if (t < fr("l1", 0.55)) { roomLight(); manPose(MAN, t, { look: endA.clone().add(V(0, 0, 0.5)) }); RV.visible = true;
    const d = ringDir(TH0), side = V(1, 0, 0); const k = prog(t, fr("l1", 0.26), fr("l1", 0.55));
    const tgt = endA.clone().addScaledVector(d, -0.03);
    H.look(tgt.clone().addScaledVector(side, lerp(0.2, 0.17, k)).add(V(0, 0.05, 0)).addScaledVector(d, lerp(-0.08, -0.05, k)), tgt, 34);
    H.bokeh.enabled = true; H.bokeh.uniforms.focus.value = 0.2; H.bokeh.uniforms.aperture.value = 0.02; H.bokeh.uniforms.maxblur.value = 0.012;
    flash(t, T0(), 0.25, 8, "#ffd9a0"); }
  // ---- l1 c: low front — the heat runs along the pipe past him
  else if (t < at("l2")) { roomLight(); manPose(MAN, t, { look: ringAt(ARC.s2th(s)) }); RV.visible = true; const k = ease(prog(t, fr("l1", 0.55), at("l2")));
    const p = ringAt(ARC.s2th(Math.min(1, s + 0.02)));
    H.look(V(lerp(0.4, 0.2, k), 0.55, lerp(2.4, 2.2, k)), V(lerp(-0.1, -0.25, k), 1.05, 0.2), 44); }
  // ---- l2 a: inside the pipe — the bullet comes round the bend at us, sparks off the wall
  else if (t < fr("l2", 0.3)) { roomLight(); RING.visible = true; manPose(MAN, t, {}); RV.visible = true;
    const sb = s, sc = Math.min(1, sb + 0.035); const th = ARC.s2th(sc); const cp = ringAt(th).add(V(0, 0.004, 0));
    H.look(cp, ringAt(ARC.s2th(sb)), 70); camRange(0.002, 30); BLIGHT.intensity = 0.004; HEAT.k.value = 0.35;
    if ((t * 30 | 0) % 2 === 0) burst("spark", t, 3, (i) => ({ p: BUL.position.clone(), v: V((hash(i + t) - 0.5) * 0.8, (hash(i, 2) - 0.5) * 0.8, (hash(i, 3) - 0.5) * 0.8), drag: 2, life: 0.12, spin: 0 })); }
  // ---- l2 b: top down — the heat races round the ring and back to him
  else if (t < fr("l2", 0.7)) { roomLight(); manPose(MAN, t, { look: ringAt(ARC.s2th(s)) }); RV.visible = true; const k = prog(t, fr("l2", 0.3), fr("l2", 0.7));
    H.cam.up.set(0, 0, -1); H.look(V(O.x + 0.95, 10.5, 0.1), V(O.x + 0.95, 0.9, 0), 34); }
  // ---- l2 c / l3 a: behind him — out of the far end, into his hip; he jerks, hand to the hip
  else if (t < fr("l3", 0.32)) { roomLight(); const hit = t > T2() ? t - T2() : 0; manPose(MAN, t, { hit, look: hit ? HIT.clone().add(V(-0.2, -0.3, -0.6)) : endA.clone() }); RV.visible = true;
    const k = ease(prog(t, fr("l2", 0.7), fr("l3", 0.32)));
    H.look(V(lerp(1.3, 1.0, k), lerp(1.55, 1.5, k), lerp(-2.7, -2.4, k)), V(0.0, 1.05, 0.1), 40); }
  // ---- l3 b: black card, typed
  else if (t < at("l4")) { roomLight(); manPose(MAN, t, { hit: t - T2() }); RV.visible = true; H.look(V(1.0, 1.5, -2.4), V(0, 1.05, 0.1), 40);
    typed(t, fr("l3", 0.32), at("l4"), "Nowhere near what *hurts you most." ); }

  // ---- l4: the lights go out; one spotlight; a single bullet hangs a metre from his chest, creeping an inch a day
  else if (t < at("l5")) { darkLight(0); RING.visible = false; manPose(MAN, t, { gun: false, look: chest().add(V(0, 0, 1)) }); dustAt(t, MPOS);
    const b = SLOW[0], h = slowHome(0); const day = 1 + Math.floor(prog(t, at("l4"), at("l5")) * 30);
    b.visible = true; b.position.copy(MPOS).add(V(0, h.y, 0)).addScaledVector(h.d, h.r - day * 0.0254 * 0.6); b.lookAt(MPOS.clone().add(V(0, h.y, 0))); b.rotateZ(t * 0.4);
    const k = ease(prog(t, at("l4"), at("l5")));
    const tg = b.position.clone(); H.look(tg.clone().add(V(lerp(0.22, 0.14, k), lerp(0.02, 0.01, k), lerp(-0.05, -0.02, k))), tg.clone().add(V(0, 0, -0.01)), 34);
    H.bokeh.enabled = true; H.bokeh.uniforms.focus.value = 0.2; H.bokeh.uniforms.aperture.value = 0.03; H.bokeh.uniforms.maxblur.value = 0.014;
    flash(t, at("l4"), 0.0); dayShow(t, at("l4") + 0.4, at("l5") + 0.1, day); kin(t, fr("l4", 0.45), at("l5"), ["2.5", "cm", "a", "*day"], 1450, 80); }
  // ---- l5: three bullets in front of him, tagged
  else if (t < at("l6")) { darkLight(0); RING.visible = false; manPose(MAN, t, { gun: false, look: chest().add(V(0, 0, 1)) }); dustAt(t, MPOS);
    const days = 30 + prog(t, at("l5"), at("l6")) * 120;
    for (let i = 0; i < 3; i++) { const b = SLOW[i], h = slowHome(i); b.visible = true; b.position.copy(MPOS).add(V(0, h.y, 0)).addScaledVector(h.d, h.r - days * 0.0254 * 0.004); b.lookAt(MPOS.clone().add(V(0, h.y, 0))); b.rotateZ(t * 0.4 + i); }
    const c1 = fr("l5", 0.33), c2 = fr("l5", 0.62), i = t < c1 ? 0 : t < c2 ? 1 : 2, a = [at("l5"), c1, c2][i], bnd = [c1, c2, at("l6")][i];
    const b = SLOW[i], h = slowHome(i), k = ease(prog(t, a, bnd)); const side = V(0, 1, 0).cross(h.d).normalize();
    H.look(b.position.clone().addScaledVector(side, lerp(0.045, 0.035, k) * (i === 1 ? -1 : 1)).addScaledVector(h.d, lerp(0.16, 0.12, k)).add(V(0, 0.018, 0)), b.position.clone().addScaledVector(h.d, -0.02), 34);
    H.bokeh.uniforms.focus.value = 0.15;
    H.bokeh.enabled = true; H.bokeh.uniforms.aperture.value = 0.03; H.bokeh.uniforms.maxblur.value = 0.014;
    const TX = ["One more scroll", "Skipped workout", "“I'll start next week”"];
    tags(t, [[["t0", "t1", "t2"][i], a + 0.1, bnd + 0.05, b.position, TX[i], 540, 640]]);
    dayShow(t, at("l5"), at("l6") + 0.1, days); }
  // ---- l6: wide — dozens of them, all round him, closing in; he doesn't move
  else if (t < at("l7")) { darkLight(0); RING.visible = false; manPose(MAN, t, { gun: false }); dustAt(t, MPOS);
    const kk = prog(t, at("l6"), at("l7")); const days = 150 + kk * 3500;
    for (let i = 0; i < NB; i++) { const b = SLOW[i], h = slowHome(i); b.visible = true; const rr = h.r * lerp(1, 0.55, kk); b.position.copy(MPOS).add(V(0, h.y, 0)).addScaledVector(h.d, rr); b.lookAt(MPOS.clone().add(V(0, h.y * 0.5 + 0.6, 0))); }
    const k = ease(kk); H.look(V(lerp(1.2, 2.6, k), lerp(1.5, 2.4, k), lerp(2.2, 4.4, k)), V(0.15, 1.1, 0), 34);
    dayShow(t, at("l6"), at("l7"), days); kin(t, fr("l6", 0.05), at("l7"), ["None", "of", "them", "*hurt"], 1450, 84); }
  // ---- l7: freeze — what changes everything
  else if (t < at("l8")) { darkLight(0.0); RING.visible = false; manPose(MAN, t, { gun: false, chin: -0.08 }); dustAt(at("l7"), MPOS);
    for (let i = 0; i < NB; i++) { const b = SLOW[i], h = slowHome(i); b.visible = true; b.position.copy(MPOS).add(V(0, h.y, 0)).addScaledVector(h.d, h.r * 0.55); b.lookAt(MPOS.clone().add(V(0, h.y * 0.5 + 0.6, 0))); }
    const k = ease(prog(t, at("l7"), at("l8"))); H.look(V(lerp(0.15, 0.15, k), lerp(1.55, 1.6, k), lerp(3.2, 2.4, k)), V(0.15, 1.35, 0), 36);
    flash(t, at("l7"), 0.5, 5); kin(t, at("l7") + 0.1, at("l8"), ["What", "changes", "*everything"], 330, 104); }
  // ---- l8 – l10: the study (graphics over the dark stage)
  else if (t < at("l11")) { darkLight(0); RING.visible = false; manPose(MAN, t, { gun: false }); dustAt(t, MPOS); H.look(V(0.15, 1.6, 4.0), V(0.15, 1.2, 0), 36); H.grade.uniforms.uVig.value = 0.6;
    H.bokeh.enabled = true; H.bokeh.uniforms.focus.value = 0.5; H.bokeh.uniforms.aperture.value = 0.01; H.bokeh.uniforms.maxblur.value = 0.02;
    if (t < at("l9")) gridShow(t, at("l8"), at("l9"));
    else curveShow(t, at("l9"), at("l11"), { draw: clamp(prog(t, at("l9"), fr("l9", 0.6)) * 1.0), cross21: prog(t, fr("l9", 0.1), fr("l9", 0.45)), big66: prog(t, fr("l9", 0.55), fr("l9", 0.8)), miss: prog(t, at("l10"), at("l10") + 0.5) }); }
  // ---- l11 – l12: turn them round — the bullets swing to face his future self (warm light across the room)
  else if (t < at("l13")) { const k2 = smooth(prog(t, at("l11"), fr("l11", 0.5))); darkLight(k2); RING.visible = false; manPose(MAN, t, { gun: false, look: FPOS.clone().add(V(0, 1.6, 0)) }); dustAt(t, MPOS);
    base(FUT, t + 3.1, { pos: FPOS, yaw: PI }); FUT.root.updateMatrixWorld(true); rot(FUT, "Bip01 Spine2", -0.06, 0, 0); rot(FUT, "Bip01 Head", -0.06, 0, 0);
    const turn = smooth(prog(t, fr("l11", 0.25), fr("l11", 0.75))), go = prog(t, fr("l11", 0.7), at("l13"));
    for (let i = 0; i < NB; i++) { const b = SLOW[i], h = slowHome(i); b.visible = true; const p0 = MPOS.clone().add(V(0, h.y, 0)).addScaledVector(h.d, h.r * 0.55);
      const lane = V((hash(i, 7) - 0.5) * 1.6, 0.6 + hash(i, 8) * 1.2, 0); const p1 = MPOS.clone().add(lane).add(V(0, 0, 0.9 + hash(i, 9) * 0.6));
      b.position.copy(p0).lerp(p1, turn).add(V(0, 0, go * (1.2 + hash(i, 10) * 0.8)));
      const aim0 = MPOS.clone().add(V(0, h.y * 0.5 + 0.6, 0)), aim1 = b.position.clone().add(V(0, 0, 1)); b.lookAt(aim0.lerp(aim1, turn)); b.rotateZ(t * 0.6); }
    const k = ease(prog(t, at("l11"), at("l13")));
    H.look(V(lerp(0.75, 0.6, k), 1.72, lerp(-1.4, -1.1, k)), V(0.1, 1.3, lerp(3.2, 4.0, k)), lerp(30, 26, k));
    H.bokeh.enabled = true; H.bokeh.uniforms.focus.value = lerp(2.2, 4.4, k); H.bokeh.uniforms.aperture.value = 0.0009; H.bokeh.uniforms.maxblur.value = 0.006;
    if (t < at("l12")) kin(t, fr("l11", 0.45), at("l12"), ["Aim", "them", "at", "who", "you", "*want", "to", "be"], 300, 84);
    else { const c = SLOW.slice(3, 6); tags(t, [["t0", fr("l12", 0.0), at("l13"), c[0].position, "10 pages", 300, 430, "#ffc98c"], ["t1", fr("l12", 0.28), at("l13"), c[1].position, "10 push-ups", 780, 560, "#ffc98c"], ["t2", fr("l12", 0.56), at("l13"), c[2].position, "Every day", 540, 720, "#ffc98c"]]); } }
  // ---- l13: day 1 → 66: the bullets reach him; his light comes up; push in
  else { const kk = prog(t, at("l13"), at("end")); darkLight(1 + kk * 0.6); RING.visible = false; manPose(MAN, t, { gun: false, look: FPOS.clone().add(V(0, 1.6, 0)) }); dustAt(t, FPOS);
    base(FUT, t + 3.1, { pos: FPOS, yaw: PI }); FUT.root.updateMatrixWorld(true); rot(FUT, "Bip01 Spine2", -0.08 * (1 + kk), 0, 0); rot(FUT, "Bip01 Head", -0.08, 0, 0);
    for (let i = 3; i < NB; i++) { const b = SLOW[i]; const arrive = clamp(kk * 1.3 - hash(i, 11) * 0.3); if (arrive >= 0.82) continue; b.visible = true;
      const p0 = MPOS.clone().add(V((hash(i, 7) - 0.5) * 1.6, 0.6 + hash(i, 8) * 1.2, 2.1 + hash(i, 10) * 0.8)); const p1 = FPOS.clone().add(V((hash(i, 7) - 0.5) * 0.3, 1.0 + hash(i, 8) * 0.5, -0.12));
      b.position.copy(p0).lerp(p1, smooth(arrive)); b.lookAt(p1); }
    const k = ease(kk); H.look(V(lerp(-0.4, 0.05, k), lerp(1.55, 1.65, k), lerp(2.2, 3.7, k)), FPOS.clone().add(V(0, lerp(1.2, 1.6, k), 0)), lerp(36, 26, k));
    const day = 1 + Math.floor(clamp(prog(t, at("l13"), fr("l13", 0.6))) * 65); dayShow(t, at("l13"), at("end") + 0.2, day, day >= 66 ? "#ffc98c" : "#fff");
  }

  updateFX(t, V(0.05, 0, 0));
});
await H.ready();
