# Render part of the gold film on your own computer (Windows, Mac or Linux).
#   uv run --no-project --python 3.13 --with bpy==5.3.1 --with pillow --with numpy --with scipy --with imageio-ffmpeg render.py test
#   ... render.py <first frame> <last frame + 1>      (stop any time; run it again and it goes on)
# Everything stays in the folder gold-render next to where you start it. Results: gold-render/out/seg-*.mp4 + .tgz
import os,sys,subprocess,time,json,tarfile
os.environ['PYTHONUTF8']='1'      # Windows
B=os.path.abspath('gold-render'); S=os.path.join(B,'repo','media','gold-film','source'); O=os.path.join(B,'out'); os.makedirs(O,exist_ok=True); py=sys.executable
def run(*c,cwd=None,env=None,show=True):
    p=subprocess.Popen(c,cwd=cwd,env=env,stdout=subprocess.PIPE,stderr=subprocess.STDOUT,text=True,encoding='utf-8',errors='replace'); o=[]
    for l in p.stdout:
        o.append(l)
        if show and l.startswith(('GPU','STILL','FRAME','ok')) or 'Error' in l: print(l.rstrip(),flush=True)
    if p.wait(): sys.exit('FAILED: '+' '.join(c[:4])+'\n'+''.join(o[-25:]))
    return ''.join(o)
if not os.path.exists(S):
    r=os.path.join(B,'repo'); run('git','clone','-q','--filter=blob:none','--no-checkout','--depth','1','-b','claude/festive-keller-rln4jk','https://github.com/Mohit-rajput-mr/Transfer-instant-cloud-share',r); run('git','sparse-checkout','set','media/gold-film',cwd=r); run('git','checkout','-q',cwd=r)
print('Getting the 3D models and photos (about 1 GB, only the first time)...',flush=True); run(py,'fetch_assets.py',cwd=S)
card=os.environ.get('FILM_GPU')
if card is None:
    o=run(py,'-c',"import bpy\np=bpy.context.preferences.addons['cycles'].preferences if 'cycles' in bpy.context.preferences.addons else None\nbpy.ops.wm.read_factory_settings(use_empty=True)\np=bpy.context.preferences.addons['cycles'].preferences\nfor k in ('OPTIX','CUDA','HIP','METAL','ONEAPI'):\n  try:\n    p.compute_device_type=k; p.get_devices()\n    if any(d.type==k for d in p.devices): print('CARD='+k); break\n  except Exception: pass",show=False); card=next((l[5:].strip() for l in o.splitlines() if l.startswith('CARD=')),'')
print('Graphics card:',card or 'none found, using the processor (slow)',flush=True); env=dict(os.environ,FILM_FPS='30'); env.pop('FILM_GPU',None)
if card: env['FILM_GPU']=card
if sys.argv[1]=='test': run(py,'gold.py','still',os.environ.get('T','3.5,3.534,16,16.034,83,83.034'),os.environ.get('RS','1'),os.environ.get('SPP','40'),'laptop',cwd=S,env=env); print('Test pictures:',os.path.join(S,'build','laptop')); sys.exit()
import imageio_ffmpeg; ff=imageio_ffmpeg.get_ffmpeg_exe(); a,b=int(sys.argv[1]),int(sys.argv[2]); fr=os.path.join(S,'build','frames')
for x in range(a,b,60):
    y=min(b,x+60); n=os.path.join(O,f'seg-{x:05d}')
    if os.path.exists(n+'.tgz'): continue
    t=time.time(); run(py,'gold.py','frames',str(x),str(y),os.environ.get('RS','1'),os.environ.get('SPP','40'),cwd=S,env=env); run(ff,'-v','error','-y','-framerate','30','-start_number',str(x),'-i',os.path.join(fr,'%05d.png'),'-frames:v',str(y-x),'-c:v','libx264','-preset','medium','-crf','11','-pix_fmt','yuv420p','-x264-params','keyint=30',n+'.mp4')
    with tarfile.open(n+'.part','w:gz') as z: [z.add(os.path.join(fr,f'{f:05d}.json'),f'{f:05d}.json') for f in range(x,y)]
    os.replace(n+'.part',n+'.tgz'); [os.remove(os.path.join(fr,f'{f:05d}.png')) for f in range(x,y)]; print(f'PART {x}-{y} done in {(time.time()-t)/60:.1f} min',flush=True)
print('ALL DONE. Files are in',O)
