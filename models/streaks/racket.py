from kit import *
start()
silver=mat('silver','#c9ccd2',.22,.35,coat=1); black=mat('black','#17181a',.4,coat=.3); grip=mat('grip','#1c1c1e',.75,bump=(60,.5)); st=mat('string','#55565a',.35); ink=mat('ink','#101114',.5); wh=mat('white','#f5f5f2',.45)
cy=5.05;a=1.27;b=1.68
egg=lambda t,k=0:((a+k)*math.cos(t)*(1-.05*math.sin(t)*-1 if False else 1+.045*math.sin(t)),cy+(b+k)*math.sin(t))
sweep('hoop',[egg(2*math.pi*i/160) for i in range(160)],lambda t:oval(.075,.125,20,2.6),silver,True)
sweep('guard',[egg(math.radians(20+140*i/60),.07) for i in range(61)],lambda t:oval(.03,.06,12),black)
sweep('guard2',[egg(math.radians(200+140*i/60),-.075) for i in range(61)],lambda t:oval(.02,.05,12),black)
for s in(1,-1):
    top=egg(math.radians(-44) if s>0 else math.radians(224))
    p=spline([(top[0]+s*.0,top[1]+.02),(s*.62,3.05),(s*.3,2.45),(s*.135,2.05),(s*.1,1.7)],14)
    sweep('arm',p,lambda t:oval(.085+.02*t,.125,20,2.6),silver)
slab('neck',.36,.5,.25,.05,silver,(0,1.98,0),.06)
# strings
def stencil(x,y): return math.hypot(x,(y-cy-.45))<.4 or math.hypot(x,(y-cy+.4))<.4
def line(p,q,sg):
    n=70; run=[];kind=None
    for i in range(n+1):
        t=i/n; x=p[0]+(q[0]-p[0])*t; y=p[1]+(q[1]-p[1])*t; k=stencil(x,y)
        if kind is not None and k!=kind: run.append((x,y,0)); tube('s',run,.0135,wh if kind else st,smooth=False,res=2); run=[]
        run.append((x,y,0)); kind=k
    tube('s',run,.0135,wh if kind else st,smooth=False,res=2)
for i in range(16):
    x=(i-7.5)*.137*(1+.012*abs(i-7.5)); h=b*math.sqrt(max(0,1-(x/a)**2)); line((x,cy-h),(x,cy+h),1)
for i in range(20):
    y=(i-9.5)*.152; w=a*math.sqrt(max(0,1-(y/b)**2))*(1+.045*y/b); line((-w,cy+y),(w,cy+y),1)
# handle
oct_=lambda r,x:[(r*x*math.cos(math.radians(22.5+45*i)),r*math.sin(math.radians(22.5+45*i))) for i in range(8)]
prof=[(0,.24),(.06,.245),(.14,.215),(.3,.185),(1.0,.18),(1.85,.18),(1.95,.165)]
def rr(y,r): return [(x,y,z) for x,z in oval(r,r*.86,24,2.8)]
loft('handle',[rr(y,r) for y,r in prof],grip)
for i in range(11):
    y=.22+i*.158; tube('wrap',[(math.cos(u)*.186,y+.1*(1-u/math.pi),math.sin(u)*.162) for u in [math.pi*k/12 for k in range(13)]],.011,black)
loft('collar',[rr(1.9,.195),rr(2.0,.19)],black)
import mathutils
def put(s,size,x,y,ang,m): text(s,size,m,(x,y,.135),(0,0,math.radians(ang)),SANS,.002,1.0)
put('nordicdots',.15,-.545,2.88,-61,ink); put('99',.1,0,2.13,0,ink)
group((-14,20,0)); shoot('racket',1.15)
