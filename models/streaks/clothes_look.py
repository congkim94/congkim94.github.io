"""What the cloth looks like: its weave, its seams, and what is sewn on. clothes_skin.py takes the picture of it.
The front of the shirt is from shirt.py: FLAT=1 PX=1200 SPP=48 OUT=<folder> python shirt.py"""
import sys, numpy as np
from kit import *
what, kept, name = sys.argv[1], np.load(sys.argv[2]), sys.argv[4]; at, v, f = kept['falls'][int(sys.argv[3])], kept['rest'], kept['faces']
if np.einsum('ij,ij->', v[f[:,0]]-v.mean(0), np.cross(v[f[:,1]]-v[f[:,0]], v[f[:,2]]-v[f[:,0]])) < 0: f = f[:, ::-1]
start()
d = bpy.data.meshes.new('cloth'); d.from_pydata([(x,-z,y) for x,y,z in at.tolist()], [], [tuple(int(i) for i in q) for q in f]); o = bpy.data.objects.new('cloth', d); bpy.context.collection.objects.link(o)
a = d.attributes.new('rest', 'FLOAT_VECTOR', 'POINT'); a.data.foreach_set('vector', v.astype('f').ravel())

class Paint:
    """a material that goes by where each place is in the clothes at rest"""
    def __init__(s, kind):
        s.kind = kind; s.made = bpy.data.materials.new(kind); s.made.use_nodes = True; s.n = s.made.node_tree; s.out = s.n.nodes['Principled BSDF']; s.at = s.node('ShaderNodeAttribute', attribute_name='rest'); q = s.node('ShaderNodeSeparateXYZ'); s.link(s.at.outputs['Vector'], q.inputs[0]); s.x, s.y, s.z = q.outputs
    def node(s, kind, **how):
        x = s.n.nodes.new(kind)
        for k, one in how.items(): setattr(x, k, one)
        return x
    def link(s, a, b): s.n.links.new(a, b)
    def put(s, one, to):
        if isinstance(one, str): to.default_value = srgb(one)
        elif isinstance(one, (int, float)): to.default_value = one
        else: s.link(one, to)
    def calc(s, op, p, q=0., r=None):
        c = s.node('ShaderNodeMath', operation=op)
        for i, one in enumerate((p, q) if r is None else (p, q, r)): s.put(one, c.inputs[i])
        return c.outputs[0]
    def ramp(s, one, lo, hi):
        c = s.node('ShaderNodeMapRange'); s.link(one, c.inputs[0]); c.inputs[1].default_value = lo; c.inputs[2].default_value = hi; return c.outputs[0]
    def less(s, one): return s.calc('SUBTRACT', 1., one)
    def times(s, *all_):
        r = all_[0]
        for one in all_[1:]: r = s.calc('MULTIPLY', r, one)
        return r
    def mixed(s, k, p, q):
        c = s.node('ShaderNodeMix', data_type='RGBA')
        for i, one in ((0, k), (6, p), (7, q)): s.put(one, c.inputs[i])
        return c.outputs[2]
    def noise(s, scale, stretch=(1,1,1), detail=5):
        g = s.node('ShaderNodeMapping'); g.inputs['Scale'].default_value = stretch; s.link(s.at.outputs['Vector'], g.inputs[0]); t = s.node('ShaderNodeTexNoise'); t.inputs['Scale'].default_value = scale; t.inputs['Detail'].default_value = detail; s.link(g.outputs[0], t.inputs['Vector']); return t.outputs['Fac']
    def own(s, attribute): return s.node('ShaderNodeAttribute', attribute_name=attribute).outputs['Fac']
    def picture(s, file, space, x, y):
        """what is there in one of the flat pictures. x and y: where, in units of the model of its front"""
        w = s.node('ShaderNodeCombineXYZ'); s.link(s.calc('ADD', s.calc('MULTIPLY', x, .25), .5), w.inputs[0]); s.link(s.calc('ADD', s.calc('MULTIPLY', y, .25), .5), w.inputs[1])
        t = s.node('ShaderNodeTexImage', interpolation='Cubic', extension='EXTEND'); t.image = bpy.data.images.load(f"{OUT}/{file}"); t.image.colorspace_settings.name = space; s.link(w.outputs[0], t.inputs[0]); return t.outputs['Color']
    def seams(s, file, wide, low):
        """the seams, as they are seen from in front at rest: a picture that is this wide, m, and begins so far below the hem"""
        w = s.node('ShaderNodeCombineXYZ'); s.link(s.calc('ADD', s.calc('DIVIDE', s.x, wide), .5), w.inputs[0]); s.link(s.calc('DIVIDE', s.calc('ADD', s.y, low), wide), w.inputs[1])
        t = s.node('ShaderNodeTexImage', interpolation='Linear', extension='EXTEND'); t.image = bpy.data.images.load(f"{OUT}/{file}"); t.image.colorspace_settings.name = 'Non-Color'; s.link(w.outputs[0], t.inputs[0]); return t.outputs['Color']
    def toned(s, color, rich=1., light=1.):
        h = s.node('ShaderNodeHueSaturation'); h.inputs['Saturation'].default_value = rich; h.inputs['Value'].default_value = light; s.link(color, h.inputs['Color']); return h.outputs[0]
    def done(s, color, high, deep, weave, rough=.8, sheen=.2):
        """deep: how deep its folds are, m. weave: how fine it is, and how deep that is"""
        s.link(color, s.out.inputs['Base Color']); p = s.node('ShaderNodeBump'); s.link(high, p.inputs['Height']); p.inputs['Distance'].default_value = deep; p.inputs['Strength'].default_value = .75
        w = s.node('ShaderNodeBump'); w.inputs['Distance'].default_value = weave[1]; w.inputs['Strength'].default_value = .5; s.link(s.noise(weave[0], detail=2), w.inputs['Height']); s.link(p.outputs[0], w.inputs['Normal']); s.link(w.outputs[0], s.out.inputs['Normal']); s.out.inputs['Roughness'].default_value = rough; s.out.inputs['Sheen Weight'].default_value = sheen; return s.made

def bomber(s):
    """brown satin, padded, with dark ribs. Its seams are in a picture that is made further down"""
    x, y, z = s.x, s.y, s.z; side = s.calc('ABSOLUTE', x); arm = s.times(s.ramp(side, .36, .365), s.less(s.ramp(y, .078, .082))); hem = s.times(s.less(s.ramp(y, .07, .073)), s.less(s.ramp(side, .345, .35))); rib = s.calc('MAXIMUM', arm, hem)
    round_ = s.calc('SINE', s.calc('MULTIPLY', s.calc('ARCTAN2', s.calc('MULTIPLY', z, 1.8), x), 120.)); small = s.calc('SINE', s.calc('MULTIPLY', s.calc('ARCTAN2', s.calc('SUBTRACT', z, .045), s.calc('SUBTRACT', side, .437)), 30.)); lines = s.mixed(arm, round_, small) # the ribs run up and down all around
    tone = s.mixed(s.noise(5), '#644739', '#4f392d'); high = s.calc('ADD', s.calc('MULTIPLY', s.noise(7, (1,.55,1), 3), .85), s.calc('MULTIPLY', s.noise(20, (1.2,.7,1.2), 2), .1)); down = s.own('down') # how far it is to the edge of the collar
    rows = s.times(s.less(s.ramp(down, .066, .07)), s.ramp(down, .006, .009), s.calc('POWER', s.calc('ABSOLUTE', s.calc('SINE', s.calc('MULTIPLY', down, math.pi/.0135))), 14.)); seam = s.calc('MAXIMUM', s.times(rows, .8), s.times(s.seams('bomber_seams.png', 1.24, .08), s.ramp(z, .0, .02)))
    if s.kind in ('inside', 'edge'): tone = s.mixed(s.noise(7), '#3a2720', '#2e1e19')
    if s.kind == 'flap': rib = 0.
    wool = s.mixed(s.ramp(lines, -1., 1.), '#22150e', '#40291c'); tone = s.mixed(s.calc('MULTIPLY', seam, .42), tone, '#2a1a13'); high = s.calc('SUBTRACT', high, s.calc('MULTIPLY', seam, .55))
    if s.kind != 'flap': tone = s.mixed(rib, tone, wool); high = s.mixed(rib, high, s.calc('MULTIPLY', lines, .45)) # the flap goes down over the ribs
    made = s.done(tone, high, .006, (620, .00035), .5, .35); s.link(s.calc('ADD', .575, s.calc('MULTIPLY', rib, .34)), s.out.inputs['Roughness']); s.out.inputs['Specular IOR Level'].default_value = .6; s.out.inputs['Sheen Tint'].default_value = srgb('#e8c8b4'); s.out.inputs['Anisotropic'].default_value = .45; return made

def shirt(s):
    x, y, z = s.x, s.y, s.z; side = s.calc('ABSOLUTE', x); r = s.node('ShaderNodeValToRGB'); e = r.color_ramp; e.elements[0].position = 0; e.elements[0].color = srgb('#cfc8ba'); e.elements[1].position = 1; e.elements[1].color = srgb('#cfc8ba')
    for q, c in ((.5, '#cfc8ba'), (.6, '#ffffff'), (.9, '#ffffff')): p = e.elements.new(q); p.color = srgb(c)
    s.link(s.calc('FRACT', s.own('stripe')), r.inputs[0]); tone = r.outputs[0]; high = s.calc('ADD', s.calc('MULTIPLY', s.noise(9, (1.8,1,1.8)), .9), s.calc('MULTIPLY', s.noise(26, (1.6,1,1.6)), .4))
    if s.kind == 'outside': # its front has the collar, the ties and the pocket of shirt.py
        wide, tall = s.calc('ADD', s.calc('MULTIPLY', x, 2.87), .02), s.calc('ADD', s.calc('MULTIPLY', s.calc('MAXIMUM', y, s.calc('ADD', s.calc('MULTIPLY', y, .16), .11)), 3.26), -1.767); ahead = s.times(s.ramp(z, .02, .05), s.less(s.ramp(side, .19, .215))) # its own hem isn't even: what is above that goes on down to where it is here
        tone = s.mixed(ahead, tone, s.picture('shirt_flat.png', 'sRGB', wide, tall)); high = s.mixed(ahead, high, s.calc('ADD', s.calc('MULTIPLY', s.picture('shirt_high.png', 'Non-Color', wide, tall), 3.), s.calc('MULTIPLY', high, .4)))
    return s.done(tone, high, .005, (520, .0004), .88, .15)

def pants(s):
    """worn denim, moss green. pants_seams.png: red is where a seam is deep and dark, green where it is worn light, blue where the cloth is worn in spots"""
    x, y, z = s.x, s.y, s.z; threads, cloudy, spots = s.noise(90, (9,1.5,9), 3), s.noise(5, (1,.6,1), 3), s.noise(150, (1,1,1), 4); edge = s.less(s.ramp(s.own('rim'), .0006, .0042)); deep = light = worn = 0.
    tone = s.mixed(s.ramp(cloudy, .32, .68), '#4d4738', '#5c5545'); high = s.calc('ADD', s.calc('MULTIPLY', s.noise(5, (1.5,.45,1.5), 2), 2.2), s.calc('MULTIPLY', s.noise(13, (1.2,.6,1.2), 2), .3))
    if s.kind in ('outside', 'inside'):
        both = s.node('ShaderNodeSeparateColor'); s.link(s.mixed(s.ramp(z, -.004, .004), s.seams('pants_back.png', 1.2, .06), s.seams('pants_seams.png', 1.2, .06)), both.inputs[0]); deep, light, worn = both.outputs[0], both.outputs[1], both.outputs[2]
        hem = s.less(s.ramp(y, .024, .026)); worn = s.calc('MAXIMUM', worn, hem); light = s.calc('MAXIMUM', light, s.times(s.ramp(y, .022, .024), s.less(s.ramp(y, .025, .027))))
    if s.kind == 'inside': return s.done(s.mixed(s.ramp(threads, .35, .65), '#6a6454', '#7b7565'), high, .004, (620, .0004), .95, .1)
    if s.kind == 'edge': return s.done(s.mixed(.5, '#7b7565', '#8a8473'), high, .001, (620, .0004), .95, .1)
    if s.kind == 'belt': worn, light = .8, edge; tone = s.mixed(s.ramp(cloudy, .3, .7), '#453f32', '#534c3d')
    tone = s.mixed(s.times(s.ramp(threads, .42, .76), .36), tone, '#7e7767'); tone = s.mixed(s.times(s.less(s.ramp(threads, .24, .5)), .36), tone, '#38332a')
    tone = s.mixed(s.times(worn, s.ramp(spots, .36, .7), .46), tone, '#857e6c'); tone = s.mixed(s.times(light, .62), tone, '#8f8875'); tone = s.mixed(s.times(deep, .72), tone, '#2a261d')
    high = s.calc('ADD', high, s.calc('SUBTRACT', s.times(light, .12), s.times(deep, .3))); return s.done(tone, high, .006, (560, .0006), .93, .12)

def blazer(s):
    """charcoal wool, pressed. blazer_seams.png: red is where a seam is deep and dark, green where an edge catches the light"""
    x, y, z = s.x, s.y, s.z; edge = s.less(s.ramp(s.own('rim'), .0006, .0032)); grain = s.noise(620, (1,1,1), 2); deep = light = 0.
    if s.kind == 'inside': # the lining, with a seam at its back, and above that the collar and the loop to hang it up
        side = s.calc('ABSOLUTE', x); up = s.ramp(y, .786, .788); loop = s.times(s.less(s.ramp(side, .032, .033)), s.ramp(y, .802, .803), s.less(s.ramp(y, .81, .811))); seam = s.times(s.less(s.ramp(side, .0004, .0016)), s.less(up))
        tone = s.mixed(up, s.mixed(s.noise(6), '#22231e', '#2c2d27'), '#242427'); tone = s.mixed(s.times(loop, .6), tone, '#45454a'); tone = s.mixed(s.times(seam, .8), tone, '#0d0d0c'); return s.done(tone, s.calc('SUBTRACT', s.calc('MULTIPLY', s.noise(9, (1.4,.6,1.4)), .6), seam), .003, (900, .0001), .55, .1)
    tone = s.mixed(s.ramp(s.noise(3.5, (1,.7,1), 2), .3, .7), '#212124', '#28282b'); tone = s.mixed(s.times(s.ramp(grain, .4, .75), .32), tone, '#434347'); tone = s.mixed(s.times(s.less(s.ramp(grain, .25, .5)), .4), tone, '#101012')
    high = s.calc('MULTIPLY', s.noise(4, (1.4,.5,1.4), 2), .9)
    if s.kind in ('outside', 'panel', 'lapel'):
        both = s.node('ShaderNodeSeparateColor'); s.link(s.mixed(s.ramp(z, -.004, .004), s.seams('blazer_back.png', 1., .06), s.seams('blazer_seams.png', 1., .06)), both.inputs[0]); deep, light = both.outputs[0], both.outputs[1]
    if s.kind in ('panel', 'lapel'): light = s.calc('MAXIMUM', light, s.calc('MULTIPLY', edge, .3))
    tone = s.mixed(s.times(light, .4), tone, '#5a5a60'); tone = s.mixed(s.times(deep, .85), tone, '#08080a'); high = s.calc('SUBTRACT', high, s.times(deep, .5)); made = s.done(tone, high, .006, (700, .0005), .8, .12)
    s.out.inputs['Sheen Roughness'].default_value = .5; s.out.inputs['Sheen Tint'].default_value = srgb('#dfe1e6'); return made

# How far around it each place is, in stripes: from the middle of its front around the body, and along the sleeves
WIDE = dict(shirt=.0138)
if what in WIDE:
    from clothes import CLOTHES
    it = CLOTHES[what]; LIMB = [(np.array(p), r) for p, r in it['limb']]; B = np.array(it['body']); quads = np.array(f); x, y, z = v.T; limbs = []
    for s in (1, -1):
        best = np.full(len(v), 9.); around = np.zeros(len(v)); whole_way = np.ones(len(v)); down = np.zeros(len(v)); passed = 0
        for (p, r), (q, t) in zip(LIMB, LIMB[1:]):
            p, q = p*(s,1,1), q*(s,1,1); w = q-p; far = np.linalg.norm(w); w = w/far; k = np.clip((v-p)@w, 0, far); off = v-p-k[:,None]*w; dist = np.linalg.norm(off, axis=1)-(r+(t-r)*k/far); u = np.cross(w, (0,0,1)); u /= np.linalg.norm(u); on = dist < best
            best = np.where(on, dist, best); around = np.where(on, np.arctan2(off@u*s, off[:,2])*np.linalg.norm(off, axis=1), around); whole_way = np.where(on, 2*np.pi*np.linalg.norm(off, axis=1), whole_way); down = np.where(on, passed+k, down); passed += far
        limbs.append((best, around, down, passed, whole_way))
    a, b = np.interp(y, B[:,0], B[:,1]), np.interp(y, B[:,0], B[:,2]); body = np.abs((np.sqrt((x/a)**2+(z/b)**2)-1)*np.minimum(a, b)); own = d.attributes.new('stripe', 'FLOAT', 'CORNER'); out = np.zeros(len(d.loops)); mid = v[quads].mean(1)
    for n, poly in enumerate(d.polygons):
        ids = quads[n]; s = 1 if mid[n,0] > 0 else -1; best, around, down, whole, whole_way = limbs[0 if s > 0 else 1]
        if best[ids].mean() < body[ids].mean():
            turn = around[ids]; r = np.ptp(turn); turn = np.where((turn < 0) & (r > .1), turn+whole_way[ids], turn); value = down[ids] if down[ids].mean() > whole-.1 else turn
        else:
            flat = a[ids]-b[ids]; q = x[ids]*s; bend = np.arctan2(np.maximum(q-flat, 0), z[ids]); value = s*np.where(q > flat, flat+b[ids]*bend, q if mid[n,2] > 0 else 2*flat+b[ids]*np.pi-q)
        out[list(poly.loop_indices)] = value/WIDE[what]+400
    own.data.foreach_set('value', out.astype('f'))
# --- What is sewn on the bomber. All of it goes by where it is at rest, seen from in front, m: x and y
EDGE = [(-.128,-.01), (-.128,.36), (-.04,.56), (.055,.73)] # of the flap that crosses over
SEAMS = [[(-.004,.0), (-.004,.5)], [(.175,.385), (.222,.33), (.25,.25)], [(-.215,.385), (-.255,.33), (-.275,.25)], [(.205,.7), (.238,.64), (.262,.55), (.272,.44), (.262,.36)], [(-.205,.7), (-.238,.64), (-.262,.55), (-.272,.44), (-.262,.36)], [(-.2,.7), (-.1,.735), (0,.74)], [(.2,.7), (.1,.735), (.055,.738)]]
BUTTONS = [(-.17,.52,.0125), (-.172,.335,.0125), (-.172,.16,.0125), (.145,.55,.0105)]; SNAPS = [(-.066,.115,.0065), (-.066,.032,.0065), (.232,.27,.0065), (-.262,.27,.0065)]
ZIP = [(.318,.525), (.372,.395)]
def beside(p, line): # how far each of some places is from a line
    best = np.full(len(p), 9.)
    for a, b in zip(line, line[1:]): a, b = np.array(a), np.array(b); w = b-a; k = np.clip((p-a)@w/(w@w), 0, 1); best = np.minimum(best, np.linalg.norm(p-a-k[:,None]*w, axis=1))
    return best
def near(p, line): # how far some places are to the left of a line, and how far along it that is, 0 to 1
    best, side, along, all_, gone = np.full(len(p), 9.), np.ones(len(p)), np.zeros(len(p)), [math.dist(a, b) for a, b in zip(line, line[1:])], 0
    for a, b, far in zip(line, line[1:], all_):
        w = (np.array(b)-a)/far; k = np.clip((p-np.array(a))@w, 0, far); off = p-np.array(a)-k[:,None]*w; dist = np.hypot(*off.T); on = dist < best; best, side, along, gone = np.where(on, dist, best), np.where(on, np.sign(w[0]*off[:,1]-w[1]*off[:,0]), side), np.where(on, (gone+k)/sum(all_), along), gone+far
    return best*side, along
def rounded(shape, r): # an outline with round corners
    done = []
    for a, p, b in zip(shape[-1:]+shape, shape, shape[1:]+shape[:1]): a, p, b = map(np.array, (a, p, b)); one, two = p+(a-p)/math.dist(a, p)*r, p+(b-p)/math.dist(b, p)*r; done += [tuple(one*(1-k)**2+p*2*k*(1-k)+two*k*k) for k in (0, .25, .5, .75, 1)]
    return done
def smooth(o): # its surface as it is drawn, with where each place is at rest
    m = o.modifiers.new('s', 'SUBSURF'); m.levels = 2; e = o.evaluated_get(bpy.context.evaluated_depsgraph_get()); q = e.to_mesh(); n = len(q.vertices); p, r, w = np.empty(n*3), np.empty(n*3), np.empty(n*3); q.vertices.foreach_get('co', p); q.vertices.foreach_get('normal', w); q.attributes['rest'].data.foreach_get('vector', r); faces = [tuple(x.vertices) for x in q.polygons]; e.to_mesh_clear(); o.modifiers.remove(m); return p.reshape(-1,3), r.reshape(-1,3), w.reshape(-1,3), faces
def within(p, shape): # which of some places are in an outline?
    x, y = p.T; r = np.zeros(len(p), bool)
    for (a, b), (c, d_) in zip(shape, shape[1:]+shape[:1]): r ^= ((b > y) != (d_ > y)) & (x < (c-a)*(y-b)/((d_-b) or 1e-12)+a)
    return r
def piece(name, shape, lift, thick, m, back=0., fine=0, irons=0, front=9., into=()):
    """a piece of cloth that is sewn on. shape: its outline, as it is seen from in front at rest. lift: how far it is from the cloth under it. back and front: how
    far it goes there. fine: how often its net is divided again. irons: how smooth it is ironed. into: which of its sides, if it goes to the left,
    are sewn into a seam"""
    import bmesh
    b = bmesh.new(); at_ = b.verts.layers.float_vector.new('at'); out = b.verts.layers.float_vector.new('out'); near = {}; shape = [tuple(map(float, p)) for p in shape]; sides = list(zip(shape, shape[1:]+shape[:1])); lo, hi = np.min(shape, 0)-.02, np.max(shape, 0)+.02
    on_it = (R[:,2] >= back-.03) & (R[:,:2] >= lo).all(1) & (R[:,:2] <= hi).all(1)
    for face in net:
        if not all(on_it[i] for i in face): continue
        for i in face:
            if i not in near: x = b.verts.new(R[i]); x[at_] = P_[i]; x[out] = W[i]; near[i] = x
        try: b.faces.new([near[i] for i in face])
        except ValueError: pass
    def those(there): all_ = b.faces[:]; return [face for face, k in zip(all_, there(np.array([face.calc_center_median()[:] for face in all_]))) if k]
    def cut(p, w, there): faces = those(there); lines = {e for q in faces for e in q.edges}; bmesh.ops.bisect_plane(b, geom=faces+list(lines)+list({x for e in lines for x in e.verts}), plane_co=p, plane_no=w, dist=1e-6)
    for p, q in sides: cut((*p, 0), (q[1]-p[1], p[0]-q[0], 0), lambda c: beside(c[:,:2], [p, q]) < .02)
    for z in (back, front): cut((0, 0, z), (0, 0, 1), lambda c: np.abs(c[:,2]-z) < .02)
    bmesh.ops.delete(b, geom=those(lambda c: (c[:,2] <= back) | (c[:,2] >= front) | ~within(c[:,:2], shape)), context='FACES')
    if fine: bmesh.ops.subdivide_edges(b, edges=b.edges[:], cuts=1 if QUICK else fine, use_grid_fill=True)
    b.verts.index_update(); rest = [x.co.copy() for x in b.verts]; ends = np.array([x.is_boundary for x in b.verts]); far = lift(np.array([r[:2] for r in rest]))
    for x, k in zip(b.verts, far): x.co = x[at_]+Vector(x[out]).normalized()*float(k)
    links = [] # of each point: the ones next to it that it is ironed with. Its edges stay straight, and its corners where they are
    for x in b.verts if irons else ():
        others = [e.other_vert(x) for e in x.link_edges if e.is_boundary or not x.is_boundary]
        if not x.is_boundary or len(others) == 2 and abs((rest[others[0].index]-rest[x.index]).angle(rest[others[1].index]-rest[x.index], 3)) > 2.7: links.append((x, others))
    for _ in range(irons):
        for x, to in [(x, sum((q.co for q in others), Vector())/len(others)) for x, others in links]: x.co += (to-x.co)*.5
    q = bpy.data.meshes.new(name); b.to_mesh(q); b.free(); a = q.attributes.new('rest', 'FLOAT_VECTOR', 'POINT'); a.data.foreach_set('vector', np.array([r[:] for r in rest]).astype('f').ravel()); c = bpy.data.objects.new(name, q); bpy.context.collection.objects.link(c); q.materials.append(m)
    at = np.array(rest); ends &= (np.min([beside(at[:,:2], side) for k, side in enumerate(sides) if k not in into], 0) > .003) & (at[:,1] > .003); a = q.attributes.new('seam', 'FLOAT', 'POINT'); a.data.foreach_set('value', np.linalg.norm(at[:,None]-at[ends], axis=2).min(1, initial=9).astype('f')) # how far it is to where it is sewn in, at one of these sides or behind that
    a = q.attributes.new('down', 'FLOAT', 'POINT'); a.data.foreach_set('value', np.ones(len(rest), 'f'))
    a = q.attributes.new('rim', 'FLOAT', 'POINT'); a.data.foreach_set('value', np.min([beside(np.array([r[:2] for r in rest]), side) for k, side in enumerate(sides) if k not in into], 0).astype('f')) # how far it is to where it ends
    s = c.modifiers.new('t', 'SOLIDIFY'); s.thickness = thick; s.offset = 1; s = c.modifiers.new('b', 'BEVEL'); s.width = thick*.3; s.segments = 2; s.limit_method = 'ANGLE'; add(c, None); return c
def draw_seams(file, wide, low, lines): # lines: points, and how wide the seam is, mm
    from PIL import Image, ImageDraw, ImageFilter
    n = 3600; im = Image.new('L', (n, n), 0); p = ImageDraw.Draw(im); at_ = lambda x, y: ((x/wide+.5)*n, (1-(y+low)/wide)*n)
    for line, mm in lines: p.line([at_(*q[:2]) for q in spline([(*q, 0) for q in line], 8)] if len(line) > 2 and mm > 0 else [at_(*q) for q in line], fill=255, width=max(2, round(abs(mm)/1000/wide*n)), joint='curve')
    im.filter(ImageFilter.GaussianBlur(1.6)).save(f"{OUT}/{file}")
def draw_all(file, wide, low, red=(), green=(), blue=()): # the same in three colors. In blue are whole areas, too: those are as wide as 0
    from PIL import Image, ImageDraw
    for k, lines in enumerate((red, green, blue)): draw_seams(f'_{k}.png', wide, low, [q for q in lines if q[1]])
    all_ = [Image.open(f"{OUT}/_{k}.png") for k in range(3)]; p = ImageDraw.Draw(all_[2]); n = 3600; [p.polygon([((x/wide+.5)*n, (1-(y+low)/wide)*n) for x, y in area], fill=255) for area, mm in blue if not mm]; Image.merge('RGB', all_).save(f"{OUT}/{file}")
def rigid(x, y): # how something hard goes along with the cloth there: from where it is at rest, with z to the front and y up, to where it is now
    k, above, below = (int(np.argmin(np.hypot(R[:,0]-x, R[:,1]-h)+(R[:,2] < .01)*9)) for h in (y, y+.02, y-.02)); f_ = np.array([q[:3] for q in net]); ways = np.cross(R[f_[:,1]]-R[f_[:,0]], R[f_[:,2]]-R[f_[:,0]]); n = ways[(f_ == k).any(1)].sum(0)
    def frame(all_, w): w = Vector(w).normalized(); up = Vector(all_[above]-all_[below]); up = (up-w*up.dot(w)).normalized(); m = Matrix((up.cross(w), up, w)).transposed().to_4x4(); m.translation = Vector(all_[k]); return m
    return frame(P_, W[k])@frame(R, n).inverted()@Matrix.Translation(Vector(R[k]))
def on(x, y): # the place on its front, and the way out of it there
    k = np.argmin(np.hypot(R[:,0]-x, R[:,1]-y)+(R[:,2] < .01)*9); return Vector(P_[k]), Vector(W[k]).normalized()
if what == 'bomber':
    from clothes import NECK, funnel, rim
    inner = [tuple(np.array(p)+np.array(q)) for p, q in zip(EDGE, ((.011, 0), (.011, 0), (.011, -.004), (.011, -.006)))]
    draw_seams('bomber_seams.png', 1.24, .08, [(one, 2.6) for one in SEAMS]+[(inner, -2.)]); a = d.attributes.new('down', 'FLOAT', 'POINT'); a.data.foreach_set('value', np.where(v[:,1] > NECK+.02, rim(funnel(*v.T)[1])-v[:,1], 1).astype('f'))
if what == 'blazer':
    ARMS = [[(.25,.765),(.25,.716),(.234,.638),(.2144,.5564),(.2035,.5),(.2,.45),(.2,.418)], [(-.25,.765),(-.2505,.7425),(-.2366,.6556),(-.2144,.558),(-.203,.5),(-.2,.418)]]
    DARTS = [[(.101,.5458),(.091,.514),(.0487,.348)], [(.14,.246),(.1285,.177),(.1134,.115),(.1045,.0)], [(.199,.514),(.176,.41),(.153,.3145)], [(-.161,.12),(-.186,.0)]]; HOLES = [[(-.1335,.4445),(-.115,.439)], [(-.156,.3585),(-.1405,.349)], [(.1,.7355),(.115,.7215)]]
    draw_all('blazer_seams.png', 1., .06, [(one[:4], 2.2) for one in ARMS]+[(one, -.8) for one in DARTS]+[(one, -2.2) for one in HOLES], [([(x, y+.0024) for x, y in one], -1.2) for one in HOLES])
    draw_all('blazer_back.png', 1., .06, [(one[:4], 2.6) for one in ARMS]+[([(0,.83),(0,.0)], 2.2), ([(.13,.6),(.12,.3),(.125,.0)], 1.6), ([(-.13,.6),(-.12,.3),(-.125,.0)], 1.6), ([(-.1,.785),(0,.8),(.1,.785)], 2.5)], [([(.0035,.83),(.0035,.0)], 1.4)]); a = d.attributes.new('rim', 'FLOAT', 'POINT'); a.data.foreach_set('value', np.ones(len(v), 'f'))
if what == 'pants':
    LEFT, RIGHT = [(-.165,1.03),(-.17,.98),(-.171,.845),(-.177,.72),(-.186,.57),(-.183,.43),(-.168,.283),(-.15,.1875),(-.134,.0965),(-.121,.0)], [(.172,1.03),(.178,.95),(.183,.85),(.19,.76),(.212,.655),(.224,.535),(.223,.415),(.199,.25),(.178,.16),(.16,.085),(.14,.0)]
    shifted = lambda line, far: [(x+far, y) for x, y in line]; fly, stitch = [(.005,1.04),(.005,.9),(.006,.72)], [(.054,1.04),(.052,.84),(.045,.81),(.03,.788),(.013,.766)]; band = lambda line, a, b: shifted(line, a)+shifted(line, b)[::-1]
    draw_all('pants_seams.png', 1.2, .06, [(LEFT, 2.2), (RIGHT, 2.2), (shifted(fly, .0022), 2.), (stitch, -1.1), ([(-.17,.842),(-.17,.99)], 3.), ([(.183,.84),(.176,.99)], 3.), (shifted(LEFT, -.011), -.9), (shifted(RIGHT, .013), -.9)],
        [(shifted(LEFT, .0018), 1.5), (shifted(RIGHT, -.0018), 1.3), (shifted(fly, -.001), 1.9), (shifted(stitch, .0016), 1.), (shifted(RIGHT, .0155), 1.)], [(band(LEFT, -.012, 0), 0), (band(RIGHT, 0, .014), 0), ([(.006,1.03),(.05,1.03),(.05,.84),(.03,.79),(.008,.765)], 0)])
    pocket = lambda s: [(s*.04,.925),(s*.165,.935),(s*.163,.79),(s*.1,.765),(s*.038,.78),(s*.04,.925)]
    draw_all('pants_back.png', 1.2, .06, [([(0,1.04),(0,.72)], 2.2), ([(-.17,.97),(0,.945),(.17,.97)], 2.2)]+[(pocket(s), -1.6) for s in (1,-1)], [(shifted([(0,1.04),(0,.72)], .003), 1.5)]+[([(x*.975+.002,y-.003) for x, y in pocket(s)], -1.2) for s in (1,-1)], [([(-.165,1.03),(.165,1.03),(.165,1.02),(-.165,1.02)], 0)]); a = d.attributes.new('rim', 'FLOAT', 'POINT'); a.data.foreach_set('value', np.ones(len(v), 'f'))
for k in ('outside', 'inside', 'edge'): d.materials.append(globals()[what](Paint(k)))
if what == 'bomber':
    P_, R, W, net = smooth(o)
    horn, steel, tape = mat('horn', '#1d1310', .28, coat=.5), mat('steel', '#5d5550', .3, .9), mat('tape', '#17100d', .6)
    # the flap: all of that half of its front, which lies flat on it again further in
    rise = lambda p: (lambda k: .013*(1-k*k)-.007*k)(np.clip((beside(p, EDGE)-.04)/.072, 0, 1))
    piece('flap', [(-.128,.003), (.16,.003), (.16,.72), (.049,.72), *EDGE[2:0:-1]], rise, .004, bomber(Paint('flap')))
    for group_, m, tall in ((BUTTONS, horn, .0035), (SNAPS, steel, .003)):
        for x, y, r in group_:
            p, w = on(x, y); far = .0175 if -.128 < x < -.006 else .004; c = lathe('button', [(0,0),(r,0),(r*1.05,tall*.6),(r*.9,tall),(r*.72,tall*.75),(0,tall*.7)], m, 28); c.rotation_mode = 'QUATERNION'; c.rotation_quaternion = Vector((0,0,1)).rotation_difference(w); c.location = p+w*far
    (x0, y0), (x1, y1) = ZIP; w = np.array((x1-x0, y1-y0)); w /= np.linalg.norm(w); n = np.array((-w[1], w[0]))
    piece('zip', [(x0+n[0]*.009, y0+n[1]*.009), (x0-n[0]*.009, y0-n[1]*.009), (x1-n[0]*.009, y1-n[1]*.009), (x1+n[0]*.009, y1+n[1]*.009)], lambda p: np.full(len(p), .004), .002, tape)
    tube('teeth', [tuple(sum(on(x0+(x1-x0)*k/9, y0+(y1-y0)*k/9), Vector())+on(x0+(x1-x0)*k/9, y0+(y1-y0)*k/9)[1]*-.993) for k in range(10)], .0022, steel)
if what == 'pants':
    P_, R, W, net = smooth(o); cloth, black = pants(Paint('belt')), mat('black', '#121212', .38, .5)
    flat_ = lambda far: lambda p: np.full(len(p), far); box = lambda a, b, c, d_: [(a,b), (c,b), (c,d_), (a,d_)]
    piece('belt', box(-1,1.031,1,1.0775), flat_(.0045), .003, cloth, -9.)
    for x in (-.0795, .0885): piece('loop', box(x-.0068,1.023,x+.0068,1.0779), flat_(.0095), .0022, cloth)
    piece('fold', box(-.001,1.0315,.0145,1.0775), flat_(.0118), .0026, cloth)
    hangs = lambda p: .0105+np.clip((1.05-p[:,1])/.19, 0, 1)*.011 # the end of the belt
    piece('end', [(.097,1.071), (.1135,1.043), (.1175,.985), (.107,.874), (.125,.852), (.1475,.861), (.1525,.94), (.1495,.985), (.1275,1.046), (.103,1.073)], hangs, .0026, cloth)
    at_ = rigid(.004, 1.054)
    q = [(-.0135,-.0275),(.0215,-.0275),(.0215,.0275),(-.0135,.0275)]; c = tube('buckle', [(x, y, .0098) for p, n in zip(q, q[1:]+q[:1]) for x, y in ((p[0]*.92+n[0]*.08, p[1]*.92+n[1]*.08), (p[0]*.08+n[0]*.92, p[1]*.08+n[1]*.92))], .0019, black, closed=True); c.matrix_world = at_
if what == 'blazer':
    P_, R, W, net = smooth(o); wool, lapel, horn, dark = blazer(Paint('panel')), blazer(Paint('lapel')), mat('horn', '#232326', .2, coat=.9), mat('dark', '#050505', .7); soft = lambda q: (lambda k: k*k*(3-2*k))(np.clip(q, 0, 1)); flat_ = lambda far: lambda p: np.full(len(p), far)
    ROLL = [(-.157,.488), (-.0992,.5405), (-.0328,.6025), (.018,.653), (.047,.7044), (.0625,.762), (.066,.815)] # where the lapel of the half that crosses over folds
    FOLD = [(-.215,.386), (-.188,.381), (-.108,.378), (-.037,.3677), (-.0018,.357), (.0177,.3367), (.0266,.3057)]; BUTTONS_ = [(-.148,.45), (-.17,.365)]
    def over(p): # That half is held by two buttons: between them it is a roll, which ends at the pocket. And it pulls from there
        x, y = p.T; bell = lambda d_, wide: np.exp(-(d_/wide)**2); up, t_ = near(p, FOLD); roll = .03*(1-.25*t_)*soft((1-t_)/.2)*(.5+.5*soft((x+.205)/.05))*soft((up+.004)/.018)*np.exp(-(np.maximum(up-.014, 0)/.046)**1.4)
        d_, t_ = near(p, [(-.14,.43), (-.09,.409), (-.028,.394), (.051,.4)]); roll -= .007*bell(d_, .014)*soft(t_/.2+.4)*soft((1-t_)/.4)
        d_, t_ = near(p, [(-.1,.315), (-.03,.215), (.05,.14), (.12,.07)]); roll += (.009*bell(d_-.055, .035)-.005*bell(d_, .026))*soft(t_/.3)*soft((1-t_)/.3)
        d_, t_ = near(p, [(.075,.648), (.135,.683), (.2,.72)]); roll += (.004*bell(d_+.032, .02)-.008*bell(d_, .014))*soft(t_/.2+.4)*soft((1-t_)/.45)
        d_, t_ = near(p, [(-.12,.462), (-.05,.49), (.03,.545)]); roll += (.004*bell(d_+.02, .014)-.004*bell(d_, .012))*soft(t_/.15)*soft((1-t_)/.6)
        return np.maximum(.006+roll+.006*soft(1-np.hypot(x+.02, y-.62)/.09)+.012*soft((.33-y)/.2)*soft((-.05-x)/.14), .0035) # never under the cloth that it lies on
    hem = [(-.157,.488), (-.167,.464), (-.178,.44), (-.187,.416), (-.24,.395), (-.24,.27), (-.2165,.238), (-.212,.205), (-.204,.175), (-.19,.15), (-.168,.127), (-.13,.1035), (-.0638,.0709), (.0248,.0372), (.1045,.0115), (.13,-.01), (.24,-.01)]
    piece('panel', hem+[(.24,.405)]+ARMS[0][::-1]+[(.25,.8), (.085,.86), (.067,.83)]+ROLL[:0:-1], over, .0035, wool, -.005, 2, 9, into=range(len(hem)-1, len(hem)+10))
    rolls = lambda p: over(p)+.0035+.0085*soft(beside(p, ROLL)/.02)-.0045*soft(beside(p, ROLL)/.075)
    piece('lapel', [(-.157,.488), (-.13,.4895), (-.0638,.5316), (.0248,.5936), (.0868,.6468), (.122,.6955), (.14,.731), (.102,.7646), (.078,.785), (.0665,.792)]+ROLL[-2:0:-1], rolls, .0032, lapel, 0., 2, 8)
    LEFT_ = [(-.0585,.78), (-.0585,.762), (-.046,.7177), (-.024,.672), (-.002,.638), (.0,.6)]
    piece('under', LEFT_+[(-.0408,.6034), (-.0673,.6415), (-.0992,.7017), (-.1116,.732), (-.0957,.747), (-.0762,.767)], lambda p: .004+.007*soft(beside(p, LEFT_)/.018)-.004*soft(beside(p, LEFT_)/.05), .003, lapel, 0., 2, 8)
    piece('band', [(-1,.797), (1,.797), (1,.842), (-1,.842)], flat_(.005), .0035, lapel, -9., 1, 2, 0., into=(0,))
    piece('collar', [(.102,.7646), (.1276,.767), (.108,.794), (.0886,.815), (.072,.842), (.05,.842), (.05,.8), (.0665,.792), (.078,.785)], lambda p: .003+(.0135-.006*soft((p[:,0]-.08)/.04))*soft(beside(p, [(.0635,.78), (.066,.815), (.0665,.842), (.08,.842)])/.011), .003, lapel, -.004, 2, 6)
    piece('collar', [(-.0957,.747), (-.0762,.767), (-.0585,.78), (-.05,.8), (-.05,.842), (-.07,.842), (-.0815,.813), (-.1063,.794), (-.1205,.7646)], lambda p: .003+(.0095-.004*soft((-p[:,0]-.08)/.04))*soft(beside(p, [(-.0605,.775), (-.064,.815), (-.0645,.842), (-.08,.842)])/.011), .003, lapel, -.004, 2, 6)
    piece('welt', [(.0284,.5555), (.1488,.5883), (.153,.6238), (.0354,.593)], lambda p: over(p)+.0035, .002, lapel, 0., 2, 9)
    piece('jet', [(.0248,.338), (.1878,.2968), (.1885,.3035), (.0275,.3445)], lambda p: over(p)+.003, .0018, lapel, 0., 2, 9)
    piece('pocket', rounded([(.0115,.2857), (.18,.2428), (.1878,.2968), (.0248,.338)], .009), lambda p: over(p)+.005+.006*soft((.33-p[:,1]-p[:,0]*.25)/.07), .003, lapel, 0., 2, 12)
    for x, y in BUTTONS_:
        at_ = rigid(x, y)@Matrix.Translation((0, 0, .0205 if y > .4 else .019)); c = lathe('button', [(0,0), (.0112,0), (.0122,.0012), (.012,.0032), (.0108,.004), (.0094,.0034), (.0086,.0022), (0,.002)], horn, 40); c.matrix_world = at_
        for a, b in ((1,1), (1,-1), (-1,1), (-1,-1)): c = lathe('hole', [(0,0), (.0013,0), (.0013,.0004), (0,.0004)], dark, 12); c.matrix_world = at_@Matrix.Translation((a*.0023, b*.0023, .002))
SIZE = dict(blazer=(.85, .0035, 1.7, 1.7), pants=(1.08, .0035, 1.35, 1), bomber=(1.03, .009, 1.5, 1), shirt=(1.04, .004, 1.3, 1))[what] # how long its front is, how thick its cloth is, m, and how much light it gets from in front and from behind
t = o.modifiers.new('thick', 'SOLIDIFY'); t.thickness = SIZE[1]
if what == 'bomber': # its collar is thicker
    thick = o.vertex_groups.new(name='thick'); [thick.add([i], float(.45+.55*np.clip((p[1]-NECK-.01)/.05, 0, 1)), 'REPLACE') for i, p in enumerate(v)]; t.vertex_group = 'thick'; t.thickness = .019
t.offset = -1; t.material_offset = 1; t.material_offset_rim = 2; t.use_even_offset = False
subsurf(o, 2); add(o, None)
