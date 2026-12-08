import sys,os
from PIL import Image
src,pub,master=sys.argv[1:4]
os.makedirs(pub,exist_ok=True); os.makedirs(master,exist_ok=True)
for n in ["hero-top","hero-cracked","hero-split-left","hero-split-right"]:
    im=Image.open(f"{src}/{n}.png")
    im.save(f"{master}/{n}.png",optimize=True)
    for w in (1600,900):
        r=im.resize((w,round(im.height*w/im.width)),Image.LANCZOS)
        r.save(f"{pub}/{n}-{w}.webp",quality=86,method=6)
print("done")
