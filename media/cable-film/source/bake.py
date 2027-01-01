# Earth texture: NASA Blue Marble on land, our own relief of the real sea floor under water. world.npy → tex0..3.npy ; patch of the US coast → patch.npy
import numpy as np,cv2,os,math,sys
os.environ['OPENCV_IO_MAX_IMAGE_PIXELS']=str(2**30)
W,H=14400,7200; D=os.path.dirname(os.path.abspath(__file__))
def paint(Z,BM,cell,exag,lat,near=0):
    Z=Z.astype(np.float32); z=cv2.GaussianBlur(Z,(0,0),.7); sx=np.maximum(np.cos(np.radians(lat)),.12)[:,None].astype(np.float32)
    def shade(z,c,e):
        gx=cv2.Sobel(z,cv2.CV_32F,1,0,ksize=3)/8/(c*sx)*e; gy=cv2.Sobel(z,cv2.CV_32F,0,1,ksize=3)/8/c*e; n=1/np.sqrt(1+gx*gx+gy*gy); return (gx*.55+gy*.55+.63)*n      # light from the north-west
    s=.55*shade(z,cell,exag)+.45*shade(cv2.GaussianBlur(Z,(0,0),5),cell,exag*2.2)
    k=np.array([-9000,-6000,-4500,-3200,-1800,-600,-150,0],np.float32); c=np.array([[3,8,24],[6,20,50],[9,32,72],[14,48,96],[20,70,120],[22,82,122],[28,98,130],[36,112,140]],np.float32)
    o=np.stack([np.interp(Z,k,c[:,i]).astype(np.float32) for i in range(3)],-1); o*=(1+.85*np.tanh((1.30*s-.82)/.85))[...,None]
    l=BM.astype(np.float32); g=l.mean(-1,keepdims=True); l=(g+(l-g)*.9)*.80*np.clip(.55+.72*shade(z,cell,exag*.45),.3,1.5)[...,None]
    if near:      # close to the beach: sand along the water, nothing but height decides what is sea
        wat=Z<=.4; dry=1-cv2.GaussianBlur(wat.astype(np.float32),(0,0),2.2); sand=np.clip(1-np.abs(dry-.75)*3,0,1)[...,None]; big=cv2.GaussianBlur(wat.astype(np.float32),(0,0),14); sand=sand*np.clip((big-.30)/.12,0,1)[...,None]; wat=wat&(big>.16); l=l*(1-.8*sand)+np.array([196,178,140],np.float32)*.8*sand; l*=1.25
    else: wat=(Z<0)&((l[...,2]>l[...,0]*1.05)|(Z<-60))&(l.min(-1)<95)
    m=cv2.GaussianBlur(wat.astype(np.float32),(0,0),.6)[...,None]; return np.clip(o*m+l*(1-m),0,255).astype(np.uint8)
if __name__=='__main__':
  if 'patch' not in sys.argv:
    Z=np.load(D+'/dem/world.npy'); BM=cv2.resize(cv2.imread(D+'/tex/bm.jpg')[...,::-1],(W,H),interpolation=cv2.INTER_AREA); lat=90-(np.arange(H)+.5)/H*180; t=np.empty((H,W,3),np.uint8)
    for a in range(0,H,900):
        y0,y1=max(0,a-30),min(H,a+930); t[a:a+900]=paint(Z[y0:y1],BM[y0:y1],2780.,14.,lat[y0:y1])[a-y0:a-y0+900]
    k=100
    for r,f in ((slice(0,k),k),(slice(H-k,H),H-k-1)): q=t[f:f+1].astype(np.float32); q=cv2.blur(np.tile(q,(1,1,1)),(1801,1)); t[r]=q.astype(np.uint8)
    for i in range(4): np.save(f'{D}/tex{i}.npy',t); t=cv2.resize(t,(t.shape[1]//2,t.shape[0]//2),interpolation=cv2.INTER_AREA)
    cv2.imwrite(D+'/st.jpg',np.load(D+'/tex3.npy')[...,::-1])
  if 1:
    # sharper patch of the coast where the first cable starts (Virginia Beach)
    X0,X1,Y0,Y1=290,307,385,407; from concurrent.futures import ThreadPoolExecutor
    M=np.zeros(((Y1-Y0)*256,(X1-X0)*256),np.float32)
    def ld(q): x,y=q; a=cv2.imread(f'{D}/dem/p/{x}_{y}.png').astype(np.float32); M[(y-Y0)*256:(y-Y0+1)*256,(x-X0)*256:(x-X0+1)*256]=a[...,2]*256+a[...,1]+a[...,0]/256-32768
    with ThreadPoolExecutor(8) as ex: list(ex.map(ld,[(x,y) for x in range(X0,X1) for y in range(Y0,Y1)]))
    w,h=4000,2800; lo=-77.8+(np.arange(w)+.5)*.0014; la=38.9-(np.arange(h)+.5)*.0014; mx=((lo+180)/360*1024-X0)*256-.5; my=((1-np.arcsinh(np.tan(np.radians(la)))/math.pi)/2*1024-Y0)*256-.5; print('patch fits',mx.min(),mx.max(),my.min(),my.max(),M.shape)
    z=cv2.remap(M,np.tile(mx.astype(np.float32),(h,1)),np.tile(my.astype(np.float32)[:,None],(1,w)),cv2.INTER_LINEAR); b=cv2.imread(D+'/tex/bm.jpg')[...,::-1]; bx=((lo+180)/360*21600-.5).astype(np.float32); by=((90-la)/180*10800-.5).astype(np.float32); b=cv2.remap(b,np.tile(bx,(h,1)),np.tile(by[:,None],(1,w)),cv2.INTER_CUBIC)
    np.save(D+'/patch.npy',paint(z,b,156.,5.,la,1)); cv2.imwrite(D+'/st2.jpg',cv2.resize(np.load(D+'/patch.npy'),(1000,700),interpolation=cv2.INTER_AREA)[...,::-1])
