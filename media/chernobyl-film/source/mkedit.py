# Writes edit.json: the words and labels laid over the clean render, timed from the voice.   python3 mkedit.py
# (names that follow a thing in the 3D picture come from the render's ov_*.json)
import json, os
LK = lambda n: f"vo/lock_{n}.json" if os.path.exists(f"vo/lock_{n}.json") else f"vo/{n}.json"
D = json.load(open(LK("lines"))); L = {l["key"]: (l["at"], l["dur"]) for l in D["lines"]}; WD = json.load(open(LK("words"))); DUR = D["duration"]
S = lambda k: L[k][0]; E = lambda k: L[k][0] + L[k][1]
def W(k, w, n=0):   # the exact word first, then any spelling, then a word that starts like it
    c = lambda x: x[0].strip(",.?!:;'\""); f = (lambda x: c(x) == w, lambda x: c(x).lower() == w.lower(), lambda x: c(x).lower().startswith(w.lower())); h = next(q for q in ([x for x in WD[k] if g(x)] for g in f) if len(q) > n); return S(k) + h[n][1]
R = lambda x: round(x, 2); T = []; ORA, RED, BLU, GRN = "#ff8a3d", "#ff5a45", "#6db8ff", "#7ee08a"
def note(text, t0, t1, color="#ffffff"): T.append(dict(k="note", text=text, t0=R(t0), t1=R(t1), at="tl", color=color))
def year(text, t0, t1, sub="", **k): T.append(dict(k="year", text=text, t0=R(t0), t1=R(t1), sub=sub, **k))
def big(text, t0, t1, y, px=150, color="#ffffff", sub=None, **k): T.append(dict(k="counter", text=text, t0=R(t0), t1=R(t1), y=y, px=px, color=color, sub=sub, **k))
def title(text, t0, t1, y, px, **k): T.append(dict(k="title", text=text, t0=R(t0), t1=R(t1), y=y, px=px, **k))
# ---- the hook: the topic in words from the first frame
title("CHERNOBYL", 0.0, W("h_room", "there") - .1, 170, 170, grad=["#ffffff", "#ffb48a"]); big("3 MINUTES", W("h_room", "three") - .05, E("h_room") + .15, 120, 150, RED)
title("COULD YOU GO IN TODAY?", W("h_what", "And") - .05, E("h_what") + .5, 150, 112, grad=["#ffffff", "#ffd9c7"])
# ---- the night
note("CHERNOBYL, REACTOR 4", S("a_cut") + .2, W("a_cut", "And") - .1); note("INSIDE VIEW  ·  3D MODEL, SIMPLIFIED", W("a_cut", "And") + .1, E("a_layers"))
year("01:23", W("a_night", "At", 0), E("a_night") + .3, "26 April 1986"); big("4 METERS DOWN", W("a_floor", "four") - .1, E("a_floor") + .1, 120, 116, ORA)
# ---- up, and down
note("SPRING 1986", S("b_up"), E("b_up")); big("PAST 1,200 °C", W("b_melt", "Past") - .05, W("b_melt", "The") - .1, 120, 130, ORA, sub="that is over 2,190 °F")
for a, b, x in (("fuel", "Then", "FUEL"), ("metal", "sand", "+ METAL"), ("sand", "concrete", "+ SAND"), ("concrete", None, "+ CONCRETE")): big(x, W("b_melt", a) - .1, (W("b_melt", b) - .35 if b else E("b_melt") + .1), 120, 116)
# ---- water
big("WHAT THEY FEARED", W("c_water", "explosion") + .12, E("c_water") + .5, 120, 116, RED, sub="it never happened"); note("THE THREE MEN  ·  REENACTMENT", S("c_three"), E("c_pipe"), ORA); big("MYTH: THEY DIED WITHIN WEEKS", S("c_myth") + .3, W("c_myth", "They", 0) if False else W("c_myth", "didn") - .15, 120, 84, RED); big("ALL THREE SURVIVED", W("c_myth", "All") - .1, E("c_myth") + .3, 120, 110, GRN)
big("ABOUT 400 MINERS", W("d_mine", "four") - .1, W("d_mine", "right") - .1, 120, 104)
# ---- the Foot
note("REENACTMENT", S("e_found"), E("e_feel"), ORA); big("≈ 10,000 R/h", W("e_dose", "close") - .1, W("e_dose", "Stay") - .1, 120, 130, RED, sub="roentgens per hour"); big("3 MINUTES  =  50 : 50", W("e_dose", "about") - .1, E("e_dose") + .1, 120, 112, RED)
title("THE ELEPHANT'S FOOT", W("e_name", "The", 0) - .05, E("e_name") + .6, 150, 130, grad=["#ffffff", "#ffc9a3"])
note("REENACTMENT", S("f_drill"), E("f_gun"), ORA)
# ---- the missing fuel
big("206 DAYS", W("g_box", "206") - .1, E("g_box") + .1, 120, 130); big("192 TONNES OF FUEL", W("g_rest", "192") - .1, W("g_rest", "Foot") - .2, 120, 110); big("60+ TONNES", W("g_tons", "sixty") - .1, W("g_tons", "Buried") - .1, 120, 130, ORA, sub="of uranium, in room 305")
# ---- it wakes up
note("BLUE GLOW DRAWN TO SHOW NEUTRONS  ·  THEY ARE INVISIBLE", S("n_wake"), E("n_count"), BLU); big("ALMOST 2×", W("n_count", "nearly") - .1, E("n_count") + .2, 120, 140, BLU, sub="2017 to 2020"); note("INSIDE THE LAVA  ·  DRAWN TO SHOW THE IDEA", S("n_spark"), E("n_spark"))
year("2016", W("n_why", "2016") - .1, W("n_why", "And") - .1, "the new arch"); note("INSIDE THE LAVA  ·  DRAWN TO SHOW THE IDEA", S("n_dry"), E("n_dry")); big("LEVELED OFF BY 2021", W("n_safe", "2021") - .15, W("n_safe", "But") - .1, 120, 100, GRN)
# ---- today
year("FEB 2025", W("r_drone", "February") - .1, E("r_drone") + .1, "a drone hits the arch"); big("FULL REPAIR: 2030", W("r_fix", "2030") - .15, E("r_fix") + .3, 120, 110)
# ---- the answer
title("COULD YOU GO IN TODAY?", S("z_ask"), E("z_ask") + .25, 150, 112, grad=["#ffffff", "#ffd9c7"])
a, b, c = W("z_clock", "In"), W("z_clock", "By"), W("z_clock", "Today")
big("1986: 3 MIN", a, b - .1, 120, 130, RED); big("2000: 40 MIN", b, c - .1, 120, 130, ORA, sub="to the same deadly dose"); big("TODAY: ABOUT 1 HOUR", c, E("z_clock") + .3, 120, 118, "#ffd36b", sub="our own estimate, from how fast the radiation fades")
big("24,000 YEARS", W("z_when", "twenty") - .1, E("z_when") + .2, 120, 130); big("NOBODY CAN STAY", W("z_stay", "But") - .05, E("z_stay") + .3, 120, 116, RED)
big("WHAT IS IT?", W("z_sum", "The") - .05, W("z_sum", "It") - .12, 120, 120, "#ffffff", sub="melted fuel, sand and concrete"); big("HOW DID IT GET THERE?", W("z_sum", "It") - .05, W("z_sum", "And") - .12, 120, 110, "#ffffff", sub="it melted its way down"); big("COULD YOU GO IN TODAY?", W("z_sum", "And") - .05, E("z_sum") + .3, 120, 110, "#ffd36b", sub="a few minutes, maybe. An hour could kill you.")
big("ONE NIGHT", W("z_moral", "One") - .05, W("z_moral", "can") - .1, 120, 130, ORA); big("THOUSANDS OF YEARS", W("z_moral", "thousands") - .1, W("z_moral", "And", 1) - .1, 120, 120)
note("REENACTMENT", W("z_moral", "And", 1), E("z_moral"), ORA)
title("ORBI FILMS", E("z_end") + .7, DUR + .5, 190, 120, fade=.5); title("orbi.films", E("z_end") + 1.0, DUR + .5, 300, 46, fade=.5)
bad = [x for x in T if x["t1"] <= x["t0"]]; assert not bad, bad
P = []      # nothing in the top row may sit on something else in the top row
tops = sorted([x for x in T if x["k"] in ("counter", "title") and x["text"] != "orbi.films"], key=lambda x: x["t0"])
for x, y in zip(tops, tops[1:]): assert x["t1"] <= y["t0"] + .02, (x["text"], x["t1"], y["text"], y["t0"])
on = dict.fromkeys(("voice", "effects", "music", "captions", "titles"), True)
json.dump({"layers": on, "volume": {"voice": 1.0, "effects": 1.0, "music": 1.0}, "captions": {"y": 962, "size": 0.8}, "titles": T, "images": [], "look": {"exposure": 0.06, "contrast": 1.05, "saturation": 1.05}, "shots": [], "text_from": 0}, open("edit.json", "w"), indent=1, ensure_ascii=False); print(len(T), "titles,", round(DUR, 1), "s")
