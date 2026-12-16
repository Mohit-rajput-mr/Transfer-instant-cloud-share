# Downloads the CC0 Poly Haven assets this film uses into assets/ (not committed; the render workflow runs this too).
import json, os, sys, urllib.request
UA = {"User-Agent": "film-asset-fetch/1.0"}
urllib.request.install_opener(urllib.request.build_opener()); _o = urllib.request.build_opener(); _o.addheaders = list(UA.items()); urllib.request.install_opener(_o)
TEX = ["excavated_soil_wall", "brown_mud_02", "muddy_tracks", "sparse_grass", "farm_soil", "brown_planks_05", "worn_corrugated_iron", "rusty_metal_02", "bark_brown_02", "forest_ground_04"]
HDRI = ["overcast_soil_puresky"]
MODELS = ["wooden_military_crate", "old_military_crate", "wooden_bucket_01", "dead_tree_trunk", "dead_tree_trunk_02", "tree_stump_01", "can_rusted", "pot_enamel_01", "street_rat", "wooden_lantern_01", "folding_wooden_stool"]
os.makedirs("assets", exist_ok=True)
def get(url, path):
    if os.path.exists(path): return
    os.makedirs(os.path.dirname(path), exist_ok=True)
    urllib.request.urlretrieve(url, path); print("got", path)
def files(a): return json.load(urllib.request.urlopen(f"https://api.polyhaven.com/files/{a}"))
for a in TEX:
    f = files(a)
    for m, key in (("Diffuse", "diff"), ("nor_gl", "nor"), ("Rough", "rough"), ("Displacement", "disp"), ("AO", "ao")):
        if m in f and "2k" in f[m]: get(f[m]["2k"]["jpg"]["url"], f"assets/tex/{a}/{key}.jpg")
for a in HDRI: get(files(a)["hdri"]["4k"]["exr"]["url"], f"assets/hdri/{a}.exr")
for a in MODELS:
    g = files(a)["gltf"]["2k"]["gltf"]; d = f"assets/models/{a}"
    get(g["url"], f"{d}/{a}.gltf")
    for rel, v in g.get("include", {}).items(): get(v["url"], f"{d}/{rel}")

# Microsoft Rocketbox (MIT): three Military_Male avatars (textures .tga -> .jpg) and the mocap clips, then the WWI restyle.
import glob, shutil, subprocess
RB = ["01", "02", "03"]
ANIM = ["m_idle_breathe_01", "m_idle_nervous_01", "m_idle_look_around_01", "m_walk_neutral_01", "m_walk_slow_01", "m_crouch_idle",
        "m_sit_chair_idle_neutral_01", "m_sit_table_idle_neutral_01", "m_idle_shake_leg_01", "m_idle_waiting_01", "m_hold_bag_idle",
        "m_umbrella_idle_01", "m_idle_shake_arms_01", "m_sit_table_breathe_01"]
need_rb = any(not os.path.exists(f"assets/rb/m{n}/body_ww1.jpg") for n in RB) or any(not os.path.exists(f"assets/anim/{a}.max.fbx") for a in ANIM)
if need_rb:
    from PIL import Image
    tmp = "/tmp/rbx"; shutil.rmtree(tmp, ignore_errors=True)
    run = lambda *c: subprocess.run(c, cwd=tmp if os.path.isdir(tmp) else None, check=True)
    run("git", "clone", "-q", "--depth", "1", "--filter=blob:none", "--no-checkout", "https://github.com/microsoft/Microsoft-Rocketbox.git", tmp)
    run("git", "sparse-checkout", "set", "--no-cone", *[f"Assets/Avatars/Professions/Military_Male_{n}/**" for n in RB],
        *[f"Assets/Animations/**/{a}.max.fbx" for a in ANIM])
    run("git", "checkout", "-q")
    for n in RB:
        src, d = f"{tmp}/Assets/Avatars/Professions/Military_Male_{n}", f"assets/rb/m{n}"; os.makedirs(d, exist_ok=True)
        shutil.copy(f"{src}/Export/Military_Male_{n}.fbx", d); shutil.copy(f"{src}/Military_Male_{n}.png", d)
        for f in glob.glob(f"{src}/Textures/*.tga"):
            Image.open(f).convert("RGB").save(f"{d}/{os.path.basename(f)[:-4]}.jpg", quality=92)
    os.makedirs("assets/anim", exist_ok=True)
    for a in ANIM:
        hit = glob.glob(f"{tmp}/Assets/Animations/**/{a}.max.fbx", recursive=True)
        if not hit: sys.exit(f"missing anim {a}")
        shutil.copy(hit[0], "assets/anim/")
    shutil.rmtree(tmp, ignore_errors=True)
    subprocess.run([sys.executable, "tools/ww1_uniform.py"], check=True); print("rocketbox ready")
