# Draws the bomber as it lies on the floor, or on its way there: what bomber_drop.py made of it.
# FLAT=1 PX=1200 SPP=48 OUT=<folder> python bomber.py, then
# OUT=<folder> PX=376 SPP=64 LIE=0 python bomber_lies.py <what bomber_drop.py kept>.npz <which of its pictures, -1 is the last> <name>
# There are three, made with "0,-14,-4", "0,-17,20" and "0,-14,-26", which on the page is an angle of 18, 3 and 65 when they come down. LIE is -55,
# -120 and 0 in the end, and grows to that on the way: pictures 4, 9, 15, 22, 30 and 42, with PX=226. They are shown .8 times as long as they took.
import sys, numpy as np
from kit import *
kept = np.load(sys.argv[1]); at, v, f = kept['falls'][int(sys.argv[2])], kept['rest'], kept['faces']; name = sys.argv[3]
start()
d = bpy.data.meshes.new('jacket'); d.from_pydata([(x,-z,y) for x,y,z in at.tolist()], [], [tuple(int(i) for i in q) for q in f]); o = bpy.data.objects.new('jacket', d); bpy.context.collection.objects.link(o)
a = o.data.attributes.new('rest', 'FLOAT_VECTOR', 'POINT'); a.data.foreach_set('vector', v.astype('f').ravel())

def cloth(kind):
    m = bpy.data.materials.new(kind); m.use_nodes = True; n = m.node_tree; b = n.nodes['Principled BSDF']; N = lambda t, **k: (lambda x: [setattr(x, p, q) for p, q in k.items()] and x or x)(n.nodes.new(t)); L = n.links.new
    at_ = N('ShaderNodeAttribute', attribute_name='rest'); sep = N('ShaderNodeSeparateXYZ'); L(at_.outputs['Vector'], sep.inputs[0]); x, y, z = sep.outputs
    def calc(op, p, q=0., r=None):
        c = N('ShaderNodeMath', operation=op)
        for i, one in enumerate((p, q) if r is None else (p, q, r)):
            if isinstance(one, (int, float)): c.inputs[i].default_value = one
            else: L(one, c.inputs[i])
        return c.outputs[0]
    ramp = lambda s, lo, hi: (lambda c: (L(s, c.inputs[0]), setattr(c.inputs[1], 'default_value', lo), setattr(c.inputs[2], 'default_value', hi)) and c.outputs[0])(N('ShaderNodeMapRange'))
    def mixed(k, p, q):
        c = N('ShaderNodeMix', data_type='RGBA')
        for i, one in ((0, k), (6, p), (7, q)):
            if isinstance(one, str): c.inputs[i].default_value = srgb(one)
            elif isinstance(one, float): c.inputs[i].default_value = one
            else: L(one, c.inputs[i])
        return c.outputs[2]
    def noise(scale, stretch, detail=5):
        g = N('ShaderNodeMapping'); g.inputs['Scale'].default_value = stretch; L(at_.outputs['Vector'], g.inputs[0]); t = N('ShaderNodeTexNoise'); t.inputs['Scale'].default_value = scale; t.inputs['Detail'].default_value = detail; L(g.outputs[0], t.inputs['Vector']); return t.outputs['Fac']
    side = calc('ABSOLUTE', x); arm = calc('MULTIPLY', ramp(side, .425, .428), calc('SUBTRACT', 1., ramp(y, .052, .055))); hem = calc('SUBTRACT', 1., ramp(y, .05, .053)); rib = calc('MAXIMUM', arm, calc('MULTIPLY', hem, calc('SUBTRACT', 1., ramp(side, .3, .31))))
    # the ribs run up and down all around
    round_ = calc('ARCTAN2', calc('MULTIPLY', z, 1.9), x); stripes = calc('SINE', calc('MULTIPLY', round_, 150.)); small = calc('SINE', calc('MULTIPLY', calc('ARCTAN2', calc('SUBTRACT', z, .05), calc('SUBTRACT', side, .462)), 34.)); lines = mixed(arm, stripes, small)
    tone = mixed(noise(5.5, (1,1,1)), '#7b644a', '#66523c'); high = calc('ADD', calc('MULTIPLY', noise(11, (1,3.4,1)), .9), calc('MULTIPLY', noise(30, (1.6,3,1)), .3))
    if kind == 'outside': # the front, seen from right in front, as it is in bomber.py
        where = N('ShaderNodeCombineXYZ'); wide = calc('ADD', calc('MULTIPLY', x, 3.05), .02); L(calc('ADD', calc('MULTIPLY', wide, .25), .5), where.inputs[0]); L(calc('ADD', calc('MULTIPLY', calc('ADD', calc('MULTIPLY', y, 2.2), -.925), .25), .5), where.inputs[1])
        ahead = calc('MULTIPLY', calc('MULTIPLY', ramp(z, .035, .075), calc('SUBTRACT', 1., ramp(side, .235, .262))), calc('SUBTRACT', 1., ramp(y, .575, .6)))
        rib = calc('MULTIPLY', rib, calc('SUBTRACT', 1., calc('MULTIPLY', calc('MULTIPLY', ramp(z, .04, .06), ramp(wide, -.19, -.17)), calc('SUBTRACT', 1., ramp(wide, .11, .13))))) # the flap goes down over them
        def seen(file, space):
            t = N('ShaderNodeTexImage', interpolation='Cubic', extension='EXTEND'); t.image = bpy.data.images.load(f"{OUT}/{file}"); t.image.colorspace_settings.name = space; L(where.outputs[0], t.inputs[0]); return t.outputs['Color']
        tone = mixed(ahead, tone, (full := N('ShaderNodeHueSaturation')).outputs[0]); L(seen('bomber_flat.png', 'sRGB'), full.inputs['Color']); full.inputs['Saturation'].default_value = 1.32; full.inputs['Value'].default_value = .97; high = mixed(ahead, high, calc('ADD', calc('MULTIPLY', seen('bomber_high.png', 'Non-Color'), 5.), calc('MULTIPLY', high, .25)))
    elif kind == 'inside': tone = mixed(ramp(y, .63, .66), '#2b2119', '#735d47')
    else: tone = mixed(ramp(y, .6, .63), '#6d5041', '#241c16')
    ribs = mixed(ramp(lines, -1., 1.), '#6d5041', '#96705c'); only = rib if kind != 'inside' else calc('MULTIPLY', rib, .8)
    warm = N('ShaderNodeHueSaturation'); warm.inputs['Saturation'].default_value = 1.08; warm.inputs['Value'].default_value = 1.04; L(mixed(only, tone, ribs), warm.inputs['Color']); L(warm.outputs[0], b.inputs['Base Color']); L(mixed(only, high, calc('MULTIPLY', lines, .3)), (p := N('ShaderNodeBump')).inputs['Height']); p.inputs['Distance'].default_value = .0065; p.inputs['Strength'].default_value = .75
    w = N('ShaderNodeBump'); w.inputs['Distance'].default_value = .0008; w.inputs['Strength'].default_value = .5; L(noise(420, (1,1,1), 2), w.inputs['Height']); L(p.outputs[0], w.inputs['Normal']); L(w.outputs[0], b.inputs['Normal']); b.inputs['Roughness'].default_value = .58; b.inputs['Sheen Weight'].default_value = .2
    return m
for k in ('outside', 'inside', 'edge'): o.data.materials.append(cloth(k))
t = o.modifiers.new('thick', 'SOLIDIFY'); t.thickness = .011; t.offset = -1; t.material_offset = 1; t.material_offset_rim = 2; t.use_even_offset = False
subsurf(o, 2); add(o, None)
e = group((0,0,0)); e.rotation_mode = 'QUATERNION'
floor_shots(name, float(os.environ.get("LIGHT","1"))*1.15, 1., 1.06, e, Matrix().to_quaternion(), (0,0)) # where its hem came down is in the middle of each
