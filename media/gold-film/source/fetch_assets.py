# Poly Haven (CC0) models, textures, skies + NASA Blue Marble. Everything goes to assets/ (not in git).
import json,os,sys,urllib.request,concurrent.futures as cf
R=os.path.dirname(os.path.abspath(__file__)); A=os.path.join(R,'assets'); UA={'User-Agent':'film-assets/1.0'}
def get(u,p):
    p=os.path.join(A,p)
    if os.path.exists(p) and os.path.getsize(p)>0: return
    os.makedirs(os.path.dirname(p),exist_ok=True)
    for k in range(5):
        try:
            b=urllib.request.urlopen(urllib.request.Request(u,headers=UA),timeout=120).read(); open(p+'.t','wb').write(b); os.replace(p+'.t',p); return
        except Exception as e: err=e
    raise SystemExit(f'{u}: {err}')
api=lambda a:json.load(urllib.request.urlopen(urllib.request.Request('https://api.polyhaven.com/files/'+a,headers=UA),timeout=60))
MODELS={'namaqualand_boulder_02':'2k','namaqualand_boulder_04':'2k','namaqualand_boulder_05':'2k','boulder_01':'2k','rock_moss_set_01':'2k','rock_moss_set_02':'2k','namaqualand_stones_01':'1k','island_tree_02':'1k','tree_small_02':'1k','fir_tree_01':'1k','fern_02':'1k','grass_medium_01':'1k','treasure_chest':'2k','brass_vase_01':'1k','standing_picture_frame_01':'1k','steel_frame_shelves_01':'2k','wooden_bowl_01':'2k'}
TEX={'ganges_river_pebbles':'4k','river_small_rocks':'4k','coast_sand_rocks_02':'2k','concrete_pavers':'2k','gravel_floor_02':'2k','wood_table_001':'2k','velour_velvet':'2k','forrest_ground_01':'2k','excavated_soil_wall':'2k','red_laterite_soil_stones':'2k','brown_mud_dry':'2k','ground_grey':'2k','rock_face_03':'2k','eucalyptus_bark':'2k'}
HDRI={'kloofendal_48d_partly_cloudy_puresky':'4k','evening_road_01_puresky':'4k','river_rocks':'4k','photo_studio_01':'1k','bank_vault':'4k','drachenfels_cellar':'4k','lythwood_room':'4k'}
J=[]
def model(a,r):
    f=api(a)['blend'][r]['blend']; J.append((f['url'],f'models/{a}/{a}.blend'))
    for k,v in f['include'].items(): J.append((v['url'],f'models/{a}/{k}'))
def tex(a,r):
    f=api(a)
    for s,ks in (('diff',('Diffuse',)),('nor',('nor_gl',)),('rough',('Rough',)),('disp',('Displacement',))):
        for k in ks:
            if k in f: J.append((f[k][r]['jpg']['url'],f'tex/{a}/{s}.jpg'))
def hdri(a,r): J.append((api(a)['hdri'][r]['exr']['url'],f'hdri/{a}.exr'))
with cf.ThreadPoolExecutor(8) as ex:
    list(ex.map(lambda q:q[0](q[1],q[2]),[(model,*x) for x in MODELS.items()]+[(tex,*x) for x in TEX.items()]+[(hdri,*x) for x in HDRI.items()]))
    J.append(('https://assets.science.nasa.gov/content/dam/science/esd/eo/images/bmng/bmng-topography-bathymetry/july/world.topo.bathy.200407.3x21600x10800.jpg','earth21k.jpg'))
    list(ex.map(lambda q:get(*q),J))
e=os.path.join(A,'earth.jpg')
if not os.path.exists(e):
    from PIL import Image
    Image.MAX_IMAGE_PIXELS=None; im=Image.open(os.path.join(A,'earth21k.jpg')).convert('RGB').resize((12288,6144),Image.LANCZOS); im.save(e,quality=93)
print('ok',len(J),'files')
# two Microsoft Rocketbox people (MIT) for scale; country outlines (Natural Earth, public domain)
import subprocess,glob,shutil
if not os.path.exists(os.path.join(A,'rb','suit','pre.json')):
    from PIL import Image
    T=os.path.join(A,'_rb'); shutil.rmtree(T,ignore_errors=True); P={'man':'Adults/Male_Adult_05','suit':'Adults/Female_Adult_03'}
    subprocess.run(['git','clone','-q','--depth','1','--filter=blob:none','--no-checkout','https://github.com/microsoft/Microsoft-Rocketbox.git',T],check=True)
    subprocess.run(['git','sparse-checkout','set','--no-cone']+[f'Assets/Avatars/{p}/**' for p in P.values()],cwd=T,check=True); subprocess.run(['git','checkout','-q'],cwd=T,check=True)
    for k,p in P.items():
        d=os.path.join(A,'rb',k); os.makedirs(d,exist_ok=True); s=f'{T}/Assets/Avatars/{p}'; shutil.copy(glob.glob(s+'/Export/*.fbx')[0],d); pre=''
        for f in glob.glob(s+'/Textures/*.tga'):
            n=os.path.basename(f)[:-4]; Image.open(f).convert('RGB').save(f'{d}/{n}.jpg',quality=92)
            if n.endswith('_body_color'): pre=n[:-11]
        json.dump(pre,open(d+'/pre.json','w'))
    shutil.rmtree(T,ignore_errors=True)
get('https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_50m_admin_0_countries.geojson','countries.json'); print('people, outlines ok')

# real mountain heights (Terrain Tiles, open data)
if not os.path.exists(os.path.join(A,'dem.npy')): subprocess.run([sys.executable,'-c','import land;land.heights()'],cwd=R,check=True)
