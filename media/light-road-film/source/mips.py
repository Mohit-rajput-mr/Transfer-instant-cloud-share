import numpy as np, json
from bake import *
for src,to in ((9,[10]),(11,[12,13])):
    M,H,T=[np.load(f'lv/{q}{src}.npy').astype(np.float64) for q in 'MHT']; T=np.where(M>0,T,0); S=M*T
    for k in to:
        h,w=LV[k][4],LV[k][3]; f=lambda a:a[:h*2,:w*2].reshape(h,2,w,2)
        M=f(M).sum((1,3))/2; H=f(H).sum((1,3))/2; S=f(S).sum((1,3))/2; np.save(f'lv/M{k}.npy',M.astype(np.float32)); np.save(f'lv/H{k}.npy',H.astype(np.float32)); np.save(f'lv/T{k}.npy',np.where(M>0,S/np.maximum(M,1e-9),1e9).astype(np.float32))
# where the light is at any clock time (thinned once a film frame covers miles of road); Hawaii goes to its inset
A=np.load('headxy.npy'); k=(A[:,0]<.006)|(np.arange(len(A))%8==0)|(A[:,0]>1.0); A=A[k]; ck=json.load(open('clock.json'))
for st in INS:
    q=[i for i in ck if i[0][:2]==st]; w=(A[:,0]>=q[0][1])&(A[:,0]<=q[-1][2]); r=[]
    for f in q:
        z=np.load(f'co/{f[0]}.npz')['p']; t=np.load(f't/{f[0]}.npz'); j=np.nonzero(t['K'])[0]
        if len(j)==0: continue
        j=j[np.argsort(t['Te'][j],kind='stable')][::max(1,len(j)//60)]; x,y=proj(st,z[j,0]*1e-6,z[j,1]*1e-6); r.append(np.c_[t['Te'][j]+f[1],x,y])
    A=np.concatenate([A[~w]]+r); A=A[np.argsort(A[:,0],kind='stable')]
np.save('head.npy',A); print(A.shape,A[-1])
