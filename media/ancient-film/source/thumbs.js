// YouTube thumbnail compositions (no text: the big caption is added afterwards in PIL). ?n=1..5
import { W, H, INK, setup, begin, finish, ctx, at, ell, circ, line, card, blob, shape } from "./lib.js";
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
};

async function boot() {
  for (const [nm, f] of [["Caveat Brush", "CaveatBrush-Regular.ttf"], ["Patrick Hand", "PatrickHand-Regular.ttf"]]) { const ff = new FontFace(nm, `url(fonts/${f})`); await ff.load(); document.fonts.add(ff); }
  begin(); SHOTS[n](2.3); finish(2.3, false);
  window.ready = true;
}
boot();
