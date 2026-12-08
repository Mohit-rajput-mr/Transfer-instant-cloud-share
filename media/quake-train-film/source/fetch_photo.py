# Real aerial photo of rice paddies on the Ōsaki plain (Miyagi) for the train shots.
# Source: GSI Japan seamless photo tiles (国土地理院 シームレス空中写真), credit "出典：国土地理院" (GSI terms, CC BY 4.0-compatible).
import io, math, sys, urllib.request, concurrent.futures as cf
from PIL import Image
lat, lon, z, n, name = float(sys.argv[1]), float(sys.argv[2]), int(sys.argv[3]), int(sys.argv[4]), sys.argv[5]
N = 2 ** z; x = (lon + 180) / 360 * N; y = (1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * N
x0, y0 = int(x) - n // 2, int(y) - n // 2
def get(a):
    for k in range(4):
        try: return Image.open(io.BytesIO(urllib.request.urlopen(f"https://cyberjapandata.gsi.go.jp/xyz/seamlessphoto/{z}/{a[0]}/{a[1]}.jpg", timeout=60).read())).convert("RGB")
        except Exception as e: err = e
    return Image.new("RGB", (256, 256), (90, 110, 70))
out = Image.new("RGB", (n * 256, n * 256)); jobs = [(x0 + i, y0 + j) for i in range(n) for j in range(n)]
with cf.ThreadPoolExecutor(16) as ex:
    for (a, im) in zip(jobs, ex.map(get, jobs)): out.paste(im, ((a[0] - x0) * 256, (a[1] - y0) * 256))
out.save(f"geo/{name}.jpg", quality=90)
m = 40075016.686 * math.cos(math.radians(lat)) / N * n; print(name, "metres across", round(m))
open(f"geo/{name}.txt", "w").write(f"{m}\n")
