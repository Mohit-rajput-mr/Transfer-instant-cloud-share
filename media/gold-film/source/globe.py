# set 2: the Earth. Columns of gold = tonnes mined in 2025 (USGS), a cube that is one third full over South Africa, question marks over gold rivers.
from core import *
ll=lambda la,lo,r=1.:V((math.cos(math.radians(la))*math.cos(math.radians(lo)),math.cos(math.radians(la))*math.sin(math.radians(lo)),math.sin(math.radians(la))))*r
COL=[('CHINA',35.5,103,380,'China'),('RUSSIA',61,97,310,'Russia'),('AUSTRALIA',-25,133,280,'Australia')]; SA=(-26.2,28.0); HT=.00095
Q=[(64,-139),(38.9,-120.9),(-12.7,-69.6),(5.6,-2.1),(-45.5,169.2),(63,150),(59,113),(-36.7,147),(8.,-63.5),(43,142.5)]
def frame(la,lo): n=ll(la,lo); e=V((-math.sin(math.radians(lo)),math.cos(math.radians(lo)),0)); return n,e,n.cross(e)
def build(cl,gold):
    H={}; n,m=360,180; vs=[];uv=[];fs=[]
    for j in range(m+1):
        for i in range(n+1): vs.append(ll(-90+180*j/m,-180+360*i/n)); uv.append((i/n,j/m))
    for j in range(m):
        for i in range(n): a=j*(n+1)+i; fs.append((a,a+1,a+n+2,a+n+1))
    q=NT('earth'); t=q.n('TexImage',image=img(A('earth.jpg'))); t.interpolation='Cubic'; c=t.outputs[0]; s=q.n('SeparateColor'); q.l(c,s.inputs[0]); sea=q.math('GREATER_THAN',q.math('SUBTRACT',s.outputs[2],s.outputs[0]),.035); g=q.n('RGBToBW'); q.l(c,g.inputs[0])
    lift=q.mix(1.,c,(1.55,1.5,1.45),'MULTIPLY'); q.set(Base_Color=lift,Roughness=q.math('SUBTRACT',.85,q.math('MULTIPLY',sea,.5)),Specular_IOR_Level=.3,Normal=q.bump(g.outputs[0],.55,.006)); o=mesh('earth',vs,fs,q.m,cl,True); u=o.data.uv_layers.new(name='uv'); u.data.foreach_set('uv',[x for p in fs for k in p for x in uv[k]])
    at=NT('air'); lw=at.n('LayerWeight'); lw.inputs[0].default_value=.5; f=at.math('SUBTRACT',1.,lw.outputs['Facing']); e=at.n('Emission'); e.inputs[0].default_value=(.16,.42,1,1); at.l(at.math('MULTIPLY',at.math('POWER',f,1.6),1.25),e.inputs[1]); tr=at.n('BsdfTransparent'); ad=at.n('AddShader'); at.l(e.outputs[0],ad.inputs[0]); at.l(tr.outputs[0],ad.inputs[1]); ge=at.n('NewGeometry'); mx=at.n('MixShader'); at.l(ge.outputs['Backfacing'],mx.inputs[0]); tr2=at.n('BsdfTransparent'); at.l(tr2.outputs[0],mx.inputs[1]); at.l(ad.outputs[0],mx.inputs[2]); at.l(mx.outputs[0],at.o.inputs[0]); a=mesh('air',[v*1.035 for v in vs],fs,at.m,cl,True); a.visible_shadow=False; a.visible_glossy=False; a.visible_diffuse=False
    cs={f['properties']['ADMIN']:f['geometry'] for f in json.load(open(A('countries.json')))['features']}; H['line']={}
    for nm in ('China','Russia','Australia','South Africa'):
        q=NT('ln_'+nm); q.set(Base_Color=(0,0,0),Emission_Color=(1.,.60,.12),Emission_Strength=q.val('on',0.)); G=[]; ge=cs[nm]
        for poly in (ge['coordinates'] if ge['type']=='MultiPolygon' else [ge['coordinates']]):
            r=poly[0]
            if len(r)<12: continue
            for (x0,y0),(x1,y1) in zip(r,r[1:]):
                if abs(x0)>179.5 and abs(x1)>179.5: continue
                G.append((ll(y0,x0,1.0025),ll(y1,x1,1.0025),.0052))
        H['line'][nm]=(beams('ln',G,q.m,cl),q.m)
    me=bbox('slab',.088,.088,10*HT*.93,.0016,gold,3); H['col']=[]
    for nm,la,lo,tn,ad in COL:
        nn,e,no=frame(la,lo); M=Matrix((e,no,nn)).transposed().to_quaternion(); L_=[]
        for k in range(tn//10): o=inst('slab',me,cl); o.rotation_mode='QUATERNION'; o.rotation_quaternion=M; L_.append(o)
        H['col'].append((L_,nn,tn))
    nn,e,no=frame(*SA); H['sq']=Matrix((e,no,nn)).transposed().to_quaternion(); H['sn']=nn; s=.22
    H['third']=inst('third',bbox('th',s,s,s/3,.004,gold,3),cl); gm=NT('ghost'); gm.set(Base_Color=(1,.9,.7),Roughness=.04,Transmission_Weight=1.,IOR=1.12,Alpha=.35); H['ghost']=inst('ghost',bbox('gh',s,s,s*2/3-.004,.004,gm.m,3),cl); gm.m.use_backface_culling=False
    el=NT('edge'); el.set(Base_Color=(0,0,0),Emission_Color=(1,.66,.2),Emission_Strength=1.6); h=s/2; C=[(x*h,y*h) for x,y in ((1,1),(-1,1),(-1,-1),(1,-1))]; G=[]
    for z in (s/3,s):
        for i in range(4): G.append(((*C[i],z),(*C[(i+1)%4],z),.0028))
    for x,y in C: G.append(((x,y,s/3),(x,y,s),.0028))
    H['edge']=beams('edge',G,el.m,cl)
    for o in (H['third'],H['ghost'],H['edge']): o.rotation_mode='QUATERNION'; o.rotation_quaternion=H['sq']
    st=NT('star'); st.set(Base_Color=(0,0,0),Emission_Color=(.9,.94,1),Emission_Strength=1.4); R=random.Random(3); G=[]
    for _ in range(1500): v=V((R.gauss(0,1),R.gauss(0,1),R.gauss(0,1))).normalized()*60; w=R.choice([.03,.04,.05,.09]); G.append((v,v+V((w,0,0)),w))
    beams('stars',G,st.m,cl); H['sun']=sun('sunG',0,0,4.2,(1,.96,.9),cl,1.); H['fill']=sun('fillG',0,0,.7,(.6,.75,1),cl,40.); return H
# camera: (lat, lon it looks at, lat, lon it stands over, distance)
def state(H,t,T):
    for (L_,n,tn),t0 in zip(H['col'],T['col']):
        u=(t-t0)/1.15; k=(1-(1-clamp(u))**3)*len(L_)
        for i,o in enumerate(L_): d=clamp(k-i); o.hide_render=d<=0 or t>T['q']; o.location=n*(1+(i+.5)*10*HT+(1-d)*.05)
    for nm,t0 in (('China',T['col'][0]),('Russia',T['col'][1]),('Australia',T['col'][2]),('South Africa',T['sa'])):
        v=2.4*S(t0-.15,t0+.35,t) if t<T['q'] else 0; o,m=H['line'][nm]; o.hide_render=v<=0
        if v: setv(m,'on',v)
    k=S(T['third']-.1,T['third']+.6,t); g=S(T['sa']-.1,T['sa']+.5,t); n=H['sn']; h=t>T['q'] or g<=0; s=.22
    H['third'].location=n*(1+s/6*max(.02,k)); H['third'].scale=(1,1,max(.02,k)); H['third'].hide_render=h or k<=0
    for o,z in ((H['ghost'],s*2/3),(H['edge'],0)): o.hide_render=h; o.location=n*(1+z*g); o.scale=(g,)*3
def aim_lights(H,cam):       # the sun stands a little to the side of the camera, so every country is lit and has shape
    d=V(cam).normalized(); e=d.cross(V((0,0,1))).normalized(); u=e.cross(d); 
    for o,v in ((H['sun'],d*.62+e*-.62+u*.48),(H['fill'],d+e*.6)): o.rotation_mode='QUATERNION'; o.rotation_quaternion=v.normalized().to_track_quat('Z','Y')
