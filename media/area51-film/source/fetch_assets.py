# Downloads everything the Area 51 film uses into assets/ (not committed; the render workflow runs this too):
# Poly Haven (CC0) textures, skies, props · Objaverse / Sketchfab models (CC BY, listed in models.json) ·
# Microsoft Rocketbox people and motion clips (MIT).
import concurrent.futures as cf, glob, json, os, shutil, subprocess, sys, time, urllib.request
_o = urllib.request.build_opener(); _o.addheaders = [("User-Agent", "film-asset-fetch/1.0")]; urllib.request.install_opener(_o)
TEX = ["mud_cracked_dry_03", "dry_ground_01", "sandy_gravel_02", "hangar_concrete_floor", "corrugated_iron_02", "box_profile_metal_sheet", "asphalt_02", "concrete_floor_worn_001", "concrete_wall_008", "rusty_painted_metal", "metal_plate_02", "burned_ground_01", "wood_plank_wall", "wood_table_worn", "wood_floor_worn", "gravelly_sand", "painted_concrete"]
HDRI = {"rogland_clear_night": "2k", "qwantani_dusk_2_puresky": "2k", "syferfontein_1d_clear_puresky": "2k", "kloofendal_43d_clear_puresky": "2k", "kloofendal_overcast_puresky": "2k", "photo_studio_01": "2k", "warm_bar": "2k"}
PH = ["Television_01", "modular_chainlink_fence", "security_camera_01", "bar_chair_round_01", "wine_bottles_01", "hanging_picture_frame_01", "hanging_picture_frame_02", "hanging_picture_frame_03", "fancy_picture_frame_01", "dartboard", "overhead_crane", "flood_lights", "portable_generator", "metal_tool_chest", "tool_cart", "wooden_crate_01", "cardboard_box_01", "steel_frame_shelves_01", "metal_office_desk", "desk_lamp_arm_01", "shrub_03", "searsia_burchellii", "namaqualand_boulder_04", "sand_rocks_small_01", "mounted_fluorescent_lights", "hanging_industrial_lamp", "modular_electricity_poles", "wooden_display_shelves_01", "rubber_duck_toy", "ArmChair_01", "side_table_01", "painted_wooden_cabinet", "brass_goblets", "wooden_stool_01"]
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
def hdri(a): get(files(a)["hdri"][HDRI[a]]["exr"]["url"], f"assets/hdri/{a}.exr")
def ph(a):
    if os.path.exists(f"assets/ph/{a}/{a}.gltf"): return
    g = files(a)["gltf"]; r = "1k" if "1k" in g else sorted(g)[0]; g = g[r]["gltf"]
    for p, i in g["include"].items(): get(i["url"], f"assets/ph/{a}/{p}")
    get(g["url"], f"assets/ph/{a}/{a}.gltf")
def obj(kv): k, m = kv; get(f"https://huggingface.co/datasets/allenai/objaverse/resolve/main/glbs/{m['dir']}/{m['uid']}.glb", f"assets/glb/{k}.glb")
jobs = [(tex, a) for a in TEX] + [(hdri, a) for a in HDRI] + [(ph, a) for a in PH] + [(obj, kv) for kv in json.load(open("models.json")).items()]
with cf.ThreadPoolExecutor(8) as ex:
    for r in [ex.submit(f, a) for f, a in jobs]: r.result()
RB = {"m1": "Professions/Construction_Male_05", "m2": "Professions/Construction_Male_03", "mil": "Professions/Military_Male_02", "sec": "Professions/Security_Male_01", "laz": "Adults/Male_Adult_08", "own": "Adults/Male_Adult_14", "doc": "Professions/Medical_Male_01"}
ANIM = ["m_walk_neutral", "m_walk_slow_01", "m_idle_look_around_01", "m_idle_look_around_02", "m_idle_breathe_01", "m_idle_neutral_01", "m_gestic_talk_nervous_01", "m_gestic_talk_neutral_01", "m_sit_chair_idle_nervous_01", "m_sit_chair_gestic_shrug_01", "m_sit_chair_idle_neutral_01", "m_work_mid", "m_documents_check"]
if any(not os.path.exists(f"assets/rb/{k}/{os.path.basename(p)}.fbx") for k, p in RB.items()) or any(not os.path.exists(f"assets/anim/{a}.max.fbx") for a in ANIM):
    from PIL import Image
    tmp = os.environ.get("RBX_TMP", "/tmp/rbx_py"); shutil.rmtree(tmp, ignore_errors=True)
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
if not os.path.exists("assets/fire/149.vdb"):      # the burn pit's fire (our own gas solver, fire_sim.py) in the form Blender reads
    if subprocess.run(["/usr/bin/python3", "-c", "import pyopenvdb"], capture_output=True).returncode == 0: py = "/usr/bin/python3"
    elif os.path.exists("/usr/bin/python3.12") and subprocess.run(["/usr/bin/python3.12", "-c", "import pyopenvdb"], capture_output=True).returncode == 0: py = "/usr/bin/python3.12"
    else: subprocess.run("sudo apt-get update -qq && sudo apt-get install -y -qq python3-openvdb python3-numpy", shell=True, check=True); py = "/usr/bin/python3"
    subprocess.run([py, "fire_vdb.py", "geo/fire.npz", "assets/fire"], check=True)
