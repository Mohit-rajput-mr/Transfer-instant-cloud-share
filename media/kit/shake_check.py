"""Measures frame-to-frame image shift (phase correlation, sub-pixel) of a rendered film at given times, frame-exact.
A smooth camera gives a steady or slowly changing shift; shake shows as jumps/alternating signs (e.g. -1.0 +0.3 +1.0 -1.0).
Blinking lights or moving particles can fake a little jitter: look at the frames before you change code.
usage: python3 shake_check.py film.mp4 13,17,123,133 [fps]"""
import numpy as np, subprocess, sys
src = sys.argv[1]; FPS = float(sys.argv[3]) if len(sys.argv) > 3 else 25.0; W, H = 960, 540
def frames(t, n):
    ss = max(0.0, t - 2.0); off = round((t - ss) * FPS)   # seek near, then pick frames by number (plain -ss can land off by ~1 s)
    raw = subprocess.run(["ffmpeg", "-v", "error", "-ss", f"{ss:.3f}", "-i", src, "-vf",
                          f"select='between(n\\,{off}\\,{off + n - 1})',crop=iw*0.6:ih*0.45:iw*0.2:ih*0.3,scale={W}:{H},format=gray",
                          "-vsync", "0", "-f", "rawvideo", "-"], capture_output=True).stdout
    return np.frombuffer(raw, np.uint8).reshape(-1, H, W).astype(float)
def sub(r, i, n):
    a, b, c = r[(i - 1) % n], r[i], r[(i + 1) % n]; d = a - 2 * b + c; return 0 if d == 0 else 0.5 * (a - c) / d
def shift(a, b):
    A = np.fft.fft2(a - a.mean()); B = np.fft.fft2(b - b.mean()); R = A * np.conj(B); R /= np.abs(R) + 1e-9; r = np.fft.ifft2(R).real
    y, x = np.unravel_index(r.argmax(), r.shape); dx = x + sub(r[y, :], x, W); dy = y + sub(r[:, x], y, H)
    dx = dx - W if dx > W / 2 else dx; dy = dy - H if dy > H / 2 else dy; return dx, dy
for t in [float(s) for s in sys.argv[2].split(",")]:
    f = frames(t, 10); s = [shift(f[i], f[i + 1]) for i in range(len(f) - 1)]
    print(f"{t:6.1f} dx:", " ".join(f"{x:+.2f}" for x, y in s), "| dy:", " ".join(f"{y:+.2f}" for x, y in s))
