from kit import *
start()
foam=mat('foam','#7f97a3',.82,bump=(120,.25)); core=mat('core','#1a1b1d',.45,coat=.3)
R=.7;L=1.65
# a grid of raised blocks around a hollow tube: wide ones, long ribs and small squares, as on the common ones
lathe('body',[(R-.075,-L),(R-.075,L)],foam,128); lathe('end',[(.49,L),(R-.1,L+.0),(R-.075,L-.02)],foam,128); lathe('end2',[(.49,-L),(R-.1,-L),(R-.075,-L+.02)],foam,128)
def block(a0,a1,z0,z1,h=.075):
    n=max(2,int((a1-a0)/.05)); v=[];f=[];e=.018
    for (r,g) in((R-.085,0),(R-.02,.0),(R-.075+h,e)):
        for i in range(n+1):
            a=a0+g/R+(a1-a0-2*g/R)*i/n
            for z in(z0+g,z1-g): v.append((r*math.cos(a),r*math.sin(a),z))
    k=2*(n+1)
    for i in range(n): f.append((2*k+2*i,2*k+2*i+2,2*k+2*i+3,2*k+2*i+1))
    loop=[2*i for i in range(n+1)]+[2*i+1 for i in range(n,-1,-1)]
    for l in(0,1):
        for a,b in zip(loop,loop[1:]+loop[:1]): f.append((l*k+a,l*k+b,(l+1)*k+b,(l+1)*k+a))
    mesh('blk',v,f,foam,False)
S_=2*math.pi/12
for s in range(12):
    a=s*S_
    if s%3==0:
        for i in range(8): block(a+.03,a+S_-.03,-L+.03+i*.412,-L+.03+i*.412+.36)
    elif s%3==1:
        for j in range(3): block(a+.02+j*.17,a+.02+j*.17+.13,-L+.03,L-.03)
    else:
        for j in range(2):
            for i in range(14): block(a+.02+j*.26,a+.02+j*.26+.21,-L+.03+i*.2355,-L+.03+i*.2355+.185)
lathe('core',[(.49,-L-.01),(.5,-L-.01),(.5,L+.012),(.44,L+.012),(.43,L),(.43,-L),(.44,-L-.012),(.49,-L-.012)],core,96)
group((0,58,0)); 
for o in bpy.context.scene.objects:
    if o.name=='root': o.rotation_euler=(math.radians(-20),math.radians(62),math.radians(0))
shoot('roller',1)
