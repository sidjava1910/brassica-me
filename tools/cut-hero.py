import sys, numpy as np
from PIL import Image
from scipy import ndimage as ndi
src, outdir, scale = sys.argv[1], sys.argv[2], float(sys.argv[3])
names=["hero-top","hero-cracked","hero-split"]
def load(n):
    im=Image.open(f"{src}/{n}.png").convert("RGB")
    if scale!=1: im=im.resize((int(im.width*scale),int(im.height*scale)),Image.LANCZOS)
    return np.asarray(im).astype(np.float32)
def disk(r):
    y,x=np.ogrid[-r:r+1,-r:r+1]; return x*x+y*y<=r*r
def cut(img, ncomp):
    global U1; U1=img.shape[1]/1000
    h,w,_=img.shape
    border=np.concatenate([img[:20].reshape(-1,3),img[-20:].reshape(-1,3),img[:,:20].reshape(-1,3),img[:,-20:].reshape(-1,3)])
    bg=np.median(border,0); b=bg/np.linalg.norm(bg)
    proj=(img@b)[...,None]*b
    res=np.linalg.norm(img-proj,axis=2)
    lum=img.mean(2)
    # residual relative tolerance; dark shadow pixels have small residual
    t0,t1=18,45
    a=np.clip((res-t0)/(t1-t0),0,1)
    gb=img[...,1]-img[...,2]
    a=np.maximum(a,np.clip((gb-3)/8,0,1))           # brown/caramel: G>B, bg has B>G
    a=np.maximum(a,np.clip((img[...,0]-bg[0]*1.12)/20,0,1))  # brighter red than bg = glazed caramel
    a=np.maximum(a,np.clip((bg.mean()*0.3-lum)/6,0,1))  # near-black char
    hard=a>0.5
    hard=ndi.binary_opening(hard,iterations=max(1,int(3*U1)))
    lab,n=ndi.label(hard)
    sizes=ndi.sum(hard,lab,range(1,n+1))
    keep=np.argsort(sizes)[::-1][:ncomp]+1
    comps=[]
    for k in keep:
        r=(60 if ncomp==2 else 26)*U1
        m=ndi.distance_transform_edt(lab!=k)<=r          # dilate
        m=ndi.distance_transform_edt(m)>r                  # erode
        m|=(lab==k)
        m=ndi.binary_fill_holes(m)
        comps.append(m)
    region=np.any(comps,0)
    # geometric alpha: hard region, slightly eroded, feathered
    reg=ndi.binary_erosion(region,iterations=max(1,int(1*U1)))
    alpha=ndi.gaussian_filter(reg.astype(np.float32),1.0*U1)
    # defringe: unmix bg from semi-transparent pixels
    ae=np.clip(alpha,1e-3,1)[...,None]
    fg=np.clip((img-(1-ae)*bg)/ae,0,255)
    useun=(alpha[...,None]>0.35)&(alpha[...,None]<0.98)&(img.mean(2,keepdims=True)>bg.mean())
    col=np.where(useun,fg,img)
    return col,alpha,comps,bg
out={}
for n in names:
    img=load(n)
    out[n]=cut(img, 2 if n=="hero-split" else 1)
    print(n,"bg",out[n][3])
# common crop: union bbox of all alphas + padding, square-ish
UU=np.any([o[1]>0.01 for o in out.values()],0)
ys,xs=np.where(UU); pad=int(60*U1)
y0,y1,x0,x1=ys.min()-pad,ys.max()+pad,xs.min()-pad,xs.max()+pad
cx,cy=(x0+x1)//2,(y0+y1)//2; s=max(y1-y0,x1-x0)//2
h,w=UU.shape
y0,y1,x0,x1=max(0,cy-s),min(h,cy+s),max(0,cx-s),min(w,cx+s)
print("crop",x0,y0,x1,y1)
def save(col,alpha,name):
    rgba=np.dstack([col,alpha*255]).astype(np.uint8)[y0:y1,x0:x1]
    Image.fromarray(rgba,"RGBA").save(f"{outdir}/{name}.png")
for n in ["hero-top","hero-cracked"]:
    col,alpha,_,_=out[n]; save(col,alpha,n)
col,alpha,comps,_=out["hero-split"]
# assign halves by centroid x
comps=sorted(comps,key=lambda m:np.where(m)[1].mean())
for side,m in zip(["left","right"],comps):
    zone=ndi.binary_dilation(m,iterations=max(3,int(10*U1)))
    # exclude the other half's zone
    save(col,alpha*zone,f"hero-split-{side}")
# debug composites on beige to see edges
for f in ["hero-top","hero-cracked","hero-split-left","hero-split-right"]:
    im=Image.open(f"{outdir}/{f}.png"); bgc=Image.new("RGBA",im.size,(246,239,230,255)); bgc.alpha_composite(im); bgc.convert("RGB").save(f"{outdir}/_dbg-{f}.jpg")
