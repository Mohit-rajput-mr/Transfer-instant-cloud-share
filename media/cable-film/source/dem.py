# world height map (terrarium tiles, ETOPO1 sea floor) -> equirectangular 1/40 degree and smaller levels
import cv2,numpy as np,math
from concurrent.futures import ThreadPoolExecutor
M=np.zeros((16384,16384),np.float32)
def ld(q):
    x,y=q; a=cv2.imread(f'dem/t/6_{x}_{y}.png').astype(np.float32); M[y*256:y*256+256,x*256:x*256+256]=a[...,2]*256+a[...,1]+a[...,0]/256-32768
with ThreadPoolExecutor(4) as ex: list(ex.map(ld,[(x,y) for x in range(64) for y in range(64)]))
W,H=14400,7200; lon=(np.arange(W)+.5)/W*360-180; lat=90-(np.arange(H)+.5)/H*180
mx=((lon+180)/360*16384-.5).astype(np.float32); la=np.radians(np.clip(lat,-85.05,85.05)); my=((1-np.arcsinh(np.tan(la))/math.pi)/2*16384-.5).astype(np.float32)
Z=cv2.remap(M,np.tile(mx,(H,1)),np.tile(my[:,None],(1,W)),cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE)
np.save('dem/world.npy',Z.astype(np.int16)); print(Z.min(),Z.max(),(Z<0).mean())
v=np.clip((Z+6500)/6500,0,1); im=np.where(Z<0,v*200,230).astype(np.uint8); cv2.imwrite('st.jpg',cv2.resize(im,(1400,700),interpolation=cv2.INTER_AREA))
