# Contact sheet of a finished MP4 (read EVERY frame before you send):  python3 tools/contact_sheet.py film.mp4 sheet.jpg [fps=1]
import subprocess, sys, tempfile, glob, os
from PIL import Image, ImageDraw
src, out = sys.argv[1], sys.argv[2]; fps = float(sys.argv[3]) if len(sys.argv) > 3 else 1
d = tempfile.mkdtemp(); subprocess.run(["ffmpeg", "-v", "error", "-i", src, "-vf", f"fps={fps},scale=180:-1", f"{d}/%05d.png"], check=True)
fs = sorted(glob.glob(f"{d}/*.png")); ims = [Image.open(f) for f in fs]; w, h = ims[0].size; cols = 12; rows = (len(ims) + cols - 1) // cols
S = Image.new("RGB", (cols * w, rows * h))
for i, im in enumerate(ims): ImageDraw.Draw(im).text((4, 4), f"{i / fps:.0f}s", fill="yellow"); S.paste(im, ((i % cols) * w, (i // cols) * h))
S.save(out, quality=85); print(out, len(ims), "frames")
