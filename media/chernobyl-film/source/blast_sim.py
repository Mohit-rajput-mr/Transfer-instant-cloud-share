# The blast as a real gas: hot fuel thrown up out of the reactor hall, expanding, rolling and cooling into smoke.
# (Blender's own gas solver is broken in the pip build of bpy.)  /tmp/cb/bin/python blast_sim.py <n> <steps> <out.npz> [seed]
import sys, time, numpy as np, torch, torch.nn.functional as Fn
torch.set_num_threads(4); torch.manual_seed(int(sys.argv[4]) if len(sys.argv) > 4 else 3)
n, steps, out = int(sys.argv[1]), int(sys.argv[2]), sys.argv[3]; X, Y, Z = n, n, int(n * 1.3) // 8 * 8; k = n / 160; SUB = 1.4 if n > 100 else 1.0; g_ = k / .45 / SUB ** 2; h_ = k / .45 / SUB   # tuned at n = 72; finer grids take more, shorter steps
z, y, x = torch.meshgrid(*(torch.arange(q, dtype=torch.float32) for q in (Z, Y, X)), indexing="ij"); G = torch.stack((x, y, z)); S = torch.tensor([X, Y, Z], dtype=torch.float32).view(3, 1, 1, 1)
kz, ky, kx = torch.meshgrid(torch.fft.fftfreq(Z), torch.fft.fftfreq(Y), torch.fft.rfftfreq(X), indexing="ij"); K = 2 * np.pi * torch.stack((kx, ky, kz)); K2 = (K ** 2).sum(0); K2[0, 0, 0] = 1
def samp(f, p): return Fn.grid_sample(f[None], ((p + .5) / S * 2 - 1).permute(1, 2, 3, 0)[None], align_corners=False, padding_mode="zeros", mode="bilinear")[0]
def adv(f, u, dt, mac=True):
    a = samp(f, G - dt * u)
    if not mac: return a
    b = samp(a, G + dt * u); c = a + .5 * (f - b); lo = -Fn.max_pool3d(-f[None], 3, 1, 1)[0]; hi = Fn.max_pool3d(f[None], 3, 1, 1)[0]
    return torch.minimum(torch.maximum(c, samp(lo, G - dt * u)), samp(hi, G - dt * u))
def project(u, div):
    U = torch.fft.rfftn(u, dim=(1, 2, 3)); d = (1j * K * U).sum(0) - torch.fft.rfftn(div); return torch.fft.irfftn(U + 1j * K * d / K2, s=(Z, Y, X), dim=(1, 2, 3))
def curl(u): g = lambda f, d: (torch.roll(f, -1, d) - torch.roll(f, 1, d)) / 2; return torch.stack((g(u[2], 1) - g(u[1], 0), g(u[0], 0) - g(u[2], 2), g(u[1], 2) - g(u[0], 1)))
def noise(sc):
    q = torch.randn(3, max(2, int(Z / sc)), max(2, int(Y / sc)), max(2, int(X / sc))); return curl(Fn.interpolate(q[None], (Z, Y, X), mode="trilinear")[0]) * sc
u = torch.zeros(3, Z, Y, X); s = torch.zeros(3, Z, Y, X)      # s: heat, fuel, smoke
wall = torch.clamp(torch.minimum(torch.minimum(x, X - 1 - x), torch.minimum(y, Y - 1 - y)) / (9 * k), 0, 1) * torch.clamp((Z - 1 - z) / (9 * k), 0, 1); cx, cy = X / 2, Y / 2; dt = 1.0; t0 = time.time()
for i in range(int(steps * SUB)):
    a = i / SUB / 80; j = i / SUB / .45; q = Fn.interpolate(torch.randn(1, 1, Z // 8, Y // 8, X // 8), (Z, Y, X), mode="trilinear")[0, 0]
    r = torch.minimum(*[torch.sqrt((x - cx - k * (A * np.sin(j * w1 + p))) ** 2 + (y - cy - k * (A * np.cos(j * w2 + p))) ** 2 + ((z - 9 * k) * 1.1) ** 2) / k / R0 for A, w1, w2, p, R0 in ((9, .37, .23, 0, 1), (12, .19, .41, 2.6, .8))]) + q * 5
    on = 1.0 if a < .34 else max(0, .45 - (a - .34) * .8); m = torch.clamp((15 - r) / 4, 0, 1) * on
    s[1] = torch.maximum(s[1], m * 1.2); s[0] = torch.maximum(s[0], m); s[2] = torch.maximum(s[2], m * .3); P = [np.sin(j * .31), np.cos(j * .43)]; u[2] += m * (1.5 + .9 * P[0]) * .55 * g_ * (a < .34) + m * .25 * g_; u[0] += m * .55 * g_ * P[1]; u[1] += m * .4 * g_ * P[0]
    burn = torch.minimum(s[1], .055 / SUB * torch.clamp(s[0] * 2, 0, 1)); s[1] -= burn; s[0] = s[0] + burn * 1.5; s[2] += burn * .8
    u[2] += dt * g_ * (.075 * s[0] - .012 * s[2]); u += h_ / SUB ** .5 * (noise(22 * k) * .10 + noise(11 * k) * .10 + noise(5 * k) * .07) * torch.clamp(s[0] + .4 * s[2], 0, 1)
    w = curl(u); wl = w.norm(dim=0); g = torch.stack([(torch.roll(wl, -1, d) - torch.roll(wl, 1, d)) / 2 for d in (2, 1, 0)]); g = g / (g.norm(dim=0) + 1e-4); u += .32 / SUB * torch.cross(g, w, dim=0)
    u[2] = torch.where(z < 3 * k, torch.clamp(u[2], min=0), u[2]); u = project(u * wall, 1.05 * burn); u = torch.clamp(u, -7 * k, 7 * k)
    s = adv(s, u, dt); u = adv(u, u, dt, False); s[0] = torch.clamp(s[0] - (.0035 + .021 * s[0] ** 2) / SUB, 0); s[2] *= .999; s *= wall
    if i % 10 == 0: print(i, round(time.time() - t0, 1), "top", int((s[2].amax((1, 2)) > .1).nonzero().max()), "/", Z, "wide", int((s[2].amax((0, 1)) > .1).sum()), "u", round(float(u.abs().max()), 1), "T", round(float(s[0].max()), 2), flush=True)
    if (i + 1) in [int(80 * SUB * f) for f in (.4, .5, .6, .7)]: np.savez_compressed(out.replace(".npz", f"_{i + 1}.npz"), heat=s[0].numpy().astype(np.float16), smoke=s[2].numpy().astype(np.float16))
