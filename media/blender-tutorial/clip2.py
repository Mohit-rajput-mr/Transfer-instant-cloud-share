# clip 2: keyframe the pipe growing (scale at frame 1, longer at frame 60), play it
import sys; sys.path.insert(0, __import__("os").path.dirname(__file__))
from drv import *
X("mousemove", 1000, 600); POS[:] = [1000, 600]
rec_start("c2.mkv"); wait(0.6)
mark("step", text="1 · Frame 1: keyframe the scale")
move(900, 420); wait(0.3); press("I  (insert keyframe)", "i"); wait(0.5); move(720, 466, 0.35); wait(0.3); click(); wait(0.7)
mark("step", text="2 · Jump to frame 60"); mark("zoom", z=1.8, cx=420, cy=900)
move(407, 1021); wait(0.3); click(); wait(0.9)
mark("zoom", z=1.0, cx=960, cy=540)
mark("step", text="3 · Make it longer, keyframe again")
move(950, 430); wait(0.2); press("S", "s"); press("X", "x"); typ("1.25", label="S  X  1.25"); press("Enter", "Return"); wait(0.6)
press("I  (insert keyframe)", "i"); wait(0.5); move(770, 476, 0.35); wait(0.3); click(); wait(0.7)
mark("step", text="4 · Play it")
press("Shift + ←  (start)", "shift+Left"); wait(0.4); press("Space  (play)", "space"); mark("fast0", k=3.5); wait(9.0); mark("fast1"); press("Space  (stop)", "space"); wait(0.8)
rec_stop("c2.json")
