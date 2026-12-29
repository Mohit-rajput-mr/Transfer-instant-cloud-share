# Writes edit.json: the words, labels, credits and real photographs laid over the clean render, timed from the voice.
#   python3 mkedit.py
import json
L = {l["key"]: (l["at"], l["dur"]) for l in json.load(open("vo/lines.json"))["lines"]}; WD = json.load(open("vo/words.json")); DUR = json.load(open("vo/lines.json"))["duration"]
S = lambda k: L[k][0]; E = lambda k: L[k][0] + L[k][1]
def W(k, w, n=0): h = [x for x in WD[k] if x[0].lower().strip(",.?!:;'\"").startswith(w.lower())]; return S(k) + h[n][1]
R = lambda x: round(x, 2)
T, P = [], []
def note(text, t0, t1, at="tl", color="#ffffff"): T.append(dict(k="note", text=text, t0=R(t0), t1=R(t1), at=at, color=color))
def year(text, t0, t1, sub="", **k): T.append(dict(k="year", text=text, t0=R(t0), t1=R(t1), sub=sub, **k))
def ph(file, t0, t1, what, credit, fr=None, to=None, mode="full", fade=0.4, **k):
    P.append(dict(file=f"photos/{file}.jpg", t0=R(t0), t1=R(t1), mode=mode, fade=fade, **({"from": fr, "to": to} if mode == "full" else {}), **k))
    note("REAL PHOTO  ·  " + what, t0 + 0.15, t1 - 0.1, "tl", "#ffb347"); note(credit, t0 + 0.15, t1 - 0.1, "bl")
N23 = "Procureur, Morishima et al., Nature Communications 2023, CC BY 4.0"; E10 = "J. & M. Edgar, 1910, public domain"
# ---- our own pictures are named as such the first time each kind appears
note("3D RECONSTRUCTION", 5.0, S("h_what") + 1.2)
note("3D RECONSTRUCTION OF THE DJEDI ROBOT", W("r_name", "So"), E("r_name")); note("3D RECONSTRUCTION", S("d_steep"), W("d_steep", "The"))
note("3D RECONSTRUCTION", S("s_slab"), E("s_slab")); note("3D RECONSTRUCTION BASED ON THE 2011 IMAGES", S("m_red"), E("m_red")); note("3D RECONSTRUCTION BASED ON THE 2011 IMAGES", S("e_line"), E("e_line"))
note("SCIENTIFIC VISUALISATION", S("u_space"), E("u_space")); note("SCIENTIFIC VISUALISATION", S("b_big"), E("b_big"))
# ---- real photographs
ph("orbit", S("p_open") - 0.35, W("p_open", "begins") + 0.75, "Giza from the Space Station", "NASA, ISS032-E-009123, 2012", [0.47, 0.50, 0.92], [0.452, 0.482, 0.24], fade=0.35)
ph("queen1909", S("p_hidden") - 0.2, W("p_hidden", "It") - 0.15, "Queen's Chamber, 1909", E10, mode="print")
ph("north", S("p_why") - 0.2, E("p_why") + 0.35, "the Great Pyramid, north face", "Scientific Reports 2025, 10.1038/s41598-025-29081-4, CC BY 4.0", [0.5, 0.45, 0.93], [0.5, 0.45, 0.62])
a = W("v_team", "They") - 0.15; b = W("v_team", "They", 1) - 0.12
ph("det_f", S("v_team") + 1.0, a + 0.4, "particle detector in the entrance corridor", N23, mode="print"); ph("det_h", a, b + 0.3, "gas detector inside the pyramid", N23, mode="print")
ph("gallery1909", W("v_found", "Grand") - 0.25, W("v_found", "they") - 0.1, "Grand Gallery, 1909", E10, mode="print", zoom=[1.0, 1.10])
c = W("v_how", "inside") - 0.2
ph("entrance", S("v_how") - 0.15, E("v_how") + 0.35, "north face of the Great Pyramid", "Hajotthu, Wikimedia Commons, CC BY 3.0", [0.5, 0.80, 0.96], [0.42, 0.24, 0.80])
d = W("u_three", "All") - 0.2; e = (S("u_three") + d) / 2 + 0.1
ph("det_e", S("u_three") - 0.1, e + 0.35, "film that records particle tracks", N23, mode="print", fade=0.35); ph("det_g", e, d, "electronic gas detector", N23, mode="print", fade=0.35)
f = W("u_nfc", "behind") - 0.1; g = W("u_nfc", "In") - 0.15; h = W("u_nfc", "camera") - 0.35
ph("entrance", f, g + 0.4, "the stones above the entrance", "Hajotthu, Wikimedia Commons, CC BY 3.0", [0.46, 0.36, 0.90], [0.37, 0.24, 0.36]); ph("measure", g, h + 0.3, "scientist examining those stones", "Scientific Reports 2025, 10.1038/s41598-025-91115-8, CC BY 4.0", mode="print"); ph("chevron", h, S("u_real") - 0.35, "the camera went in here", N23, mode="print", zoom=[1.0, 1.12])
ph("corridor", S("u_real") - 0.35, S("b_big") - 0.1, "camera picture from inside the hidden corridor", "Scientific Reports 2025, 10.1038/s41598-025-91115-8, CC BY 4.0", mode="print", fade=0.12, zoom=[1.0, 1.14])
# ---- the numbers worth keeping
year("20 cm", W("h_block", "twenty") - 0.1, W("h_block", "And") - 0.2, "wide"); year("60 m +", W("p_paper", "sixty") - 0.1, E("p_paper") + 0.3, "of solid stone"); year("1872", W("p_hidden", "1872") - 0.05, E("p_hidden") + 0.4, "the hidden opening is found", y=860)
year("10 m", S("d_steep"), W("d_steep", "Thirty") - 0.1, y=860); year("30 m", W("d_steep", "Thirty") - 0.05, W("d_steep", "The") - 0.1, y=860)
year("1993", W("s_before", "One"), W("s_before", "Another") - 0.15, "the robot Upuaut finds the slab", y=860); year("2002", W("s_before", "Another"), E("s_before") + 0.2, "Pyramid Rover drills through", y=860)
year("30 m +", W("v_void", "thirty") - 0.1, E("v_void") + 0.4, "at least"); year("2017", S("v_team") + 0.1, S("v_team") + 1.3, "a separate investigation", y=860)
TH = "#ffb347"; note("3D RECONSTRUCTION BASED ON THE 2011 IMAGES", S("i_open"), E("i_marks")); note("ONE READING OF THE MARKS, NOT PROVEN", S("i_match"), E("i_note"))
note("THEORY 1  ·  TREASURE  ·  IMAGINED IN 3D, NOTHING LIKE THIS HAS BEEN FOUND", S("i_gold"), E("i_gold")); note("THEORY 1  ·  TREASURE  ·  IMAGINED IN 3D, NOTHING LIKE THIS HAS BEEN FOUND", W("i_more", "So"), W("i_but", "Khufu") - 0.2)
note("KING'S CHAMBER  ·  3D RECONSTRUCTION", W("i_but", "Khufu"), E("i_but")); note("THEORY 2  ·  A SEALED GALLERY  ·  3D RECONSTRUCTION", S("i_hall"), W("i_hall", "Or") - 0.2); note("THEORY 3  ·  A GAP", W("i_hall", "Or"), E("i_hall"))
note("BEST ESTIMATE  ·  A BUILDERS' RAMP  ·  3D RECONSTRUCTION", S("i_ramp"), E("i_inside") + 0.4)
year("121 cubits", W("i_marks", "121") - 0.1, E("i_marks") + 0.2, "100 + 20 + 1", y=860); year("≈ 63.4 m", W("i_match", "sixty") - 0.1, W("i_match", "And") - 0.1, "121 cubits", y=860); year("63.6 m", W("i_match", "measured") - 0.1, E("i_match") + 0.3, "measured by the robot", y=860)
year("5,000 +", W("i_gold", "five") - 0.1, W("i_gold", "coffin") - 0.5, "objects in Tutankhamun's tomb", y=860)
T.append(dict(k="title", text="ORBI FILMS", t0=R(E("z_end") + 0.75), t1=R(DUR + 0.5), y=500, px=104, fade=0.5)); T.append(dict(k="title", text="orbi.films", t0=R(E("z_end") + 1.05), t1=R(DUR + 0.5), y=610, px=40, fade=0.5))
on = dict.fromkeys(("voice", "effects", "music", "captions", "titles", "photos"), True)
json.dump({"layers": on, "volume": {"voice": 1.0, "effects": 1.0, "music": 1.0}, "captions": {"y": 962, "size": 0.68}, "titles": T, "images": [], "photos": P, "look": {"exposure": 0.08, "contrast": 1.06, "saturation": 1.04}, "shots": [], "text_from": 0}, open("edit.json", "w"), indent=1, ensure_ascii=False)
print("photos", round(sum(p["t1"] - p["t0"] for p in P), 1), "s =", round(100 * sum(p["t1"] - p["t0"] for p in P) / DUR), "%")
