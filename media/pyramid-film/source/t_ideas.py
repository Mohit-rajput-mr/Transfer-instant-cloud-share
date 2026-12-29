# Test stills of the ending's sets alone:  t_ideas.py OUT name[,name] [res%] [samples]
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from core import *
import ideas; from ideas import *
from core import STN
STN += ["TRE", "COF", "HALL", "RAMP"]; out, names, rs, smp = sys.argv[1], sys.argv[2].split(","), int(sys.argv[3]), int(sys.argv[4]); reset_core(); make_camera(); sc = bpy.context.scene; sc.view_settings.look = "AgX - Medium High Contrast"
build_treasure(coll("TRE")); build_ramp(coll("RAMP"))
if "cof" in str(names): build_coffer(coll("COF"))
if "hall" in str(names): build_hall(coll("HALL"))
def shot(n):
    world(0, 0, 1, 0.0, cam_mix=0.0); X = sc.view_settings; X.exposure = 0.3
    if n == "tr1": show_only("TRE"); H["tkey"].data.energy = 130; H["tcam"].location = (0.5, 0.6, 1.9); H["tcam"].data.energy = 30; look(V((0.15, 0.1, 1.62)), V((0, 5.6, 0.75)), 48)
    if n == "tr2": show_only("TRE"); H["ttop"].data.energy = 60; H["tkey"].data.energy = 130; H["tcam"].location = (-0.9, 2.6, 1.6); H["tcam"].data.energy = 14; look(V((-0.75, 2.7, 1.25)), V((0.05, 4.9, 0.65)), 46)
    if n == "tr3": show_only("TRE"); H["tkey"].data.energy = 90; H["tcam"].location = (0.4, 3.0, 1.5); H["tcam"].data.energy = 14; look(V((0.55, 2.9, 1.30)), V((1.75, 4.6, 0.75)), 44)
    if n == "cof1": show_only("COF"); H["kkey"].data.energy = 140; look(V((-1.7, 4.6, 1.65)), V((0.75, 8.2, 0.55)), 44)
    if n == "hall1": show_only("HALL"); H["hkey"].location.y = 6; H["hkey"].data.energy = 90; H["hk2"].data.energy = 160; look_up(V((0, 0.8, 1.7)), V((0, 9, 3.4)), 54, RUP)
    if n == "ra1": show_only("RAMP"); ramp_mode(True); sled_at(6.5); H["rkey"].data.energy = 60; look_up(V((-0.95, 1.6, 1.25)), V((0.15, 7.0, 0.95)), 50, RUP)
    if n == "ra2": show_only("RAMP"); ramp_mode(True); sled_at(6.5); H["rkey"].data.energy = 45; H["rkey"].location = (0.3, 12.8, 2.5); H["rkey"].rotation_euler = (V((0, 7.5, 0.8)) - H["rkey"].location).to_track_quat("-Z", "Y").to_euler(); look_up(V((0.95, 13.4, 1.5)), V((-0.05, 7.5, 0.8)), 50, RUP)
    if n == "ra3": show_only("RAMP"); ramp_mode(False); H["rcam"].location = (0.06, 4.9, 0.62); H["rcam"].data.energy = 40; look_up(V((0, 4.8, 0.55)), V((0, 10, 0.75)), 64, RUP)
for n in names: import time; t = time.time(); shot(n); render_to(f"{out}/{n}.png", rs / 100, smp); print(n, round(time.time() - t, 1), flush=True)
