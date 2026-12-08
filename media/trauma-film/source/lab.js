import { W, H, setup, begin, finish, ctx, at } from "./lib.js";
import { hen, kingFront, kingSide, kingHand, noble, guard, feather, kernel } from "./cast.js";
setup(1); const n = +(new URLSearchParams(location.search).get("n") || 1);
const L = {
  1: () => { at(() => hen({}), 300, 600, 1.2); at(() => hen({ plucked: 0.5 }), 780, 600, 1.2); at(() => hen({ plucked: 1, eye: "wide", shake: 1, t: 1 }), 300, 1100, 1.2); at(() => hen({ pose: "walk", t: 0.3, plucked: 1 }), 780, 1100, 1.2); at(() => hen({ pose: "peck", plucked: 1 }), 300, 1600, 1.2); at(() => hen({ open: 1, flap: 1, t: 0.2 }), 780, 1600, 1.2); },
  2: () => { at(() => kingFront({ mood: "smirk" }), 540, 1700, 1.6); },
  3: () => { at(() => kingSide({ walk: 1, t: 0.2 }), 400, 1700, 1.5); at(() => noble({ v: 0, mood: "shock" }), 850, 1000, 1); at(() => noble({ v: 2, mood: "fear" }), 850, 1700, 1); },
  4: () => { at(() => kingHand({ pose: "grip" }), 270, 700, 1); at(() => kingHand({ pose: "pinch" }), 800, 700, 1); at(() => kingHand({ pose: "open" }), 270, 1400, 1); at(() => kingHand({ pose: "drop" }), 800, 1400, 1); for (let i = 0; i < 5; i++) { feather(200 + i * 150, 1750, i, 1.3); kernel(200 + i * 150, 1850, 2, i, 1); } },
  5: () => { for (let v = 0; v < 6; v++) at(() => noble({ v, mood: ["calm", "shock", "fear"][v % 3] }), 120 + (v % 3) * 420, 900 + Math.floor(v / 3) * 800, 1.2); at(() => noble({ v: 4, adviser: 1 }), 960, 1800, 0.8); at(() => guard({}), 80, 1800, 0.8); },
};
begin(); L[n](); finish(0, false); window.ready = true;
