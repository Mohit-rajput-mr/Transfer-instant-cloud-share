"""measures the walk: knee bend, how far a standing foot slides, legs over-stretched"""
import numpy as np, film as F
L = .335; kn, st, sl = {'L': [], 'R': []}, 0, 0; last = {}
for t in np.arange(0, 3.2, 1 / 48):
    a = F.act(t); hc = np.array([a['pos'][0], a['pos'][1], a['hip'] - .045]); l = np.array([np.cos(a['yaw']), np.sin(a['yaw']), 0])
    for e, sg in (('L', 1), ('R', -1)):
        f = a['feet'][e]; p = f['pitch']; w = f['wyaw']; ank = np.array(f['w']) + np.array([-np.sin(w) * np.sin(p), np.cos(w) * np.sin(p), np.cos(p)]) * .088; hp = hc + l * sg * (.078) + l * a['sway']; d = np.linalg.norm(ank - hp); st = max(st, d - 2 * L); kn[e].append(180 - np.degrees(2 * np.arcsin(min(1, d / 2 / L))))
print('hip', round(min(F.act(t)['hip'] for t in np.arange(0, 3, .04)), 3), round(max(F.act(t)['hip'] for t in np.arange(0, 3, .04)), 3), 'overstretch mm', round(st * 1000, 1))
for e in 'LR': print(e, ' '.join(f'{k:.0f}' for k in kn[e][::4]))
