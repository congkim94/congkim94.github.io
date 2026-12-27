# Turns the renders into what the page loads: python pack.py season... | clouds
#   <season>.webp        the colors, as lit by the sky alone
#   <season>-light.webp  six gray pictures on one sheet: lit by the midday, evening and morning sun, how much
#                        comes through the haze, what is land and not sky, and what is the tree
import sys, numpy as np, os
from PIL import Image
from scipy import ndimage as nd
ROOT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','..'); SRC=ROOT+'/scripts/home-view/work/'; OUT=ROOT+'/assets/images/home-view/'
def exr(n):
    import bpy; i=bpy.data.images.load(SRC+n+'.exr'); i.colorspace_settings.name='Non-Color'; w,h=i.size; a=np.empty(w*h*4,np.float32); i.pixels.foreach_get(a); bpy.data.images.remove(i); return a.reshape(h,w,4)[::-1]
def srgb(v): v=np.clip(v,0,1); return np.where(v<=.0031308,v*12.92,1.055*v**(1/2.4)-.055)
def spread(c,a): # colors carried out past the edge of the land, so that nothing dark shows around it
    i=nd.distance_transform_edt(a<.5,return_distances=False,return_indices=True); c=c/np.maximum(a,1e-3)[...,None]; return c[i[0],i[1]]
def save(im,name,q): im.save(OUT+name,'WEBP',quality=q,method=6); print(name,im.size,round(os.path.getsize(OUT+name)/1024),'KB')
for s in sys.argv[1:]:
    if s=='clouds':
        C=np.load(SRC+'clouds.npz'); h,w=C['a'].shape; A=np.zeros((h*3,w*2),np.float32)
        for i,(n,g) in enumerate((('a',1),('sky',1),('noon',.42),('pm',.42),('am',.42))): A[(i//2)*h:(i//2+1)*h,(i%2)*w:(i%2+1)*w]=np.sqrt(np.clip(C[n]*g,0,1))
        save(Image.fromarray((A*255+.5).astype(np.uint8)),'clouds.webp',82); continue
    base=exr(s+'-sky'); a=base[...,3]; h,w=a.shape; save(Image.fromarray((srgb(spread(base[...,:3],a))*255+.5).astype(np.uint8)),s+'.webp',93)
    A=np.zeros((h*3,w*2),np.float32) # two across, since some phones stop at 4096 px
    for i,n in enumerate(('noon','pm','am','air','a','tree')):
        if n=='a': g=a**2
        elif not os.path.exists(SRC+s+'-'+n+'.exr'): print('no',n); g=a*0
        else:
            q=exr(s+'-'+n); g=q[...,:3]@np.array([.2126,.7152,.0722],np.float32); g=spread(g[...,None],q[...,3])[...,0] if n!='tree' else g
        A[(i//2)*h:(i//2+1)*h,(i%2)*w:(i%2+1)*w]=np.sqrt(np.clip(g,0,1))
    save(Image.fromarray((A*255+.5).astype(np.uint8)),s+'-light.webp',78)
