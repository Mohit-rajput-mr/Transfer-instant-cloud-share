# clip 3: a metal material, a colour from the wheel + hex, then Material Preview and play
import sys; sys.path.insert(0, __import__("os").path.dirname(__file__))
from drv import *
X("mousemove", 1000, 600); POS[:] = [1000, 600]
rec_start("c3.mkv"); wait(0.6)
mark("step", text="1 · Material tab → New"); mark("zoom", z=1.6, cx=1680, cy=640)
move(1605, 853); wait(0.25); click(); wait(0.5); move(1797, 545); wait(0.25); click(); wait(0.9)
mark("step", text="2 · Pick the colour")
move(1818, 724); wait(0.25); click(); wait(0.6); move(1700, 540, 0.4); wait(0.25); click(); wait(0.4)
move(1827, 587); wait(0.2); click(); wait(0.4); move(1736, 622); wait(0.2); click(n=2); wait(0.2); press("Ctrl + A", "ctrl+a"); typ("D9822B", label="Hex  D9822B"); press("Enter", "Return"); wait(0.4)
move(1500, 760, 0.4); wait(0.5)
mark("step", text="3 · Make it metal")
move(1818, 752); wait(0.2); click(n=2); wait(0.2); press("Ctrl + A", "ctrl+a"); typ("1", label="Metallic  1"); press("Enter", "Return"); wait(0.3)
move(1818, 780); wait(0.2); click(n=2); wait(0.2); press("Ctrl + A", "ctrl+a"); typ("0.3", label="Roughness  0.3"); press("Enter", "Return"); wait(0.6)
mark("zoom", z=1.0, cx=960, cy=540)
mark("step", text="4 · Material Preview")
move(1520, 44); wait(0.3); click(); mark("skip0"); wait(2.0)
for _ in range(40):
    import subprocess; time.sleep(0.5)
mark("skip1"); wait(0.8)
mark("step", text="5 · Play the growth")
move(950, 600); wait(0.2); press("Shift + ←  (start)", "shift+Left"); wait(0.3); press("Space  (play)", "space"); mark("fast0", k=4.0); wait(12.0); mark("fast1"); press("Space  (stop)", "space"); wait(1.0)
rec_stop("c3.json")
