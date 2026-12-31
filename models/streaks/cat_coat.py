"""The cat's coat: python cat_coat.py <a photo of her face> <folder with body.npz>. Writes cat-coat.webp next to it.
What grows where, and in which color, was measured from photos of Cong's cat, which are not in here. The hairs lie the
way they grow. Her face is pulled over the model from the photo, without the light of that photo."""
import sys,numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter,map_coordinates,distance_transform_edt
from scipy.interpolate import RBFInterpolator
PHOTO,OUT=sys.argv[-2:]; N=1024
lin=lambda c:np.where(c<=.04045,c/12.92,((c+.055)/1.055)**2.4); srgb=lambda c:np.where(c<=.0031308,c*12.92,1.055*np.clip(c,1e-9,None)**(1/2.4)-.055)
hx=lambda h:lin(np.array([int(h[i:i+2],16)/255 for i in(1,3,5)])); sm=lambda v,a,b:(lambda t:t*t*(3-2*t))(np.clip((v-a)/(b-a),0,1))
def ramp(v,colors): v=np.clip(v,0,1)*(len(colors)-1); i=np.minimum(v.astype(int),len(colors)-2); u=(v-i)[...,None]; C=np.array([hx(c) for c in colors]); return C[i]*(1-u)+C[i+1]*u
def over(col,new,much): much=np.asarray(much)[...,None]; return col*(1-much)+new*much

# --- Every dot of the picture: where on her it is, which way that faces, and which way its hair lies.
d=np.load(f'{OUT}/body.npz'); inv=d['inv']; P,Nr,Fl=d['V'][inv],d['N'][inv],d['G'][inv]; uv=d['UV']*N-.5
pos,nrm,way,on=np.zeros((N,N,3)),np.zeros((N,N,3)),np.zeros((N,N,2)),np.zeros((N,N),bool)
for t in d['T']:
    a,b,c=uv[t]; x0,y0=np.maximum(np.floor(uv[t].min(0)).astype(int)-1,0); x1,y1=np.minimum(np.ceil(uv[t].max(0)).astype(int)+1,N-1); den=(b[1]-c[1])*(a[0]-c[0])+(c[0]-b[0])*(a[1]-c[1])
    if abs(den)<1e-9: continue
    X,Y=np.meshgrid(np.arange(x0,x1+1),np.arange(y0,y1+1)); l0=((b[1]-c[1])*(X-c[0])+(c[0]-b[0])*(Y-c[1]))/den; l1=((c[1]-a[1])*(X-c[0])+(a[0]-c[0])*(Y-c[1]))/den; e=.35/np.sqrt(abs(den)); m=(l0>=-e)&(l1>=-e)&(1-l0-l1>=-e)
    if not m.any(): continue
    L=np.stack([l0[m],l1[m],1-l0[m]-l1[m]],1); q=Y[m],X[m]; pos[q]=L@P[t]; nrm[q]=L@Nr[t]; on[q]=True
    w=(np.stack([b-a,c-a],1)@np.linalg.pinv(np.stack([P[t[1]]-P[t[0]],P[t[2]]-P[t[0]]],1))@(L@Fl[t]).T).T; way[q]=w/np.maximum(np.linalg.norm(w,axis=1,keepdims=True),1e-9)
i,j=distance_transform_edt(~on,return_distances=False,return_indices=True); pos,nrm,way=pos[i,j],nrm[i,j],way[i,j]; nrm/=np.maximum(np.linalg.norm(nrm,axis=2,keepdims=True),1e-9); x,y,z=np.moveaxis(pos,2,0)

# --- Clouds over her body, and hairs along the way they lie: thin ones, and strands of them.
def cloud(fine,seed):
    g=np.random.default_rng(seed).normal(size=(40,40,40,3)); g/=np.linalg.norm(g,axis=3,keepdims=True); q=pos*fine+20; i=np.floor(q).astype(int); u=q-i; w=u*u*u*(u*(u*6-15)+10); o=0
    for k in np.ndindex(2,2,2): k=np.array(k); h=g[tuple(np.moveaxis((i+k)%40,2,0))]; o=o+np.abs(1-k-w).prod(-1)*((u-k)*h).sum(-1)
    return o*1.6
def hairs(thick,reach,seed):
    n=np.random.default_rng(seed).normal(size=(N,N)); n=gaussian_filter(n,thick) if thick else n; s=np.zeros((N,N)); yy,xx=np.mgrid[0:N,0:N].astype(float)
    for sign in(1,-1):
        px,py=xx.copy(),yy.copy()
        for k in range(reach): i,j=np.clip(py.round().astype(int),0,N-1),np.clip(px.round().astype(int),0,N-1); s+=n[i,j]*(1-k/reach); px+=sign*way[i,j,0]; py+=sign*way[i,j,1]
    s-=s[on].mean(); return s/s[on].std()
thin,strand,lock=hairs(0,8,1),hairs(.9,12,2),hairs(2.2,18,3); big,mid,small=cloud(.85,11),cloud(2.1,12),cloud(4.6,13)
bump=lambda c,r:np.exp(-(((x-c[0])/r[0])**2+((y-c[1])/r[1])**2+((z-c[2])/r[2])**2))
head=sm(x,2.95,3.3)*sm(y,3.05,3.25); tail=sm(-x,2.05,2.4); legs=sm(-y,-1.75,-1.2); belly=sm(-nrm[...,1],.25,.8)*sm(y,1.3,1.6)*(1-head); behind=sm(-x,-1.7,-.2)
throat=np.clip(bump((2.72,2.95,0),(.42,.36,.75))*(1-head)+.6*bump((2.95,3.12,0),(.3,.22,.6)),0,1)

# --- Gray, with peach between it: a hair here and there in front, and more of it on her back, in soft patches.
shade=.375+.035*mid+.012*small+.02*lock+.045*strand+.07*thin
shade+=-.30*throat-.08*bump((3.15,4.25,0),(.42,.22,.42))-.08*bump((2.65,3.62,0),(.5,.25,.6))-.06*tail-.12*tail*sm(-x,3.2,4.6)-.08*sm(-y,-.45,-.05)-.1*sm(-y,-.3,-.12)*sm(x,2.2,2.4)+.07*belly+.13*bump((2.62,1.98,0),(.35,.26,.26))
peach=.24+.2*behind*(1-.6*legs)+.06*bump((.6,3.1,0),(2.6,.9,2))-.1*legs-.05*tail-.25*throat+.34*big+.2*mid+.05*small+.05*lock+.06*strand+.08*thin; peach=sm(peach,-.15,1.15)*.8
col=over(ramp(shade,['#1a1919','#383636','#5d5b5d','#878488','#b4b1b3']),ramp(shade+.02,['#211d1b','#463f3a','#706660','#9a8d82','#c0b1a2']),peach)
# What is hers alone: a pale bar over her chest up to her left shoulder, one peach paw, and a few spots on her legs.
line=y-(2.4-.5*z)+.07*mid+.02*strand; bar=np.exp(-(line/.16)**2)*sm(-z,-.24,.1)*sm(z,-.95,-.55)*sm(x,1.75,2.2)*sm(nrm[...,0],-.35,.2); bar=np.maximum(bar,.42*np.exp(-((y-2.55)/.1)**2-((z-.5)/.16)**2)*sm(x,2.0,2.4))
paw=.86*np.exp(-((y-.2)/.2)**2)*sm(z,.3,.42)*sm(x,1.75,2.0)*sm(nrm[...,2],.1,.75)*(1-sm(x,2.4,2.52)); spots=.4*bump((2.3,1.0,-.55),(.3,.16,.25))+.35*bump((-1.9,.95,.5),(.3,.14,.3))+.34*bump((-1.2,2.2,-.85),(.3,.2,.3))+.38*bump((1.2,2.1,.8),(.35,.15,.3))
mark=sm(np.clip(bar+paw+spots,0,1.2)+.1*strand+.12*thin+.05*lock,.12,.98); col=over(col,ramp(shade*.8+.24,['#56443a','#86705f','#ae947d','#cdb298','#e2ccb4']),mark*.95)
# Her ears: dark behind, and bare skin with a dark edge in front.
GRAY=['#1a1919','#383636','#5d5b5d','#878488','#b4b1b3']; ear=sm(y,4.26,4.4)*sm(np.abs(z),.26,.36)*sm(x,2.9,3.1); front=sm(nrm[...,0],.1,.45); edge=sm(y,4.5,4.64); back=ramp(shade*.5+.08,GRAY)
col=over(col,back,ear*(1-front)); col=over(col,ramp(.45+.1*strand+.06*thin,['#453a39','#665653','#8a746e']),ear*front*(1-.75*edge)); col=over(col,back,ear*front*edge*.75)

# --- Her face, from the photo: the same points on both, and the picture is pulled over them.
i=Image.open(PHOTO).convert('RGB'); k=i.width/1506; ph=lin(np.asarray(i.crop([int(v*k) for v in(470,500,950,980)]).resize((800,800),Image.LANCZOS)).astype(float)/255); white=hx('#c4c8d3'); ph=ph/(white/white.mean())**.7; ph=ph/np.maximum(gaussian_filter(ph.mean(2),62),1e-3)[...,None]
SAME=[((.285,3.81),(223,458)),((-.285,3.81),(502,470)),((.165,3.755),(272,492)),((-.165,3.755),(438,503)),((.395,3.875),(176,436)),((-.395,3.875),(556,440)),((0,3.74),(343,592)),((0,3.6),(345,662)),((.115,3.69),(296,607)),((-.115,3.69),(394,607)),((0,3.47),(345,714)),((0,3.26),(350,778)),((.74,3.75),(66,590)),((-.74,3.75),(738,560)),((.62,3.4),(130,720)),((-.62,3.4),(700,720)),((0,4.34),(400,228)),((.3,4.3),(275,240)),((-.3,4.3),(520,240)),((0,4.0),(372,400)),((.3,3.5),(215,680)),((-.3,3.5),(475,690)),((.72,4.15),(84,372)),((-.72,4.15),(694,392))]
sel=(head>.02)&(x>3.2)&(nrm[...,0]>.05)&(ear<.6); q=RBFInterpolator(np.array([a for a,_ in SAME]),np.array([b for _,b in SAME],float),kernel='thin_plate_spline',smoothing=.0005)(np.c_[z[sel],y[sel]]); face=np.zeros((N,N,3)); face[sel]=np.stack([map_coordinates(ph[...,c],[q[:,1],q[:,0]],order=1,mode='nearest') for c in range(3)],1)
inside=np.zeros((N,N)); inside[sel]=(q[:,0]>20)&(q[:,0]<780)&(q[:,1]>215)&(q[:,1]<790); face=np.clip(face,0,3.2)*hx('#626063').mean()*np.array([.98,.99,1.03]); g=face.mean(2,keepdims=True); col=over(col,g+(face-g)*.95,inside*sm(nrm[...,0],.16,.5)*sm(x,3.3,3.55)*(1-ear)*.94)
# The dark skin around her eyes, her nose, which is dark with pink in the middle, and the pads under her paws.
for s in(1,-1): r=np.sqrt(((z-s*.283)/1.25)**2+(y-3.81-.16*(np.abs(z)-.283))**2); col=over(col,hx('#141111'),1-sm(np.where((x>3.5)&(z*s>0),r,9),.098,.128))
col=over(col,hx('#3d3231'),np.exp(-((z/.13)**4+((y-3.675)/.07)**4))*sm(x,4.02,4.08)*.9); col=over(col,hx('#6d4b46'),np.exp(-((z/.034)**2+((y-3.615)/.035)**2))*sm(x,4.0,4.06)*.7)
col=over(col,hx('#4b3d3c'),sm(-nrm[...,1],.75,.95)*sm(-y,-.06,.02))
img=(np.clip(srgb(np.clip(col,0,1)),0,1)*255).round().astype(np.uint8); Image.fromarray(img).save(f'{OUT}/cat-coat.webp',quality=76,method=6); Image.fromarray(img).save(f'{OUT}/coat.png'); print('covered',on.mean().round(2),'mean',img[on].mean(0).round())
