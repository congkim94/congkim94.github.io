# Nordicdots Model 99 G2, silver gloss, or black gloss for racket_black.py. One unit is 100 mm: 685 mm long, a beam of 23 mm, 16 by 20 strings.
from kit import *
start(); IS_BLACK=globals().get('IS_BLACK',False)
frame=mat('black gloss','#07070a',.1,coat=1) if IS_BLACK else mat('silver','#c6d0e4',.2,.5,coat=1); black=mat('black','#141416',.35,coat=.4); grip=mat('grip','#17171c',.7,bump=(70,.5)); st=mat('string','#47484c',.3); ink=mat('ink','#0d0e10',.45); print_=mat('print','#e6e8ec',.35) if IS_BLACK else ink; wh=mat('white','#fbfbf8',.4)
CY,A,B=5.17,1.235,1.625 # the middle of the head, and half its size, to the middle of the frame
def egg(t,k=0): return ((A+k)*math.cos(t)*(1+.03*math.sin(t)),CY+(B+k)*math.sin(t))
ring=lambda a,b,k=0,n=90:[egg(math.radians(a+(b-a)*i/n),k) for i in range(n+1)]
sweep('hoop',[egg(2*math.pi*i/200) for i in range(200)],lambda t:oval(.056,.115,24,2.7),frame,True)
# the arms go on where the head leaves off, and meet above the grip
for s in(1,-1):
    a=[egg(math.radians(q)) for q in(-14,-22,-30,-37)]
    way=spline([(s*x,y) for x,y in a]+[(s*x,y) for x,y in((.755,3.79),(.485,3.3),(.28,2.85),(.175,2.5),(.118,2.22),(.09,1.96))],10)
    sweep('arm',way,lambda t:oval(.056+.026*t**1.5,.115+.022*t,24,2.7),frame)
# the guard over the top, the slot for the strings along the sides, and the piece under the head
sweep('guard',ring(24,156,.056),lambda t:oval(.032*min(1,8*t,8*(1-t))+.004,.082,16,3),black)
for a,b in((-40,27),(153,220)): sweep('slot',ring(a,b,.05),lambda t:oval(.014,.034,12,3),black)
sweep('bridge',ring(244,296,-.0) and ring(245,295,.056),lambda t:oval(.03*min(1,6*t,6*(1-t))+.003,.075,14,3),black)
# strings, thin, with the two dots of the brand
R_=.0082
dots=lambda x,y: min(math.hypot(x,y-CY-.45),math.hypot(x,y-CY+.45))<.41
def line(p,q,over):
    n=110; run=[];kind=None
    for i in range(n+1):
        t=i/n; x=p[0]+(q[0]-p[0])*t; y=p[1]+(q[1]-p[1])*t; k=dots(x,y); z=over*R_*.7
        if kind is not None and k!=kind: run.append((x,y,z)); tube('s',run,R_,wh if kind else st,smooth=False,res=2); run=[]
        run.append((x,y,z)); kind=k
    tube('s',run,R_,wh if kind else st,smooth=False,res=2)
def hole(p,mid):
    d=math.hypot(p[0]-mid[0],p[1]-mid[1]); u=((mid[0]-p[0])/d,(mid[1]-p[1])/d); tube('g',[(p[0],p[1],0),(p[0]+u[0]*.085,p[1]+u[1]*.085,0)],.021,black,smooth=False,res=3)
for i in range(16):
    x=(i-7.5)*.118*(1+.022*abs(i-7.5)); top=max(ring(1,179,0,300),key=lambda p:-abs(p[0]-x)); low=max(ring(181,359,0,300),key=lambda p:-abs(p[0]-x)); line(low,top,1); hole(top,(x,CY)); hole(low,(x,CY))
for i in range(20):
    y=CY+(i-9.4)*.139*(1+.008*abs(i-9.4)); r=max(ring(-88,88,0,300),key=lambda p:-abs(p[1]-y)); l=max(ring(92,268,0,300),key=lambda p:-abs(p[1]-y)); line(l,r,-1); hole(r,(0,y)); hole(l,(0,y))
# the grip: eight sides, as wide as the frame above it, a little flared at its end
def eight(y,w,d): 
    p=[]; c_=[(w,d*.45),(w*.55,d),(-w*.55,d),(-w,d*.45),(-w,-d*.45),(-w*.55,-d),(w*.55,-d),(w,-d*.45)]
    for a,b in zip(c_,c_[1:]+c_[:1]): p+=[(a[0]+(b[0]-a[0])*k,y,a[1]+(b[1]-a[1])*k) for k in(.12,.5,.88)]
    return p
loft('grip',[eight(y,w,w*.88) for y,w in((0,.17),(.02,.205),(.07,.212),(.16,.205),(.27,.184),(.42,.174),(1.0,.17),(1.9,.17),(1.98,.166))],grip)
loft('collar',[eight(y,w,w*.88) for y,w in((1.9,.174),(1.905,.186),(2.03,.186),(2.035,.178))],black)
for i in range(11):
    y=.33+i*.146
    tube('wrap',[(p[0],y+.07*(1-p[0]/.175)*.5,p[2]) for p in eight(0,.173,.153)[3:9]],.0045,ink,smooth=False,res=2); tube('wrap2',[(p[0],y+.035*(1-p[0]/.175),p[2]) for p in (eight(0,.173,.153)[8:15])],.0045,ink,smooth=False,res=2)
# what is written on it: large inside the head, on an arm, and the number above the grip
F='/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'
def inside(s,size,a0,step,k=-.0585):
    for i,ch in enumerate(s):
        a=math.radians(a0-i*step); x,y=egg(a,k); u,v=egg(a-.01,k); o=text(ch,size,print_,(x,y,0),font=F,d=.0015)
        ax=Vector((u-x,v-y,0)).normalized(); up=Vector((0,0,1)); o.rotation_euler=Matrix((ax,up,ax.cross(up))).transposed().to_euler()
inside('nordicdots',.27,39,5.1)
def on(s,size,x,y,ang,z=.146): text(s,size,print_,(x,y,z),(0,0,math.radians(ang)),F,.002,1.02)
n_=10; path=[(-.60,3.37),(-.27,2.56)]
word='nordicdots'
arm=spline([(-.755,3.79),(-.485,3.3),(-.28,2.85),(-.175,2.5)],30)
for i,ch in enumerate(word):
    y=3.4-i*.082; x=min(arm,key=lambda p:abs(p[1]-y)); j=arm.index(x); nx=arm[min(j+3,len(arm)-1)]; on(ch,.14,x[0],x[1],math.degrees(math.atan2(nx[1]-x[1],nx[0]-x[0])))
on('99',.115,-.115,2.2,0)
if IS_BLACK: # small, down the left side of the head
    for i,ch in enumerate('model 99'): a=math.radians(203+i*2.7); (x,y),(u,v)=egg(a),egg(a+.01); on(ch,.095,x,y,math.degrees(math.atan2(v-y,u-x)),.1165)
group((-8,36,0)); shoot('racket_black' if IS_BLACK else 'racket',1.55,rim=1.6)
