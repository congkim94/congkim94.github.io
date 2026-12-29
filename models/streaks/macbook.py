from kit import *
start()
al=mat('al','#b9bcc1',.34,.75,bump=(900,.02)); dark=mat('dark','#2a2b2e',.5)
slab('lid',3.04,2.15,.055,.13,al,(0,0,.085),.02,5); slab('base',3.04,2.15,.1,.13,al,(0,0,0),.04,6); slab('gap',3.0,2.11,.02,.12,dark,(0,0,.053),.002)
for x in(-1.2,1.2):
    for y in(-.85,.85): lathe('foot',[(0,-.02),(.11,-.02),(.11,0),(0,0)],dark,at=(x,y,-.05))
# Cong's sticker, put on by hand where the logo is, so there is none under it
def sticker(path,h,at,turn):
    im=bpy.data.images.load(os.path.join(os.path.dirname(os.path.abspath(__file__)),path)); w=h*im.size[0]/im.size[1]
    bpy.ops.mesh.primitive_plane_add(size=1); o=bpy.context.object; o.scale=(w,h,1); o.location=at; o.rotation_euler=(0,0,math.radians(turn))
    m=mat('sticker','#ffffff',.42,coat=.25); n=m.node_tree; b=n.nodes['Principled BSDF']; t=n.nodes.new('ShaderNodeTexImage'); t.image=im
    n.links.new(t.outputs['Color'],b.inputs['Base Color']); n.links.new(t.outputs['Alpha'],b.inputs['Alpha']); o.data.materials.append(m)
sticker('sticker.png',1.62,(.02,0,.1165),-5)
for x in(-1.44,-1.3,-1.13): slab('port',.09,.035,.02,.015,dark,(-1.52,x+1.75,.0),.002,rot=(math.pi/2,0,math.pi/2))
group((-38,14,-7)); shoot('macbook',1.3)
