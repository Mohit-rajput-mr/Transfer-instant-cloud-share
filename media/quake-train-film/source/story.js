// QUAKE vs BULLET TRAIN — the minute after (2011 Tōhoku): the full film. Timing comes from the voice (vo/lines.json).
import { THREE, H } from "./kit/hd.js";
import { loaded } from "./common.js";
import { MAP, mapU, EPI, LINE, TRAINS, SUBS, SENSOR as SENS_P, sensorDot, YOU, KM, lineMat } from "./map.js";
import { LAND, landU, VIA, TRAIN, trainAt, WIRES, trainU, DECK, SUN } from "./land.js";
import { NOSE_TIP } from "./train.js";
import { CABIN, cabU, CUP, coffeeU, TRAY_Y } from "./cabin.js";
import { ROCK, rockU, BLOCK, BLOCK2, SEA, seaTopMesh, TOWN, HYPO } from "./rock.js";
import { SENSOR, sensU, SCREEN, drawScreen, seis, SUBST, subU, BOGIE, BG, bogU, PANTO, panU, RELAY, relU } from "./mech.js";
const { V, at, end, fr, clamp, lerp, smooth, ease, prog, win, look, move } = H;
const SETS = [MAP, LAND, CABIN, ROCK, SENSOR, SCREEN, SUBST, BOGIE, PANTO, RELAY];
const KEY0 = { pos: H.key.position.clone(), col: H.key.color.clone(), k: H.key.intensity, hemi: H.hemi.intensity };
function set(S, o = {}) {
  for (const x of SETS) x.visible = x === S;
  const studio = !!o.studio;
  H.floor.visible = studio && !o.nofloor; H.backdrop.visible = studio;
  H.cam.near = o.near ?? 0.05; H.cam.far = o.far ?? 400; H.cam.updateProjectionMatrix();
  H.key.position.copy(KEY0.pos); H.key.color.copy(KEY0.col); H.key.intensity = o.key ?? KEY0.k; H.key.castShadow = o.shadow ?? true;
  H.hemi.intensity = o.hemi ?? KEY0.hemi; H.envK.value = o.env ?? 1; H.r.toneMappingExposure = o.exp ?? 1;
  H.rimA.intensity = o.rim ?? 1.6; H.rimB.intensity = o.rim ?? 1.1;
  H.scene.fog = o.fog || null;
}
// ---------- the clock (seconds since the quake) and the train's speed
const A = () => [[at("l5"), 0], [at("l8"), 14], [at("l11"), 15], [at("l13"), 17], [at("l14"), 38], [at("l15"), 60]];
function T(t) { const a = A(); if (t <= a[0][0]) return 0; for (let i = 0; i < a.length - 1; i++) if (t < a[i + 1][0]) return lerp(a[i][1], a[i + 1][1], (t - a[i][0]) / (a[i + 1][0] - a[i][0])); return 60; }
const kmh = (q) => (q < 16 ? 320 : Math.max(0, 320 - 2.9 * (q - 16)));
const ms = (t) => kmh(T(t)) / 3.6;
function dist(t) { let d = 0; for (let s = 0; s < t; s += 0.05) d += ms(s) * Math.min(0.05, t - s); return d; }   // metres travelled (film time)
// ---------- HUD: the clock (top left), the speed (top right)
H.hudEl("clock", `<div style="font:700 26px M;letter-spacing:.22em;color:#ff8a7a">SINCE THE QUAKE</div><div style="font:900 84px/1 D;font-stretch:112%;color:#fff;margin-top:6px;text-shadow:0 6px 22px rgba(0,0,0,.6)">T+<span id="clk">0.0</span><span style="font-size:44px"> s</span></div>`,
  { left: "56px", top: "96px", padding: "20px 28px", borderRadius: "18px", background: "rgba(10,12,16,.62)", border: "1.5px solid rgba(255,255,255,.2)" });
H.hudEl("speed", `<div style="font:700 26px M;letter-spacing:.22em;color:#ffe08a;text-align:right">YOUR SPEED</div><div style="font:900 84px/1 D;font-stretch:112%;color:#fff;margin-top:6px;text-align:right"><span id="kmh">320</span><span style="font-size:40px"> km/h</span></div><div id="mph" style="font:700 30px M;color:#c9d2db;text-align:right;margin-top:6px">199 mph</div>`,
  { right: "56px", top: "96px", padding: "20px 28px", borderRadius: "18px", background: "rgba(10,12,16,.62)", border: "1.5px solid rgba(255,255,255,.2)" });
H.hudEl("brake", `<div style="font:800 30px M;letter-spacing:.2em;color:#fff">EMERGENCY BRAKE</div>`, { right: "56px", top: "322px", padding: "14px 22px", borderRadius: "12px", background: "rgba(220,40,30,.85)" });
const BIGN = H.hudEl("big", `<div style="width:${H.W}px;text-align:center"><div id="bign" style="font:900 190px/0.9 D;font-stretch:112%;color:#fff;text-shadow:0 10px 36px rgba(0,0,0,.6)"></div><div id="bigs" style="font:800 40px D;color:#ffe08a;letter-spacing:.12em;margin-top:14px;text-shadow:0 4px 18px rgba(0,0,0,.8);text-transform:uppercase"></div></div>`, { left: "0px", top: "420px" });
function big(t, a, b, n, s, top = 420) { const k = win(t, a, b, 0.25, 0.25); if (k <= 0) return; H.$("bign").innerHTML = n; H.$("bigs").textContent = s; H.hudShow("big", k, { top: top + "px", transform: `scale(${lerp(1.15, 1, H.out(clamp((t - a) / 0.35)))})` }); }
H.callouts({ epi: ["Epicentre", "#ff4a3a", "70 km off the coast"], sensor: ["Coast seismometer", "#7fd8ff"], you: ["Your train", "#ffffff", "320 km/h"], p: ["P wave", "#ffd0c8", "fast · ~7 km/s · gentle"], s: ["S wave", "#ff4a3a", "slow · ~4 km/s · violent"],
  lock: ["Locked plates", "#ffb070", "strain building for centuries"], guide: ["L-shaped car guide", "#f2c230", "catches the rail"], disc: ["Brake disc", "#ff8a30", "≈ 600 °C"], blade: ["Disconnect switch", "#9fc4ff"], coil: ["No voltage = brake", "#ffa040"] });
// ---------- map helpers
const P_SPEED = EPI.distanceTo(SENS_P) / 14;            // map units per quake-second: the P front reaches the coast sensor at T+14
const S_SPEED = P_SPEED * 4 / 7;                         // S wave: 4 km/s against 7
const red = new THREE.Color(1, 0.18, 0.12).multiplyScalar(2), green = new THREE.Color(0x4dffa0).multiplyScalar(2), dark = new THREE.Color(0.08, 0.08, 0.08);
function mapState(t, o = {}) {
  set(MAP, { near: 0.01, far: 200 });
  const q = T(t);
  mapU.uT.value = t; mapU.uDim.value = o.dim ?? 1;
  mapU.uFlash.value = o.flash ?? 0;
  mapU.uP.value = q > 0 ? q * P_SPEED : -1; mapU.uS.value = q > 0 ? q * S_SPEED : -1;
  const braking = t > fr("l12", 0.8);
  TRAINS.forEach((s, i) => { s.visible = o.trains ?? true; const u = (s.userData.u + (braking ? 0.0 : 0.002) * Math.sin(i) + t * 0.0009 * (i % 2 ? 1 : -1) * (kmh(q) / 320)) % 1; s.position.copy(LINE.getPointAt((u + 1) % 1)).add(V(0, 0.01, 0));
    const k = clamp((t - fr("l12", 0.78) - i * 0.03) / 0.2); s.material.color.copy(green).lerp(red, k); });
  SUBS.forEach((s, i) => { s.visible = o.subs ?? false; const off = clamp((t - at("l11") - 1.0 - Math.abs(i - 13) * 0.06) / 0.15); s.material.color.set(0xffd24a).multiplyScalar(2).lerp(dark, off); });
  sensorDot.visible = o.sensor ?? (q > 5); sensorDot.scale.setScalar(0.14 * (1 + (q > 13.5 && q < 15 ? 0.6 * Math.abs(Math.sin(t * 12)) : 0)));
  YOU.visible = o.you ?? (t > at("l3"));
  lineMat.color.setRGB(1.0, 0.86, 0.25).multiplyScalar(t > fr("l11", 0.3) && t < at("l17") ? 0.6 : 1.6);
}
const MID = EPI.clone().lerp(YOU.position, 0.5);
// ---------- land helpers
function landState(t, o = {}) {
  WIRES.forEach((w) => (w.visible = true));
  set(LAND, { near: 0.5, far: 20000, key: 2.4, hemi: 0.9, env: 0.4, shadow: false, exp: 0.82 });
  H.key.position.copy(SUN).multiplyScalar(100); H.key.color.set(0xffe6c8);
  landU.uT.value = t; landU.uCam.value.copy(H.cam.position);
  const q = T(t);
  landU.uWave.value = o.wave ?? -1e5; landU.uAmp.value = o.amp ?? 0; landU.uRed.value = o.red ?? 0;
  trainU.uLit.value = 0.35;
  const shake = o.shake ?? 0;
  VIA.position.set(0, Math.sin(t * 11) * 0.08 * shake, Math.sin(t * 7.3) * 0.25 * shake);
  return q;
}
// ---------- cabin helpers
function cabState(t, o = {}) {
  set(CABIN, { near: 0.01, far: 50, key: 0, hemi: 0.7, env: 0.6 });
  cabU.uT.value = t; cabU.uSpeed.value = ms(t); cabU.uOff.value = dist(t);
  coffeeU.uT.value = t;
  const brakeK = clamp((t - at("l13")) / 0.8);         // the braking load arrives (T+17)
  const settle = clamp((t - at("l18")) / 1.2);
  coffeeU.uTilt.value.set(0, 0.11 * brakeK * (1 - settle) + Math.sin(t * 7) * 0.01 * brakeK);
  coffeeU.uSlosh.value = (o.shake ?? 0) + brakeK * 0.2 * (1 - settle);
  CUP.position.set(-0.15, TRAY_Y, 0.17 - 0.028 * smooth(clamp((t - fr("l13", 0.2)) / 1.4)));
  CABIN.position.set(0, Math.sin(t * 23) * 0.0012 * (o.shake ? 4 : 1), 0);
}
// ---------- the rock
function rockState(t, mode) {
  set(ROCK, { studio: true, nofloor: true, near: 0.5, far: 600, env: 0.5 });
  rockU.uT.value = t; rockU.uMode.value = mode;
  BLOCK.visible = mode === 0; BLOCK2.visible = mode === 1; SEA.visible = seaTopMesh.visible = mode === 0; TOWN.visible = mode === 1;
}
// ===================================================================================================== shots
H.frame("Now you know", async (t) => {
  const q = T(t);
  // ---- l1: thirty trains on the map at dusk → the sea floor tears
  if (t < fr("l1", 0.55)) {
    // v2 opener: the E5 nose at 320 km/h, the camera racing just ahead of it, low on the viaduct edge
    landState(t); const x = 200 + 88.9 * t, tip = x + NOSE_TIP;
    trainAt(x, 0, Math.sin(t * 17) * 0.004);
    move(t, 0, fr("l1", 0.55), [V(tip + 14, DECK + 2.6, -3.2), V(tip - 4, DECK + 1.8, 2.25), 34], [V(tip + 4, DECK + 1.9, -2.6), V(tip - 12, DECK + 2.1, 2.25), 42], 0);
  } else if (t < at("l2")) {
    const k = prog(t, fr("l1", 0.55), at("l2"));
    mapState(t, { flash: Math.max(0, 1 - Math.abs(k - 0.12) * 6), you: false, sensor: false });
    mapU.uP.value = k * 2.2 * P_SPEED * 3; mapU.uS.value = k * 2.2 * S_SPEED * 3;   // a preview of the two rings
    move(t, fr("l1", 0.55), at("l2"), [EPI.clone().add(V(-0.6, 5.2, 4.4)), EPI.clone().add(V(-0.9, 0, -0.3)), 34], [EPI.clone().add(V(-0.8, 6.4, 5.6)), EPI.clone().add(V(-1.1, 0, -0.5)), 34]);
    
    H.callout("epi", t, fr("l1", 0.7), at("l2"), EPI, 560, 1500);
  }
  // ---- l2: the train on its viaduct, high and wide; the title
  else if (t < at("l3")) {
    landState(t); const x = 400 + ms(t) * (t - at("l2"));
    trainAt(x);
    move(t, at("l2"), at("l3"), [V(x - 260, 180, 420), V(x - 120, DECK, 0), 30], [V(x - 60, 140, 360), V(x - 100, DECK, 0), 28], 0);
    H.title(t, at("l2") + 0.1, at("l3") - 0.1, "Earthquake vs bullet train", "The minute<br>after", 300);
  }
  // ---- l3: chase alongside at 320 → the cabin → the cup
  else if (t < fr("l3", 0.42)) {
    landState(t); const x = 1200 + ms(t) * (t - at("l3"));
    trainAt(x);
    // a low chase beside the nose, sliding back along the cars to seat 7A's car
    move(t, at("l3"), fr("l3", 0.42), [V(x + NOSE_TIP + 6, DECK + 3.0, -4.0), V(x - 2, DECK + 2.0, 2.25), 38], [V(x - 6 * 26.5 + 30, DECK + 3.5, 18), V(x - 6 * 26.5, DECK + 2.5, 2.25), 34], 0);
    H.callout("you", t, fr("l3", 0.2), fr("l3", 0.42), V(x - 6 * 26.5, DECK + 4, 2.25), 300, 640);
  } else if (t < fr("l3", 0.72)) {
    cabState(t);
    move(t, fr("l3", 0.42), fr("l3", 0.72), [V(0.85, 1.12, 0.42), V(-0.35, 0.97, 0.18), 38], [V(0.7, 1.05, 0.34), V(-0.35, 0.95, 0.16), 34]);
  } else if (t < at("l4")) {
    cabState(t);
    const c = CUP.position.clone();
    move(t, fr("l3", 0.72), at("l4"), [V(0.24, 1.04, 0.26), c.clone().add(V(-0.06, 0.08, 0)), 34], [V(0.16, 0.95, 0.22), c.clone().add(V(-0.04, 0.07, 0)), 30]);
  }
  // ---- l4: under the sea, the locked plates → slip
  else if (t < at("l5")) {
    rockState(t, 0);
    const k = prog(t, at("l4"), at("l5"));
    rockU.uLock.value = 1; rockU.uSnap.value = smooth(clamp((k - 0.62) / 0.3)); rockU.uP.value = -10; rockU.uS.value = -10; rockU.uSrc.value.set(HYPO.x, HYPO.y);
    move(t, at("l4"), at("l5"), [V(78, 30, 118), V(-6, -14, 7), 28], [V(64, 46, 100), V(-6, -12, 7), 30]);
    H.callout("lock", t, at("l4") + 0.3, fr("l4", 0.6), HYPO, 300, 1450);
    if (k > 0.62) H.flash(t, fr("l4", 0.64), 0.35, 4, "#ffcf9a");
  }
  // ---- l5: the clock starts (map flash) → on board, nothing
  else if (t < fr("l5", 0.5)) {
    mapState(t, { flash: Math.max(0, 1 - (t - at("l5")) * 1.5) });
    move(t, at("l5"), fr("l5", 0.5), [EPI.clone().add(V(-0.4, 3.0, 3.0)), EPI.clone().add(V(-0.6, 0, 0)), 34], [EPI.clone().add(V(-0.7, 3.4, 3.4)), EPI.clone().add(V(-0.8, 0, 0)), 34]);
  } else if (t < at("l6")) {
    cabState(t);
    move(t, fr("l5", 0.5), at("l6"), [V(0.75, 1.05, 0.34), V(-0.35, 0.97, 0.18), 36], [V(0.6, 1.02, 0.3), V(-0.35, 0.96, 0.17), 33]);
  }
  // ---- l6: the train is already being readied: high aerial, then the two rings racing the coast
  else if (t < fr("l6", 0.45)) {
    landState(t); const x = 2000 + ms(t) * (t - at("l6"));
    trainAt(x);
    // head-on: the nose comes straight at a camera hung beside the line
    const tip = x + NOSE_TIP, k6 = prog(t, at("l6"), fr("l6", 0.45));
    move(t, at("l6"), fr("l6", 0.45), [V(tip + 70, DECK + 2.8, -1.2), V(tip, DECK + 1.6, 2.25), 26], [V(tip + 70 - 45 * k6, DECK + 2.4, -1.4), V(tip, DECK + 1.6, 2.25), 26], 0);
  } else if (t < at("l7")) {
    mapState(t);
    move(t, fr("l6", 0.45), at("l7"), [MID.clone().add(V(0.6, 4.8, 4.2)), MID, 32], [MID.clone().add(V(0.9, 5.4, 4.6)), MID.clone().add(V(0.1, 0, 0)), 32]);
    H.callout("you", t, fr("l6", 0.5), at("l7"), YOU.position, 300, 520);
    H.callout("epi", t, fr("l6", 0.6), at("l7"), EPI, 760, 1480);
  }
  // ---- l7: two waves through a block of rock: the P squeeze, then the S shear (red) that shakes the town
  else if (t < at("l8")) {
    rockState(t, 1);
    const k = prog(t, at("l7"), at("l8"));
    rockU.uSrc.value.set(-38, -28); rockU.uSnap.value = 0; rockU.uLock.value = 0;
    rockU.uP.value = -5 + k * 7 * 22; rockU.uS.value = -5 + Math.max(0, k - 0.18) * 4 * 22 * 1.4;
    move(t, at("l7"), at("l8"), [V(78, 34, 112), V(-2, -12, 7), 30], [V(66, 44, 100), V(2, -11, 7), 30]);
    H.callout("p", t, fr("l7", 0.12), fr("l7", 0.55), V(Math.min(30, -38 + rockU.uP.value * 0.7), -12, 14), 330, 430);
    H.callout("s", t, fr("l7", 0.5), at("l8"), V(Math.min(30, -38 + rockU.uS.value * 0.7), -14, 14), 330, 430);
  }
  // ---- l8: T+14, the P front touches the coast sensor (map) → the seismometer feels it
  else if (t < fr("l8", 0.45)) {
    mapState(t, { sensor: true });
    move(t, at("l8"), fr("l8", 0.45), [SENS_P.clone().add(V(0.9, 2.4, 2.2)), SENS_P.clone().lerp(EPI, 0.4), 32], [SENS_P.clone().add(V(0.6, 1.8, 1.7)), SENS_P.clone().lerp(EPI, 0.3), 32]);
    H.callout("sensor", t, at("l8") + 0.2, fr("l8", 0.45), SENS_P, 330, 560);
  } else if (t < at("l9")) {
    set(SENSOR, { studio: true, env: 0.9 });
    const s = (t - fr("l8", 0.55)) * 0.9; sensU.BOOM.rotation.z = seis(s) * 0.06;
    SENSOR.position.set(seis(s) * 0.004, 0, 0);
    move(t, fr("l8", 0.45), at("l9"), [V(0.95, 1.2, 1.15), V(0, 0.72, 0), 30], [V(0.55, 0.95, 0.75), V(-0.02, 0.66, 0.02), 28]);
  }
  // ---- l9: one second of the trace is enough for a first estimate
  else if (t < at("l10")) {
    set(SCREEN, { studio: true, nofloor: true });
    const k = prog(t, at("l9"), at("l10"));
    const now = lerp(0.2, 1.6, clamp(k * 1.25));
    drawScreen(now, clamp((k - 0.1) * 2.2), clamp((k - 0.62) * 3));
    move(t, at("l9"), at("l10"), [V(0.55, 1.05, 2.6), V(0.25, 0.92, 0), 34], [V(0.42, 1.0, 2.05), V(0.32, 0.94, 0), 34]);
  }
  // ---- l10: no phone call: the signal itself opens the substation switches
  else if (t < fr("l10", 0.4)) {
    set(SCREEN, { studio: true, nofloor: true }); drawScreen(1.6 + (t - at("l10")) * 0.5, 1, 1);
    move(t, at("l10"), fr("l10", 0.4), [V(0.42, 1.0, 2.05), V(0.32, 0.94, 0), 34], [V(0.6, 0.9, 1.7), V(0.45, 0.85, 0), 30]);
  } else if (t < at("l11")) {
    substation(t, 0, 0);
    move(t, fr("l10", 0.4), at("l11"), [V(14, 2.2, 10), V(2.5, 4.4, -4), 34], [V(11, 3.2, 7.5), V(2.5, 4.8, -4), 32]);
    H.callout("blade", t, fr("l10", 0.55), at("l11"), V(3.0, 5.0, -4), 330, 560);
  }
  // ---- l11: T+15, the blade swings open with an arc, the yard goes dark → the line on the map goes dark
  else if (t < fr("l11", 0.55)) {
    const k = prog(t, at("l11"), fr("l11", 0.55));
    const open = smooth(clamp((k - 0.15) / 0.55));
    substation(t, open, open > 0.02 && open < 0.75 ? 1 - open * 0.6 : 0);
    move(t, at("l11"), fr("l11", 0.55), [V(7.5, 4.0, 3.5), V(2.7, 5.4, -4), 36], [V(8.5, 4.6, 4.6), V(2.6, 5.6, -4), 38]);
  } else if (t < at("l12")) {
    mapState(t, { subs: true });
    move(t, fr("l11", 0.55), at("l12"), [YOU.position.clone().add(V(1.8, 4.2, 3.2)), YOU.position.clone().add(V(0, 0, -0.4)), 34], [YOU.position.clone().add(V(1.4, 4.6, 3.6)), YOU.position.clone().add(V(0, 0, -0.6)), 34]);
  }
  // ---- l12: no power = emergency: pantograph wire dies → the relay drops → the discs bite → every train brakes
  else if (t < fr("l12", 0.27)) {
    landState(t); const x = 2600 + ms(t) * (t - at("l12")); trainAt(x);
    PANTO.visible = true; PANTO.position.set(x - 100, DECK + 0.29 - 0.25, 2.25); WIRES.forEach((w) => (w.visible = w.position.z < 0));
    panU.live = 1 - clamp((t - at("l12") - 0.5) / 0.3); panU.update(t, ms(t));
    const c = V(x - 100, DECK + 0.29 + 5.2, 2.25);
    move(t, at("l12"), fr("l12", 0.27), [c.clone().add(V(5.0, -0.6, 7.5)), c.clone().add(V(0, -0.4, 0)), 36], [c.clone().add(V(3.8, -0.2, 6.2)), c.clone().add(V(0, -0.2, 0)), 34], 0);
  } else if (t < fr("l12", 0.52)) {
    set(RELAY, { studio: true, env: 0.8 });
    const k = prog(t, fr("l12", 0.27), fr("l12", 0.52));
    relU.drop = H.back(clamp((k - 0.25) / 0.25)); relU.update(); relU.glow.material.opacity = relU.drop > 0.5 ? Math.max(0, 1 - (k - 0.4) * 4) : 0;
    move(t, fr("l12", 0.27), fr("l12", 0.52), [V(0.2, 0.24, 0.36), V(0.02, 0.16, 0.03), 30], [V(0.14, 0.22, 0.3), V(0.03, 0.17, 0.03), 28]);
    H.callout("coil", t, fr("l12", 0.3), fr("l12", 0.52), V(-0.005, 0.135, 0.06), 330, 1500);
  } else if (t < fr("l12", 0.78)) {
    bogieState(t, clamp((t - fr("l12", 0.55)) / 1.2), 0, 0);
    move(t, fr("l12", 0.52), fr("l12", 0.78), [V(1.9, 0.75, 2.9), V(-0.9, 0.72, 0.85), 40], [V(1.4, 0.68, 2.5), V(-1.1, 0.7, 0.8), 38]);
    H.callout("disc", t, fr("l12", 0.6), fr("l12", 0.78), V(-1.25, 0.8, 0.77), 330, 520);
  } else if (t < at("l13")) {
    mapState(t);
    move(t, fr("l12", 0.78), at("l13"), [MID.clone().add(V(0.3, 6.6, 6.0)), MID.clone().add(V(-0.5, 0, -0.6)), 32], [MID.clone().add(V(0.2, 7.2, 6.4)), MID.clone().add(V(-0.6, 0, -0.8)), 32]);
  }
  // ---- l13: T+17, the coffee slides forward
  else if (t < fr("l13", 0.6)) {
    cabState(t);
    const c = CUP.position.clone();
    move(t, at("l13"), fr("l13", 0.6), [V(0.2, 0.98, 0.24), c.clone().add(V(-0.05, 0.07, 0)), 32], [V(0.15, 0.93, 0.25), c.clone().add(V(-0.04, 0.065, -0.01)), 30]);
  } else if (t < at("l14")) {
    cabState(t);
    move(t, fr("l13", 0.6), at("l14"), [V(0.75, 1.05, 0.34), V(-0.35, 0.97, 0.18), 36], [V(0.82, 1.08, 0.38), V(-0.35, 0.97, 0.16), 37]);
  }
  // ---- l14: T+38, the S wave reaches the line (map) → the ground turns red under the viaduct
  else if (t < fr("l14", 0.3)) {
    mapState(t);
    move(t, at("l14"), fr("l14", 0.3), [YOU.position.clone().add(V(2.4, 4.0, 2.6)), YOU.position.clone().lerp(EPI, 0.35), 34], [YOU.position.clone().add(V(2.0, 3.4, 2.2)), YOU.position.clone().lerp(EPI, 0.3), 34]);
  } else if (t < at("l15")) {
    const x = 3000 + ms(t) * (t - fr("l14", 0.3)) - 1500;
    const wave = x - 900 + (t - fr("l14", 0.3)) * 260;
    const shake = clamp((wave - (x - 120)) / 300);
    landState(t, { wave, amp: 1.6, red: 0.6, shake });
    trainAt(x, Math.sin(t * 6.3) * 0.12 * shake, Math.sin(t * 13) * 0.05 * shake);
    const k = prog(t, fr("l14", 0.3), at("l15"));
    if (k < 0.5) move(t, fr("l14", 0.3), fr("l14", 0.65), [V(x - 30, 3.5, 60), V(x - 60, DECK + 1, 0), 36], [V(x - 20, 2.8, 52), V(x - 70, DECK + 2, 0), 38], 0);
    else move(t, fr("l14", 0.65), at("l15"), [V(x + 40, DECK + 30, 70), V(x - 110, DECK, 0), 32], [V(x + 30, DECK + 36, 80), V(x - 120, DECK, 0), 32], 0);
  }
  // ---- l15: T+60, still near 200 km/h on rolling ground: high aerial
  else if (t < at("l16")) {
    const x = 3200 + 53 * (t - at("l15")) - 1500, wave = x + 600;
    landState(t, { wave, amp: 2.2, red: 0.7, shake: 1 });
    trainAt(x, Math.sin(t * 6.3) * 0.14, Math.sin(t * 13) * 0.05);
    move(t, at("l15"), at("l16"), [V(x + 260, 230, 300), V(x - 120, DECK, 0), 28], [V(x + 160, 190, 260), V(x - 120, DECK, 0), 28], 0);
  }
  // ---- l16: if a wheel jumps the rail, the L-shaped guide catches it
  else if (t < at("l17")) {
    const k = prog(t, at("l16"), at("l17"));
    const lift = smooth(clamp((k - 0.15) / 0.2)) * 0.045, shift = -smooth(clamp((k - 0.3) / 0.25)) * 0.086;
    bogieState(t, 0.6, lift, shift, k > 0.52);
    if (k < 0.5) move(t, at("l16"), fr("l16", 0.5), [V(1.5, 0.7, 3.0), V(-1.0, 0.6, 0.85), 34], [V(0.5, 0.55, 2.3), V(-1.25, 0.5, 0.85), 30]);
    else move(t, fr("l16", 0.5), at("l17"), [V(-0.4, 0.55, 2.4), V(-1.2, 0.42, 0.8), 32], [V(-0.55, 0.5, 2.15), V(-1.2, 0.4, 0.78), 30]);
    H.callout("guide", t, fr("l16", 0.35), at("l17"), V(-1.25, 0.42, 0.84 + shift), 330, 560);
  }
  // ---- l17: March 2011, the facts on the map
  else if (t < at("l18")) {
    mapState(t, { subs: false });
    const k = prog(t, at("l17"), at("l18"));
    move(t, at("l17"), at("l18"), [MID.clone().add(V(0.4, 6.0, 6.0)), MID.clone().add(V(-0.6, 0, -0.9)), 34], [MID.clone().add(V(0.2, 7.6, 6.8)), MID.clone().add(V(-0.7, 0, -1.1)), 34]);
    if (k < 0.34) big(t, at("l17"), fr("l17", 0.34), "2011", "Tōhoku · magnitude 9.0", 360);
    else if (k < 0.62) big(t, fr("l17", 0.34), fr("l17", 0.62), "M 9.0", "Japan's biggest on record", 360);
    else big(t, fr("l17", 0.62), at("l18"), "27", "trains on the Tōhoku line", 360);
  }
  // ---- l18: not one passenger hurt (the cup, calm again)
  else {
    cabState(t);
    const c = CUP.position.clone();
    move(t, at("l18"), end("end"), [V(0.62, 1.04, 0.32), c.clone().add(V(-0.1, 0.1, 0)), 34], [V(0.38, 1.0, 0.28), c.clone().add(V(-0.06, 0.08, 0)), 32]);
    big(t, at("l18") + 0.1, at("end") + 0.1, "0", "passengers hurt", 360);
  }
  // ---- HUD
  if (t > at("l5") - 0.2 && t < at("l17")) { H.$("clk").textContent = q.toFixed(1); H.hudShow("clock", win(t, at("l5") - 0.2, at("l17"), 0.3, 0.3)); }
  if (t > at("l3") && t < at("l17")) { const v = Math.round(kmh(q)); H.$("kmh").textContent = v; H.$("mph").textContent = Math.round(v * 0.6214) + " mph"; H.hudShow("speed", win(t, at("l3"), at("l17"), 0.3, 0.3)); }
  if (q >= 15.6 && t < at("l17")) H.hudShow("brake", (0.75 + 0.25 * Math.sin(t * 10)) * win(t, at("l12"), at("l17"), 0.2, 0.3));
});
function substation(t, open, arc) {
  set(SUBST, { near: 0.1, far: 2000, key: 1.6, hemi: 0.55, env: 0.5, shadow: true, exp: 0.95, fog: new THREE.Fog(0xcdb7a0, 40, 260) });
  H.key.position.set(-30, 12, -60); H.key.color.set(0xffc490);
  Object.assign(H.key.shadow.camera, { left: -16, right: 16, top: 16, bottom: -16, near: 1, far: 140 }); H.key.shadow.camera.updateProjectionMatrix(); H.key.target.position.set(0, 0, -8);
  subU.open = open; subU.arc = arc; subU.live = 1 - clamp((open - 0.3) / 0.2); subU.update(t);
}
function bogieState(t, hot, lift, shift, contact = false) {
  set(BOGIE, { studio: true, env: 0.9, exp: 0.95 });
  Object.assign(H.key.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7, near: 1, far: 40 }); H.key.shadow.camera.updateProjectionMatrix(); H.key.target.position.set(0, 0, 0);
  const v = ms(t), d = dist(t) % 5;
  BOGIE.position.x = -d; bogU.x = d; bogU.hot = hot; bogU.lift = lift; bogU.shift = shift; bogU.update(t, v);
  // sparks: from the pads when the discs are hot; from the guide when it rides the rail
  const [sA, sB] = bogU.spark; const [gA, gB] = bogU.glow;
  sA.visible = hot > 0.3; if (sA.visible) sA.userData.update(t, V(d - 1.25 - 0.36, 0.62, 0.77), V(-4, 1.0, 0.4), 2.2, 0.35);
  sB.visible = contact; gA.visible = contact; gB.visible = false;
  if (contact) { const p = V(d - 1.25 + 0.05, 0.19 + 0.165, 0.84 - 0.086 - 0.005); sB.userData.update(t, p, V(-9, 1.2, 0.8), 3.2, 0.4); gA.position.copy(p); gA.material.opacity = 0.7 + 0.3 * Math.sin(t * 50); gA.scale.setScalar(0.35 + 0.1 * Math.sin(t * 37)); }
}
await loaded(); await H.ready();
