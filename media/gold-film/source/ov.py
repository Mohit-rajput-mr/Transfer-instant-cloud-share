import sys,glob,json,os
from PIL import Image
import comp
d='build/'+sys.argv[1]; os.makedirs(d+'c',exist_ok=True); [os.remove(f) for f in glob.glob(d+'c/*')]
for f in sorted(glob.glob(d+'/*.png')): comp.draw(Image.open(f).convert('RGB'),json.load(open(f[:-4]+'.json'))).save(d+'c/'+os.path.basename(f))
