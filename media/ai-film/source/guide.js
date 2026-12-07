// Guide HUD (owner: "explanation visual hard to understand"): a 5-step pipeline bar + one big plain headline + one short
// sub-line per shot, in the top band. Viewers always know WHERE in the process we are and WHAT the picture shows.
import { H } from "./kit/hd.js";
const { at, end, clamp, smooth } = H;
const STEPS = ["TOKENS", "NUMBERS", "LAYERS", "ATTENTION", "NEXT WORD"];
// key → [stage (1-5, or a section name), headline, sub-line]
const G = {
  t1: [1, "Words → tokens", "your question is cut into small pieces"],
  t2: [2, "Token → numbers", "each piece becomes a long list of numbers"],
  t3: [2, "Numbers = a place", "an address on a map of meaning"],
  t4: [2, "Close = similar", "king ↔ queen · cat ↔ dog · sky ↔ blue"],
  n1: [3, "Into the layers", "the numbers flow through billions of dials"],
  n2: [3, "175 billion dials", "they're called weights"],
  n3: [3, "One dial, one job", ""],
  n4: [3, "Every word = 175 B steps", "all the dials run, for each new word"],
  at1: [4, "Words look at words", "each one checks which others matter"],
  at2: [4, "Context = meaning", "“river” tells “bank” what it means"],
  p1: [5, "A score for every word", "50,257 words · the tallest bar wins most often"],
  p2: [5, "Pick one · add it · repeat", "the new word goes back in, the whole thing runs again"],
  p3: [5, "One word at a time", "that's why the answer looks typed"],
  r1: ["HOW IT LEARNED", "Who set the dials?", ""],
  r2: ["HOW IT LEARNED", "Guess the next word", "over and over, on a mountain of text"],
  r3: ["HOW IT LEARNED", "Wrong? Nudge the dials", "the error flows back · every dial turns a tiny bit"],
  r4: ["HOW IT LEARNED", "Skills appear", "grammar · facts · reasoning, stored in the dials"],
  g1: ["THE CHIP", "The GPU", "a chip built for this kind of math"],
  g2: ["THE CHIP", "Few big cores vs thousands", "CPU: 8 cores · GPU: 16,896 cores"],
  g3: ["THE CHIP", "Tensor cores", "a whole grid of numbers in one step"],
  g4: ["THE CHIP", "80 billion transistors", "+ stacks of fast memory right beside it"],
  g5: ["THE CHIP", "Thousands of GPUs", "working together for weeks"],
  g6: ["IN YOUR PHONE", "The neural engine", "the AI part of your phone's chip"],
  w1: ["REMEMBER", "Likely ≠ true", "it picks a likely word, it doesn't look up facts"],
  w2: ["REMEMBER", "Sure ≠ correct", "always check what matters"],
};
const pills = STEPS.map((s, i) => `<div class="gp" id="gp${i}"><b>${i + 1}</b>${s}</div>`).join("");
H.hudEl("guide", `<style>
 .gp{display:flex;align-items:center;gap:8px;padding:9px 14px 9px 9px;border-radius:999px;font:700 23px/1 M;letter-spacing:.05em;color:rgba(255,255,255,.45);background:rgba(10,14,20,.55);border:2px solid rgba(255,255,255,.12);transition:none}
 .gp b{display:inline-grid;place-items:center;width:30px;height:30px;border-radius:50%;background:rgba(255,255,255,.12);color:#fff;font:800 17px/1 M}
 .gp.on{color:#fff;background:rgba(20,120,150,.55);border-color:#6fe3ff;box-shadow:0 0 22px rgba(111,227,255,.55)}
 .gp.on b{background:#6fe3ff;color:#06222b}
 .gp.done{color:rgba(160,255,200,.85);border-color:rgba(111,255,176,.35)} .gp.done b{background:#3fc98a;color:#06222b}
 #gArrow{position:absolute;height:3px;background:linear-gradient(90deg,transparent,#6fe3ff,transparent)}
</style>
<div style="display:flex;flex-direction:column;align-items:center;gap:18px;width:1040px">
 <div id="gPipe" style="display:flex;gap:9px;justify-content:center"></div>
 <div id="gSec" style="font:800 24px/1 M;letter-spacing:.28em;color:#ffcf6f;padding:10px 20px;border:2px solid rgba(255,207,111,.5);border-radius:999px;background:rgba(30,20,6,.5)"></div>
 <div id="gHead" style="font:850 72px/1.04 D;color:#fff;text-align:center;letter-spacing:-.01em;text-shadow:0 6px 30px rgba(0,0,0,.75),0 0 2px #000"></div>
 <div id="gSub" style="font:600 33px/1.25 D;color:#cfe9ff;text-align:center;text-shadow:0 4px 18px rgba(0,0,0,.85),0 0 2px #000;max-width:980px"></div>
</div>`, { left: "20px", top: "118px", width: "1040px" });
H.$("gPipe").innerHTML = pills;
let last = "";
export function guide(t) {
  const keys = Object.keys(G);
  let key = null;
  for (const k of keys) if (t >= at(k) - 0.15) key = k;
  if (!key || t > at("e1") - 0.3) return;
  const nx = keys[keys.indexOf(key) + 1], tEnd = nx ? at(nx) - 0.15 : at("e1") - 0.3;
  const kIn = smooth(clamp((t - (at(key) - 0.15)) / 0.3)), kOut = smooth(clamp((tEnd - t) / 0.25));
  const [st, head, sub] = G[key];
  if (key !== last) {
    last = key;
    H.$("gHead").innerHTML = head; H.$("gSub").textContent = sub;
    const num = typeof st === "number";
    H.$("gPipe").style.display = num ? "flex" : "none"; H.$("gSec").style.display = num ? "none" : "block";
    if (!num) H.$("gSec").textContent = st;
    STEPS.forEach((_, i) => { H.$(`gp${i}`).className = "gp" + (num && i + 1 === st ? " on" : num && i + 1 < st ? " done" : ""); });
  }
  // the pipeline + section chip stay steady across a section; only headline + sub-line swap per line
  const sameSec = (k) => k && G[k] && G[k][0] === G[key][0];
  const prev = keys[keys.indexOf(key) - 1];
  const pk = (sameSec(prev) ? 1 : kIn) * (sameSec(nx) ? 1 : kOut);
  H.hudShow("guide", Math.max(0.001, pk));
  const hk = Math.min(kIn, kOut);
  H.$("gHead").style.opacity = hk; H.$("gSub").style.opacity = hk * smooth(clamp((t - at(key) - 0.1) / 0.35));
  H.$("gHead").style.transform = `translateY(${(1 - kIn) * 18}px) scale(${1.06 - 0.06 * kIn})`;
}
