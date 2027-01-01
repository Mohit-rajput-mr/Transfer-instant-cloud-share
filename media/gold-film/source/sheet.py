import sys,glob
from PIL import Image
f=sorted(glob.glob(f'build/{sys.argv[1]}/*.png')); c=int(sys.argv[2]); I=[Image.open(x).convert('RGB') for x in f]; w=int(sys.argv[3]) if len(sys.argv)>3 else I[0].width; h=w*16//9; r=-(-len(I)//c); S=Image.new('RGB',(c*w,r*h))
for i,x in enumerate(I): S.paste(x.resize((w,h)),(i%c*w,i//c*h))
S.save(f'build/{sys.argv[1]}.jpg',quality=90)
