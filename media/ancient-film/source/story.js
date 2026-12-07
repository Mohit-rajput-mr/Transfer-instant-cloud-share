// BEFORE JOBS EXISTED — what did humans do all day? 2D explainer, 16:9, our own script/look/sound.
// One shot per voice line (script.json → vo/lines.json timing). Shots can cut inside their own line.
import { ink, W, H, INK, PAPER, setup, begin, finish, cam, ctx, rng, hash, clamp, lerp, sm, ease, back, pop, wave,
  ell, circ, blob, line, curve, poly, shape, text, textIn, label, scribbleCircle, strike, arrow, card, at, limb } from "./lib.js";
import { person, P, SKIN, gazelle, flame, holdItem } from "./chars.js";
import { HZ, sky, land, acacia, tuft, hut, fire, rack, ground, room, bed, nightstand, alarm, desk, washer, microwave, car,
  clockFace, skeleton, digSite, loadMap, worldMap, pin, wheat, field, house, tower, coin, cloud } from "./props.js";

const qs = new URLSearchParams(location.search);
setup(+(qs.get("rs") || 0.5));

// ---------- cast ----------
const YOU = { skin: SKIN.a, hair: "mod", hairCol: "#6b4426", outfit: "hoodie", top: "#5b7fbf", pants: "#3b4a6b" };
const AYOU = { skin: SKIN.a, hair: "mod", hairCol: "#6b4426", outfit: "hide", top: "#b98b52", seed: 1 };   // "you", 50,000 years ago
const MAYA = { skin: SKIN.c, hair: "long", hairCol: "#1e1410", outfit: "hide", top: "#c08a4e", female: true, seed: 2 };
const KANO = { skin: SKIN.d, hair: "shag", hairCol: "#1e1410", outfit: "hide", top: "#9a6a3c", beard: true, seed: 3 };
const KID = { skin: SKIN.c, hair: "tuft", hairCol: "#2a1a10", outfit: "hide", top: "#c79a62", kid: true, seed: 4 };
const ELDER = { skin: SKIN.b, hair: "white", hairCol: "#e8e2d6", outfit: "hide", top: "#8f6a46", beard: true, seed: 5 };
const NOA = { skin: SKIN.b, hair: "bun", hairCol: "#3a2517", outfit: "hide", top: "#b57d4a", female: true, seed: 6 };
const FARMER = { skin: SKIN.b, hair: "shag", hairCol: "#3a2517", outfit: "farmer", top: "#9c8a6a", pants: "#6b5a40", seed: 7 };
const pp = (o, x, y, s, extra = {}) => at(() => person({ ...o, ...extra }), x, y, s);
// lying in bed (bed callback coords): head on the pillow, body under the blanket
const lying = (o, face, lift = 0) => { ctx.save(); ctx.translate(40, -70 - lift); ctx.rotate(-Math.PI / 2 + lift * 0.004); person({ ...o, face, pose: { aL: [0.1, 0], aR: [-0.1, 0] } }); ctx.restore(); };

// ---------- timing ----------
let LINES, T = {}, KEYS = [];
async function loadLines() {
  for (const f of ["vo/lines.json", "vo/est.json"]) { try { const r = await fetch(f); if (r.ok) { LINES = await r.json(); break; } } catch {} }
  LINES.lines.forEach((l, i) => { T[l.key] = { at: l.at, dur: l.dur, i }; KEYS.push(l.key); });
  window.DURATION = LINES.duration;
}
const talk = (t) => 0.35 + 0.35 * Math.abs(Math.sin(t * 11)) * Math.abs(Math.sin(t * 3.3));

// section tags (top-left, 3 s at the start of each section)
const SECT = { b1: "CLUE #1: THE BONES", c1: "A NORMAL DAY", d1: "HUNTING DAY", e1: "THE COUNT", f1: "THE AFTERNOON", g2: "THE SAFETY NET",
  h1: "THE FIRELIGHT", i1: "TWO SLEEPS", j2: "THE TRAP", k1: "THE DEAL", l1: "YOU vs. THEM" };

// ======================================================================================================
// SHOTS: key → (lt, D, t) ; lt = time since the line started (negative during the lead-in), D = line duration
// ======================================================================================================
const S = {};

// ---- HOOK ----
S.a1 = (lt, D, t) => {
  // dark bedroom, alarm about to ring; big question lettered over
  cam(1.04 + lt * 0.01);
  room({ night: true, winX: 1400 });
  bed(780, 760, () => lying(YOU, { mood: "sleep" }));
  nightstand(320, 770); alarm(320, 600, 0.9, t, 0, "6:29");
  ctx.save(); ctx.fillStyle = "rgba(10,12,30,0.35)"; ctx.fillRect(-400, -400, W + 800, H + 800); ctx.restore();
  text("BEFORE JOBS EXISTED...", W / 2, 230, 120, { col: "#fff3d6", k: pop(lt, 0.2), stroke: 0 });
  text("what did humans do all day?", W / 2, 360, 92, { col: "#ffd27a", k: pop(lt, 1.4) });
};
S.a2 = (lt, D, t) => {
  const ring = lt > 0.6;
  cam(lerp(1.0, 1.25, ease(0, D, lt)), lerp(0, 160, ease(0, D, lt)), lerp(0, -40, ease(0, D, lt)));
  room({ night: false, winX: 1400 });
  bed(860, 760, () => lying(YOU, { mood: ring ? "shock" : "sleep", look: [-1, -0.3] }, ring ? 30 * pop(lt, 0.7) : 0));
  nightstand(320, 770); alarm(320, 600, 1.1, t, ring ? 1 : 0, "6:30");
  if (ring) text("BEEP! BEEP!", 360, 400, 96, { col: "#c0392b", rot: -0.12 + wave(t, 6) * 0.03, k: pop(lt, 0.6) });
};
S.a3 = (lt, D, t) => {
  // the day's slots slam onto a calendar; the person gets smaller
  cam(1.0);
  shape(() => ctx.rect(-400, -400, W + 800, H + 800), "#e9dcc4", 0);
  card(1180, 540, 760, 860, 0.02);
  text("TODAY", 1180, 170, 84, {});
  const items = [["7:30  COMMUTE", "#e8a87c"], ["9:00  MEETING", "#9fc4e8"], ["11:00 MEETING", "#9fc4e8"], ["1:00  EMAILS", "#c9b2e0"], ["3:00  DEADLINE", "#f08a7a"], ["6:00  COMMUTE", "#e8a87c"]];
  items.forEach(([s, c], i) => { const k = pop(lt, 0.3 + i * 0.38); if (k <= 0) return;
    ctx.save(); ctx.translate(1180, 270 + i * 110); ctx.scale(k, k); shape(() => ctx.roundRect(-330, -42, 660, 84, 12), c, 5); text(s, -300, 2, 60, { align: "left" }); ctx.restore(); });
  const sq = ease(0.5, D, lt);
  pp({ ...YOU, pose: P("sad"), face: { mood: sq > 0.4 ? "tired" : "worry", look: [1, -0.4] } }, 430, 900, lerp(1.25, 0.95, sq));
};
S.a5 = (lt, D, t) => {
  // rewind: clock spins backwards, years count up, paper flips to savanna
  const k = ease(0.2, D, lt);
  shape(() => ctx.rect(-400, -400, W + 800, H + 800), "#efe3cb", 0);
  ctx.save(); ctx.translate(W / 2, 470); ctx.rotate(-lt * 9); ctx.translate(-W / 2, -470); clockFace(W / 2, 470, 220, (-lt * 3) % 1 + 1); ctx.restore();
  for (let i = 0; i < 3; i++) arrow(W / 2 + 300, 470 - 120 + i * 0, W / 2 + 300, 470 + 120, 9, 0, "#c0392b", 8, -0.9);
  const yrs = Math.round(Math.pow(k, 2) * 50000 / 100) * 100;
  text(`${yrs.toLocaleString("en-US")} YEARS AGO`, W / 2, 860, 110, { col: "#8a3b1e" });
};
S.a6 = (lt, D, t) => {
  // dawn camp; Maya wakes up naturally, stretches. No alarm / boss / calendar crossed out
  cam(1.05 - lt * 0.006, 0, 0);
  sky("dawn", t); land("dawn", t, { treeAt: [[1650, HZ + 4, 1.0]] }); hut(330, HZ + 120, 1.1); fire(980, 900, 0.8, t, 0.4);
  const up = ease(0.2, 1.6, lt);
  pp({ ...MAYA, pose: up > 0.7 ? P("cheer", t * 0.5) : { aL: [0.2, 0.3], aR: [-0.2, -0.3] }, face: { mood: up < 0.3 ? "sleep" : "smile", look: [0.2, -0.6] } }, 1260, 980, 0.95);
  const xs = [["ALARM", 360], ["BOSS", 960], ["CALENDAR", 1560]];
  xs.forEach(([s, x], i) => { const a0 = D * 0.45 + i * 0.45; if (lt < a0) return; text(s, x, 170, 74, { k: pop(lt, a0), col: "#3a2a1c" }); strike(x - 130, 150, x + 130, 190, lt, a0 + 0.2); });
};
S.a8 = (lt, D, t) => {
  cam(lerp(1.0, 1.5, ease(0, D * 0.6, lt)), lerp(0, -280, ease(0, D * 0.6, lt)), lerp(0, -60, ease(0, D * 0.6, lt)));
  sky("dawn", t); land("dawn", t, { treeAt: [[1650, HZ + 4, 1.0]] }); hut(330, HZ + 120, 1.1); fire(980, 900, 0.8, t, 0.4);
  pp({ ...MAYA, pose: P("think"), face: { mood: "think", look: [0.6, -0.8] } }, 1260, 980, 0.95);
  // thought bubble
  const k = pop(lt, D * 0.45, 0.4);
  if (k > 0) { ctx.save(); ctx.translate(1540, 420); ctx.scale(k, k); circ(-210, 190, 14, "#fff", 4); circ(-170, 150, 22, "#fff", 4);
    blob([[-160, 40], [-120, -60], [0, -90], [140, -70], [190, 10], [140, 90], [0, 110], [-130, 90]], "#fff", 5);
    text("What do I feel like", 10, -10, 50); text("doing today?", 10, 44, 50); ctx.restore(); }
};
S.a9 = (lt, D, t) => {
  // the "cave life" myth: stormy, hungry, scared — a scribbled cliché drawing
  shape(() => ctx.rect(-400, -400, W + 800, H + 800), "#6b6f78", 0);
  const r = rng(Math.floor(t * 8)); if (r() > 0.93) { ctx.fillStyle = "rgba(255,255,255,0.35)"; ctx.fillRect(-400, -400, W + 800, H + 800); }
  shape(() => ctx.rect(-400, 720, W + 800, 600), "#4b4a48", 0); line(-400, 720, W + 400, 720, 5);
  for (let i = 0; i < 40; i++) { const x = (i * 97 + t * 600) % (W + 200) - 100, y = (i * 53 + t * 900) % 800; line(x, y, x - 14, y + 40, 3, "#c9d3df"); }
  pp({ ...KANO, pose: P("sad"), face: { mood: "worry", look: [-0.8, 0], sweat: 1 } }, 900, 950, 1.05);
  // stomach growl lines
  for (let i = 0; i < 3; i++) curve([[960 + i * 14, 760], [990 + i * 14, 770], [970 + i * 14, 790]], 4, "#ffcf6a");
  text("HUNGRY", 380, 300, 90, { col: "#ffcf6a", k: pop(lt, D * 0.35), rot: -0.1 });
  text("SCARED", 1480, 280, 90, { col: "#ffcf6a", k: pop(lt, D * 0.55), rot: 0.08 });
  text("SHORT", 1500, 560, 90, { col: "#ffcf6a", k: pop(lt, D * 0.75), rot: -0.05 });
};
S.a11 = (lt, D, t) => {
  // textbook "THE OFFICIAL STORY" gets flipped by a shovel of evidence
  shape(() => ctx.rect(-400, -400, W + 800, H + 800), "#e9dcc4", 0);
  const flip = ease(D * 0.55, D * 0.75, lt);
  ctx.save(); ctx.translate(W / 2, 470); ctx.rotate(flip * Math.PI);
  card(0, 0, 900, 560, 0.0, "#c9553e"); shape(() => ctx.rect(-430, -260, 860, 520), "#c9553e", 4);
  text("HISTORY BOOK", 0, -150, 90, { col: "#fff3d6" }); text("Cave life =", 0, -10, 80, { col: "#fff3d6" }); text("misery", 0, 90, 110, { col: "#ffd27a" });
  ctx.restore();
  // shovel digging at the bottom
  const dg = wave(t, 1.2);
  shape(() => ctx.rect(-400, 860, W + 800, 400), "#a97b4f", 0); line(-400, 860, W + 400, 860, 5);
  ctx.save(); ctx.translate(1480, 850 + dg * 20); ctx.rotate(0.5); line(0, -260, 0, 40, 10, "#7a5530"); poly([[-40, 40], [40, 40], [30, 120], [0, 140], [-30, 120]], "#9aa0a6", 5); ctx.restore();
  if (flip > 0.5) text("WRONG?!", W / 2, 840, 120, { col: "#c0392b", k: pop(lt, D * 0.72), rot: -0.06, stroke: 12 });
};
S.a12 = (lt, D, t) => {
  // time-saving machines pop in around the modern person
  cam(1);
  room({});
  pp({ ...YOU, pose: P("shrug"), face: { mood: "think", look: [0.4, -0.3] } }, W / 2, 1000, 0.95);
  const k1 = pop(lt, D * 0.45), k2 = pop(lt, D * 0.62), k3 = pop(lt, D * 0.79);
  if (k1 > 0) at(() => washer(0, 0, 1, t), 380, 980, 1.1 * k1);
  if (k2 > 0) at(() => microwave(0, 0, 1), 1500, 640, 1.1 * k2);
  if (k3 > 0) at(() => car(0, 0, 1, "#d9473a", t), 1520, 1000, 0.95 * k3);
  text("BUILT TO SAVE TIME", W / 2, 140, 96, { k: pop(lt, D * 0.2) });
};
S.a14 = (lt, D, t) => {
  // split screen: busy you vs. relaxed ancient person, the question
  const sp = W / 2;
  ctx.save(); ctx.beginPath(); ctx.rect(-400, -400, sp + 400, H + 800); ctx.clip();
  room({}); desk(520, 820); pp({ ...YOU, pose: P("work", t * 2), face: { mood: "tired", look: [0.8, 0.4] } }, 420, 1030, 0.85);
  text("NO FREE TIME", 480, 140, 84, { col: "#c0392b" });
  ctx.restore();
  ctx.save(); ctx.beginPath(); ctx.rect(sp, -400, W, H + 800); ctx.clip();
  sky("day", t); land("day", t, { treeAt: [[1700, HZ, 1]] });
  pp({ ...MAYA, pose: { aL: [2.6, 0.9], aR: [-2.6, -0.9] }, sit: true, face: { mood: "smile", look: [-0.6, -0.2] } }, 1400, 940, 0.9);
  text("ALL THE TIME", 1440, 140, 84, { col: "#2e7d32" });
  ctx.restore();
  line(sp, -10, sp, H + 10, 8);
  text("?", W / 2, 560, 300, { col: "#c0392b", k: pop(lt, D * 0.55), stroke: 16 });
};

// ---- BONES ----
const dig = (lt, t, which = 0, z = 1, focus = 0) => {
  cam(z, focus, 0);
  digSite(t);
  sky("day", t); shape(() => ctx.rect(-400, 300, W + 800, 1), INK, 0);
  ctx.save(); ctx.beginPath(); ctx.rect(-400, 300, W + 800, H); ctx.clip(); digSite(t); ctx.restore();
  ctx.save(); ctx.beginPath(); ctx.rect(-400, -400, W + 800, 700); ctx.clip(); sky("day", t); land("day", t, { grass: 10, treeAt: [[1700, HZ, 0.6]] }); ctx.restore();
};
const twoSkeletons = (lt, t, o = {}) => {
  shape(() => ctx.rect(-400, -400, W + 800, H + 800), "#a97b4f", 0);
  const bands = ["#b98a5a", "#a3754b", "#8f643f"]; bands.forEach((c, i) => shape(() => ctx.rect(-400, i * 360, W + 800, 360), c, 0));
  const r = rng(11); for (let i = 0; i < 50; i++) ell(r() * W, r() * H, 6 + r() * 14, 4 + r() * 8, "#6e4c31", 3);
  // two pits
  for (const [x, lab, h] of [[480, o.l1 || "#1", 1], [1440, o.l2 || "#2", 0]]) {
    blob([[x - 330, 380], [x - 300, 300], [x, 280], [x + 300, 300], [x + 330, 380], [x + 300, 700], [x, 730], [x - 300, 700]], "#6e4c31", 5);
    skeleton(x - 60, 500, 0.95, h, t, o.hi && o.hi[h]);
    text(lab, x, 200, 96, { col: "#fff3d6", stroke: 10, strokeCol: INK });
  }
};
S.b1 = (lt, D, t) => {
  cam(lerp(1, 1.12, ease(0, D, lt)));
  shape(() => ctx.rect(-400, -400, W + 800, 760), "#cfe5ef", 0);
  shape(() => ctx.rect(-400, 360, W + 800, 900), "#b98a5a", 0); line(-400, 360, W + 400, 360, 5);
  // brush revealing a skull
  const rv = ease(0, D, lt);
  ctx.save(); ctx.beginPath(); ctx.ellipse(W / 2, 640, 300 * rv + 10, 160 * rv + 10, 0, 0, 7); ctx.clip(); shape(() => ctx.rect(0, 360, W, 700), "#7b5537", 0); skeleton(W / 2 + 150, 660, 0.9, 1, t); ctx.restore();
  ctx.save(); ctx.translate(W / 2 + 260 + wave(t, 2.5) * 60, 560); ctx.rotate(-0.6); shape(() => ctx.rect(-14, -150, 28, 150), "#8a6440", 4); shape(() => ctx.rect(-30, 0, 60, 60), "#e6c66e", 4); ctx.restore();
  pp({ ...YOU, outfit: "shirt", top: "#d8c49a", pants: "#7a6a4a", hair: "mod", pose: P("work", t), face: { mood: "smile", look: [-0.8, 0.6] } }, 1500, 420, 0.7, { dir: -1 });
};
S.b2 = (lt, D, t) => {
  const z = lerp(0.9, 1, ease(0, 1, lt));
  cam(z);
  const p = worldMap([40, 33, 22], { Iraq: "#e8b07a", Syria: "#e8b07a", Turkey: "#f0c890", Jordan: "#f0c890", Israel: "#f0c890", Lebanon: "#f0c890", Iran: "#f2d9b0" });
  const [x, y] = p(41, 35); pin(x, y, lt, 0.4, "MIDDLE EAST");
  if (lt > D * 0.5) { const [a1, b1] = [lt - D * 0.5, 0]; card(1450, 820, 520, 200, -0.03); text("same ground,", 1450, 780, 60); text("thousands of years apart", 1450, 850, 52, { col: "#8a3b1e" }); }
};
S.b3 = (lt, D, t) => { twoSkeletons(lt, t, { hi: lt > D * 0.5 ? { 1: [-215, 14, 50] } : null }); label("STRONG BONES", 480, 830, 480, 560, lt, D * 0.2, 54); label("GOOD TEETH", 230, 860, 270, 520, lt, D * 0.45, 46); text("TALL", 790, 300, 64, { k: pop(lt, 0.2), col: "#2e7d32", stroke: 8 }); };
S.b4 = (lt, D, t) => { twoSkeletons(lt, t, { hi: { 0: [-215, 14, 50] } }); label("ROTTEN TEETH", 1250, 830, 1225, 520, lt, D * 0.15, 50); label("WORN SPINE", 1600, 860, 1460, 490, lt, D * 0.45, 50); text("DIED YOUNGER", 1440, 1000, 72, { k: pop(lt, D * 0.72), col: "#c0392b", stroke: 10 }); };
S.b6 = (lt, D, t) => {
  twoSkeletons(lt, t, { l1: "?", l2: "?" });
  card(W / 2, 920, 1100, 220, 0.01);
  text("WILD HUNTER", 640, 900, 76, { k: pop(lt, 0.2), col: "#6b4a2b" }); text("vs", W / 2, 900, 60); text("EARLY FARMER", 1280, 900, 76, { k: pop(lt, 0.5), col: "#6b4a2b" });
};
S.b7 = (lt, D, t) => {
  twoSkeletons(lt, t, { l1: "FARMER?", l2: "HUNTER?" });
  pp({ ...YOU, pose: P("point"), face: { mood: "grin", look: [-1, -0.4] } }, 950, 1100, 0.75, { dir: -1 });
  text("most people guess...", W / 2, 960, 64, { k: pop(lt, 0.2), stroke: 10 });
};
S.b8 = (lt, D, t) => {
  const sw = ease(0.1, 0.6, lt);
  twoSkeletons(lt, t, { l1: sw > 0.5 ? "HUNTER" : "FARMER?", l2: sw > 0.5 ? "FARMER" : "HUNTER?" });
  ctx.save(); ctx.fillStyle = `rgba(255,255,255,${0.6 * Math.max(0, 1 - Math.abs(lt - 0.35) * 4)})`; ctx.fillRect(-400, -400, W + 800, H + 800); ctx.restore();
  text("FLIPPED!", W / 2, 900, 150, { col: "#c0392b", k: pop(lt, 0.5), rot: -0.05, stroke: 14 });
};
S.b9 = (lt, D, t) => {
  // left: healthy hunter-gatherer beside skeleton 1; right: bent farmer
  shape(() => ctx.rect(-400, -400, W + 800, H + 800), "#efe3cb", 0);
  card(500, 540, 760, 860, -0.015); card(1420, 540, 760, 860, 0.015);
  pp({ ...KANO, pose: P("spear"), hold: { R: "spear" }, face: { mood: "smile", look: [0.6, 0] } }, 500, 920, 1.25);
  pp({ ...FARMER, pose: P("tired"), hold: { R: "hoe" }, face: { mood: "tired", look: [-0.5, 0.5] } }, 1420, 940, 1.05);
  text("HUNTER-GATHERER", 500, 180, 74, { col: "#2e7d32", k: pop(lt, 0.1) });
  text("EARLY FARMER", 1420, 180, 74, { col: "#c0392b", k: pop(lt, D * 0.5) });
};
S.b10 = (lt, D, t) => {
  cam(lerp(1, 1.06, ease(0, D, lt)));
  const p = worldMap([20, 25, 5.2], {}, { land: "#efe2c2" });
  const spots = [[35, 33], [23, 38], [-3, 52], [10, 45], [-90, 38], [-100, 20], [105, 33], [80, 25], [31, 30], [-75, -10]];
  spots.forEach(([lo, la], i) => { const [x, y] = p(lo, la); pin(x, y, lt, 0.2 + i * D / 14); });
  card(W / 2, 960, 1200, 170, 0);
  const lab = ["SHORTER", "SICKER", "DIED SOONER"]; lab.forEach((s, i) => text(s, 600 + i * 360, 960, 70, { k: pop(lt, D * 0.4 + i * 0.4), col: "#c0392b" }));
};
S.b11 = (lt, D, t) => {
  // height chart: hunter 5'9" vs farmer 5'3"
  shape(() => ctx.rect(-400, -400, W + 800, H + 800), "#efe3cb", 0);
  for (let i = 0; i <= 7; i++) { const y = 1000 - i * 120; line(300, y, 1650, y, 2, "rgba(60,40,20,0.3)"); }
  const hH = 5.75, hF = 5.25, sc = 240; // ft → px (1 ft = 240 px from 4 ft)
  pp({ ...KANO, pose: P("hips"), face: { mood: "grin" } }, 720, 1000, (hH * 12 * 0.0254) / 1.75 * 1.2);
  const k = ease(0.3, D * 0.6, lt);
  pp({ ...FARMER, pose: P("sad"), face: { mood: "sad" } }, 1220, 1000, lerp((hH * 12 * 0.0254) / 1.75 * 1.2, (hF * 12 * 0.0254) / 1.75 * 1.2, k));
  text("HUNTER", 720, 1050, 56); text("FARMER", 1220, 1050, 56);
  if (k > 0.95) { arrow(1420, 400, 1420, 520, lt, D * 0.6, "#c0392b", 7); text("-6 inches", 1560, 460, 70, { col: "#c0392b", k: pop(lt, D * 0.62) }); }
  text("ancient Greece & Turkey", W / 2, 110, 64, { col: "#6b4a2b" });
};
S.b13 = (lt, D, t) => {
  // skeleton fades into a living person: "let's live one"
  const k = ease(D * 0.45, D * 0.85, lt);
  sky("dawn", t); land("dawn", t);
  ctx.save(); ctx.globalAlpha = 1 - k; skeleton(W / 2 - 60, 820, 1.0, 1, t); ctx.restore();
  ctx.save(); ctx.globalAlpha = k; pp({ ...AYOU, pose: P("wave", t), face: { mood: "grin", look: [0, 0] } }, W / 2, 1000, 1.1); ctx.restore();
  text("let's live one day", W / 2, 180, 96, { k: pop(lt, D * 0.6), stroke: 12 });
};

// ---- A NORMAL DAY ----
const campBg = (t, kind = "dawn", o = {}) => { sky(kind, t); land(kind, t, { treeAt: [[1720, HZ + 4, 1.0], [140, HZ + 2, 0.6]], grass: 25 }); hut(330, HZ + 130, 1.0, kind === "night"); hut(1580, HZ + 110, 0.8, kind === "night"); if (o.rack !== false) rack(1180, HZ + 120, 0.8, o.meat ?? 3); };
S.c1 = (lt, D, t) => {
  cam(lerp(1.15, 1.0, ease(0, D, lt)));
  campBg(t, "dawn"); fire(W / 2, 900, 1, t, 0.5);
  pp({ ...AYOU, pose: lt < D * 0.4 ? { aL: [0.3, 0.2], aR: [-0.3, -0.2] } : P("cheer", t * 0.4), face: { mood: lt < D * 0.3 ? "sleep" : "smile", look: [0, -0.5] } }, 620, 1000, 0.9);
};
S.c2 = (lt, D, t) => {
  campBg(t, "day"); fire(W / 2, 920, 0.9, t, 0.35);
  pp({ ...KANO, sit: true, pose: { aL: [1.6, 1.2], aR: [-1.2, -1.6] }, hold: { L: "meat" }, face: { mood: "grin", talk: talk(t), look: [1, 0] } }, 620, 930, 0.85);
  pp({ ...NOA, sit: true, pose: P("point"), face: { mood: "smile", look: [-1, 0] } }, 1300, 940, 0.85, { dir: -1 });
  pp({ ...AYOU, sit: true, pose: P("hold"), hold: { L: "berries" }, face: { mood: "smile", look: [0.6, 0] } }, 960, 1010, 0.8);
  // speech bubbles with icons
  const b = (x, y, k, draw) => { if (k <= 0) return; ctx.save(); ctx.translate(x, y); ctx.scale(k, k); blob([[-130, -70], [130, -70], [150, 40], [40, 60], [10, 100], [-10, 60], [-130, 50]], "#fff", 5); draw(); ctx.restore(); };
  b(560, 380, pop(lt, D * 0.4), () => { ell(-40, 0, 40, 26, "#7fc8e8", 4); text("water", 50, 0, 44); });
  b(1360, 380, pop(lt, D * 0.65), () => { for (let i = 0; i < 3; i++) { ell(-70 + i * 40, 10 - i * 10, 10, 14, INK, 0); circ(-76 + i * 40, -10 - i * 10, 4, INK, 0); circ(-64 + i * 40, -12 - i * 10, 4, INK, 0); } text("tracks", 70, 0, 44); });
};
S.c3 = (lt, D, t) => {
  campBg(t, "day"); fire(W / 2, 920, 0.9, t, 0.35);
  const ppl = [[KANO, 520], [NOA, 820], [ELDER, 1110], [MAYA, 1400]];
  ppl.forEach(([o, x], i) => { const up = lt > D * 0.4 + i * 0.25; pp({ ...o, pose: up ? P("wave", t + i * 0.2) : {}, face: { mood: "smile", look: [x < W / 2 ? 0.8 : -0.8, -0.2] } }, x, 1000, 0.8); });
  text("THE MEETING", W / 2, 160, 100, { k: pop(lt, 0.2) });
  text("everyone votes", W / 2, 280, 64, { k: pop(lt, D * 0.4), col: "#2e7d32" });
};
S.c4 = (lt, D, t) => {
  campBg(t, "day", { meat: 3 }); fire(W / 2, 920, 0.9, t, 0.2);
  pp({ ...KANO, pose: P("hips"), face: { mood: "smile", look: [0.8, -0.6] } }, 860, 1000, 0.95);
  scribbleCircle(1180, HZ + 20, 180, 110, lt, D * 0.4, "#2e7d32");
  text("still food!", 1180, HZ - 170, 70, { k: pop(lt, D * 0.5), col: "#2e7d32" });
};
S.c5 = (lt, D, t) => {
  // gatherers walk off; "you" sit working the hide/spear
  campBg(t, "day");
  const wx = lerp(900, 1900, ease(0, D, lt));
  pp({ ...NOA, pose: P("walk", lt * 1.4), hold: { L: "basket" }, face: { mood: "smile" } }, wx, 980, 0.75);
  pp({ ...MAYA, pose: P("walk", lt * 1.4 + 0.5), face: { mood: "grin", talk: talk(t) } }, wx - 220, 990, 0.78);
  const sh = lt > D * 0.5;
  pp({ ...AYOU, sit: true, pose: P("work", t * 1.5), hold: { R: sh ? "hide" : "stick", L: sh ? null : "shell" }, face: { mood: "smile", look: [0.4, 0.7] } }, 520, 1000, 0.95);
};
S.c7 = (lt, D, t) => {
  campBg(t, "day");
  pp({ ...AYOU, pose: P("hold"), hold: { R: "spear" }, face: { mood: "grin" } }, 760, 1000, 0.95);
  pp({ ...ELDER, pose: { aL: [0.1, 0], aR: [-2.0, -0.4] }, face: { mood: "smile", look: [-1, 0] } }, 1180, 1000, 0.9, { dir: -1 });
  const k = pop(lt, D * 0.4);
  for (let i = 0; i < 3; i++) { const a = -0.6 + i * 0.6; text("★", 760 + Math.sin(a) * 200, 420 - Math.cos(a) * 80, 70 * k, { col: "#e7b93a", k }); }
  text("RESPECT", 760, 260, 90, { k: pop(lt, D * 0.55), col: "#2e7d32" });
};
S.c8 = (lt, D, t) => {
  campBg(t, "day");
  card(W / 2, 330, 720, 420, -0.02);
  text("TO DO", W / 2, 180, 80);
  ["water", "spear", "hide"].forEach((s, i) => { text("☐ " + s, W / 2 - 200, 280 + i * 80, 64, { align: "left", font: "Patrick Hand" }); strike(W / 2 - 160, 280 + i * 80, W / 2 + 60, 280 + i * 80, lt, 0.3 + i * 0.35, "#2e7d32"); });
  clockFace(1620, 300, 110, 13.5 / 12);
  pp({ ...AYOU, sit: true, pose: { aL: [2.6, 0.9], aR: [-2.6, -0.9] }, face: { mood: "smile", look: [0, -0.3] } }, 700, 1000, 0.95);
};

// ---- HUNTING DAY ----
S.d1 = (lt, D, t) => {
  campBg(t, "day", { meat: 0 }); fire(W / 2, 920, 0.9, t, 0);
  scribbleCircle(1180, HZ + 20, 180, 110, lt, 0.4, "#c0392b");
  text("EMPTY", 1180, HZ - 170, 80, { k: pop(lt, 0.5), col: "#c0392b" });
  pp({ ...AYOU, pose: lt > D * 0.5 ? P("spear") : {}, hold: lt > D * 0.5 ? { R: "spear" } : {}, face: { mood: lt > D * 0.5 ? "angry" : "worry" } }, 700, 1000, 0.95);
  text("HUNTING DAY", W / 2, 150, 110, { k: pop(lt, D * 0.55), stroke: 12 });
};
S.d2 = (lt, D, t) => {
  // movie-style sprint that fails: gazelle zooms off, you face-plant
  sky("day", t); land("day", t, { treeAt: [[1700, HZ, 0.9]] });
  text("THE MOVIES", 250, 120, 70, { align: "left", col: "#7a1f1f" });
  ctx.save(); ctx.strokeStyle = "#7a1f1f"; ctx.lineWidth = 6; ctx.strokeRect(150, 60, 520, 120); ctx.restore();
  const gx = lerp(900, 2600, ease(0.2, D, lt)), px = lerp(300, 900, ease(0, D * 0.7, lt));
  at(() => gazelle({ ph: t * 2.4, run: 1 }), gx, 900, 1.1);
  for (let i = 0; i < 4; i++) line(gx - 200 - i * 60, 860 + i * 18, gx - 320 - i * 60, 860 + i * 18, 4);
  const fall = ease(D * 0.65, D * 0.8, lt);
  ctx.save(); ctx.translate(px, 1000); ctx.rotate(fall * 1.35); pp({ ...AYOU, pose: P("run", t * 1.8), hold: { R: "spearLow" }, face: { mood: fall > 0.3 ? "shock" : "angry", sweat: 1 } }, 0, 0, 0.85); ctx.restore();
  text("~80 km/h", gx, 700, 60, { col: "#c0392b", k: clamp(lt * 3) });
};
const chaseBg = (t, heat = 0) => { sky("heat", t); land("day", t, { treeAt: [[1500, HZ, 0.7]], grass: 30 }); if (heat) { ctx.save(); ctx.globalAlpha = 0.18 * heat; ctx.fillStyle = "#ff9a3c"; ctx.fillRect(-400, -400, W + 800, H + 800); ctx.restore(); } };
S.d3 = (lt, D, t) => {
  chaseBg(t, 0.3);
  at(() => gazelle({ ph: t * 0.4, run: 0 }), 1480, 920, 0.9);
  pp({ ...AYOU, pose: P("jog", t * 1.1), hold: { R: "spearLow" }, face: { mood: "smile", look: [1, 0] } }, 520 + wave(t, 0.2) * 10, 1000, 0.9);
  // clock ticking hours
  clockFace(1500, 240, 100, (lt * 0.35) % 1);
  text(`${1 + Math.floor(ease(0, D, lt) * 3)} hours...`, 1500, 400, 70, { k: pop(lt, 0.4) });
};
S.d4 = (lt, D, t) => {
  // gazelle bolts, stops, gets hotter: thermometer
  chaseBg(t, 0.5);
  const cyc = (lt / D) * 3, ph = cyc % 1, bolting = ph < 0.4;
  const gx = 1100 + Math.floor(cyc) * 160 + (bolting ? ph / 0.4 : 1) * 160;
  const heat = clamp(cyc / 3);
  at(() => gazelle({ ph: t * (bolting ? 2.2 : 0.3), run: bolting ? 1 : 0, heat }), gx, 920, 0.9);
  pp({ ...AYOU, pose: P("jog", t * 1.1), hold: { R: "spearLow" }, face: { mood: "smile" } }, 420 + lt * 30, 1000, 0.85);
  // thermometer
  ctx.save(); ctx.translate(1750, 200); shape(() => ctx.roundRect(-26, 0, 52, 360, 26), "#fff", 5); circ(0, 380, 46, "#c0392b", 5);
  const lv = lerp(260, 20, heat); shape(() => ctx.rect(-14, lv, 28, 360 - lv), "#c0392b", 0); ctx.restore();
  text("NO SWEAT = OVERHEAT", 640, 400, 72, { k: pop(lt, D * 0.4), col: "#c0392b" });
};
S.d5 = (lt, D, t) => {
  // big close-up of skin with sweat drops evaporating, cooling arrows
  cam(1);
  shape(() => ctx.rect(-400, -400, W + 800, H + 800), "#f6e6cf", 0);
  pp({ ...AYOU, pose: P("hips"), face: { mood: "grin", sweat: 1, look: [0.8, 0] } }, 560, 1100, 1.5);
  const r = rng(4);
  for (let i = 0; i < 9; i++) { const x = 1050 + r() * 650, y = 260 + r() * 600, k = (lt * 0.6 + r()) % 1;
    ctx.save(); ctx.globalAlpha = 1 - k; blob([[x, y - 22], [x + 14, y + 2], [x, y + 16], [x - 14, y + 2]], "#8fd0f0", 4);
    curve([[x, y - 40 - k * 80], [x + 10, y - 70 - k * 80], [x - 6, y - 100 - k * 80]], 4, "#7fb6d6"); ctx.restore(); }
  text("2-4 MILLION", 1380, 160, 92, { k: pop(lt, D * 0.3), col: "#2a6f97" });
  text("sweat glands", 1380, 260, 64, { k: pop(lt, D * 0.4) });
  text("built-in cooling ❄", 1380, 950, 72, { k: pop(lt, D * 0.6), col: "#2a6f97" });
};
S.d6 = (lt, D, t) => {
  chaseBg(t, 0.6);
  const down = ease(0.1, D * 0.4, lt);
  at(() => { ctx.translate(0, down * 60); ctx.rotate(down * 0.5); gazelle({ ph: 0.25, run: 0, heat: 1, down }); }, 1260, 900, 0.9);
  const wx = lerp(500, 1000, ease(D * 0.35, D, lt));
  pp({ ...AYOU, pose: P("walk", lt * 1.2), hold: { R: "spear" }, face: { mood: "smile", look: [1, 0.3] } }, wx, 1000, 0.9);
  text("collapse", 1360, 600, 64, { k: pop(lt, D * 0.3), col: "#c0392b", rot: 0.1 });
};
S.d7 = (lt, D, t) => {
  // finish line race: speed bar vs endurance bar
  shape(() => ctx.rect(-400, -400, W + 800, H + 800), "#efe3cb", 0);
  const rows = [["GAZELLE", "#d08a3c", 1, 0.25], ["CHEETAH", "#e6b84a", 1, 0.12], ["HUMAN", "#5b7fbf", 0.25, 1]];
  rows.forEach(([n, c, sp, en], i) => {
    const y = 330 + i * 230; text(n, 330, y, 64, { align: "right" });
    shape(() => ctx.roundRect(380, y - 70, 1300 * sp * ease(0.1, 0.7, lt), 50, 12), c, 4);
    shape(() => ctx.roundRect(380, y + 6, 1300 * en * ease(D * 0.4, D * 0.75, lt), 50, 12), "#6aa86b", 4);
  });
  shape(() => ctx.roundRect(1380, 110, 50, 34, 8), "#c9a46a", 4); text("SPEED", 1450, 128, 52, { align: "left" }); shape(() => ctx.roundRect(1380, 170, 50, 34, 8), "#6aa86b", 4); text("STAMINA", 1450, 188, 52, { align: "left", col: "#2e7d32", k: pop(lt, D * 0.4) });
  text("never stopping = our superpower", W / 2, 1010, 70, { k: pop(lt, D * 0.7), col: "#2e7d32", stroke: 10 });
};
S.d8 = (lt, D, t) => {
  campBg(t, "dusk", { meat: 4 }); fire(W / 2, 920, 0.9, t, 1);
  pp({ ...AYOU, pose: P("carry"), face: { mood: "tired", look: [0.6, 0] } }, 540, 1000, 0.95);
  at(() => gazelle({ ph: 0, run: 0 }), 560, 640, 0.85, -0.15);
  ["MON", "TUE", "WED"].forEach((d, i) => { text(d, 1180 + i * 200, 200, 56); at(() => holdItem("meat", [0, 0], t), 1180 + i * 200, 300, pop(lt, D * 0.4 + i * 0.3)); });
  text("food for days", 1380, 420, 66, { k: pop(lt, D * 0.6), col: "#2e7d32" });
};

// ---- THE COUNT (Richard Lee) ----
S.e1 = (lt, D, t) => {
  shape(() => ctx.rect(-400, -400, W + 800, H + 800), "#efe3cb", 0);
  pp({ ...YOU, outfit: "shirt", top: "#e8e2d0", pants: "#6b5a40", hair: "mod", hairCol: "#3a2517", pose: P("think"), face: { mood: "think", look: [0.6, -0.6] } }, 640, 1000, 1.1);
  text("1960s", 1320, 260, 120, { k: pop(lt, 0.2), col: "#8a3b1e" });
  text("\"Really? 🤨\"", 1320, 470, 90, { k: pop(lt, D * 0.4) });
};
S.e2 = (lt, D, t) => {
  const z = lerp(1, 1.8, ease(0.2, D, lt));
  const p = worldMap([24, -22, 16 * z], { Botswana: "#e8b07a", Namibia: "#f2d9b0", "South Africa": "#f2d9b0" });
  const [x, y] = p(21.5, -21); pin(x, y, lt, D * 0.35, "KALAHARI");
  text("1963", 260, 130, 110, { col: "#8a3b1e", k: pop(lt, 0.1) });
};
S.e4 = (lt, D, t) => {
  cam(1.02);
  sky("heat", t); land("day", t, { treeAt: [[1700, HZ, 0.6]], grass: 14 });
  hut(1500, HZ + 140, 0.8);
  pp({ ...KANO, pose: P("spear"), hold: { R: "spear" }, face: { mood: "smile" } }, 1180, 1000, 0.85, { dir: -1 });
  pp({ ...NOA, pose: P("hold"), hold: { L: "basket" }, face: { mood: "smile" } }, 1360, 1010, 0.8, { dir: -1 });
  pp({ skin: SKIN.e, hair: "mod", hairCol: "#a0702a", outfit: "shirt", top: "#d9c9a0", pants: "#8a7a5a", pose: P("wave", t), face: { mood: "grin", look: [1, 0] } }, 600, 1000, 0.9);
  text("NO FARMS · NO SHOPS", W / 2, 160, 84, { k: pop(lt, D * 0.6), col: "#8a3b1e" });
};
S.e5 = (lt, D, t) => {
  shape(() => ctx.rect(-400, -400, W + 800, H + 800), "#e9dcc4", 0);
  card(W / 2, 540, 1200, 760, -0.01);
  text("TEXTBOOK", W / 2, 230, 70, { col: "#8a3b1e" });
  text("Hunter-gatherers work", W / 2, 400, 80); text("from SUNRISE to SUNSET", W / 2, 510, 90, { col: "#c0392b", k: pop(lt, D * 0.3) }); text("just to survive", W / 2, 620, 80);
  at(() => { sky("dawn", t); }, 0, 0, 0); // (no-op keeps palette consistent)
  circ(450, 760, 50, "#ffe08a", 5); arrow(520, 760, 1380, 760, lt, D * 0.4, INK, 6, -0.15); circ(1460, 760, 50, "#f6914f", 5);
};
S.e6 = (lt, D, t) => {
  // Lee with notebook + stopwatch, ticking records
  sky("day", t); land("day", t, { treeAt: [[1700, HZ, 0.6]], grass: 12 });
  pp({ skin: SKIN.e, hair: "mod", hairCol: "#a0702a", outfit: "shirt", top: "#d9c9a0", pants: "#8a7a5a", pose: P("hold"), face: { mood: "think", look: [0.6, 0.6] } }, 420, 1000, 0.95);
  card(1180, 520, 900, 720, 0.015);
  const rows = ["6:40  wake, eat", "8:10  gather roots", "10:30  back, rest", "12:00  repair bow", "14:00  visit, talk", "16:30  play"];
  rows.forEach((s, i) => textIn(s, 820, 250 + i * 95, 58, lt, 0.2 + i * D / 8, 30, { align: "left", font: "Patrick Hand" }));
  clockFace(1650, 860, 80, (lt * 0.5) % 1);
};
S.e8 = (lt, D, t) => {
  // big reveal: 17 HOURS / WEEK, with per-day vs per-week flip
  shape(() => ctx.rect(-400, -400, W + 800, H + 800), "#f6e6cf", 0);
  const n = Math.round(17 * ease(0.1, D * 0.45, lt));
  text(`${n}`, W / 2 - 120, 470, 360, { col: "#c0392b", k: pop(lt, 0.1, 0.5), stroke: 18 });
  text("HOURS", W / 2 + 280, 400, 110);
  const wk = lt > D * 0.6;
  text(wk ? "PER WEEK" : "per day?", W / 2 + 280, 520, wk ? 110 : 90, { col: wk ? "#2e7d32" : "#888", k: wk ? pop(lt, D * 0.6) : 1 });
  if (!wk && lt > D * 0.4) strike(W / 2 + 140, 520, W / 2 + 430, 520, lt, D * 0.5);
  text("to get their food", W / 2, 800, 80, { k: pop(lt, D * 0.3) });
};
S.e10 = (lt, D, t) => {
  // work-week bars: Mon, Tue full; Wed a bit; marker at 17 h before lunch Wed
  shape(() => ctx.rect(-400, -400, W + 800, H + 800), "#efe3cb", 0);
  const days = ["MON", "TUE", "WED", "THU", "FRI"];
  const fill = ease(0.1, D * 0.8, lt) * 40;
  days.forEach((d, i) => { const y = 260 + i * 140; text(d, 300, y, 64, { align: "right" }); shape(() => ctx.roundRect(340, y - 40, 1200, 80, 12), "#fff", 4);
    const f = clamp((fill - i * 8) / 8), red = clamp((17 - i * 8) / 8);
    if (f > 0) shape(() => ctx.roundRect(340, y - 40, 1200 * f, 80, 12), "#c9c0ae", 4);
    if (Math.min(f, red) > 0) shape(() => ctx.roundRect(340, y - 40, 1200 * Math.min(f, red), 80, 12), "#f08a7a", 4); });
  if (fill > 17) { const x = 340 + 1200 / 8; arrow(x + 260, 640, x + 20, 560, lt, D * 0.55, "#c0392b", 7, 0.2); text("17 h done — Wednesday, before lunch!", x + 300, 660, 60, { align: "left", col: "#c0392b", k: pop(lt, D * 0.55), stroke: 8 }); }
  pp({ ...YOU, pose: P("facepalm"), face: { mood: "worry" } }, 1750, 1060, 0.6);
};
S.e11 = (lt, D, t) => {
  const p = worldMap([20, -5, 4.4], { Tanzania: "#e8b07a", Paraguay: "#e8b07a", Australia: "#e8b07a", Botswana: "#f2d9b0" });
  const pl = [[35, -6, "HADZA", 1], [-58, -23, "ACHÉ", -1], [125, -23, "MARTU", 1]];
  pl.forEach(([lo, la, n, s], i) => { const [x, y] = p(lo, la); pin(x, y, lt, D * 0.35 + i * D * 0.17, n, "#c0392b", s); });
  text("just a lucky tribe?", W / 2, 120, 80, { k: pop(lt, 0.1), stroke: 10 });
};
S.e13 = (lt, D, t) => {
  shape(() => ctx.rect(-400, -400, W + 800, H + 800), "#efe3cb", 0);
  [["HADZA", 0], ["ACHÉ", 1], ["MARTU", 2], ["SAN", 3]].forEach(([n, i]) => { const x = 420 + i * 360; card(x, 520, 300, 420, (i - 1.5) * 0.02);
    text(n, x, 380, 60); text(["~20", "~20", "~15", "~17"][i], x, 520, 120, { col: "#2e7d32", k: pop(lt, 0.2 + i * 0.3) }); text("h/week", x, 630, 50); });
  text("15–20 HOURS A WEEK", W / 2, 900, 110, { k: pop(lt, D * 0.55), col: "#c0392b", stroke: 12 });
};
S.e14 = (lt, D, t) => {
  campBg(t, "day"); fire(W / 2, 930, 0.8, t, 0.6);
  pp({ ...NOA, sit: true, pose: P("work", t), face: { mood: "smile" } }, 760, 980, 0.85);
  pp({ ...KANO, sit: true, pose: P("work", t + 0.3), hold: { R: "stick" }, face: { mood: "smile" } }, 1180, 990, 0.85, { dir: -1 });
  text("+ cooking + toolmaking", W / 2, 170, 80, { k: pop(lt, 0.2) });
  text("NO BOSS", 520, 340, 76, { k: pop(lt, D * 0.55), col: "#2e7d32" }); text("NO CLOCK", 1400, 340, 76, { k: pop(lt, D * 0.7), col: "#2e7d32" });
};
S.e15 = (lt, D, t) => {
  shape(() => ctx.rect(-400, -400, W + 800, H + 800), "#2a211c", 0);
  text("THE TWIST", W / 2, 400, 160, { col: "#ffd27a", k: pop(lt, 0.15, 0.5), rot: -0.04 });
  text("the best hours weren't for work", W / 2, 620, 80, { col: "#fff3d6", k: pop(lt, D * 0.4) });
};

// ---- AFTERNOON ----
S.f1 = (lt, D, t) => { cam(lerp(1, 1.08, ease(0, D, lt))); campBg(t, "day"); fire(W / 2, 930, 0.8, t, 0.2); ctx.save(); ctx.globalAlpha = 0.2; ell(1300, 1010, 380, 50, INK, 0); ctx.restore(); acacia(1300, 1010, 2.6);
  pp({ ...ELDER, sit: true, face: { mood: "sleep" }, pose: { aL: [2.4, 1.2], aR: [-2.4, -1.2] } }, 1300, 990, 0.9); text("zzz", 1420, 560, 70, { col: "#5b7fbf", k: pop(lt, 0.4) }); };
S.f2 = (lt, D, t) => {
  campBg(t, "day"); acacia(1600, 1000, 2.6);
  ctx.save(); ctx.globalAlpha = 0.18; ell(1600, 1000, 360, 60, INK, 0); ctx.restore();
  pp({ ...KANO, sit: true, pose: { aL: [0.8, 1.2], aR: [-0.8, -1.2] }, face: { mood: "laugh", talk: talk(t) } }, 380, 990, 0.85);
  pp({ ...KID, pose: P("cheer", t), face: { mood: "laugh" } }, 420, 760 + Math.abs(wave(t, 1.2)) * -40, 0.8);
  pp({ ...ELDER, sit: true, pose: { aL: [0.5, 1.8], aR: [-0.5, -1.8] }, face: { mood: "laugh" } }, 780, 1000, 0.85, { dir: -1 });
  pp({ ...NOA, sit: true, pose: { aL: [1.4, 1.6 + wave(t, 2) * 0.2], aR: [-1.4, -1.6] }, face: { mood: "smile", look: [1, 0.4] } }, 1360, 990, 0.85);
  pp({ ...MAYA, sit: true, pose: {}, face: { mood: "smile", look: [-0.4, 0] } }, 1560, 1010, 0.82);
  text("ha ha!", 580, 520, 64, { k: pop(lt, 0.4), rot: -0.1 });
};
S.f3 = (lt, D, t) => {
  // close-ups: drilling a shell (bow drill), carving a bone
  shape(() => ctx.rect(-400, -400, W + 800, H + 800), "#e8d3ad", 0);
  line(W / 2, -10, W / 2, H + 10, 8);
  // shell close-up with drill point
  ctx.save(); ctx.translate(480, 600); blob([[0, -120], [100, -50], [80, 110], [0, 150], [-80, 110], [-100, -50]], "#f2dcc2", 6);
  for (let i = 0; i < 4; i++) curve([[-70 + i * 10, -30 + i * 30], [0, -10 + i * 34], [70 - i * 10, -30 + i * 30]], 3);
  const d = ease(0.2, D * 0.5, lt); circ(0, -40, 16 * d, INK, 0);
  ctx.save(); ctx.translate(0, -60 - 40 * (1 - d)); ctx.rotate(wave(t, 5) * 0.2); line(0, 0, 0, -320, 12, "#7a5530"); poly([[-10, 0], [10, 0], [0, 26]], "#8a8f96", 3); ctx.restore();
  ctx.restore();
  text("shell beads", 480, 150, 70);
  // bone carving
  ctx.save(); ctx.translate(1440, 620); ctx.rotate(-0.2); shape(() => ctx.roundRect(-300, -35, 600, 70, 30), "#eee3c8", 6); for (const [bx, by] of [[-300, -26], [-300, 26], [300, -26], [300, 26]]) circ(bx, by, 26, "#eee3c8", 5);
  const c = ease(D * 0.4, D, lt); for (let i = 0; i < 12 * c; i++) curve([[-260 + i * 44, -20], [-240 + i * 44, 0], [-260 + i * 44, 20]], 4);
  ctx.restore();
  text("carved bone", 1440, 150, 70); text("(just because it's pretty)", 1440, 230, 50, { k: pop(lt, D * 0.6) });
};
S.f5 = (lt, D, t) => {
  // map pin Blombos + museum card of beads 75,000 years
  if (lt < D * 0.4) { const p = worldMap([22, -30, 26], { "South Africa": "#e8b07a" }); const [x, y] = p(21.2, -34.4); pin(x, y, lt, 0.3, "BLOMBOS CAVE"); return; }
  shape(() => ctx.rect(-400, -400, W + 800, H + 800), "#2f3a3f", 0);
  card(W / 2, 520, 1200, 680, 0, "#f4efe4");
  for (let i = 0; i < 11; i++) { const a = -1.2 + i * 0.24, x = W / 2 + Math.sin(a) * 420, y = 420 + Math.cos(a) * 200; blob([[x, y - 26], [x + 22, y - 6], [x + 14, y + 22], [x - 14, y + 22], [x - 22, y - 6]], "#e9d2b0", 4); circ(x, y - 2, 6, INK, 0); }
  curve([[W / 2 - 420, 320], [W / 2, 640], [W / 2 + 420, 320]], 3, "#6b4a2b");
  text("~75,000 YEARS OLD", W / 2, 780, 96, { col: "#8a3b1e", k: pop(lt, D * 0.55) });
};
S.f6 = (lt, D, t) => {
  // someone walks from river mouth carrying shells, then drills
  sky("day", t); land("day", t, { treeAt: [[300, HZ, 0.7]], grass: 20 });
  shape(() => ctx.rect(1500, HZ, 800, 500), "#7fb7cf", 4);
  for (let i = 0; i < 6; i++) curve([[1560 + i * 70, HZ + 60 + (i % 2) * 40], [1590 + i * 70, HZ + 50 + (i % 2) * 40], [1620 + i * 70, HZ + 60 + (i % 2) * 40]], 4, "#fff");
  const wx = lerp(1400, 400, ease(0, D * 0.7, lt));
  pp({ ...MAYA, pose: P("walk", lt * 1.3), hold: { L: "basket" }, face: { mood: "smile" } }, wx, 1000, 0.85, { dir: -1 });
  for (let i = 0; i < 6; i++) { const x = lerp(1400, wx, i / 6); text("·", x, 1060, 80); }
  text("miles", 900, 1040, 64, { k: pop(lt, D * 0.3) });
  text("just to look beautiful ✨", W / 2, 180, 84, { k: pop(lt, D * 0.75), col: "#8a3b1e" });
};
S.f7 = (lt, D, t) => {
  if (lt < D * 0.35) { const p = worldMap([10, 50, 34], { Germany: "#e8b07a" }); const [x, y] = p(9.75, 48.37); pin(x, y, lt, 0.3, "CAVE IN GERMANY"); return; }
  shape(() => ctx.rect(-400, -400, W + 800, H + 800), "#efe3cb", 0);
  ctx.save(); ctx.translate(W / 2, 480); ctx.rotate(-0.06); line(-600, 0, 600, 0, 90, "#eee3c8"); ctx.lineWidth = 6; ctx.strokeStyle = INK; ctx.strokeRect(-600, -45, 1200, 90);
  for (let i = 0; i < 5; i++) circ(-260 + i * 130, 0, 18 * pop(lt, D * 0.45 + i * 0.2), INK, 0);
  ctx.restore();
  text("vulture wing bone", W / 2, 260, 70);
  text("~40,000 years · 5 finger holes", W / 2, 760, 84, { k: pop(lt, D * 0.6), col: "#8a3b1e" });
};
S.f9 = (lt, D, t) => {
  // cave scene, someone plays the flute; notes float
  shape(() => ctx.rect(-400, -400, W + 800, H + 800), "#4a3a30", 0);
  blob([[-200, 1200], [-100, 200], [400, 40], [1500, 60], [2100, 300], [2200, 1200]], "#6b5444", 6);
  fire(1250, 960, 0.8, t, 1);
  pp({ ...KANO, sit: true, pose: { aL: [1.9, 1.2], aR: [-1.6, -1.4] }, hold: { L: "flute" }, face: { mood: "sleep" } }, 700, 980, 1.0);
  for (let i = 0; i < 5; i++) { const k = (t * 0.4 + i / 5) % 1; text(["♪", "♫", "♪", "♬", "♩"][i], 780 + k * 600 + wave(t, 1, i) * 30, 600 - k * 420, 90, { col: "#ffd27a", alpha: 1 - k }); }
  text("ICE AGE MUSIC", W / 2, 140, 96, { col: "#ffd27a", k: pop(lt, 0.3) });
};

// ---- SAFETY NET ----
S.g2 = (lt, D, t) => {
  campBg(t, "day");
  [["$", 520], ["👮", 960], ["🏥", 1400]].forEach(([s, x], i) => { card(x, 330, 280, 260, (i - 1) * 0.04); text(["MONEY", "POLICE", "HOSPITAL"][i], x, 260, 54);
    if (i === 0) coin(x, 360, 60); if (i === 1) { circ(x, 360, 50, "#3b4a6b", 5); text("★", x, 362, 60, { col: "#e7b93a" }); } if (i === 2) { shape(() => ctx.rect(x - 20, 310, 40, 100), "#c0392b", 0); shape(() => ctx.rect(x - 50, 340, 100, 40), "#c0392b", 0); }
    strike(x - 120, 200, x + 120, 460, lt, D * 0.3 + i * 0.4); });
};
S.g3 = (lt, D, t) => {
  // three mini panels: failed hunt / sick / twisted ankle
  shape(() => ctx.rect(-400, -400, W + 800, H + 800), "#efe3cb", 0);
  const panels = [[330, "FAILED HUNT"], [960, "SICK"], [1590, "HURT ANKLE"]];
  panels.forEach(([x, n], i) => { const k = pop(lt, i * D / 4); if (k <= 0) return; ctx.save(); ctx.translate(x, 540); ctx.scale(k, k);
    shape(() => ctx.rect(-290, -380, 580, 760), "#f8f1e4", 6);
    if (i === 0) { pp({ ...KANO, pose: P("shrug"), hold: { R: "spear" }, face: { mood: "sad" } }, 0, 300, 0.75); text("0 🦌", 0, -300, 64); }
    if (i === 1) { pp({ ...NOA, pose: P("sad"), face: { mood: "tired", sweat: 1 } }, 0, 300, 0.75); text("🤒", 0, -300, 80); }
    if (i === 2) { pp({ ...AYOU, pose: { ...P("sad"), lL: [0.4, 0.9] }, face: { mood: "worry" } }, 0, 300, 0.75); text("ouch!", 0, -300, 64, { col: "#c0392b" }); }
    text(n, 0, 340, 50); ctx.restore(); });
};
S.g4 = (lt, D, t) => {
  // a ring of people holds a net under a falling person
  sky("day", t); land("day", t, { grass: 12 });
  const fy = lerp(-100, 620, ease(0, D * 0.5, lt));
  curve([[420, 860], [700, 940 + (fy > 600 ? 30 : 0)], [960, 960 + (fy > 600 ? 50 : 0)], [1220, 940 + (fy > 600 ? 30 : 0)], [1500, 860]], 8, "#7a5530");
  for (let i = 0; i < 9; i++) line(500 + i * 120, 880 + Math.sin(i / 8 * Math.PI) * 70, 520 + i * 120, 930 + Math.sin(i / 8 * Math.PI) * 70, 3);
  [[KANO, 380], [NOA, 640], [ELDER, 1280], [MAYA, 1540]].forEach(([o, x], i) => pp({ ...o, pose: P("hold"), face: { mood: "smile", look: [x < 960 ? 1 : -1, -0.6] } }, x, 1040, 0.7, { dir: x < 960 ? 1 : -1 }));
  pp({ ...AYOU, pose: P("cheer", t), face: { mood: fy > 600 ? "grin" : "shock" } }, 960, fy + 260, 0.65);
  text("OTHER PEOPLE", W / 2, 140, 110, { k: pop(lt, D * 0.4), col: "#2e7d32", stroke: 12 });
};
S.g5 = (lt, D, t) => {
  shape(() => ctx.rect(-400, -400, W + 800, H + 800), "#efe3cb", 0);
  line(W / 2, 40, W / 2, H - 40, 6);
  pp({ ...AYOU, pose: P("hold"), hold: { L: "meat" }, face: { mood: "grin" } }, 330, 960, 0.85);
  pp({ ...KANO, pose: P("hold"), face: { mood: "grin", look: [-1, 0] } }, 680, 960, 0.85, { dir: -1 });
  text("LIKED 😊", 500, 140, 84, { col: "#2e7d32" });
  pp({ ...ELDER, pose: P("hips"), face: { mood: "angry", look: [1, 0] } }, 1260, 960, 0.85);
  pp({ ...AYOU, pose: P("sad"), face: { mood: "sad", tears: 1 } }, 1620, 960, 0.85, { dir: -1 });
  text("DISLIKED 😬", 1440, 140, 84, { col: "#c0392b", k: pop(lt, D * 0.5) });
};
S.g6 = (lt, D, t) => {
  campBg(t, "day");
  pp({ ...KANO, sit: true, face: { mood: "laugh", talk: talk(t) } }, 640, 990, 0.85);
  pp({ ...NOA, sit: true, face: { mood: "laugh" } }, 1260, 990, 0.85, { dir: -1 });
  const k = pop(lt, D * 0.45); if (k > 0) { ctx.save(); ctx.translate(W / 2, 400); ctx.scale(k, k); shape(() => { ctx.moveTo(0, 120); ctx.bezierCurveTo(-180, 0, -120, -130, 0, -50); ctx.bezierCurveTo(120, -130, 180, 0, 0, 120); }, "#e0675a", 6); ctx.restore(); }
  text("= INSURANCE", W / 2, 640, 96, { k: pop(lt, D * 0.6), col: "#2e7d32", stroke: 10 });
};
S.g7 = (lt, D, t) => {
  shape(() => ctx.rect(-400, -400, W + 800, H + 800), "#efe3cb", 0);
  pp({ ...KANO, pose: P("wave", t) }, 260, 1000, 0.7); pp({ ...NOA, pose: P("cheer", t) }, 1660, 1000, 0.7, { dir: -1 });
  [["SAVINGS", "🏦", 560], ["DOCTORS", "🩺", 960], ["OLD AGE", "🧓", 1360]].forEach(([n, e, x], i) => { const k = pop(lt, 0.3 + i * D / 4); card(x, 460, 330, 380, (i - 1) * 0.03); text(e, x, 420, 110, { k }); text(n, x, 580, 58, { k }); });
  text("FRIENDS =", W / 2, 150, 100);
};

// ---- FIRELIGHT ----
const nightCamp = (t, o = {}) => { campBg(t, "night", { rack: false }); fire(W / 2, 900, 1.1, t, 1); };
S.h1 = (lt, D, t) => {
  const k = ease(0, D, lt);
  const kind = k < 0.5 ? "dusk" : "night";
  campBg(t, kind, { rack: false }); fire(W / 2, 900, 1.1, t, 1);
  ctx.save(); ctx.globalAlpha = k * 0.4; ctx.fillStyle = "#0a0f25"; ctx.fillRect(-400, -400, W + 800, H + 800); ctx.restore();
  text("the best part begins", W / 2, 160, 90, { col: "#ffd27a", k: pop(lt, D * 0.4) });
};
S.h2 = (lt, D, t) => {
  shape(() => ctx.rect(-400, -400, W + 800, H + 800), "#efe3cb", 0);
  pp({ skin: SKIN.e, hair: "bun", hairCol: "#8a6a3a", outfit: "shirt", top: "#c9d6c0", pants: "#6b7a5a", female: true, pose: P("hold"), face: { mood: "think", look: [0.8, 0.4] } }, 420, 1000, 1.0);
  // reel-to-reel tape recorder
  shape(() => ctx.roundRect(780, 520, 760, 380, 20), "#8a7a6a", 6);
  for (const x of [960, 1360]) { ctx.save(); ctx.translate(x, 680); ctx.rotate(t * 2); circ(0, 0, 120, "#3a3a3a", 5); for (let i = 0; i < 3; i++) { ctx.rotate(2.09); circ(0, 60, 24, "#8a7a6a", 3); } ctx.restore(); }
  text("POLLY WIESSNER", 1160, 200, 84, { k: pop(lt, 0.3) }); text("recorded talk, day vs. night", 1160, 310, 60, { k: pop(lt, D * 0.4), col: "#8a3b1e" });
};
S.h4 = (lt, D, t) => {
  campBg(t, "day");
  pp({ ...KANO, pose: P("point"), face: { mood: "flat", talk: talk(t) } }, 520, 1000, 0.85);
  pp({ ...NOA, pose: P("hips"), face: { mood: "angry", look: [-1, 0] } }, 1400, 1000, 0.85, { dir: -1 });
  ["tracks?", "ripe plants?", "who isn't sharing?!"].forEach((s, i) => { const k = pop(lt, 0.2 + i * D / 3.5); if (k <= 0) return; card(560 + i * 400, 250 + (i % 2) * 90, 380, 130, (i - 1) * 0.04); text(s, 560 + i * 400, 250 + (i % 2) * 90, 54, { k }); });
  text("DAY TALK: business", W / 2, 520, 70, { col: "#6b4a2b" });
};
S.h5 = (lt, D, t) => {
  nightCamp(t);
  // pie chart 81 %
  ctx.save(); ctx.translate(W / 2, 400);
  const k = ease(0.1, D * 0.6, lt) * 0.81;
  circ(0, 0, 230, "#3b4562", 6);
  shape(() => { ctx.moveTo(0, 0); ctx.arc(0, 0, 230, -Math.PI / 2, -Math.PI / 2 + k * Math.PI * 2); ctx.closePath(); }, "#f2a73b", 6);
  ctx.restore();
  text(`${Math.round(k * 100)}%`, W / 2, 400, 150, { col: "#fff3d6", stroke: 14, strokeCol: INK });
  text("STORIES", W / 2, 720, 110, { col: "#ffd27a", k: pop(lt, D * 0.55), stroke: 12, strokeCol: INK });
};
S.h6 = (lt, D, t) => {
  nightCamp(t);
  [[ELDER, 520, "pointL"], [KID, 760], [MAYA, 1200], [KANO, 1430]].forEach(([o, x, pz], i) => pp({ ...o, sit: true, pose: i === 0 ? P("wave", t * 0.6) : {}, face: { mood: i === 0 ? "grin" : i === 3 ? "laugh" : "shock", talk: i === 0 ? talk(t) : 0, look: [i === 0 ? 1 : -1, -0.3] } }, x, 990, 0.85, { dir: i === 0 ? 1 : -1 }));
  // story bubble with animated images: world egg, hero vs. giant, laugh
  const seg = Math.min(2, Math.floor(lt / (D / 3)));
  ctx.save(); ctx.translate(W / 2, 330); blob([[-380, -170], [380, -170], [420, 120], [-60, 150], [-200, 230], [-160, 150], [-400, 120]], "rgba(255,243,214,0.95)", 6);
  if (seg === 0) { circ(-80, 0, 90, "#5b8fbf", 5); blob([[-130, -40], [-60, -60], [-30, 10], [-110, 40]], "#7c9a4b", 3); text("how the world began", 120, 110, 48); circ(150, -40, 40, "#ffe08a", 4); }
  if (seg === 1) { pp({ ...KANO, pose: P("throw"), hold: { R: "spear" }, face: { mood: "angry" } }, -160, 120, 0.4); blob([[60, 120], [80, -100], [200, -150], [300, -60], [300, 120]], "#7a8a6a", 5); circ(210, -80, 10, "#c0392b", 0); text("heroes of old", 0, -130, 48); }
  if (seg === 2) { text("😂", -120, 0, 140); text("jokes for hours", 140, 10, 56); }
  ctx.restore();
};
S.h7 = (lt, D, t) => {
  shape(() => ctx.rect(-400, -400, W + 800, H + 800), "#efe3cb", 0); line(W / 2, 40, W / 2, H - 40, 6);
  // left: scared & starving, mind empty; right: full, warm, mind full of stars
  shape(() => ctx.rect(-400, -400, W / 2 + 400, H + 800), "#5d6470", 0);
  pp({ ...AYOU, pose: P("sad"), face: { mood: "worry", sweat: 1 } }, 480, 1000, 0.95);
  text("STARVING + SCARED", 480, 140, 70, { col: "#fff3d6" });
  ctx.save(); ctx.translate(1440, 0); campBg(t, "night", { rack: false }); ctx.restore();
  ctx.save(); ctx.beginPath(); ctx.rect(W / 2, -400, W, H + 800); ctx.clip(); sky("night", t); land("night", t, { grass: 10, trees: false }); fire(1720, 960, 0.6, t, 1); ctx.restore();
  pp({ ...AYOU, sit: true, pose: { aL: [2.4, 1], aR: [-2.4, -1] }, face: { mood: "smile", look: [0, -1] } }, 1380, 980, 0.95);
  const k = pop(lt, D * 0.5);
  if (k > 0) { ctx.save(); ctx.translate(1380, 420); ctx.scale(k, k); blob([[-200, -110], [200, -110], [240, 60], [-240, 60]], "#fff3d6", 5); text("✨🌍👻🦸", 0, -20, 80); ctx.restore(); }
  text("FULL + WARM + SAFE", 1440, 140, 70, { col: "#ffd27a", k: pop(lt, D * 0.45) });
};
S.h9 = (lt, D, t) => {
  cam(lerp(1, 1.12, ease(0, D, lt)));
  nightCamp(t);
  [[ELDER, 520], [MAYA, 750], [KID, 1180], [KANO, 1410]].forEach(([o, x], i) => pp({ ...o, sit: true, face: { mood: "smile", look: [0, -1] } }, x, 1000, 0.8));
  // sparks rising become little constellation drawings
  const k = ease(D * 0.3, D, lt);
  ctx.save(); ctx.globalAlpha = k; const pts = [[700, 220], [820, 160], [940, 200], [1060, 140], [1180, 210], [1300, 170]];
  pts.forEach(([x, y], i) => { circ(x, y, 8, "#ffe9a8", 0); if (i) line(pts[i - 1][0], pts[i - 1][1], x, y, 3, "#ffe9a8"); }); ctx.restore();
  text("THE BIRTH OF CULTURE", W / 2, 330, 96, { col: "#ffd27a", k: pop(lt, D * 0.55), stroke: 12, strokeCol: INK });
};

// ---- TWO SLEEPS ----
S.i1 = (lt, D, t) => { nightCamp(t); [[MAYA, 700], [KANO, 1240]].forEach(([o, x]) => pp({ ...o, sit: true, face: { mood: "sleep" } }, x, 1000, 0.8)); text("z z z", 980, 560, 80, { col: "#9fb7e8", k: pop(lt, 0.2) }); };
S.i3 = (lt, D, t) => {
  // 24-h style timeline: sleep 1 (4 h) · awake 1 h · sleep 2
  shape(() => ctx.rect(-400, -400, W + 800, H + 800), "#1b2340", 0);
  const x0 = 260, x1 = 1660, y = 520, k = ease(0.1, D * 0.85, lt);
  shape(() => ctx.roundRect(x0, y - 50, x1 - x0, 100, 20), "#2e3b60", 5);
  const seg = [[0, 4, "#6b7fbf", "SLEEP 1"], [4, 5.2, "#f2a73b", "AWAKE"], [5.2, 9.2, "#6b7fbf", "SLEEP 2"]];
  seg.forEach(([a, b, c, n]) => { const xa = x0 + (x1 - x0) * a / 9.2, xb = x0 + (x1 - x0) * Math.min(b, k * 9.2) / 9.2; if (xb > xa) { shape(() => ctx.roundRect(xa, y - 50, xb - xa, 100, 20), c, 4); text(n, (xa + x0 + (x1 - x0) * b / 9.2) / 2, y - 110, 54, { col: "#fff3d6", k: pop(lt, a / 9.2 * D * 0.85 + 0.2) }); } });
  text("~4 hours", x0 + (x1 - x0) * 2 / 9.2, y + 110, 50, { col: "#9fb7e8" });
  text("~1 hour, calm", x0 + (x1 - x0) * 4.6 / 9.2, y + 110, 50, { col: "#ffd27a" });
  pp({ ...MAYA, sit: true, face: { mood: lt > D * 0.4 && lt < D * 0.7 ? "smile" : "sleep", look: [0, -1] } }, 960, 1010, 0.6);
};
S.i4 = (lt, D, t) => {
  shape(() => ctx.rect(-400, -400, W + 800, H + 800), "#e9dcc4", 0);
  card(560, 520, 700, 640, -0.04, "#efe0bd");
  ["...after my first sleep", "I rose, poked the fire,", "then slept again", "till morning..."].forEach((s, i) => textIn(s, 560, 320 + i * 90, 56, lt, 0.2 + i * 0.4, 30, { font: "Patrick Hand", col: "#5a3a22" }));
  text("old diaries", 560, 160, 64, { col: "#8a3b1e" });
  card(1380, 520, 640, 640, 0.03);
  text("1992 experiment", 1380, 270, 64, { col: "#8a3b1e", k: pop(lt, D * 0.45) });
  text("14 h of darkness", 1380, 380, 56, { k: pop(lt, D * 0.55) });
  text("→ same 2 sleeps", 1380, 480, 56, { k: pop(lt, D * 0.7), col: "#2e7d32" });
};
S.i5 = (lt, D, t) => {
  room({ night: true, winX: 1400 });
  bed(860, 760, () => lying(YOU, { mood: "worry", look: [-1, -0.3] }));
  nightstand(320, 770);
  ctx.save(); ctx.translate(320, 600); shape(() => ctx.roundRect(-110, -60, 220, 120, 14), "#222", 5); text("2:00", 0, 4, 86, { col: "#ff5a4a", font: "Patrick Hand" }); ctx.restore();
  if (lt > D * 0.55) { text("not broken...", 960, 200, 80, { col: "#fff3d6", k: pop(lt, D * 0.55) }); text("remembering", 960, 310, 100, { col: "#ffd27a", k: pop(lt, D * 0.75) }); }
};

// ---- THE TRAP ----
S.j2 = (lt, D, t) => {
  shape(() => ctx.rect(-400, -400, W + 800, H + 800), "#efe3cb", 0);
  const items = [["FOOD", "morning", "#e8b07a"], ["FRIENDS", "afternoon", "#9fc4e8"], ["STORIES", "night", "#3b4562"]];
  items.forEach(([n, s, c], i) => { const k = pop(lt, 0.2 + i * D / 5); const x = 420 + i * 540; card(x, 460, 440, 440, (i - 1) * 0.03, c); text(n, x, 430, 80, { k, col: i === 2 ? "#ffd27a" : INK }); text(s, x, 530, 56, { k, col: i === 2 ? "#fff3d6" : INK }); });
  text("300,000 years of this", W / 2, 880, 80, { k: pop(lt, D * 0.75), col: "#2e7d32" });
};
S.j3 = (lt, D, t) => {
  // a hand pushes a seed into the soil; ominous clock starts
  cam(lerp(1.3, 1, ease(0, D, lt)));
  sky("day", t); ground("dirt");
  const k = ease(0.2, D * 0.4, lt);
  ell(W / 2, 700, 16, 11, "#6b4a2b", 4);
  ctx.save(); ctx.translate(W / 2, lerp(380, 600, k)); limb([[60, -460], [10, -40]], 80, SKIN.b); limb([[-36, 10], [-40, 80]], 26, SKIN.b); limb([[0, 20], [0, 95]], 26, SKIN.b); limb([[36, 10], [40, 75]], 26, SKIN.b); ell(0, 0, 66, 54, SKIN.b, 6); limb([[-60, -10], [-80, 40]], 26, SKIN.b); ctx.restore();
  if (lt > D * 0.5) { ctx.save(); ctx.globalAlpha = ease(D * 0.5, D, lt) * 0.35; ctx.fillStyle = "#3a1010"; ctx.fillRect(-400, -400, W + 800, H + 800); ctx.restore(); text("10,000 YEARS AGO", W / 2, 200, 100, { k: pop(lt, D * 0.5), col: "#fff3d6", stroke: 12, strokeCol: INK }); }
};
S.j4 = (lt, D, t) => { const p = worldMap([42, 34, 26], { Iraq: "#d9c060", Syria: "#d9c060", Turkey: "#e6cf7a", Iran: "#efe2c2" }, {}); ctx.save(); ctx.globalAlpha = 0.85; const pts = [[32, 33], [36, 37], [42, 37.5], [47, 33], [48, 30], [44, 31], [38, 35]].map(([a, b]) => p(a, b)); blob(pts, "rgba(120,170,60,0.55)", 6); ctx.restore(); text("FERTILE CRESCENT", W / 2, 140, 100, { k: pop(lt, 0.3), stroke: 12 }); const [x, y] = p(44, 33); at(() => { wheat(0, 0, 1, t); wheat(30, 10, 0.9, t); }, x, y + 40, pop(lt, D * 0.5)); };
S.j5 = (lt, D, t) => {
  sky("day", t); ground("grass"); field(-100, 2000, 760, 6, t, ease(0, D * 0.6, lt), 0.8);
  pp({ ...FARMER, pose: P("cheer", t * 0.6), face: { mood: "grin" } }, 900, 1040, 0.85);
  text("MORE FOOD", 520, 220, 90, { k: pop(lt, 0.3), col: "#2e7d32" }); text("MORE CONTROL", 1400, 220, 90, { k: pop(lt, D * 0.5), col: "#2e7d32" });
};
S.j6 = (lt, D, t) => {
  // a cage/trap snaps shut over the farmer
  sky("day", t); ground("grass"); field(-100, 2000, 760, 6, t, 1, 0.8);
  const k = ease(D * 0.35, D * 0.5, lt);
  pp({ ...FARMER, pose: k > 0.9 ? P("shrug") : P("cheer", t * 0.6), face: { mood: k > 0.9 ? "shock" : "grin" } }, 960, 1040, 0.85);
  ctx.save(); ctx.translate(960, lerp(-700, 0, k)); for (let i = 0; i < 9; i++) line(640 + i * 80 - 960, 300, 640 + i * 80 - 960, 1080, 12, "#3a3a3a"); line(-340, 300, 340, 300, 16, "#3a3a3a"); ctx.restore();
  if (k > 0.95) text("SNAP!", 960, 180, 140, { col: "#c0392b", k: pop(lt, D * 0.5), stroke: 12 });
};
S.j7 = (lt, D, t) => {
  // the loop diagram, each node lighting up in turn, arrows spinning faster
  shape(() => ctx.rect(-400, -400, W + 800, H + 800), "#efe3cb", 0);
  const N = ["MORE FOOD", "MORE BABIES", "MORE PEOPLE", "MORE FIELDS", "MORE WORK"], cx = W / 2, cy = 560, R = 330;
  N.forEach((n, i) => { const a = -Math.PI / 2 + i / 5 * Math.PI * 2, x = cx + Math.cos(a) * R * 1.45, y = cy + Math.sin(a) * R; const on = lt > i * D / 6;
    const k = on ? pop(lt, i * D / 6) : 0.7; card(x, y, 380, 120, 0, on ? "#f6d58a" : "#f8f1e4"); text(n, x, y, 58, { k });
    const a2 = a + Math.PI * 2 / 5, x2 = cx + Math.cos(a2) * R * 1.45, y2 = cy + Math.sin(a2) * R; arrow(lerp(x, x2, 0.28), lerp(y, y2, 0.28), lerp(x, x2, 0.72), lerp(y, y2, 0.72), lt, (i + 0.6) * D / 6, "#c0392b", 6, 0.15); });
  ctx.save(); ctx.translate(cx, cy); ctx.rotate(lt * lt * 0.3); for (let i = 0; i < 3; i++) { ctx.rotate(2.09); arrow(-90, -30, 60, -80, 9, 0, "#8a3b1e", 6, 0.3); } ctx.restore();
};
S.j8 = (lt, D, t) => {
  // village too big: a one-way door locks behind the crowd
  sky("day", t); ground("grass");
  [[200, 0.8], [420, 0.9], [1500, 0.9], [1720, 0.8]].forEach(([x, s]) => house(x, 820, s));
  const r = rng(3); for (let i = 0; i < 26; i++) { const o = [FARMER, NOA, KANO, MAYA, KID][i % 5]; pp({ ...o, outfit: o === KID ? "hide" : "farmer", top: ["#9c8a6a", "#a07a5a", "#8a9a6a"][i % 3], face: { mood: "worry" } }, 560 + (i % 9) * 110 + r() * 20, 900 + Math.floor(i / 9) * 70, 0.42); }
  // padlock
  const k = pop(lt, D * 0.55); if (k > 0) { ctx.save(); ctx.translate(W / 2, 360); ctx.scale(k, k); shape(() => ctx.roundRect(-110, -60, 220, 170, 20), "#e7b93a", 6); ctx.beginPath(); ctx.arc(0, -60, 70, Math.PI, 0); ink(22); ctx.stroke(); ink(12, "#c9a02a"); ctx.stroke(); circ(0, 20, 16, INK, 0); ctx.restore(); }
  text("NO WAY BACK", W / 2, 150, 100, { k: pop(lt, D * 0.7), col: "#c0392b", stroke: 12 });
};
S.j9 = (lt, D, t) => {
  // quick montage: 5 chores cycling with seasons
  const jobs = ["PLOWING", "PLANTING", "WEEDING", "HARVESTING", "GUARDING"], i = Math.min(4, Math.floor(lt / (D / 5)));
  const kinds = ["dawn", "day", "noon", "dusk", "night"];
  sky(kinds[i], t); ground(i === 4 ? "dirt" : "grass"); if (i >= 1 && i <= 3) field(-100, 2000, 780, 5, t, [0.2, 0.6, 1][i - 1], 0.75);
  pp({ ...FARMER, pose: P(i === 4 ? "spear" : "work", t * 2), hold: { R: i === 4 ? "spear" : "hoe" }, face: { mood: "tired", sweat: 1 } }, 900, 1040, 0.9);
  text(jobs[i], W / 2, 180, 120, { k: pop(lt, i * D / 5), col: "#8a3b1e", stroke: 12 });
  text(`season ${1 + Math.floor(lt * 2)}... forever`, 1500, 980, 50, { col: "#fff3d6", stroke: 8, strokeCol: INK });
};
S.j10 = (lt, D, t) => { twoSkeletons(lt, t, { l1: "HUNTER", l2: "FARMER", hi: { 0: [-215, 14, 50] } }); ctx.save(); ctx.fillStyle = "rgba(40,20,10,0.35)"; ctx.fillRect(-400, -400, W / 2 + 400, H + 800); ctx.restore(); text("THE PRICE", 1440, 960, 120, { k: pop(lt, D * 0.5), col: "#c0392b", stroke: 12 }); };

// ---- THE DEAL ----
S.k1 = (lt, D, t) => { shape(() => ctx.rect(-400, -400, W + 800, H + 800), "#efe3cb", 0); const k = ease(0, D, lt); for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; line(W / 2 + Math.cos(a) * lerp(700, 260, k), 540 + Math.sin(a) * lerp(600, 220, k), W / 2 + Math.cos(a) * lerp(900, 360, k), 540 + Math.sin(a) * lerp(800, 320, k), 14, "#3a3a3a"); } pp({ ...FARMER, pose: P("sad"), face: { mood: "worry" } }, W / 2, 740, 0.7); };
S.k3 = (lt, D, t) => {
  // village → town → city skyline grows; soldiers / priest / tax collector march in
  sky("day", t); ground("grass");
  const g = ease(0, D * 0.6, lt);
  [[180, 0.7], [380, 0.8], [1560, 0.8], [1760, 0.7]].forEach(([x, s]) => house(x, 800, s));
  if (g > 0.3) [[620, 0.8], [1300, 0.9]].forEach(([x, s]) => tower(x, 800, s * (g - 0.3) / 0.7 + 0.01));
  if (g > 0.6) tower(W / 2, 800, 1.2 * (g - 0.6) / 0.4 + 0.01, "#d6c08a");
  const mx = lerp(-200, 900, ease(D * 0.5, D, lt));
  [["soldier", "#7a3a2a", "spear"], ["robe", "#e8e2d0", null], ["robe", "#5a4a7a", "basket"]].forEach(([o, c, h], i) => pp({ ...FARMER, outfit: o, top: c, pose: P("walk", lt + i * 0.3), hold: h ? { R: h } : {}, face: { mood: i === 2 ? "grin" : "flat" } }, mx - i * 200, 1040, 0.6));
  text(["POTTERS · WEAVERS · TOOLMAKERS", "TRADE → CITIES", "SOLDIERS · PRIESTS · TAX"][Math.min(2, Math.floor(lt / (D / 3)))], W / 2, 150, 86, { stroke: 10 });
};
S.k4 = (lt, D, t) => {
  // a clock with a price tag changes hands
  shape(() => ctx.rect(-400, -400, W + 800, H + 800), "#efe3cb", 0);
  pp({ ...FARMER, pose: { aL: [0.1, 0], aR: [-1.4, -0.2] }, face: { mood: "worry" } }, 520, 1000, 1.0);
  pp({ ...FARMER, outfit: "robe", top: "#5a4a7a", hair: "bun", pose: { aL: [1.4, 0.2], aR: [-0.1, 0] }, face: { mood: "grin", look: [-1, 0] } }, 1400, 1000, 1.0, { dir: -1 });
  const x = lerp(760, 1160, ease(D * 0.3, D * 0.8, lt)); clockFace(x, 520, 110, (lt * 0.2) % 1);
  ctx.save(); ctx.translate(x + 120, 420); ctx.rotate(0.3); shape(() => { ctx.moveTo(0, 0); ctx.lineTo(120, 0); ctx.lineTo(150, 30); ctx.lineTo(120, 60); ctx.lineTo(0, 60); ctx.closePath(); }, "#f6d58a", 4); text("SOLD", 60, 30, 40); ctx.restore();
  text("YOUR HOURS → SOMEONE ELSE", W / 2, 150, 90, { k: pop(lt, D * 0.4), col: "#8a3b1e", stroke: 10 });
};
S.k6 = (lt, D, t) => {
  // generations line: each figure hands a shrinking hourglass to the next
  shape(() => ctx.rect(-400, -400, W + 800, H + 800), "#efe3cb", 0);
  const gens = [[AYOU, "hide"], [KANO, "hide"], [FARMER, "farmer"], [FARMER, "robe"], [YOU, "hoodie"]];
  gens.forEach(([o, out], i) => { const k = pop(lt, i * D / 6); if (k <= 0) return; pp({ ...o, outfit: out, top: out === "robe" ? "#8a7a9a" : o.top, pose: P("hold"), face: { mood: i < 2 ? "smile" : "tired" } }, 260 + i * 350, 1000, 0.62 * k);
    const s = 1 - i * 0.17; ctx.save(); ctx.translate(260 + i * 350 + 50, 760); ctx.scale(s, s); poly([[-40, -60], [40, -60], [0, 0]], "#f2dcc2", 4); poly([[-40, 60], [40, 60], [0, 0]], "#e7b93a", 4); ctx.restore(); });
  text("one generation at a time", W / 2, 160, 90, { k: pop(lt, D * 0.3) });
  card(W / 2, 360, 620, 140, -0.02); text("THE DEAL  ✗ not signed", W / 2, 360, 64, { k: pop(lt, D * 0.75), col: "#c0392b" });
};
S.k7 = (lt, D, t) => {
  cam(lerp(1, 1.3, ease(0, D, lt)), -200, 60);
  room({ night: false, winX: 1400 }); nightstand(560, 770); alarm(560, 600, 1.2, t, 1, "6:30");
  if (lt > D * 0.4) { ctx.save(); ctx.translate(820, 360); ctx.rotate(-0.08); shape(() => ctx.roundRect(-30, -60, 460, 120, 10), "#fff", 5); text("PAYMENT #∞", 200, 0, 66, { col: "#c0392b", k: pop(lt, D * 0.4) }); ctx.restore(); }
};

// ---- YOU vs THEM ----
S.l1 = (lt, D, t) => {
  shape(() => ctx.rect(-400, -400, W + 800, H + 800), "#efe3cb", 0);
  const n = Math.round(90000 * ease(0.1, D * 0.8, lt));
  text(n.toLocaleString("en-US"), W / 2, 420, 240, { col: "#c0392b", stroke: 16 });
  text("HOURS AT WORK", W / 2, 640, 100);
  desk(1700, 900); pp({ ...YOU, pose: P("work", t * 2), face: { mood: "tired" } }, 1600, 1060, 0.55);
};
const vs = (lt, D, t, left, right, ltxt, rtxt) => {
  shape(() => ctx.rect(-400, -400, W / 2 + 400, H + 800), "#d9dde4", 0);
  ctx.save(); ctx.beginPath(); ctx.rect(W / 2, -400, W, H + 800); ctx.clip(); sky("day", t); land("day", t, { treeAt: [[1800, HZ, 0.7]], grass: 14 }); ctx.restore();
  line(W / 2, -10, W / 2, H + 10, 8);
  left(); right();
  text("YOU", 480, 110, 90, { col: "#3b4a6b" }); text("THEM", 1440, 110, 90, { col: "#8a3b1e" });
  text(ltxt, 480, 990, 60, { k: pop(lt, 0.2), stroke: 8 }); text(rtxt, 1440, 990, 60, { k: pop(lt, D * 0.5), stroke: 8 });
};
S.l2 = (lt, D, t) => vs(lt, D, t, () => { desk(480, 760); pp({ ...YOU, pose: P("tired"), face: { mood: "sleep" } }, 480, 920, 0.7); text("art? maybe sunday...", 480, 260, 54); },
  () => { pp({ ...MAYA, sit: true, pose: P("work", t), hold: { R: "shell" }, face: { mood: "smile" } }, 1440, 900, 0.8); }, "art after work", "art any afternoon");
S.l3 = (lt, D, t) => vs(lt, D, t, () => { pp({ ...YOU, outfit: "shirt", top: "#e8e8f0", pants: "#333", pose: P("hold"), hold: { R: "phone" }, face: { mood: "flat" } }, 380, 920, 0.7); card(640, 400, 300, 180, 0.05); text("Connect?", 640, 400, 54); },
  () => { pp({ ...KANO, sit: true, face: { mood: "laugh" } }, 1300, 920, 0.7); pp({ ...NOA, sit: true, face: { mood: "laugh" } }, 1580, 920, 0.7, { dir: -1 }); }, "networking", "friends = survival");
S.l4 = (lt, D, t) => vs(lt, D, t, () => { pp({ ...YOU, pose: P("hold"), face: { mood: "worry" } }, 480, 920, 0.7); const k = ease(0, D, lt); shape(() => ctx.rect(280, 600 - 300 * k, 120, 300 * k), "#e7b93a", 4); for (let i = 0; i < 4; i++) coin(340, 580 - i * 70 * k, 28); text("RETIRE AT 67", 480, 260, 60); },
  () => { pp({ ...MAYA, pose: P("cheer", t * 0.5), face: { mood: "laugh" } }, 1440, 920, 0.75); }, "saving for free time", "free time already");
S.l5 = (lt, D, t) => {
  sky("dawn", t); land("dawn", t, { treeAt: [[1700, HZ, 1]] });
  // finish line flag, Maya already standing on it
  line(1260, 1000, 1260, 520, 8); shape(() => ctx.rect(1260, 520, 220, 140), "#fff", 5); for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) if ((i + j) % 2) shape(() => ctx.rect(1260 + i * 55, 520 + j * 46.6, 55, 46.6), INK, 0);
  pp({ ...MAYA, pose: P("wave", t), face: { mood: "grin" } }, 1180, 1010, 0.95);
  pp({ ...YOU, pose: P("run", t * 1.6), face: { mood: "tired", sweat: 1 } }, lerp(80, 360, ease(0, D, lt)), 1010, 0.8);
  text("already there", 1180, 300, 90, { k: pop(lt, D * 0.4), col: "#2e7d32" });
};
S.l7 = (lt, D, t) => {
  cam(lerp(1.0, 1.1, ease(0, D, lt)));
  room({ night: false, winX: 1400 });
  bed(860, 760, () => lying(YOU, { mood: "smile", look: [-0.6, -0.6] }));
  nightstand(320, 770); alarm(320, 600, 1.0, t, 0, "6:29");
  const k = pop(lt, D * 0.45);
  if (k > 0) { ctx.save(); ctx.translate(1300, 300); ctx.scale(k, k); blob([[-300, -110], [300, -110], [340, 80], [-340, 80]], "#fff", 5); text("What do I feel like", 0, -30, 60); text("doing today?", 0, 40, 60); ctx.restore(); }
};
S.end = (lt, D, t) => {
  shape(() => ctx.rect(-400, -400, W + 800, H + 800), "#2a211c", 0);
  text("BEFORE JOBS EXISTED", W / 2, 300, 110, { col: "#ffd27a", k: pop(lt, 0.1) });
  // subscribe button
  const k = pop(lt, 0.8);
  if (k > 0) { ctx.save(); ctx.translate(W / 2, 600); ctx.scale(k, k); shape(() => ctx.roundRect(-300, -80, 600, 160, 30), "#d93a2f", 6); text("SUBSCRIBE", 0, 4, 96, { col: "#fff" }); ctx.restore(); }
  const c = ease(1.6, 2.2, lt); if (c > 0) { ctx.save(); ctx.translate(lerp(1500, W / 2 + 180, c), lerp(1000, 640, c)); poly([[0, 0], [0, 80], [20, 62], [36, 96], [48, 90], [32, 56], [58, 56]], "#fff", 5); ctx.restore(); }
  text("share it with a friend 🔥", W / 2, 860, 70, { col: "#fff3d6", k: pop(lt, 1.8) });
};

// ======================================================================================================
let FONTS_OK = false;
async function boot() {
  for (const [n, f] of [["Caveat Brush", "CaveatBrush-Regular.ttf"], ["Patrick Hand", "PatrickHand-Regular.ttf"]]) {
    const ff = new FontFace(n, `url(fonts/${f})`); await ff.load(); document.fonts.add(ff);
  }
  FONTS_OK = true;
  await loadMap(); await loadLines();
  window.ready = true;
}
const LEAD = 0.25; // cut to the next shot a beat before its line starts
window.render = (t) => {
  // find the shot whose line owns this time
  let k = KEYS[0];
  for (const key of KEYS) { if (!S[key]) continue; if (T[key].at - LEAD <= t) k = key; }
  const L = T[k], lt = t - L.at;
  begin();
  ctx.save();
  try { S[k](lt, L.dur, t); } catch (e) { console.error(k, e); }
  ctx.restore();
  // section tag
  const sec = Object.keys(SECT).find((s) => T[s] && t >= T[s].at - LEAD && t < T[s].at + 3);
  if (sec && !window.NOTEXT) { const kk = pop(t, T[sec].at - LEAD + 0.1); ctx.save(); ctx.translate(70, 70); ctx.scale(kk, kk); ctx.rotate(-0.03);
    shape(() => ctx.roundRect(0, -36, ctx.measureText ? 40 + SECT[sec].length * 30 : 400, 72, 10), "#fff3d6", 5); text(SECT[sec], 20, 2, 54, { align: "left", col: "#8a3b1e" }); ctx.restore(); }
  // fade in/out
  if (t < 0.4) { ctx.fillStyle = `rgba(0,0,0,${1 - t / 0.4})`; ctx.fillRect(0, 0, W, H); }
  if (t > window.DURATION - 0.8) { ctx.fillStyle = `rgba(0,0,0,${clamp((t - window.DURATION + 0.8) / 0.8)})`; ctx.fillRect(0, 0, W, H); }
  finish(t);
};
boot();
