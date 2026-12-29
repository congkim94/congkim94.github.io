from kit import *
start()
felt=mat('felt','#d3ee12',.9,sheen=.25,bump=(38,.9),noise=(14,'#b9d80f')); seam=mat('seam','#fbfbf2',.7)
bpy.ops.mesh.primitive_uv_sphere_add(segments=96,ring_count=64,radius=1); o=add(bpy.context.object,felt)
A=.44;pts=[]
for i in range(240):
    t=4*math.pi*i/240; th=math.pi/2-(math.pi/2-A)*math.cos(t); ph=t/2+A*math.sin(2*t)
    pts.append((math.sin(th)*math.cos(ph),math.sin(th)*math.sin(ph),math.cos(th)))
tube('seam',pts,.042,seam,True)
o.modifiers.new('h','PARTICLE_SYSTEM'); p=o.particle_systems[0].settings
p.type='HAIR'; p.count=26000; p.hair_length=.022; p.brownian_factor=.02; p.root_radius=.3; p.tip_radius=.1; p.radius_scale=.012
group((25,-30,20)); shoot('ball',.8)
