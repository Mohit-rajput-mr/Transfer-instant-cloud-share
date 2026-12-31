# pack all levels into flat arrays shared by the render processes
import numpy as np
from bake import *
g={5:1.6,6:1.1,7:.75,8:.5,9:.35,10:.2,11:.11,12:.06,13:.033}; gh={5:1.4,6:1.3,7:1.2,8:1.1,9:1.,10:.8,11:.5,12:.28,13:.15}
off=[];n=0;bo=[];bn=0
for r,x,y,w,h in LV: off.append(n); n+=w*h; bo.append(bn); bn+=((w+15)//16)*((h+15)//16)
mm=lambda q,t,n:np.lib.format.open_memmap(f'pk_{q}.npy','w+',t,(n,))
M,H,T,Z,A,G,B=mm('M',np.uint8,n),mm('H',np.uint8,n),mm('T',np.float32,n),mm('Z',np.float32,n),mm('A',np.uint8,n),mm('G',np.float32,n),mm('B',np.float32,bn)
for k,(r,x,y,w,h) in enumerate(LV):
    s=slice(off[k],off[k]+w*h); m,hh=np.load(f'lv/M{k}.npy'),np.load(f'lv/H{k}.npy')
    if k>=9:      # Alaska and Hawaii insets: few roads on a small map, drawn stronger so that they can be seen
        for cx,cy,hw,hh_ in ((-1.88e6,-1.60e6,9.5e5,4.8e5),(-2.6e6,-.72e6,4e5,3e5)): a0,a1,b0,b1=[int(max(0,q)) for q in ((cx-hw-x)/r,(cx+hw-x)/r,(y-cy-hh_)/r,(y-cy+hh_)/r)]; m[b0:b1,a0:a1]*=5.; hh[b0:b1,a0:a1]*=3.
    if k in g: m=1-np.exp(-g[k]*m); hh=1-np.exp(-gh[k]*hh)
    M[s]=(m*255).astype(np.uint8).ravel(); H[s]=(hh*255).astype(np.uint8).ravel(); t=np.load(f'lv/T{k}.npy')
    T[s]=np.where(m>0,t,1e9).astype(np.float32).ravel(); z=np.load(f'lv/Z{k}.npy'); G[s]=z.ravel(); a=np.load(f'lv/A{k}.npy'); A[s]=a.ravel()
    if k<5: z=z+np.load(f'lv/B{k}.npy')*(a>0)
    Z[s]=z.ravel(); p=np.pad(z,((0,-h%16),(0,-w%16))); b=p.reshape((h+15)//16,16,-1,16).max((1,3)); B[bo[k]:bo[k]+b.size]=cv2.dilate(b,np.ones((3,3),np.uint8)).ravel()
np.savez('pk_meta.npz',lv=np.array([[r,x,y,w,h] for r,x,y,w,h in LV],float),off=np.array(off),bo=np.array(bo)); print(n)
