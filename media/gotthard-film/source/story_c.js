
// =====================================================================================================================
// THE FILM
// =====================================================================================================================
function sets(s) { const terr = s === "terr" || s === "xray"; TERR.visible = terr; SKY.visible = s === "terr"; SPI.visible = s === "spi"; DSC.visible = s === "dsc"; TUN.visible = s === "tun" || s === "brk"; TT.visible = s === "tt";
  BRK.visible = s === "brk"; LIN.visible = s === "lin"; ORS.visible = s === "orbi"; TWIN.visible = false; SITES.g.visible = false; for (const f of FACES) f.visible = false;
  OLDL.visible = OLDT.visible = BASEL.visible = TRAIN.visible = false; SECT.visible = false; hidePhotos();
  scene.fog = null; scene.background = s === "terr" ? null : s === "xray" ? new THREE.Color(0x03060c) : s === "orbi" ? new THREE.Color(0x07080a) : s === "photo" ? new THREE.Color(0x000000) : new THREE.Color(0x030405);
  if (terr) camRange(2, 60000); else camRange(0.05, 3000); TU.uX.value = 0; TERR.userData.mesh.material.depthWrite = s === "terr"; }
function lightAt(c, hemi = 0.4) { H.key.color.set(0xfff1e0); H.key.intensity = 2.4; H.key.position.copy(c).add(V(3, 6, 5)); H.key.target.position.copy(c);
  const s = H.key.shadow.camera; Object.assign(s, { left: -8, right: 8, top: 8, bottom: -8, near: 1, far: 40 }); s.updateProjectionMatrix(); H.key.castShadow = true;
  H.hemi.color.set(0x6f86a8); H.hemi.groundColor.set(0x101418); H.hemi.intensity = hemi; H.envK.value = 0.45; H.rimA.intensity = 0.9; H.rimB.intensity = 0.6; }
const OW = (x, y, z) => ORS.localToWorld(V(x, y, z));
const ERST = PW("Erstfeld"), BOD = PW("Bodio"), GOS = PW("Goeschenen"), AIR = PW("Airolo"), SED = PW("Sedrun");
const dof = (focus, ap = 0.00025, mb = 0.006) => { H.bokeh.enabled = true; H.bokeh.uniforms.focus.value = focus; H.bokeh.uniforms.aperture.value = ap; H.bokeh.uniforms.maxblur.value = mb; };

H.frame("Get the job to the right team.", async (t) => {
  H.cam.up.set(0, 1, 0); H.zoom = 1; H.bloom.strength = 0.3; H.grade.uniforms.uVig.value = 0.3; SPU.uT.value = t; DU.uT.value = t; TUU.uT.value = t;

  if (t < at("climb")) { // HOOK: the real Alps; the old line over them, the new one straight through
    sets("terr"); move(t, 0, at("climb"), [V(-1500, 520, -3500), V(-300, 150, -800), 40], [V(-1150, 430, -2900), V(-150, 130, -300), 40], 0.01);
    drawTo(OLDL, prog(t, 0.3, fr("hook", 0.5))); OLDT.visible = OLDL.visible; drawTo(OLDT, prog(t, 0.3, fr("hook", 0.5)) > 0.45 ? 1 : 0);
    drawTo(BASEL, prog(t, fr("hook", 0.55), end("hook"))); BASEL.material.opacity = 1;
    title(t, fr("hook", 0.02), fr("hook", 0.9), "Gotthard Base Tunnel", "Straight through the Alps", 150); hudShow("terrain", win(t, 0.2, at("climb")));
  } else if (t < at("flat")) { // CLIMB: a train's light runs up the old line, the height counts up; then a spiral tunnel (diagram)
    if (t < fr("climb", 0.6)) { sets("terr"); OLDL.visible = true; drawTo(OLDL, 1); OLDT.visible = true; drawTo(OLDT, 1);
      const k = smooth(prog(t, at("climb"), fr("climb", 0.6))) * 0.53, p = along(OLD, k); TRAIN.visible = true; TRAIN.position.copy(p.w); TRAIN.scale.setScalar(1.4);
      let hmax = 0; for (let i = 0; i <= p.i; i++) hmax = Math.max(hmax, OLD[i].h); H.$("eN").textContent = `${Math.round(Math.min(1150, Math.max(470, hmax)) / 10) * 10} m`; hudShow("elev", 1);
      const tg = p.w.clone(); move(t, at("climb"), fr("climb", 0.6), [ERST.clone().add(V(1300, 1000, -900)), ERST.clone().lerp(GOS, 0.3), 40], [GOS.clone().add(V(1200, 800, -500)), GOS.clone().lerp(AIR, 0.4), 40], 0.0);
      callout("gosch", t, fr("climb", 0.4), fr("climb", 0.6), GOS, 300, 1390); hudShow("terrain", 1);
    } else { sets("spi"); SPI.updateMatrixWorld(true); lightAt(SPI.position, 0.35); const k = prog(t, fr("climb", 0.6), at("flat")), c = SPI.userData.c;
      drawTo(SPI.userData.tl, 1); SPI.userData.tr.position.copy(c.getPointAt(clamp(0.1 + k * 0.85))); const a = 0.6 + k * 0.9;
      move(t, fr("climb", 0.6), at("flat"), [SW(Math.cos(a) * 95, 30, Math.sin(a) * 95), SW(0, 6, 0), 34], [SW(Math.cos(a + 0.25) * 82, 24, Math.sin(a + 0.25) * 82), SW(0, 6, 0), 34], 0);
      callout("spiral", t, fr("climb", 0.68), at("flat"), SW(-9, 4.5, 0), 760, 1000); hudShow("diag", 1); hudShow("elev", win(t, fr("climb", 0.6), at("flat"))); H.$("eN").textContent = "1150 m"; }
  } else if (t < at("machine")) { // FLAT: the mountain turns to glass; the real profile under the route; the new line at the bottom
    sets("xray"); const k = smooth(prog(t, at("flat"), fr("flat", 0.3))); TU.uX.value = k * 0.9; SECT.visible = true; SECT.material.uniforms.uA.value = k;
    BASEL.visible = true; drawTo(BASEL, prog(t, fr("flat", 0.2), fr("flat", 0.6))); OLDL.visible = true; drawTo(OLDL, 1); OLDL.material.opacity = 1 - k * 0.6;
    move(t, at("flat"), at("machine"), [V(1300, 520, -2900), V(-150, 40, 300), 40], [V(1050, 400, -2450), V(-50, 30, 650), 40], 0.0);
    callout("erst", t, fr("flat", 0.3), fr("flat", 0.6), ERST, 300, 1000); callout("bod", t, fr("flat", 0.45), at("machine"), BOD, 760, 1000);
    hudShow("flatc", win(t, fr("flat", 0.5), at("machine"))); hudShow("terrain", 1);
  } else if (t < at("hot")) { // MACHINE: the real cutterhead, then the disc cutters at work (diagram, macro)
    if (t < fr("machine", 0.45)) { sets("photo"); look(V(0, 0, 0), V(0, 0, -1), 40); photo("head", lerp(1.0, 1.18, prog(t, at("machine"), fr("machine", 0.45))), -0.15, 0); hudShow("realHead", 1); }
    else { sets("dsc"); DSC.updateMatrixWorld(true); lightAt(DSC.position, 0.25); H.key.position.copy(DSC.position).add(V(5, 7, 6)); discs(t, prog(t, fr("machine", 0.45), at("hot")));
      move(t, fr("machine", 0.45), at("hot"), [DW_(9.6, 1.5, 1.2), DW_(4.0, -0.2, 0.0), 58], [DW_(8.9, 1.1, 0.7), DW_(4.0, -0.25, 0.0), 58], 0.0);
      dof(5.2, 0.00006, 0.003); callout("disc", t, fr("machine", 0.55), at("hot"), DW_(DSC.userData.discs[2].d.position.x, 1.3, 1.0), 760, 1000); callout("crk", t, fr("machine", 0.8), at("hot"), DW_(4.0, -0.6, 0.5), 300, 1390); hudShow("diag", 1); }
  } else if (t < at("water")) { // HOT: inside, thermal view; rock ~45 °C; then cooled air pours from the duct
    sets("tun"); TUN.updateMatrixWorld(true); lightAt(TW(0, 4, -10), 0.3); H.key.intensity = 0.8; TUU.uWet.value = 0; const th = smooth(prog(t, fr("hot", 0.18), fr("hot", 0.32))); TUU.uTh.value = th; const cool = smooth(prog(t, fr("hot", 0.7), at("water"))); TUU.uCool.value = cool;
    airflow(t, cool); H.bloom.strength = 0.45;
    move(t, at("hot"), at("water"), [TW(-1.4, 2.0, -2), TW(-0.9, 2.5, -40), 44], [TW(-1.2, 2.1, -12), TW(-0.6, 2.6, -50), 44], 0.0);
    H.$("tN").textContent = `${Math.round(lerp(20, 45, smooth(prog(t, fr("hot", 0.25), fr("hot", 0.6)))))} °C`; hudShow("temp", win(t, fr("hot", 0.2), at("water")));
    hudShow("deep", win(t, at("hot"), fr("hot", 0.5))); hudShow("thermal", th); callout("duct", t, fr("hot", 0.72), at("water"), TW(1.7, 5.6, -10), 760, 1000);
  } else if (t < at("twin")) { // WATER: jets from cracks; then the lining, exploded, and the drain
    if (t < fr("water", 0.45)) { sets("tun"); TUN.updateMatrixWorld(true); lightAt(TW(0, 4, -10), 0.3); H.key.intensity = 0.8; TUU.uTh.value = 0; TUU.uCool.value = 0; TUU.uWet.value = smooth(prog(t, at("water"), fr("water", 0.2)));
      jets(t, smooth(prog(t, at("water") + 0.1, fr("water", 0.12)))); move(t, at("water"), fr("water", 0.45), [TW(0.8, 1.6, 0), TW(-1.4, 3.8, -18), 44], [TW(0.5, 1.8, -5), TW(-1.8, 4.0, -22), 44], 0.0); hudShow("diag", 1); }
    else { sets("lin"); LIN.updateMatrixWorld(true); lightAt(LIN.position, 0.45); H.key.position.copy(LIN.position).add(V(6, 9, 10)); const k = prog(t, fr("water", 0.45), fr("water", 0.95)); lining(t, k);
      const a = 0.5 + k * 0.25; move(t, fr("water", 0.45), at("twin"), [LW(Math.sin(a) * 22, 4.5, Math.cos(a) * 22), LW(0, 0, -2), 38], [LW(Math.sin(a) * 19, 3.5, Math.cos(a) * 19), LW(0, -0.3, -1), 38], 0.0);
      const L = LIN.userData.layers, ids = ["l0", "l1", "l2", "l3"]; ids.forEach((id, i) => callout(id, t, fr("water", 0.45 + 0.1 * i), at("twin"), LW(Math.cos(2.2) * (5.2 - i * 0.35), Math.sin(2.2) * (5.2 - i * 0.35), L[i].position.z + 1), 300, 560 + i * 120));
      callout("pipe", t, fr("water", 0.85), at("twin"), LW(0, -2.35, 1.4), 760, 1000); hudShow("diag", 1); }
  } else if (t < at("split")) { // TWIN + ESCAPE: the real tube today; then two tubes inside the glass mountain, and the passages between
    if (t < fr("twin", 0.32)) { sets("photo"); look(V(0, 0, 0), V(0, 0, -1), 40); photo("tube", lerp(1.0, 1.15, prog(t, at("twin"), fr("twin", 0.32))), 0.1, 0); hudShow("realTube", 1); }
    else if (t < fr("escape", 0.62)) { sets("tt"); TT.updateMatrixWorld(true); H.bloom.strength = 0.5;
      const kT = prog(t, fr("twin", 0.32), fr("escape", 0.62)), kP = t < at("escape") ? 0 : prog(t, fr("escape", 0.05), fr("escape", 0.5)); twin(t, kT, kP);
      move(t, fr("twin", 0.32), fr("escape", 0.62), [TTW(70, 55, 60), TTW(0, -6, -260), 40], [TTW(55, 38, -120), TTW(0, -6, -520), 40], 0);
      callout("tA", t, fr("twin", 0.42), at("escape"), TTW(-GAP / 2, 4.7, -220), 300, 1000); callout("tB", t, fr("twin", 0.52), at("escape"), TTW(GAP / 2, 4.7, -300), 760, 1390);
      callout("xp", t, fr("escape", 0.3), fr("escape", 0.62), TTW(0, -1.5, -445), 760, 1000); hudShow("xpc", win(t, fr("escape", 0.2), fr("escape", 0.62))); hudShow("diag", 1); }
    else { sets("photo"); look(V(0, 0, 0), V(0, 0, -1), 40); photo("cross", lerp(1.0, 1.16, prog(t, fr("escape", 0.62), at("split"))), 0, 0); hudShow("realCross", 1); }
  } else if (t < at("meet")) { // SPLIT: five sites; shafts and access tunnels; the faces advance toward each other
    sets("xray"); TU.uX.value = 0.9; SECT.visible = true; SECT.material.uniforms.uA.value = 1; SITES.g.visible = true;
    const ks = prog(t, fr("split", 0.3), fr("split", 0.55)); for (const n of ["Amsteg", "Sedrun", "Faido"]) drawTo(SITES[n].m, ks); for (const n of ["Erstfeld", "Bodio"]) SITES[n].m.visible = false;
    const kf = smooth(prog(t, fr("split", 0.5), fr("split", 0.98))); FACES.forEach((m) => drawTo(m, kf));
    move(t, at("split"), at("meet"), [V(2600, 1500, -2600), V(-100, 40, 500), 40], [V(2200, 1100, -2200), V(0, 30, 700), 40], 0);
    callout("sAm", t, fr("split", 0.35), at("meet"), SITES.Amsteg.top, 300, 760); callout("sSe", t, fr("split", 0.4), at("meet"), SITES.Sedrun.top, 760, 1000); callout("sFa", t, fr("split", 0.45), at("meet"), SITES.Faido.top, 300, 1390);
    hudShow("five", win(t, fr("split", 0.5), at("meet"))); hudShow("terrain", 1);
  } else if (t < at("orbi")) { // MEET: slow motion, the last rock gives way; light from the other side; 8 cm
    sets("brk"); TUN.updateMatrixWorld(true); BRK.updateMatrixWorld(true); lightAt(TW(0, 3, -128), 0.25); H.key.position.copy(TW(2.5, 6, -120)); H.key.intensity = 1.0; TUU.uTh.value = 0; TUU.uCool.value = 0; TUU.uWet.value = 0.3;
    const k = prog(t, fr("meet", 0.3), fr("meet", 0.3) + 4.5) * 1.6; breakthrough(t, k); H.bloom.strength = 0.3;
    move(t, at("meet"), at("orbi"), [TW(0.6, 2.6, -110), TW(0, 3.4, -140), 42], [TW(0.2, 3.0, -121), TW(0, 3.5, -142), 42], 0); flash(t, fr("meet", 0.3) + 0.1, 0.25, 4, "#fff3dc");
    hudShow("date", win(t, at("meet"), fr("meet", 0.42))); hudShow("off", win(t, fr("meet", 0.62), at("orbi") + 0.2)); hudShow("diag", win(t, at("meet"), fr("meet", 0.6)));
  } else { // ORBI: pick up a task and throw it into a space
    sets("orbi"); ORS.updateMatrixWorld(true); lightAt(ORS.position, 0.45); H.key.position.copy(ORS.position).add(V(3, 6, 5));
    const g0 = fr("orbi", 0.55); const grab = t > g0 ? 1 : 0, rise = smooth(prog(t, g0, g0 + 0.5));
    const mv = smooth(prog(t, fr("orbi2", 0.0), fr("orbi2", 0.42))), fly = prog(t, fr("orbi2", 0.48), fr("orbi2", 0.72)), gone = t > fr("orbi2", 0.72);
    const cx = lerp(390, 210, mv) + Math.sin(t * 3) * 6 * (1 - mv), cy = lerp(768 - 30 * rise, 1440, mv), hot = mv > 0.7 ? 0 : -1, eat = gone ? clamp((t - fr("orbi2", 0.72)) / 0.65) : 0;
    const toast = t > fr("orbi2", 0.8) ? smooth(prog(t, fr("orbi2", 0.8), fr("orbi2", 0.9))) : 0;
    screen(PH, { grab: grab && !(gone && eat >= 1) ? 1 : grab && t < fr("orbi2", 0.95) ? 1 : 0, rise: Math.round(rise * 20) / 20, cx: Math.round(cx), cy: Math.round(cy), hot, fly: Math.round(fly * 30) / 30, gone, eat: Math.round(eat * 20) / 20, spin: Math.round(t * 4 * 10) / 10, toast: Math.round(toast * 10) / 10 }, drawPh);
    if (t < at("orbi2")) move(t, at("orbi"), at("orbi2"), [OW(0.9, 1.6, 4.6), OW(0, 1.3, 0), 36], [OW(0.25, 1.4, 3.0), OW(0, 1.28, 0), 36], 0.02);
    else move(t, at("orbi2"), end("end") + 1.5, [OW(0.25, 1.4, 3.0), OW(0, 1.28, 0), 36], [OW(-0.15, 1.35, 3.4), OW(0, 1.25, 0), 36], 0.02);
    PH.g.rotation.y = 0.1 * Math.sin(t * 0.4); hudShow("chips", win(t, at("orbi3"), at("end") + 0.2));
  }
  if (window.DBG && window.DBG[0]) { const d = window.DBG[0].split(",").map(Number); look(V(d[0], d[1], d[2]), V(d[3], d[4], d[5]), d[6]); if (window.DBG[1] === "clean") { for (const id of ["hud", "lines", "title", "sub"]) { const e = H.$(id); if (e) e.style.visibility = "hidden"; } } }
});
await H.ready();
