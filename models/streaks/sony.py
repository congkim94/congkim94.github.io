# Sony WH-1000XM4, black, with both cups turned flat.
from kit import *
start()
body=mat('body','#1d1e20',.5,bump=(220,.05)); cup=mat('cup','#17181a',.46); plate=mat('plate','#212224',.55,bump=(260,.06)); pad=mat('pad','#121214',.62,bump=(60,.12)); gap=mat('gap','#030304',.9); cop=mat('copper','#d98f62',.28,.9); edge=mat('edge','#3a3b3e',.35,.2)
K=250
for s in(1,-1):
    X=lambda x:s*(x-500)/K
    Y=lambda y:(500-y)/K
    def disc(cx,cy,a,b,turn,prof,m,n=120): # prof: (part of its size, z), from its back to its front
        t=math.radians(turn); v=[];f=[];k=len(prof)
        for i in range(n):
            u=2*math.pi*i/n
            for q,z in prof:
                x,y=a*q*math.cos(u),b*q*math.sin(u); v.append((X(cx+x*math.cos(t)-y*math.sin(t)),Y(cy+x*math.sin(t)+y*math.cos(t)),z))
        for i in range(n):
            j=(i+1)%n
            for q in range(k-1): f.append((i*k+q,j*k+q,j*k+q+1,i*k+q+1))
        return mesh('disc',v,f,m)
    disc(252,759,240,216,76,[(.55,-.62),(.9,-.62),(.985,-.55),(1,-.42),(.985,-.28),(.95,-.24)],pad)
    disc(252,759,238,215,76,[(.93,-.26),(.97,-.24),(1,-.17),(1,-.08),(.975,.02),(.93,.08),(.86,.1)],cup)
    disc(257,773,199,186,76,[(1.02,.085),(1.02,.12),(1.0,.135),(.972,.125),(.965,.07),(.955,.07),(.95,.12),(.93,.145),(.8,.18),(.0,.2)],cup)
    disc(257,773,199,186,76,[(1.022,.115),(1.012,.142),(.99,.146),(.975,.128)],edge)
    disc(264,777,143,143,0,[(1.03,.14),(1.0,.2),(.985,.255),(.95,.285),(.9,.293),(.0,.3)],plate)
    # the arm that holds the cup
    arm=spline([(185,470),(205,503),(238,529),(322,568),(385,616),(417,655)],6)+spline([(410,671),(396,668),(330,611),(240,584),(155,601),(98,660),(73,745),(88,835),(131,897)],7)+spline([(124,907),(112,898),(58,815),(29,712),(41,640),(76,580),(84,550),(75,519)],6)
    flat('arm',[(X(x),Y(y)) for x,y in(arm if s>0 else arm[::-1])],.13,body,(0,0,.1),bevel=.025)
    # a dark line where the cup turns in it
    tube('gap',[(X(x),Y(y),.17) for x,y in spline([(410,674),(396,671),(330,614),(240,587),(156,604),(101,662),(76,745),(91,834),(134,896)],7)],.014,gap,smooth=False,res=3)
    q=math.radians(-20)*s
    slab('vent',.19,.068,.05,.034,cop,(X(182),Y(628),.2),.008,rot=(math.radians(-6),0,-q)); slab('slot',.145,.03,.052,.015,gap,(X(182),Y(628),.203),.003,rot=(math.radians(-6),0,-q))
    text('SONY',.128,cop,(X(143),Y(531),.196),(0,0,math.radians(25)*s),'/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf',.004,1.08)
    # the band below its padded part
    low=spline([(131,500),(130,440),(136,370),(159,285),(193,217),(213,190)],10)
    if s<0: low=low[::-1]
    sweep('low',[(X(x),Y(y)) for x,y in low],lambda t:oval(.13,.3,28,3),body,z=-.22)
    tube('line',[(X(x-s*0+8),Y(y),.083) for x,y in(low if s>0 else low)][3:-6],.005,gap,smooth=False,res=2)
    j=spline([(213,190),(226,176),(238,164)],6); j=j if s>0 else j[::-1]
    sweep('joint',[(X(x),Y(y)) for x,y in j],lambda t:oval(.121,.29,28,3),body,z=-.22)
    for x,y,a in((213,190,51),(238,164,46)):
        slab("cut",.236,.012,.588,.004,gap,(X(x),Y(y),-.22),.002,rot=(0,0,-math.radians(90-a)*s))
c=spline([(238,164),(310,108),(400,71),(500,57),(600,71),(690,108),(762,164)],16)
wide=lambda t:.119+.079*math.sin(math.pi*t)**.55
sweep('pad',[((x-500)/K,(500-y)/K) for x,y in c],lambda t:oval(wide(t),.33,32,2.5),pad,z=-.22)
top=spline([(222,152),(300,85),(400,48),(500,37),(600,48),(700,85),(778,152)],16)
tube('seam',[((x-500)/K,(500-y)/K,.075) for x,y in top],.007,gap,smooth=False,res=2)
group((-9,10,0)); shoot('sony',1.7,rim=2.6)
