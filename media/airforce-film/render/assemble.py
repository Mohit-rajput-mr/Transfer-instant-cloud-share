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
def grade(im, f, contrast=0.28, sat=1.16, vig=0.18, grain=1.3):
    """light cinematic grade on the Blender picture only (the HUD and the end card stay crisp): filmic S-curve, saturation, vignette, fine grain (also hides sky banding after H.264)"""
    a = np.clip(np.asarray(im, np.float32) / 255.0, 0, 1)
    a = a * (1 - contrast) + (a * a * (3 - 2 * a)) * contrast
    lum = (a * np.array([0.2126, 0.7152, 0.0722], np.float32)).sum(2, keepdims=True)
    a = np.clip(lum + (a - lum) * sat, 0, 1)
    h, w = a.shape[:2]; yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    r = np.sqrt(((xx - w / 2) / (w / 2)) ** 2 + ((yy - h / 2) / (h / 2)) ** 2) / 1.41
    a = a * (1 - vig * np.clip(r, 0, 1)[..., None] ** 2.0)
    a = a + np.random.default_rng(f).normal(0, grain / 255.0, a.shape[:2])[..., None].astype(np.float32)
    return Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8)).convert("RGBA")
for f in range(N):
    n = "%05d.png" % f; o = os.path.join(OUT, n)
    if os.path.exists(o): continue
    pa, pb, po = os.path.join(A, n), os.path.join(B, n), os.path.join(OV, n)
    if os.path.exists(pa):
        im = grade(Image.open(pa).convert("RGB").resize((720, 1280), Image.LANCZOS), f)
        if os.path.exists(po): im = Image.alpha_composite(im, Image.open(po).convert("RGBA").resize((720, 1280), Image.LANCZOS))
        im = im.convert("RGB")
        im = bloom(im)
        im.save(o)
    elif os.path.exists(pb): Image.open(pb).convert("RGB").resize((720, 1280), Image.LANCZOS).save(o)
    else: miss.append(f)
print("missing frames:", len(miss), miss[:20])
