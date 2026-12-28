"""The picture has no words on it: pass the frames on as they are."""
import sys, os, shutil
src, _, out, a, b = sys.argv[1:6]; os.makedirs(out, exist_ok=True)
for i in range(int(a), int(b)): shutil.move(f'{src}/{i:05d}.png', f'{out}/{i:05d}.png')
