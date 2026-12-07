// ACT T — your sentence becomes tokens (t1), each token a long list of numbers (t2), an address on a map of meaning (t3–t4).
// Token ids are the real GPT-2/GPT-3 tokenizer ids for "Why is the sky blue?". GPT-3's list is 12,288 numbers long.
import { THREE, H } from "./kit/hd.js";
import { G, R } from "./common.js";
import { studioAt, label3d, face, tile, fmt } from "./ui.js";
const { V, clamp, ease, smooth, out, lerp, win, prog, look, hudEl, hudShow } = H;
const O = V(200, 0, 0); const T = G("T"); T.position.copy(O);
const WORDS = [["Why", 5195], [" is", 318], [" the", 262], [" sky", 6766], [" blue", 4171], ["?", 30]];
const COLS = ["#7fd3ff", "#ffb347", "#c49bff", "#6fffb0", "#5aa9ff", "#ff8fa3"];
const tiles = WORDS.map(([w, id], i) => { const tl = tile(w.trim(), COLS[i]); T.add(tl); const idl = label3d("#" + id, 0.16, { color: "#9aa6b2" }); tl.add(idl); idl.position.set(0, -0.58, 0); tl.userData.id = idl; return tl; });
// layout: centred row; widths from the text
const gapX = 0.16, ROWY = [0.55, -0.55]; const rowOf = (i) => (i < 3 ? 0 : 1);
const home = [], homeY = []; for (const r of [0, 1]) { const ids = [0, 1, 2, 3, 4, 5].filter((i) => rowOf(i) === r); const tw = ids.reduce((s, i) => s + tiles[i].userData.w, 0) + gapX * (ids.length - 1); let x = -tw / 2; for (const i of ids) { home[i] = x + tiles[i].userData.w / 2; homeY[i] = ROWY[r]; x += tiles[i].userData.w + gapX; } }
const totalW = Math.max(...home.map((h, i) => Math.abs(h) + tiles[i].userData.w / 2)) * 2;
// the uncut sentence: two slabs (one per row) that the laser cuts
const slab = tile("Why is the", "#e8f1ff"); T.add(slab); const slab2 = tile("sky blue?", "#e8f1ff"); T.add(slab2);
const laser = new THREE.Mesh(new THREE.PlaneGeometry(0.02, 1.6), H.glow(0xff3355, 6)); T.add(laser);
const sparks = new THREE.Points(new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(new Float32Array(300 * 3), 3)), new THREE.PointsMaterial({ color: new THREE.Color(0xffa070).multiplyScalar(3), size: 0.025, transparent: true, toneMapped: false })); T.add(sparks);

// ---------------------------------------------------------------- t2: every token unrolls into a column of numbers
const NC = 64, cellG = new THREE.BoxGeometry(0.5, 0.055, 0.05);
const colsM = new THREE.InstancedMesh(cellG, new THREE.MeshBasicMaterial({ toneMapped: false }), NC * WORDS.length); colsM.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(NC * WORDS.length * 3), 3); T.add(colsM);
const vals = []; { const r = R(12); for (let i = 0; i < NC * WORDS.length; i++) vals.push((r() * 2 - 1) * (r() < 0.1 ? 1 : 0.5)); }
const numL = WORDS.map((_, i) => Array.from({ length: 6 }, (_, k) => { const l = label3d((vals[i * NC + k] >= 0 ? "+" : "−") + Math.abs(vals[i * NC + k]).toFixed(3), 0.075, { color: "#dfe8f2" }); T.add(l); return l; }));
const dummy = new THREE.Object3D(), col = new THREE.Color();
const valColor = (v) => v >= 0 ? col.setRGB(0.25 + v * 1.4, 0.55 + v * 1.0, 1.0 + v * 0.6) : col.setRGB(1.0 - v * 0.6, 0.45 - v * 0.6, 0.3);

// ---------------------------------------------------------------- t3–t4: the map of meaning (a star field of words)
const N = 9000, rnd = R(5);
const CL = { royal: [V(-2.2, 1.1, -1.0), ["king", "queen", "prince", "princess", "crown", "throne"]], pets: [V(2.3, -0.9, 0.4), ["cat", "dog", "kitten", "puppy", "pet", "paws"]],
  sky: [V(0.2, 1.9, 1.3), ["sky", "cloud", "blue", "rain", "sun", "air"]], food: [V(-1.6, -1.6, 1.6), ["pizza", "bread", "apple", "cheese"]], tech: [V(1.7, 0.9, -2.0), ["chip", "phone", "code", "AI"]] };
const pos = new Float32Array(N * 3), pcol = new Float32Array(N * 3), keys = Object.keys(CL);
for (let i = 0; i < N; i++) {
  const inC = rnd() < 0.55, c = CL[keys[Math.floor(rnd() * keys.length)]][0];
  const r = inC ? 0.25 + Math.pow(rnd(), 1.6) * 1.0 : 1 + Math.pow(rnd(), 0.6) * 4.5, th = rnd() * Math.PI * 2, ph = Math.acos(2 * rnd() - 1);
  const p = (inC ? c : V(0, 0, 0)).clone().add(V(Math.sin(ph) * Math.cos(th), Math.cos(ph) * 0.7, Math.sin(ph) * Math.sin(th)).multiplyScalar(r));
  pos.set([p.x, p.y, p.z], i * 3); const k = 0.4 + rnd() * 0.8, hue = 0.55 + (p.x + 5) / 30 + rnd() * 0.08; col.setHSL(hue % 1, 0.6, 0.55).multiplyScalar(k); pcol.set([col.r, col.g, col.b], i * 3);
}
const starTex = H.canvasTex(64, 64, (g, w, h) => { const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(0.25, "rgba(255,255,255,0.6)"); gr.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
const stars = new THREE.Points(new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(pos, 3)).setAttribute("color", new THREE.BufferAttribute(pcol, 3)),
  new THREE.PointsMaterial({ size: 0.06, map: starTex, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
const MAP = new THREE.Group(); T.add(MAP); MAP.add(stars);
const wordL = {}; const rr = R(9);
for (const k of keys) { const [c, ws] = CL[k]; ws.forEach((w, i) => { const a = (i / ws.length) * Math.PI * 2 + rr(), p = c.clone().add(V(Math.cos(a) * 0.45, Math.sin(a) * 0.32, (rr() - 0.5) * 0.4));
  const l = label3d(w, 0.16, { color: "#f2f6ff", bg: "rgba(10,14,22,0.55)" }); l.position.copy(p); MAP.add(l);
  const dot = new THREE.Mesh(new THREE.SphereGeometry(0.03, 16, 12), H.glow(0xbfe4ff, 3)); dot.position.copy(p).add(V(0, -0.12, 0)); MAP.add(dot); wordL[w] = { l, dot, p: dot.position }; }); }
const link = (a, b, c) => { const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.LineCurve3(wordL[a].p, wordL[b].p), 2, 0.008, 6), H.glow(c, 3)); m.material.transparent = true; MAP.add(m); return m; };
const L1 = link("king", "queen", 0xffd27a), L2 = link("cat", "dog", 0x7affc4), L3 = link("sky", "blue", 0x8fc8ff);
const sky = tile("sky", COLS[3]); T.add(sky);

hudEl("dims", `<div style="text-align:center"><div id="dimN" style="font:800 96px/1 D;color:#fff;text-shadow:0 6px 30px rgba(0,0,0,.6)">12,288</div><div style="font:700 30px/1.4 M;color:#6fffb0;letter-spacing:.2em;margin-top:8px">NUMBERS PER TOKEN</div><div style="font:600 24px/1.4 M;color:#9aa6b2;letter-spacing:.06em">in GPT-3</div></div>`, { left: "0px", right: "0px", top: "1440px" });

const W = (v) => v.clone().add(O);
function base() { T.visible = true; studioAt(O); for (const c of T.children) c.visible = false; }
/** t1: the sentence slab, a laser cuts it into tokens, tiles drift apart and show their ids */
function cut(t, ta, tb) {
  base(); const k = prog(t, ta, tb);
  const cutT = prog(t, ta + 0.5, ta + 2.2);                          // laser sweeps left → right
  const lx = lerp(-totalW / 2 - 0.2, totalW / 2 + 0.2, cutT);
  slab.visible = slab2.visible = cutT < 0.02; slab.position.set(0, ROWY[0], 0); slab2.position.set(0, ROWY[1], 0);
  laser.visible = cutT > 0 && cutT < 1; laser.position.set(lx, 0, 0.13); laser.scale.y = 1.8;
  const sp = sparks.geometry.attributes.position, r = R(Math.floor(t * 30)); sparks.visible = laser.visible;
  for (let i = 0; i < 300; i++) { const a = r() * 6.28, s = r() * 0.5; sp.setXYZ(i, lx + Math.cos(a) * s * 0.5, ROWY[i % 2] + (r() - 0.5) * 0.6 + Math.sin(a) * s * 0.3, 0.13 + r() * 0.3); } sp.needsUpdate = true;
  tiles.forEach((tl, i) => { tl.scale.setScalar(1); tl.visible = !slab.visible; const done = clamp((lx - home[i]) / 0.4); const sep = smooth(prog(t, ta + 0.6 + i * 0.28, ta + 1.6 + i * 0.28));
    tl.position.set(home[i] * lerp(1, 1.15, sep), homeY[i] * lerp(1, 1.12, sep) + Math.sin(t * 1.3 + i) * 0.03 * sep, sep * 0.1); tl.rotation.set(Math.sin(t * 0.9 + i) * 0.06 * sep, Math.sin(t * 0.7 + i * 2) * 0.12 * sep, 0);
    tl.userData.id.visible = sep > 0.5; tl.userData.id.material.opacity = smooth(prog(sep, 0.5, 1)); tl.userData.edge.material.opacity = 0.3 + 0.6 * done; });
  look(W(V(lerp(0.4, 0, k), lerp(0.3, 0.1, k), lerp(13.6, 14.6, k))), W(V(0, 0.0, 0)), 34);
}
/** t2: each tile turns and unrolls its column of numbers downward */
function numbers(t, ta, tb) {
  base(); const k = prog(t, ta, tb);
  const CX = (i) => (i - 2.5) * 0.78;
  tiles.forEach((tl, i) => { tl.visible = true; tl.position.set(CX(i), 1.25, 0); tl.rotation.set(0, 0, 0); tl.scale.setScalar(0.62); tl.userData.id.visible = false; });
  colsM.visible = true; let n = 0;
  for (let i = 0; i < WORDS.length; i++) { const un = ease(prog(t, ta + 0.2 + i * 0.12, ta + 1.6 + i * 0.12));
    for (let j = 0; j < NC; j++, n++) { const y = 0.82 - j * 0.07, shown = clamp((un * NC - j) / 3);
      dummy.position.set(CX(i), y, 0); dummy.scale.set(lerp(0.2, 1, shown) * 1.15, shown, 1); dummy.updateMatrix(); colsM.setMatrixAt(n, dummy.matrix);
      const v = vals[n] + 0.25 * Math.sin(t * 2 + j * 0.7 + i) * (j % 5 === 0); colsM.setColorAt(n, valColor(v).multiplyScalar(0.22 + 0.3 * shown)); } }
  colsM.instanceMatrix.needsUpdate = true; colsM.instanceColor.needsUpdate = true;
  numL.forEach((ls, i) => ls.forEach((l, j) => { l.visible = k > 0.25; l.position.set(CX(i), 0.82 - j * 0.07, 0.03); l.scale.multiplyScalar(1); l.material.opacity = smooth(prog(t, ta + 1 + i * 0.1, ta + 1.6 + i * 0.1)); }));
  const cp = V(lerp(0.0, 0.5, ease(k)), lerp(1.2, 0.2, ease(k)), lerp(15.0, 16.0, ease(k)));
  look(W(cp), W(V(lerp(0, 0.1, k), lerp(1.0, -0.9, ease(k)), 0)), 34);
  hudShow("dims", win(t, ta + 1.0, tb, 0.4, 0.3)); H.$("dimN").textContent = fmt(Math.min(12288, 12288 * Math.pow(prog(t, ta + 1.0, ta + 2.6), 0.6)));
}
/** t3–t4: the "sky" token flies into the map of meaning; neighbourhoods light up (king–queen, cat–dog) */
function meaning(t, ta, tb, phase) {
  base(); MAP.visible = true; stars.visible = true; MAP.rotation.y = t * 0.03;
  for (const w in wordL) { wordL[w].l.visible = wordL[w].dot.visible = true; face(wordL[w].l); }
  const k = prog(t, ta, tb);
  [L1, L2, L3].forEach((l) => (l.visible = false));
  if (phase === "in") {     // t3: the token flies in from the camera to its address next to "cloud"
    sky.visible = true; const f = ease(prog(t, ta + 0.2, ta + 2.2)); MAP.updateMatrixWorld();
    const dst = MAP.localToWorld(wordL["sky"].p.clone()).sub(O), src = V(0, 0, 4.5);
    sky.position.copy(src.clone().lerp(dst, f)); sky.scale.setScalar(lerp(1, 0.08, f)); sky.visible = f < 0.98; face(sky);
    const r = lerp(9.5, 6.5, ease(k)), a = 0.3 + k * 0.4; look(W(V(Math.sin(a) * r, lerp(1.6, 1.0, k) + 0.5, Math.cos(a) * r)), W(V(0, 0.8, 0)), 40);
    L3.visible = f > 0.95; L3.material.opacity = smooth(prog(t, ta + 2.2, ta + 2.8));
  } else {                  // t4: fly past the royal cluster, then the pets
    const s = smooth(prog(t, ta + (tb - ta) * 0.5, ta + (tb - ta) * 0.5 + 0.7));
    MAP.updateMatrixWorld(); const pr = MAP.localToWorld(CL.royal[0].clone()).sub(O), pp = MAP.localToWorld(CL.pets[0].clone()).sub(O);
    const tg = pr.clone().lerp(pp, s); const dr = (t - ta) * 0.08; const cp = tg.clone().add(V(lerp(0.9, -0.7, s) + dr, 0.35, 3.4 - dr));
    look(W(cp), W(tg), 40);
    L1.visible = true; L1.material.opacity = win(t, ta + 0.4, tb, 0.4, 0.3); L2.visible = s > 0.4; L2.material.opacity = smooth(prog(s, 0.5, 0.8));
    for (const w of ["king", "queen", "cat", "dog"]) wordL[w].dot.scale.setScalar(1.6 + 0.4 * Math.sin(t * 5));
  }
}
export const ACT_T = { groups: [T], cut, numbers, meaning };
