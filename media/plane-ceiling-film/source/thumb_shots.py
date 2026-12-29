# Pictures made for the thumbnails (not cut from the film). A job for `fly.py serve <dir>`: copy it there as thumbs.job -> build/tl_*.png
def shot(n, fn, rs=1.0, smp=24):
    state(3.0); OV.clear(); reset_state(); W_["dof"] = None; W_["cam"].data.dof.use_dof = False; NOW["s0"] = 0.0; fn(); render_to(f"{OUT}/tl_{n}.png", rs, smp); log.write(n + "\n"); log.flush()
def climb(): stage("B787", "LINE"); sk("dusk", 118, 3.0); b787(3.0, 17, roll=-6); line_at(17.5); look((46, -30, -7), (6, 0, 6.5), 44)
def corner(): stage("B787", "WALL"); sk("dusk", 60, 3.0); b787(3.0, 9, roll=5); walls(3.0, 1.0, 214, 1.0, 1, 1); look((-50, -5, 15), (12, 0, 9), 46)
def scale(): stage("B787", "TRAIL"); sk("day", 150, 3.0); b787(3.0, 9, trail=.95); look((40, -48, -3), (-6, 0, 4), 40)
for n, f in (("climb", climb), ("corner", corner), ("scale", scale)): shot(n, f)
