"""Lineup circles: tight square crops of each flavour cut-out so the doughnut
fills the circle, like the Figma V5 lineup. Crops were set by eye (the cut-outs
include the box). (cx, cy) as fractions of the image, side as a fraction of
its width. Usage: python3 tools/export-lineup.py"""
import os
from PIL import Image

SRC = "Assets/06 Web-ready/Cutouts"
OUT = "public/lineup"
CROPS = {
    "Caramel Cheesecake": (0.47, 0.32, 0.60),
    "Cheesecake Brulee": (0.48, 0.55, 0.80),
    "Chocolate Cheesecake": (0.44, 0.28, 0.55),
    "Creme Brulee": (0.50, 0.55, 0.80),
    "Leche Flan": (0.48, 0.42, 0.60),
    "Lemon Cheesecake": (0.47, 0.32, 0.66),
    "Lemon Curd": (0.39, 0.22, 0.50),
    "Lemon Custard": (0.50, 0.30, 0.60),
    "Madagascar Vanilla": (0.41, 0.20, 0.44),
    "Mentaiko Melt": (0.41, 0.22, 0.62),
    "NOTella": (0.50, 0.50, 0.75),
    "Nanban": (0.50, 0.20, 0.60),
    "Sea Salt Caramel": (0.46, 0.23, 0.52),
    "Strawberry Cheesecake": (0.50, 0.33, 0.66),
    "Strawberry Custard": (0.48, 0.28, 0.60),
    "Strawberry OG Jam": (0.48, 0.22, 0.50),
    "Valrhona Chocolate": (0.53, 0.22, 0.48),
}
os.makedirs(OUT, exist_ok=True)
for name, (fx, fy, fs) in CROPS.items():
    im = Image.open(f"{SRC}/{name}.png").convert("RGBA")
    W, H = im.size
    side = fs * W
    cx, cy = fx * W, fy * H
    box = tuple(round(v) for v in (cx - side / 2, cy - side / 2, cx + side / 2, cy + side / 2))
    crop = im.crop(box)
    bg = Image.new("RGBA", crop.size, (226, 212, 199, 255))
    bg.alpha_composite(crop)
    slug = name.lower().replace(" ", "-")
    bg.convert("RGB").resize((480, 480), Image.LANCZOS).save(f"{OUT}/{slug}.webp", quality=82, method=6)
    print(slug, round(side))
