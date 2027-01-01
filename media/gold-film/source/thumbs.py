# three portrait thumbnails from clean film frames.   thumbs.py <frame png 1> <2> <3>
import sys
from PIL import Image,ImageDraw,ImageFilter,ImageEnhance
import comp
Y=comp.Y
def go(src,out,rows,crop=None,cross=None):
    im=Image.open(src).convert('RGB')
    if crop: im=im.crop(crop)
    im=im.resize((1080,1920),Image.LANCZOS); im=ImageEnhance.Contrast(ImageEnhance.Color(im).enhance(1.15)).enhance(1.06); A=Image.new('RGBA',im.size,(0,0,0,0)); d=ImageDraw.Draw(A)
    for y,t,s,c in rows:
        f=comp.font(s,900)
        while f.getlength(t)>1000: s-=3; f=comp.font(s,900)
        d.text((540,y),t,font=f,fill=c+(255,),anchor='mm',stroke_width=13,stroke_fill=(0,0,0,255))
    if cross: x,y,r=cross; [d.line((x-r,y-r*q,x+r,y+r*q),fill=(228,26,26,255),width=54) for q in (1,-1)]
    sh=A.split()[3].filter(ImageFilter.GaussianBlur(22)).point(lambda v:int(v*.7)); im=im.convert('RGBA'); im.paste((0,0,0),(0,0),sh); Image.alpha_composite(im,A).convert('RGB').save(out,quality=93)
if __name__=='__main__':
    a,b,c=sys.argv[1:4]; W=(255,255,255)
    go(a,'../thumbnails/thumb-1.jpg',[(190,'ALL THE GOLD',150,W),(345,'IN THE WORLD',150,Y)]); go(b,'../thumbnails/thumb-2.jpg',[(210,'ALL THE GOLD',150,W),(375,'THIS BIG?',190,Y)]); go(c,'../thumbnails/thumb-3.jpg',[(190,'ALL THE GOLD =',140,W),(350,'$25 TRILLION',170,Y)])
