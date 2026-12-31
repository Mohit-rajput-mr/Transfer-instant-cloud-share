# The shots that explain: what the reactor did (a_what, a_how, a_rule) and what a roentgen is and does (u_*).  Same rules as shots.py.
def scene(*n, exp=0.0, bg="black", s=1.0, rot=0): stage(*n); sky(bg, rot, s) if bg != "black" else sky("black"); EXP(exp)
# ================= the power station, and how it works
@group("a_what")
def a_what(t, s0, s1):
    stage("SITE", "SITE0"); sky("kloofendal_overcast_puresky", 60, .62, (.90, .95, 1)); fog_col((.33, .37, .41)); s = ST["sun"]; [(setattr(l.data, "energy", 0), setattr(l, "visible_camera", False)) for l in ST["yl"]]; ST["lamps"].o.hide_render = True; s.data.energy = 3.0; s.data.color = (1, .86, .70); s.rotation_euler = (math.radians(58), 0, math.radians(-70)); s.data.angle = .02; EXP(.05)
    cam(t, s0, s1, (-505, 270, 92), (-440, 232, 74), (-165, 0, 38), (-190, 0, 40), f0=50); f = w("a_what", "four", 0, .6); [lab(t, (x, 0, 78 if i else 80), "REACTOR %d" % (4 - i), f + .22 * i, w("a_what", "Each", 0, .75), **({"dx": -90} if i == 3 else {})) for i, x in enumerate((-262, -160, 120, 262))]
@group("a_how")
def a_how(t, s0, s1):
    k, h, t_, st, e = w("a_how", "Inside", 0, .22), w("a_how", "turns", 0, .50), w("a_how", "spins", 0, .72), w("a_how", "The", 1, .66), w("a_how", "And", 0, .82)
    he = w("a_how", "heat.", 0, .42); hb = w("a_how", "The", 0, .45)
    def a(x, y): cutset(t, "CUT0", "CUTP", power=1, key=.7); crew(t); setv(CT["core"], "amt", .22 + .30 * ease(t, x, y)); MAPS(t, [(x, 0, 29, 86), (y - .1, 0, 21.5, 30), (y + 1, 0, 21.5, 30)])
    def b(x, y): scene("NUC", exp=.1); nuc_at(t, w("a_how", "split", 0, .32) - .30); cam(t, x, y, (.7, -6.2, 1.3), (.3, -7.4, 1.0), (0, 0, 0), f0=38); dof((0, -.7, 0), 1.6)
    def c(x, y): cutset(t, "CUT0", "CUTP", "BOIL", power=1, key=.55); crew(t); setv(CT["core"], "amt", .62); boil_at(t, 1.0); MAPS(t, [(x, 0, 21.5, 24), (x + .5, 0, 21.5, 24), (y - .6, 0, 28.5, 40), (y + 1, 0, 28.5, 40)]); lab(t, (-3.2, 0, 22.5), "HOT CORE", x + .3, w("a_how", "water", 0, .55)); lab(t, (17.4, 0, 36), "STEAM", w("a_how", "steam.", 0, .62), y)
    def d(x, y): scene("TRB", exp=-.1, bg="photo_studio_01", s=.45); trb_at(t, 1, 0); cam(t, x, y, (-5.2, -6.6, 3.5), (-1.6, -6.2, 2.8), (-.6, 0, .2), (.4, 0, .2), f0=50)
    def f(x, y): scene("TRB", exp=-.1, bg="photo_studio_01", s=.45); trb_at(t, 1, sm(span(t, x + .3, y - .3))); cam(t, x, y, (3.4, -7.6, 3.3), (7.0, -7.4, 3.2), (4.6, 0, .2), (8.3, 0, .2), f0=48); lab(t, (8.5, -.6, 2.2), "GENERATOR", w("a_how", "makes", 1, .9), y)
    seq(t, s0, s1, (s0, a), (k, b), (hb, c), (st, d), (e, f))
@group("a_rule")
def a_rule(t, s0, s1): p = .5 + .5 * math.sin((t - s0) * 3.0); cutset(t, "CUT0", "CUTP", "BOIL", power=1, key=.7 - .12 * span(t, s0, s1)); crew(t); setv(CT["core"], "amt", .34 + .16 * p * span(t, s0, s1)); boil_at(t, 1 - ease(t, s1 - 1.4, s1 - .3)); setv(CT["core"], "amt", lerp(.40 + .16 * p, .22, ease(t, s1 - 1.0, s1))); MAPS(t, [(s0, 0, 21.5, 24), (s1 - 1.6, 0, 21.5, 27), (s1 - .05, 0, 29, 86), (s1 + 1, 0, 29, 86)])
# ================= what is a roentgen
@group("u_ask")
def u_ask(t, s0, s1): meter_shot(t, s0, s1, 1.02)
@group("u_air")
def u_air(t, s0, s1):
    k, o = w("u_air", "Take", 0, .32), w("u_air", "One", 0, .62)
    def a(x, y): meter_shot(t, x, y, 1.02); q = W_["cam"]; look(V(lerp3((-.58, -2.54, 1.18), (-.565, -2.44, 1.15), span(t, x, y))), (-.55, -2.05, 1.055), 34); dof((-.55, -2.06, 1.05), 3.2)
    def b(x, y): scene("AIR", exp=.0); mat_val(D_["aedge"], 3.0 * sm(span(t, x + .35, x + 1.1))); hide_(t > x + .35, bpy.data.objects["aface"]); u = ease(t, y - .9, y); cam(t, x, y, (-1.7, -3.9, 1.7), (-.3, -3.6, 1.35), (-.15, 0, -.05), (.15, 0, 0), f0=44); q = W_["cam"]; p0 = q.location.copy(); look(p0.lerp(V((.75, -1.0, .1)), u ** 2), V((lerp(-.05, .75, max(u, span(t, x, y) * .3)), 0, 0)), 44); lab(t, (.75, -.5, .52), "THIS MUCH AIR", w("u_air", "piece", 0, .4), y - .5); lab(t, (-.95, -.5, .5), "SUGAR CUBE", w("u_air", "sugar", 0, .52), y - .5); dof((-.1, -.45, 0), 5.6)
    def c(x, y): scene("GAS", exp=.05); gas_at(t - x); cam(t, x, y, (-.8, -8.4, .7), (.8, -7.4, .3), (0, 1.5, 0), f0=46); dof((0, .2, 0), 2.4)
    seq(t, s0, s1, (s0, a), (k, b), (o, c))
def lerp3(a, b, u): return tuple(lerp(x, y, u) for x, y in zip(a, b))
@group("u_hour")
def u_hour(t, s0, s1):
    k = w("u_hour", "It", 0, .55); a0, a1 = w("u_hour", "speed", 0, .35), w("u_hour", "car.", 0, .5)
    def a(x, y): scene("SPD", exp=.1); speed(lerp(8, 100, sm(span(t, x + .4, y - .2))) + .5 * noise.noise(V((t * 5, 0, 0)))); cam(t, x, y, (-.9, -3.2, .55), (-.45, -2.7, .35), (0, 0, .05), f0=44); dof((0, -.05, .3), 2.2)
    def b(x, y): meter_shot(t, x, y, lerp(.05, 1.02, sm(span(t, x + .1, x + 1.2))))
    seq(t, s0, s1, (s0, a), (k, b))
@group("u_xray")
def u_xray(t, s0, s1):
    k = w("u_xray", "But", 0, .46); al, ev = w("u_xray", "almost", 0, .66), w("u_xray", "Every", 0, .88); q = 0 if t < al else ease(t, al, ev + .2) * 1.08; p = D_["one"]; scene("FILM", exp=.0); films_at(q); mat_val(D_["lbox"], lerp(1.0, .50, sm(span(t, k, al)))); u = sm(span(t, k, al + .5)); v = span(t, s0, k); a = V((p.x + .10, -1.02 + .10 * v, p.z + .02)); b = V((0, -12.2 + 1.0 * span(t, al, s1), 3.4)); look(V((lerp(a.x, b.x, u), a.y + (b.y - a.y) * u, lerp(a.z, b.z, u))), V((lerp(p.x, 0, u), 0, lerp(p.z, 3.05, u))), 34)
@group("u_stack")
def u_stack(t, s0, s1):
    k = w("u_stack", "Stack", 0, .52); q = lerp(.10, .30, span(t, s0, k)) if t < k else .30 + .70 * ease(t, k, k + 1.9)
    scene("STK", "RP", exp=.1); h = stack_at(q); P = Q["a"]; pose(P, "m_idle_look_around_01", t, loc=(1.15, -.25, 0), rz=-25); mask_tick(P); Q["torch"].matrix_world = Matrix.Translation((0, 0, -9)); u = ease(t, k - .1, k + 2.0); look(V(lerp3((1.0, -4.6, 1.5), (2.7, -8.6, .85), u)), V(lerp3((.35, 0, 1.35), (.45, 0, 4.55), u)), lerp(44, 62, u)); e = k + 1.9; lab(t, (.2, -.2, 9.1), "50,000 X-RAYS", e, s1); lab(t, (1.15, -.3, 1.86), "YOU", e, s1)
@group("u_through")
def u_through(t, s0, s1):
    k, b_ = w("u_through", "The", 0, .33), w("u_through", "and", 0, .74)
    def a(x, y): h = visitor(t, x, False); room(t, "RP", torch=(h, FOOT), e=560, ang=42, fill=40, rim=150); RM["pop"].data.energy = 16; cam(t, x, y, (-1.35, -2.40, 1.62), (-1.50, -2.28, 1.62), (-2.16, -1.63, 1.60), f0=26); dof((-2.1, -1.66, 1.6), 3.5)
    def b(x, y): scene("XR", exp=.1); rays_at(t, sm(span(t, x - .3, x + .8))); D_["foot_l"].data.energy = 40; setv(bpy.data.materials["xskm"], "amt", lerp(1.0, .55, ease(t, b_ - .2, b_ + .5))); u = ease(t, b_ - .4, y); look(V(lerp3((1.0, -4.3, 1.35), (.42, -1.55, 1.36), u)), V(lerp3((0, 0, .95), (.02, 0, 1.28), u)), 34)
    seq(t, s0, s1, (s0, a), (k, b))
@group("u_dna")
def u_dna(t, s0, s1):
    c, f, r, m, e = w("u_dna", "cut", 0, .28), w("u_dna", "few", 0, .44), w("u_dna", "repair", 0, .66), w("u_dna", "This", 0, .76), w("u_dna", "cannot", 0, .92); scene("DNA", exp=.0); dna_at(t, [(c + .05, 1, r), (f + .10, -12, r + .2)] + [(m + .10 + .13 * i, b, None) for i, b in enumerate((6, -7, 14, -19, -2, 19, 10, -24, -14, 24))])
    look(V(lerp3((-1.6, -11.5, 1.6), (1.0, -10.2, .8), span(t, s0, s1))), V((0, 0, 0)), lerp(40, 46, ease(t, m, s1))); dof((0, -.9, 0), 2.0)
@group("u_marrow")
def u_marrow(t, s0, s1):
    k = w("u_marrow", "the", 0, .30)
    def a(x, y): scene("XR", exp=.1); rays_at(t, .8); setv(bpy.data.materials["xmarrow"], "amt", .55 * ease(t, x, x + .7)); setv(bpy.data.materials["xskm"], "amt", .5); D_["foot_l"].data.energy = 30; u = ease(t, x, y); look(V(lerp3((.42, -1.55, 1.30), (.10, -.42, 1.0), u)), V(lerp3((.02, 0, 1.22), (.0, 0, .985), u)), 34)
    def b(x, y): scene("MAR", exp=.0); marrow_at(t, ease(t, w("u_marrow", "begin", 0, .8), y + .4) * .62); mcam(t, x, y)
    seq(t, s0, s1, (s0, a), (k, b))
def mcam(t, x, y): u = span(t, x, y); look(V(lerp3((-.9, -7.6, .9), (.3, -6.3, .4), u)), V((0, 0, 0)), 44); dof((0, -3.2, 0), 1.4)
@group("e_half")
def e_half(t, s0, s1): h = visitor(t, s0, False); room(t, "RP", "RDUST", torch=(h, FOOT), e=560, ang=42, fill=24, rim=150); dust_at(t); cam(t, s0, s1, (-3.7, -2.75, 1.72), (-3.45, -2.55, 1.70), (-.2, -.5, .95), f0=42)
@group("u_days")
def u_days(t, s0, s1):
    d, b, k = w("u_days", "Then", 0, .22), w("u_days", "But", 0, .42), w("u_days", "And", 0, .76)
    def a(x, y): scene("XR", exp=.1); rays_at(t, 0); m = bpy.data.materials["xmarrow"]; setv(m, "amt", (.95 + .10 * math.sin(t * 5)) * lerp(1, .55, ease(t, d, y))); setv(bpy.data.materials["xskm"], "amt", .9); an = lerp(-.42, .20, span(t, x, y)); look(V((2.25 * math.sin(an), -2.25 * math.cos(an), 1.25)), (0, 0, 1.19), 34)
    def c(x, y): scene("MAR", exp=lerp(.0, -.35, span(t, x, y))); marrow_at(t, lerp(.62, 1.0, ease(t, x, y - .3)), 0); mcam(t, x, y)
    def e(x, y): scene("XR", exp=lerp(.1, -.5, span(t, x, y))); rays_at(t, 0); setv(bpy.data.materials["xmarrow"], "amt", .42 * (1 - ease(t, x, y - .8))); setv(bpy.data.materials["xskm"], "amt", lerp(.8, .22, span(t, x, y))); an = lerp(.24, .40, span(t, x, y)); look(V((2.2 * math.sin(an), -2.2 * math.cos(an), 1.25)), (0, 0, 1.19), 34)
    seq(t, s0, s1, (s0, a), (b, c), (k, e))
