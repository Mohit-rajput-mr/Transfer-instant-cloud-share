// THE NUCLEAR NEIGHBOR — absurd-advice short, beat for beat after the reference (same lines, order and gags), made real:
// scanned-style rigged people with faces that act, a real suburban street, cooling towers puffing in the garden next door.
import { THREE, H } from "./kit/hd.js";
import * as W from "./world.js";
import * as S from "./sets.js";
import * as K from "./cast.js";
const { V, clamp, lerp, ease, smooth, out, back, prog, at, end, fr } = H;
await W.loadProps(); const SP = await S.loadSetProps(W.PROPS);
const TROUT = await S.loadTrout(), HORSE = await S.loadHorse();
await Promise.all(W.TEXP); await Promise.all(K.HTEXP); await H.ready();
const { HERO, NB, DOC, C, EXPR, mix, face } = K;
H.bokeh.uniforms.aperture.value = 0.0004;

// ---------- fixed places ----------
const HY = V(5.76, 0, -10.27), NY = V(7.6, 0, -12.6);                    // backyard: hero, neighbour (other side of the fence)
const MB = W.MAILBOX, HM = V(MB.x - 0.12, 0, MB.z + 0.62);              // hero at the mailbox (street side), facing -z
const SO = S.STUDIO.g.position, CO = S.CLINIC.g.position;
const HC = V(CO.x - 0.6, 0.006, 0.9), DC = V(CO.x - 0.6, 0.006, 0.25); // clinic: hero (facing -z) and dentist (facing +z)
HORSE.g.position.set(W.NEXT.x + 0.6, W.NHOUSE.ridge + 0.02, W.NEXT.z); HORSE.g.rotation.y = Math.PI / 2;
const walkV = HERO.cycleSpeed(C.H.walk);

// ---------- helpers ----------
const kf = (t, keys) => { if (t <= keys[0][0]) return keys[0][1]; for (let i = 0; i < keys.length - 1; i++) { const [a, va] = keys[i], [b, vb] = keys[i + 1]; if (t <= b) return lerp(va, vb, ease(clamp((t - a) / (b - a)))); } return keys[keys.length - 1][1]; };
const blink = (t, times) => { let b = 0; for (const c of times) b = Math.max(b, 1 - Math.abs(t - c) / 0.07); return clamp(b); };
const expr = (t, keys) => { let cur = keys[0][1]; for (let i = 0; i < keys.length; i++) { const [a, e] = keys[i]; if (t >= a) { const prev = i ? keys[i - 1][1] : e; cur = mix(prev, e, smooth(clamp((t - a) / 0.25))); } } return cur; };
/** blend a hand from where the clip put it to a target (k 0..1) with a pole */
function reach(P, sd, tgt, k, pole) { if (k <= 0) return; const cur = P.wpos(`Bip01 ${sd} Hand`); P.ik(sd, "arm", cur.lerp(tgt, k), pole); }
const hide = () => { for (const P of [HERO, NB, DOC]) P.root.visible = false; for (const o of [S.CLIPPER.g, TROUT.g, S.MIRROR.g, S.TRAY.g, S.GLINT]) o.visible = false; S.SPARK.count = 0; S.HAIR.count = 0; };
const dent = { now: false };  // hero dressed as the dentist (sweep done + mirror)
const T1 = 3.15, TB0 = 0.45, TB1 = 2.35;   // S1a ends; the time-lapse build runs TB0 → TB1

// clipper passes over the scalp: point + outward normal in world, from the head's rest frame
const HEAD0 = V(0, 1.587, 0.008);
function scalp(u, pass) { const a = 0.95 - u * 2.6, x = [0, 0.05, -0.05][pass], sh = Math.sqrt(1 - (x / 0.095) ** 2);   // head ellipsoid (bind pose): centre (0, 1.66, 0.02), up 0.15, front/back 0.10, half-width 0.095
  const pr = V(x, 1.66 + Math.cos(a) * 0.15 * sh, 0.02 + Math.sin(a) * 0.10 * sh); const n = V(x / 0.095 ** 2, Math.cos(a) / 0.15, Math.sin(a) / 0.10).normalize();
  const h = HERO.bones["Bip01 Head"]; const hq = h.getWorldQuaternion(new THREE.Quaternion()).multiply(HERO._hq0);
  return { p: h.getWorldPosition(V(0, 0, 0)).add(pr.sub(HEAD0).multiplyScalar(HERO.cari?.head || 1).applyQuaternion(hq)), n: n.applyQuaternion(hq) }; }
const T_SH = [at("shave") + 0.35, end("shave") + 0.05];   // the three passes
const hairEmits = []; for (let i = 0; i < 240; i++) { const s = i / 240, u = (s * 3) % 1, pass = Math.floor(s * 3); hairEmits.push({ s, u, pass, t0: lerp(T_SH[0], T_SH[1], s), r: W.hash(i * 3.3), floor: 0.0 }); }
function shaveState(t) { const k = clamp((t - T_SH[0]) / (T_SH[1] - T_SH[0])); return k * 3; }
function placeClipper(t) { const sv = shaveState(t), pass = Math.min(2, Math.floor(sv)), u = clamp(sv - pass);
  const intro = clamp((t - (T_SH[0] - 0.3)) / 0.3), outro = clamp((t - T_SH[1]) / 0.3);
  const { p, n } = scalp(u, pass); const lift = 0.006 + (1 - out(intro)) * 0.35 + out(outro) * 0.4 + (u > 0.97 || u < 0.03 ? 0.01 : 0);
  const g = S.CLIPPER.g; g.visible = intro > 0 && outro < 1;
  const q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), n.clone().negate()); g.quaternion.copy(q);
  // buzz: tiny vibration
  g.position.copy(p).addScaledVector(n, 0.17 + lift).add(V(Math.sin(t * 310) * 0.0007, Math.cos(t * 270) * 0.0007, 0));
  // clippings
  for (const e of hairEmits) { const s2 = scalp(e.u, e.pass); e.p = s2.p; e.v = s2.n.clone().multiplyScalar(0.4 + 0.5 * e.r).add(V((e.r - 0.5) * 0.5, 0.2, 0)); e.floor = 0.02; }
  S.hairAt(t, hairEmits); }

// ---------- shots ----------
H.frame("Now you know", (t) => {
  W.U.uTime.value = t; hide();
  const indoor = (t >= at("mistake") && t < at("fish")) || (t >= at("whisper") + 0.6 && t < at("horse")); W.LAWN.visible = !indoor; S.CLINIC.pl.intensity = t >= at("task") && t < at("horse") ? 3.5 : 9;
  K.SHAVE.value = t < at("shave") ? 0 : shaveState(t);
  const T8 = at("now") + 0.15;
  K.SWEEP.value = t < T8 ? 3 : lerp(2.0, -0.2, clamp((t - T8) / 0.75)); K.SWEEPK.value = t > T8 && t < T8 + 0.85 ? 1 : 0;
  const dressed = t > T8 + 0.8;
  const mirrorOn = (P, pop = 1) => { S.MIRROR.g.visible = true; K.onHead(P, S.MIRROR.g, V(0, 0.155, 0.006)); S.MIRROR.g.scale.setScalar(pop); };
  const nbWave = (tt, f) => K.pose(NB, NY, -0.62, [[C.N.wave, tt * 1.0, 1]], f);

  // S1a — backyard: the neighbour waves over the fence; cooling towers puff behind him
  // the towers go up as a time-lapse (lifts of fresh concrete, the slip-form scaffold riding the edge), then puff
  W.buildTowers(t > TB1 ? 1e3 : t < TB0 ? 0 : t < TB1 ? Math.ceil(lerp(0, 40.5, smooth((t - TB0) / (TB1 - TB0)) ** 0.85) / 1.7) * 1.7 : 1e3, t < TB1 ? 0 : 1);
  W.steamAt(t + 30, t < T1 ? smooth(clamp((t - TB1 - 0.05) / 0.5)) : 1);
  if (t < T1) {
    K.pose(HERO, HY, K.yawTo(HY, NY), [[C.H.idle, t + 2, 1]], expr(t, [[0, EXPR.blank], [1.6, { ...EXPR.worry, lookY: 0.6, lookX: 0.2 }]]));
    K.headTurn(HERO, 0.05, -0.18 * smooth(clamp((t - 1.0) / 0.8)));
    nbWave(t + 0.4, mix(EXPR.grin, { blink: blink(t, [1.1]) }, 0.5)); face(NB, { blink: blink(t, [1.1]) });
    H.move(t, 0, T1, [V(4.4, 1.75, -5.5), V(20.7, 7.5, -52.8), 58], [V(4.5, 1.75, -5.9), V(20.7, 8, -52.8), 56]); W.sunFocus(V(7, 1, -11), 10);
    return; }
  // S1b — his face: blank, then the slow look up at the towers
  if (t < at("shave")) { const tt = t - T1;
    K.pose(HERO, HY, K.yawTo(HY, NY), [[C.H.idle, t + 2, 1]], expr(t, [[T1, { ...EXPR.worry, lookX: 0.1 }], [T1 + 0.4, { ...EXPR.shock, jaw: 0.35, lookY: 0.9, lookX: 0.35, blink: blink(t, [T1 + 0.7]) }]]));
    K.headTurn(HERO, 0.1, -0.18);
    const hp = HERO.wpos("Bip01 Head"); const f = V(Math.sin(HERO.root.rotation.y), 0, Math.cos(HERO.root.rotation.y)); const sd = V(f.z, 0, -f.x);
    H.move(t, T1, at("shave"), [hp.clone().addScaledVector(f, 1.1).addScaledVector(sd, -0.28).add(V(0, 0.06, 0)), hp.clone().add(V(0, 0.1, 0)), 32], [hp.clone().addScaledVector(f, 0.88).addScaledVector(sd, -0.22).add(V(0, 0.04, 0)), hp.clone().add(V(0, 0.11, 0)), 30]);
    W.sunFocus(hp, 4); return; }
  // S2 — the shave: the clipper buzzes in, three passes, clippings fly; bald, a shine, two blinks
  if (t < at("mistake")) {
    const f0 = expr(t, [[at("shave"), { ...EXPR.stern, lookY: 0.9 }], [T_SH[0] + 0.4, { ...EXPR.stern, squint: 0.8, lookY: 0.8, lookX: 0.3 }], [T_SH[1] + 0.1, { ...EXPR.blank, wide: 0.9, brows: 0.5 }], [T_SH[1] + 0.9, { ...EXPR.proud, smile: 0.4 }]]);
    f0.blink = Math.max(blink(t, [T_SH[0] + 0.6, T_SH[1] + 0.35, T_SH[1] + 0.62]), 0);
    K.pose(HERO, HY, K.yawTo(HY, NY), [[C.H.idle, t + 2, 1]], f0); K.headTurn(HERO, 0.05 * Math.sin(t * 9) * clamp((t - T_SH[0]) * 3) * (t < T_SH[1] ? 1 : 0), -0.05);
    placeClipper(t);
    const hp = HERO.wpos("Bip01 Head"); const f = V(Math.sin(HERO.root.rotation.y), 0, Math.cos(HERO.root.rotation.y)); const sd = V(f.z, 0, -f.x);
    H.move(t, at("shave"), at("mistake"), [hp.clone().addScaledVector(f, 0.85).addScaledVector(sd, -0.42).add(V(0, 0.16, 0)), hp.clone().add(V(0, 0.1, 0)), 34], [hp.clone().addScaledVector(f, 0.72).addScaledVector(sd, -0.36).add(V(0, 0.12, 0)), hp.clone().add(V(0, 0.09, 0)), 33]);
    // the shine on the fresh scalp
    const tg = T_SH[1] + 0.35; if (false) { S.GLINT.visible = true; const g = scalp(0.15, 1); S.GLINT.position.copy(g.p).addScaledVector(g.n, 0.01); const k = Math.sin(Math.PI * (t - tg) / 0.5); S.GLINT.scale.setScalar(0.09 * k); S.GLINT.material.rotation = (t - tg) * 3; }
    W.sunFocus(hp, 4); return; }
  // S3 — teal studio: "This is a mistake." arms snap into an X, head shakes
  if (t < at("fish")) { const P = V(SO.x, 0.006, 0.4); const ta = at("mistake") + 0.1;
    K.pose(HERO, P, 0, [[C.H.idle, t, 1]], expr(t, [[at("mistake"), EXPR.stern], [ta + 0.6, { ...EXPR.stern, smile: -0.8, brows: -1 }]]));
    const k = back(clamp((t - ta) / 0.22));
    reach(HERO, "R", K.local(HERO, 0.13, 1.42, 0.3), k, K.dir(HERO, -0.7, -0.6, 0.1)); reach(HERO, "L", K.local(HERO, -0.13, 1.45, 0.32), k, K.dir(HERO, 0.7, -0.6, 0.1));
    K.grip(HERO, "R", 0.3 * k); K.grip(HERO, "L", 0.3 * k);
    K.headTurn(HERO, 0.22 * Math.sin((t - ta - 0.3) * 14) * clamp((t - ta - 0.3) * 4) * (1 - clamp((t - ta - 1.1) * 3)), 0);
    H.move(t, at("mistake"), at("fish"), [V(SO.x + 0.15, 1.35, 3.6), V(SO.x, 1.15, 0.3), 36], [V(SO.x + 0.1, 1.4, 3.1), V(SO.x, 1.2, 0.3), 36]);
    W.sunFocus(V(SO.x, 1, 0), 4); return; }
  // S4 — the mailbox: opens it, posts the trout, closes it, raises the flag, proud
  if (t < at("walk")) { const t0 = at("fish");
    const open = kf(t, [[t0 + 0.25, 0], [t0 + 0.6, 1.55], [t0 + 1.7, 1.55], [t0 + 1.95, 0]]);
    const flag = kf(t, [[t0 + 2.1, 0], [t0 + 2.35, 1]]);
    W.MBOX.door.rotation.x = open; W.MBOX.flag.rotation.x = -flag * Math.PI / 2;
    K.pose(HERO, HM, Math.PI, [[C.H.idle, t, 1]], expr(t, [[t0, { ...EXPR.proud, lookY: -0.6 }], [t0 + 1.0, { ...EXPR.smile, lookY: -0.7, squint: 0.4 }], [t0 + 2.35, { ...EXPR.grin, squint: 0.5, lookX: 0.0, lookY: 0.2 }]]));
    K.headTurn(HERO, -0.25 * smooth(clamp((t - t0 - 2.3) / 0.3)), 0.32 * (1 - smooth(clamp((t - t0 - 2.3) / 0.3))));
    // left hand works the door (top edge), then the flag
    const dTop = W.MBOX.door.localToWorld(V(0, 0.17, 0.02)); const fl = W.MBOX.flag.localToWorld(V(0, 0.02, 0.15));
    reach(HERO, "L", flag > 0 || t > t0 + 2.0 ? fl : dTop.add(V(0, 0.03, 0.04)), kf(t, [[t0 + 0.1, 0], [t0 + 0.3, 1], [t0 + 0.6, 1], [t0 + 0.8, 0], [t0 + 1.6, 0], [t0 + 1.75, 1], [t0 + 2.45, 1], [t0 + 2.65, 0]]), K.dir(HERO, 0.5, -0.7, -0.3));
    // right hand carries the trout in
    const mouth = W.MBOX.mouth.clone(); const ins = kf(t, [[t0 + 0.7, 0], [t0 + 1.4, 1]]);
    const hold = K.local(HERO, -0.3, 1.3, 0.38), tg = mouth.clone().add(V(0, 0.02, 0.18 - ins * 0.25));
    reach(HERO, "R", ins > 0 ? hold.clone().lerp(tg, Math.min(1, ins * 1.2)) : hold, kf(t, [[t0, 0.85], [t0 + 1.5, 1], [t0 + 1.75, 0]]), K.dir(HERO, -0.6, -0.7, 0.1)); K.grip(HERO, "R", 0.75);
    TROUT.g.visible = t < t0 + 2.2;
    if (t < t0 + 1.45) { K.inHand(HERO, "R", TROUT.g, V(0.08, 0.0, 0.02), new THREE.Euler(0, 0, Math.PI / 2)); const wig = Math.sin(t * 22) * 0.25 * (1 - ins); TROUT.g.rotateY(wig); TROUT.g.lookAt(TROUT.g.position.clone().add(V(0, 0, -1))); TROUT.g.rotateZ(Math.PI / 2 + wig * 0.4); TROUT.g.rotateY(wig); }
    else { TROUT.g.position.copy(mouth).add(V(0, -0.02, -0.26)); TROUT.g.rotation.set(0, Math.PI, Math.PI / 2); }
    H.move(t, t0, at("walk"), [V(MB.x + 1.95, 1.6, MB.z - 0.45), V(MB.x - 0.1, 1.22, MB.z + 0.35), 44], [V(MB.x + 1.7, 1.58, MB.z - 0.3), V(MB.x - 0.1, 1.24, MB.z + 0.35), 42]);
    W.sunFocus(MB, 5); return; }
  // S5 — walking backwards down the street towards the dentist
  const tw = at("walk"), tWb = tw + 1.6;
  if (t < tWb) { const x = -27 - walkV * (t - tw); const p = V(x, 0.14, 11.1);
    K.pose(HERO, p, Math.PI / 2, [[C.H.walk, -(t - tw) * 1.0, 1]], { ...EXPR.proud, smile: 0.3, brows: 0.3, blink: blink(t, [tw + 0.9]) });
    H.move(t, tw, tWb, [V(x + 3.4, 1.45, 10.4), V(x - 6, 1.5, 11.8), 40], [V(x + 3.1, 1.45, 10.5), V(x - 6, 1.55, 11.8), 40]);
    W.sunFocus(p, 8); return; }
  if (t < at("whisper") + 0.6) { const tt = t - tWb; const p = V(-46.2, 0, lerp(9.3, 5.5, clamp(tt / 2.4)));
    K.pose(HERO, p, 0, [[C.H.walk, -tt, 1]], { ...EXPR.proud, smile: 0.3 }); if (p.z < 6.5) { W.DENTIST.door.leaf.rotation.y = -1.4 * clamp((6.6 - p.z) / 0.5); }
    W.DENTIST.door.leaf.rotation.y = -1.5 * clamp((tt - 1.0) / 0.5);
    H.move(t, tWb, at("whisper") + 0.6, [V(-45.2, 1.45, 12.6), V(-46.1, 2.1, 5.4), 42], [V(-45.4, 1.45, 11.8), V(-46.1, 2.2, 5.4), 40]);
    W.sunFocus(V(-46, 1, 7), 7); return; }
  // S6 — inside: the whisper. Hand at his mouth, eyes sliding sideways: "Tuesday."
  if (t < at("back")) { const tq = end("whisper") + 0.1;
    K.pose(HERO, HC, Math.PI, [[C.H.idle, t, 1]], expr(t, [[at("whisper"), { ...EXPR.sly }], [tq, { ...EXPR.whisper, lookX: -0.6 }], [tq + 0.55, { ...EXPR.sly, lookX: -0.7, browL: 1 }]]));
    face(HERO, { pucker: 0.6 * Math.max(0, Math.sin(Math.PI * clamp((t - tq) / 0.5))), jaw: 0.12 * Math.max(0, Math.sin(Math.PI * clamp((t - tq) / 0.5))) });
    reach(HERO, "L", K.local(HERO, 0.075, 1.5, 0.13), smooth(clamp((t - at("whisper") - 0.2) / 0.3)), K.dir(HERO, 0.5, -0.9, 0.1));
    K.headTurn(HERO, 0.25, 0.06);
    const hp = HERO.wpos("Bip01 Head");
    H.move(t, at("whisper"), at("back"), [hp.clone().add(V(0.4, 0.1, -0.95)), hp.clone().add(V(0, 0.09, 0)), 30], [hp.clone().add(V(0.32, 0.09, -0.8)), hp.clone().add(V(0, 0.09, 0)), 29]);
    W.sunFocus(hp, 3); return; }
  // S7 — the dentist whispers back (over the hero's shoulder), then the hero's eyes go wide: whip zoom
  if (t < at("now")) { const tq = at("back") + 0.4, tz = end("back") + 0.05;
    K.pose(HERO, HC, Math.PI, [[C.H.idle, t, 1]], expr(t, [[at("back"), EXPR.sly], [tz - 0.2, EXPR.blank], [tz, { ...EXPR.shock, jaw: 0.3 }]]));
    K.pose(DOC, DC, 0, [[C.D.idle, t, 1]], expr(t, [[at("back"), EXPR.sly], [tq, { ...EXPR.whisper, lookX: 0.5 }], [tq + 0.9, { ...EXPR.sly, smile: 0.5 }]]));
    reach(DOC, "R", K.local(DOC, -0.075, 1.5, 0.13), smooth(clamp((t - at("back")) / 0.3)), K.dir(DOC, -0.5, -0.9, 0.1)); K.headTurn(DOC, -0.2, 0.08);
    face(DOC, { pucker: 0.6 * Math.max(0, Math.sin(Math.PI * clamp((t - tq) / 0.6))) });
    mirrorOn(DOC);
    if (t < tz) { const hp = DOC.wpos("Bip01 Head"); H.move(t, at("back"), tz, [hp.clone().add(V(0.42, 0.08, 1.1)), hp.clone().add(V(0, 0.08, 0)), 34], [hp.clone().add(V(0.36, 0.08, 0.92)), hp.clone().add(V(0, 0.08, 0)), 34]); W.sunFocus(hp, 3); }
    else { const hp = HERO.wpos("Bip01 Head"); const z = out(clamp((t - tz) / 0.18)); H.move(t, tz, at("now"), [hp.clone().add(V(0.02, 0.1, lerp(-1.9, -0.8, z))), hp.clone().add(V(0, 0.1, 0)), 30], [hp.clone().add(V(0.02, 0.1, -0.75)), hp.clone().add(V(0, 0.1, 0)), 29]); W.sunFocus(hp, 3); }
    return; }
  // S8 — "you are now the dentist": white sweeps down his clothes, the head mirror pops on; the old dentist is now the patient
  if (t < at("task")) {
    K.pose(HERO, V(CO.x - 0.35, 0.006, 0.7), 0.25, [[C.H.idle, t, 1 - smooth(clamp((t - T8 - 0.9) / 0.3)) * 0.0], [C.H.cheer, (t - T8 - 0.9) * 1.0, smooth(clamp((t - T8 - 0.9) / 0.3)) * (1 - smooth(clamp((t - T8 - 2.4) / 0.4)))]],
      expr(t, [[at("now"), { ...EXPR.shock, jaw: 0.2 }], [T8 + 0.6, { ...EXPR.blank, wide: 1 }], [T8 + 1.0, { ...EXPR.grin }], [T8 + 2.6, { ...EXPR.proud, lookX: 0.6 }]]));
    if (t > T8 + 0.85) { const pop = back(clamp((t - T8 - 0.85) / 0.25)); mirrorOn(HERO, Math.max(0.01, pop)); }
    S.sparkAt(t, T8 + 0.8, HERO.wpos("Bip01 Head").add(V(0, 0.1, 0)), 0.35);
    // the old dentist, now in the chair: mouth wide open, eyes nervous
    const ch = SP.chair; const seat = ch.userData.seat;
    K.pose(DOC, ch.localToWorld(V(0, 0, 0)).setY(0), ch.rotation.y, [[C.D.idle, t, 1]], {});
    K.sit(DOC, ch.localToWorld(V(0, 0.66, -0.12)), ch.localToWorld(V(0.11, 0.42, 0.82)), ch.localToWorld(V(-0.11, 0.42, 0.82)), 0.6);
    face(DOC, { jaw: 0.9, wide: 0.6, browIn: 0.8, lookX: 0.6 * Math.sin(t * 2), blink: blink(t, [T8 + 1.7]) });
    DOC.root.visible = t > T8 + 0.6;
    H.move(t, at("now"), at("task"), [V(CO.x + 0.25, 1.6, 4.1), V(CO.x + 0.05, 1.2, 0.2), 46], [V(CO.x + 0.2, 1.6, 3.7), V(CO.x + 0.0, 1.25, 0.2), 44]);
    W.sunFocus(V(CO.x, 1, 0), 4); return; }
  // S9 — the paper on the steel tray: TASK #1
  if (t < at("horse")) { S.TRAY.g.visible = true; S.TRAY.g.position.set(CO.x + 0.9, 0.95, 0.8); S.TRAY.g.rotation.y = 0.0;
    const c = S.TRAY.paper.localToWorld(V(0, 0, 0));
    H.move(t, at("task"), at("horse"), [c.clone().add(V(0.05, 0.42, 0.18)), c.clone().add(V(0.0, 0, 0.01)), 38], [c.clone().add(V(0.02, 0.33, 0.12)), c.clone().add(V(0.0, 0, 0.0)), 36]);
    W.sunFocus(c, 2); return; }
  // S10 — back at the fence: the neighbour waves again… the camera climbs to his roof: a horse. It turns its head.
  const th = at("horse"), tb = th + 1.45;
  if (t < tb) {
    K.pose(HERO, HY, K.yawTo(HY, NY), [[C.H.idle, t, 1]], { ...EXPR.stern, squint: 0.7, lookX: 0.15 }); mirrorOn(HERO);
    nbWave(t - th + 0.3, EXPR.grin);
    H.move(t, th, tb, [V(5.75, 1.5, -9.2), V(12.5, 4.6, -22), 48], [V(5.85, 1.51, -9.4), V(12.5, 4.75, -22), 46]); W.sunFocus(V(6, 1, -11), 10); return; }
  { const hp = HORSE.g.position; nbWave(t - th + 0.3, EXPR.grin);
    const tt = (t - tb) / (at("end") - tb);
    HORSE.turn.value = -1.35 * smooth(clamp((t - (tb + 1.3)) / 1.3)); HORSE.nod.value = -0.12 * smooth(clamp((t - (tb + 1.3)) / 1.3));
    const ta_ = HORSE.turn.value; const hh = HORSE.g.localToWorld(V(0.38 * Math.sin(ta_) * 0.85, 1.9, 0.62 + 0.38 * Math.cos(ta_)));   // the (turning) head
    H.move(t, tb, at("end"), [V(12.6, 1.6, 15.5), V(15, 8.5, -6), 46], [V(13.0, 1.9, 14.2), hh, 17]);
    W.sunFocus(hp, 9); }
});
