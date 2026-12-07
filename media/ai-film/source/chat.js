// The chat on the phone screen (generic assistant UI, no brand): question bubble, then the answer typed one token at a time.
import { THREE, H } from "./kit/hd.js";
const SW = 540, SHh = 1124;
export const Q1 = "Why is the sky blue?";
export const A1 = "Because sunlight bounces off the tiny molecules in the air, and blue light bounces the most, so the whole sky glows blue.".split(" ");
export const Q2 = "How many r's are in strawberry?";
export const A2 = "There are 2 r's in strawberry.".split(" ");
const c = document.createElement("canvas"); c.width = SW * 2; c.height = SHh * 2; const g = c.getContext("2d");
export const chatTex = new THREE.CanvasTexture(c); chatTex.colorSpace = THREE.SRGBColorSpace; chatTex.anisotropy = 8;
function wrap(text, x, y, maxW, lh) { const words = text.split(" "); let line = "", yy = y, lines = [];
  for (const w of words) { const tl = line ? line + " " + w : w; if (g.measureText(tl).width > maxW && line) { lines.push(line); line = w; } else line = tl; }
  if (line) lines.push(line); return lines; }
function rr(x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
let last = "";
/** draw the chat: q = question, qn = letters typed so far (-1 = sent), words = answer words, an = how many shown, flag = red "not true" mark */
export function drawChat(q, qn, words, an, t, flag = 0) {
  const key = [q, qn, an, Math.floor(t * 2) % 2, flag.toFixed(2)].join("|"); if (key === last) return; last = key;
  const S = 2; g.setTransform(S, 0, 0, S, 0, 0);
  const bg = g.createLinearGradient(0, 0, 0, SHh); bg.addColorStop(0, "#0e1117"); bg.addColorStop(1, "#090b10"); g.fillStyle = bg; g.fillRect(0, 0, SW, SHh);
  // status bar + header
  g.fillStyle = "#e8edf3"; g.font = "600 22px M"; g.fillText("9:41", 34, 46); g.fillRect(SW - 74, 30, 40, 18); g.fillStyle = "#0e1117"; g.fillRect(SW - 71, 33, 30, 12); g.fillStyle = "#3dff8c"; g.fillRect(SW - 71, 33, 22, 12);
  g.fillStyle = "#1b2029"; g.fillRect(0, 74, SW, 1);
  const grd = g.createRadialGradient(SW / 2 - 70, 118, 2, SW / 2 - 70, 118, 22); grd.addColorStop(0, "#9fe8ff"); grd.addColorStop(1, "#3a6cff"); g.fillStyle = grd; g.beginPath(); g.arc(SW / 2 - 70, 118, 20, 0, 7); g.fill();
  g.fillStyle = "#f2f5f8"; g.font = "700 30px M"; g.fillText("Assistant", SW / 2 - 40, 129);
  g.fillStyle = "#1b2029"; g.fillRect(0, 168, SW, 1);
  let y = 230;
  const qs = qn < 0 ? q : q.slice(0, qn);
  if (qn < 0) {   // sent: right-aligned bubble
    g.font = "500 30px M"; const ls = wrap(qs, 0, 0, 330, 40); const w = Math.max(...ls.map((l) => g.measureText(l).width)) + 48, h = ls.length * 42 + 34;
    rr(SW - 30 - w, y, w, h, 26); g.fillStyle = "#2f6bff"; g.fill(); g.fillStyle = "#fff"; ls.forEach((l, i) => g.fillText(l, SW - 30 - w + 24, y + 50 + i * 42)); y += h + 40;
    if (an > 0 || words) {
      g.font = "500 31px M"; const txt = words.slice(0, Math.max(0, an)).join(" "); const ls2 = wrap(txt, 0, 0, SW - 90, 44);
      g.fillStyle = "#e9eef4"; ls2.forEach((l, i) => g.fillText(l, 40, y + 34 + i * 46));
      const lastL = ls2[ls2.length - 1] || ""; const cx = 40 + g.measureText(lastL).width + 8, cy = y + 34 + Math.max(0, ls2.length - 1) * 46;
      if (an < words.length && Math.floor(t * 2.4) % 2 === 0) { g.fillStyle = "#3dff8c"; g.beginPath(); g.arc(cx + 10, cy - 10, 10, 0, 7); g.fill(); }
      if (flag > 0) { g.globalAlpha = Math.min(1, flag); g.strokeStyle = "#ff3b4a"; g.lineWidth = 6; rr(24, y - 4, SW - 48, ls2.length * 46 + 26, 18); g.stroke();
        g.fillStyle = "#ff3b4a"; g.font = "800 30px M"; g.fillText("✗  Actually, there are 3.", 40, y + ls2.length * 46 + 70); g.globalAlpha = 1; }
    }
  }
  // input box at the bottom (typing the question)
  rr(24, SHh - 130, SW - 48, 84, 42); g.fillStyle = "#171b23"; g.fill(); g.strokeStyle = "#2a303b"; g.lineWidth = 2; g.stroke();
  g.font = "500 29px M"; g.fillStyle = qn < 0 || qn === 0 ? "#6b7480" : "#f2f5f8"; g.fillText(qn < 0 || qn === 0 ? "Ask anything" : qs, 56, SHh - 78);
  if (qn >= 0 && Math.floor(t * 2.4) % 2 === 0) { g.fillStyle = "#3dff8c"; g.fillRect(56 + (qn > 0 ? g.measureText(qs).width + 4 : 0), SHh - 104, 3, 36); }
  g.beginPath(); g.arc(SW - 72, SHh - 88, 28, 0, 7); g.fillStyle = qn > 0 ? "#2f6bff" : "#2a303b"; g.fill(); g.fillStyle = "#fff"; g.beginPath(); g.moveTo(SW - 72, SHh - 104); g.lineTo(SW - 84, SHh - 86); g.lineTo(SW - 60, SHh - 86); g.fill(); g.fillRect(SW - 75, SHh - 88, 6, 16);
  chatTex.needsUpdate = true;
}
/** a3: the chat dissolves into the numbers it really is (columns of values replace the letters, top to bottom) */
export function digitsOver(k, t) {
  const S = 2; g.setTransform(S, 0, 0, S, 0, 0); last = "";
  const rows = Math.floor(k * 60); g.font = "600 22px M";
  for (let r = 0; r < rows; r++) { const y = 190 + r * 15.5; g.fillStyle = `rgba(9,11,16,${Math.min(1, (rows - r) / 6)})`; g.fillRect(0, y - 14, SW, 16);
    for (let x = 18; x < SW - 60; x += 74) { const v = Math.sin(x * 12.9898 + r * 78.233 + Math.floor(t * 8) * 1.7) * 43758.5; const f = v - Math.floor(v);
      g.fillStyle = f > 0.5 ? "#6fe3ff" : "#3dff8c"; g.globalAlpha = 0.55 + 0.45 * f; g.fillText((f > 0.5 ? "" : "-") + (f * 0.999).toFixed(3), x, y); } }
  g.globalAlpha = 1; chatTex.needsUpdate = true;
}
