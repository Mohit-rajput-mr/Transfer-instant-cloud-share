# Runs state(t) over the whole film (every 0.37 s) and reports any exception: catches broken timings / missing lines
# before you spend hours of cloud render. Usage, inside a film's source/:  /tmp/bv/bin/python <film>.py probe kit/blender_sweep.py
# (a probe runs inside the film script after build(), so DUR, state() etc. are in scope)
import traceback
errs = 0; t = 0.0
while t < DUR:
    try: state(t)
    except Exception as e:
        errs += 1; print("ERR at", round(t, 2), repr(e)); traceback.print_exc()
        if errs > 3: break
    t += 0.37
print("DONE states, errs", errs)
