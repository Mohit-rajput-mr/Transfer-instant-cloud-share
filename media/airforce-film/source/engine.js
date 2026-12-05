// Realism engine: physically based materials, procedural sky + image-based light, fbm terrain, camera rig, timing from the real audio.
import * as THREE from "three";
export { THREE };
export const W = 720, H = 1280;
export const $ = (id) => document.getElementById(id);
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const sm = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
export const lerp = (a, b, k) => a + (b - a) * k;
export const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const win = (t, a, b, fi = 0.3, fo = 0.3) => sm((t - a) / fi) * sm((b - t) / fo);
let seed = 7; export const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
export const reseed = (s) => { seed = s; };

export const r = new THREE.WebGLRenderer({ canvas: $("gl"), antialias: true, preserveDrawingBuffer: true });
r.setPixelRatio(window.devicePixelRatio || 1); r.setSize(W, H, false);
r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 0.9; r.outputColorSpace = THREE.SRGBColorSpace;
export const cam = new THREE.PerspectiveCamera(40, W / H, 0.05, 60000);

// ---- noise ----
const hash = (x, y, z = 0) => { let h = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return h - Math.floor(h); };
export function vnoise(x, y, z = 0) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z), xf = x - xi, yf = y - yi, zf = z - zi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf), w = zf * zf * (3 - 2 * zf);
  const a = (dx, dy, dz) => hash(xi + dx, yi + dy, zi + dz);
  const l = (p, q, k) => p + (q - p) * k;
  return l(l(l(a(0, 0, 0), a(1, 0, 0), u), l(a(0, 1, 0), a(1, 1, 0), u), v), l(l(a(0, 0, 1), a(1, 0, 1), u), l(a(0, 1, 1), a(1, 1, 1), u), v), w);
}
export const fbm = (x, y, o = 5) => { let s = 0, a = 0.5, f = 1; for (let i = 0; i < o; i++) { s += a * vnoise(x * f, y * f); f *= 2.03; a *= 0.5; } return s; };
export const ridged = (x, y, o = 5) => { let s = 0, a = 0.5, f = 1; for (let i = 0; i < o; i++) { s += a * (1 - Math.abs(vnoise(x * f, y * f) * 2 - 1)); f *= 2.1; a *= 0.5; } return s; };

export function canvasTex(w, h, draw, srgb = true) {
  const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d"), w, h);
  const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

// ---- sky + image based light ----
export const scene = new THREE.Scene();
export const SUN = V(0.55, 0.62, 0.42).normalize();
export function skyMat(top = 0x2f6fc4, hor = 0xcfe3f5, sunAmt = 1) {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color(top) }, hor: { value: new THREE.Color(hor) }, sun: { value: SUN.clone() }, amt: { value: sunAmt } },
    vertexShader: "varying vec3 d; void main(){ d=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }",
    fragmentShader: `varying vec3 d; uniform vec3 top,hor,sun; uniform float amt;
      void main(){ float h=clamp(d.y,0.,1.); vec3 c=mix(hor,top,pow(h,0.55)); float s=max(dot(normalize(d),sun),0.);
      c+=vec3(1.,.86,.62)*(pow(s,900.)*40.+pow(s,24.)*.25)*amt; if(d.y<0.) c=mix(hor*.8,vec3(.12,.16,.22),clamp(-d.y*3.,0.,1.)); gl_FragColor=vec4(c,1.); }`,
  });
}
export function makeEnv(top, hor) {
  const s = new THREE.Scene(); const m = new THREE.Mesh(new THREE.SphereGeometry(50, 32, 16), skyMat(top, hor)); s.add(m);
  const pm = new THREE.PMREMGenerator(r); const e = pm.fromScene(s, 0.02).texture; pm.dispose(); return e;
}
export const sunLight = new THREE.DirectionalLight(0xfff0dc, 3.2);
sunLight.castShadow = true; sunLight.shadow.mapSize.set(2048, 2048); sunLight.shadow.bias = -0.0004; sunLight.shadow.normalBias = 0.02;
scene.add(sunLight, sunLight.target);
export const hemi = new THREE.HemisphereLight(0xbcd6ff, 0x6a6a5a, 0.35); scene.add(hemi);
export function shadowBox(c, size, depth = 300) {
  sunLight.position.copy(c).addScaledVector(SUN, depth); sunLight.target.position.copy(c);
  const s = sunLight.shadow.camera; s.left = -size; s.right = size; s.top = size; s.bottom = -size; s.near = 1; s.far = depth * 2.2; s.updateProjectionMatrix();
}

// ---- materials ----
export const pbr = (o) => new THREE.MeshPhysicalMaterial(o);
export const paint = (col, o = {}) => pbr({ color: col, roughness: 0.32, metalness: 0.15, clearcoat: 1, clearcoatRoughness: 0.12, ...o });
export const metal = (col, rough = 0.35, o = {}) => pbr({ color: col, metalness: 1, roughness: rough, ...o });
export const sh = (m, cast = true, rec = true) => { m.castShadow = cast; m.receiveShadow = rec; return m; };

// ---- terrain: fbm + ridged mountains, colour by altitude and slope (rock, forest, snow) ----
export function terrain(size, seg, hFn, colFn) {
  const geo = new THREE.PlaneGeometry(size, size, seg, seg); geo.rotateX(-Math.PI / 2);
  const p = geo.attributes.position, col = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) p.setY(i, hFn(p.getX(i), p.getZ(i)));
  geo.computeVertexNormals(); const n = geo.attributes.normal, c = new THREE.Color();
  for (let i = 0; i < p.count; i++) { colFn(c, p.getX(i), p.getY(i), p.getZ(i), n.getY(i)); col.set([c.r, c.g, c.b], i * 3); }
  geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
  const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0 })); m.receiveShadow = true; return m;
}

// ---- camera rig: keyframes {t,p:[x,y,z],l:[x,y,z],f} -> smooth Catmull-Rom position + look + fov ----
const cr = (a, b, c, d, k) => 0.5 * ((2 * b) + (-a + c) * k + (2 * a - 5 * b + 4 * c - d) * k * k + (-a + 3 * b - 3 * c + d) * k * k * k);
export function rig(keys, t) {
  let i = 0; while (i < keys.length - 2 && t > keys[i + 1].t) i++;
  const k0 = keys[Math.max(0, i - 1)], k1 = keys[i], k2 = keys[Math.min(keys.length - 1, i + 1)], k3 = keys[Math.min(keys.length - 1, i + 2)];
  const k = clamp((t - k1.t) / Math.max(1e-6, k2.t - k1.t)), e = k; const out = { p: [0, 0, 0], l: [0, 0, 0], f: 0 };
  for (let a = 0; a < 3; a++) { out.p[a] = cr(k0.p[a], k1.p[a], k2.p[a], k3.p[a], e); out.l[a] = cr(k0.l[a], k1.l[a], k2.l[a], k3.l[a], e); }
  out.f = cr(k0.f, k1.f, k2.f, k3.f, e);
  cam.position.set(...out.p); cam.lookAt(...out.l); cam.fov = out.f; cam.updateProjectionMatrix();
}

// ---- audio timing: words from the real narration (whisper) ----
export const LINES = await (await fetch("vo/lines.json")).json();
export const WORDS = LINES.flatMap((l) => l.words);
export const at = (text, from = 0) => { // time the first word matching `text` begins
  const t = text.toLowerCase(); for (const w of WORDS) if (w.s >= from && w.w.toLowerCase().replace(/[^a-z0-9]/g, "") === t) return w.s; throw new Error("word not found: " + text);
};
export function subtitles(t) {
  // chunks of 1-3 words, broken at punctuation, shown while spoken
  if (!subtitles.chunks) {
    const ch = []; let cur = [];
    for (const w of WORDS) { if (/^[,.]/.test(w.w) && cur.length) { const p = cur[cur.length - 1]; cur[cur.length - 1] = { ...p, w: p.w + w.w, e: w.e }; continue; } cur.push(w); if (cur.length >= 3 || /[.,!?]$/.test(w.w)) { ch.push(cur); cur = []; } }
    if (cur.length) ch.push(cur);
    subtitles.chunks = ch.map((c) => ({ s: c[0].s, e: c[c.length - 1].e, text: c.map((x) => x.w).join(" ").replace(/[.,!?]+$/, "") }));
  }
  const c = subtitles.chunks; let txt = "";
  for (let i = 0; i < c.length; i++) { const end = i + 1 < c.length ? Math.max(c[i].e, Math.min(c[i + 1].s, c[i].e + 0.35)) : c[i].e + 0.3; if (t >= c[i].s - 0.02 && t < end) { txt = c[i].text; break; } }
  $("sub").textContent = txt;
}

// ---- HUD labels (3D point -> screen) ----
const hudEl = $("hud");
const labs = {};
export function label(id, html, worldPos, a, o = {}) {
  let el = labs[id]; if (!el) { el = labs[id] = document.createElement("div"); el.className = "lab"; hudEl.appendChild(el); }
  el.innerHTML = html;
  if (a <= 0.001) { el.style.opacity = 0; return; }
  const m = window.__META && window.__META[id]; const v = m ? { x: 0, y: 0, z: m[2] > 0 ? 0 : 2 } : worldPos.clone().project(cam); const x = m ? m[0] * W + (o.dx || 0) : (v.x * 0.5 + 0.5) * W + (o.dx || 0), y = m ? m[1] * H + (o.dy || 0) : (-v.y * 0.5 + 0.5) * H + (o.dy || 0);
  if (v.z > 1) { el.style.opacity = 0; return; }
  const hw = el.offsetWidth / 2 + 14; const cx = Math.min(Math.max(x, hw), W - hw), cy = Math.min(Math.max(y, 190), H - 330); // keep every label fully on screen (subtitles live below)
  el.style.left = cx + "px"; el.style.top = cy + "px"; el.style.opacity = a;
}
let statEl; export function stat(html, a) { if (!statEl) { statEl = document.createElement("div"); statEl.className = "stat"; hudEl.appendChild(statEl); } statEl.innerHTML = html; statEl.style.opacity = a; }
export function clearHud() { for (const k in labs) labs[k].style.opacity = 0; if (statEl) statEl.style.opacity = 0; }
