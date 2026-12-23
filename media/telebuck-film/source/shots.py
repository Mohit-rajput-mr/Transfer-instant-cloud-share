# The shots, one function per spoken line. t = film time; [s0, s1) = the shot's span; every state is set from t alone.
C1, C2 = (255, 140, 40), (255, 255, 255)
T_ = 0.79   # desk height
NOW = {"t": 0.0}
def board_now(t):
    """The whiteboard as the story leaves it: last week's notes, then BEAMS!!, and a clean one in the good week."""
    if t < KT("m_board"): return pim("board_old", lambda: art.board(0.0))
    return pim("board_(24, 28)", lambda: art.board(1.0, wipe=1.0)) if t < KT("s_same") else pim("board_cl", lambda: art.board(0.0, wipe=1.0))
def put_none(T): put(T, (0, 0, -60), on=False)
def reset_state():
    for k in ("tk_hall", "tk_off", "tk_cb", "tk_v"): put_none(H[k])
    H["papers"].set([]); H["sparks"].set([]); H["snd"].set([]); H["arc"].data.energy = 0.0; H["core"].location.z = -50; H["core_l"].location.z = -50; H["core_l"].data.energy = 0.0; H["marker"].hide_render = True
    for o in H["sticky"]: o.hide_render = True
    place(H["yphone"]["root"], (0, 0, -40)); place(H["cutbeam"], (13.1, 7.0, 0.95)); H["sling"][0].hide_render = H["sling"][1].hide_render = True
    for a, b in H["ord"]: a.location.z = b.location.z = -50
    for n in ("yard", "driver", "shop", "stock", "sales", "plan", "boss"): vis(H[n], True)
    for o in H["bigparts"]: o.hide_render = False
    H["sh_rim"].data.energy = 3600; H["sheet_key"] = 0
    for r, f, k in H["minis"]: f.hide_render = k.hide_render = True
    for q in H["thumbs"].values(): q.location.z = -40
    H["logo"].location.z = -40; place(H["big"]["root"], VX + V((0, 0, 1.56))); place(H["phone_v"]["root"], (0, 0, -40)); [setattr(o, "hide_render", True) for o in H.get("shards", [])]; [setattr(o, "hide_render", True) for o in H.get("vprops", {}).values()]
    for o in H["rows"]: o.hide_render = False
    for o in H["shopscreen"]: o.hide_render = NOW["t"] < KT("s_same")   # the screen on the shop floor only exists in the good week
    show(H["board_m"], board_now(NOW["t"])); show(H["pad_m"], pim("pad1", lambda: art.paper(1.0)) if NOW["t"] >= KT("m_paper") else pim("pad_0", lambda: art.paper(0.0))); show(H["phone"]["scr"], pim("chat0", lambda: art.chat())); place(H["mug"], H["ds"] + V((-0.62, 0.1, T_)), (0, 0, 1.0)); H["lap"].hide_render = H["lap_q"].hide_render = False; H["lap"].location = H["lap0"]; place(H["phone"]["root"], H["ds"] + V((-0.42, 0.3, T_ + 0.0045)), (0, 0, math.pi - 0.22)); place(H["phone_o"]["root"], (0, 0, -40)); place(H["ch"][0], H["ds"] + V((-0.1, 0.85, 0)), (0, 0, 0.1)); [show(H["mon"][i]["scr"], pim("desk_scr", None)) for i in (0, 1)]
    H["pen"].hide_render = True; H["ch"][0].hide_render = H["ch"][1].hide_render = False; H["hook"].location = (12.4, 9.5, 4.2)
def capm(n): return pim("cap_" + n, lambda: art.cap(n))
# ---------------------------------------------------------------- the light of each set
def day(k=1.0, warm=0.0):
    world(light=1.0 * k, rotz=0.6); s = H["sun"]; s.data.energy = 3.0 * k; s.data.color = (1.0, 0.93 - 0.2 * warm, 0.84 - 0.42 * warm); d = V((0.35, 0.55, -0.75)).lerp(V((0.2, 0.9, -0.36)), warm); s.rotation_euler = d.normalized().to_track_quat("-Z", "Y").to_euler()
    for l in H["lamps"]: l.data.energy = 90 + 120 * warm
def dawn(): day(0.62, 1.0)
def office_light(k=1.0, night=0.0):
    for l in H["olight"] + [H["owin"]]: l.data.specular_factor = 0.18
    world(light=0.7 * k * (1 - night), rotz=2.0); [setattr(l.data, "energy", 110 * k * (1 - 0.86 * night)) for l in H["olight"]]; H["owin"].data.energy = 330 * k * (1 - 0.94 * night); m = H["ohall"].data.materials[0]; mat_val(m, 1.5 * k * (1 - 0.93 * night))
def black(): world(dark=1.0, light=0.0)
# ---------------------------------------------------------------- people at work
def sit_office(t, sales="f_sit_table_idle_neutral_01", plan="m_sit_table_idle_neutral_01"):
    if sales: act(H["sales"], sales, t, loc=H["ds"] + V((-0.12, 0.78, 0)), rz=0, sit=0.61)
    else: vis(H["sales"], False)
    if plan: act(H["plan"], plan, t, off=40, loc=H["dp"] + V((-0.12, 0.78, 0)), rz=0, sit=0.61)
    else: vis(H["plan"], False)
def lap_at(loc, rz=0.0, img=None): place(H["lap"], loc, (0, 0, rz))
def crew(t, shop=True, stock=True, driver=True, yard=True):
    if yard: act(H["yard"], "m_idle_look_around_01", t, loc=(8.3, 7.4, 0), rz=-10)
    else: vis(H["yard"], False)
    if shop: act(H["shop"], "m_work_mid", t, loc=(12.0, 6.1, 0), rz=60)
    else: vis(H["shop"], False)
    if stock: act(H["stock"], "f_idle_look_around_01", t, off=30, loc=(9.6, 12.0, 0), rz=20)
    else: vis(H["stock"], False)
    if driver: act(H["driver"], "m_idle_breathe_01", t, loc=(5.0, -1.4, 0), rz=150)
    else: vis(H["driver"], False)
def truck(y=-1.8, load=0): 
    place(H["truck"], (2.55, y, 0))
    for i, (a, b) in enumerate(H["ord"]):
        if i < load: x, yy = 2.55 + (0.53 if i % 2 else -0.53), y + (4.9 if i < 2 else -1.5); a.location = (x, yy, 1.33); b.location = (x, yy, 1.23)
def in_bay(n):
    for i, (a, b) in enumerate(H["ord"][:n]): x, y = (5.85, 6.95)[i % 2], 4.2; z = 0.1 + 1.11 * (i // 2); a.location = (x, y, z); b.location = (x, y, z - 0.1)
def sparks(t, p, k=1.0, seed=3):
    """Welding sparks: thrown from p, they fall and bounce once."""
    P, S_ = [], []; H["arc"].location = p; H["arc"].data.energy = k * (900 + 700 * noise.noise(V((t * 31, 0, 0)))) if k > 0 else 0
    for i in range(int(150 * k)):
        r = random.Random(seed * 1000 + i); L = 0.75; u = (t / L + r.random()) % 1.0 * L; n = int(t / L + r.random()); r2 = random.Random(i * 131 + n); a = r2.uniform(0, 6.283); v = V((math.cos(a) * r2.uniform(0.3, 2.2), math.sin(a) * r2.uniform(0.3, 2.2), r2.uniform(0.2, 2.6)))
        q = V(p) + v * u + V((0, 0, -4.9 * u * u)); 
        if q.z < 0.01: q.z = abs(q.z) * 0.3 + 0.01
        P.append(q); s = 0.007 * (1 - u / L) + 0.0015; S_.append((s, s, s * 2.4))
    H["sparks"].set(P, None, S_)
def phone_hand(P, side="R", ph_=None):
    """The phone sits in the hand, its screen to the ear."""
    a = P["arm"]; h, f = bone_head(a, f"Bip01 {side} Hand"), bone_head(a, f"Bip01 {side} Finger2"); hd = bone_head(a, "Bip01 Head") + V((0, 0, 0.07)); d = (f - h).normalized(); n = (hd - f); n -= d * n.dot(d); n.normalize(); x = d.cross(n)
    r = ph_["root"]; r.rotation_mode = "XYZ"; r.location = f + n * 0.022 + d * 0.005; r.rotation_euler = Matrix((x, d, n)).transposed().to_euler()
def waves(t, p, d, n=5, k=1.0, noise_=0.0):
    """Sound: rings of glowing dots travelling from p along d."""
    P, S_ = [], []; d = V(d).normalized(); u = d.orthogonal().normalized(); w = d.cross(u)
    for i in range(n):
        q = (t * 1.6 + i / n) % 1.0; r = 0.05 + q * 0.34
        for j in range(40):
            a = j / 40 * 6.283; jit = noise_ * 0.05 * math.sin(j * 2.3 + t * 40 + i); P.append(V(p) + d * (q * 0.8) + (u * math.cos(a) + w * math.sin(a)) * (r + jit)); s = 0.0042 * k * math.sin(math.pi * min(1, q * 1.02 + 0.02)); S_.append((s, s, s))
    H["snd"].set(P, None, S_)
def handheld(p, t, k=0.01): return V(p) + V((noise.noise(V((t * 0.9, 1, 0))), noise.noise(V((t * 0.8, 5, 0))), noise.noise(V((t * 1.1, 9, 0))))) * k
def CAM(t, keys, shake=0.0, dof=None):
    p, g, fv = path(t, keys); look(handheld(p, t, shake) if shake else p, g, PD(fv))
    if dof: W_["dof"] = (g if dof[0] is None else dof[0], dof[1])
def back(u, k=1.7): u = clamp(u); return 1 + (k + 1) * (u - 1) ** 3 + k * (u - 1) ** 2   # pops a little past 1
def say(t, text, t0, t1, **k): BIG(t, text, t0, t1, **k)
def peek(key, u, plain=True):
    """Another shot's picture at the share u of its line (trailer, rewind), without its captions layer."""
    fn = dict(GROUPS)[key]; keep = list(OV); s0 = KT(key); later = [KT(k) for k, _ in GROUPS if KT(k) > s0]; s1 = min(later) if later else DUR; reset_state(); fn(lerp(s0, s1, u), s0, s1); OV[:] = keep

# ================================================================ ACT 1: the spreadsheet that was full
def edge_cam(t, a, b, wide=False):
    if wide: CAM(t, [(a, SX + V((-13, -13, 7.5)), SX + V((2, 9, -1)), 46), (b, SX + V((-9, -11, 5.2)), SX + V((2, 6, -1.5)), 46)])
    else: CAM(t, [(a, SX + V((-7.5, -6.5, 2.4)), SX + V((0.5, 2.5, -0.9)), 48), (b, SX + V((-4.5, -8.2, 1.2)), SX + V((1.5, 1.0, -1.4)), 50)])
def sheet_ticket(t, tc, x=0.0):
    pass
TRAILER = [("m_friday", 0.62), ("m_board", 0.95), ("s_same", 0.42), ("m_guess", 0.35), ("s_truck", 0.6)]
@group("t_intro")
def s_intro(t, s0, s1):
    k = "t_intro"; n = WW(k, "nearly", frac=0.3); r = WW(k, "the", 0, frac=0.6); r = WW(k, "reason", frac=0.62) - 0.15; m0 = 1.7
    if m0 <= t < r and r - m0 > 0.6:
        i = min(len(TRAILER) - 1, int((t - m0) / (r - m0) * len(TRAILER))); peek(*[(q, u + 0.05 * ((t - m0) / (r - m0) * len(TRAILER) - i)) for q, u in TRAILER][i]); return
    show_only("sheet"); black(); rows_state(t + 2, 5.5)
    if t < m0: CAM(t, [(0, SX + V((-7.6, -7.4, 3.3)), SX + V((0.8, 2.6, -1.0)), 50), (m0, SX + V((-5.4, -9.2, 2.0)), SX + V((0.8, 1.6, -1.6)), 50)])
    else: edge_cam(t, r, s1, True)
    say(t, "15,841 cases", 0.0, m0, px=150, sub="missing · England, 2020")
    say(t, "The file was full.", WW(k, "too", frac=0.9) - 0.1, s1, px=120, color="#ff8a3d")
@group("q_full")
def s_full(t, s0, s1):
    k = "q_full"; show_only("sheet"); black(); g = WW(k, "left", frac=0.62); d = WW(k, "days", frac=0.8); rows_state(t + 2, 5.5 - 0.0)
    if t < g - 0.3: CAM(t, [(s0, SX + V((-1.5, -5.5, 7.5)), SX + V((0.4, 7, -0.5)), 50), (g - 0.3, SX + V((3.6, -7.6, 2.2)), SX + V((0, 2.2, -1.0)), 50)])
    else: CAM(t, [(g - 0.3, SX + V((-2, -6.8, -4.6)), SX + V((0.6, 1.2, 1.2)), 52), (s1, SX + V((2.5, -9.5, -6.8)), SX + V((-0.4, 0.4, -0.6)), 56)])
    say(t, "LEFT OUT", g, d - 0.2, px=150, color="#ff5a3a"); say(t, "8 days", d - 0.2, s1, px=150, sub="25 September – 2 October 2020 · Public Health England")
@group("q_rare")
def s_rare(t, s0, s1):
    k = "q_rare"; show_only("sheet"); black(); H["sh_rim"].data.energy = 260; a = WW(k, "researchers", frac=0.35); e = WW(k, "eight", frac=0.75); rnd_ = random.Random(5); order = list(range(100)); rnd_.shuffle(order); bad = {q: i for i, q in enumerate(order[:86])}
    for o in H["rows"]: o.hide_render = True
    nx = 20 if LAND else 10
    for i, (r, f, c) in enumerate(H["minis"]):
        x, z = (i % nx - (nx - 1) / 2) * 1.0, (i // nx) * 1.24; ap = back((t - s0 - (i % nx) * 0.02 - (i // nx) * 0.05) / 0.5); u = sm(span(t, e - 0.9 + bad[i] * 0.013, e - 0.5 + bad[i] * 0.013)) if i in bad else 0.0
        place(r, SX + V((x, -2 + 0.5 * math.sin(u * math.pi), z)), (0, 0, math.pi * u), max(0.001, ap)); f.hide_render = c.hide_render = ap <= 0.01
    zc = (100 / nx - 1) * 1.24 / 2; D = 1.0 if LAND else 1.35
    CAM(t, [(s0, SX + V((-5, -9 * D, zc + 0.6)), SX + V((-1.5, -2, zc)), 46), (s1, SX + V((2.2, -13 * D, zc + 1.6)), SX + V((0, -2, zc + 0.35)), 44)])
    say(t, "at least 86%", e, s1, px=140, color="#ff6a4a", sub="of audited company spreadsheets had errors · Panko, field audits since 1997")
@group("q_you")
def s_you(t, s0, s1):
    k = "q_you"; c1, c2, c3 = WW(k, "in", 0, frac=0.45), WW(k, "on", 0, frac=0.6), WW(k, "in", 1, frac=0.74); show_only("office"); office_light(); sit_office(t); ds, dp = H["ds"], H["dp"]
    if t < c1: CAM(t, [(s0, OX + V((0.2, -4.0, 1.75)), OX + V((0, 1.2, 1.05)), 46), (c1, OX + V((-0.5, -2.7, 1.6)), OX + V((-0.7, 1.2, 0.95)), 44)])
    elif t < c2:
        u = span(t, c1, c2); n = int(4 + 22 * sm(u)); show(H["phone"]["scr"], pim(f"chat_{n}", lambda: art.chat(scroll=n / 40))); g = H["phone"]["root"].location; CAM(t, [(c1, g + V((0.10, 0.24, 0.30)), g, 32), (c2, g + V((0.05, 0.20, 0.26)), g, 32)], dof=(g, 4)); W_["cam"].rotation_euler = (V((0, 0, 0)) - V((0.07, 0.22, 0.28))).to_track_quat("-Z", "Y").to_euler()
    elif t < c3:
        mon = H["mon"][0]["root"]; g = mon_pt(0, 0.2, 0.42); stick(0, 1, 0.2, 0.30); stick(0, 2, -0.18, 0.40); stick(0, 3, 0.02, 0.36); CAM(t, [(c2, g + V((-0.25, 0.75, 0.10)), g, 30), (c3, g + V((-0.12, 0.6, 0.06)), g, 30)], dof=(g, 5)); vis(H["sales"], False); H["ch"][0].hide_render = True
    else: laptop(t, 1.0); g = LG(); CAM(t, [(c3, g + V((0.18, 0.62, 0.16)), g + V((0, 0, 0.05)), 34), (s1, g + V((0.05, 0.46, 0.10)), g + V((0, 0, 0.06)), 34)], dof=(g, 5)); vis(H["plan"], False); H["ch"][1].hide_render = True
def mon_pt(i, x, z):
    """A point on monitor i's face: x right and z up as its reader sees it (metres, z from the foot)."""
    r = H["mon"][i]["root"]; return r.location + Matrix.Rotation(r.rotation_euler.z, 3, "Z") @ V((x, -0.0095, z))
def stick(mi, si, x, z, k=1.0, a=None):
    o = H["sticky"][si]; r = H["mon"][mi]["root"]; o.hide_render = k <= 0.01; o.location = mon_pt(mi, x, z) + Matrix.Rotation(r.rotation_euler.z, 3, "Z") @ V((0, -0.002 - 0.12 * (1 - k), 0)); o.rotation_mode = "XYZ"; o.rotation_euler = (0.06, math.radians((-6, 4, -3, 7, -8, 5)[si] if a is None else a), r.rotation_euler.z); o.scale = (max(0.01, k),) * 3
def LG(): return H["dp"] + V((-0.12, 0.2, T_ + 0.112))
def laptop(t, k):
    """Tom's own laptop on the planner's desk, facing him (+y); its screen shows the sheet, typed to k."""
    n = int(round(k * 40)); show(H["lap_scr"], pim(f"sheet_{n}", lambda: art.sheet(n / 40)))

# ================================================================ ACT 2: one order, five suspects
def hall_wide(t, a, b): CAM(t, [(a, (24, -17, 9.5), (6.5, 6, 1.5), 42), (lerp(a, b, 0.55), (13, -8.5, 4.6), (6.5, 7, 1.4), 46), (b, (9.6, -3.4, 2.1), (6.8, 8, 1.35), 48)])
@group("m_hook")
def s_mhook(t, s0, s1):
    k = "m_hook"; a = WW(k, "five", frac=0.5); b = WW(k, "one", frac=0.72)
    if t < s0 + 0.6 or t >= b: 
        show_only("board"); board_cards(t, on=None, pop=-9); board_cam(t, s0, s1); put(H["tk_cb"], BX + V((0, -0.5, 0)), (0, 0, 0.5 * math.sin(t * 2.2)), 0.8 if t < b else 0.8 * (1 - ease(t, b + 0.6, s1 - 0.4)))
    else:
        T = [("m_friday", 0.62), ("m_board", 0.95), ("m_call", 0.8), ("s_same", 0.42), ("s_friday", 0.7)]; u = (t - s0 - 0.6) / (b - s0 - 0.6) * len(T); i = min(len(T) - 1, int(u)); peek(T[i][0], T[i][1] + 0.05 * (u - i))
    say(t, "WHO LOST IT?", 0, s1, px=150)
@group("m_case")
def s_case(t, s0, s1):
    k = "m_case"; f = WW(k, "five", frac=0.42) - 0.1; w = WW(k, "we", frac=0.55) - 0.1
    if f <= t < w: show_only("board"); board_cards(t, pop=f); CAM(t, [(f, BX + V((-1.3, -3.4, 0.5)), BX + V((-0.3, 0, 0.05)), 34), (w, BX + V((0.5, -3.7, 0.1)), BX + V((0.05, 0, 0)), 36)]); say(t, "5 SUSPECTS", f, w, px=120); return
    show_only("hall"); day(); truck(); crew(t); sparks(t, (13.1, 6.4, 1.1), 1.0)
    if t < f: hall_wide(t, s0 - 0.2, f + 0.6)
    else: CAM(t, [(w, (14.9, 1.6, 1.7), (9.2, 8.6, 1.25), 42), (s1, (12.6, 2.4, 1.6), (8.6, 8.8, 1.2), 42)], 0.02)
def desk_order(t, tm, k_tk):
    """The phone on the sales desk; the order pops out of it at tm (k_tk 0..1) and turns to us."""
    g = H["phone"]["root"].location
    if k_tk > 0: put(H["tk_off"], g + V((0.0, 0.02, 0.07 + 0.20 * sm(k_tk))), (0, 0, math.pi + 0.9 * (1 - sm(k_tk)) + 0.12 * math.sin(t * 1.7)), 0.25 + 0.75 * back(k_tk))
@group("m_tue")
def s_tue(t, s0, s1):
    k = "m_tue"; show_only("office"); office_light(1.05); sit_office(t); m = WW(k, "sends", frac=0.42); o = WW(k, "24", frac=0.55) if WW(k, "24", frac=-1) != KT(k) - (KE(k) - KT(k)) else WW(k, "twenty", frac=0.55); e = WW(k, "keep", frac=0.8); g = H["phone"]["root"].location
    show(H["phone"]["scr"], pim("chat0", lambda: art.chat()) if t >= m else pim("chatn", lambda: Image.new("RGB", (720, 1480), (10, 11, 15))))
    turn_head(H["sales"], g, ease(t, m, m + 0.5)); desk_order(t, o, span(t, o - 0.1, o + 0.7))
    if t < m + 0.25: CAM(t, [(s0, H["ds"] + V((1.5, -1.9, 1.75)), H["ds"] + V((-0.2, 0.7, 1.05)), 40), (m + 0.25, H["ds"] + V((0.95, -1.35, 1.6)), H["ds"] + V((-0.25, 0.5, 0.98)), 38)])
    else: CAM(t, [(m + 0.25, g + V((0.10, 0.36, 0.42)), g + V((0, 0.02, 0.0)), 34), (o, g + V((0.12, 0.44, 0.36)), g + V((0, 0.0, 0.05)), 34), (e, g + V((0.20, 0.66, 0.34)), g + V((0, 0, 0.17)), 34), (s1, g + V((0.10, 0.60, 0.30)), g + V((0, 0, 0.2)), 32)], dof=(g + V((0, 0.02, 0.0 if t < o else 0.2)), 5)); (vis(H["sales"], False), setattr(H["ch"][0], "hide_render", True)) if t >= m + 0.25 else None
    say(t, "TUESDAY · 9 A.M.", s0 + 0.1, m, px=96); say(t, "SUSPECT 1 · THE CHAT", m + 0.25, o + 0.25, px=84); say(t, "24 tons · by Friday", o + 0.3, e, px=104, color="#ff9a4d")
@group("m_paper")
def s_paper(t, s0, s1):
    k = "m_paper"; show_only("office"); office_light(); w = WW(k, "writes", frac=0.4); kk = span(t, w - 0.1, s1 - 0.25); n = int(round(kk * 32)); show(H["pad_m"], pim(f"pad_{n}", lambda: art.paper(n / 32))); sit_office(t, "f_sit_table_idle_neutral_01")
    pad = H["pad"]; R = Matrix.Rotation(pad.rotation_euler.z, 3, "Z"); X, Y = pen_at(kk); tip = pad.location + R @ V(((X / 1000 - 0.5) * 0.21, (0.5 - Y / 1414) * 0.297, 0.001)); tip.z += 0.012 * abs(math.sin(t * 21)) * (0.35 if 0 < kk < 1 else 0); d = V((-0.35, 0.45, 0.8)).normalized()
    pen_to(tip, d); P = H["sales"]; hold(P, "R", tip + d * 0.075 + V((-0.03, 0.075, 0.035)), (-0.6, 0.35, -0.6)); aim(P["arm"], "Bip01 R Hand", "Bip01 R Finger2", (0.25, -0.75, -0.55)); grip(P, "R", 0.55); turn_head(P, tip, 0.9)
    g = pad.location; tk = 1 - ease(t, w - 0.5, w + 0.35)
    if tk > 0.02: put(H["tk_off"], H["phone"]["root"].location.lerp(g, 1 - tk) + V((0, 0.02, 0.27 * tk + 0.02)), (0, 0, math.pi), tk)
    if t < w + 0.5: CAM(t, [(s0, H["ds"] + V((-1.15, -0.75, 1.6)), H["ds"] + V((-0.15, 0.5, 0.92)), 38), (w + 0.5, H["ds"] + V((-0.85, -0.55, 1.45)), H["ds"] + V((-0.12, 0.42, 0.88)), 36)])
    else: CAM(t, [(w + 0.5, g + V((0.36, 0.26, 0.42)), g + V((0, 0.0, 0)), 34), (s1, g + V((0.27, 0.22, 0.36)), g + V((0, 0.02, 0)), 32)], dof=(g, 5.6))
    say(t, "SUSPECT 2 · THE PAPER", w + 0.5, s1, px=84)
def pen_at(k):
    L = [("Order!!", 130, 130), ("Monarch", 118, 265), ("24 t  I-beams", 150, 400), ("by FRI ???", 140, 560)]; tot = sum(len(a[0]) for a in L); left = k * tot
    from PIL import ImageDraw; d = ImageDraw.Draw(Image.new("L", (8, 8)))
    for s, px, y in L:
        if left <= len(s): return 170 + d.textlength(s[:int(left)], font=art.F("Caveat", px, 700)), y + px * 0.45 + 20 * math.sin(left * 6.283)
        left -= len(s)
    return 640, 600
def pen_to(tip, d):
    p = H["pen"]; p.hide_render = False; ax = H["pen_axis"]; L = max(p.dimensions); e = V([1.0 if i == ax else 0.0 for i in range(3)]) * H.get("pen_sign", 1); p.rotation_mode = "QUATERNION"; p.rotation_quaternion = e.rotation_difference(V(d)); p.location = V(tip) + V(d) * L / 2
@group("m_sheet")
def s_sheet(t, s0, s1):
    k = "m_sheet"; ty = WW(k, "types", frac=0.25); o = WW(k, "one", 0, frac=0.7) - 0.1; show_only("office"); office_light(); laptop(t, span(t, ty, o - 0.1)); sit_office(t, None, "m_work_table" if t < o else "m_sit_table_idle_neutral_01"); g = LG(); vis(H["sales"], False)
    if t < ty + 0.3: CAM(t, [(s0, H["dp"] + V((-1.6, -1.35, 1.55)), H["dp"] + V((-0.1, 0.5, 1.0)), 38), (ty + 0.3, H["dp"] + V((-1.2, -1.1, 1.45)), H["dp"] + V((-0.1, 0.5, 0.98)), 38)])
    elif t < o: vis(H["plan"], False); H["ch"][1].hide_render = True; CAM(t, [(ty + 0.3, g + V((0.16, 0.62, 0.14)), g + V((0, 0, 0.04)), 34), (o, g + V((-0.04, 0.40, 0.03)), g + V((0.03, 0, -0.02)), 30)], dof=(g + V((0, -0.1, 0)), 5.6))
    else: CAM(t, [(o, g + V((1.25, 1.15, 0.72)), g + V((-0.05, 0.1, 0.02)), 40), (s1, g + V((1.0, 1.3, 0.62)), g + V((-0.05, 0.1, 0.02)), 40)])
    say(t, "SUSPECT 3 · THE SPREADSHEET", ty + 0.3, o, px=84); say(t, "Tom's copy", o, s1, px=104, color="#ff9a4d")
def crane_load(p, a=0.0, i=0):
    """Bundle i hangs from the crane at p (its bottom middle)."""
    A_, B_ = H["ord"][i]; A_.location = p; B_.location.z = -50; H["hook"].location = V(p) + V((0, 0, 2.05)); H["sling"][0].hide_render = H["sling"][1].hide_render = False
@group("m_call")
def s_call(t, s0, s1):
    k = "m_call"; y = WW(k, "it", frac=0.5) - 0.12
    if t < y - 0.9:
        show_only("office"); office_light(); sit_office(t, "f_sit_table_idle_neutral_01", None); vis(H["plan"], True); act(H["plan"], "m_cell_phone_talk_01", t, loc=H["dp"] + V((-1.35, -0.1, 0)), rz=15); place(H["phone"]["root"], (0, 0, -40)); yp = H["phone_o"]; phone_hand(H["plan"], "R", yp)
        g = H["dp"] + V((-1.35, -0.1, 1.45)); CAM(t, [(s0, g + V((0.7, -1.7, 0.1)), g + V((0.05, 0, -0.05)), 38), (y - 0.9, g + V((0.5, -1.35, 0.08)), g + V((0.05, 0, 0)), 38)], 0.01); return
    show_only("hall"); day(); truck(-30); crew(t, driver=False, stock=False); act(H["yard"], "m_cell_phone_talk_01", t, loc=(10.7, 5.0, 0), rz=-20); phone_hand(H["yard"], "R", H["yphone"]); sparks(t, (13.1, 6.4, 1.1), 1.0); vis(H["shop"], False); sh = 0.05 * math.exp(-max(0, t - y - 0.75) * 5) * math.sin(t * 60) if t > y + 0.75 else 0
    crane_load((6.6 + 0.25 * math.sin(t * 1.4), 8.8, max(1.6, 4.2 - 1.6 * (t - y + 0.9)))); H["ord"][0][0].rotation_euler.z = 0.12 * math.sin(t * 1.1); g = V((10.7, 5.0, 1.5)); CAM(t, [(y - 0.9, (12.25, 3.0, 1.68), g + V((0.32, 0.6, 0.02)), 42), (s1, (12.0, 3.35, 1.62), g + V((0.3, 0.6, 0.06)), 40)], 0.05); W_["cam"].location.z += sh
    say(t, "SUSPECT 4 · THE PHONE CALL", y - 0.9, y + 0.7, px=84); say(t, "WHAT?!", y + 1.2, s1, px=170, color="#ffd34d")
@group("m_board")
def s_board(t, s0, s1):
    k = "m_board"; wp = WW(k, "wipes", frac=0.25); wr = WW(k, "writes", frac=0.55); show_only("hall"); day(); truck(-30); crew(t, driver=False, shop=True, stock=False); u = span(t, wp - 0.05, wr - 0.1); q = span(t, wr + 0.1, s1 - 0.35)
    kb = (int(u * 24), int(q * 28)); show(H["board_m"], pim(f"board_{kb}", lambda: art.board(kb[1] / 28, wipe=kb[0] / 24))); fc = V((8.87, 9.62, 1.37)); w, h = 1.73, 1.136
    if q <= 0: r = int(u * 6) if u < 1 else 5; f = u * 6 - r; x = (f if r % 2 == 0 else 1 - f); ux, uy = x, (r + 0.5) / 6
    else: ux, uy = art.board_pen(q)
    tip = fc + V(((ux - 0.5) * w, -0.05, (0.5 - uy) * h)); P = H["yard"]; act(P, "m_idle_breathe_01", t, loc=(lerp(8.05, 9.0, ux) - 0.42, 9.0, 0), rz=158); d = V((-0.2, -0.75, -0.35)).normalized(); hold(P, "R", tip + V((-0.05, -0.16, -0.05)), (0.6, 0.1, -0.7)); aim(P["arm"], "Bip01 R Hand", "Bip01 R Finger2", (0.12, 0.9, 0.25)); grip(P, "R", 0.75); turn_head(P, tip, 0.8)
    if q > 0 or u >= 1: m = H["marker"]; m.hide_render = False; m.rotation_mode = "QUATERNION"; m.rotation_quaternion = V((1, 0, 0)).rotation_difference(d); m.location = tip + V((0, 0.04, 0)) + d * 0.071
    CAM(t, [(s0, (10.9, 6.6, 1.75), (8.95, 9.5, 1.42), 42), (wr, (10.5, 7.0, 1.7), (8.95, 9.55, 1.42), 40), (s1, (10.35, 7.35, 1.66), (8.85, 9.6, 1.42), 38)], 0.015)
    say(t, "SUSPECT 5 · THE WHITEBOARD", s0 + 0.2, wr + 0.2, px=84)
@group("m_friday")
def s_friday(t, s0, s1):
    k = "m_friday"; b = WW(k, "the", 1, frac=0.6) - 0.1; show_only("hall"); dawn(); y = lerp(-13.5, -1.8, 1 - (1 - span(t, s0, b - 0.15)) ** 2.2); truck(y); crew(t, driver=False, stock=False, shop=False, yard=False); P = H["driver"]
    if t < b: CAM(t, [(s0, (9.7, 9.5, 1.5), (3.2, -2.5, 1.5), 50), (b, (8.6, 9.0, 1.7), (3.6, -0.5, 1.2), 50)])
    else: vis(P, True); act(P, "m_gestic_shrug_01", t - b - 0.35, loop=False, loc=(5.9, 6.5, 0), rz=4); CAM(t, [(b, (7.3, -2.4, 0.7), (6.3, 4.6, 0.8), 46), (s1, (7.1, -1.3, 1.5), (6.35, 5.0, 0.7), 48)])
    say(t, "FRIDAY · 8 A.M.", s0 + 0.1, b, px=96); say(t, "0 of 24 tons", b + 0.25, s1, px=150, color="#ff5a3a")
@group("m_cost")
def s_cost(t, s0, s1):
    k = "m_cost"; a = WW(k, "a", 0, frac=0.28) - 0.05; e = WW(k, "and", frac=0.6) - 0.08
    if t < a:
        show_only("office"); office_light(); sit_office(t); g = H["phone"]["root"].location; H["phone"]["root"].rotation_euler.z = math.pi - 0.22 + 0.02 * math.sin(t * 90) * (math.sin(t * 7) > 0); show(H["phone"]["scr"], pim("callm", lambda: call_img("Monarch Build", (150, 70, 220)))); vis(H["sales"], False); H["ch"][0].hide_render = True; CAM(t, [(s0, g + V((0.16, 0.34, 0.30)), g, 32), (a, g + V((0.08, 0.26, 0.24)), g, 31)], 0.004, dof=(g, 5.6)); say(t, "Incoming call: customer", s0 + 0.1, a, px=84); return
    if t < e: show_only("site"); world(light=0.75, rotz=1.2); CAM(t, [(a, PX + V((-9, -13, 1.6)), PX + V((8, 6, 5.2)), 50), (e, PX + V((-6, -11, 2.6)), PX + V((8.5, 6, 5.6)), 50)]); say(t, "waiting for steel", a + 0.4, e, px=104); return
    show_only("office"); office_light(); sit_office(t); s, p = H["sales"], H["plan"]; q = span(t, e, s1); hs = lambda P: bone_head(P["arm"], "Bip01 Head") + V((0, 0, 0.08))
    act(H["boss_o"], "m_idle_breathe_01", t, loc=OX + V((0.05, 0.75, 0)), rz=0) if "boss_o" in H else None; phs = math.sin((t - e) * 2.6); turn_head(s, hs(p), 1.0 if phs > -0.4 else 0.0); turn_head(p, hs(s), 1.0 if phs > 0.1 else 0.0)
    CAM(t, [(e, OX + V((0, -3.0, 1.5)), OX + V((0, 0.9, 1.08)), 40), (s1, OX + V((0, -2.1, 1.4)), OX + V((0, 0.9, 1.12)), 42)])

# ---------------------------------------------------------------- the case board
def board_cards(t, on=None, pop=None):
    black()
    for i, c in enumerate(H["cards"]):
        s = 1.0 if pop is None or pop < 0 else back((t - pop - i * 0.16) / 0.3); c["root"].scale = (max(1e-3, s),) * 3; mat_val(c["hl"], 0.0 if on is None or on.get(i, 0) <= 0 else 7.0 * on[i])
    for i, o in enumerate(H["strings"]): o.hide_render = pop is not None and pop >= 0 and t < pop + 0.95 + i * 0.06
def board_cam(t, a, b): CAM(t, [(a, BX + V((0.25, -3.5, 0.1)), BX + V((0, 0, 0)), 34), (b, BX + V((-0.1, -3.1, 0.0)), BX, 34)] if LAND else [(a, BX + V((0.2, -3.9, 0.3)), BX + V((0, 0, 0.22)), 32), (b, BX + V((-0.1, -3.5, 0.2)), BX + V((0, 0, 0.22)), 32)])
@group("m_guess")
def s_guess(t, s0, s1):
    k = "m_guess"; show_only("board"); T = [WW(k, "chat", frac=0.3), WW(k, "paper", frac=0.42), WW(k, "spreadsheet", frac=0.54), WW(k, "phone", frac=0.66), WW(k, "whiteboard", frac=0.78)]; pk = WW(k, "pick", frac=0.88); on = {}
    for i, a in enumerate(T): b = T[i + 1] if i < 4 else pk; on[i] = ease(t, a - 0.1, a) * (1 - ease(t, b - 0.05, b + 0.1)) if t < pk else 0.35 + 0.35 * math.sin((t - pk) * 14 + i * 1.256)
    board_cards(t, on); i = max([j for j, a in enumerate(T) if t >= a - 0.15] or [-1])
    if i < 0 or t >= pk: board_cam(t, s0 if t < pk else pk, T[0] if t < pk else s1)
    else: a = T[i] - 0.15; b = T[i + 1] - 0.15 if i < 4 else pk; g = H["cards"][i]["root"].location; D = 1.0 if LAND else 0.9; CAM(t, [(a, g + V((0.18, -1.45 * D, 0.06)), g + V((0, 0, 0.0)), 36), (b, g + V((0.05, -1.25 * D, 0.03)), g, 36)])
    e = KE(k)
    for n in range(3): a = e + 0.02 + n * (s1 - e) / 3; say(t, str(3 - n), a, a + (s1 - e) / 3, px=330, y=(BH * 0.36 if LAND else 700), color="#ff8a3d")
    say(t, "WHO LOST THE ORDER?", s0, T[0] - 0.15, px=120)
    if 0 <= i and t < pk: say(t, ["THE CHAT", "THE PAPER", "THE SPREADSHEET", "THE PHONE CALL", "THE WHITEBOARD"][i], T[i] - 0.1, 1e9, px=120)

# ================================================================ ACT 3: rewind, and the answer
REW = [("m_friday", 0.9, 0.2), ("m_board", 0.9, 0.1), ("m_sheet", 0.9, 0.3), ("m_tue", 0.95, 0.5)]
def rewind(t, a, b, keys=REW):
    u = (t - a) / (b - a) * len(keys); i = min(len(keys) - 1, max(0, int(u))); k, x, y = keys[i]; peek(k, lerp(x, y, u - i)); ov("rewind", t0=a, t1=b)
@group("m_rewind")
def s_rewind(t, s0, s1):
    k = "m_rewind"; c = WW(k, "the", 0, frac=0.14) - 0.12; p = WW(k, "the", 2, frac=0.4) - 0.1; q = WW(k, "the", 4, frac=0.62) - 0.1
    p = WW(k, "paper", frac=0.4) - 0.3; q = WW(k, "spreadsheet", frac=0.62) - 0.3; c = WW(k, "chat", frac=0.14) - 0.3
    if t < c: return rewind(t, s0, c)
    show_only("office"); office_light(); ds, dp = H["ds"], H["dp"]
    if t < p:
        un = WW(k, "under", 0, frac=0.28); n = int(round(40 * (1 - ease(t, un - 0.6, un + 0.9)) * 1.0)); show(H["phone"]["scr"], pim(f"chat_{n}", lambda: art.chat(scroll=n / 40))); sit_office(t, None, "m_sit_table_idle_neutral_01"); H["ch"][0].hide_render = True; g = H["phone"]["root"].location; CAM(t, [(c, g + V((0.08, 0.26, 0.34)), g, 32), (p, g + V((0.0, 0.17, 0.27)), g + V((0, -0.01, 0)), 31)], dof=(g, 5.6)); say(t, "the DATE", c + 0.4, un - 0.05, px=120, color="#ff9a4d"); say(t, "under 40 newer messages", un - 0.05, p, px=96)
    elif t < q:
        un = WW(k, "under", 1, frac=0.5); sit_office(t, None, "m_sit_table_idle_neutral_01"); H["ch"][0].hide_render = True; show(H["pad_m"], pim("padst", lambda: art.paper(1.0, True))); g = H["pad"].location; m0 = g + Matrix.Rotation(H["pad"].rotation_euler.z, 3, "Z") @ V(((665 / 1000 - 0.5) * 0.21, (0.5 - 715 / 1414) * 0.297, 0.0)); lf = ease(t, un + 0.75, un + 1.35); H["mug"].location = m0 + V((0.20 * lf, 0.05 * lf, 0.10 * math.sin(lf * math.pi) - 0.012 * 0)); CAM(t, [(p, g + V((-0.16, 0.42, 0.40)), g, 32), (q, g + V((-0.05, 0.31, 0.32)), g + V((0, 0.02, 0)), 31)], dof=(g, 5.6)); say(t, "the AMOUNT", p + 0.3, un - 0.05, px=120, color="#ff9a4d"); say(t, "under a coffee cup", un - 0.05, q, px=96)
    else:
        w = WW(k, "went", frac=0.86) - 0.1; sit_office(t, None, "m_sit_table_idle_neutral_01" if t < w else None); laptop(t, 1.0); H["ch"][1].hide_render = t < w; vis(H["plan"], False); ng = ease(t, w, w + 0.5); office_light(1.0, ng); g = LG(); pl_ = ease(t, w + 0.05, w + 0.6)
        if t >= w: H["lap"].location += V((0, 1.2 * pl_, 0.5 * pl_)) if pl_ < 0.98 else V((0, 0, -60)); H["lap_q"].hide_render = pl_ > 0.98
        CAM(t, [(q, g + V((0.10, 0.52, 0.12)), g + V((0, 0, 0.03)), 34), (w, g + V((0.05, 0.46, 0.10)), g + V((0, 0, 0.03)), 34)]) if t < w else CAM(t, [(w, g + V((-1.15, -1.75, 0.72)), g + V((0.05, 0.1, 0)), 38), (s1, g + V((-0.95, -1.5, 0.62)), g + V((0.05, 0.1, 0)), 38)]); say(t, "EVERYTHING", q + 0.4, w, px=120, color="#ff9a4d"); say(t, "gone home since Wednesday", w, s1, px=96)
@group("m_half")
def s_half(t, s0, s1):
    k = "m_half"; b = WW(k, "and", frac=0.52) - 0.1; show_only("hall"); day(); truck(-30); crew(t, driver=False, stock=False)
    if t < b:
        act(H["yard"], "m_cell_phone_talk_01", t, loc=(9.4, 5.2, 0), rz=-20); phone_hand(H["yard"], "R", H["yphone"]); sparks(t, (13.1, 6.4, 1.1), 1.0); hb = bone_head(H["yard"]["arm"], "Bip01 Head"); CAM(t, [(s0, (10.35, 3.6, 1.66), hb + V((0.05, 0, 0.03)), 36), (b, (10.1, 3.9, 1.64), hb + V((0.03, 0, 0.04)), 34)], 0.02); say(t, '“24 ···ons of ···ams by ···day”', s0 + 0.15, b, px=96); return
    vis(H["yard"], False); kb = (24, 28); show(H["board_m"], pim(f"board_{kb}", lambda: art.board(1.0, wipe=1.0))); x = WW(k, "beams", frac=0.93) - 0.06; g = V((8.87, 9.62, 1.37)); CAM(t, [(b, g + V((0.7, -2.6, 0.2)), g, 36), (x, g + V((0.55, -2.35, 0.16)), g, 36)] if t < x else [(x, g + V((0.12, -1.55, 0.05)), g + V((0, 0, 0.02)), 36), (s1, g + V((0.08, -1.42, 0.04)), g + V((0, 0, 0.02)), 36)])
def build_shards():
    """The order card torn into five pieces that fit each other."""
    cl = coll("void"); m = pic_mat("shard_m", pim("ticket", art.ticket), 1.5, 0.35, 0.5); ed = flat("shard_e", (1.0, 0.3, 0.05), 0.5, emit=(1.0, 0.2, 0.02)); w, h = 1.6, 1.0; r = random.Random(9); H["shards"] = []; NJ = 40; cuts_ = []
    for i in range(6):
        x = -0.5 + i / 5; y = 0.0; L = []
        for j in range(NJ): y += (0 if i in (0, 5) else r.uniform(-0.011, 0.011)) - y * 0.12; L.append(x + y + (0 if i in (0, 5) else 0.022 * math.sin(j * 0.21 + i * 2.1) + r.uniform(-0.0025, 0.0025)))
        cuts_.append(L)
    for i in range(5):
        L = [(cuts_[i][j], -0.5 + j / (NJ - 1)) for j in range(NJ)]; R_ = [(cuts_[i + 1][j], -0.5 + j / (NJ - 1)) for j in range(NJ)]; cx = -0.4 + 0.2 * i; P = [(x, z) for x, z in R_] + [(x, z) for x, z in L[::-1]]; vs = [((x - cx) * w, y, z * h) for y in (-0.012, 0.012) for x, z in P]; n = len(P); fs = [tuple(range(n)), tuple(range(n, 2 * n))[::-1]] + [(a, n + a, n + (a + 1) % n, (a + 1) % n) for a in range(n)]
        o = mesh_obj(f"shard{i}", vs, fs, m, coll=cl); o.data.materials.append(ed); uv = o.data.uv_layers.new().data
        for p in o.data.polygons:
            p.material_index = 0 if p.index < 2 else 1
            for li in p.loop_indices: c = o.data.vertices[o.data.loops[li].vertex_index].co; uv[li].uv = (c.x / w + cx + 0.5, c.z / h + 0.5)
        o["cx"] = cx * w; H["shards"].append(o)
@group("m_twist")
def s_twist(t, s0, s1):
    k = "m_twist"; e = WW(k, "everybody", frac=0.4) - 0.1; n = WW(k, "nobody", 1, frac=0.7) - 0.1; show_only("void"); black()
    for o in H["bigparts"]: o.hide_render = True
    Z = 1.35; tear = 1 - (1 - span(t, e, e + 0.8)) ** 3; far = ease(t, n, s1); lbl = ["the date", "the amount", "the customer", "half a call", "one word"]
    for i, o in enumerate(H["shards"]):
        o.hide_render = False; a = (i - 2); q = tear * (0.32 + 0.5 * far); rr = random.Random(i + 3); up = i % 2 == 0; pos = V((o["cx"] + a * (q if LAND else 0.12 * tear), -0.2 * tear * rr.uniform(-1, 1), Z + tear * ((0.1 if up else -0.1) if LAND else (0.3 if up else -0.36)) + 0.02 * math.sin(t * 1.6 + i)))
        place(o, VX + pos, (0.12 * tear * rr.uniform(-1, 1), 0.2 * tear * rr.uniform(-1, 1), 0.5 * tear * rr.uniform(-1, 1) + 0.1 * math.sin(t + i) * tear)); 
        if t >= e + 0.5: lab(t, VX + pos + V((0, 0, -0.62 if LAND or not up else 0.64)), lbl[i], e + 0.5 + i * 0.09, s1)
    D = 1.0 if LAND else 1.35; CAM(t, [(s0, VX + V((0, -2.9 * D, Z + 0.1)), VX + V((0, 0, Z)), 38), (e, VX + V((0, -2.5 * D, Z + 0.1)), VX + V((0, 0, Z)), 38), (s1, VX + V((0.3, -4.1 if LAND else -3.6, Z + 0.25)), VX + V((0, 0, Z - 0.08)), 40)]); say(t, "NOBODY LOST IT", s0 + 0.2, e, px=130); say(t, "nobody had the whole thing", n, s1, px=100, color="#ff9a4d")
def paper_pile(t, n, a, dt, c, w=0.55, d=0.22):
    P, R_ = [], []; r = random.Random(12)
    for i in range(n):
        x, y, rz = r.uniform(-w, w), r.uniform(-d, d), r.uniform(-3, 3); u = span(t, a + i * dt, a + i * dt + 0.35)
        if u <= 0: continue
        P.append(V(c) + V((x, y, 0.004 + i * 0.0016 + 0.8 * (1 - u) ** 2))); R_.append(((1 - u) * r.uniform(-1, 1), (1 - u) * r.uniform(-1, 1), rz))
    H["papers"].set(P, R_)
@group("m_grow")
def s_grow(t, s0, s1):
    k = "m_grow"; a = WW(k, "you", frac=0.22) - 0.1; b = WW(k, "then", 0, frac=0.4) - 0.05; c = WW(k, "then", 1, frac=0.55) - 0.05; d = WW(k, "then", 2, frac=0.68) - 0.05; e = WW(k, "don't", frac=0.86) - 0.1; show_only("office"); office_light(); T = [a + 0.4, b + 0.3, c + 0.2, c + 0.8, d + 0.2]; laptop(t, 1.0)
    sit_office(t, "f_sit_table_idle_look_around" if t < d else None, "m_sit_table_idle_scratch_head"); H["mon"][0]["scr"]["tex"]; g0 = mon_pt(0, 0, 0.32)
    for i, (si, x, z) in enumerate(((1, 0.2, 0.42), (2, -0.2, 0.40), (3, 0.19, 0.27), (4, -0.19, 0.24), (5, 0.04, 0.44))): stick(0, si, x, z, back((t - T[i]) / 0.25))
    stick(0, 0, 0.0, 0.32, back((t - e + 0.35) / 0.3), a=-3); paper_pile(t, 110, a, 0.045, H["ds"] + V((-0.25, 0.0, T_)))
    if t < d: CAM(t, [(s0, OX + V((0.3, -3.9, 1.7)), OX + V((0, 1.0, 1.0)), 46), (d, OX + V((-1.0, -1.9, 1.75)), OX + V((-1.7, 0.7, 0.9)), 44)])
    else: H["ch"][0].hide_render = True; CAM(t, [(d, g0 + V((-0.42, 0.95, 0.16)), g0 + V((0, 0, -0.02)), 36), (e, g0 + V((-0.2, 0.62, 0.05)), g0, 34), (s1, g0 + V((-0.12, 0.46, 0.02)), g0 + V((0, 0, 0)), 32)], dof=(g0, 6))

# ================================================================ ACT 4: the same week, one place
def swirl(t, a, b, c):
    """Every paper in the office lifts off, circles and dives into one point c. 0 before a, all in after b."""
    P, R_, S_ = [], [], []; r = random.Random(21); D = b - a
    for i in range(240):
        d = H["ds"] if i % 2 else H["dp"]; p0 = d + V((r.uniform(-0.8, 0.8), r.uniform(-0.35, 0.35), T_ + 0.004 + (i // 2) * 0.0012)); w = r.random(); u = span(t, a + w * D * 0.55, a + w * D * 0.55 + D * 0.45); an, rad, hz = r.uniform(0, 6.283), r.uniform(0.7, 1.9), r.uniform(-0.25, 0.75); rz = r.uniform(-3, 3)
        if u >= 1: continue
        e = sm(u); th = an + 5.5 * u + 0.8 * (t - a) * (u > 0); orb = V(c) + V((math.cos(th) * rad * (1 - e) ** 0.8, math.sin(th) * rad * 0.7 * (1 - e) ** 0.8, hz * (1 - e))); q = p0.lerp(orb, sm(min(1, u * 2.2))); P.append(q); f = min(1, u * 3); R_.append((f * (th * 1.7 + i), f * math.sin(th * 1.3 + i) * 1.3, rz + f * th)); s = 1 - 0.75 * max(0, (u - 0.7) / 0.3); S_.append((s, s, s))
    H["papers"].set(P, R_, S_)
@group("s_same")
def s_same(t, s0, s1):
    k = "s_same"; f = WW(k, "same", 1, frac=0.3) - 0.15; o = WW(k, "one", 0, frac=0.52) - 0.1; pl_ = WW(k, "place", 0, frac=0.8)
    if t < f: return rewind(t, s0, f, [("m_friday", 0.95, 0.1), ("m_sheet", 0.9, 0.2), ("m_tue", 0.9, 0.3)])
    show_only("office"); office_light(1.0 - 0.45 * ease(t, f, o)); sit_office(t, "f_sit_table_idle_look_around", "m_sit_table_idle_neutral_01"); c = OX + V((0.05, 0.15, 1.62)); a = f - 0.3; b = pl_ - 0.15; swirl(t, a, b, c); q = ease(t, o - 0.4, b); cl_ = ease(t, pl_ - 0.05, pl_ + 0.55); m = mon_pt(0, 0, 0.32); pc = c.lerp(m, cl_) + V((0, 0, 0.35 * math.sin(cl_ * math.pi))); r = (0.1 + 2.3 * q) * (1 - 0.92 * cl_); H["core"].location = V((0, 0, -50)); put(H["tk_off"], pc if q > 0.02 and cl_ < 0.99 else V((0, 0, -50)), (0, 0, (0.0 if t < pl_ + 0.1 else math.pi) + 7.0 * (1 - q) ** 2 + 0.2 * math.sin(t * 2.4)), r); H["core_l"].location = pc; H["core_l"].data.energy = 260 * q * (1 - cl_)
    turn_head(H["sales"], pc, ease(t, f, f + 0.6)); turn_head(H["plan"], pc, ease(t, f + 0.1, f + 0.7)); on = t > pl_ + 0.5; show(H["mon"][0]["scr"], capm("a01") if on else pim("desk_scr", None)); H["lap"].location.z = -60 if t > f + 0.3 else H["lap"].location.z; H["lap_q"].hide_render = t > f + 0.3
    if t < pl_ + 0.1: CAM(t, [(f, OX + V((0.0, -4.0 if LAND else -3.0, 1.5)), OX + V((0, 0.7, 1.15)), 48), (b, OX + V((-0.6 if LAND else -0.25, -3.0 if LAND else -1.7, 1.35)), OX + V((0, 0.6, 1.4)), 48)])
    else: H["ch"][0].hide_render = True; vis(H["sales"], False); CAM(t, [(pl_ + 0.1, m + V((-0.75, 1.5, 0.3)), m, 40), (s1, m + V((-0.2, 0.85, 0.08)), m, 36)])
    say(t, "ONE PLACE", pl_ + 0.1, s1, px=150)
def trail_line(t, pts, a, b, cl, key, r=0.012):
    """The order's glowing path: a tube along pts, drawn up to the moment."""
    if key not in H["trail"]: m = val_emit("trail_" + key, (1.0, 0.24, 0.02), 6.0); H["trail"][key] = (curve_tube("trail_" + key, pts, r, m, coll(cl), 24), m)
    o = H["trail"][key][0]; o.data.bevel_factor_end = clamp((t - a) / (b - a)); o.hide_render = t < a
@group("s_flow")
def s_flow(t, s0, s1):
    k = "s_flow"; on = WW(k, "once", frac=0.24); sa = WW(k, "sales", frac=0.3) - 0.1; st = WW(k, "the", 1, frac=0.42) - 0.1; sh = WW(k, "the", 2, frac=0.55) - 0.1; mk = WW(k, "marks", frac=0.85) - 0.1; st = WW(k, "stockroom", frac=0.42) - 0.25; sh = WW(k, "shop", frac=0.55) - 0.25
    if t < sa:
        show_only("office"); office_light(); sit_office(t, None); H["ch"][0].hide_render = True; L = ["a01", "a02", "a03", "a05", "a07", "a08"]; i = min(5, int(span(t, s0 + 0.2, on) * 5.99)); show(H["mon"][0]["scr"], capm(L[i])); m = mon_pt(0, 0, 0.32); CAM(t, [(s0, m + V((-0.14, 0.72, 0.06)), m, 34), (sa, m + V((0.0, 0.52, 0.02)), m, 32)]); say(t, "Order 1049", on - 0.3, sa, px=120); return
    if t < st: show_only("office"); office_light(); sit_office(t); show(H["mon"][0]["scr"], capm("b00")); g = H["ds"] + V((0.05, 0.6, 1.02)); put(H["tk_off"], H["ds"] + V((-0.35, 0.05, 1.18)), (0, 0, 0.3 * math.sin(t * 2)), 1.0); turn_head(H["sales"], mon_pt(0, 0, 0.32), 0.8); CAM(t, [(sa, g + V((-0.8, -1.8, 0.35)), g, 38), (st, g + V((-0.5, -1.5, 0.3)), g, 38)]); return
    show_only("hall"); day(); truck(-30); crew(t, driver=False)
    if t < sh:
        u = ease(t, st, sh); act(H["stock"], "m_documents_check", t, loc=(10.0, 8.6, 0), rz=205); p = V((lerp(8.6, 11.0, u), lerp(7.6, 8.45, u), 1.55 + 0.1 * math.sin(t * 3))); put(H["tk_hall"], p, (0, 0, -0.2), 0.9); trail_line(t, [(4, 3.5, 1.2), (7, 6.2, 1.9), (9.4, 8.0, 1.5), (11.2, 8.5, 1.5)], st - 0.2, sh, "hall", "stock"); turn_head(H["stock"], p, 0.9); CAM(t, [(st, (8.2, 4.4, 1.6), (10.6, 9.2, 1.35), 42), (sh, (8.9, 5.0, 1.6), (11.0, 9.4, 1.35), 42)]); [H["trail"][q][0].__setattr__("hide_render", True) for q in H["trail"] if q != "stock"]; return
    [v[0].__setattr__("hide_render", True) for v in H["trail"].values()]; show(H["shop_scr"], capm("c03"));  act(H["shop"], "m_work_mid", t, loc=(12.05, 7.55, 0), rz=158) ; S_ = H["shop"]; sp = H["shop"]; g = V((11.3, 8.3, 1.55)); u = ease(t, mk, mk + 0.4) * (1 - ease(t, mk + 0.7, mk + 1.2)); hold(sp, "R", g + V((0.32, -0.42, -0.12 + 0.1 * u)), (0.5, -0.2, -0.8)) if u > 0.02 else None; turn_head(sp, g, 0.9)
    CAM(t, [(sh, (13.6, 5.4, 1.85), g + V((0.15, 0, -0.05)), 40), (mk, (12.6, 6.3, 1.75), g + V((0.05, 0, 0)), 36), (s1, (12.15, 6.85, 1.66), g, 34)]); say(t, "CUT · DONE", mk + 0.5, s1, px=130, color="#6fe08a")
def big_cam(t, a, b, x0=0.0, z0=0.0, x1=0.0, z1=0.0, d0=3.2, d1=2.0, yaw0=-0.35, yaw1=0.0, fov=38):
    """Moves on the big monitor: (x, z) = where on its face (metres from its centre)."""
    D = 1.0 if LAND else 1.0; f = lambda x, z, d, y: VX + V((x + math.sin(y) * d, -math.cos(y) * d, 1.56 + z + 0.12 * d / 3)); CAM(t, [(a, f(x0, z0, d0 * D, yaw0), VX + V((x0, 0, 1.56 + z0)), fov), (b, f(x1, z1, d1 * D, yaw1), VX + V((x1, 0, 1.56 + z1)), fov)])
PXZ = lambda px, py: ((px / 1280 - 0.5) * 3.2, (0.5 - py / 720) * 1.8)   # a page pixel of a capture -> the monitor's face
@group("s_alert")
def s_alert(t, s0, s1):
    k = "s_alert"; l = WW(k, "and", frac=0.52) - 0.1; tu = WW(k, "tuesday", frac=0.8) - 0.15; nf = WW(k, "not", frac=0.9) - 0.05; show_only("void"); black(); x, z = PXZ(1000, 352)
    if t < l: show(H["big"]["scr"], capm("c02")); big_cam(t, s0, l, 0, 0, x - 0.55, z + 0.02, 3.6, 1.75 if LAND else 1.9, -0.5, -0.1); a = WW(k, "low", frac=0.18); (ov("ring", p=list(VX + V((x + 0.22, -0.02, 1.56 + z))), t0=a, t1=l, r=210) if t >= a else None); return
    show(H["big"]["scr"], capm("c03")); big_cam(t, l, s1, 0.2, 0.0, 0.0, 0.1, 2.6, 3.4, 0.45, 0.15); say(t, "TUESDAY", tu, nf, px=170, color="#6fe08a"); say(t, "not Friday", nf, s1, px=150, color="#ff6a4a")
@group("s_truck")
def s_truck(t, s0, s1):
    k = "s_truck"; h = WW(k, "and", frac=0.55); show_only("hall"); day(0.95, 0.35); truck(-1.8, 1); in_bay(0); crew(t, driver=True, stock=True); act(H["driver"], "m_idle_look_around_01", t, loc=(4.75, -1.3, 0), rz=110); act(H["yard"], "m_idle_breathe_01", t, loc=(5.4, 5.4, 0), rz=-60); u = span(t, s0 - 0.3, s1 - 0.2); p = V((3.08, 3.1, lerp(4.2, 1.34, 1 - (1 - u) ** 1.7))); crane_load(p + V((0.02 * math.sin(t * 2), 0, 0)), i=1); H["ord"][1][1].location = (3.08, 3.1, 1.23); turn_head(H["yard"], p, 0.9)
    for i in (2, 3): a, b = H["ord"][i]; x = (5.85, 6.95)[i % 2]; a.location = (x, 3.6, 0.1); b.location = (x, 3.6, 0)
    put(H["tk_hall"], p + V((0.62, 0, 0.55)), (0, 0, math.pi / 2 + 0.0), 0.9); CAM(t, [(s0, (9.3, -2.6, 2.3), (3.6, 3.0, 1.9), 46), (s1, (8.0, 0.4, 1.7), (3.4, 3.0, 1.75), 44)], 0.01)
@group("s_boss")
def s_boss(t, s0, s1):
    show_only("home"); world(dark=1.0, light=0.16); P = H["boss"]; act(P, "m_sit_chair_idle_relaxed_01", t, loc=HX + V((0.1, 0.18, 0)), rz=0, sit=0.62); g = HX + V((0.12, -0.42, 1.0)); r = H["hphone"]["root"]; hd = bone_head(P["arm"], "Bip01 Head") + V((0, 0, 0.08)); n = (hd - g).normalized(); up = V((0, 0, 1)); up -= n * up.dot(n); up.normalize(); x = up.cross(n); r.location = g; r.rotation_mode = "XYZ"; r.rotation_euler = Matrix((x, up, n)).transposed().to_euler()
    hold(P, "L", g + V((0.05, 0.05, -0.10)), (0.7, 0.1, -0.7)); aim(P["arm"], "Bip01 L Hand", "Bip01 L Finger2", (-0.25, -0.2, 0.95)); hold(P, "R", g + V((-0.06, 0.05, -0.12)), (-0.7, 0.1, -0.7)); aim(P["arm"], "Bip01 R Hand", "Bip01 R Finger2", (0.25, -0.2, 0.9)); grip(P, "L", 0.35); grip(P, "R", 0.35); turn_head(P, g, 1.0); H["hglow"].location = g + n * 0.12
    c = WW("s_boss", "checks", frac=0.45)
    if t < c + 0.15: CAM(t, [(s0, HX + V((-1.9, -2.5, 1.35)), HX + V((0.1, 0.2, 0.85)), 42), (c + 0.15, HX + V((-1.5, -2.2, 1.3)), HX + V((0.1, 0.2, 0.88)), 40)])
    else: q = hd + V((0.30, 0.12, 0.12)); CAM(t, [(c + 0.15, q, g, 38), (s1, q + V((-0.03, -0.10, -0.03)), g, 34)], dof=(g, 5.6)) 
@group("s_friday")
def s_friday2(t, s0, s1):
    k = "s_friday"; b = WW(k, "and", frac=0.6) - 0.1; show_only("hall"); dawn(); truck(-1.8, 4); crew(t, stock=True)
    if t < b: vis(H["driver"], False); CAM(t, [(s0, (9.7, 9.5, 1.5), (3.6, -1.0, 1.7), 50), (b, (9.2, 8.2, 1.6), (3.4, 0.0, 1.8), 50)]); vis(H["yard"], False); vis(H["stock"], False)
    else:
        act(H["driver"], "m_cheer_01", t - b, off=24, loc=(5.2, -0.6, 0), rz=22); act(H["yard"], "m_cheer_01", t - b, off=34, loc=(6.3, 0.1, 0), rz=14); act(H["stock"], "f_cheer_01", t - b, off=30, loc=(7.3, -0.3, 0), rz=0); vis(H["shop"], False); u = back(span(t, b + 0.15, b + 0.7)); put(H["tk_hall"], (3.95, 1.8, 2.9), (0, 0, 0.75 + 0.15 * math.sin(t * 2)), 1.5 * u); CAM(t, [(b, (8.9, -4.6, 1.2), (5.0, 0.8, 1.5), 48), (s1, (8.9, -5.9, 1.5), (4.8, 0.8, 1.6), 48)])
    say(t, "FRIDAY · 8 A.M.", s0 + 0.1, b, px=96); say(t, "24 of 24 tons", b + 0.2, s1, px=150, color="#6fe08a")

# ================================================================ ACT 5: it is real - click it
def build_vprops():
    cl = coll("void"); D = {}
    cur = mesh_obj("cursor", [(x * 0.011, -0.03, -y * 0.011) for x, y in ((0, 0), (0, 17), (4, 13.2), (6.6, 19.2), (9.2, 18), (6.6, 12.2), (12, 12))] , [(0, 1, 2, 3, 4, 5, 6)], flat("curm", (0.02, 0.02, 0.02), 0.4), coll=cl); cu2 = mesh_obj("cursor2", [(x * 0.0138 - 0.012, -0.022, -y * 0.0132 + 0.022) for x, y in ((0, 0), (0, 18.6), (4, 14.2), (6.6, 20.4), (10.2, 18.8), (7.8, 13.2), (13.2, 13.2))], [(0, 1, 2, 3, 4, 5, 6)], emit("cur2", (1, 1, 1), 1.4), cl if False else coll("void")) if False else None
    m2 = emit("curw", (1, 1, 1), 1.5); w = mesh_obj("cursorw", [(x * 0.0135 - 0.014, -0.022, -y * 0.0131 + 0.03) for x, y in ((0, 0), (0, 19), (4, 15), (6.4, 20.6), (10.2, 19), (8, 13.6), (14, 13.6))], [(0, 1, 2, 3, 4, 5, 6)], m2, coll=cl); w.parent = cur; D["cur"] = cur; D["curw"] = w
    D["plan"] = quad("plan", 1.0, 1.32, pic_mat("plan_m", pim("plan", plan_img), 0.0, 0.7), cl); D["cal"] = quad("cal", 1.7, 1.32, pic_mat("cal_m", pim("cal0", lambda: cal_img(0)), 0.9, 0.5), cl); D["code"] = quad("code", 2.0, 1.25, pic_mat("code_m", pim("code", code_img), 1.0, 0.4), cl); D["bub"] = quad("bub", 1.5, 0.94, pic_mat("bub_m", pim("bub", bub_img), 1.0, 0.4), cl); H["vprops"] = D
def plan_img():
    from PIL import ImageDraw; im = Image.new("RGB", (1000, 1320), (250, 249, 245)); d = ImageDraw.Draw(im); F = art.F; d.rectangle((0, 0, 1000, 22), fill=art.OR); d.text((80, 80), "Project plan", font=F("SpaceGrotesk", 92, 700), fill=(16, 16, 18)); y = 250
    for a, b in (("Scope", 0.86), ("", 0.7), ("Screens", 0.8), ("", 0.62), ("Timeline", 0.76)):
        if a: d.text((80, y), a, font=F("SpaceGrotesk", 44, 600), fill=(60, 60, 66))
        d.rounded_rectangle((330, y + 14, 330 + 600 * b, y + 36), 10, fill=(214, 212, 204)); y += 92
    d.rounded_rectangle((70, 780, 930, 1010), 28, fill=(16, 16, 18)); d.text((500, 895), "FIXED PRICE", font=F("SpaceGrotesk", 110, 700), fill=art.OR, anchor="mm"); d.line((80, 1200, 480, 1200), fill=(60, 60, 66), width=4); d.text((110, 1080), "agreed", font=F("Caveat", 130, 700), fill=(24, 48, 130)); return im
def cal_img(n):
    from PIL import ImageDraw; im = Image.new("RGB", (1360, 1056), (18, 18, 21)); d = ImageDraw.Draw(im); F = art.F
    for i, s in enumerate(("MON", "TUE", "WED", "THU", "FRI")): d.text((136 + i * 272, 70), s, font=F("SpaceGrotesk", 60, 700), fill=art.OR if i == 4 else (150, 150, 158), anchor="mm")
    for r in range(4):
        for c in range(5):
            x, y = 16 + c * 272, 140 + r * 224; f = c == 4 and r < n; d.rounded_rectangle((x, y, x + 240, y + 200), 22, fill=art.OR if f else (34, 34, 39))
            if f: d.text((x + 120, y + 100), "DEMO", font=F("SpaceGrotesk", 66, 700), fill="white", anchor="mm")
    return im
def code_img():
    from PIL import ImageDraw; im = Image.new("RGB", (1600, 1000), (13, 14, 18)); d = ImageDraw.Draw(im); F = art.F; r = random.Random(2); d.rectangle((0, 0, 1600, 90), fill=(26, 27, 33)); d.text((40, 20), "your-company / your-app", font=F("JetBrainsMono", 42, 600), fill=(235, 235, 240)); y = 130; C = [(255, 122, 0), (150, 120, 255), (110, 170, 255), (150, 155, 168)]
    for i in range(12):
        x = 60 + r.choice((0, 50, 100, 100)); 
        for j in range(r.randrange(2, 5)): w = r.randrange(80, 300); d.rounded_rectangle((x, y, x + w, y + 24), 8, fill=r.choice(C)); x += w + 26
        y += 52
    d.rounded_rectangle((60, 800, 1540, 950), 28, fill=art.OR); d.text((800, 875), "Owner: you", font=F("SpaceGrotesk", 96, 700), fill="white", anchor="mm"); return im
BUBS = (("t", ("Are you open Sunday?",)), ("m", ("Yes, 10 to 4. Want me", "to book you a table?")), ("t", ("Yes please! For two.",)), ("m", ("Done. Table for two,", "Sunday at noon.")))
def bub_img(n=2, typing=False):
    """The chat helper's window with the first n messages (and the three typing dots), newest at the bottom."""
    from PIL import ImageDraw; im = Image.new("RGB", (960, 600), (16, 18, 24)); d = ImageDraw.Draw(im); F = art.F; M = [(s, tx) for s, tx in BUBS[:n]] + ([(BUBS[n][0], None)] if typing else [])
    h = lambda tx: 90 if tx is None else 40 + 62 * len(tx); y = 110 + min(0, 440 - sum(h(tx) + 24 for _, tx in M))
    for s, tx in M:
        w = 170 if tx is None else 80 + max(int(d.textlength(l, font=F("Inter", 48, 560))) for l in tx); x = 40 if s == "t" else 920 - w; d.rounded_rectangle((x, y, x + w, y + h(tx)), 38, fill=art.OR if s == "m" else (44, 48, 58))
        for r, l in enumerate(tx or ()): d.text((x + 40, y + 18 + 62 * r), l, font=F("Inter", 48, 560), fill="white")
        if tx is None: [d.ellipse((x + 42 + 34 * r, y + 36, x + 60 + 34 * r, y + 54), fill="white") for r in range(3)]
        y += h(tx) + 24
    d.rectangle((0, 0, 960, 92), fill=(24, 27, 35)); d.text((40, 24), "12:04 AM", font=F("Inter", 40, 600), fill=(170, 176, 190)); return im
def cursor(t, keys, z=0.0):
    """The mouse pointer over the big monitor: keys = [(t, page x, page y)]."""
    c = H["vprops"]["cur"]; H["vprops"]["curw"].hide_render = c.hide_render = False
    i = max([j for j, k in enumerate(keys) if t >= k[0]] or [0]); a = keys[i]; b = keys[min(i + 1, len(keys) - 1)]; u = sm(span(t, a[0], b[0])) if b is not a else 0; x, zz = PXZ(lerp(a[1], b[1], u), lerp(a[2], b[2], u)); r = H["big"]["root"]; c.location = r.location + V((x, 0, zz))
@group("p_demo")
def s_demo(t, s0, s1):
    k = "p_demo"; l = WW(k, "they", frac=0.36) - 0.05; ty = WW(k, "we", frac=0.62) - 0.1; show_only("void"); black(); D = s1 - ty; T = [ty, ty + 0.12 * D, ty + 0.24 * D, ty + 0.38 * D, ty + 0.5 * D, ty + 0.6 * D, ty + 0.78 * D]; L = ["a01", "a02", "a03", "a05", "a06", "a07", "a08"]
    if t < l: show(H["big"]["scr"], capm("b00")); big_cam(t, s0, l, 0, 0, 0, 0, 6.2, 3.6, -0.85, -0.45, 40)
    elif t < ty: show(H["big"]["scr"], capm("c00")); big_cam(t, l, ty, 0.1, 0, 0.1, 0, 3.5, 2.7, 0.5, 0.2)
    else:
        i = max([j for j, a in enumerate(T) if t >= a]); show(H["big"]["scr"], capm(L[i])); q = i == 6; big_cam(t, ty, s1, 0.0, 0.05, 0.0, 0.05, 2.5, 2.05, -0.22, 0.02); cursor(t, [(ty, 1000, 160), (T[1], 800, 252), (T[2], 560, 322), (T[3], 760, 322), (T[4], 560, 396), (T[5], 800, 470), (T[6] - 0.1, 818, 536), (s1, 818, 536)])
    say(t, "LIVE DEMO", l, ty, px=110, sub="ForgeOS · by Telebuck")
@group("p_click")
def s_click(t, s0, s1):
    k = "p_click"; a = WW(k, "open", frac=0.3) - 0.1; b = WW(k, "move", frac=0.5) - 0.1; c = WW(k, "break", frac=0.72) - 0.1; show_only("void"); black()
    if t < a: show(H["big"]["scr"], capm("c03")); big_cam(t, s0, a, 0, 0, 0, 0, 3.4, 2.7, -0.5, -0.3); cursor(t, [(s0, 900, 500), (a, 110, 72)])
    elif t < b: show(H["big"]["scr"], capm("c00")); big_cam(t, a, b, 0.2, 0.1, 0.2, 0.1, 2.5, 2.2, -0.25, 0.1); cursor(t, [(a, 110, 72), (b, 700, 300)])
    elif t < c: m = lerp(b, c, 0.62); show(H["big"]["scr"], capm("b01") if t < m else capm("b02")); big_cam(t, b, c, 0.1, 0.2, 0.3, 0.25, 2.1, 1.8, 0.15, 0.0); cursor(t, [(b + 0.25, 730, 196), (m, 1024, 196), (c, 1024, 206)])
    else:
        q = t - c; w = WW(k, "it's", frac=0.93) - 0.1; sh = math.exp(-max(0, q - 0.25) * 4) * (q > 0.25); show(H["big"]["scr"], capm("c04") if t < w else capm("c00")); R_ = H["big"]["root"]; R_.rotation_euler = (0.02 * sh * math.sin(q * 50), 0.05 * sh * math.sin(q * 38), 0); big_cam(t, c, s1, 0, 0, 0, 0, 2.9, 3.3, 0.1, -0.15); cursor(t, [(c, 1024, 206), (c + 0.25, 640, 360), (w, 640, 360), (s1, 640, 380)])
def thumb(n, loc, rz=0.0, s=1.0, tilt=0.0): q = H["thumbs"][n]; place(q, VX + V(loc), (tilt, 0, rz), max(1e-3, s))
@group("p_who")
def s_who(t, s0, s1):
    k = "p_who"; show_only("void"); black(); [setattr(o, "hide_render", True) for o in H["bigparts"]]; W5 = [("shops", "shelf-retail-pos-erp"), ("clinics", "carelink-clinic-crm"), ("gyms", "pulse-gym-member-crm"), ("hotels", "staylog-hotel-pms"), ("factories", "forgeos-steel-erp")]; T = [WW(k, w, frac=0.68 + 0.07 * i) for i, (w, _) in enumerate(W5)]; a = T[0] - 0.25
    bw = [WW(k, "builds", frac=0.31) - 0.1, WW(k, "around", frac=0.39) - 0.05, WW(k, "your", frac=0.5) - 0.1]   # what it builds: the paper folding, the office, the truck
    if bw[0] <= t < a: n = 0 if t < bw[1] else 1 if t < bw[2] else 2; e = (bw + [a])[n + 1]; p_, x, y = (("s_same", 0.58, 0.74), ("s_flow", 0.42, 0.5), ("s_truck", 0.3, 0.62))[n]; peek(p_, lerp(x, y, (t - bw[n]) / (e - bw[n]))); return
    if t < a: u = ease(t, s0 + 0.1, s0 + 0.7); place(H["logo"], VX + V((0, 0, 1.5))); mat_val(H["logo"].data.materials[0], 1.6 * u); D = 1.0 if LAND else 1.8; CAM(t, [(s0, VX + V((-0.5, -4.6 * D, 1.6)), VX + V((0, 0, 1.45)), 40), (a, VX + V((0.3, -4.1 * D, 1.55)), VX + V((0, 0, 1.45)), 40)]); return
    i = max([j for j, x in enumerate(T) if t >= x - 0.12] or [0]); X = [j * 2.05 for j in range(5)]
    for j, (w, n) in enumerate(W5): thumb(n, (X[j], 0.0 if j != i else -0.25 * ease(t, T[j] - 0.12, T[j] + 0.1), 1.35), 0.0, back((t - T[j] + 0.3) / 0.35))
    p = lambda j: (X[j], 0); keys = [x for j in range(5) for x in ((T[j] - 0.1, VX + V((X[j] - 0.4, -2.0 if LAND else -3.6, 1.5)), VX + V((X[j], 0, 1.42)), 36), ((T[j + 1] - 0.34) if j < 4 else T[4] + 0.55, VX + V((X[j] - 0.15, -1.9 if LAND else -3.4, 1.48)), VX + V((X[j], 0, 1.42)), 36))] + [(max(T[4] + 1.1, s1 - 0.35), VX + V((X[2] + 0.3, -11.5, 2.0)), VX + V((X[2], 0, 1.35)), 50)]; CAM(t, keys); say(t, ["SHOPS", "CLINICS", "GYMS", "HOTELS", "FACTORIES"][i], T[i] - 0.05, T[i + 1] - 0.05 if i < 4 else s1, px=130)
@group("p_more")
def s_more(t, s0, s1):
    k = "p_more"; a = WW(k, "phone", frac=0.24) - 0.1; b = WW(k, "and", frac=0.4) - 0.1; show_only("void"); black(); [setattr(o, "hide_render", True) for o in H["bigparts"]]
    if t < a:
        L = ["ember-oak-restaurant", "ironforge-gym", "the-aurelian-hotel", "lumen-dental-studio-dental", "atelier-vey-retail", "bloom-coffee-cafe", "volt-cars-auto", "nestfinder-realestate", "plane-architects-architecture"]; [thumb(n, ((j % 3 - 1) * 1.75, 0.2 * (j % 2), 0.75 + (j // 3) * 1.12), 0.0, back((t - s0 + 0.3 - j * 0.05) / 0.3)) for j, n in enumerate(L)]; CAM(t, [(s0, VX + V((-1.1, -3.6 if LAND else -6, 1.4)), VX + V((0, 0, 1.75)), 42), (a, VX + V((0.5, -4.1 if LAND else -6.6, 1.9)), VX + V((0, 0, 1.8)), 42)]); say(t, "WEBSITES", s0, a, px=130); return
    if t < b: [thumb(n, ((j - 1) * 1.0, -0.12 * (j == 1), 1.25), (1 - j) * 0.22, back((t - a + 0.2 - j * 0.1) / 0.35)) for j, n in enumerate(("munch-food-delivery-app", "roomy-hotel-booking-app", "nova-banking-wallet-app"))]; CAM(t, [(a, VX + V((0.6, -2.3 if LAND else -4.6, 1.2)), VX + V((0, 0, 1.25)), 40), (b, VX + V((-0.3, -2.6 if LAND else -5, 1.4)), VX + V((0, 0, 1.25)), 40)]); say(t, "APPS", a, b, px=130); return
    q = H["vprops"]["bub"]; q.hide_render = False; g = (s1 - b) / 4.2; n, ty = max(x for x in ((0.0, 1, False), (0.45, 1, True), (1.0, 2, False), (1.95, 3, False), (2.35, 3, True), (2.85, 4, False)) if t - b >= x[0] * g or x[0] == 0)[1:]; show(q.data.materials[0], pim(f"bub{n}{ty}", lambda: bub_img(n, ty))); place(q, VX + V((0, 0, 1.4)), (0, 0, 0.12 * math.sin(t * 1.2)), back((t - b + 0.1) / 0.35)); dx = -0.42 if LAND else 0.0; CAM(t, [(b, VX + V((-0.4 + dx, -2.2 if LAND else -4.4, 1.5)), VX + V((dx, 0, 1.4)), 40), (s1, VX + V((0.25 + dx, -1.95 if LAND else -4.0, 1.45)), VX + V((dx, 0, 1.4)), 40)]); say(t, "12:04 A.M.", WW(k, "midnight", frac=0.75) - 0.2, s1, **(dict(px=104, x=430, y=430) if LAND else dict(px=130)))
@group("p_how")
def s_how(t, s0, s1):
    k = "p_how"; dx = -0.62 if LAND else 0.0; hw = dict(px=88, x=520, y=430) if LAND else dict(px=110); a = WW(k, "then", 0, frac=0.24) - 0.1; b = WW(k, "and", frac=0.52) - 0.1; show_only("void"); black(); [setattr(o, "hide_render", True) for o in H["bigparts"]]
    if t < a: P = H["phone_v"]; show(P["scr"], pim("callimg", call_img)); sh = 0.05 * math.sin(t * 46) * (0.5 + 0.5 * math.sin(t * 7)); place(P["root"], VX + V((0, 0, 1.4)), (math.pi / 2, sh, 0), 8.0); CAM(t, [(s0, VX + V((-0.6 + dx, -2.3 if LAND else -3.4, 1.5)), VX + V((dx, 0, 1.4)), 40), (a, VX + V((0.1 + dx, -1.95 if LAND else -3.1, 1.45)), VX + V((dx, 0, 1.4)), 40)]); say(t, "1 · FREE CALL", s0 + 0.2, a, **hw); return
    if t < b: q = H["vprops"]["plan"]; q.hide_render = False; f = WW(k, "fixed", frac=0.42) - 0.2; u = back((t - a + 0.05) / 0.35); place(q, VX + V((0, 0, 1.45)), (0, 0, 0.5 * (1 - ease(t, a, a + 0.6))), u); CAM(t, [(a, VX + V((-0.3 + dx, -2.4 if LAND else -2.9, 1.7)), VX + V((dx, 0, 1.45)), 40), (f, VX + V((0 + dx, -2.0 if LAND else -2.6, 1.4)), VX + V((dx, 0, 1.4)), 40), (b, VX + V((0.05 + dx, -1.75 if LAND else -1.9, 1.24)), VX + V((dx, 0, 1.3)), 40)]); say(t, "2 · A WRITTEN PLAN", a + 0.1, f + 0.1, **hw); return
    q = H["vprops"]["cal"]; q.hide_render = False; f = WW(k, "friday", frac=0.68) - 0.1; n = min(4, int(max(0, (t - f) / 0.32 + 1))) if t >= f else 0; show(q.data.materials[0], pim(f"cal{n}", lambda: cal_img(n))); place(q, VX + V((0, 0, 1.4)), (0, 0, -0.1), back((t - b + 0.05) / 0.35)); CAM(t, [(b, VX + V((-0.6 + dx, -3.0 if LAND else -4.6, 1.6)), VX + V((dx, 0, 1.4)), 40), (s1, VX + V((0.3 + dx, -2.7 if LAND else -4.1, 1.45)), VX + V((0.1 + dx, 0, 1.4)), 40)]); say(t, "3 · EVERY FRIDAY", f, s1, **hw)
def call_img(who="Telebuck", col=(255, 122, 0)):
    from PIL import ImageDraw; im = Image.new("RGB", (720, 1480), (14, 14, 17)); d = ImageDraw.Draw(im); F = art.F; d.ellipse((230, 260, 490, 520), fill=col); d.text((360, 390), who[0], font=F("SpaceGrotesk", 170, 700), fill="white", anchor="mm"); d.text((360, 610), who, font=F("Inter", 72, 650), fill="white", anchor="mm"); d.text((360, 690), "calling...", font=F("Inter", 42, 450), fill=(160, 164, 176), anchor="mm"); d.ellipse((90, 1160, 270, 1340), fill=(216, 58, 48)); d.ellipse((450, 1160, 630, 1340), fill=(46, 180, 92)); return im
@group("p_own")
def s_own(t, s0, s1):
    k = "p_own"; a = WW(k, "and", frac=0.45) - 0.1; show_only("void", "sheet"); black()
    for o in H["rows"]: o.hide_render = True
    if t < a:
        show(H["big"]["scr"], capm("c01")); r = random.Random(4); N = 60; G = VX + V((0, -0.05, 1.56))
        for i, (e, f, c) in enumerate(H["minis"][:N]):
            u = span(t, s0 - 0.6 + i * 0.045, s0 + 0.55 + i * 0.045); p0 = VX + V((r.uniform(-5, 5), r.uniform(-7, -3.4), r.uniform(0.6, 3.6))); an = r.uniform(-2, 2)
            if 0 < u < 1: q = p0.lerp(G + V((r.uniform(-1, 1), 0, r.uniform(-0.5, 0.5))), u ** 1.8); f.hide_render = c.hide_render = False; place(e, q, (an * (1 - u), an * 0.6 * (1 - u), an * (1 - u)), 0.55 * (1 - 0.75 * u))
        big_cam(t, s0, a, 0, 0, 0, 0, 5.2, 4.2, -0.5, -0.2, 40); return
    [setattr(o, "hide_render", True) for o in H["bigparts"]]; q = H["vprops"]["code"]; q.hide_render = False; al = WW(k, "all", frac=0.9) - 0.1; place(q, VX + V((0, 0, 1.45)), (0, 0, 0.4 * (1 - ease(t, a, a + 0.6))), back((t - a + 0.05) / 0.35)); CAM(t, [(a, VX + V((-0.5, -2.6 if LAND else -5.0, 1.6)), VX + V((0, 0, 1.45)), 40), (al, VX + V((0, -2.2 if LAND else -4.5, 1.45)), VX + V((0, 0, 1.42)), 40), (s1, VX + V((0.05, -1.75 if LAND else -4.1, 1.25)), VX + V((0, 0, 1.2)), 40)])
@group("p_try")
def s_try(t, s0, s1):
    k = "p_try"; o = WW(k, "open", frac=0.42) - 0.1; y = WW(k, "type", frac=0.58) - 0.1; l = WW(k, "try", frac=0.76) - 0.1; lo = WW(k, "lose", frac=0.9)
    if t < o: show_only("void"); black(); show(H["big"]["scr"], capm("a00")); big_cam(t, s0, o, 0, 0, 0, 0, 5.4, 3.4, 0.7, 0.35, 40); return
    if t < l: show_only("void"); black(); L = ["a01", "a02", "a03", "a05", "a07", "a08"]; i = 0 if t < y else min(5, 1 + int(span(t, y, l) * 4.99)); show(H["big"]["scr"], capm(L[i])); big_cam(t, o, l, 0, 0.05, 0, 0.05, 2.6, 2.2, -0.2, 0.05); cursor(t, [(o, 1100, 200), (y, 700, 252), (l, 818, 536)]); return
    # the order is thrown off the edge of the giant spreadsheet - and is back on the screen
    if t < lo + 0.32:
        show_only("sheet", "void"); black(); rows_state(t, 3.0); u = span(t, l, lo + 0.32); T = H["tk_v"]; put(T, SX + V((lerp(-1.6, 0.6, u), lerp(1.6, -3.4, u), 1.5 + 2.6 * u - 6.5 * u * u)), (u * 5, 0.5 * u, u * 2), 2.6); CAM(t, [(l, SX + V((-4.2, -6.4, 2.2)), SX + V((0.2, -0.6, 0.6)), 48), (lo + 0.32, SX + V((-3.6, -6.6, 1.2)), SX + V((0.4, -2.2, -1.6)), 50)]); return
    show_only("void"); black(); show(H["big"]["scr"], capm("b00")); u = back((t - lo - 0.32) / 0.4); x, z = PXZ(560, 322); put(H["tk_v"], VX + V((x + 0.95, -0.35 - 0.9 * (1 - clamp(u)), 1.56 + z - 0.3)), (0, 0, 0.2 * math.sin(t * 3)), 1.35 * u); big_cam(t, lo + 0.32, s1, 0, 0.1, 0, 0.1, 2.6, 2.9, 0.1, -0.1); say(t, "still there", lo + 0.45, s1, px=130, color="#6fe08a")
@group("a_end")
def s_end(t, s0, s1):
    show_only("void"); black(); [setattr(o, "hide_render", True) for o in H["bigparts"]]; k = "a_end"; w = WW(k, "software", frac=0.4); place(H["logo"], VX + V((0, 0, 1.62))); u = ease(t, s0 - 0.1, s0 + 0.45); mat_val(H["logo"].data.materials[0], 1.7 * u); D = 1.0 if LAND else 1.75; CAM(t, [(s0, VX + V((-0.35, -3.5 * D, 1.62)), VX + V((0, 0, 1.5)), 40), (DUR, VX + V((0.12, -4.5 * D, 1.66)), VX + V((0, 0, 1.45)), 40)])
    y = BH * 0.63 if LAND else 1120; say(t, "telebuck.com", s0 + 0.15, DUR + 1, px=140 if LAND else 130, y=y, color="#ff8a3d"); ov("tagline", text="Software that runs your business.", t0=w - 0.1, t1=DUR + 1) if t >= w - 0.1 else None
exec(open(os.path.join(ROOT, "run.py")).read())
