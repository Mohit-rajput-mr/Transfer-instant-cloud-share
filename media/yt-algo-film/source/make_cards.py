# The video cards the film shows (a wall of "every video"): our own films' frames and covers, laid out as a generic
# dark-mode video card (thumbnail, length badge, channel dot, title, views). No platform logo or UI copied.
# Output: cards/atlas.png (8 x 8 cards, 480 x 400 each) + cards/feed.png (a phone home feed) + cards/meta.json
import glob, os, random, json
from PIL import Image, ImageDraw, ImageFont, ImageFilter
R = os.path.dirname(os.path.abspath(__file__)); M = os.path.join(R, "..", "..")
F = lambda px, c=False: ImageFont.truetype(os.path.join(R, "fonts", "archivo_800_75.ttf" if c else "archivo_800.ttf"), px)
COVERS = {"apollo": "Could You Survive on the Sun?", "bhcity": "A Black Hole Over a City", "burj": "How the Burj Khalifa Stands Up",
  "cassini": "Cassini's Last Dive Into Saturn", "eiffel": "Why the Eiffel Tower Grows in Summer", "goldengate": "What Holds Up the Golden Gate",
  "gotthard": "The 57 km Tunnel Under the Alps", "hubble": "How Hubble Sees 13 Billion Years Back", "ingenuity": "A Helicopter on Mars",
  "iss": "Life Inside the Space Station", "juno": "Juno Inside Jupiter's Storms", "jwst": "The Telescope That Unfolds in Space",
  "liberty": "What's Inside the Statue of Liberty", "lightning": "What Lightning Does in 1 Second", "mro": "The Camera That Maps Mars",
  "osirisrex": "Grabbing Dust From an Asteroid", "parker": "The Probe That Touches the Sun", "perseverance": "How a Rover Lands on Mars",
  "pisa": "Why Pisa's Tower Never Fell", "sts": "The Space Shuttle, Up Close", "taipei": "The 660-Tonne Ball in Taipei 101",
  "voyager": "Voyager: 47 Years and Still Talking", "wright": "The First Flight, Rebuilt",
  "x1": "Breaking the Sound Barrier", "sunvanish": "If the Sun Vanished Right Now", "touch": "How a Touch Screen Feels You",
  "space": "How Big Is Space, Really?", "stitches": "How Stitches Heal a Cut", "rocket": "Inside a Rocket Engine"}
EUV = ["The $200 Million Machine", "Light You Can't See", "How Chips Are Printed", "Mirrors Smoother Than Glass",
  "Tin Drops Hit by a Laser", "A Wafer, Up Close", "Copper Highways in a Chip", "Inside the Cleanest Room", "Why Violet Is the Limit",
  "The Wire Inside a Switch", "Billions of Switches", "What a Nanometre Looks Like", "Atoms You Can Count", "The Fastest Shutter",
  "One Machine, 40 Containers", "The Hair-Thin Ruler"]
ENG = ["The Engine With No Pistons", "Supercharged V8, Slowed Down"]
def crop169(im, yc=0.42):
    w, h = im.size; ch = int(w * 9 / 16)
    if ch > h: cw = int(h * 16 / 9); x = (w - cw) // 2; return im.crop((x, 0, x + cw, h))
    y = max(0, min(h - ch, int(h * yc - ch / 2))); return im.crop((0, y, w, y + ch))
items = []
for k, title in COVERS.items():
    p = os.path.join(M, f"{k}-film", "cover.jpg")
    if os.path.exists(p): items.append((Image.open(p).convert("RGB"), title, 0.45))
for i, f in enumerate(sorted(glob.glob(os.path.join(R, "cards/src/euv_*.jpg")), key=lambda s: int(s.split("_")[-1][:-4]))):
    items.append((Image.open(f).convert("RGB"), EUV[i % len(EUV)], 0.47))
for i, f in enumerate(sorted(glob.glob(os.path.join(R, "cards/src/eng_*.jpg")))):
    items.append((Image.open(f).convert("RGB"), ENG[i % len(ENG)], 0.5))
g = random.Random(3)
CW, CH, TH = 480, 400, 270
CHAN = [("OrbiTransfer", (90, 140, 255)), ("Deep Orbit", (255, 150, 80)), ("Tiny Engineer", (120, 220, 140)), ("Night Lab", (220, 110, 230)),
        ("Big Machines", (250, 210, 90)), ("Mars Daily", (240, 100, 90))]
def card(im, title, yc, seed):
    r = random.Random(seed); c = Image.new("RGB", (CW, CH), (16, 16, 18)); d = ImageDraw.Draw(c)
    th = crop169(im, yc).resize((CW - 16, TH - 8), Image.LANCZOS)
    mk = Image.new("L", th.size, 0); ImageDraw.Draw(mk).rounded_rectangle([0, 0, th.width - 1, th.height - 1], 18, fill=255); c.paste(th, (8, 8), mk)
    m_, s_ = r.randint(2, 19), r.randint(0, 59); bt = f"{m_}:{s_:02d}"; bw = d.textlength(bt, font=F(24)) + 18
    d.rounded_rectangle([CW - 18 - bw, TH - 44, CW - 18, TH - 12], 7, fill=(0, 0, 0)); d.text((CW - 18 - bw + 9, TH - 42), bt, font=F(24), fill=(255, 255, 255))
    ch, col = CHAN[r.randrange(len(CHAN))]; d.ellipse([14, TH + 14, 62, TH + 62], fill=col)
    d.text((26, TH + 22), ch[0], font=F(28), fill=(10, 10, 14))
    words = title.split(); l1, l2 = "", ""
    for w in words:
        if not l2 and d.textlength((l1 + " " + w).strip(), font=F(27)) < CW - 92: l1 = (l1 + " " + w).strip()
        else: l2 = (l2 + " " + w).strip()
    d.text((76, TH + 10), l1, font=F(27), fill=(242, 242, 245)); d.text((76, TH + 44), l2, font=F(27), fill=(242, 242, 245))
    v = r.choice(["12K", "48K", "230K", "1.2M", "3.4M", "860K", "95K", "6.1M"]); ago = r.choice(["2 days", "1 week", "3 weeks", "5 months", "1 year"])
    d.text((76, TH + 84 - (0 if l2 else 34)), f"{ch} · {v} views · {ago} ago", font=F(21, True), fill=(150, 152, 162))
    return c
cards = [card(im, t, yc, i) for i, (im, t, yc) in enumerate(items)]
while len(cards) < 64: cards.append(cards[len(cards) % len(items)])
atlas = Image.new("RGB", (8 * CW, 8 * CH))
for i, c in enumerate(cards[:64]): atlas.paste(c, ((i % 8) * CW, (i // 8) * CH))
atlas.save(os.path.join(R, "cards", "atlas.png"))
json.dump({"n": len(items), "titles": [t for _, t, _ in items]}, open(os.path.join(R, "cards", "meta.json"), "w"), indent=1)
print(len(items), "cards")
