# Clean pictures for the thumbnails. Job for `chern.py serve <dir>`: a job file sets WANT, RS, SMP and runs this file -> build/tm_*.png
def shot(n, fn):
    t = KT("e_name") + 1.5; reset_state(); OV.clear(); W_["dof"] = None; W_["cam"].data.dof.use_dof = False; NOW["t"], NOW["s0"] = t, KT("e_name"); fn(t); flush(); render_to(f"{OUT}/tm_{n}.png", RS, SMP); log.write(n + "\n"); log.flush()
def foot(t):      # the man and the Foot, face to face
    pose(Q["a"], "m_idle_neutral_01", t, loc=(-2.0, -1.75, 0), rz=80); room(t, "RP", "RDUST", torch=((-1.75, -1.85, 1.35), FOOT), e=1500, ang=52, fill=70, rim=260, exp=.75); dust_at(t); look((2.0, -3.1, 1.15), (-.55, -.75, 1.0), 50)
def under(t):     # the reactor cut open, the room at the bottom burning
    cutset(t, "CUT1", "CUT2", key=1.3, night=.1); water(.1); CT["glow"][0].data.energy = 900; EXP(.8); MAP(t, [(t - 1, 0, 23, 58), (t + 1, 0, 23, 58)])
def mask(t):      # a mask in the dark, the Foot behind
    pose(Q["a"], "m_idle_neutral_01", t, loc=(-1.45, -2.0, 0), rz=22); room(t, "RP", "RDUST", torch=((2.0, -3.0, 1.9), (0, -.3, .9)), e=1300, ang=56, fill=80, rim=240, exp=.7); RM["pop"].data.energy = 24; dust_at(t); look((-.75, -3.2, 1.5), (-.9, -1.2, 1.35), 50)
def close(t): room(t, "RDUST", torch=((-2.0, -2.9, 2.0), (0, -.2, .8)), e=1700, fill=60, rim=170, ang=52, exp=.6); dust_at(t); look((-.2, -3.0, 1.0), (-.75, 0, 1.0), 56)
for n in WANT: shot(n, locals().get(n) or globals()[n])
