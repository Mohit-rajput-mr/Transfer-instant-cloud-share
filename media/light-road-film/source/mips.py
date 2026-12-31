import numpy as np, json
from bake import *
M,H,T=[np.load(f'lv/{q}9.npy').astype(np.float64) for q in 'MHT']; T=np.where(M>0,T,0); S=M*T
for k in range(10,14):
    h,w=LV[k][4],LV[k][3]; f=lambda a:a[:h*2,:w*2].reshape(h,2,w,2)
    M=f(M).sum((1,3))/2; H=f(H).sum((1,3))/2; S=f(S).sum((1,3))/2; np.save(f'lv/M{k}.npy',M.astype(np.float32)); np.save(f'lv/H{k}.npy',H.astype(np.float32)); np.save(f'lv/T{k}.npy',np.where(M>0,S/np.maximum(M,1e-9),1e9).astype(np.float32)); print(k,M.max(),np.median(M[M>0]))
# where the light is at any clock time: every SF edge, then ~60 points per county
P=np.load('sfpath.npy'); x,y=F.transform(P[:,0]*1e-6,P[:,1]*1e-6); rows=[np.c_[P[:,4],x,y]]
for f,a,b,*_ in json.load(open('clock.json'))[1:]:
    z=np.load(f'co/{f}.npz')['p']; t=np.load(f't/{f}.npz'); j=np.nonzero(t['K'])[0]
    if len(j)==0: continue
    j=j[np.argsort(t['Te'][j],kind='stable')][::max(1,len(j)//60)]; x,y=proj(f[:2],z[j,0]*1e-6,z[j,1]*1e-6); rows.append(np.c_[t['Te'][j],x,y])
A=np.concatenate(rows); A=A[np.argsort(A[:,0],kind='stable')]; np.save('head.npy',A); print(A.shape,A[-1])
