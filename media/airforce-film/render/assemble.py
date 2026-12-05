"""Compose the final sequence: Lane A (Cycles) + HUD overlay, Lane B (three.js, downscaled from 2x). usage: assemble.py A_dir OV_dir B_dir out_dir"""
import sys, os
from PIL import Image, ImageFilter, ImageChops
import numpy as np
A, OV, B, OUT = sys.argv[1:5]; os.makedirs(OUT, exist_ok=True)
N = int(102 * 30); miss = []
def bloom(im, th=0.82, k1=0.55, k2=0.45):
    a = np.asarray(im, np.float32) / 255.0; lum = a.max(axis=2)
    if lum.max() < th: return im
    m = np.clip((lum - th) / (1 - th), 0, 1)[..., None] * a
    bm = Image.fromarray((m * 255).astype(np.uint8))
    g1 = np.asarray(bm.filter(ImageFilter.GaussianBlur(6)), np.float32) / 255.0; g2 = np.asarray(bm.filter(ImageFilter.GaussianBlur(26)), np.float32) / 255.0
    out = 1 - (1 - a) * (1 - np.clip(g1 * k1 + g2 * k2, 0, 1))
    return Image.fromarray((np.clip(out, 0, 1) * 255).astype(np.uint8))
for f in range(N):
    n = "%05d.png" % f; o = os.path.join(OUT, n)
    if os.path.exists(o): continue
    pa, pb, po = os.path.join(A, n), os.path.join(B, n), os.path.join(OV, n)
    if os.path.exists(pa):
        im = Image.open(pa).convert("RGBA").resize((720, 1280), Image.LANCZOS)
        if os.path.exists(po): im = Image.alpha_composite(im, Image.open(po).convert("RGBA").resize((720, 1280), Image.LANCZOS))
        im = im.convert("RGB")
        im = bloom(im)
        im.save(o)
    elif os.path.exists(pb): Image.open(pb).convert("RGB").resize((720, 1280), Image.LANCZOS).save(o)
    else: miss.append(f)
print("missing frames:", len(miss), miss[:20])
