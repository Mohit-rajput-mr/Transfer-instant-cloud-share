# clean frames + text + sound → film. Streams, so no PNGs on disk.   finish.py <frames.mp4> <json dir> <out.mp4> [first frame] [crf]
import sys,json,subprocess,os
from multiprocessing import Pool
from PIL import Image
import imageio_ffmpeg,comp
W,H,F=1080,1920,30; X=imageio_ffmpeg.get_ffmpeg_exe()
def one(a): i,b,d=a; return comp.draw(Image.frombytes('RGB',(W,H),b),json.load(open(f'{d}/{i:05d}.json'))).tobytes()
def read(src,d,a0):
    p=subprocess.Popen([X,'-v','error','-i',src,'-f','rawvideo','-pix_fmt','rgb24','-'],stdout=subprocess.PIPE); i=a0
    while len(b:=p.stdout.read(W*H*3))==W*H*3: yield i,b,d; i+=1
if __name__=='__main__':
    src,d,out=sys.argv[1:4]; a0=int((sys.argv+['0']*5)[4]); crf=(sys.argv+['']*6)[5] or '16'
    p=subprocess.Popen([X,'-y','-v','error','-f','rawvideo','-pix_fmt','rgb24','-s',f'{W}x{H}','-r',str(F),'-i','-','-ss',str(a0/F),'-i','score.wav','-map','0:v','-map','1:a','-vf','scale=out_color_matrix=bt709:out_range=tv','-c:v','libx264','-preset','slow','-crf',crf,'-pix_fmt','yuv420p','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-c:a','aac','-b:a','256k','-shortest','-movflags','+faststart',out],stdin=subprocess.PIPE); n=0
    import itertools
    with Pool(4) as P:
        it=read(src,d,a0)
        while c:=list(itertools.islice(it,16)):
            for b in P.map(one,c): p.stdin.write(b); n+=1
    p.stdin.close(); assert p.wait()==0; assert n==len([f for f in os.listdir(d) if f.endswith('.json')]),n; print(n,'frames',os.path.getsize(out)//1000,'kB')
