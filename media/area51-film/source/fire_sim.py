# The burn pit's fire as a real gas (own solver, like the Chernobyl blast): fuel burning in a long pit, rolling up into black smoke.
#   /tmp/cb/bin/python fire_sim.py <out.npz>     then  /usr/bin/python3.12 fire_vdb.py <out.npz> geo/fire
import sys, time, numpy as np, torch, torch.nn.functional as Fn
torch.set_num_threads(4); torch.manual_seed(5); X, Y, Z = 72, 48, 96; S = torch.tensor([X, Y, Z], dtype=torch.float32).view(3, 1, 1, 1)
z, y, x = torch.meshgrid(*(torch.arange(q, dtype=torch.float32) for q in (Z, Y, X)), indexing="ij"); G = torch.stack((x, y, z))
kz, ky, kx = torch.meshgrid(torch.fft.fftfreq(Z), torch.fft.fftfreq(Y), torch.fft.rfftfreq(X), indexing="ij"); K = 2 * np.pi * torch.stack((kx, ky, kz)); K2 = (K ** 2).sum(0); K2[0, 0, 0] = 1
def samp(f, p): return Fn.grid_sample(f[None], ((p + .5) / S * 2 - 1).permute(1, 2, 3, 0)[None], align_corners=False, padding_mode="zeros", mode="bilinear")[0]
def adv(f, u, mac=True):
    a = samp(f, G - u)
    if not mac: return a
    b = samp(a, G + u); c = a + .5 * (f - b); lo = -Fn.max_pool3d(-f[None], 3, 1, 1)[0]; hi = Fn.max_pool3d(f[None], 3, 1, 1)[0]
    return torch.minimum(torch.maximum(c, samp(lo, G - u)), samp(hi, G - u))
def project(u, div): U = torch.fft.rfftn(u, dim=(1, 2, 3)); d = (1j * K * U).sum(0) - torch.fft.rfftn(div); return torch.fft.irfftn(U + 1j * K * d / K2, s=(Z, Y, X), dim=(1, 2, 3))
def curl(u): g = lambda f, d: (torch.roll(f, -1, d) - torch.roll(f, 1, d)) / 2; return torch.stack((g(u[2], 1) - g(u[1], 0), g(u[0], 0) - g(u[2], 2), g(u[1], 2) - g(u[0], 1)))
def noise(sc): q = torch.randn(3, max(2, int(Z / sc)), max(2, int(Y / sc)), max(2, int(X / sc))); return curl(Fn.interpolate(q[None], (Z, Y, X), mode="trilinear")[0]) * sc
u = torch.zeros(3, Z, Y, X); s = torch.zeros(2, Z, Y, X); wall = torch.clamp(torch.minimum(torch.minimum(x, X - 1 - x), torch.minimum(y, Y - 1 - y)) / 6, 0, 1) * torch.clamp((Z - 1 - z) / 12, 0, 1); H, D = [], []; t0 = time.time()
N0, N = 110, 150; n1 = torch.randn(1, 1, 6, 9); n2 = torch.randn(1, 1, 6, 9)
for i in range(N0 + N):
    if i % 9 == 0: n1, n2 = n2, torch.randn(1, 1, 6, 9)
    q = Fn.interpolate(n1 + (n2 - n1) * (i % 9) / 9, (Y, X), mode="bicubic")[0, 0]; r = torch.sqrt(((x - X / 2) / 20) ** 2 + ((y - Y / 2) / 9) ** 2) + .28 * q; m = torch.clamp((1 - r) * 3, 0, 1) * (z < 4)
    s[0] = torch.maximum(s[0], m * 1.15); s[1] = torch.maximum(s[1], m * .25); u[2] += .05 * m; cool = (.010 + .050 * s[0] ** 2) * (s[0] > 0); s[1] += .5 * torch.clamp(s[0] - .05, 0) * .045; s[0] = torch.clamp(s[0] - cool, 0)
    u[2] += .085 * s[0] + .004 * s[1]; u[0] += .0045 * torch.clamp(z / Z, 0, 1); u += (noise(14) * .05 + noise(6) * .06) * torch.clamp(s[0] + .3 * s[1], 0, 1)
    w = curl(u); wl = w.norm(dim=0); g = torch.stack([(torch.roll(wl, -1, d) - torch.roll(wl, 1, d)) / 2 for d in (2, 1, 0)]); g = g / (g.norm(dim=0) + 1e-4); u += .30 * torch.cross(g, w, dim=0)
    u[2] = torch.where(z < 2, torch.clamp(u[2], min=0), u[2]); u = torch.clamp(project(u * wall, .05 * s[0] * (z < 30)), -3.2, 3.2); s = adv(s, u); u = adv(u, u, False); s[1] *= .9955; s *= torch.clamp((Z - 1 - z) / 10, 0, 1) * (wall > 0)
    if i >= N0: H.append(s[0].numpy().copy()); D.append(s[1].numpy().copy())
    if i % 40 == 0: print(i, round(time.time() - t0), "heat", round(float(s[0].max()), 2), "flame top", int((s[0].amax((1, 2)) > .25).nonzero().max()), "smoke top", int((s[1].amax((1, 2)) > .05).nonzero().max()), "max", round(float(s[1].max()), 2), "u", round(float(u.abs().max()), 1), flush=True)
np.savez_compressed(sys.argv[1], h=np.array(H, np.float16), d=np.array(D, np.float16))
