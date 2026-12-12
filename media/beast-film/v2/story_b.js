// Beats from "tyres" to the end (see story.js for the cast, props and helpers it passes in).
import { THREE, H } from "./kit/hd.js";
import { sky, ground, asphalt, MAT, cutAt, noCut, wheelSet, bodyDrop, xray, setSun } from "./world.js";
import { lookAt, handTo, curl, base } from "./cast.js";
const { V, clamp, lerp, smooth, ease, out, prog, win, at, end, fr, callout, title, hudEl, hudShow, flash } = H;
const PI = Math.PI;

export function more(C) {
  const { EXTRA, beat, EV, roll, sit, idle, sm, hash, burst, puff, shoot, scr, setTxt, beast, twin, sedan, chassis, VIP, AGENT, PED1, PED2, ring, bomb, plate, bolts, tanks, pipe, tubes, lens, fridge, SCALES, BUL, FIRE } = C;
  const W = beast.userData.W, FL = W.wheel_fl;   // front-left wheel: centre FL.c, radius FL.r
  const flc = () => FL.c.clone().add(beast.position);
  ring.visible = false; FL.spin.add(ring);       // the run-flat ring turns with the rim
  // the driver's window that opens 3 inches: its own clipped copy of the side-glass material
  let sideGlass = null; beast.traverse((o) => { if (o.isMesh && o.name.startsWith("side_glass")) sideGlass = o; });
  const winClip = MAT.glass.clone(); const WX0 = -0.56, WX1 = 0.2, WY1 = 1.58, GAP = 0.076;
  winClip.clippingPlanes = [new THREE.Plane(V(-1, 0, 0), WX0), new THREE.Plane(V(1, 0, 0), -WX1), new THREE.Plane(V(0, -1, 0), WY1 - GAP), new THREE.Plane(V(0, 0, 1), 0)]; winClip.clipIntersection = true;
  const gapM = new THREE.MeshBasicMaterial({ color: 0xffd24a, transparent: true, depthTest: false, side: THREE.DoubleSide }); const gapL = [0, 1].map(() => { const m = new THREE.Mesh(new THREE.PlaneGeometry(WX1 - WX0 - 0.04, 0.008), gapM); m.renderOrder = 60; H.scene.add(m); EXTRA.push(m); return m; });
  // paper bag (drive-through) held by the worker
  const bag = new THREE.Group(); { const m = new THREE.MeshStandardMaterial({ color: 0xb08a5a, roughness: 0.95 }); H.studio(m); const b = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.3, 0.14), m); b.castShadow = true; const f = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.05, 0.02), m); f.position.y = 0.17; bag.add(b, f); } H.scene.add(bag); EXTRA.push(bag);
  // height bars (sedan vs beast)
  const bar = (id, col) => hudEl(id, `<div style="position:absolute;left:0;top:0;bottom:0;width:6px;background:${col};border-radius:3px"></div><div style="position:absolute;left:0;top:0;width:36px;height:6px;background:${col}"></div><div style="position:absolute;left:0;bottom:0;width:36px;height:6px;background:${col}"></div><div id="${id}t" style="position:absolute;left:18px;top:50%;transform:translateY(-50%);font:800 46px/1 'D';color:#fff;white-space:nowrap;text-shadow:0 4px 14px rgba(0,0,0,.7)"></div>`, {});
  bar("hb1", "#9aa6b2"); bar("hb2", "#ff5a5a");
  const placeBar = (id, a, b, k, label) => { const [x1, y1] = scr(a), [, y2] = scr(b); hudShow(id, k, { left: `${x1}px`, top: `${Math.min(y1, y2)}px`, height: `${Math.abs(y1 - y2)}px`, width: "8px" }); setTxt(id + "t", label); };
  const tgtBox = (g, k) => { const b = new THREE.Box3().setFromObject(g); const cs = [V(b.min.x, b.min.y, b.min.z), V(b.max.x, b.max.y, b.max.z), V(b.min.x, b.max.y, b.max.z), V(b.max.x, b.min.y, b.min.z), V(b.min.x, b.min.y, b.max.z), V(b.max.x, b.max.y, b.min.z)].map(scr);
    const xs = cs.map((c) => c[0]), ys = cs.map((c) => c[1]); hudShow("target", k, { left: `${Math.min(...xs) - 20}px`, top: `${Math.min(...ys) - 20}px`, width: `${Math.max(...xs) - Math.min(...xs) + 40}px`, height: `${Math.max(...ys) - Math.min(...ys) + 40}px` }); };

  // ---- TYRES: they shoot the tyres; the front-left one goes flat
  beat("tyres", (t, k) => {
    beast.visible = true; const c = flc();
    H.move(t, at("tyres") - 0.2, end("tyres") + 0.3, [V(5.2, 0.9, -4.2), c.clone().add(V(-0.6, 0.2, 0)), 34], [V(4.7, 0.8, -3.8), c.clone().add(V(-0.5, 0.15, 0)), 32]);
    const flat = sm(t, EV.tyreShots[0], EV.tyreShots[1] + 0.9); wheelSet(beast, "wheel_fl", { flat }); bodyDrop(beast, 0.02 * flat); beast.userData.inner.rotation.x = -0.012 * flat;
    EV.tyreShots.forEach((t0, i) => { const h = c.clone().add(V(0.12 - i * 0.18, 0.12 - i * 0.05, -0.12)); if (t < t0 - 0.2) return; if (t < t0) shoot(BUL[i], h.clone().add(V(1.6, 0.4, -3)), h, prog(t, t0 - 0.2, t0));
      else { for (let j = 0; j < 8; j++) { const dt = t - t0; if (dt > 1.2) break; puff(h.clone().add(V(0.05 * j * dt * 3, 0.03 * j * dt, -0.15 * j * dt * 2)), 0.08 + dt * 0.5, 0xdadde0, 0.35 * (1 - dt / 1.2)); } } });
  });
  // ---- RUN-FLAT: a steel ring inside the tyre (section), then the car drives on, flat
  beat("runflat", (t, k) => {
    beast.visible = true; ring.visible = true;
    if (t < EV.driveOn) {
      const c = flc(); cutAt(V(0, 0, 1), V(0, 0, c.z + 0.005));
      ring.scale.setScalar(t < EV.ringIn ? 0.001 : 0.6 + 0.4 * out(clamp((t - EV.ringIn) / 0.5)));
      const flat = t < EV.flatRun ? 1 - 0.85 * sm(t, at("runflat"), EV.ringIn) : 0.15 + 0.85 * sm(t, EV.flatRun, EV.flatRun + 0.8);
      wheelSet(beast, "wheel_fl", { flat, roll: 0.6 * Math.max(0, t - EV.flatRun) }); bodyDrop(beast, 0.02 * flat);
      H.move(t, at("runflat") - 0.2, EV.driveOn, [V(c.x + 0.9, 0.95, -5.6), c.clone().add(V(-0.3, 0.15, 0)), 32], [V(c.x + 0.7, 0.85, -5.0), c.clone().add(V(-0.2, 0.1, 0)), 32], 0.2);
      callout("ring", t, EV.ringIn + 0.3, EV.driveOn, c.clone().add(V(0, 0.26, -0.01)), 300, 560);
    } else { // outside, rolling on: the flat tyre rides on its ring
      const d = 4.2 * Math.max(0, t - EV.driveOn) ** 1.15; beast.position.x = d; roll(beast, d, { wheel_fl: 1 }); bodyDrop(beast, 0.02); beast.userData.inner.rotation.x = -0.012;
      const c = flc(); H.move(t, EV.driveOn, end("runflat") + 0.4, [V(d + 3.2, 0.7, -4.2), c.clone().add(V(-0.6, 0.2, 0)), 34], [V(d + 4.4, 0.8, -4.6), c.clone().add(V(-0.4, 0.25, 0)), 34], 0.4);
    }
  });
  // ---- BOMB: something is waiting in the road
  beat("bomb", (t, k) => {
    beast.visible = true; bomb.visible = true; bomb.position.set(0, 0, 0); bomb.userData.led.visible = (t * 3) % 1 < 0.5;
    const d = -14 + 10.5 * out(prog(t, at("bomb") - 0.25, end("bomb") + 0.2)); beast.position.x = d; roll(beast, d);
    H.move(t, at("bomb") - 0.25, end("bomb") + 0.2, [V(3.6, 0.32, 2.2), V(-4, 0.45, 0), 36], [V(3.3, 0.3, 2.0), V(-2, 0.45, 0), 36], 0.2);
  });
  // ---- PLATE: a steel plate under the floor (x-ray), then the blast is pushed out to the sides
  beat("plate", (t, k) => {
    beast.visible = true; plate.visible = true; bolts.visible = true; bomb.visible = t < EV.bombBoom;
    const pin = out(prog(t, EV.plateUp, EV.plateUp + 1.0)); plate.position.set(-0.05, 0.255, -3.2 * (1 - pin)); plate.rotation.set(0, 0, 0);
    const bm = new THREE.Matrix4(); for (let i = 0; i < 24; i++) { const x = -1.95 + (i % 12) * 0.355, z = i < 12 ? -0.8 : 0.8; bm.makeTranslation(x - 0.05, 0.285, z - 3.2 * (1 - pin)); bolts.setMatrixAt(i, bm); } bolts.instanceMatrix.needsUpdate = true; bolts.count = Math.round(24 * sm(t, EV.plateUp + 0.9, EV.plateUp + 1.6));
    if (t < EV.bombBoom - 0.3) {
      xray(beast, true); H.move(t, at("plate") - 0.2, EV.bombBoom, [V(0.8, 1.3, -9.5), V(0, 0.6, 0), 36], [V(0.6, 1.1, -8.8), V(0, 0.55, 0), 36]);
      callout("plate", t, EV.plateUp + 0.8, EV.bombBoom - 0.3, V(1.2, 0.255, -0.87), 700, 1060);
    } else { // front, low: fire goes out sideways under the plate
      H.move(t, EV.bombBoom - 0.3, end("plate") + 0.3, [V(7.2, 0.55, 0.3), V(0, 0.45, 0), 40], [V(8.0, 0.65, 0.4), V(0, 0.5, 0), 42], 2.5);
      const dt = t - EV.bombBoom;
      if (dt > 0) { const jolt = 0.08 * Math.exp(-dt * 3) * Math.sin(dt * 14) + 0.05 * Math.exp(-dt * 6); bodyDrop(beast, -jolt); beast.userData.inner.rotation.x = 0.01 * Math.sin(dt * 11) * Math.exp(-dt * 3);
        FIRE.position.set(0, 0.15, 0); FIRE.intensity = 60 * Math.exp(-dt * 2.2); flash(t, EV.bombBoom, 0.7, 2.5, "#ffd9a0");
        for (let i = 0; i < 90; i++) { const s = i % 2 ? 1 : -1, d0 = hash(i, 3) * 0.18, tt = dt - d0; if (tt < 0) continue; const sp = 3.5 + hash(i, 4) * 4.5, x = (hash(i, 5) - 0.5) * 4.2;
          const r = sp * tt * Math.exp(-tt * 0.9), z = s * (0.2 + r), y = 0.12 + Math.min(0.12, tt * 2) + Math.max(0, r - 1.1) * 0.55 + tt * tt * 0.5 * hash(i, 6);
          const life = clamp(1 - tt / (2.2 + hash(i, 7)));
          if (life <= 0) continue; const hot = clamp(1 - tt * 1.6); puff(V(x, y, z), 0.6 + tt * 1.6 + hash(i, 8) * 0.5, hot > 0.3 ? 0xffa040 : 0x4a4540, (hot > 0.3 ? 0.85 : 0.4) * life, hot > 0.3); }
        burst(t, EV.bombBoom, V(0, 0.15, 0), V(0, 0.4, 0), 50, { spread: 3, g: 9.8, size: 1.4, seed: 40, life: 2.5 }); }
    }
  });
  // ---- GAS: a green cloud rolls in
  const gasAt = (i, t) => { const t0 = EV.gasIn - 0.6 + hash(i, 1) * 1.2, dt = Math.max(0, t - t0); const x = (hash(i, 2) - 0.5) * 9, z0 = 9 + hash(i, 3) * 4; let z = z0 - dt * (1.7 + hash(i, 4) * 0.6); const y = 0.2 + hash(i, 5) * 1.6 + dt * 0.05;
    return { p: V(x, y, z), s: 0.9 + dt * 0.25 + hash(i, 6) * 0.8, o: clamp(dt / 0.8) * 0.3 }; };
  const gasCloud = (t, stop) => { for (let i = 0; i < 110; i++) { const g = gasAt(i, t); if (stop && Math.abs(g.p.x) < 3.1 && g.p.y < 2.0) { const lim = 1.25 + hash(i, 9) * 0.4; if (g.p.z < lim) { const over = lim - g.p.z; g.p.z = lim + over * 0.08; g.p.x += Math.sign(g.p.x || 1) * over * 0.6; g.p.y += over * 0.25; } }
     const dc = g.p.distanceTo(H.cam.position); if (dc < 2.5) continue; puff(g.p, g.s * 1.3, 0x9fe05a, g.o * 1.2 * clamp((dc - 2.5) / 2)); } };
  beat("gas", (t, k) => { beast.visible = true; H.move(t, at("gas") - 0.25, end("gas") + 0.3, [V(6.5, 1.7, -6.5), V(0, 0.8, -1.5), 40], [V(5.8, 1.6, -5.8), V(0, 0.8, -1.2), 40]); gasCloud(t, false); });
  // ---- SEAL: the cabin is airtight; the car brings its own air
  beat("seal", (t, k) => {
    beast.visible = true;
    if (k < 0.48) { H.move(t, at("seal") - 0.25, fr("seal", 0.48), [V(5.8, 1.6, -5.8), V(0, 0.8, -1.2), 40], [V(5.4, 1.6, -5.6), V(0, 0.9, -0.8), 38]); gasCloud(t, true); callout("seal", t, EV.sealClose, fr("seal", 0.48), V(0.1, 1.45, -0.75), 330, 640); }
    else { xray(beast, true); tanks.visible = pipe.visible = true; tanks.position.set(-2.3, 0.95, 0); H.move(t, fr("seal", 0.48), end("seal") + 0.3, [V(-6.4, 2.2, -3.8), V(-1.3, 0.85, 0), 36], [V(-5.8, 2.0, -3.3), V(-1.3, 0.85, 0), 36]);
      const cv = pipe.geometry.parameters.path; for (let i = 0; i < 14; i++) { const u = ((t * 0.5 + i / 14) % 1); puff(cv.getPointAt(u), 0.06, 0x7fc4ff, 0.8, true); }
      callout("tank", t, fr("seal", 0.52), end("seal") + 0.3, V(-2.3, 1.05, -0.3), 300, 700); }
  });
  // ---- WINDOW: sealed shut; only the driver's opens, three inches
  beat("window", (t, k) => {
    beast.visible = true;
    const open = sm(t, EV.winDown - 0.2, EV.winDown + 0.8); if (sideGlass) { sideGlass.material = winClip; winClip.clippingPlanes[2].constant = (WY1 - GAP * open) + (open < 0.01 ? 5 : 0); }
    if (k < 0.72) { H.move(t, at("window") - 0.25, fr("window", 0.72), [V(-0.9, 1.6, -5.6), V(-0.5, 1.3, -0.75), 36], [V(-0.5, 1.55, -4.6), V(-0.2, 1.38, -0.75), 32]);
      const [lx, ly] = scr(V(-1.25, 1.35, -0.78)); hudShow("lock", win(t, at("window"), EV.winDown - 0.3), { left: `${lx - 150}px`, top: `${ly - 50}px` });
      hudShow("three", win(t, EV.winDown + 0.4, fr("window", 0.72) + 0.2)); if (open > 0.02) gapL.forEach((m, i) => { m.visible = true; m.position.set((WX0 + WX1) / 2, WY1 - (i ? GAP * open : 0.005), -0.8); gapM.opacity = win(t, EV.winDown, fr("window", 0.72) + 0.2); }); }
    else { // the drive-through bag does not fit through the gap
      H.move(t, fr("window", 0.72), end("window") + 0.3, [V(0.9, 1.6, -3.2), V(-0.2, 1.45, -1.0), 34], [V(0.8, 1.55, -3.0), V(-0.2, 1.45, -1.0), 32]);
      const bump = t < EV.bagBump ? out(prog(t, fr("window", 0.72), EV.bagBump)) : 1 - 0.35 * Math.sin(clamp((t - EV.bagBump) / 0.5) * PI);
      const bp = V(-0.2, 1.53, -1.15 + 0.3 * (1 - bump)); bag.visible = true; bag.position.copy(bp); bag.rotation.set(0.05, 0.1, 0.12 * (t > EV.bagBump ? Math.sin((t - EV.bagBump) * 12) * Math.exp(-(t - EV.bagBump) * 4) : 0));
      idle(PED2, t, V(-0.25, 0, -1.75), 0); PED2.root.updateMatrixWorld(true); handTo(PED2, "R", bp.clone().add(V(0.13, 0.05, -0.02)), V(0, 0.2, 1), V(-1, 0, 0), V(0.6, -1, -0.3)); curl(PED2, "R", 0.8); lookAt(PED2, V(-0.2, 1.5, -0.7), 1);
      const [nx, ny] = scr(bp.clone().add(V(0, 0.32, 0))); hudShow("no", win(t, EV.bagBump, end("window") + 0.4), { left: `${nx - 70}px`, top: `${ny - 200}px` });
    }
  });
  // ---- WEIGHT: under two tonnes vs about nine
  beat("weight", (t, k) => {
    sedan.visible = beast.visible = true; for (const s of SCALES) s.visible = true;
    SCALES[0].position.set(0, 0.03, -2.8); SCALES[1].position.set(0, 0.03, 0.4); sedan.position.set(0, 0.06, -2.8); beast.position.set(0, 0.06, 0.4);
    H.move(t, at("weight") - 0.25, end("weight") + 0.3, [V(9.5, 3.4, -7.5), V(0, 0.7, -1.2), 38], [V(8.6, 3.1, -6.8), V(0, 0.7, -1.2), 38]);
    const w1 = 1.5 * out(prog(t, EV.w1, EV.w1 + 0.8)), w2 = 9.1 * out(prog(t, EV.w2, EV.w2 + 1.6));
    const [x1, y1] = scr(V(0, 2.0, -2.8)), [x2, y2] = scr(V(0, 2.3, 0.4));
    hudShow("w1", win(t, EV.w1 - 0.1, end("weight") + 0.4), { left: `${x1 - 120}px`, top: `${y1 - 70}px` }); setTxt("w1v", `${w1.toFixed(1)} t`);
    hudShow("w2", win(t, EV.w2 - 0.1, end("weight") + 0.4), { left: `${x2 - 120}px`, top: `${y2 - 70}px` }); setTxt("w2v", t > EV.w2 + 1.6 ? "≈ 9 t" : `${w2.toFixed(1)} t`);
    if (t > EV.w2) { const d = 0.05 * sm(t, EV.w2, EV.w2 + 1.6); bodyDrop(beast, d); for (const kk of ["wheel_fl", "wheel_fr", "wheel_bl", "wheel_br"]) wheelSet(beast, kk, { flat: 0.3 * sm(t, EV.w2, EV.w2 + 1.6) }); }
  });
  // ---- SINK: springs and tyres give up, the car settles onto the road
  beat("sink", (t, k) => {
    beast.visible = true; const s = Math.pow(prog(t, EV.sinkGo, EV.sinkHit), 2.2); const settle = t > EV.sinkHit ? 0.012 * Math.sin((t - EV.sinkHit) * 18) * Math.exp(-(t - EV.sinkHit) * 5) : 0;
    bodyDrop(beast, 0.05 + 0.22 * s - settle); for (const kk of ["wheel_fl", "wheel_fr", "wheel_bl", "wheel_br"]) wheelSet(beast, kk, { flat: 0.3 + 0.7 * s });
    H.move(t, at("sink") - 0.25, end("sink") + 0.3, [V(1.4, 1.1, -15.5), V(0, 0.6, 0), 34], [V(1.1, 0.95, -14.5), V(0, 0.55, 0), 34], 0.3);
    if (t > EV.sinkHit) { for (let i = 0; i < 6; i++) burst(t, EV.sinkHit + i * 0.02, V(-2 + i * 0.8, 0.03, -0.7), V(0, 1.2, -0.8), 10, { spread: 0.8, size: 0.5, seed: 60 + i, life: 0.9 });
      for (let i = 0; i < 26; i++) { const dt = t - EV.sinkHit - hash(i) * 0.2; if (dt < 0) continue; puff(V(-2.6 + hash(i, 2) * 5.2, 0.08 + dt * 0.25, -0.95 - dt * 0.6 * hash(i, 3)), 0.3 + dt * 0.9, 0x9a948c, 0.3 * clamp(1 - dt / 2.2)); } flash(t, EV.sinkHit, 0.25, 4); }
  });
  // ---- TRUCK: lift the body: underneath, a heavy truck's frame, engine and wheels
  const CH = { frame: V(-1.3, 0.6, -0.42), engine: V(1.85, 0.7, 0), wheel: V(-1.75, 0.4, -0.85) };
  beat("truck", (t, k) => {
    beast.visible = true; chassis.visible = true;
    const lift = sm(t, EV.bodyUp, EV.bodyUp + 1.2) * (1 - sm(t, EV.bodyDown, EV.bodyDown + 1.1)); bodyDrop(beast, -(1.5 * lift + 0.12 * sm(t, EV.bodyDown, EV.bodyDown + 1.1)));
    for (const w of Object.values(W)) w.pv.visible = t < EV.bodyUp + 0.6; chassis.position.set(-9 * (1 - out(prog(t, EV.bodyUp + 0.5, EV.bodyUp + 1.8))), 0, 0);
    if (t > EV.bodyUp + 0.5) xray(beast, true);
    H.move(t, at("truck") - 0.25, end("truck") + 0.3, [V(6.6, 2.6, -6.4), V(0, 1.0, 0), 40], [V(5.6, 2.2, -5.6), V(0, 0.9, 0), 40]);
    callout("frame", t, fr("truck", 0.4), EV.bodyDown + 0.4, CH.frame, 300, 1100); callout("engine", t, fr("truck", 0.52), EV.bodyDown + 0.4, CH.engine, 780, 620); callout("wheels", t, fr("truck", 0.64), EV.bodyDown + 0.4, CH.wheel, 760, 1180);
  });
  // ---- HIGH: it stands tall; a truck wearing a suit
  beat("high", (t, k) => {
    sedan.visible = beast.visible = true; sedan.position.set(0, 0, -2.5); beast.position.set(0, 0, 0.3); for (const kk of ["wheel_fl", "wheel_fr", "wheel_bl", "wheel_br"]) wheelSet(beast, kk, {}); bodyDrop(beast, -0.06);
    idle(VIP, t, V(1.4, 0, 1.75), PI + 0.6); lookAt(VIP, V(0.5, 1.6, 0.3), 0.8);
    if (k < 0.52) { H.move(t, at("high") - 0.25, fr("high", 0.52), [V(15.5, 1.1, -0.9), V(0, 0.9, -0.9), 30], [V(14.6, 1.1, -0.9), V(0, 0.9, -0.9), 30], 0.4);
      const kk = win(t, at("high") + 0.2, fr("high", 0.52) + 0.2); placeBar("hb1", V(2.5, 0, -3.5), V(2.5, sedan.userData.size.y, -3.5), kk, `${sedan.userData.size.y.toFixed(1)} m`); placeBar("hb2", V(2.9, 0, 1.4), V(2.9, beast.userData.size.y + 0.06, 1.4), kk, `${(beast.userData.size.y + 0.06).toFixed(1)} m`); }
    else { H.move(t, fr("high", 0.52), end("high") + 0.3, [V(6.6, 1.35, 3.9), V(1.2, 1.05, 1.0), 34], [V(6.0, 1.3, 3.6), V(1.2, 1.05, 1.0), 32], 0.4); title(t, fr("high", 0.55), end("high") + 0.3, "Under the suit", "A truck"); }
  });
  // ---- SPOT: easy to spot; everyone turns to look
  beat("spot", (t, k) => {
    beast.visible = true; const d = -13 + 15 * prog(t, at("spot") - 0.25, end("spot") + 0.3); beast.position.set(d, 0, -0.6); roll(beast, d);
    const peds = [[PED1, V(-4, 0, 3.0)], [PED2, V(-0.5, 0, 3.3)], [AGENT, V(2.6, 0, 2.9)]];
    for (const [P, p] of peds) { idle(P, t + p.x, p, PI); lookAt(P, beast.position.clone().add(V(0, 1, 0)), sm(t, at("spot") + 0.5 + p.x * 0.1, at("spot") + 1.5 + p.x * 0.1)); }
    H.move(t, at("spot") - 0.25, end("spot") + 0.3, [V(9, 4.2, 9), V(-1.5, 0.9, 0), 40], [V(8.4, 3.9, 8.4), V(0, 0.9, 0), 40]);
    tgtBox(beast, win(t, fr("spot", 0.45), end("spot") + 0.3));
  });
  // ---- TWIN: an identical car; they swap places; which one?
  beat("twin", (t, k) => {
    beast.visible = twin.visible = true; const base0 = -12 + 4.5 * (t - at("twin")); const p = sm(t, EV.twinSwap, EV.twinSwap + 2.0);
    const xa = base0 + 6.8 * Math.sin(PI * p), za = lerp(-1.5, 1.5, p), xb = base0, zb = lerp(1.5, -1.5, p);
    beast.position.set(xa, 0, za); twin.position.set(xb, 0, zb); roll(beast, xa); roll(twin, xb);
    const dp = 0.5 * PI * Math.sin(PI * p); beast.rotation.y = -Math.atan2(3.0 * dp * (p > 0 && p < 1 ? 1 : 0) * 0.15, 1); twin.rotation.y = Math.atan2(3.0 * dp * (p > 0 && p < 1 ? 1 : 0) * 0.15, 1);
    H.look(V(base0 + 2.0, 3.0, -12.5), V(base0 + 1.2, 0.7, 0), 40);
    for (const [id, g, d] of [["qa", beast, 0], ["qb", twin, 0.08]]) { const [qx, qy] = scr(g.position.clone().add(V(0, 2.6, 0))); hudShow(id, win(t, fr("twin", 0.7 + d), end("twin") + 0.3), { left: `${qx - 40}px`, top: `${qy - 150}px` }); }
  });
  // ---- EXTRAS: night vision, tear gas, a fridge with your own blood
  beat("extras", (t, k) => {
    beast.visible = true;
    if (k < 0.34) { lens.visible = true; lens.position.set(2.79, 0.72, -0.32); lens.children[1].material.color.setScalar(0).setRGB(0.24, 1, 0.55).multiplyScalar(1.2 + 0.8 * Math.sin(t * 6));
      H.move(t, at("extras") - 0.25, fr("extras", 0.34), [V(5.0, 1.05, -2.2), V(2.6, 0.75, -0.3), 32], [V(4.6, 0.95, -1.9), V(2.6, 0.75, -0.3), 30]); callout("nv", t, EV.nvOn + 0.3, fr("extras", 0.34), V(2.81, 0.72, -0.32), 330, 760); }
    else if (k < 0.64) { tubes.visible = true; tubes.position.set(2.72, 0.5, 0);
      H.move(t, fr("extras", 0.34), fr("extras", 0.64), [V(7.4, 1.5, -5.0), V(2.6, 0.9, 0), 38], [V(7.0, 1.45, -4.6), V(2.6, 0.9, 0), 38]); callout("gasl", t, fr("extras", 0.36), fr("extras", 0.64), V(2.75, 0.56, -0.52), 330, 1120);
      EV.gasFire.forEach((t0, j) => { for (let i = 0; i < 3; i++) { const s = j ? 1 : -1, dt = t - t0 - i * 0.06; if (dt < 0) continue; const p0 = V(2.8, 0.56 + i * 0.065, s * 0.52); const v = V(4.5, 3.2, s * 1.6);
        const q = p0.clone().addScaledVector(v, dt); q.y -= 4.9 * dt * dt; if (q.y < 0.05) q.y = 0.05; for (let n = 0; n < 6; n++) { const a = Math.max(0, dt - n * 0.08); const qq = p0.clone().addScaledVector(v, a); qq.y = Math.max(0.05, qq.y - 4.9 * a * a); puff(qq, 0.15 + (dt - a) * 1.8, 0xf2f2ee, 0.45 * clamp(1 - (dt - a) / 2.5)); } } }); }
    else { xray(beast, true); fridge.visible = true; fridge.position.set(-2.3, 0.95, 0); fridge.rotation.y = PI;
      H.move(t, fr("extras", 0.64), end("extras") + 0.3, [V(-6.0, 1.9, -3.4), V(-2.1, 0.95, 0), 34], [V(-5.4, 1.75, -3.0), V(-2.1, 0.95, 0), 32]); callout("fridge", t, EV.fridgeOpen, end("extras") + 0.3, V(-2.3, 1.0, -0.25), 320, 640); }
  });
  // ---- BEAST: hero shot and the name
  beat("beast", (t, k) => {
    beast.visible = true; idle(AGENT, t, V(-1.3, 0, -1.55), PI); lookAt(AGENT, V(-1.3, 1.6, -6), 0.4);
    const a = lerp(2.25, 1.65, ease(prog(t, at("beast") - 0.25, H.LINES.duration))); H.look(H.orbitP(V(0.3, 0.75, 0), a, lerp(7.6, 6.6, prog(t, at("beast"), H.LINES.duration)), -0.25).add(V(0, 0.15, 0)), V(0.3, 0.85, 0), 34);
    title(t, EV.titleIn, end("beast") + 0.8, "The President's car", "The Beast");
  });
}
