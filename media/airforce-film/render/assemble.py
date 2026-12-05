"""Compose the final sequence: Lane A (Cycles) + HUD overlay, Lane B (three.js, downscaled from 2x). usage: assemble.py A_dir OV_dir B_dir out_dir"""
import sys, os
from PIL import Image
A, OV, B, OUT = sys.argv[1:5]; os.makedirs(OUT, exist_ok=True)
N = int(102 * 30); miss = []
for f in range(N):
    n = "%05d.png" % f; o = os.path.join(OUT, n)
    if os.path.exists(o): continue
    pa, pb, po = os.path.join(A, n), os.path.join(B, n), os.path.join(OV, n)
    if os.path.exists(pa):
        im = Image.open(pa).convert("RGBA").resize((720, 1280), Image.LANCZOS)
        if os.path.exists(po): im = Image.alpha_composite(im, Image.open(po).convert("RGBA").resize((720, 1280), Image.LANCZOS))
        im.convert("RGB").save(o)
    elif os.path.exists(pb): Image.open(pb).convert("RGB").resize((720, 1280), Image.LANCZOS).save(o)
    else: miss.append(f)
print("missing frames:", len(miss), miss[:20])
