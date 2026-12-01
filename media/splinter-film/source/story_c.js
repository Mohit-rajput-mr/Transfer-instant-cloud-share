
// =====================================================================================================================
// OVERLAYS
// =====================================================================================================================
H.callouts({ cSpl: ["Splinter", "#e0b07a", "a shard of wood"], cEpi: ["Epidermis", "#f2c9a8", "outer skin"], cDer: ["Dermis", "#f4a6b0", ""], cDuct: ["Blood vessels", "#ff8080", ""], cBone: ["Fat", "#ffd36a", ""],
  cDeep: ["Too deep to grab", "#ff8a7a", ""], cBac: ["Germs", "#8fe36a", "from the wood"], cWbc: ["White blood cells", "#fff2c8", "fight the germs"], cPus: ["Pus", "#f6e08a", "cells + fluid"],
  cWall: ["Walled off", "#e59bb0", ""], cPress: ["Pressure", "#bfe4ff", "pushes it up"], cTw: ["Tweezers", "#dfe6ee", ""] });
const pill = (s) => `<div style="padding:12px 22px;border-radius:30px;background:rgba(8,10,16,.72);border:1.5px solid rgba(255,255,255,.25);font:700 26px M;letter-spacing:.14em;color:#e8edf2">${s}</div>`;
const center = (h) => `<div style="width:1080px;text-align:center">${h}</div>`;
const card = (a, b, c = "#fff", id = "") => `<div style="width:1080px;text-align:center"><div style="display:inline-block;padding:18px 28px;border-radius:22px;background:rgba(8,10,16,.78);border:1.5px solid rgba(255,255,255,.2)"><div style="font:700 24px M;letter-spacing:.16em;color:#aab3bd">${a}</div><div ${id ? `id="${id}"` : ""} style="font:900 60px D;font-stretch:112%;color:${c};margin-top:6px">${b}</div></div></div>`;
hudEl("inside", center(pill("INSIDE THE FINGERTIP · NOT TO SCALE")), { left: "0px", top: "1120px" });
hudEl("st1", card("STEP 1", "INFECTION", "#8fe36a"), { left: "0px", top: "170px" });
hudEl("st2", card("STEP 2", "PUS", "#f6e08a"), { left: "0px", top: "170px" });
hudEl("st3", card("STEP 3", "PRESSURE", "#bfe4ff"), { left: "0px", top: "170px" });
hudEl("healed", card("WEEKS LATER", "HEALED", "#a8f0c6"), { left: "0px", top: "170px" });
hudEl("day", card("DAYS LATER", "DAY 2", "#fff", "dayN"), { left: "0px", top: "170px" });

// =====================================================================================================================
// THE FILM
// =====================================================================================================================
const A = at, E = end; window.ENDIN = 1.1; window.FADEOUT = 1.8;   // a soft ending: the end card eases in, the picture fades out slowly
function sets(s) { SPL.scale.set(1, 1, 1); STUB.visible = false; NAIL.visible = true; const hand = s === "hand"; HAND.visible = hand; SPL.visible = hand; WALL.visible = s === "wall"; if (s === "wall") HAND.visible = SPL.visible = true;
  SET.visible = s === "top" || s === "cut"; TWZ.visible = false; TOPU.uCut.value = s === "cut" ? 1 : 0; SECTION.visible = SIDES.visible = s === "cut";
  for (const o of [BAC, WBC, VESS]) o.visible = s === "cut"; NUC.visible = false; BG.material.uniforms.uSpace.value = s === "cut" ? 1 : 0; if (s !== "cut") for (const o of [POCKET, WALLC, ARROWS]) o.visible = false;
  scene.background = null; BG.visible = true; if (SET.visible) camRange(0.05, 400); else camRange(0.002, 20); }
function lightHand() { H.key.color.set(0xfff1e2); H.key.intensity = 3.2; H.key.position.set(0.25, 0.3, 0.35); H.key.target.position.set(0, 0, 0); H.key.castShadow = true;
  const s = H.key.shadow.camera; Object.assign(s, { left: -0.08, right: 0.08, top: 0.08, bottom: -0.08, near: 0.05, far: 2 }); s.updateProjectionMatrix();
  H.hemi.color.set(0xa8cfff); H.hemi.groundColor.set(0x6a4a3a); H.hemi.intensity = 0.6; H.envK.value = 0.6; H.rimA.intensity = 1.0; H.rimB.intensity = 0.6; }
function lightSet() { H.key.color.set(0xfff2e6); H.key.intensity = 3.0; H.key.position.copy(SW(14, 26, 20)); H.key.target.position.copy(SW(0, -2, 0)); H.key.castShadow = true;
  const s = H.key.shadow.camera; Object.assign(s, { left: -25, right: 25, top: 25, bottom: -25, near: 1, far: 120 }); s.updateProjectionMatrix();
  H.hemi.color.set(0xb0d0ff); H.hemi.groundColor.set(0x5a3030); H.hemi.intensity = 0.55; H.envK.value = 0.7; H.rimA.intensity = 0.9; H.rimB.intensity = 0.6; }
const qTw = (tilt = 0.25, yaw = 0) => new THREE.Quaternion().setFromEuler(new THREE.Euler(tilt, yaw, 0));

const SL = { x: 0.0045, tipZ: 0.0085, ent: 0.68, a1: 0.8 };   // the plank sliver: side offset, where its tip ends under the pad, entry point along it, angle once in the skin
H.frame("", async (t) => {
  H.cam.up.set(0, 1, 0); H.zoom = 1; H.bloom.strength = 0.22; H.grade.uniforms.uVig.value = 0.3;
  // ---------- one timeline for every state (the sound script copies these times) ----------
  const T = { catchA: 1.15, awayA: 1.7, upA: 2.3, twIn: 2.6, twGrab: 3.35, twOut: 4.6, shalA: A("a1"), shalGrab: A("a1") + 2.6, shalOut: A("a1") + 4.6, deepA: A("l2"), tryA: A("l2") + 2.6, tryGrab: A("l2") + 3.6,
    bactA: A("a2"), swellA: A("l3"), pusA: A("l3") + 3.0, cellsA: A("a3"), pressA: A("l4"), wallA: A("a4"), breakA: A("a4") + 3.6, outA: A("l5"), pluck: A("l5") + 3.4, healA: A("l5") + 4.6, handA: A("a5"), clA: A("cl"), clB: A("cl") + 3.7 };
  SS.shallow = t < T.deepA ? 1 : 0;
  SS.splD = SS.shallow ? -0.3 : lerp(-0.3, 0.35, smooth(prog(t, T.deepA + 0.2, T.deepA + 2.2)));
  SS.splA = SS.shallow ? 0.18 : lerp(0.18, 1.3, smooth(prog(t, T.deepA + 0.2, T.deepA + 2.2)));
  SS.bact = prog(t, T.bactA + 0.5, T.swellA + 1); SS.wbc = prog(t, T.pusA, T.cellsA + 6); SS.pocket = smooth(prog(t, T.cellsA + 1, T.pressA + 3)) * (1 - smooth(prog(t, T.outA + 1, T.healA)));
  SS.press = win(t, T.pressA + 0.3, T.breakA, 0.5, 0.5); SS.wall = smooth(prog(t, T.wallA + 0.3, T.wallA + 2.5)) * (1 - smooth(prog(t, T.outA, T.healA)));
  SS.spl = smooth(prog(t, T.pressA + 1, T.breakA + 1.0)) * 0.6 + smooth(prog(t, T.outA, T.pluck)) * 0.28;
  SS.dome = (smooth(prog(t, T.swellA - 0.2, T.swellA + 2.6)) * 1.2 + smooth(prog(t, T.cellsA, T.pressA + 2)) * 0.8 + smooth(prog(t, T.pressA, T.breakA)) * 0.35) * (1 - 0.88 * smooth(prog(t, T.pluck, T.healA + 2.5)));
  TOPU.uRed.value = smooth(prog(t, T.swellA, T.swellA + 2.5)) * (1 - 0.85 * smooth(prog(t, T.pluck, T.healA + 2.5))); TOPU.uWhite.value = smooth(prog(t, T.wallA + 2, T.breakA + 1)) * (1 - smooth(prog(t, T.pluck - 1, T.pluck + 0.5)));
  TOPU.uShadow.value = 0 * (t > T.deepA ? 1 : 0) * (1 - smooth(prog(t, T.swellA + 1, T.swellA + 3)));
  SECU.uDome.value = SS.dome; SECU.uInfl.value = smooth(prog(t, T.bactA + 2, T.swellA + 2)) * (1 - 0.8 * smooth(prog(t, T.pluck, T.healA + 2)));
  const sp = placeSplinter(); let exitP = sp.top.clone(), out0 = false; for (let i = 0; i <= 60; i++) { const q = sp.top.clone().lerp(sp.bot, i / 60); if (q.y <= domeH(q.x, 0)) { exitP = q; out0 = i > 0; break; } }
  // the entry wound: a dimple and a dark hole where the splinter went in (gone once the swelling takes over / after it is out)
  const inK = (SS.shallow ? 0.35 : smooth(prog(t, T.deepA + 0.3, T.deepA + 2.2))) * (1 - smooth(prog(t, T.swellA - 0.2, T.swellA + 1.5))) * (t < T.clA ? 1 : 0);
  SS.dip = 0.4 * inK; SS.dipX = exitP.x; SECU.uDip.value = SS.dip; SECU.uDipX.value = SS.dipX; TOPU.uHole.value = inK; TOPU.uHoleP.value.set(exitP.x, 0);
  TOPU.uOpenP.value.set(exitP.x, 0);
  TOPU.uOpen.value = (out0 ? smooth(prog(t, T.breakA - 1, T.breakA + 0.4)) : 0) * (1 - smooth(prog(t, T.pluck + 0.5, T.healA + 2)));
  SPLM.visible = t < T.pluck + 1.5;
  // ---------- shots ----------
  const inCut = (t > T.shalA && t < T.tryA) || (t > T.bactA && t < T.swellA) || (t > T.pusA && t < T.breakA);
  if (t < T.upA) { // the wall: the finger slides up the weathered wood; a splinter catches in the pad
    sets("wall"); lightHand(); H.key.position.set(0.2, 0.35, -0.15); H.rimA.intensity = 0.7;
    // a horizontal weathered plank; the finger (pad down) drags along it, a sliver catches, the finger lifts
    WALL.rotation.set(-Math.PI / 2, 0, 0); WALL.position.set(0, -0.0203, 0.1);
    // physics of a splinter: a raised sliver points AGAINST the drag; the finger is pulled back (toward -z) onto its free tip,
    // the tip spears into the pad pointing backwards, the sliver snaps at its root (a stub stays on the plank) and rides out in the skin
    const s0 = 0.024, ease = (u) => lerp(s0, 0.0, smooth(prog(u, 0, T.catchA + 0.1)));
    const slide = ease(t), sC = ease(T.catchA), lift = smooth(prog(t, T.awayA, T.upA)) * 0.012;
    HAND.rotation.set(Math.PI / 2, 0, 0); HAND.position.set(0, lift + 0.0001, slide); HAND.updateMatrixWorld(true);
    const L = 0.009, a0 = 0.3, dd = (a) => V(0, Math.sin(a), Math.cos(a)); const B = V(SL.x, 0.0001, SL.tipZ - L * Math.cos(a0));   // root on the plank, free tip toward the finger
    const kk = smooth(prog(t, T.catchA, T.catchA + 0.35)), a = lerp(a0, SL.a1, kk);
    let C; if (t < T.catchA) C = B.clone().addScaledVector(dd(a0), L / 2);
    else { const Ent = B.clone().addScaledVector(dd(a0), SL.ent * L).add(V(0, lift, slide - sC)); C = Ent.addScaledVector(dd(a), (0.5 - SL.ent) * L); }
    SPL.visible = true; SPL.scale.set(1.35, 9 / 7, 1.35); SPL.position.copy(C); SPL.quaternion.setFromUnitVectors(V(0, -1, 0), dd(a));
    STUB.visible = t >= T.catchA; STUB.position.copy(B.clone().addScaledVector(dd(a0), 0.0007)); STUB.quaternion.setFromUnitVectors(V(0, 1, 0), dd(a0 + 0.15));
    const sh = t > T.catchA && t < T.catchA + 0.25 ? 0.0004 * Math.sin((t - T.catchA) * 90) : 0; const cz = 0.25 * slide + 0.002; NAIL.visible = false;
    const pk = smooth(prog(t, T.catchA + 0.3, T.upA)); look(V(0.085 + sh, 0.011 + lift * 0.15, cz - 0.003), V(0.0, 0.002 + lift * 0.7, cz - 0.001).lerp(C, pk * 0.8), lerp(38, 33, smooth(prog(t, 0, T.catchA))) - pk * 9); flash(t, T.catchA, 0.12, 6);
  } else if (t < T.shalA) { // the fingertip, splinter sticking out; tweezers come in, grab, pull it out
    sets("hand"); lightHand(); HAND.position.set(0, 0, 0); HAND.rotation.set(0, 0, 0); HAND.updateMatrixWorld(true); WALL.visible = false;
    const pull = smooth(prog(t, T.twGrab + 0.15, T.twOut)); const dir = V(0.75, 0.45, 0.5).normalize(); SPL.position.copy(V(0.0005, 0.001, 0.0016).addScaledVector(dir, pull * 0.009)); SPL.quaternion.setFromUnitVectors(V(0, 1, 0), dir); SPL.visible = t < T.shalA - 0.3;
    const tip = SPL.position.clone().addScaledVector(dir, 0.0026); const inK = smooth(prog(t, T.twIn, T.twGrab)); const twPos = tip.clone().add(V(0.0, 0.04 * (1 - inK), 0.03 * (1 - inK))).addScaledVector(dir, pull * 0.0);
    tweezers(t < T.twGrab ? 0.15 : 0.92, twPos, new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), V(0, 0.8, 0.6).normalize()), 1);
    move(t, T.upA, T.shalA, [V(0.006, 0.006, 0.07), V(0, 0.004, 0.002), 30], [V(0.012, 0.009, 0.05), V(0.0005, 0.004, 0.003), 30], 0);
    callout("cSpl", t, T.upA + 0.2, T.twIn + 0.3, SPL.position.clone().addScaledVector(dir, 0.002), 760, 1000); callout("cTw", t, T.twIn + 0.3, T.twGrab + 0.6, twPos.clone().add(V(0, 0.01, 0.008)), 300, 760);
  } else if (inCut) { // inside the fingertip
    sets("cut"); lightSet(); updateTop(); updateInside(t, sp); hudShow("inside", 1);
    const a0 = t < T.tryA ? T.shalA : t < T.swellA ? T.bactA : T.pusA, b0 = t < T.tryA ? T.tryA : t < T.swellA ? T.swellA : T.breakA, k = prog(t, a0, b0);
    const yaw = lerp(-0.25, 0.25, k); move(t, a0, b0, [SW(Math.sin(yaw) * 34 + 1.5, 4, Math.cos(yaw) * 34), SW(1.5, -3.6, 0), 34], [SW(Math.sin(yaw + 0.08) * 27 + 1.8, 2.6, Math.cos(yaw + 0.08) * 27), SW(1.8, -3.0, 0), 34], 0);
    if (t < T.deepA) { // the shallow one: tweezers reach in and slide it out
      const g = smooth(prog(t, T.shalGrab + 0.2, T.shalOut)); SS.splX = -3.2 - g * 6; const twK = smooth(prog(t, T.shalA + 1, T.shalGrab)); const tipW = SW(sp.top.x - 0.1, sp.top.y + 0.1, 0.4);
      tweezers(t < T.shalGrab ? 0.1 : 0.95, tipW.clone().add(V(0, (1 - twK) * 50, 0)), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, 0.75)), 1000);
      callout("cEpi", t, T.shalA + 0.3, T.shalA + 3.5, SW(8, -0.3, 0), 760, 760); callout("cSpl", t, T.shalA + 0.6, T.shalGrab, SW(sp.top.x + 2, sp.top.y - 0.4, 0.3), 300, 1000); callout("cDuct", t, T.shalA + 1.5, T.shalOut, SW(-11.6, -7.3, 0.7), 300, 1390); }
    else if (t < T.tryA) { SS.splX = -0.6; callout("cDeep", t, T.deepA + 1.2, T.tryA, SW(sp.top.x + 3, sp.top.y - 1.5, 0.3), 760, 1000); callout("cDer", t, T.deepA + 0.4, T.tryA, SW(9, -2.2, 0), 760, 760); callout("cBone", t, T.deepA + 0.8, T.tryA, SW(9, -10.3, 0.6), 760, 1390); }
    else if (t < T.swellA) { SS.splX = -0.6; callout("cBac", t, T.bactA + 1.2, T.swellA, SW(sp.top.x + 3.5, sp.top.y - 1.2, 0.5), 760, 1000); hudShow("st1", win(t, T.bactA + 0.3, T.swellA)); }
    else { SS.splX = -0.6; callout("cWbc", t, T.cellsA - 0.5, T.cellsA + 4, SW(sp.top.x + 4.2, sp.top.y - 2.2, 0.5), 760, 1000); callout("cPus", t, T.cellsA + 3.5, T.pressA, POCKET.position.clone().add(SET.position).add(V(1.5, 0.5, 0.5)), 300, 760);
      callout("cPress", t, T.pressA + 1, T.wallA, SW(sp.top.x + 3, sp.top.y - 4.5, 0.6), 760, 1390); callout("cWall", t, T.wallA + 1, T.breakA, WALLC.position.clone().add(SET.position).add(V(2.5, 0, 0.2)), 300, 1390);
      hudShow("st2", win(t, T.pusA, T.pressA)); hudShow("st3", win(t, T.pressA, T.breakA)); }
  } else if (t < T.handA) { // ON THE SKIN (macro): failed grab, swelling, whitehead, the splinter coming out, plucked, healing
    sets("top"); lightSet(); updateTop(); SS.splX = -0.6; SECTION.visible = false;
    const shot = t < T.bactA ? 0 : t < T.pusA ? 1 : 2;
    if (shot === 0) { // tweezers try and slip on the skin
      move(t, T.tryA, T.bactA, [SW(exitP.x + 0.8, 10, 8), SW(exitP.x, 0, -0.6), 30], [SW(exitP.x + 0.4, 8.2, 6.2), SW(exitP.x, 0, -0.4), 30], 0); const k = prog(t, T.tryA, T.bactA);
      const slip = t > T.tryGrab ? smooth(prog(t, T.tryGrab, T.tryGrab + 0.35)) : 0; tweezers(t < T.tryGrab ? 0.1 : 0.98, SW(exitP.x, 0.2 + (1 - smooth(prog(t, T.tryA, T.tryGrab))) * 40 + slip * 3, 0.2), new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.5, 0, 0.1)), 1000);
      callout("cDeep", t, T.tryA + 0.4, T.bactA, SW(exitP.x - 0.4, 0, 0), 760, 1000); }
    else if (shot === 1) move(t, T.swellA, T.pusA, [SW(0.5, 2.6, 15), SW(0, 0.6, 0), 30], [SW(-0.5, 2.4, 11.5), SW(0, 1.0, 0), 30], 0);
    else { const a0 = t < T.outA ? T.breakA : T.outA, b0 = t < T.outA ? T.outA : T.handA; move(t, a0, b0, t < T.outA ? [SW(2.5, 9.5, 11), SW(-1.4, 2.0, 0), 30] : [SW(2.0, 9.0, 10.5), SW(-1.4, 2.0, 0), 30], t < T.outA ? [SW(1.6, 8.0, 8.5), SW(-1.5, 2.1, 0), 30] : [SW(0.6, 9.0, 16), SW(-0.8, 0.6, 0), 30], 0);
      if (t > T.outA) { hudShow("day", win(t, T.outA + 0.3, T.handA)); H.$("dayN").textContent = `DAY ${Math.round(lerp(2, 9, smooth(prog(t, T.outA, T.healA + 1))))}`; }
      if (t > T.pluck - 1.2 && t < T.pluck + 1.6) { const k = smooth(prog(t, T.pluck - 1.2, T.pluck)), up = smooth(prog(t, T.pluck, T.pluck + 1.4)); const tipW = SW(sp.top.x, sp.top.y, 0.2);
        tweezers(t < T.pluck ? 0.1 : 0.95, tipW.clone().add(V(0, (1 - k) * 40 + up * 30, 0)), new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.4, 0, 0.15)), 1000);
        if (t > T.pluck) { SPLM.position.add(V(0, up * 30, 0)); } } }
  } else { // the healthy fingertip
    if (t < T.clA) { sets("hand"); lightHand(); HAND.position.set(0, 0, 0); HAND.rotation.set(0, 0, 0); SPL.visible = false; WALL.visible = false; const k = prog(t, T.handA, T.clA);
      look(V(0.03 * Math.sin(k * 1.2 - 0.3), 0.004 + k * 0.01, 0.06 + k * 0.03), V(0, 0.002, 0), 30); }
    else if (t < T.clB) { // CONCLUSION 1: inside the healed fingertip, every layer intact again, no germs, no pus; the camera drifts back
      sets("cut"); lightSet(); H.key.color.set(0xffe2c4); Object.assign(SS, { dome: 0, bact: 0, wbc: 0, pocket: 0, wall: 0, press: 0, dip: 0 }); SECU.uDome.value = 0; SECU.uDip.value = 0; TOPU.uHole.value = 0; SECU.uInfl.value = 0;
      TOPU.uRed.value = 0; TOPU.uWhite.value = 0; TOPU.uOpen.value = 0; TOPU.uShadow.value = 0; updateTop(); updateInside(t, sp); SPLM.visible = false; for (const o of [BAC, WBC, NUC, POCKET, WALLC, ARROWS]) o.visible = false;
      hudShow("healed", win(t, T.clA + 0.4, T.clB, 0.5, 0.5));
      move(t, T.clA, T.clB, [SW(-4, 2.5, 26), SW(0.5, -3.4, 0), 34], [SW(5, 4.0, 29), SW(1.8, -3.4, 0), 34], 0); }
    else { // CONCLUSION 2: the finger rests on the same plank, nothing in it; the camera rises away, warm light, the picture settles
      sets("wall"); lightHand(); H.key.color.set(0xffd2a6); H.key.position.set(0.2, 0.3, -0.12); H.rimA.intensity = 0.8; SPL.visible = false; NAIL.visible = false;
      WALL.rotation.set(-Math.PI / 2, 0, 0); WALL.position.set(0, -0.0203, 0.1); HAND.rotation.set(Math.PI / 2, 0, 0); HAND.position.set(0, 0.0001, 0.004); HAND.updateMatrixWorld(true);
      const k = smooth(prog(t, T.clB, E("end") + 1)); look(V(lerp(0.07, 0.13, k), lerp(0.01, 0.06, k), lerp(0.006, 0.035, k)), V(0, lerp(0.003, 0.012, k), lerp(0.002, -0.006, k)), 34); }
  }
  if (window.DBG && window.DBG[0]) { const d = window.DBG[0].split(",").map(Number); look(V(d[0], d[1], d[2]), V(d[3], d[4], d[5]), d[6]); }
});
await H.ready();
