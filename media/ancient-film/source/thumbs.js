// YouTube thumbnail compositions (no text: the big caption is added afterwards in PIL). ?n=1..5
import { W, H, INK, setup, begin, finish, ctx, at, ell, circ, line, card, blob, shape, curve, poly } from "./lib.js";
import { person, P, SKIN } from "./chars.js";
import { HZ, sky, land, hut, fire, rack, room, desk, alarm, skeleton, acacia, cloud, clockFace, field, coin } from "./props.js";

setup(1);
const n = +(new URLSearchParams(location.search).get("n") || 1);
const AYOU = { skin: SKIN.a, hair: "mod", hairCol: "#6b4426", outfit: "hide", top: "#b98b52", seed: 1 };
const MAYA = { skin: SKIN.c, hair: "long", hairCol: "#1e1410", outfit: "hide", top: "#c08a4e", female: true, seed: 2 };
const KANO = { skin: SKIN.d, hair: "shag", hairCol: "#1e1410", outfit: "hide", top: "#9a6a3c", beard: true, seed: 3 };
const ELDER = { skin: SKIN.b, hair: "white", hairCol: "#e8e2d6", outfit: "hide", top: "#8f6a46", beard: true, seed: 5 };
const KID = { skin: SKIN.c, hair: "tuft", hairCol: "#2a1a10", outfit: "hide", top: "#c79a62", kid: true, seed: 4 };
const YOU = { skin: SKIN.a, hair: "mod", hairCol: "#6b4426", outfit: "hoodie", top: "#5b7fbf", pants: "#3b4a6b" };
const pp = (o, x, y, s, extra = {}) => at(() => person({ ...o, ...extra }), x, y, s);
const CHILL = { aL: [2.6, 0.9], aR: [-2.6, -0.9] };
const rock = (x, y, s) => { ctx.save(); ctx.translate(x, y); ctx.scale(s, s); blob([[-260, 0], [-240, -170], [-90, -260], [120, -250], [250, -140], [270, 0]], "#9a9a94", 6); blob([[-150, -180], [-60, -230], [60, -225], [-20, -190]], "#b4b4ad", 0); ctx.restore(); };
const camp = (t, kind = "day") => { sky(kind, t); land(kind, t, { treeAt: [[1500, HZ + 4, 1.1], [1850, HZ, 0.6]], grass: 30 }); };
const tiny = (o, x, y, s = 0.32, extra = {}) => pp(o, x, y, s, extra);

const lie = (o, x, y, s, rot = 0) => { ctx.save(); ctx.translate(x, y); ctx.rotate(-Math.PI / 2 + rot); ctx.scale(s, s); person(o); ctx.restore(); };
const zzz = (x, y, s = 1, col = "#fff") => { [[0, 0, 90], [90, -110, 120], [200, -250, 160]].forEach(([dx, dy, z]) => { ctx.save(); ctx.font = `${z * s}px "Caveat Brush"`; ctx.textAlign = "center"; ctx.lineWidth = 14; ctx.strokeStyle = INK; ctx.strokeText("Z", x + dx * s, y + dy * s); ctx.fillStyle = col; ctx.fillText("Z", x + dx * s, y + dy * s); ctx.restore(); }); };

// side-view head lying on its back, face to the sky (local: crown to the left, chin to the right, nose up)
const skyHead = (o, x, y, s, rot = 0) => { ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(s, s);
  shape(() => ctx.roundRect(30, -24, 80, 46, 16), o.skin, 5); // neck
  const skull = () => { ctx.moveTo(-30, -46); ctx.quadraticCurveTo(-6, -58, 8, -54); ctx.quadraticCurveTo(14, -58, 24, -76); ctx.quadraticCurveTo(34, -78, 32, -60); ctx.quadraticCurveTo(38, -56, 40, -54); ctx.quadraticCurveTo(48, -54, 50, -50); ctx.quadraticCurveTo(62, -50, 64, -40); ctx.quadraticCurveTo(66, -18, 48, -6); ctx.quadraticCurveTo(30, 40, -20, 44); ctx.quadraticCurveTo(-78, 44, -80, 0); ctx.quadraticCurveTo(-78, -38, -30, -46); };
  blob([[-20, -56], [-60, -58], [-96, -30], [-104, 10], [-92, 46], [-54, 62], [-10, 56], [-40, 0]], o.hairCol, 5); // shaggy hair spilling back
  shape(skull, o.skin, 5);
  ctx.save(); ctx.beginPath(); skull(); ctx.clip();
  shape(() => { ctx.moveTo(-40, -60); ctx.quadraticCurveTo(-90, -40, -90, 0); ctx.quadraticCurveTo(-90, 60, -30, 56); ctx.quadraticCurveTo(-52, 20, -50, -6); ctx.quadraticCurveTo(-48, -36, -20, -52); ctx.closePath(); }, o.hairCol, 0); // hair at the back of the head
  shape(() => { ctx.moveTo(44, -60); ctx.lineTo(80, -60); ctx.lineTo(80, 0); ctx.lineTo(40, 0); ctx.quadraticCurveTo(52, -20, 46, -40); ctx.closePath(); }, o.hairCol, 0); // short beard on the chin + jaw
  ctx.restore(); shape(skull, null, 5);
  blob([[38, -50], [54, -62], [72, -54], [82, -30], [74, -4], [56, 6], [44, -8], [50, -30]], o.hairCol, 5); // beard
  ell(-16, 4, 10, 13, o.skin, 4); curve([[-19, -1], [-13, 4], [-18, 9]], 3); // ear
  curve([[-4, -38], [6, -32], [16, -36]], 5); line(1, -34, -1, -27, 3); line(10, -33, 11, -26, 3); // closed eye + lashes
  curve([[-12, -48], [2, -52], [14, -48]], 6); // brow
  ell(44, -52, 4.5, 4, "#6b2a22", 3); // snoring mouth
  ctx.save(); ctx.globalAlpha = 0.3; ell(16, -20, 13, 8, "#e0675a", 0); ctx.restore();
  ctx.restore(); };

const SHOTS = {
  // 1: relaxed close-up leaning on a rock, tiny camp playing behind (the "they had all day" promise)
  1: (t) => {
    camp(t); hut(1250, HZ + 110, 0.55); fire(1420, HZ + 140, 0.45, t, 1);
    tiny(KANO, 1340, HZ + 150, 0.3, { pose: P("cheer", 0.2) }); tiny(KID, 1520, HZ + 160, 0.3, { pose: P("run", 0.3) });
    tiny(ELDER, 1650, HZ + 150, 0.28, { sit: true }); tiny(MAYA, 1110, HZ + 160, 0.3, { pose: P("wave", 0.1) });
    rock(300, 1120, 1.7);
    pp({ ...AYOU, sit: true, pose: { ...CHILL, lL: [1.2, 0.2], lR: [0.9, 0.5], lean: -0.35 }, face: { mood: "sleep" } }, 520, 1340, 2.6);
  },
  // 2: tired office worker (left) vs. chilling hunter-gatherer (right)
  2: (t) => {
    ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W / 2, H); ctx.clip(); room({}); desk(560, 900);
    pp({ ...YOU, pose: P("facepalm"), face: { mood: "tired", sweat: 1 } }, 480, 1380, 2.2); ctx.restore();
    ctx.save(); ctx.beginPath(); ctx.rect(W / 2, 0, W / 2, H); ctx.clip(); camp(t);
    pp({ ...MAYA, sit: true, pose: CHILL, face: { mood: "smile", look: [-0.3, -0.3] } }, 1450, 1300, 2.3); ctx.restore();
    line(W / 2, -10, W / 2, H + 10, 12);
  },
  // 3: night fire, laughing storyteller close-up, friends around the fire
  3: (t) => {
    camp(t, "night"); fire(1300, 960, 1.4, t, 1);
    pp({ ...KID, sit: true, face: { mood: "laugh" } }, 1080, 1000, 0.75, { dir: 1 }); pp({ ...ELDER, sit: true, face: { mood: "laugh" } }, 1560, 1000, 0.8, { dir: -1 });
    pp({ ...MAYA, sit: true, face: { mood: "laugh" } }, 1760, 1010, 0.75, { dir: -1 });
    pp({ ...KANO, sit: true, pose: P("cheer", 0.2), face: { mood: "laugh", talk: 0.8 } }, 470, 1320, 2.3);
  },
  // 4: hunter-gatherer holding a ringing alarm clock, baffled
  4: (t) => {
    camp(t, "dawn"); hut(1500, HZ + 120, 0.8); fire(1250, HZ + 170, 0.5, t, 0.5);
    pp({ ...KANO, pose: { aL: [1.3, 1.1], aR: [-0.3, -0.2] }, face: { mood: "shock", look: [1, -0.3] } }, 560, 1420, 2.5);
    alarm(1000, 560, 2.0, t, 1, "6:30");
  },
  // 5: two skeletons dug up — who lived better?
  5: (t) => {
    shape(() => ctx.rect(0, 0, W, H), "#a97b4f", 0);
    ["#b98a5a", "#a3754b", "#8f643f"].forEach((c, i) => shape(() => ctx.rect(0, i * 360, W, 360), c, 0));
    for (const [x, hlth] of [[480, 1], [1260, 0]]) {
      blob([[x - 360, 560], [x - 330, 470], [x, 450], [x + 330, 470], [x + 360, 560], [x + 330, 900], [x, 930], [x - 330, 900]], "#6e4c31", 6);
      skeleton(x - 70, 700, 0.95, hlth, t, hlth ? null : [-215, 14, 50]);
    }
    pp({ ...AYOU, pose: P("point"), face: { mood: "shock", look: [-1, -0.2] } }, 1760, 1220, 1.5, { dir: -1 });
  },
  // 6: lying in the grass, legs crossed, sunny sky
  6: (t) => {
    camp(t); tiny(KANO, 1500, HZ + 150, 0.3, { pose: P("spear"), hold: { R: "spear" } }); hut(1700, HZ + 110, 0.5);
    ctx.save(); ctx.translate(1350, 940); ctx.rotate(-Math.PI / 2 + 0.08); ctx.scale(1.9, 1.9); person({ ...MAYA, pose: { ...CHILL, lL: [0.6, 0.1], lR: [-0.5, 0.1] }, face: { mood: "smile", look: [0.6, -0.4] } }); ctx.restore();
  },
  // 7: modern worker close-up crying at a huge calendar
  7: (t) => {
    room({}); card(1350, 460, 760, 700, 0.03); 
    for (let r = 0; r < 5; r++) for (let c = 0; c < 7; c++) { shape(() => ctx.rect(1010 + c * 96, 230 + r * 110, 86, 100), c < 5 ? "#f08a7a" : "#fff", 4); }
    pp({ ...YOU, pose: P("sad"), face: { mood: "sad", tears: 1 } }, 480, 1560, 2.6);
  },
  // 8: hunter-gatherer happily shrugging, briefcase dropped in the dirt
  8: (t) => {
    camp(t); fire(1500, HZ + 180, 0.6, t, 1); hut(1720, HZ + 110, 0.6);
    ctx.save(); ctx.translate(1200, 960); ctx.rotate(0.3); shape(() => ctx.roundRect(-150, -110, 300, 210, 18), "#5a3a22", 7); shape(() => ctx.roundRect(-55, -150, 110, 50, 14), "none", 10); line(-150, -20, 150, -20, 6); ctx.restore();
    pp({ ...KANO, pose: P("shrug"), face: { mood: "grin", look: [0.6, 0] } }, 560, 1400, 2.5);
  },
  // 9: farmer behind bars in a wheat field
  9: (t) => {
    sky("day", t); shape(() => ctx.rect(0, HZ, W, H), "#8fb35a", 0);
    pp({ ...MAYA, outfit: "farmer", top: "#9c8a6a", pants: "#6b5a40", pose: { aL: [0.9, 1.6], aR: [-0.9, -1.6] }, face: { mood: "sad", tears: 1 } }, 820, 1560, 2.4);
    for (let i = 0; i < 9; i++) line(300 + i * 150, 330, 300 + i * 150, 1100, 22, "#2f2f2f"); line(220, 330, 1580, 330, 30, "#2f2f2f");
    tiny(KANO, 1760, HZ + 220, 0.45, { pose: P("cheer", 0.3), face: { mood: "laugh" } });
  },
  // 10: big family dancing round the fire at dusk
  10: (t) => {
    camp(t, "dusk"); fire(W / 2, 900, 1.3, t, 1);
    [[KANO, 520, 0.1], [MAYA, 760, 0.4], [ELDER, 1160, 0.7], [KID, 1380, 0.2], [AYOU, 1600, 0.55]].forEach(([o, x, ph]) => pp({ ...o, pose: P("cheer", ph), face: { mood: "laugh" } }, x, 1040, 1.15));
  },
  // 11: office worker close-up, shocked, papers flying
  11: (t) => {
    room({}); desk(1400, 900);
    for (let i = 0; i < 9; i++) { ctx.save(); ctx.translate(1050 + (i * 137) % 760, 180 + (i * 89) % 560); ctx.rotate((i % 5 - 2) * 0.3); shape(() => ctx.rect(-60, -80, 120, 160), "#fbf6ec", 5); for (let k = 0; k < 4; k++) line(-40, -50 + k * 30, 40, -50 + k * 30, 4, "#b9ad98"); ctx.restore(); }
    pp({ ...YOU, pose: { aL: [2.4, 0.6], aR: [-2.4, -0.6] }, face: { mood: "shock", look: [0.6, -0.2], sweat: 1 } }, 560, 1500, 2.7);
  },
  // 12: hunter-gatherer laughing and pointing at the viewer
  12: (t) => {
    camp(t); hut(1500, HZ + 120, 0.8); fire(1250, HZ + 180, 0.6, t, 1); tiny(MAYA, 1700, HZ + 200, 0.4, { pose: P("cheer", 0.2), face: { mood: "laugh" } });
    pp({ ...KANO, pose: { aL: [0.2, 0.2], aR: [-1.5, -0.1] }, face: { mood: "laugh", look: [0, 0] } }, 700, 1480, 2.6);
  },
  // 13: hunter-gatherer smashing an alarm clock with a rock
  13: (t) => {
    camp(t, "dawn");
    ctx.save(); ctx.translate(1250, 860); ctx.rotate(0.25); alarm(0, 0, 2.2, t, 1, "6:30"); ctx.restore();
    for (let i = 0; i < 10; i++) { const a = i / 10 * 6.28; line(1250 + Math.cos(a) * 260, 760 + Math.sin(a) * 220, 1250 + Math.cos(a) * 360, 760 + Math.sin(a) * 300, 10, "#ffcf3a"); }
    blob([[300, 300], [420, 260], [520, 310], [500, 420], [340, 430]], "#8d8a82", 7);
    pp({ ...ELDER, pose: { aL: [0.2, 0.1], aR: [-2.6, -0.5] }, face: { mood: "angry", look: [1, 0.3] } }, 620, 1460, 2.4);
  },
  // 14: office worker inside a cage, free hunter-gatherer outside
  14: (t) => {
    camp(t);
    ctx.save(); ctx.beginPath(); ctx.rect(120, 120, 900, 1000); ctx.clip(); room({}); desk(560, 900); pp({ ...YOU, pose: P("sad"), face: { mood: "sad", tears: 1 } }, 560, 1350, 2.0); ctx.restore();
    for (let i = 0; i < 8; i++) line(160 + i * 120, 120, 160 + i * 120, 1100, 20, "#2f2f2f"); line(110, 120, 1030, 120, 28, "#2f2f2f");
    pp({ ...MAYA, pose: P("cheer", 0.25), face: { mood: "laugh" } }, 1500, 1120, 1.7);
  },
  // 15: sad farmer in a huge wheat field, hunter partying on the hill
  15: (t) => {
    sky("noon", t); shape(() => ctx.rect(0, HZ, W, H), "#c9a64e", 0); field(-100, 2100, 820, 6, t, 1, 1.0);
    pp({ ...MAYA, outfit: "farmer", top: "#9c8a6a", pants: "#6b5a40", pose: P("tired"), hold: { R: "hoe" }, face: { mood: "tired", sweat: 1 } }, 600, 1460, 2.4);
    tiny(KANO, 1500, HZ + 40, 0.5, { pose: P("cheer", 0.3), face: { mood: "laugh" } }); tiny(KID, 1650, HZ + 40, 0.5, { pose: P("cheer", 0.6), face: { mood: "laugh" } });
  },
  // 16: elder storyteller lit by the fire, big glowing face
  16: (t) => {
    camp(t, "night"); fire(1300, 1000, 2.0, t, 1);
    ctx.save(); const g = ctx.createRadialGradient(1100, 700, 50, 1100, 700, 900); g.addColorStop(0, "rgba(255,170,60,0.35)"); g.addColorStop(1, "rgba(255,170,60,0)"); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); ctx.restore();
    pp({ ...ELDER, pose: { aL: [0.6, 0.3], aR: [-2.2, -0.6] }, face: { mood: "grin", talk: 0.7, look: [1, 0] } }, 620, 1480, 2.6);
  },
  // 17: a week calendar with just two short work days
  17: (t) => {
    room({});
    card(1250, 560, 1100, 640, -0.02);
    ["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"].forEach((d, i) => { const x = 790 + i * 150; shape(() => ctx.rect(x - 65, 330, 130, 420), i < 2 ? "#f08a7a" : "#bfe3a8", 5); });
    pp({ ...KANO, pose: P("hips"), face: { mood: "grin", look: [1, -0.2] } }, 330, 1400, 2.1);
  },
  // 18: giant skull with a red circle on rotten teeth, dirt behind
  18: (t) => {
    shape(() => ctx.rect(0, 0, W, H), "#8f643f", 0); for (let i = 0; i < 40; i++) ell((i * 211) % W, (i * 137) % H, 18, 10, "#6e4c31", 0);
    skeleton(980, 600, 2.3, 0, t, [-215, 14, 50]);
    pp({ ...AYOU, pose: P("point"), face: { mood: "shock", look: [-1, 0] } }, 1680, 1300, 1.6, { dir: -1 });
  },
  // 19: hunter-gatherer napping in the shade, a big clock melting
  19: (t) => {
    camp(t); acacia(1150, 1080, 3.2);
    pp({ ...KANO, sit: true, pose: CHILL, face: { mood: "sleep" } }, 1560, 1240, 1.6);
    ctx.save(); ctx.translate(480, 520); ctx.scale(1, 1.25); clockFace(0, 0, 260, 0.38); ctx.restore();
  },
  // 20: worker crushed under a giant briefcase vs happy hunter with a spear
  20: (t) => {
    ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W / 2, H); ctx.clip(); room({});
    pp({ ...YOU, pose: { aL: [2.8, 0.2], aR: [-2.8, -0.2] }, face: { mood: "tired", sweat: 1 } }, 480, 1250, 1.6);
    shape(() => ctx.roundRect(160, 230, 640, 360, 30), "#5a3a22", 8); shape(() => ctx.roundRect(400, 170, 160, 80, 20), "none", 14); for (let i = 0; i < 3; i++) coin(820 - i * 10, 760 + i * 110, 50);
    ctx.restore();
    ctx.save(); ctx.beginPath(); ctx.rect(W / 2, 0, W / 2, H); ctx.clip(); camp(t);
    pp({ ...MAYA, pose: P("spear"), hold: { R: "spear" }, face: { mood: "laugh" } }, 1440, 1250, 1.7); ctx.restore();
    line(W / 2, -10, W / 2, H + 10, 12);
  },
  // ---- 21-30: "Life before jobs" — one lazy guy (Kano) sleeping / resting ----
  21: (t) => { // hammock between two big trees in a stone-age camp
    sky("day", t); land("day", t, { treeAt: [[1080, HZ, 0.55]], grass: 30 });
    // rocky cliff with a cave + hand-print paintings (back left)
    blob([[40, HZ + 40], [60, 380], [200, 300], [380, 330], [510, 420], [600, HZ + 40]], "#a39a8c", 6);
    blob([[140, 360], [240, 320], [330, 345], [260, 380]], "#b9b1a4", 0);
    blob([[250, HZ + 40], [260, 520], [330, 470], [410, 500], [430, HZ + 40]], "#2e2620", 5);
    for (const [x, y, r] of [[470, 470, 0.3], [510, 505, -0.2], [200, 440, 0.1]]) { ctx.save(); ctx.translate(x, y); ctx.rotate(r); ctx.globalAlpha = 0.8; ell(0, 0, 13, 16, "#b5452f", 0); for (let k = 0; k < 5; k++) ell(-14 + k * 7, -20 - (k % 4 ? 6 : 0), 3.5, 10, "#b5452f", 0); ctx.restore(); }
    // camp: hut, fire with smoke, meat rack, stretched hide
    hut(1560, HZ + 200, 1.15); fire(1330, HZ + 250, 0.7, t, 1);
    ctx.save(); ctx.globalAlpha = 0.35; for (let i = 0; i < 3; i++) curve([[1330 + i * 10, HZ + 170], [1300 + i * 20, HZ + 80], [1350 + i * 14, HZ - 20], [1320 + i * 16, HZ - 120]], 10, "#8d8a84"); ctx.restore();
    rack(1790, HZ + 230, 0.75, 3);
    // two big trees
    const tree = (x, sc) => { ctx.save(); ctx.translate(x, 1080); ctx.scale(sc, sc);
      shape(() => { ctx.moveTo(-55, 0); ctx.bezierCurveTo(-40, -200, -50, -420, -30, -600); ctx.lineTo(30, -600); ctx.bezierCurveTo(45, -420, 40, -200, 60, 0); ctx.closePath(); }, "#7a5232", 6);
      ctx.save(); ctx.globalAlpha = 0.35; for (let i = 0; i < 6; i++) curve([[-20 + (i % 3) * 18, -80 - i * 90], [-14 + (i % 3) * 18, -120 - i * 90], [-22 + (i % 3) * 18, -150 - i * 90]], 4); ctx.restore();
      line(-30, -560, -150, -680, 22, "#7a5232"); line(30, -560, 150, -700, 22, "#7a5232");
      blob([[-300, -640], [-260, -760], [-120, -830], [40, -840], [200, -800], [300, -700], [260, -630], [80, -610], [-120, -615]], "#6d9a4a", 6);
      blob([[-200, -760], [-80, -810], [60, -815], [-40, -780]], "#86b25a", 0);
      ctx.restore(); };
    tree(150, 1.0); tree(1420, 1.0);
    // spear leaning on the left tree, stone axe + clay pot on the ground
    line(240, 1080, 120, 520, 9, "#7a5232"); poly([[120, 520], [98, 460], [132, 500]], "#8d8a84", 4);
    ctx.save(); ctx.translate(760, 1060); ctx.rotate(-0.4); line(0, 0, 0, -120, 10, "#7a5232"); blob([[-10, -150], [-60, -120], [-50, -80], [-10, -95]], "#8d8a84", 5); ctx.restore();
    blob([[970, 1050], [930, 1000], [945, 950], [985, 935], [975, 910], [1045, 910], [1035, 935], [1075, 950], [1090, 1000], [1050, 1050]], "#a8603a", 5); curve([[948, 975], [1010, 990], [1084, 975]], 3);
    // ropes
    line(175, 640, 330, 780, 6, "#5a3a22"); line(1395, 640, 1170, 790, 6, "#5a3a22");
    for (const x of [150, 1420]) { shape(() => ctx.roundRect(x - 48, 625, 96, 26, 8), "#5a3a22", 4); }
    // back of the sling
    const L = [330, 780], R = [1170, 790];
    shape(() => { ctx.moveTo(L[0], L[1]); ctx.quadraticCurveTo(760, 830, R[0], R[1]); ctx.quadraticCurveTo(760, 1060, L[0], L[1]); }, "#b88a4e", 6);
    // the sleeper: reclined, head propped up at the left end, head kept upright
    ctx.save(); ctx.translate(1130, 835); ctx.rotate(-Math.PI / 2 + 0.17); ctx.scale(1.5, 1.5);
    person({ ...KANO, pose: { aL: [0.35, -1.95], aR: [-0.35, 1.95], lL: [0.32, 0.05], lR: [0.42, 0.05], tilt: 0.75 }, face: { mood: "sleep" } }); ctx.restore();
    // front of the sling covering the body, woven texture
    const front = () => { ctx.moveTo(L[0], L[1]); ctx.quadraticCurveTo(620, 900, 900, 835); ctx.quadraticCurveTo(1080, 818, R[0], R[1]); ctx.quadraticCurveTo(760, 1060, L[0], L[1]); };
    shape(front, "#d9a35c", 6);
    ctx.save(); ctx.beginPath(); front(); ctx.clip(); ctx.globalAlpha = 0.35;
    for (let i = -10; i < 30; i++) { line(300 + i * 40, 780, 300 + i * 40 + 180, 1060, 3); line(300 + i * 40, 1060, 300 + i * 40 + 180, 780, 3); } ctx.restore();
    zzz(420, 620, 0.9);
  },
  22: (t) => { // flat on his back in the shade, hands behind head
    camp(t); acacia(1250, 1000, 3.4);
    lie({ ...KANO, pose: CHILL, face: { mood: "sleep" } }, 1500, 860, 2.1);
    zzz(380, 720, 0.9);
  },
  23: (t) => { // napping on top of a warm rock
    camp(t); hut(1650, HZ + 110, 0.55); rock(820, 1180, 2.0);
    lie({ ...KANO, pose: CHILL, face: { mood: "sleep" } }, 1210, 600, 1.7, -0.05);
    zzz(300, 560, 0.9);
  },
  24: (t) => { // asleep by the night fire
    camp(t, "night"); fire(1450, 940, 1.3, t, 1);
    lie({ ...KANO, pose: CHILL, face: { mood: "sleep" } }, 1130, 900, 2.0);
    zzz(380, 600, 1.1, "#fff3d6");
  },
  25: (t) => { // in the long grass, knee up, watching clouds
    camp(t); cloud(560, 560, 1.4); cloud(1150, 470, 1.1);
    lie({ ...KANO, pose: CHILL, face: { mood: "smile", blink: 1 } }, 1550, 930, 2.1);
    for (let i = 0; i < 26; i++) { const x = 300 + i * 60; curve([[x, 1080], [x + 8, 1040 - (i % 3) * 15], [x + 22, 1010 - (i % 4) * 12]], 6, "#6d8a3a"); }
  },
  26: (t) => { // dozing against a tree trunk
    camp(t); acacia(700, 1180, 3.6); hut(1600, HZ + 110, 0.55);
    pp({ ...KANO, sit: true, pose: { aL: [0.3, 0.6], aR: [-0.3, -0.6], lL: [1.4, 0.1], lR: [1.2, 0.3], tilt: 0.3, lean: -0.1 }, face: { mood: "sleep" } }, 930, 1330, 1.9);
    zzz(1300, 800, 0.9);
  },
  27: (t) => { // floating on a log in the lake
    camp(t); shape(() => ctx.rect(0, 780, W, 400), "#5f9fc0", 0); for (let i = 0; i < 9; i++) curve([[100 + i * 210, 870 + (i % 3) * 60], [160 + i * 210, 855 + (i % 3) * 60], [220 + i * 210, 870 + (i % 3) * 60]], 5, "#d8eef7");
    shape(() => ctx.roundRect(200, 900, 1300, 120, 60), "#8a5a34", 7); ell(1500, 960, 40, 60, "#c79a62", 6);
    lie({ ...KANO, pose: CHILL, face: { mood: "sleep" } }, 1300, 790, 1.9);
    zzz(380, 620, 0.9);
  },
  28: (t) => { // briefcase as a pillow, alarm clock ignored
    camp(t); hut(1680, HZ + 110, 0.55);
    shape(() => ctx.roundRect(150, 830, 320, 200, 20), "#5a3a22", 7); shape(() => ctx.roundRect(255, 790, 110, 50, 14), "none", 9);
    lie({ ...KANO, pose: CHILL, face: { mood: "sleep" } }, 1180, 820, 1.9);
    ctx.save(); ctx.translate(1420, 950); ctx.rotate(0.5); alarm(0, 0, 1.1, t, 1, "6:30"); ctx.restore();
    zzz(260, 640, 0.9);
  },
  29: (t) => { // leaning back, feet up on a rock, snacking
    camp(t); rock(900, 1190, 0.7); hut(1700, HZ + 110, 0.5);
    pp({ ...KANO, sit: true, pose: { ...CHILL, lL: [1.6, 0.1], lR: [1.5, 0.1], lean: -0.45 }, face: { mood: "smile", blink: 1 } }, 640, 1080, 1.9);
    for (const [x, y, c] of [[180, 1010, "#d94a3a"], [240, 1030, "#e7b93a"], [210, 970, "#7fb24a"], [280, 1000, "#d94a3a"]]) circ(x, y, 34, c, 5);
  },
  30: (t) => { // sun-lounging on the sand, leaf over his eyes
    sky("dawn", t); shape(() => ctx.rect(0, HZ, W, H), "#e8c98a", 0);
    lie({ ...KANO, pose: CHILL, face: { mood: "sleep" } }, 1450, 900, 2.1);
    ctx.save(); ctx.translate(640, 830); ctx.rotate(0.4); ell(0, 0, 120, 55, "#6d9a4a", 6); line(-120, 0, 120, 0, 4); ctx.restore();
    zzz(300, 700, 0.9);
  },
};

async function boot() {
  for (const [nm, f] of [["Caveat Brush", "CaveatBrush-Regular.ttf"], ["Patrick Hand", "PatrickHand-Regular.ttf"]]) { const ff = new FontFace(nm, `url(fonts/${f})`); await ff.load(); document.fonts.add(ff); }
  begin(); SHOTS[n](2.3); finish(2.3, false);
  window.ready = true;
}
boot();
