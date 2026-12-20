# yt-v4: built from frames of the 6:25 landscape render (release render-ai-chip-film-50228508292); frames are pulled with ffmpeg into /tmp/aif first.
import math
from PIL import Image, ImageDraw, ImageEnhance, ImageFont, ImageFilter
F=lambda px: ImageFont.truetype("fonts/archivo_800.ttf",px)
YEL,WHT,CYA,GRN=(255,211,77),(255,255,255),(94,200,255),(150,235,120)
def pop(im,b=1.08,c=1.18,s=1.15): return ImageEnhance.Color(ImageEnhance.Contrast(ImageEnhance.Brightness(im).enhance(b)).enhance(c)).enhance(s)
def fr(n): return Image.open(f"/tmp/aif/{n}.png").convert("RGB").resize((1920,1080),Image.LANCZOS)  # 1440x810 -> 1920x1080 (x4/3)
def sq(n,cx,cy,s): im=fr(n); return pop(im.crop((cx-s//2,cy-s//2,cx+s//2,cy+s//2)))
def text(d,t,x,y,px,col,anchor="la",sw=14):
    d.text((x,y),t,font=F(px),fill=col,stroke_width=sw,stroke_fill=(0,0,0),anchor=anchor)
def bubble(im,d,src,c,r,col):
    b=src.resize((2*r,2*r),Image.LANCZOS); m=Image.new("L",(2*r,2*r),0); ImageDraw.Draw(m).ellipse([0,0,2*r-1,2*r-1],fill=255)
    im.paste(b,(c[0]-r,c[1]-r),m)
    d.ellipse([c[0]-r-8,c[1]-r-8,c[0]+r+8,c[1]+r+8],outline=(0,0,0),width=20); d.ellipse([c[0]-r,c[1]-r,c[0]+r,c[1]+r],outline=col,width=12)
def arrow(d,a,b,col=YEL,w=22):
    ang=math.atan2(b[1]-a[1],b[0]-a[0]); hl=w*2.4; e=(b[0]-math.cos(ang)*hl*.8,b[1]-math.sin(ang)*hl*.8)
    head=[b,(b[0]-hl*math.cos(ang-.5),b[1]-hl*math.sin(ang-.5)),(b[0]-hl*math.cos(ang+.5),b[1]-hl*math.sin(ang+.5))]
    d.line([a,e],fill=(0,0,0),width=w+14); d.polygon(head,fill=(0,0,0),outline=(0,0,0),width=12); d.line([a,e],fill=col,width=w); d.polygon(head,fill=col)
im=Image.new("RGB",(1920,1080),(4,6,12))
# glow
g=Image.new("L",(1920,1080),0); ImageDraw.Draw(g).ellipse([700,-200,2100,700],fill=90); g=g.filter(ImageFilter.GaussianBlur(220))
im.paste(Image.new("RGB",im.size,(20,60,140)),(0,0),g)
# neural network (the AI "brain") top right, captions cropped away
nn=pop(fr("f_4_06").crop((160,215,1230,885)),1.15,1.25,1.2)   # 1070x670
nn=nn.resize((1180,739),Image.LANCZOS); m=Image.new("L",nn.size,0); ImageDraw.Draw(m).rectangle([60,40,1120,560],fill=255); m=m.filter(ImageFilter.GaussianBlur(50))
im.paste(nn,(760,-40),m)
d=ImageDraw.Draw(im)
text(d,"HOW AI",56,40,170,WHT); text(d,"THINKS",56,215,200,YEL); text(d,"INSIDE A TINY CHIP",60,440,76,CYA,sw=12)
text(d,"AI BRAIN = MATH",1360,470,64,GRN,anchor="ma",sw=12)
# the chain: question -> chip -> switches -> on/off
cs=[(205,770),(690,770),(1175,770),(1660,770)]; r=165
bubble(im,d,sq("f_5_31",880,560,560),cs[0],r,WHT)
bubble(im,d,sq("f_4_38",960,560,520),cs[1],r,CYA)
bubble(im,d,sq("f_4_47",960,540,620),cs[2],r,YEL)
bubble(im,d,sq("f_1_06",1150,520,600),cs[3],r,YEL)
for a,b in zip(cs,cs[1:]): arrow(d,(a[0]+r+18,a[1]),(b[0]-r-14,b[1]))
for (x,y),t,c in zip(cs,["QUESTION","AI CHIP","SWITCHES","ON / OFF"],[WHT,CYA,YEL,YEL]): text(d,t,x,y+r+22,64,c,anchor="ma",sw=12)
im.save("/tmp/aif/yt-new.jpg",quality=92)
