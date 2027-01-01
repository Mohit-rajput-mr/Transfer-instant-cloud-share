# render.json: chunks of equal work, never across a scene change.   plan.py <chunks> <spp> <tag>   (cost: build/cost.txt → seconds per frame here)
import json,re,sys
n,spp,tag=int(sys.argv[1]),int(sys.argv[2]),sys.argv[3]; K=json.load(open('times.json')); J=json.load(open('vo/lines.json')); F=30; N=round(J['duration']*F); P=[]
for l in open('build/cost.txt'):
    m=re.match(r'STILL ([\d.]+) (\w+) ([\d.]+)',l)
    if m: P.append((float(m[1]),m[2],float(m[3])))
C=K['cuts']; import math
sc=lambda f:max(i for i,c in enumerate(C[:-1]) if f/F>=c-1e-6)
def cost(f): t=f/F; s=K['names'][sc(f)]; return min((abs(a-t),c) for a,nm,c in P if nm==s)[1]
c=[cost(f) for f in range(N)]; tot=sum(c); cuts=[0]; u=0
for f in range(1,N):
    u+=c[f-1]
    if u>=tot/n*.97 or (sc(f)!=sc(f-1) and u>tot/n*.30): cuts.append(f); u=0
cuts.append(N); json.dump(dict(fps=F,frames=N,rs=1,spp=spp,cuts=cuts,tag=tag),open('../render.json','w')); print(N,'frames',len(cuts)-1,'chunks; total',round(tot/3600,1),'h; biggest',round(max(sum(c[a:b]) for a,b in zip(cuts,cuts[1:]))/60,1),'min')
