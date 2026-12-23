# Downloads everything the film uses into assets/ (not committed; the render workflow runs this too):
# Poly Haven (CC0) textures, HDRIs and models · Objaverse / Sketchfab models (CC BY, listed in models.json) ·
# Microsoft Rocketbox people and motion clips (MIT).
import concurrent.futures as cf, glob, json, os, shutil, subprocess, sys, time, urllib.request
_o = urllib.request.build_opener(); _o.addheaders = [("User-Agent", "film-asset-fetch/1.0")]; urllib.request.install_opener(_o)
TEX = ["asphalt_02", "laminate_floor_02", "plastered_wall_04", "rusty_metal_02", "metal_plate_02", "concrete_floor_worn_001", "corrugated_iron_02", "wood_table_001", "fabric_pattern_07"]
HDRI = ["photo_studio_01", "kloofendal_48d_partly_cloudy_puresky", "industrial_sunset_puresky"]
PH = ["metal_office_desk", "desk_lamp_arm_01", "office_notepads", "clipboard", "stationery_supplies", "sofa_03", "modern_coffee_table_01", "potted_plant_02", "potted_plant_04",
      "wall_clock", "hanging_industrial_lamp", "cardboard_box_01", "steel_frame_shelves_01", "steel_frame_shelves_03", "overhead_crane", "drill_press_01", "mounted_fluorescent_lights", "tool_cart", "metal_tool_chest",
      "industrial_storage_cart", "Barrel_01", "korean_fire_extinguisher_01", "drawer_cabinet", "binder_notebook", "utility_box_01", "standing_picture_frame_01", "modern_ceiling_lamp_01", "portable_welding_cart"]
def get(url, path):
    if os.path.exists(path): return
    os.makedirs(os.path.dirname(path), exist_ok=True)
    for k in range(9):   # the hosts sometimes time out for a minute or two: wait longer each time
        try:
            with urllib.request.urlopen(url, timeout=120) as r, open(path + ".part", "wb") as o: shutil.copyfileobj(r, o); n = r.headers.get("Content-Length")
            if n and os.path.getsize(path + ".part") != int(n): raise IOError("cut short")
            os.replace(path + ".part", path); print("got", path, flush=True); return
        except Exception as e: err = e; print("retry", k + 1, url, e, flush=True); time.sleep(min(60, 3 * 2 ** k))
    raise SystemExit(f"{url}: {err}")
def files(a):
    for k in range(6):
        try: return json.load(urllib.request.urlopen(f"https://api.polyhaven.com/files/{a}", timeout=60))
        except Exception as e: err = e; time.sleep(3 * 2 ** k)
    raise SystemExit(f"{a}: {err}")
def tex(a):
    f = files(a)
    for m, key in (("Diffuse", "diff"), ("nor_gl", "nor"), ("Rough", "rough")):
        if m in f and "2k" in f[m]: get(f[m]["2k"]["jpg"]["url"], f"assets/tex/{a}/{key}.jpg")
def hdri(a): get(files(a)["hdri"]["2k"]["exr"]["url"], f"assets/hdri/{a}.exr")
def ph(a):
    if os.path.exists(f"assets/ph/{a}/{a}.gltf"): return
    g = files(a)["gltf"]; r = "1k" if "1k" in g else sorted(g)[0]; g = g[r]["gltf"]
    for p, i in g["include"].items(): get(i["url"], f"assets/ph/{a}/{p}")
    get(g["url"], f"assets/ph/{a}/{a}.gltf")
def obj(kv): k, m = kv; get(f"https://huggingface.co/datasets/allenai/objaverse/resolve/main/glbs/{m['dir']}/{m['uid']}.glb", f"assets/glb/{k}.glb")
jobs = [(tex, a) for a in TEX] + [(hdri, a) for a in HDRI] + [(ph, a) for a in PH] + [(obj, kv) for kv in json.load(open("models.json")).items()]
with cf.ThreadPoolExecutor(8) as ex:
    for r in [ex.submit(f, a) for f, a in jobs]: r.result()
RB = {"sales": "Professions/Business_Female_02", "plan": "Professions/Business_Male_04", "yard": "Professions/Construction_Male_07", "shop": "Professions/Construction_Male_02",
      "driver": "Professions/Delivery_Male_01", "boss": "Adults/Male_Adult_13", "stock": "Professions/Construction_Female_01"}
ANIM = ["m_cell_phone_talk_01", "f_sit_table_idle_neutral_01", "f_work_table", "m_work_table", "m_gestic_shrug_01", "m_cheer_01", "m_sit_chair_idle_relaxed_01", "m_sit_table_idle_neutral_01", "m_sit_table_idle_scratch_head",
        "m_walk_neutral_01", "m_idle_look_around_01", "f_idle_look_around_01", "m_idle_breathe_01", "f_idle_breathe_01", "m_work_mid", "f_gestic_shrug_01", "f_cheer_01", "f_sit_table_idle_look_around", "m_documents_check"]
if any(not os.path.exists(f"assets/rb/{k}/{os.path.basename(p)}.fbx") for k, p in RB.items()) or any(not os.path.exists(f"assets/anim/{a}.max.fbx") for a in ANIM):
    from PIL import Image
    tmp = os.environ.get("RBX_TMP", "/tmp/rbx_tb"); shutil.rmtree(tmp, ignore_errors=True)
    run = lambda *c: subprocess.run(c, cwd=tmp if os.path.isdir(tmp) else None, check=True)
    run("git", "clone", "-q", "--depth", "1", "--filter=blob:none", "--no-checkout", "https://github.com/microsoft/Microsoft-Rocketbox.git", tmp)
    run("git", "sparse-checkout", "set", "--no-cone", *[f"Assets/Avatars/{p}/**" for p in RB.values()], *[f"Assets/Animations/**/{a}.max.fbx" for a in ANIM])
    run("git", "checkout", "-q")
    for k, p in RB.items():
        src, d, n = f"{tmp}/Assets/Avatars/{p}", f"assets/rb/{k}", os.path.basename(p); os.makedirs(d, exist_ok=True)
        shutil.copy(f"{src}/Export/{n}.fbx", d)
        for f in glob.glob(f"{src}/Textures/*.tga"):
            Image.open(f).convert("RGBA" if "opacity" in f else "RGB").save(f"{d}/{os.path.basename(f)[:-4]}." + ("png" if "opacity" in f else "jpg"), quality=92)
    os.makedirs("assets/anim", exist_ok=True)
    for a in ANIM:
        hit = glob.glob(f"{tmp}/Assets/Animations/**/{a}.max.fbx", recursive=True)
        if not hit: sys.exit(f"missing anim {a}")
        shutil.copy(hit[0], "assets/anim/")
    shutil.rmtree(tmp, ignore_errors=True); print("rocketbox ready")
