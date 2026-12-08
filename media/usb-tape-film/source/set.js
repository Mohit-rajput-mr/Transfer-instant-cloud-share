// USB TAPE — sets and props. Units: metres. Real dimensions from the USB 2.0 spec (Standard-A plug): shell 12.0 × 4.5 mm,
// 4 contacts at 2.5 mm pitch (1.0 mm wide), the outer two (VBUS +5 V, GND) longer so they touch first; inner two = D−, D+.
// Cable wires in USB colours: red VBUS, white D−, green D+, black GND, foil shield + drain.
import { THREE, H, RoundedBoxGeometry } from "./kit/hd.js";
const { V, metal, matte, glow, canvasTex, sh } = H;
const scene = H.scene, mm = 0.001;
export const TOP = 0.75;

// ---------- noise helpers for canvas textures ----------
const grain = (g, w, h, a = 10) => { const im = g.getImageData(0, 0, w, h); for (let k = 0; k < im.data.length; k += 4) { const n = (Math.random() - 0.5) * a; im.data[k] += n; im.data[k + 1] += n; im.data[k + 2] += n; } g.putImageData(im, 0, 0); };

// =====================================================================================================================
// DESK: light oak table, charcoal felt desk mat (the white cable and black plug read on it), a lamp's warm key
// =====================================================================================================================
export const DESK = new THREE.Group(); scene.add(DESK);
const oakT = canvasTex(2048, 1024, (g, w, h) => { g.fillStyle = "#c9a477"; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 260; i++) { const y = Math.random() * h; g.strokeStyle = `rgba(${90 + Math.random() * 40},${55 + Math.random() * 25},25,${0.05 + Math.random() * 0.12})`; g.lineWidth = 1 + Math.random() * 3; g.beginPath(); g.moveTo(0, y); for (let x = 0; x <= w; x += 64) g.lineTo(x, y + Math.sin(x * 0.004 + i) * 6 + Math.sin(x * 0.02 + i * 3) * 1.5); g.stroke(); } grain(g, w, h, 8); });
const table = sh(new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.04, 1.4), new THREE.MeshPhysicalMaterial({ map: oakT, roughness: 0.45, clearcoat: 0.5, clearcoatRoughness: 0.3 })), false, true); table.position.set(0, TOP - 0.02, 0); DESK.add(table);
const feltT = canvasTex(2048, 2048, (g, w, h) => { g.fillStyle = "#3b3f45"; g.fillRect(0, 0, w, h); for (let i = 0; i < 60000; i++) { g.fillStyle = `rgba(${Math.random() < 0.5 ? "255,255,255" : "0,0,0"},${0.03 + Math.random() * 0.05})`; const x = Math.random() * w, y = Math.random() * h; g.fillRect(x, y, 1 + Math.random() * 3, 1); } grain(g, w, h, 14); });
feltT.wrapS = feltT.wrapT = THREE.RepeatWrapping; feltT.repeat.set(2, 2);
const MATG = sh(new THREE.Mesh(new RoundedBoxGeometry(0.8, 0.003, 0.5, 2, 0.0012), new THREE.MeshPhysicalMaterial({ map: feltT, roughness: 0.95, sheen: 0.6, sheenColor: new THREE.Color(0x8a919c), sheenRoughness: 0.6 })), false, true);
MATG.position.set(0, TOP + 0.0015, 0); DESK.add(MATG);
export const SURF = TOP + 0.003;

// =====================================================================================================================
// USB-A PLUG (axis +Z = the mouth). Shell 12.0 × 4.5 × 12 mm, 0.3 mm steel, two latch holes on each face.
// Plastic insert in the lower half, contacts on its top face; overmould + strain relief + round cable.
// =====================================================================================================================
const steel = metal(0xd9dde2, 0.22, { envMapIntensity: 1.2 });
const holeT = canvasTex(256, 256, (g, w, h) => { g.fillStyle = "#fff"; g.fillRect(0, 0, w, h); g.fillStyle = "#000"; g.fillRect(w * 0.17, h * 0.42, w * 0.13, h * 0.16); g.fillRect(w * 0.70, h * 0.42, w * 0.13, h * 0.16); });
holeT.colorSpace = THREE.NoColorSpace;
const shellFace = metal(0xd9dde2, 0.22, { alphaMap: holeT, alphaTest: 0.5, side: THREE.DoubleSide });
export const contactsMat = [0, 1, 2, 3].map(() => new THREE.MeshPhysicalMaterial({ color: 0xe0a83a, metalness: 1, roughness: 0.22, emissive: new THREE.Color(0, 0, 0), envMapIntensity: 1.4 }));
export function makePlug() {
  const P = new THREE.Group(); const W = 12 * mm, Hh = 4.5 * mm, L = 12 * mm, th = 0.3 * mm;
  const SH = new THREE.Group(); P.add(SH); P.userData.shell = SH;
  const face = (w, d, y) => { const m = sh(new THREE.Mesh(new THREE.BoxGeometry(w, th, d), [steel, steel, shellFace, shellFace, steel, steel])); m.position.y = y; m.position.z = L / 2; SH.add(m); return m; };
  face(W, L, Hh / 2 - th / 2); face(W, L, -Hh / 2 + th / 2);
  for (const s of [-1, 1]) { const m = sh(new THREE.Mesh(new THREE.BoxGeometry(th, Hh, L), steel)); m.position.set(s * (W / 2 - th / 2), 0, L / 2); SH.add(m); }
  // spring tabs stamped into the top (small bumps)
  for (const s of [-1, 1]) { const b = sh(new THREE.Mesh(new THREE.BoxGeometry(1.4 * mm, 0.25 * mm, 2 * mm), steel)); b.position.set(s * 3.2 * mm, Hh / 2 + 0.05 * mm, 6 * mm); SH.add(b); }
  // insert: white nylon block in the lower half, front edge chamfered, 4 contact slots
  const ins = sh(new THREE.Mesh(new RoundedBoxGeometry(W - 2 * th, 1.95 * mm, L - 0.6 * mm, 2, 0.25 * mm), new THREE.MeshPhysicalMaterial({ color: 0xcfcac0, roughness: 0.6, sheen: 0.2 })));
  ins.position.set(0, -Hh / 2 + th + 0.975 * mm, L / 2 - 0.3 * mm); P.add(ins); P.userData.insert = ins;
  const cy = ins.position.y + 0.975 * mm + 0.06 * mm; P.userData.contactY = cy;
  const xs = [-3.75, -1.25, 1.25, 3.75].map((x) => x * mm); P.userData.xs = xs;
  P.userData.contacts = xs.map((x, i) => { const outer = i === 0 || i === 3, len = (outer ? 8.0 : 7.0) * mm, z0 = (outer ? 0.6 : 1.6) * mm;   // outer pins longer: they connect first
    const g = new THREE.Group(); const c = sh(new THREE.Mesh(new RoundedBoxGeometry(1.0 * mm, 0.12 * mm, len, 2, 0.04 * mm), contactsMat[i])); c.position.z = L - z0 - len / 2; g.add(c);
    const lip = sh(new THREE.Mesh(new THREE.BoxGeometry(1.0 * mm, 0.35 * mm, 0.18 * mm), contactsMat[i])); lip.position.set(0, -0.1 * mm, L - z0 + 0.05 * mm); g.add(lip);
    const slot = new THREE.Mesh(new THREE.BoxGeometry(1.25 * mm, 0.02 * mm, len + 0.2 * mm), matte(0x6d6a64)); slot.position.set(0, -0.07 * mm, c.position.z); g.add(slot);
    g.position.set(x, cy, 0); P.add(g); g.userData.front = L - z0; g.userData.len = len; return g; });
  // overmould (black matte rubber) with grip ribs + USB trident on top
  const om = new THREE.MeshPhysicalMaterial({ color: 0x141518, roughness: 0.62, sheen: 0.4, sheenColor: new THREE.Color(0x3a3f48) });
  const body = sh(new THREE.Mesh(new RoundedBoxGeometry(15.5 * mm, 7.6 * mm, 19 * mm, 4, 2.2 * mm), om)); body.position.z = -9.2 * mm; P.add(body); P.userData.body = body;
  for (let i = 0; i < 5; i++) for (const s of [-1, 1]) { const r = sh(new THREE.Mesh(new THREE.BoxGeometry(0.4 * mm, 5 * mm, 0.6 * mm), om)); r.position.set(s * 7.8 * mm, 0, -14 * mm + i * 1.3 * mm); P.add(r); }
  const triT = canvasTex(256, 256, (g, w, h) => { g.fillStyle = "#000"; g.fillRect(0, 0, w, h); g.strokeStyle = "#aab"; g.fillStyle = "#aab"; g.lineWidth = 10; g.beginPath(); g.moveTo(40, 128); g.lineTo(200, 128); g.stroke();
    g.beginPath(); g.moveTo(230, 128); g.lineTo(196, 108); g.lineTo(196, 148); g.fill(); g.beginPath(); g.moveTo(90, 128); g.lineTo(120, 80); g.lineTo(160, 80); g.stroke(); g.beginPath(); g.moveTo(110, 128); g.lineTo(140, 176); g.lineTo(170, 176); g.stroke();
    g.beginPath(); g.arc(40, 128, 16, 0, 7); g.fill(); g.beginPath(); g.arc(166, 80, 12, 0, 7); g.fill(); g.fillRect(162, 164, 22, 22); });
  const tri = new THREE.Mesh(new THREE.PlaneGeometry(6 * mm, 6 * mm), new THREE.MeshStandardMaterial({ map: triT, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false })); tri.rotation.x = -Math.PI / 2; tri.position.set(0, 3.82 * mm, -9 * mm); P.add(tri);
  const relief = sh(new THREE.Mesh(new THREE.CylinderGeometry(2.0 * mm, 3.0 * mm, 9 * mm, 24), om)); relief.rotation.x = Math.PI / 2; relief.position.z = -23 * mm; P.add(relief);
  // inner wires (shown in the x-ray): from each contact back through the body to the cable; USB colours
  const WC = [0xd8262b, 0xf2f2f2, 0x2aa84a, 0x101012];
  P.userData.wires = xs.map((x, i) => { const cv = new THREE.CatmullRomCurve3([V(x, cy, 2 * mm), V(x, cy, -1 * mm), V(x * 0.45, (i < 2 ? 0.5 : -0.5) * mm, -10 * mm), V((i - 1.5) * 0.55 * mm, (i % 2 ? 0.4 : -0.4) * mm, -24 * mm)]);
    const m = new THREE.Mesh(new THREE.TubeGeometry(cv, 40, 0.42 * mm, 10), new THREE.MeshPhysicalMaterial({ color: WC[i], roughness: 0.35, clearcoat: 0.5, emissive: new THREE.Color(0, 0, 0) })); m.visible = false; P.add(m); m.userData.curve = cv; return m; });
  return P;
}
export const PLUG = makePlug(); PLUG.position.set(0, SURF + 3.8 * mm, 0); PLUG.rotation.y = 0; DESK.add(PLUG);
// the cable on the mat: a soft S from the plug's tail
const cableMat = new THREE.MeshPhysicalMaterial({ color: 0xf4f4f1, roughness: 0.42, clearcoat: 0.35, sheen: 0.3 });
export const CABLE = sh(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(0, SURF + 3.8 * mm, -0.027), V(0, SURF + 1.8 * mm, -0.06), V(-0.03, SURF + 1.8 * mm, -0.12), V(-0.11, SURF + 1.8 * mm, -0.15), V(-0.2, SURF + 1.8 * mm, -0.1), V(-0.34, SURF + 1.8 * mm, -0.14)]), 160, 1.75 * mm, 16), cableMat));
DESK.add(CABLE);

// Kapton tape (amber polyimide, translucent, ~0.06 mm): 3.6 mm wide covers the two middle contacts and leaves the outer two bare
export const TAPE = sh(new THREE.Mesh(new THREE.BoxGeometry(3.6 * mm, 0.06 * mm, 8.6 * mm), new THREE.MeshPhysicalMaterial({ color: 0xd98a1c, roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.08, transparent: true, opacity: 0.82, transmission: 0, emissive: new THREE.Color(0.08, 0.03, 0) })), true, false);
DESK.add(TAPE);
// tweezers: two spring-steel blades joined at the back, fine tips
export const TWEEZ = new THREE.Group(); DESK.add(TWEEZ);
for (const s of [-1, 1]) { const sh2 = new THREE.Shape(); sh2.moveTo(0, -1.6 * mm); sh2.lineTo(110 * mm, -3.2 * mm); sh2.lineTo(110 * mm, 3.2 * mm); sh2.lineTo(0, 1.6 * mm); sh2.lineTo(0, -1.6 * mm);
  const bl = sh(new THREE.Mesh(new THREE.ExtrudeGeometry(sh2, { depth: 0.6 * mm, bevelEnabled: true, bevelSize: 0.15 * mm, bevelThickness: 0.15 * mm, bevelSegments: 2 }), metal(0xc9ced4, 0.28)));
  bl.rotation.x = Math.PI / 2; bl.position.y = s * 1.6 * mm; bl.rotation.z = s * -0.035; TWEEZ.add(bl); }

// =====================================================================================================================
// AIRPORT GATE at x = 40: terrazzo floor, glass wall onto the apron at dusk, beam seating, a charging kiosk
// =====================================================================================================================
export const AIR = new THREE.Group(); AIR.position.set(40, 0, 0); scene.add(AIR);
const floorT = canvasTex(2048, 2048, (g, w, h) => { g.fillStyle = "#b9b6b0"; g.fillRect(0, 0, w, h); for (let i = 0; i < 40000; i++) { const c = 120 + Math.random() * 110; g.fillStyle = `rgba(${c},${c - 6},${c - 14},0.5)`; g.fillRect(Math.random() * w, Math.random() * h, 2 + Math.random() * 5, 2 + Math.random() * 4); }
  g.strokeStyle = "rgba(70,70,70,0.5)"; g.lineWidth = 3; for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(i * w / 4, 0); g.lineTo(i * w / 4, h); g.stroke(); g.beginPath(); g.moveTo(0, i * h / 4); g.lineTo(w, i * h / 4); g.stroke(); } });
floorT.wrapS = floorT.wrapT = THREE.RepeatWrapping; floorT.repeat.set(10, 10);
const AF = sh(new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.MeshPhysicalMaterial({ map: floorT, roughness: 0.22, clearcoat: 0.8, clearcoatRoughness: 0.12 })), false, true); AF.rotation.x = -Math.PI / 2; AIR.add(AF);
// ceiling with long light strips
const ceil = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), matte(0xe9e8e4, 0.9)); ceil.rotation.x = Math.PI / 2; ceil.position.y = 4.2; AIR.add(ceil);
for (let i = -6; i <= 6; i++) { const s = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.03, 18), glow(0xfff4e0, 2.2)); s.position.set(i * 1.6, 4.17, -2); AIR.add(s); }
// glass wall at z = -6 with steel mullions, the apron and sky beyond
const sky = new THREE.Mesh(new THREE.PlaneGeometry(120, 50), new THREE.ShaderMaterial({ depthWrite: false, uniforms: {}, vertexShader: "varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }",
  fragmentShader: "varying vec2 vU; void main(){ float y = vU.y; vec3 c = mix(vec3(1.0,0.55,0.28), vec3(0.18,0.24,0.45), smoothstep(0.08,0.55,y)); c = mix(c, vec3(0.05,0.07,0.16), smoothstep(0.55,1.0,y)); c += vec3(1.0,0.6,0.3) * exp(-pow((vU.x-0.62)*7.0,2.0) - pow((y-0.1)*14.0,2.0)) * 0.8; gl_FragColor = vec4(c,1.0); }" }));
sky.position.set(0, 12, -45); AIR.add(sky);
const apron = new THREE.Mesh(new THREE.PlaneGeometry(120, 40), new THREE.MeshPhysicalMaterial({ color: 0x3d3f44, roughness: 0.5, clearcoat: 0.4 })); apron.rotation.x = -Math.PI / 2; apron.position.set(0, -0.6, -26); AIR.add(apron);
const lightsG = new THREE.InstancedMesh(new THREE.SphereGeometry(0.06, 8, 6), glow(0x4f8bff, 4), 140); { const m = new THREE.Matrix4(); for (let i = 0; i < 140; i++) { const row = i % 2; m.setPosition(-60 + (i >> 1) * 1.8, -0.5, -20 - row * 10); lightsG.setMatrixAt(i, m); } } AIR.add(lightsG);
const amberL = new THREE.InstancedMesh(new THREE.SphereGeometry(0.08, 8, 6), glow(0xffb040, 4), 40); { const m = new THREE.Matrix4(); for (let i = 0; i < 40; i++) { m.setPosition(-60 + i * 3.1, -0.45, -32); amberL.setMatrixAt(i, m); } } AIR.add(amberL);
const glass = new THREE.Mesh(new THREE.PlaneGeometry(40, 4.2), new THREE.MeshPhysicalMaterial({ color: 0xbfd6e6, roughness: 0.05, metalness: 0, transparent: true, opacity: 0.12, depthWrite: false })); glass.position.set(0, 2.1, -6); AIR.add(glass);
for (let i = -12; i <= 12; i++) { const mu = sh(new THREE.Mesh(new THREE.BoxGeometry(0.09, 4.2, 0.14), metal(0x8a9098, 0.4))); mu.position.set(i * 1.55, 2.1, -6); AIR.add(mu); }
for (const y of [0.05, 2.6, 4.15]) { const tr = sh(new THREE.Mesh(new THREE.BoxGeometry(40, 0.1, 0.16), metal(0x8a9098, 0.4))); tr.position.set(0, y, -6); AIR.add(tr); }
// beam seating: chrome beam, legs, black upholstered seats and backs, arm rests
const leather = new THREE.MeshPhysicalMaterial({ color: 0x1b1c20, roughness: 0.45, clearcoat: 0.4, sheen: 0.3 }), chrome = metal(0xd5d8dc, 0.15);
function seats(n, x, z, ry) { const G = new THREE.Group(); G.position.set(x, 0, z); G.rotation.y = ry; AIR.add(G);
  const beam = sh(new THREE.Mesh(new THREE.BoxGeometry(n * 0.62, 0.06, 0.08), chrome)); beam.position.set(0, 0.36, 0); G.add(beam);
  for (const s of [-1, 1]) { const lg = sh(new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.36, 0.5), chrome)); lg.position.set(s * (n * 0.31 - 0.25), 0.18, 0); G.add(lg); }
  for (let i = 0; i < n; i++) { const cx = (i - (n - 1) / 2) * 0.62;
    const st = sh(new THREE.Mesh(new RoundedBoxGeometry(0.54, 0.08, 0.5, 3, 0.03), leather)); st.position.set(cx, 0.44, 0.02); G.add(st);
    const bk = sh(new THREE.Mesh(new RoundedBoxGeometry(0.54, 0.5, 0.07, 3, 0.03), leather)); bk.position.set(cx, 0.74, -0.24); bk.rotation.x = -0.12; G.add(bk);
    if (i < n - 1) { const ar = sh(new THREE.Mesh(new RoundedBoxGeometry(0.05, 0.04, 0.42, 2, 0.015), chrome)); ar.position.set(cx + 0.31, 0.64, 0.02); G.add(ar); } } }
seats(6, -2.6, -2.2, 0); seats(6, -2.6, 0.6, Math.PI); seats(6, 3.2, -2.2, 0); seats(5, 3.4, 2.6, Math.PI); seats(6, -3.0, 3.4, 0);
// gate sign
const gateT = canvasTex(1024, 256, (g, w, h) => { g.fillStyle = "#1c2733"; g.fillRect(0, 0, w, h); g.fillStyle = "#ffd23a"; g.font = "bold 150px Arial"; g.fillText("B12", 40, 180); g.fillStyle = "#fff"; g.font = "bold 70px Arial"; g.fillText("DEPARTURES 19:40", 360, 150); });
const gate = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.55, 0.08), [matte(0x1c2733), matte(0x1c2733), matte(0x1c2733), matte(0x1c2733), new THREE.MeshBasicMaterial({ map: gateT, toneMapped: false }), matte(0x1c2733)]); gate.position.set(-1.5, 3.3, -5.6); AIR.add(gate);
// a carry-on suitcase by the kiosk: polycarbonate shell with ribs, telescopic handle, spinner wheels
{ const S = new THREE.Group(); S.position.set(0.95, 0, 0.35); S.rotation.y = -0.5; AIR.add(S); const pc = new THREE.MeshPhysicalMaterial({ color: 0x23466e, roughness: 0.3, clearcoat: 0.9 });
  const b = sh(new THREE.Mesh(new RoundedBoxGeometry(0.38, 0.52, 0.23, 4, 0.04), pc)); b.position.y = 0.33; S.add(b);
  for (let i = -2; i <= 2; i++) { const r = sh(new THREE.Mesh(new RoundedBoxGeometry(0.02, 0.48, 0.235, 2, 0.008), pc)); r.position.set(i * 0.07, 0.33, 0); S.add(r); }
  for (const s of [-1, 1]) { const tb = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.4, 10), metal(0x9aa0a8, 0.3))); tb.position.set(s * 0.1, 0.78, -0.1); S.add(tb); }
  const hd = sh(new THREE.Mesh(new RoundedBoxGeometry(0.24, 0.03, 0.035, 2, 0.012), matte(0x111111, 0.6))); hd.position.set(0, 0.98, -0.1); S.add(hd);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const w = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.02, 16), matte(0x111111, 0.5))); w.rotation.z = Math.PI / 2; w.position.set(sx * 0.15, 0.04, sz * 0.08); S.add(w); } }

// ---------- the charging kiosk (1.25 m pillar, lit header, shelf, 2 × 3 USB-A ports) ----------
export const KIOSK = new THREE.Group(); KIOSK.position.set(0, 0, 0); AIR.add(KIOSK);
export const kioskSkin = new THREE.MeshPhysicalMaterial({ color: 0x2b2f36, roughness: 0.35, metalness: 0.4, clearcoat: 0.6, transparent: true, opacity: 1 });
const kb = sh(new THREE.Mesh(new RoundedBoxGeometry(0.42, 1.25, 0.32, 4, 0.03), kioskSkin)); kb.position.y = 0.625; KIOSK.add(kb);
const hdrT = canvasTex(1024, 512, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, "#0e7a4f"); gr.addColorStop(1, "#0a5a3b"); g.fillStyle = gr; g.fillRect(0, 0, w, h);
  g.fillStyle = "#fff"; g.font = "bold 110px Arial"; g.textAlign = "center"; g.fillText("FREE", w / 2, 190); g.font = "bold 92px Arial"; g.fillText("CHARGING", w / 2, 310);
  g.fillStyle = "#ffe14a"; g.beginPath(); g.moveTo(w / 2 + 20, 340); g.lineTo(w / 2 - 50, 430); g.lineTo(w / 2, 430); g.lineTo(w / 2 - 20, 500); g.lineTo(w / 2 + 50, 410); g.lineTo(w / 2, 410); g.closePath(); g.fill(); });
const hdr = new THREE.Mesh(new RoundedBoxGeometry(0.46, 0.24, 0.34, 3, 0.02), [matte(0x0a5a3b), matte(0x0a5a3b), matte(0x0a5a3b), matte(0x0a5a3b), new THREE.MeshBasicMaterial({ map: hdrT, toneMapped: false }), matte(0x0a5a3b)]); hdr.position.y = 1.37; KIOSK.add(hdr);
const shelf = sh(new THREE.Mesh(new RoundedBoxGeometry(0.46, 0.025, 0.22, 2, 0.008), metal(0xb8bcc2, 0.3))); shelf.position.set(0, 0.98, 0.25); KIOSK.add(shelf);
export const PORTS = []; const portFace = new THREE.Mesh(new RoundedBoxGeometry(0.3, 0.12, 0.01, 2, 0.004), matte(0x15171a, 0.5)); portFace.position.set(0, 1.08, 0.162); KIOSK.add(portFace);
for (let r = 0; r < 2; r++) for (let c = 0; c < 3; c++) { const p = new THREE.Group(); p.position.set((c - 1) * 0.085, 1.11 - r * 0.055, 0.168); KIOSK.add(p);
  const sm = sh(new THREE.Mesh(new THREE.BoxGeometry(0.0128, 0.0052, 0.004), steel)); p.add(sm); const hole = new THREE.Mesh(new THREE.PlaneGeometry(0.012, 0.0046), matte(0x050505)); hole.position.z = 0.0021; p.add(hole);
  const tg = new THREE.Mesh(new THREE.BoxGeometry(0.011, 0.0018, 0.001), matte(0x2a6bd8, 0.5)); tg.position.set(0, 0.0012, 0.0024); p.add(tg); PORTS.push(p); }
// inside (seen in the x-ray): a power supply, a hub board and the hidden chip with a red LED
export const INSIDE = new THREE.Group(); KIOSK.add(INSIDE); INSIDE.visible = false;
const psu = sh(new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.1, 0.14), metal(0xa8adb3, 0.35))); psu.position.set(0, 0.45, 0); INSIDE.add(psu);
const pcbT = canvasTex(512, 512, (g, w, h) => { g.fillStyle = "#0f5e2e"; g.fillRect(0, 0, w, h); g.strokeStyle = "#d7b85a"; g.lineWidth = 3; for (let i = 0; i < 46; i++) { g.beginPath(); let x = Math.random() * w, y = Math.random() * h; g.moveTo(x, y); for (let k = 0; k < 4; k++) { if (k % 2) x += (Math.random() - 0.5) * 200; else y += (Math.random() - 0.5) * 200; g.lineTo(x, y); } g.stroke(); }
  g.fillStyle = "#e9e9e9"; g.font = "bold 22px Arial"; g.fillText("U3", 300, 220); });
const pcb = sh(new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.11, 0.003), new THREE.MeshPhysicalMaterial({ map: pcbT, roughness: 0.4, clearcoat: 0.6 }))); pcb.position.set(0, 0.92, 0.07); INSIDE.add(pcb);
export const CHIP = sh(new THREE.Mesh(new RoundedBoxGeometry(0.03, 0.03, 0.006, 2, 0.001), new THREE.MeshPhysicalMaterial({ color: 0x15161a, roughness: 0.5 }))); CHIP.position.set(0.02, 0.925, 0.074); INSIDE.add(CHIP);
for (let s = 0; s < 4; s++) for (let i = 0; i < 7; i++) { const pin = new THREE.Mesh(new THREE.BoxGeometry(0.0015, 0.004, 0.001), metal(0xd0d4d8, 0.3)); const a = s * Math.PI / 2; const o = -0.012 + i * 0.004; pin.position.set(0.02 + (s % 2 ? o : (s ? -1 : 1) * 0.017), 0.925 + (s % 2 ? (s === 1 ? 1 : -1) * 0.017 : o), 0.072); pin.rotation.z = a; INSIDE.add(pin); }
export const LED = new THREE.Mesh(new THREE.SphereGeometry(0.003, 12, 8), glow(0xff2a1a, 6)); LED.position.set(-0.045, 0.95, 0.074); INSIDE.add(LED);
export const ledLight = new THREE.PointLight(0xff2a1a, 0, 0.4); ledLight.position.copy(LED.position); INSIDE.add(ledLight);
for (let i = 0; i < 6; i++) { const w = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([PORTS[i].position.clone().add(V(0, 0, -0.01)), V(PORTS[i].position.x * 0.5, 1.0, 0.1), V(0, 0.93, 0.08)]), 20, 0.0025, 6), matte(i % 2 ? 0x111111 : 0xd02020, 0.5)); INSIDE.add(w); }

// ---------- generic phone (no brand): aluminium frame, glass back, camera bump, canvas screen ----------
export const PHONE = new THREE.Group(); const PW = 0.0715, PH = 0.147, PD = 0.0078;
const frameM = metal(0x40444b, 0.3);
PHONE.add(sh(new THREE.Mesh(new RoundedBoxGeometry(PW, PH, PD, 6, 0.009), frameM)));
const glassF = new THREE.Mesh(new RoundedBoxGeometry(PW - 0.001, PH - 0.001, 0.0006, 6, 0.0003), new THREE.MeshPhysicalMaterial({ color: 0x000000, roughness: 0.05, clearcoat: 1 })); glassF.position.z = PD / 2; PHONE.add(glassF);
export const phoneT = canvasTex(720, 1480, () => {});
const scr = new THREE.Mesh(new THREE.PlaneGeometry(PW - 0.004, PH - 0.004), new THREE.MeshBasicMaterial({ map: phoneT, toneMapped: false })); scr.position.z = PD / 2 + 0.0004; PHONE.add(scr);
const bump = sh(new THREE.Mesh(new RoundedBoxGeometry(0.03, 0.03, 0.0018, 4, 0.006), frameM)); bump.position.set(-0.016, 0.052, -PD / 2 - 0.0008); PHONE.add(bump);
for (const [x, y] of [[-0.023, 0.06], [-0.023, 0.045]]) { const l = new THREE.Mesh(new THREE.CylinderGeometry(0.0055, 0.0055, 0.002, 24), new THREE.MeshPhysicalMaterial({ color: 0x05070a, roughness: 0.05, clearcoat: 1 })); l.rotation.x = Math.PI / 2; l.position.set(x + 0.007, y - 0.0, -PD / 2 - 0.0018); PHONE.add(l); }
KIOSK.add(PHONE); PHONE.position.set(0.05, 0.996, 0.27); PHONE.rotation.set(-Math.PI / 2, 0, 0.25);
/** draw the phone screen: pct = battery %, mode "fast" | "slow" | "data" (a red 'connected' banner) */
export function drawPhone(pct, mode) { const { c, g } = phoneT.userData; const w = c.width, h = c.height;
  const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, "#0d1b2e"); gr.addColorStop(1, "#1d0f2a"); g.fillStyle = gr; g.fillRect(0, 0, w, h);
  g.fillStyle = "#fff"; g.textAlign = "center"; g.font = "300 150px Arial"; g.fillText("19:12", w / 2, 330); g.font = "40px Arial"; g.fillStyle = "#c9d3e0"; g.fillText("Tuesday 14 May", w / 2, 400);
  const cx = w / 2, cy = 820, R = 170; g.lineWidth = 26; g.strokeStyle = "rgba(255,255,255,0.12)"; g.beginPath(); g.arc(cx, cy, R, 0, 7); g.stroke();
  g.strokeStyle = mode === "slow" ? "#ffb020" : "#3ddc84"; g.beginPath(); g.arc(cx, cy, R, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * pct / 100); g.stroke();
  g.fillStyle = "#fff"; g.font = "bold 110px Arial"; g.fillText(`${Math.floor(pct)}%`, cx, cy + 38);
  g.font = "bold 46px Arial"; g.fillStyle = mode === "slow" ? "#ffb020" : "#3ddc84"; g.fillText(mode === "slow" ? "Charging slowly" : "⚡ Charging", cx, cy + 290);
  if (mode === "data") { g.fillStyle = "#c62828"; g.fillRect(40, 1180, w - 80, 150); g.fillStyle = "#fff"; g.font = "bold 40px Arial"; g.fillText("USB connected", w / 2, 1245); g.font = "34px Arial"; g.fillText("Transferring files…", w / 2, 1300); }
  phoneT.needsUpdate = true; }
// the cable from port (row 0, col 1) to the phone; its plug slides into the port
export const KPLUG = makePlug(); KPLUG.scale.setScalar(1); KIOSK.add(KPLUG);
export const kCable = { mesh: null };
const kEnd = sh(new THREE.Mesh(new RoundedBoxGeometry(0.0085, 0.0065, 0.016, 3, 0.002), new THREE.MeshPhysicalMaterial({ color: 0xf4f4f1, roughness: 0.42, clearcoat: 0.35 }))); KIOSK.add(kEnd);
/** plug into port (row 0, col 1): ins 0..1 = how far it is pushed in; the cable droops to the phone's bottom edge */
export function kioskCable(ins) {
  const p = PORTS[1].position; KPLUG.rotation.set(0, Math.PI, 0); KPLUG.position.set(p.x, p.y, p.z + 0.0125 + (1 - ins) * 0.045);
  const s = KPLUG.position.clone().add(V(0, 0, 0.027)), e = V(0.068, 0.9985, 0.338);
  const cv = new THREE.CatmullRomCurve3([s, s.clone().add(V(0, -0.004, 0.025)), V(s.x + 0.08, 1.03, 0.2 + (1 - ins) * 0.03), V(0.15, 1.0, 0.28), V(0.15, 0.999, 0.38), V(0.1, 0.9985, 0.385), e.clone().add(V(0, 0, 0.012))]);
  if (kCable.mesh) { kCable.mesh.geometry.dispose(); KIOSK.remove(kCable.mesh); }
  kCable.curve = cv; kCable.mesh = sh(new THREE.Mesh(new THREE.TubeGeometry(cv, 90, 1.75 * mm, 12), cableMat)); KIOSK.add(kCable.mesh);
  kEnd.position.copy(e).add(V(0, 0, 0.004)); kEnd.rotation.set(0, 0.25, 0);
}

// ---------- data-blocker blister pack ($15) and a Kapton tape roll (≈2¢ a strip) ----------
export const SHOP = new THREE.Group(); SHOP.position.set(0, SURF, -0.03); DESK.add(SHOP); SHOP.visible = false;
const cardT = canvasTex(768, 1024, (g, w, h) => { g.fillStyle = "#eef1f5"; g.fillRect(0, 0, w, h); g.fillStyle = "#1a3a6b"; g.fillRect(0, 120, w, 230); g.fillStyle = "#fff"; g.textAlign = "center"; g.font = "bold 96px Arial"; g.fillText("USB DATA", w / 2, 220); g.fillText("BLOCKER", w / 2, 320);
  g.fillStyle = "#1a3a6b"; g.font = "bold 40px Arial"; g.fillText("CHARGE ONLY · NO DATA", w / 2, 960); g.beginPath(); g.arc(w / 2, 60, 26, 0, 7); g.fillStyle = "#c8cdd4"; g.fill(); });
const card = sh(new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.1, 0.0012), [matte(0xdfe3e8), matte(0xdfe3e8), matte(0xdfe3e8), matte(0xdfe3e8), new THREE.MeshStandardMaterial({ map: cardT, roughness: 0.5 }), matte(0xdfe3e8)]));
card.rotation.x = -Math.PI / 2 + 0.0; card.position.set(0, 0.0008, -0.04); SHOP.add(card);
const bubble = new THREE.Mesh(new RoundedBoxGeometry(0.04, 0.05, 0.016, 4, 0.006), new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.04, transparent: true, opacity: 0.22, clearcoat: 1, depthWrite: false })); bubble.rotation.x = -Math.PI / 2; bubble.position.set(0, 0.008, -0.028); SHOP.add(bubble);
const blk = makePlug(); blk.scale.setScalar(0.85); blk.rotation.y = Math.PI; blk.position.set(0, 0.0045, -0.04); SHOP.add(blk); blk.children.forEach((c) => { if (c.material === undefined) return; });
const tagMk = (txt, col) => { const t = canvasTex(512, 256, (g, w, h) => { g.fillStyle = col; g.beginPath(); g.roundRect(8, 8, w - 16, h - 16, 40); g.fill(); g.fillStyle = "#fff"; g.textAlign = "center"; g.font = "bold 150px Arial"; g.fillText(txt, w / 2, 185); });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(0.034, 0.017), new THREE.MeshBasicMaterial({ map: t, transparent: true, toneMapped: false })); m.rotation.x = -Math.PI / 2; return m; };
const t15 = tagMk("$15", "#d32f2f"); t15.position.set(0.04, 0.003, -0.1); t15.rotation.z = 0.15; SHOP.add(t15);
const roll = new THREE.Group(); roll.position.set(0, 0, 0.05); SHOP.add(roll);
const core = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.019, 0.012, 48, 1, true), matte(0xe9ddc6, 0.8, { side: THREE.DoubleSide }))); core.position.y = 0.006; roll.add(core);
const wound = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.012, 64), new THREE.MeshPhysicalMaterial({ color: 0xc8771a, roughness: 0.2, clearcoat: 1, transparent: true, opacity: 0.92 }))); wound.position.y = 0.006; roll.add(wound);
const holeR = new THREE.Mesh(new THREE.CylinderGeometry(0.0185, 0.0185, 0.0125, 48), matte(0x2a2c30)); holeR.position.y = 0.006; roll.add(holeR);
const t2 = tagMk("2¢", "#2e7d32"); t2.position.set(0.042, 0.013, 0.03); t2.rotation.z = -0.15; SHOP.add(t2);
