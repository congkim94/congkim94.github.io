# Cumulus over the hills, as a real volume: python clouds.py [scale]
# Writes how much of the sky it hides, and how it is lit by the sky and by each sun, so that the page can color it.
import numpy as np, numba as nb, math, os, sys, time
from PIL import Image
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'work') + '/'; k=float(sys.argv[1]) if len(sys.argv)>1 else 1.; t0=time.time()
W,H,Z=round(1400*k),round(440*k),round(230*k); rng=np.random.default_rng(int(sys.argv[2]) if len(sys.argv)>2 else 5)
# a cloud is a flat base with towers of puffs on it, each smaller than what it grew from
P=[]
def puff(x,y,z,r,deep):
    P.append((x,y,z,r))
    if deep==0 or r<5: return
    for _ in range(rng.integers(4,7)):
        a=rng.uniform(0,2*np.pi); e=np.arcsin(rng.uniform(.0,1)); q=r*rng.uniform(.36,.66); puff(x+np.cos(a)*np.cos(e)*r*.92,y+np.sin(e)*r*.74,z+np.sin(a)*np.cos(e)*r*.8,q,deep-1)
def cloud(x,y,wide,tall,n,towers=()):
    """wide and flat below, heaped in the middle, a few towers, and thin at the ends"""
    BASE.append((x,y,wide))
    for i in range(n):
        u=(i+.5)/n*2-1+rng.uniform(-.8,.8)/n; top=tall*(.25+.75*(1-abs(u)**1.5))*rng.uniform(.55,1.0)
        for c,w,t in towers: top=max(top,tall*t*np.exp(-((u-c)/w)**2)*rng.uniform(.85,1.05))
        r=max(min(top*.52,wide*.24),5); h=r*.15
        puff(x+u*wide,y+h,115+rng.uniform(-24,24)*min(1,tall/70),r,2)
        while h+r*1.1<top: h+=r*.8; r*=.82; puff(x+u*wide+rng.uniform(-.25,.25)*r,y+h,115+rng.uniform(-10,10),r,2)
BASE=[]
# far off and low, one behind the other, then a few nearer and higher
for x,y,w,t,n in ((40,18,70,15,9),(190,24,95,22,10),(360,14,60,12,8),(520,26,110,24,12),(700,17,70,14,9),(860,28,90,20,10),(1010,15,60,12,8),(1150,24,100,22,11),(1320,19,70,15,9)): cloud(x+rng.uniform(-15,15),y,w,t,n)
cloud(150,64,120,58,11,((-.2,.28,1.15),)); cloud(520,82,150,84,12,((.15,.25,1.2),(-.4,.2,.8))); cloud(900,70,105,50,10,((.1,.3,1.1),)); cloud(1230,96,165,92,13,((-.25,.22,1.2),(.3,.25,.9)))
cloud(330,190,62,17,8); cloud(760,215,80,20,9); cloud(1050,205,50,13,7)
P=np.array(P,np.float32); P[:,0]%=1400; print('puffs',len(P))
def tile(n,seed): # a slope for every point of a grid. Noise made of slopes has no blocks in it, and this repeats.
    g=np.random.default_rng(seed).normal(0,1,(n,n,n,3)); return (g/np.linalg.norm(g,axis=3,keepdims=True)).astype(np.float32)
N=[tile(64,i) for i in range(5)]
@nb.njit(fastmath=True)
def look(g,x,y,z):
    n=g.shape[0]; i,j,l=math.floor(x),math.floor(y),math.floor(z); a,b,c=x-i,y-j,z-l; u=a*a*a*(a*(a*6-15)+10); v=b*b*b*(b*(b*6-15)+10); w=c*c*c*(c*(c*6-15)+10); s=0.
    for p in range(2):
        for q in range(2):
            for r in range(2):
                h=g[(i+p)%n,(j+q)%n,(l+r)%n]; s+=(u if p else 1-u)*(v if q else 1-v)*(w if r else 1-w)*(h[0]*(a-p)+h[1]*(b-q)+h[2]*(c-r))
    return s
@nb.njit(parallel=True,fastmath=True)
def fill(W,H,Z,k,P,g):
    V=np.zeros((W,H,Z),np.float32)
    for i in nb.prange(W):
        x=i/k; m=0; near=np.empty((len(P),4),np.float32)
        for p in range(len(P)):
            d=abs(P[p,0]-x); d=min(d,1400-d)
            if d<P[p,3]+18: near[m,0]=d; near[m,1]=P[p,1]; near[m,2]=P[p,2]; near[m,3]=P[p,3]; m+=1
        if m==0: continue
        for j in range(H):
            y=j/k
            for l in range(Z):
                z=l/k; s=0.
                for p in range(m):
                    q=near[p,3]-math.sqrt(near[p,0]**2+(near[p,1]-y)**2+(near[p,2]-z)**2)
                    s+=math.exp(min(q,60.)/3.2)
                if s<=1e-4: continue
                s=3.2*math.log(s) # the puffs melt into each other
                if s<-14: continue
                f=64/1400 # cells that repeat with the picture
                n=0.; a=.5; o=1
                for q in range(5):
                    v=look(g[q],x*f*o*1.,y*f*o*1.15,z*f*o); n+=a*(1-min(abs(v)*2.6,1.)); a*=.55; o*=2
                s+=(n-.62)*22
                V[i,j,l]=min(max(s/7.,0.),1.)**1.3
    return V
V=fill(W,H,Z,k,P,np.array(N)); print('volume s',round(time.time()-t0,1),'full',round(float((V>0).mean()),3))
@nb.njit(parallel=True,fastmath=True)
def toward(V,dx,dy,dz,steps,first,grow):
    W,H,Z=V.shape; T=np.zeros(V.shape,np.float32)
    for i in nb.prange(W):
        for j in range(H):
            for l in range(Z):
                if V[i,j,l]<=0: continue
                s=0.; d=first*.5; h=first
                for q in range(steps):
                    a=int(i+dx*d)%W; b=int(j+dy*d); c=int(l+dz*d)
                    if b>=H or b<0 or c<0 or c>=Z: break
                    s+=V[a,b,c]*h; d+=h; h*=grow
                T[i,j,l]=s
    return T
@nb.njit(parallel=True,fastmath=True)
def gather(V,T,up,sig,cosv):
    W,H,Z=V.shape; out=np.zeros((H,W,2),np.float32)
    for i in nb.prange(W):
        for j in range(H):
            t=1.; c=0.
            for l in range(Z):
                v=V[i,j,l]
                if v<=0: continue
                e=1-math.exp(-sig*v); x=T[i,j,l]*sig
                if up: light=.42+.58*math.exp(-x*.045)
                else:
                    light=0.; a=1.; b=1.; g=.75
                    for o in range(7):
                        ph=(1-g*g)/(1+g*g-2*g*cosv)**1.5; ph=.62*ph+.38*(1-.09)/(1+.09+.6*cosv)**1.5
                        light+=a*min(ph,3.2)*math.exp(-x*b); a*=.60; b*=.42; g*=.5
                    light*=.86*(1-.35*math.exp(-x*1.5-.2)) # a little darker where it is thin, as sugar is
                c+=t*e*light; t*=1-e
                if t<.004: break
            out[j,i,0]=1-t; out[j,i,1]=c
    return out
sig=.17/k*.5; SUNS={'am':(-84,14),'noon':(-98,47),'pm':(64,12)}; L={}
for n,(az,el) in SUNS.items():
    a,e=math.radians(az),math.radians(el); s=(math.sin(a)*math.cos(e),math.sin(e),math.cos(a)*math.cos(e)); L[n]=gather(V,toward(V,*s,26,1.2*k*2,1.17),False,sig,s[2])
L['sky']=gather(V,toward(V,.1,1.,-.15,22,1.2*k*2,1.2),True,sig,0.)
np.savez_compressed(D+'clouds.npz',a=L['sky'][::-1,:,0],**{n:v[::-1,:,1] for n,v in L.items()}); print('lit s',round(time.time()-t0,1),{n:round(float((v[...,1]/np.maximum(v[...,0],1e-3))[v[...,0]>.9].mean()),2) for n,v in L.items()})
if len(sys.argv)>3:
    a=L['sky'][::-1,:,:1]; bg=np.linspace(0,1,a.shape[0])[:,None,None]; sky=np.array([.10,.33,.75])*(1-bg)+np.array([.50,.74,.92])*bg
    def show(c,s,sc): return np.clip(sky*(1-a)+c[::-1,:,1:]*np.array(s)+L['sky'][::-1,:,1:]*np.array(sc),0,1)**(1/2.2)
    im=np.concatenate([show(L['noon'],(.85,.82,.76),(.22,.30,.42)),show(L['pm'],(1.1,.52,.24),(.16,.17,.30))],0); Image.fromarray((im*255).astype(np.uint8)).save(D+'clouds.png')
