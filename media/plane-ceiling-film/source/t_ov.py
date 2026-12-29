# finished stills (picture + every word layer), after st.sh: t_ov.py <out sheet> <cols> <key@u> …
import json, sys, comp; from multiprocessing import Pool; from PIL import Image, ImageDraw
C = json.load(open("edit.json"))["titles"]
def one(s):
    n = s.replace("@", "_").replace(".", "")
    try: im = Image.open(f"build/s_{n}.png").convert("RGB").resize((960, 540), Image.LANCZOS)
    except FileNotFoundError: return Image.new("RGB", (960, 540), (90, 0, 0))
    d = json.load(open(f"build/s_{n}.json")); t = d["t"]; ov = comp.draw(t, [x for x in C if x["t0"] <= t < x["t1"]] + d["ov"], 960, 540); im.paste(ov, (0, 0), ov); im.save(f"build/f_{n}.jpg", quality=92); return im
if __name__ == "__main__":
    out, c, ks = sys.argv[1], int(sys.argv[2]), sys.argv[3:]; w = 1960 // c; h = w * 9 // 16
    with Pool(4) as p: im = p.map(one, ks)
    q = Image.new("RGB", (c * w, -(-len(ks) // c) * h))
    for i, (k, x) in enumerate(zip(ks, im)): q.paste(x.resize((w, h), Image.LANCZOS), (i % c * w, i // c * h)); ImageDraw.Draw(q).text((i % c * w + 4, i // c * h + h - 14), k, fill=(255, 255, 0))
    q.save(out, quality=88)
