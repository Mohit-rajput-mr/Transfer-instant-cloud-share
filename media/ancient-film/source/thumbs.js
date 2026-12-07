// YouTube thumbnail compositions (no text: the big caption is added afterwards in PIL). ?n=1..5
import { W, H, INK, setup, begin, finish, ctx, at, ell, circ, line, card, blob, shape } from "./lib.js";
import { person, P, SKIN } from "./chars.js";
import { HZ, sky, land, hut, fire, rack, room, desk, alarm, skeleton, acacia, cloud } from "./props.js";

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
};

async function boot() {
  for (const [nm, f] of [["Caveat Brush", "CaveatBrush-Regular.ttf"], ["Patrick Hand", "PatrickHand-Regular.ttf"]]) { const ff = new FontFace(nm, `url(fonts/${f})`); await ff.load(); document.fonts.add(ff); }
  begin(); SHOTS[n](2.3); finish(2.3, false);
  window.ready = true;
}
boot();
