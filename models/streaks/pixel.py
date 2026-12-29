from kit import *
start()
back=mat('back','#8f948a',.13,.0,coat=1); frame=mat('frame','#b5b0a2',.36,.9); bar=mat('bar','#a9a698',.42,.85); blk=mat('blk','#0a0a0c',.08,coat=1); lens=mat('lens','#15203a',.03,.3,coat=1); flash=mat('flash','#f6f0dc',.3); g=mat('g','#a7aca1',.2,.4)
slab('frame',1.416,3.01,.178,.21,frame,(0,0,0),.06,6,n=16); slab('back',1.36,2.95,.03,.185,back,(0,0,.086),.013,4,n=16)
# the bar runs from edge to edge and folds into the frame
slab('bar',1.425,.36,.13,.03,bar,(0,.96,.095),.045,6)
slab('glass',.62,.2,.02,.1,blk,(-.24,.96,.162),.008,4,n=16)
for x in(-.4,-.14): lathe('ring',[(0,.0),(.075,.0),(.075,.012),(.06,.014),(.052,.006),(0,.006)],lens,48,(x,.96,.172))
for x in(-.4,-.14): lathe('glint',[(0,.0),(.022,.0),(.022,.004),(0,.006)],blk,32,(x,.96,.18))
lathe('flash',[(0,0),(.055,0),(.055,.008),(0,.01)],flash,40,(.3,.96,.16)); lathe('mic',[(0,0),(.013,0),(.013,.004),(0,.004)],blk,16,(.17,.96,.161))
P=[(.145*math.cos(math.radians(t)),.145*math.sin(math.radians(t))) for t in range(42,361,6)]
sweep('G',P,lambda t:oval(.027,.003,8,6),g,z=.103); slab('Gb',.15,.052,.005,.002,g,(.093,0,.103),.001)
for y,h in((.42,.22),(.0,.5)): slab('btn',.03,h,.07,.012,frame,(.713,y,0),.01)
group((-16,-24,-4)); shoot('pixel',.95)
