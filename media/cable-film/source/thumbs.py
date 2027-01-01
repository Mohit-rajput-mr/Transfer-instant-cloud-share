# 3 portrait thumbnails: clean frames (no clock) + big words
import seabed,earth
from hud import *
O=os.path.join(D,'thumbnails'); os.makedirs(O,exist_ok=True); Y=(255,200,60)
def big(im,rows):
    L=Image.new('RGBA',(1080,1920),(0,0,0,0)); d=ImageDraw.Draw(L)
    for y,s,sz,c in rows:
        f=font(sz,900,112)
        while f.getlength(s)>980: sz-=4; f=font(sz,900,112)
        d.text((540,y+8),s,font=f,fill=(0,0,0,210),anchor='ms',stroke_width=16,stroke_fill=(0,0,0,150)); d.text((540,y),s,font=f,fill=c+(255,),anchor='ms',stroke_width=5,stroke_fill=(0,0,0,220))
    return Image.alpha_composite(Image.fromarray(im).convert('RGBA'),L).convert('RGB')
def sm(o): return cv2.resize(o,(1080,1920),interpolation=cv2.INTER_AREA)
# the globe bigger than in the film, Atlantic side, every cable lit
a0,l0,s0=earth.alt,earth.look,earth.SH
earth.alt=lambda t:3.05e7; earth.look=lambda t:(24,-42); earth.SH=lambda t:-.02; g1=sm(earth.tone(earth.frame(43,1620,2880)*1.15))
earth.look=lambda t:(12,118); earth.SH=lambda t:.0; earth.alt=lambda t:3.05e7; g3=sm(earth.tone(earth.frame(43,1620,2880)*1.15))
def near(t):      # the cable big across the picture, every layer in view
    az,el,d=math.radians(-118),math.radians(24),15.; v=NP([math.cos(el)*math.cos(az),math.cos(el)*math.sin(az),math.sin(el)]); T=NP([11.2,seabed.cyz(11.)[0],1.5]); r=earth.unit(np.cross(-v,[0,0,1.])); u=np.cross(r,-v); c,q=math.cos(-.42),math.sin(-.42); return T+d*v,-v,r*c+u*q,u*c-r*q
seabed.cam=near; seabed.cut=lambda t:NP([4.9,3.9,3.0,2.2,1.3]); seabed.lx=lambda t:10.1
g2=sm(seabed.tone(seabed.frame(2.2,1350,2400)*1.15))
for i,(im,r) in enumerate([(g1,[(270,'EVERY INTERNET CABLE',150,WH),(410,'UNDER THE OCEAN',150,WH),(1690,'8 SECONDS',240,Y)]),(g2,[(330,'THE INTERNET',150,WH),(480,'IS IN HERE',170,Y),(1600,'LIGHT SPEED',170,WH)]),(g3,[(300,'HOW FAST IS',150,WH),(450,'THE INTERNET?',170,Y)])]): big(im,r).save(f'{O}/thumb-v{i+1}.jpg',quality=92)
I=[cv2.resize(cv2.imread(f'{O}/thumb-v{i}.jpg'),(540,960),interpolation=cv2.INTER_AREA) for i in (1,2,3)]; cv2.imwrite(D+'/st.jpg',np.hstack(I))
