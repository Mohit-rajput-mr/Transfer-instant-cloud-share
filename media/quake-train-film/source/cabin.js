// CABIN: seat 7A, window side. A rounded Shinkansen window (≈ 0.6 m wide), side wall panels, the seat back in front with its
// fold-down tray, a 12 oz paper cup of coffee (real size: 9 cm rim, 11 cm tall) with a corrugated sleeve. The coffee is a
// liquid surface that tilts and sloshes (cabU.uTilt), outside the window the plain streams past at speed (cabU.uSpeed).
import { THREE, H } from "./kit/hd.js";
import { NOISE, texL, phMat, V } from "./common.js";
export const CABIN = new THREE.Group(); CABIN.visible = false; H.scene.add(CABIN);
export const cabU = { uT: { value: 0 }, uSpeed: { value: 89 }, uOff: { value: 0 } };
// ---- outside: the real aerial photo, seen from the side and smeared by speed (shader motion blur), sky above
const photo = texL.load("geo/paddy17.jpg"); photo.colorSpace = THREE.SRGBColorSpace; photo.wrapS = photo.wrapT = THREE.MirroredRepeatWrapping;
const sky = texL.load("kit/ph/qwantani_late_afternoon_puresky/sky_4k.jpg"); sky.colorSpace = THREE.SRGBColorSpace;
cabU.uPhoto = { value: photo }; cabU.uSky = { value: sky };
const outside = new THREE.Mesh(new THREE.PlaneGeometry(6, 4), new THREE.ShaderMaterial({ uniforms: cabU, depthWrite: false,
  vertexShader: `varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
  fragmentShader: `uniform sampler2D uPhoto, uSky; uniform float uOff, uSpeed; varying vec2 vU; ${NOISE}
  vec3 land(vec2 s){   // s.x along the track (m), s.y = depression angle → distance
    float hor = 0.535; if (s.y > hor) { return texture2D(uSky, vec2(0.62 + (vU.x - 0.5) * 0.08, 0.52 + (s.y - hor) * 1.2)).rgb * 1.1; }
    float dist = 11.0 / max(hor - s.y, 0.003) * 0.06;                     // viaduct 11 m up: closer ground lower in the window
    vec2 g = vec2(s.x, dist * 9.0 + 40.0);
    vec3 c = texture2D(uPhoto, g / 3824.0 + vec2(0.3, 0.55)).rgb; c = mix(vec3(dot(c, vec3(0.3,0.59,0.11))), c, 1.4) * 0.95;
    float fog = 1.0 - exp(-dist * 9.0 / 3500.0); return mix(c, vec3(0.8,0.84,0.9), fog * 0.85 + smoothstep(hor - 0.03, hor, s.y) * 0.3); }
  void main(){ vec3 acc = vec3(0.0);
    float hor = 0.535; float dist = 11.0 / max(hor - vU.y, 0.003) * 0.54;  // metres to that ground point
    float smear = uSpeed / 30.0 * 0.5 / max(dist, 1.0) * 18.0;               // nearer ground smears more (metres per shutter)
    for (int i = 0; i < 12; i++) { float k = float(i) / 11.0 - 0.5; acc += land(vec2(uOff + (vU.x - 0.5) * dist * 0.9 + k * smear, vU.y)); }
    vec3 c = acc / 12.0;
    gl_FragColor = vec4(c, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }` }));
outside.position.set(-1.2, 1.15, 0.2); outside.rotation.y = Math.PI / 2; CABIN.add(outside);
// ---- side wall with the window opening (rounded rectangle), window frame, sill
const wallM = new THREE.MeshStandardMaterial({ color: 0xe9e6df, roughness: 0.55 });
const wall = new THREE.Shape(); wall.moveTo(-3, -1); wall.lineTo(3, -1); wall.lineTo(3, 3); wall.lineTo(-3, 3); wall.lineTo(-3, -1);
const hole = new THREE.Path(); { const w = 0.31, h = 0.27, r = 0.09, cx = 0, cy = 1.15; hole.moveTo(cx - w + r, cy - h); hole.lineTo(cx + w - r, cy - h); hole.quadraticCurveTo(cx + w, cy - h, cx + w, cy - h + r); hole.lineTo(cx + w, cy + h - r); hole.quadraticCurveTo(cx + w, cy + h, cx + w - r, cy + h); hole.lineTo(cx - w + r, cy + h); hole.quadraticCurveTo(cx - w, cy + h, cx - w, cy + h - r); hole.lineTo(cx - w, cy - h + r); hole.quadraticCurveTo(cx - w, cy - h, cx - w + r, cy - h); }
wall.holes.push(hole);
const wg = new THREE.ExtrudeGeometry(wall, { depth: 0.12, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.035, bevelSegments: 4, curveSegments: 16 });
const wallMesh = new THREE.Mesh(wg, wallM); wallMesh.rotation.y = Math.PI / 2; wallMesh.position.set(-0.62, 0, 0.2); wallMesh.receiveShadow = true; CABIN.add(wallMesh);
// double glazing: a faint reflective pane in the hole
const glass = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.6), new THREE.MeshPhysicalMaterial({ color: 0xffffff, transmission: 0, transparent: true, opacity: 0.12, roughness: 0.05, metalness: 0, depthWrite: false }));
glass.rotation.y = Math.PI / 2; glass.position.set(-0.6, 1.15, 0.2); CABIN.add(glass);
// pull-down blind rolled up at the top of the window, a small sill
const blind = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.035, 0.66), new THREE.MeshStandardMaterial({ color: 0xcfc9bc, roughness: 0.8 })); blind.position.set(-0.52, 1.44, 0.2); CABIN.add(blind);
const sill = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.025, 1.4), new THREE.MeshStandardMaterial({ color: 0xd7d3ca, roughness: 0.4 })); sill.position.set(-0.5, 0.86, 0.2); CABIN.add(sill);
// ---- the seat in front (7A's view of 6A): upholstered back with a white headrest cover, the tray folded down
const fabric = phMat("denim_fabric", [3, 3], { color: 0x5a7fa8 }); fabric.roughness = 1;
import { RoundedBoxGeometry } from "./kit/hd.js";
const seat = new THREE.Group(); CABIN.add(seat); seat.position.set(-0.05, 0, -0.12);
const back = new THREE.Mesh(new RoundedBoxGeometry(0.5, 0.85, 0.16, 6, 0.06), fabric); back.position.set(0, 0.95, 0); back.castShadow = true; seat.add(back);
const shell = new THREE.Mesh(new RoundedBoxGeometry(0.5, 0.86, 0.05, 6, 0.02), new THREE.MeshStandardMaterial({ color: 0x8b8e93, roughness: 0.45 })); shell.position.set(0, 0.95, 0.09); seat.add(shell);
const cover = new THREE.Mesh(new RoundedBoxGeometry(0.42, 0.2, 0.172, 6, 0.04), new THREE.MeshStandardMaterial({ color: 0xf3f1ec, roughness: 0.9 })); cover.position.set(0, 1.27, 0.0); seat.add(cover);
// tray: 0.42 × 0.27 m, on two arms, horizontal at 0.72 m
export const TRAY_Y = 0.735;
const trayM = new THREE.MeshStandardMaterial({ color: 0xbfc0c0, roughness: 0.35 });
const tray = new THREE.Mesh(new RoundedBoxGeometry(0.42, 0.018, 0.27, 4, 0.008), trayM); tray.position.set(-0.05, TRAY_Y - 0.009, 0.135 - 0.12 + 0.12); tray.receiveShadow = true; CABIN.add(tray);
for (const s of [-1, 1]) { const arm = new THREE.Mesh(new THREE.BoxGeometry(0.015, 0.02, 0.26), trayM); arm.position.set(-0.05 + s * 0.215, TRAY_Y - 0.02, 0.12); CABIN.add(arm); }
const recess = new THREE.Mesh(new THREE.CircleGeometry(0.047, 48), new THREE.MeshStandardMaterial({ color: 0xa9aaaa, roughness: 0.5 })); recess.rotation.x = -Math.PI / 2; recess.position.set(-0.15, TRAY_Y + 0.0005, 0.17); CABIN.add(recess);
// ---- the cup: lathe profile (base 6 cm, rim 9 cm, 11 cm tall, rolled lip), paper; corrugated brown sleeve
export const CUP = new THREE.Group(); CUP.position.set(-0.15, TRAY_Y, 0.17); CABIN.add(CUP);
const prof = []; for (let i = 0; i <= 40; i++) { const k = i / 40; prof.push(new THREE.Vector2(0.03 + 0.015 * k, 0.11 * k)); }
const cupOut = new THREE.LatheGeometry(prof, 64);
const paper = new THREE.MeshPhysicalMaterial({ color: 0xf4f1ea, roughness: 0.6, sheen: 0.3, side: THREE.DoubleSide });
CUP.add(Object.assign(new THREE.Mesh(cupOut, paper), { castShadow: true }));
const lip = new THREE.Mesh(new THREE.TorusGeometry(0.0452, 0.0028, 10, 64), paper); lip.rotation.x = Math.PI / 2; lip.position.y = 0.11; CUP.add(lip);
const sleeveTex = (() => { const c = document.createElement("canvas"); c.width = 512; c.height = 64; const g = c.getContext("2d"); for (let x = 0; x < 512; x++) { const v = 128 + 70 * Math.sin(x * 0.75); g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(x, 0, 1, 64); } const t = new THREE.CanvasTexture(c); t.wrapS = THREE.RepeatWrapping; return t; })();
const sp = []; for (let i = 0; i <= 10; i++) { const k = 0.3 + 0.38 * (i / 10); sp.push(new THREE.Vector2(0.0315 + 0.015 * k, 0.11 * k)); }
const sleeve = new THREE.Mesh(new THREE.LatheGeometry(sp, 64), new THREE.MeshStandardMaterial({ color: 0x8a5a34, roughness: 0.85, bumpMap: sleeveTex, bumpScale: 2 })); CUP.add(sleeve);
const base = new THREE.Mesh(new THREE.CircleGeometry(0.03, 48), paper); base.rotation.x = -Math.PI / 2; base.position.y = 0.002; CUP.add(base);
// coffee surface: tilt (uTilt.xy, rad) + slosh waves (uSlosh), crema ring, window reflection highlight
export const coffeeU = { uTilt: { value: new THREE.Vector2(0, 0) }, uSlosh: { value: 0 }, uT: { value: 0 } };
const coffee = new THREE.Mesh(new THREE.CircleGeometry(0.0435, 64, 0), new THREE.ShaderMaterial({ uniforms: coffeeU,
  vertexShader: `uniform vec2 uTilt; uniform float uSlosh, uT; varying vec2 vP; varying vec3 vN;
    void main(){ vec3 p = position; vP = p.xy / 0.0435;
      float r = length(vP); float w = uSlosh * 0.004 * sin(r * 9.0 - uT * 22.0) * (0.4 + r);
      p.z += p.x * tan(uTilt.x) + p.y * tan(uTilt.y) + w;
      vN = normalize(vec3(-tan(uTilt.x) - uSlosh * 0.3 * cos(r * 9.0 - uT * 22.0) * vP.x, -tan(uTilt.y) - uSlosh * 0.3 * cos(r * 9.0 - uT * 22.0) * vP.y, 1.0));
      gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }`,
  fragmentShader: `varying vec2 vP; varying vec3 vN;
    void main(){ float r = length(vP);
      vec3 c = mix(vec3(0.05,0.022,0.01), vec3(0.16,0.08,0.035), smoothstep(0.75, 1.0, r));     // darker centre, crema at the wall
      vec3 n = normalize(vN); vec2 hl = n.xy * 6.0 + vec2(-0.35, 0.1);
      float win = smoothstep(0.22, 0.12, length(vec2(vP.x + 0.35 - hl.x * 0.4, vP.y * 0.8 - hl.y * 0.4)));                 // the bright window, reflected
      c += vec3(0.85,0.9,1.0) * win * 0.55 + vec3(1.0) * pow(max(n.y * 0.0 + 1.0 - length(n.xy) * 4.0, 0.0), 30.0) * 0.0;
      gl_FragColor = vec4(c, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` }));
coffee.rotation.x = -Math.PI / 2; coffee.position.y = 0.094; CUP.add(coffee);
// cabin light: soft daylight from the window + warm ceiling
export const winLight = new THREE.RectAreaLight ? null : null;
export const sunIn = new THREE.DirectionalLight(0xfff0dc, 2.0); sunIn.position.set(-3, 2.2, 0.9); sunIn.target.position.set(-0.15, TRAY_Y, 0.17); sunIn.castShadow = true;
sunIn.shadow.mapSize.set(1024, 1024); Object.assign(sunIn.shadow.camera, { left: -0.6, right: 0.6, top: 0.6, bottom: -0.6, near: 0.5, far: 6 }); sunIn.shadow.bias = -0.0005;
CABIN.add(sunIn, sunIn.target);
const ceil = new THREE.PointLight(0xffe2c0, 0.6, 4); ceil.position.set(0.4, 2.1, 0.5); CABIN.add(ceil);
