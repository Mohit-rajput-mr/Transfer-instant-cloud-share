// THE FIRST 30 MINUTES — what happens after a nuclear missile is launched at America. YouTube long-form, 16:9, 30 fps.
// Our own script (no reference). Facts: see RESEARCH.md. The President is a dramatization (CREDITS.md). No seals; the hook shows a far blast, no casualties.
// Acts: hook (onlookers + blast wave, hook.js; then the globe) · detection (satellites, IR) · NORAD (room + people) · the President (football, biscuit) ·
// midcourse (warhead, interceptors) · continuity (command planes, bunkers) · you (phone alert, shelter) · minute 30 · ending.
import { THREE, H } from "./kit/hd.js";
import * as GB from "./globe.js";
import * as RM from "./rooms.js";
import * as YO from "./you.js";
import * as HO from "./hook.js";
const { at, end, prog, clamp, smooth, lerp, V, look } = H;
H.landFov = false;
window.FADEIN = 0.6;
H.bloom.strength = 0.5;

// ---------------------------------------------------------------- HUD: mission clock, chapter cards, labels
H.hudEl("clock", `<div style="display:flex;align-items:center;gap:18px;padding:14px 26px 14px 20px;border-radius:14px;background:rgba(6,8,12,.62);border:2px solid rgba(255,80,60,.55);box-shadow:0 0 30px rgba(255,60,40,.25)">
  <div id="cDot" style="width:18px;height:18px;border-radius:50%;background:#ff4a3a;box-shadow:0 0 14px #ff4a3a"></div>
  <div><div id="cT" style="font:800 56px/1 M;color:#fff;letter-spacing:.02em">T+00:00</div><div style="font:700 15px/1.6 M;color:#ff9a8a;letter-spacing:.28em">MINUTES SINCE LAUNCH</div></div></div>`, { left: "48px", top: "44px" });
H.hudEl("chap", `<div style="text-align:left"><div id="chK" style="font:800 22px/1 M;color:#ff6a5a;letter-spacing:.3em"></div><div id="chT" style="font:850 78px/1.02 D;color:#fff;text-shadow:0 6px 30px rgba(0,0,0,.8);margin-top:12px"></div></div>`, { left: "96px", top: "640px" });
H.hudEl("big", `<div id="bigT" style="font:850 120px/1 D;color:#fff;text-align:center;text-shadow:0 8px 40px rgba(0,0,0,.8)"></div><div id="bigS" style="font:700 26px/1.5 M;color:#ff9a8a;letter-spacing:.3em;text-align:center;margin-top:10px"></div>`, { left: "0", right: "0", top: "380px" });
const LB = {};
function label(id, html, col = "#fff") { H.hudEl("lb_" + id, `<div style="display:flex;align-items:center;gap:10px;font:700 24px/1.2 M;color:${col};text-shadow:0 2px 10px #000,0 0 3px #000;white-space:nowrap">${html}</div>`); LB[id] = 1; }
function showLabel(id, p3, k, dx = 22, dy = -14) { if (k <= 0) return; const [x, y, z] = H.project(p3); if (z > 1) return; H.hudShow("lb_" + id, k, { left: `${x + dx}px`, top: `${y + dy}px` }); }
label("launch", "LAUNCH", "#ff8a7a"); label("usa", "UNITED STATES", "#cfe6ff"); label("geo", "22,000 MILES UP", "#9fd0ff"); label("ewr", "WARNING RADARS", "#6fffb0");
label("norad", "NORAD · CHEYENNE MTN", "#6fffb0"); label("pent", "PENTAGON", "#6fffb0"); label("greely", "FORT GREELY, ALASKA", "#6fe3ff"); label("vand", "VANDENBERG, CALIFORNIA", "#6fe3ff");
label("e4", "E-4B · DOOMSDAY PLANE", "#ffd36f"); label("e6", "E-6B · 5-MILE WIRE", "#9fd0ff"); label("raven", "RAVEN ROCK", "#ffd36f"); label("green", "THE GREENBRIER · 1958–1992", "#ffd36f");
label("rv", "WARHEAD · 15,000+ MPH", "#ffb3a0"); label("dec", "DECOYS", "#cfcfd6"); label("hi", "HAWAII", "#ff8a7a"); label("min30", "≈ 30 MIN", "#ff8a7a");
// mission clock: story minutes at each line (the clock is not real time: it jumps ahead between chapters)
const CK = [["h1", 0], ["d1", 0], ["d2", 0.2], ["d3", 0.6], ["n1", 1], ["n2", 2], ["n3", 3], ["p1", 4], ["p4", 6], ["m1", 10], ["m4", 13], ["c1", 15], ["c4", 18], ["y1", 20], ["y2", 21], ["y4", 24], ["y6", 27], ["z1", 30]];
function clockAt(t) { let m = 0; for (let i = 0; i < CK.length; i++) { const [k, v] = CK[i], ta = at(k); if (t < ta) break; const nx = CK[i + 1]; const tb = nx ? at(nx[0]) : ta + 1;
    m = nx ? lerp(v, nx[1], smooth(clamp((t - ta) / Math.max(0.5, tb - ta - 0.5)))) : v; } return m; }
function clock(t) { const m = Math.min(30, clockAt(t)), mm = Math.floor(m), ss = Math.floor((m - mm) * 60);
  H.$("cT").textContent = `T+${String(mm).padStart(2, "0")}:${String(ss).padStart(2, "0")}`; H.$("cDot").style.opacity = 0.35 + 0.65 * (Math.sin(t * 6) > 0 ? 1 : 0);
  if (t > at("d1") - 0.3 && t < at("end") - 0.5) H.hudShow("clock", Math.min(clamp((t - at("d1") + 0.3) / 0.5), clamp((at("end") - 0.5 - t) / 0.5))); }
const CH = [["d1", "MINUTE 0", "Detection"], ["n1", "MINUTE 1", "Is it real?"], ["p1", "MINUTE 4", "The President"], ["m1", "MINUTE 10", "Out in space"], ["c1", "MINUTE 15", "Keeping command"], ["y1", "MINUTE 20", "What you would see"]];
function chapter(t) { for (const [k, kick, txt] of CH) { const a = at(k) - 0.2, b = a + 3.2; if (t < a || t > b) continue; const kk = Math.min(smooth(clamp((t - a) / 0.4)), smooth(clamp((b - t) / 0.5)));
    H.$("chK").textContent = kick; H.$("chT").textContent = txt; H.hudShow("chap", kk, { transform: `translateX(${(1 - kk) * -30}px)` }); } }
function big(t, a, b, txt, sub = "") { const k = Math.min(smooth(clamp((t - a) / 0.5)), smooth(clamp((b - t) / 0.5))); if (k <= 0) return; H.$("bigT").innerHTML = txt; H.$("bigS").textContent = sub; H.hudShow("big", k, { transform: `scale(${lerp(1.04, 1, k)})` }); }

// ---------------------------------------------------------------- globe shots
const G0 = V(0, 0, 0);
const camLL = (lat, lon, d) => GB.ll(lat, lon, d);
const K = { launch: GB.ll(...GB.SITES.launch), target: GB.ll(...GB.SITES.target) };
function orbitCam(t, a, b, [la0, lo0, d0], [la1, lo1, d1], tgt0 = G0, tgt1 = tgt0, fov = 30) {
  const k = smooth(prog(t, a, b)); look(camLL(lerp(la0, la1, k), lerp(lo0, lo1, k), lerp(d0, d1, k)), tgt0.clone().lerp(tgt1, k), fov); }
// the missile's progress along its arc, by story time: boost 0→0.08 (first 3 min), then steady coast
const misS = (t) => { const m = clockAt(t); return m < 3 ? 0.08 * m / 3 : 0.08 + (m - 3) / 27 * 0.92 * 0.97; };
// after the disaster hook (hook.js) cuts to black, the globe: the launch, the title
const G0T = () => at("h2") - 0.15;
function hook(t, a, b) { GB.show(t);
  const s = clamp((t - G0T() - 0.6) / 30) * 0.06; if (t > G0T() + 0.6) GB.drawMissile(s, 1);
  const lf = clamp(1 - Math.abs(t - G0T() - 0.8) / 1.2); GB.launchFlash.visible = lf > 0; GB.launchFlash.position.copy(K.launch.clone().multiplyScalar(1.01)); GB.launchFlash.scale.setScalar(1 + 3 * lf); GB.launchFlash.material.opacity = lf;
  orbitCam(t, a, b, [62, 150, 40], [66, 175, 31], V(0, 3, 0), V(0, 4, 0), 30);
  showLabel("launch", K.launch, clamp((t - G0T() - 1.0) / 0.5) * clamp((at("h3") - t) / 0.5));
  big(t, G0T() + 0.1, at("h3") - 0.2, "THE FIRST<br>30 MINUTES", "WHAT HAPPENS AFTER A LAUNCH"); }
function sats(t, a, b) { GB.show(t); GB.GEO.visible = true; GB.drawMissile(misS(t), 1);
  orbitCam(t, a, b, [24, 140, 70], [18, 175, 150], G0, G0, 34);
  showLabel("geo", GB.sats[0].p, clamp((t - a - 1) / 0.5)); }
function ir(t, a, b) { GB.show(t); const k = smooth(prog(t, a, a + 0.8)); GB.earthUniforms.uIR.value = k; GB.earthUniforms.hotK.value = smooth(prog(t, a + 1.2, a + 2.2)) * (0.8 + 0.2 * Math.sin(t * 20)); GB.clouds.visible = k < 0.5; GB.atmoU.k.value = 1 - 0.8 * k;
  const dir = K.launch.clone().normalize(); const up = V(0, 1, 0);
  look(dir.clone().multiplyScalar(lerp(34, 22, smooth(prog(t, a, b)))), dir.clone().multiplyScalar(GB.R * 0.9), 24);
  H.hudShow("irhud", k, {}); H.$("irBox").style.opacity = clamp((t - a - 1.4) / 0.3) * (Math.sin(t * 9) > -0.3 ? 1 : 0.4); }
H.hudEl("irhud", `<div style="position:absolute;left:0;top:0;width:1920px;height:1080px;font:700 24px/1.4 M;color:#e8f0ff">
  <div style="position:absolute;left:60px;bottom:200px;letter-spacing:.2em">INFRARED · SPACE-BASED WARNING SENSOR</div>
  <div id="irBox" style="position:absolute;left:820px;top:400px;width:280px;height:280px;border:3px solid #ff5a4a;box-shadow:0 0 24px rgba(255,80,60,.6)"><div style="position:absolute;left:0;top:-44px;color:#ff8a7a;letter-spacing:.2em">HEAT SOURCE · LAUNCH</div></div>
  <div style="position:absolute;inset:40px;border:2px solid rgba(255,255,255,.25)"></div></div>`, { left: "0", top: "0" });
function path(t, a, b) { GB.show(t); GB.drawMissile(misS(t), 1);
  orbitCam(t, a, b, [78, 175, 34], [84, -160, 33], V(0, 3, 0), V(0, 3, 0), 30);
  showLabel("usa", K.target, clamp((t - a - 0.6) / 0.5)); showLabel("launch", K.launch, 1);
  showLabel("min30", GB.MIS[80], clamp((t - a - 1.2) / 0.5)); }
function radar(t, a, b) { GB.show(t); GB.drawMissile(misS(t), 1);
  GB.fans.forEach((f, i) => { f.g.visible = true; f.m.material.opacity = 0.12 + 0.08 * Math.sin(t * 4 + i); f.m.rotation.z = Math.sin(t * 0.8 + i) * 0.3; });
  orbitCam(t, a, b, [70, -150, 27], [64, -120, 25], V(0, 5, 0), V(-1, 5, 0), 30);
  showLabel("ewr", GB.ll(...GB.SITES.clear), clamp((t - a - 0.4) / 0.5)); showLabel("norad", GB.ll(...GB.SITES.cheyenne), clamp((t - a - 1.4) / 0.5));
  GB.PINS.cheyenne.visible = GB.PINS.pentagon.visible = true; showLabel("pent", GB.ll(...GB.SITES.pentagon), clamp((t - a - 1.8) / 0.5)); }
function coast(t, a, b) { GB.show(t); const s = misS(t); GB.drawMissile(s, 0); GB.head.visible = false; GB.RV.visible = true;
  const { p, d } = GB.missileAt(s); GB.RV.position.copy(p); GB.RV.lookAt(p.clone().add(d)); GB.RV.children.forEach((m) => (m.visible = !m.userData.decoy)); GB.missileArc.material.uniforms.k.value = 0.35;
  const side = p.clone().normalize().cross(d).normalize(), up = p.clone().normalize();
  const k = prog(t, a, b); look(p.clone().addScaledVector(side, lerp(2.6, 1.8, k)).addScaledVector(up, 0.5).addScaledVector(d, lerp(-1.6, 0.4, k)), p.clone().addScaledVector(up, -0.2), 34);
  showLabel("rv", p, clamp((t - a - 0.8) / 0.5)); }
function interceptors(t, a, b, close = false) { GB.show(t); const s = misS(t); GB.drawMissile(s, 0);
  const k = smooth(prog(t, a + 0.3, b - 0.4)); GB.intArcs.forEach((m, i) => { m.visible = true; m.material.uniforms.prog.value = clamp(k * (1 - i * 0.12)); });
  GB.PINS.greely.visible = GB.PINS.vandenberg.visible = true;
  orbitCam(t, a, b, [60, -135, 24], [55, -125, 22], V(-1, 5, -1), V(-1, 5, -1), 30);
  showLabel("greely", GB.ll(...GB.SITES.greely), clamp((t - a - 0.4) / 0.5)); showLabel("vand", GB.ll(...GB.SITES.vandenberg), clamp((t - a - 0.8) / 0.5)); }
function bullet(t, a, b) { GB.show(t); const s = GB.missileAt(0.62); GB.drawMissile(0.6 + 0.02 * prog(t, a, b), 0); GB.head.visible = false; GB.RV.visible = true;
  GB.RV.position.copy(s.p); GB.RV.lookAt(s.p.clone().add(s.d)); GB.RV.children.forEach((m) => (m.visible = !m.userData.decoy));
  const ia = GB.intArcs[0]; ia.visible = true; const kk = prog(t, a, b - 1.2); ia.material.uniforms.prog.value = lerp(0.82, 1, kk);
  const hp = ia.userData.curve.getPointAt(lerp(0.82, 1, kk)); GB.head.visible = true; GB.head.position.copy(hp); GB.head.material.color.set(0x9fe8ff);
  const f = clamp(1 - Math.abs(t - (b - 1.2)) / 0.5); GB.hitFlash.visible = f > 0; GB.hitFlash.position.copy(s.p); GB.hitFlash.scale.setScalar(1 + 3 * f); GB.hitFlash.material.opacity = f;
  const side = s.p.clone().normalize().cross(s.d).normalize(); look(s.p.clone().addScaledVector(side, 5).addScaledVector(s.p.clone().normalize(), 1.2), s.p, 30); }
function decoys(t, a, b) { GB.show(t); const s = misS(t); GB.drawMissile(s, 0); GB.head.visible = false; GB.RV.visible = true;
  const { p, d } = GB.missileAt(s); GB.RV.position.copy(p); GB.RV.lookAt(p.clone().add(d)); const sp = smooth(prog(t, a, a + 2.5));
  GB.RV.children.forEach((m, i) => { m.visible = true; if (m.userData.decoy) m.scale.setScalar(sp); });
  const side = p.clone().normalize().cross(d).normalize(), up = p.clone().normalize();
  look(p.clone().addScaledVector(side, 3.4).addScaledVector(up, 0.9).addScaledVector(d, 1.5), p.clone().addScaledVector(d, -1.0), 34);
  showLabel("dec", p.clone().addScaledVector(d, -2.0), clamp((t - a - 1.2) / 0.5)); }
function command(t, a, b, wireOn = false) { GB.show(t); GB.drawMissile(misS(t), 0); GB.earthUniforms.lightsK.value = 1.8;
  GB.loopE4.visible = GB.loopE6.visible = true; GB.planeE4.visible = GB.planeE6.visible = true;
  const e4 = GB.loopE4.userData.pts, e6 = GB.loopE6.userData.pts, i4 = Math.floor(((t * 0.06) % 1) * 128), i6 = Math.floor(((t * 0.07 + 0.5) % 1) * 128);
  GB.planeE4.position.copy(e4[i4]); GB.planeE6.position.copy(e6[i6]);
  if (wireOn) { GB.wire.visible = true; GB.wire.position.copy(e6[i6]); GB.wire.lookAt(e6[i6].clone().multiplyScalar(2)); GB.wire.rotateX(Math.PI / 2); GB.wire.material.uniforms.prog.value = smooth(prog(t, a + 0.8, a + 3)); }
  const c = GB.ll(38, -95, GB.R); orbitCam(t, a, b, [30, -95, 19], [32, -93, 17.5], c.clone().multiplyScalar(0.98), c.clone().multiplyScalar(0.99), 30);
  showLabel("e4", e4[i4], clamp((t - a - 0.4) / 0.5)); if (wireOn) showLabel("e6", e6[i6], clamp((t - a - 0.8) / 0.5)); }
function bunkers(t, a, b) { GB.show(t); GB.drawMissile(misS(t), 0); GB.earthUniforms.lightsK.value = 1.8; GB.PINS.ravenrock.visible = GB.PINS.greenbrier.visible = true;
  const c = GB.ll(38.7, -78.5, GB.R); orbitCam(t, a, b, [30, -80, 15.5], [33, -79, 14.2], c, c, 26);
  showLabel("raven", GB.ll(...GB.SITES.ravenrock), clamp((t - a - 0.4) / 0.5)); showLabel("green", GB.ll(...GB.SITES.greenbrier), clamp((t - at("c4") - 3.5) / 0.5), 22, 16); }
function minute30(t, a, b) { GB.show(t); const fade = 1 - smooth(prog(t, at("z2"), at("z2") + 3));
  GB.drawMissile(0.97, 0); GB.head.visible = false; GB.missileArc.material.uniforms.k.value = 0.6 * fade; GB.missileGhost.material.uniforms.k.value = 0.3 * fade;
  // dawn: the sun comes up over the limb
  const k = smooth(prog(t, a, b)); GB.SUN.value.copy(GB.SUN0.clone().lerp(GB.ll(10, -60, 1).normalize(), k).normalize()); H.key.position.copy(GB.SUN.value.clone().multiplyScalar(80));
  orbitCam(t, a, b, [60, -120, 30], [42, -100, 36], V(0, 4, 0), V(0, 2, 0), 30);
  big(t, at("z1") + 0.2, at("z2") - 0.3, "T+30:00", ""); }

// ---------------------------------------------------------------- shot table
const SH = () => [
  [0, G0T() - 0.05, HO.hook],
  [G0T() - 0.05, at("d1") - 0.25, hook],
  [at("d1") - 0.25, at("d2") - 0.25, sats],
  [at("d2") - 0.25, at("d3") - 0.25, ir],
  [at("d3") - 0.25, at("n1") - 0.25, path],
  [at("n1") - 0.25, at("n2") - 0.25, RM.norad],
  [at("n2") - 0.25, at("n3") - 0.25, radar],
  [at("n3") - 0.25, at("n4") - 0.25, RM.tape1979],
  [at("n4") - 0.25, at("p1") - 0.25, RM.petrov],
  [at("p1") - 0.25, at("p2") - 0.25, RM.told],
  [at("p2") - 0.25, at("p3") - 0.25, RM.football],
  [at("p3") - 0.25, at("p4") - 0.25, RM.biscuit],
  [at("p4") - 0.25, at("m1") - 0.25, RM.decide],
  [at("m1") - 0.25, at("m2") - 0.25, coast],
  [at("m2") - 0.25, at("m3") - 0.25, interceptors],
  [at("m3") - 0.25, at("m4") - 0.25, bullet],
  [at("m4") - 0.25, at("c1") - 0.25, decoys],
  [at("c1") - 0.25, at("c2") - 0.25, (t, a, b) => command(t, a, b, false)],
  [at("c2") - 0.25, at("c3") - 0.25, (t, a, b) => command(t, a, b, false)],
  [at("c3") - 0.25, at("c4") - 0.25, (t, a, b) => command(t, a, b, true)],
  [at("c4") - 0.25, at("y1") - 0.25, (t, a, b) => (t < at("c4") + 3.2 ? RM.door(t, a, at("c4") + 3.2) : bunkers(t, at("c4") + 3.2, b))],
  [at("y1") - 0.25, at("y2") - 0.25, YO.phoneIdle],
  [at("y2") - 0.25, at("y4") - 0.25, YO.alert],
  [at("y4") - 0.25, at("y6") - 0.25, YO.shelter],
  [at("y6") - 0.25, at("z1") - 0.25, YO.fallout],
  [at("z1") - 0.25, at("end") - 0.25, minute30],
  [at("end") - 0.25, 1e9, minute30],
];
// ---------------------------------------------------------------- long-form ending (owner 2026-12-07): subscribe + share, no web address
H.$("endc").innerHTML = `<img class="em" src="kit/emblem.svg" style="position:absolute;left:50%;top:150px;width:200px;margin-left:-100px" />
  <img src="kit/logo.svg" style="position:absolute;left:560px;top:400px;width:800px" />
  <div style="position:absolute;left:0;right:0;top:600px;text-align:center"><span style="display:inline-block;background:#e62117;color:#fff;font:800 54px/1 D;letter-spacing:.06em;padding:26px 60px;border-radius:14px;box-shadow:0 10px 40px rgba(230,33,23,.45)">SUBSCRIBE</span></div>
  <div style="position:absolute;left:0;right:0;top:760px;text-align:center;font:700 30px/1.4 M;color:#cfe6ff;letter-spacing:.24em">SHARE IT FOR MORE VIDEOS LIKE THIS</div><div id="endtry" style="display:none"></div>`;
H.$("endc").style.background = "radial-gradient(ellipse at 50% 40%, #121a26, #05070a 70%)";
let SHOTS = null; const BG0 = H.scene.background;
H.frame("", async (t) => {
  SHOTS = SHOTS || SH();
  GB.reset(); RM.reset(); YO.reset(); HO.reset(); H.scene.background = BG0; H.scene.fog = null; H.bloom.strength = 0.5; H.cam.near = 0.02; H.cam.far = 3000; H.cam.updateProjectionMatrix();
  GB.SUN.value.copy(GB.SUN0);
  const s = SHOTS.find(([a, b]) => t >= a && t < b) || SHOTS[SHOTS.length - 1];
  s[2](t, s[0], s[1]);
  clock(t); chapter(t);
});
await RM.load(); await YO.load(); await HO.load();
await H.ready();
