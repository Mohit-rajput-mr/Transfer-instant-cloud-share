import sys,os,subprocess,numpy as np,math
from concurrent.futures import ThreadPoolExecutor
D=os.path.dirname(os.path.abspath(__file__)); os.makedirs(D+'/dem',exist_ok=True)
def t(lon,lat,z): n=2**z; return int((lon+180)/360*n),int((1-math.asinh(math.tan(math.radians(lat)))/math.pi)/2*n)
J=[]
for z,(w,s,e,n) in {7:(-179.9,14,-50,72),10:(-126,34.5,-117,41.5),13:(-123.3,37.2,-121.6,38.5),15:(-122.53,37.70,-122.35,37.84)}.items():
    a,b=t(w,n,z); c,d=t(e,s,z); J+= [(z,x,y) for x in range(a,c+1) for y in range(b,d+1)]
print(len(J)); cfg=[]
for z,x,y in J:
    o=f'{D}/dem/{z}_{x}_{y}.png'
    if not os.path.exists(o): cfg.append(f'url="https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png"\noutput="{o}"')
open(D+'/dem.cfg','w').write('\n'.join(cfg)); subprocess.run(['curl','-sS','-f','--parallel','--parallel-max','24','--retry','3','-K',D+'/dem.cfg'])
