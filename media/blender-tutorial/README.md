# Blender tutorial clips (screen recordings of real Blender)

Real Blender 4.0 (apt `blender`) on a virtual screen (Xvfb :99), driven like a person by `xdotool`
(curved, eased mouse paths, clicks, shortcuts, typing). Every move/click/key is logged with wall-clock time.
`comp.py` turns the raw take into a tutorial clip: smooth auto-zoom, a crisp cursor with click rings,
keystroke chips, step titles; `skip0/skip1` marks cut waits (shader compile), `fast0/fast1` speed up slow playback.

    apt-get install -y blender xvfb xdotool dmz-cursor-theme
    Xvfb :99 -screen 0 1920x1080x24 &
    bash start.sh            # factory Blender, UI scale 1.1, splash closed
    python3 clip1.py         # → c1.mkv + c1.json
    python3 comp.py c1.mkv c1.json c1_out.mp4        # landscape;  add "p" for a 9:16 phone version

Menu coordinates are for 1920×1080, UI scale 1.1, factory layout. Never show the splash screen (its artwork is not ours).
Present these as "how to build it in Blender" tutorials; the films themselves are made in three.js unless built in Blender.
Samples (2026-12-16): hollow pipe (Solidify), growth keyframes, copper material + Material Preview.
