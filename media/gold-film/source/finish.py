# clean frames + text + sound → film. Streams, so no PNGs on disk.   finish.py <frames.mp4> <json dir> <out.mp4> [first frame] [crf]
import sys,json,subprocess,os
from multiprocessing import Pool
from PIL import Image
import imageio_ffmpeg,comp
W,H,F=1080,1920,30; X=imageio_ffmpeg.get_ffmpeg_exe()
def one(a): i,b,d=a; return comp.draw(Image.frombytes('RGB',(W,H),b),json.load(open(f'{d}/{i:05d}.json'))).tobytes()
def patches():      # FIX=<dir with seg-<first frame>.mp4>: these frames replace the ones in frames.mp4
    R={}; D=os.environ.get('FIX')
    for f in sorted(os.listdir(D)) if D else []:
        if f.startswith('seg-') and f.endswith('.mp4'):
            b=subprocess.run([X,'-v','error','-i',f'{D}/{f}','-fps_mode','passthrough','-f','rawvideo','-pix_fmt','rgb24','-'],stdout=subprocess.PIPE).stdout; n=W*H*3
            for k in range(len(b)//n): R[int(f[4:9])+k]=b[k*n:(k+1)*n]
    print('patched frames',len(R)); return R
def read(src,d,a0):
    R=patches()
    p=subprocess.Popen([X,'-v','error','-i',src,'-fps_mode','passthrough','-f','rawvideo','-pix_fmt','rgb24','-'],stdout=subprocess.PIPE); i=a0
    new=os.environ.get('NEW'); segs=sorted(f for f in os.listdir(new) if f.startswith('seg-') and f.endswith('.mp4')) if new else []; cut=int(segs[0][4:9]) if segs else 10**9      # NEW=<dir>: from its first segment on, the film is these segments
    while i<cut and len(b:=p.stdout.read(W*H*3))==W*H*3: yield i,R.get(i,b),d; i+=1
    p.kill()
    for f in segs:
        assert int(f[4:9])==i,(f,i); p=subprocess.Popen([X,'-v','error','-i',f'{new}/{f}','-fps_mode','passthrough','-f','rawvideo','-pix_fmt','rgb24','-'],stdout=subprocess.PIPE)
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
