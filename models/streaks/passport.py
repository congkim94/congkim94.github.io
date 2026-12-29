from kit import *
start()
cov=mat('cover','#1c2c4c',.62,bump=(70,.35)); pg=mat('pages','#ece4d0',.8); gold=mat('gold','#d9b36a',.28,.9)
slab('back',.88,1.25,.012,.035,cov,(0,0,-.035),.005,3); slab('pages',.855,1.215,.05,.03,pg,(-.005,0,0),.003,2)
slab('front',.88,1.25,.012,.035,cov,(0,0,.033),.005,3)
for i in range(5): slab('leaf',.858,1.219,.003,.03,pg,(-.004,0,-.02+i*.01),.001,1)
z=.041
def ring(r,w,y=0,sx=1): sweep('r',[(sx*r*math.cos(2*math.pi*i/72),y+r*math.sin(2*math.pi*i/72)) for i in range(72)],lambda t:oval(w,.0015,6),gold,True,z)
y0=.06
for r,w in((.215,.004),(.2,.0022)): ring(r,w,y0)
for sx in(.0,.38,.74):
    if sx: ring(.155,.0022,y0,sx)
    else: sweep('m',[(0,y0-.155),(0,y0+.155)],lambda t:oval(.0022,.0015,6),gold,z=z)
ring(.155,.0026,y0)
for q in(-.09,0,.09): w=math.sqrt(.155**2-q*q); sweep('p',[(-w,y0+q),(w,y0+q)],lambda t:oval(.0022,.0015,6),gold,z=z)
for s in(1,-1):
    for i in range(9):
        t=math.radians(-70+i*17); x=s*.25*math.cos(t); y=y0+.25*math.sin(t)
        flat('lf',[(.034*math.cos(u),.011*math.sin(u)) for u in [2*math.pi*k/12 for k in range(12)]],.002,gold,(x,y,z),(0,0,math.atan2(y-y0,x)+s*1.0),.0005)
F='/usr/share/fonts/truetype/dejavu/DejaVuSerif.ttf'
text('PASSPORT',.095,gold,(0,.42,z),(0,0,0),F,.001,1.15)
slab('c1',.12,.07,.002,.008,gold,(0,-.45,z),.0005); slab('c2',.108,.058,.003,.006,cov,(0,-.45,z),.0005); lathe('c3',[(0,0),(.02,0),(.02,.002),(0,.002)],gold,24,(0,-.45,z+.001))
for s in(1,-1): slab('c4',.032,.007,.002,.001,gold,(s*.036,-.45,z+.001),.0003)
group((-22,20,-5)); shoot('passport',1.1)
