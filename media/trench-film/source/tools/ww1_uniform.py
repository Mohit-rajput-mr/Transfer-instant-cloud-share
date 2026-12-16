# Restyles a Rocketbox Military_Male (ACU camo, MIT) as a WWI British private: plain khaki serge (folds kept from the
# texture's own shading), brown leather boots, no patches or name tape. Writes <name>_ww1.jpg next to the source.
import sys, numpy as np
from PIL import Image, ImageFilter
def hsv(a):
    r, g, b = a[..., 0], a[..., 1], a[..., 2]; mx = a.max(-1); mn = a.min(-1); d = mx - mn + 1e-6
    s = np.where(mx > 0, d / (mx + 1e-6), 0); h = np.where(mx == r, (g - b) / d % 6, np.where(mx == g, (b - r) / d + 2, (r - g) / d + 4)) * 60
    return h, s, mx
def restyle(src, dst, boots=(), patches=(), khaki=(0.43, 0.36, 0.215), dark=False, gloves=()):
    im = Image.open(src).convert("RGB"); W, H = im.size; a = np.asarray(im).astype(np.float32) / 255
    h, s, v = hsv(a); lum = a @ np.array([0.3, 0.59, 0.11])
    blur = np.asarray(Image.fromarray((lum * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(W / 14))).astype(np.float32) / 255
    cloth = (s < 0.24) | ((v < 0.22) if dark else False)   # camo (+ dark strap shadows on the body)
    m = np.zeros((H, W), bool)
    for x0, y0, x1, y1 in patches: m[int(y0 * H):int(y1 * H), int(x0 * W):int(x1 * W)] = True
    cloth |= m
    bt = np.zeros((H, W), bool)
    for x0, y0, x1, y1 in boots: bt[int(y0 * H):int(y1 * H), int(x0 * W):int(x1 * W)] = True
    cloth &= ~bt
    rng = np.random.default_rng(3); n = rng.normal(0, 1, (H, W)).astype(np.float32)
    wool = np.asarray(Image.fromarray(((n * 0.5 + 0.5).clip(0, 1) * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.2))).astype(np.float32) / 255 - 0.5
    # only the broad light/dark of the texture survives (the camo blotches are finer than W/14); folds come from the normal map
    rng2 = np.random.default_rng(5); lo = rng2.normal(0, 1, (H // 32, W // 32)).astype(np.float32)
    lo = np.asarray(Image.fromarray(((lo * 0.25 + 0.5).clip(0, 1) * 255).astype(np.uint8)).resize((W, H), Image.BICUBIC)).astype(np.float32) / 255 - 0.5
    shade = (0.8 + 0.2 * blur / max(blur[cloth].mean(), 1e-3)) * (1.0 + 0.22 * lo) + wool * 0.08
    out = a.copy()
    out[cloth] = (np.array(khaki)[None, :] * shade[cloth][:, None]).clip(0, 1)
    out[bt] = (np.array([0.30, 0.19, 0.11])[None, :] * (0.45 + 0.8 * lum[bt])[:, None]).clip(0, 1)
    gl = np.zeros((H, W), bool)
    for x0, y0, x1, y1 in gloves: gl[int(y0 * H):int(y1 * H), int(x0 * W):int(x1 * W)] = True
    gl &= (v > 0.08)
    out[gl] = (np.array([0.66, 0.47, 0.36])[None, :] * (0.55 + 0.7 * lum[gl] / max(lum[gl].mean(), 1e-3) * 0.6)[:, None]).clip(0, 1)   # bare hands, no gloves
    Image.fromarray((out * 255).astype(np.uint8)).save(dst, quality=93)
if __name__ == "__main__":
    d = "assets/rb/m02/"
    restyle(d + "sm024_body_color_acu.jpg", d + "body_ww1.jpg", boots=[(0.22, 0.70, 0.34, 1.0), (0.62, 0.70, 0.74, 1.0), (0.02, 0.37, 0.23, 0.45), (0.74, 0.37, 0.97, 0.45)],
            patches=[(0.11, 0.50, 0.22, 0.62), (0.78, 0.50, 0.89, 0.62), (0.465, 0.455, 0.535, 0.525), (0.485, 0.585, 0.525, 0.625)], dark=True)   # + undershirt V, rank leaf
    restyle(d + "sm024_head_color_acu.jpg", d + "head_ww1.jpg", patches=[(0.82, 0.52, 1.0, 0.62)])
    for d, f in (("assets/rb/m01/", "sm002"), ("assets/rb/m03/", "sm004")):
        restyle(d + f + "_body_color_acu.jpg", d + "body_ww1.jpg", boots=[(0.21, 0.84, 0.34, 1.0), (0.6, 0.84, 0.73, 1.0), (0.03, 0.40, 0.2, 0.46), (0.77, 0.40, 0.95, 0.46)],
                patches=[(0.11, 0.50, 0.22, 0.62), (0.78, 0.50, 0.89, 0.62), (0.455, 0.565, 0.49, 0.645)], dark=True, gloves=[(0.0, 0.86, 0.2, 1.0), (0.74, 0.86, 0.99, 1.0)])
