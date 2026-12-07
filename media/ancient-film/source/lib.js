// Ancient-day film — 2D "ink on warm paper" engine (our own look). Everything is drawn as clean vector paths on an
// offscreen canvas, then the whole frame gets a hand-drawn line boil (SVG turbulence displacement, 3 variants at 8 fps),
// a paper-grain multiply and a soft vignette. Deterministic: every random value comes from a seeded RNG, so the farm can
// render shards out of order.
export const W = 1920, H = 1080;
export const INK = "#2a211c";
export const PAPER = "#f3e9d6";

// ---------- seeded random ----------
export function rng(seed) {
  let s = (seed * 2654435761) >>> 0 || 1;
  return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
}
export const hash = (n) => { const r = rng(n * 7919 + 13); r(); return r(); };

// ---------- easing ----------
export const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const lerp = (a, b, k) => a + (b - a) * k;
export const sm = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
export const ease = (a, b, t) => sm((t - a) / (b - a));
export const back = (x) => { x = clamp(x); const c = 1.9; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };
export const pop = (t, at, d = 0.35) => back((t - at) / d);
export const wave = (t, f = 1, ph = 0) => Math.sin((t * f + ph) * Math.PI * 2);

// ---------- canvas ----------
export let ctx, scene, out, RS = 1;
export function setup(rs) {
  RS = rs;
  out = document.createElement("canvas"); out.width = Math.round(W * rs); out.height = Math.round(H * rs);
  out.style.cssText = "position:fixed;left:0;top:0;width:100vw;height:100vh";
  document.body.appendChild(out);
  scene = document.createElement("canvas"); scene.width = out.width; scene.height = out.height;
  ctx = scene.getContext("2d");
  // line-boil filters
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("width", "0"); svg.setAttribute("height", "0"); svg.style.position = "absolute";
  svg.innerHTML = [0, 1, 2].map((i) => `<filter id="boil${i}" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="${0.018 / rs}" numOctaves="2" seed="${i * 17 + 3}"/><feDisplacementMap in="SourceGraphic" scale="${3.2 * rs}" xChannelSelector="R" yChannelSelector="G"/></filter>`).join("");
  document.body.appendChild(svg);
  makePaper();
}

// paper grain (multiply) + fibres, built once
let paperC;
function makePaper() {
  paperC = document.createElement("canvas"); paperC.width = out.width; paperC.height = out.height;
  const g = paperC.getContext("2d"), r = rng(5), w = paperC.width, h = paperC.height;
  const img = g.createImageData(w, h), d = img.data;
  for (let i = 0; i < d.length; i += 4) { const v = 235 + r() * 20; d[i] = v; d[i + 1] = v - 2; d[i + 2] = v - 8; d[i + 3] = 255; }
  g.putImageData(img, 0, 0);
  g.globalAlpha = 0.06; g.strokeStyle = "#8a6d4a"; g.lineWidth = 1 * RS;
  for (let i = 0; i < 900; i++) { const x = r() * w, y = r() * h, a = r() * 6.28, l = (8 + r() * 30) * RS; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); }
  g.globalAlpha = 1;
  const v = g.createRadialGradient(w / 2, h / 2, h * 0.35, w / 2, h / 2, h * 0.95);
  v.addColorStop(0, "rgba(255,255,255,0)"); v.addColorStop(1, "rgba(120,90,60,0.35)");
  g.fillStyle = v; g.fillRect(0, 0, w, h);
}

export function begin() {
  ctx.setTransform(RS, 0, 0, RS, 0, 0);
  ctx.fillStyle = PAPER; ctx.fillRect(0, 0, W, H);
  ctx.lineJoin = "round"; ctx.lineCap = "round";
}
export function finish(t, boil = true) {
  const o = out.getContext("2d");
  o.setTransform(1, 0, 0, 1, 0, 0);
  o.filter = boil ? `url(#boil${Math.floor(t * 8) % 3})` : "none";
  o.drawImage(scene, 0, 0);
  o.filter = "none";
  o.globalCompositeOperation = "multiply"; o.drawImage(paperC, 0, 0); o.globalCompositeOperation = "source-over";
}

// ---------- camera ----------
export function cam(z = 1, x = 0, y = 0, rot = 0) {
  ctx.translate(W / 2, H / 2); ctx.rotate(rot); ctx.scale(z, z); ctx.translate(-W / 2 + x, -H / 2 + y);
}

// ---------- ink helpers ----------
export function ink(w = 5, col = INK) { ctx.lineWidth = w; ctx.strokeStyle = col; }
export function shape(path, fill, w = 5, col = INK) {
  ctx.beginPath(); path(); if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (w) { ink(w, col); ctx.stroke(); }
}
export function ell(x, y, rx, ry, fill, w = 5, rot = 0) { shape(() => ctx.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2), fill, w); }
export function circ(x, y, r, fill, w = 5) { ell(x, y, r, r, fill, w); }
export function line(x1, y1, x2, y2, w = 5, col = INK) { ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ink(w, col); ctx.stroke(); }
export function poly(pts, fill, w = 5, closed = true) {
  shape(() => { ctx.moveTo(pts[0][0], pts[0][1]); for (const p of pts.slice(1)) ctx.lineTo(p[0], p[1]); if (closed) ctx.closePath(); }, fill, w);
}
// smooth closed blob through points (Catmull-Rom → bezier)
export function blobPath(pts, closed = true) {
  const n = pts.length, P = (i) => pts[(i + n) % n];
  ctx.moveTo(P(0)[0], P(0)[1]);
  const m = closed ? n : n - 1;
  for (let i = 0; i < m; i++) {
    const p0 = closed ? P(i - 1) : pts[Math.max(0, i - 1)], p1 = P(i), p2 = closed ? P(i + 1) : pts[Math.min(n - 1, i + 1)], p3 = closed ? P(i + 2) : pts[Math.min(n - 1, i + 2)];
    ctx.bezierCurveTo(p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6, p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6, p2[0], p2[1]);
  }
  if (closed) ctx.closePath();
}
export function blob(pts, fill, w = 5) { shape(() => blobPath(pts), fill, w); }
export function curve(pts, w = 5, col = INK) { ctx.beginPath(); blobPath(pts, false); ink(w, col); ctx.stroke(); }
// soft shading: a darker gradient clipped to the last path
export function shade(path, col = "rgba(60,30,10,0.18)", dir = [0, 1], from = 0.35) {
  ctx.save(); ctx.beginPath(); path(); ctx.clip();
  const b = 600, g = ctx.createLinearGradient(0, 0, dir[0] * b, dir[1] * b);
  ctx.restore();
}
// rubber-hose limb: ink outline + fill stroke
export function limb(pts, wdt, fill) {
  ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
  if (pts.length === 3) ctx.quadraticCurveTo(pts[1][0], pts[1][1], pts[2][0], pts[2][1]); else for (const p of pts.slice(1)) ctx.lineTo(p[0], p[1]);
  ctx.lineWidth = wdt + 10; ctx.strokeStyle = INK; ctx.stroke();
  ctx.lineWidth = wdt; ctx.strokeStyle = fill; ctx.stroke();
}

// ---------- lettering ----------
export function text(s, x, y, size = 64, opts = {}) {
  if (window.NOTEXT) return;
  const { col = INK, align = "center", font = "Caveat Brush", rot = 0, k = 1, stroke = 0, strokeCol = PAPER, alpha = 1, base = "middle" } = opts;
  if (k <= 0.001 || alpha <= 0) return;
  ctx.save(); ctx.globalAlpha *= alpha; ctx.translate(x, y); ctx.rotate(rot); ctx.scale(k, k);
  ctx.font = `${size}px "${font}"`; ctx.textAlign = align; ctx.textBaseline = base;
  if (stroke) { ctx.lineWidth = stroke; ctx.strokeStyle = strokeCol; ctx.strokeText(s, 0, 0); }
  ctx.fillStyle = col; ctx.fillText(s, 0, 0);
  ctx.restore();
}
// typewriter-ish reveal by characters
export function textIn(s, x, y, size, t, at, cps = 28, opts = {}) {
  const n = Math.floor(clamp((t - at) * cps, 0, s.length));
  if (n <= 0) return;
  const full = s; ctx.save(); ctx.font = `${size}px "${opts.font || "Caveat Brush"}"`;
  const wFull = ctx.measureText(full).width; ctx.restore();
  const a = opts.align || "center", x0 = a === "center" ? x - wFull / 2 : a === "right" ? x - wFull : x;
  text(s.slice(0, n), x0, y, size, { ...opts, align: "left" });
}
// hand-drawn label with leader line
export function label(s, x, y, tx, ty, t, at, size = 46) {
  const k = clamp((t - at) / 0.4);
  if (k <= 0) return;
  ctx.save(); ctx.setLineDash([]); ink(4);
  ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(lerp(tx, x, k), lerp(ty, y, k)); ctx.stroke(); ctx.restore();
  circ(tx, ty, 6, INK, 0);
  text(s, x, y - size * 0.55, size, { k: pop(t, at + 0.15) });
}
// circled / underlined emphasis
export function scribbleCircle(x, y, rx, ry, t, at, col = "#c0392b", d = 0.5) {
  const k = clamp((t - at) / d); if (k <= 0) return;
  ctx.beginPath(); ctx.ellipse(x, y, rx, ry, -0.08, -1.2, -1.2 + Math.PI * 2.15 * k); ink(7, col); ctx.stroke();
}
export function strike(x1, y1, x2, y2, t, at, col = "#c0392b") {
  const k = clamp((t - at) / 0.3); if (k <= 0) return;
  line(x1, y1, lerp(x1, x2, k), lerp(y1, y2, k), 10, col);
}
export function arrow(x1, y1, x2, y2, t = 9, at = 0, col = INK, w = 6, bend = 0) {
  const k = clamp((t - at) / 0.4); if (k <= 0) return;
  const mx = (x1 + x2) / 2 - (y2 - y1) * bend, my = (y1 + y2) / 2 + (x2 - x1) * bend;
  const q = (u) => [(1 - u) * (1 - u) * x1 + 2 * (1 - u) * u * mx + u * u * x2, (1 - u) * (1 - u) * y1 + 2 * (1 - u) * u * my + u * u * y2];
  ctx.beginPath(); for (let i = 0; i <= 24; i++) { const p = q(i / 24 * k); i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]); }
  ink(w, col); ctx.stroke();
  if (k > 0.95) { const a = q(0.92), b = q(1), an = Math.atan2(b[1] - a[1], b[0] - a[0]);
    ctx.beginPath(); ctx.moveTo(b[0] - Math.cos(an - 0.5) * 24, b[1] - Math.sin(an - 0.5) * 24); ctx.lineTo(b[0], b[1]); ctx.lineTo(b[0] - Math.cos(an + 0.5) * 24, b[1] - Math.sin(an + 0.5) * 24); ink(w, col); ctx.stroke(); }
}
// a paper card (white sheet with soft shadow)
export function card(x, y, w, h, rot = 0, fill = "#fbf6ec") {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
  ctx.fillStyle = "rgba(60,40,20,0.18)"; ctx.fillRect(-w / 2 + 10, -h / 2 + 14, w, h);
  shape(() => ctx.rect(-w / 2, -h / 2, w, h), fill, 4);
  ctx.restore();
}
export function at(fn, x, y, s = 1, r = 0) { ctx.save(); ctx.translate(x, y); ctx.rotate(r); ctx.scale(s, s); fn(); ctx.restore(); }
