"""Export the travelling-doughnut layers for the V5 homepage.

All four layers share one canvas (Assets/06 Web-ready/hero-layers), so they stay
registered when cross-faded. We pad the canvas so the baked Figma shadow
(0 30 60 rgba(41,5,8,.55) at 680px display width) never clips, then write webp.
Usage: python3 tools/export-layers.py
"""
import json
from PIL import Image, ImageFilter

SRC = "Assets/06 Web-ready/hero-layers"
OUT = "public/dn"
PAD = 280
BBOX = (126, 277, 1914, 1920)  # opaque bbox of hero-top on the source canvas
DISPLAY_W = 680  # Figma hero width of that bbox
k = (BBOX[2] - BBOX[0]) / DISPLAY_W
OFF, SIGMA = round(30 * k), 30 * k
COLOR = (41, 5, 8)
ALPHA = 0.55

import os
os.makedirs(OUT, exist_ok=True)
for name in ["hero-top", "hero-cracked", "hero-split-left", "hero-split-right"]:
    im = Image.open(f"{SRC}/{name}.png").convert("RGBA")
    W, H = im.width + 2 * PAD, im.height + 2 * PAD
    a = Image.new("L", (W, H), 0)
    a.paste(im.split()[3], (PAD, PAD + OFF))
    a = a.filter(ImageFilter.GaussianBlur(SIGMA)).point(lambda v: int(v * ALPHA))
    canvas = Image.new("RGBA", (W, H), COLOR + (0,))
    canvas.putalpha(a)
    canvas.alpha_composite(im, (PAD, PAD))
    short = name.replace("hero-", "")
    for w in (2000, 1200, 700):
        r = canvas.resize((w, round(H * w / W)), Image.LANCZOS)
        r.save(f"{OUT}/{short}-{w}.webp", quality=84, method=6)

bw, bh = BBOX[2] - BBOX[0], BBOX[3] - BBOX[1]
geo = {  # layer box relative to the doughnut bbox, in %
    "left": -(BBOX[0] + PAD) / bw * 100,
    "top": -(BBOX[1] + PAD) / bh * 100,
    "width": W / bw * 100,
    "height": H / bh * 100,
    "aspect": bw / bh,
}
print(json.dumps(geo))
