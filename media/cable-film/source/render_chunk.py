# python render_chunk.py A B fps out.mp4 → frames A..B-1
import sys,subprocess
A,B,fps,o=int(sys.argv[1]),int(sys.argv[2]),int(sys.argv[3]),sys.argv[4]; SS=float(sys.argv[5]) if len(sys.argv)>5 else 1.5
from hud import full
p=subprocess.Popen(['ffmpeg','-v','error','-y','-f','rawvideo','-pix_fmt','rgb24','-s','1080x1920','-r',str(fps),'-i','-','-c:v','libx264','-crf','12','-preset','medium','-pix_fmt','yuv420p',o],stdin=subprocess.PIPE)
for i in range(A,B): p.stdin.write(full(i/fps,SS).tobytes()); print(i,flush=True) if i%20==0 else None
p.stdin.close(); sys.exit(p.wait())
