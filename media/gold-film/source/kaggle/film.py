import json,subprocess,os
K=json.load(open('times.json')); C=K['cuts']; N=2958; F=30
sc=lambda f:max(i for i,c in enumerate(C[:-1]) if f/F>=c-1e-6)
cost=dict(home=3.6,chest=4.2,vault=4.6,globe=4.,paris=6.,river=7.); P=[]; a=0
for f in range(1,N+1):
    if f==N or f-a>=60 or sc(f)!=sc(f-1): P.append((a,f)); a=f
w=lambda p:(p[1]-p[0])*cost[K['names'][sc(p[0])]]+15
T=sum(map(w,P)); A=[];B=[]; u=0
for p in P: (A if u<T/2 else B).append(p); u+=w(p)
# longest first inside each half, so that the two cards finish together
for n,Q in (('gold-film-a',A),('gold-film-b',B)):
    Q.sort(key=w,reverse=True); print(n,len(Q),'parts',sum(b-a for a,b in Q),'frames ~',round(sum(map(w,Q))*1.25/2/60),'min')
    print(subprocess.run(['python3','kaggle/push.py',n,json.dumps(dict(mode='frames',spp=32,parts=Q))],capture_output=True,text=True).stdout[-170:])
