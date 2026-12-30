# Pictures for thumbnails 4-8 (second set). Jobs for `fly.py serve <dir>`: a job file sets WANT, RS, SMP and runs this file -> build/tm_*.png
def shot(n, fn):
    state(3.0); OV.clear(); reset_state(); W_["dof"] = None; W_["cam"].data.dof.use_dof = False; NOW["s0"] = 0.0; fn(); render_to(f"{OUT}/tm_{n}.png", RS, SMP); log.write(n + "\n"); log.flush()
def fall(): stage("RJ"); night(3.0, 100); EXP(1.0); jetnight(3.0, .6); rjet_at(3.0, -34, 30); look((23, -21, 7), (-5.6, -6.2, .3), 50)
def mask(): inside(3.0, s=.9); masks(3.0, 1.0); face((1.9, -.7, 1.6), YOU, 9); turn_head(CB["who"][0][0], (1.34, -.95, 1.26), 1.0, 80); look((1.40, -1.0, 1.24), tuple(YOU + V((0, .13, .0))), 44)
def pinch(): stage("B787", "WALL"); sk("dusk", 60, 3.0); b787(3.0, 5, roll=5); walls(3.0, 1.0, 212, 1.0, 1, 1); look((50, 0, 2), (0, 0, 5.5), 46)
def good(): stage("B787"); sk("day", 150, 3.0); b787(3.0, 5); look((52, -19, 3), (0, 0, 1.5), 50)
def bad(): stage("B787"); sk("dusk", 60, 3.0, s=.8); b787(3.0, -34, roll=38); look((74, -15, 23), (0, 0, 8.5), 54)
def beast(): stage("B787"); sk("gold", 60, 3.0); b787(3.0, 8); look((35, -18, -3), (9, -4, 4.2), 58)
for n in WANT: shot(n, globals().get(n) or locals()[n])
