# Grows broadleaf trees by space colonization, and writes wood and leaves as triangle meshes.
import numpy as np, os, time
from scipy.spatial import cKDTree

WORK = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'work') + '/'
os.makedirs(WORK, exist_ok=True)

def clumps(rng, height, width, bole, n):
    """The crown: a dome of rounded masses of foliage, as a big open-grown tree has."""
    out=[]
    mid=bole+(height-bole)*0.48
    golden=np.pi*(3-5**.5)
    for i in range(n):
        u=(i+.5)/n; el=np.arcsin(np.clip(-.50+1.46*u,-1,1)); az=i*golden+rng.uniform(-.4,.4)
        r=np.array([np.cos(el)*np.cos(az)*width*.5*.71, np.cos(el)*np.sin(az)*width*.5*.71, mid+np.sin(el)*(height-bole)*.5*.78])*np.array([rng.uniform(.86,1.1)]*2+[1])
        s=width*rng.uniform(.12,.185)
        out.append((r*np.array([1,1,1]),np.array([s*1.18,s*1.18,s*.80])))
    out.append((np.array([0,0,mid+.1*height]),np.array([width*.2]*3)))
    return out

def colonize(rng, pts, bole, step, reach, kill, masses=(), limit=60000):
    # the trunk, then a limb out to every mass of leaves, each leaving the wood that is nearest below it
    nodes=[np.array([0,0,0.])]; parent=[-1]; bend=rng.uniform(-1,1,2)
    top=max(m[0][2] for m in masses)*.72 if len(masses) else bole
    while nodes[-1][2]<top:
        z=nodes[-1][2]; nodes.append(nodes[-1]+step*np.array([bend[0]*.16*np.sin(z*.8)+rng.normal(0,.06),bend[1]*.16*np.cos(z*.7)+rng.normal(0,.06),1])); parent.append(len(nodes)-2)
    for c,_ in sorted(masses,key=lambda m:np.hypot(m[0][0],m[0][1])+.3*m[0][2]):
        N=np.array(nodes); d=np.linalg.norm(N-c,axis=1); low=(N[:,2]>=bole*rng.uniform(.95,1.3))&(N[:,2]<c[2]-.34*np.hypot(c[0]-N[:,0],c[1]-N[:,1])-.1)
        i=int(np.argmin(np.where(low,d,1e9))) if low.any() else int(np.argmin(np.abs(N[:len(N)]-[0,0,bole*1.1]).sum(1)))
        at=N[i]; way=np.array([*(c-at)[:2],0]); way=way/(np.linalg.norm(way)+1e-6)*.9+np.array([0,0,.55]); last=i; sw=rng.normal(0,1,3)
        for k in range(200):
            to=c-at; L=np.linalg.norm(to)
            if L<step*1.5 or k*step>1.5*np.linalg.norm(c-N[i]): break # there, or going round in circles
            way=way/np.linalg.norm(way)+to/L*(.16+.5*np.exp(-L))+.13*np.sin(k*.5+sw*3)*np.array([1,1,.6])+rng.normal(0,.07,3); way/=np.linalg.norm(way); at=at+way*step; nodes.append(at); parent.append(last); last=len(nodes)-1
    nodes=np.array(nodes); parent=np.array(parent); alive=np.ones(len(pts),bool); wayd=np.zeros((len(nodes),3)); wayd[:,2]=1; q=parent>=0; wayd[q]=nodes[q]-nodes[parent[q]]; wayd/=np.linalg.norm(wayd,axis=1,keepdims=True)+1e-9
    kids=np.zeros(len(nodes),int)
    for it in range(400):
        tree=cKDTree(nodes); P=pts[alive]
        if len(P)==0: break
        d,i=tree.query(P,distance_upper_bound=reach)
        ok=np.isfinite(d)
        if not ok.any(): break
        v=(P[ok]-nodes[i[ok]]); v/=np.linalg.norm(v,axis=1,keepdims=True)
        acc=np.zeros((len(nodes),3)); np.add.at(acc,i[ok],v); cnt=np.bincount(i[ok],minlength=len(nodes))
        g=np.where((cnt>0)&(kids<4))[0]
        if len(g)==0: break
        dirn=acc[g]/cnt[g,None]+.55*wayd[g]+np.array([0,0,.10])+rng.normal(0,.22,(len(g),3)); dirn/=np.linalg.norm(dirn,axis=1,keepdims=True)
        new=nodes[g]+dirn*step
        dd,_=tree.query(new); keep=dd>step*.35; g=g[keep]; new=new[keep]; dirn=dirn[keep]
        if len(g)==0: break
        kids[g]+=1; nodes=np.vstack([nodes,new]); parent=np.concatenate([parent,g]); wayd=np.vstack([wayd,dirn]); kids=np.concatenate([kids,np.zeros(len(g),int)])
        kd=cKDTree(new); dk,_=kd.query(pts); alive&=dk>kill
        if len(nodes)>limit: break
    return nodes,parent,wayd

def radii(nodes,parent,tip,power):
    n=len(nodes); a=np.zeros(n); kids=np.bincount(parent[parent>=0],minlength=n)
    for i in range(n-1,-1,-1):
        if kids[i]==0: a[i]=tip**power
        if parent[i]>=0: a[parent[i]]+=a[i]
    return a**(1/power),kids

def tubes(nodes,parent,r):
    V=[];F=[];base=0
    for sides,sel in ((9,r>.05),(6,(r<=.05)&(r>.014)),(3,r<=.014)):
        c=np.where(sel&(parent>=0))[0]; p=parent[c]
        a=nodes[p]; b=nodes[c]; d=b-a; L=np.linalg.norm(d,axis=1,keepdims=True)+1e-9; d=d/L
        u=np.cross(d,np.where(np.abs(d[:,2:3])>.9,[[1.,0,0]],[[0,0,1.]])); u/=np.linalg.norm(u,axis=1,keepdims=True); w=np.cross(d,u)
        t=np.arange(sides)*2*np.pi/sides; ring=u[:,None]*np.cos(t)[None,:,None]+w[:,None]*np.sin(t)[None,:,None]
        ra=np.minimum(r[p],r[c]*1.35)[:,None,None]; rb=r[c][:,None,None]
        v=np.concatenate([(a-d*r[c][:,None]*.4)[:,None]+ring*ra,(b+d*r[c][:,None]*.4)[:,None]+ring*rb],1).reshape(-1,3)
        k=np.arange(sides); k2=(k+1)%sides; f=np.concatenate([np.stack([k,k2,k2+sides],1),np.stack([k,k2+sides,k+sides],1)])
        F.append((f[None]+np.arange(len(c))[:,None,None]*2*sides).reshape(-1,3)+base); V.append(v); base+=len(v)
    return np.concatenate(V).astype(np.float32),np.concatenate(F).astype(np.int32)

def foliage(rng,nodes,parent,wayd,r,count,size,masses,thin):
    c=np.where((r<thin)&(parent>=0))[0]; pick=rng.choice(c,count); t=rng.uniform(0,1,(count,1))
    at=nodes[parent[pick]]*(1-t)+nodes[pick]*t+rng.normal(0,size*.75,(count,3))
    # turned to the sky and out of the mass it belongs to, and every which way a little
    M=np.array([m[0] for m in masses]); near=cKDTree(M).query(at)[1]; out=at-M[near]; out/=np.linalg.norm(out,axis=1,keepdims=True)+1e-6
    n=out*.55+np.array([0,0,.62])+rng.normal(0,.42,(count,3)); n/=np.linalg.norm(n,axis=1,keepdims=True)
    a=rng.normal(0,1,(count,3))+out*.6+np.array([0,0,-.55]); a-=n*(a*n).sum(1,keepdims=True); a/=np.linalg.norm(a,axis=1,keepdims=True); b=np.cross(n,a)
    L=size*rng.uniform(.72,1.25,(count,1)); W=L*.36
    v=np.stack([at,at+a*L*.42+b*W+n*L*.09,at+a*L-n*L*.10,at+a*L*.42-b*W+n*L*.09,at+a*L*.45],1).reshape(-1,3)
    f=np.array([[0,1,4],[1,2,4],[2,3,4],[3,0,4]]); F=(f[None]+np.arange(count)[:,None,None]*5).reshape(-1,3)
    tone=np.repeat(rng.uniform(0,1,count),5)
    return v.astype(np.float32),F.astype(np.int32),tone.astype(np.float32),at

def shoots(rng,nodes,parent,wayd,r,count,long,thin):
    """the last fine twigs, which only show once the leaves are gone"""
    c=np.where((r<thin)&(parent>=0))[0]; pick=rng.choice(c,count); at=nodes[pick]; w=wayd[pick]+rng.normal(0,.55,(count,3))+np.array([0,0,.18]); w/=np.linalg.norm(w,axis=1,keepdims=True); V=[at];R=[np.full(count,.0062)]; L=long*rng.uniform(.5,1.4,(count,1))
    for q in range(3): w=w+rng.normal(0,.22,(count,3))+np.array([0,0,.05]); w/=np.linalg.norm(w,axis=1,keepdims=True); V.append(V[-1]+w*L/3); R.append(np.full(count,.0062-.0014*(q+1)))
    n=np.concatenate(V); p=np.concatenate([np.full(count,-1)]+[np.arange(count)+count*q for q in range(3)]); return tubes(n,p,np.concatenate(R))
def caps(nodes,parent,r):
    """snow on every branch that is not too steep: a soft ridge, deeper on the thicker ones"""
    c=np.where(parent>=0)[0]; a=nodes[parent[c]]; b=nodes[c]; d=b-a; flat=np.hypot(d[:,0],d[:,1])/(np.linalg.norm(d,axis=1)+1e-9); k=flat>.42; c,a,b,flat=c[k],a[k],b[k],flat[k]; w=np.sin(a[:,0]*5+a[:,1]*4)*.5+.5
    q=(.020+.55*np.minimum(r[c],.10))*(.55+.65*flat)*(.5+.8*w); up=np.stack([q*0,q*0,r[c]*.75+q*.45],1); n=np.concatenate([a+up,b+up]); p=np.concatenate([np.full(len(a),-1),np.arange(len(a))]); return tubes(n,p,np.concatenate([q,q]))
def tree(name,seed,height,width,bole,masses,points,step,reach,kill,tip,leaves,leaf,power=2.25,thin=.012):
    t=time.time(); rng=np.random.default_rng(seed); M=clumps(rng,height,width,bole,masses)
    P=[]
    for c,s in M:
        n=int(points/len(M)); d=rng.normal(0,1,(n,3)); d/=np.linalg.norm(d,axis=1,keepdims=True); P.append(c+d*s*(rng.uniform(.25,1,(n,1))**.55))
    P=np.concatenate(P); P=P[P[:,2]>bole*.75]
    nodes,parent,wayd=colonize(rng,P,bole,step,reach,kill,M); r,kids=radii(nodes,parent,tip,power)
    r*=1+.5*np.exp(-nodes[:,2]/.5)*(r>r.max()*.5) # the root flare
    wv,wf=tubes(nodes,parent,r); lv,lf,tone,at=foliage(rng,nodes,parent,wayd,r,leaves,leaf,M,thin)
    ex={}
    if name.startswith('main'): sv,sf=shoots(rng,nodes,parent,wayd,r,26000,.42,.0075); cv,cf=caps(nodes,parent,r); ex=dict(sv=sv,sf=sf,cv=cv,cf=cf)
    np.savez(f'{WORK}{name}.npz',wv=wv,wf=wf,lv=lv,lf=lf,tone=tone,**ex)
    print(name,'nodes',len(nodes),'tips',int((kids==0).sum()),'trunk cm',round(200*r[1]),'wood tris',len(wf),'leaves',leaves,'s',round(time.time()-t,1))
if __name__=='__main__':
    tree('main',77, # the best looking of seven
        9.0,10.6,1.45,16,21000,.17,1.7,.25,.0040,150000,.092,power=2.05,thin=.0085)
    for i in range(3): tree(f'far{i}',20+i,9+i,8.5+i*.8,1.2,11,1500,.5,3,.8,.02,5200,.42,thin=.06)
