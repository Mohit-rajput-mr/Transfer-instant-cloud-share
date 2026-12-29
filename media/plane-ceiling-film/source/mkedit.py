# Writes edit.json: the words and labels laid over the clean render, timed from the voice.   python3 mkedit.py
# (the height gauge, the countdown and the wall names follow the 3D picture frame by frame: they come from the render's ov_*.json)
import json
L = {l["key"]: (l["at"], l["dur"]) for l in json.load(open("vo/lines.json"))["lines"]}; WD = json.load(open("vo/words.json")); DUR = json.load(open("vo/lines.json"))["duration"]
S = lambda k: L[k][0]; E = lambda k: L[k][0] + L[k][1]
def W(k, w, n=0):   # the exact word first ("The" is not "the" and not "There"), then any spelling, then a word that starts like it
    c = lambda x: x[0].strip(",.?!:;'\""); f = (lambda x: c(x) == w, lambda x: c(x).lower() == w.lower(), lambda x: c(x).lower().startswith(w.lower())); h = next(q for q in ([x for x in WD[k] if g(x)] for g in f) if len(q) > n); return S(k) + h[n][1]
R = lambda x: round(x, 2); T = []; ORA, RED, BLU = "#ff8a3d", "#ff5a45", "#4da3ff"
def note(text, t0, t1, color="#ffffff"): T.append(dict(k="note", text=text, t0=R(t0), t1=R(t1), at="tl", color=color))
def year(text, t0, t1, sub="", **k): T.append(dict(k="year", text=text, t0=R(t0), t1=R(t1), sub=sub, **k))
def big(text, t0, t1, y, px=150, color="#ffffff", sub=None, **k): T.append(dict(k="counter", text=text, t0=R(t0), t1=R(t1), y=y, px=px, color=color, sub=sub, **k))
def title(text, t0, t1, y, px, **k): T.append(dict(k="title", text=text, t0=R(t0), t1=R(t1), y=y, px=px, **k))
def check(text, t0, t1, x): T.append(dict(k="check", text=text, t0=R(t0), t1=R(t1), x=x, y=265))
# ---- the hook: the topic in words from the first frame, then the question
title("40,000 FEET", 0.0, E("h_line") + .1, 170, 150, grad=["#ffffff", "#ffb9ae"]); title("WHY CAN'T PLANES GO HIGHER?", S("h_why"), E("h_why") + .7, 190, 112, grad=["#ffffff", "#ffd9c7"])
# ---- the true story: named, dated, and marked as our own picture
note("TRUE STORY  ·  PINNACLE AIRLINES FLIGHT 3701  ·  14 OCTOBER 2004", S("n_night"), E("n_night") + .2, ORA); note("REENACTMENT  ·  SIMILAR JET SHOWN", S("n_top"), E("n_silent") + .9, ORA)
big("BOTH ENGINES OUT", W("n_silent", "both"), E("n_silent") + 1.0, 130, 104, RED)
# ---- the air
note("EVERY BALL STANDS FOR A HUGE NUMBER OF AIR PIECES", W("a_tiny", "made"), E("a_tiny"))
big("ON THE GROUND", S("a_quarter") + .1, W("a_quarter", "And") - .25, 150, 58, x=560); big("40,000 FEET", S("a_quarter") + .1, W("a_quarter", "And") - .25, 150, 58, x=1360); big("1/4 OF THE AIR", W("a_quarter", "quarter") - .1, W("a_quarter", "And") - .25, 230, 72, ORA, x=1360)
big("−56 °C", W("a_quarter", "colder") - .1, E("a_quarter") + .35, 150, 150, "#bfe3ff", sub="that is −70 °F", x=1500)
big("3 TRAPS", W("a_traps", "three") - .1, W("a_traps", "And") - .15, 130, 150)
# ---- trap one
title("TRAP 1  ·  THE WINGS", S("w_push"), W("w_push", "wing") - .15, 180, 120)
big("STALL", W("w_slow", "stall") - .1, E("w_slow") + .4, 130, 130, BLU); big("SHOCK WAVE", W("w_fast", "shock") - .1, W("w_fast", "And") - .1, 130, 110, RED)
big("COFFIN CORNER", W("w_corner", "coffin") - .1, E("w_corner") + .8, 120, 150, RED); note("GAP DRAWN TO SHOW THE IDEA", W("w_gap", "But"), E("w_gap") + .3)
# ---- trap two
title("TRAP 2  ·  THE ENGINES", S("e_breath"), S("e_breath") + 1.75, 180, 120)
for w, x in (("pulls", "AIR IN"), ("squeezes", "SQUEEZE"), ("burns", "BURN"), ("blows", "PUSH")): t0 = W("e_breath", w) - .05; T.append(dict(k="counter", text=x, t0=R(t0), t1=0, y=130, px=104, color="#ffffff"))
q = [x for x in T if x["t1"] == 0]
for a, b in zip(q, q[1:]): a["t1"] = R(b["t0"] - .04)
q[-1]["t1"] = R(E("e_breath") + .1)
big("THIN AIR  =  LESS PUSH", W("e_thin", "Less") - .1, E("e_thin") + .3, 130, 100)
# ---- back to the story
note("FLIGHT 3701  ·  REENACTMENT  ·  SIMILAR JET SHOWN", S("b_back"), E("b_lost") + .5, ORA); note("SOURCE: U.S. NATIONAL TRANSPORTATION SAFETY BOARD", S("b_after"), E("b_after") + .5, ORA)
# ---- trap three
note("IMAGINED AIRPLANE", W("c_perfect", "Giant"), E("c_perfect") + .4); title("TRAP 3  ·  YOU", W("c_you", "And") - .1, E("c_you") + .6, 250, 104, x=1440)
big("ABOUT 12 TONS", W("c_press", "two") - .5, E("c_press") + .3, 120, 110, ORA, sub="of push on one cabin door"); note("SWELLING DRAWN MUCH BIGGER THAN REAL", S("c_balloon"), E("c_balloon") + .3)
big("THE RULE", S("c_rule") + .2, W("c_rule", "After") - .1, 130, 110); note("U.S. RULE 14 CFR 25.841", W("c_rule", "After"), E("c_rule") + .5)
# ---- the ones that do fly higher
big("CONCORDE", W("x_some", "Concorde") - .1, W("x_some", "And") - .1, 120, 110); big("U-2 SPY PLANE", W("x_some", "U-2") - .1, E("x_some") + .3, 120, 110)
big("2× SPEED OF SOUND", W("x_cost", "twice") - .1, W("x_cost", "and") - .1, 130, 96); big("ONLY 5 KNOTS", W("x_five", "five") - .1, W("x_five", "That") - .1, 130, 120, RED, sub="6 mph  ·  9 km/h")
# ---- the answer, ticked off
title("THE ANSWER", S("z_answer"), E("z_answer") + .4, 190, 150, grad=["#ffffff", "#ffc9a3"]); z = E("z_three") + .45
big("HIGHER UP: NOT ENOUGH AIR", W("z_three", "because") - .1, z, 80, 86)
check("WINGS can't hold", W("z_three", "wings") - .1, z, 90); check("ENGINES can't push", W("z_three", "engines") - .1, z, 665); check("YOU can't breathe", W("z_three", "you") - .1, z, 1280)
big("TOO LOW: WASTES FUEL", S("z_right"), W("z_right", "Too", 1) - .1, 130, 96, BLU); big("TOO HIGH: NO ROOM FOR A MISTAKE", W("z_right", "Too", 1) - .05, W("z_right", "Right") - .1, 130, 92, RED); big("ABOUT 40,000 FT: JUST RIGHT", W("z_right", "Right") - .05, E("z_right") + .4, 130, 104, "#7ee08a")
title("ORBI FILMS", E("z_look") + .7, DUR + .5, 190, 120, fade=.5); title("orbi.films", E("z_look") + 1.0, DUR + .5, 300, 46, fade=.5)
bad = [x for x in T if x["t1"] <= x["t0"]]; assert not bad, bad
on = dict.fromkeys(("voice", "effects", "music", "captions", "titles"), True)
json.dump({"layers": on, "volume": {"voice": 1.0, "effects": 1.0, "music": 1.0}, "captions": {"y": 962, "size": 0.8}, "titles": T, "images": [], "look": {"exposure": 0.06, "contrast": 1.05, "saturation": 1.05}, "shots": [], "text_from": 0}, open("edit.json", "w"), indent=1, ensure_ascii=False); print(len(T), "titles", DUR)
