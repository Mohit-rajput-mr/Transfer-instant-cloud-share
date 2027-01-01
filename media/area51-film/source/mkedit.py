# Writes edit.json: the words, sources, real photographs and real film laid over the clean render, timed from the voice.   python3 mkedit.py
import json, os
LK = lambda n: f"vo/lock_{n}.json" if os.path.exists(f"vo/lock_{n}.json") else f"vo/{n}.json"
D = json.load(open(LK("lines"))); L = {l["key"]: (l["at"], l["dur"]) for l in D["lines"]}; WD = json.load(open(LK("words"))); DUR = D["duration"]; KEYS = [l["key"] for l in D["lines"]]
S = lambda k: L[k][0]; E = lambda k: L[k][0] + L[k][1]; NX = lambda k: S(KEYS[KEYS.index(k) + 1])
def W(k, w, n=0):   # the exact word first, then any spelling, then a word that starts like it
    c = lambda x: x[0].strip(",.?!:;'\""); f = (lambda x: c(x) == w, lambda x: c(x).lower() == w.lower(), lambda x: c(x).lower().startswith(w.lower())); h = next(q for q in ([x for x in WD[k] if g(x)] for g in f) if len(q) > n); return S(k) + h[n][1]
R = lambda x: round(x, 2); T, P = [], []; ORA, RED, BLU, GRN, YEL = "#ff8a3d", "#ff5a45", "#6db8ff", "#7ee08a", "#ffd36b"
def note(text, t0, t1, color="#ffffff"): T.append(dict(k="note", text=text, t0=R(t0), t1=R(t1), at="tl", color=color))
def year(text, t0, t1, sub="", **k): T.append(dict(k="year", text=text, t0=R(t0), t1=R(t1), sub=sub, **k))
def big(text, t0, t1, px=110, color="#ffffff", sub=None, y=120, **k): T.append(dict(k="counter", text=text, t0=R(t0), t1=R(t1), y=y, px=px, color=color, sub=sub, **k))
def title(text, t0, t1, y, px, **k): T.append(dict(k="title", text=text, t0=R(t0), t1=R(t1), y=y, px=px, **k))
def pic(f, t0, t1, mode="print", fade=.25, **k): P.append(dict(file="real/" + f, t0=R(t0), t1=R(t1), mode=mode, fade=fade, **k))
PROVEN, CLAIM, GUESS = ("PROVEN", GRN), ("CLAIM", ORA), ("OUR GUESS", BLU)
def tag(x, src, t0, t1): note(f"{x[0]}  ·  {src}", t0, t1, x[1])
FILM = "REAL FILM  ·  CIA, “ANGELS IN PARADISE”, ABOUT 1960"; CIA = "REAL DOCUMENT  ·  CIA HISTORY OF THE U-2, RELEASED 2013"
# ---- the hook
V0 = S("h_map") - .2; title("WHAT WAS AREA 51 REALLY HIDING?", -.3, V0, 150, 104, fade=.06, grad=["#ffffff", "#ffd9a8"]); big("THE U.S. GOVERNMENT'S OWN MAP", S("h_map"), W("h_map", "And") - .15, 88); note("REAL MAP  ·  USGS, THE NATIONAL MAP", V0, W("h_name", "Area") - .55); big("NEVADA", W("h_map", "Nevada") - .1, E("h_map") + .3, 130)
title("AREA 51", W("h_name", "Area") - .05, W("h_name", "For") - .15, 150, 170, grad=["#ffffff", "#ffb48a"])
big("ALIENS?", W("h_ask", "Aliens") - .05, W("h_ask", "Or") - .15, 150, GRN); big("SOMETHING WORSE?", W("h_ask", "Or") - .05, E("h_ask") + .35, 130, RED)
# ---- the base, from space
note("REAL SATELLITE PICTURE  ·  COPERNICUS SENTINEL-2, 2026", S("a_space"), E("a_space") + .3); big("A DRY LAKE", W("a_space", "dry") - .15, W("a_space", "Long") - .1, 120); big("LONG RUNWAYS", W("a_space", "Long"), W("a_space", "Rows") - .1, 120); big("ROWS OF HANGARS", W("a_space", "Rows"), E("a_space") + .3, 120)
title("WHO BUILT A BASE HERE?", S("a_how"), E("a_how") + .4, 150, 112, grad=["#ffffff", "#ffd9a8"])
year("1955", S("a_1955") - .05, W("a_1955", "found"), "April")
b0 = W("a_1955", "next") - .1; note("REAL FILM  ·  NEVADA ATOMIC TEST, MAY 1955", b0, E("a_1955") + .3); pic("bomb.mp4", b0, E("a_1955") + .35, size=.80)
title("THE U-2", W("a_u2", "The") - .05, W("a_u2", "A") - .12, 150, 150); big("A SPY PLANE", W("a_u2", "A"), W("a_u2", "higher") - .15, 120)
# ---- real film shot inside
f0 = S("a_film") - .1; t_ = S("a_tail") - .15; p_ = W("a_tail", "And") - .1; q_ = W("a_tail", "Paradise") - .35; end = E("a_tail") + .35; mid = (f0 + t_) / 2
pic("u2land.mp4", f0, mid, size=.80); pic("u2fly.mp4", mid, t_, size=.80); pic("naca.mp4", t_, p_, size=.80, start=.55, speed=.82 if p_ - t_ > 5.9 else 1); pic("crew.mp4", p_, q_, size=.80, start=.9); pic("ranch.mp4", q_, end, size=.80, start=1)
note(FILM, f0, end); big("THE TAIL SAYS “NACA”", W("a_tail", "NACA") - .1, p_ - .1, 90, YEL, sub="a cover story", y=90); big("“PARADISE RANCH”", q_ + .25, end, 100, YEL, y=90)
# ---- the UFO reports
big("AIRLINERS: BELOW 20,000 FEET", W("b_high", "20") - .6, W("b_high", "The") - .15, 92, sub="about 6 km"); big("THE U-2: ABOVE 60,000 FEET", W("b_high", "above") - .1, E("b_high") + .3, 92, YEL, sub="over 18 km")
tag(PROVEN, "CIA HISTORY, 2013", S("b_sun"), E("b_light") + .2)
c1, c2, c3 = W("b_half", "Some") - .1, W("b_half", "But") - .1, NX("b_half") - .1
pic("doc_head.jpg", S("b_half") - .15, S("b_half") + 2.2, "full", **{"from": [.56, .56, .66], "to": [.56, .53, .46]}); pic("doc_ufo.jpg", S("b_half") + 1.9, c1, "full", **{"from": [.43, .34, .66], "to": [.43, .375, .56]}); note(CIA, S("b_half"), c1)
big("SOME SAY: TOO MANY", c1 + .05, c2 - .1, 100, sub="skeptic Robert Sheaffer, among others"); pic("ufo66.mp4", c2, c3, size=.80, start=3.0); note("REAL FILM  ·  U.S. AIR FORCE UFO INTERVIEW, 1966", c2, c3)
# ---- how we know
r1, r2, r3 = W("r_how", "One") - .1, W("r_how", "In") - .1, W("r_how", "And") - .15
title("HOW DO WE KNOW?", S("r_how"), r1 - .05, 150, 120, grad=["#ffffff", "#ffd9a8"]); big("JEFFREY T. RICHELSON", r1 + .1, r2 - .1, 100, sub="National Security Archive, asked in 2005")
pic("doc_cover.jpg", r2, W("r_how", "With") - .1, "full", **{"from": [.47, .22, .80], "to": [.47, .12, .52]}); pic("doc_name.jpg", W("r_how", "With") - .15, r3, "full", **{"from": [.62, .57, .60], "to": [.64, .595, .40]}); pic("map.jpg", r3, NX("r_how") - .05, size=.80); note(CIA, r2, NX("r_how") - .05)
# ---- the A-12
title("THE A-12", W("c_a12", "The") - .05, W("c_a12", "Made") - .12, 150, 150); big("TITANIUM", W("c_a12", "titanium") - .15, W("c_a12", "As") - .1, 130); big("OVER 2,200 MPH", W("c_a12", "As") + .1, E("c_a12") + .3, 110, YEL, sub="over 3,500 km/h"); note("3D MODEL: ITS SISTER PLANE, THE SR-71", S("c_a12"), E("c_a12") + .3)
e0, e1 = S("c_pole") - .1, NX("c_pole") - .1; g = (e1 - e0) / 3; pic("a12_20.jpg", e0, e0 + g, zoom=[1, 1.07], size=.80); pic("a12_50.jpg", e0 + g - .2, e0 + 2 * g, zoom=[1, 1.07], size=.80); pic("a12_60.jpg", e0 + 2 * g - .2, e1, zoom=[1, 1.07], size=.80); note("REAL PHOTOS  ·  AREA 51 RADAR TEST, DECLASSIFIED BY THE CIA", e0, e1)
note("SOURCE: AREA 51 VETERAN T. D. BARNES", S("c_sat"), E("c_sat") + .3); note("SOURCE: T. D. BARNES  ·  HEAT VIEW DRAWN TO SHOW THE IDEA", W("c_shadow", "A"), E("c_shadow") + .2); tag(CLAIM, "VETERAN T. D. BARNES, NATIONAL GEOGRAPHIC, 2011", S("c_fake"), E("c_fake") + .3); big("FAKE PLANES", W("c_fake", "fake") - .1, W("c_fake", "To") - .2, 120, YEL); big("FAKE SHADOWS", W("c_fake", "To"), E("c_fake") + .3, 120)
# ---- what people say
title("WHAT ABOUT THE ALIENS?", S("d_ask"), E("d_ask") + .35, 150, 120, grad=["#ffffff", "#b8ffd0"])
year("1989", S("d_lazar") - .05, W("d_lazar", "with") - .1, "KLAS-TV, reporter George Knapp"); note("REENACTMENT", S("d_lazar"), E("d_lazar") + .3, ORA); big("BOB LAZAR", W("d_lazar", "Bob") - .1, E("d_lazar") + .3, 130)
tag(CLAIM, "BOB LAZAR, 1989", S("d_s4"), E("d_s4") + .3); big("“S-4”", W("d_s4", "S") - .1, W("d_s4", "On") - .1, 130); big("NINE SAUCERS", W("d_s4", "nine") - .1, W("d_s4", "Not") - .1, 120, GRN)
title("IS THERE PROOF?", S("d_proof"), W("d_proof", "He") - .1, 150, 120, grad=["#ffffff", "#b8ffd0"]); note("REENACTMENT", S("d_proof"), E("d_proof") + .3, ORA); big("NO RECORD FOUND", W("d_proof", "Nobody"), W("d_proof", "He", 1) - .1, 116, RED, sub="at MIT or Caltech"); big("HIS ANSWER: RECORDS CHANGED", W("d_proof", "He", 1), E("d_proof") + .3, 86)
tag(CLAIM, "BOB LAZAR", S("d_115"), W("d_115", "Later") - .1); big("ELEMENT 115", W("d_115", "element") - .1, W("d_115", "Later") - .1, 130, GRN); tag(PROVEN, "ELEMENT 115 (MOSCOVIUM), FIRST MADE IN 2003", W("d_115", "Later"), E("d_115") + .3); big("GONE IN UNDER 1 SECOND", W("d_115", "gone") - .1, E("d_115") + .3, 100, RED)
tag(CLAIM, "NO PROOF HAS EVER BEEN SHOWN", S("d_grey"), E("d_grey") + .3)
k_ = W("d_toy", "Then") - .1; tag(CLAIM, "BOYD BUSHMAN, 2014  ·  OUR OWN COPY OF THE IDEA", S("d_toy"), k_); big("IT WAS A TOY", W("d_toy", "toy") - .15, E("d_toy") + .3, 130, YEL)
# ---- who started it
title("WHO STARTED THE STORY?", S("e_who"), W("e_who", "Here") - .1, 150, 116, grad=["#ffffff", "#ffd9a8"]); big("THE AIR FORCE", W("e_who", "Air") - .1, E("e_who") + .3, 130, RED)
note("REENACTMENT  ·  SOURCE: THE WALL STREET JOURNAL, 2025", S("e_bar"), W("e_fake", "But") - .15, ORA); big("FAKE PHOTOS", W("e_fake", "fake") - .1, W("e_fake", "In") - .25, 130, RED); big("HE CONFESSED IN 2023", W("e_fake", "2023") - .2, W("e_fake", "But") - .15, 104); title("WHY?", W("e_fake", "But"), E("e_fake") + .3, 150, 150)
v = W("e_f117", "A") - .1; title("THE F-117", W("e_f117", "The") - .05, v, 150, 150); pic("f117.jpg", v + .9, NX("e_f117") - .05, "full", **{"from": [.5, .5, .98], "to": [.45, .5, .84]}); note("REAL PHOTO  ·  U.S. AIR FORCE", v + .9, NX("e_f117") - .05); big("SHOWN TO THE PUBLIC IN 1988", v + .05, v + .85, 80) if False else None
big("A UFO", W("e_night", "UFO") - .25, W("e_night", "And") - .1, 150, GRN)
m = W("e_mig", "here") + .1; tag(PROVEN, "SOVIET MIGS TESTED HERE FROM 1968", S("e_mig"), m); pic("mig17.jpg", m, NX("e_mig") - .05, size=.80); note("REAL PHOTO  ·  U.S. JETS AND SOVIET MIGS, DECLASSIFIED", m, NX("e_mig") - .05)
# ---- something worse
title("WAS THERE SOMETHING WORSE?", S("f_worse"), W("f_worse", "Yes") - .12, 150, 104, grad=["#ffffff", "#ffb0a0"]); big("YES", W("f_worse", "Yes") - .05, W("f_worse", "And") - .1, 170, RED); tag(CLAIM, "WORKERS, IN COURT PAPERS, 1994", S("f_burn"), E("f_burn") + .2); note("REENACTMENT  ·  IN MEMORY OF THE WORKERS", S("f_died"), W("f_died", "Their") - .1, ORA); big("ROBERT FROST  ·  WALTER KASZA", S("f_died") + .2, W("f_died", "Their") - .1, 84)
title("THE ANSWER?", S("f_secret"), W("f_secret", "A") - .1, 150, 130); big("A STATE SECRET", W("f_secret", "state") - .15, W("f_secret", "In") - .1, 130, RED); year("1995", W("f_secret", "1995") - .1, E("f_secret") + .3, "signed by President Clinton"); note("SOURCE: COURT RECORDS  ·  PAPERS DRAWN TO SHOW THE IDEA", S("f_secret"), W("f_secret", "1995") - .15)
# ---- today
title("WHAT IS IN THERE TODAY?", S("g_now"), W("g_now", "Nobody") - .1, 150, 112, grad=["#ffffff", "#ffd9a8"]); note("REAL SATELLITE PICTURE  ·  COPERNICUS SENTINEL-2, 2026", W("g_now", "But"), E("g_now") + .3); big("HUGE NEW HANGARS", W("g_now", "huge") - .1, E("g_now") + .3, 120)
tag(GUESS, "NOBODY OUTSIDE CAN PROVE IT", S("g_guess"), E("g_guess") + .3); big("THE NEXT SECRET PLANE", W("g_guess", "next") - .15, W("g_guess", "And") - .1, 110, YEL); big("NO PILOT?", W("g_guess", "no") - .1, E("g_guess") + .3, 130, YEL)
title("COULD THERE BE AN ALIEN?", S("g_alien"), W("g_alien", "In") - .1, 150, 112, grad=["#ffffff", "#b8ffd0"]); tag(PROVEN, "PENTAGON UFO OFFICE (AARO) REPORT, 2024", W("g_alien", "In"), W("g_alien", "You") - .1); big("NO EVIDENCE", W("g_alien", "no") - .1, W("g_alien", "You") - .1, 130, RED); big("70 YEARS, NO REAL PROOF", W("g_alien", "seventy") - .1, W("g_alien", "What") - .1, 100); big("A PLANE, EVERY TIME", W("g_alien", "What") + .1, E("g_alien") + .3, 110, YEL)
# ---- the answer
title("THE FINAL ANSWER", S("z_sum"), W("z_sum", "Area") - .1, 150, 130, grad=["#ffffff", "#ffd9a8"]); X_ = [("SPY PLANES", W("z_sum", "spy")), ("STEALTH PLANES", W("z_sum", "stealth")), ("ENEMY PLANES", W("z_sum", "enemy")), ("A POISONOUS FIRE", W("z_sum", "poisonous") - .2), ("NOT ALIENS", W("z_sum", "Not"))]
for i, (x, t0) in enumerate(X_): big(x, t0 - .08, X_[i + 1][1] - .12 if i < 4 else E("z_sum") + .3, 124, (YEL, YEL, YEL, RED, GRN)[i], sub="as far as anyone can prove" if i == 4 else None)
title("THE LESSON", S("z_moral"), W("z_moral", "When") - .1, 150, 130, grad=["#ffffff", "#ffd9a8"]); title("ORBI FILMS", E("z_end") + .7, DUR + .5, 190, 120, fade=.5); title("orbi.films", E("z_end") + 1.0, DUR + .5, 300, 46, fade=.5)
bad = [x for x in T + P if x["t1"] <= x["t0"]]; assert not bad, bad
for ks in (("counter", "title"), ("note",)):      # nothing may sit on something else in the same row
    q = sorted([x for x in T if x["k"] in ks and x["text"] != "orbi.films"], key=lambda x: x["t0"])
    for x, y in zip(q, q[1:]): assert x["t1"] <= y["t0"] + .03, (x["text"], x["t1"], y["text"], y["t0"])
on = dict.fromkeys(("voice", "effects", "music", "captions", "titles", "photos"), True)
json.dump({"layers": on, "volume": {"voice": 1.0, "effects": 1.0, "music": 1.0}, "captions": {"y": 962, "size": 0.8}, "titles": T, "images": [], "photos": P, "look": {"exposure": 0.06, "contrast": 1.05, "saturation": 1.05}, "shots": [], "text_from": 0}, open("edit.json", "w"), indent=1, ensure_ascii=False); print(len(T), "titles,", len(P), "real pictures/clips,", round(DUR, 1), "s"); [print("clip", x["file"], round(x["t1"] - x["t0"], 2)) for x in P]
