// A phone lying on the desk (no brand): metal frame, black glass, and a real-scale display (1080 × 2340 pixels, ≈ 61 µm
// pitch). The screen shader draws every pixel as three sub-pixel stripes (red, green, blue) that light up with the picture,
// so one unbroken zoom goes from the whole phone down to single pixels; far away it fades to the plain picture (no moiré).
// The screen content is a canvas: a photo, a message thread, a voice memo, a video playing.
import { THREE } from "./kit/hd.js";
export const PH = { W: 0.0716, L: 0.1475, T: 0.0078, SW: 0.0660, SL: 0.1430, NX: 1080, NY: 2340, R: 0.0098, SR: 0.0085 };

function rr(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
function shape(w, l, r) { const s = new THREE.Shape(), x = w / 2 - r, y = l / 2 - r; s.moveTo(-w / 2, -y); s.lineTo(-w / 2, y); s.absarc(-x, y, r, Math.PI, Math.PI / 2, true); s.lineTo(x, l / 2); s.absarc(x, y, r, Math.PI / 2, 0, true); s.lineTo(w / 2, -y); s.absarc(x, -y, r, 0, -Math.PI / 2, true); s.lineTo(-x, -l / 2); s.absarc(-x, -y, r, -Math.PI / 2, -Math.PI, true); return s; }

export function buildPhone(photo) {
  const g = new THREE.Group();
  // body: rounded plan, rounded edges (bevel), metal sides, black glass faces
  const bev = 0.0011, body = new THREE.ExtrudeGeometry(shape(PH.W - 2 * bev, PH.L - 2 * bev, PH.R - bev), { depth: PH.T - 2 * bev, bevelEnabled: true, bevelThickness: bev, bevelSize: bev, bevelSegments: 8, curveSegments: 48 });
  body.translate(0, 0, -(PH.T - 2 * bev) / 2); body.rotateX(-Math.PI / 2);
  const metal = new THREE.MeshPhysicalMaterial({ color: 0x6d7077, metalness: 1, roughness: 0.28, clearcoat: 0.3, clearcoatRoughness: 0.2 });
  const glass = new THREE.MeshPhysicalMaterial({ color: 0x040507, metalness: 0, roughness: 0.06, clearcoat: 1, clearcoatRoughness: 0.03 });
  const m = new THREE.Mesh(body, [glass, metal]); m.castShadow = m.receiveShadow = true; g.add(m);
  // the side buttons
  for (const [z, l] of [[0.030, 0.016], [0.008, 0.009], [-0.004, 0.009]]) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.0009, 0.0022, l), metal); b.position.set(z > 0.02 ? PH.W / 2 + 0.0003 : -PH.W / 2 - 0.0003, 0, z); g.add(b); }
  // the display
  const cv = document.createElement("canvas"); cv.width = PH.NX; cv.height = PH.NY; const ctx = cv.getContext("2d");
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.flipY = false; tex.generateMipmaps = true; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.magFilter = THREE.LinearFilter; tex.anisotropy = 8;
  const U = { map: { value: tex }, N: { value: new THREE.Vector2(PH.NX, PH.NY) }, S: { value: new THREE.Vector2(PH.SW, PH.SL) }, rad: { value: PH.SR }, bright: { value: 1.0 } };
  const scr = new THREE.ShaderMaterial({
    uniforms: U,
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform sampler2D map; uniform vec2 N, S; uniform float rad, bright; varying vec2 vUv;
      float sb(vec2 f, vec2 c, vec2 h, float r){ vec2 d = abs(f - c) - h + r; return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - r; }
      void main(){
        vec2 q = (vUv - 0.5) * S, b = S * 0.5 - rad; if (length(max(abs(q) - b, 0.0)) - rad > 0.0) discard;
        vec2 uv = vec2(vUv.x, 1.0 - vUv.y), p = uv * N, id = floor(p), f = fract(p);
        float w = max(fwidth(p.x), fwidth(p.y)), aa = max(w, 1e-4) * 0.8;
        vec3 cc = textureLod(map, (id + 0.5) / N, 0.0).rgb;
        float mr = 1.0 - smoothstep(-aa, aa, sb(f, vec2(0.18, 0.5), vec2(0.115, 0.40), 0.07));
        float mg = 1.0 - smoothstep(-aa, aa, sb(f, vec2(0.50, 0.5), vec2(0.115, 0.40), 0.07));
        float mb = 1.0 - smoothstep(-aa, aa, sb(f, vec2(0.82, 0.5), vec2(0.115, 0.40), 0.07));
        vec3 lit = vec3(cc.r * mr, cc.g * mg, cc.b * mb) * 3.0 + vec3(0.004) * (mr + mg + mb);
        vec3 c = mix(lit, cc, smoothstep(0.07, 0.22, w));
        c = mix(c, texture(map, uv).rgb, smoothstep(0.45, 1.1, w));
        gl_FragColor = vec4(c * bright, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  scr.userData.studio = true;   // self-lit: no room reflections baked in
  const sm = new THREE.Mesh(new THREE.PlaneGeometry(PH.SW, PH.SL), scr); sm.rotation.set(-Math.PI / 2, 0, Math.PI); sm.position.y = PH.T / 2 + 0.00002; g.add(sm);
  // cover glass: reflections only (added on top of the light of the screen)
  const cg = new THREE.MeshStandardMaterial({ color: 0x000000, roughness: 0.05, metalness: 0, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
  const cover = new THREE.Mesh(new THREE.ShapeGeometry(shape(PH.SW + 0.002, PH.SL + 0.002, PH.SR + 0.001), 24), cg); cover.rotation.x = -Math.PI / 2; cover.position.y = PH.T / 2 + 0.00006; g.add(cover);

  // ------------------------------------------------------------- screen content
  const F = (w, s, fam = "D, sans-serif") => `${w} ${s}px ${fam}`;
  function status(dark) { ctx.fillStyle = dark ? "#fff" : "#111"; ctx.font = F(700, 44); ctx.textBaseline = "middle"; ctx.textAlign = "left"; ctx.fillText("9:41", 96, 90);
    ctx.textAlign = "right"; ctx.fillRect(900, 74, 70, 34); ctx.fillStyle = dark ? "#000" : "#fff"; ctx.fillRect(904, 78, 62 * 0.25, 26); ctx.fillStyle = dark ? "#fff" : "#111"; ctx.fillRect(972, 84, 6, 14);
    for (let i = 0; i < 4; i++) ctx.fillRect(780 + i * 22, 104 - (i + 1) * 9, 14, (i + 1) * 9);
    ctx.fillStyle = "#000"; ctx.beginPath(); ctx.arc(540, 88, 34, 0, Math.PI * 2); ctx.fill(); }
  const D = {};
  D.photo = (t) => { ctx.fillStyle = "#000"; ctx.fillRect(0, 0, PH.NX, PH.NY); if (photo) ctx.drawImage(photo, 0, 210, 1080, 1920);
    status(true); ctx.fillStyle = "#fff"; ctx.font = F(600, 40); ctx.textAlign = "center"; ctx.fillText("Today  9:40", 540, 170); };
  D.text = (t) => { ctx.fillStyle = "#0d0e11"; ctx.fillRect(0, 0, PH.NX, PH.NY); status(true);
    ctx.fillStyle = "#1c1e23"; ctx.fillRect(0, 150, PH.NX, 170); ctx.fillStyle = "#fff"; ctx.font = F(700, 52); ctx.textAlign = "center"; ctx.fillText("Sam", 540, 240);
    const bub = (y, txt, me) => { ctx.font = F(500, 64); const w = ctx.measureText(txt).width + 90; const x = me ? 1080 - 60 - w : 60;
      ctx.fillStyle = me ? "#2f7cf6" : "#2a2d33"; rr(ctx, x, y, w, 130, 62); ctx.fill(); ctx.fillStyle = "#fff"; ctx.textAlign = "left"; ctx.fillText(txt, x + 45, y + 68); return x + 45; };
    bub(560, "Did the photos save?", false); D.hx = bub(760, "Hi! Yes, every one.", true); D.hy = 760 + 68;
    ctx.fillStyle = "#1c1e23"; ctx.fillRect(0, 2150, PH.NX, 190); ctx.fillStyle = "#2a2d33"; rr(ctx, 60, 2190, 960, 100, 50); ctx.fill(); };
  D.sound = (t) => { ctx.fillStyle = "#0d0e11"; ctx.fillRect(0, 0, PH.NX, PH.NY); status(true);
    ctx.fillStyle = "#fff"; ctx.textAlign = "center"; ctx.font = F(700, 64); ctx.fillText("Voice memo", 540, 420); ctx.font = F(500, 120, "M, monospace"); ctx.fillText("00:0" + Math.min(9, Math.floor(1 + t * 0.6)) + "." + String(Math.floor((t * 100) % 100)).padStart(2, "0"), 540, 640);
    const y0 = 1170; for (let i = 0; i < 160; i++) { const x = 30 + i * 6.4, ph = (x - 540) / 60 + t * 4; const a = 300 * Math.abs(Math.sin(ph * 0.9) * Math.sin(ph * 0.23 + 1) + 0.25 * Math.sin(ph * 2.7)) + 6;
      ctx.fillStyle = x < 540 ? "#ff5a5a" : "#5d636d"; ctx.fillRect(x, y0 - a, 4, 2 * a); }
    ctx.fillStyle = "#fff"; ctx.fillRect(538, y0 - 380, 4, 760);
    ctx.fillStyle = "#ff3b30"; ctx.beginPath(); ctx.arc(540, 2050, 90, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = "#fff"; ctx.lineWidth = 10; ctx.beginPath(); ctx.arc(540, 2050, 110, 0, Math.PI * 2); ctx.stroke(); };
  D.video = (t) => { ctx.fillStyle = "#000"; ctx.fillRect(0, 0, PH.NX, PH.NY);
    if (photo) { const z = 1.18 + 0.1 * Math.sin(t * 0.5), sx = 0.5 + 0.08 * Math.sin(t * 0.35), w = 1080 / z, h = 1920 / z; ctx.drawImage(photo, (1080 - w) * sx, (1920 - h) * 0.45, w, h, 0, 210, 1080, 1920); }
    status(true); const fr = Math.floor(t * 30); ctx.fillStyle = "rgba(0,0,0,0.55)"; ctx.fillRect(0, 2000, 1080, 200);
    ctx.fillStyle = "#555"; ctx.fillRect(80, 2060, 920, 10); ctx.fillStyle = "#fff"; ctx.fillRect(80, 2060, 920 * ((t * 0.08) % 1), 10);
    ctx.font = F(600, 44, "M, monospace"); ctx.textAlign = "left"; ctx.fillText(`0:0${Math.floor(t) % 10}  frame ${fr % 30 + 1}/30`, 80, 2140); };
  let last = "";
  /** draw the content for mode (photo | text | sound | video) at time t; re-uploads only when it changes */
  function show(mode, t) { const key = mode + (mode === "sound" || mode === "video" ? Math.floor(t * 30) : ""); if (key === last) return; last = key; D[mode](t); tex.needsUpdate = true; }
  /** a screen pixel (px from the left, py from the top) → the phone's local frame (m) */
  const pix = (px, py) => new THREE.Vector3(-(px / PH.NX - 0.5) * PH.SW, PH.T / 2, (0.5 - py / PH.NY) * PH.SL);
  D.text(0);   // sets D.hx / D.hy
  g.userData = { show, pix, ctx, D, U, cover, screen: sm };
  return g;
}
