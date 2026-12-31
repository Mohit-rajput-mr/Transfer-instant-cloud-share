# 3 portrait thumbnails: clean frames (no clock) + big words
from hud import *
os.makedirs(D+'/../thumbnails',exist_ok=True)
def big(im,rows):
    L=Image.new('RGBA',(1080,1920),(0,0,0,0)); d=ImageDraw.Draw(L)
    for y,s,sz,c in rows:
        f=font(sz,900,112)
        while f.getlength(s)>980: sz-=4; f=font(sz,900,112)
        d.text((540,y+8),s,font=f,fill=(0,0,0,210),anchor='ms',stroke_width=16,stroke_fill=(0,0,0,150)); d.text((540,y),s,font=f,fill=c+(255,),anchor='ms',stroke_width=5,stroke_fill=(0,0,0,220))
    return Image.alpha_composite(Image.fromarray(im).convert('RGBA'),L).convert('RGB')
def clean(t,g=1.2): f=np.minimum(frame(t,1620,2880),14.); f=cv2.resize(f/(1+f.max(2,keepdims=True)*.35),(1080,1920),interpolation=cv2.INTER_AREA); return grade(f/np.maximum(1-f.max(2,keepdims=True)*.35,.02)*g,t)
Y=(255,200,60)
for i,(t,r) in enumerate([(52.5,[(330,'EVERY ROAD',150,WH),(480,'IN AMERICA',150,WH),(1400,'36.8',330,Y),(1540,'SECONDS',150,Y)]),(1.35,[(300,'LIGHT SPEED',150,WH),(450,'ON REAL STREETS',150,Y)]),(33.2,[(300,'HOW FAST',170,WH),(480,'IS LIGHT?',190,Y)])]): big(clean(t),r).save(f'{D}/../thumbnails/thumb-v{i+1}.jpg',quality=92)
