from kit import *
start()
gr=mat('grey','#ecebe8',.92,sheen=.3,bump=(120,.5),noise=(85,'#9c9c9b')); bk=mat('black','#1b1b1c',.95,sheen=.5,bump=(60,.5)); red=mat('red','#f2574d',.55); cup=mat('cup','#626266',.95,sheen=.4,bump=(90,.5),noise=(60,'#38383c')); wh=mat('w','#ffffff',.5)
RX,RZ=1.55,1.12
def band(t): return (RX*math.sin(t),RZ*math.cos(t))
def edges(t):
    a=abs(math.atan2(math.sin(t),math.cos(t))) # 0 in front, pi behind
    s=RX*a; top=.46-.05*min(1,a/2.2); bot=-.46
    notch=.35*math.exp(-(s/.27)**4) ; lobes=-.1*math.exp(-((s-.62)/.4)**2)
    k=min(1,max(0,(a-.75)/.95)); k=k*k*(3-2*k)
    return top*(1-k)+.27*k, (bot+notch+lobes)*(1-k)-.02*k*0-.21*k
def strip(name,t0,t1,n,m,out,inn_,shrink=0,round_=True):
    rings=[]
    for i in range(n+1):
        t=t0+(t1-t0)*i/n; x,z=band(t); d=math.hypot(x/RX**2,z/RZ**2); nx,nz=x/RX**2/d,z/RZ**2/d; hi,lo=edges(t); hi-=shrink; lo+=shrink; r=[]
        for a,b in oval(1,1,28,5): 
            o_=inn_+(out-inn_)*(a+1)/2; y=(hi+lo)/2+(hi-lo)/2*b; r.append((x+nx*o_,y,z+nz*o_))
        rings.append(r)
    return loft(name,rings,m)
strip('in',-math.pi,math.pi,220,bk,.0,-.075); strip('face',-1.72,1.72,200,gr,.05,-.02,.022); strip('tab',2.2,3.5,60,bk,.07,-.02,.02)
for s in(1,-1):
    a=s*.42; x,z=band(a)
    o=lathe('cup',[(0,.03),(.45,.02),(.45,.0),(.17,-.02),(.2,-.18),(.3,-.23),(.4,-.19),(.47,-.08),(.45,.02)],cup,56,(x*.97,.1,z-.09),(0,a*.8,0)); o.scale=(1.14,1.2,1.15)
def on(u,v,g=.056): # u along the front, px-like units, v up
    t=u/RX; x,z=band(t); d=math.hypot(x/RX**2,z/RZ**2); return (x+x/RX**2/d*g,v,z+z/RZ**2/d*g)
# the mark: a wing-like arc
up=spline([(-.42,-.05),(-.33,.045),(-.2,.1),(0,.115),(.2,.1),(.33,.045),(.42,-.05)],8); lo=spline([(.42,-.05),(.3,-.035),(.2,-.03),(.12,-.085),(0,-.125),(-.12,-.085),(-.2,-.03),(-.3,-.035),(-.42,-.05)],6)
n=48; v=[];f=[]
def at(p,x):
    for (a,b),(c,d) in zip(p,p[1:]):
        if min(a,c)<=x<=max(a,c): return b+(d-b)*((x-a)/((c-a) or 1))
    return -.05
for i in range(n+1):
    x=-.418+.836*i/n; v+=[on(x*1.15,at(up,x)*1.0+.175),on(x*1.15,at(lo,x)*1.0+.175)]
f=[(2*i,2*i+1,2*i+3,2*i+2) for i in range(n)]; m=mesh('mark',v,f,red); q=m.modifiers.new('s','SOLIDIFY'); q.thickness=.012
tg=slab('tag',.44,.17,.03,.02,red,(.12,.33,-RZ-.0),.005); text('manta sleep',.068,wh,(.12,.335,-RZ+.02),font=SANS)
group((27,17,0)); shoot('manta',1.3,rim=1.5)
