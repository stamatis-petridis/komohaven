"""Makes the web photos in public/img from the originals. Run: ~/dev/.venv/bin/python site/images.py"""
from PIL import Image, ImageOps, ImageEnhance
from pathlib import Path
R = Path(__file__).resolve().parent.parent
H = Path.home()
CANON = H / "local/media/photos/canon/EOS 800D2022_04_24"
A = H / "local/a/bureaucratic files/vyronos/after"
B = H / "local/media/photos/blue dream 21:4:2025"
OUT = R / "public/img"
names = {l.split(" ", 1)[0]: l.split(" ", 1)[1].strip() for l in open(H / "dev/komohaven-review/v3/contact/map.txt")}
P = R / "_archive/site-v2/properties"
# name: (source, crop box as fractions or None, brightness)
SRC = {
    "blue-dream-living": (names["29"], None, 1.06),
    "blue-dream-bed": (names["26"], None, 1.12),
    "blue-dream-kitchen": (P / "blue-dream/assets/3.jpeg", None, 1.08),
    "blue-dream-wall": (names["14"], None, 1.04),
    "blue-dream-bath": (P / "blue-dream/assets/4.jpeg", None, 1.15),
    "studio-9-room": (P / "studio-9/assets/1.jpeg", (0.555, 0, 1, 1), 1.08),
    "studio-9-kitchen": (P / "studio-9/assets/3.jpeg", None, 1.32),
    "studio-9-bath": (P / "studio-9/assets/4.jpeg", None, 1.05),
}
for n, (src, box, br) in SRC.items():
    im = ImageOps.exif_transpose(Image.open(src)).convert("RGB")
    if box:
        w, h = im.size
        im = im.crop((int(box[0] * w), int(box[1] * h), int(box[2] * w), int(box[3] * h)))
    im = ImageEnhance.Brightness(im).enhance(br)
    for wmax in (800, 1600):
        c = im.copy(); c.thumbnail((wmax, wmax * 2))
        if wmax == 1600 and im.width <= 800: continue
        c.save(OUT / f"{n}-{wmax}.webp", quality=76, method=6)
        print(n, wmax, c.size, (OUT / f"{n}-{wmax}.webp").stat().st_size // 1024, "KB")
og = ImageOps.fit(ImageOps.exif_transpose(Image.open(SRC["blue-dream-living"][0])).convert("RGB"), (1200, 630))
og.save(OUT / "share.jpg", quality=80)
